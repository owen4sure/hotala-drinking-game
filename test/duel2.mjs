// nice node --expose-gc test/duel2.mjs
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
import { Live } from "../shared/live.js";
import * as N from "../shared/snake.js";
import * as R from "../shared/race2.js";
import { Walker, Ring } from "../js/sync.js";
import { duel } from "./net.mjs";

const games = ["brawl","gun","tank","sumo","splash","dodge","snake","race2"];
const dt = 1/30, noop = () => {};
let seed = 71, clock = 1800000000000;
Math.random = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296;
Date.now = () => clock;
function start(k, send = noop) {
  const T = new Table(freshState("room"));
  for (let i=0;i<4;i++) T.addPlayer("p"+i, "客"+i, [0,0]);
  T.S.host = "p0";
  T.act("p0","lob",k);
  T.act("p0","start");
  if (T.S.g.ph === "ready") T.act("p0","go",null,T.S.g.r);
  GAMES[k].tick(T,T.S.g);
  const L = new Live(T, send, noop);
  L.sync();
  assert.equal(L.kind,k);
  return L;
}
function fuzz(k) {
  const L = start(k), {w,T} = L, rd = w.rd || 1, r = T.S.g.r;
  const own = w.b || w.s, action = {k:k==="sumo"?"d":"i",x:1,y:0,a:0,p:1,n:1,rd,r};
  const snapshot = () => JSON.stringify([own.p1,own.p2,own.p3,T.S.game,T.S.g.ph,T.S.host]);
  const before = snapshot(), mine = JSON.stringify(own.p0);
  try {
    const wrong = ["1",{},[],false,NaN,Infinity,null];
    for (let i=0;i<10000;i++) {
      L.msg("p0",{k:"unknown"+i,by:"p1",rd,r});
      L.msg("p0",{...action,a:wrong[i%wrong.length],x:wrong[i%wrong.length]});
      L.msg("p0",{...action,a:1e300,x:1e300,n:1e300});
      L.msg("watch",action);
      assert(!T.act("p1","lob","tank",r));
    }
    assert.equal(JSON.stringify(own.p0),mine);
    L.msg("p0",action);
    const once = JSON.stringify(w);
    for (let i=0;i<10000;i++) L.msg("p0",action);
    assert.equal(JSON.stringify(w),once);
    assert.equal(snapshot(),before);
  } finally { L.stop(); }
}
function series(k) {
  assert.equal(typeof global.gc,"function","記憶體測試需要 node --expose-gc");
  const timers = () => process.getActiveResourcesInfo().filter(x => x==="Timeout").length;
  const base = timers(), heap = [];
  for (let i=1;i<=30;i++) {
    const L = start(k);
    for (const p of L.T.S.players) p.bot = true;
    try {
      for (let j=0;j<6000 && L.w;j++) { clock += 34; L.loop(); }
      assert.equal(L.T.S.g.ph,"end",k);
      assert.equal(L.tm,null);
    } finally { L.stop(); }
    assert.equal(timers(),base);
    if (!(i%5)) { global.gc(); heap.push(Math.round(process.memoryUsage().heapUsed/1024)); }
  }
  assert(Math.max(...heap.slice(2))-heap[1]<2048,k);
  console.log(k,"亂按五類各一萬，30 局，殘留計時器",timers()-base,"每五局 KiB",heap);
}
function extra() {
  for (const k of ["snake","race2"]) {
    let frames=0;
    for (let i=0;i<200;i++) {
      seed=17971+i;
      const ids=["a","b","c","d"], race=k==="race2";
      const w = race ? R.newRace(ids.map((id,tm)=>({id,tm})),{map:i%3}) : N.newPit(ids);
      for (let j=0;;j++) {
        assert(j<4000);
        for (const id of ids) (race?R.bot:N.botSnake)(w,id,dt);
        frames++;
        if (race) R.step(w,dt);
        if (race?R.done(w):N.stepPit(w,dt)) break;
        w.ev.length=0;
      }
      assert.equal((race?R.result(w):N.resultPit(w)).length,4);
    }
    console.log(k,"200 場平均秒數",frames*dt/200);
  }
}
if(!process.env.NET_ONLY) {
  for(const k of games) { fuzz(k); series(k); }
  extra();
}

