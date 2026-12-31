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
  assert(T.act("p0", "lob", "sign"));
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
  assert.equal(T.S.g.ph, "make");
}

assert(!table(2).can("sign"));
for(const n of [11,12]) assert(!table(n).can("sign"));
assert(!table(5,"local").can("sign"));
assert(!table(5,"solo").can("sign"));
{
  const T = mk(5);
  for (let i=0; i<10 && T.S.g.ph!=="end"; i++) time(T);
  assert.equal(T.S.g.void, "idle");
  assert(!T.S.sip && T.S.players.every(p => !p.sips && !p.wins && !p.rounds));
  next(T);
}
{
  const T = mk(5);
  act(T,"p0","touch");
  T.drop("p1",false,true);
  assert(T.roster.includes("p1") && !T.S.g.void);
  for(let i=0;i<10 && T.S.g.ph!=="end";i++) time(T);
  assert(T.S.g.void && !T.S.g.lose.length);
  assert(!T.S.sip && T.S.players.every(p => !p.sips && !p.wins));
}
import { sketch, PIC, TXT, INK_MAX } from "../shared/sign.js"; import { SHOPS, IDEAS, DOODLES } from "../shared/content.js";
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗", m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + " " + JSON.stringify(a));
for (const s of SHOPS) ok([...s].length <= 12, "店名太長 " + s); ok(new Set(SHOPS).size === SHOPS.length && new Set(IDEAS).size === IDEAS.length, "重複"); DOODLES.forEach((d, i) => eq(sketch(d), d, "塗鴉 " + i + " 過不了檢查")); ok(sketch([[0, 5, 1]]) === null && sketch([]) === null && sketch("x") === null && sketch([[0, 5, ...Array(INK_MAX).fill(1)]]) === null, "壞的畫要擋"); eq(sketch([[99, 99, -5, 2000]]), [[12, 44, 0, 1000]], "超出範圍要收回來"); eq(sketch([[3, 0, 5, 6]]), [[3, 0, 5, 6]], "倒色"); eq(sketch([[3, 0, 5, 6, 7, 8]]), [[3, 1, 5, 6, 7, 8]], "倒色只能一個點");
assert.equal(bad,0);
const name=p=>"招牌第"+p.slice(1)+"號";
const vote=(T,p,x)=>act(T,p,"vote",view(T,p).cards.findIndex(c=>c.t===name(x)));
for(let n=3;n<=10;n++){
  let T=mk(n);
  const ids=T.ids,old=T.S.g.r;
  for(const x of [" ","！",null,9]) act(T,"p0","text",x);
  assert.deepEqual(T.S.g.v,{});
  for(const p of ids){
    act(T,p,"text",name(p));
    if(p==="p0") assert(!JSON.stringify(view(T)).includes(name(p)));
  }
  assert.equal(T.S.g.ph,"vote");
  assert(!T.act("p0","vote",1,old));
  for(const p of [...ids,"tv"]){
    const v=view(T,p);
    assert(!v.orders);
    assert.deepEqual(v.cards.map(c=>c.t).sort(),ids.map(name).sort());
    for(const c of v.cards) assert.deepEqual(c,{t:c.t,own:c.t===name(p)});
  }
  ids.forEach((p,i)=>{
    vote(T,p,p);
    assert(!(p in T.S.g.v));
    vote(T,p,ids[(i+1)%n]);
    if(i===1){
      const before=view(T);
      T=new Table(structuredClone(T.S));
      assert.deepEqual(view(T).cards,before.cards);
      assert(!view(T).orders);
    }
  });
  assert.equal(T.S.g.ph,"name");
  assert(!T.S.g.mutual);
  assert.deepEqual(T.S.g.top,ids);
  time(T);
  assert.equal(T.S.g.ph,"end");
  assert(T.S.g.tab.length===n && T.S.g.tab.every(x=>x.n===1));
  assert(!T.S.sip);
  next(T);
}
{
  const T=mk(5);
  for(const p of T.ids) act(T,p,"text",name(p));
  for(const p of T.ids) vote(T,p,p==="p0"?"p1":"p0");
  assert.deepEqual(T.S.g.tab.map(x=>x.n),[4,1,0,0,0]);
  assert.equal(T.S.g.tab[0].id,"p0");
  assert.deepEqual(T.S.g.top,["p0"]);
  act(T,"p2","name","p3");act(T,"p0","name","p0");assert.deepEqual(T.S.g.v,{});
  act(T,"p0","name","p1");
  assert.equal(view(T).mutual,undefined);assert.equal(view(T,"p0").choice,name("p1"));assert(!view(T).picks);
  assert.deepEqual(T.S.g.lose,["p1"]);
  assert(T.ids.every(p=>T.P(p).sips===+(p==="p1")));
}
{
  const T=mk(5),g=T.S.g;
  act(T,"p0","text","長".repeat(30));
  assert.equal(g.v.p0,"長".repeat(12));
  act(T,"p1","text","同名");
  act(T,"p2","text","同 名！");
  time(T);
  assert.equal(view(T).cards.length,2);
  time(T);
  assert.equal(g.ph,"end");
  assert.deepEqual(g.tab.map(z=>z.n),[0,0,0,-1,-1]);assert.deepEqual(g.lose,["p3","p4"]);
}
{
  const T=mk(6),g=T.S.g;
  for(const p of T.ids) act(T,p,"text",name(p));
  vote(T,"p0","p5");
  vote(T,"p1","p2");
  T.drop("p5",false,true);
  assert(view(T).cards.some(c=>c.t===name("p5")));
  assert.equal(view(T,"p0").cards[g.v.p0].t,name("p5"));
  assert.equal(view(T,"p1").cards[g.v.p1].t,name("p2"));
  time(T);
  assert.deepEqual(g.top,["p2"]);time(T);
  assert.equal(g.ph,"end");
  assert(g.tab.some(x=>x.id==="p5")); assert(g.departed.includes("p5"));
}
{
  const T=mk(6), seen=new Set();
  for(let i=0;i<24;i++){
    const g=T.S.g;
    assert(!seen.has(g.q)); seen.add(g.q);
    act(T,"p0","text","！！！");
    assert(!("p0" in g.v));
    act(T,"p1","text","好吃");act(T,"p2","text","真的好吃");
    time(T);
    assert.deepEqual(g.need||view(T).need,["p1","p2"]);
    vote(T,"p0","p1");assert(!("p0" in g.v));
    time(T);assert.deepEqual(g.lose,["p0","p3","p4","p5"]);
    next(T);
  }
}
for(const n of [3,4,10]){
  const T=mk(n),ids=T.ids,g=T.S.g;
  ids.forEach(i=>act(T,i,"text",name(i)));
  ids.forEach((p,i)=>vote(T,p,ids[(i+1)%n]));
  assert.deepEqual(g.top,ids);
  ids.forEach((p,i)=>act(T,p,"name",ids[(i+1)%n]));
  assert.equal(g.ph,"end");assert.deepEqual(g.lose,ids);
  assert(ids.every(p=>T.P(p).sips===1));
}
