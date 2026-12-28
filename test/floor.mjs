// node test/floor.mjs。虛擬時間，手機用遊戲內的同步程式。
import assert from "node:assert/strict";
import * as F from "../shared/floor.js";
import { Table, freshState } from "../shared/engine.js";
import { Live } from "../shared/live.js";
import { GAMES } from "../shared/games.js";
globalThis.document = {};
globalThis.matchMedia = () => ({ matches: false });
globalThis.addEventListener = () => {};
const { FloorSync } = await import("../js/floorview.js"), { rng } = await import("../js/fx.js");
const dt = 1 / 30, make = (n = 2) => F.newFloor(Array.from({ length:n }, (_,i) => ({ id:"p"+i, tm:i%2 })), false, 0, rng(27));
const tick = (w, n) => { while (n--) F.step(w,dt); };
const pos = (p,x,y=0) => Object.assign(p,{x,y});
function table(n,opt,seed=1) {
  const T = new Table(freshState("room")), rnd=rng(seed);
  T.rnd = k => Math.floor(rnd()*k);
  for(let i=0;i<n;i++) T.addPlayer("p"+i,"玩家"+i,[0,0]);
  T.act("p0","lob","floor"); T.act("p0","opt",opt);
  if(opt===2) for(let i=0;i<n;i++) T.act("p"+i,"side",i%2);
  T.act("p0","start"); return T;
}
{
  const w=make(), b=w.b.p0, t=F.tile(w.g,0,b.x,b.y);
  F.step(w,1.1); assert.equal(t.at,1.1); F.step(w,.079); assert.equal(b.z,0);
  // 80 毫秒後只等已經按下的跳躍，200 毫秒後才確定掉層。
  F.step(w,.001); assert.equal(b.z,0);
  const x=b.x;
  F.input(w,b.id,{k:"i",x:1}); F.step(w,.199); assert.equal(b.x,x);
  for(const s of [undefined,1000,1181,1379,999999]) F.input(w,b.id,{k:"jump",s});
  assert.equal(b.jumps,0); F.input(w,b.id,{k:"i",x:0});
  F.step(w,.001); assert.equal(b.z,1); for(let i=0;i<200 && !b.out;i++)tick(w,1); assert.equal(b.z,3);
}
{
  // 手機看到 1.081 秒就按，單程 120 毫秒，尚未送過移動封包。
  const w=make(), b=w.b.p0, sent=[], net=new FloorSync(b.id,m=>sent.push(m));
  const live=new Live({S:{g:{r:51}}}); live.kind="floor"; live.w=w;
  F.step(w,.961); net.push({at:51961,r:51,...F.snap(w)},1081);
  assert.equal(net.press("jump",1081),true);
  assert.equal(net.press("jump",1082),false);
  assert.equal(sent.length,1); assert(sent[0].s>=1001 && sent[0].s<=1180);
  F.step(w,.24); live.msg(b.id,sent[0]); F.step(w,.2);
  assert.equal(b.z,0); assert.equal(b.jumps,1); assert(b.air>w.t);
  assert(!w.ev.some(e=>e[0]==="fall" && e[1]===b.id));
}
for(const moving of [0,1]){
  const w=make(),[a,b]=w.list, net=new FloorSync(a.id,()=>false);
  pos(a,0);pos(b,76);net.push({at:0,...F.snap(w)},0);net.step(0,dt);
  assert.equal(net.press("push",0),false);assert.equal(net.press("jump",0),false);
  F.input(w,a.id,{k:"push"});F.input(w,b.id,{k:"i",x:moving});F.step(w,.05);
  net.push({at:50,...F.snap(w)},50);net.step(100,dt);
  assert.equal(net.hands.size,1);assert(!a.push);
  F.step(w,.06);assert.equal(a.push,1-moving);
  assert(w.ev.some(e=>e[0]===(moving?"miss":"hit")));
}
for (const type of [1,2,3]) {
  const w=make(3), b=w.b.p0, t=F.tile(w.g,0,b.x,b.y); t.type=type;
  if(type===3) t.hp=3;
  F.step(w,.01);
  if(type===1){
    assert(b.extra); F.input(w,b.id,{k:"jump"});tick(w,6);F.input(w,b.id,{k:"jump"});assert.equal(b.jumps,2);assert(!b.extra);
    tick(w,6);F.input(w,b.id,{k:"jump"});assert.equal(b.jumps,2);
  }
  if(type===2) assert(b.air>F.JUMP);
  if(type===3){assert.equal(t.hp,2);tick(w,14);assert.equal(t.hp,1);tick(w,14);assert.equal(t.hp,0);assert(t.at>1.34);}
}
{
  const w=make(), a=w.b.p0; pos(a,0);const t=F.tile(w.g,0,0,0);
  t.at=0; F.step(w,.079); F.input(w,a.id,{k:"jump"}); F.input(w,a.id,{k:"i",x:1,y:0});
  const over=F.tile(w.g,0,F.D,0);tick(w,16);assert.equal(a.z,0);assert.equal(over.at,over.end);
  assert.equal(F.tile(w.g,0,F.D*.499,0),t);assert.equal(F.tile(w.g,0,F.D*.501,0),over);
}
for(const rev of [true,false]){
  // 兩人在一格內先後出局，不能按照名單選贏家。
  const w=make(), [a,b]=w.list;
  for(const p of [a,b]){p.z=2;F.tile(w.g,2,p.x,p.y).at=0;}
  a.hole=.022;b.hole=.015;if(rev)w.list.reverse();F.step(w,dt);
  assert.equal(w.last,a.tm);assert.equal(b.out,.015);assert(!a.out);
  // 不同時間抵達的推掌依序生效。
  const v=make(3),[p,q,c]=v.list;
  pos(p,0);pos(q,64);pos(c,110);
  if(rev)v.list.reverse();
  F.input(v,p.id,{k:"push"}); F.input(v,q.id,{k:"push"});
  F.step(v,.065);F.step(v,.04);
  assert.deepEqual(v.ev.filter(e=>e[0]==="hit").map(e=>e[1]),[q.id,p.id]);
  assert(q.kick && c.kick);
  assert.deepEqual(v.ev.filter(e=>e[0]==="hit").map(e=>e[2]),[.088,.101]);
  const canceled=make(3),[early,late,other]=canceled.list;
  pos(early,0);pos(late,45);pos(other,110);
  F.input(canceled,late.id,{k:"push"}); // 先鎖定左邊
  pos(early,-18);pos(other,88);F.input(canceled,other.id,{k:"push"});
  if(rev)canceled.list.reverse();
  F.step(canceled,.1);assert.equal(late.push,0);assert.equal(other.push,1);
  const u=make(3),[left,right,center]=u.list;
  pos(left,0);pos(right,112);pos(center,64);
  if(rev)u.list.reverse();
  F.input(u,center.id,{k:"push"});F.input(u,right.id,{k:"push"});
  F.step(u,.1);assert.equal(center.push,1);assert.equal(right.push,1);
  // 互推同時命中，位移不能因名單而變。
  F.step(u,.24);assert.equal(Math.round(right.x),112+F.D);assert.equal(Math.round(center.x),64-F.D);
}
for(const left of [.06,.105]){
  const w=make(),[a,b]=w.list;pos(a,0);pos(b,60);
  w.left=left;F.input(w,a.id,{k:"push"});tick(w,6);
  assert.equal(a.push,+(left>.1));
}
{
  const w=make(3), b=w.b.p0; b.z=3;
  const t=w.g.tiles[0],q=w.g.tiles[1];
  F.input(w,b.id,{k:"trap",tile:t.i});assert(t.warn && t.at===1);
  F.input(w,b.id,{k:"trap",tile:q.i});assert(!q.warn);
  F.step(w,.99);assert(t.at>w.t);
  F.away(w,b.id,true,3.99); assert(!b.away); F.away(w,b.id,true,.01);assert(b.away);
  F.away(w,b.id,false,dt);assert(!b.away && b.z===3);
}
{
  const T=table(4,2), g=T.S.g; T.addPlayer("new","新手"); GAMES.floor.tick(T,g); assert(g.order.includes("new"));
  const L=new Live(T,m=>assert.equal(m.t,"w"),()=>{}); L.sync();clearInterval(L.tm);
  const w=L.w,b=w.b.p0;
  for(const x of [null,{},NaN,"3",Infinity,1e308]) for(const k of ["i","jump","push","trap"]) L.msg("p0",{k,r:g.r,rd:w.rd,x,y:x,n:x,l:x,tile:x,score:999,z:3});
  assert.equal(b.z,0);assert(w.sc.every(n=>!n));assert(!JSON.stringify(F.snap(w)).includes("null"));
  L.msg(b.id,{k:"i",r:g.r-1,rd:w.rd,x:-1}); L.msg(b.id,{k:"i",r:g.r,rd:0,x:-1});assert(b.mx>=0);
  T.lost("p0"); const loop=()=>{L.last=Date.now()-100;L.loop();};
  for(let i=0;i<39;i++)loop(); assert(!b.away);loop(); assert(b.away);
  T.addPlayer("p0","回來了");loop();assert(!b.away);
  for(const id of g.B)T.drop(id,true,true);for(let i=0;i<50 && L.w;i++)loop();
  assert.equal(g.ph,"end");assert.equal(g.winner,0);assert(!g.lose.length);L.stop();
}
for(const mode of ["team","duel"]) {
  const T=table(4,0);T.clear();for(const x of [["new"],["ready"],["mode",mode],["game","floor"],["go"]])T.act("p0","cup",x);
  const g=T.S.g;GAMES.floor.tick(T,g);const w=F.fromGame(g);
  assert.equal(w.list.length,mode==="duel"?2:4);
  w.sc=[2,0]; T.P(g.B[0]).bot=1;GAMES.floor.over(T,g,F.result(w));
  assert.equal(T.S.cup.pt[0],mode==="duel"?1:2);assert(T.P(g.B[0]).sips);
}
{
  const w=make(),[a,b]=w.list,net=new FloorSync(b.id,()=>{});
  pos(a,0);pos(b,72);
  const push=i=>net.push({at:i*1000*dt,...F.snap(w)},i*1000*dt);
  push(0);net.step(0,dt);F.input(w,a.id,{k:"push"});tick(w,10);push(10);
  let landed=false;
  for(let i=20;i<=36;i++){
    const events=net.step(i*500*dt,dt/2);
    if(!landed)assert.equal(net.players[b.id].x,72);
    if(events.some(e=>e[0]==="hit"))landed=true;
  }
  assert(landed);
  for(let i=11;i<56;i++){F.step(w,dt);push(i);}
  assert(!net.step(1900,dt).length);assert.equal(net.players[b.id].z,b.z);
  net.rejoin=true;F.step(w,dt);push(58);net.step(1940,dt);assert.equal(net.players[b.id].x,b.x);
}

