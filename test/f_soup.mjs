// 海龜湯：真的裁判接真的畫面元件，讀回每支手機上的字和按鈕。
// node test/f_soup.mjs        測試
// node test/f_soup.mjs walk   把一局每個階段印出來
import assert from "node:assert/strict";

let now = 1.8e12;
Date.now = () => now;
const noop = () => {};
// 只夠 Preact 掛畫面用的假 DOM，不算排版
class Node {
  constructor(type, tag) { Object.assign(this, { nodeType: type, localName: tag, nodeName: tag, childNodes: [], attributes: [], parentNode: null, style: { setProperty: noop }, onclick: null, on: {}, at: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false } }); }
  get firstChild() { return this.childNodes[0] || null; }
  get nextSibling() { const L = this.parentNode?.childNodes; return L ? L[L.indexOf(this) + 1] || null : null; }
  get children() { return this.childNodes.filter(n => n.nodeType === 1); }
  get ownerDocument() { return document; }
  insertBefore(n, ref) { n.parentNode?.removeChild(n); const L = this.childNodes, i = ref ? L.indexOf(ref) : L.length; L.splice(i, 0, n); n.parentNode = this; return n; }
  appendChild(n) { return this.insertBefore(n, null); }
  removeChild(n) { this.childNodes.splice(this.childNodes.indexOf(n), 1); n.parentNode = null; return n; }
  remove() { this.parentNode?.removeChild(this); }
  contains(n) { for (; n; n = n.parentNode) if (n === this) return true; return false; }
  setAttribute(k, v) { this.at[k] = String(v); }
  removeAttribute(k) { delete this.at[k]; }
  addEventListener(k, f) { this.on[k.toLowerCase()] = f; }
  removeEventListener(k) { delete this.on[k.toLowerCase()]; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
}
const doc = { createElement: t => new Node(1, t), createElementNS: (_, t) => new Node(1, t), createTextNode: t => Object.assign(new Node(3, "#text"), { data: t }),
  documentElement: new Node(1, "html"), addEventListener: noop, removeEventListener: noop, getElementById: () => null, fonts: { ready: Promise.resolve(), addEventListener: noop } };
Object.assign(globalThis, { window: globalThis, document: doc, addEventListener: noop, removeEventListener: noop, matchMedia: () => ({ matches: false, addEventListener: noop }),
  getComputedStyle: () => ({ getPropertyValue: () => "" }), innerWidth: 390, innerHeight: 760, location: { search: "", hostname: "localhost", href: "http://localhost/" },
  localStorage: { getItem: () => null, setItem: noop, removeItem: noop }, ResizeObserver: class { observe() {} disconnect() {} }, requestAnimationFrame: f => setTimeout(f, 0), cancelAnimationFrame: clearTimeout });

const { Table, freshState } = await import("../shared/engine.js");
const { VIEW } = await import("../js/play.js");
const { html, render } = await import("../vendor/preact.js");
const NAMES = ["小美", "阿明", "小林", "老闆", "阿傑", "小雨"];

function mk(n = 4, mode = "room") {
  const T = new Table(freshState(mode));
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, NAMES[i], [0, 0]);
  assert(T.act("p0", "lob", "soup")); assert(T.act("p0", "start"));
  return T;
}
const act = (T, p, a, x) => T.act(p, a, x, T.S.g.r);
function phone(T, me, View = VIEW.soup) {
  const S = JSON.parse(JSON.stringify(T.viewFor(me))), P = i => S.players.find(p => p.id === i), raw = i => P(i)?.name || i;
  const c = { S, g: S.g, me, P, raw, nm: raw, names: L => L.map(raw).join("、"), ids: S.players.filter(p => p.on).map(p => p.id), pic: () => "", pose: () => "", local: S.mode === "local",
    boss: me === S.host, sess: { screen: me === "tv", mode: S.mode || "room", now: () => now, on: () => noop, my: {} }, act: (a, x) => T.act(me, a, x, S.g.r), sheet: noop, settled: true };
  const root = new Node(1, "div"); root.namespaceURI = "http://www.w3.org/1999/xhtml";
  render(html`<${View} ...${c} c=${c}/>`, root);
  const lines = [], buttons = [], all = [];
  const text = n => n.nodeType === 3 ? String(n.data) : n.childNodes.map(text).join("");
  const walk = n => {
    if (n.nodeType === 3) { if (String(n.data).trim()) lines.push(String(n.data).trim()); return; }
    all.push(n);
    if (n.localName === "button") { buttons.push({ t: text(n), off: !!(n.disabled || n.at.disabled != null), node: n, tap: n.on.click }); return; }
    if (["p", "h2", "b", "strong", "label"].includes(n.localName)) { lines.push(text(n)); return; }
    n.childNodes.forEach(walk);
  };
  walk(root);
  return { lines, buttons, all, text: lines.join("｜"), press(t) { const b = buttons.find(b => b.t === t); assert(b && !b.off, "按不到 " + t + "：" + buttons.map(b => b.t)); b.tap.call(b.node, { type: "click" }); }, close() { render(null, root); } };
}
const show = (T, tag) => {
  const g = T.S.g; console.log(`\n== ${tag}（${g.ph}，剩 ${Math.ceil(((g.due || now) - now) / 1000)} 秒）`);
  for (const id of new Set([g.t || "p0", g.asker || "p1", T.ids.find(i => i !== g.t && i !== g.asker), "tv"])) {
    const v = phone(T, id); console.log(`  [${id === "tv" ? "電視" : T.P(id).name + (id === g.t ? "・湯主" : "")}] ${v.text}`);
    if (v.buttons.length) console.log("     按鈕 " + v.buttons.map(b => b.t + (b.off ? "(灰)" : "")).join(" / ")); v.close();
  }
};

