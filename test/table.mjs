// 平面桌面、揭曉與換款。只驗資料和元件，排版另用手機視窗看。
import assert from "node:assert/strict";
const noop = () => {};
Object.assign(globalThis, {
  addEventListener: noop, getComputedStyle:()=>({getPropertyValue:()=>""}), window: {}, location: { hostname: "localhost", search: "" },
  document: { documentElement: { classList: { contains: k => k === "no3d" } }, createElement: () => ({ style: {}, getContext: () => null }) }
});
const { Stage, portraits } = await import("../js/stage.js");
const { drawCardFace } = await import("../js/models.js");
const { Gap, Res, SCENE, RoundSummary } = await import("../js/play.js");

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
const ids = ["a","b","c","d","e","f"], c = { ids, me:"a", nm:i=>i, raw:i=>i, P:()=>null, names:L=>L.join("、"), S:{}, g:{} };
const str = v => Array.isArray(v) ? v.map(str).join("") : v?.props ? str(v.props.children) : typeof v === "string" || typeof v === "number" ? String(v) : "";
// 直接讀玩家第一眼看到的結算，不能只靠回顧補原因。
for (const [game,g,reason] of [
  ["tank",{forfeit:true,lose:["a"]},/中途離席/],
  ["minor",{tie:true,lose:["a","b"]},/同票.*抽籤/],
  ["likely",{first:"b",lose:["a"],totals:{a:2,b:2}},/同票.*b抽中免喝/],
  ["know",{allWrong:true,lose:["a"]},/換主角喝/],
  ["timer",{tab:[["a",0]],idleLoss:"idle",lose:["a"]},/沒按停/],
  ["tray",{top:[["a",10100],["b",10080]],lose:["b"]},/秒墊底/],
  ["tank",{lose:["b","c"]},/並列最後/],
  ["bowl",{void:true,lose:[]},/大家成績一樣/],
  ["bowl",{noPlay:true,void:true,lose:[]},/沒人留下有效成績/],
  ["mine",{log:[["cap","a",1,true,1]],lose:["a"]},/系統抽瓶/],
  ["far",{same:true,void:true,lose:[]},/同一個數字/],
  ["rush",{top:[["a",5],["b",5]],lose:["b"]},/完成較慢/],
  ["liar",{timeout:true,lose:["a"]},/沒在時間內出手/],
]) {
  const board=RoundSummary({c:{...c,S:{game},g}});
  assert.match(str(board),reason,game);
}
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
const {readFileSync} = await import("node:fs");
const {runInNewContext} = await import("node:vm");
const {html} = await import("../vendor/preact.js");
const {sibala} = await import("../shared/games.js");
const source = readFileSync(new URL("../js/play.js",import.meta.url),"utf8");
const {CupTable,Bowls} = runInNewContext(source.slice(source.indexOf("const pipText"),source.indexOf("function Spinner("))+"\n({CupTable,Bowls})", {html, useLeft:()=>8, useState:v=>[v,noop], sfx:noop, Die:"die", useEffect:noop, sibala});
const cup = CupTable({c:{ ...c, pose:noop, g:{ ids, t:"a", k:1, d:{a:hand, get b(){ throw Error("讀取其他人的骰子"); }} } }});
const masked=cup.props.children[2];
assert.deepEqual(masked.props.dice,hand);
assert(!str(masked).includes("1點"));
for (const held of [false,true]) {
  const show=runInNewContext("("+masked.type.toString()+")",{html,Die:"die",useState:()=>[held,noop],useRef:()=>({current:null}),useLayoutEffect:noop,K:[..."一二三四五六"]});
  const result=show({...masked.props,face:5});
  const [button,info]=result.props.children;
  assert.equal(str(button),"按住看骰子");
  if (held) {
    assert.deepEqual(Array.from(info.props.children[0].props.children,x=>x.props.f),hand);
    assert.match(str(info),/你有兩個五（含一）/);
  } else assert.equal(str(info),"一點萬用，放開就藏");
}
// 第二指抬起、按鈕失焦都不能藏起第一指按住的手牌。
{
  const events=new Map(), states=[];
  let cleanup;
  const target={
    addEventListener:(k,f)=>events.set(k,f),
    removeEventListener:(k,f)=>{assert.equal(events.get(k),f);events.delete(k);}
  };
  const show=runInNewContext("("+masked.type.toString()+")",{
    html,Die:"die",window:target,document:target,
    useState:()=>[false,v=>states.push(v)],useRef:()=>({current:null}),
    useLayoutEffect:f=>{cleanup=f();}
  });
  const button=show(masked.props).props.children[0].props;
  button.onPointerDown({pointerId:1});
  button.onBlur();
  events.get("pointerup")({pointerId:2});
  assert.deepEqual(states,[true]);
  events.get("pointerup")({pointerId:1});
  assert.deepEqual(states,[true,false]);
  button.onPointerDown({pointerId:3});
  events.get("pointercancel")({pointerId:3});
  assert.deepEqual(states,[true,false,true,false]);
  cleanup();
  assert.equal(events.size,0);
}
const back = flat(desk("gate",{ ph:"bet",a:1,b:9,c:null }));
assert.deepEqual(back.props.children.map(x=>x.props.value),[1,null,9]);
const bottle = desk("bottle",{ph:"spin",t:"b",turns:4});
assert.equal(str(bottle.props.children[1]),"指到 b");
assert.equal(bottle.props.children[1].props.style,"animation-delay:2.2s");
const {sheep}=await import("../js/sheepview.js");
const dish=sheep({...c,raw:String,sess:{},g:{ph:"check",step:"check",from:"b",t:"a",log:[],ids,i:0,
  get card(){throw Error("菜還沒掀開");}}});
