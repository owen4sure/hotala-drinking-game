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
import { chart } from "../shared/bang.js";

// 放開後持續連打五秒，每一格都應留在原地。
for (const f of A.FK) {
  const w=A.newWorld([{id:"a",f},{id:"b",f}],false);
  A.setInput(w,"a",1,0);
  A.step(w,1/30);
  A.setInput(w,"a",0,0);
  const {x,y}=w.b.a;
  for(let i=0;i<150;i++){
    A.fire(w,"a",0,500);
    A.step(w,1/30);
    assert.deepEqual([w.b.a.x,w.b.a.y],[x,y],f+" 無目標連打 "+i);
  }
}
for(const d of [120,180,255,281]) {
  const w=A.newWorld([{id:"a",f:"wok"},{id:"b",f:"shrimp"}],false);
  Object.assign(w.b.a,{x:100,y:150});
  Object.assign(w.b.b,{x:100+d,y:150,safe:0});
  assert(A.fire(w,"a",0));
  for(let i=0;i<9;i++) A.step(w,1/30);
  assert(Math.abs(w.b.a.x-100-(d>280.2?0:Math.max(0,d-177)))<.001);
  assert.equal(w.b.b.hp<100,d<=280.2);
}
for(const map of [0,2]){
  A.use(map);
  const [x,y]=A.MAPS[map].w[0];
  for(const my of [-.7,.35,.8]){
    const b={x:x-A.R,y:y+30,brawl:1,mx:Math.sqrt(1-my*my),my,cd:0};
    A.walk(b,1/30);
    assert((b.y-y-30)/my>=.9*A.SPEED/30 && b.x<=x-A.R);
  }
}
for(const f of A.FK) for(const hit of [true,false]){
  const w=A.newWorld([{id:"a",f},{id:"b",f}],false);
  Object.assign(w.b.a,{x:100,y:150,sc:1});
  Object.assign(w.b.b,{x:hit?235:1100,y:150,safe:0});
  A.fire(w,"a",0,135,1,true);
  assert(!w.shots.length && !w.b.a.spin && w.ev.some(e=>e[0]==="warn" && e[4]));
  for(let j=0;j<60;j++)A.step(w,1/30);
  assert.equal(w.ev.filter(v=>v[0]==="hit" && v[6]).length,+hit,f);
  assert.equal(w.ev.filter(v=>v[0]==="miss").length,+!hit,f);
}
{
  const w=A.newWorld([{id:"a",f:"wok"},{id:"b",f:"shrimp"}],false);
  w.left=2.95;
  for(let i=0;i<2;i++){
    Object.assign(w.b.a,{x:100,y:150});
    Object.assign(w.b.b,{x:198,y:150,safe:0,hp:1});
    A.swing(w,"a",0,1,177,25,20);
    A.step(w,1/30);
    assert.equal(w.b.b.down>0,!!i);
  }
}
console.log("四角連打、前撲距離、桌邊、冰櫃、大招與最後回場 PASS");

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
  let acc=0, t=0, beat=0;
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
    while(beat<notes.length && notes[beat].t<=t+1e-10) beat++;
  }
  return {walk:[walker.x,walker.b.cd],snake:[worm.x,worm.y],sumo:ring.at("a"),
    tank:[tank.b.a.x],splash:[water.x],race:[car.x,car.y],dodge:[dodge.x],floor:[floor.x],
    tray:[tray.tick,tray.c[0].x],order:[order.time,order.left],rush:[rush.i,rush.t],shout:[shout.t,shout.seq],
    tug:[tug.t,tug.pos],bang:[beat],fx:[fx.p[0].x,fx.p[0].y,fx.p[0].r],fire};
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
  let at=0;const e={fx,elapsed:()=>at/1000,limit:()=>30,g:{ids:["me"],v:{},order:["me"],since:0},pos:{},me:"me",seed:7,W:390,H:760,live:()=>true,who:noop,face:noop,on:(n,f)=>on[n]=f,
    feel:new Feedback(noop,false),c:{local:true,me:"me",P:()=>({on:true}),raw:()=>"",S:{players:[]}},sess:{now:()=>at,send:noop,on:()=>noop},el:{getBoundingClientRect:()=>({left:0,width:390})}};
  const v=views[k](e);
  v.start?.();
  if(k==="run"||k==="catchG")on.pointerdown({type:"pointerdown",pointerId:1,pointerType:"touch",preventDefault:noop,clientX:305});
  if(k==="catchG") on.pointermove({pointerId:1,clientX:265});
  const seconds={stack:3,run:.4,roach:.8,catchG:.4}[k];
  for(let i=0;i<Math.round(fps*seconds);i++){
    points.length=0;
    at=(i+1)/fps*1000;
    fx.step(1/fps);
    v.step(x,1/fps,390,760);
  }
  v.end?.();
  const p=points.find(([x,y])=>k==="stack"?y< -42&&y> -48:k==="run"?Math.abs(x-89.7)<.01:k==="catchG"?y>425&&y<440&&x!==180:x!==0&&y!==0);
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
    if(x.fillStyle==="#ff7055" && height===4) hp=width;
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

