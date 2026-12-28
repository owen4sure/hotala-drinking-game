// 手忙腳亂的規則：十五關迷你任務，全桌同一套題、同一秒出題。
// 座標用一塊 360×430 的檯面，中心是 0,0，手機大小不影響難度。
export const SW = 360, SH = 430, N = 15, INTRO = .85, OUTRO = .5, DOUBLE = 12;
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// 每種任務給的時間倍率：要看清楚再動手的給多一點
const LONG = { open: .85, pour: 1.2, fly: 1, freeze: .8, price: 1.15, fan: 1.1, swipe: .85, catch: 1.15, count: 1.35, wipe: 1.15, odd: 1.25, stop: 1.1 };
export const KINDS = Object.keys(LONG), EASY = ["open", "fly", "fan", "swipe"];
const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function newRush(seed) {
  const r = rng(seed), mix = L => { for (let i = L.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } return L; }, int = n => r() * n | 0;
  // 第一關一定是一看就懂的；前十二關每種各一次，最後三關挑不重複的再來
  const a = EASY[int(EASY.length)], L = [a, ...mix(KINDS.filter(k => k !== a))]; L.push(...mix(L.slice(0, 9)).slice(0, N - L.length));
  let at = .5;
  const T = L.map((k, i) => {
    const hard = i / (N - 1), len = Math.max(1.9, 3.5 - i * .115) * LONG[k], q = { k, i, hard, len, at: at + INTRO, ok: null, when: 0, pts: 0, p: 0 }; at = q.at + len + OUTRO;
    if (k === "pour") { q.lo = .7 + r() * .1; q.hi = q.lo + .17 - hard * .05; q.v = .5 + hard * .32; }
    if (k === "fly") { q.a = r() * 6.28; q.b = r() * 6.28; q.s = 1.5 + hard * 1.7; }
    if (k === "price") { const n = hard > .45 ? 4 : 3, S = new Set; while (S.size < n) S.add((6 + int(30)) * 10); q.n = [...S]; q.low = hard > .3 && r() < .5; q.want = q.n.indexOf(q.low ? Math.min(...q.n) : Math.max(...q.n)); q.d = mix([0, 1, 2, 3, 4]).slice(0, n); }
    if (k === "fan") q.need = Math.round(8 + hard * 4);
    if (k === "swipe") { q.dir = int(4); q.rev = hard > .4 && r() < .6; }
    if (k === "catch") { q.x0 = (r() < .5 ? -1 : 1) * 120; q.x1 = -Math.sign(q.x0) * (62 + r() * 48); q.go = .3 + r() * .15; q.hx = 0; }
    if (k === "count") { q.c = 4 + (hard > .35) + (hard > .75); q.xy = []; for (let t = 0; q.xy.length < q.c && t < 4000; t++) { const p = [(r() - .5) * 270, (r() - .5) * 300 + 10]; if (q.xy.every(o => Math.hypot(o[0] - p[0], o[1] - p[1]) > 92)) q.xy.push(p); } }
    if (k === "wipe") q.need = 820 + hard * 240;
    if (k === "odd") { q.g = hard > .55 ? 4 : 3; q.want = int(q.g * q.g); q.t = int(3); }
    if (k === "stop") { q.c = (r() - .5) * 1.5; q.w = .3 - hard * .1; q.s = 2.3 + hard * 1.8; q.a = r() * 6.28; }
    return q;
  });
  return { T, i: 0, t: 0, score: 0, len: at, down: null, over: false };
}
export const cur = w => w.T[w.i];
export const live = w => { const q = cur(w); return !w.over && q.ok === null && w.t >= q.at && w.t < q.at + q.len; };
// 會動的東西都是時間的函數，慢的手機看到的位置也一樣
export const flyAt = (q, t) => [Math.sin(q.a + t * q.s * 1.25) * 118, Math.sin(q.b + t * q.s * 1.7) * 120 - 5];
export const needle = (q, t) => Math.sin(q.a + t * q.s);
export function cupAt(q, t) { const f = clamp(t / q.len, 0, 1), HAND = 150, TOP = -165; if (f < q.go) return [q.x0 + (q.x1 - q.x0) * (f / q.go) ** 1.4, TOP, 0]; const k = clamp((f - q.go) / .48, 0, 1.3); return [q.x1, TOP + (HAND - TOP) * k * k, k]; }
export const cell = (q, n) => { const s = q.g === 3 ? 108 : 86; return [(n % q.g - (q.g - 1) / 2) * s, ((n / q.g | 0) - (q.g - 1) / 2) * s + 8, s]; };
export const tagAt = (q, n) => q.n.length === 3 ? [[-88, -78], [88, -78], [0, 92]][n] : [[-88, -88], [88, -88], [-88, 88], [88, 88]][n];

