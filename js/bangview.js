// 敲碗：食物沿著桌面滑過來，滑到圈圈上就敲。一條路配一個碗
import { fitName, drawName, headName, TEAM_TEXT, TAU, clamp, lerp, sprite, put, shade, rr, ell, lg, txt, label, BODY } from "./fx.js";
import { over } from "./arcade.js";
import { sfx, buzz, jam, isMuted, hasMusic } from "./audio.js";
import { chart, LEAD, BARS, PERFECT, GOOD } from "../shared/bang.js";

const INK = "#2a1610", COL = ["#38a7ee", "#ffc52e", "#ff6547"], WORD = ["咚", "鏘", "噹"], SND = ["bowl", "mug", "dish"], AHEAD = 1.55;
const line = (x, w = 3, c = INK) => { x.strokeStyle = c; x.lineWidth = w; x.lineJoin = x.lineCap = "round"; x.stroke(); };
const chip = l => sprite("bgchip" + l, 96, 84, x => {
  ell(x, 0, 12, 40, 26); x.fillStyle = "rgba(24,6,2,.45)"; x.fill(); const c = COL[l];
  x.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU, r = 1 + Math.cos(a * 24) * .035; x[i ? "lineTo" : "moveTo"](Math.cos(a) * 41 * r, 5 + Math.sin(a) * 30 * r); } x.fillStyle = shade(c, -.5); x.fill(); line(x, 3);
  x.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU, r = 1 + Math.cos(a * 24) * .035; x[i ? "lineTo" : "moveTo"](Math.cos(a) * 41 * r, -3 + Math.sin(a) * 30 * r); } x.fillStyle = lg(x, -30, -34, 30, 28, shade(c, .5), c, shade(c, -.25)); x.fill(); line(x, 3);
  ell(x, 0, -3, 30, 21); x.fillStyle = "#fff6e0"; x.fill(); line(x, 2.4, shade(c, -.45)); x.save(); x.translate(0, -2); x.scale(1, .82); txt(x, WORD[l], 0, 0, 38, shade(c, -.42)); x.restore();
  x.beginPath(); x.ellipse(0, -3, 36, 26, 0, 3.6, 4.6); line(x, 3, "rgba(255,255,255,.75)");
});
const bowlS = COL.map((c,i)=>()=>sprite("bowlColor"+i,120,92,x=>{
  ell(x,0,34,46,8); x.fillStyle="#441a11"; x.fill();
  rr(x,-22,23,44,13,4); x.fillStyle=shade(c,-.25); x.fill();
  x.beginPath(); x.moveTo(-54,-14); x.bezierCurveTo(-46,47,46,47,54,-14); x.closePath();
  x.fillStyle=lg(x,-54,0,54,0,shade(c,-.3),c,shade(c,.35),c,shade(c,-.3)); x.fill();
  ell(x,0,-14,54,15); x.fillStyle="#fff2cc"; x.fill(); line(x,4,c);
  ell(x,0,-12,45,10); x.fillStyle=shade(c,-.25); x.fill();
  txt(x,WORD[i],0,12,22,INK);
}));
const stick = () => sprite("bgstick", 24, 170, x => { x.beginPath(); x.moveTo(-6, -82); x.lineTo(6, -82); x.lineTo(3.4, 82); x.lineTo(-3.4, 82); x.closePath(); x.fillStyle = lg(x, -6, 0, 6, 0, "#a5260f", "#ef5a35", "#9c1f0c"); x.fill(); line(x, 2.6); x.fillStyle = "#ffcf5a"; x.fillRect(-5.4, -58, 10.8, 5); x.fillRect(-5.2, -48, 10.4, 3); });

