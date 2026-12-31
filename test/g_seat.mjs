// 搶板凳：真的畫面接真的裁判，中間隔著 0／200／400 毫秒的網路。
import assert from "node:assert/strict";
import { Desk, ST, inside, play, total } from "./lib/g_seat.mjs";
const fail = [], check = (ok, t) => { console.log(ok ? "PASS" : "FAIL", t); if (!ok) fail.push(t); };
const FAR = [[300, 300], [1200, 1200], [300, 1200]];

// 手指動了，下一格人就動；反推、放手也一樣
for (const rtt of [0, 200, 400]) {
  const d = new Desk({ rtt }); d.stage("go", { me: [750, 750], others: FAR });
  const wait = ok => { let n = 0; do { d.frame(); n++; } while (!ok() && n < 60); return n; };
  let x = d.rec.me[0]; d.touch("pointerdown", 100, 300); d.touch("pointermove", 140, 300); const push = wait(() => d.rec.me[0] > x + .5);
  for (let i = 0; i < 30; i++) d.frame(); x = d.rec.me[0]; d.touch("pointermove", 60, 300); const back = wait(() => { const y = d.rec.me[0], ok = y < x - .5; x = y; return ok; });
  for (let i = 0; i < 60; i++) d.frame(); d.touch("pointerup", 60, 300); d.frame(); x = d.rec.me[0]; for (let i = 0; i < 60; i++) d.frame();
  check(push === 1 && back === 1 && Math.abs(d.rec.me[0] - x) < 9, `延遲 ${rtt}：推 ${push} 格、反推 ${back} 格、放手後飄 ${Math.abs(d.rec.me[0] - x).toFixed(1)}`); d.end();
}
// 沿四邊斜推，不能停
{ let stop = 0, n = 0;
  for (const [sx, sy, ax, ay] of [[750, 40, 1, -1], [750, 1460, -1, 1], [40, 750, -1, 1], [1460, 750, 1, -1]]) for (const lean of [.3, 1, 3]) {
    const d = new Desk({ rtt: 200, seed: 3 }); d.stage("go", { me: [sx, sy], others: FAR });
    const hx = sy === 750 ? ax * lean : ax, hy = sy === 750 ? ay : ay * lean, l = Math.hypot(hx, hy); d.touch("pointerdown", 100, 200); d.touch("pointermove", 100 + 40 * hx / l, 200 + 40 * hy / l);
    let p = d.rec.me.slice(); for (let i = 0; i < 90; i++) { d.frame(); const q = d.rec.me; n++; if (Math.hypot(q[0] - p[0], q[1] - p[1]) < .2) stop++; p = q.slice(); } d.end(); }
  check(!stop, `擦邊 ${n} 格，停住 ${stop} 格`); }
// 換輪時手指還按著，或停格時先按好，新的一輪都要跟手
for (const when of ["坐著先按", "停格才按"]) {
  const d = new Desk({ rtt: 60 }); d.stage("sit", { me: [750, 750], others: [[1000, 300], [500, 900], [300, 1200]], chairs: [[750, 750], [1000, 300], [500, 600]] });
  const press = () => { d.touch("pointerdown", 100, 300); d.touch("pointermove", 140, 300); }; assert(d.w.b.p0.sit);
  if (when === "坐著先按") press(); d.w.pt = .1; for (let i = 0; i < 20; i++) d.frame(); assert(d.last.pause); if (when === "停格才按") press();
  for (let i = 0; i < 300 && d.last.r === 1; i++) d.frame(); d.frame(); const x = d.rec.me[0]; for (let i = 0; i < 30; i++) d.frame();
  check(d.rec.me[0] - x > 70, `${when}，換輪後半秒走 ${(d.rec.me[0] - x).toFixed(0)}`); d.end();
}
// 按了搶，再把搖桿推去別的方向，要聽手指的
{ const d = new Desk({ rtt: 60 }); d.stage("sit", { me: [750, 750], others: FAR, chairs: [[1200, 750]] });
  d.touch("pointerdown", 100, 300); d.touch("pointermove", 140, 300); d.frame(); d.touch("pointerdown", 782, 325, 2); d.touch("pointerup", 782, 325, 2); for (let i = 0; i < 10; i++) d.frame();
  const x = d.rec.me[0]; d.touch("pointermove", 60, 300); for (let i = 0; i < 30; i++) d.frame(); check(d.rec.me[0] - x < -70, `按搶後反推，半秒走 ${(d.rec.me[0] - x).toFixed(0)}`); d.end(); }
