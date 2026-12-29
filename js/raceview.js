// 外送飆車。同步也給虛擬手機跑，不靠繪圖或計時器。
import { Walker, Playout, between, Crowd, Shots } from "./sync.js";
import { tagLayout, teamMark, TAU, clamp, lerp, sprite, put, shade, rr, ell, txt, label, BODY, rng } from "./fx.js";
import { sfx, buzz, heat } from "./audio.js";
import { poseS } from "./arcade.js";
import { FK } from "../shared/arena.js";
import * as G from "../shared/race2.js";

export class RaceSync {
  constructor(me, map, send) {
    this.me = me; this.map = G.MAPS[map]; this.send = send;
    this.players = Object.create(null); this.buf = []; this.reset();
  }
  reset() {
    this.play = new Playout(); this.crowd = new Crowd(); this.shots = new Shots(this.me, G.fly, G.R);
    this.P = null; this.buf.length = 0; this.pending = []; this.cmd = []; this.seq = 0; this.tm = null;
    this.players = Object.create(null); this.rejoin = false; this.last = null;
  }
  // 用收到的車速、轉角和碰撞力重跑尚未確認的操作。保留上一格的顯示位置，由 Walker 消掉誤差。
  ack(q, now) {
    if (!this.P) { this.P = new Walker(q, (b, dt) => G.drive(this.map, b, dt), 1/120); this.P.n = q[11]; }
    const P = this.P, b = P.b, x = P.x, y = P.y, ms = P.ack(q, now);
    if (ms !== null) this.play.echo(ms);
    Object.assign(b, { a: q[3], v: q[4], s: q[13], d: q[14], spin: q[15], boost: q[16], big: q[17], charge: q[18], slow: q[19],
      pull: q[20], push: q[21], kick: q[22], slip: q[25], safe: q[7], wall: 0, bump: 0 });
    G.point(this.map, b.s, b.d, b);
    const last = this.last ?? now;
    let t = Math.min(last, Math.max(last - 260, now - (ms ?? this.play.rtt)));
    while (this.cmd.length > 1 && this.cmd[1].n <= q[11]) this.cmd.shift();
    for (let i = 0; t < last && !q[23] && !this.latest.end;) {
      while (this.cmd[i + 1]?.at <= t) i++;
      const m = this.cmd[i]; if (m) { b.mx = m.x; b.my = m.y; }
      const dt = Math.min(1000 / 60, last - t); G.drive(this.map, b, dt / 1000); t += dt;
    }
    const m = this.cmd.at(-1); if (m) { b.mx = m.x; b.my = m.y; }
    P.ex = x - b.x; P.ey = y - b.y;
    this.seq = Math.max(this.seq, q[24]);
  }
  push(m, now) {
    const prev = this.latest;
    if (prev && prev.r === m.r && m.at <= prev.at) return;
    const fresh = !prev || this.rejoin || m.r !== prev.r || m.at - prev.at > 500 || now - this.play.last > 1200;
    if (fresh) this.reset();
    this.latest = m; this.play.push(m.at, now); this.buf.push(m); if (this.buf.length > 40) this.buf.shift();
    if (fresh) this.ids = m.b.map(q => q[0]);
    this.my = m.b.find(q => q[0] === this.me);
    if (this.my && !this.my[6]) this.ack(this.my, now); else this.P = null;
    const S = this.shots;
    for (const v of m.e) {
      if (v[0] === "s" && v[7] === 2) {
        if (v[2] === this.me) S.link(v[1], v[6], 0);
        if (!S.find(s => s.i === v[1])) S.add({ ...G.egg(v[3], v[4], v[5]), i: v[1], o: v[2] }, m.at);
      } else if (v[0] === "hit" && v[4] === 2) {
        if (!S.find(s => s.i === v[2])) S.add({ ...G.egg(v[5], v[6], 0), i: v[2], o: v[3] }, m.at);
        S.hit(v[1], 1, v[2], m.at, v);
      } else if (v[0] === "x") S.end(v[1], v[2], v[3]);
      else this.pending.push([m.at, v]);
    }
    for (const [i, o, x, y, vx, vy, life, oil] of m.air) {
      if (!oil && !S.find(s => s.i === i)) S.add({ i, o, x, y, vx, vy, rad: 14, life }, m.at);
    }
  }
  use(now) {
    const q = this.my, P = this.P;
    if (this.rejoin || !P || !q[8] || q[23] || q[15] || this.latest.end || this.seq > q[24] && now - this.sent < 650) return;
    const s = this.seq + 1, l = this.play.ahead(now) - (this.tm ?? this.latest.at);
    if (this.send({ k: "f", s, l, r: this.latest.r }) === false) return;
    this.sent = now; this.seq = s;
    if (q[8] === 2) this.shots.mine(G.egg(P.x, P.y, P.b.a), s, 0);
  }
  step(now, dt, turn = 0, drift = 0) {
    const m = this.latest, ev = []; if (!m || this.rejoin) return ev;
    if (this.last != null && now - this.last > 500) {
      this.reset(); this.latest = null; this.push({ ...m, e: [] }, now); dt = 0;
    }
    this.last = now;
    const P = this.P, S = this.shots, tm = this.tm = this.play.time(now, dt), { a, b, k } = between(this.buf, tm);
    this.time = P ? m.t0 + (m.end ? 0 : clamp((this.play.ahead(now) - m.at) / 1000, 0, .2)) : lerp(a.t0, b.t0, k);
    this.air = b.air;
    if (P && !this.my[23] && !m.end && now - this.play.last < 400) {
      const o = P.step(turn, +drift, now, dt);
      if (o) { this.cmd.push({ ...o, at: now - dt * 1000 }); if (this.cmd.length > 80) this.cmd.shift(); this.send({ ...o, r: m.r }); }
    } else if (P) { P.ex *= Math.exp(-dt * 14); P.ey *= Math.exp(-dt * 14); }
    for (let i = 0; i < b.b.length; i++) {
      const u = a.b[i], v = b.b[i], id = v[0], mine = id === this.me && P, q = mine ? this.my : v;
      const p = this.players[id] ??= { id, spin: q[15] && !S.dying(id) && !this.pending.some(([,v]) => v[0] === "hit" && v[1] === id) ? q[15] : 0, pos: [q[1], q[2]], a: q[3], pop: 0 };
      const pos = mine ? [P.x, P.y] : this.crowd.at(id, u, v, k, dt);
      if (!q[6] && !p.q?.[6] && dt > 0) {
        const dx = pos[0] - p.pos[0], dy = pos[1] - p.pos[1], dist = Math.hypot(dx, dy);
        const max = dt * 760;
        if (dist > max) { pos[0] = p.pos[0] + dx * max / dist; pos[1] = p.pos[1] + dy * max / dist; }
      }
      p.q = q; p.pos = pos; p.x = pos[0]; p.y = pos[1]; p.big = q[17]; p.spin = Math.max(0, p.spin - dt);
      p.pop = Math.max(0, p.pop - dt * 4);
      const dir = mine ? P.b.a : u[3] + G.angle(v[3] - u[3]) * Math.min(1, k);
      p.a += G.angle(dir - p.a) * (1 - Math.exp(-dt * (mine ? 35 : 24)));
    }
    const at = id => this.players[id]?.q[6] ? null : this.players[id]?.pos;
    for (const [k, s, h] of S.step(dt, tm, this.play.ahead(now), this.ids, at, (o, id) =>
      this.players[o]?.q[10] !== this.players[id]?.q[10] && !this.players[id]?.q[7])) {
      if (k === "touch" || k === "land" && s) {
        const p = this.players[k === "touch" ? h : h.id];
        ev.push(["touch", p.id, s, s.x, s.y]);
      }
      if (k === "land") ev.push(h.data);
    }
    for (let i = 0; i < this.pending.length;) {
      const [t, v] = this.pending[i], p = this.players[v[1]];
      if (v[0] === "hit") {
        if (!p || Math.hypot(p.x - v[5], p.y - v[6]) > G.radius(p) + 31) {
          if (tm - t < 450) { i++; continue; }
          this.pending.splice(i, 1); continue;
        }
      } else if (t > tm && v[1] !== this.me) { i++; continue; }
      ev.push(v); this.pending.splice(i, 1);
    }
    for (const v of ev) if (v[0] === "hit") this.players[v[1]].spin = .8;
    return ev;
  }
}

