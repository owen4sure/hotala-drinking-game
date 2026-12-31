// 拔河：真的畫面類別、裁判、即時迴圈接在虛擬網路上，量延遲、判定、斷線、勝率與平手
// 用法：node test/g_tug.mjs
import assert from "node:assert/strict";
let now = 1800000000000;
Date.now = () => now; performance.now = () => now - 1800000000000 + 5000;
let seed = 20261231;
Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
const noop = () => {}, grad = { addColorStop: noop }, store = new Map();
const canvas = log => {
  const o = { globalAlpha: 1, measureText: t => ({ width: String(t).length * 9 }), createLinearGradient: () => grad, createRadialGradient: () => grad, getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) };
  if (log) { o.fillText = t => log.words.push(String(t)); o.ellipse = (...a) => log.ell.push(a); }
  return new Proxy(o, { get: (q, k) => q[k] ?? noop });
};
Object.assign(globalThis, { window: globalThis, addEventListener: noop, removeEventListener: noop, devicePixelRatio: 2, innerWidth: 844, innerHeight: 390, Path2D: class { moveTo() {} lineTo() {} closePath() {} },
  location: { search: "", href: "", hostname: "localhost" }, localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
  sessionStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }, matchMedia: () => ({ matches: false, addEventListener: noop }),
  document: { hidden: false, addEventListener: noop, removeEventListener: noop, documentElement: { classList: { contains: () => false } },
    createElement: () => ({ getContext: () => canvas(), style: {} }), fonts: Object.assign([], { addEventListener: noop }) } });
const { tug } = await import("../js/tugview.js"), { FX } = await import("../js/fx.js");
const { Table, freshState } = await import("../shared/engine.js"), { Live } = await import("../shared/live.js");
const G = await import("../shared/tug.js"), { MASH, END, beats, judge } = G;

const W = 844, H = 390, copy = v => JSON.parse(JSON.stringify(v));
// 一桌真的房間。lag 是單程毫秒，frame 是手機每格毫秒
function room(n, lag = 0, frame = 16) {
  const T = new Table(freshState("room")), wire = [], phones = {};
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "客人" + i, [0, 0, 0, 0, 0, 0, 0, 0]);
  const later = f => wire.push([now + lag, f]);
  const push = () => { for (const id in phones) { const S = copy(T.viewFor(id)); later(() => phones[id].state(S)); } };
  const L = new Live(T, m => { const s = JSON.stringify(m); for (const id in phones) later(() => phones[id].packet(JSON.parse(s))); }, () => changed());
  L.schedule = noop;
  const changed = () => { L.sync(); push(); };
  for (let i = 0; i < n; i++) {
    const id = "p" + i, on = {}, bus = [], log = { words: [], ell: [] }, x = canvas(log);
    const p = phones[id] = { id, log, sent: [], taps: [], c: { S: null, raw: q => q, over: false },
      state(S) {
        p.c.S = S;
        if (!p.v && ["count", "play"].includes(S.g?.ph)) p.v = tug(p.e);
      },
      packet(m) { bus.forEach(f => f(m)); },
      draw() { if (!p.v) return; log.words.length = log.ell.length = 0; p.e.fx.step(frame / 1000); p.v.step(x, frame / 1000, W, H); },
      word: () => ["點", "狂點", "差點", "等", "接著", "收手", "準備"].find(t => log.words.includes(t)),
      tap(X = 420, Y = 300) { p.taps.push(p.time()); on.pointerdown?.({ preventDefault: noop, clientX: X, clientY: Y }); },
      time: () => (now - p.c.S.g.since) / 1000 };
    p.e = { fx: new FX(noop), W, H, me: id, get c() { return p.c; }, get g() { return p.c.S.g; }, raw: frame / 1000, el: { getBoundingClientRect: () => ({ left: 0, top: 0 }) },
      who: () => null, on: (k, f) => on[k] = f, live: () => p.c.S.g.ph === "play", tune: noop,
      sess: { rtt: 2 * lag, now: () => now, on: (k, f) => { if (k === "w") bus.push(f); return noop; }, live(m) { p.sent.push(m); later(() => L.msg(id, copy(m))); } } };
  }
  assert(T.act("p0", "lob", "tug") && T.act("p0", "start")); push();
  const R = { T, L, phones, changed, world: null, ms: 0,
    // 走 4 毫秒。伺服器約每秒三十次，計時器和真的房間一樣由 pump 推
    tick(act = noop) {
      now += 4; R.ms += 4;
      for (let i = 0; i < wire.length;) if (wire[i][0] <= now) wire.splice(i, 1)[0][1](); else i++;
      if (R.ms % 32 === 0) { if (T.pump()) changed(); if (L.w) { R.world = L.w; L.loop(); } }
      if (R.ms % frame === 0) for (const id in phones) phones[id].draw();
      act();
    },
    run(act, max = 40000) { while (T.S.g.ph !== "end" && R.ms < max) R.tick(act); return T.S.g; } };
  return R;
}
let failed = 0;
const check = (name, f) => { try { console.log("PASS", name, f() ?? ""); } catch (e) { failed++; console.log("FAIL", name, e.message); } };
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

