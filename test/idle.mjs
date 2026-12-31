// 在同一頁換局。IDLE_ROUNDS=60 時把三小時的等待快轉掉。
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { chromium, bin } from "./lib/browser.mjs";
import { freePort } from "./lib/port.mjs";

const port = await freePort();
assert(port >= 8090);
const url = "http://127.0.0.1:" + port + "/";
const server = createServer(async (q, r) => {
  try {
    const file = resolve("." + new URL(q.url, url).pathname.replace(/^\/$/, "/index.html"));
    const type = { ".css":"text/css", ".js":"text/javascript", ".html":"text/html", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" }[extname(file)];
    if (!type || !file.startsWith(process.cwd() + "/")) throw Error();
    const body = await readFile(file);
    r.writeHead(200, { "Content-Type":type }).end(body);
  } catch { r.writeHead(404).end(); }
});
await new Promise(ok => server.listen(port, "127.0.0.1", ok));
let browser;
try {
  browser = await chromium.launch({ headless:true, executablePath:bin, args:["--mute-audio","--disable-background-networking","--enable-gpu",process.platform === "darwin" ? "--use-angle=metal" : "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport:{ width:375, height:553 }, hasTouch:true, isMobile:true, reducedMotion:"reduce", serviceWorkers:"block" });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error" && m.text().includes("畫面出錯")) errors.push(m.text()); });
  await page.route("**/*", r => r.request().url().startsWith(url) ? r.continue() : r.fulfill({status:204}));
  const cd = await page.context().newCDPSession(page);
  await cd.send("Emulation.setCPUThrottlingRate", {rate:2});
  await page.clock.install();
  await page.addInitScript(() => {
    localStorage["ht.mute"] = "1";
    const timers = window.timers = new Set();
    for (const name of ["setInterval","setTimeout"]) {
      const set = window[name];
      window[name] = (fn, ...args) => {
        const id = set((...a) => { if (name === "setTimeout") timers.delete(id); fn(...a); }, ...args);
        timers.add(id);
        return id;
      };
    }
    for (const name of ["clearInterval","clearTimeout"]) {
      const clear = window[name];
      window[name] = id => { timers.delete(id); clear(id); };
    }
    window.locks = 0;
    Object.defineProperty(navigator, "wakeLock", { value:{ async request() {
      const lock = new EventTarget();
      window.locks++;
      lock.release = async () => { window.locks--; lock.dispatchEvent(new Event("release")); };
      return lock;
    } } });
    window.resources = { Buffer:0, Texture:0 };
    const gl = WebGL2RenderingContext.prototype;
    for (const kind of Object.keys(resources)) {
      const create = gl["create"+kind], remove = gl["delete"+kind], alive = new WeakSet();
      gl["create"+kind] = function(...args) {
        const obj = create.apply(this,args);
        if (obj) { alive.add(obj); resources[kind]++; }
        return obj;
      };
      gl["delete"+kind] = function(obj) {
        if (alive.delete(obj)) resources[kind]--;
        return remove.call(this,obj);
      };
    }
    window.draws = 0;
    for (const [proto, methods] of [[WebGL2RenderingContext.prototype,["drawElements","drawArrays","drawElementsInstanced","drawArraysInstanced"]],[CanvasRenderingContext2D.prototype,["clearRect","fillRect","drawImage","fill","stroke"]]]) {
      for (const method of methods) {
        const f = proto[method];
        proto[method] = function(...a) {
          if (this.canvas.isConnected) window.draws++;
          return f.apply(this,a);
        };
      }
    }
  });
  await page.goto(url + "?guest=老闆");
  // 小手機的選單沒有舞台，在首頁確認 3D 畫面能復原。
  await page.waitForFunction(()=>window.stage?.drawn);
  // 某一格出錯只少那一格，桌面要自己接回來
  assert(await page.evaluate(async () => {
    const paint = stage.paint; let threw = 0;
    addEventListener("error", e => { if (e.message.includes("故意的")) { e.preventDefault(); } });
    stage.paint = () => { threw = 1; stage.paint = paint; throw Error("故意的"); };
    stage.dirty = 2; await new Promise(ok => setTimeout(ok, 300)); window.draws = 0; stage.dirty = 2;
    await new Promise(ok => setTimeout(ok, 1200)); return threw && window.draws > 0;
  }), "桌面出錯後要接回來");
  assert.deepEqual(errors.filter(e=>!e.includes("故意的")),[]);
  errors.length = 0;
  await page.locator("#solo").click();
  await page.waitForFunction(() => window.App?.sess?.S && window.stage?.drawn);
  async function quiet(name) {
    await page.waitForTimeout(350);
    await page.evaluate(() => { window.draws = 0; });
    await page.waitForTimeout(1050);
    const n = await page.evaluate(() => window.draws);
    console.log(name, n);
    assert.equal(n, 0, name);
  }
  await page.waitForTimeout(2700);
  assert(await page.evaluate(() => window.draws > 0 && window.locks === 1), "大廳也要亮著，鎖定會斷線");
  await quiet("減少動態的大廳");
  const menu = () => page.getByRole("button", { name:"桌邊選單" }).click();
  await menu();
  await page.locator(".sheet").waitFor();
  await quiet("選單");
  await page.evaluate(() => { App.sheet = null; App.up(); });
  const games = ["bomb","bottle","tank","minor","timer"];
  const samples = [], rounds = Number(process.env.IDLE_ROUNDS || 15);
  assert(rounds >= 15 && rounds % 5 === 0);
  console.log("round,minutes,dom,nodes,listeners,timers,geometries,textures,allBuffers,allTextures");
  for (let i = 1; i <= rounds; i++) {
    const k = games[(i-1) % games.length];
    await page.evaluate(k => { App.sess.T.S.mode="room"; App.sess.act("lob",k); App.sess.act("start"); }, k);
    await page.waitForFunction(k => App.sess.S.game === k && document.querySelector("#app").dataset.dish === k, k);
    await page.waitForTimeout(320);
    assert.equal(await page.evaluate(() => window.locks), 1, k);
    if (i === 3) {
      await menu();
      // 動作遊戲的計時和交分數都在畫圖迴圈裡，開選單不能變成暫停
      await page.evaluate(() => { window.draws = 0; }); await page.waitForTimeout(600);
      assert(await page.evaluate(() => window.draws > 0 && window.locks === 1), "開選單時對戰要繼續");
      await page.evaluate(() => { App.sheet = null; App.up(); });
      await page.waitForFunction(() => window.draws > 0 && window.locks === 1);
    }
    await page.evaluate(() => App.sess.act("menu"));
    // 不保留上一局的元素參照，讓瀏覽器可以回收。
    await page.locator(".lob").waitFor();
    assert.equal(await page.evaluate(() => window.locks), 1);
    await page.clock.fastForward(180000);
    if (i % games.length) continue;
    await page.waitForTimeout(1700);
    await cd.send("HeapProfiler.collectGarbage");
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    await cd.send("HeapProfiler.collectGarbage");
    const {nodes, jsEventListeners} = await cd.send("Memory.getDOMCounters");
    const sample = await page.evaluate(() => [document.querySelectorAll("*").length, timers.size, stage.r.info.memory.geometries, stage.r.info.memory.textures, resources.Buffer, resources.Texture]);
    sample.splice(1,0,nodes,jsEventListeners);
    samples.push(sample);
    console.log([i,i*3,...sample].join(","));
  }
  assert.deepEqual(errors, []);
  const limits = [4,50,6,2,2,3,12,4];
  for (const s of samples.slice(1)) s.forEach((n,i) => assert(n <= samples[0][i]+limits[i], "資源未回收 "+JSON.stringify(samples)));
  console.log("PASS");
} finally {
  await browser?.close();
  server.close();
}
