// 心裡讀秒：真的連線類別、裁判和畫面，跑在可控時鐘上。量起跑、按停回饋、延遲誤差、勝率與平手
import assert from "node:assert/strict";
const REPORT = process.argv.includes("--report"); // 只量數字，不擋
const fails = [], ok = (v, m) => { if (!v) fails.push(m); };

// ── 可控時鐘 ──
const T0 = 1.8e12, breathe = globalThis.setImmediate;
let clock = T0, seq = 0, jobs = new Map();
const later = (f, ms = 0, every = 0) => { jobs.set(++seq, { at: clock + Math.max(0, +ms || 0), f, every, n: seq }); return seq; };
Date.now = () => clock;
const noop = () => {}, settle = () => new Promise(r => breathe(r));
async function run(until, stop) {
  for (;;) {
    await settle();
    if (stop?.()) return true;
    let next = null;
    for (const j of jobs) if (!next || j[1].at < next[1].at || j[1].at === next[1].at && j[1].n < next[1].n) next = j;
    if (!next || next[1].at > until) { clock = Math.max(clock, until); return false; }
    const [id, j] = next; clock = Math.max(clock, j.at);
    if (j.every) j.at = clock + j.every; else jobs.delete(id);
    j.f();
  }
}

// ── 假畫面，只留 Preact 會用到的 ──
function el(tag) {
  const node = { localName: tag, nodeType: tag === "#text" ? 3 : 1, childNodes: [], attributes: [], attrs: {}, on: {}, style: { setProperty: noop },
    onpointerdown: null, onclick: null, parentNode: null, namespaceURI: "http://www.w3.org/1999/xhtml",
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
const find = (n, k) => (" " + (n.attrs?.class || n.className || "") + " ").includes(" " + k + " ") ? n : n.childNodes?.map(c => find(c, k)).find(Boolean);
const text = n => n.nodeType === 3 ? String(n.data) : n.childNodes.map(text).join("");
const keep = { getItem: () => null, setItem: noop, removeItem: noop };
Object.assign(globalThis, {
  window: globalThis, innerWidth: 844, innerHeight: 390, devicePixelRatio: 1, localStorage: keep, sessionStorage: keep,
  location: { hostname: "test", search: "", hash: "", pathname: "/" }, addEventListener: noop, removeEventListener: noop,
  matchMedia: () => ({ matches: false, addEventListener: noop }), getComputedStyle: () => ({ getPropertyValue: () => "" }), Path2D: class {}, Image: class {},
  document: { hidden: false, fonts: { ready: Promise.resolve(), addEventListener: noop }, documentElement: { classList: { contains: k => k === "no3d" } }, addEventListener: noop, removeEventListener: noop,
    getElementById: () => null, querySelector: () => null, createElement: el, createElementNS: (_, t) => el(t), createTextNode: d => Object.assign(el("#text"), { data: d }) },
  setTimeout: (f, ms) => later(f, ms), clearTimeout: id => jobs.delete(id), setInterval: (f, ms) => later(f, ms, ms), clearInterval: id => jobs.delete(id),
  requestAnimationFrame: f => later(() => f(clock), 16), cancelAnimationFrame: id => jobs.delete(id)
});
const { client } = await import("../js/entry.js");
const { h, render } = await import("../vendor/preact.js");
const { VIEW } = await import("../js/play.js");
const { Table, freshState } = await import("../shared/engine.js");
const { GAMES } = await import("../shared/games.js");

// ── 伺服器：只轉送，判定全由裁判做 ──
let dial = null;
globalThis.WebSocket = class {
  constructor() { this.readyState = 0; const { server, phone } = dial; this.phone = phone; this.server = server; phone.w = this; later(() => { if (this.readyState || phone.cut) return; this.readyState = 1; this.onopen(); }, phone.lag); }
  send(s) { if (this.readyState === 1 && !this.phone.cut) later(() => this.server.get(this, JSON.parse(s)), this.phone.lag); }
  hear(m) { const s = JSON.stringify(m); later(() => { if (this.readyState === 1 && !this.phone.cut) this.onmessage({ data: s }); }, this.phone.lag); }
  close() { this.readyState = 3; this.server.all.delete(this); }
};
class Server {
  constructor(seed) { this.T = new Table(freshState("room")); this.all = new Map; let z = seed; this.T.rnd = n => (z = (z * 48271) % 2147483647) % n; }
  push() { this.T.S.v++; for (const [w, id] of this.all) w.hear({ t: "s", now: clock, wire: 1e9, S: this.T.viewFor(id) }); this.plan(); }
  plan() { clearTimeout(this.h); const d = this.T.dueAt(); if (d < Infinity) this.h = setTimeout(() => this.T.pump() ? this.push() : this.plan(), Math.max(1, d - clock)); }
  get(w, m) {
    if (m.t === "hi") { this.T.addPlayer(m.id, m.name || "客", m.av); this.all.set(w, m.id); return this.push(); }
    const id = this.all.get(w); if (!id) return;
    if (m.t === "ping") return w.hear({ t: "pong", c: m.c, now: clock });
    if (m.t === "a" && this.T.act(id, m.a, m.x ?? null, m.r)) this.push();
  }
}
// ── 手機：真的 Room 收狀態，真的 VIEW.timer 畫出來 ──
class Phone {
  constructor(server, lag, i) {
    this.server = server; this.lag = lag; this.root = el("div");
    const { Room, me } = client(); me.name = "客" + i; this.dial(); this.s = new Room("TEST");
    this.s.open = (f => () => { this.dial(); f.call(this.s); })(this.s.open);
    this.s.on("s", () => this.draw());
  }
  dial() { dial = { server: this.server, phone: this }; }
  draw() {
    const s = this.s, S = s.S; if (S?.game !== "timer" || !S.g) return;
    const P = i => S.players.find(p => p.id === i), raw = i => P(i)?.name;
    render(h(VIEW.timer, { S, g: S.g, me: s.me, sess: s, P, raw, nm: raw, pose: () => "", pic: () => "", ids: S.g.ids, local: false, act: (a, x) => s.act(a, x), names: L => L.join() }), this.root);
    this.look();
  }
  look() { const b = find(this.root, "readStop"); if (b && !this.go) this.go = clock; if (this.hit && !b && !this.seen) this.seen = clock; }
  tap() {
    const b = find(this.root, "readStop"); if (!b) return false;
    this.hit ||= clock; const k = Object.keys(b.on).find(k => /pointerdown/i.test(k));
    b.on[k].call(b, { type: k, preventDefault: noop }); this.look(); return true;
  }
  end() { this.s.close(); render(null, this.root); }
}
// lags 每人單程毫秒；press(i, 目標毫秒) 回傳看到「開」後幾毫秒按，null 不按
async function round(lags, press, seed, during) {
  jobs = new Map; clock = T0 + seed * 1e6;
  const server = new Server(seed), phones = lags.map((l, i) => new Phone(server, l, i)), T = server.T;
  await run(clock + 3000); T.S.host = phones[0].s.me;
  assert(T.act(T.S.host, "lob", "timer")); assert(T.act(T.S.host, "start")); server.push();
  const g = T.S.g; during?.(server, phones, g);
  phones.forEach((p, i) => {
    const wait = later(() => { p.look(); if (!p.go) return; jobs.delete(wait); const t = press(i, g.goal * 10); if (t != null) later(() => p.tap(), p.go + t - clock); }, 1, 1);
  });
  await run(clock + 40000, () => g.ph === "end"); assert.equal(g.ph, "end", "沒有結算");
  await run(clock + 1500);
  const out = phones.map(p => ({ go: p.go - g.at, back: p.hit && p.seen ? p.seen - p.hit : null, held: p.hit ? p.hit - p.go : null, v: g.tab.find(r => r[0] === p.s.me)[1] * 10, lose: g.lose.includes(p.s.me), goal: g.goal * 10 }));
  phones.forEach(p => p.end()); clearTimeout(server.h); return out;
}
let z = 77; const rnd = () => (z = (z * 48271) % 2147483647) / 2147483647, bell = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
const top = L => Math.max(...L.map(Math.abs)), pct = x => (100 * x).toFixed(1) + "%";

// 一、起跑、回饋、記帳
for (const n of [2, 4, 10]) for (const lag of [0, 200, 400]) {
  const all = [];
  for (let s = 1; s <= 6; s++) all.push(...await round(Array(n).fill(lag), (i, goal) => i === n - 1 && s % 2 ? null : goal + Math.round(bell() * 400), s * 100 + n));
  const hit = all.filter(r => r.held != null), ghost = all.filter(r => r.held == null && r.v), miss = hit.filter(r => !r.v);
  const go = top(all.map(r => r.go)), err = top(hit.map(r => r.v - r.held)), back = top(hit.map(r => r.back ?? 9999));
  console.log(`${n} 人 單程 ${lag} ms：「開」晚 ${go} ms，記錄偏差最大 ${err} ms，按下到換畫面 ${back} ms，沒按卻記 ${ghost.length}／${all.length - hit.length}，按了沒記 ${miss.length}／${hit.length}`);
  ok(!ghost.length && !miss.length, `${n} 人 ${lag} ms 記錯人`);
  ok(err <= 30, `${n} 人 ${lag} ms，成績被延遲加了 ${err} ms`);
  ok(go <= 30, `${n} 人 ${lag} ms，「開」晚了 ${go} ms`);
  ok(back <= 34, `${n} 人 ${lag} ms，按下後 ${back} ms 畫面才變`);
}
// 二、同樣準的四個人，只有一支手機慢：應該各喝四分之一
for (const lag of [200, 400]) {
  let lost = 0; const N = 160;
  for (let s = 1; s <= N; s++) lost += (await round([0, 0, 0, lag], (i, goal) => goal + Math.round(bell() * 300), 5000 + s))[3].lose;
  console.log(`四人同樣準，一人慢 ${lag} ms：慢的喝 ${pct(lost / N)}（公平值 25%）`);
  ok(lost / N < .36, `慢 ${lag} ms 的人喝 ${pct(lost / N)}`);
}
// 三、手機還在等「開」時亂點、連點兩下、看到「開」馬上點
{
  const r = await round([400, 0, 0], (i, goal) => goal, 9001, (server, phones) => later(() => assert(!phones[0].tap()), 1200));
  ok(r[0].v && Math.abs(r[0].v - r[0].held) <= 30, "倒數亂點影響成績");
  const d = await round([400, 0, 0], (i, goal) => goal, 9002, (server, phones, g) => later(() => { const p = phones[0]; later(() => p.tap(), 300); }, 3000 + g.goal * 10 + 300));
  ok(Math.abs(d[0].v - d[0].held) <= 30, "連點兩下改掉第一下");
}
// 四、按的瞬間斷線，兩秒後接回
{
  const r = await round([50, 50, 50, 50], (i, goal) => i ? goal + 900 : goal, 9100, (server, phones, g) => {
    const p = phones[0];
    later(() => { p.cut = true; p.s.lost(); server.all.delete(p.w); server.T.lost(p.s.me); server.push(); }, 3000 + g.goal * 10 - 300);
    later(() => { p.cut = false; p.s.again(); }, 3000 + g.goal * 10 + 1700);
  });
  console.log(`按停瞬間斷線，兩秒後接回：手上 ${r[0].held} ms，記成 ${r[0].v} ms，${r[0].lose ? "他喝" : "沒喝"}`);
  ok(Math.abs(r[0].v - r[0].held) <= 60, `斷線時按的 ${r[0].held} ms 記成 ${r[0].v} ms`);
}
// 線還通、裁判卻漏收：不能卡在「你停了」，按鈕要還回來讓他再按
{
  const r = await round([50, 50, 50], (i, goal) => goal, 9200, (server, phones, g) => {
    const get = server.get.bind(server); let lost = 0;
    server.get = (w, m) => { if (m.a === "score" && w === phones[0].w && !lost++) return; get(w, m); };
    later(() => ok(phones[0].tap(), "漏收後按鈕沒還回來"), 3000 + g.goal * 10 + 2700);
  });
  ok(r[0].v, "漏收後再按仍沒算");
}
// 五、勝率與平手，直接跑裁判
for (const n of [2, 4, 10]) for (const kind of ["認真", "亂按", "不動"]) {
  const N = 3000; let win = 0, drink = 0, tie = 0, flat = 0;
  for (let s = 0; s < N; s++) {
    clock = T0 + s * 1e5; const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "客" + i, [0, 0]);
    T.act("p0", "lob", "timer"); T.act("p0", "start"); const g = T.S.g; clock = g.at; T.pump();
    const plan = T.ids.map((id, i) => [id, i || kind === "認真" ? g.goal + Math.round(bell() * 50) : kind === "亂按" ? 1 + Math.floor(rnd() * (g.goal + 299)) : null]).filter(p => p[1]).sort((a, b) => a[1] - b[1]);
    for (const [id, v] of plan) { clock = g.at + v * 10; T.act(id, "score", v, g.r); }
    if (g.ph !== "end") { clock = g.due; T.pump(); }
    assert.equal(g.ph, "end"); win += !!T.P("p0").wins; drink += g.lose.includes("p0"); tie += g.lose.length > 1; flat += !g.lose.length;
  }
  console.log(`${n} 人 對手認真（誤差 0.5 秒），他${kind}：贏 ${pct(win / N)} 喝 ${pct(drink / N)} 並列喝 ${pct(tie / N)} 沒人喝 ${pct(flat / N)}`);
  ok(tie / N < .05 && flat / N < .05, `${n} 人平手太多`);
  if (kind === "不動") ok(!win && drink === N, `${n} 人不動竟然沒喝`);
}
if (fails.length) { console.log("\n" + fails.map(f => "✗ " + f).join("\n")); if (!REPORT) process.exit(1); }
else console.log("PASS 心裡讀秒");
process.exit(0);
