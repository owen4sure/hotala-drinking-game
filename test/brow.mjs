import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";

let clock = 1e12;
Date.now = () => clock;
const act = (T, p, a, x) => T.act(p, a, x, T.S.g.r);
const view = (T, p = "tv") => T.viewFor(p).g;
function table(n, mode = "room") {
  const T = new Table(freshState(mode));
  for (let i = 0; i < n; i++) T.addPlayer("p"+i, "玩家"+i, [0,0]);
  return T;
}
function mk(n, mode) {
  const T = table(n, mode);
  assert(T.act("p0", "lob", "brow"));
  assert(T.act("p0", "start"));
  return T;
}
function time(T) {
  assert(T.S.g.due > clock, "缺少下一步倒數");
  clock = T.S.g.due;
  T.pump();
}
function next(T) {
  const g = T.S.g;
  assert.equal(g.ph, "end");
  clock = g.since + 1999;
  assert(!act(T,"p0","next"));
  clock++;
  for (const p of T.here) assert(T.act(p,"next",null,g.r));
  assert.equal(T.S.g.ph, "ready");
}

assert(!table(2-1).can("brow"));
assert(!table(5,"local").can("brow"));
assert(!table(2,"solo").can("brow"));
{
  const T = mk(2);
  for (let i=0; i<10 && T.S.g.ph!=="end"; i++) time(T);
  assert.equal(T.S.g.void, "idle");
  assert(!T.S.idleUntil);
  assert(!T.S.sip && T.S.players.every(p => !p.sips && !p.wins && !p.rounds));
  next(T);
}
{
  const T = mk(2);
  assert(!act(T,"p0","touch"));
  start(T);
  T.drop("p1",false,true);
  assert.deepEqual(T.S.g.lose,["p1"]);
  assert.equal(T.P("p0").wins,1);
}

