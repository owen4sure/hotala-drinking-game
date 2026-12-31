import { move } from "./lib/play.mjs";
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
for (const n of [2,3,4,6,10]) {
  const T=party(n,0), g=T.S.g, homes=new Set();
  for(let i=0;i<n;i++) {
    homes.add(G.fromGame(g).b.p0.home);
    Object.assign(g,GAMES.splash.start(T,g));
  }
  assert.equal(homes.size,n);
}
for (let m=0;m<3;m++) {
  const g=G.board(m); assert.equal(g.length,143);
  g.forEach((v,i)=>{assert.equal(v,g[142-i]);assert.equal(v,g[i+12-2*(i%13)]);});
}
{
  const w=field(),[a,b]=w.list;
  place(a,70); place(b,72); fire(w,a); place(a,55); w.grid[69]=1; w.grid[57]=2; w.grid[83]=3;
  run(w,2.399); assert(!b.down); run(w,.001); assert(b.down && b.by===a.id);
  assert.deepEqual(w.ev.find(v=>v[0]==="jet")[2].sort((a,b)=>a-b),[57,70,71,72,83]);
  assert(!w.grid[57] && !w.grid[83] && w.grid[69]===1);
  fire(w,b); assert(!w.balls.length && !G.snap(w).air.length);
  run(w,.85);assert(b.down);run(w,.2);assert(!b.down && w.rd===1 && w.sc[a.tm]===1);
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
  assert.equal(!!b.down,time<=.02);assert.equal(w.sc.join(),score);assert(w.pause);
}
{
  const w=field(),[a,b]=w.list;
  place(a,71); a.y+=21; a.mx=1; w.grid[85]=1; run(w,.42); // 先對齊再轉彎，全程同一個速度
  assert(a.x>G.X(72) && a.y===G.Y(71),"貼邊轉彎");
  a.mx=0;
  for(let i=1;i<=4;i++){w.items[G.cell(a.x,a.y)]=i; G.step(w,dt);}
  assert.deepEqual([a.cap,a.range,a.fast,a.kick],[2,3,1,1]);
  place(b,73);fire(w,b);place(b,90);
  a.mx=1;run(w,.25);assert(w.balls[0].i>73);
}
{
  const w=field(4,true),[a,b]=w.list;
  place(a,70);place(b,71);a.down=1;fire(w,a);run(w,1);assert(!w.balls.length && !b.down);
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
  w.sc=[2,1]; for(const b of w.list) G.input(w,b.id,{k:"f"}); T.P(g.B[0]).bot=1;move(T,g.order.find(id=>!T.P(id).bot)); GAMES.splash.over(T,g,G.result(w));
  assert.equal(T.P(g.B[0]).sips,0); assert.deepEqual(g.lose,g.B.slice(1));assert.equal(T.S.cup.pt[0],mode==="duel"?1:2);
}
{
  const T=party(4,2);T.addPlayer("late","新客");GAMES.splash.tick(T,T.S.g);
  const L=new Live(T,()=>{},()=>{});L.sync();clearInterval(L.tm);
  assert(!L.w.b.late && T.S.bench.includes("late"));
  const tick=()=>{L.last=Date.now()-100;L.loop();};
  const body=L.w.b.p1;
  T.lost("p1");
  for(let i=0;i<40;i++){tick();assert(L.w.b.p1===body && !L.auto.has("p1"));}
  T.addPlayer("p1","回座"); tick(); assert(L.w.b.p1===body && !L.auto.has("p1"));
  T.drop("p1",true,true); tick(); assert(L.w.b.p1===body && L.auto.has("p1"));
  for(const id of T.ids)T.lost(id);
  assert(T.S.waitBack && T.S.g.ph==="play"); T.now=()=>Date.now()+9000; T.pump(); assert(!T.S.waitBack);
  for(let i=0;i<700&&L.w;i++)tick();assert(T.S.g.void && !T.S.cnt.splash);
}
{
  const w=field(),[a,b]=w.list,sent=[],n=new SplashSync(a.id,0,m=>sent.push(m));
  const push=t=>n.push({at:t,...G.snap(w)},t);
  push(0); assert(n.press()); assert(!n.press(),"同一幀不重複放球");
  fire(w,a);push(33);run(w,.3);push(300);n.step(300,dt,0,0);
  assert(!n.press(),"水球用完");a.cap++;push(333);assert(!n.press(),"腳下已有球");
  place(a,71);n.rejoin=true;a.cd=.1;push(366);assert(!n.press(),"放球冷卻");
  a.cd=0;push(400);assert(n.press());assert.equal(sent.filter(m=>m.k==="f").length,2);
  a.down=1;push(433);assert(!n.press(),"倒地時不能放球");
}
{
  const w=field(),[a,b]=w.list,n=new SplashSync(b.id,0,()=>{});
  place(a,70);place(b,72);fire(w,a);place(a,55);w.balls[0].due=.05;
  n.push({at:0,...G.snap(w)},0); n.step(0,dt,0,0);
  assert(n.fuseAge>=.05 && !n.players[b.id].row[6]);
  run(w,.05);n.push({at:50,...G.snap(w)},50);
  for(let i=1;i<15;i++) n.step(50+i*16,1/60,1,0);
  assert(n.players[b.id].row[6] && !n.canPress());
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
  assert.equal(!!b.down,hit);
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
  assert.equal(n.players[b.id].row[4],0);assert.equal(n.players[b.id].row[6],b.down);
  n.rejoin=true;n.push({at:23000,...G.snap(w)},23000);assert.equal(n.players[a.id].x,a.x);
}
{
  const w=field(),[a,b]=w.list;place(a,70);place(b,72);
  run(w,44.99);assert(!w.end);run(w,.01);assert(w.end && w.pause && w.last===-1);
  run(w,1.99);assert(!G.done(w));run(w,.02);assert(G.done(w) && w.rd===1);
}
for(let map=0;map<3;map++){
  const w=field(2,false,map),a=place(w.list[0],71),n=new SplashSync(a.id,map,()=>{});
  fire(w,a);a.mx=1;run(w,.36);assert.equal(G.cell(a.x,a.y),72);
  a.mx=0;const x=a.x;run(w,.2);assert.equal(a.x,x);
  place(a,71);w.grid.fill(1);w.grid[71]=0;
  for(const [d,dx,dy] of [[0,1,0],[1,0,1],[2,-1,0],[3,0,-1]]) {
    for(let i=21;i<68;i++)for(let j=-20;j<=20;j++){
      n.lean=-1; // 每次都當重新按下，留在原方向的部分由 lean.mjs 驗
      const [u,v]=n.steer(dx*i-dy*j,dy*i+dx*j);
      assert.equal(n.dir,d); assert.deepEqual([u,v],[dx,dy]);
      a.mx=u;a.my=v;G.move(w,a,dt);
      assert.equal(a.a,Math.atan2(dy,dx));assert.equal(a.x,G.X(71));assert.equal(a.y,G.Y(71));
    }
  }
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
      for(const e of w.ev)if(e[0]==="out")expected+=2;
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
      if(now>=c.fire){n.press();c.fire=now+440;}
      const old=[p.row[6],o.row[6]],ev=n.step(now,1/60,Math.cos(c.dir),Math.sin(c.dir));
      if(c.prev){frames++;if(Math.hypot(o.x-c.prev[0],o.y-c.prev[1])>G.SPEED/60*3.2+9)jump++;}
      c.prev=[o.x,o.y];
      for(const [i,b] of [p,o].entries()) if(!old[i]&&b.row[6]) {
        hits++; const cell=G.cell(b.x,b.y);
        if(!ev.some(v=>v[0]==="jet"&&v[2].includes(cell))||!n.jets.some(s=>s.cells.includes(cell)))far++;
      }
    }
  }
  console.log("單程",one,"抖動",jit,"卡頓",spike,"命中",hits,"預期",expected,"沒碰到",far,"跳動",jump,"/",frames);
  assert.equal(hits,expected);assert(hits>=30 && frames>10000 && far===0 && jump/frames<.01);
}
for(const args of [[12,4,0],[30,18,0],[30,18,.25],[45,45,.25]])duel(...args);