check("按下到畫面動", () => {
  const R = room(2), p = R.phones.p0; let worst = 0, n = 0, pressed = 0;
  R.run(() => {
    if (!p.v || p.e.g.ph !== "play" || p.time() > END - .2) return;
    if (pressed && R.ms % 16 === 0) { if (p.log.ell.some(q => q[0] === 123 && q[1] === 234)) { worst = Math.max(worst, now - pressed); n++; pressed = 0; } }
    else if (!pressed && Math.random() < .02) { p.tap(123, 234); pressed = now; }
  });
  assert(n > 20, "沒量到"); assert(worst <= 34, `最慢 ${worst} 毫秒`);
  return `${n} 次，最慢 ${worst} 毫秒`;
});

for (const lag of [0, 200, 400]) check(`單程延遲 ${lag}：畫面寫「點」就算準，沒寫就不算準`, () => {
  let hit = 0, robbed = 0, ghost = 0, lie = 0, worst = 0;
  for (let off = -300; off <= 320; off += 20) {
    const R = room(2, lag), p = R.phones.p0; let i = 0; const seen = [];
    R.run(() => {
      if (!p.v || p.e.g.ph !== "play" || i > 7) return;
      const B = beats(p.e.g.seed), t = p.time(); if (t < B[i] + off / 1000) return;
      seen[i] = [p.word(), t - B[i], judge(t, B).i === i]; p.tap(); i++;
    }, 16500);
    const b = R.world.p.p0.b;
    for (const [k, v] of seen.entries()) {
      if (!v[2]) continue; const shown = v[0] === "點", good = b[k] === 2;
      if (shown && good) hit++; if (!shown && good && Math.abs(v[1]) < .2) ghost += v[1] > -G.EARLY + .017 ? 1 : 0;
      if (shown && !good) { robbed++; worst = Math.max(worst, v[1] - G.LATE); }
    }
    for (const m of p.sent) if (m.k === "h" && b[m.n] !== m.s) lie++;
  }
  assert(hit > 60, "樣本不夠 " + hit); assert.equal(lie, 0, `畫面說有加分、裁判沒收 ${lie} 次`);
  assert.equal(ghost, 0, "沒寫點卻判準 " + ghost); assert(worst <= .02, `寫點卻沒算 ${robbed} 次`);
  return `點到有判 ${hit}，點到沒判 ${robbed}（只在換字那一格內），沒點到卻判準 ${ghost}`;
});

for (const lag of [0, 200, 400]) check(`單程延遲 ${lag}：狂點五秒，每一下都有算`, () => {
  let sent = 0, got = 0;
  for (let k = 0; k < 6; k++) {
    const R = room(2, lag), p = R.phones.p0; let next = MASH + .02 + k * .01, n = 0;
    R.run(() => { if (!p.v || p.e.g.ph !== "play" || p.time() < next || p.time() >= END) return; p.tap(); n++; next += .125; });
    sent += n; got += R.world.p.p0.m;
  }
  assert.equal(got, sent, `按 ${sent} 下，只算 ${got} 下`); return `按 ${sent} 下，算 ${got} 下`;
});

for (const lag of [0, 200]) for (const at of [2, 6]) check(`單程延遲 ${lag}：第 ${at + 1} 拍前對手斷線三秒再回來，看到點就按都要算`, () => {
  const R = room(2, lag), p = R.phones.p0; let cut = 0, back = 0, was = "";
  const g = R.run(() => {
    if (!p.v || p.e.g.ph !== "play") return; const t = p.time(), w = p.word();
    if (!cut && t >= beats(p.e.g.seed)[at] - .4) { cut = now; R.T.lost("p1"); R.changed(); assert(R.T.S.waitBack, "沒有暫停"); }
    if (cut && !back && now - cut >= 3000) { back = now; R.T.addPlayer("p1"); R.changed(); }
    if (w === "點" && was !== "點") p.tap(); was = w;
  });
  assert(back && g.ph === "end", "沒有打完"); const b = R.world.p.p0.b, n = Object.values(b).filter(q => q === 2).length;
  assert.equal(n, 8, `八拍只算到 ${n} 拍`); return "八拍都算";
});

