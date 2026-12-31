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
  assert(T.act("p0", "lob", "soup"));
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
  assert.equal(T.S.g.ph, "ask");
}

assert(!table(3-1).can("soup"));
assert(!table(5,"local").can("soup"));
assert(!table(3,"solo").can("soup"));
{
  const T = mk(3);
  for (let i=0; i<10 && T.S.g.ph!=="end"; i++) time(T);
  assert.equal(T.S.g.void, "idle");
  assert(!T.S.sip && T.S.players.every(p => !p.sips && !p.wins && !p.rounds));
  next(T);
}
{
  const T = mk(3);
  act(T,T.S.g.t,"ans",0);
  T.drop("p1",false,true);
  assert.equal(T.S.g.void,"few");
  assert(!T.S.sip && T.S.players.every(p => !p.sips && !p.wins));
}

import { SOUP } from "../shared/content.js";
for (let n=3;n<=12;n++) {
  const T=mk(n), g=T.S.g, t=g.t, p=T.ids.find(i=>i!==t);
  const due=clock+90000;
  assert.equal(g.due,due);
  for (const id of [...T.ids,"tv"]) {
    const v=T.viewFor(id);
    assert.equal(v.g.f,g.f);
    assert.equal(v.g.bt,id===t?g.bt:undefined);
    assert(!v.lq?.length && !v.g.H);
    if (id!==t) assert(!JSON.stringify(v).includes(g.bt));
  }
  for (const a of ["ans","hint","know","solved"]) act(T,p,a,0);
  for (const x of [-1,3,"0",null]) act(T,t,"ans",x);
  assert.equal(g.ph,"ask");
  assert.equal(g.n,0);
  assert.deepEqual(g.tips,[]);
  for (let i=0;i<4;i++) {
    act(T,t,"hint");
    assert.deepEqual(view(T).tips,g.H.slice(0,i+1));
  }
  const first=g.asker;
  assert.equal(first,T.next(t,T.ids));
  for(const id of [t,"tv",null]) act(T,t,"asker",id);
  act(T,p,"asker",T.ids.find(i=>i!==first&&i!==t));
  assert.equal(g.asker,first);
  const chosen=T.ids.find(i=>i!==first&&i!==t);
  act(T,t,"asker",chosen);
  assert.equal(view(T).asker,chosen);
  for (const [i,answer] of ["是","不是","沒關係"].entries()) {
    const old=g.r,who=g.asker;
    act(T,t,"ans",i);
    assert.equal(view(T).last,answer);
    assert.equal(view(T).asked[i],who);
    assert.equal(g.asker,T.next(who,T.ids.filter(i=>i!==t)));
    assert(!T.act(t,"ans",i,old));
    assert.equal(g.n,i+1);
  }
  assert.equal(g.due,due);
  clock=due-5000;
  act(T,t,"solved");
  act(T,p,"back");
  assert.equal(g.ph,"who");
  assert.equal(g.due,due);
  clock=due-1;
  act(T,t,"back");
  assert.equal(g.ph,"ask");
  assert.equal(g.due,due);
  assert.equal(g.endAt,due);
  assert.equal(view(T,t).bt,g.bt);
  assert.equal(g.n,3);
  act(T,p,"know");
  assert.equal(g.due,due);
  act(T,t,"solved");
  assert.equal(g.ph,"who");
  assert(!view(T,t).bt && !view(T).bt);
  const x=T.ids.find(i=>i!==t&&i!==p);
  act(T,p,"winner",x);
  for(const id of [t,"tv",null]) act(T,t,"winner",id);
  assert.equal(g.ph,"who");
  act(T,t,"winner",p);
  assert.equal(g.solver,p);
  assert(!act(T,p,"name",x));
  assert.equal(g.ph,"end");
  assert.equal(g.ok,true);
  assert.deepEqual(g.lose,[t]);
  assert.equal(view(T).bt,g.bt);
  assert(T.ids.every(i=>!T.P(i).wins && T.P(i).sips===+(i===t)));
  next(T);
  assert.notEqual(T.S.g.t,t);
  assert.equal(T.S.g.n,0);
}
for (const action of ["touch","ans","hint"]) {
  const T=mk(5),g=T.S.g;
  act(T,g.t,action,0);
  clock=g.due;
  act(T,g.t,"solved");
  assert.equal(g.ph,"end");
  if(action!=="ans"){
    assert.equal(g.void,"idle");
    assert(!view(T).bt && !T.S.sip && T.S.players.every(p=>!p.sips&&!p.rounds));
  }else{
    assert.equal(g.ok,false);
    assert.deepEqual(g.lose,T.ids.filter(id=>id!==g.t));
    assert(T.ids.every(i=>T.P(i).sips===+(i!==g.t)));
  }
}
{
  const T=mk(5),g=T.S.g,{t,bt,due}=g;
  T.addPlayer("late","晚到");
  assert(!JSON.stringify(T.viewFor("late")).includes(bt));
  assert(!act(T,"late","solved"));
  const p=T.ids.find(id=>id!==t);
  T.lost(p);
  assert(!act(T,p,"solved"));
  T.addPlayer(p);
  assert(!view(T,p).bt);
  assert.equal(view(T,t).bt,bt);
  assert.equal(g.due,due);
  act(T,t,"solved");
  assert.equal(g.ph,"ask");
  act(T,t,"winner","late");
  act(T,t,"winner",p);
  assert.equal(g.ph,"ask");
  time(T);
  assert.equal(g.void,"idle");
  assert.deepEqual(g.lose,[]);
}
{
  const T=mk(5), g=T.S.g;
  act(T,g.t,"ans",0);
  T.drop(T.ids.find(i=>i!==g.t),false,true);
  assert.equal(g.ph,"ask");
  T.drop(g.t,false,true);
  assert.equal(g.void,"few");
  assert(!T.S.sip && !view(T).bt);
}
for(const n of [3,4]){
  const T=mk(n,"local"),g=T.S.g;
  const [p,x]=T.ids.filter(i=>i!==g.t);
  act(T,p,"start");
  assert.equal(g.ph,"ready");
  assert(!view(T,g.t).bt);
  act(T,g.t,"start");
  assert.equal(g.ph,"ask");
  assert.equal(view(T,g.t).bt,g.bt);
  assert.equal(g.due-clock,90000);
  act(T,g.t,"ans",0);
  act(T,g.t,"solved");
  assert.equal(g.ph,"who");
  assert.equal(g.due-clock,90000);
  clock+=6000;
  act(T,g.t,"back");
  assert.equal(g.ph,"ask");
  assert.equal(g.due-clock,84000);
  act(T,g.t,"solved");
  act(T,g.t,"winner",p);
  assert.equal(g.ph,"end");
  assert(!g.due);
  assert(!act(T,p,"name",x));
  assert.deepEqual(g.lose,[g.t]);
  assert.equal(T.P(g.t).sips,1);
  assert.equal(T.P(x).sips,0);
}
for(const mode of ["room","local"])for(const action of ["none","hint","asker","ans"]){
  const T=mk(4,mode),g=T.S.g;
  if(mode==="local") act(T,g.t,"start");
  if(action!=="none") act(T,g.t,action,action==="asker"?T.ids.find(i=>i!==g.t):0);
  if(action!=="none") act(T,g.t,"solved");
  time(T);
  assert.equal(g.ph,"end");
  if(action==="ans"){
    assert.equal(g.ok,false);
    assert.deepEqual(g.lose,T.ids.filter(i=>i!==g.t));
  }else{
    assert.equal(g.void,"idle");
    assert(!T.S.sip && T.S.players.every(p=>!p.sips&&!p.rounds));
  }
}
{ // 題庫：格式、長度、提示不能重複、湯面最後要問問題
  const len = s => [...s].length, T = new Set(), F = new Set(); for (const [n, f, b, ...h] of SOUP) { const m = "題目不對：" + n; assert(h.length === 3 && new Set(h).size === 3, m); assert(len(n) >= 2 && len(n) <= 6, m + " 標題"); assert(len(f) >= 24 && len(f) <= 62, m + " 湯面 " + len(f)); assert(len(b) >= 36 && len(b) <= 96, m + " 湯底 " + len(b)); assert(h.every(x => len(x) >= 6 && len(x) <= 24), m + " 提示"); assert(/？$/.test(f), m); assert(!T.has(n) && !F.has(f), m + " 重複"); T.add(n); F.add(f); }
  assert(SOUP.length >= 128);
}
console.log(`海龜湯沒問題，${SOUP.length} 碗`);
{
  const T=mk(4), g=T.S.g;
  const asked=[];
  for(const x of [2,1,0,0]) { asked.push(g.asker); act(T,g.t,"ans",x); }
  assert.equal(view(T).n,4);
  assert.deepEqual(view(T).answers,["不是","是","是"]);
  assert.deepEqual(view(T).asked,asked.slice(-3));
  const saved=structuredClone(T.S);
  delete saved.g.answers;
  saved.g.due=saved.g.endAt=clock+180000;
  const U=new Table(saved);
  assert.deepEqual(view(U).answers,["是"]);
  assert.equal(U.S.g.due,clock+90000);
  assert(!view(U).bt);
}

{
  const T=mk(4),g=T.S.g;
  clock=g.due-1;
  assert(act(T,g.t,"ans",1) && !T.S.idleUntil);
  clock++; T.pump();
  assert.equal(g.ph,"end");
  assert.deepEqual(g.lose,T.ids.filter(id=>id!==g.t));
}
