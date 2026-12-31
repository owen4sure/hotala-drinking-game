// 搶板凳量測台：真的畫面、真的裁判迴圈、假的時鐘與網路。只給 test/g_seat.mjs 用。
import { Table, freshState } from "../../shared/engine.js";
import { Live } from "../../shared/live.js";
import * as ST from "../../shared/seat.js";
export { ST };
let now = 1e6;
const noop = () => {};
Date.now = () => 1.8e12 + now;
Object.defineProperty(globalThis, "performance", { value: { now: () => now }, configurable: true, writable: true });
const mul = (m, [a, d, e, f]) => [m[0] * a, m[1] * d, m[2] + m[0] * e, m[3] + m[1] * f];
// 只追位移和縮放，夠還原地板、椅子和自己的腳圈畫在哪
function canvas(rec) {
  let m = [1, 1, 0, 0]; const stack = [], grad = () => ({ addColorStop: noop });
  return new Proxy({
    save() { stack.push(m); }, restore() { m = stack.pop() || [1, 1, 0, 0]; },
    translate(a, b) { m = mul(m, [1, 1, a, b]); }, scale(a, b) { m = mul(m, [a, b, 0, 0]); }, setTransform() { m = [1, 1, 0, 0]; },
    drawImage(s, x, y, w) { if (rec && x === -60 && y === -60 && w === 1620) rec.view = m; },
    ellipse(X, Y, a, b, r, s, t) { if (rec && a === 20 && b === 16 && t === Math.PI) rec.me = [X, Y, m[2] + m[0] * X, m[3] + m[1] * Y]; },
    fillText(t) { rec?.text.push(String(t)); },
    measureText: () => ({ width: 40 }), createLinearGradient: grad, createRadialGradient: grad, getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), globalAlpha: 1,
  }, { get: (o, k) => o[k] ?? noop });
}
Object.assign(globalThis, { window: {}, addEventListener: noop, removeEventListener: noop, devicePixelRatio: 1,
  matchMedia: () => ({ matches: false, addEventListener: noop }), localStorage: { getItem: () => null, setItem: noop }, location: { search: "" },
  document: { hidden: true, createElement: () => ({ style: {}, getContext: () => canvas() }), addEventListener: noop } });
const { tag } = await import("../../js/arcade.js"), { FX } = await import("../../js/fx.js");
export const rng = s => () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296;
export const inside = (x, y, s) => Math.hypot((x - s[1]) / ST.SIT, (y - s[2]) / 43) < 1;

