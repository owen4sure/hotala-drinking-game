// 端酒不灑、老闆點菜。規則和電腦玩家共用 shared/mini.js。
import { newTray, trayTick, trayScore, knock, newOrder, pickDish, orderStep, DISH, ORDER_LIMIT, TRAY_LIMIT } from "../shared/mini.js";
import { GAMES } from "../shared/games.js";
import { TAU, clamp, lerp, rng, sprite, put, rr, ell, lg, rg, txt, label, BODY, bottleS } from "./fx.js";
import { buzz, sfx } from "./audio.js";

const INK = "#2a1610", RED = "#d5261c", GOLD = "#ffcf33", PAPER = "#fff3dc", WHITE = "#fffdf4";
const outline = { o: INK }, body = { w: 900, f: BODY }, hintStyle = { ...body, o: INK };
function stroke(x, w, c = INK) { x.lineJoin = x.lineCap = "round"; x.lineWidth = w; x.strokeStyle = c; x.stroke(); }
function fill(x, c, w, edge) { x.fillStyle = c; x.fill(); if (w) stroke(x, w, edge); }
function oval(x, X, Y, a, b, c, w, edge, r) { ell(x, X, Y, a, b, r); fill(x, c, w, edge); }
function box(x, X, Y, a, b, r, c, w, edge) { rr(x, X - a / 2, Y - b / 2, a, b, r); fill(x, c, w, edge); }
function line(x, a, b, c, d, w, col) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); stroke(x, w, col); }

const wood = () => sprite("miniWood", 360, 184, x => {
  const r = rng(47);
  for (let j = 0; j < 4; j++) {
    const y = j * 46 - 92;
    x.fillStyle = lg(x, 0, y, 0, y + 46, "#8b4126", "#692914", "#4b1a0e", INK); x.fillRect(-180, y, 360, 46);
    for (let i = 0; i < 24; i++) {
      const a = r() * 400 - 240, b = y + 3 + r() * 38;
      x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + 30, b + r() * 8 - 4, a + 40 + r() * 90, b);
      stroke(x, r() * 1.8 + .6, i % 2 ? "#300b0650" : "#ffc08025");
    }
  }
}, 2);
function counter(x, W, H) {
  const tile = wood();
  for (let y = 0; y < H; y += tile.H) for (let a = 0; a < W; a += tile.W) put(x, tile, a + 180, y + 92);
  x.fillStyle = "#260a0544"; x.fillRect(0, 0, W, H);
}
function sign(x, X, Y, w, h, color = RED) {
  box(x, X, Y + 4, w, h, 12, "#62160e", 3);
  box(x, X, Y, w, h, 12, color, 3);
  rr(x, X - w / 2 + 5, Y - h / 2 + 5, w - 10, h - 10, 8); stroke(x, 1.5, "#ffc562");
}

// 活著時在桌邊留一排成績，結束才展開排行榜。只用收到的實際分數。
function scores(e, game) {
  let wait = 0, dead = 0, rows = [], final;
  function board(x, X, Y, width, cols, count) {
    const cw = Math.min(204, width / cols), size = cw < 160 ? 13 : 15;
    for (let i = 0; i < Math.min(count, rows.length); i++) {
      const p = rows[i], d = e.pos[p.id].d, cx = X + (i % cols - (Math.min(rows.length, cols) - 1) / 2) * cw, cy = Y + Math.floor(i / cols) * 31;
      box(x, cx, cy, cw - 6, 26, 10, "#200b06df");
      x.fillStyle = e.g.A ? e.g.B.includes(p.id) ? "#ffac90" : "#a9daff" : PAPER;
      x.font = "700 " + size + "px " + BODY; x.textAlign = "left"; x.textBaseline = "middle";
      x.fillText(p.name, cx - cw / 2 + 11, cy, cw - 95);
      x.textAlign = "right"; x.fillStyle = d[2] ? PAPER : GOLD; x.fillText(game.fmt(d[0]), cx + cw / 2 - 11, cy, 72);
    }
  }
  return (x, dt, W, H, n, done, reason, side = 0, rimY = 0) => {
    if (!e.live()) return;
    // 切到背景再回來時，也要在房間收分前送出手上的成績。
    if (!done && e.sess.now() >= (e.g.due || e.g.since + game.limit) - 1300) { done = true; reason = "時間到"; }
    wait -= dt;
    if (wait <= 0 || done && !dead) {
      wait = .25;
      if (!e.c.local) e.sess.send({ t: "pos", link: e.link?.packet, d: e.g.race ? [n, +!!e.held, +done, e.centerTime || 0] : [n, +!!e.held, +done] });
      rows = e.c.S.players.filter(p => p.on && p.id !== e.me && e.pos[p.id] && e.g.ids.includes(p.id))
        .sort((a, b) => e.pos[b.id].d[0] - e.pos[a.id].d[0]);
    }
    if (!done) {
      if (e.g.pot) {
        label(x, e.medal(), side ? side/2 : W/2, rimY || H*.55, 16, GOLD, hintStyle);
      } else if (e.cheer?.until > performance.now()) {
        label(x, e.cheer.name + "守住金圈", side ? side/2 : W/2, rimY || H*.55, 16, GOLD, hintStyle);
      } else if (rimY && rows.length) {
        const p = rows[0];
        const gap = n - e.pos[p.id].d[0];
        label(x,[...p.name].slice(0,3).join("") + " " + game.fmt(e.pos[p.id].d[0]) + (gap ? (gap > 0 ? "　領先 " : "　差 ") + Math.abs(gap) : "　平手"),W/2,rimY,16,GOLD,hintStyle);
      } else if (side) board(x, side / 2, H * .52, side, 1, game === GAMES.tray ? 3 : 4);
      else board(x, W / 2, H - 29, W - 8, W >= 610 ? 3 : 2, W >= 610 ? 3 : 2);
      return;
    }
    if (!dead) { e.finish(n); final = game.fmt(n); }
    dead += dt;
    const z = Math.min(1, dead * 5);
    x.fillStyle = "rgba(22,8,4," + .8 * z + ")"; x.fillRect(0, 0, W, H);
    label(x, reason, W / 2, H * .26, 30, PAPER, outline);
    label(x, final, W / 2, H * .41, Math.min(80, W / 6), GOLD, outline, 1 + (1 - z) * .3);
    if (!e.c.local && !e.zap()) {
      txt(x, "等其他人玩完", W / 2, H * .41 + 58, 18, PAPER, body);
      board(x, W / 2, H * .41 + 98, W - 12, W >= 610 ? 3 : 2, H < 500 ? 9 : 12);
    }
  };
}

