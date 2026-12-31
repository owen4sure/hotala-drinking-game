// 外送飆車。同步也給虛擬手機跑，不靠繪圖或計時器。
import { Walker, Playout, between } from "./sync.js";
import { headName, TEAM_TEXT, nameWidth, teamMark, TAU, clamp, sprite, put, shade, rr, ell, txt, label, BODY, rng } from "./fx.js";
import { sfx, buzz, heat } from "./audio.js";
import { poseS } from "./arcade.js";
import { countMillis } from "../shared/games.js";
import { FK } from "../shared/arena.js";
import * as G from "../shared/race2.js";

import { chaseView, raceTime } from "./race3.js";

export class RaceSync {
  constructor(me, map, send, circuit=false) {
    this.me = me; this.map = G.course({map,circuit}); this.send = send;
    this.players = Object.create(null); this.buf = []; this.reset();
  }
  reset(sameRound=false) {
    if (!sameRound) this.previous = this.mark = this.confirmed = null;
    this.prediction = null;
    this.play = new Playout(); this.taps = [];
    this.P = null; this.buf.length = 0; this.pending = []; this.cmd = []; this.seq = 0;
    this.players = Object.create(null); this.rejoin = false; this.shown = null; this.last = null; this.clock = null;
  }
  // 用收到的車速、轉角和碰撞力重跑尚未確認的操作。保留上一格的顯示位置，由 Walker 消掉誤差。
  ack(q, now) {
    if (!this.P) {
      this.P = new Walker(q, (b, dt) => G.drive(this.map, b, dt), 1/120);
      this.P.n = q[11]; this.P.precise=true;
      this.P.speed=G.SPEED;
    }
    const P = this.P, b = P.b, x = P.x, y = P.y, ms = P.ack(q, now);
    const speed=b.v, boost=b.boost, slow=b.slow, push=b.push;
    if (ms !== null) this.play.echo(ms);
    Object.assign(b, { a: q[3], v: q[4], s: q[13], d: q[14], route:q[15], boost: q[16], thrust:q[17], charge: q[18], slow: q[19],
      pull: q[20], push: q[21], kick: q[22], slip: q[25], steered: !!q[11], chase: this.chase, nitro: Math.floor((q[26] || 0)/100), gas: (q[26] || 0)%100/100, wall: 0, bump: 0 });
    G.point(this.map, b.s, b.d, b);
    const last = this.last ?? now;
    let t = Math.min(last, Math.max(last - 260, now - (ms ?? this.play.rtt)));
    while (this.cmd.length > 1 && this.cmd[1].n <= q[11]) this.cmd.shift();
    for (let i = 0; t < last && !this.latest.pre && !q[23] && !this.latest.end;) {
      while (this.cmd[i + 1]?.at <= t) i++;
      const m = this.cmd[i]; if (m) { b.mx = m.x; b.my = m.y; }
      const dt = Math.min(1000 / 60, last - t); G.drive(this.map, b, dt / 1000); t += dt;
    }
    const m = this.cmd.at(-1); if (m) { b.mx = m.x; b.my = m.y; }
    P.ex = x - b.x; P.ey = y - b.y;
    this.seq = Math.max(this.seq, q[27] || 0);
    while (this.taps.length && this.taps[0].s <= q[27]) this.taps.shift();
    for (let i = 0; i < this.taps.length; i++) G.fire(b);
    // 舊快照尚未到接觸點，沿用本機剩餘時間。
    const hit=this.prediction;
    if (hit) {
      if (this.confirmed===this.mark || now-hit.at>480 || q[23] || this.latest.end) this.prediction=null;
      else if (q[13]<hit.s && now-hit.at<320) {
        b.v=speed;
        if (this.mark.k==="pad") b.boost=Math.max(boost,b.boost);
        else { b.slow=slow; b.push=push; }
      } else {
        // 裁判已過接觸點，取消未確認的效果，讓車速自然回穩。
        b.v=speed+(b.v-speed)*(1-Math.exp(-(now-hit.at)/1000));
      }
    }
  }
  push(m, now, resume=false) {
    const prev = this.latest;
    if (!resume && prev && prev.r === m.r && m.at <= prev.at) return;
    const fresh = resume || !prev || prev.b.length!==m.b.length || prev.b.some((q,i)=>q[0]!==m.b[i][0]) || prev.pre && !m.pre || this.rejoin || m.r !== prev.r || m.at - prev.at > 500 || now - this.play.last > 1200;
    if (fresh) this.reset(prev && prev.r===m.r && !prev.pre && !m.pre);
    this.latest = m; this.play.push(m.at, now); this.buf.push(m); if (this.buf.length > 40) this.buf.shift();
    if (fresh) this.ids = m.b.map(q => q[0]);
    this.my = m.b.find(q => q[0] === this.me);
    for (const v of m.e) {
      if (v[1]===this.me && (v[0]==="water" || v[0]==="pad")) {
        this.confirmed=this.map.spots.find(p=>p.x===v[3] && p.y===v[4]);
        continue;
      }
      this.pending.push([m.at,v]);
    }
    if (this.my && !this.my[6]) this.ack(this.my, now); else this.P = null;
  }
  get fuel() { return Math.max(0, (this.my?.[26] || 0) - this.taps.length * 100); }
  gas(now) {
    if (!this.P || this.latest.pre || this.rejoin || this.my[23] || this.latest.end || this.fuel < 100) return false;
    const tap = { k:"gas", s:++this.seq, r:this.latest.r };
    if (this.send(tap) === false) return false;
    this.taps.push({ s:tap.s, next:now+350 });
    this.prediction=null;
    G.fire(this.P.b);
    return true;
  }
  // 自己的車先跑，對手的位置較舊。靠近時沿路補上同一段距離，前後差才和裁判看到的一樣。
  near(self,car,P,ev,dt) {
    const c=Math.cos(car.road), n=Math.sin(car.road), s0=self.q[13], d0=self.q[14];
    const lead=clamp(car.s+(P.ex*c+P.ey*n)/car.scale-s0,-40,200), d=car.d+P.ey*c-P.ex*n;
    for (const id in this.players) {
      const p=this.players[id], q=p.q;
      if (p===self || q[6] || q[23]) continue;
      const gap=Math.abs(q[13]-s0), side=q[14]-d0;
      p.touch=Math.hypot(p.x-self.x,p.y-self.y)<=2*G.R;
      const w=clamp((420-gap)/300,0,1);
      // 封包比播放早到幾格，趁這段把左右擺到接觸的位置，撞完再慢慢放開。
      const hit=v=>v[0]==="bump" && v.includes(id) && v.includes(this.me);
      const soon=ev.some(hit)?0:this.pending.find(([,v])=>hit(v))?.[0]-this.clock;
      p.beside||=0;
      if (soon>=0) p.beside+=(clamp(d+side-q[14],-90,90)-p.beside)*Math.min(1,dt*1000/(soon+dt*1000||1));
      else p.beside*=Math.exp(-dt*5);
      if (!w && Math.abs(p.beside)<.1) continue;
      const old=G.point(this.map,q[13],q[14]).road;
      q[13]+=lead*w; q[14]+=p.beside;
      const at=G.point(this.map,q[13],q[14]);
      p.x=p.pos[0]=q[1]=at.x; p.y=p.pos[1]=q[2]=at.y;
      p.a=q[3]=p.a+G.angle(at.road-old);
    }
  }
  step(now, dt, turn = 0, drift = 0) {
    const m = this.latest, ev = []; if (!m || this.rejoin) return ev;
    if (this.last != null && now - this.last > 500) {
      this.push({ ...m, e: [] }, now, true); dt = 0;
    }
    this.last = now;
    const P = this.P, previous=this.previous;
    // 全桌用同一時間軸。遇到碰撞，先畫裁判看到的那一格。
    let tm = Math.min(m.at,this.play.time(now,dt));
    if(this.clock!=null && dt>0 && tm-this.clock<450)tm=Math.max(this.clock,Math.min(tm,this.clock+dt*1400));
    for(const [at,v] of this.pending) {
      if(at<=tm && tm-at<400 && ["water","pad","bump","wall"].includes(v[0])) { tm=at; break; }
    }
    this.clock=tm;
    const {a,b,k} = between(this.buf,tm);

    if (P && !this.my[23] && !m.end) {
      for (const tap of this.taps) if (now >= tap.next) {
        this.send({ k:"gas", s:tap.s, r:m.r }); tap.next=now+350;
      }
      // 補差預算按時間算，慢幀也能跟上。
      P.speed=Math.min(this.prediction ? 196 : G.SPEED,7.8/Math.min(dt,1/20));
      const o = P.step(turn, +drift, now, m.pre ? 0 : dt);
      if (o) { this.cmd.push({ ...o, at: now - dt * 1000 }); if (this.cmd.length > 80) this.cmd.shift(); this.send({ ...o, u: !!this.chase, r: m.r }); }
    } else if (P) { P.ease(dt,G.SPEED*dt); }
    this.shown=k<1?a:b;
    for (let i = 0; i < b.b.length; i++) {
      const u=a.b[i], v=b.b[i], id=v[0], source=k<1?u:v;
      const p=this.players[id] ??= {id,pop:0,q:[]};
      const q=p.q;
      for(let j=0;j<source.length;j++) q[j]=source[j];
      for(const j of [1,2,13,14,25]) q[j]=u[j]+(v[j]-u[j])*k;
      q[3]=u[3]+G.angle(v[3]-u[3])*k;
      p.x=q[1]; p.y=q[2]; p.a=q[3]; p.pos=[p.x,p.y];
      p.pop=Math.max(0,p.pop-dt*4);
      if(p.brake)p.brake=Math.max(0,p.brake-dt);
    }
    while(this.pending.length && this.pending[0][0]<=tm){
      const [at,v]=this.pending.shift();
      if(tm-at<400) ev.push(v);
    }
    const self=this.players[this.me];
    if (P && self && !m.pre) {
      const q=self.q, car=P.b;
      const c=Math.cos(car.road), s=Math.sin(car.road);
      if (!this.my[23]) this.near(self,car,P,ev,dt);
      // 用兩車當格的連心線推開，保留接觸，不向後拉。
      for (const v of ev) {
        if (v[0]!=="bump" || v[1]!==this.me && v[2]!==this.me) continue;
        const other=this.players[v[1]===this.me?v[2]:v[1]];
        if (!other) continue;
        const dx=P.x-other.x, dy=P.y-other.y, d=Math.hypot(dx,dy);
        if (!d || d>=2*G.R) continue;
        const move=Math.min(8,2*G.R-d)*(dy*c-dx*s)/d;
        P.ex-=s*move; P.ey+=c*move;
      }
      // 限制最終畫面位移，剩餘誤差交給 Walker 逐格消化。
      // 連續慢幀不能把舊畫面一路帶到下一個彎。
      const error=Math.hypot(P.ex,P.ey);
      if(this.map.layout>=0 && error>G.R){P.ex*=G.R/error; P.ey*=G.R/error;}
      if (previous) {
        const ux=Math.cos(car.a), uy=Math.sin(car.a);
        let dx=P.x-previous[0], dy=P.y-previous[1];
        const back=Math.min(0,dx*ux+dy*uy);
        dx-=back*ux; dy-=back*uy;
        const reverse=Math.min(0,dx*c+dy*s);
        dx-=reverse*c; dy-=reverse*s;
        const limit=12.99*Math.max(1,dt*20);
        const f=Math.max(1,Math.hypot(dx,dy)/limit);
        P.ex=previous[0]+dx/f-car.x; P.ey=previous[1]+dy/f-car.y;
      }
      self.pos[0]=self.x=q[1]=P.x; self.pos[1]=self.y=q[2]=P.y;
      this.previous=self.pos;
      // 彎道換算會差幾像素，撞到的當格把對手貼到車邊。
      for (const v of ev) if (v[0]==="bump" && (v[1]===this.me || v[2]===this.me)) {
        const o=this.players[v[1]===this.me?v[2]:v[1]];
        if (!o || o.q[6] || !o.touch) continue;
        const dx=o.x-self.x, dy=o.y-self.y, far=Math.hypot(dx,dy), f=(2*G.R-.01)/far;
        if (f<1) { o.x=o.pos[0]=o.q[1]=self.x+dx*f; o.y=o.pos[1]=o.q[2]=self.y+dy*f; }
      }
      self.a=q[3]=car.a;
      q[13]=car.s+(P.ex*c+P.ey*s)/car.scale;
      q[14]=car.d+P.ey*c-P.ex*s;
      if (!this.my[23] && !m.end) {
        for (const spot of this.map.spots) {
          if (spot===this.mark || Math.abs(self.x-spot.x)>74 || Math.abs(self.y-spot.y)>74 || !G.onMark(self,spot)) continue;
          this.mark=spot;
          ev.push([spot.k,this.me,0,spot.x,spot.y]);
          if (this.confirmed!==spot) {
            this.prediction={s:q[13],at:now};
            if (spot.k==="pad") {
              if(!car.boost)car.thrust=0;
              car.boost=Math.max(car.boost,.88);
              car.v=Math.max(243,car.v+6);
            } else {
              car.boost=0; car.slow=.5; car.push=q[14]<0?48:-48;
              if (!car.boost) car.v+=(119-car.v)*(1-Math.exp(-8*dt));
            }
          }
          break;
        }
        q[4]=car.v; q[15]=car.route; q[16]=car.boost; q[17]=car.thrust; q[18]=car.charge; q[19]=car.slow; q[25]=car.slip;
      }
    }
    return ev.filter(v=>{
      if (v[0]==="wall") return v[1]!==this.me || P?.b.scrape;
      if (v[0]!=="bump") return true;
      const a=this.players[v[1]], b=this.players[v[2]];
      return a && b && !a.q[6] && !b.q[6] && Math.hypot(a.x-b.x,a.y-b.y)<=2*G.R;
    });
  }
}

