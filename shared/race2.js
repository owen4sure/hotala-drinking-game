// 外送飆車。s 是沿中心線跑過的距離（不歸零），d 是往右的偏移，a 是車頭的世界角度。
import { lagOf, past, trace } from "./arena.js";
export const R = 28, SPEED = 267, EDGE = 184, LIMIT = 75;
export const ITEMS = ["道具", "可樂", "滷蛋", "油漬", "護罩", "蚵仔煎"];
const PI = Math.PI, TAU = 2 * PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
export const radius = b => b.big > 0 ? 42 : R;
const mod = (a, n) => a - Math.floor(a / n) * n;
const active = b => !b.out && !b.time;

// 兩半互為旋轉對稱。直道的起伏和髮夾彎半徑各不同，彎內另開一條窄巷。
function track(name, half, rad, wave) {
  const arc = PI * rad, L = (half * 2 + arc) * 2, map = { name, L, half, rad, arc, wave, spots: [], carts: [] };
  for (const base of [0, L / 2]) {
    for (const [f, k, d] of [[.085, "box", 0], [.19, "water", -55], [.27, "pad", 75], [.39, "box", 0], [.5, "water", 214], [.59, "pad", 45], [.69, "box", 0], [.79, "water", 84], [.91, "pad", -55], [.955, "box", 0]]) {
      const s = base + f * L / 2;
      if (k === "box") for (const offset of [-112, -38, 38, 112]) map.spots.push({ ...point(map, s, offset), k, s });
      else map.spots.push({ ...point(map, s, d), k, s });
    }
    for (const f of [.22, .535, .855]) map.carts.push({ s: base + f * L / 2, phase: f * 21, alley: f === .535 });
  }
  return map;
}
export function point(m, s, d = 0, out = {}) {
  const { L, half, arc, rad, wave } = m, t = mod(s + half, L), sign = t < L / 2 ? 1 : -1, u = t % (L / 2);
  let x, y, a, k, scale;
  if (u <= 2 * half) {
    const w = PI / half, z = u * w, slope = wave * w * Math.sin(z);
    x = u - half; y = -rad + wave * (1 - Math.cos(z)); a = Math.atan(slope);
    scale = Math.sqrt(1 + slope * slope); k = wave * w * w * Math.cos(z) / (scale * scale * scale);
  } else {
    a = (u - 2 * half) / rad; x = half + rad * Math.sin(a); y = -rad * Math.cos(a); k = 1 / rad; scale = 1;
  }
  out.x = sign * (x - d * Math.sin(a)); out.y = sign * (y + d * Math.cos(a));
  out.road = sign < 0 ? a - PI : a; out.scale = scale * (1 - d * k);
  out.bend = (u - 2 * half) / arc;
  return out;
}
export const MAPS = [track("夜市", 1170, 590, 0), track("河堤", 1420, 475, -150), track("老街", 1150, 595, 167)];
export function cart(m, c, t, out = {}) {
  return point(m, c.s, (c.alley ? 134 : 0) + (c.alley ? 99 : 156) * Math.sin(t * 1.75 + c.phase), out);
}
export const nose = f => clamp(Math.min(f - .24, .76 - f) * 10, 0, 1);
export const divider = f => f > .24 && f < .76;
export const width = f => EDGE + clamp(Math.min(f - .025, .975 - f) * 6, 0, 1) * 98;

