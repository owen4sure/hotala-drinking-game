import { headName, TEAM_TEXT, fitName, drawName, nameWidth, teamMark, TAU, clamp, lerp, sprite, put, shade, rr, ell, lg, rg, label, BODY } from "./fx.js";
import { Playout, between, Walker, Crowd } from "./sync.js";
import { poseS } from "./arcade.js";
import { sfx, buzz } from "./audio.js";
import { teamName } from "../shared/engine.js";
import * as G from "../shared/splash.js";
const { X, Y, W, H, S, R } = G, BW = W * S, BH = H * S;

// 手指和鍵盤共用同一個方向判定。
export function direction(x,y) {
  if (!x && !y) return -1;
  return Math.abs(x) >= Math.abs(y) ? x > 0 ? 0 : 2 : y > 0 ? 1 : 3;
}
const DX = [1,0,-1,0], DY = [0,1,0,-1];
export class SplashSync {
  constructor(me, map, send) {
    this.me = me; this.send = send; this.pend = []; this.buf = []; this.jets = []; this.players = {};
    this.field = { map, grid: [], occ: Array(W * H) };
    this.walk = (b, dt) => G.move(this.field, b, dt);
  }
  reset(m, now) {
    this.rejoin = false; this.stepped = now; this.buf.length = 0; this.play = new Playout(); this.crowd = new Crowd();
    this.frame = m; this.players = {}; this.P = null; this.queue = []; this.jets = []; this.nextPut = 0; this.pend = [];
    for (const q of m.b) {
      this.players[q[0]] = { id: q[0], x: q[1], y: q[2], a: q[3], row: q, ph: 0, m: 0 };
      if (q[0] === this.me) {
        this.P = new Walker(q, this.walk, 1/120); this.P.n = this.turned = q[11]; this.P.speed = G.SPEED;
        Object.assign(this.P.b, { id:q[0], vx: q[20], vy: q[21], a: q[3] });
      }
    }
  }
  push(m, now) {
    const old = this.latest; if (old && m.at <= old.at) return;
    if (!old || old.rd !== m.rd || old.r !== m.r && !old.pre || (old.b.length !== m.b.length || old.b.some((q,i)=>q[0]!==m.b[i][0])) || this.rejoin || m.at - old.at > 500 || now - this.play.last > 1500) this.reset(m, now);
    else if (m.e.length) this.queue.push(m);
    this.latest = m; this.buf.push(m); if (this.buf.length > 45) this.buf.shift(); this.play.push(m.at, now);
    const q = this.self = m.b.find(b => b[0] === this.me);
    if (!q) return;
    const f = this.field;
    if (f.tiles !== m.grid) { f.tiles = m.grid; f.grid = Array.from(m.grid, Number); }
    f.occ.fill(0); f.flood = m.flood;
    for (const s of m.balls) f.occ[s[0]] = this.players[s[3]] || 1;
    if (q[6] || q[19] || m.pause || m.pre || m.end) this.pend.length = 0;
    this.settle(now);
    for (const s of this.pend) if (!s.seen) f.occ[s.i] ||= this.players[this.me];
    const p = this.P;
    if (q[6] || q[19] || m.pause || m.pre || p.b.down) {
      p.warp(q[1], q[2]); p.b.walking = false; p.b.leaving = 0;
    }
    else {
      // 倒數的輸入沒有行走時間，從開打首包重新對帳。
      if(old?.pre) {
        p.sent.clear(); p.at=-1e9;
        p.b.vx=q[20]; p.b.vy=q[21];
      }
      // 轉彎會回溯到按下的位置。舊方向的快照不能拿來移動新巷道。
      // 同方向的定時重送不算轉彎，慢網路才對得到帳。
      if (q[11]>=this.turned) this.reconcile(q,now);
      // 對帳位移不能把人移進隔壁的箱子或水球。
      const i = G.cell(p.b.x, p.b.y);
      if (i !== G.cell(q[1], q[2]) && f.grid[i]) {
        p.warp(q[1], q[2]); p.b.vx = q[20]; p.b.vy = q[21];
      }
    }
    Object.assign(p.b, { down: q[6], cd:Math.max(q[13],this.pend.some(s=>!s.seen) ? (this.nextPut-now)/1000 : 0), kick: q[15], fast: q[16], away: q[19] });
  }
  // 自己剛放的球先畫、先擋路。裁判的快照有了就換成真的，等太久沒來就收掉。
  settle(now) {
    for (let j=this.pend.length-1;j>=0;j--) {
      const s=this.pend[j];
      if (!s.seen && this.latest.balls.some(b=>b[3]===this.me && b[0]===s.i)) s.seen=this.latest.at;
      const lost=!s.seen && this.latest.balls.some(b=>b[0]===s.i); // 同一格被別人先放
      if (s.seen ? this.frame.at>=s.seen : lost || now-s.at>Math.max(this.play.rtt,this.wait ?? 600)+300) {
        this.pend.splice(j,1);
        if (!s.seen && this.field.occ[s.i]===this.players[this.me]) this.field.occ[s.i]=0;
      }
    }
  }
  balls(m) {
    if (!this.pend.length || m.end) return m.balls;
    const mine=this.pend.filter(s=>!m.balls.some(b=>b[0]===s.i)).map(s=>
      [s.i,G.FUSE-(this.stepped-s.at)/1000+(this.fuseAge||0),s.range,this.me,0,0]);
    return mine.length ? m.balls.concat(mine) : m.balls;
  }
  // 只重走已確認的這次輸入，不能把整條路徑平移進牆。
  reconcile(q,now) {
    const p=this.P, sent=p.sent.get(q[11]), last=p.h[p.h.length-1];
    if (sent===undefined || !last) return;
    const at=sent+q[12]*1000;
    this.play.echo(this.wait=now-at);
    if (at>last[0]) return;
    const b={...p.b,x:q[1],y:q[2],vx:q[20],vy:q[21],walking:true,fast:q[16]};
    this.walk(b,(last[0]-at)/1000);
    p.err=Math.hypot(p.b.x-b.x,p.b.y-b.y);
    if (p.err<.8) return;
    const x=p.x, y=p.y;
    p.b=b;
    p.ex=y===b.y ? x-b.x : 0;
    p.ey=x===b.x ? y-b.y : 0;
  }
  sendInput(m) { return this.send({ ...m, rd: this.latest.rd, r: this.latest.r }); }
  // 拇指很難推得筆直：斜推時留在原本的方向，要明顯偏過去才換。
  // 前面是牆、拇指又偏向旁邊，就順著牆走，不停在原地。
  steer(mx, my) {
    let d = direction(mx,my);
    const ax=Math.abs(mx), ay=Math.abs(my), size=Math.hypot(mx,my), old=this.lean;
    if (d>=0 && old>=0 && d%2!==old%2) {
      const keep=old%2 ? ay : ax, turn=old%2 ? ax : ay;
      if (turn<keep*1.4) d=old%2 ? my>0 ? 1 : 3 : mx>0 ? 0 : 2;
    }
    this.lean=d;
    const b=this.P?.b;
    if (d>=0 && b && Math.min(ax,ay)>size*.38) {
      const side=d%2 ? mx>0 ? 0 : 2 : my>0 ? 1 : 3, i=G.cell(b.x,b.y);
      const left=d%2 ? DY[d]*(Y(i)-b.y) : DX[d]*(X(i)-b.x);
      if (left<=.01 && !G.free(this.field,G.next(i,DX[d]+DY[d]*W)) && G.free(this.field,G.next(i,DX[side]+DY[side]*W))) d=side;
    }
    this.dir=d;
    return d < 0 ? [0,0] : [DX[d],DY[d]];
  }
  stunned() { return this.players[this.me]?.row[6] || this.self?.[6]; }
  action() {
    const q=this.self, m=this.latest;
    if (!q || this.rejoin || m.pause || m.end || m.pre || !m.l || q[19]) return "準備";
    if (this.stunned()) return "暈";
    const i=G.cell(this.P.b.x,this.P.b.y);
    if (this.field.occ[i] || this.stepped<this.nextPut && i===this.placed) return "腳下有球";
    const sent=this.pend.filter(s=>!s.seen);
    if (q[5]<=sent.length) {
      let wait=G.FUSE;
      for (const s of sent) wait=Math.min(wait,G.FUSE-(this.stepped-s.at)/1000);
      for (const s of m.balls) if (s[3]===this.me) wait=Math.min(wait,s[1]);
      return Math.max(1,Math.ceil(wait))+" 秒後";
    }
    if (q[13]>0 || this.stepped<this.nextPut || !G.free(this.field,i)) return "1 秒後";
    return "放球";
  }
  canPress() { return this.action()==="放球"; }
  press() {
    if (!this.canPress() || this.sendInput({ k: "f", l: this.lag || 0 }) === false) return false;
    this.placed=G.cell(this.P.b.x,this.P.b.y);
    this.nextPut = this.stepped + 200;
    this.pend.push({ i:this.placed, at:this.stepped, range:this.self[8] });
    this.field.occ[this.placed] = this.players[this.me];
    this.P.b.cd = .2;
    return true;
  }
  step(now, dt, mx, my) {
    if (!this.latest) return [];
    if (now - this.stepped > 1500) { const m = this.latest; this.latest = null; this.push(m, now); dt = 0; }
    this.stepped = now;
    const time = this.play.time(now, dt), batch = this.queue[0], due = batch && batch.at <= time;
    const tm = due ? batch.at : time, { a, b, k } = between(this.buf, tm);
    this.lag = this.play.ahead(now) - tm;
    if (this.P && this.self && !this.latest.pause && !this.rejoin) {
      [mx, my] = this.steer(mx, my);
      const { x, y, mx:ox, my:oy } = this.P.b;
      const m =this.P.step(mx, my, now, this.latest.pre || this.self[6] ? 0 : dt);
      if (this.P.b.x!==x) this.P.ey=0;
      if (this.P.b.y!==y) this.P.ex=0;
      if (m && (m.x!==ox || m.y!==oy)) this.turned = m.n;
      if (m) this.sendInput({ ...m, px: Math.round(x * 10) / 10, py: Math.round(y * 10) / 10, l: Math.round(this.play.rtt) });
    }
    let ready = true;
    for (let i = 0; i < b.b.length; i++) {
      const q = b.b[i], id = q[0], p = this.players[id], mine = id === this.me;
      const pos = mine ? [this.P.x, this.P.y] : this.crowd.at(id, a.b[i], q, k, dt);
      const impact = batch?.e.find(e => e[1] === id && e[0] === "out");
      if (impact && batch.at - tm < 75) {
        const f = clamp(1 - (batch.at - tm) / 75, 0, 1);
        pos[0] = lerp(pos[0], impact[2], f); pos[1] = lerp(pos[1], impact[3], f);
      }
      // 轉角對帳仍貼格線，兩軸不能同時殘留誤差。
      if (!mine && !impact) {
        const i=G.cell(pos[0],pos[1]);
        if (Math.abs(pos[0]-X(i)) < Math.abs(pos[1]-Y(i))) pos[0]=X(i);
        else pos[1]=Y(i);
      }
      const dx = pos[0] - p.x, dy = pos[1] - p.y, d = Math.hypot(dx, dy);
      const f = d ? Math.min(1, 540 * dt / d) : 1;
      if (due && impact && f < 1) ready = false;
      p.x = f === 1 ? pos[0] : p.x + dx * f; p.y = f === 1 ? pos[1] : p.y + dy * f;
      p.a = mine ? this.P.b.a : q[3]; p.m = lerp(p.m, Math.min(1, d * f / Math.max(1, G.SPEED * dt)), 1 - Math.exp(-dt * 14));
      p.ph += dt * (3 + p.m * 11);
    }
    const ev = due && ready ? this.queue.shift().e : [];
    if (ready) {
      this.frame = due ? batch : k < 1 ? a : b;
      for (const q of this.frame.b) {
        const p = this.players[q[0]];
        p.row = q;
      }
    }
    for (let j = this.jets.length - 1; j >= 0; j--) if ((this.jets[j].life -= dt) <= 0) this.jets.splice(j, 1);
    for (const e of ev) {
      if (e[0] === "jet") this.jets.push({ id:e[1], cells: e[2], life: .34 });
    }
    this.elapsed = clamp((tm - this.frame.at) / 1000, 0, .1);
    if (this.pend.length) this.settle(now);
    this.fuseAge = this.P ?Math.max(0, (this.play.ahead(now) - this.frame.at) / 1000) : this.elapsed;
    return ev;
  }
}

