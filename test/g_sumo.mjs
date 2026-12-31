// 碰杯相撲：真的畫面、裁判和雙向延遲。用法：node test/g_sumo.mjs [walk|2|4|10|judge]，不帶參數全跑
import assert from "node:assert/strict";
import * as R from "./lib/sumo-rig.mjs";
import * as U from "../shared/sumo.js";
const at = (a, q) => a.length ? +a.sort((x, y) => x - y)[Math.floor((a.length - 1) * q)].toFixed(1) : 0;
const part = process.argv[2], on = k => !part || part === k;
const bad = [], check = (ok, t) => { if (!ok) { bad.push(t); console.log("不對：" + t); } };

// 一、走位：右推、左拉、放手。量當格反應、倒退和停格。
if (on("walk")) for (const rtt of [0, 200, 400]) {
  let back = 0, stall = 0, frames = 0, late = 0;
  for (let s = 1; s <= 4; s++) {
    R.reseed(s * 7919);
    const list = [], L = R.table(4, m => list.forEach(c => c.recv(m))), c = R.phone(L, "p0", rtt); list.push(c);
    let prev;
    R.play(L, list, i => {
      const w = L.w, b = w.b.p0, f = i % 200, now = c.shown;
      // 其他三杯站遠，不讓碰撞混進來
      [[-250, -150], [250, -150], [0, -260]].forEach(([x, y], k) => Object.assign(w.b["p" + (k + 1)], { x, y, vx: 0, vy: 0, mx: 0, my: 0, slideAge: 0 }));
      if (i < 200 || f < 100) { if (f === 0) Object.assign(b, { x: 0, y: 0, vx: 0, vy: 0, mx: 0, my: 0, walking: false, down: 0 }); b.slideAge = 0; prev = now; return; }
      const dir = f <= 150 ? 1 : -1, dx = now.me[0] - prev.me[0], u = 154 / 60;
      if (f === 101 || f === 151) late += dx * dir < u * .3;
      if (f > 101 && f !== 151) { frames++; if (dx * dir < -.001) back++; else if (dx * dir < u * .2) stall++; }
      if (f === 100) c.push(1, 0);
      if (f === 150) c.push(-1, 0);
      if (f === 199) c.push(0, 0);
      prev = now;
    }, 1600);
  }
  console.log(`走位 ${rtt} 毫秒：按下沒有當格動 ${late}，倒退 ${back}，停格 ${stall}，共 ${frames} 格`);
  check(!late, `${rtt} 毫秒按下當格沒動 ${late}`);
  check(back + stall <= frames * .04, `${rtt} 毫秒走位倒退或停格 ${back + stall}/${frames}`);
}

// 二、碰撞：畫面碰到到有手感的時間、判中前畫面有沒有碰到、舊接點閃位、落桌前有沒有越過桌邊。
const sizes = [2, 4, 10].filter(n => on(String(n)));
for (const n of sizes) for (const rtt of [0, 200, 400]) {
  let hits = 0, never = 0, touch = 0, miss = 0, flash = 0, outs = 0, early = 0, wait = [], fake = 0, soon = 0;
  for (let s = 1; s <= (n === 10 ? 2 : 4); s++) {
    R.reseed(s * 104729 + n);
    const bots = Array.from({ length: n - 1 }, (_, i) => "p" + (i + 1)), list = [];
    const L = R.table(n, m => list.forEach(c => c.recv(m)), bots), c = R.phone(L, "p0", rtt); list.push(c);
    const H = [], T = [], last = {}, same = (h, id) => h[1] === "p0" && h[2] === id || h[2] === "p0" && h[1] === id; let cool = 60;
    R.play(L, list, i => {
      const q = c.shown, w = L.w, v = H.at(-1); if (!q || !w) return; H.push(q);
      // 對手跳出去一格又跳回來
      const u = H.at(-3); if (u && v) for (const id in q.p) { const a = u.p[id], b = v.p[id], d = q.p[id]; if (id !== "p0" && a && b && d && Math.hypot(b[0] - a[0], b[1] - a[1]) > 45 && Math.hypot(d[0] - b[0], d[1] - b[1]) > 45 && Math.hypot(d[0] - a[0], d[1] - a[1]) < 40) flash++; }
      if (q.down) return;
      const foes = Object.entries(q.p).filter(([id]) => id !== "p0").map(([id, p]) => [id, p, Math.hypot(p[0] - q.me[0], p[1] - q.me[1])]).sort((a, b) => a[2] - b[2]);
      const t = foes[0], r = Math.hypot(...q.me), E = U.tableR(n, w.left);
      if (i % 6 === 0) { const home = r > E * .75 || !t; c.push(home ? -q.me[0] : t[1][0] - q.me[0], home ? -q.me[1] : t[1][1] - q.me[1]); if (--cool <= 0 || cool % 8 === 0 && t && t[2] < 190 && r < E * .75) c.fire(); }
      if (v) for (const [id, p, d] of foes) { const o = v.p[id]; if (!o || c.last.b.some(q => (q[0] === id || q[0] === "p0") && (q[6] || q[5])) || d > 2 * U.R + 1 || last[id] > R.clock - 400) continue; if ((Math.hypot(o[0] - v.me[0], o[1] - v.me[1]) - d) * 60 > 200) { last[id] = R.clock; if (!c.hits.some(([k, h]) => k >= q.t - 1 && same(h, id))) T.push([R.clock, id]); } }
    });
    const seen = (t, pad) => H.filter(q => q.t <= t && q.t > t - rtt - pad && !q.down);
    for (const [, h, , sh] of c.hits) {
      if (!sh || h[1] !== "p0" && h[2] !== "p0") continue;
      const id = h[1] === "p0" ? h[2] : h[1], g = seen(sh.t, 300).filter(q => q.p[id]).map(q => Math.hypot(q.p[id][0] - q.me[0], q.p[id][1] - q.me[1]) - 2 * U.R);
      if (g.length) { hits++; if (Math.min(...g) > 25) never++; }
    }
    for (const [t, id] of T) { touch++; if (!c.hits.some(([k, h]) => same(h, id) && k > t - 300 && k < t + rtt + 500)) miss++; const f = c.felt.find(k => k >= t - 60); wait.push(f ? Math.max(0, f - t) : 1000); }
    for (const [, o, m, sh] of c.outs) { if (o[1] !== "p0" || !sh || sh.down) continue; const g = seen(sh.t, 300); outs++; if (U.tableR(n, m.l) - Math.max(...g.map(q => Math.hypot(...q.me))) > 34) early++; }
  }
  const p90 = at(wait, .9), mid = at(wait, .5);
  console.log(`${n} 人 ${rtt} 毫秒：碰撞 ${hits}，沒碰到卻判中 ${never}；碰到 ${touch}，沒判 ${miss}；碰到到手感中位 ${mid} 九成 ${p90} 毫秒；閃回舊接點 ${flash}；自己落桌 ${outs}，畫面沒越過桌邊 ${early}`);
  check(mid <= 34, `${n} 人 ${rtt} 毫秒碰到後 ${mid} 毫秒才有手感`);
  if (!rtt) check(!early, `${n} 人無延遲沒越過桌邊就落桌 ${early}`);
}

