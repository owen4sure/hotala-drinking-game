import assert from "node:assert/strict";
import { GAMES } from "../../shared/games.js";
const keys = "run rush roach catch stack bang tray order react timer bowl slide".split(" ");
const exact={tray:"先比剩杯，再比撐多久及各杯總秒數",react:"最快加二，最慢或漏拍扣一，錯扣二",bowl:"消一對比剩下的點數，四顆同點最大"};
for (const k of keys) {
  const d = GAMES[k];
  for (const rows of [d.how, d.localHow].filter(Boolean)) {
    assert(rows.length && rows.length <= 3, k);
    for (const [i,row] of rows.entries()) {
      if(i===1 && exact[k]) assert.equal(row,exact[k]);
      else assert(row.trim() && [...row].length <= 15, k + " " + row);
    }
  }
}
console.log(keys.length + " 款短規則 PASS");
