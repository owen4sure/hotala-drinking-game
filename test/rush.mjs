// 手忙腳亂：每一關都要過得了、時間夠、不會提早看到答案、跳時間也不會壞
import assert from "node:assert/strict";
import { newRush, tick, press, drag, lift, cur, live, flyAt, needle, cupAt, cell, tagAt, N, KINDS } from "../shared/rush.js";
// 照真人的節奏玩：看到口令以後過 lag 秒才動手，拖曳每秒 900 單位，連點每秒 7 下
function play(seed, lag, fps = 60, miss = false) {
  const w = newRush(seed), D = 1 / fps; let t = 0, st = null, k = -1, tap = 0;
  while (!w.over) {
    t += D; tick(w, t); if (w.over) break; const q = cur(w); if (q.i !== k) { k = q.i; st = null; tap = 0; }
    if (miss || !live(w) || t - q.at < lag) continue; const a = t - q.at;
    switch (q.k) {
      case "freeze": break;
      case "open": case "swipe": { if (!st) { st = [0, 40]; press(w, ...st); break; } const g = q.k === "open" ? 0 : q.dir, v = 900 * D; st = [st[0] + [0, v, 0, -v][g], st[1] + [-v, 0, v, 0][g]]; drag(w, ...st); break; }
      case "pour": if (!st) { st = 1; press(w, 0, 0); } else if (q.p >= (q.lo + q.hi) / 2) lift(w); break;
      case "fly": if (a > lag + .25) press(w, ...flyAt(q, a)); break;
      case "price": if (a > lag + .45) press(w, ...tagAt(q, q.want)); break;
      case "fan": if (t > tap) { tap = t + 1 / 7; press(w, 0, 0); } break;
      case "catch": { const c = cupAt(q, a), X = c[2] ? c[0] : 0; st ??= 0; st += Math.max(-900 * D, Math.min(900 * D, X - st)); if(!w.down) press(w,0,100); drag(w, st, 100); break; }
      case "count": if (t > tap) { tap = t + .3; press(w, ...q.xy[q.p]); } break;
      case "wipe": { st ??= [a, 0]; if (!w.down) press(w, q.cx, q.cy); else { const X = Math.sin((a - st[0]) * 11) * 95; drag(w, q.cx+(q.vertical?0:X), q.cy+(q.vertical?X:0)); } break; }
      case "odd": if (a > lag + .6) press(w, ...cell(q, q.want)); break;
      case "stop": if (Math.abs(needle(q, a) - q.c) < q.w * .6) press(w, 0, 0); break;
    }
  }
  return w;
}
const fail = {}, n = 400, S = [];
for (let s = 0; s < n; s++) {
  const w = newRush(s * 7919), K = w.T.map(q => q.k); assert.equal(N,8); assert(!K.includes("freeze")); assert.equal(K.length, N); assert.equal(new Set(K).size, N); assert.equal(new Set(K.slice(-3)).size, 3); K.forEach((k, i) => assert.notEqual(k, K[i - 1]));
  assert(w.len * 1000 < 23000, "太長 " + w.len); for (const q of w.T) { if (q.k === "count") assert.equal(q.xy.length, q.c); if (q.k === "price") assert.equal(new Set(q.n).size, q.n.length); }
  for (const q of play(s * 7919, .35).T) if (!q.ok) fail[q.k + (q.i >= 12 ? "尾" : "")] = (fail[q.k + (q.i >= 12 ? "尾" : "")] || 0) + 1;
  const z = play(s * 7919, .35); assert(z.score <= N); S.push(z.score);
  const lazy = play(s * 7919, 0, 60, true); assert.deepEqual(lazy.T.filter(q => q.ok).map(q => q.k).filter(k => k !== "freeze"), [], "沒動手也過關");
}
console.log("反應 0.35 秒的人過不了的關（四百局）", fail, "平均", S.reduce((a, b) => a + b) / n | 0);
for (const k in fail) assert(fail[k] / n < .06, k + " 太難 " + fail[k]);
// 同一套動作，30 格和 120 格的手機分數要差不多
let gap = 0; for (let s = 0; s < 60; s++) gap = Math.max(gap, Math.abs(play(s, .35, 30).score - play(s, .35, 120).score)); console.log("30 格和 120 格最多差", gap); assert(gap <= 2);
// 手機睡著二十秒再醒來：跳到對的關，中間算沒過
{ const w = newRush(5); tick(w, 3); tick(w, 23); const q = cur(w); assert(w.t >= q.at - .6 && w.t <= q.at + q.len + .6); tick(w, 500); assert(w.over); press(w, 0, 0); drag(w, 5, 5); lift(w); }
function withKind(seed,k){
  for(let i=0;i<100;i++){
    const w=newRush(seed+i*7919);
    if(w.T.some(q=>q.k===k))return w;
  }
  throw Error(k);
}
for (const k of ["fly", "open", "catch"]) {
  const w = withKind(42,k), q = w.T.find(q => q.k === k);
  w.i = q.i; w.t = q.at;
  assert(live(w));
  if (k === "fly") press(w, ...flyAt(q,0));
  else {
    press(w,0,0);
    drag(w,q.x1 || 0,-55);
    if (k === "catch") { assert.equal(q.hx,q.x1); tick(w,q.at + q.len * (q.go + .481)); }
  }
  assert.equal(w.score,1);
  tick(w,q.when + w.pause + .01);
  assert(w.over || live(w) && w.i === q.i+1);
}
console.log("手忙腳亂 PASS", newRush(1).len.toFixed(0) + " 秒");

