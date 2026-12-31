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
  assert(T.act("p0", "lob", "gossip"));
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
  assert.equal(T.S.g.ph, "pick");
}

assert(!table(4-1).can("gossip"));
assert(!table(4,"local").can("gossip"));
assert(!table(4,"solo").can("gossip"));
{
  const T = mk(4);
  for (let i=0; i<10 && T.S.g.ph!=="end"; i++) time(T);
  assert.equal(T.S.g.void, "idle");
  assert(!T.S.sip && T.S.players.every(p => !p.sips && !p.wins && !p.rounds));
  next(T);
}
{
  const T = mk(4);
  act(T,"p0","pick",1);
  T.drop("p1",false,true);
  assert.equal(T.S.g.void,"few");
  assert(!T.S.sip && T.S.players.every(p => !p.sips && !p.wins));
}

for(let n=4;n<=12;n++){
  const T=mk(n),g=T.S.g;
  assert.equal(g.due-clock,10000);
  assert.deepEqual(Object.values(g.match).sort(),T.ids.sort());
  assert.equal(new Set(Object.values(g.Q).flat()).size,n*3);
  for(const id of [...T.ids,"tv"]){
    const v=view(T,id);
    assert(!v.match&&!v.Q&&!v.L);
    if(id!=="tv") assert(v.target!==id&&v.target===g.match[id]&&v.options.length===3);
    for(const p of T.ids)for(const q of g.Q[p])assert.equal(JSON.stringify(v).includes(q),p===id);
  }
  for(const p of T.ids){
    for(const x of ["p1",null,3,-1])act(T,p,"pick",x);
    assert(!(p in g.v));
    act(T,p,"pick",1);
    if(g.ph==="pick"){act(T,p,"pick",2);assert.equal(g.v[p],1);}
  }
  assert(g.sealed&&g.due-clock>=1000);time(T);
  assert.equal(g.ph,"guess");assert.equal(g.due-clock,12000);
  assert.equal(g.L.length,n);assert.equal(new Set(g.L.map(e=>e.q)).size,n);
  const r=g.r;
  for(const e of g.L){
    for(const id of [...T.ids,"tv"]){
      const v=view(T,id);
      assert(!v.L&&!v.Q&&!v.match&&!v.target&&!v.log.length);
      assert.equal(v.q,g.L.find(z=>z.x===id)?.q);
    }
    act(T,e.x,"guess",e.x);assert(!(e.x in g.v));
    act(T,e.x,"guess",e.p);
  }
  for(let i=0;i<n;i++){
    assert.equal(g.ph,"show");assert.equal(g.due-clock,2000);
    assert.equal(view(T).log.length,i+1);assert.equal(g.log[i].lost,g.L[i].p);
    assert(!T.act("p0","guess","p1",r));time(T);
  }
  assert.deepEqual(g.lose,T.ids);assert(T.ids.every(p=>T.P(p).sips===1&&!T.P(p).wins));next(T);
}
{
  const T=mk(4);act(T,"p0","touch");time(T);
  assert(T.S.g.void&&!T.S.sip);
}
{
  const T=mk(4),g=T.S.g;
  act(T,"p0","pick",[0,"吃飽沒啦"]);time(T);assert.equal(g.L.length,4);assert.equal(g.L.filter(e=>e.fill).length,3);
  assert.equal(g.L.find(e=>e.p==="p0").q,"吃飽沒啦");act(T,"p0","guess",g.L.find(e=>e.x==="p0").p);while(g.ph==="show")time(T);
  assert(g.log.filter(e=>!e.guess).every(e=>e.lost===e.x));
  assert.deepEqual(g.lose,["p1","p2","p3"]);assert(T.ids.every(i=>T.P(i).sips<=1));
}
for(const role of ["p","x"]){
  const T=mk(5),g=T.S.g;T.ids.forEach(i=>act(T,i,"pick",1));
  time(T);const id=g.L[0][role];T.drop(id,false,true);
  for(let j=0;j<10&&g.ph!=="end";j++)time(T);
  assert.equal(g.ph,"end");assert.equal(g.log.length,3);
  assert(g.log.every(e=>e.p!==id&&e.x!==id));
}
{
  const T=mk(4);
  act(T,"p0","touch");time(T);
  assert.equal(T.S.g.void,"idle");assert(!T.S.sip);
}
{
  const T=mk(4),g=T.S.g,ids=T.ids;
  for(const p of ids){
    act(T,p,"pick",[0,"私房口氣"+p]);
    for(const x of [...ids,"tv"])assert.equal(JSON.stringify(view(T,x)).includes("私房口氣"+p),p===x);
  }
  assert(g.sealed);time(T);
  const a=g.L[0],b=g.L.find(e=>e.p===a.x);
  for(const e of g.L){
    assert.equal(view(T,e.x).q,"私房口氣"+e.p);
    assert.notEqual(view(T,e.x).except,e.p);
    act(T,e.x,"guess",e===a||e===b?e.p:ids.find(p=>p!==e.p&&p!==e.x));
  }
  while(g.ph==="show")time(T);
  assert.deepEqual(g.lose,ids.filter(p=>p!==b.x));
  assert.equal(T.P(a.x).sips,1);assert.equal(T.P(a.p).sips,1);
}
{
  const T=mk(4),g=T.S.g,target=g.match.p0;
  T.ids.slice(1).forEach(p=>act(T,p,"pick",0));time(T);
  assert(view(T,target).q&&view(T,target).need.includes(target));
  assert.equal(g.L.length,4);
  for(const p of view(T).need) act(T,p,"guess",g.L.find(e=>e.x===p).p);
  while(g.ph==="show") time(T);
  assert.deepEqual(g.lose,T.ids.filter(p=>p!==g.log.find(e=>e.x==="p0").p));
}