// 先推桿三秒，開打前保持原位。
for (const reverse of [false,true]) for (const lag of [16,145]) for (const map of [0,1,2]) {
  const T=party(4,0), g=T.S.g; g.map=map;
  const up=[], down=[], now=Date.now; let t=0;
  const L=new Live(T,m=>down.push([t+lag+(lag>100 && t%400<100?92:0),m]),()=>{});
  const client=new SplashSync("p0",map,m=>up.push([t+lag,m]));
  L.sync(); clearInterval(L.tm);
  const a=L.w.b.p0, start=a.x, dir=start>400?-1:1;
  const epoch=L.last;
  let prev, switched=false, delta=0;
  try {
    Date.now=()=>epoch+t;
    for(t=1;t<=4000;t++) {
      while(up.length && up[0][0]<=t)L.msg("p0",up.shift()[1]);
      if(t===3400){const x=a.x;GAMES.splash.tick(T,g);L.sync();assert.equal(L.w.b.p0.x,x);assert.equal(x,start);assert.equal(a.mx,reverse && lag===16?-dir:dir);}
      if(t%33===0)L.loop();
      while(down.length && down[0][0]<=t) {
        const m=down.shift()[1], old=client.latest;
        client.push(m,t);
        if(old?.pre && !m.pre) {
          delta=Math.abs(client.P.x-prev);
          assert(delta<2);
          const row=m.b.find(q=>q[0]==="p0");
          assert.equal(client.P.x,start);
          assert(Math.abs(row[1]-start)<=G.SPEED*.034);
          assert.equal(Math.sign(row[20]),reverse && lag===16?-dir:dir);
          switched=true;
        }
      }
      if(t%16===0 && client.latest){
        client.step(t,.016,t<400?0:reverse && t>=3328?-dir:dir,0);
        if(switched)assert(Math.abs(client.players.p0.x-prev)<=G.SPEED*.016+48*.016+.01,[map,lag,reverse,t,client.players.p0.x,prev,client.P.ex].join());
        prev=client.players.p0.x;
      }
    }
    assert(switched);
    console.log("倒數接手",map,lag,"ms",reverse?"轉向":"直走","校正",delta.toFixed(3));
  } finally {Date.now=now;L.stop();}
}

