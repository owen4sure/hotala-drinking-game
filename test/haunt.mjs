import assert from "node:assert/strict";
import { Table, freshState, CUP } from "../shared/engine.js";
import { TRICKY } from "../shared/bank-quiz.js";
import { MAXR } from "../shared/haunt.js";
let clock = 1e12; Date.now = () => clock;
assert(!CUP.team.includes("haunt"));
assert.equal(MAXR,10);
for (const n of [2,3,4,6,10,12]) for (const mode of ["safe","caught","back","fast","leave"]) {
  const T = new Table(freshState("room"));
  for (let i=0;i<n;i++) T.addPlayer("p"+i,"玩家"+i,[0,0]);
  T.begin("haunt");
  const g=T.S.g, seen=new Set(), back=T.ids.slice(0,n>2?2:1);
  assert(!g.A && !g.B);
  for (let i=1;i<=MAXR && g.ph!=="end";i++) {
    assert(!seen.has(g.q)); seen.add(g.q);
    assert.equal(TRICKY.has(T.S.used.quiz[i-1]), i%2===0);
    assert.equal(g.due-clock,6000);
    const order=new Set();
    for (const id of [...g.ids,"tv"]) {
      const v=T.viewFor(id).g;
      assert(!v.layouts && !v.times && v.ok===undefined);
      if(id!=="tv") order.add(v.o.join());
    }
    assert.equal(order.size,n);
    for (const id of g.ids) {
      if(mode==="fast" && id==="p1") clock+=500;
      const wrong = (mode==="caught" || mode==="leave") && id==="p0" || mode==="back" && i===4 && back.includes(id);
      const v=T.viewFor(id).g, x=v.o.indexOf(g.o[g.ok]);
      T.act(id,"ans",wrong?(x+1)%4:x,g.r);
    }
    assert.equal(g.ph,"show"); assert.equal(g.gp,i-3);
    for (const id of g.ids) {
      const v=T.viewFor(id).g;
      assert.equal(v.o[v.ok],g.o[g.ok]);
      assert.equal(v.o[v.pk[id]],g.o[g.pk[id]]);
    }
    assert.equal(g.pos.p0-g.gp,3+i*(mode==="fast"?2:["caught","leave"].includes(mode)?-1:1)-(mode==="back"&&i>=4?2:0));
    const last=structuredClone(T.viewFor("tv").g);
    if(mode==="leave" && g.over)T.drop("p1",false,true);
    clock=g.due; T.pump();
    if(last.over) for(const r of g.tab) {
      assert.equal(r.n,last.pos[r.id]-last.gp);
      assert.equal(r.ok,last.correct[r.id]||0);
      assert.equal(r.no,last.n-r.ok);
    }
  }
  assert.equal(g.ph,"end");
  assert.equal(g.n,["caught","leave"].includes(mode)?3:10);
  assert.deepEqual(g.lose,mode==="safe"?[]:mode==="back"?back:mode==="fast"?g.ids.slice(1):["p0"]);
  for(const id of g.ids) assert.equal(T.P(id).sips,+g.lose.includes(id));
  if(mode==="safe") assert(g.ids.every(i=>!T.P(i).wins));
}
console.log("抓交替各機排序、最快、混題、被抓鎖定與十題末格通過");

// 跨過整百毫秒仍按實際間距算。
for (const gap of [1, 401, 499, 500]) {
  const T = new Table(freshState("room"));
  for (const id of ["甲","乙"]) T.addPlayer(id,id,[0,0]);
  T.begin("haunt");
  const g = T.S.g;
  for (const id of T.ids) {
    clock += id === "甲" ? 99 : gap;
    T.act(id,"ans",g.layouts[id].indexOf(g.ok),g.r);
  }
  assert.equal(g.pos.甲,gap < 500 ? 2 : 3);
  assert.equal(g.pos.乙,2);
}