for (const name of ["tag", "seat"]) {
  function walkAt(fps) {
    const p = new Walker(["a", 100, 150]);
    p.b.hold = name === "tag";
    for (let frame = 0; frame < fps * 3; frame++) p.step(.4, 0, frame * 1000 / fps, 1 / fps);
    return p.x;
  }
  const a = walkAt(30), b = walkAt(120);
  assert.ok(a > 100 && Math.abs(a - b) < 1e-6);
  console.log(name, "搖桿走位", a, b);
}

// 亂鬥的觸控、視距、碰撞和同步。

{
  const pair = (f = "shrimp", map = 0) => {
    const w = A.newWorld([{id:"a",f},{id:"b",f:"chop"}],0,map);
    Object.assign(w.b.a,{x:100,y:150,safe:0});
    Object.assign(w.b.b,{x:280,y:150,safe:0});
    return w;
  };
  for (let i=0;i<3;i++) {
    const w = pair("wok",i), p = new Walker(A.snap(w).b[0]);
    for (const d of [1,-1,0]) {
      const x=p.x;
      p.step(d,0,performance.now(),1/60);
      assert(Math.abs(p.x-x-d*A.SPEED/60)<1e-6);
    }
    assert(A.fire(w,"a",0,180,1,false));
    A.step(w,1/30);
    assert.equal(w.b.b.hp,100);
    A.step(w,1/30);
    assert(w.b.b.hp<100 && w.b.b.kx>0);
    for (let j=0;j<92;j++) A.step(w,1/30);
    assert(w.b.b.hp>100-A.FIGHTERS.wok.dmg*.80);
  }
  {
    const w=pair(), b=w.b.a;
    Object.assign(b,{x:256,y:330,mx:1,my:0});
    A.walk(b,1/60);
    assert(b.x<=256 && b.y<330);
    assert.equal(A.ray(250,350,0,610),40);
    const target={x:510,y:350}, clear={x:250,y:50};
    assert.equal(A.autoAim({x:250,y:350,f:"shrimp"},[target,clear],false,null,true)[0],-Math.PI/2);
    assert.equal(A.autoAim({x:250,y:350,f:"wok"},[target],false,null,true),null);
  }
  for (const offset of [51,53]) {
    const w=pair();
    w.b.b.y+=offset;
    A.fire(w,"a",0,300,1,false,.2);
    for(let i=0;i<32;i++) A.step(w,1/30);
    assert.equal(w.b.b.hp<100, offset===51);
  }
  {
    const w=pair(), b=w.b.b;
    Object.assign(b,{x:355,y:590,hp:50,hurt:0,quiet:0,ko:2});
    assert.deepEqual(A.CURTAINS,[]);
    assert.equal(A.snap(w).b.find(r=>r[0]==="b")[23],2);
    for(let i=0;i<80;i++) A.step(w,1/30);
    assert.equal(b.hp,50);
    for(let i=0;i<20;i++) A.step(w,1/30);
    assert(b.hp>50);
    b.down=3;
    for(let i=0;i<90;i++) A.step(w,1/30);
    assert.equal(b.down,0);
    assert.equal(b.hp,100);
  }
  for(const [W,H] of [[844,390],[375,553],[390,760],[360,640]]) {
    const on={},bind=(k,f)=>on[k]=f, packets=[],w=pair(),fx=new FX(),x=canvas();
    const v=views.brawl({me:"a",fx,g:{},W,H,live:()=>true,on:bind,c:{raw:id=>id},feel:new Feedback(noop,false),
      el:{getBoundingClientRect:()=>({left:0,top:0})},sess:{on:bind,live:m=>packets.push(m)}});
    on.w({k:"brawl",at:performance.now(),...A.snap(w)});
    const frame=()=>{fx.step(1/60);v.step(x,1/60,W,H)};
    frame();
    const touch=(type,id,x,y)=>on[type]({type,pointerId:id,clientX:x,clientY:y,preventDefault:noop});
    const X=W-86,Y=H-(H<460?78:118);
    packets.length=0; // 排除開場尚未推桿的靜止封包
    touch("pointerdown",1,86,Y);touch("pointermove",1,108,Y);frame();
    assert(packets.some(m=>m.k==="i"&&m.x===1));
    touch("pointerdown",2,X,Y);touch("pointermove",2,X-55,Y);frame();
    touch("pointermove",2,X,Y);touch("pointerup",2,X,Y);
    const fired=packets.filter(m=>m.k==="f");
    assert.equal(fired.length,1); assert(Math.abs(fired[0].a-Math.PI)<.001);
    for(let i=0;i<24;i++) frame();
    assert.equal(packets.filter(m=>m.k==="f").length,1);
    packets.length=0;
    touch("pointerdown",3,X,Y);touch("pointerup",3,X,Y);frame();
    assert.equal(packets.filter(m=>m.k==="f").length,1);
    assert(!packets.some(m=>m.k==="i"&&m.x===0));
    v.end();
  }
  {
    const w=A.newWorld(Array.from({length:10},(_,i)=>({id:String(i),f:"shrimp"})),0,0);
    const scores=(g={})=>views.brawlStandings(A.snap(w),g,"4");
    assert.equal(scores().last.size,0);
    for(const b of Object.values(w.b)) b.cap=Number(b.id);
    const s=scores();
    assert.deepEqual(s.show.map(r=>r[0]),["9","4","0"]);
    assert.equal(s.rank.get("4"),6);
    assert.deepEqual([...s.last],["0"]);
    w.b[0].cap=1;
    assert.equal(scores().last.size,2);
    w.b[0].ko=1;
    assert.deepEqual([...scores().last],["1"]);
    for(const b of Object.values(w.b)) b.tm=Number(b.id)%2;
    const team=scores({team:1,cpu:{"0":{}}});
    assert.deepEqual(team.avg,[21,25]);
    assert.equal(team.last.size,4);
    assert(!team.last.has("0"));
    const old=A.snap(w);
    old.b.forEach(b=>b.pop());
    assert.equal(views.brawlStandings(old,{},"4").last.size,2);
  }
  for (const n of [2,3,4,6,10,12]) for(let i=0;i<500;i++) {
    const w=A.newWorld(Array.from({length:n},(_,id)=>({id:String(id)})),false,i%3);
    assert(w.caps.length);
    for(const c of w.caps) for(const p of Object.values(w.b))
      assert(Math.hypot(c.x-p.x,c.y-p.y)>A.MAGNET);
    A.step(w,1/30);
    assert(Object.values(w.b).every(b=>!b.cap));
  }
  // 移動放手後，另一指仍可連射。射程外不追著人轉。
  for (const far of [false,true]) for (const drag of [false,true]) {
    const w=pair(), on={}, bind=(k,f)=>on[k]=f, packets=[], fx=new FX(), x=canvas();
    Object.assign(w.b.b,{x:far?1100:260,y:150});
    const view=views.brawl({me:"a",fx,g:{},W:553,H:375,live:()=>true,on:bind,
      c:{raw:id=>id},feel:new Feedback(noop,false),el:{getBoundingClientRect:()=>({left:0,top:0})},
      sess:{on:bind,live:m=>packets.push(m)}});
    on.w({k:"brawl",at:performance.now(),...A.snap(w)});
    const step=()=>{fx.step(1/30); view.step(x,1/30,553,375);};
    const touch=(type,id,X,Y)=>on[type]({type,pointerId:id,clientX:X,clientY:Y,preventDefault:noop});
    step();
    touch("pointerdown",1,90,290); touch("pointermove",1,90,258);
    touch("pointerdown",2,467,297);
    if(drag) touch("pointermove",2,410,297);
    for(let i=0;i<8;i++) step();
    touch("pointerup",1,90,258);
    touch("lostpointercapture",1,90,258);
    const stop=packets[packets.length-1];
    assert.deepEqual([stop.k,stop.x,stop.y],["i",0,0]);
    for(let i=0;i<30;i++) step();
    const shots=()=>packets.filter(m=>m.k==="f");
    assert.equal(shots().length,3);
    assert(shots().every(m=>!m.u && (drag ? Math.abs(m.a-Math.PI)<.001 : far ? m.a< -1.4 : m.a>0 && m.a<.5)));
    touch("pointerup",2,467,297);
    assert.equal(shots().length,3);
    view.end();
  }
  // 兩指交錯放開，瀏覽器接著送正常失去捕捉事件。
  for (const release of ["walk","bolt","pointercancel","lostpointercapture","visibilitychange","blur"]) {
    const on={}, bind=(k,f)=>on[k]=f, packets=[], w=pair(), fx=new FX(), x=canvas();
    const before=globalThis.addEventListener;
    document.addEventListener=globalThis.addEventListener=bind;
    const a=w.b.a;
    a.sc=1;
    const view=views.brawl({me:"a",fx,g:{},W:844,H:390,live:()=>true,on:bind,c:{raw:id=>id},feel:new Feedback(noop,false),
      el:{getBoundingClientRect:()=>({left:0,top:0})},sess:{on:bind,live:m=>{
        packets.push(m);
        if (m.k==="i") A.setInput(w,"a",m.x,m.y,m.n);
        if (m.k==="f") assert(A.fire(w,"a",m.a,m.d,m.s,m.u));
      }}});
    globalThis.addEventListener=before;
    delete document.addEventListener;
    on.w({k:"brawl",at:performance.now(),...A.snap(w)});
    const frame=()=>{view.step(x,1/30,844,390); A.step(w,1/30);};
    const touch=(type,id,X,Y)=>on[type]({type,pointerId:id,clientX:X,clientY:Y,preventDefault:noop});
    frame();
    touch("pointerdown",1,85,300); touch("pointermove",1,125,300);
    touch("pointerdown",2,654,324); touch("pointermove",2,654,250); frame();
    assert.equal(a.mx,1);
    assert.equal(a.sc,1);
    const shots=()=>packets.filter(p=>p.k==="f");
    if (release==="walk" || release==="bolt") {
      const walk=release==="walk", id=walk?1:2;
      touch("pointerup",id,walk?125:654,walk?300:250);
      touch("lostpointercapture",id,0,0);
      assert.equal(a.mx,walk?0:1);
      assert.equal(shots().length,walk?0:1);
      const pos=a.x;
      for(let i=0;i<3;i++) frame();
      assert.equal(a.x===pos,walk);
      touch("pointerup",3-id,walk?654:125,walk?250:300);
      assert.equal(shots().length,1);
      assert.equal(shots()[0].u,1);
      assert(Math.abs(shots()[0].a+Math.PI/2)<.001);
    } else {
      if (release.startsWith("pointer") || release==="lostpointercapture") touch(release,2,654,250);
      else on[release]();
      touch("pointerup",2,654,250);
      for(let i=0;i<16;i++) frame();
      assert.equal(shots().length,0);
    }
    assert.equal(a.mx,0); assert.equal(a.my,0);
    view.end();
  }
  {
    const w=pair(), a=w.b.a, b=w.b.b;
    w.caps=[]; w.capT=10;
    b.hp=1; b.cap=5;
    assert(A.fire(w,"a",0));
    for(let i=0;i<15;i++) A.step(w,1/30);
    assert.deepEqual([a.cap,b.cap,w.caps.length,a.ko],[3,2,0,1]);
    assert.deepEqual(w.ev.find(v=>v[0]==="ko"),["ko","b","a",1,3]);
    assert.deepEqual(A.ITEMS,[["紅豆湯","補血"]]);
    assert.equal(A.MAGNET,3*A.R);
  }
  for (const kind of ["caps","items"]) {
    const w=pair(), a=w.b.a, radius=kind==="caps"?A.MAGNET-A.R:A.ITEM_RADIUS;
    w.caps=[]; w.capT=10; w.b.b.down=1;
    w[kind]=[{i:100,k:0,x:a.x+A.R+radius+1,y:a.y}];
    A.step(w,1/30);
    assert.equal(w[kind].length,1);
    a.x++;
    A.step(w,1/30);
    assert.equal(w[kind].length,0);
  }
  // 大招只在放手時送出。空場保留大招，拖曳優先於自瞄。
  for (const mode of ["tap","drag","empty","cancel"]) {
    const on={},bind=(k,f)=>on[k]=f,packets=[],w=pair(),fx=new FX(),x=canvas();
    w.b.a.sc=1;
    if (mode==="empty") w.b.b.down=2;
    const v=views.brawl({me:"a",fx,g:{},W:844,H:390,live:()=>true,on:bind,c:{raw:id=>id},feel:new Feedback(noop,false),
      el:{getBoundingClientRect:()=>({left:0,top:0})},sess:{on:bind,live:m=>packets.push(m)}});
    on.w({k:"brawl",at:performance.now(),...A.snap(w)});
    v.step(x,1/60,844,390);
    const touch=(type,y)=>on[type]({type,pointerId:2,clientX:654,clientY:y,preventDefault:noop});
    touch("pointerdown",324);
    if (mode==="drag" || mode==="cancel") touch("pointermove",250);
    const shots=()=>packets.filter(m=>m.k==="f");
    assert.equal(shots().length,0);
    touch("pointerup",mode==="drag"?250:324);
    assert.equal(shots().length,mode==="cancel" || mode==="empty"?0:1);
    if (mode==="empty") assert.equal(w.b.a.sc,1);
    if (shots().length) {
      const m=shots()[0];
      assert.equal(m.u,1);
      assert(Number.isFinite(m.a));
      if (mode==="tap") assert.equal(m.a,0);
      if (mode==="drag") assert(Math.abs(m.a+Math.PI/2)<.001);
      assert(A.fire(w,"a",m.a,m.d,m.s,true));
      assert.equal(w.b.a.sc,0);
    }
    v.end();
  }
  // 單程 60 ms 加正負 25 ms 抖動，雙向獨立丟包。
  let seed=771, back=0, lost=0, sent=0;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<40;i++){
    const w=pair(),p=new Walker(A.snap(w).b[0]),q=[],due=[0,0];
    let now=0;
    const queue=(k,fn)=>{
      sent++;
      if(rnd()<.02){ lost++; return; }
      due[k]=Math.max(due[k],now+35+50*rnd());q.push([due[k],fn]);
    };
    for(let j=0;j<360;j++){
      now=j*1000/60;
      for(let k=0;k<q.length;) if(q[k][0]<=now) q.splice(k,1)[0][1]();else k++;
      if(!(j%2)){ A.step(w,1/30);const m=A.snap(w);queue(1,()=>p.ack(m.b[0],now)); }
      const x=p.x,m=p.step(1,0,now,1/60);
      if(m)queue(0,()=>A.setInput(w,"a",m.x,m.y,m.n));
      if(p.x<x-.01)back++;
    }
  }
  console.log("直走 14400 格", {sent,lost,back});
  assert.equal(back,0);
  console.log("熱炒大亂鬥 PASS");
}

