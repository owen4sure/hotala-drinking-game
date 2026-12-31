// 鞭炮鬼抓人：擦桌子不卡、按下就動、延遲下看到碰到才換手、勝率。用法：node test/g_tag.mjs
import assert from "node:assert/strict";
import { A, TG, tag, FX, canvas, time, table } from "./lib/tagsim.mjs";
import { rate } from "./lib/tagrate.mjs";
import { Walker } from "../js/sync.js";

// 斜推桌面和桌角，不能停住。正推平整桌面才停。
{
  const unit = A.SPEED / 60;
  let worst = 0, stuck = 0, n = 0;
  A.use(A.TAG_MAP);
  for (const deg of [10, 20, 30, 45, 60]) for (const [x, y, w, h] of A.MAP.w) for (const [ux, uy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const s of [1, -1]) for (let u = -A.R + 2; u <= (uy ? w : h) + A.R - 2; u += 5) {
    const a = Math.atan2(uy, ux) + s * deg * Math.PI / 180;
    const p = new Walker(["a", uy ? x + u : ux > 0 ? x - A.R - 6 : x + w + A.R + 6, ux ? y + u : uy > 0 ? y - A.R - 6 : y + h + A.R + 6]);
    p.b.direct = true; let run = 0, max = 0;
    for (let i = 0; i < 60; i++) {
      const X = p.x, Y = p.y; p.step(Math.cos(a), Math.sin(a), i * 1000 / 60, 1 / 60);
      run = Math.hypot(p.x - X, p.y - Y) < unit * .2 ? run + 1 : 0; max = Math.max(max, run);
      assert(!A.inWall(p.x, p.y, 0), "穿桌");
    }
    n++; if (max > 3) stuck++; worst = Math.max(worst, max);
  }
  console.log("擦桌卡住", stuck + "/" + n, "最久", (worst / 60).toFixed(2), "秒");
  // 筆直推到圓角，要滑過去
  for (const fps of [30, 60, 120]) {
    const p = new Walker(["a", 230, 280]); p.b.direct = true;
    for (let i = 0; i < fps * 1.2; i++) p.step(1, 0, i * 1000 / fps, 1 / fps);
    assert(p.x > 380, "筆直推桌角卡住 " + fps + " " + p.x);
  }
  assert.equal(stuck, 0, "斜推桌子會卡住");
}
// 手指一推，下一格畫面就動；放手，下一格就停。
for (const fps of [30, 60, 120]) {
  const w = TG.newTag(["a", "b", "c", "d"].map(id => ({ id, f: "shrimp" })), false, 0, () => .5), on = {}, bind = (k, f) => (on[k] = f, () => {});
  let spot; const noop = () => {};
  globalThis.probe = p => { spot = p.me; };
  const v = tag({ me: "a", g: { ph: "play" }, W: 844, H: 390, fx: new FX(noop), feel: { clock: noop, impact: noop }, live: () => true, tune: noop, who: () => null, on: bind,
    c: { S: { game: "tag" }, raw: id => id }, sess: { on: bind, live: noop, now: () => time.now }, el: { getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture: noop } });
  on.w({ k: "tag", at: time.now, ...TG.snap(w) });
  const draw = () => { time.now += 1000 / fps; v.step(canvas(), 1 / fps, 844, 390); return spot.slice(); };
  const touch = (type, clientX, clientY) => on[type]({ type, pointerId: 1, clientX, clientY, preventDefault: noop });
  const still = draw(); touch("pointerdown", 120, 250); touch("pointermove", 120, 220);
  let frames = 1; while (Math.hypot(draw()[1] - still[1]) < .5 && frames < 60) frames++;
  assert.equal(frames, 1, "推了沒有馬上動");
  touch("pointerup", 120, 220); const a = draw(), b = draw(); assert.deepEqual(a, b, "放手還在走");
  console.log(fps + " 格：按下到畫面動", (frames * 1000 / fps).toFixed(1), "ms"); v.end();
}
// 真的畫面、裁判、網路一起跑。來回延遲 0／200／400 毫秒。
// far 量的是「換手訊息到的那一刻，這支手機還沒看過碰到」。現在訊息到了會先讓對手貼上來才演換手，
// 所以這裡只管上限不要失控；畫面換手當下有沒有碰在一起，由 g_tag2.mjs 驗，要求零次。
for (const [rtt, far, miss] of [[0, .02, .35], [200, .16, .2], [400, .45, .25]]) {
  const s = { pass: 0, far: 0, touches: 0, missed: 0, jump: 0, frames: 0 };
  for (let i = 0; i < 5; i++) for (const n of [4, 6]) { const r = table({ n, rtt, seed: 100 + i }); for (const k in s) s[k] += k === "far" ? r.far.length : r[k]; }
  console.log("來回", rtt, "ms：換手", s.pass, "沒碰到卻判中", s.far, "碰到", s.touches, "沒判", s.missed, "跳動", (s.jump / s.frames * 100).toFixed(2) + "%");
  assert(s.pass > 20 && s.far <= s.pass * far, "沒碰到卻換手 " + rtt); assert(s.missed <= s.touches * miss, "碰到沒換手 " + rtt); assert(s.jump / s.frames < .02, "對手一直跳 " + rtt);
}
// 認真玩要比亂按、不動更少喝。
for (const n of [4, 6]) for (const bad of ["mash", "idle"]) {
  const r = rate(n, "good", bad, 40); console.log(n + " 人，認真對" + (bad === "mash" ? "亂按" : "不動"), JSON.stringify(r));
  assert(r.對戰勝率 > 70 && r.喝 < r.別人平均喝, "認真玩沒有比較好");
}
console.log("鞭炮鬼抓人 PASS");