// iOS 必須在使用者按下按鈕的當下呼叫，不能等下一格。
let permission, request;
export const needsTilt = () => !!window.DeviceOrientationEvent?.requestPermission && !permission;
export function askTilt() {
  if (!needsTilt()) return permission !== "denied";
  if (!request) {
    try {
      request = window.DeviceOrientationEvent.requestPermission().then(v => (permission = v) === "granted")
        .catch(() => { permission = "denied"; return false; });
    } catch { permission = "denied"; return false; }
  }
  return request;
}
function controls(e) {
  const keys = {}, fine = matchMedia("(pointer:fine)").matches;
  let zero, angle, last = -1, touched = false, id, startX, startY, dragX = 0, dragY = 0, tx = 0, ty = 0;
  const sense = v => {
    if (!Number.isFinite(v.beta) || !Number.isFinite(v.gamma)) return;
    const a = window.screen.orientation?.angle ?? window.orientation ?? 0;
    if (!e.live() || !zero || angle !== a) {
      angle = a; zero = { x: v.gamma, y: v.beta };
    }
    const rad = angle * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad);
    const dx = v.gamma - zero.x, dy = (v.beta - zero.y + 540) % 360 - 180;
    tx = (dx * c + dy * s) / 15; ty = (dy * c - dx * s) / 15;
    last = performance.now();
  };
  const key = v => { if (v.code.startsWith("Arrow")) { v.preventDefault(); keys[v.code] = +(v.type === "keydown"); } };
  const reset = () => { id = null; dragX = dragY = 0; for (const k in keys) keys[k] = 0; };
  const firstTap = () => { if (!touched) { touched = true; askTilt(); } };
  e.on("click", firstTap);
  e.on("pointerdown", v => {
    if (v.pointerType !== "touch") firstTap();
    if (id != null) return;
    id = v.pointerId; startX = v.clientX; startY = v.clientY;
    e.el.setPointerCapture?.(id);
  });
  e.on("pointermove", v => {
    if (id !== v.pointerId) return;
    dragX = (v.clientX - startX) / 58; dragY = (v.clientY - startY) / 58;
  });
  const up = v => { if (id === v.pointerId) { id = null; dragX = dragY = 0; } };
  e.on("pointerup", v => { firstTap(); up(v); }); e.on("pointercancel", up); e.on("lostpointercapture", up);
  addEventListener("deviceorientation", sense); addEventListener("keydown", key); addEventListener("keyup", key); addEventListener("blur", reset);
  return {
    x: 0, y: 0,
    read(t) {
      const signal = last >= 0 && performance.now() - last < 700 && permission !== "denied";
      const dx = (keys.ArrowRight || 0) - (keys.ArrowLeft || 0), dy = (keys.ArrowDown || 0) - (keys.ArrowUp || 0);
      const tilt = signal && !dx && !dy && !dragX && !dragY;
      this.x = tilt ? tx : dragX + dx; this.y = tilt ? ty : dragY + dy;
      return tilt ? "輕輕傾斜手機" : fine ? "滑鼠拖曳或按方向鍵" :
        t < .7 && permission !== "denied" && !touched ? needsTilt() ? "點一下開感應" : "拿穩手機" : "手指拖曳調整方向";
    },
    end() { removeEventListener("deviceorientation", sense); removeEventListener("keydown", key); removeEventListener("keyup", key); removeEventListener("blur", reset); },
  };
}

