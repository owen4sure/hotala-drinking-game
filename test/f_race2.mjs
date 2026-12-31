// 外送飆車的打擊回饋：真的畫面類別配真的裁判，手機 60 Hz、房間 30 Hz，全程虛擬時間。
// node test/f_race2.mjs；只量每格成本：node test/f_race2.mjs bench [對照的畫面模組]
import assert from "node:assert/strict";
import fs from "node:fs";
import * as R from "../shared/race2.js";

const noop=()=>{}, real=globalThis.performance;
let now=1000, moves=null, texts=null, ovals=0;
const gradient=()=>({addColorStop:noop});
const ctx=()=>new Proxy({globalAlpha:1,measureText:t=>({width:t.length*14}),createLinearGradient:gradient,createRadialGradient:gradient,
  translate:(a,b)=>moves?.push([a,b]),fill(){if(this.fillStyle==="#fff"&&this.globalAlpha===.85)ovals++;},fillText:t=>texts?.push(String(t))},{get:(o,k)=>o[k]??noop});
Object.assign(globalThis,{matchMedia:()=>({matches:false}),addEventListener:noop,removeEventListener:noop,devicePixelRatio:1,
  document:{hidden:true,documentElement:{classList:{contains:()=>false}},createElement:()=>({getContext:ctx})}});
globalThis.performance={now:()=>now};
const bench=process.argv[2]==="bench";
let {race2}=await import("../js/raceview.js");
const {FX,rng,clearSprites}=await import("../js/fx.js");
const T=await import("../vendor/three.js");
const TICK=1000/60;

// 主迴圈的停格這幾行在共用檔，這裡照抄；原檔改了就要跟著改。
const arcade=fs.readFileSync(new URL("../js/arcade.js",import.meta.url),"utf8");
for(const line of ["if (fx.stop > 0) { const pause = Math.min(dt, fx.stop); fx.stop -= pause; dt -= pause * .92; }",
  "if (env.freeze) { fx.stop=Math.max(fx.stop || 0,env.freeze/1000); env.freeze=0; }"])assert(arcade.includes(line),"主迴圈的停格改了");

function phone(w,g,{me="a",calm=false,see=false,flat=true}={}) {
  const on={}, sent=[], stops=[], clocks=[], fx=new FX(), x=ctx(); fx.calm=calm;
  let cam, frozen=0, impacts=0;
  if(!bench)clearSprites(); // 字畫一次就存圖，清掉才讀得到這一場的字
  class Renderer {
    constructor(){this.domElement={addEventListener:noop,removeEventListener:noop,remove:noop};}
    setSize(){} dispose(){} forceContextLoss(){}
    render(s,c){cam=c.position.clone();}
  }
  const stage={drawn:true,three:{...T,WebGLRenderer:Renderer},schedule:noop};
  const e={me,see,g,fx,W:844,H:390,c:{raw:id=>"客"+id,...(flat?{}:{stage})},live:()=>true,who:noop,on:(k,f)=>on[k]=f,
    el:{before:noop,getBoundingClientRect:()=>({left:0,top:0})},
    feel:{clock:s=>clocks.push(s),impact:()=>impacts++},
    get freeze(){return frozen;},set freeze(v){frozen=v;if(v)stops.push([now,v]);},
    sess:{on:(k,f)=>on[k]=f,now:()=>now,emit:noop,live:m=>{sent.push({...m,at:now});R.input(w,me,m);}}};
  const view=race2(e);
  return {on,sent,stops,clocks,fx,x,view,get impacts(){return impacts;},get cam(){return cam;},
    frame(ms=TICK){
      let dt=Math.min(.05,ms/1000); e.raw=ms/1000;
      if(fx.stop>0){const pause=Math.min(dt,fx.stop);fx.stop-=pause;dt-=pause*.92;}
      fx.step(dt);
      moves=[];texts=[];ovals=0;
      view.step(x,dt,844,390);
      if(e.freeze){fx.stop=Math.max(fx.stop||0,e.freeze/1000);e.freeze=0;}
      // 平面版第二次 translate 就是鏡頭，也就是自己的車畫在哪。
      const r={at:now,own:flat?moves[1].map(v=>-v):null,cars:moves.slice(2),texts,white:ovals,sh:fx.sh,bits:fx.p.filter(q=>q.k==="tri"||q.k==="bit").length}; moves=texts=null;
      return r;
    }};
}
function table(ids,opt={}) {
  const g={map:0,circuit:true,bends:true,r:1,ph:"play",order:ids,tms:{},cpu:{},since:0};
  return {g,w:R.fromGame(g,opt.rnd||rng(5))};
}
const place=(w,b,s,d,v)=>{Object.assign(b,{s,d,v,steered:true});R.point(w.m,s,d,b);b.a=b.road;};
// 兩車並排，對手（或自己）往中間靠，由裁判判定撞擊。
function crash({win="a",nitro=false,script,frames=110,...opt}={}) {
  now=1000;
  const {g,w}=table(["a","b"]); w.m={...w.m,spots:[]};
  const lose=win==="a"?"b":"a";
  place(w,w.b.a,330,0,240); place(w,w.b.b,330,86,240);
  Object.assign(w.b[win],{boost:2,thrust:nitro?3:1}); w.b[win].s-=nitro?20:5;
  w.b[lose].v=200;
  const p=phone(w,g,opt), log=[]; let hit;
  for(let i=0;i<frames;i++){
    if(i%2===0){
      w.b.b.mx=hit?0:-1; R.step(w,1/30);
      if(w.ev.some(v=>v[0]==="bump"))hit??=now;
      p.on.w({k:"race2",r:1,at:now,...R.snap(w)});
    }
    now+=TICK; script?.(p,i,w);
    log.push(p.frame());
  }
  assert(hit,"裁判要判到撞擊");
  p.view.end();
  return {...p,w,log,impacts:p.impacts};
}
// 從停格那一格起，畫面上的車連續不動多久。
function still(run,from) {
  const i=run.log.findIndex(f=>f.at===from), a=run.log[i].own; let j=i;
  while(run.log[j+1] && Math.hypot(run.log[j+1].own[0]-a[0],run.log[j+1].own[1]-a[1])<1e-6)j++;
  return run.log[j+1].at-from;
}
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6;

