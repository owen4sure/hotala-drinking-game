// 酒蟲大戰：真的裁判、真的畫面類別、真的延遲，不開瀏覽器。
// node test/g_snake.mjs          跑回歸
// node test/g_snake.mjs measure 局數 人數 延遲   碰撞、停頓
// node test/g_snake.mjs win 局數 人數 mash|idle   勝率、平手率
import assert from "node:assert/strict";
import v8 from "node:v8";
v8.setFlagsFromString("--max-old-space-size=500"); // 容器大家共用，不能吃光
const noop=()=>{};
let clock=1e6, cur=null;
Date.now=()=>Math.round(clock);
Object.defineProperty(globalThis,"performance",{value:{now:()=>clock},configurable:true,writable:true});
const gradient=()=>({addColorStop:noop});
function canvas(log) {
  const node={style:{},width:0,height:0};
  const at=[0,0,1], stack=[];
  const ctx=new Proxy({canvas:node,globalAlpha:1,measureText:s=>({width:[...s].length*10}),
    createLinearGradient:gradient,createRadialGradient:gradient,getTransform:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),
    save(){stack.push(at.slice());}, restore(){ const v=stack.pop(); if(v) for(let i=0;i<3;i++) at[i]=v[i]; },
    translate(x,y){at[0]+=x*at[2];at[1]+=y*at[2];}, scale(k){at[2]*=k;},
    fillText(s){node.text=s;},
    drawImage(q,x,y,w,h){ if(q.text) log?.push({t:q.text,x:at[0]+(x+w/2)*at[2],y:at[1]+(y+h/2)*at[2],a:ctx.globalAlpha}); },
    ellipse(x,y,r){ ctx.shape={k:"ell",x:at[0]+x*at[2],y:at[1]+y*at[2],r:r*at[2]}; },
    arc(x,y,r,a,b){ ctx.shape={k:"arc",x:at[0]+x*at[2],y:at[1]+y*at[2],r:r*at[2],span:b-a}; },
    beginPath(){ctx.shape=null;},
    fill(){ if(ctx.shape) log?.push({...ctx.shape,fill:ctx.fillStyle,a:ctx.globalAlpha}); },
    stroke(){ if(ctx.shape) log?.push({...ctx.shape,stroke:ctx.strokeStyle,a:ctx.globalAlpha}); }
  },{get:(o,k)=>o[k]??noop});
  node.getContext=()=>ctx;
  return ctx;
}
Object.assign(globalThis,{window:globalThis,devicePixelRatio:1,addEventListener:noop,removeEventListener:noop,
  Image:class{},matchMedia:()=>({matches:false,addEventListener:noop}),location:{search:"",href:"",hostname:"localhost"},
  localStorage:{getItem:()=>null,setItem:noop},
  document:{hidden:true,createElement:()=>canvas().canvas,addEventListener:noop}});
const N=await import("../shared/snake.js");
const {Worm,STICK}=await import("../js/sync.js");
const {snake}=await import(process.env.VIEW||"../js/arcade.js"); // 可換舊版畫面來比
const {status}=await import("../js/seen.js");
const {FX,Feedback}=await import("../js/fx.js");
const {Table,freshState}=await import("../shared/engine.js");
const {Live}=await import("../shared/live.js");
const {sideOf}=await import("../shared/games.js");
const seeded=s=>()=>{ s=Math.imul(s,1664525)+1013904223>>>0; return s/4294967296; };
const W=844,H=390;

// 記下每支手機每格真的畫出來的距離：頭心到別人身體中線、到鍋邊。
const touch=Worm.prototype.touch;
Worm.prototype.touch=function(others,R,me,now) {
  if (cur) {
    const near={pot:R-N.WALL-Math.hypot(this.x-N.SZ/2,this.y-N.SZ/2)};
    for (const o of others) if (o.id!==me) {
      let best=Infinity;
      for (let i=0;i<o.pts.length;i++) {
        const [ax,ay]=o.pts[i],[bx,by]=o.pts[i+1]||o.pts[i],vx=bx-ax,vy=by-ay,q=vx*vx+vy*vy;
        const t=q?Math.max(0,Math.min(1,((this.x-ax)*vx+(this.y-ay)*vy)/q)):0;
        best=Math.min(best,Math.hypot(ax+vx*t-this.x,ay+vy*t-this.y));
      }
      near[o.id]=best;
    }
    cur.near.push([now,near]); if (cur.near.length>240) cur.near.shift();
    cur.worm=this;
  }
  return touch.call(this,others,R,me,now);
};

