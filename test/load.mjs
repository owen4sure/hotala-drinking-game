// nice node test/load.mjs cold|entry|frames|shots|idle|soak|wire|balance|hits|report
// PW、CHROME 指向本機 Playwright 與瀏覽器。ROOT、OUT 選網站與輸出目錄，FLAT=1 關閉 WebGL。
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { resolve, extname } from "node:path";
import { GAMES } from "../shared/games.js";
import { freePort } from "./lib/port.mjs";
const PORT = await freePort();
const mode = process.argv[2] || "wire", dir = process.env.OUT || "/private/tmp/htO", root = resolve(process.env.ROOT || ".");
mkdirSync(dir,{recursive:true});
const save = data => writeFileSync(dir+"/"+mode+".json",JSON.stringify(data,null,2));
const server = createServer((req,res)=>{
  const url = new URL(req.url,"http://localhost");
  const path = resolve(root, "."+(url.pathname==="/" ? "/index.html" : url.pathname));
  const type = {".js":"text/javascript",".html":"text/html",".css":"text/css",".png":"image/png",".webp":"image/webp",".webmanifest":"application/manifest+json"}[extname(path)];
  if (!type || !path.startsWith(root+"/")) return res.writeHead(404).end();
  try {
    const body = gzipSync(readFileSync(path));
    res.writeHead(200,{"Content-Type":type+"; charset=utf-8","Content-Encoding":"gzip","Content-Length":body.length}).end(body);
  } catch { res.writeHead(404).end(); }
});
async function browserTest() {
  const { chromium } = createRequire(import.meta.url)(process.env.PW || "playwright");
  await new Promise(ok=>server.listen(PORT,"127.0.0.1",ok));
  const origin = `http://127.0.0.1:${PORT}`;
  const browser = await chromium.launch({executablePath:process.env.CHROME,args:[...(process.env.FLAT ? ["--disable-webgl"] : ["--enable-gpu","--use-angle=metal"]),"--enable-precise-memory-info","--mute-audio","--disable-background-networking","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1","--enable-unsafe-swiftshader"]});
  try {
    const rows=[];
    for(const [rate,latency] of mode==="cold" || mode==="entry" ? [[10000,70],[400,400]] : [[0,0]]) {
      const page = await browser.newPage({viewport:{width:390,height:760},hasTouch:true});
      const cd = await page.context().newCDPSession(page);
      const audio = new Set();
      cd.on("WebAudio.audioNodeCreated",({node})=>audio.add(node.nodeId));
      cd.on("WebAudio.audioNodeWillBeDestroyed",({nodeId})=>audio.delete(nodeId));
      await cd.send("WebAudio.enable");
      await cd.send("Network.enable");
      await cd.send("Network.setBlockedURLs",{urls:["https://*","wss://*"]});
      if(rate) await cd.send("Network.emulateNetworkConditions",{offline:false,latency,downloadThroughput:rate*125,uploadThroughput:rate*125});
      if(mode==="frames") await cd.send("Emulation.setCPUThrottlingRate",{rate:4});
      page.on("pageerror",e=>{console.error(e.message);process.exitCode=1});
      await page.addInitScript(()=>{
        localStorage.setItem("ht.mute","1");
        window.tasks=[];
        const active=new Set(), timeout=window.setTimeout, interval=window.setInterval;
        window.timerCount=()=>active.size;
        window.setTimeout=(f,ms,...args)=>{
          const id=timeout(()=>{active.delete(id);f(...args)},ms);
          active.add(id); return id;
        };
        window.setInterval=(...args)=>{const id=interval(...args);active.add(id);return id};
        for(const name of ["clearInterval","clearTimeout"]){
          const clear=window[name];
          window[name]=id=>{active.delete(id);clear(id)};
        }
        new PerformanceObserver(l=>tasks.push(...l.getEntries().map(e=>[e.startTime,e.duration]))).observe({type:"longtask",buffered:true});
      });
      page.on("response",r=>{if(!r.ok()) console.log(r.status(),r.url())}); console.log("loading",rate);
      await page.goto(origin+"/?guest=小明",{waitUntil:"commit"});
      const button = page.getByText("跟電腦練",{exact:true});
      await button.waitFor({timeout:90000});
      const visible=await page.evaluate(()=>performance.now());
      if(mode==="shots") {
        for(const [width,height] of [[375,553],[390,760],[844,390]]) {
          await page.setViewportSize({width,height}); await page.waitForTimeout(1200);
          await page.screenshot({path:dir+"/"+width+".png"});
        }
      }
      if(mode==="idle"){
        const result=await page.evaluate(async()=>{
          if(!stage.ok) throw Error("缺 WebGL");
          const wait=ms=>new Promise(r=>setTimeout(r,ms));
          const draw=stage.r.render.bind(stage.r);
          let count=0;
          stage.r.render=(...args)=>{count++;return draw(...args)};
          await wait(3000);
          const home=count;
          document.querySelector(".alt button").click();
          await wait(7000);
          const deadline=performance.now()+90000;
          while((stage.an.length || stage.mode!=="idle") && performance.now()<deadline) await wait(200);
          await wait(2000);
          const d=count,start=performance.now();
          await wait(5000);
          return {home,draws:count-d,elapsed:performance.now()-start,mode:stage.mode,dirty:stage.dirty,animations:stage.an.length,gpu:stage.r.info.memory};
        });
        console.log(result); save(result);continue;
      }
      await button.click({trial:true,timeout:120000});
      const ready=await page.evaluate(()=>performance.now());
      await button.click({timeout:120000});
      await page.waitForFunction(()=>window.App?.sess && !document.querySelector(".alt"));
      const metrics=await page.evaluate(()=>({table:performance.now(),files:performance.getEntriesByType("resource").concat(performance.getEntriesByType("navigation")).filter(e=>e.transferSize).map(e=>[new URL(e.name).pathname,e.encodedBodySize,Math.round(e.responseEnd)]).sort((a,b)=>b[1]-a[1])}));
      const bytes=metrics.files.reduce((v,e)=>v+e[1],0);
      console.log({rate,visible,ready,table:metrics.table,bytes},metrics.files.slice(0,4));
      if(mode==="entry") {
        await page.evaluate(()=>App.sess.act("lob","splash"));
        await page.waitForTimeout(2000);
        const start=await page.evaluate(()=>{
          window.playedAt=0;
          const old=CanvasRenderingContext2D.prototype.drawImage;
          CanvasRenderingContext2D.prototype.drawImage=function(...args){
            if(!playedAt && this.canvas.closest(".arc")) window.playedAt=performance.now();
            return old.apply(this,args);
          };
          const start=performance.now();
          App.sess.act("start");
          return start;
        });
        await page.waitForFunction(()=>window.playedAt>0,null,{timeout:60000});
        metrics.entry=await page.evaluate(t=>({wait:playedAt-t,phase:App.sess.S.g.ph,
          bytes:performance.getEntriesByType("resource").filter(e=>e.responseEnd>=t-2000).reduce((s,e)=>s+e.encodedBodySize,0)}),start);
        console.log(metrics.entry);
      }
      if(rate) { rows.push({rate,latency,visible,ready,bytes,...metrics}); save(rows); }
      if(mode==="shots"){
        await page.evaluate(async()=>{
          const s=App.sess;
          await (await import("/js/play.js")).views();
          s.act("lob","splash"); s.act("opt",1);s.act("start");
        });
        await page.waitForTimeout(4100);
        for(const [width,height] of [[375,553],[390,760],[844,390]]) {
          await page.setViewportSize({width,height}); await page.waitForTimeout(350);
          await page.screenshot({path:dir+"/splash"+width+".png"});
        }
      }
      if(mode==="frames" || mode==="soak") await games(page,cd,rows,audio);
      await page.close();
    }
  } finally { await browser.close(); }
}
if (mode==="hits") await hits();
else if (mode==="wire") await wire();
else if (mode==="balance") await balance();
else if (mode==="report") report();
else await browserTest().finally(()=>server.close());

