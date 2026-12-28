// 即時對戰的順暢度。用虛擬時間和虛擬網路跑，不受電腦快慢影響。用法：node test/net.mjs
import * as A from "../shared/arena.js";
import * as U from "../shared/sumo.js";
import * as TG from "../shared/tag.js";
import * as ST from "../shared/seat.js";
import * as GN from "../shared/gun.js";
import { Playout, Walker, Ring, between, Crowd, Shots } from "../js/sync.js";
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
// 鞭炮鬼抓人：四個人互丟，看手機先走的自己和伺服器差多少、別人的畫面會不會卡
export function chase({ one, jit, secs = 50, seed = 5, map = 0, G = TG }) {
  const R = rng(seed), mk = () => (G.newTag || G.newSeat)(["me", "a", "b", "c"].map((id, i) => ({ id, tm: i, f: "shrimp" })), 0, map, R), q = []; let w = mk(), upT = 0, dnT = 0; const delay = () => one - Math.log(1 - R()) * jit, up = (t, f) => { upT = Math.max(upT, t + delay()); q.push([upT, f]); }, dn = (t, f) => { dnT = Math.max(dnT, t + delay()); q.push([dnT, f]); };
  const play = new Playout(), SK = 98765; let P = null, buf = [], ts = 0, tc = 0, errs = [], mine = null, tug = 0, N = 0, jump = 0, M = 0, prev = {}, cool = 0, my = null, dashes = 0, game = 0, seen = 0;
  const recv = (m, now) => { if (m.g !== seen) { seen = m.g; P = null; buf = []; prev = {}; mine = null; } play.push(m.at, now); buf.push(m); if (buf.length > 40) buf.shift(); const b = m.b.find(r => r[0] === "me"); my = b; if (!P) { P = new Walker(b); P.warp(b[1], b[2]); } P.err = undefined; play.echo(P.ack(b, now)); if (Math.abs(b[19] - (P.b.stun || 0)) > .15 || !b[19]) P.b.stun = b[19]; if (b[14] && G === ST) { P.b.stun = 9; P.b.dash = P.b.vx = P.b.vy = 0; } if (P.err !== undefined && now > 1500) errs.push(P.err); };
  for (let t = 0; t < secs * 1000; t++) {
    for (let i = 0; i < q.length;) if (q[i][0] <= t) q.splice(i, 1)[0][1](t); else i++;
    if (t >= ts) { const dt = (1000 / 30 + (R() - .5) * 6) / 1000; ts += dt * 1000; if (G.done(w)) { w = mk(); game++; } for (const i of ["a", "b", "c"]) G.bot(w, i, dt); G.step(w, dt); const s = JSON.parse(JSON.stringify({ at: t + SK, g: game, ...G.snap(w) })); dn(t, now => recv(s, now)); }
    if (t >= tc) {
      const dt = 1 / 60; tc += 1000 / 60; if (!P) continue; const sat = G === ST && my[14]; if (P.b.stun > 0 && !sat) P.b.stun -= dt; const [mx, my1] = sat ? [0, 0] : [[1, 0], [.7, .7], [0, 1], [-1, 0], [-.7, -.7], [0, -1]][Math.floor(t / 620) % 6], o = P.step(mx, my1, t, dt), W0 = w; if (o) up(t, () => W0 === w && A.setInput(w, "me", o.x, o.y, o.n));
      if ((cool -= dt) <= 0 && !(P.b.stun > 0)) { cool = 4.6; dashes++; const a = Math.atan2(my1, mx); P.b.dash = G.DASH; P.b.da = a; up(t, () => W0 === w && G.dash(w, "me", a)); }
      if (t < 1500) { play.time(t, dt); continue; } const e = A.SPEED / 60, tm = play.time(t, dt), S = between(buf, tm);
      if (mine) { const d = Math.hypot(P.x - mine[0], P.y - mine[1]); M++; if (d > e * (P.b.dash > 0 ? 4 : 3.6)) tug++; } mine = [P.x, P.y];
      for (const b of S.b.b) { if (b[0] === "me") continue; const a = S.a.b.find(r => r[0] === b[0]), X = lerp(a[1], b[1], S.k), Y = lerp(a[2], b[2], S.k), p = prev[b[0]]; if (p) { N++; if (Math.hypot(X - p[0], Y - p[1]) > e * 5.5) jump++; } prev[b[0]] = [X, Y]; }
    }
  }
  errs.sort((a, b) => a - b); return { tug: tug / M, jump: jump / N, err: +errs[errs.length >> 1].toFixed(1), err9: +errs[errs.length * .9 | 0].toFixed(1), dashes, game };
}
// 打擊判定：兩支手機互相射擊，看每次扣血時，畫面上子彈是不是真的碰到人；還有看起來碰到了，伺服器卻說沒中的有多少
export function duel({ one, jit, secs = 90, seed = 5, f = "shrimp", rew = 1, spike = 0, gun, transit, drop, onTouch }) {
  const gg = gun !== undefined, nade = gun === 9, X = gg ? GN : A, R = rng(seed), ids = ["a", "b"], w = gg ? GN.newGun(ids.map((id, i) => ({ id, f, tm: i })), { md: 0, n: 0, map: 1, rnd: R }) : A.newWorld(ids.map(id => ({ id, f })), 0, 0), SK = 55555, q = []; w.left = 1e4; w.caps = [];
  const own = [], times = [], O = { hits: 0, far: 0, old: 0, bend: [], touch: 0, miss: 0, tv: 0, mv: 0, jump: 0, N: 0, freeze: 0 };
  const C = ids.map((me, i) => ({ me, foe: ids[1 - i], up: 0, dn: 0, play: new Playout(), buf: [], P: null, my: null, crowd: new Crowd(), pos: {}, S: new Shots(me, gg ? GN.fly : A.flyShot, A.R), tag: 0, mv: [0, 0], turn: 0, cool: 1 + i * .3, touched: [], confirmed: new Set(), stall: 0 }));
  const delay = transit || (() => one - Math.log(1 - R()) * jit), F = gg ? nade ? { range: GN.NADE.range, rad: GN.NADE.rad, spd: 500 } : GN.GUNS[gun] : A.FIGHTERS[f];
  if (gg) w.goal = 1e9;
  const recv = (c, m, now) => {
    c.play.push(m.at, now); c.buf.push(m); if (c.buf.length > 40) c.buf.shift(); const b = m.b.find(r => r[0] === c.me); c.my = b; if (!c.P) c.P = new Walker(b); if (b[6] > 0) { c.P.warp(b[1], b[2]); c.wasUp = 0; } else { if (!c.wasUp) { c.P.warp(b[1], b[2]); c.wasUp = 1; } c.play.echo(c.P.ack(b, now)); }
    for (const v of m.e) {
      if (gg && v[0] === "s") { if (v[2] === c.me) for (let n = 0; n < 9; n++) c.S.link(v[1] + n, v[7], n); else GN.volley(v[3], v[4], v[5], v[6]).forEach((s, n) => c.S.add(Object.assign(s, { i: v[1] + n, o: v[2] }), m.at)); continue; }
      if (v[0] === "n") { if (v[2] === c.me) c.S.link(v[1], v[7], 0); else c.S.add({ i: v[1], o: v[2], k: "nade", x0: v[3], y0: v[4], x: v[5], y: v[6], T: GN.NADE.T, rad: F.rad }, m.at); }
      if (v[0] === "s") { if (v[2] === c.me) c.S.link(v[1], v[9], v[10]); else c.S.add(v[3] === "l" ? { i: v[1], o: v[2], k: "l", x0: v[4], y0: v[5], x: v[6], y: v[7], T: v[8], rad: F.rad } : { i: v[1], o: v[2], k: v[3], x: v[4], y: v[5], vx: Math.cos(v[6]) * F.spd, vy: Math.sin(v[6]) * F.spd, d: 0, range: F.range, rad: F.rad }, m.at); }
      if (v[0] === "x") c.S.end(v[1], v[2], v[3]);
      if (v[0] === "hit") { const s = c.S.find(r => r.i === v[5]), p = c.pos[v[1]]; if (s && p && !(s.T ? s.dead : s.seen.includes(v[1])) && (s.T ? 1 : Math.hypot(p[0] - s.x, p[1] - s.y) > A.R + F.rad + 12)) O.old++; c.confirmed.add(v[5] + v[1]); c.S.confirm(v, m); }
    }
  };
  for (let t = 0, ts = 0, tc = 0; t < secs * 1000; t++) {
    for (let i = 0; i < q.length;) if (q[i][0] <= t) q.splice(i, 1)[0][1](t); else i++;
    if (t >= ts) { const dt = (1000 / 30 + (R() - .5) * 6) / 1000; ts += dt * 1000; w.caps = []; w.items = []; for (const i of ids) { w.b[i].sc = 0; if (gg) { w.b[i].g = nade ? 0 : gun; w.b[i].am = 9; w.b[i].nd = 0; w.left = 99; } } X.step(w, dt); const s = JSON.stringify({ at: t + SK, ...X.snap(w) }); for (const c of C) { if (spike && R() < spike / 30) c.stall = t + 260; c.dn = Math.max(c.dn, t + delay(), c.stall); if (!drop?.()) q.push([c.dn, now => recv(c, JSON.parse(s), now)]); } }
    if (t >= tc) {
      const dt = 1 / 60; tc += 1000 / 60;
      for (const c of C) {
        if (!c.P) continue; const send = fn => { c.up = Math.max(c.up, t + delay()); if (!drop?.()) q.push([c.up, fn]); }, up = !(c.my[6] > 0), tm = c.play.time(t, dt), S = between(c.buf, tm), a = S.a.b.find(r => r[0] === c.foe), b = S.b.b.find(r => r[0] === c.foe), p0 = c.pos[c.foe];
        c.pos[c.foe] = b[6] > 0 && !c.S.dying(c.foe) ? null : c.crowd.at(c.foe, a, b, S.k, dt); if (p0 && c.pos[c.foe] && t > 2000) { const d = Math.hypot(c.pos[c.foe][0] - p0[0], c.pos[c.foe][1] - p0[1]); O.N++; if (d > A.SPEED / 60 * 3.2 + 9) O.jump++; }
        if (up) { if ((c.turn -= dt) <= 0) { c.turn = .35 + R() * .6; const e = c.pos[c.foe] || [750, 750], d = Math.hypot(e[0] - c.P.x, e[1] - c.P.y), k = Math.atan2(e[1] - c.P.y, e[0] - c.P.x) + (d > F.range * .7 ? (R() - .5) * 1.4 : (R() < .5 ? 1 : -1) * (1.2 + R())); c.mv = [Math.cos(k), Math.sin(k)]; } const o = c.P.step(c.mv[0], c.mv[1], t, dt); if (o) send(() => A.setInput(w, c.me, o.x, o.y, o.n)); }
        c.pos[c.me] = up || c.S.dying(c.me) ? [c.P.x, c.P.y] : null; c.last ||= {}; for (const i of ids) if (c.pos[i]) c.last[i] = c.pos[i]; const e = c.pos[c.foe];
        if (up && e && (c.cool -= dt) <= 0 && c.my[5] > 0 && c.P.b.cd <= 0) { c.cool = .55; const m = c.crowd.m[c.foe], [an, di] = gg ? GN.autoAim({ x: c.P.x, y: c.P.y }, [{ x: e[0], y: e[1], vx: m.vx, vy: m.vy }], F) : A.autoAim({ f, x: c.P.x, y: c.P.y }, [{ x: e[0], y: e[1], vx: m.vx, vy: m.vy }]); if (di < F.range * 1.05) { const tag = ++c.tag, l = c.play.ahead(t) - tm; c.P.b.cd = gg ? GN.CD : A.CD; if (gg) { const L = rew * A.lagOf(l), a1 = Math.round(an * 1e3) / 1e3; if (nade) { c.S.mine(GN.lob(c.P.x, c.P.y, a1, di), tag, 0); send(() => GN.toss(w, c.me, a1, di, tag, L)); } else { GN.volley(gun, c.P.x, c.P.y, a1).forEach((s, n) => c.S.mine(s, tag, n)); send(() => GN.fire(w, c.me, a1, tag, L)); } c.cool = nade ? 1.2 : Math.max(.17, F.cd + .03); } else A.volley(f, c.P.x, c.P.y, an, di).forEach((s, n) => c.S.mine(s, tag, n)); if (!gg) send(() => A.fire(w, c.me, an, di, tag, false, rew * A.lagOf(l))); } }
        for (const [k, s, h] of c.S.step(dt, tm, c.play.ahead(t), ids, id => c.pos[id], (o, id) => o !== id)) {
          if (k === "touch") { (s.times ||= {})[h] = t; if (s.mine) onTouch?.(s,h,t); const r = c.buf[c.buf.length - 1].b.find(r => r[0] === h); if (!r[7] && !(r[6] > 0)) c.touched.push([t, s, h]); }
          if (k === "land") {
            O.hits++;
            const z = s || c.S.find(r => r.i === h.si), p = c.pos[h.id] || c.last[h.id], area = h.replay;
            const touch = z?.times?.[h.id];
            // 已碰過的記原時間。預測落空時，另驗重播那一格的爆炸圈。
            if (area) {
              if (Math.hypot(area.x-area.px, area.y-area.py) > area.r + A.R) O.far++;
            } else if (touch === undefined && (!z || !p || Math.hypot(p[0]-z.x, p[1]-z.y) > A.R + (z.blast || z.rad))) O.far++;
            if (z?.mine && touch !== undefined) own.push(t-touch);
            times.push(t - (touch ?? t));
          }
        }
        c.touched = c.touched.filter(([T, s, h]) => { if (t - T < 700) return true; if (c.buf[c.buf.length - 1].b.find(r => r[0] === h)[6] > 0) return false; /* 同一輪前幾顆就把人打倒了 */ const v = h === c.me; O[v ? "tv" : "touch"]++; if (!c.confirmed.has(s.i + h)) O[v ? "mv" : "miss"]++; return false; });
      }
    }
  }
  for (const c of C) O.bend.push(...c.S.bend); O.bend.sort((a, b) => a - b); const N = O.bend; return { own, times, hits: O.hits, old: O.old / O.hits, far: O.far / O.hits, miss: O.miss / Math.max(1, O.touch), missV: O.mv / Math.max(1, O.tv), bend: Math.round(N[N.length * .9 | 0] || 0), max: Math.round(N[N.length - 1] || 0), jump: O.jump / O.N };
}
// 鬼抓人：鞭炮換手那一刻，兩支手機各自看到兩個人離多遠（扣掉身體，負的就是疊在一起）
// 沿兩人連線量腳圈間距，水平直徑 74，垂直直徑 60。
function footGap(x, y) {
  const d = Math.hypot(x, y);
  return d ? d - d / Math.hypot(x / 74, y / 60) : -60;
}
export function handoff({ one, jit, seed = 1, secs = 120, near = 1 }) {
  const R = rng(seed), ids = ["a", "b", "c"], w = TG.newTag(ids.map(id => ({ id, f: "shrimp", tm: 0 })), false, 0, R); ids.forEach((id, i) => w.b[id].tm = i); const q = [], C = ids.map(me => ({ me, buf: [], play: new Playout(), crowd: new Crowd(), up: 0, dn: 0, pos: {}, turn: 0, mv: [0, 0] })), G = { give: [], get: [] }, delay = () => one + R() * jit; let sv = 0, last = 0, t = 0;
  for (; t < secs * 1000; t += 1000 / 60) {
    q.sort((x, y) => x[0] - y[0]); while (q.length && q[0][0] <= t) q.shift()[1](); w.left = 99; for (const id of ids) { w.b[id].hp = 2; w.b[id].down = 0; }
    if (t - sv >= 1000 / 30) { const dt = (t - sv) / 1000; sv = t; TG.step(w, dt); const s = JSON.stringify({ at: t, ...TG.snap(w) }); for (const c of C) { c.dn = Math.max(c.dn, t + delay()); q.push([c.dn, () => recv(c, JSON.parse(s), c.dn)]); } }
    for (const c of C) { if (!c.P) continue; const dt = 1 / 60, tm = c.play.time(t, dt); if (tm === null) continue; const S = between(c.buf, tm), was = { ...c.pos }; for (const id of ids) if (id !== c.me) { const a = S.a.b.find(r => r[0] === id), b = S.b.b.find(r => r[0] === id); c.pos[id] = near ? c.crowd.near(id, a, b, S.k, dt, [c.P.x, c.P.y], (c.play.ahead(t) - tm) / 1000) : c.crowd.at(id, a, b, S.k, dt); }
      for (const id of ids) if (was[id] && c.pos[id]) { const d = Math.hypot(c.pos[id][0] - was[id][0], c.pos[id][1] - was[id][1]); G.n = (G.n || 0) + 1; if (d > 14) G.j = (G.j || 0) + 1; G.mx = Math.max(G.mx || 0, d); } const b = w.b[c.me]; let k = null; for (const id of ids) if (id !== c.me && c.pos[id]) { const d = Math.hypot(c.pos[id][0] - c.P.x, c.pos[id][1] - c.P.y); if (!k || d < k[1]) k = [id, d]; } if ((c.turn -= dt) <= 0 && k) { c.turn = .12 + R() * .2; const e = c.pos[k[0]], a = Math.atan2(e[1] - c.P.y, e[0] - c.P.x) + (R() - .5) * .5, s = c.my[18] ? 1 : k[1] < 330 && c.buf.at(-1).b.find(r => r[0] === k[0])[18] ? -1 : 0; c.mv = s ? [Math.cos(a) * s + (s < 0 ? (750 - c.P.x) / 900 : 0), Math.sin(a) * s + (s < 0 ? (750 - c.P.y) / 900 : 0)] : [(750 - c.P.x) / 600, (750 - c.P.y) / 600]; }
      const o = c.P.step(c.mv[0], c.mv[1], t, dt); if (o) { c.up = Math.max(c.up, t + delay()); q.push([c.up, () => A.setInput(w, c.me, o.x, o.y, o.n)]); } }
  }
  function recv(c, m, now) { c.play.push(m.at, now); c.buf.push(m); if (c.buf.length > 40) c.buf.shift(); const b = m.b.find(r => r[0] === c.me); c.my = b; if (!c.P) c.P = new Walker(b); c.play.echo(c.P.ack(b, now)); c.P.b.hold = b[18]; if (Math.abs(b[19] - c.P.b.stun) > .15 || !b[19]) c.P.b.stun = b[19]; for (const v of m.e) if (v[0] === "pass" && (v[1] === c.me || v[2] === c.me)) { const o = v[1] === c.me ? v[2] : v[1]; if (c.pos[o]) (v[1] === c.me ? G.give : G.get).push(footGap(c.pos[o][0] - c.P.x, c.pos[o][1] - c.P.y)); } }
  const f = L => { L.sort((a, b) => a - b); return [L.length, Math.round(L[L.length >> 1]), Math.round(L[L.length * .9 | 0])]; }; return { give: f(G.give), get: f(G.get), jump: (G.j || 0) / G.n };
}
if (process.argv[1].endsWith("net.mjs")) {
  let bad = 0; const p = v => (v * 100).toFixed(1) + "%";
  for (const map of [0, 1, 2]) for (const [n, one, jit] of [["家用 WiFi", 12, 4], ["4G 普通", 30, 18], ["酒吧擠 WiFi", 45, 45]]) { const r = run({ one, jit, map }); if (r.freeze > .02 || r.jump > .015 || r.tug > .02) bad++; console.log(A.MAPS[map].n, n, "對手凍住", p(r.freeze), "（另有真的被牆擋住", p(r.wall) + "）", "對手跳動", p(r.jump), "自己被拉動", p(r.tug), "最大一格", r.big + " 倍", "對帳誤差", r.err, "／", r.err99, "對手畫面延遲", r.late + "ms"); }
  for (const tb of [0, 1, 2, 3]) for (const [n, one, jit] of [["家用 WiFi", 12, 4], ["4G 普通", 30, 18], ["酒吧擠 WiFi", 45, 45]]) { const r = ring({ one, jit, tb }); if (r.jump > .01 || r.err > 20 || r.lost > r.sent * .08) bad++; console.log(U.TABLES[tb].n, n, "瞬移", p(r.jump), "最大一格", r.big, "自己對帳誤差", r.err, "／九成在", r.err9, "以內，沒算到的衝刺", r.lost + "/" + r.sent); }
  for (const map of [0, 1, 2]) for (const [n, one, jit] of [["家用 WiFi", 12, 4], ["4G 普通", 30, 18], ["酒吧擠 WiFi", 45, 45]]) { const r = chase({ one, jit, map }); if (r.tug > .02 || r.jump > .01 || r.err > 12) bad++; console.log("鞭炮", A.MAPS[map].n, n, "自己被拉動", p(r.tug), "別人跳動", p(r.jump), "對帳誤差", r.err, "／九成在", r.err9, "以內"); }
  for (const map of [0, 1, 2]) for (const [n, one, jit] of [["家用 WiFi", 12, 4], ["4G 普通", 30, 18], ["酒吧擠 WiFi", 45, 45]]) { const r = chase({ one, jit, map, G: ST }); if (r.tug > .02 || r.jump > .01 || r.err > 12) bad++; console.log("板凳", A.MAPS[map].n, n, "自己被拉動", p(r.tug), "別人跳動", p(r.jump), "對帳誤差", r.err, "／九成在", r.err9, "以內"); }
  // 看到碰到才扣血：每種攻擊在三種網路下互打
  for (const [t, q] of [["蝦兵", { f: "shrimp" }], ["竹筷俠", { f: "chop" }], ["酒瓶仔", { f: "bottle" }], ["瓶蓋槍", { gun: 0 }], ["散彈", { gun: 1 }], ["沖天炮", { gun: 3 }], ["手榴彈", { gun: 9 }]]) for (const [n, one, jit, spike] of [["家用 WiFi", 12, 4, 0], ["4G 普通", 30, 18, 0], ["斷斷續續", 30, 18, .25]]) { const r = duel({ one, jit, spike, secs: 45, ...q }); if (r.far > (n === "斷斷續續" ? .06 : .025) || r.jump > .01) bad++; console.log("打擊", t, n, "打中", r.hits, "沒碰到就扣血", p(r.far), "碰到沒扣", p(r.miss), "子彈最多彎", r.max + "px"); }
  for (const [n, one, jit] of [["家用 WiFi", 12, 4], ["4G 普通", 30, 18], ["酒吧擠 WiFi", 60, 40]]) { const r = handoff({ one, jit, secs: 90 }); if (r.get[1] > 8 || r.give[1] < -22 || r.jump > .01) bad++; console.log("換手", n, r.give[0], "次，追的人看到的縫", r.give[1], "被追的人", r.get[1], "／九成", r.get[2], "跳動", p(r.jump)); }
  console.log(bad ? `有 ${bad} 種網路不順` : "同步順暢"); process.exit(bad ? 1 : 0);
}