export class Desk {
  constructor({ n = 4, rtt = 0, seed = 1, W = 844, H = 390, team = false, fps = 60, jitter = 0 } = {}) {
    now += 1e5; const r = this.rnd = rng(seed); Math.random = rng(seed * 7 + 3);
    Object.assign(this, { rtt, W, H, dt: 1 / fps, jitter, q: [], sent: [], on: {}, up: 0, down: 0, rec: { text: [] }, x: null, me: "p0" });
    const T = this.T = new Table(freshState("room")); T.rnd = n => Math.floor(n * Math.random());
    for (let i = 0; i < n; i++) T.addPlayer("p" + i, "客" + i, [0, 0], i > 0);
    T.act("p0", "lob", "seat"); if (team) T.act("p0", "opt", 1); T.act("p0", "start");
    if (T.S.g.ph === "ready") T.act("p0", "go", null, T.S.g.r);
    this.x = canvas(this.rec);
    const L = this.L = new Live(T, m => this.post("down", () => this.recv(m)), noop); L.schedule = noop;
    const bind = (k, f) => { this.on[k] = f; return noop; }, fx = this.fx = new FX(), self = this; fx.shake = noop;
    this.v = tag({ me: "p0", get g() { return T.S.g; }, W, H, fx, live: () => { if (T.S.g.ph === "play") { self.over = 0; return true; } if (T.S.g.ph !== "end") return false; self.over ||= now; return now - self.over < rtt / 2; }, tune: noop, c: { S: T.S, raw: id => id }, who: noop, on: bind,
      sess: { on: bind, now: Date.now, lag: rtt, live: m => { self.sent.push([now, m]); self.post("up", () => L.w && L.msg("p0", { ...m, r: T.S.g.r })); } },
      el: { getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture: noop } }, 1);
    L.sync(); this.tick = now;
    for (let i = 0; i < 300 && T.S.g.ph === "count"; i++) this.frame();
  }
  get now() { return now; }
  get sat() { return !!this.last.b.find(b => b[0] === "p0")[14]; }
  get w() { return this.L.w; }
  post(k, f) { const at = this[k] = Math.max(this[k], now + this.rtt / 2 + this.jitter * this.rnd()); this.q.push([at, f]); }
  recv(m) { if (m.k !== "seat") return; this.last = m; this.onPacket?.(m); this.on.w(m); }
  touch(type, x, y, id = 1) { this.on[type]({ type, pointerId: id, clientX: x, clientY: y, preventDefault: noop }); }
  // 椅子或地板在螢幕上的哪裡
  px(X, Y) { const [a, d, e, f] = this.rec.view; return [e + a * X, f + d * Y]; }
  frame() {
    const end = now + this.dt * 1000;
    for (;;) {
      const next = this.tick + 1000 / 30; this.q.sort((a, b) => a[0] - b[0]); const at = this.q[0]?.[0] ?? Infinity;
      if (Math.min(next, at) > end) break;
      if (at <= next) { now = Math.max(now, at); this.q.shift()[1](); continue; }
      now = this.tick = next;
      if (this.T.S.g.ph === "count" && this.T.now() >= this.T.S.g.due) { this.T.pump(); this.L.sync(); }
      this.beforeStep?.(); if (this.L.w) this.L.loop();
    }
    now = end; this.rec.text = []; this.fx.step(this.dt); this.v.step(this.x, this.dt, this.W, this.H);
    return this.rec.me;
  }
  // 直接擺好一輪：人和椅子的位置都指定
  stage(ph, { me, others, chairs, pt = 60 } = {}) {
    const w = this.w; w.ph = ph; w.pt = pt; w.pause = 0;
    Object.assign(w.b.p0, me && { x: me[0], y: me[1] }, { mx: 0, my: 0, sit: 0 });
    Object.values(w.b).filter(b => b.id !== "p0").forEach((b, i) => Object.assign(b, { x: others?.[i]?.[0] ?? 1300, y: others?.[i]?.[1] ?? 1300, mx: 0, my: 0, sit: 0, th: 1e9, go: w.round }));
    if (chairs) w.cut = Object.keys(w.b).length - chairs.length;
    w.halt = w.t; for (const b of Object.values(w.b)) b.hs = [[w.t, b.x, b.y]];
    w.st = (chairs || []).map(([x, y]) => ({ i: w.seq++, x, y, by: null, z: 0 }));
    for (let i = 0; i < 60 + this.rtt / 8; i++) this.frame();
  }
  end() { this.v.end(); this.L.stop(); }
}
// 打完一整局。how：tap 點椅、stick 推桿、mash 亂推亂按、idle 不動
export function play(n, rtt, seed, how, opt = {}) {
  const d = new Desk({ n, rtt, seed, jitter: rtt * .1, fps: 60, ...opt }), r = rng(seed * 13 + 5), S = { sits: 0, ghost: 0, robbed: 0, late: 0, shake: 0, wait: [] };
  let plan = 0, goal = 0, seen = new Set(), at = 0, down = 0, prev, phase = "", dir, turn = 0, spot;
  d.onPacket = m => { for (const e of m.e) if (e[0] === "sit") {
    const s = m.s.find(q => Math.abs(q[1] - e[2]) < 2 && Math.abs(q[2] - e[3]) < 2); if (!s) continue;
    // 一格封包加一格畫面走 9 單位，超過才算畫面上沒碰到
    if (e[1] === "p0") { S.sits++; const me = d.rec.me; if (seen.has(s[0])) S.wait.push(d.now - at); else if (Math.hypot((me[0] - s[1]) / (ST.SIT + 9), (me[1] - s[2]) / 52) >= 1) S.ghost++; }
    // 對手（零延遲電腦）坐下的時刻比我畫面碰到早，或差不到一格裁判，是真的慢一步；我早過一格以上才是判錯
    else if (seen.has(s[0])) { const gap = m.at - 1.8e12 - at; if (gap > 34) S.robbed++; else S.late++; opt.rob?.(gap); } } };
  const w = d.w, mine = w.b.p0;
  // 決勝那一下也要等消息走完網路才收
  for (let f = 0, tail = 6 + Math.ceil(rtt * .6 * 60 / 1000); f < 60 * 70 && (!w.end || tail-- > 0); f++) {
    const m = d.last, my = m?.b.find(b => b[0] === "p0"); if (!my || !d.rec.me) { d.frame(); continue; } if (my[6]) break;
    if (phase !== m.p + m.r) { phase = m.p + m.r; plan = d.now + 250 + r() * 150; goal = 0; seen = new Set(); dir = null; }
    if (how === "mash" && d.now > turn) { turn = d.now + 180 + r() * 200; const a = r() * 6.283; if (!down) { d.touch("pointerdown", 100, 300); down = 1; } d.touch("pointermove", 100 + 40 * Math.cos(a), 300 + 40 * Math.sin(a)); if (r() < .5) { d.touch("pointerdown", 782, 325, 2); d.touch("pointerup", 782, 325, 2); } }
    if (m.p === "sit" && !m.pause && !my[14] && (how === "tap" || how === "stick")) {
      const me = d.rec.me, far = s => Math.hypot(s[1] - me[0], s[2] - me[1]), free = m.s.filter(s => !s[4]);
      if (goal && !free.some(s => s[0] === goal)) { goal = 0; plan = d.now + 250; }
      if (!goal && d.now >= plan && free.length) { spot = free.sort((a, b) => far(a) - far(b))[0]; goal = spot[0];
        if (how === "tap") { const [x, y] = d.px(spot[1], spot[2]); d.touch("pointerdown", x, y); d.touch("pointerup", x, y); } else { if (down) d.touch("pointerup", 0, 0); d.touch("pointerdown", 100, 300); down = 1; } }
      const s = free.find(s => s[0] === goal);
      if (s && how === "stick" && !inside(me[0], me[1], s)) { const a = Math.atan2(s[2] - me[1], s[1] - me[0]); d.touch("pointermove", 100 + 40 * Math.cos(a), 300 + 40 * Math.sin(a)); }
    }
    d.frame(); const me = d.rec.me, l = d.last;
    if (l.p === "sit" && !l.pause && !l.b.find(b => b[0] === "p0")[14]) for (const s of l.s) if (!s[4] && inside(me[0], me[1], s) && !seen.has(s[0])) { seen.add(s[0]); at = d.now; }
    // 只算碰到椅子後、坐穩前往回退超過半單位。坐下定位與換目標不算
    if (prev && seen.size && how === "tap" && l.p === "sit" && !l.pause && !l.b.find(b => b[0] === "p0")[14]) { const dx = me[0] - prev[0], dy = me[1] - prev[1], q = Math.hypot(dx, dy); if (dir && seen.has(goal) && dx * dir[0] + dy * dir[1] < -.5) { S.shake++; opt.log?.(f, dx, dy, dir, l, me, goal); } if (q > .3) dir = [dx / q, dy / q]; }
    prev = me.slice();
  }
  // 自己出局後讓電腦打完，看有沒有人坐到最後
  for (let i = 0; i < 30 * 70 && !w.end; i++) { for (const id in w.b) if (id !== "p0") ST.bot(w, id, 1 / 30); ST.step(w, 1 / 30); w.ev.length = 0; }
  S.win = +!mine.down; S.drink = +(mine.rd === 1); S.tie = +(ST.alive(w).length !== 1); d.end(); return S;
}
export const total = (L, k) => L.reduce((a, q) => a + q[k], 0);