let solos=0, left=0, seed=401, total=0, first=0, ties=0, fights=0, time=0, rounds=0, flips=0, longest=0, quiet=0;
for(let batch=0;batch<3;batch++)for(let map=0;map<3;map++)for(let opt=0;opt<4;opt++) {
  let wins=0, count=0, duration=0, maxGap=0, points=0;
  for(let size=2;size<=12;size++) {
    const team=(opt===1||opt===2) && size%2===0;
    const T=party(size,opt,seed++), g=T.S.g;g.map=map;
    GAMES.splash.tick(T,g);
    const w=G.fromGame(g,rng(seed++));
    assert.equal(team,w.team);assert.equal(w.list.length,size);
    if(team)assert.equal(w.list.filter(b=>b.tm===0).length,w.list.length/2);
    if(team&&opt===2)assert(g.A.every(id=>+id.slice(1)%2===0));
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
    assert(G.done(w));assert(w.t<=w.rd*(G.LIMIT+2.1));
    const hi=Math.max(...w.sc),lo=Math.min(...w.sc),win=w.sc.indexOf(hi);
    if(log)console.log("後巷六人",w.t.toFixed(1),"秒，比分",w.sc.join("/"),"最長空檔",gap.toFixed(2));
    assert(w.rd===1);
    if(hi===lo)ties++;
    else if(team){first+=+(win===0);fights++;flips+=+(lead!==win&&lead>=0);}
    if(!team && hi>lo){solos++;left+=+(w.list[win].home%13<6);}
    wins+=team?+(win===0):+(w.list[win].home%13<6);points+=hi;
    move(T,g.order.find(id=>!T.P(id).bot)); GAMES.splash.over(T,g,G.result(w));
    assert.deepEqual([...g.lose].sort(),w.list.filter(b=>!b.cpu && w.sc[b.tm]===Math.min(...w.list.filter(p=>!p.cpu).map(p=>w.sc[p.tm])) && w.list.some(p=>!p.cpu && w.sc[p.tm]>w.sc[b.tm])).map(b=>b.id).sort());
    assert.equal(T.S.g.ph,"end");assert(!g.tab.some(b=>b.id.startsWith("cpu")));
    maxGap=Math.max(maxGap,gap);quiet+=+(gap>5+1e-6);
    count++;total++;duration+=w.t;time+=w.t;rounds+=w.rd;
  }
  longest=Math.max(longest,maxGap);assert(points>0);
  console.log(G.MAPS[map],GAMES.splash.o[opt] || "舊選項回個人",count,"場，平均",(duration/count).toFixed(1),"秒",opt===1||opt===2?"分隊或個人":"左邊出生",wins,"勝");
}
console.log("各打各的左側勝場",left,"/",solos);
assert(solos>=60 && Math.abs(left/solos-.5)<.17);
console.log(total,"場",rounds,"局，平均每場",(time/total).toFixed(1),"秒，每局含換場",(time/rounds).toFixed(1),"秒，藍隊",first,"/",fights,"逆轉",flips,"平手",ties,"空檔超過五秒",quiet,"最長",longest.toFixed(2));
assert(longest<=5.001);
assert(fights>=60 && Math.abs(first/fights-.5)<.17 && flips>0 && ties<total*.05);
{
  // 轉彎晚到：回到按下的位置再走，不能多走、不能跳到沒走過的地方。
  const S = await import("../shared/splash.js"), assert = (await import("node:assert/strict")).default;
  const make = () => { const w = S.newSplash([{ id: "a" }, { id: "b" }], false, 0, () => .5), b = w.b.a; w.grid.fill(0); b.x = S.X(1); b.y = S.Y(1); S.input(w, "a", { k: "i", x: 1, y: 0, n: 1 }); return [w, b]; };
  const run = (w, t) => { for (let i = 0; i < Math.round(t * 60); i++) S.step(w, 1 / 60); };
  const [on, p] = make(); run(on, .3); const at = [p.x, p.y]; S.input(on, "a", { k: "i", x: 0, y: 1, n: 2, px: at[0], py: at[1] }); run(on, .3);
  const [late, q] = make(); run(late, .45); S.input(late, "a", { k: "i", x: 0, y: 1, n: 2, px: at[0], py: at[1] }); run(late, .15);
  assert(Math.hypot(p.x - q.x, p.y - q.y) < 1.5, "晚到的轉彎走到別的地方");
  const [cheat, c] = make(); run(cheat, .3); const x = c.x, y = c.y; S.input(cheat, "a", { k: "i", x: 0, y: 1, n: 2, px: x + 200, py: y + 200 }); assert(c.x === x && c.y === y, "假座標不能瞬移");
  console.log("晚到的轉彎 PASS");
}
{
  const duel=G.newSplash([{id:"a"},{id:"b"}],false,2,()=>.9);
  assert.equal(duel.b.a.home,69);assert.equal(duel.b.b.home,73);
  fire(duel,duel.b.a); run(duel,G.FUSE); assert(!duel.b.b.down);
  assert(duel.grid.filter(x=>!x).length<=35);
  const w=G.newSplash([{id:"a"},{id:"b"},{id:"c"}],false,2,()=>.9),a=w.b.a;
  assert.equal(a.home,69);
  for(const p of w.list) for(const q of w.list) if(p!==q)
    assert.equal(Math.abs(p.x-q.x)+Math.abs(p.y-q.y),4*G.S);
  w.grid=G.board(2);place(a,0);
  G.input(w,"a",{k:"i",x:1,y:0});run(w,.433);
  G.input(w,"a",{k:"i",x:0,y:1});run(w,.45);
  assert(a.y>G.Y(0)+36 && Math.abs(a.x-G.X(2))<1);
}
{
  const w=field(3),[a,b,c]=w.list;
  place(a,70);place(b,72);place(c,74);
  fire(w,a);run(w,.4);fire(w,b);run(w,.4);fire(w,c);
  assert.deepEqual(G.snap(w).balls.map(s=>s[1]),[1.6,1.6,1.6]);
  run(w,1.6);assert(!w.balls.length && w.ev.filter(v=>v[0]==="jet").length===3);
  assert.equal(w.ev.filter(v=>v[0]==="jet" && v[3]).length,2);
}
{
  const w=field(),a=w.list[0];place(w.list[1],71);fire(w,a);run(w,2.4);
  assert(a.down && a.self===1 && w.sc.every(v=>!v));
  run(w,.41);assert(!a.down && !a.k);
}

