// 水球大戰。座標用像素，格號從左上往右排。牆 1、木箱 2、保麗龍箱 3。
import { setInput, lagOf, trace, past } from "./arena.js";
export const W = 13, H = 11, S = 64, R = 20, SPEED = 208, FUSE = 2.4, LIMIT = 46, FLIGHT = .48;
export const MAPS = ["後巷", "冰庫", "夜市"], ITEMS = ["多一顆", "噴更遠", "跑更快", "踢水球", "救命針"];
const N = W * H, DIR = [1, W, -1, -W], EPS = 1e-7;
export const X = i => (i % W + .5) * S, Y = i => (Math.floor(i / W) + .5) * S;
export const cell = (x, y) => Math.floor(y / S) * W + Math.floor(x / S);
const at = b => cell(b.x, b.y);
export const edge = i => Math.min(i % W, W - 1 - i % W, Math.floor(i / W), H - 1 - Math.floor(i / W));
export const next = (i, d) => i + d < 0 || i + d >= N || d === 1 && i % W === W - 1 || d === -1 && !(i % W) ? -1 : i + d;
export const belt = i => (Math.floor(i / W) === 2 || Math.floor(i / W) === 8) && i % W >= 2 && i % W <= 10 ? Math.sign(6 - i % W) : 0;
const QUARTER = [
  ["0000023", "0101010", "0030200", "2101012", "0300200", "0000020"],
  ["0030030", "0101012", "0001000", "0120313", "0030100", "0200030"],
  ["0000020", "0101013", "2000000", "0310210", "0100023", "0000100"]
];
export function board(map) {
  return Array.from({ length: N }, (_, i) => +QUARTER[map][Math.min(10 - Math.floor(i / W), Math.floor(i / W))][Math.min(i % W, 12 - i % W)]);
}
const HOMES = [0, 130, 65, 4, 134, 68, 26, 104, 30, 108, 41];
function reset(w) {
  w.rd++; w.start = w.t; w.left = LIMIT; w.flood = 0; w.grid = board(w.map); w.items.fill(0); w.balls.length = w.air.length = 0;
  w.occ.fill(0); w.dirty = true; w.last = -1;
  const flip = w.rnd() < .5, vertical = w.rnd() < .5, seats = [0, 0];
  // 第二局多一顆、噴遠一格，混戰打到第三局再加強一次。
  const boost = Math.min(w.team ? 1 : 2, w.rd - 1);
  for (const b of w.list) {
    const team = w.team ? b.tm : (seats[0] > seats[1] ? 1 : 0), side = team ^ flip;
    const i = HOMES[seats[team]++], u = side ? 12 - i % W : i % W, v = Math.floor(i / W);
    const home = (vertical ^ team ? 10 - v : v) * W + u;
    // 選隊嚴重失衡時，額外補位也要有乾淨的出口。
    if (w.list.length > 12) for (const d of [0, 1, -1]) if (next(home, d) >= 0) {
      const j = home + d, mirror = j + 12 - 2*(j%W);
      w.grid[j] = w.grid[mirror] = w.grid[N-1-j] = w.grid[N-1-mirror] = 0;
    }
    Object.assign(b, { home, x: X(home), y: Y(home), vx: 0, vy: 0, mx: 0, my: 0, n: 0, nt: 0, lead: 0, a: side ? Math.PI : 0,
      cap: 1 + boost, range: 2 + boost, fast: 0, kick: 0, pin: w.team && w.sc[team] < w.sc[1 - team] ? 1 : 0,
      count: 0, slow: 0, down: 0, bubble: 0, struggle: 0, safe: 0, cd: 0,
      th: w.rnd() * .2, rank: w.rnd(), pts: 0, hs: [] });
  }
  w.ev.push(["round", w.rd]);
}
export function newSplash(list, team = false, map = 0, rnd = Math.random) {
  const w = { t: 0, rd: 0, team, map, rnd, pause: 0, end: 0, draws: 0, seq: 0, sc: Array(team ? 2 : list.length).fill(0),
    b: Object.create(null), list: [], ev: [], balls: [], air: [], items: new Uint8Array(N), occ: Array(N), risk: new Float64Array(N),
    queue: new Int16Array(N), dist: new Int16Array(N), path: new Int16Array(N), contacts: [] };
  for (const p of list) {
    const b = w.b[p.id] = { id: p.id, tm: team ? p.tm : w.list.length, f: p.f || "shrimp", away: 0, aw: 0, cpu: !!p.cpu,
      k: 0, d: 0, boxes: 0, saves: 0, it: 0, self: 0, side: 0, escapes: 0, sprays: 0 };
    w.list.push(b);
  }
  reset(w); return w;
}
export const fromGame = (g, rnd) => newSplash([...g.order, ...Object.keys(g.cpu)].map(id => ({ id, tm: g.tms[id], f: g.fs[id], cpu: !!g.cpu[id] })), !!g.A, g.map, rnd);

