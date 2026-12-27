// 酒蟲大戰的核心：伺服器每秒算 30 次，鍋子慢慢縮小，頭撞到身體或鍋邊就出局。
export const SZ = 1700, SPD = 215, TURN = 4.6, GAP = 15, HR = 17, START = 13, LIMIT = 75;
const C0 = SZ / 2;
export const radiusAt = t => Math.max(210, 800 - Math.max(0, t - 6) * 9.2);
export function newPit(ids) {
  const w = { t: 0, s: {}, food: [], seq: 1, out: [], ev: [] };
  ids.forEach((id, i) => { const a = i / ids.length * Math.PI * 2, x = C0 + Math.cos(a) * 560, y = C0 + Math.sin(a) * 560, h = a + Math.PI; w.s[id] = { id, x, y, a: h, want: h, len: START, n: 0, alive: true, d: 0, b: Array.from({ length: START }, (_, k) => [x - Math.cos(h) * GAP * (k + 1), y - Math.sin(h) * GAP * (k + 1)]) }; });
  for (let i = 0; i < 46; i++) feed(w); return w;
}
function feed(w, x, y, v = 1) { if (x === undefined) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (radiusAt(w.t) - 50); x = C0 + Math.cos(a) * r; y = C0 + Math.sin(a) * r; } if (w.food.length < 150) w.food.push([w.seq++, Math.round(x), Math.round(y), v]); }
export const turnTo = (a, want, max) => { let d = Math.atan2(Math.sin(want - a), Math.cos(want - a)); return a + Math.max(-max, Math.min(max, d)); };
export function steer(w, id, a) { const s = w.s[id]; if (s && Number.isFinite(a)) s.want = a; }
export function stepPit(w, dt) {
  w.t += dt; const L = Object.values(w.s).filter(s => s.alive), R = radiusAt(w.t);
  for (const s of L) {
    s.a = turnTo(s.a, s.want, TURN * dt); s.x += Math.cos(s.a) * SPD * dt; s.y += Math.sin(s.a) * SPD * dt; s.d += SPD * dt;
    if (s.d >= GAP) { s.d -= GAP; s.b.unshift([s.x, s.y]); if (s.b.length > s.len) s.b.length = Math.floor(s.len); }
    w.food = w.food.filter(f => { if (Math.hypot(f[1] - s.x, f[2] - s.y) > HR + 16) return true; s.len += .8 * f[3]; s.n += f[3]; w.ev.push(["eat", s.id]); return false; });
  }
  const dead = [];
  for (const s of L) {
    let k = Math.hypot(s.x - C0, s.y - C0) > R - HR ? "pot" : null;
    if (!k) for (const o of L) { if (o === s) continue; if (o.b.some(p => Math.hypot(p[0] - s.x, p[1] - s.y) < HR * 1.62)) { k = o.id; break; } if (Math.hypot(o.x - s.x, o.y - s.y) < HR * 1.7 && o.len >= s.len) { k = o.id; break; } }
    if (k) dead.push([s, k]);
  }
  dead.sort((a, b) => a[0].n - b[0].n).forEach(([s, k]) => { s.alive = false; s.t = w.t; s.pot = k === "pot" ? 1 : 0; if (w.s[k]) w.s[k].k = (w.s[k].k || 0) + 1; w.out.unshift(s.id); w.ev.push(["die", s.id, k, Math.round(s.x), Math.round(s.y)]); s.b.forEach((p, i) => { if (i % 2 === 0) feed(w, p[0], p[1], 2); }); s.b = []; });
  if (w.food.length < 34) feed(w);
  const left = Object.values(w.s).filter(s => s.alive);
  return left.length <= 1 || w.t > LIMIT;
}
export function resultPit(w) { const left = Object.values(w.s).filter(s => s.alive).sort((a, b) => b.n - a.n).map(s => s.id); return [...left, ...w.out].map(id => { const s = w.s[id]; return { id, n: s.n, k: s.k || 0, pot: s.pot || 0, t: Math.round(s.t || w.t), z: s.alive ? -1 : +s.t.toFixed(3) }; }); }
const r = Math.round;
export function snapPit(w) { const e = w.ev; w.ev = []; return { tm: +w.t.toFixed(2), s: Object.values(w.s).map(s => [s.id, r(s.x), r(s.y), +s.a.toFixed(2), s.alive ? 1 : 0, s.n, s.b.filter((_, i) => i % 2 === 0).flatMap(p => [r(p[0]), r(p[1])])]), f: w.food, e }; }
export function botSnake(w, id, dt) {
  const s = w.s[id]; if (!s?.alive) return; s.th = (s.th || 0) - dt; if (s.th > 0) return; s.th = .09 + Math.random() * .08; const R = radiusAt(w.t);
  const danger = a => { let m = 1; for (let k = 1; k <= 5; k++) { const x = s.x + Math.cos(a) * 34 * k, y = s.y + Math.sin(a) * 34 * k; if (Math.hypot(x - C0, y - C0) > R - 42) return m / 6; for (const o of Object.values(w.s)) { if (o === s || !o.alive) continue; if (Math.hypot(o.x - x, o.y - y) < 48 || o.b.some(p => Math.hypot(p[0] - x, p[1] - y) < 38)) return m / 6; } m++; } return 1; };
  let f = null, d = 1e9; for (const q of w.food) { const z = Math.hypot(q[1] - s.x, q[2] - s.y) / q[3]; if (z < d) { d = z; f = q; } }
  const go = f ? Math.atan2(f[2] - s.y, f[1] - s.x) : Math.atan2(C0 - s.y, C0 - s.x); let best = go, bv = -9;
  for (let i = -5; i <= 5; i++) { const a = s.a + i * .42, off = Math.abs(Math.atan2(Math.sin(a - go), Math.cos(a - go))), v = danger(a) * 4 - off * .5; if (v > bv) { bv = v; best = a; } } s.want = Math.random() < .04 ? s.a : best;
}
