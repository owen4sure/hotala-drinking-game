import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { chromium, bin } from "./lib/browser.mjs";
import { freePort } from "./lib/port.mjs";
const PORT = await freePort();

const server = createServer(async (q,r) => {
  try {
    const f = resolve("." + new URL(q.url,"http://localhost").pathname.replace(/^\/$/,"/index.html"));
    const mime = ({".js":"text/javascript",".html":"text/html",".css":"text/css",".png":"image/png"})[extname(f)];
    if (!mime || !f.startsWith(process.cwd()+"/")) throw Error();
    const data = await readFile(f);
    r.writeHead(200,{"content-type":mime}).end(data);
  } catch { r.writeHead(404).end(); }
});
await new Promise(ok=>server.listen(PORT,"127.0.0.1",ok));
const base = "http://127.0.0.1:"+server.address().port+"/";
let browser;
try {
  browser = await chromium.launch({ headless:true, executablePath:bin, args:["--mute-audio","--disable-webgl","--disable-background-networking"] });
  const p = await browser.newPage({viewport:{width:375,height:553},hasTouch:true,isMobile:true,serviceWorkers:"block",reducedMotion:"reduce"});
  p.setDefaultTimeout(5000);
  let broken = true;
  await p.route("**/*",r=>{
    const u = r.request().url();
    return !u.startsWith(base) || broken && u.endsWith("/js/entry.js") ? r.abort() : r.continue();
  });
  await p.addInitScript(()=>{
    localStorage["ht.mute"]="1";
    localStorage["ht.names"]=JSON.stringify(Array.from("甲乙丙丁戊己庚辛壬癸",s=>"玩家"+s));
    if (location.search.includes("old")) { delete Object.hasOwn; delete Array.prototype.at; }
    if (location.search.includes("blocked")) Object.defineProperty(window,"sessionStorage",{get(){throw new DOMException("停用","SecurityError")}});
  });
  const check = async (name,run) => {
    try { await run(); console.log("PASS",name); }
    catch (e) { process.exitCode=1; console.error("FAIL",name,e.message.slice(0,220)); }
  };
  const shots = async name => {

    for (const [width,height] of [[375,553],[390,760],[844,390],[360,640]]) {
      await p.setViewportSize({width,height});
      await p.waitForTimeout(250);
      for (const button of await p.locator(".pan button:visible:enabled").all()) {
        await button.click({trial:true});
      }
      if (process.env.AUDIT_SHOTS) await p.screenshot({path:resolve(process.env.AUDIT_SHOTS,name+width+".png")});
    }
    await p.setViewportSize({width:375,height:553});
  };
  const enter = async query => {
    await p.goto(base+"?guest=小明&"+query);
    await p.getByText("一支手機輪流玩",{exact:true}).click();
    await p.locator(".sheetAction").click();
    await p.waitForFunction(()=>window.App?.sess?.S.players.length===10);
  };
  await check("儲存停用，網路恢復可手動重試",async()=>{
    await p.goto(base+"?guest=小明&blocked");
    await p.locator("#boot button").waitFor();
    broken=false;
    await p.locator("#boot button").click();
    await p.waitForFunction(()=>!!window.htReady);
  });
  broken=false;
  await check("另一分頁離席後不再開啟已消失的桌",async()=>{
    await enter("");
    await p.reload();
    await p.waitForFunction(()=>!!window.htReady);
    await p.evaluate(()=>localStorage.removeItem("ht.table"));
    await p.locator("#resume").click();
    await p.waitForFunction(()=>window.App && !App.sess && !document.getElementById("boot"));
    await p.getByText("一支手機輪流玩",{exact:true}).waitFor();
    await p.getByText("一支手機輪流玩",{exact:true}).click();
    await p.locator(".sheetAction").waitFor();
  });
  await check("最後國王減量後的畫面",async()=>{
    await enter("");
    await p.evaluate(()=>{
      const s=App.sess,T=s.T;
      T.begin("king");
      const g=T.S.g;
      g.kn=3; g.deck=[12]; g.mate=[g.t,T.next(g.t)];
      T.P(g.t).sips=8;
      T.act(g.t,"draw",null,g.r);
      s.changed();
    });
    await p.waitForTimeout(2300);
    if (await p.locator(".sip button").count()) await p.locator(".sip button").first().click();
    await p.locator(".pan h2+p").waitFor();
    const line=await p.locator("p").filter({hasText:"四張到齊"}).textContent();
    await shots("king");
    assert.match(line,/國王喝一口.*陪喝兩口/);
  });
  await check("對抗賽減量後的畫面",async()=>{
    await enter("");
    await p.evaluate(()=>{
      const s=App.sess,T=s.T;
      s.act("cup",["new"]);
      T.S.cup.pt[0]=5;
      T.S.players.find(q=>T.S.side[q.id]===1).sips=8;
      T.onward(); s.changed();
    });
    await p.waitForTimeout(2300);
    if (await p.locator(".sip button").count()) await p.locator(".sip button").first().click();
    await p.locator(".cupPrize").waitFor();
    const line=await p.locator(".pan").innerText();
    await shots("cup");
    assert.match(line,/一口/);
    assert.doesNotMatch(line,/全隊喝兩口/);
  });
  await check("回座的房主能從畫面收尾深聊",async()=>{
    await enter("");
    await p.evaluate(()=>{
      const s=App.sess,T=s.T;
      s.mode=T.S.mode="room";
      const [owner,second]=T.ids;
      s.me=owner;
      let now=Date.now()-13000;
      T.now=()=>now;
      T.act(owner,"plan",2);
      while(T.S.plan && T.S.lob!=="deep" && T.act(owner,"skip",T.S.plan.i)) {}
      T.lost(owner);
      now+=13000;
      T.pump();
      T.act(second,"start");
      T.addPlayer(owner);
      s.changed();
    });
    await p.locator(".talkClose").click();
    await p.waitForFunction(()=>App.sess.S.g?.ph==="end");
    assert.equal(await p.evaluate(()=>App.sess.S.g.recap.total),1);
  });
  await check("發牌不依賴陣列 at",async()=>{
    await p.goto(base+"?guest=小明&old");
    await p.evaluate(async()=>{
      const {deal}=await import("/shared/react.js");
      deal({rnd:()=>3,pick:a=>a[0]},"gan");
    });
  });
  await check("舊版介面仍能開局和發牌",async()=>{
    await enter("old");
    await p.evaluate(async()=>{
      App.sess.act("lob","minor"); App.sess.act("start");
      const {deal}=await import("/shared/react.js");
      deal({rnd:()=>3,pick:a=>a[0]},"gan");
    });
    assert.equal(await p.evaluate(()=>App.sess.S.game),"minor");
  });
} finally { await browser?.close(); server.closeAllConnections(); server.close(); }
