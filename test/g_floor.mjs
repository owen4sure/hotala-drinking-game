// node test/g_floor.mjs。踩空：延遲下畫面和裁判要一致、盤邊不卡、按下馬上動。
import assert from "node:assert/strict";
import * as F from "../shared/floor.js";
import { Live } from "../shared/live.js";
let clock=0;
const noop=()=>{}, ctx=new Proxy({measureText:()=>({width:32})},{get:(o,k)=>o[k] || (()=>ctx),set:()=>true});
Object.assign(globalThis,{window:globalThis,innerWidth:844,innerHeight:390,devicePixelRatio:1,addEventListener:noop,removeEventListener:noop,
  Path2D:class{constructor(){return ctx;}},document:{hidden:true,createElement:()=>({getContext:()=>ctx})},matchMedia:()=>({matches:false}),localStorage:{getItem:()=>"1",setItem:noop}});
performance.now=()=>clock;
const { FloorSync, floor } = await import("../js/floorview.js"), { FX, rng } = await import("../js/fx.js");
const list=n=>Array.from({length:n},(_,i)=>({id:"p"+i,tm:i}));
const bad=[], check=(name,ok,...v)=>{console.log(ok?"PASS":"FAIL",name,...v);if(!ok)bad.push(name);};

// 一支手機接真的 Live 與裁判。each 每個畫面格呼叫一次，回傳推桿方向。
function phone(w,rtt,ms,each){
  const L=new Live({S:{g:{r:51}}}), q=[]; L.w=w; L.kind="floor";
  let now=0, server=0, frame=0; const id=w.list[0].id;
  const N=new FloorSync(id,m=>{q.push([now+rtt/2,()=>L.msg(id,m)]);});
  for(;now<ms;now++){
    for(let i=0;i<q.length;) if(q[i][0]<=now) q.splice(i,1)[0][1](); else i++;
    if(now>=server){server+=1000/30;F.step(w,1/30);const s=JSON.stringify({at:now+51000,r:51,...F.snap(w)});q.push([now+rtt/2,()=>N.push(JSON.parse(s),now)]);}
    if(now>=frame && N.latest){frame+=1000/60; each(N,now);}
  }
}
const still=w=>{for(const t of w.g.tiles){t.end=999;t.at=998;}};

