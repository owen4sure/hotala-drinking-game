// 搶杯：真的連線、裁判和畫面函式接在一起，量按下回饋、慢網路漏判、各種玩法的勝率。
// 用法：node test/g_react.mjs [局數] [net|win]
import fs from "node:fs";
import vm from "node:vm";
const wall=performance.now.bind(performance);
let clock=1.8e12, seq=0, jobs=[], bad=0;
const later=(f,ms=0)=>{ const j={at:clock+Math.max(0,ms),n:seq++,f}; jobs.push(j); return j; };
const run=until=>{
  for(;;){
    let k=-1;
    for(let i=0;i<jobs.length;i++) if(jobs[i].at<=until && (k<0 || jobs[i].at<jobs[k].at || jobs[i].at===jobs[k].at && jobs[i].n<jobs[k].n)) k=i;
    if(k<0) break;
    const [j]=jobs.splice(k,1); clock=Math.max(clock,j.at); j.f();
  }
  clock=until;
};
const clear=j=>{ const i=jobs.indexOf(j); if(i>=0) jobs.splice(i,1); };
Date.now=()=>clock;
const noop=()=>{};
Object.assign(globalThis,{setTimeout:later,clearTimeout:clear,setInterval:()=>0,clearInterval:noop,addEventListener:noop,removeEventListener:noop,
  window:globalThis,location:{hostname:"x",search:""},document:{hidden:false,addEventListener:noop,removeEventListener:noop,getElementById:()=>null},
  localStorage:{getItem:()=>null,setItem:noop,removeItem:noop},sessionStorage:{getItem:()=>null,setItem:noop}});
let line; // 正在接線的那一條
globalThis.WebSocket=class { constructor(){ this.readyState=1; line=this; } send(raw){ this.up(raw); } close(){} };
const {client}=await import("../js/entry.js");
const {Table,freshState}=await import("../shared/engine.js");
const {GAMES}=await import("../shared/games.js");
const RX=await import("../shared/react.js");
const ok=(v,m)=>{ if(!v){ bad++; console.log("✗",m); } };
const src=fs.readFileSync(new URL("../js/reactview.js",import.meta.url),"utf8");
const body="("+src.slice(src.indexOf("function react(c)"))+")";

// 一支手機：真的 Room 收送，真的 react 畫面，掛勾照 Preact 的順序保存
function phone(T,id,oneWay,changed){
  const net=client(); net.me.id=id;
  const room=new net.Room("1234"), w=line, ph={id,room,marks:[],acts:[]};
  let up=0, back=0; // 線路保持先後順序
  w.up=raw=>{
    const m=JSON.parse(raw); up=Math.max(up,clock+oneWay());
    later(()=>{
      if(m.t==="ping") return ph.down({t:"pong",c:m.c,now:clock});
      if(m.t==="a" && T.act(id,m.a,m.x,m.r)) changed();
    },up-clock);
  };
  ph.down=m=>{ const data=JSON.stringify(m); back=Math.max(back,clock+oneWay()); later(()=>w.onmessage({data}),back-clock); };
  const slot=[]; let at=0, tap=null, busy=false, key="";
  const same=(a,b)=>a && b && a.length===b.length && a.every((x,i)=>x===b[i]);
  const effect=(f,d)=>{ const i=at++, s=slot[i]; if(s && same(s.d,d)) return; s?.off?.(); slot[i]={d,off:f()}; };
  const view=vm.runInNewContext(body,{performance:{now:()=>clock},Date,Math,Object,setTimeout:later,clearTimeout:clear,
    useRef:v=>slot[at++] ||= {current:v}, useEffect:effect, useLayoutEffect:effect,
    useState:v=>{ const s=slot[at++] ||= {v}; return [s.v,x=>{ s.v=typeof x==="function"?x(s.v):x; paint(); }]; },
    HITW:RX.HITW,ROUNDS:RX.ROUNDS,OOPS:RX.OOPS,LOCK:RX.LOCK,html:(s,...a)=>({s,a}),
    Snatch:"Snatch",Head:0,Card:0,Risk:0,Tot:0,Finish:0,Gap:0,Pan:0,Res:0,Awards:0,Next:0,sfx:noop,buzz:noop});
  const c={me:id,sess:room,act:(a,x)=>{ ph.acts.push([room.S.g.i,x]); room.act(a,x); },nm:i=>i,raw:i=>i,names:l=>l.join()};
  function paint(){
    if(busy || !room.S?.g) return;
    busy=true; at=0; c.S=room.S; c.g=room.S.g;
    const v=view(c); busy=false;
    tap=typeof v.a[0]==="function"?v.a[0]:null;
    const board=tap && v.a.find(q=>q?.a?.[0]==="Snatch");
    const now=(board?JSON.stringify(board.a[1]):"")+"/"+(tap?v.a[v.a.length-1]:"");
    if(now!==key){ key=now; ph.marks.push(clock); }
  }
  room.on("s",paint);
  ph.tap=()=>{
    const n=ph.acts.length, m=ph.marks.length, t=clock;
    tap?.({preventDefault:noop});
    return ph.acts.length===n?null:{i:ph.acts[n][0],ms:ph.acts[n][1],t,m,p:ph};
  };
  ph.g=()=>room.S?.g;
  return ph;
}
const rng=s=>()=>{ s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };

// rtt 是來回延遲，jit 是單程抖動上限
function online(n,rtt,jit,games,seed){
  const R=rng(seed), o={真牌有拍:0,拍對沒判:0,拍錯:0,拍錯沒罰:0,沒拍卻算:0}, wait=[];
  for(let z=0;z<games;z++){
    jobs=[]; clock+=1e6;
    const T=new Table(freshState("room")), ps=[]; T.rnd=m=>Math.floor(R()*m);
    let tm=null;
    const send=p=>p.down({t:"s",wire:99,now:clock,S:T.viewFor(p.id)});
    const plan=()=>{ clear(tm); const d=T.dueAt(); if(d<Infinity) tm=later(()=>T.pump()?changed():plan(),d-clock); };
    const changed=()=>{ ps.forEach(send); plan(); };
    for(let i=0;i<n;i++) T.addPlayer("p"+i,"客"+i,[0,0]);
    T.S.host="p0";
    for(let i=0;i<n;i++) ps.push(phone(T,"p"+i,()=>rtt/2+R()*jit,changed));
    ps.forEach(send); run(clock+2000);
    const judged={}, open=GAMES.react.open, taps=[], seen={};
    GAMES.react.open=function(T2,g){ judged[g.i]={...g.v}; return open.call(this,T2,g); };
    T.act("p0","lob","react"); T.act("p0","start"); changed();
    const end=clock+90000;
    while(clock<end && T.S.g.ph!=="end"){
      for(const p of ps){
        const g=p.g();
        if(!g?.card || g.ph!=="wait" && g.ph!=="hit") continue;
        const real=g.ph==="hit", key=g.i+"/"+(real?"y":g.step);
        if(seen[p.id]===key) continue;
        seen[p.id]=key;
        if(!real && R()>.2 || real && R()>.95) continue;
        later(()=>{ const r=p.tap(); if(r) taps.push(r); },250+R()*780);
      }
      run(clock+4);
    }
    GAMES.react.open=open;
    ok(T.S.g.ph==="end","連線打不完 "+n+" "+rtt);
    const faults=T.S.g.bad;
    run(clock+3000);
    for(const q of taps) wait.push((q.p.marks[q.m] ?? q.t+3000)-q.t);
    for(const p of ps){
      const wrong=taps.filter(q=>q.p===p && q.ms<0).length, got=faults[p.id]||0;
      o.拍錯+=wrong; o.拍錯沒罰+=Math.max(0,wrong-got); o.沒拍卻算+=Math.max(0,got-wrong);
      for(let i=0;i<RX.ROUNDS;i++){
        const hit=taps.some(q=>q.p===p && q.i===i && q.ms>0 && q.ms<RX.HITW), v=judged[i]?.[p.id], counted=v>0 && v<RX.HITW;
        if(hit) o.真牌有拍++;
        if(hit && !counted) o.拍對沒判++;
        if(!hit && counted) o.沒拍卻算++;
      }
    }
  }
  wait.sort((a,b)=>a-b);
  return {...o,按下到畫面中位:Math.round(wait[wait.length>>1]),最大:Math.round(wait.at(-1))};
}
{ // 重連會補送同一下，只能罰一次；真的又拍錯要再罰；舊版手機只送 -1 也照罰
  const T=new Table(freshState("room")); for(let i=0;i<3;i++) T.addPlayer("p"+i,"客"+i,[0,0]);
  T.S.host="p0"; T.act("p0","lob","react"); T.act("p0","start");
  const g=T.S.g, step=()=>{ clock=T.dueAt(); T.pump(); }; T.rnd=()=>4;
  step(); step(); const r=g.r;
  ok(g.ph==="wait" && g.card,"第一張要是假牌");
  clock+=300; T.act("p1","slap",-100302,r); T.act("p2","slap",-1,r);
  clock=g.due; T.pump(); ok(g.r===r,"翻牌換了回合編號");
  clock+=600; T.act("p1","slap",-100302,r); ok(g.fault.p1===1,"補送重複扣分 "+g.fault.p1);
  T.act("p1","slap",-200602,r); T.act("p2","slap",-1,r); ok(g.fault.p1===2 && g.fault.p2===2,"真的再拍錯要算");
  ok(!T.viewFor("p0").g.wrong,"內部紀錄不送到手機");
  const art=fs.readFileSync(new URL("../js/art.js",import.meta.url),"utf8"), hand=art.slice(art.indexOf("export function Snatch"),art.indexOf("// 憋氣"));
  ok(!hand.includes("<rect"),"名字又墊了底牌");
}
const N=+process.argv[2]||600, only=process.argv[3];
if(only!=="win") for(const n of [2,4,10]) for(const rtt of [0,200,400]){
  const r=online(n,rtt,rtt?40:0,n===10?12:30,n*1000+rtt);
  console.log(n+" 人 來回 "+rtt+" 毫秒",JSON.stringify(r));
  ok(!r.拍對沒判,"畫面算拍到，裁判沒收 "+r.拍對沒判+"/"+r.真牌有拍);
  ok(!r.拍錯沒罰,"畫面說拍錯，裁判沒罰 "+r.拍錯沒罰+"/"+r.拍錯);
  ok(!r.沒拍卻算,"沒拍卻算 "+r.沒拍卻算);
  ok(r.最大<=17,"按下後畫面慢 "+r.最大+" 毫秒");
}