// 錄下手機送出的轉向座標，再讓同一段操作晚到。
for (const lag of [.1,.2]) {
  let misses=0, total=0;
  for(const sign of [-1,1]) for(const axis of [0,1]) for(const side of [-1,1]) for(let offset=-31;offset<=40;offset++){
    const w=field(),a=place(w.list[0],71);
    const p=axis?"y":"x",q=axis?"x":"y";
    a[p]-=sign*G.S;
    const key=(x,y)=>({k:"i",x:axis?y:x,y:axis?x:y});
    G.input(w,a.id,key(sign,0));
    run(w,(G.S+offset)/G.SPEED);
    const turn={...key(0,side),px:a.x,py:a.y};
    run(w,lag);G.input(w,a.id,turn);run(w,.34-lag);
    total++;
    // 半格內一律拐進最近的路口，超過才往前。
    const extra=offset>G.S/2 ? G.S : 0;
    const travel=.34*G.SPEED-Math.abs(extra-offset);
    if(Math.abs(a[p]-(axis?G.Y:G.X)(71)-sign*extra)>.01 ||
       Math.abs((a[q]-(axis?G.X:G.Y)(71))*side-travel)>.01) misses++;
  }
  console.log("路口重播",lag*1000,"ms",misses,total);
  assert.equal(misses,0);
}