function start(T) {
  const g=T.S.g;
  assert.equal(g.ph,"ready");
  act(T,g.by[0],"start");
  assert.equal(g.ph,"ready");
  act(T,g.t,"start");
  assert.equal(g.ph,"lift");
  assert.equal(g.due-clock,3000);
  clock+=2999;
  act(T,g.refs[0],"hit");
  assert(!view(T,g.t).word && !g.n);
  time(T);
  assert.equal(g.ph,"play");
  assert(g.word);
}
function solve(T,ref) {
  const g=T.S.g, points=g.pt[g.side], end=g.due, word=g.word;
  act(T,ref,"hit");
  assert.equal(g.pt[g.side],points+1);
  assert.equal(g.ph,"lift");
  assert.equal(g.options,null);
  assert.equal(g.last.word,word);
  for(const id of [...T.ids,"tv"]) assert(!view(T,id).word&&!view(T,id).options);
  act(T,g.t,"pick",0);act(T,ref,"hit");if(!T.local) act(T,ref,"foul");
  assert.equal(g.pt[g.side],points+1);
  time(T);
  assert.equal(g.due,end+1200);
  assert.notEqual(g.word,word);
}
for(const ms of [500,1000]){
  const T=mk(4),g=T.S.g;
  start(T);
  clock=g.due-ms;
  act(T,g.by[0],"hit");time(T);
  assert.equal(g.log[0].n,1);
  assert.equal(g.ph,"ready");
  assert.equal(g.word,null);
}
for (let n=2;n<=12;n++) {
  const T=mk(n),g=T.S.g,seen=new Set(),ms=[0,0];
  assert.equal(g.coop,n<4);
  assert.deepEqual([...g.A,...g.B].sort(),T.ids.sort());
  for (let i=0;i<n;i++) {
    const t=g.t, side=+g.B.includes(t), team=side?g.B:g.A;
    assert(!seen.has(t));
    seen.add(t);
    assert.deepEqual(g.by,team.filter(p=>p!==t));
    const refs=g.by;
    assert.deepEqual(g.refs,refs);
    start(T);
    const due=g.due, ref=refs[0];
    ms[side]+=due-clock;
    for(const id of [...T.ids,"tv"]) {
      assert.equal(view(T,id).word,id===t?g.word:undefined);
      assert(!T.viewFor(id).lq?.length);
    }
    clock+=249;
    act(T,ref,"hit");
    assert.equal(g.ph,"play");
    assert.equal(g.n,0);
    clock++;
    for(const id of T.ids.filter(p=>!refs.includes(p))) {
      act(T,id,"hit");
      act(T,id,"skip");
    }
    assert.equal(g.ph,"play");
    assert.equal(g.n,0);
    const old=g.r;
    solve(T,ref);
    assert.equal(g.n,1);
    clock+=900;
    assert(!T.act(ref,"hit",null,old));
    act(T,ref,"skip");
    assert.equal(g.ph,"lift");
    time(T);
    assert.equal(g.due,due+2400);
    const afterSkip=g.r, points=g.pt[side];
    for(let j=0;j<5;j++) act(T,ref,"skip");
    assert.equal(g.r,afterSkip);
    assert.equal(g.pt[side],points);
    assert.equal(g.n,1);
    if(n<4 && i===0) for(let j=0;j<6-n;j++){
      clock+=900;
      solve(T,ref);
    }
    clock=g.due;
    act(T,ref,"hit");
    assert.equal(g.log[i].n,n<4&&i===0?7-n:1);
  }
  assert.equal(g.ph,"end");
  assert.deepEqual(ms,[60000,n<4?0:60000]);
  assert.equal(g.log.length,n);
  assert.deepEqual(g.lose,n>=4&&n%2?g.B:[]);
  assert(T.ids.every(i=>T.P(i).sips===Number(g.lose.includes(i))));
  next(T);
}
for (const n of [2,3,5,6,10]) {
  const T=mk(n),g=T.S.g;
  for(let i=0;i<n;i++){
    start(T);
    if(!i) for(let j=0;j<(n<4?5:1);j++){
      clock+=900;
      solve(T,g.refs[0]);
    }
    time(T);
  }
  assert.equal(g.ph,"end");
  assert.deepEqual(g.lose,n<4?T.ids:g.B);
  assert(T.ids.every(i=>T.P(i).sips===+g.lose.includes(i)));
  if(n>=4) assert.equal(g.winner,0);
}
for(const n of [3,5]){
  const T=mk(n),g=T.S.g,miss=g.t;
  clock=g.due;
  act(T,miss,"start");
  assert(g.auto&&g.ph==="lift");
  time(T);assert.equal(g.ph,"play");assert.equal(g.due-clock,g.ms);
  time(T);
  for(let i=1;i<n;i++){
    start(T);
    time(T);
  }
  assert(g.log[0].auto&&!g.log[0].miss);
  assert.deepEqual(g.lose,n===3?T.ids:[]);
  assert(T.ids.every(i=>T.P(i).sips===+(n===3)));
}
for (const n of [2,3,5,7]) for (const actor of [true,false]) {
  const T=mk(n),g=T.S.g;
  start(T);
  const id=actor?g.by[0]:g.t;
  T.drop(id,false,true);
  if(n===2) assert.deepEqual(g.lose,[id]);
  else assert(g.ph===(actor?"play":"ready") && !T.S.sip);
  assert(!view(T).word);
}
{
  const T=mk(5),g=T.S.g;
  start(T);
  const {t}=g;
  T.addPlayer("late","晚到");
  assert(!view(T,"late").word);
  clock+=1000;
  assert(!act(T,"late","hit"));
  assert.equal(g.n,0);
  T.lost(t);
  T.addPlayer(t);
  assert.equal(g.ph,"ready");
  assert.notEqual(g.t,t);
  assert(!view(T,t).word);
  assert(!view(T).word && !T.S.sip);
  while(g.ph!=="end") time(T);
  next(T);
  assert(T.S.g.ids.includes(t) && T.S.g.ids.includes("late"));
}
for(const n of [3,4]){
  const T=mk(n,"local"),g=T.S.g;
  for(let i=0;i<n;i++){
    assert(!g.due && !view(T,g.t).word);
    start(T);
    assert(view(T,g.t).word);
    clock+=1000;
    solve(T,g.t);
    assert.equal(g.n,1);
    time(T);
  }
  assert.equal(g.ph,"end");
  assert.deepEqual(g.lose,n===3?T.ids:[]);
}
import { BROW } from "../shared/content.js";
for(let i=0;i<BROW.length;i++){
  const T=table(4);
  T.rnd=n=>n===BROW.length?i:0;
  T.begin("brow");
  const g=T.S.g;
  assert.equal(g.cat,i);
  assert(Array.isArray(g.by));
  T.addPlayer("late","晚到");
  assert.deepEqual(view(T,"late").by,g.L[0].by);
  start(T);
  const word=g.word;
  assert(BROW[i][1].includes(word));
  const points=g.pt[g.side];
  clock+=900;
  solve(T,g.refs[0]);
  assert.equal(g.pt[g.side],points+1);
  for(const p of [...T.ids,"late","tv"]){
    const v=view(T,p);
    assert.equal(v.pt[g.side],points+1);
    assert.deepEqual(v.last,{word,hit:true,wrong:false});
    if(p!==g.t) assert(!("word" in v));
  }
}

// 猜題人離席立即換人，剩餘時間留給同隊。
for(const who of ["ref","player"]) for(const leave of ["lost","drop"]) {
  const T=mk(6), g=T.S.g;
  start(T);
  const id=who==="ref"?g.refs[0]:g.t, due=g.due;
  if(leave==="lost") T.lost(id);
  else T.drop(id,true,true);
  clock+=1000;
  if(who==="ref") {
    assert(!act(T,id,"hit"));
    solve(T,g.refs[1]);
    assert.equal(g.n,1);
  }
  if(who==="ref") assert.equal(g.due,due+1200);
  else {
    assert.notEqual(g.t,id);
    assert.equal(g.ph,"ready");
    assert.equal(g.L.find((r,i)=>i>0&&r.side===0).ms,40000);
  }
  let steps=0;
  while(g.ph!=="end" && steps++<30) {
    if(g.ph==="ready" && T.active(g.t)) assert(act(T,g.t,"start"));
    else {
      const at=T.dueAt();
      assert(Number.isFinite(at) && at>=clock);
      clock=at;
      assert(T.pump());
    }
  }
  assert.equal(g.ph,"end",who+leave);
  assert.equal(g.log.length,6);
  console.log("貼額頭",who,leave,steps,"步結束");
}