function end(w, ok) {
  const q = cur(w); if (q.ok !== null) return; q.ok = ok; q.when = w.t;
  if (ok) { const left = q.k === "freeze" ? 1 : clamp((q.at + q.len - w.t) / q.len, 0, 1); q.pts = rushPoints(q.i, left, w.T[q.i - 1]?.ok === false); w.score += q.pts; }
}
// 把時間推到 t。手機卡住再醒來也會跳到正確的那一關
export function tick(w, t) {
  while (!w.over) {
    const q = cur(w), stop = q.at + q.len, to = Math.min(t, stop), dt = Math.max(0, to - Math.max(w.t, q.at));
    if (q.ok === null && dt > 0) {
      if (q.k === "pour" && w.down) { q.p += dt * q.v; if (q.p > 1.02) { w.t = to; end(w, false); } }
      if (q.k === "catch") { const c = cupAt(q, to - q.at); if (c[2] >= 1) { w.t = to; end(w, Math.abs(c[0] - q.hx) < 52); } }
    }
    if (t < stop) { w.t = Math.max(w.t, t); return; }
    w.t = Math.max(w.t, stop); if (q.ok === null) end(w, q.k === "freeze" || q.k === "pour" && q.p >= q.lo && q.p <= q.hi);
    if (t < stop + OUTRO) { w.t = Math.max(w.t, t); return; }
    w.down = null; if (w.i + 1 < N) w.i++; else { w.over = true; w.t = t; }
  }
}
export function press(w, x, y) {
  const q = cur(w), t = w.t - q.at; if (!live(w)) return; w.down = { x, y, lx: x, ly: y };
  if (q.k === "freeze") end(w, false);
  if (q.k === "fly") { const f = flyAt(q, t); if (Math.hypot(f[0] - x, f[1] - y) < 56) end(w, true); }
  if (q.k === "price") { const n = q.n.findIndex((_, i) => { const p = tagAt(q, i); return Math.abs(p[0] - x) < 82 && Math.abs(p[1] - y) < 80; }); if (n >= 0) { q.pick = n; end(w, n === q.want); } }
  if (q.k === "fan" && ++q.p >= q.need) end(w, true);
  if (q.k === "catch") q.hx = clamp(x, -140, 140);
  if (q.k === "count") { let n = -1, d = 48; q.xy.forEach((p, i) => { const k = Math.hypot(p[0] - x, p[1] - y); if (i >= q.p && k < d) { d = k; n = i; } }); if (n === q.p) { if (++q.p >= q.c) end(w, true); } else if (n > q.p) { q.pick = n; end(w, false); } }
  if (q.k === "odd") for (let n = 0; n < q.g * q.g; n++) { const [X, Y, s] = cell(q, n); if (Math.abs(X - x) <= s / 2 && Math.abs(Y - y) <= s / 2) { q.pick = n; end(w, n === q.want); break; } }
  if (q.k === "stop") { q.pick = needle(q, t); end(w, Math.abs(q.pick - q.c) <= q.w); }
}
export function drag(w, x, y) {
  const q = cur(w), d = w.down; if (!d || !live(w)) return; const dx = x - d.x, dy = y - d.y;
  if (q.k === "open") { q.p = clamp((d.y - y) / 95, 0, 1); if (q.p >= 1) end(w, true); }
  if (q.k === "swipe" && Math.hypot(dx, dy) > 62) { const g = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 1 : 3 : dy > 0 ? 2 : 0; q.pick = g; end(w, g === (q.rev ? (q.dir + 2) % 4 : q.dir)); }
  if (q.k === "catch") q.hx = clamp(x, -140, 140);
  if (q.k === "wipe" && Math.abs(x) < 150 && Math.abs(y) < 140) { q.p += Math.min(70, Math.hypot(x - d.lx, y - d.ly)); if (q.p >= q.need) end(w, true); }
  d.lx = x; d.ly = y;
}
export function lift(w) {
  const q = cur(w), was = w.down; w.down = null; if (!was || !live(w)) return;
  if (q.k === "open") q.p = 0;
  if (q.k === "pour" && q.p >= q.lo) end(w, q.p <= q.hi);
}
export const RUSH_LIMIT = 78000, RUSH_MAX = 360;

export const rushPoints = (i, left, retry) => (10 + Math.ceil(left * 10)) * (i >= DOUBLE ? 2 : 1) + (retry ? 5 : 0);

export function rushBot(T, g) {
  const w = newRush(g.seed), steps = [], skill = 62 + T.rnd(28);
  let score = 0, retry = false;
  for (const q of w.T) {
    const ok = T.rnd(100) < skill - q.hard * 18, left = q.k === "freeze" ? 1 : .15 + T.rnd(65) / 100;
    if (ok) score += rushPoints(q.i, left, retry);
    const time = q.at + q.len * (ok && q.k !== "freeze" ? 1 - left : 1);
    steps.push([Math.round(time * 1000), score, 0, 0, q.i, ok ? 1 : -1]);
    retry = !ok;
  }
  return ["score", score, Math.ceil(w.len * 1000), steps];
}