function melee(n,seconds,opt={}) {
  now=1000;
  const ids=Array.from({length:n},(_,i)=>i?"p"+i:"a"), {g,w}=table(ids,{rnd:rng(opt.seed||7)});
  const p=phone(w,g,opt), log=[], mine=[]; let cost=0, count=0;
  for(let i=0;i<seconds*60 && !w.end;i++){
    if(i%2===0){
      for(const b of w.list)R.bot(w,b.id,1/30);
      R.step(w,1/30);
      const m={k:"race2",r:1,at:now,...R.snap(w)};
      for(const v of m.e)if(v[0]==="bump"&&(v[1]==="a"||v[2]==="a")||v[0]==="finish"&&v[1]==="a"||v[0]==="water"&&v[1]==="a")mine.push(now);
      p.on.w(m);
    }
    now+=TICK;
    const t=real.now(), f=p.frame(); if(i>120){cost+=real.now()-t;count++;}
    if(!opt.bench)log.push(f);
  }
  p.view.end();
  return {...p,log,mine,ms:cost/count};
}

if(bench){
  // 給了對照模組就新舊交錯，同一場配對著比，機器忙的時候才比得準。
  const views=[race2]; if(process.argv[3])views.push((await import(process.argv[3])).race2);
  const mid=a=>a.slice().sort((x,y)=>x-y)[a.length>>1];
  for(const flat of [true,false]){
    const ms=views.map(()=>[]);
    for(let i=0;i<14;i++)for(let j=0;j<views.length;j++){
      const k=(i+j)%views.length; race2=views[k];
      const v=melee(10,15,{flat,bench:true,seed:3+(i>>1)}).ms; if(i>1)ms[k].push(v);
    }
    console.log(flat?"平面":"3D","十人每格平均毫秒",...ms.map((a,k)=>(k?"對照":"目前")+" 中位 "+mid(a).toFixed(4)+" 最小 "+Math.min(...a).toFixed(4)),
      views[1]?"配對比值中位 "+mid(ms[0].map((v,i)=>v/ms[1][i])).toFixed(3):"");
  }
  process.exit();
}

