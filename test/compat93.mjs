// nice node test/compat93.mjs，加 ui 需先取得瀏覽器鎖。
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { resolve, extname } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer } from "node:http";
import { firstPlay, move } from "./lib/play.mjs";
import { talkStep } from "./endings.mjs";

const repo = process.env.XUTAN93 || resolve(process.env.HOME,"Downloads/xutan");
const tmp = "/tmp/s165";
if(process.env.TRACE93)assert.match(process.env.TRACE93,/^[a-z0-9]+$/i);
mkdirSync(tmp,{recursive:true});
const old = mkdtempSync(tmp+"/src-");
process.on("exit",()=>rmSync(old,{recursive:true,force:true}));
const archive = execFileSync("git",["-C",repo,"archive","92ef83a6cb731169e5a16cf8f3b230047ad922ba","js","shared","worker","index.html","css","vendor","sw.js","package.json"],{maxBuffer:16000000});
execFileSync("tar",["-xf","-","-C",old],{input:archive});
registerHooks({resolve:(s,c,n)=>s==="cloudflare:workers" ? {url:"data:text/javascript,export class DurableObject{constructor(ctx,env){this.ctx=ctx;this.env=env}}",shortCircuit:true}:n(s,c)});
async function version(root) {
  const load=f=>import(pathToFileURL(resolve(root,f)));
  const {Room}=await load("worker/index.js"), {freshState}=await load("shared/engine.js");
  const {GAMES}=await load("shared/games.js"), {Live,expandFrame}=await load("shared/live.js");
  Live.prototype.schedule=()=>{};
  return {Room,freshState,GAMES,expandFrame,root};
}
const before=await version(old), after=await version(".");
const keys=Object.keys(after.GAMES), removed=Object.keys(before.GAMES).filter(k=>!keys.includes(k));
assert.equal(keys.length,53);
assert.deepEqual(removed.sort(),["cipher","shout","wave"]);
assert.equal(readFileSync(old+"/worker/schema.sql","utf8"),readFileSync("worker/schema.sql","utf8"));
let now=1e12,seed=930165;
const real=Date.now,random=Math.random,values=crypto.getRandomValues;
Date.now=()=>now;
const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed>>>0;};
Math.random=()=>rand()/4294967296;
crypto.getRandomValues=a=>{for(let i=0;i<a.length;i++)a[i]=rand();return a;};
const probes=new Map(), rows=[], saved=[], failures=[], stats={}, ends=new Map();
const cap={slideSync:true,party:true,talk:true,table6:true,circuit:true,fast:true};
async function room(mod,state,n=6,K) {
  let pending,persisted;
  const upgrade=state&&mod===after&&!state.protocol;
  const sockets=Array.from({length:state?.players.length||n},(_,i)=>({
    readyState:1,at:{id:"p"+i,delta:true,...(i===0?{}:cap)},
    deserializeAttachment(){return this.at;},
    serializeAttachment(a){this.at=a;},
    send(raw){
      if(i>1)return;
      if(raw.startsWith('{"t":"w"')){
        const m=JSON.parse(raw);
        const client=i===0?before:after;
        this.frame=client.expandFrame(m,this.frame);
        if(!this.frame)this.miss=true;
        if(this.frames.length<5)this.frames.push(m);
      } else {
        const m=JSON.parse(raw);
        if(m.t==="s")this.state=m;
        if(m.t==="say")this.notice=m.m;
      }
    },frames:[]
  }));
  const R=new mod.Room({getWebSockets:()=>sockets,blockConcurrencyWhile:f=>pending=f(),
    storage:{get:k=>k==="S"?state:null,list:()=>new Map(),put(k,s){if(k==="S")persisted=s.protocol;},setAlarm(){}}});
  await pending;
  if(upgrade)assert(persisted&&persisted===state.protocol,K+" 轉檔沒寫回");
  if(!state){
    R.boot(mod.freshState("room"));
    for(let i=0;i<n;i++)R.T.addPlayer("p"+i,"客人"+i,[0,i%3,0,0,0,0,0,0],mod===before || !!mod.GAMES[K]?.live && i>1);
    Object.assign(R.T.S,{host:"p0",code:"TEST"});
  }
  const cast=R.cast.bind(R);
  R.cast=(m,except,views)=>{
    cast(m,except,views);
    if(m.t!=="w"||state)return;
    for(const w of sockets.slice(0,2)){
      const expected=views?views(w.at.id):m;
      if(w.miss || JSON.stringify(w.frame?.b)!==JSON.stringify(expected.b)) throw Error(m.k+" 座位或快照欄位錯位");
    }
  };
  const msg=(i,m)=>R.webSocketMessage(sockets[i],JSON.stringify(m));
  // 已提示更新的座位由新版送出模擬動作，舊按鍵另走 msg 實驗。
  const act=(a,x,i=0)=>{
    const w=sockets[i],r=R.T.S.g?.r;
    if(r!=null&&w.state?.S.game==="talk92"){
      if(R.T.act(w.at.id,a,x,r))R.changed();
      return;
    }
    return msg(i,{t:"a",a,x,r});
  };
  return {R,sockets,msg,act};
}
function stop(R){R.L.stop();clearTimeout(R.arcTimer);}
async function play(mod,k,state,opt=0) {
  const d=mod.GAMES[k], {R,act,sockets}=await room(mod,state,Math.min(6,d?.max||6),k);
  const {T,L}=R,S=T.S,legacy=mod===before, info=stats[k];
  try {
    if(!state){
      await act("lob",k);if(opt)await act("opt",opt);await act("start");
    }
    if(!d||d.retired){
      assert(!S.game&&!S.g);
      await act("lob",k);
      assert.equal(sockets[0].state.S.game,"talk92");
      assert(!S.lob);
      return "menu";
    }
    assert.equal(S.game,k);
    if(state){
      assert.equal(S.players.length,sockets.length);
      const m=sockets[1].state;
      assert(m?.S?.g,k+" 還原後未收到桌況");
      rows.push({k,ph:S.g.ph,loaded:true,legacy:true,m});
      rows.push({k,ph:S.g.ph,loaded:true,legacy:false,m:sockets[0].state});
    }
    const seen=legacy?info.old:info.current;
    let frameRow;
    for(let j=0;j<12000;j++){
      const g=S.g,ph=g.ph;
      if(!state&&!seen.includes(ph)){
        seen.push(ph);
        if(legacy){
          const copy=structuredClone(S);
          for(const p of copy.players)delete p.bot;
          saved.push([k,copy,now]);
        }
        R.pushState();
        const socket=sockets[legacy?1:0],m=structuredClone(socket.state);
        assert(m&&m.S.v===S.v,k+" "+ph+" 缺少桌況");
        m.S.players.forEach(p=>delete p.bot);
        if(!legacy&&m.S.game==="talk92")assert(!m.S.g && !m.S.pack && !m.S.tabs);
        else assert.equal(m.S.g.ph,ph);
        const row={k,ph,legacy,m};
        rows.push(row);
        if(!legacy&&({brawl:"ready",gun:"ready",bomb:"set",spy:"word",far:"guess",haunt:"ask"})[k]===ph)
          probes.set(k,{S:structuredClone(S),now});
        if(ph==="play"&&d.live){frameRow=row;socket.frames=[];}
        if(ph==="end"&&!legacy)ends.set(k,structuredClone(S));
      }
      for(const p of S.players)T.viewFor(p.id);
      T.viewFor("tv");
      if(ph==="end")return g.early?"early":"end";
      if(d.free){await act("closeTalk");continue;}
      if(L.kind&&!L.pre){
        if(!legacy)for(const id of T.ids.slice(0,2))move(T,id,L);
        for(let i=0;i<15000&&L.w;i++){now+=34;L.loop();}
        assert(!L.w,k+" live");
        const socket=sockets[legacy?1:0];
        if(frameRow)frameRow.frames=socket.frames;
        assert(!socket.miss,k+" 解壓");
        continue;
      }
      if(legacy&&k==="soup"&&ph==="ask"&&!seen.includes("guess")){
        await act("know",null,g.t==="p0"?1:0);continue;
      }
      if(legacy&&k==="stroke"&&ph==="vote"){
        for(const id of T.ids)await act("vote",id===g.fake?T.next(id):g.fake,+id.slice(1));
        continue;
      }
      if(!legacy){
        if(d.live&&ph==="ready"){await act("go");continue;}
        if(k==="bottle"&&ph==="choose"){await act("kind","ask",+g.t.slice(1));continue;}
        if(k==="bottle"&&ph==="card"){await act("done",null,+g.t.slice(1));continue;}
        if(k==="king"&&ph==="king"){
          const i=+g.t.slice(1);
          if(!g.q)await act("task",0,i);
          else for(const x of T.viewFor(g.t).g.nums.slice(0,2))await act("give",x,i);
          continue;
        }
        if(k==="bomb"&&ph==="set"){await act("light");continue;}
        if(k==="spy"&&ph==="word"){for(const id of T.ids)await act("seen",null,+id.slice(1));continue;}
        firstPlay(T,ms=>now+=ms);
        if(ph!==g.ph){R.changed();continue;}
        if(d.tableTalk&&talkStep(T)){R.changed();continue;}
      }
      const at=T.dueAt();
      if(!legacy&&!d.live){
        const turn=T.ids.map(id=>[id,T.botAt(id)]).filter(([,t])=>t&&t<at).sort((a,b)=>a[1]-b[1])[0];
        if(turn){
          const [id,t]=turn,[a,x]=T.bw[id].a;
          now=Math.max(t,now);delete T.bw[id];
          await act(a,x,+id.slice(1));continue;
        }
      }
      if(Number.isFinite(at)){now=Math.max(now,at);if(T.pump())R.changed();}
      else {
        now+=2200;
        const a={recap:"more",read:"serve",ask:"give",ready:"go",set:"light",talk:"tovote",out:"more",show:"more"}[ph];
        assert(a,k+" "+ph);await act(a);
      }
    }
    throw Error(k+" 卡在 "+S.g?.ph);
  }finally{stop(R);}
}
function fail(k,e){failures.push(k);console.log("FAIL",k,e.stack.split("\n").slice(0,4).join(" ").slice(0,320));}
const extra={gate:["flip"],likely:["pal","plea","jury"],raid:["pick"],king:["mate","king","give","do","rule","lose","slap"],spy:["out","guess"],shrimp:["race","hand","call"],stroke:["guess"],soup:["guess"],bowl:["boot","boom"],bottle:["judge"],sheep:["cup","safe"]};
for(const k of Object.keys(before.GAMES)){
  stats[k]={old:[],current:[],loaded:{}};
  for(const mod of [before,after])if(mod.GAMES[k]&&!mod.GAMES[k].retired){
    seed=930165+Object.keys(stats).length;
    now=1e12;
    try{
      for(let i=0;i<(mod.GAMES[k].o?.length||1);i++)await play(mod,k,null,i);
      if(mod===before&&extra[k]){
        const missing=()=>extra[k].filter(p=>!stats[k].old.includes(p));
        for(let i=0;i<40&&missing().length;i++)await play(mod,k,null,k==="spy"?1:0);
        assert.deepEqual(missing(),[],k);
      }
    }
    catch(e){fail((mod===before?"93 ":"新 ")+k,e);}
  }
}
for(const [k,S,t] of saved){
  now=t;const label=S.g.ph;
  const score=after.GAMES[k]?.score && label==="play" && S.g.links;
  try{
    stats[k].loaded[label]=await play(after,k,S);
    if(score)assert.equal(rows.at(-2).ph,"count",k+" 舊分數未清除");
  }
  catch(e){fail(k+" "+label,e);}
}

