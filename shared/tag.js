// 鞭炮鬼抓人與搶板凳共用腳圈和走位。
import { walk, use, inWall, setInput, TAG_MAP, R, W, H } from "./arena.js";
export const TOUCH = 74, MAXT = 40;
export const footDistance = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * TOUCH / 60);
const r = Math.round, r2 = v => r(v * 100) / 100;
export function runners(list, teams, map, rnd) {
  use(map);
  const b = {}, n = list.length;
  list.forEach((p, i) => {
    const a = i / n * Math.PI * 2 + (map===TAG_MAP && n===4 ? .21 : .4), q = map===TAG_MAP ? (n<=4 ? 128 : 290) : n <= 6 ? 300 : 520;
    let x = W / 2 + Math.cos(a) * q, y = H / 2 + Math.sin(a) * q;
    for (let k = 0; k < 30 && inWall(x, y, R + 6); k++) { x += (W / 2 - x) * .06; y += (H / 2 - y) * .06; }
    b[p.id] = { direct: true, misses: 0, safe: 0, id: p.id, f: p.f, tm: teams ? p.tm : i, x, y, a: a + Math.PI, down: 0, hp: 1,
      cd: 0, mx: 0, my: 0, vx: 0, vy: 0, n: 0, nt: 0, th: rnd() * .3, sd: rnd() * 9 };
  });
  return b;
}
export const alive = w => Object.values(w.b).filter(b => !b.down);
export const done = w => w.end >= 2;
export function run(w, dt) {
  if (w.end || w.left <= 0) { w.end += dt; return; }
  use(w.map); w.t += dt; w.left = Math.max(0, w.left - dt);
  for (const b of Object.values(w.b)) {
    b.safe = Math.max(0, b.safe - dt);
    if (b.down && (b.down -= dt) <= 1e-6) {
      b.down = 0; b.hp = 1; b.safe = .65;
    }
  }
  const L = alive(w);
  for (const b of L) {
    b.nt += dt; if (b.sit) continue;
    const x=b.x,y=b.y;
    walk(b, dt);
    if (w.bombs) b.travel=(b.travel || 0)+Math.hypot(b.x-x,b.y-y);
    if (Math.hypot(b.vx, b.vy) > 30) b.a = Math.atan2(b.vy, b.vx);
  }
  return L;
}
// 快照保留舊手機的欄位順序，14 坐下，18 持有鞭炮。
export const row = (b, fuse = 0) => [b.id, r(b.x * 10) / 10, r(b.y * 10) / 10, r2(b.a), b.hp, fuse, +!!b.down, +!!b.safe, b.misses, b.f, b.tm, b.n, +b.nt.toFixed(3), 0, b.sit ? 1 : 0, 0, 0, 0, b.hold || 0, 1];

