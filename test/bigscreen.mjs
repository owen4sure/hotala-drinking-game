// ALL=1 加觀眾和單機，SMALL=1 檢查小螢幕，OUT 指定截圖目錄
// nice node test/bigscreen.mjs [遊戲代號...]，本機需有 Playwright
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

import { GAMES } from "../shared/games.js";
import { chromium, bin } from "./lib/browser.mjs";
const dir = process.env.OUT || mkdtempSync(tmpdir() + "/hotala-");
mkdirSync(dir, { recursive:true });
const server = createServer(async (req,res) => {
  const path = new URL(req.url,"http://localhost").pathname;
  if (!/^\/(?:$|index\.html$|(?:js|css|shared|assets|vendor|icons)\/|manifest\.webmanifest$)/.test(path)) return res.writeHead(404).end();
  try {
    const body = await readFile("." + (path === "/" ? "/index.html" : path));
    res.setHeader("Content-Type", ({js:"text/javascript",css:"text/css",html:"text/html",svg:"image/svg+xml",woff2:"font/woff2"})[path==="/"?"html":path.split(".").pop()] || "application/octet-stream");
    res.end(body);
  } catch { res.writeHead(404).end(); }
});
const port=Number(process.env.PORT || 19277);
assert.ok(port>=8090);
await new Promise(resolve => server.listen(port,"127.0.0.1",resolve));
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({executablePath:bin,args:["--mute-audio","--disable-webgl"]});
const keys = process.argv.slice(2);
const all = process.env.ALL || process.env.SMALL;
const log = [], errors = [];
console.log(dir);
try {
  const page = await browser.newPage({serviceWorkers:"block", reducedMotion:"reduce",viewport:{width:390,height:760}});
  let file = "home";
  page.on("console",m=>{if(m.text().startsWith("畫面出錯")) errors.push([file,m.text()]);});
  page.on("pageerror",e=>errors.push([file,e.stack]));
  await page.route("**/*",r=>r.request().url().startsWith(origin+"/") ? r.continue() : r.abort());
  await page.addInitScript(()=>localStorage.setItem("ht.mute","1"));
  await page.goto(origin+"/?guest=小東");
  await page.getByText("跟電腦練",{exact:true}).first().click({timeout:5000});
  await page.waitForFunction(()=>window.App?.sess?.mode==="solo");
  await page.evaluate(async ()=>{
    const {cast}=await import("/shared/look.js");
    const {GAMES}=await import("/shared/games.js");
    const s=App.sess;
    clearTimeout(s.tm);
    ["鹹酥雞加辣","小芳","老王","小林","阿珠","隔壁桌的阿強"].forEach((name,i)=>s.T.addPlayer("guest"+i,name,cast(i+3),1));
    const initial=JSON.stringify(s.T.S), base=Date.now();
    let now=base, shots;
    Date.now=()=>now;
    s.plan=s.act=s.live=s.send=()=>{};
    s.fans={top:[]};
    window.simulate=(k,local)=>{
      now=base;
      const data=JSON.parse(initial);
      const {max,passMax,localMax}=GAMES[k];
      data.players.length=Math.min(data.players.length,max||12,local?passMax||localMax||12:12);
      data.mode=local?"local":"room";
      data.code="TEST";
      const real=new s.constructor(local?"local":"solo",[],data);
      clearTimeout(real.tm);
      const {T,L}=real, S=T.S;
      real.keep=()=>{};
      real.plan=()=>{clearInterval(L.tm);T.dueAt()};
      let seed=23129, frame, pos={}, random=Math.random;
      real.on("w",m=>frame=m);
      real.on("pos",m=>pos[m.p]=m);
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      T.rnd=m=>Math.floor(Math.random()*m);
      shots={};
      function save(ph){
        real.sel();
        const me=local?real.me:"tv", view=T.viewFor(me);
        const secret=[];
        if(S.g && ph==="end") view.players.forEach(p=>delete p.bot);
        if(!local && S.g && ph!=="end"){
          const fields={gossip:["Q","to","sp"],sheep:["h","bad","fib","mine"],never:["a","ct","my"],minor:["fst","my"],chain:["books","see"],react:["R","seq","yes"],spy:["word","w","spy"],draw:["word","w2","rooms","options","choice"],liar:["d"],far:["a"],fib:["a","f"],stroke:["word"],soup:["bt"],wave:["tg"],sneak:["card0","mid0","card","mid","log"],sign:["K","W","D","X","O","M"],quip:["D"],king:["deck"],mine:["bad"]};
          if(k==="brow" && ph==="play" && view.g.q.length>S.g.hit.length)throw Error("額頭題目");
          if(k==="cipher" && view.g.key.some((x,i)=>x!=null && !(i in S.g.op)))throw Error("暗號底牌");
          if(k==="shrimp"){
            if(view.g.rk) throw Error("提前公開名次");
            if(ph==="bet" && (view.g.bets || view.g.tr || Object.values(view.g.v).some(x=>x!==1))) throw Error("押注未保密");
            if(ph==="race" && JSON.stringify(view.g.bets)!==JSON.stringify(S.g.bets)) throw Error("起跑後押注不符");
          }
          if(k==="haunt" && ph==="ask" && view.g.ok!=null)throw Error("追逐答案");
          if(k==="raid" && ph==="ask" && view.g.mv!==S.g.mv)throw Error("酒桶招式");
          if(k==="letter" && view.g.box.some(([id],i)=>id && !(ph==="show" && i===S.g.i)))throw Error("匿名信作者");
          if(k==="draw" && ph==="draw") secret.push(...S.g.rooms.map(r=>r.word));
          if(k==="draw" && ph==="recap" && view.g.word!==S.g.recap[0][1]) throw Error("回顧答案不符");
          for(const f of fields[k]||[]){
            if(k==="draw" && ph==="recap" && f==="word") continue;
            if(view.g[f]!=null && (f!=="d" || Object.keys(view.g[f]).length)) throw Error(k+" 公開 "+f);
            if(["w","word","w2","bt","a","f"].includes(f) && !(k==="fib" && ph==="vote")) secret.push(...[S.g[f]].flat().filter(x=>typeof x==="string"&&x.length>=2));
          }
        }
        shots[ph]=JSON.parse(JSON.stringify({me,view,now,frame,pos,secret,ink:real.ink||[]}));
      }
      try {
        real.act("lob",k);
        save("intro");
        real.act("start");
        if(S.game!==k) throw Error("未開局 "+k);
        for(let i=0;i<9000;i++){
          const g=S.g, ph=g.ph;
          if(!shots[ph]) {
            if(L.pre) {now+=33; L.loop();}
            save(ph);
          }
          if(ph==="end") break;
          if(k==="brawl" && ph==="ready"){
            real.act("go");
            if(S.g.ph!=="count") throw Error("亂鬥未進倒數");
            continue;
          }
          if(k==="deep"){ real.act("ask");save(ph);break; }
          if(k==="brawl" && ph==="play" && !L.played.has(S.host))
            L.msg(S.host,{k:"i",r:g.r,rd:L.w.rd,n:1,x:1,y:0});
          if(k==="timer" && ph==="play" && !(S.host in g.v)) real.act("score",1);
          T.P(S.host).bot=1;
          if(L.kind && !L.pre){
            now+=33; L.loop();
          } else if(k==="snake" && ph==="count"){
            now=g.countEnd || g.due;
            if(!T.pump() || S.g.ph!=="play") throw Error("酒蟲倒數未開打");
            real.changed();
          } else {
            const at=Math.min(T.dueAt(),real.paintBot?.() ?? Infinity);
            if(k==="draw" && ph==="draw" && real.ink?.length>shots.draw.ink.length)save(ph);
            if(isFinite(at)){
              now=Math.min(now+3000,Math.max(at,now)); real.paintBot?.();
              if(T.pump()) real.changed();
            } else {
              now+=2200; const act={recap:"more",read:"serve",ask:"give",ready:"go",set:"light",talk:"tovote",out:"more",show:"more"}[ph];
              if(!act) throw Error(k+" 卡在 "+ph);
              real.act(act);
            }
          }
          delete T.P(S.host).bot;
          clearInterval(L.tm);
          if(ph==="play" && S.g.ph===ph && i===(L.kind?100:2)){
            real.ghosts();save(ph);
          }
        }
        if(k!=="deep" && !shots.end) throw Error(k+" 未結算 "+S.g.ph);
        return Object.keys(shots);
      } finally { Math.random=random; real.close(); }
    };
    window.present=(role,ph)=>{
      const x=shots[ph];
      now=x.now+(ph==="end"?5000:ph==="pal"?2450:0);
      Object.assign(s,{mode:role==="local"?"local":"room",screen:role!=="local",fan:role==="fan",me:x.me,S:x.view,ink:x.ink,code:x.view.code});
      App.ack=null; App.sip=null; App.up();
      window.framesIn=()=>{
        if(x.frame) s.emit("w",x.frame);
        for(const m of Object.values(x.pos)) s.emit("pos",m);
      };
      return x.secret;
    };
    window.freezeBrawl=()=>{
      const {frame,now:end}=shots.end;
      if(frame.k!=="brawl" || frame.l!==0) throw Error("缺少零秒終幀");
      now=frame.at;
      s.emit("w",frame);
      return end-now;
    };
  });
  await page.setViewportSize({width:1280,height:720});
  await page.evaluate(()=>{
    const s=App.sess;
    Object.assign(s,{mode:"room",screen:true,fan:false,me:"tv",S:{...s.T.viewFor("tv"),mode:"room",code:"TEST"},code:"TEST"});
    App.up();
  });
  await page.locator(".tvp .tvh").waitFor({timeout:2500});
  assert.match(await page.locator(".tvp").innerText(),/挑遊戲/);
  if(process.env.OUT && !process.env.SMALL) await page.screenshot({path:dir+"/lobby.jpg"});
  if(all){
    await page.evaluate(()=>{
      App.sess.fan=true;
      App.sess.send=m=>{window.pick=m};
      App.up();
    });
    for(const [width,height] of [[360,640],[375,553],[390,760],[844,390]]){
      await page.setViewportSize({width,height});
      await page.locator(".fanb .b").click({timeout:2500});
      const choices=page.locator(".fgx button");
      await choices.last().waitFor({timeout:2000});
      assert.equal(await choices.count(),10);
      for(const button of await choices.all())await button.click({trial:true,timeout:2000});
      await choices.last().click({timeout:2000});
      assert.equal(await page.evaluate(()=>window.pick.t),"pick");
    }
  }
  const sizes=process.env.SMALL?{fan:[[360,640],[375,553]],local:[[360,640],[375,553],[844,390]]}:all?{tv:[[1280,720],[1920,1080]],fan:[[390,760],[844,390]],local:[[390,760]]}:{tv:[[1280,720]]};
  for(const k of keys.length?keys:Object.keys(GAMES)){
    for(const local of all && !GAMES[k].phones?[false,true]:[false]){
      try {
        const phases=await page.evaluate(([k,l])=>simulate(k,l),[k,local]);
        console.log(k,local?"local":"room",phases.join(" "));

        for(const ph of phases) for(const [role,views] of Object.entries(sizes)){
          if((role==="local")!==local) continue;
          file=[k,role,ph].join("-");
          if(ph==="end" && (local||!all||process.env.SMALL)){
            await page.evaluate(()=>present("tv","intro"));
            await page.locator(".broadcastIntro").waitFor({timeout:2500});
          }
          const secret=await page.evaluate(([r,p])=>present(r,p),[role,ph]);
          for(const [width,height] of views){
            await page.setViewportSize({width,height});
            if(local){
              if(GAMES[k].score && ph==="play"){
                await page.evaluate(()=>present("tv","intro"));
                await page.locator(".tvp").waitFor({timeout:2000});
              }
              await page.evaluate(p=>present("local",p),ph);
            }
            await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
            await page.getByText("遊戲載入中",{exact:true}).waitFor({state:"hidden",timeout:5000});
            await page.evaluate(()=>framesIn());
            await page.waitForTimeout(ph==="count"?310:45);
            const snap=async label=>{
              file=[k,role,label,width].join("-")+".jpg";
              const result=await page.evaluate(()=>{
                const small=[],outside=[],clipped=[];
                const root=document.querySelector("#app");
                const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
                while(walk.nextNode()){
                  const node=walk.currentNode,e=node.parentElement;
                  if(!node.textContent.trim()||e.closest("#roundNotice,svg,.sr,.sr-only"))continue;
                  const r=document.createRange(); r.selectNodeContents(node);
                  const b=r.getBoundingClientRect();
                  if(!b.width||!b.height || !e.getClientRects().length)continue;
                  let size=parseFloat(getComputedStyle(e).fontSize);
                  for(let p=e;p;p=p.parentElement)size*=parseFloat(getComputedStyle(p).zoom)||1;
                  if(size<23.99)small.push([node.textContent.slice(0,15),size,e.tagName,e.className,e.parentElement.className,e.parentElement.parentElement.className]);
                  if(b.left< -2||b.right>innerWidth+2||b.top< -2||b.bottom>innerHeight+2)outside.push(node.textContent.slice(0,15));
                }
                for(const el of root.querySelectorAll(".readTV,.readTV .readResult,.tvp,.tvp .pan,.tvp .books,.tvp .two2,.tva .arc")){
                  if(el.scrollHeight>el.clientHeight+4 || el.scrollWidth>el.clientWidth+4)clipped.push([el.className,el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
                }
                return {text:root.innerText,small,outside,clipped};
              });
              log.push({file,...result});
              if(result.clipped.length)errors.push([file,"裁切",result.clipped]);
              if(ph==="intro"&&!result.text.includes(GAMES[k].n))errors.push([file,"沒有遊戲標題"]);
              if(result.text.includes("遊戲載入中"))errors.push([file,"尚未載入"]);
              if(!result.text.trim()&&!await page.locator(".arc canvas").count())errors.push([file,"空白"]);
              if(secret.some(x=>result.text.includes(x)))errors.push([file,"秘密"]);
              if(role==="tv"&&(result.small.length||result.outside.length))errors.push([file,result.small,result.outside]);
              if(process.env.SMALL){
                const blocked=await page.evaluate(()=>{
                  const bad=[];
                  for(const el of document.querySelectorAll("button:enabled")){
                    if(!el.offsetWidth || getComputedStyle(el).pointerEvents==="none")continue;
                    const hit=()=>{
                      const b=el.getBoundingClientRect();
                      return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
                    };
                    if(hit())continue;
                    el.scrollIntoView({block:"center",behavior:"instant"});
                    if(!hit())bad.push(el.innerText||el.ariaLabel);
                  }
                  return bad;
                });
                if(blocked.length) errors.push([file,"按不到",blocked]);
              }
              if(process.env.OUT && !process.env.SMALL)await page.screenshot({path:dir+"/"+file,quality:78});
            };
            if(role==="tv" && ph==="end")assert.equal(await page.locator(k==="timer"?".readTV .readResult":".tvp[data-round=end]").count(),1,k+" 未顯示結算");
            if(role==="fan")assert.equal(await page.locator(".fanb").count(),1);
            if(local && k==="spy" && ph==="word")assert.equal(await page.locator(".handOver").count(),1);
            if(local && ph==="pal")await page.locator(".pan .rvl").waitFor({state:"detached",timeout:1500});
            await snap(ph);
            if(local && GAMES[k].score && ph==="play"){
              await page.locator(".arc .b").first().click({timeout:1500});
              await page.waitForTimeout(200);
              await snap("playing");
            }
            if(local && await page.getByText("手機交給",{exact:true}).count()){
              if(await page.locator(".pan input,.pan textarea,.feltArt,.spyword").count())errors.push([file,"交接露出遊戲"]);

              await page.locator(".pan .b").last().click({timeout:1000});
              await page.waitForTimeout(60);
              await snap(ph+"-open");
              if(k==="spy"&&ph==="word"){
                assert.equal(await page.locator(".spyword.on").count(),1);
                await page.evaluate(()=>{
                  Object.defineProperty(document,"hidden",{configurable:true,value:true});
                  document.dispatchEvent(new Event("visibilitychange"));
                  delete document.hidden;
                  document.dispatchEvent(new Event("visibilitychange"));
                });
                await page.locator(".handOver").waitFor({timeout:1000});
                assert.equal(await page.locator(".spyword").count(),0);
              }
            }
          }
        }
      } catch(e){console.log(k,String(e));errors.push([k,String(e)]);}
    }
    writeFileSync(dir+"/log.json",JSON.stringify(log));
    writeFileSync(dir+"/errors.json",JSON.stringify(errors));
  }
  if(!process.env.SMALL && (!keys.length || keys.includes("brawl"))){
    await page.setViewportSize({width:1280,height:720});
    await page.evaluate(()=>{simulate("brawl",false);present("tv","play");});
    await page.locator(".tva canvas").waitFor({timeout:2500});
    await page.evaluate(()=>framesIn());
    await page.waitForTimeout(150);
    // 亂鬥由伺服器留住終幀兩秒，再交給結算。
    const hold=await page.evaluate(()=>freezeBrawl());
    assert(hold>=1950 && hold<=2100,"伺服器終幀 "+hold);
    const frame=()=>page.locator(".tva canvas").first().evaluate(el=>el.toDataURL());
    await page.waitForTimeout(100);
    const frozen=await frame();
    await page.waitForTimeout(1950);
    assert(await frame()===frozen,"時間到畫面還在動");
    assert.equal(await page.locator(".tvp[data-round=end]").count(),0,"結束太快");
    await page.evaluate(()=>present("tv","end"));
    await page.locator(".tvp[data-round=end]").waitFor({timeout:1500});
  }
  console.log(log.length,"畫面",errors.length,"異常",JSON.stringify(errors.slice(0,3)));
  assert.equal(errors.length,0);
} finally {await browser.close();server.close()}
