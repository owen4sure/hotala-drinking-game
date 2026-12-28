// nice node test/night2.mjs
import assert from "node:assert/strict";
import { Table, freshState, PLANS, dishes, pace } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
Object.assign(globalThis, { addEventListener(){}, window:{}, document:{addEventListener(){}}, location:{search:"",hostname:"localhost",hash:""} });
const { cue, drinks } = await import("../js/host.js");
let now = 1e12, seed = 1217;
crypto.getRandomValues = a => {
  for (let i=0;i<a.length;i++) a[i] = seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
  return a;
};
Date.now = () => now;
const table = (n=6, mode="room", bot=false) => {
  const t = new Table(freshState(mode));
  for (let i=0;i<n;i++) t.addPlayer("p"+i,"客人"+i,[0,0],bot);
  t.S.host = "p0";
  return t;
};
const type = k => GAMES[k].live || k === "slide" ? "vs" : GAMES[k].f;
const T = table(6,"room",true), S = T.S, phases = new Set(), stories = [], water = [];
const keys = ["minor","far","stack","tray","never","bowl","wave","likely","know","order","bottle","bomb"];
// 每五分鐘開一局，含吃菜聊天時間。限定能用引擎電腦玩家跑到底的款式
for (let i=0;i<36;i++) {
  now = S.at+i*300000;
  const stage = pace(S); phases.add(stage);
  const choices = dishes(S, keys, now);
  const k = choices.sort((a,b) => (S.cnt[a]||0)-(S.cnt[b]||0))[0];
  if (S.lastDish) assert.notEqual(type(k), type(S.lastDish));
  if (stage >= 3) assert(["talk","wit"].includes(type(k)));
  for (let x=0;x<PLANS.length;x++) {
    const menu = T.menuFor(x);
    assert(menu.length);
    if (stage === 4) assert(menu.length <= 2);
    let prev;
    for (const [dish] of menu) {
      if (dish === "water") { prev = null; continue; }
      assert.notEqual(type(dish),prev); prev = type(dish);
      if (stage >= 3) assert(["talk","wit"].includes(prev));
    }
  }
  assert(T.act("p0","lob",k));
  const intro = cue(S)[1];
  assert((typeof intro === "function" ? intro() : intro).includes(GAMES[k].n));
  assert(T.act("p0","start"));
  for (let j=0;j<500 && S.g.ph !== "end";j++) {
    const at = T.dueAt();
    if (at === Infinity) T.act("p0",S.g.ph === "set" ? "light" : "go",null,S.g.r);
    else { now = Math.max(now,at); T.pump(); }
  }
  assert.equal(S.g.ph,"end",k);
  assert(now < S.at+(i+1)*300000);
  if (S.g.story) {
    assert(!stories.length || i-stories[stories.length-1]>=3);
    stories.push(i);
    if (S.g.story.includes("喝水")) water.push(i);
  }
  assert(!T.viewFor("p1").historyBook);
}
now=S.at+180*60000;
assert.equal(phases.size,5); assert(water.length>=3);
T.act("p0","bill"); assert(S.rcp.q); assert.match(cue(S)[1],/喝酒不開車/);
console.log("六人三小時",Object.values(S.cnt).reduce((x,y)=>x+y,0),"局，故事含提醒",stories.length,"次，喝水",water.length,"次");
const t=table(12), s=t.S;
assert.equal(t.act("p1","plan",1),false);
assert.equal(t.act("p1","lob","stack"),false);
function score(a,b) {
  t.begin("stack");
  s.g.v=Object.fromEntries(t.ids.map(id=>[id,id===a?9:id===b?1:3]));
  GAMES.stack.open(t,s.g);
}
score("p0","p1"); score("p0","p1"); score("p0","p1");
assert.match(s.g.story,/連贏 3 局/);
score("p1","p0"); assert.match(s.historyBook.star.line,/贏回來|連贏/);
now+=16000;
const r=s.g.r;
assert(!t.act("p1","next","all",r)); // 客人不能硬開
t.ids.slice(0,11).forEach(i=>t.act(i,"next",null,r));
assert.equal(s.g.ph,"end"); t.act("p11","next",null,r); assert.notEqual(s.g.ph,"end");
t.P("p0").sips=8; t.P("p1").dry=true;
t.drink(["p0","p1"],2); assert.deepEqual(s.sip.ns,{p0:1,p1:2});
assert.match(drinks(s,s.sip),/換水/);
assert(t.act("p0","owe",s.sip.id)); assert.equal(t.P("p0").owe,1);
t.end({lose:["p0","p1"], n:2}); assert.deepEqual(s.g.ns,{p0:1,p1:2});
t.finish();
const aw=s.rcp.aw;
assert.equal(new Set(aw.slice(0,12).map(a=>a[0])).size,12);
assert.deepEqual(aw.slice(0,12).map(a=>a[1]),s.players.map(p=>p.name));
assert.match(aw.find(a=>a[0]==="今晚宿敵")[2],/3 比 1/);
assert(aw.some(a=>a[0]==="今晚最經典"));
t.act("p0","fresh"); assert(!s.historyBook && !s.lastDish);
t.finish(); assert.deepEqual(s.rcp.aw,[]);
for (const mode of ["room","local","solo"]) for (const n of [3,6,10,12]) for (let x=0;x<3;x++) {
  const z=table(n,mode);
  z.act("p0","plan",x);
  let prev;
  for(let j=0;j<40 && z.S.plan;j++) {
    const k=z.S.lob;
    if (k==="water") { assert.match(cue(z.S)[1],/中場休息/); prev=null; z.act("p0","start"); }
    else { assert.notEqual(type(k),prev); prev=type(k); z.act("p0","skip"); }
  }
  assert(z.S.rcp);
}
console.log("PASS 合菜、連勝、宿敵、減量、準備、稱號、清桌");