export function newRace(list, { map = 0, team = false, rnd = Math.random } = {}) {
  const m = MAPS[map], w = { m, map, team, rnd, t: 0, left: LIMIT, end: 0, seq: 0, b: Object.create(null), list: [], shots: [], ev: [], events: [], carts: m.carts.map(c => cart(m, c, 0)) };
  list.forEach(({ id, tm, cpu = false }, i) => {
    const row = i >> 2, s = startS(i), d = (i % 4 - 1.5) * 70 + (row % 2 ? 7 : -7);
    const b = w.b[id] = { ...point(m, s, d), id, cpu, tm: team ? tm : i, slot: i, s, d, rank: i + 1, v: 0, vx: 0, vy: 0,
      n: 0, nt: 0, mx: 0, my: 0, charge: 0, boost: 0, slip: 0, pull: 0, push: 0, kick: 0, slow: 0, spin: 0, big: 0, safe: 0,
      out: 0, aw: 0, time: 0, item: 0, used: 0, th: 0, wall: 0, bump: 0, last: -1, hs: [],
      it: 0, hits: 0, spins: 0, drifts: 0, pads: 0, cuts: 0, wet: 0, bumps: 0 };
    b.a = b.road; w.list.push(b);
  });
  w.order = w.list.slice(); rank(w); trace(w); return w;
}
export function fromGame(g, rnd) {
  const ids = [...g.order, ...Object.keys(g.cpu)];
  return newRace(ids.map(id => ({ id, tm: g.tms[id], cpu: !!g.cpu[id] })), { map: g.map, team: !!g.A, rnd });
}
export function away(w, id, gone, dt) {
  const b = w.b[id]; if (!b || w.end) return;
  if (!gone) { if (b.out) { b.safe = 1.4; b.hs.length = 0; } b.aw = b.out = 0; return; }
  b.mx = b.my = b.charge = 0;
  if ((b.aw += dt) < 4 - 1e-8 || b.out) return;
  b.out = 1; b.v = b.push = b.kick = b.slip = b.spin = b.boost = b.big = b.slow = 0;
  for (const s of w.shots) if (s.o === id) s.dead = true;
}
export function egg(x, y, a) { return { x, y, vx: 830 * Math.cos(a), vy: 830 * Math.sin(a), rad: 14, life: .98 }; }
export function fly(s, dt) { s.x += s.vx * dt; s.y += s.vy * dt; return (s.life -= dt) <= 0; }
export function input(w, id, m) {
  const b = w.b[id]; if (!b || w.end || w.left <= 0 || !active(b) || b.aw) return;
  if (m.k === "i" && m.n > b.n) { b.mx = clamp(m.x || 0, -1, 1); b.my = +(m.y > 0); b.n = m.n; b.nt = 0; }
  if (m.k !== "f" || !b.item || b.spin > 0 || !(m.s > b.used)) return;
  const k = b.item; b.item = 0; b.used = m.s;
  if (k === 1) b.boost = 1.9;
  if (k === 4) b.safe = 3.5;
  if (k === 5) b.big = 3;
  if (k === 2 || k === 3) {
    const s = k === 2 ? egg(b.x, b.y, b.a) : { x: b.x - 42 * Math.cos(b.a), y: b.y - 42 * Math.sin(b.a), vx: 0, vy: 0, rad: 31, life: 7 };
    Object.assign(s, { i: ++w.seq, o: id, lag: k === 2 ? lagOf(m.l) : 0, oil: k === 3 });
    w.shots.push(s); w.ev.push(["s", s.i, id, s.x, s.y, b.a, m.s, k]);
  }
  w.ev.push(["use", id, k]);
}

