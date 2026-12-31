// 手忙腳亂：直接跑真的畫面類別、裁判和回放。手指停住也要算、兩指輪流點不漏、托盤畫多寬就接多寬、延遲不改判
import assert from "node:assert/strict";
let now = 1800000000000;
Date.now = () => Math.floor(now); performance.now = () => now - 1800000000000 + 5000;
let seed = 7; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
Math.random = rnd;
const store = new Map(), noop = () => {}, grad = { addColorStop: noop };
// 只記貼圖落點，平移和縮放照算
const canvas = log => {
  let m = [1, 1, 0, 0]; const st = [];
  const o = { globalAlpha: 1, measureText: t => ({ width: String(t).length * 9 }), createLinearGradient: () => grad, createRadialGradient: () => grad,
    save: () => { st.push(m); }, restore: () => { m = st.pop() || m; }, translate: (a, b) => { m = [m[0], m[1], m[2] + m[0] * a, m[3] + m[1] * b]; }, scale: (a, b) => { m = [m[0] * a, m[1] * b, m[2], m[3]]; },
    drawImage: (s, x, y, w, h) => log?.push({ s, x: m[2] + m[0] * (x + w / 2), y: m[3] + m[1] * (y + h / 2), w: m[0] * w, h: m[1] * h }) };
  return new Proxy(o, { get: (q, k) => q[k] ?? noop });
};
Object.assign(globalThis, { window: globalThis, addEventListener: noop, removeEventListener: noop, devicePixelRatio: 2, Path2D: class { moveTo() {} lineTo() {} closePath() {} },
  location: { search: "", href: "", hostname: "localhost" }, localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
  sessionStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }, matchMedia: () => ({ matches: false, addEventListener: noop }),
  document: { hidden: false, addEventListener: noop, removeEventListener: noop, documentElement: { classList: { contains: () => false } },
    createElement: () => ({ getContext: () => canvas(), style: {} }), fonts: Object.assign([], { addEventListener: noop }) } });
const { rush } = await import("../js/rushview.js"), { FX } = await import("../js/fx.js");
const { Table, freshState } = await import("../shared/engine.js");
const { flyAt, needle, cell, tagAt, replayRush, N } = await import("../shared/rush.js");

const table = (n, opt) => {
  const T = new Table(freshState("room"));
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "客人" + i, [0, 0, 0, 0, 0, 0, 0, 0]);
  assert(T.act("p0", "lob", "rush")); if (opt) T.act("p0", "opt", opt); assert(T.act("p0", "start"));
  now = T.S.g.due; T.pump(); assert.equal(T.S.g.ph, "play"); return T;
};
// 一支手機。收到的桌況和送出的分數都晚 lag 毫秒
const phone = (T, id, lag = 0, W = 844, H = 390) => {
  const on = {}, log = [], x = canvas(log), box = [], S = T.S; let g = { ...S.g }, T8, over = false;
  const e = { fx: new FX(noop), el: { getBoundingClientRect: () => ({ left: 0, top: 0 }) }, seed: S.g.seed, me: id, pos: {}, see: false, get g() { return g; }, c: { S, raw: i => i, get over() { return over; } },
    live: () => !over && g.ph === "play", on: (k, f) => on[k] = f, sess: { mode: "room", now: Date.now, send: noop },
    limit: () => (g.stop - g.since) / 1000, elapsed: () => Math.max(0, Math.min(e.limit(), (Date.now() - g.since) / 1000)),
    finish(v) { if (e.done) return; e.done = v; e.last = now; box.push([now + lag, () => { T.act(id, "score", e.moved ? v : [v[0], S.g.seed, "idle", 0], S.g.r); e.got = id in S.g.v; }]); } };
  const map = Array.prototype.map; Array.prototype.map = function (...a) { const r = map.apply(this, a); if (r[0]?.k && r[0].len) T8 ||= r; return r; };
  const v = rush(e); Array.prototype.map = map;
  const lay = q => { const side = W > H * 1.1, room = side ? Math.max(174, W * .34) : W, span = q.k === "count" ? 410 : q.k === "odd" ? 372 : q.k === "price" ? 355 : 388;
    const K = side ? Math.min((W - room - 18) / span, H / (q.k === "count" ? 260 : span + 16)) : Math.min((W - 8) / 375, (H - 158) / 410, 1.45); return [K, side ? (W + room) / 2 : W / 2, side ? H / 2 : (H + 150) / 2]; };
  const p = { e, v, log, q: null, lay, get T() { return T8; }, sec: () => (now - g.since) / 1000, state(s) { box.push([now + lag, () => { if (s.ph === "play") g = s; else over = true; }]); },
    step(dt = 1 / 60) { for (const b of box.splice(0)) b[0] <= now ? b[1]() : box.push(b); if (over) return; log.length = 0; v.step(x, dt, W, H); p.q = T8.find(q => q.ok === null) || null; },
    fire(type, X, Y, q = p.q, pid = 1) { const [K, CX, CY] = lay(q); if (type === "pointerdown" && e.live()) e.moved = true; on[type]({ type, pointerId: pid, preventDefault: noop, clientX: CX + X * K, clientY: CY + Y * K }); } };
  return p;
};
// 直接跳到有這一關的那局，走到那關剛出題
const at = (k, W, H) => {
  for (;;) {
    now += 60000; const T = table(2), p = phone(T, "p0", 0, W, H); p.step();
    const i = p.T.findIndex(q => q.k === k); if (i < 0) continue;
    while (p.q !== p.T[i] || p.sec() < p.T[i].at + .02) { now += 1000 / 60; p.step(); }
    return p;
  }
};
const frames = (p, n, f) => { for (let i = 0; i < n; i++) { f?.(i); now += 1000 / 60; p.step(); } };
let failed = 0;
const check = (name, f) => { try { console.log("PASS", name, f() ?? ""); } catch (e) { failed++; console.log("FAIL", name, e.message); } };