// 單程延遲，按序送達，抖動另加 0 到 36 ms。度量同步層的接觸和扣血事件。
globalThis.document = {hidden:true};
globalThis.matchMedia = () => ({matches:false});
globalThis.addEventListener = noop;
const {TankClient} = await import("../js/tankview.js");
const {SplashSync} = await import("../js/splashview.js");
const {DodgeSync} = await import("../js/dodgeview.js");
const U = await import("../shared/sumo.js"), S = await import("../shared/splash.js");
const K = await import("../shared/tank.js"), D = await import("../shared/dodge.js");
function report(k,one,ms,far) {
  ms.sort((a,b)=>a-b);
  console.log(k,one,"命中",ms.length,"未接觸",far,"等待 ms 中位及 P95",...[.5,.95].map(v=>Math.round(ms[Math.floor(ms.length*v)])));
  assert(ms.length && !far,k+" 未接觸 "+far);
}
function network(k,one) {
  const times = [];
  let far=0, expected=0, simultaneous=0;
  for(let game=0;game<4;game++) {
    seed=991+game;
    let due=0;
    const queue=[], touched=new WeakMap(), upstream=[];
    const me=game%2 ? "p0" : "tv";
    const send=m=>upstream.push([clock+one+Math.random()*36,m]);
    const L=start(k,m=>{
      due=Math.max(due,clock+one+36*Math.random());
      queue.push([due,JSON.parse(JSON.stringify(m))]);
      for(const e of m.e) if(k==="sumo"?e[0]==="out":k==="splash"?e[0]==="out":e[0]==="hit" && (k!=="tank" || e[3])) expected++;
    });
    for(const p of L.T.S.players) p.bot=p.id!==me;
    const map=L.w.map, c=k==="tank"?new TankClient(me):k==="sumo"?new Ring(me):
      k==="dodge"?new DodgeSync(me,!!L.T.S.g.A,map,send):new SplashSync(me,map,send);
    let tail=0;
    try {
      for(let i=0;i<12500;i++) {
        clock+=1000/60;
        while(L.w && upstream.length && upstream[0][0]<=clock) L.msg(me,upstream.shift()[1]);
        if(L.w && !(i%2)) L.loop();
        const mx=Math.cos(i/40), my=Math.sin(i/40);
        while(queue.length && queue[0][0]<=clock) {
          const m=queue.shift()[1];
          c.push(m,clock);
          if(k==="sumo") for(const v of m.e) if(v[0]==="out") {
            const d=Math.hypot(v[3],v[4]);
            if(!(d>U.tableR(m.n,m.l))) far++;
            assert(c.w.b[v[1]].down>0);
            simultaneous++;
          }
        }
        if(k==="sumo") {
          c.step(1/60,clock);
          if(me!=="tv" && !(i%68)) { const m=c.dash(i/40,.6,clock); if(m) send(m); }
        }
        else if(k==="tank") {
          if(!(i%39)) { const m=c.shoot(null,clock); if(m) send(m); }
          for(const [kind,id,,,p,s] of c.frame(clock,1/60,mx,my,send)) if(kind==="land" && s) {
            if(Math.hypot(p[0]-s.x,p[1]-s.y)>K.R+K.RAD+.01) far++;
            times.push(clock-(s.contact?.time ?? clock));
          }
        } else if(c.latest) {
          if(c.P && !(i%57)) c.press(clock);
          if(k==="dodge" && c.aiming && i%57===15) c.release(null,clock);
          for(const [kind,s,h] of c.step(clock,1/60,mx,my)) {
            if(k==="splash" && kind==="out") {
              // 水柱噴到，或站的格子已經淹水，才算出局。
              const p=c.players[s], cell=S.cell(p.x,p.y);
              if(!c.jets.some(q=>q.cells.includes(cell)) && S.edge(cell)>=c.latest.flood) far++;
              simultaneous++;
            }
            if(k==="dodge" && kind==="touch") touched.set(s,[h,clock]);
            if(k==="dodge" && kind==="land") {
              const p=c.players[h.id], last=touched.get(s || c.shots.find(z=>z.i===h.si));
              if(s ? Math.hypot(s.x-p.x,s.y-p.y)>D.R+s.rad : last?.[0]!==h.id) far++;
              times.push(clock-(last?.[1] ?? clock));
            }
          }
        }
        if(!L.w&&!queue.length&&++tail>60) break;
      }
      assert.equal(L.T.S.g.ph,"end");
    } finally { L.stop(); }
  }
  if(k==="sumo" || k==="splash") {
    assert(simultaneous>0 && simultaneous===expected && !far,k);
    console.log(k,one,k==="sumo"?"出界與倒地":"水柱與困住","同格",simultaneous,"未接觸",far);
  } else report(k,one,times,far+Math.abs(expected-times.length));
}
for (const one of [80,160,250]) {
  for (const k of ["brawl","gun"]) {
    const times=[];
    let far=0;
    for (const cfg of k==="gun"?[{gun:0},{gun:3},{gun:2}]:[{f:"shrimp"},{f:"bottle"}]) {
      seed=77;
      const r=duel({...cfg,one,jit:18,secs:60});
      if (k==="gun") assert(r.hits>0 && Number.isFinite(r.far),"槍戰缺少命中樣本 "+cfg.gun+" "+one);
      times.push(...r.times); far+=Math.round(r.far*r.hits);
    }
    report(k,one,times,far);
  }
  for (const k of ["tank","sumo","splash","dodge"]) network(k,one);
}