// 撞牆後沿切線走，放手會輕輕回正。手機 Walker 也用這段。
export function drive(m, b, dt) {
  const r = radius(b), a = angle(b.a - b.road), turn = b.spin > 0 ? 0 : b.mx, drift = b.my && b.spin <= 0;
  b.released = 0;
  if (drift) b.charge = Math.min(1.6, b.charge + dt * (.32 + Math.abs(turn) * 1.6));
  else if (b.charge) {
    if (b.charge >= .22 && b.spin <= 0) { b.boost = Math.max(b.boost, .18 + b.charge * .62); b.released = 1; }
    b.charge = 0;
  }
  let h = a + dt * (turn * (drift ? 3.6 : 2.7) - a * (b.spin > 0 ? 8 : Math.abs(turn) < .05 ? 3.9 : .48));
  const power = b.spin > 0 ? .27 : b.slow > 0 ? .55 : drift ? .91 : b.boost > 0 ? 1.53 : 1;
  b.v += ((SPEED + b.pull) * power - b.v) * (1 - Math.exp(-dt * 5));
  // 甩尾時車頭先轉，輪胎沿原方向多滑一小段。
  b.slip += ((drift ? turn * .48 : 0) - b.slip) * (1 - Math.exp(-dt * 9));
  const old = b.bend, prev = b.d, dx = Math.cos(h - b.slip) * b.v + b.kick;
  b.s += dx * dt / b.scale; b.d += (Math.sin(h - b.slip) * b.v + b.push) * dt;
  b.push *= Math.exp(-dt * 6); b.kick *= Math.exp(-dt * 6);
  point(m, b.s, b.d, b);
  h -= angle(b.road - b.a + a) * .52;
  const split = divider(b.bend), cut = split && prev > 154, barrier = (16 + r) * nose(b.bend);
  const lo = cut ? 154 + barrier : r - EDGE, hi = split && !cut ? 154 - barrier : width(b.bend) - r;
  b.entered = cut && !divider(old); b.scrape = b.d < lo || b.d > hi;
  if (b.scrape) {
    b.d = clamp(b.d, lo, hi); b.v *= Math.exp(-dt * 4); b.push = b.slip = 0;
    h = Math.abs(h) > 2.12 ? Math.sign(h) * PI : 0;
    point(m, b.s, b.d, b);
  }
  b.a = angle(b.road + h);
  for (const k of timers) b[k] = Math.max(0, b[k] - dt);
}
const timers = ["spin", "safe", "boost", "slow", "big", "wall", "bump"];
const byPlace = (a, b) => a.out - b.out || (a.time || Infinity) - (b.time || Infinity) || b.s - a.s;
function rank(w) {
  w.order.sort(byPlace);
  const lead = w.order[0].s; let seats = 0;
  for (let i = 0; i < w.order.length; i++) {
    const b = w.order[i]; b.rank = i + 1; b.place = b.cpu ? b.rank : ++seats;
    b.pull = clamp((lead - b.s) * .052, 0, 26) + Math.max(0, 1 - w.t / 5) * Math.min(55, (-60 - startS(b.slot)) * .36);
  }
}
const startS = i => -60 - (i >> 2) * 78 - i % 2 * 22;
function prize(w, b) {
  const r = w.rnd(), back = b.rank > w.list.length / 2;
  return back ? r < .43 ? 1 : r < .72 ? 5 : r < .95 ? 2 : 4 : r < .42 ? 3 : r < .73 ? 4 : r < .95 ? 2 : 1;
}
// 兩個圓心在這一格做相對運動，求第一次相交比例。
function touch(x, y, dx, dy, r) {
  const c = x * x + y * y - r * r; if (c <= 0) return 0;
  const a = dx * dx + dy * dy, b = x * dx + y * dy, h = b * b - a * c;
  if (b >= 0 || h < 0) return 2;
  return c / (-b + Math.sqrt(h));
}
function collide(w, a, b) {
  const x = b.x - a.x, y = b.y - a.y, d = Math.hypot(x, y) || 1, nx = x / d, ny = y / d;
  const speed = Math.max(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny);
  const force = Math.min(440, Math.max(0, radius(a) + radius(b) - d) * 21 + 1.2 * speed + (a.big || b.big ? 130 : 0));
  const mass = p => (p.big ? 3 : 1) * (1 + p.v / 600), frac = mass(a) / (mass(a) + mass(b));
  function push(p, f) {
    p.push += f * (ny * Math.cos(p.road) - nx * Math.sin(p.road));
    p.kick += f * (nx * Math.cos(p.road) + ny * Math.sin(p.road));
    p.push = clamp(p.push, -350, 350); p.kick = clamp(p.kick, -230, 230);
  }
  push(a, -force * (1 - frac)); push(b, force * frac);
  if (!a.bump && !b.bump && force > 65) { a.bump = b.bump = .38; a.bumps++; b.bumps++; w.ev.push(["bump", a.id, b.id]); }
}
function encounters(w, b, dt) {
  const E = w.events, m = w.m, r = radius(b);
  for (const p of m.spots) {
    if (Math.abs(p.x - b.x) > 105 || Math.abs(p.y - b.y) > 105 || b.last === p.s) continue;
    const u = touch(b.x0 - p.x, b.y0 - p.y, b.dx, b.dy, r + (p.k === "box" ? 22 : 35));
    if (u <= 1) E.push({ u, b, k: p.k, p });
  }
  for (const p of w.carts) {
    if (Math.abs(p.x - b.x) > 110) continue;
    const u = touch(b.x0 - p.x0, b.y0 - p.y0, b.dx - p.x + p.x0, b.dy - p.y + p.y0, r + 27);
    if (u <= 1) E.push({ u, b, k: "cart" });
  }
  for (const s of w.shots) {
    if (s.dead || b.tm === w.b[s.o].tm || Math.abs(s.x - b.x) > 300 || Math.abs(s.y - b.y) > 300) continue;
    const p = s.lag ? past(w, b, s.lag) : b, q = s.lag ? past(w, b, s.lag + dt) : null;
    const x = q ? q.x : b.x0, y = q ? q.y : b.y0;
    const dx = s.vx * dt, dy = s.vy * dt, reach = r + s.rad;
    const vx = dx - (p.x - x), vy = dy - (p.y - y);
    let u = touch(s.x - x, s.y - y, vx, vy, reach);
    if (!s.oil && u <= 1) {
      // 兩圈都進入時，滷蛋不能已經飛出回溯圈。
      const now = touch(s.x - b.x, s.y - b.y, dx, dy, reach + 10);
      if (now > u) {
        if (now > 1 || Math.hypot(s.x - x + vx * now, s.y - y + vy * now) > reach) continue;
        u = now;
      } else if (Math.hypot(s.x - b.x + dx * u, s.y - b.y + dy * u) > reach + 10) continue; // 已經從現在的位置旁邊飛過去了
    }
    if (u <= 1 && u * dt <= s.life + 1e-9) E.push({ u, b, k: "hit", p: s });
  }
}
function resolve(w, e, dt) {
  const { b, p, k, u } = e; if (!active(b)) return;
  const t = w.t - (1 - u) * dt;
  if (k === "finish") {
    b.time = t; b.s = 2 * w.m.L; b.boost = b.charge = 0; point(w.m, b.s, b.d, b);
    if (!w.first) { w.first = t; w.left = 12 - (w.t - t); }
  } else if (k === "bump") { if (active(p)) collide(w, b, p); return; }
  else if (k === "hit") {
    if (p.dead || b.guard > t) return;
    p.dead = true; b.spin = .8; b.safe = 1.9; b.guard = t + 1.9; b.spins++; b.boost = b.charge = 0; w.b[p.o].hits++;
    w.ev.push(["hit", b.id, p.i, p.o, p.oil ? 3 : 2, p.x + p.vx * dt * u, p.y + p.vy * dt * u]); return;
  } else if (k === "cart") { if (b.guard > t || b.slow > 0) return; b.slow = .85; b.push = b.d > 0 ? -185 : 185; }
  else if (k === "wall") { if (b.wall) return; b.wall = .85; }
  else if (p) {
    if (b.last === p.s) return; b.last = p.s;
    if (k === "box") { if (b.item) return; b.item = prize(w, b); b.it++; }
    if (k === "pad") { b.boost = Math.max(b.boost, .88); b.pads++; }
    if (k === "water") { if (b.guard > t) return; b.wet++; b.slow = .83; }
  } else if (k === "cut") b.cuts++;
  else if (k === "drift") b.drifts++;
  w.ev.push([k, b.id, b.item]);
}
export function step(w, dt) {
  if (w.end) { w.end += dt; return; }
  if (!(dt > 0)) return;
  if (dt > .034) { for (let t = dt; t > 1e-8 && !w.end; t -= 1 / 30) step(w, Math.min(t, 1 / 30)); return; }
  dt = Math.min(w.left, dt); if (dt <= 0) { w.end = .001; return; }
  const E = w.events, L = w.list; E.length = 0;
  for (let i = 0; i < w.carts.length; i++) {
    const c = w.carts[i]; c.x0 = c.x; c.y0 = c.y; cart(w.m, w.m.carts[i], w.t + dt, c);
  }
  for (const b of L) {
    if (!active(b)) continue;
    const s = b.s; b.x0 = b.x; b.y0 = b.y; b.guard = w.t + b.safe; b.nt += dt;
    if (b.n && b.nt > .9) b.mx = b.my = b.charge = 0;
    drive(w.m, b, dt); b.dx = b.x - b.x0; b.dy = b.y - b.y0; b.vx = b.dx / dt; b.vy = b.dy / dt;
    if (b.released) E.push({ u: 0, b, k: "drift" });
    if (b.scrape && !b.wall) E.push({ u: 1, b, k: "wall" });
    if (b.entered) E.push({ u: 1, b, k: "cut" });
    const line = w.m.L * (s < w.m.L ? 1 : 2);
    if (b.s >= line && s < line) E.push({ u: (line - s) / (b.s - s), b, k: line === w.m.L ? "lap" : "finish" });
  }
  w.t += dt; w.left = Math.max(0, w.left - dt); trace(w);
  for (let i = 0; i < L.length; i++) {
    const b = L[i]; if (!active(b)) continue;
    encounters(w, b, dt);
    for (let j = 0; j < i; j++) {
      const p = L[j]; if (!active(p) || Math.abs(b.x - p.x) > 130 || Math.abs(b.y - p.y) > 130) continue;
      const u = touch(b.x0 - p.x0, b.y0 - p.y0, b.dx - p.dx, b.dy - p.dy, radius(b) + radius(p));
      if (u <= 1) E.push({ u, b, k: "bump", p });
    }
  }
  E.sort((a, b) => a.u - b.u || (a.p?.i || 0) - (b.p?.i || 0) || a.b.id.localeCompare(b.b.id));
  for (const e of E) resolve(w, e, dt);
  for (let i = w.shots.length - 1; i >= 0; i--) {
    const s = w.shots[i]; if (s.dead || fly(s, dt)) { w.ev.push(["x", s.i, s.x, s.y]); w.shots.splice(i, 1); }
  }
  rank(w);
  let count = 0, sides = 0;
  for (const b of L) if (!b.out && !b.cpu) { count++; sides |= 1 << b.tm; }
  if (w.left < 1e-8 || !L.some(active) || count < 2 || w.team && sides !== 3) { w.end = .001; w.shots.length = 0; }
}
export const done = w => w.end >= 1.35;
export function result(w) {
  const tab = w.order.filter(b => !b.cpu && !b.out);
  return tab.map(({ id, tm, time, s, it, hits, spins, drifts, pads, cuts, wet, bumps }) =>
    ({ id, tm, time, s, it, hits, spins, drifts, pads, cuts, wet, bumps, n: tab.length - tab.findIndex(p => time ? p.time === time : p.s === s) }));
}
const round = n => Math.round(n * 100) / 100;
export function snap(w) {
  const e = w.ev; w.ev = [];
  // 11、12 留給 Walker 的輸入編號和經過時間，第 6 格離場。
  return { t0: round(w.t), l: round(w.left), end: +!!w.end, first: +!!w.first, e,
    b: w.list.map(b => [b.id, round(b.x), round(b.y), b.a, round(b.v), b.place, b.out, round(b.safe), b.item, b.slot, b.tm, b.n, b.nt,
      round(b.s), round(b.d), round(b.spin), round(b.boost), round(b.big), round(b.charge), round(b.slow), round(b.pull), round(b.push), round(b.kick), b.time, b.used, round(b.slip)]),
    air: w.shots.map(s => [s.i, s.o, round(s.x), round(s.y), s.vx, s.vy, round(s.life), +s.oil]) };
}

