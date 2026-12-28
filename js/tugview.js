// 拔河：夜市街上，中間埋一口麻辣鍋。跟著鼓聲一起拉，輸的整排下鍋
import { tagLayout, teamMark, TAU, clamp, lerp, rr, ell, lg, rg, txt, label, put, bottleS, sprite, shade, BODY } from "./fx.js";
import { sky } from "./backdrop.js";
import { sfx, buzz } from "./audio.js";
import { teamName } from "../shared/engine.js";
import { doubleBeat, BEATS, MASH, END, judge } from "../shared/tug.js";

const INK = "#2a1610", CREAM = "#fff3dc", GOLD = "#ffcf33", TC = ["#2f7fd0", "#e0321f"], TL = ["#bcdcff", "#ffc4b4"], PW = 50;
const out = (x, w = 3, c = INK) => { x.strokeStyle = c; x.lineWidth = w; x.lineJoin = x.lineCap = "round"; x.stroke(); }, fil = (x, c) => { x.fillStyle = c; x.fill(); };
// 鍋子分兩層：後面的鍋身和湯先畫，人掉下去以後再蓋上前緣
const pot = (x, T) => {
  ell(x, 0, 5, PW + 15, 27); fil(x, "rgba(10,4,8,.55)"); ell(x, 0, 0, PW + 8, 23); fil(x, lg(x, -PW, 0, PW, 0, "#8d979c", "#f1f5f6", "#a4aeb3", "#6b757a")); out(x, 3.5); ell(x, 0, 1, PW, 18.5); fil(x, "#5c0d08"); out(x, 2.5, "#3a0705");
  x.save(); ell(x, 0, 1, PW - 1, 17.5); x.clip(); x.fillStyle = lg(x, 0, -14, 0, 22, "#8f1408", "#e23a16", "#ff6a2a"); x.fillRect(-PW, -20, PW * 2, 46);
  for (let i = 0; i < 15; i++) { const a = i * 2.4 + Math.sin(T * .4 + i) * .2, r = (i % 5 + 1) / 5.6; ell(x, Math.cos(a) * PW * r, 2 + Math.sin(a) * 15 * r, 6 + i % 3 * 3, 2.4 + i % 3); x.fillStyle = i % 3 ? "rgba(255,190,70,.55)" : "rgba(120,14,6,.65)"; x.fill(); }
  for (let i = 0; i < 9; i++) { const k = (T * (.7 + i % 3 * .3) + i * .37) % 1, a = i * 2.1 + Math.floor(T * (.7 + i % 3 * .3) + i * .37) * 1.7, r = .25 + i % 4 * .2; ell(x, Math.cos(a) * PW * r, 3 + Math.sin(a) * 14 * r, 2 + k * 6, 1.4 + k * 3.4); x.globalAlpha = 1 - k; x.fillStyle = "#ffb05a"; x.fill(); out(x, 1.4, "#fff0d0"); } x.globalAlpha = 1; x.restore();
}, lip = x => { x.beginPath(); x.ellipse(0, 1, PW, 18.5, 0, 0, Math.PI); x.ellipse(0, 0, PW + 8, 23, 0, Math.PI, 0, true); x.closePath(); fil(x, lg(x, -PW, 0, PW, 0, "#7d878c", "#f7fafa", "#99a3a8", "#606a6f")); out(x, 3); for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * (PW + 9), 3, 9, 7, 0, 0, TAU); out(x, 7); x.beginPath(); x.ellipse(s * (PW + 9), 3, 9, 7, 0, 0, TAU); out(x, 3.5, "#c9d2d6"); } };
const drum = () => sprite("tugdrum", 240, 240, x => { ell(x, 0, 12, 106, 104); fil(x, "rgba(10,4,2,.45)"); ell(x, 0, 6, 106, 104); fil(x, "#7a100b"); out(x, 5); ell(x, 0, 0, 106, 103); fil(x, lg(x, -80, -80, 80, 80, "#f0503f", "#c4201a", "#8e130d")); out(x, 5); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; ell(x, Math.cos(a) * 95, Math.sin(a) * 92, 5, 5); fil(x, rg(x, Math.cos(a) * 95 - 1.5, Math.sin(a) * 92 - 1.5, .5, 6, "#fff2b0", "#d99a1c")); out(x, 1.8); } ell(x, 0, 0, 83, 80); fil(x, rg(x, -22, -28, 8, 104, "#fffaf0", "#f6e2b6", "#d9b676")); out(x, 4); ell(x, 0, 0, 66, 63); x.lineWidth = 2; x.strokeStyle = "rgba(160,100,40,.35)"; x.stroke(); }, 2.5);

