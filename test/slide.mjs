import { SimTable } from "./lib/play.mjs";
// 固定電腦玩家亂數，虛擬時間只往引擎排好的下一次動作走。
import assert from "node:assert/strict";
import { Table, freshState, CUP } from "../shared/engine.js";
import { sim, points, HALF, LEN, R, LIMIT, lane, origin, flick, held, aimTime, duration, rollTime, slide } from "../shared/slide.js";

let now = 1e12, seed = 1993;
const table = (n, mode = "room", bots = false) => {
  const T = new SimTable(freshState(mode));
  T.now = () => now;
  T.rnd = n => Math.floor(((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296) * n);
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [i % 8, 0], bots);
  T.S.host = "p0";
  assert(T.act("p0", "lob", "slide") && T.act("p0", "start"));
  return T;
};
const pump = T => {
  const at = T.dueAt();
  assert(Number.isFinite(at) && at >= now, "排程卡住");
  now = at;
  assert(T.pump());
};
function check(cups) {
  for (let i = 0; i < cups.length; i++) {
    const c = cups[i];
    if (c.fallen) continue;
    assert(Math.abs(c.x) <= HALF && Number.isFinite(c.y) && c.y <= LEN);
    for (let j = 0; j < i; j++) {
      const b = cups[j];
      if (!b.fallen) assert((b.x - c.x) ** 2 + (b.y - c.y) ** 2 >= (R * 2 - 1e-6) ** 2, "杯子重疊");
    }
  }
}
const line = [{ id: "a", x: 0, y: 710 }, { id: "b", x: 0, y: 710+2*R+1 }, { id: "c", x: 0, y: 900 }];
const shot = { id: "d", x: 0, vx: 0, vy: 1100 };
// 擦過杯緣而沒有接觸，不算撞到。
assert(!sim([{ id: "a", x: 2 * R + .001, y: 700 }], shot).events.some(e => e.type === "hit"));
assert(sim([{ id: "a", x: 2 * R - 1, y: 700 }], shot).events.some(e => e.type === "hit"));
const original = JSON.stringify([line, shot]), ref = sim(line, shot, check);
assert(ref.events.some(e => e.type === "fall") && ref.events.filter(e => e.type === "hit").length >= 2);
for (let i = 0; i < 10000; i++) assert.deepEqual(sim(line, shot), ref);
assert.equal(JSON.stringify([line, shot]), original);
assert.deepEqual([0, 449, 450, 659, 660, 869, 870, 999].map(points), [0, 0, 1, 1, 2, 2, 3, 3]);
for (const [vy, n] of [[300, 0], [750, 1], [850, 2], [950, 3]]) {
  const q = sim([], { ...shot, vy });
  assert.equal(points(q.cups[0].y), n);
  assert(Math.abs(q.steps / 120 - vy / 500) < .02);
}
for (const vx of [-300, 0, 300]) assert.equal(sim([], { ...shot, vx, vy: 1050 }).cups.length, 0);
// 故意反覆用最低出手速度擠同一個起點，含第一格都不能疊杯。
let packed = [];
for (let i = 0; i < 14; i++) {
  const next = sim(packed, { id: String(i), x: 0, vx: 0, vy: 200 }, check);
  assert(next.steps < 1200);
  packed = next.cups;
}
assert.equal(packed.length, 14);
const pushed=sim([{id:"d",x:0,y:820}],{...shot,vy:960});
assert.equal(points(pushed.cups[0].y),3);
assert(sim([{id:"d",x:0,y:820}],{...shot,vy:1097}).events.some(e=>e.type==="fall"&&e.i===0));
console.log("同一組連撞重播 10000 次，結果一致");

