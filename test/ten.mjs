import { Table, freshState } from "../shared/engine.js";
import { makeCard, disposeProp } from "../js/models.js";
import assert from "node:assert/strict";
import { tagLayout, edgeMarks, freeTag, sprite, clearSprites } from "../js/fx.js";

for (const [W,H] of [[375,553],[553,375],[844,390],[640,280]]) {
  for (const [dx,dy] of [[1,0],[0,-1],[-1,1],[0,1],[-1,0]]) {
    const list = Array.from({length:9}, (_,i) => ({x:dx*(1000-i*40), y:dy*(1000-i*40), color:i}));
    list.push({x:0,y:0});
    const marks = edgeMarks(list,{x:0,y:0},0,0,1,W,H);
    assert.deepEqual(marks.map(q => q.color),[8,7,6]);
    marks.forEach(({x,y},i) => {
      const gap = Math.min(x,W-x,y,H-y);
      assert.ok(gap>=15 && gap<=25);
      for (const q of marks.slice(0,i)) assert.ok(Math.hypot(x-q.x,y-q.y)>=30);
    });
  }
}
// 鏡頭偏移，最近的人在右邊
assert.equal(edgeMarks([{x:-310,y:0},{x:400,y:0}],{x:200,y:0},0,0,1,553,375)[0].x>500,true);
const used = [{x:50,y:40,w:15,h:15}];
for (let i=0;i<10;i++) {
  const p = freeTag(used,375,300,50+60*(i%5),66,25,10,[-26,26,-52,52,78]);
  assert.ok(p);
  for (const q of used.slice(0,-1)) assert.ok(Math.abs(p.x-q.x)>=p.w+q.w || Math.abs(p.y-q.y)>=p.h+q.h);
}
assert.equal(freeTag(used,375,300,50,66,25,10,[-26,26]),undefined);
console.log("十人名牌和邊緣箭頭 PASS");

// 十人在線，房主先按、最後按、連按都能留在同一款
for (const k of ["bomb", "bottle"]) {
  const T = new Table(freshState("room"), { onEnd() {} }), S = T.S;
  let now = Date.now(); T.now = () => now;
  for (let i = 0; i < 10; i++) T.addPlayer("p" + i, "人" + i, [0, 0]);
  const act = (p, a, x) => T.act(p, a, x, S.g?.r);
  if(k==="bomb"){
    assert(!T.can(k)); assert(!act(S.host,"lob",k)); assert(!act(S.host,"start"));
    for(const id of T.ids.slice(6)) T.drop(id);
    assert.equal(T.ids.length,6);
  }
  act(S.host, "lob", k); act(S.host, "start");
  for (const last of [false, true]) {
    if (k === "bomb") act(S.host, "light");
    else {
      act(S.g.from, "spin");
      assert.equal(S.g.total,10);
      const targets=new Set();
      for(let j=1;j<10;j++){
        now=S.g.due; T.pump(); assert.equal(S.g.count,j);
        const p=S.g.t;assert(!targets.has(p));targets.add(p);act(p,"kind","ask"); act(p,"done");
        assert.equal(S.g.from,p); assert.equal(S.g.ph,"ready"); assert.equal(S.g.due-now,3000);
        act(T.next(p),"spin");assert.equal(S.g.ph,"ready");act(p,"spin");assert.equal(S.g.due-now,2400); assert.equal(S.g.ph,"spin"); assert.equal(T.P(p).wins,0);
      }
      assert(!targets.has(S.g.t));
    }
    now = S.g.due + 1; T.pump();
    if (k === "bottle") { act(S.g.t, "kind", "ask"); act(S.g.t, "drink");assert.equal(S.g.log.length,10);assert(!T.P(S.g.t).du.length); }
    assert.equal(S.g.ph, "end");
    const r = S.g.r, ids = T.ids.filter(i => i !== S.host);
    assert.equal(ids.length, k==="bomb"?5:9);
    assert.ok(T.can(k));
    {
      now += 1999;
      assert.equal(act(S.host, "next"), false);
      assert.ok(!S.g.rdy?.[S.host]);
      now++;
    }
    if (!last) { act(S.host, "next"); act(S.host, "next"); }
    for (const i of ids) act(i, "next");
    if (last) { assert.equal(S.g.ph, "end"); act(S.host, "next"); }
    T.act(S.host, "next", null, r);
    assert.equal(S.game, k);
    assert.equal(S.g.ph, k === "bomb" ? "set" : "ready");
  }
  act(S.host, "menu");
  assert.equal(S.game, null);
}
console.log("十人擋炸彈、六人炸彈與十人酒瓶續局 PASS");

const doc = globalThis.document;
try {
  globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (o, k) => o[k] ?? (() => {}) }) }) };
  const make = () => sprite("ten", 80, 60, () => {});
  for (let i = 0; i < 20; i++) {
    const a = make();
    assert.ok(a.width > 0);
    assert.equal(make(), a);
    clearSprites();
    assert.equal(a.width, 0);
  }
  const card = makeCard(), [face, back] = card.material;
  let freed = 0;
  const shared = () => assert.fail("牌背共用");
  back.map.addEventListener("dispose", shared);
  for (let i = 0; i < 52; i++) {
    card.userData.face(i);
    face.map.addEventListener("dispose", () => freed++);
  }
  disposeProp(card);
  back.map.removeEventListener("dispose", shared);
  assert.equal(freed, 52);
} finally { if (doc) globalThis.document = doc; else delete globalThis.document; }
console.log("同款重用、換款釋放圖像 PASS");

