import { move } from "./lib/play.mjs";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { Ring, Walker, Worm, Shots, stickAngle, STICK } from "../js/sync.js";
import * as U from "../shared/sumo.js";

const ids = ["a", "b", "c", "d"], at = 1_800_000_000_000;
const snap = { ...U.snap(U.newRing(ids.map((id, tm) => ({ id, tm })))), at };
for (const call of ["r.step(1e18, 100)", "r.run(r.t + 1e15)", "r.step(NaN, 100)", "r.step(.25, 1e14)", "r.push({ ...snap, at: NaN }, 110)"]) {
  const r = new Ring("a");
  r.push(snap, 100);
  const t = r.t;
  // 即使補算沒有進展，測試也能自行退出。
  runInNewContext(call, { r, snap }, { timeout: 500 });
  assert.ok(r.t >= t && r.t <= t + 1200 && Number.isFinite(r.at("a")[0]), call);
  r.push({ ...snap, at: at + 2000 }, 2100);
  r.step(.02, 2120);
  assert.ok(r.t > at + 2000 && Number.isFinite(r.at("a")[0]), call);
}

const walker = new Walker(["a", 0, 0]), worm = new Worm();
worm.sync(["a", 0, 0, 0, true], 100);
let ticks = 0;
const shots = new Shots("a", () => { ticks++; return false; }, 5);
shots.L.push({ mine: true, age: 0 });
runInNewContext(`
  walker.step(1, 0, 200, 1e18);
  worm.step(0, 1e18, 200);
  shots.step(1e18, 200, 200, [], () => null);
`, { walker, worm, shots }, { timeout: 500 });
assert.equal(walker.x, 0);
assert.equal(worm.x, 0);
assert.ok(ticks > 0 && ticks <= 251);
assert.equal(shots.L.length, 0);

// 兩杯還差一點才碰到，下一格才會互撞。
{
  const w = U.newRing(ids.map((id, tm) => ({ id, tm })));
  Object.assign(w.b.a, { x: 0, y: 0, vx: 120 });
  Object.assign(w.b.b, { x: U.R * 2 + 3, y: 0 });
  U.step(w, U.DT);
  assert.equal(w.b.b.vx, 0);
  assert.equal(w.ev.length, 0);
  U.step(w, U.DT);
  assert.ok(w.b.b.vx > 0);
  assert.equal(w.ev[0][0], "hit");
}

// 同一個操作不重播，滑行中反向也不會改掉速度。
{
  const w = U.newRing(ids.map((id, tm) => ({ id, tm })));
  Object.assign(w.b.a, {x:0,y:0});
  assert(U.dash(w,"a",Math.PI/4,1,1));
  const vx=w.b.a.vx;
  assert(!U.dash(w,"a",Math.PI,1,1));
  assert(!U.dash(w,"a",Math.PI,1,2));
  assert.equal(w.b.a.vx,vx);
  const locked = new Ring("a");
  locked.push({ ...U.snap(w), at },100);
  assert.equal(locked.dash(Math.PI,1,101),null);
  for(let i=0;i<29;i++) U.step(w,U.DT);
  assert(!U.dash(w,"a",Math.PI,1,3));
  U.step(w,U.DT);
  assert(!U.dash(w,"a",Math.PI,1,3));
  assert(U.dash(w,"a",Math.PI,1,4));
  assert(w.b.a.vx<0);
  for(let i=0;i<30;i++) U.step(w,U.DT);
  const r=new Ring("a");
  r.push({ ...U.snap(w), at },100);
  assert.equal(r.dash(0,.5,101).n,5);
}