async function games(page,cd,rows,audio) {
  const keys=Object.keys(GAMES), soak=mode==="soak", start=Date.now();
  await page.evaluate(async()=>{
    const s=App.sess;
    await (await import("/js/play.js")).views();
    s.T.S.mode="room";
    while(s.T.S.players.length<6) s.T.addPlayer("sample"+s.T.S.players.length,"測試"+s.T.S.players.length,[0,0],1);
    window.draws=0;
    if(stage.ok) {
      const draw=stage.r.render.bind(stage.r);
      stage.r.render=(...args)=>{draws++;return draw(...args)};
    }
  });
  const ms=+(process.env.MS || (soak ? Math.ceil(10800000/110) : 1100));
  for(let i=0;i<(soak?110:keys.length);i++){
    const k=keys[i%keys.length];
    const row=await page.evaluate(async({k,ms})=>{
      const s=App.sess;
      s.act("menu"); s.act("lob",k); s.act("start");
      if(s.S.game!==k) throw Error(k+" 無法開局");
      if(s.S.g.ph==="ready") s.act("go");
      if(s.S.g.ph==="count") {
        const {GAMES}=await import("/shared/games.js");
        GAMES[k].tick(s.T,s.T.S.g); s.changed();
      }
      const phase=s.S.g.ph;
      tasks.length=0;
      await new Promise(r=>setTimeout(r,350));
      const t=performance.now(), d=draws;
      let n=0;
      await new Promise(ok=>requestAnimationFrame(function frame(){
        n++; if(performance.now()-t<ms) requestAnimationFrame(frame); else ok();
      }));
      const elapsed=performance.now()-t;
      return {k,phase,elapsed,fps:+(1000*n/elapsed).toFixed(1),stage:draws-d,long:tasks.filter(e=>e[0]>=t).length,heap:performance.memory.usedJSHeapSize};
    },{k,ms});
    row.background=await page.evaluate(async()=>{
      const s=App.sess, before=s.L.n, kind=s.L.kind;
      Object.defineProperty(document,"hidden",{configurable:true,value:true});
      document.dispatchEvent(new Event("visibilitychange"));
      const t=draws;
      await new Promise(ok=>setTimeout(ok,220));
      const result={kind,draws:draws-t,ticks:kind?s.L.n-before:0};
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
      s.act("menu");
      return result;
    });
    if(soak || i%10===0) {
      await page.waitForTimeout(900);
      await cd.send("HeapProfiler.collectGarbage");
      row.rest=await cd.send("Memory.getDOMCounters");
      row.rest.heap=(await cd.send("Runtime.getHeapUsage")).usedSize;
      row.rest.audio=audio.size;
      if(soak) for(const expression of ["window","document"]){
        const {result}=await cd.send("Runtime.evaluate",{expression,objectGroup:"count"});
        const {listeners}=await cd.send("DOMDebugger.getEventListeners",{objectId:result.objectId,depth:0});
        row.rest[expression]=listeners.length;
        await cd.send("Runtime.releaseObjectGroup",{objectGroup:"count"});
      }
      row.rest.resources=await page.evaluate(()=>{
        const materials=new Set();
        stage.s?.traverse(o=>{if(o.material) materials.add(o.material)});
        return {timers:timerCount(),materials:materials.size,gpu:stage.r?.info.memory,muted:localStorage.getItem("ht.mute")==="1"};
      });
    }
    row.seconds=(Date.now()-start)/1000; rows.push(row); save(rows); console.log(i,k,row.phase,row.fps);
  }
  console.log("seconds",(Date.now()-start)/1000);
}

