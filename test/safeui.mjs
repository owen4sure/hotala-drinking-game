// 一頁畫壞了，手機不能整晚報廢。用法：node test/safeui.mjs
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { chromium, bin } from "./lib/browser.mjs";
import { freePort } from "./lib/port.mjs";
const PORT = await freePort(), base = `http://127.0.0.1:${PORT}/`;
const server = createServer(async (q, r) => {
  try {
    const f = resolve("." + new URL(q.url, base).pathname.replace(/^\/$/, "/index.html"));
    const mime = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".png": "image/png" }[extname(f)];
    if (!mime || !f.startsWith(process.cwd() + "/")) throw Error();
    r.writeHead(200, { "content-type": mime }).end(await readFile(f));
  } catch { r.writeHead(404).end(); }
});
await new Promise(ok => server.listen(PORT, "127.0.0.1", ok));
let b;
try {
  b = await chromium.launch({ headless: true, executablePath: bin, args: ["--mute-audio", "--disable-webgl", "--disable-background-networking"] });
  const p = await b.newPage({ viewport: { width: 375, height: 553 }, hasTouch: true, isMobile: true, serviceWorkers: "block", reducedMotion: "reduce" });
  p.setDefaultTimeout(15000);
  const logs = []; p.on("console", m => m.type() === "error" && logs.push(m.text())); p.on("pageerror", e => logs.push("未接住 " + e.message));
  await p.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
  await p.addInitScript(() => { localStorage["ht.mute"] = "1"; });
  await p.goto(base + "?guest=小明");
  await p.getByText("跟電腦練", { exact: true }).first().click();
  await p.waitForFunction(() => window.App?.sess?.mode === "solo");
  // 喊菜已下架，改讓心裡讀秒的結算收到格式錯誤的成績列，驗證錯誤頁可復原。
  const broken = () => p.evaluate(() => {
    const s = App.sess, T = s.T; s.act("menu"); s.act("lob", "timer"); s.act("start");
    if (T.S.game !== "timer" || !T.S.g) throw Error("心裡讀秒未開局");
    T.end({ lose: [], sum: {}, fin: [null] }); delete T.S.g.tab; s.changed();
  });
  await broken();
  await p.locator(".brokenPage").waitFor();
  assert(logs.some(t => t.includes("畫面出錯")), "出錯要留下紀錄");
  assert(!logs.some(t => t.startsWith("未接住")), logs.join("\n"));
  for (const [width, height] of [[375, 553], [844, 390]]) {
    await p.setViewportSize({ width, height });
    for (const x of await p.locator(".brokenPage button").all()) { await x.click({ trial: true }); assert((await x.boundingBox()).height >= 44); }
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/broken${width}.png` });
  }
  await p.setViewportSize({ width: 375, height: 553 });
  // 換一款照常能玩，按鈕真的有反應
  await p.evaluate(() => { const s = App.sess; s.act("menu"); s.act("lob", "minor"); s.act("start"); });
  await p.locator(".brokenPage").waitFor({ state: "detached" });
  await p.locator(".pan .o").first().click();
  await p.waitForFunction(() => App.sess.me in App.sess.T.S.g.v || App.sess.T.S.g.ph !== "pick");
  // 出錯那頁按準備也接得下去
  await broken();
  await p.locator(".brokenPage").waitFor(); const r = await p.evaluate(() => App.sess.T.S.g.r);
  await p.waitForFunction(() => Date.now() - App.sess.T.S.g.since >= 2000);
  await p.getByText("準備，下一局", { exact: true }).click();
  await p.waitForFunction(r => App.sess.T.S.g && App.sess.T.S.g.r !== r && App.sess.T.S.g.ph !== "end", r);
  await p.locator(".brokenPage").waitFor({ state: "detached" });
  console.log("畫面復原 ok");
} finally { await b?.close(); server.close(); }