// 手指快滑到定點就停住不放，事件落在畫格之間的任意位置
const flick = (p, q, x0, y0, x1, y1, ms) => {
  p.fire("pointerdown", x0, y0, q); let t = 0, frame = 1000 / 60, ev = 4 + rnd() * 8;
  while (t < ms || t < frame) { const a = Math.min(ev, frame); now += a - t; t = a; if (a === ev) { const k = Math.min(1, ev / ms); p.fire("pointermove", x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, q); if (k === 1) ev = Infinity; else ev = Math.min(ms, ev + 8.3); } if (a === frame) { p.step(); frame += 1000 / 60; } if (ev === Infinity && t >= ms) break; }
  for (let i = 0; i < 6; i++) { now += 1000 / 60; p.step(); }
};
check("滑到底停住不放也要算", () => {
  const miss = {}, M = 40;
  for (const [k, go] of Object.entries({ open: () => [0, 40, 0, -20], swipe: q => { const d = q.dir; return [0, 0, [0, 75, 0, -75][d], [-75, 0, 75, 0][d]]; },
    wipe: q => { const [a, b] = q.vertical ? [0, 60] : [60, 0]; return [q.cx, q.cy, q.cx + a, q.cy + b]; } })) {
    miss[k] = 0; for (let i = 0; i < M; i++) { const p = at(k), q = p.q; flick(p, q, ...go(q), 60 + rnd() * 90); if (k === "wipe" ? q.p < 1 : q.ok !== true) miss[k]++; }
  }
  assert.equal(miss.open + miss.swipe + miss.wipe, 0, `每關 ${M} 次，到定點卻沒算 ${JSON.stringify(miss)}`); return JSON.stringify(miss);
});
check("托盤停在手指停的地方", () => {
  let worst = 0; for (let i = 0; i < 60; i++) { const p = at("catch"), q = p.q; flick(p, q, 0, 100, q.x1, 100, 100 + rnd() * 100); worst = Math.max(worst, Math.abs(q.hx - q.x1)); }
  assert(worst <= 1.5, "差 " + worst.toFixed(1) + " 單位，接杯只容許 22"); return "最多差 " + worst.toFixed(1);
});
const cushion = p => p.log.find(o => o.s.W === 82 && o.s.H === 38);
check("手指動了，下一格托盤就跟著動", () => {
  let late = 0, sum = 0, n = 0;
  for (let r = 0; r < 20; r++) { const p = at("catch"), q = p.q, [K, CX] = p.lay(q); p.fire("pointerdown", 0, 100, q); let x = 0;
    frames(p, 25, () => { if (n || x) { const lag = Math.abs((cushion(p)?.x - CX) / K - x); sum += lag / 5; late = Math.max(late, lag / 5); n++; } x += 5; p.fire("pointermove", x, 100, q); }); }
  assert(late <= 1.2, `最多晚 ${late.toFixed(1)} 格，平均 ${(sum / n).toFixed(1)} 格`); return `最多晚 ${late.toFixed(1)} 格`;
});
check("托盤畫多寬就接多寬", () => {
  let robbed = 0, ghost = 0, all = 0;
  for (let off = -44; off <= 44; off += 4) for (const s of [-1, 1]) {
    const p = at("catch"), q = p.q, [K, CX] = p.lay(q), to = Math.max(-139, Math.min(139, q.x1 + off * s)); p.fire("pointerdown", 0, 100, q);
    for (let i = 1; i <= 10; i++) { now += 1000 / 60; p.fire("pointermove", to * i / 10, 100, q); p.step(); } frames(p, 4);
    const c = cushion(p), half = c.w * 36 / 82 / K, on = Math.abs(q.x1 - (c.x - CX) / K) <= half; // 坐墊圖寬 82，實體占 72
    while (q.ok === null) frames(p, 1); all++; if (on && !q.ok) robbed++; if (!on && q.ok) ghost++;
  }
  assert.equal(robbed + ghost, 0, `${all} 次裡，杯心落在盤上卻沒算 ${robbed}，盤外卻算 ${ghost}`); return all + " 次全對";
});
check("兩隻拇指輪流搧火，一下都不漏", () => {
  const p = at("fan"), q = p.q; let n = 0;
  for (let i = 0; q.ok === null && i < 8; i++) { p.fire("pointerdown", i % 2 ? 80 : -80, 0, q, 1 + i % 2); n++; assert.equal(q.p, n, `按 ${n} 下只算 ${q.p} 下`); frames(p, 2); if (i) p.fire("pointerup", 0, 0, q, 1 + (i + 1) % 2); frames(p, 3); }
  return n + " 下";
});
check("另一隻拇指擱在螢幕上，每一關照樣按得動", () => {
  for (let r = 0; r < 20;) { // 上一關滑完手指沒放開，下一關換另一指
    const p = at("swipe"), q = p.q, d = q.dir; p.fire("pointerdown", 0, 0, q); p.fire("pointermove", [0, 90, 0, -90][d], [-90, 0, 90, 0][d], q); frames(p, 4); assert.equal(q.ok, true);
    const u = p.q; if (!u || !["open", "fan", "pour", "catch"].includes(u.k)) continue; r++; while (p.sec() < u.at + .05) frames(p, 1);
    p.fire("pointerdown", 0, 100, u, 2); if (u.k === "open") p.fire("pointermove", 0, 60, u, 2); if (u.k === "catch") p.fire("pointermove", 40, 100, u, 2); frames(p, 3); assert(u.p || u.hx, u.k + " 按了沒反應");
  }
  const p = at("fan"), q = p.q; p.fire("pointerdown", -170, 180, q, 9); p.fire("pointerdown", 0, 0, q, 1); assert.equal(q.p, 2, "擱著一指，另一指按了沒反應");
});
check("拖著托盤時，另一指碰到不會搶走", () => {
  const p = at("catch"), q = p.q; p.fire("pointerdown", 0, 100, q, 1); frames(p, 2); p.fire("pointerdown", 90, 0, q, 2); frames(p, 2); p.fire("pointermove", 40, 100, q, 1); frames(p, 3); assert.equal(Math.round(q.hx), 40);
});
check("玩到一半頁面重載，分數還在，也不算沒出手", () => {
  for (let r = 0; r < 20; r++) {
    now += 60000; store.clear(); const T = table(2), S = T.S; let p = phone(T, "p0"), score = 0;
    const play = until => { while (p.sec() < until && !p.e.done) { now += 1000 / 60; p.step(); const q = p.q; if (q && p.sec() > q.at + .3 && q.k === "swipe" || q?.k === "open" && p.sec() > q.at + .3) { const d = q.dir || 0; p.fire("pointerdown", 0, 0, q); p.fire("pointermove", [0, 90, 0, -90][d], [-90, 0, 90, 0][d], q); p.fire("pointerup", [0, 90, 0, -90][d], [-90, 0, 90, 0][d], q); } } };
    play(14); score = p.v.score(); if (!score) { r--; continue; }
    frames(p, 30); score = p.v.score(); p.v.end?.(); now += 1500; p = phone(T, "p0"); p.step(); assert.equal(p.v.score(), score, `重載前 ${score} 分，重載後 ${p.v.score()} 分`);
    frames(p, 60 * 12); assert(p.e.done && p.e.moved, "變成沒出手"); const g = S.g; assert(g.v.p0 >= score && !g.idle?.p0 && !g.lose?.includes("p0"), "裁判沒收 " + g.v.p0);
    const o = phone(T, "p1"); assert(!o.e.moved, "別人的存檔不能拿來用");
  }
});

