// 熱炒躲避球。球在手上是 ball，出手進 shots，落地或碰牆就只在 floor 滾。
import { setInput, lagOf, past, trace } from "./arena.js";
export const W = 1080, H = 680, LANE = 88, R = 32, RAD = 17, SPEED = 225, FULL = .95, ROLL = .26;
export const MAPS = [
  { n: "熱炒店", grip: 15, start: 365 },
  { n: "廟口", grip: 18, start: 425 },
  { n: "海產店", grip: 8, start: 315 },
];
export const BALL = ["", "飯糰", "辣椒球", "冰塊球", "豆腐球"];
const clamp = (n, a, b) => Math.max(a, Math.min(b, n)), round = n => Math.round(n * 100) / 100;
const active = b => b.hp > 0 && !b.away;
const ready = (w, b) => b && !b.away && w.phase === "play" && w.left > 0 && !b.stun && !b.dash && !b.guard;
const leftSide = b => b.team ? !b.tm : b.home === 0;
const bench = b => leftSide(b) ? LANE / 2 : W - LANE / 2;
const speed = charge => charge >= 1 ? 975 : 625 + charge * 150;

export function newDodge(list, team, map = 0, rnd = Math.random) {
  const w = { team, map, rnd, t: 0, seq: 1, rd: 0, sc: [0, 0], b: {}, shots: [], floor: [], ev: [], eliminated: 0 };
  const count = [0, 0];
  list.forEach(({ id, tm, f }, i) => {
    const home = team ? tm : i % 2;
    w.b[id] = { id, tm: team ? tm : i, f, team, map, home, slot: count[home]++, away: 0, aw: 0, n: 0, nt: 0,
      k: 0, catches: 0, saves: 0, fire: 0, rolls: 0, throws: 0, side: 0, falls: 0, out: 0, hs: [] };
  });
  w.list = Object.values(w.b);
  for (const b of w.list) b.size = count[b.home];
  startRound(w);
  return w;
}
export function fromGame(g, rnd) {
  return newDodge([...g.order, ...Object.keys(g.cpu)].map(id => ({ id, tm: g.tms[id], f: g.fs[id] })), !!g.A, g.map, rnd);
}
function reset(b) {
  Object.assign(b, { vx: 0, vy: 0, mx: 0, my: 0, dash: 0, da: 0, guard: 0, stun: 0, ice: 0, safe: 0, ball: 0, since: -1, cd: 0, lock: 0 });
  b.protectedUntil = -1; b.hs.length = 0;
}
function startRound(w) {
  w.rd++; w.phase = "play"; w.left = w.team ? 36 : 100; w.shots.length = w.floor.length = 0;
  w.special = 6; w.refill = 3; w.points = [0, 0]; w.near = [1e9, 1e9]; w.last = -1;
  for (const b of w.list) {
    reset(b);
    const row = b.size <= 3 ? b.size : Math.ceil(b.size / 2), col = Math.floor(b.slot / row);
    const x = 205 + col * 95, y = H * ((b.slot % row) + .5) / (col ? b.size - row : row);
    Object.assign(b, { x: b.home ? W - x : x, y, a: b.home ? Math.PI : 0, hp: w.team ? 1 : 3, th: w.rnd() * .2, turn: 0, wait: 0 });
  }
  const n = Math.ceil(w.list.length / 5);
  for (let i = 0; i < n; i++) pair(w, MAPS[w.map].start, (i + 1) * H / (n + 1), 1);
}
function drop(w, x, y, k = 1, vx = 0, vy = 0, wait = 0, shot = 0) {
  w.floor.push({ i: w.seq++, x, y, k, vx, vy, wait, shot, age: 0 });
}
function pair(w, x, y, k) {
  drop(w, x, y, k, 0, 0, k > 1 ? .5 : 0);
  drop(w, W - x, y, k, 0, 0, k > 1 ? .5 : 0);
}
// 手機的 Walker 和伺服器都走這裡。出局往底線退，接球救回來再跑回場內。
export function move(b, dt, defer = false) {
  if (b.away) return;
  const out = !b.hp, lo = b.team && b.tm ? W / 2 + R : LANE + R, hi = b.team && !b.tm ? W / 2 - R : W - LANE - R;
  const oldX = b.x;
  const d = Math.min(dt, b.dash), free = dt - d;
  if (d > 0) { b.vx = Math.cos(b.da) * 570; b.vy = Math.sin(b.da) * 570; b.x += b.vx * d; b.y += b.vy * d; b.dash -= d; }
  if (free > 0) {
    const g = b.ice ? .8 : MAPS[b.map].grip, f = 1 - Math.exp(-free * g);
    const vx = b.stun ? 0 : b.mx * SPEED, vy = b.stun ? 0 : b.my * SPEED;
    if (b.stun) b.vx = b.vy = 0;
    if (!out) b.x += vx * free + (b.vx - vx) * f / g; b.y += vy * free + (b.vy - vy) * f / g;
    b.vx += (vx - b.vx) * f; b.vy += (vy - b.vy) * f;
  }
  b.y = clamp(b.y, R, H - R);
  if (out) { b.x += clamp(bench(b) - b.x, -640 * dt, 640 * dt); b.vx = 0; }
  else if (oldX < lo) b.x = Math.min(lo, oldX + dt * 460);
  else if (oldX > hi) b.x = Math.max(hi, oldX - dt * 460);
  else b.x = clamp(b.x, lo, hi);
  b.cd = b.cd - dt < 1e-8 ? 0 : b.cd - dt; b.ice = Math.max(0, b.ice - dt); b.stun = Math.max(0, b.stun - dt);
  if (!defer) expire(b, dt);
}
function expire(b, dt) {
  if (b.guard > 0 && (b.guard -= dt) <= 0) { b.stun = Math.max(0, .5 + b.guard); b.guard = 0; }
}
export function away(w, id, gone, dt) {
  const b = w.b[id]; if (!b || w.phase === "end") return;
  if (!gone) { if (b.away) { b.away = 0; b.safe = .6; b.hs.length = 0; } b.aw = 0; return; }
  b.mx = b.my = 0; b.since = -1;
  if (b.away || (b.aw += dt) < 4 - 1e-8) return;
  if (b.ball) drop(w, b.x, b.y, b.ball);
  reset(b); b.away = 1;
  for (let i = w.shots.length - 1; i >= 0; i--) if (w.shots[i].o === id) {
    const s = w.shots.splice(i, 1)[0]; w.ev.push(["x", s.i, s.x, s.y]); drop(w, s.x, s.y);
  }
}
export function roll(b, a) {
  if (!b.hp || b.cd || b.stun || b.guard || !Number.isFinite(a)) return false;
  b.cd = 2; b.dash = ROLL; b.da = a; return true;
}
export function input(w, id, m) {
  const b = w.b[id]; if (!b || b.away || w.phase !== "play" || w.left <= 0) return;
  if (m.k === "i") return setInput(w, id, m.x, m.y, m.n | 0);
  if (m.k === "cancel") { b.since = -1; return; }
  if (m.k === "f") b.tag = m.s | 0;
  if (!ready(w, b)) { if (m.k === "f") b.since = -1; return; }
  if (m.k === "d" && roll(b, m.a)) b.rolls++;
  if (m.k === "c" && !b.ball && b.hp) b.guard = .35;
  if (m.k === "hold" && b.ball && b.since < 0) b.since = w.t;
  if (m.k !== "f" || !b.ball || !Number.isFinite(m.a)) return;
  const power = b.since < 0 ? 0 : clamp((w.t - b.since) / FULL, 0, 1);
  const id0 = w.seq, lag = lagOf(m.l), type = b.ball;
  const L = volley(type, b.x, b.y, m.a, power);
  for (const s of L) { s.i = w.seq++; s.o = id; s.tm = b.tm; s.lag = lag; s.side = !b.hp; w.shots.push(s); }
  w.ev.push(["s", id0, id, type, b.x, b.y, m.a, b.tag, power, +!b.hp]);
  b.a = m.a; b.throws++; b.ball = 0; b.since = -1; b.lock = .35;
}
export function volley(k, x, y, a, power) {
  const v = speed(power), L = [];
  for (let i = 0; i < (k === 4 ? 3 : 1); i++) {
    const q = a + [0, -.21, .21][i], c = Math.cos(q), s = Math.sin(q);
    L.push({ k, fire: power >= 1, x: x + 29 * c, y: y + 29 * s, vx: v * c, vy: v * s, d: 0, range: 690 + power * 420, rad: RAD, extra: !!i });
  }
  return L;
}
export function aim(b, o, power) {
  const t = Math.hypot(o.x - b.x, o.y - b.y) / speed(power) * .65;
  return Math.atan2(o.y + o.vy * t - b.y, o.x + o.vx * t - b.x);
}
export function fly(s, dt, target) {
  if (s.k === 2 && target && s.d < 430) {
    const a = Math.atan2(s.vy, s.vx), diff = Math.atan2(target.y - s.y, target.x - s.x) - a;
    const q = a + clamp(Math.atan2(Math.sin(diff), Math.cos(diff)), -1.55 * dt, 1.55 * dt), v = Math.hypot(s.vx, s.vy);
    s.vx = Math.cos(q) * v; s.vy = Math.sin(q) * v;
  }
  const v = Math.hypot(s.vx, s.vy), tx = s.vx ? ((s.vx > 0 ? W - RAD : RAD) - s.x) / s.vx : Infinity;
  const ty = s.vy ? ((s.vy > 0 ? H - RAD : RAD) - s.y) / s.vy : Infinity, limit = Math.min(tx, ty, (s.range - s.d) / v);
  const t = Math.max(0, Math.min(dt, limit));
  s.x += s.vx * t; s.y += s.vy * t; s.d = Math.min(s.range, s.d + v * t);
  return dt >= limit;
}
function nearest(w, s, pos) {
  let best, dist = Infinity;
  for (const o of w.list) if (o.tm !== s.tm && active(o)) {
    const p = pos ? pos[o.id] : past(w, o, s.lag), d = (s.x - p.x) ** 2 + (s.y - p.y) ** 2;
    if (d < dist) { best = o; dist = d; }
  }
  return best;
}
function hit(w, s, b, at) {
  const a = w.b[s.o], pass = a.tm === b.tm, caught = !pass && b.guard > at, ice = !pass && !caught && s.k === 3;
  const victim = caught ? a : b, score = caught ? b : a;
  let saved = "", hurt = "";
  if (pass || caught) { b.ball = 1; b.guard = 0; }
  if (caught) {
    b.catches++;
    let back;
    for (const o of w.list) if (o.tm === b.tm && !o.hp && !o.away && (!back || o.out < back.out)) back = o;
    if (back) {
      if (back.ball) drop(w, back.x, back.y, back.ball);
      reset(back); back.hp = 1; back.safe = .85; saved = back.id; b.saves++;
    }
  }
  if (ice) { b.ice = 1.1; b.vx = s.vx * .48; b.vy = s.vy * .48; }
  else if (!pass && active(victim)) {
    hurt = victim.id; victim.rival = score.id; victim.until = w.t + 9; victim.hp--; victim.safe = w.team ? .95 : 2.8; score.k++;
    if (w.team) w.points[score.tm]++;
    if (s.fire && !caught) a.fire++;
    if (s.side && !caught) a.side++;
    if (!victim.hp) {
      if (victim.ball) drop(w, victim.x, victim.y, victim.ball);
      victim.out = ++w.eliminated; victim.falls++; reset(victim);
    }
  }
  w.ev.push(["hit", b.id, hurt, saved, a.id, s.i, pass ? "pass" : caught ? "catch" : ice ? "ice" : "hit", +s.fire]);
  return pass || caught;
}
function flight(w, dt) {
  if (!w.shots.length) return;
  const n = Math.ceil(dt / .012), h = dt / n, cache = new Map(), contacts = [];
  for (const s of w.shots) {
    let pos = w.b;
    if (s.lag) {
      pos = cache.get(s.lag);
      if (!pos) { cache.set(s.lag, pos = {}); for (const b of w.list) pos[b.id] = past(w, b, s.lag); }
    }
    const target = s.k === 2 && nearest(w, s, pos);
    s.target = target && pos[target.id];
  }
  for (let i = 0; i < n && w.shots.length; i++) {
    // 同步走一小步，線段碰圓的第一個交點決定先後。
    for (const s of w.shots) {
      const x = s.x, y = s.y, d = s.d, pos = s.lag ? cache.get(s.lag) : w.b;
      s.stop = fly(s, h, s.target);
      const v = Math.hypot(s.vx, s.vy);
      for (const o of w.list) {
        if (!active(o) || s.evaded?.has(o) || (o.tm === s.tm && (!s.side || o.ball || o.id === s.o))) continue;
        const p = pos[o.id], dx = p.x - x, dy = p.y - y;
        if (w.team && o.tm !== s.tm && !o.dash && !o.safe) w.near[s.tm] = Math.min(w.near[s.tm], (p.x - s.x) ** 2 + (p.y - s.y) ** 2);
        const along = (dx * s.vx + dy * s.vy) / v, r2 = (R + RAD) ** 2 - ((dx * s.vy - dy * s.vx) / v) ** 2;
        if (r2 < 0 || along < 0 && dx * dx + dy * dy > (R + RAD) ** 2) continue;
        const half = Math.sqrt(r2);
        let dist = Math.max(0, along - half);
        if (dist > s.d - d + 1e-8) continue;
        // 同一個接觸點要落在回溯圈內，也不能超出現位圈太遠。
        if (s.lag) {
          const u = o.x - x, z = o.y - y, mid = (u * s.vx + z * s.vy) / v;
          const now2 = (R + RAD + 10) ** 2 - ((u * s.vy - z * s.vx) / v) ** 2;
          if (now2 < 0) continue;
          const span = Math.sqrt(now2);
          dist = Math.max(dist, mid - span);
          if (dist > Math.min(along + half, mid + span, s.d - d) + 1e-8) continue;
        }
        const t = dist / v;
        // 翻滾或保護期間穿過的球，不能在下一小步補中。
        if (w.t - dt + i * h + t - (s.lag || 0) < o.protectedUntil) {
          (s.evaded ??= new Set()).add(o); continue;
        }
        contacts.push({ s, o, t, x, y, d });
      }
    }
    contacts.sort((a, b) => a.t - b.t || (a.s.o < b.s.o ? -1 : a.s.o > b.s.o ? 1 : 0));
    for (const { s, o, t, x, y, d } of contacts) {
      if (s.who || !active(o) || o.safe || o.tm === s.tm && o.ball) continue;
      s.x = x + s.vx * t; s.y = y + s.vy * t; s.d = Math.min(s.range, d + Math.hypot(s.vx, s.vy) * t);
      s.who = o; s.held = hit(w, s, o, i * h + t);
    }
    contacts.length = 0;
    for (let j = w.shots.length - 1; j >= 0; j--) {
      const s = w.shots[j], who = s.who;
      if (!s.stop && !who) continue;
      if (!who) w.ev.push(["x", s.i, round(s.x), round(s.y)]);
      if (!s.held && !s.extra) {
        const wallX = s.x <= RAD || s.x >= W - RAD, wallY = s.y <= RAD || s.y >= H - RAD;
        drop(w, clamp(s.x, RAD, W - RAD), clamp(s.y, RAD, H - RAD), 1, s.vx * (wallX || who ? -.37 : .32), s.vy * (wallY || who ? -.37 : .32), 0, s.i);
      }
      w.shots.splice(j, 1);
    }
  }
}
function ground(w, dt) {
  const drag = Math.exp(-dt * 4);
  for (let i = w.floor.length - 1; i >= 0; i--) {
    const c = w.floor[i]; c.age += dt;
    if (c.wait > 0) { c.wait = Math.max(0, c.wait - dt); continue; }
    c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= drag; c.vy *= drag;
    if (c.x < RAD || c.x > W - RAD) { c.vx *= -.6; c.x = clamp(c.x, RAD, W - RAD); }
    if (c.y < RAD || c.y > H - RAD) { c.vy *= -.6; c.y = clamp(c.y, RAD, H - RAD); }
    // 底線沒人撿就滾回來，免得整場都沒球。
    const side = c.x < LANE ? 0 : c.x > W - LANE ? 1 : -1;
    if (side >= 0 && c.age > 3) c.vx = side ? -140 : 140;
    let best, d = (R + RAD + 6) ** 2;
    for (const b of w.list) {
      if (b.away || b.ball || b.guard || b.stun || b.lock > 0 || b.dash || (b.hp ? side >= 0 : side !== b.home)) continue;
      const r = (b.x - c.x) ** 2 + (b.y - c.y) ** 2;
      if (r < d) { d = r; best = b; }
    }
    if (best) { best.ball = c.k; w.ev.push(["pick", best.id, c.k]); }
    if (best || c.age > 16) w.floor.splice(i, 1);
  }
  if ((w.refill -= dt) <= 0) {
    w.refill = w.team ? 2.8 : 5.2;
    if (w.floor.length < (w.team ? Math.max(2, w.list.length / 3) : Math.ceil(w.list.length / 5))) pair(w, 220 + w.rnd() * 210, 100 + w.rnd() * 480, 1);
    for (const tm of [0, 1]) if (w.team && w.list.some(b => b.home === tm && !b.hp && !b.away && !b.ball) && !w.floor.some(c => tm ? c.x > W - LANE : c.x < LANE))
      drop(w, tm ? W - LANE : LANE, 70 + w.rnd() * 540, 1, tm ? 165 : -165);
  }
  if ((w.special -= dt) <= 0) { w.special = 8 + w.rnd() * 3; pair(w, 260 + w.rnd() * 185, 95 + w.rnd() * 490, 2 + Math.floor(w.rnd() * 3)); }
}
function settle(w, time) {
  let a = 0, b = 0;
  for (const o of w.list) if (active(o)) { if (o.tm === 0) a++; else b++; }
  if (!time && (w.team ? a && b : a + b > 1)) return;
  if (w.team) {
    const diff = a - b || w.points[0] - w.points[1] || w.near[1] - w.near[0];
    w.last = diff ? +(diff < 0) : +(w.rnd() < .5);
    w.sc[w.last]++;
  }
  w.phase = !w.team || w.sc[w.last] === 2 ? "end" : "break";
  w.shots.length = 0; w.pause = 1.65; w.ev.push(["round", w.last, +time]);
}
export function step(w, dt) {
  w.t += dt;
  if (w.phase !== "play") { w.pause -= dt; if (w.pause <= 0 && w.phase === "break") startRound(w); return; }
  w.left = Math.max(0, w.left - dt);
  if (!w.left) return settle(w, true);
  for (const b of w.list) if (!b.away) {
    if (b.dash || b.safe) b.protectedUntil = w.t - dt + Math.max(b.dash, b.safe);
    b.nt += dt; b.safe = Math.max(0, b.safe - dt); b.lock -= dt;
    move(b, dt, true);
  }
  trace(w);
  flight(w, dt);
  for (const b of w.list) expire(b, dt);
  ground(w, dt); settle(w, false);
}
export const done = w => w.phase === "end" && w.pause <= 0;
export function result(w, cpu = []) {
  const tab = w.list.filter(b => !b.away && !cpu.includes(b.id)).map(({ id, f, tm, hp, out, k, catches, saves, fire, rolls, throws, side, falls }) =>
    ({ id, f, tm, hp, out, k, catches, saves, fire, rolls, throws, side, falls }));
  tab.sort((a, b) => w.team ? w.sc[b.tm] - w.sc[a.tm] || b.k - a.k || b.saves - a.saves : b.hp - a.hp || b.out - a.out || b.k - a.k);
  return Object.assign(tab, { sc: w.sc.slice() });
}
// 與 Walker、Crowd 共用 0..12，離場旗標只給斷線者。13 翻滾冷卻，14 接球，15 出手序號，17 蓄力。
export function snap(w) {
  const e = w.ev; w.ev = [];
  return { rd: w.rd, l: round(w.left), sc: w.sc.slice(), ph: w.phase, last: w.last, e,
    b: w.list.map(b => [b.id, round(b.x), round(b.y), round(b.a), b.hp, b.ball, b.away, round(b.dash), b.k, b.f, b.tm, b.n, round(b.nt),
      round(b.cd), round(b.guard), b.tag || 0, 0, b.since < 0 ? 0 : round(Math.min(1, (w.t - b.since) / FULL)), 0, round(b.stun), round(b.ice), round(b.safe), b.home]),
    air: w.shots.map(s => [s.i, s.o, s.k, round(s.x), round(s.y), round(s.vx), round(s.vy), round(s.d), round(s.range), +s.fire]),
    floor: w.floor.map(c => [c.i, c.k, round(c.x), round(c.y), round(c.wait), c.shot, round(c.age)]) };
}

