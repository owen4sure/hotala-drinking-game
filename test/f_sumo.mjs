// 碰杯相撲手感分級：真的畫面、真的裁判規則，量實際畫出來的位置。
// 用法：node test/f_sumo.mjs [bench [另一份 arcade 檔]]
import assert from "node:assert/strict";
import * as R from "./lib/sumo-rig.mjs";
import * as U from "../shared/sumo.js";
import { unlock } from "../js/audio.js";

const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const mean = L => L.reduce((a, b) => a + b, 0) / L.length;

if (process.argv[2] === "bench") {
  // 十人混戰每格 step 的平均毫秒。畫布是空的，只量得到程式本身。兩份檔輪流跑，減少機器忙閒的影響。
  // 特效另用一條亂數、座位固定，兩份檔打的是同一局。探針只有測試用，關掉。
  window.App = 0; Object.defineProperty(globalThis, "crypto", { configurable: true, value: { getRandomValues: a => a.map((_, i) => a[i] = 12345 + i) } });
  let k = 1; const own = () => (k = k * 16807 % 2147483647) / 2147483647, wrap = f => (...a) => { const r = Math.random; Math.random = own; try { return f(...a); } finally { Math.random = r; } };
  const run = (view, s) => {
    R.reseed(s * 7919);
    const list = [], L = R.table(10, m => list.forEach(c => c.recv(m)), range(9, i => "p" + (i + 1))), c = R.phone(L, "p0", 100); list.push(c);
    if (view) Object.assign(c.view, view(c.e));
    for (const f of ["net", "draw", "fire", "push"]) c[f] = wrap(c[f]);
    const step = c.view.step; let ns = 0n, n = 0;
    c.view.step = (...a) => { const t = process.hrtime.bigint(); step(...a); ns += process.hrtime.bigint() - t; n++; };
    R.play(L, list, i => { if (i % 50 === 0) c.push(Math.cos(i), Math.sin(i)); if (i % 50 === 9) c.fire(); });
    return Number(ns) / n / 1e6;
  };
  const files = [["現在", null]];
  if (process.argv[3]) files.unshift(["對照", (await import(new URL(process.argv[3], "file://" + process.cwd() + "/"))).sumo]);
  const out = files.map(() => []);
  for (let s = 0; s < 32; s++) for (let k = 0; k < files.length; k++) { const j = (k + s) % files.length, v = run(files[j][1], (s >> 1) + 1); if (s > 3) out[j].push(v); }
  files.forEach(([t], i) => { const L = out[i].sort((a, b) => a - b); console.log(t, "十人 step 毫秒：平均", mean(L).toFixed(4), "中位", L[L.length >> 1].toFixed(4), "最低", L[0].toFixed(4)); });
  process.exit(0);
}

// 假的喇叭和震動，只數次數
let tones = 0; const buzzes = [];
const node = () => new Proxy(() => {}, { get: (o, k) => k === "getChannelData" ? () => [] : k in o && k !== "length" ? o[k] : k === "length" ? 0 : o[k] = node(), set: (o, k, v) => (o[k] = v, true), apply: () => node() });
window.AudioContext = class { constructor() { this.sampleRate = 8; this.state = "running"; return new Proxy(this, { get: (o, k) => k === "currentTime" ? R.clock / 1000 - 1799999990 : k in o ? o[k] : (...a) => { if (k === "createOscillator") tones++; return node(); } }); } };
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { vibrate: v => { if (v) buzzes.push([R.clock, v]); } } });
document.hidden = false; unlock();

