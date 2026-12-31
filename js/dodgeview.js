// 躲避球。手機和模擬網路共用這段播放、預測與出手，畫筆只看已經播到的狀態。
import { headName, dimName, TEAM_TEXT, nameWidth, TAU, clamp, lerp, rng, sprite, put, rr, ell, lg, txt, label, BODY } from "./fx.js";
import { Playout, between, Walker, Crowd, Shots } from "./sync.js";
import { sfx, buzz, pauseBand } from "./audio.js";
import { teamName } from "../shared/engine.js";
import * as D from "../shared/dodge.js";

// 丟包後分格補差，避免對帳速度超過玩家推桿。
class DodgeWalker extends Walker {
  ack(q,now) {
    const ms=super.ack(q,now), x=this.x, y=this.y;
    // 回補位移在牆外時，先約束本體再攤平差額。
    D.move(this.b,0);
    this.ex=x-this.b.x; this.ey=y-this.b.y;
    return ms;
  }

}

export class DodgeSync {
  constructor(me, team, map, send) {
    this.me = me; this.team = team; this.map = map; this.send = m => send({ ...m, rd: this.latest.rd, r: this.latest.r });
    this.play = new Playout(); this.tag = 0; this.buf = []; this.ids = []; this.players = {};
    this.pos = id => { const p = this.players[id]; return p && !p.away && (p.hp || this.shots.dying(id)) ? p.xy : null; };
    this.foe = (o,id,s) => !s && this.players[o]?.tm !== this.players[id]?.tm;
    // 久未收到出手回包，縮短預跑距離，別讓球穿過人再飛回來。
    this.fly = (s,dt) => s.contact ? false : D.fly(s,s.mine && !s.i && s.age>.08 ? dt*.24 : dt);
  }
  target(b,angle) {
    if (angle==null) return D.nearest(this.list,b);
    const c=Math.cos(angle), s=Math.sin(angle);
    let best, distance=Infinity;
    for (const p of this.list) {
      if (p.tm===b.tm || !p.hp || p.away || !p.latest[4] || p.latest[21]) continue;
      const dx=p.x-b.x,dy=p.y-b.y,along=dx*c+dy*s;
      if (along<0 || along>979 || Math.abs(dx*s-dy*c)>D.R+D.RAD || along>=distance) continue;
      distance=along; best=p;
    }
    return best;
  }
  groundTarget(b) {
    let best,dist=Infinity;
    for (const row of this.latest.floor) {
      if (row[4]>0 || row[5]) continue;
      const d=D.touch(b,row[2],row[3]);
      if (d<dist) { dist=d; best=row; }
    }
    return best;
  }
  push(m, now) {
    if (this.latest && m.at <= this.latest.at) return;
    this.stepped ??= now;
    const fresh = !this.latest || this.latest.rd !== m.rd || m.b.length!==this.ids.length || m.b.some((q,i)=>q[0]!==this.ids[i] || q[10]!==this.players[q[0]].tm) || this.rejoin || m.at - this.latest.at > 500 || now - this.play.last > 1500;
    if (fresh) {
      this.lock=null; this.rejoin = false; this.buf.length = 0; this.crowd = new Crowd(); this.shots = new Shots(this.me, this.fly, D.R);
      this.ids = m.b.map(q => q[0]); this.players = {}; this.pending = 0; this.P = null; this.aiming = false;
      for (const q of m.b) {
        const [id, x, y, a, hp] = q;
        this.players[id] = { id, x, y, a, xy: [x, y], hp, score: q[8], tm: q[10], f: q[9], vx: 0, vy: 0, ph: 0, hit: 0, row: q };
        if (id === this.me) {
          this.P = new DodgeWalker(q, D.move); this.P.precise=true; this.P.speed=D.SPEED;
          Object.assign(this.P.b, { team: this.team, map: this.map, tm: q[10], home: q[22], hp });
        }
      }
    }
    if (fresh) this.list=this.ids.map(id=>this.players[id]);
    this.latest = m; this.play.push(m.at, now); this.buf.push(m); if (this.buf.length > 40) this.buf.shift();
    this.my = m.b.find(b => b[0] === this.me);
    // 剛進場或恢復連線時，可能漏了出手訊息。從快照接手還在飛的球。
    for (const q of m.b) this.players[q[0]].latest = q;
    if (!fresh) for (const v of m.e) {
      if (v[0] === "s") {
        const [, i, o, k, x, y, a, tag, , side] = v;
        D.volley(k, x, y, a).forEach((s, n) => {
          const mine = o === this.me && this.shots.find(q => q.mine && q.tag === tag && q.n === n);
          if (mine) { this.shots.link(i + n, tag, n); mine.range = s.range; mine.vx = s.vx; mine.vy = s.vy; }
          else this.shots.add(Object.assign(s, { i: i + n, o, side }), m.at);
        });
      } else if (v[0] === "x") {
        const s=this.shots.find(s=>s.i===v[1]);
        if (s && (s.contact || !this.players[s.o].latest[4])) this.shots.L=this.shots.L.filter(o=>o!==s);
        else this.shots.end(v[1],v[2],v[3]);
      }
      else if (v[0] === "hit") {
        // 漏掉出手包時從實際接觸點補畫。
        if (!this.shots.find(s=>s.i===v[5]) && Number.isFinite(v[8]))
          this.shots.add({i:v[5],o:v[4],x:v[8],y:v[9],vx:0,vy:0,rad:D.RAD},m.at);
        this.shots.hit(v[1], v[1] === v[2] ? 1 : 0, v[5], m.at, v);
      }
    }
    if (m.ph !== "play") this.shots.L = this.shots.L.filter(s => s.go?.some(h => !h.land));
    else for (const [i, o, k, x, y, vx, vy, d, range] of m.air) {
      const shot=this.shots.L.find(s=>s.i===i);
      if (shot) shot.travel=d;
      else this.shots.add({ i, o, k, x, y, vx, vy, d, range, rad: D.RAD, travel:d }, m.at);
    }
    for (const [i,, ,x,y,vx,vy] of m.air) if (!vx && !vy) {
      const s=this.shots.L.find(s=>s.i===i);
      if (s) { s.contact=true; s.x=x; s.y=y; }
    }
    if (this.P) {
      const q = this.my, b = this.P.b;
      if (q[24] || !q[4]) {
        this.P.warp(q[1],q[2]);
        if (b.hp) this.P.at=-Infinity;
      }
      b.away=q[6];
      if (!q[5] || !q[4] && b.hp) this.aiming = false;
      if (this.pending && (q[15] === this.pending || now - this.sent > 1500)) {
        this.shots.L = this.shots.L.filter(s => s.i || s.tag !== this.pending); this.pending = 0;
      }
      if (!m.count && !m.pre && !q[24] && !this.wait(this.me)) {
        this.play.echo(this.P.ack(q, now));
      }
    }
  }
  wait(id) {
    return this.shots.dying(id) || this.shots.hits.some(h => !h.land && (h.id === id || h.data[2] === id || h.data[3] === id));
  }
  get ball() { return this.pending || this.my?.[28] || !this.my || this.wait(this.me) ? 0 : this.my[5]; }
  get ready() { return this.P && !this.latest.count && !this.latest.pre && this.my[4] && !this.my[6] && !this.my[13] && this.latest.ph === "play" && !this.wait(this.me); }
  press(now) {
    if (!this.ready) return "late";
    if (!this.ball || !this.target(this.players[this.me])) return "early";
    this.aiming=true; this.mark={p:this.lock,at:now}; this.players[this.me].swing=now;
  }
  aim() {
    const b=this.players[this.me], p=this.target(b);
    return p ? D.aim(b,p) : null;
  }
  release(a, now, cancel = false) {
    if (!this.aiming) return;
    const auto=a==null;
    if (auto) {
      const p=this.lock;
      a=p && p.hp && p.latest[4] && !p.latest[21] ? D.aim(this.players[this.me],p) : this.aim();
    }
    this.aiming = false;
    if (!this.ready || !this.ball || cancel || a==null || !this.target(this.players[this.me])) return;
    const b = this.players[this.me], tag = ++this.tag;
    if (this.send({ k: "f", a, u:auto, s: tag, l: Math.round(this.lag || 0) }) === false) return;
    if (!this.my[27]) D.volley(this.ball,b.x,b.y,a).forEach((s,n)=>this.shots.mine(s,tag,n));
    this.pending=tag; b.kick=now+135;
    b.a=a;
    this.sent = now; return true;
  }
  step(now, dt, mx, my) {
    if (!this.latest) return;
    // 背景仍可能一直收包，回來直接接最新畫面。
    if (now - this.stepped > 1500) { const m = this.latest; this.latest = null; this.push(m, now); dt = 0; }
    this.stepped = now;
    const tm = this.play.time(now, dt), ahead = this.play.ahead(now), { a, b, k } = between(this.buf, tm);
    this.lag = ahead - tm; this.frame = k < 1 ? a : b; this.next = b; this.blend = Math.min(1, k);
    if (this.P && (this.latest.count || this.latest.pre)) {
      const msg=this.P.step(mx,my,now,0);
      this.P.h.length=0; this.P.sent.clear();
      if (msg) this.send(msg);
    } else if (this.P && !this.my[4] && this.latest.ph==="play") {
      const msg=this.P.step(mx,my,now,0);
      if (msg) this.send(msg);
    } else if (this.ready) {
      if (this.my[11]!==this.P.n && now-this.P.at>100) this.P.at=-Infinity;
      const msg = this.P.step(mx, my, now, dt, D.move); if (msg) this.send(msg);
    }
    // 自己的球先飛，移動中的對手補上播放時間差，最多預測一小步。
    let lead=0, outgoing;
    const self=this.players[this.me], moving=(mx || my) && this.ready;
    for (const s of this.shots.L) if (self && s.travel!=null && !s.go && !s.contact && !s.end) {
      if (s.mine) {
        outgoing=s;
        lead=clamp((this.latest.at-tm)/1000+dt+(s.d-s.travel)/D.THROW,0,.2);
      } else if (moving && this.foe(s.o,this.me)) {
        // 來球追上自己推桿已走到的時間，分格補差。
        const dx=self.x-s.x, dy=self.y-s.y;
        if (dx*s.vx+dy*s.vy<0 || Math.abs(dx*s.vy-dy*s.vx)>150*D.THROW) continue;
        const {vx,vy}=this.P.b, vv=vx*vx+vy*vy;
        if (vv<900) continue;
        const aheadBy=((this.P.x-this.my[1])*vx+(this.P.y-this.my[2])*vy)/vv;
        const diff=(s.travel-s.d)/D.THROW+clamp(aheadBy,0,.42)-dt;
        s.lag=0;
        if (diff>0) D.fly(s,Math.min(dt*4,1/15,diff));
      }
    }
    const smooth = 1 - Math.exp(-dt * 13), rate = 1 / Math.max(dt,.001);
    for (let i = 0; i < b.b.length; i++) {
      const id = this.ids[i], p = this.players[id], mine = id === this.me, q = mine ? this.my : this.frame.b[i];
      const held = this.wait(id);
      if (!held) { p.row = p.latest; p.away = q[6]; }
      // 還有命中待播時，先留在接觸位置。
      const target = mine ? [this.P.x, this.P.y] : this.crowd.at(id, a.b[i], b.b[i], k, dt);
      if (!mine && !held && p.hp && (lead || p.lead) && self.tm!==p.tm) {
        const m=this.crowd.m[id];
        const near=lead && !p.latest[21] && (outgoing.x-p.x)**2+(outgoing.y-p.y)**2<250**2;
        const old=p.lead || 0;
        p.lead=clamp(near ? lead : 0,old-dt*.8,old+dt);
        const t=p.lead*Math.min(1,D.SPEED/(Math.hypot(m.vx,m.vy)||1));
        target[0]=clamp(target[0]+m.vx*t,D.LANE+D.R,D.W-D.LANE-D.R);
        target[1]=clamp(target[1]+m.vy*t,118,D.H-82);
      }
      const dx = target[0] - p.x, dy = target[1] - p.y, d = Math.sqrt(dx*dx + dy*dy);
      const f = held && (p.hp !== q[4]) ? 0 : Math.min(1, 840 * dt / (d || 1));
      p.x += dx * f; p.y += dy * f;
      p.vx = lerp(p.vx, dx * f * rate, mine ? 1 : smooth);
      p.vy = lerp(p.vy, dy * f * rate, mine ? 1 : smooth);
      p.ph += d * f * TAU / 94;
      p.hit = Math.max(0, p.hit - dt);
      if (!mine) p.a = q[3];
    }
    D.separate(this.list);
    for (const p of this.list) { p.xy[0]=p.x; p.xy[1]=p.y; }
    const ev = this.shots.step(dt, tm, ahead, this.ids, this.pos, this.foe);
    for (const [k,s,h] of ev) if (k==="land") {
      if (h.data[1]!==h.data[2]) continue;
      const p=this.players[h.id];
      this.players[h.data[4]].score++;
      p.hp=0; p.hit=.26;
      if (globalThis.HL) HL.push(s ? Math.hypot(s.x-p.x,s.y-p.y)-D.R-D.RAD : 999);
    }
    for (const q of this.latest.b) {
      const id = q[0], p = this.players[id];
      if (!this.wait(id)) p.hp = q[4];
      if (!this.shots.hits.some(h => !h.land && (h.id === id || h.data[4] === id))) p.score=q[8];
    }
    if (this.P) {
      const self=this.players[this.me];
      this.P.b.hp=self.hp;
      // 按住的這一下認定圈到的人，不中途換人。
      const m=this.aiming && now-this.mark?.at<450 ? this.mark.p : null;
      this.lock=this.ball ? m?.hp && !m.away && m.latest[4] && !m.latest[21] ? m : this.target(self) : null;
    }
    if (this.team) {
      this.sc ||= this.latest.sc.slice(); this.sc.fill(0);
      for (const p of this.list) this.sc[p.tm]+=p.score;
    }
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
      const c = "#813716";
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
          x.beginPath(); x.moveTo(u, 306); x.lineTo(u + 18, 306); x.lineTo(u + 10, 319); x.lineTo(u - 8, 319); paint(light);
        }
        if (sea) for (let k = 0; k < 8; k++) for (const r of [8, 15]) { x.beginPath(); x.arc(151 + 29 * k, 320, r, Math.PI, TAU); paint(null, 3, "#ffffed77"); }
        if (map === 1) for (let k = 0; k < 7; k++) {
          const u = 145 + 31 * k; x.beginPath(); x.moveTo(u, 320); x.lineTo(u, 305); x.lineTo(u + 20, 305); x.lineTo(u + 20, 314); x.lineTo(u + 10, 314); paint(null, 4, "#ffdf8a9a");
        }
        x.restore();
      }
      x.beginPath(); x.arc(440, 0, 135, TAU * .25, TAU * .75); paint(null, 5, light + "bd");
      x.setLineDash([11, 16]); line(266, -319, 266, 319, 4, light + "80"); x.setLineDash([]);
      x.restore();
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

