import { move } from "./lib/play.mjs";
// node test/race2.mjs。伺服器 30 Hz，手機 60 Hz，全程虛擬時間。
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { Live } from "../shared/live.js";
import { GAMES } from "../shared/games.js";
import * as G from "../shared/race2.js";
globalThis.document = { hidden: true };
globalThis.matchMedia = () => ({ matches: false });
globalThis.addEventListener = () => {};
const { RaceSync } = await import("../js/raceview.js");
const { rng } = await import("../js/fx.js");
const dt = 1/30, noop = () => {}, race = (n = 2) => G.newRace(Array.from({length:n}, (_,i)=>({id:"p"+i})),{rnd:rng(1)});
function place(w,b,s,d=0) {
  G.point(w.m,s,d,b);
  Object.assign(b,{s,d,steered:true,a:b.road,v:G.SPEED,pull:0});
}
for (const gap of [50, 57]) {
  const w=race(), [a,b]=w.list;
  place(w,a,0); place(w,b,0,gap); G.step(w,dt);
  assert.equal(a.bumps,+(gap<=2*G.R));
  assert.equal(b.bumps,a.bumps);
  if (a.bumps) assert(a.push<0 && b.push>0 && !a.slow && !b.slow);
  else assert.equal(a.push,0);
}
{
  const w=race(), [a,b]=w.list;
  place(w,a,180); place(w,b,0); w.t=6;
  for(let i=0;i<10;i++) G.step(w,dt);
  assert(b.draft && !a.draft && b.v>a.v+25);
  a.mx=b.mx=.8; a.my=b.my=1;
  G.step(w,dt); assert.equal(b.gas,0); assert.equal(a.gas,0);
  const pull=b.pull;
  place(w,a,w.m.half+370); place(w,b,w.m.half+190); b.pull=pull;
  G.step(w,dt); assert(!a.gas && !b.gas); G.step(w,dt*4); assert(b.gas>a.gas);
  const frame=G.snap(w);
  assert(frame.b.every(q=>q.length===28)); assert.equal(frame.b[1][24],1); assert.deepEqual(frame.air,[]);
  place(w,b,0,96); G.step(w,dt); assert(!b.draft);
}
function party(n, mode, seed) {
  const T = new Table(freshState("room")), r = rng(seed);
  T.rnd = n => Math.floor(r()*n);
  for(let i=0;i<n;i++) T.addPlayer("p"+i,"客人"+i,[0,0]);
  T.act("p0","lob","race2");
  if(typeof mode === "string"){
    T.act("p0","cup",["new"]); T.ids.forEach((id,i)=>T.act("p0","side",[id,i%2]));
    for(const a of [["ready"],["mode",mode]]) assert(T.act("p0","cup",a));
    if(mode==="team" && n%2){
      assert(!T.act("p0","cup",["game","race2"]));
      assert.equal(T.S.game,null);
      return T;
    }
    for(const a of [["game","race2"],["go"]]) assert(T.act("p0","cup",a));
    assert.equal(T.S.game,"race2");
  } else {
    T.act("p0","opt",mode);
    if(mode===2) T.ids.forEach((id,i)=>T.act(id,"side",i%2));
    T.act("p0","start");
  }
  return T;
}
function live(w,r=3) {
  const L = new Live({S:{g:{r}}},noop,noop); L.kind="race2"; L.w=w; return L;
}
{
  const w=race(), L=live(w), b=w.b.p0; b.nitro=2;
  L.msg("p0",{k:"gas",s:1,r:2}); assert.equal(b.nitro,2);
  for(const v of [1e308,NaN,Infinity,[],{},"2",null,-1e308]){
    L.msg("p0",{k:"i",x:v,y:v,n:v,r:3,score:9,time:3});
    L.msg("p0",{k:"gas",s:v,r:3});
  }
  assert.equal(b.cans,1); assert.equal(b.time,0);
  for(let i=0;i<90;i++) G.step(w,dt);
  assert(!JSON.stringify(G.snap(w)).includes("null"));
}
{
  const T=party(3,0,90),g=T.S.g; T.addPlayer("p3","新客"); GAMES.race2.tick(T,g);
  assert.equal(g.order.length,3); assert(!g.order.includes("p3") && T.S.bench.includes("p3")); assert(!Object.keys(g.cpu).length);
  const L=new Live(T,noop,noop); L.sync(); clearInterval(L.tm);
  const tick=()=>{ L.last=Date.now()-100; L.loop(); };
  const body=L.w.b.p1;
  T.lost("p1");
  for(let i=0;i<40;i++){tick();assert(L.w.b.p1===body && !L.auto.has("p1"));}
  T.addPlayer("p1","回座"); tick(); assert(L.w.b.p1===body && !L.auto.has("p1"));
  T.drop("p1",true,true); tick(); assert(L.w.b.p1===body && L.auto.has("p1"));
  for(const id of T.ids) T.lost(id);
  assert(T.S.waitBack && T.S.g.ph==="play"); T.now=()=>Date.now()+9000; T.pump(); assert(!T.S.waitBack);
  for(let j=0;j<700&&L.w;j++)tick();
  assert(g.void && !T.S.cnt.race2);
}
{
  const T=party(3,0,91),g=T.S.g; GAMES.race2.tick(T,g);
  const L=new Live(T,noop,noop); L.sync(); clearInterval(L.tm);
  const tick=()=>{ L.last=Date.now()-100; L.loop(); };
  for(let j=0;j<65;j++)tick();
  assert(L.w && !g.void);
  for(let j=0;j<20&&L.w;j++)tick();
  assert(g.early && g.void && !g.lose.length && !L.w);
}
for(const reverse of [false,true]) {
  const w=race(3), [a,b,c]=w.list;
  place(w,a,w.m.L-7,-95); place(w,b,w.m.L-2,85);
  if(reverse)w.list.reverse();
  G.step(w,dt); assert(a.time>b.time && b.time===w.first);
  assert.equal(w.ev.find(v=>v[0]==="finish")[1],b.id); assert(Math.abs(w.left-(10+w.first-dt))<1e-7);
  place(w,c,w.m.L-200); w.left=.01; G.step(w,dt);
  const end=JSON.stringify(G.result(w)); G.step(w,1); assert.equal(JSON.stringify(G.result(w)),end);
}
{
  const w=race(),[a,b]=w.list;
  place(w,a,w.m.L-7,-95); place(w,b,w.m.L-2,85);
  G.step(w,dt); assert(G.done(w)); assert(w.t<dt+.001);
}
{
  const w=race(),[a,b]=w.list; place(w,a,0);place(w,b,159);
  const n=new RaceSync("tv",0,noop); n.push({at:0,...G.snap(w)},0);n.step(0,dt);
  for(let i=1;i<=600;i++){G.step(w,dt);n.push({at:i*1000*dt,...G.snap(w)},i*1000*dt);}
  assert(!n.step(20000,.25).length);
  assert(Math.abs(n.players.p1.x-b.x)<1);
  const phone=new RaceSync(a.id,0,()=>false); phone.push({at:20100,...G.snap(w)},20100);
  phone.rejoin=true;phone.push({at:20200,...G.snap(w)},20200); assert.equal(phone.P.n,a.n);
}
{
  const w=race(),[a,b]=w.list; place(w,a,w.m.half+100);place(w,b,100);
  G.input(w,a.id,{k:"i",x:.51,y:1,n:1});
  for(let i=0;i<18;i++)G.step(w,dt);
  assert(a.charge>.5);G.input(w,a.id,{k:"i",x:0,y:0,n:2});G.step(w,dt);assert(a.boost && !a.charge);
}
{
  const w=race(),[a,b]=w.list;
  place(w,a,0,-G.EDGE+G.R);place(w,b,-100);
  for(let i=0;i<90;i++){ a.mx=-1; G.step(w,dt); }
  assert(a.s>300 && a.d>=G.R-G.EDGE,"擦牆要繼續往前");
  place(w,b,w.m.half+100); const n=new RaceSync(b.id,0,noop); n.push({at:0,...G.snap(w)},0);
  const before=n.P.b.a;n.step(0,1/60,1,1);
  assert(n.P.b.a!==before && n.P.b.charge>0,"沒等封包就要轉向");
}
// 增加水窪樣本，檢查延遲下畫面接觸才減速。網路保持封包順序，偶爾停 260 毫秒。
function duel(one,jit,spike){
  const r=rng(567+one), delay=()=>one-Math.log(1-r())*jit;
  let hits=0, far=0, jumps=0, frames=0, expected=0;
  for(let round=0;round<3;round++){
    const w=race(),L=live(w), Q=[];
    const spots=[];
    for(let s=320;s<w.m.L;s+=720) spots.push({...G.point(w.m,s),s,k:"water"});
    w.m={...w.m,spots};
    place(w,w.list[round%2],-600); place(w,w.list[1-round%2],-388);
    let t=0;
    const phones=w.list.map(b=>{
      const c={id:b.id,up:0,dn:0,stall:0,prev:null,seen:new Set()};
      c.net=new RaceSync(b.id,0,m=>{c.up=Math.max(c.up,t+delay()); Q.push([c.up,()=>L.msg(b.id,m)]);}); c.net.map=w.m; return c;
    });
    for(let frame=0;frame<2880;frame++){
      t=frame*1000/60;
      for(let i=0;i<Q.length;) if(Q[i][0]<=t)Q.splice(i,1)[0][1]();else i++;
      if(frame%2===0 && frame<2760) {
        G.step(w,dt);
        expected+=2*w.ev.filter(v=>v[0]==="water").length;
        const m={at:t+55555,r:3,...G.snap(w)};
        for(const c of phones){
          if(r()<spike/30)c.stall=t+260;
          c.dn=Math.max(c.dn,t+delay(),c.stall);
          Q.push([c.dn,()=>c.net.push(m,t)]);
        }
      }
      for(const c of phones) {
        const n=c.net;if(!n.P)continue;
        const b=n.P.b, x=G.angle(b.a-b.road), steer=Math.max(-1,Math.min(1,-x*1.8-b.d/88+.05*Math.sin(t*.004)));
        const ev=n.step(t,1/60,steer,0), other=n.ids.find(id=>id!==c.id), p=n.players[other];
        if(c.prev && t>2000){frames++; if(Math.hypot(p.x-c.prev[0],p.y-c.prev[1])>G.SPEED/60*3.2+9) jumps++;}
        c.prev=p.pos;
        for(const v of ev) if(v[0]==="water"){
          hits++;
          const target=n.players[v[1]];
          if(Math.hypot(v[3]-target.x,v[4]-target.y)>G.R+35)far++;
          assert(!c.seen.has(v));c.seen.add(v);
        }
      }
    }
  }
  console.log("單程",one,"抖動",jit,"頓住",spike,"未碰先減速",far+"/"+hits,"跳動",jumps+"/"+frames);
  assert.equal(hits,expected);assert(hits>=30 && far/hits<.03 && jumps/frames<.01);
}
for(const profile of [[12,4,0],[30,18,0],[30,18,.25],[45,45,.25]])duel(...profile);