const INK = "#2a1610", GOLD = "#ffcf33", CREAM = "#fff3dc", RED = "#d5261c", SKY = "#6ddfff";
const stroke = (x, w, c = INK) => { x.lineWidth = w; x.strokeStyle = c; x.lineJoin = x.lineCap = "round"; x.stroke(); };
const fill = (x, c, w, ink) => { x.fillStyle = c; x.fill(); if (w) stroke(x, w, ink); };
const box = (x, a, b, w, h, r, c, s, ink) => { rr(x, a, b, w, h, r); fill(x, c, s, ink); };
const oval = (x, a, b, w, h, c, s, ink) => { ell(x, a, b, w, h); fill(x, c, s, ink); };
const line = (x, a, b, c, d, w, col) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); stroke(x, w, col); };
const FONT = BODY.replace("sans-serif", '"Heiti TC",sans-serif');
const word = (x, t, a, b, size, c = CREAM, lw = 0, scale = 1) => label(x, t, a, b, size, c, { f: FONT, w: 900, o: lw ? INK : "", lw }, scale);
const COLORS = ["#52b8ff", "#ff6344"];
const PAINT = ["#54dfff","#ff7052","#72ed97","#ff91b4","#ffa130","#73a7ff","#fef6df","#39d4bc","#ff5959","#bdec44","#ffc1a3","#a2cfff"];
const fabric = () => sprite("spCloth", 96, 48, x => {
  x.fillStyle = "#531c11"; x.fillRect(-48, -24, 96, 48);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = 1; k < 5; k++) {
    x.beginPath(); x.arc(i*96 + (j%2)*48, j*24 + 24, k*6, Math.PI, TAU); stroke(x, 1.5, "#722b17");
  }
}, 1);
function floor(map) {
  return sprite("spFloor" + map, BW + 56, BH + 56, x => {
    x.translate(-BW/2, -BH/2);
    box(x, -20, -16, BW+40, BH+40, 18, "#611e0a", 7);
    box(x, -20, -22, BW+40, BH+40, 18, "#e25424", 6);
    box(x, -13, -15, BW+26, BH+26, 10, "#ffcd59", 3);
    box(x, -5, -5, BW+10, BH+10, 6, ["#693920", "#274952", "#482b1c"][map], 4);
    for (let i = 0; i <= W; i++) for (const y of [-10, BH+9]) oval(x, i*S, y, 3, 3, "#a93916");
    const tile = [["#edbc7c","#dca768"],["#bfe6e7","#a6d1dd"],["#dc9865","#cf8755"]][map];
    for (let i = 0; i < W*H; i++) {
      const c = tile[i%2]; x.save(); x.translate(X(i), Y(i));
      box(x, -31, -31, 62, 62, 5, shade(c,-.18));
      box(x, -31, -31, 62, 59, 5, c);
      line(x, -26,-29,26,-29, 3,"#fffadc5c");
      x.restore();
    }
  }, 1.4);
}
function crate(k, map) {
  return sprite("spCrate"+k+map, 76, 84, x => {
    box(x,-30,-20,64,55,8,"#32130860");
    if (k === 1) {
      const c = ["#6f4337","#467189","#814033"][map];
      box(x,-30,-29,60,57,8,shade(c,-.33),4);
      box(x,-30,-36,60,52,8,lg(x,0,-36,0,16,shade(c,.42),c),4);
      line(x,-23,-31,23,-31,3,"#fff6da85");
      box(x,-20,-24,40,30,5,"#321d1b",2);
      for (let j=-1;j<=1;j++) box(x,-17,-12+j*8,34,4,2,shade(c,.26));
      for (const a of [-23,23]) oval(x,a,10,2.5,2.5,GOLD);
      for (const a of [-17,0,17]) line(x,a,21,a,24,5,c);
    } else {
      box(x,-29,-30,58,58,5,"#924425",4);
      box(x,-29,-35,58,52,5,"#e08a38",4);
      for (let j=-1;j<=1;j++) box(x,-23,j*13-15,46,13,2,j?"#be6022":"#dc7828",2,"#793719");
      for (const a of [-1,1]) {
        line(x,-21,-9+a*19,21,-9-a*19,13,"#7a361a"); line(x,-21,-9+a*19,21,-9-a*19,8,"#ffc36a");
        for (const j of [-1,1]) oval(x,21*j,-9-a*j*19,2.6,2.6,INK);
      }
      line(x,-21,22,21,22,2,"#f2a557");
    }
  }, 1.8);
}
const balloon = () => sprite("spBall", 84, 90, x => {
  oval(x,0,21,27,10,"#3b1a1266");
  box(x,-7,-34,14,13,4,RED,3); line(x,-6,-25,6,-25,5,GOLD);
  const r = 25;
  oval(x,0,0,r,r,rg(x,-9,-12,2,36,"#bcfffa","#18cada","#0966a7"),4,INK);
  x.beginPath(); x.arc(0,0,r-4,.35,2.04); stroke(x,3,"#abffff");
  ell(x,-r*.45,-r*.52,r*.26,r*.13,-.7); fill(x,"#fff"); oval(x,-r*.68,-r*.2,2,2,"white");
  oval(x,5,6,5,4,"#73edff"); oval(x,12,-2,2,2,"white");
}, 2);
const item = k => sprite("spItem"+k, 94, 94, x => {
  oval(x,0,0,46,46,rg(x,0,0,17,46,"#fffde4","#fff982b0","#fff88000"));
  oval(x,0,20,24,9,"#38170955"); box(x,-23,-24,46,48,12,"#963411",4);
  box(x,-23,-28,46,46,12,"#ffd753",4); line(x,-14,-23,14,-23,3,CREAM);
  word(x, ["","球","遠","速","踢"][k],0,-4,29,INK);
}, 2);
const water = wet => sprite("spWater"+wet,64,64,x=>{
  box(x,-32,-32,64,64,wet?0:8,wet?"#147894eb":"#19d7ff",3,wet?"#247f96":"#0186b6");
  for (let j=-1;j<=1;j++) {
    x.beginPath(); x.moveTo(-29,j*16); x.quadraticCurveTo(-18,j*16+11,-7,j*16);
    x.quadraticCurveTo(7,j*16+11,16,j*16); x.quadraticCurveTo(25,j*16+9,34,j*16);
    stroke(x,wet?3:5,wet?"#9beef6a0":"#e8ffff");
  }
}, 1.5);