// 酒箱只開指定瓶蓋，不需要待機重畫。
const saved = { document: doc, addEventListener: globalThis.addEventListener, matchMedia: globalThis.matchMedia };
try {
  const noop = () => {}, ctx = () => new Proxy({
    globalAlpha: 1, measureText: () => ({ width: 40 }), createRadialGradient: () => ({ addColorStop: noop })
  }, { get: (o, k) => o[k] ?? noop });
  globalThis.document = { hidden: true, createElement: () => ({ getContext: ctx }) };
  globalThis.addEventListener = noop;
  globalThis.matchMedia = () => ({ matches: false });
  const { Stage } = await import("../js/stage.js");
  // 斷線退回首頁時，畫面更新會略過 3D。
  const lobby = Object.assign(Object.create(Stage.prototype), { mood:"plain", seat:new Map() });
  lobby.atmosphere(null,"lobby");
  lobby.lost = true;
  lobby.clearSeats();
  let late = false;
  lobby.atmosphere = () => { late = true; };
  await new Promise(done => setTimeout(done,950));
  assert.equal(late,false,"離席後不再建立店面");
  // 首頁轉向當下就要對齊，不能沿用上一個尺寸。
  const home = Object.create(Stage.prototype);
  home.setFrame({x:0,y:106,w:375,h:190}, true);
  assert.ok(home.frame.y > 106 && home.frame.h < 190);
  const tall = {x:0,y:179,w:390,h:300};
  home.setFrame(tall, true);
  assert.deepEqual(home.frame,tall);
  const stage = Object.assign(Object.create(Stage.prototype), { P: {}, t: 1, camTo: noop });
  stage._crate(o => o);
  assert.equal(stage.pickers.length, 12);
  assert.ok(!stage.tickProp);
  stage.openCap(11, false, true);
  assert.ok(!stage.pickers[11].userData.cap.visible);
  assert.ok(stage.pickers.slice(0,11).every(b => b.userData.cap.visible));
  stage.calm = true;
  stage.openCap(3, true, false);
  assert.ok(!stage.pickers[3].userData.cap.visible);
  disposeProp(stage.P.c);

  // 同一張起跑畫面，十輛車都還在，重畫不另建畫布。
  const { race2 } = await import("../js/raceview.js"), { FX } = await import("../js/fx.js");
  const order = Array.from({ length: 10 }, (_, i) => "p"+i), seen = new Set(), x = ctx();
  let paths = 0, canvases = 0;
  x.fill = x.stroke = () => paths++;
  document.createElement = () => { canvases++; return { getContext: ctx }; };
  const view = race2({ me: order[0], see: true, g: { order, cpu: {}, tms: {}, map: 0 },
    fx: new FX(), c: { raw: id => id }, on: noop, sess: { on: noop }, who: id => ({ draw: () => seen.add(id) }) });
  view.step(x, 1/60, 640, 360);
  const count = canvases;
  paths = 0; seen.clear();
  view.step(x, 1/60, 640, 360);
  assert.deepEqual(seen, new Set(order));
  assert.ok(paths < 120);
  assert.equal(canvases, count);
  view.end(); clearSprites();
} finally {
  for (const [k,v] of Object.entries(saved)) if (v === undefined) delete globalThis[k]; else globalThis[k] = v;
}
console.log("酒箱動靜切換、十人起跑重畫 PASS");

// 十人擠在同一區，次要名牌可收起，本人和瞄準對象保留。
for (const [W,H] of [[360,640],[375,553],[390,760],[844,390]]) {
  const layout = tagLayout(), cx=W/2, cy=H/2;
  let previous;
  for (let frame=0;frame<120;frame++) {
    const boxes = [{x:cx,y:cy,w:58,h:32}], visible=[];
    for (let i=0;i<10;i++) {
      const x=cx+(i%5-2)*19+Math.sin(frame*.12)*.4, y=cy+Math.floor(i/5)*24;
      const spot=layout(i,boxes,W,H,x,y,36,15,[-52,54,-88],i<2);
      if(i<2)assert.ok(spot);
      if(!spot)continue;
      assert.ok(spot.x>=spot.w && spot.x<=W-spot.w && spot.y>=spot.h && spot.y<=H-spot.h);
      for(const q of boxes.slice(0,-1))assert.ok(Math.abs(q.x-spot.x)>=q.w+spot.w || Math.abs(q.y-spot.y)>=q.h+spot.h);
      visible.push([i,Math.round(spot.x-x),Math.round(spot.y-y)]);
    }
    if(previous)assert.deepEqual(visible,previous);
    previous=visible;
  }
  const marks=edgeMarks([{x:900,y:0,color:0},{x:1100,y:0,color:1,priority:1}],{x:0,y:0},0,0,1,W,H,[{x:W-20,y:cy,w:20,h:18}]);
  assert.equal(marks[0].color,1);
  assert.ok(marks.every(p=>Math.abs(p.y-cy)>=33));
}
console.log("十人擁擠、名牌穩定與箭頭避讓 PASS");
