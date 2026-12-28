import assert from "node:assert/strict";
import { Shots } from "../js/sync.js";
import { Feedback, FX } from "../js/fx.js";

for (const [W,H] of [[375,553],[390,760],[844,390]]) {
  const words = [], pulses = [], bars = [];
  const f = new Feedback(p => pulses.push(p), false);
  const x = {
    save(){}, restore(){}, beginPath(){}, roundRect(){}, fill(){},
    fillText(t,a,b){ words.push([t,a,b]); },
    fillRect(a,b,w,h){ bars.push([a,b,w,h,this.fillStyle]); }
  };
  assert.equal(f.hintAlpha,1);
  f.used = true; f.hint = .25; f.step(.125);
  assert.equal(f.hintAlpha,.5);
  f.step(.2);
  assert.equal(f.hintAlpha,0);
  f.clock(10.1); f.draw(x,W,H);
  assert.equal(bars.length,0);
  for (let s=10;s>=1;s--) {
    f.clock(s); f.clock(s-.2);
    f.draw(x,W,H);
    assert.equal(bars.at(-1)[2], W*s/10);
    assert.ok(bars.at(-1)[3] <= 5);
  }
  assert.deepEqual(pulses,[[12,70,12],10,10,10]);
  f.clock(0); bars.length=0;
  f.impact(false); f.draw(x,W,H);
  const hit = bars.at(-1);
  f.impact(true); f.draw(x,W,H);
  assert.notEqual(hit[4],bars.at(-1)[4]);
  assert.ok(bars.every(([a,,w]) => a+w<=4 || a>=W-4));
  f.score(); f.step(.25); f.score(); f.draw(x,W,H);
  assert.match(words.at(-1)[0],/連拿 2 次/);
  f.down(1.2,"掉下去了"); f.draw(x,W,H);
  assert.match(words.at(-1)[0],/掉下去了.*2 秒回場/);
  f.down(0); f.draw(x,W,H);
  assert.match(words.at(-1)[0],/回來了/);
  const count=pulses.length;
  f.down(0);
  assert.equal(pulses.length,count);
  assert.ok(words.every(([,a,b]) => a===W/2 && b>=H-45));
  f.step(3); words.length=0; f.score(); f.draw(x,W,H);
  assert.equal(words.length,0);
}
for (const me of ["a","b"]) {
  const S = new Shots(me, (s,dt) => { s.x += s.vx*dt; return false; },34);
  const bullet = { x:0,y:0,vx:500,vy:0,rad:8,i:1,o:"a" };
  if (me === "a") S.mine(bullet,1,0); else S.add(bullet,0);
  const frame = () => S.step(.016,0,0,["a","b"],i=>[i==="a"?0:80,0],(a,b)=>a!==b);
  const events = Array.from({length:8},frame).flat();
  assert.equal(events.filter(e=>e[0]==="touch").length,1);
  assert.equal(S.hp("b",0),0);
  const h = S.confirm(["hit","b",10,0,"a",1],{at:650,e:[]});
  assert.equal(S.hp("b",650),10);
  assert.equal(frame().filter(e=>e[0]==="land").length,1);
  assert.ok(Math.abs(h.point.x-80) <= 34+h.point.r);
  assert.equal(S.hp("b",650),0);
}
globalThis.matchMedia = () => ({matches:true});
const fx = new FX();
fx.shake(20); fx.burst(0,0,80); fx.pop("得分",10,20); fx.step(.1);
assert.deepEqual(fx.off(),[0,0]);
assert.ok(fx.p.length<=3);
assert.equal(fx.t[0].y,20);
console.log("倒數、命中、連得、回場位置及減少動態 PASS");

// 單程 75 到 225 毫秒，兩向各自掉包。量第一個非零半徑及裁判確認。
const { duel } = await import("./net.mjs");
const { rng } = await import("../js/fx.js");
globalThis.matchMedia = () => ({matches:false});
for (const cfg of [{gun:0},{f:"shrimp"}]) {
  const r = rng(29), lat = [];
  const result = duel({...cfg, transit:()=>75+150*r(), drop:()=>r()<.03, onTouch(s) {
    const f = new FX();
    f.glance(s.x,s.y,true);
    let visible = false;
    const x = {beginPath(){},stroke(){},fill(){},arc(a,b,r){if(r>0) visible=true;}};
    for(let i=0;i<30;i++) {
      f.draw(x);
      if (visible) { lat.push(i*1000/60); return; }
      f.step(1/60);
    }
    assert.fail("沒有接觸提示");
  }});
  const stats = a => [a.length,...[.5,.95,1].map(q=>Math.round(a.sort((a,b)=>a-b)[Math.floor((a.length-1)*q)]*10)/10)];
  console.log(cfg,"樣本數、中位、P95、最大 ms，畫面",stats(lat),"確認",stats(result.own));
  assert.ok(lat.length && result.own.length && lat.every(t=>t===0));
}

