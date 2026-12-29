// 酒桶坦克。測試直接跑這裡的手機端，同一個畫面座標決定何時爆車。
import { tagLayout, teamMark, TAU, clamp, lerp, rng, sprite, put, shade, rr, ell, lg, rg, txt, label, BODY, capS } from "./fx.js";
import { Playout, between, Walker, Crowd, Shots } from "./sync.js";
import { sfx, buzz } from "./audio.js";
import { teamName } from "../shared/engine.js";
import * as G from "../shared/tank.js";
const INK = "#2a1610", GOLD = "#ffcf33", CREAM = "#fff3dc", RED = "#d5261c";
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export class TankClient {
  constructor(me) { this.me = me; this.play = new Playout(); this.tag = 0; this.buf = []; this.pos = {}; }
  reset(m) {
    this.rejoin = false; this.auto = null; this.before = null; this.buf.length = 0; this.ids = m.b.map(q => q[0]); this.rows = {}; this.pos = {}; this.fallen = {}; this.angles = {};
    this.walk = null; this.crowd = new Crowd(); this.late = []; this.wait = []; this.pending = []; this.next = 0;
    this.shots = new Shots(this.me, (s, dt) => G.fly(s, dt, this.grid), G.R);
    for (const q of m.b) { this.angles[q[0]] = [q[3], q[4]]; this.fallen[q[0]] = !!q[6]; }
  }
  push(m, now) {
    if (m.at <= this.last?.at) return;
    this.play.push(m.at, now);
    if (!this.last || m.rd !== this.last.rd || m.at - this.last.at > 500 || this.rejoin) this.reset(m);
    if (m.grid !== this.last?.grid) this.grid = Uint8Array.from(m.grid, Number);
    this.buf.push(m); if (this.buf.length > 40) this.buf.shift(); this.last = m;
    for (const q of m.b) this.rows[q[0]] = q;
    const b = this.my = this.rows[this.me], S = this.shots;
    if (b) {
      if (!this.walk) {
        this.walk = new Walker(b, (p, dt) => {
          G.drive(p, dt, this.grid);
          for (const id of this.ids) {
            const q = this.rows[id];
            if (id !== this.me && !q[6]) G.separate(p, q[1], q[2], this.grid);
          }
        }, 1/120);
        this.walk.b.dir = b[4];
      }
      if (!b[6]) this.play.echo(this.walk.ack(b, now));
      this.pending = this.pending.filter(p => p.tag > b[15] && now - p.at < 800);
    }
    for (const v of m.e) {
      const [k, i, id, x, y, a, power, tag, n] = v;
      if (k === "s") {
        if (id === this.me) S.link(i, tag, n);
        if (!S.find(s => s.i === i)) {
          S.add(Object.assign(G.marble(x, y, a, power), { o: id, i }), m.at);
          this.late.push([m.at, v]);
        }
      } else if (k === "x") {
        const s = S.find(z => z.i === i); if (s) s.stop = id;
      } else if (k === "hit") {
        this.wait.push({ v, at: m.at, until: now + 420 });
        if (y !== "guard") this.fallen[i] = false;
      } else this.late.push([m.at, v]);
    }
    if (m.pause || m.end) S.L = S.L.filter(s => this.wait.some(h => h.v[3] === s.i) || s.go?.some(h => !h.land));
    // 冷卻中被退回的預測彈，不再繼續飛。
    if (b) for (let j = S.L.length - 1; j >= 0; j--) {
      const s = S.L[j]; if (s.mine && !s.i && s.tag <= b[15]) S.L.splice(j, 1);
    }
    // 重新連線時，補回已在空中的彈珠。
    for (const [i, o, x, y, vx, vy, hops, pierce, d] of m.shots) if (!S.find(s => s.i === i))
      S.add(Object.assign(G.marble(x, y, Math.atan2(vy, vx), pierce ? 2 : 0), { i, o, hops, d }), m.at);
  }
  get ammo() { return this.my ? Math.max(0, this.my[5] - this.pending.reduce((v, p) => v + p.count, 0)) : 0; }
  aim() {
    const p = this.walk;
    this.aimId = null;
    let target, best = Infinity;
    for (const id of this.ids) {
      const o = this.pos[id]; if (!o || this.rows[id][10] === this.my[10]) continue;
      const dx = o[0] - p.x, dy = o[1] - p.y, d = Math.hypot(dx, dy);
      if (d < best) { best = d; target = o; this.aimId = id; }
    }
    if (!target) return p.b.dir;
    const [X, Y] = target, x = p.x, y = p.y, a = Math.atan2(Y - y, X - x);
    if (this.my[9] === 2) return a;
    // 直射被擋，試著借牆瞄同一個人。沒角度時優先拆箱、避開會彈回砲口的路。
    const old = this.auto;
    if (old && old.g === this.grid && Math.hypot(x - old.x, y - old.y, X - old.X, Y - old.Y) < 6) return old.a;
    let angle = a, low = Infinity;
    for (let i = 0; i < 39; i++) {
      const q = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .08, s = G.marble(x, y, q, 0);
      let near = Infinity, cost = 0;
      while (!G.fly(s, 1 / 30, this.grid)) {
        if (s.hops && (s.x - x) ** 2 + (s.y - y) ** 2 < (G.R + G.RAD + 4) ** 2) { cost = 2000; break; }
        near = Math.min(near, (s.x - X) ** 2 + (s.y - Y) ** 2);
        if (near < (G.R + G.RAD) ** 2) break;
      }
      cost += near < (G.R + G.RAD) ** 2 ? 0 : s.box >= 0 ? 60 + i * 4 : Math.sqrt(near) + 200 + i;
      if (cost < low) { low = cost; angle = q; }
      if (!low) break;
    }
    this.auto = { x, y, X, Y, g: this.grid, a: angle };
    return angle;
  }
  shoot(a, now) {
    if (!this.my || this.my[6] || this.last.pause || this.last.end || now < this.next || !this.ammo) return;
    if (a == null) a = this.aim();
    const tag = ++this.tag, power = this.pending.length ? 0 : this.my[9], count = power === 1 ? this.ammo : 1;
    this.next = now + G.CD * 1000; this.pending.push({ tag, count, at: now });
    for (let n = 0; n < count; n++) this.shots.mine(G.marble(this.walk.x, this.walk.y, G.spread(a, n), power), tag, n);
    return { k: "f", rd: this.last.rd, a, s: tag, l: Math.round(this.lag || 0) };
  }
  frame(now, dt, mx, my, send) {
    if (!this.last) return [];
    const t = this.play.time(now, dt), ahead = this.play.ahead(now), S = this.shots, p = this.walk;
    this.lag = ahead - t;
    const { a, b, k } = between(this.buf, t);
    this.show = k >= 1 ? b : a;
    if (p && !this.my[6] && !this.last.pause && !this.last.end) {
      const o = p.step(mx, my, now, dt); if (o) send({ ...o, rd: this.last.rd });
    }
    for (let i = 0; i < this.ids.length; i++) {
      const id = this.ids[i], self = id === this.me, q = a.b[i], r = b.b[i], u = this.angles[id];
      if (!this.wait.some(h => h.v[1] === id) && !S.hits.some(h => h.id === id && !h.land)) this.fallen[id] = !!this.rows[id][6];
      this.pos[id] = this.fallen[id] && !S.dying(id) ? null : self ? [p.x, p.y] : this.crowd.at(id, q, r, k, dt);
      u[0] = turn(q[3], r[3], Math.min(k, 1)); u[1] = self ? p.b.dir : turn(q[4], r[4], Math.min(k, 1));
    }
    // 等反彈播完才讓 Shots 接手最後一段，避免自爆時彈珠從砲口折返。
    for (let j = 0; j < this.wait.length;) {
      const { v, at, until } = this.wait[j], id = v[1], i = v[3], s = i && S.find(z => z.i === i);
      if (s && !s.dead && s.hops < v[7] && now < until) { j++; continue; }
      S.hit(id, 1, i, at, v); this.wait.splice(j, 1);
    }
    const events = [];
    while (this.late.length && this.late[0][0] <= t) events.push(this.late.shift()[1]);
    for (const v of S.step(dt, t, ahead, this.ids, id => this.pos[id], (o, id, s) => o === id ? !!s?.hops : this.rows[o][10] !== this.rows[id][10])) {
      const [kind, shot, h] = v;
      // 彈珠已在畫面上碰過車，就在原接觸點爆開，不追著車補飛。
      if (kind === "touch") shot.contact = { id: h, pos: this.pos[h].slice(), time: now };
      if (kind === "land") {
        const e = h.data, id = h.id;
        if (globalThis.HL && h.si) { const s = shot || S.find(z => z.i === h.si), p = this.pos[id]; HL.push(s && p ? +(Math.hypot(s.x - p[0], s.y - p[1]) - G.R - G.RAD).toFixed(1) : 999); }
        if (e[4] !== "guard") this.fallen[id] = true;
        const ball = shot || (h.si && S.find(s => s.i === h.si));
        // 預測反彈路線不同時，改用伺服器記下的接觸位置。
        if (!shot && h.si && ball?.contact?.id !== id && e[8] != null) {
          events.push(["land", id, e[2], e[4], e.slice(5, 7), { i: h.si, hops: e[7], x: e[8], y: e[9], pierce: ball?.pierce }]);
        } else {
          events.push(["land", id, e[2], e[4], ball?.contact?.id === id ? ball.contact.pos : this.pos[id] || e.slice(5, 7), ball]);
        }
      } else if (kind === "gone") events.push(["dust", shot.x, shot.y]);
    }
    return events;
  }
}
// 俯視桌面。車身和鍋蓋分開轉，砲管朝右。
const artPaint = (x, f, w = 0, c = INK) => { if (f) { x.fillStyle = f; x.fill(); } if (w) { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = "round"; x.stroke(); } };
const artBox = (x, X, Y, W, H, r, ...p) => { rr(x, X, Y, W, H, r); artPaint(x, ...p); };
const artOval = (x, X, Y, a, b, ...p) => { ell(x, X, Y, a, b); artPaint(x, ...p); };
const artLine = (x, x1, y1, x2, y2, w, c) => { x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); artPaint(x, null, w, c); };
const artGold = (x, h) => lg(x, 0, -h, 0, h, "#c56b12", "#fff7ac", GOLD, "#c5620c");
const floorS = map => sprite("tank:floor" + map, 880, 880, x => {
  const r = rng(133 + map), c = ["#edb775", "#b9d2b8", "#efb397"][map];
  x.fillStyle = shade(c, -.21); x.fillRect(-440, -440, 880, 880);
  for (let y = -440; y < 440; y += 80) {
    const w = map === 0 ? 320 : 80;
    for (let i = -440 - (!map && y % 160 === -40 ? 160 : 0); i < 440; i += w) {
      artBox(x, i + 1, y + 1, w - 2, 78, map ? 5 : 2, shade(c, r() * .14 - .02));
      artLine(x, i + 5, y + 4, i + w - 5, y + 4, 3, "#fff5cc66");
      if (!map) {
        for (let j = 0; j < 12; j++) {
          const a = i + r() * 216 + 7, b = y + r() * 60 + 10;
          x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + 44, b + r() * 12 - 6, a + r() * 88, b);
          artPaint(x, null, 1 + r() * 2, j % 3 ? "#99471a1c" : "#fff8c830");
        }
        const a = i + 40 + r() * 240, b = y + 20 + r() * 40;
        for (const s of [1, 1.5, 2]) artOval(x, a, b, 14 * s, 4 * s, null, 2, "#9d521321");
      } else if (map === 1) {
        x.save(); x.translate(i + 40, y + 40); x.rotate(Math.PI / 4);
        artBox(x, -10, -10, 20, 20, 3, "#4974655c", 3, "#f2ffe687"); x.restore();
      } else for (let j = 0; j < 15; j++) artOval(x, i + 5 + r() * 70, y + 5 + r() * 70, 1 + r() * 3, 1 + r() * 2, j % 2 ? "#94361b1a" : "#fff7e045");
    }
  }
  x.save(); x.globalAlpha = .16; x.rotate(-.14);
  const ink = map === 1 ? "#114836" : "#8c2512";
  for (const a of [114, 125]) artOval(x, 0, 0, a, a, null, a === 114 ? 4 : 9, ink);
  txt(x, "乾", 0, 7, 146, ink, { w: 900 });
  for (let i = 0; i < 4; i++) { x.rotate(Math.PI / 2); artBox(x, -12, -132, 24, 14, 3, ink); }
  x.restore(); x.fillStyle = rg(x, 0, -25, 255, 615, "#fff2cc16", "#6324082c"); x.fillRect(-440, -440, 880, 880);
}, 1.5);