// 同格掉下去各扣一分，半秒後都回來。
{
  const w = U.newRing(ids.map((id, i) => ({ id, tm: i % 2 })));
  const edge = U.tableR(4,w.left);
  assert(U.tableR(2,w.left)<edge);
  assert.equal(U.tableR(4,15),edge);
  assert(U.tableR(4,14)<edge && U.tableR(4,1)<U.tableR(4,14));
  Object.assign(w.b.a,{x:0,y:edge}); Object.assign(w.b.c,{x:0,y:-edge});
  U.step(w,U.DT); assert.equal(w.b.a.down,0);
  assert(U.dash(w,"a",Math.PI/2,1,1)); assert(U.dash(w,"c",-Math.PI/2,1,1));
  U.step(w,U.DT);
  assert(!U.done(w)); assert(w.b.a.out>0);
  assert.equal(w.b.a.out,w.b.c.out);
  assert.deepEqual(U.result(w).map(b=>b.pt),[0,0,-1,-1]);
  assert.deepEqual(U.result(U.load(U.snap(w))),U.result(w));
  assert(!U.dash(w,"a",0,1,2));
  for(let i=0;i<29;i++) U.step(w,U.DT);
  assert(w.b.a.down>0 && w.b.c.down>0);
  U.step(w,U.DT);
  assert.equal(w.b.a.down,0); assert.equal(w.b.c.down,0);
  assert.equal(w.b.b.out,0);
}
{
  const w=U.newRing([{id:"a"},{id:"b"}]), edge=U.tableR(2,w.left);
  Object.assign(w.b.a,{x:edge-110,y:0}); Object.assign(w.b.b,{x:edge-35,y:0});
  assert(U.dash(w,"a",0,1,1)); U.step(w,U.DT);
  const vx=w.b.b.vx;
  assert(vx>0 && !U.dash(w,"b",Math.PI,1,1)); assert.equal(w.b.b.vx,vx);
  for(let i=0;i<5;i++) U.step(w,U.DT);
  assert.deepEqual(U.result(w).map(b=>[b.id,b.pt]),[["a",1],["b",-1]]);
}

