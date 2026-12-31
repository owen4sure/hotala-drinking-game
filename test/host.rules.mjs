// 房主規則：只有房主能選遊戲；下一局要大家都按了才開始；出去的人不擋路；技能與近戰範圍
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import * as A from "../shared/arena.js"; import * as N from "../shared/snake.js";
let clock = 1e12; Date.now = () => clock;
const table = (n, k = "minor") => { const T = new Table(freshState("room"), { onEnd() {} }); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "n" + i, [0, 0]); const h = T.S.host; T.act(h, "lob", k); T.act(h, "start"); return T; };
const finish = T => { T.ids.forEach((i, n) => T.act(i, "vote", n ? 1 : 0, T.S.g.r)); for (let i = 0; i < 9 && T.S.g.ph !== "end"; i++) { clock += 20000; T.pump(); } assert.equal(T.S.g.ph, "end"); };
{ const T = new Table(freshState("room"), { onEnd() {} }); for (let i = 0; i < 3; i++) T.addPlayer("p" + i, "n", [0, 0]); const g = T.ids.find(i => i !== T.S.host); T.act(g, "lob", "minor"); T.act(g, "start"); assert.ok(!T.S.g, "客人不能開遊戲"); }
{ const T = table(3); finish(T); const r = T.S.g.r, L = [...T.ids]; clock += 1999; assert.equal(T.act(L[0],"next",null,r),false); clock++; T.act(L[0], "next", null, r); assert.equal(T.S.g.ph, "end"); T.act(L[1], "next", null, r); T.act(L[1], "next", null, r); assert.equal(T.S.g.ph, "end", "同一人按兩次不能算兩個人"); T.act(L[2], "next", null, r); assert.notEqual(T.S.g.ph, "end", "都按了就開始"); }
{ const T = table(3); finish(T); const r = T.S.g.r, h = T.S.host; T.act(h, "next", "all", r); assert.equal(T.S.g.ph, "end", "太早不能硬開"); clock += 16000; const o = T.ids.find(i => i !== h); T.act(o, "next", "all", r); assert.equal(T.S.g.ph, "end", "客人不能硬開"); T.act(h, "next", "all", r); assert.notEqual(T.S.g.ph, "end"); }
{ const T = table(2, "liar"); T.S.g.ph = "end"; T.S.g.due = null; clock += 2000; const L = [...T.ids], r = T.S.g.r; T.act(L[0], "next", null, r); T.S.players.forEach(p => p.off = 1); assert.equal(T.ready(), false, "全部斷線不能自己開下一局"); T.S.players[0].off = 0; assert.equal(T.ready(), false, "剩一個人也不行"); }
{ const T = table(3, "brawl"); const o = T.ids.find(i => i !== T.S.host); T.act(o, "go", null, T.S.g.r); assert.equal(T.S.g.ph, "ready", "客人不能按開打"); T.act(T.S.host, "go", null, T.S.g.r); assert.equal(T.S.g.ph, "count"); }
{ const T = table(3, "deep"), o = T.ids.find(i => i !== T.S.host), v = T.S.g.lv; T.act(o, "lv", 3, T.S.g.r); assert.equal(T.S.g.lv, v, "客人不能改深度"); T.act(T.S.host, "lv", 3, T.S.g.r); assert.equal(T.S.g.lv, 3); }
// 技能：有冷卻、鍋蓋真的有擋、酒瓶補彈
const duel = (f, x) => { const w = A.newWorld([{ id: "a", f }, { id: "b", f: "chop" }], 0, 0); Object.assign(w.b.a, { x: 300, y: 1270, safe: 0 }); Object.assign(w.b.b, { x: 300 + x, y: 1270, safe: 0 }); return w; };
for (const f of A.FK) { const w = duel(f, 300); assert.equal(A.skill(w, "a", 0, 200), true); assert.equal(A.skill(w, "a", 0, 200), false, f + " 冷卻中不能再放"); assert.equal(A.skill(w, "a", NaN), false); }
{ const w = duel("bottle", 200); w.b.a.am = 0; A.skill(w, "a", 0, 200); assert.equal(w.b.a.am, 1); }
{ const w = duel("wok", 100), v = duel("wok", 100); A.skill(w, "a", 0); for (const q of [w, v]) A.swing(q, "b", Math.PI, 1, 200, 40, 0); assert.ok(A.HP - w.b.a.hp < (A.HP - v.b.a.hp) * .4, "鍋蓋有擋"); }
{ const R = A.FIGHTERS.wok.range; for (const [d, want] of [[R - 10, true], [R + A.R, false]]) { const w = duel("wok", d); w.b.b.safe = 0; A.swing(w, "a", 0, A.FIGHTERS.wok.arc, R, 33, 0); assert.equal(w.b.b.hp < A.HP, want, "鍋鏟距離 " + d); } }
// 斷線的人不會被排成第一個動作的；對抗賽可以中途直接結束、不頒獎；深聊中也能建議
{ const T = table(4, "soup"); T.S.g.ph = "end"; T.S.g.due = null; clock += 2000; const z = T.ids.find(i => i !== T.S.host); T.P(z).off = clock; const r = T.S.g.r; for (const i of T.ids) if (i !== z) T.act(i, "next", null, r); assert.notEqual(T.S.g.ph, "end"); assert.notEqual(T.S.g.t, z); assert.ok(T.P(z).on, "座位還在"); }
{ const T = new Table(freshState("room"), { onEnd() {} }); for (let i = 0; i < 4; i++) T.addPlayer("p" + i, "n", [0, 0]); const h = T.S.host; T.act(h, "cup", ["new"]); T.act(h, "cup", ["ready"]); T.act(h, "cup", ["go"]); assert.ok(T.S.game); T.S.cup.pt = [5, 0]; T.act(h, "cup", ["quit"]); assert.ok(!T.S.cup && !T.S.game && !T.S.cups?.length); }
{ const T = table(3, "deep"); T.act(T.ids[1], "wish", "soup"); assert.equal(T.S.wish[T.ids[1]], "soup"); }
// 酒蟲對撞一起縮短，同一格回場
for (const [la, lb, by, out] of [[13, 13, "a", 2], [13, 13, "b", 2], [14.6, 13, "b", 2]]) { const w = N.newPit(["a", "b", "c"]); w.food = []; for (const [i, x, h] of [["a", 830, 0], ["b", 862, Math.PI]]) Object.assign(w.s[i], { x, y: 850, hx: x, hy: 850, a: h, want: h, man: 1, rep: w.t, len: i === "a" ? la : lb, b: Array.from({ length: 13 }, (_, k) => [x - Math.cos(h) * 15 * (k + 1), 850]) }); N.crash(w, by, by === "a" ? "b" : "a", w.s[by].x, 850); N.stepPit(w, 1 / 30); assert.equal(["a", "b"].filter(i => !w.s[i].alive).length, out); assert.equal(w.s.a.t,w.s.b.t); assert.equal(w.s.a.len,Math.round(la/2)); assert.equal(w.s.b.len,Math.round(lb/2)); }
console.log("房主與技能規則 ok");

