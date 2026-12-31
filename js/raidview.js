import { flatActor } from "./flat.js";
// 酒桶魔王：石頭酒窖裡全桌一起打一隻大酒桶。上面是戰場，下面是預告和攻守按鈕
import { html, useEffect, useRef, useState } from "../vendor/preact.js";
import { fitName, drawName, canvasLoop, TAU, clamp, lerp, rr, ell, lg, rg, rng, txt, label, put, sprite, FX, BODY, tagLayout } from "./fx.js";
import { sfx, buzz, music } from "./audio.js";
import { MV, MAXR, HEARTS, cover } from "../shared/raid.js";

const INK = "#1c0f0c", sm = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const out = (x, w = 3, c = INK) => { x.strokeStyle = c; x.lineWidth = w; x.lineJoin = x.lineCap = "round"; x.stroke(); }, fil = (x, c) => { x.fillStyle = c; x.fill(); };
const poly = (x, ...p) => { x.beginPath(); p.forEach((q, i) => x[i ? "lineTo" : "moveTo"](...q)); x.closePath(); };

// 酒窖：拱頂、磚牆、兩排酒桶、石板地
function cellar(x, W, H) {
  const vx = W / 2, fy = H * .6, q = rng(5); x.fillStyle = lg(x, 0, 0, 0, fy, "#140c14", "#33222a", "#4a3130"); x.fillRect(0, 0, W, H);
  const bw = Math.max(34, W / 11), bh = bw * .46; for (let r = 0, y = 0; y < fy; r++, y += bh) for (let X = r % 2 ? -bw / 2 : 0; X < W; X += bw) { const d = Math.hypot((X + bw / 2 - vx) / W, (y - fy * .55) / H), k = clamp(.5 - d * .75, .04, .42); rr(x, X + 1.5, y + 1.5, bw - 3, bh - 3, 3); x.fillStyle = `rgba(${150 + q() * 40 | 0},${96 + q() * 22 | 0},${72 + q() * 20 | 0},${k})`; x.fill(); }
  // 中間的大拱門，後面透著紅光
  const aw = Math.min(W * .4, H * .62), ah = fy * .94; x.beginPath(); x.moveTo(vx - aw, fy); x.lineTo(vx - aw, fy - ah * .42); x.bezierCurveTo(vx - aw, fy - ah * 1.1, vx + aw, fy - ah * 1.1, vx + aw, fy - ah * .42); x.lineTo(vx + aw, fy); x.closePath(); fil(x, rg(x, vx, fy - ah * .35, 10, aw * 1.25, "#d3552a", "#7a2320", "#260d14")); out(x, Math.max(8, H * .035), "#6b4a3c"); out(x, 3, "#2a1713");
  // 兩邊疊起來的酒桶
  const r = Math.min(H * .1, W * .085); for (const s of [-1, 1]) for (const [c, w] of [[0, 0], [1, 0], [2, 0], [.5, 1], [1.5, 1], [1, 2]]) { const X = s < 0 ? r * .9 + c * r * 2.04 - r * .8 : W - (r * .9 + c * r * 2.04 - r * .8), Y = fy - r * .9 - w * r * 1.76; if (Math.abs(X - vx) < aw + r * .4) continue; ell(x, X, Y, r, r); fil(x, rg(x, X - r * .3, Y - r * .35, 2, r * 1.3, "#b8763c", "#8a5228", "#4a2716")); out(x, 3); for (let i = -2; i < 3; i++) { x.beginPath(); x.moveTo(X + i * r * .34, Y - Math.sqrt(1 - (i * .34) ** 2) * r * .9); x.lineTo(X + i * r * .34, Y + Math.sqrt(1 - (i * .34) ** 2) * r * .9); out(x, 1.6, "rgba(40,18,8,.55)"); } ell(x, X, Y, r * .94, r * .94); out(x, r * .11, "#5f5a5c"); ell(x, X, Y, r * .13, r * .13); fil(x, "#2a140c"); }
  // 石板地，往前越大塊
  x.fillStyle = lg(x, 0, fy, 0, H, "#3a2524", "#7a5546"); x.fillRect(0, fy, W, H - fy); for (let i = 0; i < 7; i++) { const y = fy + (H - fy) * (i / 7) ** 1.6; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); out(x, 1 + i * .35, "rgba(24,10,10,.5)"); } for (let i = -9; i < 10; i++) { x.beginPath(); x.moveTo(vx + i * W * .06, fy); x.lineTo(vx + i * W * .19, H); out(x, 1.6, "rgba(24,10,10,.42)"); }
  ell(x, vx, fy + (H - fy) * .16, W * .36, (H - fy) * .2); fil(x, rg(x, vx, fy + (H - fy) * .16, 4, W * .36, "rgba(255,120,50,.32)", "rgba(255,120,50,0)"));
  x.fillStyle = rg(x, vx, H * .45, H * .25, Math.max(W, H) * .8, "rgba(10,2,8,0)", "rgba(10,2,8,.62)"); x.fillRect(0, 0, W, H);
}
// 魔王的桶身。臉另外畫，才會眨眼和張嘴
const barrel = () => sprite("raid:body", 300, 300, x => {
  // 牛角是兩支酒瓶
  for (const s of [-1, 1]) { x.save(); x.translate(s * 72, -106); x.rotate(s * .62); x.beginPath(); x.moveTo(-15, 26); x.lineTo(-15, -16); x.bezierCurveTo(-15, -30, -7, -30, -7, -42); x.lineTo(-7, -58); x.lineTo(7, -58); x.lineTo(7, -42); x.bezierCurveTo(7, -30, 15, -30, 15, -16); x.lineTo(15, 26); x.closePath(); fil(x, lg(x, -15, 0, 15, 0, "#0f4a2c", "#3fae6c", "#1c7a48", "#0a3a22")); out(x, 5); x.fillStyle = "#e9c75a"; rr(x, -9, -64, 18, 11, 3); x.fill(); out(x, 4); x.fillStyle = "#f7e8c8"; x.fillRect(-13, -8, 26, 19); x.fillStyle = "rgba(255,255,255,.5)"; x.fillRect(-9, -22, 4, 44); x.restore(); }
  const body = () => { x.beginPath(); x.moveTo(-82, -112); x.bezierCurveTo(-134, -50, -134, 60, -84, 128); x.quadraticCurveTo(0, 148, 84, 128); x.bezierCurveTo(134, 60, 134, -50, 82, -112); x.quadraticCurveTo(0, -128, -82, -112); x.closePath(); };
  body(); fil(x, lg(x, -124, 0, 124, 0, "#4c2110", "#a65a26", "#d98a42", "#b5672c", "#5a2914")); x.save(); body(); x.clip();
  for (let i = -5; i < 6; i++) { x.beginPath(); x.moveTo(i * 15, -128); x.bezierCurveTo(i * 24, -40, i * 24, 50, i * 15.5, 146); out(x, 3, "rgba(54,20,8,.6)"); x.beginPath(); x.moveTo(i * 15 + 4, -128); x.bezierCurveTo(i * 24 + 4, -40, i * 24 + 4, 50, i * 15.5 + 4, 146); out(x, 1.6, "rgba(255,200,130,.22)"); }
  for (const [y, b] of [[-92, 14], [96, 14]]) { x.beginPath(); x.moveTo(-140, y - 6); x.quadraticCurveTo(0, y + b, 140, y - 6); x.lineTo(140, y + 16); x.quadraticCurveTo(0, y + 22 + b, -140, y + 16); x.closePath(); fil(x, lg(x, -124, 0, 124, 0, "#3a3a42", "#8d8f9c", "#d5d7df", "#7d7f8c", "#34343c")); out(x, 4); for (const X of [-84, -44, 0, 44, 84]) { ell(x, X, y + b * .62 + 8 - Math.abs(X) * .05, 4.5, 4.5); fil(x, "#efeff4"); out(x, 2); } }
  x.restore(); body(); out(x, 7);
  // 頭頂溢出來的泡沫
  const F = [[-74, -112, 22], [-44, -126, 28], [-8, -134, 32], [30, -128, 28], [64, -114, 24], [-92, -92, 13], [88, -90, 15]]; for (const [a, b, r] of F) { ell(x, a, b, r + 3.5, r + 3.5); fil(x, INK); } x.beginPath(); x.moveTo(84, -92); x.lineTo(84, -52); x.quadraticCurveTo(92, -38, 98, -52); x.lineTo(100, -92); x.closePath(); fil(x, "#fff4da"); out(x, 4); for (const [a, b, r] of F) { ell(x, a, b, r, r); fil(x, rg(x, a - r * .3, b - r * .35, 1, r * 1.4, "#ffffff", "#fff2d4", "#e9cf9c")); }
}, 2.4);
const fist = () => sprite("raid:fist", 130, 120, x => { x.lineJoin = "round"; ell(x, 0, 6, 46, 40); fil(x, rg(x, -14, -10, 4, 60, "#e39a50", "#b0622a", "#64300f")); out(x, 6); for (const X of [-26, -4, 18]) { rr(x, X - 11, -34, 23, 38, 11); fil(x, lg(x, 0, -34, 0, 4, "#efae66", "#b5672c")); out(x, 5); } rr(x, 26, -10, 28, 22, 11); fil(x, "#c97a38"); out(x, 5); rr(x, -40, 30, 80, 20, 7); fil(x, lg(x, -40, 0, 40, 0, "#4c4c55", "#c9cbd4", "#4c4c55")); out(x, 5); }, 2);
const shield = () => sprite("raid:shield", 80, 80, x => { ell(x, 0, 0, 33, 33); fil(x, rg(x, -9, -11, 2, 44, "#e8f3ff", "#9fc3e8", "#4d7bb0")); out(x, 5); ell(x, 0, 0, 25, 25); out(x, 3, "rgba(30,60,100,.55)"); ell(x, 0, 0, 9, 9); fil(x, "#ffcf33"); out(x, 3); });
const club = () => sprite("raid:club", 40, 110, x => { x.beginPath(); x.moveTo(-5, 48); x.lineTo(-13, -38); x.quadraticCurveTo(0, -56, 13, -38); x.lineTo(5, 48); x.closePath(); fil(x, lg(x, -13, 0, 13, 0, "#a86a2e", "#f3c987", "#9a5a22")); out(x, 4.5); for (const y of [-26, -12, 2]) { x.beginPath(); x.moveTo(-9, y); x.lineTo(9, y - 3); out(x, 2, "rgba(80,40,10,.45)"); } }, 2);
const heart = on => sprite("raid:heart" + on, 40, 38, x => { x.beginPath(); x.moveTo(0, 14); x.bezierCurveTo(-26, -4, -14, -20, 0, -8); x.bezierCurveTo(14, -20, 26, -4, 0, 14); x.closePath(); fil(x, on ? lg(x, 0, -14, 0, 14, "#ff7a6a", "#e02a2a") : "#4a343a"); out(x, 3.5); if (on) { ell(x, -7, -5, 3.5, 2.5, -.6); fil(x, "rgba(255,255,255,.75)"); } });

