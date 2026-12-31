import { move } from "./lib/play.mjs";
import * as R from "../shared/race2.js";
import { finalRows, runText, crossing } from "../shared/games.js";
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { GAMES, runDistance, runCourse, runnerState, tapRun, advanceRun, runPos, runResult, runHint, jumpHeight } from "../shared/games.js";
import { podWidth,podRadius,rimRadius,onPlate, tower, basket, dropBasket, plateWidth, bugs, food, seatSeed } from "../shared/mini.js";
import { BEATS, newTug, hit } from "../shared/tug.js";

const keys = ["run", "stack", "roach", "catch", "tray", "order"];
for (const key of [...keys, "tank", "tug"]) {
  const t = new Table(freshState("room"));
  for (let i = 0; i < 10; i++) t.addPlayer("p" + i, "客" + i, [0, 0], false);
  t.S.host = "p0";
  t.act("p1", "lob", key);
  assert.notEqual(t.S.lob, key);
  t.act("p0", "lob", key);
  t.act("p0", "start");
  assert(t.S.idleUntil);
  const rounds = new Set();
  for (let j = 0; j < 3; j++) {
    const g = t.S.g; assert(t.S.idleUntil);
    assert.equal(g.ph, "count");
    rounds.add(key === "tank" ? g.map : key === "tug" ? g.seed : g.seed % 3);
    if (keys.includes(key)) {
      GAMES[key].tick(t, g);
      const [a, score, delay] = GAMES[key].bot(t, g, "p2");
      assert.equal(a, "score");
      assert(Number.isInteger(score) && score >= 0 && delay > 0);
      if(key==="run") for(const id of t.ids) move(t,id);
      for (const id of t.ids) t.act(id, "score", 1, g.r);
      if (key==="run") {
        assert.equal(g.ph,"play");
        assert.equal(delay,25000);
        const due=g.due;
        t.now=()=>due;
        t.pump();
      }
      assert.deepEqual(g.lose, []);
    } else { GAMES[key].tick(t, g); move(t); t.end({ lose: [] }); }
    t.S.g.since -= 3000; // 結算先停兩秒，按鈕才有作用
    for (const id of t.ids.slice(1)) t.act(id, "next", null, g.r);
    assert.equal(t.S.g.ph, "end");
    t.act("p0", "next", null, g.r);
  }
  assert.equal(rounds.size, 3, key);
}
assert(onPlate(0,-16,{}));
assert(!onPlate(0,-16.01,{}));
assert(onPlate(68,0,{}));
assert(!onPlate(68.01,0,{}));
assert(!onPlate(68,-1,{}));
assert(!onPlate(66,0,{kind:"chili"}));
assert(onPlate(66,9,{kind:"chili"}));
for(let seed=0;seed<100;seed++) {
  const late=food(seed).filter(b=>b.kind==="bean").map(b=>b.at+(520*.81+51-16)/(520*b.v));
  assert(late.some(t=>t>13 && t<14));
}
{
  const a = newTug(["甲"], ["乙"]);
  BEATS.forEach((time, i) => {
    a.t = time;
    assert(hit(a, "甲", i, 2));
    assert.equal(a.pos, -5);
    assert(hit(a, "乙", i, 2)); assert.equal(a.pos, 0);
  });
}
console.log("十人三局、接豆與等力拔河 PASS");

