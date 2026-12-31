// 瓶蓋槍戰的真畫面回歸。用法：node test/g_gun.mjs [view|net|play] [人數]
import assert from "node:assert/strict";
import * as A from "../shared/arena.js";
import * as G from "../shared/gun.js";

let clock=1e6;
Object.defineProperty(globalThis,"performance",{value:{now:()=>clock}});
const noop=()=>{}, W=844, H=390, D=1/30;
// 畫布只記投影和血條，血條就在名字正下方。
function canvas() {
  const c={width:W,height:H,bars:[],cam:null,scale:null,move:null};
  const ctx=new Proxy({canvas:c,globalAlpha:1,measureText:t=>({width:[...t].length*14}),
    scale(a,b){c.scale=[a,b];}, translate(a,b){c.move=[a,b];},
    drawImage(i,a,b){ if(a===-60 && b===-60) c.cam={cx:-c.move[0],cy:-c.move[1],z:c.scale[0],sy:c.scale[1]}; },
    fillRect(a,b,w,h){ if(h===4) c.bars.push({x:a+22,y:b-8,w,mine:ctx.fillStyle==="#44ed87"}); }},
    {get:(o,k)=>o[k] ?? (()=>ctx),set:(o,k,v)=>(o[k]=v,true)});
  c.getContext=()=>ctx;
  return c;
}
const keys={};
Object.assign(globalThis,{window:globalThis,document:{hidden:true,createElement:canvas},
  addEventListener:(k,f)=>keys[k]=f,removeEventListener:noop,localStorage:{getItem:()=>"1"},
  matchMedia:()=>({matches:true}),devicePixelRatio:1,Path2D:class{constructor(){return canvas().getContext();}}});
const {gun}=await import("../js/gunview.js"), {FX,rng}=await import("../js/fx.js");
const {Feedback}=await import("../js/fx.js");

// 一台手機接一個裁判，往返延遲各半。lose 可以丟掉指定訊息。
function rig(w,{rtt=0,fps=30,lose=()=>false}={}) {
  const on={}, bind=(k,f)=>on[k]=f, sent=[], up=[], down=[], c=canvas(), ctx=c.getContext(), fx=new FX(noop);
  const r={w,sent,c,fx,frames:0,touch:0,hits:0,confirmed:[]};
  const glance=fx.glance.bind(fx); fx.glance=(x,y,mine)=>{ if(mine) r.touch++; glance(x,y,mine); };
  const ids=Object.keys(w.b);
  const view=gun({me:ids[0],fx,g:{goal:w.goal,nt:w.n,map:w.map-G.GMAP},W,H,live:()=>true,on:bind,who:noop,feel:new Feedback(noop,false),
    c:{S:{},raw:id=>id},el:{getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture:noop},
    sess:{on:bind,now:()=>clock,live:m=>{ sent.push({...m,at:clock}); if(!lose(m)) up.push([clock+rtt/2,m]); return true; }}});
  const take=()=>{ while(up.length && up[0][0]<=clock+1e-6) {
    const m=up.shift()[1], id=ids[0];
    if(m.k==="i") A.setInput(w,id,m.x,m.y,m.n);
    if(m.k==="halt") w.b[id].mx=w.b[id].my=0;
    if(m.k==="f") G.fire(w,id,m.a,m.s,A.lagOf(m.l));
  }};
  const push=()=>{ const m={k:"gun",at:clock,...G.snap(w)};
    for(const v of m.e) if(v[0]==="hit" && v[4]===ids[0]) r.hits++;
    down.push([clock+rtt/2,JSON.stringify(m)]); };
  const recv=()=>{ while(down.length && down[0][0]<=clock+1e-6) on.w(JSON.parse(down.shift()[1])); };
  let acc=0;
  r.tick=(sim=true,bots=[])=>{
    clock+=1000/fps; acc+=1/fps; take();
    if(acc>=D-1e-6) { acc-=D; if(sim) { for(const id of bots) G.bot(w,id,D); G.step(w,D); } push(); }
    recv(); c.bars=[]; fx.step(1/fps); view.step(ctx,1/fps,W,H); r.frames++;
  };
  r.pointer=(type,id,x,y)=>on[type]({type,pointerId:id,clientX:x,clientY:y,preventDefault:noop});
  r.press=(id=1,x=778,y=320)=>r.pointer("pointerdown",id,x,y);
  r.lift=(id=1,x=778,y=320)=>r.pointer("pointerup",id,x,y);
  r.shots=()=>sent.filter(m=>m.k==="f");
  r.at=b=>({x:(b.x-c.cam.cx)*c.cam.z+W/2,y:(b.y-c.cam.cy)*c.cam.sy+H/2+28});
  r.end=()=>view.end();
  push(); recv(); c.bars=[]; view.step(ctx,1/fps,W,H);
  return r;
}
const players=n=>Array.from({length:n},(_,i)=>({id:"p"+i,f:"shrimp",tm:i}));
// 不動的場面：大家站好，沒有槍可撿。
function scene(spots,o={}) {
  const w=G.newGun(players(Math.max(3,spots.length)),{n:0,map:0,rnd:rng(7)});
  w.itT=1e9;
  Object.values(w.b).forEach((b,i)=>Object.assign(b,{safe:0},spots[i] ? {x:spots[i][0],y:spots[i][1]} : {x:1400,y:1400}));
  Object.assign(w.b.p0,o);
  return w;
}
const failures=[];
const check=(ok,msg)=>{ if(!ok) failures.push(msg); console.log(ok?"過":"沒過",msg); };
const near=(a,b,d=.12)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))<d;

