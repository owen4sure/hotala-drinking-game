// 水球大戰：放球按下就要看到球。手機還沒收到裁判確認前，不能再送一顆註定被退的球。
import assert from "node:assert/strict";
import * as G from "../shared/splash.js";
import { Live } from "../shared/live.js";
globalThis.document ??= { hidden:true, addEventListener(){} };
globalThis.addEventListener ??= ()=>{}; globalThis.matchMedia ??= ()=>({matches:false});
const { SplashSync } = await import("../js/splashview.js");
const rng=s=>()=>(s=Math.imul(s,1664525)+1013904223>>>0)/4294967296;
const shown=n=>n.balls ? n.balls(n.frame) : n.frame.balls;

// 一支手機連按放球、邊走邊放，往返 rtt。drop 表示放球封包沒送到。
function room(rtt,{seed=1,mash=true,drop=false}={}) {
  const rnd=rng(seed), w=G.newSplash([{id:"a"},{id:"b"}],false,0,rnd); w.grid.fill(0);
  Object.assign(w.b.a,{x:G.X(70),y:G.Y(70)}); Object.assign(w.b.b,{x:G.X(0),y:G.Y(0)});
  const L=new Live({S:{g:{r:1}}}); L.kind="splash"; L.w=w;
  const q=[], late=[], s={sent:0,bad:0,late,gone:0,back:0};
  let now=0, tick=0, up=0, down=0, waits=[];
  const n=new SplashSync("a",0,m=>{ up=Math.max(up,now+rtt/2+rnd()*rtt/20);
    q.push([up,()=>{ if(m.k==="f" && drop) return; const c=w.ev.length; L.msg("a",m); if(m.k==="f"){ s.sent++; if(!w.ev.slice(c).some(e=>e[0]==="put")) s.bad++; } }]); return true; });
  for(let f=0;f<60*20;f++) {
    now=f*1000/60;
    for(;tick*1000/30<=now;tick++) {
      for(let j=0;j<q.length;) if(q[j][0]<=now) q.splice(j,1)[0][1](); else j++;
      G.step(w,1/30); const m=JSON.stringify({r:1,at:now+9e4,...G.snap(w)});
      down=Math.max(down,now+rtt/2+rnd()*rtt/20); q.push([down,()=>n.push(JSON.parse(m),now)]);
    }
    for(let j=0;j<q.length;) if(q[j][0]<=now) q.splice(j,1)[0][1](); else j++;
    if(!n.P) continue;
    if(f>60 && (mash ? f%7===0 : f===90) && n.press()) waits.push([now,n.placed]);
    const x=n.P.x;
    n.step(now,1/60,drop?0:f%180<90?1:-1,0);
    if(Math.abs(n.P.x-x)>12) s.back++;
    for(const v of waits.slice()) if(shown(n).some(b=>b[3]==="a" && b[0]===v[1])) { late.push(now-v[0]); waits.splice(waits.indexOf(v),1); }
    waits=waits.filter(v=>now-v[0]<2000 || !++s.gone);
  }
  return {...s,n};
}
const fails=[], check=(ok,msg)=>{ console.log(ok?"  好":"  壞",msg); if(!ok) fails.push(msg); };
for(const rtt of [0,200,400]) {
  let sent=0,bad=0,back=0; const late=[];
  for(let seed=1;seed<=6;seed++) { const r=room(rtt,{seed}); sent+=r.sent; bad+=r.bad; back+=r.back; late.push(...r.late); }
  console.log("往返",rtt,"ms：送出",sent,"被退",bad,"球最慢",Math.max(...late).toFixed(0),"ms，拉回",back);
  check(sent>=20,"有放到球");
  check(bad<=sent*.05,`往返 ${rtt}：按了卻被退 ${bad}/${sent}`);
  check(Math.max(...late)<=34,`往返 ${rtt}：按下到看見球 ${Math.max(...late).toFixed(0)} ms`);
  check(!back,`往返 ${rtt}：放球後被拉回 ${back}`);
}
{
  // 封包掉了，預先畫的球要收掉，之後還能再放。
  const {n}=room(200,{mash:false,drop:true});
  check(!shown(n).some(b=>b[3]==="a") && n.canPress(),"沒送到的球會收掉，可以重放");
}
{
  // 同一格被對手先放：馬上收掉自己預畫的，按鍵不能卡在倒數。
  const w=G.newSplash([{id:"a"},{id:"b"}],false,0,()=>.5), {a,b}=w.b; w.grid.fill(0);
  for(const p of [a,b]) Object.assign(p,{x:G.X(70),y:G.Y(70)});
  const n=new SplashSync("a",0,()=>true); n.push({at:0,...G.snap(w)},0);
  assert(n.press()); G.input(w,"b",{k:"f"}); G.step(w,1/30); n.push({at:33,...G.snap(w)},33);
  check(!n.pend?.length && n.balls(n.latest).length===1,"被對手搶先就收掉預畫的球");
}
// 位置差了 40 px，同方向直走要在半秒內追回。
for(const rtt of [0,200,400,500]) {
  const w=G.newSplash([{id:"a"},{id:"b"}],false,0,()=>.5), a=w.b.a, q=[]; w.grid.fill(0); Object.assign(a,{x:G.X(65),y:G.Y(65)});
  let now=0, back=Infinity;
  const n=new SplashSync("a",0,m=>{ q.push([now+rtt/2,()=>G.input(w,"a",m)]); return true; });
  for(let f=0;f<230;f++) {
    now=f*1000/60;
    for(let j=0;j<q.length;) if(q[j][0]<=now+1e-6) q.splice(j,1)[0][1](); else j++;
    if(f%2===0) { G.step(w,1/30); const m={at:now+1,...G.snap(w)}; q.push([now+rtt/2,()=>n.push(m,now)]); }
    if(!n.P) continue;
    if(f===60) n.P.b.x+=40;
    n.step(now,1/60,f>30?1:0,0);
    if(f>62 && n.P.b.x<G.X(77) && Math.abs((n.P.b.x-a.x)/G.SPEED*1000-rtt/2)<45) back=Math.min(back,now-1000);
  }
  check(back<=500,`往返 ${rtt}：位置對帳 ${back.toFixed(0)} ms`);
}
assert.deepEqual(fails,[]);
console.log("PASS 放球立即出現");
