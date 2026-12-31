import assert from "node:assert/strict";
import { Table, freshState, CUP } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
import { Live } from "../shared/live.js";

Object.assign(globalThis,{window:{},getComputedStyle:()=>({getPropertyValue:()=>""}),document:{addEventListener(){},documentElement:{},createElement:()=>({style:{},getContext:()=>null})},location:{search:"",hostname:"localhost"},addEventListener(){}});
const { castNight } = await import("../js/closing.js");
const started=performance.now(), totals=[];
const cases=["正常","末名離席","冠軍離席","末名斷九秒回座","冠軍斷線","全零","公布後離席","全同分","只動一下"];
const map=(ids,f)=>Object.fromEntries(ids.map((id,i)=>[id,f(id,i)]));
const sorted=a=>[...a].sort();
function run(k,d,n,team,scene) {
  const T=new Table(freshState("room")), S=T.S;
  let now=1800000000000;
  T.now=()=>now;
  const ids=Array.from({length:n},(_,i)=>"p"+i), first=ids[0], last=ids[n-1];
  for (const id of ids) T.addPlayer(id,"玩家"+id);
  S.opt[k]=team ? k==="gun"?0:k==="shout"?2:1 : k==="gun"?2:0;
  T.begin(k);
  const g=S.g;
  if (g.ph==="ready" && d.live) T.act(first,"go",null,g.r);
  if (g.ph==="count") { now=g.due; T.pump(); }
  const A=ids.slice(0,n/2), B=ids.slice(n/2);
  if (team) {
    g.A=A;g.B=B;
    if(k==="brow"){ const group=scene.startsWith("冠軍")||scene==="整隊離席"?B:A; g.t=group[0];g.by=g.refs=group.slice(1);Object.assign(g.L[0],{t:g.t,by:g.by,refs:g.refs}); }
    if(g.tms) g.tms=map(ids,id=>+B.includes(id));
  } else assert(!g.A,k);
  T.moved();
  const zero=scene==="全零" || scene==="只動一下", equal=scene==="全同分";
  const idle=scene==="贏隊有人沒動"?[A[1]]:scene==="只動一下"?ids.slice(1):[];
  const missing=scene==="末名未交離席";
  const score=map(ids,(id,i)=>zero?0:equal?2:team?A.includes(id)?4:1:n-i);
  if(missing) score[last]=0;
  const sum=l=>l.reduce((v,id)=>v+score[id],0);
  const sc=[sum(A),sum(B)];
  let L;
  if (d.live) {
    L=new Live(T,()=>{},()=>{});
    L.sync();clearInterval(L.tm);
    for (const id of ids) if(!idle.includes(id)) L.played.add(id);

    // 先留真人戰績，再模擬離線接手。
    const w=L.w, bodies=w.b || w.s || w.p;
    for(const id of ids) {
      const b=bodies[id], v=score[id], misses=zero?0:n+5-v;
      Object.assign(b,{cap:v,k:v,d:0,ko:v,self:0,falls:misses,misses,rd:v,len:k==="snake" && zero?8:v,s:v,steered:!zero,played:!idle.includes(id)});
      if(k==="seat") b.sits=v;
      if(k==="tug") b.n=v;
      if(!team && w.sc) w.sc[b.tm]=v;
    }
    if(team && w.sc) w.sc=sc;
    if(k==="tug"){w.sum=sc;w.pos=sc[1]-sc[0];}
  }
  try {
    const quit=missing || scene==="末名離席"?[last]:scene==="冠軍離席"?[first]:scene==="整隊離席"?A:[];
    const off=scene==="末名斷九秒回座"?last:scene==="冠軍斷線"?first:null;
    if (off) {
      T.lost(off);
      const bodies=L && (L.w.b || L.w.s || L.w.p), body=bodies?.[off];
      if (L?.w.b && "nt" in body) {body.n=19;body.nt=2;body.mx=1;}
      if(n===2){
        assert.equal(S.waitBack.id,off);
        now+=7999; T.pump(); assert.notEqual(g.ph,"end");
        now+=1001; T.pump(); assert.equal(g.ph,"end");
        assert(!g.forfeit && g.void==="few" && !S.sip);assert.deepEqual(g.lose,[]);
        if(off===last) T.addPlayer(off,"玩家"+off);
      } else {
        now+=8000;
        if (L) {
          L.presence(.03);
          assert(body && bodies[off]===body && !L.auto.has(off));
          assert.equal(body.mx,0); assert(!body.away && !body.aw);
        }
        now+=1000;
        if (L) { L.presence(.03);assert(L.auto.has(off) && bodies[off]===body); }
        if (off===last) {
          T.addPlayer(off,"玩家"+off);
          if (L) { L.presence(.03);assert(!L.auto.has(off) && bodies[off]===body); if(k==="race2") assert(!body.bot && !body.waiting); }
        }
      }
    }
    if(d.score) {
      g.v={...score}; if(missing) delete g.v[last]; if(quit.length) delete g.v[ids.find(i=>!quit.includes(i))]; g.idle=map(idle,()=>1);
      g.due=0;
    }
    if(k==="slide") {
      g.bank=map(ids,id=>[score[id],0]);g.played=map(ids,id=>!idle.includes(id));
    }
    if(k==="react") { g.pt=score;g.acted=map(ids.filter(id=>!idle.includes(id)),()=>1); }
    // 固定畫家，另由 draw 測畫家離席作廢。
    if(k==="draw") { g.t=g.rooms[0].t=ids[1];g.groups[0]=[ids[1],...ids.filter(i=>i!==ids[1])]; }
    for (const id of quit) T.drop(id,true,true);
    if (L && g.ph!=="end" && quit.length) {
      L.presence(.03);
      for(const id of quit) assert(L.auto.has(id));
    }
    const forced=scene==="整隊離席" || n===2 && (quit.length || off);
    if (forced && !L) assert.equal(g.ph,"end");
    const absent=idle.length && !team && (L || d.score || ["react","slide","gate","bowl"].includes(k));
    const hit=zero?[]:equal?ids:n===2?[last]:[first,last];
    const playing=ids.filter(i=>k==="draw"?!quit.includes(i):T.active(i)), low=playing[playing.length-1];
    const shortDraw=k==="draw" && playing.length<3 || k==="chain" && playing.length<4;
    const tooFew=d.ballot && !team && (playing.length<d.min || off && n===d.min);
    if(tooFew && g.ph!=="end") {assert(S.waitBack);now+=8001;T.pump();}
    if(tooFew) assert(g.early && g.void==="few" && !S.sip,k);
    const individual=L || d.score || ["react","slide","gate","far","bowl","timer","fib","draw"].includes(k);
    const personal=k==="brow" && quit.length || individual && (quit.length || idle.length && !zero);
    const stopped=k==="brow" && n===4 && !!off;
    if(stopped && S.waitBack) T.pump();
    if(stopped) assert(g.void==="few" && !S.sip);
    const expected=stopped || tooFew || shortDraw || n===2 && off?[]:personal?quit.length?quit:idle:["draw","chain"].includes(k)?zero||equal?[]:[low]:
      forced?off?[off]:quit:k==="mine"?hit:zero && (L || d.score || ["react","slide"].includes(k))?[]:absent?idle:zero || equal?[]:team?B:[last];
    if(shortDraw && quit.length) assert(g.early && g.void && !g.rows);
    if (g.ph!=="end") {
      if (L) {
        const m=L.announce({});
        assert.deepEqual(sorted(m.lose),sorted(expected));
        if (team && (zero || equal)) assert(m.teamTie);
        if (scene==="公布後離席") {
          T.drop(last,true,true);
          T.lost(first);
          L.msg(first,{k:"i",x:1,r:g.r});
          assert.deepEqual(L.announce({}).lose,m.lose);
        }
        if(k==="floor" && L.w.phase==="end") {
          assert.equal(L.w.pause,2);
          for(let i=0;i<20;i++){ L.last=Date.now()-100; L.loop(); }
        } else L.finish();
      } else if(d.score) {
        for(const id of ids) if(!quit.includes(id)) g.v[id]=score[id];
        for(const id of quit) assert.equal(g.v[id],score[id]);
        d.open(T,g);
      }
      else if(k==="nine") { if(!zero && !equal) d.pay(T,g,last,1,"猜錯"); d.finish(T,g,{departed:T.departed()}); }
      else if(d.finishScore) d.finishScore(T,g);
      else if(k==="brow") {Object.assign(g,{ph:"play",pt:sc,k:g.L.length-1,n:0});d.tick(T,g);}
      else if(k==="far"){g.v=map(ids,id=>g.a+n-score[id]);d.open(T,g);}
      else if(k==="react") d.fin(T,g);
      else if(k==="gate") { Object.assign(g,{rd:3,ph:"flip",pt:score,played:map(ids,id=>!idle.includes(id))});d.tick(T,g); }
      else if(k==="bowl") {
        g.c=map(ids,id=>[6,6,1,zero?2:equal?3:id===last?2:4]);g.idle=idle;d.open(T,g);
      } else if(k==="timer") {
        g.ph="play";g.v=map(ids,id=>g.goal+(zero?1:n-score[id]));d.open(T,g);
      } else if(k==="mine") {
        Object.assign(g,{ph:"reveal",rd:g.rounds,sc:map(ids,id=>zero?0:equal?1:id===last?2:n>2 && id===first?1:0)});
        d.tick(T,g);
        assert(!g.void);
      }
      else if(k==="draw") {Object.assign(g,{ph:"recap",i:g.groups[0].length-1,sc:score,played:map(ids,id=>!idle.includes(id))});d.tick(T,g);}
      else if(k==="chain") {
        const [owner,hero]=playing;
        const books=playing.map((id,i)=>[[id,"題"],[playing[(i+1)%playing.length],[[0,9,1,2]]]]);
        Object.assign(g,{ph:"show",b:books.length-1,order:books.map((_,i)=>i),index:books.length-1,books,v:{}});
        d.tick(T,g);
        assert.equal(g.ph,"poll");
        if(!zero) for(const [i,id] of playing.entries()){
          const book=equal?(i+1)%playing.length:id===owner?1:id===hero?2:0;
          assert(T.act(id,"funny",[book,1],g.r));
        }
        if(shortDraw) {assert.equal(g.void,"few");assert(!g.hero);}
        else if(zero) {d.tick(T,g);assert(g.short);}
        else {
          assert.equal(g.ph,"pick");
          if(equal) {assert.equal(g.ties,playing.length);d.tick(T,g);}
          else {assert.equal(g.by,owner);assert.equal(g.hero,hero);assert(T.act(owner,"pick",low,g.r));}
        }
      } else if(k==="sign") {
        const voters=playing.filter(id=>id!==last || equal || zero);
        const votes=map(voters,(_,i)=>(i+1)%voters.length);
        if(voters.length<3 && !zero){
          const source=playing.find(id=>id!==voters[0]);
          for(const p of voters) delete votes[p];
          votes[source]=0;
        }
        const cards=ids.filter(id=>id!==last || !quit.includes(last)).map(id=>({ids:[id],t:id}));
        const order=[...voters,...cards.map(c=>c.t).filter(id=>!voters.includes(id))].map(id=>cards.findIndex(c=>c.t===id));
        Object.assign(g,{ph:"vote",cards,orders:map([...ids,"tv"],()=>order),v:zero?{}:votes});
        d.open(T,g);
        if(!zero){
          assert.equal(g.ph,"name");
          assert.deepEqual(sorted(g.top),sorted(voters.length<3?[voters[0]]:voters));
          if(!equal && !quit.includes(last)) {
            for(const id of g.top) assert(T.act(id,"name",last,g.r));
            assert.deepEqual(g.named,map(g.top,()=>last));
          }
          else d.tick(T,g);
        }
      } else if(k==="quip") {
        Object.assign(g,{ph:"vote",D:[{p:[first,last],a:["甲",zero||equal?"甲":"乙"],v:{}}],i:0,
          v:zero||equal?{}:map(ids.slice(1,-1),()=>0)});
        d.open(T,g);
      } else if(k==="letter") {
        const author=playing[0];
        Object.assign(g,{ph:"read",i:0,box:[[author,"甲",[author]]],missing:quit.includes(last)?[last]:[],v:{}});
        d.open(T,g);
        assert.equal(g.ph,"name");
        if(!zero && !equal && !quit.includes(last)) assert(T.act(author,"name",last,g.r));
        else d.tick(T,g);
        if(g.ph==="show"){assert(g.due-g.since>=2000);d.tick(T,g);}
        assert.equal(g.log.length,1);
      } else if(k==="fib") {
        Object.assign(g,{ph:"vote",box:[[g.a,[]],["備選",[]],...ids.map(id=>[id,[id]])],v:map(ids,id=>zero || !equal && id===last?1:0)});
        d.open(T,g);
      } else assert.fail("新計分玩法需補成績輸入 "+k);
    }
    if (!L && scene==="公布後離席") T.drop(last,true,true);
    assert.equal(g.ph,"end");
    if(stopped) assert(!g.winner);
    assert.deepEqual(sorted(g.lose),sorted(expected));
    if(k==="draw" && !shortDraw) assert.deepEqual(sorted(g.rows.map(row=>row[0])),sorted(playing));
    if(team && (zero || equal)) assert.equal(g.teamTie,true);
    assert.deepEqual(sorted(S.sip?.who || []),sorted(expected));
    if(expected.length) assert.equal(S.sip.n,1);
    const screen=T.viewFor("tv");
    assert.deepEqual(sorted(screen.g.lose),sorted(expected));
    for (const id of quit) assert(screen.g.departed.includes(id));
    if (off===first) assert(screen.g.departed.includes(first));
    if (L && (off || quit.length)) for (const id of off?[off]:quit) assert.equal(T.P(id).wins,0);
    if (off===last) assert.equal(!!screen.g.departed?.includes(last),n===2 || !!tooFew || stopped);
    assert.equal(S.players.reduce((s,p)=>s+p.sips,0),expected.length);
    if(team) {
      const winner=stopped?null:forced ? 1 : personal || zero || equal ? null : 0;
      assert.equal(g.winner,winner);
      S.cup={mode:"team",log:[],pt:[0,0]};
      T.score();
      assert.deepEqual(S.cup.pt,winner===null?[0,0]:winner===1?[0,2]:[2,0]);
      delete S.cup;
    }
    T.finish();
    const receipt=castNight({...S.rcp,players:S.players});
    assert.equal(receipt.rank.length,n);
    for(const id of ids) {
      const p=T.P(id);
      assert.equal(screen.players.find(q=>q.id===id).name,"玩家"+id);
      assert.equal(p.sips,+expected.includes(id));
      assert.equal(p.hits,p.sips);
      assert.equal(receipt.rank.find(q=>q.id===id).amount,p.sips);
    }
  } finally { L?.stop(); }
}
for (const [k,d] of Object.entries(GAMES)) {
  if (!d.live && !d.score && !d.judged) continue;
  const counts=[];
  for(const team of [false,true]){
    let count=0;
    if (team ? d.tm || CUP.team.includes(k) : k!=="tug" && k!=="brow") for(const n of team?[4,6,10]:[2,3,4,6,10]){
      if(n<d.min || n>d.max) continue;
      const scenes=team?[...cases,"整隊離席","贏隊有人沒動"]:[...cases];
      if(d.score) scenes.push("末名未交離席");
      for(const scene of scenes) {
        try { run(k,d,n,team,scene); count++; }
        catch(e){console.error(k,n,team,scene);throw e;}
      }
    }
    counts.push(count);
  }
  totals.push([k,...counts]);
}
console.log("|玩法|個人|分隊|\n|:---|---:|---:|");
for(const row of totals) console.log("|"+row.join("|")+"|");
console.log(totals.length,"款",totals.reduce((n,[,a,b])=>n+a+b,0),"例",Math.round(performance.now()-started),"ms");

