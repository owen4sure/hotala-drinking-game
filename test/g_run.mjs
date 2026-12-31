// 醉步回家：真的畫面類別、真的裁判，中間夾有延遲的線路。
// node test/g_run.mjs [每組局數] 或 node test/g_run.mjs 200 report 只印數字不判斷。
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { runnerState, advanceRun, tapRun, crossing, runHint, runCourse, jumpHeight, runTie } from "../shared/games.js";

const ROUNDS=+process.argv[2] || 12, REPORT=process.argv[3]==="report";
let clock=1.8e12;
Date.now=()=>clock;
const noop=()=>{};
const gradient=()=>({addColorStop:noop});
function canvas(marks) {
  return new Proxy({globalAlpha:1,getTransform:()=>({a:1}),measureText:()=>({width:40}),createLinearGradient:gradient,
    createRadialGradient:gradient,translate(x,y){marks?.push([x,y]);}},{get:(o,k)=>o[k] ?? noop});
}
Object.assign(globalThis,{window:globalThis,innerWidth:844,innerHeight:390,devicePixelRatio:1,addEventListener:noop,removeEventListener:noop,
  Path2D:class{},document:{hidden:true,createElement:()=>({getContext:()=>canvas()})},
  matchMedia:()=>({matches:false}),localStorage:{getItem:()=>null,setItem:noop}});
const {run}=await import("../js/arcade.js");
const {FX,Feedback}=await import("../js/fx.js");

const seeded=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const flight=740/1120;

// 三種客人。shadow 跟著他自己畫面上的跑者，只用來決定何時伸手。
function hand(kind,rnd) {
  const normal=()=>Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(6.283*rnd());
  let aim=-1, when=0, next=.3;
  return (r,t)=>{
    if (kind==="idle") return false;
    if (kind==="mash") { if (t<next) return false; next=t+.12+rnd()*.25; return true; }
    if (r.i!==aim) {
      aim=r.i;
      const o=r.road[r.i];
      when=!o || o.t==="sign" || o.tail ? Infinity : crossing(r)-flight/2+(o.pair || 0)/960+normal()*.055;
    }
    if (t<when) return false;
    when=Infinity;
    return true;
  };
}
// away 是 [第幾位, 開始秒, 結束秒]，裁判知道他斷線，回來接著原來的進度跑。
// lag 是來回毫秒。cut 是 [第幾位, 開始秒, 結束秒]，那段時間送不出去，裁判也沒察覺。
export function play({n,kinds,lag=0,seed=1,team=0,cut,away,fps=60}) {
  const rnd=seeded(seed*977+n);
  Math.random=rnd;
  const T=new Table(freshState("room"));
  T.now=()=>clock;
  T.rnd=k=>Math.floor(rnd()*k);
  for (let i=0;i<n;i++) T.addPlayer("p"+i,"客"+i,[0,0]);
  assert(T.act("p0","lob","run"));
  if (team) T.act("p0","opt",team);
  assert(T.act("p0","start"));
  const g=T.S.g, wire=[];
  const later=f=>wire.push([clock+(lag ? lag/2+(rnd()-.5)*lag*.3 : 0),f]);
  let version=0;
  const phones=T.ids.map((id,i)=>{
    const on={}, posOn=[], q={id,on,view:T.viewFor(id).g,kind:kinds[i] ?? kinds[0],presses:0,ignored:0};
    q.hand=hand(q.kind,rnd);
    q.last=0; q.down=0;
    const c={S:T.S,me:id,local:false,P:()=>({on:true}),raw:()=>"客",get g(){return q.view;},get over(){return q.view.ph==="end";},
      get final(){return q.view.ph==="end" ? q.view : null;}};
    const fx=new FX(noop); fx.calm=true;
    const env={fx,c,me:id,see:false,get g(){return q.view;},seed:g.seed,W:844,H:390,pos:{},live:()=>q.view.ph==="play",who:()=>null,face:()=>null,
      on:(k,f)=>on[k]=f,feel:new Feedback(noop,true),el:{getBoundingClientRect:()=>({left:0,top:0})},
      sess:{now:()=>clock,on:()=>noop,send(m){
        const t=(clock-g.since)/1000;
        for (const off of [cut,away]) if (off?.[0]===i && t>=off[1] && t<off[2]) return false;
        const text=JSON.stringify(m);
        // 同一條線先送先到
        q.last=Math.max(q.last,clock+(lag ? lag/2+(rnd()-.5)*lag*.3 : 0));
        wire.push([q.last,()=>{ if (T.S.g===g && g.ph==="play") runHint(T,g,id,JSON.parse(text)); }]);
        return true;
      }}};
    q.env=env; q.game=run(env); q.shadow=runnerState(g.seed);
    return q;
  });
  const push=()=>{ for (const q of phones) {
    const v=T.viewFor(q.id).g, copy=structuredClone(v);
    q.down=Math.max(q.down,clock+(lag ? lag/2 : 0));
    wire.push([q.down,()=>q.view=copy]);
  } };
  const x=canvas();
  clock=g.due; T.pump(); push();
  const start=g.since;
  if (away) for (const [k,f] of [[1,()=>T.lost("p"+away[0])],[2,()=>T.addPlayer("p"+away[0],"客",[0,0])]])
    wire.push([start+away[k]*1000,()=>{ f(); push(); }]);
  for (let i=1; i<=fps*28 && phones.some(q=>q.view.ph!=="end"); i++) {
    const target=start+i*1000/fps;
    for (;;) {
      wire.sort((a,b)=>a[0]-b[0]);
      const due=g.ph==="play" ? T.dueAt() : Infinity, at=Math.min(due,wire[0]?.[0] ?? Infinity);
      if (at>target) break;
      clock=Math.max(clock,at);
      if (wire.length && wire[0][0]<=due) wire.shift()[1]();
      else { if (T.pump()) push(); }
    }
    clock=target;
    for (const q of phones) {
      if (q.view.ph==="play") {
        const gap=q.view.pausedMs || 0, t=(clock-start-gap)/1000;
        if (gap!==(q.gap || 0)) {
          q.gap=gap; q.shadow=runnerState(g.seed);
          for (const v of q.view.resumeJumps || []) tapRun(q.shadow,v);
        }
        if (t<25 && !(away?.[0]===phones.indexOf(q) && clock-start>=away[1]*1000 && clock-start<away[2]*1000+lag)) {
          advanceRun(q.shadow,t);
          if (q.hand(q.shadow,t)) {
            q.presses++;
            if (!tapRun(q.shadow,t)) q.ignored++;
            q.on.pointerdown?.({preventDefault:noop,type:"pointerdown",clientX:500,clientY:200});
          }
        }
      }
      q.game.step(x,1/fps,844,390);
      if (q.view.ph==="play") q.seen=q.game.position();
    }
  }
  assert.equal(g.ph,"end","沒有結束");
  for (const q of phones) q.game.end();
  const last=phones.map(q=>{
    advanceRun(q.shadow,Math.min(25,(clock-start-lag/2-(q.gap || 0))/1000));
    return {id:q.id,kind:q.kind,seen:[q.shadow.moved?q.shadow.n:0,q.shadow.falls,q.shadow.moved?runTie(q.shadow.falls,q.shadow.good,Math.round((q.shadow.d+q.shadow.fine)*20)/10-q.shadow.n*100):0],judge:[g.v[q.id],g.falls?.[q.id] ?? 0],
      noJump:!!g.noJump?.[q.id],presses:q.presses,ignored:q.ignored};
  });
  return {g,last,lose:g.lose,end:clock-start};
}