// ── 整局：認真、亂按、不動 ──
const norm = () => (rnd() + rnd() + rnd() - 1.5) * 2 / 1.5;
function plan(kind, q, p) { // 回傳 [秒, 事件, x, y]
  const L = [], add = (t, k, x = 0, y = 0) => L.push([t, "pointer" + k, x, y]), tap = (t, x, y) => { add(t, "down", x, y); add(t + .06, "up", x, y); };
  const drag = (t, d, a, b) => { for (let i = 1; i <= d * 120; i++) add(t + i / 120, "move", a[0] + (b[0] - a[0]) * i / (d * 120), a[1] + (b[1] - a[1]) * i / (d * 120)); };
  if (kind === "mash") { for (let t = rnd() * .15; t < q.len; t += .12 + rnd() * .12) { const x = (rnd() - .5) * 300, y = (rnd() - .5) * 300; if (rnd() < .6) tap(t, x, y); else { const a = rnd() * 6.28, z = [x + Math.cos(a) * 110, y + Math.sin(a) * 110]; add(t, "down", x, y); drag(t, .1, [x, y], z); t += .1; add(t, "up", ...z); } } return L; }
  if (kind === "idle") return L;
  const t = .35 + (rnd() + rnd()) * .2, slot = q.xy && p.slots(q), d = q.dir || 0; if (rnd() < .06) return L; // 偶爾恍神
  if (q.k === "open" || q.k === "swipe") { const z = [[0, -90], [90, 0], [0, 90], [-90, 0]][d]; add(t, "down"); drag(t, .14, [0, 0], z); add(t + .16, "up", ...z); }
  if (q.k === "pour") { add(t, "down"); add(t + (q.lo + q.hi) / 2 / q.v + norm() * .06, "up"); }
  if (q.k === "fly") for (let i = 0; i < 3; i++) { const s = t + .2 + i * .3, f = flyAt(q, s - .04); tap(s, f[0] + norm() * 18, f[1] + norm() * 18); }
  if (q.k === "price") tap(t + .4, ...tagAt(q, q.want)); if (q.k === "odd") tap(t + .5 + rnd() * .3, ...cell(q, q.want));
  if (q.k === "fan") for (let i = 0; i < q.need; i++) tap(t + i * .13, 0, 0);
  if (q.k === "catch") { const z = [q.x1 + norm() * 12, 100]; add(t, "down", 0, 100); drag(t, .3, [0, 100], z); add(q.len - .02, "up", ...z); }
  if (q.k === "count") slot.forEach((a, i) => tap(t + i * (.25 + rnd() * .05), ...a));
  if (q.k === "wipe") { const v = n => [q.cx + (q.vertical ? 0 : n), q.cy + (q.vertical ? n : 0)]; add(t, "down", ...v(0)); drag(t, .12, v(0), v(75)); drag(t + .12, .22, v(75), v(-75)); add(t + .4, "up", ...v(-75)); }
  if (q.k === "stop") for (let s = t; s < q.len; s += .01) if (Math.abs(needle(q, s) - q.c) < q.w * .5) { tap(s + norm() * .03, 0, 0); break; }
  return L.sort((a, b) => a[0] - b[0]);
}
const slots = q => { const o = q.xy.slice().sort((a, b) => a[0] - b[0]); return q.xy.map(p => { const i = o.indexOf(p); return [(Math.floor(i / 2) - (Math.ceil(q.c / 2) - 1) / 2) * 142, i % 2 ? 57 : -57]; }); };
function match(kinds, lag, opt) {
  now += 60000; const T = table(kinds.length, opt), S = T.S, g = S.g; let sig = "";
  const P = kinds.map((k, i) => { const p = phone(T, "p" + i, lag); p.kind = k; p.slots = slots; p.cur = null; p.todo = []; return p; });
  for (let f = 0; f < 60 * 30 && S.g.ph === "play"; f++) {
    now += 1000 / 60; if (now >= T.dueAt()) T.pump();
    const s = S.g.ph + S.g.stop; if (s !== sig) { sig = s; P.forEach(p => p.state({ ...S.g })); }
    for (const p of P) {
      p.step(); const q = p.q; if (p.cur && p.cur !== q) { if (p.todo.some(a => a[1] === "pointerup")) p.fire("pointerup", 0, 0, p.cur); p.todo = []; } // 過關後手指照樣會放開
      if (!q || p.e.done) continue; const t = p.sec() - q.at;
      if (p.cur !== q && t >= 0) { p.cur = q; p.todo = plan(p.kind, q, p); }
      while (p.todo.length && p.todo[0][0] <= t && p.cur === q) { const [, k, x, y] = p.todo.shift(); p.fire(k, x, y, q); }
      if (T.S !== S) break;
    }
  }
  assert.equal(S.g.ph, "end", "卡住沒結算"); return { g: S.g, P, T };
}
const games = +process.argv[2] || 40, tot = { bad: 0, lost: 0, n: 0, ev: 0, chars: 0 };
for (const n of [2, 4, 10]) check(`${n} 人整局`, () => {
  const out = [];
  for (const lag of [0, 200, 400]) {
    const w = { good: [0, 0, 0], mash: [0, 0, 0], idle: [0, 0, 0] }; let tie = 0, bad = 0, lost = 0, wrong = 0;
    for (let r = 0; r < games; r++) {
      const kinds = Array.from({ length: n }, (_, i) => i === 0 ? ["mash", "idle", "good"][r % 3] : "good"), { g, P } = match(kinds, lag);
      if (g.void || !g.lose.length) tie++;
      const val = Object.fromEntries(g.top);
      for (const p of P) {
        const id = p.e.me, k = w[p.kind]; k[0]++; k[1] += val[id]; if (g.lose.includes(id)) k[2]++; if (!p.e.done) continue;
        const [score, , ev, ms] = p.e.done, rep = replayRush(p.e.seed, ev, ms); tot.n++; tot.ev = Math.max(tot.ev, ev.length); tot.chars = Math.max(tot.chars, JSON.stringify(p.e.done).length);
        if (rep) rep.T.forEach((q, i) => { if ((q.ok === true) !== (p.T[i].ok === true)) bad++; }); else bad += 8;
        if (p.kind !== "idle" && val[id] !== score) lost++;
      }
      // 自己算一次名次，和裁判比
      const act = P.filter(p => p.kind !== "idle"), idle = P.filter(p => p.kind === "idle"), key = p => val[p.e.me] * 1e6 - (g.times?.[p.e.me] ?? 33000), low = Math.min(...act.map(key));
      const want = (idle.length ? idle : act.filter(p => key(p) === low)).map(p => p.e.me).sort(); if (g.lose.length && want.join() !== [...g.lose].sort().join()) wrong++;
    }
    const s = k => `${(w[k][1] / w[k][0]).toFixed(1)} 分／喝 ${(100 * w[k][2] / w[k][0]).toFixed(0)}%`;
    out.push(`\n  單程延遲 ${lag}：認真 ${s("good")}，亂按 ${s("mash")}，不動 ${s("idle")}，平手 ${tie}/${games}，畫面與裁判不同 ${bad}，分數沒進帳 ${lost}，判錯誰喝 ${wrong}`);
    assert.equal(bad + lost + wrong, 0, out.join("")); assert(tie / games < .1, out.join(""));
    assert(w.idle[2] === w.idle[0] && w.mash[2] / w.mash[0] > .7, "亂按或不動不該贏" + out.join(""));
  }
  return out.join("");
});
check("送出的紀錄放得進一包", () => { assert(tot.ev <= 640 && tot.chars < 15000, JSON.stringify(tot)); return `最多 ${tot.ev} 筆、${tot.chars} 字`; });
check("整局拚命拖也不會超量", () => {
  now += 60000; const T = table(2), p = phone(T, "p0"); let a = 0, b = 0;
  for (let i = 0; i < 6000 && !p.e.done; i++) { now += 1000 / 240; if (p.q) { if (i % 24 === 0) { p.fire("pointerup", 5, 0); p.fire("pointerdown", 5, 0); } p.fire("pointermove", a = (a + 7) % 40, b = 100); } if (i % 2) p.step(1 / 120); }
  const [score, , ev, ms] = p.e.done; assert(ev.length <= 640, ev.length); const w = replayRush(p.e.seed, ev, ms); assert(w && w.score === score); return ev.length + " 筆";
});
process.exit(failed ? 1 : 0);
