// 貼額頭：用真的裁判和真的畫面類別走完整局，逐支手機讀字、按按鈕。
// node test/f_brow.mjs 看　　把每個階段手機上的字和按鈕列出來
import assert from "node:assert/strict";

const noop = () => {}, show = process.argv[2] === "看";
let clock = 1e12;
Date.now = () => clock;

// ── 假畫面，只留 Preact 會用到的 ──
function el(tag) {
  const node = { localName: tag, nodeType: tag === "#text" ? 3 : 1, childNodes: [], attributes: [], attrs: {}, on: {}, style: { setProperty: noop },
    onclick: null, parentNode: null, namespaceURI: "http://www.w3.org/1999/xhtml", scrollHeight: 0, clientHeight: 0, offsetHeight: 40,
    classList: { toggle: noop, add: noop, remove: noop, contains: () => false }, getBoundingClientRect: () => ({ bottom: 0, top: 0, width: 0, height: 0 }),
    get children() { return node.childNodes.filter(c => c.nodeType === 1); },
    get firstChild() { return node.childNodes[0] || null; },
    get nextSibling() { const L = node.parentNode?.childNodes; return L?.[L.indexOf(node) + 1] || null; },
    setAttribute(k, v) { node.attrs[k] = String(v); }, removeAttribute(k) { delete node.attrs[k]; },
    addEventListener(k, f) { node.on[k] = f; }, removeEventListener(k) { delete node.on[k]; },
    contains(o) { for (; o; o = o.parentNode) if (o === node) return true; return false; },
    insertBefore(c, b) { c.parentNode?.removeChild(c); const L = node.childNodes; L.splice(b ? L.indexOf(b) : L.length, 0, c); c.parentNode = node; return c; },
    appendChild(c) { return node.insertBefore(c, null); },
    removeChild(c) { const L = node.childNodes; L.splice(L.indexOf(c), 1); c.parentNode = null; return c; },
    remove() { node.parentNode?.removeChild(node); }, getContext: () => null };
  return node;
}
const keep = { getItem: () => null, setItem: noop, removeItem: noop };
Object.assign(globalThis, {
  window: globalThis, innerWidth: 390, innerHeight: 760, devicePixelRatio: 1, localStorage: keep, sessionStorage: keep,
  location: { hostname: "test", search: "", hash: "", pathname: "/" }, addEventListener: noop, removeEventListener: noop,
  matchMedia: () => ({ matches: false, addEventListener: noop }), getComputedStyle: () => ({ getPropertyValue: () => "" }), Path2D: class {}, Image: class {},
  ResizeObserver: class { observe() {} disconnect() {} },
  document: { hidden: false, fonts: { ready: Promise.resolve(), addEventListener: noop }, documentElement: { classList: { contains: () => false } }, addEventListener: noop, removeEventListener: noop,
    getElementById: () => null, querySelector: () => null, createElement: el, createElementNS: (_, t) => el(t), createTextNode: d => Object.assign(el("#text"), { data: d }) },
  requestAnimationFrame: () => 0, cancelAnimationFrame: noop
});
const { h, render } = await import("../vendor/preact.js");
const { VIEW, RoundSummary, Drinkers } = await import("../js/play.js");
const { Table, freshState } = await import("../shared/engine.js");

