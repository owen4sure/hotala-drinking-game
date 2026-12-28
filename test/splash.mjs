// 全部用虛擬時間。加 --log 可讀第一場六人分隊的完整事件。
import assert from "node:assert/strict";
import * as G from "../shared/splash.js";
import { Table, freshState } from "../shared/engine.js";
import { Live } from "../shared/live.js";
import { GAMES } from "../shared/games.js";
globalThis.document = { hidden: true };
globalThis.matchMedia = () => ({ matches: false });
globalThis.addEventListener = () => {};
const { SplashSync } = await import("../js/splashview.js"), { rng } = await import("../js/fx.js");
const dt = 1/30, fire = (w,b) => G.input(w,b.id,{k:"f"});
const place = (b,i) => Object.assign(b,{x:G.X(i),y:G.Y(i)});
function field(n=2, team=false, map=0) {
  const w = G.newSplash(Array.from({length:n},(_,i)=>({id:"p"+i,tm:i%2})),team,map,rng(23));
  w.grid.fill(0); w.list.forEach((b,i)=>place(b,i*13)); w.ev.length=0; return w;
}
function run(w,t) { for (;t>1e-7;t-=dt) G.step(w,Math.min(t,dt)); }
function party(n,opt,seed=1) {
  const T = new Table(freshState("room")), random = rng(seed);
  T.rnd = n => Math.floor(random()*n);
  for (let i=0;i<n;i++) T.addPlayer("p"+i,"玩家"+i,[0,0]);
  T.act("p0","lob","splash"); T.act("p0","opt",opt);
  if (opt===2) for (let i=0;i<n;i++) T.act("p"+i,"side",i%2);
  T.act("p0","start"); return T;
}
for (let m=0;m<3;m++) {
  const g=G.board(m); assert.equal(g.length,143);
  g.forEach((v,i)=>{assert.equal(v,g[142-i]);assert.equal(v,g[i+12-2*(i%13)]);});
}
{
  const w=field(),[a,b]=w.list;
  place(a,70); place(b,72); fire(w,a); place(a,55); w.grid[69]=1; w.grid[57]=2; w.grid[83]=3;
  run(w,2.399); assert(!b.bubble); run(w,.001); assert.equal(b.bubble,5);
  assert.deepEqual(w.ev.find(v=>v[0]==="jet")[2].sort((a,b)=>a-b),[57,70,71,72,83]);
  assert(!w.grid[57] && !w.grid[83] && w.grid[69]===1);
  for(let i=0;i<9;i++){fire(w,b);run(w,.1);} assert(!b.bubble && b.escapes===1);
}
{
  const w=field(3),[a,b,c]=w.list;
  place(a,70); fire(w,a); place(a,42); run(w,1);
  place(b,72); fire(w,b); place(b,80); place(c,74); c.x=10*64;
  run(w,1.4); assert(!w.balls.length && !c.bubble && w.ev.filter(v=>v[0]==="jet").length===2,"中心已離開");
}
for (const rev of [true,false]) for (const who of [0,1]) {
  const w=field(4,true), [a,b,c]=w.list;
  place(c,71); c.bubble=5;
  a.y=b.y=c.y; a.x=c.x-42-who*3; b.x=c.x+45-who*3; a.mx=1; b.mx=-1;
  if(rev)w.list.reverse(); G.step(w,dt);
  assert.equal(c.down,who);assert.equal(a.saves,1-who);
}
for (const rev of [true,false]) {
  const w=field(4,true),[a,b,c]=w.list;
  place(a,69); place(b,73); fire(w,a);fire(w,b); w.balls[0].due=.023; w.balls[1].due=.009;
  if(rev)w.balls.reverse(); place(c,71); G.step(w,dt);assert.equal(c.by,b.id);
}
for (const time of [.019,.02,.021]) {
  const w=field(),[a,b]=w.list; place(a,70);fire(w,a);place(a,43);place(b,71);
  w.left=.02; w.balls[0].due=time; G.step(w,dt);
  const score=w.sc.join();run(w,.5);
  assert.equal(!!b.bubble,time<=.02);assert.equal(w.sc.join(),score);assert(w.pause);
}
{
  const w=field(),[a,b]=w.list;
  place(a,71); a.y+=21; a.mx=1; w.grid[85]=1; run(w,.34);
  assert(a.x>G.X(72) && a.y===G.Y(71),"貼邊轉彎");
  a.mx=0;
  for(let i=1;i<=5;i++){w.items[G.cell(a.x,a.y)]=i; G.step(w,dt);}
  assert.deepEqual([a.cap,a.range,a.fast,a.kick,a.pin],[2,3,1,1,1]);
  a.bubble=4;fire(w,a);assert(!a.bubble&&!a.pin);place(b,73);fire(w,b);place(b,90);
  a.mx=1;run(w,.25);assert(w.balls[0].i>73);
}
{
  const w=field(4,true),[a,b]=w.list;
  place(a,70);place(b,71);a.down=1;fire(w,a);fire(w,a);assert.equal(w.air.length,1);run(w,.47);assert(!b.slow);
  run(w,.01);assert.equal(b.slow,.5);run(w,.51);assert(!b.slow && !b.bubble && !b.down);
  run(w,4.02);fire(w,a);assert.equal(w.air.length,1);
}
{
  const w=field(),[a,b]=w.list,L=new Live({S:{g:{r:31}}}); L.kind="splash"; L.w=w;
  for(const v of [NaN,null,1e308,Infinity,"3",{},[]])L.msg(a.id,{k:"i",r:31,rd:1,x:v,y:v,n:v,hp:99,score:100});
  L.msg(a.id,{k:"f",rd:1,r:32});L.msg(a.id,{k:"f",rd:2,r:31});assert(!w.balls.length);
  L.msg(a.id,{k:"f",rd:1,r:31,x:999,y:999}); assert.equal(w.balls[0].i,0);G.step(w,dt);
  assert(!JSON.stringify(G.snap(w)).includes("null"));assert.equal(a.k,0);
  G.away(w,a.id,true,3.99);assert(!a.away);G.away(w,a.id,true,.01);assert(a.away && !w.balls.length);
  G.away(w,a.id,false,dt);assert(!a.away && !b.down);
}
for(const mode of ["duel","team"]) {
  const T=party(4,1);T.clear();T.act("p0","cup",["new"]);T.act("p0","cup",["ready"]);
  for(const x of [["mode",mode],["game","splash"],["go"]])T.act("p0","cup",x);
  const g=T.S.g,w=G.fromGame(g);assert.equal(w.list.length,mode==="duel"?2:4);
  w.sc=[2,1]; T.P(g.B[0]).bot=1;GAMES.splash.over(T,g,G.result(w));
  assert(T.P(g.B[0]).sips);assert.equal(T.S.cup.pt[0],mode==="duel"?1:2);
}
{
  const T=party(4,2);T.addPlayer("late","新客");GAMES.splash.tick(T,T.S.g);
  const L=new Live(T,()=>{},()=>{});L.sync();clearInterval(L.tm);
  assert(L.w.b.late);
  const tick=()=>{L.last=Date.now()-100;L.loop();};
  T.lost("p1");for(let i=0;i<39;i++)tick();assert(!L.w.b.p1.away);tick();assert(L.w.b.p1.away);
  T.P("p1").off=0;tick();assert(!L.w.b.p1.away);
  T.drop("p1",true,true);tick();assert(L.w.b.p1.away);
  for(const id of T.ids)T.lost(id);
  for(let i=0;i<65&&L.w;i++)tick();assert(T.S.g.void && !T.S.cnt.splash);
}
{
  const w=field(),[a,b]=w.list,sent=[],n=new SplashSync(a.id,0,m=>sent.push(m));
  const push=t=>n.push({at:t,...G.snap(w)},t);
  push(0); assert(n.press()); assert(!n.press(),"同一幀不重複放球");
  fire(w,a);push(33);run(w,.3);push(300);n.step(300,dt,0,0);
  assert(!n.press(),"水球用完");a.cap++;push(333);assert(!n.press(),"腳下已有球");
  place(a,71);n.rejoin=true;a.cd=.1;push(366);assert(!n.press(),"放球冷卻");
  a.cd=0;push(400);assert(n.press());assert.equal(sent.filter(m=>m.k==="f").length,2);
  a.bubble=5;push(433);assert(n.press(),"被困住還能掙脫");
}
{
  const w=field(),[a,b]=w.list,n=new SplashSync(b.id,0,()=>{});
  place(a,70);place(b,72);fire(w,a);place(a,55);w.balls[0].due=.05;
  n.push({at:0,...G.snap(w)},0); n.step(0,dt,0,0);
  assert(n.fuseAge>=.05 && !n.players[b.id].row[4],"預測先噴水，等確認才困住");
  run(w,.05);n.push({at:50,...G.snap(w)},50);
  const prev=n.players[b.id].x;
  n.step(60,dt,1,0);
  assert(n.players[b.id].x>prev,"水泡播放前仍可移動");
}
{
  // 伺服器已關上通道，對帳後不能繼續在箱子裡走。
  const w=field(), b=w.list[0], n=new SplashSync(b.id,0,()=>{});
  place(b,57); b.y+=12;
  n.push({at:0,...G.snap(w)},0);
  for(let t=1;t<=10;t++) n.step(t*16,.016,0,1);
  assert.equal(G.cell(n.players[b.id].x,n.players[b.id].y),70);
  w.grid[70]=2; n.push({at:165,...G.snap(w)},165);
  for(let t=11;t<=18;t++) n.step(t*16,.016,0,1);
  assert.equal(G.cell(n.players[b.id].x,n.players[b.id].y),57);
}
// 右界只差一點。只有往外走且沒被牆擋住的人能閃開。
for (const [x, wall, hit] of [[1,0,false], [0,0,true], [1,1,true]]) {
  const w=field(), [a,b]=w.list;
  place(a,70); fire(w,a); place(a,55); place(b,72); b.x+=25;
  w.grid[73]=wall; w.balls[0].due=.01;
  G.input(w,b.id,{k:"i",x,y:0,l:60}); G.step(w,.01);
  assert.equal(!!b.bubble,hit);
}
for (const gap of [6,20,150,600]) {
  const w=field(),[a,b]=w.list,n=new SplashSync(b.id,0,()=>{});
  place(a,71);place(b,72);fire(w,a);place(a,42);w.balls[0].due=.05;
  for(let i=0;i<gap+12;i++) {
    const now=i*1000/30; G.step(w,dt);const m={at:now,...G.snap(w)};
    if(!i || i>gap || gap===600)n.push(m,now);
    if(i&&i<=gap)continue;
    const ev=n.step(now,dt,0,0);
    if(gap===600)assert(!ev.some(v=>v[0]==="hit"));
  }
  assert.equal(!!n.players[b.id].row[4],!!b.bubble);assert.equal(n.players[b.id].row[6],b.down);
  n.rejoin=true;n.push({at:23000,...G.snap(w)},23000);assert.equal(n.players[a.id].x,a.x);
}
{
  // 距離夠近，伺服器同一包傳來噴水和戳破。兩個圈碰上後才能離場。
  const w=field(),[a,b]=w.list,n=new SplashSync(a.id,0,()=>{});
  place(a,71);place(b,71);b.safe=1;fire(w,a);w.balls[0].due=.01;
  n.push({at:0,...G.snap(w)},0);n.step(0,dt,0,0);G.step(w,dt);
  n.push({at:33,...G.snap(w)},33);let hit=false,down=false;
  for(let i=1;i<15;i++) {
    const ev=n.step(i*16,1/60,0,0),p=n.players[a.id],q=n.players[b.id];
    if(ev.some(v=>v[0]==="hit")){assert(p.row[4]&&!p.row[6]);hit=true;}
    if(p.row[6]){assert(hit&&Math.hypot(p.x-q.x,p.y-q.y)<=G.R*2);down=true;}
  }
  assert(down);
}
{
  const w=field(),[a,b]=w.list;place(a,70);place(b,72);
  run(w,29.99);assert.equal(w.flood,0);run(w,.01);assert.equal(w.flood,1);
  run(w,12);assert.equal(w.flood,5);run(w,4);assert(w.pause && w.last===-1);
  run(w,1.9);assert.equal(w.rd,2);
}
{
  const w=field(4,true),[a,b,c]=w.list;
  place(a,71);place(c,72);a.bubble=5;run(w,4.999);assert(!a.down);
  run(w,.001);assert(a.down);assert(!b.down);
  const ice=field(2,false,1),p=ice.list[0];p.mx=1;run(ice,.4);p.mx=0;
  const x=p.x;run(ice,.2);assert(p.x>x && p.x<x+30);
  const market=field(2,false,2),q=place(market.list[0],29);run(market,.2);assert(q.x>G.X(29));
}
console.log("規則、壓線、重連、對抗賽 PASS");

