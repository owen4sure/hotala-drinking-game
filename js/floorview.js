// 三層蒸蛋糕。模擬手機也走 FloorSync，畫面不自行判出局。
import { Playout, between, Walker, Crowd } from "./sync.js";
import { tagLayout, teamMark, TAU, clamp, lerp, rng, sprite, put, rr, ell, lg, rg, label, BODY } from "./fx.js";
import { poseS } from "./arcade.js";
import { sfx, buzz } from "./audio.js";
import * as F from "../shared/floor.js";

export class FloorSync {
  constructor(me, send) {
    this.me = me; this.send = m => send({ ...m, rd: this.latest.rd, r: this.latest.r });
  }
  reset(m) {
    this.rejoin = this.measured = false; this.buf = []; this.queue = []; this.play = new Playout(); this.crowd = new Crowd();
    this.hands = new Map(); this.pushAt = -10;
    this.g = F.board(m.map, m.b.length, m.seed);
    for (const i of m.spawn) Object.assign(this.g.tiles[i], { type: 0, hp: 1 });
    this.clock = m.clock; this.age = m.age; this.P = null; this.players = Object.create(null); this.list = []; this.jumpAt = -10; this.jumpBase = 0;
    for (const q of m.b) {
      const [id, x, y, a, z] = q;
      const p = this.players[id] = { id, x, y, a, z, f: q[9], tm: q[10], away: q[6], ph: 0, row: q, hit: -1, landed: -1, drop: 0 };
      this.list.push(p);
      if (id === this.me) { this.P = new Walker(q, F.move); this.P.n = q[11]; this.P.b.bound = (this.g.radius + 1) * F.D; }
    }
    this.frame = null; this.score = m.sc; this.finish = null;
  }
  push(m, now) {
    const prev = this.latest;
    if (prev && (m.at <= prev.at || m.rd < prev.rd && m.r === prev.r)) return;
    const fresh = !prev || m.r !== prev.r || m.rd !== prev.rd || this.rejoin || now - this.play.last > 750 || m.at - prev.at > 500;
    if (fresh) this.reset(m);
    this.latest = m; this.play.push(m.at, now); this.buf.push(m); if (this.buf.length > 36) this.buf.shift();
    if (!fresh) for (const v of m.e) {
      if (v[0] === "hit") this.players[v[4]].pending = v;
      else if (v[0] === "fall") this.players[v[1]].anchor = v;
      this.queue.push(v);
    }
    if (this.P) {
      const q = this.my = m.b.find(q => q[0] === this.me), p = this.players[this.me];
      if (q[6] || p.away) this.P.warp(q[1], q[2]);
      else if (!p.pending) {
        const rtt = this.P.ack(q, now);
        if (rtt > 0 && rtt < 2000 && !this.measured) { this.play.rtt = rtt; this.measured = true; }
        this.play.echo(rtt);
      }
    }
  }
  target() {
    const b = this.players[this.me];
    if (!b || b.z === 3 || b.drop || b.air || this.clock < this.my[13] || this.clock < this.pushAt + .11 || this.my[16] > this.clock) return;
    return this.list.find(o => !o.away && o.tm !== b.tm && o.z === b.z && !o.drop && !o.air && o.row[16] <= this.clock && Math.hypot(o.x - b.x, o.y - b.y) <= F.REACH);
  }
  // 按鍵和磚倒數用伺服器現在的時間，對手仍照緩衝播放。
  current(now) {
    const m = this.latest;
    // 第一包回音前先取補償範圍的中點。
    const oneWay = this.measured ? this.play.rtt / 2 : 100;
    return m.clock + clamp(now - this.play.base - m.at + oneWay, 0, 300) / 1000;
  }
  press(k, now) {
    if (!this.P || this.latest.ph !== "play" || this.my[4] === 3 || this.my[6] || this.my[14] || this.my[16] > this.clock) return false;
    const t = this.current(now), target = this.target();
    if (this.my[18] && t > this.my[18] || this.clock < this.pushAt + .11) return false;
    if (k === "auto") k = target ? "push" : "jump";
    if (k === "jump") {
      if (!this.my[5] && this.clock < this.jumpAt + F.JUMP) return false;
      if ((this.my[7] > t ? !this.my[5] || this.my[7] - t > this.my[8] - .13 : this.my[17] > t) || this.clock < this.jumpAt + .13) return false;
      if (this.send({ k, s: Math.round(t * 1000) }) === false) return false;
      this.jumpAt = this.clock; this.jumpBase = this.my[7];
    } else {
      if (k !== "push" || !target || this.send({ k, l: Math.round(this.play.ahead(now) - this.tm) }) === false) return false;
      this.pushAt = this.clock;
    }
    return true;
  }
  tiles(m) {
    if (this.frame === m) return;
    this.frame = m;
    const hot = m.hot, g = this.g;
    for (let i = 0; i < hot.length; i += 4) {
      const t = g.tiles[hot[i]]; t.at = hot[i+1]; t.hp = hot[i+2]; t.warn = hot[i+3];
    }
    for (let i = 0; i < m.holes.length; i++) {
      let bits = m.holes[i];
      while (bits) {
        const j = 31 - Math.clz32(bits & -bits), t = g.tiles[i * 30 + j];
        if (t.at > m.age) t.at = this.buf.length === 1 ? -1 : m.age; bits &= bits - 1;
      }
    }
  }
  step(now, dt, mx = 0, my = 0) {
    if (!this.latest) return [];
    if (now - this.stepped > 650) {
      const m = this.latest;
      this.latest = null; this.push(m, now);
    }
    this.stepped = now;
    const tm = this.tm = this.play.time(now, dt), { a, b, k } = between(this.buf, tm), m = k >= 1 ? b : a;
    this.clock = Math.max(this.clock, lerp(a.clock, b.clock, Math.min(1, k)));
    const live = this.P && this.latest.ph === "play" && this.my[4] < 3;
    this.age = Math.max(this.age, live ? Math.min(F.LIMIT, this.latest.age + (this.current(now) - this.latest.clock)) : lerp(a.age, b.age, Math.min(1, k)));
    this.tiles(live ? this.latest : m);
    const ev = [], t = this.clock;
    while (this.queue.length && this.queue[0][2] <= t + .001) {
      const v = this.queue.shift(), [kind, id, at, i, to] = v;
      if (kind === "hand") {
        this.hands.set(i, { o: id, at, end: v[5], a: v[6], d: v[7] });
      } else if (kind === "hit") {
        const p = this.players[id], o = this.players[to], dx = o.x - p.x, dy = o.y - p.y;
        const f = Math.min(1, F.REACH / (Math.hypot(dx, dy) || 1));
        this.hands.delete(i); o.hit = t;
        ev.push(["hit", to, t, { o: id, x: p.x + dx * f, y: p.y + dy * f, rad: 15 }]);
      } else if (kind === "miss") this.hands.delete(i);
      else if (kind === "win") this.finish = v;
      else if (kind !== "fall" && kind !== "out" && kind !== "land") ev.push(v);
    }
    if (this.P && this.latest.ph === "play" && !this.my[6] && this.my[4] < 3) {
      const o = this.P.step(mx, my, now, dt, this.my[16] > t ? still : F.move);
      if (o) this.send(o);
    }
    for (let j = 0; j < this.list.length; j++) {
      const p = this.list[j], id = p.id, q = m.b[j], mine = id === this.me;
      p.away = q[6]; p.row = q;
      const pos = mine ? this.P : this.crowd.at(id, a.b[j], b.b[j], k, dt);
      if (p.pending && t + .001 >= p.pending[2]) { p.pending = null; continue; }
      if (p.away || p.pending && b.clock >= p.pending[2]) continue;
      let X = mine ? pos.x : pos[0], Y = mine ? pos.y : pos[1];
      // 自己可能已先走到旁邊的實心磚。先對回洞口，再播下降。層數只前進。
      if (q[4] > p.z && !p.drop) {
        const h = p.anchor, tile = F.tile(this.g, p.z, p.x, p.y);
        if (tile && tile.at > this.age && h && h[3] === p.z) { X = h[4]; Y = h[5]; }
        else {
          X = p.x; Y = p.y; p.z = q[4]; p.drop = t + F.DROP; p.anchor = null;
          ev.push([p.z === 3 ? "out" : "fall", id, t]);
        }
      }
      if (p.drop && t >= p.drop) { p.drop = 0; if (p.z < 3) ev.push(["land", id, t]); }
      const dx = X - p.x, dy = Y - p.y, d = Math.hypot(dx, dy), f = Math.min(1, dt * 575 / (d || 1));
      p.x += dx * f; p.y += dy * f;
      p.m = d > 22 * dt; p.a = mine && (mx || my) ? Math.atan2(my, mx) : q[3]; p.ph += dt * (p.m ? 14 : 3);
      // 本機按下去就跳。確認包晚到時，同一次跳躍只畫一條弧線。
      const local = mine && !p.drop && (t - this.jumpAt < F.JUMP || q[7] > t && q[7] > this.jumpBase && q[7] - this.jumpAt < F.JUMP + .45 && q[8] === F.JUMP);
      p.air = Math.max(0, (local ? this.jumpAt + F.JUMP : q[7]) - t);
      p.height = p.air ? Math.sin(Math.PI * p.air / (local ? F.JUMP : q[8])) * (local || q[8] < 1 ? .64 : 1) : 0;
    }
    for (const [i, s] of this.hands) {
      if (t >= s.end) { this.hands.delete(i); continue; }
      const p = this.players[s.o], d = s.d * Math.max(0, t - s.at) / (s.end - s.at);
      s.x = p.x + Math.cos(s.a) * d; s.y = p.y + Math.sin(s.a) * d;
    }
    this.settled = !this.list.some(p => !p.away && (p.pending || p.drop || p.z < p.row[4]));
    if (this.settled) {
      this.score = m.sc;
      if (this.finish) { ev.push(this.finish); this.finish = null; }
    }
    return ev;
  }
}
function still() {}

