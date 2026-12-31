import { chromium, bin } from "./lib/browser.mjs";
import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { extname, resolve } from "node:path";
import assert from "node:assert/strict";
import { freePort } from "./lib/port.mjs";
const PORT = await freePort();

async function main() {
  const label = process.argv[2] || "after", dir = (process.env.OUT || "/private/tmp/ht25-X") + "/";
  mkdirSync(dir, { recursive: true });
  const server = createServer((req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
    const file = resolve("." + (path === "/" ? "/index.html" : path));
    const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webmanifest": "application/manifest+json" }[extname(file)];
    if (!type || !file.startsWith(resolve(".") + "/")) return res.writeHead(404).end();
    try {
      const data = gzipSync(readFileSync(file));
      res.writeHead(200, { "Content-Type": type, "Content-Encoding": "gzip", "Content-Length": data.length, "Cache-Control": "max-age=600" }).end(data);
    } catch { res.writeHead(404).end(); }
  });
  const origin = `http://127.0.0.1:${PORT}`;
  const browser = await chromium.launch({ executablePath: bin, args: ["--mute-audio", "--disable-background-networking", "--enable-unsafe-swiftshader", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"] });
  const rows = [], errors = [], actions = {};
  const source = readFileSync("index.html","utf8");
  const critical = source.slice(source.indexOf("<style>"),source.indexOf("</style>")) + source.slice(source.indexOf("<body>"),source.indexOf('<p id="boot"'));
  if (label !== "before") assert(gzipSync(critical).length < 6000);
  async function setup() {
    const page = await browser.newPage({ viewport: { width: 390, height: 760 }, hasTouch: true });
    page.on("pageerror", e => { console.error(e.message); errors.push(e.message); });
    const cd = await page.context().newCDPSession(page);
    await cd.send("Network.enable");
    await cd.send("Network.setBlockedURLs", { urls: ["https://*", "wss://*"] });
    await page.addInitScript(() => {
      localStorage.setItem("ht.mute", "1");
      window.metrics = { cls: 0 };
      new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) metrics.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
      function tick() {
        const b = document.querySelector(".home>.b");
        if (b && b.offsetWidth && document.querySelector(".join .code")?.offsetWidth && !metrics.paint) metrics.paint = performance.now();
        if (metrics.paint && (window.htReady || window.App) && !metrics.ready) metrics.ready = performance.now();
        if (window.stage?.ok && stage.r.info.render.calls && metrics.ready) metrics.scene = performance.now();
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
    return { page, cd };
  }
  try {
    await new Promise(ok => server.listen(PORT, "127.0.0.1", ok));
    if (label !== "check") for (const [rate, latency] of [[400,400],[1600,150],[10000,70]]) {
      const { page, cd } = await setup();
      await cd.send("Network.emulateNetworkConditions", { offline:false, latency, downloadThroughput:rate*125, uploadThroughput:rate*125 });
      for (const warm of [false,true]) {
        await page.goto(origin + "/?guest=小明", { waitUntil:"commit" });
        await page.waitForFunction(() => metrics.paint, null, { timeout:60000 });
        if (!warm && rate === 400) await page.screenshot({timeout:120000,path:dir+label+"-paint.png" });
        await page.waitForFunction(() => metrics.scene, null, { timeout:60000 });
        await page.waitForTimeout(450);
        const row = await page.evaluate(() => ({ ...metrics, bytes:performance.getEntries().filter(e => ["resource","navigation"].includes(e.entryType)).reduce((n,e) => n+e.transferSize,0) }));
        rows.push({ rate, warm, ...row });
        console.log(rows[rows.length-1]);
        writeFileSync(dir+label+".json", JSON.stringify(rows,null,2));
      }
      if (rate === 10000) for (const [width,height] of [[375,553],[390,760],[844,390]]) {
        await page.setViewportSize({width,height});
        await page.waitForTimeout(550);
        await page.screenshot({timeout:120000,path:dir+label+"-"+width+".png"});
      }
      await page.close();
    }
    if (label !== "before") {
      for (const row of rows) {
        assert(row.paint < 2500 && row.ready < 8000 && row.cls < .01);
        if (!row.warm) assert(row.bytes > 150000 && row.bytes < 400000);
      }
      await interactions();
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
  // 模擬連線只送給該座位的桌況，不接正式服務。
  async function interactions() {
    const { Table, freshState } = await import("../shared/engine.js");
    for (const action of ["open", "join", "link"]) {
      const { page, cd } = await setup();
      let opens = 0, joins = 0;
      await page.route(`http://localhost:${PORT}/room`, async route => {
        if (route.request().method() === "POST") opens++;
        await route.fulfill({ json:{ code:"ABCD" }, headers:{ "access-control-allow-origin":origin } });
      });
      await page.routeWebSocket(`ws://localhost:${PORT}/ws**`, socket => {
        socket.onMessage(data => {
          const m = JSON.parse(data);
          if (m.t !== "hi") return;
          joins++;
          const table = new Table(freshState("room"));
          table.S.code = "ABCD";
          table.addPlayer(m.id,m.name,m.av);
          socket.send(JSON.stringify({ t:"s", S:table.viewFor(m.id), now:Date.now() }));
        });
      });
      await cd.send("Network.emulateNetworkConditions",{offline:false, latency:400, downloadThroughput:50000, uploadThroughput:50000});
      const url = origin + `/?api=http://localhost:${PORT}` + (action === "link" ? "#ABCD" : "&guest=小明");
      await page.goto(url, { waitUntil:"commit" });
      if (action === "open") {
        await page.locator("#open").evaluate(b => { b.click(); b.click(); });
      } else if (action === "join") {
        await page.fill("#number", "ａｂ-cd");
        await page.click("#quick button");
      } else {
        await page.fill("#nickname", "小明");
        await page.click("#identify button");
      }
      await page.waitForFunction(() => document.getElementById("message")?.textContent === "已入座 ABCD",null,{timeout:8000});
      const at = await page.evaluate(() => performance.now());
      actions[action] = Math.round(at);
      console.log(action, "本機回覆", actions[action]);
      assert(at < 8000);
      await cd.send("Network.emulateNetworkConditions",{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
      await page.waitForFunction(() => window.App?.sess?.S?.code === "ABCD");
      assert.equal(opens, action === "open" ? 1 : 0);
      assert.equal(joins, 1);
      assert.equal(await page.evaluate(() => App.sess.S.players[0].name), "小明");
      await page.close();
    }

    const { page } = await setup();
    await page.emulateMedia({ reducedMotion:"reduce" });
    let attempts = 0;
    await page.route("**/vendor/three.js", r => { attempts++; return r.abort(); });
    await page.goto(origin + "/?guest=小明");
    for (const [width,height] of [[375,553],[390,760],[844,390]]) {
      await page.setViewportSize({width,height});
      await page.screenshot({timeout:120000,path:dir+label+"-flat-"+width+".png"});
      assert(await page.evaluate(() => [".logo h1",".home>.b",".join input",".join button"].every(q => {
        const b = document.querySelector(q).getBoundingClientRect();
        return b.width > 0 && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight;
      })));
    }
    for (let n = 0; n < 70 && attempts < 4; n++) await page.waitForTimeout(100);
    assert.equal(attempts, 4);
    assert(await page.evaluate(() => document.documentElement.classList.contains("no3d")));
    await page.getByText("跟電腦練", {exact:true}).click();
    await page.waitForFunction(() => window.App?.sess?.mode === "solo");
    await page.unrouteAll();
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("sw.js");
      await navigator.serviceWorker.ready;
    });
    await page.context().setOffline(true);
    await page.reload();
    await page.getByText("跟電腦練", {exact:true}).click();
    await page.waitForFunction(() => window.App?.sess?.mode === "solo");
    await page.evaluate(() => { App.sess.act("lob","fib"); App.sess.act("start"); });
    await page.waitForFunction(() => App.sess.S.game === "fib");
    await page.close();
    writeFileSync(dir+label+"-actions.json", JSON.stringify(actions,null,2));
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