// 小：出手當格就有粒子和字，不停格、不震動。
{
  let before, after, shook=0;
  now=1000;
  const {g,w}=table(["a","b"]); w.m={...w.m,spots:[]};
  place(w,w.b.a,330,0,196); place(w,w.b.b,900,100,196); w.b.a.nitro=1;
  const p=phone(w,g);
  for(let i=0;i<60;i++){
    if(i%2===0){R.step(w,1/30);p.on.w({k:"race2",r:1,at:now,...R.snap(w)});}
    now+=TICK;
    if(i===30){before=p.fx.p.length;p.on.pointerdown({pointerId:2,clientX:759,clientY:314,preventDefault:noop});after=p.fx.p.length;
      assert(p.sent.some(m=>m.k==="gas" && m.at===now),"氮氣當格送出");}
    const f=p.frame(); shook+=f.sh;
    if(i===30)assert(f.texts.includes("氮氣衝刺！"),"當格有字");
  }
  assert(after-before>0 && after-before<=4,"小級粒子 "+(after-before));
  assert.equal(p.stops.length,0);assert.equal(shook,0);
  p.view.end();
  console.log("小：粒子",after-before,"停格 0 震動 0 PASS");
}
// 護欄擦到也是小。
{
  now=1000;
  const {g,w}=table(["a","b"]); w.m={...w.m,spots:[]};
  place(w,w.b.a,330,-w.m.edge+34,196); place(w,w.b.b,900,100,196);
  const p=phone(w,g); let seen=0, most=0, shook=0;
  for(let i=0;i<90;i++){
    if(i%2===0){R.step(w,1/30);p.on.w({k:"race2",r:1,at:now,...R.snap(w)});}
    if(i===0)p.on.pointerdown({pointerId:1,clientX:80,clientY:322,preventDefault:noop});
    if(i===1)p.on.pointermove({pointerId:1,clientX:0});
    now+=TICK; const f=p.frame(); seen+=f.texts.includes("碰到護欄");most=Math.max(most,f.bits);shook+=f.sh;
  }
  assert(seen>0,"要真的擦到護欄");assert(most>0 && most<=4,"護欄粒子 "+most);
  assert.equal(p.stops.length,0);assert.equal(shook,0);p.view.end();
}

// 中、大：打人和被打各一次，量畫面真的停多久、多久震完、粒子幾顆。
for(const nitro of [false,true])for(const win of ["a","b"]){
  const r=crash({win,nitro}), at=r.stops[0]?.[0] ?? r.log.find(f=>f.white).at, ms=r.stops[0]?.[1]||0, hold=ms?still(r,at):0, first=r.log.find(f=>f.at===at);
  const [lo,hi,few,many]=nitro?[60,90,20,40]:[0,0,6,12];
  assert.equal(r.stops.length,nitro?1:0);
  assert(ms>=lo&&ms<=hi && hold>=lo-.1&&hold<=hi+.1,"停格 "+[ms,hold]);
  assert(first.bits>=few&&first.bits<=many,"粒子 "+first.bits);
  const shaking=r.log.filter(f=>f.sh>0), last=shaking.at(-1).at-at, peak=Math.max(...shaking.map(f=>f.sh));
  assert(last>0&&last<=400,"震動 "+last);assert(nitro?peak>4:peak<=3);
  assert.equal(r.log.at(-1).sh,0);
  assert.equal(r.impacts,1);
  if(nitro)assert(first.texts.includes(win==="a"?"你 撞飛 客b":"客a 撞飛 你".replace("客a","客b")),JSON.stringify(first.texts));
  // 沒有停格的 calm 版當對照：送出的操作、裁判的結果、收尾後的畫面都要一模一樣。
  const c=crash({win,nitro,calm:true});
  assert.deepEqual(r.sent,c.sent);
  assert.deepEqual(r.w.list.map(b=>[b.s,b.d,b.v]),c.w.list.map(b=>[b.s,b.d,b.v]));
  for(let i=0;i<r.log.length;i++)if(r.log[i].at>at+ms+130)
    assert(near(r.log[i].own,c.log[i].own),"停格後要回到原位");
  // 彈開只在圖上，結束歸零：對照版每台車的位置，停格版都畫在同一點（氮氣拉遠鏡頭，景物會多幾個）。
  const end=r.log.at(-1), same=c.log.at(-1);
  assert.equal(end.bits,0);
  assert(same.cars.every(p=>end.cars.some(q=>near(p,q))),"彈開要回到原位");
  assert(!c.log.find(f=>f.at===at).cars.every(p=>first.cars.some(q=>near(p,q))),"當格要看得到彈開");
  // calm：不停不震，粒子和字還在。
  const mark=c.log.find(f=>f.at===at);
  assert.equal(c.stops.length,0);assert(c.log.every(f=>f.sh===0));
  for(const run of [r,c]){
    const lit=run.log.filter(f=>f.white);
    assert(lit[0].at===at && lit.every(f=>f.white===1) && lit.at(-1).at+TICK-at<=100.1,"只有被打的人閃白，最多 0.1 秒");
  }
  assert(mark.bits>0 && c.impacts===1 && mark.texts.some(t=>/撞飛|擠開|擦撞/.test(t)),"calm 仍看得出打中");
  // 倒數在停格中照走。
  const span=r.log.findIndex(f=>f.at===at);
  assert(r.clocks[span+Math.floor(ms/TICK)]<=r.clocks[span] && r.clocks.join()===c.clocks.join());
  console.log(nitro?"大":"中",win==="a"?"打人":"被打","停格",hold.toFixed(1),"震完",last.toFixed(0),"粒子",first.bits,"PASS");
}

