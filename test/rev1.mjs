import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";

let clock=1800000000000;
Date.now=()=>clock;
const noop=()=>{}, ctx=new Proxy({measureText:()=>({width:32})},{get:(o,k)=>o[k] || (()=>ctx)});
Object.assign(globalThis,{
  window:globalThis,innerWidth:844,innerHeight:390,devicePixelRatio:1,addEventListener:noop,removeEventListener:noop,Path2D:class{constructor(){return ctx;}},
  document:{hidden:true,createElement:()=>({getContext:()=>ctx})},
  matchMedia:()=>({matches:false}),localStorage:{getItem:()=>"1"}
});
const {slide}=await import("../js/slideview.js");

function table(k,n) {
  const T=new Table(freshState("room"));
  for(let i=0;i<n;i++) T.addPlayer("p"+i,"客"+i,[0,0]);
  assert(T.act("p0","lob",k));
  assert(T.act("p0","start"));
  return T;
}

for(const fault of ["掉包","早到","正常"]) {
  const T=table("slide",4), g=T.S.g, handlers={}, sent=[];
  const env={
    me:"p0",fx:{calm:true},el:{getBoundingClientRect:()=>({left:0,top:0})},
    sess:{now:()=>clock+(fault==="早到"?180:0)},
    on:(k,f)=>handlers[k]=f,live:()=>env.g.ph==="aim" && !env.g.sent,
    c:{S:T.S,raw:id=>T.P(id).name,act(a,x){
      sent.push(x);
      if(fault!=="掉包" || sent.length>1) T.act("p0",a,x,env.g.r);
    }}
  };
  const draw=()=>{env.g=T.viewFor("p0").g; view.step(ctx,.016,844,390);};
  env.g=T.viewFor("p0").g;
  const view=slide(env);
  clock=g.since+g.readyMs+(fault==="早到"?-160:10);
  draw();
  const finger={button:0,pointerId:1,clientX:500,clientY:315,timeStamp:0,preventDefault:noop};
  handlers.pointerdown(finger);
  clock+=80;
  handlers.pointerup({...finger,clientY:225,timeStamp:80});
  assert.equal(sent.length,1);
  for(let i=0;i<40;i++){ clock+=100; draw(); }
  assert.equal(env.g.sent,true,fault+"，裁判漏記滑酒杯");
  assert.equal(sent.length,fault==="正常"?1:2);
  assert.deepEqual(sent[0],g.v.p0);
  assert.deepEqual(T.viewFor("p1").g.v,{});
  clock=g.due; T.pump();
  assert.deepEqual(g.shots.map(q=>q.id),["p0"]);
  view.end();
}
console.log("PASS 滑酒杯早到、掉包、正常均只計一次");

const {Live}=await import("../shared/live.js");
const {tank}=await import("../js/tankview.js");
const {gun}=await import("../js/gunview.js");
const {FX}=await import("../js/fx.js");

for(const [k,make] of Object.entries({tank,gun})) {
  let seed=94;
  Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const T=table(k,4), S=T.S, handlers={}, packets=[];
  const go=()=>{if(S.g.ph==="ready") assert(T.act("p0","go",null,S.g.r));};
  go();
  const on=(key,f)=>{handlers[key]=f;return noop;};
  const env={W:844,H:390,me:"p1",g:S.g,c:{S,raw:id=>id},fx:new FX(noop),
    live:()=>true,who:noop,on,sess:{on,live:m=>packets.push(m),now:Date.now},
    el:{getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture:noop}};
  const L=new Live(T,m=>handlers.w(m),noop);
  L.schedule=noop;
  clock=S.g.due; T.pump(); L.sync();
  const view=make(env);
  clock+=34; L.loop();
  view.step(ctx,.034,844,390);
  const finger={pointerId:1,clientX:120,clientY:280,preventDefault:noop};
  handlers.pointerdown(finger);
  handlers.pointermove({...finger,clientX:160});
  view.step(ctx,.034,844,390);
  const move=packets.find(m=>m.k==="i" && m.x>0);
  assert(move,k);
  view.end();
  // 移動封包還在路上，房主已經重開同款。
  clock+=200;
  T.act("p0","menu"); L.sync();
  seed=k==="gun"?182:94; T.rnd=n=>Math.floor(n*Math.random());
  T.act("p0","lob",k); T.act("p0","start"); go(); L.sync();
  clock+=200; L.msg("p1",move);
  clock=S.g.due; T.pump(); L.sync();
  L.out=noop;
  for(let i=0;i<1850 && L.w;i++){
    for(const id of ["p0","p2","p3"]){
      const m={r:S.g.r,rd:L.w.rd};
      if(i%22===0) L.msg(id,{...m,k:"i",x:Math.random()*2-1,y:Math.random()*2-1,n:i+1});
      if(id==="p0" && i%5===0) {
        const b=L.w.b[id], q=Object.values(L.w.b).find(o=>o.tm!==b.tm && !o.down);
        if(q) L.msg(id,{...m,k:"f",a:Math.atan2(q.y-b.y,q.x-b.x),s:i+1});
      }
    }
    clock+=34; L.loop();
  }
  assert.equal(S.g.ph,"end");
  assert.deepEqual(S.g.lose,["p1"],k+" 只有沒操作的人喝");
  assert.deepEqual(S.players.map(p=>p.sips),[0,1,0,0],k);
  L.stop();
}
console.log("PASS 坦克與槍戰舊操作不跨局");
