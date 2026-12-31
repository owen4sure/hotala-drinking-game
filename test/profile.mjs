import { chromium, bin } from "./lib/browser.mjs";
import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { extname, resolve } from "node:path";
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { cast } from "../shared/look.js";
import { freePort } from "./lib/port.mjs";
const PORT = await freePort();

// 每次 launch 使用獨立暫存目錄。參數為輸出目錄、CPU 倍率、home 或 room、cold 或 plain。
const [dir = "/private/tmp/ht27-Y", rate = "1", action = "home", mode = "cold"] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const server = createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  const file = resolve("." + (path === "/" ? "/index.html" : path));
  const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webmanifest": "application/manifest+json" }[extname(file)];
  if (!type || !file.startsWith(resolve(".") + "/")) return res.writeHead(404).end();
  try { res.setHeader("content-type", type); res.end(readFileSync(file)); }
  catch { res.writeHead(404).end(); }
});
const browser = await chromium.launch({ executablePath: bin, args: ["--mute-audio", "--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost"] });
const origin = `http://localhost:${PORT}`, errors = [];
try {
  await new Promise(ok => server.listen(PORT, "localhost", ok));
  const page = await browser.newPage({ viewport: { width: 390, height: 760 }, hasTouch: true, reducedMotion: process.argv[6] || "reduce" });
  page.on("pageerror", e => { console.error(e.message); errors.push(e.message); });
  await page.route("https://**", route => route.abort());
  await page.route(origin + "/room", route => route.fulfill({ json: { code: "ABCD" } }));
  let bill;
  await page.routeWebSocket(`ws://localhost:${PORT}/ws**`, socket => socket.onMessage(data => {
    const m = JSON.parse(data);
    if (m.t !== "hi") return;
    const table = new Table(freshState("room"));
    table.S.code = "ABCD";
    table.addPlayer(m.id, m.name, m.av);
    for (let i = 1; i < 10; i++) table.addPlayer("player" + i, "玩家" + i, cast(i));
    const send = () => socket.send(JSON.stringify({ t: "s", S: table.viewFor(m.id), now: Date.now() }));
    send();
    bill = () => { table.act(m.id, "bill"); send(); };
  }));
  await page.addInitScript(mode => {
    localStorage.setItem("ht.mute", "1");
    localStorage.setItem("ht.me", JSON.stringify({ av: [0, 0, 1, 2, 3, 4, 0, 0] }));
    window.lt = [];
    new PerformanceObserver(l => {
      for (const e of l.getEntries()) lt.push([Math.round(e.startTime), Math.round(e.duration)]);
    }).observe({ type: "longtask", buffered: true });
    const proto = WebGL2RenderingContext.prototype;
    if (mode === "cold") {
      // 全新資料夾仍可能命中 Metal 快取。只有壓測才加極小頂點偏移。
      const salt = Math.random() * 1e-12, src = proto.shaderSource;
      proto.shaderSource = function (shader, code) {
        if (code.includes("gl_Position =")) code = code.slice(0, code.lastIndexOf("}")) + "gl_Position.x+=" + salt + ";}";
        return src.call(this, shader, code);
      };
    }
    if (mode === "fallback") {
      const get = proto.getExtension;
      proto.getExtension = function (name) { return name === "KHR_parallel_shader_compile" ? null : get.call(this, name); };
    }
    addEventListener("pointerdown", e => {
      if (e.target.id !== "open") return;
      const start = e.timeStamp;
      function check() {
        if (!document.querySelector("#joining")?.offsetHeight && !window.App?.sess) return requestAnimationFrame(check);
        setTimeout(() => { window.response = performance.now() - start; }, 0);
      }
      requestAnimationFrame(check);
    }, true);
  }, mode);
  const cd = await page.context().newCDPSession(page);
  await cd.send("Emulation.setCPUThrottlingRate", { rate: Number(rate) });
  await page.goto(origin + "/?api=" + origin + "&guest=甲", { waitUntil: "commit" });
  const report = async name => {
    await page.waitForTimeout(150);
    const row = await page.evaluate(() => {
      const gl = document.getElementById("stage").getContext("webgl2");
      const gpu = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
      return { gpu, response: window.response, ms: performance.now() | 0, programs: window.stage?.r?.info.programs.length, tasks: lt.splice(0) };
    });
    console.log(mode, rate, name, JSON.stringify(row));
    assert.match(row.gpu, /Metal/);
  };
  const drawn = () => window.stage?.drawn && stage.r.info.render.calls && !stage.seating && !stage.pending && !stage.compiling;
  if (action === "room") {
    await page.waitForFunction(() => window.htReady && window.stage?.compiling);
    const box = await page.locator("#open").boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForFunction(() => window.response && window.App?.sess?.S?.players.length === 10 && stage.seat.size === 10);
    // 入座抽屜蓋住時，舞台會暫停繪製。
    await page.getByRole("button", { name:"自己挑", exact:true }).click();
    await page.waitForFunction(drawn);
    await page.waitForFunction(() => document.querySelector('#app img[src^="data:image/png"]')?.naturalWidth);
    await page.waitForTimeout(500);
    await report("十人");
    await page.screenshot({ path: dir + "/room.png" });
    // 逐一走共用舞台的道具，與桌況規則測試分開。
    for (const name of ["bowl", "cup", "cards", "king", "bottle", "bomb", "crate", "race", "shop", "idle"]) {
      await page.evaluate(name => {
        stage.set(name);
        if (name === "shop") {
          stage.shopSign("熱炒", true);
          stage.shopServe("player1", 4, true);
          stage.shopOpen([0, 1, 2, 3], 1, true);
        }
      }, name);
      await page.waitForFunction(drawn);
      await report(name);
    }
    bill();
    await page.waitForFunction(() => document.querySelector(".souvenir canvas.gp")?.dataset.mode === "3d");
    await report("合照");
    await page.locator(".souvenir canvas.gp").screenshot({ path: dir + "/bill.png" });
  } else {
    await page.waitForFunction(drawn); // 沒有平行編譯也要有 3D，只是第一次會頓一下
    await report("首頁");
    for (const [width, height] of [[375, 553], [390, 760], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(550);
      await page.screenshot({ path: dir + "/" + width + ".png" });
    }
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); server.close(); }
