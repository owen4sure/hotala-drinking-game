// 誰偷喝：真的裁判配真的畫面，跑在可控時鐘上，四支手機逐字讀。
// 用法：node test/f_sneak.mjs        測試
//       node test/f_sneak.mjs walk   把一局每支手機看到的字和按鈕印出來
import assert from "node:assert/strict";
const T0 = 1.8e12, breathe = globalThis.setImmediate, noop = () => {};
let clock = T0, seq = 0, jobs = new Map();
const later = (f, ms = 0) => { jobs.set(++seq, { at: clock + Math.max(0, +ms || 0), f, n: seq }); return seq; };
Date.now = () => clock;
const settle = async () => { for (let i = 0; i < 3; i++) await new Promise(r => breathe(r)); };
async function run(until, stop) {
  for (;;) {
    await settle();
    if (stop?.()) return true;
    let next = null;
    for (const j of jobs) if (!next || j[1].at < next[1].at || j[1].at === next[1].at && j[1].n < next[1].n) next = j;
    if (!next || next[1].at > until) { clock = Math.max(clock, until); return false; }
    clock = Math.max(clock, next[1].at); jobs.delete(next[0]); next[1].f();
  }
}
const wait = ms => run(clock + ms);

// ── 假畫面，只留 Preact 會用到的 ──
const PEN = new Proxy({ font: "" }, { get: (t, k) => k in t ? t[k] : k === "measureText" ? () => ({ width: 10 }) : k === "getImageData" ? () => ({ data: [] }) : () => ({ addColorStop: noop }), set: (t, k, v) => (t[k] = v, true) });
function el(tag) {
  const node = { localName: tag, nodeType: tag === "#text" ? 3 : 1, childNodes: [], attributes: [], attrs: {}, on: {}, dataset: {}, style: { setProperty: noop },
    parentNode: null, namespaceURI: "http://www.w3.org/1999/xhtml", setPointerCapture: noop,
    get firstChild() { return node.childNodes[0] || null; },
    get nextSibling() { const L = node.parentNode?.childNodes; return L?.[L.indexOf(node) + 1] || null; },
    setAttribute(k, v) { node.attrs[k] = String(v); }, removeAttribute(k) { delete node.attrs[k]; },
    addEventListener(k, f) { node.on[k.toLowerCase()] = [k, f]; }, removeEventListener(k) { delete node.on[k.toLowerCase()]; },
    contains(o) { for (; o; o = o.parentNode) if (o === node) return true; return false; },
    insertBefore(c, b) { c.parentNode?.removeChild(c); const L = node.childNodes; L.splice(b ? L.indexOf(b) : L.length, 0, c); c.parentNode = node; return c; },
    appendChild(c) { return node.insertBefore(c, null); },
    removeChild(c) { const L = node.childNodes; L.splice(L.indexOf(c), 1); c.parentNode = null; return c; },
    remove() { node.parentNode?.removeChild(node); }, toDataURL: () => "", getContext: () => PEN };
  return node;
}
const all = (n, f, out = []) => { if (f(n)) out.push(n); n.childNodes?.forEach(c => all(c, f, out)); return out; };
const cls = k => n => (" " + (n.attrs?.class || n.className || "") + " ").includes(" " + k + " ");
const text = n => n.nodeType === 3 ? String(n.data) : n.childNodes.map(text).join("");
const lines = n => n.childNodes.some(c => c.nodeType === 3 || c.localName === "span" || c.localName === "b") ? [text(n)].filter(x => x.trim()) : n.childNodes.flatMap(lines);
const keep = { getItem: () => null, setItem: noop, removeItem: noop };
Object.assign(globalThis, {
  window: globalThis, innerWidth: 390, innerHeight: 760, devicePixelRatio: 1, localStorage: keep, sessionStorage: keep,
  location: { hostname: "test", search: "", hash: "", pathname: "/" }, addEventListener: noop, removeEventListener: noop,
  matchMedia: () => ({ matches: false, addEventListener: noop }), getComputedStyle: () => ({ getPropertyValue: () => "" }), Path2D: class {}, Image: class {},
  document: { hidden: false, fonts: Object.assign([], { ready: Promise.resolve(), addEventListener: noop }), documentElement: { classList: { contains: k => k === "no3d" } }, addEventListener: noop, removeEventListener: noop,
    getElementById: () => null, querySelector: () => null, createElement: el, createElementNS: (_, t) => el(t), createTextNode: d => Object.assign(el("#text"), { data: d }) },
  setTimeout: later, clearTimeout: id => jobs.delete(id), setInterval: () => 0, clearInterval: noop,
  requestAnimationFrame: f => later(() => f(clock), 16), cancelAnimationFrame: id => jobs.delete(id)
});
const { h, render } = await import("../vendor/preact.js");
const { VIEW } = await import("../js/play.js");
const { Table, freshState } = await import("../shared/engine.js");
const NAMES = ["小林", "阿明", "小美", "老闆", "阿國", "小芳", "大頭", "阿珠"];

