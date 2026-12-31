// 酒桶坦克的打擊回饋。真的裁判加真的畫面類別，時間是假的，畫布只記錄畫了什麼。
// node test/f_tank.mjs        三級回饋
// node test/f_tank.mjs bench  只量十人混戰每格毫秒
import assert from "node:assert/strict";
import * as G from "../shared/tank.js";
import { Live } from "../shared/live.js";

let clock = 1000, calm = false, draws = [], ovals = [], texts = [];
Object.defineProperty(globalThis, "performance", { value: { now: () => clock } });
const noop = () => {};
function canvas(record) {
  const c = { width: 844, height: 390 }, stack = [];
  const own = {
    canvas: c, globalAlpha: 1, measureText: t => ({ width: [...t].length * 15 }),
    fillText: t => { c.text = t; },
    drawImage: record ? (img, x, y, w, h) => {
      draws.push([img.W, img.H, x + w / 2, y + h / 2]);
      if (img.text) texts.push(img.text);
    } : noop,
    ellipse: record ? (x, y, a) => { ovals.push([x, y, a]); } : noop,
  };
  const ctx = new Proxy(own, { get: (o, k) => o[k] ?? (() => ctx) });
  c.getContext = () => ctx;
  return c;
}
Object.assign(globalThis, {
  window: globalThis, document: { hidden: true, createElement: () => canvas() },
  addEventListener: noop, removeEventListener: noop, localStorage: { getItem: () => "1" },
  matchMedia: () => ({ matches: calm }), devicePixelRatio: 1, Path2D: class { constructor() { return canvas().getContext(); } },
});
const { tank } = await import(process.argv[3] || "../js/tankview.js"), { rng, FX, Feedback } = await import("../js/fx.js");

// 和 arcade.js 的 loop 同一套算法：停格只縮短特效的 dt，raw 照常。
function rig(n, { me = "p0", quiet = false, team = false, grid = false, ms = 1000 / 60 } = {}) {
  calm = quiet; clock = 1000;
  const w = G.newTank(Array.from({ length: n }, (_, i) => ({ id: "p" + i, tm: i % 2 })), { rnd: rng(7), map: 0, team });
  if (!grid) { w.grid.fill(0); w.layout = w.grid.join(""); w.nextDrop = 1e9; }
  const live = new Live({ S: { g: { r: 1 } } }, noop, noop); live.w = w; live.kind = "tank";
  const on = {}, sent = [], ctx = canvas(true).getContext(), fx = new FX(noop), W = 844, H = 390;
  const g = { ph: "play", r: 1 }; if (team) g.A = w.all.filter(b => !b.tm).map(b => b.id);
  const e = { me, g, W, H, fx, live: () => true, on: (k, f) => on[k] = f, see: !w.b[me], raw: 0,
    feel: new Feedback(noop, quiet), c: { S: {}, raw: id => id }, el: { getBoundingClientRect: () => ({ left: 0, top: 0 }) },
    sess: { on: (k, f) => on[k] = f, live: m => { sent.push({ ...m, at: clock }); live.msg(me, m); }, now: () => clock } };
  const view = tank(e); let half = 0;
  return { w, on, sent, fx, view, e, ms,
    touch: (type, id, x, y) => on[type]({ type, pointerId: id, pointerType: "touch", clientX: x, clientY: y, preventDefault: noop }),
    frame(judge = true, before) {
      clock += ms; half += ms;
      if (judge && half > 33) { G.step(w, half / 1000); half = 0; before?.(); on.w({ k: "tank", at: clock, ...G.snap(w) }); }
      draws = []; ovals = []; texts = [];
      const raw = ms / 1000; let dt = Math.min(.05, raw); e.raw = raw;
      if (fx.stop > 0) { const pause = Math.min(dt, fx.stop); fx.stop -= pause; dt -= pause * .92; }
      fx.step(dt); e.feel.step(raw); view.step(ctx, dt, W, H);
      if (e.freeze) { fx.stop = Math.max(fx.stop || 0, e.freeze / 1000); e.freeze = 0; }
    } };
}

function bench() {
  const each = [];
  for (let rep = 0; rep < 7; rep++) {
    const r = rig(10, { grid: true }); let spent = 0n, frames = 0;
    for (let i = 0; i < 3000 && !r.w.end; i++) {
      if (i % 2 === 0) for (const b of r.w.all) G.bot(r.w, b.id, 1 / 30, .9);
      const step = r.view.step, t0 = process.hrtime.bigint();
      r.view.step = (...a) => { const t = process.hrtime.bigint(); step(...a); spent += process.hrtime.bigint() - t; frames++; };
      r.frame(); r.view.step = step;
    }
    r.view.end(); each.push(Number(spent) / 1e6 / frames);
  }
  each.shift(); each.sort((a, b) => a - b); // 第一輪在暖機
  console.log("十人混戰 step 平均毫秒，六輪中位", each[3].toFixed(4), "範圍", each[0].toFixed(4), each[5].toFixed(4));
}
if (process.argv[2] === "bench") { bench(); process.exit(); }

