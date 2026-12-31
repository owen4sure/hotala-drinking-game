// node test/f_dodge.mjs。躲避球三級回饋：真的裁判、真的畫面類別，時間由測試推進。
import assert from "node:assert/strict";
import * as D from "../shared/dodge.js";
const noop=()=>{};
let now=0;
const vibes=[];
// 畫筆記下每次貼圖的實際座標，才量得到彈開和震動。
function pen(canvas) {
  let m=[1,0,0,1,0,0]; const stack=[];
  const mul=(a,b,c,d,e,f)=>{ const [A,B,C,E,F,G]=m; m=[A*a+C*b,B*a+E*b,A*c+C*d,B*c+E*d,A*e+C*f+F,B*e+E*f+G]; };
  const o={canvas,globalAlpha:1,measureText:t=>({width:String(t).length*13}),
    save:()=>stack.push(m),restore:()=>{ if(stack.length) m=stack.pop(); },
    translate:(x,y)=>mul(1,0,0,1,x,y),scale:(x,y)=>mul(x,0,0,y,0,0),
    rotate:a=>mul(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0),
    getTransform:()=>m.slice(),setTransform:(a,...r)=>{ m=Array.isArray(a) ? a.slice() : [a,...r]; },
    fillText:t=>canvas.text=t,
    drawImage:s=>{ if(s.white) o.whites?.push([m[4],m[5]]); else if(s.W===80) o.cooks?.push([m[4],m[5]]); else if(s.W>600) o.court?.push([m[4],m[5]]); else if(s.text) o.words?.push(s.text); }};
  let mode;
  Object.defineProperty(o,"globalCompositeOperation",{get:()=>mode,set:v=>{ mode=v; if(v==="source-in") canvas.white=true; }});
  return new Proxy(o,{get:(t,k)=>k in t ? t[k] : ()=>({addColorStop:noop}),set:(t,k,v)=>{ t[k]=v; return true; }});
}
Object.defineProperty(globalThis,"navigator",{value:{vibrate:v=>vibes.push([now,v])},configurable:true});
Object.assign(globalThis,{performance:{now:()=>now},addEventListener:noop,removeEventListener:noop,
  localStorage:{getItem:()=>null},matchMedia:()=>({matches:false}),
  document:{hidden:false,createElement:()=>{ const c={}; c.getContext=()=>c.pen ||= pen(c); return c; }}});
const {dodge,LEVEL}=await import("../js/dodgeview.js");
const {FX}=await import("../js/fx.js");

function table({n=3,me="p0",calm=false,hz=60}={}) {
  now+=5000; vibes.length=0;
  const w=D.newDodge(Array.from({length:n},(_,i)=>({id:"p"+i})),false,0,()=>.5), on={}, sent=[], brush=[];
  w.floor=[]; w.ballCount=0;
  w.list.forEach((b,i)=>Object.assign(b,{x:200+i%5*160,y:i<5 ? 200 : 460}));
  const fx=new FX(()=>brush.push(now)); fx.calm=calm;
  const made=[], add=fx.add.bind(fx); fx.add=o=>{ made.push([now,o.k]); add(o); };
  const x=pen({}), log=[], t0=now, bind=(k,f)=>on[k]=f;
  const v=dodge({W:844,H:390,me,g:{map:0,ph:"play"},fx,on:bind,live:()=>true,c:{raw:id=>id,S:{}},
    el:{getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture:noop},
    sess:{on:bind,live:m=>{ sent.push({...m,t:now}); if(w.b[me]) D.input(w,me,m); }}});
  const s={w,fx,log,sent,made,brush,on,
    send(){ on.w({k:"dodge",r:1,at:now,...D.snap(w)}); },
    // 和 arcade.js 的主迴圈一樣：fx.stop 期間特效時間放慢，畫面類別照樣每格呼叫。
    frame(){
      now+=1000/hz; let dt=1/hz;
      s.judge?.(dt);
      if(fx.stop>0) { const p=Math.min(dt,fx.stop); fx.stop-=p; dt-=p*.92; }
      fx.step(dt); x.court=[]; x.whites=[]; x.cooks=[]; x.words=[];
      v.step(x,dt,844,390);
      log.push({t:now,drawn:x.court.length>0,court:x.court[0],whites:x.whites,cooks:x.cooks,words:x.words});
    },
    run(ms){ const end=now+ms; while(now<end-1e-6) s.frame(); },
    play(ms){ s.judge=dt=>{ D.step(w,dt); s.send(); }; s.run(ms); },
    // 停格：畫面沒重畫的那幾段有多長。
    stops(from=t0){ const out=[]; let last; for(const f of log) if(f.t>=from && f.drawn) { if(last!=null && f.t-last>1000/hz+1) out.push(f.t-last); last=f.t; } return out; },
    hit(a,b,side=1){ const p=w.b[a], q=w.b[b]; Object.assign(q,{hp:1,safe:0,down:0}); p.ball=0;
      w.shots.push({...D.volley(1,q.x-side*78,q.y,side>0 ? 0 : Math.PI)[0],i:w.seq++,o:a,tm:p.tm});
      Object.assign(w.shots.at(-1),{x:q.x-side*52}); },
    finger:(type,id,X,Y=320)=>on[type]({type,pointerId:id,clientX:X,clientY:Y,preventDefault:noop})};
  s.send(); s.run(100); s.play(300); assert.equal(s.stops().length,0); s.clear=()=>{ made.length=log.length=vibes.length=brush.length=0; }; s.clear();
  return s;
}
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const shown=[];