// 不送回任何確認，第一格就要有位移。沿出生點可通行的方向走。
for (const k of games.slice(0,6)) {
  const L=start(k), w=L.w, b=w.b.p0, now=5000, t=1/60;
  try {
    if(k==="sumo") {
      const c=new Ring("p0");
      c.push({...U.snap(w),at:now},now);
      // 座位隨機，往桌心衝才不會先掉下去。
      const p=[...c.at("p0")], a=Math.atan2(-p[1],-p[0]);
      const along=()=>{ const q=c.at("p0"); return (q[0]-p[0])*Math.cos(a)+(q[1]-p[1])*Math.sin(a); };
      assert(c.dash(a,.3,now)); c.step(t,now+1000*t);
      assert(along()>0);
      assert.equal(c.dash(a+Math.PI,.3,now+1000*t),null);
      for(let i=2;i<=31;i++)c.step(t,now+1000*t*i);
      assert(c.dash(a+Math.PI,.3,now+31000*t));
      c.step(t,now+32000*t);
      assert(c.w.b.p0.vx*Math.cos(a)+c.w.b.p0.vy*Math.sin(a)<0);
    } else if(k==="brawl" || k==="gun") {
      const c=new Walker(["p0",b.x,b.y]);
      c.step(0,0,now-4,t); c.step(1,0,now,t);
      assert(c.x>b.x);
    } else {
      const c=k==="tank"?new TankClient("p0"):k==="dodge"?new DodgeSync("p0",false,w.map,noop):new SplashSync("p0",w.map,noop);
      const game=k==="tank"?K:k==="dodge"?D:S;
      c.push({...game.snap(w),at:now},now);
      const walk=c.P || c.walk, x=walk.x, y=walk.y;
      if(k==="tank") c.frame(now,t,1,0,noop);
      else c.step(now,t,k==="splash" && b.x>S.W*S.S/2?-1:1,0);
      assert(Math.hypot(walk.x-x,walk.y-y)>0,k);
    }
  } finally { L.stop(); }
  console.log(k,"本機預測第一格有位移");
}
