// 踩空。座標是腳下圓心。磚、起跳、碰撞和落地都用同一個伺服器時鐘（秒）。
import { lagOf, setInput, REWIND } from "./arena.js";
export const MAPS = ["圓盤", "甜甜圈", "八卦"], D = 76, R = 24, SPEED = 192, JUMP = .44, FREEZE = .3, DROP = 1, GRACE = .6, LIMIT = 40, HOLD = 1.1, RECOVER = 5;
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
export function board(map, size) {
  const radius = (size === 2 ? 2.85 : Math.sqrt(4 + size * 4.5)) + (map === 1 ? .55 : 0), n = Math.ceil(radius / H);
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
  for (const c of cells) tiles.push({ i:c.i, c, z:0, end:NEVER, at:NEVER });
  return { grid, size, radius, cells, tiles, len: cells.length };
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
  // 三人沿用舊手機也能畫出的雙人盤。
  const g = board(map, list.length === 3 ? 2 : list.length), offset = rnd() * TAU;
  const w = { team, map, rnd, g, cracked: new Set(), rd: 1, t: 0, idle: 0, left: LIMIT, phase: "play", last: -1, seq: 0, b: Object.create(null), list: [], ev: [], sc: Array(team ? 2 : list.length).fill(0) };
  // 同隊分散，每一對對手相隔半圈。
  let blue = 0, red = 0;
  list.forEach(({ id, f = "shrimp", tm, cpu }, i) => {
    const pair = team ? (tm ? red++ : blue++) : i;
    const slot = team ? pair + ((pair + tm) % 2) * list.length / 2 : i;
    const a = offset + slot * TAU / list.length, rad = g.radius * D * .69;
    const c = cell(g, rad * Math.cos(a), rad * Math.sin(a));
    const b = w.b[id] = {
      id, f, cpu, tm: team ? tm : i, aw: 0, away: 0, out: 0, jumps: 0, push: 0, breaks: 0, falls: 0, time: 0, walked: false,
      x: c.x, y: c.y, a: a + Math.PI, z: 0, mx: 0, my: 0, vx: 0, vy: 0, n: 0, nt: 0,
      air: 0, jx: 0, jy: 0, safe: 0, rest: 0, fall: 0, hole: NEVER, fresh: 1, kick: 0, th: 0, aim: null,
      lastX:0, lastY:0, norm:1, kx:0, ky:0, lastTile:c.i, until:-1, lastWalk:null, buffered:false
    };
    w.list.push(b);
  });
  return w;
}
export function away(w, id, gone, dt) {
  const b = w.b[id]; if (!b || w.phase === "end") return;
  b.aw = b.away = 0;
  if (gone) b.mx = b.my = 0;
}
export function input(w, id, m) {
  const b = w.b[id], now = w.t;
  if (!b || !alive(b) || b.aw || w.phase !== "play" || w.left <= 0) return;
  if (m.k === "i") {
    if ((b.mx || b.my) && !m.x && !m.y) {
      b.lastWalk = [b.mx,b.my]; b.until = now + GRACE;
    }
    setInput(w, id, m.x, m.y, m.n | 0);
    if (b.mx || b.my) b.walked = true;
    return;
  }
  if (m.k !== "jump" || b.fall || b.kick > now) return;
  // 舊手機只有方向封包，新手機連同按鍵送出放手時的方向。
  const dir = Number.isFinite(m.x) && Number.isFinite(m.y) ? [m.x,m.y] :
    !b.mx && !b.my && b.until >= now ? b.lastWalk : [b.mx,b.my];
  if (b.air || b.rest > now) {
    if (b.rest - now <= .17) b.buffered = {k:"jump",x:dir[0],y:dir[1]};
    return;
  }
  // 只補收在踩空限時內按下的跳躍。
  if (waiting(b, now)) {
    const at = Number.isFinite(m.s) ? m.s / 1000 : now - lagOf(m.l);
    if (at < now - REWIND - EPS || at > b.hole - REWIND + EPS || b.rest > at) return;
  }
  const norm = Math.max(1,Math.hypot(...dir));
  b.buffered = false; b.jx = dir[0]/norm; b.jy = dir[1]/norm; b.jumps++; b.air = now + JUMP; b.rest = b.air + .1; b.hole = NEVER;
  w.ev.push(["jump", b.id, round(now)]);
}
const planted = b => alive(b) && !b.air && !b.fall && !b.kick && !b.safe && b.hole === NEVER;
function repel(b, x, y, now, speed) {
  b.kick = now + .18; b.kx = x * speed; b.ky = y * speed;
  b.push++; velocity(b, now);
}
// 只有同層腳圈相碰才互推。把接觸位置一起送到手機。
function contacts(w) {
  for (let i = 0; i < w.list.length; i++) {
    const a = w.list[i]; if (!planted(a)) continue;
    for (let j = i + 1; j < w.list.length; j++) {
      const b = w.list[j]; if (a.z !== b.z || a.tm === b.tm || !planted(b)) continue;
      const x = b.x - a.x, y = b.y - a.y, d2 = x*x + y*y;
      if (d2 > 4*R*R) continue;
      const d = Math.sqrt(d2), nx = d ? x/d : 1, ny = d ? y/d : 0;
      if (w.cover?.has(a.id) || w.cover?.has(b.id)) continue;
      // 迎面同速仍各彈一半，主動撞上去的一方只退一小步。
      const lead = (a.vx+b.vx)*nx + (a.vy+b.vy)*ny;
      const by = lead>36 ? a.id : lead< -36 ? b.id : null;
      repel(a,-nx,-ny,w.t,by ? (by===a.id?65:455) : 260);
      repel(b,nx,ny,w.t,by ? (by===b.id?65:455) : 260);
      w.ev.push(["hit", a.id, round(w.t), ++w.seq, b.id, a.x, a.y, b.x, b.y, by]);
      break;
    }
  }
}
function ground(w, b) {
  const now = w.t, t = tile(w.g, b.z, b.x + b.vx * 1e-8, b.y + b.vy * 1e-8), age = now;
  if (b.safe) {
    if (t && t.at > now) b.lastTile = t.i;
    return;
  }
  if (!t || t.at <= age + EPS) {
    // 腳心離地後仍可走 80 毫秒，接著停在洞口等網路上的跳躍。
    if (b.hole === NEVER) b.hole = now + .08 + REWIND;
    if (b.hole > now + EPS) {
      if (waiting(b, now)) b.vx = b.vy = 0;
      return;
    }
    b.hole = NEVER; b.kick = 0; b.falls++; b.fresh = 1;
    w.ev.push(["fall", b.id, round(now), b.z, round(b.x), round(b.y), b.lastTile ?? -1]);
    b.fall = now + DROP; b.out = now; b.buffered = false; b.vx = b.vy = 0;
    w.sc[b.tm]--;
    return;
  }
  b.hole = NEVER;
  b.lastTile = t.i;
  if (t.at < t.end) return;
  w.cracked.add(t);
  t.at = Math.min(t.end, age + (b.fresh ? (b.falls ? .84 : HOLD) : .64 - .16 * Math.max(0, (age - 10) / (LIMIT - 10)))); b.fresh = 0;
  b.breaks++; w.ev.push(["crack", b.id, round(now), t.i]);
}
// 分段等速，解腳心穿過六條邊的時間。所有人一起前進到下一件事再重算。
const edge = (d, v) => v > EPS ? (D / 2 - d) / v : v < -EPS ? (-D / 2 - d) / v : NEVER;
function velocity(b, now) {
  if (b.fall) { b.vx = b.vy = 0; return; }
  if (b.kick > now) { b.vx = b.kx; b.vy = b.ky; return; }
  // 同一步切過多塊磚時，方向不變就沿用速度。
  if (b.mx !== b.lastX || b.my !== b.lastY) {
    b.lastX = b.mx; b.lastY = b.my;
    b.norm = Math.max(1, Math.hypot(b.mx, b.my));
    if (b.mx || b.my) b.a = Math.atan2(b.my, b.mx);
  }
  steer(b, b.air, b.norm);
}
// 空中保留部分起跳慣性，反推仍能回頭。手機預測和場上共用。
function steer(b, air, norm = Math.max(1, Math.hypot(b.mx, b.my))) {
  const keep = air ? (b.mx || b.my ? .42 : 1) : 0, speed = SPEED * (1 - keep) / norm;
  b.vx = b.mx * speed + (air ? b.jx * keep * SPEED : 0);
  b.vy = b.my * speed + (air ? b.jy * keep * SPEED : 0);
}
export function move(b, dt, air = false) {
  steer(b, air);
  b.x += b.vx * dt; b.y += b.vy * dt;
}
function next(w, b, dt) {
  if (b.safe) return Math.min(dt,b.safe-w.t,b.air ? b.air-w.t : dt);
  if (b.kick) dt = Math.min(dt, b.kick - w.t);
  if (b.air || b.fall) return Math.min(dt, (b.air || b.fall) - w.t);
  if (waiting(b, w.t)) return Math.min(dt, b.hole - w.t);
  dt = Math.min(dt, b.hole - REWIND - w.t);
  const k = hexKey(b.x + b.vx * 1e-8, b.y + b.vy * 1e-8);
  const c = w.g.grid[k], t = c && w.g.tiles[b.z * w.g.len + c.i];
  if (t && t.at > w.t + EPS) dt = Math.min(dt, t.at - w.t);
  // 洞外也可能走回來，照樣切到交界那一刻。
  const r = (k >> 6) - 32, q = (k & 63) - 32;
  const x = b.x - (q + r / 2) * D, y = b.y - r * H * D, vx = b.vx, vy = b.vy;
  return Math.min(dt, edge(x, vx), edge(.5*x + H*y, .5*vx + H*vy), edge(.5*x - H*y, .5*vx - H*vy));
}
export function finish(w, tm) {
  if (w.left > EPS && tm >= 0) w.forfeit=tm;
  if (tm < 0) {
    const sc = w.sc;
    const best = Math.max(...sc);
    if (sc.indexOf(best) === sc.lastIndexOf(best)) tm = sc.indexOf(best);
  }
  w.last = tm; w.phase = "end"; w.pause = 2;
  w.ev.push(["win", tm, round(w.t)]);
}
function restore(w,b) {
  let best = -Infinity, pick;
  const tiles = w.g.tiles;
  for (const t of tiles) {
    if (t.c.near.length < 4 || t.c.depth > .86) continue;
    let value = w.rnd() + (t.at===t.end ? 3 : 0);
    for (const i of t.c.near) if (tiles[i].at===tiles[i].end) value++;
    for (const o of w.list) if (o!==b && !o.fall) {
      const d=(o.x-t.c.x)**2+(o.y-t.c.y)**2;
      if (d<4*D*D) value-=d<D*D ? 40 : 6;
    }
    if (value > best) { best=value; pick=t; }
  }
  // 優先補洞，只補足四個出口。
  const mend=t=>{t.at=t.end; w.cracked.delete(t);};
  mend(pick);
  const near=pick.c.near.map(i=>tiles[i]);
  let need=4-near.filter(t=>t.at===t.end).length;
  if (need>0) for (const t of near.sort((a,b)=>a.at-b.at)) {
    mend(t); if (!--need) break;
  }
  Object.assign(b,{x:pick.c.x,y:pick.c.y,fall:0,safe:w.t+1,aim:null,th:0,lastTile:pick.i,until:0});
  w.ev.push(["land",b.id,round(w.t)]);
}
function resolve(w) {
  let present = -1;
  const recover=w.list.length===3 ? 2 : RECOVER;
  for (const t of w.cracked) if (w.t + EPS >= t.at + recover) { t.at = t.end; w.cracked.delete(t); }
  for (const b of w.list) {
    if (!alive(b)) continue;
    if (!b.cpu) present = present === -1 || present === b.tm ? b.tm : -2;
    if (b.safe <= w.t + EPS) b.safe = 0;
    if (b.air && b.air <= w.t + EPS) b.air = 0;
    if (b.kick <= w.t + EPS) b.kick = 0;
    if (b.fall && b.fall <= w.t + EPS) restore(w,b);
    if (b.buffered && !b.air && b.rest <= w.t) input(w,b.id,b.buffered);
    velocity(b, w.t);
    if (!b.air && !b.fall) ground(w, b);
  }
  if (present !== -2 && w.list.some(b => b.away)) return finish(w, present);

  if (w.left <= EPS) { w.left = 0; return finish(w, -1); }
  if (w.idle >= 8 - EPS) { w.holdVerdict=true; return finish(w, -1); }
  contacts(w);
}
export function step(w, dt) {
  if (w.phase !== "play") {
    w.t += dt; w.pause -= dt;
    return;
  }
  resolve(w);
  for (let rest = dt; rest > EPS && w.phase === "play";) {
    let d = Math.min(rest, w.left, 8 - w.idle);
    for (const b of w.list) if (alive(b)) d = next(w, b, d);
    d = Math.min(rest, w.left, Math.max(1e-7, d));
    w.idle += d;
    for (const b of w.list) if (alive(b)) {
      if ((b.mx || b.my) && !b.kick && (b.vx || b.vy)) {
        b.walked = true;
        w.idle = 0;
      }
      const x=b.x+b.vx*d, y=b.y+b.vy*d;
      if (!b.safe || cell(w.g,x,y)) { b.x=x; b.y=y; }
      b.nt += d; b.time += d;
    }
    w.t += d; w.left = Math.max(0, w.left - d); rest -= d; resolve(w);
  }
}
export const done = w => w.phase === "end" && w.pause <= 0;
export function result(w) {
  const tab = w.list.filter(b => !b.away && !b.cpu).map(b => ({ id: b.id, tm: b.tm, n: -b.falls, misses: b.falls, time: round(b.time), out: b.out, jumps: b.jumps, push: b.push, falls: b.falls, breaks: b.breaks }));
  // 只算實際起跳和走動，撞飛與按鍵連發不計。
  const brief = w.list.filter(b=>b.time>0 && !b.walked && !b.jumps).map(b=>b.id);
  return Object.assign(tab.sort((a, b) => b.n - a.n || b.time - a.time), { brief, sc: w.sc.slice(), forfeit:w.forfeit });
}