console.log("存檔",saved.length,"畫面",rows.length,"錯誤",failures.length);
if(process.env.TRACE93)writeFileSync(tmp+"/"+process.env.TRACE93+".json",JSON.stringify({stats,rows}));
assert.deepEqual(failures,[]);
// 部分回答不算交卷，其他人只能看到已交卷標記。
{
  const {R,act}=await room(before,null,4,"never");
  try{
    await act("lob","never");await act("start");
    for(const p of R.T.S.players)delete p.bot;
    await act("vote",1);await act("cnt",2);await act("vote",0,1);
    const S=structuredClone(R.T.S);
    const next=await room(after,S);
    try{
      assert.deepEqual(S.g.v,{p0:[1,2]});
      assert.deepEqual(next.R.T.viewFor("p0").g.receipt,[1,2]);
      for(const id of ["p1","tv"]){
        const g=next.R.T.viewFor(id).g;
        assert(!g.a&&!g.ct&&!g.receipt);
        assert.deepEqual(g.v,{p0:1});
      }
      await next.msg(0,{t:"a",a:"vote",x:0,r:S.g.r});
      assert.deepEqual(S.g.v,{p0:[1,2]});
    }finally{stop(next.R);}
  }finally{stop(R);}
}
// 混桌準備和十五秒出口都以原本的輪次為準。
for(const escape of [false,true]){
  const S=structuredClone(ends.get("liar")),g=S.g;
  now=g.since+1999;
  const {R,act}=await room(after,S);
  try{
    await act("next");assert(!g.rdy?.p0);
    now++;
    await act("next");assert(g.rdy.p0);
    now=g.since+14999;
    await act("next","all");assert.equal(S.g,g);
    now++;
    await act("next","all",1);assert.equal(S.g,g);
    if(escape)await act("next","all");
    else for(let i=1;i<S.players.length;i++){
      assert.equal(S.g,g);
      await act("next",null,i);
    }
    assert.notEqual(S.g,g);
  }finally{stop(R);}
}
// 傳過一次後在退回表決中換版。
{
  const {R,act}=await room(before,null,4,"bomb");
  try{
    await act("lob","bomb");await act("start");await act("light");
    for(const p of R.T.S.players)delete p.bot;
    const g=R.T.S.g,from=g.t,i=+from.slice(1);
    await act("pass",null,i);
    await act("no",null,(i+1)%4);
    const S=structuredClone(R.T.S),next=await room(after,S);
    try{
      assert.equal(S.g.due,g.due);
      assert.equal(S.g.t,g.t);
      assert.deepEqual(S.g.votes,["p"+((i+1)%4)]);
      assert(!("nx" in next.sockets[0].state.S.g));
      await next.act("reject",null,(i+2)%4);
      assert.equal(S.g.t,from);
    }finally{stop(next.R);}
  }finally{stop(R);}
}
// 第一手過後才會出現退回鍵。
{
  const {R,act,sockets}=await room(after,null,4,"bomb");
  try{
    await act("lob","bomb");await act("start");await act("light");
    const g=R.T.S.g;
    assert.deepEqual(sockets[0].state.S.g.nv,[]);
    for(let i=0;g.t==="p0" && i<4;i++)await act("pass");
    const from=g.t;
    assert.notEqual(from,"p0");
    await act("pass",null,+from.slice(1));
    assert.equal(sockets[0].state.S.g.nq,2);
    await act("no");
    assert.deepEqual(g.votes,["p0"]);
    await act("reject",null,from==="p1"?2:1);
    assert.equal(g.t,from);
    assert(sockets[0].state.S.g.back);
  }finally{stop(R);}
}
{
  const {R,act,sockets}=await room(after,null,4,"liar");
  try{
    await act("lob","liar");await act("start");
    const g=R.T.S.g;
    for(let i=0;i<4&&g.t!=="p0";i++)await act("bid",[(g.bid?.[0]||g.base)+1,3],+g.t.slice(1));
    const bid=g.bid;
    await act("bid",[1,1]);
    assert.match(sockets[0].notice,/萬用/);
    assert.equal(g.bid,bid);
    await act("bid",[15,2]);
    assert.deepEqual(g.bid,[15,2,"p0"]);
    assert.deepEqual(Object.keys(sockets[0].state.S.g.d),["p0"]);
  }finally{stop(R);}
}
// 原本的分頁仍連著，部署後沒有第二次入座訊息。
let notice93,upgraded;
async function takeover(){
  const {R,sockets,msg,act}=await room(after,null,4,"fib");
  try{
    for(const p of R.T.S.players)delete p.bot;
    const [a,b]=sockets;
    a.at={id:"p0",delta:true};b.at={id:"p1",delta:true};
    await act("lob","fib");await act("start");
    const g=R.T.S.g;
    assert.equal(a.state.S.game,"talk92");
    assert(!a.state.S.g);
    await msg(0,{t:"ping",c:now});
    assert.match(a.notice,/重新整理/);notice93=a.notice;
    a.notice=null;await msg(0,{t:"ping",c:now});assert(!a.notice);
    await msg(1,{t:"ping",wire:1,c:now});
    assert.equal(b.state.S.game,"fib");upgraded=b.state;
    assert.equal(b.state.S.g.r,g.r);
    assert(!b.state.S.g.a);
    assert.equal(R.T.S.g,g);
  }finally{stop(R);}
}
await takeover();
// 同一組裝置資料重新入座。用第九十三版的 D1 結構驗身分。
async function reload(){
  const {DatabaseSync}=await import("node:sqlite"),db=new DatabaseSync(":memory:");
  db.exec(readFileSync(old+"/worker/schema.sql","utf8"));
  const {R,act,sockets}=await room(after,null,4,"liar");
  R.env={DB:{prepare(sql){
    const st=db.prepare(sql);
    return {bind:(...args)=>({first:()=>st.get(...args),run:()=>st.run(...args)})};
  }}};
  const account={id:"123456789abc",secret:"b".repeat(32),name:"來吃熱炒",av:[0,0,0,0,0,0,0,0]};
  async function connect(mod){
    const ws={...sockets[0],at:{born:now},close(){this.readyState=3;}};
    sockets.push(ws);
    await R.webSocketMessage(ws,JSON.stringify({t:"hi",...account,delta:1,...mod}));
    assert.equal(ws.at.id,account.id);
    return ws;
  }
  try{
    const oldPage=await connect({});
    R.T.win([account.id]);
    await act("lob","liar");await act("start");
    const p=R.T.P(account.id),g=R.T.S.g;
    R.pushState();
    const seat=oldPage.state.S.players.findIndex(i=>i.id===p.id);
    assert(p.wins>0&&seat>=0);
    const fresh=await connect({wire:1,party:1,talk:1,table6:1,circuit:1,fast:1});
    assert.equal(fresh.state.S.players[seat].id,p.id);
    assert.equal(fresh.state.S.players[seat].wins,p.wins);
    assert.equal(fresh.state.S.g.r,g.r);
    assert.deepEqual(fresh.state.S.g.d,oldPage.state.S.g.d);
    assert.equal(oldPage.readyState,3);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM players").get().n,1);
  }finally{stop(R);db.close();}
}
await reload();
// 同版舊分頁沒有同步推杯能力，更新後靠心跳補登回座。
{
  const {R,sockets,act,msg}=await room(after,null,3,"slide");
  try {
    delete sockets[1].at.slideSync;
    await act("lob","slide",0);
    assert.equal(sockets[1].state.S.game,"talk92");
    await act("start",null,0);
    const g=R.T.S.g;
    now+=1000;
    assert.equal(g.ph,"aim");
    await msg(1,{t:"a",a:"throw",r:g.r,x:[0,0,900]});
    assert.deepEqual(g.v,{});
    await msg(1,{t:"ping",c:now,slideSync:1});
    assert.equal(sockets[1].state.S.g.r,g.r);
    assert.equal(sockets[1].state.S.g.t,"p1");
    assert.equal(sockets[1].state.S.game,"slide");
    assert.deepEqual(sockets[1].state.S.g.v,{});
  } finally { stop(R); }
}
// 兩版實際 Room 收包、解壓、回傳按鍵與輪次。
async function clients(){
  const noop=()=>{};
  Object.assign(globalThis,{location:{hostname:"localhost",search:"?guest=甲"},
    document:{addEventListener:noop,removeEventListener:noop},addEventListener:noop,removeEventListener:noop,
    WebSocket:class{readyState=1;send(s){this.last=JSON.parse(s);}close(){this.readyState=3;}}});
  for(const legacy of [true,false]){
    const {Room}=await import(pathToFileURL(resolve(legacy?".":old,"js/net.js")));
    const client=new Room("TEST"),w=client.w;
    try{
      w.onopen();assert.equal(!!w.last.wire,legacy);
      client.me=legacy?"p1":"p0";
      for(const row of rows.filter(r=>r.legacy===legacy)){
        const {m,frames,k}=row;
        w.onmessage({data:JSON.stringify(m)});
        assert.equal(client.S.game,m.S.game);
        if(legacy)assert.equal(client.olderServer,!m.wire);
        for(const f of frames||[])w.onmessage({data:JSON.stringify(f)});
        if(m.S.g?.ph==="end"){
          client.act("next");assert.equal(w.last.r,m.S.g.r,k);
        }
      }
    }finally{client.close();}
  }
}
await clients();
Date.now=real;Math.random=random;crypto.getRandomValues=values;
assert.equal(ends.size,52); // 九疊牌是新增的，舊版沒有
const directlyPlayable=rows.filter(r=>!r.legacy&&!r.loaded&&r.ph==="end"&&r.m.S.g).map(r=>r.k);
assert(rows.some(r=>r.k==="slide"&&!r.legacy&&!r.loaded&&r.ph==="roll"&&r.m.S.game==="talk92"&&!r.m.S.g));
assert.deepEqual(directlyPlayable,"brawl splash tank gun snake react liar spy haunt far bomb".split(" "));
const phases=JSON.parse(readFileSync(new URL("./lib/compat93.json",import.meta.url)));
assert.deepEqual(Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,v.old])),phases);
assert.equal(saved.length,206);
console.log("PASS 雙向收包、舊存檔、更新通知與換頁回座");
// 舊 Service Worker 控制中的導覽，包含慢網與舊分頁延後載入。
async function navigation(){
  const vm=await import("node:vm"),base="https://example.invalid/",events={};
  const db=new Map(),caches={keys:async()=>[...db.keys()],open:async k=>({match:async f=>{
    if(f==="./")return new Response(readFileSync(db.get(k)+"/index.html"));
    return new Response(readFileSync(db.get(k)+"/"+f));
  }})};
  let timeout;
  const self={addEventListener:(k,f)=>events[k]=f,registration:{scope:base,update:async()=>{}}};
  vm.runInNewContext(readFileSync(old+"/sw.js","utf8"),{self,caches,Response,URL,setTimeout:(f,t)=>{timeout=t;}});
  async function get(path=""){
    let p;
    events.fetch({request:{url:base+path,method:"GET",mode:path?"cors":"navigate"},respondWith:r=>p=r});
    return (await p).text();
  }
  db.set("hotala-93",old);
  assert.match(await get(),/hotala-93\/js\/app.js/);
  const built=readFileSync("sw.js","utf8").match(/hotala-\d+/)[0];
  db.set(built,".");
  const target=(await get()).match(/hotala-\d+\/js\/app.js/)[0];
  assert.equal(timeout,2500);
  console.log("實際快取",built,"舊頁導覽選到",target);
  const high=Math.max(93,Number(built.slice(7)));
  assert.equal(target,"hotala-"+high+"/js/app.js");
  const future="hotala-"+(high+1);
  db.set(future,".");
  assert((await get()).includes(future+"/js/app.js"));
  for(const [k,dir] of db)assert.equal(await get(k+"/js/arcade.js"),readFileSync(dir+"/js/arcade.js","utf8"));
}
await navigation();
async function replay(rows){
  const {chromium,bin}=await import(resolve("test/lib/browser.mjs"));
  let root,scene;
  const server=createServer((req,res)=>{
    const path=new URL(req.url,"http://localhost").pathname;
    const f=resolve(root,"."+(path==="/"?"/index.html":path));
    const mime={".js":"text/javascript",".css":"text/css",".html":"text/html",".webp":"image/webp",".png":"image/png"}[extname(f)];
    if(!mime||!f.startsWith(root+"/")||!existsSync(f))return res.writeHead(404).end();
    res.writeHead(200,{"Content-Type":mime+"; charset=utf-8"}).end(readFileSync(f));
  });
  const browser=await chromium.launch({executablePath:bin,args:["--mute-audio","--disable-webgl"]});
  const runs=[];
  try{
    await new Promise(ok=>server.listen(8165,"127.0.0.1",ok));
    const origin="http://127.0.0.1:8165";
    for(const wide of process.env.BOTH?[false,true]:[!!process.env.LANDSCAPE]){
      const tag=process.env.TRACE93+(wide?"wide":"");
      const errors=[],checks=[],actions=[];
      for(const legacy of [false,true]){
        root=legacy?resolve("."):old;
        const page=await browser.newPage({viewport:wide?{width:844,height:390}:{width:375,height:553},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
        page.on("console",m=>{if(m.type()==="error"&&m.text().includes("畫面出錯"))errors.push([scene,m.text().slice(0,260)]);});
        page.on("pageerror",e=>errors.push([scene,e.stack?.slice(0,300)]));
        await page.route("**/*",r=>r.request().url().startsWith(origin+"/")?r.continue():r.abort());
        await page.addInitScript(()=>{
          localStorage.setItem("ht.mute","1");
          window.WebSocket=class{
            constructor(){window.socket=this;this.readyState=1;setTimeout(()=>this.onopen?.(),1);}
            send(raw){const m=JSON.parse(raw);if(m.t==="hi")window.hello=m;if(m.t==="a")window.action=m;}
            close(){}
          };
        });
        await page.goto(origin+"/?guest=熱炒客&api=http://localhost:8165#TEST");
        await page.waitForFunction(()=>window.hello&&window.App?.sess,null,{timeout:8000});
        await page.evaluate(async legacy=>{
          if(!!hello.wire!==legacy)throw Error("版本");
          App.sess.me=legacy?"p1":"p0";
          await import("/js/net.js");await import("/js/app.js");await (await import("/js/play.js")).views();
        },legacy);
        for(const row of rows.filter(x=>x.legacy===legacy)){
          scene=[legacy,row.k,row.ph,!!row.loaded];
          try{
            const result=await page.evaluate(async({k,m,frames,ph,legacy,loaded})=>{
              const send=m=>socket.onmessage({data:JSON.stringify(m)});
              const tick=()=>new Promise(requestAnimationFrame);
              const app=document.querySelector("#app");
              App.sheet=App.sip=null;
              App.sess.sync=0;
              if(ph==="end"&&m.S.g){
                send({...m,S:{...m.S,g:null,game:null,sip:null}});
                await tick();
                m.now=m.S.g?.since+6500||m.now;m.S.sip=null;
              }
              send(m);await tick();
              for(const f of frames||[])send(f);
              await tick();
              const text=app.innerText;
              if(/這頁沒畫出來|undefined|NaN/.test(text)) throw Error(text.slice(0,180));
              if(m.S.game==="talk92"&&!text.includes("更新，回到這桌")) throw Error("缺更新按鈕");
              if(!text.trim()&&![...app.querySelectorAll("canvas")].some(c=>c.offsetWidth&&c.offsetHeight))throw Error("白畫面");
              window.action=null;
              let b=ph==="end"?app.querySelector(".readyDock button.b:not(.pap)"):null;
              if(!legacy&&!loaded){
                if(k==="far"&&ph==="guess"){
                  app.querySelector(".fkeys .k2").click();await tick();b=app.querySelector(".fpad .b");
                }
                if((k==="gun"||k==="brawl")&&ph==="ready")
                  b=[...app.querySelectorAll("button")].find(el=>el.innerText==="開打");
                if(k==="spy"&&ph==="word")b=[...app.querySelectorAll("button")].find(el=>el.innerText==="記住了");
                if(k==="bomb"&&ph==="set")b=app.querySelector(".b.red.mt");
                if(k==="haunt"&&ph==="ask")b=app.querySelector(".hop button");
              }
              if(b){
                b.scrollIntoView({block:"center"});
                const r=b.getBoundingClientRect();
                if(b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))b.click();
              }
              return [text.slice(-95),window.action];
            },row);
            checks.push([...scene,...result]);
            if(!legacy&&!row.loaded&&row.ph==="end"&&result[1]?.a==="next")actions.push([row.k,result[1]]);
            if(process.env.TRACE93&&!row.loaded&&["far","mine","raid"].includes(row.k))
              await page.screenshot({path:tmp+"/"+tag+"-"+scene.slice(0,3).join("-")+".jpg",quality:68});
          }catch(e){errors.push([scene,e.message.slice(0,300)]);}
        }
        console.log("舊伺服器",legacy,checks.length,errors.length);
        await page.evaluate(async({legacy,notice93,upgraded,old})=>{
          const send=async m=>{
            socket.onmessage({data:JSON.stringify(m)});
            await new Promise(requestAnimationFrame);
          };
          if(!legacy){
            const before=App.sess;
            await send({t:"say",m:notice93});
            if(App.toast!==notice93||App.sess!==before)throw Error("舊頁通知或座位遺失");
          }else{
            await send(old);
            if(!App.sess.olderServer||!document.body.innerText.includes("舊規則"))throw Error("未等待更新");
            await send(upgraded);
            if(App.sess.olderServer||App.sess.S.game!=="fib"||document.body.innerText.includes("舊規則"))throw Error("未自動回桌");
          }
        },{legacy,notice93,upgraded,old:rows.find(r=>r.legacy&&r.k==="fib"&&r.ph==="write").m});
        await page.close();
      }
      if(process.env.TRACE93)writeFileSync(tmp+"/ui"+tag+".json",JSON.stringify({checks,errors}));
      console.log(errors.slice(0,6));
      console.log("舊版實按準備",actions.length);
      runs.push({errors,checks,actions});
    }
    return runs;
  }finally{await browser.close();server.close();}
}
if(process.argv.includes("ui"))for(const {actions,checks,errors} of await replay(rows)){
  assert.deepEqual(errors,[]);
  assert.equal(checks.length,rows.length);
  assert.deepEqual(actions.map(([k])=>k),directlyPlayable);
  for(const [k,probe] of probes){
    const {S,now}=structuredClone(probe);
    const m=checks.find(([old,key,ph,loaded])=>!old&&!loaded&&key===k&&ph===S.g.ph)?.[5];
    assert(m&&m.r===S.g.r,k+" 沒按到");
    Date.now=()=>now;
    const {R,msg}=await room(after,S);
    try{
      await msg(0,m);
      if(k==="gun"||k==="brawl")assert.equal(S.g.ph,"count");
      else if(k==="bomb")assert.equal(S.g.ph,"run");
      else assert("p0" in S.g.v,k+" 舊按鈕未送達");
    }finally{stop(R);Date.now=real;}
  }
  for(const [k,a] of actions){
    const S=structuredClone(ends.get(k));
    for(const p of S.players)delete p.bot;
    Date.now=()=>S.g.since+6500;
    const {R,msg}=await room(after,S);
    try{
      assert.equal(a.r,S.g.r,k);
      await msg(0,a);
      assert(S.g.rdy?.p0,k+" 準備未入帳");
    }finally{stop(R);Date.now=real;}
  }
}