async function balance() {
  const A=await import("../shared/arena.js");
  const results=[];
  for(const path of [process.env.BASE,".."].filter(Boolean)) {
    const game=await import(path+"/shared/splash.js");
    let sweeps=0,secs=0;
    const trials=+(process.env.TRIALS||400);
    for(let i=0;i<trials;i++) {
      let seed=Math.imul(17971+i,0x9e3779b1);
      Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
      const deck=A.FK.slice(), list=A.FK.map((_,j)=>({id:"p"+j,f:deck.splice(Math.floor(Math.random()*deck.length),1)[0],tm:j%2}));
      const w=game.newSplash(list,true,i%game.MAPS.length);
      let n=0;
      while(!game.done(w)){
        if(++n>=18000) throw Error("未結算");
        for(const p of list) if(p!==list[i%4] || n%5) game.bot(w,p.id,1/30,.5);
        game.step(w,1/30); w.ev.length=0;
      }
      if(w.sc[0]!==w.sc[1] && Math.max(...w.sc)>=3*Math.min(...w.sc)) sweeps++;
      secs+=n/30;
    }
    results.push({path,trials,sweeps,percent:100*sweeps/trials,mean:secs/trials});
    console.log(results.at(-1));save(results);
  }
  if(results.at(-1).percent>=45) process.exitCode=1;
}

