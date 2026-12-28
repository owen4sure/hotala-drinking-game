import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
import { onPlate, newOrder, orderStep, pickDish, newTray, trayTick, savePlay } from "../shared/mini.js";
import { BEATS, newTug, doubleBeat, hit } from "../shared/tug.js";

const keys = ["run", "stack", "roach", "catch", "tray", "order"];
for (const key of [...keys, "tank", "tug"]) {
  const t = new Table(freshState("room"));
  for (let i = 0; i < 10; i++) t.addPlayer("p" + i, "客" + i, [0, 0], false);
  t.S.host = "p0";
  t.act("p1", "lob", key);
  assert.notEqual(t.S.lob, key);
  t.act("p0", "lob", key);
  t.act("p0", "start");
  const rounds = new Set();
  for (let j = 0; j < 3; j++) {
    const g = t.S.g;
    assert.equal(g.ph, "count");
    rounds.add(key === "tank" ? g.map : key === "tug" ? g.boost : g.seed % 3);
    if (keys.includes(key)) {
      GAMES[key].tick(t, g);
      const [a, score, delay] = GAMES[key].bot(t, g, "p2");
      assert.equal(a, "score");
      assert(Number.isInteger(score) && score >= 0 && delay > 0);
      for (const id of t.ids) t.act(id, "score", 1, g.r);
      assert.deepEqual(g.lose, []);
    } else { GAMES[key].tick(t, g); t.end({ lose: [] }); }
    for (const id of t.ids.slice(1)) t.act(id, "next", null, g.r);
    assert.equal(t.S.g.ph, "end");
    t.act("p0", "next", null, g.r);
  }
  assert.equal(rounds.size, 3, key);
}
assert(onPlate(0, -4, 68, 0));
assert(!onPlate(0, -10, 68, 0));
assert(!onPlate(67, 0, 68, 0));
assert(!onPlate(55, 0, 68, .3));
assert(onPlate(55, 17, 68, .3));
const pass = savePlay();
assert(!pass.spend() && !pass.earn(false));
assert(pass.earn(true) && pass.ready() && !pass.earn(true));
assert(pass.spend() && !pass.ready() && !pass.spend() && !pass.earn(true));

const o = newOrder(42);
const answer = () => { while (o.ph !== "answer") { assert.notEqual(o.ph, "end"); orderStep(o, o.left); } };
const wrong = () => pickDish(o, (o.answer[o.at] + 1) % 6);
const clear = () => { answer(); while (o.ph === "answer") pickDish(o, o.answer[o.at]); };
answer(); wrong(); clear();
assert.equal(o.lives, 1, "失誤當輪不能補命");
clear(); assert.equal(o.lives, 2);
answer(); wrong(); clear(); clear(); assert.equal(o.lives, 1, "不能連補");

const w = newTray(42);
trayTick(w, 0, 0); assert.equal(w.sum, 1);
w.lost = 1; w.c[0].x = .31; trayTick(w, 0, 0); assert.equal(w.sum, 2);
w.c[0].x = .29; trayTick(w, 0, 0); assert.equal(w.sum, 4);
for (const boost of [undefined, 0, 1, 2]) {
  const a = newTug(["甲"], ["乙"], boost);
  let n = 0;
  BEATS.forEach((time, i) => {
    a.t = time;
    assert(hit(a, "甲", i, 2));
    if (doubleBeat(boost, i)) n++;
    assert(Math.abs(a.pos + (doubleBeat(boost, i) ? 23.52 : 13.02)) < 1e-8);
    assert(hit(a, "乙", i, 2)); assert(Math.abs(a.pos) < 1e-8);
  });
  assert.equal(n, boost === undefined ? 0 : 3);
}
console.log("十人三局、補救、補命、盤心與雙倍拍 PASS");

// 跑實際操作與逐格邏輯，只替換繪圖、時間與輸入裝置。
import vm from "node:vm";
import { tagLayout } from "../js/fx.js";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../js/arcade.js", import.meta.url), "utf8");
const part = src.slice(src.indexOf("function run(e)"), src.indexOf("// ═════ 拔河"));
function play(key, sequence = []) {
  const noop = () => {}, log = [], events = {}, sprites = [];
  const ctx = new Proxy({}, { get: () => noop });
  const fx = new Proxy({ off: () => [0, 0], pop: m => log.push(m) }, { get: (o, k) => o[k] || noop });
  const f = vm.runInNewContext(part + "\n" + key, {
    tagLayout, rival: () => noop, rng: () => () => sequence.length ? sequence.shift() : .5, savePlay, onPlate, performance: { now: () => 0 },
    addEventListener: noop, removeEventListener: noop, sfx: noop, buzz: noop, rr: noop, ell: noop,
    rg: noop, lg: noop, shopWall: noop, shopBar: noop, sky: noop, kitchen: noop, kitchenTop: noop, board: noop,
    out: noop, txt: noop, head: noop, over: noop, INK: "", BODY: "", TAU: Math.PI * 2,
    clamp: (v, a, b) => Math.max(a, Math.min(v, b)), lerp: (a, b, t) => a + (b - a) * t,
    sprite: (name, W, H) => ({ name, W, H }), put: (x, s, a, b) => sprites.push([s.name, a, b])
  });
  const game = f({ fx, g: {}, seed: 3, W: 375, H: 553, c: { S: { players: [] }, sess: {}, ids: [], raw: i => i, act: noop },
    sess: {}, live: () => true, who: noop, face: noop, moment: noop, finish: n => log.push("end" + n), feel: ctx,
    el: { getBoundingClientRect: () => ({ left: 0, top: 0 }) }, on: (k, h) => events[k] = h });
  return { log, sprites, score: game.score,
    frames(n) { for (let i = 0; i < n; i++) { sprites.length = 0; game.step(ctx, 1 / 60, 375, 553); } },
    tap(clientX, clientY) { events.pointerdown({ clientX, clientY, preventDefault: noop }); } };
}
const run = play("run");
run.frames(80); run.tap(); run.frames(46);
assert(run.log.includes("存到第三跳"));
run.tap(); run.tap(); run.tap(); run.tap();
assert.equal(run.log.filter(m => m === "第三跳！").length, 1);
const stack = play("stack", [.5, .5, 0, 0]);
stack.frames(65); stack.tap(); stack.tap(); stack.tap(); stack.tap();
assert.equal(stack.score(), 2);
assert(stack.log.includes("救回來，再放！") && stack.log.includes("end2"));
const roach = play("roach", [.2]);
roach.frames(45);
const gold = roach.sprites.find(s => s[0] === "bugtrue");
roach.tap(gold[1], gold[2]); roach.tap(0, 0); roach.tap(0, 0);
assert.equal(roach.score(), 3);
assert.equal(roach.log.filter(m => m === "保住連擊").length, 1);
const beans = play("catchG", [.25, .5, .5, .5, .5, .5, .5, .1]);
beans.frames(165);
assert(beans.log.includes("蝦幫你擋辣") && beans.score() >= 5);
console.log("單跳、完美、金蟑螂及擋辣逐格 PASS");