import { bladePoint, nextShot, Walker, Worm, Ring } from "../js/sync.js";
import * as A from "../shared/arena.js";
import * as G from "../shared/gun.js";
import * as D from "../shared/dodge.js";
import * as F from "../shared/floor.js";
import * as K from "../shared/tank.js";
import * as S from "../shared/splash.js";
import * as R from "../shared/race2.js";
import * as U from "../shared/sumo.js";
import * as M from "../shared/mini.js";
import * as Rush from "../shared/rush.js";
import * as Shout from "../shared/shout.js";
import * as Tug from "../shared/tug.js";
import { sweep } from "../shared/slide.js";
import { chart } from "../shared/bang.js";

// 沒有裁判回包，預測接觸只留一瞬白光。
for (const gun of [false,true]) for (const fps of [30,120]) {
  const shots = new Shots("a",gun?G.fly:A.flyShot,A.R);
  let n=0;
  const f=new FX(()=>n++);
  shots.mine((gun?G.volley(0,100,150,0):A.volley("shrimp",100,150,0,180))[0],1,0);
  for(let i=0;i<fps;i++){
    f.step(1/fps);
    for (const [k,s,id,x,y] of shots.step(1/fps,0,0,["a","b"],id=>[id==="a"?100:270,150],(a,b)=>a!==b)){
      assert.ok(["touch","gone"].includes(k));
      if(k==="touch"){
        assert.ok(Math.hypot(x-270,y-150)<=A.R+s.rad);
        f.glance(x,y,s.mine);
      }
    }
    assert.equal(shots.hp("b",Infinity),0);
    assert.equal(shots.dying("b"),false);
    assert.equal(shots.hits.length+f.t.length,0);
  }
  assert.equal(n,1); assert.equal(f.p.length,0);
}
assert.ok(bladePoint(100,150,0,-.3,.3,195,250,150));
assert.equal(bladePoint(100,150,0,-.3,.3,195,330,150),null);
assert.equal(bladePoint(100,150,0,-.3,.3,195,100,300),null);
assert.equal(bladePoint(100,150,0,-.3,.3,195,100,150),null);