// 最後一幀才接到推人，離場後不能改變結果。回算只看伺服器保存的軌跡。
{
  const w=make(),[a,b]=w.list; pos(a,0);pos(b,60); b.hs.length=0;
  F.input(w,b.id,{k:"i",x:1}); tick(w,5);
  assert(b.x>F.REACH);F.input(w,a.id,{k:"push",l:0});assert(!a.swing);
  F.input(w,a.id,{k:"push",l:150});assert(a.swing);F.away(w,b.id,true,4);tick(w,10);assert(!a.push);
  assert.equal(w.sc[a.tm],2);
}
// 站在預測位置時，必須先滑回已掉的洞才可播掉層。重連時不補播。
{
  const w=make(),[a,b]=w.list, c=new FloorSync(a.id,()=>{});
  const push=i=>c.push({at:i*1000*dt,...F.snap(w)},i*1000*dt);
  push(0); c.step(0,dt);
  c.P.warp(0,0);let count=0,z=0;
  for(let i=1;i<67;i++){
    F.step(w,dt);push(i);
    const ev=c.step(i*1000*dt,dt), p=c.players[a.id];
    for(const [k,id] of ev) if(k==="fall" && id===a.id){
      count++;const t=F.tile(c.g,0,p.x,p.y);assert(!t || t.at<=c.age);
    }
    assert(p.z>=z);z=p.z;
  }
  assert.equal(count,1);
  const v=make(), n=new FloorSync("tv",()=>{});
  n.push({at:0,...F.snap(v)},0); n.step(0,dt);
  tick(v,40);v.ev.length=0;n.push({at:1400,...F.snap(v)},1400);
  assert(!n.step(1400,dt).length);assert.equal(n.players[b.id].z,v.b[b.id].z);
}
{
  const T=table(4,0),g=T.S.g;
  GAMES.floor.tick(T,g);const L=new Live(T,()=>{},()=>{});L.sync();clearInterval(L.tm);
  for(const i of g.order)T.lost(i);
  for(let i=0;i<100&&L.w;i++){L.last=Date.now()-100;L.loop();}
  assert(g.void && !T.S.cnt.floor && !T.S.players.some(p=>p.rounds||p.wins||p.sips));L.stop();
}
// 兩支手機追逐互推。網路各自保序，含整批延遲、伺服器時鐘偏移及不固定的幀長。
function duel(one,jit,spike) {
  const r=rng(234), delay=()=>one-Math.log(1-r())*jit, q=[];
  let now=0, server=0, frame=0, hits=0, expected=0, far=0, jumps=0, frames=0;
  const w=make(), L=new Live({S:{g:{r:51}}});L.w=w;L.kind="floor";
  const phones=w.list.map((p,i)=>{
    const c={up:0,dn:0,next:0,id:p.id,foe:w.list[1-i].id};
    c.net=new FloorSync(p.id,m=>{c.up=Math.max(c.up,now+delay());q.push([c.up,()=>L.msg(p.id,m)]);});
    return c;
  });
  // 固定補磚以便連續測碰撞，移動、推人和回算仍用同一套規則。
  for(const t of w.g.tiles) {t.at=t.end=999;t.type=0;}
  for(;now<=108000;now++) {
    for(let i=0;i<q.length;) if(q[i][0]<=now) q.splice(i,1)[0][1]();else i++;
    if(now>=server) {
      const d=dt+(r()-.5)*.006;server+=d*1000;
      for(const b of w.list){const t=F.tile(w.g,b.z,b.x,b.y); if(t){t.at=999;t.hp=1;}}
      w.left=72;F.step(w,d);
      expected+=w.ev.filter(e=>e[0]==="hit").length*2;
      const data=JSON.stringify({at:now+51000,r:51,...F.snap(w)});
      for(const c of phones){
        c.dn=Math.max(c.dn,now+delay(),r()<spike/30?now+260:0);
        q.push([c.dn,()=>c.net.push(JSON.parse(data),now)]);
      }
    }
    if(now<frame) continue; frame+=1000/60;
    for(const c of phones) {
      const n=c.net;if(!n.P)continue;
      const p=n.players[c.id],o=n.players[c.foe],x=o.x,y=o.y;
      if(now>c.next) {
        c.next=now+85+r()*150;
        c.a=Math.atan2(o.y-p.y*1.35,o.x-p.x*1.35)+(r()-.5)*1.3;
      }
      if(now<106500 && n.target())n.press("push",now);
      const prev=p.hit,other=o.hit,ev=n.step(now,1/60,Math.cos(c.a),Math.sin(c.a));
      if(Math.hypot(o.x-x,o.y-y)>F.SPEED/60*3.2+9)jumps++;frames++;
      for(const [k,id,,s] of ev) if(k==="hit"){
        const target=n.players[id];hits++;
        if(!s || Math.hypot(target.x-s.x,target.y-s.y)>F.R+s.rad)far++;
      }
      assert.equal(+(prev!==p.hit)+ +(other!==o.hit),ev.filter(v=>v[0]==="hit").length);
    }
  }
  console.log("單程",one,"抖動",jit,"卡頓",spike,"接觸",hits,"未碰",far,"跳動",jumps,"/",frames);
  assert.equal(hits,expected);assert(hits>=30 && far/hits<.03 && frames>10000 && jumps/frames<.01);
}
for(const p of [[12,4,0],[30,18,0],[30,18,.25],[45,45,.25]])duel(...p);