// 取實際圓盤、球心及送往裁判的輸入。含跨半場、折返、貼邊和小推。
{
  const {tank}=await import("../js/tankview.js");
  const random=rng(730), clock=globalThis.performance;
  let ms=10000;
  globalThis.performance={now:()=>ms};
  try {
    for (const kind of ["brawl","tank"]) {
      const on={}, bind=(k,f)=>on[k]=f, fx=new FX(), x=canvas(), dots=[];
      const list=[{id:"a",f:"shrimp"},{id:"b",f:"chop"}];
      const game=kind==="tank"?K:A, w=game===K?K.newTank(list,{rnd:random}):A.newWorld(list,0,0);
      let input, worst=0, tested=0, live=true;
      const fired=[];
      const view=(game===K?tank:views.brawl)({me:"a",fx,g:{ph:"count"},W:844,H:390,live:()=>live,on:bind,
        c:{raw:id=>id},who:noop,feel:new Feedback(noop,false),el:{getBoundingClientRect:()=>({left:0,top:0})},
        sess:{on:bind,now:()=>ms,live:m=>{if (m.k==="i") input=m; if(m.k==="f") fired.push(m);}}});
      x.ellipse=(X,Y,r)=>{if (game===A && (r===58 || r===28)) dots.push([X,Y,r]);};
      x.drawImage=(img,X,Y,w,h)=>{if(game===K && img.W===134 && img.H===140) dots.push([X+w/2,Y+h/2]);};
      const touch=(type,X,Y)=>on[type]({type,pointerId:1,pointerType:"touch",clientX:X,clientY:Y,preventDefault:noop});
      const draw=(dt=.04)=>{ms+=dt*1000; dots.length=0; fx.step(dt); view.step(x,dt,844,390);};
      if(game===K) { live=false; touch("pointerdown",750,310); touch("pointerup",750,310); }
      on.w({k:kind,at:ms,...game.snap(w)}); draw();
      if(game===K) {
        assert.equal(fired.length,0);
        live=true; draw();
        assert.equal(fired.length,1,"倒數點放，開局補射");
        touch("pointerup",750,310); draw();
        assert.equal(fired.length,1);
        fired.length=0;
      }
      for(let j=0;j<24;j++){
        let X=random()*420,Y=61+random()*328;
        touch("pointerdown",X,Y); draw();
        const disk=()=>game===K?dots[0]:dots.find(q=>q[2]===58);
        assert(Math.hypot(disk()[0]-X,disk()[1]-Y)<.01);
        for(let i=0;i<25;i++){
          const r=i%3?random()*240:6+random()*13,a=random()*Math.PI*2;
          X=disk()[0]+r*Math.cos(a); Y=disk()[1]+r*Math.sin(a);
          touch("pointermove",X,Y); draw([.04,1/60,1/120][i%3]);
          const center=disk(), knob=dots[dots.indexOf(center)+(game===K?1:2)];
          assert(Math.hypot(X-center[0],Y-center[1])<=42.001);
          const dx=knob[0]-center[0],dy=knob[1]-center[1];
          if(r<(game===K?3.15:5.28)){
            assert(!input.x && !input.y && Math.hypot(dx,dy)<.001); continue;
          }
          assert(Math.hypot(dx,dy)>0 && Math.hypot(input.x,input.y)>0,JSON.stringify({kind,dx,dy,input,r}));
          const err=Math.abs(Math.atan2(dx*input.y-dy*input.x,dx*input.x+dy*input.y))*180/Math.PI;
          worst=Math.max(err,worst); tested++;
          assert(err<1,kind+" 偏差 "+err);
        }
        touch("pointerup",X,Y); draw();
        assert(!input.x && !input.y);
      }
      if(game===K) {
        live=false; draw(); touch("pointerdown",750,310); draw();
        assert.equal(fired.length,0);
        live=true; draw();
        assert.equal(fired.length,0,"按住瞄準，放開才發射");
        touch("pointerup",750,310); draw();
        assert.equal(fired.length,1);
      }
      console.log(kind,"推桿",tested,"最大角差",worst);
      view.end();
    }
  } finally { globalThis.performance=clock; }
}