// 電腦只轉向和用道具。每過一個彎重新選路，有時壓錯邊或放太早。
export function bot(w, id, dt) {
  const b = w.b[id]; if (!b || !active(b) || w.end || (b.th -= dt) > 0) return;
  const m = w.m, r = w.rnd; b.th = .08 + r() * .08;
  // 出發先跑自己的線，車多時別一窩蜂切往同一邊。
  if (b.s < 0 && b.plan == null) return;
  if (b.plan == null || b.s >= b.plan) {
    b.plan = b.s + 310 + r() * 390; b.lane = (r() - .46) * 230; b.skid = r() < .68;
  }
  if (!b.choice || b.s > b.choice) {
    b.choice = Math.floor((b.s + m.half) / (m.L / 2)) * m.L / 2 + m.L / 2 - m.half;
    b.risk = r() < .33;
  }
  const f = b.bend, aim = b.risk && f > -.13 && f < .8 ? 212 : f > .05 && f < .82 ? Math.min(91, b.lane + 48) : b.lane;
  const h = angle(b.a - b.road), err = clamp((aim - b.d) / 142, -.77, .77) - h;
  b.mx = clamp(err * 2 + (r() - .5) * .28, -1, 1);
  b.my = +(b.skid && !b.boost && b.charge < .5 + r() * .5 && f > -.12 && f < .84);
  if (b.item && r() < .22) {
    const target = w.list.find(p => active(p) && p.tm !== b.tm && p.s > b.s && p.s < b.s + 390 && Math.abs(p.d - b.d) < 62);
    if (b.item !== 2 || target || r() < .2) input(w, id, { k: "f", s: b.used + 1 });
  }
}
