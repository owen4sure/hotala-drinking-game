// 結算送到手機的欄位，不能被共用的清理順手刪掉。用法：node test/endview.mjs
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
// 刻意不外送的內部欄位
const HIDE = new Set(["due", "doubts", "applause"]), only = { draw: ["miss"], chain: ["books"] };
const bots = 5, seen = [], short = [];
const real = Date.now;
for (const k of Object.keys(GAMES)) {
  let now = 1e12; Date.now = () => now;
  const T = new Table(freshState("room"));
  for (let i = 0; i < bots; i++) T.addPlayer("p" + i, "人" + i, [0, 0]);
  T.act("p0", "lob", k); T.act("p0", "start");
  for (let i = 0; i < 4000 && T.S.g?.ph !== "end"; i++) { now += 1000; if (T.S.g?.due) T.S.g.due = Math.min(T.S.g.due, now); T.pump(); }
  if (T.S.g?.ph !== "end") { short.push(k); continue; }
  const g = T.S.g, v = T.viewFor("p1").g, d = GAMES[k], own = structuredClone(g); d.view?.(own, "p1", T);
  const lost = Object.keys(own).filter(x => own[x] !== undefined && !(x in v) && !HIDE.has(x) && !only[k]?.includes(x));
  assert.deepEqual(lost, [], k + " 結算少了欄位"); seen.push(k);
}
Date.now = real;
// 喊菜漏單數一定要到手機上
{ const T = new Table(freshState("room")); for (let i = 0; i < 4; i++) T.addPlayer("p" + i, "人" + i, [0, 0]);
  T.act("p0", "lob", "shout"); T.act("p0", "start"); T.end({ lose: [], win: -1, sc: [3], miss: [4], tab: {} });
  assert.deepEqual(T.viewFor("p1").g.miss, [4]); assert.deepEqual(T.viewFor("tv").g.miss, [4]); }
console.log("結算欄位 ok，走到結尾 " + seen.length + " 款；自動走不到的 " + short.join("、"));
