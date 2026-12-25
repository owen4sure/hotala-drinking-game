// 即時對戰的順暢度。用虛擬時間和虛擬網路跑，不受電腦快慢影響。用法：node test/net.mjs
import * as A from "../shared/arena.js";
import { Playout, Walker, between } from "../js/sync.js";
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const lerp = (a, b, k) => a + (b - a) * k;
export function run({ one, jit, secs = 40, seed = 5 }) {
  const R = rng(seed), w = A.newWorld([{ id: "me", f: "shrimp" }, { id: "op", f: "chop" }]), me = w.b.me, op = w.b.op; Object.assign(op, { x: 1100, y: 200 }); Object.assign(me, { x: 300, y: 900 }); w.left = 1e4;
  const q = []; let upT = 0, dnT = 0; const delay = () => one - Math.log(1 - R()) * jit, up = (t, f) => { upT = Math.max(upT, t + delay()); q.push([upT, f]); }, dn = (t, f) => { dnT = Math.max(dnT, t + delay()); q.push([dnT, f]); };
  let P = null, buf = [], N = 0, freeze = 0, jump = 0, prev = null, mine = null, tug = 0, big = 0, ts = 0, tc = 0, errs = [], late = [], slow = 0, SKEW = 123456;
  const play = new Playout();
  const recv = (m, now) => { play.push(m.at, now); buf.push(m); if (buf.length > 40) buf.shift(); const b = m.b[0]; if (!P) P = new Walker(b); play.echo(P.ack(b, now)); if (P.err !== undefined && now > 1500) errs.push(P.err); };
  for (let t = 0; t < secs * 1000; t++) {
    for (let i = 0; i < q.length;) if (q[i][0] <= t) q.splice(i, 1)[0][1](t); else i++;
    if (t >= ts) { const dt = (1000 / 30 + (R() - .5) * 6) / 1000; ts += dt * 1000; const a = t / 900; A.setInput(w, "op", Math.cos(a), Math.sin(a)); op.hp = me.hp = 100; A.step(w, dt); const s = JSON.parse(JSON.stringify({ at: t + SKEW, ...A.snap(w) })); dn(t, now => recv(s, now)); }
    if (t >= tc) {
      const dt = 1 / 60; tc += 1000 / 60; const [mx, my] = [[1, 0], [0, 1], [-1, 0], [0, -1]][Math.floor(t / 700) % 4]; if (!P) continue; const o = P.step(mx, my, t, dt); if (o) up(t, () => A.setInput(w, "me", o.x, o.y, o.n)); if (t < 1500) { play.time(t, dt); continue; }
      const e = A.SPEED / 60; if (mine) { const d = Math.hypot(P.x - mine[0], P.y - mine[1]); if (d > e * 1.9) tug++; big = Math.max(big, d / e); } mine = [P.x, P.y];
      const tm = play.time(t, dt), S = between(buf, tm), a = S.a.b[1], b = S.b.b[1], X = lerp(a[1], b[1], S.k), Y = lerp(a[2], b[2], S.k); late.push(t + SKEW - tm); if (prev) { const d = Math.hypot(X - prev[0], Y - prev[1]); N++; if (d < e * .25) freeze++; if (d > e * 2) jump++; } prev = [X, Y];
    }
  }
  const med = l => l.sort((a, b) => a - b)[l.length >> 1]; return { freeze: freeze / N, jump: jump / N, tug: tug / N, big: +big.toFixed(2), err: +med(errs).toFixed(1), err99: +errs[errs.length * .99 | 0].toFixed(1), late: Math.round(med(late)) };
}
if (process.argv[1].endsWith("net.mjs")) {
  let bad = 0; const p = v => (v * 100).toFixed(1) + "%";
  for (const [n, one, jit] of [["家用 WiFi", 12, 4], ["4G 普通", 30, 18], ["酒吧擠 WiFi", 45, 45]]) { const r = run({ one, jit }); if (r.freeze > .02 || r.jump > .015 || r.tug > .02) bad++; console.log(n, "對手凍住", p(r.freeze), "對手跳動", p(r.jump), "自己被拉動", p(r.tug), "最大一格", r.big + " 倍", "對帳誤差", r.err, "／", r.err99, "對手畫面延遲", r.late + "ms"); }
  console.log(bad ? `有 ${bad} 種網路不順` : "同步順暢"); process.exit(bad ? 1 : 0);
}