// 一、按下到畫面動
function response(fps) {
  const waits=[];
  for (let s=0;s<50;s++) {
    const marks=[], on={}, fx=new FX(noop); fx.calm=true;
    const zero=clock, view={ph:"play",ids:["me","you"],since:zero,v:{}};
    const c={S:{players:[]},me:"me",P:()=>({on:true}),raw:()=>"",g:view};
    const game=run({fx,c,me:"me",g:view,seed:3+s,pos:{},live:()=>true,who:()=>null,face:()=>null,on:(k,f)=>on[k]=f,
      feel:new Feedback(noop,true),el:{},sess:{now:()=>clock,send:noop,on:noop}});
    const foot=()=>{ marks.length=0; game.step(canvas(marks),1/fps,844,390); return marks.find(m=>Math.abs(m[0]-844*.23)<.01)?.[1]; };
    let y=0;
    for (let i=1;i<=30;i++) { clock=zero+i*1000/fps; y=foot(); }
    clock+=(s+.5)/50*1000/fps; const pressed=clock;
    on.pointerdown({preventDefault:noop});
    for (let i=31;i<60;i++) { clock=zero+i*1000/fps; if (Math.abs(foot()-y)>.5) break; }
    waits.push(clock-pressed); game.end();
    clock+=1000;
  }
  waits.sort((a,b)=>a-b);
  return {中位:+waits[25].toFixed(1),最久:+waits[49].toFixed(1)};
}
for (const fps of [30,60,120]) {
  const w=response(fps);
  console.log("按下到畫面動",fps,"格",w,"毫秒");
  if (!REPORT) assert(w.最久<=2000/fps,"按下後拖了超過兩格");
}

