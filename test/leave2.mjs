import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
import * as Gun from "../shared/gun.js";
import * as Tug from "../shared/tug.js";
import { Live } from "../shared/live.js";

function table(k,n=6,team=false) {
  const T=new Table(freshState("room")), S=T.S, d=GAMES[k];
  let now=Date.now();
  T.now=()=>now;
  const ids=Array.from({length:n},(_,i)=>"p"+i);
  ids.forEach(id=>T.addPlayer(id,id));
  S.opt[k]=k==="gun"?team?0:2:k==="tug"?0:+team;
  T.begin(k);
  const g=S.g, act=(id,a,x)=>T.act(id,a,x,g.r);
  const tick=(ms)=>{now+=ms;T.pump();};
  if(d.live && g.ph==="ready") act(ids[0],"go");
  if(g.ph==="count") tick(g.due-now);
  let L;
  if(d.live){
    L=new Live(T,()=>{},()=>{});
    L.schedule=()=>{};
    L.sync();
  }
  return {T,S,g,ids,act,tick,L,w:L?.w};
}
function finishLive(L) {
  L.finish();
  if(L.kind==="floor") {
    const g=L.T.S.g;
    assert.equal(L.w.phase,"end");
    assert.equal(L.w.pause,2);
    L.finish();
    assert.equal(g.ph,"play");
    for(let i=0;i<21 && L.w;i++){ L.last=Date.now()-100; L.loop(); }
    assert.equal(g.ph,"end");
  }
}
let failures=0;
function check(fn) {
  try { return fn() || "通過"; }
  catch(e){ failures++; console.error(e.stack);return "失敗"; }
}
const sorted=l=>[...l].sort();
const lines=["|款式|回座|整隊離|單挑斷線|只碰一下|投完離席|逃罰|","|---|---|---|---|---|---|---|"];
for(const [k,d] of Object.entries(GAMES)){
  const n=Math.max(4,d.min), r=[k];
  r.push(check(()=>{
    const {T,g,L,w,tick}=table(k,n);
    const id="p1", b=(w?.b||w?.s||w?.p)?.[id];
    const field=({tank:"k",gun:"k",dodge:"k",splash:"k",brawl:"cap",seat:"sits",sumo:"ko",snake:"len",race2:"s",tug:"n"})[k];
    const base=b?.[field]||0;
    for(let j=0;j<2;j++){
      T.lost(id);
      if(L){
        tick(8001); L.presence(.01);assert(L.auto.has(id));
        if(field) b[field]+=3;
        L.rows(w);
      }
      T.addPlayer(id,id);
      assert(T.active(id) && g.ph!=="end",k);
      if(L){
        L.presence(.01);assert(!L.auto.has(id));
        if(field){
          b[field]+=2;
          const rows=L.rows(w);
          const score=k==="race2"?rows.find(r=>r.id===id).s:b[field];
          assert.equal(score,base+2*(j+1),k);
        }
      }
    }
    return L?field?"分兩段":"交還":"回座";
  }));
  const teams=table(k,6,true).T.groups();
  r.push(!teams.length?"無":check(()=>{
    const {T,g,tick,L}=table(k,6,true), A=T.groups()[0];
    T.moved(); A.forEach(i=>T.lost(i));tick(7999); assert.notEqual(g.ph,"end");
    tick(2); if(L?.w){L.last-=34;L.loop();}
    assert(!g.forfeit && g.void==="few" && !T.S.sip,k);assert.deepEqual(g.lose,[]);
    assert(T.S.players.every(p=>!p.wins && !p.sips));return "停賽";
  }));
  r.push(d.min>2||k==="deep"?"無":check(()=>{
    const {T,S,g,tick,L,w}=table(k,2);
    T.moved(); T.lost("p1");assert.equal(S.waitBack?.id,"p1",k);
    const time=w?.t;tick(7000);
    if(L){
      let frame;
      L.out=m=>frame=m;
      L.last-=50;L.loop();assert.equal(w.t,time);
      assert.equal(frame?.k,k);
    }
    T.addPlayer("p1","p1");assert(!S.waitBack && g.ph!=="end");
    T.lost("p1");tick(8001);assert.equal(g.ph,"end",k);
    return g.void?"作廢":"逾時";
  }));
  r.push(check(()=>{
    const {T,S,g,act,L}=table(k,n);
    act("p0","touch");
    if(k!=="deep") assert(S.idleUntil,k);
    if(L){ L.msg("p0",{k:"i",x:.02,y:0,rd:L.w.rd,r:g.r}); finishLive(L);assert(!g.lose.length && !T.P("p0").wins,k); }
    return "免";
  }));
  r.push(["likely","know","minor","never"].includes(k)?check(()=>{
    const {T,ids,g,act}=table(k);
    if(k==="know") act(g.t,"vote",0);
    const voters=ids.filter(i=>i!==g.t), p=voters[0];
    act(p,"vote",k==="likely"?voters[1]:k==="never"?[0,6]:1);
    if(k==="likely") for (const i of voters.slice(1,-1)) act(i,"vote",p);
    T.drop(p,false,true);
    for (const i of voters.slice(1)) act(i,"vote",k==="likely"?voters[1]:k==="never"?[0,0]:0);
    assert(g.lose?.includes(p),k);
    return "照判";
  }):["spy","stroke","sneak","king","chain","letter","sign"].includes(k)?check(()=>{
    const {T,g,act,ids}=table(k);
    let a="vote",x="p2",p="p0";
    if(k==="sign" || k==="letter"){
      ids.forEach((i,j)=>act(i,"text","店名"+j));
      if(k==="sign") x=g.orders[p].findIndex(j=>!g.cards[j].ids.includes(p));
      else {p=d.need(T,g)[0];x=g.box[g.i][2][0];}
    } else if(k==="chain"){
      Object.assign(g,{ph:"poll",books:[[["p1","甲"],["p2","乙"]]],order:[0]});a="funny";x=[0,1];
    } else if(k==="king") Object.assign(g,{ph:"do",pair:[x,"p3"],acting:false});
    else {
      Object.assign(g,{ph:"vote",peek:false,since:T.now()-501});
      p=ids.find(i=>i!==x && i!==g.fake && g.card0?.[i]!=="thief" && !g.spy?.includes(i));
    }
    act(p,a,x);assert.deepEqual(g.v[p],x);
    T.lost(p);assert.deepEqual(g.v[p],x);
    return "斷線留票";
  }):!["fib","quip"].includes(k)?"無":check(()=>{
    const {T,g,act,ids}=table(k);
    for(const [i,p] of ids.entries()) act(p,"text",k==="fib"?g.numeric?String(9110+i):"測試"+i:[g.D.findIndex(z=>z.p.includes(p)),"測試"+i]);
    assert.equal(g.ph,"vote");
    const p=GAMES[k].need(T,g)[0], v=k==="fib"?g.box.findIndex(z=>z[0]===g.a):0;
    act(p,"vote",v);T.drop(p,false,true);
    assert.equal(g.v[p],v);return "留票";
  }));
  r.push(k==="deep"?"無":check(()=>{
    const {T,S}=table(k,Math.max(d.min,3));
    T.moved();T.drink(["p1"],1,"已判");
    T.lost("p1");if(S.g.ph!=="end") T.closeRound();
    const g=S.g;
    T.addPlayer("p1","p1");
    assert.deepEqual(g.lose,["p1"],k);
    assert.equal(T.P("p1").sips,1);assert(!g.void);return "留帳";
  }));
  lines.push("|"+r.join("|")+"|");
}
console.log(lines.join("\n"));
check(()=>{
  const {T,g,L,w}=table("tank",4,true), [a,b]=g.A;
  T.moved();L.played.add(a);w.b[a].k=1;w.sc[w.b[a].tm]=1;
  L.finish();assert.equal(T.P(a).wins,1);assert.equal(T.P(b).wins,0);
});
check(()=>{
  const {T,g,tick}=table("gun",4,true);
  T.moved();T.roster.forEach(id=>T.lost(id));tick(8001);
  assert(g.void && !g.lose.length);
});
check(()=>{
  const {T,g,act,tick}=table("quip");
  const absent=g.D[0].p[0];
  act(g.D[0].p[1],"text",[0,"好吃"]);T.lost(absent);tick(26000);
  assert(g.D[0].lose?.includes(absent));
});
check(()=>{
  const {T,g,act}=table("sheep",3);
  for(const id of g.ids) act(id,"serve",1);
  const p=g.from;for(const id of g.ids)g.cards[id]=+(id===p);act(g.t,"flip");T.lost(p);
  assert(T.S.waitBack && !T.P(p).sips);T.addPlayer(p);
  for(const id of g.ids) if(!(id in g.v)) act(id,"eat");
  assert(g.log[0].lost===p && !T.P(p).sips && !g.lose.length);
  for(let i=0;i<2;i++){
    GAMES.sheep.tick(T,g);
    for(const id of g.ids) g.cards[id]=+(T.next(id)===p);
    for(const id of g.ids) act(id,"serve",0);
    for(const id of g.ids) act(id,"eat");
  }
  GAMES.sheep.tick(T,g);
  assert(g.lose.includes(p));assert.equal(T.P(p).sips,1);assert(!g.void);
});
check(()=>{
  const {T,g,L,w}=table("gun",4,true);
  T.moved();L.played.add(g.A[0]);L.played.add(g.B[0]);
  w.b[g.A[0]].k=1;w.sc[0]=1;
  const m=L.announce({});assert.deepEqual(m.verdict.best,[g.A[0]]);
});
check(()=>{
  const {T,g,w,L,tick}=table("gun",4,true);
  const a=g.A[0], b=g.B[0];
  T.lost(a);tick(8001);L.presence(.01);
  Object.assign(w.b[a],{x:500,y:150});
  Object.assign(w.b[b],{x:620,y:150,hp:1});
  w.sc[w.b[a].tm]=w.goal-1;
  assert(Gun.fire(w,a,0,1));
  for(let i=0;i<6;i++) Gun.step(w,1/30);
  assert(w.b[b].down>0);assert.equal(w.b[b].d,0);assert(!w.end);
});
check(()=>{
  const {T,g,w,L,tick}=table("tug",4,true);
  const a=g.A[0];
  T.lost(a);tick(8001);L.presence(.01);
  w.t=Tug.MASH+3;w.sum[0]=Tug.LIMIT*g.A.length-1;
  Tug.mash(w,a,5);assert.equal(w.win,null);
});
for(const n of [2,3]) check(()=>{
  const {T,g,w,L,tick,S}=table("gun",6,n===2);
  if(n===3) {
    S.opt.gun=1;T.clear();T.begin("gun");
    T.act("p0","go",null,S.g.r);tick(4000);L.sync();
  }
  const groups=T.groups(), [a,b]=groups[0], live=L.w;
  assert.equal(groups.length,n);
  S.cup={mode:"team",ph:"play",pt:Array(n).fill(0),log:[],mvp:{}};
  T.moved();for(const id of T.roster)L.played.add(id);
  T.lost(a);tick(8001);L.presence(.01);
  live.b[a].k+=4; live.sc[0]+=4;L.frame();
  T.addPlayer(a,a);L.presence(.01);
  live.b[a].k+=2; live.sc[0]+=2;
  const m=L.announce({});
  assert.equal(m.verdict.sc[0],2);assert.equal(m.verdict.winner,0);
  L.finish();assert.equal(T.P(a).wins,1);assert.equal(T.P(b).wins,1);
  assert.equal(S.cup.pt[0],2);assert.deepEqual(sorted(S.g.lose),n===3?[]:sorted(groups[1]));
});
check(()=>{
  const {T,g,act,tick}=table("fib",3);
  act("p0","text",g.numeric?"314":"海水");act("p1","text",g.numeric?"315":"鹽巴");tick(16000);
  assert(g.missing.includes("p2"));T.lost("p2");tick(8001);
  assert.deepEqual(g.lose,["p2"]);T.addPlayer("p2","p2");
  assert.equal(T.P("p2").sips,1);assert(!T.viewFor("p1").g.a);
});
check(()=>{
  const {T,g,act,ids,tick}=table("quip",4);
  const absent=g.D[0].p[0];
  ids.forEach((i,j)=>{if(i!==absent)act(i,"text",[g.D.findIndex(z=>z.p.includes(i)),"答案"+j]);});
  tick(26000);T.lost(absent);tick(8001);
  assert.deepEqual(g.lose,[absent]);assert.equal(T.P(absent).sips,1);
});
for(const k of ["tank","gun","brawl","splash","dodge","sumo","snake","race2","seat","tag","floor"]) check(()=>{
  const {T,g,L,w}=table(k,6);
  L.msg("p0",{k:"i",x:.12,y:0,a:1,u:1,rd:w.rd,r:g.r});
  if(k==="brawl") w.b.p0.cap++;
  if(k==="snake") w.s.p0.len++;
  if(k==="seat") w.b.p0.sits++;
  finishLive(L);assert(g.void && !g.lose.length && !T.P("p0").wins,k);
});
check(()=>{
  const {T,g,L,tick}=table("tank",4);
  L.msg("p0",{k:"i",x:1,y:0,r:g.r,rd:L.w.rd});
  for (const i of ["p1","p2","p3"]) T.lost(i);
  tick(8001);
  assert(g.void && !g.lose.length && T.S.players.every(p=>!p.sips && !p.wins));
});
check(()=>{
  const {T,g,S,tick}=table("soup",4);
  const host=g.t;
  T.lost(host);tick(7999);T.addPlayer(host,host);
  assert(!S.waitBack && S.g===g && g.ph==="ask");
});
for (const n of [4,6,10]) check(()=>{
  const {T,g,S,ids,act,tick}=table("soup",n);
  act(g.t,"ans",1);
  const guests=ids.filter(i=>i!==g.t);
  tick(g.due-T.now()-1000);
  T.lost(guests[0]);tick(1000);
  assert.deepEqual(sorted(g.lose),sorted(guests));
  assert.deepEqual(sorted(S.sip.who),sorted(guests));
  assert(guests.every(i=>T.P(i).sips===1));
});
for (const k of ["rush","stack"]) check(()=>{
  const {T,g,S,ids,act}=table(k,3);
  T.now=()=>g.stop;
  const trace=k==="rush"?[[0,2,0,0],[20,2,0,0]]:[];
  act(ids[0],"score",[12,g.seed,trace,g.stop-g.since]);
  assert.equal(g.v[ids[0]],0);
  assert(g.idle[ids[0]] && S.idleUntil);
});
if(failures) throw Error(failures+" 項失敗");