for (const lag of [0, 200]) check(`單程延遲 ${lag}：狂點到一半對手斷線三秒，回來後繼續點都要算`, () => {
  const R = room(2, lag), p = R.phones.p0; let cut = 0, back = 0, next = 0, n = 0;
  const g = R.run(() => {
    if (!p.v || p.e.g.ph !== "play") return;
    if (!cut && p.time() >= MASH + 1) { cut = now; R.T.lost("p1"); R.changed(); }
    if (cut && !back && now - cut >= 3000) { back = now; R.T.addPlayer("p1"); R.changed(); }
    const S = p.c.S, quiet = !cut || back && now > back + 1000 + 2 * lag;
    if (quiet && !S.waitBack && !(S.resumeAt > now) && p.word() === "狂點" && now >= next) { p.tap(); n++; next = now + 140; }
  });
  assert(back && g.ph === "end", "沒有打完"); const m = R.world.p.p0.m;
  // 斷線通知還在路上時按的，裁判已經停錶，最多少掉那一段
  assert(m <= n && n - m <= Math.ceil((lag + 100) / 140), `按 ${n} 下只算 ${m} 下`); return `按 ${n} 下，算 ${m} 下`;
});

// 認真：看著拍子按，平均晚 40 毫秒、誤差 60 毫秒，連點每秒約七下。亂按：從頭到尾每秒約六下。不動：都不按
const styles = {
  good: () => { const e = beatErr(), r = .12 + Math.random() * .045; let i = 0, m = 0; return (p, t) => { const B = beats(p.e.g.seed); if (i < 8 && t >= B[i] + e[i]) { p.tap(); i++; } else if (t >= Math.max(MASH + .1, m) && t < END) { p.tap(); m = t + r * (.8 + Math.random() * .4); } }; },
  spam: () => { let m = 0; return (p, t) => { if (t >= m && t < END) { p.tap(); m = t + .1 + Math.random() * .13; } }; },
  idle: () => noop,
};
const beatErr = () => Array.from({ length: 8 }, () => .04 + gauss() * .06);
for (const [n, rounds] of [[2, 40], [4, 20], [10, 8]]) for (const foe of ["spam", "idle", "good"]) check(`${n} 人　認真對${{ spam: "亂按", idle: "不動", good: "認真" }[foe]}`, () => {
  let win = 0, tie = 0, wrong = 0;
  for (let k = 0; k < rounds; k++) {
    const R = room(n, 60, 32), A = R.T.S.g.A, play = {}; for (const id in R.phones) play[id] = styles[A.includes(id) ? "good" : foe]();
    const g = R.run(() => { for (const id in R.phones) { const p = R.phones[id]; if (p.v && p.e.g.ph === "play") play[id](p, p.time()); } });
    assert.equal(g.ph, "end", "卡住沒結束"); const e = G.edge(R.world), d = R.world.pos || (e ? e.win ? 1 : -1 : 0), lose = [...g.lose].sort().join();
    const want = foe === "idle" ? g.B : d < 0 ? g.B : d > 0 ? g.A : []; if (lose !== [...want].sort().join()) wrong++;
    if (!d) tie++; else if (d < 0) win++;
  }
  assert.equal(wrong, 0, `判錯誰喝 ${wrong} 局`); if (foe !== "good") assert(win / rounds >= .9, `勝率只有 ${win}/${rounds}`);
  return `${rounds} 局，勝 ${win}，平手 ${tie}，判錯 0`;
});

// 平手率要多局才準，直接跑裁判。只量不擋：算分表和規則文字綁在一起，要不要改由老闆決定
for (const [kind, spread, rate] of [["兩邊都很準", 0, .045], ["程度不一", .08, .12]]) for (const n of [2, 4, 10]) check(`${n} 人　${kind}的平手率（只量）`, () => {
  let tie = 0; const N = 4000;
  for (let k = 0; k < N; k++) {
    const ids = Array.from({ length: n }, (_, i) => "p" + i), w = G.newTug(ids.slice(0, n / 2), ids.slice(n / 2), k), P = ids.map(id => { const sd = .06 + Math.random() * spread; return { id, e: Array.from({ length: 8 }, () => .04 + gauss() * sd), i: 0, m: MASH + .1 + Math.random() * .15, r: .12 + Math.random() * rate }; });
    while (w.win === null) { G.step(w, 1 / 60); for (const p of P) { const T = w.beats[p.i] + p.e[p.i]; if (p.i < 8 && w.t >= T) { const j = judge(T, w.beats); if (j.near) G.hit(w, p.id, j.i, j.q); p.i++; } if (w.t >= p.m && w.t < END) { G.mash(w, p.id, 1); p.m = w.t + p.r * (.8 + Math.random() * .4); } } }
    if (!w.pos && !G.edge(w)) tie++;
  }
  return (100 * tie / N).toFixed(1) + "%";
});
console.log(failed ? `拔河 ${failed} 項沒過` : "拔河全部通過");
process.exit(failed ? 1 : 0);