// 六人桌一分鐘，計單機 JSON 淨量。以有序重傳模擬 WebSocket，掉包多等一個來回。
async function wire() {
  const {Table,freshState}=await import("../shared/engine.js");
  const live=await import("../shared/live.js");
  const {registerHooks}=await import("node:module");
  registerHooks({resolve:(s,c,next)=>s==="cloudflare:workers" ?
    {url:"data:text/javascript,export class DurableObject{}",shortCircuit:true}:next(s,c)});
  const {Room}=await import("../worker/index.js");
  const rows=[], base=1800000000000;
  let now=base; Date.now=()=>now;
  for(const k of Object.keys(GAMES)) {
    let seed=7201,net=82,up=0,down=0,full=0,last=0,loss=0,ack=[],frames=0,ages=[],stalls=0;
    Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    const r=()=> (net=Math.imul(net,1664525)+1013904223>>>0)/4294967296;
    function delay() {const drop=r()<.05; loss+=+drop;return 150+200*r()+(drop?500:0);}
    const size=m=>Buffer.byteLength(JSON.stringify(m));
    const T=new Table(freshState("room")), id="player000000";
    for(let j=0;j<6;j++) T.addPlayer("player00000"+j,"客人"+j,[0,0,1,3,2,0,0,0],true);
    T.S.host=id;
    const socket=(delta,fast=false)=>({
      deserializeAttachment:()=>({id,delta,fast}),
      send(text){this.text=text}
    });
    const old=socket(false), legacy=socket(true), phone=socket(true,true), late=socket(true,true);
    let decoded, joined;
    const room=Object.assign(Object.create(Room.prototype),{ctx:{getWebSockets:()=>frames<15?[old,legacy,phone]:[old,legacy,phone,late]}});
    const receive=(m,sent=now)=>{
      const bytes=size(m); full+=bytes;
      if(m.t==="w" && ["floor","splash","race2","brawl","tank","dodge","gun","sumo"].includes(m.k)){
        room.cast(m);
        assert.equal(old.text,JSON.stringify(m));
        assert.equal(legacy.text,["floor","splash","race2"].includes(m.k)?phone.text:old.text);
        const packet=JSON.parse(phone.text);
        if(packet.base!==undefined) assert.equal(live.expandFrame(packet,null),null);
        decoded=live.expandFrame(packet,decoded);
        const expected=JSON.parse(old.text);
        assert.deepEqual(decoded,expected);
        if(late.text){
          joined=live.expandFrame(JSON.parse(late.text),joined);
          assert.deepEqual(joined,expected);
        }
        down+=Buffer.byteLength(phone.text);
      } else down+=bytes;
      if(m.t==="w") frames++;
      const arrival=Math.max(last,sent+delay());
      if(m.t==="w" && last && arrival-last>150) stalls++;
      ages.push(arrival-sent);
      last=arrival;
    };
    const state=()=>receive({t:"s",now,tv:0,fans:{n:0,top:[]},S:T.viewFor(id)});
    const L=new live.Live(T,receive,()=>{state();L.sync()});
    const act=T.act.bind(T);
    T.act=(p,a,x,rnd)=>{
      if(p===id) up+=size({t:"a",a,x:x??null,r:rnd});
      return act(p,a,x,rnd);
    };
    now=base;
    T.act(id,"lob",k); T.act(id,"start"); state();
    if(!T.S.g) throw Error(k);
    for(let i=1;i<=1800;i++){
      now=base+Math.round(i*1000/30);
      const g=T.S.g;
      if(!g) break;
      if(i%150===0){
        up+=size({t:"ping",c:now});
        const send=now+delay();
        receive({t:"pong",c:now,now:Math.round(send)},send);
        ack.push(last-now);
      }
      if(g.ph==="end" && i%90===0) {for(const p of T.ids) T.act(p,"next",null,g.r);state();}
      else if(g.ph==="ready" && i%30===0 && T.act(id,"go",null,g.r)) state();
      else if(T.dueAt()<=now && T.pump()) state();
      L.sync();
      if(L.kind && !L.pre && i%3===0){
        const m={t:"l",k:"i",n:i,x:1,y:0,rd:L.w.rd,r:T.S.g.r};
        if(L.kind==="snake") Object.assign(m,{a:0,X:Math.round(L.w.s[id].x),Y:Math.round(L.w.s[id].y),h:0});
        if(["sumo","tug","shout"].includes(L.kind)) m.k=L.kind==="sumo"?"d":"n";
        up+=size(m);
      }
      if(L.kind) L.loop();
    }
    L.stop();
    if(GAMES[k].live) assert.ok(frames,k);
    rows.push({k,up,down,full,frames,loss,p95Ping:percentile(ack),p95Delivery:percentile(ages),stalls,phase:T.S.g?.ph});
    save(rows);
  }
  console.table(rows.sort((a,b)=>b.full-a.full).slice(0,8));
}

