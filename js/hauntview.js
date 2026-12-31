import { flatActor } from "./flat.js";
// 抓交替：鬧鬼老旅社的走廊。大家往鏡頭這邊逃，紅衣女鬼在後面追。題目和答案在下面
import { html, useEffect, useRef, useState } from "../vendor/preact.js";
import { fitName, drawName, canvasLoop, TAU, clamp, lerp, rr, ell, lg, rg, rng, txt, label, put, sprite, FX, BODY, SIGN, tagLayout } from "./fx.js";
import { Zh } from "./play.js";
import { sfx, buzz, music } from "./audio.js";

import { MAXR as GOAL } from "../shared/haunt.js";

const INK = "#1a0f14", sm = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const out = (x, w = 3, c = INK) => { x.strokeStyle = c; x.lineWidth = w; x.lineJoin = x.lineCap = "round"; x.stroke(); }, fil = (x, c) => { x.fillStyle = c; x.fill(); };
// 走廊的透視：p 是第幾格，回傳大小、地板高度、半寬
const cam = (W, H) => { const vx = W / 2, vy = H * .36, half = Math.min(W * .64, H * 1.25), yb = H * .985; return { W, H, vx, vy, s: p => 1 / (1 + (GOAL - p) * .1), y: s => vy + (yb - vy) * s, w: s => half * s, top: s => vy - (vy + H * .32) * s, half }; };

