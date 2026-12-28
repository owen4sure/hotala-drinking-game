// 滑酒杯。桌面以杯心投影，手機和電視都從出手者這一端看。
import { sim, points, sweep, startX, startY, HALF, LEN, R, ZONES, LIMIT, MAX, DECEL, AIM } from "../shared/slide.js";
import { BODY, clamp, rng, sprite, put, rr, ell, lg, rg, txt, label, shade, bottleS } from "./fx.js";
import { sfx, buzz } from "./audio.js";

const INK = "#2a1610", GOLD = "#ffce38", PAPER = "#fff3dc", RED = "#cb2419";
const colors = ["#ed3f28", "#247aba", "#159463", "#ed9713", "#ba4054", "#118e95", "#9c562a", "#49589d", "#8a9925", "#d35b24", "#208657", "#565b60"];
const bold = { f: BODY, w: 900 }, rim = { ...bold, o: INK, lw: 4 };
function ink(x, w = 2, c = INK) { x.lineJoin = x.lineCap = "round"; x.strokeStyle = c; x.lineWidth = w; x.stroke(); }
function fill(x, c, w = 0) { x.fillStyle = c; x.fill(); if (w) ink(x, w); }
function box(x, a, b, w, h, r, c, stroke) { rr(x, a, b, w, h, r); fill(x, c, stroke); }
function oval(x, a, b, w, h, c, stroke) { ell(x, a, b, w, h); fill(x, c, stroke); }
function line(x, a, b, c, d, w, color) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); ink(x, w, color); }

function layout(W, H, n, tv) {
  const wide = W > H, small = H < 480, left = wide ? clamp(W * .23, 168, 300) : 0;
  const rows = wide ? n : Math.ceil(n / 2), foot = tv ? Math.max(78, H * .15) : 22;
  const row = wide ? Math.min(small ? 39 : 54, (H - 70 - foot) / rows) : clamp(H * .04, 23, 32);
  const board = wide ? 64 : H - foot - rows * row - 8;
  const y0 = wide ? H - (small ? 74 : 118) : board - 92;
  const end = small ? 84 : clamp(H * .2, 116, 162), w = (W - left) * .456, cx = left + (W - left) / 2;
  const depth = wide ? .52 : .7, scale = y => 1 / (1 + depth * y / LEN);
  return { W, H, tv: tv && W >= 900, wide, small, left, row, board, y0, end, w, cx, scale,
    X: (a, b) => cx + w * a / HALF * scale(b), Y: b => y0 - (y0 - end) * (1 + depth) * b / LEN * scale(b),
    radius: y => Math.min(w * R / HALF, small ? 21 : 42) * scale(y) };
}

const lantern = () => sprite("slideLamp", 108, 146, x => {
  line(x, 0, -72, 0, 62, 3, INK);
  for (let i = -3; i <= 3; i++) line(x, i, 40, i * 2, 65, 2, i % 2 ? "#e5331d" : "#ffac25");
  box(x, -17, -51, 34, 94, 4, INK);
  box(x, -14, -48, 28, 88, 3, GOLD);
  oval(x, 0, -4, 40, 43, rg(x, -7, -12, 3, 49, "#ffbf4a", "#fa4c1c", "#a30e0a"), 3);
  for (let j = -3; j <= 3; j++) {
    const y = j * 10 - 4, w = Math.sqrt(1 - (j / 4.3) ** 2) * 39;
    x.beginPath(); x.moveTo(-w, y); x.quadraticCurveTo(0, y + 8, w, y); ink(x, 1.8, "#80150d88");
  }
  txt(x, "酒", 0, -2, 41, PAPER, { o: "#8f1b0f", lw: 3 });
});

