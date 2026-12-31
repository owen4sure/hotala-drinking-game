import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js"; import { sibala } from "../shared/games.js";
let clock = 1e12; Date.now = () => clock;
const mk = n => { const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", "bowl"); T.act("p0", "start"); return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r);
assert.equal(sibala([1,2,3,4]), null);
assert.equal(sibala([2,2,2,4]), null);
assert.equal(sibala([5,5,6,6])[0], 12);
assert.ok(sibala([1,1,1,1])[0] > 12);
for (const n of [2,4,10,12]) for (let j = 0; j < 100; j++) {
  const t = mk(n), g = t.S.g;
  for (const i of t.ids) {
    A(t,i,"roll");
    const d = g.v[i];
    assert.ok(sibala(d));
    A(t,i,"roll");
    assert.deepEqual(g.v[i],d);
  }
  const points = t.ids.map(i => sibala(g.v[i])[0]);
  assert.equal(g.ph,"end");
  t.ids.forEach((id,i) => assert.equal(t.P(id).sips, +(new Set(points).size > 1 && points[i] === Math.min(...points))));
}
console.log("十八啦 400 局 PASS");
for (const n of [2,3,4,6,10,12]) {
  const t=mk(n), g=t.S.g, before=structuredClone(g.c);
  for(const i of t.ids){
    assert.deepEqual(Object.keys(t.viewFor(i).g.c),[i]);
    assert.ok(sibala(before[i]));
  }
  assert.deepEqual(t.viewFor("tv").g.c,{});
  A(t,"p0","again");
  const final=structuredClone(t.viewFor("p0").g.c.p0);
  A(t,"p0","again");
  assert.deepEqual(g.c.p0,final);
  assert.equal(t.viewFor("p1").g.v.p0,1);
  clock+=10000;t.pump();
  assert.equal(g.ph,"end");
  assert.deepEqual(g.lose,t.ids.slice(1));
  for(const i of t.ids) {
    assert.deepEqual(g.v[i],i==="p0"?final:before[i]);
    assert.equal(g.points[i],sibala(g.v[i])[0]);
  }
}
// 同一輪只接受當次決定，未停手的點數只發給自己。
{
  const t=mk(4), g=t.S.g, due=g.due;
  clock+=3000;
  A(t,"p0","again",0);
  const d=g.c.p0.slice();
  A(t,"p0","again",0);
  A(t,"p0","keep",0);
  assert.deepEqual(g.c.p0,d);
  assert(!("p0" in g.v));
  assert.equal(t.viewFor("p0").g.endAt,due+3000);
  assert.equal(t.viewFor("p1").g.endAt,due);
  for(const who of ["tv","p1"]){
    const v=t.viewFor(who).g;
    assert(!v.c.p0 && !v.previous.p0 && !v.stopped.p0 && !v.until);
  }
  A(t,"p1","keep",0);
  assert.equal(t.viewFor("tv").g.stopped.p1,sibala(g.c.p1)[0]);
  A(t,"p2","again",0); A(t,"p2","again",1);
  assert.equal(t.viewFor("p0").g.stopped.p2,sibala(g.c.p2)[0]);
  clock=due;t.pump();
  assert.equal(g.ph,"roll");assert.deepEqual(g.idle,["p3"]);
  clock+=3000;t.pump();
  assert.equal(g.ph,"end");assert.equal(g.lose[0],"p3"); // 沒擲一定喝，擲最小的看骰運，三人同點就只有他
  assert.deepEqual(g.c.p0,d);
}
{
  const t=mk(2), g=t.S.g;
  A(t,"p1","keep",0);
  A(t,"p0","again",0);
  A(t,"p0","again",1);
  const last=g.c.p0.slice();
  A(t,"p0","again",2);
  assert.equal(g.ph,"roll");
  assert.deepEqual(g.c.p0,last);
  clock+=1300;t.pump();
  assert.equal(g.ph,"end");
  assert.equal(g.points.p0,sibala(last)[0]);
}
{
  const t=mk(2), g=t.S.g, start=clock;
  A(t,"p1","keep",0);
  clock+=9900;
  A(t,"p0","again",0);
  assert.equal(t.viewFor("p0").g.endAt,start+15000);
  assert.deepEqual(Object.keys(t.viewFor("p1").g.c),["p1"]);
  clock=start+15000;
  t.pump();
  assert.equal(g.ph,"end");
  assert.equal(g.points.p0,sibala(g.c.p0)[0]);
}
for (let round=0;round<100;round++) {
  const t=new Table(freshState("local"));
  for (let i=0;i<4;i++) t.addPlayer("p"+i,"同桌"+i,[0,0]);
  t.S.host="p0";
  t.act("p0","lob","bowl");
  t.act("p0","start");
  const g=t.S.g;
  assert.equal(new Set(Object.values(g.c).map(d=>d.slice().sort().join(""))).size,4);
  for (const id of t.ids) {
    clock+=16000; t.pump();
    assert.ok(!g.endAt && !g.due && !(id in g.v));
    A(t,t.next(id),"serve");
    assert.ok(!g.due);
    A(t,id,"serve");
    assert.equal(g.due,clock+10000);
    A(t,id,"keep",0);
  }
  assert.equal(g.ph,"end");
}
