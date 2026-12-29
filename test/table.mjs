// 平面桌面、揭曉與換款。只驗資料和元件，排版另用手機視窗看。
import assert from "node:assert/strict";
const noop = () => {};
Object.assign(globalThis, {
  addEventListener: noop, getComputedStyle:()=>({getPropertyValue:()=>""}), window: {}, location: { hostname: "localhost", search: "" },
  document: { documentElement: { classList: { contains: k => k === "no3d" } }, createElement: () => ({ style: {}, getContext: () => null }) }
});
const { Stage, portraits } = await import("../js/stage.js");
const { drawCardFace } = await import("../js/models.js");
const { Gap, Res, SCENE } = await import("../js/play.js");

const pic = portraits({ ok: false });
const plates = [0,1,2,3].map(k => pic.dish(k));
assert.equal(new Set(plates).size, 4);
plates.forEach(url => assert.match(decodeURIComponent(url), /^data:image\/svg\+xml,<svg .*<ellipse.*<\/svg>$/s));
const rank = "A 2 3 4 5 6 7 8 9 10 J Q K".split(" ");
for (let i = 0; i < 52; i++) {
  const text = [], ctx = new Proxy({ fillText: t => text.push(t) }, { get: (x,k) => x[k] ?? noop });
  drawCardFace(ctx,i);
  assert.deepEqual(text,[rank[i%13],rank[i%13]]);
}
const ids = ["a","b","c","d","e","f"], c = { ids, me:"a", nm:i=>i, names:L=>L.join("、"), S:{}, g:{} };
const str = v => Array.isArray(v) ? v.map(str).join("") : v?.props ? str(v.props.children) : typeof v === "string" || typeof v === "number" ? String(v) : "";
c.g.lose = ids;
const title = Res({ c,n:3 });
assert.equal(str(title.props.children[0]), "全桌各喝三口"); // 全桌都喝就不再把名字列一遍
assert.ok(!str(title).includes(c.names(ids)));
c.g.ns = {a:1,b:1,c:2,d:2,e:2,f:2};
assert.ok(str(Res({c})).includes("c、d、e、f喝兩口，a、b喝一口"));

// 只沿著平面元件傳下本人的骰子，不讀對手手牌。
const render = v => v.type(v.props);
const desk = (game,g) => render(Gap({ c:{ ...c, g, S:{game} } }));
const flat = v => render(v.props.children[0].props.children);
const hand = [1,2,3,4,5];
const cup = flat(desk("liar", { k:1, d:{a:hand, get b(){ throw Error("讀取其他人的骰子"); }} }));
assert.deepEqual(cup.props.dice,hand);
const back = flat(desk("gate",{ ph:"bet",a:1,b:9,c:null }));
assert.deepEqual(back.props.children.map(x=>x.props.value),[1,null,9]);
const bottle = desk("bottle",{ph:"spin",t:"b",turns:4});
assert.equal(str(bottle.props.children[1]),"指到 b");
assert.equal(bottle.props.children[1].props.style,"animation-delay:3.9s");
const dish = render(flat(desk("sheep",{ph:"play",d:0,last:{p:"b",n:2,get c(){throw Error("菜還沒掀開");}}})));
assert.equal(str(dish).match(/待掀蓋/g).length,2);
const prop = Object.create(Stage.prototype);
let dealt = 0;
Object.assign(prop,{ ok:true, an:[], mode:"cup", P:{d:[]}, prop:{children:[]}, cupDice:()=>dealt++, cupOpen:noop, front:noop, _idle:noop });
SCENE.liar(prop,{d:{a:[2,3,4,5,6]},k:7},c,true);
prop.cue(1,noop);
prop.set("idle");
assert.equal(prop.an.length,0);
await new Promise(resolve=>setTimeout(resolve,85));
assert.equal(dealt,0);
let dice;
const dummy = { set:noop, P:{}, roll:d=>dice=d };
SCENE.bowl(dummy,{last:"a",c:{a:[1,1,2,4]},v:{a:[3,3,3,3]}});
assert.deepEqual(dice,[1,1,2,4]);
// 鏡頭貼近桌面時，坐在鏡頭前的人讓開；拉遠就回來，離線的人不會跟著冒出來。
const cam = Object.create(Stage.prototype), mk = (z,here=true) => ({ z,here,g:{visible:here} }), near = mk(3), far = mk(-3), gone = mk(3,false);
Object.assign(cam,{ cam:[0,0,1,1], yaw:0, seat:new Map([["a",near],["b",far],["c",gone]]), tid:"b", ring:{}, mark:{}, go:(d,f)=>{ f(.2,.2); f(1,1); return Promise.resolve(); } });
const see = () => [near,far,gone].map(s=>s.g.visible);
for (const n of ["cup","bowl","cards","king","crate","race","shop"]) { cam.camTo(n); assert.deepEqual(see(),[false,true,false],n); cam.camTo("table"); assert.deepEqual(see(),[true,true,false],n); }
console.log("PASS 手牌隔離、桌面圖案、52 張牌、多人結算、換款清理與碗內點數");
