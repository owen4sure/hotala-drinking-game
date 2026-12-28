// 躲避球。手機和模擬網路共用這段播放、預測與出手，畫筆只看已經播到的狀態。
import { TAU, clamp, lerp, rng, sprite, put, shade, rr, ell, lg, rg, txt, label, BODY } from "./fx.js";
import { Playout, between, Walker, Crowd, Shots } from "./sync.js";
import { poseS } from "./arcade.js";
import { sfx, buzz, pauseBand } from "./audio.js";
import { teamName } from "../shared/engine.js";
import * as D from "../shared/dodge.js";

export class DodgeSync {
  constructor(me, team, map, send) {
    this.me = me; this.team = team; this.map = map; this.send = m => send({ ...m, rd: this.latest.rd, r: this.latest.r });
    this.play = new Playout(); this.tag = 0; this.buf = []; this.ids = []; this.players = {};
    this.pos = id => { const p = this.players[id]; return p && !p.away && (p.hp || this.shots.dying(id)) ? p.xy : null; };
    this.foe = (o, id, s) => {
      const p = this.players[id], q = p?.latest;
      return this.players[o]?.tm !== p?.tm && (!s || q?.[4] && !q[6] && !q[7] && !q[21] && !(id === this.me && this.P.b.dash));
    };
    this.fly = (s, dt) => D.fly(s, dt, s.k === 2 && this.closest(s, this.players[s.o]?.tm));
  }
  closest(b, tm) {
    let best, d = Infinity;
    for (const id of this.ids) {
      const p = this.players[id]; if (p.tm === tm || !p.hp || p.away) continue;
      const r = (p.x - b.x) ** 2 + (p.y - b.y) ** 2; if (r < d) { best = p; d = r; }
    }
    return best;
  }
  push(m, now) {
    if (this.latest && m.at <= this.latest.at) return;
    this.stepped ??= now;
    const fresh = !this.latest || this.latest.rd !== m.rd || m.r !== this.latest.r || this.rejoin || m.at - this.latest.at > 500 || now - this.play.last > 1500;
    if (fresh) {
      this.rejoin = false; this.seq = 0; this.prevMine = null; this.defendUntil = 0; this.buf.length = 0; this.crowd = new Crowd(); this.shots = new Shots(this.me, this.fly, D.R);
      this.ids = m.b.map(q => q[0]); this.players = {}; this.pending = 0; this.P = null; this.charging = false;
      for (const q of m.b) {
        const [id, x, y, a, hp] = q;
        this.players[id] = { id, x, y, a, xy: [x, y], hp, score: q[8], tm: q[10], f: q[9], vx: 0, vy: 0, ph: 0, hit: 0, seq: 0, row: q };
        if (id === this.me) {
          this.P = new Walker(q);
          Object.assign(this.P.b, { team: this.team, map: this.map, tm: q[10], home: q[22], hp, guard: 0, stun: 0, ice: 0 });
        }
      }
    }
    this.latest = m; this.play.push(m.at, now); this.buf.push(m); if (this.buf.length > 40) this.buf.shift();
    this.my = m.b.find(b => b[0] === this.me);
    // 剛進場或恢復連線時，可能漏了出手訊息。從快照接手還在飛的球。
    for (const q of m.b) this.players[q[0]].latest = q;
    if (!fresh) for (const v of m.e) {
      if (v[0] === "s") {
        const [, i, o, k, x, y, a, tag, power, side] = v;
        D.volley(k, x, y, a, power).forEach((s, n) => {
          const mine = o === this.me && this.shots.find(q => q.mine && q.tag === tag && q.n === n);
          if (mine) { this.shots.link(i + n, tag, n); mine.fire = s.fire; mine.range = s.range; mine.vx = s.vx; mine.vy = s.vy; }
          else this.shots.add(Object.assign(s, { i: i + n, o, side }), m.at);
        });
      } else if (v[0] === "x") this.shots.end(v[1], v[2], v[3]);
      else if (v[0] === "hit") {
        // 接球時球飛向接球者，扣的是丟球者的命。兩人和復活的隊友要一起等。
        this.shots.hit(v[1], v[1] === v[2] ? 1 : 0, v[5], m.at, v).seq = ++this.seq;
      }
    }
    if (m.ph !== "play") this.shots.L = this.shots.L.filter(s => s.go?.some(h => !h.land));
    else for (const [i, o, k, x, y, vx, vy, d, range, fire] of m.air) if (!this.shots.L.some(s => s.i === i))
      this.shots.add({ i, o, k, x, y, vx, vy, d, range, fire: !!fire, rad: D.RAD }, m.at);
    if (this.P) {
      const q = this.my, b = this.P.b;
      if (!q[5] || !q[4] && b.hp) this.charging = false;
      if (this.pending && (q[15] === this.pending || now - this.sent > 1500)) {
        this.shots.L = this.shots.L.filter(s => s.i || s.tag !== this.pending); this.pending = 0;
      }
      if (!this.wait(this.me)) {
        this.play.echo(this.P.ack(q, now));
        if (q[20] && !b.ice && this.prevMine) {
          const k = 1000 / Math.max(20, m.at - this.prevMine.at);
          b.vx = (q[1] - this.prevMine.x) * k; b.vy = (q[2] - this.prevMine.y) * k;
        }
        b.ice = q[20]; b.away = q[6];
        if (now > this.defendUntil || q[5]) { b.guard = q[14]; b.stun = q[19]; }
        if (now > this.defendUntil || q[13]) b.cd = q[13];
      }
      this.prevMine = { x: q[1], y: q[2], at: m.at };
    }
  }
  wait(id) {
    return this.shots.dying(id) || this.shots.hits.some(h => !h.land && (h.id === id || h.data[2] === id || h.data[3] === id));
  }
  get ball() { return this.pending || !this.my || this.wait(this.me) ? 0 : this.my[5]; }
  get ready() { return this.P && !this.my[6] && this.latest.ph === "play" && !this.wait(this.me); }
  press(now) {
    if (!this.ready) return;
    const b = this.P.b;
    if (b.stun || b.dash || b.guard) return;
    if (this.ball) { this.charging = true; this.start = now; this.send({ k: "hold" }); }
    else if (b.hp && !this.pending) { b.guard = .35; this.defendUntil = now + 350; this.send({ k: "c" }); return "catch"; }
  }
  roll(a, now) {
    if (!this.ready || !D.roll(this.P.b, a)) return false;
    this.defendUntil = now + 220; this.send({ k: "d", a }); return true;
  }
  power(now) { return this.charging ? clamp((now - this.start) / (1000 * D.FULL), 0, 1) : 0; }
  aim(now) {
    const b = this.players[this.me], target = this.closest(b, b.tm);
    return target ? D.aim(b, target, this.power(now)) : b.a;
  }
  release(a, now, cancel = false) {
    if (!this.charging) return;
    if (a == null) a = this.aim(now);
    const power = this.power(now); this.charging = false;
    if (!this.ready || !this.ball || cancel || this.P.b.dash) { this.send({ k: "cancel" }); return; }
    const b = this.players[this.me], tag = ++this.tag;
    if (this.send({ k: "f", a, s: tag, l: Math.round(this.lag || 0) }) === false) return;
    D.volley(this.ball, b.x, b.y, a, power).forEach((s, n) => this.shots.mine(s, tag, n));
    this.pending = tag; b.a = a;
    this.sent = now; return true;
  }
  step(now, dt, mx, my) {
    if (!this.latest) return;
    // 背景仍可能一直收包，回來直接接最新畫面。
    if (now - this.stepped > 1500) { const m = this.latest; this.latest = null; this.push(m, now); dt = 0; }
    this.stepped = now;
    const tm = this.play.time(now, dt), ahead = this.play.ahead(now), { a, b, k } = between(this.buf, tm);
    this.lag = ahead - tm; this.frame = k < 1 ? a : b; this.next = b; this.blend = Math.min(1, k);
    if (this.ready) {
      const msg = this.P.step(mx, my, now, dt, D.move); if (msg) this.send(msg);
    }
    for (let i = 0; i < b.b.length; i++) {
      const id = this.ids[i], p = this.players[id], mine = id === this.me, q = mine ? this.my : this.frame.b[i];
      const held = this.wait(id);
      if (!held) { p.row = q; p.away = q[6]; }
      // 還有命中待播時，先留在接觸位置。
      const target = mine ? [this.P.x, this.P.y] : this.crowd.at(id, a.b[i], b.b[i], k, dt);
      const dx = target[0] - p.x, dy = target[1] - p.y, d = Math.hypot(dx, dy);
      const f = held && (p.hp !== q[4]) ? 0 : Math.min(1, 840 * dt / (d || 1)), smooth = 1 - Math.exp(-dt * 13);
      p.x += dx * f; p.y += dy * f; p.xy[0] = p.x; p.xy[1] = p.y;
      p.vx = lerp(p.vx, dx * f / Math.max(dt, .001), smooth); p.vy = lerp(p.vy, dy * f / Math.max(dt, .001), smooth);
      p.ph += dt * (4 + Math.min(10, Math.hypot(p.vx, p.vy) * .04)); p.hit = Math.max(0, p.hit - dt);
      if (!mine) p.a = q[3];
    }
    const ev = this.shots.step(dt, tm, ahead, this.ids, this.pos, this.foe);
    for (const [k, s0, h] of ev) if (k === "land") {
      if (globalThis.HL) { const s = s0 || this.shots.find(z => z.i === h.si), p = this.players[h.id]; HL.push(s && p ? +(Math.hypot(s.x - p.x, s.y - p.y) - D.R - D.RAD).toFixed(1) : 999); }
      const [, , hurt, saved] = h.data;
      if (hurt) {
        this.players[h.data[6] === "catch" ? h.id : h.data[4]].score++;
        const p = this.players[hurt];
        if (p.seq < h.seq) { p.seq = h.seq; p.hp = Math.max(0, p.hp - 1); p.hit = .35; }
      }
      if (saved) { const p = this.players[saved]; if (p.seq < h.seq) { p.seq = h.seq; p.hp = 1; } }
    }
    // 同一人可能先播接殺再播舊命中。相關動畫播完才對帳。
    for (const q of this.latest.b) {
      const id = q[0], p = this.players[id];
      if (!this.wait(id)) p.hp = q[4];
      if (!this.shots.hits.some(h => !h.land && (h.id === id || h.data[4] === id))) p.score = q[8];
    }
    if (this.P) this.P.b.hp = this.players[this.me].hp;
    this.over = this.latest.ph !== "play" && !this.shots.hits.some(h => !h.land);
    return ev;
  }
}