// 停格中按氮氣、轉向，當格就送出。
{
  let stopAt, gas, turn;
  const r=crash({win:"a",nitro:true,script(p,i,w){
    if(i===2)w.b.a.nitro=1;
    if(!stopAt && p.stops.length){
      stopAt=p.stops[0][0];
      p.on.pointerdown({pointerId:2,clientX:759,clientY:314,preventDefault:noop});
      p.on.pointerdown({pointerId:1,clientX:80,clientY:322,preventDefault:noop});p.on.pointermove({pointerId:1,clientX:130});
    }
  }});
  gas=r.sent.find(m=>m.k==="gas");turn=r.sent.find(m=>m.k==="i"&&m.x>0&&m.at>stopAt);
  assert(gas && gas.at-stopAt<50,"停格中的氮氣要送出");assert(turn && turn.at-stopAt<50,"停格中的轉向要送出");
  assert.equal(r.w.b.a.cans,1);
  console.log("停格中按鍵：氮氣",(gas.at-stopAt).toFixed(1),"轉向",(turn.at-stopAt).toFixed(1),"毫秒送出 PASS");
}

// 隔 30 毫秒兩次只停一次；連續撞兩秒也不能一直停。裁判不會這麼密，事件是手動塞的。
for(const [gapMs,times] of [[33,2],[33,60]]){
  now=1000;
  const {g,w}=table(["a","b"]); w.m={...w.m,spots:[]};
  place(w,w.b.a,330,0,196); place(w,w.b.b,330,40,196);
  const p=phone(w,g), log=[]; let left=times;
  for(let i=0;i<180;i++){
    if(i%2===0){
      const m={k:"race2",r:1,at:now,...R.snap(w)}; if(i>20&&left-->0)m.e.push(["bump","a","b","b"]); p.on.w(m);
    }
    now+=TICK;log.push(p.frame());
  }
  const spread=p.stops.map(v=>v[0]);
  if(times===2){assert(p.impacts===2,"兩次都要有反應 "+p.impacts);assert.equal(p.stops.length,0);}
  else{
    assert(p.impacts>30);assert.equal(spread.length,0);
    for(let i=1;i<spread.length;i++)assert(spread[i]-spread[i-1]>=500);
    assert(spread.length<=5);
  }
  assert.equal(log.at(-1).sh,0);p.view.end();
  console.log("隔",gapMs,"毫秒連撞",times,"次，停格",p.stops.length,"次 PASS");
}

// 十人混戰：每次停格都要對得上自己的事件，別人撞來撞去不震我。
{
  let stops=0,others=0;
  for(const seed of [3,4,5]){
    const r=melee(10,40,{seed});
    for(const [at] of r.stops)assert(r.mine.some(t=>Math.abs(at-t)<500),"別人的事件不能停我");
    for(const f of r.log)if(f.sh>0)assert(r.mine.some(t=>f.at>=t-40 && f.at-t<=850),"別人的事件不能震我");
    for(let i=1;i<r.stops.length;i++)assert(r.stops[i][0]-r.stops[i-1][0]>=500);
    // 自己閃白和停格同源，任一秒內不超過三次。
    for(const [at] of r.stops)assert(r.stops.filter(([t])=>t>=at&&t<at+1000).length<=3);
    stops+=r.stops.length;others+=r.log.filter(f=>f.bits).length;
  }
  assert(others>0);
  const tv=melee(10,40,{see:true});assert.equal(tv.stops.length,0);assert(tv.log.every(f=>f.sh===0));
  console.log("十人三場，自己停格",stops,"次，觀戰 0 次 PASS");
}

// 3D 視角：同樣停格，鏡頭會震、粒子有畫、不拋錯。
for(const calm of [false,true]){
  const cams=[], r=crash({flat:false,calm,nitro:true,script(p){cams.push(p.cam);}});
  assert.equal(r.stops.length,calm?0:1);
  const clean=r.log.every(f=>f.sh===0);
  assert.equal(clean,calm);
  assert(cams.slice(1).every(c=>c && Number.isFinite(c.x+c.y+c.z)));
  const heights=cams.slice(1).map(c=>c.y), jerk=Math.max(...heights.slice(1).map((v,i)=>Math.abs(v-heights[i])));
  if(!calm)assert(jerk>.3,"3D 鏡頭要震 "+jerk);
  console.log("3D",calm?"減少動態":"一般","鏡頭最大單格高低差",jerk.toFixed(2),"PASS");
}
{
  const r=melee(10,30,{flat:false});assert(r.ms>0);
}
console.log("外送飆車三級回饋 PASS");
process.exit();
