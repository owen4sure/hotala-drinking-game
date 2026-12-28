// 主按鈕一定要黏在底下看得到。曾經為了怕擋到內容把它放開，房主反而找不到「開打」。
import fs from "node:fs";
import assert from "node:assert/strict";
const css = fs.readFileSync(new URL("../css/app.css", import.meta.url), "utf8");
const loose = [...css.matchAll(/([^{}]+)\{([^{}]*position:static[^{}]*)\}/g)].map(m => m[1].trim());
for (const sel of loose) {
  for (const one of sel.split(/,(?![^(]*\))/)) {
    if (/\.advance\b/.test(one)) assert.fail("主按鈕被放開了：" + one);
    if (/\.readyDock\b/.test(one)) assert.ok(/\[open\]|\.afterHours/.test(one), "準備鈕只能在展開紀錄或收工頁放開：" + one);
  }
}
assert.match(css, /\.pan>\.advance[^{]*\{position:sticky/);
console.log("主按鈕固定 通過");