{
  const w=field(),[a,b]=w.list;
  place(a,71);place(b,72);
  fire(w,a);fire(w,b);
  a.mx=1;run(w,.4);
  assert.equal(a.x,G.X(71),"相鄰的球擋路");
  a.mx=-1;run(w,.4);
  assert(a.x<G.X(70),"可以離開自己的水球");
  a.mx=1;run(w,.4);
  assert.equal(a.x,G.X(70),"離開後變實心");
  a.mx=0;a.down=1;a.back=w.t+.2;
  run(w,.3);
  assert(!a.down && a.x===G.X(70) && a.y===G.Y(70));
}

// 退件畫面重建。人在牆上方換按下，不准沿著橫巷繼續滑。
for (const [time,i,dir,held] of [[11.9,111,-1,1.3],[43.7,49,1,2.9]]) {
  const w=field(), a=place(w.list[0],i);
  w.grid[i+G.W]=1; a.vx=dir*G.SPEED; a.my=1;
  run(w,held);
  assert.equal(a.x,G.X(i)); assert.equal(a.y,G.Y(i));
  a.mx=-1; a.my=0; run(w,.1);
  assert(Math.abs(a.x-G.X(i)+G.SPEED*.1)<1e-6);
  run(w,1.1); assert(a.x<G.X(i-3));
  console.log(time,"按下停住，換左 100 ms 走 20.8 px");
}
{
  const rand=rng(722), dirs=[1,-1,G.W,-G.W];
  let passed=0,blocked=0;
  for (let r=0;r<10000;r++) {
    const w=field(), i=Math.floor(rand()*G.W*G.H), a=place(w.list[0],i);
    for(let j=0;j<w.grid.length;j++) w.grid[j]=rand()<.28?1+Math.floor(rand()*3):0;
    w.grid[i]=0;
    const d=dirs[Math.floor(rand()*4)], j=G.next(i,d);
    if (j>=0 && !w.grid[j] && rand()<.2) {place(w.list[1],j);fire(w,w.list[1]);}
    const ok=j>=0 && !w.grid[j] && !w.occ[j];
    const dx=d%G.W, dy=Math.trunc(d/G.W);
    a.mx=dx; a.my=dy; a.vx=dy*G.SPEED; a.vy=-dx*G.SPEED;
    a.fast=Math.floor(rand()*4);
    const n=new SplashSync(a.id,0,()=>{});
    n.push({at:0,...G.snap(w)},0);
    for(let k=1;k<=9;k++) {
      G.step(w,1/60); n.step(k*1000/60,1/60,dx,dy);
      const dist=ok?(G.SPEED+24*a.fast)*k/60:0;
      for (const p of [a,n.players[a.id]]) {
        assert(Math.abs(p.x-G.X(i)-dx*dist)<1e-6);
        assert(Math.abs(p.y-G.Y(i)-dy*dist)<1e-6);
      }
    }
    if(ok) passed++; else blocked++;
  }
  console.log("隨機格心，手機與伺服器逐幀一致",passed,blocked);
}
{
  const w=field(),[a,b]=w.list;
  place(a,71);place(b,71);a.mx=1;b.mx=-1;run(w,.1);
  assert(a.x>G.X(71) && b.x<G.X(71));
  a.mx=b.mx=0;
  fire(w,a);run(w,G.FUSE+.44);
  assert(!a.down && b.down && a.safe>w.t+.9);
  assert(G.snap(w).b[0][14]>.9);
  run(w,.65); assert(!b.down && b.safe>w.t+.89);
  fire(w,b);w.balls[0].due=w.t+.01;run(w,.02);
  assert(!a.down && !b.down);
}