// 木板、磨損的漆、包邊和店景只在尺寸變動時重畫，避免每次轉向都留下整張圖。
function bar(l) {
  const { W, H, X, Y, w, cx, end, y0, small, wide } = l, rand = rng(711);
  const cv = document.createElement("canvas"), d = Math.min(2, devicePixelRatio || 1, 1600 / W);
  cv.width = Math.ceil(W * d); cv.height = Math.ceil(H * d);
  const x = cv.getContext("2d"); x.scale(d, d);
  x.fillStyle = lg(x, 0, 0, 0, H, "#210e0b", "#612617", "#210e09", "#130907"); x.fillRect(0, 0, W, H);
  for (let i = 0; i < W; i += 27) line(x, i, 0, i, H, 6, "#1d0b08aa");
  for (let j = 0; j < 3; j++) {
    const y = end - 4 + j * (small ? 64 : 94);
    for (let i = 0; i < W; i += 21 + rand() * 12) put(x, bottleS(rand() > .46 ? "#395236" : "#983920"), i, y - 24, .6 + rand() * .32, 0, .6);
    box(x, 0, y, W, 14, 2, "#431d12", 3); line(x, 0, y, W, y, 2, "#ac6034");
  }
  for (const s of [-1, 1]) {
    const a = cx + s * w * .87, b = end * .63, k = Math.min(end / 136, w / 220);
    oval(x, a, b, 112 * k, 112 * k, rg(x, a, b, 1, 112 * k, "#ff962eb0", "#f2521e00"));
    put(x, lantern(), a, b, k, .06 * s);
  }
  const near = -265;
  function plank(a, b, lo, hi, color) {
    x.beginPath(); x.moveTo(X(a, lo), Y(lo)); x.lineTo(X(a, hi), Y(hi)); x.lineTo(X(b, hi), Y(hi)); x.lineTo(X(b, lo), Y(lo)); x.closePath(); fill(x, color);
  }
  plank(-HALF - 22, HALF + 22, near, LEN, INK);
  for (let i = 0; i < 7; i++) {
    const a = i * 60 - HALF;
    plank(a, a + 60, near, LEN, lg(x, 0, end, 0, y0 + 80, "#783517", i % 2 ? "#b05a28" : "#c16d34", i % 2 ? "#dc914b" : "#e9a257", "#8d431d"));
    line(x, X(a, near), Y(near), X(a, LEN), end, 2, "#642508a0");
    line(x, X(a + 2, near), Y(near), X(a + 2, LEN), end, 1, "#ffd78199");
    for (let j = 0; j < 78; j++) {
      const b = a + 3 + rand() * 54, u = near + rand() * 1160, v = Math.min(LEN, u + 24 + rand() * 370);
      x.beginPath(); x.moveTo(X(b, u), Y(u));
      x.bezierCurveTo(X(b + 4, u), Y(u + (v - u) * .35), X(b - 6, v), Y(v - (v - u) * .36), X(b, v), Y(v));
      ink(x, .4 + rand() * 1.4, j % 4 ? "#5c210f30" : "#ffefa744");
    }
    const v = 50 + rand() * 440;
    for (let j = 1; j <= 3; j++) { ell(x, X(a + 30, v), Y(v), j * w * .009, j * 5, .07 * (i - 3)); ink(x, 1, "#5f230d55"); }
  }
  // 壓在木板上的烙印
  x.save(); x.translate(cx, Y(252)); x.scale(small ? .68 : 1, small ? .52 : .83);
  x.globalAlpha = .28;
  for (const r of [42, 37]) { ell(x, 0, 0, r, r); ink(x, 2.6, "#622210"); }
  txt(x, "乾", 0, 2, 47, "#622210", bold);
  for (const s of [-1, 1]) {
    for (let j = -1; j <= 1; j++) line(x, s * 48, j * 8, s * (j ? 70 : 86), j * 9, 3, "#622210");
  }
  x.restore();
  for (let i = 0; i < 3; i++) {
    const lo = ZONES[i], hi = ZONES[i + 1] || LEN, a = Y(hi), b = Y(lo), mid = (a + b) / 2;
    plank(-HALF, HALF, lo, hi, ["#125844cb", "#ffbe22ce", "#cb2113e8"][i]);
    for (let j = 0; j < 82; j++) {
      const t = lo + rand() * (hi - lo), u = (rand() - .5) * 400;
      line(x, X(u, t), Y(t), X(u, t + 4), Y(t + 4), rand() * 2 + .3, "#f7ba673d");
    }
    for (const y of [lo, hi]) line(x, X(-HALF, y), Y(y), X(HALF, y), Y(y), 2, PAPER);
    const size = Math.min(b - a - 2, wide ? 62 : 52);
    for (const s of [-1, 1]) {
      const px = X(s * 165, (lo + hi) / 2);
      txt(x, i + 1, px, mid + 1, size, i === 1 ? INK : PAPER, { ...bold, o: i === 1 ? "#ffda66" : "#651c11", lw: size * .09 });
    }
  }
  for (const s of [-1, 1]) {
    const side = s * HALF;
    for (const [u, thick, c] of [[11, 15, INK], [10, 11, "#915326"], [8, 7, "#ffc757"], [7, 2, "#fff9d9"], [1, 3, INK]]) {
      line(x, X(side + s * u, near), Y(near), X(side + s * u, LEN), end, thick, c);
    }
    for (let y = 0; y <= 1000; y += 125) oval(x, X(side + s * 9, y), Y(y), 2.5, 2, "#fff2b2", 1.3);
  }
  line(x, X(-HALF - 14, LEN), end - 3, X(HALF + 14, LEN), end - 3, 4, INK);
  line(x, X(-HALF, LEN), end, X(HALF, LEN), end, 2, GOLD);
  line(x, X(-HALF, 0), y0, X(HALF, 0), y0, 5, "#642815");
  x.setLineDash([13, 6]); line(x, X(-HALF, 0), y0, X(HALF, 0), y0, 3, PAPER); x.setLineDash([]);
  for (let i = -3; i <= 3; i++) {
    const a = X(i * 53, 84), b = Y(84);
    x.beginPath(); x.moveTo(a - 5, b); x.lineTo(a, b - 4); x.lineTo(a + 5, b); ink(x, 2.5, "#ffe9acb3");
  }
  return cv;
}

