import { flatActor } from "./flat.js";
// 抓交替：鬧鬼老旅社的走廊。大家往鏡頭這邊逃，紅衣女鬼在後面追。題目和答案在下面
import { html, useEffect, useRef, useState } from "../vendor/preact.js";
import { tagLayout, teamMark, TAU, clamp, lerp, rr, ell, lg, rg, rng, txt, label, put, sprite, FX, BODY, SIGN } from "./fx.js";
import { Zh } from "./play.js";
import { sfx, buzz, music } from "./audio.js";
import { teamName } from "../shared/engine.js";
import { GOAL, START, HX, SHOW } from "../shared/haunt.js";

const short = n => [...n].length > 6 ? [...n].slice(0, 5).join("") + "…" : n, INK = "#1a0f14", TC = ["#2f7fd0", "#e0321f"], sm = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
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

const HAND = html`<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M31 92c-8-14-19-23-22-35-1-6 7-8 11-2l9 12-7-45c-1-8 9-10 11-2l8 32 2-39c0-8 11-8 11 0l2 39 9-33c2-8 12-5 11 3l-6 38 10-12c5-6 12-2 9 5-6 14-14 26-20 39-8 8-30 9-38 0z" fill="#a90f1f"/><path d="M36 96c2 6 1 10 0 14M55 97c1 8 0 12 1 18" stroke="#a90f1f" stroke-width="5" stroke-linecap="round"/></svg>`;

// 每一格走到哪：先看答案、往前跑、抓交替、鬼追上來
const T1 = 1000, T2 = 2300, T3 = 3300, T4 = 4300;
export function place(g, id, t) {
  if (g.ph !== "show" || !g.was) return { p: g.pos[id], dead: !!g.dead[id], k: 0 };
  const w = g.was, e = g.ev, up = e.up[id] || 0, a = w.pos[id], b = a + up, run = up ? sm((t - T1) / (T2 - T1)) : 0, sw = e.swap.find(s => s.includes(id)), was = !!w.dead[id];
  if (sw) { const [gh, pr] = sw, q = w.pos[pr], k = sm((t - T2) / 700), done = t > T2 + 700; return gh === id ? done ? { p: lerp(q, g.pos[id], sm((t - T2 - 700) / 500)), dead: false, k: 0, lead: 1 } : { p: lerp(a, q, k), dead: true, k: 0, lunge: k } : done ? { p: lerp(q, g.gp, sm((t - T2 - 900) / 900)), dead: true, k: 0 } : { p: q, dead: false, k: 0, fall: t > T1 }; }
  if (was) return { p: lerp(a, g.gp, sm((t - T3) / (T4 - T3))), dead: true, k: 0 };
  if (e.got.includes(id)) return { p: b, dead: t > T4 - 120, k: run, fall: !up && t > T1, got: 1 };
  return { p: lerp(a, b, run), dead: false, k: up && t > T1 && t < T2 ? 1 : 0, fall: !up && t > T1 && t < T4 };
}
export const boss = (g, t, el) => g.ph === "show" && g.was ? lerp(g.was.gp + .45, g.gp, sm((t - T3) / (T4 - T3))) : g.ph === "ask" ? g.gp + .45 * clamp(el, 0, 1) : g.gp;

