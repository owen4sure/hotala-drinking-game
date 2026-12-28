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
  Object.assign(b,{s,d,a:b.road,v:G.SPEED,hs:[],pull:0});
}
for (const [then, now, hit] of [[35, 70, false], [40, 53, false], [40, 51, true], [48, 20, false]]) {
  const w = race(), b = w.b.p1;
  place(w, b, 0); w.t = 1;
  const y = b.y - now;
  b.hs = [[.8, b.x, y + then], [1, b.x, y + then]];
  w.shots.push({ ...G.egg(b.x - 15, y, 0), o:"p0", i:1, lag:.2 });
  G.step(w, dt);
  assert.equal(!!b.spin, hit, "滷蛋距離 " + now);
}
{
  // 加速離開時，這一格起點還碰得到，現位已經離開。
  const w = race(), b = w.b.p1;
  place(w, b, 0); b.boost = 1; b.v = 420;
  w.shots.push({ ...G.egg(b.x - 41, b.y, Math.PI), o:"p0", i:1, lag:0 });
  G.step(w, dt);
  assert(!b.spin);
}
function party(n, mode, seed) {
  const T = new Table(freshState("room")), r = rng(seed);
  T.rnd = n => Math.floor(r()*n);
  for(let i=0;i<n;i++) T.addPlayer("p"+i,"客人"+i,[0,0]);
  T.act("p0","lob","race2");
  if(typeof mode === "string"){
    T.act("p0","cup",["new"]); T.ids.forEach((id,i)=>T.act("p0","side",[id,i%2]));
    for(const a of [["ready"],["mode",mode],["game","race2"],["go"]]) T.act("p0","cup",a);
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
  const w=race(), L=live(w), b=w.b.p0; b.item=2;
  L.msg("p0",{k:"f",s:1,r:2}); assert.equal(b.item,2);
  for(const v of [1e308,NaN,Infinity,[],{},"2",null,-1e308]){
    L.msg("p0",{k:"i",x:v,y:v,n:v,r:3,score:9,time:3});
    L.msg("p0",{k:"f",s:v,l:v,r:3});
  }
  assert.equal(w.shots.length,1); assert.equal(b.time,0);
  for(let i=0;i<90;i++) G.step(w,dt);
  assert(!JSON.stringify(G.snap(w)).includes("null"));
}
{
  const T=party(3,2,90),g=T.S.g; T.addPlayer("p3","新客"); GAMES.race2.tick(T,g);
  assert.equal(g.order.length,4); assert(!Object.keys(g.cpu).length);
  const L=new Live(T,noop,noop); L.sync(); clearInterval(L.tm);
  const tick=()=>{ L.last=Date.now()-100; L.loop(); };
  T.lost("p1"); for(let i=0;i<39;i++)tick(); assert(!L.w.b.p1.out);
  tick(); assert(L.w.b.p1.out); T.addPlayer("p1","回座"); tick(); assert(!L.w.b.p1.out);
  T.drop("p1",true,true); tick(); assert(L.w.b.p1.out);
  for(const id of T.ids) T.lost(id);
  for(let j=0;j<70&&L.w;j++)tick();
  assert(g.void && !T.S.cnt.race2);
}
for(const reverse of [false,true]) {
  const w=race(3), [a,b,c]=w.list;
  place(w,a,2*w.m.L-7,-95); place(w,b,2*w.m.L-2,85);
  if(reverse)w.list.reverse();
  G.step(w,dt); assert(a.time>b.time && b.time===w.first);
  assert.equal(w.ev.find(v=>v[0]==="finish")[1],b.id); assert(Math.abs(w.left-(12+w.first-dt))<1e-7);
  place(w,c,2*w.m.L-200); w.left=.01; G.step(w,dt);
  const end=JSON.stringify(G.result(w)); G.step(w,1); assert.equal(JSON.stringify(G.result(w)),end);
}
for(const reverse of [true,false]) for(const left of [.012,.032]){
  const w=race(3),[a,b,c]=w.list; place(w,a,0);place(w,c,4,1);place(w,b,60,0);
  for(const p of reverse?[c,a]:[a,c]){ p.tm=0; p.item=2; G.input(w,p.id,{k:"f",s:1}); }
  w.left=left;G.step(w,dt);
  assert.equal(c.hits,+(left>.02));assert.equal(a.hits,0);assert.equal(b.spins,c.hits);
  G.step(w,.4);assert.equal(b.spins,c.hits);
}
{
  const w=race(),[a,b]=w.list; place(w,a,0);place(w,b,159);
  const n=new RaceSync("tv",0,noop); n.push({at:0,...G.snap(w)},0);n.step(0,dt);
  a.item=2;G.input(w,a.id,{k:"f",s:1});
  for(let i=1;i<=9;i++){G.step(w,dt);n.push({at:i*1000*dt,...G.snap(w)},300);}
  assert(b.spin);
  let landed=0;
  for(let i=0;i<16;i++){
    const ev=n.step(300+i*1000/60,1/60); if(ev.some(v=>v[0]==="hit")) { assert(i>0);landed++; }
    assert.equal(+!!n.players.p1.spin,landed);
  }
  assert.equal(landed,1);
  for(let i=10;i<=600;i++){G.step(w,dt);n.push({at:i*1000*dt,...G.snap(w)},i*1000*dt);}
  assert(!n.step(20000,.25).length && !n.shots.L.length && !n.players.p1.spin);
  assert(Math.abs(n.players.p1.x-b.x)<1);
  const phone=new RaceSync(a.id,0,()=>false); a.item=2;phone.push({at:20100,...G.snap(w)},20100);phone.use(20100);assert(!phone.shots.L.length);
  phone.rejoin=true;phone.push({at:20200,...G.snap(w)},20200); assert.equal(phone.P.n,a.n);
}
{
  const w=race(),[a,b]=w.list; place(w,a,0); place(w,b,-140);
  const n=new RaceSync("tv",0,noop);
  let slip=0;
  for(let frame=0;frame<40;frame++){
    if(frame===1||frame===15){a.item=3;G.input(w,a.id,{k:"f",s:frame});}
    G.step(w,dt);
    const t=frame*1000*dt;
    n.push({at:t,...G.snap(w)},t);
    for(const v of n.step(t,dt)) if(v[0]==="hit"){
      const p=n.players[v[1]]; assert(Math.hypot(p.x-v[5],p.y-v[6])<=31+G.radius(p)); slip++;
    }
  }
  assert.equal(slip,1); assert.equal(b.spins,1); assert(!b.spin && b.safe);
}
{
  const w=race(),[a,b]=w.list; place(w,a,0);place(w,b,100);
  b.item=4;G.input(w,b.id,{k:"f",s:1});a.item=2;G.input(w,a.id,{k:"f",s:1});
  for(let i=0;i<15;i++)G.step(w,dt);
  assert(!b.spin && b.safe);
  a.item=5;G.input(w,a.id,{k:"f",s:2});assert(G.radius(a)>G.R);
  G.input(w,a.id,{k:"i",x:.4,y:1,n:1});
  for(let i=0;i<18;i++)G.step(w,dt);
  assert(a.charge>.5);G.input(w,a.id,{k:"i",x:0,y:0,n:2});G.step(w,dt);assert(a.boost && !a.charge);
}
{
  const w=race(),[a,b]=w.list;
  place(w,a,0,-G.EDGE+G.R);place(w,b,-100);
  for(let i=0;i<90;i++){ a.mx=-1; G.step(w,dt); }
  assert(a.s>300 && a.d>=G.R-G.EDGE,"擦牆要繼續往前");
  const n=new RaceSync(b.id,0,noop); n.push({at:0,...G.snap(w)},0);
  const before=n.P.b.a;n.step(0,1/60,1,1);
  assert(n.P.b.a!==before && n.P.b.charge>0,"沒等封包就要轉向");
}
// 一前一後跑完整條路，每次補滷蛋讓兩邊有足夠交火樣本。網路保持封包順序，偶爾停 260 毫秒。
function duel(one,jit,spike){
  const r=rng(567+one), delay=()=>one-Math.log(1-r())*jit;
  let hits=0, far=0, jumps=0, frames=0, expected=0;
  for(let round=0;round<3;round++){
    const w=race(),L=live(w), Q=[];
    place(w,w.list[round%2],-600); place(w,w.list[1-round%2],-388);
    let t=0;
    const phones=w.list.map(b=>{
      const c={id:b.id,up:0,dn:0,stall:0,prev:null,next:0,seen:new Set(),contact:new WeakMap()};
      c.net=new RaceSync(b.id,0,m=>{c.up=Math.max(c.up,t+delay()); Q.push([c.up,()=>L.msg(b.id,m)]);}); return c;
    });
    for(let frame=0;frame<2880;frame++){
      t=frame*1000/60;
      for(let i=0;i<Q.length;) if(Q[i][0]<=t)Q.splice(i,1)[0][1]();else i++;
      if(frame%2===0 && frame<2760) {
        for(const b of w.list)b.item=2;
        G.step(w,dt);
        expected+=2*w.ev.filter(v=>v[0]==="hit").length;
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
        for(const v of ev) if(v[0]==="touch"){
          const target=n.players[v[1]];
          c.contact.set(v[2], Math.hypot(v[3]-target.x,v[4]-target.y) - G.radius(target));
        }else if(v[0]==="hit"){
          hits++; const s=n.shots.find(s=>s.i===v[2]), target=n.players[v[1]];
          if(!s || !(c.contact.get(s)<=s.rad) || !s.seen.includes(v[1]) || !target.spin)far++;
          assert(!c.seen.has(v[2]));c.seen.add(v[2]);
        }
        if(t>=c.next && frame<2700){n.use(t);c.next=t+550;}
      }
    }
  }
  console.log("單程",one,"抖動",jit,"頓住",spike,"未碰先轉",far+"/"+hits,"跳動",jumps+"/"+frames);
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
      g.map=map; GAMES.race2.tick(T,g);assert.equal(g.ph,"play");
      const w=G.fromGame(g,rng(games+632));
      assert.equal(w.list.length,mode==="duel"?2:Math.max(4,n));
      assert.equal(w.team,![0,3].includes(mode));
      if(mode===2)assert(g.A.every(id=>!(+id.slice(1)%2)));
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
        if(w.ev.some(v=>!["x","wall","bump"].includes(v[0]))){worstGap=Math.max(worstGap,w.t-prev);prev=w.t;}
        w.ev.length=0;
        if(!half&&w.order[0].s>=w.m.L)half=w.order.at(-1);
        if(!turn&&w.order[0].s>=2*w.m.L-w.m.half)turn=w.order[0];
      }
      assert(G.done(w)&&w.t>=50&&w.t<=75);assert(w.list.every(b=>b.time>0),"電腦未完賽");
      const champ=w.order[0]; comeback+=+(champ===half); late+=+(champ!==turn); cuts+=+(champ.cuts>0);
      finish+=w.list.length; N++;sum+=w.t;first=Math.min(first,w.first);last=Math.max(last,w.t);
      if(slots[w.list.length])slots[w.list.length][champ.slot]++;
      const tab=G.result(w);assert.equal(tab.length,g.order.length);
      GAMES.race2.over(T,g,tab);assert.equal(g.ph,"end");assert(!g.lose.some(id=>g.cpu[id]));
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
console.log(games,"場",finish,"台完賽，藍隊勝",wins+"/"+teams,"冠軍走過捷徑",cuts,"首圈墊底奪冠",comeback,"最後直線逆轉",late,"最長事件空檔",worstGap.toFixed(2));
assert(wins/teams>.39&&wins/teams<.61&&cuts<games&&cuts>0&&comeback&&late&&worstGap<5);