function views() {
  // 圖 0050–0052：散彈 9 發，站著按住，對手在旁邊。
  for(const [name,foe,am] of [["射程內 240",[740,150],9],["牆後",[430,560],9],["射程外",[1300,150],9]]) {
    const w=scene([[500,150],foe],{g:1,am}), r=rig(w); for(let i=0;i<9;i++) r.tick();
    r.press(); const t=clock; r.tick();
    const s=r.shots()[0];
    check(s && s.at-t<=34,"按住當格開槍："+name+(s?"":"（沒開）"));
    if(name.startsWith("射程內")) check(s && near(s.a,0),"有人看得到就朝他射");
    r.end();
  }
  { // 沒人可瞄，邊走邊按要朝走的方向射。
    const w=scene([[500,150],[1300,1300]]), r=rig(w); r.tick();
    r.pointer("pointerdown",2,100,300); r.pointer("pointermove",2,140,300); r.press(); for(let i=0;i<4;i++) r.tick();
    const s=r.shots(); check(s.length && near(s.at(-1).a,0),"沒人可瞄朝走的方向射"); r.end();
  }
  { // 冷卻中快點一下，也要補上這一槍。
    const w=scene([[500,150],[620,150]],{g:2,am:6}); w.b.p1.hp=1e4; const r=rig(w); r.tick();
    r.press(); r.lift(); r.tick(); for(let i=0;i<20;i++) r.tick();
    r.press(); r.lift(); for(let i=0;i<40;i++) r.tick();
    check(r.shots().length===2,"冷卻中點射不吞："+r.shots().length+"/2"); r.end();
  }
  { // 泡泡裡點一下，泡泡消失就射。
    const w=scene([[500,150],[620,150]],{safe:.5}), r=rig(w); r.tick();
    r.press(); r.lift(); for(let i=0;i<30;i++) r.tick();
    check(r.shots().length===1,"泡泡裡點射不吞："+r.shots().length+"/1"); r.end();
  }
  { // 最後一發的封包沒送到，不能從此按了都沒反應。
    let drop=1; const w=scene([[500,150],[620,150]],{g:1,am:1}); w.b.p1.hp=1e4;
    const r=rig(w,{lose:m=>m.k==="f" && drop-->0}); r.tick(); r.press();
    for(let i=0;i<60;i++) r.tick();
    check(r.shots().length>=3,"掉一包後還能繼續射："+r.shots().length); r.end();
  }
  { // 圖 0059–0061：按住打正下方的人，更近的人路過。
    const w=scene([[500,150],[620,150],[1300,1300]]); w.b.p1.hp=w.b.p2.hp=1e4;
    const r=rig(w); r.tick(); r.press(); for(let i=0;i<8;i++) r.tick();
    Object.assign(w.b.p2,{x:500,y:240}); for(let i=0;i<30;i++) r.tick();
    const late=()=>r.shots().at(-1).a;
    check(near(late(),0),"更近的人路過不換人");
    Object.assign(w.b.p1,{x:500+G.GUNS[0].range+60}); for(let i=0;i<12;i++) r.tick();
    check(near(late(),Math.PI/2,.3),"跑出射程才換人");
    Object.assign(w.b.p1,{x:620}); for(let i=0;i<12;i++) r.tick();
    check(near(late(),Math.PI/2,.3),"換過去就鎖新的人");
    Object.assign(w.b.p2,{x:365,y:420}); for(let i=0;i<12;i++) r.tick();
    check(near(late(),0),"躲到牆後才換人");
    Object.assign(w.b.p2,{x:500,y:240}); w.b.p1.hp=1; for(let i=0;i<10;i++) r.tick();
    check(w.b.p1.d===1 && near(late(),Math.PI/2,.3),"倒下才換人"); r.end();
  }
  { // 圖 0062、0073、0098：對手貼在身邊一圈，加上沿牆。
    let cover=0, own=0, n=0;
    for(const [mx,my] of [[620,170],[600,34],[750,1466],[1466,700],[34,34]]) for(let k=0;k<16;k++) {
      const a=k*Math.PI/8, foe=[mx+Math.cos(a)*70,my+Math.sin(a)*70];
      if(foe.some(v=>v<34||v>1466)) continue;
      const w=scene([[mx,my],foe]); w.b.p0.hp=w.b.p1.hp=1e4; const r=rig(w);
      for(let i=0;i<20;i++) r.tick(false); n++;
      const p=r.at(w.b.p0), z=r.c.cam.z, top=p.y-60*z, mine=r.c.bars.find(b=>b.mine);
      if(!mine || mine.y+13>top+1) own++;
      if(r.c.bars.some(b=>!b.mine && Math.abs(b.x-p.x)<22+23 && b.y-13<p.y && b.y+13>top)) cover++;
      r.end();
    }
    check(!own,"自己的名字在頭頂外："+own+"/"+n+" 次蓋臉"); check(!cover,"貼身時別人的名字不蓋我："+cover+"/"+n+" 次蓋臉");
  }
  { // 圖 0085、0087：對手站到射擊鍵下面。
    let hid=0,n=0,lost=0;
    for(const [mx,my] of [[750,1000],[1000,1300],[1200,1430],[1150,750]]) for(let sx=715;sx<=800;sx+=15) for(let sy=290;sy<=350;sy+=15) {
      const w=scene([[mx,my],[1400,1400],[mx-400,my]]), r=rig(w), c=r.c.cam;
      const x=(sx-W/2)/c.z+c.cx, y=(sy-H/2-28)/c.sy+c.cy;
      if(x>1466 || y>1466 || Math.hypot(x-mx,y-my)>G.VISIBLE) { r.end(); continue; }
      Object.assign(w.b.p1,{x,y}); for(let i=0;i<45;i++) r.tick(false); n++;
      const p=r.at(w.b.p1), l=r.at(w.b.p2);
      if(Math.hypot(p.x-778,Math.max(p.y-45,Math.min(p.y,320))-320)<46) hid++;
      if(l.x<20) lost++;
      r.end();
    }
    check(n>20 && !hid,"射擊鍵底下看得到人："+hid+"/"+n+" 次被蓋"); check(!lost,"讓鏡頭時左邊的人還在畫面："+lost);
  }
}

