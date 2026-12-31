// 碰杯相撲量測台：真的畫面、真的裁判、雙向延遲。時間全是虛擬的。
export let clock = 1800000000000, seed = 1;
export const noop = () => {};
export const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
export const reseed = n => { seed = n; };
export const setClock = n => { clock = n; };
Math.random = rnd;
Date.now = () => clock;
globalThis.performance = { now: () => clock - 1799999990000 };
const gradient = () => ({ addColorStop: noop });
export const canvas = (own = {}) => new Proxy({ globalAlpha: 1, getTransform: () => ({ a: 1 }), measureText: s => ({ width: String(s).length * 12 }),
  createLinearGradient: gradient, createRadialGradient: gradient, ...own }, { get: (o, k) => o[k] ?? noop });
Object.assign(globalThis, { window: { App: 1 }, matchMedia: () => ({ matches: false }), addEventListener: noop, removeEventListener: noop,
  document: { hidden: true, createElement: () => ({ getContext: () => canvas() }) } });
const { Table, freshState } = await import("../../shared/engine.js");
const { GAMES } = await import("../../shared/games.js");
const { Live } = await import("../../shared/live.js");
const { FX } = await import("../../js/fx.js");
const { sumo } = await import("../../js/arcade.js");

// 開一桌。send 收裁判廣播，回傳已開打的裁判。
export function table(n, send = noop, bots = []) {
  const T = new Table(freshState("room"));
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "客" + i, [0, 0]);
  T.S.host = "p0";
  T.act("p0", "lob", "sumo"); T.act("p0", "opt", 0); T.act("p0", "start");
  GAMES.sumo.tick(T, T.S.g);
  const L = new Live(T, send, noop);
  L.sync(); clearInterval(L.tm);
  for (const p of T.S.players) p.bot = bots.includes(p.id);
  return L;
}
// 一支手機。view 是正式的 sumo 畫面，shown 是每格畫出來的座標。
export function phone(L, me, rtt, o = {}) {
  const on = {}, out = [], inbox = [], words = [], fx = new FX();
  const jit = o.jit ?? (rtt ? 20 : 0), one = () => rtt / 2 + jit * rnd();
  let up = 0, down = 0;
  const bind = (k, f) => { on[k] = f; };
  const e = { me, g: L.T.S.g, fx, W: 844, H: 390, live: () => L.T.S.g.ph === "play", on: bind, who: () => o.actor, raw: 1 / 60, feel: { impact: () => c.felt.push(clock), clock: noop },
    c: { raw: id => id, S: L.T.S }, el: { getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture: noop },
    sess: { on: bind, now: () => clock, get lag() { return rtt + jit; }, live: m => { up = Math.max(up, clock + one()); out.push([up, m]); } } };
  const c = { me, on, e, fx, words, sent: [], hits: [], outs: [], felt: [], shown: null };
  const x = canvas({ fillText: s => words.push(String(s)) }), v = sumo(e);
  c.view = v;
  c.recv = m => { down = Math.max(down, clock + one()); inbox.push([down, JSON.stringify(m)]); };
  c.touch = (type, X, Y, id = 1) => on[type]({ type, pointerId: id, clientX: X, clientY: Y, preventDefault: noop });
  // 推桿方向，沒有就放手
  c.push = (dx, dy) => {
    const d = Math.hypot(dx, dy);
    if (!d) { if (c.held) { c.held = 0; c.touch("pointerup", c.hx, c.hy); } return; }
    if (!c.held) { c.held = 1; c.touch("pointerdown", 150, 270); }
    c.touch("pointermove", c.hx = 150 + dx / d * 40, c.hy = 270 + dy / d * 40);
  };
  c.fire = () => { c.touch("pointerdown", 782, 325, 2); c.touch("pointerup", 782, 325, 2); };
  c.net = () => {
    while (out.length && out[0][0] <= clock) { const [, m] = out.shift(); c.sent.push(m); c.onSend?.(m); if (L.w) L.msg(me, m); }
    while (inbox.length && inbox[0][0] <= clock) {
      const m = JSON.parse(inbox.shift()[1]); c.last = m;
      for (const q of m.e) { if (q[0] === "hit") c.hits.push([clock, q, m, c.shown]); if (q[0] === "out") c.outs.push([clock, q, m, c.shown]); }
      on.w(m);
    }
  };
  c.draw = (dt = 1 / 60) => {
    let p; window.probe = q => { p = q; };
    e.raw = dt; words.length = 0;
    // 和正式外框相同：命中停格只放慢特效時間
    let slow = dt; if (e.freeze) { fx.stop = Math.max(fx.stop || 0, e.freeze / 1000); e.freeze = 0; }
    if (fx.stop > 0) { const s = Math.min(slow, fx.stop); fx.stop -= s; slow -= s * .92; }
    fx.step(slow); v.step(x, dt, 844, 390);
    c.shown = p && p.me ? { t: clock, me: p.me, down: p.down, p: Object.fromEntries([[me, p.me], ...p.op.map(q => [q[0], q.slice(1)])]) } : null;
    return c.shown;
  };
  return c;
}
// 裁判 30 赫茲，手機 60 格。tick 每格呼叫。
export function play(L, phones, tick = noop, max = 3000) {
  for (let i = 0; i < max && L.w; i++) {
    clock += 1000 / 60;
    for (const c of phones) c.net();
    if (!L.w) break;
    if (i % 2 === 0) L.loop();
    tick(i, L.w);
    for (const c of phones) c.draw();
  }
}
