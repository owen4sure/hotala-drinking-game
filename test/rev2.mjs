// 連線桌以實際訊息和鬧鐘驗證，時間由測試推進。
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { freshState } from "../shared/engine.js";
import { client } from "../js/entry.js";
registerHooks({resolve:(s,c,n)=>s==="cloudflare:workers" ?
  {url:"data:text/javascript,export class DurableObject{constructor(ctx){this.ctx=ctx}}",shortCircuit:true}:n(s,c)});
const {Room}=await import("../worker/index.js");
let now=1e12;
Date.now=()=>now;
let seed=940183;
const rand=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
Math.random=()=>rand()/4294967296;
crypto.getRandomValues=a=>{for(let i=0;i<a.length;i++)a[i]=rand();return a;};
async function room(k,n=3){
  let pending;
  const sockets=Array.from({length:n},(_,i)=>({
    readyState:1, deserializeAttachment:()=>({id:"p"+i,party:true,slideSync:true,talk:true,table6:true,delta:true}),
    send(s){this.msg=JSON.parse(s);}
  }));
  const R=new Room({getWebSockets:()=>sockets,blockConcurrencyWhile:f=>pending=f(),
    storage:{get(){},list:()=>new Map(),put(){},setAlarm(t){this.at=t;}}});
  await pending;
  R.boot(freshState("room"));
  const T=R.T;
  for(let i=0;i<n;i++) T.addPlayer("p"+i,"客"+i,[0,0]);
  assert(T.act("p0","lob",k));
  assert(T.act("p0","start"));
  return {R,T,sockets,send:(i,a,x,r=T.S.g.r)=>R.webSocketMessage(sockets[i],JSON.stringify({t:"a",a,x,r}))};
}
{
  const {T,R,send}=await room("gate");
  const g=T.S.g;
  for(let j=0;j<3;j++){
    for(let i=0;i<3;i++) await send(i,"stand",i?"y":"n");
    now=g.due;
    await R.alarm();
  }
  assert.equal(g.ph,"end");
  const r=g.r;
  now+=350;
  for(let i=0;i<3;i++) await send(i,"next","ready");
  assert.deepEqual(g.rdy,{p0:1,p1:1,p2:1},"射龍門已亮起的再一局不能吞掉");
  assert.equal(R.ctx.storage.at,g.since+2000);
  now=g.since+1999;
  await R.alarm();
  assert.equal(T.S.g.r,r);
  now++;
  await R.alarm();
  assert.equal(T.S.g.ph,"bet");
  await send(1,"next","ready",r);
  assert(!T.S.g.rdy);
}
// 按下準備時斷線，回到同一局補送，不可代送房主先開。
{
  globalThis.location={hostname:"localhost",search:""};
  const {Room:Phone}=client();
  const phone=Object.create(Phone.prototype), sent=[];
  const g={r:12,ph:"end",v:{}};
  Object.assign(phone,{me:"p0",S:{g},send:m=>sent.push(m)});
  phone.act("next","ready");
  sent.length=0;
  now+=400;
  phone.redo(true);
  assert.deepEqual(sent,[{t:"a",a:"next",x:"ready",r:12}]);
  g.rdy={p0:1};
  phone.redo(true);
  assert.equal(sent.length,1);
  phone.act("next","all");
  phone.redo(true);
  assert.equal(sent.length,2);
}
// 場上已經停過，成績頁 900 毫秒後按下的是一般 next。
{
  const {R,T,send,sockets}=await room("sumo",4);
  const L=R.L;
  L.schedule=()=>{};
  let finish=false;
  const cast=R.cast.bind(R);
  R.cast=(m,...args)=>{ if(m.finishR!=null) finish=true; cast(m,...args); };
  R.changed();
  if(T.S.g.ph==="ready") await send(0,"go");
  now=T.S.g.due;
  await R.alarm();
  assert.equal(T.S.g.ph,"play");
  for(let i=0;i<3;i++) L.msg("p"+i,{k:"d",a:1,p:1,r:T.S.g.r,rd:L.w.rd});
  for(let i=0;L.w&&i<9000;i++){now+=34;L.loop();}
  assert(finish,"未收到終場廣播");
  assert.equal(T.S.g.ph,"end");
  now+=950;
  await send(0,"next",null);
  assert.equal(sockets[0].msg.S.g.rdy?.p0,1,"場上已停過，成績頁準備必須入帳");
  now=T.S.g.since+14999;
  await send(0,"next","all");
  assert.equal(T.S.g.ph,"end");
  now++;
  await send(0,"next","all");
  assert.notEqual(T.S.g.ph,"end");
  L.stop();
}
console.log("射龍門、相撲、準備重送與十五秒先開通過");
