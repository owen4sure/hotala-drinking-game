// 傳一圈、缺頁、投票、指定與保密
import assert from "node:assert/strict";
import { GAMES } from "../shared/games.js";
import { Table, freshState } from "../shared/engine.js";
let clock=1e12; Date.now=()=>clock;
const d=GAMES.chain;
function table(n,md=0) {
  const T=new Table(freshState("room"));
  for(let i=0;i<n;i++) T.addPlayer("p"+i,"玩家"+i,[0,0]);
  T.S.host="p0";T.act("p0","lob","chain");T.act("p0","opt",md);T.act("p0","start");return T;
}
for(const n of [2,3,11,12]) assert(!table(n).S.game);
const timeout=T=>{clock=T.S.g.due;T.pump();};
for(const n of [4,5,6,7,8]) for(const md of [0,1,2,3]) for(const miss of ["","p1","short","late"]) {
  const T=table(n,md),g=T.S.g,start=clock,hold={},view=p=>T.viewFor(p).g, act=(p,a,x)=>T.act(p,a,x,g.r);
  assert.equal(g.n,n);
  for(let i=0;i<n;i++) {
    assert.equal(g.i,i);assert(g.due-g.endAt>=500);
    assert(!view("tv").see && !view("tv").books);
    const r=g.r;
    clock=g.endAt+250;
    for(const p of g.ids.slice().sort((a,b)=>Number(b===miss)-Number(a===miss))) {
      const v=view(p),at=d.at(g,p), b=g.books[at], last=b[b.length-1];
      assert(!(hold[p] ||= new Set()).has(at));hold[p].add(at);
      assert(!v.books && !v.blank && !v.order);
      if(i && p===miss){assert(v.rest&&!v.see&&!v.fill);assert(!v.need.includes(p));continue;}
      assert.equal(v.ph,last?Array.isArray(last[1])?"guess":"draw":"write");
      if(last){assert.notEqual(last[0],p);assert.deepEqual(v.see,["",last[1]]);}
      if(p!==miss) act(p,v.ph==="draw"?"ink":"text",v.ph==="draw"?[[0,9,100+i,40,70,60]]:p+"寫的"+i);
    }
    if(r===g.r) timeout(T);
    assert.equal(g.books.flat().filter(x=>x[0]===miss).length,0);
  }
  assert.equal(g.ph,"show");assert(!d.book(g,g.r,0));
  const B=g.books;
  for(const b of B) {
    assert.equal(b.length,n-(miss==="p1"));
    b.forEach(([,x],i)=>assert.equal(Array.isArray(x),!!(i%2)));
    assert.equal(new Set(b.map(x=>x[0])).size,b.length);
  }
  for(let i=0;i<n;i++){
    assert.equal(g.ph,"show");assert.deepEqual(view("tv").pages,B[g.b].map(x=>x[1]));
    assert.equal(view("tv").cur.length,5);act("p0","funny");assert.deepEqual(g.v,{});timeout(T);
  }
  assert.equal(g.ph,"poll");
  const best=g.books.findIndex(b=>b[0][0]!=="p1"), [owner,hero]=B[best].map(x=>x[0]);
  for(const p of g.ids) {
    if(g.ph!=="poll")break;
    assert.equal(view(p).ballot.length,n);
    for(const [i,pages] of view(p).ballot){
      assert(d.book(g,g.r,i).pages.every(([a])=>!a));
      pages.forEach(([,ok],j)=>{
        assert.equal(ok,B[i][j][0]!==p);
        if(!ok){act(p,"funny",[i,j]);assert(!(p in g.v));}
      });
    }
    if(p===miss||miss==="late")continue;
    if(n===4 && miss==="p1" && p===hero){
      act(p,"funny",[best,0]);
      continue;
    }
    if(p===owner||p===hero) {
      if((miss==="p1" || n===4) && p===owner) {
        act(p,"funny",[best,1]);
      }
      continue;
    }
    act(p,"funny",[best,1]);act(p,"funny",[best,2]);
    assert.deepEqual(g.ph==="poll"?g.v[p]:g.picks[p],[best,1]);assert.equal(view("tv").v[p],g.ph==="poll"?1:undefined);assert(!view("tv").picks);
    if(miss==="short")break;
  }
  if(g.ph==="poll") timeout(T);
  if(miss==="late")assert(g.short && !g.lose.length && !g.hero);
  else {
    assert.equal(g.by,owner);
    if(n===4&&miss==="p1"){
      assert.equal(g.page,2);assert.equal(g.scores[best][1],2);assert.equal(g.hero,B[best][g.page-1][0]);
    } else {assert.equal(g.hero,hero);assert.equal(g.page,2);}
    if(miss==="p1")assert.deepEqual(g.lose,[miss]);
    else {
      assert.equal(g.ph,"pick");const victim=g.ids.find(p=>p!==owner&&p!==hero);
      act(victim,"pick",owner);act(owner,"pick",hero);assert.equal(g.ph,"pick");
      act(owner,"pick",victim);assert.deepEqual(g.lose,[victim]);
    }
    assert.equal(T.P(g.hero).wins,1);assert.equal(T.P(g.hero).sips,0);
  }
  assert.equal(g.ph,"end");assert(clock-start<120000);
  assert(!view("p0").books && !d.book(g,g.r+1,0));
  B.forEach((b,i)=>assert.equal(d.book(g,g.r,i).pages,b));
}
{const T=table(5);timeout(T);assert(T.S.g.void && !T.S.g.lose.length);}
{const T=table(4);T.drop("p1",true,true);assert(T.S.g.void && !T.S.g.lose.length);}
console.log("以訛傳訛 PASS");

// 兩本各兩票，只有第二本的同一格拿到兩票。
{
  const T=table(4), g=T.S.g;
  const [a,b,c,e]=g.ids;
  const ink=[[0,9,20,20,70,60]];
  T.act(a,"text","恐龍",g.r);
  Object.assign(g,{ph:"poll",order:[0,1],books:[[[a,"恐龍"],[b,ink],[c,"蜥蜴"]],[[e,"珍奶"],[a,ink]]],v:{}});
  for(const [p,x] of [[a,[0,1]],[b,[0,2]],[c,[1,1]],[e,[1,1]]]) T.act(p,"funny",x,g.r);
  assert.equal(g.hero,a);assert.equal(g.winning,1);assert.equal(g.page,2);assert.equal(g.ties,1);
  T.act(e,"pick",b,g.r);assert.deepEqual(g.scores,[[0,1,1],[0,2]]);
  assert.deepEqual(T.viewFor(b).g.choice,[0,2]);assert(!T.viewFor("tv").g.choice);
}