function hall(x, W, H) {
  const C = cam(W, H), { vx, vy } = C, FAR = 1 / (1 + (GOAL + 22) * .1), P = (sd, p, h) => { const s = p > 98 ? 1.7 : C.s(p), y = C.y(s); return [vx + sd * C.w(s), lerp(y, C.top(s), h)]; };
  const quad = (a, b, c, d) => { x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.lineTo(...c); x.lineTo(...d); x.closePath(); }, wall = (sd, a, b, lo, hi) => quad(P(sd, a, lo), P(sd, b, lo), P(sd, b, hi), P(sd, a, hi));
  x.fillStyle = "#0b0610"; x.fillRect(0, 0, W, H); const NEAR = GOAL + 4.2;
  // 天花板、地板
  quad(P(-1, -22, 1), P(1, -22, 1), P(1, NEAR, 1), P(-1, NEAR, 1)); fil(x, lg(x, 0, 0, 0, vy, "#3b2530", "#150b14"));
  quad(P(-1, -22, 0), P(1, -22, 0), P(1, NEAR, 0), P(-1, NEAR, 0)); fil(x, lg(x, 0, vy, 0, H, "#1a0c10", "#5a3524"));
  for (let i = -22; i < NEAR; i++) { const [a, y] = P(-1, i, 0), [b] = P(1, i, 0); x.beginPath(); x.moveTo(a, y); x.lineTo(b, y); out(x, Math.max(.4, 2.2 * C.s(i)), "rgba(12,5,6,.45)"); }
  // 紅地毯和金邊
  const car = (w, c) => { const a = C.s(-22), b = C.s(NEAR); quad([vx - C.w(a) * w, C.y(a)], [vx + C.w(a) * w, C.y(a)], [vx + C.w(b) * w, C.y(b)], [vx - C.w(b) * w, C.y(b)]); fil(x, c); };
  car(.76, lg(x, 0, vy, 0, H, "#2a1208", "#c08a35")); car(.71, lg(x, 0, vy, 0, H, "#1e0508", "#8a1a22")); 
  for (let i = -20; i < NEAR; i += 1.5) for (const u of [-.42, 0, .42]) { const s = C.s(i), y = C.y(s), r = C.w(s) * .1; x.beginPath(); x.moveTo(vx + (u - .1) * C.w(s) * 1, y); x.lineTo(vx + u * C.w(s), y - r * .5); x.lineTo(vx + (u + .1) * C.w(s), y); x.lineTo(vx + u * C.w(s), y + r * .55); x.closePath(); x.fillStyle = `rgba(224,168,70,${.05 + s * .2})`; x.fill(); }
  // 兩邊的牆：壁紙、護牆板、門、相框、壁燈
  for (const sd of [-1, 1]) {
    const X1 = P(sd, NEAR, 0)[0], X0 = P(sd, -22, 0)[0]; wall(sd, -22, NEAR, .3, 1); fil(x, lg(x, X0, 0, X1, 0, "#140d16", "#3d4a3c", "#566650"));
    for (let i = -22; i < NEAR; i += .5) { wall(sd, i, i + .22, .3, 1); x.fillStyle = `rgba(214,190,120,${.02 + C.s(i) * .06})`; x.fill(); }
    wall(sd, -22, NEAR, 0, .3); fil(x, lg(x, X0, 0, X1, 0, "#120a0b", "#4a2a1a", "#6d3f26"));
    for (let i = -22; i < NEAR; i += 1.1) { wall(sd, i + .12, i + .98, .045, .25); x.fillStyle = "rgba(20,8,6,.35)"; x.fill(); out(x, Math.max(.5, 2 * C.s(i)), "rgba(180,120,70,.25)"); }
    wall(sd, -22, NEAR, .29, .32); fil(x, lg(x, X0, 0, X1, 0, "#241410", "#a56b38"));
    wall(sd, -22, NEAR, .95, 1); fil(x, lg(x, X0, 0, X1, 0, "#1c1012", "#7a4a2c"));
    [-15, -9.5, -4, 1.5, 7, 12.5].forEach((d, i) => { const z = d + (sd > 0 ? 1.4 : 0), s = C.s(z); // 房門
      wall(sd, z - .22, z + 2.02, 0, .77); fil(x, "#1b0d0a"); wall(sd, z - .12, z + 1.92, 0, .74); fil(x, lg(x, P(sd, z, 0)[0], 0, P(sd, z + 2, 0)[0], 0, "#5c2c1a", "#7c4125")); out(x, Math.max(.6, 3 * s), "#1b0d0a");
      if (i === 2 && sd > 0) { wall(sd, z + .1, z + 1.7, 0, .7); fil(x, "#050308"); for (const q of [.7, 1.05]) { const e = P(sd, z + q, .5); ell(x, e[0], e[1], 3.4 * s * W / 390, 2.2 * s * H / 390); fil(x, "#ffe9a0"); } }
      else { for (const [a, b] of [[.08, .32], [.38, .62]]) { wall(sd, z + .2, z + 1.6, a, b); x.fillStyle = "rgba(20,6,4,.32)"; x.fill(); out(x, Math.max(.5, 2 * s), "rgba(225,150,90,.22)"); } const k = P(sd, z + 1.72, .36); ell(x, k[0], k[1], 5 * s, 5 * s); fil(x, "#e0a83f"); const t = P(sd, z + .9, .68), b = P(sd, z + .9, .64); x.save(); x.translate(t[0], (t[1] + b[1]) / 2); x.transform(.62, 0, 0, 1, 0, 0); txt(x, ["404", "413", "444", "419", "440", "418"][i], 0, 0, H * .05 * s, "#f3cf73", {}); x.restore(); }
    });
    [-12, -6.6, -1.2, 4.3, 9.8].forEach((d, i) => { if ((i + (sd > 0)) % 2) { const z = d + (sd > 0 ? 1.5 : 0); wall(sd, z, z + 1.15, .47, .74); fil(x, "#c08a35"); out(x, Math.max(.5, 2.4 * C.s(z)), "#24110b"); wall(sd, z + .13, z + 1.02, .5, .71); fil(x, "#2b2a2c"); const f = P(sd, z + .57, .61), r = Math.abs(P(sd, z + 1, .5)[0] - P(sd, z + .15, .5)[0]) * .3; ell(x, f[0], f[1], r * .8, r * 1.5); fil(x, "#cfc6b4"); ell(x, f[0] - r * .3, f[1] - r * .3, r * .16, r * .3); fil(x, "#120a0a"); ell(x, f[0] + r * .3, f[1] - r * .3, r * .16, r * .3); fil(x, "#120a0a"); } });
  }
  // 走廊盡頭
  const a = P(-1, -22, 0), b = P(1, -22, 1); x.fillStyle = "#050308"; x.fillRect(a[0], b[1], b[0] - a[0], a[1] - b[1]);
  // 大門的門檻
  const s0 = C.s(GOAL + .15), s1 = C.s(GOAL + 1), n = 14; for (let i = 0; i < n; i++) { const u = -1 + i * 2 / n, v = u + 2 / n; quad([vx + u * C.w(s0), C.y(s0)], [vx + v * C.w(s0), C.y(s0)], [vx + v * C.w(s1), C.y(s1)], [vx + u * C.w(s1), C.y(s1)]); fil(x, i % 2 ? "#e9f7e4" : "#1f9a58"); }
  const q = rng(9); for (let i = 0; i < 26; i++) { const sd = q() < .5 ? -1 : 1, z = -14 + q() * 26, p = P(sd, z, .35 + q() * .5); x.beginPath(); x.moveTo(...p); for (let k = 0; k < 4; k++) x.lineTo(p[0] + (q() - .5) * 34 * C.s(z), p[1] + k * 9 * C.s(z)); out(x, 1.3 * C.s(z), "rgba(10,6,8,.5)"); }
  x.fillStyle = rg(x, vx, vy, H * .1, Math.max(W, H) * .85, "rgba(6,2,12,.0)", "rgba(6,2,12,.12)", "rgba(6,2,12,.72)"); x.fillRect(0, 0, W, H);
}