// 跑實際操作與逐格邏輯，只替換繪圖、時間與輸入裝置。
import vm from "node:vm";
import { tagLayout } from "../js/fx.js";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../js/arcade.js", import.meta.url), "utf8");
const part = src.slice(src.indexOf("function run(e)"), src.indexOf("// ═════ 拔河"));
function play(key, sequence = []) {
  const noop = () => {}, log = [], events = {}, sprites = [];
  const ctx = new Proxy({}, { get: () => noop });
  const fx = new Proxy({ off: () => [0, 0], pop: m => log.push(m) }, { get: (o, k) => o[k] || noop });
  const target=sequence[0]===.01;
  const f = vm.runInNewContext(part + "\n" + key, {
    runDistance, runCourse, runnerState, tapRun, advanceRun, runPos, runResult, runHint, jumpHeight, tower,basket,dropBasket,plateWidth,podWidth,podRadius,rimRadius,
    food:seed=>food(seed).map(b=>({...b,x:.5,kind:target?"chili":"bean"})),
    bugs:()=>[{at:.3,side:0,u:.5,v:.5,am:0,w:1,ph:0,sp:.4,kind:target?"cat":"bug"}],
    label:noop, here:()=>true, tagLayout, rival: () => noop, rng: () => () => sequence.length ? sequence.shift() : .5, onPlate, performance: { now: () => 0 },
    addEventListener: noop, removeEventListener: noop, sfx: noop, buzz: noop, rr: noop, ell: noop,
    rg: noop, lg: noop, shopWall: noop, shopBar: noop, sky: noop, kitchen: noop, kitchenTop: noop, board: noop,
    out: noop, txt: noop, head: noop, over: noop, INK: "", BODY: "", TAU: Math.PI * 2,
    clamp: (v, a, b) => Math.max(a, Math.min(v, b)), lerp: (a, b, t) => a + (b - a) * t,
    sprite: (name, W, H) => ({ name, W, H }), put: (x, s, a, b) => sprites.push([s.name, a, b])
  });
  let time=0;
  const game = f({ elapsed:()=>time/1000,limit:()=>20,fx, pos:{}, g: {ids:[],v:{},since:0}, seed: 3, W: 375, H: 553, c: { S: { players: [] }, sess: {}, ids: [], raw: i => i, act: noop },
    sess: {now:()=>time,send:noop,on:noop}, live: () => true, who: noop, face: noop, moment: noop, finish: n => log.push("end" + n), feel: ctx,
    el: { getBoundingClientRect: () => ({ left: 0, top: 0 }) }, on: (k, h) => events[k] = h });
  return { log, sprites, score: game.score,
    frames(n, hz = 60, width = 375, height = 553) { for (let i = 0; i < n; i++) { time+=1000/hz; sprites.length = 0; game.step(ctx, 1 / hz, width, height); } },
    slide() {
      events.pointerdown({pointerId:1,clientX:150,preventDefault:noop});
      events.pointermove({pointerId:1,clientX:210});
      events.pointerup({pointerId:1,clientX:150});
    },
    tap(clientX, clientY) { events.pointerdown({ clientX, clientY, preventDefault: noop }); } };
}
const run = play("run");
run.frames(80); run.tap(); run.frames(46);
assert(run.score() > 10);
const stack = play("stack", [.5, .5, 0, 0]);
stack.frames(65); stack.tap(); assert.equal(stack.score(), 1);
stack.frames(60); stack.tap(); stack.frames(2); stack.tap();
assert(stack.log.some(x => x.startsWith("end")));
// 橫拿時鞋尖擦過蟲身，按下的中心仍在蟲外。
for(let i=0;i<7;i++) {
  const side=play("roach");
  side.frames(45+i*6,60,844,390);
  const [,x,y]=side.sprites.find(s=>s[0]==="bug");
  side.tap(x,y+110); assert.equal(side.score(),0);
  side.tap(x,y+32); assert.equal(side.score(),1);
}
const roach = play("roach", [.2]);
roach.frames(45);
const bug = roach.sprites.find(s => s[0] === "bug");
roach.tap(bug[1], bug[2]); roach.tap(0, 0);
assert.equal(roach.score(), 1);