const coaster = c => sprite("slideBase" + c, 62, 36, x => {
  oval(x, 0, 4, 28, 11, shade(c, -.45), 3);
  oval(x, 0, 0, 28, 11, c, 3);
  oval(x, 0, -1, 23, 8, "#35170d80");
  x.beginPath(); x.ellipse(0, -1, 24, 8, 0, .35, 2.8); ink(x, 1.7, "#fff5bd");
});
const glass = () => sprite("slideGlass", 48, 64, x => {
  box(x, -18, -23, 36, 51, 7, lg(x, -17, 0, 17, 0, "#be5d12", GOLD, "#ffac15", "#bc4a09"), 3);
  box(x, -13, -16, 5, 37, 2, "#ffffe6bb"); box(x, 7, -16, 3, 33, 1, "#ffdc73");
  oval(x, 0, -21, 19, 8, PAPER, 3);
  oval(x, -3, -24, 10, 5, "#fffef1");
});
function face(x, p, a, b, h) {
  if (p.img?.naturalWidth) x.drawImage(p.img, a - h / 2, b - h / 2, h, h);
  else put(x, glass(), a, b, h / 68);
}
function cup(x, p, a, b, r, sq, angle, down) {
  if (!down) {
    oval(x, a + r * .23, b + r * .34, r * 1.16, r * .54, "#210d0760");
    oval(x, a, b + r * .2, r, r * .32, "#1c070688");
  }
  x.save(); x.translate(a, b); x.rotate(angle); x.scale(r * (1 + sq) / 28, r * (1 - sq) / 28);
  put(x, p.base, 0, 0); face(x, p, 0, -24, 66);
  x.restore();
}
function type(x, s, a, b, h, max, color = PAPER, align = "center") {
  x.font = `900 ${h}px ${BODY}`; x.textBaseline = "middle"; x.textAlign = align;
  x.fillStyle = color; x.fillText(s, a, b, max);
}
function scores(x, l, roster, id, turn, time, me) {
  const { W, left, wide, row, board } = l, w = wide ? left - 14 : (W - 21) / 2;
  const h = row - 3, f = l.tv ? 24 : Math.min(h * .59, w * .083);
  for (let i = 0; i < roster.length; i++) {
    const p = roster[i], active = p.id === id, a = 7 + (wide ? 0 : i % 2 * (w + 7)), b = board + (wide ? i : i >> 1) * row, y = b + h / 2;
    const text = active ? INK : PAPER;
    box(x, a, b + 2, w, h, 7, "#130805");
    box(x, a, b, w, h, 7, active ? GOLD : "#381a10", 1.8);
    if (active || p.id === me) { rr(x, a + 2, b + 2, w - 4, h - 4, 5); ink(x, 1.5, active ? "#fff1a8" : GOLD); }
    const r = Math.min(h * .39, w * .085);
    oval(x, a + r + 5, y, r, r, p.color, 1.3);
    face(x, p, a + r + 5, y, r * 2.25);
    const X = a + 2 * r + 10;
    type(x, p.id === me ? "你" : p.name, X, y + 1, f, w - (X - a) - f * 5.4, text, "left");
    type(x, p.on ? p.leftText : "離席", a + w - f * 3.9, y + 1, f * .8, f * 2.44, active ? "#762514" : "#f1c891");
    const jump = Math.max(0, 1 - (time - p.at) * 3);
    label(x, p.n + "分", a + w - f * 1.4, y + 1, Math.round(f * (wide ? 1.34 : 1.06)), active ? "#a81a11" : GOLD, bold, 1 + jump * (wide ? .08 : .23));
  }
  if (wide) label(x, turn, (left + 53) / 2, 34, Math.min(22, (left - 64) / 5), GOLD, rim);
}