const H0 = 260, HD = 760, B0 = 1380, B1 = 1840, E0 = 2100; // 結算的節奏：大家出手、魔王出招、報結果
function scene(cv, api) {
  const x = cv.getContext("2d"), fx = new FX(), acts = {}; let W = 1, H = 1, D = 1, bg = null, cap = 2, slow = 0, cheerTimer, last = performance.now(), T = 0, cue = "", shown = null, hurt = 0, done = new Set;
  const fit = () => { W = cv.clientWidth || 1; H = cv.clientHeight || 1; D = Math.min(devicePixelRatio || 1, 2, cap); cv.width = W * D; cv.height = H * D; bg = document.createElement("canvas"); bg.width = cv.width; bg.height = cv.height; const b = bg.getContext("2d"); b.scale(D, D); cellar(b, W, H); }; fit();
  const ro = window.ResizeObserver && new ResizeObserver(() => (cv.clientWidth !== W || cv.clientHeight !== H) && fit()); ro?.observe(cv); addEventListener("resize", fit);
  const who = id => { const c = api.c, av = c.P(id)?.av, sig = av?.join(); let A = acts[id]; if (!A || A.sig !== sig) { const d = av && flatActor(av); if (!d) return null; A = acts[id] = { sig, d }; } return A.d; };
  // 每人一個固定名牌位，前後排不交錯。
  const spot = (i, n) => {
    const rows = n > (W < 480 ? 6 : 8) ? 2 : 1, per = Math.ceil(n / rows), row = Math.floor(i / per);
    const cols = row ? n - per : per, width = (W - 8) / Math.max(cols, 3), height = H * .4 / rows;
    const X = W / 2 + (i % per - (cols - 1) / 2) * width, Y = H - 6 - (rows - 1 - row) * height;
    return { X, Y, width, height };
  };
  const face = (z, o) => { // z 大小，o：睡、痛、嘴張多大、輸了
    const brow = o.nap ? 6 : o.ko ? -6 : 0; for (const s of [-1, 1]) { x.save(); x.scale(z, z); x.translate(s * 42, -24); if (o.ko) { x.beginPath(); x.moveTo(-14, -14); x.lineTo(14, 14); x.moveTo(14, -14); x.lineTo(-14, 14); out(x, 9); } else if (o.nap || o.hurt) { x.beginPath(); if (o.nap) { x.moveTo(-20, 0); x.quadraticCurveTo(0, 16, 20, 0); } else { x.moveTo(-s * 18, -14); x.lineTo(s * 14, 0); x.lineTo(-s * 18, 14); } out(x, 8); } else { ell(x, 0, 0, 25, 22); fil(x, rg(x, 0, 0, 2, 26, "#fffbe0", "#ffd84a", "#ff7a1a")); out(x, 6); ell(x, (o.look || 0) * 9, 3, 7, 11); fil(x, "#2a0808"); ell(x, (o.look || 0) * 9 - 3, -3, 3, 4); fil(x, "#fff"); }
      if (!o.nap) { poly(x, [-s * 34, -36 + brow], [s * 26, -20 + brow * 2], [s * 24, -6 + brow], [-s * 30, -20 + brow]); x.save(); x.scale(-1, 1); poly(x, [-s * 34, -40 + brow], [s * 26, -20 + brow * 2], [s * 22, -8 + brow], [-s * 30, -24 + brow]); fil(x, "#3a1508"); out(x, 4); x.restore(); } x.restore(); }
    x.save(); x.scale(z, z); x.translate(0, 38); const m = o.nap ? .25 : o.mouth ?? .5, w = 58, h = 12 + m * 40; x.beginPath(); x.moveTo(-w, -8); x.quadraticCurveTo(0, 8, w, -8); x.quadraticCurveTo(w * .8, h, 0, h + 6); x.quadraticCurveTo(-w * .8, h, -w, -8); x.closePath(); fil(x, lg(x, 0, -8, 0, h, "#2a0508", "#7a1420")); x.save(); x.clip(); ell(x, 0, h + 2, 30, h * .5); fil(x, "#e2574f"); for (let i = -3; i < 4; i++) { poly(x, [i * 17 - 8.5, -14], [i * 17 + 8.5, -14], [i * 17, 7 + (i % 2 ? 5 : 11) - Math.abs(i) * 2]); fil(x, "#fff5dc"); out(x, 2.5); } x.restore(); x.beginPath(); x.moveTo(-w, -8); x.quadraticCurveTo(0, 8, w, -8); x.quadraticCurveTo(w * .8, h, 0, h + 6); x.quadraticCurveTo(-w * .8, h, -w, -8); x.closePath(); out(x, 6); x.restore();
  };
  const once = (k, f) => { if (done.has(k)) return; done.add(k); if (done.size > 300) done = new Set([...done].slice(-60)); f(); };
  const step = (dt, now) => {
    const c = api.c, g = c.g, tv = c.sess.screen, me = c.me, t = fx.calm && g.ph === "show" ? 3000 : c.sess.now() - g.since, show = g.ph === "show" && g.ev, ev = g.ev, mv = g.mv, U = clamp(Math.min(W / 390, H / 330), .75, 2.4); if (!fx.calm) T += dt; hurt = Math.max(0, hurt - dt * 3);
    const n = g.ids.length, L = g.ids.map((id, i) => ({ id, i, ...spot(i, n) })), big = Math.min(H * .39, W * .6) / 300, BX = W / 2, BY = H * .33; let bx = BX, by = BY + Math.sin(T * 1.8) * 4 * U, tilt = Math.sin(T * 1.1) * .02, squash = 1 + Math.sin(T * 1.8) * .012;
    api.targets = me in g.v ? L.map(q => ({id:q.id,x:q.X,y:q.Y-q.height/2,w:q.width,h:q.height})) : null;
    for (const q of L) {
      const mine = q.id === (api.focus || me) && !tv, size = tv && !c.sess.fan ? 23 : 14;
      const act = (show ? g.pk : g.v)[q.id], mark = act === "hit" ? "打" : act === "guard" ? "擋" : "";
      const name = fitName(c.raw(q.id), q.width - size - 7, size, 11);
      q.tag = { mine, name, mark };
      q.Y -= name.height + 6;
      q.h = Math.min(q.width * 1.18, Math.max(14, q.height - name.height - 9) / .77);
    }
    // 血條跟著打擊一段一段掉
    const hits = show ? L.filter(q => ev.dm[q.id]) : [], when = k => H0 + (hits.length < 2 ? HD * .4 : k * HD / (hits.length - 1)); let hp = g.hp; if (show) { hp = g.was.hp; hits.forEach((q, k) => { if (t > when(k) + 160) hp -= ev.dm[q.id]; }); hp = Math.max(0, hp); if (t > B1) hp = g.hp; } shown = shown === null ? hp : lerp(shown, hp, Math.min(1, dt * 9));
    const hearts = show && t < B1 ? g.was.hearts : g.hearts, dead = show && g.over === 1 && t > B0 - 300, ko = dead ? sm((t - B0 + 300) / 900) : 0;
    if (show) {
      hits.forEach((q, k) => { if (t > when(k) + 130) once(g.r + "h" + q.id, () => { if (t > when(k) + 900) return; const d = ev.dm[q.id], X = BX + ((q.i * 37) % 90 - 45) * U, Y = BY + ((q.i * 53) % 60 - 20) * U; hurt = 1; fx.burst(X, Y, 8 + d * 4, { c: ["#ffcf33", "#fff", "#ff8a3a"], v: 190 + d * 30, s: 6 }); fx.ring(X, Y, 26 + d * 9, "#fff3c0", .3, 6); fx.pop("-" + d, X, Y - 20 * U, d > 2 ? "#ffcf33" : "#fff", (22 + Math.min(26, d * 3)) * U); fx.shake(3 + d * 1.6); sfx(d > 2 ? "slam" : "hit"); if (q.id === me) buzz(d > 2 ? [40, 30, 60] : 25); }); });
      if (g.over !== 1 && t > B0) once(g.r + "b", () => { if (t > B0 + 900) return; sfx(mv === "nap" ? "ghost" : "swing"); });
      if (g.over !== 1 && t > B1) once(g.r + "e", () => { if (t > B1 + 900) return; if (g.k) { if (ev.bad) { fx.shake(20); sfx("boom"); buzz([90, 40, 160]); L.forEach(q => fx.burst(q.X, q.Y - q.h * .4, 7, { c: ["#ffd98a", "#fff4da", "#ff6a4a"], v: 240, s: 7 })); } else { fx.shake(6); sfx("clink"); L.filter(q => ev.guard.includes(q.id)).forEach(q => { fx.ring(q.X, q.Y - q.h * .55, 40 * U, "#bfe0ff", .4, 8); fx.burst(q.X, q.Y - q.h * .55, 7, { c: ["#bfe0ff", "#fff"], v: 170 }); }); } } });
      if (g.over === 1 && t > B0 - 300) once(g.r + "w", () => { if (t > B0 + 900) return; sfx("boom"); cheerTimer = setTimeout(() => sfx("cheer"), 500); fx.shake(18); fx.burst(BX, BY, 60, { c: ["#fff4da", "#ffcf33", "#d98a42", "#fff"], v: 380, s: 10, g: 300 }); buzz([60, 40, 60, 40, 180]); });
      if (g.over === 2 && t > E0) once(g.r + "l", () => { if (t < E0 + 900) sfx("bad"); });
    }
    if (g.ph === "ask") { const k = Math.ceil(g.len - t / 1000), key = g.r + "t" + k; if (k < 4 && k > 0 && cue !== key) { cue = key; sfx("tick"); } }
    const [ox, oy] = fx.off(); x.setTransform(D, 0, 0, D, 0, 0); x.save(); x.translate(ox, oy); x.drawImage(bg, 0, 0, W, H);
    // 火把
    for (const s of [-1, 1]) { const X = BX + s * Math.min(W * .4, H * .62) * 1.02, Y = H * .3, f = 1 + Math.sin(T * 13 + s) * .12 + Math.sin(T * 23) * .07; x.globalCompositeOperation = "lighter"; x.fillStyle = rg(x, X, Y, 0, 70 * U * f, "rgba(255,170,70,.5)", "rgba(255,90,20,0)"); x.fillRect(X - 90 * U, Y - 90 * U, 180 * U, 180 * U); x.globalCompositeOperation = "source-over"; rr(x, X - 4 * U, Y, 8 * U, 34 * U, 3); fil(x, "#5a3018"); out(x, 2.5); for (const [k, col] of [[1, "#ff6a1a"], [.62, "#ffc83a"], [.3, "#fff6c8"]]) { x.beginPath(); x.moveTo(X - 10 * U * k, Y + 2); x.quadraticCurveTo(X - 13 * U * k, Y - 16 * U * k, X + Math.sin(T * 11 + s) * 4 * U * k, Y - 34 * U * f * k); x.quadraticCurveTo(X + 13 * U * k, Y - 14 * U * k, X + 10 * U * k, Y + 2); x.closePath(); fil(x, col); } }
    // 魔王。出招前先縮一下再撲過來
    const wind = show && g.over !== 1 ? sm((t - B0 + 300) / 300) * (1 - sm((t - B1 + 200) / 200)) : 0, hitk = show && g.over !== 1 ? sm((t - B1 + 200) / 200) * (1 - sm((t - B1 - 350) / 450)) : 0; let fl = { x: -140, y: 34, r: .2, s: 1 }, fr = { x: 140, y: 34, r: -.2, s: 1 }; const nap = mv === "nap" && g.ph !== "pick" && (g.ph === "ask" || show && t < B1), o = { nap, hurt: hurt > .25 && !nap, ko: dead, mouth: .4 + Math.sin(T * 2.6) * .12, look: Math.sin(T * .7) };
    const sw = Math.sin(T * 2.1) * 6; fl.y += sw; fr.y -= sw;
    if (g.ph === "ask" && g.k) fr = { x: 128, y: -108 + sw, r: -.5, s: 1.08 };
    if (g.k && show) { fr = { x: lerp(128, 46, hitk), y: lerp(-108 - wind * 26, 208, hitk), r: lerp(-.5, .3, hitk), s: 1.08 + hitk * .7 }; o.mouth = .4 + (wind + hitk) * .6; tilt += hitk * .12 - wind * .1; }

    if (mv === "ult") fl = { ...fr, x: -fr.x, r: -fr.r };
    if (mv === "charge") { fl = { ...fr, x: -fr.x, r: -fr.r }; fr = { x:140, y:34, r:-.2, s:1 }; }

    by += ko * H * .13; tilt += ko * .42 + (hurt > 0 ? Math.sin(T * 60) * .025 * hurt : 0); x.globalAlpha = 1; ell(x, bx, H * .51 + ko * H * .02, 128 * big, 22 * big); fil(x, "rgba(0,0,0,.5)");
    const rage = g.hp < g.max * .35 && !dead ? .5 + Math.sin(T * 5) * .2 : 0; if (rage) { x.globalCompositeOperation = "lighter"; x.fillStyle = rg(x, bx, by, 0, 210 * big, `rgba(255,60,20,${rage * .7})`, "rgba(255,30,0,0)"); x.fillRect(bx - 220 * big, by - 220 * big, 440 * big, 440 * big); x.globalCompositeOperation = "source-over"; }
    const arm = (s, f) => { x.beginPath(); x.moveTo(s * 104, 6); x.quadraticCurveTo((s * 104 + f.x) / 2 + s * 26, (6 + f.y) / 2 + 26, f.x, f.y + 22); out(x, 34); out(x, 24, "#8a4a20"); out(x, 9, "rgba(235,165,95,.5)"); };
    x.save(); x.translate(bx, by); x.rotate(tilt); x.scale(big, big); const front = f => f.s > 1.2; if (!front(fl)) arm(-1, fl); if (!front(fr)) arm(1, fr); x.save(); x.scale(1 / squash, squash);

    put(x, barrel(), 0, 0); if (hurt > 0) { x.globalAlpha = hurt * .4; x.globalCompositeOperation = "lighter"; put(x, barrel(), 0, 0); x.globalCompositeOperation = "source-over"; x.globalAlpha = 1; } face(1, o); x.restore();

    for (const [s, f] of [[-1, fl], [1, fr]]) if (!front(f)) { x.save(); x.translate(f.x, f.y); x.rotate(f.r); x.scale(s * f.s, f.s); put(x, fist(), 0, 0); x.restore(); } x.restore();
    if (nap) for (let i = 0; i < 3; i++) { const k = (T * .45 + i / 3) % 1; txt(x, "z", BX + (60 + k * 60) * big * 1.4, BY - (70 + k * 90) * big * 1.2, (16 + k * 18) * U, `rgba(255,255,255,${1 - k})`, { o: INK }); }
    if (dead) for (let i = 0; i < 5; i++) { const a = T * 2.4 + i * TAU / 5; put(x, sprite("raid:star", 40, 40, y => { y.beginPath(); for (let k = 0; k < 10; k++) { const b = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 8 : 17; y.lineTo(Math.cos(b) * r, Math.sin(b) * r); } y.closePath(); fil(y, "#ffcf33"); out(y, 3); }), BX + Math.cos(a) * 92 * big, by - 150 * big + Math.sin(a) * 22 * big, U * .8); }
    if (front(fr) || front(fl)) { x.save(); x.translate(bx, by); x.rotate(tilt); x.scale(big, big); for (const [s, f] of [[-1, fl], [1, fr]]) if (front(f)) { arm(s, f); x.save(); x.translate(f.x, f.y); x.rotate(f.r); x.scale(s * f.s, f.s); put(x, fist(), 0, 0); x.restore(); } x.restore(); }
    for (const q of L) {
      const A = who(q.id), k = hits.indexOf(q), hk = k >= 0 ? sm((t - when(k)) / 150) * (1 - sm((t - when(k) - 260) / 340)) : 0;
      const X = lerp(q.X, BX, hk * .56), Y = lerp(q.Y, H * .6, hk), h = q.h;
      const bang = show && ev.bad && !dead && t > B1 && t < B1 + 700 ? Math.sin((t - B1) / 700 * Math.PI) : 0;
      ell(x, X, Y, h * .22, h * .045); fil(x, "rgba(0,0,0,.42)");
      x.save(); x.translate(X, Y - bang * h * .22 - (dead && !fx.calm ? Math.abs(Math.sin(T * 7 + q.i)) * h * .1 : 0));
      if (bang) x.rotate((q.X < BX ? -1 : 1) * bang * .5);
      A?.draw(x, 0, 0, h);
      if (q.tag.mark === "打") put(x, club(), h * .23, -h * .34, h / 202, .36 - hk * 1.1);
      if (q.tag.mark === "擋") put(x, shield(), h * .18, -h * .18, h / 194);
      x.restore();
    }
    fx.step(dt); fx.draw(x); x.restore();
    for (const q of L) {
      const { mine, name, mark } = q.tag, y = q.Y + name.height / 2 + 2;
      const scale = Math.min(1, (q.width - 4) / (name.width + (mark ? name.size + 4 : 0)));
      x.save(); x.translate(q.X, y); x.scale(scale, 1);
      drawName(x, name, mark ? -(name.size + 4) / 2 : 0, 0, mine ? "#ffcf33" : "#fff3dc", INK);
      if (mark) label(x, mark, (name.width + 4) / 2, 0, name.size, mark === "打" ? "#ff986a" : "#9fd0f5", { f: BODY, w: 900, o: INK, lw: 3 });
      x.restore();
    }
    // 血條和愛心
    if (g.ph !== "count" || t > 1200) { const w = Math.min(W * .58, 460 * U), hh = 17 * U, X = W / 2 - w / 2, Y = Math.max(14, 17 * U), k = clamp(shown / g.max, 0, 1); rr(x, X - 4, Y - 4, w + 8, hh + 8, 9 * U); fil(x, INK); rr(x, X, Y, w, hh, 6 * U); fil(x, "#4a2026"); if (k > .004) { rr(x, X, Y, Math.max(8, w * k), hh, 6 * U); fil(x, lg(x, 0, Y, 0, Y + hh, k < .35 ? "#ff8a5a" : "#ffb04a", k < .35 ? "#d5202a" : "#e0561c")); rr(x, X + 3, Y + 2.5, Math.max(2, w * k - 6), hh * .26, 3); fil(x, "rgba(255,255,255,.4)"); } txt(x, `${Math.max(0, hp)} / ${g.max}`, W / 2, Y + hh / 2 + 1, Math.max(16, 17 * U), "#fff", { f: BODY, w: 900, o: INK, lw: 4 }); for (let i = 0; i < HEARTS; i++) put(x, heart(i < hearts ? 1 : 0), W / 2 + (i - (HEARTS - 1) / 2) * 34 * U, H * .55, U * .83 * (i < hearts && hearts === 1 ? 1 + Math.sin(T * 9) * .12 : 1)); }
  };
  const loop = (n, first) => { if (first) last = n; const raw = Math.max(0, Math.min(.25, (n - last) / 1000)); last = n; if (raw < .2) { slow += (raw * 1000 - slow) * .02; if (slow > 25 && D > 1) { cap = Math.max(1, D - .35); slow = 14; fit(); } } step(Math.min(.05, raw), n); }; const animation = canvasLoop(cv, loop);
  return () => { clearTimeout(cheerTimer); animation.stop(); ro?.disconnect(); removeEventListener("resize", fit); };
}

