import assert from "node:assert/strict";
import { Table, freshState } from "../../shared/engine.js";
import { move } from "../lib/play.mjs";
import { GAMES } from "../../shared/games.js";
import { crash, newPit, stepPit, snapPit, resultPit } from "../../shared/snake.js";
import { BEATS, newTug, hit, step, END } from "../../shared/tug.js";
import { Worm } from "../../js/sync.js";

const games = ["gun", "floor", "tag", "seat", "snake", "sumo", "tug"];
for (const key of games) {
  const d = GAMES[key];
  assert(d.how.length && d.how.length <= 3 && d.how.length === d.lead, key);
  for (const [i,s] of d.how.entries()) {
    if (key==="tag" && i===0) assert.equal(s,"滑動走，按傳直跑，碰到對手才傳炮");
    else assert([...s].length <= 15 && s.trim(), key + " " + s);
  }
}
for (const key of ["tag", "seat", "snake", "sumo", "floor"]) {
  for (const team of [false, true]) for (const all of [false, true]) {
    const ids=["a","b","c","d"], T=new Table(freshState("room"));
    for(const id of ids) T.addPlayer(id,id,[0,0]);
    T.begin(key);
    move(T);
    const state=T.S.g;
    if(team) Object.assign(state,{ A:ids.slice(0,2), B:ids.slice(2) });
    const rows=ids.map((id,i)=>{
      const out=Number(all || i<2), n=1-out;
      return {id,tm:team?Number(i>=2):i,out,rd:out?1:99,sits:n,misses:out,n,pt:n,ko:n,eaten:n};
    });
    GAMES[key].over(T,state,rows);
    const result=T.S.g;
    assert.deepEqual(ids.map(id=>T.P(id).sips),all?[0,0,0,0]:[1,1,0,0],key);
    assert.deepEqual(result.lose, all ? [] : ["a","b"], key);
  }
}
{
  const w = newTug(["a","b"],["c","d"]);
  assert.equal(BEATS.length,8);
  BEATS.forEach((t,i) => {
    w.t = t;
    assert(hit(w, "a", i, 2) && hit(w, "b", i, 2));
    assert.equal(w.pos, 5 * -(i + 1));
  });
  step(w, END - w.t - .05); assert.equal(w.win, null);
  step(w, .5); assert.equal(w.win, -1);
}
{
  const w = newPit(["a","b","c"]);
  w.s.a.x = 1699;
  stepPit(w,1/30);
  assert(!w.s.a.alive && resultPit(w).find(x => x.id === "a").pot);
  assert.equal(w.s.a.len,4);
  for(let i=1;i<60;i++) stepPit(w,1/30);
  assert(w.s.a.alive);
  assert.equal(snapPit(w).s[0].length, 10);
  const p = new Worm();
  p.sync(["a",850,850,0,1], 0);
  const body = [{id:"b",pts:[[770,881],[930,881]]}];
  assert.equal(p.touch(body,800,"a",10), null);
  p.y += 3;
  assert.equal(p.touch(body,800,"a",20).by, "b");
}
{
  const w = newPit(["a","b"]);
  Object.assign(w.s.a, { x: 1600, y: 850 });
  Object.assign(w.s.b, { x: 1550, y: 850, b: [[1550, 865]] });
  assert.equal(crash(w, "a", "pot", 1600, 850), false);
  assert.equal(crash(w, "a", "b", 1600, 850), false);
  assert.equal(crash(w, "a", "pot", 1637, 850), true);
}
console.log("七款規則、出局並列、拔河等力、酒蟲碰撞 PASS");