const INK = "#2a1610", RED = "#e03921", GOLD = "#ffcc37", CREAM = "#fff4d4", TIRE = "#251d20";
const PAINT = ["#dc3522", "#3283c2", "#ec9b27", "#398365", "#66c1ce", "#ee6859", "#a8b84d", "#a87249", "#d58d98", "#347586", "#ad4338", "#e7bd64"];
function ink(x, c, w = 0, line = INK) {
  if (c) { x.fillStyle = c; x.fill(); }
  if (w) { x.lineWidth = w; x.strokeStyle = line; x.lineJoin = x.lineCap = "round"; x.stroke(); }
}
function box(x, a, b, w, h, r, c, l, line) { rr(x, a, b, w, h, r); ink(x, c, l, line); }
function oval(x, a, b, r, s, c, l, line) { ell(x, a, b, r, s); ink(x, c, l, line); }
function poly(x, v, c, w, line) {
  x.beginPath(); x.moveTo(v[0], v[1]); for (let i = 2; i < v.length; i += 2) x.lineTo(v[i], v[i + 1]);
  if (c) x.closePath(); ink(x, c, w, line);
}
const word = (x, t, X, Y, n, c = CREAM, z = 1) => label(x, t, X, Y, n, c, { w: 900, f: BODY, o: INK, lw: n * .22 }, z);
const arrow = (x, X, Y, c, z = 1) => { x.save(); x.translate(X, Y); x.scale(z, z); poly(x, [-12,-16,0,-16,14,0,0,16,-12,16,1,0], c); x.restore(); };
function lantern(x, a, b) {
  oval(x, a, b, 26, 27, "#ff99331a"); box(x, a - 2, b, 4, 24, 1, GOLD);
  box(x, a - 7, b - 17, 14, 34, 3, GOLD, 3); oval(x, a, b, 15, 14, RED, 2.6);
  oval(x, a, b, 9, 13, "#ff5d28", 1.4, "#b92312"); oval(x, a - 3, b - 3, 4, 8, "#ffb84c");
}
const stall = (map, j, flip, sign) => sprite("rcShop" + map + j + flip + sign, 158, 164, x => {
  if (map === 1) {
    oval(x, 6, 9, 48, 50, "#15373899");
    for (const [a, b, r] of [[0,12,33],[-26,0,29],[26,-4,28],[0,-19,32]]) {
      oval(x, a, b, r, r, "#275648", 3); oval(x, a, b - 7, r - 2, r - 4, j ? "#5f9b54" : "#398564");
      oval(x, a - 6, b - 14, r * .55, 8, "#b8c959");
    }
    lantern(x, 42, 34); return;
  }
  const c = map === 2 ? "#477472" : [RED, "#248581", "#ce6323"][j];
  box(x, -58, -56, 130, 126, 10, "#240f0b99");
  box(x, -63, -68, 126, 124, 8, "#8b4229", 5);
  box(x, -56, 7, 112, 38, 4, "#ffc55f", 3);
  for (let i = -45; i <= 45; i += 15) { box(x, i - 6, 16, 12, 21, 3, i % 2 ? "#ba4824" : "#41736a", 2); oval(x, i, 17, 5, 3, CREAM); }
  for (let i = 0; i < 8; i++) {
    const a = -68 + i * 17, y = map === 2 ? Math.sin(i / 7 * Math.PI) * 10 : 0;
    box(x, a, -63 + y, 17, 75, 5, i % 2 && map !== 2 ? CREAM : c, 2);
    box(x, a + 2, -59 + y, 4, 56, 2, "#ffffff42");
    box(x, a, 2 + y, 17, 13, 5, i % 2 && map !== 2 ? "#e5cca2" : shade(c, -.25), 2);
  }
  box(x, -53, -48, 106, 40, 6, INK, 3, GOLD);
  x.save(); x.translate(0,-26); if (flip) x.rotate(Math.PI);
  if (sign) txt(x, (map ? ["茶行","糕餅","藥舖"] : ["熱炒","鹽酥雞","豆花"])[j], 0, 0, 25, CREAM, { f: BODY, w: 900 });
  else for (const i of [-1,0,1]) oval(x,i*25,0,7,7,GOLD);
  x.restore();
  lantern(x, -54, 41); lantern(x, 54, 41);
}, 1.5);
const ground = map => sprite("rcTile" + map, 240, 240, x => {
  const r = rng(8);
  x.fillStyle = ["#653c30", "#236873", "#96614b"][map]; x.fillRect(-120,-120,240,240);
  if (map === 1) {
    for (let i = 0; i < 40; i++) { const a = r() * 200 - 110, b = r() * 240 - 120; poly(x,[a,b,a+10,b+3,a+20,b],null,3,"#80c1ae66"); }
  } else {
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) box(x, j * 80 - 119, i * 40 - 119, 78, 38, 4, i % 2 ? "#230d0b24" : "#f7b37114");
    for (let i = 0; i < 80; i++) oval(x, r() * 240 - 120, r() * 240 - 120, 2, 2, "#ffd98c33");
  }
}, 1);
const signSize = { grit:[84,70], arrow:[60,48], egg:[34,38], oil:[68,62], box:[52,58], cart:[70,70] };
const roadSign = k => sprite("rcSign" + k, ...(signSize[k] || [104,94]), x => {
  if (k === "grit") {
    for(let i=0;i<8;i++) box(x,i*9-39,Math.sin(i*13)*30,4+i%3,2,1,i%2?"#25151435":"#fff4d420");
    box(x,-30,-2,56,3,1,"#180d0b20"); box(x,-36,4,44,2,1,"#180d0b1c");
  } else if (k === "water") {
    oval(x, 0, 0, 39, 33, "#327b97", 3, "#173948"); oval(x, -4, -5, 35, 26, "#5cbcd4");
    oval(x, 16, 10, 24, 16, "#5cbcd4"); oval(x, 6, -9, 18, 3, "#b2eff7"); oval(x, -17, 1, 6, 3, "#e4fafb");
  } else if (k === "pad") {
    box(x,-43,-37,86,74,8,"#9d3917",4); box(x,-39,-33,78,66,5,GOLD);
    for (let i = -1; i <= 1; i++) { arrow(x, i * 21, 2, "#be461a", 1.5); arrow(x, i * 21, -2, CREAM, 1.42); }
  } else if (k === "box") {
    box(x,-22,-19,44,44,7,"#c75513",4); box(x,-22,-25,44,42,7,GOLD,3);
    box(x,-18,-21,36,34,5,"#ff941d",2,CREAM); txt(x,"？",2,-3,30,CREAM,{ w:900, f:BODY, o:INK, lw:4 });
    oval(x,-15,-20,3,3,"#fff");
  } else if (k === "cart") {
    oval(x, 2, 9, 32, 24, "#2a16107a");
    for (const a of [-24,24]) box(x,a-5,-10,10,31,4,TIRE,2);
    box(x,-22,-25,44,50,4,"#995327",4); box(x,-20,-26,40,44,3,"#f1af58",2);
    for (let i = 0; i < 6; i++) oval(x, i%2 * 17-9, (i>>1)*13-18, 8, 7, i%3 ? "#8cb73b" : RED, 2);
    box(x,-28,-4,56,8,2,CREAM,2);
  } else if (k === "oil") {
    oval(x,0,0,31,28,TIRE,3); oval(x,8,0,19,17,"#42353a"); oval(x,7,-10,11,3,"#ac976f");
  } else if (k === "egg") {
    oval(x,0,3,14,14,"#76351c",3); oval(x,0,-3,12,14,"#fff0c1",2); oval(x,1,-3,7,7,"#ec8b21");
  } else { arrow(x,-10,0,"#ffe4a778",1.35); arrow(x,11,0,"#ffe4a778",1.35); }
}, 2);