{
  const T = table(3), g = T.S.g, before = JSON.stringify(g);
  now+=1000;
  const good = [0, 0, 900];
  for (const x of [null, {}, [], "0,0,900", [0, 0], [...good, 1], ["0", 0, 900], [true, 0, 900], [0, null, 900], [0, 0, {}], [0, NaN, 900], [Infinity, 0, 900], [0, 0, -10], [0, 0, 1e6], [LIMIT + 1, 0, 900], [0, 600, 900], [0, 200, 1120]]) T.act(g.t, "throw", x, g.r);
  T.act(g.t, "throw", good, g.r - 1);
  T.act("outside", "throw", good, g.r);
  assert.equal(JSON.stringify(g), before);
  const v=flick(g,lane(g),origin(g)+120,0,700);
  for (const bad of [[...v,1],v.slice(0,6),[...v.slice(0,5),Infinity,600],[...v.slice(0,5),10,null],[...v.slice(0,5),0,origin(g)],[v[0],1100,900,...v.slice(3)]]) {
    T.act(g.t,"throw",bad,g.r);
    assert.equal(JSON.stringify(g),before);
  }
  assert.equal(T.dueAt(),now+5000);
  pump(T);
  assert.equal(g.ph,"aim"); assert.equal(g.k,3); assert.deepEqual(g.cups,[]); assert(!g.shot);
  now+=1000;
  for (const p of g.order) T.act(p,"throw",[0,0,300],g.r);
  assert.equal(g.ph,"roll"); assert.equal(g.next.length,3);
  const roll=JSON.stringify(g);
  T.act(g.t,"throw",good,g.r); assert.equal(JSON.stringify(g),roll);
  T.drop(g.shot.id,true,true); pump(T);
  T.drop(g.t,true,true); assert.equal(T.S.game,"slide"); assert(!T.S.waitBack && (T.active(g.t)||g.ph==="end"));
}
for (const disconnect of [false, true]) {
  const T = table(5), g = T.S.g, id = g.t;
  if (disconnect) T.lost(id);
  else T.drop(id, true, true);
  if (!T.active(g.t)) pump(T);
  now=Math.max(now,g.since+g.readyMs);
  T.act(g.t,"throw",[0,0,900],g.r);
  for (let i = 0; i < 40 && g.ph !== "end"; i++) {
    if (g.t) assert(T.on(g.t));
    pump(T);
  }
  assert.equal(g.ph, "end");
  assert(g.tab.some(r => r.id === id)); assert.equal(T.P(id).rounds,g.void?0:1); if(g.void) assert(!g.lose.length && g.tab.every(r=>!r.n));
}
assert(CUP.duel.includes("slide") && CUP.team.includes("slide"));
for (const n of [2,3,4,5,6,10,12]) {
  const t=new Table(freshState("local"));
  for(let i=0;i<n;i++)t.addPlayer("p"+i,"玩家"+i,[0,0]);
  assert.equal(t.can("slide"),n<=4); assert(!t.can("run")); assert.equal(t.can("race2"),n<=4);
}
for (const mode of ["duel","tie","local","four"]) {
  const T=table(mode==="duel"||mode==="four"?4:3,"local");
  if(mode==="duel") for(const a of [["new"],["ready"],["mode","duel"],["game","slide"],["go"]])assert(T.act("p0","cup",a));
  const g=T.S.g,n=g.order.length;
  assert.equal(n,mode==="duel"?2:mode==="four"?4:3);
  if (mode==="duel") assert.deepEqual([...g.order].sort(),T.S.cup.pair.slice().sort());
  for(let round=0;round<3;round++){
    for (let j=0;j<n;j++) {
      const r=g.r;
      assert.equal(g.t,g.order[j]); assert.equal(T.dueAt(),Infinity);
      T.act(T.next(g.t),"cupReady",null,r);
      T.act(g.t,"throw",[0,0,950],r);
      assert.equal(g.r,r); assert(g.waitCup);
      T.act(g.t,"cupReady",null,r); assert.equal(T.dueAt(),now+5000);
      now+=300;
      const y=!j&&!round&&mode!=="tie"?930:1300;
      const move=y>1000 ? flick(g,lane(g),origin(g)+50,lane(g)<0?-500:500,200) :
        flick(g,lane(g),origin(g)+100,0,Math.sqrt((y-origin(g)-100)*1000));
      T.act(g.t,"throw",move,g.r);
      assert.deepEqual(T.viewFor(g.t).g.v,{});
      assert.equal(g.ph,j===n-1?"roll":"aim");
    }
    assert.equal(g.shots.length,n);pump(T);
  }
  assert.equal(g.ph,"end");
  if(mode==="duel"){assert.equal(g.cup.p,1);assert.equal(T.S.cup.pair[g.cup.w],g.order[0]);}
  if(mode==="tie"){assert.deepEqual(g.lose,[]);assert(g.tab.every(r=>r.n===0));}
  if(mode==="local"||mode==="four"){
    assert.deepEqual(g.tab.map(r=>r.n),g.order.map((_,i)=>i?0:3));
    assert.deepEqual(g.lose.slice().sort(),g.order.slice(1).sort());
  }
  assert.deepEqual(T.S.sip?.who||[],g.lose);
}