{
  // 0109 在第九欄上方，右側牆在第十欄。走到底就是左轉出口。
  const w=field(),a=place(w.list[0],35);
  w.grid[49]=w.grid[100]=1;
  fire(w,a); a.vx=G.SPEED; a.x+=19; a.my=1;
  run(w,2.4);
  assert.deepEqual([a.x,a.y],[G.X(87),G.Y(87)]);
  a.my=0; a.mx=-1;run(w,.1);
  assert(Math.abs(a.x-G.X(87)+20.8)<1e-6);
  run(w,1.2); assert(a.x<G.X(83));
}

// 途中換鍵。每組八次轉彎，手機 120 Hz、伺服器 30 Hz 各走相同時間。
{
  const random=rng(1627);
  let open=0, wall=0;
  for (let r=0;r<10000;r++) {
    const w=field(), p=place(w.list[0],71);
    for(let j=0;j<w.grid.length;j++) if(j!==71 && random()<.3) w.grid[j]=1;
    p.fast=Math.floor(random()*4);
    const phone={...p};
    for(let turn=0;turn<8;turn++) {
      const d=[1,-1,G.W,-G.W][Math.floor(random()*4)];
      const x=p.x,y=p.y,i=G.cell(x,y),j=G.next(i,d);
      const centered=x===G.X(i)&&y===G.Y(i);
      // 正走過封住的格心，下一個出口可達才繼續原步。
      const stride=p.walking ? Math.sign(p.vx)+G.W*Math.sign(p.vy) : 0;
      let bend=0;
      if (centered && stride && Math.abs(stride)!==Math.abs(d) && !G.free(w,j)) {
        for (let k=G.next(i,stride);G.free(w,k);k=G.next(k,stride)) {
          const exit=G.next(k,d);
          if (!G.free(w,exit)) continue;
          bend=stride;
          break;
        }
      }
      p.mx=phone.mx=d%G.W; p.my=phone.my=Math.trunc(d/G.W);
      const frames=5+Math.floor(random()*10);
      for(let n=0;n<frames;n++) {
        G.move(w,p,dt,true);
        for(let k=0;k<4;k++)G.move(w,phone,dt/4);
        assert(Math.hypot(p.x-phone.x,p.y-phone.y)<1e-6,"跨格後預測分歧");
        const cell=G.cell(p.x,p.y);
        assert(!w.grid[cell] && (p.x===G.X(cell)||p.y===G.Y(cell)));
        if(n===2) {
          if(centered && !G.free(w,j)) {
            if (!bend) assert.equal(Math.hypot(p.x-x,p.y-y),0);
            const travel=(G.SPEED+24*p.fast)*.1;
            assert(Math.abs(p.x-x-bend%G.W*travel)<1e-6);
            assert(Math.abs(p.y-y-Math.trunc(bend/G.W)*travel)<1e-6);
            wall++;
          } else {
            assert(Math.hypot(p.x-x,p.y-y)>0);
            open++;
          }
        }
      }
    }
  }
  console.log("途中換鍵 100 ms",open,wall);
}