// 紅衣女鬼。整隻 240×330，手另外畫才會動
const lady = () => sprite("lady", 260, 350, x => {
  x.lineJoin = x.lineCap = "round"; const hair = lg(x, 0, -165, 0, 90, "#2b2233", "#0d0a12", "#050308");
  x.beginPath(); x.moveTo(-60, -110); x.bezierCurveTo(-100, -30, -84, 60, -96, 118); x.lineTo(-62, 96); x.lineTo(-52, 128); x.lineTo(-30, 92); x.lineTo(30, 92); x.lineTo(54, 130); x.lineTo(64, 96); x.lineTo(94, 120); x.bezierCurveTo(84, 50, 100, -30, 60, -110); x.closePath(); fil(x, hair); out(x, 5);
  // 長裙，下擺破破爛爛
  x.beginPath(); x.moveTo(-36, -30); x.bezierCurveTo(-52, 30, -66, 90, -82, 150); x.lineTo(-58, 134); x.lineTo(-46, 168); x.lineTo(-24, 138); x.lineTo(-6, 172); x.lineTo(12, 138); x.lineTo(34, 170); x.lineTo(48, 134); x.lineTo(80, 154); x.bezierCurveTo(66, 90, 52, 30, 36, -30); x.closePath(); fil(x, lg(x, 0, -40, 0, 170, "#d3202b", "#a1121f", "#4d0713")); out(x, 5);
  for (const [a, b, c] of [[-14, -26, 128], [6, 4, 132], [22, 34, 124]]) { x.beginPath(); x.moveTo(a, 0); x.quadraticCurveTo(a - 2, 60, b, c); out(x, 3.5, "rgba(50,3,12,.55)"); }
  x.beginPath(); x.moveTo(-30, -34); x.lineTo(0, 0); x.lineTo(30, -34); x.lineTo(20, -44); x.lineTo(-20, -44); x.closePath(); fil(x, "#efe6dc"); out(x, 4); x.beginPath(); x.moveTo(-40, 14); x.quadraticCurveTo(0, 28, 40, 14); x.lineTo(42, 30); x.quadraticCurveTo(0, 44, -42, 30); x.closePath(); fil(x, "#e0a83f"); out(x, 4);
  // 臉：半張被頭髮蓋住
  ell(x, 0, -92, 47, 55); fil(x, rg(x, -12, -110, 6, 66, "#fbfbff", "#dfe3ee", "#a7a9c4")); out(x, 5);
  ell(x, 20, -92, 14, 18); fil(x, "#2a1230"); ell(x, 20, -90, 9.5, 13); fil(x, "#fff"); ell(x, 21, -87, 5, 6.5); fil(x, "#c3101c"); ell(x, 22, -88, 2.2, 3); fil(x, "#120409"); x.beginPath(); x.moveTo(6, -114); x.quadraticCurveTo(22, -122, 34, -108); out(x, 3.5);
  x.beginPath(); x.moveTo(-14, -58); x.bezierCurveTo(-4, -66, 14, -68, 24, -58); x.bezierCurveTo(18, -40, -4, -38, -14, -58); x.closePath(); fil(x, "#3a0410"); out(x, 3.5); x.beginPath(); x.moveTo(-9, -58); x.quadraticCurveTo(5, -63, 19, -58); x.lineTo(16, -53); x.quadraticCurveTo(5, -57, -6, -53); x.closePath(); fil(x, "#fff");
  for (const X of [14, 27]) { x.beginPath(); x.moveTo(X, -74); x.quadraticCurveTo(X + 1, -62, X - 2, -52); out(x, 3, "rgba(195,16,28,.75)"); }
  // 前面的頭髮
  x.beginPath(); x.moveTo(6, -152); x.bezierCurveTo(-78, -160, -70, -70, -66, -20); x.bezierCurveTo(-66, 10, -58, 40, -50, 58); x.lineTo(-42, 30); x.lineTo(-34, 66); x.lineTo(-24, 28); x.lineTo(-16, 48); x.bezierCurveTo(-6, 0, -12, -56, 2, -104); x.bezierCurveTo(6, -126, 8, -138, 6, -152); x.closePath(); fil(x, hair); out(x, 4.5);
  x.beginPath(); x.moveTo(2, -152); x.bezierCurveTo(66, -164, 70, -90, 66, -40); x.bezierCurveTo(68, 0, 60, 30, 54, 48); x.lineTo(46, 14); x.bezierCurveTo(48, -40, 54, -110, 2, -152); x.closePath(); fil(x, hair); out(x, 4.5);
  for (const [a, b, c, d] of [[-20, -146, -52, -40], [-8, -140, -34, -10], [30, -140, 56, -50]]) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + c) / 2 - 10, (b + d) / 2 - 20, c, d); out(x, 3, "rgba(150,140,190,.35)"); }
}, 2.4);
const claw = () => sprite("claw", 130, 150, x => { x.lineJoin = x.lineCap = "round"; x.beginPath(); x.moveTo(-20, 70); x.bezierCurveTo(-24, 30, -20, 6, -26, -8); x.lineTo(-46, -46); x.quadraticCurveTo(-46, -58, -36, -50); x.lineTo(-16, -22); x.lineTo(-20, -64); x.quadraticCurveTo(-14, -74, -8, -62); x.lineTo(-2, -26); x.lineTo(8, -68); x.quadraticCurveTo(16, -74, 18, -62); x.lineTo(14, -22); x.lineTo(34, -52); x.quadraticCurveTo(44, -56, 42, -44); x.lineTo(26, -4); x.lineTo(46, -10); x.quadraticCurveTo(54, -4, 44, 4); x.lineTo(20, 24); x.bezierCurveTo(16, 40, 20, 54, 22, 70); x.closePath(); fil(x, lg(x, 0, -70, 0, 70, "#f6f7ff", "#b9bdd6")); out(x, 5); for (const [X, Y] of [[-40, -50], [-14, -66], [12, -68], [38, -50]]) { ell(x, X, Y, 4, 7, X * .012); fil(x, "#7a0d1c"); } x.beginPath(); x.moveTo(-32, 44); x.quadraticCurveTo(0, 56, 32, 44); x.lineTo(44, 74); x.lineTo(-44, 74); x.closePath(); fil(x, "#b5172a"); out(x, 5); }, 2);
const wisp = (x, X, Y, r, T, i) => { const k = 1 + Math.sin(T * 6 + i * 2) * .12; x.fillStyle = rg(x, X, Y, 0, r * 2.6, "rgba(120,220,255,.5)", "rgba(80,150,255,0)"); x.fillRect(X - r * 3, Y - r * 3, r * 6, r * 6); x.beginPath(); x.moveTo(X - r * .8, Y); x.bezierCurveTo(X - r, Y - r * k, X, Y - r * 1.2 * k, X + Math.sin(T * 7 + i) * r * .5, Y - r * 2.3 * k); x.bezierCurveTo(X + r * .5, Y - r, X + r, Y - r * .6, X + r * .8, Y); x.arc(X, Y, r * .8, 0, Math.PI); fil(x, "#9fe6ff"); ell(x, X, Y, r * .4, r * .5); fil(x, "#fff"); };

