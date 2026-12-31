// 車後視角與權威物理。手機 60 Hz，房間 30 Hz。
import assert from "node:assert/strict";
import { GAMES } from "../shared/games.js";
import * as R from "../shared/race2.js";
import { Live, compactFrame } from "../shared/live.js";
import { Table, freshState } from "../shared/engine.js";
globalThis.document={hidden:true};
globalThis.matchMedia=()=>({matches:false});
globalThis.addEventListener=()=>{};
const { RaceSync }=await import("../js/raceview.js");
const { rng }=await import("../js/fx.js");
const dt=1/30, ids=Array.from({length:10},(_,i)=>({id:"r"+i}));
const world=(map,n=2,rnd=rng(42))=>R.newRace(ids.slice(0,n),{map,circuit:true,rnd});
for(let map=0;map<3;map++){
  const w=world(map),b=w.list[0],m=w.m;
  for(let j=0;j<100;j++)for(const side of [-1,1]){
    const s=j*m.L/100;
    R.point(m,s,0,b);
    Object.assign(b,{s,d:0,a:b.road,v:R.SPEED,chase:true,mx:side,push:0});
    for(let i=0;i<6;i++)R.drive(m,b,dt);
    assert(b.d*side>0 && R.angle(b.a-b.road)*side>0);
  }
}
{
  const w=world(0),b=w.list[0];
  Object.assign(b,{my:1,v:R.SPEED,chase:true});
  for(let j=0;j<30;j++)R.drive(w.m,b,dt);
  assert.equal(b.gas,0);
  for(let j=0;j<90;j++){ b.mx=j%30<15?1:-1;R.drive(w.m,b,dt);assert.equal(b.gas,0);assert.equal(b.charge,0); }
  assert.equal(b.nitro,0);assert.equal(b.boost,0);
  b.s=w.m.half+80; b.d=0; R.point(w.m,b.s,b.d,b); b.a=b.road;
  for(let j=0;j<150;j++){b.mx=j%30<15?.53:.28;R.drive(w.m,b,dt);}
  assert.equal(b.nitro,2);
  b.my=b.mx=0;R.drive(w.m,b,dt);assert(b.boost);
  b.boost=0;
  for(const s of [NaN,1.5,1,1])R.input(w,b.id,{k:"gas",s});
  assert.equal(b.nitro,1);assert.equal(b.cans,1);
  assert.equal(b.boost,1.55);
}
{
  const T=new Table(freshState("room")), L=new Live(T,()=>{},()=>{});
  let now=1e12;T.now=()=>now;
  for(const {id} of ids.slice(0,4))T.addPlayer(id,id,[0,0]);
  T.act("r0","lob","race2");T.act("r0","start");
  const g=T.S.g, start={k:"start",r:g.r};
  L.msg("r1",start);now=g.due-400;L.msg("r0",start);L.msg("r1",start);L.msg("r2",{...start,r:-1});
  now+=140;L.msg("r3",start);now+=260;T.pump();L.sync();clearInterval(L.tm);
  assert(L.w.b.r0.boost>1&&!L.w.b.r1.boost&&!L.w.b.r2.boost);
  assert(L.played.has("r0") && L.w.b.r0.steered && !L.inactive().includes("r0"));
  assert(L.w.b.r3.boost>L.w.b.r0.boost);
  assert.deepEqual(L.w.ev.filter(v=>v[0]==="start").sort(),[["start","r0",0],["start","r3",1]]);
  L.stop();
}
{
  const r=rng(18),w=world(1,10,r),a=w.list[0],queue=[];
  let now=0,prev,back=0,max=0,frames=0,bytes=0,old=0,last,base;
  const defer=f=>{if(r()>.03)queue.push([now+120+60*(r()-.5),f]);};
  const sync=new RaceSync(a.id,1,m=>defer(()=>R.input(w,a.id,m)),true);sync.chase=true;
  for(let j=0;j<2400;j++){
    now=j*1000/60;
    for(let i=queue.length-1;i>=0;i--)if(queue[i][0]<=now)queue.splice(i,1)[0][1]();
    if(!(j%2)){
      for(const b of w.list)if(b!==a)R.bot(w,b.id,dt);
      R.step(w,dt);
      const msg={k:"race2",r:2,at:now,...R.snap(w)},legacy={...msg,b:msg.b.map(row=>row.slice(0,26))};
      bytes+=JSON.stringify(compactFrame(msg,j%60?last:null)).length;
      old+=JSON.stringify(compactFrame(legacy,j%60?base:null)).length;
      base=legacy;last=msg;defer(()=>sync.push(msg,now));
    }
    sync.step(now,dt/2,.41*Math.sin(now*.003),j%210<50);
    const p=sync.players[a.id]; if(!p)continue;
    if(prev){
      const dx=p.x-prev[0],dy=p.y-prev[1];
      if(dx*Math.cos(p.a)+dy*Math.sin(p.a)<-.5) back++;
      max=Math.max(max,Math.hypot(dx,dy));frames++;
    }
    prev=p.pos;
  }
  console.log({frames,back,max,bytes,old});
  assert(max<13 && back/frames<.01 && bytes<old*1.06);
}
// 只看前方道路的方位，延遲 250ms 後才動手。
let finish=0,upper=0,total=0;
for(let j=0;j<36;j++){
  const r=rng(118+j), w=world(j%3,6,r), b=w.list[j%6],queue=[];
  for(let i=0;i<2300&&!w.end&&!b.time;i++){
    if(i%3===0){
      const p=R.point(w.m,b.s+270), bearing=R.angle(Math.atan2(p.y-b.y,p.x-b.x)-b.a);
      queue.push({at:w.t+.25,x:Math.max(-1,Math.min(1,bearing*1.3+(r()-.5)*.27))});
    }
    if(queue[0]?.at<=w.t){
      const x=queue.shift().x;
      R.input(w,b.id,{k:"i",x,u:true,y:+(Math.abs(x)>.28),n:i+1});
      if(b.nitro)R.input(w,b.id,{k:"gas",s:i+1});
    }
    for(const o of w.list)if(o!==b)R.bot(w,o.id,dt);
    R.step(w,dt);
  }
  finish+=+!!b.time;upper+=+(b.rank<=3);total+=b.time||75;
}
console.log({finish,upper,average:total/36});
assert(finish>=34);
assert(total/36>=35 && total/36<=45 && upper>=11 && upper<=25);