{
  const w=U.newRing(ids.slice(0,2).map(id=>({id})));
  for(let t=0;t<600;t++) {
    if(!(t%75)){U.dash(w,"a",-Math.PI/2,0);U.dash(w,"b",Math.PI/2,0);}
    U.step(w,U.DT);
  }
  assert(w.b.a.misses + w.b.b.misses > 0);
}
// 透過真實桌況、即時輸入與廣播驗證名單，旁觀席不可再出手。
import { Table, freshState, optionAllowed } from "../shared/engine.js";
import { Live } from "../shared/live.js";
import { GAMES, matchResult } from "../shared/games.js";
import * as arena from "../shared/arena.js";
import * as tank from "../shared/tank.js";
import * as seats from "../shared/seat.js";
import * as tags from "../shared/tag.js";
import * as floor from "../shared/floor.js";
const games=["brawl","gun","sumo","tank","tag","seat","floor","snake","race2","splash"];
const table=(mode,n)=>{
  const t=new Table(freshState(mode));
  for(let i=0;i<n;i++) t.addPlayer("p"+i,"玩家"+i,[0,0]);
  return t;
};
for(const k of games.concat("run")){
  const t=table("room",3);
  assert.equal(!!table("local",3).can(k),k==="race2",k);
  assert(!table("local",5).can(k),k);
  assert(!t.act("p1","lob",k));
  assert(t.act("p0","lob",k));
  if(k!=="seat")assert(!optionAllowed(t.S,k,k==="gun"?0:1),k);
  assert(GAMES[k].wide && GAMES[k].how.length<=3,k);
  if(k==="run")continue;
  const T=table("room",4);
  T.act("p0","lob",k);
  if(k==="gun")T.act("p0","opt",2);
  T.act("p0","start");
  const g=T.S.g;
  if(g.ph==="ready")T.act("p0","go",null,g.r);
  assert.equal(g.ph,"count",k);
  let frame;
  const l=new Live(T,m=>frame=m,()=>{});
  l.sync();clearInterval(l.tm);
  const w=l.w, bodies=()=>w.b||w.s, a=bodies().p0;
  const tick=()=>{l.last=Date.now()-100;l.loop();};
  const input=()=>({k:"i",x:1,y:0,n:1,a:.9,u:true,r:g.r,rd:w.rd});
  const initial=Object.values(bodies()).map(b=>[b.x,b.y]);
  l.msg("p0",input()); l.msg("p0",{k:"f",a:0,r:g.r,rd:w.rd});
  tick();
  assert.deepEqual(Object.values(bodies()).map(b=>[b.x,b.y]),initial,k);
  assert(!w.shots?.length && !w.balls?.length,k);
  GAMES[k].tick(T,g); l.sync(); assert.equal(l.w,w);
  if(k==="sumo")l.msg("p0",{k:"d",a:0,p:.8,n:1});
  else if(k==="snake")assert(Math.abs(a.want-.9)<1e-12);
  else assert.equal(a.mx,1,k);
  tick();
  const b=bodies().p1, saved=[b.x,b.y,b.hp,b.len,b.k,b.misses,b.falls,b.cap];
  T.lost("p1");
  for(let i=0;i<12;i++)tick();
  assert(bodies().p1===b && !frame.ghosts && !l.auto.has("p1"),k);
  assert((frame.b||frame.s).some(row=>row[0]==="p1"),k);
  assert.deepEqual([b.x,b.y,b.hp,b.len,b.k,b.misses,b.falls,b.cap],saved,k);
  T.addPlayer("p1","回來"); tick();
  assert.equal(bodies().p1,b,k);
  assert(l.inactive().includes("p1"),k);
  T.drop("p2",true,true);tick();T.addPlayer("p2","重入");
  for(let i=0;i<15;i++)tick();
  assert(bodies().p2 && (frame.b||frame.s).some(row=>row[0]==="p2"),k);
  assert(l.auto.has("p2") && l.inactive().includes("p2"),k);
  l.stop();
  const rows=[3,2,1,0].map((n,i)=>({id:"p"+i,tm:i,n,cap:n,pt:n,k:n,d:0,rd:n+1,misses:3-n,sits:n,ko:0,eaten:n}));
  rows.idle=["p3"];
  assert.deepEqual(matchResult(T,g,rows,true).lose,k==="seat"?["p3"]:["p3","p2"],k);
  rows.idle=[];
  assert.deepEqual(matchResult(T,g,rows,true).lose,k==="seat"?["p3"]:["p2"],k);
  T.S.bench=[];assert.deepEqual(matchResult(T,g,rows,true).lose,["p3"],k);
  T.S.bench=["p0","p1"];
  for(const b of rows)b.tm=Number(b.tm>=2);
  const team=matchResult(T,{map:0,A:["p0","p1"],B:["p2","p3"]},rows,true);
  assert.equal(team.winner,1,k); assert.deepEqual(team.lose,["p0","p1"],k); assert.deepEqual(team.tab.map(b=>b.id).sort(),["p0","p1","p2","p3"],k); T.S.bench=[];
  assert(team.sc.every(Number.isInteger),k);
  if(k!=="seat"){
    const zero=rows.map(b=>({...b,cap:0,k:0,n:0,pt:0,misses:0,eaten:0}));
    const draw=matchResult(T,g,zero,true);
    assert(draw.void && !draw.lose.length,k);
    zero.idle=zero.map(b=>b.id);
    assert(matchResult(T,g,zero,true).void,k);
  }
  console.log(k,"名單、倒數、結算 PASS");
}
assert(!table("room",7).can("tag"));
for(const n of [2,3,4,6,10]){
  const list=Array.from({length:n},(_,i)=>({id:"p"+i}));
  const w=seats.newSeat(list,false,0,()=>.42);
  const p=w.b.p0;
  while(w.ph==="go")seats.step(w,1/30);
  assert(w.t>=3 && w.t<6.04);
  assert.equal(w.st.length,n-(n===10?2:1));
  const c=w.st[0];
  Object.assign(p,{x:c.x+32,y:c.y});
  Object.assign(w.b.p1,{x:c.x+2,y:c.y});
  let draws=0;
  w.tie=()=>++draws===1?.95:.05;
  seats.step(w,1/30);assert.equal(c.by,"p1");assert(draws>=2);
  const f=floor.newFloor(list);
  for(let i=0;i<242;i++)floor.step(f,1/30); assert.equal(f.phase,"end");
}
{
  const w=tags.newTag(ids.map(id=>({id})));
  Object.assign(w.b.a,{x:745,y:750});Object.assign(w.b.b,{x:750,y:750});
  w.bombs=[{id:"a",left:5,T:5}];
  tags.step(w,1/30);assert.equal(w.bombs[0].id,"b");
  tags.step(w,1/30);assert.equal(w.bombs[0].id,"b");
  w.b.a.x=600;tags.step(w,1/30);w.b.a.x=745;tags.step(w,1/30);
  assert.equal(w.bombs[0].id,"a");
}
let samples=0;
for(let map=0;map<=arena.SEAT_MAP;map++){
  arena.use(map);
  for(let x=40;x<1500; x+=97)for(let y=40;y<1500;y+=83){
    if(arena.inWall(x,y,arena.R))continue;
    for(let i=0;i<16;i++){
      const mx=Math.cos(i*Math.PI/8),my=Math.sin(i*Math.PI/8);
      const b={x,y,mx,my,brawl:map<3,direct:map>=3,cd:0};
      for(let t=0;t<15;t++)arena.walk(b,1/30);
      assert((b.x-x)*mx+(b.y-y)*my>=-1e-6,JSON.stringify({map,x,y,i})); samples++;
    }
  }
}
for(const n of [2,4,10]){
  const w=tank.newTank(Array.from({length:n},(_,i)=>({id:String(i)})));
  for(let i=0;i<w.size;i++)if(!w.grid[i])for(let j=0;j<16;j++){
    const x=w.col(i),y=w.row(i),mx=Math.cos(j*Math.PI/8),my=Math.sin(j*Math.PI/8);
    const b={x,y,mx,my,dir:0,kx:0,ky:0};
    for(let t=0;t<15;t++)tank.drive(b,1/30,w.grid);
    assert((b.x-x)*mx+(b.y-y)*my>=-1e-6);samples++;
  }
}
console.log("半秒方向樣本",samples);

