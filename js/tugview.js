// 拔河：夜市街上，中間埋一口麻辣鍋。跟著鼓聲一起拉，輸的整排下鍋
import { fitName, drawName, tagLayout, teamMark, TAU, clamp, lerp, rr, ell, lg, rg, txt, label, put, bottleS, sprite, BODY } from "./fx.js";
import { sky } from "./backdrop.js";
import { sfx, buzz } from "./audio.js";
import { teamName } from "../shared/engine.js";
import { force, beats, MASH, END, judge, EARLY, mashPoints } from "../shared/tug.js";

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
  const nameTag = tagLayout(), BEATS=beats(e.g.seed);
  const seat=[...e.g.A,...e.g.B].indexOf(e.me);
  let avg=[0,0], edge=null, early, total=0, counted=null, checked=0;
  const fx = e.fx, g = e.g, mine = g.A.includes(e.me) ? -1 : g.B.includes(e.me) ? 1 : 0, side = [g.A, g.B], got = {}, yank = {}, fall = {}, press = [];
  let pos = 0, show = 0, T = 0, pend = 0, last = 0, mashN = 0, combo = 0, seen = -1, win = null, wt = 0, said = "", saidT = 0, Z = 1, tick = 9, mode = 0;
  // 拍子用伺服器時間，每支手機都一樣。等人連回來時裁判停錶，鼓也停在同一拍
  const held = () => !!e.c.S?.waitBack || e.c.S?.resumeAt > e.sess.now(), hitAt = {};
  const clock = () => e.g.ph === "play" ? ((e.c.S?.waitBack?.at ?? Math.max(e.sess.now(), e.c.S?.resumeAt || 0)) - e.g.since) / 1000 : -1;
  const say = (t, c) => { said = [t, c]; saidT = .55; };
  const tap = v => {
    v?.preventDefault?.(); if (!e.live() || !mine || win !== null || held() || clock()>=END) return; const t = clock(), b = e.el.getBoundingClientRect(), X = v?.clientX ? v.clientX - b.left : e.W / 2, Y = v?.clientY ? v.clientY - b.top : e.H * .75;  if (!fx.calm) press.push({ x: X, y: Y, l: .35 });
    if (t >= MASH) { pend++; mashN++; yank[e.me] = 1; sfx("step"); if (mashN % 3 === 0) buzz(10); if (!fx.calm) fx.burst(X, Y, 5, { c: ["#fff", GOLD], v: 230, l: .3, s: 6 }); return; }
    const beat=judge(t,BEATS), {i,q,near}=beat;
    if (i in got) {
      if (saidT<=0) say(i===7?"等連點":"等下拍",CREAM);
      return;
    }
    if (!near) { say(beat.d<0?"太早":"太晚",CREAM); return; }
    got[i]=q; hitAt[i]=t; e.sess.live({k:"h",n:i,s:q}); yank[e.me]=1;
    combo=q?combo+1:0; say((q===2?"準":beat.d<0?"早":"晚")+" +"+force(q),q===2?GOLD:CREAM);
    sfx("combo",Math.min(8,combo)); buzz(q===2?30:15);
    if (!fx.calm) fx.burst(X,Y,7,{c:["#fff",GOLD],v:220,l:.3,s:6});
  };
  e.on("pointerdown", tap); const kd = v => { if (v.code === "Space" && !v.repeat) tap(v); }; addEventListener("keydown", kd);
  const ev = v => {
    if (v[0] === "h" && v[1] !== e.me) yank[v[1]] = v[2] ? 1 : -.5; if (v[0] === "m" && v[1] !== e.me) yank[v[1]] = 1;
    if (v[0] === "win") { win = v[1]; if (win) { sfx("slam"); fx.shake(16); buzz([60, 40, 120]); } }
  };
  return { off: [e.sess.on("w", m => { if (m.k !== "tug") return; pos = m.pos; avg=m.avg||avg; edge=m.edge||null; early=m.last; total=m.n?.[e.me]??total;
    if (m.counts && seat>=0) counted=m.counts[seat];
    if (win === null && m.w !== null) win = m.w; m.e.forEach(ev); })], end() { removeEventListener("keydown", kd); }, step(x, dt, W, H) {
    T += dt; saidT -= dt; show = lerp(show, pos, 1 - .0006 ** dt); for (const i in yank) yank[i] = Math.abs(yank[i]) < .02 ? 0 : yank[i] * .012 ** dt; if (win !== null) { wt = fx.calm ? 1.8 : wt+Math.max(dt,e.raw||0); show=pos; }
    const t = clock(), go = e.g.ph === "play", low = H < 480, tv = e.sess.screen;
    const wait = go && held();
    if (wait) {
      // 停錶後才到的那幾下裁判沒收，退回來讓人重敲；鼓面也退回停住的那一拍。
      for (const i in got) if (hitAt[i] > t - (e.sess.rtt || 0) / 2000) delete got[i];
      while (checked && t <= BEATS[checked-1] + .26) checked--;
      seen = Math.min(seen, BEATS.filter(b => t > b + .001).length - 1);
      if (t < MASH) mode = t > MASH - .4 ? Math.min(mode, 1) : 0;
      tick = 9;
    }
    if (pend && !wait && win===null && (t>=END || performance.now() - last > 75)) { e.sess.live({ k: "n", n: Math.min(8, pend) }); pend = 0; last = performance.now(); }
    let nb = 0; while (nb < BEATS.length && t > BEATS[nb] + .001) nb++; if (go && nb - 1 > seen && t < MASH) { seen = nb - 1; if (win === null) { sfx("bowl"); } if (seen > 1 && mine && !e.see && !((seen - 2) in got)) combo = 0; }
    if (go && mine && win===null && checked<8 && t>BEATS[checked]+.26) {
      if (!(checked in got) && t<MASH) { combo=0; say("漏拍",CREAM); }
      checked++;
    }
    e.feel?.clock(go && win === null ? END-t : 0);
    if (go && win===null && t > MASH - .4 && !mode) { mode = 1; e.tune("fight"); } if (mode === 1 && t >= MASH) { mode = 2; if (win === null && t<END) { sfx("go"); fx.shake(10); buzz([40, 30, 60]); } } if (mode === 2 && win === null) { const n = Math.ceil(END - t); if (n < tick && n > 0 && n < 4) { tick = n; sfx("count"); } }
    const G = low ? H * .53 : tv ? H * .57 : H * .47, N = Math.max(side[0].length, side[1].length), gap = N > 5 ? 32 : N > 3 ? 37 : 45; Z = clamp((W / 2 - 6) / (PW * 2 + 54 + (N - 1) * gap + 12), .6, low ? Math.min(1.25, H / 396) : 1.75); if (!low) Z = Math.min(Z, H * .3 / 118);
    const o = fx.off(), cx = W / 2, jit = !fx.calm && go && win === null ? Math.sin(T * 44) * 1.2 : 0, u = win ? win * Math.min(1, wt / .5) * 26 + win * Math.max(0, wt - .35) * (260 + N * 30) : 0; const drift=show/(7+Math.abs(show))*PW;
    const S = drift + u;
    x.save(); x.translate(o[0], o[1]);
    // 背景：夜市和柏油路
    x.save(); x.beginPath(); x.rect(-30, -30, W + 60, G + 10); x.clip(); sky(x, W, Math.max(180, (G - 46) / .8), 0, fx.calm?0:T); x.restore();
    x.fillStyle = lg(x, 0, G - 16, 0, H, "#5b4a55", "#3a2e3c", "#1c1420"); x.fillRect(-30, G - 22 * Z, W + 60, H); x.fillStyle = "#8c7a78"; x.fillRect(-30, G - 26 * Z, W + 60, 5 * Z); x.fillStyle = "rgba(0,0,0,.28)"; x.fillRect(-30, G - 21 * Z, W + 60, 5 * Z);
    for (const s of [0, 1]) { const k = .3; x.fillStyle = rg(x, s ? W : 0, G + 20, 10, W * .62, TC[s], "rgba(0,0,0,0)"); x.globalAlpha = k; x.fillRect(-30, G - 22 * Z, W + 60, H); } x.globalAlpha = 1;
    x.fillStyle = "rgba(255,243,220,.34)"; for (let i = -3; i <= 3; i++) { x.beginPath(); const a = cx + i * 120 * Z; x.moveTo(a - 24 * Z, G + 40 * Z); x.lineTo(a + 24 * Z, G + 40 * Z); x.lineTo(a + 24 * Z + i * 9, G + 47 * Z); x.lineTo(a - 24 * Z + i * 9, G + 47 * Z); x.fill(); }
    x.save(); x.translate(cx, G); x.scale(Z, Z); pot(x, fx.calm?0:T);
    // 熱氣
    if (!fx.calm && Math.random() < dt * 2) fx.add({ x: cx + (Math.random() - .5) * PW * Z, y: G - 6, vx: (Math.random() - .5) * 14, vy: -46, k: "smoke", c: "#ffe3cf", s: 6 * Z, l: .5 });
    // 腳下名牌跟著同一個座標，左右留足八字空間。
    const margin=tv?Math.min(110,W*.09):clamp(W*.085,40,72);
    const room=(cx-margin)/Z, front=Math.min(room,Math.max(82,room*.42));
    const stride=N>1?Math.min(60,(room-front)/(N-1)):0;
    const place = (s,i) => (s?1:-1)*(front+i*stride)+drift*.24+(win && (win>0?0:1)===s?u:0);
    const guy = (id, s, i) => {
      const X = place(s, i), d = s ? 1 : -1, lost = win && (win > 0 ? 0 : 1) === s; if (lost && !fall[id] && (s ? X < PW - 14 : X > -PW + 14)) { fall[id] = { t: T, x: (s ? 1 : -1) * ((i * 23) % 40 - 14) }; if (!fx.calm) fx.burst(cx + X * Z, G, Math.max(4,Math.floor(16/N)), { c: ["#ff6a2a", "#e23a16", "#ffb05a"], v: 330, up: 190, g: 900, l: .45, s: 5 }); if (!fx.calm) fx.ring(cx + X * Z, G, 70 * Z, "#ffb05a", .4, 8); sfx("squish"); if (id === e.me) { fx.shake(18); buzz([90, 40, 140]); } }
      const f = fall[id], y = yank[id] || 0, A = e.who(id, "side"), hz = N >= 5 ? Math.min(110,stride*3.3) : 136; let px = X, py = 6, rot = 0, run = 0;
      if (f) { const a = fx.calm ? .6 : T - f.t; px = lerp(clamp(X, -PW, PW), f.x, Math.min(1, a * 5)); py = a < .28 ? 6 - Math.sin(a / .28 * Math.PI) * 26 + a * 140 : 46 + Math.sin(a * 5 + i) * 4; rot = Math.sin(a * 7 + i) * .12; }
      else { rot = d * (go && win === null ? .17 + y * (fx.calm ? .07 : N>=5 ? .17 : .34) + (fx.calm?0:Math.sin(T * 9 + i)*.02) : win && !lost ? .1 : lost ? -.28 : .04); run = go && (Math.abs(y) > .3 || lost || (win && wt < 1)); if (!fx.calm && win && !lost && wt > .9) py -= Math.abs(Math.sin(T * 9 + i)) * 8; }
      const feet=N>=5 && !(i%2)?-25:0;
      if (!f) { ell(x, px, feet+4, 21, 6); fil(x, "rgba(10,3,6,.42)"); if (id === e.me) { ell(x, px, feet+4, Math.min(24,stride*.53||24), 8); out(x, 3.5, GOLD); } }
      x.save(); if (f) { x.beginPath(); x.rect(-PW * 2, -260, PW * 4, 268); x.clip(); } x.translate(px, py + (f?0:feet)); x.rotate(rot); if (s) x.scale(-1, 1); if (A) A.draw(x, 0, 0, hz, { a: 0, ph: T * 13 + i * 1.3, m: run && !fx.calm ? 1 : 0 }); else {
        x.lineCap="round";
        for (const leg of [-1,1]) {
          x.beginPath(); x.moveTo(leg*7,-26); x.lineTo(leg*15,-5); out(x,10,"#382528");
          x.beginPath(); x.moveTo(leg*15,-5); x.lineTo(leg*15+7,-4); out(x,7,CREAM);
        }
        rr(x,-17,-58,34,37,11); fil(x,TC[s]);
        const face = e.face?.(id);
        if (face) x.drawImage(face,-23,-97,46,49);
        else {
          ell(x,0,-73,16,18); fil(x,"#ffc795");
          for(const eye of [-2,10]) { ell(x,eye,-75,2,3); fil(x,INK); }
          x.beginPath(); x.arc(5,-70,5,.2,Math.PI-.2); out(x,2,INK);
        }
      } x.restore();
      if (!fx.calm && !f && go && win === null && y > .5 && Math.random() < dt * 14) fx.add({ x: cx + (px - d * 6) * Z, y: G - 74 * Z, vx: d * 50, vy: -90, g: 340, s: 5, c: "#bfe6ff", l: .45 });
    };
    // 繩子從每個人手上穿過去。輸的人放手以後就鬆掉
    const rope = () => { if (win && wt > .9) return; const ry = -47 + jit * .5, sag = go ? win === null ? jit : 16 : 14, L = place(0, side[0].length - 1) - 40, R = place(1, side[1].length - 1) + 40; for (const [w2, c] of [[11, "#4a2a0e"], [7, "#dfb06a"]]) { x.beginPath(); x.moveTo(L, ry + 4); x.quadraticCurveTo(S, ry + sag, R, ry + 4); out(x, w2, c); } x.strokeStyle = "#9a6a2c"; x.lineWidth = 1.6; x.beginPath(); for (let a = Math.ceil(L / 11) * 11; a < R; a += 11) { const q = a + (S % 11); x.moveTo(q - 2, ry - 1); x.lineTo(q + 3, ry + 5); } x.stroke(); };
    for (const s of [0, 1]) for (let i = side[s].length - 1; i >= 0; i--) if (!(i % 2)) guy(side[s][i], s, i); rope(); for (const s of [0, 1]) for (let i = side[s].length - 1; i >= 0; i--) if (i % 2) guy(side[s][i], s, i);
    if (win===null) {
      for (const s of [0,1]) side[s].forEach((id,i)=>{
        const dir=s?1:-1, pull=Math.max(0,yank[id]||0), px=place(s,i);
        const hand=px-dir*(21-10*pull);
        x.beginPath();x.moveTo(px+dir*(7+14*pull),-57-(N>=5 && !(i%2)?23:0));x.lineTo(hand,-45);
        x.lineCap="round";out(x,8,TC[s]);ell(x,hand,-45,5,6);fil(x,"#ffcc97");
      });
    }
    // 中間綁一瓶酒，過鍋邊就是贏
    if (!win || wt < .4) { x.save(); x.translate(S, -47); x.rotate(show / 100 * .4 + jit * .02); x.beginPath(); x.moveTo(-7, -4); x.lineTo(0, 7); x.lineTo(7, -4); out(x, 5, "#d5261c"); put(x, bottleS(), 0, 30, .82); x.restore(); }
    lip(x); x.restore();
    // 名字
    const headY=N>=5 ? Math.min(110,stride*3.3)*.92 : 128;
    const radius = low ? Math.min(48,H*.12) : tv ? Math.min(110,H*.14) : Math.min(W*.22,H*.105);
    const drumY = low ? H-radius*1.62-6 : tv ? H-radius-62 : G+(H-G)*.55;
    const tags=[{x:cx,y:drumY,w:radius,h:radius}];
    for (const mine of [true,false]) for (const s of [0,1]) side[s].forEach((id,i)=>{
      if (fall[id] || (id===e.me)!==mine) return;
      if (N>=3) {
        const X=cx+place(s,i)*Z;
        if (X<24 || X>W-24) return;
        const name=fitName(e.c.raw(id),Math.min(stride*Z*1.85,2*(margin-12*Z-4)),tv?20:13,tv?14:11);
        // 名字在頭上，前後排高低錯開。
        const Y=G-(headY+(N>=5 && !(i%2)?25:0))*Z-name.height/2-(i%2 || N>=5 ? 0 : name.height+1);
        drawName(x,name,X,Y,mine?GOLD:CREAM,INK);
        return;
      }
      const X=cx+place(s,i)*Z;
      if (X<0 || X>W) return;
      const name=fitName(e.c.raw(id),Math.max(56,gap*Z*2-5),e.tv?24:tv?17:13,e.tv?24:11);
      const dy=name.height+5, y=G-headY*Z-dy/2;
      const tag=nameTag(id,tags,W,H,X,y,name.width/2+3,dy/2,[-(i%2)*dy,-(1-i%2)*dy,-2*dy],mine);
      if(tag) drawName(x,name,tag.x,tag.y,mine||yank[id]>.4?GOLD:CREAM,INK);
      else teamMark(x,X,G,s,4);
    });
    fx.draw(x); x.restore();
    // 底欄與兩隊平均同幀更新，反超時才不會顯示相反的勝負。
    if (go && !g.rows) e.risk?.(edge ? Object.assign([...avg],{edge}) : avg);
    const hy=low?27:34, bw=Math.min(W-126,tv?740:520), bx=cx-bw/2;
    rr(x,bx-6,hy-20,bw+12,40,9); fil(x,"#41190f");
    for (const s of [0,1]) {
      const n=teamName(e.c.S,s)+" "+avg[s];
      const z=Math.min(tv?29:21,(bw/2-65)/[...n].length);
      label(x,n,cx+(s?1:-1)*(bw/4+23),hy,z,TL[s],{w:900,f:BODY});
    }
    label(x,g.rows?"分力":"平均分力",cx,hy,15,GOLD,{w:800,f:BODY});
    // 大鼓：圈圈縮到鼓邊的那一刻點下去
    const R = radius, dy = drumY, D = drum(), mash = mode === 2;
    if (win === null) {
      const beatNow=judge(t,BEATS), near=!wait && beatNow.q===2 && !(beatNow.i in got);
      const target=beatNow.i + +(beatNow.i in got || beatNow.d>0 && !beatNow.near);
      const until=BEATS[target]-EARLY-t;
      if (go && !mash && (near || until>0 && until<.95)) {
        const k=near ? 0 : until/.95;
        const gap=Math.max(9, Math.min(R*.55, H-dy-R-7));
        const r=R+4+(near ? 0 : 4+gap*k);
        x.globalAlpha=clamp((1-k)*4,0,1);
        ell(x,cx,dy,r,r); out(x,8,INK); out(x,5,GOLD);
        x.globalAlpha=1;
      }
      if (mash && t<END) { x.save(); x.translate(cx, dy); if (!fx.calm) x.rotate(T * 2); for (let i = 0; i < 14; i++) { x.rotate(TAU / 14); x.beginPath(); x.moveTo(R * .9, -R * .12); x.lineTo(R * (1.35 + (fx.calm ? 0 : Math.sin(T * 20 + i * 2) * .1)), 0); x.lineTo(R * .9, R * .12); fil(x, i % 2 ? GOLD : "#ff7a2a"); } x.restore(); }
      put(x, D, cx, dy, R / 106); const beat=Math.min(7,target), wd=!go?"準備":t>=END?"收手":mash?"狂點":near?"點":target>7?"接著":beatNow.near && !(beatNow.i in got)?"差點":"等"; txt(x, wd, cx, dy + 2, R * (wd.length > 1 ? .52 : .86), mash ? "#c4201a" : INK);
      const tx=low?cx+R+26:cx, ty=low?H-26:H-20, al=low?"left":"center", sm=tv?26:17;
      if (!mash && low && mine && saidT<=0) txt(x,"你 "+total+" 分力",cx-R-26,ty,sm,GOLD,{w:900,f:BODY,o:INK,lw:4,a:"right"});
      if (!mash && saidT > 0 && go && t<END) { const a = fx.calm ? 1 : 1 + Math.max(0, saidT - .4) * 1.6; label(x, said[0], low ? cx - R - 30 : cx, low ? ty : dy - R * 1.58 - 16, low ? 21 : 25, said[1], { o: INK, lw: 8, a: low ? "right" : "center" }, a); }
      if (mash && mine) {
        const n=counted, gain=mashPoints(n || 0);
        let next=1;
        while (n!==null && n+next<=70 && mashPoints(n+next)===gain) next++;
        const hint=n===null?"你 "+total+" 分力":gain===mashPoints(70)?"連點滿分":t>=END?"你 "+total+" 分力":"再 "+next+" 下 +1";
        const msg=n===null?"已點 "+mashN+" 下":"算 "+n+" 下　+"+gain;
        const X=cx-R-28;
        txt(x,msg,X,dy+1,sm,GOLD,{w:900,f:BODY,o:INK,lw:4,a:"right"});
        txt(x,hint,X,dy+26,sm,CREAM,{w:900,f:BODY,o:INK,lw:4,a:"right"});
      }
      txt(x,!go ? "黃圈貼鼓就點" : t>=END ? "算力氣" : mash ? `最後 ${Math.ceil(END-t)} 秒` : target>7 ? "接著連點" : `第 ${beat+1} 拍，共 8 拍`, tx, ty, sm, CREAM, { w: 900, f: BODY, o: INK, lw: 5, a: al });
    } else if (g.rows && !e.c.over) {
      const n=avg[0], past=g.rows.map(row=>row[1]), min=Math.min(n,...past);
      // 和結算同一個比法：分力、連點下數、最後一拍早晚。
      const rank=(n,m,last)=>n*1e5+(m||0)*100-(last ?? 9), own=rank(n,counted,early), rest=g.rows.map(row=>rank(row[1],row[2],row[3]));
      const low=Math.min(own,...rest), high=Math.max(own,...rest), even=past.includes(n)?"同分比連點，":"";
      const verdict=!past.length?"這棒結束":low===high?"同分":own===low?even+"目前最低":own===high?even+"目前最高":n===min?even+"不是最低":"比最低多 "+(n-min);
      label(x,verdict,cx,dy-15,35,GOLD,{o:INK,lw:5});
      const gain=counted==null?0:mashPoints(counted);
      const split=counted==null?"":"　八拍 "+(n-gain)+"　連點 "+counted+" 下 +"+gain;
      txt(x,e.c.raw(e.me)+split+"　共 "+n+" 分力",cx,dy+24,low?16:19,CREAM,{w:900,f:BODY,o:INK,lw:4});
    } else if (wt > .5 && !e.c.over) { const k = clamp((wt - .5) * 5, 0, 1), s = win > 0 ? 1 : 0; label(x, win ? `${teamName(e.c.S, s)}贏了` : "平手", cx, dy - 6, Math.min(tv ? 96 : 64, W / Math.max(6.4, [...teamName(e.c.S, s)].length + 3)), win ? TL[s] : GOLD, { o: INK, lw: 13 }, 1.8 - k * .8); txt(x, win ? mine ? mine === win ? "把他們煮熟" : "下鍋了" : "輸的整排下鍋" : "誰也拉不動誰", cx, dy + (low ? 34 : 50), tv ? 28 : 19, CREAM, { w: 900, f: BODY, o: INK, lw: 5 }); }
    if (e.c.over && mine && !g.rows && counted!==null) {
      const gain=mashPoints(counted);
      const taps=mashN>counted?"點 "+mashN+" 下，算 "+counted:"連點 "+counted+" 下";
      txt(x,"八拍 "+(total-gain)+"　"+taps+" +"+gain+"　共 "+total+" 分力",cx,dy,low?18:22,GOLD,{w:900,f:BODY,o:INK,lw:4});
    }
    if (e.c.over) { press.length=0; e.landed=!win || wt>=1.75; }
    for (let i = press.length - 1; i >= 0; i--) { const p = press[i]; if ((p.l -= dt) <= 0) { press.splice(i, 1); continue; } x.globalAlpha = p.l / .35; ell(x, p.x, p.y, 70 * (1 - p.l / .35) + 12, 70 * (1 - p.l / .35) + 12); x.strokeStyle = "#fff"; x.lineWidth = 5; x.stroke(); } x.globalAlpha = 1;
  } };
}
