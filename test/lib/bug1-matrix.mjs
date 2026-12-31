// nice node test/lib/bug1-matrix.mjs 200
import {Table,freshState,teamMode,teamMin} from "../../shared/engine.js";
import {GAMES} from "../../shared/games.js";
import {Live} from "../../shared/live.js";
import {firstPlay} from "./play.mjs";
import {talkStep} from "../endings.mjs";
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
let seed=Number(process.env.SEED)||161,now=1e12;
const rand=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
Math.random=()=>rand()/4294967296;
crypto.getRandomValues=a=>{for(let i=0;i<a.length;i++) a[i]=rand();return a;};
Date.now=()=>now;
const pick=a=>a[Math.floor(Math.random()*a.length)], ids=n=>Array.from({length:n},(_,i)=>"p"+i);
function table(n){
  const T=new Table(freshState("room"));
  for(const p of ids(n)) T.addPlayer(p,"玩家"+p,[0,0,1,3,2,0,0,0]);
  return T;
}
const shots={},hist={},events={},failures={},N=Number(process.argv[2]||1);
const active=!!process.env.ACTIVE;
const count=a=>events[a]=(events[a]||0)+1;
const junk=[null,NaN,"",[],{},-1,1e300,"p99","constructor",["x"],"文".repeat(17000)];
const actions="pick score vote text said ink bid catch pass shoot stand guess task slap __proto__ go serve team md open roll".split(" ");
function finite(x){
  if(typeof x==="number")assert(Number.isFinite(x));
  if(x&&typeof x==="object")for(const v of Object.values(x))finite(v);
}
function check(T,branch=false){
  const {game:k,g,sip,players}=T.S;
  if(!g)return;
  const key=[k,g.ph,g.early||0,g.runoff?1:0].join("/");
  if(process.env.SHOTS && !shots[key]) shots[key]=structuredClone(T.S);
  for(const p of players) {
    assert(Number.isInteger(p.sips)&&Number.isFinite(p.wins));
    finite(p.k);finite(p.b);
  }
  if(g.ph==="end")finite(g);
  for(const v of [sip?.who,g.lose]) if(v)assert.equal(new Set(v).size,v.length);
  if(sip&&sip.who.some(i=>!T.on(i))){
    assert(branch,"原桌有離席名單");
    count("rule2."+k);
  }
  for(const i of [...T.here,"tv"]){
    const S=T.viewFor(i),v=S.g;
    assert.equal(JSON.stringify(S.sip),JSON.stringify(sip));
    if(g.ph==="end")continue;
    if(k==="spy") assert(!v.w&&!v.spy&&(g.ids.includes(i)?v.word===GAMES.spy.word(g,i):!v.word));
    if(k==="chain") assert(!v.books&&!v.picks&&(!v.see||g.ids.includes(i)));
    if(k==="liar")assert(Object.keys(v.d).every(id=>id===i));
    if(k==="draw")assert(!v.rooms&&!v.opts&&!v.set&&(g.ph!=="draw"||!v.word||i===v.t));
    if(k==="far"||k==="fib")assert(v.a===undefined);
    if(k==="order")assert(!v.menus);
    if(k==="mine")assert(v.bad===undefined);
    if(k==="king")assert(!v.deck);
    if(k==="brow")assert((!v.word||i===g.t)&&(!v.options||i===g.t));
    if(k==="stroke")assert(v.me===0||!v.word);
    if(k==="sneak")assert(!v.taps&&!v.drops&&!v.card);
    if(k==="sheep")assert(!v.h&&!("card" in v));
    if(k==="soup")assert(!v.H);
    if(k==="gossip")assert(!v.Q&&!v.L);
    if(k==="sign")assert(!v.orders);
    if(k==="quip")assert(!v.D);
    if(k==="letter")assert(!v.counts);
    if(k==="react")assert(!v.seq);
    if(k==="shrimp")assert(!v.rk);
    if(k==="haunt")assert(v.tm===undefined);
  }
}
function disturb(T){
  const U=new Table(structuredClone(T.S)),p=pick(U.ids),host=U.S.host;
  const event=pick(["lost","drop","kick","host","join","switch","reopen","menu"]);
  count(event);
  if(event==="lost"){U.lost(p);check(U,true); U.addPlayer(p,"回來");}
  if(event==="drop")U.drop(p,false,true);
  if(event==="kick"||event==="host")U.act(host,event,p);
  if(event==="join")U.addPlayer("late","晚到");
  if(event==="switch")U.act(host,"lob","bowl");
  if(event==="menu")U.act(host,"menu");
  if(event==="reopen"){U.act(host,"bill"); U.act(host,"fresh");U.act(host,"lob","timer"); U.act(host,"start");}
  check(U,true);
}
// 持續送真人格式的方向、出手和節拍，另測有操作的結算。
function controls(L,k,r,ids,tick){
  const w=L.w;
  if(k==="tug"){
    const n=w.beats.findIndex(t=>Math.abs(w.t-t)<.06);
    if(n>=0)for(const id of ids)L.msg(id,{k:"h",n,s:pick([0,1,2]),r});
    return;
  }
  if(tick%8)return;
  for(const id of ids){
    const a=Math.random()*Math.PI*2,rd=w.rd;
    const m=k==="sumo"?{k:"d",a,p:Math.random()}:k==="snake"?{k:"i",a,u:true}:
      {k:"i",x:Math.cos(a),y:Math.sin(a),n:tick+1};
    L.msg(id,{...m,r,rd});
    if(["tank","gun","brawl","splash","dodge"].includes(k))L.msg(id,{k:"f",a,r,rd,s:tick+1});
  }
}
function scores(T,k,g,d){
  const plans=T.ids.map(id=>[id,d.bot(T,g,id)]).filter(([,a])=>a).sort((a,b)=>a[1][2]-b[1][2]);
  const r=g.r;
  for(const [id,[,score,ms,steps,trace]] of plans){
    now=Math.max(now,Math.min(g.since+ms,g.due-1));
    const x=k==="rush"?[score,g.seed,trace,ms]:k==="stack"?[score,g.seed,steps.map(a=>a[0]/1000),ms]:score;
    T.act(id,"score",x,r);
    T.act(id,"score",x,r);
    if(g.r!==r)return;
  }
  now=g.due;T.pump();
}
function step(T,k,noise){
  const g=T.S.g,d=GAMES[k],r=g.r,p=pick(T.ids);
  if(noise) {
    const a=pick(actions),x=pick(junk);
    T.act(p,a,x,r); T.act(p,a,x,r);
    assert(!T.act("absent",a,x,r));
    assert(!T.act(p,a,x,r-1));
    assert(!T.act(p,"next",null,r-1));
    count("noise");
    if(g.r!==r)return;
  }
  if(d.free) return T.act(T.S.host,"closeTalk",null,r);
  if(g.ph==="ready"&&!d.tableTalk&&T.act(T.S.host,"go",null,r)&&g.r!==r)return;
  if(active&&g.ph==="play"&&(k==="timer"||d.score&&k!=="run"))return scores(T,k,g,d);
  if(d.live&&g.ph==="play"){
    const L=new Live(T,()=>{},()=>{}); L.schedule=()=>{}; L.sync();
    try{
      L.msg(p,{k:"i",x:1,y:0,r:r-1});
      if(!noise||Math.random()<.2){
        const m=k==="sumo"?{k:"d",a:1,p:1}:k==="snake"?{k:"i",a:1,u:true}:{k:"i",x:1,y:0};
        L.msg(p,{...m,r,rd:L.w.rd});
      }
      const ids=T.ids;
      for(let i=0;i<1800&&L.w;i++){
        if(active)controls(L,k,r,ids,i);
        now+=100; L.loop();
      }
      assert(!L.w,"即時局超時");
    }finally{L.stop();}
    return;
  }
  if(k==="brow"&&g.ph==="play"&&!g.last){
    now+=300;
    T.act(g.refs[0],"hit",null,r);
    if(g.r!==r)return;
  }
  if(k==="stroke"&&g.ph==="vote"){
    for(const i of T.ids)T.act(i,"vote",T.next(i),r);
    if(g.r!==r)return;
  }
  if(k==="chain"&&g.ph!=="show"){
    for(const i of T.ids){
      const v=T.viewFor(i).g;
      if(g.ph==="poll"){
        const [b,pages]=v.ballot.find(([,pages])=>pages.some(x=>x[1]))||[];
        if(pages)T.act(i,"funny",[b,pages.findIndex(x=>x[1])],r);
      }else if(g.ph==="pick")T.act(i,"pick",T.ids.find(a=>a!==g.by&&a!==g.hero),r);
      else if(v.ph==="draw")T.act(i,"ink",[[0,9,20,20,300,300]],r);
      else T.act(i,"text","下班吃熱炒",r);
      if(g.r!==r)return;
    }
  } else {
    firstPlay(T,ms=>now+=ms);
    if(g.r!==r)return;
    if(d.tableTalk&&talkStep(T))return;
    for(const i of T.ids){
      const a=d.bot?.(T,g,i);
      if(a){
        T.act(i,a[0],a[1]??null,r);
        T.act(i,a[0],a[1]??null,r);
      }
      if(g.r!==r)return;
    }
  }
  const at=T.dueAt();
  if(Number.isFinite(at)){now=Math.max(now,at);T.pump();}
  else {now+=2100;T.act(T.S.host,({ready:"go",out:"more",show:"more",set:"light",talk:"tovote"})[g.ph],null,r);}
}
function play(T,k,noise){
  const start=now, dist=Math.floor(Math.random()*4);
  let last=now,r;
  for(let s=0;s<500;s++){
    const g=T.S.g;
    assert(g,"缺局面");
    if(r!==g.r){r=g.r;last=now;}
    check(T);
    if(g.ph==="end")return (now-start)/1000;
    if(noise&&(s===dist||s<dist&&g.ph==="play"))disturb(T);
    step(T,k,noise);
    assert(now-last<=180000,"三分鐘 "+g.ph);
  }
  throw Error("停住 "+T.S.g.ph);
}
if(process.env.NIGHT){
  let T=table(6), duplicate=0;
  const samples=[],seen=new Set(),games=new Set();
  for(let i=0;i<300;i++){
    const k=pick(Object.keys(GAMES));
    games.add(k);
    assert(T.act("p0","lob",k)&&T.act("p0","start"));
    const q=T.S.g.q;
    if(typeof q==="string"||Array.isArray(q)){
      const key=k+JSON.stringify(q);
      if(seen.has(key))duplicate++;
      seen.add(key);
    }
    T=new Table(JSON.parse(JSON.stringify(T.S)));
    play(T,k,false);
    samples.push(Buffer.byteLength(JSON.stringify(T.S)));
    now+=3000;
    T.act("p0","menu");
  }
  console.log("整晚",games.size,seen.size,duplicate,samples.filter((s,i)=>!i||i%50===49),Math.max(...samples));
}
for(const [k,d] of Object.entries(GAMES)){
  if(process.env.NIGHT)break;
  if(process.env.ONLY&&!process.env.ONLY.split(",").includes(k))continue;
  for(const n of [2,3,4,6,8,10,12])for(const team of [0,1]){
    const h=hist[[k,n,team]]={deny:0,other:0,end:0,sec:0,void:0};
    for(let i=0;i<N;i++){
      const T=table(n),host=T.S.host;
      try{
        assert(!T.act("p1","lob",k));
        if(!T.act(host,"lob",k)){assert(n<d.min||n>d.max);h.deny++;continue;}
        T.act(host,"opt",k==="gun"?team?n%2?1:0:2:team&&d.tm?.[0]===0?1:0);
        T.act(host,"start"); T.act(host,"start");
        const inTeam=k==="gun"?!!T.S.g.nt:!!teamMode(T.S,k)&&n>=teamMin(k);
        if(inTeam!==!!team)h.other++;
        h.sec+=play(T,k,true);h.end++;if(T.S.g.void)h.void++;
      }catch(e){
        const key=[k,e.message.slice(0,70),e.stack.split("\n")[1].trim()].join(" ");
        if(!failures[key]) console.log("FAIL",k,n,team,i,T.S.g?.ph,e.stack.split("\n").slice(0,4).join(" "));
        failures[key]=(failures[key]||0)+1;
      }
    }
  }
  console.log(k,Math.round(process.uptime()),events.noise);
}
if(process.env.SHOTS)writeFileSync(process.env.SHOTS,JSON.stringify(shots));
if(process.env.RESULT)writeFileSync(process.env.RESULT,JSON.stringify({hist,events,failures}));
console.log(events,failures);
if(Object.keys(failures).length)process.exitCode=1;