// 一桌：裁判的狀態隔 lag 毫秒才到手機，手機的動作也隔 lag 才到裁判。
class Desk {
  constructor(n, { lag = 60, thief = 0, log = false } = {}) {
    jobs = new Map(); clock += 1e6;
    this.T = new Table(freshState("room")); this.lag = lag; this.log = log;
    for (let i = 0; i < n; i++) this.T.addPlayer("p" + i, NAMES[i], [0, 0]);
    this.T.pick = L => L[thief]; this.T.begin("sneak"); this.at = clock;
    this.phones = [...this.T.ids, "tv"].map(id => ({ id, root: el("div"), seen: "" }));
    this.push();
  }
  get g() { return this.T.S.g; }
  push() {
    for (const p of this.phones) { const S = JSON.parse(JSON.stringify(this.T.viewFor(p.id))); later(() => this.draw(p, S), this.lag); }
    if (this.h) jobs.delete(this.h);
    const d = this.T.dueAt(); if (d < Infinity) this.h = later(() => { this.T.pump(); this.push(); }, Math.max(1, d - clock));
  }
  draw(p, S) {
    const P = i => S.players.find(x => x.id === i), raw = i => P(i)?.name, r = S.g.r;
    p.S = S;
    render(h(VIEW.sneak, { S, g: S.g, me: p.id, sess: { mode: "room", screen: p.id === "tv", now: () => clock }, P, raw, nm: i => i === p.id ? "你" : raw(i), pose: () => "", pic: () => "",
      ids: S.g.ids, local: false, boss: false, locked: false, sheet: noop, names: L => L.map(raw).join("、"),
      act: (a, x) => later(() => { if (this.T.act(p.id, a, x ?? null, r)) this.push(); }, this.lag) }), p.root);
    if (this.log) later(() => this.note(p), 20);
  }
  note(p) {
    const s = this.read(p.id); if (s === p.seen) return; p.seen = s;
    console.log(((clock - this.at) / 1000).toFixed(2).padStart(6) + "  " + (p.id === "tv" ? "電視" : NAMES[+p.id.slice(1)]) + "  " + s);
  }
  phone(id) { return this.phones.find(p => p.id === id); }
  read(id) { return lines(this.phone(id).root).join(" ｜ ") + this.buttons(id).map(b => " [" + text(b) + (b.disabled ? "·鎖" : "") + "]").join(""); }
  buttons(id) { return all(this.phone(id).root, n => n.localName === "button"); }
  thumb(id) { return all(this.phone(id).root, cls("sixThumb"))[0]; }
  title(id) { return text(all(this.phone(id).root, n => n.localName === "h2")[0]); }
  fire(n, k, more) { const e = n.on[k] || n.on["on" + k]; assert(e, "沒有 " + k); e[1].call(n, { type: e[0], preventDefault: noop, pointerId: 1, isPrimary: true, currentTarget: n, ...more }); }
  down(id) { this.fire(this.thumb(id), "pointerdown"); }
  up(id) { this.fire(this.thumb(id), "pointerup"); }
  vote(id, x) { const b = this.buttons(id).find(b => text(b).includes(NAMES[x])); assert(b, id + " 找不到 " + NAMES[x]); this.fire(b, "click"); }
  // 大家按住，賊每 gap 毫秒偷一次
  async night(gap = 2300, times = 5) {
    const t = this.T.ids.find(i => this.g.card0[i] === "thief");
    await wait(700); for (const i of this.T.ids) this.down(i);
    await run(clock + 5000, () => !this.g.peek); await wait(900);
    for (let k = 0; k < times && this.g.ph === "night"; k++) { this.up(t); await wait(250); this.down(t); await wait(gap - 250); }
    await run(clock + 20000, () => this.g.ph !== "night"); await wait(300);
  }
}