// 空地上我在左、對手在右，旁邊有台車一直開，用來看畫面有沒有停住。
function scene(opt = {}, setup) {
  const r = rig(opt.n || 4, opt), { p0, p1, p2 } = r.w.b;
  r.w.all.forEach((b, i) => Object.assign(b, { x: 60 + 80 * i, y: 820, safe: 0 }));
  Object.assign(p0, { x: 200, y: 400 }); Object.assign(p1, { x: 500, y: 400 });
  Object.assign(p2, { x: 60, y: 480, mx: 1 });
  // 先讓播放緩衝穩定，再佈置場景。
  for (let i = 0; i < 400 / r.ms; i++) r.frame();
  r.w.ev.length = 0; setup?.(r.w.b, r.w);
  return r;
}
const rings = () => draws.filter(d => d[0] === 76 && d[1] === 80);
const near = y => rings().filter(d => Math.abs(d[3] - y) < 25).sort((a, b) => a[2] - b[2]);
const whites = () => ovals.filter(o => o[2] === 27).length;
// 往右拖曳開火。點射會去鎖最近的路過車。
const tap = r => { r.touch("pointerdown", 2, 700, 306); r.touch("pointermove", 2, 760, 306); r.touch("pointerup", 2, 760, 306); };
// 走到命中那一格，回傳那一格新增的粒子數。
function until(r, test, limit = 200) {
  for (let i = 0; i < limit; i++) { const old = new Set(r.fx.p); r.frame(); if (test()) return r.fx.p.filter(p => !old.has(p)).length; }
  assert.fail("沒有等到命中");
}
// 從命中那一格起，路過的車在畫面上停了多久。
function frozen(r, each) {
  const x = near(480)[0][2], from = clock;
  for (let i = 0; i < 60; i++) { r.frame(); each?.(i, clock - from); if (Math.abs(near(480)[0][2] - x) > .5) return clock - from; }
  assert.fail("畫面沒有恢復");
}
const bothWays = (level, enemy) => (b, w) => {
  if (level === "mid") (enemy ? b.p0 : b.p1).shield = 1;
  if (enemy) G.fire(w, "p1", Math.PI);
};

// 小：出手當格就有動作、不停不震。
{
  const r = scene(), before = r.fx.p.length; tap(r);
  assert.equal(r.sent.filter(m => m.k === "f").length, 1);
  assert(r.fx.p.length > before && r.fx.p.length - before <= 4, "出手粒子");
  assert.equal(r.fx.stop, 0); r.frame(); assert.equal(r.fx.sh, 0, "出手不震");
  assert(ovals.some(o => o[2] > 8 && o[2] < 13 && Math.abs(o[0]) > 30), "當格有砲口火光");
  assert(frozen(r) < r.ms + .01, "出手不停格");
  // 撿護盾和撞箱。
  for (const kind of ["item", "box"]) {
    const q = scene({}, (b, w) => {
      if (kind === "item") w.items.push({ p: 0, k: 3, x: 200, y: 400, born: -1 });
      else { w.grid[w.cell(360, 400)] = 2; w.layout = w.grid.join(""); }
    });
    if (kind === "box") { q.touch("pointerdown", 2, 700, 306); q.touch("pointermove", 2, 760, 306); q.touch("pointerup", 2, 760, 306); }
    let most = 0;
    for (let i = 0; i < 50; i++) {
      const old = new Set(q.fx.p); q.frame(); most = Math.max(most, q.fx.p.filter(p => !old.has(p)).length);
      assert(!q.fx.stop && !q.fx.sh, kind);
    }
    if (kind === "item") assert.equal(q.w.b.p0.it, 1); else assert.equal(q.w.b.p0.boxes, 1);
    assert(most <= 4, kind + " 粒子 " + most);
  }
}

