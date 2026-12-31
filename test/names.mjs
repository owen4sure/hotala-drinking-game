// 防止名牌退回切字，並用瀏覽器實量中文、寬英文和表情。
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { chromium, bin } from "./lib/browser.mjs";
import { cleanName } from "../shared/look.js";
const root = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");
for (const f of readdirSync(new URL("js/", root)).filter(f => f.endsWith(".js"))) {
  const lines = read("js/" + f).split("\n");
  lines.forEach((line, i) => {
    // 酒瓶轉盤分成兩個 SVG text，兩段都保留。
    if (f === "play.js" && line.includes("name.slice(0,mid), name.slice(mid)")) return;
    assert.doesNotMatch(line, /(?:\.name\b|\braw\([^();]*\)|\bnm\([^();]*\)|\bwho\([^();]*\)|\bname\([^();]*\)|\blink\.from|\bteamName\([^();]*\))\)?\]?\s*\.(?:slice|substring|substr)\(|(?:\[\.\.\.[\w.]+\]|\bn)\.slice\(0,[^();]*\)\.join\(""\)/, f + ":" + (i + 1));
  });
}
const names = ["台北熱炒第一高手", "WWWWWWWW", "小🐯王大帥哥🍺喔", "一二三四五六七𠮷"];
for (const name of names) assert.equal(cleanName(name + "九"), name);
const server = createServer((req, res) => {
  const path = req.url;
  if (path === "/") return res.end("<!doctype html><meta charset=utf-8>");
  if (!["/js/fx.js", "/js/type.js"].includes(path)) return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type":"text/javascript" }).end(read(path.substring(1)));
});
await new Promise((resolve, reject) => server.on("error", reject).listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch({ executablePath:bin, headless:true, args:["--mute-audio","--disable-webgl"] });
  const page = await browser.newPage();
  await page.addInitScript(() => localStorage.setItem("ht.mute", "1"));
  await page.goto("http://127.0.0.1:" + server.address().port + "/");
  const rows = await page.evaluate(async names => {
    const { fitName, BODY, tagLayout } = await import("/js/fx.js");
    const ctx = document.createElement("canvas").getContext("2d");
    return names.flatMap(name => [[56,14,11],[64,16,13],[110,28,24],[220,26,24]].map(([room,size,min]) => {
      const fit = fitName(name,room,size,min);
      ctx.font = "900 " + fit.size + "px " + BODY;
      const width = Math.max(...fit.lines.map(t => ctx.measureText(t).width));
      const used = [], place = tagLayout();
      const add = id => place(id,used,375,553,180,200,fit.width/2+3,fit.height/2+2,[0,65]);
      const a = add(1), b = add(2);
      return { name,room,min,width,fit,cache:fit === fitName(name,room,size,min),clear:b.y-a.y >= fit.height };
    }));
  }, names);
  for (const {name,room,min,width,fit,cache,clear} of rows) {
    assert.equal(fit.lines.join(""), name);
    assert.ok(fit.lines.length <= 2 && fit.size >= min && cache && clear);
    assert.ok(width <= room && width <= fit.width + 1, JSON.stringify({name,room,width,fit}));
  }
  console.log("姓名原始碼、八字輸入、實量、快取與避讓 PASS", rows.length);
} finally {
  await browser?.close();
  server.close();
}
