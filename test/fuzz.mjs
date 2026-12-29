// 亂送資料也不能讓整桌當掉、卡住，或讓別人冒用身分。用法：node test/fuzz.mjs [每款動作數]
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
const N = +process.argv[2] || 2000, seed0 = +process.env.SEED || Date.now() % 1e6; let seed = seed0;
const rnd = n => (seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x9e3779b9 | 0, (seed >>> 0) % n), pick = a => a[rnd(a.length)];
const ODD = [null, undefined, -1, 0, 1, 2, 3, 1.5, 1e9, -1e9, "", "p1", "p99", "all", "y", "n", "x".repeat(500), "<img src=x onerror=1>", "constructor", "toString", "hasOwnProperty", [], [[]], [0, 0], ["p1", 1], [-1, 9e9], ["p0", "p0"], {}, { a: 1 }, { length: 3 }, true, false, [null], ["p2", "p1", "p3", "p0"]];
// 動作名稱直接從原始碼收集，新動作會自動測到
import { readdirSync, readFileSync } from "node:fs";
const names = new Set(["next", "go", "open", "light", "md", "mix", "side", "cheer", "side"]);
for (const f of readdirSync("shared")) if (f.endsWith(".js")) for (const m of readFileSync("shared/" + f, "utf8").matchAll(/\ba === "([a-zA-Z0-9]+)"|case "([a-zA-Z0-9]+)"/g)) names.add(m[1] || m[2]);
const A = [...names], bad = [], real = Date.now; let now = 1e12, stuck = 0;
Date.now = () => now;
for (const k of Object.keys(GAMES)) {
  const T = new Table(freshState("room"));
  for (let i = 0; i < 6; i++) T.addPlayer("p" + i, "人" + i, [0, 0]);
  const start = () => { T.act("p0", "lob", k); T.act("p0", "start"); };
  start(); let last;
  for (let i = 0; i < N; i++) {
    // 場上的人、已離席的人、不存在的人、亂給回合數
    const who = pick(["p0", "p1", "p2", "p3", "p4", "p5", "p99", "constructor"]), a = pick(A), g = T.S.g, r = rnd(12) ? g?.r : pick([null, -1, "1", g?.r - 1]);
    if (["bill", "menu", "lob", "cup", "plan", "stand"].includes(a) && who === "p0" && rnd(20)) continue;
    let x = pick(ODD); try { x = structuredClone(x); } catch {}
    last = [who, a, x];
    try {
      const boss = T.S.host, before = T.S.players.map(p => p.id).join();
      T.act(who, a, x, r);
      if (["p99", "constructor"].includes(who)) assert.equal(T.S.players.map(p => p.id).join(), before, "不在桌上的人改了名單");
      if (who !== boss && T.on(boss)) assert.equal(T.S.host, boss, "不是房主卻換了房主");
      now += rnd(400); if (T.S.g?.due && !rnd(3)) now = Math.max(now, T.S.g.due); T.pump();
      if (!(i % 10)) { for (const v of ["p0", "p3", "tv"]) JSON.stringify(T.viewFor(v)); }
    } catch (e) { bad.push(`${k} ${JSON.stringify(last)?.slice(0, 160)} ${T.S.g?.ph} ${e.message} ${e.stack.split("\n")[1]?.trim()}`); if (bad.length > 40) break; }
    if (T.S.players.filter(p => p.on).length < 6) for (let j = 0; j < 6; j++) if (!T.on("p" + j)) T.addPlayer("p" + j, "人" + j, [0, 0]);
    if (!T.S.g) start();
  }
  // 口數一定是正常的非負整數
  for (const p of T.S.players) if (!Number.isInteger(p.sips) || p.sips < 0) bad.push(`${k} ${p.id} 口數變成 ${p.sips}`);
  // 亂完之後，時間照走還能玩到結算或下一局
  if (T.S.g && !GAMES[k].free) { const c = T.S.cnt[k], r0 = T.S.g.r; for (let i = 0; i < 3000 && T.S.g?.ph !== "end"; i++) { now += 1000; T.pump(); } if (T.S.g?.ph !== "end" && T.S.g?.r === r0) stuck++; }
}
Date.now = real;
const uniq = [...new Map(bad.map(b => [b.replace(/\[.*?\] /, "").slice(0, 200), b])).values()];
if (uniq.length) { console.log("種子", seed0); uniq.forEach(b => console.log("✗", b)); process.exit(1); }
console.log(`亂數動作 ok：${Object.keys(GAMES).length} 款各 ${N} 個，動作種類 ${A.length}，等人才會動的 ${stuck} 款`);

// 先確保三隊真的開打，再亂送隊號、改名與選款。
for (const k of ["gun","rush","stack"]) {
  const T = new Table(freshState("room")); T.now = () => now;
  for (let i = 0; i < 9; i++) T.addPlayer("p" + i, "人" + i);
  for (const x of [["new"],["teams",3],["ready"],["game",k],["go"]]) assert(T.act("p0","cup",x));
  assert.equal(T.S.game,k);
  for (let i = 0; i < N; i++) {
    const id = "p" + (1 + rnd(8)), v = pick(ODD), g = T.S.g;
    T.act(id,pick(["score","team","side","next"]),v,g?.r);
    assert(!T.act(id,"cup",[pick(["mode","name","teams","game","go","new"]),v]));
    assert.equal(T.S.cup.pt.length,3);
    if (!i && k === "gun") T.act("p0","go",null,g.r);
    now += 25; T.pump();
  }
}
console.log("三隊亂數動作通過");