function percentile(a){return Math.round(a.sort((x,y)=>x-y)[Math.ceil(a.length*.95)-1]);}
async function hits(){
  const {duel}=await import("./net.mjs"), rows=[];
  for(const gun of [undefined,0]){
    for(const loss of [0,.05]){
      let seed=553, misses=0;
      const r=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
      const transit=()=>150+200*r()+(r()<loss?500:0);
      const times=[];
      for(let seed=1;seed<=8;seed++){
        const o=duel({seed,gun,transit,secs:90});
        misses+=o.far*o.hits;
        times.push(...o.times);
      }
      rows.push({k:gun===undefined?"brawl":"gun",loss,n:times.length,far:misses,p95:percentile(times)});
    }
  }
  console.table(rows); save(rows);
  assert.ok(rows.every(o=>o.n>0 && !o.far));
}

// OUT 下放兩組 frames.json 與 wire.json，依修改前的慢幀排序。
function report(){
  const read=path=>JSON.parse(readFileSync(resolve(dir,path+".json"),"utf8"));
  const old=read(process.env.OLD || "original/frames"), next=read(process.env.NEW || "metal/frames"), net=read("wire");
  const table=[["款式","名稱","抽樣階段前","後","rAF每秒前","後","長任務前","後","JS堆MB前","後","桌面重畫前","後","模擬隱藏計算前","後","每分鐘上行B估","原下行B","新下行B","節省%","傳遞P95毫秒","即時快照數"]];
  for(const a of old.slice().sort((a,b)=>a.fps-b.fps)){
    const b=next.find(x=>x.k===a.k),w=net.find(x=>x.k===a.k);
    assert.ok(b && w,a.k);
    table.push([a.k,GAMES[a.k].n,a.phase,b.phase,a.fps,b.fps,a.long,b.long,(a.heap/1e6).toFixed(1),(b.heap/1e6).toFixed(1),
      a.stage,b.stage,a.background?.ticks,b.background?.ticks,w.up,w.full,w.down,(100-100*w.down/w.full).toFixed(1),w.p95Delivery,w.frames]);
  }
  assert.equal(table.length,56);
  writeFileSync(resolve(dir,"compare.tsv"),table.map(row=>row.join("\t")).join("\n")+"\n");
  console.log(table.slice(0,11).map(row=>row.join("\t")).join("\n"));
}