// 拿炮斷線仍沿用同一根引信，舊的被炸次數也算。
{
  const tag=await import("../shared/tag.js");
  const T=new Table(freshState("room"));
  for (const id of ["a","b","c","d"]) T.addPlayer(id,id);
  T.begin("tag");
  const g=T.S.g;
  if (g.ph==="ready") T.act("a","go",null,g.r);
  GAMES.tag.tick(T,g);
  const L=new Live(T,()=>{},()=>{});
  L.sync();clearInterval(L.tm);
  const w=L.w, b=w.b.a;
  L.msg("d",{k:"i",x:1,r:g.r});
  b.misses=2; b.hold=1;
  w.bombs=[{id:"a",T:5,left:.15}];
  T.lost("a");L.presence(.1);
  assert.equal(b.hold,1);
  tag.step(w,.1);
  assert(Math.abs(w.bombs[0].left-.05)<1e-6);
  T.drop("a",false,true);L.presence(.05);tag.step(w,.05);
  assert.equal(b.misses,3);
  assert.equal(L.rows(w).find(r=>r.id==="a").misses,3);
  T.drop("b",false,true);T.drop("c",false,true);
  assert.equal(g.ph,"end");assert.deepEqual(sorted(g.lose),["a","b","c"]);
  assert.equal(T.P("d").wins,1);L.stop();
}

