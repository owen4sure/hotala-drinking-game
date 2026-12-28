// nice node test/watch.mjs，檢查十人選角、跟看換人、計時保密及失手回顧。
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";

import { chromium, bin } from "./lib/browser.mjs";

globalThis.addEventListener = () => {};
const { replayLine, watchHits } = await import("../js/seen.js");
delete globalThis.addEventListener;
for (const [game, event, expected] of [
  ["tag", ["boom","a",0,0,1], "在倒數 12 秒時被鞭炮炸到"],
  ["tank", ["hit","a","b",0,"ball"], "第 2 回合被小林擊破"],
  ["brawl", ["ko","a","b"], "最後被小林放倒"],
  ["gun", ["ko","a","",0,8], "被大鞭炮炸飛"],
  ["snake", ["die","a","pot",0,0,1], "在 8.2 秒被煮熟"],
  ["dodge", ["hit","b","a","","a",1,"catch"], "的球被小林接住"],
  ["floor", ["hit","b",1,2,"a"], "第 2 局被小林推了一把"],
  ["splash", ["out","a",0,0,"b"], "第 2 局被小林淘汰"]
]) {
  const c = { sess:{}, S:{game}, g:{seed:7,r:10,lose:["a"]}, me:"a", raw:id=>id==="b"?"小林":"小東" };
  const frame = { k:game, l:11.8, tm:8.2, rd:2, e:[event] };
  watchHits(c,{...frame,r:9});
  assert.equal(replayLine(c),"");
  watchHits(c,frame);
  assert.equal(replayLine(c),"你"+expected+"。");
  c.me="b";
  assert.equal(replayLine(c),"");
  c.me="a"; c.g.seed++;
  assert.equal(replayLine(c),"");
}
const out = process.env.OUT || await mkdtemp(tmpdir()+"/watch-");
await mkdir(out,{recursive:true});
const server = createServer(async (req,res)=>{
  const path = new URL(req.url,"http://localhost").pathname;
  if (!/^\/(?:$|(?:js|css|shared|assets|vendor|icons)\/|manifest\.webmanifest$)/.test(path)) return res.writeHead(404).end();
  try {
    const f = path==="/" ? "/index.html" : path;
    const body = await readFile(new URL(".."+f,import.meta.url));
    res.setHeader("Content-Type",({js:"text/javascript",css:"text/css",html:"text/html",svg:"image/svg+xml",woff2:"font/woff2"})[f.split(".").pop()] || "application/octet-stream");
    res.end(body);
  } catch {res.writeHead(404).end()}
});
const port = Number(process.env.PORT || 18965);
assert.ok(port>=8090);
await new Promise(resolve=>server.listen(port,"127.0.0.1",resolve));
const origin = "http://127.0.0.1:"+port;
let browser;
try {
  browser = await chromium.launch({executablePath:bin,headless:true,args:["--mute-audio","--disable-webgl"]});
  const page = await browser.newPage({hasTouch:true,isMobile:true,serviceWorkers:"block",reducedMotion:"reduce",viewport:{width:360,height:640}});
  const errors=[];
  page.on("pageerror",e=>errors.push(String(e)));
  await page.route("**/*",r=>r.request().url().startsWith(origin+"/") ? r.continue() : r.abort());
  await page.addInitScript(()=>localStorage.setItem("ht.mute","1"));
  await page.goto(origin+"/?guest=小東");
  await page.getByText("跟電腦練",{exact:true}).first().click({timeout:5000});
  await page.waitForFunction(() => window.App?.sess?.mode === "solo");
  await page.evaluate(async ()=>{
    const s=App.sess, {cast}=await import("/shared/look.js");
    clearTimeout(s.tm);
    s.plan=()=>{};
    ["鹹酥雞加辣","小芳","老王","小林","阿珠","隔壁桌的阿強"].forEach((n,i)=>s.T.addPlayer("guest"+i,n,cast(i+3),1));
    if (s.T.ids.length!==10) throw Error("不是十人桌");
    s.changed();
    window.playGame=k=>{s.act("menu");s.act("lob",k);s.act("start")};
    playGame("brawl");
  });
  const check = async (name,selector,count)=>{
    await page.waitForSelector(selector,{timeout:5000});
    for (const [width,height] of [[360,640],[375,553],[390,760],[844,390]]) {
      await page.setViewportSize({width,height});
      await page.waitForTimeout(200);
      const ok=await page.locator(selector).evaluateAll(buttons=>buttons.filter(b=>{
        const r=b.getBoundingClientRect();
        return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight &&
          [0.1,0.5,0.9].every(y=>b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height*y)));
      }).length);
      await page.screenshot({path:out+"/"+name+"-"+width+".jpg"});
      assert.equal(ok,count,name+" "+width);
    }
  };
  await check("pick",".fgs button,.fighterPick .advance",5);
  await page.evaluate(()=>{
    playGame("run");
    const s=App.sess;
    const wall=Date.now, offset=s.T.S.g.due-wall();
    Date.now=()=>wall()+offset;
    s.T.pump();s.changed();
  });
  await page.waitForSelector(".watchLead",{timeout:10000});
  await check("watch",".zap button",9);
  assert.doesNotMatch(await page.locator(".watchGame").innerText(), /-\d/);
  const first=await page.locator(".watchLead").getAttribute("data-focus");
  await page.evaluate(id=>{
    const s=App.sess;
    s.T.act(id,"score",0,s.T.S.g.r);s.changed();
  },first);
  await page.waitForFunction(id=>document.querySelector(".watchLead")?.dataset.focus!==id,first,{timeout:3000});
  assert.equal(await page.locator(".zap button").count(),8);
  await page.evaluate(()=>playGame("timer"));
  for (let i=0;i<3;i++) {
    await page.evaluate(()=>{
      const s=App.sess;
      s.act("score",s.S.g.goal+150);
    });
    if (!i) {
      await check("timer",".tmb.dn",1);
      assert.equal(await page.locator(".timing img").count(),9);
      assert.equal(await page.evaluate(()=>App.sess.T.viewFor(App.sess.T.ids[1]).g.v[App.sess.me]),1);
    }
    await page.evaluate(()=>{
      const s=App.sess, T=s.T, g=T.S.g;
      for (const id of T.ids) if (id!==s.me) T.act(id,"score",g.goal,g.r);
      s.changed();
    });
    if (i<2) {
      await page.waitForTimeout(160);
      await page.evaluate(()=>{
        const s=App.sess, wall=Date.now, offset=s.T.S.g.due+1-wall();
        Date.now=()=>wall()+offset;s.T.pump();s.changed();
      });
      await page.waitForTimeout(150);
    }
  }
  await page.waitForTimeout(1700);
  assert.equal(await page.locator(".moment").count(),0);
  await page.waitForSelector(".moment",{timeout:3500});
  assert.match(await page.locator(".moment").innerText(),/第 3 回合晚了 1\.50 秒/);
  assert.deepEqual(errors,[]);
  console.log("PASS 十人選角、跟看換人、計時保密及結果",out);
} finally {await browser?.close();server.close()}
