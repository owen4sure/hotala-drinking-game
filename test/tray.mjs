// 端酒不灑：難度、每杯分數、杯子互撞、撞擊時間不受操作影響、每支手機算出來一樣
import assert from "node:assert/strict";
import { balance, newTray, trayTick, trayScore, CUPS, CR, TRAY_LIMIT } from "../shared/mini.js";
const seedOf = i => Math.imul(i, 2654435761) >>> 0, mid = (a, k, p = .5) => a.map(x => x[k]).sort((x, y) => x - y)[Math.floor(a.length * p)], R = {};
for (const [name, ms, noise, gain] of [["手拙", 260, .32, .8], ["一般", 180, .18, 1], ["高手", 100, .06, 1.2]]) { const a = Array.from({ length: 600 }, (_, i) => balance(seedOf(i), i + 10000, ms, noise, gain)); R[name] = a; console.log(name, "小費", mid(a, "n", .1), mid(a, "n"), mid(a, "n", .9), "撐", mid(a, "t"), "秒"); }
assert.ok(mid(R.手拙, "t") > 30, "手拙的人不能太早沒得玩"); assert.ok(mid(R.手拙, "n", .9) < mid(R.高手, "n", .1), "手穩的要明顯賺比較多"); assert.ok(mid(R.一般, "n") > mid(R.手拙, "n") * 1.3 && mid(R.高手, "n") > mid(R.一般, "n") * 1.3, "三種人要拉得開");
for (let seed = 0; seed < 150; seed++) {
  const a = newTray(seed), b = newTray(seed), c = newTray(seed); let last = 0, sum = 0;
  while (!a.done) {
    assert.ok(a.next - last >= 300 && a.next - last <= 500); const next = a.next, p = [a.dx * a.push, a.dy * a.push];
    while (a.tick < next && !a.done) {
      const far = w => w.c.filter(q => q.on).sort((p, q) => Math.hypot(q.x, q.y) - Math.hypot(p.x, p.y))[0] || { x: 0, y: 0 }, f = far(b), ix = -1.6 * f.x, iy = -1.6 * f.y;
      trayTick(a, 0, 0); if (!b.done) trayTick(b, ix, iy); if (!c.done) trayTick(c, ix, iy); sum += a.n + (a.n === 1 && a.lost > 0 && a.c.some(q => q.on && Math.hypot(q.x, q.y) <= .3) ? 1 : 0);
      if (a.tick === next - 60 && !b.done) assert.deepEqual([b.next, b.dx * b.push, b.dy * b.push], [next, ...p], "撞擊不能受操作影響");
      assert.equal(a.c.length, CUPS.filter(k => k < a.tick).length, "加杯的時間"); const on = a.c.filter(q => q.on); assert.ok(on.every(q => Number.isFinite(q.x + q.y + q.vx + q.vy) && q.x * q.x + q.y * q.y < 1), "還在盤上的位置"); for (const q of on) for (const r of on) if (q.i < r.i) assert.ok(Math.hypot(q.x - r.x, q.y - r.y) > CR * 1.2, "杯子疊在一起");
    }
    last = next;
  }
  assert.ok(!a.n, "都不動一定會掉光"); assert.equal(trayScore(a), Math.floor(sum / 100)); assert.deepEqual([b.c, b.sum], [c.c, c.sum], "同樣操作要一樣結果"); assert.ok(b.tick <= TRAY_LIMIT * 100);
}
console.log("端酒不灑 ok");