const INK = "#2a1610", RED = "#e03921", GOLD = "#ffcc37", CREAM = "#fff4d4", TIRE = "#251d20";
const PAINT = ["#dc3522", "#3283c2", "#f07840", "#398365", "#66c1ce", "#ee6859", "#a8b84d", "#a87249", "#d58d98", "#347586", "#ad4338", "#e7bd64"];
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
const signSize = { grit:[84,70] };
const roadSign = k => sprite("rcSign" + k, ...(signSize[k] || [104,94]), x => {
  if (k === "grit") {
    for(let i=0;i<8;i++) box(x,i*9-39,Math.sin(i*13)*30,4+i%3,2,1,i%2?"#25151435":"#fff4d420");
    box(x,-30,-2,56,3,1,"#180d0b20"); box(x,-36,4,44,2,1,"#180d0b1c");
  } else if (k === "water") {
    oval(x,0,0,G.MARK,G.MARK,"#153449");
    oval(x,-2,0,31,32,"#2584ad");
    oval(x,5,5,26,20,"#41b4ce");
    for(const [a,b,w] of [[-6,-19,13],[9,-13,10],[-10,12,14],[6,20,9]]){
      x.beginPath();x.moveTo(a-w,b);x.quadraticCurveTo(a,b+6,a+w,b);ink(x,null,3,"#d6f9ff");
    }
    for(const i of [-1,1]){
      oval(x,i*28,-20,7,4,"#5ad4eb");
      oval(x,i*33,-28,3,5,"#c6f6ff");
      oval(x,i*22,25,8,3,"#3ac2dc");
    }
  } else if (k === "pad") {
    box(x,-G.MARK,-G.MARK,G.MARK*2,G.MARK*2,0,GOLD);
    for (let i = -1; i <= 1; i++) { arrow(x, i * 16, 2, "#be461a", 1.25); arrow(x, i * 16, -2, CREAM, 1.2); }
  }
}, 2);