const wallS = (k, map) => sprite("tank:wall" + k + ":" + map, 98, 104, x => {
  const box = k === 2, c = ["#784139", "#375959", "#7a3430"][map];
  artBox(x, -38, -32, 82, 81, 11, "#48170659");
  artBox(x, -38, -38, 76, 79, 8, box ? "#8e4313" : shade(c, -.43), 4);
  artBox(x, -38, -40, 76, 71, 8, box ? "#cc7023" : lg(x, -30, -40, 15, 36, shade(c, .16), c, shade(c, -.22)), 3);
  if (box) {
    artBox(x, -28, -30, 56, 52, 2, "#a04913", 3);
    for (let j = -26; j <= 10; j += 18) artBox(x, j, -28, 16, 48, 2, "#d8852b", 2, "#793008");
    for (const d of [-1, 1]) {
      artLine(x, -26, -4 - 23 * d, 26, -4 + 23 * d, 15, "#73340f");
      artLine(x, -26, -5 - 23 * d, 26, -5 + 23 * d, 10, "#ffc65a");
    }
    artBox(x, -33, -35, 66, 61, 4, null, 7, "#f7ac49");
  } else {
    artBox(x, -32, -34, 64, 59, 6, null, 3, shade(c, .3));
    artBox(x, -25, -27, 50, 45, 4, null, 3, shade(c, -.35));
    x.save(); x.translate(0, -5); x.rotate(Math.PI / 4);
    artBox(x, -11, -10, 22, 22, 2, shade(c, -.34)); artBox(x, -11, -13, 22, 22, 2, shade(c, .19)); x.restore();
    artOval(x, 0, -6, 5, 5, shade(c, -.35));
  }
  artLine(x, -28, -37, 28, -37, 3, "#fff8cd7d");
  for (const a of [-30, 30]) for (const b of [-32, 23]) artOval(x, a, b, 3, 3, box ? "#70300e" : "#daa45d", 1.5);
}, 2);