// 同一處十二人，自己排第一、焦點第二，全部都有名字。
for(const [W,H] of [[553,375],[640,360],[844,390]]) {
  const e={c:{raw:id=>"客人"+id},g:{},sess:{},fx:{calm:true}};
  const plates=views.arenaLabels(e),x=canvas();
  plates.lock("9",0);
  for(let i=0;i<12;i++) {
    const b=[String(i),750,750,0,80,2,0,0,10+i];
    plates.add(b,{x:750,y:750,hp:80,hv:80},i===0,-1,false,false,"#fff");
  }
  const boxes=plates.draw(x,W,H,750,750,.78,0,()=>2,false,0,false,[]).filter(q=>q.player!=null);
  assert.equal(new Set(boxes.map(q=>q.player)).size,12);
  assert.equal(boxes[0].player,"0"); assert.equal(boxes[1].player,"9");
  // 名字固定在各自頭上，不為了閃避跳位，也不蓋在操作鍵上面。
  for(const b of boxes) assert.equal(b.x,W/2);
  assert.equal(e.plate,null);
}
{
  const w=A.newWorld(Array.from({length:10},(_,i)=>({id:String(i),f:"chop"})));
  w.b[0].cap=10;w.b[3].cap=9;
  assert.deepEqual(views.brawlStandings(A.snap(w),{},"0").show.map(b=>b[0]),["0","3"]);
}
for(const hit of [false,true]) {
  const w=A.newWorld([{id:"a",f:"shrimp"},{id:"b",f:"wok"}]);
  Object.assign(w.b.a,{x:100,y:155,sc:1,hp:1});
  Object.assign(w.b.b,{x:238,y:155,safe:0});
  A.fire(w,"a",hit?0:Math.PI,150,1,true);
  A.swing(w,"b",Math.PI,1,177,25);
  assert(w.b.a.down>0);
  for(let j=0;j<60;j++)A.step(w,1/30);
  assert.equal(w.ev.some(v=>v[0]==="miss"),!hit);
  assert.equal(w.ev.some(v=>v[0]==="hit" && v[6]),hit);
}
console.log("十二人名牌、領先者與倒地大招 PASS");
{
  const on={},bind=(k,f)=>on[k]=f, packets=[], fx=new FX(), x=canvas(), g={ph:"count"};
  const w=A.newWorld([{id:"a",f:"chop"},{id:"b",f:"wok"}]);
  const view=views.brawl({me:"a",fx,g,W:844,H:390,live:()=>g.ph==="play",on:bind,c:{raw:id=>id},
    feel:new Feedback(noop,false),el:{getBoundingClientRect:()=>({left:0,top:0})},
    sess:{on:bind,live:m=>packets.push(m)}});
  const touch=(type,id,X,Y)=>on[type]({type,pointerId:id,clientX:X,clientY:Y,preventDefault:noop});
  const frame=()=>view.step(x,1/60,844,390);
  on.w({k:"brawl",at:performance.now(),...A.snap(w)});
  frame();
  touch("pointerdown",1,82,310); touch("pointermove",1,51,310);
  touch("pointerdown",2,758,310);
  frame(); assert(!packets.some(m=>["f","s"].includes(m.k)));
  g.ph="play"; frame();
  assert(packets.some(m=>m.k==="i" && m.x===-1));
  assert.equal(packets.filter(m=>m.k==="f").length,1);
  touch("pointermove",1,82,344); touch("pointerdown",3,708,220);
  frame(); assert(!packets.some(m=>m.k==="s"));
  assert(packets.filter(m=>m.k==="i").at(-1).y>.95);
  view.end();
}
console.log("倒數雙手首格、轉向不誤觸舊技能 PASS");