export const whys={};
export function client(me,g,names={},send=noop,extra={}) {
  const on={}, log=[], x=canvas(log), feel=new Feedback(noop,false), fx=new FX(noop);
  const c={me,S:{game:"snake",players:[]},g,ids:g.order,raw:id=>names[id]||id};
  const p={me,on,log,x,fx,near:[],sent:[],touches:[],lastX:-1e9,line:""};
  const e={me,g,fx,feel,W,H,tv:false,see:false,c,live:()=>g.ph==="play",
    risk:s=>{ if(g.ph==="play" && s) p.line=status(c,null,s); },
    sess:{lag:0,now:()=>clock,on:(k,f)=>{on[k]=f;return noop;},live:m=>{ if (m.k==="x") { if (clock-p.lastX>700) p.touches.push(clock); p.lastX=clock; } p.sent.push(m); send(m); }},
    on:(k,f)=>on[k]=f,el:{getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture:noop},...extra};
  p.e=e; p.view=snake(e);
  // 粒子用自己的亂數，特效多幾顆不能改到同一串亂數排出來的網路延遲。
  const spark=seeded(41), apart=f=>(...a)=>{ const r=Math.random; Math.random=spark; try { return f(...a); } finally { Math.random=r; } };
  if (on.w) on.w=apart(on.w);
  p.draw=apart(dt=>{ cur=p; log.length=0; fx.step(dt); feel.step(dt); e.raw=dt; p.view.step(x,dt,W,H); cur=null; });
  p.finger=(type,x,y)=>on[type]({type,pointerId:1,clientX:x,clientY:y,preventDefault:noop});
  p.push=a=>{ // 拇指往某個方向推
    if (!p.down) { p.down=[120,280]; p.finger("pointerdown",...p.down); }
    p.finger("pointermove",p.down[0]+Math.cos(a)*30,p.down[1]+Math.sin(a)*30);
  };
  return p;
}