const hullS = c => sprite("tank:tread" + c, 72, 68, x => {
  for (const d of [-1, 1]) {
    const y = 19 * d;
    artBox(x, -28, y - 7, 56, 15, 7, "#352321", 4);
    for (let a = -22; a <= 22; a += 7.3) artBox(x, a - 2.5, y - 6, 5, 12, 2, lg(x, 0, y - 6, 0, y + 6, "#a89785", "#756861", "#42332c"));
  }
  x.beginPath(); x.moveTo(-25, -14); x.quadraticCurveTo(0, -22, 25, -14); x.lineTo(25, 14); x.quadraticCurveTo(0, 22, -25, 14); x.closePath();
  artPaint(x, lg(x, 0, -18, 0, 18, "#b54812", "#ffdc82", "#de8334", "#9e3e0a"), 3);
  for (const j of [-8, 2, 10]) artLine(x, -24, j, 24, j, 1.7, "#85410e");
  for (const d of [-1, 1]) {
    artBox(x, 20 * d - 3, -16, 6, 32, 2, artGold(x, 16), 2);
    artBox(x, -20, d * 18 - 4, 40, 8, 3, c, 2);
    artLine(x, -16, d * 18 - 2, 16, d * 18 - 2, 2, shade(c, .5));
    artOval(x, 26, d * 11, 3, 3, "#fffa9b", 1.8);
  }
});
const turretS = c => sprite("tank:pan" + c, 98, 60, x => {
  artOval(x, 1, 4, 21, 19, "#240b0788");
  artBox(x, 8, -7, 33, 14, 4, lg(x, 0, -7, 0, 7, shade(c, -.3), shade(c, .6), c, shade(c, -.5)), 3.5);
  artBox(x, 32, -9, 10, 18, 2, artGold(x, 9), 3);
  artOval(x, 41, 0, 4, 9, "#e88a1c", 2); artOval(x, 42, 0, 2, 6, INK);
  artBox(x, -29, -4, 14, 8, 3, c, 2.8);
  artOval(x, 0, 0, 20, 20, lg(x, -13, -16, 12, 17, "#fff8dc", "#778792", "#dbe9e6", "#575458"), 3.6);
  artOval(x, 0, 0, 16, 16, rg(x, -5, -7, 1, 22, shade(c, .55), c, shade(c, -.45)), 2.2);
  x.beginPath(); x.arc(0, 0, 13, 3.55, 4.66); artPaint(x, null, 3, "#fff9ddc9");
  artOval(x, 0, 1, 9, 9, INK); put(x, capS(), 0, 0, .56);
});
const ballS = pierce => sprite("tank:glass" + !!pierce, 28, 28, x => {
  const c = pierce ? "#ff7727" : "#12dcf4";
  artOval(x, 0, 0, 10.5, 10.5, rg(x, -4, -5, 1, 16, "#fafff1", c, pierce ? "#a71204" : "#005388", "#ffffc7"), 2.6);
  x.beginPath(); x.moveTo(-7, 4); x.quadraticCurveTo(0, -7, 7, -4); x.quadraticCurveTo(3, 5, -7, 4); artPaint(x, pierce ? GOLD : "#ffffdc");
  artOval(x, -4, -5, 3, 2.5, "#fff"); artOval(x, 4, 5, 2, 1.5, "#fff");
});
const itemS = k => sprite("tank:item" + k, 62, 62, x => {
  if (k === 1) {
    for (const [X, Y] of [[-12, 9], [12, 9], [0, -11]]) put(x, ballS(false), X, Y, 1.1);
  } else if (k === 2) {
    x.rotate(-.57);
    for (const j of [-15, -3]) artBox(x, j, -18, 10, 36, 3, "#b3c4c3", 3);
    for (const j of [-14, -5, 4, 13]) artLine(x, -14, j, 6, j, 2, "#564e46");
    for (const j of [-5, 4]) artLine(x, -24, j, 15, j, 5, INK);
    artBox(x, -25, -4, 41, 7, 3, GOLD); put(x, ballS(true), 15, 0, 1.08);
  } else if (k === 3) {
    for (const inner of [false, true]) {
      if (inner) x.scale(.75, .75);
      x.beginPath(); x.moveTo(0, -24); x.lineTo(21, -16); x.quadraticCurveTo(23, 15, 0, 25); x.quadraticCurveTo(-23, 15, -21, -16); x.closePath();
      artPaint(x, inner ? null : lg(x, -19, -12, 16, 13, "#d0fff1", "#2cc4ef", "#0867bd"), 4, inner ? CREAM : INK);
    }
    artLine(x, 0, -20, 0, 18, 4, CREAM);
  } else if (k === 4) {
    for (let i = 0; i < 8; i++) { x.rotate(Math.PI / 4); artBox(x, -4, -25, 8, 12, 2, "#6f7277", 3); }
    artOval(x, 0, 0, 19, 19, rg(x, -7, -10, 2, 22, "#9bb3bd", "#444556", "#201816"), 3.5);
    artOval(x, 0, -1, 11, 11, RED, 3); artOval(x, -3, -5, 4, 3, "#ffcc94");
  } else {
    x.rotate(-.68); x.beginPath(); x.moveTo(-26, 5); x.quadraticCurveTo(-23, -15, -6, -11); x.quadraticCurveTo(4, -16, 12, -8); x.lineTo(26, -9); x.quadraticCurveTo(25, 12, 9, 10); x.quadraticCurveTo(-1, 16, -13, 10); x.closePath();
    artPaint(x, "#45991c", 3.3);
    for (let i = -1; i <= 1; i++) artOval(x, i * 13, i * i - 2, 6, 7, "#b6eb4c", 1.7, "#236c15");
  }
});