export function bang(e, watching) {
  if (e.see && !watching) {
    const pair = e.c.S.only || e.g.ids;
    const views = pair.map(id => bang(e,id));
    return {
      end() { views.forEach(v => v.end()); },
      step(x,dt,W,H) {
        const w = W/views.length;
        views.forEach((v,i) => {
          x.save(); x.translate(w*i,0); x.beginPath(); x.rect(1,0,w-2,H); x.clip();
          v.step(x,dt,w,H); x.restore();
        });
      }
    };
  }
  // 保留最近三個命中音符，批次重送不重複亮燈。
  const hits = [];
  const fx = e.fx, C = chart(e.seed,e.g.seed), N = C.notes.map(n => ({ ...n })), beat = 60 / C.tune.b; let t0 = null, t = -LEAD, sc = 0, combo = 0, most = 0, good = 0, per = 0, fin = 0, sent = 0, stop = null, T = 0, pop = 0, miss = 0, from = 0, G = null, show = 0, up = 0; const hitT = [9, 9, 9], glow = [0, 0, 0];
  // 同一支手機重開這局才接回分數
  const key = () => [e.sess.code, e.me, e.seed, e.g.since].join();
  const save = () => { if (!e.c.local && !e.see) try { sessionStorage.setItem("ht.bang", JSON.stringify([key(), sc, most, per, good, 0])); } catch {} };
  // 快結算時外框會在第一幀之前收分
  if (!e.c.local && !e.see && e.g.ph === "play") try {
    const a = JSON.parse(sessionStorage.getItem("ht.bang"));
    if (a?.[0] === key() && a.length === 6 && a.slice(1).every(n => Number.isSafeInteger(n) && n >= -9999)) { [, sc, most, per, good] = a; e.moved = true; } // 敲過才有存檔，重開後仍算出過手
  } catch {}
  let heard = false, longestMiss = -1;
  const clock = () => (performance.now() - t0) / 1000 - LEAD;
  // 畫面怎麼擺：直的橫的都是同一條桌子，遠的窄近的寬
  const lay = (W, H) => {
    const flat = W > H, y1 = H * (flat ? .8 : .76), y0 = H * (flat ? .4 : .41);
    const w = Math.min(W * .305, flat ? H * .4 : 190), k = w / 122;
    if (laid && laid.W === W && laid.H === H) return laid;
    // 判定窗開和關的那一刻，盤子剛好碰到和離開圈。看到還碰著，敲下去就算。
    const rim = m => {
      let a = 0, b = .9;
      for (let i = 0; i < 20; i++) {
        const d = (a + b) / 2, s = 1 - m * d * (1 - 1 / 3.35);
        if (Math.hypot(w * (1 - s) / ((50 + 46 * s) * k), (m * d * (y1 - y0) + 3 * s) / ((35 + 34 * s) * k)) < 1) a = d; else b = d;
      }
      return a;
    };
    const g = GOOD / AHEAD, depth = (1 / Math.min(.42, rim(1)) - 1) * g / (1 - g);
    return laid = { W, H, flat, y0, y1, w, cx: W / 2, k, depth, fall: Math.max(-1.5, (rim(-1) * depth / g - 1) / g) };
  };
  let laid;
  const at = p => {
    // 過圈後接著同樣的速度，再往眼前加快。
    const d = p < 0 ? p / G.depth * (1 - G.fall * p) : p / (G.depth + (1 - G.depth) * p);
    return [lerp(G.y1, G.y0, d), 1 - d * (1 - 1 / 3.35)];
  };
  const X = (l, s) => G.cx + (l - 1) * G.w * s;
  let verdict = "", until = 0;
  const say = s => { verdict = s; until = T+.34; };
  const bowlY = H => Math.min(H - (G.flat ? 26 : 62), G.y1 + (G.flat ? 62 : 92) * G.k);
  const touches = dt => Math.abs(dt) <= GOOD;
  const tap = l => {
    if (!e.live() || fin || !G || t0===null) return; e.moved=true; hitT[l] = 0; const now = t; if (clock() >= C.end+.35) return; sfx(SND[l]);
    let n = null, d = 9; for (let i = from; i < N.length; i++) { const q = N[i]; if (q.t - now > .3) break; if (q.l === l && !q.done && Math.abs(q.t - now) < d) { n = q; d = Math.abs(q.t - now); } }
    if (!n || !touches(n.t-now)) {
      sc--; combo=0; say("敲錯 −1"); save(); return;
    }
    hits.unshift(N.indexOf(n)+1); if (hits.length>3) hits.pop();
    n.done = 1; const p = d <= PERFECT; combo++; most = Math.max(most, combo); sc += p ? 2 : 1; p ? per++ : good++; save(); pop = 1; glow[l] = 1; buzz(p ? 14 : 7);
    say(p ? "完美 +2" : "敲中 +1");
  };
  e.on("pointerdown", v => { v.preventDefault(); if (!G) return; const b = e.el.getBoundingClientRect(), x = v.clientX - b.left; if (v.clientY-b.top < G.y1-42*G.k || Math.abs(x-G.cx)>1.5*G.w) return; tap(x < G.cx - G.w / 2 ? 0 : x > G.cx + G.w / 2 ? 2 : 1); });
  const KEY = { ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2, KeyA: 0, KeyS: 1, KeyD: 2, KeyJ: 0, KeyK: 1, KeyL: 2 }, kd = v => { if (!v.repeat && v.code in KEY) tap(KEY[v.code]); }; if (!watching) addEventListener("keydown", kd);
  // 桌面隨尺寸重畫，節拍線和發亮的軌道另畫。
  let saved;
  function strokeSides(x, {a,b,c,d}, width, color) {
    x.beginPath(); x.moveTo(...a); x.lineTo(...d); x.moveTo(...b); x.lineTo(...c);
    line(x,width,color);
  }
  function lanes(x,H,{sb,yb},base = false) {
    const f = 1 / 3.35;
    for (let l = 0; l < 3; l++) {
      x.beginPath(); x.moveTo(X(l - .47, f), G.y0); x.lineTo(X(l + .47, f), G.y0); x.lineTo(X(l + .47, sb), yb); x.lineTo(X(l - .47, sb), yb);
      x.fillStyle = lg(x, 0, G.y0, 0, H, "rgba(0,0,0,0)", COL[l]);
      x.globalAlpha = base ? .13 : glow[l] * .3;
      x.fill();
    }
    x.globalAlpha = 1;
  }
  function backdrop(W,H) {
    if (saved && saved.W === W && saved.H === H) return saved;
    const el = saved?.el || document.createElement("canvas");
    const top = Math.floor(G.y0-33), h = H+20-top;
    const scale = Math.min(1.5, devicePixelRatio || 1);
    el.width = Math.ceil((W+40)*scale); el.height = Math.ceil(h*scale);
    const x = el.getContext("2d");
    x.scale(el.width/(W+40), el.height/h); x.translate(20,-top);
    const edge = (p, m) => { const [y, s] = at(p); return [G.cx + m * (G.w * 1.56) * s, y]; }, a = edge(1, -1), b = edge(1, 1), yb = H + 30, sb = 1 + (yb - G.y1) / (G.y1 - G.y0) * .7, c = [G.cx + G.w * 1.56 * sb, yb], d = [G.cx - G.w * 1.56 * sb, yb];
    const path = new Path2D();
    path.moveTo(...a); path.lineTo(...b); path.lineTo(...c); path.lineTo(...d); path.closePath();
    saved = { W,H,el,top,a,b,c,d,path,sb,yb };
    x.fillStyle = lg(x, 0, a[1], 0, H, "#6b130d", "#a81f15"); x.fillRect(-20, a[1], W + 40, yb - a[1]); x.fillStyle = lg(x, 0, a[1] - 30, 0, a[1], "#8a3a1c", "#4a1a0c"); x.fillRect(-20, a[1] - 30, W + 40, 30); x.fillStyle = "#e0a03a"; x.fillRect(-20, a[1] - 33, W + 40, 4); // 檯子的正面，名牌貼在上面
    x.fillStyle = lg(x,0,a[1],0,H,"#2c1009","#4a1d0f","#5d2814");
    x.fill(path); x.save(); x.clip(path); lanes(x,H,saved,true);
    for (const m of [-.5, .5]) { x.beginPath(); x.moveTo(X(1 + m, 1 / 3.35), G.y0); x.lineTo(X(1 + m, sb), yb); line(x, 2.5, "rgba(255,220,160,.22)"); } x.restore();
    strokeSides(x,saved,11,INK); strokeSides(x,saved,6,"#e0a03a");
    x.beginPath(); x.moveTo(a[0] - 4, a[1]); x.lineTo(b[0] + 4, b[1]); line(x, 9); x.beginPath(); x.moveTo(a[0] - 4, a[1]); x.lineTo(b[0] + 4, b[1]); line(x, 5, "#e0a03a");
    return saved;
  }
  // 大桌依座次排兩列，分數變動時頭像不換位。
  const band = (x, W) => {
    const ids = e.g.ids || [], row = e.c.S.players.filter(p => p.on && ids.includes(p.id));
    const space = W - (G.flat ? Math.min(240, W * .43) : 10), mid = G.flat ? (W - 116) / 2 : G.cx;
    const rows = row.length * (e.tv ? 160 : 77) > space ? 2 : 1, cols = Math.ceil(row.length / rows);
    const gap = Math.min(e.tv ? 255 : 146, space / cols), pitch = (G.y0 - (G.flat ? 6 : 109)) / rows;
    const hop = fx.calm || fin ? 0 : Math.abs(Math.sin(Math.max(0, t) / beat * Math.PI));
    const flat = row.length > 6 || document.documentElement.classList.contains("no3d");
    const width = gap - 3;
    row.forEach((p, i) => {
      const mine = p.id === e.me, d = mine ? [sc, combo] : p.id in e.g.v ? [e.g.v[p.id]] : e.pos[p.id]?.d;
      const count = i < cols ? cols : row.length - cols;
      const a = mid + (i % cols - (count - 1) / 2) * gap;
      const b = G.y0 - 16 - (rows === 2 && i < cols ? pitch : 0);
      const size = clamp(pitch - (e.tv ? 60 : 35), 0, gap * .89), j = Math.min(size * .1, d?.[1] > 9 ? 7 : 4) * hop;
      const actor = !flat && e.who(p.id, "bust");
      x.save(); x.translate(a, b + 4 - j);
      if (actor) actor.draw(x, 0, 0, size * 1.12, { a: Math.PI / 2 });
      else {
        const face = e.face(p.id);
        if (face) x.drawImage(face, -size / 2, -size, size, size);
      }
      x.restore();
      const fontSize = e.tv ? 24 : 12, reserve = d && (mine || e.see) ? Math.ceil(fontSize * 1.65) : 0;
      const name = fitName(p.name, width - reserve - 5, fontSize, e.tv ? 24 : 11);
      // 名字透明底，跟著頭一起跳。
      const y = b + 4 - j - size - name.height / 2 - 1, color = e.g.A ? TEAM_TEXT[e.g.A.includes(p.id) ? 0 : 1] : mine ? "#ffcf33" : "#fff3dc";
      drawName(x, name, a - reserve / 2, y, color, INK);
      if (reserve) headName(x, String(d[0]), a + (name.width + 4) / 2, y, fontSize, "#ffcf33");
    });
  };
  return {
    score: () => sc, end() { if (saved) saved.el.width = 0; stop?.(); removeEventListener("keydown", kd); },
    step(x, dt, W, H) {
      T += dt; pop = Math.max(0, pop - dt * 6); miss = Math.max(0, miss - dt * 3); up = Math.max(0, up - dt * 1.6); G = lay(W, H); show = lerp(show, sc, 1 - .0001 ** dt); for (let i = 0; i < 3; i++) { hitT[i] += dt; glow[i] = Math.max(0, glow[i] - dt * 4); }
      if (stop && (!e.dj() || !e.live())) { stop(); stop = null; }
      if (e.live()) {
        if (t0 === null) {
          const late = e.c.local ? 0 : Math.max(0, e.sess.now() - e.g.since); t0 = performance.now() - late;
          while (from < N.length && clock() - N[from].t > GOOD) from++;
        }
        t = clock(); e.feel?.clock(C.end-t);
        if ((!watching || watching === e.c.S.only?.[0]) && e.dj() && !stop) { heard = false; stop = jam(C.tune, BARS, () => { heard = true; return clock(); }); }
        if (watching) {
          const d = watching in e.g.v?[e.g.v[watching],0,1]:e.pos[watching]?.d;
          if (d) {
            sc = d[0]; combo = d[1];
            for (let i=3; i<d.length; i++) {
              const note = N[d[i]-1];
              if (!note || note.done) continue;
              note.done = 1;
              if (Math.abs(t-note.t)<.65) { glow[note.l]=1; hitT[note.l]=0; }
            }
          }
          while (from<N.length && t-N[from].t>.3) from++;
        } else {
          while (from < N.length && (N[from].done || t > N[from].t && !touches(N[from].t - t))) { const n = N[from++]; if (!n.done) {
            if (combo > longestMiss && !e.see) {
              longestMiss = combo;
              e.moment?.(`${combo ? "連敲 " + combo + " 下後，" : ""}第 ${from} 個音漏了「${WORD[n.l]}」`);
            }
            n.lost = 1; if (combo > 9) sfx("back"); combo = 0; miss = 1; say("漏了", n.l, "#ff9a86", 24); } }
          if (!fin && t > C.end + .35) { fin = .001; e.lab = `${sc} 分`; sfx("finish"); e.finish(sc); }
          if (fin===.001 || performance.now() - sent > 300) { sent = performance.now(); e.sess.send({ t: "pos", d: [sc, combo, fin ? 1 : 0, ...hits] }); }
        }
      } if (fin) fin += dt;
      const o = fx.off(), pulse = !fx.calm && t > -LEAD ? Math.max(0, 1 - (((t % beat) + beat) % beat) / beat * 1.7) : 0, hot = Math.min(1, combo / 30);
      x.save(); x.translate(o[0], o[1]);
      // 店面
      x.fillStyle = lg(x, 0, 0, 0, G.y0 + 60, "#3a0e0b", "#7e1f14", "#c24a22"); x.fillRect(-20, -20, W + 40, H + 40);
      x.save(); x.globalAlpha = .1 + pulse * .06 + hot * .1; x.translate(G.cx, G.y0 - 20); if (!fx.calm) x.rotate(T * .05);
      x.beginPath();
      for (let i = 0; i < 16; i++) {
        x.rotate(TAU / 16); x.moveTo(0, 0); x.lineTo(1300, -110); x.lineTo(1300, 110);
      }
      x.fillStyle = "#ffdf8a"; x.fill(); x.restore();
      const nl = Math.ceil(W / 74); x.beginPath(); x.moveTo(-10, 6); for (let i = 0; i <= nl; i++) x.quadraticCurveTo((i - .5) * 74, 34, i * 74, 6); line(x, 3, "#200806"); for (let i = 0; i < nl; i++) { const bx = (i + .5) * 74, on = (i + Math.floor(Math.max(0, t) / beat)) % 2 ? .35 : 1; ell(x, bx, 26, 15 + on * 6, 15 + on * 6); x.fillStyle = `rgba(255,214,110,${.16 + on * .22 * (.5 + pulse)})`; x.fill(); ell(x, bx, 26, 7, 8.5); x.fillStyle = on > .5 ? "#fff0b0" : "#c98a3a"; x.fill(); line(x, 2.2); }

      const table = backdrop(W, H);
      x.drawImage(table.el,-20,table.top,W+40,H+20-table.top);
      x.save(); x.clip(table.path);
      if (glow.some(v => v > .01)) lanes(x, H, table);
      if (t < C.end) for (let i = Math.max(0, Math.floor(t / beat)); i <= (t + AHEAD) / beat; i++) { const p = (i * beat - t) / AHEAD; if (p < -.2) continue; const [y, s] = at(p); x.fillStyle = i % 4 ? "rgba(255,226,170,.13)" : "rgba(255,226,170,.38)"; x.fillRect(G.cx - G.w * 1.6 * s, y - 1.6 * s, G.w * 3.2 * s, (i % 4 ? 2.5 : 5) * s); }
      x.restore();
      if (hot > .3) {
        strokeSides(x,table,6,`rgb(255,${Math.round(lerp(190,120,pulse))},50)`);
      }
      if (!watching && e.g.ph !== "count") band(x, W);
      // 要敲的圈
      for (let l = 0; l < 3; l++) { const Xl = X(l, 1), k = G.k * (1 + glow[l] * .12), n = N.find((q, i) => i >= from && q.l === l && !q.done), near = n ? clamp(1 - Math.abs(n.t - t) / .45, 0, 1) : 0; ell(x, Xl, G.y1, 50 * k, 35 * k); x.fillStyle = `rgba(20,6,2,${.5 - glow[l] * .3})`; x.fill(); x.lineJoin = "round"; line(x, 11); ell(x, Xl, G.y1, 50 * k, 35 * k); const ready = n && touches(n.t - t); line(x, ready ? 10 : 6 + near * 2, ready || glow[l] > .3 ? "#fff" : COL[l]); if (near > .05) { ell(x, Xl, G.y1, (50 + (1 - near) * 26) * k, (35 + (1 - near) * 18) * k); x.globalAlpha = ready ? 1 : near * .7; line(x, ready ? 5 : 3, "#fff"); x.globalAlpha = 1; } }
      // 滑過來的東西，遠的先畫
      if (!fin) for (let i = N.length - 1; i >= Math.max(0, from - 4); i--) { const n = N[i], p = (n.t - t) / AHEAD; if (n.done || p > 1 || p < -.3) continue; const [y, s] = at(p), al = clamp((1 - p) * 7, 0, 1) * (n.lost ? .35 : 1), Y = y - (n.lost ? 0 : 3 * s); put(x, chip(n.l), X(n.l, s), Y, 1.17 * s * G.k, 0, al);
      }
      // 三色碗
      for (let l = 0; l < 3; l++) { const h = hitT[l], q = !fx.calm && h < .16 ? Math.sin(h / .16 * Math.PI) : 0, Yb = bowlY(H), k = G.k * (G.flat ? .72 : 1); x.save(); x.translate(X(l, 1) + (!fx.calm && h < .3 ? Math.sin(h * 70) * 3 * (1 - h / .3) : 0), Yb + 30 * k); x.scale(1 + q * .08, 1 - q * .12); put(x, bowlS[l](), 0, -30 * k, k); x.restore(); const sr = l === 0 ? -1 : 1, sw = !fx.calm && h < .2 ? Math.sin(h / .2 * Math.PI) : 0; put(x, stick(), X(l, 1) + sr * (54 - sw * 16) * k, Yb - (66 - sw * 30) * k, k * .86, sr * (.95 - sw * .5) + Math.PI); }
      fx.draw(x); if (miss > 0 && !fx.calm) { x.fillStyle = `rgba(255,40,20,${miss * .12})`; x.fillRect(-20, -20, W + 40, H + 40); } x.restore();
      if (watching) {
        const side = e.c.S.side?.[watching], team = e.c.S.cup?.name[side];
        const y = Math.min(108,G.y0*.54);
        x.fillStyle = team ? ["#195897","#ab291b","#146246"][side] : INK;
        rr(x,W/2-76,y-38,152,53,9); x.fill();
        drawName(x,fitName(team || "敲碗",142,15),W/2,y-24,"#ffe3a0");
        drawName(x,fitName(e.c.raw(watching),142,18),W/2,y-2,"#fff3dc");
        label(x,sc+" 分",W/2,y+37,31,"#ffcf33",{o:INK,lw:4});
        if (combo>1 && G.y0-y>100) label(x,"連敲 "+combo,W/2,y+68,17,"#fff3dc");
        return;
      }
      // 分數
      const hx = G.flat ? W - 92 : W / 2, hy = G.flat ? 64 : 57; label(x, String(sc), hx, hy, 58, "#ffcf33", { o: INK, lw: 11 }, 1 + pop * .12); const sub = Math.max(0,Math.ceil(C.end-t))+" 秒";
      label(x,sub,hx+(G.flat?0:96),hy+(G.flat?41:0),19,"#fff3dc",{f:BODY,o:INK,lw:4});
      if (T<until) label(x,verdict,G.flat?hx:68,G.flat?hy+69:hy,17,"#ffdf86",{f:BODY,o:INK,lw:3});
      if (stop && !heard && !isMuted() && hasMusic()) label(x, "點一下開音樂", W / 2, H * .5, 24, "#fff3dc", { o: INK, lw: 5 });
      if (fin > .4) over(x, e, W, H, fin - .4); if (fin > .7) label(x, `完美 ${per}　敲中 ${good}`, W / 2, H * .42 - 62, 17, "#fff3dc", { w: 900, f: BODY, o: INK, lw: 5 });
    },
  };
}
