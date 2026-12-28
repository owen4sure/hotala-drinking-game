// 說誰壞話：題目不外洩、喝幾口、起鬨的機率、有人離開。用法：node test/gossip.mjs
import assert from "node:assert"; import { Table, freshState } from "../shared/engine.js"; import { odds, gossip as G } from "../shared/gossip.js";
const mk = (n, mode = "room") => { const T = new Table(freshState(mode)); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "人" + i, [0, 0]); T.act("p0", "lob", "gossip"); assert(T.act("p0", "start")); return T; };
const pick = (T, f = i => "p" + (i + 1) % T.S.g.ids.length) => { T.S.g.ids.slice().forEach((p, i) => T.act(p, "pick", f(i), T.S.g.r)); };
const time = T => { T.S.g.due = 1; T.pump(); }, all = T => [...T.S.players.map(p => p.id), "tv"];
assert.deepEqual([odds(0, 5), odds(5, 5), odds(9, 5), odds(1, 2)], [30, 70, 70, 50]);
{ // 挑人：每人題目不同，只看得到自己的，不能點自己
  const T = mk(5), g = T.S.g; assert.equal(new Set(Object.values(g.Q)).size, 5);
  for (const v of all(T)) { const s = JSON.stringify(T.viewFor(v)); for (const p in g.Q) assert.equal(s.includes(g.Q[p]), p === v, "題目外洩 " + v + p); }
  T.act("p0", "pick", "p0", g.r); assert(!("p0" in g.v)); T.act("p0", "pick", "p3", g.r); for (const v of all(T)) if (v !== "p0") assert(!JSON.stringify(T.viewFor(v).g).includes('"p0":"p3"'));
  T.act("p0", "pick", "p1", g.r); assert.equal(g.to.p0, "p1");
}
{ // 喝一口掀開；公布前任何人都看不到題目；沒輪到的不會先看到
  const T = mk(4); pick(T); const g = T.S.g; assert.equal(g.ph, "name"); const e = g.L[0], qs = g.L.map(x => x.q);
  for (const v of all(T)) { const s = JSON.stringify(T.viewFor(v)); assert(!qs.some(q => s.includes(q)), "提早看到 " + v); assert.deepEqual(T.viewFor(v).g.L[0], { p: e.p, x: e.x }); assert.equal(T.viewFor(v).g.L[1], 0); }
  const o = T.ids.find(i => i !== e.x); T.act(o, "buy", null, g.r); T.act(o, "bet", null, g.r); assert.equal(T.S.g.ph, "name"); T.act(e.x, "boo", null, g.r); assert(!(e.x in g.v));
  T.act(e.x, "buy", null, g.r); assert.equal(T.S.g.ph, "show"); assert.equal(T.P(e.x).sips, 1); assert.equal(T.viewFor("tv").g.L[0].q, qs[0]); T.act(o, "more", null, T.S.g.r); assert.equal(T.S.g.i, 0, "太快不能跳過"); time(T); assert.equal(T.S.g.i, 1);
}
{ // 裝沒事：機率跟著起鬨走，掀開兩口、沒掀開整晚不說
  const T = mk(4); let bust = 0, n = 0; const seen = { 1: 0, 2: 0 }; for (let k = 0; k < 400; k++) { T.S.players.forEach(p => p.sips = 0); // 滿八口和連續被點名都會減量，這裡只驗機率
    if (T.S.g.ph === "end") { const g = T.S.g; assert(!g.Q && !g.to); g.L.forEach(e => assert.equal("q" in e, e.r !== "safe")); assert.equal(g.tab.reduce((a, r) => a + r.n, 0), 4); T.begin("gossip"); }
    if (T.S.g.ph === "pick") pick(T); const g = T.S.g, e = g.L[g.i], b = T.P(e.x).sips, owe = T.amount(e.x, 2); T.ids.forEach(i => i !== e.x && T.act(i, "boo", null, g.r));
    if (k % 2) T.act(e.x, "bet", null, g.r); else time(T); assert.equal(T.S.g.ph, "flip"); assert.equal(T.S.g.pc, 70); assert(!("r" in T.S.g.L[g.i]) && !JSON.stringify(T.viewFor(e.x)).includes(e.q));
    time(T); n++; const r = T.S.g.L[g.i].r; bust += r === "bust"; assert.equal(T.P(e.x).sips - b, r === "bust" ? owe : 0); if (r === "bust") { assert.equal(T.S.g.L[g.i].n, owe, "畫面口數要和實際一致"); seen[owe]++; } time(T);
  } assert(Math.abs(bust / n - .7) < .09, "機率不對 " + bust / n); assert(seen[1] && seen[2], "一口和兩口都要驗到");
}
{ // 點的人離開照樣問；被點的人離開就換下一個；選到一半離開要重選；都沒點也會結束
  let T = mk(5), g = T.S.g; T.act("p0", "pick", "p4", g.r); T.drop("p4", true, true); assert(!("p0" in T.S.g.v)); T = mk(5); pick(T); const x = T.S.g.L[0].x, i = T.S.g.i; T.drop(x, true, true); assert(T.S.g.ph === "name" && T.S.g.i > i && T.S.g.L[T.S.g.i].x !== x);
  T = mk(3); time(T); assert.equal(T.S.g.ph, "end"); T = mk(4); for (let k = 0; k < 40 && T.S.g.ph !== "end"; k++) time(T); assert.equal(T.S.g.ph, "end");
  T = mk(6); pick(T, () => "p0" ); assert.equal(T.S.g.ph, "pick", "p0 不能點自己，要等他"); time(T); assert.equal(T.S.g.L.length, 5); assert(T.S.g.L.every(e => e.x === "p0"));
}
{ // 一支手機傳著玩
  const T = mk(3, "local"); pick(T); assert.equal(T.S.g.ph, "name"); assert(!T.S.g.due); T.act("p0", "bet", null, T.S.g.r); assert.equal(T.S.g.pc, 50); time(T); assert.equal(T.S.g.ph, "show"); assert(!T.S.g.due);
}
console.log("說誰壞話 ok");