{
  const T=table(4,"solo",true),g=T.S.g;
  let shots=0;
  while(g.ph!=="end"){
    const start=now;
    while(g.ph==="aim")pump(T);
    assert(now-start-g.readyMs<=1000);
    assert.equal(g.shots.length,4);
    shots+=g.shots.length;
    pump(T);
    assert(now-start<=1500*4);
  }
  assert.equal(shots,12);
}
let games=0,ms=0,shots=0,wins=0,losses=0,ko=0,fall=0;
for (let n=2;n<=12;n++) {
  for(let j=0;j<40;j++) {
    const T=table(n,"room",true), g=T.S.g, start=now, sum={};
    assert.deepEqual([...g.order].sort(),T.ids.sort());
    assert(T.S.idleUntil);assert.equal(g.per,3);
    for(let round=0;round<3;round++) {
      const pre=structuredClone(g.cups), deadline=now+g.readyMs+1000;
      assert.equal(g.ph,"aim");assert.equal(g.k,n*round);
      assert.equal(new Set(g.starts.map(q=>q[0])).size,n);
      assert(Math.min(...g.starts.map(q=>q[0]))<=-110 && Math.max(...g.starts.map(q=>q[0]))>=110);
      while(g.ph==="aim"){assert(T.dueAt()<=deadline,"電腦超過一秒");pump(T);}
      assert.equal(g.ph,"roll");assert.deepEqual(g.cups,pre);
      assert.deepEqual(g.shots.map(q=>q.id),g.order);
      const tv=JSON.parse(JSON.stringify(T.viewFor("tv").g));
      const replay=sim(tv.cups,tv.shots,check);
      assert.deepEqual(replay.cups,g.next);
      assert.equal(g.due,now+g.duration);
      const falls=replay.events.filter(e=>e.type==="fall");
      assert.equal(g.duration,rollTime(g,replay.steps,falls.length));
      const motion=duration(replay.steps,!!falls.length);
      assert(motion>=390 && motion<=1090);
      if(falls.length) assert.equal(motion-duration(replay.steps,false),400);
      assert.equal(g.log.filter(q=>q.round===round).length,falls.length);
      assert.deepEqual(tv.v,{});
      assert(g.duration>=1175 && g.duration<=1690+400*falls.length);
      for(const e of falls){
        const victim=replay.bodies[e.i].id;
        if(victim!==e.by)(sum[victim] ||= [0,0])[0]--;
      }
      if(round===2) for(const p of T.S.players)delete p.bot;
      pump(T);
      const keep=replay.cups;
      if(g.ph==="end")for(const c of keep){const q=sum[c.id] ||= [0,0],v=points(c.y);q[0]+=v;q[1]=Math.max(q[1],v);}
      assert.deepEqual(g.cups,keep);shots+=n;
    }
    assert.equal(g.tab.length, n);
    assert(now - start <= 29410);
    const high = g.tab[0].n, low = g.tab.at(-1).n;
    assert.deepEqual(g.lose.slice().sort(), high === low ? [] : g.tab.filter(r => r.n === low).map(r => r.id).sort());
    for (const [i, r] of g.tab.entries()) {
      assert.equal(r.n, sum[r.id]?.[0] || 0);
      assert.equal(r.best, sum[r.id]?.[1] || 0);
      assert(!i || r.n <= g.tab[i - 1].n);
      assert.equal(T.P(r.id).sips, +g.lose.includes(r.id));
      ko += r.ko; fall += r.fall;
    }
    if (n === 2) { wins += T.P("p0").wins; losses += T.P("p0").sips; }
    ms += now - start; games++;
  }
}
assert(wins && losses && ko > 0 && ko <= fall);
console.log(`電腦 2 到 12 人各 40 場，共 ${games} 場 ${shots} 杯，模擬平均 ${(ms / games / 1000).toFixed(1)} 秒，摔落 ${fall} 杯，其中撞掉對手 ${ko} 杯`);
console.log(`雙人玩家 p0 ${wins} 勝 ${losses} 敗 ${40 - wins - losses} 平`);