function scene(cv, api) {
  const placeTag = tagLayout();
  const x = cv.getContext("2d"), fx = new FX(), actor = {}, tint = new Map(); let W = 1, H = 1, D = 1, bg = null, cap = 2, slow = 0, raf, last = performance.now(), T = 0, cue = "", hush = 0;
  const fit = () => { W = cv.clientWidth || 1; H = cv.clientHeight || 1; D = Math.min(devicePixelRatio || 1, 2, cap); cv.width = W * D; cv.height = H * D; bg = document.createElement("canvas"); bg.width = cv.width; bg.height = cv.height; const b = bg.getContext("2d"); b.scale(D, D); hall(b, W, H); }; fit();
  const ro = window.ResizeObserver && new ResizeObserver(() => (cv.clientWidth !== W || cv.clientHeight !== H) && fit()); ro?.observe(cv); addEventListener("resize", fit);
  const who = id => { const c = api.c, av = c.P(id)?.av, sig = av?.join(); let A = actor[id]; if (!A || A.sig !== sig) { const d = c.actor?.(id, "flee") || (c.sess.screen && av && flatActor(av, .32)); if (!d) return null; A = actor[id] = { sig, d }; } return A.d; };
  // 變成鬼的人：同一張臉，整個人泛青光
  const pale = document.createElement("canvas"), px = pale.getContext("2d"); pale.width = pale.height = 260;
  const ghost = (A, X, Y, h, ph) => { px.globalCompositeOperation = "source-over"; px.globalAlpha = 1; px.clearRect(0, 0, 260, 260); A.draw(px, 130, 250, 260, { ph: 0, m: 0 }); px.globalCompositeOperation = "source-atop"; px.fillStyle = lg(px, 0, 0, 0, 260, "rgba(150,225,255,.5)", "rgba(70,130,235,.78)"); px.fillRect(0, 0, 260, 260); px.globalCompositeOperation = "destination-out"; px.fillStyle = lg(px, 0, 165, 0, 250, "rgba(0,0,0,0)", "rgba(0,0,0,1)"); px.fillRect(0, 165, 260, 95); x.globalAlpha = .88; x.drawImage(pale, X - h / 2, Y - h * .96 - h * .1 + Math.sin(ph) * h * .035, h, h); x.globalAlpha = 1; };
  const step = (dt, now) => {
    const c = api.c, g = c.g, C = cam(W, H), t = c.sess.now() - g.since, el = g.ph === "ask" ? t / (g.len * 1000) : 0; T += dt; const me = c.me, tv = c.sess.screen;
    // 聲音和震動跟著經過走，每件事只響一次
    if (g.ph === "show" && g.ev) { const e = g.ev, k = t < T1 ? "" : t < T2 ? "run" : t < T3 ? "sw" : t < T4 ? "gh" : "end", key = g.r + k; if (k && cue !== key) { cue = key; const s = C.s(g.gp); if (k === "run") { if (e.hit.length) sfx("swing"); g.ids.forEach(i => { const q = g.was.pos[i]; if (e.up[i]) { const z = C.s(q + e.up[i]); fx.pop("+" + e.up[i], lane(g, i, C, z), C.y(z) - H * .55 * z, i === e.fast ? "#ffcf33" : "#bff0c6", Math.max(20, 44 * z)); } else if (!g.was.dead[i]) { const z = C.s(q); fx.burst(lane(g, i, C, z), C.y(z), 7, { c: ["#d8cfc6", "#a99"], k: "smoke", s: 16 * z + 4, v: 70 }); } }); if (e.up[me]) buzz(20); else if (!g.was.dead[me]) sfx("land"); } if (k === "sw" && e.swap.length) { sfx("grab"); fx.shake(9); e.swap.forEach(([a, b]) => { const z = C.s(g.was.pos[b]); setTimeout(() => { fx.burst(lane(g, b, C, z), C.y(z) - H * .28 * z, 26, { c: ["#9fe6ff", "#fff", "#ffcf33"], v: 260, s: 7 }); fx.ring(lane(g, b, C, z), C.y(z) - H * .28 * z, 120 * z + 20, "#9fe6ff", .5, 9); }, 640); if (a === me) buzz([30, 40, 30]); if (b === me) buzz([90, 40, 160]); }); } if (k === "gh" && g.gp > g.was.gp) sfx("ghost"); if (k === "end" && e.got.length) { sfx("scream"); fx.shake(16); e.got.forEach(i => { const z = C.s(g.gp); fx.burst(lane(g, i, C, z), C.y(z) - H * .28 * z, 22, { c: ["#ff5a5a", "#9fe6ff", "#fff"], v: 230, s: 7 }); if (i === me) buzz([120, 50, 200]); }); } if (k === "end" && !hush && g.over) sfx("win"); } }
    if (g.ph === "ask") { const n = Math.ceil(g.len - t / 1000), key = g.r + "t" + n; if (n < 4 && n > 0 && cue !== key) { cue = key; sfx("tick"); } }
    const [ox, oy] = fx.off(), sway = g.ph === "ask" && g.hx === "swap" && !fx.calm ? Math.sin(T * 1.3) * .035 : 0; x.setTransform(D, 0, 0, D, 0, 0); x.save(); x.translate(ox, oy); if (sway) { x.translate(W / 2, H / 2); x.rotate(sway); x.scale(1.08, 1.08); x.translate(-W / 2, -H / 2); } x.drawImage(bg, 0, 0, W, H);
    // 壁燈，忽明忽暗
    const off = g.ph === "ask" && g.hx === "dark"; for (const sd of [-1, 1]) [-12.2, -6.8, -1.4, 4.1, 9.6].forEach((p, i) => { const s = C.s(p + (sd > 0 ? 3 : 0)), X = C.vx + sd * C.w(s) * .985, Y = lerp(C.y(s), C.top(s), .63), z = H * .06 * s, on = off ? 0 : Math.sin(T * 23 + i * 7 + sd) > -.93 || Math.sin(T * 1.7 + i * 3) < .4 ? 1 : .25; if (on) { x.globalCompositeOperation = "lighter"; x.fillStyle = rg(x, X, Y, 0, z * 7, `rgba(255,176,84,${.36 * on})`, "rgba(255,120,40,0)"); x.fillRect(X - z * 7, Y - z * 7, z * 14, z * 14); x.globalCompositeOperation = "source-over"; } x.beginPath(); x.moveTo(X - z * .6, Y - z * .7); x.lineTo(X + z * .6, Y - z * .7); x.lineTo(X + z * .34, Y + z * .5); x.lineTo(X - z * .34, Y + z * .5); x.closePath(); fil(x, on ? "#ffe2a0" : "#5a4a3c"); out(x, Math.max(1, 2.4 * s), "#2a140c"); });
    x.fillStyle = lg(x, 0, H, 0, H * .7, "rgba(60,230,140,.34)", "rgba(60,230,140,0)"); x.fillRect(0, H * .7, W, H * .3);
    const tags = tv && !c.sess.fan && W >= 900 ? [] : null;
    // 先畫遠的
    const bp = boss(g, t, el), L = g.ids.map(id => ({ id, ...place(g, id, t) })).sort((a, b) => a.p - b.p || (a.id < b.id ? -1 : 1)); let drawn = false;
    const lady1 = () => { drawn = true; const s = C.s(bp), X = C.vx + Math.sin(T * 1.1) * C.w(s) * .12, h = H * 1.12 * s, Y = C.y(s) - h * .52 + Math.sin(T * 2.1) * h * .02, z = h / 350, grab = g.ph === "show" && t > T3 && t < T4 + 500 ? sm((t - T3) / 500) : 0; x.fillStyle = rg(x, X, Y, 0, h * .85, "rgba(225,24,48,.4)", "rgba(120,0,30,0)"); x.fillRect(X - h, Y - h, h * 2, h * 2); ell(x, X, C.y(s), h * .24, h * .035); fil(x, "rgba(0,0,0,.45)"); put(x, lady(), X, Y, z, Math.sin(T * 1.6) * .03); for (const d of [-1, 1]) { x.save(); x.translate(X + d * h * (.27 - grab * .06), Y - h * (.02 + grab * .1) + Math.sin(T * 3 + d) * h * .02); x.rotate(d * (.35 - grab * .2) + Math.sin(T * 2.4 + d) * .06); x.scale(d * (1 + grab * .5), 1 + grab * .5); put(x, claw(), 0, 0, z * .82); x.restore(); } };
    for (const q of L) {
      if (!drawn && q.p > bp + .01) lady1(); const s = C.s(q.p), n = g.ids.indexOf(q.id), st = g.ids.length > 4 && n % 2 ? 15 * (tv ? clamp(H / 420, 1, 2.6) : 1) : 0, X = q.lunge ? lerp(lane(g, q.id, C, s), lane(g, g.ev.swap.find(e => e[0] === q.id)[1], C, s), q.lunge) : lane(g, q.id, C, s), Y = C.y(s), h = H * .94 * s, A = who(q.id), mine = q.id === me && !tv;
      if (g.over && !q.dead && q.p >= GOAL && t > T4) { x.fillStyle = rg(x, X, Y - h * .5, 0, h * .8, "rgba(120,255,170,.5)", "rgba(120,255,170,0)"); x.fillRect(X - h, Y - h * 1.4, h * 2, h * 2); }
      if (!q.dead) { ell(x, X, Y, h * .2, h * .035); fil(x, "rgba(0,0,0,.45)"); }
      if (A) { if (q.dead) { ghost(A, X, Y, h, T * 2.4 + n); wisp(x, X + h * .32, Y - h * (.7 + Math.sin(T * 2 + n) * .05), h * .055, T, n); } else if (q.fall) { x.save(); x.translate(X, Y - h * .03); x.rotate((X < W / 2 ? 1 : -1) * 1.34 * sm((t - T1) / 260)); A.draw(x, 0, h * .1, h, { ph: 0, m: 0 }); x.restore(); for (let i = 0; i < 3; i++) { const a = T * 4 + i * 2.1; put(x, star(), X + (X < W / 2 ? 1 : -1) * h * .72 + Math.cos(a) * h * .16, Y - h * .3 + Math.sin(a) * h * .05, h / 420); } } else { const v = q.k ? 17 : g.ph === "count" ? 6 : 10, ph = T * v + n * 1.7; A.draw(x, X, Y - Math.abs(Math.sin(ph)) * h * .025, h, { ph, m: 1 }); } }
      const big = tv || mine || g.ids.length < 7, ny = q.fall ? Y - h * .42 : Y - h * .93 - st; if (tags) {
        const name = short(c.raw(q.id)), tag = placeTag(q.id,tags, W, H, X, ny, [...name].length * 12 + 4, 15, [0,-32,32,-64,64,96,-96]);
        if (tag) label(x, name, tag.x, tag.y, 24, q.dead ? "#a8e4ff" : "#fff3dc", { f: BODY, w: 900, o: INK, lw: 5 });
      } else if (big && !(q.dead && !mine && !tv && g.ids.length > 4)) label(x, mine ? "你" : short(c.raw(q.id)), X, ny, Math.round(clamp(30 * s, 13, 21) * (tv ? clamp(H / 420, 1, 2.6) : 1)), mine ? "#ffcf33" : q.dead ? "#a8e4ff" : "#fff3dc", { f: BODY, w: 900, o: INK, lw: 5 }); if (g.A && !q.dead) { rr(x, X - h * .1, ny + 12, h * .2, 5, 2.5); fil(x, TC[+g.B.includes(q.id)]); teamMark(x,X,ny+15,+g.B.includes(q.id)); }
    }
    if (!drawn) lady1();
    if (g.ph === "ask" && g.hx === "fog") for (let i = 0; i < 5; i++) { const X = (i * .31 + T * .03 * (1 + i % 3)) % 1.4 * W - W * .2, Y = H * (.45 + i % 3 * .17), r = W * .42; x.fillStyle = rg(x, X, Y, 0, r, "rgba(214,224,232,.3)", "rgba(214,224,232,0)"); x.fillRect(X - r, Y - r, r * 2, r * 2); }
    if (off) { x.fillStyle = "rgba(3,2,10,.8)"; x.fillRect(-20, -20, W + 40, H + 40); x.globalCompositeOperation = "lighter"; const X = W / 2 + Math.sin(T * 1.2) * W * .2, Y = H * .55; x.fillStyle = rg(x, X, Y, 0, H * .42, "rgba(255,236,180,.3)", "rgba(255,236,180,0)"); x.fillRect(0, 0, W, H); x.globalCompositeOperation = "source-over"; }
    // 鬼離你多近，畫面邊緣就多紅
    const mp = L.find(q => q.id === me); if (mp && !mp.dead && !tv && g.ph !== "count") { const k = clamp(1 - (mp.p - bp) / 4, 0, 1) * (.55 + Math.sin(T * 6) * .25); if (k > .05) { x.fillStyle = rg(x, W / 2, H / 2, Math.min(W, H) * .32, Math.max(W, H) * .72, "rgba(200,0,20,0)", `rgba(200,0,20,${k * .62})`); x.fillRect(-20, -20, W + 40, H + 40); } }
    fx.step(dt); fx.draw(x); x.restore();
    if (g.ph === "ask") api.sweep?.(T, t);
  };
  const lane = (g, id, C, s) => { const n = g.ids.length, i = g.ids.indexOf(id), u = n < 2 ? 0 : (i * 2 / (n - 1) - 1); return C.vx + u * Math.min(C.w(s) * .72, W * .43 * Math.sqrt(s)) * (n < 4 ? .62 : 1); };
  const star = () => sprite("hstar", 40, 40, x => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 8 : 17; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); fil(x, "#ffcf33"); out(x, 3); });
  const loop = n => { raf = requestAnimationFrame(loop); const raw = Math.max(0, Math.min(.25, (n - last) / 1000)); last = n; if (raw < .2) { slow += (raw * 1000 - slow) * .02; if (slow > 25 && D > 1) { cap = Math.max(1, D - .35); slow = 14; fit(); } } step(Math.min(.05, raw), n); for (const k in actor) if (actor[k].d.warm()) break; }; raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); ro?.disconnect(); removeEventListener("resize", fit); };
}

