// 吹牛骰：真的裁判配真的畫面，跑在可控時鐘上。
// 用法：node test/f_liar.mjs          測試
//       node test/f_liar.mjs walk     把一局每個階段手機上的字和按鈕列出來
//       node test/f_liar.mjs sim 2000 量一局幾手、多久、多少人輪得到、抓的人勝率
import assert from "node:assert/strict";
const MODE = process.argv[2] || "test";

// ── 可控時鐘 ──
const breathe = globalThis.setImmediate, noop = () => {};
let clock = 1.8e12, seq = 0, jobs = new Map();
const later = (f, ms = 0, every = 0) => { jobs.set(++seq, { at: clock + Math.max(0, +ms || 0), f, every, n: seq }); return seq; };
Date.now = () => clock;
async function run(ms) {
  const until = clock + ms;
  for (;;) {
    await new Promise(r => breathe(r));
    let next = null;
    for (const j of jobs) if (!next || j[1].at < next[1].at || j[1].at === next[1].at && j[1].n < next[1].n) next = j;
    if (!next || next[1].at > until) { clock = until; return; }
    const [id, j] = next; clock = Math.max(clock, j.at);
    if (j.every) j.at = clock + j.every; else jobs.delete(id);
    j.f();
  }
}
// ── 假畫面，只留 Preact 會用到的 ──
function el(tag) {
  const node = { localName: tag, nodeType: tag === "#text" ? 3 : 1, childNodes: [], attributes: [], attrs: {}, on: {}, style: { setProperty: noop, removeProperty: noop }, dataset: {},
    classList: { contains: () => false, add: noop, remove: noop, toggle: noop }, onclick: null, onpointerdown: null, onpointerup: null, oncontextmenu: null, onkeydown: null, onkeyup: null, onblur: null, parentNode: null, namespaceURI: "http://www.w3.org/1999/xhtml",
    get firstChild() { return node.childNodes[0] || null; },
    get nextSibling() { const L = node.parentNode?.childNodes; return L?.[L.indexOf(node) + 1] || null; },
    get children() { return node.childNodes.filter(c => c.nodeType === 1); },
    getBoundingClientRect: () => ({ width: 390, height: 760, top: 0, left: 0, bottom: 760 }), scrollHeight: 0, clientHeight: 0,
    setAttribute(k, v) { node.attrs[k] = String(v); }, removeAttribute(k) { delete node.attrs[k]; },
    addEventListener(k, f) { node.on[k.toLowerCase()] = f; }, removeEventListener(k) { delete node.on[k.toLowerCase()]; },
    contains(o) { for (; o; o = o.parentNode) if (o === node) return true; return false; },
    insertBefore(c, b) { c.parentNode?.removeChild(c); const L = node.childNodes; L.splice(b ? L.indexOf(b) : L.length, 0, c); c.parentNode = node; return c; },
    appendChild(c) { return node.insertBefore(c, null); },
    removeChild(c) { const L = node.childNodes; L.splice(L.indexOf(c), 1); c.parentNode = null; return c; },
    remove() { node.parentNode?.removeChild(node); }, getContext: () => null };
  return node;
}
const cls = n => n.attrs?.class || n.className || "";
const all = (n, f, out = []) => { if (f(n)) out.push(n); n.childNodes?.forEach(c => all(c, f, out)); return out; };
const byClass = (n, k) => all(n, x => (" " + cls(x) + " ").includes(" " + k + " "));
const text = n => n.nodeType === 3 ? String(n.data) : n.localName === "svg" && n.attrs["aria-label"] ? "[" + n.attrs["aria-label"] + "]" : n.childNodes.map(text).join("");
const buttons = n => all(n, x => x.localName === "button");
const off = b => !!(b.disabled || "disabled" in b.attrs);
const keep = { getItem: () => null, setItem: noop, removeItem: noop };
Object.assign(globalThis, {
  window: globalThis, innerWidth: 390, innerHeight: 760, devicePixelRatio: 1, localStorage: keep, sessionStorage: keep,
  location: { hostname: "test", search: "", hash: "", pathname: "/" }, addEventListener: noop, removeEventListener: noop,
  matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }), getComputedStyle: () => ({ getPropertyValue: () => "" }), Path2D: class {}, Image: class {},
  ResizeObserver: class { observe() {} disconnect() {} },
  document: { hidden: false, fonts: { ready: Promise.resolve(), addEventListener: noop }, documentElement: { classList: { contains: () => false } }, addEventListener: noop, removeEventListener: noop,
    getElementById: () => null, querySelector: () => null, elementFromPoint: () => null, createElement: el, createElementNS: (_, t) => el(t), createTextNode: d => Object.assign(el("#text"), { data: d }) },
  setTimeout: (f, ms) => later(f, ms), clearTimeout: id => jobs.delete(id), setInterval: (f, ms) => later(f, ms, ms), clearInterval: id => jobs.delete(id),
  requestAnimationFrame: f => later(() => f(clock), 16), cancelAnimationFrame: id => jobs.delete(id)
});
const { h, render } = await import("../vendor/preact.js");
const { VIEW, RoundSummary, ResultDock } = await import("../js/play.js");
const { Table, freshState } = await import("../shared/engine.js");
const { GAMES, minBid } = await import("../shared/games.js");

