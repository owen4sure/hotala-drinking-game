import assert from "node:assert/strict";
import { DRAW } from "../shared/content.js";
import { subjects, doodle, sketch, sign } from "../shared/sign.js";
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

const T = new Table(freshState("solo"));
for (let i = 0; i < 10; i++) T.addPlayer("p"+i, "玩家"+i, [0,0], i>0);
T.S.host = "p0";
T.act("p0", "lob", "sign");
T.act("p0", "start");
const g = T.S.g;
for (const id of T.ids.slice(1)) {
  const [a,x] = sign.bot(T,g,id);
  T.act(id,a,x,g.r);
  assert.deepEqual(T.viewFor(id).g.my,x);
  assert.equal(T.viewFor("p0").g.K,undefined);
  assert.equal(T.viewFor("tv").g.my,undefined);
}
assert.equal(Object.keys(g.K).length,9);
console.log("掛招牌九人交圖，其他人看不到");

globalThis.location = { hostname: "localhost", search: "?guest=甲" };
const { Here } = await import("../js/net.js");
const s = new Here("solo",T.S.players);
try {
  s.act("lob","draw");
  s.act("start");
  assert.equal(s.S.game,"draw");
  for (const md of [0,1,2]) {
    s.T.S.opt.draw = md;
    s.T.begin("draw",{t:"p0"});
    const q = s.T.S.g;
    assert.equal(q.t,"p1");
    assert.equal(s.T.viewFor("p0").g.w2,undefined);
    s.T.act(q.t,"word",0,q.r);
    for (const id of ["p0","p2","tv"]) {
      const v = s.T.viewFor(id);
      assert.equal(v.g.word,undefined);
      assert.equal(v.g.w2,undefined);
      assert.ok(v.g.tip.every(x=>!x));
      assert.deepEqual(v.lq,[]);
    }
    const seen = [];
    const off = s.on("ink",m=>seen.push(m));
    s.now = () => q.at;
    s.changed();
    assert.equal(seen.length,1);
    s.now = () => q.at+20000;
    s.changed();
    off();
    assert.ok(seen.length>1);
    assert.deepEqual(seen,s.ink);
    assert.equal(new Set(seen.map(m=>m.k)).size===1, md===2);
    for (const m of seen) {
      assert.equal(m.p.length%2,0);
      assert.ok(m.p.length<=400 && m.p.every(x=>x>=0 && x<=1000));
      assert.ok(!JSON.stringify(m).includes(q.word));
    }
    s.act("menu");
    assert.ok(!s.ink?.length);
  }
  s.T.begin("draw",{t:"p9"});
  const mine = s.T.S.g;
  assert.equal(mine.t, "p0");
  s.T.act("p0","word",0,mine.r);
  s.changed();
  const mark = {t:"ink", k:1, h:0, w:14, p:[21,32,51,78]};
  s.send(mark);
  s.send({...mark,k:2});
  s.send({t:"ink",c:"undo"});
  assert.deepEqual(s.ink,[mark]);
  s.send({t:"ink",c:"clear"});
  assert.deepEqual(s.ink,[]);
} finally { s.close(); }
console.log("電腦畫家三種模式逐筆畫，換款清空");

for (const kind of ["splash","tank","slide"]) {
  const result = finishLine(kind,[{id:"甲",n:2},{id:"乙",n:2},{id:"丙",n:1}],"丙",ids=>ids.join("、"));
  assert.equal(result.tie,true);
  assert.match(result.text,/甲、乙並列第一/);
}
console.log("同分並列 PASS");