const BLUE = "#2785d6", COLORS = [BLUE, "#ed3c24", "#26995a", "#f99d26", "#137b89", "#e95e83", "#8f5637", "#97ae24", "#f66919", "#53b7bb", "#7086ba", "#606c7a"];
const words = (x, t, X, Y, s, c = CREAM, scale = 1) => label(x, String(t), X, Y, s, c, { f: BODY, w: 900, o: INK, lw: Math.max(3, s * .17) }, scale);
const short = (t, n = 4) => [...t].slice(0, n).join("");
const plank = () => sprite("tank:wood", 256, 192, x => {
  const r = rng(32);
  for (let y = -96; y < 96; y += 48) {
    artBox(x, -128, y, 256, 48, 0, lg(x, 0, y, 0, y + 48, "#653421", "#49201b", "#381612"));
    artLine(x, -128, y + 1, 128, y + 1, 2, "#2a100d");
    artLine(x, -128, y + 3, 128, y + 3, 1, "#9d4f29");
    for (let j = 0; j < 19; j++) {
      const a = r() * 256 - 128, b = r() * 42 + y + 4;
      artLine(x, a, b, a + 10 + r() * 94, b - r() * 1.5, 1 + r() * 2, j % 2 ? "#1b090928" : "#f8b3480e");
    }
  }
}, 1.5);
const signS = () => sprite("tank:sign", 222, 65, x => {
  artBox(x, -105, -22, 210, 50, 10, "#631d12", 5);
  artBox(x, -105, -26, 210, 48, 9, lg(x, 0, -25, 0, 22, "#ef4b28", "#bd170e"), 3);
  artBox(x, -99, -21, 198, 38, 6, null, 2, "#ffce6e");
  for (const d of [-1, 1]) { put(x, capS(), d * 84, -2, .68, d * .22); }
  txt(x, "酒桶坦克", 0, 0, 31, "#fff2be", { o: "#60170d", lw: 4, w: 900 });
});
const stickS = (c, knob) => sprite("tank:stick" + c + knob, 134, 140, x => {
  if (!knob) {
    artOval(x, 0, 6, 63, 61, "#180a07", 3);
    artOval(x, 0, 0, 63, 62, artGold(x, 65), 4);
    artOval(x, 0, 0, 56, 55, rg(x, 0, 4, 2, 58, "#7f4230", "#230f0a"), 3);
    for (let i = 0; i < 4; i++) {
      x.rotate(TAU / 4);
      artLine(x, -6, -43, 0, -49, 3, "#edc583"); artLine(x, 0, -49, 6, -43, 3, "#edc583");
      artOval(x, 42, 42, 2.6, "#73320c");
    }
  } else {
    artOval(x, 0, 5, 37, 37, shade(c, -.43), 4);
    artOval(x, 0, -2, 37, 36, rg(x, -11, -22, 0, 57, shade(c, .46), c, shade(c, -.23)), 3);
    artOval(x, 0, -2, 31, 30, null, 2, "#fff5c899");
    x.beginPath(); x.arc(0, -2, 33, 3.8, 4.9); artPaint(x, null, 3, "#fff8d4b3");
  }
});
const scorchS = () => sprite("tank:scorch", 126, 126, x => {
  const r = rng(49);
  for (let j = 0; j < 19; j++) { x.rotate(2.4); artOval(x, r() * 42, 0, 13 + r() * 7, 4 + r() * 9, "#3a180d72"); }
  artOval(x, 0, 0, 48, 48, rg(x, 0, 0, 6, 48, "#20100cef", "#50241300"));
});
const flameS = () => sprite("tank:fire", 58, 74, x => {
  for (const c of ["#dc3515", "#ffb01b", "#fff3a3"]) {
    x.beginPath(); x.moveTo(-22, 29); x.quadraticCurveTo(-30, 14, -15, -14); x.quadraticCurveTo(-10, 6, 2, -34);
    x.quadraticCurveTo(28, -5, 22, 28); x.closePath(); artPaint(x, c); x.scale(.66, .7); x.translate(0, 11);
  }
});
function layout(W, H) {
  const wide = W / H > 1.45, size = wide ? Math.min(H - 32, W - 262) : Math.min(W - 32, H * .54);
  const left = (W - size) / 2, top = wide ? (H - size) / 2 : (H - size) * .42;
  return { wide, size, left, top, z: size / G.W, bottom: top + size };
}
function board(x, v, W, H) {
  for (let j = 0; j < H; j += 192) for (let i = 0; i < W; i += 256) put(x, plank(), i + 128, j + 96);
  const { size, top, left } = v;
  artBox(x, left - 14, top - 11, size + 28, size + 30, 16, "#210e0c");
  artBox(x, left - 13, top - 13, size + 26, size + 26, 14, "#a62115", 4);
  artBox(x, left - 9, top - 9, size + 18, size + 18, 10, "#632313", 3, "#ffca59");
  for (const a of [left - 7, left + size + 7]) for (const b of [top - 7, top + size + 7]) artOval(x, a, b, 3.7, 3.7, GOLD, 1.5);
}
function flames(x, margin, t) {
  if (margin <= 0) return;
  x.save(); x.beginPath(); x.rect(0, 0, G.W, G.W); x.clip(); x.translate(440, 440);
  for (let i = 0; i < 4; i++) {
    x.rotate(TAU / 4);
    x.fillStyle = "#b62614ad"; x.fillRect(-440, 440 - margin, 880, margin);
    const n = Math.ceil((880 - margin * 2) / 37);
    for (let j = 0; j < n; j++) put(x, flameS(), (j - n / 2 + .5) * 37, 458 - margin + 5 * Math.sin(t * 13 + j), 1 + .23 * Math.sin(j * 7 + t * 17));
  }
  x.restore();
}
function guide(x, client, a, t, names) {
  const p = client.walk, power = client.my[9], s = G.marble(p.x, p.y, a, power);
  x.save(); x.beginPath(); x.moveTo(s.x, s.y);
  for (let i = 0; i < 425; i++) {
    const hops = s.hops, stop = G.fly(s, 1 / 120, client.grid);
    if (stop || s.hops !== hops) x.lineTo(s.x, s.y);
    if (stop) break;
  }
  x.setLineDash([14, 11]); x.lineDashOffset = -t * 65; artPaint(x, null, 9, "#411e18dd"); artPaint(x, null, 5, "#fff6b5"); x.restore();
  names.push({x:s.x,y:s.y,w:28,h:28});
  artOval(x, s.x, s.y, 24, 24, null, 10, INK);
  artOval(x, s.x, s.y, 24, 24, null, 6, GOLD);
  artOval(x, s.x, s.y, 9, 9, RED, 4, CREAM);
}
function drawTank(x, pos, c, body, a, phase, kick, shield, mine, who, crowded) {
  const [X, Y] = pos;
  artOval(x, X, Y + 10, 34, 27, "#2c0c0773");
  artOval(x, X, Y, 34, 34, null, mine ? 7 : 4, mine ? "#fffad8" : c);
  if (shield) {
    artOval(x, X, Y, 41, 41, "#4ae6fc42", 5, "#007eab");
    artOval(x, X, Y, 39, 39, null, 3, "#bcffff");
  }
  x.save(); x.translate(X, Y - 2 - Math.sin(phase) * 1.5);
  if (crowded) x.scale(1.08, 1.08);
  x.scale(1 + kick * .12, 1 - kick * .13); put(x, hullS(c), 0, 0, 1, body);
  const kx = -Math.cos(a) * kick * 6, ky = -Math.sin(a) * kick * 6;
  put(x, turretS(c), kx, ky, 1, a); who?.draw(x, kx * .5, ky * .5 + 9, 100, { a });
  x.restore();
}