// RACE_PORT 指向已啟動的本機靜態站。
if(process.env.RACE_PORT){
  const {chromium,bin}=await import("./lib/browser.mjs");
  const origin="http://127.0.0.1:"+Number(process.env.RACE_PORT);
  const browser=await chromium.launch({headless:true,executablePath:bin,args:["--mute-audio","--enable-gpu","--use-angle=metal","--ignore-gpu-blocklist","--disable-background-networking"]});
  try {
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:"block"});
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.route("**/*",r=>r.request().url().startsWith(origin+"/")?r.continue():r.abort());
    await page.addInitScript(()=>localStorage.setItem("ht.mute","1"));
    await page.goto(origin+"/?guest=小東");
    await page.waitForFunction(()=>window.stage?.drawn);
    await page.getByText("跟電腦練",{exact:true}).first().click();
    await page.waitForFunction(()=>window.App?.sess);
    await page.evaluate(()=>{
      const s=App.sess;
      for(let i=4;i<10;i++)s.T.addPlayer("r"+i,"同桌"+i,[0,0,1,3,2,0,0,0],true);
      const raf=window.requestAnimationFrame;
      window.samples=[];window.tableDraws=0;
      const render=stage.r.render.bind(stage.r);
      stage.r.render=(...args)=>{if(stage.racing)tableDraws++;return render(...args);};
      window.requestAnimationFrame=f=>raf.call(window,t=>{
        const a=performance.now();
        f(t);
        if(stage.racing && f.name==="run" && s.S.g?.ph==="play")samples.push([t,performance.now()-a]);
      });
      s.act("lob","race2");s.act("start");
    });
    await page.waitForFunction(()=>samples.length>180);
    const summary=await page.evaluate(()=>{
      const canvas=document.querySelector(".raceRoad");
      window.ctxRace=canvas.getContext("webgl2");
      const times=samples.map(row=>row[1]).sort((a,b)=>a-b);
      return {cars:App.sess.L.w.list.length,tableDraws,frames:times.length,p95:times[Math.floor(.95*times.length)],fps:1000*(times.length-1)/(samples[times.length-1][0]-samples[0][0])};
    });
    console.log(summary);assert.equal(summary.cars,10);assert.equal(summary.tableDraws,0);
    await page.evaluate(()=>App.sess.act("menu"));
    await page.waitForFunction(()=>!stage.racing&&!document.querySelector(".raceRoad")&&ctxRace.isContextLost());
    assert.deepEqual(errors,[]);
    console.log("換款釋放 PASS");
  } finally {await browser.close();}
}

