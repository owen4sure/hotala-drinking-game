import { move } from "./lib/play.mjs";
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
  if (n===2) {
    assert(!T.act("p0","lob","floor"));
    // 舊桌的雙人局仍走完原本的物理、隊分與結算測試。
    T.S.opt.floor=opt;
    if(opt===2) T.S.side={p0:0,p1:1};
    T.begin("floor"); assert(T.S.idleUntil); return T;
  }
  T.act("p0","lob","floor"); T.act("p0","opt",opt);
  if(opt===2) for(let i=0;i<n;i++) T.act("p"+i,"side",i%2);
  T.act("p0","start"); assert(T.S.idleUntil); return T;
}
{
  const w=make(), b=w.b.p0, t=F.tile(w.g,0,b.x,b.y);
  F.step(w,1.1); assert.equal(t.at,1.1); F.step(w,.079); assert.equal(b.z,0);
  // 80 毫秒後只等已經按下的跳躍，200 毫秒後才確定掉落。
  F.step(w,.001); assert.equal(b.z,0);
  const x=b.x;
  F.input(w,b.id,{k:"i",x:1}); F.step(w,.199); assert.equal(b.x,x);
  for(const s of [undefined,1000,1181,1379,999999]) F.input(w,b.id,{k:"jump",s});
  assert.equal(b.jumps,0); F.input(w,b.id,{k:"i",x:0});
  F.step(w,.001); assert.equal(b.falls,1);assert(b.fall);tick(w,30);
  assert(!b.fall && b.safe && F.tile(w.g,0,b.x,b.y).at>w.t);
  F.input(w,"p1",{k:"i",x:1}); tick(w,2); F.input(w,"p1",{k:"i",x:0});
  while(w.t+dt<t.at+F.RECOVER) tick(w,1); assert.equal(t.at,1.1); tick(w,1);assert.equal(t.at,t.end);assert.equal(w.g.len,w.g.tiles.length);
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
// 同層接觸才互推。舊手機的推、拆封包不改變場地。
for(const rev of [true,false]) for (const [dx,dy,hit] of [[48,0,true],[48.01,0,false],[0,48,true],[0,48.01,false],[34,34,false],[33,34,true]]) {
  const w=make(),[a,b]=w.list;
  pos(a,0);pos(b,dx,dy);if(rev)w.list.reverse();
  F.input(w,a.id,{k:"push"}); F.step(w,dt);
  assert.equal(w.ev.some(e=>e[0]==="hit"),hit);
  assert.equal(!!a.kick,hit);assert.equal(!!b.kick,hit);
  if(hit) {
    assert(Math.hypot(b.x-a.x,b.y-a.y)>2*F.R);
    assert(Math.abs(a.vx+b.vx)+Math.abs(a.vy+b.vy)<.001);
  }
}
for (const state of ["air","fall","away","z"]) {
  const w=make(),[a,b]=w.list;
  pos(a,0);pos(b,40);b[state]=1;F.step(w,dt);
  assert(!a.kick && !b.kick);
}
{
  const w=make(),[a,b]=w.list, net=new FloorSync(a.id,()=>false);
  pos(a,0);pos(b,40);net.push({at:0,...F.snap(w)},0);net.step(0,dt);
  assert.equal(net.press("jump",0),false);
  F.input(w,a.id,{k:"jump"});tick(w,6);F.input(w,a.id,{k:"jump"});
  assert.equal(a.jumps,1);assert(!b.kick);
  assert.equal(w.g.tiles.filter(t=>t.at<t.end).length,1);
}
{
  const w=make(), a=w.b.p0; pos(a,0);const t=F.tile(w.g,0,0,0);
  t.at=0; F.step(w,.079); F.input(w,a.id,{k:"jump"}); F.input(w,a.id,{k:"i",x:1,y:0});
  const over=F.tile(w.g,0,F.D,0);tick(w,13);assert.equal(a.z,0);assert.equal(over.at,over.end);
  tick(w,3);assert(Math.abs(over.at-(.079+F.JUMP+F.HOLD))<1e-6);
  assert.equal(F.tile(w.g,0,F.D*.499,0),t);assert.equal(F.tile(w.g,0,F.D*.501,0),over);
}
{
  const w=make(), [a,b]=w.list;pos(a,0);pos(b,-200);
  F.input(w,a.id,{k:"i",x:1,y:0});F.input(w,a.id,{k:"jump"});
  F.input(w,a.id,{k:"i",x:0,y:-1});tick(w,17);
  assert(Math.abs(a.x-F.JUMP*.42*F.SPEED)<.01 && Math.abs(a.y+(17*dt-.42*F.JUMP)*F.SPEED)<.01);
  F.input(w,a.id,{k:"jump"});F.input(w,a.id,{k:"jump"});
  tick(w,8);assert.equal(a.jumps,2);assert(a.y<0);
}
for(const rev of [true,false]){
  // 同格掉落兩人都記一次，繼續到時間到。
  const w=make(), [a,b]=w.list;
  for(const p of [a,b]) F.tile(w.g,0,p.x,p.y).at=0;
  a.hole=.022;b.hole=.015;if(rev)w.list.reverse();F.step(w,dt);
  assert.equal(a.falls,1);assert.equal(b.falls,1);assert.equal(w.phase,"play");
  w.left=dt; F.step(w,dt);assert.equal(w.phase,"end");
  F.step(w,1.99);assert(!F.done(w));F.step(w,.02);assert(F.done(w));assert.equal(w.rd,1);
}
{
  const T=table(4,0), g=T.S.g; GAMES.floor.tick(T,g); const w=F.fromGame(g);
  tick(w,1262);
  assert(F.done(w));assert.equal(w.rd,1);assert.equal(w.last,-1);
  GAMES.floor.over(T,g,F.result(w));assert.deepEqual(g.lose,[]);
}
{
  const w=make(3), b=w.b.p0; b.fall=1;
  const t=w.g.tiles[0];F.input(w,b.id,{k:"trap",tile:t.i});assert.equal(t.at,t.end);
  F.away(w,b.id,true,3.99); assert(!b.away); F.away(w,b.id,true,.01);assert(!b.away && b.fall);
  F.away(w,b.id,false,dt);assert(!b.away && b.fall);
}
{
  const T=table(4,2), g=T.S.g; T.addPlayer("new","新手"); GAMES.floor.tick(T,g); assert(!g.order.includes("new") && T.S.bench.includes("new"));
  const L=new Live(T,m=>assert.equal(m.t,"w"),()=>{}); L.sync();clearInterval(L.tm);
  const w=L.w,b=w.b.p0;
  for(const x of [null,{},NaN,"3",Infinity,1e308]) for(const k of ["i","jump","push","trap"]) L.msg("p0",{k,r:g.r,rd:w.rd,x,y:x,n:x,l:x,tile:x,score:999,z:3});
  assert.equal(b.z,0);assert(w.sc.every(n=>!n));assert(!JSON.stringify(F.snap(w)).includes("null"));
  L.msg(b.id,{k:"i",r:g.r-1,rd:w.rd,x:-1}); L.msg(b.id,{k:"i",r:g.r,rd:0,x:-1});assert(b.mx>=0);
  T.lost("p0"); const loop=()=>{L.last=Date.now()-100;L.loop();};
  for(let i=0;i<40;i++){loop();assert(w.b.p0===b && !L.auto.has("p0"));}
  T.addPlayer("p0","回來了");loop();assert(w.b.p0===b && !b.away && !L.auto.has("p0"));
  for(const id of g.B)T.drop(id,true,true);for(let i=0;i<50 && L.w;i++)loop();
  assert.equal(g.ph,"end");assert.equal(g.winner,0);assert.deepEqual(g.lose,g.B);assert(g.forfeit && g.B.every(id=>T.P(id).sips===1 && g.tab.some(b=>b.id===id)));L.stop();
}
{
  const T=new Table(freshState("room"));
  for(const id of ["a","b"]) T.addPlayer(id,id);
  assert(!T.can("floor") && !T.act("a","lob","floor"));
  T.addPlayer("c","丙"); assert(T.can("floor"));
  const w=make(3);
  for(let i=0;i<18;i++){F.input(w,"p0",{k:"jump"});tick(w,20);}
  assert(w.b.p0.jumps>2 && F.done(w) && w.b.p0.falls>0);
  assert.deepEqual(F.result(w).brief,["p1","p2"]);
  const v=make(3);
  for(let i=0;i<2;i++){F.input(v,"p1",{k:"jump"});tick(v,18);}
  assert.equal(v.b.p1.jumps,2);
  assert.deepEqual(F.result(v).brief,["p0","p2"]);
  F.input(v,"p2",{k:"i",x:1,y:0});tick(v,1);
  assert.deepEqual(F.result(v).brief,["p0"]);
  const u=make(3);
  for(let i=0;i<240;i++){
    if(i%18===0) for(const b of u.list) F.input(u,b.id,{k:"jump"});
    tick(u,1);
  }
  assert.equal(u.phase,"end");assert(Math.abs(u.t-8)<1e-6);
  assert(u.g.len<F.board(0,4).len/2);
}
{
  const T=table(4,0),g=T.S.g;
  GAMES.floor.tick(T,g);
  const frames=[];
  const L=new Live(T,m=>frames.push(m),()=>{});L.sync();clearInterval(L.tm);
  tick(L.w,180);
  for(const id of ["p1","p2","p3"]) T.withdraw(id);
  assert.equal(g.ph,"play");assert.equal(L.w.phase,"end");
  F.step(L.w,1.99);assert(!F.done(L.w));
  assert.equal(frames[0].finishR,undefined);assert.equal(L.frame().lose,undefined);
  L.last=Date.now()-30;L.loop();
  assert.equal(g.ph,"end");assert.equal(g.lastHere,"p0");
  assert.deepEqual(frames[frames.length-1].lose,g.lose);
}
// 全桌停走八秒後，最後一格鎖滿兩秒。
{
  const T=table(4,0),g=T.S.g;
  GAMES.floor.tick(T,g);
  let frame;
  const L=new Live(T,m=>frame=m,()=>{});L.sync();clearInterval(L.tm);
  const w=L.w;
  for(const id of ["p0","p1","p2"]) L.msg(id,{k:"jump",r:g.r,rd:w.rd});
  tick(w,240);
  assert.equal(w.phase,"end");assert(Math.abs(w.t-8)<1e-6);
  assert.equal(L.frame().finishR,undefined);
  F.step(w,1.99);
  assert(!T.act("p0","next","all",g.r));
  L.msg("p3",{k:"jump",r:g.r,rd:w.rd});
  L.finish();assert.equal(g.ph,"play");assert(!T.S.sip);
  L.last=Date.now()-20;L.loop();
  assert.equal(g.ph,"end");assert.deepEqual(g.lose,["p3"]);
  assert.deepEqual(frame.lose,g.lose);assert.equal(T.P("p3").sips,1);
}
for(const mode of ["team","duel"]) {
  const T=table(4,0);T.clear();for(const x of [["new"],["ready"],["mode",mode],["game","floor"],["go"]])T.act("p0","cup",x);
  if(mode==="duel"){
    assert.notEqual(T.S.game,"floor");
    T.S.cup.k="floor"; T.begin("floor");
  }
  const g=T.S.g;GAMES.floor.tick(T,g);const w=F.fromGame(g);
  assert.equal(w.list.length,mode==="duel"?2:4);
  move(T,g.A[0]); w.b[g.B[0]].falls=1; w.sc=[0,-1]; T.P(g.B[0]).bot=1;GAMES.floor.over(T,g,F.result(w));
  assert.equal(T.S.cup.pt[0],mode==="duel"?1:2);assert.equal(T.P(g.B[0]).sips,0);
}
{
  const w=make(),[a,b]=w.list,net=new FloorSync(b.id,()=>{});
  pos(a,0);pos(b,2*F.R+1);
  const push=i=>net.push({at:i*1000*dt,...F.snap(w)},i*1000*dt);
  push(0);net.step(0,dt);F.input(w,a.id,{k:"i",x:1});tick(w,10);push(10);
  let landed=false;
  for(let i=20;i<=36;i++){
    const events=net.step(i*500*dt,dt/2);
    if(events.some(e=>e[0]==="hit")) {
      const p=net.players[a.id],o=net.players[b.id];
      assert(Math.hypot(p.x-o.x,p.y-o.y)<=2*F.R);
      landed=true;
    }
  }
  assert(landed);
  for(let i=11;i<56;i++){F.step(w,dt);push(i);}
  assert(!net.step(1900,dt).length);assert.equal(net.players[b.id].z,b.z);
  net.rejoin=true;F.step(w,dt);push(58);net.step(1940,dt);assert(Math.abs(net.players[b.id].x-b.x)<=.0005);
}

// 離席仍在場，不能直接淘汰。
{
  const w=make(),[a,b]=w.list;pos(a,0);pos(b,47);
  F.away(w,b.id,true,4);tick(w,10);assert.equal(w.phase,"play");assert(F.result(w).some(r=>r.id===b.id));
}
// 站在預測位置時，必須先滑回已掉的洞才可播掉落。重連時不補播。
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
  assert(T.S.waitBack);const until=T.S.waitBack.until;
  T.now=()=>until-1; T.pump(); assert(!g.void);
  T.now=()=>until; T.pump();
  for(let i=0;i<700&&L.w;i++){L.last=Date.now()-100;L.loop();}
  assert.equal(g.ph,"end"); assert(!T.S.waitBack); assert.equal(g.order.length,4);assert.deepEqual(g.tab,[]);
  assert(g.void && !T.S.sip && T.S.players.every(p=>!p.wins && !p.sips));L.stop();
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
  // 固定補磚以便連續測碰撞，移動和碰撞仍用同一套規則。
  for(const t of w.g.tiles) t.at=t.end=999;
  for(;now<=109000;now++) {
    for(let i=0;i<q.length;) if(q[i][0]<=now) q.splice(i,1)[0][1]();else i++;
    if(now>=server && now<=108000) {
      const d=dt+(r()-.5)*.006;server+=d*1000;
      for(const b of w.list){const t=F.tile(w.g,b.z,b.x,b.y); if(t)t.at=999;}
      w.left=F.LIMIT;F.step(w,d);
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
      const prev=p.hit,other=o.hit,ev=n.step(now,1/60,Math.cos(c.a),Math.sin(c.a));
      if(Math.hypot(o.x-x,o.y-y)>F.SPEED/60*3.2+9)jumps++;frames++;
      for(const [k] of ev) if(k==="hit"){
        hits++;
        if(Math.hypot(o.x-p.x,o.y-p.y)>2*F.R)far++;
      }
      assert.equal(+(prev!==p.hit)+ +(other!==o.hit),ev.filter(v=>v[0]==="hit").length*2);
    }
  }
  console.log("單程",one,"抖動",jit,"卡頓",spike,"接觸",hits,"未碰",far,"跳動",jumps,"/",frames);
  assert.equal(hits,expected);assert(hits>=30 && far===0 && frames>10000 && jumps/frames<.01);
}
for(const p of [[12,4,0],[30,18,0],[30,18,.25],[45,45,.25]])duel(...p);