const INK = "#2a1610", PAPER = "#fff3dc", GOLD = "#ffcf33", RED = "#db321c", BLUE = "#2178bb", PITCH = .76;
const line = (x, w, c = INK) => { x.strokeStyle = c; x.lineWidth = w; x.lineJoin = x.lineCap = "round"; x.stroke(); };
const fill = (x, c, w = 0, edge) => { x.fillStyle = c; x.fill(); if (w) line(x, w, edge); };
const oval = (x, X, Y, a, b, ...style) => { ell(x, X, Y, a, b); fill(x, ...style); };
const box = (x, X, Y, w, h, r, ...style) => { rr(x, X - w / 2, Y - h / 2, w, h, r); fill(x, ...style); };
function path(x, points) {
  x.beginPath(); x.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) x.lineTo(points[i], points[i+1]);
}
const word = (x, s, X, Y, sz, c = PAPER, o = INK) => label(x, s, X, Y, sz, c, { o, lw: sz * .21, f: BODY, w: 900 });
function wood() {
  return sprite("fl:wood", 960, 960, x => {
    const r = rng(23);
    for (let j = -6; j < 6; j++) {
      const y = j * 80;
      x.fillStyle = lg(x, 0, y, 0, y + 80, "#8f4425", j % 2 ? "#77301c" : "#682818", "#522016");
      x.fillRect(-480, y, 960, 80);
      for (let i = 0; i < 80; i++) {
        const X = r() * 1050 - 585, Y = y + r() * 80;
        x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + 80, Y - r() * 6, X + r() * 300, Y);
        line(x, .6 + r() * 1.8, r() > .5 ? "#ffcf6b15" : "#2a16102e");
      }
      box(x, 0, y, 960, 4, 1, "#36140e"); box(x, 0, y + 3, 960, 1, 0, "#cd7940");
    }
    x.fillStyle = rg(x, 0, 0, 140, 610, "#380b0000", "#26070696"); x.fillRect(-480,-480,960,960);
  }, 1.5);
}
function cloth() {
  return sprite("fl:cloth", 330, 330, x => {
    box(x, 0, 4, 316, 316, 10, "#280b0877"); box(x, 0, 0, 316, 316, 9, "#b02417", 4);
    for (let j = 0; j < 2; j++) {
      for (let i = -150; i <= 150; i += 30) box(x, i, 0, 15, 314, 0, "#ffda9763");
      x.rotate(Math.PI / 2);
    }
    rr(x, -148,-148,296,296,6); x.setLineDash([4,5]); line(x, 2, "#fff0c6");
  }, 1.5);
}
function sticks() {
  return sprite("fl:sticks", 76, 360, x => {
    box(x, 0, 88, 65, 32, 9, "#2a161077"); box(x, 0, 81, 65, 31, 9, PAPER, 3);
    for (const j of [-1,1]) {
      x.save(); x.translate(j*13, 0); x.rotate(j*.026);
      path(x, [-8,-169,8,-169,4,168,-4,168,-8,-169]); fill(x, "#f0ac54", 3);
      box(x,0,-118,15,102,2,RED,2);
      for (const y of [-153,-145,-86,-80]) box(x,0,y,15,3,0,GOLD);
      box(x,-3,-35,2,256,1,"#ffe5a2"); x.restore();
    }
  }, 1.5);
}
function saucer() {
  return sprite("fl:dish", 180, 165, x => {
    oval(x,2,10,84,70,"#27080685"); oval(x,0,4,80,68,"#ba8054",4);
    oval(x,0,0,80,68,PAPER,4); oval(x,0,0,70,59,"#e6d2ad",3,"#255677");
    oval(x,0,0,59,50,rg(x,0,0,8,62,"#612014","#321109"),3,"#b46028");
    const r = rng(18);
    for (let i=0;i<14;i++) {
      x.save(); x.rotate(r()*TAU); x.translate(15+r()*25,0);
      if(i%3) box(x,0,0,13,8,2,"#7bbd50",2,"#386637");
      else oval(x,0,0,10,6,"#84190c",4,"#f63c1d");
      x.restore();
    }
  }, 1.5);
}
function plate() {
  return sprite("fl:plate", 820, 700, x => {
    oval(x,0,28,405,316,"#230b07a8"); oval(x,0,17,397,310,"#994c22",6);
    oval(x,0,9,398,309,"#d79956",4); oval(x,0,0,398,310,"#fff4cf",5);
    oval(x,0,0,388,300,"#f6c776",3,"#9a3921"); oval(x,0,0,381,293,"#a52b17",3);
    for(let i=0;i<72;i++){
      const a=i*TAU/72;
      x.save(); x.translate(Math.cos(a)*371,Math.sin(a)*283); x.rotate(a);
      path(x,[-5,-8,5,0,-5,8]); line(x,3,"#ffdb7d"); x.restore();
    }
    oval(x,0,0,360,272,PAPER,4,"#ecaf47"); oval(x,0,0,349,264,"#522113",4,"#7f3316");
    x.save(); x.clip();
    for(let i=-14;i<=14;i++) box(x,0,i*21,720,18,1,"#6d3019");
    x.fillStyle=rg(x,0,0,165,360,"#2a0f0ad9","#1f0b06a1"); x.fillRect(-360,-270,720,540); x.restore();
  }, 1.5);
}
const ICING = [["#fff1a7","#f0a039","#aa4a18"],["#dcf798","#73bf67","#33724b"],["#ffc4cd","#d74753","#8e2335"]];
function hex(x, y, f) {
  x.beginPath();
  for (let i=0;i<6;i++) { const a = i * TAU / 6;
    x.lineTo(Math.sin(a)*43.88*f, y-Math.cos(a)*43.88*f*PITCH);
  }
  x.closePath();
}
function cake(pieces, z, kind, lit, dots = 0, dark = false) {
  const i = (((z * 4 + kind) * 3 + lit) * 4 + dots) * 2 + Number(dark);
  return pieces[i] ??= sprite("fl:c"+i, 84, 98, x => {
    const [top, edge, bottom] = lit ? ["#ffac4b", "#ef3319", "#87170e"] : kind === 3 ? ["#f9ebce","#c28c63","#754227"] : ICING[z];
    hex(x,15,.986); fill(x,"#21080488");
    hex(x,11,.986); fill(x,bottom,3); hex(x,7,.98); fill(x,edge,2,bottom);
    hex(x,4,.98); fill(x,top,1,bottom);
    hex(x,0,.99); fill(x,lg(x,-10,-24,9,35,top,edge),2.2,"#743317");
    hex(x,-1,.87); line(x,2.4,"#fffad485");
    const r=rng(31+z);
    for(let i=0;i<13;i++) {
      const a=r()*TAU,d=7+r()*23;
      oval(x,Math.cos(a)*d,Math.sin(a)*d*PITCH,1+r()*1.6,1+r(),i%2?"#88381236":"#fff9c57a");
    }
    if(lit){
      path(x,[-24,-14,-6,-6,-12,5,8,3,17,19]); line(x,6,"#851607");
      path(x,[-10,3,5,-9,18,-9]); line(x,4,"#851607");
      if(lit===2){box(x,0,-6,8,21,3,PAPER,3);oval(x,0,13,4.5,4.5,PAPER,3);}
    } else if(kind===1){
      oval(x,0,2,23,20,"#cf6912",3);oval(x,0,-2,23,20,"#ffcf13",3,"#923a09"); oval(x,0,-3,18,15,"#ffac09",3,"#fff7a1");
      x.beginPath(); for(let i=0;i<10;i++){const a=TAU*i/10,d=i%2?7:14;x.lineTo(Math.sin(a)*d,-2-Math.cos(a)*d);} x.closePath();fill(x,"#ffffc2",2,"#b25b07");
    } else if(kind===2){
      oval(x,0,9,25,11,"#218790",3);
      for(const y of [5,-2,-9]) {path(x,[-16,y+3,0,y-6,16,y+3]);line(x,10);line(x,5,"#8af4f1");}
    } else if(kind===3){
      for(let i=0;i<dots;i++) oval(x,13*(i-(dots-1)/2),0,5,6,"#6f321f",2);
    }
    if(dark){hex(x,0,.99); fill(x,"#2a100970");}
  }, 2.5);
}
function palm() {
  return sprite("fl:palm", 46, 46, x => {
    box(x,-8,0,19,24,4,RED,3); box(x,4,1,21,27,7,PAPER,3);
    for(let j=0;j<4;j++) box(x,11,j*7-10,13,8,4,PAPER,2);
    box(x,0,-9,16,10,5,PAPER,3);
  });
}