// 有分與零分都留桌，被對方撞落再扣分，自己掉桌不額外扣。
for(const y of [300,500,800,930])for(const self of [false,true]){
  const T=table(3),g=T.S.g,[a,b]=g.order,id=self?a:b;
  g.cups=[{id,x:0,y}];g.starts[0]=[0,0];
  now+=1000;T.act(a,"throw",flick(g,0,y-10,0,1120),g.r);
  pump(T);
  assert.equal(g.ph,"roll");assert.equal(g.shots[0].y,y-2*R);
  assert.deepEqual(g.log.map(q=>[q.by,q.id,q.lost,q.minus]),[[a,id,points(y),+!self]]);
  assert.equal(g.hits?.length||0,+!self);
  if(!self)assert.equal(g.hits[0].minus,1);
  pump(T);assert.equal(g.bank?.[id]?.[0]||0,-Number(!self)||0);
  assert.equal(g.bank?.[a]?.[0]||0,0);
}
{
  const T=table(12),g=T.S.g,start=now;
  while(g.ph!=="end"){assert.equal(g.ph,"aim");pump(T);}
  assert.equal(g.void,"idle");assert.equal(now-start,15000);
  T.act("p0", "next", null, g.r);
  assert(!g.rdy);
  now += 2000;
  T.act("p0", "next", null, g.r);
  assert(g.rdy.p0);
  T.act("p0", "next", "all", g.r);
  assert.equal(T.S.g, g);
  now += 13000;
  T.act("p0", "next", "all", g.r);
  assert.notEqual(T.S.g, g);
}
{
  const T=table(3),g=T.S.g,[a,b,c]=g.order;
  for(let round=0;round<3;round++){
    now+=1000;
    for(const p of g.order)T.act(p,"throw",[0,0,700],g.r);
    pump(T);
  }
  now+=2000;
  T.act(a,"next",null,g.r);T.act(b,"next",null,g.r);assert.equal(T.S.g,g);
  T.act(c,"next",null,g.r);assert.notEqual(T.S.g,g);assert.equal(T.S.g.t,b);
}
for (const n of [2,3,4,5,6,7,8,9,10,11,12]) {
  const T=table(n),g=T.S.g,start=now;
  assert.equal(aimTime(n),5000);
  let prev;
  while(g.ph!=="end"){
    const opened=now, packets=[];
    assert.equal(g.ph,"aim"); assert.equal(g.due-now,6000);
    if(prev)assert(g.starts.every(([x],i)=>x!==prev[i][0]));
    if(prev && n===2)for(const [x] of g.starts)assert(prev.every(([a])=>Math.abs(x-a)>2*R));
    prev=g.starts;
    for(const p of g.order) {
      const h=T.viewFor(p).g;
      assert.equal(h.t,p);assert.deepEqual(h.v,{});assert(!h.sent&&!h.mine);
      const v=flick(h,lane(h),origin(h)+150,0,600);
      const before=JSON.stringify(g);
      T.act(p,"throw",v,h.r);assert.equal(JSON.stringify(g),before);
      packets.push([p,v]);
    }
    const reverse=new Table(structuredClone(T.S));
    reverse.now=()=>now; now+=1000;
    for (const [p,v] of packets.slice().reverse()) reverse.act(p,"throw",v,g.r);
    for(const [p,v] of packets){
      const before=JSON.stringify(g);
      T.act(T.next(p),"throw",v,g.r);assert.equal(JSON.stringify(g),before);
      if(p===g.order[n-1])now=g.due-1;
      T.act(p,"throw",v,g.r);
      const submitted=JSON.stringify(g);
      T.act(p,"throw",[0,0,300],g.r);assert.equal(JSON.stringify(g),submitted);
      if(g.ph==="aim")assert(T.viewFor(p).g.sent && T.viewFor(p).g.mine);
      for(const id of [...g.order,"tv"]){
        const view=T.viewFor(id).g;
        assert.deepEqual(view.v,{});
        if (!view.sent)assert(!view.mine);
        if (g.ph==="aim")assert(!view.shots&&!view.next);
      }
    }
    assert.equal(g.ph,"roll");assert.equal(g.shots.length,n);
    assert.deepEqual(g.next,reverse.S.g.next);assert.deepEqual(g.log,reverse.S.g.log);
    assert.deepEqual(g.shots.map(q=>q.vy),packets.map(q=>q[1][2]));
    pump(T);assert(now-opened<=15000);
  }
  assert.equal(g.book.length,n*3);assert(now-start+2000<30000);
  const late=table(n),h=late.S.g;
  while(h.ph!=="end"){
    const before=now;
    now=h.due-1;
    late.act(h.t,"throw",[0,0,300],h.r);pump(late);
    assert.equal(h.shots.length,1);
    assert(!late.viewFor("tv").g.played?.[h.order[1]]);
    pump(late);assert(now-before<=15000);
  }
  assert.equal(h.cups.length,3);
}
for(const mode of ["team","duel","rand","pick"]){
  const T=table(10);
  if(mode==="team"||mode==="duel"){
    for(const a of [["new"],["shuf"],["ready"],["mode",mode],["game","slide"],["go"]])assert(T.act("p0","cup",a));
  }else{
    T.act("p0","lob","slide");T.act("p0","opt",mode==="rand"?1:2);T.act("p0","start");
  }
  const g=T.S.g,start=now;
  assert(g.A.length===g.B.length && g.A.length===(mode==="duel"?1:5));
  while(g.ph!=="end"){
    now=g.due-1;
    for(const id of g.order){
      const h=T.viewFor(id).g;
      T.act(id,"throw",flick(h,lane(h),origin(h)+50,0,g.A.includes(id)?740:280),g.r);
      assert.deepEqual(T.viewFor("tv").g.v,{});
    }
    assert.equal(g.ph,"roll");pump(T);
  }
  assert(now-start<=30000);
  assert.equal(g.winner,g.avg[0]===g.avg[1]?null:+(g.avg[1]>g.avg[0]));
  assert.deepEqual(g.lose.slice().sort(),(g.winner===null?[]:g.winner?g.A:g.B).slice().sort());
  console.log(mode,now-start,g.avg);
}
assert.equal(slide.how.length,3);
for(const line of [...slide.how,slide.teamRule,slide.teamGoal])assert([...line].length<=15);

