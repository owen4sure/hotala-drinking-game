// 熱炒大亂鬥的打擊回饋：小、中、大三級。真的畫面函式配真的裁判，一格 10 毫秒。
import assert from "node:assert/strict";
import * as A from "../shared/arena.js";
import {FX,Feedback} from "../js/fx.js";
let now=10000, seed=190, sounds=0;
Math.random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
const noop=()=>{}, gradient=()=>({addColorStop:noop});
function canvas(owner={}) {
  let m=[1,0,0,1,0,0], stack=[];
  const point=(x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
  const o={globalAlpha:1,getTransform:()=>({a:m[0]}),measureText:t=>({width:String(t).length*14}),
    createLinearGradient:gradient,createRadialGradient:gradient,
    save(){stack.push(m)},restore(){m=stack.pop()},
    translate(x,y){assert(Number.isFinite(x+y),"畫面座標"); if(o.fresh){o.fresh=false;o.shift=[x,y]} m=[...m.slice(0,4),...point(x,y)]},
    scale(x,y){m=[m[0]*x,m[1]*x,m[2]*y,m[3]*y,m[4],m[5]]},
    rotate(t){const [a,b,c,d,x,y]=m,u=Math.cos(t),v=Math.sin(t);m=[a*u+c*v,b*u+d*v,c*u-a*v,d*u-b*v,x,y]},
    fillText(t){owner.text=t},
    fillRect(x,y,w){if(o.fillStyle==="#1b0c07"){o.draws++;o.fresh=true;o.bodies=[];o.rings=[];o.labels=[];o.white=0;}},
    drawImage(q,x,y,w,h){
      if(q.text)o.labels?.push(q.text);
      if(q.ctx?.globalCompositeOperation==="source-atop")o.white++;
      else if(w===124&&h===104&&x===-62)o.bodies.push(point(0,0));
    },
    ellipse(x,y,r){if(r===38)o.rings.push([...point(x,y),Math.hypot(m[0],m[1])])},
    draws:0,bodies:[],rings:[],labels:[],white:0};
  owner.ctx=o;
  return new Proxy(o,{get:(o,k)=>o[k]??noop});
}
// 假的喇叭只數有沒有發聲
const node=()=>new Proxy(function(){},{get:(t,k)=>k==="connect"?()=>node():k==="start"?()=>{sounds++}:k==="value"?0:k===Symbol.toPrimitive?()=>0:node(),apply:()=>undefined,set:()=>true});
class Speaker { constructor(){this.state="running";this.sampleRate=100;this.destination={};}
  get currentTime(){return now/1000} createBuffer(){return {getChannelData:()=>new Float32Array(200)}} }
for(const k of ["DynamicsCompressor","Gain","WaveShaper","Oscillator","BufferSource","BiquadFilter","Delay"])Speaker.prototype["create"+k]=node;
const doc={hidden:false,addEventListener:noop,removeEventListener:noop,createElement:()=>({getContext(){return canvas(this)}})};
const keys={};
Object.assign(globalThis,{performance:{now:()=>now},window:{AudioContext:Speaker},matchMedia:()=>({matches:false}),
  addEventListener:(k,f)=>keys[k]=f,removeEventListener:noop,document:doc});
const {brawl}=await import(process.argv[2] || "../js/arcade.js");
(await import("../js/audio.js")).unlock();

function game({n=2,f="shrimp",calm=false,team=false,ms=10}={}) {
  now+=5000;
  const w=A.newWorld(Array.from({length:n},(_,i)=>({id:"客"+i,f:i?"shrimp":f})),team);
  w.caps=[];w.capT=99;w.itT=99;
  const all=Object.values(w.b), me=all[0];
  all.forEach((b,i)=>Object.assign(b,{x:i<4?550+i*110:200+i*60,y:i<4?150:1300,safe:0}));
  const on={}, bind=(k,fn)=>on[k]=fn, x=canvas(), fx=new FX(), sent=[], clocks=[];
  fx.calm=calm;
  const g={team,r:1,ph:"play"}, feel=new Feedback(noop,calm);
  const clock=feel.clock; feel.clock=s=>{clocks.push(now);clock.call(feel,s)};
  const e={me:me.id,fx,g,W:844,H:390,live:()=>true,on:bind,c:{raw:id=>id},feel,el:{getBoundingClientRect:()=>({left:0,top:0})},
    sess:{on:bind,live:m=>{sent.push({...m,t:now});if(m.k==="i")A.setInput(w,me.id,m.x,m.y,m.n);if(m.k==="f")A.fire(w,me.id,m.a,m.d,m.s,m.u)}}};
  const v=brawl(e), log=[];
  let i=0;
  const packet=()=>on.w(JSON.parse(JSON.stringify({k:"brawl",at:now,...A.snap(w)})));
  // 和共用迴圈同樣的停格算法，粒子停、畫面函式拿到完整時間
  function frame() {
    now+=ms;
    for(i+=ms;i>=30-1e-6;i-=30){A.step(w,.03);packet();}
    let dt=ms/1000;
    if(fx.stop>0){const pause=Math.min(dt,fx.stop);fx.stop-=pause;dt-=pause*.92;}
    fx.step(dt);feel.step(ms/1000);
    const d=x.draws, p=new Set(fx.p);
    v.step(x,ms/1000,844,390);
    if(e.freeze){fx.stop=Math.max(fx.stop||0,e.freeze/1000);e.freeze=0;}
    const drawn=x.draws>d;
    log.push({t:now,drawn,added:fx.p.filter(q=>!p.has(q)).length,shake:Math.hypot(x.shift[0]-422,x.shift[1]-195),white:x.white,labels:x.labels,
      off:x.rings.map(r=>{const b=x.bodies.reduce((a,q)=>Math.hypot(q[0]-r[0],q[1]-r[1])<Math.hypot(a[0]-r[0],a[1]-r[1])?q:a,[1e9,0]);return (b[0]-r[0])/r[2]})});
    return log[log.length-1];
  }
  const run=k=>{for(let j=0;j<k;j++)frame()};
  packet();run(30);log.length=0;
  const touch=(type,X,Y,id=1)=>on["pointer"+type]({type:"pointer"+type,pointerId:id,clientX:X,clientY:Y,preventDefault:noop});
  return {w,all,me,fx,x,sent,clocks,log,frame,run,touch,end:()=>v.end()};
}
// 每次停住多久：兩次重畫的間隔，正常是 10
const stops=log=>{let last=log[0].t;const out=[];for(const q of log)if(q.drawn){if(q.t-last>10)out.push(q.t-last);last=q.t}return out};
const whiteFor=log=>{let from=null,most=0;for(const q of log){if(q.white&&from===null)from=q.t;if(!q.white&&from!==null){most=Math.max(most,q.t-from);from=null}}return most};
const settle=log=>{const a=log.findIndex(q=>q.shake>.05), b=log.findLastIndex(q=>q.shake>.05);return a<0?0:log[b].t-log[a].t};
const peak=log=>Math.max(...log.map(q=>q.shake));
const hitBy=(p,b,o,dmg=20)=>A.swing(p.w,b.id,Math.atan2(o.y-b.y,o.x-b.x),.5,177,dmg,0);
const between=(v,a,b,msg)=>assert(v>=a&&v<=b,msg+" "+v);
const rows=[];
const report=(name,p,extra={})=>rows.push({name,停格:stops(p.log).join("+")||0,粒子:Math.max(...p.log.map(q=>q.added)),晃動:+peak(p.log).toFixed(1),晃多久:settle(p.log),閃白:whiteFor(p.log),...extra});

// 小：四個角色對空氣出手，當格就有動作和聲音
for(const f of A.FK) {
  const p=game({f});p.all[1].x=1400;p.all[1].y=1300;p.run(20);p.log.length=0;
  const heard=sounds, before=p.fx.p.length;
  p.touch("down",758,312);p.touch("up",758,312);
  assert.equal(p.sent.filter(m=>m.k==="f").length,1);
  assert(sounds>heard,f+" 當格要有聲音");
  assert(p.fx.p.length-before<=4,f+" 出手粒子");
  const x0=p.x.bodies[0][0]-p.x.rings[0][0],y0=p.x.bodies[0][1]-p.x.rings[0][1];
  p.frame();
  const x1=p.x.bodies[0][0]-p.x.rings[0][0],y1=p.x.bodies[0][1]-p.x.rings[0][1];
  assert(Math.hypot(x1-x0,y1-y0)>2,f+" 當格要有動作");
  p.run(120);
  assert.equal(stops(p.log).length,0);assert.equal(peak(p.log),0);
  assert(p.log.every(q=>q.added<=4),f+" 飛行和落地粒子");
  report("小 出手 "+f,p);p.end();
}
{ // 撿東西
  const p=game();p.w.caps=[{i:900,x:p.me.x+20,y:p.me.y}];p.w.items=[{i:901,k:0,x:p.me.x,y:p.me.y+20}];p.w.capV++;
  const heard=sounds;p.run(30);
  assert.equal(p.me.cap,1);assert(sounds>heard);
  assert.equal(stops(p.log).length,0);assert.equal(peak(p.log),0);assert(p.log.every(q=>q.added<=4));
  report("小 撿東西",p);p.end();
}
// 中：打中人、被打中
for(const mine of [true,false]) {
  const p=game(), [me,b]=p.all;
  hitBy(p,mine?me:b,mine?b:me);p.run(80);
  const s=stops(p.log);
  assert.equal(s.length,1);between(s[0],40,60,"中級停格");
  between(Math.max(...p.log.map(q=>q.added)),6,12,"中級粒子");
  between(whiteFor(p.log),10,100,"閃白");
  between(peak(p.log),1,4,"輕震");between(settle(p.log),10,400,"輕震收完");
  // 往受力方向彈出去，再回到原位；人的真正座標沒動
  const k=p.log.find(q=>q.white).off, far=mine?Math.max(...k):Math.min(...k);
  assert(mine?far>5:far<-5,"受力方向 "+k);
  assert(p.log.at(-1).off.every(v=>Math.abs(v)<.01),"回原位");
  assert.equal(p.log.at(-1).white,0);
  report(mine?"中 打中人":"中 被打中",p);p.end();
}
// 大：擊倒、被擊倒、大招命中
for(const mode of ["擊倒","被擊倒","大招命中"]) for(const team of [false,true]) {
  const p=game({f:"wok",team}), [me,b]=p.all;
  if(mode==="大招命中") {me.sc=1;b.x=me.x+100;b.hp=100;p.run(20);p.log.length=0;p.touch("down",654,324);p.touch("up",654,324);}
  else { (mode==="擊倒"?b:me).hp=1; hitBy(p,mode==="擊倒"?me:b,mode==="擊倒"?b:me); }
  p.run(mode==="大招命中"?40:90);
  const s=stops(p.log);
  between(s[0],100,140,mode+"停格");
  between(Math.max(...p.log.map(q=>q.added)),20,40,mode+"粒子");
  between(peak(p.log),5,12,"大震");
  if(mode!=="大招命中"){between(settle(p.log),50,400,"大震收完");assert.equal(p.log.at(-1).shake,0);assert.equal(s.length,1);}
  assert(whiteFor(p.log)<=100,"大級閃白");
  const want=mode==="擊倒"?/你 (擊倒|反殺) 客1/:mode==="被擊倒"?/客1 (擊倒|反殺) 你/:/大招命中 客1/;
  assert(p.log.some(q=>q.labels.some(t=>want.test(t))),mode+"要寫誰擊倒誰");
  if(!team)report("大 "+mode,p);p.end();
}
// 隔 30 毫秒兩次只停一次；先中再倒升成大級，總共也不超過大級
for(const ko of [false,true]) {
  const p=game({n:3}), [me,b,c]=p.all;
  b.x=me.x+90;c.x=me.x-90;p.run(20);p.log.length=0;
  hitBy(p,b,me,10);while(!p.log.length||(p.log.length)%3)p.frame();
  if(ko)me.hp=1;
  hitBy(p,c,me,10);p.run(80);
  const s=stops(p.log), total=s.reduce((a,b)=>a+b-10,0);
  if(ko)between(total,90,140,"升級合計");else {assert.equal(s.length,1);between(s[0],40,60,"隔 30 毫秒");}
  assert.equal(p.log.filter(q=>q.added>=6).length,2,"兩下都有演");
  report(ko?"隔 30 毫秒，第二下倒地":"隔 30 毫秒兩次",p);p.end();
}
{ // 連續被打兩秒
  const p=game(), [me,b]=p.all;
  for(let i=0;i<66;i++){me.hp=100;hitBy(p,b,me,3);p.run(3);}
  const s=stops(p.log), total=s.reduce((a,b)=>a+b-10,0);
  assert(s.every(v=>v<=60));assert(total<2000*.2,"停太多 "+total);
  let flashes=0,last=0;for(const q of p.log){if(q.white&&!last)flashes++;last=q.white}
  assert(flashes<=7,"閃白次數 "+flashes);
  p.run(60);assert(p.log.at(-1).off.every(v=>Math.abs(v)<.01)&&p.log.at(-1).shake===0&&!p.log.at(-1).white);
  report("連續傷害兩秒",p,{停格:s.length+" 次共 "+total,閃白:flashes+" 次"});p.end();
}
// 停格中按的鍵：同一刻送出、走位照走、倒數照報，和不停格時逐包相同
{
  const trace=calm=>{
    const p=game({calm}), [me,b]=p.all;
    b.hp=1;hitBy(p,me,b);
    for(let i=0;i<8;i++)p.frame();
    const start=now, shots=()=>p.sent.filter(m=>m.k==="f").length;
    if(!calm)assert(!p.log.at(-1).drawn,"要在停格中");
    const x0=me.x,clock=p.clocks.length;
    p.touch("down",90,300);p.touch("move",140,300);
    p.touch("down",758,312,2);p.touch("up",758,312,2);
    assert.equal(shots(),1,"出手同一刻送出");
    p.frame();
    if(!calm)assert(!p.log.at(-1).drawn);
    assert(p.sent.some(m=>m.k==="i"&&m.x===1&&m.t<=start+10),"走位下一格就送");
    p.run(4);
    if(!calm)assert(!p.log.at(-1).drawn);
    assert(me.x>x0,"停格中真的在走");
    assert.equal(p.clocks.length-clock,5,"倒數每格照報");
    p.run(60);
    const out=JSON.stringify([p.sent.map(m=>({...m,t:m.t-start})),me.x,me.y]);p.end();return out;
  };
  assert.equal(trace(false),trace(true));
  // 冷卻快好時先按的那一下，在停格中按也要留著，冷卻一到就射
  const early=calm=>{
    const p=game({calm}), [me,b]=p.all, start=now, times=()=>p.sent.filter(m=>m.k==="f").map(m=>m.t-start);
    p.touch("down",758,312);p.touch("up",758,312);p.run(19);
    b.hp=1;hitBy(p,me,b);p.run(8);
    if(!calm)assert(!p.log.at(-1).drawn,"要在停格中");
    keys.keydown({type:"keydown",code:"Space",preventDefault:noop});
    assert.equal(times().length,1);
    p.run(40);
    const out=times();p.end();return out;
  };
  const kept=early(false);
  assert.equal(kept.length,2,"先按的那一下不能吞");
  assert.deepEqual(kept,early(true));
  console.log("停格中出手、走位、倒數和不停格時逐包相同 PASS");
}
// 減少動態：不停、不晃、不彈，但有閃白和數字
for(const ko of [false,true]) {
  const p=game({calm:true}), [me,b]=p.all;
  if(ko)me.hp=1;
  hitBy(p,b,me);
  let number=false;for(let i=0;i<80;i++){p.frame();number||=p.fx.t.some(t=>t.victim===me.id);}
  assert.equal(stops(p.log).length,0);assert.equal(peak(p.log),0);
  assert(number);if(!ko)assert(whiteFor(p.log)>0);
  assert(p.log.every(q=>q.off.every(v=>Math.abs(v)<.01)));
  report("減少動態 "+(ko?"被擊倒":"被打中"),p);p.end();
}
{ // 十人混戰，別人打別人、別人倒地、酒瓶落在腳邊都不影響我
  const p=game({n:10}), [me,a,b]=p.all;
  a.f="bottle";p.run(6);p.log.length=0;
  for(let i=0;i<12;i++){b.hp=i%4===3?1:100;b.down=0;hitBy(p,a,b);p.run(6);}
  Object.assign(a,{x:1300,y:1300});
  p.w.shots.push({k:"l",i:7777,o:a.id,x0:900,y0:150,x:me.x,y:me.y+130,t:0,T:.3,rad:86,dmg:1,push:0});
  p.w.ev.push(["s",7777,a.id,"l",900,150,me.x,me.y+130,.3,1,0]);p.run(60);
  assert(b.out>0);assert.equal(me.hp,100);
  assert.equal(stops(p.log).length,0);assert.equal(peak(p.log),0);
  report("十人，別人的事件",p);p.end();
}
// 各種更新率的手機。30 格的手機一格就是 33 毫秒，中級只能停到 67
for(const fps of [30,60,90,120]) {
  const out=[];
  for(const ko of [false,true]) {
    const p=game({ms:1000/fps}), [me,b]=p.all;
    if(ko)b.hp=1;
    hitBy(p,me,b);p.run(fps);
    const gaps=[];let last=p.log[0].t;
    for(const q of p.log)if(q.drawn){if(q.t-last>1.5*1000/fps)gaps.push(q.t-last);last=q.t}
    assert.equal(gaps.length,1);
    between(gaps[0],ko?100:40,ko?140:fps===30?67:60,fps+" 格停格");
    assert(whiteFor(p.log)<=101,fps+" 格閃白 "+whiteFor(p.log));
    if(ko)assert(settle(p.log)<=400,fps+" 格大震 "+settle(p.log));
    out.push(Math.round(gaps[0]),Math.round(whiteFor(p.log)),Math.round(settle(p.log)));p.end();
  }
  console.log(fps+" 格：中 停格/閃白/晃",out.slice(0,3).join("/"),"大",out.slice(3).join("/"));
}
console.table(rows);
console.log("打擊回饋三級、不疊加、不吞鍵、歸零、減少動態、旁人事件 PASS");