function header(x, l, name, turn, seconds, color) {
  const { W, wide, small, cx, left } = l;
  const h = small ? 35 : 48, w = Math.min(W - left - (wide ? 90 : 122), h * 7), a = cx - w / 2, y = small ? 6 : 12;
  box(x, a, y + 4, w, h, 11, "#70140c", 3);
  box(x, a, y, w, h, 11, RED, 3);
  rr(x, a + 4, y + 4, w - 8, h - 8, 7); ink(x, 1.5, "#ffc158");
  const extra = seconds >= 0 ? h : 0;
  type(x, name, cx - extra * .45, y + h / 2 + 1, h * .52, w - extra - 24, color);
  if (extra) {
    oval(x, a + w - h * .58, y + h / 2, h * .42, h * .42, "#36150b", 2);
    type(x, seconds, a + w - h * .58, y + h / 2 + 1, h * .46, h * .72, seconds <= 5 ? "#ff8b68" : GOLD);
  }
  if (!wide) label(x, turn, cx, y + h + 24, 16, GOLD, rim);
}

const speed = power => 260 + (MAX - 260) * power;
function arrow(x, l, b, slope, power) {
  const { X, Y, small } = l, color = power > .87 ? "#ff7046" : GOLD;
  const dist = speed(power) ** 2 / (2 * DECEL * Math.sqrt(1 + slope * slope));
  const reach = Math.min(dist, LEN - b.y, slope ? (Math.sign(slope) * HALF - b.x) / slope : LEN);
  const end = b.y + reach, a = X(b.x, b.y), y = Y(b.y), u = X(b.x + slope * reach, end), v = Y(end);
  x.save();
  x.beginPath(); x.arc(a, y, Math.max(31, l.radius(b.y) + 5), 0, Math.PI * 2);
  x.lineWidth = 3; x.strokeStyle = color; x.stroke();
  x.translate(a, y); x.rotate(Math.atan2(v - y, u - a));
  const len = Math.hypot(u - a, v - y);
  const t = Math.max(Math.min(len, (small ? 52 : 90) * (1 + power)), Math.min(l.radius(b.y) * 2 + 22, (l.W - a - 9) * len / Math.max(u - a, 1), (a - l.left - 9) * len / Math.max(a - u, 1)));
  for (let i = t + 12; i < len; i += 13) oval(x, i, 0, 2.7, 2.7, PAPER, 1);
  if (power && t > 15) {
    x.beginPath(); x.moveTo(0, -4); x.lineTo(t - 14, -4); x.lineTo(t - 17, -11); x.lineTo(t + 2, 0);
    x.lineTo(t - 17, 11); x.lineTo(t - 14, 4); x.lineTo(0, 4); x.closePath(); fill(x, color, 2.7);
    line(x, 3, -1, t - 10, -1, 2, PAPER);
  }
  x.restore();
}
function footer(x, l, hint, power) {
  const { small, cx, w, y0 } = l, y = y0 + (small ? 51 : 64), width = Math.min(318, w * 1.83);
  if (power === null) {
    box(x, cx - width / 2, y - 17, width, 34, 17, "#35170df5", 2);
    type(x, hint, cx, y + 1, small ? 15 : 17, width - 14);
    return;
  }
  const r = width / 2, color = power > .87 ? "#ff693b" : GOLD;
  box(x, cx - r, y - 19, width, 39, 10, INK, 2);
  box(x, cx - r + 7, y - 13, width - 14, 8, 4, "#794634");
  if (power) box(x, cx - r + 7, y - 13, (width - 14) * power, 8, 4, color);
  for (let j = 1; j < 10; j++) { const a = cx - r + 7 + (width - 14) * j / 10; line(x, a, y - 13, a, y - 5, 2, INK); }
  type(x, hint, cx, y + 7, 14, width - 18, color);
}

