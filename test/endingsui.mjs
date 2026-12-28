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
    if (f===resolve("js/app.js")) r.write("\nexport {ctx, Play, Tv, Sip, hanging};");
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
    const {ctx,Play,Tv,Sip,hanging}=await import("/js/app.js"), {render,html}=await import("/vendor/preact.js");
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
      root.dataset.dish=v.game;
      root.style.setProperty("--hanging",hanging(v.game));
      const s=App.sess={S:v,mode:v.mode,me:id,screen:id==="tv",now:()=>now+30000,on:()=>()=>{}};
      const c=ctx(s);
      render(html`<${s.screen?Tv:Play} c=${c}/>`,root);
    };
  });
  await p.clock.install();
  async function check(item,shot,hitTest) {
    current=item.label+" "+item.id;
    try {
      await p.evaluate(x=>window.showEnd(x),item);
      await p.clock.fastForward(500);
      await p.clock.fastForward(15000);
      const {body,title,status,empty}=await p.evaluate(()=>{
        const box=document.querySelector("#app .pan");
        const read=e=>(e?.innerText||"").replaceAll("\u2060","").trim();
        return {body:read(box),title:read(box?.querySelector(".c[role=status] h2")||box?.querySelector("h2")),status:read(box?.querySelector(".c[role=status]")),empty:[...document.querySelectorAll("#app h2")].some(h=>!h.textContent.trim())};
      });
      const {g,game}=item.v;
      if (!body||(!title && !(game==="fib" && body.includes("全部人都答對")))||empty||/undefined|NaN|null|\[object|玩家([甲乙丙丁戊己庚辛壬癸])、玩家\1/.test(body)) fail("內容 "+body.slice(0,160));
      if (game==="shout" && g.win<0 && !body.includes("漏了 "+g.miss[0]+" 張單")) fail("漏單 "+body);
      if (game==="tug" && g.void && body.includes("分力")) fail("作廢卻列分數 "+body);
      if (game==="spy"&&!g.lose.length&&status.includes("喝一口")) fail(status);
      if (g.eased && game!=="king" || /喝[一兩二三四]口/.test(title)) {
        const actual=[...new Set((g.lose||[]).map(i=>item.paid[i]))].sort();
        const shown=[...new Set([...title.matchAll(/喝([一兩二三四])口/g)].map(m=>({"一":1,"兩":2,"二":2,"三":3,"四":4})[m[1]]))].sort();
        if (actual.join()!==shown.join()) fail("口數 "+actual+" "+title);
      }
      const word=n=>"一兩三四五六七八九十"[n-1]+"口";
      if (g.eased && game!=="king") {
        for (const i of g.lose) {
          const name=i===item.id && item.v.mode!=="local"?"你":item.v.players.find(p=>p.id===i).name;
          const all=item.v.players.filter(p=>p.on).every(p=>g.lose.includes(p.id) && item.paid[p.id]===item.paid[i]);
          if (!title.split("，").some(t=>(t.includes(name)||all&&t.startsWith("全桌"))&&t.endsWith("喝"+word(item.paid[i])))) fail("減量 "+name+" "+title);
        }
      }
      if (game==="king") for (const i of g.lose) {
        if (!body.includes((i===g.by?"國王喝":"陪喝")+word(item.paid[i]))) fail("最後一張 "+body);
      }
      if (hitTest) {
        const hits=await p.evaluate(()=>{
          const list=[...document.querySelectorAll("#app .pan button:enabled")].filter(b=>b.getClientRects().length);
          return list.map(b=>{
            b.scrollIntoView({block:"center",behavior:"instant"});
            const r=b.getBoundingClientRect();
            return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) ? "" : b.innerText;
          });
        });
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
          if (sip.n!=="喝"+word(expected)+(dry?"飲料":"")) fail("個人 "+sip.n+" "+expected);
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
      for (const game of ["shout","cipher","spy","tug","sneak"]) {
        const item=cases.find(x=>x.v.game===game && x.id==="p0" && (game==="shout"?x.v.players.length===10:game==="spy"?x.label.includes("quit"):game==="tug"?x.v.g.void:new Set(Object.values(x.v.g.ns||{})).size>1));
        if (item) await check(item,resolve(process.env.END_SHOTS,game+width+".png"));
      }
    }
  }
  console.log("畫面",cases.length,"按鈕",buttons,"錯誤",failed);
} finally { await browser?.close(); server.close(); }