// 小：放手同一刻送出、有粒子、有輕震，不停格不晃。撿球和擦到也一樣。
{
  const s=table(); s.w.b.p0.ball=1; s.play(50); s.clear();
  s.finger("pointerdown",2,780); s.finger("pointerup",2,780);
  assert.equal(s.sent.at(-1).k,"f"); assert.equal(s.sent.at(-1).t,now);
  assert(s.made.length>0 && s.made.length<=4 && s.made.every(([t])=>t===now),"出手粒子要當下出現，最多四顆");
  assert.deepEqual(vibes,[[now,10]]);
  s.w.shots=[]; s.play(300);
  assert.equal(s.stops().length,0); assert(s.log.every(f=>near(f.court,s.log[0].court)<1e-9));
  s.clear(); const b=s.w.b.p0; b.ball=0; s.w.floor=[{i:900,x:b.x,y:b.y+D.FOOT,k:1,vx:0,vy:0,wait:0,shot:0,age:0}];
  s.play(200); assert.equal(b.ball,1);
  assert(s.made.length>0 && s.made.length<=4,"撿球粒子"); assert.equal(s.stops().length,0);
}
for(const gap of [58,72,110]) {
  const s=table(), b=s.w.b.p0;
  s.w.b.p1.x=900; s.w.b.p2.x=900; s.w.b.p2.y=500; s.play(250); s.clear();
  s.w.shots.push({...D.volley(1,b.x+210,b.y+gap,Math.PI)[0],i:s.w.seq++,o:"p1",tm:1});
  s.w.ev.push(["s",s.w.shots[0].i,"p1",1,b.x+210,b.y+gap,Math.PI,0,0,0]);
  s.play(900);
  assert.equal(b.falls,0); assert.equal(s.brush.length,gap<80 ? 1 : 0,"擦到只算一次 "+gap);
  assert(s.made.length<=4); assert.equal(s.stops().length,0);
}
shown.push("小 0");

