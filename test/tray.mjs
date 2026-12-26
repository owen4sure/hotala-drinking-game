import assert from "node:assert/strict";
import { balance, newTray, trayTick } from "../shared/mini.js";

for (const [name, ms, noise, gain] of [["一般", 180, .18, 1], ["高手", 100, .06, 1.2]]) {
  const a = Array.from({ length: 1000 }, (_, i) => balance(Math.imul(i, 2654435761) >>> 0, i + 10000, ms, noise, gain) / 10).sort((a, b) => a - b);
  const med = (a[499] + a[500]) / 2, over = a.filter(t => t > 80).length;
  assert.ok(ms === 180 ? med >= 20 && med <= 45 : med > 40 && over < 50);
  console.log(name, ms, "ms，雜訊 ±" + noise, "中位數", med.toFixed(2), "秒，四分位", a[249], a[749], "超過 80 秒", over, "/", a.length);
}

// 不操作也得摔杯。每一撞都得準時，方向、力道不能受玩家操作影響。
for (let seed = 0; seed < 100; seed++) {
  const a = newTray(seed), b = newTray(seed);
  let last = 0;
  while (!a.done) {
    assert.ok(a.next - last >= 300 && a.next - last <= 500);
    const next = a.next, x = a.dx * a.push, y = a.dy * a.push;
    while (a.tick < next && !a.done) {
      trayTick(a, 0, 0);
      trayTick(b, -1.65 * b.x - .57 * b.vx, -1.65 * b.y - .57 * b.vy);
      if (a.tick === next - 60) assert.deepEqual([b.next, b.dx * b.push, b.dy * b.push], [next, x, y]);
    }
    last = next;
  }
  assert.ok(Math.hypot(a.x, a.y) >= 1);
}
