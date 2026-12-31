import assert from "node:assert/strict";
import { GAMES } from "../shared/games.js";
import { Table, freshState } from "../shared/engine.js";
for (const [k, d] of Object.entries(GAMES)) {
  for (const lines of [d.how, d.localHow].filter(Boolean)) {
    assert.equal(lines.slice(0, 3).length, 3, k);
    for (const line of lines) assert.doesNotMatch(line, /[。.．]\s*$/, k + line);
  }
}
for (const k of "liar gate spy sneak sign gossip letter bottle haunt raid far stroke mine bomb king draw chain".split(" ")) {
  const d = GAMES[k];
  for (const how of [d.how, d.localHow].filter(Boolean)) {
    assert.ok(how.length > 0 && how.length <= 3, k);
    for (const line of how) assert.ok(line.trim() && [...line].length <= 15, k + line);
  }
}
const T = new Table(freshState("room"));
for (let i = 0; i < 10; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]);
T.act("p0", "lob", "liar"); T.act("p0", "start");
const g = T.S.g, a = g.t;
assert.deepEqual(Object.keys(T.viewFor(a).g.d), [a]);
assert.deepEqual(T.viewFor("tv").g.d, {});
assert.equal(g.base,17);
for (const x of [[17,1],[16,6]]) {
  T.act(a,"bid",x,g.r);
  assert.equal(g.bid,null);
  assert.equal(g.t,a);
}
T.act(a,"bid",[17,2],g.r);
assert.equal(g.wild,true);
assert.deepEqual(g.bid,[17,2,a]);
const b=g.t;
T.act(b,"bid",[17,2],g.r);
assert.equal(g.t,b);
T.act(b,"bid",[17,6],g.r);
assert.deepEqual(g.bid,[17,6,b]);
const next=g.t;
T.act(next,"bid",[17,5],g.r);
assert.equal(g.t,next);
T.act(next,"bid",[18,2],g.r);
assert.deepEqual(g.bid,[18,2,next]);
assert.equal(g.wild,true);
assert.equal(GAMES.liar.how[1],"別人喊太多，按抓就贏");
const bot = (n,f) => GAMES.liar.bot({rnd:m=>m===3?1:0},{...g,bid:[n,f,a],d:{[g.t]:[1,1,1,1,1]}},g.t).slice(0,2);
assert.deepEqual(bot(17,2),["bid",[17,3]]);
assert.deepEqual(bot(17,6),["bid",[18,2]]);
assert.deepEqual(bot(50,6),["catch",null]);
T.act(next, "catch", null, g.r);
assert.equal(g.ph, "bid");
const steal=T.next(g.t);
T.act(steal, "catch", null, g.r);
assert.equal(g.by,steal);
assert.equal(g.ph, "end");
assert.equal(T.S.sip.n, 1);
assert.equal(g.n, Object.values(g.d).flat().filter(x => x === 1 || x === 2).length);
T.begin("liar");
T.act(T.S.g.t,"bid",[17,6],T.S.g.r);
T.act(T.S.g.t,"catch",null,T.S.g.r);
assert.equal(T.S.g.n,Object.values(T.S.g.d).flat().filter(x=>x===1 || x===6).length);
{
  const seats=new Set();
  for(let j=0;j<10;j++){
    const hand=T.S.g;
    seats.add(hand.first);
    if(hand.ph!=="end"){
      T.act(hand.t,"bid",[50,6],hand.r);
      T.act(T.next(hand.t),"catch",null,hand.r);
      assert.equal(hand.ph,"end");
    }
    T.begin("liar",hand);
  }
  assert.equal(seats.size,10);
}
{
  const U=new Table(freshState("room"));
  for(let i=0;i<4;i++) U.addPlayer("q"+i,"隊員"+i,[0,0]);
  for(const action of [["new"],["ready"],["mode","duel"],["game","liar"],["go"]])
    assert(U.act("q0","cup",action));
  const h=U.S.g, by=h.t, watch=U.S.players.find(p=>!h.ids.includes(p.id)).id;
  assert.equal(h.ids.length,2);
  assert.deepEqual(U.viewFor(watch).g.d,{});
  U.act(by,"bid",[4,6],h.r);
  U.act(watch,"catch",null,h.r);
  U.drop(watch,true,true);
  assert.deepEqual(h.bid,[4,6,by]);
  assert.equal(h.ph,"bid");
  const late=h.t;
  U.now=()=>h.since+15000;
  U.pump();
  assert.deepEqual(h.lose,[late]);
  assert.equal(U.P(late).sips,1);
  assert.equal(U.S.cup.pt[0]+U.S.cup.pt[1],1);
}
console.log("三句規則、吹牛輪次與骰子保密通過");
// 舊版停在已移除的階段，恢復後仍在同一桌
for (const [game, patch, ph] of [
  ["king", { ph: "play", full: 28, deck: [12, 3] }, "king"],
  ["sneak", { mid0: ["guest","cam","thief"] }, "night"],
  ["raid", { ph: "pick", tot: {} }, "ask"],
  ["haunt", { ph: "count", cnt: {} }, "ask"],
  ["gate", { ph: "give", out: "in", side: {}, gates:null }, "bet"],
  ["far", { ph: "bet", no: { p0: 10, p1: 20 } }, "end"],
]) {
  T.begin(game);
  Object.assign(T.S.g, patch, { due: 0 });
  const room = new Table(JSON.parse(JSON.stringify(T.S)));
  room.pump();
  assert.equal(room.S.game, game);
  assert.equal(room.S.g.ph, ph, game);
  assert.equal(room.ids.length, 10);
  if (game === "sneak") assert.equal(room.S.g.mid0.length, 0);
  if (ph !== "end") assert.equal(room.P("p0").sips, T.P("p0").sips);
}

// 由靜音瀏覽器驗收呼叫，從別人先喊跨到自己的回合。
export async function checkLiarTouch(page,cdp) {
  const cup=page.locator(".myCup");
  const center=async(node,id)=>{
    const {x,y,width,height}=await node.boundingBox();
    return {id,x:x+width/2,y:y+height/2};
  };
  const send=(type,...touchPoints)=>cdp.send("Input.dispatchTouchEvent",{type:"touch"+type,touchPoints});
  const point=await center(cup,1), dice=page.locator(".handDice .die");
  await send("Start",point);
  await dice.first().waitFor({timeout:500});
  assert.equal(await dice.count(),5);
  const edge={...point,x:5};
  await send("Move",edge);
  await page.waitForSelector(".calls",{timeout:14000});
  await page.waitForTimeout(1050);
  assert.deepEqual(await center(cup,1),point);
  assert.equal(await dice.count(),5);
  const pick=page.locator(".calls button").last(), second=await center(pick,2);
  await send("Start",edge,second);
  await send("End",second);
  await page.waitForTimeout(100);
  assert.equal(await pick.getAttribute("aria-pressed"),"true");
  assert.equal(await dice.count(),5);
  await send("End");
  await dice.first().waitFor({state:"detached",timeout:500});
}