// 延遲：按下到畫面動、擦牆停頓、碰到與判中。
function net() {
  for(const fps of [30,60]) for(const rtt of [0,200,400]) {
    const w=scene([[500,150],[620,150]]); w.b.p1.hp=1e5; const r=rig(w,{rtt,fps}); for(let i=0;i<fps;i++) r.tick();
    let me; globalThis.App=1; globalThis.probe=q=>me=q.me; r.tick();
    const x=me[0], t=clock; r.pointer("pointerdown",2,100,300); r.pointer("pointermove",2,150,300);
    let go=0; for(let i=0;i<30 && !go;i++) { r.tick(); if(me[0]>x+.01) go=clock-t; }
    const t2=clock; r.press(); r.tick(); const s=r.shots()[0];
    check(go<=1000/fps+1 && s && s.at-t2<=1000/fps+1,`${fps} 格 延遲 ${rtt}：走 ${go.toFixed(1)} ms，射 ${s?(s.at-t2).toFixed(1):"沒射"} ms`);
    r.lift(); r.end();
  }
  { // 斜推磨過每面牆，記連續停住最久幾格。
    let worst=0,frames=0,stop=0;
    for(let map=0;map<3;map++) { A.use(G.GMAP+map);
      for(const [x,y,ww,hh] of A.MAP.w) for(const [bx,by,mx,my] of [[x,y-36,.7,.7],[x+ww,y+hh+36,-.7,-.7],[x-36,y,.7,.7],[x+ww+36,y+hh,-.7,-.7]]) {
        const b={direct:true,x:bx,y:by,mx,my,cd:0}; let run=0;
        for(let i=0;i<30;i++) { const X=b.x,Y=b.y; A.walk(b,D); frames++;
          if(Math.hypot(b.x-X,b.y-Y)<A.SPEED*D*.2) { stop++; worst=Math.max(worst,++run); } else run=0; }
      } }
    check(worst<=3,`擦牆 ${frames} 格，停住 ${stop} 格，最長連續 ${worst} 格`);
  }
  for(const rtt of [0,200,400]) for(const n of [2,4,10]) {
    let hits=0,far=0,far1=0,meHits=0,meFar=0,touch=0,flew=0;
    for(let seed=1;seed<=(n===10?3:6);seed++) {
      const w=G.newGun(players(n),{n:0,map:seed%3,rnd:rng(seed)}), r=rig(w,{rtt,fps:60}), rnd=rng(seed+50); globalThis.HL=[];
      drive(r,"認真",rnd);
      for(const [gap,g,k,mine,,who] of globalThis.HL) {
        if(mine) { flew++; if(gap>2) far1++; }
        if(who==="me") { meHits++; if(gap>2) meFar++; }
      }
      hits+=r.hits; touch+=r.touch; r.end();
    }
    globalThis.HL=null;
    // 落地時才接觸的有 flew 次，其餘判中都是畫面先碰到。
    const unjudged=Math.max(0,touch-(hits-flew));
    console.log(`延遲 ${rtt} ${n} 人：我判中 ${hits}，沒碰到卻判中 ${far1}；我被打中 ${meHits}，沒碰到卻扣 ${meFar}；碰到 ${touch}，碰到沒判約 ${unjudged}`);
    check(!far1 && !meFar,`延遲 ${rtt} ${n} 人沒有隔空扣血`);
  }
}