// 每次換階段才整理一次軌跡。畫面取樣只讀座標，不把碰撞、定格或幀率帶回規則。
function track(g, players) {
  const bodies = [...g.cups, g.shot || { id: g.t, x: 0, y: 0 }].map(c => ({
    p: players.get(c.id), x: c.x, y: c.y, old: points(c.y), path: [], hit: -100, fall: Infinity, broken: false
  }));
  const cue = bodies.at(-1);
  if (g.ph === "aim") return { bodies, cue };
  const { steps, events } = sim(g.cups, g.shot, (cups, step) => {
    for (let i = 0; i < cups.length; i++) {
      const c = cups[i], b = bodies[i];
      b.path.push(c.x, c.y);
      if (c.fallen && b.fall === Infinity) b.fall = step;
    }
  });
  return { bodies, cue, steps, events, event: 0, done: false };
}

function replay(o, t, l, fx) {
  const frame = Math.floor(t * 120), k = Math.min(o.steps, frame) * 2;
  for (const b of o.bodies) { b.x = b.path[k]; b.y = b.path[k + 1]; }
  while (o.event < o.events.length && o.events[o.event].step <= frame) {
    const e = o.events[o.event++]; if (e.type !== "hit" || frame - e.step > 12) continue;
    const a = l.X(e.x, e.y), b = l.Y(e.y);
    o.bodies[e.i].hit = o.bodies[e.j].hit = t;
    fx.ring(a, b, 48, PAPER, .22, 6);
    fx.burst(a, b, 14, { k: "tri", c: [GOLD, PAPER, "#ff7928"], v: 260, g: 270, s: 6, l: .33 });
    if (fx.stop <= 0) { fx.shake(8); fx.stop = .05; sfx("clink"); buzz(24); }
  }
  if (frame >= o.steps && !o.done) {
    o.done = true;
    for (const b of o.bodies) if (b.fall === Infinity && points(b.y) === 3 && b.old < 3) {
      const a = l.X(b.x, b.y), y = l.Y(b.y);
      fx.ring(a, y, 82, GOLD, .46, 8);
      fx.burst(a, y, 42, { k: "bit", c: [PAPER, RED, GOLD, "#ff8b37"], v: 330, g: 440, s: 8, l: .85 });
      fx.pop("三分啦！", clamp(a, l.left + 92, l.W - 92), y + 49, GOLD, 34);
      sfx("win"); buzz([25, 30, 55]);
    }
  }
}