{
  const on={},positions=[],fx=new FX();
  const e={fx,elapsed:()=>0,g:{ids:[],v:{}},seed:5,live:()=>true,
    feel:new Feedback(noop,false),on:(k,f)=>on[k]=f,sess:{send:noop},el:{}};
  const g=views.catchG(e),x=canvas(positions);
  function draw(){
    positions.length=0;g.step(x,1/60,844,390);
    return positions.find(([,y])=>y>430 && y<434)[0];
  }
  draw();
  on.pointerdown({pointerId:1,clientX:657,preventDefault:noop});
  assert.equal(draw(),180);
  const move=clientX=>{ on.pointermove({pointerId:1,clientX});return draw(); };
  assert(move(581)<180);
  assert.equal(move(1000),322);
  assert(move(999)<322);
  assert.equal(move(0),38);
  assert(move(1)>38);
  on.pointerdown({pointerId:2,clientX:300,preventDefault:noop});
  on.pointermove({pointerId:2,clientX:330});
  on.pointerup({pointerId:1,clientX:1});
  const x0=draw();
  on.pointermove({pointerId:2,clientX:410});
  assert(draw()>x0+50);
  g.end();
}

// 發射包遺失時也要在畫面接觸後才顯示命中。
{
  const shots = new Shots("a",()=>false,34);
  const hit = ["hit","a",10,0,"b",12];
  shots.confirm(hit,{at:200,b:[["a",100,160]],e:[hit,["x",12,140,160,9]]});
  const events = shots.step(1/60,190,210,["a"],()=>[150,160],()=>true);
  const p = events.find(e=>e[0]==="land")[2].replay;
  assert.equal(p.x,190);
  assert(Math.hypot(p.x-150,p.y-160)<=34+p.r);
}
{
  const walker = new Walker(["a",100,100], (b,dt)=>{b.x+=dt*b.mx*120});
  walker.keepHeading = true;
  walker.step(1,0,0,1/60);
  walker.ex=52;
  const start=walker.x;
  walker.step(1,0,120,1/60);
  assert(walker.x>start && walker.ex<52);
}

