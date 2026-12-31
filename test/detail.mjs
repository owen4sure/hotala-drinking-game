import assert from "node:assert/strict";
import { DRAW } from "../shared/content.js";
import { subjects, doodle, sketch } from "../shared/sign.js";
import { Table, freshState } from "../shared/engine.js";
import { finishLine } from "../shared/award.js";

const shapes = new Set();
for (const w of subjects) {
  assert.ok(DRAW.includes(w), w);
  const drawing = doodle(w, () => .5);
  assert.deepEqual(sketch(drawing), drawing, w);
  assert.notDeepEqual(doodle(w, () => .1), drawing, w);
  shapes.add(JSON.stringify(drawing));
}
assert.ok(shapes.size >= 30);
console.log(shapes.size, "種圖案可交卷");

const T = new Table(freshState("room"));
for (let i=0;i<10;i++) T.addPlayer("p"+i,"玩家"+i);
assert(T.act("p0","lob","sign") && T.act("p0","start"));
const g=T.S.g;
for(const id of T.ids.slice(1)){
  const name="招牌"+id;
  assert(T.act(id,"text",name,g.r));
  assert.equal(T.viewFor(id).g.v[id],name);
  for(const other of ["p0","tv"]) assert.equal(T.viewFor(other).g.v[id],1);
}
assert.equal(Object.keys(g.v).length,9);
T.act("p0","text","本店",g.r);
for(const id of [...T.ids,"tv"]){
  const v=T.viewFor(id).g;
  assert(!v.orders && v.cards.every(c=>!("ids" in c)));
  assert.equal(v.cards.filter(c=>c.own).length,Number(id!=="tv"));
}
console.log("十人招牌只標自己");

// 走房間的畫筆收發，分組收件與換款清空。
import {registerHooks} from "node:module";
registerHooks({resolve:(s,c,next)=>s==="cloudflare:workers"?
  {url:"data:text/javascript,export class DurableObject{}",shortCircuit:true}:next(s,c)});
const {Room}=await import("../worker/index.js");
T.act("p0","menu"); assert(T.act("p0","lob","draw") && T.act("p0","start"));
const q=T.S.g;
assert.equal(q.rooms.length,1);
const sockets=T.ids.map(id=>({id,deserializeAttachment:()=>({id}),seen:[],send(m){this.seen.push(JSON.parse(m));}}));
const room=Object.assign(Object.create(Room.prototype),{T,ctx:{getWebSockets:()=>sockets},keepInk(){}});
for(const [group,r] of q.rooms.entries()){
  for(const id of [...T.ids,"tv"]){
    const v=T.viewFor(id);
    assert(!v.g.rooms && !v.lq.length);
    assert.equal(v.g.word===r.word,id===r.t);
  }
  const pen=sockets.find(s=>s.id===r.t);
  const send=m=>room.webSocketMessage(pen,JSON.stringify({t:"ink",canvas:q.canvas,...m}));
  const mark={h:0,w:14,p:[21,32,51,78]};
  await send({...mark,k:1}); await send({...mark,k:2});
  assert.equal(T.ink.length,2);
  for(const s of sockets){
    const seen=s.seen.splice(0);
    assert.deepEqual(seen.map(m=>m.k),s!==pen && r.ids.includes(s.id)?[1,2]:[]);
    assert(seen.every(m=>m.group===group && !JSON.stringify(m).includes(r.word)));
  }
  await send({c:"undo"});
  assert.deepEqual(T.ink.map(m=>m.k),[1]);
  await send({c:"clear"});assert.deepEqual(T.ink,[]);
  for(const s of sockets)s.seen=[];
  assert.deepEqual(new Set(r.ids),new Set(T.ids)); await send({...mark,k:3});
}
assert.equal(T.ink.length,1);T.act("p0","menu");assert.deepEqual(T.ink,[]);
console.log("畫筆分組、復原、換款清空 PASS");

for (const kind of ["splash","tank","slide"]) {
  const result = finishLine(kind,[{id:"甲",n:2},{id:"乙",n:2},{id:"丙",n:1}],"丙",ids=>ids.join("、"));
  assert.equal(result.tie,true);
  assert.match(result.text,/甲、乙並列第一/);
}
console.log("同分並列 PASS");
