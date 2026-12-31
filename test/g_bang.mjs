// 敲碗：直接跑真的畫面類別和裁判。看得到碰圈才算、碰到就不扣；重開頁面不會變成沒出手；名字透明底在頭上
import assert from "node:assert/strict";
let now = 1800000000000;
Date.now = () => now; performance.now = () => now - 1800000000000 + 5000;
const noop = () => {}, grad = { addColorStop: noop }, store = new Map();
const canvas = log => {
  const o = { globalAlpha: 1, measureText: t => ({ width: String(t).length * 9 }), createLinearGradient: () => grad, createRadialGradient: () => grad };
  if (log) {
    o.drawImage = (s, ...a) => log.push(["img", s, ...a]);
    o.ellipse = (...a) => log.push(["ell", ...a]);
    o.roundRect = (...a) => log.push(["box", ...a]);
    o.translate = (...a) => log.push(["move", ...a]);
  }
  return new Proxy(o, { get: (q, k) => q[k] ?? noop });
};
Object.assign(globalThis, { window: globalThis, addEventListener: noop, removeEventListener: noop, devicePixelRatio: 2, Path2D: class { moveTo() {} lineTo() {} closePath() {} },
  location: { search: "", href: "", hostname: "localhost" }, localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
  sessionStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }, matchMedia: () => ({ matches: false, addEventListener: noop }),
  document: { hidden: false, addEventListener: noop, removeEventListener: noop, documentElement: { classList: { contains: () => false } },
    createElement: () => ({ getContext: () => canvas(), style: {} }), fonts: Object.assign([], { addEventListener: noop }) } });
const { bang } = await import("../js/bangview.js"), { FX, Feedback } = await import("../js/fx.js");
const { Table, freshState } = await import("../shared/engine.js"), { chart, LEAD } = await import("../shared/bang.js");
const table = n => {
  const T = new Table(freshState("room"));
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "客人" + i, [0, 0, 0, 0, 0, 0, 0, 0]);
  assert(T.act("p0", "lob", "bang") && T.act("p0", "start")); now = T.S.g.due; T.pump(); return T;
};
const phone = (T, id, W = 390, H = 728) => {
  const on = {}, log = [], g = T.S.g, x = canvas(log), fx = new FX(), lane = Math.min(W * .305, W > H ? H * .4 : 190);
  const face = { face: 1 }, e = { fx, el: { getBoundingClientRect: () => ({ left: 0, top: 0 }) }, feel: new Feedback(noop, false), seed: g.seed, g, me: id, pos: {}, c: { S: T.S },
    who: () => null, face: () => face, live: () => g.ph === "play", dj: () => false, on: (k, f) => on[k] = f, sess: { code: "AB", now: () => now, send: noop }, finish(v) { e.done = v; } };
  const v = bang(e);
  return { e, v, log, lane, W, face, step() { log.length = 0; v.step(x, .016, W, H); },
    tap(l) { const s = v.score(); on.pointerdown({ preventDefault: noop, clientX: W / 2 + (l - 1) * lane, clientY: H * .86 }); return v.score() - s; } };
};
let failed = 0;
const check = (name, f) => { try { console.log("PASS", name, f() ?? ""); } catch (e) { failed++; console.log("FAIL", name, e.message); } };

