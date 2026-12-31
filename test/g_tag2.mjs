// 鞭炮鬼抓人：慢網路下，畫面上碰到就換手，沒碰到不換手。用法：node test/g_tag2.mjs
import assert from "node:assert/strict";
import { TG, foot, table } from "./lib/tagsim.mjs";

// 裁判單獨驗：手機回報碰到，要兩個人真的到過那附近才算。
{
  const make = (gap, tm) => {
    const w = TG.newTag(["a", "b", "c"].map((id, i) => ({ id, f: "shrimp", tm: tm?.[i] })), !!tm, 0, () => .5);
    Object.assign(w.b.a, { x: 700, y: 750 }); Object.assign(w.b.b, { x: 700 + gap, y: 750 }); Object.assign(w.b.c, { x: 1300, y: 1300 });
    w.t = 5; w.left = 30; w.bombs = [{ id: "a", T: 5, left: 3, since: 32 }]; w.b.a.hold = 1; TG.step(w, 1 / 30); return w;
  };
  const say = (w, id, by, o = {}) => TG.claim(w, id, by, o.X ?? w.b[id].x, o.Y ?? w.b[id].y, o.px ?? (id === "a" ? 765 : 700), o.py ?? 750, o.d ?? w.left, o.l ?? 200);
  let w = make(100); assert(say(w, "a", "b"), "拿炮的人畫面碰到，沒換手"); assert.equal(w.bombs[0].id, "b");
  const v = w.ev.at(-1); assert(foot([v[3], v[4]], [v[5], v[6]]) < TG.TOUCH, "旁人看到隔空換手");
  w = make(100); assert(say(w, "b", "a", { X: 770, px: 700 }), "沒炮的人畫面碰到，沒換手"); assert.equal(w.bombs[0].id, "b");
  w.b.b.x = 800; TG.step(w, 1 / 30); assert(!say(w, "a", "b", { d: 30, px: 760 }), "換手前的舊畫面又把炮彈回去");
  w = make(90); { const d = w.left; assert(say(w, "a", "b", { d })); assert(!say(w, "b", "a", { d, px: 730 }), "兩支手機同時回報，炮又彈回去"); }
  // 回報換手後兩人才真的碰上，不能又彈回去；分開再碰才算。
  w = make(100); assert(say(w, "a", "b")); w.b.b.x = 760; for (let i = 0; i < 20; i++) TG.step(w, 1 / 30); assert.equal(w.bombs[0].id, "b", "同一次碰觸傳了兩次");
  w.b.b.x = 900; TG.step(w, 1 / 30); w.b.b.x = 760; TG.step(w, 1 / 30); assert.equal(w.bombs[0].id, "a", "分開再碰沒有換手");
  for (const [name, gap, o, id = "a", by = "b", tm] of [
    ["離很遠", 200, {}], ["畫面上沒碰到", 100, { px: 780 }], ["網路快卻差很多", 110, { l: 0 }], ["亂報自己位置", 100, { X: 500, px: 560 }],
    ["壞座標", 100, { px: NaN }], ["碰到沒拿炮的", 100, {}, "b", "c"], ["不存在的人", 100, {}, "a", "__proto__"], ["同隊", 100, {}, "a", "b", [0, 0, 1]]]) {
    w = make(gap, tm); assert(!say(w, id, by, o), name + "也換手"); assert.equal(w.bombs[0].id, "a", name);
  }
  w = make(100); w.b.b.safe = .5; assert(!say(w, "a", "b"), "剛復活的人被傳");
  w = make(100); w.left = 0; assert(!say(w, "a", "b"), "結束了還換手");
}

// 真畫面、真裁判、真延遲。每支手機各自看：碰到有沒有換、換手那一格有沒有碰在一起。
const only = process.argv[2], N = +process.argv[3] || 6;
for (const [rtt, limit, reach] of [[0, .12, 30], [200, .12, 90], [400, .2, 200]]) {
  if (only && +only !== rtt) continue;
  const s = { pass: 0, far: 0, touches: 0, missed: 0, jump: 0, frames: 0 }, seen = { swap: 0, apart: 0, wait: 0 }; let max = 0;
  for (let i = 0; i < N; i++) for (const n of [4, 6]) {
    const r = table({ n, rtt, seed: 300 + i, team: i % 3 === 2, onFrame(c, view) {
      const hot = c.probe.hot, was = c.shown; c.shown = hot;
      // 畫面上鞭炮換到另一個人，而且跟我有關
      if (!hot || !was || hot === was || hot !== c.me && was !== c.me) return;
      const o = hot === c.me ? was : hot; if (view.down[was]) return;
      seen.swap++; if (foot(view.pos[c.me], view.pos[o]) >= TG.TOUCH + 8) seen.apart++;
    } });
    for (const k in s) s[k] += k === "far" ? r.far.length : r[k]; max = Math.max(max, ...r.far);
  }
  console.log(`來回 ${rtt}：碰到 ${s.touches} 沒判 ${s.missed}｜畫面換手 ${seen.swap} 當下沒碰在一起 ${seen.apart}｜收到換手時原本還沒碰到 ${s.far}/${s.pass}，最遠差 ${max.toFixed(0)}｜跳動 ${(s.jump / s.frames * 100).toFixed(2)}%`);
  assert(s.pass > 20 && s.touches > 5, "量太少");
  assert(s.missed <= Math.max(1, s.touches * limit), "畫面碰到卻沒換手 " + rtt);
  assert(seen.apart === 0, "畫面沒碰到就換手 " + rtt);
  assert(max < reach, "裁判容許太遠 " + rtt);
  assert(s.jump / s.frames < .025, "對手一直跳 " + rtt);
}
console.log("鞭炮鬼抓人 2 PASS");