function water(x, b, frame, l) {
  const end = Math.min(frame, b.fall, b.path.length / 2 - 1);
  if (end < 1 || frame > end + 74) return;
  for (let i = end; i > 0 && i > frame - 74; i -= 4) {
    const j = Math.max(0, i - 4) * 2, a = b.path[j], y = b.path[j + 1], u = b.path[i * 2], v = b.path[i * 2 + 1];
    if (a === u && y === v) break;
    const width = l.radius(y) * .92, X = l.X(a, y), Y = l.Y(y), U = l.X(u, v), V = l.Y(v);
    x.globalAlpha = Math.max(0, 1 - (frame - i) / 74);
    line(x, X, Y, U, V, width, "#ffebbd42");
    line(x, X + width * .32, Y, U + width * .32, V, 1.4, "#fff7db96");
  }
  x.globalAlpha = 1;
}
function drawCup(x, b, l, t, fx, aiming, held) {
  const a = b.a, y = b.b, r = b.r, fall = (t - b.fall / 120) / .41;
  if (fall >= 0) {
    if (b.broken) return;
    const side = b.y > LEN ? 0 : Math.sign(b.x);
    const u = clamp(a + side * fall * r * 1.45, l.left + 9, l.W - 9), v = y + r * fall * (fall * 3 - (side ? 1 : 3.6));
    if (fall < 1) cup(x, b.p, u, v, r * (1 - fall * .72), 0, fall * 5 * (side || 1), true);
    else {
      b.broken = true;
      if (fall > 1.3) return;
      fx.burst(u, v, 28, { k: "tri", c: ["#edfbff", "#a7e1ee", PAPER, GOLD], v: 230, g: 680, s: 9, l: .5 });
      fx.ring(u, v, 43, "#fff", .25, 5); fx.shake(10); sfx("smash"); buzz(48);
    }
    return;
  }
  const dt = t - b.hit, sq = dt < .38 ? Math.cos(dt * 30) * .27 * Math.exp(-9 * dt) : aiming ? held ? .13 : Math.cos(t * 6) * .04 : 0;
  if (aiming) {
    const pulse = 1.35 + Math.sin(t * 6) * .1;
    ell(x, a, y, r * pulse, r * pulse * .48); ink(x, 3, GOLD);
  }
  cup(x, b.p, a, y, r, sq, dt < .35 ? sq * .44 : 0, false);
}

