// 瓶蓋槍戰的打擊回饋：真的畫面類別接真的裁判，量畫布實際停多久。用法：node test/f_gun.mjs
import * as A from "../shared/arena.js";
import * as G from "../shared/gun.js";

let clock=1e6, calm=false, sounds=0, pulses=[];
Object.defineProperty(globalThis,"performance",{value:{now:()=>clock}});
Object.defineProperty(globalThis,"navigator",{value:{vibrate:p=>{ if(p) pulses.push(p); return true; }},configurable:true});
const noop=()=>{}, W=844, H=390;
// 畫布記住完整的位移和縮放，才量得到人物實際畫在哪。
function canvas() {
  const c={width:W,height:H,log:null}; let m=[1,0,0,1,0,0], stack=[];
  const mul=(a,b,cc,d,e,f)=>{ const [A1,B,C,D,E,F]=m; m=[A1*a+C*b,B*a+D*b,A1*cc+C*d,B*cc+D*d,A1*e+C*f+E,B*e+D*f+F]; };
  const own={canvas:c,globalAlpha:1,lineWidth:1,
    save(){ stack.push([m,own.globalAlpha]); }, restore(){ const s=stack.pop(); if(s) [m,own.globalAlpha]=s; },
    translate:(x,y)=>mul(1,0,0,1,x,y), scale:(x,y)=>mul(x,0,0,y,0,0),
    rotate:a=>mul(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0),
    setTransform:(...a)=>{ m=a; }, getTransform:()=>({a:m[0],b:m[1],c:m[2],d:m[3],e:m[4],f:m[5]}),
    measureText:t=>({width:[...t].length*14}),
    drawImage(i,x,y){ if(x===-60 && y===-60 && c.log) c.log.scene=[...m]; },
    ellipse(x,y,a,b){ if(x===0 && y===-14 && a===25 && b===32 && c.log) c.log.white++; }};
  const ctx=new Proxy(own,{get:(o,k)=>o[k] ?? (()=>ctx),set:(o,k,v)=>(o[k]=v,true)});
  c.matrix=()=>[...m]; c.depth=()=>stack.length; c.getContext=()=>ctx;
  return c;
}
const wake=[];
const node=()=>new Proxy(function(){},{get:(o,k)=>k in o ? o[k] : k==="connect" ? t=>t : k===Symbol.toPrimitive ? ()=>0 : node(),set:()=>true,apply:()=>node()});
class Sound { state="running"; sampleRate=50; destination={};
  get currentTime(){ return clock/1000; }
  createOscillator(){ sounds++; return node(); } createBufferSource(){ sounds++; return node(); }
  createBuffer(){ return {getChannelData:()=>[0,0]}; } createWaveShaper(){ return node(); }
  createDynamicsCompressor(){ return node(); } createGain(){ return node(); } createBiquadFilter(){ return node(); } }
Object.assign(globalThis,{window:globalThis,AudioContext:Sound,document:{hidden:false,createElement:canvas,getElementById:()=>null},
  addEventListener:(k,f)=>wake.push([k,f]),removeEventListener:noop,localStorage:{getItem:()=>null,setItem:noop},
  matchMedia:q=>({matches:/reduced-motion/.test(q) && calm}),devicePixelRatio:1,Path2D:class{constructor(){return canvas().getContext();}}});
const {gun}=await import("../js/gunview.js"), {FX,Feedback,rng}=await import("../js/fx.js"), {unlock}=await import("../js/audio.js");
unlock();