// 路肩、分隔島和路面一次取樣，畫面外的路段和攤車不用貼。
function scenery(m, map) {
  const N = Math.ceil(m.L / 28), edges = [], shops = [], grit = [];
  const random = rng(83);
  for(let i=0;i<220;i++) grit.push(G.point(m, m.L*random(), (random()-.5)*330));
  for (let i = 0; i <= N; i++) {
    const s = i * m.L / N, f = G.point(m, s).bend, hi = G.width(f,m), a = G.nose(f);
    edges.push([-m.edge - 33, hi + 33, -m.edge - 13, hi + 13, -m.edge, hi, m.split - 16*a, m.split + 16*a, -84, 84].map(d => G.point(m, s, d*m.side)));
  }
  for (let i = 0; i < 42; i++) {
    const s = i * m.L / 42, p = G.point(m, s);
    for (const side of [-1,1]) {
      if (side > 0 && p.bend > 0 && i % 3) continue;
      const q = G.point(m, s, m.side*(side < 0 ? -m.edge-137 : G.width(p.bend,m) + 137));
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
  for(const gate of m.lanes)if(gate.entry)road.push(trace(path=>{
    for(const side of [1,-1])for(let j=0;j<=60;j++){
      const f=side===1?.19+.57*j/60:.76-.57*j/60;
      const p=G.point(m,gate.s+(f-.19)*m.arc,m.side*(side===1?m.split+16*G.nose(f):G.width(f,m)));
      if(side===1 && !j)path.moveTo(p.x,p.y);else path.lineTo(p.x,p.y);
    }
    path.closePath();
  },"#925135"));
  const finish = G.point(m, 0);
  return (x, X, Y, w, h, angle, car) => {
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
    if (Math.abs(X) < w + 90 && Math.abs(Y - finish.y) < h + 220) {
      for (let j = 0; j < (m.wide?34:20); j++) for (let i = -1; i <= 0; i++) {
        x.fillStyle = (i+j)%2 ? CREAM : INK; x.fillRect(i*18, finish.y+(j-(m.wide?17:10))*18,18.5,18.5);
      }
      for (const j of [-1,1]) if(Math.abs(X)<w-78 && Math.abs(finish.y+j*(m.edge+27)-Y)<h-49){ box(x,-60,finish.y+j*(m.edge+27)-19,120,38,8,RED,4); word(x,"終點",0,finish.y+j*(m.edge+27),24); }
    }
    for(const u of m.lanes) if(inView(u,50)){
      x.save(); x.translate(u.x,u.y); x.rotate(u.road); if(!u.entry)arrow(x,0,0,CREAM,1.3);
      if(u.entry && G.gateDistance(u,X,Y,car.a)>0){
        const half=G.gateWidth(m)/2;
        box(x,-2,-half,4,2*half,1,GOLD);
        for(const i of [-1,1])box(x,-11,i*half-4,22,8,2,RED);
      }
      x.restore();
    }
    for (const c of m.spots) if (inView(c,72)) {
      put(x,roadSign(c.k),c.x,c.y,1,c.k==="pad"?c.road:-angle);
    }
  };
}

const scooter = c => sprite("rcBike"+c, 92, 62, x => {
  for (const a of [-G.AXLE,G.AXLE]) { box(x,a-14,-8,28,16,6,TIRE,3); box(x,a-9,-5,18,3,1,"#73686a"); }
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
  const q = p.q, mine = p.id === e.me, a = p.a, r = G.radius(p);
  const hop=p.hop>0 ? p.hop*p.hop : 0;
  x.save(); x.translate(p.x+(hop && p.hopX*hop),p.y+(hop && p.hopY*hop));
  if(p.brake){
    oval(x,0,0,r+4,r+4,"#b52e23",3,CREAM);
    if(!e.fx.calm)x.rotate(.24*p.brake*Math.sign(q[21]));
  }
  if (x.globalAlpha < 1) baseRing(x,r,c,mine);
  else put(x,ring(r,c,mine),0,0);

  if (!e.fx.calm && q[16]) {
    x.save(); x.rotate(a); const l = 25 + 8 * Math.sin(t * 48) + (q[17]||1)*20;
    for (const y of [-10,10]) poly(x,[-25,y-7,-l-28,y,-25,y+7],q[17]===3?"#53dfee":q[17]===2?"#ff591a":GOLD,2,CREAM);
    x.restore();
    if (Math.random() < dt*32) e.fx.burst(p.x-28*Math.cos(a),p.y-28*Math.sin(a),2,{a:a+Math.PI,w:1,c:[GOLD,CREAM],v:170,l:.24,s:6});
  }

  x.save(); x.rotate(a);
  if(!e.fx.calm && q[16])x.scale(1+.05*(q[17]||1),1);
  put(x,scooter(c),0,0); x.restore();
  const actor = e.who?.(p.id,"bust");
  if (actor) actor.draw(x,-4*Math.cos(a),6,74,{a,ph:t*5,m:false});
  else {
    x.save(); if(Math.cos(a)<0)x.scale(-1,1);
    put(x,poseS(FK[q[9]%FK.length],0,Math.floor(t*5)%8),0,-24,.69);
    x.restore();
  }
  oval(x,4*Math.cos(a),4*Math.sin(a),16,16,c,2,CREAM);
  put(x,trunk(c),-19*Math.cos(a),-19*Math.sin(a),.65,a);
  if(p.flash>0){x.globalAlpha=.85;oval(x,0,-6,r+4,r+8,"#fff");}
  x.restore();
}
// 搖桿指哪開哪。鏡頭不跟著車頭轉，所以比的是畫面方向，不是車子的左右。
export const toward = (x, y, a, road) => {
  if (Math.hypot(x, y) < .22) return 0;
  const at = Math.atan2(y, x), want = G.angle(at - road), head = G.angle(a - road);
  // 快到正後方時照原本轉的那邊繼續轉，不要左右抖。
  let d = G.angle(at - a);
  if (Math.abs(d) > 2.8 && Math.abs(want) > 1.6) d = Math.sign(head || d) * Math.abs(d);
  return clamp(d * 2.6, -1, 1);
};
const wheel = (W,H) => {
  const z = clamp(Math.min(H/390,W/650),.74,1.24);
  return { z,y:H-76*z,gx:W-85*z };
};
function controls(x,W,H,stick,fuel,left,launch,empty,drift) {
  const {z,y,gx}=wheel(W,H), turn=stick?.x||0;
  x.save();if(!stick && left==null)x.globalAlpha=.14;x.translate(103*z,y);x.scale(z,z);
  box(x,-80,-22,160,44,22,"#301911e6",1.5,"#fceac6aa");
  if(stick){
    box(x,-58,-2,116,4,2,"#b28665");
    for(const side of [-1,1])box(x,side*28-1,-7,2,14,1,CREAM);
    oval(x,turn*56,0,16,16,drift?RED:GOLD,2,CREAM);
  } else txt(x,"左右滑",0,1,19,CREAM,{w:900,f:BODY});
  x.restore();
  const start=left!=null, lit=start?!launch&&left<=720&&left>0:fuel>=100;
  const progress=start?clamp(1-left/720,0,1):Math.min(1,fuel/100);
  x.save(); x.translate(gx,y); x.scale(z,z);
  oval(x,0,0,60,60,INK,2,CREAM);
  oval(x,0,0,50,50,lit?GOLD:empty?RED:"#4d251c");
  const arc=(a,b,w,c)=>{
    x.beginPath();x.arc(0,0,55,TAU*(a-.25),TAU*(b-.25));ink(x,null,w,c);
  };
  if(progress)arc(0,lit||start?progress:progress*.96,6,GOLD);
  if(start&&!launch){
    arc(1-325/720,1-195/720,8,RED);
    if(lit)oval(x,55*Math.sin(progress*TAU),-55*Math.cos(progress*TAU),6,6,CREAM,1.5,INK);
  }
  if(!start && fuel>100 && fuel<200)arc(0,(fuel-100)*.0096,5,RED);
  const title=start?"起步":empty?"未集滿":"氮氣";
  const sub=start?(launch?"已按":lit?"按":"等"):lit?Math.floor(fuel/100)+" 瓶":fuel+"%";
  txt(x,title,0,-9,empty?23:27,lit?INK:CREAM,{w:900,f:BODY});
  txt(x,sub,0,19,19,lit?INK:GOLD,{w:900,f:BODY});
  x.restore();
}
function mini(m) {
  return sprite("rcMini"+m.name+m.edge+m.layout,128,76,x=>{
    box(x,-61,-35,122,70,14,"#351e18",3,GOLD);
    x.beginPath();
    for(let j=0;j<=100;j++){const p=G.point(m,m.L*j/100); x.lineTo(p.x*.026,p.y*.033);}
    ink(x,null,8,"#a37351"); ink(x,null,2.5,CREAM);
    box(x,-2,G.point(m,0).y*.033-6,4,12,1,GOLD);
  },2);
}
// 打擊回饋只有三級。小：動作、聲音、最多 4 顆粒子。中和大的數字都在這裡，停格與震動只給當事人。
const MID={stop:0,shake:3,settle:200,buzz:28,bits:10,rest:6}, BIG={stop:70,shake:7,settle:250,buzz:[35,25,65],bits:30,rest:20};
const APART=500, CATCH=100;
export function race2(e) {
  const { me, fx, see, sess } = e, net = new RaceSync(me,e.g.map,m=>sess.live(m),e.g.circuit), color = q => e.g.A ? (q[10] ? "#ef392b" : "#137ace") : q[0]===me ? GOLD : PAINT[q[9]%12];
  if(e.g.variant || e.g.bends)net.map=G.course(e.g);
  const m=net.map;
  let road = chaseView(e,m,color), scene = road ? null : scenery(m,e.g.map);
  net.chase=true;
  if(!road) for (const id of [...e.g.order,...Object.keys(e.g.cpu)]) e.who?.(id,"bust");
  const grid = G.snap(G.fromGame(e.g)), idle = grid.b.map(q=>({q,id:q[0],x:q[1],y:q[2],a:q[3],pop:0}));
  let t=0, motor=0, steer=null, rank=0, jump=0, banner="", life=0, final=false, beat=0, slow=0;
  const keys = {};
  let watched, change=0, launch=false, empty=0;
  let spray=0, finishedAt;
  const pulse=v=>{if(!fx.calm)buzz(v);};
  const countdown=()=>e.g.ph==="count"?(e.g.countEnd || e.g.since+countMillis("race2"))-sess.now():null;
  function gas(){
    const left=countdown();
    if(left!=null){
      if(!launch && left<=720 && left>0){launch=true;sess.live({k:"start",r:e.g.r});}
      return;
    }
    if(!e.live())return;
    if(net.gas(performance.now())){
      const b=net.P.b;
      empty=0; say("氮氣衝刺！",.8); sfx("whoosh"); pulse(16);
      fx.burst(b.x-28*Math.cos(b.a),b.y-28*Math.sin(b.a),4,{a:b.a+Math.PI,w:1,c:[GOLD,CREAM],v:170,l:.24,s:8});
    }else if(net.fuel<100){empty=.8;pulse(8);}
  }
  const reset = () => { steer=null; for(const k in keys) keys[k]=0; };
  const key = v => {
    if (!["ArrowLeft","ArrowRight","KeyA","KeyD","Space","KeyQ"].includes(v.code)) return;
    v.preventDefault(); keys[v.code]=v.type==="keydown";
    if (keys[v.code] && (v.code==="KeyQ"||v.code==="Space") && !v.repeat) gas();
  };
  if (!see) { addEventListener("keydown",key); addEventListener("keyup",key); addEventListener("blur",reset); }
  e.on("pointerdown",v=>{
    v.preventDefault(); e.el.setPointerCapture?.(v.pointerId);
    if(net.my?.[23] || net.latest?.end || e.c.over)return;
    const r=e.el.getBoundingClientRect(), X=v.clientX-r.left,Y=v.clientY-r.top,{z,y,gx}=wheel(e.W,e.H);
    if(Math.hypot(X-gx,Y-y)<65*z)gas();
    else if(!steer)steer={id:v.pointerId,x:0,cx:v.clientX,X,Y};
  });
  e.on("pointermove",v=>{
    if(steer?.id!==v.pointerId)return;
    const span=53*wheel(e.W,e.H).z;
    const dx=v.clientX-steer.cx;
    steer.x=clamp(Math.sign(dx)*Math.max(0,Math.abs(dx)-4)/span,-1,1);
    if(Math.abs(dx)>span+4)steer.cx=v.clientX-steer.x*(span+4);
  });
  for(const k of ["pointerup","pointercancel","lostpointercapture"]) e.on(k,v=>{ if(steer?.id===v.pointerId){steer=null;} });
  const back=()=>{reset(); net.rejoin=true; };
  const say=(s,d=1.1)=>{banner=s;life=d;};
  // 停格記下每台車當時的樣子，只在畫的時候借用，畫完就還。模擬、送出和倒數不知道有停格。
  let held=null, quake=null, stopped=-1e9, scraped=-1e9, ko=null;
  const posed=[];
  function strike(tier,now,L) {
    pulse(tier.buzz);
    if(fx.calm || now-stopped<APART)return;
    stopped=now;
    // 高速中一般擦撞停格會像卡頓，只有撞飛和衝線才停。
    if(tier.stop){
      e.freeze=tier.stop; held={until:now+tier.stop,at:{}};
      for(const b of L)held.at[b.id]=[b.x,b.y,b.a,b.q[13]];
    }
    quake={from:now+tier.stop,size:tier.shake,ms:tier.settle};
  }
  function hurt(b,dx,dy) {
    const d=Math.hypot(dx,dy)||1;
    b.flash=.08;
    if(!fx.calm){b.hop=1;b.hopX=dx/d*10;b.hopY=dy/d*10;}
  }
  function pose(now,L) {
    if(!held)return;
    // 放開的那一格就開始追，追回剩下的一小段，不跳格。
    const k=now<held.until-4 ? 1 : 1-(now-held.until+16)/CATCH;
    if(k<=0){held=null;return;}
    for(const b of L){
      const h=held.at[b.id];
      if(!h || Math.hypot(h[0]-b.x,h[1]-b.y)>150)continue;
      posed.push([b,b.x,b.y,b.a,b.q[13]]);
      const f=Math.min(1,k);
      b.x+=(h[0]-b.x)*f; b.y+=(h[1]-b.y)*f; b.a+=G.angle(h[2]-b.a)*f; b.q[13]+=(h[3]-b.q[13])*f;
    }
  }
  function unpose() {
    for(const [b,x,y,a,s] of posed){b.x=x;b.y=y;b.a=a;b.q[13]=s;}
    posed.length=0;
  }
  function event(v,focus,now,L,mine,eye) {
    const [k,id]=v, p=net.players[id]; if(!p) return;
    const own=id===focus, contact=k==="bump" && v[2]===focus;
    // 3D 的粒子以鏡頭跟的車為準，太遠的不畫。
    const near=!road || Math.hypot(p.x-eye.x,p.y-eye.y)<260;
    if(k==="wall") {
      if(own && now-scraped<850)return;
      if(own)scraped=now;
      p.pop=1; if(near)fx.burst(p.x,p.y,own?4:2,{c:[CREAM,GOLD,RED],k:"tri",v:220,l:.36,s:10});
      if(own){say("碰到護欄",.42);sfx("brush");pulse(8);}
    }
    if(k==="bump") {
      const q=net.players[v[2]], loser=net.players[v[3]] || p, winner=loser===p?q:p;
      loser.brake=.68; p.pop=1;
      // 開著氮氣把人撞開，是這一款的大招。
      const tier=winner && winner.q[16]>0 && winner.q[17]===3 ? BIG : MID, party=own||contact;
      if(winner)hurt(loser,loser.x-winner.x,loser.y-winner.y);
      if(near)fx.burst((loser.x+(winner||loser).x)/2,(loser.y+(winner||loser).y)/2,party?tier.bits:tier.rest,{c:[CREAM,GOLD,RED],k:"tri",v:tier===BIG?330:220,l:tier===BIG?.5:.36,s:tier===BIG?13:10});
      if(party){
        const rival=own?v[2]:id, other=e.c.raw(rival);
        // 追撞仍在後方時，不搶先宣告超車。
        const at=who=>net.shown.b.find(row=>row[0]===who)?.[13];
        const ahead=v[3]===rival && at(focus)>at(rival);
        if(tier===BIG){ko={text:nm(winner.id)+" 撞飛 "+nm(loser.id),age:0};life=0;}
        else say(v[3]===focus?other+" 擠開你":(ahead?"擠開 ":"擦撞 ")+other,.95);
        if(contact)net.players[focus].pop=1;
        e.feel?.impact(v[3]===focus);sfx(tier===BIG?"slam":"hit");
        if(mine)strike(tier,now,L);
      }
    }
    if(k==="finish") {
      if(near)fx.burst(p.x,p.y,own?40:20,{k:"bit",c:[GOLD,RED,CREAM,"#7bdddb"],s:16,l:1.5,v:320,g:400,up:170});
      if(!own && e.see) sfx("goal");
      if(own){say("送到啦！",1.8);slow=.84;sfx("goal");if(mine)strike(BIG,now,L);}
    }
    if(!own) return;
    if(k==="bend" && life<=0)say(v[2]===1?"右彎":"左彎",.26);
    if(k==="full")pulse(18);
    if(k==="smoke")pulse(9);

    if(k==="draft" && life<=0) say("尾流加速",.5);
    if(k==="drift"||k==="pad"||k==="start"){fx.ring(p.x,p.y,65,GOLD,.3,7);sfx("whoosh");pulse(k==="pad"?10:16);}
    if(k==="drift")say(net.P?.b.thrust===3 && net.P.b.boost?"氮氣衝刺！":"甩尾加速",.76);
    if(k==="cut")say("抄近路！",.7);
    if(k==="start")say(v[2]?"完美起步！":"起步加速",.85);
    if(k==="water"){
      const at=G.point(m,p.q[13]).road, side=p.q[14]<0?1:-1;
      spray=.58;say("打滑！",.5);fx.burst(p.x,p.y,4,{c:["#74cbe8",CREAM],v:210,s:8,l:.3});sfx("scratch");
      hurt(p,-Math.sin(at)*side,Math.cos(at)*side);e.feel?.impact(true);
      if(mine)strike(MID,now,L);
    }
  }
  const nm=id=>id===me&&!see?"你":e.c.raw(id);
  const gap=(a,b)=>Math.abs(a.q[13]-b.q[13])/Math.max(1,b.q[4]);
  function finish(x,W,H,own,p,M,rows,watch){
    const result=e.c.final, tab=result?.tab;
    const row=tab?.find(r=>r.id===own.id), place=row?tab.findIndex(r=>r.n===row.n)+1:own.q[5];
    const when=row?.time || own.q[23], at=rows.indexOf(own);
    const diff=b=>{
      const time=tab?.find(r=>r.id===b.id)?.time || b.q[23];
      if(!time && (M.end || e.c.over))return nm(b.id)+" 未到站";
      const d=time?Math.abs(time-when):Math.max(0,M.t0-when)+gap(own,b);
      return nm(b.id)+(time?" ":" 約")+d.toFixed(time?(d>0&&d<.01?4:2):1)+" 秒";
    };
    const lines=[];
    if(when && at>0 && rows[at-1].q[23])lines.push("落後 "+diff(rows[at-1]));
    if(when && rows[at+1] && (rows[at+1].q[23] || rows[at+1].q[4]>1)){
      const rear=rows[at+1];
      lines.push(!rear.q[23] && (M.end || e.c.over)?diff(rear):"領先 "+diff(rear));
    }
    const title=e.g.variant?(when?raceTime(when,rows)+" 秒":"未到站"):(see?nm(own.id)+"　":"")+"第 "+place+" 名";
    const X=W/2, wide=Math.min(W-40,Math.max(206,nameWidth(title,watch?28:39)+30,...lines.map(v=>nameWidth(v,16)+36)));
    box(x,X-wide/2,9,wide,61+lines.length*22,12,INK);
    txt(x,title,X,39,watch?28:39,GOLD,{w:900,f:BODY});
    lines.forEach((v,i)=>txt(x,v,X,78+22*i,16,CREAM,{w:900,f:BODY}));
    const note=M.end || e.c.over ? "即將公布成績" : closing(M);
    box(x,W-136,12,124,31,8,INK);
    word(x,note,W-74,28,15);
    if(watch || M.end || e.c.over){
      const info=watch?"看 "+e.c.raw(p.id)+" 衝線":when?"送達 "+raceTime(when,rows)+" 秒":"未到站";
      const width=nameWidth(info,18)+24;
      box(x,X-width/2,H-40,width,30,7,INK);
      word(x,info,X,H-25,18);
    }
  }
  function tags(x,W,H,L,own,arrived,M,used){
    const labels=[], packed=L.length>=8;
    if(own && !arrived){
      const {z,y,gx}=wheel(W,H);
      used.push({x:103*z,y,w:82*z,h:24*z},{x:gx,y,w:63*z,h:63*z});
      if(own.head!=null)used.push({x:own.sx,y:(own.head+own.sy)/2+8,w:28,h:(own.sy-own.head)/2+8});
    }
    const cars=L.filter(b=>!b.q[23] && b.head!=null && b.sx>=0 && b.sx<=W && b.head<H && b.sy>=0);
    if(!road && M.first && !arrived && !e.g.A){
      const away=L.filter(b=>b!==own && !cars.includes(b));
      if(away.length){
        const step=Math.min(20,(H-180)/away.length);
        used.push({x:78.5,y:88.5+step*away.length/2,w:70,h:12+step*away.length/2});
        box(x,9,77,139,23+step*away.length,7,INK);
        txt(x,"送餐進度",78,89,13,GOLD,{w:900,f:BODY});
        x.font="900 12px "+BODY;x.textBaseline="middle";x.fillStyle=CREAM;
        away.forEach((b,i)=>{
          const y=100+(i+.5)*step;
          x.textAlign="left"; x.fillText(nm(b.id),14,y,89);
          x.textAlign="right"; x.fillText(b.q[23]?"到站":Math.max(0,Math.floor(b.q[13]*100/m.L))+"%",142,y);
        });
      }
    }
    // 先保留每個安全帽的位置，近車優先，名牌沿自己車頭上下排。
    for(const b of cars)used.push({x:b.hx??b.sx,y:b.head+9,w:12,h:8});
    cars.sort((a,b)=>a===own?-1:b===own?1:b.head-a.head);
    for(const b of cars){
      const mine=b===own, name=nm(b.id);
      const size=packed?(mine?13:12):mine?15:14,h=size+5,half=Math.min(nameWidth(name,size)/2+6,packed?54:69)+(mine?12:0);
      const X=clamp(b.hx??b.sx,2,W-2), top=b.head;
      const center=clamp(X,half+3,W-half-3);
      const spot={x:center,y:clamp(top-h/2-2,59+h/2,H-h/2-3),w:half,h:h/2};
      used.push(spot);
      labels.push({spot,mine,size,name,team:e.g.A?+!!b.q[10]:-1});
    }
    // 近車最後畫，遠車的名字不蓋住眼前的。
    for(let j=labels.length-1;j>=0;j--){
      const {spot,mine,size,name,team}=labels[j];
      headName(x,name,Math.round(spot.x),Math.round(spot.y),size,mine?GOLD:team>=0?TEAM_TEXT[team]:CREAM);
    }
  }
  function rivals(x,W,H,own,rows,M,used){
    if(!own || M.pre || !M.t0)return;
    const next=rows[rows.indexOf(own)+1];
    if(!M.end && next && !own.q[23] && next.q[4]>30 && next.q[13]<own.q[13]-35 && gap(own,next)<1.6 &&
       (next.head==null || next.head>=H-28 || Math.abs(next.sx-W/2)>W*.27)){
      const text=e.c.raw(next.id)+" "+gap(own,next).toFixed(1)+" 秒";
      const width=nameWidth(text,14)+54, X=clamp(W/2+(next.q[14]-own.q[14])*.24,177+width/2,W-132-width/2);
      used.push({x:X,y:H-18.5,w:width/2,h:14});
      box(x,X-width/2,H-32,width,27,13,INK);
      for(const d of [-1,1]){
        const a=X+d*(width/2-14);
        oval(x,a,H-19,10,8,"#ffca344f");
        oval(x,a,H-19,6,4,"#fff1a5");
      }
      txt(x,text,X,H-18,14,CREAM,{f:BODY,w:900});
    }
  }
  const closing=M=>Math.ceil(M.l)+" 秒後收攤";
  let standings="";
  return {
    off:[sess.on("back",back),sess.on("w",m=>{if(m.k==="race2" && m.r===e.g.r) net.push(m,performance.now());})],
    end(){ road?.end(); heat(false); if(!see){removeEventListener("keydown",key);removeEventListener("keyup",key);removeEventListener("blur",reset);} },
    step(x,dt,W,H) { try{this.frame(x,dt,W,H);}finally{unpose();} },
    frame(x,dt,W,H) {
      if(road?.lost){road.end();road=null;net.chase=true;scene=scenery(m,e.g.map);reset();}
      const rt=e.raw??dt,now=performance.now(),kx=+!!(keys.ArrowRight||keys.KeyD) - +!!(keys.ArrowLeft||keys.KeyA);
      const stick=steer||(kx?{x:kx}:null), turn=stick?.x||0;
      empty=Math.max(0,empty-rt);
      const ev=net.step(now,rt,turn,Math.abs(turn)>.01), M=net.shown||grid, L=net.latest?Object.values(net.players).filter(p=>!p.q[6]):idle;
      const own=L.find(p=>p.id===me), lead=L.reduce((a,p)=>!a||p.q[5]<a.q[5]?p:a,null), leaders=L.filter(b=>!b.q[23]).sort((a,b)=>b.q[13]-a.q[13]);
      if(see && (t>change||!leaders.some(b=>b.id===watched))){
        const pick=leaders.slice(0,4).find(b=>b.q[16]||b.q[25]||b.pop)||leaders[0];
        watched=pick?.id;change=t+6;
      }

      const arrived=own && !see && (own.q[23] || M.end || e.c.over);
      if(arrived && finishedAt==null)finishedAt=now;
      const watch=arrived && !M.end && !e.c.over && now-finishedAt>1200 && leaders.length;
      const podium=see && (M.end || e.c.over) && L.find(b=>b.q[5]===1 && !e.g.cpu[b.id]);
      const p=watch?leaders[0]:podium||own||L.find(b=>b.id===watched)||lead||idle[0];
      if(!p) return;
      for(const b of L){
        if(b.flash>0)b.flash-=rt;
        if(b.hop>0)b.hop=Math.max(0,b.hop-dt/.18);
      }
      if(ko && (ko.age+=rt)>1.1)ko=null;
      // 裁判的擦牆事件晚幾格才到，自己的車看本機預測，間隔和裁判一樣。
      if(own && !see && !M.pre && !M.end && !own.q[23] && net.P?.b.scrape && !ev.some(v=>v[0]==="wall" && v[1]===me))ev.push(["wall",me]);
      for(const v of ev) event(v,own?.id||p.id,now,L,own && !see,p);
      if(quake){
        const k=1-Math.max(0,now-quake.from)/quake.ms;
        fx.sh=now<quake.from-4?0:quake.size*Math.max(0,k)**2;
        if(k<=0)quake=null;
      }
      if(own && net.P && !own.q[23] && !M.end && !M.pre){
        // 先讓車身跟手，輪胎位置仍用同一格的裁判座標。
        own.lean=turn || (own.lean||0)*Math.exp(-rt*4);
        if(net.taps.length || net.my[27]>own.q[27]){
          own.q[4]=Math.max(own.q[4],net.P.b.v); own.q[16]=net.P.b.boost;
        }
      }
      pose(now,L);
      const q=p.q, gridView=clamp((320-q[13])/360,0,1), zoom=clamp(Math.min(W,H)/(W>H?565:500),.5,1.22)*(q[16] && !fx.calm ? .9 : 1);
      const z=zoom+gridView*Math.max(0,Math.min(.79,H/433)-zoom);
      e.feel?.clock(M.l);
      if(q[13]>m.L*.8&&!final){heat(true);final=true;}
      if(final&&!q[23]&&(beat-=dt)<=0){beat=.38;sfx("step");}
      const racers=L.filter(b=>!e.g.cpu[b.id]);
      const order=racers.slice().sort((a,b)=>a.q[5]-b.q[5]);
      if((own || see) && !M.pre && M.t0 && e.g.ph!=="count"){
        const key=e.g.ph+racers.map(b=>b.q[5]).join(",");
        if(key!==standings){
          standings=key;
          if(own)sess.emit?.("raceRank",racers.map(b=>[b.id,-b.q[5]]));
        }
      }
      if(rank && q[5]<rank && own && !M.end && M.t0>1){sfx("racePass");jump=fx.calm?0:1;}
      rank=q[5]; spray-=rt; jump=Math.max(0,jump-dt*3.2); life-=dt; slow=Math.max(0,slow-dt);
      t+=dt*(slow ? .28 : 1);

      if(arrived) e.finished=true;
      if(e.c.over && e.c.final?.tab){
        for(const row of e.c.final.tab){
          const car=net.players[row.id];
          if(car && row.time){car.q[23]=row.time;car.q[16]=0;}
        }
      }
      const gate=m.lanes.find(u=>u.entry && u.s>q[13] && u.s-q[13]<850 && G.gateDistance(u,p.x,p.y,p.a)>0);
      const access=gate?G.gateState(m,gate,q[13],q[14],p.x,p.y,p.a):0;
      let sign;
      if(road){
        sign=road.draw(x,W,H,p,L,t,held && now<held.until-4?dt:rt,gate);
        // 3D 路面上補畫粒子，和平面版同一組座標，以跟拍的車為中心。
        if(fx.p.length){
          const k=H/300;
          x.save();x.translate(p.sx,p.sy);x.scale(k,k);x.rotate(-Math.PI/2-G.point(m,q[13]).road);x.translate(-p.x,-p.y);
          fx.draw(x);x.restore();
        }
      }else{
        const axis=G.point(m,q[13]).road, angle=-Math.PI/2-axis, c=Math.cos(angle), sn=Math.sin(angle);
        const offset=L.reduce((sum,b)=>sum+b.q[13]-q[13],0)/L.length;
        const [ox,oy]=fx.off(), cx=W/2+ox,cy=clamp(H*(.67-gridView*.10)+oy+z*gridView*offset,110,H-46);
        const project=b=>{
          const dx=b.x-p.x,dy=b.y-p.y;
          b.sx=cx+(dx*c-dy*sn)*z;b.sy=cy+(dx*sn+dy*c)*z;
        };
        if(gate){sign={x:gate.x,y:gate.y};project(sign);sign.sy-=21;}
        for(const b of L){project(b);b.head=b.sy-34*z;b.hx=b.sx;}

        x.save();x.translate(cx,cy);x.scale(z,z);x.rotate(angle);x.translate(-p.x,-p.y);
        const w=W*.5/z,h=H*.68/z;
        scene(x,p.x,p.y,w*Math.abs(c)+h*Math.abs(sn),w*Math.abs(sn)+h*Math.abs(c),angle,p);
        L.sort((a,b)=>a.y-b.y);
        for(const b of L) if(b!==p && !b.q[23] && Math.abs(b.sx-W/2)<W/2+100 && Math.abs(b.sy-H/2)<H/2+100) {
          if (Math.abs(p.x-b.x)<85 && Math.abs(p.y-b.y)<85) x.globalAlpha=.67;
          rider(x,e,b,color(b.q),t,dt); x.globalAlpha=1;
        }
        rider(x,e,p,color(q),t,dt);
        fx.draw(x); x.restore();
      }

      if (!arrived && own && q[4]>80 && (motor-=dt)<=0) {
        motor=.135; sfx("raceMotor",q[4]);
      }
      if (!road && !arrived && !fx.calm && q[4]>170) {
        const power=clamp((q[4]-170)/155,0,1);
        x.save(); x.strokeStyle="#fff6d3"; x.globalAlpha=.12+power*.45; x.lineWidth=1.6;
        x.beginPath();
        for (let i=0;i<14;i++) {
          const r=(t*(1.25+power)+i*.379)%1, side=i%2?1:-1;
          const y=H*(.18+r*.76), a=W*(.5+side*(.34+r*.16));
          x.moveTo(a,y); x.lineTo(a+side*W*.04,y+H*(.04+power*.10));
        }
        x.stroke(); x.restore();
      }
      const winner=see && order.find(b=>b.q[23]);
      const used=[];
      const green=access===2, late=access<0, paint=late?"#534743":green?"#00664e":"#72511d";
      if(sign && sign.sx>31 && sign.sx<W-31 && sign.sy>72 && sign.sy<H-34 &&
          (sign.sx<W-155 || sign.sy>139) && (Math.abs(sign.sx-p.sx)>60 || Math.abs(sign.sy-p.sy)>36)){
        const X=sign.sx,Y=sign.sy;
        used.push({x:X,y:Y,w:29,h:15});
        box(x,X-27,Y-13,54,26,5,paint,1,CREAM);
        if(green || late)word(x,late?"錯過":"近路",X,Y,16,CREAM);
        else {
          x.save();x.translate(X,Y);x.scale(m.side,1);
          arrow(x,-8,0,GOLD,.55);arrow(x,8,0,GOLD,.55);x.restore();
        }
      }
      rivals(x,W,H,own,order,M,used);
      tags(x,W,H,L,own,arrived || winner,M,used);
      if(arrived || winner){
        finish(x,W,H,winner || own,p,M,order,winner?!M.end && !e.c.over:watch);
        return;
      }
      const slim=W<655, stateX=W/2;
      const smoke=G.smoking(q);
      if(smoke && (banner.includes("擠開") || banner.startsWith("擦撞")))life=0;
      if(smoke){
        x.save();
        for(let i=0;i<(fx.calm?4:9);i++){
          const f=fx.calm?.14+i*.12:(t*2.4+i/9)%1;
          x.globalAlpha=.74*(1-f);
          oval(x,p.sx+(i%2?1:-1)*(16+f*21)-q[25]*98,p.sy+12+f*35,6+f*13,6+f*10,CREAM);
        }
        x.restore();
      }
      if(spray>0 && !fx.calm){
        x.save();x.globalAlpha=spray/.58;
        for(let i=0;i<8;i++){
          const t=1-spray/.58, r=18+t*(34+i%5*9);
          oval(x,p.sx+(i%2?1:-1)*r,p.sy+12-(30+i%4*14)*Math.sin(t*3+i*.05),3,6,i%3?"#57dfff":CREAM);
        }
        x.restore();
      }
      const X=W-(slim?61:88), Y=W<372?112:53, scale=slim ? .83 : 1.15;
      put(x,mini(m),X,Y,scale);
      const dots=[];
      for(const b of [p,...order]){
        if(b===p && dots.length)continue;
        let dx=X+b.x*.026*scale,dy=Y+b.y*.033*scale;
        for(let j=0;j<12 && dots.some(v=>Math.hypot(dx-v.x,dy-v.y)<7);j++){
          dx=X+b.x*.026*scale+Math.cos(j*2.4)*(8+j);
          dy=Y+b.y*.033*scale+Math.sin(j*2.4)*(8+j);
        }
        dots.push({x:dx,y:dy});
        if(b===p)oval(x,dx,dy,5,5,color(b.q),2,GOLD);
        else teamMark(x,dx,dy,-1,3.4,color(b.q));
      }
      const wide=slim?141:174, start=slim?56:66;
      box(x,start,12,wide,55,10,INK);
      box(x,start+3,15,61,49,8,RED);
      word(x,e.g.variant?"計時":e.g.ph==="count" || M.pre || !M.t0?"起跑":rank+" 名",start+34,40,21,GOLD,1+jump*.13);
      const detail=M.end?"已結束":M.first?closing(M):e.g.variant?M.t0.toFixed(1)+" 秒":m.name;
      const speedX=start+64+(wide-64)/2;
      word(x,detail,speedX,28,15,CREAM,Math.min(1,(wide-69)/nameWidth(detail,15)));
      const speed=Math.round(q[4]*.36);
      txt(x,speed+" km/h",speedX,51,14,GOLD,{w:900,f:BODY});
      if(ko)word(x,ko.text,W/2,H*.3,28,GOLD,Math.min(1,(W-40)/nameWidth(ko.text,28))*(fx.calm?1:1+.35*Math.max(0,1-ko.age*8)));
      if(see || e.tv)word(x,e.c.raw(p.id),W/2,33,18,GOLD);
      if(see || !own)return;
      if(!road && (q[16]||q[24]) && !fx.calm){
        x.beginPath();x.strokeStyle=q[16]?CREAM:"#96faff";x.lineWidth=2;
        for(let i=0;i<20;i++){
          const f=.7+(t*2+i*.19)%.45,dx=Math.cos(i*2.4)*W*.56,dy=Math.sin(i*2.4)*H*.65;
          x.moveTo(W/2+dx*f,H/2+dy*f);x.lineTo(W/2+dx*(f+.18),H/2+dy*(f+.18));
        }
        x.stroke();
      }
      const left=countdown();
      controls(x,W,H,stick,net.fuel,left,launch,empty>0&&net.fuel<100,smoke);
      if(left!=null)return;
      if(gate){
        const d=Math.ceil(G.gateDistance(gate,p.x,p.y,p.a)/10);
        box(x,W-142,slim?87:99,134,26,7,paint);
        word(x,late?"錯過近路":(m.side<0?"左側":"右側")+"近路 "+Math.max(1,d)+"m",W-75,slim?100:112,14,CREAM);
      }
      const curve=net.P?.b.curve || 0;
      const hint=Math.abs(curve)>.00018 ? curve>0?"右彎　往右壓":"左彎　往左壓":"";
      const state=smoke?"放手加速":empty>0 && net.fuel<100?"還差 "+(100-net.fuel)+"%":life>0?banner:hint || (q[24]?"尾流加速":M.first?"快衝線！":"");
      if(state){
        const width=Math.min(slim?146:264,Math.max(114,nameWidth(state,16)+28));
        box(x,stateX-width/2,20,width,32,8,smoke?RED:INK);
        word(x,state,stateX,36,16,GOLD,Math.min(1,(width-10)/nameWidth(state,16)));
      }
    }
  };
}