const INK = "#2a1610", PAPER = "#fff3dc", RED = "#d5261c", GOLD = "#ffcf33", BLUE = "#247ad0";
export function dodge(e) { return matchView(e); }
// 桌面與球都先畫好。直拿時只轉球場，字、桌緣厚度和打光仍朝上。
function courtS(map, team, portrait) {
  const w = portrait ? 680 : 1080, h = portrait ? 1080 : 680;
  return sprite("dodge:c" + map + +team + +portrait, w + 60, h + 60, x => {
    const R = rng(96 + map), cream = "#fff1ce", gold = "#ffcc5a", trim = ["#9b3922", "#c42c1b", "#236a6b"][map];
    const paint = (c, l, s = INK) => { if (c) { x.fillStyle = c; x.fill(); } if (l) { x.strokeStyle = s; x.lineWidth = l; x.stroke(); } };
    const box = (a, b, u, v, r, ...p) => { rr(x, a, b, u, v, r); paint(...p); };
    const line = (a, b, u, v, l, c) => { x.beginPath(); x.moveTo(a, b); x.lineTo(u, v); paint(null, l, c); };
    const hoop = (a, b, r, l, c) => { ell(x, a, b, r, r); paint(null, l, c); };
    x.lineJoin = x.lineCap = "round";
    // 紅漆桌沿與包角
    const a = -w / 2, b = -h / 2;
    box(a - 17, b - 6, w + 34, h + 34, 26, "#1a07059c");
    box(a - 17, b - 9, w + 34, h + 34, 26, "#592016", 5);
    box(a - 17, b - 17, w + 34, h + 34, 26, trim, 5);
    box(a - 12, b - 12, w + 24, h + 24, 22, null, 3, gold);
    box(a - 5, b - 5, w + 10, h + 10, 16, "#5e2317", 3);
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      x.save(); x.scale(i, j); x.translate(a, b);
      x.beginPath(); x.moveTo(-19, 46); x.lineTo(-19, 6); x.quadraticCurveTo(-19, -19, 6, -19); x.lineTo(46, -19); x.lineTo(46, -5); x.lineTo(2, 2); x.lineTo(-5, 46); x.closePath(); paint(gold, 3);
      for (const [u, v] of [[-10, 34], [34, -10]]) { ell(x, u, v, 4, 4); paint("#9e5120", 1.5); }
      x.restore();
    }
    x.save(); rr(x, a, b, w, h, 14); x.clip();
    if (portrait) x.rotate(-TAU / 4);
    // 木板錯縫，海產店用青瓷磚
    const sea = map === 2, base = ["#df9651", "#cf6a3e", "#68b7ac"][map], wash = ["#ffcb79", "#ffab60", "#abe1c2"][map];
    box(-546, -346, 1092, 692, 0, lg(x, 0, -340, 0, 340, base, wash, base));
    const row = sea ? 85 : 68, span = sea ? 90 : 314;
    for (let v = -340, n = 0; v < 340; v += row, n++) for (let u = -540 - (sea ? 0 : n % 3 * 106); u < 540; u += span) {
      box(u, v, span, row, sea ? 7 : 2, R() > .5 ? "#fff7da14" : "#7c310911", 2, "#5a260f30");
      line(u + 6, v + 3, u + span - 6, v + 3, 2, "#fffad54d");
      if (sea) { line(u + 4, v + 6, u + 4, v + 77, 2, "#fffad530"); continue; }
      for (let i = 0; i < 9; i++) {
        const X = u + R() * 194, Y = v + 6 + R() * 56;
        line(X, Y, X + 9 + R() * 98, Y + R() * 2, 1 + R() * 2, i % 2 ? "#6a2e0a17" : "#fff2ad37");
      }
      if (R() > .45) { ell(x, u + 150, v + 40, 18, 3); paint(null, 2, "#71310821"); }
    }
    const light = sea ? "#f6fff0" : cream;
    // 兩邊外場。色帶畫在界線內側，不擋球
    for (const i of [-1, 1]) {
      x.save(); x.scale(i, 1);
      const c = team ? i < 0 ? "#2879ce" : "#db301e" : "#813716";
      if (team) box(0, -340, 452, 680, 0, lg(x, 0, 0, 452, 0, c + "00", c + "24"));
      box(452, -340, 88, 680, 0, c + "bf");
      for (let v = -348; v < 400; v += 42) line(455, v, 543, v - 47, 17, "#fff6cd19");
      box(432, -340, 20, 680, 0, c);
      line(452, -340, 452, 340, 6, light);
      for (const j of [-1, 1]) {
        x.save(); x.scale(1, j);
        x.beginPath(); x.moveTo(0, 330); x.lineTo(417, 330); x.quadraticCurveTo(440, 330, 440, 307); x.lineTo(440, -2); paint(null, 6, light);
        x.beginPath(); x.arc(440, 330, 72, Math.PI, TAU * .75); paint(null, 4, light);
        for (let k = 0; k < 3; k++) {
          const u = 28 + 34 * k;
          x.beginPath(); x.moveTo(u, 306); x.lineTo(u + 18, 306); x.lineTo(u + 10, 319); x.lineTo(u - 8, 319); paint(team ? c : light);
        }
        if (sea) for (let k = 0; k < 8; k++) for (const r of [8, 15]) { x.beginPath(); x.arc(151 + 29 * k, 320, r, Math.PI, TAU); paint(null, 3, "#ffffed77"); }
        if (map === 1) for (let k = 0; k < 7; k++) {
          const u = 145 + 31 * k; x.beginPath(); x.moveTo(u, 320); x.lineTo(u, 305); x.lineTo(u + 20, 305); x.lineTo(u + 20, 314); x.lineTo(u + 10, 314); paint(null, 4, "#ffdf8a9a");
        }
        x.restore();
      }
      x.beginPath(); x.arc(440, 0, 135, TAU * .25, TAU * .75); paint(null, 5, light + "bd");
      x.setLineDash([11, 16]); line(266, -319, 266, 319, 4, light + "80"); x.setLineDash([]);
      // 一對向內的箭頭
      for (const v of [-210, 210]) for (const u of [474, 495]) {
        x.beginPath(); x.moveTo(u + 16, v - 16); x.lineTo(u, v); x.lineTo(u + 16, v + 16); paint(null, 7, light + "b5");
      }
      x.restore();
      x.save(); x.translate(i * 495, 0); if (portrait) x.rotate(TAU / 4);
      if (portrait) txt(x, "場外", 0, 1, 34, light, { w: 900, f: BODY, o: "#44190677", lw: 5 });
      else for (const j of [0, 1]) txt(x, "場外"[j], 0, -18 + 38 * j, 34, light, { w: 900, f: BODY, o: "#44190677", lw: 5 });
      x.restore();
    }
    if (team) for (const i of [-1, 1]) {
      line(0, 331 * i, 0, 111 * i, 15, "#7e321e6b"); line(0, 331 * i, 0, 111 * i, 8, light);
    }
    // 碗底的店章
    if (portrait) x.rotate(TAU / 4);
    const ink = sea ? "#125456" : "#8f2816";
    hoop(0, 0, 110, 7, light); hoop(0, 0, 96, 4, ink + "74");
    x.globalAlpha = .39;
    ell(x, 0, 0, 90, 90); paint(ink);
    const mark = ["炒", "福", "鮮"][map];
    txt(x, mark, 0, 0, 87, light, { w: 900, f: BODY });
    for (const i of [-1, 1]) { x.save(); x.translate(i * 66, 0); x.rotate(TAU / 8); box(-7, -7, 14, 14, 1, light); x.restore(); }
    x.globalAlpha = 1;
    // 桌緣在地上投影
    for (const j of [-1, 1]) {
      x.save(); x.scale(j, j);
      box(a, b, w, 55, 0, lg(x, 0, b, 0, b + 55, j > 0 ? "#36110873" : "#36110838", "#36110800"));
      box(a, b, 36, h, 0, lg(x, a, 0, a + 36, 0, "#36110848", "#36110800"));
      x.restore();
    }
    x.restore();
  }, 1.25);
}