const failures=[];
const check=(ok,msg)=>{ if(!ok) failures.push(msg); console.log(ok?"過":"沒過",msg); };
const FAR=[[1400,1400],[100,1400],[1400,100],[1300,1000],[200,1000],[750,1400],[1000,1400],[1400,700],[1100,1300],[300,1400]];
function scene(spots,n=3) {
  const w=G.newGun(Array.from({length:n},(_,i)=>({id:"p"+i,f:"shrimp",tm:i})),{n:0,map:0,rnd:rng(7)});
  w.itT=1e9; w.goal=1e9;
  Object.values(w.b).forEach((b,i)=>Object.assign(b,{safe:0,x:(spots[i]||FAR[i])[0],y:(spots[i]||FAR[i])[1]}));
  return w;
}
// 每格記：有沒有重畫、鏡頭偏多少、人物畫在哪、白不白、粒子多了幾顆。
function rig(w,{fps=60,see=false}={}) {
  const on={}, bind=(k,f)=>on[k]=f, sent=[], c=canvas(), ctx=c.getContext(), fx=new FX(noop), feel=new Feedback(noop,calm), log=[];
  // 收封包當下就演的（撿槍）算進下一格。
  let added=0, s0=sounds, p0=0; const push=Array.prototype.push;
  const track=()=>{ fx.p.push=function(...a){ added+=a.length; return push.apply(this,a); }; };
  const actor=id=>({draw(){ c.log.body[id]=c.matrix(); }});
  const e={me:see?"x":"p0",see,fx,g:{goal:w.goal,nt:w.n,map:0,ph:"play"},W,H,live:()=>true,on:bind,who:actor,feel,
    c:{S:{},raw:id=>id},el:{width:W,getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture:noop},
    sess:{on:bind,now:()=>clock,live:m=>{ sent.push({...m,at:clock}); if(m.k==="i") A.setInput(w,"p0",m.x,m.y,m.n); if(m.k==="f") G.fire(w,"p0",m.a,m.s,A.lagOf(m.l)); }}};
  const view=gun(e), r={w,e,fx,feel,sent,log,c}; let acc=0;
  r.packet=()=>on.w(JSON.parse(JSON.stringify({k:"gun",at:clock,...G.snap(w)})));
  // sim=false 時裁判不走，用 packet() 自己決定哪一刻送出命中。
  r.tick=(sim=true,bots=[])=>{
    clock+=1000/fps; acc+=1/fps;
    if(sim && acc>=1/30-1e-6) { acc-=1/30; for(const id of bots) G.bot(w,id,1/30); G.step(w,1/30); r.packet(); }
    c.log={at:clock,scene:null,body:{},white:0,freeze:0};
    // 照 arcade.js 的主迴圈放慢粒子
    let dt=1/fps; if(fx.stop>0) { const q=Math.min(dt,fx.stop); fx.stop-=q; dt-=q*.92; }
    fx.step(dt); track(); view.step(ctx,1/fps,W,H);
    if(e.freeze) { c.log.freeze=e.freeze; fx.stop=Math.max(fx.stop||0,e.freeze/1000); e.freeze=0; }
    Object.assign(c.log,{added,sounds:sounds-s0,pulses:pulses.length-p0,depth:c.depth(),alpha:ctx.globalAlpha}); log.push(c.log); added=0; s0=sounds; p0=pulses.length; return c.log;
  };
  r.run=(n,sim,bots)=>{ for(let i=0;i<n;i++) r.tick(sim,bots); return r; };
  r.pointer=(type,id,x,y)=>on[type]({type,pointerId:id,clientX:x,clientY:y,preventDefault:noop});
  r.hit=(id,by,dmg=10,ko=false)=>{ w.ev.push(["hit",id,dmg,0,by,0]); if(ko) w.ev.push(["ko",id,by,1,0]); r.packet(); };
  r.end=()=>view.end();
  r.packet(); r.run(fps); log.length=0; pulses.length=p0=0;
  return r;
}
// 每次停格：命中那格畫好之後，到下一次重畫隔多久。
const stops=log=>{ const out=[]; for(let i=1,at=null;i<=log.length;i++) { const f=log[i]; if(f && !f.scene) at??=log[i-1].at; else if(at!==null && f) { out.push(f.at-at); at=null; } } return out; };
// 投影縮放下的中心：不晃時 translate(W/2,H/2+28) 之後接鏡頭，用連續兩格的差看晃動。
const still=log=>{ const S=log.filter(f=>f.scene).map(f=>f.scene); return Math.max(0,...S.slice(1).map((s,i)=>Math.hypot(s[4]-S[i][4],s[5]-S[i][5]))); };
const ms=v=>v.map(q=>q.toFixed(1)).join("、")||"無";
const NEAR=[[500,150],[620,150]];