// 一整局。styles：good 認真、mash 亂按、idle 不動、bot 電腦。
export function match({styles,rtt=0,fps=60,seed=1,team=false}) {
  const rnd=seeded(seed), old=Math.random; Math.random=rnd;
  try {
    const T=new Table(freshState("room"));
    styles.forEach((s,i)=>T.addPlayer("p"+i,"客"+i,[0,0],s==="bot"?1:0));
    T.rnd=m=>Math.floor(rnd()*m);
    T.act("p0","lob","snake"); if (team) T.act("p0","opt",1); T.act("p0","start");
    const g=T.S.g, queue=[], phones={}, last={}, stat={hits:0,ghost:0,touch:0,missed:0,stall:0,frames:0,pull:0,again:0,longest:0,falls:{}};
    const later=(key,f)=>{ const at=Math.max(last[key]||0,clock+(rtt?rtt/2+rnd()*rtt*.15:0)); last[key]=at; queue.push([at,f]); };
    const L=new Live(T,m=>{ const s=JSON.stringify(m);
      for (const v of m.e||[]) if (v[0]==="die" && phones[v[1]]) deaths.push([clock,v[1],v[2],v[8]]);
      for (const id in phones) later("d"+id,()=>{ const q=JSON.parse(s); phones[id].last=q; phones[id].on.w(q); });
    },noop), deaths=[];
    styles.forEach((s,i)=>{ if (s==="bot") return; const id="p"+i;
      phones[id]=client(id,g,{},m=>later("u"+id,()=>{
        if (m.k==="x" && L.w?.s && process.env.WHY) { const w=L.w,v=w.s[id],o=w.s[m.by];
          const d=o?Math.min(Math.hypot(o.x-m.X,o.y-m.Y),...o.b.map(q=>Math.hypot(q[0]-m.X,q[1]-m.Y))):0;
          const why=!v.alive?"自己剛撞完":w.t<v.safe?"自己保護中":Math.hypot(m.X-v.x,m.Y-v.y)>200?"離太遠":m.by==="pot"?(Math.hypot(m.X-850,m.Y-850)<N.radiusAt(w.t)-15?"沒到鍋邊":"收"):!o.alive||w.t<o.safe?"對方保護中":d>=N.HIT?"身體已離開"+(d<45?"(<45)":d<80?"(<80)":"(遠)"):"收";
          whys[why]=(whys[why]||0)+1; }
        L.msg(id,JSON.parse(JSON.stringify({...m,r:g.r}))); }));
      phones[id].e.sess.lag=rtt||1; phones[id].style=s; phones[id].rnd=seeded(seed*97+i); });
    L.sync(); clearInterval(L.tm);
    let next=clock; const dt=1/fps;
    const flush=()=>{ queue.sort((a,b)=>a[0]-b[0]); while(queue.length && queue[0][0]<=clock) queue.shift()[1](); };
    for (let i=0;i<fps*70 && g.ph!=="end";i++) {
      clock+=1000*dt;
      flush();
      if (g.ph==="count" && T.dueAt()<=clock) { T.pump(); L.sync(); clearInterval(L.tm); }
      while (next<=clock) { next+=1000/30; if (L.w) L.loop(); clearInterval(L.tm); }
      flush();
      for (const id in phones) {
        const p=phones[id];
        const from=p.worm && [p.worm.x,p.worm.y,p.worm.pull];
        p.draw(dt);
        if (from && g.ph==="play" && p.last?.tm<N.LIMIT && p.worm.alive) {
          stat.frames++;
          const d=Math.hypot(p.worm.x-from[0],p.worm.y-from[1]);
          if (d<N.SPD*dt*.2) { stat.stall++; p.stuck=(p.stuck||0)+1; stat.longest=Math.max(stat.longest,p.stuck/fps);
            if (process.env.WHY) { const w=p.worm,k="停:"+(w.safe?"保護":w.hit?"等裁判":"一般")+(Math.hypot(w.x-850,w.y-850)>N.radiusAt(p.last.tm)-20?"貼鍋邊":"鍋內"); whys[k]=(whys[k]||0)+1; } } else p.stuck=0;
          if (p.worm.pull>from[2]) stat.pull++;
        }
        if (g.ph!=="play" || !p.last || p.style==="idle") continue;
        if (p.style==="mash") { if ((p.wait=(p.wait||0)-dt)<=0) { p.wait=.12+p.rnd()*.3; p.push(p.rnd()*6.283); } continue; }
        // 認真玩：看自己手機上的畫面，每 0.2 秒看一次，反應再慢 0.18 秒。
        if ((p.wait=(p.wait||0)-dt)<=0) {
          p.wait=.2;
          const w={t:p.last.tm,rnd:p.rnd,seats:3,food:p.last.f,s:{}};
          for (const q of p.last.s) { const b=[]; for(let j=0;j<q[6].length;j+=2) b.push([q[6][j],q[6][j+1]]);
            w.s[q[0]]={id:q[0],tm:g.A?sideOf(g,q[0]):q[0],x:q[1],y:q[2],a:q[3],want:q[3],alive:!!(q[4]||q[0]===id),b}; }
          const s=w.s[id]; if (p.worm) Object.assign(s,{x:p.worm.x,y:p.worm.y,a:p.worm.a});
          N.botSnake(w,id,1); const a=s.want; (p.plan||=[]).push([clock+180,a]);
        }
        while (p.plan?.length && p.plan[0][0]<=clock) p.push(p.plan.shift()[1]);
      }
      // 判中的當下與之後一小段，受害者自己的畫面有沒有貼到。
      while (deaths.length && deaths[0][0]+rtt+120<clock) {
        const [at,id,by,kind]=deaths.shift(), p=phones[id];
        stat.hits++;
        const reach=by==="pot"?6:N.HR+N.FACE-1.5, back=rtt+800;
        const seen=Math.min(...p.near.filter(q=>q[0]>=at-back).map(q=>q[1][by]??Infinity));
        if (seen>reach) { stat.ghost++; if (process.env.WHY) console.log("  誤判",by==="pot"?"鍋邊":styles[+by.slice(1)],"頭碰頭",kind,"畫面最近",Math.round(seen),"需",reach); }
        (stat.falls[id]||=[]).push(at);
      }
    }
    clearInterval(L.tm);
    // 手機說碰到（同一下重送算一次），結果沒扣。
    for (const id in phones) {
      const p=phones[id]; stat.touch+=p.touches.length;
      for (const at of p.touches) if (!(stat.falls[id]||[]).some(t=>t>=at-rtt*.75-120 && t<=at+rtt*1.3+400)) stat.missed++;
      const f=stat.falls[id]||[]; for (let i=1;i<f.length;i++) if (f[i]-f[i-1]<1500) stat.again++;
    }
    return {T,g,stat,phones};
  } finally { Math.random=old; }
}
// 固定兩人場面，自己擺快照。
function stage(ph="play",ids=["a","b","c"]) {
  const g={ph,order:ids,r:1,countEnd:clock+2000,due:clock+2000}, w=N.newPit(ids,null,seeded(7));
  w.food=[]; const p=client("a",g,{a:"小林",b:"老闆",c:"小美"});
  w.t=5; ids.forEach((id,i)=>{ Object.assign(w.s[id],{x:600+i*200,y:850,hx:600+i*200,hy:850,a:0,want:0}); w.s[id].b=w.s[id].b.map((_,k)=>[600+i*200,865+15*k]); });
  const push=(e=[])=>{ w.ev=e; p.on.w(JSON.parse(JSON.stringify({k:"snake",at:clock,...N.snapPit(w)}))); };
  const run=ms=>{ for (let t=0;t<ms;t+=1000/60) { clock+=1000/60; p.draw(1/60); } };
  return {g,w,p,push,run};
}
const failed=[];
function check(name,f) { try { f(); console.log("PASS",name); } catch (e) { failed.push(name); console.log("FAIL",name,"｜",e.message.split("\n")[0]); } }
if (!process.argv[2]) {
  check("連吃一串累加成一個數字，停口才重算",()=>{
    const {w,p,push,run}=stage(); push(); run(100);
    const gains=()=>p.log.filter(q=>/^\+\d/.test(q.t||"")).map(q=>q.t);
    for (const v of [3,1,3,2]) { w.t+=.13; push([["eat","a",1,v]]); run(130); }
    assert.deepEqual(gains(),["+9"]);
    w.t+=.1; push([["die","b","a",800,850,0,4,null,false,800,850]]); run(30);
    assert.deepEqual(gains(),["+9"],"別人撞到我不能蓋掉");
    assert(p.log.some(q=>/撞到你的身體/.test(q.t||"")),"別人撞到我要說");
    run(1100); w.t+=1.1; push([["eat","a",2,1]]); run(30);
    assert.deepEqual(gains(),["+1"]);
    w.t+=.1; push([["die","a","pot",600,850,0,4,null,false,600,850]]); run(30);
    assert.deepEqual(gains(),[]);
  });
  check("倒數就看得到圓盤，推過就交給手指",()=>{
    const {g,p,push,run}=stage("count"); push(); run(50);
    const pads=()=>p.log.filter(q=>q.k==="ell" && q.fill && Math.abs(q.r-STICK)<.01);
    assert.equal(pads().length,1,"沒有圓盤");
    const q=pads()[0]; assert(q.a>.4 && q.x-STICK>=40 && q.x<W/3 && q.y>H/2 && q.y+STICK<H-32,"圓盤位置 "+q.x+","+q.y);
    g.ph="play"; run(50); assert.equal(pads().length,1,"開打還沒推也要在");
    p.finger("pointerdown",700,250); p.finger("pointermove",730,250); run(20);
    assert.equal(pads().length,1); assert.equal(Math.round(pads()[0].x),700,"按哪裡，圓心就在哪裡");
    p.finger("pointerup",730,250); run(600); assert.equal(pads().length,0,"推過就不再擋畫面");
  });
  check("保護時間看得見：白圈一路縮，縮完才會再撞",()=>{
    for (const id of ["a","b"]) {
      const {w,p,push,run}=stage(); push(); run(100);
      w.s[id].safe=w.t+N.SHIELD; const start=w.t, spans=[];
      push([["die",id,"pot",w.s[id].x,w.s[id].y,0,4,null,false,w.s[id].x,w.s[id].y]]);
      for (let i=0;i<14;i++) { run(66); w.t+=.0667; push();
        spans.push(p.log.filter(q=>q.k==="arc" && q.stroke==="#fff9ce").map(q=>q.span/(Math.PI*2))[0] ?? 0); }
      assert(spans[0]>.8,id+" 一撞就要看到整圈 "+spans[0]);
      for (let i=1;i<spans.length;i++) assert(spans[i]<spans[i-1],id+" 要一路縮 "+spans.map(v=>v.toFixed(2)));
      assert(spans.at(-1)<.2,id+" 快結束要剩一點點 "+spans.at(-1));
      w.t=start+N.SHIELD+.01; push(); run(200);
      assert(!p.log.some(q=>q.stroke==="#fff9ce" && q.k==="arc"),"結束後不留圈");
    }
  });
  check("底下那行點名在追誰、誰會喝",()=>{
    const c={me:"a",S:{game:"snake"},g:{},raw:id=>({a:"小林",b:"老闆",c:"小美",d:"阿明"})[id]};
    const line=(...n)=>status(c,null,n.map((v,i)=>["abcd"[i],v]));
    assert.equal(line(65,67,30),"第 2 名　差老闆 2 節　比墊底的小美多 35 節");
    assert.equal(line(67,65,30),"第 1 名　領先老闆 2 節　比墊底的小美多 37 節");
    assert.equal(line(40,40,30),"第 1 名　和老闆同長　比墊底的小美多 10 節");
    assert.equal(line(30,65,33),"墊底　再吃 4 節贏過小美就不用喝");
    assert.equal(line(30,65,30),"並列最短　再吃 1 節贏過小美就不用喝");
    assert.equal(line(40,50,50,30),"第 3 名　比墊底的阿明多 10 節");
    assert.equal(line(20,12),"第 1 名　領先老闆 8 節");
    assert.equal(line(12,20),"墊底　再吃 8 節就不用喝");
  });
  check("手機剛才看到的身體也算碰到，太久或太遠不算",()=>{
    const set=()=>{ const w=N.newPit(["a","b"],null,seeded(3)); w.food=[]; w.t=5;
      Object.assign(w.s.a,{x:850,y:850,b:[[850,1200]],waiting:true}); Object.assign(w.s.b,{x:850,y:750,a:-1.57,want:-1.57,len:4,b:[[850,765],[850,780],[850,795],[850,810]]}); return w; };
    const go=(w,s)=>{ for (let t=0;t<s;t+=1/30) { w.s.b.waiting=false; N.stepPit(w,1/30); } };
    let w=set(); go(w,.4); assert(!w.s.a.safe,"裁判自己沒判到"); w.s.a.x=850; w.s.a.y=835; assert(N.crash(w,"a","b",850,835),"0.4 秒前還在這裡");
    w=set(); go(w,1.2); w.s.a.y=835; assert(!N.crash(w,"a","b",850,835),"離開太久");
    w=set(); go(w,.4); w.s.a.y=930; assert(!N.crash(w,"a","b",850,930),"一直沒靠近");
    w=set(); go(w,.1); w.s.b.t=w.t; w.s.b.safe=w.t+N.SHIELD; w.s.b.waiting=true; w.s.a.y=835;
    assert(N.crash(w,"a","b",850,835),"對方剛撞完，手機上還是實的");
    N.stepPit(w,1/30); assert.equal(w.ev.filter(v=>v[0]==="die" && v[1]==="a").length,1,"收了就要扣");
    // 頭碰到還在保護的人：只扣撞上去的，不能等對方保護結束再補扣。
    w=set(); go(w,.1); const {a,b}=w.s; b.t=w.t; b.safe=w.t+N.SHIELD; b.waiting=true;
    Object.assign(a,{x:b.x+20,y:b.y}); assert(N.crash(w,"a","b",a.x,a.y));
    N.stepPit(w,1/30); Object.assign(a,{x:850,y:1200,b:[[850,1250]]}); a.waiting=true;
    for (let i=0;i<60;i++) { a.waiting=true; b.waiting=true; if (!a.alive) a.b=[[850,1250]]; N.stepPit(w,1/30); }
    assert.equal(w.ev.filter(v=>v[0]==="die" && v[1]==="b").length,0,"保護結束後隔空補扣");
    w=set(); go(w,.1); w.s.b.t=w.t-.8; w.s.b.safe=w.t+.25; w.s.a.y=835; assert(!N.crash(w,"a","b",850,835),"對方透明很久了");
  });
  check("按下到畫面動，不超過一格",()=>{
    const {w,p,push,run}=stage(); push(); run(100); const lat=[], rnd=seeded(5);
    let a=0; p.finger("pointerdown",300,200);
    for (let i=0;i<200;i++) { a+=1.2; const wait=rnd()*1000/60, before=p.worm.a;
      clock+=wait; const at=clock; p.finger("pointermove",300+Math.cos(a)*30,200+Math.sin(a)*30);
      clock+=1000/60-wait; p.draw(1/60); assert(Math.abs(p.worm.a-before)>.05,"沒轉"); lat.push(clock-at);
      for (let j=0;j<6;j++) { clock+=1000/60; p.draw(1/60); }
      if (i%3===0) { w.t+=.11; w.t=Math.min(w.t,40); Object.assign(w.s.a,{x:p.worm.x,y:p.worm.y}); push(); } }
    lat.sort((x,y)=>x-y); console.log("  按下到畫面動 毫秒 中位",lat[100].toFixed(1),"最久",lat[199].toFixed(1)); assert(lat[199]<=1000/60+.01);
  });
  check("四人延遲 200 毫秒，畫面碰到幾乎都要判，沒碰到不扣",()=>{
    const sum={touch:0,missed:0,hits:0,ghost:0};
    for (const seed of [100,101,102,103]) { const {stat}=match({styles:Array(4).fill("good"),rtt:200,fps:30,seed}); for (const k in sum) sum[k]+=stat[k]; }
    // 漏判真正的比例約 7%，四局只有七八十次，換一串亂數就在 4% 到 10% 之間跳。
    console.log("  "+JSON.stringify(sum)); assert(sum.touch>25); assert(sum.missed/sum.touch<.12,"漏判 "+sum.missed+"/"+sum.touch); assert(sum.ghost/sum.hits<.04,"誤判 "+sum.ghost+"/"+sum.hits);
  });
  assert.deepEqual(failed,[]);
  console.log("酒蟲 7 項 PASS");
}
if (process.argv[2]==="measure") {
  const games=+process.argv[3]||6;
  for (const n of (process.env.N||process.argv[4]||"2,4,10").split(",").map(Number)) for (const rtt of (process.argv[5]||"0,200,400").split(",").map(Number)) {
    const sum={hits:0,ghost:0,touch:0,missed:0,stall:0,frames:0,pull:0,again:0,longest:0};
    for (let j=0;j<games;j++) {
      const styles=Array.from({length:n},(_,i)=>i<Math.min(n,4)?"good":"bot");
      const r=match({styles,rtt,seed:100+j});
      for (const k in sum) sum[k]=k==="longest"?Math.max(sum[k],r.stat[k]):sum[k]+r.stat[k];
    }
    console.log(n+"人 延遲"+rtt,JSON.stringify(sum),JSON.stringify(whys)); for (const k in whys) delete whys[k];
  }
}
if (process.argv[2]==="win") {
  const games=+process.argv[3]||20;
  for (const n of (process.argv[4]||"2,4,10").split(",").map(Number)) for (const rival of (process.argv[5]||"mash,idle").split(",")) {
    let win=0,tie=0,drink=0,foe=0;
    for (let j=0;j<games;j++) {
      const styles=Array.from({length:n},(_,i)=>i===0?"good":i===1?rival:"bot");
      const {g}=match({styles,rtt:60,fps:30,seed:900+j});
      const at=id=>g.tab.find(r=>r.id===id);
      if (at("p0").n>at("p1").n || at("p1").idle) win++;
      if (!g.lose.length) tie++;
      if (g.lose.includes("p0")) drink++; if (g.lose.includes("p1")) foe++;
    }
    console.log(n+"人 認真對"+(rival==="mash"?"亂按":"不動"),"贏",win/games,"沒人喝",tie/games,"認真喝",drink/games,"對方喝",foe/games);
  }
}
