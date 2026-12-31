import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { FULL,GOAL } from "../shared/sneak.js";
let clock=1e12; Date.now=()=>clock;
for(const mode of ["local","room","solo"])for(const n of [2,3,4,6,10,12]){
  const T=new Table(freshState(mode));
  for(let i=0;i<n;i++) T.addPlayer("p"+i,"玩家"+i,[0,0]);
  assert.equal(T.can("sneak"),mode==="room"&&n>=3);
}
for(const n of [3,4,5,6,8,10,12])for(const end of ["caught","escape","tie","idle","short","gone","silent"]){
  const T=new Table(freshState("room"));
  for(let i=0;i<n;i++)T.addPlayer("p"+i,"玩家"+i,[0,0]);
  T.begin("sneak");
  const g=T.S.g,t=g.ids.find(i=>g.card0[i]==="thief"),guests=g.ids.filter(i=>i!==t);
  const act=(p,a,x)=>T.act(p,a,x,g.r),tick=()=>{clock=g.due;T.pump();};
  assert.equal(g.due-clock,3000);assert.equal(GOAL,5);assert.equal(FULL,5);
  assert(guests.every(i=>g.card0[i]==="guest"));
  const secret=()=>{
    for(const p of [...T.ids,"tv"]){
      const v=T.viewFor(p).g;
      for(const k of ["card0","card","log","mid0","taps","info","drops","held","release","mine"])assert(!(k in v));
      assert.equal(v.me,g.peek?g.card0[p]||null:undefined);assert.equal(v.wine,g.wine);
    }
  };
  secret();tick();secret();assert.equal(g.endAt-clock,15000);
  if(end==="idle") act(guests[0],"hold");
  if(end!=="idle"){
    act(t,"lift");act(t,"hold");act(t,"hold");act(t,"cancel");act(t,"hold");assert(!g.drops.length);
    for(let j=0;j<5;j++){
      for(const i of guests){act(i,"hold");act(i,"lift");}
      if(j===4&&end==="short")break;
      const before=T.viewFor("tv").g;
      act(t,"lift");assert.equal(g.wine,5-j);
      assert.deepEqual(T.viewFor("tv").g,before);
      clock+=j?2000:120;act(t,"hold");secret();
      assert.equal(g.wine,4-j);
      assert.equal(T.viewFor("tv").g.wine,4-j);
      assert.equal(T.viewFor(t).g.progress,j+1);
      assert(guests.every(p=>!("progress" in T.viewFor(p).g)));
    }
  }
  if(!g.wine)assert.equal(g.due-clock,1000);
  if(g.ph==="night")tick();
  if(end==="idle"||end==="short"){
    assert.equal(g.ph,"end");assert.equal(g.wine,end==="idle"?5:1);
    assert.deepEqual(g.lose,[t]);assert.equal(T.P(t).sips,1);assert(g.short);continue;
  }
  assert.equal(g.ph,"vote");secret();assert.equal(g.due-clock,10000);
  act(t,"vote",t);assert(!Object.keys(g.v).length);clock++;
  if(end==="gone"){T.drop(t,false,true);assert.equal(g.how,"none");assert.deepEqual(g.lose,[]);continue;}
  for(const p of g.ids){
    if(end==="silent"&&p!==t)continue;
    const to=end==="tie"?T.next(p):end==="caught"&&p!==t?t:p===guests[0]?t:guests[0];
    act(p,"vote",to);
    if(g.ph!=="end"){secret();act(p,"vote",T.next(to));assert.equal(g.v[p],to);}
  }
  if(g.ph==="vote")tick();
  assert.equal(g.wine,0);
  assert.equal(g.how,end==="silent"?"none":end==="caught"?"caught":"escape");
  assert.deepEqual(g.lose,g.how==="none"?[]:g.how==="caught"?[t]:guests.filter(i=>g.votes[i]!==t));
  if(end==="silent")assert.deepEqual([...g.nap].sort(),guests.sort());
  for(const p of g.ids)assert.equal(T.P(p).sips,+(g.lose.includes(p)||!!g.nap?.includes(p)));
}

// 同一條連線依序送達，倒數跨界、轉向取消、重送都不可多扣。
for(const ms of [120,180,250,400,600,800]) for(const lag of [0,50,150,300]){
  const T=new Table(freshState("room"));
  for(const id of ["a","b","c","d"])T.addPlayer(id,id);
  T.begin("sneak");
  const g=T.S.g,p=T.ids.find(i=>g.card0[i]==="thief"),r=g.r;
  const send=(a,t)=>{clock=t;T.act(p,a,null,r);};
  send("hold",g.due-900+lag);clock=g.due;T.pump();
  for(let j=0;j<5;j++){
    if(j===2){send("cancel",clock+50);send("hold",clock+100);assert.equal(g.wine,3);}
    const up=clock+(j?2000:70);
    send("lift",up+lag);send("lift",clock);
    send("hold",Math.max(clock,up+ms));send("hold",clock);
    assert.equal(T.viewFor("tv").g.wine,4-j);
    assert(clock-up-ms<=300);
  }
  assert.equal(g.ph,"night");clock=g.due;T.pump();assert.equal(g.ph,"vote");
}

// 最後一人保留原倒數，漏投不會重複記帳。
for(const count of [0,3,4]){
  const T=new Table(freshState("room"));
  for(const p of ["a","b","c","d"]) T.addPlayer(p,p);
  T.begin("sneak");
  const g=T.S.g, thief=T.ids.find(p=>g.card0[p]==="thief");
  const tap=(p,a,x)=>T.act(p,a,x,g.r);
  tap(thief,"hold");clock=g.due;T.pump();
  const start=clock;
  for(let i=0;i<5;i++){
    tap(thief,"lift");tap(thief,"hold");assert.equal(g.wine,4-i);
    if(i<4)clock+=2000;
  }
  assert.equal(clock-start,8000);
  clock=g.due-1;T.pump();assert.equal(g.ph,"night");
  clock++;T.pump();clock+=500;
  for(const p of T.ids.slice(0,count)) tap(p,"vote",T.next(p));
  if(count===3) assert.equal(g.due-clock,9500);
  if(count===4) assert.equal(g.ph,"end");
  else {clock=g.due;T.pump();}
  assert.equal(g.ph,"end");
  for(const p of T.ids.slice(count)) assert.equal(T.P(p).sips,1);
  for(const p of T.ids) assert(T.P(p).sips<=1);
  for(const p of T.ids) assert(tap(p,"next","ready"));
  assert.equal(T.dueAt(),g.since+2000);
  clock+=1999;T.pump();assert.equal(T.S.g.ph,"end");
  clock++;T.pump();assert.equal(T.S.g.ph,"night");
}

// 一直亂點，只能扣第一格。
{
  const T=new Table(freshState("room"));
  for(const id of ["a","b","c"]) T.addPlayer(id,id);
  T.begin("sneak");
  const g=T.S.g,thief=T.ids.find(i=>g.card0[i]==="thief");
  const tap=a=>T.act(thief,a,null,g.r);
  tap("hold");clock=g.due;T.pump();
  for(let i=0;i<6;i++){
    tap("lift");tap("hold");assert.equal(g.wine,4);
    clock+=1999;
  }
  clock++;tap("lift");tap("hold");assert.equal(g.wine,3);
  clock=g.due;T.pump();assert.deepEqual(g.lose,[thief]);
}