// 中：別人打倒別人。看得到白影和彈開，不停格、不震動、不晃。
{
  const s=table(); s.hit("p1","p2"); s.play(700);
  assert.equal(s.w.b.p2.falls,1); assert.equal(s.stops().length,0); assert.equal(vibes.length,0);
  assert(s.log.some(f=>f.whites.length)); assert(s.made.length>=6 && s.made.length<=12);
  assert(s.log.every(f=>near(f.court,s.log[0].court)<1e-9),"別人的事不能晃我的畫面");
  shown.push("中 0（旁觀）");
}
// 大：我打倒人、我被打倒，不同螢幕更新率都落在 100 到 140 毫秒。
for(const hz of [30,60,90,120]) for(const [a,b] of [["p0","p1"],["p1","p0"]]) for(const side of [1,-1]) {
  const s=table({hz}); s.w.b.p2.y=550; s.play(100); s.clear(); s.hit(a,b,side); s.play(900);
  const [stop]=s.stops(); assert.equal(s.stops().length,1); assert(stop>=100 && stop<=140,hz+" "+stop);
  assert(s.made.length>=20 && s.made.length<=40,"大級粒子 "+s.made.length);
  assert(s.log.some(f=>f.words.includes((a==="p0" ? "你" : "p1")+" 打中 "+(b==="p0" ? "你" : "p1"))),"要寫出誰打倒誰");
  const i=s.log.findIndex(f=>f.whites.length), t=s.log[i].t, home=s.log[0].court;
  const off=s.log.find((f,j)=>j>i && f.cooks.length && !f.whites.length);
  assert(off.t-t<=100,"閃白最多 0.1 秒 "+(off.t-t));
  const wave=s.log.filter(f=>f.court && near(f.court,home)>1e-9);
  assert(wave.length && wave.every(f=>f.t-t<=400 && near(f.court,home)<=8),"晃動 0.4 秒內結束");
  assert.equal(near(s.log.at(-1).court,home),0);
  assert.equal(vibes.length,1);
  if(hz===60 && side>0) shown.push("大 "+stop.toFixed(1)+(a==="p0" ? "（打倒人）" : "（被打倒）"));
}
// 隔 30 毫秒兩次只停一次；每 120 毫秒連中也不會一直停。
for(const hz of [30,60,120]) {
  const s=table({n:5,hz}), one=table({n:5,hz}); one.hit("p0","p1"); one.play(600);
  s.hit("p0","p1"); s.play(30); s.hit("p0","p2"); s.play(600);
  assert.equal(s.w.b.p0.k,2); assert.equal(s.stops().length,1);
  assert(Math.abs(s.stops()[0]-one.stops()[0])<1,"第二下不能把停格加長");
  assert(s.log.some(f=>f.whites.length && f.t-s.log[0].t>100),"停格中的第二下，恢復後仍看得到白影");
}
{
  const s=table({n:10}); for(let i=0;i<16;i++) { s.hit("p0","p"+(1+i%9)); s.play(120); }
  const total=s.stops().reduce((a,b)=>a+b,0);
  assert(s.stops().length>=3 && total<s.log.length*1000/60*.4,"連中時停格佔太久 "+total);
  shown.push(`連中 16 下共 ${(s.log.length/60).toFixed(1)} 秒，停 ${(total/1000).toFixed(2)} 秒`);
}
// 停格中推桿、出手都當下送出，自己照走，倒數照走。
{
  const s=table(), b=s.w.b.p0; Object.assign(s.w.b.p2,{x:900,y:500}); s.play(200);
  s.hit("p0","p1"); while(!s.log.at(-1)?.whites.length) s.play(1000/60);
  b.ball=1; s.play(1000/60); assert(!s.log.at(-1).drawn,"應該在停格中");
  const x0=b.x, left=s.w.left;
  s.finger("pointerdown",1,90); s.finger("pointermove",1,130); s.play(1000/60);
  assert(!s.log.at(-1).drawn); assert(s.sent.some(m=>m.k==="i" && m.x>0 && m.t===now),"停格中推桿要送出");
  s.finger("pointerdown",2,780); s.finger("pointerup",2,780);
  assert(s.sent.some(m=>m.k==="f" && m.t===now),"停格中出手要送出"); assert.equal(s.w.b.p0.throws,1);
  s.play(50); assert(!s.log.at(-1).drawn); assert(b.x>x0+10); assert(s.w.left<left);
}
// 停格與彈開不改判定位置：有沒有效果，同樣輸入走出的人物座標完全相同。
{
  const path=calm=>{ const s=table({calm}); s.hit("p1","p0"); const out=[];
    s.finger("pointerdown",1,90); s.finger("pointermove",1,130);
    for(let i=0;i<60;i++) { s.play(1000/60); out.push(...s.w.list.flatMap(b=>[b.x,b.y])); } return [out,s.sent.map(({t,...m})=>m)]; };
  assert.deepEqual(path(false),path(true));
}
// 效果歸零：特效散完後，每個人都畫回和沒被打過一樣的地方。
{
  const s=table(); s.hit("p0","p1"); s.play(1000);
  const p=s.w.b.p1, want=[844/2+(p.x-540)*844/1080,(390/2+18)+(p.y-340)*(354/680)];
  assert(s.log.at(-1).cooks.some(q=>near(q,want)<1),"彈開後要回原位");
  s.play(1500); assert.equal(s.fx.p.length,0); assert.equal(s.fx.stop>0,false); assert.equal(s.log.at(-1).whites.length,0);
}
// 減少動態：不停格、不晃、不彈，仍有白影、圈和文字。
for(const [a,b] of [["p0","p1"],["p1","p0"]]) {
  const s=table({calm:true}); s.hit(a,b); let ring=false;
  s.judge=dt=>{ D.step(s.w,dt); s.send(); }; for(let i=0;i<40;i++) { s.frame(); ring ||= s.fx.p.some(p=>p.full); }
  assert.equal(s.stops().length,0); assert(s.log.every(f=>near(f.court,s.log[0].court)<1e-9));
  assert.equal(s.made.length,0); assert(ring); assert(s.log.some(f=>f.whites.length)); assert(s.log.some(f=>f.words.some(t=>t.includes(" 打中 "))));
}
// 十人混戰，別人互打三十次，我的畫面不停不晃不震。
{
  const s=table({n:10}); for(let i=0;i<30;i++) { s.hit("p"+(1+i%9),"p"+(1+(i+4)%9)); s.play(70); }
  assert.equal(s.stops().length,0); assert.equal(vibes.length,0); assert(s.log.every(f=>near(f.court,s.log[0].court)<1e-9));
  assert(s.fx.p.length<=420);
}
assert(LEVEL.small.bits<=4 && LEVEL.big.stop>=100 && LEVEL.big.shake<=400);
console.log("停格毫秒：",shown.join("、"),"PASS");