{ // 小：出手當格
  for(const g of [0,1,2,3,4]) {
    const w=scene([[500,150]]); Object.assign(w.b.p0,{g,am:9}); const r=rig(w); r.run(4);
    r.pointer("pointerdown",1,778,320); const f=r.tick();
    check(r.sent.at(-1).k==="f" && f.sounds>0 && f.scene,"小 出手當格有送出、有聲音："+G.GUNS[g].n);
    check(f.added<=4 && !f.freeze && !f.pulses && still(r.log.slice(-3))<.01,"小 粒子 "+f.added+" 顆，不停格不震"); r.end();
  }
  const w=scene([[500,150]]), r=rig(w); w.ev.push(["item","p0",1,500,150]); r.packet(); r.run(30,false);
  const f=r.log.find(q=>q.added); check(f.added<=4 && f.sounds>0 && !stops(r.log).length && still(r.log)<.01,"小 撿槍粒子 "+f.added+" 顆，不停格不震"); r.end();
}
for(const fps of [30,60,100,120]) for(const [name,id,by] of [["打中人","p1","p0"],["被打中","p0","p1"]]) for(const ko of [false,true]) {
  const w=scene(NEAR), r=rig(w,{fps}); r.hit(id,by,10,ko); r.run(fps,false);
  const s=stops(r.log), first=r.log.find(f=>f.added), t0=first?.at, [lo,hi]=ko?[100,140]:[40,60], n=first.added;
  // 三十格手機一格就 33 毫秒，中級只能停兩格 67 毫秒。
  check(s.length===1 && s[0]>=lo-.1 && s[0]<=(fps===30 && !ko ? 67 : hi+.1),`${ko?"大":"中"} ${fps} 格 ${name} 停 ${ms(s)} 毫秒`);
  if(fps===60) {
    check(ko ? n>=20 && n<=40 : n>=6 && n<=12,`${ko?"大":"中"} ${name} 粒子 ${n} 顆`);
    check(pulses.length===1,`${ko?"大":"中"} ${name} 手機震一次`);
    const base=r.log.at(-1).scene, off=f=>Math.hypot(f.scene[4]-base[4],f.scene[5]-base[5]);
    const shook=r.log.filter(f=>f.scene && off(f)>.01), end=shook.at(-1)?.at-t0, peak=Math.max(...shook.map(off));
    check(shook.length && end<=400 && (ko || peak<=4.3),`${ko?"大":"中"} ${name} 震動最大 ${peak.toFixed(1)} 像素，${end.toFixed(0)} 毫秒內停`);
    if(!ko) {
      const lit=r.log.filter(f=>f.white), dark=r.log.find(f=>f.at>lit.at(-1)?.at && f.scene);
      check(lit.length && lit[0].at===t0 && dark.at-t0<=100,`中 ${name} 閃白 ${(dark.at-t0).toFixed(0)} 毫秒`);
      const rest=r.log.at(-1), x=f=>f.body[id][4]-f.scene[4];
      check(x(first)-x(rest)>4,"中 被打的人往受力方向彈 "+(x(first)-x(rest)).toFixed(1)+" 像素");
    } else {
      check(!r.log.some(f=>f.white),"大 停格中沒有留著白影");
      check(r.feel.text===(by==="p0"?"你 放倒 p1":"p1 放倒 你"),"大 跳出："+r.feel.text);
    }
  }
  r.end();
}
{ // 間隔 30 毫秒，每格剛好 10 毫秒
  for(const [name,a,b,lo,hi] of [["中＋中",false,false,40,60],["中＋大",false,true,100,140],["大＋大",true,true,100,140],["大＋中",true,false,100,140]]) {
    const w=scene(NEAR), r=rig(w,{fps:100}); r.hit("p1","p0",10,a); r.run(3,false); r.hit("p2","p0",10,b); r.run(100,false);
    // 中＋大時擊倒那一格要重畫一次，總長從第一下算起。
    const L=r.log, i=L.findIndex(f=>f.added), j=L.findIndex((f,k)=>k>i && f.added), gone=L.map((f,k)=>f.scene?-1:k).filter(k=>k>=0), total=L[gone.at(-1)+1].at-L[i].at;
    check(L[j].at-L[i].at===30 && total>=lo && total<=hi,`隔 30 毫秒 ${name}，從第一下算共停 ${total.toFixed(0)} 毫秒`); r.end();
  }
}
{ // 停格中按鍵和推桿
  const w=scene(NEAR), r=rig(w); r.hit("p0","p1",10,false); while(r.tick(false).scene);
  const n=r.sent.length, t=clock;
  r.pointer("pointerdown",2,100,300); r.pointer("pointermove",2,140,300); r.pointer("pointerdown",1,778,320); r.pointer("pointerup",1,778,320);
  const f=r.tick(false), got=r.sent.slice(n).map(m=>m.k);
  check(!f.scene && got.includes("f") && got.includes("i") && r.sent.at(-1).at-t<17,"停格中點射和推桿，下一格就送出："+got.join("、"));
  r.pointer("pointerup",2,140,300); check(r.sent.at(-1).k==="i" && r.sent.at(-1).x===0,"停格中放手也立刻送出"); r.end();
}
{ // 倒數聲照響
  const w=scene(NEAR), r=rig(w); let s=0; r.feel.onSecond=()=>s++; r.feel.seconds=99;
  r.hit("p1","p0",10,true); while(r.tick(false).scene); r.feel.seconds=99; s=0; const f=r.tick(false); check(!f.scene && s===1,"停格中倒數照走"); r.end();
}
{ // 停格中畫布換了大小會被清空，要馬上補畫
  const w=scene(NEAR), r=rig(w); r.hit("p1","p0",10,true); while(r.tick(false).scene); r.e.el.width=700; check(!!r.tick(false).scene && !r.tick(false).scene,"停格中畫布重設會補畫一格再停住"); r.end();
}
{ // 效果歸零：和沒被打過的同一個場面比
  const a=rig(scene(NEAR)), b=rig(scene(NEAR)); a.hit("p1","p0",40,false); a.hit("p0","p1",40,false); a.run(90,false); b.run(90,false);
  const p=a.log.at(-1), q=b.log.at(-1), d=Math.max(...["p0","p1"].flatMap(i=>p.body[i].map((v,k)=>Math.abs(v-q.body[i][k]))),...p.scene.map((v,k)=>Math.abs(v-q.scene[k])));
  check(d<1e-6 && !p.white && !a.fx.p.length && !(a.fx.stop>0) && p.alpha===q.alpha && p.depth===q.depth,"效果結束後位置、縮放、透明度和沒打過一樣，差 "+d); a.end(); b.end();
}
{ // 泡沫槍連續傷害，用真的裁判算
  const w=scene(NEAR); Object.assign(w.b.p0,{g:4,am:999}); w.b.p1.hp=1e5; const r=rig(w); r.pointer("pointerdown",1,778,320); r.run(180);
  const s=stops(r.log), sum=s.reduce((a,b)=>a+b,0)/3000; check(s.length>=3 && sum<.2 && Math.max(...s)<=60,`泡沫連射 3 秒停 ${s.length} 次，占 ${(sum*100).toFixed(0)}%，最長 ${Math.max(...s).toFixed(0)} 毫秒`); r.end();
}
{ // 十人混戰，別人打別人
  const w=scene([[750,300],[640,250],[860,250],[700,420]],10), r=rig(w); for(let i=0;i<40;i++) { r.hit("p"+(1+i%3),"p"+(4+i%5),i%2?10:44,i%4===3); r.run(3,false); }
  check(!stops(r.log).length && still(r.log)<.01 && !pulses.length && r.log.some(f=>f.added),"別人互打 40 次，我的畫面不停、不晃、手機不震"); r.end();
}
{ // 大面積亮圈。每 60 毫秒一次爆炸，連續兩秒
  const w=scene([[750,300]],10), r=rig(w), at=[]; const add=r.fx.ring.bind(r.fx); r.fx.ring=(x,y,q,c,l,wd)=>{ if(q>60 && wd>=9 && at.at(-1)!==clock) at.push(clock); add(x,y,q,c,l,wd); };
  for(let i=0;i<32;i++) { w.ev.push(["boom",700,300,9000+i,115]); w.ev.push(["ko","p"+(1+i%4),"p7",1,3]); r.packet(); r.run(4,false); }
  const most=Math.max(...at.map(t=>at.filter(q=>q>=t && q<t+1000).length)); check(at.length && most<=3,"連環爆炸，任一秒內大亮圈最多 "+most+" 次"); r.end();
}
{ // 減少動態
  calm=true; for(const ko of [false,true]) for(const id of ["p0","p1"]) {
    const w=scene(NEAR), r=rig(w); r.hit(id,id==="p0"?"p1":"p0",10,ko); r.run(60,false);
    const n=r.log.find(f=>f.added)?.added, rest=r.log.at(-1).body[id], moved=ko?0:Math.max(...r.log.map(f=>Math.abs(f.body[id][4]-rest[4])));
    check(!stops(r.log).length && still(r.log)<.01 && !r.log.some(f=>f.freeze) && moved<.01,"減少動態 "+(ko?"大":"中")+" 不停格、不震、人不彈");
    check(n>0 && (ko ? !!r.feel.text : r.log.some(f=>f.white)),"減少動態 仍看得出"+(ko?"擊倒（字和粒子 "+n+" 顆）":"打中（閃白和粒子 "+n+" 顆）")); r.end();
  } calm=false;
}
{ // 停格不影響玩法：同一局開關特效，送出的每個操作和裁判結果都要一樣
  const play=c=>{ calm=c; clock=1e6; const w=scene([[750,300]],10), r=rig(w), rnd=rng(5), bots=Object.keys(w.b).slice(1); r.pointer("pointerdown",1,778,320);
    r.pointer("pointerdown",2,100,300); for(let i=0;i<1500;i++) { if(i%16===0) { const a=rnd()*7; r.pointer("pointermove",2,100+40*Math.cos(a),300+40*Math.sin(a)); } r.tick(true,bots); }
    const out=[JSON.stringify(r.sent),JSON.stringify(w.sc),stops(r.log)]; r.end(); calm=false; return out; };
  const a=play(false), b=play(true); check(a[2].length>3 && !b[2].length && a[0]===b[0] && a[1]===b[1],`十人 25 秒，有停格（${a[2].length} 次，最長 ${Math.max(...a[2]).toFixed(0)} 毫秒）和沒停格，送出的操作和比分完全相同`);
}
console.log(failures.length ? "有 "+failures.length+" 項沒過" : "槍戰打擊回饋 PASS");
process.exit(failures.length?1:0);
