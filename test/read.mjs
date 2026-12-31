// nice node test/read.mjs [遊戲代號...]，本機需有 Playwright
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

import { NOBOT } from "../shared/engine.js";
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
const port=Number(process.env.PORT || 18256);
assert.ok(port>=8090);
await new Promise(resolve => server.listen(port,"127.0.0.1",resolve));
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({executablePath:bin,args:["--mute-audio","--disable-webgl"]});
const sizes = [[360,640],[844,390],[375,553],[390,760]];
// 固定種子下的操作步數，指認和揭曉另依階段停下。
// 心電感應已下架，不再開新局。
const points = {letter:52,sneak:24,liar:14,soup:121,deep:2,gate:5,king:43,raid:300,gossip:100,know:5,minor:9,spy:100,bottle:3,haunt:150,likely:10,never:19};
const keys = process.argv.slice(2);
try {
  for (const k of keys.length ? keys : Object.keys(points)) {
    const page = await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:360,height:640},serviceWorkers:"block",reducedMotion:process.env.REDUCE?"reduce":"no-preference"});
    const log = [];
    page.on("pageerror",e=>log.push({error:String(e)}));
    try {
      await page.route("**/*", r=>r.request().url().startsWith(origin+"/") ? r.continue() : r.abort());
      await page.addInitScript(()=>localStorage.setItem("ht.mute","1"));
      await page.goto(origin+"/?guest=小東");
      await page.getByText("跟電腦練",{exact:true}).first().click({timeout:5000});
      await page.waitForFunction(() => window.App?.sess?.mode === "solo");
      const info = await page.evaluate(async ([k,room,steps])=>{
        const {cast} = await import("/shared/look.js");
        const real = App.sess;
        ["鹹酥雞加辣","小芳","老王","小林","阿珠","隔壁桌的阿強"].forEach((name,i)=>real.T.addPlayer("guest"+i,name,cast(i+3),1));
        if(room) real.T.S.mode = "room";
        if(k==="spy") real.T.S.players.length=8;
        real.changed();
        if(real.T.ids.length!==(k==="spy"?8:10)) throw Error("人數");
        let clock = Date.now(), seed, n;
        const base = clock;
        Date.now=()=>clock;
        function run(s,limit) {
          const {T,L}=s, S=T.S;
          const random = Math.random;
          Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
          try {
            if(!S.game){
              seed=23129; clock=base; n=0;
              T.rnd=m=>Math.floor(Math.random()*m);
              clearTimeout(s.tm);
              s.plan=()=>{clearInterval(L.tm); T.dueAt()};
              s.act("lob",k); s.act("start");
              if(S.game!==k) throw Error("未開局");
            }
            const player=T.P(s.me);
            if(["gossip","letter","spy"].includes(k)){
              const g=S.g;
              for(const id of T.ids) delete T.P(id).bot;
              if(k==="spy"){
                for(const id of T.ids) T.act(id,"seen",null,g.r);
                for(const id of T.ids) T.act(id,"said","下班經過市場看得到",g.r);
              } else if(k==="letter"){
                for(const [i,id] of T.ids.entries()) T.act(id,"text","下班一起吃飯"+i,g.r);
                s.me=T.ids.find(id=>!g.box[0][2].includes(id));
                T.drink([s.me],1,"壞了規矩");
              } else {
                for(const id of T.ids) T.act(id,"pick",0,g.r);
                if(g.sealed){clock=g.due;T.pump();}
              }
              s.changed();
              return {n,ph:g.ph,time:clock-base};
            }
            while(n<limit && S.g.ph!=="end"){
              n++;
              const g=S.g;
              if(k==="king" && g.ph==="king"){ s.me=g.t; break; }
              if(k==="bottle" && g.ph==="choose"){ s.me=g.t; break; }
              if(k==="sneak"){
                if(g.ph==="vote") break;
                if(g.peek){
                  for(const id of T.ids) T.act(id,"hold",null,g.r);
                  clock=g.due;
                  T.pump();
                }else if(g.wine){
                  const thief=T.ids.find(i=>T.viewFor(i).g.progress!=null);
                  T.act(thief,"lift",null,g.r);
                  clock+=2000;
                  T.act(thief,"hold",null,g.r);
                }else{clock=g.due;T.pump();}
                continue;
              }
              if(k==="deep"){
                if(n===1) s.act("next");
                if(n===2) T.act(T.next(s.me),"stay",null,g.r);
                s.changed();
                continue;
              }
              player.bot=1;
              if(L.kind && !L.pre){
                clock+=33; L.loop();
              } else {
                const at=T.dueAt();
                if(isFinite(at)){
                  clock=Math.min(clock+3000,Math.max(at,clock));
                  if(T.pump()) s.changed();
                } else {
                  const act={ready:"go",set:"light",talk:"tovote",out:"more",show:"more"}[g.ph];
                  if(!act) throw Error("停在 "+g.ph);
                  s.act(act);
                }
              }
              delete player.bot;
              clearInterval(L.tm);
              if(k==="raid" && S.g.ph==="ask") break;
              if(k==="sneak" && S.g.ph==="vote") break;
              if(k==="gossip" && S.g.ph==="name" && S.g.i===4) break;
              if(k==="spy" && S.g.ph==="vote") break;
              if(k==="haunt" && S.g.ph==="show" && Object.values(S.g.pk).some(x=>x!==S.g.ok)) break;
            }
            if(["likely","never","haunt"].includes(k)) clock+=5000;
            s.changed();
            return {n,ph:S.g.ph,time:clock-base};
          } finally { Math.random=random; }
        }
        return run(real,steps);
      },[k,NOBOT.includes(k),points[k]]);
      {
        const state=info;
        await page.waitForFunction(()=>!document.body.innerText.includes("遊戲載入中"));
        await page.waitForTimeout(["never","likely"].includes(k) ? 3100 : 650);
        if(["letter","king"].includes(k)){
          await page.waitForTimeout(1250);
          await page.screenshot({path:dir+"/"+k+"-notice.jpg",quality:85});
          if(k==="king"){
            const tasks=page.locator(".htTasks button");
            assert.equal(await tasks.count(),3);
            await tasks.first().tap();
            await page.waitForSelector(".kingNumbers",{timeout:2500});
          }
        }
        if (await page.evaluate(() => App.sess.S.g.ph !== "end")) assert.equal(await page.locator(".sip").count(),0,k+" 主動閱讀時不可遮擋");
        else for (const _ of [1, 2]) if (await page.locator(".sip .lk").count()) { await page.locator(".sip .lk").first().click(); await page.waitForTimeout(250); }
        if(k==="raid") assert.equal(await page.locator(".rbt button").count(),2);
        if(k==="haunt") assert.ok(await page.locator(".missNames").count());
        if(k==="never") {
          assert.match(await page.locator("body").innerText(),/10 人作答，\d+ 人做過/);
          assert.equal(await page.locator(".flp>div").count(),0);
          assert.deepEqual(await page.evaluate(()=>Object.keys(App.sess.S.g.v)),[]);
        }
        if(k==="spy"){
          assert.equal(await page.locator(".undb button").count(),8);
          assert.equal(await page.locator(".undb button:enabled").count(),7);
        }
        for(const [width,height] of sizes){
          await page.setViewportSize({width,height});
          await page.emulateMedia({reducedMotion:width===375 || process.env.REDUCE ? "reduce" : "no-preference"});
          await page.waitForTimeout(width===390 ? 600 : 160);
          const file=k+"-"+width+".jpg";
          await page.screenshot({path:dir+"/"+file,quality:83});
          const audit=await page.evaluate(()=>{
            const visible=b=>{const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
            const buttons=[...document.querySelectorAll("button:enabled,[role=button][tabindex]")].filter(b=>b.offsetWidth);
            const hidden=buttons.filter(b=>!visible(b));
            const blocked=[];
            const pinned=hidden.filter(b=>b.closest(".advance,.readyDock,.talkNext,.foot")).map(b=>b.innerText);
            const overflow=document.documentElement.scrollWidth>innerWidth;
            for(const b of hidden){
              b.scrollIntoView({block:"center",behavior:"instant"});
              if(!visible(b)) blocked.push(b.innerText||b.ariaLabel);
            }
            const tails=[];
            for(const el of document.querySelectorAll(".pan,.col,.rank,.list")){
              if(el.scrollHeight<=el.clientHeight || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
              el.scrollTop=el.scrollHeight;
              const last=[...el.querySelectorAll("button,li,p,div")].reverse().find(b=>b.offsetWidth && !b.closest(".foot"));
              if(last && !visible(last)) tails.push(last.className);
              el.scrollTop=0;
            }
            const list=document.querySelector(".undb");
            return {pinned,overflow,list:list && [list.scrollHeight,list.clientHeight],hidden:hidden.map(b=>b.innerText),buttons:buttons.length,blocked,tails,text:document.body.innerText.slice(0,400)};
          });
          log.push({file,...state,...audit});
          assert.deepEqual(audit.pinned,[],file);
          assert.equal(audit.overflow,false,file);
          if(k==="spy" && width===844) assert.equal(audit.list[0],audit.list[1]);
          if(["know","raid","spy","sneak","king","bottle"].includes(k)) assert.deepEqual(audit.hidden,[],file);
        }
      }
      if(k==="bottle") assert.equal(await page.locator(".sixSpin .pk button").count(),2);
      if(k==="king") assert.equal(await page.locator(".kingNumbers button").count(),9);
      if(k==="letter"){
        assert.equal(info.ph,"read");
        await page.waitForSelector(".roundDue");
        const phase=await page.evaluate(()=>App.sess.S.g.r);
        await page.locator(".sixNames.vote button").first().click();
        await page.waitForSelector(".sixPick");
        assert.match(await page.locator(".roundDue").innerText(),/一口/);
        await page.locator(".roundDue").click();
        await page.waitForSelector(".paid");
        assert.equal(await page.evaluate(()=>App.sess.S.g.r),phase);
        assert.equal(await page.locator(".sip").count(),0);
      }
      if(k==="gossip"){
        assert.equal(info.ph,"guess");
        assert.equal(await page.locator(".sixVerdict").count(),0);
        assert.equal(await page.locator(".sixNames.guess button").count(),8);
        await page.locator(".sixNames.guess button").first().click();
        await page.waitForSelector(".sixPick");
        await page.evaluate(()=>{
          const s=App.sess,{T}=s,g=T.S.g;
          for(const id of T.ids) if(!(id in g.v)) T.act(id,"guess",T.next(id),g.r);
          s.changed();
        });
        await page.waitForSelector(".sixVerdict",{timeout:3000});
        assert.match(await page.locator(".sixVerdict .sipCall").innerText(),/喝一口/);
        await page.waitForTimeout(1800);
        for(const [width,height] of sizes){
          await page.setViewportSize({width,height});
          await page.waitForTimeout(150);
          await page.screenshot({path:dir+"/open-"+width+".jpg"});
        }
      }
      if(k==="sneak"){
        assert.equal(await page.locator(".rcd").count(),0);
        const choices=page.locator(".sixNames button");
        assert.equal(await choices.count(),9);
        const name=await choices.first().textContent();
        await choices.first().click();
        assert.equal(await choices.count(),0);
        assert((await page.locator(".sixWatch").innerText()).includes("你選了「"+name+"」"));
        assert.equal(await page.evaluate(()=>Object.hasOwn(App.sess.S.g.v,App.sess.me)),true);
        assert.equal(await page.evaluate(()=>App.sess.S.g.me),undefined);
      }
      if(k==="know") await reminders(page);
      console.log(k,log[log.length-1]?.ph,log.filter(x=>x.error).slice(0,2));
      if(log.length!==sizes.length || log.some(x=>x.error || x.blocked.length ||  x.text.includes("遊戲載入中"))) process.exitCode=1;
    } catch(e){console.log(k,String(e));process.exitCode=1}
    finally {writeFileSync(dir+"/"+k+".json",JSON.stringify(log,null,2));await page.close()}
  }
} finally {await browser.close();server.close()}