let seed=963, total=0, games=0, seconds=0, first=0, want=0, blue=0, teams=0, gap=0, min=99, max=0;
for(let map=0;map<3;map++)for(const opt of [0,1,2,3]){
  let time=0,rounds=0,pushes=0;
  for(let n=2;n<=12;n++){
    const T=table(n,opt,seed++), g=T.S.g; g.map=map; GAMES.floor.tick(T,g);
    const w=F.fromGame(g,rng(seed++)), team=(opt===1||opt===2) && n%2===0;
    assert.equal(w.team,team);assert.equal(w.list.length,n);
    if(team) {
      assert.equal(w.list.filter(b=>b.tm===0).length,g.A.length);
      assert.equal(Math.abs(g.A.length-g.B.length),n%2);
      const paired=w.list.filter(b=>w.list.some(o=>o.tm!==b.tm && b.x===-o.x && b.y===-o.y));
      assert.equal(paired.length,n-n%2);
    }
    if(opt===2 && team)assert(g.A.every(id=>Number(id.slice(1))%2===0));
    let last=0;
    while(!F.done(w)&&w.t<F.LIMIT+3){
      for(const b of w.list)F.bot(w,b.id,dt);
      F.step(w,dt);
      for(const b of w.list)assert(Number.isFinite(b.x+b.y+b.vx+b.vy)&&b.z>=0&&b.z<=3);
      for(const [k,id,at] of w.ev){
        assert(at>=last);gap=Math.max(gap,at-last);last=at;
        if(k==="hit")pushes++;
        if(k==="win"){
          const d=F.LIMIT-w.left;time+=d;rounds++;min=Math.min(min,d);max=Math.max(max,d);
        }
      }
      w.ev.length=0;
    }
    assert(F.done(w));assert.equal(w.rd,1);assert(w.t<=F.LIMIT+2.1);
    assert.equal(-w.sc.reduce((a,b)=>a+b),w.list.reduce((v,b)=>v+b.falls,0));
    if(team){blue+=+(w.last===0);teams++;}else{first+=+(w.last===0);want+=1/w.list.length;}
    const r=F.result(w);move(T);GAMES.floor.over(T,g,r);
    assert(!g.lose.some(id=>g.cpu[id]));
    const sc=w.sc, low=Math.min(...sc);
    const expected=low===Math.max(...sc)?[]:r.filter(b=>sc[b.tm]===low).map(b=>b.id);
    assert.deepEqual(g.lose.slice().sort(),expected.sort());
    total++;
  }
  console.log(F.MAPS[map],GAMES.floor.o[opt] || "舊選項回個人",rounds,"局，平均",(time/rounds).toFixed(1),"秒，推",pushes,"次");
  games+=rounds;seconds+=time;assert(pushes>0);
}
console.log(total,"場",games,"局，平均",(seconds/games).toFixed(1),"秒，範圍",min.toFixed(1),max.toFixed(1),"藍隊",blue,"/",teams,"首位",first,"預期",want.toFixed(1),"最久空檔",gap.toFixed(2));
assert(seconds/games>=40 && seconds/games<=80 && max<=F.LIMIT && total===games && gap<=5);
assert(Math.abs(blue/teams-.5)<.18 && Math.abs(first-want)<3*Math.sqrt(want));