// 四人和十二人場另外統計各起跑位的實際勝率。
let games=0,finish=0, wins=0, teams=0, comeback=0, late=0, cuts=0, worstGap=0;
const slots = { 4: [0,0,0,0], 12: Array(12).fill(0) };
for(let map=0;map<3;map++){
  let sum=0,N=0,first=99,last=0;
  for(let n=2;n<=12;n++)for(const mode of [0,1,2,3,"duel","team"]){
    if(n===2&&mode==="team") continue;
    const times = mode!==0 ? 1 : n===4 ? 48 : n===12 ? 27 : 1;
    for(let j=0;j<times;j++){
      const T=party(n,mode,++games+117), g=T.S.g;
      if(mode==="team" && n%2){ assert.equal(g,null); continue; }
      g.map=map;
      if(mode===3){
        assert.equal(Object.keys(g.cpu).length,0);
        // 保留舊桌的補位完賽檢查。
        for(let i=n;i<4;i++)g.cpu["cpu"+i]={name:"補位"};
      }
      GAMES.race2.tick(T,g);assert.equal(g.ph,"play");
      const w=G.fromGame(g,rng(games+632));
      assert.equal(w.list.length,mode==="duel"?2:mode==="team"?n-n%2:mode===3?Math.max(n,4):n);
      assert.equal(w.team,typeof mode==="string" || (mode===1||mode===2) && n%2===0);
      if(mode===2 && w.team)assert(g.A.every(id=>!(+id.slice(1)%2)));
      let half,turn,prev=0;
      for(let frame=0;frame<2800&&!G.done(w);frame++){
        for(const b of w.list)G.bot(w,b.id,dt);
        G.step(w,dt);
        for(const b of w.list){
          assert(Number.isFinite(b.x+b.y+b.s+b.d+b.a+b.v));
          assert(b.d>=-G.EDGE && b.d<=G.width(b.bend));
          if(frame%150===0&&!b.time){
            if(frame) assert(b.s-b.before>260,"卡牆");
            b.before=b.s;
          }
        }
        if(frame%60===0)for(const q of G.snap({...w}).b)assert(q.slice(1).every(Number.isFinite));
        if(w.ev.some(v=>!["wall","bump"].includes(v[0]))){worstGap=Math.max(worstGap,w.t-prev);prev=w.t;}
        w.ev.length=0;
        if(!half&&w.order[0].s>=w.m.L/2)half=w.order.at(-1);
        if(!turn&&w.order[0].s>=w.m.L-w.m.half)turn=w.order[0];
      }
      assert(G.done(w)&&w.t>=30&&w.t<=49);const racing=w.list.filter(b=>!b.cpu);
      assert(racing.every(b=>b.time>0),"參賽者未完賽 "+[map,n,mode,games,w.t]);
      assert(w.list.every(b=>b.time>0 || b.cpu && !G.result(w).some(x=>x.id===b.id)),"未完賽補位不得上榜");
      // 補位不拖延真人結算。同種子另跑全員參賽，仍須全數完賽。
      if (w.list.some(b=>b.cpu)) {
        const all=G.fromGame(g,rng(games+632));
        for(const b of all.list) b.cpu=false;
        for(let f=0;f<2800&&!G.done(all);f++) {
          for(const b of all.list) G.bot(all,b.id,dt);
          G.step(all,dt);
        }
        assert(G.done(all)&&all.t>=30&&all.t<=49);
        assert(all.list.every(b=>b.time>0),"電腦未完賽");
      }
      const champ=w.order[0]; comeback+=+(champ===half); late+=+(champ!==turn); cuts+=+(champ.cuts>0);
      finish+=w.list.filter(b=>b.time>0).length; N++;sum+=w.t;first=Math.min(first,w.first);last=Math.max(last,w.t);
      if(slots[w.list.length])slots[w.list.length][champ.slot]++;
      const seed=g.seed, tab=G.result(w);assert.equal(tab.length,g.order.length);
      move(T,g.order[0]); GAMES.race2.over(T,g,tab);assert.equal(g.ph,"end");assert.equal(g.seed,seed);assert(!g.lose.some(id=>g.cpu[id]));
      if(g.A){
        assert.deepEqual(g.lose.slice().sort(),(g.winner==null?[]:g.winner?g.A:g.B).slice().sort());
        if(g.winner!=null){teams++;wins+=+(g.winner===0);}
        if(T.S.cup)assert.equal(T.S.cup.pt[g.winner]||0,g.winner==null?0:mode==="duel"?1:2);
      }else assert.deepEqual(g.lose,[tab.at(-1).id]);
    }
  }
  console.log(G.MAPS[map].name,N,"場，平均",(sum/N).toFixed(2),"秒，最快",first.toFixed(2),"最晚",last.toFixed(2));
}
for(const n in slots){
  const a=slots[n], total=a.reduce((s,x)=>s+x), spread=(Math.max(...a)-Math.min(...a))/total;
  console.log(n,"台各起跑位奪冠",a.join("/"),"差",(spread*100).toFixed(1),"%");
  assert(a.every(Boolean)&&spread<(n==="4" ? .18 : .14));
}
console.log(games,"場",finish,"台完賽，藍隊勝",wins+"/"+teams,"冠軍走過捷徑",cuts,"半圈墊底奪冠",comeback,"最後直線逆轉",late,"最長事件空檔",worstGap.toFixed(2));
assert(wins/teams>.39&&wins/teams<.61&&cuts<games&&cuts>0&&comeback&&late&&worstGap<5);