import * as pistol from "../shared/gun.js";
import { runHint, runResult } from "../shared/games.js";
{
  const w=pistol.newGun(ids.map(id=>({id})),{n:0}), {a,b,c}=w.b;
  Object.assign(a,{x:100,y:100,safe:0,g:3,am:1});
  Object.assign(b,{x:210,y:100,safe:0});
  Object.assign(c,{x:180,y:100,safe:1});
  const aim=()=>pistol.autoAim(a,[c,b],pistol.GUNS[0]);
  assert.equal(aim()[3],b);
  b.x=990;assert.equal(aim(),null);
  b.x=210;b.down=1;assert.equal(aim(),null);
  assert(pistol.fire(w,"a",0,1));assert.equal(a.g,0);
  Object.assign(a,{mx:1,down:.05,hp:0});
  for(let i=0;i<4;i++)pistol.step(w,1/30);
  assert.equal(a.mx,1);assert.equal(a.down,0);
  const g=new Uint8Array(121);
  assert(tank.direct(g,120,120,440,120));
  g[14]=1;assert(!tank.direct(g,120,120,440,120));
  assert(!tank.direct(g,120,120,850,120));
  const u=U.newRing(ids.map(id=>({id})));
  assert(U.dash(u,"a",.1,1));const speed=u.b.a.vx;
  assert(!U.dash(u,"a",2,1));assert.equal(u.b.a.vx,speed);
}
{
  const t=table("room",4);let clock=at;t.now=()=>clock;
  t.act("p0","lob","run");t.act("p0","start");
  const g=t.S.g;clock=g.due;t.pump();t.moved();
  clock+=1000;
  runHint(t,g,"p1",{course:g.seed,tap:.8,d:[2]});
  t.lost("p1");clock+=13000;t.addPlayer("p1","回來");
  assert.deepEqual(t.viewFor("p1").g.resumeJumps,[.8]);
  assert.equal(t.viewFor("p2").g.resumeJumps,undefined);
  assert.equal(t.viewFor("p1").g.pausedMs,13000);
  clock=g.due;t.pump();assert(!g.absent?.p1);
  assert.equal(g.top.find(b=>b[0]==="p1")[1],runResult(g,"p1",false,[.8],12).n);
}
{
  const t=table("room",3);let clock=at;t.now=()=>clock;
  t.act("p0","lob","run");t.act("p0","start");
  const g=t.S.g;clock=g.due;t.pump();
  clock+=14999;t.pump();assert.equal(g.ph,"play");
  clock++;t.pump();assert(g.void && !g.lose.length);
}

// 實桌判負，整隊離席記口數。
for (const k of games.concat("run")) {
  const T=table("room",4);
  assert(T.act("p0","lob",k));
  if (k!=="seat") assert(T.act("p0","opt",k==="gun"?0:1),k);
  assert(T.act("p0","start"),k);
  const g=T.S.g;
  if(g.ph==="ready") T.act("p0","go",null,g.r);
  GAMES[k].tick(T,g);
  const left=k==="seat"?g.order.slice(0,3):g.A || g.order.filter(id=>g.tms[id]===0);
  assert.equal(left.length,k==="seat"?3:2,k);
  const L=new Live(T,()=>{},()=>{});
  L.sync();clearInterval(L.tm);
  if(k==="seat") move(T,g.order[3],L);
  for (const id of left) T.drop(id,true,true);
  if (L.w) { L.last=Date.now()-50; L.loop(); }
  // 踩空剩一人也停場兩秒，停完才結算。
  if (k==="floor") {
    assert.equal(g.ph,"play",k);
    for(let i=0;i<60 && g.ph!=="end";i++){L.last=Date.now()-50;L.loop();}
  }
  if (k==="seat") assert.equal(T.P(g.order[3]).wins,1);
  assert.equal(g.ph,"end",k);
  assert(g.forfeit && !g.cancelled,k); assert.deepEqual([...g.lose].sort(),[...left].sort(),k);
  if (k!=="seat") assert.equal(g.winner,1,k);
  for (const id of left) assert.equal(T.P(id).sips,1,k);
  L.stop();
}
console.log("實桌離席與口數 PASS");

