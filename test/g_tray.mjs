// 端酒不灑：真的畫面、真的連線類別、真的裁判，只有時鐘、線路和手指是假的。
// 用法：node test/g_tray.mjs [每種人數與延遲跑幾桌] [勝率局數]
import assert from "node:assert/strict";
const ROUNDS=+process.argv[2]||12, GAMES_N=+process.argv[3]||400, soft=process.argv[4]==="量";
const fails=[], check=(ok,text)=>{ if(!ok) { fails.push(text); console.log("✗",text); } };

// 虛擬時鐘與排程
let clock=1800000000000, serial=0; const jobs=[];
const at=(t,f)=>{ const j={t,f,n:serial++}; let i=jobs.length; while(i && (jobs[i-1].t>t)) i--; jobs.splice(i,0,j); return j; };
const drop=j=>{ if(j) j.off=1; };
function runTo(end) { while(jobs.length && jobs[0].t<=end) { const j=jobs.shift(); if(j.off) continue; clock=Math.max(clock,j.t); j.f(); } clock=end; }
Date.now=()=>clock;
Object.defineProperty(globalThis,"performance",{value:{now:()=>clock},configurable:true});
globalThis.setTimeout=(f,ms=0)=>at(clock+Math.max(0,ms),f); globalThis.clearTimeout=drop; globalThis.clearInterval=drop;
globalThis.setInterval=(f,ms)=>{ const j={off:0}; const again=()=>{ if(j.off) return; f(); at(clock+ms,again); }; at(clock+ms,again); return j; };
let seed=20261231; const rnd=()=>{ seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
Math.random=rnd;

const noop=()=>{}; let poses=null, texts=null;
const special={ measureText:()=>({width:32}), transform:(...a)=>poses?.push(a), fillText:t=>texts?.push(String(t)), createLinearGradient:()=>({addColorStop:noop}), createRadialGradient:()=>({addColorStop:noop}) };
const ctx=new Proxy({},{get:(o,k)=>special[k]||(k in o?o[k]:noop),set:(o,k,v)=>(o[k]=v,true)});
class Socket { constructor() { this.readyState=0; Socket.made.push(this); } send(m) { this.up(m); } close() { this.readyState=3; } } Socket.made=[];
Object.assign(globalThis,{ window:globalThis, innerWidth:390, innerHeight:750, devicePixelRatio:1, addEventListener:noop, removeEventListener:noop, WebSocket:Socket, location:{search:"",hostname:"x",protocol:"http:"},
  localStorage:{getItem:()=>null,setItem:noop,removeItem:noop}, sessionStorage:{getItem:()=>null,setItem:noop}, matchMedia:()=>({matches:false,addEventListener:noop}), alert:noop,
  document:{hidden:false,addEventListener:noop,removeEventListener:noop,getElementById:()=>null,createElement:()=>({getContext:()=>ctx,style:{}})} });
const { Table, freshState }=await import("../shared/engine.js");
const M=await import("../shared/mini.js"), { GAMES }=await import("../shared/games.js");
const { client }=await import("../js/entry.js"), { tray }=await import("../js/mini.js"), { FX, Feedback }=await import("../js/fx.js"), { status }=await import(process.argv[5]||"../js/seen.js"); // 第五個參數可換舊版名次來比

const W=390, H=750;
// 與 arcade.js 的外框相同：時間、交卷、進度包都照原樣接
function phone(sess,me,state) {
  const hand={}, a={pos:{}}, env={ me, see:false, tv:false, fx:new FX(noop), pos:a.pos, seed:1,
    el:{getBoundingClientRect:()=>({left:0,top:0,right:W}),setPointerCapture:noop,hasAttribute:()=>true,setAttribute:noop},
    on:(k,f)=>{hand[k]=f;}, get g(){return state().g;}, get c(){ return a.c={S:state(),g:state().g,me,local:false,over:state().g.ph==="end",final:state().g.ph==="end"?state().g:null,raw:i=>i,P:()=>({on:true})}; },
    live:()=>state().g.ph==="play", limit:()=>state().g.stop?(state().g.stop-state().g.since)/1000:20,
    elapsed:()=>Math.max(0,Math.min(env.limit(),(sess.now()-state().g.since)/1000)),
    finish(v) { if(a.sent) return; a.sent=1; if(!env.moved) v=[v[0],env.g.seed,"idle",0]; a.value=v; setTimeout(()=>sess.act("score",v)); } };
  env.feel=new Feedback(noop,false,noop);
  env.sess={now:()=>sess.now(),send:m=>sess.send({...m,moved:!!env.moved})};
  a.G=tray(env);
  return {env,a,hand,G:a.G,draw(dt=1/60){ a.G.step(ctx,dt,W,H); }};
}
const touch=(x,y)=>({pointerId:1,clientX:x,clientY:y,preventDefault:noop});

// ───── 一、手指到畫面 ─────
function solo(seedNo=7,ph="play") {
  const S={game:"tray",g:{seed:seedNo,ids:["a"],v:{},ph,since:clock,stop:clock+20000}}, sess={now:()=>clock,send:noop,act:noop};
  return {S,p:phone(sess,"a",()=>S)};
}
const pose=p=>{ poses=[]; p.draw(); const q=poses[0]; poses=null; return q; };
const moved=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])))>.004;
{
  let worst=0, sum=0, n=0;
  for(const hz of [60,30]) for(let k=0;k<200;k++) {
    const {p}=solo(k+3); const f=1000/hz; let t=clock+300+rnd()*900; // 第一次撞桌之前，盤子還有酒
    while(clock<t) { runTo(clock+f); p.draw(1/hz); }
    const before=pose(p); const wait=rnd()*f; runTo(clock+wait); const t0=clock;
    p.hand.pointerdown(touch(200,500)); p.hand.pointermove(touch(200+30*(k%2?1:-1),500));
    let ms=0; runTo(clock+f-wait); for(let i=0;i<30;i++) { const q=pose(p); ms=clock-t0; if(moved(before,q)) break; runTo(clock+f); }
    worst=Math.max(worst,ms); sum+=ms; n++; p.G.end();
  }
  console.log("手指動到盤面動：平均",(sum/n).toFixed(1),"毫秒，最久",worst.toFixed(1),"毫秒");
  check(worst<=70,"手指動了，畫面超過兩格才動 "+worst);
}
{ // 撞桌那一下反推，同一局有推和沒推各跑一次，幾毫秒後畫面看得出差別
  const run=(k,push)=>{
    const {p}=solo(k), w=M.newTray(k); let u=0,v=0; const start=clock, out=[]; let hit=0; p.hand.pointerdown(touch(200,400));
    for(let i=0;i<400;i++) {
      runTo(start+(i+1)*1000/60); const t=Math.floor(p.env.elapsed()*100+1e-7); while(w.tick<t && !w.done) M.trayTick(w,u,v);
      const q=pose(p); if(hit) { out.push(q); if(out.length>24) break; }
      const c=w.c.filter(c=>c.on).sort((a,b)=>b.x*b.x+b.y*b.y-a.x*a.x-a.y*a.y)[0];
      if(!hit) { u=c?-(c.x+c.vx*.3)*1.6:0; v=c?-(c.y+c.vy*.3)*1.6:0; const m=Math.hypot(u,v); if(m>1){u/=m;v/=m;} }
      if(!hit && w.impact) { hit=1; u=push?-w.impact.x:0; v=push?-w.impact.y:0; }
      p.hand.pointermove(touch(200+u*57,400+v*57));
    }
    p.G.end(); return out;
  };
  const ms=[]; for(let k=3;k<63;k++) { const a=run(k,true), b=run(k,false); if(!a.length || a.length!==b.length) continue; const i=a.findIndex((q,i)=>Math.max(...q.map((v,j)=>Math.abs(v-b[i][j])))>.08); ms.push((i<0?a.length:i+1)*1000/60); }
  ms.sort((a,b)=>a-b); console.log("撞桌當下反推，看得出來要",ms[ms.length>>1].toFixed(0),"毫秒（中位），最久",ms.at(-1).toFixed(0),"毫秒，",ms.length,"局");
  check(ms.at(-1)<=34,"撞桌時反推，畫面慢 "+ms.at(-1).toFixed(0)+" 毫秒才有反應");
}
{ // 推過頭之後反向，手指要走多遠盤子才開始回來
  const out=[];
  for(const far of [58,90,120,160]) {
    const {p}=solo(9); runTo(clock+500); p.draw();
    p.hand.pointerdown(touch(200,500)); p.hand.pointermove(touch(200+far,500)); runTo(clock+17); p.draw(); runTo(clock+17); const full=pose(p);
    let px=0; for(;px<200;px+=2) { p.hand.pointermove(touch(200+far-px,500)); runTo(clock+17); if(moved(full,pose(p))) break; }
    out.push([far,px]); p.G.end();
  }
  console.log("推過頭再反向，空走幾點盤子才動：",out.map(([a,b])=>a+"點→"+b).join("，"));
  check(out.every(([,px])=>px<=8),"推過頭後反向有空程 "+JSON.stringify(out));
}
{ // 倒數時拇指已經推著，開打後要算
  const {S,p}=solo(9,"count"); p.hand.pointerdown(touch(200,500)); p.hand.pointermove(touch(240,500)); p.draw();
  runTo(clock+300); S.g={...S.g,ph:"play",since:clock,stop:clock+20000}; runTo(clock+17); p.draw(); runTo(clock+17); p.draw();
  const q=pose(p); console.log("倒數先推著，開打後盤子傾斜",(1-q[0]).toFixed(3)); check(1-q[0]>.02,"倒數先推著，開打後盤子不理手指"); p.G.end();
}
{ // 提示不能直接報出要拖哪邊
  let told=0,n=0; for(let k=3;k<33;k++) { const {p}=solo(k); p.hand.pointerdown(touch(200,500)); p.hand.pointermove(touch(204,500));
    for(let i=0;i<200;i++) { runTo(clock+17); texts=[]; p.draw(); n++; if(texts.some(t=>/往[上下左右]/.test(t))) told++; texts=null; } p.G.end(); }
  console.log("直接報答案的畫格",told,"／",n); check(!told,"撞桌提示直接報方向");
}