// 在同一題接收不同喝法，讀完才開杯。
async function reminders(page) {
  const send = (mine,n,dry=false)=>page.evaluate(([mine,n,dry])=>{
    const {T,me}=App.sess;
    const p=T.P(me);
    for(const id of T.ids) delete T.P(id).bot;
    p.dry=dry;
    if(mine && !dry && n===1) p.sips=7;
    T.drink([mine ? me : T.ids.find(i=>i!==me)],n,"壞了規矩");
    App.sess.changed();
  },[mine,n,dry]);
  page.setDefaultTimeout(5000);
  await send(false,1);
  await page.waitForSelector(".sipLine:not(.due)");
  assert.equal(await page.locator(".sip").count(),0);
  await page.screenshot({path:dir+"/other.jpg"});
  await send(true,1);
  const due=page.locator(".roundDue");
  await due.waitFor();
  await send(true,2);
  await page.waitForTimeout(700);
  assert.equal(await page.locator(".sip").count(),0);
  assert.equal(await page.evaluate(()=>App.sess.T.P(App.sess.me).sips),9);
  await page.screenshot({path:dir+"/mine.jpg"});
  await due.focus();
  await page.keyboard.press("Space");
  await page.waitForSelector(".paid [aria-label='喝滿八口，先喝水']");
  await page.locator(".paid button").click();
  await due.click();
  await page.waitForSelector(".paid small");
  await due.waitFor();
  assert.match(await due.innerText(),/一口/);
  await due.click();
  await send(true,1,true);
  await due.waitFor();
  assert.match(await due.innerText(),/飲料一口/);
  console.log("他人、本人、喝水、減量、飲料 通過");
}
