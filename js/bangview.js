// 敲碗：食物沿著桌面滑過來，滑到圈圈上就敲。一條路配一個碗
import { TAU, clamp, lerp, sprite, put, shade, rr, ell, lg, rg, txt, label, BODY } from "./fx.js";
import { over } from "./arcade.js";
import { sfx, buzz, jam, isMuted, hasMusic } from "./audio.js";
import { chart, LEAD, BARS, PERFECT, GOOD, mult, recoverBeat } from "../shared/bang.js";

const INK = "#2a1610", COL = ["#38a7ee", "#ffc52e", "#ff6547"], WORD = ["咚", "鏘", "噹"], SND = ["bowl", "mug", "dish"], AHEAD = 1.55;
const line = (x, w = 3, c = INK) => { x.strokeStyle = c; x.lineWidth = w; x.lineJoin = x.lineCap = "round"; x.stroke(); };
const chip = l => sprite("bgchip" + l, 96, 84, x => {
  ell(x, 0, 12, 40, 26); x.fillStyle = "rgba(24,6,2,.45)"; x.fill(); const c = COL[l];
  x.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU, r = 1 + Math.cos(a * 24) * .035; x[i ? "lineTo" : "moveTo"](Math.cos(a) * 41 * r, 5 + Math.sin(a) * 30 * r); } x.fillStyle = shade(c, -.5); x.fill(); line(x, 3);
  x.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU, r = 1 + Math.cos(a * 24) * .035; x[i ? "lineTo" : "moveTo"](Math.cos(a) * 41 * r, -3 + Math.sin(a) * 30 * r); } x.fillStyle = lg(x, -30, -34, 30, 28, shade(c, .5), c, shade(c, -.25)); x.fill(); line(x, 3);
  ell(x, 0, -3, 30, 21); x.fillStyle = "#fff6e0"; x.fill(); line(x, 2.4, shade(c, -.45)); x.save(); x.translate(0, -2); x.scale(1, .82); txt(x, WORD[l], 0, 0, 38, shade(c, -.42)); x.restore();
  x.beginPath(); x.ellipse(0, -3, 36, 26, 0, 3.6, 4.6); line(x, 3, "rgba(255,255,255,.75)");
});
const bowlS = [
  () => sprite("bgbowl", 120, 92, x => { ell(x, 0, 34, 46, 9); x.fillStyle = "rgba(24,6,2,.4)"; x.fill(); rr(x, -19, 25, 38, 11, 4); x.fillStyle = "#d9e4f0"; x.fill(); line(x, 3); x.beginPath(); x.moveTo(-52, -14); x.quadraticCurveTo(-46, 30, 0, 31); x.quadraticCurveTo(46, 30, 52, -14); x.closePath(); x.fillStyle = lg(x, -52, 0, 52, 0, "#c4d3e6", "#ffffff", "#f2f7fc", "#a9bdd6"); x.fill(); line(x, 3.4); x.save(); x.clip(); x.strokeStyle = "#2a6cc0"; x.lineWidth = 4; x.beginPath(); x.moveTo(-60, 1); x.quadraticCurveTo(0, 17, 60, 1); x.stroke(); x.lineWidth = 2.6; for (let i = -3; i <= 3; i++) { x.beginPath(); x.arc(i * 14, 15 - Math.abs(i) * 1.8, 5, .4, 5.6); x.stroke(); } x.restore(); ell(x, 0, -14, 52, 14); x.fillStyle = "#eef4fa"; x.fill(); line(x, 3.4); ell(x, 0, -11, 42, 9); x.fillStyle = "#fffdf4"; x.fill(); for (let i = 0; i < 16; i++) { ell(x, Math.sin(i * 2.4) * 34 * Math.sqrt(i / 16), -14 + Math.cos(i * 2.4) * 8 * Math.sqrt(i / 16), 4.6, 2.6, i); x.fillStyle = "#ffffff"; x.fill(); line(x, .8, "#d8cdb6"); } }),
  () => sprite("bgmug", 120, 112, x => { ell(x, -4, 46, 38, 8); x.fillStyle = "rgba(24,6,2,.4)"; x.fill(); x.beginPath(); x.ellipse(35, 8, 17, 21, 0, -1.5, 1.6); line(x, 14); x.beginPath(); x.ellipse(35, 8, 17, 21, 0, -1.5, 1.6); line(x, 8, "#dff0f4"); rr(x, -36, -30, 66, 75, 9); x.fillStyle = lg(x, -36, 0, 30, 0, "#c77a0a", "#ffcf3f", "#ffb71c", "#b46a06"); x.fill(); line(x, 3.4); for (const X of [-22, -4, 14]) { rr(x, X - 5, -18, 9, 54, 4.5); x.fillStyle = "rgba(255,255,255,.3)"; x.fill(); } for (const [a, b, r] of [[-32, -32, 13], [-14, -40, 16], [8, -38, 16], [25, -31, 12], [-3, -28, 14]]) { ell(x, a, b, r, r * .8); x.fillStyle = "#fffdf5"; x.fill(); line(x, 3); } rr(x, -34, -38, 62, 14, 7); x.fillStyle = "#fffdf5"; x.fill(); }),
  () => sprite("bgdish", 128, 84, x => { ell(x, 0, 24, 54, 11); x.fillStyle = "rgba(24,6,2,.4)"; x.fill(); ell(x, 0, 12, 58, 20); x.fillStyle = "#b52a1c"; x.fill(); line(x, 3.4); ell(x, 0, 6, 58, 20); x.fillStyle = lg(x, -50, 0, 50, 0, "#ffd9cc", "#fff8f0", "#ffd2c2"); x.fill(); line(x, 3.4); ell(x, 0, 6, 45, 14); line(x, 3, "#e0452f"); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = Math.sqrt(i / 9); x.save(); x.translate(Math.cos(a) * 30 * r, 1 + Math.sin(a) * 8 * r - 4 * (1 - r)); x.rotate(i); ell(x, -4.5, 0, 6.5, 5); x.fillStyle = "#dca259"; x.fill(); line(x, 1.8, "#7d4a17"); ell(x, 4.5, 0, 6.5, 5); x.fillStyle = "#eab870"; x.fill(); line(x, 1.8, "#7d4a17"); x.restore(); } }),
];
const stick = () => sprite("bgstick", 24, 170, x => { x.beginPath(); x.moveTo(-6, -82); x.lineTo(6, -82); x.lineTo(3.4, 82); x.lineTo(-3.4, 82); x.closePath(); x.fillStyle = lg(x, -6, 0, 6, 0, "#a5260f", "#ef5a35", "#9c1f0c"); x.fill(); line(x, 2.6); x.fillStyle = "#ffcf5a"; x.fillRect(-5.4, -58, 10.8, 5); x.fillRect(-5.2, -48, 10.4, 3); });

