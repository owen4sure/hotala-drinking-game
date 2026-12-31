// 接毛豆：直接跑真的畫面類別和裁判。畫面上碰到就要算、沒碰到不能算；手機顯示幾分，裁判就記幾分
import assert from "node:assert/strict";
const T0 = 1800000000000; let now = T0;
Date.now = () => now; performance.now = () => now - T0 + 5000;
let seed = 20261231; Math.random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
const noop = () => {}, grad = { addColorStop: noop }, store = new Map();
// 記下每張圖真的畫在螢幕哪裡
const canvas = log => {
  let m = [1, 1, 0, 0]; const past = [];
  const o = { globalAlpha: 1, measureText: t => ({ width: String(t).length * 9 }), getTransform: () => ({ a: m[0], b: 0, c: 0, d: m[1], e: m[2], f: m[3] }),createLinearGradient: () => grad, createRadialGradient: () => grad };
  if (log) Object.assign(o, { save() { past.push([...m]); }, restore() { m = past.pop() || m; }, translate(x, y) { m[2] += m[0] * x; m[3] += m[1] * y; }, scale(x, y) { m[0] *= x; m[1] *= y; },
    drawImage(s, x, y, w, h) { log.push({ W: s.W, H: s.H, x: m[2] + m[0] * (x + w / 2), y: m[3] + m[1] * (y + h / 2), k: m[0] * w / s.W, ky: m[1] * h / s.H }); } });
  return new Proxy(o, { get: (q, k) => q[k] ?? noop });
};
Object.assign(globalThis, { window: globalThis, addEventListener: noop, removeEventListener: noop, devicePixelRatio: 2, Path2D: class { moveTo() {} lineTo() {} closePath() {} },
  location: { search: "", href: "", hostname: "localhost" }, localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
  sessionStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }, matchMedia: () => ({ matches: false, addEventListener: noop }),
  document: { hidden: false, addEventListener: noop, removeEventListener: noop, documentElement: { classList: { contains: () => false } },
    createElement: () => ({ getContext: () => canvas(), style: {} }), fonts: Object.assign([], { addEventListener: noop }) } });
const { catchG } = await import("../js/arcade.js"), { FX, Feedback } = await import("../js/fx.js");
const { Table, freshState } = await import("../shared/engine.js"), { GAMES, beanCap } = await import("../shared/games.js");
const { food, pepper, plateWidth, rimRadius, podWidth, podRadius } = await import("../shared/mini.js");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), copy = v => JSON.parse(JSON.stringify(v));
const table = n => {
  const T = new Table(freshState("room"));
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "客人" + i, [0, 0, 0, 0, 0, 0, 0, 0]);
  assert(T.act("p0", "lob", "catch") && T.act("p0", "start")); return T;
};
// 一支手機：桌況晚 lag 毫秒到，交分也晚 lag 毫秒到
const phone = (T, id, { W = 390, H = 728, lag = 0 } = {}) => {
  const on = {}, log = [], x = canvas(log), mail = []; let sent = 0, last = "", f = 0;
  const e = { fx: new FX(), feel: new Feedback(noop, false), el: { getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture: noop }, me: id, pos: {}, seed: T.S.g.seed, g: copy(T.viewFor(id).g), see: false,
    c: { S: T.S, raw: i => i, local: false }, sess: { code: "AB", mode: "room", now: () => now, send: m => mail.push([now + lag, () => T.S.g.ph === "play" && (e.bad ||= m.d[0] > beanCap(T, T.S.g))]) },
    on: (k, h) => on[k] = h, live: () => e.g.ph === "play", elapsed: () => clamp((now - e.g.since) / 1000, 0, e.limit()), limit: () => e.g.stop ? (e.g.stop - e.g.since) / 1000 : 14,
    finish(n) { if (sent++) return; e.done = e.moved ? n : 0; mail.push([now + lag, () => T.act(id, "score", [n, e.seed, e.moved ? "played" : "idle", 0], T.S.g.r)]); } };
  const v = catchG(e), at = t => ({ pointerId: 1, clientX: t, clientY: H * .8, preventDefault: noop });
  return { e, v, log, W, H,
    net() { const s = JSON.stringify(T.viewFor(id).g); if (s !== last) { last = s; mail.push([now + lag, () => e.g = JSON.parse(s)]); } for (let i = 0; i < mail.length; i++) if (mail[i][0] <= now) mail.splice(i--, 1)[0][1](); },
    step(dt) { log.length = 0; v.step(x, dt, W, H); e.fx.step(dt); this.plate = log.find(q => q.W === 80); this.pods = log.filter(q => q.W === 64); },
    down(X) { on.pointerdown(at(f = X)); }, move(X) { on.pointermove(at(f = X)); }, up() { on.pointerup(at(f)); } };
};
// 整局跑完。act 每格決定手指位置，see 每格看畫面
const round = (T, p, { fps = 60, act = noop, see = noop } = {}) => {
  const dt = 1 / fps, g = T.S.g; p.net();
  while (T.S.g.ph !== "end" && now < g.due + 40000) {
    now += 1000 * dt; act(p, p.e.g.ph === "play" ? p.e.elapsed() : -1); p.net(); p.step(dt); see(p);
    if (now >= T.dueAt()) T.pump();
  }
  return T.S.g;
};
// 兩條圓頭線段（辣椒是一串圓）在螢幕上的距離，跟程式的判定分開寫
const gap = (kind, dx, dy) => kind === "bean" ? Math.hypot(Math.max(0, Math.abs(dx) - (plateWidth - rimRadius) - (podWidth - podRadius)), dy) - rimRadius - podRadius :
  Math.min(...pepper.map(([u, v, r]) => Math.hypot(Math.max(0, Math.abs(dx + u) - (plateWidth - rimRadius)), dy + v) - r - rimRadius));