// 鎖人、落點和實際扣血共用同一份座標。
{
  const w=A.newWorld([{id:"a",f:"shrimp"},{id:"b"},{id:"c"}],false);
  const {a,b,c}=w.b;
  Object.assign(a,{x:100,y:100,safe:0});
  Object.assign(b,{x:220,y:100,safe:0});
  Object.assign(c,{x:100,y:300,safe:0});
  assert.equal(A.autoAim(a,[b,c],false,null,true,Math.PI/2)[0],Math.PI/2);
  assert.equal(A.autoAim(a,[b,c],false,null,true)[0],0);
  c.y=620;
  assert.equal(A.autoAim(a,[c],false,null,true),null);
  assert(A.fire(w,"a",Math.PI/2,520));
  for(let i=0;i<33;i++) A.step(w,1/30);
  assert.equal(c.hp,A.HP);
  a.am=0; a.still=2; a.rl=.6;
  const m=A.snap(w);
  assert.equal(m.wait.a,18);
  assert.equal(m.reload.a,10);
}
for(const sup of [false,true]) for(const dodge of [false,true]) {
  const w=A.newWorld([{id:"a",f:"bottle"},{id:"b"}],false);
  const {a,b}=w.b;
  Object.assign(a,{x:80,y:120,sc:1,safe:0});
  Object.assign(b,{x:310,y:120,vx:A.SPEED,mx:1,safe:0});
  const aim=A.autoAim(a,[{...b,x:b.x-.2*A.SPEED}],sup,null,true,null,.2);
  assert(aim);
  assert(A.fire(w,"a",aim[0],aim[1],1,sup));
  for(let i=0;i<48;i++) {
    if(dodge && i===2)b.mx=-1;
    A.step(w,1/30);
  }
  assert.equal(b.hp<100,!dodge);
}
console.log("大亂鬥方向鎖定、視野、換彈與提前量 PASS");