// 圓托盤，黃銅包邊、拼木、烙印和防滑刻紋
const platter = () => sprite("miniTray", 420, 420, x => {
  const r = rng(128);
  oval(x, 0, 17, 193, 191, "#18070088");
  oval(x, 0, 9, 190, 190, lg(x, -190, 0, 190, 0, "#58240e", "#bc5824", "#712707"), 5);
  oval(x, 0, 0, 190, 190, lg(x, -120, -160, 130, 168, "#ffe89e", "#ba6323", "#ffe086", "#be5318"), 4);
  oval(x, 0, 0, 181, 181, "#8c3614", 2, "#fff1a8");
  oval(x, 0, 0, 168, 168, "#df8d46", 5, "#5c210b");
  x.save(); x.clip(); x.rotate(-.26);
  for (let j = -4; j <= 4; j++) {
    const y = j * 42 - 21;
    x.fillStyle = j % 2 ? "#e69c51" : "#edae63"; x.fillRect(-180, y, 360, 42);
    line(x, -180, y, 180, y, 1.7, "#b76531");
    line(x, -180, y + 2, 180, y + 2, 1, "#ffda8d");
    for (let i = 0; i < 21; i++) {
      const a = r() * 390 - 245, b = y + 4 + r() * 33;
      x.beginPath(); x.moveTo(a, b);
      x.bezierCurveTo(a + 36, b - 8 * r(), a + 68, b + r() * 8, a + 114, b);
      stroke(x, r() * 1.8 + .5, i % 2 ? "#99410d44" : "#fff2a848");
    }
    if (!(j % 3)) for (let i = 1; i < 5; i++) { ell(x, j ? j * 17 : -99, y + 18, i * 6, i * 1.6); stroke(x, 1.5, "#9c43133f"); }
  }
  x.restore();
  oval(x, 0, 0, 166, 166, rg(x, 0, 1, 94, 167, "#ffdd8100", "#88370019", "#6e240655"));
  for (let i = 0; i < 60; i++) {
    x.rotate(TAU / 60);
    if (i % 5) line(x, -3, -175, 3, -175, 2, "#ffcd6f");
    else oval(x, 0, -175, 4.2, 4.2, "#ffe298", 1.6, INK);
  }
  ell(x, 0, 0, 143, 143); x.setLineDash([7, 7]); stroke(x, 2, "#8e2f16a0"); x.setLineDash([]);
  ell(x, 0, 0, 54, 54); stroke(x, 4, "#87300d86");
  ell(x, 0, 0, 47, 47); stroke(x, 1.6, "#87300d86");
  txt(x, "乾", 0, 2, 72, "#87300d86");
}, 2.5);

const mug = () => sprite("miniMug", 104, 110, x => {
  x.beginPath(); x.arc(22, -3, 18, -1.5, 1.5); stroke(x, 16); stroke(x, 10, "#ffe39b"); stroke(x, 4, WHITE);
  x.beginPath(); x.moveTo(-34, -14); x.lineTo(-30, 22); x.bezierCurveTo(-28, 49, 28, 49, 30, 22); x.lineTo(34, -14);
  fill(x, lg(x, -32, 0, 32, 0, "#c46007", "#ffdb3b", "#ffb20e", "#d56002", "#fff190"), 4);
  x.beginPath(); x.ellipse(0, 20, 28, 17, 0, 0, Math.PI); stroke(x, 5, "#fff6c7");
  for (const a of [-23, -14, 4, 20]) line(x, a, 2, a * .92, 25 - Math.abs(a) / 4, 4, "#fffde285");
  for (let i = 0; i < 8; i++) oval(x, Math.sin(i * 11) * 20, 13 + i * 2, 1.2, 1.5, WHITE);
  oval(x, 0, -14, 34.5, 26, "#fff7d4", 4);
  oval(x, 0, -14, 30, 22, "#d96c08", 2, "#b75506");
});
const suds = () => sprite("miniSuds", 76, 60, x => {
  oval(x, 0, 0, 30, 21, "#fff1cd");
  const r = rng(19);
  for (let i = 0; i < 26; i++) {
    const a = i * TAU / 26, b = 3 + r() * 4;
    oval(x, Math.cos(a) * 26, Math.sin(a) * 17, b, b, WHITE);
  }
  oval(x, 3, 1, 16, 10, rg(x, -1, -3, 2, 16, "#ffe772", "#ffad0b"));
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24, b = 1 + r() * 3.6, dx = Math.cos(a) * 16, dy = Math.sin(a) * 11;
    oval(x, dx, dy, b, b, WHITE, .8, "#edbc6c");
  }
  oval(x, -16, 16, 5, 9, WHITE);
  oval(x, -8, 0, 2.2, 2, WHITE); oval(x, -2, -3, 1.6, 1.5, WHITE);
});
const arrow = () => sprite("miniArrow", 86, 70, x => {
  x.beginPath(); x.moveTo(-35, -10); x.lineTo(1, -10); x.lineTo(1, -28); x.lineTo(36, 0); x.lineTo(1, 28); x.lineTo(1, 10); x.lineTo(-35, 10); x.closePath();
  fill(x, RED, 10); stroke(x, 4, WHITE);
});