let failed = 0;
const only = process.argv[2], check = (name, f) => { if (only && !name.includes(only)) return; try { console.log("PASS", name, f() ?? ""); } catch (e) { failed++; console.log("FAIL", name, e.message); } };
const swipe = every => { let X = 195, go = 195, next = 0, down = false; return (p, t) => { if (!down) { p.down(X); down = true; } if (t < 0) return; if (t >= next) { next = t + every; go = p.W * (.1 + Math.random() * .8); } X += (go - X) * .25; p.move(X); }; };

for (const [W, H] of [[390, 728], [360, 560], [844, 390]]) for (const lag of [0, 200, 400]) check(`${W}x${H} 延遲 ${lag}：碰到有算、沒碰到不算`, () => {
  let ghost = 0, miss = 0, hit = 0, wrong = 0, early = 0;
  for (const fps of [60, 30, 15]) for (let i = 0; i < 12; i++) {
    const T = table([2, 4, 10][i % 3]), L = food(T.S.g.seed), p = phone(T, "p0", { W, H, lag }); let was, t0 = 0; const took = [];
    const g = round(T, p, { fps, act: swipe(.25 + i % 4 * .2), see(p) {
      if (p.e.g.ph !== "play" || !p.plate) return;
      const t = p.e.elapsed(), k = p.plate.k, left = (W - 360 * k) / 2, plate = p.plate, sy = (H - (W > H * 1.1 ? 0 : 118)) / 520, top = W > H * 1.1 ? 0 : 72, open = p.e.moved;
      if (was && open && !p.over) {
        for (const b of L) {
          if (b.gone || t < b.at) continue;
          const X = left + b.x * 360 * k, y = s => top + (-40 + (s - b.at) * b.v * 520) * sy; let d = Infinity;
          // 接住的當格還貼在盤緣上，下一格不見了才是真的被接走
          const drawn = p.pods.some(o => Math.abs(o.x - X) < .5 && Math.abs(o.y - y(t)) < .5);
          for (let j = 0; j <= 200; j++) { const q = j / 200; d = Math.min(d, gap(b.kind, (X - was.x - (plate.x - was.x) * q) / k, (y(Math.max(b.at, t0 + (t - t0) * q)) - plate.y) / k)); }
          if (!drawn) {
            b.gone = 1; if ((t - b.at) * b.v * 520 > 600) continue;
            const late = b.near <= .05; // 接住的當格會貼到盤緣，位置剛好一樣時才晚一格發現
            took.push([late ? t0 : t, L.indexOf(b), b.kind]); if (!late && d > .05) ghost++; else hit++;
          } else if (b.near < -.05) { b.gone = 1; miss++; } else b.near = d;
        }
      }
      if (t >= p.e.limit()) p.over = 1; was = plate; t0 = t;
    } });
    assert.equal(g.v.p0, p.e.done, "手機顯示 " + p.e.done + " 分，裁判記 " + g.v.p0); assert(!g.idle?.p0);
    if (took.sort((a, b) => a[0] - b[0] || a[1] - b[1]).reduce((n, q) => q[2] === "bean" ? n + 1 : Math.max(0, n - 3), 0) !== p.e.done) wrong++; early += +!!p.e.bad;
  }
  assert(hit > 200, "碰太少 " + hit); assert.deepEqual({ ghost, miss, wrong, early }, { ghost: 0, miss: 0, wrong: 0, early: 0 });
  return `碰到有算 ${hit}，碰到沒算 ${miss}，沒碰到卻算 ${ghost}`;
});