const NAMES = ["阿明", "小美", "老闆", "怡君", "大雄", "阿花", "阿輝", "志明", "春嬌", "小胖"];
let z = 7; const rnd = n => (z = z * 48271 % 2147483647) % n;
function table(n, mode = "room") {
  const T = new Table(freshState(mode)); T.rnd = rnd;
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, NAMES[i], [0, 0]);
  T.S.host = "p0"; assert(T.act("p0", "lob", "liar")); assert(T.act("p0", "start")); return T;
}
// 一支手機：動作晚 lag 毫秒才到裁判，畫面等裁判回來才換。
class Phone {
  constructor(T, me, lag = 0, screen = false) {
    Object.assign(this, { T, me, lag, screen, root: el("div"), sent: [] });
    this.S = structuredClone(T.viewFor(me)); this.draw();
  }
  act(a, x) { const r = this.S.g.r; this.sent.push([a, x]); later(() => { if (!this.lose) this.T.act(this.me, a, x ?? null, r); }, this.lag); later(() => this.pull(), this.lag * 2); }
  pull() { this.S = structuredClone(this.T.viewFor(this.me)); this.draw(); }
  // 跟 app.js 的 Play 同一套順序：開杯兩秒，再換結算單。
  draw() {
    const { S, me } = this, g = S.g, P = i => S.players.find(p => p.id === i), raw = i => P(i)?.name || "離席的人", nm = i => S.mode !== "local" && i === me ? "你" : raw(i);
    const settled = g.ph === "end" && clock >= g.since + 2000;
    const c = { S, g, me, P, raw, nm, names: L => L.map(nm).join("、"), ids: S.players.filter(p => p.on).map(p => p.id), boss: me === S.host, local: S.mode === "local", settled, locked: g.ph === "end" && !settled, openAt: g.since + 2000,
      pose: () => "", pic: () => "", act: (a, x) => this.act(a, x), sheet: noop, stage: {}, sess: { me, S, mode: S.mode, screen: this.screen, now: () => clock, on: () => noop, send: noop } };
    render(settled && !this.screen ? h("div", null, h(RoundSummary, { c, key: g.r }), h(ResultDock, { c })) : h(VIEW.liar, { ...c, key: "v" }), this.root);
  }
  get text() { return text(this.root); }
  button(t) { return buttons(this.root).find(b => text(b).includes(t)); }
  click(b) { if (typeof b === "string") b = this.button(b); assert(b, "找不到按鈕"); if (off(b)) return false; (b.on.click).call(b, { type: "click", preventDefault: noop }); return true; }
  hold(b = byClass(this.root, "myCup")[0]) { b.on.pointerdown.call(b, { type: "pointerdown", pointerId: 1, preventDefault: noop }); }
  close() { render(null, this.root); }
}
const show = (tag, p) => {
  const lines = []; (function walk(n) { if (n.localName === "button") return; const kids = n.childNodes.filter(c => c.nodeType === 3 || c.localName === "svg"); if (kids.length || /cupSum|die/.test(cls(n))) { const t = text(n).trim(); if (t) lines.push(t); return; } n.childNodes.forEach(walk); })(p.root);
  console.log(`\n【${tag}】\n  字：${lines.join(" ／ ")}\n  鈕：${buttons(p.root).map(b => text(b) + (off(b) ? "（灰）" : "")).join(" ｜ ")}`);
};
const rig = (T, hands) => { const g = T.S.g; g.ids.forEach((id, i) => g.d[id] = hands[i]); return g; };
const bid = (T, n, f) => assert(T.act(T.S.g.t, "bid", [n, f], T.S.g.r) !== false);

if (MODE === "walk") { await walk(); process.exit(0); }
if (MODE === "sim") { sim(+process.argv[3] || 2000); process.exit(0); }

