import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { MAXR, HEARTS } from "../shared/raid.js";
let clock = 1e12; Date.now = () => clock;
assert.equal(MAXR,5);
for (const n of [2,3,4,5,6,7,9,10,11,12]) for (const strategy of ["hit","guard","team","idle","once","drop","lock","miss"]) {
  const T = new Table(freshState("room"));
  for (let i=0;i<n;i++) T.addPlayer("p"+i,"玩家"+i,[0,0]);
  T.begin("raid");
  const g=T.S.g;
  assert.equal(new Set(g.plan).size,3);
  assert.equal(g.plan.length,5);
  assert(g.plan.every((m,i)=>m!==g.plan[i-1]));
  assert.equal(g.hearts,HEARTS);
  if(strategy==="drop"&&n>2) {T.drop("p0",false,true);assert.equal(g.size,n-1)}
  while(g.ph!=="end"){
    assert(g.n<=5 && g.k>=1 && g.k<T.ids.length);
    assert.equal(g.due-clock,4000);
    for(const id of [...T.ids,"tv"]){
      const v=T.viewFor(id).g;
      assert.equal(v.plan,undefined);assert.equal(v.mv,g.mv);assert.equal(v.k,g.k);
    }
    const round=g.r;
    if(strategy==="idle") { if(g.n===1) for(const id of T.ids) T.act(id,"do","guard",g.r); }
    else T.ids.forEach((p,i)=>{
      if(strategy==="miss" && i===n-1)return;
      const a=strategy==="hit"||strategy==="once"&&g.n>1?"hit":strategy==="guard"||i<g.k?"guard":"hit";
      T.act(p,"do",a,round);
      if(!i){
        T.act(p,"do",a==="hit"?"guard":"hit",round);
        assert.equal(g.v[p],a);
        assert.equal(T.viewFor(T.ids[1]).g.v[p],1);
        assert.equal(T.viewFor("tv").g.v[p],1);
      }
    });
    if(g.ph==="ask"){clock=g.due;T.pump()}
    assert.equal(g.ph,"show");
    const bad=g.ev.guard.length<g.k;
    assert.equal(g.hp,Math.max(0,g.was.hp-(bad?0:g.ev.hit.length)));
    assert.equal(g.hearts,Math.max(0,g.was.hearts-Number(bad)));
    const last=structuredClone(T.viewFor("tv").g);
    if(strategy==="lock" && !g.hp)T.drop("p1",false,true);
    clock=g.due;T.pump();
    if(last.over){
      assert.equal(g.hp,last.hp);assert.equal(g.hearts,last.hearts);
      for(const r of g.tab)assert.deepEqual(r,{id:r.id,...last.cnt[r.id]});
    }
  }
  assert.equal(g.hp===0,["team","drop","lock"].includes(strategy),strategy+" "+n);
  if(["guard","idle","hit"].includes(strategy)) assert.equal(g.hp,g.max);
  if(strategy==="miss") assert.deepEqual(g.lose,["p"+(n-1)]);
  else assert.equal(g.lose.length,g.hp? n:0);
  for(const i of g.ids)assert.equal(T.P(i).sips,Number(g.lose.includes(i)));
  T.begin("raid",g);assert.notDeepEqual(T.S.g.plan,g.plan);
}
{
  const T=new Table(freshState("room"));
  for(const id of ["a","b"])T.addPlayer(id,id,[0,0]);
  T.begin("raid");const g=T.S.g;
  Object.assign(g,{hp:2,hearts:1,k:1,mv:"smash"});
  for(const id of T.ids)T.act(id,"do","hit",g.r);
  assert.equal(g.hp,2);assert.equal(g.hearts,0);
  clock=g.due;T.pump();assert.equal(g.how,"dead");assert.deepEqual(g.lose,["a","b"]);
}
console.log("魔王出招、缺盾、停止扣血、離席、閒置和末格通過");
