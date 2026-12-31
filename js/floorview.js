// 踩空。腳圈、裂磚和回場共用伺服器時間。
import { Playout, between, Walker, Crowd } from "./sync.js";
import { TAU, clamp, lerp, rng, sprite, put, rr, ell, lg, rg, label, BODY } from "./fx.js";
import { actionLabels, thumb, walkKeys, impact, brake } from "./arcade.js";
import { sfx, buzz } from "./audio.js";
import * as F from "../shared/floor.js";

export class FloorSync {
  constructor(me, send) {
    this.me = me; this.send = m => send({ ...m, rd: this.latest.rd, r: this.latest.r });
  }
  reset(m) {
    this.rejoin = this.measured = false; this.buf = []; this.queue = []; this.play = new Playout(); this.crowd = new Crowd();
    this.g = F.board(m.map, m.size ?? m.b.length);
    this.clock = m.clock; this.age = m.age; this.P = null; this.players = Object.create(null); this.list = []; this.jumpAt = -10; this.jumpBase = this.second = this.rest = 0; this.queued=null; this.repel=null;
    for (const q of m.b) {
      const [id, x, y, a, z] = q;
      const p = this.players[id] = { id, x, y, a, z, f: q[9], tm: q[10], away: q[6], ph: 0, row: q, hit: -1, landed: -1, drop: 0 };
      this.list.push(p);
      if (id === this.me) { this.P = new Walker(q, F.move); this.P.speed = F.SPEED; this.P.n = q[11]; }
    }
    this.frame = null; this.hole = this.lead = 0;
  }
  push(m, now) {
    const prev = this.latest;
    if (prev && (m.at <= prev.at || m.rd < prev.rd && m.r === prev.r)) return;
    const fresh = !prev || m.r !== prev.r && !prev.pre || prev.b.length !== m.b.length || prev.b.some((q,i)=>q[0]!==m.b[i][0]) || m.rd !== prev.rd || this.rejoin || now - this.play.last > 750 || m.at - prev.at > 500;
    if (fresh) this.reset(m);
    this.latest = m; this.play.push(m.at, now); this.buf.push(m); if (this.buf.length > 36) this.buf.shift();
    if (!fresh) for (const v of m.e) {
      if (v[0] === "fall") this.players[v[1]].anchor = v;
      this.queue.push(v);
    }
    if (this.P) {
      const q = this.my = m.b.find(q => q[0] === this.me), p = this.players[this.me];
      if (q[6] || p.away || q[14] || p.drop) {
        this.P.warp(q[1], q[2]); this.repel=null;
      } else if (!q[16] && !this.repel) {
        const rtt = this.P.ack(q, now);
        if (rtt > 0 && rtt < 2000 && !this.measured) { this.play.rtt = rtt; this.measured = true; }
        this.play.echo(rtt);
      }
    }
  }
  // 自己的腳步提前畫到伺服器收到的那一刻，按鍵和磚倒數也用同一刻，看到還在的磚才踩得到。
  current(now) {
    const m = this.latest;
    // 第一包回音前先取補償範圍。
    const trip = this.measured ? Math.min(500, this.play.rtt) : 200;
    this.lead = trip / 2000;
    return m.clock + (clamp(now - this.play.base - m.at, 0, 300) + trip) / 1000;
  }
  // 跟裁判同一套：腳心離磚 80 毫秒就停在洞口，不能在畫面上走過洞再被拉回來。
  walk(b, d, move, safe) {
    for (let r = d; r > 1e-7;) {
      const h = Math.min(r, 1/240), x = b.x, y = b.y; r -= h;
      if (safe) {
        move(b, h);
        if (!F.cell(this.g, b.x, b.y)) { b.x = x; b.y = y; }
        continue;
      }
      if (this.hole < EDGE) move(b, h);
      else if (this.repel) this.repel.left -= h;
      const t = F.tile(this.g, 0, b.x, b.y);
      this.hole = t && t.at > this.age ? 0 : this.hole + h;
    }
  }
  press(k, now, dir) {
    if (k !== "jump" || !this.P || this.latest.pre || this.latest.ph !== "play" || this.my[6] || this.my[14]) return false;
    const t = this.current(now);
    if (this.my[16] > t) return false;
    // 剛落在洞上，等得到下一次起跳前就已經踩空。
    if (this.hole && this.hole + Math.max(0, this.my[17] - t, this.rest - t) >= EDGE) return false;
    if (this.my[18] && t > this.my[18] || this.my[17] > t+.17 || t < (this.second || 0)) return false;
    const b=this.P.b;
    const [x,y]=dir || [b.mx,b.my];
    // 裁判三十分之一秒算一步，畫面上來得及的壓線跳要留這一步的誤差。
    if (this.send({ k, x, y, s: Math.round((this.hole ? t - .04 : t) * 1000) }) === false) return false;
    this.launchDir=[x,y];
    const delay = Math.max(0,this.my[17]-t);
    if (delay) this.queued = this.clock + delay;
    else this.launch(this.clock);
    this.second = t + delay + F.JUMP - .07; this.rest = t + delay + F.JUMP + .1;
    return true;
  }
  launch(at) {
    this.jumpAt = at; this.jumpBase = this.my[7];
    const b = this.P.b, [x,y]=this.launchDir, norm=Math.max(1,Math.hypot(x,y));
    b.jx=x/norm; b.jy=y/norm; this.hole=0;
    this.queued = null;
  }
  tiles(m) {
    if (this.frame === m) return;
    this.frame = m;
    const hot = m.hot, g = this.g;
    for (const t of g.tiles) if (!(m.holes[t.i/30|0] & (1 << (t.i%30)))) t.at=t.end;
    for (let i = 0; i < hot.length; i += 4) if (g.tiles[hot[i]]) g.tiles[hot[i]].at = hot[i+1];
    for (let i = 0; i < m.holes.length; i++) {
      let bits = m.holes[i];
      while (bits) {
        const j = 31 - Math.clz32(bits & -bits), t = g.tiles[i * 30 + j];
        if (t && t.at > m.age) t.at = this.buf.length === 1 ? -1 : m.age; bits &= bits - 1;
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
    const tm = this.play.time(now, dt), { a, b, k } = between(this.buf, tm), m = k >= 1 ? b : a;
    this.clock = Math.max(this.clock, lerp(a.clock, b.clock, Math.min(1, k)));
    const live = this.P && !this.latest.pre && this.latest.ph === "play";
    this.age = Math.max(this.age, live ? Math.min(F.LIMIT, this.latest.age + (this.current(now) - this.latest.clock)) : lerp(a.age, b.age, Math.min(1, k)));
    this.tiles(live ? this.latest : m);
    const ev = [], t = this.clock;
    while (this.queue.length && this.queue[0][2] <= t + .001) {
      const v = this.queue.shift(), kind = v[0];
      if (kind === "jump" || kind === "crack" || kind === "hit" || kind === "win") ev.push(v);
    }
    if (this.P && this.latest.pre) {
      const o=this.P.step(mx,my,now,0);
      if (o) this.send(o);
    }
    if (live && !this.my[6]) {
      if (this.my[14]) this.queued = null;
      if (this.queued !== null && t>=this.queued) this.launch(this.queued);
      let move = F.move;
      // 畫面看到自己回場才開始走，不然裁判會先帶著人走掉。
      if (this.my[14] || this.players[this.me].drop) mx = my = 0;
      if (this.my[14]) { move = still; this.hole = 0; }
      else if (this.repel) {
        const kick=this.repel;
        move=(b,d)=>{
          const span=Math.min(d,kick.left);
          b.x+=kick.x*span; b.y+=kick.y*span; kick.left-=span;
          if (d>span) F.move(b,d-span);
        };
      }
      else if (t>=this.jumpAt && t<this.jumpAt+F.JUMP) move = airborne;
      const go=move, safe=this.my[20] && this.current(now)<this.my[21];
      if (move !== still && move !== airborne || safe) move=(b,d)=>this.walk(b,d,go,safe);
      const o = this.P.step(mx, my, now, dt, move);
      if (this.repel && this.repel.left<=0) this.repel=null;
      if (o) this.send(o);
    }
    for (let j = 0; j < this.list.length; j++) {
      const p = this.list[j], id = p.id, q = m.b[j], mine = id === this.me;
      p.away = q[6]; p.row = q; p.ghost = m.ghosts?.includes(id);
      const pos = mine ? this.P : this.crowd.at(id, a.b[j], b.b[j], k, dt);
      if (p.away) continue;
      if (p.ghost) {
        p.x=q[1]; p.y=q[2]; p.m=p.drop=p.height=p.air=0;
        continue;
      }
      let X = mine ? pos.x : pos[0], Y = mine ? pos.y : pos[1];
      if (q[14]) {
        if (!p.drop) {
          p.drop=q[14];
          const h=p.anchor;
          if (h) { X=h[4]; Y=h[5]; }
          p.anchor=null;
          if (this.buf.length>1) ev.push(["fall",id,t]);
        } else { X=p.x; Y=p.y; }
      } else if (p.drop) {
        p.drop=0; p.x=q[1]; p.y=q[2]; X=p.x; Y=p.y;
        ev.push(["land",id,t]);
      }
      const dx=X-p.x, dy=Y-p.y, d=Math.hypot(dx,dy), f=p.drop?1:Math.min(1,dt*575/(d||1));
      p.x+=dx*f; p.y+=dy*f;
      p.m = d > 22 * dt; p.a = mine && (mx || my) ? Math.atan2(my, mx) : q[3]; p.ph += dt * (p.m ? 14 : 3);
      // 本機按下去就跳。確認包晚到時，同一次跳躍只畫一條弧線。
      const local = mine && !p.drop && (t >= this.jumpAt && t - this.jumpAt < F.JUMP || q[7] > t && q[7] > this.jumpBase && q[7] - this.jumpAt < F.JUMP + .45 && q[8] === F.JUMP);
      p.air = Math.max(0, (local ? this.jumpAt + F.JUMP : q[7]) - t);
      p.height = p.air ? Math.sin(Math.PI * p.air / (local ? F.JUMP : q[8])) * .64 : 0;
    }
    // 播撞擊的那幀先對齊兩雙腳，下一幀再往兩邊彈。
    for (const v of ev) if (v[0] === "hit" && v.length >= 9) {
      const a = this.players[v[1]], b = this.players[v[4]];
      a.x = v[5]; a.y = v[6]; b.x = v[7]; b.y = v[8];
      a.hit = b.hit = t;
      // 播到接點才開始擊退，避免等事件時停走及接點後再被拉回。
      if (this.P && (a.id===this.me || b.id===this.me) && !this.my[14]) {
        const self=a.id===this.me?a:b, other=self===a?b:a;
        const dx=self.x-other.x, dy=self.y-other.y, d=Math.hypot(dx,dy);
        this.P.warp(self.x,self.y);
        const speed=v[9]==null?260:v[9]===this.me?65:455;
        this.repel={x:d?speed*dx/d:self===a?-speed:speed,y:d?speed*dy/d:0,left:.18};
      }
      a.air = b.air = a.height = b.height = 0;
    }
    return ev;
  }
}
function airborne(b, dt) { F.move(b, dt, true); }
function still() {}
const EDGE = .08;
const REST = 400, THAW = 70, WHITE = 85, KICK = 170; // 毫秒：停格間隔、停完追上、閃白、彈一下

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
const ICING = [["#fff1a7","#f0a039","#aa4a18"],["#dcf798","#73bf67","#33724b"],["#a7e4ff","#438dcc","#234974"]];
function hex(x, y, f) {
  x.beginPath();
  for (let i=0;i<6;i++) { const a = i * TAU / 6;
    x.lineTo(Math.sin(a)*43.88*f, y-Math.cos(a)*43.88*f*PITCH);
  }
  x.closePath();
}
function cake(pieces, z, lit, dark) {
  const i = (z * 3 + lit) * 2 + Number(dark);
  return pieces[i] ??= sprite("fl:c"+i, 84, 98, x => {
    const [top, edge, bottom] = lit ? ["#ffac4b", "#ef3319", "#87170e"] : ICING[z];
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
    }
    if(dark){hex(x,0,.99); fill(x,"#2a100970");}
  }, 2.5);
}
export function floor(e) {
  const labels=actionLabels(e);
  const me=e.me, fx=e.fx, net=new FloorSync(me, m=>e.sess.live(m)), keys={};
  for(const id of [...(e.g.order || []), ...Object.keys(e.g.cpu || {})]) e.who?.(id,"kid");
  if(e.g.ph==="count") {
    const m=F.snap(F.fromGame(e.g));
    net.push({...m,ph:"count",at:0,r:e.g.r},performance.now());
  }
  let T=0, view=0, stretch=1, cx, cy, unit, note="", noteEnd=0, keep=0;
  // 停格只停人物和裂磚的畫法。腳步預測、送出和倒數不看這幾個值。
  let now=0, held=0, since=-REST, bigAt=-REST, art=0, leapt=-10, quake=0, quakeAt=0, quakeFor=1;
  const paint=document.createElement("canvas"), px=paint.getContext("2d");
  paint.width=paint.height=240;
  // 正在停就不往後疊，剛停過也不再停，連續被撞才不會一直卡。
  const pause=(ms,big)=>{
    if(!fx.calm) {
      if(now<held) held=Math.max(held,since+ms);
      else if(now-(big?bigAt:since)>=REST) { since=now; held=now+ms; }
      if(big && held===since+ms) bigAt=since;
    }
    e.freeze=Math.max(0,held-now);
  };
  const shake=(power,ms)=>{
    if(fx.calm || power<fx.sh) return;
    fx.sh=quake=power; quakeAt=now; quakeFor=ms;
  };
  const tell=(text,big)=>{
    if(!big && keep>T) return;
    note=text; noteEnd=T+(big?1.4:1); if(big) keep=noteEnd;
  };
  const pieces=[], drawList=[], tags=[], bg=wood(), napkin=cloth(), rest=sticks(), dish=saucer(), tray=plate();
  const jump=(x,y)=>{
    if(!e.live() || e.see) return;
    net.press("jump",performance.now(),x || y ? [x,y] : undefined);
  };
  const stick=thumb(e,jump,()=>brake(net.P,net.send));
  const key = v => {
    if(e.see || !["KeyW","KeyA","KeyS","KeyD","Space"].includes(v.code)) return;
    v.preventDefault(); keys[v.code]=v.type==="keydown";
    if(keys[v.code] && !v.repeat && v.code==="Space") jump();
  };
  const clear=()=>{ stick.clear(); for(const k in keys) keys[k]=false; };
  addEventListener("keydown",key); addEventListener("keyup",key); addEventListener("blur",clear);
  function stage(x,W,H) {
    const s=Math.max(W/960,H/960);
    put(x,bg,W/2,H/2,s*1.03);
    put(x,napkin,W*.06,H*.87,s*1.29,-.35);
    put(x,napkin,W*.94,H*.06,s*1.13,-.31);
    put(x,rest,W*.93,H*.46,s*1.22,.22);
    put(x,dish,W*.045,H*.36,s*.87);
    x.save(); x.translate(cx,0); x.scale(stretch,1);
    put(x,tray,0,cy+view*.045,view/800); x.restore();
  }
  function layer(x) {
    const {tiles}=net.g, age=net.age;
    x.save(); x.translate(cx,cy); x.scale(unit*stretch,unit);
    for(let j=0;j<tiles.length;j++){
      const t=tiles[j], d=t.at-age; if(d<-.08) continue;
      const X=cx+unit*stretch*t.c.x, Y=cy+unit*PITCH*t.c.y;
      if(X < -80 || X>e.W+80 || Y < -100 || Y>e.H+80) continue;
      const warn=d<=(t.at===t.end ? .9 : F.HOLD + .001), drop=clamp(-d*12.5,0,1);
      const wiggle=warn && !fx.calm ? Math.sin(art*57+j)*(.55+Math.max(0,.4-d)*4) : 0;
      const highlight=warn ? d<.21 && (fx.calm || Math.sin(art*18)>0)?2:1 : 0;
      const piece=cake(pieces,0,highlight,false);
      put(x,piece,t.c.x+wiggle,t.c.y*PITCH+drop*42,1-drop*.53,wiggle*.025,1-drop);
    }
    x.restore();
  }
  function player(x,p) {
    // 自己的護身圈照腳步那一刻倒數，圈轉完才會踩空。
    const mine=p.id===me, at=mine && net.latest.ph==="play" && !p.drop ? net.current(performance.now()) : net.clock, shield=p.row[20] && !(mine && p.row[21]<=at);
    if(now<held) p.still ??= {x:p.x,y:p.y,height:p.height,a:p.a,ph:p.ph,m:p.m,clock:net.clock};
    // 停完用一小段追上真正的位置，不用跳的。
    const s=p.still, k=s?clamp((now-held)/THAW,0,1):1;
    const seen=lerp(s?s.clock:0,net.clock,k), pose=k===0?s:p;
    if(k===1) p.still=null;
    const fall=p.drop?clamp(1-(p.drop-seen)/(F.DROP-F.FREEZE),0,1):0;
    const X=cx+lerp(s?s.x:0,p.x,k)*unit*stretch,Y=Math.min(e.H-17,cy+lerp(s?s.y:0,p.y,k)*PITCH*unit);
    const r=F.R*unit,color=mine?GOLD:e.g.A?(p.tm?RED:BLUE):RED;
    const height=Math.min(90,(e.H+32)*.19)*(1-fall*(mine?.4:.9)); // 自己掉下去也要一直看得到
    const h=Math.min(23,lerp(s?s.height:0,p.height,k)*unit*F.D), hurt=clamp(1-(seen-p.hit)*4,0,1);
    // 彈開只推人物的圖，腳圈留在判定的位置。
    const push=p.kick && !fx.calm ? 9*Math.sin(Math.PI*clamp((now-p.kick.at)/KICK,0,1)) : 0;
    x.save();
    if(p.drop) {
      const tile=net.g.tiles[p.row[22]];
      if(tile) {
        x.save(); x.translate(cx+tile.c.x*unit*stretch,cy+tile.c.y*unit*PITCH);
        x.scale(unit*stretch,unit); hex(x,0,1); fill(x,"#ce31164d",5,mine?GOLD:PAPER); x.restore();
      }
      x.globalAlpha=1-fall**2*(mine?.4:1);
    } else if(p.ghost) x.globalAlpha=.43;
    else if(shield){
      const left=Math.max(0,(p.row[21]||0)-at);
      x.globalAlpha=!fx.calm && left<.6 && Math.floor(left*10)%2 ? .9 : .5;
    }
    oval(x,X,Y+3,r*1.16,r*.72,"#37130675");
    oval(x,X,Y,r*stretch,r*PITCH,color+"60",mine?6:3);
    ell(x,X,Y,r*stretch,r*PITCH); line(x,mine?3.5:2,color);
    if(mine && p.m && !p.drop) {
      x.save(); x.translate(X,Y); x.scale(1,PITCH); x.rotate(p.a);
      path(x,[r+4,-5,r+13,0,r+4,5]); x.closePath(); fill(x,GOLD,1.7); x.restore();
    }
    if(shield){
      const left=clamp(p.row[21]-at,0,1);
      if(left>0){
        x.save(); x.globalAlpha=1; x.beginPath();
        x.ellipse(X,Y,r*stretch+3,r*PITCH+3,0,-Math.PI/2,TAU*left-Math.PI/2);
        line(x,3,PAPER); x.restore();
      }
    }
    x.save(); x.translate(X+(push?push*p.kick.x:0),Y+(push?push*p.kick.y:0)-h+fall*fall*Math.min(23,e.H-Y-2)-(fx.calm?0:Math.abs(Math.sin(pose.ph))*(pose.m?1.8:.5)));
    if(!fx.calm) x.rotate(.15*Math.sin(hurt*Math.PI));
    const A=e.who?.(p.id,"kid"), face=A?null:e.face?.(p.id);
    const body=(c,size)=>{
      if(A) A.draw(c,0,0,size,{a:pose.a,ph:fx.calm?0:pose.ph,m:pose.m&&!p.air&&!p.drop&&!fx.calm});
      else if(face) c.drawImage(face,-size*.39,-size*.78,size*.78,size*.78);
    };
    body(x,height);
    if(now-p.white<WHITE) {
      px.setTransform(1,0,0,1,0,0); px.globalCompositeOperation="source-over"; px.clearRect(0,0,240,240);
      px.translate(120,200); body(px,240);
      px.globalCompositeOperation="source-atop"; px.fillStyle="#fff"; px.fillRect(-120,-200,240,240);
      x.globalAlpha*=.85; x.drawImage(paint,-height/2,-height*200/240,height,height);
    }
    x.restore();
    if(mine) {
      x.beginPath(); x.ellipse(X,Y,r*stretch,r*PITCH,0,.05,Math.PI-.05);
      line(x,6); line(x,3.5,GOLD);
      if(!p.drop) oval(x,X,Y,3,2.5,GOLD,1.5);
    }
    p.X=X; p.Y=Y; p.tagY=Y-h-height*.78-8;
    x.restore();
  }
  function effect([k,id,at,i,to,,,,,by]) {
    const p=net.players[id], mine=id===me;
    if(k==="win"){if(id>=0)sfx("cheer");return;}
    if(!p) return;
    const X=cx+p.x*unit*stretch,Y=cy+p.y*unit*PITCH;
    if(k==="hit"){
      const other=net.players[to];
      if(mine || to===me){
        const name=e.c.raw(mine?to:id);
        tell(by==null?"和"+name+"互撞":by===me?name+" 被你撞開":"你被"+name+"撞開");
      }
      for(const [a,b] of [[p,other],[other,p]]) if(by!==a.id){
        // 被撞的人閃白、往外彈，順便記住是誰撞的。
        const u=(a.x-b.x)*stretch, v=(a.y-b.y)*PITCH, d=Math.hypot(u,v);
        a.white=now; a.kick={at:now,x:d?u/d:a===p?-1:1,y:d?v/d:0}; a.foe={id:b.id,at:net.clock};
      }
      const xx=cx+(p.x+other.x)*unit*stretch/2, yy=cy+(p.y+other.y)*unit*PITCH/2;
      fx.burst(xx,yy,10,{c:[GOLD,PAPER,RED],v:165,l:.24,k:"tri"}); fx.ring(xx,yy,26,GOLD,.19,4);
      if(mine || to===me){ const hurt=by!==me; impact(e,hurt); pause(hurt?48:44); shake(hurt?6:4,220); }
      else sfx("hit");
    }
    if(k==="land"){
      p.still=p.foe=null;
      if(F.tile(net.g,p.z,p.x,p.y)?.at>net.age){fx.burst(X,Y,4,{k:"smoke",c:PAPER,v:94,l:.38,s:10}); if(mine){sfx("land");buzz(9);}}
    }
    if(k==="fall"){
      // 被撞後一秒二內掉下去，算撞人的那個。
      const foe=p.foe && net.clock-p.foe.at<1.2 ? p.foe.id : null, own=mine || foe===me;
      p.foe=null; p.white=now;
      fx.burst(X,Y,24,{c:[PAPER,"#cf7328",GOLD],v:170,g:180,k:"bit",l:.4});
      if(own || e.see && foe) tell(mine?foe?e.c.raw(foe)+" 把你撞下去":"你踩空了":(foe===me?"你":e.c.raw(foe)+" ")+"把 "+e.c.raw(id)+" 撞下去",true);
      if(own){ e.feel?.impact(mine); pause(mine?130:110,true); shake(mine?13:11,360); buzz(60); sfx("ko"); }
      if(mine)sfx("whoosh");
    }
    if(mine && k==="crack")sfx("step");
  }
  function hud(x,W,H,self,off) {
    const m=net.frame;
    const names=drawList.map(p=>({id:p.id,tm:p.tm,x:p.X+off[0],y:p.Y+off[1],up:p.Y-p.tagY-6,
      r:F.R*unit*stretch,score:-(p.row[19]||0)}));
    if(self && !e.see && m.ph!=="end"){
      const at=net.current(performance.now()), wait=Math.max(0,self.row[14]-net.clock,net.my[16]-at,net.my[17]-at,net.second-at);
      walkKeys(x,W,H,stick,"跳",wait,tags,!!self.drop);
    }
    const falls=self?.row?.[19];
    const title=noteEnd>T ? note : e.g.A ? "" : falls==null ? "" : "踩空 "+falls+" 次";
    labels(x,W,H,names,m.ph==="end" ? 0 : F.LIMIT-net.age+net.lead,title,tags,false,[],m.sc);
  }
  return {
    off:[e.sess.on("back",()=>{net.rejoin=true;clear();}),e.sess.on("w",m=>{if(m.k==="floor" && m.r===e.g.r)net.push(m,performance.now());})],
    end(){removeEventListener("keydown",key);removeEventListener("keyup",key);removeEventListener("blur",clear);},
    step(x,dt,W,H){
      const rt=e.raw||dt;
      now=performance.now();
      T+=dt; if(now>=held) art+=dt;
      if(quake) { fx.sh=quake*Math.max(0,1-(now-quakeAt)/quakeFor)**2; if(!fx.sh) quake=0; }
      const [mx,my]=stick.step();
      let dx=mx||+!!keys.KeyD-+!!keys.KeyA,dy=my||+!!keys.KeyS-+!!keys.KeyW;
      const len=Math.hypot(dx,dy);
      if(len){dx/=len;dy/=len;}else dx=dy=0;
      const ev=net.step(now,rt,dx,dy);
      const off=fx.off(); x.save(); x.translate(off[0],off[1]);
      if(!net.g){word(x,"踩空",W/2,H/2,31,GOLD);x.restore();return;}
      const self=net.players[me];
      drawList.length=tags.length=0;
      for(const p of net.list) if(!p.away) drawList.push(p);
      const span=(net.g.radius+.65)*2*F.D;
      cx=W/2; cy=H/2+43;
      unit=Math.min((H-147)/(span*PITCH),(W-130)/span);
      stretch=clamp((W-134)/(unit*span),1,2.05);
      view=unit*span/.86;
      stage(x,W,H);
      layer(x);
      for(const v of ev)effect(v);
      // 自己起跳不等伺服器，離地那一格就有聲音和腳下的灰。
      if(self && net.jumpAt!==leapt){
        leapt=net.jumpAt;
        if(leapt>=0){
          sfx("jump");buzz(9);
          fx.burst(cx+self.x*unit*stretch,cy+self.y*unit*PITCH,3,{k:"smoke",c:PAPER,v:70,l:.26,s:8});
        }
      }
      drawList.sort((a,b)=>(a.id===me)-(b.id===me) || a.y-b.y);
      for(const p of drawList) player(x,p);
      fx.draw(x);x.restore();hud(x,W,H,self,off);
    }
  };
}
