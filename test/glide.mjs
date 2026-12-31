// 固定方向錄製顯示座標。GLIDE_TRACE 指定逐格 CSV。
import assert from "node:assert/strict";
import { createWriteStream } from "node:fs";
import * as A from "../shared/arena.js";
import * as D from "../shared/dodge.js";
import * as F from "../shared/floor.js";
import * as T from "../shared/tank.js";
import * as S from "../shared/splash.js";
import * as G from "../shared/gun.js";
import * as H from "../shared/tag.js";
import * as C from "../shared/seat.js";
import * as U from "../shared/sumo.js";
import * as N from "../shared/snake.js";
import * as R from "../shared/race2.js";
import { Walker, Ring, Worm } from "../js/sync.js";
globalThis.document = { hidden:true };
globalThis.addEventListener = () => {};
globalThis.matchMedia = () => ({ matches:false });
const { DodgeSync } = await import("../js/dodgeview.js");
const { FloorSync } = await import("../js/floorview.js");
const { SplashSync } = await import("../js/splashview.js");
const { TankClient } = await import("../js/tankview.js");
const { RaceSync } = await import("../js/raceview.js");
const trace = process.env.GLIDE_TRACE && createWriteStream(process.env.GLIDE_TRACE);
trace?.write("game,fps,rtt,seed,frame,x,y,serverX,serverY,ackX,ackY,easeX,easeY,distance,reason\n");
const games = { dodge:D, brawl:A, tank:T, gun:G, splash:S, floor:F, sumo:U, tag:H, seat:C, snake:N, race2:R };
const list = ["a","b","c"].map((id,tm)=>({id,tm,f:"shrimp"}));
const failures = [];
function record(k, fps, rtt, seed, changes) {
  let state = seed;
  const rnd = () => (state = Math.imul(state,1664525)+1013904223 >>> 0)/4294967296;
  const mod = games[k], dt = 1/fps, ring = mod===U, race = mod===R, snake = mod===N;
  const w = ({
    dodge:()=>D.newDodge(list,false,0,rnd), brawl:()=>A.newWorld(list,false),
    gun:()=>G.newGun(list,{rnd}), tank:()=>T.newTank(list,{rnd}),
    floor:()=>F.newFloor(list,false,0,rnd), splash:()=>S.newSplash(list,false,0,rnd),
    sumo:()=>U.newRing(list,rnd), tag:()=>H.newTag(list,false,0,rnd),
    seat:()=>C.newSeat(list,false,0,rnd), snake:()=>N.newPit(["a","b","c"],false,rnd),
    race2:()=>R.newRace(list,{rnd})
  })[k]();
  const b = (w.b || w.s).a;
  if (snake) Object.assign(b,{x:600,y:850,hx:600,hy:850,a:0,want:0});
  else if (ring) Object.assign(b,{x:-120,y:0});
  else if (!race) Object.assign(b,{x:160,y:96});
  if (mod===T) { b.x=T.CELL; assert(b.x+T.SPEED*2.5+T.R<w.W); w.grid.fill(0); w.layout=w.grid.join(""); w.b.b.y=w.b.c.y=w.W-T.CELL; }
  if (mod===S) w.grid.fill(0);
  if (mod===F) w.g=F.board(0,40); // 直走不能走出盤外，手機在洞口會停步。
  if (race) { b.v=196; b.d=0; R.point(w.m,b.s,0,b); b.a=b.road; }
  let now=0, up=0, down=0, server=0, P, ackX=0, ackY=0, serverX=b.x, serverY=b.y;
  const delay = () => rtt ? Math.max(1,rtt/2+120*rnd()-60)+(rnd()<.03?rtt:0) : 0;
  const queue=[];
  function send(m) {
    if (!m) return;
    up=Math.max(up,now+delay());
    queue.push([up,()=>{
      if (ring) U.dash(w,"a",m.a,m.p,m.n);
      else if (snake) N.report(w,"a",m.a,m.X,m.Y,m.h);
      else if (race) R.input(w,"a",m);
      else A.setInput(w,"a",m.x,m.y,m.n);
    }]);
    return true;
  }
  const net = mod===T ? new TankClient("a") : mod===D ? new DodgeSync("a",false,0,send) :
    mod===F ? new FloorSync("a",send) : mod===S ? new SplashSync("a",0,send) :
    race ? new RaceSync("a",0,send) : ring ? new Ring("a") : snake ? new Worm() : null;
  function push(m) {
    const q=(m.b||m.s)[0];
    serverX=q[1]; serverY=q[2];
    const body=ring ? net.w?.b.a : P?.b;
    const x=body?.x, y=body?.y;
    if (snake) net.sync(q,now);
    else if (net) net.push(m,now);
    else { P ||= new Walker(q); P.ack(q,now); }
    if (net) P=net.P || net.walk || net;
    if (x!=null) {
      const next=ring ? net.w.b.a : P.b;
      ackX+=next.x-x; ackY+=next.y-y;
    }
  }
  const snap=()=>({at:100000+server,r:1,...(snake?N.snapPit(w):mod.snap(w))});
  push(snap());
  if (ring) { net.play.rtt=rtt; const m=net.dash(0,.65,0); assert(m); send(m); }
  let [x,y]=ring?net.at("a"):[P.x,P.y], last, stop=0, back=0, first=0, maxEase=0;
  const speed=ring ? U.V0+.65*(U.V1-U.V0) : race ? 196 : mod.SPEED || mod.SPD || A.SPEED;
  // 直線只跑移動核心，不產生陷落、撿物或攻擊。快照和手機仍走正式路徑。
  for (let i=1;i<=Math.floor(fps*(ring?1:2.5));i++) {
    const end=i*1000/fps;
    ackX=ackY=0;
    while (true) {
      queue.sort((a,b)=>a[0]-b[0]);
      const next=server+1000/30;
      if (Math.min(next,queue[0]?.[0] ?? Infinity)>end+1e-7) break;
      if (queue.length && queue[0][0]<=next) { now=queue[0][0]; queue.shift()[1](); continue; }
      now=server=next;
      if (ring) { U.step(w,U.DT); U.step(w,U.DT); }
      else if (snake) N.stepPit(w,1/30);
      else {
        w.t+=1/30; b.nt+=1/30;
        for (let j=0;j<4;j++) {
          if (mod===T) T.drive(b,1/120,w.grid);
          else if (mod===S) S.move(w,b,1/120,true);
          else if (race) R.drive(w.m,b,1/120);
          else if (mod===D || mod===F) mod.move(b,1/120);
          else A.walk(b,1/120);
        }
      }
      const m=snap();
      down=Math.max(down,now+delay()); queue.push([down,()=>push(m)]);
    }
    now=end;
    const ex=P.ex || 0, ey=P.ey || 0;
    let pos;
    if (ring) { net.step(dt,now); pos=net.at("a"); }
    else if (snake) { send(net.step(0,dt,now)); pos=[P.x,P.y]; }
    else if (mod===T) { net.frame(now,dt,1,0,send); pos=net.pos.a; }
    else if (net) { net.step(now,dt,race ? .02 : 1,0); pos=[net.players.a.x,net.players.a.y]; }
    else { send(P.step(1,0,now,dt)); pos=[P.x,P.y]; }
    const dx=pos[0]-x, dy=pos[1]-y, d=Math.hypot(dx,dy);
    assert(Number.isFinite(d),k);
    const forward=race?dx*Math.cos(net.players.a.a)+dy*Math.sin(net.players.a.a):dx;
    const unit=speed*dt, stalled=d<unit*.2 && !ring || d<1e-7;
    if (stalled) stop++;
    if (forward < -1e-7) back++;
    if (!first && forward>1e-7) first=i;
    if (last!=null) changes.push(Math.abs(d-last)/unit);
    const expected=ring ? speed*Math.exp(-U.FRIC*(i-1)*dt)*(1-Math.exp(-U.FRIC*dt))/U.FRIC : 0;
    const cx=ring ? dx-expected : (P.ex||0)-ex, cy=ring ? dy : (P.ey||0)-ey;
    maxEase=Math.max(maxEase,Math.hypot(cx,cy)/unit);
    const cause=stalled ? P.b?.stun ? "暈" : ring ? "固定步進" : race ? "播放時鐘" :
      P.b?.down ? "事件凍結" : Math.hypot(dx-cx,dy-cy)>=unit*.2 ? "對帳" : "未歸因" : forward<0 ? "倒退" : "";
    trace?.write([k,fps,rtt,seed,i,...pos,serverX,serverY,ackX,ackY,cx,cy,d,cause].join(",")+"\n");
    [x,y]=pos; last=d;
  }
  return {stop,back,first,maxEase};
}
for (const k in games) for (const fps of [20,60,120]) for (const rtt of [0,60,120,200]) {
  const changes=[], runs=[319,71,1234,816].map(seed=>record(k,fps,rtt,seed,changes));
  const p95=changes.sort((a,b)=>a-b)[Math.ceil(.95*changes.length)-1];
  const row={k,fps,rtt,n:changes.length+runs.length,stop:0,back:0,first:1,maxEase:0,p95};
  for (const r of runs) {
    row.stop+=r.stop; row.back+=r.back;
    row.first=Math.max(row.first,r.first||Infinity); row.maxEase=Math.max(row.maxEase,r.maxEase);
  }
  console.log(JSON.stringify(row));
  if (row.stop || row.back || row.first!==1 || row.maxEase>=.1 || rtt===120 && p95>=.15) failures.push(row);
}
// 重播 s133 的三張桌子。用對帳前後的兩段位移，區分牆面限速和補差。
function tables(rtt) {
  let seed=5, frames=0, wall=0, ack=0, other=0;
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const delay=()=>Math.max(1,rtt/2+120*rnd()-60)+(rnd()<.03?rtt:0);
  for (let map=0;map<3;map++) {
    const w=A.newWorld([{id:"me",f:"shrimp"},{id:"op",f:"chop"}],0,map);
    w.left=1e4;
    let P, prev, goal, drift=0, up=0, down=0, ts=0, tc=0, sx, sy, ax=0, ay=0;
    const q=[], late=[];
    for (let t=0;t<40000;t++) {
      for (let j=0;j<q.length;) {
        if (q[j][0]<=t) q.splice(j,1)[0][1](t);
        else j++;
      }
      if (t>=ts) {
        const ms=1000/30+(rnd()-.5)*6;
        ts+=ms;
        w.b.me.hp=w.b.op.hp=100; w.b.op.x=w.b.op.y=60;
        A.step(w,ms/1000);
        const b=A.snap(w).b[0];
        down=Math.max(down,t+delay());
        q.push([down,now=>{
          P ||= new Walker(b);
          const {x,y}=P.b;
          sx=b[1]; sy=b[2]; P.ack(b,now);
          ax+=P.b.x-x; ay+=P.b.y-y;
        }]);
      }
      if (t<tc) continue;
      tc+=1000/60;
      if (!P) continue;
      if (!goal || Math.hypot(goal[0]-P.x,goal[1]-P.y)<80 || t>goal[2]) {
        do goal=[100+rnd()*(A.W-200),100+rnd()*(A.H-200),t+4000];
        while (A.inWall(goal[0],goal[1],A.R+5));
      }
      drift=drift*.99+Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(6.283*rnd())*.06;
      late.push([t+200,Math.atan2(goal[1]-P.y,goal[0]-P.x)+drift*.4]);
      while (late.length>1 && late[1][0]<=t) late.shift();
      if (late[0][0]>t) continue;
      const a=late[0][1], {x,y}=P.b, {ex,ey}=P;
      const m=P.step(Math.cos(a),Math.sin(a),t,1/60);
      if (m) {
        up=Math.max(up,t+delay());
        q.push([up,()=>A.setInput(w,"me",m.x,m.y,m.n)]);
      }
      if (prev && t>1500) {
        frames++;
        const d=Math.hypot(P.x-prev[0],P.y-prev[1]), limit=A.SPEED*.2/60;
        let cause="";
        if (d<limit) {
          if (Math.hypot(P.b.x-x,P.b.y-y)>=limit) { ack++; cause="對帳"; }
          else if (A.inWall(x,y,A.R+4) || Math.min(x,y,A.W-x,A.H-y)<A.R+4) { wall++; cause="牆"; }
          else { other++; cause="未歸因"; }
        }
        trace?.write(["tables",60,rtt,map,t,P.x,P.y,sx,sy,ax,ay,P.ex-ex,P.ey-ey,d,cause].join(",")+"\n");
      }
      prev=[P.x,P.y]; ax=ay=0;
    }
  }
  console.log(JSON.stringify({k:"tables",rtt,frames,wall,ack,other}));
  if (wall+ack+other) failures.push({rtt,wall,ack,other});
}
let random=11;
Math.random=()=>(random=random*16807%2147483647)/2147483647;
for (const rtt of [60,120,200]) tables(rtt);
// 舊腳本的近垂直推桿、桌角與擦車。只改場景，不略掉慢格。
for (const fps of [20,60,120]) {
  A.use(0);
  for (const mode of ["brawl","direct"]) {
    const p=new Walker(["a",256,340]);
    p.b[mode]=true;
    for (let i=0;i<fps;i++) {
      const x=p.x, y=p.y;
      p.step(1,.04,1000*i/fps,1/fps);
      assert(Math.hypot(p.x-x,p.y-y)>.2*A.SPEED/fps,mode+" 貼桌停住");
      const dx=p.x-Math.max(290,Math.min(p.x,480)),dy=p.y-Math.max(300,Math.min(p.y,380));
      assert(Math.hypot(dx,dy)>=A.R-1e-6,"穿桌");
    }
    assert(p.x>290 && p.y>380,"沒有滑過桌角");
  }
  const grid=new Uint8Array(T.N*T.N);
  const tank=new Walker(["a",100,140],(b,dt)=>{
    T.drive(b,dt,grid);
    T.separate(b,176,175,grid);
  },1/120);
  tank.b.dir=0;
  for (let i=0;i<fps;i++) {
    const x=tank.x;
    tank.step(1,0,1000*i/fps,1/fps);
    assert(tank.x>x,"擦車停住");
  }
  assert(tank.x>210 && tank.y<140,"沒有擦身滑過");
  const p=new Walker(["a",720,100]);
  p.b.direct=true;
  const step=A.SPEED/fps;
  p.step(1,0,1000/fps,1/fps);
  const row=["a",p.x-300,p.y];
  row[11]=p.n; row[12]=1/fps;
  const x=p.x;
  p.ack(row,1000/fps);
  assert.equal(p.x,x,"收包跳位");
  p.step(1,0,2000/fps,1/fps);
  assert(p.x-x>step*.9 && p.x-x<step,"追帳超速或未收斂");
}
if (trace) await new Promise(done=>trace.end(done));
assert.deepEqual(failures,[]);
// 十車實跑，雙向各自抖動與丟包，包含起跑、甩尾、擦撞與衝線。
for (const rtt of [0,60,120,200]) {
  let frames=0, back=0, max=0, bumps=0, pad=0, water=0, lost=0, packets=0, far=0;
  for (const fps of [20,60,120]) for (const map of [0,1,2]) {
    let seed=711+map, now=0, prev;
    const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
    const w=R.newRace(Array.from({length:10},(_,i)=>({id:String(i)})),{map,circuit:true,rnd});
    const queue=[], seen=new Set();
    function defer(f) {
      packets++;
      if (rnd()<.03) { lost++; return; }
      queue.push([now+Math.max(0,rtt/2+rnd()*120-60),f]);
      queue.sort((a,b)=>a[0]-b[0]);
    }
    const net=new RaceSync("0",map,m=>defer(()=>R.input(w,"0",m)),true);
    net.chase=true;
    for(let tick=0;tick<=50*120;tick++) {
      now=tick*1000/120;
      while(queue.length && queue[0][0]<=now) queue.shift()[1]();
      if(tick%4===0 && !w.end) {
        for(const b of w.list) if(b.id!=="0") R.bot(w,b.id,1/30);
        R.step(w,1/30);
        const m={r:1,at:now,...R.snap(w)};
        defer(()=>net.push(m,now));
      }
      if(tick%(120/fps) || !net.P) continue;
      const car=net.P.b;
      const turn=Math.max(-1,Math.min(1,car.curve*180-car.d/105+.44*Math.sin(now*.003)));
      if(net.fuel>=100) net.gas(now);
      const events=net.step(now,1/fps,turn,1), p=net.players["0"];
      if(prev) {
        const dx=p.x-prev[0], dy=p.y-prev[1];
        max=Math.max(max,Math.hypot(dx,dy));frames++;
        if(dx*Math.cos(p.a)+dy*Math.sin(p.a)<-1e-7) back++;
      }
      prev=p.pos;
      for(const v of events) {
        if(v[0]==="bump" && (v[1]==="0" || v[2]==="0")) {
          const o=net.players[v[1]==="0"?v[2]:v[1]];
          if(Math.hypot(p.x-o.x,p.y-o.y)>2*R.R) far++;
          bumps++;
        }
        if(v[1]!=="0" || !["water","pad"].includes(v[0])) continue;
        const mark=w.m.spots.find(u=>u.x===v[3] && u.y===v[4]);
        if(!R.onMark(p,mark)) far++;
        assert(!seen.has(mark)); seen.add(mark);
        if(v[0]==="pad") pad++; else water++;
      }
    }
  }
  console.log(JSON.stringify({rtt,frames,max,back,bumps,pad,water,far,lost,packets}));
  assert(max<=13 && !back && !far && water && pad && bumps);
}