// 出生和散落位置要容得下整個角色。
for (const n of [2,3,4,6,10,12]) {
  const players=Array.from({length:n},(_,i)=>({id:"p"+i}));
  for(let map=0;map<3;map++){
    for(const make of [
      ()=>arena.newWorld(players,false,map),
      ()=>pistol.newGun(players,{n:0,map}),
      ()=>pistol.newGun(players,{n:2,map}),
      ()=>seats.newSeat(players,false,map),
      ()=>tags.newTag(players,false,map)
    ]){
      const w=make();
      for(const b of Object.values(w.b).concat(w.caps||[])) {
        assert(!arena.inWall(b.x,b.y,arena.R),JSON.stringify([n,w.map,b.id,b.x,b.y]));
        assert(b.x>=arena.R && b.x<=arena.W-arena.R && b.y>=arena.R && b.y<=arena.H-arena.R);
      }
    }
    const t=tank.newTank(players,{map});
    for(const b of t.all)assert.equal(t.grid[t.cell(b.x,b.y)],0);
  }
}
for(const tie of [0,.99]){
  const w=seats.newSeat([{id:"a"},{id:"b"}]);
  while(w.ph==="go")seats.step(w,1/30);
  const c=w.st[0];
  for (const b of Object.values(w.b)) Object.assign(b,{x:c.x,y:c.y});
  let i=0; w.tie=()=>i++ ? 1-tie : tie;
  seats.step(w,1/30);
  assert.equal(c.by,tie===0?"a":"b");
}
console.log("出生點、散落物與同距競爭 PASS");

// 沒有人操作不能靠自走、出生點或紅利決定輸家。
const realNow=Date.now;
let clock=at;
Date.now=()=>clock;
try {
  for (const k of games) {
    const T=table("room",4);
    T.act("p0","lob",k);
    if(k==="gun") T.act("p0","opt",2);
    T.act("p0","start");
    const g=T.S.g;
    if(g.ph==="ready")T.act("p0","go",null,g.r);
    GAMES[k].tick(T,g);
    const l=new Live(T,()=>{},()=>{});
    l.sync(); clearInterval(l.tm);
    for (let i=0;i<150 && l.w;i++){ clock+=100; l.loop(); }
    l.stop();
    assert.equal(g.ph,"end",k);
    assert(g.void && !g.lose.length,k);
    assert(T.S.players.every(p=>!p.sips && !p.wins),k);
  }
} finally { Date.now=realNow; }
console.log("全桌靜止十五秒內作廢 PASS");

// 搶跑、回傳鎖與全桌放手。
{
  const w=tags.newTag(ids.map(id=>({id})),false,0,()=>0);
  assert(Object.values(w.b).every(b=>Math.hypot(b.x-750,b.y-750)<130));
  tags.step(w,.4);assert.equal(w.bombs.length,0);
  tags.step(w,.51);assert.equal(w.bombs.length,1);
  Object.assign(w.b.b,{x:w.b.a.x,y:w.b.a.y});
  tags.step(w,1/30);assert(tags.snap(w).blocked.includes("a"));
  for(let i=0;i<260;i++) tags.step(w,1/30);
  assert(w.cancelled && tags.done(w));
}
{
  const N=await import("../shared/snake.js");
  for(const len of [1,2,4,8,15,24]){
    const w=N.newPit(["a","b"]);w.food=[];
    Object.assign(w.s.a,{len,x:1690});
    N.stepPit(w,1/30);
    assert.equal(w.s.a.len,Math.round(len/2));
    N.steer(w,"a",.7);
    for(let i=0;i<9;i++)N.stepPit(w,1/30);
    assert.equal(w.s.a.want,.7);
    assert.equal(w.s.a.b.length,Math.round(len/2));
  }
}
{
  let seed=183;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  for(const n of [2,3,4,6,9,10,12]) for(let j=0;j<50;j++) {
    const w=seats.newSeat(Array.from({length:n},(_,i)=>({id:"p"+i})),false,0,random);
    const seatsByRound={2:[1],3:[2,1],4:[3,2,1],6:[5,3,2,1],9:[8,5,3,2,1],10:[8,5,3,2,1],12:[10,6,4,2,1]}[n];
    let frames=0, stops=0, pause=0;
    while(!w.end){
      assert(++frames<=50*30);
      const was=w.pause;
      for(const id in w.b) seats.bot(w,id,1/30);
      seats.step(w,1/30);
      if(w.ev.some(v=>v[0]==="stop")) {
        assert.equal(w.st.length,seatsByRound[stops++]);
        assert(w.st.every(s=>!s.by));
      }
      if(w.pause) pause++;
      if(was && !w.pause) {
        assert(pause>=30 && pause<=45);
        assert.equal(w.ph,"go");
        assert.equal(seats.alive(w).length,seatsByRound[stops-1]);
        pause=0;
      }
      w.ev.length=0;
    }
    assert.equal(w.round,seatsByRound.length);
    assert.equal(stops,w.round);
    assert.equal(seats.alive(w).length,1);
    assert(w.st.some(s=>s.by===seats.alive(w)[0].id));
  }
}