// 先擺完杯子再放名牌。密集處往兩側排，用杯墊色連回自己的杯子。
function placeNames(x, l, bodies, frame, held) {
  const low = l.small ? 56 : l.wide ? 78 : 104, high = l.y0 + (l.small ? 6 : 17);
  for (const b of bodies) {
    b.tag = false; b.a = l.X(b.x, b.y); b.b = l.Y(b.y); b.r = l.radius(b.y);
  }
  for (const b of bodies) {
    if (frame >= b.fall) continue;
    const w = l.tv ? Math.min(144,b.p.width*2) : Math.min(l.small ? 72 : 88, b.p.width), a = b.a, y = b.b, r = b.r;
    let best = Infinity;
    for (let k = 0; k < 55; k++) {
      const col = k % 5, dx = col ? (col % 2 ? 1 : -1) * (r + w / 2 + 4 + (col > 2 ? w : 0)) : 0;
      const row = Math.floor(k / 5), dy = row ? (row % 2 ? -1 : 1) * Math.ceil(row / 2) * (l.tv ? 40 : 20) : 0;
      const u = clamp(a + dx, l.left + w / 2 + 5, l.W - w / 2 - 5);
      const v = clamp(y - r * 1.94 - (l.tv ? 20 : 10) + dy, low, high);
      if (held === b && Math.abs(u - a) < w / 2 + r) continue;
      const cost = (a - u) ** 2 + (y - r - v) ** 2;
      if (cost >= best) continue;
      let clear = true;
      for (const q of bodies) {
        if (frame >= q.fall) continue;
        if (q.tag && Math.abs(u - q.u) < (w + q.w) / 2 + 2 && Math.abs(v - q.v) < (l.tv ? 38 : 19) ||
          Math.abs(u - q.a) < w / 2 + q.r * .85 && v > q.b - q.r * 1.94 - (l.tv ? 18 : 9) && v < q.b + q.r * .5 + (l.tv ? 18 : 9)) { clear = false; break; }
      }
      if (!clear) continue;
      best = cost; b.u = u; b.v = v;
      if (k === 0) break;
    }
    if (best === Infinity) continue;
    b.tag = true; b.w = w;
    if (Math.abs(a - b.u) > 1 || b.v > y || y - b.v > r * 2 + 13) {
      line(x, b.u, b.v, a, y - r, 3, INK);
      line(x, b.u, b.v, a, y - r, 1.6, b.p.color);
    }
  }
}
function nameplates(x, bodies, cue, tv) {
  for (const b of bodies) if (b.tag) {
    const aiming = b === cue, w = tv ? b.w/2 : b.w;
    const tag = sprite("slideName" + w + aiming + b.p.name, w + 2, 20, c => {
      box(c, -w / 2, -8, w, 17, 6, aiming ? GOLD : INK);
      type(c, b.p.name, 0, .8, 12, w - 7, aiming ? INK : PAPER);
    }, 2);
    put(x, tag, b.u, b.v, tv ? 2 : 1);
  }
}
const farFirst = (a, b) => b.y - a.y;
export function slide(e) {
  const fx = e.fx, roster = e.g.order.map((id, i) => {
    const av = e.c.P(id)?.av, name = e.c.raw(id), color = colors[i], src = av && e.c.tub(av); // 人坐在自己的杯子裡一起滑
    let img;
    if (src) { img = new Image(); img.src = src; }
    return { id, name, img, color, base: coaster(color), width: [...name].length * 13 + 10, n: 0, at: -1 };
  }), players = new Map(roster.map(p => [p.id, p]));
  let r, o, l, backdrop, sorted, turn, title, lastState, queue, waiting, round, timer = 0, age = 0, drag, sent = false, lastPos = 0;
  const send = () => {
    if (e.sess.mode !== "room") return;
    e.sess.send({ t: "pos", d: drag ? [r, drag.x, drag.slope, drag.power] : [r, 0, 0, -1] });
    lastPos = timer;
  };
  e.on("pointerdown", v => {
    if (!o || !e.live() || e.g.r !== r || v.button !== 0 || drag || sent) return;
    v.preventDefault(); try { e.el.setPointerCapture(v.pointerId); } catch {}
    const y = v.clientY - e.el.getBoundingClientRect().top;
    drag = { id: v.pointerId, a: v.clientX, b: v.clientY, x: o.cue.x, slope: 0, power: 0, dist: clamp(l.H - y - 17, 44, Math.min(170, l.H * .3)) };
    send(); buzz(12); sfx("tap");
  });
  const pull = v => {
    if (drag?.id !== v.pointerId) return;
    const d = v.clientY - drag.b;
    drag.power = clamp((d - 9) / (drag.dist - 9), 0, 1);
    drag.slope = clamp((drag.a - v.clientX) / Math.max(80, d * 1.75), -.49, .49);
  };
  e.on("pointermove", pull);
  const cancel = v => { if (drag?.id === v.pointerId) { drag = null; send(); } };
  e.on("pointercancel", cancel); e.on("lostpointercapture", cancel);
  e.on("pointerup", v => {
    if (drag?.id !== v.pointerId) return;
    pull(v);
    if (!drag.power || !e.live() || e.g.r !== r) return cancel(v);
    const { x, slope, power } = drag, vy = speed(power) / Math.sqrt(1 + slope * slope);
    drag = null; sent = true; buzz(18); e.c.act("throw", [x, vy * slope, vy]);
  });
  return { step(x, dt, W, H) {
    if (!W || !H) return;
    const g = e.g, aim = g.ph === "aim", id = aim ? g.t : g.shot.id;
    const ms = Math.max(0, e.sess.now() - g.since), mine = e.live();
    timer += dt;
    if (l?.W !== W || l.H !== H) {
      l = layout(W, H, roster.length, e.sess.screen); backdrop = bar(l);
    }
    if (aim && r === g.r && g.cups.length + 1 !== o.bodies.length) {
      // 非出手者離席時回合不變，重新取桌上的杯子。
      o = track(g, players); sorted = o.bodies.slice();
    }
    if (r !== g.r) {
      r = g.r; drag = null; sent = false; age = ms / 1000;
      o = track(g, players); sorted = o.bodies.slice();
      round = Math.floor(g.k / roster.length) + 1;
      queue = (g.seq || g.order).map(i => players.get(i));
      turn = `第 ${round} 輪／${g.per}`;
      title = aim ? mine && !e.c.local ? "換你滑了" : "換 " + e.c.raw(id) + " 滑" : e.c.raw(id) + " 出手了";
      for (let i = 0; i < roster.length; i++) {
        const p = queue[i], left = g.per - round + (i > g.k % roster.length || aim && id === p.id ? 1 : 0);
        p.leftText = "剩" + left + "杯";
      }
      if (aim && mine) { buzz(22); sfx("ding"); }
      if (!aim && ms < 180) sfx("throw");
    } else age = Math.max(age + dt, ms / 1000 - .13);
    if (lastState !== g) {
      lastState = g;
      for (const p of roster) p.on = !!e.c.P(p.id)?.on;
      const next = queue.slice(g.k % queue.length + 1).filter(p => p.on);
      const ahead = next.indexOf(players.get(e.me));
      waiting = !e.c.local && ahead >= 0 ? ahead ? `下杯換${next[0].name}，再 ${ahead} 人到你` : "下一杯換你" :
        next.length ? "下一杯換 " + next[0].name : round === g.per ? "最後一杯" : "本輪最後一杯";
    }
    let power = null, slope = 0, hint = "";
    const b = o.cue;
    if (aim) {
      const d = e.pos[id]?.d;
      if (drag) {
        b.x = drag.x; power = drag.power; slope = drag.slope;
        if (timer - lastPos > .08) send();
      } else if (!mine && d?.[0] === r && d[3] >= 0) {
        b.x = clamp(d[1], -LIMIT, LIMIT); slope = clamp(d[2], -.49, .49); power = clamp(d[3], 0, 1);
      } else if (!sent) b.x = startX(g.cups, sweep(g.seed, g.k, ms));
      b.y = startY(g.cups, b.x);
      hint = mine ? sent ? "出手了" : power === null ? e.tip : power ? "放開滑出去，拉回原位取消" : "往後拉，原地放開取消" : waiting;
    } else {
      const wasDone = o.done;
      replay(o, age, l, fx);
      if (!wasDone && o.done) {
        for (const q of o.bodies) if (q.p.id === e.me) {
          const n = q.fall < Infinity ? 0 : points(q.y);
          if (q.fall < Infinity) e.moment?.(`第 ${round} 輪的杯子在${id === e.me ? "出手時" : e.c.raw(id) + "出手後"}摔破了`);
          else if (q.old > n) e.moment?.(`第 ${round} 輪的杯子從 ${q.old} 分滑到 ${n} 分`);
          else if (q === b && !n) e.moment?.(`第 ${round} 輪出手後，杯子停在得分區前`);
        }
      }
      hint = b.fall <= age * 120 ? "摔破啦！" : o.done ? points(b.y) ? "這杯拿 " + points(b.y) + " 分" : "差一點，這杯沒分" : "看它停在哪！";
    }
    for (const p of roster) p.total = 0;
    for (const q of roster) q.total += g.bank?.[q.id]?.[0] || 0;
    for (const q of o.bodies) if (age * 120 < q.fall) q.p.total += points(q.y);
    for (const p of roster) if (p.n !== p.total) { p.n = p.total; p.at = timer; }
    const off = fx.off();
    x.fillStyle = INK; x.fillRect(0, 0, W, H); x.save(); x.translate(off[0], off[1]);
    if (!aim && !fx.calm && b.y > 810 && b.fall === Infinity) {
      const zoom = 1 + .047 * clamp((b.y - 810) / 130, 0, 1) * clamp((o.steps / 120 + .78 - age) * 2, 0, 1);
      x.translate(l.cx, l.end); x.scale(zoom, zoom); x.translate(-l.cx, -l.end);
    }
    x.drawImage(backdrop, 0, 0, W, H);
    if (!aim) for (const q of o.bodies) water(x, q, Math.floor(age * 120), l);
    if (power !== null) arrow(x, l, b, slope, power);
    sorted.sort(farFirst);
    placeNames(x, l, sorted, age * 120, power === null ? null : b);
    for (const q of sorted) drawCup(x, q, l, age, fx, aim && q === b, power !== null);
    nameplates(x, sorted, aim ? b : null, l.tv);
    fx.draw(x); x.restore();
    scores(x, l, queue, id, turn, timer, e.c.local ? null : e.me);
    e.feel?.clock(mine && !e.c.local ? (AIM-ms)/1000 : 0);
    header(x, l, title, turn, aim && !e.c.local ? Math.max(0, Math.ceil((AIM - ms) / 1000)) : -1, mine ? GOLD : PAPER);
    footer(x, l, hint, power);
  } };
}
