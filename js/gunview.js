// 瓶蓋槍戰的畫面。子彈真的碰到人才演扣血，判定交給 sync.js 的 Shots
import { arrows, edgeMarks, teamMark, tagLayout, TAU, clamp, lerp, sprite, put, shade, rr, ell, txt, label, BODY } from "./fx.js";
import { nextShot, Playout, Walker, Shots, Crowd, between } from "./sync.js";
import { sfx, buzz } from "./audio.js";
import { teamName } from "../shared/engine.js";
import { poseS, tvName, frameArena, arenaLabels, scoreStrip, tvSides } from "./arcade.js";
import * as A from "../shared/arena.js";
import * as G from "../shared/gun.js";
import * as Q from "./gunart.js";
const INK = "#2a1610", COL = ["#2f7fd0", "#e0321f", "#2f9e5b"], LIT = ["#7dbdf5", "#ff8a70", "#7fdca4"], STREAK = ["", "", "二連倒", "三連倒", "四連倒", "擋不住了"];
const out = (x, w = 3, c = INK) => { x.strokeStyle = c; x.lineWidth = w; x.lineJoin = x.lineCap = "round"; x.stroke(); };
const lerpA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const BUL = { cap: Q.capB, soda: Q.sodaB, stick: Q.stickB, rocket: Q.rocketB, foam: Q.foamB };
const SND = [["shoot", .7], ["cap"], ["snipe"], ["rocket"], ["foam"]];
const soupS = () => sprite("gun:soup", 64, 60, x => { ell(x, 0, 16, 25, 9); x.fillStyle = "rgba(20,5,0,.35)"; x.fill(); x.beginPath(); x.moveTo(-24, -4); x.quadraticCurveTo(-20, 19, 0, 19); x.quadraticCurveTo(20, 19, 24, -4); x.closePath(); x.fillStyle = "#f4efe2"; x.fill(); out(x, 3); ell(x, 0, -4, 24, 10); x.fillStyle = "#8d2318"; x.fill(); out(x, 3); for (const [a, b] of [[-10, -5], [0, -8], [9, -4], [-2, -1]]) { ell(x, a, b, 4, 2.6); x.fillStyle = "#c4473a"; x.fill(); } rr(x, -3, 4, 6, 11, 1); x.fillStyle = "#e0321f"; x.fill(); rr(x, -5.500, 6.500, 11, 6, 1); x.fill(); });