export function newTag(list, teams, map = 0, rnd = Math.random) {
  map = TAG_MAP;
  const b = runners(list, teams, map, rnd);
  for (const p of Object.values(b)) Object.assign(p, { pass: 0, hold: 0, out: 0, lit: 0 });
  return { t: 0, left: MAXT, next:.9, quiet:0, map, b, bombs: [], ev: [], end: 0, rnd };
}
export function step(w, dt) {
  let m = w.bombs[0];
  if (m && !w.b[m.id]) { w.fuse=m.left; w.bombs.length = 0; m = null; }
  for (const b of Object.values(w.b)) b.hold = +(b.id === m?.id);
  const L = run(w, dt); if (!L) return;
  remember(w);
  w.quiet+=dt;
  for (const b of L) if (b.travel>=TOUCH) {
    b.travel=0; w.quiet=0;
  }
  if (w.quiet>=6 && !w.suspended) {
    w.cancelled=true; w.left=0; w.end=.001; return;
  }
  if (!m) {
    if (w.t < w.next || w.left < 1.1) return;
    const pool = L.filter(o => !o.safe);
    if (!pool.length) return;
    let b = pool[Math.floor(w.rnd() * pool.length)];
    // 隨機抽兩到三次，優先給較少拿過的人。
    for (let i=1;b.lit && (i===1 || i===2 && w.rnd()<.25);i++) {
      const other=pool[Math.floor(w.rnd()*pool.length)];
      if (other.lit<b.lit) b=other;
    }
    b.hold = 1; b.lit++;
    m = { id: b.id, T: 5, left: w.fuse ?? 5, since: w.left }; w.fuse=null;
    w.bombs.push(m);
    w.ev.push(["lit", b.id]);
  }
  const b = w.b[m.id]; m.left -= dt;
  if (m.left <= 1e-6 || w.left <= 1e-6) {
    b.hold = b.hp = 0; b.down = 1; b.out = w.t; if (!m.covered) b.misses++; w.next = w.t + .65;
    w.ev.push(["boom", b.id, r(b.x), r(b.y), 1]); w.bombs.length = 0; return;
  }
  // 接炮當下已重疊的腳圈，必須先分開才算下一次碰觸。
  // 照手機回報換手的兩人，真正碰上可能晚一點，半秒內拉開才算分開。
  m.blocked = (m.blocked || []).filter(id => w.b[id] && footDistance(b, w.b[id]) < (id === m.back?.id && w.left > m.back.until ? m.back.far : TOUCH));
  let distance = Infinity, targets = [];
  for (const o of L) {
    if (o.tm === b.tm || o.safe || m.blocked.includes(o.id) || footDistance(o, b) >= TOUCH) continue;
    const d = Math.hypot(o.x - b.x, o.y - b.y);
    if (d < distance) { distance = d; targets = [o]; }
    else if (d === distance) targets.push(o);
  }
  if (!targets.length) return;
  const target = targets.length === 1 ? targets[0] : targets[Math.floor((w.tie || w.rnd)() * targets.length)];
  handOver(w, m, b, target);
}
function handOver(w, m, b, target) {
  b.hold = 0; b.pass++; target.hold = 1; m.id = target.id; m.covered=w.cover?.has(b.id); m.since = w.left; m.back = null;
  m.blocked = alive(w).filter(o => o.tm !== target.tm && footDistance(target, o) < TOUCH).map(o => o.id);
  w.ev.push(["pass", b.id, target.id, b.x, b.y, target.x, target.y]);
}
// 手機畫面和裁判差一趟網路。記住每個人剛才走過的路，手機說碰到時往回對。
const LATE = .6, SLACK = 70;
function remember(w) {
  for (const b of Object.values(w.b)) {
    const h = b.hs ||= [];
    h.push([w.t, b.x, b.y]);
    while (h[0][0] < w.t - LATE) h.shift();
  }
}
const strayed = (b, x, y) => Math.min(Math.hypot(b.x - x, b.y - y), ...(b.hs || []).map(h => Math.hypot(h[1] - x, h[2] - y)));
// 手機說「我畫面上碰到他了」。兩個人都真的到過那附近才算數。seen 是那支手機當時看到的剩餘秒數。
export function claim(w, id, by, X, Y, px, py, seen, lag = 0) {
  const m = w.bombs[0], own = k => Object.prototype.hasOwnProperty.call(w.b, k) && w.b[k];
  if (!m || w.end || w.left <= 0 || ![X, Y, px, py, seen].every(Number.isFinite)) return false;
  const a = own(id), o = own(by);
  if (!a || !o || a === o || a.tm === o.tm || a.down || o.down || m.id !== id && m.id !== by) return false;
  const b = m.id === id ? a : o, target = b === a ? o : a;
  // 換手前的舊畫面不算。兩支手機同時回報同一次碰觸，也不會傳過去又彈回來。
  if (target.safe || m.blocked?.includes(target.id) || seen > m.since - .006) return false;
  if (footDistance({ x: X, y: Y }, { x: px, y: py }) >= TOUCH) return false;
  // 網路越慢，兩邊看到的差越多，容許跟著放寬，再遠就是沒碰到。
  const room = 8 + 330 * Math.min(.3, Math.max(0, lag / 1000 || 0)), gap = footDistance(a, o);
  if (strayed(a, X, Y) > SLACK || strayed(o, px, py) > SLACK || gap > TOUCH + room) return false;
  handOver(w, m, b, target);
  // 旁邊的人看到的換手畫面也要碰在一起。
  if (gap >= TOUCH) {
    m.back = { id: b.id, far: gap + 8, until: w.left - .5 };
    m.blocked.push(b.id);
    const v = w.ev[w.ev.length - 1], k = (1 - (TOUCH - 1) / gap) / 2, dx = v[5] - v[3], dy = v[6] - v[4];
    v[3] += dx * k; v[4] += dy * k; v[5] -= dx * k; v[6] -= dy * k;
  }
  return true;
}
export function snap(w) {
  const e = w.ev, m = w.bombs[0]; w.ev = [];
  return { l: r2(w.left), c: 0, fuse: m && r2(m.left), blocked:m?.blocked, warm: false, b: Object.values(w.b).map(b => row(b, b.hold && m ? r2(m.left / m.T) : 0)), e };
}
export function result(w) {
  const rows=Object.values(w.b).map(({id, f, tm, hp, misses, pass, out}) => ({ id, f, tm, hp, misses, pass, out: r2(out) })).sort((a,b) => a.misses - b.misses);
  if (w.cancelled) rows.cancelled=true;
  return rows;
}
export function moveBot(w, b, dx, dy, speed) {
  const angle = Math.atan2(dy, dx) + (w.rnd() - .5) * .25;
  for (const o of [0, .55, -.55, 1.1, -1.1, 1.7, -1.7, 2.4, -2.4]) {
    const u = Math.cos(angle + o), v = Math.sin(angle + o), x = b.x + u * 90, y = b.y + v * 90;
    if (!inWall(x, y, R * .8) && x > R && y > R && x < W - R && y < H - R) return setInput(w, b.id, u * speed, v * speed);
  }
  setInput(w, b.id, 0, 0);
}
export function bot(w, id, dt) {
  const b = w.b[id]; if (!b || b.down || w.end || (b.th -= dt) > 0) return;
  use(w.map); b.th = .34 + w.rnd() * .32;
  const bomb = w.bombs[0], hot = bomb && w.b[bomb.id];
  if (hot === b) {
    let target, dist = Infinity;
    for (const o of alive(w)) {
      if (o.tm === b.tm || o.safe || bomb.blocked?.includes(o.id)) continue;
      const d = footDistance(o, b); if (d < dist) { dist = d; target = o; }
    }
    if (target) {
      return moveBot(w, b, target.x - b.x, target.y - b.y, .92);
    }
  }
  if (hot === b && bomb.blocked?.length) {
    const o = w.b[bomb.blocked[0]];
    if (o) return moveBot(w, b, b.x - o.x, b.y - o.y, .9);
  }
  if (hot && hot.tm !== b.tm && footDistance(hot, b) < 360) return moveBot(w, b, b.x - hot.x, b.y - hot.y, .78);
  const a = w.t * .5 + b.sd;
  moveBot(w, b, W / 2 + Math.cos(a) * 380 - b.x, H / 2 + Math.sin(a * 1.3) * 380 - b.y, .6);
}
