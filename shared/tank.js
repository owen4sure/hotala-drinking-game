// 酒桶坦克。迷宮用一格一個字元，0 通道、1 磚、2 木箱。走位、彈道與預測共用。
import { setInput, trace, past } from "./arena.js";
export const N = 11, CELL = 80, W = CELL * N, R = 26, RAD = 10, SPEED = 166, BALL = 392, CD = .48;
export const MAPS = ["酒窖", "灶腳", "大排檔"], ITEMS = ["", "三連發", "穿牆彈", "護盾", "地雷"];
const mid = W / 2, size = N * N, dirs = [1, -1, N, -N], clamp = (x, l, h) => Math.max(l, Math.min(h, x));
const col = i => (i % N + .5) * CELL, row = i => ((i / N | 0) + .5) * CELL, cell = (x, y) => (x / CELL | 0) + N * (y / CELL | 0);
const edge = b => Math.min(b.x, W - b.x, b.y, W - b.y);
function shuffle(L, rnd) {
  for (let i = L.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0, t = L[i]; L[i] = L[j]; L[j] = t; }
  return L;
}
// 從目的地往外標方向。產生迷宮也用它確認每條路都通。
function flood(w, to, stop = -1) {
  const { grid, queue, next } = w; next.fill(-1); next[to] = to; queue[0] = to; let n = 1;
  for (let i = 0; i < n; i++) {
    const p = queue[i];
    for (const d of dirs) {
      const q = p + d;
      if (q < 0 || q >= size || next[q] >= 0 || grid[q] || d === 1 && q % N === 0 || d === -1 && p % N === 0) continue;
      next[q] = p; queue[n++] = q; if (q === stop) return n;
    }
  }
  return n;
}
function maze(w) {
  const g = w.grid, rnd = w.rnd, list = []; g.fill(0);
  for (let i = 0; i < size / 2 - 1; i++) {
    const x = i % N, y = i / N | 0;
    if (!x || x === N - 1 || !y || Math.abs(x - 5) + Math.abs(y - 5) <= 1) continue;
    const bar = w.map === 1 ? x % 2 : w.map === 2 ? y % 2 : x % 2 && y % 2;
    list.push([i, rnd() + (bar ? .58 : 0)]);
  }
  let count = 0;
  for (const [i] of list.sort((a, b) => b[1] - a[1])) {
    const j = size - 1 - i; g[i] = g[j] = count % 3 === 1 ? 2 : 1;
    if (flood(w, 0) !== size - 2 * (count + 1)) g[i] = g[j] = 0;
    else if (++count === 17) break;
  }
  // 外圈也放成對的掩體，保留每隊十一個出發點。
  for (const i of [2, 8, 2 * N, 8 * N]) {
    const j = size - 1 - i; g[i] = g[j] = 2;
    if (flood(w, 0) !== size - 2 * (count + 1)) g[i] = g[j] = 0; else count++;
  }
  w.layout = g.join("");
}
export function newTank(list, { team = false, map = 0, goal = team ? 4 : 3, rnd = Math.random } = {}) {
  const w = { rnd, team, goal, map, t: 0, left: 150, rd: 0, end: 0, seq: 1, b: {}, ev: [], sc: Array(team ? 2 : list.length).fill(0),
    grid: new Uint8Array(size), queue: new Int16Array(size), next: new Int16Array(size), shots: [], items: [], mines: [], beans: [] };
  list.forEach(({ id, tm }, i) => w.b[id] = { id, tm: team ? tm : i, k: 0, d: 0, bank: 0, self: 0, it: 0, push: 0, boxes: 0, out: 0, aw: 0 });
  w.all = Object.values(w.b); round(w); return w;
}
function round(w) {
  const { rnd, all } = w;
  if (w.rd > 0) w.map = (w.map + 1 + (rnd() * 2 | 0)) % MAPS.length;
  w.rd++; maze(w); w.shots.length = w.items.length = w.mines.length = w.beans.length = 0;
  w.time = 0;
  // 多人混戰通常要打更多回合。打到尾聲時讓火勢提早逼近，保留三分決勝。
  const limit = w.team || all.length <= 3 ? 19 : Math.max(7, 19 - all.length * 1.18);
  w.limit = w.t < 85 ? limit : Math.min(limit, w.t < 104 ? 6 : 4.5);
  w.nextDrop = .35; w.fire = w.pause = 0; w.win = -1;
  const pads = [], order = shuffle(all.slice(), rnd), flip = rnd() < .5, count = [0, 0];
  for (let i = 0; i < size; i++) if (!w.grid[i] && (i % N === 0 || (i < N || i >= size - N) && i % N < 5)) pads.push(i);
  shuffle(pads, rnd);
  for (let j = 0; j < order.length; j++) {
    const b = order[j], side = w.team ? b.tm : j % 2, p = pads[count[side]++], i = side === +flip ? p : size - 1 - p;
    const x = col(i), y = row(i), a = Math.atan2(mid - y, mid - x);
    Object.assign(b, { x, y, a, dir: a, vx: 0, vy: 0, kx: 0, ky: 0, mx: 0, my: 0, n: 0, nt: 0, hs: [], down: b.out, dead: 0,
      cd: 0, lt: 0, am: 3, power: 0, shield: 0, bean: 0, th: rnd() * .25, think: (w.team || all.length <= 4 ? 2.8 : .8) + rnd() * 1.6, sign: rnd() < .5 ? -1 : 1 });
  }
}
export function away(w, id, gone, dt) {
  const b = w.b[id]; if (!b) return;
  if (!gone) { if (b.out && !b.dead && !w.pause && !w.end) { b.down = 0; b.hs.length = 0; } b.out = b.aw = 0; return; }
  b.mx = b.my = 0;
  if (b.out || (b.aw += dt) < 4 - 1e-6) return;
  b.out = b.down = 1; b.vx = b.vy = b.kx = b.ky = 0;
}
// 兩台車擠進同一個路口時，各讓半個車身，貼牆的一側留在原地。
export function separate(b, x, y, grid) {
  const dx = b.x - x, dy = b.y - y, d2 = dx * dx + dy * dy;
  if (d2 >= 4 * R * R || !d2) return;
  const k = R / Math.sqrt(d2) - .5, X = b.x + dx * k, Y = b.y + dy * k;
  if (block(grid, X, b.y, R) === -1) b.x = X;
  if (block(grid, b.x, Y, R) === -1) b.y = Y;
}
function block(g, x, y, r) {
  if (x < r || y < r || x > W - r || y > W - r) return -2;
  for (let j = (y - r) / CELL | 0; j <= (y + r - .001) / CELL; j++)
    for (let i = (x - r) / CELL | 0; i <= (x + r - .001) / CELL; i++) if (g[j * N + i]) return j * N + i;
  return -1;
}
export function drive(b, dt, g) {
  const k = 1 - Math.exp(-dt * 13), drag = Math.exp(-dt * 7);
  const vx = b.mx * SPEED, vy = b.my * SPEED;
  const x = b.x + vx * dt + (b.vx - vx) * k / 13 + b.kx * (1 - drag) / 7;
  const y = b.y + vy * dt + (b.vy - vy) * k / 13 + b.ky * (1 - drag) / 7;
  b.vx += (vx - b.vx) * k; b.vy += (vy - b.vy) * k;
  if (Math.abs(b.vx) + Math.abs(b.vy) > 15) {
    const d = Math.atan2(b.vy, b.vx) - b.dir;
    b.dir += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * 10));
  }
  b.kx *= drag; b.ky *= drag;
  if (block(g, x, b.y, R) === -1) b.x = x;
  if (block(g, b.x, y, R) === -1) b.y = y;
}
export function marble(x, y, a, power) {
  return { x, y, vx: Math.cos(a) * BALL, vy: Math.sin(a) * BALL, rad: RAD, pierce: power === 2, hops: 0, d: 0, rem: 0, box: -1 };
}
// 固定小步長，手機、伺服器和瞄準線在牆角也走同一條路。
export function fly(s, dt, g) {
  for (s.rem += dt; s.rem >= 1 / 120 - 1e-9; s.rem -= 1 / 120) {
    const x = s.x + s.vx / 120, y = s.y + s.vy / 120;
    const wall = block(s.pierce ? EMPTY : g, x, y, RAD);
    if (wall !== -1) {
      if (wall >= 0 && g[wall] === 2) { s.box = wall; return true; }
      if (s.hops === 2) return true;
      const grid = s.pierce ? EMPTY : g, X = block(grid, x, s.y, RAD) !== -1, Y = block(grid, s.x, y, RAD) !== -1;
      if (X || !Y) s.vx *= -1;
      if (Y || !X) s.vy *= -1;
      s.hops++;
    } else { s.x = x; s.y = y; }
    s.d += BALL / 120;
    if (s.d >= BALL * 3.5 || s.d >= s.stop) return true;
  }
  return false;
}
const EMPTY = new Uint8Array(size);
export const spread = (a, n) => a + (n === 0 ? 0 : n === 1 ? -.21 : .21);
export function fire(w, id, a, tag = 0, lag = 0) {
  const b = w.b[id];
  if (!b || w.end || w.pause || b.down || b.aw || !Number.isFinite(a)) return false;
  b.lt = tag | 0;
  if (b.cd > 0 || !b.am) return false;
  b.a = a; b.cd = CD;
  const count = b.power === 1 ? Math.min(b.am, 3) : 1;
  for (let n = 0; n < count; n++) {
    const s = marble(b.x, b.y, spread(a, n), b.power);
    s.o = id; s.i = w.seq++; s.lag = lag; b.am--; w.shots.push(s);
    w.ev.push(["s", s.i, id, b.x, b.y, spread(a, n), b.power, b.lt, n]);
  }
  b.power = 0; return true;
}
export function bean(w, id, x, y) {
  const b = w.b[id];
  if (!b?.dead || b.aw || b.out || w.end || w.pause || b.bean !== 0 || !Number.isFinite(x) || !Number.isFinite(y)) return false;
  x = clamp(x, 0, 1) * W; y = clamp(y, 0, 1) * W; b.bean = -1;
  w.beans.push({ id, x, y, t: .36 }); w.ev.push(["lob", id, x, y]); return true;
}
function hit(w, b, by, s, why) {
  if (w.end || w.pause || b.down) return;
  const guard = b.shield && why !== "fire", k = w.b[by];
  const event = ["hit", b.id, by, s?.i || 0, guard ? "guard" : why, b.x, b.y, s?.hops || 0];
  if (s) event.push(s.x, s.y);
  w.ev.push(event);
  if (guard) { b.shield = 0; return; }
  b.down = b.dead = 1; b.bean = 3; b.d++; b.vx = b.vy = b.mx = b.my = 0;
  if (k === b) b.self++; else if (k) { b.rival = k.id; b.rematch = w.rd + 1; k.k++; if (s?.hops) k.bank++; }
}
function drop(w) {
  w.nextDrop += 1.9;
  if (w.items.length >= 6) return;
  for (let t = 0; t < 20; t++) {
    const p = w.rnd() * 60 | 0, x = col(p), y = row(p);
    if (w.grid[p] || w.grid[size - 1 - p] || Math.min(x, y, W - x) < w.fire + 70 || w.items.some(i => i.p === p || i.p === size - 1 - p)) continue;
    const k = w.nextDrop < 3 ? 3 : 1 + (w.rnd() * 4 | 0);
    for (const i of [p, size - 1 - p]) w.items.push({ p: i, k, x: col(i), y: row(i), born: w.time });
    break;
  }
}
function gadgets(w, dt) {
  if (w.time >= w.nextDrop) drop(w);
  for (let i = w.items.length - 1; i >= 0; i--) {
    const c = w.items[i]; if (w.time - c.born < .32) continue;
    for (const b of w.all) if (!b.down && Math.hypot(c.x - b.x, c.y - b.y) < 45) {
      w.items.splice(i, 1); b.it++;
      if (c.k === 3) b.shield = 1;
      else if (c.k === 4) w.mines.push({ x: b.x, y: b.y, by: b.id, t: .65 });
      else b.power = c.k;
      w.ev.push(["item", b.id, c.k, c.x, c.y]); break;
    }
  }
  for (let i = w.mines.length - 1; i >= 0; i--) {
    const m = w.mines[i]; if ((m.t -= dt) > 0) continue;
    for (const b of w.all) if (!b.down && b.tm !== w.b[m.by].tm && Math.hypot(m.x - b.x, m.y - b.y) < R + 17) {
      hit(w, b, m.by, null, "mine"); w.mines.splice(i, 1); break;
    }
  }
  for (let i = w.beans.length - 1; i >= 0; i--) {
    const c = w.beans[i]; if ((c.t -= dt) > 0) continue;
    w.beans.splice(i, 1); w.ev.push(["pop", c.x, c.y]);
    for (const b of w.all) if (!b.down && Math.hypot(c.x - b.x, c.y - b.y) < 105) {
      const a = Math.atan2(b.y - c.y, b.x - c.x); b.kx = Math.cos(a) * 440; b.ky = Math.sin(a) * 440; w.b[c.id].push++;
    }
  }
}
function projectiles(w, dt) {
  if (!w.shots.length) return;
  const cache = new Map(), boxes = [];
  for (let t = dt; t > 1e-6 && w.shots.length; t -= 1 / 120) {
    const h = Math.min(t, 1 / 120);
    for (const s of w.shots) {
      s.stopNow = fly(s, h, w.grid);
      if (s.box < 0) continue;
      // 同一步碰箱，按進入箱面的時間破箱，其他彈珠繼續走。
      const dx = col(s.box) - s.x, dy = row(s.box) - s.y, r = CELL / 2 + RAD;
      s.contact = Math.max(0, s.vx ? (dx - Math.sign(s.vx) * r) / s.vx : 0, s.vy ? (dy - Math.sign(s.vy) * r) / s.vy : 0) - s.rem;
      boxes.push(s);
    }
    if (boxes.length) {
      boxes.sort((a, b) => a.contact - b.contact || (a.o < b.o ? -1 : a.o > b.o ? 1 : 0));
      for (const s of boxes) {
        if (!w.grid[s.box]) { s.box = -1; s.stopNow = fly(s, 0, w.grid); }
        if (s.box >= 0) { w.grid[s.box] = 0; w.b[s.o].boxes++; w.ev.push(["box", s.box]); }
      }
      w.layout = w.grid.join(""); boxes.length = 0;
    }
    for (let i = w.shots.length - 1; i >= 0; i--) {
      const s = w.shots[i], owner = w.b[s.o];
      let pos = s.lag && cache.get(s.lag);
      if (s.lag && !pos) cache.set(s.lag, pos = {});
      if (!s.stopNow) for (const o of w.all) {
        if (o.down || (o === owner ? !s.hops : o.tm === owner.tm)) continue;
        const p = !pos ? o : pos[o.id] ??= past(w, o, s.lag);
        if ((p.x - s.x) ** 2 + (p.y - s.y) ** 2 < (R + RAD) ** 2 &&
            (o.x - s.x) ** 2 + (o.y - s.y) ** 2 <= (R + RAD + (o === owner ? 0 : 10)) ** 2) {
          hit(w, o, s.o, s, "ball"); s.stopNow = true; break;
        }
      }
      if (s.stopNow) { w.ev.push(["x", s.i, s.d]); w.shots.splice(i, 1); owner.am++; }
    }
  }
}
export function step(w, dt) {
  w.t += dt;
  if (w.end) { w.end += dt; return; }
  w.left = Math.max(0, w.left - dt);
  if (!w.left) { w.shots.length = 0; w.end = .001; return; }
  if (w.pause) { if ((w.pause -= dt) <= 0) round(w); return; }
  w.time += dt; w.fire = mid * clamp(w.time * 2 / w.limit - 1, 0, 1);
  for (const b of w.all) {
    if (b.down) { if (b.bean > 0) b.bean = Math.max(0, b.bean - dt); continue; }
    b.nt += dt; b.cd = Math.max(0, b.cd - dt);
    drive(b, dt, w.grid); if (!b.cd) b.a = b.dir;
  }
  for (let i = 0; i < w.all.length; i++) {
    const b = w.all[i]; if (b.down) continue;
    for (let j = i + 1; j < w.all.length; j++) {
      const o = w.all[j]; if (o.down) continue;
      const x = b.x, y = b.y;
      separate(b, o.x, o.y, w.grid); separate(o, x, y, w.grid);
    }
  }
  trace(w);
  if (w.time < w.limit) { gadgets(w, dt); projectiles(w, dt); }
  let last = -1;
  for (const b of w.all) if (!b.down) {
    if (edge(b) < w.fire) hit(w, b, "", null, "fire");
    else if (last === -1) last = b.tm; else if (last !== b.tm) last = -2;
  }
  if (last !== -2 || w.time >= w.limit) {
    w.shots.length = 0; w.win = last >= 0 ? last : -1; w.pause = 1.65;
    if (w.win >= 0 && ++w.sc[last] === w.goal) w.end = .001;
  }
}
export const done = w => w.end >= 1.65;
export const result = w => w.all.map(({ id, tm, k, d, bank, self, it, push, boxes }) =>
  ({ id, tm, n: w.sc[tm], k, d, bank, self, it, push, boxes })).sort((a, b) => b.n - a.n || b.k - a.k);