// 酒蟲留在碰撞點，斷尾數和快照一致。
{
  const N=await import("../shared/snake.js"), w=N.newPit(["a","b"]);
  w.food=[];
  const {a,b}=w.s;
  Object.assign(a,{x:850,y:850,len:16,b:Array.from({length:16},(_,i)=>[835-15*i,850])});
  Object.assign(b,{x:850,y:700,b:[[850,850]]});
  assert(N.crash(w,"a","b",850,850));
  N.stepPit(w,1/30);
  const m=N.snapPit(w);
  assert.deepEqual(m.s[0].slice(1,3),[850,850]);
  assert.equal(m.s[0][5],8);
  assert.equal(m.e.find(v=>v[0]==="die")[6],8);
  assert.equal(w.food.slice(0,3).reduce((n,q)=>n+q[3],0),8);
  for(let i=0;i<9;i++) N.stepPit(w,1/30);
  assert(a.alive && Math.hypot(a.x-850,a.y-850)<7);
  assert(!N.crash(w,"a","b",850,850));
}
// 代打撞鍋不扣本人長度，回座後恢復正常。
{
  const N=await import("../shared/snake.js"), w=N.newPit(["a","b"],null,()=>0);
  const a=w.s.a;
  w.cover=new Map([["a",{}]]);
  for(const expected of [8,4]) {
    w.food=[];
    Object.assign(a,{x:1640,y:850,a:0,want:0});
    N.stepPit(w,1/30);
    assert.equal(a.len,expected);
    assert.equal(w.ev.find(e=>e[0]==="die" && e[1]==="a")[6],8-expected);
    assert(w.t<a.safe);
    w.cover.delete("a");
    w.t=a.safe;w.ev=[];
  }
}
// 同步滿力互撞也能分勝負。
{
  const {countSeconds}=await import("../shared/games.js");
  assert.equal(countSeconds("sumo",{due:3400},3399),1);
  assert.equal(countSeconds("sumo",{due:3400},3400),0);
  for(let j=1;j<=100;j++){
    let seed=j;
    const w=U.newRing([{id:"a"},{id:"b"}],()=> (seed=seed*16807%2147483647)/2147483647);
    for(let t=0;t<2100 && w.left;t++){
      const {a,b}=w.b;
      if(t%5===0 && U.ready(a) && U.ready(b)){
        const dir=Math.atan2(b.y-a.y,b.x-a.x);
        U.dash(w,"a",dir,1); U.dash(w,"b",dir+Math.PI,1);
      }
      U.step(w,U.DT);
    }
    assert(!w.left && U.score(w.b.a)!==U.score(w.b.b));
  }
}
// 輕推與零戰績作廢，速報也不能先點名。
for (const k of ["tag","brawl"]) for(const team of [false,true]){
  const t=table("room",4);
  t.act("p0","lob",k); if(team)t.act("p0","opt",1);
  t.act("p0","start");
  const g=t.S.g;
  if(k==="brawl")t.act("p0","go",null,g.r);
  GAMES[k].tick(t,g);
  const live=new Live(t,()=>{},()=>{});
  live.sync(); clearInterval(live.tm);
  const w=live.w;
  for(const id of g.order) live.msg(id,{k:"i",x:.02,y:0,n:1,r:g.r});
  if(k==="tag"){
    for(let i=0;i<190;i++)tags.step(w,1/30);
    assert(w.cancelled);
  }else w.left=0;
  const rows=live.rows(w);
  if(k==="tag") assert(tags.result(w).cancelled);
  t.S.bench=team?g.A.slice():g.order.slice(1);
  const late=matchResult(t,g,rows,true);
  assert(late.void && late.cancelled && !late.forfeit);
  assert.deepEqual(late.lose,[]);
  t.S.bench=[];
  const m=live.frame();
  assert.deepEqual(m.lose,[]);
  assert(m.verdict.cancelled && m.verdict.void && !m.verdict.bottom.length);
  live.finish();
  assert(g.cancelled && g.void && !g.lose.length && t.S.players.every(p=>!p.sips && !p.wins));
}
console.log("酒蟲原地縮短、相撲同步滿力百局、作廢速報 PASS");
// 預估落地早於伺服器時，圈和傷害同一格結束。
{
  const shots=new Shots("a",()=>false,34,true);
  const bottle={i:47,o:"b",x:125,y:120,T:.8,rad:86};
  shots.add(bottle,0);
  const tick=dt=>shots.step(dt,800,800,["a"],()=>[125,120],()=>true);
  assert(!tick(.016).length && shots.L.length===1);
  bottle.boom=true;
  const boom=["boom",125,120,47], hit=["hit","a",10,0,"b",47];
  shots.confirm(hit,{at:850,b:[["a",125,120]],e:[boom,hit]});
  assert.deepEqual(tick(.016).map(q=>q[0]),["boom","touch","land"]);
  assert(!shots.L.length);
}

