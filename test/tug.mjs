// 拔河：拍子判定、作弊擋掉、人數不同要公平、每局有結果
import assert from "node:assert/strict";
import * as G from "../shared/tug.js";
const { BEATS, MASH, END } = G; assert.equal(BEATS.length, 18); for (let i = 1; i < 18; i++) assert(BEATS[i] - BEATS[i - 1] >= .5); assert(END < 25);
BEATS.forEach((b, i) => { assert.deepEqual([G.judge(b).i, G.judge(b).q], [i, 2]); assert.equal(G.judge(b + .13).q, 1); assert.equal(G.judge(b - .2).q, 0); });
{ const w = G.newTug(["a"], ["b"]); G.step(w, BEATS[0]); assert(G.hit(w, "b", 0, 2)); assert(!G.hit(w, "b", 0, 2)); assert(!G.hit(w, "b", 5, 2)); assert(!G.hit(w, "x", 0, 2)); assert(!G.hit(w, "__proto__", 0, 2)); assert(!G.hit(w, "a", 0, 9)); assert(w.pos > 0); G.mash(w, "a", 6); assert(w.pos > 0, "還沒到狂點就能點"); while (w.t < MASH + 1) G.step(w, 1 / 30); for (let i = 0; i < 99; i++) G.mash(w, "a", 8); assert(w.p.a.m <= 20, "連點器"); }
// skill：每拍拉中的準度；rate：狂點每秒幾下
const play = (A, B) => { const w = G.newTug(A.map((_, i) => "a" + i), B.map((_, i) => "b" + i)), P = [...A.map((s, i) => ["a" + i, s]), ...B.map((s, i) => ["b" + i, s])]; let bi = 0, n = 0; while (!G.done(w) && n++ < 1200) { G.step(w, 1 / 30); while (bi < 18 && w.t >= BEATS[bi] + .1) { for (const [id, s] of P) { const r = Math.random(); G.hit(w, id, bi, r < s ? 2 : r < s + .35 ? 1 : 0); } bi++; } if (w.t > MASH && w.t < END) for (const [id, s] of P) if (Math.random() < (5 + s * 4) / 30) G.mash(w, id, 1); } assert(G.done(w), "沒結束"); return [w.win, w.t]; };
const rate = (A, B, n = 1500) => { let b = 0, t = 0; for (let i = 0; i < n; i++) { const r = play(A, B); b += r[0] > 0 ? 1 : r[0] ? 0 : .5; t += r[1]; } return [b / n, t / n]; };
const f = n => Array(n).fill(.45); for (const [a, b] of [[1, 1], [3, 3], [2, 3], [1, 4], [5, 6]]) { const [r, t] = rate(f(a), f(b)); console.log(`${a} 對 ${b}　紅隊贏 ${(r * 100).toFixed(0)}%　平均 ${t.toFixed(1)} 秒`); assert(r > .38 && r < .62, "人數不同不公平"); }
{ const [r] = rate([.4, .4], [.7, .7]); console.log("準的隊贏", (r * 100).toFixed(0) + "%"); assert(r > .8); }
{ const w = G.newTug(["a", "b"], ["c", "d"]); while (!G.done(w)) { G.step(w, 1 / 30); for (const i of "abcd") G.bot(w, i); } assert(Object.values(G.result(w).taps).every(n => n > 10)); }
{ const w = G.newTug(["a"], ["b"]); let n = 0; while (!G.done(w)) { G.step(w, 1 / 30); n++; } assert.equal(G.result(w).pos, 0); assert(n / 30 < 24); }
console.log("拔河 PASS");
