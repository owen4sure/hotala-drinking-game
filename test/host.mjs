import { move } from "./lib/play.mjs";
// 主持人：核對各款目前的播報時機；別人的祕密一個字都不能唸出來
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.addEventListener = () => {}; globalThis.document = { hidden: false, addEventListener() {} }; globalThis.window = {}; globalThis.location = { search: "", hostname: "x", origin: "x", pathname: "/", hash: "" };
const { cue, drinks, choose, WHY, ROAST } = await import("../js/host.js"), { Table, freshState } = await import("../shared/engine.js"), { GAMES, has } = await import("../shared/games.js"), fs = await import("node:fs");
let bad = 0; const fail = m => { bad++; console.log("✗", m); }, show = process.argv.includes("-v");
// 喝的理由打錯字就永遠用不到
const src = ["games", "engine", "live", "haunt", "raid", "sneak", "quip", "brow", "shout", "tug", "rush", "slide", "soup", "sign", "react", "votes", "talk", "sheep", "gossip"].map(f => fs.readFileSync(new URL(`../shared/${f}.js`, import.meta.url), "utf8")).join("");
// 分隊理由是結算時組出來的，直接核對實際扣口。
const reasons = new Set();
for (const k of ["tank","gun","floor","sumo","tag","seat"]) {
  const t = new Table(freshState("room"));
  for (const id of ["a","b","c","d"]) t.addPlayer(id,id);
  t.begin(k);
  const g = t.S.g;
  move(t,"a");
  Object.assign(g,{order:t.ids,A:["a","b"],B:["c","d"],nt:2,cpu:{},tms:{a:0,b:0,c:1,d:1}});
  const rows=t.ids.map((id,i)=>({id,tm:i>>1,k:0,rd:2-(i>>1),n:-(i>>1),ko:0,misses:i>>1}));
  GAMES[k].over(t,g,Object.assign(rows,{sc:[0,-2]}));
  const why=t.S.sip?.why;
  if (!why?.startsWith("整隊") || !WHY[why]?.length || g.lose.join()!=="c,d") fail(k+" 分隊理由 "+why);
  reasons.add(why);
}
for (const w in WHY) { if (!src.includes(w) && !reasons.has(w) && !Object.values(GAMES).some(d => d.score && "整隊"+d.why === w)) fail("沒有這個喝的理由：" + w); if (!WHY[w].length) fail("沒有台詞：" + w); }
for (const t of [...Object.values(WHY).flat(), ...ROAST]) if (t.length > 32 || /—|[a-z]{2}/i.test(t)) fail("台詞太長或有怪字：" + t);
const P = i => ({ id: "p" + i, name: ["阿明🍺", "小美", "老闆", "志明", "佳佳", "大頭"][i], on: 1 }), S = { players: [0, 1, 2, 3, 4, 5].map(P) };
const T = (who, n, why) => { const t = drinks(S, { who, n, why }); if (show) console.log("  ", t); return t; };
if (!T(["p0"], 1, "手最慢").startsWith("阿明，喝一口")) fail("一個人"); T(["p0"], 2, "手最慢"); if (/🍺|\{/.test(T(["p0", "p1"], 1, "最高票"))) fail("表情符號"); if (!T(S.players.map(p => p.id), 1, "x").startsWith("全桌，喝一口")) fail("全桌"); if (!T(["p0", "p1", "p2", "p3", "p4"], 1, "x").startsWith("除了大頭，全桌")) fail("除了誰");
const V = (lang, name, localService = true) => ({ lang, name, localService });
if (choose([V("zh-CN", "Tingting"), V("zh-TW", "Google 國語（臺灣）", false), V("zh-HK", "Sinji"), V("zh-TW", "Eddy"), V("zh-TW", "美佳")])?.name !== "美佳") fail("沒挑到美佳"); if (choose([V("zh-TW", "Google 國語", false)])) fail("不可以用線上語音"); if (choose([V("en-US", "Samantha")])) fail("沒有中文就不講");
// 每一款的題目句
const base = { players: S.players, on: 1 }, C = (game, g) => cue({ ...base, game, g: { r: 1, ...g } })?.[1];
const LINES = [C("never", { ph: "pick", q: "半夜去看前任的社群" }), C("bottle", { ph: "choose", t: "p1" }), C("gate", { ph: "flip", rd:1, out:"in" }), C("gate", { ph: "flip", rd:2, out:"miss" }), C("brow", { ph: "ready", t: "p1", by: ["p2"], log: [] }), C("soup",{ph:"ask",f:"晚餐為什麼沒人來？"}), C("likely", { ph: "pick", q: "在荒島上活到最後" }), C("minor", { ph: "pick", q: ["山", "海"] }), C("know", { ph: "pick", t: "p1", q: ["{n}最想要？", "吃", "睡", "玩", "錢"] }), C("quip", { ph: "vote", i: 0, q: "團名叫＿＿。", box: ["甲", "乙"] }), C("gossip",{ph:"guess",q:"誰最會炒飯",t:"p1"}), C("quip", { ph: "write" }), C("sign", { ph: "make",q:"熱炒店" }), C("sign", { ph: "vote", two: [{ t: "很會躲雨傘店" }, { t: "門口有狗" }] }), C("gossip",{ph:"pick"}), C("fib", { ph: "vote", q: "", box: [["甲"], ["乙"]] }), C("letter", { ph: "read", i: 0, box: [["", "我怕打雷"]] }), C("letter",{ph:"write",q:"想說什麼？"}), C("deep", { ph: "talk", t: "p0", q: "【全場】最近好嗎？" }), C("haunt", { ph: "ask", n: 1, q: "章魚有幾顆心臟？", o: [], hx: null }), C("bottle", { ph: "choose", t: "p3" }), C("bomb", { ph: "set", t: "p3", q: "分手的理由" }), C("wave", { ph: "guess", t: "p3", clue: "火鍋" })];
for(const k of ["brow","quip","sign","letter"]) if(C(k,{ph:k==="brow"?"recap":"show",t:"p1"})) fail(k+" 不該播報舊揭曉");
LINES.forEach((t, i) => { if (show) console.log("  ", t); if (!t || /undefined|null|[{}＿_【】]/.test(t)) fail("題目句 " + i + "：" + t); });
if (LINES[2]!=="第一輪，大家一起開牌！" || LINES[3]!=="第二輪，大家一起開牌！" || C("gate",{ph:"flip",rd:3,out:"post"})!=="第三輪，大家一起開牌！") fail("共翻不能替全桌喊同一結果");
// 祕密：狀態裡塞了不該唸的東西，也不可以出現
const X = "祕密祕密"; for (const k in GAMES) for (const ph of ["word", "clue", "choose", "draw", "bid", "play", "race", "bet", "guess", "give", "write", "night", "talk", "vote", "ready", "spin"]) { let t; try { t = cue({ ...base, game: k, g: { r: 1, ph, two: [{ t: "甲" }, { t: "乙" }], t: "p1", from: "p1", first: "p1", i: 0, q: ["wave", "minor", "know"].includes(k) ? ["a", "b", "c", "d", "e"] : "q", box: [], word: X, w: [X, X], w2: [X, X], a: X, spy: ["p1"], tg: X, no: { p1: X }, ok: X } })?.[1]; } catch (e) { fail(k + " " + ph + " " + e.message); } if (typeof t === "string" && t.includes(X)) fail(k + " 在 " + ph + " 洩漏了祕密"); }
for (const k in GAMES) { const t = cue({ ...base, lob: k })[1]; const s = typeof t === "function" ? t() : t; if (/undefined/.test(s) || s.length > 60) fail("介紹 " + k + s); }
console.log(bad ? `主持人：${bad} 個問題` : `主持人 ok：${Object.keys(WHY).length} 種理由，${Object.values(WHY).flat().length + ROAST.length} 句`); process.exit(bad ? 1 : 0);