// 盲測原始軌跡。每次 move 有四個觸控取樣。
{
  const traces=[
    [
      70,284,97,275,120,281,129,271,135,277,137,273,129,262,
    ],
    [
      72,284,84,299,95,315,115,322,136,326,148,312,165,292,184,283,203,274,
      218,260,231,244,238,227,246,205,237,188,224,171,205,163,184,160,168,171,
      146,185,133,201,119,220,102,221,82,222,65,232,45,248,56,261,80,272,
      99,275,120,274,141,280,168,289,181,306,192,323,194,342,197,360,178,358,
      153,349,136,342,112,337,115,319,119,293,141,297,165,303,155,290,134,285,
      119,292,96,304,98,282,107,256,119,240,135,222,143,202,149,179,144,155,
      139,131,118,124,92,115,92,92,99,71,114,58,132,42,145,62,155,84,
      154,104,157,130,152,150,149,173,128,180,105,189,89,171,75,150,53,146,
      30,145,19,137,6,130,10,110,21,94,40,103,61,114,
    ],
    [
      72,284,83,300,95,323,99,340,101,361,88,358,71,351,
    ],

  ];
  const replay=([x,y,...moves])=>{
    const center={x,y};
    let angle;
    for (let i=0;i<moves.length;i+=2) {
      const X=moves[i],Y=moves[i+1];
      for (let n=1;n<=4;n++) {
        const u=x+(X-x)*n/4,v=y+(Y-y)*n/4;
        const d=Math.hypot(u-center.x,v-center.y);
        const before={...center};
        angle=stickAngle(center,u,v) ?? angle;
        if (d<=STICK) assert.deepEqual(center,before);
        if (d>=2) assert(Math.abs(angle-Math.atan2(v-center.y,u-center.x))<1e-8);
        assert(Math.hypot(u-center.x,v-center.y)<=STICK+1e-7);
      }
      x=X; y=Y;
    }
    return Math.round(angle*180/Math.PI);
  };
  assert.deepEqual(traces.map(replay),[-28,-43,117]);
  assert.equal(replay([21,94,40,103,61,114]),27);
  for(const fps of [30,60,120]) {
    const p=new Worm();
    p.sync(["a",850,850,0,1],10);
    for(let i=1;i<=fps/10;i++) p.step(Math.PI,1/fps,i*1000/fps);
    assert(Math.abs(Math.abs(p.a)-Math.PI)<1e-6);
    p.sync(["a",850,850,0,0,4,[],1],130);
    assert.equal(p.touch([{id:"b",pts:[[p.x,p.y]]}],800,"a",135),null);
    p.step(0,.1,240);
    assert(Math.abs(p.a)<1e-6);
  }
}
{
  const N=await import("../shared/snake.js");
  const w=N.newPit(["a","b"],null,()=>0),a=w.s.a;
  Object.assign(a,{x:850,y:850,a:0,want:0,b:[]});
  w.food=[[101,833,850,1],[102,879,850,1]];
  N.stepPit(w,1/30);
  assert(w.food.some(f=>f[0]===101));
  assert.deepEqual(w.ev,[["eat","a",102]]);
  Object.assign(a,{x:1639,y:850,a:0,want:0,played:true});
  N.stepPit(w,1/30);
  const p=new Worm();
  p.sync(N.snapPit(w).s[0],10);
  const m=p.step(Math.PI/2,.05,60,799);
  assert(N.report(w,"a",m.a,m.X,m.Y,m.h));
  assert.equal(a.want,m.a);
  assert(!N.crash(w,"a","pot",1640,850));
  for (const [t,gap,count] of [[28,40,1],[31,19,1],[31,20,3]]) {
    const v=N.newPit(["a","b","c","d"],id=>+(id>"b"),()=>.5);
    v.t=t; v.food=[];
    for (const s of Object.values(v.s)) {
      s.x=(s.x+850)/2; s.y=(s.y+850)/2; s.b=[];
    }
    v.s.a.played=v.s.c.played=true;
    v.s.c.len+=gap;
    N.stepPit(v,1/30);
    assert.equal(v.food.length,count);
    for (const f of v.food.slice(1)) assert(f[3]===1 && Math.hypot(v.s.a.x-f[1],v.s.a.y-f[2])<161);
  }
}
{
  const {status,reason}=await import("../js/seen.js");
  const c={me:"b",S:{game:"snake"},g:{A:["a"],B:["b"]}};
  assert.equal(status(c,null,[27,27]),"平手，同長不喝");
  assert.equal(reason(c,{...c.g,sc:[27,27]}),"平手，同長不喝");
  assert.equal(reason(c,{...c.g,sc:[29,32]}),"紅隊領先 3 節");
  assert.equal(status(c,null,[29,32]),"領先 3 節");
  assert.equal(status(c,null,[32,29]),"落後 3 節");
  c.g={};
  assert.equal(status(c,null,[["a",19],["b",18],["c",30]]),"墊底　再吃 2 節就不用喝");
  assert.equal(status(c,null,[["a",19],["b",18]]),"墊底　再吃 1 節就不用喝");
  assert.equal(status(c,null,[["a",18],["b",19]]),"第 1 名　比墊底多 1 節");
}
// 正推鬼抓人的桌子，不沿桌緣漂移。相撲放手停步，衝撞保留慣性。
{
  const w=tags.newTag(ids.map(id=>({id}))), b=w.b.a;
  Object.assign(b,{x:290-arena.R,y:340});
  arena.setInput(w,b.id,1,0);
  for(let i=0;i<18;i++) tags.step(w,1/30);
  assert.equal(b.y,340);assert.equal(b.x,290-arena.R);
  const s=U.newRing(ids.map(id=>({id}))), a=s.b.a;
  const width=U.snap(s).b[0].length;
  U.walk(s,"a",1,0);
  for(let i=0;i<12;i++) U.step(s,U.DT);
  assert(a.x>25 && a.x<32);
  const active=U.snap(s);assert.equal(active.b[0].length,width);assert.equal(U.load(active).b.a.mx,1);
  const x=a.x;U.walk(s,"a",0,0);U.step(s,U.DT);assert.equal(a.x,x);
  assert(U.dash(s,"a",0,.72));U.step(s,U.DT);assert(a.x>x+10);
  const old=U.snap(s);old.b.forEach(r=>r.length=16);
  const copy=U.load(old);U.step(copy,U.DT,false);assert(Number.isFinite(copy.b.a.x));
}

