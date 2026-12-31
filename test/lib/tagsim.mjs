// 鞭炮鬼抓人的量測桌：真的畫面類別、真的裁判迴圈，中間接一條虛擬網路。
import { Table, freshState } from "../../shared/engine.js";
import { GAMES } from "../../shared/games.js";
import { Live } from "../../shared/live.js";
import * as A from "../../shared/arena.js";
import * as TG from "../../shared/tag.js";

const noop = () => {};
export const time = { now: 1800000000000 };
Date.now = () => time.now;
performance.now = () => time.now - 1799999990000;
const grad = () => ({ addColorStop: noop });
const base = { globalAlpha: 1, getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), measureText: () => ({ width: 32 }), createLinearGradient: grad, createRadialGradient: grad, createPattern: () => null, getImageData: () => ({ data: new Uint8ClampedArray(4) }) };
export const canvas = (more = {}) => new Proxy({ ...base, ...more }, { get: (o, k) => k in o ? o[k] : noop, set: (o, k, v) => (o[k] = v, true) });
const listeners = {};
Object.assign(globalThis, {
  window: globalThis, innerWidth: 844, innerHeight: 390, devicePixelRatio: 1, addEventListener: noop, removeEventListener: noop, Path2D: class {},
  document: { hidden: true, addEventListener: noop, fonts: Object.assign([], { ready: Promise.resolve(), addEventListener: noop, load: async () => [] }), documentElement: { classList: { contains: () => false } }, createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => canvas() }) },
  matchMedia: () => ({ matches: false, addEventListener: noop }), localStorage: { getItem: () => "1", setItem: noop }, location: { search: "", href: "", hostname: "localhost" },
});
const { tag } = await import("../../js/arcade.js");
const { FX } = await import("../../js/fx.js");
export { A, TG, tag, FX, GAMES };
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const foot = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * 74 / 60);

export function open(n, team, seed) {
  const R = rng(seed); Math.random = R;
  const T = new Table(freshState("room"));
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "客" + i, [0, 0]);
  if (!T.act("p0", "lob", "tag")) throw Error("選不到");
  if (team) T.act("p0", "opt", 1);
  if (!T.act("p0", "start")) throw Error(n + " 人開不了局");
  return { T, R };
}

// 避開桌子朝一個方向走
export function steer(x, y, dx, dy, side = 1) {
  A.use(A.TAG_MAP);
  const a = Math.atan2(dy, dx);
  for (const o of [0, .4, -.4, .8, -.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3]) {
    const u = Math.cos(a + o * side), v = Math.sin(a + o * side);
    let ok = true;
    for (const d of [30, 60, 95]) { const X = x + u * d, Y = y + v * d; if (A.inWall(X, Y, A.R * .8) || X < A.R || Y < A.R || X > A.W - A.R || Y > A.H - A.R) { ok = false; break; } }
    if (ok) return [u, v];
  }
  return [Math.cos(a), Math.sin(a)];
}
// 認真玩：身上有炮追最近的對手，沒炮離拿炮的人遠一點。只看畫面上的位置。
export function brain(me, view, R) {
  const p = view.pos[me], hot = view.hot;
  if (hot === me) {
    let best, d = Infinity;
    for (const id in view.pos) if (id !== me && view.tm[id] !== view.tm[me] && !view.blocked.includes(id) && !view.safe[id] && !view.down[id]) { const e = foot(p, view.pos[id]); if (e < d) { d = e; best = view.pos[id]; } }
    if (best) return steer(p[0], p[1], best[0] - p[0], best[1] - p[1]);
    const o = view.pos[view.blocked[0]]; if (o) return steer(p[0], p[1], p[0] - o[0], p[1] - o[1]);
  }
  if (hot && view.tm[hot] !== view.tm[me]) {
    const h = view.pos[hot], d = foot(p, h);
    if (d < 420) { const cx = (750 - p[0]) / 900, cy = (750 - p[1]) / 900; return steer(p[0], p[1], (p[0] - h[0]) / d + cx, (p[1] - h[1]) / d + cy, view.side); }
  }
  return Math.hypot(p[0] - 750, p[1] - 750) > 300 ? steer(p[0], p[1], 750 - p[0], 750 - p[1]) : [0, 0];
}