// 玩法勝率。對手是內建的電腦，自己照各種玩法出手
const gauss=R=>Math.sqrt(-2*Math.log(1-R()))*Math.cos(6.283185*R());
function styles(n,style,seed,speed=450){
  const R=rng(seed); let lose=0, first=0, tie=0, wasted=0;
  for(let z=0;z<N;z++){
    const T=new Table(freshState("room")); T.rnd=m=>Math.floor(R()*m); clock+=1e6;
    for(let i=0;i<n;i++){ T.addPlayer("p"+i,"客"+i,[0,0]); if(i>1 || i && style!=="不動") T.P("p"+i).bot=1; }
    T.S.host="p0"; T.act("p0","lob","react"); T.act("p0","start");
    const g=T.S.g; let key="", at=Infinity, card=0, mate=null, mateAt=Infinity; // 不動時旁邊坐一位真人，不然整桌作廢
    for(let k=0;k<5000 && g.ph!=="end";k++){
      const now=g.i+g.ph+(g.step||0), live=g.card && (g.ph==="wait" || g.ph==="hit") && !("p0" in g.v);
      if(now!==key){
        key=now; card=clock; at=Infinity;
        mate=style==="不動" ? GAMES.react.bot(T,g,"p1") : null; mateAt=mate?clock+mate[2]:Infinity;
        if(live && style==="認真" && (g.ph==="hit" || R()<.04)) at=card+Math.max(230,speed+gauss(R)*70);
        if(live && style==="亂按") at=card+R()*150;
        if(live && style==="見牌就拍") at=card+300+R()*100;
      }
      if(!live) at=Infinity;
      const lock=g.lock?.p0||0;
      if(at<lock) at=lock+(style==="認真"?60:R()*150);
      clock=Math.max(clock,Math.min(at,mateAt,T.dueAt()));
      if(at<=clock){ T.act("p0","slap",g.ph==="hit"?Math.round(clock-card):-1,g.r); at=style==="亂按"?clock+150:Infinity; }
      else if(mateAt<=clock){ T.act("p1",mate[0],mate[1],g.r); mateAt=Infinity; }
      else T.pump();
    }
    if(g.void) wasted++;
    if(!g.bottom?.length) tie++;
    if(g.bottom?.includes("p0")) lose++;
    if(!g.void && g.top?.[0]?.[0]==="p0") first++;
  }
  return {墊底:lose/N,第一:first/N,平手:tie/N,作廢:wasted/N};
}
const pct=x=>(100*x).toFixed(1)+"%";
if(only!=="net") for(const n of [2,4,10]){
  const r={};
  for(const s of ["認真","亂按","見牌就拍","不動"]){
    r[s]=styles(n,s,77+n);
    console.log(n+" 人",s,Object.entries(r[s]).map(([k,v])=>k+" "+pct(v)).join("，"));
  }
  for(const ms of [400,500]) console.log(n+" 人 認真，反應 "+ms+" 毫秒：墊底 "+pct(styles(n,"認真",99+n,ms).墊底));
  ok(r.認真.墊底<1/n+.12,n+" 人認真玩太常墊底 "+pct(r.認真.墊底));
  ok(["亂按","見牌就拍","不動"].every(s=>r.認真.墊底<r[s].墊底),n+" 人認真玩反而容易喝");
  ok(r.認真.平手<.05,n+" 人平手太多");
}
console.log((bad?"搶杯實測 "+bad+" 個問題":"搶杯實測 ok")+"，"+Math.round(wall()/1000)+" 秒");
process.exit(bad?1:0);
