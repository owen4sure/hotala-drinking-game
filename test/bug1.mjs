// 同一描述連兩局都會破題，模擬仍要真的送出有效操作。
import assert from "node:assert/strict";
import {freshState} from "../shared/engine.js";
import {firstPlay,SimTable} from "./lib/play.mjs";
import {badSpy} from "../shared/games.js";
import {PAIRS} from "../shared/content.js";
let clock=1e12;
Date.now=()=>clock;
const T=new SimTable(freshState("room"));
for(let i=0;i<5;i++) T.addPlayer("p"+i,"玩家"+i,[0,0],true);
T.act("p0","lob","spy");
T.act("p0","start");
for(const pair of [["遲到","翹班"],["下雪","下冰雹"]]){
  const g=T.S.g;
  assert(pair.every(w=>badSpy(w,"下班經過市場看得到")));
  g.w=pair;
  clock=g.due; T.pump();
  assert.equal(g.ph,"talk");
  firstPlay(T);
  assert(g.v[g.od[0]] && !T.S.idleUntil);
  for(let i=0;i<5&&g.ph!=="end";i++){ assert(g.due>clock); clock=g.due; T.pump(); }
  assert.equal(g.ph,"end");
  assert.notEqual(g.void,"idle");
  clock+=2000;
  T.act("p0","next",null,g.r);
  assert.equal(T.S.g?.ph,"word");
}
for(const pair of PAIRS)for(const word of pair){
  const g=T.S.g;
  g.w=pair[g.spy.includes(g.od[0])?1:0]===word ? pair : [...pair].reverse();
  assert.equal(T.viewFor(g.od[0]).g.word,word);
  clock=g.due;T.pump();
  firstPlay(T);
  assert(g.v[g.od[0]],word);
  T.act("p0","lob","spy");
  T.act("p0","start");
}
console.log("臥底連兩局與全題庫描述通過",PAIRS.length*2);