if (process.argv[2] === "walk") {
  for (const [name, votes, times] of [["抓到", [1, 0, 0, 2], 5], ["逃走", [1, 2, 0, 1], 5], ["平票", [1, 0, 1, 0], 5], ["漏投", [1, 0, 0, null], 5], ["沒偷完", [], 2]]) {
    console.log("\n══ " + name);
    const D = new Desk(4, { log: name === "抓到" });
    await D.night(2300, times);
    for (let i = 0; i < votes.length; i++) if (votes[i] != null) { D.vote("p" + i, votes[i]); await wait(400); }
    await run(clock + 20000, () => D.g.ph === "end"); await wait(1500);
    console.log("結算 " + ((clock - D.at) / 1000).toFixed(1) + " 秒"); for (const p of D.phones) console.log("  " + (NAMES[+p.id.slice(1)] || "電視") + "：" + D.read(p.id));
  }
  process.exit(0);
}

let tick = 0, shakes = 0;
performance.now = () => tick += 1000; // 每支手機各算各的震動，不互相擋
Object.defineProperty(globalThis, "navigator", { value: { vibrate: v => { if (v) shakes++; } }, configurable: true });
const count = async (D, votes) => { for (let i = 0; i < votes.length; i++) if (votes[i] != null) { D.vote("p" + i, votes[i]); await wait(200); } await run(clock + 20000, () => D.g.ph === "end"); await wait(300); };

