// 滑酒杯重考退回的四件事：空路直推、三人同分、找得到自己、同手勢同距離。
import assert from "node:assert/strict";
import { SimTable } from "./lib/play.mjs";
import { freshState } from "../shared/engine.js";
import { sim, points, R, HALF, LEN, flick, lane, origin, slide as rule } from "../shared/slide.js";

let clock=1800000000000;
Date.now=()=>clock;
const noop=()=>{};
let texts=[], lines=[], from=null;
const ctx=new Proxy({
  measureText:()=>({width:32}),
  fillText:(s,a,b)=>texts.push([String(s),a,b]),
  moveTo:(a,b)=>{from=[a,b];},
  lineTo:(a,b)=>{ctx.path=[from,[a,b]];},
  stroke:()=>{ if(ctx.path && ctx.lineWidth===1.5 && ctx.strokeStyle==="#fff3dc")lines.push(ctx.path); ctx.path=null; }
},{get:(o,k)=>k in o ? o[k] : (()=>ctx)});
Object.assign(globalThis,{
  window:globalThis,innerWidth:844,innerHeight:390,devicePixelRatio:1,addEventListener:noop,removeEventListener:noop,Path2D:class{constructor(){return ctx;}},
  document:{hidden:true,createElement:()=>({getContext:()=>ctx})},
  matchMedia:()=>({matches:false}),localStorage:{getItem:()=>"1"}
});
const {slide,layout,slideThrow,labels}=await import("../js/slideview.js");
const {reason,Finish}=await import("../js/seen.js");
const failed=[];
const check=(name,f)=>{ try { const s=f(); console.log("PASS",name,s||""); } catch(e) { failed.push(name); console.log("FAIL",name,"｜",e.message.split("\n")[0]); } };

function open(n,mode="room",bots=false) {
  const T=new SimTable(freshState(mode));
  T.now=()=>clock;
  for(let i=0;i<n;i++) T.addPlayer("p"+i,"客"+i,[0,0],bots && i>0);
  T.S.host="p0";
  assert(T.act("p0","lob","slide") && T.act("p0","start"));
  return T;
}
function phone(T,me="p0") {
  const handlers={}, sent=[];
  const env={me,fx:{calm:true},el:{width:844,getBoundingClientRect:()=>({left:0,top:0})},
    sess:{now:()=>clock},on:(k,f)=>handlers[k]=f,live:()=>env.g.ph==="aim" && !env.g.sent,
    c:{S:T.S,raw:id=>T.P(id).name,act(a,x){ sent.push(x); T.act(me,a,JSON.parse(JSON.stringify(x)),env.g.r); }}};
  env.g=T.viewFor(me).g;
  const view=slide(env);
  const draw=()=>{ texts=[]; lines=[]; env.g=JSON.parse(JSON.stringify(T.viewFor(me).g)); view.step(ctx,.016,844,390); };
  const touch=(k,a,y,t)=>handlers[k]({button:0,pointerId:1,clientX:a,clientY:y,timeStamp:t,preventDefault:noop});
  return {draw,touch,sent,view,env};
}