check("手指動，下一格盤子就到，滑過頭回來不黏邊", () => {
  let worst = 0, stuck = 0;
  for (const [W, H] of [[390, 728], [844, 390]]) for (const lag of [0, 400]) {
    const T = table(2), p = phone(T, "p0", { W, H, lag }); let k = 0, X = W / 2, was, wait = 0;
    round(T, p, { act(p, t) { if (!k++) p.down(X); if (t < 0) return; was = p.plate?.x; const d = k % 240 < 120 ? 9 : -9; X += d; p.move(X); p.dir = d; }, see(p) {
      if (p.e.g.ph !== "play" || was === undefined || now >= p.e.g.stop - 20) return; const s = 180 - plateWidth, edge = Math.abs(p.plate.x - W / 2) >= s * p.plate.k - .01, moved = Math.sign(p.plate.x - was) === Math.sign(p.dir);
      if (moved) wait = 0; else if (!edge || Math.sign(p.plate.x - W / 2) !== Math.sign(p.dir)) { wait++; stuck++; } worst = Math.max(worst, wait);
    } });
  }
  assert.equal(stuck, 0); return `最多慢 ${worst} 格，離牆停頓 ${stuck} 格`;
});

// 倒數時就能拖盤子，先擺好位置再等豆子的人也要算
check("倒數先擺好位置，豆子碰到盤子要算", () => {
  let touch = 0, got = 0, blamed = 0;
  for (let i = 0; i < 40; i++) {
    const T = table(4), b = food(T.S.g.seed).find(b => b.kind === "bean"), p = phone(T, "p0"); let k = 0;
    const g = round(T, p, { act(p) { if (++k === 60) p.down(195); if (k > 60 && k < 91) p.move(195 + (b.x - .5) * 390 * (k - 60) / 30); } });
    touch++; if (p.v.score() > 0 || p.e.moved) got++; if (g.idle?.p0) blamed++;
  }
  assert.equal(got, touch, `擺好位置 ${touch} 局，只有 ${got} 局會算分，${blamed} 局被判沒有操作`); return `${got}／${touch} 局有算，被判沒有操作 ${blamed}`;
});
check("只挪一點點，碰到也要算", () => {
  let got = 0; const all = 20;
  for (let i = 0; i < all; i++) {
    const T = table(2), p = phone(T, "p0"); let k = 0;
    round(T, p, { act(p, t) { if (t < 0) return; if (!k++) p.down(195); if (k > 5 && k < 13) p.move(195 + k - 4); } });
    if (p.e.moved) got++;
  }
  assert.equal(got, all, `盤子挪了 8 點，${all} 局只有 ${got} 局會算分`); return `${got}／${all}`;
});
check("沒碰螢幕、只按不拖，仍算沒有操作", () => {
  for (const tap of [0, 1]) { const T = table(4), p = phone(T, "p0"); let k = 0;
    const g = round(T, p, { act(p) { if (tap && k++ % 40 === 0) { p.down(150); p.up(); } if (T.S.g.ph === "play" && now > T.S.g.since + 14000) for (const id of ["p1", "p2", "p3"]) T.act(id, "score", [5, T.S.g.seed, "played", 0], T.S.g.r); } }); assert.equal(g.v.p0, 0); assert(g.lose.includes("p0")); }
});
check("玩到一半重開頁面，分數還在、不算沒有操作", () => {
  let lost = 0, blamed = 0; const all = 12;
  for (let i = 0; i < all; i++) {
    const T = table(2), a = phone(T, "p0"), h = swipe(.3); a.net();
    while (!(T.S.g.ph === "play" && now > T.S.g.since + 8000)) { now += 16; h(a, a.e.g.ph === "play" ? a.e.elapsed() : -1); a.net(); a.step(.016); if (now >= T.dueAt()) T.pump(); }
    const before = a.v.score(); a.v.end(); now += 1500;
    const b = phone(T, "p0"), g = round(T, b); if (g.v.p0 < before - 9 || before && !b.e.moved) lost++; if (before && g.idle?.p0) blamed++;
    const c = phone(T, "p1"); assert(!c.e.moved, "別人的分數接到自己身上");
  }
  assert.equal(lost + blamed, 0, `重開 ${all} 次，${lost} 次分數不見，${blamed} 次被判沒有操作`); return `${all} 次都接回`;
});

