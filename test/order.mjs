import assert from "node:assert/strict";
import { newOrder, orderStep, pickDish } from "../shared/mini.js";

for (let seed = 0; seed < 100; seed++) {
  const a = newOrder(seed), b = newOrder(seed);
  let score = 0, old = a.slot, beat = 1;
  for (let n = 1; n <= 12; n++) {
    assert.equal(a.round, n);
    assert.equal(a.list.length, n + 1);
    assert.ok(a.beat < beat); beat = a.beat;
    assert.equal(new Set(a.slot).size, 6);
    const move = n > 1 && n % 3 === 1;
    assert.equal(a.slot.filter((v, i) => old[i] !== v).length, move ? 6 : 0); old = a.slot;
    assert.ok(n >= 5 || a.cancel === -1);
    assert.ok(n >= 8 || !a.back);
    if (n === 5) assert.ok(a.cancel >= 0);
    if (n === 8) assert.equal(a.back, true);
    if ([4, 5, 8].includes(n)) assert.ok(a.notice);
    const answer = a.list.filter((_, i) => i !== a.cancel);
    if (a.back) answer.reverse();
    assert.deepEqual(b.list, a.list); assert.deepEqual(b.slot, a.slot);
    for (const w of [a, b]) {
      assert.equal(pickDish(w, answer[0]), undefined);
      orderStep(w, w.left);
      if (move) { assert.equal(w.ph, "move"); orderStep(w, w.left); }
      for (let i = 0; i <= n; i++) {
        assert.equal(w.ph, "call"); assert.equal(w.call, i);
        orderStep(w, w.left);
      }
      assert.equal(w.ph, "answer"); assert.equal(w.left, 2 + 1.6 * answer.length);
      for (const id of answer) { orderStep(w, w === a ? .28 : .63); assert.equal(pickDish(w, id), true); }
      assert.equal(w.ph, "clear"); assert.equal(w.score, score + answer.length);
      orderStep(w, w.left);
    }
    score += answer.length;
  }
}
for (const timeout of [true, false]) {
  const w = newOrder(99);
  while (w.ph !== "answer") orderStep(w, w.left);
  pickDish(w, w.list[0]);
  for (let i = 1; i >= 0; i--) {
    if (timeout) orderStep(w, w.left);
    else assert.equal(pickDish(w, (w.list[1] + 1) % 6), false);
    assert.equal(w.lives, i); assert.equal(w.score, 1);
    if (i) { assert.equal(w.ph, "retry"); orderStep(w, w.left); assert.equal(w.at, 1); }
  }
  assert.equal(w.ph, "end");
}
console.log("100 組種子各跑 12 輪，換位、取消、倒著點、點錯和超時都通過");