// 看得到的黃圈，點下去就要跑
{ let ok = 0, all = 0; for (const n of [2, 4, 10]) for (let s = 1; s <= 8; s++) for (let k = 0; k < 8; k++) {
    const d = new Desk({ n, seed: s }); d.stage("sit", { me: [500, 750], others: [[900, 500], [900, 900], [500, 1000], [700, 400], [700, 1100], [1000, 700], [400, 500], [1100, 900], [1100, 500]].slice(0, n - 1), chairs: [[720 + s * 6, 700 + s * 6]] });
    d.sent.push([0, { x: 0, y: 0 }]); const a = k / 8 * 6.283, s0 = d.last.s[0], [x, y] = d.px(s0[1] + Math.cos(a) * ST.SIT * .92, s0[2] + Math.sin(a) * 43 * .92); all++; d.touch("pointerdown", x, y); d.touch("pointerup", x, y); d.frame(); const m = d.sent.at(-1)[1]; ok += Math.hypot(m.x, m.y) > .5; d.end(); }
  check(ok === all, `點黃圈 ${ok}/${all} 有反應`); }
// 走到椅子等裁判，不能原地抖
for (const rtt of [200, 400]) { const d = new Desk({ rtt }); d.stage("sit", { me: [600, 750], others: FAR, chairs: [[800, 760]] }); const s = d.last.s[0], [x, y] = d.px(s[1], s[2]); d.touch("pointerdown", x, y); d.touch("pointerup", x, y);
  let p, dir, n = 0, g = 0; while (!d.sat && g++ < 240) { d.frame(); const q = d.rec.me; if (p) { const a = q[0] - p[0], b = q[1] - p[1]; /* 真正往回退超過半單位才算 */ if (dir && a * dir[0] + b * dir[1] < -.5) n++; const l = Math.hypot(a, b); if (l > .3) dir = [a / l, b / l]; } p = q.slice(); }
  check(d.w.b.p0.sit && !n, `延遲 ${rtt} 等坐穩，來回抖 ${n} 格`); d.end(); }
// 補走不能早過音樂停，沒帶延遲的舊手機照舊，補完和早按的人同位置
{ const make = () => { const w = ST.newSeat([{ id: "a" }, { id: "b" }], false, 0, () => .5); while (w.ph === "go") ST.step(w, 1 / 30); return w; }, run = (w, n) => { for (let i = 0; i < n; i++) ST.step(w, 1 / 30); };
  const w = make(), x = w.b.a.x; ST.input(w, "a", 1, 0, 1, 400); const early = w.b.a.x - x; const v = make(), u = make(); ST.input(v, "a", 0, -1, 1, 0); run(v, 9); run(u, 9); ST.input(u, "a", 0, -1, 1, 300);
  const old = make(); run(old, 9); const y = old.b.a.y; ST.input(old, "a", 0, -1, 1); const cap = make(); run(cap, 25); const c = cap.b.a.y; ST.input(cap, "a", 0, -1, 1, 5000);
  check(early === 0 && Math.abs(v.b.a.y - u.b.a.y) < .01 && old.b.a.y === y && Math.abs(c - cap.b.a.y) <= 172 * ST.LEAD + .01, "延遲補走有上限，不早於音樂停"); }

const only = +process.argv[2] || 0, N = +process.argv[3] || 24, pct = v => (v * 100).toFixed(0) + "%";
for (const n of only ? [only] : [2, 4, 10]) {
  const win = {};
  for (const how of ["tap", "stick"]) for (const rtt of [0, 200, 400]) {
    const L = Array.from({ length: N }, (_, i) => play(n, rtt, i * 31 + n, how)), touch = total(L, "sits") + total(L, "robbed"); win[how + rtt] = total(L, "win") / N;
    console.log(n + " 人", how, "延遲", rtt, "坐到", total(L, "sits"), "沒碰到卻坐", total(L, "ghost"), "先碰到沒判", total(L, "robbed"), "慢一步", total(L, "late"), "抖", total(L, "shake"), "贏", pct(win[how + rtt]), "首輪喝", pct(total(L, "drink") / N));
    check(total(L, "ghost") <= total(L, "sits") * .02 && !total(L, "shake") && total(L, "robbed") <= Math.max(2, touch * .1),`${n} 人 ${how} ${rtt} 看到的和裁判一樣`);
  }
  check(win.tap400 + win.stick400 >= (win.tap0 + win.stick0) * .5, `${n} 人延遲 400 也贏得了`);
  const [good, mash, idle] = ["tap", "mash", "idle"].map(how => Array.from({ length: N }, (_, i) => play(n, 60, i * 17 + n, how, { fps: 30 })));
  const [a, b, c] = [good, mash, idle].map(L => total(L, "win") / N), tie = total([...good, ...mash, ...idle], "tie") / N / 3;
  console.log(n + " 人 贏：認真", pct(a), "亂按", pct(b), "不動", pct(c), "首輪喝：", [good, mash, idle].map(L => pct(total(L, "drink") / N)).join(" "), "沒人贏", pct(tie));
  check(a > b && b >= c && c === 0 && tie < .05, `${n} 人認真比亂按、不動好`);
}
console.log(fail.length ? "有 " + fail.length + " 項不對" : "搶板凳全部通過"); process.exit(fail.length ? 1 : 0);