// 0109 至 0119。放球後手指用 64 ms 從右滑到下，放大取樣路口邊界。
{
  let least=Infinity, first=Infinity;
  for(let i=0;i<300;i++) {
    let seed=i*7+8;
    const rnd=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    const w=G.newSplash([{id:"a"},{id:"b"}],false,2,rnd), a=w.b.a;
    w.grid=G.board(2).map(v=>v===1?1:0);
    w.grid[100]=1;
    a.x=G.X(35)-G.SPEED+18+i%10; a.y=G.Y(35);
    let now=-1000, dn=-1001, up=-1001, next=now, client=now;
    const q=[], delay=()=>12+(i%5)*8+20*rnd();
    const n=new SplashSync("a",2,m=>{
      up=Math.max(up,now+delay());
      q.push([up,()=>G.input(w,"a",m)]);
    });
    n.push({at:now,...G.snap(w)},now+2000);
    let start,after,awake,frames=0,placed=false;
    for(;now<=4200;now++) {
      for(let j=0;j<q.length;) if(q[j][0]<=now) q.splice(j,1)[0][1](); else j++;
      if(now>=next) {
        const ms=30+rnd()*7; next+=ms; G.step(w,ms/1000);
        const packet={at:now,...G.snap(w)};
        dn=Math.max(dn,now+delay()); q.push([dn,()=>n.push(packet,now+2000)]);
      }
      if(now<client) continue;
      client+=1000/60;
      if(now>=0 && !placed) { assert(n.press()); placed=true; }
      const x=now<64?1:now<2900?0:now<4050?-1:0, y=now<64?0:now<2900?1:now<4050?0:-1;
      const p=n.players.a;
      if(now>=2900 && start===undefined) start=p.x;
      if(now>=3000 && after===undefined) after=p.x;
      if(now>=2900 && !n.stunned()) {
        if(awake===undefined) awake=p.x;
        if(++frames===7) least=Math.min(least,awake-p.x);
      }
      n.step(now+2000,1/60,x,y);
      for (const b of [a,p]) assert(!w.grid[G.cell(b.x,b.y)]);
    }
    assert(frames>=7); first=Math.min(first,start-after);
  }
  assert(first>0); assert(least>=G.SPEED*.1-1e-6);
  console.log("右上角延遲重播 300 次，按左 100 ms 最少",first.toFixed(1),"醒後",least.toFixed(1));
}

// 0084、0095 的位置。對手走開前後都只看球，離開那格就不能穿回。
for (const [i,d,held] of [[114,-1,1.2],[129,-G.W,1.6]]) {
  for (const ball of [false,true]) {
    const w=field(4), [a,b]=w.list;
    w.grid=G.board(2).map(v=>v===1?1:0);
    place(a,i); place(b,i+d); fire(w,a);
    if (ball) fire(w,b);
    G.input(w,a.id,{k:"i",x:d%G.W,y:Math.trunc(d/G.W)});
    run(w,.4);
    assert.equal(G.cell(a.x,a.y),ball?i:i+d);
    place(b,0); run(w,held-.4);
    assert.equal(G.cell(a.x,a.y)===i,ball);
    if (ball) assert.deepEqual(G.snap(w).balls.map(q=>q[0]),[i,i+d]);
  }
}