// 每人自己開局，最終快照逐人對帳。
{
  const {Live}=await import("../shared/live.js");
  const old=Date.now;
  let now=1e12;Date.now=()=>now;
  for(const k of ['snake','splash','dodge','tank','brawl']){
   const local=new Table(freshState("local"));
   for(let i=0;i<4;i++)local.addPlayer("p"+i,"玩家"+i);
   if(k==="dodge"){
     assert(local.can(k));
     local.addPlayer("p4","玩家4");
   }
   assert(!local.can(k));
   const T=new Table(freshState('solo'));for(let i=0;i<4;i++)T.addPlayer('p'+i,'玩家'+i,[0,0],i>0);
   T.act('p0','lob',k);T.act('p0','start');const g=T.S.g;if(k==='brawl')T.act('p0','go',null,g.r);now=g.due;T.pump();
   let last;const L=new Live(T,m=>last=m,()=>{});L.sync();clearInterval(L.tm);
   for(let t=0;t<(["tank","brawl"].includes(k)?1830:1500)&&L.w;t++){now+=34;L.loop();}
   assert.equal(g.ph,'end');assert.deepEqual(g.lose,g.void?[]:['p0']);
   for(const b of g.tab){const q=(last.s||last.b).find(p=>p[0]===b.id);assert.equal(last.s?q[9]:k==='splash'?last.sc[q[10]]:q[8],b.score??b.n??b.cap);}
   console.log(k,'練習電腦及本人終幀一致');
  }
  const w=N.newPit(['a','b','c'],id=>+(id==='c')),s=w.s.a;
  s.b=[[s.x,s.y]];w.s.b.b=[[s.x,s.y]];
  assert(!N.crash(w,'a','a',s.x,s.y));assert(!N.crash(w,'a','b',s.x,s.y));N.stepPit(w,1/30);assert(s.alive);
  console.log('酒蟲友軍與自己 PASS');
  Date.now=old;
}