export const free = (w, i) => i >= 0 && !w.grid[i] && !w.occ[i] && edge(i) >= w.flood;
// 沿著走廊中央走。轉早了，先把剩下半格走完再轉。貼牆時也接受斜推。
function lane(w, b, horizontal, travel, server) {
  const i = at(b), dir = Math.sign(travel), d = horizontal ? dir : dir * W;
  const p = horizontal ? "x" : "y", q = horizontal ? "y" : "x", center = horizontal ? X(i) : Y(i), offset = (horizontal ? Y(i) : X(i)) - b[q];
  const j = next(i, d), ball = w.occ[j], forward = (b[p] - center) * dir;
  let open = j >= 0 && !w.grid[j] && !ball;
  if (ball && b.kick && !b.bubble && !ball.d && free(w, next(j, d)) && Math.abs(offset) < 6 && forward >= S / 2 - R - Math.abs(travel) - EPS && server) {
    ball.d = d; roll(w, ball);
    open = !w.occ[j];
  }
  // 還沒跨過格線就轉向，旁邊的巷口夠近就順著牆先滑過去。
  if (!open && Math.abs(offset) > S*.24 && forward >= -EPS) {
    const step = -Math.sign(offset) * (horizontal ? W : 1), corner = next(i, step);
    if (free(w, corner) && free(w, next(corner, d))) {
      b[q] -= Math.sign(offset) * Math.abs(travel); return true;
    }
    return false;
  }
  if (!open && forward >= S / 2 - R - EPS) return false;
  const align = Math.min(Math.abs(offset), Math.abs(travel) * 1.35);
  b[q] += Math.sign(offset) * align;
  if (Math.abs(offset) - align > S / 2 - R) return true;
  b[p] += dir * Math.min(Math.abs(travel), (open ? S : S / 2 - R) - forward);
  return true;
}
export function move(w, b, dt, server = false) {
  if (b.down || b.away) return;
  const speed = b.bubble ? 39 : (SPEED + b.fast * 24) * (b.slow > 0 ? .42 : 1);
  const ice = w.map === 1 && !b.bubble, k = ice ? 1 - Math.exp(-dt * 11) : 1;
  const drift = w.map === 2 ? belt(at(b)) * 60 : 0;
  b.vx += (b.mx * speed + drift - b.vx) * k; b.vy += (b.my * speed - b.vy) * k;
  const h = Math.abs(b.vx) >= Math.abs(b.vy), first = h ? b.vx : b.vy, second = h ? b.vy : b.vx;
  if (Math.abs(first) < 4) return;
  if (lane(w, b, h, first * dt, server)) b.a = h ? first > 0 ? 0 : Math.PI : Math.sign(first) * Math.PI / 2;
  else if (Math.abs(second) > 8) lane(w, b, !h, second * dt, server);
}
function roll(w, s) {
  const j = next(s.i, s.d);
  if (!free(w, j)) { s.d = 0; return; }
  w.occ[s.i] = 0; s.i = j; w.occ[j] = s; s.roll = w.t + .13; w.dirty = true;
}
function release(w, b, who) {
  b.bubble = 0; b.safe = 1; b.struggle = 0;
  if (who) who.saves++; else b.escapes++;
  w.ev.push(["save", b.id, b.x, b.y, who?.id || ""]);
}
function out(w, b, by) {
  b.d++; b.bubble = 0; b.down = 1; b.cd = 0; b.mx = b.my = 0;
  if (by && by.tm !== b.tm) { by.k++; by.pts++; b.rival = by.id; b.until = w.t + 12; }
  w.ev.push(["out", b.id, b.x, b.y, by?.id || ""]);
}
export function input(w, id, m) {
  const b = w.b[id]; if (!b || b.away || b.aw || w.pause || w.end || w.left <= 0) return;
  if (m.k === "i") { b.lead = lagOf(m.l); setInput(w, id, m.x, m.y, m.n | 0); return; }
  if (m.k !== "f" || b.cd > EPS) return;
  if (b.down) {
    // 場外瞄準按下時看到的最近對手，落點鎖死，不能回報命中。
    const lag = lagOf(m.l); let target, best = Infinity;
    for (const o of w.list) if (!o.away && !o.down && !o.bubble && o.tm !== b.tm) {
      const p = past(w, o, lag), d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < best) { best = d; target = p; }
    }
    if (!target) return;
    const x = b.x < W * S / 2 ? -S / 2 : (W + .5) * S;
    w.air.push({ id, i: ++w.seq, x0: x, y0: b.y, x: target.x, y: target.y, due: w.t + FLIGHT, lag });
    b.cd = 5; return;
  }
  if (b.bubble) {
    if (b.pin) { b.pin = 0; release(w, b); }
    else if (w.team) { w.ev.push(["help", id, b.x, b.y]); b.cd = .8; return; }
    else if (++b.struggle >= 9) release(w, b);
    b.cd = .095; return;
  }
  const i = at(b); if (b.count >= b.cap || !free(w, i)) return;
  const s = { id, i, range: b.range, due: w.t + FUSE, d: 0, seq: ++w.seq };
  w.occ[i] = s; w.balls.push(s); b.cd = .2; b.count++; w.dirty = true; w.ev.push(["put", id, i]);
}
export function away(w, id, gone, dt) {
  const b = w.b[id]; if (!b || w.end) return;
  if (!gone) { b.aw = b.away = 0; return; }
  b.mx = b.my = 0;
  if ((b.aw += dt) + EPS < 4 || b.away) return;
  b.away = 1; b.hs.length = 0;
  for (let j = w.balls.length - 1; j >= 0; j--) if (w.balls[j].id === id) { w.occ[w.balls[j].i] = 0; w.balls.splice(j, 1); w.dirty = true; }
  b.count = 0; w.air = w.air.filter(s => s.id !== id);
}
// 同一刻的連鎖共用原來的箱子，水柱不能穿過另一顆剛打掉的箱子。
export function cross(w, i, range, cells) {
  cells.push(i);
  for (const d of DIR) {
    let j = i;
    for (let k = 0; k < range; k++) {
      j = next(j, d); if (j < 0 || w.grid[j] === 1) break;
      cells.push(j); if (w.grid[j] || w.occ[j]) break;
    }
  }
}
function burst(w) {
  const broken = [], chain = w.balls.filter(s => s.due <= w.t + EPS).sort((a, b) => a.seq - b.seq);
  for (const s of chain) {
    const cells = [], by = w.b[s.id]; cross(w, s.i, s.range, cells);
    w.ev.push(["jet", s.id, cells]); by.count--; by.sprays++;
    for (const i of cells) {
      if (w.grid[i] > 1 && !broken.includes(i)) { broken.push(i); by.boxes++; }
      const other = w.occ[i]; if (other && !chain.includes(other)) chain.push(other);
    }
    for (const b of w.list) {
      if (b.away || b.down || b.safe > EPS || b.bubble || !cells.includes(at(b))) continue;
      // 沿已收到的方向補算到手機收到確認時，能走出水柱才算閃開。
      if (b.lead) {
        const p = { ...b };
        for (let t = b.lead; t > EPS; t -= 1/30) move(w, p, Math.min(t, 1/30));
        if (!cells.includes(at(p))) continue;
      }
      b.bubble = 5; b.by = s.id; b.struggle = b.cd = 0; b.vx = b.vy = 0;
      if (b === by) b.self++;
      w.ev.push(["hit", b.id, b.x, b.y, s.id]);
    }
  }
  for (const i of broken) { w.grid[i] = 0; if (w.rnd() < .72) w.items[i] = 1 + Math.floor(w.rnd() * 5); }
  for (const s of chain) { w.occ[s.i] = 0; w.balls.splice(w.balls.indexOf(s), 1); }
  w.dirty = true;
}
function land(w, s) {
  const by = w.b[s.id]; w.ev.push(["land", s.id, s.x, s.y]);
  for (const b of w.list) if (!b.down && !b.away && b.tm !== by.tm) {
    const p = past(w, b, s.lag);
    if (Math.hypot(p.x - s.x, p.y - s.y) <= S && Math.hypot(b.x - s.x, b.y - s.y) <= S) {
      b.slow = .5; by.side++; w.ev.push(["slow", b.id, b.x, b.y]);
    }
  }
}
function pickup(w, b, i) {
  const k = w.items[i]; if (!k) return;
  if (k === 1) b.cap = Math.min(5, b.cap + 1);
  if (k === 2) b.range = Math.min(7, b.range + 1);
  if (k === 3) b.fast = Math.min(3, b.fast + 1);
  if (k === 4) b.kick = 1;
  if (k === 5) b.pin = 1;
  b.it++; w.items[i] = 0; w.ev.push(["item", b.id, i, k]);
}
// 求兩個腳圈在這段位移中第一次相碰的比例，靜止、擦邊都算。
function touch(a, b) {
  const x = a.x0 - b.x0, y = a.y0 - b.y0, dx = a.x - b.x - x, dy = a.y - b.y - y;
  const c = x*x + y*y - 4*R*R, v = dx*dx + dy*dy, u = x*dx + y*dy;
  if (c <= 0) return 0;
  if (u >= 0 || u*u < v*c) return Infinity;
  return (-u - Math.sqrt(u*u - v*c)) / v;
}
function contacts(w, dt) {
  const q = w.contacts; q.length = 0;
  for (const b of w.list) if (!b.down && !b.away) {
    if (b.bubble) {
      for (const a of w.list) if (!a.away && !a.down && !a.bubble) {
        const t = touch(a, b); if (t <= 1) q.push({ t, a, b });
      }
    } else {
      const i = at(b);
      if (w.items[i]) {
        const dx = b.x - b.x0, dy = b.y - b.y0;
        const t = Math.max(0, dx ? (X(i) - Math.sign(dx) * S/2 - b.x0) / dx : 0, dy ? (Y(i) - Math.sign(dy) * S/2 - b.y0) / dy : 0);
        q.push({ t, b, i });
      }
    }
  }
  if (!q.length) return;
  q.sort((u, v) => u.t - v.t || (u.a || u.b).rank - (v.a || v.b).rank);
  for (const { t, a, b, i } of q) {
    if (!a) pickup(w, b, i);
    else if (b.bubble) {
      const x = b.x, y = b.y;
      b.x = b.x0 + (x - b.x0) * t; b.y = b.y0 + (y - b.y0) * t;
      if (a.tm === b.tm) { release(w, b, a); b.safe -= dt * (1 - t); }
      else out(w, b, a);
      w.ev.at(-1).push(a.x0 + (a.x - a.x0) * t, a.y0 + (a.y - a.y0) * t);
    }
  }
}
function point(w, tm, finish = false) {
  w.last = tm;
  if (tm >= 0) w.sc[tm]++; else w.draws++;
  w.end = +(finish || w.sc[tm] === 2 || w.draws >= 5); w.pause = w.end ? 1.55 : 1.1;
  w.balls.length = w.air.length = 0; w.occ.fill(0); w.ev.push(["point", tm]);
}
function referee(w) {
  let tm = -1, mixed = false;
  for (const b of w.list) if (!b.away && !b.down) {
    if (tm >= 0 && tm !== b.tm) mixed = true;
    tm = b.tm;
  }
  if (!mixed) { point(w, tm); return; }
  if (w.left > EPS) return;
  // 時間到，比存活人數、還能動的人數、這局擊倒數。完全相同就重打。
  const scores = w.sc.map(() => 0);
  for (const b of w.list) if (!b.away && !b.down) scores[b.tm] += 10000 + (b.bubble ? 0 : 100) + b.pts;
  const hi = Math.max(...scores); point(w, scores.indexOf(hi) === scores.lastIndexOf(hi) ? scores.indexOf(hi) : -1);
}
export function step(w, dt) {
  if (w.end && !w.pause) return;
  if (!w.end) {
    let side = -1, both = false;
    for (const b of w.list) if (!b.cpu && !b.away) { if (side !== -1 && b.tm !== side) both = true; side = b.tm; }
    if (!both) { if (side >= 0) w.sc[side] = 1; point(w, side, true); }
  }
  if (w.pause) {
    w.t += dt; w.pause = Math.max(0, w.pause - dt);
    if (!w.pause && !w.end) reset(w); return;
  }
  // 走到最近的事件才結算。剛好壓線的噴水算，晚一點的就清掉。
  while (dt > EPS && !w.pause) {
    const wet = w.flood < 5 ? 30 + 3 * w.flood - (w.t - w.start) : Infinity;
    let h = Math.min(dt, 1 / 30, w.left, Math.max(0, wet));
    for (const s of w.balls) h = Math.min(h, s.due - w.t, s.d ? s.roll - w.t : Infinity);
    for (const s of w.air) h = Math.min(h, s.due - w.t);
    for (const b of w.list) if (!b.away && b.bubble) h = Math.min(h, b.bubble);
    h = Math.max(0, h);
    for (const b of w.list) {
      b.x0 = b.x; b.y0 = b.y; b.nt += h; b.cd = Math.max(0, b.cd - h); b.slow = Math.max(0, b.slow - h); b.safe = Math.max(0, b.safe - h);
      move(w, b, h, true);
    }
    w.t += h; dt -= h; w.left = Math.max(0, w.left - h);
    contacts(w, h);
    for (const b of w.list) if (!b.down && !b.away && b.bubble && (b.bubble -= h) <= EPS) out(w, b, w.b[b.by]);
    if (w.balls.some(s => s.due <= w.t + EPS)) burst(w);
    for (const s of w.balls) if (s.d && s.roll <= w.t + EPS) roll(w, s);
    while (w.air.length && w.air[0].due <= w.t + EPS) land(w, w.air.shift());
    if (wet <= h + EPS) { w.flood++; w.ev.push(["flood", w.flood]); }
    if (w.flood) for (const b of w.list) if (!b.down && !b.away && edge(at(b)) < w.flood) out(w, b);
    referee(w);
  }
  trace(w);
}
export const done = w => !!w.end && !w.pause;
export function result(w) {
  const tab = w.list.filter(b => !b.cpu).map(({ id, tm, k, d, boxes, it, saves, self, side, escapes, sprays }) =>
    ({ id, tm, n: w.sc[tm], k, d, boxes, it, saves, self, side, escapes, sprays }));
  return Object.assign(tab.sort((a, b) => b.n - a.n || b.k - a.k || b.saves - a.saves), { sc: w.sc.slice() });
}
const r = n => Math.round(n * 1000) / 1000;
// 位置和輸入序號沿用 Walker。每包帶完整格子、道具和空中球，回前景時不必重播。
export function snap(w) {
  const e = w.ev; w.ev = [];
  return { rd: w.rd, l: r(w.left), sc: w.sc.slice(), pause: r(w.pause), last: w.last, flood: w.flood, end: w.end,
    grid: w.grid.join(""), items: w.items.join(""), e,
    balls: w.balls.map(s => [s.i, r(s.due - w.t), s.range, s.id, s.d, r((s.roll || w.t) - w.t)]),
    air: w.air.map(s => [s.i, s.x0, r(s.y0), r(s.x), r(s.y), r(s.due - w.t)]),
    b: w.list.map(b => [b.id, r(b.x), r(b.y), r(b.a), b.bubble ? Math.max(.001, r(b.bubble)) : 0, b.cap - b.count, b.down, r(b.safe), b.range, b.f, b.tm,
      b.n, r(b.nt), r(b.cd), b.pin, b.kick, b.fast, r(b.slow), b.struggle, b.away, r(b.vx), r(b.vy)]) };
}

