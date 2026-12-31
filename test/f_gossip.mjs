// 說誰壞話：真的裁判加真的畫面類別，在假 DOM 上走完一局。
// node test/f_gossip.mjs        測試
// node test/f_gossip.mjs walk   印出每個階段每支手機看到的字和按鈕
import assert from "node:assert/strict";
const noop = () => {};
class Node {
  constructor(type, name) { this.nodeType = type; this.localName = this.nodeName = name; this.childNodes = []; this.style = { setProperty: noop }; this.on = {}; this.attributes = []; this.at = {}; this.namespaceURI = "http://www.w3.org/1999/xhtml"; }
  onclick = null; onsubmit = null; oninput = null;
  get firstChild() { return this.childNodes[0] || null; }
  get nextSibling() { const L = this.parentNode?.childNodes; return L ? L[L.indexOf(this) + 1] || null : null; }
  insertBefore(n, ref) { n.remove(); const i = ref ? this.childNodes.indexOf(ref) : -1; this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, n); n.parentNode = this; return n; }
  appendChild(n) { return this.insertBefore(n, null); }
  removeChild(n) { this.childNodes.splice(this.childNodes.indexOf(n), 1); n.parentNode = null; return n; }
  remove() { this.parentNode?.removeChild(this); }
  contains(n) { for (; n; n = n.parentNode) if (n === this) return true; return false; }
  setAttribute(k, v) { this.at[k] = String(v); }
  removeAttribute(k) { delete this.at[k]; }
  addEventListener(t, f) { this.on[t.toLowerCase()] = f; }
  removeEventListener(t) { delete this.on[t.toLowerCase()]; }
  setSelectionRange() {}
  focus() {}
  get cls() { return this.className ?? this.at.class ?? ""; }
  get text() { return this.nodeType === 3 ? this.data : this.localName === "textarea" ? "〔" + (this.value || this.placeholder || this.at.placeholder) + "〕" : this.childNodes.map(n => n.text).join(["p", "h2", "strong", "article", "div", "section", "header", "button", "span"].includes(this.localName) ? " " : ""); }
  all(f, out = []) { for (const n of this.childNodes) { if (n.nodeType === 1) { if (f(n)) out.push(n); n.all(f, out); } } return out; }
  fire(t) { const f = this.on[t]; f?.call(this, { type: t, target: this, currentTarget: this, preventDefault: noop }); }
}
const doc = { addEventListener: noop, documentElement: { classList: { contains: () => false }, style: {} }, fonts: { ready: Promise.resolve(), addEventListener: noop },
  createElement: n => Object.assign(new Node(1, n), { getContext: () => null }), createElementNS: (_, n) => new Node(1, n),
  createTextNode: t => Object.assign(new Node(3, "#text"), { data: t }) };
Object.assign(globalThis, { window: globalThis, addEventListener: noop, removeEventListener: noop, matchMedia: () => ({ matches: false, addEventListener: noop }),
  getComputedStyle: () => ({ getPropertyValue: () => "" }), innerWidth: 390, innerHeight: 760, location: { search: "", hostname: "localhost", href: "http://localhost/" },
  localStorage: { getItem: () => null, setItem: noop }, requestAnimationFrame: f => setTimeout(f, 0), cancelAnimationFrame: clearTimeout, document: doc });