// 用當格真的畫出來的盤子（連側邊和厚度）和圈比。邊緣容許一格半（25 毫秒）的薄邊
const touching = (p, l) => {
  const k = p.lane / 122, X = p.W / 2 + (l - 1) * p.lane, ring = p.log.find(q => q[0] === "ell" && Math.abs(q[1] - X) < 1 && Math.abs(q[3] / q[4] - 50 / 35) < 1e-6);
  return p.log.some(q => {
    if (q[0] !== "img" || q[1].W !== 96 || q[1].H !== 84) return false;
    const s = q[4] / 96, x = q[2] + q[4] / 2, y = q[3] + q[5] / 2 + s, side = (x - p.W / 2) / p.lane;
    return (l === 1 ? Math.abs(side) < .05 : side * (l - 1) > .2) && Math.hypot((x - X) / (50 * k + 41 * s), (y - ring[2]) / (35 * k + 34 * s)) <= 1;
  });
};
for (const [W, H] of [[390, 728], [360, 608], [390, 521]]) for (const lag of [0, 200, 400]) check(`${W}x${H} 延遲 ${lag}：碰到就不扣、沒碰到不算`, () => {
  let robbed = 0, ghost = 0, hit = 0, worst = 0;
  for (let off = -300; off <= 300; off += 20) {
    const T = table(2), at0 = T.S.g.since, N = chart(T.S.g.seed).notes; now = at0 + lag; const p = phone(T, "p0", W, H); p.step();
    for (const n of N.filter(n => !N.some(m => m !== n && m.l === n.l && Math.abs(m.t - n.t) < .65)).slice(0, 10)) {
      const at = at0 + (LEAD + n.t) * 1000 + off; if (at < now) continue;
      now = at; p.step(); const seen = touching(p, n.l), d = p.tap(n.l);
      if (seen && d < 0) { robbed++; worst = Math.max(worst, Math.abs(off) - 140); }
      if (!seen && d > 0) ghost++; if (seen && d > 0) hit++;
    }
    p.v.end();
  }
  assert(hit > 100); assert.equal(ghost, 0, "沒碰到卻判中 " + ghost);
  assert(worst <= 25, `碰到卻扣分 ${robbed} 次，超出判定窗 ${worst} 毫秒`);
  return `碰到有判 ${hit}，碰到卻扣 ${robbed}，沒碰到卻判中 ${ghost}`;
});
check("盤子越靠近越往下，不倒退、不跳格", () => {
  const T = table(2), at0 = T.S.g.since, n = chart(T.S.g.seed).notes[0], p = phone(T, "p0"); let last = -9, v0 = 0;
  for (let ms = 460; ms < 2140; ms += 16) {
    now = at0 + n.t * 1000 + ms; p.step(); const c = p.log.filter(q => q[0] === "img" && q[1].W === 96 && q[1].H === 84).at(-1); if (!c) continue;
    const y = c[3] + c[5] / 2, v = y - last; if (last > 0) { assert(v > 0, "倒退"); if (v0) assert(v < v0 * 1.35 + 1, "跳格"); v0 = v; } last = y;
  }
  assert(last > 0);
});
check("敲過再重開頁面，不會變成沒出手", () => {
  const T = table(2), at0 = T.S.g.since, n = chart(T.S.g.seed).notes[0], a = phone(T, "p0"); a.step();
  now = at0 + (LEAD + n.t) * 1000; a.step(); assert.equal(a.tap(n.l), 2); a.v.end();
  const b = phone(T, "p0"); b.step(); now = at0 + 23000; b.step();
  assert.equal(b.e.done, 2); assert(b.e.moved, "重開後交出去的是沒出手，零分又墊底");
  const c = phone(T, "p1"); c.step(); assert(!c.e.moved, "沒敲過的人仍算沒出手");
});
for (const n of [2, 4, 10]) check(n + " 人：名字透明底，在自己頭上", () => {
  const T = table(n), p = phone(T, "p0"); now = T.S.g.since + 3000; p.step();
  assert(!p.log.some(q => q[0] === "box"), "名字底下還有底牌");
  const heads = p.log.map((q, i) => q[1] === p.face ? { x: p.log[i - 1][1], top: p.log[i - 1][2] + q[3] } : 0).filter(Boolean);
  assert.equal(heads.length, n);
  for (const h of heads) assert(p.log.some(q => q[0] === "img" && q[1].width && q[1] !== p.face && Math.abs(q[2] + q[4] / 2 - h.x) < 16 && q[3] + q[5] / 2 < h.top && q[3] + q[5] / 2 > h.top - 24), "頭上沒有名字");
});
process.exit(failed ? 1 : 0);
