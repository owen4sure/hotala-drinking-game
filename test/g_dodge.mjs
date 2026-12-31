// nice node test/g_dodge.mjs。固定種子、裁判 30 Hz、畫面 60 Hz。
import assert from "node:assert/strict";
import * as D from "../shared/dodge.js";
import {Live,compactFrame,expandFrame} from "../shared/live.js";
const noop=()=>{}, dt=1/60;
let now=0;
function context(canvas={}) {
  const ctx=new Proxy({globalAlpha:1,measureText:t=>({width:String(t).length*13}),
    fillText:t=>canvas.text=t},{get:(o,k)=>k in o ? o[k] : ()=>ctx});
  return ctx;
}
Object.assign(globalThis,{performance:{now:()=>now},addEventListener:noop,removeEventListener:noop,
  localStorage:{getItem:()=>"1"},matchMedia:()=>({matches:false}),
  document:{hidden:true,createElement:()=>({getContext(){return context(this);}})}});
const {DodgeSync,dodge}=await import("../js/dodgeview.js");
const {rng}=await import("../js/fx.js");
const make=(n,seed=1)=>D.newDodge(Array.from({length:n},(_,i)=>({id:"p"+i})),false,0,rng(seed));
const packet=(w,at)=>({at,r:1,k:"dodge",...D.snap(w)});
const failures=[];
function check(ok,label) { if(!ok) failures.push(label); }

// 記錄真正畫筆的圖層、名字和出手動作，不比較截圖。
function screen(n,W,H,calm) {
  const w=make(n), [a,b]=w.list, ctx=context(), on={}, bind=(k,f)=>on[k]=f, sent=[];
  Object.assign(a,{x:490,y:320,safe:1});
  Object.assign(b,{x:566,y:320,safe:1});
  for (let i=2;i<n;i++) Object.assign(w.list[i],{x:380+(i%4)*80,y:i<6 ? 240 : 400,safe:1});
  w.floor=[];
  const v=dodge({W,H,me:a.id,g:{map:0},on:bind,live:()=>true,c:{raw:id=>id},
    fx:{draw:noop,calm},el:{getBoundingClientRect:()=>({left:0,top:0})},
    sess:{on:bind,live:m=>sent.push(m)}});
  let ops=[], ring, nameX, arm=0, trails=[], path;
  ctx.drawImage=(s,x)=>{ if(s.text==="你") nameX=x; ops.push(s.text || s.W); };
  ctx.ellipse=(x,y,r,h)=>{ if(r===39) ring=ops.length; };
  ctx.moveTo=(x,y)=>path=[x,y];
  ctx.lineTo=(x,y)=>{ if(path && path[0]===-9 && path[1]===-16) trails.push(x); };
  ctx.stroke=()=>{ if(ctx.lineWidth===14) arm++; };
  function draw(t) { now=t; ops=[]; arm=0; trails=[]; v.step(ctx,dt,W,H); }
  function finger(type,pointerId,clientX) {
    on[type]({type,pointerId,clientX,clientY:H-60,preventDefault:noop});
  }
  now=0; on.w(packet(w,0)); draw(0);
  const front=ring>ops.lastIndexOf(80), last=ops.indexOf("你")>ops.lastIndexOf("p1");
  const x=nameX;
  finger("pointerdown",1,60); finger("pointermove",1,90); draw(1000/60);
  assert(nameX>x && sent.some(m=>m.k==="i" && m.x>0));
  finger("pointerup",1,90);
  a.ball=1; a.safe=b.safe=0; b.x=820;
  on.w(packet(w,33)); draw(34);
  finger("pointerdown",2,W-60); finger("pointerup",2,W-60);
  const f=sent.find(m=>m.k==="f"); assert(f);
  draw(50); const reach=arm, start=-trails[0];
  for(let i=1;i<=10;i++) draw(50+i*1000*dt);
  D.input(w,a.id,f); now=234; on.w(packet(w,67)); draw(235);
  const echo=arm;
  for(let i=1;i<=5;i++) draw(235+i*1000*dt);
  const tail=-trails[0];
  v.end();
  return {front,last,start,tail,reach,echo};
}

