import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { endings } from "./endings.mjs";
import { freePort } from "./lib/port.mjs";
const PORT = await freePort();

const kit = await import("./lib/browser.mjs").catch(e => {
  if (!e.message.startsWith("缺少")) throw e;
  console.log("SKIP 結局畫面",e.message);
});
if (!kit) process.exit(0);
const cases = [];
endings(c=>cases.push(c));
const server = createServer(async (q,r)=>{
  try {
    const f=resolve("."+new URL(q.url,"http://localhost").pathname.replace(/^\/$/,"/index.html"));
    if (!f.startsWith(process.cwd()+"/")) throw Error();
    const mime=({".js":"text/javascript",".html":"text/html",".css":"text/css",".png":"image/png",".woff2":"font/woff2",".svg":"image/svg+xml",".webmanifest":"application/manifest+json"})[extname(f)];
    if (!mime) throw Error();
    const body=await readFile(f);
    r.writeHead(200,{"content-type":mime});
    r.write(body);
    if (f===resolve("js/app.js")) r.write("\nexport {ctx, Root, Sip, RoundSip};");
    r.end();
  } catch { r.writeHead(404).end(); }
});
await new Promise(ok=>server.listen(PORT,"127.0.0.1",ok));
const base=`http://127.0.0.1:${PORT}/`;
let browser, current="載入", failed=0;
function fail(msg) { console.error(current,msg); failed++; process.exitCode=1; }
try {
  browser=await kit.chromium.launch({headless:true,executablePath:kit.bin,args:["--mute-audio","--disable-webgl","--disable-background-networking"]});
  const p=await browser.newPage({viewport:{width:375,height:553},hasTouch:true,isMobile:true,serviceWorkers:"block",reducedMotion:"reduce"});
  p.on("pageerror",e=>fail(e.stack.slice(0,400)));
  p.on("console",m=>{if(m.type()==="error") fail(m.text()+" "+m.location().url);});
  await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.fulfill({status:204,body:""}));
  await p.addInitScript(()=>{localStorage["ht.mute"]="1"; delete window.WebGL2RenderingContext;});
  await p.goto(base+"?guest=小明");
  await p.getByText("一支手機輪流玩",{exact:true}).click();
  await p.waitForFunction(()=>window.App);
  await p.evaluate(async()=>{
    const {ctx,Root,Sip,RoundSip}=await import("/js/app.js"), {render,html}=await import("/vendor/preact.js");
    await (await import("/js/play.js")).views();
    const root=document.getElementById("app");
    render(null,root);
    root.classList.remove("frontPage");
    document.documentElement.classList.add("no3d");
    window.showSip=()=>{
      const c=ctx(App.sess), s=c.S.sip;
      const big=c.local || c.sess.screen;
      if (!big && !s.who.includes(c.me)) return;
      render(null,root);
      if (!big) {
        App.roundSip=s;
        render(html`<${RoundSip} c=${c}/>`,root);
        const n=root.querySelector(".roundDue small").innerText;
        render(null,root);
        App.roundSip=null;
        return {n,big};
      }
      App.sip={...s,big,k:s.id};
      render(html`<${Sip} c=${c}/>`,root);
      const label=root.querySelector(".sip").getAttribute("aria-label");
      const n=root.querySelector(".sip .n").innerText;
      render(null,root);
      App.sip=null;
      return {label,n,big};
    };
    window.showEnd=({v,id,now})=>{
      render(null,root);
      App.page="table"; App.sheet=App.sip=App.roundSip=null;
      App.sess={S:v,up:true,mode:v.mode,me:id,screen:id==="tv",now:()=>now+30000,on:()=>()=>{},send:()=>false};
      render(html`<${Root}/>`,root);
    };
  });
  p.setDefaultTimeout(2000);
  await p.clock.install();
  async function check(item,shot,hitTest) {
    current=item.label+" "+item.id;
    try {
      await p.evaluate(x=>window.showEnd(x),item);
      await p.clock.fastForward(500);
      await p.clock.fastForward(15000);
      const {body,title,status,empty,bill,rows}=await p.evaluate(()=>{
        const bill=document.querySelector("#app .roundBill");
        const box=bill||document.querySelector("#app .dishResult,#app .voteScreen,#app .pan");
        const read=e=>(e?.innerText||"").replaceAll("\u2060","").trim();
        const result=box?.querySelector(".c[role=status],header [role=status],.tableSips");
        const rows=[...document.querySelectorAll(".billList>div")].map(el=>({
          name:read(el.querySelector("b")),value:read(el.querySelector("span")),drink:read(el.querySelector("strong")),safe:read(el.querySelector(".safeSelf")),self:el.classList.contains("self")
        }));
        return {body:read(box),title:read(result?.querySelector("h2, strong")||box?.querySelector("h2,h1")),status:read(result),
          empty:!!document.querySelector(".brokenPage")||[...document.querySelectorAll("#app h2")].some(h=>!h.textContent.trim()),bill:!!bill,rows};
      });
      const {g,game}=item.v;
      if (!body||(!title && !(game==="fib" && body.includes("全部人都答對")))||empty||/undefined|NaN|null|\[object|玩家([甲乙丙丁戊己庚辛壬癸])、玩家\1/.test(body)) fail("內容 "+body.slice(0,160));
      if (game==="shout" && g.win<0 && !body.includes("漏了 "+g.miss[0]+" 張單")) fail("漏單 "+body);
      if (game==="tug" && g.void && body.includes("分力")) fail("作廢卻列分數 "+body);
      if (game==="spy"&&!g.lose.length&&status.includes("喝一口")) fail(status);
      const word=n=>"一兩三四五六七八九十"[n-1]+"口";
      const player=id=>item.v.players.find(p=>p.id===id);
      const rowFor=id=>rows.find(r=>r.name.includes(player(id).name));
      if (bill) {
        for (const row of rows) if (row.self&&!row.drink&&row.safe!=="免喝") fail("本人免喝 "+body);
        for (const id of g.lose||[]) {
          const expected=(player(id).dry?"飲料":"喝")+word(item.paid[id]);
          if(rowFor(id)?.drink!==expected) fail("明細 "+id+" 應為 "+expected+" "+body);
        }
        if (rows.filter(r=>r.drink).length!==new Set([...(g.lose||[]),...(g.nap||[])]).size) fail("喝的人數 "+body);
      }
      if (game==="mine") {
        // 同輪開瓶，按每人踩雷次數和實扣核帳，再查回顧的雷號。
        if (bill) {
          for(const id of g.ids) {
            const row=rowFor(id);
            if(row?.value!==g.sc[id]+" 次" || row.self!==(id===item.id && item.v.mode!=="local")) fail("本箱合計 "+id+" "+body);
          }
          await p.locator(".roundBill header button").click();
        }
        const review=await p.locator(".capResult").innerText({timeout:1200});
        const numbers=g.bad.map(i=>i+1).sort((a,b)=>a-b).join("、");
        if(!review.includes("雷在 "+numbers+" 號")) fail("雷號 "+review);
        if (bill) await p.locator(".backBill").click();
      }
      if (game==="likely" && item.v.mode==="local"){
        if(title!=="最多人指的喝一口" || g.lose?.length || Object.values(item.paid).some(Boolean)) fail("共機口數 "+body);
      } else if (g.eased || /喝[一兩二三四]口/.test(title)) {
        const actual=[...new Set((g.lose||[]).map(i=>item.paid[i]))].sort();
        const text=bill && title.includes("分別喝") ? rows.map(r=>r.drink.replace("飲料","喝")).join() : title;
        const shown=[...new Set([...text.matchAll(/喝([一兩二三四])口/g)].map(m=>({"一":1,"兩":2,"二":2,"三":3,"四":4})[m[1]]))].sort();
        if (actual.join()!==shown.join()) fail("口數 "+actual+" "+title);
      }
      if (g.eased && !bill) {
        for (const i of g.lose) {
          const name=i===item.id && item.v.mode!=="local"?"你":item.v.players.find(p=>p.id===i).name;
          const all=item.v.players.filter(p=>p.on).every(p=>g.lose.includes(p.id) && item.paid[p.id]===item.paid[i]);
          if (!title.split("，").some(t=>(t.includes(name)||all&&t.startsWith("全桌"))&&t.endsWith("喝"+word(item.paid[i])))) fail("減量 "+name+" "+title);
        }
      }
      if (["king","sneak"].includes(game) && !bill && !g.void && !g.early) {
        const ids=[...new Set([...g.lose,...(g.nap||[])])];
        if (!title.includes("喝") || ids.length>1 && !title.includes(ids.length+" 人")) fail("喝的人 "+title);
        if (item.id!=="tv" && item.v.mode!=="local" && ids.length && g.ids.includes(item.id) && !title.includes(ids.includes(item.id)?"你":"你免喝")) fail("本人 "+title);
      }
      if (game==="king") for (const id of g.lose) {
        const line=body.split("\n").find(t=>t.startsWith(player(id).name+"，"));
        if (!line?.endsWith("喝一口"+(player(id).dry?"飲料":""))) fail("國王挑戰 "+id+" "+body);
      }
      if (hitTest) {
        const hits=await p.evaluate(()=>{
          const list=[...document.querySelectorAll("#app .pan button:enabled,#app .roundBill button:enabled,#app .resultDock button:enabled")].filter(b=>b.getClientRects().length);
          return list.map(b=>{
            b.scrollIntoView({block:"center",behavior:"instant"});
            const r=b.getBoundingClientRect();
            return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) ? "" : b.innerText||b.getAttribute("aria-label")||b.outerHTML;
          });
        });
        if(item.id!=="tv" && !hits.length) fail("無可按按鈕 "+body.slice(0,60));
        buttons+=hits.length;
        if (hits.some(Boolean)) fail("按不到 "+p.viewportSize().width+" "+hits.filter(Boolean).join());
      }
      if (shot) {
        await p.waitForTimeout(300);
        await p.screenshot({path:shot,animations:"disabled",timeout:5000});
      }
      if (item.fresh && item.v.sip) {
        const s=item.v.sip, sip=await p.evaluate(()=>window.showSip());
        if (sip?.big && s.ns) {
          for (const i of s.who) {
            const name=item.v.players.find(p=>p.id===i).name;
            if (!sip.label.includes(name+" "+word(s.ns[i]))||sip.label.endsWith("喝"+word(s.n))) fail("混合口數 "+sip.label);
          }
        } else if (sip && !sip.big) {
          const dry=item.v.players.find(p=>p.id===item.id).dry;
          const expected=["mine","gossip"].includes(game)?s.ns?.[item.id]??s.n:item.paid[item.id];
          if (sip.n!==(dry?"飲料":"")+word(expected)) fail("個人 "+sip.n+" "+expected);
        }
      }
      if (process.env.END_TEXT) console.log(current,JSON.stringify([title,status,body.slice(0,100)]));
    } catch(e) { fail(e.message.slice(0,420)); }
  }
  let buttons=0;
  for (const item of cases) await check(item);
  for (const [width,height] of [[375,553],[360,640]]) {
    await p.setViewportSize({width,height});
    for (const item of cases.filter(x=>x.v.players.length===10 && x.id==="p0")) {
      await check(item,null,true);
    }
  }
  if (process.env.END_SHOTS) {
    for (const [width,height] of [[375,553],[390,760],[844,390],[360,640]]) {
      await p.setViewportSize({width,height});
      for (const game of ["mine","king","spy","tug","sneak","floor","splash","race2","slide","sumo","run"]) {
        const choices=cases.filter(x=>x.v.game===game && x.id==="p0" && !x.v.cup && !x.v.g.early);
        const item=choices.find(x=>game==="mine"?x.label.includes("/table/"):game==="king"?x.v.g.lose.length:game==="spy"?x.label.includes("quit"):game==="tug"?x.v.g.void:game==="sneak"?new Set(Object.values(x.v.g.ns||{})).size>1:x.v.g.A && !x.v.g.void) || choices.find(x=>!x.v.g.void && x.v.g.lose?.length) || choices[0];
        if (!item) { fail("沒有截圖案例 "+game); continue; }
        const shot=structuredClone(item);
        for(const [i,p] of shot.v.players.entries()) p.name="台北熱炒高手第"+"一二三四五六七八九十"[i];
        await check(shot,resolve(process.env.END_SHOTS,game+width+".png"),true);
      }
    }
  }
  console.log("畫面",cases.length,"按鈕",buttons,"錯誤",failed);
} finally { await browser?.close(); server.close(); }
