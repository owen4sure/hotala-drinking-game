// nice node test/study.mjs [遊戲代號...]，本機需有 Playwright
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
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
const port=Number(process.env.PORT || 8125);
assert.ok(port>=8090);
await new Promise(resolve => server.listen(port,"127.0.0.1",resolve));
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({executablePath:bin,args:["--mute-audio","--disable-webgl"]});
const sizes = [[360,640],[844,390],[375,553],[390,760]];
const phases = {stroke:"vote",draw:"draw",far:"bet",fib:"vote",shrimp:"call",brow:"recap",chain:"vote",quip:"vote",react:"res",sign:"draw",bomb:"run",cipher:"clue",likely:"pick",never:"end",minor:"swap"};
if (process.env.TOWER) phases.likely="pal";
if (process.env.FINISH) for (const k in phases) phases[k]="end";
const keys = process.argv.slice(2);
try {
  for (const k of keys.length ? keys : Object.keys(phases)) {
    const page = await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:360,height:640},serviceWorkers:"block",reducedMotion:"reduce"});
    const log = [];
    page.on("pageerror",e=>log.push({error:String(e)}));
    try {
      await page.route("**/*", r=>r.request().url().startsWith(origin+"/") ? r.continue() : r.abort());
      await page.addInitScript(()=>localStorage.setItem("ht.mute","1"));
      page.setDefaultTimeout(4000);
      await page.goto(origin+"/?guest=小東");
      await page.getByText("跟電腦練",{exact:true}).first().click({timeout:5000});
      // 沿用 second.mjs 的房間模擬，固定抽題與電腦行動。
      await page.waitForFunction(() => window.App?.sess?.mode === "solo");
      const info = await page.evaluate(async ([k,room,target,ready])=>{
        const {cast} = await import("/shared/look.js");
        const real = App.sess;
        ["鹹酥雞加辣","小芳","老王","小林","阿珠","隔壁桌的阿強"].forEach((name,i)=>real.T.addPlayer("guest"+i,name,cast(i+3),1));
        if(room) real.T.S.mode = "room";
        real.changed();
        if(real.T.ids.length!==10) throw Error("人數");
        let clock = Date.now(), seed, n;
        const base = clock;
        Date.now=()=>clock;

        function run(s) {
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
            while(n<9000 && S.g.ph!=="end" && (S.g.ph!==target || k==="draw" && S.g.log.length<3 || k==="bomb" && !S.g.last)){
              n++;
              const g=S.g;
              if(k==="fib" && g.ph==="write"){
                "滷肉飯 牛肉麵 乾麵 蛋餅 三杯雞 花生湯 米粉 魯蛋 炒飯 豆干".split(" ").forEach((x,i)=>T.act(T.ids[i],"text",x,g.r));
                T.pump(); s.changed(); continue;
              }
              player.bot=1;
              if(L.kind && !L.pre){
                clock+=33; L.loop();
              } else {
                const at=Math.min(T.dueAt(),s.paintBot());
                if(isFinite(at)){
                  clock=Math.min(clock+3000,Math.max(at,clock)); s.paintBot();
                  if(T.pump()) s.changed();
                } else {
                  const act={ready:"go",set:"light",talk:"tovote",out:"more",show:"more"}[g.ph];
                  if(!act) throw Error("停在 "+g.ph);
                  s.act(act);
                }
              }
              delete player.bot;
              clearInterval(L.tm);
            }
            if(S.g.ph==="pal") clock+=3000;
            if(S.g.ph==="end"){
              clock+=4000;
              if(ready){
                S.mode=s.mode="room";
                for(const p of S.players) delete p.bot;
              }
            }
            s.changed(); s.ghosts();
            return {n,ph:S.g.ph,time:clock-base};
          } finally { Math.random=random; }
        }
        return run(real);
      },[k,NOBOT.includes(k),phases[k],!!process.env.READY]);
      assert.equal(info.ph,phases[k]);
      await page.waitForTimeout(info.ph==="end"?3300:600);
      await page.evaluate(()=>document.querySelector(".sip .lk,.sip.dim")?.click());
      if(info.ph==="end" && ["sign","cipher"].includes(k)){
        const summary=page.locator(".roundLog summary");
        if(await summary.count()) await summary.tap();
      }
      for(const [width,height] of sizes){
        await page.setViewportSize({width,height});
        await page.waitForTimeout(280);
        await page.evaluate(()=>document.querySelector(".sip .lk,.sip.dim")?.click());
        await page.waitForTimeout(130);
        const file=k+"-"+width+".jpg";
        await page.screenshot({path:dir+"/"+file,quality:87});
        const audit=await page.evaluate(()=>{
          const visible=b=>{const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
          const buttons=[...document.querySelectorAll("button:enabled")].filter(b=>b.offsetWidth);
          const hidden=buttons.filter(b=>!visible(b));
          const blocked=[];
          const list=[...document.querySelectorAll(".pan,.rx.res,.br,.blr,.standings,.bookVote,.books,.verdict,.bookNext")];
          const cards=[...document.querySelectorAll(".samples button,.frow.bet button,.fb button,.shp button,.players button,.rxl li,.flp>div,.ipal button")];
          const clipped=cards.filter(b=>{
            const r=b.getBoundingClientRect();
            return [r.top+4,r.bottom-4].some(y=>!b.contains(document.elementFromPoint(r.x+r.width/2,y)));
          }).length;
          const extra=list.map(e=>[e.className,e.scrollHeight-e.clientHeight]);
          const covered=hidden.filter(b=>b.matches(".advance,.vt,.readyDock button,.br>.b,.sg .tray>.b,.advance button")).length;
          for(const b of hidden){
            b.scrollIntoView({block:"center",behavior:"instant"});
            if(!visible(b)) blocked.push(b.innerText||b.ariaLabel);
          }
          list.forEach(e=>e.scrollTop=0);
          return {blocked,covered,extra,cards:cards.length,clipped,hidden:hidden.length,text:document.body.innerText};
        });
        log.push({file,...info,...audit});
        if(audit.blocked.length+audit.covered) { console.error(file,audit.blocked,audit.covered);process.exitCode=1; }
        if(!process.env.TOWER && !process.env.FINISH && width===844 && ["stroke","far","fib","shrimp","chain","likely","react","never","sign"].includes(k)){
          assert.ok(audit.cards>=9,file);
          assert.equal(audit.clipped,0,file);
        }
        if(k==="chain"){
          for(const [i,count] of [[1,1],[2,5],[0,10]]){
            await page.getByRole("radio").nth(i).check({timeout:1800});
            const books=page.locator(".books li");
            assert.equal(await books.count(),count);
            if(i) assert.equal(await books.locator("small strong").count(),count);
            if(i===1) assert.match(await books.locator("small").innerText(),/^經手人：你/);
            if(width===844) await page.screenshot({path:dir+"/books"+i+".jpg"});
          }
        }
      }
      if(k==="stroke" && info.ph==="vote"){
        const choice=page.locator(".samples button:enabled").last();
        await choice.tap();
        assert.equal(await choice.getAttribute("aria-pressed"),"true");
        assert.ok(await page.locator(".vt").isEnabled());
        await page.locator(".vt").tap();
        await page.getByText(/你投了/).waitFor({timeout:2000});
      }
      assert.ok(!log.some(x=>x.error),JSON.stringify(log.filter(x=>x.error)));
      console.log(k,info.ph,log.map(x=>x.hidden));
    } catch(e){console.log(k,String(e));process.exitCode=1}
    finally {writeFileSync(dir+"/"+k+".json",JSON.stringify(log,null,2));await page.close()}
  }
} finally {await browser.close();server.close()}