// 同一支手指追原目標，第三人靠近時只有點按或拖向他才改打他。
for (const mode of ["hold","tap","drag","super","empty"]) {
  const w=A.newWorld(["a","b","c"].map(id=>({id,f:"shrimp"})),false);
  const {a,b,c}=w.b;
  Object.assign(a,{x:100,y:100,safe:0,sc:1});
  Object.assign(b,{x:300,y:100,safe:0});
  Object.assign(c,{x:100,y:400,safe:0});
  const on={},bind=(k,f)=>on[k]=f,fx=new FX(),x=canvas(),packets=[],feel=new Feedback(noop,true);
  const v=views.brawl({me:"a",fx,g:{},W:844,H:390,live:()=>true,on:bind,c:{raw:id=>id},feel,
    el:{getBoundingClientRect:()=>({left:0,top:0})},sess:{on:bind,live:m=>packets.push(m)}});
  let at=performance.now();
  const frame=()=>{on.w({k:"brawl",at:at+=33,...A.snap(w)});fx.step(1/30);v.step(x,1/30,844,390)};
  frame();
  c.y=130;
  if(mode==="empty") b.down=c.down=1;
  for(let j=0;j<12;j++)frame();
  const touch=(type,X,Y)=>on[type]({type,pointerId:1,clientX:X,clientY:Y,preventDefault:noop});
  const bolt=mode==="super" || mode==="empty", X=bolt?654:758;
  touch("pointerdown",X,290);
  if(mode==="drag")touch("pointermove",X,350);
  if(mode!=="tap")for(let j=0;j<6;j++)frame();
  const fired=()=>packets.filter(p=>p.k==="f");
  if(bolt)assert.equal(fired().length,0);
  touch("pointerup",X,mode==="drag"?350:290);
  if(mode==="empty") {
    assert.equal(fired().length,0);
    assert.equal(feel.text,"附近沒人");
  } else {
    assert.equal(fired().length,1,mode);
    assert(Math.abs(fired()[0].a-(["drag","tap"].includes(mode)?Math.PI/2:0))<.01,mode);
  }
  v.end();
}
console.log("大亂鬥追人、點按、拖曳、放大及空場 PASS");

