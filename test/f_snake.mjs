// 酒蟲大戰打擊手感：真的裁判、真的畫面類別，外框的停格算法照 js/arcade.js 的 loop。
// node test/f_snake.mjs        跑回歸
// node test/f_snake.mjs perf   十人時 step 的平均毫秒（js/_arcade_old.js 在的話一起比）
import assert from "node:assert/strict";
import fs from "node:fs";
const perf=process.argv[2]==="perf";
process.argv[2]="lib"; // 借 g_snake 的客戶端，不跑它的回歸
const {client}=await import("./g_snake.mjs");
const N=await import("../shared/snake.js"), {snake}=await import("../js/arcade.js"), {unlock}=await import("../js/audio.js");
const noop=()=>{}, W=844,H=390;
let clock=1e6;
performance.now=()=>clock; Date.now=()=>Math.round(clock);
// 假喇叭與假震動馬達，只記下什麼時候響。
let sounds=[], shakes=[];
document.hidden=false;
Object.defineProperty(globalThis,"navigator",{value:{vibrate:v=>shakes.push([clock,v])},configurable:true});
const node=()=>new Proxy({},{get:(o,k)=>k==="connect"?v=>v:k==="start"?()=>sounds.push(clock):["gain","frequency","Q","threshold","ratio","knee","attack","release"].includes(k)?(o[k]||=node()):o[k]??noop,set:(o,k,v)=>(o[k]=v,true)});
globalThis.AudioContext=class { constructor(){ return new Proxy({state:"running",sampleRate:8000,destination:{},get currentTime(){return clock/1000;}},{get:(o,k)=>k in o?o[k]:k==="createBuffer"?()=>({getChannelData:()=>new Float32Array(16)}):/^create/.test(k)?node:noop}); } };
unlock();
const seeded=s=>()=>{ s=Math.imul(s,1664525)+1013904223>>>0; return s/4294967296; };

function table(ids=["a","b","c"],{calm=false,seed=7,view=snake}={}) {
  sounds=[]; shakes=[]; clock+=5000; Math.random=seeded(seed);
  const g={ph:"play",order:ids,r:1}, w=N.newPit(ids,null,seeded(seed)); w.t=5; w.nextFeed=0;
  const send=m=>{ p.log2.push([clock,m]); if (m.k==="i") N.report(w,"a",m.a,m.X,m.Y,m.h); else N.crash(w,"a",m.by,m.X,m.Y); };
  const p=client("a",g,{a:"小林",b:"老闆",c:"小美"},send); p.log2=[]; p.fx.calm=calm; p.e.sess.now=()=>clock;
  p.view.end?.(); p.view=view(p.e);
  const s={g,w,p,frames:[],stopped:0,freezes:[],events:[]};
  const ell=p.x.ellipse; p.x.ellipse=(x,y,r,...q)=>{ if (r===N.HR+10) s.head=[x,y]; ell(x,y,r,...q); };
  p.x.stroke=()=>{ if (p.x.strokeStyle==="#ffffff" && p.x.lineWidth===N.HR*2) s.white++; };
  s.push=(e)=>{ if (e) w.ev=e; const m=JSON.parse(JSON.stringify({k:"snake",at:clock,...N.snapPit(w)})); s.events.push(...m.e.map(v=>[clock,...v])); p.on.w(m); };
  // 與外框 loop 同一套：先扣停格，再畫，畫完才收下新的停格。
  s.draw=ms=>{
    const fx=p.fx,e=p.e; let dt=Math.min(.05,ms/1000); e.raw=ms/1000; s.white=0; s.head=null;
    if (fx.stop>0) { const pause=Math.min(dt,fx.stop); fx.stop-=pause; s.stopped+=pause*1000; dt-=pause*.92; }
    fx.step(dt); p.e.feel.step(e.raw); p.log.length=0;
    const t=process.hrtime.bigint(); p.view.step(p.x,dt,W,H); s.cost=Number(process.hrtime.bigint()-t)/1e6;
    if (e.freeze) { s.freezes.push([clock,e.freeze]); fx.stop=Math.max(fx.stop||0,e.freeze/1000); e.freeze=0; }
    s.frames.push({at:clock,head:s.head,sh:fx.sh,white:s.white,n:fx.p.length});
  };
  // referee 為真時裁判每 1/30 秒走一步，快照每兩步一份。
  let next=clock+33, tick=0;
  s.run=(ms,{referee=true,each}={})=>{ for (let t=0;t<ms;t+=1000/60) { clock+=1000/60;
    while (referee && next<=clock) { next+=1000/30; each?.(); N.stepPit(w,1/30); if (++tick%2===0) s.push(); }
    if (!referee) next=clock+33;
    s.draw(1000/60); } };
  s.place=(id,x,y,a,len=12,dir=a+Math.PI)=>Object.assign(w.s[id],{x,y,hx:x,hy:y,a,want:a,len,b:Array.from({length:len},(_,k)=>[x+Math.cos(dir)*N.GAP*(k+1),y+Math.sin(dir)*N.GAP*(k+1)])});
  s.clear=()=>{ w.food=[]; };
  return s;
}
const died=(s,id)=>s.events.find(v=>v[1]==="die" && v[2]===id);
const failed=[];
function check(name,f) { try { const t=f(); console.log("PASS",name,t||""); } catch (e) { failed.push(name); console.log("FAIL",name,"｜",e.message.split("\n").slice(0,6).join(" ")); } }
// 同一個位置連續畫了多久
const heldFor=(s,from)=>{ const L=s.frames.filter(f=>f.at>=from && f.head); let i=0; while (i+1<L.length && L[i+1].head[0]===L[0].head[0] && L[i+1].head[1]===L[0].head[1]) i++; return L[i].at-L[0].at; };
const back=s=>{
  const f=s.frames.at(-1), P=s.p.log2.filter(v=>v[1].k==="i").at(-1)[1];
  assert.equal(f.sh,0,"震動歸零"); assert.deepEqual(s.p.fx.off(),[0,0]); assert.equal(s.p.fx.stop,0,"停格歸零");
  assert.equal(f.n,0,"粒子收完"); assert.equal(f.white,0,"閃白收完");
  assert(Math.hypot(f.head[0]-P.X,f.head[1]-P.Y)<8,"畫的頭要回到送出的位置 "+f.head+" / "+[P.X,P.Y]);
};
const wall=s=>{ s.clear(); s.place("a",850,850-690,-Math.PI/2); s.place("b",500,1100,0); s.place("c",500,900,0); s.w.s.b.waiting=s.w.s.c.waiting=true; };
const ram=s=>{ s.clear(); s.place("a",850,850,0); s.place("b",930,780,-Math.PI/2,12); s.w.s.b.b=Array.from({length:12},(_,k)=>[930,790+15*k]); s.place("c",500,1100,0); s.w.s.b.waiting=s.w.s.c.waiting=true; };
const rammed=s=>{ s.clear(); s.place("a",850,850,0,16); s.place("b",790,960,-Math.PI/2); s.place("c",500,1100,0); s.w.s.c.waiting=true; };