// 相對軌跡的垂距正負各掃一次，球與對手同步起跑。其他玩家留在底線。
function crosses(n,rtt) {
  let fp=0,fn=0,landFar=0,missing=0,overlap=0,defense=0,hits=0,count=0;
  for(const speed of [-162,0,162]) for(let gap=-125;gap<=125;gap++) {
    const w=make(n), [a,b]=w.list, lag=rtt*60/2000;
    w.floor=[]; w.ballCount=1;
    Object.assign(a,{x:200,y:335,ball:1});
    const travel=(500-229)/D.THROW;
    Object.assign(b,{x:500,y:335-speed*travel+gap*Math.hypot(1,speed/D.THROW)});
    w.list.slice(2).forEach((p,i)=>Object.assign(p,{x:150+100*i,y:595}));
    const live=new Live({S:{g:{r:1}}}); live.kind="dodge"; live.w=w;
    const up=[],down=[];
    let tick=0,prev,expanded,land=0,touched=false,seen=false;
    const phones=[a,b].map(p=>new DodgeSync(p.id,false,0,m=>up.push([tick+lag,p.id,m])));
    const net=phones[0], initial=packet(w,-rtt/2);
    for(const phone of phones) phone.push(initial,0);
    net.step(0,dt,0,0); phones[1].step(0,0,0,speed/D.SPEED);
    net.press(0); assert(net.release(0,0));
    for(;tick<100;tick++) {
      while(up.length && up[0][0]<=tick) { const [,id,m]=up.shift(); live.msg(id,m); }
      if(tick%2) {
        D.step(w,2*dt);
        const m=packet(w,(tick+1)*1000*dt);
        down.push([tick+lag,compactFrame(m,prev)]); prev=m;
      }
      const ms=(tick+1)*1000*dt;
      while(down.length && down[0][0]<=tick) {
        expanded=expandFrame(down.shift()[1],expanded); for(const phone of phones) phone.push(expanded,ms);
      }
      for(const phone of phones) {
        const ev=phone.step(ms,dt,0,phone===net ? 0 : speed/D.SPEED), p=phone.players[b.id];
        const near=s=>s && Math.hypot(s.x-p.x,s.y-p.y)<=49.00001;
        if(p.hp && phone.shots.L.some(s=>(s.mine || s.lag!==undefined) && near(s))) {
          if(phone===net) touched=true; else seen=true;
        }
        for(const [k,s,h] of ev) if(k==="land") {
          land++; if(h.id!==b.id || !near(s)) landFar++;
        }
      }
    }
    assert.equal(a.throws,1); count++; hits+=a.k;
    if(a.k && Math.abs(gap)>49) fp++;
    if(!a.k && Math.abs(gap)<=49) fn++;
    if(land!==2*a.k || phones.some(phone=>phone.players[a.id].score!==a.k)) missing++;
    if(!a.k && touched) overlap++;
    if(!a.k && seen) defense++;
  }
  return {count,hits,fp,fn,landFar,missing,overlap,defense};
}
function wall(n) {
  let stops=0;
  for(const side of [-1,1]) for(const vertical of [false,true]) {
    const w=make(n), a=w.list[0], net=new DodgeSync(a.id,false,0,noop);
    w.list.slice(1).forEach((p,i)=>Object.assign(p,{x:360+i%3*130,y:240+Math.floor(i/3)*90}));
    a.x=vertical ? 540+420*side : 300; a.y=vertical ? 300 : 358+240*side;
    net.push(packet(w,0),0);
    const axis=vertical ? "y" : "x";
    for(let i=1;i<=2500;i++) {
      const p=net.players[a.id], before=p[axis], sign=(i-1)%120<60 ? 1 : -1;
      net.step(i*1000*dt,dt,vertical ? .8*side : .6*sign,vertical ? .6*sign : .8*side);
      if((p[axis]-before)*sign<.01) stops++;
    }
  }
  return stops;
}
function games(n,random) {
  let wins=0,ties=0;
  for(let seed=1;seed<=60;seed++) {
    const w=make(n,seed), hero=w.list[seed%n], rand=rng(seed+300);
    for(let i=0;!D.done(w);i++) {
      assert(i<1500);
      D.bot(w,hero.id,2*dt);
      if(random && i%7===0) for(const p of w.list) if(p!==hero) {
        const a=rand()*Math.PI*2;
        D.input(w,p.id,{k:"i",x:Math.cos(a),y:Math.sin(a)});
        D.input(w,p.id,{k:"f",a:rand()*Math.PI*2});
      }
      D.step(w,2*dt); w.ev.length=0;
    }
    const rows=D.result(w);
    if(rows[0].score===rows[1].score) ties++;
    else if(rows[0].id===hero.id) wins++;
  }
  return {wins,ties,total:60};
}
for(const n of [2,4,10]) {
  const screens=[];
  for(const [W,H] of [[553,375],[760,390],[844,390]]) for(const calm of [false,true]) {
    const s=screen(n,W,H,calm); screens.push(s);
    check(s.front && s.last,"腳圈與名字被覆蓋");
    check(s.reach===+!calm && !s.echo,"回包重播揮臂");
    check(s.start<40,"剛出手拖尾遮臉");
    check(s.tail>72,"自己的拖尾和對手一樣短");
  }
  console.log(n,"首格 16.67 ms",JSON.stringify(screens[0]),"前景",screens.filter(s=>s.front&&s.last).length,"/6");
  const stops=wall(n); console.log(n,"擦牆",stops,"/10000"); assert.equal(stops,0);
  for(const rtt of [0,200,400]) {
    const r=crosses(n,rtt); console.log(n,rtt,JSON.stringify(r));
    check(!r.fp && !r.fn && !r.landFar && !r.missing,"跨格接觸");
    check(!r.overlap && !r.defense,"兩端畫面重疊未得分");
  }
  console.log(n,"亂按",games(n,true),"不動",games(n,false));
}
assert.deepEqual([...new Set(failures)],[]);