const T1 = 260, T2 = 950, T3 = 980, T4 = 1720;
export function place(g, id, t) {
  if (g.ph !== "show" || !g.was) return { p: g.pos[id], dead: !!g.dead[id], k: 0 };
  const w = g.was, e = g.ev, up = e.up[id] || 0, a = w.pos[id], b = a + up, run = up ? sm((t - T1) / (T2 - T1)) : 0;

  if (e.got.includes(id)) return { p: b, dead: t >= T4, k: run, fall: !up && t > T1, got: 1 };
  return { p: lerp(a, b, run), dead: false, k: up && t > T1 && t < T2 ? 1 : 0, fall: !up && t > T1 && t < T4 };
}
export const boss = (g, t) => g.ph === "show" && g.was ? lerp(g.was.gp, g.gp, sm((t - T3) / (T4 - T3))) : g.gp;

function scene(cv, api) {

  const x = cv.getContext("2d"), fx = new FX(), actor = {}; let W = 1, H = 1, D = 1, bg = null, cap = 2, slow = 0, last = performance.now(), T = 0, cue = "", hush = 0;
  const fit = () => { W = cv.clientWidth || 1; H = cv.clientHeight || 1; D = Math.min(devicePixelRatio || 1, 2, cap); cv.width = W * D; cv.height = H * D; bg = document.createElement("canvas"); bg.width = cv.width; bg.height = cv.height; const b = bg.getContext("2d"); b.scale(D, D); hall(b, W, H); }; fit();
  const ro = window.ResizeObserver && new ResizeObserver(() => (cv.clientWidth !== W || cv.clientHeight !== H) && fit()); ro?.observe(cv); addEventListener("resize", fit);
  const who = id => { const c = api.c, av = c.P(id)?.av, sig = av?.join(); let A = actor[id]; if (!A || A.sig !== sig) { const d = !document.documentElement.classList.contains("no3d") && c.actor?.(id, "flee") || (av && flatActor(av, .78)); if (!d) return null; A = actor[id] = { sig, d }; } return A.d; };
  // 變成鬼的人：同一張臉，整個人泛青光
  const pale = document.createElement("canvas"), px = pale.getContext("2d"); pale.width = pale.height = 260;
  const ghost = (A, X, Y, h, ph) => { px.globalCompositeOperation = "source-over"; px.globalAlpha = 1; px.clearRect(0, 0, 260, 260); A.draw(px, 130, 250, 260, { ph: 0, m: 0 }); px.globalCompositeOperation = "source-atop"; px.fillStyle = lg(px, 0, 0, 0, 260, "rgba(150,225,255,.5)", "rgba(70,130,235,.78)"); px.fillRect(0, 0, 260, 260); px.globalCompositeOperation = "destination-out"; px.fillStyle = lg(px, 0, 165, 0, 250, "rgba(0,0,0,0)", "rgba(0,0,0,1)"); px.fillRect(0, 165, 260, 95); x.globalAlpha = .88; x.drawImage(pale, X - h / 2, Y - h * .96 - h * .1 + Math.sin(ph) * h * .035, h, h); x.globalAlpha = 1; };
  const step = (dt, now) => {
    const c = api.c, g = c.g, C = cam(W, H), t = fx.calm && g.ph === "show" ? 3000 : c.sess.now() - g.since; if (!fx.calm) T += dt; const me = c.me, tv = c.sess.screen;
    // 聲音和震動跟著經過走，每件事只響一次
    if (g.ph === "show" && g.ev) { const e = g.ev, k = t < T1 ? "" : t < T2 ? "run" : t < T4 ? "gh" : "end", key = g.r + k; if (k && cue !== key) { cue = key; if (k === "run") { if (e.hit.length) sfx("swing"); g.ids.forEach(i => { const { X, Y, h } = lane(g, i, g.pos[i]); if (!e.up[i]) fx.burst(X, Y, 7, { c: ["#d8cfc6", "#a99"], k: "smoke", s: h * .12, v: 70 }); }); if (e.up[me]) buzz(20); else if (!g.was.dead[me]) sfx("land"); } if (k === "gh" && g.gp > g.was.gp) sfx("ghost"); if (k === "end" && e.got.length) { sfx("scream"); fx.shake(4); e.got.forEach(i => { const { X, Y, h } = lane(g, i, g.gp); fx.burst(X, Y - h * .28, 12, { c: ["#ff5a5a", "#9fe6ff", "#fff"], v: 230, s: 7 }); if (i === me) buzz([120, 50, 200]); }); } if (k === "end" && !hush && g.over && !e.got.length) sfx("win"); } }
    if (g.ph === "ask") { const n = Math.ceil(g.len - t / 1000), key = g.r + "t" + n; if (n < 4 && n > 0 && cue !== key) { cue = key; sfx("tick"); } }
    const [ox, oy] = fx.off(); x.setTransform(D, 0, 0, D, 0, 0); x.save(); x.translate(ox, oy); x.drawImage(bg, 0, 0, W, H);
    // 壁燈，忽明忽暗
    for (const sd of [-1, 1]) [-12.2, -6.8, -1.4, 4.1, 9.6].forEach((p, i) => { const s = C.s(p + (sd > 0 ? 3 : 0)), X = C.vx + sd * C.w(s) * .985, Y = lerp(C.y(s), C.top(s), .63), z = H * .06 * s, on = fx.calm ? 1 : Math.sin(T * 23 + i * 7 + sd) > -.93 || Math.sin(T * 1.7 + i * 3) < .4 ? 1 : .25; if (on) { x.globalCompositeOperation = "lighter"; x.fillStyle = rg(x, X, Y, 0, z * 7, `rgba(255,176,84,${.36 * on})`, "rgba(255,120,40,0)"); x.fillRect(X - z * 7, Y - z * 7, z * 14, z * 14); x.globalCompositeOperation = "source-over"; } x.beginPath(); x.moveTo(X - z * .6, Y - z * .7); x.lineTo(X + z * .6, Y - z * .7); x.lineTo(X + z * .34, Y + z * .5); x.lineTo(X - z * .34, Y + z * .5); x.closePath(); fil(x, on ? "#ffe2a0" : "#5a4a3c"); out(x, Math.max(1, 2.4 * s), "#2a140c"); });
    x.fillStyle = lg(x, 0, H, 0, H * .7, "rgba(60,230,140,.34)", "rgba(60,230,140,0)"); x.fillRect(0, H * .7, W, H * .3);
    const bp = boss(g, t), L = g.ids.map(id => ({ id, ...place(g, id, t) }));
    const s = C.s(bp / (g.step || 1)), X = C.vx + Math.sin(T * 1.1) * C.w(s) * .12;
    const h = H * .94 * s, Y = C.y(s) - h * .62 + Math.sin(T * 2.1) * h * .02, z = h / 350;
    const grab = g.ph === "show" && t > T3 && t < T4 + 500 ? sm((t - T3) / 500) : 0;
    x.fillStyle = rg(x, X, Y, 0, h * .85, "rgba(225,24,48,.4)", "rgba(120,0,30,0)"); x.fillRect(X - h, Y - h, h * 2, h * 2); ell(x, X, C.y(s), h * .24, h * .035); fil(x, "rgba(0,0,0,.45)"); put(x, lady(), X, Y, z, Math.sin(T * 1.6) * .03); for (const d of [-1, 1]) { x.save(); x.translate(X + d * h * (.27 - grab * .06), Y - h * (.02 + grab * .1) + Math.sin(T * 3 + d) * h * .02); x.rotate(d * (.35 - grab * .2) + Math.sin(T * 2.4 + d) * .06); x.scale(d * (1 + grab * .5), 1 + grab * .5); put(x, claw(), 0, 0, z * .82); x.restore(); }
    api.targets = [];
    for (const q of L) {
      const { X, Y, h, w, n } = lane(g, q.id, q.p), A = who(q.id), mine = q.id === (api.focus || me) && !tv;
      if (me in g.v) api.targets.push({id:q.id,x:X,y:Y-h/2+7,w,h:h+22});
      if (!q.dead) { ell(x, X, Y, h * .2, h * .035); fil(x, "rgba(0,0,0,.45)"); }
      if (A) {
        if (q.dead) {
          ghost(A, X, Y, h, T * 2.4 + n);
          wisp(x, X + h * .32, Y - h * (.7 + Math.sin(T * 2 + n) * .05), h * .055, T, n);
        } else if (q.fall) {
          const angle = 1.45 * sm((t - T1) / 260), side = X < W / 2 ? 1 : -1;
          const size = lerp(h, Math.min(h, w * .8), Math.sin(angle));
          x.save();
          x.translate(X - side * size * .45 * Math.sin(angle), Y - size * .22 * Math.sin(angle));
          x.rotate(side * angle);
          A.draw(x, 0, 0, size, { ph: 0, m: 0 });
          x.restore();
          for (let i = 0; i < 3; i++) {
            const a = T * 4 + i * 2.1;
            put(x, star(), X + Math.cos(a) * size * .19, Y - size * .65 + Math.sin(a) * size * .06, size / 330);
          }
        } else {
          const ph = T * (q.k ? 17 : 10) + n * 1.7;
          A.draw(x, X, Y - Math.abs(Math.sin(ph)) * h * .025, h, { ph, m: 1 });
        }
        if (q.got && t > T3) {
          const f = sm((t - T3) / (T4 - T3));
          put(x, claw(), X, Y - h * lerp(.97, q.dead ? .5 : .28, f), h / 282);
        }
      }
      const big = tv && !c.sess.fan, size = big ? 22 : 13;
      const distance = g.pos[q.id] - g.gp;
      const name = fitName(c.raw(q.id) + " " + distance + "格", w - 6, size, big ? 16 : 10);
      const fit = Math.min(1, (w - 4) / name.width);
      const color = mine ? "#ffcf33" : q.dead ? "#a8e4ff" : "#fff3dc";
      x.save();
      x.translate(X, Y + name.height / 2 + 2);
      x.scale(fit, 1);
      drawName(x, name, 0, 0, color, INK);
      x.restore();

    }

    // 鬼離你多近，畫面邊緣就多紅
    const mp = L.find(q => q.id === me); if (mp && !mp.dead && !tv && g.ph !== "count") { const k = clamp(1 - (mp.p - bp) / 4, 0, 1) * (.55 + Math.sin(T * 6) * .25); if (k > .05) { x.fillStyle = rg(x, W / 2, H / 2, Math.min(W, H) * .32, Math.max(W, H) * .72, "rgba(200,0,20,0)", `rgba(200,0,20,${k * .62})`); x.fillRect(-20, -20, W + 40, H + 40); } }
    fx.step(dt); fx.draw(x); x.restore();

  };
  // 各自佔一條跑道，倒下和名字都留在自己的範圍。
  const lane = (g, id, p) => {
    const count = g.ids.length, n = g.ids.indexOf(id);
    const rows = (W - 10) / count < 61 ? 2 : 1, per = Math.ceil(count / rows);
    const row = Math.floor(n / per), cols = row ? count - per : per;
    const w = Math.max(6, (W - 10) / per), X = W / 2 + (n % per - (cols - 1) / 2) * w;
    const step = Math.max(28, H - 50), progress = clamp((p - g.gp) / 13, 0, 1);
    const band = H * .39, travel = rows === 2 ? band * .2 : step * .30;
    const Y = H - (W > 850 ? 54 : 32) - travel * (1 - progress) - (rows - 1 - row) * band;
    const h = Math.min(w * .98, rows === 2 ? Math.max(20,band - travel - 32) : Math.max(22,step * .50));
    return { X, Y, h, w, n };
  };
  const star = () => sprite("hstar", 40, 40, x => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 8 : 17; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); fil(x, "#ffcf33"); out(x, 3); });
  const loop = (n, first) => { if (first) last = n; const raw = Math.max(0, Math.min(.25, (n - last) / 1000)); last = n; if (raw < .2) { slow += (raw * 1000 - slow) * .02; if (slow > 25 && D > 1) { cap = Math.max(1, D - .35); slow = 14; fit(); } } step(Math.min(.05, raw), n); for (const k in actor) if (actor[k].d.warm()) break; }; const animation = canvasLoop(cv, loop);
  return () => { animation.stop(); ro?.disconnect(); removeEventListener("resize", fit); };
}