let now = 1.8e12; Date.now = () => now;
const { Table, freshState } = await import("../shared/engine.js");
const { VIEW } = await import("../js/play.js");
const { html, render } = await import("../vendor/preact.js");
const tick = () => new Promise(r => setTimeout(r, 5));
const WHO = ["小林", "阿明", "小美", "老闆", "阿虎", "妹妹", "大頭", "豆漿", "阿姨", "班長"];
export function mk(n = 4) {
  const T = new Table(freshState("room"));
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, WHO[i], [0, 0]);
  assert(T.act("p0", "lob", "gossip")); assert(T.act("p0", "start"));
  T.roots = {}; return T;
}
const due = T => { now = Math.max(now, T.S.g.due); T.pump(); };
const act = (T, p, a, x) => T.act(p, a, x, T.S.g.r);
// 同一支手機重複用同一個根節點，草稿和勾選會像真的一樣留著
export async function phone(T, me) {
  const S = JSON.parse(JSON.stringify(T.viewFor(me))), P = i => S.players.find(p => p.id === i), raw = i => P(i)?.name || i;
  const c = { S, g: S.g, me, P, raw, nm: i => i === me ? "你" : raw(i), names: l => l.map(raw).join("、"), ids: S.players.filter(p => p.on).map(p => p.id), pic: () => "", pose: noop, local: false, story: true,
    host: S.host === me, act: (a, x) => act(T, me, a, x), sess: { screen: me === "tv", now: () => now, my: {} } };
  const root = T.roots[me] ??= new Node(1, "div");
  render(html`<${VIEW.gossip} ...${c}/>`, root); await tick();
  return { root, text: root.text.replace(/\s+/g, " ").trim(), find: k => root.all(n => n.cls.split(" ").includes(k)), buttons: root.all(n => n.localName === "button"), one: t => root.all(n => n.localName === t)[0] };
}
const show = (who, v) => console.log(`  ${who}：${v.text}\n      按鈕：${v.buttons.map(b => "[" + b.text.trim() + (b.disabled ? "・灰" : "") + "]").join("") || "無"}`);
async function walk() {
  const T = mk(), g = T.S.g, t0 = now;
  const all = async h => { console.log(`\n【${h}】${((now - t0) / 1000).toFixed(1)} 秒`); for (const p of [...T.ids, "tv"]) show(p === "tv" ? "電視" : T.P(p).name, await phone(T, p)); };
  await all("開局");
  let v = await phone(T, "p0"); v.buttons[1].fire("click"); await tick(); v = await phone(T, "p0"); show("小林點了第二句", v);
  now += 4000; v.one("form").fire("submit"); await tick(); show("小林送出後", await phone(T, "p0"));
  now += 2000; act(T, "p1", "pick", [0, "加了口頭禪齁"]); act(T, "p2", "pick", 2); await all("三人送出，老闆沒動"); due(T);
  await all("開始猜");
  const [a, b] = g.L.filter(e => e.x !== "p3"); now += 4000; act(T, a.x, "guess", a.p); act(T, b.x, "guess", T.ids.find(i => i !== b.x && i !== b.p));
  await all("兩人猜了"); due(T);
  while (g.ph === "show") { await all("翻第 " + g.i + " 張"); due(T); }
  await all("結算");
}
if (process.argv[2] === "walk") { await walk(); process.exit(); }

const wait = ms => new Promise(r => setTimeout(r, ms));
const other = (T, ...no) => T.ids.find(i => !no.includes(i));
const verdict = v => v.find("sixVerdict").map(n => n.text.replace(/\s/g, ""));

