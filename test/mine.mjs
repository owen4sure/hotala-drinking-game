// 鎖瓶、鄰格、逾時與實扣對帳
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
let now=1e12;
function table(n,mode="room") {
  const T=new Table(freshState(mode));
  T.now=()=>now;
  for(let i=0;i<n;i++) T.addPlayer("p"+i,"玩家"+i,[0,0]);
  T.S.host="p0";
  T.act("p0","lob","mine"); T.act("p0","start");
  return T;
}
for(let n=3;n<=12;n++) {
  const T=table(n),g=T.S.g, bad=[...g.bad], rounds=n>=7?2:3;
  g.simul=false; if(n===3){g.size=12;g.cols=4;} // 舊箱續玩
  for(let i=0;i<rounds;i++) {
    const r=g.r,[a,b]=T.ids, act=(p,x)=>T.act(p,"cap",x,r);
    const free=[...Array(g.size).keys()].filter(j=>!g.op.includes(j));
    assert(free.length>=n+2 && g.ph==="play" && g.due-now===10000 && !T.viewFor(a).g.bad);
    act(a,free[0]); act(a,free[1]); act(b,free[0]);
    assert(g.v[a]===free[0] && !(b in g.v) && !g.op.includes(free[0]));
    assert.equal(T.viewFor(b).g.v[a],1);
    assert.deepEqual(T.viewFor(b).g.taken,[free[0]]);
    for(const [j,p] of T.ids.entries()) if(j && (p!==b || i!==rounds-1)) act(p,free[j]);
    if(i===rounds-1) {now=g.due;T.pump();assert.deepEqual(g.auto,[b]);}
    assert.equal(g.ph,"reveal");
    assert.deepEqual(g.bad,bad);
    assert.equal(new Set(g.op).size,(i+1)*n);
    for(const p of T.ids) assert.equal(g.miss.includes(p),bad.includes(g.v[p]));
    for(const j of g.op) assert.equal(g.hints[j],bad.filter(x=>Math.abs(x%g.cols-j%g.cols)+Math.abs(Math.floor(x/g.cols)-Math.floor(j/g.cols))===1).length);
    act(a,free[1]); assert.equal(g.op.length,(i+1)*n);
    now=g.due; T.pump();
  }
  assert(g.ph==="end" && g.log.length===rounds*n);
  for(const p of T.ids) {
    assert.equal(T.P(p).sips,+g.lose.includes(p));
    assert.equal(T.P(p).sips,+(g.sc[p]>0));
    assert.equal(g.sc[p],g.log.filter(l=>l[1]===p && l[3]).length);
  }
}
for(const n of [3,4]) {
  const T=table(n,"local"),g=T.S.g;
  g.simul=false;
  for(let j=0;j<3*(n+1) && g.ph!=="end";j++) {
    if (g.ph==="play") {
      assert(g.hand && g.due-now===15000);
      if(!j) {
        T.act("p0","serve",null,g.r);
        assert.equal(g.due-now,10000);
        T.act("p0","cap",1,g.r);
        T.act("p1","cap",2,g.r);
        assert(!("p1" in g.v));
        continue;
      }
    }
    now=g.due;T.pump();
  }
  assert.equal(g.ph,"end");
  assert.equal(new Set(g.op).size,3*n);
}
{
  const {S}=table(10),g=S.g;
  delete g.simul;delete g.size;delete g.cols;delete g.rounds;
  g.bad=[0,2,5,9];g.op=[0,1,3,4,5,6,7,8];g.rd=2;
  g.v={p0:9,p1:9};
  const T=new Table(S);T.now=()=>now;
  assert.deepEqual(g.bad,[0,2,5,9]);
  assert.equal(g.v.p0,9);assert(!("p1" in g.v));
  assert(g.size>=20 && g.cols===4);
  T.act("p1","cap",10,g.r);now=g.due;T.pump();
  assert.equal(new Set(g.op).size,18);assert(g.op.every(Number.isInteger));
}
assert(!table(2).can("mine"));
for (let n=3;n<=12;n++) {
  const T=table(n),g=T.S.g;
  assert(!T.act("p0","touch",null,g.r));assert(T.S.idleUntil);
  let seen=0;
  while(g.ph!=="end"){
    const ids=T.ids.filter(i=>!g.sc[i]), r=g.r;
    const i=g.bad.find(j=>!g.op.includes(j));
    const pick=i==null?Array.from({length:g.size},(_,x)=>x).find(x=>!g.op.includes(x)):i;
    for(const id of T.ids.filter(i=>g.sc[i])) {
      T.act(id,"cap",pick,r);assert(!(id in g.v));
    }
    for(const id of ids){
      T.act(id,"cap",pick,r);
      if(g.ph==="play"){
        assert.equal(g.v[id],pick);
        const view=T.viewFor("screen").g;
        assert.deepEqual(view.taken,[]);assert(!view.bad);assert(!view.picks || !Object.values(view.picks).includes(pick));
      }
    }
    seen+=ids.length;
    assert.equal(g.ph,"reveal");assert.equal(g.swapped.length,ids.length-1);
    assert.equal(new Set(g.op).size,seen);
    for(const id of ids)assert.equal(g.miss.includes(id),g.bad.includes(g.v[id]));
    now=g.due;T.pump();
  }
  assert.equal(g.log.length,seen);
  for(const id of T.ids){assert(g.sc[id]<=1);assert.equal(T.P(id).sips,g.sc[id])}
}
for(const n of [3,4]){
  const T=table(n,"local"),g=T.S.g;
  const initial=g.order.slice();
  g.bad=[g.size-1];
  for(let j=1;j<=3;j++){
    const order=j===2?[...initial].reverse():initial;
    assert.deepEqual(T.viewFor("p0").g.need,order);
    for(const id of order){
      assert(g.hand); T.act(id,"serve",null,g.r);assert.equal(g.due-now,10000);
      const i=Array.from({length:g.size},(_,x)=>x).find(x=>!g.bad.includes(x)&&!g.op.includes(x)&&!Object.values(g.v).includes(x));
      T.act(id,"cap",i,g.r);
    }
    assert.equal(g.ph,"reveal");now=g.due;T.pump();
  }
  assert.equal(g.ph,"end");
}
console.log("地雷 PASS");
for(const n of [3,4]){
  const T=table(n,"local"),g=T.S.g;
  for(const p of g.order){
    T.act(p,"serve",null,g.r);
    assert.deepEqual(T.viewFor(p).g.taken,[]);
    T.act(p,"cap",2,g.r);
  }
  assert.equal(g.ph,"reveal");
  assert.equal(g.swapped.length,n-1);
  assert.equal(new Set(g.op).size,n);
}
