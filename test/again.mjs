// 同一晚同一款玩第二次：換款會釋放圖片，第二次進場不能出錯，也不能少畫東西。
import { chromium, bin } from "./lib/browser.mjs";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname, resolve } from "node:path";
import { GAMES } from "../shared/games.js";
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".webmanifest": "application/manifest+json" };
const server = createServer((q, r) => { const u = new URL(q.url, "http://x").pathname, f = resolve("." + (u === "/" ? "/index.html" : u)); try { if (!TYPE[extname(f)]) throw 0; const d = readFileSync(f); r.writeHead(200, { "content-type": TYPE[extname(f)] }).end(d); } catch { r.writeHead(404).end(); } });
await new Promise(ok => server.listen(8097, "localhost", ok));
const base = "http://localhost:" + server.address().port, browser = await chromium.launch({ executablePath: bin, args: ["--mute-audio"] });
const page = await browser.newPage({ viewport: { width: 390, height: 760 } }), bad = []; let cur = "", errs = 0;
page.on("pageerror", e => { errs++; if (!bad.some(b => b.startsWith(cur))) bad.push(cur + " " + e.message.slice(0, 160)); });
await page.addInitScript(() => { localStorage.setItem("ht.mute", "1"); const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; });
await page.route("https://**", r => r.abort());
await page.goto(base + "/?guest=" + encodeURIComponent("小東"));
await page.getByText("跟電腦練", { exact: true }).first().click();
await page.waitForFunction(() => window.App?.sess?.mode === "solo");
const games = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(GAMES).filter(k => GAMES[k].f === "arcade" || GAMES[k].live);
// 先走完一輪，再走第二輪，中間一定隔著別款
try {
  for (let n = 1; n <= 2; n++) for (const k of games) {
    cur = `${k} 第 ${n} 次`;
    console.log(cur);
    const ok = await page.evaluate(k => { App.sess.act("menu"); App.sess.act("lob", k); App.sess.act("start"); if (App.sess.S.g?.ph === "ready") App.sess.act("go"); return App.sess.S.game === k && !!App.sess.S.g; }, k);
    if (!ok) throw Error(cur + " 未成功開局");
    await page.waitForFunction(() => App.sess.S.g?.ph !== "count", null, { timeout: 9000 });
    await page.waitForTimeout(350);
    const broken = await page.evaluate(k=>{
      const area = document.querySelector(k === "react" ? "#app .rx" : k === "timer" ? "#app .readPlay .readStop" : "#app canvas, #app .pan, #app .tmb, #app .arc");
      return /NaN|undefined/.test(document.body.innerText) || !!document.querySelector(".brokenPage") ||
        !area || !area.getClientRects().length || (["react","timer"].includes(k) && !area.innerText.trim());
    }, k);
    if (broken) bad.push(cur + " 顯示異常");
  }
  console.log(games.length, "款各進兩次，頁面錯誤", errs, bad);
} finally { await browser.close(); server.close(); }
process.exitCode = bad.length ? 1 : 0;