// 一支零延遲的手機。frame 走一格，ev 是這一刻裁判送來的事件。
function stage(n = 4, calm = false, ms = 1000 / 60) {
  R.reseed(4242);
  const L = R.table(n), c = R.phone(L, "p0", 0, { jit: 0 }), w = L.w, F = []; c.fx.calm = calm;
  let probe, use, acc = 0, moves; Object.defineProperty(window, "probe", { configurable: true, get: () => use, set: f => { use = q => { probe = q; f(q); }; } });
  const step = c.view.step, ctx = R.canvas({ translate: (x, y) => moves.push([x, y]) });
  c.view.step = (x, ...a) => { moves = []; step(ctx, ...a); };
  const add = c.fx.add.bind(c.fx); let made = 0; c.fx.add = o => { made++; add(o); };
  const ring = c.fx.ring.bind(c.fx); c.fx.ring = (...a) => { made++; ring(...a); };
  const s = { c, w, F, L, get last() { return F.at(-1); }, frame(ev, len = ms) {
    R.setClock(R.clock + len); acc += len;
    c.net(); for (; acc >= 1000 / 60 - 1e-6; acc -= 1000 / 60) U.step(w, U.DT);
    if (ev) w.ev.push(...ev);
    if (ev || F.length % 2 === 0) c.on.w(JSON.parse(JSON.stringify({ k: "sumo", at: R.clock, ...U.snap(w) })));
    const pre = tones; c.draw(len / 1000);
    const q = { t: R.clock, v: structuredClone(probe.v), p: Object.fromEntries([["p0", probe.me], ...probe.op.map(o => [o[0], o.slice(1)])]), o: [...probe.o], sq: { ...probe.sq }, blink: structuredClone(probe.blink), z: probe.z, made, text: c.fx.t.map(t => t.t), hold: c.e.freeze || 0, tones, pre, moves };
    F.push(q); return q;
  }, run(k, f) { for (let i = 0; i < k; i++) { f?.(i); s.frame(); } },
  // 從第 i 格的姿勢開始，畫面多久沒動。p3 一直在走，停了就看得出來。
  still(i) { let j = i; while (j + 1 < F.length && Math.hypot(F[j + 1].v.p3[0] - F[i].v.p3[0], F[j + 1].v.p3[1] - F[i].v.p3[1]) < 1e-6) j++; return j === i ? 0 : F[j + 1].t - F[i].t; } };
  range(n, i => Object.assign(w.b["p" + i], { x: i === 0 ? 0 : i === 1 ? 180 : -200 + i * 9, y: i < 2 ? 0 : i === 3 ? 190 : -210 + i * 24, vx: 0, vy: 0 }));
  for (let i = 4; i < n; i++) Object.assign(w.b["p" + i], { x: 300 * Math.cos(i), y: 300 * Math.sin(i) });
  s.go = () => { const b = w.b.p3; b.mx = Math.abs(b.x) > 150 ? -Math.sign(b.x) : b.mx || 1; b.my = 0; b.inputAge = 0; for (const id in w.b) w.b[id].slideAge = 0; };
  s.run(40, s.go); return s;
}
const hit = (a, b, v = 800) => ["hit", a, b, 34, 0, v];
const fell = (id, by, x = 330, y = 0) => ["out", id, by, x, y, 300, 0];
const settled = (s, tag) => {
  s.run(75, s.go); const q = s.last;
  assert.deepEqual(q.o, [0, 0], tag + " 畫面沒歸位"); assert.equal(s.c.fx.stop || 0, 0, tag + " 停格沒清"); assert.equal(s.c.fx.p.length, 0, tag + " 粒子沒清");
  for (const id in q.v) { assert.deepEqual(q.v[id], q.p[id], tag + " " + id + " 畫的位置沒回到判定位置"); assert.equal(q.sq[id] || 0, 0, tag + " 縮放沒歸零"); }
};
const say = (...a) => console.log(...a);