// 手機尚未收到回包就能用兩瓶，舊封包不能回補。
{
  const w=world(0), b=w.list[0], sent=[];
  const phone=new RaceSync(b.id,0,m=>sent.push(m),true);
  const frame=t=>phone.push({r:1,at:t,...R.snap(w)},t);
  frame(0); assert(!phone.gas(1)); assert(!sent.length);
  b.nitro=2; b.v=245; frame(33);
  assert(phone.gas(34)); assert(phone.P.b.v>245 && phone.P.b.boost>0);
  assert(phone.gas(35)); assert(phone.P.b.boost>=3);
  frame(66); assert(!phone.gas(67)); assert.equal(phone.fuel,0);
  R.input(w,b.id,sent[0]); frame(99); assert.equal(phone.fuel,0);
  R.input(w,b.id,sent[1]); frame(132); assert.equal(phone.fuel,0);
  assert.equal(b.cans,2); assert(Math.abs(phone.P.b.boost + phone.play.rtt/1000 - b.boost)<1e-7);
}
// 氮氣當格生效，重送不重扣，連點延長。
for(const boost of [0,.4,1.55]){
  const w=world(0), b=w.list[0], tap={k:"gas",s:7};
  Object.assign(b,{nitro:2,boost,slow:.3,v:245});
  R.input(w,b.id,tap);
  assert.equal(b.cans,1); assert.equal(b.nitro,1);
  assert.equal(b.boost,boost+1.55); assert(b.v>245 && !b.slow);
  R.input(w,b.id,tap);
  assert.equal(b.cans,1);
  assert.equal(w.ev.filter(v=>v[0]==="gas").length,1);
  assert.equal(R.snap(w).b[0][27],7);
  R.input(w,b.id,{k:"gas",s:8});
  assert.equal(b.boost,boost+1.55+1.55); assert.equal(b.cans,2);
  R.step(w,2);R.input(w,b.id,tap);assert.equal(b.cans,2);
}
{
  const w=world(0), b=w.list[0];
  b.steered=true; b.s=w.m.L-3; b.v=245; b.nitro=1;
  R.point(w.m,b.s,b.d,b); b.a=b.road;
  R.input(w,b.id,{k:"gas",s:1});
  R.step(w,dt); assert(b.time>0 && b.time<3/245);
  R.step(w,2); assert(!R.done(w)); R.step(w,8); assert(R.done(w)); assert(Math.abs(w.t-w.first-10)<1e-7);
}
for(let map=0;map<3;map++){
  const w=world(map),b=w.list[0];
  const water=w.m.spots.find(u=>u.k==="water");
  Object.assign(b,{s:water.s-80,d:-55,v:245,chase:true});
  R.point(w.m,b.s,b.d,b);b.a=b.road;
  while(!b.wet && b.s<water.s){
    assert(Math.hypot(b.x-water.x,b.y-water.y)>R.radius(b)+35);
    R.step(w,dt);
  }
  assert.equal(b.wet,1);assert(b.slow>0);
  assert(Math.hypot(b.x-water.x,b.y-water.y)<=R.radius(b)+35);
}
console.log("氮氣即時生效、延長、重送、衝線、水窪接觸 PASS");
{
  const w=world(0), [a,b]=w.list, T=new Table(freshState("room"));
  T.addPlayer(a.id,"甲"); T.addPlayer(b.id,"乙",[0,0],true);
  T.begin("race2");
  GAMES.race2.tick(T,T.S.g);
  const L=new Live(T,()=>{},()=>{});
  L.sync(); clearInterval(L.tm); L.w=w; L.played.add(a.id);
  let result;
  L.done=r=>{result=r;};
  w.t=a.time=40; a.s=w.m.L; w.left=5;
  b.s=a.s-120; R.point(w.m,b.s,b.d,b); b.a=b.road;
  const skip={k:"skip",r:T.S.g.r};
  L.msg(a.id,skip); assert(!result);
  L.T.S.mode="solo";
  L.msg(b.id,skip); assert(!result);
  L.msg(a.id,skip); assert(result && b.time>a.time && R.done(w));
  assert.deepEqual(result.map(x=>x.id).sort(),[a.id,b.id].sort());assert.deepEqual(result.idle,[]);L.stop();
}

