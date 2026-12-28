// 踩空。座標是腳下圓心。磚、起跳、推掌和落地都用同一個伺服器時鐘（秒）。
import { trace, past, lagOf, setInput, REWIND } from "./arena.js";
export const MAPS = ["圓盤", "甜甜圈", "八卦"], D = 76, R = 24, REACH = D, SPEED = 192, JUMP = .61, DROP = .46, LIMIT = 72, HOLD = 1.1;
const H = Math.sqrt(.75), EPS = 1e-8, NEVER = 1e6, TAU = Math.PI * 2;
const key = (q, r) => (r + 32) * 64 + q + 32;
const alive = b => !b.away && b.z < 3;
const waiting = (b, now) => b.hole - REWIND <= now + EPS;
const round = v => Math.round(v * 1000) / 1000;

// 尖頂六角形。軸座標轉立方座標取最近中心，不能用外接圓代替磚邊。
function hexKey(x, y) {
  const r = y / (D * H), q = x / D - r / 2, s = -q - r;
  let a = Math.round(q), b = Math.round(r), c = Math.round(s);
  const u = Math.abs(a - q), v = Math.abs(b - r), w = Math.abs(c - s);
  if (u > v && u > w) a = -b - c; else if (v > w) b = -a - c;
  return key(a, b);
}
export const cell = (g, x, y) => g.grid[hexKey(x, y)];
export function board(map, size, seed) {
  const radius = Math.sqrt(15 + size * 6.4) + (map === 1 ? .55 : 0), n = Math.ceil(radius / H);
  const grid = [], cells = [], tiles = [];
  for (let r = -n; r <= n; r++) for (let q = -n; q <= n; q++) {
    const x = q + r / 2, y = r * H, d = Math.hypot(x, y);
    const ring = Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) / Math.SQRT2);
    if (map === 2 ? ring > radius * .96 : d > radius || map === 1 && d < radius * .37) continue;
    const c = grid[key(q, r)] = { i: cells.length, x: x * D, y: y * D, depth: d / radius, near: [] };
    cells.push(c);
  }
  for (const c of cells) for (let i = 0; i < 6; i++) {
    const a = TAU * i / 6, t = cell({ grid }, c.x + D * Math.cos(a), c.y + D * Math.sin(a));
    if (t) c.near.push(t.i);
  }
  // 對面同款。每層最後由外往內收盤，起跳也躲不過整層蒸完。
  for (let z = 0; z < 3; z++) for (const c of cells) {
    let v = Math.imul(Math.min(c.i, cells.length - 1 - c.i) + 137 * z + seed, 0x45d9f3b);
    v = Math.imul(v ^ v >>> 16, 0x45d9f3b);
    const k = (v >>> 0) % 100, type = k < 4 ? 1 : k < 7 ? 2 : k < 14 ? 3 : 0;
    const end = 34 + z * 17 - Math.min(1, c.depth) * 12;
    tiles.push({ i: tiles.length, c, z, type, hp: type === 3 ? 3 : 1, end, at: end, warn: 0 });
  }
  return { grid, radius, cells, tiles, len: cells.length };
}
export const tile = (g, z, x, y) => {
  const c = cell(g, x, y);
  return c && g.tiles[z * g.len + c.i];
};
export function fromGame(g, rnd) {
  // 倒數就能畫出同一盤和同一組出生點。輸入只能改方向，不能改亂數種子。
  let seed = g.seed | 0;
  rnd ??= () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  return newFloor([...g.order, ...Object.keys(g.cpu)].map(id => ({ id, tm: g.tms[id], f: g.fs[id], cpu: !!g.cpu[id] })), !!g.A, g.map, rnd);
}
export function newFloor(list, team = false, map = 0, rnd = Math.random) {
  const w = { team, map, rnd, rd: 0, t: 0, seq: 0, b: Object.create(null), list: [], ev: [], sc: Array(team ? 2 : list.length).fill(0) };
  list.forEach(({ id, f = "shrimp", tm, cpu }, i) => {
    const b = w.b[id] = { id, f, cpu, tm: team ? tm : i, hs: [], aw: 0, away: 0, out: 0, jumps: 0, gold: 0, push: 0, breaks: 0, falls: 0, traps: 0, time: 0, fresh: 1 };
    w.list.push(b);
  });
  start(w); return w;
}
function start(w) {
  w.rd++; w.phase = "play"; w.last = -1; w.left = LIMIT; w.begin = w.t; w.seed = w.rnd() * 1e8 | 0;
  const g = w.g = board(w.map, w.list.length, w.seed), offset = w.rnd() * TAU;
  // 同隊分散在盤上，每一對對手相隔半圈，下一局重新抽起點。
  w.spawn = []; let blue = 0, red = 0;
  w.list.forEach((b, i) => {
    const pair = w.team ? (b.tm ? red++ : blue++) : i;
    const slot = w.team ? pair + ((pair + b.tm) % 2) * w.list.length / 2 : i;
    const a = offset + slot * TAU / w.list.length, rad = g.radius * D * .69;
    const c = cell(g, rad * Math.cos(a), rad * Math.sin(a));
    Object.assign(b, { x: c.x, y: c.y, a: a + Math.PI, z: 0, mx: 0, my: 0, vx: 0, vy: 0, n: 0, nt: 0, cd: 0, extra: 0,
      air: 0, span: 0, rest: 0, fall: 0, hole: NEVER, foot: -1, fresh: 1, again: 0, kick: 0, trap: 0, th: 0, aim: null, swing: null, hit: 0 });
    b.bound = (g.radius + 1) * D; b.hs.length = 0;
    for (const j of [c.i, g.len - 1 - c.i]) { w.spawn.push(j); g.tiles[j].type = 0; g.tiles[j].hp = 1; }
  });
  trace(w);
}
export function away(w, id, gone, dt) {
  const b = w.b[id]; if (!b || w.phase === "end") return;
  if (!gone) { b.aw = b.away = 0; return; }
  b.mx = b.my = 0; b.swing = null;
  if (!b.away && (b.aw += dt) >= 4 - EPS) { b.away = 1; b.hs.length = 0; b.kick = b.air = b.fall = 0; b.hole = NEVER; }
}
function hop(w, b, span, kind) {
  b.air = w.t + span; b.span = span; b.rest = b.air + .27; b.hole = NEVER; b.foot = -1;
  w.ev.push([kind, b.id, round(w.t)]);
}
export function input(w, id, m) {
  const b = w.b[id], now = w.t;
  if (!b || b.away || b.aw || w.phase !== "play" || w.left <= 0) return;
  if (b.z === 3) {
    const t = w.g.tiles[m.tile];
    if (m.k !== "trap" || b.trap > now || !Number.isInteger(m.tile) || !t || t.at <= now - w.begin + 1 || t.warn) return;
    t.warn = 1; t.at = now - w.begin + 1; b.trap = now + 6; b.traps++; w.ev.push(["trap", id, round(now), t.i]); return;
  }
  if (m.k === "i") return setInput(w, id, m.x, m.y, m.n | 0);
  if (b.fall || b.kick > now || b.swing) return;
  if (m.k === "jump") {
    // 只補收在踩空限時內按下的跳躍，不接受過期的時間戳。
    if (waiting(b, now)) {
      const at = Number.isFinite(m.s) ? m.s / 1000 : now - lagOf(m.l);
      if (at < now - REWIND - EPS || at > b.hole - REWIND + EPS || b.rest > at) return;
    }
    if (b.air) { if (!b.extra || b.air - now > b.span - .13) return; b.extra = 0; }
    else if (b.rest > now) return;
    b.jumps++; hop(w, b, JUMP, "jump"); return;
  }
  if (m.k !== "push" || b.cd > now || b.air || waiting(b, now)) return;
  const lag = lagOf(m.l); let target, d = REACH + EPS, a = b.a;
  for (const o of w.list) {
    if (!alive(o) || o.tm === b.tm || b.z !== o.z || o.fall || o.air || waiting(o, now) || o.kick > now) continue;
    const p = past(w, o, lag), r = Math.hypot(p.x - b.x, p.y - b.y);
    if (r < d || r === d && o.id < target?.id) { target = o; d = r; if (r) a = Math.atan2(p.y - b.y, p.x - b.x); }
  }
  if (!target) return;
  b.cd = now + 1.5;
  b.swing = { to: target, at: now + .055 + .055 * d / REACH, a, i: ++w.seq };
  w.ev.push(["hand", id, round(now), b.swing.i, target.id, round(b.swing.at), round(a), round(d)]);
}
// 擊退之前有一小段伸手時間。兩掌同時到就互推，先到會打斷還沒出的掌。
function contacts(w) {
  for (const b of w.list) {
    const s = b.swing; if (!s || s.at > w.t + EPS) continue;
    b.swing = null; const o = s.to;
    if (!alive(o) || o.z !== b.z || o.fall || o.air || waiting(b, w.t) || waiting(o, w.t) || o.kick > w.t && o.hit !== w.t || Math.hypot(o.x - b.x, o.y - b.y) > REACH + EPS) { w.ev.push(["miss", b.id, round(w.t), s.i]); continue; }
    if (o.swing?.at > w.t + EPS) o.swing = null;
    if (o.hit !== w.t) { o.kx = o.ky = 0; o.hit = w.t; }
    o.kick = w.t + .24; o.kx += Math.cos(s.a) * D / .24; o.ky += Math.sin(s.a) * D / .24;
    velocity(o, w.t); b.push++; w.ev.push(["hit", b.id, round(w.t), s.i, o.id]);
  }
}
function ground(w, b) {
  const now = w.t, t = tile(w.g, b.z, b.x + b.vx * 1e-8, b.y + b.vy * 1e-8), age = now - w.begin;
  if (!t || t.at <= age + EPS) {
    b.foot = -1;
    // 腳心離地後仍可走 80 毫秒，接著停在洞口等網路上的跳躍。
    if (b.hole === NEVER) b.hole = now + .08 + REWIND;
    if (b.hole > now + EPS) {
      if (waiting(b, now)) b.vx = b.vy = 0;
      return;
    }
    b.hole = NEVER; b.swing = null; b.kick = 0; b.hs.length = 0; b.falls++; b.fresh = 1;
    w.ev.push(["fall", b.id, round(now), b.z, round(b.x), round(b.y)]);
    b.z++; b.fall = now + DROP; velocity(b, now);
    if (b.z === 3) { b.out ||= now; b.trap = now + 6; w.ev.push(["out", b.id, round(now)]); }
    return;
  }
  b.hole = NEVER;
  if (t.at < t.end || t.hp <= 0 || b.foot === t.i && b.again > now + EPS) return;
  b.foot = t.i; b.again = now + .45;
  if (--t.hp) { w.ev.push(["hard", b.id, round(now), t.i]); return; }
  // 開局和剛掉下來的第一塊撐久一點，讓人看清楚再走，不會一路掉到底
  t.at = Math.min(t.end, age + (b.fresh ? HOLD : .5 - .21 * Math.max(0, (age - 10) / (LIMIT - 10)))); b.fresh = 0;
  b.breaks++; w.ev.push(["crack", b.id, round(now), t.i]);
  if (t.type === 1) { b.extra = 1; b.gold++; w.ev.push(["gold", b.id, round(now)]); }
  if (t.type === 2) hop(w, b, 1.05, "spring");
}
// 分段等速，解腳心穿過六條邊的時間。所有人一起前進到下一件事再重算。
const edge = (d, v) => v > EPS ? (D / 2 - d) / v : v < -EPS ? (-D / 2 - d) / v : NEVER;
function velocity(b, now) {
  const speed = b.fall ? SPEED * .63 : SPEED;
  b.vx = b.kick > now ? b.kx : b.mx * speed; b.vy = b.kick > now ? b.ky : b.my * speed;
  if (b.mx || b.my) b.a = Math.atan2(b.my, b.mx);
}
// 盤外保留一格空隙，讓跳出界的人仍看得到自己，也能轉身救回來。
function rim(b) {
  if (b.x*b.x + b.y*b.y > b.bound*b.bound) {
    const f = b.bound / Math.hypot(b.x, b.y);
    b.x *= f; b.y *= f;
  }
}
export function move(b, dt) {
  const f = SPEED * dt / Math.max(1, Math.hypot(b.mx, b.my));
  b.x += b.mx * f; b.y += b.my * f; rim(b);
}
function next(w, b, dt) {
  if (b.swing) dt = Math.min(dt, b.swing.at - w.t);
  if (b.kick) dt = Math.min(dt, b.kick - w.t);
  if (b.air || b.fall) return Math.min(dt, (b.air || b.fall) - w.t);
  if (waiting(b, w.t)) return Math.min(dt, b.hole - w.t);
  dt = Math.min(dt, b.hole - REWIND - w.t);
  if (b.x*b.x + b.y*b.y >= b.bound*b.bound - EPS && b.vx*b.x + b.vy*b.y >= 0) return dt;
  const k = hexKey(b.x + b.vx * 1e-8, b.y + b.vy * 1e-8);
  const c = w.g.grid[k], t = c && w.g.tiles[b.z * w.g.len + c.i];
  if (t) {
    if (t.at + w.begin > w.t + EPS) dt = Math.min(dt, t.at + w.begin - w.t);
    if (t.hp && b.foot === t.i && b.again > w.t + EPS) dt = Math.min(dt, b.again - w.t);
  }
  // 洞外也可能走回來，照樣切到交界那一刻。
  const r = (k >> 6) - 32, q = (k & 63) - 32;
  const x = b.x - (q + r / 2) * D, y = b.y - r * H * D, vx = b.vx, vy = b.vy;
  return Math.min(dt, edge(x, vx), edge(.5*x + H*y, .5*vx + H*vy), edge(.5*x - H*y, .5*vx - H*vy));
}
function finish(w, tm, final = false) {
  w.last = tm;
  if (tm >= 0) w.sc[tm] = final ? 2 : w.sc[tm] + 1; else w.tie = (w.tie || 0) + 1; // 平手局不算數，連三局平手才收
  const many = w.list.length > 4 && w.sc.length > 2; // 五個人以上各打各的，最多三盤，不然會打六分鐘
  w.phase = final || w.sc[tm] === 2 || many && (w.rd - (w.tie || 0) > 2 || w.t > 160) || w.rd - (w.tie || 0) > w.sc.length || w.tie > 2 ? "end" : "pause";
  w.pause = w.phase === "end" ? 1.6 : 1.85;
  w.ev.push(["win", tm, round(w.t)]);
}
function resolve(w) {
  let side = -1, present = -1;
  for (const b of w.list) {
    if (b.away) continue;
    if (!b.cpu) present = present === -1 || present === b.tm ? b.tm : -2;
    if (!alive(b)) continue;
    if (b.air && b.air <= w.t + EPS) b.air = 0;
    if (b.kick <= w.t + EPS) b.kick = 0;
    if (b.fall && b.fall <= w.t + EPS) { b.fall = 0; w.ev.push(["land", b.id, round(w.t)]); }
    velocity(b, w.t);
    if (!b.air && !b.fall) ground(w, b);
    if (alive(b)) side = side === -1 || side === b.tm ? b.tm : -2;
  }
  if (present !== -2) return finish(w, present, true);
  if (side !== -2) return finish(w, side);
  if (w.left <= EPS) return finish(w, -1);
  contacts(w);
}
export function step(w, dt) {
  if (w.phase !== "play") {
    w.t += dt; w.pause -= dt;
    if (w.pause <= 0 && w.phase === "pause") start(w);
    return;
  }
  resolve(w);
  for (let rest = dt; rest > EPS && w.phase === "play";) {
    let d = Math.min(rest, w.left);
    for (const b of w.list) if (alive(b)) d = next(w, b, d);
    d = Math.min(rest, w.left, Math.max(1e-7, d));
    for (const b of w.list) if (alive(b)) {
      b.x += b.vx * d; b.y += b.vy * d; rim(b); b.nt += d; b.time += d;
    }
    w.t += d; w.left = Math.max(0, w.left - d); rest -= d; resolve(w);
  }
  trace(w);
}
export const done = w => w.phase === "end" && w.pause <= 0;
export function result(w) {
  const tab = w.list.filter(b => !b.away && !b.cpu).map(b => ({ id: b.id, tm: b.tm, n: w.sc[b.tm], time: round(b.time), out: b.out, jumps: b.jumps, gold: b.gold, push: b.push, traps: b.traps, falls: b.falls, breaks: b.breaks }));
  return Object.assign(tab.sort((a, b) => b.n - a.n || b.time - a.time), { sc: w.sc.slice() });
}