// 實際畫布反投影、手速及手指偏移量。
const listener=globalThis.addEventListener;
globalThis.addEventListener=()=>{};
const {layout,slideTip,slideThrow,labels}=await import("../js/slideview.js");
if(listener)globalThis.addEventListener=listener;
else delete globalThis.addEventListener;
const g={k:0,starts:[[0,0],[111,0]],order:["a","b"],cups:[]};
for(const [w,h] of [[375,553],[390,760],[844,390],[360,640],[553,375],[760,390],[640,360]]){
  const l=layout(w,h,12,false);
  let gap=0,repeat=0;
  for(let i=0;i<50;i++){
    const x=i*73%371-185,y=410+i*83%565,a=l.X(x,y),b=l.Y(y);
    const [u,v]=l.desk(a,b);
    const k=Math.sqrt(1000/Math.hypot(u,v));
    const [,vx,vy]=flick(g,u,v,u*k,v*k);
    let min=Infinity;
    sim([],{x:0,vx,vy},([c])=>{min=Math.min(min,Math.hypot(l.X(c.x,c.y)-a,l.Y(c.y)-b));});
    gap=Math.max(gap,min);assert(min<=l.radius(y) && min<=6.5);
  }
  const motion=(speed,offset,dx=0)=>{
    const t=48000/speed,a=l.cx+offset,y=l.y0+offset;
    const vector=slideThrow(l,g,[{a,y,t:0},{a:a+dx,y:y-48,t}]);
    const [,vx,vy]=vector;
    const [x,b]=held(g,vector[5],vector[6]);
    assert(Math.abs(l.X(x,b)-a+offset-dx)<1e-8 && Math.abs(l.Y(b)-y+offset+48)<1e-8);
    return sim([],[{id:"a",x,y:b,vx,vy}]).cups[0];
  };
  assert(motion(300,0).y<870);assert(motion(1200,0,4).x>0);
  const stop=motion(950,0).y;
  for(let i=0;i<30;i++)repeat=Math.max(repeat,Math.abs(motion(950,i*4-58).y-stop));
  assert(repeat<1e-8);
  let last=0,red=0,out=0;
  for(let v=300;v<=1800;v+=10){
    const c=motion(v,0);
    if (!c){out ||= v;continue;}
    assert(!out && c.y>last);last=c.y;if(c.y>=870)red ||= v;
  }
  assert(red && out>red && out<=1800);
  for(const distance of [400,600,744])for(const offset of [-26,-8,5]){
    const start=l.Y(0)+offset,end=start-distance*(l.y0-l.end)/1000;
    assert(Math.abs(held(g,...slideTip(l,g,0,end-start))[1]-distance)<1e-8);
  }
  console.log(w,h,{gap,repeat,stop,red,out});
}
assert.equal(held({...g,cups:[{x:0,y:670}]},0,850)[1],670-2*R);
const avg=(lo,hi)=>{
  let sum=0;
  for(let i=0;i<1000;i++){
    const c=sim([],[{...shot,y:200,vy:lo+(hi-lo)*i/1000}]).cups[0];
    if(c)sum+=points(c.y);
  }
  return sum/1000;
};
assert(avg(820,890)>avg(165,990)+1.5);

