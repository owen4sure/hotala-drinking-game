// 抓交替：前進、跌倒、被抓、抓交替、結算、離席、偷看答案、難度
import assert from "node:assert/strict";
import { settle, judge, GOAL, START, HX } from "../shared/haunt.js";
import { Table, freshState } from "../shared/engine.js";
const base = (ids, o = {}) => ({ ids, pos: Object.fromEntries(ids.map(i => [i, 0])), dead: {}, gp: START, n: 1, ok: 0, v: {}, tm: {}, ...o });
let r = settle(base(["a", "b", "c"], { v: { a: 0, b: 0, c: 1 }, tm: { a: 900, b: 500, c: 100 } }));
assert.deepEqual([r.pos.a, r.pos.b, r.pos.c, r.ev.fast], [2, 3, 0, "b"]); // 最快的是答對的人裡最快的，亂按快沒用
r = settle(base(["a", "b", "c", "d"], { pos: { a: 6, b: 3, c: 2, d: 4 }, dead: { c: 1 }, gp: 2, n: 5, v: { a: 0, b: 1, c: 0, d: 1 }, tm: { a: 1, b: 1, c: 1, d: 1 } }));
assert.deepEqual(r.ev.swap, [["c", "b"]]); assert(!r.dead.c && r.dead.b && r.pos.c > r.gp); // 抓最後面的那個人來替，抓到的人這題安全
r = settle(base(["a", "b"], { dead: { a: 1 }, v: { a: 0, b: 0 }, tm: { a: 1, b: 2 } })); assert.equal(r.ev.swap.length, 0); // 沒人答錯就抓不到
r = settle(base(["a", "b", "c", "d"], { A: ["a", "b"], B: ["c", "d"], pos: { a: 1, b: 3, c: 8, d: 5 }, dead: { a: 1 }, gp: 1, v: { a: 0, b: 1, c: 1, d: 0 }, tm: { a: 1, d: 2 } })); assert.deepEqual(r.ev.swap, [["a", "c"]]); // 不抓自己隊友
r = settle(base(["a", "b"], { pos: { a: 11, b: 4 }, gp: 3, n: 6, v: { a: 0 }, tm: { a: 1 } })); assert(r.over && r.dead.b && r.pos.a >= GOAL);
let j = judge({ ids: ["a", "b"], ...r }); assert.deepEqual([j.how, j.lose, j.win], ["ghost", ["b"], ["a"]]);
assert.deepEqual(judge({ ids: ["a", "b"], pos: { a: 1, b: 1 }, dead: { a: 1, b: 1 } }).lose, ["a", "b"]);
assert.deepEqual(judge({ ids: ["a", "b", "c"], pos: { a: 13, b: 5, c: 9 }, dead: {} }).lose, ["b"]);
j = judge({ ids: ["a", "b", "c"], pos: { a: 13, b: 5, c: 9 }, dead: { b: 1 }, A: ["a", "b"], B: ["c"] }); assert.deepEqual([j.winner, j.avg, j.lose], [1, [6.5, 9], ["a", "b"]]);