// 三、還沒推方向就按衝，要有反應；推過以後照最後推的方向。
if (on("walk")) for (const pushed of [false, true]) {
  R.reseed(77);
  const list = [], L = R.table(4, m => list.forEach(c => c.recv(m))), c = R.phone(L, "p0", 0); list.push(c);
  R.play(L, list, i => { if (pushed && i === 20) c.push(0, 1); if (pushed && i === 24) c.push(0, 0); if (i === 90) c.fire(); }, 100);
  const m = c.sent.filter(m => m.k === "d");
  check(m.length === 1, `沒推方向按衝沒有反應，${pushed ? "推過" : "沒推過"}`);
  if (m.length && pushed) check(Math.abs(m[0].a - Math.PI / 2) < .01, "要照最後推的方向衝");
}

// 四、裁判：沒貼到不能判，貼到要判；落桌一定在桌外。
if (on("judge")) for (const n of [2, 4, 10]) {
  R.reseed(n * 31);
  let hits = 0, outs = 0;
  for (let g = 0; g < 20; g++) {
    const w = U.newRing(Array.from({ length: n }, (_, i) => ({ id: "p" + i, tm: i })), R.rnd);
    for (let i = 0; !U.done(w); i++) {
      if (i % 2 === 0) for (const id in w.b) U.bot(w, id, 1 / 30);
      const was = Object.fromEntries(Object.values(w.b).map(b => [b.id, { x: b.x, y: b.y, down: b.down }]));
      U.step(w, U.DT);
      for (const v of w.ev) {
        if (v[0] === "hit") { hits++; const a = was[v[1]], b = was[v[2]]; check(Math.hypot(a.x - b.x, a.y - b.y) < 2 * U.R + 2 * 1500 / 60, "裁判隔空判中"); }
        if (v[0] === "out") { outs++; check(Math.hypot(v[3], v[4]) > U.edgeOf(w) - 1, "桌內落桌"); }
      }
      w.ev = [];
    }
  }
  console.log(`裁判 ${n} 人 20 局：碰撞 ${hits}，落桌 ${outs}`);
}
// 五、互推後轉身：一杯撞上另一杯，馬上反推，要能離開。
if (on("judge")) for (const foe of ["站著", "迎面推", "追著推"]) {
  let worst = 0;
  for (let deg = 0; deg < 90; deg += 5) {
    const w = U.newRing([{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }], R.rnd), { a, b, c, d } = w.b, k = deg * Math.PI / 180;
    Object.assign(a, { x: -90, y: 0 }); Object.assign(b, { x: 0, y: 40 * Math.sin(k) }); c.ghost = d.ghost = 1;
    let turn = -1, free = -1;
    for (let i = 0; i < 180 && free < 0; i++) {
      U.walk(w, "a", turn < 0 ? 1 : -1, 0);
      if (foe !== "站著") U.walk(w, "b", foe === "迎面推" || turn >= 0 ? -1 : 0, 0);
      U.step(w, U.DT);
      if (turn < 0 && w.ev.some(v => v[0] === "hit")) turn = i;
      if (turn >= 0 && i > turn && Math.hypot(a.x - b.x, a.y - b.y) > 2 * U.R + 6) free = i;
    }
    worst = Math.max(worst, free < 0 ? 9999 : Math.round((free - turn) * 1000 / 60));
  }
  console.log("互推", foe, "轉身到分開最久", worst, "毫秒"); check(worst <= 250, "黏住 " + foe + " " + worst);
}
assert.equal(bad.length, 0, bad.length + " 項不對");
console.log("碰杯相撲 PASS");
process.exit(0);