// 電腦每隔一小段才看球，可能看太晚，也可能被假動作騙掉接球。
export function bot(w, id, dt) {
  const b = w.b[id];
  if (!b || b.away || w.phase !== "play" || (b.th -= dt) > 0) return;
  const rnd = w.rnd; b.th = .13 + rnd() * .1;
  let foe = nearest(w, b); if (!foe) return;
  const rival = w.b[b.rival];
  if (rival && w.t < b.until && active(rival) && rnd() < .6) foe = rival;
  const free = !w.team, small = w.team && w.list.length <= 4;
  if (b.hp && !b.guard && !b.dash && !b.stun) for (const s of w.shots) {
    if (s.tm === b.tm || b.saw === s.i) continue;
    const dx = b.x - s.x, dy = b.y - s.y, v = Math.hypot(s.vx, s.vy), t = (s.vx * dx + s.vy * dy) / (v * v);
    if (t <= 0 || t > .31 || Math.abs(dx * s.vy - dy * s.vx) / v > 83) continue;
    b.saw = s.i;
    if (!b.ball && rnd() < (free ? .08 : small ? .1 : .22)) input(w, id, { k: "c" });
    else if (!b.cd && rnd() < (free ? .88 : small ? .90 : .8)) input(w, id, { k: "d", a: Math.atan2(s.vy, s.vx) + (rnd() < .5 ? -1.57 : 1.57) });
    break;
  }
  if (w.t >= b.turn) {
    b.tx = !b.hp ? bench(b) : !w.team ? 135 + rnd() * 810 : b.home ? 730 + 180 * rnd() : 350 - 180 * rnd();
    b.ty = 65 + rnd() * (H - 130); b.turn = w.t + .45 + rnd() * .8;
  }
  let x = b.tx, y = b.ty;
  if (!b.ball) {
    let dist = Infinity;
    for (const c of w.floor) {
      if (b.hp ? c.x < LANE || c.x > W - LANE || w.team && +(c.x > W / 2) !== b.home : Math.abs(c.x - bench(b)) > LANE / 2) continue;
      const d = Math.hypot(b.x - c.x, b.y - c.y) - (c.k > 1 ? 55 : 0);
      if (d >= dist) continue;
      // 隊友更近就讓他撿，別全擠在同一顆飯糰上。
      if (w.team && w.list.some(o => o !== b && o.tm === b.tm && !o.away && o.hp === b.hp && !o.ball &&
        Math.hypot(o.x - c.x, o.y - c.y) + 10 < Math.hypot(b.x - c.x, b.y - c.y))) continue;
      dist = d; x = c.x; y = c.y;
    }
    b.wait = 0;
  } else if (ready(w, b)) {
    if (!b.wait) { b.wait = w.t + (free ? 2.45 : small ? 1.65 : 2.05) + rnd() * (free ? 4.2 : 3.2); b.power = rnd() < .45 ? .96 : rnd() * .65; }
    if (w.t >= b.wait - b.power) input(w, id, { k: "hold" });
    if (w.t >= b.wait) {
      const p = Math.min(1, (w.t - b.since) / FULL), err = free ? .61 : small ? .55 : .51;
      input(w, id, { k: "f", a: aim(b, foe, p) + (rnd() - .5) * err }); b.wait = 0;
    }
  }
  if (free && b.hp && b.ball && Math.hypot(b.x - foe.x, b.y - foe.y) < 285) {
    x = clamp(b.x + b.x - foe.x, 130, W - 130); y = clamp(b.y + b.y - foe.y, 60, H - 60);
    if (Math.hypot(x - b.x, y - b.y) < 35) { x = b.tx; y = b.ty; }
  }
  let dx = x - b.x, dy = y - b.y;
  const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
  for (const o of w.list) if (o !== b && !o.away && !!o.hp === !!b.hp) {
    const u = b.x - o.x, v = b.y - o.y, r = u * u + v * v;
    if (r > 0 && r < 120 * 120) { const f = 1.6 * (1 / Math.sqrt(r) - 1 / 120); dx += u * f; dy += v * f; }
  }
  setInput(w, id, dx, dy);
}