// 桌遊的換手、關門與最後可見成績。
{
 const {GAMES,minBid,bidOk}=await import("../shared/games.js");
 const {Live}=await import("../shared/live.js");
 for (const k of ["gate","liar","timer","bowl","tug","dodge"]) for (const n of [2,3,4,5,10]) {
   const T=new Table(freshState("local"));
   for(let j=0;j<n;j++)T.addPlayer("p"+j,"甲"+j);
   assert.equal(T.act("p0","lob",k),n<=4);
   if(n>4)continue;
   T.act("p0","start"); const g=T.S.g, goals=new Set(), points={};
   let steps=0;
   while(g.ph!=="end"){
     assert(++steps<25);
     if(g.ph==="flip"){clock=g.due;T.pump();continue;}
     const id=g.t || T.ids.find(i=>!(i in g.v));
     clock+=20000;T.pump();assert(!g.due,k);
     T.act(id,"serve",null,g.r);assert(g.due>clock,k);
     if(k==="bowl")T.act(id,"keep",null,g.r);
     if(k==="gate")T.act(id,"stand","y",g.r);
     if(k==="liar"){
       if(g.bid)T.act(id,"catch",null,g.r);
       else T.act(id,"bid",[g.base,2],g.r);
     }
     if(k==="timer"){
       goals.add(g.goal);clock=g.due;T.pump();clock+=g.goal*10;T.act(id,"score",g.goal,g.r);
     }
     if(k==="dodge"){
       clock=g.due;T.pump();
       let last;
       const L=new Live(T,m=>last=m,()=>{});L.sync();clearInterval(L.tm);
       goals.add([L.w.b[id].x,L.w.b[id].y].join());
       for(let tick=0;tick<1500 && L.w;tick++){
         clock+=34;L.loop();
         if(L.w && tick===10)L.msg(id,{k:"f",a:L.w.b[id].a,rd:1,r:g.r});
       }
       assert(!L.w); points[id]=last.b.find(q=>q[0]===id)[8];
     }
     if(k==="tug"){
       let last;
       clock=g.due;T.pump();const L=new Live(T,m=>last=m,()=>{});L.sync();clearInterval(L.tm);
       for(let tick=0;tick<600 && L.w;tick++){
         clock+=34;L.loop();
         if(L.w && tick===36)L.msg(id,{k:"h",n:0,s:2});
       }
       assert(!L.w);points[id]=last.n[id];assert.equal(points[id],5);
     }
   }
   if(k==="timer" || k==="dodge")assert.equal(goals.size,n);
   if(k==="dodge")assert.deepEqual(Object.fromEntries(g.tab.map(b=>[b.id,b.score])),points);
   if(k==="tug")assert.deepEqual(g.taps,points);
 }
 for(const n of [2,3,4,6,10,12]){
   const T=table(n,"liar"),g=T.S.g;
   assert.equal(g.due-clock,15000);assert.equal(g.base,Math.ceil(n*5/4));
   assert.deepEqual(T.viewFor("tv").g.d,{});
   for(let j=0;j<7;j++){
     const p=g.t, f=2+j%5, n=minBid(g,f);
     for(let face=2;face<=6;face++){
       const min=minBid(g,face);assert(bidOk(g,min,face));assert(!bidOk(g,min-1,face));
     }
     T.act(p,"bid",[n,1],g.r);assert.equal(g.log.length,j);
     T.act(p,"bid",[n,f],g.r);assert.equal(g.log.length,j+1);
   }
   const [amount,f,by]=T.viewFor(g.t).g.bid;
   const eighth=g.t;
   T.act(eighth,"bid",[amount+1,f],g.r);assert.equal(g.log.length,8);
   T.act(g.t,"bid",[5*n+1,6],g.r);assert.equal(g.log.length,8);
   T.act(g.t,"catch",null,g.r);
   const end=T.viewFor("tv").g;
   assert.deepEqual(end.bid,[amount+1,f,eighth]);
   assert.equal(end.n,Object.values(end.d).flat().filter(v=>v===1||v===f).length);
   const next=T.next(end.log[0][0]);clock+=2000;for(const id of T.ids) T.act(id,"next",null,g.r);
   assert.equal(T.S.g.t,next);
   const h=T.S.g;T.act(h.t,"bid",[h.base,4],h.r);const late=h.t;
   clock+=14999;T.pump();assert.equal(h.ph,"bid");clock++;T.pump();assert.deepEqual(h.lose,[late]);
 }
 const targets=new Set();
 for(let j=0;j<100;j++){
   const T=table(3,"timer"),g=T.S.g;targets.add(g.goal);
   T.act("p0","score",g.goal,g.r);assert.deepEqual(g.v,{});
   clock=g.due;T.pump();assert.equal(g.due-clock,g.goal*10+3000);
   clock+=g.goal*10;T.act("p0","score",g.goal,g.r);
   clock+=20;T.act("p1","score",g.goal+2,g.r);
   const last=T.viewFor("p1").g.v.p1;
   assert.equal(last,g.goal+2);assert.equal(T.viewFor("p0").g.v.p1,1);
   clock=g.due;T.pump();assert.equal(g.tab[1][1],last);assert.equal(g.sum.p1,2);
   assert.deepEqual(g.lose,["p2"]);assert.equal(T.P("p1").sips,0);assert.equal(T.P("p2").sips,1);
 }
 assert.deepEqual([...targets].sort((a,b)=>a-b),[500,600,700,800,900,1000,1100,1200]);
 console.log("PASS 五款換手及限時，喊價與計時終幀");
}

