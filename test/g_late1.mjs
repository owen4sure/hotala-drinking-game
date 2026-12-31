// 最後一秒才交：真的伺服器房間接真的手機連線，中間放慢線路和不準的時鐘。
// 用法：node test/g_late1.mjs [每格局數] [款式,款式] [舊]
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
registerHooks({resolve:(s,c,n)=>s==="cloudflare:workers"?{url:"data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}",shortCircuit:true}:n(s,c)});
const N=+process.argv[2]||12, LIST=(process.argv[3]||"order,sneak,haunt,raid,far,fib,bottle,mine,gate,nine,bowl,liar,shrimp,bomb").split(",");
const wall=performance.now.bind(performance), real=globalThis.setTimeout, rest=()=>new Promise(r=>real(r,0));
const rng=s=>()=>{ s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
// 計時工作記住是誰排的：手機的工作用手機的時鐘跑
let clock=1.8e12, skew=0, seq=0, jobs=[], bad=0;
Date.now=()=>Math.round(clock+skew);
const later=(f,ms=0)=>{ const j={at:clock+Math.max(0,ms||0),n:seq++,f,skew}; jobs.push(j); return j; };
const clear=j=>{ const i=jobs.indexOf(j); if(i>=0) jobs.splice(i,1); };
const by=(s,f)=>{ const old=skew; skew=s; try { return f(); } finally { skew=old; } };
function run(until,stop){
  while(!stop?.()){
    let k=-1;
    for(let i=0;i<jobs.length;i++) if(jobs[i].at<=until && (k<0 || jobs[i].at<jobs[k].at || jobs[i].at===jobs[k].at && jobs[i].n<jobs[k].n)) k=i;
    if(k<0) { clock=until; return; }
    const [j]=jobs.splice(k,1); clock=Math.max(clock,j.at); by(j.skew,j.f);
  }
}
const noop=()=>{};
const every=(f,ms)=>{ const o={}, go=()=>{ if(o.off) return; o.j=later(()=>{ f(); go(); },ms); }; go(); return o; };
Object.assign(globalThis,{setTimeout:later,clearTimeout:clear,setInterval:every,clearInterval:o=>{ if(o){ o.off=1; clear(o.j); } },
  addEventListener:noop,removeEventListener:noop,window:globalThis,location:{hostname:"x",search:""},
  document:{hidden:false,addEventListener:noop,removeEventListener:noop,getElementById:()=>null},
  localStorage:{getItem:()=>null,setItem:noop,removeItem:noop},sessionStorage:{getItem:()=>null,setItem:noop}});
let line;
globalThis.WebSocket=class { constructor(){ this.readyState=0; line=this; } send(raw){ this.up(raw); } close(){ this.readyState=3; } };
class WS { constructor(){ this.readyState=1; } send(m){ this.down?.(m); } close(){ this.readyState=3; } serializeAttachment(a){ this.at=structuredClone(a); } deserializeAttachment(){ return this.at; } }
globalThis.WebSocketPair=function(){ return {0:new WS,1:new WS}; };
globalThis.Response=class { constructor(b,o){ Object.assign(this,o); } };
const sql=new DatabaseSync(":memory:"); sql.exec(fs.readFileSync(new URL("../worker/schema.sql",import.meta.url),"utf8"));
const D={prepare(q){ const st=sql.prepare(q), mk=a=>({bind:(...b)=>mk(b),run:()=>({meta:{changes:st.run(...a).changes}}),all:()=>({results:st.all(...a)}),first:async()=>st.get(...a)??null}); return mk([]); },async batch(){ return []; }};
const {Room:Server}=await import("../worker/index.js"), {client}=await import("../js/entry.js");
const {GAMES,minBid}=await import("../shared/games.js"), {newOrder,pickDish,orderStep}=await import("../shared/mini.js");
const ok=(v,m)=>{ if(!v){ bad++; console.log("✗",m); } };

// 規則真的收下這一手才算收到
let now=null, old93=false;
for(const k of LIST){
  const act=GAMES[k].act;
  GAMES[k].act=function(T,g,...a){ const was=JSON.stringify(g), out=act.call(this,T,g,...a); if(now && JSON.stringify(g)!==was) now.got=1; return out; };
}

async function table(n,rtt,off,R){
  const ctx={W:[],storage:{get:async()=>undefined,put:async()=>{},delete:async()=>{},deleteAll:async()=>{},list:async()=>new Map(),
    setAlarm(t){ clear(ctx.al); ctx.al=by(0,()=>later(()=>S.alarm(),t-clock)); }},
    blockConcurrencyWhile(f){ f(); },waitUntil:noop,acceptWebSocket(w){ this.W.push(w); },getWebSockets(){ return this.W.filter(w=>w.readyState===1); }};
  const S=new Server(ctx,{DB:D}); await rest(); await S.open("LATE");
  if(process.argv[4]==="舊") S.T.slack=0; // 關掉等待，就是修正前的判法
  const way=()=>rtt/2+R()*rtt*.15, ps=[];
  for(let i=0;i<n;i++){
    const mine=off*[1,-1,0,.5][i%4], id="0a"+i+"f".repeat(9);
    const p=by(mine,()=>{ const net=client(); Object.assign(net.me,{id,secret:"0b"+i+"e".repeat(29),name:"客"+i}); return {id,room:new net.Room("LATE"),skew:mine,sent:[]}; });
    const w=line; await S.fetch(); const s=ctx.W.at(-1); let up=0,back=0;
    w.up=raw=>{
      const m=JSON.parse(raw); let rec=null;
      // 第 93 版的手機不會報這些能力，伺服器照舊版對待
      if(old93 && ["hi","ping"].includes(m.t)){ for(const f of ["wire","party","talk","table6","slideSync","circuit","bends"]) delete m[f]; raw=JSON.stringify(m); }
      if(m.t==="a" && p.mark){ rec=p.mark; p.sent.push(rec); }
      up=Math.max(up,clock+way());
      by(0,()=>later(()=>{ now=rec; S.webSocketMessage(s,raw); now=null; },up-clock));
    };
    s.down=raw=>{ back=Math.max(back,clock+way()); by(p.skew,()=>later(()=>w.onmessage({data:raw}),back-clock)); };
    w.readyState=1; by(mine,()=>w.onopen());
    for(let j=0;j<40 && !S.T.P(id);j++){ run(clock+rtt+50); await rest(); await rest(); }
    ok(S.T.P(id),"坐不進來"); ps.push(p);
  }
  run(clock+12000); // 對時
  return {S,ps,close(){ ps.forEach(p=>p.room.close()); S.L.stop(); jobs=[]; }};
}

// 照手機畫面上的倒數，剩不到一秒才按。mark 是要驗收的那一手
function player(p,k,R,quiet){
  const room=p.room; let key="", plan=[];
  const press=(a,x,count=true)=>{ p.mark=count?{r:room.S.g.r,a}:null; room.act(a,x); p.mark=null; };
  const at=(t,f)=>plan.push(later(f,t-room.now()));
  const last=f=>at(room.S.g.endAt-20-R()*980,()=>{ if(room.now()<room.S.g.endAt) f(room.S.g); });
  p.off=room.on("s",()=>{
    const g=room.S?.g, me=p.id; if(!g || quiet) return;
    const k2=[g.r,g.ph,g.peek,k==="bowl"&&g.tries?.[me]].join(); if(k2===key) return;
    key=k2; plan.forEach(clear); plan=[];
    if(me in (g.v||{})) return;
    if(k==="far" && g.ph==="guess") last(()=>press("num",Math.floor(R()*900)+1));
    if(k==="fib" && g.ph==="write") last(()=>press("text",String(Math.floor(R()*90000)+7)));
    if(k==="fib" && g.ph==="vote" && !g.hit && !g.missed) last(g=>press("vote",(g.mine+1+Math.floor(R()*(g.box.length-1)))%g.box.length));
    if(k==="haunt" && g.ph==="ask") last(()=>press("ans",Math.floor(R()*4)));
    if(k==="raid" && g.ph==="ask") last(()=>press("do",R()<.5?"hit":"guard"));
    if(k==="shrimp" && g.ph==="bet") last(()=>press("bet",Math.floor(R()*3)));
    // 頭一輪沒選的人，之後別人都選完會縮短他的時間，手機要慢一步才知道
    if(k==="gate" && g.ph==="bet" && p.skip!=null){
      if(p.skip && g.rd===1) return;
      return at(g.since+(p.skip?3700+R()*900:3500+R()*200),()=>{ if(room.now()<room.S.g.endAt) press("stand","y"); });
    }
    if(k==="gate" && g.ph==="bet") last(()=>press("stand",R()<.5?"y":"n"));
    if(k==="nine" && g.ph==="pick" && g.t===me) last(g=>press("flip",g.piles.map((z,i)=>[i,R()<.5?"up":"down"]).filter(([i])=>!g.piles[i].out)));
    if(k==="mine" && g.ph==="play" && g.need.includes(me)) last(g=>{ const free=[...Array(g.size).keys()].filter(i=>!g.op.includes(i)); press("cap",free[Math.floor(R()*free.length)]); });
    if(k==="bowl" && g.ph==="roll") last(g=>{ const c=g.tries?.[me]||0; press(!c&&R()<.5?"again":"keep",c); });
    if(k==="liar" && g.ph==="bid" && g.t===me) last(g=>{ const n=minBid(g,6); g.bid && (g.log.length>4 || n>g.ids.length*5)?press("catch"):press("bid",[n,6]); });
    if(k==="bottle" && g.t===me && g.ph==="choose") last(()=>press("kind",R()<.5?"ask":"dare"));
    if(k==="bottle" && g.t===me && g.ph==="card") last(()=>press("done"));
    if(k==="bomb" && g.ph==="run" && g.t===me) at(room.now()+700+R()*1500,()=>press("pass"));
    if(k==="sneak" && g.ph==="night" && g.peek){ p.thief=g.me==="thief"; at(room.now()+500,()=>press("hold",undefined,false)); }
    if(k==="sneak" && g.ph==="night" && !g.peek && p.thief){
      const end=g.endAt-20-R()*980;
      for(let i=0;i<5;i++){ at(end-(4-i)*2900-150,()=>press("lift",undefined,false)); at(end-(4-i)*2900,()=>press("hold")); }
    }
    if(k==="sneak" && g.ph==="vote") last(g=>press("vote",R.pick(g.ids.filter(i=>i!==me))));
    if(k==="order" && g.ph==="play"){
      // 真的菜單進程，每畫格推進一次，點對每一道
      const w=newOrder(g.seed,g.menu); let next=0;
      const frame=()=>{
        const G=room.S.g; if(G.ph!=="play" || G.r!==g.r) return;
        const t=Math.max(0,Math.min((G.stop-G.since)/1000,(room.now()-G.since)/1000));
        orderStep(w,t-w.time);
        if(w.ph==="answer" && t>next){ pickDish(w,w.list[w.at]); next=t+.35; }
        if(w.ph==="end") return press("score",[w.score,G.seed,"played",0]);
        plan.push(later(frame,16));
      };
      frame();
    }
  });
}
const PEOPLE={sneak:4,fib:4,mine:4,bottle:4,liar:3,bomb:4};
async function play(k,rtt,off,games,quiet){
  const R=rng(rtt*7+off+k.length*131+k.charCodeAt(0)), o={交:0,沒收:0,誤罰:0,卡住:0};
  R.pick=l=>l[Math.floor(R()*l.length)];
  const {S,ps,close}=await table(PEOPLE[k]||3,rtt,off,R), T=S.T, host=ps[0];
  for(let z=0;z<games;z++){
    ps.forEach((p,i)=>{ p.sent=[]; p.off?.(); p.skip=quiet==="縮時"?i===1:null; player(p,k,R,quiet===true && i===1); });
    const sips=Object.fromEntries(ps.map(p=>[p.id,T.P(p.id).sips]));
    by(0,()=>{ T.act(host.id,"menu"); T.act(host.id,"lob",k); T.act(host.id,"start"); S.changed(); });
    const g=T.S.g; run(clock+240000,()=>T.S.g?.ph==="end");
    // 故意不動的那場，輪到他又沒人出過手時本來就作廢，只看會不會結束
    if(T.S.g?.ph!=="end" || !quiet && T.S.g.void==="idle") o.卡住++;
    run(clock+3000);
    for(const p of ps){
      const lost=p.sent.filter(q=>!q.got).length;
      o.交+=p.sent.length; o.沒收+=lost;
      if(lost && T.P(p.id).sips>sips[p.id]) o.誤罰++;
    }
  }
  close(); return o;
}
const total={};
for(const k of LIST){
  for(const rtt of [0,400,800]) for(const off of [0,2000,-2000]){
    const r=await play(k,rtt,off,N), t=total[k] ||= {};
    const c=t[rtt] ||= {交:0,沒收:0,誤罰:0,卡住:0}; for(const q in r) c[q]+=r[q];
    // 炸彈的引信本來就看不到，只列數字
    if(k!=="bomb") ok(!r.沒收,`${k} 來回 ${rtt} 時鐘 ${off}：倒數內交的 ${r.交} 手，沒收 ${r.沒收}，沒收又喝 ${r.誤罰}`);
    ok(!r.卡住,`${k} 來回 ${rtt} 時鐘 ${off}：卡住或整局作廢 ${r.卡住}`);
  }
  const quiet=await play(k,400,0,3,true);
  ok(!quiet.卡住,k+" 有人不動就卡住");
  if(k==="gate") for(const rtt of [400,800]){
    const r=await play(k,rtt,0,N*2,"縮時");
    ok(!r.沒收,`gate 縮時 來回 ${rtt}：交 ${r.交} 手，沒收 ${r.沒收}，沒收又喝 ${r.誤罰}`);
  }
  old93=true;
  if(k!=="bomb"){
    const r=await play(k,800,2000,3,"舊機");
    ok(!r.沒收,`${k} 舊版手機：交 ${r.交} 手，沒收 ${r.沒收}`);
    total[k].舊版手機=r.交?"交 "+r.交+" 沒收 "+r.沒收:"伺服器請他重新整理";
  }
  old93=false;
  console.log(k,JSON.stringify(total[k]));
}
console.log((bad?"最後一秒 "+bad+" 個問題":"最後一秒 ok")+"，"+Math.round(wall()/1000)+" 秒");
process.exit(bad?1:0);