for (const typed of [null, "合租會把客廳變網咖啦齁"]) { // 挑好沒按送出：時間到前自動送，不算沒交
  const T = mk(), g = T.S.g; now = g.due - 1600; // 倒數剩 1.6 秒才開這支手機，自動送出在 0.8 秒後
  let v = await phone(T, "p0"); v.buttons[2].fire("click"); await tick();
  if (typed) { v = await phone(T, "p0"); const el = v.one("textarea"); el.value = typed; el.fire("input"); await tick(); }
  await phone(T, "p1"); // 這支什麼都沒挑
  assert(!("p0" in g.v)); const want = typed || g.Q.p0[2];
  await wait(1100); assert.equal(g.v.p0, 2); assert.equal(g.Q.p0[2], want); assert(!("p1" in g.v), "沒挑的不能替他送");
  assert((await phone(T, "p0")).text.includes("已送出"));
  due(T); assert.deepEqual([...g.miss].sort(), ["p1", "p2", "p3"]); assert.equal(g.L.find(e => e.p === "p0").q, want);
}
{ // 自己按了送出，計時器不會再送一次
  const T = mk(), g = T.S.g; now = g.due - 1600; let v = await phone(T, "p0"); v.buttons[0].fire("click"); await tick();
  v = await phone(T, "p0"); v.one("form").fire("submit"); await tick(); await phone(T, "p0");
  const act0 = T.act; let n = 0; T.act = function (...a) { n++; return act0.apply(this, a); }; await wait(1100); assert.equal(n, 0);
}
{ // 老闆沒交：猜他那句猜錯不罰，沒猜照罰；同一人第二次寫「已經要喝了」；自己的排最前面
  const T = mk(), g = T.S.g; for (const p of ["p0", "p1", "p2"]) act(T, p, "pick", 0); due(T);
  const f = g.L.find(e => e.p === "p3"), mine = g.L.find(e => e.x === "p3"), o = g.L.filter(e => e !== f && e !== mine);
  g.L = [o[0], f, mine, o[1]];
  act(T, f.x, "guess", other(T, f.x, "p3")); for (const e of o) act(T, e.x, "guess", e.x === f.p ? other(T, e.x, e.p) : e.p); due(T);
  const seen = [];
  while (g.ph === "show") { const e = g.log.at(-1); seen.push([e, verdict(await phone(T, e.lost))[0], verdict(await phone(T, "tv"))[0]]); due(T); }
  const N = i => T.P(i).name, [, me, tv] = seen.find(s => s[0] === f);
  assert.equal(f.lost, "p3"); assert.equal(tv, "老闆喝一口" + N(f.x) + "猜了" + N(f.guess) + "，猜錯了老闆沒交，算老闆的"); assert(me.startsWith("你喝一口"), me);
  const again = seen.find(s => s[0] === mine); assert.equal(mine.lost, "p3"); assert(/已經要喝了/.test(again[1]) && /老闆已經要喝了/.test(again[2]), again[2]);
  assert(!/你/.test(seen.map(s => s[2]).join("")), "電視不能寫你");
  assert(g.lose.includes("p3")); assert.equal(g.lose.includes(f.x), g.log.some(e => e !== f && e.lost === f.x), "猜現成句猜錯不多喝");
  assert.equal(T.P("p3").sips, 1);
  for (const p of T.ids) {
    const v = await phone(T, p), L = verdict(v); assert.equal(L.length, 4); assert(/你/.test(L[0]) && /你/.test(L[1]) && !/寫給你|你寫給/.test(L[2] + L[3]), L.join("／"));
    const e = g.log.find(e => e.x === p); assert.equal(v.find("quotes92")[0].all(n => n.localName === "p")[0].text.replace(/\s|\u2060/g, ""), e.q.replace(/\s/g, ""));
    const slip = v.find("tableSips")[0].text; for (const i of T.ids) assert.equal(slip.includes(N(i)), g.lose.includes(i));
  }
}
{ // 四到十人亂打：翻牌說誰喝、名單、口數三邊一樣；順便算舊判定多罰幾口
  let games = 0, old = 0, cur = 0; const R = n => Math.floor(Math.random() * n);
  for (let n = 4; n <= 10; n++) for (let z = 0; z < 60; z++) {
    const T = mk(n), g = T.S.g; const lazy = z % 2 ? T.ids[R(n)] : null;
    for (const p of T.ids) if (p !== lazy) act(T, p, "pick", R(3)); due(T);
    for (const e of g.L) if (e.x !== lazy) act(T, e.x, "guess", R(2) ? e.p : other(T, e.x, e.p));
    if (g.ph === "guess") due(T);
    const told = new Set(); while (g.ph === "show") { const v = await phoneText(T); told.add(g.t); assert(v); due(T); }
    assert.deepEqual([...told].sort(), [...g.lose].sort()); assert(T.ids.every(i => T.P(i).sips === +g.lose.includes(i)));
    if (lazy) { games++; cur += g.lose.length; old += new Set([lazy, ...g.log.map(e => e.p === e.guess ? e.p : e.x)]).size; }
  }
  console.log("一人沒交的 " + games + " 局，每局喝的人數：舊判定 " + (old / games).toFixed(2) + "，新判定 " + (cur / games).toFixed(2));
}
async function phoneText(T) { const g = T.viewFor("tv").g; return g.t === g.log.at(-1).lost; }
console.log("PASS 說誰壞話：沒按送出也算交、沒交的句子猜錯不罰、同一人只喝一口、自己的排前面、三邊一致");
process.exit();