// 同一批食物全落在盤心，掉幀不能漏接。
const centered = hz => {
  const g = play("catchG");
  g.slide(); g.frames(hz * 20, hz, 390, 760);
  return g.score();
};
const smooth = centered(60);
assert.equal(smooth,food(3).length);
for (const hz of [15, 20, 24, 30, 120]) assert.equal(centered(hz), smooth);
for (const dx of [0, 90]) {
  const food = {};
  assert(!onPlate(dx, -19, food));
  assert.equal(onPlate(dx, 18, food), dx === 0);
}
const chili = play("catchG", [.01]);
chili.slide(); chili.frames(140);
const parked=play("catchG");
parked.tap(150,100); parked.frames(300);
assert.equal(parked.score(),0);
parked.slide(); assert.equal(parked.score(),0);
assert(chili.score() === 0 && chili.log.includes("好辣！"));
const kitty = play("roach", [.01, 0]);
kitty.frames(45);
kitty.tap(39,325);kitty.tap(39,325);assert.equal(kitty.log.filter(v=>v==="打到貓").length,1);
assert(kitty.score() === 0 && kitty.log.includes("打到貓"));

// 低幀率也要摔滿一秒，背景回來與逐格一致。
for (const hz of [20,30,60,120]) {
  const a=play("run"), b=play("run");
  a.frames(hz*2,hz); b.frames(hz*.9,hz); b.tap(); b.frames(hz/2,hz); b.tap(); b.frames(hz*.6,hz);
  assert.equal(a.score(),Math.floor(480*(2-.24)/50));
  assert.equal(b.score(),a.score());
  a.frames(hz*23,hz);
  assert.equal(a.score(),advanceRun(runnerState(3),25).n);
  assert(a.score()>b.score());
}
{
  const r=runnerState(3), at=r.road[0].at;
  advanceRun(r,at-.1); assert.equal(r.falls,0);
  advanceRun(r,at); assert.equal(r.falls,1);
  const end=r.start, d=r.d;
  advanceRun(r,end-.01); assert.equal(r.d,d);
  advanceRun(r,end+.01); assert(r.d>d);
  const j=runnerState(3);
  assert(tapRun(j,0)); assert(!tapRun(j,740/1120-.121)); assert(tapRun(j,740/1120-.12));
  assert.equal(j.jump,740/1120);
  assert.notDeepEqual(runCourse(3),runCourse(176));
  assert.deepEqual(runCourse(3),runCourse(3));
  assert.equal(runResult({seed:3,ids:["a"]},"a",true,[]).n,advanceRun(runnerState(3),15).n);
}
for (const k of ["run","slide","race2"]) {
  const T=new Table(freshState("room"));
  let now=1e12;
  T.now=()=>now;
  for (const id of ["a","b","c"]) T.addPlayer(id,id,[0,0]);
  T.act("a","lob",k);T.act("a","start");
  const g=T.S.g;
  if(k==="slide"){
    while(g.ph!=="end"){
      if(g.ph==="aim") {
        now=g.since+g.readyMs;
        for(const id of g.order) T.act(id,"throw",[0,0,850],g.r);
        assert.equal(g.shots.length,g.order.length);
      }
      now=T.dueAt();T.pump();
    }
  }else{
    now=g.due;T.pump();
    if(k==="run"){
      const o=runCourse(g.seed)[0];
      now+=o.at*1000;
      const due=g.since+25000;
      T.act("a","score",o.n,g.r);
      assert.equal(g.due,due);
      const tap=o.at-.33;
      runHint(T,g,"b",{course:g.seed,tap,d:[0]});
      runHint(T,g,"c",{course:g.seed,d:[0]});
      now=due-1; T.pump(); assert.equal(g.ph,"play");
      now=due;T.pump();assert.deepEqual(g.lose,["a","c"]);
      assert.equal(g.top.find(row=>row[0]==="b")[1],runResult(g,"b",false,[tap]).n);
    }else{
      move(T); const w=R.fromGame(g);
      while(!w.end){
        for(const b of w.list)R.bot(w,b.id,1/30);
        R.step(w,1/30);
      }
      const snap=R.snap(w);
      GAMES[k].over(T,g,R.result(w));
      for (const b of snap.b) assert.equal(b[23],g.tab.find(row=>row.id===b[0]).time);
    }
  }
  assert.equal(g.ph,"end");
  const last=finalRows(k,T.viewFor("b").g);
  assert.deepEqual(last,k==="run"?g.top.map(([id,n])=>({id,n})):g.tab);
}