// 練習選幾人，開局就幾人。倒數不能先走，最後一包停兩秒。
{
  const {Live}=await import("../shared/live.js");
  for (let n=2;n<=10;n++) {
    const T=new Table(freshState("solo"));
    for(let i=0;i<n;i++) T.addPlayer("p"+i,"客"+i,[0,0],i>0);
    T.act("p0","lob","brawl"); T.act("p0","start");
    const g=T.S.g;
    T.act("p0","go",null,g.r);
    assert.equal(g.due-clock,3500);
    const L=new Live(T,()=>{},()=>{});
    L.sync(); clearInterval(L.tm);
    const w=L.w, b=w.b.p0, pos=[b.x,b.y];
    assert.equal(Object.keys(w.b).length,n);
    for(let i=0;i<34;i++) {
      L.msg("p0",{k:"i",x:1,y:0,n:i+1});
      L.msg("p0",{k:"f",a:0,s:i+1});
      clock+=100; L.loop();
      assert.deepEqual([b.x,b.y,b.am,w.t],[...pos,A.AMMO,0]);
    }
    clock=g.due; T.pump(); L.sync();
    assert.equal(g.ph,"play");
    L.msg("p0",{k:"i",x:1,y:0,n:35});
    w.left=.1; clock+=100; L.loop();
    assert.equal(w.left,0);
    const final=[b.x,b.y,b.cap,b.am];
    for(let i=0;i<19;i++) {
      L.msg("p0",{k:"f",a:0,s:40+i});
      clock+=100; L.loop();
      assert.deepEqual([b.x,b.y,b.cap,b.am],final);
      assert.equal(g.ph,"play");
    }
    clock+=100; L.loop();
    assert.equal(g.ph,"end");
    L.stop();
  }
  console.log("亂鬥練習 2 到 10 人、倒數、停兩秒 PASS");
}