// 輪換座位與斷線時間，獨立檢查不同人數的重連與作廢。
if(process.argv.includes("--stress")){
  // 固定同一份分數，依序改變每個座位的連線狀態。
  for(const n of [2,3,4,6,10]) for(let z=0;z<300;z++){
    const me="p"+z%n;
    function trial(mode){
      const {T,g,S,ids,tick}=table("catch",n);
      T.moved();
      const pts=Object.fromEntries(ids.map((id,j)=>[id,1+(j+Math.floor(z/n))%n]));
      const team=n%2===0 && z%3!==0;
      if(team){
        g.A=ids.slice(0,n/2);g.B=ids.slice(n/2);
        S.cup={ph:"play",mode:n===2?"duel":"team",pair:ids,pt:[0,0],log:[],mvp:{}};
      }
      if(mode==="back"){T.lost(me);tick(1+z*23);T.addPlayer(me,me);tick(1001);}
      if(mode==="quit")T.drop(me,false,true);
      if(g.ph!=="end") T.judge(pts,"",{},{
        team:team?[g.A,g.B].map(l=>l.reduce((v,i)=>v+pts[i],0)):null,
        idle:mode==="idle"?[me]:[]
      });
      return [T.P(me).wins,T.P(me).sips,S.cup?.pt || [],sorted(g.lose)];
    }
    const base=trial("stay");
    assert.deepEqual(trial("back"),base);
    for(const mode of ["quit","idle"]){
      const [win,sip,pt,who]=trial(mode);
      assert.equal(win,0);assert.equal(sip,1);assert.deepEqual(who,[me]);
      if(mode==="idle" || n>2)assert(pt.every(v=>v===0));
      else if(pt.length)assert.equal(pt[z%2],0);
    }
  }
  console.log("1500 組同分數留場、回座、離席、掛機對照通過");
  console.log("|即時款|2人|3人|4人|6人|10人|");
  console.log("|---|---|---|---|---|---|");
  for(const [k,d] of Object.entries(GAMES)){
    if(!d.live) continue;
    const row=[k];
    for(const n of [2,3,4,6,10]){
      if(n<d.min || n>d.max){row.push("無");continue;}
      for(let j=0;j<300;j++){
        const {T,g,L,ids,tick}=table(k,n,n%2===0 && n>2 && j%2===0);
        const i=ids[j%n];
        T.lost(i);
        tick(1+(j*103)%7999);
        T.addPlayer(i,i);
        assert(!T.S.waitBack && T.active(i) && g.ph==="play",k);
        const team=T.groups().find(t=>t.includes(i));
        if(n>2 && (!team || team.length>1)){
          T.lost(i);tick(8001+j);L.presence(.03);assert(L.auto.has(i),k);
          T.addPlayer(i,i);L.presence(.03);assert(!L.auto.has(i),k);
        }
        T.roster.forEach(id=>T.lost(id));
        tick(8001);
        assert(g.void && !g.lose.length && T.S.players.every(p=>!p.sips && !p.wins),k);
        L.stop();
      }
      row.push("300");
    }
    console.log("|"+row.join("|")+"|");
  }
}
