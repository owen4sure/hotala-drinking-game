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
  assert(T.act("p0", "lob", "sheep"));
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
  assert.equal(T.S.g.ph, "play");
}

assert(!table(3-1).can("sheep"));
assert(!table(5,"local").can("sheep"));
{
  const T = mk(3);
  for (let i=0; i<10 && T.S.g.ph!=="end"; i++) time(T);
  assert.equal(T.S.g.void, "idle");
  assert(!T.S.sip && T.S.players.every(p => !p.sips && !p.wins && !p.rounds));
  next(T);
}
{
  const T = mk(3);
  assert(!act(T,"p0","touch"));
  act(T,"p0","serve",1);
  T.drop("p1",false,true);
  assert.equal(T.S.g.void,"few");
  assert(!T.S.sip && T.S.players.every(p => !p.sips && !p.wins));
}

import { sheep } from "../shared/sheep.js";
function privateView(T,p){
  const v=view(T,p);
  for(const key of ["h","cards","picks","card","miss"]) assert(!(key in v),key);
  assert.equal(v.served,undefined);
  return v;
}
for(let n=3;n<=12;n++){
  const T=mk(n),g=T.S.g, [a,b]=g.ids,charged=new Set();
  for(let round=1;round<=3;round++){
    assert.equal(g.round,round);
    assert.equal(g.due-clock,5000);
    for(const p of [...T.ids,"tv"]){
      const v=privateView(T,p);
      assert.deepEqual(v.mine,p==="tv"?undefined:[0,1]);
      assert.equal(v.meat,g.cards[p]);
      assert.equal(v.pitch,undefined);
    }
    for(const x of [[],[0],[0,1],9,"0",null]) act(T,a,"serve",x);
    assert.deepEqual(view(T,a).mine,[0,1]);
    const old=g.r,cards={...g.cards};
    for(let i=n-1;i>=0;i--){
      const p=g.ids[i];
      assert.equal(g.ph,"play");
      act(T,p,"serve",i%2);
      if(i){
        act(T,p,"serve",1-i%2);
        assert.deepEqual(view(T,p).mine,[]);
        assert.equal(g.h[p],i%2);
        assert.deepEqual(g.cards,cards);
      }
    }
    assert(!T.act(a,"serve",1,old));
    const r=g.r;
    for(const p of [...T.ids,"tv"]){
      const v=privateView(T,p);
      assert.equal(v.meat,undefined);
      assert.equal(v.pitch,p==="tv"?undefined:g.h[v.from]);
      if(p!=="tv") assert.equal(v.t,p);
    }
    for(let i=n-1;i>=0;i--){
      const x=g.ids[(i+1)%n];
      assert.equal(g.ph,"check");
      assert.equal(g.due-clock,6000);
      assert.equal(g.r,r);
      act(T,x,i<2?"flip":"eat");
      if(i){
        act(T,x,i<2?"eat":"flip");
        assert.equal(g.picks[x],i<2);
        assert.equal(privateView(T).log.length,(round-1)*n);
        assert(T.ids.every(id=>T.P(id).sips===0));
      }
    }
    assert(!T.act(b,"eat",null,r));
    assert.equal(g.ph,"show");
    assert.equal(g.due-clock,3000);
    for(let i=0;i<n;i++){
      const p=g.ids[i],x=g.ids[(i+1)%n],card=cards[p],flip=i<2;
      const lost=card?(flip?p:x):(flip?x:null);
      assert.deepEqual(view(T).log[(round-1)*n+i],{round,p,x,card,pitch:i%2,flip,lost,late:false,missed:false,repeat:charged.has(lost)});
      if(lost) charged.add(lost);
    }
    assert.equal(Object.values(g.points).reduce((a,b)=>a+b),round*n);
    assert(T.ids.every(id=>T.P(id).sips===0));
    assert.deepEqual(g.lose,[]);
    time(T);
  }
  assert.equal(g.ph,"end");
  assert.equal(g.log.length,3*n);
  const wins=T.ids.map(id=>g.log.filter(z=>(z.flip===!!z.card?z.x:z.p)===id).length);
  assert.deepEqual(T.ids.map(id=>g.points[id]),wins);
  const last=Math.max(...wins)===Math.min(...wins)?[]:T.ids.filter((id,i)=>wins[i]===Math.min(...wins));
  assert.deepEqual(g.lose,last);
  assert(T.ids.every(id=>T.P(id).sips===+last.includes(id)));
  next(T);
}
{
  const T=mk(3),g=T.S.g,[a,b,c]=g.ids;
  act(T,a,"serve",1);
  clock=g.due;
  act(T,c,"serve",0);
  assert.equal(g.ph,"check");
  assert(!T.S.sip);
  assert.equal(view(T,c).pitch,undefined);
  act(T,c,"eat");
  assert(!(c in g.picks));
  clock=g.due;
  act(T,b,"flip");
  assert.equal(g.ph,"show");
  assert(g.log[0].late&&!g.log[0].flip&&g.log[0].lost===b);
  assert(g.log[1].missed&&g.log[1].repeat);
  assert.deepEqual(Object.values(g.points),[0,0,0]);
  while(g.ph!=="end"){
    time(T);
    if(g.ph==="play"){
      for(const p of T.ids) act(T,p,"serve",0);
      for(const p of T.ids) act(T,p,"eat");
    }
  }
  assert(!T.P(b).wins&&!T.P(c).wins);
  assert.equal(T.P(b).sips,1);
  assert.equal(T.P(c).sips,1);
}
for(const n of [3,4]){
  const T=mk(n,"local"),g=T.S.g;
  for(let round=1;round<=3;round++){
    for(const p of T.ids) g.cards[p]=1;
    for(const phase of ["play","check"]){
      const done=new Set();
      for(let i=0;i<n;i++){
        const t=g.t,other=T.next(t);
        assert(!done.has(t));done.add(t);
        assert(!g.due&&!view(T,t).mine&&privateView(T,t).meat===undefined);
        act(T,other,"start");
        assert.equal(g.ph,"ready");
        act(T,t,"start");
        assert.equal(g.ph,phase);
        assert.equal(privateView(T,other).meat,undefined);
        if(phase==="play"){
          assert.equal(g.due-clock,5000);
          assert.deepEqual(view(T,t).mine,[0,1]);
          act(T,other,"serve",0);
          assert.equal(g.t,t);
          act(T,t,"serve",1);
        }else{
          assert.equal(g.due-clock,6000);
          assert.equal(view(T,t).pitch,1);
          assert.equal(view(T,t).meat,undefined);
          act(T,t,"flip");
        }
        if(i<n-1) assert.equal(g.ph,"ready");
      }
    }
    assert.equal(g.ph,"show");
    assert(T.ids.every(p=>T.P(p).sips===0));
    assert.equal(g.lose.length,0);
    assert(T.ids.every(p=>g.points[p]===round));
    time(T);
  }
  assert.equal(g.ph,"end");
  assert.deepEqual(g.lose,[]);
  assert(T.ids.every(p=>T.P(p).sips===0));
}
{
  const T=mk(3);
  T.addPlayer("late","晚到",[0,0]);
  assert(!view(T,"late").mine&&!act(T,"late","serve",1));
  T.drop("p1");
  assert.equal(T.S.g.void,"idle");
  next(T);
  assert(T.S.g.ids.includes("late")&&T.active(T.S.g.t));
}
{
  const T=mk(4),g=T.S.g,[a,b,c]=g.ids;
  g.cards[a]=g.cards[b]=1;
  for(const p of T.ids) act(T,p,"serve",1);
  act(T,b,"eat");
  assert.equal(T.P(b).sips,0);
  const due=g.due;
  T.lost(b);
  T.addPlayer(b);
  assert.equal(g.due,due);
  assert.equal(privateView(T,b).pitch,1);
  act(T,c,"flip");
  for(const p of T.ids.filter(id=>id!==b&&id!==c)) act(T,p,"eat");
  assert.equal(T.P(b).sips,0);
  assert(g.log.some(z=>z.lost===b));
  assert.deepEqual(g.lose,[]);
  assert.equal(g.log[1].repeat,true);
  T.drop(a,false,true);
  T.drop(c,false,true);
  assert.equal(g.void,"few");
  assert.equal(T.P(b).sips,0);
  assert(!view(T).h&&!("card" in view(T)));
}
for(const bluff of [false,true]){
  const T=mk(3),g=T.S.g,[a,b]=T.ids;
  for(let round=1;round<=3;round++){
    for(const p of T.ids) g.cards[p]=+(bluff&&p===a);
    for(const p of T.ids) act(T,p,"serve",0);
    for(const p of T.ids) act(T,p,"eat");
    time(T);
  }
  assert.deepEqual(g.leaders,bluff?[a]:[]);
  assert.deepEqual(g.lose,bluff?[b]:[]);
  assert.equal(T.P(a).wins,+bluff);
  assert.equal(T.P(b).sips,+bluff);
}
for(let z=0;z<600;z++){
  const n=3+z%10,T=mk(n),g=T.S.g;
  for(let k=0;k<9&&g.ph!=="end";k++){
    if(z%9===0&&k===2&&n>3) T.drop(g.t,false,true);
    if(g.ph==="show"){time(T);continue;}
    const r=g.r;
    for(const p of T.ids){
      const [a,x]=sheep.bot(T,g,p);
      act(T,p,a,x);
    }
    assert.notEqual(g.r,r);
  }
  assert.equal(g.ph,"end");
  assert(T.S.players.every(p=>p.sips<=1));
}
{
  const T=mk(4),[a,b,c,d]=T.ids;
  for(const even of [true,false]){
    const g=T.S.g;
    for(let i=0;i<3;i++){
      for(const id of T.ids) g.cards[id]=+(even || (i===0?id===d:id===a));
      for(const id of [a,b,c]) act(T,id,"serve",0);
      assert.deepEqual(view(T,a).waiting,[d]);
      act(T,d,"serve",0);
      for(const id of [a,b,c]) act(T,id,"eat");
      assert.deepEqual(view(T,b).waiting,[d]);
      act(T,d,"eat");
      time(T);
    }
    if(even){
      assert.deepEqual(g.lose,[]);
      assert(T.ids.every(id=>!T.P(id).sips));
      next(T);
    }else{
      assert.deepEqual(g.lose,[b]);
      assert.equal(T.P(a).sips,0);
      assert.equal(g.leaders.includes(a),true);
      assert(!g.story?.includes("上局落敗"));
    }
  }
}
