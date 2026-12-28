// 碰杯相撲的核心：圓桌上滑來滑去，把別人的杯子撞下桌。
// 伺服器和手機跑同一份 step，手機才能先走、再對帳。座標以桌子中心為原點。
export const R = 34, BIG = 46, FRIC = 3.1, CD = .62, MATCH = 60, LAST = 20, DOWN = 1.5, SAFE = 1.3, POT = 52, V0 = 300, V1 = 960, DT = 1 / 60, DROP = 7.5;
// 四種桌子。hole 中間是洞；spin 是轉盤每秒轉的角度；fr 是桌面的摩擦，越小滑越遠
export const HOLE = 56;
export const TABLES = [{ n: "火鍋桌", s: "中間的湯鍋會把人彈開" }, { n: "破洞桌", s: "中間有個洞，掉進去也算出局", hole: 1 }, { n: "轉盤桌", s: "轉盤會一直帶著你跑", spin: .62 }, { n: "冰桌", s: "桌面結冰，煞不住", fr: 2.15 }];
export const kind = w => TABLES[w.tb] || TABLES[0];
export const push = (t, p) => (V0 + (V1 - V0) * p) * (t.fr ? .84 : 1);
export const slide = (t, p) => push(t, p) / (t.fr || FRIC);
export const tableR = (n, left) => { const r = (n < 3 ? 280 : 300) + Math.min(12, n) * 17; return left > LAST ? r : r * (1 - .34 * Math.min(1, (LAST - left) / (LAST - 3))) * (left < 0 ? 1 - .5 * Math.min(1, -left / 10) : 1); };
// 時間到了還同分就驟死：桌子一直縮，縮到有人掉下去。最多再十三秒
export const OVER = 13;
const even = w => { const t = {}; for (const b of Object.values(w.b)) { const q = t[b.tm] ||= [0, 0]; q[0] += b.pt; q[1]++; } const v = Object.values(t).map(q => q[0] / q[1]), m = Math.min(...v); return v.length > 1 && v.filter(x => x === m).length > 1; };
export const done = w => w.left <= 0 && (w.left <= -OVER || !even(w));
export const size = b => b.big > 0 ? BIG : R;
export function newRing(list, seed = Math.random, tb = 0) {
  const cd = new Set(list.map(p => p.tm)).size < list.length ? 1.25 : CD;
  const w = { cd, tb, left: MATCH, n: list.length, b: {}, ev: [], item: null, next: 5, rnd: seed };
  list.forEach((p, i) => { const a = i / list.length * Math.PI * 2 + Math.PI / 2, r = tableR(list.length, 99) * .72; w.b[p.id] = { id: p.id, tm: p.tm, x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, down: 0, safe: SAFE, big: 0, cd: 0, pt: 0, ko: 0, out: 0, self: 0, bigs: 0, hits: 0, by: null, byT: 0, n: 0, th: .5 + seed() * .9 }; });
  return w;
}
// 往某個方向衝。p 是力道 0 到 1
export function dash(w, id, a, p, n = 0) {
  const b = w.b[id]; if (!b || !Number.isFinite(a)) return false; if (n) b.n = n | 0; if (b.down > 0 || b.cd > .09) return false;
  p = Math.max(0, Math.min(1, +p || 0)); const v = push(kind(w), p); b.vx = b.vx * .25 + Math.cos(a) * v; b.vy = b.vy * .25 + Math.sin(a) * v; b.cd = w.cd || CD; b.safe = 0; w.ev.push(["go", id, +a.toFixed(2), +p.toFixed(2)]); return true;
}
// 走一小格。live 為 false 時是手機在預測：會滑、會撞，但不判定掉下桌和計分
export function step(w, dt, live = true) {
  if (done(w)) return; w.left -= dt; const L = Object.values(w.b), T = tableR(w.n, w.left), K = kind(w), F = K.fr || FRIC, f = Math.exp(-F * dt), S = K.spin ? T * .74 : 0;
  for (const b of L) {
    b.cd = Math.max(0, b.cd - dt); b.big = Math.max(0, b.big - dt); b.byT = Math.max(0, b.byT - dt);
    if (b.down > 0) { b.down -= dt; if (b.down <= 0) { if (!live) { b.down = .001; continue; } const a = w.rnd() * 6.283, r = K.hole ? (T + HOLE) / 2 : T * .45; Object.assign(b, { down: 0, x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, safe: SAFE, by: null, cd: 0 }); w.ev.push(["up", b.id]); } continue; }
    b.safe = Math.max(0, b.safe - dt); b.x += b.vx * (1 - f) / F; b.y += b.vy * (1 - f) / F; b.vx *= f; b.vy *= f;
    if (S && Math.hypot(b.x, b.y) < S) { const a = K.spin * dt, x = b.x; b.x -= b.y * a; b.y += x * a; } if (K.hole) continue;
    // 中間的滾湯鍋會把人彈開
    const d = Math.hypot(b.x, b.y) || 1, m = POT + size(b); if (d < m) { const nx = b.x / d, ny = b.y / d, v = b.vx * nx + b.vy * ny; b.x = nx * m; b.y = ny * m; if (v < 40) { const u = Math.max(250, -v * 1.15); b.vx += nx * (u - v); b.vy += ny * (u - v); if (live) w.ev.push(["pot", b.id]); } }
  }
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j]; if (a.down > 0 || b.down > 0 || a.safe > 0 || b.safe > 0) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, m = size(a) + size(b); if (d >= m) continue;
    const nx = dx / d, ny = dy / d, ma = a.big > 0 ? 2.2 : 1, mb = b.big > 0 ? 2.2 : 1, o = m - d; a.x -= nx * o * mb / (ma + mb); a.y -= ny * o * mb / (ma + mb); b.x += nx * o * ma / (ma + mb); b.y += ny * o * ma / (ma + mb);
    const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v >= 0) continue; const J = -1.85 * v / (1 / ma + 1 / mb); a.vx -= J / ma * nx; a.vy -= J / ma * ny; b.vx += J / mb * nx; b.vy += J / mb * ny;
    a.by = b.id; b.by = a.id; a.byT = b.byT = 2.6; if (live && v < -60) a.hits++, b.hits++, w.ev.push(["hit", a.id, b.id, Math.round((a.x + b.x) / 2), Math.round((a.y + b.y) / 2), Math.round(-v)]);
  }
  if (!live) return;
  for (const b of L) if (!(b.down > 0) && (Math.hypot(b.x, b.y) > T + 6 || K.hole && !(b.safe > 0) && Math.hypot(b.x, b.y) < HOLE - 8)) { const k = b.byT > 0 && w.b[b.by] && w.b[b.by].tm !== b.tm ? w.b[b.by] : null; b.down = DOWN; b.big = 0; b.pt--; b.out++; if (k) { b.rival = k.id; b.until = w.left - 6; k.pt += 2; k.ko++; } else b.self++; w.ev.push(["out", b.id, k?.id || null, Math.round(b.x), Math.round(b.y), Math.round(b.vx), Math.round(b.vy)]); }
  if (w.item) { const q = w.item; if (Math.hypot(q[0], q[1]) > T - 20) w.item = null; else for (const b of L) if (!(b.down > 0) && Math.hypot(b.x - q[0], b.y - q[1]) < size(b) + 22) { b.big = 6; b.bigs++; w.item = null; w.ev.push(["big", b.id]); break; } } else if ((w.next -= dt) <= 0) { w.next = DROP; const a = w.rnd() * 6.283, r = POT + 60 + w.rnd() * Math.max(10, T - POT - 130); w.item = [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)]; }
}
const q1 = v => Math.round(v * 10) / 10;
// 一列：id, x, y, vx, vy, 掉下去剩幾秒, 無敵, 加大, 得分, 撞下幾個, 處理到第幾次衝, 冷卻, 隊伍
export function snap(w) { const e = w.ev; w.ev = []; return { cd: w.cd, tb: w.tb, l: +w.left.toFixed(3), n: w.n, i: w.item, b: Object.values(w.b).map(b => [b.id, q1(b.x), q1(b.y), q1(b.vx), q1(b.vy), +Math.max(0, b.down).toFixed(2), +b.safe.toFixed(2), +b.big.toFixed(1), b.pt, b.ko, b.n, +b.cd.toFixed(3), b.tm]), e }; }
// 手機把快照變回可以往前跑的世界
export const load = m => ({ cd: m.cd || CD, tb: m.tb, left: m.l, n: m.n, item: m.i, ev: [], rnd: Math.random, b: Object.fromEntries(m.b.map(q => [q[0], { id: q[0], x: q[1], y: q[2], vx: q[3], vy: q[4], down: q[5], safe: q[6], big: q[7], pt: q[8], ko: q[9], n: q[10], cd: q[11], tm: q[12], by: null, byT: 0 }])) });
export const result = w => Object.values(w.b).map(b => ({ id: b.id, pt: b.pt, ko: b.ko, out: b.out, tm: b.tm, self: b.self, bigs: b.bigs, hits: b.hits })).sort((a, b) => b.pt - a.pt);
// 電腦：太靠邊就先回來，不然找一個在外側的人撞過去
export function bot(w, id, dt) {
  const b = w.b[id]; if (!b || b.down > 0 || (b.th -= dt) > 0) return; b.th = .75 + w.rnd() * 1.1; const T = tableR(w.n, w.left), me = Math.hypot(b.x, b.y);
  let t = null, bs = -1e9; for (const o of Object.values(w.b)) { if (o === b || o.down > 0 || o.safe > .3 || o.tm === b.tm) continue; const d = Math.hypot(o.x - b.x, o.y - b.y), s = Math.hypot(o.x, o.y) * .8 - d * .9 - me * .2 + (o.id === b.rival && w.left > b.until ? 75 : 0); if (s > bs) { bs = s; t = o; } }
  let x, y, p; if (me > T * .72 || !t) { x = -b.x; y = -b.y; const s = w.rnd() < .5 ? 1 : -1; x += -b.y * .5 * s; y += b.x * .5 * s; p = .15 + w.rnd() * .25; } else { x = t.x + t.vx * .15 - b.x; y = t.y + t.vy * .15 - b.y; const d = Math.hypot(x, y); p = Math.min(.9, .16 + d / 520); }
  let a = Math.atan2(y, x) + (w.rnd() - .5) * .34; if (kind(w).hole) { const c0 = Math.atan2(-b.y, -b.x), d = Math.atan2(Math.sin(a - c0), Math.cos(a - c0)), clear = Math.asin(Math.min(1, (HOLE + 34) / Math.max(me, 1))) + .06; if (Math.abs(d) < clear && slide(kind(w), p) > me - HOLE - 24) { a = c0 + (d < 0 ? -clear : clear); p = Math.min(p, .45); } } if (kind(w).fr) p *= .72;
  dash(w, id, a, p);
}
