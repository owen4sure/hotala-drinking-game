// 你畫我猜，尚未輪到的畫家離開，後續每輪都要能存回 JSON。
import assert from "node:assert/strict";
import {Table,freshState} from "../shared/engine.js";

let now=1e12;
Date.now=()=>now;
let T=new Table(freshState("room"));
for(let i=0;i<4;i++) T.addPlayer("p"+i,"玩家"+i,[0,0]);
T.act("p0","lob","draw");
T.act("p0","start");
const last=T.S.g.ids[3];
T.drop(last,false,true);
for(let i=0;i<3;i++){
  const g=T.S.g;
  assert.equal(g.ph,"draw");
  T.ink=[{w:8,p:[10,20,50,60]}];
  for(const p of T.ids) if(p!==g.t)
    T.act(p,"guess",T.viewFor(p).g.options.indexOf(g.rooms[0].word),g.r);
  assert.equal(g.ph,"recap");
  assert.equal(g.sc[last],0);
  assert(Object.values(g.sc).every(Number.isFinite));
  now=g.due;
  T=new Table(JSON.parse(JSON.stringify(T.S)));
  T.pump();
}
assert.equal(T.S.g.ph,"end");
console.log("你畫我猜換畫家後分數與存檔通過");
