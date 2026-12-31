// nice node test/mixed.mjs，另加 ui 在同一個無頭瀏覽器重播八個座位。
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve, extname } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer } from "node:http";
import { WIRE } from "../shared/look.js";
import { GAMES } from "../shared/games.js";
import { expandFrame } from "../shared/live.js";
import { freePort } from "./lib/port.mjs";
const PORT = await freePort();

const git = (...args) => execFileSync("git", args, { maxBuffer: 32*1024*1024, stdio: ["ignore","pipe","ignore"] });
const old = resolve(process.env.MIXED_OLD || "../v88"), rev = "39d4a7e";
let files;
try { files = git("ls-tree","-rl",rev).toString().trim().split("\n"); }
catch { throw Error("無法讀取 Git 基準版本 " + rev); }
const entries = files.map(line=>line.split("\t")).filter(([,f])=>/^(js|css|vendor|assets|shared|worker|icons)\/|^(index.html|manifest.webmanifest|package.json|sw.js)$/.test(f));
const pack = git("show",...entries.map(([,f])=>rev+":"+f));
let offset = 0;
for (const [meta,f] of entries) {
  const size = Number(meta.split(" ").pop()), path = resolve(old,f), data = pack.subarray(offset,offset+size);
  offset += size;
  if (existsSync(path)) assert(readFileSync(path).equals(data), "保留既有檔案 "+path);
  else { mkdirSync(dirname(path),{recursive:true}); writeFileSync(path,data,{flag:"wx"}); }
}
assert.equal(offset,pack.length);
async function load(root) {
  const base = pathToFileURL(resolve(root)).href + "/";
  const src = readFileSync(root+"/worker/index.js","utf8")
    .replace('import { DurableObject } from "cloudflare:workers";','class DurableObject { constructor(ctx){ this.ctx=ctx; } }')
    .replaceAll('"../shared/', '"'+base+'shared/');
  const { Room } = await import("data:text/javascript;base64,"+Buffer.from(src).toString("base64"));
  const { freshState } = await import(base+"shared/engine.js");
  const { GAMES } = await import(base+"shared/games.js");
  return {Room,freshState,GAMES};
}
const legacy = await load(old), current = await load(".");
let now = Date.now(), seed = 832;
const clock = Date.now, random = Math.random, values = crypto.getRandomValues;
Date.now = () => now;
const rand = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; };
Math.random = () => rand()/4294967296;
crypto.getRandomValues = a => { for(let i=0;i<a.length;i++) a[i]=rand(); return a; };
const delta = new Set(), fastDelta=new Set(), shots = [], saved = [], endings = new Map();
let refreshed=false; // 舊頁面照提示重新整理之後
async function room(mod, state, n=8) {
  refreshed=false;
  let pending;
  const counts = { incoming:0,outgoing:0,put:0,alarm:0 };
  const sockets = Array.from({length:n},(_,i)=>({
    readyState:1, deserializeAttachment:()=>({id:"p"+i,party:i>=4,talk:i>=4,table6:i>=4,slideSync:i>=4 || refreshed,circuit:i>=4,bends:i>=4,fast:i>=7,delta:i>=4 && mod===current}),
    send(raw) { counts.outgoing++; if (raw.startsWith('{"t":"w"')) {
      if (mod===legacy || state) return;
      if(i<4 && raw.includes('"base":')) this.badFrame=true;
      if(i!==0 && i!==6 && i!==7) return;
      const m = JSON.parse(raw);
      if (m.base!==undefined) (i===7?fastDelta:delta).add(m.k);
      this.frame = expandFrame(m,this.frame);
    } else this.last=raw; }
  }));
  const R = new mod.Room({getWebSockets:()=>sockets,blockConcurrencyWhile:f=>pending=f(),
    storage:{get:k=>k==="S"?state:null,list:()=>new Map(),put:()=>counts.put++,setAlarm:()=>counts.alarm++}});
  await pending;
  if (!state) {
    R.boot(mod.freshState("room"));
    for (let i=0;i<n;i++) R.T.addPlayer("p"+i,"客人"+i,[0,i%3,0,0,0,0,0,0],true);
    R.T.S.host="p0"; R.T.S.code="TEST";
  }
  // 布簾後的位置依座位遮蔽，對照同一座位壓縮前的畫面。
  if (mod===current && !state) {
    const cast=R.cast.bind(R);
    R.cast=(m,except,views)=>{
      if(m.t==="w") for(const i of [0,6,7]) sockets[i].expected=views?views("p"+i):m;
      return cast(m,except,views);
    };
  }
  const msg = (i,m) => { counts.incoming++; return R.webSocketMessage(sockets[i],JSON.stringify(m)); };
  const act = (a,x,i=0) => msg(i,{t:"a",a,x,r:R.T.S.g?.r});
  return {R,act,msg,counts,sockets};
}
// 有些分支只在特定投票或勝負出現。
const phases = {}, oldPhases = {
  spy:["out"],
  gate:["flip"], king:["mate","king","give","do","rule","lose","slap"],
  sheep:["cup","safe"], raid:["pick"], stroke:["guess"], shrimp:["race"],
  wave:["side"], cipher:["guess"]
};
async function play(mod,k,state,opt=0) {
  const {R,act,msg,sockets}=await room(mod,state);
  const {T,L}=R, S=T.S;
  try {
    if(!state){
      // 超過上限的座位在開局後加入，照樣驗八支手機。
      const limit=mod.GAMES[k].max || 8;
      if(limit<8){
        await act("lob",k);
        assert(!S.lob,k+" 超過人數不能選");
        for(let i=limit;i<8;i++) T.drop("p"+i);
      }
      await act("lob",k); if(opt) await act("opt",opt); await act("start");
      for(let i=limit;i<8;i++) {
        T.addPlayer("p"+i);
        assert(S.bench.includes("p"+i),k+" 晚到只能旁觀");
      }
    }
    assert.equal(S.game,k);
    if (mod===current && !state && ["bottle","bomb","king","chain","stroke","draw","spy","sheep"].includes(k)) {
      for (const p of S.players) delete p.bot;
      await act("touch");
    }
    if(state && k==="letter" && S.g.ph!=="end") assert(S.g.endAt && S.g.due);
    if(state && GAMES[k].score && S.g.ph!=="end") assert(!S.g.links);
    for(let j=0;j<11000;j++){
      const g=S.g, ph=g.ph, label=ph+(g.lastCall?"Last":"");
      const keys=phases[k];
      if(!state && !keys.has(label)){
        keys.add(label);
        if(mod===legacy) saved.push([k,structuredClone(S),now]);
        else {
          R.pushState();
          const packets=sockets.map(w=>JSON.parse(w.last));
          const notices=packets.map(m=>m.S?.game==="talk92"?m:null);
          for(const [i,m] of notices.entries()) if(m){
            assert(i<4 && !m.S.g && !m.S.pack && !m.S.tabs);
            assert(m.S.players.some(p=>p.id==="p"+i));
          }
          const views=sockets.map((w,i)=>{
            const v=JSON.parse(R.state("p"+i,0,{},i<4,i<4)).S;
            v.players.forEach(p=>delete p.bot);
            assert(!v.g.books);
            if(k==="letter" && ph!=="end"){
              assert(v.g.endAt);
              if(ph!=="show") assert(v.g.box.every(b=>!b[0]));
            }
            if(k==="spy" && ph!=="end") assert(!v.g.spy && !v.g.w);
            if(k==="deep" && ph==="end" && i<4) assert(v.g.q.includes("準備好"));
            if(k==="soup" && ph!=="end" && g.t!=="p"+i) assert(!v.g.bt);
            if(!notices[i]){
              packets[i].S.players.forEach(p=>delete p.bot);
              assert.deepEqual(packets[i].S,v);
              return v;
            }
            const updated=JSON.parse(R.state("p"+i,0,{},false,false)).S;
            updated.players.forEach(p=>delete p.bot);
            assert.equal(updated.g.r,v.g.r);
            return updated;
          });
          if(ph==="end") endings.set(k,structuredClone(S));
          shots.push({k,label,views,notices,now});
        }
      }
      if(ph==="end"){
        if(k==="chain" && mod===current && !state) assert.equal(g.printable,true);
        if(k==="chain" && g.printable){
          const before=sockets[0].last;
          await msg(5,{t:"book",r:g.r,i:0});
          assert.equal(JSON.parse(sockets[5].last).pages.length,g.n);
          assert.equal(sockets[0].last,before);
        }
        T.S.players.forEach(p=>delete p.bot);
        now+=2100;
        if(k==="slide" && mod===current){
          // 沒更新的舊頁面不能替這一款按準備，更新後才算。
          await act("next",null,0); assert(!g.rdy?.p0); refreshed=true;
        }
        for(let i=0;i<8;i++){assert.equal(S.g,g);await act("next",null,i);}
        assert.notEqual(S.g,g,k); return;
      }
      if(k==="deep"){if(mod===legacy)return; await act("closeTalk");continue;}
      if(L.kind && !L.pre){
        now+=34; L.loop();
        if(!state && mod===current && j%30===0) assert(!sockets.some(w=>w.badFrame));
        if(!state && mod===current && j%30===0 && sockets[0].frame)
          for(const i of [0,6,7]) assert.deepEqual(sockets[i].frame,JSON.parse(JSON.stringify(sockets[i].expected)),k+" p"+i);
        continue;
      }
      if(mod===current && !state && k==="stroke" && ph==="word"){
        for(let i=0;i<8;i++) await act("seen",null,i);
        continue;
      }
      if(mod===current && !state && k==="spy" && ["word","talk","vote"].includes(ph)){
        const ids=GAMES.spy.need(T,g), r=g.r;
        for(const id of ids) {
          const vote=(g.runoff||g.od).find(i=>i!==id);
          await act(ph==="word"?"seen":ph==="talk"?"said":"vote",ph==="talk"?"abcdef":vote,+id.slice(1));
        }
        assert.notEqual(g.r,r,k+" "+ph);
        continue;
      }
      if(mod===current && !state && k==="sheep"){
        if(ph==="play"){for(let i=0;i<8;i++) await act("serve",i%2,i);continue;}
        if(ph==="check"){await act("flip",null,+g.t.slice(1));continue;}
      }
      if(mod===current && !state && k==="chain") {
        if (ph==="show" || ph==="poll" || ph==="pick") {
          await act("funny",null,5);
          now=T.dueAt(); T.pump(); R.changed();
        } else for (let i=0;i<8;i++) await act(ph==="draw"?"ink":"text",ph==="draw"?[[0,9,1,1,50,50]]:"貓在跳舞",i);
        continue;
      }
      if(mod===current && !state && k==="bottle") {
        if (ph==="ready") {now=Math.max(now,g.spinAt||0);await act("spin",null,+g.from.slice(1));continue;}
        if (ph==="choose") {await act("kind","ask",+g.t.slice(1));continue;}
        if (ph==="card") {await act("done",null,+g.t.slice(1));continue;}
      }
      if(mod===current && !state && k==="bomb" && ph==="set"){await act("light");continue;}
      if(mod===current && k==="king" && ph==="king" && !state) {
        const i=+g.t.slice(1);
        if (!g.q) await act("task",1,i);
        else await act("give",1+g.pair.length,i);
        continue;
      }
      if(mod===current && k==="stroke" && ph==="draw" && !state){
        await act("ink",[[0,11,50,50,300,300]],+g.t.slice(1));continue;
      }
      if(k==="stroke" && ph==="vote" && !state){
        for(let i=0;i<8 && g.ph==="vote";i++) await act("vote",g.fake==="p"+i?g.ids.find(id=>id!==g.fake):g.fake,i);
        continue;
      }
      if(mod===legacy && k==="soup" && ph==="ask" && !g.lastCall && !keys.has("guess") && !state){
        await act("know",null,g.t==="p0"?1:0);continue;
      }
      if(k==="soup" && g.lastCall && ph==="ask"){await act("know",null,g.t==="p0"?1:0);continue;}
      const t=T.dueAt();
      if(Number.isFinite(t)){now=Math.max(now,t);if(T.pump())R.changed();}
      else {
        const a={recap:"more",read:"serve",ask:"give",ready:"go",set:"light",talk:"tovote",out:"more",show:"more"}[ph];
        assert(a,k+" "+label); now+=2200; await act(a);
      }
    }
    throw Error(k+" 卡在 "+S.g?.ph);
  } finally { L.stop(); clearTimeout(R.arcTimer); }
}
// 第八十八版仍要走舊流程、保存並還原；本版只開現行階段。
const newPhases = {
  spy:["out"], gate:["flip"], king:["king","do"], sheep:["play","check","show","end"],
  raid:["ask","show"], stroke:["draw","vote"], shrimp:["bet","race"]
};
for(const mod of [legacy,current]){
  const extra=mod===legacy?oldPhases:newPhases;
  // 第八十八版沒有後來才加的遊戲，舊流程只跑它認得的。
  for(const k of Object.keys(GAMES).filter(k=>!GAMES[k].retired && mod.GAMES[k])){
    phases[k]=new Set();
    for(let i=0;i<(mod.GAMES[k].o?.length||1);i++) await play(mod,k,null,i);
    for(let n=0;n<50 && extra[k]?.some(ph=>!phases[k].has(ph));n++) await play(mod,k,null,k==="spy"?1:0);
    for(const ph of extra[k]||[]) assert(phases[k].has(ph),k+" "+ph);
  }
  const coverage = Object.fromEntries(Object.entries(phases).map(([k,v])=>[k,[...v]]));
  console.log(JSON.stringify(coverage));
  console.log(mod===legacy?"舊版":"新版",Object.keys(phases).length,saved.length,shots.length);
}
for(const [k,S,t] of saved){now=t; await play(current,k,S);}
assert.deepEqual([...fastDelta].sort(),["dodge","floor","gun","race2","splash","sumo","tank"]);
assert.deepEqual([...delta].sort(),["floor","race2","splash"]);
console.log("PASS 還原",saved.length,"差量",[...delta]);