const list=[{id:"a",tm:0,f:"shrimp"},{id:"b",tm:1,f:"shrimp"}];
function sample(fps) {
  const dt=1/fps, fx=new FX(), worm=new Worm(), ring=new Ring("a");
  fx.add({x:0,y:0,vx:200,vy:-50,g:500,d:.94,l:2,vr:4});
  worm.sync(["a",700,700,0,1],0);
  ring.w=U.newRing(list,rng(1)); U.dash(ring.w,"a",0,.6);
  const walker=new Walker(["a",100,150]);
  Object.assign(walker.b,{cd:A.CD,dash:.19});
  const tank=K.newTank(list,{rnd:rng(1)}), splash=S.newSplash(list,false,1,rng(1)), race=R.newRace(list,{rnd:rng(1)});
  const car=new Walker([], (b,t)=>R.drive(race.m,b,t),1/120), water=new Walker([], (b,t)=>S.move(splash,b,t),1/120);
  car.b=race.b.a; water.b=splash.b.a;
  const tankP=new Walker([], (b,t)=>K.drive(b,t,tank.grid),1/120); tankP.b=tank.b.a;
  const floor={mx:1,my:0,x:0,y:0,bound:999}, dodge=D.newDodge(list,false).b.a;
  dodge.mx=1; tank.b.a.mx=1;
  const tray=M.newTray(7), order=M.newOrder(7), rush=Rush.newRush(7);
  const shout=Shout.newShout([["a","b"]],Shout.panels(["a","b"],a=>a)), tug=Tug.newTug(["a"],["b"]), random=rng(3);
  const notes=chart(7).notes, due=G.GUNS.map(()=>0), fire=due.slice();
  let acc=0, t=0, slide=0, beat=0;
  for(let i=0;i<fps;i++){
    const now=i*1000/fps;
    for(let j=0;j<due.length;j++) if(now>=due[j]){
      fire[j]++; due[j]=nextShot(now,due[j],G.GUNS[j].cd);
    }
    t+=dt; fx.step(dt); walker.step(1,0,now,dt); worm.step(1,dt,now); ring.run(t*1000);
    car.step(.1,0,now,dt); water.step(1,0,now,dt);
    tankP.step(1,0,now,dt); D.move(dodge,dt); F.move(floor,dt);
    acc+=dt;
    while(acc+1e-10>=.01){acc-=.01;M.trayTick(tray,.1,0);}
    M.orderStep(order,dt); Rush.tick(rush,t); Shout.step(shout,dt,random); Tug.step(tug,dt);
    slide=sweep(7,1,t*1000);
    while(beat<notes.length && notes[beat].t<=t+1e-10) beat++;
  }
  return {walk:[walker.x,walker.b.cd],snake:[worm.x,worm.y],sumo:[...ring.at("a"),ring.w.b.a.cd],
    tank:[tank.b.a.x],splash:[water.x],race:[car.x,car.y],dodge:[dodge.x],floor:[floor.x],
    tray:[tray.tick,tray.c[0].x],order:[order.time,order.left],rush:[rush.i,rush.t],shout:[shout.t,shout.seq],
    tug:[tug.t,tug.pos],slide:[slide],bang:[beat],fx:[fx.p[0].x,fx.p[0].y,fx.p[0].r],fire};
}
const low=sample(30),high=sample(120);
for(const k in low) low[k].forEach((v,i)=>assert.ok(Math.abs(v-high[k][i])<1e-6,k+" "+v+" / "+high[k][i]));
console.log("30 / 120 格一秒比對",low);

// 取實際畫筆落點，包含折返後的蒸籠與跳躍中的角色。
const noop=()=>{};
function canvas(transforms) {
  const gradient=()=>({addColorStop:noop});
  return new Proxy({globalAlpha:1,getTransform:()=>({a:1}),measureText:()=>({width:40}),createLinearGradient:gradient,
    createRadialGradient:gradient,translate(x,y){transforms?.push([x,y]);}}, {get:(o,k)=>o[k]??noop});
}
Object.assign(globalThis,{window:{},addEventListener:noop,removeEventListener:noop,
  document:{hidden:true,createElement:()=>({getContext:()=>canvas()})}});
const views=await import("../js/arcade.js");
function drawLocal(k,fps) {
  const points=[],x=canvas(points),on={},fx=new FX();
  fx.calm=true;
  const e={fx,g:{},seed:7,W:390,H:760,live:()=>true,who:noop,face:noop,on:(n,f)=>on[n]=f,
    feel:new Feedback(noop,false),c:{local:true,S:{players:[]}},sess:{send:noop},el:{getBoundingClientRect:()=>({left:0,width:390})}};
  const v=views[k](e);
  if(k==="run"||k==="catchG")on.pointerdown({preventDefault:noop,clientX:305});
  const seconds={stack:3,run:.4,roach:.8,catchG:.4}[k];
  for(let i=0;i<Math.round(fps*seconds);i++){
    points.length=0;
    fx.step(1/fps);
    v.step(x,1/fps,390,760);
  }
  v.end?.();
  const p=points.find(([x,y])=>k==="stack"?y< -42&&y> -48:k==="run"?Math.abs(x-109.2)<.01:k==="catchG"?y>620&&y<630:x!==0&&y!==0);
  assert.ok(p,k+" 沒有取到位置");
  return p;
}
for (const k of ["run","stack","catchG","roach"]){
  const a=drawLocal(k,30),b=drawLocal(k,120);
  assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<.01,k+" "+a+" / "+b);
  console.log(k,a,b);
}