if (process.argv[2] === "walk") {
  const T = mk(), g = T.S.g; show(T, "開局");
  now += 9000; act(T, g.t, "ans", 0); show(T, "第一題答是");
  now += 9000; act(T, g.t, "ans", 0); show(T, "第二題又答是");
  now += 9000; act(T, g.t, "hint"); show(T, "給提示");
  now += 9000; act(T, g.t, "solved"); show(T, "按猜中了");
  act(T, g.t, "winner", T.ids.find(i => i !== g.t)); show(T, "破案");
  const U = mk(), u = U.S.g; act(U, u.t, "ans", 1); now = u.due; U.pump(); show(U, "時間到");
  const W = mk(); now = W.S.g.due; W.pump(); show(W, "沒人問");
  const L = mk(3, "local"); show(L, "一支手機");
  console.log("  沒人問這局 early=" + W.S.g.early + " void=" + W.S.g.void);
  console.log("現在時間 " + new Date(performance.timeOrigin + performance.now()).toLocaleTimeString("zh-TW", { timeZone: "Asia/Taipei", hour12: false }));
  process.exit();
}

const guests = T => T.ids.filter(i => i !== T.S.g.t);
const see = (T, id) => { const v = phone(T, id); v.close(); return v; };
let rounds = 0;
for (const n of [3, 4, 6]) {
  // 每一題只有該開口的人看到「輪到你」，其他手機看到他的名字
  const T = mk(n), g = T.S.g, name = i => T.P(i).name;
  for (let q = 0; q < n * 2; q++) {
    for (const id of [...T.ids, "tv"]) {
      const v = see(T, id);
      assert.equal(v.text.includes("輪到你"), id === g.asker, "輪到誰 " + id);
      if (id === g.asker) assert(v.text.includes("輪到你，開口問" + name(g.t)));
      else if (id !== g.t) assert(v.text.includes("輪到" + name(g.asker) + "提問"));
      if (id !== g.t) assert(!v.buttons.length && !v.text.includes(g.bt), "猜的人沒有按鈕也看不到湯底");
    }
    // 用畫面上的按鈕回答，連答同一個字也要多一筆編號
    now += 2000; phone(T, g.t).press("是"); assert.equal(g.n, q + 1);
    for (const id of guests(T)) assert(see(T, id).text.includes(g.n + " · 是"));
  }
  // 破案：每支手機同一句話寫誰猜中、誰喝，湯底排在題目前面
  phone(T, g.t).press("猜中了"); assert.equal(g.ph, "who");
  const hit = guests(T).at(-1); phone(T, g.t).press(name(hit)); assert.equal(g.ph, "end");
  for (const id of [...T.ids, "tv"]) {
    const t = see(T, id).text;
    assert(t.includes(name(hit) + "猜中，湯主" + name(g.t) + "喝一口"), t);
    assert(t.indexOf(g.bt) > 0 && t.indexOf(g.bt) < t.indexOf(g.f), "先看到湯底");
  }
  assert.deepEqual(T.ids.filter(i => T.P(i).sips), [g.t]); rounds++;

  // 時間到沒人猜中：猜的人喝，湯主免喝
  const U = mk(n), u = U.S.g; act(U, u.t, "ans", 1); now = u.due; U.pump();
  assert.equal(u.ph, "end"); assert.deepEqual(U.ids.filter(i => U.P(i).sips), guests(U));
  for (const id of [...U.ids, "tv"]) assert(see(U, id).text.includes("沒人猜中，湯主" + U.P(u.t).name + "免喝")); rounds++;

  // 湯主按了猜中卻拖到時間到：還是湯主喝；按回到問答就照沒猜中算
  for (const back of [false, true]) {
    const W = mk(n), w = W.S.g; act(W, w.t, "ans", 0); now = w.due - 1000; phone(W, w.t).press("猜中了");
    if (back) phone(W, w.t).press("回到問答");
    now = w.due; W.pump(); assert.equal(w.ph, "end");
    assert.deepEqual(W.ids.filter(i => W.P(i).sips), back ? guests(W) : [w.t]);
    const t = see(W, guests(W)[0]).text;
    assert(t.includes(back ? "沒人猜中" : "猜中了，湯主" + W.P(w.t).name + "喝一口") && !t.includes("undefined"), t); rounds++;
  }
  // 沒人問：不算，畫面不能寫有人要喝
  const V = mk(n); now = V.S.g.due; V.pump(); assert.equal(V.S.g.void, "idle");
  for (const id of [...V.ids, "tv"]) assert(!/喝一口|undefined/.test(see(V, id).text)); rounds++;
}
{ // 一支手機輪流：不寫「輪到你」，湯主按開始才看到湯底
  const T = mk(3, "local"), g = T.S.g; assert(!see(T, g.asker).text.includes("輪到你"));
  assert(!see(T, g.t).text.includes("湯底")); phone(T, g.t).press("開始，" + T.P(g.t).name + "看湯底");
  assert.equal(g.ph, "ask"); assert(see(T, g.t).text.includes(g.bt)); rounds++;
}
console.log("PASS 海龜湯畫面 " + rounds + " 局：輪到誰、連答同字、破案、時間到、拖著不點名、沒人問、一支手機");
process.exit();