// 同時放手重疊，先回到相碰處。沒有越線就不能算掉桌。
{
  const T=table(2),g=T.S.g;
  now+=1000;
  for(const id of g.order){
    const h=T.viewFor(id).g;
    T.act(id,"throw",flick(h,0,620,0,360),h.r);
  }
  check(g.shots);assert.equal(g.shots.length,2);
  assert(Math.abs(Math.hypot(g.shots[0].x-g.shots[1].x,g.shots[0].y-g.shots[1].y)-2*R)<1e-4);
  const rest=sim([],[{id:"a",x:0,y:LEN,vx:0,vy:0}]);
  assert.equal(rest.cups[0].y,LEN);
  const [x,y]=held({k:0,order:["a"],starts:[[0,0]],cups:[]},0,LEN+300);
  assert.equal(sim([],[{id:"a",x,y,vx:0,vy:0}]).cups.length,0);
}
for(const [w,h] of [[553,375],[640,360],[760,390],[844,390],[1180,664]]){
  const l=layout(w,h,12,w>1000);
  for(let i=0;i<5;i++) {
    const list=Array.from({length:36},(_,j)=>({x:-187+34*(j%12),y:1000-32*Math.floor(j/12)-i*45,p:{len:8}}));
    labels(l,list,null,false);
    for(const b of list)for(const c of list) {
      const a=b.tag,q=c.tag;
      assert(Math.abs(c.u-a.a)>=a.w+4 || Math.abs(c.v-a.y)>=a.h+4);
      if(b!==c)assert(Math.abs(a.a-q.a)>=a.w+q.w || Math.abs(a.y-q.y)>=a.h+q.h);
    }
  }
}
console.log("36 杯八字名牌與白點不重疊");

// 推過頭、輕推和停住再放，不能只看整段手勢的長度。
{
  const l=layout(553,375,2,false);
  const shotAt=(t,y=190)=>slideThrow(l,g,[{a:140,y:300,t:0},{a:140,y:220,t:70},{a:140,y,t}]);
  assert(shotAt(110)[2]>shotAt(130)[2]);
  assert.equal(slideThrow(l,g,[{a:140,y:300,t:0},{a:140,y:222,t:61},{a:140,y:222,t:201}])[2],0);
  assert.equal(slideThrow(l,g,[{a:140,y:300,t:0},{a:140,y:299,t:12}]),null);
}
// 舊按鈕、重送和重連不改已收的出手或扣分。
{
  const T=table(3),g=T.S.g,[a,b,c]=g.order;
  const packet=(t,id,v)=>{
    const q=t.viewFor(id).g;
    t.act(id,"throw",flick(q,lane(q),origin(q)+30,0,v),q.r);
  };
  now+=1100;packet(T,a,920);
  const copy=new Table(JSON.parse(JSON.stringify(T.S)));
  copy.now=()=>now;
  const before=JSON.stringify(copy.S.g);
  copy.act(b,"roar",null,g.r);
  packet(copy,a,900);
  copy.act(b,"throw",[0,0,930,"push",0],g.r);
  assert.equal(JSON.stringify(copy.S.g),before);
  assert.deepEqual(copy.viewFor(a).g.mine,T.viewFor(a).g.mine);
  for(const t of [copy,T]){
    packet(t,b,890);packet(t,c,700);
  }
  assert.deepEqual(copy.S.g.next,g.next);
  assert.deepEqual(copy.S.g.log,g.log);
}