// 電腦先找安全出口，再追水泡、撿道具、拆箱。沿用同一塊搜尋空間。
const distance = (i, j) => Math.abs(i%W - j%W) + Math.abs(Math.floor(i/W) - Math.floor(j/W));
const LINKS = Array.from({ length: N }, (_, i) => DIR.map(d => next(i,d)));
function risk(w) {
  if (!w.dirty) return;
  w.dirty = false; w.risk.fill(Infinity);
  const cells = [];
  for (const s of w.balls) {
    cells.length = 0; cross(w, s.i, s.range, cells);
    for (const i of cells) w.risk[i] = Math.min(w.risk[i], s.due);
  }
}
export function bot(w, id, dt) {
  const b = w.b[id]; if (w.pause || b.away || (b.th -= dt) > 0) return;
  b.th = .13 + w.rnd() * .09;
  if (b.down) { if (w.rnd() < .55) input(w, id, { k: "f" }); return; }
  if (b.bubble && (b.pin || !w.team && w.rnd() < .35)) input(w, id, { k: "f" });
  const start = at(b), wet = w.flood + +(w.left < 18 - w.flood * 3 && w.flood < 5);
  let target = 71, best = Infinity, close = false;
  for (const o of w.list) {
    if (o === b || o.down || o.away || o.tm === b.tm && !(o.bubble || b.bubble)) continue;
    const i = at(o), d = distance(start, i);
    if (d <= 4 && !o.bubble && o.tm !== b.tm) close = true;
    const cost = d - (o.id === b.rival && w.t < b.until ? 2 : 0) - (o.bubble && !b.bubble || b.bubble && o.tm === b.tm ? 10 : 0);
    if (cost < best) { best = cost; target = i; }
  }
  risk(w);
  // 先跑出上一顆的水柱再補球，避免連著封死自己的退路。
  if (!b.bubble && !b.cd && b.count < b.cap && free(w, start) && (!b.count || w.risk[start] === Infinity)) {
    let box = false;
    for (const d of DIR) if (w.grid[next(start, d)] > 1) box = true;
    if (w.rnd() < (close || box ? .62 : .08)) { input(w, id, { k: "f" }); risk(w); }
  }
  const Q = w.queue, D = w.dist, P = w.path;
  Q[0] = P[start] = start; D.fill(-1); D[start] = 0;
  let end = 1, goal = start, score = Infinity;
  const scared = w.risk[start] < Infinity && w.rnd() > .08;
  const offset = Math.floor(w.rnd() * 4);
  for (let j = 0; j < end; j++) {
    const i = Q[j], n = D[i], gap = distance(i, target);
    let cost = n * .54 + gap + w.rnd() * .46 - (w.items[i] ? 3 : 0);
    if (edge(i) < wet) cost += 20 * (wet - edge(i));
    if (w.risk[i] < Infinity && !b.bubble) cost += scared || w.risk[i] - w.t < 1 ? 14 : 2;
    if (b.bubble && !w.team) cost -= gap * 2;
    if (cost < score) { goal = P[i]; score = cost; }
    if (n >= 6 || n > 1 && n * .54 > score + 3 && !b.bubble) continue;
    for (let k = 0; k < 4; k++) {
      const z = LINKS[i][(k + offset) % 4];
      if (!free(w, z) || D[z] >= 0) continue;
      Q[end++] = z; D[z] = n + 1; P[z] = n ? P[i] : z;
    }
  }
  const dx = X(goal) - b.x, dy = Y(goal) - b.y;
  setInput(w, id, Math.abs(dx) > 5 ? Math.sign(dx) : 0, Math.abs(dy) > 5 ? Math.sign(dy) : 0);
}