// 同一分鐘腳本，十人同時交分，心跳每五秒一次。
async function usage(mod) {
  const {R,counts,act,msg,sockets}=await room(mod,null,10);
  const S=R.T.S;
  for(const p of S.players) delete p.bot;
  await act("lob","run"); await act("start");
  for (const k in counts) counts[k]=0;
  now=S.g.due; await R.alarm();
  assert.equal(S.g.ph,"play");
  const seed=S.g.seed;
  for(let j=0;j<80;j++){
    now+=250;
    for(let i=0;i<10;i++) await msg(i,{t:"pos",d:[j,0,0,j*50],...mod===current && i>=4 && {link:[seed,1,0]}});
  }
  if(mod===current){
    const packet=JSON.parse(sockets[0].last);
    assert.equal(packet.links,undefined); assert.deepEqual(packet.d,packet.batch[packet.p]);
  }
  for(let i=0;i<10;i++){
    await act("score",mod===current && i>=4?[80,seed,1,0]:80,i);
    if(i===0){
      const writes=counts.put;
      await act("score",80,i);
      if(mod===current) assert.equal(counts.put,writes);
    }
  }
  if(mod===current){
    assert.equal(S.g.ph,"play");
    assert.equal(S.g.due,S.g.since+25000);
    now+=5000;
    await R.alarm();
  }
  assert.equal(S.g.ph,"end");
  now+=60000-(mod===current?25000:20000)-3400;
  for(let i=0;i<10;i++) await act("next",null,i);
  R.L.stop();
  return {messages:(counts.incoming+counts.outgoing+240)*60,put:counts.put*60,alarm:counts.alarm*60};
}
const before=await usage(legacy),after=await usage(current);
console.log("十人每小時估算",before,after);
assert(after.messages<=before.messages && after.put<=before.put);
Date.now=clock;
Math.random=random;
crypto.getRandomValues=values;

