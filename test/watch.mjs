// nice node test/watch.mjs，檢查十人選角、跟看換人、計時保密及失手回顧。
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";

import { chromium, bin } from "./lib/browser.mjs";

globalThis.addEventListener = () => {};
const { replayLine, watchHits } = await import("../js/seen.js");
delete globalThis.addEventListener;
for (const [game,expected] of Object.entries({
  tag:"被炸 3 次",tank:" 7 分",brawl:" 7 瓶蓋",gun:" 10 分",snake:" 7 節",
  dodge:" 7 分",floor:"踩空 3 次",splash:" 7 分",seat:"沒搶到板凳 3 次",sumo:" 7 分"
})) {
  const c={sess:{},S:{game},g:{seed:7,r:10,lose:["a"]},me:"a",raw:()=>"小林"};
  const frame={k:game,e:[["hit","a","b",0,"ball"],["ko","a","b"],["boom","a"],["fall","a"],["out","a",0,0,"b"]]};
  watchHits(c,{...frame,r:9}); assert.equal(replayLine(c),"");
  c.g.tab=[{id:"a",misses:3,n:7,cap:7,k:10,d:3,score:7}];
  watchHits(c,frame);
  assert.equal(replayLine(c),"你"+expected+"，墊底。");
  c.me="b"; assert.equal(replayLine(c),"");
  c.me="a"; c.g.seed++; c.g.tab=[]; assert.equal(replayLine(c),"");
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
  await page.waitForSelector(".arc canvas");
  await page.evaluate(()=>App.sess.act("score",8));
  assert.equal(await page.locator(".watchGame").count(),0);
  await page.evaluate(()=>{
    playGame("tray");
    const s=App.sess, wall=Date.now, offset=s.T.S.g.due-wall();
    Date.now=()=>wall()+offset;
    s.T.pump();s.changed();
    s.act("score",8);
  });
  await page.waitForSelector(".watchLead",{timeout:10000});
  await page.waitForSelector(".poolScores span");
  assert.equal(await page.locator(".poolScores span").count(),9);
  assert.equal(await page.locator(".zap button").count(),0);
  assert.doesNotMatch(await page.locator(".watchGame").innerText(), /-\d/);
  const first=await page.locator(".watchLead").getAttribute("data-focus");
  await page.evaluate(id=>{
    const s=App.sess;
    s.T.act(id,"score",0,s.T.S.g.r);s.changed();
  },first);
  await page.waitForFunction(id=>document.querySelector(".watchLead")?.dataset.focus!==id,first,{timeout:3000});
  assert.equal(await page.locator(".poolScores span").count(),8);
  await page.evaluate(()=>playGame("timer"));
  // 用同一個假時鐘提交，其他座位仍然只能看到完成標記。
  await page.evaluate(()=>{
    const s=App.sess,T=s.T,g=T.S.g;
    T.now=()=>g.at;T.pump();s.changed();
    T.now=()=>g.at+10*(g.goal+150);
    s.act("score",g.goal+150);
  });
  await check("timer",".seatWatch button",10);
  assert.match(await page.locator(".seatWatch").innerText(),/1 \/ 10 人完成/);
  for (const index of [1,2]) {
    await page.locator(".seatWatch button").nth(index).click();
    assert.equal(await page.locator(".seatWatch p").getAttribute("data-focus"),await page.evaluate(i=>App.sess.T.ids[i],index));
  }
  assert.deepEqual(await page.evaluate(()=>{
    const s=App.sess,T=s.T;
    return T.ids.filter(id=>id!==s.me).map(id=>T.viewFor(id).g.v[s.me]);
  }),Array(9).fill(1));
  assert.deepEqual(await page.evaluate(()=>{
    const s=App.sess, T=s.T, g=T.S.g;
    T.now=()=>g.at+g.goal*10;
    for (const id of T.ids) if (id!==s.me) T.act(id,"score",g.goal,g.r);
    delete T.now;g.since=Date.now();s.changed();
    return [g.ph,g.lose.length,g.lose[0]===s.me,g.sum[s.me],T.P(s.me).sips];
  }),["end",1,true,150,1]);
  await page.waitForTimeout(1700);
  assert.equal(await page.locator(".roundBill .self span").count(),0);
  await page.waitForSelector(".roundBill .self span",{timeout:5500});
  assert.match(await page.locator(".roundBill .self span").innerText(),/晚 1\.50 秒/);
  assert.deepEqual(errors,[]);
  console.log("PASS 十人選角、跟看換人、計時保密及結果",out);
} finally {await browser?.close();server.close()}