// 畫出揮鏟，故意不送任何命中封包。
for (const fps of [30,120]) {
  const on={}, bind=(k,f)=>on[k]=f, x=canvas(), calls=[];
  const w=A.newWorld([{id:"a",f:"wok"},{id:"b",f:"shrimp"}],0,0);
  Object.assign(w.b.a,{x:100,y:150,safe:0});
  Object.assign(w.b.b,{x:280,y:150,safe:0});
  let frame=0;
  const fx=new FX(()=>calls.push(frame));
  const v=views.brawl({me:"a",fx,g:{},W:844,H:390,live:()=>true,on:bind,who:noop,face:noop,
    el:{getBoundingClientRect:()=>({left:0,top:0})},c:{raw:id=>id},feel:new Feedback(noop,false),
    sess:{on:bind,live:noop}});
  on.w({k:"brawl",at:performance.now(),...A.snap(w)});
  const draw=()=>{fx.step(1/fps);v.step(x,1/fps,844,390);};
  draw();
  for(const type of ["pointerdown","pointerup"]) on[type]({type,pointerId:1,clientX:758,clientY:310,preventDefault:noop});
  for(frame=1;frame<=fps;frame++) {
    draw();
    assert.equal(fx.t.length,0);
    assert.equal(w.b.b.hp,A.HP);
  }
  assert.equal(calls.length,1);
  assert.ok(calls[0]/fps<.12);
  const sent = A.fire(w,"a",0,180,1,false);
  assert.ok(sent);
  for (let i=0;i<4;i++) A.step(w,1/30);
  const packet=A.snap(w);
  assert.ok(packet.e.some(e=>e[0]==="hit" && e[1]==="b"));
  // 舊版近戰等 hit，量單次出手到回包，再扣第一個畫面接觸時間。
  const r=rng(29), waits=[];
  for (let i=0;i<500;i++) {
    const up=75+150*r(),down=75+150*r();
    if (r()<.03 || r()<.03) continue;
    const confirm=Math.ceil((up+4000/30+down)*fps/1000);
    waits.push((confirm-calls[0])*1000/fps);
  }
  waits.sort((a,b)=>a-b);
  console.log("揮鏟",fps,"接觸到回包中位 ms",waits[waits.length>>1],"提示同格");
  on.w({k:"brawl",at:performance.now()+1,...packet});
  draw();
  assert.ok(fx.t.some(p=>Number(p.t)>0));
  v.end();
}

// 真正的畫面邏輯：擋掉回包後，對手血條每格都必須存在且滿格。
const { gun }=await import("../js/gunview.js");
for (const g of [false,true]) for(const fps of [30,120]){
  const on={},bind=(k,f)=>on[k]=f,x=canvas(),fx=new FX(()=>touches++);
  const w=g?G.newGun(list,{rnd:rng(9)}):A.newWorld(list,0,0);
  Object.assign(w.b.a,{x:100,y:150,safe:0});
  Object.assign(w.b.b,{x:280,y:150,safe:0});
  let touches=0,hp=0,full=0; // 第一格是滿血，之後不能變短
  x.fillRect=(x0,y0,width,height)=>{
    if(x.fillStyle==="#ff7055" && height===5) hp=width;
  };
  const view=(g?gun:views.brawl)({me:"a",fx,g:{goal:w.goal},W:844,H:390,live:()=>true,on:bind,who:noop,face:noop,
    el:{getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture:noop},c:{raw:id=>id},feel:new Feedback(noop,false),
    sess:{on:bind,live:noop}});
  on.w({k:g?"gun":"brawl",at:performance.now(),...(g?G:A).snap(w)});
  const draw=()=>{hp=0;fx.step(1/fps);view.step(x,1/fps,844,390);assert.ok(hp>10,"血條寬 "+hp); full||=hp; assert.equal(hp,full);};
  draw();
  for(const type of ["pointerdown","pointerup"])on[type]({type,pointerId:1,clientX:758,clientY:310,preventDefault:noop});
  for(let i=0;i<fps;i++)draw();
  assert.equal(touches,1);assert.equal(fx.t.length,0);view.end();
}
console.log("兩款未確認的接觸不跳數字、不扣血、不倒地 PASS");

for(const name of ["tag","seat"]) {
  const rules=await import("../shared/"+name+".js");
  function dash(fps) {
    const p=new Walker(["a",100,150]);
    p.b.dash=rules.DASH;
    p.b.hold=name==="tag";
    const ready=[];
    for(let frame=0;frame<fps*3;frame++){
      const t=frame/fps;
      if(t>=rules.DASH_CD+.05 && !ready.length) ready.push(t);
      p.step(.4,0,t*1000,1/fps);
    }
    return [p.x,ready[0]];
  }
  const a=dash(30),b=dash(120);
  assert.ok(Math.abs(a[0]-b[0])<1e-6 && Math.abs(a[1]-b[1])<=1/30);
  console.log(name,"衝刺後位置與可再按時間",a,b);
}