function control(jump) {
  return sprite("fl:button"+jump, 132, 138, x => {
    oval(x,0,9,62,60,"#19070386");
    oval(x,0,6,59,59,"#8d3515",4);
    oval(x,0,0,59,59,GOLD,4); oval(x,0,0,52,52,INK,2,"#fff1a2");
    oval(x,0,-1,48,48,rg(x,-10,-22,1,70,...(jump ? ["#fa6637","#d52414","#880f09"] : ["#76331f","#4a1f14","#33120d"])),2,"#b95422");
    x.beginPath(); x.arc(0,0,44,3.65,5); line(x,3,"#fff2a38a");
    if(!jump) for(let i=0;i<4;i++){x.rotate(Math.PI/2);path(x,[-7,-36,0,-43,7,-36]);line(x,3,"#ffdc83");}
  }, 2);
}
const LEVEL = ["頂層","中層","底層"], FLAVOR = ["蜂蜜","抹茶","草莓"];
export function floor(e) {
  const placeTag = tagLayout();
  const me=e.me, fx=e.fx, net=new FloorSync(me, m=>e.sess.live(m)), keys={};
  for(const id of [...(e.g.order || []), ...Object.keys(e.g.cpu || {})]) e.who?.(id,"kid");
  if(e.g.ph==="count") {
    const m=F.snap(F.fromGame(e.g));
    net.push({...m,ph:"count",at:0,r:e.g.r},performance.now());
  }
  let joy, T=0, press=0, view=0, z=0, cx, cy, unit, cam=0, rd=0, hitPalm, lastFx=-2;
  const pc=matchMedia("(hover:hover) and (pointer:fine)").matches;
  // 換款會釋放畫布，索引只留到這次離場
  const pieces=[];
  const drawList=[], tags=[], bg=wood(), napkin=cloth(), rest=sticks(), dish=saucer(), tray=plate(), fist=palm();
  let follow;
  const act = k => { if(!e.live() || e.see) return; if(net.press(k,performance.now())) press=1; };
  const key = v => {
    if(e.see || !["KeyW","KeyA","KeyS","KeyD","KeyE","Space"].includes(v.code)) return;
    v.preventDefault(); keys[v.code]=v.type==="keydown";
    if(keys[v.code] && !v.repeat && (v.code==="Space" || v.code==="KeyE")) act(v.code==="Space"?"jump":"push");
  };
  const clear=()=>{ joy=null; for(const k in keys) keys[k]=false; };
  addEventListener("keydown",key); addEventListener("keyup",key); addEventListener("blur",clear);
  const pt=v=>{const r=e.el.getBoundingClientRect(); return [v.clientX-r.left,v.clientY-r.top];};
  e.on("pointerdown",v=>{
    v.preventDefault(); const [x,y]=pt(v);
    if(x<60 && y<60) return;
    if(net.my?.[4]===3) {
      if(net.latest.ph==="play" && net.clock>=net.my[15]){
        const t=F.tile(net.g,z,(x-cx)/unit,(y-cy)/(unit*PITCH));
        if(t && t.at>net.age+1) net.send({k:"trap",tile:t.i});
      }
      return;
    }
    try { e.el.setPointerCapture(v.pointerId); } catch {}
    if(x<e.W*.5) joy??={id:v.pointerId,x,y,dx:0,dy:0}; else act("auto");
  });
  e.on("pointermove",v=>{
    if(joy?.id!==v.pointerId) return;
    const [x,y]=pt(v),dx=x-joy.x,dy=y-joy.y,d=Math.hypot(dx,dy);
    if(d<=4.76){joy.dx=joy.dy=0;return;}
    joy.dx=dx/d; joy.dy=dy/d; joy.x=x-4.76*joy.dx; joy.y=y-4.76*joy.dy;
  });
  const up=v=>{if(joy?.id===v.pointerId) joy=null;};
  for(const k of ["pointerup","pointercancel","lostpointercapture"]) e.on(k,up);
  function stage(x,W,H) {
    const s=Math.max(W,H)/960;
    put(x,bg,W/2,H/2,s*1.03);
    put(x,napkin,W*.06,H*.87,s*1.29,-.35);
    put(x,napkin,W*.94,H*.06,s*1.13,-.31);
    put(x,rest,W*.93,H*.46,s*1.22,.22);
    put(x,dish,W*.045,H*.36,s*.87);
    put(x,tray,cx,cy+view*.045,view/800);
  }
  function layer(x,l) {
    const g=net.g, delta=l-cam, sc=1-.07*delta, s=unit*sc, offset=delta*view*.069;
    const opacity=delta < 0 ? clamp(1+delta*1.9,0,1) : 1;
    if(!opacity) return;
    const tiles=g.tiles, age=net.age, start=g.len*l;
    x.save(); x.translate(cx,cy+offset); x.scale(s,s);
    for(let j=start;j<start+g.len;j++){
      const t=tiles[j], d=t.at-age; if(d<-.08) continue;
      const warn=d<=(t.warn?1.001:t.at===t.end ? .9 : F.HOLD + .001), drop=clamp(-d*12.5,0,1);
      const wiggle=warn && !fx.calm ? Math.sin(T*57+j)*(.55+Math.max(0,.4-d)*4) : 0;
      const highlight=warn ? (t.warn || d<.21) && Math.sin(T*32)>0?2:1 : 0;
      const art=cake(pieces,l,t.type,highlight,t.type===3?t.hp:0,delta>.45);
      put(x,art,t.c.x+wiggle,t.c.y*PITCH+drop*42,1-drop*.53,wiggle*.025,opacity*(1-drop));
    }
    x.restore();
  }
  function player(x,p) {
    const mine=p.id===me, ghost=p.z!==z && !p.drop;
    const fall=p.drop?clamp(1-(p.drop-net.clock)/F.DROP,0,1):0;
    const scale=ghost ? .95 : clamp(1-(p.z-cam)*.07,.85,1.08);
    const X=cx+p.x*unit*scale, Y=cy+p.y*PITCH*unit*scale+(ghost?Math.sign(p.z-z)*.035:(p.z-cam-(p.drop?1-fall*fall:0))*.069)*view;
    const r=F.R*unit*scale, color=mine?GOLD:e.g.A?(p.tm?RED:BLUE):RED;
    const height=clamp(unit*114,32,92)*scale*(p.z===3?1-fall:1);
    const h=p.height*unit*F.D, hurt=clamp(1-(net.clock-p.hit)*4,0,1), squash=Math.max(0,1-(T-p.landed)*5);
    x.save(); if(ghost) x.globalAlpha=.49;
    oval(x,X,Y+3,r*1.16,r*.72,"#37130675");
    oval(x,X,Y,r,r*PITCH,color+"60",mine?6:3);
    ell(x,X,Y,r,r*PITCH); line(x,mine?3.5:2,color);
    if(mine && p.m && !p.drop) {
      x.save(); x.translate(X,Y); x.scale(1,PITCH); x.rotate(p.a);
      path(x,[r+4,-5,r+13,0,r+4,5]); x.closePath(); fill(x,GOLD,1.7); x.restore();
    }
    x.save(); x.translate(X,Y-h-Math.abs(Math.sin(p.ph))*(p.m?1.8:.5));
    x.rotate(p.drop?fall*TAU:.15*Math.sin(hurt*Math.PI)); x.scale(1+squash*.24,1-squash*.2);
    const A=e.who?.(p.id,"kid");
    if(A) A.draw(x,0,height*.06,height*1.55,{a:p.a,ph:p.ph,m:p.m&&!p.air});
    else {x.translate(0,-height*.3);x.rotate(p.a); put(x,poseS(p.f,+!!p.m,Math.floor(p.ph*8/TAU)&7),0,0,height/99);}
    x.restore();
    if(mine) {
      x.beginPath(); x.ellipse(X,Y,r,r*PITCH,0,.05,Math.PI-.05);
      line(x,6); line(x,3.5,GOLD);
      if(!p.drop) oval(x,X,Y,3,2.5,GOLD,1.5);
    }
    p.X=X; p.Y=Y; p.tagY=Y-h-height*(A ? 1.2 : .76)-10;
    if(ghost) {
      const dir=p.z<z?-1:1; p.tagY=Math.max(50,p.tagY);
      path(x,[X-5,p.tagY,X,p.tagY+dir*6,X+5,p.tagY]); line(x,6);line(x,3,PAPER);
    }
    x.restore();
  }
  function name(x,p,W,H,locked=false) {
    if(p.z!==z && !p.drop) return;
    const mine=p.id===me, focus=mine||p===follow, t=mine?"你":(p.name??=[...e.c.raw(p.id)].slice(0,drawList.length>=8?2:4).join(""));
    const sz=e.tv?24:focus?16:clamp(unit*31,11,15), w=mine?32:Math.max(30,sz*[...t].length+10);
    const gap=p.tagY-p.Y-4, spot=placeTag(p.id,tags,W,H,p.X,p.Y,w/2+3,focus?18:sz/2+5,[gap-10,30,gap-34,54],focus||locked);
    if (e.g.A || !spot) teamMark(x,p.X,p.Y,e.g.A?p.tm:-1);
    if(mine)e.locate?.(p.X,p.Y-8,29);
    if(!spot && !focus)return;
    const X=spot?.x??clamp(p.X,w/2+3,W-w/2-3),Y=spot?.y??clamp(p.tagY,tags[0].h+14,H-tags[1].h-14);
    if(!spot)tags.push({x:X,y:Y,w:w/2+3,h:14});
    const c=e.g.A?(p.tm?RED:BLUE):INK;
    box(x,X,Y,w,sz+6,6,focus?GOLD:c,2,focus?INK:PAPER);
    word(x,t,X,Y+1,sz,focus?INK:PAPER,"");
    if(focus){const d=Y<p.Y?1:-1;path(x,[X-4,Y+10*d,X,Y+16*d,X+4,Y+10*d]);fill(x,GOLD);}
  }
  function hand(x,s) {
    const p=net.players[s.o], X=cx+s.x*unit,Y=cy+s.y*unit*PITCH;
    if(!p || p.z!==z) return;
    path(x,[p.X,p.Y,X,Y]);line(x,8);line(x,5,RED);
    put(x,fist,X,Y,unit*.82,Math.atan2(Y-p.Y,X-p.X));
  }
  function effect([k,id,at,i]) {
    const p=net.players[id], mine=id===me;
    if(k==="win"){sfx("cheer");fx.shake(7);fx.burst(cx,cy,40,{k:"bit",c:[GOLD,PAPER,RED],g:280,up:120,v:240,l:1});return;}
    if(!p) return;
    const X=cx+p.x*unit,Y=cy+p.y*unit*PITCH;
    if(k==="hit"){
      hitPalm=i; lastFx=T;
      fx.burst(X,Y,15,{c:[GOLD,PAPER,RED],v:165,l:.24,k:"tri"}); fx.ring(X,Y,32,GOLD,.19,5);
      sfx("hit"); fx.shake(mine?10:4); if(mine || i.o===me) { buzz(mine?32:12); fx.stop=.044; }
    }
    if(k==="land" && F.tile(net.g,p.z,p.x,p.y)?.at>net.age){p.landed=T;fx.burst(X,Y,12,{k:"smoke",c:PAPER,v:94,l:.38,s:10}); if(mine){sfx("land");fx.shake(7);buzz(18);}}
    if(k==="out" || k==="fall"){
      fx.burst(X,Y,10,{c:[PAPER,"#cf7328",GOLD],v:80,g:180,k:"bit",l:.36});
      if(mine){sfx("whoosh");buzz(k==="out"?[48,25,75]:30);if(k==="out")sfx("ko");}
    }
    if(k==="trap" && net.g.tiles[i].z===z) { sfx("tick"); const c=net.g.tiles[i].c; fx.ring(cx+c.x*unit,cy+c.y*unit*PITCH,28,RED); }
    if(!mine) return;
    if(k==="jump"){sfx("jump");buzz(9);}
    if(k==="gold" || k==="spring"){ fx.pop(k==="gold"?"多跳一次":"彈！",clamp(X,58,e.W-58),Y-32,GOLD,18);sfx(k==="gold"?"coin":"hop2");buzz(13); }
    if(k==="crack")sfx("step");
  }
  function hud(x,W,H,wide,self,watch,alive) {
    const m=net.frame, s=wide?clamp(H/400,.89,1.48):Math.min(1,(W-66)/286), low=!wide&&H<640, edge=wide?(W-view)/4:0;
    const X=wide?W/2:W/2+27, Y=wide?23*s:42;
    const sec=Math.ceil(F.LIMIT-net.age), score=net.score;
    x.save(); x.translate(X,Y); x.scale(s,s);
    box(x,0,3,282,36,14,"#53140c",3); box(x,0,0,282,36,14,INK,2,"#edac41");
    box(x,-94,0,86,29,10,RED);
    word(x,"第 "+m.rd+" 局",-94,0,16); word(x,sec+" 秒",0,0,19,sec<=10?"#ff7953":GOLD);
    word(x,"剩 "+alive+" 人",92,0,16); x.restore();
    e.feel?.clock(m.ph==="play" ? F.LIMIT-net.age : 0);
    const status=follow?(self?"出局，看":"看 ")+follow.name:!self?"觀戰中":watch?"你出局了":self.row[5]?"可以再跳一次":net.age<5?"往亮磚走":z===2?"踩空就出局":"撐到最後";
    const sc=e.g.A?"藍 "+score[0]+" 比 "+score[1]+" 紅":self?"你拿 "+score[self.tm]+" 分":"先拿兩分";
    if(wide) {
      const left=Math.max(63,edge),right=W-left;
      box(x,left,109*s,112*s,68*s,12,INK,2,"#edac41");
      box(x,right,109*s,124*s,68*s,12,INK,2,"#edac41");
      word(x,F.MAPS[m.map],left,94*s,18*s,GOLD);
      word(x,LEVEL[z]+" "+FLAVOR[z],left,124*s,16*s);
      word(x,sc,right,92*s,17*s,GOLD);
      word(x,status,right,122*s,14*s);
    } else {
      word(x,sc,W/2,low?84:98,21,GOLD);
      word(x,F.MAPS[m.map]+"　"+status,W/2,low?112:133,17);
      for(let i=0;i<3;i++){
        const X=W/2+(i-1)*94,Y=Math.min(H*.705,H-190);
        box(x,X,Y,86,34,12,INK,2,i===z?GOLD:"#994526");
        put(x,cake(pieces,i,0,0),X-22,Y-1,.29);
        word(x,LEVEL[i],X+12,Y,16,i===z?GOLD:"#dbb58f");
      }
    }
    if (m.ph==="play" && alive===2 && net.list.length>2 && !watch && z===2) {
      word(x,"最後兩人",W/2,wide?H-18:H*.765,17*s,GOLD);
    }
    if(self && !watch && !e.see){
      const bx=wide?Math.max(69,edge):88, by=H-(wide?82*s:108), f=wide?Math.min(s*.85,edge/72):.93;
      const push=net.target(), k=push?"推":self.air&&self.row[5]?"再跳":"跳";
      const jx=joy?clamp(joy.x,54,W*.5):bx,jy=joy?clamp(joy.y,108,H-58):by;
      put(x,control(false),jx,jy,f,0,joy ? .8 : 1);
      const ux=jx+(joy?.dx||0)*30*f,uy=jy+(joy?.dy||0)*30*f;
      oval(x,ux,uy+3,28*f,28*f,"#913413",3); oval(x,ux,uy,28*f,28*f,"#f9ad34",3);
      word(x,"走",ux,uy,23*f,INK,"");
      put(x,control(true),W-bx,by+press*4,f*(1-press*.08));
      word(x,k,W-bx,by+press*4,(k.length>1?25:36)*f,push?GOLD:PAPER);
      const cd=self.row[13]-net.clock;
      if(cd>0){x.beginPath(); x.arc(W-bx,by,52*f,-TAU/4,TAU*cd/1.5-TAU/4);line(x,4,"#fff9c0");}

      x.globalAlpha=e.feel?.hintAlpha ?? 1;
      word(x,pc?"WASD":"拖著走",bx,by+77*f,15*f);
      word(x,pc?"空白鍵跳，E 推":push?"推開對手":"靠近就推",W-bx,by+77*f,15*f);
      x.globalAlpha=1;
    } else if(self && watch) {
      const t=Math.ceil(self.row[15]-net.clock), msg=t>0?t+" 秒後可拆磚":"點一塊磚，讓它掉下去";
      box(x,W/2,H-34,233,40,13,INK,2,GOLD); word(x,msg,W/2,H-34,17,GOLD);
    }
    if((m.ph==="pause" || m.ph==="end") && net.settled){
      const who=net.list.find(p=>p.tm===m.last), n=m.last<0?"平手":e.g.A?(m.last?"紅隊":"藍隊"):who?.id===me?"你":[...e.c.raw(who?.id)].slice(0,5).join("");
      const msg=n+(m.last<0?"":m.ph==="end"?"贏了！":"拿一分");
      box(x,cx,cy,Math.min(326,W-16),76,18,RED,4); word(x,msg,cx,cy,27,GOLD);
    }
  }
  return {
    off:[e.sess.on("back",()=>{net.rejoin=true;clear();}),e.sess.on("w",m=>{if(m.k==="floor" && m.r===e.g.r)net.push(m,performance.now());})],
    end(){removeEventListener("keydown",key);removeEventListener("keyup",key);removeEventListener("blur",clear);},
    step(x,dt,W,H){
      const rt=e.raw||dt, wide=W>H, now=performance.now();
      T+=dt; press=Math.max(0,press-dt*6);
      let dx=joy?.dx||+!!keys.KeyD-+!!keys.KeyA,dy=joy?.dy||+!!keys.KeyS-+!!keys.KeyW;
      const len=Math.hypot(dx,dy);
      if(len){dx/=len;dy/=len;}else dx=dy=0;
      const ev=net.step(now,rt,dx,dy);
      cx=W/2; cy=H*(wide ? .494 : .425); view=wide?Math.min(H*1.03,W-246):Math.min(W*.984,H*.6);
      x.save(); const off=fx.off(); x.translate(off[0],off[1]);
      stage(x,W,H);
      if(!net.g){word(x,"踩空",cx,cy-63,31,GOLD);word(x,"往亮磚走，別停",cx,cy+76,19);x.restore();return;}
      const self=net.players[me], watch=!self || self.z===3 && !self.drop;
      let focus=3,alive=0; drawList.length=0;
      for(const p of net.list)if(!p.away && (p.z<3 || p.drop)){
        drawList.push(p); if(p.z<3){focus=Math.min(focus,p.z);alive++;}
      }
      z=watch?Math.min(2,focus):Math.min(2,self.z);
      follow=watch?drawList.find(p=>p.z===z):null;
      if(rd!==net.latest.rd){rd=net.latest.rd;cam=z;fx.p.length=fx.t.length=0;hitPalm=null;}
      const dest=self?.drop&&self.z<3?z-clamp((self.drop-net.clock)/F.DROP,0,1):z;
      cam=lerp(cam,dest,1-Math.exp(-dt*19));
      unit=view*.86/((net.g.radius+.65)*2*F.D);
      for(let i=2;i>=0;i--)layer(x,i);
      for(const v of ev)effect(v);
      drawList.sort((a,b)=>(a.z===z)-(b.z===z)||a.y-b.y);
      tags.length=0;
      const head=wide?45*Math.min(1.48,H/400):H<640?123:144;
      const foot=wide?H-(watch&&self?55:0):Math.min(H*.705,H-190)-19;
      tags.push({x:cx,y:0,w:cx,h:head},{x:cx,y:H,w:cx,h:H-foot});
      for(const p of drawList){
        player(x,p);
        if(p.z===z)tags.push({x:p.X,y:(p.Y+p.tagY)/2+8,w:15,h:(p.Y-p.tagY)/2-2});
      }
      const primary=watch?follow:self;
      if(primary)name(x,primary,W,H);
      const target=watch?null:net.target();
      if(target && drawList.includes(target))name(x,target,W,H,true);
      for(const p of drawList)if(p!==primary && p!==target)name(x,p,W,H);
      for(const s of net.hands.values()) hand(x,s);
      if(hitPalm && T-lastFx<.07)hand(x,hitPalm);
      fx.draw(x);x.restore();hud(x,W,H,wide,self,watch,alive);
    }
  };
}
