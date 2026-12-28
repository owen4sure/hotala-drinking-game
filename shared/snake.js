// 酒蟲大戰的核心：伺服器每秒算 30 次，鍋子慢慢縮小，頭撞到身體或鍋邊就出局。
export const SZ = 1700, SPD = 190, TURN = 7.2, GAP = 15, HR = 17, START = 13, LIMIT = 75;
const C0 = SZ / 2;
// 六個人以上，開場十五秒內出局都能重生，不會一秒就坐著看
export const CROWD = 6, EARLY = 15, BACK = 1.6, GHOST = 1.3;
// 原地繞圈躲著不動太久，那裡會冒滾泡。先冒泡提醒，還不走就煮熟。鍋子縮到很小以後大家本來就擠，不算
export const BOIL = 125, SIT = 3, WARN = 1.8, TIGHT = 330;
export const inPit = s => s.alive || s.back > 0;
export const radiusAt = t => Math.max(210, 800 - Math.max(0, t - 6) * 9.2);
export function newPit(ids) {
  const w = { t: 0, s: {}, food: [], seq: 1, out: [], ev: [] };
  ids.forEach((id, i) => { const a = i / ids.length * Math.PI * 2, x = C0 + Math.cos(a) * 560, y = C0 + Math.sin(a) * 560, h = a + (ids.length > 5 ? Math.PI * .64 : Math.PI); /* 人多時大家順著鍋邊繞，不要一開場就在中間撞成一團 */ w.s[id] = { id, x, y, a: h, want: h, len: START, n: 0, alive: true, d: 0, hx: x, hy: y, run: 0, t0: 0, rep: -9, b: Array.from({ length: START }, (_, k) => [x - Math.cos(h) * GAP * (k + 1), y - Math.sin(h) * GAP * (k + 1)]) }; });
  for (let i = 0; i < 46; i++) feed(w); return w;
}
function feed(w, x, y, v = 1) { if (x === undefined) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (radiusAt(w.t) - 50); x = C0 + Math.cos(a) * r; y = C0 + Math.sin(a) * r; } if (w.food.length < 150) w.food.push([w.seq++, Math.round(x), Math.round(y), v]); }
export const turnTo = (a, want, max) => { let d = Math.atan2(Math.sin(want - a), Math.cos(want - a)); return a + Math.max(-max, Math.min(max, d)); };
export function steer(w, id, a) { const s = w.s[id]; if (s && Number.isFinite(a)) s.want = a; }
// 自己的蟲以自己手機上的位置為準：手機回報頭走到哪，伺服器照著鋪身體。
// 只擋不合理的：走得比時間還快、或離伺服器算的太遠，就不收，手機會被拉回來
export const HOLD = .5, HIT = 30, WALL = 14;
export function report(w, id, a, X, Y, h) {
  const s = w.s[id]; steer(w, id, a); if (!s?.alive || ![X, Y, h].every(Number.isFinite)) return false;
  const d = Math.hypot(X - s.hx, Y - s.hy); if (d > 200 || Math.hypot(X - s.x, Y - s.y) > 200 || s.run + d > SPD * (w.t - s.t0) + 90) return false;
  s.run += d; let left = GAP - s.d; for (let k = left; k <= d; k += GAP) { lay(s, s.hx + (X - s.hx) * k / d, s.hy + (Y - s.hy) * k / d); }
  s.d = (s.d + d) % GAP; s.x = s.hx = X; s.y = s.hy = Y; s.a = h; s.rep = w.t; s.bad = s.bad || 0; return true;
}
const lay = (s, x, y) => { s.b.unshift([x, y]); if (s.b.length > s.len) s.b.length = Math.floor(s.len); };
// 手機說「我撞到了」。離那個東西夠近才算數
export function crash(w, id, by, X, Y) {
  const s = w.s[id]; if (!s?.alive || s.gh > 0 || ![X, Y].every(Number.isFinite) || Math.hypot(X - s.x, Y - s.y) > 200) return false;
  if (by === "pot") { if (Math.hypot(X - C0, Y - C0) < radiusAt(w.t) - HR - 60) return false; }
  else { const o = Object.hasOwn(w.s, by) && w.s[by]; if (!o || o === s) return false; if (o.alive && Math.min(Math.hypot(o.x - X, o.y - Y), ...o.b.map(p => Math.hypot(p[0] - X, p[1] - Y))) > 130) return false; }
  s.x = X; s.y = Y; s.say = by;
  // 頭對頭又一樣長：兩個一起出局，不看誰的網路快
  const o = by !== "pot" && w.s[by]; if (o?.alive && !(o.gh > 0) && Math.abs(o.len - s.len) < .5 && Math.hypot(o.x - X, o.y - Y) < HIT + 30) o.say ||= id; return true;
}
export function stepPit(w, dt) {
  w.t += dt; const L = Object.values(w.s).filter(s => s.alive), R = radiusAt(w.t);
  for (const s of L) {
    // 手機還沒開始回報的真人先等一下；回報斷了半秒才由伺服器接手往前走
    if (s.man && s.rep < 0 && w.t - s.t0 < .8) continue;
    s.a = turnTo(s.a, s.want, TURN * dt); s.x += Math.cos(s.a) * SPD * dt; s.y += Math.sin(s.a) * SPD * dt;
    if (w.t - s.rep > HOLD) { s.d += SPD * dt; s.run += SPD * dt; s.hx = s.x; s.hy = s.y; if (s.d >= GAP) { s.d -= GAP; lay(s, s.x, s.y); } }
    w.food = w.food.filter(f => { if (Math.hypot(f[1] - s.x, f[2] - s.y) > HR + 16) return true; s.len += .8 * f[3]; s.n += f[3]; w.ev.push(["eat", s.id]); return false; });
  }
  for (const s of Object.values(w.s)) if (s.back > 0 && (s.back -= dt) <= 0) {
    // 從離大家最遠的鍋邊回來，前一秒多撞不到人
    let a = 0, m = -1; for (let i = 0; i < 16; i++) { const q = i / 16 * Math.PI * 2, x = C0 + Math.cos(q) * R * .72, y = C0 + Math.sin(q) * R * .72, d = Math.min(1e4, ...L.map(o => Math.min(Math.hypot(o.x - x, o.y - y), ...o.b.map(p => Math.hypot(p[0] - x, p[1] - y))))); if (d > m) { m = d; a = q; } }
    const h = a + Math.PI * .64, x = C0 + Math.cos(a) * R * .72, y = C0 + Math.sin(a) * R * .72;
    Object.assign(s, { x, y, a: h, want: h, len: START, d: 0, alive: true, t: 0, back: 0, hx: x, hy: y, run: 0, t0: w.t, rep: -9, bad: 0, say: null, gh: GHOST, sx: undefined, hot: 0, b: Array.from({ length: START }, (_, k) => [x - Math.cos(h) * GAP * (k + 1), y - Math.sin(h) * GAP * (k + 1)]) }); w.ev.push(["back", s.id, Math.round(x), Math.round(y)]);
  }
  for (const s of L) {
    if (s.hot > 0) { if ((s.hot -= dt) <= 0) { s.hot = 0; s.cook = Math.hypot(s.x - s.sx, s.y - s.sy) < BOIL; s.sit = 0; s.sx = s.x; s.sy = s.y; } continue; }
    if (s.sx === undefined || R < TIGHT || Math.hypot(s.x - s.sx, s.y - s.sy) > BOIL) { s.sx = s.x; s.sy = s.y; s.sit = 0; } else if ((s.sit += dt) > SIT) { s.hot = WARN; w.ev.push(["boil", s.id]); }
  }
  const dead = [], crowd = Object.keys(w.s).length >= CROWD;
  for (const s of L) {
    const cook = s.cook, mine = w.t - s.rep <= HOLD; let k = Math.hypot(s.x - C0, s.y - C0) > R - (mine ? WALL : HR) || cook ? "pot" : null; s.cook = false;
    if (s.gh > 0) s.gh -= dt; else if (!k) for (const o of L) { if (o === s || o.gh > 0) continue; if (o.b.some(p => Math.hypot(p[0] - s.x, p[1] - s.y) < HR * 1.62)) { k = o.id; break; } if (Math.hypot(o.x - s.x, o.y - s.y) < HR * 1.7 && o.len >= s.len) { k = o.id; break; } }
    // 有在回報的手機，以它看到的為準；伺服器覺得早就撞穿了才自己判
    if (s.say) k = s.say; else if (k && mine && !cook) { s.bad = (s.bad || 0) + dt; if (s.bad < .6) k = null; } else if (!k) s.bad = 0;
    s.say = null; s.ck = cook ? 1 : 0; if (k) dead.push([s, k]);
  }
  dead.sort((a, b) => a[0].n - b[0].n).forEach(([s, k]) => { s.alive = false; s.t = w.t; s.pot = k === "pot" ? 1 : 0; if (w.s[k]) w.s[k].k = (w.s[k].k || 0) + 1; if (crowd && w.t < EARLY) s.back = BACK; else w.out.unshift(s.id); w.ev.push(["die", s.id, k, Math.round(s.x), Math.round(s.y), s.ck || 0]); s.b.forEach((p, i) => { if (i % 2 === 0) feed(w, p[0], p[1], 2); }); s.b = []; });
  if (w.food.length < 34) feed(w);
  const left = Object.values(w.s).filter(inPit);
  return left.length <= 1 || w.t > LIMIT;
}
export function resultPit(w) { const left = Object.values(w.s).filter(inPit).sort((a, b) => b.n - a.n).map(s => s.id); return [...left, ...w.out].map(id => { const s = w.s[id]; return { id, n: s.n, k: s.k || 0, pot: s.pot || 0, t: Math.round(s.t || w.t), z: inPit(s) ? -1 : +s.t.toFixed(3) }; }); }
const r = Math.round;
export function snapPit(w) { const e = w.ev; w.ev = []; return { tm: +w.t.toFixed(2), s: Object.values(w.s).map(s => [s.id, r(s.x), r(s.y), +s.a.toFixed(2), s.alive ? 1 : 0, s.n, s.b.filter((_, i) => i % 2 === 0).flatMap(p => [r(p[0]), r(p[1])]), s.back > 0 ? +s.back.toFixed(1) : 0, s.gh > 0 ? 1 : 0, +s.len.toFixed(1)]), f: w.food, h: Object.values(w.s).filter(s => s.alive && s.hot > 0).map(s => [r(s.sx), r(s.sy), +s.hot.toFixed(2), s.id]), e }; }
export function botSnake(w, id, dt) {
  const s = w.s[id]; if (!s?.alive) return; s.th = (s.th || 0) - dt; if (s.th > 0) return; s.th = .09 + Math.random() * .08; const R = radiusAt(w.t);
  if (s.hot > 0 && Math.hypot(s.x - s.sx, s.y - s.sy) < BOIL + 40) { const o = Math.atan2(C0 - s.y, C0 - s.x), far = Math.hypot(s.x - C0, s.y - C0) > 200; s.want = far ? o : s.a; return; }
  const danger = a => { let m = 1; for (let k = 1; k <= 5; k++) { const x = s.x + Math.cos(a) * 34 * k, y = s.y + Math.sin(a) * 34 * k; if (Math.hypot(x - C0, y - C0) > R - 42) return m / 6; for (const o of Object.values(w.s)) { if (o === s || !o.alive) continue; if (Math.hypot(o.x - x, o.y - y) < 48 || o.b.some(p => Math.hypot(p[0] - x, p[1] - y) < 38)) return m / 6; } m++; } return 1; };
  let f = null, d = 1e9; for (const q of w.food) { const z = Math.hypot(q[1] - s.x, q[2] - s.y) / q[3]; if (z < d) { d = z; f = q; } }
  const go = f ? Math.atan2(f[2] - s.y, f[1] - s.x) : Math.atan2(C0 - s.y, C0 - s.x); let best = go, bv = -9;
  for (let i = -5; i <= 5; i++) { const a = s.a + i * .42, off = Math.abs(Math.atan2(Math.sin(a - go), Math.cos(a - go))), v = danger(a) * 4 - off * .5; if (v > bv) { bv = v; best = a; } } s.want = Math.random() < .04 ? s.a : best;
}