// 真正走進路口才轉向。隨機短巷與長巷，兩端各延遲 200 毫秒。
for (const lag of [0,12]) {
  const rand=rng(15842);
  let frames=0, longest=0;
  for (let r=0;r<10000;r++) {
    const w=field(), b=w.list[0];
    const axis=rand()<.5?1:G.W, dir=axis*(rand()<.5?-1:1);
    const side=(axis===1?G.W:1)*(rand()<.5?-1:1);
    const i=3+Math.floor(rand()*7)+(3+Math.floor(rand()*5))*G.W;
    for (let j=0;j<w.grid.length;j++) w.grid[j]=rand()<.3?1+Math.floor(rand()*3):0;
    for (let k=-2;k<=1;k++) { w.grid[i+k*dir]=0; w.grid[i+k*dir+side]=1; }
    const short=rand()<.5;
    w.grid[i+side]=0; w.grid[i+side*2]=+short;
    b.fast=r%4; place(b,i-2*dir);
    const speed=G.SPEED+b.fast*24, stride=speed/60;
    const x=dir%G.W, y=Math.trunc(dir/G.W), u=side%G.W, v=Math.trunc(side/G.W);
    const turn=Math.floor((16+Math.floor(rand()*145))/stride);
    const end=turn+Math.floor((Math.abs(turn*stride-128)+(short?56:116))/stride);
    const up=[], down=[];
    let tick=0, still=0;
    const n=new SplashSync(b.id,0,m=>up.push([tick+lag,m]));
    n.push({at:0,...G.snap(w)},0);
    const progress=p=>(p.x-G.X(i))*u+(p.y-G.Y(i))*v;
    for (;tick<end+lag+2;tick++) {
      while (down.length && down[0][0]<=tick) n.push(down.shift()[1],tick*1000/60);
      if (tick<end) {
        const p=n.players[b.id], px=p.x, py=p.y;
        n.step((tick+1)*1000/60,1/60,tick<turn?x:u,tick<turn?y:v);
        assert(!w.grid[G.cell(p.x,p.y)]);
        if (tick>=turn) {
          frames++;
          still=Math.hypot(p.x-px,p.y-py)<.01?still+1:0;
          longest=Math.max(still,longest);
          assert((p.x-px)*u+(p.y-py)*v>=-.01,"轉向後被往回拉");
        }
        if (tick===end-1) assert(progress(p)>=(short?48:107),"本人沒轉進路口");
      }
      while (up.length && up[0][0]<=tick) G.input(w,b.id,up.shift()[1]);
      if (tick%2===1) {
        G.step(w,1/30);
        down.push([tick+lag+1,{at:(tick+1)*1000/60,...G.snap(w)}]);
      }
    }
    assert(progress(b)>=(short?43:99),"伺服器沒轉進路口");
  }
  assert.equal(longest,0);
  console.log("隨機路口 10000 次，單程",lag*1000/60,"ms，畫格",frames,"最長停步",longest);
}

// 同一波兩個對手都得列出來，自己暈不加分，隊友照走。
{
  const w=field(4,true),[a,b,c,d]=w.list;
  place(a,71); place(b,70); place(c,58); place(d,72);
  fire(w,a); run(w,G.FUSE);
  const m=G.snap(w), names=m.e.filter(e=>e[0]==="out").map(e=>[e[1],e[4]]);
  assert.deepEqual(names,[[b.id,a.id],[d.id,a.id],[a.id,a.id]]);
  assert.deepEqual(m.sc,[2,0]); assert(!c.down && a.down && b.down && d.down);
  assert.equal(m.e.filter(e=>e[0]==="point").length,2);
}