// 整桌都用真的畫面。回傳換手時各支手機看到的距離、漏判、每格位移。
export function table({ n = 4, team = false, seed = 1, rtt = 0, jit = rtt ? 12 : 0, react = 180, onFrame, secs = 60 }) {
  const { T, R } = open(n, team, seed), g0 = T.S.g, start = time.now;
  const q = []; let seq = 0;
  const post = (c, dir, f) => { const at = c[dir] = Math.max(c[dir], time.now + rtt / 2 + jit * R()); q.push([at, seq++, f]); };
  const out = { pass: 0, far: [], late: [], missed: 0, touches: 0, gaps: [], jump: 0, frames: 0, big: 0, res: null };
  const C = g0.order.map(me => {
    const on = {}, sess = {}, c = { me, up: 0, dn: 0, sent: [], view: null, hist: [], near: {}, open: {}, dir: [0, 0], turn: 0, side: R() < .5 ? 1 : -1 };
    const e = { me, W: 844, H: 390, fx: new FX(noop), feel: { clock: noop, impact: noop }, tune: noop, who: () => null, face: noop, see: false, get g() { return c.g; },
      live: () => c.g.ph === "play" && !c.over, on: (k, f) => on[k] = f, el: { getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture: noop },
      c: { get S() { return { ...T.S, g: c.g }; }, get over() { return c.over; }, raw: id => id, P: id => T.P(id) }, sess: { on: (k, f) => { sess[k] = f; return noop; }, now: () => time.now, live: m => { c.sent.push([time.now, m]); post(c, "up", () => L.msg(me, m)); } } };
    c.g = structuredClone(g0); c.e = e; c.on = on; c.recv = m => sess.w(m); return c;
  });
  const L = new Live(T, m => { const s = JSON.stringify({ r: T.S.g.r, ...m }); for (const c of C) post(c, "dn", () => { const x = JSON.parse(s); c.last = x; if (x.e?.length) c.ev = (c.ev || []).concat(x.e); c.recv(x); }); }, () => {});
  L.schedule = noop;
  for (const c of C) c.v = tag(c.e);
  L.sync();
  let tick = 0, frame = 0, end = 0;
  for (; time.now - start < secs * 1000 && !end;) {
    time.now = start + frame * 1000 / 60; frame++;
    q.sort((a, b) => a[0] - b[0] || a[1] - b[1]); while (q.length && q[0][0] <= time.now) q.shift()[2]();
    if (T.S.g.ph === "count" && T.pump()) { L.sync(); const s = structuredClone(T.S.g); for (const c of C) post(c, "dn", () => { c.g = s; }); }
    if (time.now - start >= tick * 1000 / 30) { tick++; if (L.w) L.loop(); }
    if (T.S.g.ph === "end") { end = 1; break; }
    for (const c of C) {
      c.probe = null; globalThis.probe = p => { c.probe = p; };
      const freeze = c.e.freeze; c.e.raw = 1 / 60; c.v.step(canvas(), 1 / 60, 844, 390); c.e.freeze = 0;
      if (!c.probe || !c.last) continue;
      const pos = { [c.me]: c.probe.me.slice() }; for (const [id, x, y] of c.probe.op) pos[id] = [x, y];
      const rows = c.last.b, view = { t: time.now, pos, hot: rows.find(b => b[18])?.[0], blocked: c.last.blocked || [], side: c.side, tm: {}, safe: {}, down: {}, left: c.last.l };
      for (const b of rows) { view.tm[b[0]] = b[10]; view.safe[b[0]] = b[7]; view.down[b[0]] = b[6]; }
      const was = c.view; c.view = view; c.hist.push(view); if (c.hist.length > 60) c.hist.shift();
      if (was) for (const id in pos) if (!view.down[id] && !was.down[id]) { const d = Math.hypot(pos[id][0] - was.pos[id][0], pos[id][1] - was.pos[id][1]); out.frames++; if (d > A.SPEED * 1.14 / 60 * 3) out.jump++; out.big = Math.max(out.big, d); }
      for (const v of c.ev || []) if (v[0] === "pass" && (v[1] === c.me || v[2] === c.me)) {
        // 換手前六百毫秒到現在，這支手機上腳圈最近的距離
        const o = v[1] === c.me ? v[2] : v[1], d = c.hist.slice(-37).filter((h, i, l) => h.t > (c.since || 0) || i === l.length - 1).map(h => foot(h.pos[c.me], h.pos[o]));
        // 差八以內在手機上不到四點，看起來就是碰到
        out.pass++; out.gaps.push(d.at(-1)); const min = Math.min(...d); if (min >= TG.TOUCH + 8) out.far.push(min - TG.TOUCH);
        const first = d.findIndex(x => x < TG.TOUCH); if (first >= 0) out.late.push((d.length - 1 - first) * 1000 / 60);
        c.open = {}; c.since = time.now;
      } else if (v[0] === "pass" || v[0] === "boom" || v[0] === "lit") { c.open = {}; c.since = time.now; }
      c.ev = [];
      // 畫面上腳圈相碰、裁判也說可以傳，之後一直沒傳
      if (view.hot && view.left > .8) for (const id in pos) {
        if (id === c.me || view.hot !== c.me && view.hot !== id) continue;
        const can = view.tm[id] !== view.tm[c.me] && !view.blocked.includes(id) && !view.blocked.includes(c.me) && !view.safe[id] && !view.safe[c.me] && !view.down[id] && !view.down[c.me];
        if (can && foot(pos[c.me], pos[id]) < TG.TOUCH - 8 && !c.near[id]) { c.near[id] = 1; out.touches++; c.open[id] = time.now; }
        if (foot(pos[c.me], pos[id]) > TG.TOUCH + 6) c.near[id] = 0;
      }
      for (const id in c.open) if (time.now - c.open[id] > rtt + 250) { out.missed++; delete c.open[id]; }
      onFrame?.(c, view, L);
      if (c.g.ph === "play" && (c.turn -= 1000 / 60) <= 0) {
        c.turn = 90 + R() * 70;
        const h = c.hist.findLast(h => time.now - h.t >= react) || c.hist[0], d = brain(c.me, { ...h, side: c.side }, R);
        const y = 250, x = 120, a = Math.atan2(d[1], d[0]) + (R() - .5) * .2, on = d[0] || d[1];
        if (on) { if (!c.held) c.on.pointerdown({ type: "pointerdown", pointerId: 1, clientX: x, clientY: y, preventDefault: noop }); c.held = 1; c.on.pointermove({ pointerId: 1, clientX: x + Math.cos(a) * 40, clientY: y + Math.sin(a) * 40, preventDefault: noop }); }
        else if (c.held) { c.held = 0; c.on.pointerup({ pointerId: 1, clientX: x, clientY: y, preventDefault: noop }); }
      }
    }
  }
  for (const c of C) c.v.end(); L.stop(); time.now += 60000;
  out.res = T.S.g; return out;
}
