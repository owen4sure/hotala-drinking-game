import assert from "node:assert/strict";
import { Crowd } from "../shared/crowd.js";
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
  assert(T.act("p0", "lob", "quip"));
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
  assert.equal(T.S.g.ph, "write");
}

assert(!table(4-1).can("quip"));
assert(!table(4,"local").can("quip"));
assert(!table(4,"solo").can("quip"));
{
  const T = mk(4);
  for (let i=0; i<10 && T.S.g.ph!=="end"; i++) time(T);
  assert.equal(T.S.g.void, "idle");
  assert(!T.S.sip && T.S.players.every(p => !p.sips && !p.wins && !p.rounds));
  next(T);
}
{
  const T = mk(4);
  act(T,"p0","text",[view(T,"p0").mine[0].d,"我來了"]);
  T.drop("p1",false,true);
  assert.equal(T.S.g.void,"few");
  for(let i=0;i<10 && T.S.g.ph!=="end";i++) time(T);
  assert(T.S.g.void && !T.S.g.lose.length);
  assert(!T.S.sip && T.S.players.every(p => !p.sips && !p.wins));
}
import { pairs, score, order, LEN } from "../shared/quip.js"; import { SAFE, QUIP } from "../shared/content.js";
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗", m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + " " + JSON.stringify(a));
for (let n = 3; n <= 12; n++) { const L = pairs(Array.from({ length: n }, (_, i) => i)), c = {}; L.flat().forEach(i => c[i] = (c[i] || 0) + 1); ok(Object.keys(c).length === n && (n <= 5 ? Object.values(c).every(x => x === 2) : Object.values(c).filter(x => x === 2).length === n % 2 && Object.values(c).every(x => x < 3)) && L.every(p => p.length === 2), n + " 人配對不公平"); ok(L.every(p => new Set(p).size === p.length && n > p.length), n + " 人自己打自己或沒有評審"); ok(L.length <= 6, "太多場"); }
const D = (v, s = [0, 0], p = ["a", "b"]) => score({ p, s, v });
eq(D({c:0,d:0,e:1}).pt,[67,33],"兩票對一票");
eq(D({c:0,d:1}).win,-1,"平票");
eq(D({c:1,d:1},[0,1]).pt,[0,100],"代答不加減分");
for (const s of SAFE) ok([...s].length <= LEN, "代答太長 " + s); for (const q of QUIP) ok(q.split(/＿+/).length === 2, "題目要剛好一個空格：" + q);
for (let z = 0; z < 300; z++) { const v = {}, n = 2 + z % 2; for (let i = 0; i < z % 11; i++) v["v" + i] = Math.random() * n | 0; const o = order(v, n); ok(o.length === Object.keys(v).length && new Set(o).size === o.length, "開票漏票"); }
assert.equal(bad,0);
assert(new Set(QUIP).size>=200);
function write(T) {
  for (const p of T.ids) for (const x of view(T,p).mine) act(T,p,"text",[x.d,"答案"+p.slice(1)]);
}
for(const n of [4,5]){
  const T=mk(n),g=T.S.g,[d]=g.D;
  assert.equal(g.D.length,1);
  assert.deepEqual([...d.p].sort(),T.ids.sort());
  assert.equal(g.due-clock,15000);
  for(const p of T.ids){
    assert.deepEqual(view(T,p).mine,[{d:0,q:d.q,a:""}]);
    assert(!view(T,p).D);
  }
  write(T);
  assert.equal(g.ph,"vote");
  assert.equal(g.due-clock,5000);
  assert.deepEqual(view(T).box,d.a);
  for(const [k,p] of d.p.entries()){
    const v=view(T,p);
    assert.equal(v.own,-1);
    assert.deepEqual(v.box,d.a.filter((t,i)=>i!==k));
    assert(v.need.includes(p) && !v.counts && !v.D && !v.reveal);
    act(T,p,"vote",n-1);
    assert(!(p in g.v));
    const x=v.box.indexOf(d.a[(k+1)%n]);
    act(T,p,"vote",x);
    if(g.ph==="vote"){
      assert.equal(view(T,p).v[p],x);
      assert(!act(T,p,"vote",x));
    }
  }
  assert.equal(g.ph,"show");
  assert.deepEqual(view(T).reveal.n,d.a.map(()=>1));
  d.p.forEach((p,k)=>assert.equal(view(T,p).pick,(k+1)%n));
  time(T);
  assert.equal(g.ph,"end");
  assert.deepEqual(g.lose,[]);
  assert.equal(g.tab.length,n);
  assert.deepEqual(view(T).D[0].v,{});
  next(T);
}
for(let n=6;n<=12;n++){
  const T=mk(n), g=T.S.g;
  assert.equal(g.D.length,Math.floor(n/2));
  assert.deepEqual(g.D.flatMap(d=>d.p).sort(),T.ids.sort());
  for(const [i,d] of g.D.entries()) assert.equal(d.p.length,i===g.D.length-1&&n%2?3:2);
  for(const p of T.ids){
    const v=view(T,p);
    assert.equal(v.mine.length,1);
    assert(!v.D && v.mine.every(x=>g.D[x.d].p.includes(p)));
    for(const d of g.D.filter(d=>!d.p.includes(p))) assert(!JSON.stringify(v).includes(d.q));
  }
  assert.equal(g.due-clock,15000);
  write(T);
  for(const [j,d] of g.D.entries()){
    assert.equal(g.i,j);
    assert.equal(g.ph,"vote");
    const voters=T.ids.filter(i=>!d.p.includes(i)), r=g.r;
    assert.deepEqual(view(T).box,d.a);
    assert(!view(T).D && view(T).need.every(i=>!i.startsWith("p")));
    act(T,d.p[0],"vote",1);
    act(T,voters[0],"vote",9);
    assert.deepEqual(g.v,{});
    assert.equal(g.due-clock,5000);
    assert(!view(T,voters[0]).wait && !view(T,voters[0]).counts);
    assert(!act(T,"p0","open"));

    voters.forEach((p,i)=>{
      const k=g.D.findIndex(other=>other.p.includes(p));
      const pick=(g.D[k].p.indexOf(p)+Number(k<j))%d.p.length;
      act(T,p,"vote",pick);
      if(!i){
        assert(!act(T,p,"vote",1));
        const v=view(T,voters[1]);
        assert.deepEqual(Object.values(v.v),[9]);
        assert(!(p in v.v) && !v.need.includes(p));
        assert.equal(v.need.length,voters.length);
        assert(!v.wait && !v.counts && !v.reveal);
        assert.deepEqual(view(T,p).wait,voters.slice(1));
        for(const author of d.p){
          assert(!view(T,author).counts && !view(T,author).reveal);
          assert.deepEqual(view(T,author).box,d.a);
        }
      }
    });
    assert(!T.act(voters[0],"vote",1,r));
    if(j<g.D.length-1) assert.equal(g.ph,"vote");
  }
  for(const d of g.D){
    const counts=d.p.map((id,x)=>Object.entries(d.v).filter(([p,v])=>{
      const other=g.D.find(z=>z.p.includes(p));
      return v===x && other.p[other.v[id]]!==p;
    }).length);
    assert.equal(g.ph,"show");
    assert.equal(g.due-clock,3000);
    const shown=view(T);
    assert.deepEqual(shown.reveal.p,d.p);
    assert.deepEqual(shown.reveal.n,counts);
    assert(!shown.D && !shown.pick);
    for(const [id,x] of Object.entries(d.v)) assert.equal(view(T,id).pick,x);
    assert.deepEqual(shown.v,{});
    time(T);
  }
  assert.equal(g.ph,"end");
  assert.equal(view(T).D.length,Math.floor(n/2));
  assert(view(T).D.every(d=>!Object.keys(d.v).length));
  assert.equal(g.tab.length,n);
  if(!(n%2)){
    assert(g.tab.every(x=>x.n===(n-2)/2));
    assert.deepEqual(g.lose,[]);
  }
  next(T);
}
{
  const T=mk(6),g=T.S.g, [a,b]=g.D[0].p,[c,d]=g.D[1].p;
  for(const x of ["  ","。",null]) act(T,a,"text",[0,x]);
  act(T,c,"text",[0,"代寫"]);
  assert(!view(T,a).mine[0].a);
  act(T,a,"text",[0,"超".repeat(40)]);
  act(T,a,"text",[0,"修改"]);
  assert.equal(view(T,a).mine[0].a,"超".repeat(LEN));
  assert(!JSON.stringify(T.viewFor(b)).includes("超".repeat(LEN)));
  T.lost(a);
  T.addPlayer(a);
  assert.equal(view(T,a).mine[0].a,"超".repeat(LEN));
  T.addPlayer("late","晚到");
  assert.deepEqual(view(T,"late").mine,[]);
  assert(!act(T,"late","text",[0,"代寫"]));
  act(T,b,"text",[0,"乙"]);
  act(T,c,"text",[1,"丙"]);
  const [e,f]=g.D[2].p;
  act(T,e,"text",[2,"丁"]);
  act(T,f,"text",[2,"戊"]);
  clock+=9999;
  assert(!act(T,"p0","open"));
  clock++;
  assert(!act(T,"p1","open"));
  assert(!act(T,"p0","open"));
  assert.equal(g.ph,"write");
  assert.equal(g.due-clock,5000);
  clock=g.due;
  act(T,d,"text",[1,"太遲"]);
  assert.equal(g.ph,"vote");
  assert(!act(T,"late","vote",0));
  act(T,c,"vote",0);
  act(T,d,"vote",0);
  act(T,e,"vote",0);act(T,f,"vote",0);
  assert.equal(g.ph,"vote");
  assert.equal(g.i,2);
  clock=g.due;
  act(T,a,"vote",0);
  assert.equal(g.ph,"show");
  assert.deepEqual(view(T).reveal.lose,[b]);
  time(T);
  assert.equal(g.ph,"show");
  assert.deepEqual(view(T).reveal.lose,[d]);
  time(T);
  assert.equal(g.ph,"show");
  assert.deepEqual(view(T).reveal.n,[0,0]);
  time(T);
  assert.equal(g.ph,"end");
  assert.deepEqual(g.lose,[b,d]);
  assert(T.S.players.every(p=>p.sips===+([b,d].includes(p.id))));
  assert.equal(g.D[1].a[1],"");
  assert.equal(g.tab.find(x=>x.id===a).n,4);
}
{
  const T=mk(4),g=T.S.g;
  for(const p of T.ids) for(const z of view(T,p).mine) act(T,p,"text",[z.d,"同一句！"]);
  assert.equal(g.ph,"show");
  assert.deepEqual(view(T).reveal.lose,[]);
  time(T);
  assert.equal(g.ph,"end");
  assert(g.tab.every(x=>x.n===0));
  assert(!T.S.sip);
}
{
  const T=mk(6),g=T.S.g;
  write(T);
  const gone=g.D[0].p[0];
  T.drop(gone,false,true);
  for(let i=0;i<6 && g.ph!=="end";i++) time(T);
  assert.equal(g.ph,"end");
  assert(g.D[0].p.includes(gone) && g.tab.length===6);
  assert(!g.lose.length && !T.S.sip);
}
{
  const T=mk(4);
  act(T,"p0","touch");
  time(T);
  assert.equal(T.S.g.ph,"end");
  assert.equal(T.S.g.void,"idle");
  assert(!T.S.sip && !T.S.players.some(p=>p.rounds));
}
{
  const T=mk(6),g=T.S.g, gone=g.D[1].p[0];
  for(const p of T.ids.filter(p=>p!==gone)) act(T,p,"text",[view(T,p).mine[0].d,"答"+p]);
  T.drop(gone,false,true);
  while(g.ph!=="end") time(T);
  assert.deepEqual(g.D[1].lose,[gone]);
  assert.equal(g.tab.find(z=>z.id===gone).n,-1);
  assert(!T.S.players.some(p=>p.wins));
}
{
  const T=mk(4),g=T.S.g, [a,b,c,d]=g.D[0].p;
  write(T);
  act(T,c,"vote",0);act(T,d,"vote",2);
  act(T,a,"vote",0);act(T,b,"vote",0);
  assert(g.mutual);
  assert.deepEqual(g.D[0].n,[1,0,1,0]);
  time(T);
  assert.deepEqual(g.lose,[b,d]);
  assert.equal(T.P(a).wins,1);
  assert.equal(T.P(c).wins,1);
}
for(const mode of ["撞句","缺答","三句"]){
  const T=mk(7),g=T.S.g, [a,b,c]=g.D[2].p;
  for(const p of T.ids){
    if(p===b&&mode==="缺答") continue;
    const t=mode==="撞句"&&p===b?"答"+a+"！":"答"+p;
    act(T,p,"text",[view(T,p).mine[0].d,t]);
  }
  if(mode==="缺答") time(T);
  time(T);time(T);
  assert.equal(g.ph,"vote");
  assert.equal(g.i,2);
  const voters=g.D.slice(0,2).flatMap(z=>z.p);
  if(mode!=="三句"){
    assert.deepEqual(view(T).box,["答"+a,"答"+c]);
    act(T,voters[0],"vote",2);
    assert.deepEqual(g.v,{});
    const C=new Crowd(T),fan="fan0000000000";
    assert(C.join(fan,"觀眾"));
    assert(!C.vote(fan,g.r,2));
  }
  voters.forEach((p,i)=>act(T,p,"vote",+(i===3)));
  time(T);time(T);
  const r=view(T).reveal;
  assert.deepEqual(r.n,mode==="三句"?[3,1,0]:mode==="撞句"?[3,3,1]:[3,0,1]);
  assert.deepEqual(r.lose,mode==="缺答"?[b]:[c]);
  assert.deepEqual(r.top,mode==="撞句"?[a,b]:[a]);
  time(T);
  assert.equal(g.ph,"end");
  assert(T.S.players.every(p=>p.wins===+r.top.includes(p.id)));
}
{
  const T=mk(4);
  T.S.g={ph:"vote",r:5,box:[["p0","甲"],["p1","乙"]],v:{},due:0};
  const U=new Table(structuredClone(T.S));
  assert.equal(U.S.g.ph,"end");
  assert(!view(U).box);
}
for(const k of ["quip","sheep","brow"]){
  const T=table(4);
  T.begin(k);
  const g=T.S.g;
  if(k==="quip") g.D[0].s=[0,0];
  if(k==="sheep"){delete g.lose;g.h.p0=[0,1];}
  if(k==="brow") delete g.refs;
  const U=new Table(structuredClone(T.S)), v=view(U);
  assert.equal(v.ph,"end");
  assert(v.legacy&&!v.D&&!v.h&&!v.word&&!U.S.sip);
  clock+=2000;
  for(const p of U.here) assert(U.act(p,"next",null,v.r));
  assert.notEqual(U.S.g.ph,"end");
}