export function tank(e) {
  const placeTag = tagLayout();
  const fx = e.fx, me = e.me, net = new TankClient(me), keys = {}, scars = [], tosses = [], bits = [], kick = {};
  const names = [], contact = [];
  const send = m => e.sess.live(m), raw = id => e.c.raw(id), team = i => teamName(e.c.S, i);
  let joy, aim, mouse, t = 0, v, rd, toast, face = 0, rec = 0, follow;
  for (const id of [...(e.g.order || []), ...Object.keys(e.g.cpu || {})]) e.who?.(id, "bust"); // 倒數時先把每個人的圖備好
  const color = id => e.g.A ? COLORS[net.rows[id][10]] : id === me ? GOLD : COLORS[net.rows[id][10] % COLORS.length];
  const pt = event => { const r = e.el.getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  const aimAngle = () => {
    if (mouse && (!aim || aim.mouse) && net.walk) return Math.atan2(mouse[1] - v.top - net.walk.y * v.z, mouse[0] - v.left - net.walk.x * v.z);
    if (aim && Math.hypot(aim.x - aim.x0, aim.y - aim.y0) > 10) return Math.atan2(aim.y - aim.y0, aim.x - aim.x0);
    return null;
  };
  e.on("pointerdown", event => {
    if (!v || !net.my || !e.live() || net.last.pause || net.last.end) return;
    event.preventDefault(); const [x, y] = pt(event);
    if (x < 60 && y < 60) return;
    if (net.my[6]) {
      if (!net.fallen[me] || net.my[13] !== 0 || x < v.left || x > v.left + v.size || y < v.top || y > v.bottom) return;
      send({ k: "bean", rd, x: (x - v.left) / v.size, y: (y - v.top) / v.size }); buzz(12); sfx("throw"); return;
    }
    try { e.el.setPointerCapture(event.pointerId); } catch {}
    const p = { id: event.pointerId, x, y, x0: x, y0: y, mouse: event.pointerType === "mouse" };
    mouse = p.mouse ? [x, y] : null;
    if (!p.mouse && x < e.W / 2) joy ??= p; else aim ??= p;
  });
  function move(event) {
    const [x, y] = pt(event);
    if (event.pointerType === "mouse") mouse = [x, y];
    for (const p of [joy, aim]) if (p?.id === event.pointerId) {
      p.x = x; p.y = y;
      const d = Math.hypot(x - p.x0, y - p.y0);
      if (p === joy && d > 42) { p.x0 = x - (x - p.x0) * 42 / d; p.y0 = y - (y - p.y0) * 42 / d; }
    }
  }
  function flash(id, a) {
    const p = net.pos[id]; if (!p) return;
    kick[id] = 1; sfx("cap");
    fx.burst(p[0] + Math.cos(a) * 44, p[1] + Math.sin(a) * 44, 7, { c: [CREAM, GOLD], a, w: 1.2, s: 8, v: 220, l: .15 });
  }
  function release(event) {
    if (joy?.id === event.pointerId) joy = null;
    if (aim?.id !== event.pointerId) return;
    if (event.type === "pointerup" && e.live()) {
      move(event); const m = net.shoot(aimAngle(), performance.now());
      if (m) { face = m.a; rec = .38; send(m); flash(me, face); buzz(14); fx.shake(4); }
      else sfx("tick");
    }
    aim = null;
  }
  e.on("pointermove", move); for (const k of ["pointerup", "lostpointercapture", "pointercancel"]) e.on(k, release);
  const key = event => { if (!e.see) keys[event.code] = event.type === "keydown"; };
  const blur = () => { for (const k in keys) keys[k] = false; mouse = joy = aim = null; };
  addEventListener("keydown", key); addEventListener("keyup", key); addEventListener("blur", blur);
  function event([k, id, by, why, p, shot, , , n]) {
    if (k === "s" && !n) flash(by, shot);
    if (k === "box") {
      const X = (id % G.N + .5) * G.CELL, Y = (Math.floor(id / G.N) + .5) * G.CELL;
      fx.burst(X, Y, 19, { k: "bit", c: ["#7c380e", "#faaa34", CREAM], s: 19, l: .52, v: 370, g: 400 }); sfx("crash");
    }
    if (k === "dust") fx.burst(id, by, 6, { c: ["#c3faff", "#fff"], v: 120, l: .2 });
    if (k === "lob") tosses.push({ x: by, y: why, at: t });
    if (k === "pop") { fx.ring(id, by, 105, "#cbff48", .32, 12); fx.burst(id, by, 12, { c: "#71ce29", v: 300, s: 13 }); sfx("squish"); }
    if (k === "item") {
      fx.ring(why, p, 62, GOLD, .27, 10);
      if (id === me) { toast = { t: t + 1.1, text: by === 4 ? "地雷埋好了" : G.ITEMS[by] }; buzz(22); sfx("coin"); }
    }
    if (k !== "land") return;
    const [X, Y] = p;
    if (shot && shot.contact?.id !== id) contact.push({ id, p, shot });
    if (why === "guard") { fx.ring(X, Y, 88, "#7df9ff", .3, 12); fx.burst(X, Y, 14, { k: "tri", c: "#bcffff" }); sfx("clink"); return; }
    scars.push(p);
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * TAU, d = 100 + Math.random() * 180;
      bits.push({ x: X, y: Y, vx: Math.cos(a) * d, vy: Math.sin(a) * d, at: t, s: i ? capS() : turretS(color(id)), a });
    }
    fx.burst(X, Y, 29, { c: [CREAM, GOLD, "#ff7026", RED], v: 480, s: 14, l: .46 });
    fx.burst(X, Y, 10, { k: "smoke", c: "#432618", v: 193, s: 28, l: .62 });
    fx.ring(X, Y, 110, CREAM, .3, 16); sfx("boom");
    const mine = id === me || by === me; fx.shake(mine ? 17 : 6); fx.stop = mine ? .085 : .036;
    if (id === me) { follow = by; buzz([48, 22, 64]); } else if (by === me) e.feel?.score();
    if (id === me) { aim = joy = null; toast = { t: t + 1.45, text: by === me ? "轟到自己啦" : why === "fire" ? "烤焦了" : why === "mine" ? "踩到地雷" : "爆車啦" }; }
    else if (by === me) toast = { t: t + 1.3, text: "擊破" + short(raw(id)) };
  }
  // 同一張底圖重用到換場、木箱破掉或螢幕轉向，避免把每一座迷宮留在 sprite 快取。
  const table = document.createElement("canvas");
  let prevGrid, prevMap, prevW, prevH;
  function backdrop(x, W, H) {
    const map = net.show?.map ?? e.g.map, grid = net.grid;
    if (prevGrid !== grid || prevMap !== map || prevW !== W || prevH !== H || table.width !== x.canvas.width || table.height !== x.canvas.height) {
      prevGrid = grid; prevMap = map; prevW = W; prevH = H;
      table.width = x.canvas.width; table.height = x.canvas.height;
      const ctx = table.getContext("2d"); ctx.scale(table.width / W, table.height / H); board(ctx, v, W, H);
      ctx.translate(v.left, v.top); ctx.scale(v.z, v.z); put(ctx, floorS(map), 440, 440);
      if (grid) for (let j = 0; j < grid.length; j++) if (grid[j]) put(ctx, wallS(grid[j], map), (j % G.N + .5) * G.CELL, (Math.floor(j / G.N) + .5) * G.CELL);
    }
    x.drawImage(table, 0, 0, W, H);
  }
  function scene(x, m) {
    const a = aimAngle(), mine = net.my && net.pos[me] && !net.fallen[me];
    // 爆車後跟著擊破自己的車，保留整張地圖讓人丟毛豆。
    if (mine) follow = null;
    else if (!follow || net.fallen[follow] || !net.pos[follow]) follow = net.ids.find(id => !net.fallen[id] && net.pos[id]);
    x.save(); x.translate(v.left, v.top); x.scale(v.z, v.z);
    for (const [X, Y] of scars) put(x, scorchS(), X, Y);
    for (const [X, Y, k, born] of m.items) {
      const f = clamp((m.time - born) / .32, 0, 1);
      artOval(x, X, Y + 10, 26, 15, "#59270669", 4, GOLD); put(x, itemS(k), X, Y - 5 - (1 - f) * 70 + Math.sin(t * 5 + X) * 4, 1 + Math.sin(f * Math.PI) * .24);
    }
    for (const [X, Y, id, wait] of m.mines) {
      artOval(x, X, Y, 23, 23, color(id)); put(x, itemS(4), X, Y, .78, 0, wait > 0 ? .55 : .94 + Math.sin(t * 13) * .06);
    }
    flames(x, m.fire, t);
    for (const id of net.ids) {
      const p = net.pos[id]; if (!p || net.fallen[id]) continue;
      const q = net.rows[id], u = net.angles[id], own = id === me;
      const aimA = own ? a ?? (aim ? net.aim() : rec > 0 ? face : u[1]) : u[0];
      const shield = q[7] || net.wait.some(h => h.v[1] === id && h.v[4] === "guard") || net.shots.hits.some(h => h.id === id && !h.land && h.data[4] === "guard");
      drawTank(x, p, color(id), u[1], aimA, t * 10 + q[10], kick[id] || 0, shield, own, e.who?.(id, "bust"), net.ids.length >= 8);
    }
    // 四角標出自己的車，砲彈仍畫在最上層。
    if (mine || follow) {
      const [X,Y] = net.pos[mine ? me : follow];
      if (mine) e.locate?.(X,Y,28);
      x.save(); x.translate(X,Y);
      for (let i=0; i<4; i++) {
        x.beginPath(); x.moveTo(18,34); x.lineTo(34,34); x.lineTo(34,18);
        x.lineWidth = 10; x.strokeStyle = INK; x.stroke();
        x.lineWidth = 6; x.strokeStyle = mine ? GOLD : CREAM; x.stroke(); x.rotate(Math.PI/2);
      }
      x.restore();
    }
    names.length = 0;
    if (mine && aim && !m.pause && !m.end) {
      const count = net.my[9] === 1 ? net.ammo : 1;
      for (let j = 0; j < count; j++) guide(x, net, G.spread(a ?? net.aim(), j), fx.calm ? 0 : t, names);
    }
    for (const s of net.shots.L) if (s.mine || s.lag !== undefined) {
      names.push({ x:s.x, y:s.y, w:16, h:16 });
      if (s.hops !== (s.bounced || 0)) { s.bounced = s.hops; sfx("ding"); fx.burst(s.x, s.y, 6, { c: CREAM, l: .2 }); }
      artLine(x, s.x, s.y, s.x - s.vx * .075, s.y - s.vy * .075, 8, "#fffbe2ad");
      artOval(x, s.x, s.y + 10, 11, 6, "#29100c70"); put(x, ballS(s.pierce), s.x, s.y, 1.1, t * 10);
    }
    for (let i = tosses.length - 1; i >= 0; i--) {
      const o = tosses[i], f = (t - o.at) / .36;
      if (f > 1) { tosses.splice(i, 1); continue; }
      artOval(x, o.x, o.y, 105, 105, "#bada4922", 4, "#78b937"); put(x, itemS(5), lerp(o.x > 440 ? 880 : 0, o.x, f), o.y - Math.sin(f * Math.PI) * 140, 1.2, f * 10);
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const o = bits[i], f = (t - o.at) / .64;
      if (f > 1) { bits.splice(i, 1); continue; }
      put(x, o.s, o.x + o.vx * f * .55, o.y + o.vy * f * .55 - Math.sin(f * Math.PI) * 85, 1 - f * .7, o.a + f * 12, 1 - f ** 4);
    }
    fx.draw(x);
    // 即使這一格就爆，也要畫出車與彈珠接觸的瞬間。
    for (const { id, p, shot } of contact) {
      const u = net.angles[id];
      if (net.fallen[id]) drawTank(x, p, color(id), u[1], u[0], 0, 1, false, id === me, e.who?.(id, "bust"));
      names.push({ x:shot.x, y:shot.y, w:18, h:18 });
      put(x, ballS(shot.pierce), shot.x, shot.y, 1.25);
    }
    contact.length = 0; x.restore();
    const z = clamp(v.z / .44, .9, 1.45);
    const crowded = net.ids.length >= 8;
    for (const id of net.ids) {
      const p = net.pos[id];
      // 車手頭頂比砲塔高，十人局還會放大車身。
      if (p && !net.fallen[id]) names.push({ x:p[0], y:p[1]-12, w:45, h:57 });
    }
    const priority = follow || (aim || rec>0 ? net.aimId : null);
    for (const id of new Set([me, priority, ...net.ids])) {
      if (id == null) continue;
      const p = net.pos[id]; if (!p || net.fallen[id]) continue;
      const own = id === me, name = own ? "你" : short(raw(id), 3);
      const size = e.tv ? 24/z : own ? 15 : crowded ? 11 : 12, k = z/v.z;
      const dy = Math.max(62, 47 + (size/2+4)*k);
      const tag = placeTag(id,names, G.W, G.W, p[0], p[1], ([...name].length*size/2+4)*k, (size/2+4)*k, [-dy-24,dy,-dy-62,dy+38],true);
      if (e.g.A || !tag) teamMark(x,v.left+p[0]*v.z,v.top+p[1]*v.z,e.g.A?net.rows[id][10]:-1,5, color(id));
      if (!tag && !own) continue;
      if (own) {
        const a = v.left + (tag ? tag.x : clamp(p[0], 16*k, G.W-16*k))*v.z;
        const b = v.top + (tag ? tag.y : p[1] + (p[1] < G.W/2 ? 52 : -52))*v.z;
        artBox(x, a-13*z, b-10*z, 26*z, 20*z, 7*z, GOLD);
        label(x, name, a, b, 15, INK, { f: BODY, w: 900 }, z);
        continue;
      }
      x.globalAlpha = crowded && !e.tv ? .8 : 1;
      words(x, name, v.left+tag.x*v.z, v.top+tag.y*v.z, size, id === follow ? GOLD : CREAM, z);
      x.globalAlpha = 1;
    }
  }
  function hud(x, m, W, H) {
    const { wide, left, top, bottom } = v, z = wide ? Math.min(1.55, H / 390, (left - 20) / 137) : Math.min(W / 390, top / 164);
    const L = left / 2 - 5, R = W - L, mid = W / 2, y = wide ? H - 99 * z : bottom + (H - bottom) * .51;
    if (wide) put(x, signS(), R, 34 * z, .64 * z);
    else put(x, signS(), mid, top * .215, z);
    if (!m) return;
    const rows = m.b, fell = net.my && net.fallen[me], watch = e.see || !net.my, win = m.win;
    const points = net.wait.length || net.shots.hits.some(h => !h.land) ? net.before || m.sc : (net.before = m.sc);
    const lead = rows.reduce((a, b) => points[a[10]] > points[b[10]] ? a : b);
    const title = i => e.g.A ? short(team(i)) : short(raw(rows.find(b => b[10] === i)[0]));
    const first = e.g.A ? 0 : net.my?.[10] ?? lead[10];
    const second = e.g.A ? 1 : rows.reduce((q, b) => b[10] !== first && (!q || points[b[10]] > points[q[10]]) ? b : q, null)?.[10];
    const score = (i, X, Y) => {
      if (i === undefined) return;
      const id = rows.find(q => q[10] === i)[0], c = color(id);
      x.save(); x.translate(X, Y); x.scale(z, z);
      artBox(x, -58, -22, 116, 50, 13, "#26130f", 2);
      artBox(x, -57, -26, 114, 50, 11, shade(c, -.48), 2);
      artBox(x, -54, -23, 108, 29, 8, c);
      words(x, !e.g.A && id === me ? "你" : title(i), 0, -8, 17);
      const goal = m.goal || 3;
      for (let j = 0; j < goal; j++) {
        const a = (j - (goal - 1) / 2) * 24;
        artOval(x, a, 15, 7, 7, "#240c09", 1, "#ffe9af99"); if (j < points[i]) put(x, capS(), a, 14, .62);
      }
      x.restore();
    };
    const remain = Math.max(0, Math.ceil(Math.min(m.limit - m.time, m.l)));
    e.feel?.clock(remain);
    const timer = (X, Y) => {
      words(x, "第 " + rd + " 回合", X, Y - 26 * z, 15, GOLD, z);
      words(x, remain + " 秒", X, Y + 2 * z, 28, remain < 5 ? "#ff8057" : CREAM, z);
      words(x, m.fire ? "快往裡跑" : m.goal === 4 ? "先拿四分" : "先拿三分", X, Y + 31 * z, 14, m.fire ? "#ffab4e" : CREAM, z);
    };
    if (wide) { timer(L, 105 * z); score(first, L, 187 * z); score(second, R, 187 * z); }
    else { score(first, mid - 119 * z, top * .64); score(second, mid + 119 * z, top * .64); timer(mid, top * .64); }
    const text = fell ? "爆車，" + (net.my[13] < 0 ? "毛豆丟完了" : net.my[13] > 0 ? Math.ceil(net.my[13]) + " 秒後丟毛豆" : "點場地丟毛豆") : watch ? "觀戰中" : toast?.t > t ? toast.text : G.ITEMS[net.my[9]] || (net.my[7] ? "護盾" : "彈珠");
    const cx = wide ? R : mid, cy = wide ? 104 * z : y;
    if (wide && watch && H >= 480 && rows.length <= 12) {
      words(x, "剩 " + rows.filter(q => !net.fallen[q[0]]).length + " 台", R, cy, 19, CREAM, z);
      const lists = e.g.A ? [rows.filter(q => !q[10]), rows.filter(q => q[10])] : [rows.slice(0, 6), rows.slice(6)];
      for (let side = 0; side < 2; side++) {
        const col = lists[side], line = Math.min(34 * z, (H - 236 * z - (e.sess.screen ? 104 : 8)) / Math.max(1, col.length - .5));
        for (let j = 0; j < col.length; j++) {
          const q = col[j], id = q[0], X = side ? R : L, Y = 236 * z + j * line;
          x.save(); if (net.fallen[id]) x.globalAlpha = .55;
          put(x, net.fallen[id] ? scorchS() : hullS(color(id)), X - 48 * z, Y, z * (net.fallen[id] ? .21 : .36));
          words(x, short(raw(id)), X - 4 * z, Y, 14, CREAM, z);
          words(x, e.g.A ? "擊破 " + q[8] : points[q[10]] + " 分", X + 46 * z, Y, 12, GOLD, z);
          x.restore();
        }
      }
    } else if (!watch && !fell) {
      const stick = (q, X, c, name, sub) => {
        const dx = q && !q.mouse ? q.x - q.x0 : 0, dy = q && !q.mouse ? q.y - q.y0 : 0, k = Math.min(.57, 26 / (Math.hypot(dx, dy) || 1)) * z;
        put(x, stickS(c, false), X, y, z); put(x, stickS(c, true), X + dx * k, y + dy * k, z * (q ? .91 : 1));
        words(x, name, X + dx * k, y + dy * k - z, 24, CREAM, z);
        if (e.feel?.hintAlpha) {
          x.globalAlpha = e.feel.hintAlpha;
          words(x, sub, X, y + 82 * z, 15, "#ffe3aa", z);
          x.globalAlpha = 1;
        }
      };
      const d = wide ? L : mid - 116 * z;
      stick(joy, d, "#f4b33c", "走", "拖著走"); stick(aim, W - d, "#eb3924", "射", "放開射");
      for (let j = 0; j < 3; j++) {
        const X = cx + (j - 1) * 27 * z; artOval(x, X, cy - 10 * z, 12 * z, 12 * z, "#1b0906", 2, "#af7341");
        if (j < net.ammo) put(x, ballS(net.my[9] === 2), X, cy - 10 * z, z);
      }
      words(x, text, cx, cy + 20 * z, 15, GOLD, z * Math.min(1, 5 / text.length));
    } else {
      const Y = wide ? y - 12 * z : y - 8 * z;
      const left = "剩 " + rows.filter(q => !net.fallen[q[0]]).length + " 台";
      const target = follow ? "看 " + short(raw(follow)) : "觀戰中";
      if (wide) {
        put(x, fell ? itemS(5) : capS(), L, Y - 26 * z, 1.15 * z);
        words(x, text, L, Y + 22 * z, 16, GOLD, z);
        words(x, left, cx, cy, 19, CREAM, z);
        words(x, target, R, y, 16, CREAM, z);
      } else {
        artBox(x, mid - 155*z, y - 47*z, 310*z, 94*z, 14, "#331510", 2, "#d89948");
        put(x, fell ? itemS(5) : capS(), mid - 119*z, y, 1.12*z);
        words(x, text, mid + 23*z, y - 17*z, 20, GOLD, z);
        words(x, remain+" 秒　"+left+"　"+target, mid + 23*z, y + 18*z, 16, CREAM, z);
      }
      if (wide && fell && toast?.t > t) words(x, toast.text, R, y + 32 * z, 16, GOLD, z);
    }
    if ((m.pause || m.end) && !net.wait.length && !net.shots.hits.some(h => !h.land)) {
      const msg = m.end && !m.l ? "時間到" : win < 0 ? "這回合平手" : title(win) + (m.end ? "贏了" : "得一分");
      artBox(x, mid - 143 * z, top + v.size / 2 - 32 * z, 286 * z, 64 * z, 14, "#922218f2", 4, GOLD);
      words(x, msg, mid, top + v.size / 2, 30, CREAM, z);
    }
  }
  return {
    off: [e.sess.on("back", () => { net.rejoin = true; }), e.sess.on("w", m => { if (m.k === "tank") net.push(m, performance.now()); })],
    end() { removeEventListener("keydown", key); removeEventListener("keyup", key); removeEventListener("blur", blur); },
    step(x, dt, W, H) {
      const now = performance.now(), rt = e.raw || dt; t += dt; rec -= dt; v = layout(W, H);
      if (rd !== net.last?.rd) {
        if (rd) { sfx("go"); buzz(18); }
        rd = net.last.rd; aim = null; scars.length = tosses.length = bits.length = 0; toast = null;
        fx.p.length = 0; fx.t.length = 0;
      }
      for (const id in kick) kick[id] = Math.max(0, kick[id] - dt * 7);
      let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      let my = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
      if (joy) { mx += (joy.x - joy.x0) / 42; my += (joy.y - joy.y0) / 42; }
      const d = Math.hypot(mx, my), k = d < .15 || !e.live() ? 0 : 1 / Math.max(d, 1);
      for (const ev of net.frame(now, rt, mx * k, my * k, send)) event(ev);
      const off = fx.off(); x.save(); x.translate(...off); backdrop(x, W, H);
      if (net.show) scene(x, net.show);
      x.restore(); hud(x, net.show, W, H);
    }
  };
}