// 用真的觸控打完一局。
function drive(r,style,rnd) {
  const {w}=r, ids=Object.keys(w.b), me=w.b[ids[0]], bots=ids.slice(1);
  let joy=false, a=0, side=1;
  if(style==="認真" || style==="站著按住") r.press();
  for(let i=0;!G.done(w) && i<5000;i++) {
    if(i%8===0 && (style==="認真" || style==="亂按")) {
      if(!joy) { r.pointer("pointerdown",2,100,300); joy=true; }
      if(style==="亂按") {
        if(i%24===0) a=rnd()*Math.PI*2;
        if(rnd()<.4) { r.press(1); const q=rnd()*Math.PI*2; r.pointer("pointermove",1,778+30*Math.cos(q),320+30*Math.sin(q)); }
        else r.lift(1);
      } else {
        if(rnd()<.45) side=-side; // 不規則變向
        A.use(w.map);
        const foe=bots.map(id=>w.b[id]).filter(o=>!(o.down>0)).sort((p,q)=>Math.hypot(p.x-me.x,p.y-me.y)-Math.hypot(q.x-me.x,q.y-me.y))[0];
        if(foe) { const d=Math.hypot(foe.x-me.x,foe.y-me.y), to=G.toward(w,me,foe.x,foe.y);
          a=d>300 || A.ray(me.x,me.y,Math.atan2(foe.y-me.y,foe.x-me.x),d)<d ? to : to+side*(d<215?2.1:1.5); }
      }
      r.pointer("pointermove",2,100+40*Math.cos(a),300+40*Math.sin(a));
    }
    r.tick(true,bots);
  }
}
function play(sizes) {
  const N=60;
  for(const n of sizes) { let serious=0; for(const style of ["認真","亂按","站著按住","不動"]) {
    let win=0,last=0,tie=0,all=0;
    for(let seed=1;seed<=N;seed++) {
      const w=G.newGun(players(n),{n:0,map:seed%3,rnd:rng(seed*31)}), r=rig(w);
      drive(r,style,rng(seed+9)); r.end();
      const sc=w.sc, top=Math.max(...sc), low=Math.min(...sc);
      if(top===low) all++;
      if(sc.filter(v=>v===top).length>1) tie++; else if(sc[0]===top) win++;
      if(sc[0]===low && top!==low) last++;
    }
    const p=v=>Math.round(v/N*100)+"%";
    console.log(`${n} 人 ${style}：獨得第一 ${p(win)}，墊底 ${p(last)}，第一名並列 ${p(tie)}，全平手 ${p(all)}`);
    if(style==="認真") serious=win;
    else check(win/N<.5/n && win*2<serious,`${n} 人${style}不能佔便宜`);
    check(all/N<.1,`${n} 人${style}全平手不到一成`);
  } }
}
const part=process.argv[2];
if(!part || part==="view") views();
if(!part || part==="net") net();
if(!part || part==="play") play(process.argv[3] ? [+process.argv[3]] : [2,4,10]);
console.log(failures.length ? "有 "+failures.length+" 項沒過" : "槍戰真畫面 PASS");
process.exit(failures.length?1:0);
