// 疊蒸籠：真的畫面函式配真的裁判。時鐘跳動、連點、交分被退、慢線路、收籠後看得到誰最矮。
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
const noop=()=>{};
let clock=1.8e12;
Date.now=()=>clock;
const drawn=[];
const flat=new Proxy({fillText(s){drawn.push(String(s));},measureText:()=>({width:30}),getTransform:()=>({a:1})},{get:(o,k)=>o[k]??(()=>({addColorStop:noop})),set:()=>true});
Object.assign(globalThis,{window:globalThis,innerWidth:390,innerHeight:760,addEventListener:noop,removeEventListener:noop,Path2D:class{},
  document:{hidden:true,createElement:()=>({getContext:()=>flat})},matchMedia:()=>({matches:false}),localStorage:{getItem:()=>null}});
Object.defineProperty(globalThis,"performance",{value:{now:()=>clock-1.8e12},configurable:true});
const {stack}=await import("../js/arcade.js"),{Feedback,FX}=await import("../js/fx.js");
let bad=0;const check=(name,f)=>{try{f();console.log("PASS",name);}catch(e){bad++;console.log("FAIL",name,"｜",e.message.split("\n")[0]);}};

function table(n,ahead=0) {
  const T=new Table(freshState("room"));
  for(let i=0;i<n;i++) T.addPlayer("p"+i,"客"+i,[0,0]);
  T.act("p0","lob","stack");T.act("p0","start");
  clock=T.S.g.due;T.pump();
  const g=T.S.g,on={},words=[],mark={},acts=[],a={};
  const x=new Proxy({translate(X,y){if(y===0&&mark.top===undefined)mark.top=X;if(y===-45)mark.x=X;},fillText(s){words.push(String(s));},measureText:s=>({width:String(s).length*8}),getTransform:()=>({a:1})},
    {get:(o,k)=>o[k]??(()=>({addColorStop:noop})),set:()=>true});
  const env={fx:new FX(noop),feel:new Feedback(noop,false),me:"p0",g,seed:g.seed,pos:{},W:390,H:760,off:ahead,on:(k,f)=>on[k]=f,face:noop,moment:noop,
    el:{getBoundingClientRect:()=>({left:0,top:0})},live:()=>g.ph==="play",
    sess:{send:noop,on:(k,f)=>{on[k]=f;return noop;}},
    c:{S:T.S,raw:id=>T.P(id).name,act:(k,v)=>{acts.push(v);T.act("p0",k,v,g.r);}},
    elapsed:()=>Math.max(0,Math.min(env.limit(),(clock+env.off-g.since)/1000)),
    limit:()=>(g.stop-g.since)/1000,
    finish(v){if(a.sent)return;a.sent=1;if(!env.lose)env.c.act("score",env.moved?v:[v[0],g.seed,"idle",0]);}};
  const view=stack(env);
  const me={T,g,env,on,view,words,acts,mark,
    frame(ms=16){clock+=ms;env.raw=ms/1000;delete mark.top;delete mark.x;words.length=drawn.length=0;view.step(x,ms/1000,390,760);return mark.x;},
    tap(){on.pointerdown({preventDefault:noop,clientX:200,clientY:400});},
    align(){for(let i=0;i<900;i++){me.frame(4);if(Math.abs(mark.x-mark.top)<6)return;}assert.fail("等不到對齊");},
    drop(k){for(let i=0;i<k;i++){me.align();me.tap();}}};
  return me;
}
check("放好一籠，同一格又點到，不能用還沒畫出來的籠子判落空",()=>{
  const m=table(2);m.frame();m.align();m.tap();m.tap();
  assert.equal(m.view.score(),1);assert.equal(m.acts.length,0,"直接收籠了");
  m.frame();m.drop(3);assert.equal(m.view.score(),4);
});
check("放籠後時鐘校正往回跳，照樣能玩，裁判也收",()=>{
  const m=table(2,200);m.frame();m.align();m.tap();m.env.off=0;m.frame();
  for(let i=0;i<20;i++)m.frame();
  m.drop(4);const n=m.view.score();
  while(m.g.ph==="play"&&!m.acts.length)m.frame();
  assert.equal(n,m.view.score());assert.equal(m.g.v.p0,n);
});
check("時鐘往回跳的當下點一下，不會多出一層或當掉",()=>{
  const m=table(2,200);m.frame();m.align();m.tap();m.env.off=0;m.frame();m.tap();m.frame();
  assert.equal(m.view.score(),1);
});
check("時鐘校正前後，籠子每格照原速走，不瞬移",()=>{
  let worst=0;
  for(const to of [-200,-60,60,200]){
    const m=table(2);m.frame();m.drop(2);let a=m.frame(),b=m.frame(),v=Math.abs(b-a);
    for(let i=0;i<150;i++){
      if(i===40)m.env.off=to;
      const c=m.frame();
      worst=Math.max(worst,Math.abs(c-b)-v);b=c;
    }
  }
  assert.ok(worst<2,"多跳了 "+worst.toFixed(1)+" 點");
});
check("手機時鐘偏快被退件，會補交，不會變成沒操作",()=>{
  const m=table(2,350);m.frame();m.drop(5);
  for(let i=0;i<1400&&!("p0" in m.g.v)&&m.g.ph==="play";i++)m.frame();
  assert.equal(m.g.v.p0,5+0*m.acts.length);assert(!m.g.idle?.p0);
});
check("已入帳就不再重送",()=>{
  const m=table(3);m.frame();m.drop(1);m.frame();m.tap();
  for(let i=0;i<200;i++)m.frame();
  assert.equal(m.acts.length,1);
});
check("單程 600 毫秒，停表後才到的成績仍收",()=>{
  const m=table(3);m.env.lose=1;m.frame();m.drop(2);
  const v=[];const act=m.env.finish;m.env.finish=q=>{v.push(q);};
  while(!v.length)m.frame();
  clock=m.g.stop+620;m.T.pump();
  assert.equal(m.g.ph,"play","裁判已經收桌");
  m.T.act("p0","score",v[0],m.g.r);assert.equal(m.g.v.p0,2);
  clock=m.g.stop+1300;m.T.pump();assert.equal(m.g.ph,"end","也不能一直等");
});
check("自己收籠後，每一位的層數都看得到",()=>{
  const m=table(6);m.frame();m.drop(1);m.frame();m.tap();
  for(let i=1;i<6;i++)m.env.pos["p"+i]={d:[10+i,0,0,0,100,0],at:0};
  m.g.v.p1=11;m.frame();
  const all=[...m.words,...drawn].join("|");
  for(let i=1;i<6;i++)assert.ok(new RegExp("(^|\\|)"+(10+i)+" 層").test(all),"看不到客"+i+"："+all);
  assert.ok(/收籠/.test(all),"看不出誰收籠了");
});
check("縮短時間與交分界線沒變",()=>{
  const m=table(3);assert.equal(m.g.stop-m.g.since,GAMES.stack.limit-500);
  m.frame();clock=m.g.since+20;m.T.act("p1","score",[0,m.g.seed,[.01],10],m.g.r);
  assert.equal(m.g.stop-m.g.since,15000);
});
process.exit(bad?1:0);