const r = n => Math.round(n * 100) / 100;
export function snap(w) {
  const e = w.ev; w.ev = [];
  return { e, goal: w.goal, rd: w.rd, map: w.map, grid: w.layout, sc: w.sc.slice(), win: w.win, pause: r(w.pause), end: !!w.end, l: r(w.left), time: r(w.time), limit: w.limit, fire: r(w.fire),
    b: w.all.map(b => [b.id, r(b.x), r(b.y), r(b.a), r(b.dir), b.am, b.down, b.shield, b.k, b.power, b.tm, b.n, r(b.nt), r(b.bean), b.out, b.lt]),
    items: w.items.map(c => [c.x, c.y, c.k, r(c.born)]), mines: w.mines.map(m => [r(m.x), r(m.y), m.by, r(m.t)]),
    shots: w.shots.map(s => [s.i, s.o, r(s.x), r(s.y), r(s.vx), r(s.vy), s.hops, +s.pierce, r(s.d)]) };
}

// 電腦沿通道找人，遇到來彈試著橫移。轉向和開火都留反應時間。
function clear(w, b, x, y, radius) {
  const dx = x - b.x, dy = y - b.y, n = Math.ceil(Math.hypot(dx, dy) / 18);
  for (let j = 1; j <= n; j++) if (block(w.grid, b.x + dx * j / n, b.y + dy * j / n, radius) !== -1) return false;
  return true;
}
function steer(w, b, x, y) {
  const from = cell(b.x, b.y), to = cell(x, y);
  if (from !== to && !clear(w, b, x, y, R)) {
    flood(w, to, from);
    const p = w.next[from];
    if (p >= 0 && clear(w, b, col(p), row(p), R)) { x = col(p); y = row(p); }
    else { x = col(from); y = row(from); }
  }
  return Math.atan2(y - b.y, x - b.x);
}
export function bot(w, id, dt, skill = .5) {
  const b = w.b[id], rnd = w.rnd;
  if (!b || b.out || w.end || w.pause || (b.th -= dt) > 0) return;
  b.th = .14 + rnd() * .15;
  const rival = w.rd <= b.rematch ? b.rival : null;
  let foe, d = Infinity;
  for (const o of w.all) if (!o.down && b.tm !== o.tm) {
    const dist = Math.hypot(o.x - b.x, o.y - b.y);
    if (dist < d + (o.id === rival ? 105 : 0) - (foe?.id === rival ? 105 : 0)) { d = dist; foe = o; }
  }
  if (!foe) return;
  if (b.down) { if (b.dead && !b.bean && rnd() < .12) bean(w, id, (foe.x + rnd() * 120 - 60) / W, (foe.y + rnd() * 120 - 60) / W); return; }
  const slow = w.team || w.all.length <= 4;
  const see = b.power === 2 || clear(w, b, foe.x, foe.y, RAD), hot = edge(b) < w.fire + 115 && w.time > w.limit * .44;
  let a = Math.atan2(foe.y - b.y, foe.x - b.x);
  if (b.think <= w.time && !b.cd && b.am && (see || rnd() < .13)) {
    const lead = d / BALL * rnd() * 1.25, aim = Math.atan2(foe.y + foe.vy * lead - b.y, foe.x + foe.vx * lead - b.x);
    const q = aim + (rnd() - .5) * (.93 - skill * .6);
    if (clear(w, b, b.x + Math.cos(q) * 125, b.y + Math.sin(q) * 125, RAD)) {
      fire(w, id, q); b.think = w.time + (slow ? 2.1 : .85) + rnd() * 1.35;
    }
  }
  let item, near = Math.min(slow ? 470 : 250, d);
  for (const c of w.items) {
    const l = Math.hypot(c.x - b.x, c.y - b.y);
    if (l < near && !(c.k === 3 && b.shield) && edge(c) > w.fire + 40) { item = c; near = l; }
  }
  if (hot) a = steer(w, b, mid, mid);
  else if (item) a = steer(w, b, item.x, item.y);
  else if (!see || d > 420) a = steer(w, b, foe.x, foe.y);
  else { if (rnd() < .18) b.sign *= -1; a += b.sign * (d < (slow ? 270 : 170) ? 2.45 : 1.38); }
  if (!hot && rnd() < .6 + skill * .55) for (const s of w.shots) {
    if (s.o === id ? !s.hops : w.b[s.o].tm === b.tm) continue;
    const dx = b.x - s.x, dy = b.y - s.y, f = (dx * s.vx + dy * s.vy) / BALL, l = (dy * s.vx - dx * s.vy) / BALL;
    if (f < 0 || f > 190 || Math.abs(l) > 65) continue;
    a = Math.atan2(s.vy, s.vx) + (l < 0 ? -1 : 1) * Math.PI / 2; break;
  }
  setInput(w, id, Math.cos(a), Math.sin(a));
}