// 同一支手指按住，差四十步距時先走再出手，不穿桌。
for (const f of A.FK) {
  const w=A.newWorld([{id:"a",f},{id:"b"}],false), {a,b}=w.b;
  Object.assign(a,{x:80,y:130,safe:0});
  Object.assign(b,{x:a.x+A.reach(f,false)+40,y:a.y,safe:0});
  const on={},bind=(k,fn)=>on[k]=fn, fx=new FX(),x=canvas(), sent=[];
  const view=views.brawl({me:"a",fx,g:{},W:844,H:390,live:()=>true,on:bind,c:{raw:id=>id},
    feel:new Feedback(noop,true),el:{getBoundingClientRect:()=>({left:0,top:0})},
    sess:{on:bind,live:m=>{
      if(m.k==="i") A.setInput(w,"a",m.x,m.y,m.n);
      if(m.k==="f") {
        sent.push(a.x);
        assert(A.fire(w,"a",m.a,m.d,m.s,m.u));
      }
    }}});
  on.w({k:"brawl",at:performance.now(),...A.snap(w)});
  view.step(x,1/60,844,390);
  assert(!A.signal(a,b,false));
  const touch=type=>on[type]({type,pointerId:1,clientX:758,clientY:312,preventDefault:noop});
  touch("pointerdown");
  for(let i=0;i<36 && !sent.length;i++) {
    const before=a.x;
    view.step(x,1/60,844,390); A.step(w,1/60);
    if(!sent.length) assert(a.x-before<=A.SPEED/60+.01);
  }
  touch("pointerup");
  assert.equal(sent.length,1,f);
  assert(sent[0]>115 && sent[0]<144,f+" 只補一步");
  for(let i=0;i<40;i++)A.step(w,1/30);
  assert(b.hp<100,f);
  view.end();
}
{
  const w=A.newWorld([{id:"a",f:"wok"},{id:"b",f:"shrimp"}],false),{a,b}=w.b;
  Object.assign(a,{x:100,y:145,hp:1,sc:1,safe:0});
  Object.assign(b,{x:278,y:145,safe:0,vx:172});
  assert(!A.signal(a,b,false,.1));
  assert(!A.signal(a,b,true));
  Object.assign(b,{x:220,vx:0});
  assert(A.signal(a,b,true));
  assert(A.fire(w,"a",0,120,1,true));
  A.swing(w,"b",Math.PI,1,177,25);
  assert(a.down && !a.sc);
  for(let i=0;i<8;i++)A.step(w,1/30);
  assert.equal(w.ev.filter(v=>v[0]==="hit" && v[6]).length,1);
  assert(w.ev.findIndex(v=>v[0]==="sup")<w.ev.findIndex(v=>v[0]==="ko"));
}
console.log("大亂鬥四角補步、亮圈與倒下前施放 PASS");