const NOW = Date.now; let clock = 1e12; Date.now = () => clock;
const mk = (n, o = 0) => { const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "人" + i, [0, 0]); T.act("p0", "lob", "haunt"); T.act("p0", "opt", o); T.act("p0", "start"); return T; }, act = (T, p, a, x) => T.act(p, a, x, T.S.g.r), go = T => { clock = Math.max(clock, T.dueAt()); T.pump(); };
{ const T = mk(3); assert.equal(T.S.g.ph, "count"); go(T); const G = T.S.g; assert.equal(G.ph, "ask");
  for (const id of ["p0", "p1", "tv"]) { const v = T.viewFor(id); assert(!("ok" in v.g) && !("tm" in v.g) && !v.lq.length, "看得到答案"); }
  act(T, "p0", "ans", G.ok); assert.equal(T.viewFor("p1").g.v.p0, 1); act(T, "p0", "ans", (G.ok + 1) % 4); assert.equal(G.v.p0, G.ok); for (const x of [-1, 4, 1.5, "0", null, {}]) act(T, "p1", "ans", x); assert(!("p1" in G.v));
  act(T, "p0", "boo", "p1"); assert.deepEqual(G.boo, {}); act(T, "p1", "ans", (G.ok + 1) % 4); act(T, "p2", "ans", (G.ok + 2) % 4); assert.equal(T.S.g.ph, "show"); assert.equal(T.S.g.pos.p0, 3); assert.equal(T.viewFor("p1").g.ok, G.ok); }
{ const T = mk(3); go(T); const g = T.S.g; g.dead.p0 = 1; act(T, "p0", "boo", "p1"); assert.deepEqual(g.boo, {}); act(T, "p0", "ans", g.ok); act(T, "p0", "boo", "p1"); act(T, "p0", "boo", "p2"); assert.deepEqual(g.boo, { p1: "p0" }); T.drop("p1", true, true); assert(T.S.g.ids.length === 2 && !T.S.g.boo.p1); JSON.stringify(T.viewFor("p0")); while (T.S.g.ph !== "end") go(T); assert(T.S.g.tab.length === 2); }
{ const T = mk(2); go(T); T.drop("p1", true, true); JSON.stringify(T.S); assert(T.S.game !== "haunt" || !T.S.g || T.S.g.ids.length < 2); }
{ const T = mk(4, 2); assert(T.S.g.A.length === 2 && T.S.g.B.length === 2); let n = 0; while (T.S.g.ph !== "end" && n++ < 60) { const g = T.S.g; if (g.ph === "ask") for (const i of g.ids) act(T, i, "ans", g.A.includes(i) ? g.ok : (g.ok + 1) % 4); else go(T); } assert.equal(T.S.g.winner, 0); assert.deepEqual([...T.S.g.lose].sort(), [...T.S.g.B].sort()); assert(T.P(T.S.g.A[0]).wins === 1); }
// 特殊題不會連著出一樣的；題目整晚不重複
{ const T = mk(4), seen = new Set(); let last = null, n = 0, hx = 0; for (let k = 0; k < 14; k++) { while (T.S.g.ph !== "end") { const g = T.S.g; if (g.ph === "ask") { assert(!seen.has(g.q), "重複 " + g.q); seen.add(g.q); if (g.hx) { hx++; assert(HX[g.hx] && g.n > 2); assert(g.hx !== last); } last = g.hx || last; n++; for (const i of g.ids) act(T, i, "ans", Math.random() < .6 ? g.ok : (g.ok + 1) % 4); if (g.ph === "ask") go(T); } else go(T); } last = null; T.here.forEach(i => T.act(i, "next", null, T.S.g.r)); } assert(n > 60 && hx > 15); }
Date.now = NOW;
for (const acc of [.6, .75, .9]) for (const N of [2, 4, 6, 10]) { let R = 0, all = 0, L = 0, sw = 0; const M = 1500; for (let k = 0; k < M; k++) { const ids = [...Array(N).keys()].map(String); let g = base(ids, { n: 0 }), q; do { g.n++; const v = {}, tm = {}; ids.forEach(i => { v[i] = Math.random() < acc ? 0 : 1; tm[i] = Math.random(); }); q = settle({ ...g, v, tm }); sw += q.ev.swap.length; g = { ...g, pos: q.pos, dead: q.dead, gp: q.gp }; } while (!q.over); const z = judge(g); R += g.n; all += z.how === "all"; L += z.lose.length / N; } R /= M; L /= M; assert(R > 4.4 && R < 7.5 && all / M < (N === 2 ? .3 : .06) && L > .1 && L < .65, `${acc} ${N} 題數${R} 全滅${all / M} 喝${L}`); if (N === 4 && acc < .8) assert(sw / M > .4, "很少抓交替 " + sw / M); }
console.log("PASS 抓交替");