// 只量不擋：收分寬限是全部小遊戲共用的 500 毫秒
if (!only || only === "慢網路") for (const lag of [400, 450, 550, 700]) {
  let late = 0; for (let i = 0; i < 10; i++) { const T = table(2), p = phone(T, "p0", { lag }), g = round(T, p, { act: swipe(.3) }); if (g.idle?.p0) late++; }
  console.log(`單程延遲 ${lag} 毫秒：10 局有 ${late} 局來不及交分，被判沒有操作`);
}
// 認真玩：看到的是 0.2 秒前的畫面，手指每秒最多 700 點，瞄不準
const serious = () => {
  let L, X = 195, down, want = 180, next = 0, px = 180;
  return (p, t) => {
    L ||= food(p.e.seed).map(b => ({ ...b, land: b.at + 456 / (520 * b.v) }));
    if (!down) { p.down(X); down = 1; } if (t < 0) return;
    if (t >= next) { next = t + .1; let best = -1e9; const seen = L.filter(b => b.at < t - .2 && b.land > t && b.land < t + 1);
      for (let c = 38; c <= 322; c += 9) { let v = -Math.abs(c - px) * .001; for (const b of seen) { const far = Math.abs(b.x * 360 - c), late = Math.abs(c - px) / 700 > b.land - t; if (far < 62 && !late) v += (b.kind === "bean" ? 1 : -3) * (1.3 - (b.land - t)); else if (b.kind === "chili" && far < 74) v -= 1; } if (v > best) { best = v; want = c; } }
      want = clamp(want + (Math.random() + Math.random() - 1) * 22, 38, 322); }
    const d = clamp(want - px, -700 / 60, 700 / 60); px += d; X += d * 390 / 360; p.move(X);
  };
};
if (!only || only === "平衡") for (const n of [2, 4, 10]) {
  const row = {}, N = 150; let same = 0, share = 0;
  for (const [name, make] of [["認真", serious], ["亂滑", () => swipe(.35)], ["不動", () => noop]]) {
    let lose = 0, sum = 0;
    for (let i = 0; i < N; i++) {
      const T = table(n), p = phone(T, "p0"), act = make(), g0 = T.S.g; let given;
      const g = round(T, p, { act(p, t) { act(p, t); if (T.S.g.ph === "play" && now >= g0.since + 14000 && !given) { given = 1; for (const id of g0.ids.slice(1)) T.act(id, "score", [GAMES.catch.bot(T, g0, id)[1], g0.seed, "played", 0], g0.r); } } });
      sum += g.v.p0; if (g.lose.includes("p0")) lose++; if (name === "認真") { same += +!g.lose.length; share += +(g.lose.length > 1); }
    }
    row[name] = `平均 ${(sum / N).toFixed(1)} 分、喝 ${(lose / N * 100).toFixed(0)}%`;
  }
  console.log(n + " 人，其他人是電腦：", row, `全桌平手 ${(same / N * 100).toFixed(1)}%，並列墊底 ${(share / N * 100).toFixed(1)}%`);
}
process.exit(failed ? 1 : 0);
