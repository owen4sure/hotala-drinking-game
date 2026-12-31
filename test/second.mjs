// nice node test/second.mjs [遊戲代號...]，本機需有 Playwright
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { GAMES } from "../shared/games.js";
import { talkStep } from "./endings.mjs";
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
const port=Number(process.env.PORT || 0);
await new Promise(resolve => server.listen(port,"127.0.0.1",resolve));
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({executablePath:bin,args:["--mute-audio","--disable-webgl"]});
const sizes = process.env.SMALL ? [[375,553],[390,760]] : [[360,640],[844,390]];
const keys = process.argv.slice(2);
try {
  for (const k of keys.length ? keys : Object.keys(GAMES)) {
    const page = await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:360,height:640},serviceWorkers:"block",reducedMotion:process.env.SMALL?"reduce":"no-preference"});
    const log = [];
    page.on("pageerror",e=>log.push({error:String(e)}));
    try {
      await page.route("**/*", r=>r.request().url().startsWith(origin+"/") ? r.continue() : r.abort());
      await page.addInitScript({content:"window.talkStep="+talkStep.toString()});
      await page.addInitScript(()=>localStorage.setItem("ht.mute","1"));
      await page.goto(origin+"/?guest=小東");
      await page.getByText("跟電腦練",{exact:true}).first().click({timeout:5000});
      await page.waitForFunction(() => window.App?.sess?.mode === "solo");
      const info = await page.evaluate(async ([k,room,limit])=>{
        const {cast} = await import("/shared/look.js");
        const real = App.sess;
        ["鹹酥雞加辣","小芳","老王","小林","阿珠","隔壁桌的阿強"].forEach((name,i)=>real.T.addPlayer("guest"+i,name,cast(i+3),1));
        if(room) real.T.S.mode = "room";
        const {GAMES}=await import("/shared/games.js");
        const count=Math.min(10,GAMES[k].max||10);
        real.T.S.players.length=count;
        real.changed();
        if(real.T.ids.length!==count) throw Error("人數");
        let clock = Date.now(), seed, n;
        const base = clock;
        const wall=Date.now;
        let finish;
        Date.now=()=>clock+(finish?wall()-finish:0);
        window.releaseClock=()=>{finish=wall()};
        // 個人遊戲用觸控事件操作第一席，逐格推進畫布和電腦時鐘。
        if(limit){
          const raf=requestAnimationFrame;
          let frame, offset=0;
          window.requestAnimationFrame=f=>raf(t=>{
            if(f.name==="run") { frame=f; f(t+offset); }
            else f(t);
          });
          clearTimeout(real.tm);
          real.plan=()=>real.T.dueAt();
          real.act("lob",k); real.act("start");
          window.advance=async target=>{
            const {T}=real;
            if(target && T.S.g.ph==="count"){
              clock=T.dueAt(); T.pump(); real.changed();
              await new Promise(r=>setTimeout(r,150));
            }
            const cv=document.querySelector(".arc canvas");
            const start=T.S.g.since;
            let i=0;
            while(T.S.g.ph==="play" && clock-start<target){
              clock+=50; offset+=50;
              const rect=cv.getBoundingClientRect();
              if(i%9===0){
                for(const type of ["pointerdown","pointermove","pointerup"]){
                  const x=rect.width*(.25+(i/9%3)*.25), y=rect.height*(type==="pointerdown"?.75:.48);
                  cv.dispatchEvent(new PointerEvent(type,{pointerId:1,pointerType:"touch",clientX:x,clientY:y,bubbles:true}));
                }
              }
              const request=window.requestAnimationFrame;
              window.requestAnimationFrame=()=>0;
              try { frame(performance.now()+offset); } finally { window.requestAnimationFrame=request; }
              if(T.pump()) real.changed();
              if(++i%20===0){
                real.ghosts();
                await new Promise(r=>setTimeout(r,5));
              }
            }
            return {n:target,ph:T.S.g.ph,time:clock-base};
          };
          return {n:limit+100,ph:"canvas"};
        }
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
            while(n<limit && S.g.ph!=="end"){
              n++;
              const g=S.g;
              if(k==="deep"){
                if(n===1) s.act("next");
                if(n===2) T.act(T.next(s.me),"stay",null,g.r);
                if(n===3) s.act("closeTalk");
                s.changed();
                if(n===3) break;
                continue;
              }
              // 沒有電腦決策的回合，從該座位實際可見的內容出手。
              const act=(id,a,x)=>T.act(id,a,x,g.r);
              if(GAMES[k].tableTalk && window.talkStep(T)){s.changed();continue;}
              if(k==="spy"&&g.ph==="word") for(const id of T.ids) act(id,"seen");
              if(k==="spy"&&g.ph==="talk") for(const id of T.ids) act(id,"said","下班會看到");
              if(k==="stroke"&&g.ph==="word") for(const id of T.ids) act(id,"seen");
              if(k==="stroke"&&g.ph==="draw") act(g.t,"ink",[[0,9,20,20,300,300]]);
              if(k==="draw"&&g.ph==="draw"){
                T.ink=[{group:0,w:9,p:[20,20,300,300]}];
                for(const id of T.ids) if(id!==g.t) act(id,"guess",0);
              }
              if(k==="chain"&&["write","draw","guess"].includes(g.ph)){
                const r=g.r;
                clock=g.endAt+250;
                T.ids.forEach((id,i)=>{
                  const draw=T.viewFor(id).g.ph==="draw";
                  act(id,draw?"ink":"text",draw?[[0,9,100,40,70,60]]:"畫圖"+i);
                });
                if(g.r!==r){s.changed();continue;}
              }
              if(k==="bottle"){
                if(g.ph==="ready") act(g.from,"spin");
                if(g.ph==="choose") act(g.t,"kind","ask");
                if(g.ph==="card") act(g.t,g.count===g.total?"drink":"done");
              }
              if(k==="king"&&g.ph==="king"){
                const nums=T.viewFor(g.t).g.nums;
                if(!g.q) act(g.t,"task",0);
                for(const x of nums.slice(0,2)) act(g.t,"give",x);
              }
              if(k==="king"&&g.ph==="do"&&!g.acting){
                clock=g.since+1300;
                for(const id of GAMES.king.need(T,g)) act(id,"vote",g.pair[0]);
              }
              if(k==="bomb"&&g.ph==="run"){clock+=1000;act(g.t,"pass");}
              if(k==="brow"&&g.ph==="play"){clock+=1000;act(g.refs[0],"hit");}
              if(g.ph==="end"){s.changed();break;}
              if(g.ph==="ready" && ["brawl","gun"].includes(k)){s.act("go");continue;}
              if(L.kind && !L.pre && S.idleUntil && g.ph==="play"){
                const m=k==="sumo"?{k:"d",a:1,p:1}:k==="tug"?{k:"h",n:0,s:2}:k==="snake"?{k:"i",a:1,u:true}:{k:"i",x:1,y:0};
                L.msg(s.me,{...m,r:g.r,rd:L.w.rd,n:0});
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
            }
            if(s===real) { s.changed(); s.ghosts(); }
            return {n,ph:S.g.ph,time:clock-base};
          } finally { Math.random=random; }
        }
        // 先試跑取得收尾步數，再從客人視角逐段走。
        const pilot = new real.constructor("solo",[],JSON.parse(JSON.stringify(real.T.S)));
        pilot.keep=()=>{};
        const info=run(pilot,9000);
        pilot.close();
        window.advance=limit=>run(real,limit);
        return info;
      },[k,NOBOT.includes(k),GAMES[k].score && GAMES[k].limit]);
      if(info.n===9000 || !["end","canvas"].includes(info.ph)) throw Error(JSON.stringify(info));
      const duration=GAMES[k].score && GAMES[k].limit;
      const points=duration ? [0,duration*.43,duration*.86,info.n] :
        [0,Math.floor(info.n/2),Math.max(1,info.n-Math.max(1,Math.floor(info.n*.065))),9000];
      for(let i=0;i<4;i++){
        if(i===1 && GAMES[k].live){
          await page.evaluate(n=>advance(n),Math.max(1,points[i]-15));
          await page.waitForTimeout(300);
        }
        const state=await page.evaluate(n=>advance(n),points[i]);
        if(i===3 && k!=="deep" && state.ph!=="end") throw Error("結局不同 "+JSON.stringify(state));
        if(i===3) await page.evaluate(()=>releaseClock());
        await page.waitForTimeout(i===3?2400:i===0?500:170);
        if(i===3 && GAMES[k].f==="arcade") await page.waitForTimeout(1800);
        // 連拆信或翻牌時，前一張提醒可能緊接著下一張。
        if((k==="letter" || k==="king") && i>0) await page.waitForTimeout(1600);
        const dismiss=async()=>{
          for(let j=0;j<15;j++){
            const ok=await page.evaluate(()=>{
              const close=document.querySelector(".sip .lk,.sip.dim");
              close?.click();
              return !!close;
            });
            if(!ok) break;
            await page.waitForTimeout(160);
          }
        };
        await dismiss();
        if(i===3) await page.waitForTimeout(1400);
        for(const [width,height] of sizes){
          await page.setViewportSize({width,height});
          await page.waitForTimeout(140);
          await dismiss();
          if(i===0) {
            await page.waitForFunction(()=>!document.body.innerText.includes("遊戲載入中"),null,{timeout:5000});
            await page.waitForTimeout(350);
          }
          const file=k+"-"+i+"-"+width+".jpg";
          await page.screenshot({path:dir+"/"+file,quality:83});
          const audit=await page.evaluate(()=>{
            const visible=b=>{const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
            const buttons=[...document.querySelectorAll("button:enabled")].filter(b=>b.offsetWidth);
            const hidden=buttons.filter(b=>!visible(b));
            const blocked=[];
            for(const b of hidden){
              b.scrollIntoView({block:"center",behavior:"instant"});
              if(!visible(b)) blocked.push(b.innerText||b.ariaLabel);
            }
            const tails=[];
            for(const el of document.querySelectorAll(".pan,.col,.rank,.list,.billList")){
              if(el.scrollHeight<=el.clientHeight || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
              el.scrollTop=el.scrollHeight;
              const last=[...el.querySelectorAll("button,li,p,div")].reverse().find(b=>b.offsetWidth && !b.closest(".foot"));
              if(last && !visible(last)) tails.push(last.className);
              el.scrollTop=0;
            }
            return {buttons:buttons.length,blocked,tails,text:document.body.innerText.slice(0,400)};
          });
          log.push({file,...state,...audit});
        }
      }
      console.log(k,log[log.length-1]?.ph,log.filter(x=>x.error).slice(0,2));
      if(log.length!==8 || log.some(x=>x.error || x.blocked.length || x.tails.length || x.text.includes("遊戲載入中"))) process.exitCode=1;
    } catch(e){console.log(k,String(e));process.exitCode=1}
    finally {writeFileSync(dir+"/"+k+".json",JSON.stringify(log,null,2));await page.close()}
  }
} finally {await browser.close();server.close()}