export function tug(e) {
  const nameTag = tagLayout();
  const fx = e.fx, g = e.g, mine = g.A.includes(e.me) ? -1 : g.B.includes(e.me) ? 1 : 0, side = [g.A, g.B], gone = new Set(), got = {}, yank = {}, fall = {}, press = [];
  let pos = 0, show = 0, T = 0, pend = 0, last = 0, mashN = 0, combo = 0, seen = -1, thump = 0, win = null, wt = 0, lit = [0, 0], said = "", saidT = 0, Z = 1, tick = 9, mode = 0;
  // 拍子用伺服器時間，每支手機都一樣
  const clock = () => e.g.ph === "play" ? (e.sess.now() - e.g.since) / 1000 : -1;
  const say = (t, c) => { said = [t, c]; saidT = .55; };
  const tap = v => {
    v?.preventDefault?.(); if (!e.live() || !mine || win !== null) return; const t = clock(), b = e.el.getBoundingClientRect(), X = v?.clientX ? v.clientX - b.left : e.W / 2, Y = v?.clientY ? v.clientY - b.top : e.H * .75; thump = 1; press.push({ x: X, y: Y, l: .35 });
    if (t >= MASH - .05) { if (t > END) return; pend++; mashN++; yank[e.me] = 1; sfx("step"); if (mashN % 3 === 0) buzz(10); fx.burst(X, Y, 5, { c: ["#fff", GOLD], v: 230, l: .3, s: 6 }); return; }
    if (t > BEATS[17] + .3 || t < BEATS[0] - .6) return;
    const { i, q, d } = judge(t); if (i in got) return; got[i] = q; e.sess.live({ k: "h", n: i, s: q }); yank[e.me] = q ? 1 : -.5;
    if (q) { combo++; say(q === 2 ? "剛剛好" : d < 0 ? "快了一點" : "慢了一點", q === 2 ? GOLD : CREAM); sfx("combo", Math.min(12, combo)); buzz(q === 2 ? 30 : 15); fx.burst(X, Y, q === 2 ? 16 : 7, { c: ["#fff", GOLD, "#ff8a1f"], v: 330, l: .4, s: 7 }); if (q === 2) fx.shake(5); } else { combo = 0; say(d < 0 ? "太快，滑手" : "太慢，滑手", "#ff9a86"); sfx("bad"); buzz([30, 20, 30]); }
  };
  e.on("pointerdown", tap); const kd = v => { if (v.code === "Space" && !v.repeat) tap(v); }; addEventListener("keydown", kd);
  const ev = v => {
    if (v[0] === "h" && v[1] !== e.me) yank[v[1]] = v[2] ? 1 : -.5; if (v[0] === "m" && v[1] !== e.me) yank[v[1]] = 1;
    if (v[0] === "all") { lit[v[1] < 0 ? 0 : 1] = 1; if (v[1] === mine) { sfx("perfect", 3); fx.shake(7); } }
    if (v[0] === "win") { win = v[1]; if (win) { sfx("slam"); fx.shake(16); buzz([60, 40, 120]); } }
  };
  return { off: [e.sess.on("w", m => { if (m.k !== "tug") return; pos = m.pos; if (win === null && m.w !== null) win = m.w; m.e.forEach(ev); })], end() { removeEventListener("keydown", kd); }, step(x, dt, W, H) {
    T += dt; thump = Math.max(0, thump - dt * 7); saidT -= dt; show = lerp(show, pos, 1 - .0006 ** dt); lit = lit.map(v => Math.max(0, v - dt * 1.6)); for (const i in yank) yank[i] = Math.abs(yank[i]) < .02 ? 0 : yank[i] * .012 ** dt; if (win !== null) wt += dt;
    const t = clock(), go = e.g.ph === "play", low = H < 480, tv = e.sess.screen, big = tv ? 1.35 : 1;
    if (pend && performance.now() - last > 110) { e.sess.live({ k: "n", n: Math.min(8, pend) }); pend = 0; last = performance.now(); }
    let nb = 0; while (nb < 18 && t > BEATS[nb] + .001) nb++; if (go && nb - 1 > seen && t < MASH) { seen = nb - 1; if (win === null) { sfx("bowl"); if (!(thump > .3)) thump = .35; } if (seen > 1 && mine && !e.see && !((seen - 2) in got)) combo = 0; }
    e.feel?.clock(go && win === null ? END-t : 0);
    if (go && t > MASH - .9 && !mode) { mode = 1; e.tune("fight"); } if (mode === 1 && t >= MASH) { mode = 2; if (win === null) { sfx("go"); fx.shake(10); buzz([40, 30, 60]); } } if (mode === 2 && win === null) { const n = Math.ceil(END - t); if (n < tick && n > 0 && n < 4) { tick = n; sfx("count"); } }
    const G = low ? H * .54 : tv ? H * .57 : H * .47, N = Math.max(side[0].length, side[1].length), gap = N > 5 ? 32 : N > 3 ? 37 : 45; Z = clamp((W / 2 - 6) / (PW * 2 - 4 + (N - 1) * gap + 24), .6, low ? Math.min(1.25, H / 320) : 1.75); if (!low) Z = Math.min(Z, H * .3 / 118);
    const o = fx.off(), cx = W / 2, jit = go && win === null ? Math.sin(T * 44) * 1.2 : 0, u = win ? win * Math.min(1, wt / .5) * 26 + win * Math.max(0, wt - .35) * (260 + N * 30) : 0; const S = show / 100 * (PW + 4) + u;
    x.save(); x.translate(o[0], o[1]);
    // 背景：夜市和柏油路
    x.save(); x.beginPath(); x.rect(-30, -30, W + 60, G + 10); x.clip(); sky(x, W, Math.max(180, (G - 46) / .8), 0, T); x.restore();
    x.fillStyle = lg(x, 0, G - 16, 0, H, "#5b4a55", "#3a2e3c", "#1c1420"); x.fillRect(-30, G - 22 * Z, W + 60, H); x.fillStyle = "#8c7a78"; x.fillRect(-30, G - 26 * Z, W + 60, 5 * Z); x.fillStyle = "rgba(0,0,0,.28)"; x.fillRect(-30, G - 21 * Z, W + 60, 5 * Z);
    for (const s of [0, 1]) { const k = .3 + lit[s] * .5; x.fillStyle = rg(x, s ? W : 0, G + 20, 10, W * .62, TC[s], "rgba(0,0,0,0)"); x.globalAlpha = k; x.fillRect(-30, G - 22 * Z, W + 60, H); } x.globalAlpha = 1;
    x.fillStyle = "rgba(255,243,220,.34)"; for (let i = -3; i <= 3; i++) { x.beginPath(); const a = cx + i * 120 * Z; x.moveTo(a - 24 * Z, G + 40 * Z); x.lineTo(a + 24 * Z, G + 40 * Z); x.lineTo(a + 24 * Z + i * 9, G + 47 * Z); x.lineTo(a - 24 * Z + i * 9, G + 47 * Z); x.fill(); }
    x.save(); x.translate(cx, G); x.scale(Z, Z); pot(x, T);
    // 熱氣
    if (Math.random() < dt * 9) fx.add({ x: cx + (Math.random() - .5) * PW * Z, y: G - 6, vx: (Math.random() - .5) * 14, vy: -46, k: "smoke", c: "#ffe3cf", s: 15 * Z, l: 1.2 });
    const place = (s, i) => (s ? 1 : -1) * (PW + 24 + i * gap) + (win && (win > 0 ? 1 : 0) === s ? show / 100 * lerp(PW + 4, 12, Math.min(1, wt / .7)) : S);
    const guy = (id, s, i) => {
      const X = place(s, i), d = s ? 1 : -1, lost = win && (win > 0 ? 0 : 1) === s; if (lost && !fall[id] && (s ? X < PW - 14 : X > -PW + 14)) { fall[id] = { t: T, x: (s ? 1 : -1) * ((i * 23) % 40 - 14) }; fx.burst(cx + X * Z, G, 20, { c: ["#ff6a2a", "#e23a16", "#ffb05a"], v: 330, up: 260, g: 900, l: .8, s: 8 }); fx.ring(cx + X * Z, G, 70 * Z, "#ffb05a", .4, 8); sfx("squish"); if (id === e.me) { fx.shake(18); buzz([90, 40, 140]); } }
      const f = fall[id], y = yank[id] || 0, A = e.who(id, "side"), hz = N >= 5 ? 116 : 136; let px = X, py = 6, rot = 0, run = 0;
      if (f) { const a = T - f.t; px = lerp(clamp(X, -PW, PW), f.x, Math.min(1, a * 5)); py = a < .28 ? 6 - Math.sin(a / .28 * Math.PI) * 26 + a * 140 : 46 + Math.sin(a * 5 + i) * 4; rot = Math.sin(a * 7 + i) * .12; }
      else { rot = d * (go && win === null ? .17 + y * .2 + Math.sin(T * 9 + i) * .02 : win && !lost ? .1 : lost ? -.28 : .04); run = go && (Math.abs(y) > .3 || lost || (win && wt < 1)); if (win && !lost && wt > .9) py -= Math.abs(Math.sin(T * 9 + i)) * 16; }
      if (!f) { ell(x, px, 4, 24, 7); fil(x, "rgba(10,3,6,.42)"); if (id === e.me) { ell(x, px, 4, 27, 9); out(x, 3.5, GOLD); } }
      x.save(); if (f) { x.beginPath(); x.rect(-PW * 2, -260, PW * 4, 268); x.clip(); } x.translate(px, py - (!f && N >= 5 && !(i%2) ? 25 : 0)); x.rotate(rot); if (s) x.scale(-1, 1); if (A) A.draw(x, 0, 0, hz, { a: 0, ph: T * 13 + i * 1.3, m: run ? 1 : 0 }); else { ell(x, 0, -34, 22, 28); fil(x, TC[s]); out(x, 3);
        const face = e.face?.(id);
        if (face) x.drawImage(face, -22, -92 - i % 2 * 16, 44, 44);
      } x.restore();
      if (!f && go && win === null && y > .5 && Math.random() < dt * 14) fx.add({ x: cx + (px - d * 6) * Z, y: G - 74 * Z, vx: d * 50, vy: -90, g: 340, s: 5, c: "#bfe6ff", l: .45 });
    };
    // 繩子從每個人手上穿過去。輸的人放手以後就鬆掉
    const rope = () => { if (win && wt > .9) return; const ry = -47 + jit * .5, sag = go ? win === null ? jit : 16 : 14, L = place(0, side[0].length - 1) - 40, R = place(1, side[1].length - 1) + 40; for (const [w2, c] of [[11, "#4a2a0e"], [7, "#dfb06a"]]) { x.beginPath(); x.moveTo(L, ry + 4); x.quadraticCurveTo(S, ry + sag, R, ry + 4); out(x, w2, c); } x.strokeStyle = "#9a6a2c"; x.lineWidth = 1.6; x.beginPath(); for (let a = Math.ceil(L / 11) * 11; a < R; a += 11) { const q = a + (S % 11); x.moveTo(q - 2, ry - 1); x.lineTo(q + 3, ry + 5); } x.stroke(); };
    for (const s of [0, 1]) for (let i = side[s].length - 1; i >= 0; i--) if (!(i % 2)) guy(side[s][i], s, i); rope(); for (const s of [0, 1]) for (let i = side[s].length - 1; i >= 0; i--) if (i % 2) guy(side[s][i], s, i);
    // 中間綁一瓶酒，過鍋邊就是贏
    if (!win || wt < .4) { x.save(); x.translate(S, -47); x.rotate(show / 100 * .4 + jit * .02); x.beginPath(); x.moveTo(-7, -4); x.lineTo(0, 7); x.lineTo(7, -4); out(x, 5, "#d5261c"); put(x, bottleS(), 0, 30, .82); x.restore(); }
    lip(x); x.restore();
    // 名字
    const tags=[];
    for (const mine of [true,false]) for (const s of [0,1]) side[s].forEach((id,i)=>{
      if (fall[id] || (id===e.me)!==mine) return;
      const X=cx+place(s,i)*Z;
      if (X<0 || X>W) return;
      const size=e.tv?24:tv?17:13.5, limit=clamp(Math.floor((gap*Z*2-4)/size),2,5);
      const n=[...e.c.raw(id)], name=mine?"你":n.length>limit?n.slice(0,limit-1).join("")+"…":n.join("");
      const dy=size+5, y=G+20*Math.max(1,Z*.9);
      const tag=nameTag(id,tags,W,H,X,y,[...name].length*size/2+2,dy/2,[i%2*dy,(1-i%2)*dy,2*dy],mine);
      if(tag) label(x,name,tag.x,tag.y,size,mine||yank[id]>.4?GOLD:CREAM,{w:900,f:BODY,o:"rgba(22,8,4,.85)",lw:4});
      else teamMark(x,X,G,s,4);
    });
    for (const s of [0, 1]) if (lit[s] > .25) label(x, "齊！", cx + (s ? 1 : -1) * W * .27, Math.max(low ? 96 : 120, G - 122 * Z) - (1 - lit[s]) * 26, Math.min(58, W * .13), TL[s], { o: INK, lw: 11 }, 1 + Math.max(0, lit[s] - .8) * 2);
    fx.draw(x); x.restore();
    // 上面：兩隊名字、拉到哪裡了
    const hy = low ? 26 : 34, bw = Math.min(W - 40, tv ? 620 : low ? W * .5 : 460), bx = cx - bw / 2, by = hy + (low ? 24 : 34) * (tv ? 1.3 : 1);
    for (const s of [0, 1]) { const n = teamName(e.c.S, s), z = Math.min(tv ? 44 : 28, (bw / 2 - 40) / [...n].length); label(x, n, s ? bx + bw : bx + (low || tv ? 0 : 38), hy, z, TL[s], { o: INK, lw: 7, a: s ? "right" : "left" }); }
    rr(x, bx, by, bw, 15 * big, 8); fil(x, "rgba(22,8,4,.7)"); const k0 = cx - clamp(show, -100, 100) / 100 * (bw / 2 - 12); /* 繩子往哪隊跑，那隊的顏色就越多 */ x.save(); rr(x, bx + 2, by + 2, bw - 4, 15 * big - 4, 6); x.clip(); x.fillStyle = TC[0]; x.fillRect(bx, by, bw, 24); x.fillStyle = TC[1]; x.fillRect(k0, by, bw, 24); x.fillStyle = "rgba(255,255,255,.25)"; x.fillRect(bx, by + 2, bw, 4); x.restore(); rr(x, bx, by, bw, 15 * big, 8); out(x, 3); ell(x, k0, by + 7.5 * big, 14 * big, 14 * big); fil(x, GOLD); out(x, 3);
    // 大鼓：圈圈縮到鼓邊的那一刻點下去
    const R = low ? Math.min(56, H * .145) : tv ? Math.min(110, H * .14) : Math.min(W * .27, H * .13), dy = low ? H - R - 12 : tv ? H - R - 62 : G + (H - G) * .56, D = drum(), mash = mode === 2;
    if (win === null) {
      if (go && !mash) { const C2 = mine < 0 ? TC[0] : mine > 0 ? TC[1] : GOLD; for (let i = nb; i < Math.min(18, nb + 3); i++) { const k = (BEATS[i] - t) / .95; if (k > 1.5 || k < 0) continue; const r = R * (1 + k * 1.25); x.globalAlpha = clamp(1.35 - k, 0, 1); ell(x, cx, dy, r, r); x.lineWidth = (i === nb ? 9 : 5) * (tv ? 1.3 : 1); x.strokeStyle = INK; x.stroke(); ell(x, cx, dy, r, r); x.lineWidth = (i === nb ? 5.5 : 2.5) * (tv ? 1.3 : 1); x.strokeStyle = i === nb ? GOLD : CREAM; x.stroke(); x.globalAlpha = 1; } }
      if (mash) { x.save(); x.translate(cx, dy); x.rotate(T * 2); for (let i = 0; i < 14; i++) { x.rotate(TAU / 14); x.beginPath(); x.moveTo(R * .9, -R * .12); x.lineTo(R * (1.35 + Math.sin(T * 20 + i * 2) * .1), 0); x.lineTo(R * .9, R * .12); fil(x, i % 2 ? GOLD : "#ff7a2a"); } x.restore(); }
      put(x, D, cx, dy + thump * 5, R / 106 * (1 - thump * .06)); const wd = !go ? "準備" : mash ? mine || e.see ? "狂點" : "加油" : doubleBeat(g.boost, nb) ? "雙倍" : "拉"; txt(x, wd, cx, dy + thump * 5 + 2, R * (wd.length > 1 ? .52 : .86), mash ? "#c4201a" : INK);
      const tx = low ? cx + R + 30 : cx, ty = low ? dy : dy + R + 30, al = low ? "left" : "center", sm = tv ? 26 : 18;
      if (saidT > 0 && go && !mash) { const a = 1 + Math.max(0, saidT - .4) * 1.6; label(x, said[0], low ? cx - R - 30 : cx, low ? dy : Math.max(G + 62 * Z, dy - R - 34), low ? 28 : 34, said[1], { o: INK, lw: 8, a: low ? "right" : "center" }, a); }
      txt(x, !go ? "圈圈縮到鼓邊的瞬間，點一下" : mash ? mine ? `最後 ${Math.max(0, Math.ceil(END - t))} 秒，越快越好` : `最後 ${Math.max(0, Math.ceil(END - t))} 秒` : e.see || !mine ? tv ? "圈圈縮到鼓邊，全隊一起拉" : "這局幫他們打拍子" : combo > 2 ? `連中 ${combo} 拍` : `第 ${Math.min(18, Math.max(1, nb + (nb < 18 ? 1 : 0)))} 拍，共 18 拍`, tx, ty, sm, combo > 2 && !mash ? GOLD : CREAM, { w: 900, f: BODY, o: INK, lw: 5, a: al });
    } else if (wt > .5) { const k = clamp((wt - .5) * 5, 0, 1), s = win > 0 ? 1 : 0; label(x, win ? `${teamName(e.c.S, s)}贏了` : "平手", cx, dy - 6, Math.min(tv ? 96 : 64, W / 6.4), win ? TL[s] : GOLD, { o: INK, lw: 13 }, 1.8 - k * .8); txt(x, win ? mine ? mine === win ? "把他們煮熟" : "下鍋了" : "輸的整排下鍋" : "誰也拉不動誰", cx, dy + (low ? 34 : 50), tv ? 28 : 19, CREAM, { w: 900, f: BODY, o: INK, lw: 5 }); }
    for (let i = press.length - 1; i >= 0; i--) { const p = press[i]; if ((p.l -= dt) <= 0) { press.splice(i, 1); continue; } x.globalAlpha = p.l / .35; ell(x, p.x, p.y, 70 * (1 - p.l / .35) + 12, 70 * (1 - p.l / .35) + 12); x.strokeStyle = "#fff"; x.lineWidth = 5; x.stroke(); } x.globalAlpha = 1;
  } };
}
