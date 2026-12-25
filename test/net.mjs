// 即時對戰的順暢度。用虛擬時間和虛擬網路跑，不受電腦快慢影響。用法：node test/net.mjs
import * as A from "../shared/arena.js";
import * as U from "../shared/sumo.js";
import { Playout, Walker, Ring, between } from "../js/sync.js";
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const lerp = (a, b, k) => a + (b - a) * k;
export function run({ one, jit, secs = 40, seed = 5, map = 0 }) {
  const R = rng(seed), w = A.newWorld([{ id: "me", f: "shrimp" }, { id: "op", f: "chop" }], 0, map), me = w.b.me, op = w.b.op; Object.assign(op, { x: 1100, y: 200 }); Object.assign(me, { x: 300, y: 900 }); w.left = 1e4;
  const q = []; let upT = 0, dnT = 0; const delay = () => one - Math.log(1 - R()) * jit, up = (t, f) => { upT = Math.max(upT, t + delay()); q.push([upT, f]); }, dn = (t, f) => { dnT = Math.max(dnT, t + delay()); q.push([dnT, f]); };
  let P = null, buf = [], N = 0, freeze = 0, jump = 0, prev = null, mine = null, tug = 0, big = 0, ts = 0, tc = 0, errs = [], late = [], real = [], wall = 0, SKEW = 123456;
  const play = new Playout();
  const recv = (m, now) => { play.push(m.at, now); buf.push(m); if (buf.length > 40) buf.shift(); const b = m.b[0]; if (!P) P = new Walker(b); play.echo(P.ack(b, now)); if (P.err !== undefined && now > 1500) errs.push(P.err); };
  for (let t = 0; t < secs * 1000; t++) {
    for (let i = 0; i < q.length;) if (q[i][0] <= t) q.splice(i, 1)[0][1](t); else i++;
    if (t >= ts) { const dt = (1000 / 30 + (R() - .5) * 6) / 1000; ts += dt * 1000; const a = t / 900; A.setInput(w, "op", Math.cos(a), Math.sin(a)); op.hp = me.hp = 100; A.step(w, dt); real.push([t + SKEW, op.x, op.y]); const s = JSON.parse(JSON.stringify({ at: t + SKEW, ...A.snap(w) })); dn(t, now => recv(s, now)); }
    if (t >= tc) {
      const dt = 1 / 60; tc += 1000 / 60; const [mx, my] = [[1, 0], [0, 1], [-1, 0], [0, -1]][Math.floor(t / 700) % 4]; if (!P) continue; const o = P.step(mx, my, t, dt); if (o) up(t, () => A.setInput(w, "me", o.x, o.y, o.n)); if (t < 1500) { play.time(t, dt); continue; }
      const e = A.SPEED / 60; if (mine) { const d = Math.hypot(P.x - mine[0], P.y - mine[1]); if (d > e * 1.9) tug++; big = Math.max(big, d / e); } mine = [P.x, P.y];
      const tm = play.time(t, dt), S = between(buf, tm), a = S.a.b[1], b = S.b.b[1], X = lerp(a[1], b[1], S.k), Y = lerp(a[2], b[2], S.k); late.push(t + SKEW - tm); if (prev) { const d = Math.hypot(X - prev[0], Y - prev[1]); N++; if (d < e * .25) { let i = real.length - 1; while (i > 1 && real[i - 1][0] >= tm) i--; const [r, q] = [real[i - 1], real[i]]; if (Math.hypot(q[1] - r[1], q[2] - r[2]) / (q[0] - r[0]) * 1000 / 60 < e * .3) wall++; else freeze++; } if (d > e * 2) jump++; } prev = [X, Y];
    }
  }
  const med = l => l.sort((a, b) => a - b)[l.length >> 1]; return { freeze: freeze / N, wall: wall / N, jump: jump / N, tug: tug / N, big: +big.toFixed(2), err: +med(errs).toFixed(1), err99: +errs[errs.length * .99 | 0].toFixed(1), late: Math.round(med(late)) };
}
// 碰杯相撲：四個杯子一直撞，看手機先算的結果和伺服器差多少、畫面有沒有瞬移
export function ring({ one, jit, secs = 58, seed = 5, tb = 0 }) {
  const R = rng(seed), w = U.newRing(["me", "a", "b", "c"].map((id, i) => ({ id, tm: i })), rng(9), tb), q = []; let upT = 0, dnT = 0; const delay = () => one - Math.log(1 - R()) * jit, up = (t, f) => { upT = Math.max(upT, t + delay()); q.push([upT, f]); }, dn = (t, f) => { dnT = Math.max(dnT, t + delay()); q.push([dnT, f]); };
  const G = new Ring("me"), SKEW = 123456, errs = [], prev = {}; let ts = 0, tc = 0, acc = 0, n = 0, jump = 0, N = 0, big = 0, go = 0, lost = 0, sent = 0, cool = 0, e0 = [];
  for (let t = 0; t < secs * 1000; t++) {
    for (let i = 0; i < q.length;) if (q[i][0] <= t) q.splice(i, 1)[0][1](t); else i++;
    if (t >= ts) { const dt = (1000 / 30 + (R() - .5) * 6) / 1000; ts += dt * 1000; for (const i of ["a", "b", "c"]) U.bot(w, i, dt); for (acc += dt; acc >= U.DT; acc -= U.DT) U.step(w, U.DT); e0.push(...w.ev); if (++n % 3 === 0 || w.ev.length) { const s = JSON.parse(JSON.stringify({ at: t + SKEW - Math.round(acc * 1000), ...U.snap(w) })); dn(t, now => { G.play.echo(one * 2 + jit * 2); G.err = undefined; G.push(s, now); if (G.err !== undefined && now > 2000) errs.push(G.err); }); } }
    if (t >= tc) {
      tc += 1000 / 60; if (!G.w) continue; G.step(1 / 60, t); const b = G.w.b.me; if (t > 1500 && b && !(b.down > 0) && (cool -= 1 / 60) <= 0) { cool = 1; const o = Object.values(G.w.b).filter(x => x !== b && !(x.down > 0))[0], far = Math.hypot(b.x, b.y) > 230, a = far || !o ? Math.atan2(-b.y, -b.x) : Math.atan2(o.y - b.y, o.x - b.x), m = G.dash(a, .6, t); if (m) { sent++; up(t, () => { if (!U.dash(w, "me", m.a, m.p, m.n)) lost++; }); } }
      for (const id in G.w.b) { const p = G.at(id), dn = G.w.b[id].down > 0, o = prev[id]; if (o && !o[2] && !dn) { const d = Math.hypot(p[0] - o[0], p[1] - o[1]); N++; if (d > U.V1 / 60 * 1.6) jump++; big = Math.max(big, d); } prev[id] = [...p, dn]; }
    }
  }
  errs.sort((a, b) => a - b); return { jump: jump / N, big: Math.round(big), err: +errs[errs.length >> 1].toFixed(1), err9: +errs[errs.length * .9 | 0].toFixed(1), lost, sent };
}
if (process.argv[1].endsWith("net.mjs")) {
  let bad = 0; const p = v => (v * 100).toFixed(1) + "%";
  for (const map of [0, 1, 2]) for (const [n, one, jit] of [["家用 WiFi", 12, 4], ["4G 普通", 30, 18], ["酒吧擠 WiFi", 45, 45]]) { const r = run({ one, jit, map }); if (r.freeze > .02 || r.jump > .015 || r.tug > .02) bad++; console.log(A.MAPS[map].n, n, "對手凍住", p(r.freeze), "（另有真的被牆擋住", p(r.wall) + "）", "對手跳動", p(r.jump), "自己被拉動", p(r.tug), "最大一格", r.big + " 倍", "對帳誤差", r.err, "／", r.err99, "對手畫面延遲", r.late + "ms"); }
  for (const tb of [0, 1, 2, 3]) for (const [n, one, jit] of [["家用 WiFi", 12, 4], ["4G 普通", 30, 18], ["酒吧擠 WiFi", 45, 45]]) { const r = ring({ one, jit, tb }); if (r.jump > .01 || r.err > 20 || r.lost > r.sent * .08) bad++; console.log(U.TABLES[tb].n, n, "瞬移", p(r.jump), "最大一格", r.big, "自己對帳誤差", r.err, "／九成在", r.err9, "以內，沒算到的衝刺", r.lost + "/" + r.sent); }
  console.log(bad ? `有 ${bad} 種網路不順` : "同步順暢"); process.exit(bad ? 1 : 0);
}