// 同距離比摔倒，沒跳排最後。
for (const [falls,noJump,lose] of [
  [[2,3,3],{},["b","c"]], [[3,3,3],{},[]], [[3,2,1],{c:1},["c"]]
]) {
  const T=new Table(freshState("room"));
  let now=1e12;
  T.now=()=>now;
  for (const id of ["a","b","c"]) T.addPlayer(id,id);
  T.act("a","lob","run"); T.act("a","start");
  const g=T.S.g;
  now=g.due; T.pump(); move(T);
  g.falls={a:falls[0],b:falls[1],c:falls[2]};
  g.noJump=noJump;
  now+=22000;
  for (const id of g.ids) { T.act(id,"score",100,g.r); assert(!(id in g.v)); }
  g.v={a:100,b:100,c:noJump.c?90:100};
  T.act("a","open",null,g.r);
  assert.equal(g.ph,"play");
  now=g.due; T.pump();
  assert.deepEqual(g.lose,lose);
  for (const id of g.ids) assert.equal(T.P(id).sips,+lose.includes(id));
}
console.log("醉步計時、同距離、未起跳、並列、末格 PASS");

// 用練習桌實際推送的最後一格比對每一位，含所有電腦。
{
const wall=Date.now;
try {
let now=1e12;
Date.now=()=>now;
Object.assign(globalThis,{location:{hostname:'localhost',search:'?guest=測試'},addEventListener:()=>{}});
const {Here}=await import("../js/net.js");
for(const n of [2,3,4,6,10]){
 const s=new Here('solo',Array.from({length:n},(_,i)=>({id:'p'+i,name:'玩家'+i,av:[0,0],bot:!!i})));
 try{
 const pos={};
 s.on('pos',m=>pos[m.p]=m.d);
 s.act('lob','run');s.act('start');
 now=s.S.g.since+3400;s.T.pump();s.changed();
 const g=s.S.g;
 const r=runnerState(g.seed);
 let next=crossing(r)-.32,tap;
 for(let i=0;i<=25000;i+=20){
  now=g.since+i;
  const t=i/1000;
  if(t>=next&&t<25&&tapRun(r,t)){tap=t;next=Infinity}
  advanceRun(r,t);
  if(next===Infinity&&crossing(r)>t+.4)next=crossing(r)-.32;
  if(i%200===0||tap===t)s.send({t:'pos',d:runPos(r),tap,course:g.seed});
 }
 pos.p0=runPos(r);
 s.T.pump();s.changed();
 assert.equal(s.S.g.ph,"end");
 const rows=finalRows('run',s.S.g);
 assert.equal(rows.length,n);
 for(const row of rows){
  assert.equal(row.n,pos[row.id][0]);
  assert.equal(s.S.g.falls[row.id],pos[row.id][4]);
 }
 for(const row of rows) assert.equal(runText(s.S.g,row),pos[row.id][0]+" 公尺 · 摔 "+pos[row.id][4]+" 次");
 }finally{s.close()}
}
for(const k of ["stack","roach","bang","order","tray","catch","rush","react"]){
  for(const size of [2,3,4,6,10]){
    const players=Array.from({length:size},(_,i)=>({id:"p"+i,name:"客"+i,av:[0,0],bot:!!i}));
    const s=new Here("solo",players);
    try {
      s.act("lob",k);s.act("start");
      if(k==="react"){
        let last;
        for(let j=0;j<90 && s.S.g.ph!=="end";j++){
          const g=s.S.g;
          if(g.ph==="hit" && !(s.me in g.v)) s.act("slap",400);
          if(s.S.g.ph==="res") last={...s.S.g.pt};
          now=s.T.dueAt();s.T.pump();s.changed();
        }
        assert.equal(s.S.g.ph,"end");
        for(const [id,n] of s.S.g.top) assert.equal(n,last[id]);
      }else{
        now=s.T.S.g.due;s.T.pump();s.changed();
        const g=s.S.g,pos={};s.on("pos",m=>pos[m.p]=m.d[0]);
        now=g.stop;s.ghosts();
        const me=[0,g.seed,"idle",0];
        pos[s.me]=0;s.act("score",me);s.T.pump();s.changed();
        if(s.S.g.ph!=="end"){ now=s.T.S.g.due;s.T.pump();s.changed(); }
        assert.equal(s.S.g.ph,"end",k);
        for(const row of finalRows(k,s.S.g))assert.equal(row.n,pos[row.id],k+" "+row.id);
        assert.equal(s.S.g.top.length,size);
        assert.deepEqual(s.S.g.lose,["p0"],k);
      }
    }finally{s.close();}
    const local=new Table(freshState("local"));
    players.forEach(p=>local.addPlayer(p.id,p.name,p.av));
    const limit=4;
    assert.equal(local.can(k),size<=limit,k);
    if(size<=limit && k!=="react"){
      local.act("p0","lob",k);local.act("p0","start");
      assert.equal(new Set(local.ids.map(id=>seatSeed(local.S.g,id,true))).size,size);
      assert(!local.S.g.due);
      for(const id of local.ids){
        const seed=seatSeed(local.S.g,id,true),base=local.S.g.seed;
        if(k==="roach") assert.deepEqual(bugs(seed,base).map(b=>b.kind),bugs(base).map(b=>b.kind));
        if(k==="catch") assert.deepEqual(food(seed).map(b=>b.kind),food(base).map(b=>b.kind));
      }
    }
  }
}
// 最後一層若在截止後落下，不可趁收包寬限多算。
for(const k of ["stack","rush","tray"]){
  const s=new Here("solo",[{id:"a",name:"甲",av:[0,0]},{id:"b",name:"乙",av:[0,0],bot:true}]);
  try{
    s.act("lob",k);s.act("start");now=s.T.S.g.due;s.T.pump();s.changed();
    const g=s.T.S.g, plan=s.T.bw.b.a;
    const last=plan[3].find(r=>r[1]>0);
    assert(last);
    g.stop=g.since+last[0]-1;g.due=g.stop+500;
    now=g.stop;let frame;
    s.on("pos",m=>{if(m.p==="b")frame=m.d[0]});s.ghosts();
    now++;GAMES[k].act(s.T,g,"b","score",plan[1]);
    assert.equal(g.v.b,frame,k);
  }finally{s.close()}
}
// 每位都先等一分鐘再操作，前一棒的截止時間不可沿用。
for(const k of ["stack","roach","bang","order","tray","catch","rush"]){
  const count=4;
  const s=new Here("local",Array.from({length:count},(_,i)=>({id:"p"+i,name:"玩家"+i,av:[0,0]})));
  try{
    s.act("lob",k);s.act("start");
    for(let i=0;i<count;i++){
      const g=s.S.g,id="p"+i,seed=seatSeed(g,id,true);
      assert.equal(s.me,id,k);
      now+=60000;assert(!s.T.pump());assert.equal(g.ph,"play");
      let n=k==="tray"?12500:i+1, events="played",ms=GAMES[k].limit-500;
      if(k==="rush"){
        const plan=GAMES[k].bot(s.T,{seed,ph:"play",ids:[id],v:{}},id);
        n=plan[1];events=plan[4];ms=plan[2];
      }else if(k==="stack"){
        const w=tower(seed),b=basket(w,0);
        events=[-b.x/b.v];n=1;
      }
      now+=ms;
      s.act("score",[n,g.seed,events,ms]);
      assert.equal(s.T.S.g.v[id],n,k+" "+id);
    }
    assert.equal(s.S.g.ph,"end",k);
    assert.equal(s.S.g.top.length,count,k);
  }finally{s.close()}
}
console.log("八款五種人數的末格與結算、輪流人數 PASS");
const s=new Here('local',Array.from({length:4},(_,i)=>({id:'p'+i,name:'玩家'+i,av:[0,0]})));
try{
s.act('lob','run');s.act('start');
assert.equal(s.S.g,null);
assert.equal(s.T.can("run"),false);
const room=new Here("room",s.S.players);
try {
  room.me="p0";
  room.act("lob","run");room.act("start");
  const g=room.T.S.g;
  now=g.due;room.T.pump();
  assert.equal(g.due-now,25000);
  assert(room.T.S.idleUntil);
  now+=1300;
  for(const id of g.ids) runHint(room.T,g,id,{course:g.seed,tap:1.3,d:[0]});
  now=g.due;room.T.pump();
  for(const id of g.ids){
    const r=runResult(g,id,false,[1.3]);
    assert.equal(g.v[id],r.n);
  }
  assert.equal(g.ph,"end");assert.equal(g.top.length,4);
} finally {room.close();}
console.log('25 筆末格及四人分機 PASS');
}finally{s.close()}
} finally { Date.now=wall; }
}
// 同一路段早跳照常跑，擦邊只在落地後加速，重播不依賴畫格。
for (let seed=1;seed<=120;seed++) {
  const r=runnerState(seed),early=runnerState(seed),idle=runnerState(seed), taps=[];
  let previous=0, streak=0;
  while (crossing(r)<24.3) {
    const o=r.road[r.i], at=crossing(r);
    if (o.t==="sign") {
      advanceRun(r,at+.1); assert.equal(r.falls,0);
      streak=previous=0; continue;
    }
    const t=at-740/2240+(o.pair || 0)/960;
    assert(tapRun(r,t)); taps.push(t);
    const land=t+740/1120;
    advanceRun(r,land);
    assert.equal(r.falls,0);
    assert.equal(r.streak,++streak);
    assert(r.boost>=previous && r.boost>0);
    previous=r.boost;
    const before=r.d;
    advanceRun(r,land+.25);
    assert(Math.abs(r.d-before-120-r.boost)<1e-6);
    assert(crossing(r)-r.road[r.i].half/480>=land+.25);
  }
  while (crossing(early)<25) {
    const at=crossing(early);
    if (early.road[early.i].t!=="sign") tapRun(early,at-.17);
    advanceRun(early,at+.1);
  }
  for (const lead of [.15,.32]) {
    const fixed=runnerState(seed);
    while (crossing(fixed)<24.9) {
      const at=crossing(fixed);
      tapRun(fixed,at-lead);
      advanceRun(fixed,at+.1);
    }
    assert(fixed.falls>0);
  }
  assert(early.falls>0);
  assert(advanceRun(r,25).n>advanceRun(early,25).n);
  assert.deepEqual(runPos(r),runPos(runResult({seed},"a",false,taps)));
  while (crossing(idle)<25) {
    if (idle.road[idle.i].t==="sign") { advanceRun(idle,crossing(idle)+.1); assert.equal(idle.down,0); continue; }
    advanceRun(idle,crossing(idle));
    assert(idle.down>0);
    const gap=crossing(idle)-idle.road[idle.i].half/480-idle.start;
    if (idle.road[idle.i].tail) {
      const o=idle.road[idle.i];
      assert(gap>.35 && Math.abs(gap-(o.x-o.half-idle.base)/480)<1e-8);
    } else assert(gap>.5);
    const d=idle.d;
    const delta=Math.min(gap-.01,.5);advanceRun(idle,idle.start+delta);
    assert(Math.abs(idle.d-d-480*delta)<1e-6);
  }
}
console.log("醉步 120 條路線，連續準跳、落地衝刺、恢復、重播 PASS");
for (let seed=3;seed<40;seed++) {
  const tracks=[0,1,2,3].map(seat=>runCourse(seed,seat));
  assert.equal(new Set(tracks.map(t=>JSON.stringify(t))).size,4);
  for (let i=1;i<16;i+=4) {
    const group=t=>t.slice(i,i+4).map(o=>o.t).sort();
    for (const road of tracks) {
      assert.deepEqual(group(road),group(tracks[0]));
      assert(Math.abs(road[i+3].x-tracks[0][i+3].x)<1e-6);
    }
  }
}