// 只有碰到污漬才累計，不能靠按住到結束倒酒或原地點一下接杯。
import { replayRush, rushBot } from "../shared/rush.js";
for(let seed=0;seed<300;seed++){
  for(const k of ["wipe","catch","pour"]){
    const w=withKind(seed,k),q=w.T.find(q=>q.k===k);
    w.i=q.i; w.t=q.at;
    if(k==="wipe"){
      press(w,-100,130);
      for(let i=0;i<40;i++)drag(w,i%2?100:-100,130);
      assert.equal(q.p,0);
    }else if(k==="catch"){
      press(w,q.x1,150);lift(w);
    }else{
      tick(w,q.at+q.len-(q.lo+q.hi)/2/q.v);press(w,0,0);
    }
    tick(w,q.at+q.len);
    assert.equal(q.ok,false,k);
  }
  let state=seed;
  const plan=rushBot({rnd:n=>(state=Math.imul(state,1664525)+1013904223>>>0)%n},{seed});
  const replay=replayRush(seed,plan[4],plan[2]);
  assert(replay?.over && replay.score===plan[1],"電腦操作可重播 "+seed);
}
assert(!replayRush(5,[[2,1,1,1],[1,0,0,0]],100));
assert(!replayRush(5,[[2,1,NaN,1]],100));
assert(!replayRush(5,[[110,1,1,1]],100));

// 倒到滿出時，以碰線時刻換關，回放和逐格不可分岔。
for(let seed=1;seed<=100;seed++){
  const a=withKind(seed,"pour"), b=withKind(seed,"pour");
  const q=a.T.find(q=>q.k==="pour"), start=q.at+.05, end=q.at+q.len+.25;
  for(const w of [a,b]) { tick(w,start);press(w,0,0); }
  for(let t=start;t<end;t+=1/60)tick(a,t);
  tick(a,end);tick(b,end);
  assert.equal(a.i,b.i);
  assert(Math.abs(q.when-b.T[q.i].when)<1e-7);
}

for (const sign of [-1,1]) {
  const w=withKind(42,"catch"),q=w.T.find(q=>q.k==="catch");
  w.i=q.i; w.t=q.at;
  press(w,220*sign,100);
  assert.equal(q.hx,0);
  drag(w,110*sign,100);
  assert.equal(q.hx,-110*sign);
  drag(w,-180*sign,100);
  drag(w,-175*sign,100);
  assert.equal(q.hx,-135*sign);
  lift(w); press(w,0,0); drag(w,q.x1-q.hx,0); lift(w);
  tick(w,q.at+q.len*(q.go+.47)); assert.equal(q.ok,null);
  tick(w,q.at+q.len*(q.go+.481)); assert.equal(q.ok,true);
}
assert.equal(replayRush(1,[],1000).pause,.22);