export function tray(e) {
  const w = newTray(e.g.seed), hand = controls(e), fx = e.fx, hud = scores(e, GAMES.tray);
  let acc = 0, t = 0, hit = 0, sent = 0, pop = 0, say = "", sayT = 0; const slosh = [];
  return { end: hand.end, zap() { if (!w.done) knock(w); }, step(x, dt, W, H) {
    const wide = W >= H * 1.35, k = Math.min(W / (wide ? 760 : 420), H / (wide ? 404 : 690), 1.85);
    const cx = W / 2, cy = H * (wide ? .5 : H < W * 1.6 ? .46 : .49), side = cx - 202 * k;
    const hint = hand.read(w.tick / 100 + (e.raw ?? dt));
    t += dt; hit = Math.max(0, hit - dt); pop = Math.max(0, pop - dt); sayT = Math.max(0, sayT - dt);
    if (e.live() && !w.done) {
      acc += e.raw ?? dt;
      w.finale = e.g.finale; w.race = e.g.race;
      // 撞擊時畫面停一拍，累積的時間在恢復時補算。
      if (fx.stop > 0) return;
      while (acc + 1e-10 >= .01 && !w.done) {
        acc -= .01;
        const until = w.next - w.tick, lost = w.lost, n = w.c.length;
        if (until === 1 && e.link?.use({ dx: w.dx, dy: w.dy, r: 166*k })) w.push *= .5;
        trayTick(w, hand.x, hand.y);
        if (w.inRing) e.centerTime = (e.centerTime || 0) + 1;
        if (w.gold) e.held = true;
        if (e.link && w.tick % 400 === 200 && w.c.some(c => c.on && c.x * c.x + c.y * c.y <= .09)) e.link.send(Math.floor(w.tick / 400), { sprite: mug() });
        if (until === 61) { sfx("count"); buzz(16); }
        if (until === 1) { hit = .32; fx.stop = .045; fx.shake(9); sfx("cup"); buzz(34); }
        else if (w.hit > .28 && t - sent > .09) { sent = t; sfx("clink", Math.min(1, w.hit)); buzz(8); }
        if (w.c.length > n && n) { sfx("ding"); pop = .4; say = `第 ${w.c.length} 杯來了`; sayT = 1.3; }
        if (w.lost > lost) {
          e.moment("在 " + (w.tick/100).toFixed(1) + " 秒掉了 " + (w.lost-lost) + " 杯" + (!w.n ? "，盤子空了" : ""));
          for (const c of w.c) if (c.end === w.tick) fx.burst(c.x * 143, c.y * 130 - 10, w.n ? 26 : 44, { c: [WHITE, WHITE, "#ffd43c"], v: 235, up: 64, s: 5, g: 420, l: .65 });
          fx.shake(w.n ? 10 : 16); sfx("crash"); buzz(w.n ? [40, 20, 40] : [65, 30, 85]); say = w.n ? `掉了，剩 ${w.n} 杯` : ""; sayT = 1.3;
        }
        if (w.done && w.n) { sfx("finish"); buzz([30, 30, 60]); }
      }
    }
    const on = w.c.filter(c => c.on), spill = w.done && !w.n, edge = Math.max(0, ...on.map(c => Math.hypot(c.x, c.y))), warn = w.next - w.tick <= 60 && !w.done;
    const o = fx.off(), q = hit * 3 * Math.cos(hit * 30);
    counter(x, W, H);
    const strip = wide ? 375 * k : W * .66;
    box(x, cx, cy, strip, H * 2, 0, "#ae1f14", 6);
    for (let s = -1; s <= 1; s += 2) line(x, cx + s * (strip / 2 - 9), 0, cx + s * (strip / 2 - 9), H, 3, "#ee9235");
    x.save(); x.translate(cx + o[0], cy + o[1]); x.scale(k, k);
    x.save(); x.scale(1, .91); put(x, platter(), 0, 0);
    if (e.link || w.lost && w.n === 1 || w.finale && w.tick >= 5000) oval(x, 0, 0, 43, 43, w.center || w.gold ? "#ffe269aa" : "#77250066", 5, GOLD);
    if (edge > .65) { ell(x, 0, 0, 157, 157); stroke(x, 19, "rgba(216,30,6," + Math.min(.85, (edge - .65) * 2.4) + ")"); }
    x.restore();
    // 遠的先畫，近的蓋在上面。剛端上來的杯子從上面落下，掉出去的翻倒滑走
    for (const c of [...w.c].sort((a, b) => a.y - b.y)) {
      const drop = c.on ? 0 : Math.min(1, (w.tick - c.end) / 38 + (w.done ? (c.fall = (c.fall || 0) + dt) * 2.6 : 0)); if (drop >= 1) continue;
      const land = Math.max(0, 1 - (w.tick - c.at) / 26), sl = slosh[c.i] ||= [0, 0], X = c.x * (143 + drop * 78), Y = c.y * (130 + drop * 65) + drop * drop * 90, a0 = x.globalAlpha;
      x.globalAlpha = a0 * (1 - land * .7) * (drop > .7 ? (1 - drop) / .3 : 1);
      oval(x, X + 4, Y + 6, 38, 25, "#47180854"); oval(x, X, Y, 30, 19, "#41160790");
      sl[0] = lerp(sl[0], clamp(-c.vx * 3, -6, 6), 1 - Math.exp(-dt * 15)); sl[1] = lerp(sl[1], clamp(-c.vy * 3, -5, 5), 1 - Math.exp(-dt * 15));
      x.save(); x.translate(X, Y - land * land * 90); x.rotate(w.ax * .14 + drop * 1.8 * (c.x < 0 ? -1 : 1)); x.scale(1 + q * .1, 1 - q * .12);
      put(x, mug(), 0, -21); put(x, suds(), sl[0] + Math.sin(t * 5 + c.i), -35 + sl[1] + Math.sin(t * 7 + c.i * 2), 1, .09 * Math.sin(t * 6 + c.i) + sl[0] * .05);
      x.restore(); x.globalAlpha = a0;
    }
    if (w.finale && w.tick >= 5000) {
      ell(x,0,0,43,39); stroke(x,5,"#84250d");
      stroke(x,3,w.gold ? "#fff6cf" : GOLD);
    }
    if (warn) {
      const d = 104 + Math.sin(t * 24) * 8;
      put(x, arrow(), w.dx * d, w.dy * d * .91, 1, Math.atan2(w.dy * .91, w.dx));
    }
    fx.draw(x); x.restore();
    e.feel?.clock(TRAY_LIMIT - w.tick/100);
    const score = trayScore(w), a = wide ? side / 2 : cx - 37, b = wide ? W - side / 2 : cx + 79;
    const u = wide ? Math.min(1.5, side / 175) : Math.min(1.4, W / 365, H / 700);
    const sy = wide ? H * .29 : H * .117, iy = wide ? H * .41 : Math.min(H * .78, H - 66 - 97 * u);
    sign(x, a, sy, 156 * u, 68 * u);
    label(x, (score + (e.extra?.() || 0)) + " 元", a, sy, Math.round(Math.min(38 + pop * 20, score >= 100 ? 33 : 40) * u), GOLD, outline);
    label(x, `剩 ${Math.max(0, Math.ceil(TRAY_LIMIT - w.tick / 100))} 秒`, a, sy + 46 * u, Math.round(18 * u), PAPER, hintStyle);
    const msg = sayT > 0 && say ? say : warn ? w.msg : w.finale && w.tick >= 5000 ? w.gold ? "守住！每秒多 4 元" : "進金圈每秒多 4 元" : edge > .65 ? "快拉回來" : w.center ? "守住了，雙倍" : w.lost && w.n === 1 ? "進金圈賺雙倍" : w.n > 1 ? `每秒賺 ${w.n} 元` : "穩住第一杯";
    label(x, msg, wide ? b : cx, iy, Math.floor(Math.min(29 * u, ((wide ? side : W) - 18) / msg.length)), warn ? GOLD : PAPER, outline);
    // 水平珠跟著實際輸入跑，手指離開後會回正。
    const by = wide ? iy + 52 * u : sy;
    oval(x, b, by, 26 * u, 26 * u, "#3e150e", 3, "#eab24f");
    line(x, b - 20 * u, by, b + 20 * u, by, 1.5, "#ffdfac88"); line(x, b, by - 20 * u, b, by + 20 * u, 1.5, "#ffdfac88");
    oval(x, b + w.ax * 19 * u, by + w.ay * 19 * u, 7 * u, 7 * u, GOLD, 2, WHITE);
    label(x, hint, wide ? b : cx, wide ? by + 45 * u : H - 24, Math.round((wide ? 16 : 18) * u), PAPER, hintStyle);
    hud(x, dt, W, H, score, w.done, spill ? "全部灑光" : "端到打烊", wide ? side : 0, wide ? 0 : iy + 39*u);
  } };
}