assert.equal(dish.props.title,"b說「這盤是羊肉！」");
assert.match(str(dish),/你要吃下去，還是掀開看？吃掀/);
assert(!str(dish).includes("豬肉"));
const prop = Object.create(Stage.prototype);
let dealt = 0;
Object.assign(prop,{ ok:true, an:[], mode:"cup", P:{d:[]}, prop:{children:[]}, cupDice:()=>dealt++, cupOpen:noop, front:noop, _idle:noop });
prop.P.deal=setTimeout(prop.cupDice,50);
prop.cue(1,noop);
SCENE.liar(prop,{d:{a:[2,3,4,5,6]},k:7},c,true);
assert.equal(prop.mode,"idle");
assert.equal(prop.an.length,0);
await new Promise(resolve=>setTimeout(resolve,85));
assert.equal(dealt,0);
const bowl = Bowls({c:{ ...c, me:"a", raw:String, sess:{screen:true}, g:{ph:"throw",r:1,ids:["a","b"],c:{a:[1,1,2,4]},v:{},stopped:{},tries:{}} }});
const find = v => Array.isArray(v) ? v.map(find).find(Boolean) : v?.props && (v.props.d || find(v.props.children));
const dice = find(bowl);
assert.deepEqual(dice,[1,1,2,4]);
// 鏡頭貼近桌面時，坐在鏡頭前的人讓開；拉遠就回來，離線的人不會跟著冒出來。
const cam = Object.create(Stage.prototype), mk = (z,here=true) => ({ z,here,g:{visible:here} }), near = mk(3), far = mk(-3), gone = mk(3,false);
Object.assign(cam,{ cam:[0,0,1,1], yaw:0, seat:new Map([["a",near],["b",far],["c",gone]]), tid:"b", ring:{}, mark:{}, go:(d,f)=>{ f(.2,.2); f(1,1); return Promise.resolve(); } });
const see = () => [near,far,gone].map(s=>s.g.visible);
for (const n of ["cup","bowl","cards","king","crate","race","shop"]) { cam.camTo(n); assert.deepEqual(see(),[false,n!=="cards" && n!=="king",false],n); cam.camTo("table"); assert.deepEqual(see(),[true,true,false],n); }
// 國王直接切近景，骰杯仍依實際時間推近。
const kingCam = Object.assign(Object.create(Stage.prototype), {ok:true,an:[],cam:[.68,1.12,8.3,7.65],yaw:0,front:noop});
kingCam.camTo("king");
assert.equal(kingCam.an.length,0);
assert.deepEqual(kingCam.cam,[1.08,.32,2.45,1.85]);
kingCam.camTo("table");
kingCam.camTo("cup");
assert.ok(Number.isFinite(kingCam.an[0].at));
kingCam.an[0].f(1);
assert.ok(kingCam.cam[2] < 2.7);
// 十人橫拿的兩行名牌，調位後仍須互不交疊。
const { PerspectiveCamera } = await import("../vendor/three.js");
const { SIT } = await import("../js/person.js");
const seats = Array.from({length:10}, (_,i)=>{
  const angle=Math.PI/2-i*Math.PI/5;
  const position={x:SIT*Math.cos(angle),z:SIT*Math.sin(angle)};
  return [i,{g:{position,scale:{x:1}},el:{offsetWidth:62,offsetHeight:35,style:{}}}];
});
Object.assign(cam,{W:844,H:390,frame:{x:17,y:23,w:337,h:343},c:new PerspectiveCamera(32,1,.1,90),
  seat:new Map(seats),lb:{classList:{toggle:noop}},s:{fog:{}}});
cam.place();
cam.c.updateMatrixWorld();
cam.tags();
for(const [i,{tag:a}] of seats) {
  assert.ok(a.y>=a.top+a.h && a.y<=a.bottom-a.h);
  for(const [, {tag:b}] of seats.slice(i+1))
    assert.ok(Math.abs(a.x-b.x)>=a.w+b.w-1 || Math.abs(a.y-b.y)>=a.h+b.h-1);
}
console.log("PASS 手牌隔離、桌面圖案、52 張牌、多人結算、換款清理與碗內點數");