// 同分先完成排前，單挑沿用相同順序。
import { Table, freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
import { status } from "../js/seen.js";
{
  const T=new Table(freshState("room"));
  for (const id of ["a","b"]) T.addPlayer(id,id,[0,0]);
  for(const cmd of [["new"],["ready"],["mode","duel"],["game","rush"],["go"]])
    assert(T.act("a","cup",cmd));
  const S=T.S, g=S.g, [a,b]=S.cup.pair;
  GAMES.rush.tick(T,g);
  T.moved();g.v[a]=6;g.times={[a]:15000};
  const api={current:{pos:{[b]:{d:[6]}}}};
  assert.match(status({S,g,me:a},api),/第 1 名/);
  g.v[b]=6;g.times[b]=15001;
  GAMES.rush.open(T,g);
  assert.deepEqual(g.lose,[b]);
  assert.deepEqual(g.top,[[a,6],[b,6]]);
  assert.deepEqual(S.cup.pt,[1,0]);
}
let fixed=0;
for(let seed=0;seed<500;seed++) {
  for (const kind of ["wipe","catch"]){
    const w=withKind(seed,kind),q=w.T.find(q=>q.k===kind);
    w.i=q.i;w.t=q.at;
    if(kind==="wipe"){
      press(w,q.cx,q.cy);
      for(let i=0;i<60;i++)drag(w,q.cx+(i%2?35:-35),q.cy);
      assert.equal(w.score,0);
    }else{
      press(w,0,0);drag(w,94*Math.sign(q.x1),0);
      tick(w,q.at+q.len);fixed+=w.score;
    }
  }
}
assert(fixed<350);
console.log("同分、單挑、短擦、固定接杯 PASS");

// 兩端各擦一次就過，只有來回擦同一端不算。
import { inBand } from "../shared/rush.js";
for(let seed=1;seed<=100;seed++){
  for(const first of [-1,1]){
    const w=withKind(seed,"wipe"), q=w.T.find(q=>q.k==="wipe");
    w.i=q.i;w.t=q.at;
    press(w,q.cx,q.cy);
    const wipe=n=>drag(w,q.cx+(q.vertical?0:n),q.cy+(q.vertical?n:0));
    wipe(first*60); wipe(first*75);
    assert.equal(q.p,1);assert.equal(q.ok,null);
    wipe(-first*60);
    assert.equal(q.ok,true);assert.equal(w.score,1);assert.equal(q.when,w.t);
  }
  for(const offset of [-.02,-.01,0,.01,.02]){
    const w=withKind(seed,"pour"),q=w.T.find(q=>q.k==="pour");
    w.i=q.i;w.t=q.at;press(w,0,0);
    tick(w,q.at+((offset>0?q.hi:q.lo)+offset)/q.v);
    assert.equal(inBand(q),Math.abs(offset)<=.01);
    lift(w);assert.equal(q.ok,inBand(q));
  }
  const w=withKind(seed,"fan"),q=w.T.find(q=>q.k==="fan");
  w.i=q.i;w.t=q.at;
  for(let i=1;i<=q.need;i++) {
    press(w,0,0);lift(w);
    assert.equal(q.p,i);assert.equal(q.ok,i===q.need?true:null);
  }
}
{
  const seed=Array.from({length:100},(_,i)=>i).find(i=>newRush(i).T.some(q=>q.k==="wipe"));
  const q=newRush(seed).T.find(q=>q.k==="wipe"),t=Math.ceil(q.at*1000);
  const moves=[[t,0,q.cx,q.cy],...[60,-60].map((n,i)=>[t+100*(i+1),1,q.cx+(q.vertical?0:n),q.cy+(q.vertical?n:0)])];
  for(const version of [0,1]){
    const w=replayRush(seed,[[0,2,N,version],...moves],t+210);
    assert.equal(w.score,version);
  }
}
{
  const T=new Table(freshState("room"));
  for(const id of ["a","b","c","d"]) T.addPlayer(id,id,[0,0]);
  T.begin("rush");T.moved();
  const g=T.S.g;
  GAMES.rush.tick(T,g);
  const plan=rushBot(T,g);
  T.now=()=>g.since+plan[2];
  GAMES.rush.act(T,g,"a","score",[plan[1],g.seed,plan[4],plan[2]]);
  assert.equal(g.v.a,plan[1]);assert(g.due<=T.now()+6700);
  Object.assign(g,{A:["a","b"],B:["c","d"],v:{a:7,b:5,c:6,d:6},times:{a:13000,b:14000,c:15000,d:16000}});
  GAMES.rush.open(T,g);
  assert.deepEqual(g.avg,[6,6]);assert.deepEqual(g.lose,[]);
}
console.log("擦兩端、綠帶、搧火、舊回放、收尾、分隊平手 PASS");

for(let seed=1;seed<=100;seed++){
  const w=withKind(seed,"wipe"),q=w.T.find(q=>q.k==="wipe");
  w.i=q.i;w.t=q.at;
  const point=n=>[q.cx+(q.vertical?0:n),q.cy+(q.vertical?n:0)];
  press(w,...point(-60));drag(w,...point(-60));lift(w);
  assert.equal(q.p,0);
  press(w,...point(-60));drag(w,...point(60));
  assert.equal(q.ok,true);
}
