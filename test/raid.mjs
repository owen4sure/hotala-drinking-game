// 酒桶魔王：每一招的條件、集氣、只有一個人看得到、離席、整場走得完、配合才會贏
import assert from "node:assert/strict";
import { settle, MV, MAXR, HEARTS, hpOf, power } from "../shared/raid.js";
import { Table, freshState } from "../shared/engine.js";
const on = ["a", "b", "c", "d"], base = o => ({ on, v: {}, mv: "smash", k: 2, who: null, ch: {}, hp: 50, max: 50, hearts: 3, ...o });
let s = settle(base({ v: { a: "guard", b: "guard", c: "hit", d: "charge" } })); assert.deepEqual([s.bad, s.hearts, s.hp, s.ch.d], [false, 3, 49, 1]);
s = settle(base({ v: { a: "guard", c: "hit", d: "hit" }, ch: { d: 2 } })); assert.deepEqual([s.bad, s.hearts, s.sum, s.ch.d], [true, 2, 6, 0]);
s = settle(base({ mv: "spike", k: 1, v: { a: "hit", b: "hit" } })); assert.equal(s.hearts, 2);
s = settle(base({ mv: "gulp", k: 3, hp: 20, v: { a: "hit" } })); assert.deepEqual([s.bad, s.heal, s.hp, s.hearts], [true, 8, 27, 3]);
s = settle(base({ mv: "grab", k: 1, who: "a", v: { a: "guard" } })); assert.equal(s.out, "a"); // 自己擋救不了自己
s = settle(base({ mv: "grab", k: 1, who: "a", v: { b: "guard" } })); assert.equal(s.out, null);
s = settle(base({ mv: "nap", k: 0, v: { a: "hit" }, ch: { a: 1 } })); assert.equal(s.sum, 6);
s = settle(base({ hp: 2, hearts: 1, v: { a: "hit", b: "hit" } })); assert.deepEqual([s.hp, s.hearts], [0, 1]); // 同一回合打倒了就算贏
const NOW = Date.now; let clock = 1e12; Date.now = () => clock;
const mk = (n, o = 0) => { const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "人" + i, [0, 0]); T.act("p0", "lob", "raid"); T.act("p0", "opt", o); T.act("p0", "start"); return T; }, act = (T, p, a, x) => T.act(p, a, x, T.S.g.r), go = T => { clock = Math.max(clock, T.dueAt()); T.pump(); };
{ const T = mk(4); go(T); const g = T.S.g; assert.equal(g.mv, "smash"); for (const x of ["x", null, 1, {}]) act(T, "p0", "do", x); assert(!("p0" in g.v)); act(T, "p0", "do", "hit"); assert.notEqual(T.viewFor("p1").g.v.p0, "hit", "看得到別人選什麼"); act(T, "p0", "do", "guard"); assert.equal(g.v.p0, "guard");
  g.seer = "p2"; for (const id of ["p0", "p1", "tv"]) { const v = T.viewFor(id).g; assert(!("mv" in v) && !("k" in v) && !("who" in v), "不該看到出招"); } assert.equal(T.viewFor("p2").g.mv, "smash"); }
{ const T = mk(3); go(T); T.S.g.out = "p1"; act(T, "p1", "do", "hit"); assert(!("p1" in T.S.g.v)); act(T, "p0", "do", "guard"); act(T, "p2", "do", "guard"); assert.equal(T.S.g.ph, "show"); }
{ const T = mk(3); go(T); T.S.g.hp = 1; act(T, "p0", "do", "hit"); act(T, "p1", "do", "charge"); act(T, "p2", "do", "guard"); go(T); assert.deepEqual([T.S.g.ph, T.S.g.t], ["pick", "p0"]); act(T, "p1", "pick", "p2"); act(T, "p0", "pick", "p0"); assert.equal(T.S.g.ph, "pick"); act(T, "p0", "pick", "p2"); assert.deepEqual([T.S.g.ph, T.S.g.lose, T.P("p2").sips, T.P("p0").wins], ["end", ["p2"], 1, 1]); }
{ const T = mk(3); go(T); T.S.g.hp = 1; for (const p of ["p0", "p1", "p2"]) act(T, p, "do", "hit"); go(T); const t = T.S.g.t; T.drop(t, false, true); assert(T.S.g.ph === "pick" && T.S.g.t !== t); go(T); assert.equal(T.S.g.ph, "end"); assert(!T.P(t).sips); }
{ const T = mk(3); let n = 0; while (T.S.g.ph !== "end" && n++ < 60) go(T); assert(T.S.g.how === "dead" && T.S.g.lose.length === 3, "都不動也要結束"); JSON.stringify(T.viewFor("p0")); }
// 電腦照預告分工：多半會贏，但不是必贏
for (const N of [2, 3, 5, 9, 16]) { let w = 0; const M = 150; for (let i = 0; i < M; i++) { const T = new Table(freshState("room")); for (let k = 0; k < N; k++) T.addPlayer("b" + k, "電" + k, [0, 0], true); T.S.host = "b0"; T.act("b0", "lob", "raid"); T.act("b0", "start"); let n = 0; while (T.S.g.ph !== "end" && n++ < 9000) { clock += 400; T.pump(); } assert.equal(T.S.g.ph, "end", N + " 人沒結束"); assert(T.S.g.n <= MAXR && T.S.g.hearts <= HEARTS); w += T.S.g.how === "win"; } console.log(N, "人 血", hpOf(N), "電腦打贏", Math.round(w / M * 100) + "%"); assert(w > M * .3 && w < M * .985); }
Date.now = NOW; assert.deepEqual([power(0), power(1), power(2)], [1, 3, 5]); for (const k in MV) for (let n = 1; n < 17; n++) { const q = MV[k].need(n); assert(q >= 0 && q <= n && MV[k].t(q)); }
console.log("PASS 酒桶魔王");
