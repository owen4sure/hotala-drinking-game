// 拔河：跟著鼓聲拉十八拍，最後五秒狂點。每支手機自己判拍子，伺服器只算誰出了多少力，所以網路慢也不吃虧
export const BEATS = []; { let t = 1.3, gap = .95; for (let i = 0; i < 18; i++) { BEATS.push(+t.toFixed(3)); gap = Math.max(.54, gap * .962); t += gap; } }
export const MASH = +(BEATS[17] + 1.1).toFixed(3), END = MASH + 5, FIN = 2.4, PERFECT = .085, GOOD = .17;
const HOLD = .25, GIVE = [-.12, .62, 1], PULL = 10.5, TAP = 1.5;
// 這一下算哪一拍、拉得準不準
export const judge = t => { let i = 0; while (i < 17 && Math.abs(BEATS[i + 1] - t) < Math.abs(BEATS[i] - t)) i++; const d = t - BEATS[i], a = Math.abs(d); return { i, q: a <= PERFECT ? 2 : a <= GOOD ? 1 : 0, d }; };
export const doubleBeat = (boost, i) => i >= 0 && i < 18 && i % 6 === [2, 3, 4][boost];
export const newTug = (A, B, boost) => ({ boost, t: 0, pos: 0, A: [...A], B: [...B], p: Object.fromEntries([...A, ...B].map(i => [i, { b: {}, n: 0, m: 0, c: 0, on: true }])), ev: [], win: null, fin: 0, at: {} });
const team = (w, id) => w.A.includes(id) ? -1 : w.B.includes(id) ? 1 : 0, live = (w, s) => (s < 0 ? w.A : w.B).filter(i => w.p[i].on);
const push = (w, id, f) => { const s = team(w, id); w.pos += s * f / Math.max(1, live(w, s).length); };
export function hit(w, id, i, q) {
  const p = Object.hasOwn(w.p, id) && w.p[id]; if (!p || w.win !== null || !Number.isInteger(i) || i < 0 || i > 17 || ![0, 1, 2].includes(q) || i in p.b || Math.abs(w.t - BEATS[i]) > 1 || q && w.t < BEATS[i] - .4) return false; // 拍子還沒到，不可能已經拉中
  p.b[i] = q; p.n += q ? q + 1 : 0; p.c += q > 0; push(w, id, GIVE[q] * PULL * (q && doubleBeat(w.boost, i) ? 2 : 1)); w.ev.push(["h", id, q]);
  // 全隊同一拍都拉中，多一股力，人越多越難對齊所以給越多。兩隊人數不一樣就不給，不然人少的那隊太好拿
  const s = team(w, id), L = live(w, s); if (q && L.length === live(w, -s).length && L.every(k => w.p[k].b[i] > 0)) { w.pos += s * PULL * Math.min(.5, .24 / .8 ** (L.length - 1)); if (L.length > 1) w.ev.push(["all", s]); } return true;
}
export function mash(w, id, n) { const p = Object.hasOwn(w.p, id) && w.p[id]; if (!p || w.win !== null || !(n > 0) || w.t < MASH - .1) return; n = Math.min(Math.floor(n), 8, Math.floor((w.t - MASH + .4) * 14) - p.m); if (n <= 0) return; p.m += n; p.n += n; push(w, id, n * TAP); w.ev.push(["m", id, n]); }
export function step(w, dt) { w.t += dt; if (w.win !== null) { w.fin += dt; return; } w.hold = Math.abs(w.pos) >= 100 ? (w.hold || 0) + dt : 0; if (w.hold > HOLD || w.t >= END + .35) { w.pos = Math.max(-100, Math.min(100, w.pos)); if (Math.abs(w.pos) < .5) w.pos = 0; w.win = Math.sign(w.pos); w.ev.push(["win", w.win]); } }
export const done = w => w.win !== null && w.fin >= (w.win ? FIN : 1.2);
export function bot(w, id) { const k = w.at[id] ??= { i: 0, m: 0, d: BEATS[0] + Math.random() * .1 }; if (w.t < MASH) { if (k.i < 18 && w.t >= k.d) { const r = Math.random(); if (r < .9) hit(w, id, k.i, r < .34 ? 2 : r < .76 ? 1 : 0); k.i++; if (k.i < 18) k.d = BEATS[k.i] + Math.random() * .1; } } else if (w.t < END && w.t >= k.m) { k.m = w.t + .11 + Math.random() * .1; mash(w, id, 1); } }
export const snap = w => { const e = w.ev; w.ev = []; return { t0: +w.t.toFixed(3), pos: +Math.max(-100, Math.min(100, w.pos)).toFixed(2), n: Object.fromEntries(Object.entries(w.p).map(([i, p]) => [i, p.n])), w: w.win, e }; };
export const result = w => ({ pos: Math.round(w.pos) || w.win || 0, taps: Object.fromEntries(Object.entries(w.p).map(([i, p]) => [i, p.n])) });
