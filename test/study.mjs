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
// 檢查各款最擠的階段。
const phases = {stroke:"vote",draw:"draw",far:"guess",fib:"vote",shrimp:"bet",brow:"lift",chain:"end",quip:"vote",react:"res",sign:"vote",bomb:"run",likely:"pick",never:"pick",minor:"pick"};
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
        const {GAMES}=await import("/shared/games.js");
        const count=Math.min(10,GAMES[k].max||10);
        ["鹹酥雞加辣","小芳","老王","小林","阿珠","隔壁桌的阿強"].slice(0,count-4).forEach((name,i)=>real.T.addPlayer("guest"+i,name,cast(i+3),1));
        if(room) real.T.S.mode = "room";
        real.changed();
        if(real.T.ids.length!==count) throw Error("人數");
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
            while(n<9000 && S.g.ph!=="end" && (S.g.ph!==target || k==="draw" && (T.ink||[]).length<3 || ["brow","bomb"].includes(k) && !S.g.last)){
              n++;
              const g=S.g;
              const send=(id,a,x)=>T.act(id,a,x,g.r);
              if(k==="draw"){
                T.ink=[10,50,100].map(y=>({group:0,w:9,p:[20,y,300,y]}));
                s.changed(); continue;
              }
              if(["fib","sign","quip"].includes(k)&&["write","make"].includes(g.ph)){
                const before=JSON.stringify(g.v);
                T.ids.forEach((id,i)=>{
                  if(!["write","make"].includes(g.ph)) return;
                  const v=T.viewFor(id).g, text=k==="fib"?String(100+i):"滷肉飯"+i;
                  if(k==="quip"){
                    const card=v.mine.find(z=>!z.a);
                    if(card) send(id,"text",[card.d,text]);
                  }else send(id,"text",text);
                });
                if(JSON.stringify(g.v)!==before||g.ph===target){s.changed(); continue;}
              }
              if(k==="stroke"&&g.ph==="word") T.ids.forEach(id=>send(id,"seen"));
              if(k==="stroke"&&g.ph==="draw") send(g.t,"ink",[[0,9,20,20,300,300]]);
              if(k==="chain"&&["write","draw","guess"].includes(g.ph)){
                clock=g.endAt+250;
                const r=g.r;
                for(const id of T.ids){
                  const draw=T.viewFor(id).g.ph==="draw";
                  send(id,draw?"ink":"text",draw?[[0,9,100,40,70,60]]:"畫圖"+T.ids.indexOf(id));
                }
                if(r!==g.r){s.changed();continue;}
              }
              if(k==="chain"&&g.ph==="poll") for(const id of T.ids){
                if(g.ph!=="poll") break;
                send(id,"funny",[g.books.findIndex(b=>b[0][0]!==id),0]);
              }
              if(k==="brow"&&g.ph==="ready") send(g.t,"start");
              if(k==="brow"&&g.ph==="choose") send(g.t,"pick",0);
              if(k==="brow"&&g.ph==="play"){clock+=1000;send(g.refs[0],"hit");}
              if(k==="bomb"&&g.ph==="run"){clock+=1000;send(g.t,"pass");}
              if(g.ph==="end"||g.ph===target && (k!=="brow"||g.last)){s.changed();break;}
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
        window.finishRound=()=>{target="end";return run(real);};
        return run(real);
      },[k,NOBOT.includes(k),phases[k],!!process.env.READY]);
      assert.equal(info.ph,phases[k]);
      await page.waitForTimeout(info.ph==="end"?3300:600);
      await page.evaluate(()=>document.querySelector(".sip .lk,.sip.dim")?.click());
      if(info.ph==="end" && k==="sign"){
        const summary=page.locator(".roundLog summary");
        if(await summary.count()) await summary.tap();
      }
      if(k==="never"&&info.ph==="pick") await page.getByRole("button",{name:"做過",exact:true}).tap();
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
          const cards=[...document.querySelectorAll(".samples button,.fkeys button,.fib92 button,.prawnPick,.sign92 button,.books .sum li,.sgx button,.sgt button,.sgk button,.players button,.rxTicket p,.voteNums button,.ipal button")];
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
        if(!process.env.FINISH && width===844 && ["stroke","far","fib","shrimp","chain","likely","react","never","sign"].includes(k)){
          if (k==="far") assert.equal(audit.cards,12,file);
          else if (k==="shrimp") {
            assert.equal(audit.cards,3,file);
            assert.deepEqual(await page.locator(".prawnPick").allInnerTexts(),["阿紅","小藍","金寶"]);
          } else if(k==="react"){
            assert.equal(audit.cards,2,file);
            assert.match(audit.text,/我第 .+ 名[\s\S]*最快[\s\S]*最慢[\s\S]*累計/);
          }
          else if(["stroke","chain"].includes(k)) assert.equal(audit.cards,k==="chain"?10:6,file);
          else assert.ok(audit.cards>=9,file+" "+audit.cards);
          if(k==="chain"){
            const books=page.locator(".books .sum li");
            const total=await books.count();
            for(let j=0;j<total;j++){
              await page.locator(".bookNav select").selectOption(String(j));
              const book=books.nth(j);
              await book.waitFor();
              await book.locator(".pageStrip>div").last().waitFor();
              assert.equal(await book.locator(".pageStrip>div").count(),6);
              for(const part of await book.locator(":scope>b,small,.pageStrip>div>b,.sv").all()){
                assert(await part.evaluate(el=>{
                  el.scrollIntoView({block:"center",behavior:"instant"});
                  const r=el.getBoundingClientRect();
                  return [r.top+4,r.bottom-4].every(y=>el.contains(document.elementFromPoint(r.x+r.width/2,y)));
                }),file+" "+j+" "+await part.innerText());
              }
            }
          }else assert.equal(audit.clipped,0,file);
        }
        if(k==="chain"){
          // 十人桌每本傳六手。
          for(const [i,count] of [[1,1],[2,6],[0,10]]){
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
        assert.equal(await page.locator(".vt").count(),0);
        const name=await choice.locator("span").innerText();
        await page.locator(".inkVote").tap();
        await page.getByText("你選了「"+name+"」",{exact:true}).waitFor({timeout:2000});
      }
      if(["react","never"].includes(k)&&info.ph!=="end"){
        assert.equal((await page.evaluate(()=>finishRound())).ph,"end");
        await page.waitForTimeout(3500);
        for(const [width,height] of sizes){
          await page.setViewportSize({width,height});
          if(k==="never") await page.getByText(/10 人作答，.*人做過/).waitFor();
          else assert.equal(await page.locator(".billList>div").count(),10);
          await page.screenshot({path:dir+"/"+k+"-end-"+width+".jpg"});
        }
      }
      assert.ok(!log.some(x=>x.error),JSON.stringify(log.filter(x=>x.error)));
      console.log(k,info.ph,log.map(x=>x.hidden));
    } catch(e){console.log(k,String(e));process.exitCode=1}
    finally {writeFileSync(dir+"/"+k+".json",JSON.stringify(log,null,2));await page.close()}
  }
} finally {await browser.close();server.close()}