// 路肩、分隔島和路面一次取樣，畫面外的路段和攤車不用貼。
function scenery(m, map) {
  const N = Math.ceil(m.L / 28), edges = [], shops = [], marks = [], grit = [];
  const random = rng(83);
  for(let i=0;i<220;i++) grit.push(G.point(m, m.L*random(), (random()-.5)*330));
  for (let i = 0; i <= N; i++) {
    const s = i * m.L / N, f = G.point(m, s).bend, hi = G.width(f), a = G.nose(f);
    edges.push([-G.EDGE - 33, hi + 33, -G.EDGE - 13, hi + 13, -G.EDGE, hi, 154 - 16*a, 154 + 16*a, -84, 84].map(d => G.point(m, s, d)));
  }
  for (let i = 0; i < 42; i++) {
    const s = i * m.L / 42, p = G.point(m, s);
    marks.push(p);
    for (const side of [-1,1]) {
      if (side > 0 && p.bend > 0 && i % 3) continue;
      const q = G.point(m, s, side < 0 ? -321 : G.width(p.bend) + 137);
      shops.push({ ...q, a: q.road + (side < 0 ? 0 : Math.PI), j: i % 3 });
    }
  }
  // 路面固定，讓畫布裁切視野外的路段。
  const trace = (draw, fill, stroke, width) => {
    const path = typeof Path2D === "function" ? new Path2D() : null;
    if (path) draw(path);
    return x => {
      if (!path) { x.beginPath(); draw(x); }
      if (fill) { x.fillStyle = fill; if (path) x.fill(path); else x.fill(); }
      if (stroke) {
        x.lineWidth = width; x.strokeStyle = stroke;
        if (path) x.stroke(path); else x.stroke();
      }
    };
  };
  const bands = [[0,1,"#be8861"],[2,3,CREAM],[4,5,["#564846","#525559","#675146"][map]],[6,7,"#bf3826"]];
  const road = bands.map(([l,r,c]) => trace(path => {
    path.moveTo(edges[0][l].x,edges[0][l].y);
    for (let i=1;i<=N;i++) path.lineTo(edges[i][l].x,edges[i][l].y);
    for (let i=N;i>=0;i--) path.lineTo(edges[i][r].x,edges[i][r].y);
    path.closePath();
  },c,l!==6 && INK,4));
  for (const [a,b] of [[2,4],[3,5],[6,7],[8,8],[9,9]]) {
    road.push(trace(path => {
      for(let i=0;i<N;i++) {
        if(!(i%(a===b?3:2))) continue;
        const e=edges[i], f=edges[i+1];
        path.moveTo(e[a].x,e[a].y);
        if(a!==b){path.lineTo(e[b].x,e[b].y);path.lineTo(f[b].x,f[b].y);}
        path.lineTo(f[a].x,f[a].y);
        if(a!==b) path.closePath();
      }
    },a!==b && (a===6?CREAM:RED),a===b && "#fbe4c23b",3));
  }
  const finish = G.point(m, 0);
  return (x, X, Y, w, h, t) => {
    const inView = (p, pad = 122) => Math.abs(p.x - X) < w + pad && Math.abs(p.y - Y) < h + pad;
    for (let a = Math.ceil((X - w - 121) / 240) * 240; a < X + w + 121; a += 240)
      for (let b = Math.ceil((Y - h - 121) / 240) * 240; b < Y + h + 121; b += 240) put(x, ground(map), a, b, 1.005);
    for (const p of shops) if (inView(p)) {
      const sign = Math.abs(p.x-X)<w-82 && Math.abs(p.y-Y)<h-100;
      put(x, stall(map,p.j,Math.cos(p.a)<0,sign), p.x,p.y,1,p.a);
    }
    x.lineJoin=x.lineCap="round";
    for (const paint of road) paint(x);
    for(const p of grit) if(inView(p,56)) put(x,roadSign("grit"),p.x,p.y,1,p.road);
    for (const p of marks) if (inView(p,36)) put(x, roadSign("arrow"), p.x,p.y,.9,p.road);
    if (Math.abs(X) < w + 90 && Math.abs(Y - finish.y) < h + 220) {
      for (let j = 0; j < 20; j++) for (let i = -1; i <= 0; i++) {
        x.fillStyle = (i+j)%2 ? CREAM : INK; x.fillRect(i*18, finish.y+(j-10)*18,18.5,18.5);
      }
      for (const j of [-1,1]) if(Math.abs(X)<w-78 && Math.abs(finish.y+j*211-Y)<h-49){ box(x,-60,finish.y+j*211-19,120,38,8,RED,4); word(x,"終點",0,finish.y+j*211,24); }
    }
    for (const c of m.spots) if (inView(c,72)) {
      const lift = c.k === "box" ? 6 + Math.sin(t * 5 + c.s) * 4 : 0;
      if (lift) oval(x,c.x,c.y+14,23,12,"#25141477");
      put(x,roadSign(c.k),c.x,c.y-lift,1,lift ? .09*Math.sin(t*3) : c.road);
    }
    for (const c of m.carts) { const p = G.cart(m,c,t); if (inView(p,50)) put(x,roadSign("cart"),p.x,p.y,1,p.road); }
    for (const base of [0,m.L/2]) {
      const p = G.point(m,base + m.half + m.arc*.13,337);
      if (Math.abs(p.x-X)<w-66 && Math.abs(p.y-Y)<h-75) {
        box(x,p.x-45,p.y-19,90,38,7,INK,3,GOLD); word(x,"捷徑",p.x-9,p.y,22,GOLD);
        put(x,roadSign("arrow"),p.x+26,p.y,.4,p.road-Math.PI/2);
      }
    }
  };
}