// 一、開始偷之後，只看大字和按鈕分不出誰是賊；每偷一格全桌一起震。
for (const n of [3, 4, 8]) for (const lag of [0, 60, 300]) {
  const D = new Desk(n, { lag, thief: 1 }), ids = D.T.ids;
  await wait(lag + 400); assert.equal(D.title("p1"), "你是賊"); assert.equal(D.title("p0"), "你是客人");
  for (const i of ids) D.down(i);
  await run(clock + 5000, () => !D.g.peek); await wait(lag + 50);
  const same = () => { assert.equal(new Set(ids.map(i => D.title(i))).size, 1, "大字洩漏賊"); assert.equal(new Set(ids.map(i => D.thumb(i) ? text(D.thumb(i)) : "")).size, 1, "按鈕洩漏賊"); };
  same(); assert(D.read("p1").includes("鬆手再按回，還要偷 5 次")); assert(!D.read("p0").includes("還要偷"));
  for (let k = 0; k < 5; k++) {
    D.up("p1"); await wait(200); shakes = 0; D.down("p1"); await wait(2 * lag + 60);
    assert.equal(D.g.wine, 4 - k); assert.equal(shakes, n + 1, "全桌一起震"); same();
    if (k < 4) { assert(D.read("p1").includes("先按住")); await wait(2100); assert(D.read("p1").includes("鬆手再按回")); same(); }
  }
  await run(clock + 5000, () => D.g.ph === "vote"); await wait(lag + 50); same();
  assert.equal(D.buttons("p0").length, n - 1);
}
// 二、拇指沒放開，另一手點名字也算；點完大字立刻換，不用等裁判。
{
  const D = new Desk(4, { lag: 300, thief: 0 }); await D.night();
  const b = D.buttons("p1").find(b => text(b).includes("小林"));
  D.fire(b, "pointerup", { isPrimary: false, pointerId: 2 }); await wait(40);
  assert(D.title("p1").startsWith("送出中")); assert.equal(D.buttons("p1").length, 0);
  await wait(700); assert(D.title("p1").startsWith("你選了「小林」")); assert.equal(D.g.v.p1, "p0");
  const c = D.buttons("p2")[0]; D.fire(c, "pointerup"); await wait(700); assert(!("p2" in D.g.v), "主要手指照舊只認點擊，不會重複");
  D.fire(c, "click"); await wait(700); assert.equal(D.g.v.p2, "p0");
}
// 三、每種結局：大字講誰喝，下一行講為什麼，每人一行；畫面說要喝的就是裁判記帳的。
const ends = [
  ["抓到", [1, 0, 0, 2], 5, "小林喝一口", "賊是小林，被抓到了"],
  ["逃走", [1, 2, 0, 1], 5, "阿明、老闆各喝一口", "賊是小林，溜掉了，猜錯的喝"],
  ["平票", [1, 0, 1, 0], 5, "小美喝一口", "賊是小林，平票溜掉了，猜錯的喝"],
  ["漏投", [1, 0, 0, null], 5, "小林、老闆各喝一口", "賊是小林，被抓到了"],
  ["未過半", [1, 0, null, null], 5, "小美、老闆各喝一口", "賊是小林，投票未過半，漏投的喝"],
  ["全漏投", [], 5, "4 人各喝一口", "賊是小林，全桌漏投"],
  ["沒偷完", [], 2, "小林喝一口", "賊是小林，只偷了 2 次，沒偷完"],
  ["沒動手", [], 0, "小林喝一口", "賊是小林，一次都沒偷"]
];
let most = 0;
for (const [name, votes, times, tv, why] of ends) {
  const D = new Desk(4); await D.night(2300, times); await count(D, votes);
  const drank = D.T.ids.filter(i => D.T.P(i).sips);
  assert.equal(D.title("tv"), tv, name);
  for (const p of D.phones) {
    const s = D.read(p.id), rows = all(p.root, n => n.localName === "li").map(text); assert(s.includes(why), name + " " + s);
    most = Math.max(most, rows.length + 2);
    if (rows.length) { assert.equal(rows.length, 4); assert.deepEqual(rows.filter(r => r.includes("喝一口")).map(r => "p" + NAMES.findIndex(n => r.startsWith(n))).sort(), drank, name); }
    if (p.id === "tv") continue;
    const t = D.title(p.id); assert.equal(/^你|，含你/.test(t), drank.includes(p.id), name + " " + t); if (drank.length && !drank.includes(p.id)) assert(t.includes("你免喝"));
  }
}
// 四、喝飲料的人、投票中賊離席。
{
  const D = new Desk(4); D.T.P("p1").dry = 1; await D.night(); await count(D, [1, 2, 0, 1]);
  assert.equal(D.title("p1"), "你、老闆各喝一口，你喝飲料"); assert(D.read("p0").includes("投小美，喝一口飲料"));
  const E = new Desk(4); await E.night(); E.T.drop("p0", false, true); E.push(); await wait(300);
  assert.equal(E.g.ph, "end"); assert.equal(E.title("p1"), "這局沒人喝"); assert(E.read("p1").includes("有人離席"));
}
console.log("PASS 誰偷喝：賊的手機不招供、全桌同震、另一手投票、" + ends.length + " 種結局；四人結算最多 " + most + " 行");
process.exit(0);
