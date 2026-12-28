// node test/look2.mjs 可另帶瀏覽器量測目錄
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GAMES } from "../shared/games.js";
import { Table, freshState } from "../shared/engine.js";

const css = readFileSync(new URL("../css/app.css", import.meta.url), "utf8");
const palette = Object.fromEntries([...css.matchAll(/--([a-z0-9]+):#([0-9a-f]{6})\b/gi)].map(m => [m[1], m[2]]));
function light(hex) {
  const [r,g,b] = hex.match(/../g).map(x => parseInt(x, 16) / 255)
    .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return .2126*r + .7152*g + .0722*b + .05;
}
for (const [fg,bg] of [["mute","paper2"],["red","paper2"],["grn","paper"],["ink","yel"],["cream","red"],["cream","grn"]]) {
  const ratio = light(palette[fg]) / light(palette[bg]);
  assert.ok(Math.max(ratio, 1/ratio) >= 4.5, fg + " / " + bg);
}

// 舊手機送來的強制開局不能算成全桌準備
const T = new Table(freshState("room"), { onEnd() {} });
let clock = Date.now();
T.now = () => clock;
for (let i = 0; i < 10; i++) T.addPlayer("p"+i, "玩家"+i, [0,0]);
const host = T.S.host;
T.act(host, "lob", "bomb");
T.act(host, "start");
T.act(host, "light", null, T.S.g.r);
clock = T.S.g.due + 1;
T.pump();
const r = T.S.g.r;
assert.equal(T.S.g.ph, "end");
clock += 16000;
for (const id of T.ids.slice(0,9)) T.act(id, "next", null, r);
T.act(T.ids.find(i => i !== host), "next", "all", r); // 客人不能硬開
assert.equal(T.S.g.ph, "end");
assert.equal(Object.keys(T.S.g.rdy).length, 9);
T.act(T.ids[9], "next", null, r);
assert.equal(T.S.g.ph, "set");
console.log("PASS 色票對比、十人準備與舊版開局訊息");

const dir = process.argv[2];
if (dir) {
  for (const width of [360,375,390,844]) {
    const pages = JSON.parse(readFileSync(dir + "/" + width + ".json", "utf8"));
    for (const k in GAMES) {
      assert.ok(pages[k+"_intro"], k+" 缺說明");
      if (!GAMES[k].free) {
        assert.ok(pages[k+"_end"], k+" 缺結算");
        assert.ok(pages[k+"_readywait"], k+" 缺準備等待");
      }
    }
    const failures = [];
    for (const [name, page] of Object.entries(pages)) {
      for (const metric of ["small","low","big","blocked"]) {
        if (page[metric].length) failures.push([name, metric, page[metric][0]]);
      }
    }
    assert.deepEqual(failures, [], width+" 寬的畫面有異常 "+JSON.stringify(failures.slice(0,5)));
    console.log("PASS", width, Object.keys(pages).length, "個瀏覽器量測樣本");
  }
}