const scooter = c => sprite("rcBike"+c, 92, 62, x => {
  for (const a of [-29,29]) { box(x,a-14,-8,28,16,6,TIRE,3); box(x,a-9,-5,18,3,1,"#73686a"); }
  box(x,-33,-19,57,38,13,shade(c,-.48),3);
  box(x,-33,-21,54,35,13,c,3); box(x,-19,-13,34,23,9,"#4e2b25",2);
  box(x,14,-21,18,39,9,c,3); box(x,21,-12,13,21,6,CREAM,2);
  box(x,13,-26,6,49,3,INK); oval(x,19,-2,8,11,c,2); oval(x,22,-5,4,6,CREAM);
  for (const a of [-1,1]) { oval(x,22,a*23,5,5,"#a9e1e0",2); box(x,-27,a*15-3,18,6,2,GOLD,1.6); }
}, 2);
const trunk = c => sprite("rcBag"+c, 50, 54, x => {
  box(x,-18,-18,36,42,5,shade(c,-.44),3); box(x,-18,-23,36,37,5,c,3);
  box(x,-15,-20,30,5,2,CREAM); box(x,-14,6,28,5,2,GOLD);
  oval(x,0,-4,10,10,CREAM,2); txt(x,"快",0,-4,13,INK,{f:BODY,w:900});
}, 2);
function baseRing(x,r,c,mine) {
  oval(x,2,9,r*1.38,r*.87,"#160b0a80");
  oval(x,0,0,r,r,mine ? "#ffc62e78" : c+"88",mine?13:6,INK);
  oval(x,0,0,r,r,null,mine?9:4,mine?GOLD:c);
}
const ring = (r,c,mine) => sprite("rcRing"+r+(mine?"me":c), 3*r+6, 2*r+16, x => baseRing(x,r,c,mine), 2);
function rider(x, e, p, c, t, dt) {
  const q = p.q, mine = p.id === e.me, a = p.a + p.spin * TAU * 2.5, r = G.radius(p), z = r / G.R;
  x.save(); x.translate(p.x,p.y);
  if (x.globalAlpha < 1) baseRing(x,r,c,mine);
  else put(x,ring(r,c,mine),0,0);
  if (q[7] && !q[15] && !p.spin) oval(x,0,0,r+8,r+8,"#85eaff22",3,"#a9f6fe");
  if (q[16] || q[18]) {
    x.save(); x.rotate(a); const l = 36 + 10 * Math.sin(t * 48) + (q[16] ? 33 : 0);
    for (const y of [-10,10]) poly(x,[-25,y-7,-l-28,y,-25,y+7],q[16]?GOLD:"#afeefa",2,CREAM);
    x.restore();
    if (Math.random() < dt*32) e.fx.burst(p.x-28*Math.cos(a),p.y-28*Math.sin(a),2,{a:a+Math.PI,w:1,c:[GOLD,CREAM],v:170,l:.24,s:6});
  }
  x.scale(z*(1+.14*p.pop),z*(1-.17*p.pop)); x.translate(0,-5+1.1*Math.sin(t*19+q[9]));
  put(x,scooter(c),0,0,1,a);
  const actor = e.who?.(p.id,"bust");
  if (actor) actor.draw(x,-4*Math.cos(a),6,74,{a,ph:t*5,m:false});
  else {
    x.save(); if(Math.cos(a)<0)x.scale(-1,1);
    put(x,poseS(FK[q[9]%FK.length],0,Math.floor(t*5)%8),0,-24,.69);
    x.restore();
  }
  put(x,trunk(c),-28*Math.cos(a),-28*Math.sin(a)-9,.88,a);
  if (mine) { x.rotate(p.a); poly(x,[44,-11,61,0,44,11,48,0],GOLD,3); }
  x.restore();
}
const wheel = (W,H) => {
  const z = clamp(Math.min(W,H)/390,.82,1.24), y = H - 68*z;
  return { z, y, a:52*z, b:127*z, d:W-73*z, i:W-65*z, iy:y-112*z };
};
function controls(x, W, H, turn, drift, q, charge) {
  const { z,y,a,b,d,i,iy } = wheel(W,H);
  function button(X,Y,r,c,down,t,dir) {
    x.save(); x.translate(X,Y+(down?4:0)); x.scale(z,z);
    oval(x,0,6,r+2,r+2,"#210c09aa"); oval(x,0,4,r,r,shade(c,-.48),4);
    oval(x,0,-2,r,r,c,4); oval(x,0,-2,r-6,r-6,null,2,down?GOLD:"#fff1bd99");
    if (dir) { x.scale(dir,1); arrow(x,0,-2,INK,1.08); }
    else word(x,t,0,-2,t.length===3?18:22,CREAM);
    x.restore();
  }
  button(a,y,33,turn<0?GOLD:CREAM,turn<0,"",-1); button(b,y,33,turn>0?GOLD:CREAM,turn>0,"",1);
  button(d,y,51,drift?"#fb721d":RED,drift,"甩尾");
  if (charge) { x.beginPath(); x.arc(d,y,55*z,-TAU/4,TAU*(charge/1.6-.25)); ink(x,null,6,GOLD); }
  button(i,iy,42,q[8]?GOLD:"#886c56",false,G.ITEMS[q[8]]);
  if (q[8]) word(x,"道具",i,iy-49*z,14,GOLD);
}
function mini(m) {
  return sprite("rcMini"+m.name,128,76,x=>{
    box(x,-61,-35,122,70,14,"#351e18",3,GOLD);
    x.beginPath();
    for(let j=0;j<=100;j++){const p=G.point(m,m.L*j/100); x.lineTo(p.x*.026,p.y*.033);}
    ink(x,null,8,"#a37351"); ink(x,null,2.5,CREAM);
    box(x,-2,G.point(m,0).y*.033-6,4,12,1,GOLD);
  },2);
}
export function race2(e) {
  const placeTag = tagLayout();
  const { me, fx, see, sess } = e, net = new RaceSync(me,e.g.map,m=>sess.live(m)), m = net.map, scene = scenery(m,e.g.map);
  for (const id of [...e.g.order,...Object.keys(e.g.cpu)]) e.who?.(id,"bust");
  const grid = G.snap(G.fromGame(e.g)), idle = grid.b.map(q=>({q,id:q[0],x:q[1],y:q[2],a:q[3],spin:0,pop:0}));
  let t=0, cam=null, steer=null, brake=null, rank=0, jump=0, banner="", life=0, final=false, beat=0, slow=0, follow=null;
  const keys = {}, color = q => e.g.A ? ["#3285c5",RED][q[10]] : PAINT[q[9]%12];
  const reset = () => { steer=brake=null; for(const k in keys) keys[k]=0; };
  const key = v => {
    if (!["ArrowLeft","ArrowRight","KeyA","KeyD","Space","KeyE"].includes(v.code)) return;
    v.preventDefault(); keys[v.code]=v.type==="keydown";
    if (keys.KeyE && v.code==="KeyE" && !v.repeat && e.live()) net.use(performance.now());
  };
  if (!see) { addEventListener("keydown",key); addEventListener("keyup",key); addEventListener("blur",reset); }
  e.on("pointerdown",v=>{
    v.preventDefault(); e.el.setPointerCapture?.(v.pointerId);
    const r=e.el.getBoundingClientRect(), X=v.clientX-r.left,Y=v.clientY-r.top,{z,y,a,b,d,i,iy}=wheel(e.W,e.H);
    if(Math.hypot(X-i,Y-iy)<54*z){ if(e.live()) net.use(performance.now()); }
    else if(Math.hypot(X-d,Y-y)<64*z) brake=v.pointerId;
    else {
      const button=X<e.W/2 && Y>y-62*z;
      steer={ id:v.pointerId, start:v.clientX, button, x:button ? (X<(a+b)/2?-1:1) : X<e.W/2?-1:1 };
    }
  });
  e.on("pointermove",v=>{
    if(steer?.id!==v.pointerId)return;
    if(steer.button) {
      const {a,b}=wheel(e.W,e.H), X=v.clientX-e.el.getBoundingClientRect().left;
      steer.x=X<(a+b)/2?-1:1;
      return;
    }
    const dx=v.clientX-steer.start;
    if(Math.abs(dx)>5) { steer.drag=true; steer.x=clamp(dx/51,-1,1); }
    else if(steer.drag) steer.x=0;
  });
  for(const k of ["pointerup","pointercancel","lostpointercapture"]) e.on(k,v=>{ if(steer?.id===v.pointerId) steer=null; if(brake===v.pointerId) brake=null; });
  const back=()=>{reset(); net.rejoin=true; cam=null;};
  const say=(s,d=1.1)=>{banner=s;life=d;};
  function event(v,focus) {
    const [k,id]=v, p=net.players[id]; if(!p) return;
    const own=id===focus, contact=k==="bump" && v[2]===focus;
    if(k==="hit" || k==="bump" || k==="cart" || k==="wall") {
      p.pop=1; fx.burst(p.x,p.y,12,{c:[CREAM,GOLD,RED],k:"tri",v:220,l:.36,s:10});
      if(k==="hit" && v[3]===me && !own){e.feel?.impact(false);buzz(12);}
      if(own||contact){e.feel?.impact(true);fx.shake(k==="hit"?13:6); fx.stop=k==="hit" ? .065 : .026; sfx("hit"); buzz(k==="hit"?45:14);}
    }
    if(k==="finish") {
      fx.burst(p.x,p.y,85,{k:"bit",c:[GOLD,RED,CREAM,"#7bdddb"],s:16,l:1.5,v:320,g:400,up:170});
      if(!own && e.see) sfx("goal");
      if(own){say("送到啦！",1.8);slow=.84;fx.stop=.09;sfx("goal");buzz([35,25,65]);}
    }
    if(!own) return;
    if(k==="lap"){ say("最後一圈！",1.5);sfx("go");buzz(30); }
    if(k==="box"){sfx("ding");buzz(12);fx.ring(p.x,p.y,57,GOLD,.26,6);}
    if(k==="use"){sfx(v[2]===2?"shoot":"whoosh"); p.pop=1;}
    if(k==="drift"||k==="pad"){fx.ring(p.x,p.y,65,GOLD,.3,7);sfx("whoosh");buzz(16);}
    if(k==="water"){fx.burst(p.x,p.y,15,{c:["#74cbe8",CREAM],v:210,s:8,l:.3});sfx("scratch");}
  }
  return {
    off:[sess.on("back",back),sess.on("w",m=>{if(m.k==="race2" && m.r===e.g.r) net.push(m,performance.now());})],
    end(){ heat(false); if(!see){removeEventListener("keydown",key);removeEventListener("keyup",key);removeEventListener("blur",reset);} },
    step(x,dt,W,H) {
      const rt=e.raw??dt,now=performance.now(),turn=steer?.x??(+(keys.ArrowRight||keys.KeyD||0) - +(keys.ArrowLeft||keys.KeyA||0)), drift=brake!=null||!!keys.Space;
      const ev=net.step(now,rt,turn,drift), M=net.latest||grid, L=net.latest?Object.values(net.players).filter(p=>!p.q[6]):idle;
      const own=L.find(p=>p.id===me), lead=L.reduce((a,p)=>!a||p.q[5]<a.q[5]?p:a,null), p=own||lead||idle[0];
      if(!p) return;
      for(const v of ev) event(v,p.id);
      const q=p.q, lap=q[13]>=m.L?2:1, z=clamp(Math.min(W,H)/(W>H?565:500),.5,1.22);
      e.feel?.clock(M.l);
      if(lap===2&&!final){heat(true);final=true;}
      if(final&&!q[23]&&(beat-=dt)<=0){beat=.38;sfx("step");}
      if(M.t0 >= 1 && rank && rank!==q[5] && own && !q[23]){
        if(rank>q[5]) e.feel?.score(false);
        jump=fx.calm ? 0 : 1;
        sfx(rank>q[5]?"ding":"tap");
      }
      rank=q[5]; jump=Math.max(0,jump-dt*3.2); life-=dt; slow=Math.max(0,slow-dt);
      t+=dt*(slow ? .28 : 1);
      const look=q[23]?0:Math.min(137,W*.166/z), ax=p.x+look*Math.cos(p.a), ay=p.y+Math.min(look,H*.15/z)*Math.sin(p.a);
      if(!cam || now-(cam.at||now)>500) cam={x:ax,y:ay};
      const f=1-Math.exp(-dt*(slow?3:follow===p.id?10:4)); follow=p.id;
      cam.at=now; cam.x=lerp(cam.x,ax,f); cam.y=lerp(cam.y,ay,f);
      if (own) {
        cam.x=clamp(cam.x,p.x-W*.28/z,p.x+W*.28/z);
        cam.y=clamp(cam.y,p.y-H*.25/z,p.y+H*.19/z);
      }
      const [ox,oy]=fx.off();
      x.save(); x.translate(W/2+ox,H*.52+oy); x.scale(z,z); x.translate(-cam.x,-cam.y);
      scene(x,cam.x,cam.y,W/z/2+15,H/z*.55,net.time||0);
      for(const a of net.air||[]) if(a[7]) put(x,roadSign("oil"),a[2],a[3]);
      L.sort((a,b)=>a.y-b.y);
      for(const b of L) if(b!==own && Math.abs(b.x-cam.x)*z<W/2+100 && Math.abs(b.y-cam.y)*z<H*.55+100) {
        if (b.q[23]) x.globalAlpha=.45;
        else if (own && Math.abs(own.x-b.x)<85 && Math.abs(own.y-b.y)<85) x.globalAlpha=.67;
        rider(x,e,b,color(b.q),t,dt); x.globalAlpha=1;
      }
      if(own) { rider(x,e,own,color(q),t,dt); e.locate?.(own.x,own.y-18,47); }
      for(const s of net.shots.L) if(s.mine || s.lag!==undefined) put(x,roadSign("egg"),s.x,s.y,1,t*14);
      for(const v of ev) if(v[0]==="touch") put(x,roadSign("egg"),v[3],v[4]);
      else if(v[0]==="hit" && v[4]===3) put(x,roadSign("oil"),v[5],v[6]);
      fx.draw(x); x.restore();

      const names=[{x:W/2,y:0,w:W/2,h:78},{x:W-74,y:60,w:75,h:W<372?90:50}];
      for (const b of L) names.push({x:W/2+(b.x-cam.x)*z,y:H*.52+(b.y-cam.y)*z,w:35*z,h:40*z});
      for (const b of [p,...L.filter(o=>o!==p)]) {
        const X=W/2+(b.x-cam.x)*z,Y=H*.52+(b.y-cam.y)*z;
        if(X<0||X>W||Y<0||Y>H)continue;
        const mine=b===own, gap=Math.max(58*(b.big?1.5:1)*z,40*z+18), size=e.tv?24:15;
        const name=mine?"你":[...e.c.raw(b.id)].slice(0,4).join("");
        const spot=mine?{x:clamp(X,24,W-24),y:Math.max(24,Y-gap-8),w:24,h:24}:(!own||M.t0>=1.5)&&placeTag(b.id,names,W,H,X,Y,mine?24:[...name].length*size/2+4,mine?24:size/2+4,[-gap,gap,-gap-30,gap+30],b===p);
        if(mine)names.push(spot); // 自己的牌子永遠黏在車正上方，擠在一起也認得出來
        if(e.g.A||!spot)teamMark(x,X,Y,e.g.A?b.q[10]:-1,5,color(b.q));
        if(!spot)continue;
        const a=spot.x,y=spot.y;
        if(mine){
          const d=y<Y?1:-1;
          poly(x,[a-9,y+12*d,a+9,y+12*d,a,y+22*d],GOLD,3);
          box(x,a-20,y-13,40,27,10,GOLD,3);txt(x,"你",a,y+1,18,INK,{w:900,f:BODY});
        } else word(x,name,a,y,size);
      }
      const slim=W<500, X=W-(slim?61:88), Y=W<372?112:53, scale=slim ? .83 : 1.15;
      put(x,mini(m),X,Y,scale);
      for(const b of L) if(b!==own) teamMark(x,X+b.x*.026*scale,Y+b.y*.033*scale,e.g.A?b.q[10]:-1,4,color(b.q));
      if(own) oval(x,X+p.x*.026*scale,Y+p.y*.033*scale,6,6,GOLD,2,INK);
      box(x,68,13,slim?184:229,58,14,INK,3,GOLD); box(x,72,17,77,50,10,RED);
      word(x,own && M.t0 < 1 ? "起跑" : rank===1 && !q[23] ? "領先" : rank+" 名",111,43,27,GOLD,1+jump*.17);
      word(x,m.name+"  "+lap+"/2",slim?200:222,31,slim?16:19);
      word(x,(M.first?"剩 ":"")+Math.ceil(M.l)+" 秒",slim?200:222,54,16,GOLD);
      if(see && W>=620) {
        x.save();
        if(e.tv){ x.translate(0,-48); x.scale(1.5,1.5); }
        const leaders = L.filter(b=>!e.g.cpu[b.id]).sort((a,b)=>a.q[5]-b.q[5]);
        for(let i=0;i<Math.min(leaders.length,H>500?6:3);i++){
          const b=leaders[i], y=111+i*34;
          box(x,13,y-15,137,30,9,INK); oval(x,29,y,7,7,color(b.q),2,CREAM);
          word(x,String(b.q[5]),52,y,18,GOLD);
          word(x,[...e.c.raw(b.id)].slice(0,4).join(""),103,y,16);
        }
        x.restore();
      }
      if(!see && own && !q[23]) {
        controls(x,W,H,turn,drift,q,net.P?.b.charge||0);
        if (e.feel?.hintAlpha) {
          const {a,b,d,y,z} = wheel(W,H);
          x.globalAlpha = e.feel.hintAlpha;
          word(x,"按住轉向",(a+b)/2,y+51*z,14);
          word(x,"放開加速",d-99*z,y+39*z,14,GOLD);
          x.globalAlpha = 1;
        }
      }
      const reverse=Math.cos(p.a-G.point(m,q[13]).road)<-.18;
      const text=reverse?"跑反了！":life>0?banner:q[23]?"已送達":M.first?"快衝線！":"";
      if(text) word(x,text,W/2,slim?116:95,28,GOLD,1+Math.max(0,life-1)*.18);
    }
  };
}