// ───── 二、連線：交分、判輸、即時名次 ─────
function match(n,rtt) {
  for(const j of jobs) j.off=1; jobs.length=0; Socket.made.length=0;
  const T=new Table(freshState("room")), P=[]; T.rnd=k=>Math.floor(rnd()*k);
  const delay=()=>rtt?Math.max(1,rtt/2+120*rnd()-60)+(rnd()<.03?rtt:0):0;
  let batch={}, next=0, timer=null;
  const state=p=>p.down({t:"s",now:clock,wire:99,S:structuredClone(T.viewFor(p.id))});
  const changed=late=>{ if(late) timer||=at(clock+250,()=>{timer=null;P.forEach(state);}); else { drop(timer); timer=null; P.forEach(state); } arm(); };
  let alarm; const arm=()=>{ drop(alarm); const d=T.dueAt(); if(d<Infinity) alarm=at(Math.max(clock+1,d),()=>{ if(T.pump()) changed(); else arm(); }); };
  for(let i=0;i<n;i++) {
    const c=client(), p={id:"p"+i,seen:null}; c.me.id=p.id; T.addPlayer(p.id,p.id,[0,0]); P.push(p);
    let up=0, down=0; const s=new c.Room("ABCD"); p.sess=s; const ws=Socket.made.at(-1); ws.readyState=1;
    ws.up=raw=>{ up=Math.max(up,clock+delay()); at(up,()=>{ const m=JSON.parse(raw), g=T.S.g;
      if(m.t==="ping") return p.down({t:"pong",c:m.c,now:clock});
      if(m.t==="a") { if(T.act(p.id,m.a,m.x,m.r)) changed(m.a==="score"); }
      if(m.t==="pos" && g?.ph==="play") { (T.hint||={})[p.id]=[g.seed,m.d[0],m.moved]; batch[p.id]=m.d; if(clock<next) return; next=clock+250; for(const q of P) q.down({t:"pos",p:p.id,d:batch[p.id],batch,seed:g.seed}); } }); };
    p.down=m=>{ const raw=JSON.stringify(m); down=Math.max(down,clock+delay()); at(down,()=>ws.onmessage({data:raw})); };
    s.on("pos",m=>{ if(p.view) p.view.a.pos[m.p]={d:m.d,at:clock}; });
    c.rules.GAMES=GAMES;
  }
  P.forEach(state); arm(); runTo(clock+11000);
  T.act("p0","lob","tray"); T.act("p0","start"); changed();
  // 每人反應快慢不同；影子盤用同一批手勢重算，當作應得的成績
  for(const p of P) Object.assign(p,{lag:11+Math.floor(rnd()*13),noise:.06+rnd()*.18,gain:.86+rnd()*.3,frame:rnd()*16,plan:[],q:[],x:0,y:0});
  const live={say:0,wrong:0,stuck:0}; let end=0;
  for(let i=0;i<3000;i++) {
    runTo(clock+1000/60);
    for(const p of P) {
      const S=p.sess.S, g=S?.g; if(!g || g.ph!=="play" && g.ph!=="end") continue;
      p.view||=phone(p.sess,p.id,()=>p.sess.S);
      if(g.ph==="play" && !p.world) { p.world=M.newTray(g.seed); p.view.hand.pointerdown(touch(200,500)); p.ox=200; p.oy=500; }
      const w=p.world, tick=g.ph==="play"?Math.floor(p.view.env.elapsed()*100+1e-7):0;
      if(w && !w.done && g.ph==="play") {
        while(w.tick<tick && !w.done) { while(p.q.length && p.q[0][0]<=w.tick) [,p.x,p.y]=p.q.shift(); M.trayTick(w,p.x,p.y); }
        // 看見之後隔一段反應時間才推
        let X=0,Y=0,Q=0; for(const c of w.c) if(c.on) { const x=c.x+c.vx*.35,y=c.y+c.vy*.35,k=.05+(x*x+y*y)**2; X+=x*k;Y+=y*k;Q+=k; }
        let x=-(X/(Q||1)*1.65)*p.gain+(rnd()*2-1)*p.noise, y=-(Y/(Q||1)*1.65)*p.gain+(rnd()*2-1)*p.noise; const m=Math.hypot(x,y); if(m>1) { x/=m; y/=m; }
        p.plan.push([tick+p.lag,x,y]); while(p.plan.length && p.plan[0][0]<=tick) { const [,u,v]=p.plan.shift(); p.view.hand.pointermove(touch(p.ox+u*58,p.oy+v*58));
          if(p.q.at(-1)?.[0]===tick) p.q.pop(); p.q.push([tick,u,v]); }
      }
      p.view.draw();
      // 每 0.2 秒讀一次畫面上那行即時名次，跟同一刻全桌真正剩幾杯比
      if(g.ph==="play" && i%12===0 && P.every(q=>q.world) && w.tick>1500) {
        // 此刻收盤誰會喝：先比杯數，再比撐多久，再比各杯合計
        const line=status(p.view.env.c,{current:p.view.a}), now=q=>{ const v=q.world, rest=v.done?0:2000-v.tick; return (v.n*10000+v.tick+rest)*1e5+M.trayHeld(v)+v.n*rest; };
        const all=P.map(now), low=Math.min(...all), mine=now(p);
        // 消息在路上的時間（單程、抖動、塞車、每 250 毫秒一包）內說錯是線路，超過還說錯才是程式錯
        if(line && line!=="等大家出手") { live.say++; const bad=mine===low && /暫時不用喝/.test(line) || mine>low && /墊底/.test(line);
          if(bad) { live.wrong++; p.bad||=clock; if(clock-p.bad>rtt*1.5+700) live.stuck++; } else p.bad=0; }
      }
    }
    if(process.argv[6]==="舊收分" && T.S.g.ph==="play" && !T.old) { T.old=1; T.S.g.due=T.S.g.stop+500; arm(); }
    if(T.S.g.ph==="end" && !end) end=i+60; if(end && i>end) break;
  }
  const g=T.S.g, r={players:n,lost:0,off:0,wrong:0,live,tie:!g.lose.length,held:0};
  assert.equal(g.ph,"end");
  for(const p of P) { const want=M.trayScore(p.world); if(g.idle?.[p.id]) r.lost++; else if(g.v[p.id]!==want) r.off++; }
  // 影子盤排出來該喝的人
  const key=p=>M.trayScore(p.world)*1e5+M.trayHeld(p.world), k=P.map(key), low=Math.min(...k), should=k.every(v=>v===low)?[]:P.filter((p,i)=>k[i]===low).map(p=>p.id);
  r.wrong=+(JSON.stringify([...g.lose].sort())!==JSON.stringify(should.sort()));
  r.innocent=g.lose.filter(i=>!should.includes(i)).length; r.missed=should.filter(i=>!g.lose.includes(i)).length;
  const main=P.map(p=>M.trayScore(p.world)).sort((a,b)=>a-b); r.held=+(main[0]===main[1] && !r.tie);
  for(const p of P) { p.view?.G.end(); p.sess.close(); }
  return r;
}
for(const n of [2,4,10]) for(const rtt of [0,200,400,800]) {
  const L=Array.from({length:n===10?Math.ceil(ROUNDS/2):ROUNDS},()=>match(n,rtt)), sum=f=>L.reduce((a,r)=>a+f(r),0), seats=sum(r=>r.players);
  const say=sum(r=>r.live.say), bad=sum(r=>r.live.wrong);
  console.log(`${n} 人 往返 ${rtt}：${L.length} 桌，有玩卻當沒出手 ${sum(r=>r.lost)}/${seats}，成績對不上 ${sum(r=>r.off)}，冤枉喝 ${sum(r=>r.innocent)}，該喝沒喝 ${sum(r=>r.missed)}，平手 ${sum(r=>+r.tie)}，靠合計秒數分 ${sum(r=>r.held)}，末五秒名次說錯 ${bad}/${say}，其中不是線路的 ${sum(r=>r.live.stuck)}`);
  check(!sum(r=>r.lost+r.off+r.innocent+r.missed),`${n} 人往返 ${rtt} 有人被誤判`);
  check(sum(r=>r.live.stuck)<=say*.01,`${n} 人往返 ${rtt} 即時名次一直說錯 ${sum(r=>r.live.stuck)}/${say}`);
}