let seed=963, total=0, games=0, seconds=0, flip=0, first=0, want=0, blue=0, teams=0, gap=0, min=99, max=0;
for(let map=0;map<3;map++)for(const opt of [0,1,2,3]){
  let time=0,rounds=0,pushes=0;
  for(let n=2;n<=12;n++){
    const T=table(n,opt,seed++), g=T.S.g; g.map=map; GAMES.floor.tick(T,g);
    const w=F.fromGame(g,rng(seed++)), team=opt===1||opt===2;
    assert.equal(w.team,team);assert.equal(w.list.length,team?Math.max(4,n+n%2):opt===3?Math.max(n,4):n);
    if(team) {
      assert.equal(w.list.filter(b=>b.tm===0).length,w.list.length/2);
      for(const b of w.list) assert(w.list.some(o=>o.tm!==b.tm && b.x===-o.x && b.y===-o.y));
    }
    if(opt===2)assert(g.A.every(id=>Number(id.slice(1))%2===0));
    for(const c of w.g.cells)assert.equal(F.tile(w.g,0,c.x,c.y).type,F.tile(w.g,0,-c.x,-c.y).type);
    let last=0,winner=-1;
    while(!F.done(w)&&w.t<1100){
      for(const b of w.list)F.bot(w,b.id,dt);
      F.step(w,dt);
      for(const b of w.list)assert(Number.isFinite(b.x+b.y+b.vx+b.vy)&&b.z>=0&&b.z<=3);
      for(const [k,id,at] of w.ev){
        assert(at>=last);gap=Math.max(gap,at-last);last=at;
        if(k==="hit")pushes++;
        if(k==="win"){
          if(w.rd===1)winner=id;
          const d=F.LIMIT-w.left;time+=d;rounds++;min=Math.min(min,d);max=Math.max(max,d);
        }
      }
      w.ev.length=0;
    }
    assert(F.done(w));if(!team&&w.list.length>4)assert(w.rd-(w.tie||0)<=3&&w.t<260,"太久");else assert.equal(Math.max(...w.sc),2);
    if(winner>=0 && winner!==w.last)flip++;
    if(team){blue+=+(w.last===0);teams++;}else{first+=+(w.last===0);want+=1/w.list.length;}
    const r=F.result(w);GAMES.floor.over(T,g,r);
    assert(!g.lose.some(id=>g.cpu[id]));
    const out=Math.min(...r.filter(b=>b.out).map(b=>b.out));
    assert.deepEqual(g.lose.slice().sort(),(team?w.last?g.A:g.B:r.filter(b=>b.out===out).map(b=>b.id)).slice().sort());
    total++;
  }
  console.log(F.MAPS[map],GAMES.floor.o[opt],rounds,"局，平均",(time/rounds).toFixed(1),"秒，推",pushes,"次");
  games+=rounds;seconds+=time;assert(pushes>0);
}
console.log(total,"場",games,"局，平均",(seconds/games).toFixed(1),"秒，範圍",min.toFixed(1),max.toFixed(1),"藍隊",blue,"/",teams,"首位",first,"預期",want.toFixed(1),"翻盤",flip,"最久空檔",gap.toFixed(2));
assert(seconds/games>=40 && seconds/games<=80 && max<=72 && flip>0 && gap<=5);
assert(Math.abs(blue/teams-.5)<.18 && Math.abs(first-want)<3*Math.sqrt(want));