// 飯糰、辣椒、冰塊、豆腐
function riceS(type, fire = false) {
  return sprite("dodge:r" + type + +fire, 48, 48, x => {
    x.lineJoin = x.lineCap = "round";
    const paint = (c, l = 0, s = INK) => { x.fillStyle = c; x.fill(); if (l) { x.strokeStyle = s; x.lineWidth = l; x.stroke(); } };
    const oval = (a, b, u, v, c, l, t) => { ell(x, a, b, u, v, t); paint(c, l); };
    const poly = (c, l, ...p) => { x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.closePath(); paint(c, l); };
    if (fire) {
      x.beginPath(); for (let n = 0; n < 22; n++) { const r = n % 2 ? 22 : 18; x.lineTo(Math.cos(n * TAU / 22) * r, Math.sin(n * TAU / 22) * r); } x.closePath(); paint("#ffe036", 3, "#d42110");
    }
    if (type === 3 || type === 4) {
      const ice = type === 3;
      poly(ice ? "#3eb4f6" : "#f9c46d", 3, -15,-10, 2,-16, 15,-9, 15,9, -2,16, -15,10);
      poly(ice ? "#227fd3" : "#d18240", 0, -1,-2, 13.5,-8, 13.5,8, -1,14);
      poly(ice ? "#b6fbff" : "#fff8da", 2, -15,-10, 2,-16, 15,-9, -1,-2);
      if (ice) {
        poly("#fff", 0, -12,-6, -8,-4, -8,5, -12,2);
        poly("#90efff", 0, 1,6, 11,-4, 11,1, 1,11);
        oval(3,-10, 4,1.5, "#fff");
      } else {
        for (const [a,b] of [[-11,3],[-6,8],[-6,-1],[8,5]]) oval(a,b,1.6,1.6,"#ad5a2488");
        oval(-1,-9, 5,3, "#b24a1c"); oval(2,-11, 2.2,4, "#45a13b", 1, .8);
      }
    } else if (type === 2) {
      oval(0, 0, 16, 16, "#ffcc38", 3);
      x.beginPath(); x.moveTo(-14,7); x.bezierCurveTo(4,8,-6,-13,9,-8); x.bezierCurveTo(22,3,2,19,-14,7); paint(lg(x,0,-6,2,12,"#ff6440","#cf1108"), 2);
      poly("#59b841", 1.6, 1,-8, 7,-10, 11,-16, 14,-13, 11,-9, 13,-1, 7,-5, 5,-3);
      oval(2,0, 1.6,3.1, "#fff6cd", 0, .5);
    } else {
      x.beginPath(); x.moveTo(-16,3); x.quadraticCurveTo(-8,-17,0,-17); x.quadraticCurveTo(8,-17,16,3); x.quadraticCurveTo(20,15,7,15); x.lineTo(-7,15); x.quadraticCurveTo(-20,15,-16,3); paint(lg(x,-3,-8,0,15,"#fff","#fff7d6","#d09e65"), 3);
      rr(x,-7,1,14,15,2); paint("#174437", 2); oval(-3,7,1.4,4,"#599057");
      for (const [a,b,t] of [[-6,-6,.7],[1,-10,-.5],[6,-4,.2],[-11,2,-.3]]) oval(a,b,1,2,"#713410",0,t);
    }
  }, 3);
}

