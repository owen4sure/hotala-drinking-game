// 誰偷喝：祕密不外洩、動手的順序、每種結局誰喝、對局公平
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { deckOf, resolve, judge, legal, ROLE } from "../shared/sneak.js";
for (let n = 3; n <= 12; n++) for (const b of [true, false]) { const D = deckOf(n, b); assert.equal(D.length, n + 3, "牌數 " + n); assert(D.filter(k => k === "thief").length < n / 2 + 1); assert(D.every(k => ROLE[k])); assert(n < 6 || D.filter(k => k === "pair").length === 2); assert.equal(D.includes("goat"), b && n > 3); }
// 看監視器的看到原本的牌；換牌的看到換完的；亂換的在後面，所以換牌的不知道自己又被換
{ const g = { ids: [..."abcdef"], card0: { a: "cam", b: "swap", c: "mix", d: "thief", e: "drunk", f: "guest" }, mid0: ["thief", "goat", "guest"], v: { a: ["d"], b: "d", c: ["b", "f"], d: 1, e: 1, f: "a" } }, r = resolve(g);
  assert.deepEqual(r.info.a.see, [["d", "thief"]]); assert.deepEqual(r.info.b, { with: "d", now: "thief" }); assert.equal(r.card.d, "swap"); assert.equal(r.card.f, "thief"); assert.equal(r.card.b, "guest"); assert.equal(r.card.e, "goat"); assert.equal(r.mid[1], "drunk"); assert.deepEqual(r.info.e, { took: 1 }); assert.deepEqual(r.info.d.see, [["m1", "goat"]]); assert(!legal(g, "d", 1.5) && legal(g, "d", 2) && !legal(g, "a", ["a"]) && !legal(g, "a", [0, 0]) && !legal(g, "c", ["b", "b"]) && !legal(g, "c", ["c", "b"]) && !legal(g, "b", "b") && !legal(g, "e", "x") && !legal(g, "b", "zz")); }
{ const C = { a: "thief", b: "goat", c: "guest", d: "cam" }, I = [..."abcd"], j = v => judge(I, C, v);
  assert.equal(j({ a: "b", c: "b", d: "a", b: "a" }).how, "goat"); let r = j({ b: "a", c: "a", d: "c", a: "c" }); assert.equal(r.how, "caught"); assert.deepEqual(r.lose, ["a"]); r = j({ a: "c", b: "c", c: "d", d: "a" }); assert.equal(r.how, "escape"); assert.deepEqual(r.lose, ["b", "c", "d"]); r = j({ a: "b", b: "c", c: "d", d: "a" }); assert.equal(r.how, "escape"); assert.deepEqual(r.hit, []);
  const N = { a: "swap", b: "mix", c: "guest", d: "cam" }; r = judge(I, N, { a: "b", b: "c", c: "d", d: "a" }); assert.equal(r.how, "none"); r = judge(I, N, { a: "b", b: "c", c: "b", d: "a" }); assert.equal(r.how, "wrong"); assert.deepEqual(r.lose, ["a", "c"]); }
// 任何人的手機都不能收到別人的牌
const mk = n => { const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "人" + i, [0, 0]); T.act("p0", "lob", "sneak"); T.act("p0", "start"); return T; }, act = (T, p, a, x) => T.act(p, a, x, T.S.g.r);
const how = {};
for (let z = 0; z < 600; z++) {
  const n = 3 + z % 10, T = mk(n), G = T.S.g, K = { ...G.card0 };
  for (const id of [...G.ids, "tv", "zz"]) { const v = T.viewFor(id).g, s = JSON.stringify(v); assert(!("card0" in v) && !("mid0" in v) && !("card" in v) && !("log" in v), "漏牌"); if (K[id]) { assert.equal(v.me, K[id]); if (v.mates) for (const m of v.mates) assert.equal(K[m], K[id]); } else assert.equal(v.me, null); assert(s.length < 4000); }
  assert.equal(act(T, "p1", "night", "p1") && "p1" in T.S.g.v && K.p1 !== "thief", false);
  const bots = GB => { for (const id of G.ids) { const b = GB.bot(T, T.S.g, id); if (b) act(T, id, b[0], b[1]); } }; const { GAMES } = await import("../shared/games.js"); bots(GAMES.sneak);
  assert.equal(T.S.g.ph, "talk", "晚上沒結束 " + n); for (const id of [...G.ids, "tv"]) { const v = T.viewFor(id).g; assert(!("card" in v) && !("mid" in v) && !("log" in v) && !("card0" in v)); assert(!v.info || !("p0" in v.info)); }
  act(T, "p1", "claim", "cam"); assert.equal(T.viewFor("p2").g.claim.p1, "cam"); act(T, "p1", "claim", "xx"); act(T, "p1", "claim", "cam"); assert(!("p1" in T.S.g.claim)); act(T, "p1", "tovote"); assert.equal(T.S.g.ph, "talk"); act(T, "p0", "tovote"); assert.equal(T.S.g.ph, "vote"); act(T, "p1", "vote", "p1"); assert(!("p1" in T.S.g.v)); bots(GAMES.sneak); assert.equal(T.S.g.ph, "end"); how[T.S.g.how] = (how[T.S.g.how] || 0) + 1;
  // 牌一張都沒少
  assert.deepEqual([...Object.values(T.S.g.card), ...T.S.g.mid].sort(), [...G.deck].sort());
}
console.log("亂投六百局的結局", how); for (const k of ["caught", "escape", "goat", "none", "wrong"]) assert(how[k], "沒出現過 " + k);
// 沒人動手也會自己走完
{ const T = mk(5); for (let i = 0; i < 9 && T.S.g.ph !== "end"; i++) { T.S.g.due = 1; T.pump(); } assert.equal(T.S.g.ph, "end"); }
console.log("誰偷喝 PASS");