// 中與大：我打人、人打我。
for (const level of ["mid", "big"]) for (const enemy of [false, true]) for (const ms of [1000 / 60, 1000 / 120]) {
  const r = scene({ ms }, bothWays(level, enemy)); if (!enemy) tap(r);
  const made = until(r, () => r.fx.stop > 0), [lo, hi, few, many] = level === "mid" ? [40, 60, 6, 12] : [100, 140, 20, 40];
  const stop = r.fx.stop * 1000, x0 = 0; assert(stop >= lo && stop <= hi, level + " 停格 " + stop);
  assert(made >= few && made <= many + 1, level + " 粒子 " + made);
  assert.equal(whites(), 1, "命中當格閃白");
  if (level === "big") assert(texts.some(t => t.includes("打爆") && t.includes("你") && t.includes("p1")), "誰擊倒誰");
  const at = clock, home = enemy ? 200 : 500, peak = r.fx.sh; let white = 0, shake = 0, away = 0;
  const shown = frozen(r, () => { if (whites()) white = clock - at; if (r.fx.sh) shake = clock - at; });
  assert(shown >= lo && shown <= hi, level + " 畫面停 " + shown);
  for (let i = 0; i < 700 / ms; i++) {
    r.frame(); if (whites()) white = clock - at; if (r.fx.sh) shake = clock - at;
    if (clock - at < 450) for (const d of near(400)) if (Math.abs(d[2] - home) < 25) away = Math.max(away, (d[2] - home) * (enemy ? -1 : 1));
  }
  assert(white + ms <= 100.1, "閃白 " + white); assert(shake < 400, "震動 " + shake); assert(away > 8 && away < 16, "彈開 " + away);
  console.log(level === "mid" ? "中" : "大", enemy ? "被打" : "打人", Math.round(1000 / ms) + "Hz", { 設定停格: +stop.toFixed(1), 畫面停住: +shown.toFixed(1), 粒子: made, 震幅: peak, 震動結束: +shake.toFixed(0), 閃白: +(white + ms).toFixed(0), 彈開: +away.toFixed(1) });
  // 全部歸零，車回到裁判的位置。
  for (let i = 0; i < 600 / ms; i++) r.frame();
  assert.equal(r.fx.stop, 0); assert.equal(r.fx.sh, 0); assert.equal(r.fx.p.length, 0); assert.equal(whites(), 0);
  assert.deepEqual(r.fx.off(), [0, 0]);
  if (level === "mid") for (const id of ["p0", "p1"]) assert(near(400).some(d => Math.abs(d[2] - r.w.b[id].x) < .01), id + " 回原位");
}

// 隔三十毫秒兩次。同級不加長；中接大補到大的長度，不是兩段相加。
for (const [first, second, lo, hi] of [["mid", "mid", 40, 60], ["big", "big", 100, 140], ["mid", "big", 100, 140]]) {
  const r = scene({ n: 6 }, (b, w) => {
    b.p0.shield = first === "mid" ? 1 : 0; b.p1.shield = first === "mid" ? 1 : 0;
    Object.assign(b.p3, { x: 320, y: 280 }); b.p3.shield = second === "mid" ? 1 : 0;
    // 我的兩發分別打中 p1 和 p3，第二發晚 30 毫秒左右到。
    for (const [o, x, y] of [[b.p1, 500 - 36 - 60, 400], [b.p3, 320 - 36 - 60 - 12, 280]]) {
      const s = G.marble(x, y, 0, 0); Object.assign(s, { o: "p0", i: w.seq++ }); w.shots.push(s); w.ev.push(["s", s.i, "p0", x, y, 0, 0, 0, 0, 0]);
    }
  });
  let hits = []; const count = () => { const n = r.w.all.reduce((v, b) => v + b.d, 0) + ["p1", "p3"].filter(id => !r.w.b[id].shield).length; return n; };
  let seen = 0, last = 0, start = 0, stops = 0, was = false;
  const old = r.fx.burst.bind(r.fx); r.fx.burst = (x, y, n, o) => { if (o.k === "tri" || o.k === "smoke") hits.push(clock); old(x, y, n, o); };
  for (let i = 0; i < 60; i++) {
    const x = near(480)[0][2]; r.frame(); const still = Math.abs(near(480)[0][2] - x) < .5;
    if (still && !was) { stops++; start ||= clock - r.ms; } if (!still && was) last = clock; was = still;
  }
  assert.equal(hits.length, 2, "兩次都要演出來"); const gap = hits[1] - hits[0];
  assert(gap > 15 && gap < 45, "間隔 " + gap); assert.equal(stops, 1, "只停一次");
  assert(last - start >= lo && last - start <= hi, first + second + " " + (last - start));
  console.log("隔", gap.toFixed(0), "毫秒", first, second, "總共停", (last - start).toFixed(1));
}

