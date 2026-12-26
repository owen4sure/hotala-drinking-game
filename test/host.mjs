// 主持人：每一款都由電腦玩過，看他唸了什麼；別人的祕密一個字都不能唸出來
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.addEventListener = () => {}; globalThis.document = { hidden: false, addEventListener() {} }; globalThis.window = {}; globalThis.location = { search: "", hostname: "x", origin: "x", pathname: "/", hash: "" };
const { cue, drinks, choose, WHY, ROAST } = await import("../js/host.js"), { Table } = await import("../shared/engine.js"), { GAMES, has } = await import("../shared/games.js"), fs = await import("node:fs");
let bad = 0; const fail = m => { bad++; console.log("✗", m); }, show = process.argv.includes("-v");
// 喝的理由打錯字就永遠用不到
const src = ["games", "live", "haunt", "sneak", "quip", "brow", "shout", "tug", "rush", "slide"].filter(f => fs.existsSync(new URL(`../shared/${f}.js`, import.meta.url))).map(f => fs.readFileSync(new URL(`../shared/${f}.js`, import.meta.url), "utf8")).join("");
for (const w in WHY) { if (!src.includes(w)) fail("沒有這個喝的理由：" + w); if (!WHY[w].length) fail("沒有台詞：" + w); }
for (const t of [...Object.values(WHY).flat(), ...ROAST]) if (t.length > 32 || /—|[a-z]{2}/i.test(t)) fail("台詞太長或有怪字：" + t);
const P = i => ({ id: "p" + i, name: ["阿明🍺", "小美", "老闆", "志明", "佳佳", "大頭"][i], on: 1 }), S = { players: [0, 1, 2, 3, 4, 5].map(P) };
const T = (who, n, why) => { const t = drinks(S, { who, n, why }); if (show) console.log("  ", t); return t; };
if (!T(["p0"], 1, "手最慢").startsWith("阿明，喝一口")) fail("一個人"); T(["p0"], 2, "手最慢"); if (/🍺|\{/.test(T(["p0", "p1"], 1, "最高票"))) fail("表情符號"); if (!T(S.players.map(p => p.id), 1, "x").startsWith("全桌，喝一口")) fail("全桌"); if (!T(["p0", "p1", "p2", "p3", "p4"], 1, "x").startsWith("除了大頭，全桌")) fail("除了誰");
const V = (lang, name, localService = true) => ({ lang, name, localService });
if (choose([V("zh-CN", "Tingting"), V("zh-TW", "Google 國語（臺灣）", false), V("zh-HK", "Sinji"), V("zh-TW", "Eddy"), V("zh-TW", "美佳")])?.name !== "美佳") fail("沒挑到美佳"); if (choose([V("zh-TW", "Google 國語", false)])) fail("不可以用線上語音"); if (choose([V("en-US", "Samantha")])) fail("沒有中文就不講");
// 每一款的題目句
const base = { players: S.players, on: 1 }, C = (game, g) => cue({ ...base, game, g: { r: 1, ...g } })?.[1];
const LINES = [C("never", { ph: "pick", q: "半夜去看前任的社群" }), C("brow", { ph: "ready", t: "p1", by: ["p2"], log: [] }), C("brow", { ph: "recap", t: "p1", by: ["p2"], n: 4 }), C("likely", { ph: "pick", q: "在荒島上活到最後" }), C("minor", { ph: "pick", q: ["山", "海"] }), C("know", { ph: "pick", t: "p1", q: ["{n}最想要？", "吃", "睡", "玩", "錢"] }), C("quip", { ph: "vote", i: 0, q: "團名叫＿＿。", box: ["甲", "乙"] }), C("quip", { ph: "show", i: 0, cur: { p: ["p1", "p2"], v: { p3: 1, p4: 1 }, win: 1, full: true } }), C("quip", { ph: "write" }), C("fib", { ph: "vote", q: "", box: [["甲"], ["乙"]] }), C("letter", { ph: "read", i: 0, box: [["", "我怕打雷"]] }), C("letter", { ph: "show", i: 0, box: [["p2", "我怕打雷"]] }), C("deep", { ph: "talk", t: "p0", q: "【全場】最近好嗎？" }), C("haunt", { ph: "ask", n: 1, q: "章魚有幾顆心臟？", o: [], hx: null }), C("bottle", { ph: "choose", t: "p3" }), C("bomb", { ph: "set", t: "p3", q: "分手的理由" }), C("wave", { ph: "guess", t: "p3", clue: "火鍋" })];
LINES.forEach((t, i) => { if (show) console.log("  ", t); if (!t || /undefined|null|[{}＿_【】]/.test(t)) fail("題目句 " + i + "：" + t); });
if (C("haunt", { ph: "ask", n: 1, q: "x", o: [], hx: "dark" }) !== undefined) fail("停電題不能幫忙唸");
// 祕密：狀態裡塞了不該唸的東西，也不可以出現
const X = "祕密祕密"; for (const k in GAMES) for (const ph of ["word", "clue", "choose", "draw", "bid", "play", "race", "bet", "guess", "give", "write", "night", "talk", "vote", "ready", "spin"]) { let t; try { t = cue({ ...base, game: k, g: { r: 1, ph, t: "p1", from: "p1", first: "p1", i: 0, q: ["wave", "minor", "know"].includes(k) ? ["a", "b", "c", "d", "e"] : "q", box: [], word: X, w: [X, X], w2: [X, X], a: X, spy: ["p1"], tg: X, no: { p1: X }, ok: X } })?.[1]; } catch (e) { fail(k + " " + ph + " " + e.message); } if (typeof t === "string" && t.includes(X)) fail(k + " 在 " + ph + " 洩漏了祕密"); }
for (const k in GAMES) { const t = cue({ ...base, lob: k })[1]; const s = typeof t === "function" ? t() : t; if (/undefined/.test(s) || s.length > 60) fail("介紹 " + k + s); }
console.log(bad ? `主持人：${bad} 個問題` : `主持人 ok：${Object.keys(WHY).length} 種理由，${Object.values(WHY).flat().length + ROAST.length} 句`); process.exit(bad ? 1 : 0);