// 0126 到 0129：起點在右，先繞左邊空地，再沿空檔直推。
const l=layout(844,390,10,false);
const scene=[[379,229],[511,180],[532,187],[532,202],[643,173],[671,184],[670,205],[582,157],[638,134],[382,147],[373,155],[530,121],[525,139]];
const around=[[646,342],[600,325],[540,300],[463,278],[450,250],[439,229],[440,210],[441,190],[442,165],[443,139]];
function crowded(path,lift=[0,0]) {
  const T=open(10), g=T.S.g, i=g.order.indexOf("p0");
  const other=g.order.filter(id=>id!=="p0");
  g.cups=scene.map(([a,y],j)=>{ const [x,b]=l.desk(a,y); return {id:other[j%9],x,y:b}; });
  g.starts=g.starts.map(([x])=>[x,-60]); g.starts[i]=l.desk(...path[0]);
  clock=g.since+g.readyMs+10;
  const p=phone(T); p.draw();
  p.touch("pointerdown",...path[0],0);
  path.slice(1).forEach((q,k)=>p.touch("pointermove",...q,(k+1)*16));
  p.draw();
  const shown=texts.find(q=>q[0]==="你").slice(1);
  const end=path[path.length-1];
  p.touch("pointerup",end[0]+lift[0],end[1]+lift[1],path.length*16);
  p.draw();
  const after=texts.find(q=>q[0]==="你").slice(1);
  assert(g.v.p0,"裁判沒收到");
  clock=g.due; T.pump();
  const s=g.shots.find(q=>q.id==="p0");
  return {shown,after,start:[l.X(s.x,s.y),l.Y(s.y)],end,s,g,p,T};
}
check("空檔往上推，杯子跟著手指、放手不跳進人堆",()=>{
  const q=crowded(around), jump=Math.hypot(q.after[0]-q.shown[0],q.after[1]-q.shown[1]);
  const gap=Math.hypot(q.start[0]-q.end[0],q.start[1]-q.end[1]);
  const note=`放手跳動 ${jump.toFixed(1)} 像素，裁判起點離手指 ${gap.toFixed(1)} 像素`;
  assert(jump<1 && gap<1,note); return note;
});
check("放手方向等於剛剛推的方向",()=>{
  let worst=0;
  const l2=layout(844,390,2,false), g={k:0,order:["a","b"],starts:[[0,0],[111,0]],cups:[]};
  for(const dx of [-8,-4,4,8]) for(const dy of [0,2,-3]) {
    const T=open(2), G=T.S.g; clock=G.since+G.readyMs+10;
    const p=phone(T); p.draw();
    const [x,y]=G.starts[G.order.indexOf("p0")], a=l2.X(x,y), b=l2.Y(y);
    p.touch("pointerdown",a,b,0);
    for(let k=1;k<=8;k++) p.touch("pointermove",a,b-k*10,k*16);
    p.touch("pointerup",a+dx,b-80+dy,8*16+12);
    const v=p.sent[0]; assert(v,"沒有出手");
    worst=Math.max(worst,Math.abs(Math.atan2(v[1],v[2]))*180/Math.PI);
  }
  const note=`抬手橫移 4 到 8 像素，最多偏 ${worst.toFixed(1)} 度`;
  assert(worst<1,note); return note;
});
check("停住再抬手，手指滾一下不會滑走",()=>{
  const T=open(2), G=T.S.g; clock=G.since+G.readyMs+10;
  const p=phone(T); p.draw();
  const [x,y]=G.starts[G.order.indexOf("p0")], a=l.X(x,y), b=l.Y(y);
  p.touch("pointerdown",a,b,0);
  for(let k=1;k<=8;k++) p.touch("pointermove",a,b-k*10,k*16);
  p.touch("pointerup",a+4,b-83,8*16+72);
  const v=p.sent[0], far=(v[1]**2+v[2]**2)/1000, note=`多滑 ${far.toFixed(1)} 桌面單位`;
  assert(far<1,note); return note;
});
check("同樣手勢，60 到 240 赫茲距離一樣",()=>{
  const g={k:0,order:["a","b"],starts:[[0,0],[111,0]],cups:[]}, out=[];
  for(const top of [.45,.9,1.3]) {
    // 手指先加速再等速，總長 160 毫秒。
    const at=t=>{ const u=Math.min(t,60), y=top*u*u/120+Math.max(0,t-60)*top; return {a:500,y:340-y,t}; };
    const far=[];
    for(const hz of [60,90,120,240]) for(let phase=0;phase<1;phase+=.1) {
      const s=[at(0)];
      for(let t=phase*1000/hz+.01;t<160;t+=1000/hz) s.push(at(t));
      s.push(at(160));
      const v=slideThrow(l,g,s); far.push((v[1]**2+v[2]**2)/1000);
    }
    out.push([Math.min(...far),Math.max(...far)]);
  }
  const note=out.map(q=>q.map(n=>n.toFixed(0)).join("～")).join("，")+" 桌面單位";
  assert(out.every(q=>q[1]-q[0]<=5),note); return note;
});
check("桌上自己的杯子新舊都寫你，名字不拉線",()=>{
  const T=open(10), g=T.S.g;
  g.cups=[{id:"p0",x:-150,y:700},{id:"p0",x:-140,y:735},{id:"p1",x:-150,y:668},{id:"p1",x:120,y:900},{id:"p2",x:140,y:870}];
  clock=g.since+g.readyMs+10;
  const p=phone(T); p.draw();
  const aim=texts.filter(q=>q[0]==="你").length, pull=lines.length;
  for(const id of g.order) { const h=T.viewFor(id).g; T.act(id,"throw",flick(h,lane(h),origin(h)+40,0,300),g.r); }
  assert.equal(g.ph,"roll");
  const seen=[];
  for(let i=0;i<12;i++){ clock+=60; p.draw(); if(texts.length)seen.push(texts.filter(q=>q[0]==="你").length); }
  const note=`瞄準 ${aim} 個，滑行最少 ${Math.min(...seen)} 個（應該 3 個），名字拉線 ${pull+lines.length} 條`;
  assert(aim===3 && seen.every(n=>n===3) && !pull && !lines.length,note); return note;
});
check("名字不會貼在別人的杯子旁",()=>{
  let all=0, hidden=0, own=0;
  for(let k=0;k<60;k++) {
    const list=scene.map(([a,y],i)=>{ const [x,b]=l.desk(a,y); return {x:x+Math.sin(k*7+i*3)*9,y:b,mine:i===k%13,p:{len:2}}; }).sort((a,b)=>b.y-a.y);
    labels(l,list,null,false);
    for(const b of list) {
      all++; if(b.tag.lost){ hidden++; own+=b.mine; continue; }
      const gap=q=>Math.hypot(q.u-b.tag.a,q.v-q.size-b.tag.y);
      assert(b.mine || list.every(q=>gap(q)>=gap(b)),"名字貼到別人");
    }
  }
  assert.equal(own,0); return "十人桌只留座號的杯子 "+(100*hidden/all).toFixed(0)+"%";
});
check("三人同分墊底，畫面說得出另外兩個是誰",()=>{
  const T=open(4,"solo",true), g=T.S.g, names=["p1","p2"];
  g.played=Object.fromEntries(g.order.map(id=>[id,1])); g.k=2*g.order.length;
  rule.finishScore(T,g,[["p0",900],["p1",900],["p2",900],["p3",900],["p3",930]].map(([id,y],i)=>({id,x:i*40-80,y})));
  const e=T.S.g;
  assert.deepEqual([...e.bottom].sort(),["p0","p1","p2"],"裁判墊底名單"); assert.deepEqual(e.lose,["p0"]);
  const c={S:T.S,g:e,me:"p0",raw:id=>T.P(id).name,P:id=>T.P(id),sess:{}};
  const line=reason(c,e);
  assert(names.every(id=>line.includes(T.P(id).name)) && line.includes("你"),"只寫「"+line+"」"); return "「"+line+"」";
});
check("推到別人的杯子前面放手，照樣撞得到",()=>{
  for(const dx of [-20,-8,0,8,20]) {
    const T=open(2), G=T.S.g, i=G.order.indexOf("p0");
    G.starts[i]=[0,0]; G.starts[1-i]=[180,0]; G.cups=[{id:"p1",x:dx,y:600}];
    clock=G.since+G.readyMs+10;
    const l2=layout(844,390,2,false), p=phone(T); p.draw();
    p.touch("pointerdown",l2.X(0,0),l2.Y(0),0);
    for(let k=1;k<=10;k++) p.touch("pointermove",l2.X(0,0),l2.Y(k*70),k*12);
    p.touch("pointerup",l2.X(0,0),l2.Y(700),121);
    clock=G.due; T.pump();
    assert(sim(G.cups,G.shots).events.some(e=>e.type==="hit"),"偏 "+dx+" 沒撞到");
  }
});
check("繞路封包不能穿過杯子，壞封包不收",()=>{
  const T=open(2), G=T.S.g, i=G.order.indexOf("p0");
  G.starts[i]=[0,0]; G.starts[1-i]=[180,0]; G.cups=[{id:"p1",x:0,y:500}];
  clock=G.since+G.readyMs+10;
  const h=T.viewFor("p0").g, v=flick(h,0,800,0,0);
  for(const bad of [1,"x",[1],[NaN,2],[1e9,0],Array(200).fill(0),[[1,2],3]]) { T.act("p0","throw",[...v,bad],G.r); assert(!G.v.p0,"收了壞封包"); }
  T.act("p0","throw",[...v,[0,300]],G.r); assert(G.v.p0);
  assert(Math.abs(T.viewFor("p0").g.mine[1]-(500-2*R))<1e-6,"穿過杯子");
});
assert(!failed.length,"沒過："+failed.join("、"));
console.log("PASS 滑酒杯重考四項");