const ICO = { hit: html`<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M9 40L27 14q8-9 14-4 4 6-5 13L13 43q-5 1-4-3z"/><path class="w" d="M8 14l5 3M17 6l2 6M4 25h6"/></svg>`, guard: html`<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4l17 6v13q0 15-17 22Q7 38 7 23V10z"/><path class="w" d="M24 13v22M14 20h20"/></svg>` };
export function Raid({ c }) {
  const { g, me } = c, cv = useRef(), api = useRef({}), tv = c.sess.screen, inn = g.ids.includes(me) && !tv;
  const ask = g.ph === "ask", show = g.ph === "show", can = ask && inn && !(me in g.v), [late, setL] = useState(false);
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
  useEffect(() => { if (c.sess.mode !== "room" || (c.sess.tv ? tv : c.boss)) music("fight"); return () => music(null); }, [c.boss, c.sess.tv > 0]);
  useEffect(() => {
    setL(false);
    if (ask) sfx("card");
    if (!show) return;
    const h = setTimeout(() => setL(true), Math.max(0, B1 - (c.sess.now() - g.since)));
    return () => clearTimeout(h);
  }, [g.r]);
  const pick = a => { if (can) { sfx("tap"); buzz(12); c.act("do", a); } };
  const need = g.need || [], waiting = need.filter(i => !(i in g.v)), ok = need.length - waiting.length, by = a => g.ev[a];
  const say = g.over === 1 ? "打倒了！" : show && g.ev.bad ? "盾不夠，扣一顆心" : show && !g.ev.sum ? "全都擋，魔王沒受傷" : show ? "擋住，打掉 " + g.ev.sum + " 滴血" : "";
  const action = `要 ${g.k} 人擋，${g.size-g.k} 人打`;
  return html`<div class=${"arc hau rad" + (tv && !c.sess.fan ? " big" : "")}><div class="hcv"><canvas ref=${cv} onClick=${follow}/></div>
    <div class="hpn">
      <div class="hbar"><b>第 ${g.n} 回合<small>／${MAXR}</small></b>${ask ? html`<i><u key=${g.r} style=${`animation-duration:${g.len}s;animation-delay:-${Math.max(0, (c.sess.now() - g.since) / 1000)}s`}/></i><b>${ok}/${need.length}</b>` : html`<i class="z"></i>`}</div>
      <div class="rtl" key=${g.r}><p>${MV[g.mv]}</p><b role="status">${show && late ? say : action}</b></div>
      <div class="rbt">${[["hit", "打", "盾夠才打中"], ["guard", "擋", "少盾會扣心"]].map(([a, t, s]) => html`<button key=${a} class=${a + (show ? inn && g.pk[me] === a ? " my" : " off" : "")} aria-pressed=${ask && inn && g.v[me] === a} disabled=${!can} onClick=${() => pick(a)}>${ICO[a]}<span>${t}</span>${show ? html`<em>${by(a).slice(0, 4).map(i => html`<img key=${i} src=${c.pic(c.P(i)?.av)} alt=${c.raw(i)}/>`)}${by(a).length > 4 && html`<small>+${by(a).length - 4}</small>`}${!by(a).length && html`<small>沒人</small>`}</em>` : html`<small>${inn ? s : ""}</small>`}</button>`)}</div>
      <div class="hft"><span>${show ? g.ev.guard.length + " 人擋，" + g.ev.hit.length + " 人打" : ask && waiting.length===1 && waiting[0]!==me ? "只等"+c.raw(waiting[0]) : watching ? c.nm(watching)+(watching in g.v?"已選":"選擇中") : can ? c.sess.mode==="solo" ? (cover(need,g,me)?"隊友喊你擋":"隊友喊你打") : "喊好誰擋，其他人打" : inn ? "已選" + (g.v[me] === "guard" ? "擋" : "打") : "看大家怎麼分工"}</span></div>
    </div></div>`;
}