const rim = { f: BODY, w: 900, o: INK, lw: 4 };
function line(x, w, c = INK) { x.lineCap = x.lineJoin = "round"; x.strokeStyle = c; x.lineWidth = w; x.stroke(); }
function fill(x, c, w, edge) { x.fillStyle = c; x.fill(); if (w) line(x, w, edge); }
function oval(x, X, Y, a, b, ...args) { ell(x, X, Y, a, b); fill(x, ...args); }
function box(x, X, Y, w, h, r, ...args) { rr(x, X, Y, w, h, r); fill(x, ...args); }
function arc(x, X, Y, r, f, c, w) { x.beginPath(); x.arc(X, Y, r, -TAU / 4, TAU * (f - .25)); line(x, w, c); }
const lanternS = () => sprite("dodge:lamp", 86, 150, x => {
  box(x, -3, 24, 6, 35, 2, "#db3422", 2);
  for (let i = -2; i <= 2; i++) box(x, i * 4 - 1, 51, 3, 17 - Math.abs(i) * 2, 1, i % 2 ? RED : "#ff8b32");
  for (const y of [-52, 30]) { box(x, -18, y, 36, 13, 4, "#873722", 3); box(x, -15, y + 4, 30, 4, 1, GOLD); }
  oval(x, 0, -5, 35, 43, rg(x, -4, -10, 5, 45, "#ffbe4c", "#ee3720", "#9b160d"), 4);
  for (const r of [12, 25]) { ell(x, 0, -5, r, 41); line(x, 1.7, "#9e190da6"); }
  for (const y of [-37, 27]) box(x, -21, y, 42, 3, 1, GOLD);
  txt(x, "熱", 0, -3, 34, "#fff1ac", rim);
});
const woodS = () => sprite("dodge:wood", 500, 500, x => {
  const rand = rng(654);
  for (let i = 0; i < 10; i++) {
    const a = i * 50 - 250;
    box(x, a, -250, 50, 500, 0, lg(x, a, 0, a + 50, 0, "#31140e", "#522117", "#42190f", "#35140c"), 1.5);
    for (let j = 0; j < 26; j++) { const b = a + rand() * 50; oval(x, b, rand() * 500 - 250, .4 + rand(), rand() * 60, j % 2 ? "#1a050535" : "#ffc2630c"); }
  }
}, 1.5);
const keyS = (txt1, col) => sprite("dodge:key" + txt1 + col, 122, 130, x => {
  oval(x, 0, 11, 58, 52, "#1d0807a6");
  oval(x, 0, 6, 53, 53, shade(col, -.54), 5);
  oval(x, 0, -2, 53, 53, lg(x, 0, -55, 0, 50, shade(col, .35), col, shade(col, -.15)), 4);
  oval(x, 0, -2, 45, 45, "#ffffff09", 2.5, "#fff6c5bc");
  x.beginPath(); x.arc(0, -2, 39, -2.5, -1.35); line(x, 5, "#ffffff7d");
  const dark = col === GOLD || col === PAPER;
  txt(x, txt1, 0, 0, txt1.length > 1 ? 32 : 47, dark ? INK : PAPER, { ...rim, o: dark ? "#fff1af" : INK, lw: 3 });
});
const stickS = () => sprite("dodge:joystick", 140, 140, x => {
  oval(x, 0, 0, 64, 64, "#270f0ad6", 4, "#9b5933");
  oval(x, 0, 0, 58, 58, "#ffd8851a", 2, "#ffdd949e");
  for (let i = 0; i < 4; i++) {
    x.rotate(TAU / 4); x.beginPath(); x.moveTo(-7, -41); x.lineTo(0, -48); x.lineTo(7, -41); line(x, 4, "#ffe3ab");
  }
});
const knobS = () => sprite("dodge:knob", 80, 84, x => {
  oval(x, 0, 6, 33, 33, "#8c391b", 4); oval(x, 0, 0, 33, 33, rg(x, -9, -13, 1, 49, "#fffdf3", "#ffdc93", "#cf7433"), 3);
  oval(x, -9, -14, 10, 6, "#fffefa");
});
function layout(W, H, see, team) {
  const portrait = W < H, small = H < 480, tv = see && W >= 900;
  const pad = tv ? 174 : see ? 16 : small ? W < 720 ? 100 : 125 : 133, top = small ? 54 : portrait ? team ? 76 : 61 : 82;
  const space = H - top - (portrait && !see ? 154 : 10);
  const squash = portrait ? clamp(space * 740 / (1140 * (W - 8)), .78, .95) : .82;
  const z = Math.min((W - (portrait ? 8 : pad * 2)) / (portrait ? 740 : 1140), space / ((portrait ? 1140 : 740) * squash));
  const bx = W - (portrait ? 76 : pad / 2), by = H - (portrait ? 82 : small ? 73 : 112);
  return { W, H, portrait, small, tv, z, squash, cx: W / 2, cy: top + space / 2, bx, by,
    rx: portrait ? W / 2 + 16 : bx, ry: portrait ? by + 4 : by - (small ? 99 : 128), size: small ? W < 720 ? .76 : .9 : 1 };
}
function matchView(e) {
  const { me, fx, see } = e, team = !!e.g.A, map = e.g.map, net = new DodgeSync(me, team, map, m => e.sess.live(m));
  const keys = {}, order = [], pending = [], stick = 40, tn = i => teamName(e.c.S, i), who = i => i === me ? "你" : e.c.raw(i);
  const rosterIds = [...(e.g.order || []), ...Object.keys(e.g.cpu || {})];
  const holding = p => p?.hp && !p.away && p.row[5];
  let carrier;
  for (const id of rosterIds) e.who?.(id, "run");
  let v = layout(e.W, e.H, see, team), T = 0, joy, aim, mouse, mx = 0, my = 0, focus = 0, pulse = 0, banner = "", bannerT = 0, rd = 0;
  const X = p => v.portrait ? p.y - D.H / 2 : p.x - D.W / 2, Y = p => (v.portrait ? D.W / 2 - p.x : p.y - D.H / 2) * v.squash;
  const angle = (dx, dy) => v.portrait ? Math.atan2(dx, -dy / v.squash) : Math.atan2(dy / v.squash, dx);
  const dir = a => { const t = a - (v.portrait ? TAU / 4 : 0); return Math.atan2(Math.sin(t) * v.squash, Math.cos(t)); };
  const point = ev => { const r = e.el.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  const manual = () => {
    if (!aim) return null;
    if (aim.mouse) { const p = net.players[me]; return p ? angle(mouse[0] - v.cx - X(p) * v.z, mouse[1] - v.cy - Y(p) * v.z) : null; }
    const dx = aim.x - aim.x0, dy = aim.y - aim.y0;
    return Math.hypot(dx, dy) > 12 ? angle(dx, dy) : null;
  };
  function direction() {
    let dx = (joy ? (joy.x - joy.x0) / stick : 0) + (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    let dy = (joy ? (joy.y - joy.y0) / stick : 0) + (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    const d = Math.max(1, Math.hypot(dx, dy)); dx /= d; dy /= d;
    mx = v.portrait ? -dy : dx; my = v.portrait ? dx : dy;
  }
  function roll() {
    if (!e.live() || !net.ready) return;
    direction();
    const a = mx || my ? Math.atan2(my, mx) : net.players[me].a + Math.PI / 2;
    if (net.roll(a, performance.now())) { sfx("whoosh"); buzz(14); }
  }
  e.on("pointerdown", ev => {
    ev.preventDefault(); if (!e.live() || !net.ready) return;
    try { e.el.setPointerCapture(ev.pointerId); } catch {}
    const [x, y] = point(ev), o = { id: ev.pointerId, x, y, x0: x, y0: y, mouse: ev.pointerType === "mouse" };
    if (Math.hypot(x - v.rx, y - v.ry) < 45 * v.size) return roll();
    if (!o.mouse && x < v.cx) joy ??= o;
    else if (!aim) {
      aim = o; if (o.mouse) mouse = [x, y];
      if (net.press(performance.now()) === "catch") { sfx("swing"); buzz(10); }
    }
  });
  e.on("pointermove", ev => {
    const [x, y] = point(ev); if (ev.pointerType === "mouse") mouse = [x, y];
    const o = joy?.id === ev.pointerId ? joy : aim?.id === ev.pointerId ? aim : null;
    if (o) { o.x = x; o.y = y; }
    if (o && o === joy) {
      const dx = x - o.x0, dy = y - o.y0, d = Math.hypot(dx, dy);
      if (d > stick) { o.x0 = x - dx * stick / d; o.y0 = y - dy * stick / d; }
    }
  });
  const up = ev => {
    if (ev.pointerId === joy?.id) joy = null;
    if (aim && ev.pointerId === aim.id) {
      if (ev.type === "pointerup") { [aim.x, aim.y] = point(ev); if (aim.mouse) mouse = [aim.x, aim.y]; }
      if (net.release(manual(), performance.now(), ev.type !== "pointerup")) { sfx("throw"); buzz(18); }
      aim = null;
    }
  };
  for (const k of ["pointerup", "pointercancel", "lostpointercapture"]) e.on(k, up);
  const key = ev => {
    if (see || ev.repeat) return;
    keys[ev.code] = ev.type === "keydown";
    if (ev.code === "Space" && keys.Space) { ev.preventDefault(); roll(); }
  };
  const blur = () => { for (const k in keys) keys[k] = false; if (aim) net.release(0, performance.now(), true); aim = joy = null; };
  const listeners = { keydown: key, keyup: key, blur };
  if (!see) for (const k in listeners) addEventListener(k, listeners[k]);
  function roster() {
    if (order.length && order[0] === net.players[order[0].id]) return;
    rd = net.latest.rd; order.length = pending.length = 0; order.push(...Object.values(net.players)); aim = null; bannerT = 0;
  }
  function apply(m) {
    if (m.k !== "dodge") return;
    net.push(m, performance.now()); roster();
    for (const a of m.e) {
      if (a[0] === "s" && a[2] !== me) sfx("throw");
      if (a[0] === "pick" && a[1] === me) {
        sfx("eat"); buzz(12);
        if (a[2] !== 1) { banner = ["", "", "辣椒會追人", "冰塊讓人滑", "豆腐一次三顆"][a[2]]; bannerT = 1.6; }
      }
    }
  }
  function impact(event) {
    const [, id, hurt, saved, from, , what, fire] = event, p = net.players[id], a = X(p), b = Y(p);
    const c = what === "ice" ? "#77daff" : what === "catch" ? "#96ff91" : GOLD;
    fx.ring(a, b, fire ? 120 : 82, c, .36, 9);
    fx.burst(a, b, fire ? 24 : 13, { c: [PAPER, c, fire ? "#ff591c" : c], l: .4, k: "tri", s: 9, v: 315, g: 360 });
    const say = what === "ice" ? "滑啦！" : what === "catch" ? "接殺！" : what === "pass" ? "傳得好" : p.hp ? "中！" : "出局！";
    fx.pop(say, clamp(a, -v.cx / v.z + 110, v.cx / v.z - 110), Math.max(b - 52, -v.cy / v.z + 120), c, 37);
    if (saved) { const o = net.players[saved]; fx.ring(X(o), Y(o), 90, "#92ff89"); banner = who(saved) + "回來了！"; bannerT = 1.3; }
    if (what === "catch" && hurt) { const o = net.players[hurt]; fx.burst(X(o), Y(o), 12, { c: GOLD, k: "bit" }); }
    if (saved === me) buzz([12,38,12]);
    else if (hurt === me) buzz(net.players[me].hp ? 36 : [48,25,75]);
    else if (hurt && (what === "catch" ? id : from) === me) e.feel?.score();
    else if (from === me || id === me) buzz(fire ? [18,22,32] : 14);
    if (hurt && !net.players[hurt].hp) { pauseBand(480); sfx("knockout"); }
    else sfx(what === "catch" ? "perfect" : what === "pass" ? "ding" : what === "ice" ? "clink" : fire ? "smash" : "hit");
    fx.shake(fire ? 12 : 5); if (fire || hurt && !net.players[hurt].hp) fx.stop = fire ? .085 : .05;
  }
  function player(x, p, now) {
    const mine = p.id === me, q = p.row, a = X(p), b = Y(p), alive = !!p.hp;
    const col = team ? p.tm ? RED : BLUE : mine ? GOLD : RED;
    const cd = mine ? net.P.b : null, rolling = cd ? cd.dash : q[7], guard = cd ? cd.guard : q[14], stunned = cd ? cd.stun : q[19];
    const power = mine ? net.power(now) : q[17], ball = mine ? net.ball : q[5], an = dir(p.a), pulse = Math.sin(p.ph);
    const walk = Math.hypot(p.vx, p.vy) > 30, hurt = p.hit / .35, hit = Math.sin(hurt * Math.PI);
    const z = alive ? 1 : .82, size = 1.25 * z;
    oval(x, a, b + 19, 40 * z, 19 * z, "#2d100767");
    oval(x, a, b, D.R * z, D.R * z * v.squash, col + "49", 6, col);
    if (mine) { ell(x, a, b, (D.R + 6) * z, (D.R + 6) * z * v.squash); line(x, 4, GOLD); }
    if (guard) { oval(x, a, b, 56, 48, "#bcff9f77", 6, "#268242"); arc(x, a, b, 52, guard / .35, "#ebffcc", 6); }
    if (q[20]) oval(x, a, b + 14, 48, 22, "#8aeaff78", 3, "#ebffff");
    if (power) arc(x, a, b, 50, power, power >= 1 ? RED : GOLD, 7);
    x.save(); x.translate(a, b - (walk ? 5 * Math.abs(pulse) : 1.8 * pulse));
    if (rolling) x.rotate(TAU * (1 - rolling / D.ROLL));
    if (hurt) x.rotate((alive ? .14 : 1.3) * hit);
    x.scale(size * (1 + hit * .22 - pulse * .03), size * (1 - hit * .23 + pulse * .03));
    if (q[21] > 0 && alive) x.globalAlpha = .65 + .22 * Math.sin(T * 22);
    const A = e.who?.(p.id, "run");
    if (A) A.draw(x, 0, 24, 104, { a: an, ph: p.ph, m: walk && !rolling });
    x.rotate(an); x.scale(1, Math.cos(an) < 0 ? -1 : 1);
    if (!A) put(x, poseS(p.f, +walk, Math.floor(p.ph * 8 / TAU) & 7), 0, 0);
    if (guard) for (const j of [-1, 1]) oval(x, 25, j * 20, 10, 9, PAPER, 2.7);
    x.restore();
    if (ball) put(x, riceS(ball, power >= 1), a + Math.cos(an + .56) * 42, b + Math.sin(an + .56) * 35 - 4, 1.24 + .08 * Math.sin(T * 10));
    if (!team && alive) for (let j = 0; j < 3; j++) oval(x, a + (j - 1) * 15, b + 39, 6, 6, j < p.hp ? GOLD : "#5c3729", 2);
    if (mine) e.locate?.(a,b-10,33);
    p.cap = ball ? (mine ? "你有球" : "持球") : stunned ? "接空" : guard ? "接！" : mine ? "你" : p.name;
  }
  function badge(x, p, watching = false) {
    const mine = p.id === me, a = X(p), b = Y(p), z = p.hp ? 1 : .82;
    const width = [...p.cap].length * 23 + 26, sz = e.tv ? 24/(23*v.z) : Math.min(mine ? Math.max(1.15,16/(23*v.z)) : v.W < 720 && v.small ? 1.23 : 1.13, 132 / width);
    const cx = clamp(a, -v.cx / v.z + width * sz / 2 + 6, v.cx / v.z - width * sz / 2 - 6);
    const top = (v.small ? 62 : team ? 85 : 73) - v.cy;
    const base = b - 86 * z, limit = top / v.z;
    let y = base < limit ? b + 62 : base;
    for (let i = 0; i < 4; i++) {
      let overlap = false;
      for (const o of order) if (o !== p && !o.away && (o.named && Math.abs(o.ny - y) < (e.tv ? 30/v.z : 40) && Math.abs(o.nx - cx) < (o.nw + width * sz) * .5 ||
        Math.abs(Y(o) - y) < 44 && Math.abs(X(o) - cx) < 32 + width * sz * .5)) { overlap = true; break; }
      if (!overlap) break;
      if (i === 3 && !mine) return;
      y = i === 2 ? b + (team ? 55 : 71) : Math.max(limit, y - (e.tv ? 32/v.z : 38));
    }
    y = Math.min((v.H - v.cy - 12) / v.z, y);
    p.nx = cx; p.ny = y; p.nw = width * sz; p.named = true;
    if (holding(p)) watching = true;
    if (mine || watching) {
      rr(x, cx - width*sz/2, y-16*sz, width*sz, 32*sz, 10*sz);
      x.fillStyle = mine ? GOLD : PAPER; x.fill();
    }
    label(x, p.cap, cx, y + sz, 23, mine || watching ? INK : p.cap === "接空" ? GOLD : PAPER, { w: 900, f: BODY, o: mine ? GOLD : watching ? PAPER : "rgba(28,10,4,.9)", lw: 5 }, sz);
    if (mine) { const j = y > b ? -1 : 1; x.beginPath(); x.moveTo(a - 8, y + 15 * j); x.lineTo(a + 8, y + 15 * j); x.lineTo(a, y + 24 * j); x.closePath(); fill(x, GOLD, 2); }
  }
  function ball(x, s) {
    const a = X(s), b = Y(s), an = dir(Math.atan2(s.vy, s.vx));
    oval(x, a, b + 24, 18, 8, "#2b10094f");
    x.save(); x.translate(a, b); x.rotate(an);
    for (let i = s.fire ? 6 : 3; i >= 1; i--) {
      const r = 17 - i * 2; oval(x, -i * 13, 0, r * 1.55, r, s.fire ? i > 3 ? "#ff4310a8" : "#ffb211e8" : "#fffbe793");
    }
    if (s.fire) for (let j = -1; j <= 1; j += 2) put(x, riceS(s.k), -32, j * 8, .85, 0, .34);
    x.restore(); x.save(); x.translate(a, b); x.scale(1, v.squash);
    ell(x, 0, 0, D.RAD + 4, D.RAD + 4); line(x, 5, PAPER);
    put(x, riceS(s.k, s.fire), 0, 0, D.RAD / 16, Math.sin(T * 19) * .35); x.restore();
  }
  function field(x, now, ev) {
    const { z, cx, cy, portrait, squash } = v, off = fx.off();
    x.save(); x.translate(cx + off[0], cy + off[1]); x.scale(z, z);
    x.save(); x.scale(1, squash); put(x, courtS(map, team, portrait), 0, 0); x.restore();
    if (focus > 0) {
      const radius = portrait ? 560 : 610, g = rg(x, 0, 0, 240, radius, "#18060000", "#180600bc");
      x.globalAlpha = focus; box(x, -580, -540, 1160, 1080, 0, g); x.globalAlpha = 1;
    }
    if (!net.frame) { x.restore(); return; }
    const b = net.players[me];
    if (b && net.charging) {
      const an = dir(b.a); x.save(); x.translate(X(b), Y(b)); x.rotate(an);
      for (let i = 1; i <= 9; i++) oval(x, 49 + i * 27 + T * 105 % 27, 0, 6 - i * .3, 6 - i * .3, GOLD, 2.2);
      x.restore();
    }
    for (const c of net.frame.floor) {
      if (c[5] && net.shots.L.some(s => s.i === c[5])) continue;
      const q = net.next.floor.find(o => o[0] === c[0]) || c, k = net.blend;
      const p = { x: lerp(c[2], q[2], k), y: lerp(c[3], q[3], k) }, a = X(p), y = Y(p), t = c[6];
      const f = Math.max(0, 1 - t * 2), h = c[4] ? 210 * c[4] : 12 * Math.abs(Math.sin(t * 17)) * f;
      oval(x, a, y + 10, 23, 10, "#461d106d", 2.8, c[1] === 1 ? PAPER : GOLD);
      if (c[1] > 1) { ell(x, a, y + 8, 33 + Math.sin(T * 7) * 4, 18); line(x, 4, GOLD); }
      ell(x, a, y - 6 - h, 23, 23); line(x, 5, PAPER);
      put(x, riceS(c[1]), a, y - 6 - h, 1.2 + .1 * f, Math.sin(T * 3 + c[0]) * .14);
    }
    order.sort((a, b) => Y(a) - Y(b));
    for (const p of order) if (!p.away) {
      p.name ??= [...who(p.id)].slice(0, 5).join(""); p.named = false;
      player(x, p, now);
    }
    if (b && !b.away) badge(x,b);
    if (b?.hp) carrier = null;
    else if (!holding(carrier) || net.players[carrier.id] !== carrier) carrier = order.find(holding);
    if (carrier) badge(x,carrier,true);
    for (const p of order) if (p!==b && p!==carrier && !p.away) badge(x, p);
    for (const s of net.shots.L) if (s.mine || s.lag !== undefined) ball(x, s);
    // Shots 在碰到那一格移除球，仍要畫出最後一格的接觸點。
    for (const [k, s] of ev) if ((k === "touch" || k === "land") && s) ball(x, s);
    fx.draw(x); x.restore();
  }
  function hud(x, now, a, b) {
    const { W, H, portrait, cx, bx, by, rx, ry, size, tv, small } = v, m = net.latest;
    const s = tv ? 1.3 : small ? .88 : 1, p = net.players[me], left = Math.ceil(m?.l ?? (team ? 36 : 100));
    e.feel?.clock(left);
    const sc = net.over ? m.sc : net.frame?.ph === "play" ? net.frame.sc : net.before;
    if (net.frame?.ph === "play") net.before = sc;
    const clock = String(left), alive = net.frame ? a + b : rosterIds.length;
    x.save(); x.translate(W < 350 ? cx + 28 : cx, small ? 25 : tv ? 39 : 33); x.scale(s, s);
    box(x, -123, -21, 246, 45, 16, "#5b2115", 4);
    for (const i of [0, 1]) {
      const side = i ? 1 : -1, c = team ? i ? RED : BLUE : "#91271b";
      box(x, -45 + side * 76, -20, 90, 40, 12, c, 2, "#edb245");
      const word = team ? tn(i) : i ? see ? "出局" : "得分" : "場上", num = team ? sc?.[i] || 0 : i ? see ? order.filter(p => !p.hp).length : p?.score ?? 0 : alive;
      const n = [...word].length;
      label(x, word, side * 89, 0, 17, PAPER, rim, Math.min(1, 50 / (n * 17)));
      label(x, String(num), side * 49, 0, 26, GOLD, { o: INK, lw: 4 });
    }
    box(x, -33, -23, 66, 46, 13, "#34160e", 3, GOLD);
    label(x, clock, 0, 0, left >= 100 ? 26 : 32, left <= 5 ? "#ff7851" : PAPER, { o: INK });
    x.restore();
    const msg = bannerT > 0 ? banner : p && !p.hp ? "場外撿球，丟回去！" : focus > .6 ? "最後單挑" : team ? "第 " + (rd || 1) + " 局　搶兩勝" : "挨三下就出局";
    if (portrait && !see) {
      label(x, msg, cx, H - 143, 17, GOLD, rim);
      if (team) for (const i of [0, 1]) {
        const X = cx + (i ? 1 : -1) * 92, n = i ? b : a;
        if (n) label(x, n + " 人", X, 66, 14, i ? "#ff9a80" : "#93d1ff", rim);
      }
    }
    else {
      const r = (W - v.z * 1140) / 2, y = small ? 100 : 165;
      if (!portrait && r >= 91) {
        label(x, D.MAPS[map].n, r / 2, y, small ? 17 : 21, GOLD, rim);
        const sub = team ? "第 " + (rd || 1) + " 局" : "大亂丟";
        label(x, sub, r / 2, y + 29, small ? 20 : 25, PAPER, rim);
        if (team) for (const i of [0, 1]) {
          const X = r / 2 + (i ? 20 : -20);
          oval(x, X, y + 65, 16, 16, i ? RED : BLUE, 2.5); label(x, String(i ? b : a), X, y + 65, 18, PAPER, rim);
        }
      }
      if (focus > .6 || bannerT > 0 || p && !p.hp) {
        const space = cx - 125 * s - 126, mid = W - 126 - space / 2;
        label(x, msg, space > 95 ? mid : cx, space > 95 ? small ? 26 : 41 : 68, 18, GOLD, rim, space > 95 ? Math.min(1, space / ([...msg].length * 19)) : 1);
      }
    }
    if (net.over) {
      const t = team ? tn(m.last) + (m.ph === "end" ? "贏了！" : "拿下一局") : left ? "勝負揭曉" : "時間到";
      box(x, cx - 150, v.cy - 36, 300, 72, 17, "#42170ded", 3, GOLD);
      label(x, t, cx, v.cy, Math.min(38, 266 / [...t].length), GOLD, { o: INK, lw: 6, f: BODY, w: 900 });
    }
    if (see || !p) return;
    const jx = clamp(joy?.x0 ?? W - bx, size * 68, cx - size * 65), jy = clamp(joy?.y0 ?? by, size * 70 + 60, H - size * 69);
    const dx = joy ? joy.x - joy.x0 : 0, dy = joy ? joy.y - joy.y0 : 0;
    const k = 33 * size / stick;
    put(x, stickS(), jx, jy, size); put(x, knobS(), jx + dx * k, jy + dy * k, size);
    const ball = net.ball, power = net.power(now), cd = net.P.b.cd;
    put(x, keyS(ball ? "丟" : "接", ball ? RED : GOLD), bx, by + (aim ? 4 : 0), size * (aim ? .92 : 1), 0, !p.hp && !ball || net.P.b.stun ? .48 : 1);
    if (ball) put(x, riceS(ball, power === 1), bx + 33 * size, by - 36 * size, size);
    if (power > 0) arc(x, bx, by, 53 * size, power, GOLD, 6);
    put(x, keyS("翻滾", PAPER), rx, ry, size * .77, 0, cd || !p.hp ? .45 : 1);
    if (e.feel?.hintAlpha && p.hp) {
      x.globalAlpha = e.feel.hintAlpha;
      label(x,"拖著走",jx,H-13,14,PAPER,rim);
      label(x,ball ? "放開丟" : "點一下接",bx,H-13,14,PAPER,rim);
      x.globalAlpha = 1;
    }
    if (cd) arc(x, rx, ry, 38 * size, 1 - cd / 2, GOLD, 5);
  }
  return {
    off: [e.sess.on("back", () => { net.rejoin = true; }), e.sess.on("w", apply)],
    end() { if (!see) for (const k in listeners) removeEventListener(k, listeners[k]); },
    step(x, dt, W, H) {
      const resized = W !== v.W || H !== v.H;
      if (resized) v = layout(W, H, see, team);
      const now = performance.now(), rt = e.raw || dt; T += dt; bannerT -= dt;
      direction();
      const ev = net.step(now, rt, mx, my);
      if (ev) { roster(); pending.push(...ev); }
      // 定格只停畫面，期間的碰球和命中等恢復再播。
      if (!resized && fx.stop > 0 && !fx.calm) return;
      for (const [kind, , h] of pending) if (kind === "land") impact(h.data);
      let a = 0, b = 0;
      for (const p of order) {
        if (p.hp && !p.away) { if (p.tm === 0) a++; else b++; }
        if (p.id === me && net.charging) p.a = manual() ?? net.aim(now);
        else if (p.id === me && mouse) p.a = angle(mouse[0] - v.cx - X(p) * v.z, mouse[1] - v.cy - Y(p) * v.z);
        else if (Math.hypot(p.vx, p.vy) > 60 && !p.row[17]) p.a = Math.atan2(p.vy, p.vx);
      }
      const duel = order.length > 2 && a + b === 2 && (!team || a === 1) && !net.over;
      focus = lerp(focus, +duel, 1 - Math.exp(-dt * 5));
      if (duel) { const was = pulse; pulse = (pulse + rt) % .84; if (pulse < was || was < .16 && pulse >= .16) sfx("cup"); }
      const wood = woodS();
      for (let i = 0; i < W; i += 500) for (let j = 0; j < H; j += 500) put(x, wood, i + 250, j + 250);
      for (const i of [-1, 1]) {
        const X = v.cx + i * (v.cx - (v.portrait ? 25 : v.small ? 90 : 106));
        if (v.W >= 350 && (i > 0 || !v.portrait)) put(x, lanternS(), X, v.portrait ? 29 : v.small ? 35 : 55, v.portrait ? .45 : v.small ? .63 : .95, .05 * Math.sin(T * 2 + i));
      }
      if (focus > .01) { x.fillStyle = "#130703"; x.globalAlpha = focus * .68; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
      field(x, now, pending); hud(x, now, a, b); pending.length = 0;
    }
  };
}