// 全量快照也能中途接手。洞用每 30 格一個整數，只有搖晃中的磚和硬磚要另記時間、次數。
export function snap(w) {
  const e = w.ev, holes = [], hot = [], age = LIMIT - w.left; w.ev = [];
  for (const t of w.g.tiles) {
    if (t.at <= age + EPS) { const i = t.i / 30 | 0; while (holes.length <= i) holes.push(0); holes[i] |= 1 << (t.i % 30); }
    else if (t.at < t.end || t.type === 3 && t.hp !== 3) hot.push(t.i, round(t.at), t.hp, t.warn);
  }
  return { rd: w.rd, seed: w.seed, map: w.map, clock: round(w.t), age: round(age), ph: w.phase, last: w.last, sc: w.sc.slice(), e, holes, hot, spawn: w.spawn,
    b: w.list.map(b => [b.id, round(b.x), round(b.y), round(b.a), b.z, b.extra, b.away, round(b.air), round(b.span), b.f, b.tm, b.n, round(b.nt), round(b.cd), round(b.fall), round(b.trap), round(b.kick), round(b.rest), b.hole === NEVER ? 0 : round(b.hole - REWIND)]) };
}

// 電腦看前方兩格的落點，會抄捷徑、搶金磚，也偶爾看錯路。
export function bot(w, id, dt) {
  const b = w.b[id]; if (w.phase !== "play" || b.away || (b.th -= dt) > 0) return;
  const r = w.rnd, g = w.g, age = w.t - w.begin;
  b.th = .105 + r() * .09;
  if (!alive(b)) {
    if (b.trap <= w.t) {
      for (const o of w.list) if (alive(o) && o.tm !== b.tm) {
        const t = tile(g, o.z, o.x + o.mx * D * 2.5, o.y + o.my * D * 2.5);
        if (t && t.at > age + 1) { input(w, id, { k: "trap", tile: t.i }); break; }
      }
      b.th = .5;
    }
    return;
  }
  if (!b.fall && !b.air && b.cd <= w.t && r() < .68) input(w, id, { k: "push" });
  if (b.aim && b.aim.z === b.z && b.aim.at > age + .22 && Math.hypot(b.x - b.aim.c.x, b.y - b.aim.c.y) > D * .28) {
    const a = Math.atan2(b.aim.c.y - b.y, b.aim.c.x - b.x);
    b.mx = Math.cos(a); b.my = Math.sin(a); return;
  }
  let best = -1e6, dest, leap = false;
  const can = !b.fall && (b.air ? b.extra : b.rest <= w.t), base = r() * TAU;
  for (let i = 0; i < 16; i++) {
    const a = base + i * TAU / 16, x = Math.cos(a), y = Math.sin(a);
    const near = tile(g, b.z, b.x + x * D * .87, b.y + y * D * .87);
    const jump = can && (!near || near.at <= age + .42 || i % 4 === 0);
    const t = jump ? tile(g, b.z, b.x + x * D * 1.75, b.y + y * D * 1.75) : near;
    if (!t || t.at <= age + (jump ? .82 : .46) || t.i === b.foot) continue;
    let v = 1.1 * (x * b.mx + y * b.my) + r() * 2.1 + (t.type === 1 && !b.extra ? 1.6 : 0) - (jump ? .6 : 0);
    for (const j of t.c.near) if (g.tiles[b.z * g.len + j].at > age + 1) v += .38;
    if (v > best) { best = v; dest = t; leap = jump; }
  }
  if (!dest && b.z < 2) {
    // 已經救不回這層，先看下一層往哪裡落。
    let dist = Infinity;
    for (const c of g.cells) {
      const t = g.tiles[(b.z + 1) * g.len + c.i], d = (b.x - c.x) ** 2 + (b.y - c.y) ** 2;
      if (t.at > age + .7 && d < dist) { dist = d; dest = t; }
    }
  }
  b.aim = dest;
  if (dest) {
    const a = Math.atan2(dest.c.y - b.y, dest.c.x - b.x);
    b.mx = Math.cos(a); b.my = Math.sin(a);
  }
  if (leap || !dest && can && cell(g, b.x, b.y)) input(w, id, { k: "jump" });
}