const NAMES = ["小林", "阿明", "小美", "老闆", "阿德", "佩佩"];
function mk(n, mode = "room") {
  const T = new Table(freshState(mode));
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, NAMES[i] || "客" + i, [0, 0]);
  assert(T.act("p0", "lob", "brow")); assert(T.act("p0", "start"));
  return T;
}
const send = (T, p, a, x) => T.act(p, a, x, T.S.g.r);
const time = T => { clock = T.S.g.due; T.pump(); };
const flat = n => n.nodeType === 3 ? String(n.data) : n.childNodes.map(flat).join("");
const block = new Set(["h2", "p", "div", "header", "button", "strong", "section", "li"]);
const lines = n => n.nodeType === 3 ? String(n.data) : n.childNodes.map(lines).join("") + (block.has(n.localName) ? "／" : "");
const all = (n, f) => [...(f(n) ? [n] : []), ...n.childNodes.flatMap(c => all(c, f))];
// 一支手機現在的畫面。結算照 app.js 的順序：先「時間到」，解鎖後是帳單，再按才是回顧。
function phone(T, me, { stage = "play", screen = false, root = el("div") } = {}) {
  const S = T.viewFor(screen ? "tv" : me);
  const P = i => T.P(i), raw = i => T.P(i)?.name, nm = i => i === me ? "你" : raw(i);
  const c = { S, g: S.g, me, ids: T.ids, local: S.mode === "local", P, raw, nm, names: L => L.map(nm).join("、"), pic: () => "", pose: () => "", settled: stage !== "play", locked: stage === "play" && S.g.ph === "end",
    sess: { me, screen, mode: S.mode, S, now: () => clock, on: () => noop }, act: (a, x) => send(T, me, a, x) };
  render(stage === "bill" ? [h(RoundSummary, { c, more: noop })] : [stage === "review" ? h(Drinkers, { c }) : null, h(VIEW.brow, c)], root);
  const buttons = all(root, n => n.localName === "button");
  const out = { root, text: lines(root).replace(/[／\s]*／[／\s]*/g, "／").trim(), titles: all(root, n => n.localName === "h2").map(flat), buttons: buttons.map(flat),
    dead: buttons.filter(b => b.disabled || "disabled" in b.attrs).map(flat),
    tap(label) { const b = buttons.find(b => flat(b).includes(label)); assert(b, me + " 沒有「" + label + "」：" + out.text); const k = Object.keys(b.on).find(k => /click/i.test(k)); b.on[k].call(b, { type: k }); } };
  return out;
}
const seat = (T, id) => { const g = T.S.g; return id === g.t ? "猜的人" : g.by.includes(id) ? "隊友" : "對手"; };
function dump(T, title, opt) {
  if (!show) return;
  console.log("\n◆ " + title);
  for (const id of T.ids) { const v = phone(T, id, opt); console.log(`  ${seat(T, id)}${T.P(id).name}｜${v.text}${v.buttons.length ? "　鈕：" + v.buttons.join("、") : ""}`); }
}

if (show) {
  const T = mk(4), g = T.S.g;
  dump(T, "換人，等按開始");
  send(T, g.t, "start"); dump(T, "三秒舉手機");
  time(T); clock += 1000; dump(T, "出題中");
  send(T, g.by[0], "hit"); dump(T, "猜對");
  const foe = g.B[0]; send(T, foe, "foul"); dump(T, "對手抓犯規");
  time(T); clock += 1000; send(T, g.by[0], "skip"); dump(T, "跳過");
  time(T); time(T); dump(T, "換下一位");
  for (const [n] of [[2], [1], [2]]) { send(T, g.t, "start"); time(T); for (let i = 0; i < n; i++) { clock += 1000; send(T, g.by[0], "hit"); time(T); } time(T); }
  dump(T, "結束後兩秒"); dump(T, "結算帳單", { stage: "bill" }); dump(T, "本局回顧", { stage: "review" });
  { // 有人沒按開始
    const T = mk(4), g = T.S.g; while (g.ph !== "end") { if (g.ph === "ready" && g.k !== 1) send(T, g.t, "start"); else if (g.ph === "play" && !g.n) { clock += 1000; send(T, g.by[0], "hit"); } else time(T); }
    dump(T, "一人沒按開始，結算帳單 " + JSON.stringify([g.pt, g.errors, g.lose, g.why]), { stage: "bill" });
  }
  { // 同分比失誤
    const T = mk(4), g = T.S.g; while (g.ph !== "end") { if (g.ph === "ready") send(T, g.t, "start"); else if (g.ph === "play" && !g.n) { clock += 1000; send(T, g.by[0], g.k === 0 && !g.errors[0] ? "skip" : "hit"); } else time(T); }
    dump(T, "同分比失誤，結算帳單 " + JSON.stringify([g.pt, g.errors, g.lose, g.why]), { stage: "bill" }); dump(T, "同分比失誤，結束後兩秒"); dump(T, "同分比失誤，回顧", { stage: "review" });
  }
  { const T = mk(3), g = T.S.g; dump(T, "三人合作開場"); while (g.ph !== "end") time(T.S.g.ph === "ready" ? (send(T, g.t, "start"), T) : T); dump(T, "三人合作沒過，帳單", { stage: "bill" }); dump(T, "合作沒過，結束後兩秒"); }
}