// ───── 三、勝率 ─────
function hand(seedNo,style) {
  if(style==="認真") { const b=M.balance(seedNo,Math.floor(rnd()*1e9),180,.18,1); return [b.n,"played",b.held]; }
  const w=M.newTray(seedNo); let x=0,y=0; while(!w.done) { if(style==="亂按" && w.tick%11===0) { const a=rnd()*7; x=Math.cos(a);y=Math.sin(a); } M.trayTick(w,x,y); }
  return [M.trayScore(w),style==="不動"?"idle":"played",style==="不動"?0:M.trayHeld(w)];
}
for(const n of [2,4,10]) {
  const row=[]; let tie=0, all=0;
  for(const style of ["認真","亂按","不動"]) {
    let lose=0, beat=0;
    for(let i=0;i<GAMES_N;i++) {
      const T=new Table(freshState("room")); T.rnd=k=>Math.floor(rnd()*k); for(let j=0;j<n;j++) T.addPlayer("p"+j,"p"+j,[0,0]);
      T.act("p0","lob","tray"); T.act("p0","start"); clock=T.S.g.due; T.pump(); const g=T.S.g; clock+=20001;
      const me=hand(g.seed,style); T.act("p0","score",[me[0],g.seed,me[1],me[2]],g.r);
      for(let j=1;j<n;j++) { const b=M.trayBot(T,g); T.act("p"+j,"score",[b[1],g.seed,"played",b[4]],g.r); if(me[0]>b[1] || me[0]===b[1] && me[2]>b[4]) beat+=1/(n-1); }
      assert.equal(g.ph,"end"); if(g.lose.includes("p0")) lose++; if(style==="認真") { all++; if(!g.lose.length) tie++; }
    }
    row.push([style,lose/GAMES_N,beat/GAMES_N]);
  }
  console.log(`${n} 人對電腦 ${GAMES_N} 局：`+row.map(([s,l,b])=>`${s} 喝 ${(l*100).toFixed(1)}% 贏過對手 ${(b*100).toFixed(1)}%`).join("，")+`，平手 ${(tie/all*100).toFixed(1)}%`);
  check(row[0][1]<row[1][1] && row[1][1]<=row[2][1]+.02 && row[2][1]>.99,`${n} 人認真玩沒有比較划算`); check(tie/all<.03,`${n} 人平手太多`);
}
if(fails.length && !soft) { console.log("未過 "+fails.length+" 項"); process.exit(1); }
console.log(fails.length?"量測完，未過 "+fails.length+" 項":"PASS 端酒不灑");
process.exit(0);