// 全量快照也能中途接手。洞用每 30 格一個整數，保留舊版的欄位順序。
export function snap(w) {
  const e = w.ev, holes = [], hot = [], age = LIMIT - w.left; w.ev = [];
  for (const t of w.g.tiles) {
    if (t.at <= age + EPS) { const i = t.i / 30 | 0; while (holes.length <= i) holes.push(0); holes[i] |= 1 << (t.i % 30); }
    else if (t.at < t.end) hot.push(t.i, round(t.at), 0, 0);
  }
  return { rd: w.rd, seed: 0, size: w.g.size, map: w.map, clock: round(w.t), age: round(age), ph: w.phase, last: w.last, sc: w.sc.slice(), e, holes, hot, spawn: [],
    b: w.list.map(b => {
      const row=[b.id, round(b.x), round(b.y), round(b.a), b.z, 0, b.away, round(b.air), JUMP, b.f, b.tm, b.n, round(b.nt), 0, round(b.fall), 0, round(b.kick), round(b.rest), b.hole === NEVER ? 0 : round(b.hole - REWIND), b.falls, +!!b.safe];
      // 固定列長，復活前後仍可用差量。
      row.push(round(b.safe),b.fall ? b.lastTile : 0);
      return row;
    }) };
}

// 電腦看前方一跳的落點，會抄捷徑，也偶爾看錯路。
export function bot(w, id, dt, skill = .5) {
  const b = w.b[id]; if (w.phase !== "play" || !alive(b) || b.fall || b.air || (b.th -= dt) > 0) return;
  const r = w.rnd, g = w.g, age = w.t;
  b.th = .105 + r() * .09 + (1-skill)*.078;
  if (b.aim && b.aim.z === b.z && b.aim.at > age + .22 && Math.hypot(b.x - b.aim.c.x, b.y - b.aim.c.y) > D * .28) {
    const a = Math.atan2(b.aim.c.y - b.y, b.aim.c.x - b.x);
    b.mx = Math.cos(a); b.my = Math.sin(a); return;
  }
  let best = -1e6, dest, leap = false;
  const can = !b.fall && !b.air && b.rest <= w.t, base = r() * TAU;
  for (let i = 0; i < 16; i++) {
    const a = base + i * TAU / 16, x = Math.cos(a), y = Math.sin(a);
    const near = tile(g, b.z, b.x + x * D * .65, b.y + y * D * .65);
    const gap = w.list.length===2 && !(tile(g,b.z,b.x+x*23,b.y+y*23)?.at > age+.21);
    const jump = can && (gap || !near || near.at <= age + .42 || i % 4 === 0);
    const t = jump ? tile(g, b.z, b.x + x * SPEED * JUMP, b.y + y * SPEED * JUMP) : near;
    if (!t || t.at <= age + (jump ? .82 : .46)) continue;
    let v = 1.1 * (x * b.mx + y * b.my) + r() * 2.1 - (jump ? .6 : 0);
    for (const j of t.c.near) if (g.tiles[b.z * g.len + j].at > age + 1) v += .38;
    for (const o of w.list) if (o!==b && !o.fall) {
      if (o.aim===t) v-=2;
      if ((t.c.x-o.x)**2+(t.c.y-o.y)**2 < D*D) v-=1.3;
    }
    if (v > best) { best = v; dest = t; leap = jump; }
  }
  b.aim = dest;
  if (dest) {
    const a = Math.atan2(dest.c.y - b.y, dest.c.x - b.x);
    b.mx = Math.cos(a); b.my = Math.sin(a);
  }
  if (leap || !dest && can && cell(g, b.x, b.y)) input(w, id, { k: "jump" });
}