// 用實際相機、車輪與地面網格驗證投影，僅替換 GPU 輸出。
{
  const T=await import("../vendor/three.js"),{chaseView}=await import("../js/race3.js");
  const noop=()=>{},ctx=new Proxy({},{get:()=>noop});
  let scene,cam;
  class Renderer {
    constructor(){this.domElement={addEventListener:noop,removeEventListener:noop,remove:noop};}
    setSize(){} dispose(){} forceContextLoss(){}
    render(s,c){scene=s;cam=c;}
  }
  globalThis.devicePixelRatio=1;
  document.documentElement={classList:{contains:()=>false}};
  document.createElement=()=>({getContext:()=>ctx});
  const stage={drawn:true,three:{...T,WebGLRenderer:Renderer},schedule:noop};
  const view=chaseView({me:"r0",c:{stage},g:{map:0},el:{before:noop},fx:{calm:true}},world(0).m,()=>"#fe9921");
  const project=(mat,x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(mat).project(cam);
  function inside(p,polygon){
    let hit=false;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
      const a=polygon[i],b=polygon[j];
      if((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
    }
    return hit;
  }
  let count=0,hits=0;
  for(const kind of ["water","pad"])for(const sign of [-1,1])for(let i=0;i<20;i++){
    const w=world(0),b=w.list[0],u=w.m.spots.find(p=>p.k===kind);
    Object.assign(b,{s:u.s-95,d:(kind==="water"?-55:10)+sign*(i*3+1.5),v:197,chase:true,steered:true});
    R.point(w.m,b.s,b.d,b); b.a=b.road;
    const net=new RaceSync(b.id,0,noop,true);
    let visible=false,triggered=false;
    for(let f=0;f<36;f++){
      const t=f*1000/30;
      R.step(w,dt); net.push({at:t,...R.snap(w)},t+31);
      for(let j=0;j<2;j++){
        const events=net.step(t+31+j*1000/60,dt/2),p=net.players[b.id];
        view.draw(ctx,844,390,p,[p],t/1000,dt/2);
        const wheels=[],mat=new T.Matrix4();
        let shape;
        for(const mesh of scene.children)if(mesh.isInstancedMesh){
          const type=mesh.geometry.type;
          for(let k=0;k<mesh.count;k++){
            mesh.getMatrixAt(k,mat);
            if(type==="CylinderGeometry" && mesh.geometry.parameters.radialSegments===14)
              wheels.push(project(mat,-.5,0,0));
            if(Math.abs(mat.elements[14]+u.x)>.02 || Math.abs(mat.elements[12]-u.y)>.02 || Math.abs(mat.elements[0]-70)>.01)continue;
            if(kind==="water" && type==="CircleGeometry"){
              const pos=mesh.geometry.attributes.position;
              shape=Array.from({length:pos.count-1},(_,h)=>project(mat,pos.getX(h+1),pos.getY(h+1),0));
            }else if(kind==="pad" && type==="BoxGeometry")
              shape=[[-.5,-.5],[-.5,.5],[.5,.5],[.5,-.5]].map(([x,z])=>project(mat,x,0,z));
          }
        }
        assert.equal(wheels.length,2);
        const contact=!!shape && wheels.some(p=>inside(p,shape));
        if(events.some(v=>v[0]===kind && v[1]===b.id)){
          assert(contact,"事件當格接地 "+[kind,sign,i,f]);triggered=true;
        }
        visible ||= contact;
      }
    }
    assert.equal(visible,triggered,[kind,sign,i].join());
    assert.equal(visible,!!(kind==="water"?b.wet:b.pads));
    count++;hits+=+visible;
  }
  assert(hits>0&&hits<count);
  console.log("左右投影",count,"接觸",hits,"閃過",count-hits);
  function rims(w,team){
    const q=R.snap(w).b;
    const cars=team.map((p,i)=>({...p,q:q[i]}));
    view.draw(ctx,844,390,cars[0],cars,0,dt);
    const disc=scene.children.find(m=>m.geometry?.type==="CircleGeometry");
    const edges=[];
    for(let k=0;k<disc.count;k++){
      const mat=new T.Matrix4();disc.getMatrixAt(k,mat);
      if(Math.abs(mat.elements[0]-56)>.01)continue;
      edges.push([-1,1].map(side=>project(mat,side*.5,0,0).x));
    }
    return edges;
  }
  for(const side of [-1,1])for(let i=0;i<20;i++){
    const w=world(0),[a,b]=w.list;
    a.d=0;b.d=side*(46.5+i);
    for(const p of w.list){p.s=125;R.point(w.m,p.s,p.d,p);}
    const [other,mine]=rims(w,[a,b]);
    R.step(w,dt);
    assert.equal(Math.abs(a.push)>0,side>0?mine[1]>=other[0]:mine[0]<=other[1]);
    const v=world(0),car=v.list[0];
    car.s=125;car.d=side*(v.m.edge-18.5-i);R.point(v.m,car.s,car.d,car);
    const [edge]=rims(v,[car]);
    // 直道紅白護欄的內側底邊，取跨過車心的三角形。
    let rail;
    for(const mesh of scene.children)if(!mesh.isInstancedMesh && mesh.geometry){
      const pos=mesh.geometry.attributes.position;
      for(let k=0;k<pos.count;k+=3){
        const x=pos.getX(k);
        if(Math.abs(x+v.m.rad-side*v.m.edge)>.01 || pos.getY(k)!==0 || pos.getY(k+1)!==15)continue;
        if(-pos.getZ(k)<=car.s && -pos.getZ(k+2)>=car.s)rail=new T.Vector3(x,.9,-car.s).project(cam).x;
      }
    }
    assert(Number.isFinite(rail));
    R.step(v,dt);assert.equal(car.scrape,side>0?edge[1]>rail:edge[0]<rail);
    if(car.scrape)assert.equal(Math.abs(car.d)+28,v.m.edge);
  }
  view.end();
  console.log("左右擦車與護欄各 40 組 PASS");
}
{
  const w=world(0),b=w.list[0];
  Object.assign(b,{s:w.m.half+80,d:0,v:197,chase:true,mx:.38});
  R.point(w.m,b.s,b.d,b); b.a=b.road;
  for(let i=0;i<160;i++){
    R.drive(w.m,b,dt);
    if(b.nitro)R.input(w,b.id,{k:"gas",s:i+1});
  }
  assert.equal(b.cans,0);
  assert.equal(b.nitro,0);
  b.mx=0;R.drive(w.m,b,dt);assert(!b.released);
  const line=world(1,10);
  for(const a of line.list)for(const b of line.list)if(a!==b)assert(Math.hypot(a.x-b.x,a.y-b.y)>56);
  assert.equal(new Set(line.list.map(b=>b.s)).size,4);
  const human=world(0),[a,c]=human.list;
  Object.assign(a,{s:600,d:-120,steered:true});Object.assign(c,{s:200,d:120,steered:true});
  for(const b of human.list)R.point(human.m,b.s,b.d,b);
  R.step(human,dt);assert.equal(a.pull,c.pull);assert(c.catchGas>a.catchGas);
  console.log("定舵不能集滿、放手噴射、十人起跑、真人落後不補速 PASS");
}

// 固定推、放手與連點氮氣都不能一路自動跑完。
for(let map=0;map<3;map++)for(const turn of [0,-1,-.2,.2,1]){
  const w=world(map), [a,b]=w.list;
  for(let i=0;i<1500&&!w.end;i++){
    R.input(w,a.id,{k:"i",n:i+1,x:i<4?.2:turn,u:true});
    if(a.nitro)R.input(w,a.id,{k:"gas",s:i+1});
    R.bot(w,b.id,dt); R.step(w,dt);
  }
  assert(b.time>0 && !a.time && b.s>a.s);
}

// 同一輸入持續六秒，直路放手與定舵都不能變成煞車。
for(const turn of [0,.42,1,-1]){
  const w=world(0),b=w.list[0];
  w.m={...w.m,spots:[]};
  Object.assign(b,{steered:true,v:196,s:0,d:0});
  R.point(w.m,0,0,b);
  let wall=false;
  for(let i=0;i<180;i++){
    R.input(w,b.id,{k:"i",n:i+1,x:turn});
    if(i===62){b.nitro=1;R.input(w,b.id,{k:"gas",s:1});}
    const speed=b.v, s=b.s;
    R.step(w,dt);
    if(!i && turn)assert(b.d*turn>0);
    if(b.boost && !b.scrape)assert(b.v>=speed);
    if(b.scrape){wall=true;assert(Math.abs(R.angle(b.a-b.road))<1e-6);}
    assert(b.s>s && b.v>=196*.7);
  }
  assert(turn===0 || wall);
  b.mx=0;
  R.step(w,.99);
  assert(b.v>=196*.8 && Math.abs(R.angle(b.a-b.road))<.01);
}
{
  const release=n=>{
    const w=world(0), b=w.list[0];
    Object.assign(b,{s:w.m.half+100,v:196,mx:.6});
    R.point(w.m,b.s,b.d,b);b.a=b.road;
    for(let i=0;i<n;i++)R.drive(w.m,b,dt);
    assert(b.gas>0 || b.nitro);
    b.mx=0;R.drive(w.m,b,dt);
    assert(b.released && b.boost>0);
    return b.boost;
  };
  for(const fps of [30,60,120]){
    const w=world(0),b=w.list[0];
    Object.assign(b,{s:w.m.half+100,v:196,mx:.6});
    R.point(w.m,b.s,b.d,b);b.a=b.road;
    for(let i=0;i<Math.ceil(.15*fps)-1;i++)R.drive(w.m,b,1/fps);
    assert(!b.gas && !b.slip);
    b.mx=0; R.drive(w.m,b,1/fps);
    assert(!b.released && !b.boost);
  }
  assert(release(5)>1 && release(5)<release(12) && release(12)<release(45));
  const w=world(0),a=w.list[0],pad=w.m.spots[0];
  Object.assign(a,{s:pad.s-30,d:10,v:282,boost:1});
  R.point(w.m,a.s,a.d,a);
  R.step(w,dt);assert(a.pads && a.v>282);
  const gate=w.m.lanes.find(p=>p.entry);
  const lane=d=>{
    const v=world(0),b=v.list[0];
    Object.assign(b,{d,s:gate.s,v:196,steered:true});
    R.point(v.m,b.s,d,b);b.a=b.road;
    for(let i=0;i<60;i++){b.mx=.5;R.step(v,dt);}
    return b;
  };
  const cut=lane(w.m.split+65);
  assert(cut.cuts && cut.s>lane(0).s);
}
{
  const {status,liveScores,reason}=await import("../js/seen.js");
  const c={S:{game:"race2"},g:{A:["a","b"],B:["c","d"]},me:"a"};
  assert.match(reason(c,{...c.g,sums:[7,3],sc:[3,7]}),/輸，名次合計多 4/);
  for(const game of ["tag","floor","brawl","gun","tank","dodge"]){
    c.S.game=game;
    const b=["a","b","c","d"].map((id,i)=>{const q=[id];q[8]=q[19]=i;return q;});
    const m={b,standing:[["a",999],["b",-1]]};
    const score=liveScores(game,{},m);
    const low=["tag","floor"].includes(game);
    const line=status({...c,g:{}},{current:{standing:m.standing}},score);
    if(game==="floor"){
      // 即時分數仍是第一，場下只告訴你喝不喝。
      assert.deepEqual(score.map(q=>q[1]),[-0,-1,-2,-3]);
      assert.equal(line,"目前不用喝");
      assert.equal(status({...c,g:{},me:"d"},{current:{standing:m.standing}},score),"目前你喝，再少摔 2 次");
    } else assert.match(line,low?/第 1 名/:game==="tank"?/目前你要喝/:/第 4 名/);
    if(low)assert.match(status(c,null,liveScores(game,c.g,m)),/(輸，多|你們贏，少).*4 次/);
  }
}
{
  const t=new Table(freshState("local"));
  for(let i=0;i<4;i++)t.addPlayer("p"+i,"車手"+i);
  t.act("p0","lob","race2");t.act("p0","start");
  const g=t.S.g,pads=new Set();
  for(let i=0;i<4;i++){
    assert.equal(g.ph,"handoff");assert.equal(g.due,0);
    t.act(g.t,"serve",null,g.r);assert.equal(g.ph,"count");
    GAMES.race2.tick(t,g);const w=R.fromGame(g);
    if(!i){
      const idle=R.fromGame(g);R.step(idle,15);
      assert(idle.end && R.result(idle)[0].idle);
    }
    pads.add(w.m.spots[0].s);
    for(let frame=0;frame<1500 && !w.end;frame++){
      R.input(w,g.t,{k:"i",x:Math.sin(frame*.11)*.45,n:frame+1});
      R.step(w,dt);
    }
    assert(w.list[0].time>0);
    GAMES.race2.over(t,g,R.result(w));
  }
  assert.equal(pads.size,4);assert.equal(g.ph,"end");assert.equal(g.tab.length,4);
  assert.equal(g.rows,undefined);
}
console.log("轉向、定舵、甩尾、氮氣、近路、名次和共機四棒 PASS");

// 無 3D 時，名次、名牌、近路預告與收攤秒數取自同一格。
{
  const {race2}=await import("../js/raceview.js"),{FX,clearSprites}=await import("../js/fx.js");
  const {SIDE}=await import("../js/arcade.js");
  assert(SIDE.has("race2"));
  const noop=()=>{},seen=[],on={};
  const ctx=()=>new Proxy({
    globalAlpha:1,measureText:t=>({width:t.length*14}),
    createRadialGradient:()=>({addColorStop:noop}),
    fillText:t=>seen.push(t)
  },{get:(o,k)=>o[k]??noop});
  document.createElement=()=>({getContext:ctx});
  globalThis.removeEventListener=noop;
  const order=ids.map(p=>p.id),g={map:0,circuit:true,r:1,ph:"play",order,tms:{},cpu:{}};
  const w=R.fromGame(g),a=w.list[0],name=id=>"台北熱炒車手"+id;
  let rows;
  const view=race2({me:a.id,g,c:{raw:name},fx:new FX(),on:noop,who:()=>({draw:noop}),
    sess:{on:(key,fn)=>on[key]=fn,live:noop,emit:(key,v)=>{if(key==="raceRank")rows=v;}}});
  for(const [i,b] of w.list.entries()){
    b.s=w.m.lanes[0].s-800+i*100;
    R.point(w.m,b.s,b.d,b);b.steered=true;
  }
  R.step(w,dt);
  w.left=10;w.first=w.t;
  on.w({k:"race2",r:1,at:100,...R.snap(w)});
  view.step(ctx(),1/60,553,343);
  assert.equal(-rows[0][1],10);
  assert(seen.includes("10 名") && seen.includes("10 秒後收攤"));
  assert(seen.some(t=>String(t).startsWith("右側近路")));
  assert(seen.includes("你") && order.slice(1).every(id=>seen.includes(name(id))));
  view.end();

  // 同格碰撞和冒煙時只留放手提示，起跑格不送名次。
  for(const charging of [false,true]){
    clearSprites();seen.length=0;
    const g2={...g,ph:"count",order:order.slice(0,2),since:0};
    const trial=race2({me:a.id,g:g2,c:{raw:name},W:553,H:343,el:{getBoundingClientRect:()=>({left:0,top:0})},fx:new FX(),on:(k,f)=>on[k]=f,who:()=>({draw:noop}),
      sess:{on:(key,fn)=>on[key]=fn,live:noop,now:()=>0}});
    trial.step(ctx(),0,553,343);
    assert(seen.includes("起跑") && !seen.some(t=>String(t).endsWith(" 名")));
    g2.ph="play";
    const duel=R.fromGame(g2),[front,rear]=duel.list;
    for(const b of duel.list){
      Object.assign(b,{s:duel.m.half+80,d:b===front?0:43,v:b===front?246:210,steered:true});
      R.point(duel.m,b.s,b.d,b);b.a=b.road;
    }
    if(charging){
      on.pointerdown({pointerId:1,clientX:70,clientY:280,preventDefault:noop});
      on.pointermove({pointerId:1,clientX:128});
      front.mx=1;
    }
    on.w({k:"race2",r:1,at:166,...R.snap(duel)});
    trial.step(ctx(),0,553,343);
    front.charge=charging?R.READY-dt:0;
    R.step(duel,dt);
    assert(duel.ev.some(v=>v[0]==="bump"));
    on.w({k:"race2",r:1,at:200,...R.snap(duel)});
    const clock=globalThis.performance;
    const time=clock.now()+150;
    globalThis.performance={now:()=>time};
    try {trial.step(ctx(),0,553,343);}finally{globalThis.performance=clock;}
    assert.equal(seen.includes("放手加速"),charging,JSON.stringify(seen));
    assert.equal(seen.includes("擠開 "+name(rear.id)),!charging,JSON.stringify(seen));
    trial.end();
  }
}

{
  const {raceTime,raceScore}=await import("../js/race3.js");
  const rows=[{time:46.6217},{time:46.6223},{time:47}];
  assert.deepEqual(rows.map(r=>raceTime(r.time,rows)),["46.6217","46.6223","47.00"]);
  const team={A:["a"],tab:rows,lap:1000};
  assert.equal(raceScore(team,rows[0],true),"送達 46.6217 秒");
  assert.equal(raceScore(team,{s:998},true),"未到站，99.8%");
}

// 以門面上前輪的落點反算車心。貼著門柱兩側通過，不能靠車身猜車道。
for(let map=0;map<3;map++)for(const index of [0,6])for(const delta of [-1,.2,36,78]){
  const w=world(map),m=w.m,b=w.list[0],gate=m.lanes[index];
  const radius=m.rad-m.split-delta;
  b.d=m.rad-Math.sqrt(radius*radius-R.AXLE*R.AXLE);
  b.s=gate.s-m.rad*Math.asin(R.AXLE/radius)-.02;
  R.point(m,b.s,b.d,b);
  b.a=b.road;b.v=196;b.steered=true;
  assert(R.gateDistance(gate,b.x,b.y,b.a)>0);
  R.step(w,dt);
  assert.equal(b.cuts,+(delta>0));
  assert(!b.wall);
  while(b.bend<.74 && !w.end){
    b.mx=.72;R.step(w,dt);
    assert.equal(b.cuts,+(delta>0));
    assert(!b.wall && !b.scrape);
    assert.equal(b.d>m.split,delta>0);
  }
}
for(const mate of [true,false]){
  const w=R.newRace([{id:"a",tm:0},{id:"b",tm:mate?0:1},{id:"c",tm:1}],{team:true,circuit:true});
  const [a,b]=w.list;
  for(const car of [a,b]){
    car.s=180;car.d=car===a?0:48;car.v=car===a?246:210;car.steered=true;
    R.point(w.m,car.s,car.d,car);car.a=car.road;
  }
  R.step(w,dt);
  assert.equal(b.bumps,+!mate);
  if(mate)assert(!a.push && !b.push && b.v>196);
  else assert(a.push<0 && b.push>0 && b.v<180 && w.ev.some(v=>v[0]==="bump" && v[3]===b.id));
}
for(let map=0;map<3;map++)for(const factor of [.5,.51,1,-1]){
  const w=world(map),b=w.list[0];
  b.s=w.m.half+40;b.d=0;b.v=196;
  R.point(w.m,b.s,0,b);b.a=b.road;
  b.mx=factor;
  for(let i=0;i<4;i++)R.drive(w.m,b,dt);
  assert(!b.gas && !b.slip);
  R.drive(w.m,b,dt);
  assert.equal(!!b.gas,factor>.5);
  b.mx=0;R.drive(w.m,b,dt);
  assert.equal(!!b.released,factor>.5);
  if(b.released)assert(b.boost>1);
}
console.log("六扇門與前輪、分流、隊友、甩尾門檻 PASS");

// 同一個彎正好壓滿 150 毫秒，收小角度時只冒一次煙，放手只噴一次。
for(const fps of [20,40,60,120])for(const map of [0,1,2]){
  const w=world(map),b=w.list[0];
  for(const s of [w.m.half+50,w.m.L/2+w.m.half+50,w.m.L/2-w.m.half*.92,100]){
    Object.assign(b,{s,v:196,d:0,boost:0,charge:0,gas:0,slip:0});
    R.point(w.m,s,0,b);b.a=b.road;
    b.mx=Math.sign(b.curve)||1;
    for(let i=0;i<fps*.15;i++)R.drive(w.m,b,1/fps);
    assert.equal(b.charge>=R.READY,s!==100);
    b.mx=0;R.drive(w.m,b,1/fps);
    assert.equal(!!b.released,s!==100);
    R.drive(w.m,b,1/fps);
    assert(!b.released && !b.charge);
  }
}
{
  const w=world(0),b=w.list[0];
  Object.assign(b,{s:w.m.half+50,d:0,v:196,mx:.8});
  R.point(w.m,b.s,0,b);b.a=b.road;
  for(let i=0;i<5;i++)R.step(w,dt);
  b.mx=.3;
  for(let i=0;i<6;i++)R.step(w,dt);
  assert.equal(w.ev.filter(v=>v[0]==="smoke" && v[1]===b.id).length,1);
}

// 新桌三種起手順序，舊桌仍用原本的右彎。
{
  const patterns=new Set();
  for(let map=0;map<3;map++){
    const cfg={map,circuit:true,bends:true};
    const m=R.course(cfg),side=m.side;
    patterns.add(m.spots.slice(0,3).map(p=>p.k).join());
    assert.equal(side,map===1?-1:1);
    assert.equal(R.course({map,circuit:true}).side,1);
    for(const gate of [m.lanes[0],m.lanes[6]])for(const fps of [30,60,120]){
      for(const start of [0,175,235]){
        const w=R.newRace(ids.slice(0,2),cfg),b=w.list[0];
        Object.assign(b,{s:gate.s-.19*m.arc+1,d:side*start,v:210,mx:side});
        R.point(m,b.s,b.d,b);b.a=b.road;
        let green=false,late=false;
        for(let i=0;i<fps*3 && !b.route;i++){
          R.drive(m,b,1/fps);
          const state=R.gateState(m,gate,b.s,b.d,b.x,b.y,b.a);
          if(state<0)late=true;
          if(!green && b.charge>=R.READY && state===2){
            green=true;
            const angle=R.angle(b.a-b.road);
            b.mx=0;R.drive(m,b,1/fps);
            assert(b.released && R.angle(b.a-b.road)*side>Math.abs(angle)*.82);
          }
        }
        assert.equal(b.route===1,green);
        if(start)assert(green && !late);
      }
    }
  }
  assert.equal(patterns.size,3);
}
// 兩側擦撞都要彈離，輸家立刻開氮氣也不會借碰撞搶回名次。
for(const side of [-1,1]){
  const w=world(0),[a,b]=w.list;
  for(const car of w.list){
    Object.assign(car,{s:180,d:car===a?0:48*side,v:car===a?246:210,steered:true});
    R.point(w.m,car.s,car.d,car);car.a=car.road;
  }
  R.step(w,dt);
  assert(w.ev.some(v=>v[0]==="bump" && v[3]===b.id));
  b.nitro=1; R.input(w,b.id,{k:"gas",s:1});
  for(let i=1;i<=60;i++){
    R.step(w,dt);
    assert(a.s>b.s && a.place<b.place);
    if(i===9)assert(b.d*side>94 && a.s-b.s>20);
  }
}
{
  const {status}=await import("../js/seen.js");
  const c={S:{game:"race2"},g:{ph:"play",A:["a","b"],B:["c","d"]},me:"a"};
  assert.equal(status(c,null,[-3,-7]),"你們贏 4 名");
  assert.equal(status(c,null,[-7,-3]),"你們輸 4 名");
  assert.equal(status(c,null,[-5,-5]),"兩隊同分");
}
console.log("新舊路線、左右放手、碰撞回穩與分隊名次 PASS");

// 慢幀連跑兩段直線與第一彎，畫面不能落後一個車身。
for(const map of [0,1,2])for(const fps of [10,15,20,30,60]){
  const w=R.newRace(ids.slice(0,2),{map,circuit:true,bends:true}),m=w.m,b=w.list[0];
  const sync=new RaceSync(b.id,map,msg=>R.input(w,b.id,msg),true);
  sync.map=m;sync.chase=true;
  R.launch(b,false);
  for(let i=0;i<fps*18;i++){
    const now=i*1000/fps;
    for(let j=0;j<120/fps;j++)R.step(w,1/120);
    sync.push({k:"race2",r:2,at:now,...R.snap(w)},now);
    const turn=b.s<m.half-500?0:b.s<m.half+m.arc*.51?m.side:0;
    sync.step(now,1/fps,turn,true);
    const p=sync.players[b.id];
    assert(Math.hypot(p.x-b.x,p.y-b.y)<2*R.R);
  }
  assert(w.t>17 && b.s>m.half);
}
// 綠牌剛亮仍向彎內壓四格，不能先撞內緣再被彈出入口。
for(const map of [0,1,2]){
  const w=R.newRace(ids.slice(0,2),{map,circuit:true,bends:true}),m=w.m,b=w.list[0];
  Object.assign(b,{s:Math.max(m.half+61,m.lanes[0].s-265),d:m.side*283,v:196,mx:m.side*.85,charge:.2,slip:m.side*.14});
  R.point(m,b.s,b.d,b); b.a=b.road+m.side*.54;
  assert.equal(R.gateState(m,m.lanes[0],b.s,b.d,b.x,b.y,b.a),2);
  for(let i=0;i<4;i++)R.drive(m,b,dt);
  assert(!b.scrape && (b.a-b.road)*m.side>.4);
  b.mx=0;
  for(let i=0;i<60 && !b.route;i++)R.drive(m,b,dt);
  assert.equal(b.route,1);
}