{
  const T=mk(2), g=T.S.g;
  start(T);
  clock+=1000;
  act(T,g.by[0],"skip");time(T);
  assert.equal(g.n,0);
  clock+=1000;
  for(let i=0;i<10;i++) act(T,g.by[0],"hit");
  assert.equal(g.ph,"lift");
  assert.equal(g.n,1);
  assert.equal(g.pt[0],1);
}
{
  const T=mk(4),g=T.S.g;
  start(T);
  clock+=1000;
  for(const p of [g.t,...g.by,"tv"]) act(T,p,"foul");
  assert.equal(g.ph,"play");
  act(T,g.B[0],"foul");assert.equal(g.errors[0],1);assert.equal(g.n,0);
  time(T);
  clock+=1000;act(T,g.by[0],"hit");assert.equal(g.n,1);
  act(T,g.B[0],"foul");act(T,g.B[1],"foul");
  assert.equal(g.n,0);assert.equal(g.pt[0],0);assert.equal(g.errors[0],2);
  time(T);
  clock=g.due-1;act(T,g.by[0],"hit");
  assert.equal(g.n,1);time(T);assert.equal(g.log[0].n,1);
  assert.equal(g.ph,"ready");assert.equal(g.side,1);
}
{
  const T=mk(5), g=T.S.g;
  for(let i=0;i<5;i++){
    start(T);
    for(let j=0;j<[3,2,1,2,1][i];j++){clock+=1000;solve(T,g.by[0]);}
    time(T);
  }
  assert.deepEqual(g.pt,[5,4]);
  assert.equal(g.winner,0);
  assert.deepEqual(g.lose,g.B);
}
{
  const T=mk(4),g=T.S.g, id=g.t;
  start(T);
  T.drop(id,false,true);
  assert.equal(g.ph,"end");
  assert.deepEqual(g.lose,[id]);
  assert(!T.P(g.by[0]).sips);
}
{
  const T=mk(3),g=T.S.g;
  act(T,"p0","touch");
  for(let i=0;i<9&&g.ph!=="end";i++)time(T);
  assert.equal(g.void,"idle");
  assert(!T.S.idleUntil);
  assert(!T.S.sip);
}
{
  const T=mk(4),g=T.S.g;
  for(let i=0;i<4;i++){
    start(T);
    clock+=1000;
    solve(T,g.by[0]);
    if(!i){clock+=1000;act(T,g.by[0],"skip");time(T);}
    time(T);
  }
  assert.deepEqual(g.pt,[2,2]);
  assert.deepEqual(g.errors,[1,0]);
  assert.equal(g.winner,1);
  assert.deepEqual(g.lose,g.A);
}

// 逐一核對每支手機的結算、回顧標題、喝酒名單和記帳。
Object.assign(globalThis,{window:{},getComputedStyle:()=>({getPropertyValue:()=>""}),document:{addEventListener(){},documentElement:{},createElement:()=>({style:{},getContext:()=>null})},location:{search:"",hostname:"localhost"},addEventListener(){}});
const {RoundSummary,Drinkers,Res}=await import("../js/play.js");
const text=v=>Array.isArray(v)?v.map(text).join(""):v?.props?text(v.props.children):typeof v==="string"?v:"";
function verify(T,who,title){
  const S=T.S,g=S.g;
  assert.deepEqual(g.lose,who);
  assert.deepEqual(S.sip.who,who);
  for(const me of T.ids){
    const c={S,g:T.viewFor(me).g,me,ids:T.ids,P:i=>T.P(i),raw:i=>i,nm:i=>i,names:L=>L.join("、"),pic:()=>""};
    const bill=RoundSummary({c}),top=text(Drinkers({c}));
    assert(text(bill).includes(title),text(bill));
    assert(text(Res({c})).includes(title),text(Res({c})));
    for(const id of T.ids) assert.equal(top.includes(id),who.includes(id));
    const rows=bill.props.children.find(v=>v?.props?.due);
    assert.deepEqual([...rows.props.due],who);
  }
}
for(const side of [0,1]){
  const T=mk(4),g=T.S.g;
  time(T);assert(g.auto);time(T);
  while(g.ph!=="end"){
    if(g.ph==="ready") start(T);
    if(g.side===side){clock+=1000;solve(T,g.refs[0]);}
    time(T);
  }
  verify(T,side?g.A:g.B,side?"藍隊":"紅隊");
  assert.deepEqual(g.pt,side?[0,2]:[2,0]);
}
{
  const T=mk(4),g=T.S.g;
  start(T);
  T.judge({},"未開始或離席",{winner:null,word:null},{hitLosers:[g.t]});
  verify(T,[g.t],g.t);
  assert.equal(T.P(g.by[0]).sips,0);
}