const PERM = [[0, 1, 2, 3], [1, 3, 0, 2], [3, 2, 1, 0], [2, 0, 3, 1]];
export function Haunt({ c }) {
  const { g, me } = c, cv = useRef(), qr = useRef(), api = useRef({}), tv = c.sess.screen, inn = g.ids.includes(me) && !tv, dead = !!g.dead[me], ask = g.ph === "ask", show = g.ph === "show", [n, setN] = useState(null), [wipe, setW] = useState([]), [turn, setT] = useState(0), [late, setL] = useState(0), pt = useRef(null); api.current.c = c;
  useEffect(() => scene(cv.current, api.current), []);
  api.current.sweep = (T, t) => { const e = qr.current; if (!e) return; if (g.hx === "dark") { const r = e.getBoundingClientRect(), p = pt.current; e.style.setProperty("--mx", (p ? p[0] - r.left : r.width * (.5 + Math.sin(T * 1.15) * .46)) + "px"); e.style.setProperty("--my", (p ? p[1] - r.top : r.height * (.5 + Math.sin(T * 2.9) * .28)) + "px"); } else if (g.hx === "fog") e.style.filter = `blur(${Math.max(0, 11 - t / 520).toFixed(1)}px)`; };
  useEffect(() => { if (c.sess.mode !== "room" || (c.sess.tv ? tv : c.boss)) music("spook"); return () => music(null); }, [c.boss, c.sess.tv > 0]);
  useEffect(() => { if (g.ph !== "count") { setN(null); return; } let p = null; const f = () => { const v = Math.ceil((g.since + 3400 - 350 - c.sess.now()) / 1000), k = v > 3 ? 3 : v < 1 ? null : v; if (k !== p) { p = k; setN(k); if (k) sfx("count"); } }, h = setInterval(f, 60); f(); return () => clearInterval(h); }, [g.ph]);
  useEffect(() => { setW([]); setT(0); setL(0); pt.current = null; if (ask) sfx(g.hx ? "ghost" : "card"); if (!show) return; if (inn) sfx(g.ev.hit.includes(me) ? "ok" : "bad"); const h = setTimeout(() => setL(1), T4); return () => clearTimeout(h); }, [g.r]);
  useEffect(() => { if (!ask || g.hx !== "swap" || me in g.v) return; const h = setInterval(() => { setT(z => z + 1); sfx("whoosh"); }, 2300); return () => clearInterval(h); }, [g.r, me in g.v]);
  const by = ask && inn && g.boo?.[me]; useEffect(() => { if (by) { sfx("scream"); buzz([60, 40, 120]); } }, [by, g.r]);
  const done = me in (g.v || {}), pick = i => { if (!ask || !inn || done) return; if (by && !wipe.includes(i)) { sfx("squish"); setW([...wipe, i]); return; } sfx("tap"); buzz(12); c.act("ans", i); }; api.current.pick = pick;
  useEffect(() => { const f = e => { const i = "1234".indexOf(e.key); if (e.key.length === 1 && i >= 0 && !e.metaKey && !e.ctrlKey) api.current.pick(i); }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  const pm = PERM[turn % 4], move = i => { if (!ask || g.hx !== "swap") return ""; const k = pm[i]; return `transform:translate(calc(${k % 2 - i % 2}*(100% + 8px)),calc(${(k >> 1) - (i >> 1)}*(100% + 8px)))`; }, up = show && g.ev.up[me], sw = show && g.ev.swap.find(s => s.includes(me)), got = show && g.ev.got.includes(me), picks = i => show ? g.ids.filter(p => g.pk[p] === i) : [];
  const votes = i => {
    const ids = picks(i);
    if (!ids.length) return null;
    if (i !== g.ok) return html`<strong class="missNames">${ids.map(c.nm).join("、")}</strong>`;
    return html`<em>${ids.slice(0, 4).map(p => html`<img key=${p} src=${c.pic(c.P(p)?.av)} alt=${c.raw(p)}/>`)}${ids.length > 4 && html`<small>+${ids.length - 4}</small>`}</em>`;
  };
  const say = () => { if (!show) return ""; if (late && g.over) { const o = g.ids.filter(i => !g.dead[i] && g.pos[i] >= GOAL); return o.length ? `${o.includes(me) && inn ? "你" : c.names(o)}衝出大門了！` : g.ids.every(i => g.dead[i]) ? "全部被抓走了" : "天亮了，鬼走了"; } if (tv || !inn) return g.ev.swap.length && late ? `${c.raw(g.ev.swap[0][0])}抓了${c.raw(g.ev.swap[0][1])}來替` : g.ev.got.length && late ? `${c.names(g.ev.got)} 被抓了` : g.ev.hit.length ? `${g.ev.hit.length} 個人答對` : "沒人答對"; if (sw) return sw[0] === me ? `你抓了${c.raw(sw[1])}來替，活過來了！` : late ? `你被${c.raw(sw[0])}抓去當替死鬼了` : "答錯了，跌倒"; if (got && late) return "鬼追上你了，換你當鬼"; if (g.was.dead[me]) return g.ev.hit.includes(me) ? "答對了，可惜沒人給你抓" : "答錯了，繼續當鬼"; return up ? `答對了，往前跑 ${up} 格${up > 2 ? "，你最快！" : ""}` : me in g.pk ? "答錯了，跌倒" : "來不及答，跌倒"; };
  const mood = !show ? "" : inn && (g.ev.hit.includes(me) && !(got && late)) || !inn && g.ev.hit.length ? " y" : " x", prey = ask && inn && dead && done && !Object.values(g.boo).includes(me) ? g.ids.filter(i => !g.dead[i] && !(i in g.v) && !(i in g.boo)) : [], mybo = ask && inn && Object.keys(g.boo || {}).find(i => g.boo[i] === me);
  const need = g.need || [], ok = need.filter(i => i in g.v).length;
  return html`<div class=${"arc hau" + (tv && !c.sess.fan ? " big" : "")}><div class="hcv"><canvas ref=${cv}/>${n && html`<div class="ct"><span key=${n}>${n}</span></div>`}${show && html`<b class=${"hsay" + mood} key=${g.r + "" + late} role="status">${say()}</b>`}${ask && g.hx && html`<b class="hsay h" key=${g.r}>${HX[g.hx][0]}<small>${HX[g.hx][1]}</small></b>`}</div>
    <div class="hpn" onPointerMove=${e => { pt.current = [e.clientX, e.clientY]; }} onPointerDown=${e => { pt.current = [e.clientX, e.clientY]; }}>${g.ph === "count" ? html`<div class="hin"><h2>快逃！</h2><p>答對往前跑，答錯會跌倒。</p><p>被紅衣女鬼追上，就換你當鬼。</p>${g.A && inn && html`<p><b style=${`color:${["#8fc4ff", "#ffa08f"][+g.B.includes(me)]}`}>你是${teamName(c.S, +g.B.includes(me))}</b></p>`}${!inn && !tv && html`<p>這局已經開始，你先觀戰。</p>`}</div>` : html`
      <div class="hbar"><b>第 ${g.n} 題</b>${ask ? html`<i><u key=${g.r} style=${`animation-duration:${g.len}s;animation-delay:-${Math.max(0, (c.sess.now() - g.since) / 1000)}s`}/></i><b>${ok}/${need.length}</b>` : html`<i class="z"></i>`}</div>
      <div class=${"hqs " + (ask && g.hx || "")} ref=${qr} key=${"q" + g.n + ask}><p>${Zh(g.q)}</p></div>
      <div class=${show ? "hop revealed" : "hop"}>${g.o.map((t, i) => html`<button key=${g.n + "-" + i} style=${move(i)} class=${show ? i === g.ok ? "ok" : g.pk[me] === i && inn ? "no" : "dim" : ""} aria-pressed=${ask && inn && g.v[me] === i} disabled=${!ask || !inn || done} onClick=${() => pick(i)}><span style=${by && !wipe.includes(i) && !done ? "visibility:hidden" : ""}>${Zh(t)}</span>${show && votes(i)}${by && !wipe.includes(i) && !done && html`<div class="hbl">${HAND}</div>`}</button>`)}</div>
      <div class="hft">${ask && inn ? by && !done ? html`<b>${c.raw(by)}在你畫面上按了血手印，點一下抹掉</b>` : prey.length ? html`<span>去嚇誰？</span>${prey.slice(0, 4).map(i => html`<button key=${i} onClick=${() => { sfx("ghost"); c.act("boo", i); }}><img src=${c.pic(c.P(i)?.av)} alt=""/>${c.raw(i)}</button>`)}` : mybo ? html`<span>${c.raw(mybo)}的畫面都是血手印</span>` : done ? html`<span>${dead ? "猜猜誰會被你抓到？" : `答題前離鬼 ${g.pos[me] - g.gp} 格`}，等 ${need.length - ok} 人</span>` : dead ? html`<b>你是鬼。答對就有機會抓答錯的人來替你</b>` : html`<span>先答對的跑最遠</span>` : ask && !tv ? html`<span>這局先觀戰，下一局換你</span>` : show && !tv ? html`<span>${g.over ? "" : `離大門還有 ${Math.max(0, GOAL - Math.max(...g.ids.map(i => g.dead[i] ? -9 : g.pos[i]), g.gp))} 格`}</span>` : ""}</div>`}
    </div></div>`;
}