// 點菜台的六道招牌。盤緣、碗底跟食材一起快取。
function leaf(x, X, Y, a, s) {
  x.save(); x.translate(X, Y); x.rotate(a); x.scale(s, s);
  x.beginPath(); x.moveTo(-14, 0); x.quadraticCurveTo(-5, -15, 14, 0); x.quadraticCurveTo(-5, 14, -14, 0);
  fill(x, lg(x, 0, -7, 0, 7, "#99cf39", "#238239", "#075332"), 1.7, "#14361a");
  line(x, -13, 0, 7, 0, 1.3, "#c6dc57"); x.restore();
}
function chili(x, X, Y, a) {
  oval(x, X, Y, 7, 3.8, "#f03c16", 1.6, "#851705", a);
  oval(x, X, Y, 3, 1.8, "#ffce65", 0, null, a);
}
function chicken(x) {
  for (const s of [-1, 1]) box(x, s * 54, 0, 21, 11, 5, "#883814", 3);
  oval(x, 0, 11, 53, 29, lg(x, 0, 4, 0, 40, "#d36b2c", "#67240d"), 3);
  oval(x, 0, 1, 56, 30, "#b04c1b", 3); oval(x, 0, 1, 49, 26, "#581a08", 2, "#ff9955");
  for (const [a, b, r] of [[-30, -6, .2], [-8, -15, .6], [20, -15, -.4], [34, 3, .2], [-24, 10, -.4], [5, 10, .3], [0, -4, -.2]]) {
    x.save(); x.translate(a, b); x.rotate(r);
    box(x, 0, 0, 26, 19, 8, lg(x, -4, -10, 4, 9, "#ffad4f", "#cf551a", "#832207"), 2.2, "#591905");
    line(x, -8, -5, -2, -6, 3, "#ffdb8d"); oval(x, 6, 0, 3, 2, "#873512"); x.restore();
  }
  leaf(x, -17, -18, .6, 1.1); leaf(x, 14, -12, -.6, 1.2); leaf(x, -19, 6, -.4, .9); leaf(x, 18, 17, .2, .8);
  chili(x, 27, 0, -.6); chili(x, -2, 13, .8); chili(x, -34, -9, .2);
}
function clams(x) {
  oval(x, 0, 6, 49, 20, "#dcab56"); leaf(x, 28, -16, .5, 1); leaf(x, -24, -8, -.5, 1);
  for (const [X, Y, a] of [[-33, -3, -.42], [-4, -11, .18], [28, -6, .48], [-19, 14, .3], [16, 12, -.32]]) {
    x.save(); x.translate(X, Y); x.rotate(a);
    oval(x, 0, -9, 16, 12, lg(x, -9, -16, 4, 0, "#a38460", "#483634"), 2);
    oval(x, 0, -8, 13, 9, "#fff2da", 1.5, "#d8b582");
    for (let i = -2; i <= 2; i++) line(x, 0, 0, i * 5, -14 + i * i, 1.3, "#ae8e70");
    oval(x, 0, 3, 17, 10, "#544543", 2); oval(x, 0, 0, 15, 7, WHITE);
    oval(x, 0, 0, 10, 5, "#ffbc53", 1.6, "#a66a36"); oval(x, -3, -1, 5, 2.5, "#ffecaf");
    x.restore();
  }
  chili(x, -8, 1, -.2); chili(x, 37, 8, -.4); leaf(x, 4, 17, -.6, .7);
}
function greens(x) {
  const r = rng(94);
  for (let i = 0; i < 25; i++) {
    const X = r() * 34 - 20, Y = r() * 28 - 13, a = r() - .5;
    x.save(); x.translate(X, Y); x.rotate(a);
    line(x, -30, 0, 26, 0, 6, "#14551a"); line(x, -30, 0, 26, 0, 3.6, i % 3 ? "#73b72a" : "#b5d93e");
    oval(x, 26, 0, 2.6, 2.2, "#43862c", 1, "#cfdc46");
    if (i % 2) leaf(x, -21, -4, .3, 1.2);
    x.restore();
  }
  leaf(x, 17, -18, -.46, 1.2); leaf(x, -4, 5, -.3, 1.3); leaf(x, 21, 12, .47, .9);
  for (let i = 0; i < 8; i++) oval(x, r() * 66 - 36, r() * 26 - 15, 3, 2, "#fff0b5", 1, "#ab6d19", i);
  chili(x, 14, -6, -.6); chili(x, -28, 4, .6); chili(x, -9, -15, -.4);
}
function prawns(x) {
  for (let i = 0; i < 9; i++) {
    x.save(); x.rotate(i * TAU / 9); x.translate(0, -23); x.scale(1, .75);
    box(x, 0, 0, 20, 18, 4, "#ffda23", 2, "#ca7210"); line(x, -5, -5, 5, -5, 2, "#fff7a3"); x.restore();
  }
  for (const [X, Y, a] of [[-29, -7, .6], [0, -13, -.65], [28, -5, -.3], [-15, 12, 1.7], [17, 12, 2.9]]) {
    x.save(); x.translate(X, Y); x.rotate(a);
    for (const d of [-.6, .6]) oval(x, 13 + d * 3, -13, 4, 9, "#ff623d", 1.5, "#b02f12", d);
    x.beginPath(); x.arc(0, 0, 10, -.74, 4.1); stroke(x, 13, "#953811"); stroke(x, 10, "#ff8845");
    for (let j = 0; j < 5; j++) {
      const a = j * .9; oval(x, Math.cos(a) * 10, Math.sin(a) * 10, 4, 6, "#ffbf6c", 1, "#ed6121", a);
    }
    x.beginPath(); x.moveTo(-11, -6); x.lineTo(8, -2); x.lineTo(-7, 5); x.lineTo(9, 10); stroke(x, 4, WHITE); x.restore();
  }
  leaf(x, 3, 4, -.7, .67);
}
function rice(x) {
  const r = rng(9);
  box(x, 0, 34, 55, 12, 5, "#d1d5c5", 3);
  x.beginPath(); x.moveTo(-51, -3); x.bezierCurveTo(-45, 54, 45, 54, 51, -3);
  fill(x, lg(x, -50, 0, 50, 0, "#92a5af", WHITE, "#b6c2bd"), 3);
  oval(x, 0, 2, 51, 25, "#275685", 2); oval(x, 0, -4, 51, 25, WHITE, 3);
  oval(x, 0, -6, 46, 21, "#f5dfb8");
  for (let i = 0; i < 65; i++) oval(x, Math.cos(i) * 41, Math.sin(i) * 17 - 6, 5, 2.6, WHITE, .6, "#e4cbac", r() * 3);
  oval(x, -6, -8, 33, 18, "#713117");
  for (let i = 0; i < 44; i++) {
    const a = r() * TAU, d = Math.sqrt(r()), X = d * Math.cos(a) * 31 - 5, Y = d * Math.sin(a) * 15 - 8;
    box(x, X, Y, 10, 7, 2, i % 4 ? "#9e4220" : "#da8643", 1.5, "#6c210a"); line(x, X - 3, Y - 1, X, Y - 1, 1.3, "#ffcb79");
  }
  oval(x, 23, -12, 15, 19, "#fff1c8", 2, "#934223", .62); oval(x, 22, -11, 9, 10, "#ffad0a", 1.5, "#df7214");
  for (let i = 0; i < 8; i++) oval(x, -23 + r() * 30, -15 + r() * 22, 3, 2, "#37751b", 1.6, "#8bc741", i);
}
const dish = i => sprite("miniDish" + i, 144, 104, x => {
  oval(x, 1, 30, i === 5 ? 39 : 57, 14, "#641f0b42");
  if (i >= 1 && i <= 3) {
    oval(x, 0, 9, 61, 29, "#abaeaa", 3);
    oval(x, 0, 4, 63, 30, WHITE, 3);
    ell(x, 0, 4, 57, 26); stroke(x, 2, "#226499");
    oval(x, 0, 5, 50, 22, "#e4dbc9");
  }
  if (i === 5) { put(x, bottleS(), -22, -3, 1.52, -.12); put(x, mug(), 14, 4, .86); put(x, suds(), 14, -8, .86); }
  else [chicken, clams, greens, prawns, rice][i](x);
});