if (!perf) {
  check("小：臉碰到酒滴當格就咬、有聲音，不停不震，粒子不超過 4",()=>{
    const s=table(); s.clear(); s.place("a",850,850,0); s.place("b",500,1100,0); s.place("c",500,900,0); s.w.s.b.waiting=s.w.s.c.waiting=true;
    s.run(150); s.w.food=[[999,960,850,1]]; s.w.seq=1000;
    const keep=()=>{ s.w.food=s.w.food.filter(f=>f[0]===999); };
    s.run(900,{each:keep});
    const got=s.events.find(v=>v[1]==="eat" && v[2]==="a"); assert(got,"裁判要收");
    const bite=s.frames.find(f=>f.n>0); assert(bite && bite.at<=got[0],"不能等裁判才咬");
    const reach=960-(bite.head[0]+N.FACE_OFFSET); assert(reach<N.FACE && reach>N.FACE-1.5-N.SPD/60-.5,"碰到的那一格 "+reach);
    assert.deepEqual([...new Set(sounds)],[bite.at],"同一滴只響一次，且在當格");
    assert(Math.max(...s.frames.map(f=>f.n))<=4); assert.equal(s.stopped,0); assert(s.frames.every(f=>f.sh===0)); assert(shakes.every(v=>v[1]===10));
    return "比裁判早 "+Math.round(got[0]-bite.at)+" 毫秒（本機無延遲）";
  });
  const tier=(name,set,who,lo,hi,n1,n2)=>check(name,()=>{
    const s=table(); set(s); s.run(750); const hit=died(s,who); assert(hit,"裁判沒判中"); // 保護結束前量完，免得又撞一次
    const at=hit[0], first=s.frames.find(f=>f.at>=at), before=s.frames.filter(f=>f.at<at).at(-1);
    assert(s.stopped>=lo && s.stopped<=hi,"停格 "+s.stopped);
    const held=heldFor(s,first.at); assert(held>=lo-17 && held<=hi+17,"畫面真的停 "+held);
    const n=Math.max(...s.frames.filter(f=>f.at>=at && f.at<at+120).map(f=>f.n)); assert(n>=n1 && n<=n2,"粒子 "+n);
    const white=s.frames.filter(f=>f.white); assert(white.length && white.at(-1).at-at<=100,"閃白長度");
    const sh=s.frames.filter(f=>f.sh>0); assert(sh.length && sh.at(-1).at-at<=400,"震動時間"); assert(first.sh>0);
    assert(shakes.some(v=>v[0]===at),"手機震一下"); assert(sounds.includes(at),"有聲音");
    s.run(300); back(s);
    return `停格 ${s.stopped.toFixed(0)}、畫面停住 ${held.toFixed(0)}、閃白 ${(white.at(-1).at-at).toFixed(0)}、震動 ${(sh.at(-1).at-at).toFixed(0)} 毫秒、最大 ${first.sh.toFixed(1)}、粒子 ${n}`;
  });
  tier("中：撞鍋邊",wall,"a",40,60,6,12);
  tier("大：撞到別人",ram,"a",100,140,20,40);
  tier("大：別人撞到我",rammed,"b",100,140,20,40);
  check("跳出誰擊倒誰",()=>{
    for (const [set,re] of [[ram,/撞到老闆的身體，少 \d+ 節/],[rammed,/老闆撞到你的身體，掉 \d+ 節/]]) {
      const s=table(); set(s); let seen=false; for (let i=0;i<60;i++) { s.run(16); seen||=s.p.log.some(q=>re.test(q.t||"")); } assert(seen,String(re)); }
  });
  check("被撞的人往受力方向彈，再回原位，判定座標不動",()=>{
    const s=table(); ram(s); s.w.s.a.waiting=false; let worst=0, bounced=0; s.run(1000);
    const at=died(s,"a")[0], sent=s.p.log2.filter(v=>v[1].k==="i");
    for (const f of s.frames) { const m=sent.filter(v=>v[0]===f.at).at(-1); if (!m || !f.head) continue; const d=f.head[0]-m[1].X;
      if (f.at<at) worst=Math.max(worst,Math.abs(d)); else if (f.at>at+150 && f.at<at+280) bounced=Math.min(bounced,d); }
    assert(worst<.2,"平常畫的就是送出的 "+worst); assert(bounced<-6,"往左彈 "+bounced);
    const x=sent.map(v=>v[1].X); for (let i=1;i<x.length;i++) assert(Math.abs(x[i]-x[i-1])<12,"送出的位置不能跳");
  });
  const die=(id,by,lost=4)=>["die",id,by,850,850,0,lost,null,false,860,850];
  const still=(ids,o)=>{ const s=table(ids,o); s.clear(); s.place("a",850,850,0); s.place("b",600,1100,0); s.place("c",600,1000,0); s.push(); s.run(200,{referee:false}); s.stopped=0; s.freezes.length=0; return s; };
  check("隔 30 毫秒兩次只停一次，連撞也不會一直停",()=>{
    const s=still(); s.w.t+=.1; s.push([die("b","a")]); clock+=30; s.push([die("c","a")]); s.run(500,{referee:false});
    assert.equal(s.freezes.length,1); assert(Math.abs(s.stopped-120)<.01,"停 "+s.stopped);
    const r=still(); s.stopped=0; const from=clock; let k=0; r.stopped=0;
    while (clock-from<3000) { clock+=1; r.w.t+=.1; r.push([die(++k%2?"b":"c","a")]); r.run(85,{referee:false}); }
    const share=r.stopped/(clock-from); assert(share<.26,"停太多 "+share); return "連撞 3 秒停格佔 "+Math.round(share*100)+"%";
  });
  check("停格中按的方向照送，自己照走，倒數照走",()=>{
    const s=still(); s.p.finger("pointerdown",120,280); s.p.finger("pointermove",150,280); s.run(100,{referee:false});
    clock+=1; s.push([die("b","a")]); s.run(16,{referee:false}); assert(s.p.fx.stop>.1,"還在停");
    const at=clock, from=s.p.log2.filter(v=>v[1].k==="i").at(-1); s.p.finger("pointermove",120,310);
    s.run(50,{referee:false}); assert(s.p.fx.stop>0,"這段都在停格中");
    const sent=s.p.log2.filter(v=>v[0]>at && v[1].k==="i"); assert(sent.length && Math.abs(sent.at(-1)[1].a-Math.PI/2)<.2,"按的方向沒送 "+JSON.stringify(sent));
    assert(sent[0][0]-at<=34,"送得慢 "+(sent[0][0]-at));
    const last=sent.at(-1), gone=Math.hypot(last[1].X-from[1].X,last[1].Y-from[1].Y), due=N.SPD*(last[0]-from[0])/1000;
    assert(gone>due*.6 && gone<=due+1,"移動要照走 "+gone+" / "+due);
    // 倒數牌：停格中跨過整秒也要換數字。
    const t=still(); t.w.t=9.98; t.push([die("b","a")]); t.run(16,{referee:false}); const sec=()=>t.p.log.map(q=>/(\d+) 秒/.exec(q.t||"")?.[1]).find(Boolean);
    const a=sec(); t.run(50,{referee:false}); t.w.t=10.05; t.push(); t.run(16,{referee:false}); assert(t.p.fx.stop>0); assert.equal(+sec(),+a-1,"倒數停了");
    return "按下後 "+(sent[0][0]-at).toFixed(0)+" 毫秒送出";
  });
  check("減少動態：不停不震不彈，仍有閃白、撞點、文字",()=>{
    for (const [set,who] of [[wall,"a"],[ram,"a"],[rammed,"b"]]) {
      const s=table(undefined,{calm:true}); set(s); let words=0; for (let i=0;i<45;i++) { s.run(16); words+=s.p.log.some(q=>/撞到/.test(q.t||"")); }
      const hit=died(s,who); assert(hit); assert.equal(s.stopped,0); assert.equal(s.freezes.length,0); assert(s.frames.every(f=>f.sh===0));
      assert(s.frames.some(f=>f.white),"要閃白"); assert(s.frames.some(f=>f.at>=hit[0] && f.n>0),"要有撞點"); assert(words); s.run(300); back(s);
    }
  });
  check("別人互撞、別人撞鍋邊：不停、不震、手機不震",()=>{
    const s=still(); shakes=[]; s.push([die("b","c"),die("c","pot")]); s.run(400,{referee:false});
    assert.equal(s.stopped,0); assert(s.frames.every(f=>f.sh===0)); assert.equal(shakes.length,0);
  });
  check("十人混戰整局：停格都是自己的，一秒內閃白不超過三次",()=>{
    let hits=0,mine=0,most=0,brush=0;
    for (const seed of [11,12,13]) {
      const ids=Array.from("abcdefghij"), s=table(ids,{seed}); s.w.t=0; s.p.finger("pointerdown",120,280); let turn=0;
      s.run(43000,{each:()=>{ for (const id of ids.slice(1)) N.botSnake(s.w,id,1/30); if (++turn%6===0) { const a=turn*.13; s.p.finger("pointermove",120+Math.cos(a)*30,280+Math.sin(a)*30); } }});
      const die=s.events.filter(v=>v[1]==="die"), own=die.filter(v=>v[2]==="a" || v[3]==="a"); hits+=die.length; mine+=own.length;
      for (const [at] of s.freezes) assert(own.some(v=>at-v[0]>=0 && at-v[0]<17),"停格不是自己的事");
      for (const f of s.frames) if (f.sh>0) assert(own.some(v=>f.at>=v[0] && f.at-v[0]<=400),"震動不是自己的事");
      const on=[]; s.frames.forEach((f,i)=>{ if (f.white && !s.frames[i-1]?.white) on.push(f.at); });
      for (const t of on) most=Math.max(most,on.filter(v=>v>=t && v<t+1000).length);
      brush+=s.p.log2.filter(v=>v[1].k==="x").length;
    }
    assert(hits>20 && mine>3); assert(most<=3,"閃 "+most); return `相撞 ${hits} 次、我的 ${mine} 次、一秒最多閃 ${most} 次`;
  });
  assert.deepEqual(failed,[]);
  console.log("酒蟲手感全部 PASS");
} else {
  const old=fs.existsSync(new URL("../js/_arcade_old.js",import.meta.url)) && (await import("../js/_arcade_old.js")).snake;
  const views=old ? {改前:old,改後:snake} : {改後:snake}, ids=Array.from("abcdefghij"), sum={}; let own=0;
  for (const seed of [20,21,22,23,24,25,26,27]) for (const name of seed%2 ? Object.keys(views).reverse() : Object.keys(views)) {
    const s=table(ids,{seed,view:views[name]}); s.w.t=0; s.p.finger("pointerdown",120,280); let turn=0; const all=[];
    const draw=s.draw; s.draw=ms=>{ draw(ms); all.push(s.cost); };
    s.run(43000,{each:()=>{ for (const id of ids.slice(1)) N.botSnake(s.w,id,1/30); if (++turn%6===0) { const a=turn*.13; s.p.finger("pointermove",120+Math.cos(a)*30,280+Math.sin(a)*30); } }});
    if (seed>21) (sum[name]||=[]).push(...all); // 前兩局暖機
  }
  for (const k in sum) { const v=sum[k].sort((a,b)=>a-b); console.log(k,"十人 step 平均",(v.reduce((a,b)=>a+b)/v.length).toFixed(4),"毫秒　中位",v[v.length>>1].toFixed(4),"　99%",v[v.length*.99|0].toFixed(4),"　格數",v.length); }
}