export function gun(e) {
  const plates = arenaLabels(e,G.HP), placeMark=tagLayout();
  const fx = e.fx, me = e.me, map = e.g.map || 0, md = e.g.md || 0, nt = e.g.nt || 0, mode = G.MODES[md], floor = Q.gunFloor(map), buf = [], play = new Playout(), crowd = new Crowd(), shots = new Shots(me, G.fly, A.R), key = {}, move = {}, hurtT = {}, late = [], feed = [], born = {}, seenAt = {}, rec = {}; A.use(G.GMAP + map);
  const WL = A.MAP.w, wallS = WL.map((w, i) => Q.gunWall(w, i)), BS = nt ? G.bases(nt) : [], raw = id => e.c.raw(id), tn = i => i === 2 ? "綠隊" : teamName(e.c.S, i);
  let P = null, my = null, joy = null, aim = null, tap = null, nad = null, mouse = null, cam = { x: A.W / 2, y: A.H / 2 }, look = [0, 0], T = 0, face = 0, left = mode.t, sc = [], zone = null, bomb = null, items = [], tag = 0, pend = [], down = 0, wasUp = false, lag = 0, next = 0, ndAt = 0, tossT = -1e4, dry = 9, banner = null, kick = [0, 0], killer = null, broken = {}, over = 0, sup = 0, mine = 0, rush = 0;
  const rows = () => buf[buf.length - 1]?.b || [], body = id => rows().find(q => q[0] === id), tm = id => body(id)?.[10], my0 = () => my ? my[10] : -1, live = m => e.sess.live(m), gi = () => my ? my[14] : 0;
  const ammo = () => my ? my[5] - pend.length : 0, at = id => id === me && P && !down ? [P.x, P.y] : move[id] ? [move[id].x, move[id].y] : (q => q ? [q[1], q[2]] : [0, 0])(body(id));
  const col = (b, lit) => nt ? (lit ? LIT : COL)[b[10]] : b[0] === me ? "#ffcf33" : lit ? "#ff8a70" : "#e0321f", say = (t, s, l = 1.8) => { banner = { t, s, l }; };
  const apply = m => {
    if (m.k !== "gun") return; const now = performance.now(); play.push(m.at, now); buf.push(m); if (buf.length > 40) buf.shift(); if (m.i) { for (const c of m.i) born[c[0]] ??= T; items = m.i; } if (left > G.RUSH && m.l <= G.RUSH && m.l > 0) { rush = 1; sfx("go"); say("最後二十秒", md === 0 && nt ? "放倒一個算兩分" : "撐住", 2); } left = m.l; sc = m.sc; zone = m.z || null; bomb = m.m || null;
    const b = m.b.find(q => q[0] === me); if (b) { my = b; if (now > tossT + 700) ndAt = now + b[13] * 1000; if (!P) { P = new Walker(b); cam = { x: b[1], y: b[2] }; face = Math.atan2(A.H / 2 - b[2], A.W / 2 - b[1]); } down = b[6]; if (down > 0) { P.warp(b[1], b[2]); wasUp = false; pend = []; tap = null; } else { if (!wasUp) { P.warp(b[1], b[2]); wasUp = true; } play.echo(P.ack(b, now)); } pend = pend.filter(p => p > b[15]); }
    let last = null; for (const v of m.e) {
      if (v[0] === "s") { if (v[2] === me) for (let n = 0; n < 9; n++) shots.link(v[1] + n, v[7], n); else { G.volley(v[3], v[4], v[5], v[6]).forEach((s, n) => shots.add(Object.assign(s, { i: v[1] + n, o: v[2] }), m.at)); late.push([m.at, ["snd", v[2], v[3], v[6]]]); } }
      else if (v[0] === "n") { if (v[2] === me) shots.link(v[1], -v[7], 0); else { shots.add({ i: v[1], o: v[2], k: "nade", x0: v[3], y0: v[4], x: v[5], y: v[6], T: G.NADE.T, rad: G.NADE.rad }, m.at); late.push([m.at, ["snd", v[2], 9]]); } }
      else if (v[0] === "x") shots.end(v[1], v[2], v[3]); else if (v[0] === "hit") last = shots.confirm(v, m); else if (v[0] === "ko" && last?.id === v[1]) last.ko = v; else if (v[0] === "boom") { if (!shots.find(s => s.i === v[3])) late.push([m.at, ["blow", v[1], v[2], v[4]]]); } else if (v[1] === me || v[0] === "win" || v[0] === "time") event(v); else late.push([m.at, v]);
    }
  };
  const boomFx = (X, Y, r = 110) => { fx.ring(X, Y, r * 1.08, "#fff6dc", .34, 15); fx.ring(X, Y, r * .7, "#ff9a3c", .28, 20); fx.burst(X, Y, 20, { c: ["#fff6dc", "#f5b83a", "#ff7a4a"], v: r * 3, l: .45, s: 11 }); fx.burst(X, Y, 8, { k: "smoke", c: "#e9d9c0", v: 120, s: 26, l: .7 }); fx.burst(X, Y, 10, { k: "tri", c: ["#d5261c", "#ffcf33"], v: r * 3.2, l: .55, s: 9 }); const d = P ? Math.hypot(P.x - X, P.y - Y) : 600; if (d < 900) sfx("smash"); if (d < 420) fx.shake(d < 160 ? 12 : 6); };
  const flash = (X, Y, a, g) => { const s = [1, 1.5, 1.7, 1.9, .5][g] || 1; if (g !== 4) fx.burst(X + Math.cos(a) * 58, Y + Math.sin(a) * 58 - 6, 5, { c: ["#fff6dc", "#ffcf33"], v: 190 * s, l: .14, s: 6 * s, a, w: .8 }); };
  const event = v => {
    const [k, i] = v;
    if (k === "snd") { const [X, Y] = at(i), d = P ? Math.hypot(P.x - X, P.y - Y) : 300; seenAt[i] = T; rec[i] = 1; if (v[2] === 9) { if (d < 800) sfx("throw"); return; } flash(X, Y, v[3], v[2]); if (d < 850) sfx(...(SND[v[2]] || SND[0])); }
    if (k === "blow") boomFx(v[1], v[2], v[3]);
    if (k === "hit") { const [X, Y] = at(i), big = v[2] >= 28, mineD = v[4] === me; hurtT[i] = .14; fx.burst(X, Y, big ? 13 : 6, { c: ["#fff", "#ffd23f", "#ff7a4a"], v: 320, l: .28, s: 6, a: v[3], w: 1.5 }); if (big) fx.ring(X, Y, 60, "#fff", .16, 8); if (mineD || i === me || big) fx.pop(String(v[2]), X + (Math.random() - .5) * 30, Y - 48, i === me ? "#ff8a70" : mineD ? "#ffe27a" : "#fff", big ? 40 : 26); if (i === me) { e.feel?.impact(true); fx.shake(big ? 13 : 5); kick = [Math.cos(v[3]) * (big ? 14 : 6), Math.sin(v[3]) * (big ? 14 : 6)]; buzz(big ? 40 : 18); sfx("hit"); } else if (mineD) { e.feel?.impact(false); sup = 1; if (big) fx.shake(5); buzz(8); sfx("hit"); } }
    if (k === "ko") { const [X, Y] = at(i), by = v[2]; fx.burst(X, Y, 30, { c: ["#fff", "#ffd23f", "#ff7a4a", "#d5261c"], v: 440, l: .65, s: 10 }); fx.burst(X, Y, 10, { k: "smoke", c: "#fff3dc", v: 150, s: 26, l: .7 }); fx.ring(X, Y, 125, "#fff", .4, 12); sfx("ko"); feed.unshift({ a: by, b: i, g: v[4], streak: by === me && STREAK[Math.min(5, v[3])], l: 3.6 }); feed.length = Math.min(4, feed.length); if (i === me) { killer = by || "bomb"; fx.shake(20); fx.stop = .09; buzz([60, 30, 90]); } if (by === me) { mine = 1; fx.shake(11); fx.stop = .06; buzz([40, 20, 60]); } }
    if (k === "item") { const [, , c, X, Y] = v; items = items.filter(q => q[2] !== X || q[3] !== Y); fx.ring(X, Y, 70, "#ffcf33", .35, 9); fx.burst(X, Y, 10, { c: ["#ffcf33", "#fff"], v: 250, l: .4, s: 7 }); if (i === me) { sfx("perfect", 5); buzz([15, 25, 35]); pend = []; fx.pop(c ? G.GUNS[c].n : "補血", X, Y - 58, "#ffcf33", 34); } }
    if (k === "out" && i === me) { fx.pop("打光了，換回瓶蓋槍", P?.x || 0, (P?.y || 0) - 84, "#fff3dc", 20); pend = []; sfx("tick"); }
    if (k === "up") { const [X, Y] = at(i); fx.ring(X, Y, 90, nt ? LIT[tm(i)] : "#ffcf33", .5, 8); if (i === me) { sfx("join"); killer = null; } }
    if (k === "zone") { say("圈換位置了", "跟著箭頭走", 1.8); sfx("whoosh"); }
    if (k === "own") { sfx("ding"); if (nt && zone) { fx.ring(zone[0], zone[1], G.ZONE_R, LIT[i], .5, 14); fx.pop(`${tn(i)}佔住`, zone[0], zone[1] - 40, LIT[i], 30); } }
    if (k === "grab") { sfx("ding"); say(i === me ? "鞭炮在你身上" : `${raw(i)}撿到鞭炮`, i === me ? "拿去別隊的主桌" : tm(i) === my0() ? "掩護他" : "攔住他", 1.7); }
    if (k === "lit") { const t = v[2]; sfx("bomb"); buzz([40, 40, 40]); say(`${tn(t)}主桌點著了`, t === my0() ? "快回去拆" : tm(i) === my0() ? "守住，別讓他們拆" : "", 2); fx.shake(8); }
    if (k === "safe") { const [X, Y] = BS[v[2]]; sfx("perfect", 6); say(`${raw(i)}拆掉了`, "", 1.6); fx.ring(X, Y, 120, "#fff", .5, 12); }
    if (k === "back") say("鞭炮回到中間", "", 1.2);
    if (k === "bang") { const [, X, Y, , t] = v; broken[t] = T; for (let n = 0; n < 5; n++) boomFx(X + Math.cos(n * 1.26) * 70, Y + Math.sin(n * 1.26) * 60, 150); fx.ring(X, Y, G.BLAST, "#fff", .6, 26); fx.shake(26); fx.stop = .1; buzz([90, 40, 160]); sfx("boom"); say(`${tn(t)}主桌炸了`, "加兩分", 2); }
    if (k === "win") { over = 1; sfx("cheer"); say(nt ? `${tn(i)}贏了` : `${raw(rows().find(b => b[10] === i)?.[0])}贏了`, "", 9); } if (k === "time") { over = 1; sfx("slam"); say("時間到", "", 9); }
  };
  const foes = () => rows().filter(o => o[10] !== my0() && !o[6] && !o[7]).map(o => { const z = move[o[0]]; return { id:o[0], x: z?.x ?? o[1], y: z?.y ?? o[2], vx: z?.vx || 0, vy: z?.vy || 0 }; });
  const shoot = (a, now) => {
    const g = gi(), W = G.GUNS[g]; if (ammo() < 1) { if (dry > .3) { dry = 0; sfx("tick"); } return; } next = nextShot(now, next, W.cd); const t = G.autoAim({ x: P.x, y: P.y }, foes(), W);
    if (a === null) { if (!t || !t[2]) a = face; else { a = t[0]; plates.lock(t[3].id,T); } } else if (t) { let d = 9, z = a, target; for (const o of foes()) { const q = G.autoAim({ x: P.x, y: P.y }, [o], W); if (!q[2] || q[1] > W.range) continue; const w = Math.atan2(Math.sin(q[0] - a), Math.cos(q[0] - a)); if (Math.abs(w) < Math.abs(d)) { d = w; z = q[0]; target=o.id; } } if (Math.abs(d) < .15) { a = lerpA(a, z, .75); plates.lock(target,T); } }
    if (g === 0) a += (Math.random() - .5) * .05; if (g === 4) a += (Math.random() - .5) * .2; a = Math.round(a * 1000) / 1000; tag = tag % 9e5 + 1; live({ k: "f", a, s: tag, l: Math.round(lag) }); pend.push(tag); face = a; P.b.cd = G.CD; rec[me] = 1; seenAt[me] = T;
    G.volley(g, P.x, P.y, a).forEach((s, n) => shots.mine(s, tag, n)); flash(P.x, P.y, a, g); sfx(...SND[g]); if (g && g !== 4) { fx.shake([0, 4, 5, 6][g]); kick = [-Math.cos(a) * 7, -Math.sin(a) * 7]; buzz(14); } if (g === 0) fx.add({ x: P.x, y: P.y - 6, vx: Math.cos(a + 1.8) * 120, vy: Math.sin(a + 1.8) * 120 - 60, g: 500, s: 4, c: "#ffcf33", l: .4 });
  };
  const nade = (a, d) => { const now = performance.now(); if (!e.live() || !P || down > 0 || over || now < ndAt ) { dry = 0; return sfx("tick"); } const t = G.autoAim({ x: P.x, y: P.y }, foes(), { spd: 600 }); if (a === null) { a = t && t[1] < G.NADE.range * 1.2 ? t[0] : face; d = t ? Math.min(t[1], G.NADE.range) : 300; } a = Math.round(a * 1000) / 1000; d = Math.round(d); ndAt = now + G.NADE_CD * 1000; tossT = now; tag = tag % 9e5 + 1; live({ k: "n", a, d, s: tag, l: Math.round(lag) }); P.b.cd = G.CD; face = a; shots.mine(G.lob(P.x, P.y, a, d), -tag, 0); sfx("throw"); buzz(20); };
  const pt = v => { const b = e.el.getBoundingClientRect(); return [v.clientX - b.left, v.clientY - b.top]; }, short = () => e.H < 460, bx = () => e.W - (short() ? 92 : 84), by = () => e.H - (short() ? 88 : 122), nx = () => short() ? e.W - 196 : e.W - 74, ny = () => short() ? e.H - 60 : e.H - 232;
  e.on("pointerdown", v => { v.preventDefault(); try { e.el.setPointerCapture(v.pointerId); } catch {} const [X, Y] = pt(v), o = { id: v.pointerId, x0: X, y0: Y, x: X, y: Y }; if (v.pointerType === "mouse") { mouse = [X, Y]; if (Math.hypot(X - nx(), Y - ny()) < 42) nade(null); else aim = Object.assign(o, { m: 1 }); } else if (Math.hypot(X - nx(), Y - ny()) < 44) nad ??= o; else if (X < e.W * .5) joy ??= o; else aim ??= o;
    if (aim === o) tap = o;
  });
  const drag = v => { const [X, Y] = pt(v); if (v.pointerType === "mouse") mouse = [X, Y]; for (const s of [joy, aim, nad]) if (s?.id === v.pointerId) { s.x = X; s.y = Y; if (s !== nad && !s.m) { const d = Math.hypot(X - s.x0, Y - s.y0), r = s === joy ? 39.6 : 62; if (d > r) { s.x0 += (X - s.x0) * (1 - r / d); s.y0 += (Y - s.y0) * (1 - r / d); } } } };
  e.on("pointermove", drag);
  const up = v => {
    const released = v.type === "pointerup";
    if (released) drag(v);
    if (joy?.id === v.pointerId) joy = null;
    if (aim?.id === v.pointerId) { if (!released && tap === aim) tap = null; aim = null; }
    if (nad?.id === v.pointerId) {
      const dx = nad.x - nad.x0, dy = nad.y - nad.y0, d = Math.hypot(dx, dy);
      if (released) nade(d > 20 ? Math.atan2(dy, dx) : null, clamp(d / 90, .2, 1) * G.NADE.range);
      nad = null;
    }
  }; e.on("pointerup", up); e.on("pointercancel", up); e.on("lostpointercapture", up);
  const kd = v => { if (e.see || v.type === "keydown" && v.repeat) return; key[v.code] = v.type === "keydown"; if (v.type === "keydown" && v.code === "Space") { v.preventDefault(); tap ??= {}; } if (v.type === "keydown" && v.code === "KeyE") { const m = mouse && P && scr(); m ? nade(Math.atan2(mouse[1] - m[1], mouse[0] - m[0]), Math.hypot(mouse[0] - m[0], mouse[1] - m[1]) / m[2]) : nade(null); } }, blur = () => { for (const k in key) key[k] = false; joy = aim = tap = nad = null; }; addEventListener("keydown", kd); addEventListener("keyup", kd); addEventListener("blur", blur);
  let view = [0, 0, 1]; const scr = () => [(P.x - view[0]) * view[2] + e.W / 2, (P.y - view[1]) * view[2] + e.H / 2, view[2]];
  const draw1 = (x, s) => {
    if (s.T) { const k = Math.min(1, s.t2 / s.T), X = lerp(s.x0, s.x, k), Y = lerp(s.y0, s.y, k), h = Math.sin(k * Math.PI) * 120, bad = !s.mine && tm(s.o) !== my0(); ell(x, s.x, s.y, s.rad, s.rad); x.fillStyle = bad ? `rgba(213,38,28,${.12 + k * .28})` : "rgba(255,243,220,.14)"; x.fill(); x.strokeStyle = bad ? "rgba(255,120,80,.9)" : "rgba(255,243,220,.5)"; x.lineWidth = 4; x.stroke(); return { y: Y + 20, d: () => { ell(x, X, Y, 14, 7); x.fillStyle = "rgba(20,5,0,.35)"; x.fill(); put(x, Q.nadeS(), X, Y - h, 1.05, T * 13); if (fx.emit(30.0)) fx.add({ x: X, y: Y - h, s: 4, c: "#ffcf33", l: .25, vy: -40 }); } }; }
    return { y: s.y + 20, d: () => { ell(x, s.x, s.y + 13, s.g === 4 ? 14 : 9, 5); x.fillStyle = "rgba(20,5,0,.2)"; x.fill(); if (s.g === 2) { x.strokeStyle = "rgba(255,243,220,.4)"; x.lineWidth = 4; x.beginPath(); x.moveTo(s.x, s.y); const b = Math.min(150, Math.hypot(s.x - s.ox, s.y - s.oy)); x.lineTo(s.x - Math.cos(s.a) * b, s.y - Math.sin(s.a) * b); x.stroke(); } if (s.g === 3 && fx.emit(30)) fx.add({ x: s.x - Math.cos(s.a) * 20, y: s.y, k: "smoke", s: 13, c: Math.random() < .5 ? "#ffcf8a" : "#e9d9c0", l: .35, vx: -s.vx * .12, vy: -s.vy * .12 }); const f = s.g === 4 ? .6 + Math.min(1, s.d / 180) * .9 : 1; put(x, (BUL[s.k] || Q.capB)(), s.x, s.y, f, s.g === 0 ? T * 26 : s.g === 4 ? s.i : s.a, s.g === 4 ? clamp(1.5 - s.d / 260, .3, .95) : 1); } };
  };
  const chip = (x, X, Y, w, i, big) => { const v = Math.floor(sc[i] || 0), h = big ? 38 : 32; x.fillStyle = "rgba(22,8,4,.72)"; rr(x, X - w / 2, Y - h / 2, w, h, 10); x.fill(); x.save(); rr(x, X - w / 2, Y - h / 2, w, h, 10); x.clip(); x.fillStyle = COL[i]; x.fillRect(X - w / 2, Y - h / 2, w * clamp((sc[i] || 0) / (e.g.goal || 1), 0, 1), h); x.restore(); rr(x, X - w / 2, Y - h / 2, w, h, 10); if (my && my0() === i) out(x, 3, "#ffcf33"); else out(x, 2, "rgba(255,243,220,.35)"); teamMark(x,X-w/2+10,Y,i); label(x, String(v), X+4, Y + 1, big ? 30 : 26, "#fff", { o: "rgba(28,10,4,.85)", lw: 6 }); };
  return {
    off: [e.sess.on("w", apply)], end() { removeEventListener("keydown", kd); removeEventListener("keyup", kd); removeEventListener("blur", blur); },
    step(x, dt, W, H) {
      const rt = e.raw || dt, now = performance.now(); T += dt; dry += rt; sup = Math.max(0, sup - rt * 7); mine = Math.max(0, mine - rt * 2.2); for (const k in rec) rec[k] = Math.max(0, rec[k] - rt * 9); for (const k of [0, 1]) kick[k] *= .0006 ** rt; if (e.see && !e.live() && !banner && T < .3) say(nt === 3 && e.g.tms[me] !== undefined ? `你是${tn(e.g.tms[me])}` : mode.n, `${nt === 3 ? mode.n : A.MAP.n}，先到 ${e.g.goal} 分`, 3.2);
      let mx = 0, my1 = 0; if (joy) { mx = (joy.x - joy.x0) / 44; my1 = (joy.y - joy.y0) / 44; const d = Math.hypot(mx, my1); if (d < .2) mx = my1 = 0; else { const k = Math.min(1, (d - .2) / .7) / d; mx *= k; my1 *= k; } }
      mx += (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0); my1 += (key.KeyS || key.ArrowDown ? 1 : 0) - (key.KeyW || key.ArrowUp ? 1 : 0); const ml = Math.hypot(mx, my1); if (ml > 1) { mx /= ml; my1 /= ml; }
      const go = e.live(); if (P && go && !down) { const o = P.step(mx, my1, now, rt); if (o) live(o); }
      const tm0 = play.time(now, rt), sv = play.ahead(now), S = tm0 === null ? null : between(buf, tm0), L = rows(); lag = tm0 === null ? 0 : sv - tm0;
      while (late.length && tm0 !== null && late[0][0] <= tm0) event(late.shift()[1]);
      if (S) for (const b of S.b.b) {
        const a = S.a.b.find(q => q[0] === b[0]) || b, me1 = b[0] === me && P; const [X, Y] = me1 ? [P.x, P.y] : crowd.at(b[0], a, b, S.k, rt), an = me1 ? face : lerpA(a[3], b[3], Math.min(1, S.k)), q = move[b[0]] ||= { x: X, y: Y, m: 0, vx: 0, vy: 0, a: an, ph: Math.random() * 8, hp: b[4] };
        if (Math.hypot(X - q.x, Y - q.y) > 150) q.vx = q.vy = 0; else { const k = 1 - .00002 ** rt; q.vx = lerp(q.vx, (X - q.x) / Math.max(rt, .004), k); q.vy = lerp(q.vy, (Y - q.y) / Math.max(rt, .004), k); } q.m = lerp(q.m, clamp(Math.hypot(q.vx, q.vy) / A.SPEED, 0, 1.2), 1 - .0001 ** rt); q.ph += rt * (q.m > .12 ? 11 * Math.max(.45, q.m) : 4); q.x = X; q.y = Y; q.a = an;
        const hv = clamp((me1 ? my[4] : b[4]) + shots.hp(b[0], me1 ? Infinity : S.b.at), 0, G.HP); q.hv = hv; q.hp = hv > q.hp ? hv : lerp(q.hp, hv, 1 - .004 ** rt);
      }
      if (S) for (const [k, s, h, X, Y] of shots.step(rt, tm0, sv, S.b.b.map(b => b[0]), id => { const b = S.b.b.find(q => q[0] === id); return !b || (id === me ? down > 0 : b[6] > 0) && !shots.dying(id) ? null : at(id); }, (o, id) => { const a = body(o), b = body(id); return o !== id && a && b && a[10] !== b[10]; })) {
        if (k === "touch" && (s.mine || h === me)) fx.glance(X, Y, s.mine);
        if (k === "boom") { fx.contact(X, Y, s.rad); boomFx(X, Y, s.rad); } if (k === "gone") { if (s.blast) boomFx(X, Y, s.blast); else fx.burst(X, Y, s.g === 4 ? 4 : 5, { c: s.g === 4 ? ["#fff", "#fff3c4"] : ["#ffe9a0", "#fff"], v: 130, l: .22, s: 5 }); } if (k === "land") {
          // 這一格先算了未命中的血量，接觸確定才更新。
          const target = move[h.id];
          if (target) target.hv = Math.max(0, target.hv - h.dmg);
          if (s && !s.T && !s.blast) fx.contact(s.x, s.y, s.rad);
          else if (h.point) fx.contact(h.point.x, h.point.y, h.point.r);
          if (h.replay) {
            const { x, y, r, px, py } = h.replay, q = move[h.id];
            if (q) { q.x = px; q.y = py; }
            fx.contact(x, y, r);
          }
          if (window.HL && s) { const [a, b] = at(h.id); HL.push([Math.hypot(a - s.x, b - s.y) - A.R - (s.blast || s.rad), s.g, s.T ? "nade" : s.k, !!s.mine, !!s.dead, h.id === me ? "me" : "o", Math.round(s.d || 0)]); } event(h.data); if (h.ko) event(h.ko); }
      }
      const fell = down > 0 && !shots.dying(me);
      // 開火：按著就連發。沒拖就自動瞄，拖了就照手指的方向
      const trigger = aim || tap; tap = null; // 幀間短按只補一次
      let man = null; if (trigger && P) {
        if (trigger.m) { const m = scr(); man = Math.atan2(trigger.y - m[1], trigger.x - m[0]); }
        else if (trigger.id !== undefined) { const dx = trigger.x - trigger.x0, dy = trigger.y - trigger.y0; if (Math.hypot(dx, dy) > 14) man = Math.atan2(dy, dx); }
      } else if (mouse && P && !e.see) { const m = scr(); face = lerpA(face, Math.atan2(mouse[1] - m[1], mouse[0] - m[0]), 1 - .00001 ** rt); }
      if (P && go && !down && !over) { if (trigger || key.Space) { if (man !== null) face = lerpA(face, man, 1 - .000001 ** rt); if (now >= next) shoot(man, now); } else if (ml > .15 && P.b.cd <= 0 && !mouse) face = lerpA(face, Math.atan2(my1, mx), 1 - .000001 ** rt); }
      // 鏡頭：往瞄的方向多看一點
      const wide = W > H, tags = e.sess.screen;
      if (tags && L) frameArena(cam, L, at, W, H, rt, fx.calm);
      else if (!P && L.length) { const b = L.filter(q => !q[6]).map(q => at(q[0])), k = 1 - .05 ** rt; if (b.length) { cam.x = lerp(cam.x, b.reduce((s, q) => s + q[0], 0) / b.length, k); cam.y = lerp(cam.y, b.reduce((s, q) => s + q[1], 0) / b.length, k); } cam.z = Math.min(W / (A.W + 60), H / (A.H + 60)); }
      if (P) { const kl = 1 - .06 ** rt, k = 1 - .001 ** rt, f = aim || key.Space ? 110 : 34; look[0] = lerp(look[0], fell ? 0 : P.b.vx * .22 + Math.cos(face) * f, kl); look[1] = lerp(look[1], fell ? 0 : P.b.vy * .22 + Math.sin(face) * f, kl); let X = P.x + look[0], Y = P.y + look[1]; if (fell && down < 2.4 && move[killer]) { X = move[killer].x; Y = move[killer].y; } cam.x = lerp(cam.x, X, k); cam.y = lerp(cam.y, Y + (wide ? 10 : 40), k); }
      const z = e.see && cam.z ? tags ? cam.z : Math.max(cam.z, wide ? H / 1560 : W / 1560) : wide || W > 700 ? Math.max(W / 1500, H / 1120) : Math.max(W / 700, H / 1420), vw = W / z / 2, vh = H / z / 2, sx = wide && !e.see ? 90 / z : 110, cx = A.W + 120 < vw * 2 ? A.W / 2 : clamp(cam.x, vw - sx, A.W - vw + sx), cy = A.H + 160 < vh * 2 ? A.H / 2 : clamp(cam.y, vh - (e.see ? 40 : Math.min(150, H * .24) / z), A.H - vh + (e.see ? 40 : Math.min(250, H * .36) / z)), o = fx.off(); view = [cx, cy, z];
      x.fillStyle = "#1b0c07"; x.fillRect(0, 0, W, H); x.save(); x.translate(W / 2 + o[0] + (fx.calm ? 0 : kick[0]), H / 2 + o[1] + (fx.calm ? 0 : kick[1])); x.scale(z, z); x.translate(-cx, -cy); x.drawImage(floor, -60, -60, A.W + 120, A.H + 120);
      const inV = (X, Y, m = 90) => Math.abs(X - cx) < vw + m && Math.abs(Y - cy) < vh + m, ents = WL.map((w, i) => ({ y: w[1] + w[3], d: () => inV(w[0] + w[2] / 2, w[1] + w[3] / 2, 190) && x.drawImage(wallS[i], w[0] - 14, w[1] - 44, w[2] + 28, w[3] + 72) }));
      // 主桌
      BS.forEach(([X, Y], i) => { if (!inV(X, Y, 200)) return; if (md === 2) { const hot = bomb && (bomb[0] === 1 ? bomb[5] === i : bomb[3] && tm(bomb[3]) !== i), my2 = my0() !== i; if (hot) { ell(x, X, Y, G.BASE_R + Math.sin(T * 7) * 5, G.BASE_R + Math.sin(T * 7) * 5); x.fillStyle = my2 ? "rgba(255,207,51,.2)" : "rgba(213,38,28,.24)"; x.fill(); x.strokeStyle = my2 ? "#ffcf33" : "#ff5b41"; x.lineWidth = 6; x.setLineDash([20, 14]); x.lineDashOffset = -T * 40; x.stroke(); x.setLineDash([]); } put(x, broken[i] !== undefined && T - broken[i] < 4 ? Q.baseBrokenS(i) : Q.baseS(i), X, Y); label(x, tn(i), X, Y + 92, 26, LIT[i], { o: INK, lw: 7 }); } else { ell(x, X, Y, 92, 92); x.fillStyle = COL[i] + "2e"; x.fill(); x.strokeStyle = COL[i] + "88"; x.lineWidth = 6; x.stroke(); } });
      if (zone) { const [X, Y, own, mix, tl] = zone, c = own >= 0 ? nt ? COL[own] : "#ffcf33" : "#fff3dc", r = G.ZONE_R; ell(x, X, Y, r, r); x.fillStyle = own >= 0 ? c + "44" : "rgba(255,243,220,.16)"; x.fill(); x.save(); x.translate(X, Y); x.rotate(T * .35); ell(x, 0, 0, r, r); x.setLineDash([34, 20]); x.strokeStyle = mix ? Math.sin(T * 16) > 0 ? "#ff5b41" : "#fff3dc" : c; x.lineWidth = 9; x.stroke(); x.setLineDash([]); x.restore(); const q = (T * .7) % 1; ell(x, X, Y, r * q, r * q); x.strokeStyle = c; x.globalAlpha = 1 - q; x.lineWidth = 5; x.stroke(); x.globalAlpha = 1; label(x, mix ? "搶！" : own >= 0 ? "+1" : "佔", X, Y, 54, "#fff3dc", { o: INK, lw: 10 }); if (tl < 5) label(x, `${Math.ceil(tl)} 秒後換位置`, X, Y + 58, 22, "#ffcf33", { o: INK, lw: 6, w: 900, f: BODY }); }
      if (!S) { ents.sort((a, b) => a.y - b.y).forEach(q => q.d()); x.restore(); banner && ban(x, W, H, rt); return; }
      for (const c of items) { const k = Math.min(1, (T - (born[c[0]] ?? T)) * 3), X = c[2], Y = c[3], b = Math.sin(T * 3.2 + c[0]) * 4; if (!inV(X, Y)) continue; ell(x, X, Y + 14, (32 + Math.sin(T * 5) * 3) * k, (20 + Math.sin(T * 5) * 2) * k); x.fillStyle = "rgba(20,5,0,.3)"; x.fill(); x.strokeStyle = "#ffcf33"; x.lineWidth = 4; x.stroke(); put(x, c[1] ? Q.pickS(G.GUNS[c[1]].k) : soupS(), X, Y - 4 + b - Math.sin(k * Math.PI) * 50, 1.15 * k); if (P && Math.hypot(P.x - X, P.y - Y) < 260) label(x, c[1] ? G.GUNS[c[1]].n : "紅豆湯", X, Y - 48, 19, "#fff3dc", { o: INK, lw: 6, w: 900, f: BODY }); }
      if (bomb && !bomb[3]) { const [st, X, Y, , , , tl, p] = bomb; if (st === 1) { ell(x, X, Y, G.BLAST, G.BLAST); x.fillStyle = `rgba(213,38,28,${.08 + .08 * Math.sin(T * lerp(30, 8, tl / G.FUSE))})`; x.fill(); x.strokeStyle = "rgba(255,91,65,.6)"; x.lineWidth = 5; x.stroke(); } ents.push({ y: Y + 30, d: () => { ell(x, X, Y + 28, 36, 14); x.fillStyle = "rgba(20,5,0,.35)"; x.fill(); if (st !== 1) { const g = .5 + .5 * Math.sin(T * 6); ell(x, X, Y, 52 + g * 12, 52 + g * 12); x.strokeStyle = `rgba(255,207,51,${.35 + g * .5})`; x.lineWidth = 6; x.stroke(); } put(x, Q.bombS(st === 1 ? 1 : 0), X, Y - (st === 1 ? 6 : 8 + Math.sin(T * 4) * 5), st === 1 ? 1.15 + .08 * Math.sin(T * 20) : 1, 0, st === 2 ? .45 : 1); if (st === 1) { label(x, String(Math.ceil(tl)), X, Y - 74, 58, tl < 4 ? "#ff5b41" : "#ffcf33", { o: INK, lw: 11 }); if (fx.emit(30.0)) fx.add({ x: X + 14, y: Y - 42, vx: (Math.random() - .5) * 200, vy: -60 - Math.random() * 160, g: 420, s: 5, c: "#ffcf33", l: .35 }); } if (p > 0) ring(x, X, Y, 62, p, "#7fdca4", "拆"); } }); }
      // 瞄準線
      if (P && !fell && go && !over && (man !== null || nad)) { x.save(); x.translate(P.x, P.y); if (nad) { const dx = nad.x - nad.x0, dy = nad.y - nad.y0, d = Math.hypot(dx, dy); if (d > 20) { const r = clamp(d / 90, .2, 1) * G.NADE.range, X = dx / d * r, Y = dy / d * r; ell(x, X, Y, G.NADE.rad, G.NADE.rad); x.fillStyle = "rgba(255,207,51,.22)"; x.fill(); x.strokeStyle = "rgba(255,207,51,.8)"; x.lineWidth = 4; x.stroke(); x.setLineDash([12, 10]); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(X / 2, Y / 2 - 110, X, Y); x.stroke(); x.setLineDash([]); } } else { const w = G.GUNS[gi()]; x.rotate(face); const g = x.createLinearGradient(40, 0, w.range, 0); g.addColorStop(0, "rgba(255,243,220,.42)"); g.addColorStop(1, "rgba(255,243,220,0)"); x.fillStyle = g; const q = w.pellets ? w.fan * (w.pellets - 1) / 2 : w.k === "foam" ? .14 : 0; x.beginPath(); x.moveTo(40, -5); x.lineTo(w.range, -5 - w.range * q); x.lineTo(w.range, 5 + w.range * q); x.lineTo(40, 5); x.fill(); } x.restore(); }
      for (const b0 of S.b.b) {
        const mine1 = b0[0] === me && P, b = mine1 ? my : b0, q = move[b[0]], X = q.x, Y = q.y, dn = mine1 ? fell : b[6] > 0 && !shots.dying(b[0]); hurtT[b[0]] = Math.max(0, (hurtT[b[0]] || 0) - rt); if (dn || !inV(X, Y)) continue; const c = col(b), mate = nt && b[10] === my0();
        ents.push({ y: Y, d: () => {
          ell(x, X, Y + 12, 33, 22); x.fillStyle = "rgba(20,5,0,.4)"; x.fill(); ell(x, X, Y, A.R, A.R); x.strokeStyle = c; x.lineWidth = 6; x.stroke(); if (mine1) { ell(x, X, Y, A.R + 6, A.R + 6); x.strokeStyle = "#ffcf33"; x.lineWidth = 3; x.stroke(); }
          const hk = hurtT[b[0]] > 0, an = q.a, w = q.m > .12, fl = Math.cos(an) < 0 ? -1 : 1, rc = rec[b[0]] || 0; x.save(); x.globalAlpha = b[7] ? .55 + Math.sin(T * 20) * .2 : 1; x.translate(X - Math.cos(an) * rc * 5 + (hk ? Math.sin(T * 90) * 3 : 0), Y - Math.sin(an) * rc * 5 - (w ? Math.abs(Math.sin(q.ph)) * q.m * 5 : 0) - 3); if (hk) x.scale(1.1, .92); const actor = e.who(b[0], "run"), gun = () => { x.save(); x.translate(0, -6); x.rotate(an); x.scale(1, fl); put(x, Q.gunS(G.GUNS[b[14]].k), 36 - rc * 7, 4, .96); x.restore(); }, up = Math.sin(an) < -.25; if (up) gun(); actor ? actor.draw(x, 0, 22, 124, { a: an, ph: q.ph, m: w }) : put(x, poseS(b[9], 0, 0), 0, 0); if (!up) gun(); if (hk) { x.globalAlpha = .5; ell(x, 0, -14, 25, 32); x.fillStyle = "#fff"; x.fill(); } x.restore(); x.globalAlpha = 1;
          plates.add(b,q,mine1,nt?b[10]:-1,mate,bomb?.[3]===b[0] ? (ctx,a,d) => {
            put(ctx,Q.bombS(0),a,d,.27);
            if (bomb[7]>0) ring(ctx,a,d,11,bomb[7],"#ffcf33","");
          } : null);
        } });
      }
      for (const s of shots.L) if (s.mine || s.lag !== undefined) ents.push(draw1(x, s));
      ents.sort((a, b) => a.y - b.y).forEach(q => q.d()); fx.draw(x); x.restore();
      if (P) e.locate?.(W/2+(P.x-cx)*z,H/2+(P.y-cy-30)*z,46);
      // 目標在畫面外：箭頭
      const blocked=plates.draw(x,W,H,cx,cy,z,T,()=>{
        const n=Math.max(0,ammo());
        return my[17]>0 && !n ? my[17] : n/G.GUNS[my[14]].am;
      },dry<.3,face,aim||mouse);
      const mark = (X, Y, c, s = 1, t) => { if (inV(X, Y, -30)) return; const dx = (X - cx) * z, dy = (Y - cy) * z, k = Math.min((W / 2 - 28) / Math.abs(dx || 1), (H / 2 - (short() ? 62 : 150)) / Math.abs(dy || 1)); const spot=placeMark(t,blocked,W,H,W/2+dx*k,H/2+dy*k,34,39,[0,-80,80,124],true); if (!spot) return; x.save(); x.translate(spot.x, spot.y); if (t) label(x, t, 0, dy > 0 ? -26 : 28, 16, "#fff3dc", { o: INK, lw: 5, w: 900, f: BODY }); x.rotate(Math.atan2(dy, dx)); x.scale(s, s); x.beginPath(); x.moveTo(13, 0); x.lineTo(-8, -10); x.lineTo(-3, 0); x.lineTo(-8, 10); x.closePath(); x.fillStyle = c; x.fill(); out(x, 2.6); x.restore(); };
      if (P && !fell) {
        const marks = [];
        for (const b of L) if (b[0] !== me && !b[6] && (nt && b[10] === my0() || T - (seenAt[b[0]] ?? -9) < 1.5)) {
          const q = move[b[0]];
          if (q) marks.push({ x:q.x, y:q.y, color:col(b,1), side:nt?b[10]:-1 });
        }
        const big = 1.7 + Math.sin(T * 9) * .15; if (zone) mark(zone[0], zone[1], "#ffcf33", big, "圈");
        if (bomb && bomb[0] !== 2) { if (bomb[3] === me) BS.forEach((p, i) => i !== my0() && mark(p[0], p[1], LIT[i], big, tn(i))); else mark(bomb[1], bomb[2], bomb[0] === 1 ? "#ff5b41" : "#ffcf33", big, bomb[0] === 1 ? bomb[5] === my0() ? "拆" : "守" : "鞭炮"); }
        arrows(x, edgeMarks(marks, P, cx, cy, z, W, H, blocked));
      }
      if (P && !fell && (move[me]?.hv ?? 100) < 35) { const g = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .45, W / 2, H / 2, Math.max(W, H) * .62); g.addColorStop(0, "rgba(213,38,28,0)"); g.addColorStop(1, `rgba(213,38,28,${.3 + Math.sin(T * 6) * .12})`); x.fillStyle = g; x.fillRect(0, 0, W, H); }
      e.feel?.clock(left);
      if (!over) e.feel?.down(fell ? down : 0, killer === "bomb" ? "被炸飛" : fell && killer ? "被" + [...raw(killer)].slice(0,4).join("") + "放倒" : "倒下了");
      if (e.tv && nt) tvSides(x, W, H, z, "瓶蓋槍戰", ["放倒對手得分", "獨佔光圈得分", "到敵桌點火"][md], nt === 3 ? "三隊混戰" : "兩隊對打", `先到 ${e.g.goal} 分`);
      hud(x, W, H, rt, L); if (fell && !over) banner = null; else if (banner) ban(x, W, H, rt); if (e.see || !P || fell) return;
      // 搖桿和按鈕
      const stick = (s, X, Y, c, lab) => { x.globalAlpha = s ? .95 : .55; ell(x, X, Y, 58, 58); x.fillStyle = "rgba(22,8,4,.4)"; x.fill(); x.strokeStyle = "rgba(255,243,220,.55)"; x.lineWidth = 3; x.stroke(); const dx = s && !s.m ? s.x - X : 0, dy = s && !s.m ? s.y - Y : 0, d = Math.hypot(dx, dy), k = d > 48 ? 48 / d : 1; ell(x, X + dx * k, Y + dy * k + 3, 29, 29); x.fillStyle = shade(c, -.4); x.fill(); ell(x, X + dx * k, Y + dy * k, 29, 29); x.fillStyle = c; x.fill(); if (lab) label(x, lab, X + dx * k, Y + dy * k + 1, 28, INK); x.globalAlpha = 1; };
      const jy = by(); stick(joy, joy?.x0 ?? 86, joy?.y0 ?? jy, "#fff3dc"); stick(aim, aim && !aim.m ? aim.x0 : bx(), aim && !aim.m ? aim.y0 : jy, ammo() > 0 ? "#ffcf33" : "#b9a88e", "射"); const nk = clamp(1 - (ndAt - now) / (G.NADE_CD * 1000), 0, 1), NX = nx(), NY = ny(); ell(x, NX, NY + 3, 35, 35); x.fillStyle = "rgba(22,8,4,.6)"; x.fill(); ell(x, NX, NY, 35, 35); x.fillStyle = nk >= 1 ? "#d5261c" : "#5b4538"; x.fill(); out(x, 3); put(x, Q.nadeS(), NX, NY, 1.15, 0, nk >= 1 ? 1 : .45); if (nk < 1) { x.beginPath(); x.arc(NX, NY, 31, -Math.PI / 2, -Math.PI / 2 + TAU * nk); x.strokeStyle = "#ffcf33"; x.lineWidth = 6; x.stroke(); }
      if (gi()) { const g = G.GUNS[gi()], X = W - 108, Y = by() - (short() ? 76 : 176); x.fillStyle = "rgba(22,8,4,.7)"; rr(x, X - 68, Y - 17, 136, 34, 10); x.fill(); put(x, Q.gunS(g.k), X - 42, Y, .62); label(x, String(Math.max(0, ammo())), X + 48, Y + 1, 26, "#ffcf33", { o: INK, lw: 5 }); }
      window.App && window.probe?.({ now, me: [P.x, P.y], err: P.err, down, op: S.b.b.filter(b => b[0] !== me).map(b => [b[0], move[b[0]].x, move[b[0]].y]) });
    }
  };
  function ring(x, X, Y, r, k, c, t) { x.beginPath(); x.arc(X, Y, r, 0, TAU); x.strokeStyle = "rgba(28,10,4,.7)"; x.lineWidth = 12; x.stroke(); x.beginPath(); x.arc(X, Y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, k)); x.strokeStyle = c; x.lineWidth = 8; x.stroke(); if (t) label(x, t, X, Y + r + 18, 24, c, { o: INK, lw: 6 }); }
  function hud(x, W, H, rt, L) {
    const s = short(), Y = s ? 26 : 38, hot = left < 10; label(x, String(Math.ceil(left)), W / 2, Y, s ? 34 : 42, hot ? "#ff7a5c" : "#fff3dc", { o: INK, lw: 8 }, 1 + (hot ? Math.abs(Math.sin(T * 5)) * .18 : 0));
    if (nt === 2) { const w = s ? 86 : Math.min(84, W * .2), d = w / 2 + 34; chip(x, W / 2 - d, Y, w, 0, !s); chip(x, W / 2 + d, Y, w, 1, !s); } else if (nt === 3) { const w = s ? 66 : 62; for (let i = 0; i < 3; i++) s ? chip(x, W / 2 + [-1, 1, 2][i] * 74 - (i === 0 ? 0 : 0), Y, w, i) : chip(x, W / 2 + (i - 1) * 70, Y + 40, w, i); }
    else { const R = [...L].sort((a, b) => b[8] - a[8]).slice(0, e.sess.screen ? 12 : 4); if (my && !R.some(b => b[0] === me)) R[3] = my; scoreStrip(x,e,R,(b, i) => { const y = 72 + i * 24, m = b[0] === me; x.fillStyle = m ? "rgba(255,207,51,.95)" : "rgba(22,8,4,.66)"; rr(x, 8, y - 10.500, 98, 21, 7); x.fill(); label(x, raw(b[0]).slice(0, 4), 16, y + 1, 13.500, m ? INK : "#fff3dc", { a: "left", w: 900, f: BODY }); label(x, String(b[8]), 99, y + 1, 15, m ? INK : "#ffcf33", { a: "right", w: 900, f: BODY }); }); }
    let t = ""; if (md === 1 && zone) t = zone[3] ? "有人在搶圈" : zone[2] < 0 ? "快進圈" : zone[2] === my0() ? "守住圈" : `${tn(zone[2])}在加分`; if (md === 2 && bomb) t = bomb[0] === 2 ? "鞭炮快來了" : bomb[0] === 1 ? bomb[5] === my0() ? "回去拆鞭炮" : `${tn(bomb[5])}的桌要炸了` : bomb[3] === me ? "拿去別隊主桌" : bomb[3] ? `${raw(bomb[3])}拿著鞭炮` : "去撿大鞭炮"; if (md === 0) t = `先到 ${e.g.goal} 分`; label(x, t, W / 2, Y + (s ? 28 : nt === 3 ? 74 : 36), e.tv ? 24 : 16, "#ffcf33", { o: INK, lw: 5, w: 900, f: BODY });
    // 小地圖：自己人看得到，敵人開槍才會露出來
    const M = s ? 84 : 92, X0 = W - M - 10, Y0 = s || W > 700 ? 10 : nt === 3 ? 104 : 66, k = M / A.W; if (!e.see) { x.fillStyle = "rgba(22,8,4,.62)"; rr(x, X0, Y0, M, M, 10); x.fill(); x.save(); rr(x, X0, Y0, M, M, 10); x.clip(); x.translate(X0, Y0); x.scale(k, k); x.fillStyle = "rgba(255,243,220,.3)"; for (const w of WL) x.fillRect(w[0], w[1], w[2], w[3]); BS.forEach((p, i) => { ell(x, p[0], p[1], 90, 90); x.fillStyle = COL[i] + "aa"; x.fill(); }); if (zone) { ell(x, zone[0], zone[1], G.ZONE_R, G.ZONE_R); x.strokeStyle = zone[2] >= 0 && nt ? LIT[zone[2]] : "#ffcf33"; x.lineWidth = 34; x.stroke(); } for (const b of L) { if (b[6] || b[0] === me || b[10] !== my0() && T - (seenAt[b[0]] ?? -9) > 1.5) continue; const q = move[b[0]]; if (q) { teamMark(x,q.x,q.y,nt?b[10]:-1,60,col(b,1)); } } if (bomb && bomb[0] !== 2) { ell(x, bomb[1], bomb[2], 64 + Math.sin(T * 8) * 14, 64 + Math.sin(T * 8) * 14); x.fillStyle = "#ffcf33"; x.fill(); x.strokeStyle = "#d5261c"; x.lineWidth = 26; x.stroke(); } if (P) { x.translate(P.x, P.y); x.rotate(face); x.beginPath(); x.moveTo(95, 0); x.lineTo(-60, -62); x.lineTo(-60, 62); x.closePath(); x.fillStyle = "#fff"; x.fill(); } x.restore(); }
    for (let i = feed.length - 1; i >= 0; i--) if ((feed[i].l -= rt) <= 0) feed.splice(i, 1); const fy = e.see ? 30 : Y0 + M + 18; feed.slice(0, s ? 2 : 4).forEach((f, i) => { x.globalAlpha = Math.min(1, f.l * 2); const a = f.a ? raw(f.a) : "大鞭炮", t = f.streak ? `${f.streak}　放倒 ${tvName(raw(f.b))}` : `${a} 放倒 ${raw(f.b)}`; const size = e.tv ? 24 : 13, h = e.tv ? 34 : 22; x.font = `900 ${size}px ${BODY}`; const w = x.measureText(t).width + 18, y = fy + i * (h + 3); x.fillStyle = f.a === me ? "rgba(255,207,51,.95)" : f.b === me ? "rgba(213,38,28,.92)" : "rgba(22,8,4,.66)"; rr(x, W - w - 8, y - h / 2, w, h, 7); x.fill(); label(x, t, W - 17, y + 1, size, f.a === me ? INK : "#fff3dc", { a: "right", w: 900, f: BODY }); x.globalAlpha = 1; });
    if (sup > 0 && P && !e.see) { const [X, Y] = [W / 2 + (P.x - view[0]) * view[2], H / 2 + (P.y - view[1]) * view[2]], a = face, R = 78, hx = X + Math.cos(a) * R, hy = Y + Math.sin(a) * R; x.save(); x.translate(hx, hy); x.rotate(Math.PI / 4); x.globalAlpha = sup; x.strokeStyle = mine > .5 ? "#ff5b41" : "#fff"; x.lineWidth = 3; for (let i = 0; i < 4; i++) { x.rotate(Math.PI / 2); x.beginPath(); x.moveTo(6, 0); x.lineTo(13, 0); x.stroke(); } x.restore(); x.globalAlpha = 1; }
  }
  function ban(x, W, H, rt) { banner.l -= rt; banner.t0 = (banner.t0 || 0) + rt; const k = Math.min(1, banner.t0 * 6), n = [...banner.t].length, Y = H * (H < 460 ? e.live() ? .3 : .27 : e.live() ? .25 : nt === 3 ? .27 : .31); x.globalAlpha = Math.max(0, Math.min(1, banner.l * 3)); label(x, banner.t, W / 2, Y, Math.min(48, (W - 40) / n), "#ffcf33", { o: INK, lw: 12 }, 1.5 - k * .5); if (banner.s) label(x, banner.s, W / 2, Y + 42, e.tv ? 24 : 20, "#fff3dc", { w: 900, f: BODY, o: "rgba(42,22,16,.85)", lw: 6 }); x.globalAlpha = 1; if (banner.l <= 0) banner = null; }
}
