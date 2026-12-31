// 外送飆車：手指往螢幕哪邊推，車就往哪邊開。鏡頭固定，所以去程回程都要成立。
import assert from "node:assert/strict";
import * as G from "../shared/race2.js";
globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {};
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.document ??= { createElement: () => ({ getContext: () => null }), addEventListener() {}, fonts: null };
const { toward } = await import("../js/raceview.js");
const DIR = { 右: [1, 0], 左: [-1, 0], 上: [0, -1], 下: [0, 1] };
for (let k = 0; k < 24; k++) for (const [name, [x, y]] of Object.entries(DIR)) {
  let a = k / 24 * 2 * Math.PI + .01; const road = 0;
  for (let i = 0; i < 90; i++) a += toward(x, y, a, road) * 2.7 / 60;
  assert(Math.cos(a) * x + Math.sin(a) * y > .98, `車頭朝 ${k * 15} 度，推${name}沒有轉過去`);
}
assert.equal(toward(.1, .1, 1, 0), 0, "輕碰不轉");
// 像人一樣：看前方路口、慢 0.2 秒反應、手指有誤差，不甩尾也要能順順跑完
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (let map = 0; map < 3; map++) for (const slow of [.2, .35]) {
  const w = G.newRace([{ id: "a", tm: 0 }, { id: "b", tm: 1 }], { map, rnd }), b = w.b.a, m = w.m, late = [], dt = 1 / 60;
  let t = 0, hit = 0, n = 0;
  for (; t < G.LIMIT && b.s < m.L; t += dt) {
    if (n++ % 6 === 0) { const q = G.point(m, b.s + 300, 0), a = Math.atan2(q.y - b.y, q.x - b.x) + (rnd() - .5) * .5; late.push([t + slow, a]); }
    while (late.length > 1 && late[1][0] <= t) late.shift();
    const a = late[0][0] <= t ? late[0][1] : b.a;
    b.mx = toward(Math.cos(a), Math.sin(a), b.a, b.road); G.drive(m, b, dt); hit += b.scrape ? dt : 0;
  }
  console.log(m.name, "反應", slow, "秒，一圈", t.toFixed(1), "秒，擦牆", hit.toFixed(2), "秒");
  assert(b.steered && b.s >= m.L && t < G.LIMIT, "真的有轉向並在時限內完賽");
  assert(t < m.L / 196 * 1.08 && hit < .75, "順著路推還是一直撞牆");
}
console.log("飆車指哪開哪 PASS");