export function Haunt({ c }) {
  const { g, me } = c, cv = useRef(), api = useRef({}), tv = c.sess.screen, inn = g.ids.includes(me) && !tv;
  const ask = g.ph === "ask", show = g.ph === "show", done = me in g.v, [late, setL] = useState(false);
  const [focus,setFocus] = useState(null);
  const watching = ask && me in g.v && focus?.r === g.r ? focus.id : null;
  const follow = e => {
    if (!ask || !(me in g.v)) return;
    const rect = cv.current.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top;
    const hit = api.current.targets?.find(b => Math.abs(b.x-x)<=b.w/2 && Math.abs(b.y-y)<=b.h/2);
    if (hit) setFocus({r:g.r,id:hit.id});
  };
  api.current.focus = watching;
  api.current.c = c;
  useEffect(() => scene(cv.current, api.current), []);
  useEffect(() => { if (c.sess.mode !== "room" || (c.sess.tv ? tv : c.boss)) music("spook"); return () => music(null); }, [c.boss, c.sess.tv > 0]);
  useEffect(() => {
    setL(false);
    if (ask) sfx("card");
    if (!show) return;
    const h = setTimeout(() => setL(true), Math.max(0, T4 - (c.sess.now() - g.since)));
    return () => clearTimeout(h);
  }, [g.r]);
  const pick = i => { if (!ask || !inn || done) return; sfx("tap"); buzz(12); c.act("ans", i); };
  api.current.pick = pick;
  useEffect(() => { const f = e => { const i = "1234".indexOf(e.key); if (e.key.length === 1 && i >= 0 && !e.metaKey && !e.ctrlKey) api.current.pick(i); }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  const picks = i => g.ids.filter(p => g.pk[p] === i);
  const votes = i => {
    const ids = picks(i);
    if (!ids.length) return null;
    if (i !== g.ok) {
      const names = ids.map(c.nm).join("、");
      return html`<strong class="missNames">${[...names].length > 9 ? ids.length + " 人選錯" : names}</strong>`;
    }
    return html`<em>${ids.slice(0, 4).map(p => html`<img key=${p} src=${c.pic(c.P(p)?.av)} alt=${c.raw(p)}/>`)}${ids.length > 4 && html`<small>+${ids.length - 4}</small>`}</em>`;
  };
  const good = show && g.ev.hit.includes(me);
  const before = show ? g.was.pos[me] - g.was.gp : 0, after = g.pos[me] - g.gp;
  const say = !show ? "" : late && g.ev.got.length ? (g.ev.got.length === 1 ? c.nm(g.ev.got[0]) : g.ev.got.length + " 人") + "被抓，結束！"
    : !inn ? g.ev.hit.length + " 人答對" : (good ? g.ev.up[me] === 3 ? "最快答對" : "答對" : me in g.pk ? "答錯" : "沒答") + "，離鬼 " + before + " 格變 " + after + " 格";
  const need = g.need || [], waiting = need.filter(i => !(i in g.v)), ok = need.length - waiting.length;
  return html`<div class=${"arc hau" + (tv && !c.sess.fan ? " big" : "")}><div class="hcv"><canvas ref=${cv} onClick=${follow}/></div>
    <div class="hpn">${g.q && html`
      <div class="hbar"><b>第 ${g.n} 題 / ${GOAL}</b>${ask ? html`<i><u key=${g.r} style=${`animation-duration:${g.len}s;animation-delay:-${Math.max(0, (c.sess.now() - g.since) / 1000)}s`}/></i><b>${ok}/${need.length}</b>` : html`<i class="z"></i>`}</div>
      <div class="hqs" key=${g.n}><p>${Zh(g.q)}</p></div>
      <div class=${show ? "hop revealed" : "hop"}>${g.o.map((t, i) => html`<button key=${g.n + "-" + i} class=${show ? i === g.ok ? "ok" : g.pk[me] === i && inn ? "no" : "dim" : ""} aria-pressed=${inn && (show ? g.pk[me] === i : done && g.v[me] === i)} disabled=${!ask || !inn || done} onClick=${() => pick(i)}><span>${Zh(t)}</span>${show && votes(i)}</button>`)}</div>
      <div class="hft">${show ? html`<b class=${"hsay" + (good ? " y" : " x")} role="status">${say}</b>` : ask && waiting.length===1 && waiting[0]!==me ? html`<span>只等${c.raw(waiting[0])}</span>` : watching ? html`<span>${c.nm(watching)} · 離鬼 ${g.pos[watching]-g.gp} 格 · ${watching in g.v?"已答":"作答中"}</span>` : inn && done ? html`<span>已選「${g.o[g.v[me]]}」</span>` : inn && html`<span>鬼在你身後 <b>${after} 格</b>　${after === 1 ? "答錯就被抓" : g.n === GOAL ? "最近的喝" : "被抓就結束"}</span>`}</div>`}
    </div></div>`;
}