// 打擊回饋分三級，全款共用：停格毫秒、震動、粒子數、彈開距離。
// 小：放球、撿道具、水花擦過。中：被自己的水球暈到。大：噴倒對手、被對手噴倒。
const SMALL = { n:4 }, MID = { stop:50, shake:3, n:10, push:9 }, BIG = { stop:120, shake:10, n:28, push:16 };
// 兩次停格至少隔這麼久，放開後用 EASE 秒追上實際位置；閃白和震動都照真實時間結束。
const STOP_GAP = .45, EASE = .09, WHITE = .09, PUSH = .18, SHAKE = .36;

export function splash(e) {
  const { me, fx, see } = e, map = e.g.map, team = !!e.g.A, net = new SplashSync(me, map, m => e.sess.live(m));
  const keys = {}, ids = [...e.g.order, ...Object.keys(e.g.cpu || {})], backdrop = floor(map), chest = [null, crate(1,map), crate(2,map), crate(3,map)];
  for (const id of ids) e.who?.(id, "kid");
  const before = G.snap(G.fromGame(e.g, () => .36));
  const scores = [], hits = [], paint = new Map(ids.map((id,i)=>[id,team ? COLORS[before.b[i][10]] : id===me ? GOLD : PAINT[i%PAINT.length]]));
  const color = id => paint.get(id) || CREAM;
  let t = 0, joy, button, press = 0, hint = "", hintT = 0, pattern, lastRound = 0;
  // t 在停格時幾乎不動，real 一直照真實時間走。
  let real = 0, stopAt = -1, shookAt = -1, still = -1, seen, popped, mask;
  const name = id => id === e.me && !e.tv && !e.c.local ? "你" : e.g.cpu?.[id]?.name || e.c.raw(id);
  function fire() { if (e.live() && net.press()) tap(); }
  function tap() {
    press = .16; buzz(10); sfx("tap");
    popped = { i:net.placed, at:real };
    fx.burst(X(net.placed),Y(net.placed),SMALL.n,{ c:["#fff",SKY], v:120, l:.26, s:5, up:50, g:390 });
  }
  function pointer(v) {
    const rect = e.el.getBoundingClientRect(), a = v.clientX - rect.left, b = v.clientY - rect.top;
    v.preventDefault();
    if (v.type === "pointerdown") {
      if (a < 60 && b < 60) return;
      e.el.setPointerCapture?.(v.pointerId);
      if (button && Math.hypot(a-button.x,b-button.y)<=button.r) {
        fire();
        // 放球的手指也能接著滑動逃開。
        if (!joy) joy = { id:v.pointerId, x:a, y:b, dx:0, dy:0, fire:true };
      }
      else if ((!joy || joy.fire) && a < (e.W || rect.width)/2) { joy = { id:v.pointerId, x:a, y:b }; aim(a,b); }
    } else if (joy?.id === v.pointerId) {
      if (v.type === "pointermove") {
        aim(a, b);
      }
      else joy = null;
    }
  }
  function key(v) {
    if (!["KeyW","KeyA","KeyS","KeyD","Space"].includes(v.code)) return;
    v.preventDefault(); keys[v.code] = +(v.type === "keydown");
    if (v.code === "Space" && keys.Space && !v.repeat) fire();
  }
  function aim(a,b) {
    // 拇指推太遠時圓盤跟著走，往回拉馬上反向。
    joy.dx=a-joy.x; joy.dy=b-joy.y;
    const len=Math.hypot(joy.dx,joy.dy);
    if (len>24) { joy.x=a-24*joy.dx/len; joy.y=b-24*joy.dy/len; joy.dx*=24/len; joy.dy*=24/len; }
    joy.active = len >= 7;
  }
  const blur = () => { joy = null; for (const k in keys) keys[k] = 0; };
  const listeners = { keydown: key, keyup: key, blur };
  if (!see) {
    for (const k in listeners) addEventListener(k, listeners[k]);
    for (const k of ["pointerdown","pointermove","pointerup","pointercancel","lostpointercapture"]) e.on(k, pointer);
  }
  const apply = m => {
    if (m.k !== "splash" || m.r !== e.g.r) return;
    net.push(m, performance.now());
  };
  // 被噴的人往水流方向彈。站在球上就往背後彈。
  function strike(p,a,b,by,tier,ev) {
    const jet = ev.find(v => v[0]==="jet" && v[1]===by && v[2].includes(G.cell(a,b)));
    let dx = jet ? a-X(jet[2][0]) : 0, dy = jet ? b-Y(jet[2][0]) : 0;
    if (Math.hypot(dx,dy)<1) { dx=-Math.cos(p.a); dy=-Math.sin(p.a); }
    const d = Math.hypot(dx,dy);
    p.hit = { t, real, x:tier.push*dx/d, y:tier.push*dy/d };
  }
  // 回傳這一格有沒有開始停格。
  function effects(ev) {
    let sprayed = false, chain = 0, tier = null, scored = false, wet = false, down = false;
    const self = net.players[me];
    for (const [k,id,a,b,by] of ev) {
      if (k === "jet") {
        if (!sprayed) { sfx("spray"); sprayed = true; }
        if (b && ++chain<=4) {
          if (chain===1) sfx("clink");
          if (!fx.calm) fx.ring(X(a[0]),Y(a[0]),85,GOLD,.28,7);
        }
        fx.burst(X(a[0]),Y(a[0]),SMALL.n,{ c:["#fff",SKY,"#54efea"], v:190, l:.38, s:8, up:75, g:390 });
        if (self && a.includes(G.cell(self.x,self.y))) wet = true;
      }
      if (k === "out") {
        const level = id===by ? MID : BIG;
        fx.ring(a,b,62,CREAM,.26,6);
        fx.burst(a,b,level.n,{ c:["#fff",SKY,GOLD], v:level===BIG ? 330 : 210, l:.42, s:8, up:60, g:420 });
        strike(net.players[id],a,b,by,level,ev);
        if (by) {
          hits.push({id,by,at:t,real});
          if (id!==by) net.players[id].point = {at:t,by};
        }
        if (id === me) {
          down = true; e.feel?.impact(true);
          buzz(level===BIG ? [48,25,75] : 28); sfx(level===BIG ? "ko" : "hit");
        } else if (by === me) { e.feel?.impact(false); buzz(40); sfx("ko"); }
        if ((id === me || by === me) && tier!==BIG) tier = level;
      }
      if (k === "item") {
        fx.burst(X(a),Y(a),SMALL.n,{c:GOLD, k:"bit", v:115});
        if (id === me) { hint = G.ITEMS[b-1]; hintT = b<=2 ? 1.2 : 0; sfx("coin"); buzz(12); }
      }
      if (k==="point" && id===self?.row[10]) scored = true;
    }
    // 得分的短震排在擊倒後面，不蓋掉擊倒的震動。
    if (scored) e.feel?.score(false);
    if (wet && !down && !self.row[6] && !self.row[19]) fx.glance(self.x,self.y,true);
    if (!tier || fx.calm) return false;
    fx.shake(tier.shake); shookAt = real;
    if (stopAt>=0 && real-stopAt<STOP_GAP) return false;
    stopAt = real; e.freeze = tier.stop;
    for (const p of Object.values(net.players)) p.still = { x:p.x, y:p.y, ph:p.ph };
    return true;
  }
  // 停格只換畫的位置，畫完馬上還原，預測和對帳用的位置都不動。
  function hold(k,draw) {
    const moved = [];
    for (const p of Object.values(net.players)) if (p.still) {
      moved.push([p,p.x,p.y,p.ph]);
      p.x = lerp(p.still.x,p.x,k); p.y = lerp(p.still.y,p.y,k);
      if (!k) p.ph = p.still.ph;
    }
    try { draw(); } finally { for (const [p,a,b,ph] of moved) { p.x=a; p.y=b; p.ph=ph; } }
  }
  // 照人物的輪廓塗白，只在被打中的瞬間用到。
  function whiten(x,alpha,draw) {
    mask ||= Object.assign(document.createElement("canvas"),{ width:240, height:240 });
    const ctx = mask.getContext("2d"), old = x.globalAlpha;
    ctx.globalCompositeOperation = "source-over";
    ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,240,240);
    ctx.setTransform(2,0,0,2,120,160); draw(ctx);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = "#fff"; ctx.fillRect(0,0,240,240);
    x.globalAlpha = alpha; x.drawImage(mask,-60,-80,120,120); x.globalAlpha = old;
  }
  const field = { grid:[], occ:Array(W*H) }, cells = [], danger=new Uint8Array(W*H);
  const names = [], alive = p => p && !p.row[19];
  function player(x,p,crowded) {
    const q = p.row, id = p.id, mine = id === me, c = color(id);
    if (q[19]) return;
    const side = mine ? net.stunned() : q[6], a = p.x, b = p.y;
    const pulse = fx.calm ? 0 : Math.sin(p.ph), jump = Math.abs(pulse)*p.m*5;
    x.save(); x.globalAlpha = side ? .78 : 1;
    const base=sprite("spBase"+c+mine,60,60,ctx=>{
      oval(ctx,0,6,25,12,"#30150b77");
      oval(ctx,0,0,R,R,c+"77",mine?14:8,INK);
      oval(ctx,0,0,R,R,"transparent",mine?10:4,c);
    },1.5);
    put(x,base,a,b);
    const actor = e.who?.(id, "kid"), moving = p.m > .12 && !side;
    let pushX = 0, pushY = 0, white = 0;
    if (p.hit) {
      const age = real-p.hit.real, u = Math.max((t-p.hit.t)/PUSH,(age-.25)/.15);
      if (u<1 && !fx.calm) { pushX = p.hit.x*(1-u)**2; pushY = p.hit.y*(1-u)**2; }
      if (age<WHITE) white = Math.min(1,(WHITE-age)/.04);
      if (u>=1 && age>=WHITE) p.hit = null;
    }
    x.save(); x.translate(a+p.shift+pushX,b-jump+pushY);
    if (crowded) x.scale(.9,.9);
    const body = x => {
      if (actor) actor.draw(x,0,11,96,{ a:p.a, ph:p.ph, m:moving && !fx.calm });
      else { x.translate(0,-15); x.rotate(p.a); x.scale(.77,Math.cos(p.a)<0?-.77:.77); put(x,poseS(q[9],+moving,fx.calm?0:Math.floor(p.ph*8/TAU)&7),0,0); }
    };
    if (white) { x.save(); body(x); x.restore(); whiten(x,white,body); }
    else body(x);
    x.restore();
    if (mine) { x.beginPath(); x.arc(a,b,R,.15,Math.PI-.15); stroke(x,6,c); }
    x.restore();
    p.high = actor ? (crowded ? 57 : 65) : 47;
    if (team) teamMark(x,a,b,q[10],10,COLORS[q[10]]);
    if (!side && q[14]>0) {
      oval(x,a,b-18,38,43,"#86faff40",5,"#1685a7");
      oval(x,a,b-18,36,41,"transparent",4,"#eaffff");
      ell(x,a-18,b-46,10,4,-.65); fill(x,"#fff");
      oval(x,a+22,b+6,4,4,"#fff");
    }
  }
  // 名字固定在頭上，底色透明，不為了閃避而跳位。
  function place(p,z,edge,crop) {
    const mine=p.id===me, tag=name(p.id)+((mine ? net.stunned() : p.row[6]) ? " 暈" : "");
    const size=(mine ? 14 : 12)/z, w=nameWidth(tag,size)/2+2, h=size*.65;
    p.mark={x:clamp(p.x+p.shift,crop+w,BW-crop-w),y:Math.max(edge+h,p.y-p.high-h),w,h,tag,size};
    names.push(p.mark);
  }
  function badge(x,p) {
    const mine=p.id===me, {tag,size,x:a,y:b}=p.mark;
    headName(x,tag,a,b,size,mine?GOLD:e.g.A?TEAM_TEXT[p.row[10]] || CREAM:CREAM);
  }
  function arena(x,m,z,edge,crop) {
    names.length = 0;
    const balls=net.balls(m);
    put(x,backdrop,BW/2,BH/2);
    for (let i=0;i<W*H;i++) {
      if (+m.grid[i]) put(x,chest[m.grid[i]],X(i),Y(i));
      else if (+m.items[i]) put(x,item(+m.items[i]),X(i),Y(i)-7+(fx.calm?0:Math.sin(t*5+i)*6));
    }
    // 和伺服器共用噴水範圍，連鎖水球也從放下時就標亮。
    if (field.tiles !== m.grid) { field.tiles=m.grid; field.grid=Array.from(m.grid,Number); }
    field.occ.fill(0);
    for (const s of balls) field.occ[s[0]]=1;
    danger.fill(0);
    for (const [i,left,range,id] of balls) {
      const time = Math.max(0,left-(net.fuseAge||0));
      cells.length=0; G.cross(field,i,range,cells);
      const flash=time<.85 && (fx.calm || Math.sin(t*17)>0);
      const tile=sprite("spRisk"+color(id)+flash,64,64,
        ctx=>box(ctx,-29,-29,58,58,5,flash?"#eb2715aa":"#ffb31942",4,color(id)),1.5);
      for (const j of cells) {
        if (danger[j] && !flash) continue;
        danger[j]=1;
        put(x,tile,X(j),Y(j));
      }
    }
    for (const v of net.jets) for (const i of v.cells) {
      put(x,water(false),X(i),Y(i),1,0,Math.min(1,v.life*6));
      box(x,X(i)-29,Y(i)-29,58,58,4,"transparent",6,color(v.id));
    }
    const people = Object.values(net.players).filter(alive), focus=net.players[me];
    for (const p of people) {
      let shift=0;
      if (p!==focus) for (const q of people) if (q!==p && Math.abs(q.y-p.y)<46) {
        const gap=Math.max(0,36-Math.abs(q.x-p.x));
        shift+=(Math.sign(p.x-q.x) || (p.id<q.id?-1:1))*gap*.4;
      }
      p.shift=clamp(shift,-14,14);
      if (p!==focus) player(x,p,people.length>=8);
    }
    if (alive(focus)) player(x,focus,people.length>=8);
    fx.draw(x);
    if (alive(focus)) {
      const i=G.cell(focus.x,focus.y);
      box(x,X(i)-30,Y(i)-30,60,60,6,"transparent",9,INK);
      box(x,X(i)-30,Y(i)-30,60,60,6,"transparent",6,color(me));
      if (!team) e.locate?.(focus.x,focus.y,18);
      const body=net.P?.b;
      if (body && !body.down && !body.walking && (body.mx || body.my)) {
        const j=G.next(i,body.mx+W*body.my);
        if (j>=0 && (+m.grid[j] || field.occ[j])) {
          names.push({x:X(j),y:Y(j),w:32,h:32});
          box(x,X(j)-31,Y(j)-31,62,62,6,"transparent",6,CREAM);
        }
      }
    }
    for (const p of people) names.push({x:p.x+p.shift,y:p.y-15,w:24,h:33});
    for (const [i] of balls) names.push({x:X(i),y:Y(i),w:32,h:32});
    // 加分跟著被噴的人，顏色跟著得分的人。
    for (const p of people) if (p.point && t-p.point.at<.9) {
      const rise=fx.calm ? 0 : 9*Math.sin((t-p.point.at)*Math.PI/.9);
      const a=p.x+p.shift, b=Math.max(edge+9/z,p.y-p.high-rise/z);
      names.push({x:a,y:b,w:11/z,h:9/z});
      word(x,"+1",a,b,16/z,color(p.point.by),6);
    }
    if (alive(focus)) place(focus,z,edge,crop);
    for (const p of people) if (p!==focus) place(p,z,edge,crop);
    for (const p of people) {
      const {x:a,y:b}=p.mark, c=color(p.id);
      if (Math.abs(a-p.x)>18 || Math.abs(b-p.y)>p.high+30 || b>p.y) {
        const u=p.x+p.shift, v=b<p.y-25 ? p.y-p.high*.68 : p.y;
        const start=clamp(u,a-p.mark.w+9,a+p.mark.w-9);
        line(x,start,b,u,v,4,INK);
        line(x,start,b,u,v,2.5,c);
      }
    }
    for (const p of people) badge(x,p);
    for (const [i,left,,id,d,rem] of balls) {
      const time=Math.max(0,left-(net.fuseAge||0)), k=Math.max(0,(rem-(net.elapsed||0))/.13);
      const a=X(i)-(d%W)*S*k, b=Y(i)-Math.trunc(d/W)*S*k;
      const ball=sprite("spBall"+color(id),80,84,ctx=>{
        oval(ctx,0,0,29,29,INK,6,color(id));
        put(ctx,balloon(),0,0,.88);
      },1.5);
      const age = popped && id===me && i===popped.i && !fx.calm ? real-popped.at : 1;
      put(x,ball,a,b,1+.22*Math.max(0,1-age/.14));
      x.beginPath(); x.arc(a,b,23,-Math.PI/2,TAU*time/G.FUSE-Math.PI/2); stroke(x,4,time<.8?RED:CREAM);
    }
  }
  function controls(x, left, right, y, r) {
    // 一個圓盤，跟其他對戰一樣；亮的那一邊就是實際走的方向。
    const on=joy?.active ? net.dir ?? direction(joy.dx,joy.dy) : -1, hand=joy && !joy.fire, X=hand ? joy.x : left, Y=hand ? joy.y : y, R=58;
    button={x:right,y,r};
    x.save(); x.globalAlpha=joy ? .95 : .7;
    oval(x,X,Y,R,R,"rgba(22,8,4,.4)",3,"rgba(255,243,220,.55)");
    if (on>=0) { x.beginPath(); x.arc(X,Y,R-5,on*TAU/4-.55,on*TAU/4+.55); stroke(x,8,GOLD); }
    const dx=joy?.active ? joy.dx*1.5 : 0, dy=joy?.active ? joy.dy*1.5 : 0;
    oval(x,X+dx,Y+dy+3,28,28,"#99917f"); oval(x,X+dx,Y+dy,28,28,"#fff3dc");
    x.restore();
    const text=e.live() ? net.action() : "準備", off=text!=="放球", b=y;
    oval(x,right,y+6,r,r,"#852509",4);
    oval(x,right,b,r,r,off?"#a38e71":GOLD,4);
    oval(x,right,b,r-6,r-6,off?"#74543e":press>0?"#ad2117":RED,2);
    x.beginPath(); x.arc(right,b,r-11,3.65,5.43); stroke(x,3,"#ffae71");
    word(x,text,right,b+1,Math.round(r*(text.length>2 ? .39 : .46)),CREAM,3);
  }
  function hud(x,w,h,m,z,width) {
    const margin = (w-width*z)/2, a = margin/2, b = w-a;
    const r = Math.min(56,margin*.34,h*.15), y = h-r*1.22-16;
    const seconds = Math.ceil(m.l), p = net.players[me]?.row;
    e.feel?.clock(seconds);
    word(x,seconds+" 秒",b,26,23,seconds<10?"#ff956e":GOLD,4);
    if (team) {
      for (let i=0;i<2;i++) {
        const t=teamName(e.c.S,i)+" "+m.sc[i];
        word(x,t,i?b:a,59,16,COLORS[i],3,Math.min(1,(margin-6)/nameWidth(t,16)));
      }
    } else if (p) word(x,"你 "+m.sc[p[10]]+" 分",b,58,17,CREAM,3);
    const rows = Math.ceil(m.b.length/2), gap = Math.min(36,(y-r*1.22-86)/rows);
    const count=[0,0];
    m.b.forEach((q,i)=>{
      const col=team?q[10]:i%2;
      const id = q[0], mine = id===me, out = q[6] || q[19], u = col ? b : a, v = 72+gap*(count[col]++ + .5);
      const width = Math.min(166,margin-12), c = team ? COLORS[q[10]] : mine ? GOLD : CREAM;
      const text = mine ? e.c.raw(id) : name(id);
      const size=Math.min(16,Math.floor(gap*.58)), layout=fitName(text,width-34,size,11);
      const score=q[22] ?? m.sc[q[10]];
      // 只重畫有變化的計分列，換款時一起釋放。
      const row=scores[i] || (scores[i]={canvas:document.createElement("canvas")});
      const canvas=row.canvas;
      if (row.layout!==layout || row.id!==id || row.score!==score || row.out!==out || row.gap!==gap || row.width!==width) {
        Object.assign(row,{layout,id,score,out,gap,width});
        canvas.width=Math.ceil((width+4)*2); canvas.height=Math.ceil((gap+2)*2);
        const ctx=canvas.getContext("2d");
        ctx.setTransform(2,0,0,2,canvas.width/2,canvas.height/2);
        box(ctx,-width/2,-gap*.44,width,gap*.88,6,mine?(team ? "#482216" : "#8d270f"):"#32140e",mine?2:1,mine?c:"#a56239");
        oval(ctx,-width/2+6,0,3.5,3.5,color(id));
        ctx.save(); ctx.translate(-6,0);
        ctx.scale(Math.min(1,(width-34)/layout.width),Math.min(1,(gap*.88-2)/layout.height));
        drawName(ctx,layout,0,0,out?"#d4b69e":c,INK);
        ctx.restore();
        word(ctx,String(score),width/2-13,0,15,team?c:GOLD);
      }
      x.drawImage(canvas,u-canvas.width/4,v-canvas.height/4,canvas.width/2,canvas.height/2);
    });
    if (!see && !m.end) {
      controls(x,a,b,y,r);
      if (hintT>0) word(x,hint,b,y-r-12,15,GOLD,3);
    }
  }
  return {
    off:[e.sess.on("w",apply),e.sess.on("back",()=>{ blur(); net.rejoin = true; })],
    end() {
      if (!see) for (const k in listeners) removeEventListener(k,listeners[k]);
      for (const row of scores) row.canvas.width=row.canvas.height=0;
      scores.length=0;
      if (mask) mask.width=mask.height=0;
    },
    step(x,dt,w,h) {
      // 終局時外框會放慢再停住，回饋仍照真實時間收完，不留在定格上。
      const clock=performance.now(), raw=clamp((clock-(seen??clock))/1000,0,.25);
      seen=clock; t+=dt; real+=raw; press=Math.max(0,press-raw); hintT-=dt;
      // 停格時震動照真實時間變小，時間到就歸零。
      if (fx.sh>0) {
        if (raw>dt) fx.sh*=.0008**(raw-dt);
        if (real-shookAt>SHAKE) fx.sh=0;
      }
      const dx = joy ? joy.dx : (keys.KeyD||0)-(keys.KeyA||0), dy = joy ? joy.dy : (keys.KeyS||0)-(keys.KeyW||0);
      const len = Math.hypot(dx,dy), strength = len && (!joy || joy.active) ? 1/len : 0;
      const ev = net.step(performance.now(),e.raw??dt,dx*strength,dy*strength);
      while (hits.length && t-hits[0].at>1.6) hits.shift();
      const m = net.latest?.end ? net.latest : net.frame || before;
      const crop = m.b.length<=3 && m.grid[0]==="1" ? 2*S : 0;
      const width=BW-2*crop, height=BH-2*crop;
      const z = h>w ? (w-20)/width : Math.min((h-25)/(height+(crop?22:82)),(w-216)/width);
      const top = h>w ? (h-BH*z)/2 : h-11-(BH-crop)*z;
      if (lastRound!==m.rd) { lastRound=m.rd; hintT=0; fx.p.length=fx.t.length=0; still=-1; fx.sh=0; }
      const began=effects(ev);
      if (began) still=real;
      else if (still>=0 && fx.stop>0) { still=real; for (const v of net.jets) v.life+=raw; }
      const back=still<0 ? 1 : clamp((real-still)/EASE,0,1);
      if (back===1 && still>=0) { still=-1; for (const p of Object.values(net.players)) p.still=null; }
      pattern ||= x.createPattern(fabric(),"repeat");
      x.fillStyle = pattern; x.fillRect(0,0,w,h);
      const [sx,sy] = fx.calm ? [0,0] : fx.off();
      x.save(); x.translate((w-BW*z)/2+sx,top+sy); x.scale(z,z);
      if (crop) { x.beginPath(); x.rect(crop,crop,width,height); x.clip(); }
      const scene=()=>arena(x,m,z,h>w ? crop : crop || ((hits.length?44:3)-top)/z,crop);
      if (still<0) scene(); else hold(back,scene);
      x.restore();
      if (hits.length) {
        const groups=new Map();
        for (const hit of hits) {
          const {by,id}=hit;
          if (!groups.has(by)) groups.set(by,{targets:[],points:0});
          const g=groups.get(by);
          if (by===me || id===me) g.hit=hit;
          g.targets.push(by===id?"自己":name(id));
          if (by!==id) g.points++;
        }
        const lines=[], pops=[];
        for (const [by,g] of groups) {
          lines.push(name(by)+(g.points?" +"+g.points:"")+" 噴到 "+g.targets.join("、"));
          // 跟我有關的那一行先放大再收回。
          pops.push(!g.hit || fx.calm ? 1 : 1+.4*Math.max(0,1-Math.max((t-g.hit.at)/.16,(real-g.hit.real)/.36)));
        }
        const cols=Math.ceil(lines.length/3), span=(w-(h>w?12:Math.max(168,(w-width*z)/2+86)))/cols;
        const dense=lines.length>2;
        lines.forEach((msg,i)=>{
          const row=Math.floor(i/cols), n=Math.min(cols,lines.length-row*cols);
          const size=dense?12:15, y=dense?10+row*13:13+row*17;
          word(x,msg,w/2+(i%cols-(n-1)/2)*span,(h>w?h-48:0)+y,size,row%2?CREAM:GOLD,3,Math.min(dense?1:pops[i],(span-6)/nameWidth(msg,size)));
        });
      }
      if (h>w) {
        // 直向觀戰的上下空位放戰況。
        const rows=Math.ceil(m.b.length/2), gap=Math.min(30,(top+crop*z-60)/rows);
        if (team) for (const i of [0,1]) {
          const teamText=teamName(e.c.S,i)+" "+m.sc[i];
          word(x,teamText,w*(i ? .81 : .19),26,16,COLORS[i],3,Math.min(1,(w*.33)/nameWidth(teamText,16)));
        }
        word(x,Math.ceil(m.l)+" 秒",w/2,26,20,GOLD);
        const count=[0,0];
        m.b.forEach((q,i)=>{
          const col=team?q[10]:i%2;
          const text=name(q[0])+"  "+(q[22] ?? m.sc[q[10]])+" 分"+(q[6]?"  暈":"");
          const layout=fitName(text,w/2-10,14);
          x.save(); x.translate(w*(col ? .75 : .25),44+gap*(count[col]++ + .5));
          x.scale(Math.min(1,(w/2-10)/layout.width),Math.min(1,(gap-2)/layout.height));
          drawName(x,layout,0,0,team?COLORS[col]:CREAM,INK);
          x.restore();
        });
      } else hud(x,w,h,m,z,width);
    }
  };
}
