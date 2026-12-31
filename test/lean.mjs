// 拇指推不直時，只走上下左右，而且貼著牆不會停住。
import assert from "node:assert/strict";
globalThis.addEventListener ??= ()=>{}; globalThis.document ??= {addEventListener(){},createElement:()=>({getContext:()=>null,style:{}}),fonts:{ready:Promise.resolve(),addEventListener(){}}};
globalThis.window ??= globalThis; globalThis.location ??= {search:"",href:"",hostname:"localhost"}; globalThis.localStorage ??= {getItem:()=>null,setItem(){}}; globalThis.matchMedia ??= ()=>({matches:false,addEventListener(){}});
const G=await import("../shared/splash.js"), {SplashSync,direction}=await import("../js/splashview.js");
const seeded=s=>()=>(s=Math.imul(s^s>>>15,1|s),s^=s+Math.imul(s^s>>>7,61|s),((s^s>>>14)>>>0)/4294967296);
const DX=[1,0,-1,0],DY=[0,1,0,-1];
function walk(smart,seed){
  const rnd=seeded(seed), field={map:seed%3,grid:G.board(seed%3).map(v=>v===1?1:0),occ:Array(G.W*G.H).fill(0),flood:0};
  const b={x:G.X(0),y:G.Y(0),vx:0,vy:0,fast:0}, net={P:{b},field,lean:-1};
  let d=0,off=0,stop=0,worst=0,flips=0,last=-1,wrong=0,frames=0,still=0;
  for(let t=0;t<60*60;t++){
    if(t%45===0){ d=Math.floor(rnd()*4); off=(rnd()-.5)*1.75; } // 最多偏 50 度
    const a=d*Math.PI/2+off+(rnd()-.5)*.25, mx=Math.cos(a), my=Math.sin(a);
    let v;
    if(smart) v=SplashSync.prototype.steer.call(net,mx,my); else { const q=direction(mx,my); v=[DX[q],DY[q]]; }
    b.mx=v[0]; b.my=v[1]; assert.ok(Math.abs(v[0])+Math.abs(v[1])===1,"只能是上下左右");
    const x=b.x,y=b.y; G.move(field,b,1/60);
    const dir=v[0]?0:1; if(last>=0 && dir!==last) flips++; last=dir; frames++;
    // 人停著，但拇指偏向的旁邊其實走得過去
    const s1=direction(mx,my), side=s1%2?(mx>0?0:2):(my>0?1:3), i=G.cell(b.x,b.y);
    const open=Math.min(Math.abs(mx),Math.abs(my))>.4 && G.free(field,G.next(i,DX[side]+DY[side]*G.W));
    if(Math.hypot(b.x-x,b.y-y)<.01){ still++; if(open) worst=Math.max(worst,++stop); else stop=0; } else stop=0;
  }
  return {still:still/frames,worst,flips};
}
const sum=smart=>{ const r=[]; for(let s=1;s<=300;s++) r.push(walk(smart,s)); return {停住:(r.reduce((a,q)=>a+q.still,0)/r.length*100).toFixed(1)+"%",最久:Math.max(...r.map(q=>q.worst))/60,換向:Math.round(r.reduce((a,q)=>a+q.flips,0)/r.length)}; };
const old=sum(false), now=sum(true);
console.log("改前",old,"改後",now);
assert.ok(now.最久<=.1,"擦到牆還能走卻停住 "+now.最久);
assert.ok(now.換向<old.換向,"方向跳來跳去");
// 橫著走，拇指偏到 50 度以內都維持橫的；明顯往下就往下
const net={lean:0}; assert.deepEqual(SplashSync.prototype.steer.call(net,Math.cos(.87),Math.sin(.87)),[1,0]);
assert.deepEqual(SplashSync.prototype.steer.call(net,Math.cos(1.1),Math.sin(1.1)),[0,1]);
assert.deepEqual(SplashSync.prototype.steer.call(net,0,-1),[0,-1]);
console.log("PASS 偏向上下左右");
