// 離線瀏覽器驗收，NODE_PATH 可指定既有的 Playwright
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { homedir } from "node:os";
import { existsSync } from "node:fs";
const home = homedir(), need = createRequire(import.meta.url);
let kit; for (const at of ["playwright", home + "/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"]) { try { kit = need(at); break; } catch {} }
const bin = [process.env.CHROME_BIN, home + "/Library/Caches/ms-playwright/chromium_headless_shell-1223/chrome-headless-shell-mac-arm64/chrome-headless-shell"].find(f => f && existsSync(f));
if (!kit || !bin) { console.log("略過：這台沒有測試用瀏覽器"); process.exit(0); }
const { chromium } = kit;
const server = createServer(async (req, res) => {
  try {
    const path = resolve("." + new URL(req.url, "http://localhost").pathname.replace(/^\/$/, "/index.html"));
    if (!path.startsWith(process.cwd() + "/")) throw Error();
    const data = await readFile(path);
    res.setHeader("Content-Type", ({ ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".svg":"image/svg+xml", ".woff2":"font/woff2" })[extname(path)] || "application/octet-stream");
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, "127.0.0.1", done));
const base = "http://127.0.0.1:" + server.address().port, dir = process.env.SHOTS;
let browser;
try {
  browser = await chromium.launch({ executablePath:bin, args:["--mute-audio","--disable-webgl"] });
  const p = await browser.newPage({ reducedMotion:"reduce", serviceWorkers:"block", viewport:{width:375,height:553} });
  p.setDefaultTimeout(3500);
  const failures = [], ratios = new Set();
  const ax = await p.context().newCDPSession(p);
  let names = 0;
  await p.route("**/*", r => r.request().url().startsWith(base + "/") ? r.continue() : r.abort());
  await p.addInitScript(() => {
    localStorage["ht.mute"] = "1";
    localStorage["ht.names"] = JSON.stringify(Array.from("甲乙丙丁戊己庚辛壬癸", s => "玩家" + s));
  });
  p.on("pageerror", e => failures.push(e.message));
  await p.goto(base + "/?guest=阿明");
  const act = (a,x) => p.evaluate(([a,x]) => App.sess.act(a,x),[a,x]);

  function audit() {
    const root = document.querySelector(".sheet,.sip") || document.querySelector("#app");
    const rgb = s => s.match(/[\d.]+/g).map(Number);
    const over = (a,b,t=a[3] ?? 1) => b.slice(0,3).map((v,i)=>a[i]*t+v*(1-t));
    const lum = a => a.reduce((sum,x,i) => sum+[.2126,.7152,.0722][i]*(x<=10.314 ? x/3294.6 : ((x/255+.055)/1.055)**2.4),0);
    const errors = new Set(), pairs = new Set(), buttons = [];
    let ranks = 0;
    for(const e of root.querySelectorAll("*")) {
      if(e.id==="roundNotice" || !(e instanceof HTMLElement) || !e.offsetWidth || !e.offsetHeight) continue;
      if(e.closest("details:not([open])") && !e.matches("summary")) continue;
      const s = getComputedStyle(e), r = e.getBoundingClientRect(), id = e.tagName+"."+e.className;
      if(s.visibility!=="visible") continue;
      if(e.matches("button,summary,input")) {
        if(r.width<43.99 || r.height<43.99) errors.add("size "+id);
        if(e.matches("button") && !(e.innerText.trim() || e.getAttribute("aria-label") || e.querySelector("[aria-label],img[alt]:not([alt=''])"))) errors.add("name "+id);
        for(const [a,b] of buttons) {
          if(e.closest(".scr,.nameFields") !== b[1]) continue;
          if(e.closest(".findBar") !== b[2] || !!e.closest(".stk,.foot,.readyDock") !== b[3]) continue;
          if(Math.max(r.left-a.right,a.left-r.right,r.top-a.bottom,a.top-r.bottom)<7.99) errors.add("gap "+id+" "+b[0]);
        }
        buttons.push([r,[id,e.closest(".scr,.nameFields"),e.closest(".findBar"),!!e.closest(".stk,.foot,.readyDock")]]);
      }
      if(e.matches(".b.stk,.home>.b,.foot.go>.b,.readyDock>.b,.sheetAction,.home>.row>.b,.tmb") && (r.bottom>innerHeight+.5 || r.top<0 || !e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))) errors.add("covered "+id);
      if(e.matches(".li li") && r.bottom<=(e.closest(".standings") ? innerHeight : Math.min(innerHeight,document.querySelector(".readyDock")?.getBoundingClientRect().top || Infinity)) && r.top>=0) ranks++;
      if(![...e.childNodes].some(n=>n.nodeType===3 && n.data.trim())) continue;
      if(e.scrollWidth>e.clientWidth+2 && e.clientWidth && s.overflowX!=="auto") errors.add("overflow "+id+" "+e.innerText.slice(0,10));
      let bg=[36,16,9], stack=[];
      for(let a=e;a;a=a.parentElement) stack.unshift(getComputedStyle(a));
      for(const a of stack) bg=over(rgb(a.backgroundColor),bg);
      const fg=over(rgb(s.color),bg,(rgb(s.color)[3]??1)*Number(s.opacity));
      const ratio=(lum(fg)+.05)/(lum(bg)+.05), n=Math.max(ratio,1/ratio);
      const min=parseFloat(s.fontSize)>=(+s.fontWeight>=700?18.67:24)?3:4.5;
      pairs.add([fg.map(Math.round),bg.map(Math.round),n.toFixed(2),min].join("/"));
      if(n<min) errors.add("contrast "+id+" "+n.toFixed(2)+" "+e.innerText.slice(0,7));
    }
    if(!document.documentElement.classList.contains("no3d")) errors.add("no3d");
    if(document.getAnimations().some(a=>a.effect.getTiming().iterations===Infinity && a.playState==="running")) errors.add("motion");
    return {errors:[...errors],pairs:[...pairs],ranks};
  }
  async function shot(name) {
    for(const scale of [100,130,160]) {
      await p.evaluate(x => document.documentElement.style.fontSize=x+"%",scale);
      await p.waitForTimeout(scale===100?130:45);
      const key = name+"-"+scale, info = await p.evaluate(audit);
      info.pairs.forEach(x=>ratios.add(x));
      if(scale===100) {
        const {nodes} = await ax.send("Accessibility.getFullAXTree");
        for(const node of nodes) if(!node.ignored && node.role.value==="button") {
          names++;
          if(!node.name?.value.trim()) info.errors.push("無障礙名稱");
        }
      }
      if(name==="result844" || name==="result667") {
        if(info.ranks < (scale===100?9:5)) info.errors.push("ranks");
      }
      if(info.errors.length) failures.push([key,info.errors]);
      console.log(key,info.ranks,info.errors.join("|"));
      if(dir) await p.screenshot({path:dir+"/"+key+".png"});
    }
    await p.evaluate(()=>document.documentElement.style.fontSize="100%");
  }
  async function matrix(name) {
    for(const [width,height] of [[375,553],[360,640],[390,760],[844,390],[667,375]]) {
      await p.setViewportSize({width,height});
      await shot(name+width);
    }
    await p.setViewportSize({width:375,height:553});
  }
  async function reach(selector) {
    for(const [width,height] of [[360,640],[375,553]]) {
      await p.setViewportSize({width,height});
      const players=p.locator(selector);
      if(await players.count()!==10) failures.push("人數");
      for(const b of await players.all()) {
        await b.evaluate(e=>e.scrollIntoView({block:"center"}));
        if(!await b.evaluate(e=>{
          const r=e.getBoundingClientRect();
          return [r.top+1,r.bottom-1].every(y=>e.contains(document.elementFromPoint(r.left+r.width/2,y)));
        })) failures.push(selector+" "+width);
      }
    }
  }
  await matrix("home");
  await p.getByText("一支手機輪流玩",{exact:true}).click();
  await p.keyboard.press("Tab");
  await shot("names");
  await p.keyboard.press("Shift+Tab");
  await p.keyboard.press("Shift+Tab");
  if(!await p.evaluate(()=>document.activeElement.matches(".sheetAction:focus-visible"))) failures.push("反向 Tab");
  await p.keyboard.press("Tab");
  if(!await p.evaluate(()=>document.activeElement.matches(".sheet .hd button"))) failures.push("正向 Tab");
  await reach(".sheet .join button");
  await p.locator(".sheetAction").click();
  await matrix("menu");
  await p.getByLabel("桌邊選單").click();
  await matrix("settings");
  await p.keyboard.press("Escape");
  if(!await p.evaluate(()=>!App.sheet && document.activeElement.getAttribute("aria-label")==="桌邊選單")) failures.push("Esc");
  await p.locator(".sets summary").click();
  await p.locator(".tog button").first().click();
  await p.locator(".tog").evaluate(e=>e.scrollIntoView({block:"center"}));
  await shot("choice");
  await act("cup",["new"]);
  await shot("teams");
  await reach(".tms button:not(.tn)");
  await act("cup",["quit"]);
  await act("lob","likely");
  await act("start");
  await p.locator(".pan button").filter({hasText:"打開"}).click();
  await p.locator(".pk button").first().waitFor();
  await matrix("vote");
  await reach(".pk button");
  await act("menu");
  await act("lob","timer");
  await matrix("wait");
  await act("start");
  await matrix("question");
  for(let i=0;i<10;i++) await act("score",500+i*100);
  await p.locator(".sip button").first().waitFor({timeout:5000});
  await shot("sip");
  await p.locator(".sip button").first().click();
  await shot("result");
  if(!await p.evaluate(()=>document.querySelector("#roundNotice")?.textContent.includes("喝"))) failures.push("結果播報");
  for(const [width,height] of [[360,640],[390,760],[844,390],[667,375]]) {
    await p.setViewportSize({width,height});
    await shot("result"+width);
  }
  await act("bill");
  await p.setViewportSize({width:375,height:553});
  await matrix("receipt");
  // 練習桌走實際射龍門流程，兩邊都有人選
  await p.goto(base + "/?guest=小林");
  await p.getByText("跟電腦練",{exact:true}).click();
  await act("lob","gate");
  await act("start");
  await p.evaluate(()=>{
    const s=App.sess, t=s.T, g=t.S.g;
    t.ids.filter(id=>id!==g.t).forEach((id,i)=>t.act(id,"stand",i?"n":"y",g.r));
    t.act(g.t,"shoot",1,g.r);
    s.changed();
  });
  await p.waitForFunction(()=>["give","end"].includes(App.sess.S.g.ph),null,{timeout:6500});
  await p.evaluate(()=>{
    const s=App.sess, t=s.T, g=t.S.g;
    if(g.ph==="give") { t.act(g.lone || g.t,"give",g.ok[0],g.r); s.changed(); }
  });
  await p.locator(".gsd .ok").waitFor();
  await p.waitForTimeout(100);
  await shot("sides");
  if(!await p.locator(".gsd").evaluate(e=>e.innerText.includes("猜對") && e.innerText.includes("猜錯"))) failures.push("對錯");
  console.log("色組",ratios.size,"按鈕名稱檢查次數",names,"異常",failures.length);
  for(const threshold of [3,4.5]) {
    const values = [...ratios].map(x=>x.split("/")).filter(x=>+x[3]===threshold).map(x=>+x[2]);
    console.log("門檻",threshold,"最低",Math.min(...values));
  }
  if(failures.length) { console.log(failures.filter(x=>typeof x==="string")); process.exitCode=1; }
} finally { if(browser) await browser.close(); server.close(); }