// 一、小：出手當格有動作、聲音、送出，不停不震，粒子最多 4 顆
{
  const s = stage(), i = s.F.length, made = s.last.made, snd = tones; s.c.push(1, 0); s.c.fire(); const n = s.c.fx.p.length; s.frame(); s.frame(); const q = s.F[i];
  assert.ok(q.sq.p0 < -.1 && tones > snd, "出手當格沒動作或沒聲音"); assert.ok(s.c.sent.some(m => m.k === "d"), "出手沒送出");
  assert.ok(n > 0 && n <= 4 && q.made - made <= 4, "出手粒子 " + (q.made - made)); s.run(5, s.go);
  assert.equal(s.still(i), 0, "出手不能停格"); assert.ok(s.F.slice(i).every(f => !f.o[0] && !f.o[1]), "出手不能震");
  say("小　出手：停格 0，震動 0，粒子", q.made - made);
}
{
  const s = stage(), i = s.F.length, made = s.last.made, snd = tones; s.frame([hit("p1", "p0", 200)]); s.run(20, s.go);
  assert.equal(s.still(i), 0); assert.ok(s.F.slice(i).every(f => !f.o[0] && !f.o[1])); assert.ok(tones > snd && s.F[i].made - made <= 4 && s.F[i].made > made);
  assert.ok(!s.F[i].blink.p0, "擦到不閃"); say("小　擦到：停格 0，震動 0，粒子", s.F[i].made - made); settled(s, "擦到");
}
// 二、中和大的停格、震動、粒子、閃白、彈開
const shakes = (s, i) => { const L = s.F.slice(i).filter(f => Math.hypot(...f.o) > 0); return { max: Math.max(0, ...L.map(f => Math.hypot(...f.o))), len: L.length ? L.at(-1).t - s.F[i].t : 0 }; };
for (const ms of [1000 / 60, 1000 / 120]) for (const [tag, ev, lo, hi] of [["中　被打中", hit("p1", "p0"), 40, 60], ["中　打中人", hit("p0", "p1"), 40, 60], ["大　被擊倒", fell("p0", "p1"), 100, 140], ["大　擊倒人", fell("p1", "p0"), 100, 140], ["大　自己掉", fell("p0", null), 100, 140]]) {
  const s = stage(4, false, ms), i = s.F.length, made = s.last.made, big = tag[0] === "大";
  if (ev[0] === "hit") Object.assign(s.w.b[tag.includes("被") ? "p0" : "p1"], { vx: tag.includes("被") ? -500 : 200 }); // 不能推太遠，掉下桌就變成大級
  buzzes.length = 0; s.frame([ev]); const vib = buzzes.length; let n = s.F[i].made - made; s.run(Math.round(620 / ms), s.go);
  const len = s.still(i), k = shakes(s, i); if (big) n += 16; // 掉到地上那一下固定 16 顆，另外算
  assert.ok(len >= lo - .01 && len <= hi + .01, tag + " 停格 " + len); assert.ok(k.max > 0 && k.len <= 400, tag + " 震動 " + k.len);
  assert.ok(big ? n >= 20 && n <= 40 : n >= 6 && n <= 12, tag + " 粒子 " + n); assert.equal(vib, 1, tag + " 手機沒震");
  if (big) assert.ok(s.F[i].text.length === 1 && s.F[i].text[0].includes(ev[2] ? "撞下" : "掉下桌"), "沒跳出誰擊倒誰");
  else {
    // 杯身的 translate 減掉腳下的位置，就是彈開的距離
    const id = tag.includes("被") ? "p0" : "p1", T = .49, cy = (390 + 26 + 390 * .28) / 2, off = f => { const X = 422 + f.v[id][0] * f.z, Y = cy + (f.v[id][1] * T + 8) * f.z; return f.moves.map(m => [m[0] - X, m[1] - Y]).filter(m => Math.abs(m[0]) < 20 && Math.abs(m[1]) < .5).sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0]; };
    const L = s.F.slice(i).map(f => [f.t - s.F[i].t, off(f)]).filter(q => q[1]), top = L.reduce((a, b) => Math.hypot(...b[1]) > Math.hypot(...a[1]) ? b : a);
    assert.ok(s.F[i].blink[id], tag + " 沒閃白"); assert.ok(Object.keys(s.F[i].blink).length === 1, "只閃被打的人");
    assert.ok(top[1][0] * (id === "p0" ? -1 : 1) > 4, tag + " 沒往受力方向彈 " + top[1]); assert.ok(L.filter(q => q[0] > 175).every(q => Math.hypot(...q[1]) < .01), tag + " 沒彈回來");
  }
  say(tag, Math.round(1000 / ms) + " 格：停格", len.toFixed(1), "毫秒，震動最大", k.max.toFixed(1), "像素", k.len.toFixed(0), "毫秒內停，粒子", n); settled(s, tag);
}
// 三、隔 30 毫秒兩次只停一次；每 30 毫秒連撞三秒不會一直停、一秒最多閃三次
for (const [tag, one, two, hi] of [["中中", hit("p1", "p0"), hit("p2", "p0"), 60], ["中大", hit("p1", "p0"), fell("p0", "p1"), 140], ["大大", fell("p1", "p0"), fell("p2", "p0"), 140], ["大中", fell("p1", "p0"), hit("p2", "p0"), 140]]) {
  const s = stage(4, false, 10), i = s.F.length; s.frame([one]); s.frame(); s.frame(); s.frame([two]); s.run(50, s.go);
  let total = 0; for (let j = i; j + 1 < s.F.length; j++) if (Math.hypot(s.F[j + 1].v.p3[0] - s.F[j].v.p3[0], s.F[j + 1].v.p3[1] - s.F[j].v.p3[1]) < 1e-6) total += 10;
  assert.ok(total + 10 <= hi && s.still(i) === total + 10, tag + " 隔 30 毫秒停了 " + total); say("隔 30 毫秒", tag, "：總共停", total + 10, "毫秒"); settled(s, tag);
}
{
  const s = stage(4, false, 10), i = s.F.length; for (let k = 0; k < 300; k++) { s.go(); s.frame(k % 3 ? null : [hit("p1", "p0")]); }
  let held = 0; const at = new Set(); for (let j = i; j + 1 < s.F.length; j++) { if (s.F[j + 1].v.p3[0] === s.F[j].v.p3[0]) held += 10; if (s.F[j].blink.p1) at.add(s.F[j].blink.p1.at); }
  assert.ok(at.size > 3, "連撞沒閃");
  assert.ok(held <= 450, "連撞停太久 " + held); assert.ok([...at].every((t, k, L) => !L[k + 3] || L[k + 3] - t >= 1000), "閃太密"); say("連撞三秒：停格合計", held, "毫秒，閃", at.size, "次"); settled(s, "連撞");
}
// 四、停格中按的鍵當下送出，預測和倒數照走
{
  const s = stage(), i = s.F.length; s.frame([fell("p1", "p0")]); s.run(2, s.go);
  const from = s.last, left = s.w.left, sent = s.c.sent.length; s.c.push(0, 1); s.c.fire(); s.frame(); s.frame(); s.frame();
  const m = s.c.sent.slice(sent), q = s.last;
  assert.deepEqual(q.v.p3, s.F[i].v.p3, "這時應該還停著"); assert.notDeepEqual(q.p.p3, s.F[i].p.p3); assert.ok(m.some(m => m.k === "d"), "停格中按衝沒送出"); assert.ok(m.some(m => m.k === "i"), "停格中推桿沒送出");
  assert.ok(Math.abs(m.find(m => m.k === "d").a - Math.PI / 2) < .02, "方向不對"); assert.ok(Math.hypot(q.p.p0[0] - from.p.p0[0], q.p.p0[1] - from.p.p0[1]) > 10, "停格時預測沒有走"); assert.ok(s.w.left < left, "倒數停了");
  s.c.push(0, 0); say("停格中按衝和推桿：送出", m.map(m => m.k).join(" "), "，畫面停著，預測已走", Math.hypot(q.p.p0[0] - from.p.p0[0], q.p.p0[1] - from.p.p0[1]).toFixed(0)); settled(s, "停格中按鍵");
}
// 五、減少動態：不停不震，仍有閃白、粒子、跳字
for (const ev of [hit("p1", "p0"), fell("p0", "p1")]) {
  const s = stage(4, true), i = s.F.length, made = s.last.made; s.frame([ev]); s.run(30, s.go);
  assert.equal(s.still(i), 0, "減少動態還停格"); assert.ok(s.F.slice(i).every(f => !f.o[0] && !f.o[1]), "減少動態還震"); assert.ok(s.F[i].made > made);
  assert.ok(ev[0] === "hit" ? s.F[i].blink.p0 || s.F[i].blink.p1 : s.F[i].text.length, "減少動態看不出打中"); settled(s, "減少動態");
}
say("減少動態：停格 0，震動 0，仍有閃白、粒子、跳字");
// 六、十人混戰，別人的事件不停不震我的畫面，手機也不震
{
  const s = stage(10), i = s.F.length; s.run(20, s.go); buzzes.length = 0;
  for (let k = 0; k < 90; k++) { s.go(); s.frame(k % 6 ? null : [["hit", "p" + (4 + k % 5), "p9", 250, -200, 800], // 離我夠遠，不然會真的撞到我
 fell("p" + (4 + k % 5), "p9")]); }
  const L = s.F.slice(i + 20); assert.ok(L.every(f => !f.o[0] && !f.o[1]), "別人的事件震了我"); assert.equal(buzzes.length, 0, "別人的事件震了手機");
  assert.ok(L.every((f, j) => !j || Math.hypot(f.v.p3[0] - L[j - 1].v.p3[0], f.v.p3[1] - L[j - 1].v.p3[1]) > 1e-6), "別人的事件停了我"); say("十人混戰別人 30 次事件：停格 0，震動 0");
}
// 七、整局對照：有停格和沒停格，送出的操作和預測位置要一模一樣
{
  // 座位順序用系統亂數抽，這裡固定住才能重跑
  Object.defineProperty(globalThis, "crypto", { configurable: true, value: { getRandomValues: a => a.map((_, i) => a[i] = 12345 + i) } });
  document.hidden = true; // 音效也抽亂數，關掉
  const play = (calm, view, seed = 99, rtt = 100) => {
    R.reseed(seed); const t0 = R.clock, list = [], L = R.table(10, m => list.forEach(c => c.recv(m)), range(9, i => "p" + (i + 1))), c = R.phone(L, "p0", rtt, { jit: 0 }); list.push(c); if (view) Object.assign(c.view, view(c.e)); c.fx.calm = calm;
    // 特效的亂數不能動到電腦對手的亂數
    let k = 1; const own = () => (k = k * 16807 % 2147483647) / 2147483647, wrap = f => (...a) => { const r = Math.random; Math.random = own; try { return f(...a); } finally { Math.random = r; } };
    for (const f of ["net", "draw", "fire", "push"]) c[f] = wrap(c[f]); const P = [], sent = []; c.onSend = m => sent.push([Math.round(R.clock - t0), m]); let stops = 0;
    R.play(L, list, i => { P.push(c.shown && Object.entries(c.shown.p).sort((a, b) => a[0] < b[0] ? -1 : 1)); if (c.e.freeze) stops++; if (i % 50 === 0) c.push(Math.cos(i), Math.sin(i)); if (i % 50 === 9) c.fire(); });
    const felt = c.felt.map(t => Math.round(t - t0)); R.setClock(t0 + 1e6 * Math.ceil((R.clock - t0) / 1e6)); return { P, sent, stops, felt };
  };
  const base = R.clock, a = play(false); R.setClock(base); const twin = play(false); R.setClock(base); const b = play(true);
  const same = (u, v) => JSON.stringify(u) === JSON.stringify(v), first = (u, v) => u.findIndex((q, i) => !same(q, v[i]));
  assert.ok(same(a.P, twin.P), "同樣設定跑兩次就不同，測試不能用；第 " + first(a.P, twin.P) + " 格");
  assert.ok(a.stops > 0 && !b.stops && a.sent.length > 20); assert.ok(same(a.P, b.P), "停格改到預測位置，第 " + first(a.P, b.P) + " 格"); assert.ok(same(a.sent, b.sent), "停格改到送出");
  say("十人整局：停格", a.stops, "次，送出", a.sent.length, "筆和", a.P.length, "格預測位置，與不停格時完全相同");
  // 另給一份舊檔就跟舊畫面比：node test/f_sumo.mjs against js/舊檔.js
  if (process.argv[2] === "against") {
    const { sumo } = await import(new URL(process.argv[3], "file://" + process.cwd() + "/")); let felt = 0, games = 0;
    for (const rtt of [0, 200, 400]) for (let seed = 1; seed <= 4; seed++) {
      R.setClock(base); const o = play(false, sumo, seed, rtt); R.setClock(base); const q = play(false, null, seed, rtt);
      assert.ok(same(q.P, o.P) && same(q.sent, o.sent), "和舊畫面不同，第 " + first(q.P, o.P) + " 格"); assert.ok(same(q.felt, o.felt), "手感時刻和舊畫面不同"); felt += q.felt.length; games++;
    }
    say("和舊畫面比", games, "局：送出、預測位置、" + felt, "次手感時刻完全相同");
  }
}
say("碰杯相撲手感 PASS"); process.exit(0);