for(const rtt of [60,200,400]){
  // 一直往洞裡走。畫面上不能走到洞的另一邊才被拉回來摔。
  const w=F.newFloor(list(2),false,0,rng(27)), a=w.b.p0; still(w);
  Object.assign(a,{x:-76,y:0});Object.assign(w.b.p1,{x:0,y:160});
  F.tile(w.g,0,0,0).at=0;
  let far=-99, pull=0, falls=0;
  phone(w,rtt,2500,(N,now)=>{
    const p=N.players.p0, x=p.x, drop=p.drop;
    N.step(now,1/60,now>700&&!falls?1:0,0);
    if(p.drop&&!drop){falls++;pull=Math.abs(p.x-x);}
    if(!falls) far=Math.max(far,p.x);
  });
  check("往返 "+rtt+" 走進洞，畫面停在洞裡才摔",falls===1&&far<38&&pull<10,"最遠",far.toFixed(1),"摔下瞬移",pull.toFixed(1));
}
for(const rtt of [60,200,400]){
  // 磚快消失時走過去。畫面上還沒消失就離開，裁判不能判摔。
  let wrong=0,late=0,n=0;
  for(let start=700;start<1500;start+=20){
    const w=F.newFloor(list(2),false,0,rng(27)), a=w.b.p0; still(w);
    Object.assign(a,{x:0,y:0});Object.assign(w.b.p1,{x:0,y:160});
    const t=F.tile(w.g,0,0,0); t.at=1.2;
    let gone=false, over=false;
    phone(w,rtt,2600,(N,now)=>{
      const p=N.players.p0;
      N.step(now,1/60,now>start&&p.x<60?1:0,0);
      const u=F.tile(N.g,0,p.x,p.y);
      if(!over && !p.drop && u?.i===t.i && u.at<=N.age-1/60) gone=true;
      if(u && u.i!==t.i) over=true;
    });
    n++; if(a.falls && !gone) wrong++; if(!a.falls && gone && !over) late++;
  }
  check("往返 "+rtt+" 搶在磚消失前離開",wrong===0,"沒踩空卻摔",wrong,"/",n);
}
for(const rtt of [60,200,400]){
  // 摔的時候手指一直推著。畫面看到自己回場前，裁判不能先走掉。
  const w=F.newFloor(list(4),false,0,rng(27)), a=w.b.p0; still(w);
  Object.assign(a,{x:-76,y:0}); F.tile(w.g,0,0,0).at=0;
  let off=0, back=false, fell=false;
  phone(w,rtt,3500,(N,now)=>{
    const p=N.players.p0; N.step(now,1/60,1,0);
    if(p.drop) fell=true;
    else if(fell&&!back){back=true;const c=F.cell(w.g,a.x,a.y);off=Math.hypot(a.x-c.x,a.y-c.y);}
  });
  assert(back); check("往返 "+rtt+" 看到回場才開始走",off<1,"裁判已先走",off.toFixed(1));
}
for(const rtt of [60,200,400]) for(const late of [0,30,60,90,120]){
  // 跳過去落在洞上又馬上按跳。畫面有跳起來，裁判就要有認。
  const w=F.newFloor(list(4),false,0,rng(27)), a=w.b.p0; still(w);
  Object.assign(a,{x:-76,y:0}); F.tile(w.g,0,0,0).at=0;
  let shown=0, at=0;
  phone(w,rtt,3000,(N,now)=>{
    if(now>700 && (!shown || shown===1 && now>at+F.JUMP*1000+late && now<at+900) && N.press("jump",now,[1,0])){shown++;at=now;}
    N.step(now,1/60,0,0);
  });
  if(shown!==a.jumps || late===120) check("往返 "+rtt+" 晚按 "+late+" 畫面跳幾次裁判就認幾次",shown===a.jumps,shown,a.jumps);
}
for(const rtt of [60,200]){
  // 被撞到洞口旁，畫面不能定住不動。
  const w=F.newFloor(list(4),false,0,rng(27)), [a,b]=w.list; still(w);
  Object.assign(a,{x:0,y:0});Object.assign(b,{x:120,y:0});w.list.slice(2).forEach((o,i)=>Object.assign(o,{x:i?30:-30,y:i?250:-250}));
  F.tile(w.g,0,-76,0).at=0;
  let hit=0, stuck=0;
  phone(w,rtt,4500,(N,now)=>{
    b.mx=now>400&&!hit?-1:0;
    for(const v of N.step(now,1/60,0,0)) if(v[0]==="hit") hit=hit||now;
    if(hit && N.repel && now-hit>400) stuck++;
  });
  assert(hit); check("往返 "+rtt+" 被撞到洞口不定住",!stuck,"定住格數",stuck);
}
{
  // 剛回場護身時斜推盤邊，要沿邊滑，不能停住。
  let stop=0,n=0,worst=0,run=0;
  for(let k=0;k<72;k++){
    const w=F.newFloor(list(4),false,0,rng(27)), b=w.b.p0; still(w);
    const out=k*Math.PI/36;
    Object.assign(b,{x:Math.cos(out)*76*2.8,y:Math.sin(out)*76*2.8}); if(!F.cell(w.g,b.x,b.y)) continue;
    b.safe=9; run=0;
    const go=out+(k%2?1:-1)*1.05;
    F.input(w,b.id,{k:"i",x:Math.cos(go),y:Math.sin(go),n:1});
    for(let i=0;i<30;i++){const x=b.x,y=b.y;F.step(w,1/30);n++;if(Math.hypot(b.x-x,b.y-y)<.6){stop++;worst=Math.max(worst,++run);}else run=0;assert(F.cell(w.g,b.x,b.y));}
  }
  check("護身斜推盤邊不停住",stop/n<.05,"停住",(100*stop/n).toFixed(1)+"%","最久",(worst/30).toFixed(2),"秒");
}
{
  // 對手從旁邊走來相撞。被彈開前，畫面上兩人要真的靠在一起。
  for(const rtt of [60,200]){
    let gap=0;
    for(const from of [-1,1]){
      const w=F.newFloor(list(4),false,0,rng(27)), [a,b]=w.list; still(w);
      Object.assign(a,{x:0,y:0});Object.assign(b,{x:from*170,y:0});w.list.slice(2).forEach((o,i)=>Object.assign(o,{x:i?30:-30,y:i?200:-200}));
      let seen=false;
      phone(w,rtt,2200,(N,now)=>{
        if(now>500&&!seen) b.mx=-from*.98; else b.mx=0;
        const p=N.players.p0,o=N.players.p1,d=Math.hypot(p.x-o.x,p.y-o.y);
        for(const v of N.step(now,1/60,now>500&&!seen?from:0,0)) if(v[0]==="hit"&&!seen){seen=true;gap=Math.max(gap,d-2*F.R);}
      });
      assert(seen);
    }
    check("往返 "+rtt+" 被撞當下兩人看起來有碰到",gap<10,"還差",gap.toFixed(1));
  }
}
{
  // 真的畫面類別：手指推出去、按跳，同一格就要動。
  const step=FloorSync.prototype.step; let N; FloorSync.prototype.step=function(...v){N=this;return step.apply(this,v);};
  clock=0;
  const w=F.newFloor(list(4),false,0,rng(27)); still(w);
  const h={}, on=(k,f)=>{(h[k]??=[]).push(f);return noop;}, wire={};
  const g={ph:"play",r:51,order:w.list.map(b=>b.id),cpu:{},tms:{},fs:{}};
  const env={W:844,H:390,me:"p0",g,c:{S:{game:"floor",g},raw:id=>id},fx:new FX(noop),live:()=>true,who:noop,on,
    sess:{on:(k,f)=>{wire[k]=f;return noop;},live:noop,now:()=>clock},el:{getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture:noop}};
  const view=floor(env), draw=()=>{clock+=1000/60;view.step(ctx,1/60,844,390);};
  const push=()=>wire.w({k:"floor",at:clock,...F.snap(w),r:51});
  for(let i=0;i<30;i++){if(i%2===0){F.step(w,1/30);push();}draw();}
  const p=N.players.p0, x=p.x, fire=(k,id,X,Y)=>h[k].forEach(f=>f({pointerId:id,clientX:X,clientY:Y,preventDefault:noop,type:k}));
  fire("pointerdown",1,90,300);fire("pointermove",1,120,300);
  const from=clock; draw(); const walk=clock-from, moved=p.x-x;
  F.step(w,1/30);push();draw();
  fire("pointerdown",2,782,325); const at=clock; draw();
  check("推出去第一格就走、按跳第一格就起跳",moved>2&&p.height>.02&&walk<17&&clock-at<17,"走",moved.toFixed(2),"跳高",p.height.toFixed(3),"毫秒",walk.toFixed(1));
  FloorSync.prototype.step=step; view.end();
}
assert.deepEqual(bad,[]);
console.log("踩空延遲與手感 PASS");
process.exit(0);
