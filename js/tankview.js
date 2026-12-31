// 酒桶坦克。測試直接跑這裡的手機端，同一個畫面座標決定何時爆車。
import { headName, dimName, TEAM_TEXT, arrows, edgeMarks, nameWidth, stickOffset, screenTarget, reticle, TAU, clamp, rng, sprite, put, shade, rr, ell, lg, rg, txt, label, BODY, capS } from "./fx.js";
import { Playout, between, Walker, Crowd, Shots } from "./sync.js";
import { sfx, buzz } from "./audio.js";
import { countSeconds } from "../shared/games.js";
import { teamName } from "../shared/engine.js";

import * as G from "../shared/tank.js";
const INK = "#2a1610", GOLD = "#ffcf33", CREAM = "#fff3dc", RED = "#d5261c";
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export class TankClient {
  constructor(me) { this.me = me; this.play = new Playout(); this.tag = 0; this.buf = []; this.pos = {}; }
  reset(m) {
    this.rejoin = false; this.locked = this.hitId = this.aimId = this.view = this.autoAngle = null; this.before = null; this.buf.length = 0; this.ids = m.b.map(q => q[0]); this.rows = {}; this.pos = {}; this.fallen = {}; this.angles = {};
    this.walk = null; this.crowd = new Crowd(); this.late = []; this.wait = []; this.pending = []; this.next = this.burst = this.lastFire = this.reload = 0; this.warn = {};
    this.shots = new Shots(this.me, (s, dt) => G.fly(s, dt, this.grid), G.R);
    this.nameOrder=this.ids.slice().sort((a,b)=>Number(b===this.me)-Number(a===this.me));
    for (const q of m.b) { this.angles[q[0]] = [q[3], q[4]]; this.fallen[q[0]] = !!q[6]; }
  }
  push(m, now) {
    if (m.at <= this.last?.at) return;
    this.play.push(m.at, now);
    if (!this.last || m.rd !== this.last.rd || m.b.length!==this.ids.length || m.at - this.last.at > 500 || this.rejoin) this.reset(m);
    if (Number.isFinite(m.standing?.[0])) this.adjust=m.standing.map((v,i)=>v-m.sc[i]);
    this.totals=m.verdict?.sc || (this.adjust ? m.sc.map((v,i)=>v+(this.adjust[i] || 0)) : m.sc);
    if (m.grid !== this.last?.grid) this.grid = Uint8Array.from(m.grid, Number);
    const wasDown=this.my?.[6];
    this.buf.push(m); if (this.buf.length > 40) this.buf.shift(); this.last = m;
    for (const q of m.b) this.rows[q[0]] = q;
    const b = this.my = this.rows[this.me], S = this.shots;
    if (b) {
      if (!this.walk) {
        this.walk = new Walker(b, (p, dt) => {
          G.drive(p, dt, this.grid);
          for (const id of this.ids) {
            const q = this.rows[id];
            if (id !== this.me && !this.last.ghosts?.includes(id) && !q[6]) G.separate(p, q[1], q[2], this.grid);
          }
        }, 1/120);
        this.walk.b.dir = b[4]; this.walk.redo = true; this.walk.speed = G.SPEED;
        // 延遲抖動時，前後兩幀反向補差合計最多一成四。
        this.walk.easeLimit = .07;
      }
      if (wasDown && !b[6]) {
        this.walk.warp(b[1],b[2]); this.walk.b.dir=b[4];
        this.next=this.burst=0; this.locked=null;
        this.walk.at=-1e9; this.pending.length=0;
      }
      if (!b[6]) this.play.echo(this.walk.ack(b, now));
      this.pending = this.pending.filter(p => p.tag > b[15] && now - p.at < 800);
    }
    for (const v of m.e) {
      const [k, i, id, x, y, a, power, tag, n] = v;
      if (k === "wind") {
        this.warn[i] = { a:id, until:now + x * 1000 };
      } else if (k === "s") {
        delete this.warn[id];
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
    if (m.end) S.L = S.L.filter(s => this.wait.some(h => h.v[3] === s.i) || s.go?.some(h => !h.land));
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
    const p=this.walk, v=this.view;
    const target=screenTarget(this.last.b.filter(row=>{
      const q=this.pos[row[0]];
      return q && (!v?.margin || Math.abs(q[0]-v.cx)*v.z<=v.width/2-v.margin &&
        Math.abs(q[1]-v.cy)*v.z<=v.height/2-v.margin) && row[10]!==this.my[10] && !row[6] && !row[14] && row[7]!==2 && !this.last.ghosts?.includes(row[0]) &&
        G.direct(this.grid,p.x,p.y,q[0],q[1]);
    }),this.my[10],10,id=>this.pos[id],p.x,p.y,
      v?.cx ?? 0,v?.cy ?? 0,v ? v.width/(2*v.z) : Infinity,v ? v.height/(2*v.z) : Infinity,this.locked || this.hitId);
    this.aimId=target?.id;
    if (this.locked!==this.aimId) this.locked=null;
    if (this.aimId!==this.hitId) this.hitId=null;
    return target ? target.a : p.b.dir;
  }
  // 按下時圈著誰，放開就朝誰打。放開前對方閃走或別人更近都不換。
  mark(id) {
    const q=id && this.pos[id], r=this.rows[id];
    if (!q || !r || r[6] || r[14] || r[7]===2 || this.fallen[id]) return null;
    this.locked=this.aimId=id;
    return Math.atan2(q[1]-this.walk.y,q[0]-this.walk.x);
  }
  // 點射抓提前量：朝對方照現在走法、砲彈飛到時會在的地方打。被牆擋住就少抓一點。
  lead(id, a) {
    const q=id && this.pos[id], v=this.speed?.[id], p=this.walk;
    if (!q || !v || Math.hypot(v[0],v[1])<25) return a;
    for (let k=1; k>.2; k-=.25) {
      let t=0, X=q[0], Y=q[1];
      for (let i=0;i<3;i++) { t=Math.max(0,Math.hypot(X-p.x,Y-p.y)-G.R)/G.BALL; X=q[0]+v[0]*t*k; Y=q[1]+v[1]*t*k; }
      if (G.direct(this.grid,p.x,p.y,X,Y)) return Math.atan2(Y-p.y,X-p.x);
    }
    return a;
  }
  shoot(a, now, id) {
    if (!this.my || this.my[6] || this.last.end || now < this.next || !this.ammo) return;
    if (a == null) { a = this.mark(id) ?? this.aim(); this.locked=this.aimId; a=this.lead(this.aimId,a); } else this.locked=null;
    const tag = ++this.tag, power = this.pending.length ? 0 : this.my[9], count = power === 1 ? this.ammo : 1;
    this.reload = 1000 * G.CD;
    this.next = now + this.reload; this.pending.push({ tag, count, at: now });
    for (let n = 0; n < count; n++) this.shots.mine(G.marble(this.walk.x, this.walk.y, G.spread(a, n), power), tag, n);
    return { k: "f", rd: this.last.rd, a, s: tag, l: Math.round(this.lag || 0) };
  }
  frame(now, dt, mx, my, send) {
    if (!this.last) return [];
    const t = this.play.time(now, dt), ahead = this.play.ahead(now), S = this.shots, p = this.walk;
    this.lag = ahead - t;
    const { a, b, k } = between(this.buf, t);
    this.show = k >= 1 ? b : a;
    if (p && !this.last.end) {
      const o = p.step(mx, my, now, this.last.pre || this.my[6] ? 0 : dt); if (o) { send({ ...o, rd: this.last.rd }); this.retry = now + 100; }
      else if (now >= this.retry && this.my[11] < p.n) {
        send({ k:"i", x:p.b.mx, y:p.b.my, n:++p.n, rd:this.last.rd });
        p.sent.set(p.n, now); this.retry = now + 160;
      }
    }
    for (let i = 0; i < this.ids.length; i++) {
      const id = this.ids[i], self = id === this.me, q = a.b[i], r = b.b[i], u = this.angles[id];
      if (!this.wait.some(h => h.v[1] === id) && !S.hits.some(h => h.id === id && !h.land)) this.fallen[id] = !!this.rows[id][6];
const old=this.pos[id];
      this.pos[id] = this.last.ghosts?.includes(id) || this.rows[id][14] || this.fallen[id] && !S.dying(id) ? null : self ? [p.x, p.y] : this.crowd.at(id, q, r, k, dt);
      if (!self) {
        const q0=this.pos[id], v=(this.speed??={})[id]||=[0,0];
        if (!old || !q0 || Math.hypot(q0[0]-old[0],q0[1]-old[1])>60) v[0]=v[1]=0;
        else if (dt>0) { const u=Math.min(1,dt*12); v[0]+=((q0[0]-old[0])/dt-v[0])*u; v[1]+=((q0[1]-old[1])/dt-v[1])*u; }
      }
      // 畫面上的對手比自己的預測慢，貼身時補回這段間距。
      const point=this.pos[id];
      if (!self && p && point && !this.my[6] && (point[0]-p.x)**2+(point[1]-p.y)**2<4*G.R*G.R) {
        const body={x:point[0],y:point[1]};
        G.separate(body,p.x,p.y,this.grid,1);
        point[0]=body.x; point[1]=body.y;
      }
      u[0] = turn(q[3], r[3], Math.min(k, 1)); u[1] = self ? p.b.dir : turn(q[4], r[4], Math.min(k, 1));
    }
    // 等反彈播完再接最後一段。
    for (let j = 0; j < this.wait.length;) {
      const { v, at, until } = this.wait[j], id = v[1], i = v[3], s = i && S.find(z => z.i === i);
      if (s && !s.dead && s.hops < v[7] && now < until) { j++; continue; }
      S.hit(id, 1, i, at, v); this.wait.splice(j, 1);
    }
    const events = [];
    while (this.late.length && this.late[0][0] <= t) events.push(this.late.shift()[1]);
    for (const v of S.step(dt, t, ahead, this.ids, id => this.pos[id], (o, id) =>
      this.rows[id][7]!==2 && !this.rows[id][6] && this.rows[o][10] !== this.rows[id][10])) {
      const [kind, shot, h] = v;
      // 彈珠已在畫面上碰過車，就在原接觸點爆開，不追著車補飛。
      if (kind === "touch") {
        shot.contact = { id:h, pos:this.pos[h].slice(), time:now };
        events.push(["brush", shot.x, shot.y, shot.o]);
      }
      if (kind === "land") {
        if (h.data[2]===this.me && h.data[4]==="guard") this.hitId=h.id;
        const e = h.data, id = h.id;
        if (globalThis.HL && h.si) { const s = shot || S.find(z => z.i === h.si), p = this.pos[id]; HL.push(s && p ? +(Math.hypot(s.x - p[0], s.y - p[1]) - G.R - G.RAD).toFixed(1) : 999); }
        if (e[4] !== "guard") this.fallen[id] = true;
        const ball = shot || (h.si && S.find(s => s.i === h.si));
        // 破盾後車仍在走，晚到的確認沿用裁判記下的相對接觸點。
        if (!shot && h.si && e[8]!=null && (e[4]==="guard" || ball?.contact?.id!==id)) {
          const p=e[4]==="guard" && this.pos[id] || e.slice(5,7);
          events.push(["land",id,e[2],e[4],p,{i:h.si,o:e[2],hops:e[7],
            x:p[0]+(e[8]-e[5]),y:p[1]+(e[9]-e[6]),pierce:ball?.pierce}]);
        } else {
          events.push(["land", id, e[2], e[4], ball?.contact?.id === id ? ball.contact.pos : this.pos[id] || e.slice(5, 7), ball]);
        }
      // 碰到車的已經有火花，撞牆或飛完才揚灰。
      } else if (kind === "gone" && !shot.seen.length) events.push(["dust", shot.x, shot.y]);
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
const ballS = (c, risk) => sprite("tank:ball" + c + risk, 28, 28, x => {
  artOval(x,0,0,10,10,c,3,risk ? "#ef1408" : INK);
  artOval(x,-3,-4,3,2.5,CREAM);
});
const shieldS = () => sprite("tank:shield", 62, 62, x => {
  for (const inner of [false, true]) {
    if (inner) x.scale(.75, .75);
    x.beginPath(); x.moveTo(0, -24); x.lineTo(21, -16); x.quadraticCurveTo(23, 15, 0, 25); x.quadraticCurveTo(-23, 15, -21, -16); x.closePath();
    artPaint(x, inner ? null : lg(x, -19, -12, 16, 13, "#d0fff1", "#2cc4ef", "#0867bd"), 4, inner ? CREAM : INK);
  }
  txt(x,"1",0,0,30,CREAM,{w:900,f:BODY,o:"#095086",lw:3});
});

const BLUE = "#2785d6", COLORS = [BLUE, "#ed3c24", "#26995a", "#32618f", "#137b89", "#e95e83", "#8f5637", "#128262", "#c92c53", "#53b7bb", "#7086ba", "#606c7a"];
const words = (x, t, X, Y, s, c = CREAM, scale = 1) => label(x, String(t), X, Y, s, c, { f: BODY, w: 900, o: INK, lw: Math.max(3, s * .17) }, scale);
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
    if (c === "#eb3924") {
      artOval(x,0,0,15,15,null,4,CREAM); artOval(x,0,0,4,4,CREAM);
      for(let i=0;i<4;i++){ artLine(x,0,-12,0,-21,4,CREAM); x.rotate(Math.PI/2); }
    } else for(let i=0;i<4;i++){
      artLine(x,-7,-12,0,-20,4,INK); artLine(x,7,-12,0,-20,4,INK); x.rotate(Math.PI/2);
    }
  }
});
const fireMark = (covered,cool) => sprite("tank:fire"+covered+cool,82,82,x=>{
  if (covered) artOval(x,0,0,28,28,cool ? "#85190ead" : "#e52b18cf",3,CREAM);
  else artOval(x,0,0,37,37,"#48100fb5");
  artOval(x,0,0,15,15,null,4,CREAM);
  artOval(x,0,0,4,4,CREAM);
  for (const d of [-1,1]) {
    artLine(x,10*d,0,21*d,0,4,CREAM);
    artLine(x,0,10*d,0,21*d,4,CREAM);
  }
});
const scorchS = () => sprite("tank:scorch", 126, 126, x => {
  const r = rng(49);
  for (let j = 0; j < 19; j++) { x.rotate(2.4); artOval(x, r() * 42, 0, 13 + r() * 7, 4 + r() * 9, "#3a180d72"); }
  artOval(x, 0, 0, 48, 48, rg(x, 0, 0, 6, 48, "#20100cef", "#50241300"));
});
export function layout(W, H) {
  const wide = W >= H;
  return { wide, width: W, height: H, left: 0, top: 0, bottom: H,
    zoom:Math.max(1, Math.min(W,H) * (wide ? .16 : .14) / (G.R * 2)) };
}
function board(x, W, H) {
  for (let j = 0; j < H; j += 192) for (let i = 0; i < W; i += 256) put(x, plank(), i + 128, j + 96);
}
export function muzzle(x,y,a) {
  return [x+Math.cos(a)*59,y+Math.sin(a)*59];
}
const ringS = c => sprite("tank:ring"+c,76,80,x=>{
  artOval(x,0,10,34,27,"#2c0c0773");
  artOval(x,0,0,32,32,null,6,INK); artOval(x,0,0,32,32,null,4,c);
});
function drawTank(x, pos, c, body, a, phase, kick, shield, who) {
  const [X, Y] = pos;
  put(x,ringS(c),X,Y);
  x.save(); x.translate(X, Y - 2 - Math.sin(phase) * 1.5);
  if (kick > .48) artOval(x, Math.cos(a)*42, Math.sin(a)*42, 13*kick, 13*kick, "#fff9bf", 4, "#ff8426");
  x.translate(-Math.cos(a)*kick*3,-Math.sin(a)*kick*3); put(x, hullS(c), 0, 0, 1, body);
  const kx = -Math.cos(a) * kick * 6, ky = -Math.sin(a) * kick * 6;
  put(x, turretS(c), kx, ky, 1, a); who?.draw(x, kx * .5, ky * .5 + 9, 100, { a });
  x.restore();
  if (shield===1) put(x,shieldS(),X+22,Y+14,.78);
}

// 優先貼著車頂，上下錯開，擠滿再往兩側找空位。
export function tankTag(used, bodies, W, H, X, Y, w, radius) {
  const h=11, left=w+6, right=W-left, top=17, bottom=H-17;
  const base=clamp(Y-radius-h,top,bottom), center=clamp(X,left,right);
  let best, cost=Infinity;
  for (let i=0;i*24<=H && i*24<cost;i++) {
    for (let row=i ? -1 : 1;row<=1;row+=2) {
      const y=base+row*i*24;
      if (y<top || y>bottom) continue;
      for (const side of [-1,1]) {
        let x=center;
        for (let j=0;j<used.length;j++) {
          const q=used[j];
          if (Math.abs(y-q.y)>=h+q.h+2 || Math.abs(x-q.x)>=w+q.w+1.99) continue;
          x=q.x+side*(q.w+w+2);
          j=-1;
        }
        if (x<left || x>right) continue;
        let over=false;
        for (let k=0;k<bodies.length;k++) {
          const q=bodies[k];
          if (Math.abs(q.x-x)<w+q.w && Math.abs(q.y-y)<h+q.h) { over=true; break; }
        }
        const score=i*24+Math.abs(x-X)*1.4+(over ? 145 : 0);
        if (score<cost) { best={x,y,w,h}; cost=score; }
        if (x===center) break;
      }
    }
  }
  return best;
}

// 打擊回饋分三級。小的不停格不震動；中是破盾，大是擊倒。毫秒都是實際時間。
// 停格取 45 和 115，六十格的手機剛好停 50 和 117 毫秒，不會多卡一格。
const MID = { stop:45, shake:4, fade:200, buzz:24 }, BIG = { stop:115, shake:10, fade:360, buzz:60 };
const REST = 400, FLASH = 70, CATCH = 90;

// 同桌換局或有人離席，原本的人仍用原色。
const tableColors=new WeakMap();
export function tank(e) {

  const fx = e.fx, me = e.me, net = new TankClient(me), keys = {}, scars = [], bits = [], kick = {};
  let cols=G.N, fieldSize=G.W;
  const names = [], plates = [], bodies = [], notices = [], contact = [], tracks = {}, impacts = [];
  let cam, look, lastAim = 0, now = 0;
  let halt={at:-1e9,until:-1e9,stop:0}, hold=null, slip=null, jolt=null;
  const glows=[];
  // 停格只凍住畫出來的位置，net 裡的預測照走。放開後在九十毫秒內追上。
  const seen=id=>{
    const p=net.pos[id];
    if (!p || !hold && !slip) return p;
    if (hold) return hold.pos[id] || p;
    const q=slip.pos[id];
    return q ? [p[0]+q[0]*slip.k,p[1]+q[1]*slip.k] : p;
  };
  const shotAt=s=>{
    const q=hold ? hold.shots.get(s) : slip?.shots.get(s);
    return !q ? [s.x,s.y] : hold ? q : [s.x+q[0]*slip.k,s.y+q[1]*slip.k];
  };
  function grip() {
    const pos={}, shots=new Map();
    for (const id of net.ids) { const p=seen(id); if (p) pos[id]=[p[0],p[1]]; }
    for (const s of net.shots.L) shots.set(s,shotAt(s));
    slip=null; hold={pos,shots,v};
  }
  function letGo(rt) {
    const pos={}, shots=new Map(), gap=(a,x,y)=>Math.hypot(a[0]-x,a[1]-y)<80 ? [a[0]-x,a[1]-y] : null;
    for (const id in hold.pos) { const p=net.pos[id], d=p && gap(hold.pos[id],p[0],p[1]); if (d) pos[id]=d; }
    for (const [s,q] of hold.shots) { const d=gap(q,s.x,s.y); if (d) shots.set(s,d); }
    hold=null; slip={pos,shots,at:now-rt*1000,k:1}; contact.length=0;
  }
  // 只有當事人會進來。同級四百毫秒內只停一次，停到一半被擊倒就從頭算補到大的長度。
  function punch(level) {
    buzz(level.buzz);
    if (fx.calm) return;
    if (level.shake>=tremor()) jolt={at:now,...level};
    if (now-halt.at<REST && level.stop<=halt.stop) return;
    const at=now<halt.until ? halt.at : now;
    halt={at,until:at+level.stop,stop:level.stop};
    fx.stop=(halt.until-now)/1000;
  }
  const tremor=()=>jolt ? jolt.shake*Math.max(0,1-(now-jolt.at)/jolt.fade)**2 : 0;
  // 大圈一秒最多三個，別人的最多用掉兩個。
  function glow(mine,...ring) {
    while (glows.length && now-glows[0]>=1000) glows.shift();
    if (glows.length<(mine ? 3 : 2)) { glows.push(now); fx.ring(...ring); }
  }
  const colors=tableColors.get(e.sess) || new Map();
  tableColors.set(e.sess,colors);
  const seats=e.c.S?.players || [];
  const used=new Set(seats.map(p=>colors.get(p.id)));
  for (const p of seats) if (!colors.has(p.id)) {
    const c=COLORS.find(c=>!used.has(c)) || COLORS[colors.size%COLORS.length];
    colors.set(p.id,c); used.add(c);
  }
  const color=id=>{
    if (e.g.A) return e.g.A.includes(id) ? "#2983da" : "#ed4734";
    if (id===me) return GOLD;
    if (!colors.has(id)) {
      let hash=0;
      for(const ch of id) hash=(hash*31+ch.charCodeAt(0))>>>0;
      colors.set(id,COLORS[hash%COLORS.length]);
    }
    return colors.get(id);
  };
  function ball(x,s,X=s.x,Y=s.y) {
    const own = s.o === me, c = color(s.o);
    if (own && s.hops) artOval(x,X,Y,13,13,null,3,CREAM);
    put(x, ballS(c, !!(own && s.hops)), X, Y);
  }
  const send = m => e.sess.live({ ...m, r:e.g.r }), raw = id => e.c.raw(id), team = i => teamName(e.c.S, i);
  let joy, aim, mouse, t = 0, v, rd, firstHit, face = 0, rec = 0, opening;
  for (const id of [...(e.g.order || []), ...Object.keys(e.g.cpu || {})]) e.who?.(id, "bust"); // 倒數時先把每個人的圖備好
  const pt = event => { const r = e.el.getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  const aimAngle = () => {
    if (mouse && v && (!aim || aim.mouse) && net.walk) return Math.atan2(mouse[1] - v.oy - net.walk.y * v.z, mouse[0] - v.ox - net.walk.x * v.z);
    if (aim && !aim.cancel && Math.hypot(aim.x - aim.x0, aim.y - aim.y0) > 10) return Math.atan2(aim.y - aim.y0, aim.x - aim.x0);
    return null;
  };
  e.on("pointerdown", event => {
    if (net.last?.end) return;
    // 倒數剛出現、第一包位置還沒到也能按住。
    if (e.see || (e.g.ph!=="count" && (!v || !net.my))) return;
    event.preventDefault(); const [x, y] = pt(event);
    if (x < 60 && y < 60) return;
    try { e.el.setPointerCapture(event.pointerId); } catch {}
    const p = { id: event.pointerId, x, y, x0: x, y0: y, mouse: event.pointerType === "mouse" };
    mouse = p.mouse ? [x, y] : null;
    if (!p.mouse && x < e.W / 2) joy ??= p;
    else if (!aim && !net.my?.[6] && (e.live() || e.g.ph==="count")) {
      p.opening=!e.live(); p.mark=net.aimId; p.since=performance.now();
      aim = p;
      if (e.live() && net.ammo && performance.now() >= net.next) {
        send({ k:"aim", rd, a:aimAngle() ?? net.aim() });
        lastAim = performance.now() + 100;
      }
    }
  });
  function move(event) {
    const [x, y] = pt(event);
    if (event.pointerType === "mouse") mouse = [x, y];
    for (const p of [joy, aim]) if (p?.id === event.pointerId) {
      p.x = x; p.y = y;
      const d = Math.hypot(x - p.x0, y - p.y0);
      if (p === aim && !p.mouse) {
        if (d > 10) p.drag = true;
        p.cancel = p.drag && d <= 10;
      }
      if (p === joy && d > 42) { p.x0 = x - (x - p.x0) * 42 / d; p.y0 = y - (y - p.y0) * 42 / d; }
    }
  }
  function report(text,priority) {
    if (priority<2 && notices.some(n=>n.until>t && n.priority>priority)) return;
    if (priority<2) notices.length=0;
    else for (let i=notices.length-1;i>=0;i--) if (notices[i].priority<2 || notices[i].until<=t) notices.splice(i,1);
    notices.push({text,priority,until:t+(priority>=2 ? 1.35 : .95)});
    if (notices.length>2) notices.shift();
  }
  function flash(id, a) {
    const p = seen(id); if (!p) return;
    kick[id] = 1; sfx("cap");
    fx.burst(p[0] + Math.cos(a) * 44, p[1] + Math.sin(a) * 44, 4, { c: [CREAM, GOLD], a, w: 1.2, s: 8, v: 220, l: .15 });
  }
  function release(event) {
    if (joy?.id === event.pointerId) joy = null;
    if (aim?.id !== event.pointerId) return;
    if (event.type==="pointerup" && aim.opening && !e.live()) {
      move(event);
      if (!aim.cancel) opening={a:aimAngle()};
    }
    if (event.type === "pointerup" && e.live() && !aim.fired) {
      move(event); if (aim.cancel) { aim = null; buzz(8); return; }
      fire(aimAngle(),performance.now()-aim.since<450 ? aim.mark : null);
    }
    aim = null;
  }
  function fire(a,id) {
      const m = net.shoot(a, performance.now(), id);
      if (m) { face = m.a; rec = .38; send(m); flash(me, face); buzz(14); }
      else sfx("tick");
  }
  e.on("pointermove", move); for (const k of ["pointerup", "lostpointercapture", "pointercancel"]) e.on(k, release);
  const key = event => { if (!e.see) keys[event.code] = event.type === "keydown"; };
  const blur = () => { for (const k in keys) keys[k] = false; opening = mouse = joy = aim = null; };
  addEventListener("keydown", key); addEventListener("keyup", key); addEventListener("blur", blur);
  function event([k, id, by, why, p, shot, , , n]) {
    if (k === "s" && !n) flash(by, shot);
    if (k === "box") {
      const X = (id % cols + .5) * G.CELL, Y = (Math.floor(id / cols) + .5) * G.CELL;
      fx.burst(X, Y, 4, { k: "bit", c: ["#7c380e", "#faaa34", CREAM], s: 19, l: .52, v: 370, g: 400 }); sfx("crash");
    }
    if (k === "brush") fx.glance(id, by, why === me);
    if (k === "dust") fx.burst(id, by, 4, { c: ["#c3faff", "#fff"], v: 120, l: .2 });
    if (k === "item" && by === 3) {
      fx.ring(why, p, 62, GOLD, .27, 10);
      if (id===me) report("護盾可擋一發",0);
      if (id === me) { buzz(14); sfx("coin"); }
    }
    if (k !== "land") return;
    const [X, Y] = p;
    if (shot) contact.push({ id, p, shot });
    const source = shot && Number.isFinite(shot.vx) ? [-shot.vx,-shot.vy] : shot ? [shot.x-X,shot.y-Y] : null;
    const from = source ? Math.atan2(source[1],source[0]) : 0;
    impacts.push({id,p,from,at:t,born:now,guard:why === "guard"});
    const name = i => i === me ? "你" : raw(i);
    const cause = (e.g.A ? team(net.rows[by][10])+" " : "") + name(by) + "打爆" + name(id) + " +1";
    if (id===me || by===me || e.see || e.g.A && why!=="guard") {
      const guard=why==="guard";
      report(guard ? name(by)+"打碎"+name(id)+"的盾" : cause,guard ? 1 : id===me ? 3 : 2);
    }
    const mine = id === me || by === me;
    if (mine) punch(why === "guard" ? MID : BIG);
    if (why === "guard") { glow(mine, X, Y, 88, "#7df9ff", .3, 12); fx.burst(X, Y, 8, { k: "tri", c: "#bcffff" }); sfx("clink"); return; }
    if (by===me && !firstHit) firstHit={X,Y,until:t+.42};
    scars.push([X,Y,t]); if (scars.length>16) scars.shift();
    for (let i = 0; i < (fx.calm ? 0 : 1); i++) {
      const a = Math.random() * TAU, d = 100 + Math.random() * 180;
      bits.push({ x: X, y: Y, vx: Math.cos(a) * d-Math.cos(from)*135, vy: Math.sin(a) * d-Math.sin(from)*135, at: t, s: turretS(color(id)), a });
    }
    fx.burst(X, Y, 14, { c: [CREAM, GOLD, "#ff7026", RED], v: 480, s: 14, l: .46 });
    fx.burst(X, Y, 10, { k: "smoke", c: "#432618", v: 193, s: 28, l: .62 });
    glow(mine, X, Y, 110, CREAM, .3, 16); sfx("boom");
    if (by === me) e.feel?.score(false);
    if (id === me) { aim=null; rec=0; }
  }
  // 同一張底圖重用到換場、木箱破掉或螢幕轉向，避免把每一座迷宮留在 sprite 快取。
  const table = document.createElement("canvas");
  const field = document.createElement("canvas");
  let prevGrid, prevMap, prevW, prevH;
  function backdrop(x, W, H) {
    const map = net.show?.map ?? e.g.map, grid = net.grid;
    if (prevW !== W || prevH !== H || table.width !== x.canvas.width || table.height !== x.canvas.height) {
      prevW = W; prevH = H;
      table.width = x.canvas.width; table.height = x.canvas.height;
      const ctx = table.getContext("2d",{alpha:false}); ctx.scale(table.width / W, table.height / H); board(ctx, W, H);
    }
    // 桌面只補迷宮外露出的部分。
    const right=v.ox+fieldSize*v.z, bottom=v.oy+fieldSize*v.z;
    const sx=table.width/W, sy=table.height/H;
    const left=Math.ceil(v.ox+1), top=Math.ceil(v.oy+1);
    const r=Math.floor(right-1), b=Math.floor(bottom-1);
    if (left>0) x.drawImage(table,0,0,left*sx,table.height,0,0,left,H);
    if (r<W) x.drawImage(table,r*sx,0,(W-r)*sx,table.height,r,0,W-r,H);
    if (top>0) x.drawImage(table,0,0,table.width,top*sy,0,0,W,top);
    if (b<H) x.drawImage(table,0,b*sy,table.width,(H-b)*sy,0,b,W,H-b);
    if (prevGrid !== grid || prevMap !== map) {
      prevGrid = grid; prevMap = map;
      field.width = field.height = fieldSize;
      const ctx = field.getContext("2d",{alpha:false}), tile=floorS(map);
      for (let y=0; y<fieldSize; y+=880) for (let x=0; x<fieldSize; x+=880) put(ctx,tile,x+440,y+440);
      if (grid) for (let j = 0; j < grid.length; j++) if (grid[j]) put(ctx, wallS(grid[j], map), (j % cols + .5) * G.CELL, (Math.floor(j / cols) + .5) * G.CELL);
    }
  }
  function camera(dt) {
    const p = net.walk, own = net.pos[me] && !net.fallen[me], a = aimAngle();
    look = own ? a ?? (rec>0 && !aim ? face : net.autoAngle ?? p.b.dir) : 0;
    if (own && aim && !aim.cancel && net.ammo && now >= net.next && now >= lastAim) {
      send({k:"aim", rd, a:look}); lastAim = now + 120;
    }
    const {width:w,height:h} = v;
    if (hold && hold.v.width===w && hold.v.height===h) { Object.assign(v,hold.v); return; }
    if (e.see || !net.my) {
      const rows=e.g.A ? 1 : Math.ceil(net.ids.length/(w<490?4:6));
      v.oy=22+rows*21;
      v.cx=v.cy=fieldSize/2; v.z=Math.min(w-8,h-v.oy-4)/fieldSize;
      v.ox=w/2-v.cx*v.z;
      return;
    }
    const target = own ? [p.x,p.y] : null;
    v.z = v.zoom; v.margin=36*v.z;
    const hw = w/(2*v.z), hh = h/(2*v.z);
    if (target) {
      const k = fx.calm ? 1 : 1 - Math.exp(-dt*14);
      // 只在靠近角落時讓出搖桿的位置。
      const y = target[1], floor = (fieldSize-y)*v.z;
      const pad = Math.max(60, 204*clamp((h/2+22-floor)/72,0,1));
      const right = pad;
      const lead=own && !fx.calm && (net.aimId || a!=null) ? 44/v.z : 0;
      const edgeX = clamp(target[0]+Math.cos(look)*lead,hw,fieldSize-hw);
      let X = clamp(edgeX,target[0]-(w/2-right)/v.z,target[0]+(w/2-pad)/v.z);
      const Y = clamp(y+Math.sin(look)*lead,hh-85/v.z,fieldSize-hh+56/v.z);
      if (e.g.ph==="count" && Math.abs(X-p.x)*v.z<80 && Math.abs(Y-y)*v.z<78) X=p.x+(p.x<fieldSize/2 ? 90 : -90)/v.z;
      if (!cam || cam.w !== w || cam.back) cam = {x:X,y:Y,w};
      cam.x += (X-cam.x)*k; cam.y += (Y-cam.y)*k;
    }
    if (!own && cam) cam.back=true;
    v.cx = cam ? cam.x : fieldSize/2; v.cy = cam ? cam.y : fieldSize/2;
    // 首發擊破若越出視野，只退到能同時看見兩車的位置。
    if (firstHit && t<firstHit.until && !fx.calm) {
      const {X,Y}=firstHit;
      const above=Y<v.cy && Math.abs(X-v.cx)*v.z<165;
      const top=above ? 120 : 50;
      const px=own ? p.x : v.cx, py=own ? p.y : v.cy;
      v.z=Math.min(v.z,(w-100)/(Math.abs(X-px)||1),(h-top-50)/(Math.abs(Y-py)||1));
      v.cx=clamp(v.cx,Math.max(px,X)-(w/2-50)/v.z,Math.min(px,X)+(w/2-50)/v.z);
      v.cy=clamp(v.cy,Math.max(py,Y)-(h/2-50)/v.z,Math.min(py,Y)+(h/2-top)/v.z);
    }
    v.ox = v.left+w/2-v.cx*v.z; v.oy = v.top+h/2-v.cy*v.z;
  }
  function scene(x, m) {
    const mine = net.my && net.pos[me] && !net.fallen[me];
    x.save(); x.beginPath(); x.rect(v.left,v.top,v.width,v.height); x.clip();
    x.save(); x.translate(v.ox, v.oy); x.scale(v.z, v.z);
    x.drawImage(field,0,0);
    const visible = p => Math.abs(p[0]-v.cx)*v.z < v.width/2+52 && Math.abs(p[1]-v.cy)*v.z < v.height/2+62;
    while (scars.length && t-scars[0][2]>1.5) scars.shift();
    for (const [X,Y,born] of scars) put(x,scorchS(),X,Y,1,0,.28*(1-(t-born)/1.5));
    for (const [X, Y, k, born] of m.items) {
      if (k !== 3 || Math.abs(X-v.cx)>v.width/(2*v.z)+42 || Math.abs(Y-v.cy)>v.height/(2*v.z)+52) continue;
      const f = clamp((m.time - born) / .32, 0, 1);
      artOval(x, X, Y + 10, 26, 15, "#59270669", 4, GOLD); put(x, shieldS(), X, Y + (fx.calm ? 0 : Math.sin(t * 5 + X) * 3), fx.calm ? 1 : 1 + Math.sin(f * Math.PI) * .24);
    }
    const shove=o=>hold || fx.calm ? 0 : 14*Math.sin(clamp((t-o.at)/.2,0,1)*Math.PI);
    for (let i=net.nameOrder.length-1;i>=0;i--) {
      const id=net.nameOrder[i]; let p = seen(id); if (!p || net.fallen[id]) continue;
      for (const o of impacts) if (o.guard && o.id===id) { const d=shove(o); if (d) p=[p[0]-d*Math.cos(o.from),p[1]-d*Math.sin(o.from)]; }
      const q = net.rows[id], u = net.angles[id], own = id === me;
      if (!visible(p)) continue;
      const warn = net.warn[id], wind = !own && warn && warn.until > now;
      const aimA = own ? look : wind ? warn.a : u[0];
      if (wind || own && aim && !aim.cancel && !m.end) {
        const tip=muzzle(p[0],p[1],aimA);
        artLine(x,p[0],p[1],...tip,9,wind ? RED : GOLD);
        artLine(x,p[0],p[1],...tip,3,CREAM);
      }
      const track = tracks[id] || (tracks[id]={x:p[0],y:p[1],phase:0});
      if (!fx.calm) track.phase += Math.hypot(p[0]-track.x,p[1]-track.y) * .12;
      track.x=p[0]; track.y=p[1];
      const pending=!q[7] && (net.wait.some(h => h.v[1] === id && h.v[4] === "guard") || net.shots.hits.some(h => h.id === id && !h.land && h.data[4] === "guard"));
      const shield = own && q[7]===2 && net.pending.length ? 0 : q[7] || (pending ? 1 : 0);
      if (shield===2) x.globalAlpha=.48;
      drawTank(x, p, color(id), u[1], aimA, track.phase, fx.calm ? 0 : kick[id] || 0, shield, e.who?.(id, "bust"));
      x.globalAlpha=1;
      if (own && e.g.A) artOval(x,p[0],p[1],35,35,null,3,GOLD);
      if (shield===2 && net.last.safe?.[id] && !m.end) {
        const tenths=Math.max(1,Math.ceil(net.last.safe[id]*10));
        words(x,"保護"+(tenths/10).toFixed(1)+"秒",p[0],p[1]+25,14,"#b9faff");
      }
    }
    if (mine && net.aimId && net.pos[net.aimId] && !aim?.drag && !m.end && net.ammo && now>=net.next) reticle(x,...seen(net.aimId),40);
    if (mine) e.locate?.(...seen(me),38);
    for (const s of net.shots.L) if (s.mine || s.lag !== undefined) {
      if (mine && !s.mine && net.rows[s.o][10] !== net.my[10]) {
        const dx = net.walk.x-s.x, dy = net.walk.y-s.y, along = (dx*s.vx+dy*s.vy)/G.BALL;
        if (!s.dodged && s.along > 0 && along <= 0 && s.close && Math.hypot(dx,dy) < 65 && Math.hypot(dx,dy) > G.R+G.RAD) {
          s.dodged = true; sfx("brush");
        }
        s.along = along; s.close = along > 0 && along < 95 && Math.abs(dx*s.vy-dy*s.vx)/G.BALL < 65;
      }

      if (s.hops !== (s.bounced || 0)) { s.bounced = s.hops; sfx("ding"); fx.burst(s.x, s.y, 4, { c: CREAM, l: .2 }); }
      const [sx,sy]=shotAt(s);
      if (Math.abs(sx-v.cx)*v.z>v.width/2+44*v.z || Math.abs(sy-v.cy)*v.z>v.height/2+44*v.z) continue;
      artLine(x, sx, sy, sx - s.vx * .075, sy - s.vy * .075, 7, color(s.o) + "ae");
      ball(x,s,sx,sy);
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const o = bits[i], f = (t - o.at) / .64;
      if (f > 1) { bits.splice(i, 1); continue; }
      put(x, o.s, o.x + o.vx * f * .55, o.y + o.vy * f * .55 - Math.sin(f * Math.PI) * 85, 1 - f * .7, o.a + f * 12, 1 - f ** 4);
    }
    for (let i=impacts.length-1; i>=0; i--) {
      const o=impacts[i], f=(t-o.at)/.32;
      if (f>=1) { impacts.splice(i,1); continue; }
      const [X,Y]=o.p;
      if (o.guard) {
        for (const side of [-1,1]) {
          x.save(); x.translate(X+22+side*(4+(fx.calm ? 0 : f*32)),Y+14);
          x.rotate(side*(fx.calm ? .2 : f)); x.globalAlpha=1-f*f;
          x.beginPath(); x.rect(side<0 ? -25 : 0,-26,25,52); x.clip();
          put(x,shieldS(),0,0,.78); x.restore();
        }
      }
      if (!o.guard && t-o.at<.2) {
        const u=net.angles[o.id], d=shove(o);
        drawTank(x,[X-d*Math.cos(o.from),Y-d*Math.sin(o.from)],color(o.id),u[1]+d*.03,u[0],0,0,false,e.who?.(o.id,"bust"));
      }
    }
    fx.draw(x);
    // 即使這一格就爆，也要畫出車與彈珠接觸的瞬間。
    for (const { id, p, shot } of contact) {
      const u = net.angles[id];
      if (net.fallen[id]) drawTank(x, p, color(id), u[1], u[0], 0, 0, false, e.who?.(id, "bust"));

      ball(x,shot);
    }
    if (now>=halt.until) contact.length = 0;
    // 閃白疊在最上面，才不會被接觸那一格的車蓋掉。
    for (const o of impacts) if (now-o.born<FLASH) artOval(x,...(o.guard && seen(o.id) || o.p),27,27,"#fffdf0e0");
    x.restore();
    x.restore();
  }
  function tags(x,m) {
    const mine=net.my && net.pos[me] && !net.fallen[me];
    let nearest, distance=Infinity;
    const z=v.z, ox=v.ox, oy=v.oy;
    names.length = bodies.length = 0;
    const W = v.width, H = v.height;
    names.push(...plates);
    if (net.my && !e.see && !m.end) {
      plates.push({x:W-82,y:H-84,w:38,h:38});
      bodies.push({x:joy?.x0 ?? 82,y:joy?.y0 ?? H-84,w:57,h:57},{x:W-82,y:H-84,w:57,h:57});
    }
    if (mine) {
      names.push({x:joy?.x0 ?? 82,y:joy?.y0 ?? H-84,w:62,h:64},{x:W-82,y:H-84,w:62,h:72});
    }
    for (const s of net.shots.L) {
      const [sx,sy]=shotAt(s), x=ox+sx*z, y=oy+sy*z;
      if (x>=-12*z && y>=-12*z && x<=W+12*z && y<=H+12*z) names.push({x,y,w:12*z,h:12*z});
    }
    for (const id of net.ids) {
      const p=seen(id); if (!p || net.fallen[id]) continue;
      const X=ox+p[0]*z, Y=oy+p[1]*z, c=color(id);
      if (mine && !m.ghosts?.includes(id) && net.rows[id][10]!==net.my[10]) {
        const d=(p[0]-net.walk.x)**2+(p[1]-net.walk.y)**2;
        if (d<distance) { distance=d; nearest={x:p[0],y:p[1],color:c}; }
      }
      if (X<0 || X>W || Y<0 || Y>H) continue;
      const body={x:X,y:Y-4*z,w:34*z,h:36*z};
      names.push(body); bodies.push(body);
    }

    const start=plates.length;
    for (const id of net.nameOrder) {
      const p=seen(id);
      if (!p || net.fallen[id]) continue;
      const X=ox+p[0]*z, Y=oy+p[1]*z, own=id===me;
      if (X<0 || X>W || Y<0 || Y>H) continue;
      const name=own ? "你" : raw(id), size=own ? 16 : 14;
      const half=nameWidth(name,size)/2+3, y=Math.max(17,Y-43*z-9);
      const tag={x:clamp(X,half,W-half),y,w:half,h:9,id,name,size};
      tag.alpha=dimName(mine ? bodies.slice(0,2) : null,tag.x,y,half*.6,9);
      plates.push(tag);
      names.push(tag);
    }
    for (let i=start;i<plates.length;i++) {
      const tag=plates[i], {name,size,id}=tag, own=id===me;
      headName(x,name,tag.x,tag.y,size,own ? GOLD : e.g.A ? TEAM_TEXT[net.rows[id][10]] : CREAM,tag.alpha);
    }
    if (nearest) {
      x.save(); x.translate(v.left,v.top);
      const marks=edgeMarks([nearest],net.walk,v.cx,v.cy,v.z,W,H,names);
      if (marks.length) {
        marks[0].angle=Math.atan2(nearest.y-net.walk.y,nearest.x-net.walk.x);
        arrows(x,marks);
      }
      x.restore();
    }
  }
  function hud(x, m, W, H) {
    plates.length=0;
    if (!m) return;
    const mid=W/2, player=net.my && !e.see;
    const waiting=net.wait.length || net.shots.hits.some(h => !h.land);
    if (!waiting || !net.before) net.before=m;
    const scores=net.totals;
    const remain=net.last.end ? 0 : Math.ceil(m.l);
    e.feel?.clock(remain);
    const entries=e.g.A ? [0,1].map(i=>[team(i),scores[i],player && e.g.A.includes(me)===(i===0)]) :
      player ? [["你",net.before.b.find(q=>q[0]===me)?.[8]??0,true]] :
      net.before.b.map(q=>[q[0]===me?"你":raw(q[0]),q[8],q[0]===me]);
    const lines=Math.max(1,Math.ceil(entries.length/(W<490?4:6))), per=Math.max(1,Math.ceil(entries.length/lines));
    const width=Math.min(W-(W<490?68:136),84+per*(player ? 119 : 160)), left=W<490?62:mid-width/2, unit=(width-64)/per;
    plates.push({x:left+width/2,y:5+lines*10.5+5,w:width/2+6,h:lines*10.5+11},{x:30,y:30,w:35,h:35});
    artBox(x,left,5,width,lines*21+10,9,"#39170ef2");
    artBox(x,left,5,64,lines*21+10,9,remain<=10 ? RED : "#92301c");
    words(x,remain+"秒",left+32,11+lines*10,18,CREAM);
    entries.forEach(([name,n,mine],i)=>{
      const text=name+" "+n;
      words(x,text,left+64+(i%per+.5)*unit,21+Math.floor(i/per)*21,15,e.g.A ? ["#8cd6ff","#ff9c85"][i] : mine?GOLD:CREAM,Math.min(1,(unit-6)/nameWidth(text,15)));
    });
    let top=lines*21+18;
    if (player && net.my[7]===2 && notices.length===1 && notices[0].priority===3) notices.length=0;
    for (const notice of notices) if (t<notice.until) {
      const w=Math.min(W-96,nameWidth(notice.text,16)+26);
      plates.push({x:mid,y:top+13,w:w/2+6,h:19});
      artBox(x,mid-w/2,top,w,26,8,notice.priority===3 ? "#9c1e12" : "#381b11ed");
      words(x,notice.text,mid,top+13,16,CREAM,Math.min(1,(w-12)/nameWidth(notice.text,16)));
      top+=29;
    }
    const y=H-84, z=Math.min(.92,H/445,W/680);
    if (player && net.fallen[me] && !m.end) {
      plates.push({x:mid,y:H-35,w:60,h:20});
      words(x,"馬上回場",mid,H-35,21,GOLD);
    }
    if (player && !m.end) {
      const stick=(q,X,c)=>{
        const y=q?.y0 ?? H-84; X=q?.x0 ?? X;
        const [dx,dy]=stickOffset(q,e.live() && net.walk?.b,3.15), k=.57*z;
        const covered = net.ids.some(id => {
          const p = net.pos[id];
          return p && !net.fallen[id] && (v.ox+p[0]*v.z-X)**2+(v.oy+p[1]*v.z-y)**2 < (65*z+39*v.z)**2;
        });
        if (covered) x.globalAlpha=e.g.ph==="count" ? .64 : .2;
        put(x,stickS(c,false),X,y,z);
        put(x,stickS(c,true),X+dx*k,y+dy*k,z);
        x.globalAlpha=1; return covered;
      };
      stick(joy,82,"#f4b33c");
      const X=W-82, covered=stick(null,X,"#eb3924");
      const cool=e.live() && (!net.ammo || now<net.next || net.fallen[me]);
      if (covered || cool) put(x,fireMark(covered,cool),X,y,z);
    }
    if (e.g.ph==="count" && player) {
      const n=countSeconds("tank",e.g,e.sess.now());
      const cy=H/2;
      plates.push({x:mid,y:cy,w:46,h:40});
      artOval(x,mid,cy,34,34,"#8e1f12",3,GOLD);
      words(x,n?String(n):"開打",mid,cy,n?43:23,CREAM);
    }
  }
  return {
    off: [e.sess.on("back", () => { net.rejoin = true; }), e.sess.on("w", m => { if (m.k === "tank") net.push(m, performance.now()); })],
    end() { field.width = table.width = 0; removeEventListener("keydown", key); removeEventListener("keyup", key); removeEventListener("blur", blur); },
    step(x, dt, W, H) {
      now = performance.now();
      const rt = e.raw || dt;
      t += dt; rec -= dt;
      const prev = v; v = layout(W, H);
      if (prev) { v.ox=prev.ox; v.oy=prev.oy; v.z=prev.z; }
      rd=net.last?.rd;
      if (net.grid) { cols=Math.sqrt(net.grid.length); fieldSize=cols*G.CELL; }
      for (const id in kick) kick[id] = Math.max(0, kick[id] - dt * 7);
      let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      let my = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
      if (joy) { mx += (joy.x - joy.x0) / 21; my += (joy.y - joy.y0) / 21; }
      const d = Math.hypot(mx, my), k = d < .15 || !e.live() && e.g.ph!=="count" ? 0 : 1 / Math.max(d, 1);
      const events=net.frame(now, rt, mx * k, my * k, send);
      if (hold && now>=halt.until) letGo(rt);
      if (slip && !(slip.k=Math.max(0,1-(now-slip.at)/CATCH))) slip=null;
      for (const ev of events) event(ev);
      if (!net.show) return;
      fx.sh=tremor();
      camera(rt);
      if (net.my && !net.fallen[me]) {
        net.view=v;
        net.autoAngle=net.aim(); net.autoAngle=net.lead(net.aimId,net.autoAngle);
        if (!aim?.drag && net.aimId) net.locked=net.aimId;
        if (!aim?.drag && rec<=0) look=net.autoAngle;
        if (e.live() && opening) {
          fire(opening.a);
          opening=null;
        }
      }
      const off = fx.off(); x.save(); x.translate(...off); backdrop(x, W, H);
      scene(x, net.show);
      x.restore(); hud(x, net.show, W, H);
      x.save(); x.translate(...off); tags(x,net.show); x.restore();
      // 命中那一格照常畫完，下一格起才凍住。
      if (!hold && now<halt.until) grip();
    }
  };
}