// 兩支手機真的送移動和放球，伺服器每秒約 30 格，手機每秒 60 格，網路按序延遲。
function duel(one,jit,spike) {
  const random=rng(782),delay=()=>one-Math.log(1-random())*jit,q=[],L=new Live({S:{g:{r:123}}});
  L.kind="splash";let w,phones,now=0,next=0,client=0,hits=0,expected=0,far=0,jump=0,frames=0,game=0;
  function start() {
    q.length=0; w=L.w=field(2,false,game++%3);
    place(w.list[0],69);place(w.list[1],73);
    phones=w.list.map((b,i)=>{
      const c={up:0,dn:0,turn:0,fire:now+350+i*420};
      c.net=new SplashSync(b.id,w.map,m=>{
        c.up=Math.max(c.up,now+delay());q.push([c.up,()=>L.msg(b.id,m)]);
      });return c;
    });
  }
  start();
  for(;now<180000;now++){
    for(let i=0;i<q.length;)if(q[i][0]<=now)q.splice(i,1)[0][1]();else i++;
    if(now>=next && now<179000) {
      if(G.done(w))start();
      const h=dt+(random()-.5)*.006;next+=h*1000;G.step(w,h);
      for(const e of w.ev)if(e[0]==="hit")expected+=2;
      const data=JSON.stringify({r:123,at:now+65432,...G.snap(w)});
      for(const c of phones) {
        c.dn=Math.max(c.dn,now+delay(),random()<spike/30?now+260:0);
        q.push([c.dn,()=>c.net.push(JSON.parse(data),now)]);
      }
    }
    if(now<client)continue;client+=1000/60;
    for(const c of phones) {
      const n=c.net;if(!n.P)continue;
      const p=n.players[n.me],o=n.players[n.me==="p0"?"p1":"p0"];
      if(c.rd!==n.latest.rd){c.prev=null;c.rd=n.latest.rd;}
      if(c.turn<=now){c.turn=now+250+random()*480;c.dir=Math.atan2(o.y-p.y,o.x-p.x)+(random()-.5)*2;}
      if(now>=c.fire){n.press();c.fire=now+(p.row[4]?140:440);}
      const old=[p.row[4],o.row[4]],ev=n.step(now,1/60,Math.cos(c.dir),Math.sin(c.dir));
      if(c.prev){frames++;if(Math.hypot(o.x-c.prev[0],o.y-c.prev[1])>G.SPEED/60*3.2+9)jump++;}
      c.prev=[o.x,o.y];
      for(const [i,b] of [p,o].entries()) if(!old[i]&&b.row[4]) {
        hits++; const cell=G.cell(b.x,b.y);
        if(!ev.some(v=>v[0]==="jet"&&v[2].includes(cell))||!n.jets.some(s=>s.cells.includes(cell)))far++;
      }
    }
  }
  console.log("單程",one,"抖動",jit,"卡頓",spike,"命中",hits,"預期",expected,"沒碰到",far,"跳動",jump,"/",frames);
  assert.equal(hits,expected);assert(hits>=30 && frames>10000 && far/hits<.03 && jump/frames<.01);
}
for(const args of [[12,4,0],[30,18,0],[30,18,.25],[45,45,.25]])duel(...args);