// 二、畫面和裁判對不對得上
const problems=[];
for (const lag of [0,200,400]) {
  let hits=0, misses=0, metres=0, seats=0, voided=0, wrong=0, longest=0;
  for (const n of [2,4,10]) for (let s=1;s<=ROUNDS;s++) {
    const r=play({n,kinds:Array.from({length:n},(_,i)=>i%3===2?"mash":"good"),lag,seed:s});
    longest=Math.max(longest,r.end);
    for (const p of r.last) {
      seats++;
      if (p.judge[1]>p.seen[1]) hits++;
      if (p.judge[1]<p.seen[1]) misses++;
      if (p.judge[0]!==p.seen[0]) metres++;
      if (p.noJump && p.seen[0]) voided++;
    }
    const cmp=(a,b)=>b.seen[0]-a.seen[0] || b.seen[2]-a.seen[2], low=[...r.last].sort(cmp).at(-1);
    const real=cmp([...r.last].sort(cmp)[0],low)===0 ? [] : r.last.filter(p=>!cmp(p,low)).map(p=>p.id);
    if ([...real].sort().join()!==[...r.lose].sort().join()) wrong++;
  }
  const row={延遲:lag,人次:seats,沒碰卻判中:hits,碰到沒判:misses,公尺不同:metres,整局作廢:voided,喝錯人局數:wrong,最晚結束:Math.round(longest)};
  console.log(JSON.stringify(row));
  if (hits+misses+metres+voided+wrong) problems.push(row);
}

// 三、換網路，那幾秒按的不能不見，更不能整局作廢
for (const [a,b] of [[6,7.2],[6,9],[6,14]]) {
  let hits=0, voided=0, wrong=0, lost=0;
  for (let s=1;s<=ROUNDS;s++) {
    const r=play({n:4,kinds:["good","good","good","good"],lag:200,seed:s,cut:[1,a,b]}), p=r.last[1];
    if (p.judge[1]>p.seen[1]) hits++;
    if (p.noJump) voided++;
    lost+=p.seen[0]-p.judge[0];
    const cmp=(x,y)=>y.seen[0]-x.seen[0] || y.seen[2]-x.seen[2], low=[...r.last].sort(cmp).at(-1);
    if (r.lose.includes(p.id) && cmp(p,low)) wrong++;
  }
  const row={斷線秒數:+(b-a).toFixed(1),局數:ROUNDS,沒碰卻判中:hits,整局作廢:voided,平均少算公尺:+(lost/ROUNDS).toFixed(1),被冤枉喝酒:wrong};
  console.log(JSON.stringify(row));
  if (hits+voided+wrong) problems.push(row);
}

// 裁判知道的斷線：回來接著跑，前後按的都要算
{
  let differ=0, voided=0, hits=0;
  for (let s=1;s<=ROUNDS;s++) {
    const p=play({n:4,kinds:["good"],lag:200,seed:s,away:[1,6,9]}).last[1];
    if (Math.abs(p.judge[0]-p.seen[0])>1) differ++;
    if (p.judge[1]>p.seen[1]) hits++;
    if (p.noJump) voided++;
  }
  const row={斷線回來局數:ROUNDS,沒碰卻判中:hits,差超過一公尺:differ,整局作廢:voided};
  console.log(JSON.stringify(row));
  if (hits+differ+voided) problems.push(row);
}

// 四、認真玩贏不贏得了亂按和不動，平手多不多
for (const n of [2,4,10]) for (const other of ["mash","idle","good"]) {
  let last=0, first=0, tie=0, beat=0, shared=0, ignored=0, presses=0;
  for (let s=1;s<=ROUNDS;s++) {
    const r=play({n,kinds:["good",...Array(n-1).fill(other)],lag:0,seed:5000+s}), me=r.last[0];
    if (r.lose.includes("p0")) last++;
    if (r.g.top[0][0]==="p0") first++;
    if (!r.lose.length) tie++;
    if (r.lose.length>1) shared++;
    beat+=r.last.slice(1).filter(p=>me.judge[0]>p.judge[0] || me.judge[0]===p.judge[0] && me.judge[1]<p.judge[1]).length/(n-1);
    for (const p of r.last) if (p.kind==="good") { ignored+=p.ignored; presses+=p.presses; }
  }
  const pct=v=>(100*v/ROUNDS).toFixed(1)+"%";
  console.log(n+" 人，認真對"+({mash:"亂按",idle:"不動",good:"認真"})[other],"贏過對手",pct(beat),"第一",pct(first),"喝",pct(last),"全桌平手",pct(tie),"多人同喝",pct(shared),"認真的人被吞按",(100*ignored/presses).toFixed(2)+"%");
  if (!REPORT) {
    if (other!=="good") assert(beat/ROUNDS>.85,"認真玩贏不了"+other);
    assert(tie/ROUNDS<.15,"平手太多");
  }
}

// 五、任何路線都不會卡住：不跳也一路前進，準跳就不摔
for (let seed=1;seed<=300;seed++) {
  const idle=runnerState(seed); let d=0, still=0, worst=0;
  for (let t=0;t<25;t+=1/60) { advanceRun(idle,t); still=idle.d>d+1e-9?0:still+1/60; worst=Math.max(worst,still); d=idle.d; }
  assert(worst<.3,"倒地太久 "+worst);
  assert(runCourse(seed).every(o=>o.t==="sign" || jumpHeight(flight/2)>o.inside));
}
console.log("300 條路線，最久停頓不到 0.3 秒");

if (!REPORT) { assert.deepEqual(problems,[]); console.log("PASS 醉步回家"); }