{ // 起喊留得出加喊的空間，一點照樣不能喊
  for (const [n, base] of [[2, 3], [4, 5], [6, 8], [10, 13]]) {
    const g = table(n).S.g; assert.equal(g.base, base); assert(base < n * 5 / 3 - .3, "第一聲就喊到平均值");
  }
}
{ // 局長：電腦對打不再一聲就散，抓的人和喊的人都有得贏，也不會喊不完
  for (const n of [2, 4, 10]) {
    let hands = 0, one = 0, right = 0, seen = 0, ms = 0; const N = 1500;
    for (let k = 0; k < N; k++) {
      const T = table(n), g = T.S.g, at = clock;
      while (g.ph !== "end") { const [a, x, w] = GAMES.liar.bot(T, g, g.t); clock += w; T.act(g.t, a, x, g.r); }
      hands += g.log.length; one += g.log.length === 1; right += g.loser !== g.by; seen += new Set([...g.log.map(b => b[0]), g.by]).size / n; ms += clock - at;
    }
    assert(one / N < .25, n + " 人一聲就抓 " + one / N); assert(hands / N > 2.5, n + " 人平均只喊 " + hands / N);
    assert(right / N > .4 && right / N < .7, n + " 人抓對 " + right / N); assert(seen / N > .65, n + " 人輪得到 " + seen / N); assert(ms / N < 20000);
  }
}
{ // 按下喊出去：網路還沒回來，按鈕當場變，連點只送一次
  const T = table(3), g = T.S.g, me = g.t, p = new Phone(T, me, 400); await run(20);
  assert(off(p.button("喊出去")), "沒選點數不能喊");
  p.click(p.button("[4點]")); await run(20); p.click("喊出去"); await run(40);
  assert(off(p.button("喊了！"))); assert(!p.click("喊了！")); assert.equal(p.sent.length, 1); assert.equal(g.bid, null);
  await run(900); assert.deepEqual(g.bid, [g.base, 4, me]); assert(!p.button("喊了！")); assert(p.text.includes("你喊了")); p.close();
}
{ // 按下抓：一樣當場變；線路漏掉這一手，兩秒後按鈕回來，再按抓得到
  const T = table(3), g = T.S.g, by = g.t; bid(T, g.base, 3);
  const p = new Phone(T, g.ids.find(i => i !== by), 300); await run(20);
  p.lose = true; p.click("抓！"); await run(40); assert(off(p.button("抓了！"))); await run(1500); assert(off(p.button("抓了！")));
  await run(700); assert.equal(g.ph, "bid"); assert(!off(p.button("抓！")), "漏收後按鈕沒還回來");
  p.lose = false; p.click("抓！"); await run(700); assert.equal(g.ph, "end"); p.close();
}
{ // 還沒收到結果時別人先喊了：新的喊價可以馬上再抓
  const T = table(4), g = T.S.g; bid(T, g.base, 3); const next = g.t, me = g.ids.find(i => i !== next && i !== g.bid[2]);
  const p = new Phone(T, me, 300); await run(20); p.click("抓！"); await run(40); bid(T, g.base, 5); p.pull(); await run(40);
  assert(!off(p.button("抓！")), "舊的那一下卡住新的喊價"); p.close();
}
{ // 輪到誰：每支手機都寫得出來；沒輪到的看不到喊價鍵，喊的人不能抓自己，旁邊的人看不到手牌
  const T = table(4), g = T.S.g; bid(T, g.base, 2);
  for (const id of g.ids) {
    const p = new Phone(T, id); await run(20);
    assert(p.text.includes(id === g.t ? "換你喊" : "等" + T.P(g.t).name)); assert.equal(!!p.button("喊出去"), id === g.t); assert.equal(!!p.button("抓！"), id !== g.bid[2]);
    assert.deepEqual(Object.keys(p.S.g.d), [id]); assert.equal(byClass(byClass(p.root, "handDice")[0], "die").length, 0);
    p.hold(); await run(20); assert.equal(byClass(byClass(p.root, "handDice")[0], "die").length, 5); p.close();
  }
}
// 結果：開杯兩秒內就寫出誰喝，結算單寫誰喝、為什麼，加一句嘴砲
for (const [name, hands, n, want, drink, open, joke] of [
  ["吹破", [[2, 3, 3, 4, 6], [5, 5, 2, 3, 4], [6, 2, 3, 4, 4]], 6, 2, "喊", "不夠，", "半顆都沒有，還敢喊 6 個！"],
  ["幫湊足", [[2, 3, 3, 4, 6], [5, 5, 2, 3, 4], [1, 5, 5, 5, 4]], 5, 6, "抓", "夠了，", "剛好幫對方湊足！"],
  ["照樣抓錯", [[5, 5, 5, 1, 1], [5, 5, 2, 3, 4], [2, 3, 4, 6, 6]], 5, 7, "抓", "夠了，", "照樣抓錯！"],
]) {
  const T = table(3), g = rig(T, hands); g.t = g.ids[0]; const by = g.ids[0], hit = g.ids[2];
  bid(T, n, 5); T.act(hit, "catch", null, g.r); assert.equal(g.n, want, name); const loser = drink === "喊" ? by : hit;
  assert.deepEqual(g.lose, [loser]);
  for (const id of g.ids) {
    const p = new Phone(T, id), who = id === loser ? "你" : T.P(loser).name; await run(20);
    const line = all(p.root, x => x.localName === "h2").find(x => text(x).endsWith("喝！")); assert(line, name + " 開杯沒寫誰喝"); assert.equal(text(line), open + who + "喝！");
    const last = Math.max(...all(p.root, x => /--at:/.test(x.attrs.style || x.style.cssText || "")).map(x => parseFloat((x.attrs.style || x.style.cssText).split("--at:")[1]))), at = +/(\d+)ms both/.exec(line.attrs.style || line.style.cssText)[1];
    assert(last > 900 && at > last && at <= 1400, `${name}：骰子 ${last} ms 數完，${at} ms 才寫誰喝`);
    assert.equal(byClass(p.root, "cupHand").length, 3); p.close();
  }
  await run(2100);
  for (const id of g.ids) {
    const p = new Phone(T, id); await run(20); const t = p.text;
    assert(t.startsWith((id === loser ? "你" : T.P(loser).name) + "喝一口")); assert(t.includes(`喊 ${n} 顆，實際 ${want} 顆`)); assert(t.includes(joke), t); assert(p.button("再一局")); p.close();
  }
  const tv = new Phone(T, "tv", 0, true); await run(20); assert(tv.text.includes(joke)); tv.close();
}
{ // 逾時沒有骰子台詞，也不會壞；一支手機輪流玩整局走得完
  const T = table(3), g = T.S.g; bid(T, g.base, 3); const late = g.t; clock = g.due; T.pump(); assert.deepEqual(g.lose, [late]);
  await run(2100); const p = new Phone(T, late); await run(20); assert(p.text.includes("沒在時間內出手")); assert.equal(byClass(p.root, "mealFact").length, 0); p.close();
  const L = table(4, "local"), q = L.S.g; L.act(q.t, "serve", null, q.r); bid(L, q.base, 3); L.act(q.t, "serve", null, q.r); const who = q.t; L.act(who, "catch", null, q.r); assert.equal(q.ph, "end");
  await run(2100); const one = new Phone(L, who); await run(20); assert(one.text.includes("喝一口") && !one.text.includes("你喝")); one.close();
}
console.log("PASS 吹牛骰：起喊、局長、按下回饋、漏收、輪到誰、手牌保密、開杯、結算、逾時、輪流玩");
process.exit(0);