let solos=0, left=0, seed=401, total=0, first=0, ties=0, fights=0, time=0, rounds=0, flips=0, longest=0, quiet=0;
for(let map=0;map<3;map++)for(let opt=0;opt<4;opt++) {
  const team=opt===1||opt===2; let wins=0, count=0, duration=0, maxGap=0, points=0;
  for(let size=2;size<=12;size++) {
    const T=party(size,opt,seed++), g=T.S.g;g.map=map;
    GAMES.splash.tick(T,g);
    const w=G.fromGame(g,rng(seed++));
    assert.equal(team,w.team);assert.equal(w.list.length,team?Math.max(4,size+size%2):opt===3?Math.max(4,size):size);
    if(team)assert.equal(w.list.filter(b=>b.tm===0).length,w.list.length/2);
    if(opt===2)assert(g.A.every(id=>+id.slice(1)%2===0));
    const log=map===0&&size===6&&opt===1, seen=new Set();
    for(const b of w.list) {assert(!seen.has(b.home)&&!w.grid[b.home]);seen.add(b.home);}
    let last=0,lead=-1,gap=0;
    while(!G.done(w)&&w.t<900) {
      for(const b of w.list)G.bot(w,b.id,dt);
      G.step(w,dt);
      for(const b of w.list)assert(b.x>=0&&b.x<G.W*G.S&&b.y>=0&&b.y<G.H*G.S&&!w.grid[G.cell(b.x,b.y)]);
      for(const v of w.ev) {
        gap=Math.max(gap,w.t-last);last=w.t;
        if(v[0]==="point"&&lead===-1)lead=v[1];
        if(log&&process.argv.includes("--log"))console.log(w.t.toFixed(2),v.join(" "),w.sc.join("/"));
      }
      w.ev.length=0;
    }
    assert(G.done(w));assert(w.t<=w.rd*(G.LIMIT+1.8));
    const hi=Math.max(...w.sc),lo=Math.min(...w.sc),win=w.sc.indexOf(hi);
    if(log)console.log("後巷六人",w.t.toFixed(1),"秒，比分",w.sc.join("/"),"最長空檔",gap.toFixed(2));
    if(hi<2)ties++;
    else if(team){first+=+(win===0);fights++;flips+=+(lead!==win&&lead>=0);}
    if(!team && hi===2){solos++;left+=+(w.list[win].home%13<6);}
    wins+=team?+(win===0):+(w.list[win].home%13<6);points+=hi;
    GAMES.splash.over(T,g,G.result(w));
    assert.deepEqual([...g.lose].sort(),w.list.filter(b=>!b.cpu&&hi!==lo&&w.sc[b.tm]===lo).map(b=>b.id).sort());
    assert.equal(T.S.g.ph,"end");assert(!g.tab.some(b=>b.id.startsWith("cpu")));
    maxGap=Math.max(maxGap,gap);quiet+=+(gap>5+1e-6);
    count++;total++;duration+=w.t;time+=w.t;rounds+=w.rd;
  }
  longest=Math.max(longest,maxGap);assert(points>0);
  console.log(G.MAPS[map],GAMES.splash.o[opt],count,"場，平均",(duration/count).toFixed(1),"秒",team?"藍隊":"左邊出生",wins,"勝");
}
console.log("各打各的左側勝場",left,"/",solos);
assert(solos>=60 && Math.abs(left/solos-.5)<.17);
console.log(total,"場",rounds,"局，平均每場",(time/total).toFixed(1),"秒，每局含換場",(time/rounds).toFixed(1),"秒，藍隊",first,"/",fights,"逆轉",flips,"未滿兩分",ties,"空檔超過五秒",quiet,"最長",longest.toFixed(2));
assert(longest<=5.001);
assert(fights>=60 && Math.abs(first/fights-.5)<.17 && flips>0 && ties<total*.05);
