// 房主規則：只有房主能選遊戲；下一局要大家都按了才開始；出去的人不擋路；技能與近戰範圍
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import * as A from "../shared/arena.js"; import * as N from "../shared/snake.js";
let clock = 1e12; Date.now = () => clock;
const table = (n, k = "minor") => { const T = new Table(freshState("room"), { onEnd() {} }); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "n" + i, [0, 0]); const h = T.S.host; T.act(h, "lob", k); T.act(h, "start"); return T; };
const finish = T => { T.ids.forEach((i, n) => T.act(i, "vote", n ? 1 : 0, T.S.g.r)); for (let i = 0; i < 9 && T.S.g.ph !== "end"; i++) { clock += 20000; T.pump(); } assert.equal(T.S.g.ph, "end"); };
{ const T = new Table(freshState("room"), { onEnd() {} }); for (let i = 0; i < 3; i++) T.addPlayer("p" + i, "n", [0, 0]); const g = T.ids.find(i => i !== T.S.host); T.act(g, "lob", "minor"); T.act(g, "start"); assert.ok(!T.S.g, "客人不能開遊戲"); }
{ const T = table(3); finish(T); const r = T.S.g.r, L = [...T.ids]; T.act(L[0], "next", null, r); assert.equal(T.S.g.ph, "end"); T.act(L[1], "next", null, r); T.act(L[1], "next", null, r); assert.equal(T.S.g.ph, "end", "同一人按兩次不能算兩個人"); T.act(L[2], "next", null, r); assert.notEqual(T.S.g.ph, "end", "都按了就開始"); }
{ const T = table(3); finish(T); const r = T.S.g.r, h = T.S.host; T.act(h, "next", "all", r); assert.equal(T.S.g.ph, "end", "太早不能硬開"); clock += 16000; const o = T.ids.find(i => i !== h); T.act(o, "next", "all", r); assert.equal(T.S.g.ph, "end", "客人不能硬開"); T.act(h, "next", "all", r); assert.notEqual(T.S.g.ph, "end"); }
{ const T = table(2, "liar"); T.S.g.ph = "end"; T.S.g.due = null; const L = [...T.ids], r = T.S.g.r; T.act(L[0], "next", null, r); T.S.players.forEach(p => p.off = 1); assert.equal(T.ready(), false, "全部斷線不能自己開下一局"); T.S.players[0].off = 0; assert.equal(T.ready(), false, "剩一個人也不行"); }
{ const T = table(3, "brawl"); const o = T.ids.find(i => i !== T.S.host); T.act(o, "go", null, T.S.g.r); assert.equal(T.S.g.ph, "ready", "客人不能按開打"); T.act(T.S.host, "go", null, T.S.g.r); assert.equal(T.S.g.ph, "count"); }
{ const T = table(3, "deep"), o = T.ids.find(i => i !== T.S.host), v = T.S.g.lv; T.act(o, "lv", 3, T.S.g.r); assert.equal(T.S.g.lv, v, "客人不能改深度"); T.act(T.S.host, "lv", 3, T.S.g.r); assert.equal(T.S.g.lv, 3); }
// 技能：有冷卻、鍋蓋真的有擋、酒漬只拖慢敵人
const duel = (f, x) => { const w = A.newWorld([{ id: "a", f }, { id: "b", f: "chop" }], 0, 0); Object.assign(w.b.a, { x: 300, y: 1270, safe: 0 }); Object.assign(w.b.b, { x: 300 + x, y: 1270, safe: 0 }); return w; };
for (const f of A.FK) { const w = duel(f, 300); assert.equal(A.skill(w, "a", 0, 200), true); assert.equal(A.skill(w, "a", 0, 200), false, f + " 冷卻中不能再放"); assert.equal(A.skill(w, "a", NaN), false); }
{ const w = duel("bottle", 200); A.skill(w, "a", 0, 200); A.step(w, 1 / 30); assert.equal(w.b.b.wet, 1); assert.equal(w.b.a.wet, 0); }
{ const w = duel("wok", 100), v = duel("wok", 100); A.skill(w, "a", 0); for (const q of [w, v]) A.swing(q, "b", Math.PI, 1, 200, 40, 0); assert.ok(A.HP - w.b.a.hp < (A.HP - v.b.a.hp) * .4, "鍋蓋有擋"); }
{ const R = A.FIGHTERS.wok.range; for (const [d, want] of [[R - 10, true], [R + A.R, false]]) { const w = duel("wok", d); w.b.b.safe = 0; A.swing(w, "a", 0, A.FIGHTERS.wok.arc, R, 33, 0); assert.equal(w.b.b.hp < A.HP, want, "鍋鏟距離 " + d); } }
// 斷線的人不會被排成第一個動作的；對抗賽可以中途直接結束、不頒獎；深聊中也能建議
{ const T = table(4, "soup"); T.S.g.ph = "end"; T.S.g.due = null; const z = T.ids.find(i => i !== T.S.host); T.P(z).off = clock; const r = T.S.g.r; for (const i of T.ids) if (i !== z) T.act(i, "next", null, r); assert.notEqual(T.S.g.ph, "end"); assert.notEqual(T.S.g.t, z); assert.ok(T.P(z).on, "座位還在"); }
{ const T = new Table(freshState("room"), { onEnd() {} }); for (let i = 0; i < 4; i++) T.addPlayer("p" + i, "n", [0, 0]); const h = T.S.host; T.act(h, "cup", ["new"]); T.act(h, "cup", ["ready"]); T.act(h, "cup", ["go"]); assert.ok(T.S.game); T.S.cup.pt = [5, 0]; T.act(h, "cup", ["quit"]); assert.ok(!T.S.cup && !T.S.game && !T.S.cups?.length); }
{ const T = table(3, "deep"); T.act(T.ids[1], "wish", "soup"); assert.equal(T.S.wish[T.ids[1]], "soup"); }
// 酒蟲一樣長對撞：不管誰先回報，兩個一起出局；長的撞短的，只有短的出局
for (const [la, lb, by, out] of [[13, 13, "a", 2], [13, 13, "b", 2], [14.6, 13, "b", 1]]) { const w = N.newPit(["a", "b", "c"]); for (const [i, x, h] of [["a", 830, 0], ["b", 862, Math.PI]]) Object.assign(w.s[i], { x, y: 850, hx: x, hy: 850, a: h, want: h, man: 1, rep: w.t, len: i === "a" ? la : lb, b: Array.from({ length: 13 }, (_, k) => [x - Math.cos(h) * 15 * (k + 1), 850]) }); N.crash(w, by, by === "a" ? "b" : "a", w.s[by].x, 850); N.stepPit(w, 1 / 30); assert.equal(["a", "b"].filter(i => !w.s[i].alive).length, out); }
console.log("房主與技能規則 ok");