async function walk() {
  const T = table(4), g = rig(T, [[2, 3, 3, 5, 6], [1, 5, 5, 2, 4], [6, 6, 3, 4, 2], [3, 4, 4, 6, 2]]); g.t = "p1";
  const A = new Phone(T, "p0", 300), B = new Phone(T, "p1", 300), both = async () => { await run(20); A.pull(); B.pull(); await run(20); };
  await both(); show("開局，小美先喊：阿明的手機", A); show("開局，小美先喊：小美的手機", B);
  B.hold(); await run(20); show("小美按住杯子", B);
  B.click(buttons(B.root).find(b => text(b).startsWith("[5點]"))); await run(20); show("小美選五點", B);
  B.click("喊出去"); await run(60); show("小美按下喊出去，網路還沒回來", B);
  await run(700); await both(); show("小美喊完：小美", B); show("小美喊完：阿明", A);
  bid(T, minBid(g, 6), 6); bid(T, minBid(g, 6), 6); await both(); show("輪到阿明", A);
  A.click("抓"); await run(60); show("阿明按下抓，網路還沒回來", A);
  await run(700); await both(); show("開杯中：阿明", A); show("開杯中：小美", B);
  await run(2100); await both(); show("結算：阿明", A); show("結算：小美", B);
  const TV = new Phone(T, "tv", 0, true); show("結算：電視", TV);
}
function sim(N) {
  const rows = [];
  for (const n of [2, 4, 6, 10]) {
    let hands = 0, ms = 0, seen = 0, right = 0, caught = 0, one = 0, close = 0, max = 0;
    for (let k = 0; k < N; k++) {
      const T = table(n), g = T.S.g, at = clock;
      while (g.ph !== "end") { const [a, x, w] = GAMES.liar.bot(T, g, g.t); clock += w; T.act(g.t, a, x, g.r); }
      hands += g.log.length; max = Math.max(max, g.log.length); ms += clock - at; seen += new Set([...g.log.map(b => b[0]), g.by]).size / n;
      one += g.log.length === 1; caught++; right += g.loser !== g.by; close += Math.abs(g.n - g.bid[0]) <= 1;
    }
    const p = x => (100 * x / N).toFixed(1) + "%";
    rows.push({ 人數: n, 平均喊幾次: +(hands / N).toFixed(2), 最多喊: max, 平均秒數: +(ms / N / 1000).toFixed(1), 輪得到的人: p(seen), 喊一次就抓: p(one), 抓對: p(right), 差一顆以內: p(close) });
  }
  console.table(rows);
}