// ── 以下是驗收 ──
// 每一輪照 hits 猜對，skips 裡的那幾輪跳過一題
function finish(T, hits, skips = []) {
  const g = T.S.g;
  for (let n = 0; g.ph !== "end" && n < 400; n++) {
    if (g.ph === "ready") { send(T, g.t, "start"); continue; }
    if (g.ph === "play") {
      if (g.n < hits(g)) { clock += 300; send(T, g.by.find(i => T.active(i)), "hit"); continue; }
      if (skips.includes(g.k)) { skips = skips.filter(k => k !== g.k); clock += 300; send(T, g.by[0], "skip"); continue; }
    }
    time(T);
  }
  assert.equal(g.ph, "end");
  return g;
}
let checked = 0;
// 結束那一刻和帳單，每支手機同一個標題、同一個原因、同樣多人要喝
function verdict(T, title, why) {
  const g = T.S.g;
  for (const me of T.ids) {
    const a = phone(T, me), b = phone(T, me, { stage: "bill" }), want = typeof title === "function" ? title(me) : title;
    assert.deepEqual(a.titles, [want], a.text);
    assert.deepEqual(b.titles, [want], b.text);
    assert(a.text.includes(why), a.text);
    assert(b.text.includes(why), b.text);
    checked++;
  }
}
for (const n of [4, 5, 6, 10, 12]) for (const lost of [0, 1]) {
  const T = mk(n), g = finish(T, g => g.side === lost ? 0 : 1);
  assert.deepEqual([...g.lose].sort(), [...(lost ? g.B : g.A)].sort());
  verdict(T, (lost ? "紅隊" : "藍隊") + "各喝一口", "只猜對 0 題，比對手少 " + g.pt[1 - lost] + " 題");
  const bill = phone(T, "p0", { stage: "bill" }).text; // 要喝的人排前面
  const last = bill.lastIndexOf("0 題喝一口"), first = bill.indexOf("1 題", bill.indexOf("合計") + 20);
  assert(last > 0 && first > last, bill);
}
{ const T = mk(4), g = finish(T, () => 1, [0, 1, 2]); assert.deepEqual(g.errors, [2, 1]); verdict(T, "藍隊各喝一口", "同樣猜對 2 題，跳過加犯規多 1 次"); }
{ const T = mk(4); finish(T, () => 1); verdict(T, "平手，沒人喝", "兩隊成績相同"); }
for (const n of [2, 3]) {
  let T = mk(n); finish(T, () => 1);
  verdict(T, "全桌各喝一口", "合力猜對 " + n + " 題，還沒到六題");
  T = mk(n); finish(T, () => 3);
  for (const me of T.ids) assert.deepEqual(phone(T, me).titles, ["挑戰成功，免喝"]);
}
{ // 有人中途走掉，只罰那一位，兩頁也要一樣
  const T = mk(6), g = T.S.g, gone = g.t;
  send(T, gone, "start"); time(T); clock += 1000; T.lost(gone);
  finish(T, () => 1);
  assert.deepEqual(g.lose, [gone]);
  verdict(T, me => (me === gone ? "你" : T.P(gone).name) + "喝一口", "未開始或離席");
}
{ // 換人時每支手機都說輪到誰、自己做什麼；按下去就換字
  const T = mk(4), g = T.S.g;
  for (let k = 0; k < 4; k++) {
    const name = T.P(g.t).name, foe = (g.side ? g.A : g.B)[0];
    for (const id of T.ids) {
      const v = phone(T, id), s = seat(T, id);
      assert.deepEqual(v.titles, ["輪到" + (s === "猜的人" ? "你" : name) + "猜"]);
      assert(v.text.includes({ 猜的人: "螢幕朝外貼額頭", 隊友: "你給提示", 對手: "你抓犯規" }[s]), v.text);
      assert.deepEqual(v.buttons, s === "猜的人" ? ["開始，三秒後出題"] : []);
    }
    phone(T, g.t).tap("開始"); assert.equal(g.ph, "lift");
    time(T); clock += 1000;
    const mate = phone(T, g.by[0]), word = g.word;
    assert.deepEqual(mate.titles, ["給" + name + "提示，猜對就按"]);
    assert.deepEqual(mate.buttons, ["猜對", "跳過"]);
    for (const id of T.ids) assert.equal(phone(T, id).text.includes(word), id === g.t, "題目只在額頭那支");
    // 按鈕要等 250 毫秒才開，這裡直接送，按鈕本身另外驗名字
    send(T, g.by[0], "hit"); assert.equal(g.n, 1);
    assert.deepEqual(phone(T, g.by[0]).titles, [word + " · 答對加一題"]);
    phone(T, foe).tap("犯規"); assert.equal(g.n, 0);
    assert(phone(T, g.by[0]).text.includes("判犯規"));
    time(T); time(T);
  }
  assert.equal(g.ph, "end");
}
{ // 額頭上那支：答對、犯規、跳過、時間到震得都不一樣，別人的手機不震
  const T = mk(4), g = T.S.g, felt = [];
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { vibrate: v => { if (v) felt.push(JSON.stringify(v)); } } });
  performance.now = () => clock;
  const sense = async id => { felt.length = 0; const v = phone(T, id); await new Promise(f => setTimeout(f, 300)); render(null, v.root); return felt.join(); };
  const t = g.t, seen = [];
  send(T, t, "start"); time(T); clock += 1000; assert.equal(await sense(t), "");
  send(T, g.by[0], "hit"); seen.push(await sense(t)); assert.equal(await sense(g.by[0]), "");
  clock += 300; send(T, g.B[0], "foul"); seen.push(await sense(t));
  time(T); clock += 1000; send(T, g.by[0], "skip"); seen.push(await sense(t));
  time(T); time(T); assert.equal(g.ph, "ready"); assert.notEqual(g.t, t);
  seen.push(await sense(t)); assert.equal(await sense(g.t), "");
  clock += 1000; assert.equal(await sense(t), "", "重新連線不補震");
  assert(seen.every(Boolean) && new Set(seen).size === 4, JSON.stringify(seen));
  while (g.ph !== "end") { if (g.ph === "play" && !g.n) { clock += 1000; send(T, g.by[0], "hit"); } else time(T); }
  assert.equal(await sense(g.log.at(-1).t), seen[3], "最後一位時間到也要震");
  { // 同一支手機一路不重新載入；同一階段重畫不重複震
    const T = mk(4), g = T.S.g, t = g.t, root = el("div"), wait = () => new Promise(f => setTimeout(f, 300));
    const look = async () => { felt.length = 0; phone(T, t, { root }); await wait(); phone(T, t, { root }); await wait(); return felt.join(); };
    send(T, t, "start"); assert.equal(await look(), ""); time(T); assert.equal(await look(), "");
    clock += 1000; send(T, g.by[0], "hit"); assert.equal(await look(), seen[0]);
    clock += 300; send(T, g.B[0], "foul"); assert.equal(await look(), seen[1]);
    time(T); assert.equal(await look(), ""); clock += 1000; send(T, g.by[0], "skip"); assert.equal(await look(), seen[2]);
    time(T); assert.equal(await look(), ""); time(T); assert.equal(await look(), seen[3]);
    render(null, root); // 不關掉的話倒數會一直跑，測試不會結束
  }
  console.log("震動　答對 " + seen[0] + "　犯規 " + seen[1] + "　跳過 " + seen[2] + "　時間到 " + seen[3]);
}
console.log("PASS 貼額頭：" + checked + " 支手機的結束畫面和帳單一致，輪到誰、按鈕、題目保密、震動");