// 酒滴中心進入臉側就吃到，臉外的留在原處。
{
  const N=await import("../shared/snake.js");
  for (const a of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
    const w=N.newPit(["a","b"]), s=w.s.a;
    Object.assign(s,{x:850,y:850,a,want:a,b:[],hx:850,hy:850,rep:0,shownAngle:a});
    const drop=(id,d,v)=>[id,850+2*Math.cos(a)-d*Math.sin(a),850+2*Math.sin(a)+d*Math.cos(a),v];
    w.food=[drop(101,23,3),drop(102,-24,1)];
    N.stepPit(w,1/30);
    assert.deepEqual(w.ev,[["eat","a",101,3]]);
    assert.equal(s.len,11);
    assert(w.food.some(f=>f[0]===102));
  }
  for (const head of [true,false]) {
    const w=N.newPit(["a","b"]), {a,b}=w.s;
    w.food=[];
    Object.assign(a,{x:850,y:850,b:[]});
    Object.assign(b,{x:head?878:960,y:850,b:[[878,850]],waiting:true});
    assert(N.crash(w,"a","b",850,850));
    N.stepPit(w,1/30);
    const events=N.snapPit(w).e;
    assert.equal(events.length,head?2:1);
    for (const row of events) assert.deepEqual(row.slice(8),[head,864,850]);
  }
}