if(process.env.MIXED_SHOTS) writeFileSync(process.env.MIXED_SHOTS,JSON.stringify(shots));
if (process.argv.includes("ui")) await replay(shots);
async function replay(rows) {
  const { chromium, bin } = await import("./lib/browser.mjs");
  let root, scene;
  const server = createServer((req,res)=>{
    const path = new URL(req.url,"http://localhost").pathname;
    const f = resolve(root,"."+(path==="/"?"/index.html":path));
    const mime = {".js":"text/javascript",".css":"text/css",".html":"text/html",".webp":"image/webp",".png":"image/png"}[extname(f)];
    if(!mime || !f.startsWith(root+"/") || !existsSync(f)) return res.writeHead(404).end();
    res.writeHead(200,{"Content-Type":mime+"; charset=utf-8"}).end(readFileSync(f));
  });
  const browser = await chromium.launch({executablePath:bin,args:["--mute-audio","--disable-webgl","--disable-background-networking","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
  const sent=new Map(), errors=[], origin=`http://127.0.0.1:${PORT}`;
  try {
    await new Promise(ok=>server.listen(PORT,"127.0.0.1",ok));
    for(let seat=0;seat<12;seat++){
      const i=seat%8, upgrade=seat>=8;
      root=seat<4?old:resolve(".");
      const [width,height]=[[375,553],[360,640],[390,760],[844,390]][i%4];
      const page=await browser.newPage({viewport:{width,height},hasTouch:true,serviceWorkers:"block",reducedMotion:"reduce"});
      page.on("pageerror",e=>{console.error(i,scene,e.stack?.slice(0,350));errors.push([i,scene,e.stack?.slice(0,350)]);});
      await page.route("**/*",r=>r.request().url().startsWith(origin+"/")?r.continue():r.abort());
      await page.addInitScript(()=>{
        localStorage.setItem("ht.mute","1");
        window.WebSocket=class {
          constructor(){ window.socket=this; this.readyState=1; setTimeout(()=>this.onopen(),1); }
          send(raw){ const m=JSON.parse(raw); if(m.t==="l" && m.k==="halt") window.halted=true; if(m.t==="hi") window.hello=m; if(m.t==="a") window.action=m; }
          close(){}
        };
      });
      await page.goto(origin+"/?guest=客人"+i+`&api=http://localhost:${PORT}#TEST`);
      await page.waitForFunction(()=>window.hello && window.App?.sess);
      await page.evaluate(async ([i,newPage])=>{
        if(!!hello.delta !== newPage) throw Error("握手版本");
        App.sess.me="p"+i;
        await (await import("/js/play.js")).views();
      },[i,seat>=4]);
      // 舊版實際收到更新提示時，保留同一座位，更新後再驗準備。
      const data=rows.filter(row=>!upgrade||row.notices[i]).map(({k,label,now,views,notices})=>({k,label,now,S:views[i],wire:WIRE,notice:upgrade?null:notices[i]}));
      // 先從重連進入各款結算，再按順序看局內與結束動畫。
      const ends=data.filter(x=>!x.notice&&x.S.g.ph==="end").map(x=>({...x,rejoin:true}));
      data.unshift(...ends);
      let ready=0;
      const misses=[];
      for(let j=0;j<data.length;j+=10){
        scene=data[j].k;
        const result=await page.evaluate(async batch=>{
          const out=[];
          for(const {k,label,now,S,rejoin,wire,notice} of batch){
            App.sess.sync=0;
            if(notice){
              socket.onmessage({data:JSON.stringify(notice)});
              await new Promise(requestAnimationFrame);
              const prompt=()=>[...document.querySelectorAll("#app button")].some(b=>b.offsetWidth && b.textContent.includes("更新，回到這桌"));
              for(let frame=0;frame<12 && !prompt();frame++) await new Promise(requestAnimationFrame);
              if(!prompt()) throw Error(k+" 缺更新提示 "+hello.name+" "+App.sess.S?.game+" "+document.querySelector("#app").innerText.slice(-100));
              continue;
            }
            const end=S.g.ph==="end";
            // 結算從重連畫面驗準備，避免跳過播放中的重播或代按喝水。
            if(rejoin) {
              socket.onmessage({data:JSON.stringify({t:"s",wire,S:{...S,g:null,game:null,sip:null},now})});
              await new Promise(requestAnimationFrame);
              S.sip=null;
            }
            App.sheet=App.sip=null;
            socket.onmessage({data:JSON.stringify({t:"s",wire,S,now:end?S.g.since+6500:now,tv:0,fans:{top:[]}})});
            await new Promise(requestAnimationFrame);
            const el=document.querySelector("#app");
            if(!el.innerText.trim() && ![...el.querySelectorAll("canvas")].some(c=>c.offsetWidth && c.offsetHeight) || el.innerText.includes("要更新")) throw Error(k+" "+label);
            if(k==="floor" && label==="play"){
              Object.defineProperty(document,"hidden",{configurable:true,value:true});
              document.dispatchEvent(new Event("visibilitychange"));
              delete document.hidden;
              document.dispatchEvent(new Event("visibilitychange"));
              if(!window.halted) throw Error("切到背景沒停手");
            }
            if(!rejoin) continue;
            await new Promise(requestAnimationFrame);
            window.action=null;
            const b=document.querySelector(".readyDock button.b:not(.pap),.resultDock button.b:not(.pap)");
            if(b){
              b.scrollIntoView({block:"center"});
              const r=b.getBoundingClientRect();
              if(b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))) b.click();
            }
            out.push([k,action?.a==="next" && action.r===S.g.r,b?.textContent||el.innerText.slice(-45),action]);
          }
          return out;
        },data.slice(j,j+10));
        for(const [k,ok,t,action] of result) {
          if(!ok){ misses.push([k,t]); continue; }
          ready++;
          if(!sent.has(k)) sent.set(k,[]);
          sent.get(k)[i]=action;
        }
      }
      console.log("座位",i,"階段",rows.length,"準備",ready,misses,"錯誤",errors.length);
      if(ready!==ends.length) errors.push([i,misses]);
      await page.close();
    }
    console.log(errors.slice(0,2));
    assert.deepEqual(errors,[]);
    // 八個座位實際送出的封包，交給同一桌驗證準備人數。
    assert.deepEqual([...sent.keys()].sort(),Object.keys(GAMES).sort());
    for(const [k,actions] of sent) {
      assert.equal(actions.filter(Boolean).length,8,k);
      const S=endings.get(k), g=S.g;
      S.players.forEach(p=>delete p.bot);
      // 與手機重播相同，使用該桌結算五秒後的時鐘。
      Date.now=()=>g.since+5000;
      const {R,msg}=await room(current,S);
      try {
        for(let i=0;i<8;i++){
          assert.equal(S.g,g);
          await msg(i,actions[i]);
          if(i<7) assert(g.rdy?.["p"+i],k+" "+i);
        }
        assert.notEqual(S.g,g,k);
      } finally { R.L.stop(); clearTimeout(R.arcTimer); }
    }
    console.log("PASS 混桌準備",sent.size*8);
  } finally { Date.now=clock;await browser.close();server.close(); }
}