function riceS() {
  return sprite("dodge:rice", 48, 48, x => {
    x.lineJoin = x.lineCap = "round";
    const paint = (c, l = 0, s = INK) => { x.fillStyle = c; x.fill(); if (l) { x.strokeStyle = s; x.lineWidth = l; x.stroke(); } };
    const oval = (a, b, u, v, c, l, t) => { ell(x, a, b, u, v, t); paint(c, l); };
      x.beginPath(); x.moveTo(-16,3); x.quadraticCurveTo(-8,-17,0,-17); x.quadraticCurveTo(8,-17,16,3); x.quadraticCurveTo(20,15,7,15); x.lineTo(-7,15); x.quadraticCurveTo(-20,15,-16,3); paint(lg(x,-3,-8,0,15,"#fff","#fff7d6","#d09e65"), 3);
      rr(x,-7,1,14,15,2); paint("#174437", 2); oval(-3,7,1.4,4,"#599057");
      for (const [a,b,t] of [[-6,-6,.7],[1,-10,-.5],[6,-4,.2],[-11,2,-.3]]) oval(a,b,1,2,"#713410",0,t);
  }, 3);
}

function line(x, w, c = INK) { x.lineCap = x.lineJoin = "round"; x.strokeStyle = c; x.lineWidth = w; x.stroke(); }
function fill(x, c, w, edge) { if (c) { x.fillStyle = c; x.fill(); } if (w) line(x, w, edge); }
function oval(x, X, Y, a, b, ...args) { ell(x, X, Y, a, b); fill(x, ...args); }
function box(x, X, Y, w, h, r, ...args) { rr(x, X, Y, w, h, r); fill(x, ...args); }
// 同一套隊服從倒數畫到終場，低階手機也不等模型。
function cook(c) {
  return sprite("dodge:cook"+c,80,98,x=>{
    oval(x,0,5,31,26,c,2,PAPER);
    box(x,-11,1,22,22,5,PAPER);
    oval(x,0,10,6,6,c);
    for (const d of [-1,1]) oval(x,d*26,8,8,9,"#ffc58a",2,c);
    oval(x,0,-13,25,22,"#542213");
    oval(x,3,-11,22,18,"#ffcf96");
    for (const d of [-1,1]) oval(x,6+d*9,-12,3,5,INK);
    x.beginPath(); x.arc(6,-7,7,.25,2.9); line(x,2.8,"#812819");
    for (const d of [-1,1,0]) oval(x,d*15,-34+Math.abs(d)*4,12,11,PAPER,1.5,"#ac643c");
    box(x,-24,-31,48,11,4,c);
    oval(x,6,-26,3,3,GOLD);
  });
}
// 被打中的白影。外形和人一樣，不分顏色。
function flashS(c) {
  return sprite("dodge:flash",80,98,x=>{
    x.drawImage(cook(c),-40,-49,80,98);
    x.globalCompositeOperation="source-in"; x.fillStyle="#fff"; x.fillRect(-40,-49,80,98);
  });
}
// 回饋三級。小：出手、撿球、擦到。中：場上別人打中人。大：我打倒人或被打倒。
// 這款一中就倒，所以自己的命中都算大。stop、shake 是毫秒，shake 從命中當下算起。
export const LEVEL={
  small:{stop:0,shake:0,bits:4,buzz:10},
  mid:{stop:0,shake:0,bits:8,buzz:0},
  big:{stop:110,shake:380,bits:24,buzz:60}
};
const FLASH=66, REST=350, BACK=140, GRAZE=80;
function layout(W,H) {
  const portrait=W<H, z=W/(portrait ? D.H : D.W), size=clamp(Math.min(W/810,H/390),.8,1.3);
  return {W,H,portrait,z,squash:(H-36)/(portrait ? D.W : D.H)/z,cx:W/2,cy:H/2+18,
    bx:W-66*size,by:H-70*size,size};
}
function matchView(e) {
  const { me, fx, see } = e, team = !!e.g.A || e.g.nt===3, map = e.g.map, net = new DodgeSync(me, team, map, m => e.sess.live(m));
  const keys = {}, order = [], pending = [], stick = 30, tn = i => teamName(e.c.S, i), who = i => e.c.raw(i);
  const palette=["#d62718","#0c739e","#18724b","#b7420e","#283ea7","#8e1d3b","#008784","#503720","#30552b","#a41f0f","#24577b","#725018"];
  let holdUntil=0, nextStop=0, quake, second=11, stickX=0, stickY=0, finishAt, skipped=false, impact;
  const news=[], points=[], still=[];
  const uniforms=[BLUE,RED,"#087652"];
  const color=p=>team ? uniforms[p.tm] : palette[p.tm%palette.length];
  let v = layout(e.W, e.H), joy, aim, mx = 0, my = 0;
  const X = p => v.portrait ? p.y - D.H / 2 : p.x - D.W / 2, Y = p => (v.portrait ? D.W / 2 - p.x : p.y - D.H / 2) * v.squash;
  const angle = (dx, dy) => v.portrait ? Math.atan2(dx, -dy / v.squash) : Math.atan2(dy / v.squash, dx);
  const dir = a => { const t = a - (v.portrait ? TAU / 4 : 0); return Math.atan2(Math.sin(t) * v.squash, Math.cos(t)); };
  const point = ev => { const r = e.el.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  const manual = () => {
    if (!aim) return null;
    const dx = aim.x - aim.x0, dy = aim.y - aim.y0;
    return Math.hypot(dx, dy) > 24.001 ? angle(dx, dy) : null;
  };
  function direction() {
    let dx = (joy ? (joy.x - joy.x0) / stick : 0) + (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    let dy = (joy ? (joy.y - joy.y0) / stick : 0) + (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    const d = Math.max(.5, Math.hypot(dx, dy)); dx /= d; dy /= d;
    stickX=dx; stickY=dy;
    const len=Math.hypot(dx,dy);
    dy/=v.squash;
    const scale=len/(Math.hypot(dx,dy)||1);
    mx=(v.portrait ? -dy : dx)*scale; my=(v.portrait ? dx : dy)*scale;
  }
  e.on("pointerdown", ev => {
    ev.preventDefault();
    if (finishAt!=null) { skipped=true; return; }
    if (!e.live() && e.g.ph!=="count") return;
    try { e.el.setPointerCapture(ev.pointerId); } catch {}
    const [x, y] = point(ev), o = { id: ev.pointerId, x, y, x0: x, y0: y };
    if (x<v.cx) joy ??= o;
    else if (!aim && e.g.ph==="count") { aim=o; aim.opening=true; }
    else if (net.P && net.ball && !aim) {
      const now=performance.now();
      if (net.press(now)) { picked={text:"對手保護中",until:now+650}; buzz(10); }
      else { aim=o; aim.at=now; }
    }
  });
  e.on("pointermove", ev => {
    const [x, y] = point(ev);
    const o = joy?.id === ev.pointerId ? joy : aim?.id === ev.pointerId ? aim : null;
    if (o) { o.x = x; o.y = y; }
    if (o && o === aim && manual() !== null) o.dragged = true;
    if (o && o === joy) {
      const dx = x - o.x0, dy = y - o.y0, d = Math.hypot(dx, dy);
      if (d > stick) { o.x0 = x - dx * stick / d; o.y0 = y - dy * stick / d; }
    }
  });
  const up = ev => {
    if (ev.pointerId === joy?.id) joy = null;
    if (aim && ev.pointerId === aim.id) {
      if (ev.type === "pointerup") { [aim.x, aim.y] = point(ev); }
      const a = manual(), cancel = aim.dragged && a === null;
      if (net.release(a, performance.now(), cancel || ev.type !== "pointerup")) {
        const p=net.players[me], t=dir(p.a);
        sfx("throw"); buzz(LEVEL.small.buzz);
        fx.burst?.(X(p)+36*Math.cos(t),Y(p)+36*Math.sin(t),LEVEL.small.bits,{a:t,w:1.1,c:[PAPER,GOLD],l:.2,s:5,v:210});
      }
      else if (cancel) picked={text:"收手",until:performance.now()+500};
      aim = null;
    }
  };
  for (const k of ["pointerup", "pointercancel", "lostpointercapture"]) e.on(k, up);
  const key = ev => {
    if (see || ev.repeat) return;
    keys[ev.code] = ev.type === "keydown";
  };
  const blur = () => { for (const k in keys) keys[k] = false; if (aim) net.release(0, performance.now(), true); aim = joy = null; };
  const listeners = { keydown: key, keyup: key, blur };
  if (!see) for (const k in listeners) addEventListener(k, listeners[k]);
  function roster() {
    if (order.length && order[0] === net.players[order[0].id]) return;
    news.length=points.length=0; order.length = pending.length = 0; order.push(...Object.values(net.players)); if (!aim?.opening) aim = null;
  }
  function apply(m) {
    if (m.k !== "dodge") return;
    net.push(m, performance.now()); roster();
    for (const a of m.e) {
      if (a[0] === "s") {
        const p=net.players[a[2]];
        p.pick=null;
        if (a[2]!==me || !a[7]) p.kick=performance.now()+135;
        if (see || a[2]===me && !a[7]) sfx("throw");
      }
      if (a[0] === "x" && net.shots.find(s => s.mine && s.i === a[1])) sfx("land");
      if (a[0]==="pick") {
        const p=net.players[a[1]];
        if (p) {
          p.picked=performance.now();
          const self=net.players[me];
          if (self && p!==self && D.touch(self,a[4],a[5])<145**2)
            picked={text:who(p.id)+"搶到飯糰",until:p.picked+780};
        }
        if (a[1]===me) {
          sfx("eat"); buzz(LEVEL.small.buzz);
          fx.burst?.(X({x:a[4],y:a[5]}),Y({x:a[4],y:a[5]}),LEVEL.small.bits,{c:[PAPER,"#fff"],l:.24,s:5,v:130,up:50,g:300});
        }
      }
    }
  }
  function react(id,other,shot) {
    const p=net.players[other], hot=id===me || other===me, now=performance.now();
    const name=i=>i===me ? "你" : who(i), level=hot ? LEVEL.big : LEVEL.mid, thrower=net.players[id];
    const a=shot && (shot.vx || shot.vy) ? dir(Math.atan2(shot.vy,shot.vx)) : Math.atan2(Y(p)-Y(thrower),X(p)-X(thrower));
    // 停格中又中的，白影等畫面動了才開始算。
    p.hurt=Math.max(now,holdUntil);
    // 剛停過就不再停，連中或亂戰時畫面才不會一直卡。收局慢動作時也不停。
    if (hot && !fx.calm && finishAt==null && now>=nextStop) {
      holdUntil=now+level.stop; nextStop=now+REST; fx.stop=level.stop/1000;
      quake={a,from:holdUntil,until:now+level.shake};
    }
    p.back={x:Math.cos(a)*14,y:Math.sin(a)*14,at:Math.max(now,holdUntil)};
    if (!fx.calm) fx.burst(X(p),Y(p),level.bits,{c:[PAPER,color(p),GOLD],l:hot ? .42 : .3,k:"tri",s:hot ? 9 : 7,v:hot ? 360 : 230,g:390});
    if (!hot && !see) return;
    if (see && news.length>=2) news.shift();
    if (order.length<=4 && other!==me) { p.by=name(id); p.until=now+320; }
    const start=Math.max(now,news[news.length-2]?.until || 0);
    news.push({text:name(id)+" 打中 "+name(other),plus:other!==me,until:start+1000});
    if (other===me) {
      const from=net.players[id];
      impact={a:shot && (shot.vx || shot.vy) ? dir(Math.atan2(-shot.vy,-shot.vx)) : Math.atan2(Y(from)-Y(p),X(from)-X(p)),until:now+1000};
    } else points.push({id,at:now});
    // 減少動態時改用不會動的圈，馬上淡掉。
    if (fx.calm) fx.contact(X(p),Y(p),60);
    else fx.ring(X(p),Y(p),88,PAPER,.32,6);
    if (hot) { buzz(level.buzz); pauseBand(200); }
    sfx("knockout",hot);
  }
  // 擦到：球從身邊飛過沒中，或碰到保護泡泡。只有我的才響。
  function graze(ev) {
    const self=net.players[me];
    if (!self) return;
    for (const [k,s,id] of ev) if (k==="touch" && (s.o===me || id===me) && net.players[id].latest[21]) fx.glance?.(X(s),Y(s),true);
    if (!self.hp || self.away || self.latest[21]) return;
    for (const s of net.shots.L) {
      if (s.passed || s.mine || s.lag===undefined || s.contact || s.go || !net.foe(s.o,me)) continue;
      const dx=s.x-self.x, dy=s.y-self.y;
      if (dx*s.vx+dy*s.vy<=0) continue;
      s.passed=true;
      if (dx*dx+dy*dy<GRAZE*GRAZE) fx.glance?.(X(s),Y(s),true);
    }
  }
  // 停格結束才開始晃，沿受力方向來回，時間到就是零。只移畫布，不改座標。
  function shake(now) {
    if (!quake || finishAt!=null || now<quake.from || now>=quake.until) return [0,0];
    const k=(1-(now-quake.from)/(quake.until-quake.from))**2, u=7*k*Math.cos((now-quake.from)*.09), w=3*k*Math.sin((now-quake.from)*.13);
    return [Math.cos(quake.a)*u-Math.sin(quake.a)*w,Math.sin(quake.a)*u+Math.cos(quake.a)*w];
  }
  // 黃圈前緣露在護盾外，混戰時仍看得到腳。
  function selfRing(x,a,foot) {
    x.beginPath(); x.ellipse(a,foot,39,24*v.squash,0,-.46,Math.PI+.46);
    line(x,10,"#9b4816"); line(x,6,GOLD);
  }
  // 停格比白影久。白影時間到就在原處蓋回原色，其他東西照樣停著。
  function unflash(x) {
    x.save(); x.translate(v.cx,v.cy); x.scale(v.z,v.z);
    for (const q of still) {
      x.save(); x.setTransform(q.m); put(x,cook(q.col),0,q.y); x.restore();
      if (q.mine) selfRing(x,q.a,q.foot);
    }
    fx.draw(x); x.restore(); still.length=0;
  }
  let picked, nextAim=0, lastBoard;
  const labels=[], tags=[], hands=[], bonuses=[];
  function player(x,p,now) {
    const mine=p.id===me, a=X(p), b=Y(p), col=color(p), foot=b+D.FOOT*v.squash;
    const an=dir(p.a), walk=p.vx*p.vx+p.vy*p.vy>900 && !fx.calm;
    const ball=mine ? net.ball || net.my[28] : p.row[5];
    const swing=mine && net.aiming && !fx.calm ? clamp((now-p.swing)/105,0,1) : 0;
    const pull=ball ? 1-swing*.65 : 0;
    const hop=fx.calm ? 0 : Math.max(0,1-(now-(p.picked ?? -500))/300);
    const stride=walk ? Math.sin(p.ph)*8 : 0;
    const white=finishAt==null && now>=p.hurt && now-p.hurt<FLASH;
    const back=finishAt==null && !fx.calm && p.back ? clamp(1-(now-p.back.at)/BACK,0,1)**2 : 0;
    x.save(); x.translate(a,foot); x.scale(1,v.squash);
    oval(x,0,0,32,16,col+"88",4,col);
    x.restore();
    x.save(); x.translate(a,b);
    if (back) { x.translate(p.back.x*back,p.back.y*back); x.scale(1+.14*back,1-.12*back); }
    const shield=p.hp && p.latest[21] && !(mine && net.pending);
    if (shield) {
      oval(x,0,-6,44,52,"#95edfbbf",5,"#14657a");
      oval(x,0,-6,41,49,null,3,"#fff");
      x.globalAlpha=mine ? .85 : .5;
    }
    if (!p.hp) {
      const left=p.row[26] ?? p.hit;
      x.translate(0,12); x.rotate(fx.calm ? 1.2 : 1.35*clamp(Math.min((.26-left)/.07,left/.11),0,1));
    }
    if (Math.cos(an)<0) x.scale(-1,1);
    if (pull && !fx.calm) x.rotate(-.22*pull);
    for (const d of [-1,1]) oval(x,d*(12+stride),27+d*stride*.4,10,7,INK);
    put(x,white ? flashS(col) : cook(col),0,-Math.abs(stride)*.3);
    if (white && now<holdUntil) still.push({m:x.getTransform(),col,y:-Math.abs(stride)*.3,mine,a,foot,at:p.hurt});
    x.restore();
    if (shield) {
      x.save(); x.translate(a-28,b+14);
      x.beginPath(); x.moveTo(0,-15); x.lineTo(13,-10); x.quadraticCurveTo(13,9,0,16);
      x.quadraticCurveTo(-13,9,-13,-10); x.closePath(); fill(x,"#12637c",3,PAPER);
      x.beginPath(); x.moveTo(0,-8); x.lineTo(0,8); line(x,4,PAPER);
      x.restore();
    }
    if (mine) selfRing(x,a,foot);
    if (p.hp && p.kick>now && !fx.calm) {
      const reach=32+32*((p.kick-now)/135)**2;
      x.beginPath(); x.moveTo(a,b); x.lineTo(a+reach*Math.cos(an),b+reach*Math.sin(an));
      line(x,14,col); line(x,8,"#ffcf96");
    }
    if (p.hp && ball) {
      let sign=Math.cos(an)<0 ? -1 : 1;
      const py=b-29*pull-hop*5;
      let px=a+sign*35;
      const blocked=u=>hands.some(q=>(q.px-u)**2+(q.py-py)**2<46**2);
      const crowded=u=>order.some(q=>q!==p && !q.away && (X(q)-u)**2+(Y(q)-10-py)**2<45**2);
      if (blocked(px) || (crowded(px) && !blocked(a-sign*35) && !crowded(a-sign*35))) {
        sign=-sign; px=a+sign*35;
      }
      hands.push({a,b,sign,px,py,hop,col});
      labels.push({x:v.cx+px*v.z,y:v.cy+py*v.z,w:23*v.z,h:23*v.z,fixed:true});
    }
    labels.push({x:v.cx+a*v.z,y:v.cy+b*v.z,w:33*v.z,h:44*v.z,body:true});
  }
  function heldBall(x,{a,b,sign,px,py,hop,col}) {
    x.beginPath(); x.moveTo(a+sign*22,b+6); x.lineTo(px,py);
    line(x,15,col); line(x,9,"#ffcf96");
    oval(x,px,py,21,21,GOLD,3,col);
    put(x,riceS(),px,py,.91+.16*hop);
  }
  function badge(p,now) {
    const mine=p.id===me, a=v.cx+X(p)*v.z,b=v.cy+Y(p)*v.z;
    const name=mine ? "你" : who(p.id);
    const sz=v.W<650 || order.length>7 ? 13 : 15;
    const hit=p.until>now && name+" 被"+p.by+"打中";
    const cap=hit && nameWidth(hit,sz)<=164 ? hit : name;
    const nw=nameWidth(cap,sz), w=(nw+16)/2;
    const spot={x:clamp(a,w+2,v.W-w-2),y:Math.max(50,b-(p.row[5]?59:46)*v.z-10),w,h:9};
    labels.push(spot);
    tags.push({spot,w,cap,mine,sz,p,nw,a,b});
  }
  function drawBadge(x,{spot,w,cap,mine,sz,p,nw}) {
    const alpha=mine ? 1 : dimName(labels.filter(q=>q.pad),spot.x,spot.y,w*.6,9);
    headName(x,cap,spot.x-w+nw/2,spot.y,sz,mine?GOLD:team?TEAM_TEXT[p.tm]:PAPER,alpha);
    headName(x,String(p.score),spot.x+w-4,spot.y,sz,GOLD,alpha);
  }
  function ball(x,s,now) {
    const a=X(s), b=Y(s), mine=s.o===me, col=mine ? GOLD : RED;
    const angle=dir(Math.atan2(s.vy,s.vx));
    const tail=mine ? Math.min(98,22+(s.d || 0)) : 72;
    const ally=team && net.players[me]?.tm===net.players[s.o].tm && !mine;
    x.save();
    if (ally) x.globalAlpha=.46;
    x.save(); x.translate(a,b); x.rotate(angle);
    x.beginPath(); x.moveTo(-9,-16); x.lineTo(-tail,0); x.lineTo(-9,16); fill(x,mine ? GOLD : "#d21b12ef");
    x.beginPath(); x.moveTo(-21,0); x.lineTo(-tail*.76,0); line(x,4,mine ? RED : PAPER);
    x.restore();
    oval(x,a,b,22,22,col,2,PAPER);
    put(x,riceS(),a,b,1.19,fx.calm ? 0 : now*.014);
    x.restore();
    labels.push({x:v.cx+a*v.z,y:v.cy+b*v.z,w:22*v.z,h:22*v.z});
  }
  function field(x,now) {
    const {z,cx,cy,portrait,squash}=v;
    x.save(); x.translate(cx,cy); x.scale(z,z);
    x.save(); x.scale(1,squash); put(x,courtS(map,team,portrait),0,0); x.restore();
    const m=net.latest;
    if (!m) { x.restore(); return; }
    for (const c of m.floor) {
      const p={x:c[2],y:c[3]}, a=X(p), b=Y(p);
      labels.push({x:cx+a*z,y:cy+b*z,w:31*z,h:31*z,body:true});

      oval(x,a,b,D.PICK,D.PICK*squash,"#fff5b510",1.8,"#fff9");
      oval(x,a,b,29,29,"#fffac37a");
      oval(x,a,b,21,21,"#fff8c0",3,"#fff");
      put(x,riceS(),a,b,.88);
    }
    const self=net.players[me], an=manual();
    order.sort((a,b)=>+(a.id===me)-+(b.id===me) || Y(a)-Y(b));
    for (const p of order) if (!p.away) player(x,p,now);
    for (const s of net.shots.L) if (s.mine || s.lag!==undefined) ball(x,s,now);
    for (const [k,s] of pending) if (k==="land" && s) ball(x,s,now);
    if (!net.over && self?.hp && net.ball && an!==null) {
      x.save(); x.translate(X(self),Y(self)); x.rotate(dir(an));
      x.beginPath(); x.moveTo(55,-10); x.lineTo(91,0); x.lineTo(55,10); fill(x,GOLD,3,INK);
      x.restore();
    }
    if (!net.over && net.lock) {
      const p=net.lock;
      x.save(); x.translate(X(p),Y(p));
      for (let i=0;i<4;i++) {
        x.rotate(Math.PI/2);
        x.beginPath(); x.arc(0,0,45,.23,1.34);
        line(x,8,"#912011"); line(x,4,"#fffde2");
      }
      x.restore();
    }
    if (self && impact?.until>now && !net.ball && !m.floor.length) {
      x.save(); x.translate(X(self),Y(self)); x.rotate(impact.a);
      x.beginPath(); x.arc(0,0,56,-.52,.52); line(x,12,PAPER); line(x,8,RED);
      x.beginPath(); x.moveTo(45,0); x.lineTo(78,-14); x.lineTo(78,14); fill(x,RED,3,PAPER);
      x.restore();
    }
    const best=self && net.ready && !net.my[5] && net.groundTarget(self);
    if (best) {
      const dest={x:best[2],y:best[3]}, foot=Y(self)+D.FOOT*squash;
      oval(x,X(dest),Y(dest),28,28,null,5,GOLD);
      x.save(); x.translate(X(self),foot);
      x.rotate(Math.atan2(Y(dest)-foot,X(dest)-X(self)));
      x.beginPath(); x.moveTo(49,-13); x.lineTo(73,0); x.lineTo(49,13); x.lineTo(53,0); x.closePath();
      fill(x,GOLD,3,INK); x.restore();
    }
    fx.draw(x); x.restore();
  }
  function hud(x,now) {
    const {cx,W,H,bx,by,size}=v, m=net.latest, r=46*size, j=W-bx;
    if (m) {
      const sec=Math.ceil(m.l), urgent=sec<=10;
      const scores=team ? net.sc.map((n,i)=>tn(i)+" "+n).join(" 比 ") : "";
      if (e.risk && !m.count && !m.pre && (lastBoard!==m || net.shots.hits.length)) {
        lastBoard=net.shots.hits.length ? null : m;
        e.risk(team ? net.sc : net.list.filter(p=>!e.g.cpu?.[p.id]).map(p=>[p.id,p.score]));
      }
      const title=m.hurry!=null ? "快丟！"+Math.ceil(m.hurry)+" 秒後收局" : (scores || (m.l>43 && !m.count ? "搶飯糰" : ""))+"  "+sec+" 秒";
      const sz=urgent ? 20 : 17,w=Math.min(W*.42,nameWidth(title,sz)+22);
      box(x,0,0,W,36,0,urgent ? "#992517" : "#641e12");
      const left=56;
      label(x,title,left+w/2,19,sz,GOLD,{f:BODY,w:900},Math.min(1,(w-14)/nameWidth(title,sz)));
      while (news.length && news[0].until<now) news.shift();
      if (!news.length && picked?.until>now)
        label(x,picked.text,(W+w+left)/2,19,16,PAPER,{f:BODY,w:900});
      const room=(W-w-left-12)/Math.min(2,news.length || 1);
      news.forEach(({text,plus,until},i)=>{
        if (i>1) return;
        const pop=fx.calm ? 1 : 1+.25*clamp(1-(now-until+1000)/160,0,1);
        const center=left+w+room*(i+.5), width=nameWidth(text,21), k=pop*Math.min(1,(room-10)/(width+(plus?36:0)));
        label(x,text,center-(plus?18*k:0),19,21,PAPER,{f:BODY,w:900},k);
        if (plus) label(x,"+1",center+(width/2+5)*k,19,21,GOLD,{f:BODY,w:900},k);
      });
    }
    if (m?.count) {
      const y=v.cy;
      box(x,cx-27,y-25,54,50,20,"#861e13",2,GOLD);
      label(x,String(m.count),cx,y+1,32,PAPER,{w:900,f:BODY});
      labels.push({x:cx,y,w:28,h:26});
    }
    if (see || net.over) return;
    const held=net.ball && net.ready && (net.lock || net.aiming);
    const jx=clamp(joy?.x0 ?? j,r+8,W-r-8), jy=clamp(joy?.y0 ?? by,r+8,H-r-8);
    const covered=(x0,y0)=>labels.some(q=>Math.abs(q.x-x0)<r+q.w && Math.abs(q.y-y0)<r+q.h);
    x.save();
    const faded=covered(jx,jy);
    if (faded) x.globalAlpha=.25;
    oval(x,jx,jy,r+6,r+6,"#56240e99",2,"#fff3dcaa");
    for (let i=0;i<4;i++) {
      x.save(); x.translate(jx,jy); x.rotate(i*TAU/4);
      x.beginPath(); x.moveTo(-6,-r+9); x.lineTo(0,-r+4); x.lineTo(6,-r+9); line(x,3,PAPER); x.restore();
    }
    const u=jx+stickX*r*.54, t=jy+stickY*r*.54;
    if (!faded) oval(x,u,t+3,r*.5,r*.5,"#8e4116");
    oval(x,u,t,r*.5,r*.5,lg(x,u,t-24,u,t+24,PAPER,"#f5b540"),2,PAPER);
    x.restore(); x.save();
    const dim=covered(bx,by);
    x.globalAlpha=held ? dim ? .72 : 1 : .30;
    if (!dim) oval(x,bx,by+4,r,r,"#782718");
    oval(x,bx,by,r,r,held ? RED : "#452017",3,PAPER);
    oval(x,bx,by,r-6,r-6,null,1,"#fff3dc99");
    if (held) label(x,"丟",bx,by+1,40*size,PAPER);
    else if (!dim && (net.my?.[28] || net.ball)) { // 手上有球但對手都在泡泡裡：先亮球，不能丟
      x.globalAlpha=1;
      put(x,riceS(),bx,by,size);
    }
    x.restore();
    labels.push({x:jx,y:jy,w:r+8,h:r+8,pad:true},{x:bx,y:by,w:r+8,h:r+8,pad:true});
  }
  function result(x,now) {
    const m=net.latest, {cx,cy,W}=v, local=e.c.local, self=net.players[me];
    const loss=m.lose || e.c.final?.lose || [], idle=m.inactive || [];
    const rows=m.b.filter(q=>!e.g.cpu?.[q[0]]).sort((a,b)=>idle.includes(a[0])-idle.includes(b[0]) || b[8]-a[8]);
    const i=rows.findIndex(q=>q[0]===me);
    const scores=team ? m.sc.map((n,j)=>tn(j)+" "+n).join(" 比 ") :
      rows.slice(Math.max(0,i-2),Math.max(3,i+3)).map(q=>(q[0]===me?"你":who(q[0]))+" "+q[8]).join("　");
    const drink=e.c.P?.(me)?.dry ? "喝一口飲料" : "喝一口";
    const lost=loss.includes(me), tie=m.teamTie || !team && !idle.length && rows.every(q=>q[8]===rows[0][8]);
    const score=i>=0 ? rows[i][8] : 0;
    const verdict=local ? who(me)+" 打中 "+score+" 球" : see || !self ? "終場比分" :
      lost ? (idle.includes(me) ? "你沒操作" : team ? tn(self.tm)+"輸了" : "你 "+score+" 分最低")+"，"+drink :
      tie ? "平手，免喝" : "你 "+score+" 分，免喝";
    if (!e.el.hasAttribute("aria-label")) e.el.setAttribute("aria-label",verdict+"。"+scores);
    const width=Math.min(W-54,540);
    const hint=!see && !skipped && !fx.calm && now-finishAt<420;
    box(x,cx-width/2,cy-58,width,hint ? 140 : 116,20,"#66190df5",2,GOLD);
    const center=(s,y,n,c)=>label(x,s,cx,y,n,c,{f:BODY,w:900},Math.min(1,(width-28)/nameWidth(s,n)));
    center(verdict,cy-16,30,GOLD);
    center(scores,cy+23,20,PAPER);
    if (hint) center("點一下略過慢動作",cy+59,15,PAPER);
  }
  return {
    off: [e.sess.on("back", () => { net.rejoin = true; }), e.sess.on("w", apply)],
    end() { if (!see) for (const k in listeners) removeEventListener(k, listeners[k]); },
    step(x, dt, W, H) {
      const resized = W !== v.W || H !== v.H;
      if (e.finished && !resized) return;
      if (resized) v = layout(W, H);
      const now = performance.now(), rt = e.raw || dt;
      direction();

      if (net.latest?.ph==="end" && finishAt==null) finishAt=now;
      const slow=finishAt!=null && !skipped && !fx.calm && now-finishAt<420;
      const at=slow ? finishAt+(now-finishAt)*.3 : now;
      const ev=net.step(at,slow ? rt*.3 : rt,mx,my);
      if (ev) { roster(); pending.push(...ev); }
      if (aim && net.aiming && !aim.opening) {
        const angle=manual();
        if (angle!=null) {
          net.lock=net.target(net.players[me],angle);
          if (now>=nextAim) { net.send({k:"aim",a:angle}); nextAim=now+100; }
        }
      }
      if (!x) return;
      // 秒數提示和命中聲在停格中照響，只有畫面停著。
      const sec=Math.ceil(net.latest?.l ?? 0);
      if (sec>0 && sec<=10 && second!==sec) { second=sec; sfx("count"); buzz(12); }
      const held=now<holdUntil && !resized && finishAt==null;
      if (ev) {
        graze(ev);
        for (const [kind,shot,h] of ev) if (kind==="land" && h.data[1]===h.data[2]) react(h.data[4],h.id,shot);
      }
      // 放在停格前面，停格中按下的才不會被上一次瞄準擋掉。
      if (aim?.opening && net.ready) { aim.opening=false; aim.at=now; net.press(now); }
      if (!net.aiming && !aim?.opening) aim=null;
      if (held) {
        if (still.length && now-still[0].at>=FLASH) unflash(x);
        return;
      }
      still.length=0;
      for (const p of order) {
        if (p.id===me && net.ball) p.a=manual() ?? net.aim() ?? p.a;
        else if (p.row[5]) p.a=p.row[3];
        else if (!(p.kick>now) && p.vx*p.vx+p.vy*p.vy>3600) p.a=Math.atan2(p.vy,p.vx);
      }
      labels.length=tags.length=hands.length=bonuses.length=0;
      labels.push({x:28,y:28,w:28,h:28});
      const [sx,sy]=shake(now);
      x.save();
      x.translate(sx,sy); field(x,now); x.translate(-sx,-sy);
      hud(x,now);
      x.translate(sx,sy);
      const self=net.players[me];
      while (points.length && now-points[0].at>=700) points.shift();
      for (const pt of points) {
        const p=net.players[pt.id], y=Math.max(50,v.cy+Y(p)*v.z-50*v.z-(fx.calm ? 0 : (now-pt.at)*.042));
        const u=v.cx+X(p)*v.z+(p===self ? 42 : 0);
        bonuses.push({x:u,y,w:16,h:12});
      }
      for (const p of net.list || []) if (p!==self && !p.away) badge(p,now);
      for (const tag of tags) drawBadge(x,tag);
      for (const {x:u,y} of bonuses) {
        box(x,u-15,y-11,30,22,9,RED);
        label(x,"+1",u,y+1,16,PAPER,{w:900,f:BODY});
      }
      x.save(); x.translate(v.cx,v.cy); x.scale(v.z,v.z);
      for (const hand of hands) heldBall(x,hand);
      x.restore();
      if (self && !self.away) {
        badge(self,now);
        drawBadge(x,tags[tags.length-1]);
      }
      if (finishAt!=null && net.over) {
        // 多人局由共用結算牌顯示。
        if (e.c.local || see) result(x,now);
        if (!slow) e.finished=true;
        x.restore(); pending.length=0; return;
      }
      x.restore();
      pending.length=0;
    }
  };
}