export function bang(e) {
  const fx = e.fx, C = chart(e.seed), N = C.notes.map(n => ({ ...n })), beat = 60 / C.tune.b; let t0 = null, t = -LEAD, sc = 0, combo = 0, most = 0, good = 0, per = 0, rolls = 0, fin = 0, sent = 0, stop = null, T = 0, pop = 0, miss = 0, from = 0, G = null, show = 0, up = 0; const hitT = [9, 9, 9], glow = [0, 0, 0], times = [];
  // 同一支手機重開這局才接回分數
  const key = () => [e.sess.code, e.me, e.seed, e.g.since].join();
  const save = () => { if (!e.c.local && !e.see) try { sessionStorage.setItem("ht.bang", JSON.stringify([key(), sc, most, per, good, rolls])); } catch {} };
  // 快結算時外框會在第一幀之前收分
  if (!e.c.local && !e.see && e.g.ph === "play") try {
    const a = JSON.parse(sessionStorage.getItem("ht.bang"));
    if (a?.[0] === key() && a.length === 6 && a.slice(1).every(n => Number.isSafeInteger(n) && n >= 0)) [, sc, most, per, good, rolls] = a;
  } catch {}
  let heard = false, broken = 0, longestMiss = -1;
  const clock = () => (performance.now() - t0) / 1000 - LEAD;
  // 畫面怎麼擺：直的橫的都是同一條桌子，遠的窄近的寬
  const lay = (W, H) => { const flat = W > H, y1 = H * (flat ? .8 : .76), y0 = H * (flat ? .4 : .41), w = Math.min(W * .305, flat ? H * .4 : 190); return { flat, y0, y1, w, cx: W / 2, k: w / 122 }; };
  const at = p => { const s = 1 / (1 + Math.max(-.32, p) * 2.35), far = 1 / 3.35; return [lerp(G.y0, G.y1, (s - far) / (1 - far)), s]; };
  const X = (l, s) => G.cx + (l - 1) * G.w * s;
  const say = (s, l, c, z) => fx.pop(s, X(l, 1), G.y1 - 66 * G.k, c, z);
  const bowlY = H => Math.min(H - (G.flat ? 26 : 62), G.y1 + (G.flat ? 62 : 92) * G.k);
  const tap = l => {
    if (!e.live() || fin || !G) return; hitT[l] = 0; const now = clock(); sfx(SND[l]);
    if (now >= C.roll - .1) { if (now > C.end) return; while (times.length && now - times[0] > 1) times.shift(); if (times.length >= 16) return; times.push(now); rolls++; sc++; save(); pop = 1; glow[l] = 1; fx.burst(X(l, 1), G.y1, 5, { c: ["#fff", COL[l]], v: 300, l: .4, s: 7, up: 130, g: 500 }); if (rolls % 5 === 0) { fx.shake(5); buzz(12); } return; }
    let n = null, d = 9; for (let i = from; i < N.length; i++) { const q = N[i]; if (q.t - now > .3) break; if (q.l === l && !q.done && Math.abs(q.t - now) < d) { n = q; d = Math.abs(q.t - now); } }
    if (!n || d > GOOD) { if (d < .3) { say(n.t > now ? "太早" : "太晚", l, "#ffb9a6", 24); broken = combo; combo = 0; } return; }
    if (n.first != null) e.link?.send(n.first, { sprite: bowlS[l]() });
    if (n.last != null && e.link) {
      const first = N.find(m => m.first === n.last);
      e.link.match(n.last, () => ({ x: X(l,1), y: bowlY(e.H), bowl: bowlS[first?.l ?? 0]() }));
    }
    n.done = 1; const p = d <= PERFECT, saved = p && broken > 0; combo = recoverBeat(combo, broken, p); broken = 0; most = Math.max(most, combo); const m = mult(combo); sc += (p ? 3 : 1) * m; p ? per++ : good++; save(); pop = 1; glow[l] = 1; buzz(p ? 14 : 7);
    say(saved ? "接回來了" : p ? "完美" : "不錯", l, p ? "#ffe07a" : "#ffffff", p ? 34 : 26); fx.ring(X(l, 1), G.y1, (p ? 74 : 52) * G.k, p ? "#fff2b8" : COL[l], .34, p ? 10 : 6); fx.burst(X(l, 1), G.y1, p ? 14 : 7, { c: p ? ["#fff", "#ffe07a", COL[l]] : ["#fff", COL[l]], v: p ? 320 : 200, l: .45, s: p ? 8 : 6, up: 90, g: 500 });
    if (combo % 10 === 0) { up = 1; fx.shake(7); sfx("perfect", combo / 5); }
  };
  e.on("pointerdown", v => { v.preventDefault(); if (!G) return; const b = e.el.getBoundingClientRect(), x = v.clientX - b.left; tap(x < G.cx - G.w / 2 ? 0 : x > G.cx + G.w / 2 ? 2 : 1); });
  const KEY = { ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2, KeyA: 0, KeyS: 1, KeyD: 2, KeyJ: 0, KeyK: 1, KeyL: 2 }, kd = v => { if (!v.repeat && v.code in KEY) tap(KEY[v.code]); }; addEventListener("keydown", kd);
  // 桌面隨尺寸重畫，節拍線和發亮的軌道另畫。
  let saved;
  function strokeSides(x, {a,b,c,d}, width, color) {
    x.beginPath(); x.moveTo(...a); x.lineTo(...d); x.moveTo(...b); x.lineTo(...c);
    line(x,width,color);
  }
  function lanes(x,H,{sb,yb},roll,pulse,base = false) {
    const f = 1 / 3.35;
    for (let l = 0; l < 3; l++) {
      x.beginPath(); x.moveTo(X(l - .47, f), G.y0); x.lineTo(X(l + .47, f), G.y0); x.lineTo(X(l + .47, sb), yb); x.lineTo(X(l - .47, sb), yb);
      x.fillStyle = lg(x, 0, G.y0, 0, H, "rgba(0,0,0,0)", COL[l]);
      x.globalAlpha = base ? .13 : glow[l] * .3 + (roll ? .16 + pulse * .1 : 0);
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
    x.fill(path); x.save(); x.clip(path); lanes(x,H,saved,false,0,true);
    for (const m of [-.5, .5]) { x.beginPath(); x.moveTo(X(1 + m, 1 / 3.35), G.y0); x.lineTo(X(1 + m, sb), yb); line(x, 2.5, "rgba(255,220,160,.22)"); } x.restore();
    strokeSides(x,saved,11,INK); strokeSides(x,saved,6,"#e0a03a");
    x.beginPath(); x.moveTo(a[0] - 4, a[1]); x.lineTo(b[0] + 4, b[1]); line(x, 9); x.beginPath(); x.moveTo(a[0] - 4, a[1]); x.lineTo(b[0] + 4, b[1]); line(x, 5, "#e0a03a");
    return saved;
  }
  // 大桌依座次排兩列，分數變動時頭像不換位。
  const band = (x, W) => {
    const ids = e.g.ids || [], row = e.c.S.players.filter(p => p.on && ids.includes(p.id));
    const space = W - (G.flat ? Math.min(240, W * .43) : 10), mid = G.flat ? (W - 116) / 2 : G.cx;
    const rows = row.length * 59 > space ? 2 : 1, cols = Math.ceil(row.length / rows);
    const gap = Math.min(104, space / cols), pitch = (G.y0 - (G.flat ? 6 : 109)) / rows;
    const hop = fx.calm || fin ? 0 : Math.abs(Math.sin(Math.max(0, t) / beat * Math.PI));
    const flat = row.length > 6 || document.documentElement.classList.contains("no3d");
    const width = Math.min(86, gap - 3);
    row.forEach((p, i) => {
      const mine = p.id === e.me, d = mine ? [sc, combo] : e.pos[p.id]?.d;
      const count = i < cols ? cols : row.length - cols;
      const a = mid + (i % cols - (count - 1) / 2) * gap;
      const b = G.y0 - 16 - (rows === 2 && i < cols ? pitch : 0);
      const size = clamp(pitch - 28, 0, gap * .89), j = Math.min(size * .1, d?.[1] > 9 ? 7 : 4) * hop;
      const actor = !flat && e.who(p.id, "bust");
      x.save(); x.translate(a, b - 11 - j);
      if (actor) actor.draw(x, 0, 0, size * 1.12, { a: Math.PI / 2 });
      else {
        const face = e.face(p.id);
        if (face) x.drawImage(face, -size / 2, -size, size, size);
      }
      x.restore();
      rr(x, a - width / 2, b - 10, width, 21, 6); x.fillStyle = mine ? "#ffcf33" : "#2a120b"; x.fill();
      const name = mine ? "你" : [...p.name].slice(0, width < 73 ? 2 : 3).join("");
      x.font = "900 12px " + BODY; x.textBaseline = "middle"; x.textAlign = "left";
      x.fillStyle = mine ? INK : "#fff3dc";
      x.fillText(name, a - width / 2 + 4, b + 1, width - (d ? 32 : 8));
      if (d) {
        x.fillStyle = mine ? INK : "#ffcf33"; x.textAlign = "right";
        x.fillText(String(d[0]), a + width / 2 - 4, b + 1, 23);
      }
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
        if (e.dj() && !stop) { heard = false; stop = jam(C.tune, BARS + 1, () => { heard = true; return clock(); }); }
        while (from < N.length && (N[from].done || t - N[from].t > GOOD)) { const n = N[from++]; if (!n.done) {
          if (combo > longestMiss && !e.see) {
            longestMiss = combo;
            e.moment?.(`${combo ? "連敲 " + combo + " 下後，" : ""}第 ${from} 個音漏了「${WORD[n.l]}」`);
          }
          n.lost = 1; if (combo > 9) sfx("back"); broken = combo; combo = 0; miss = 1; say(broken ? "敲準救回" : "漏了", n.l, "#ff9a86", 24); } }
        if (!fin && t > C.end + .35) { fin = .001; e.lab = `${sc} 分`; sfx("finish"); e.finish(sc); }
        if (performance.now() - sent > 300) { sent = performance.now(); e.sess.send({ t: "pos", link: e.link?.packet, d: [sc, combo, fin ? 1 : 0] }); }
      } if (fin) fin += dt;
      const o = fx.off(), pulse = !fx.calm && t > -LEAD ? Math.max(0, 1 - (((t % beat) + beat) % beat) / beat * 1.7) : 0, hot = Math.min(1, combo / 30), roll = t >= C.roll - .1 && t <= C.end;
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
      if (roll || glow.some(v => v > .01)) lanes(x, H, table, roll, pulse);
      if (t < C.end) for (let i = Math.max(0, Math.floor(t / beat)); i <= (t + AHEAD) / beat; i++) { const p = (i * beat - t) / AHEAD; if (p < -.2) continue; const [y, s] = at(p); x.fillStyle = i % 4 ? "rgba(255,226,170,.13)" : "rgba(255,226,170,.38)"; x.fillRect(G.cx - G.w * 1.6 * s, y - 1.6 * s, G.w * 3.2 * s, (i % 4 ? 2.5 : 5) * s); }
      x.restore();
      if (hot > .3) {
        strokeSides(x,table,6,`rgb(255,${Math.round(lerp(190,120,pulse))},50)`);
      }
      band(x, W);
      // 要敲的圈
      for (let l = 0; l < 3; l++) { const Xl = X(l, 1), k = G.k * (1 + glow[l] * .12), n = N.find((q, i) => i >= from && q.l === l && !q.done), near = n && !roll ? clamp(1 - Math.abs(n.t - t) / .45, 0, 1) : roll ? pulse : 0; ell(x, Xl, G.y1, 50 * k, 35 * k); x.fillStyle = `rgba(20,6,2,${.5 - glow[l] * .3})`; x.fill(); x.lineJoin = "round"; line(x, 11); ell(x, Xl, G.y1, 50 * k, 35 * k); const ready = n && !roll && Math.abs(n.t - t) <= GOOD; line(x, ready ? 10 : 6 + near * 2, ready || glow[l] > .3 ? "#fff" : COL[l]); if (near > .05) { ell(x, Xl, G.y1, (50 + (1 - near) * 26) * k, (35 + (1 - near) * 18) * k); x.globalAlpha = ready ? 1 : near * .7; line(x, ready ? 5 : 3, "#fff"); x.globalAlpha = 1; } }
      // 滑過來的東西，遠的先畫
      if (!fin) for (let i = N.length - 1; i >= Math.max(0, from - 4); i--) { const n = N[i], p = (n.t - t) / AHEAD; if (n.done || p > 1 || p < -.3) continue; const [y, s] = at(p), al = clamp((1 - p) * 7, 0, 1) * (n.lost ? .35 : 1), Y = y - (n.lost ? 0 : 3 * s); if (n.two) { const m = N[i - 1]; if (!m.done) { x.globalAlpha = al; x.beginPath(); x.moveTo(X(m.l, s), Y); x.lineTo(X(n.l, s), Y); line(x, 15 * s * G.k); x.beginPath(); x.moveTo(X(m.l, s), Y); x.lineTo(X(n.l, s), Y); line(x, 8 * s * G.k, "#fff3c8"); x.globalAlpha = 1; } } put(x, chip(n.l), X(n.l, s), Y, 1.17 * s * G.k, 0, al);
        if (e.link && !n.lost && (n.first != null || n.last != null) && p < .8) {
          label(x, n.first != null ? "傳" : "接", X(n.l, s) + 31 * s * G.k, Y, 15, n.first != null ? "#fff3dc" : "#ffcf33", { f: BODY, w: 900, o: INK, lw: 3 });
        }
      }
      // 碗、酒杯、盤子和筷子
      for (let l = 0; l < 3; l++) { const h = hitT[l], q = h < .16 ? Math.sin(h / .16 * Math.PI) : 0, Yb = bowlY(H), k = G.k * (G.flat ? .72 : 1); x.save(); x.translate(X(l, 1) + (h < .3 ? Math.sin(h * 70) * 3 * (1 - h / .3) : 0), Yb + 30 * k); x.scale(1 + q * .08, 1 - q * .12); put(x, bowlS[l](), 0, -30 * k, k); x.restore(); const sr = l === 0 ? -1 : 1, sw = h < .2 ? Math.sin(h / .2 * Math.PI) : 0; put(x, stick(), X(l, 1) + sr * (54 - sw * 16) * k, Yb - (66 - sw * 30) * k, k * .86, sr * (.95 - sw * .5) + Math.PI); }
      fx.draw(x); if (miss > 0 && !fx.calm) { x.fillStyle = `rgba(255,40,20,${miss * .12})`; x.fillRect(-20, -20, W + 40, H + 40); } x.restore();
      // 分數
      const hx = G.flat ? W - 92 : W / 2, hy = G.flat ? 64 : 57; label(x, String(Math.round(show)), hx, hy, 58, "#ffcf33", { o: INK, lw: 11 }, 1 + pop * .12); const m = mult(combo), sub = t < 0 ? C.tune.n : roll ? "狂敲加分" : combo > 1 ? `連敲 ${combo}${m > 1 ? `　${m} 倍` : ""}` : `剩 ${Math.max(0, Math.ceil(C.end - t))} 秒`; label(x, sub, hx, hy + (G.flat ? 41 : 35), m > 1 && t > 0 && !G.flat ? 20 : 17, m > 1 && t > 0 ? "#ffe07a" : "#fff3dc", { w: 900, f: BODY, o: INK, lw: 5 }, fx.calm || G.flat ? 1 : 1 + up * .1);
      if (!fin && !e.see && !e.c.local && e.g.ids?.length >= 7) {
        let high = sc, leader = "你", tied = false;
        for (const p of e.c.S.players) {
          const v = e.pos[p.id]?.d[0];
          if (!p.on || p.id === e.me || v == null) continue;
          if (v > high) { high = v; leader = [...p.name].slice(0,3).join(""); tied = false; }
          else if (v === high) tied = true;
        }
        if (high) label(x,leader+(tied?" 並列 ":" 領先 ")+high+" 分",G.flat ? W-92 : G.cx,G.flat ? H-64 : H-15,16,"#ffcf33",{f:BODY,w:900,o:INK,lw:4});
      }
      if (stop && !heard && !isMuted() && hasMusic()) label(x, "點一下開音樂", W / 2, H * .5, 24, "#fff3dc", { o: INK, lw: 5 });
      if (roll) { label(x, "狂敲！", G.cx, (G.y0 + G.y1) / 2 - 16, 82, "#ffcf33", { o: INK, lw: 15 }, 1 + pulse * .14); label(x, `${rolls} 下`, G.cx, (G.y0 + G.y1) / 2 + 48, 34, "#fff", { o: INK, lw: 8 }); }
      if (fin > .4) over(x, e, W, H, fin - .4); if (fin > .7) label(x, `完美 ${per}　不錯 ${good}　最長連敲 ${most}`, W / 2, H * .42 - 62, 17, "#fff3dc", { w: 900, f: BODY, o: INK, lw: 5 });
    },
  };
}