for(const key of ["rush","catch"]) {
  const T=new Table(freshState("room"));
  for(const id of ["a","b"]) T.addPlayer(id,id,[0,0]);
  T.act("a","lob",key); T.act("a","start");
  move(T);
  T.judge({a:5,b:5},"分數最低");
  assert(T.S.g.scoreTie);
  assert.deepEqual(T.S.g.lose,[]);
}

// 交分與掉線結算都不可超過已出場的蟲數。
for(const ms of [0,3300,15000]) {
  const T=new Table(freshState("room"));
  for(const id of ["a","b","c","d"]) T.addPlayer(id,id);
  T.begin("roach");T.moved();
  const g=T.S.g;
  GAMES.roach.tick(T,g);
  T.now=()=>g.since+ms;
  const cap=bugs(g.seed).filter(b=>b.kind==="bug" && b.at*1000<ms).length;
  GAMES.roach.act(T,g,"a","score",[200,g.seed,"played",0]);
  T.hint={b:[g.seed,200,true]};
  GAMES.roach.freeze(T,g,"b");
  assert.equal(g.v.a,0);assert.equal(g.v.b,0);
  GAMES.roach.act(T,g,"c","score",[cap,g.seed,"played",0]);
  assert.equal(g.v.c,cap);
}
for(const k of ["roach","rush","stack","catch","bang","order","tray"]) {
  const T=new Table(freshState("room"));
  for(const id of ["a","b","c","d"]) T.addPlayer(id,id);
  T.begin(k); T.moved();
  const g=T.S.g;
  GAMES[k].tick(T,g);
  T.now=()=>g.since+14000;
  const scale=k==="tray"?100:1;
  Object.assign(g,{A:["a","b"],B:["c","d"],v:{a:9*scale,c:6*scale,d:6*scale}});
  T.hint={b:[g.seed,scale,true]};
  T.withdraw("b");
  assert.equal(g.v.b,0,k);
  assert.equal(g.winner,null,k);
  assert.deepEqual(g.lose,["b"]);
  assert.deepEqual(g.avg,[4.5,6]);
}

