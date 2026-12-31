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
  p.on("console",m=>{if(m.type()==="error"&&m.text().includes("畫面出錯")) console.log(m.text().slice(0,380))});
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
      for (const button of await p.locator(".pan button:visible:enabled,.resultDock button:visible:enabled").all()) {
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
  // 已取消第四張國王和陪喝，只罰沒完成挑戰的人。
  await check("國王點名只計一口",async()=>{
    await enter("");
    await p.evaluate(()=>{
      const s=App.sess,T=s.T;
      s.mode=T.S.mode="room"; s.fans={n:0,top:[]};
      T.begin("king");
      s.me=T.S.g.t;
      T.P(T.S.g.deck[0]).sips=8;
      s.changed();
    });
    await p.locator(".htTasks button").first().click();
    await shots("numbers");
    assert.equal(await p.locator(".kingNumbers button").count(),9);
    await p.locator(".kingNumbers button").first().click();
    await p.locator(".kingNumbers button").nth(1).click();
    await p.evaluate(()=>{
      const s=App.sess,t=s.T,g=t.S.g;
      let now=t.now(); t.now=()=>now;
      t.act(g.pair[0],"perform",null,g.r);
      now+=3000; t.act(g.pair[1],"perform",null,g.r);
      now+=1000;
      for(const id of t.ids) if(!g.pair.includes(id)) t.act(id,"vote",g.deck[1],g.r);
      s.changed();
    });
    await p.locator(".resultDock").waitFor();
    assert.match(await p.locator(".pan .drinkLine").first().innerText(),/喝一口/);
    assert.deepEqual(await p.evaluate(()=>{
      const t=App.sess.T, g=t.S.g;
      return [g.lose.length,g.lose[0]===g.deck[0],t.P(g.deck[0]).sips,t.S.players.reduce((n,q)=>n+q.sips,0)];
    }),[1,true,9,9]);
    await shots("king");
  });
  await check("對抗賽減量後的畫面",async()=>{
    await enter("");
    const result=await p.evaluate(()=>{
      const s=App.sess,T=s.T,S=T.S,host=S.host;
      s.mode=S.mode="room";
      const cup=x=>T.act(host,"cup",x);
      cup(["new"]); cup(["to",5]); cup(["ready"]);
      let player;

      let now=Date.now();
      T.now=()=>now;
      for(let n=0;n<3;n++){
        cup(["mode",n===1?"duel":"team"]);
        if(n===1){ player=T.P(S.cup.pair[1]); player.sips=8; }
        cup(["game","rush"]); cup(["go"]);
        const g=S.g;
        now=g.due; T.pump(); now+=6000;
        for(const id of g.ids) {
          const points=S.side[id]===0?10:5;
          (T.hint ||= {})[id]=[g.seed,points];
          T.act(id,"score",points,g.r);
        }
        now+=2100;
        for(const id of T.here) T.act(id,"next",null,g.r);
      }
      s.me=player.id; s.changed();
      return [S.cup.log.length,...S.cup.pt,player.sips];
    });
    assert.deepEqual(result,[3,5,0,11]);
    await p.waitForTimeout(2300);
    await p.locator(".cupPrize").waitFor();
    await p.locator(".roundDue").click();
    const line=await p.locator(".pan").innerText();
    await shots("cup");
    assert.match(line,/一口/);
    assert.doesNotMatch(line,/全隊喝兩口/);
  });
  await check("回座的房主能從畫面收尾深聊",async()=>{
    await enter("");
    await p.evaluate(()=>{
      const s=App.sess,T=s.T;
      s.mode=T.S.mode="room"; s.fans={n:0,top:[]};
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
    await p.getByLabel("桌邊選單").click();
  await p.waitForTimeout(250);
  console.log("深聊",await p.evaluate(()=>{const s=App.sess;return [s.me===s.S.host,s.S.game,s.S.g?.ph,s.S.lob,s.S.g?.r===App.finishedRound,App.sheet?.n,document.body.innerText.slice(-380)]}));
    await p.getByText("聊完了，看回顧",{exact:true}).click();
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
      App.sess.mode=App.sess.T.S.mode="room";
      App.sess.act("lob","minor"); App.sess.act("start");
      const {deal}=await import("/shared/react.js");
      deal({rnd:()=>3,pick:a=>a[0]},"gan");
    });
    assert.equal(await p.evaluate(()=>App.sess.S.game),"minor");
  });
} finally { await browser?.close(); server.closeAllConnections(); server.close(); }
