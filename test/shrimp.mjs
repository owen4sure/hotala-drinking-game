import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";

let time = 1e12;
function race(n, mode="room") {
  const T = new Table(freshState(mode));
  T.now = () => time;
  for (let i=0;i<n;i++) T.addPlayer("p"+i, "客"+i, [0,0]);
  T.S.host = "p0";
  T.S.slow = 1;
  T.act("p0","lob","shrimp");
  T.act("p0","start");
  if(mode==="room") assert.equal(T.S.g.due-time,8000); else if(n>4) assert(!T.S.game);else assert(!T.S.g.due);
  return T;
}
const act = (T,p,a,x) => T.act(p,a,x,T.S.g.r);
assert.equal(GAMES.shrimp.how.length,3);
for (const mode of ["local","room"]) for (const n of [4,10]) {
  const T = race(n,mode);
  if (mode==="local" && n>4) continue;
  for (let round=0;round<2;round++) {
    const g = T.S.g;
    if(mode==="local"){time+=60000;T.pump();assert.equal(g.ph,"bet");act(T,"p0","serve");assert.equal(g.due-time,8000);}
    act(T,"p0","bet",4);assert(!("p0" in g.v));
    act(T,"p0","bet",0);
    act(T,"p0","bet",2);
    assert.equal(g.v.p0,0);
    for(const p of ["tv","p1"]) {
      const view = T.viewFor(p).g;
      assert.equal(view.v.p0,1);
      assert(!view.bets && !view.tr && !view.rk);
    }
    act(T,"p0","open");
    assert.equal(g.ph,"bet");
    T.ids.slice(1).forEach((p,i)=>{if(mode==="local"){assert(!g.due);act(T,p,"serve");} act(T,p,"bet",i%3);});
    assert.equal(g.ph,"race");
    assert.equal(g.due-time,8000);
    assert.deepEqual(T.viewFor("tv").g.bets,g.bets);
    assert(!T.viewFor("tv").g.rk);
    const rank = [...g.rk];
    for(const a of ["hand","call","cheer","bet"]) act(T,"p0",a,3);
    assert.deepEqual(g.rk,rank);
    assert.deepEqual([...g.style].sort(),[0,1,2]);
    assert.deepEqual([...rank].sort(),[0,1,2]);
    const expected = T.ids.map(p=>Number(g.bets[p]===rank[2]));
    time += 7999; T.pump(); assert.equal(g.ph,"race");
    time++; T.pump(); assert.equal(g.ph,"end");
    assert.deepEqual(T.ids.map(p=>Number(g.lose.includes(p))),expected);
    act(T,"p0","next"); assert.equal(T.S.g.ph,"end");
    time+=2000;
    if (mode==="local") act(T,"p0","next");
    else {
      T.ids.slice(1).forEach(p=>act(T,p,"next"));
      assert.equal(T.S.g.ph,"end");
      act(T,"p0","next");
    }
    assert.equal(T.S.g.ph,"bet");
  }
}
const T=race(10);
act(T,"p0","bet",2);
time+=8000; T.pump(); assert.equal(T.S.g.ph,"race");
assert.equal(T.S.g.bets.p0,2);
assert.equal(Object.keys(T.S.g.bets).length,10);assert.equal(T.S.g.bets.p1,null);
const lock=structuredClone(T.S.g); T.drop("p1",true,true);
assert.deepEqual(T.S.g.bets,lock.bets);
assert.deepEqual(T.S.g.rk,lock.rk);
time+=8000; T.pump(); assert.equal(T.S.g.ph,"end");
time+=14999;act(T,"p0","next","all");assert.equal(T.S.g.ph,"end");
time++;act(T,"p0","next","all");assert.equal(T.S.g.ph,"bet");
// 舊版欄位不能影響名次。
const counts=[0,0,0];let wins=0;
for(let n=0;n<3600;n++){
  let k=n; T.rnd=m=>{const a=k%m;k=Math.floor(k/m);return a;};
  const g=T.S.g={ph:"bet",v:Object.fromEntries(T.roster.map(p=>[p,0])),track:0,style:T.shuf([0,1,2])};
  GAMES.shrimp.open(T,g);
  counts[g.rk[0]]++;
  wins+=Number(g.style[g.rk[0]]===g.track);
}
assert.deepEqual(counts,[1200,1200,1200]);
assert.equal(wins,1200);
console.log("賽蝦 PASS",counts,wins);
// 舊桌已公布的冠軍不能因還原而換人。
for (const ph of ["hand","race","call"]) {
  const S = race(4).S, rk = [2,4,3,1,0];
  Object.assign(S.g,{ph, legs:3, leg:ph==="hand"?1:3, bets:{p0:2,p1:3}, rk, hands:[["p0",1]]});
  const restored = new Table(S);
  assert.equal(S.g.ph,"race");
  assert.deepEqual(S.g.bets,{p0:2,p1:3});
  if (ph !== "hand") assert.deepEqual(S.g.rk,rk);
  assert(!restored.viewFor("tv").g.hands);
}
// 全桌同押照常跑，兩種結果都要出現。
const all=new Set();
for(let n=0;n<60;n++){
  const t=race(4),g=t.S.g;
  for(const id of t.ids)act(t,id,"bet",1);
  assert.equal(g.ph,"race");
  time+=8000;t.pump();
  assert.deepEqual(g.lose,g.rk[2]===1?t.ids:[]);
  all.add(g.lose.length);
}
assert.equal(all.size,2);
