import assert from "node:assert/strict";
import { GAMES, miniText } from "../shared/games.js";
// 最後一格的成績不可以冒出 undefined、NaN、null。
for (const k of Object.keys(GAMES)) for (const n of [0, 1, 7, -2]) for (const g of [{}, { idle: { a: 1 } }]) {
  const s = miniText(k, g, { id: "a", n });
  assert(!/undefined|NaN|null|\[object/.test(s), k + " 最後一格寫成 " + s);
}
console.log("最後一格文字 PASS");