// 先壓到，再收到舊快照，最後分別模擬裁判確認和漏過。
for (const kind of ["water","pad"]) for (const hit of [true,false]) {
  const w=R.newRace(list,{circuit:true}), b=w.b.a, spot=w.m.spots.find(p=>p.k===kind);
  const net=new RaceSync("a",0,()=>{},true);
  function frame(t,s,d) {
    Object.assign(b,{s,d,v:196}); R.point(w.m,s,d,b); b.a=b.road;
    return {r:1,at:t,...R.snap(w)};
  }
  const d=kind==="pad"?10:-55;
  net.push(frame(0,spot.s-65,d),0);
  const events=net.step(0,1/60);
  assert.equal(events.filter(v=>v[0]===kind).length,1);
  const p=net.players.a, speed=p.q[4];
  assert(R.onMark(p,spot));
  assert(kind==="pad"?speed>=243:speed<196);
  net.push(frame(33,spot.s-64,d),33);
  assert.equal(net.P.b.v,speed);
  let prev=p.pos;
  for(let i=1;i<=90;i++){
    const t=33+i*1000/60;
    if(i%2===0){
      const m=frame(t,spot.s-62+i*196/60,hit?d:d+75);
      if(hit && i===2) m.e.push([kind,"a",0,spot.x,spot.y]);
      if(hit && i<26) m.b[0][kind==="pad"?16:19]=.5-i/60;
      net.push(m,t);
    }
    assert(!net.step(t,1/60).some(v=>v[0]===kind));
    const dx=p.x-prev[0],dy=p.y-prev[1];
    assert(dx>=0 && Math.hypot(dx,dy)<=13);
    prev=p.pos;
  }
  assert(!net.prediction && !p.q[16] && !p.q[19]);
  assert(Math.abs(p.q[4]-196)<.01);
}
for(const side of [-1,1]) for(const gap of [50,57]){
  const w=R.newRace(list,{circuit:true}), net=new RaceSync("a",0,()=>{},true);
  for(const b of w.list){
    b.s=100; b.d=b===w.b.a?0:side*gap;
    R.point(w.m,b.s,b.d,b); b.a=b.road;
  }
  w.ev.push(["bump","b","a"]);
  net.push({r:1,at:0,...R.snap(w)},0);
  const events=net.step(100,0);
  assert.equal(events.some(v=>v[0]==="bump"),gap===50);
  const move=net.players.a.y-w.b.a.y;
  assert(gap===50?move*side<0 && Math.abs(move)<=8:move===0);
}