// 由即時場地產生救援事件，確認結束前不進公開狀態
const {Live} = await import("../shared/live.js");
const SP = await import("../shared/splash.js");
const z=table(4);
z.act("p0","lob","splash"); z.act("p0","opt",2);
z.ids.forEach((id,i)=>z.act(id,"side",i%2));
z.act("p0","start");
now=z.S.g.due+1; z.pump();
const live=new Live(z,()=>{},()=>{});
try {
  live.sync();
  const w=live.w;
  w.grid.fill(0);
  const a=w.b.p0, b=w.b.p2;
  b.x=SP.X(71); b.y=SP.Y(71); b.bubble=5;
  a.x=b.x-42; a.y=b.y; a.mx=1;
  now+=34; live.loop();
  assert.equal(a.saves,1);
  assert.deepEqual(z.S.rescue,["p0","p2"]);
  assert(!z.viewFor("p3").rescue);
  live.done(SP.result(w));
  z.finish(); assert.match(z.S.rcp.aw.find(x=>x[0]==="今晚最經典")[2],/客人0 救回 客人2/);
} finally { live.stop(); }
console.log("PASS 水球救援事件與經典局");

// 換款給久沒上場的人，連玩仍照座次。只在連局時減量
{
  const z = table(4), s = z.S;
  for (let j=0;j<3;j++) {
    z.begin("stack");
    z.win(["p0","p1"]); z.drink(["p2"],2); z.end({lose:["p2"], n:2});
    assert.equal(s.g.n, j ? 1 : 2);
    assert.equal(z.P("p2").sips, j+2);
  }
  assert.equal(s.law.by,"p2");
  assert(z.act("p2","law",["set",0]));
  z.begin("know"); assert.equal(s.g.t,"p3");
  z.begin("wave"); assert.equal(s.g.t,"p3");
  assert(!("tg" in z.viewFor("p0").g));
  assert(!z.viewFor("p0").historyBook);
  z.begin("wave",s.g); assert.equal(s.g.t,"p0");
  z.end(); z.begin("stack"); assert.equal(z.amount("p2",2),2);
  z.P("p2").sips=8; assert.equal(z.amount("p2",2),1);
  assert.deepEqual(dishes({...s,lastDish:"far"},["spy","stack","chain"]),["stack"]);
  z.finish(); assert(s.rcp.q.includes(GAMES.wave.n));
}
console.log("PASS 連局減量、訂規矩、換主角、收尾與私密狀態");
// 畫家離席重選時，跳過還沒連回來的座位。
{
  const t = table(10), s = t.S;
  t.begin("draw");
  const a = s.g.t, b = t.next(a), c = t.next(b);
  t.lost(b); t.drop(a,false,true);
  assert.equal(s.g.t,c);
  t.addPlayer(b);
  assert(t.act(s.host,"host",b));
  assert.equal(s.host,b);
  assert.equal(s.g.t,c);
}
// 剩一人交分的無效局不應清掉先前的減量。
{
  const t = table(2), s = t.S;
  t.begin("gate");
  const id = s.g.t, other = t.next(id);
  t.act(id,"fold",null,s.g.r);
  t.begin("stack"); now += 3500; t.pump();
  t.lost(other); now += 8500; t.addPlayer(other);
  for (const i of t.ids) t.act(i,"score",10,s.g.r);
  assert.equal(s.g.void,"few");
  t.begin("stack");
  assert.equal(t.amount(id,2),1);
  assert.equal(s.historyBook.cold[other],1);
}

// 中途入座有選邊，結算及下一局都要算他。
{
  const t = table(9), s = t.S;
  t.begin("gate");
  t.addPlayer("p9","新來的",[0,0]);
  t.act("p9","dry",1);
  const g = s.g;
  for (const i of t.ids) if (i !== g.t) t.act(i,"stand","y",g.r);
  const rnd = t.rnd.bind(t);
  t.rnd = n => n === 52 ? (g.a + 13) % 52 : rnd(n);
  t.act(g.t,"shoot",1,g.r);
  now += 2600; t.pump();
  assert.equal(g.out,"post");
  assert.equal(t.P("p9").sips,2);
  assert(t.P("p9").dry);
  assert.equal(s.historyBook.cold.p9,1);
  t.begin("stack");
  t.drink(["p9"],2);
  assert.equal(t.P("p9").sips,3);
}
// 暫離跨過開局，只旁觀，不搶主角。
{
  const t = table(10), s = t.S;
  for (let j=0;j<3;j++) {
    t.begin("stack"); t.win(t.ids.slice(0,9)); t.end();
  }
  t.lost("p9");
  t.begin("gate");
  assert.notEqual(s.g.t,"p9");
  t.addPlayer("p9");
  assert(!t.ids.includes("p9"));
  t.act(s.g.t,"fold",null,s.g.r);
  assert.equal(s.historyBook.cold.p9,undefined);
  assert(!t.viewFor("p9").historyBook);
}
console.log("PASS 離席重選、暫離、重連、無效局與中途入座");