// 代打刷高分也不能扭轉隊分，或拿個人冠軍。
for (const team of [true,false]) {
  const T=new Table(freshState("room"));
  for (const id of ["a","b","c","d"]) T.addPlayer(id,id);
  T.begin("tank"); T.moved();
  const g=T.S.g;
  Object.assign(g,{ph:"play",order:T.ids,cpu:{},...(team?{A:["a","b"],B:["c","d"],tms:{a:0,b:0,c:1,d:1}}:{})});
  const L=new Live(T,()=>{},()=>{});
  L.sync();clearInterval(L.tm);
  for(const id of T.ids) L.played.add(id);
  T.drop("a",false,true);L.presence(.03);
  for(const [i,n] of [10,0,2,3].entries()) L.w.b[T.roster[i]].k=n;
  L.w.sc=team?[10,5]:[10,0,2,3];
  L.finish();
  assert.equal(T.P("a").wins,0);
  assert.equal(T.P("d").wins,1);
  if(team) {
    assert.equal(g.winner,null);
    assert.deepEqual(g.lose,["a"]);assert.equal(T.P("b").sips,0);
  }
}

// 指定踩雷名單也要走預告、鎖定與一次記帳。
{
  const T=new Table(freshState("room"));
  for(const id of ["a","b","c","d"]) T.addPlayer(id,id,[0,0],id==="d");
  T.begin("mine"); T.moved();
  const g=T.S.g;
  T.cover={game:g,ids:new Set(["b"])}; T.lost("b");
  const bot=T.judge({},"踩到地雷",{},{hitLosers:["d"],preview:true});
  assert(bot.botLast && !bot.lose.length);
  const {decision}=T.judge({},"踩到地雷",{},{hitLosers:["a","d"],preview:true});
  assert.deepEqual(decision.result.lose,["a"]);
  assert.deepEqual(decision.best,["c"]);
  assert.equal(T.P("a").sips,0);
  T.lockedRound=g.r;
  assert(!T.act("a","cap",1,g.r));
  T.applyDecision(decision);
  T.applyDecision(decision);
  assert.equal(T.lockedRound,undefined);
  assert.deepEqual(T.S.players.map(p=>p.sips),[1,0,0,0]);
  assert.deepEqual(T.S.players.map(p=>p.wins),[0,0,1,0]);
}