// 沒跳的距離不能替隊友得分，也不能把次低分拉去喝。
for (const team of [0,1]) {
  const t=new Table(freshState("room"));
  let now=1e12;
  t.now=()=>now;
  for(const id of ["a","b","c","d"]) t.addPlayer(id,id);
  t.act("a","lob","run"); t.act("a","opt",team); t.act("a","start");
  const g=t.S.g;
  t.act("a","touch",null,g.r); now=g.due; t.pump();
  const [a,b,c,d]=team ? [...g.A,...g.B] : g.ids;
  runHint(t,g,a,{course:g.seed,tap:0,d:[0]});
  g.v={[a]:249,[b]:210,[c]:221,[d]:212};
  g.noJump={[b]:1};
  now=g.due; t.pump();
  assert.deepEqual(g.top,[[a,249],[c,221],[d,212],[b,0]]);
  if(team) {assert.deepEqual(g.sc,[249,433]);assert.equal(g.winner,null);}
  assert.deepEqual(g.lose,[b]);
  t.act("a","menu");t.act("a","lob","run");
  assert.equal(t.opt,0);
}

// 第一籠落空不能奪走全桌前十五秒。
{
  const T=new Table(freshState("room")); let now=1e12; T.now=()=>now;
  for(const id of ["a","b","c"])T.addPlayer(id,id,[0,0]);
  T.act("a","lob","stack");T.act("a","start");
  const g=T.S.g;
  now=g.due; T.pump();
  now+=20;T.act("a","score",[0,g.seed,[.01],10],g.r);
  assert.equal(g.v.a,0);assert.equal(g.stop-g.since,15000);
}
