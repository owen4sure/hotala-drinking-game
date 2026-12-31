import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { Live } from "../shared/live.js";

let clock=1800000000000, seed;
Date.now=()=>clock;
Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
const noop=()=>{}, marks=[];

// 以全形字寬追蹤名字貼圖在主畫布的位置。
function canvas(){
  const c={}, stack=[];
  let sx=1,sy=1,x=0,y=0;
  const ctx=new Proxy({
    globalAlpha:1,
    save(){stack.push([sx,sy,x,y,this.globalAlpha,this.font]);},
    restore(){[sx,sy,x,y,this.globalAlpha,this.font]=stack.pop();},
    scale(a,b){sx*=a;sy*=b;},
    translate(a,b){x+=sx*a;y+=sy*b;},
    measureText(t){return {width:(parseFloat(/([.\d]+)px/.exec(this.font)?.[1])||12)*String(t).length};},
    fillText(t){c.text=t;c.widthText=this.measureText(t).width;},
    drawImage(s,a,b,w,h){
      if(!String(s.text).startsWith("台北") || !s.W) return;
      const u=x+sx*(a+w/2), half=s.widthText*sx*w/s.W/2;
      marks.push({name:s.text,left:u-half,right:u+half,y:y+sy*(b+h/2),alpha:this.globalAlpha});
    }
  },{get:(o,k)=>o[k]??(()=>ctx)});
  c.getContext=()=>ctx;
  return c;
}
Object.assign(globalThis,{
  window:globalThis,innerWidth:844,innerHeight:390,devicePixelRatio:1,performance:{now:Date.now},
  addEventListener:noop,removeEventListener:noop,Path2D:class{constructor(){return canvas().getContext();}},
  document:{hidden:true,createElement:canvas},matchMedia:()=>({matches:false}),localStorage:{getItem:()=>"1"}
});
const {FX,Feedback}=await import("../js/fx.js");
const {brawl,snake}=await import("../js/arcade.js");
const {tank}=await import("../js/tankview.js");
const {dodge}=await import("../js/dodgeview.js");
const {gun}=await import("../js/gunview.js");
const names=Array.from("甲乙丙丁戊己庚辛壬癸子丑",t=>"台北熱炒好朋友"+t);
const errors=[];
for(const [k,n,opt,W,H] of [
  ["brawl",7,0,760,390],["tank",7,0,553,375],["snake",4,0,760,390],
  ["gun",7,2,553,375],["gun",12,1,553,375],["dodge",2,0,360,640]
]){
  seed=94;
  const T=new Table(freshState("room")),S=T.S;
  for(let i=0;i<n;i++)T.addPlayer("p"+i,names[i],[0,0]);
  T.rnd=n=>Math.floor(n*Math.random());
  assert(T.act("p0","lob",k));
  assert(T.act("p0","opt",opt));
  assert(T.act("p0","start"));
  if(S.g.ph==="ready")assert(T.act("p0","go",null,S.g.r));
  const handlers={},on=(key,f)=>{handlers[key]=f;return noop;};
  const L=new Live(T,m=>handlers.w?.(m),noop);
  L.schedule=noop;
  clock=S.g.due;T.pump();L.sync();
  const see=k==="dodge";
  if(see) for(let j=1;j<=60;j++){
    for(const id of S.g.order)L.msg(id,{k:"i",x:0,y:1,n:j,rd:L.w.rd,r:S.g.r});
    clock+=34;L.loop();
  }
  const env={W,H,see,me:see?"watch":"p1",g:S.g,c:{S,raw:id=>T.P(id)?.name||id},
    feel:new Feedback(noop,true,noop),fx:new FX(noop),live:()=>!see,who:noop,on,
    sess:{on,live:noop,emit:noop,now:Date.now},el:{getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture:noop}};
  const view=({brawl,tank,gun,snake,dodge})[k](env),ctx=canvas().getContext();
  for(let j=0;j<4;j++){
    clock+=34;L.loop();marks.length=0;view.step(ctx,.034,W,H);
  }
  view.end?.();
  assert(marks.length,k);
  if(see)assert.equal(marks.length,n);
  for(const m of marks){
    if(m.left<0 || m.right>W) errors.push([k,W,m]);
  }
  if(k==="gun" && opt===1){
    const near=marks.filter(m=>(m.left<95 || m.right>W-95) && Math.abs(m.y-H+70)<36);
    // 鏡頭會把擋在按鍵下的人讓開，沒有名字在那裡也算過。
    if(near.some(m=>m.alpha>.35))errors.push(["槍戰控制軸",near]);
    assert(marks.some(m=>m.alpha===1));
  }
}
assert.deepEqual(errors,[]);
console.log("PASS 大亂鬥、坦克、酒蟲、躲避球、槍戰八字姓名邊界與三隊槍戰控制軸淡化");
