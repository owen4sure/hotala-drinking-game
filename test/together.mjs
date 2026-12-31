import assert from "node:assert/strict";
import { Table, freshState, dishes, PLANS, CUP } from "../shared/engine.js";
import { GAMES, has, runResult } from "../shared/games.js";
import { menu, catalogue } from "../shared/look.js";
assert.deepEqual(menu, Object.keys(GAMES));
assert.deepEqual(Object.keys(catalogue).sort(), Object.getOwnPropertyNames(GAMES).sort());
import {tower,basket,dropBasket} from "../shared/mini.js";
function stackPacket(g,n){
  const w=tower(g.seed), taps=[];
  for(let i=0;i<n;i++){
    basket(w,w.at);
    const t=w.at+220/w.speed;
    taps.push(t);dropBasket(w,t);
  }
  taps.push(w.at+.001);
  assert(w.at<19.99 && w.levels.length===n+1);
  return [n,g.seed,taps,0];
}
const T=new Table(freshState("room"));
for(let i=0;i<10;i++) T.addPlayer("p"+i,"客"+i,[0,0]);
T.S.host="p0";
for(const [k,name] of Object.entries({shout:"喊菜",wave:"心電感應",cipher:"暗號點菜"})){
  assert.equal(GAMES[k].n,name);
  assert(!Object.keys(GAMES).includes(k));
  assert(!has(k) && !T.can(k));
  assert(!T.act("p0","lob",k));
  assert(!T.act("p1","wish",k));
  assert(!T.act("p0","pack",{kind:k,items:["題"]}));
  assert(!T.begin(k));
  assert(!CUP.team.includes(k) && !CUP.duel.includes(k));
  assert(PLANS.every(x=>!x.p.some(row=>row[0]===k)));
  assert.deepEqual(dishes(T.S,[k],T.now()),[]);
}
for(const k of Object.keys(GAMES).filter(k=>GAMES[k].score)){
  T.act("p0","lob",k); T.act("p0","start");
  const g=T.S.g, act=(i,a,x)=>T.act(i,a,x,g.r);
  GAMES[k].tick(T,g);
  g.since -= k==="stack"?19000:10000;
  act("p0","score",[9,g.seed+1,1,1]);
  assert(!("p0" in g.v));
  const submit=(id,n,old)=>{
    if(old && ["rush","stack"].includes(k)) (T.hint ||= {})[id]=[g.seed,n];
    act(id,"score",old?n:k==="stack"?stackPacket(g,n):[n,g.seed,1,1]);
    if(k==="run"){assert(!(id in g.v)); (T.hint ||= {})[id]=[g.seed,n,[.3]];}
    else assert.equal(g.v[id],n,k+" "+id);
  };
  const top=k==="rush"?8:9; // 手忙腳亂共八關
  submit("p0",top,k==="rush");
  act("p0","zap","p2");
  act("p2","hot");
  T.ids.slice(1).forEach((p,i)=>submit(p,top-1,k==="rush" || k!=="tray" && i%2));
  if(k==="run") {
    assert.equal(g.ph,"play");
    assert(g.due>T.now());
    g.since-=15000;
    g.due=T.now();
    T.pump();
  }
  assert.equal(g.ph,"end");
  if(k==="run") assert(g.top.every(([id,n])=>n===runResult(g,id,false,[.3]).n));
  else {assert.deepEqual(g.top[0],["p0",top]);assert.equal(g.top[1][1],top-1);}
  assert(!g.links && !g.joins && !g.zl && !g.hl);
  assert.doesNotMatch(GAMES[k].how.join(""),/抹布|上家|下家|接棒|串門|漏接的|送辣椒/);
  T.act("p0","menu");
}
console.log("下架、舊名字、十人混版交分 PASS");

// 走實際房間收發，替換 Cloudflare 容器、儲存及連線。
import { registerHooks } from "node:module";
registerHooks({ resolve: (s,c,next) => s === "cloudflare:workers" ?
  { url: "data:text/javascript,export class DurableObject{}", shortCircuit: true } : next(s,c) });
const { Room } = await import("../worker/index.js");
// 忽略舊版加碼回覆，晚到或重送都不能改變本局。
for (const k of ["run", "roach", "catch", "stack", "tray"]) {
  for (const mixed of [false, true]) {
    const T = new Table(freshState("room"));
    let now = 1e12;
    T.now = () => now;
    for (let i = 0; i < 10; i++) T.addPlayer("p" + i, "人" + i, [0,0]);
    T.act(T.S.host, "lob", k);
    T.act(T.S.host, "start");
    const g = T.S.g, r = g.r;
    const server = Object.assign(Object.create(Room.prototype), { T, ctx:{getWebSockets:()=>[]} });
    const confirm = (id, round) => server.webSocketMessage({ deserializeAttachment: () => ({ id }) },
      JSON.stringify({ t: "finale", r: round }));
    for (const id of g.ids) await confirm(id, mixed && id === "p9" ? r+1 : r);
    await confirm("p0", r);
    now = g.due;
    T.pump();
    await confirm("p9", r);
    for (const id of g.ids) assert.equal(T.viewFor(id).g.finale, undefined);
    now += k==="stack"?15000:8000;
    for(const id of g.ids){
      const old=mixed && id==="p9";
      if(old && k==="stack") await server.webSocketMessage({deserializeAttachment:()=>({id})},JSON.stringify({t:"pos",d:[7]}));
      T.act(id,"score",old?7:k==="stack"?stackPacket(g,7):[k==="tray"?700:7,g.seed,0,0],g.r);
    }
    if (k === "run") {
      assert.equal(g.ph,"play");
      assert.equal(g.due,g.since+25000);
      now=g.due; T.pump();
    }
    assert.equal(g.ph, "end");
    assert.deepEqual(g.lose, []);
    assert.ok(g.top.every(([,n]) => n === (k==="run"?0:k==="tray"?700:7)));
  }
}
console.log("五款十人全新版、混版與延遲回覆 PASS");