{
  const T=table(4,0),g=T.S.g;
  GAMES.floor.tick(T,g);
  const L=new Live(T,()=>{},()=>{});L.sync();clearInterval(L.tm);
  const w=L.w, b=w.b.p0;
  T.lost(b.id);
  for(let i=0;i<90;i++){L.presence(dt);F.step(w,dt);}
  assert(b.falls>0 && F.result(w).some(x=>x.id===b.id && x.falls===b.falls));
  w.left=dt;F.step(w,dt);
  assert.equal(w.phase,"end");
  const frame=L.frame(),before=JSON.stringify(w.b.p1);
  for(const k of ["i","jump","halt"]) L.msg("p1",{k,x:1,n:9,r:g.r,rd:w.rd});
  assert.equal(JSON.stringify(w.b.p1),before);
  assert(!L.played.has("p1"));
  F.step(w,1.99);L.finish();assert.equal(g.ph,"play");
  F.step(w,.01+1e-8);L.finish();assert.equal(g.ph,"end");
  assert.deepEqual(g.lose,frame.lose);
}

// 單指換鍵、回推與格邊碰撞。
{
  const {thumb}=await import("../js/arcade.js"), on={}, actions=[];
  const pad=thumb({W:553,H:343,c:{},el:{getBoundingClientRect:()=>({left:0,top:0})},
    on:(k,f)=>on[k]=f,live:()=>true},(...dir)=>actions.push(dir),()=>{});
  const finger=(type,x,y)=>on[type]({type,pointerId:1,clientX:x,clientY:y,preventDefault(){}});
  finger("pointerdown",82,231);finger("pointermove",210,319);
  finger("pointermove",82,298);assert.deepEqual(pad.step(),[0,1]);
  finger("pointermove",32,231);assert.deepEqual(pad.step(),[-1,0]);
  finger("pointerup",32,231);finger("pointerdown",491,278);
  assert.deepEqual(actions,[[-1,0]]);
  for(const delay of [.12,.6,.61]){
    const w=make(), [a,b]=w.list;
    pos(a,0);pos(b,-160);
    F.input(w,a.id,{k:"i",x:1,y:0});F.step(w,.05);
    F.input(w,a.id,{k:"i",x:0,y:0});F.step(w,delay);
    const x=a.x;F.input(w,a.id,{k:"jump"});F.step(w,F.JUMP);
    assert(Math.abs(a.x-x-(delay>.6?0:F.SPEED*F.JUMP))<.001);
  }
  const w=make(),[a,b]=w.list;
  pos(a,0);pos(b,2*F.R);
  F.input(w,a.id,{k:"i",x:1,y:0});F.step(w,.18);
  assert.equal(w.ev.find(v=>v[0]==="hit")[9],a.id);
  assert(b.x-2*F.R>F.D && a.x> -F.D/4);
}
{
  for(const map of [0,1,2]) for(const n of [2,3,4,6,10,12]){
    const w=F.newFloor(Array.from({length:n},(_,i)=>({id:"p"+i})),false,map,rng(81));
    const width=F.snap(w).b[0].length;
    for(const t of w.g.tiles)t.at=0;
    F.step(w,.28);const a=w.b.p0,x=a.x;
    const falling=F.snap(w).b[0];
    assert.equal(falling.length,width);assert.equal(falling[22],F.cell(w.g,x,a.y).i);
    assert.equal(a.falls,1);F.step(w,F.FREEZE);assert.equal(a.x,x);
    assert(a.fall);F.step(w,F.DROP-F.FREEZE);
    for(const b of w.list){
      const t=F.tile(w.g,0,b.x,b.y);
      assert.equal(t.at,t.end);assert(t.c.near.filter(i=>w.g.tiles[i].at===w.g.tiles[i].end).length>=4);
    }
    const revived=F.snap(w).b[0];
    assert.equal(revived.length,width);assert.equal(revived[21],2.28);
    F.step(w,.999);assert(a.safe);assert.equal(a.falls,1);
    const t=F.tile(w.g,0,a.x,a.y);assert.equal(t.at,t.end);
    F.step(w,.002);assert(!a.safe);assert(t.at<t.end);
  }
}