// 停格中推桿、開火、倒數都照走。
{
  const r = scene({}, (b, w) => { bothWays("mid", true)(b, w); });
  until(r, () => r.fx.stop > 0); const at = clock; r.sent.length = 0;
  r.touch("pointerdown", 1, 90, 300); r.touch("pointermove", 1, 90, 340); tap(r);
  assert.deepEqual(r.sent.filter(m => m.k === "f").map(m => m.at), [at], "開火當下送出");
  r.frame(); assert(r.fx.stop > 0, "還在停格");
  assert(r.sent.some(m => m.k === "i" && m.y === 1 && m.at === clock), "推桿下一格送出");
  r.frame(); r.frame(); assert(r.w.b.p0.y > 400 && r.w.shots.length === 1, "裁判收到");
}
// 同一套操作，有特效和減少動態的送出內容與裁判結果要一模一樣。
{
  const play = quiet => {
    const r = scene({ quiet, n: 6 }, b => { b.p1.shield = 1; }), log = [];
    for (let i = 0; i < 400; i++) {
      if (i === 5) r.touch("pointerdown", 1, 90, 300);
      if (i > 5 && i % 9 === 0) r.touch("pointermove", 1, 90 + 40 * Math.cos(i), 300 + 40 * Math.sin(i));
      if (i % 40 === 20) { r.touch("pointerdown", 2, 700, 306); r.touch("pointermove", 2, 760, 306); r.touch("pointerup", 2, 760, 306); }
      if (i % 50 === 0) { r.w.b.p1.cd = 0; G.fire(r.w, "p1", Math.atan2(r.w.b.p0.y - r.w.b.p1.y, r.w.b.p0.x - r.w.b.p1.x)); }
      r.frame(); log.push([r.w.b.p0.x, r.w.b.p0.y, r.e.feel.seconds]); // 倒數也逐格比
    }
    return { log, sent: r.sent, sc: r.w.sc, d: r.w.b.p0.d };
  };
  const a = play(false), b = play(true);
  assert(a.d > 0 && a.sent.length > 40); assert(JSON.stringify(a) === JSON.stringify(b), "回饋不能影響操作和判定");
  console.log("有無特效，送出", a.sent.length, "筆與裁判位置完全相同，被打爆", a.d, "次");
}

// 減少動態：不停、不震、不彈，仍有閃白和粒子。
for (const level of ["mid", "big"]) for (const enemy of [false, true]) {
  const r = scene({ quiet: true }, bothWays(level, enemy)); if (!enemy) tap(r);
  let lit = 0, made = 0;
  for (let i = 0; i < 90; i++) {
    const x = near(480)[0]?.[2], old = new Set(r.fx.p); r.frame();
    lit += whites(); if (whites()) made = Math.max(made, r.fx.p.filter(p => !old.has(p)).length);
    const y = near(480)[0]?.[2]; // 回場後鏡頭移走，路過車可能不在畫面裡
    assert(!r.fx.stop && !r.fx.sh); if (whites() || x && y) assert(Math.abs(y - x) > .5, "減少動態不停格");
  }
  assert(lit > 0 && made > 0, "減少動態看得出打中");
}

// 別人互打，我的畫面不停不震。
for (const n of [4, 10]) {
  const r = scene({ n }, (b, w) => { Object.assign(b.p3, { x: 320, y: 400 }); G.fire(w, "p3", 0); });
  for (let i = 0; i < 60; i++) { r.frame(); assert(!r.fx.stop && !r.fx.sh); }
  assert.equal(r.w.b.p1.d, 1);
}
// 十人混戰整局：大圈一秒最多三個，停格只在我有份時出現，總停格時間不能壓過畫面。
for (const me of ["p0", "tv"]) {
  let mine = -1e9, wrong = 0, most = 0, big = [], held = 0, frames = 0, starts = [], was = 0, shots = 0;
  const r = rig(10, { me, grid: true }), ring = r.fx.ring.bind(r.fx);
  r.fx.ring = (x, y, s, ...a) => { if (s >= 80) { big.push(clock); big = big.filter(t => clock - t < 1000); most = Math.max(most, big.length); } ring(x, y, s, ...a); };
  while (!r.w.end) {
    for (const b of r.w.all) G.bot(r.w, b.id, 1 / 60, .9);
    r.frame(true, () => { for (const v of r.w.ev) if (v[0] === "hit" && (v[1] === me || v[2] === me)) { mine = clock; shots++; } });
    if ((r.fx.stop || r.fx.sh) && clock - mine > 1100) wrong++;
    if (r.fx.stop > was) starts.push(clock); was = r.fx.stop; held += r.fx.stop > 0; frames++;
  }
  assert.equal(wrong, 0); assert(most > 0 && most <= 3, "大圈 " + most); assert(held / frames < .1);
  if (me === "tv") assert.equal(held, 0); else assert(shots > 0 && starts.length > 0);
  console.log("十人整局", me, { 我有份: shots, 停格次數: starts.length, 停格佔比: (100 * held / frames).toFixed(1) + "%", 一秒最多大圈: most });
}
bench();
console.log("酒桶坦克三級回饋 PASS");
