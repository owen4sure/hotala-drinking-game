// 驗證名次、計時與各座位看到的選票。
import assert from "node:assert/strict";
import { GAMES } from "../shared/games.js";
import { Table, freshState } from "../shared/engine.js";
import { finishLine } from "../shared/award.js";

const names = ids => ids.join("、");
const scores = Object.keys(GAMES).filter(k => GAMES[k].score);
assert.equal(scores.length, 8);
for (const k of [...scores, "slide", "tank", "splash"]) {
  const rows = [15, 15, 11, 8].map((n, id) => ({ id, n }));
  const line = finishLine(k, rows, 2, names);
  assert.equal(line.tie, true);
  assert.equal(line.text, '0、1並列第一，你差 4 ' + (GAMES[k].unit || '分') + '就追平');
  assert.equal(finishLine(k, rows, 0, names).text, "0、1並列第一");
  assert.equal(finishLine(k, rows, null, names).text, "0、1並列第一");
  assert.equal(finishLine(k, rows.slice(0, 2), 0, names), null);
  rows[0].n++;
  assert.equal(finishLine(k, rows, 1, names).tie, false);
  rows.push({ id: 4, n: 8 });
  assert.equal(finishLine(k, rows, 1, names).tie, false);
  rows[3].n = 11;
  assert.equal(finishLine(k, rows, 1, names).tie, true);
}
assert.equal(finishLine("timer", [{ n: 4 }, { n: 1 }], null, names), null);
function table(k) {
  const t = new Table(freshState("room"));
  for (let i = 0; i < 10; i++) t.addPlayer("p" + i, "客人" + i, [0, 0]);
  t.S.host = "p0";
  t.act("p0", "lob", k);
  t.act("p0", "start");
  return t;
}
const t = table("minor");
const vote = (i, x) => t.act("p" + i, "vote", x, t.S.g.r);
vote(0, 1);
vote(0, 0);
assert.equal(t.viewFor("p0").g.v.p0, 0);
assert.equal(t.viewFor("p1").g.v.p0, 9);
for (let i = 1; i < 10; i++) vote(i, i % 2);
assert.equal(t.S.g.ph, "swap");
assert.deepEqual(t.viewFor("p1").g.cnt, [5, 5]);
assert.equal(t.viewFor("p1").g.fst, undefined);
assert.equal(t.viewFor("tv").g.my, undefined);
for (let i = 0; i < 10; i++) vote(i, 0);
assert.equal(t.S.g.lose.length, 10);
assert.equal(t.S.g.n, 1);

const timer = table("timer");
for (let rd = 0; rd < 3; rd++) {
  const g = timer.S.g;
  for (const id of timer.ids) timer.act(id, "score", g.goal + (id === "p1" ? 10 : 0), g.r);
  assert.equal(g.sum.p1, [10, 20, 40][rd]);
  if (rd < 2) GAMES.timer.tick(timer, g);
}
assert.deepEqual(timer.S.g.lose, ["p1"]);
console.log("計分十一款、十人選票及三回合誤差通過");