function layout(g, W, H) {
  const wide = W > H, u = Math.min(wide ? W / 667 : W / 390, H / (wide ? 375 : 720), 1.75);
  const cols = wide ? 3 : 2, h = (wide ? 82 : 166) * u, foot = Math.max(50, 42 * u);
  g.cols = cols; g.u = u; g.top = h; g.w = Math.min((W - 16 * u) / cols, 225 * u);
  g.h = Math.min((H - h - foot) / (6 / cols), 211 * u);
  g.left = (W - cols * g.w) / 2;
  g.top += (H - h - foot - g.h * (6 / cols)) / 2;
}
const colX = (g, i) => g.left + (i % g.cols + .5) * g.w;
const rowY = (g, i) => g.top + (Math.floor(i / g.cols) + .5) * g.h;
const heart = () => sprite("miniHeart", 32, 32, x => {
  x.beginPath(); x.moveTo(0, 13); x.bezierCurveTo(-24, -4, -9, -19, 0, -9); x.bezierCurveTo(9, -19, 24, -4, 0, 13);
  fill(x, "#ff5034", 2.8); oval(x, -7, -6, 2.8, 2, WHITE, 0, null, -.6);
});
function menuTile(x, g, id, X, Y, pulse, lit, cancel, moving) {
  const u = g.u, a = g.w - 13 * u, b = g.h - 17 * u, fs = Math.min(26 * u, b * .22);
  x.save(); x.translate(X, Y - 3 * u - pulse * 4 * u);
  const k = 1 - moving * .31;
  x.scale(k * (1 - pulse * .048), k * (1 + pulse * .048));
  box(x, 0, 7 * u, a, b, 14 * u, lit ? "#be5110" : "#9c4c28", 3 * u);
  box(x, 0, 0, a, b, 14 * u, lit ? cancel ? "#ffb6a5" : GOLD : PAPER, 3 * u);
  rr(x, -a / 2 + 6 * u, -b / 2 + 6 * u, a - 12 * u, b - 12 * u, 9 * u); stroke(x, (lit ? 3 : 1.6) * u, lit ? WHITE : "#d79957");
  const size = Math.min((b - fs - 15 * u) / 104, (a - 16 * u) / 144);
  put(x, dish(id), 0, -fs * .64, size * (1 + pulse * .06), pulse * .095);
  const y = b / 2 - fs * .71 - 7 * u;
  label(x, DISH[id], 0, y, Math.round(fs), lit ? "#82130a" : INK);
  if (lit) {
    for (const s of [-1, 1]) {
      line(x, s * a * .34, -b * .13, s * a * .41, -b * .23, 4 * u, RED);
      line(x, s * a * .33, -b * .21, s * a * .36, -b * .33, 4 * u, RED);
    }
    if (cancel) {
      line(x, -a * .36, b * .33, a * .36, -b * .33, 12 * u, WHITE);
      line(x, -a * .36, b * .33, a * .36, -b * .33, 7 * u, RED);
      line(x, -fs * 2.1, y, fs * 2.1, y, 4 * u, RED);
    }
  }
  x.restore();
}
const pitch = [0, 2, 4, 7, 9, 12];
export function order(e) {
  const w = newOrder(e.g.seed), fx = e.fx, g = {}, hud = scores(e, GAMES.order);
  let advised = 0, hintAt = -1, tap = -1, pop = 0, mistake = "", acc = 0;
  const fail = text => {
    e.moment("第 " + w.round + " 輪第 " + (w.at+1) + " 道" + (text === "時間到" ? "沒趕上" : "點成" + DISH[tap]) + "，要點的是" + DISH[w.answer[w.at]]);
    mistake = text; fx.shake(11); fx.stop = .065; sfx("bad"); buzz([50, 35, 70]); };
  e.on("pointerdown", v => {
    if (!e.live() || w.ph !== "answer") return;
    v.preventDefault();
    const b = e.el.getBoundingClientRect(), X = v.clientX - b.left, Y = v.clientY - b.top;
    for (let i = 0; i < 6; i++) {
      const cx = colX(g, w.slot[i]), cy = rowY(g, w.slot[i]);
      if (Math.abs(cx - X) > g.w / 2 - 2 || Math.abs(cy - Y) > g.h / 2 - 2) continue;
      tap = i; pop = .29;
      const ok = pickDish(w, i);
      fx.burst(cx, cy, ok ? 10 : 16, { c: ok ? [GOLD, WHITE] : [RED, PAPER], k: "bit", s: 10, v: g.h * 1.4, g: 280, l: .39 });
      if (!ok) fail("點錯啦");
      else {
        sfx("combo", pitch[i]); e.feel?.score(false); fx.ring(cx, cy, g.h * .52, WHITE, .27, 5);
        if (w.ph === "clear") { e.link?.send(w.round - 1, { sprite: dish(tap) }); sfx("coin"); fx.stop = .04; }
      }
      break;
    }
  });
  return { step(x, dt, W, H) {
    layout(g, W, H);
    const u = g.u, wide = g.cols === 3, before = w.ph, call = w.call;
    if (e.live() && w.ph !== "end") {
      acc += e.raw ?? dt;
      if (fx.stop > 0) return;
      orderStep(w, acc); acc = 0;
      if (w.ph === "call" && (before !== "call" || w.call !== call)) {
        sfx("combo", pitch[w.list[w.call]]);
        if (w.cancel === w.call) { sfx("scratch"); buzz(30); }
      }
      if (w.ph !== before) {
        if (w.ph === "move") sfx("whoosh");
        if (w.ph === "answer") { sfx("ding"); buzz(16); }
        if (before === "answer" && (w.ph === "retry" || !w.lives)) fail("時間到");
      }
    }
    pop = Math.max(0, pop - dt);
    const ph = w.ph, answering = ph === "answer", calling = ph === "call", cancel = calling && w.call === w.cancel;
    const p = ph === "end" ? 1 : 1 - w.left / w.duration, move = ph === "move" ? p * p * (3 - 2 * p) : ph === "intro" ? 0 : 1;
    if (answering && advised !== w.round && e.link) {
      const slot = w.slot[w.answer[w.at]], score = w.score;
      if (e.link.use(() => ({ x: colX(g,slot), y: rowY(g,slot), w: g.w, current: w.ph === "answer" && w.score === score }))) {
        advised = w.round; hintAt = w.score;
      }
    }
    const helping = answering && advised === w.round && hintAt === w.score;
    const lit = helping ? w.answer[w.at] : calling ? p < .8 ? w.list[w.call] : -1 : pop > 0 ? tap : -1, pulse = calling ? Math.sin(Math.min(1, p * 1.5) * Math.PI) : Math.sin(pop / .29 * Math.PI);
    const o = fx.off(), arc = ph === "move" ? Math.sin(move * Math.PI) : 0;
    counter(x, W, H);
    x.save(); x.translate(o[0], o[1]);
    if (!answering && !calling && ph !== "clear") x.globalAlpha = .58;
    for (let i = 0; i < 6; i++) {
      const a = w.old[i], b = w.slot[i];
      const X = lerp(colX(g, a), colX(g, b), move), Y = lerp(rowY(g, a), rowY(g, b), move);
      menuTile(x, g, i, X, Y + (a < b ? -1 : 1) * arc * 14 * u, i === lit ? pulse : 0, i === lit, cancel || ph === "retry", arc);
    }
    x.globalAlpha = 1;
    fx.draw(x); x.restore();

    const mid = W / 2, y = (wide ? 34 : 94) * u;
    const msg = helping ? [...e.link.from].slice(0, 3).join("") + "說 " + DISH[w.answer[w.at]] : calling ? (cancel ? "取消 " : "") + DISH[w.list[w.call]] :
      answering ? (w.back ? "倒著點" : "換你點") + "  " + w.at + " / " + w.answer.length :
      ph === "retry" ? mistake + "，剩一命" : ph === "clear" ? w.saved ? "全對，補一命" : "這桌齊了" : ph === "move" ? "換位子囉" : w.round === 1 ? "看老闆報菜" : w.back ? "這輪倒著點" : w.lives === 1 && !w.used ? "全對補一命" : "看老闆報菜";
    const sw = (wide ? 258 : 316) * u, sh = (wide ? 52 : 62) * u;
    sign(x, mid, y, sw, sh, cancel || ph === "retry" ? "#87170f" : RED);
    label(x, msg, mid, y + u, Math.round((wide ? 26 : 30) * u), answering || ph === "clear" ? GOLD : PAPER, outline, calling ? 1 + .06 * pulse : 1);
    if (cancel) line(x, mid - sw * .04, y + 5 * u, mid + sw * .37, y - 4 * u, 4 * u, GOLD);

    const ry = wide ? y : 32 * u, rx = wide ? (W - sw) / 4 + 27 : W * .31, sx = wide ? W - (W - sw) * .33 : W * .6;
    label(x, "第 " + w.round + " 輪", rx, ry, Math.round(23 * u), PAPER, outline);
    e.feel?.clock(ORDER_LIMIT-w.time);
    label(x, GAMES.order.fmt(w.score), sx, ry, Math.round(27 * u), GOLD, outline);
    for (let i = 0; i < 2; i++) put(x, heart(), W - (24 + i * 31) * u, ry, u, 0, i < w.lives ? 1 : .28);

    const py = y + sh / 2 + (wide ? 12 : 19) * u, bw = Math.min(W - 30 * u, 640 * u);
    const ticks = ph === "clear" ? w.answer.length : w.list.length, goal = calling ? w.call + 1 : ph === "clear" ? ticks : 0;
    const bar = bw - (answering ? 72 : 0) * u, start = mid - bw / 2;
    if (answering) {
      box(x, start + bar / 2, py, bar, 9 * u, 5, INK);
      const left = Math.min(w.left, ORDER_LIMIT - w.time);
      const width = Math.max(0, left / w.duration) * bar;
      if (width > 0) box(x, start + width / 2, py, width, 7 * u, 4, left < 3 ? "#ff5832" : GOLD);
      label(x, Math.ceil(left) + " 秒", start + bar + 38 * u, py, Math.round(17 * u), PAPER, outline);
    } else {
      for (let i = 0; i < ticks; i++) {
        const gap = Math.min(24 * u, bar / ticks);
        oval(x, mid + (i - (ticks - 1) / 2) * gap, py, 5 * u, 5 * u, i < goal ? calling && i === w.cancel ? RED : GOLD : INK, 1.2, "#ffe4b0");
      }
    }
    if (ph === "intro" && w.notice) {
      const Y = H * .49;
      box(x, mid, Y + 6, W, 94 * u, 0, "#230901a0");
      sign(x, mid, Y, Math.min(W - 28, 425 * u), 90 * u);
      label(x, w.notice, mid, Y, Math.round(36 * u), GOLD, outline, 1 + .06 * Math.sin(p * Math.PI));
    }
    hud(x, dt, W, H, w.score, ph === "end", w.lives ? "老闆收攤啦" : mistake);
  } };
}
