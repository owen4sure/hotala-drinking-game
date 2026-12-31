// 手機相容性。一次跑這一支即可
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { chart, LEAD, BARS, PERFECT, GOOD } from "../shared/bang.js";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const app = read("js/app.js"), css = read("css/app.css"), sw = read("sw.js");
const part = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
const noop = () => {}, x = new Proxy({ roundRect: undefined, measureText: () => ({ width: 20 }) }, {
  get: (o, k) => k in o ? o[k] : () => x
});
const canvas = () => ({ style: {}, addEventListener: noop, removeEventListener: noop, setAttribute: noop, getContext: k => k === "2d" ? x : null });
Object.assign(globalThis, { addEventListener: noop, removeEventListener: noop, location: { hostname: "example.org" },
  document: { createElement: canvas, createElementNS: canvas }, window: {} });
const { HOME, portraits } = await import("../js/stage.js"), { makePerson } = await import("../js/person.js");
const check = async (name, f) => {
  try { await f(); console.log("PASS", name); }
  catch (e) { console.error("FAIL", name, e.stack.split("\n").slice(0, 5).join("\n")); process.exitCode = 1; }
};
await check("1 沒有 roundRect 也能畫首頁和帽 T", () => {
  const list = HOME().map(p => p.av), hood = [...list[0]]; hood[5] = 3;
  for (const av of [...list, hood]) makePerson(av).userData.dispose();
});
await check("2 直向旋轉", () => {
  const rule = part(css, ".arc.rot{", "}");
  assert.match(rule, /100vh/); assert.doesNotMatch(rule, /dvh/); assert.match(rule, /margin(-top)?:0/);
  assert.match(read("js/arcade.js"), /setProperty\([^)]*innerHeight/);
});
await check("3 更新中斷、再次開啟和舊分頁延遲載入", async () => {
  const events = {}, db = new Map(), origin = "https://example.org", base = origin + "/game/";
  let version = 84, fail = false, offline = false, publishing = false;
  const url = q => new URL(q.url || q, base).pathname;
  const fetch = async q => {
    if (offline) throw Error("離線");
    const f = url(q);
    if (publishing && f.endsWith("/games.js")) version = 87;
    if (fail && f.endsWith("games.js")) throw Error("斷線");
    return new Response(f.endsWith("sw.js") ? sw.replace(/hotala-\d+/, "hotala-" + version) :
      f === "/game/" ? read("index.html") : String(version));
  };
  const caches = { keys: async () => [...db.keys()], delete: async k => db.delete(k), open: async k => {
    if (!db.has(k)) db.set(k, new Map());
    const m = db.get(k);
    return { match: async q => m.get(url(q))?.clone(), put: async (q, r) => m.set(url(q), r),
      async addAll(qs) { const rs = await Promise.all(qs.map(fetch)); qs.forEach((q, i) => m.set(url(q), rs[i])); } };
  } };
  const install = v => {
    const h = {}, registration = { scope: base, update: async () => { await install(version); return registration; } };
    const self = { registration, addEventListener: (k, f) => h[k] = f, skipWaiting: noop };
    vm.runInNewContext(sw.replace(/hotala-\d+/, "hotala-" + v), { self, caches, fetch, location: { origin }, Response, Request, URL, setTimeout, clearTimeout });
    if (v === 84) Object.assign(events, h);
    let done; h.install({ waitUntil: p => done = p }); return done;
  };
  const get = async (f = "./?join") => {
    let p; events.fetch({ request: { url: new URL(f, base).href, method: "GET", mode: f.startsWith("./?") ? "navigate" : "cors" },
      respondWith: r => p = r, waitUntil: noop });
    return (await p).text();
  };
  const entry = async () => (await get()).match(/src="([^"]*js\/app.js)"/)[1];
  await install(84); version = 85; fail = true;
  assert.equal(await get("js/app.js"), "84");
  const old = await entry(); assert.equal(await get(old), "84");
  fail = false; const fresh = await entry(); assert.equal(await get(fresh), "85");
  assert.equal(await get(old.replace("app.js", "arcade.js")), "84");
  assert.equal(await get(fresh.replace("js/app.js", "shared/games.js")), "85");
  version = 86; publishing = true;
  assert.equal(await entry(), fresh, "下載到一半又發布，只能沿用完整的版本");
  offline = true;
  assert.equal(await entry(), fresh);
  assert.equal(await get(fresh.replace("js/app.js", "css/app.css?r=1")), "85");
  assert.equal(await get(old.replace("js/app.js", "vendor/three.js")), "84");
});
await check("4 第二個 WebGL 建立失敗只試一次", () => {
  let tries = 0; const old = document.createElementNS;
  document.createElementNS = () => { tries++; return canvas(); };
  try {
    const p = portraits({ ok: true }), av = HOME()[0].av;
    assert.match(p(av), /^data:image\/svg/); assert.match(p.body(av), /^data:image\/svg/);
    assert.equal(p.actor(av), null); assert.equal(p.group([av]), ""); assert.equal(tries, 1);
  } finally { document.createElementNS = old; }
});
const storage = () => { const m = new Map(); return { getItem: k => m.get(k), setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
await check("5 暫存身分與兩處皆拒絕", async () => {
  const denied = () => { throw Error("拒絕"); }; let warns = 0;
  Object.assign(globalThis, { localStorage: { getItem: denied, setItem: denied }, sessionStorage: storage(), alert: () => warns++ });
  const a = await import("../js/net.js?a"), b = await import("../js/net.js?b");
  assert.ok(a.me.id === b.me.id && a.me.secret === b.me.secret); assert.equal(warns, 0);
  globalThis.sessionStorage = localStorage; await import("../js/net.js?c"); assert.equal(warns, 1);
});
await check("6 主舞台中斷與恢復", () => {
  const cv = new EventTarget(), stage = { cv, ok: true, r: { getContext: () => ({ isContextLost: () => false }), render: noop }, s: {} };
  let flat = false, updates = 0;
  const src = read("js/stage.js");
  vm.runInNewContext('(function(){' + part(src, 'canvas.addEventListener("pointerup"', 'requestAnimationFrame(t => this.loop') + '}).call(stage)',
    { stage, canvas: cv, M: { makeEnv: noop }, document: { documentElement: { classList: { toggle: (_, v) => flat = v } } } });
  stage.onChange = () => updates++;
  const lost = new Event("webglcontextlost", { cancelable: true }); cv.dispatchEvent(lost);
  assert.ok(flat && lost.defaultPrevented);
  stage.r.render = () => { throw Error("還沒恢復"); };
  cv.dispatchEvent(new Event("webglcontextrestored")); assert.ok(flat);
  stage.r.render = noop; cv.dispatchEvent(new Event("webglcontextrestored"));
  assert.ok(!flat && updates === 2);
  assert.match(app, /stage.onChange\s*=.*upd/);
  // 不論有沒有 3D，杯前只排自己的骰子。
  const cup = part(read("js/play.js"), "function CupTable", "function Spinner");
  for (const me of ["我", "客", "tv"]) {
    const faces = [], g = { ids: ["我","客"], t: "我", d: { 我: [1,2,3,4,5], 客: [6,6,6,6,6] } };
    const render = vm.runInNewContext(cup + "\nCupTable", { html: () => "", Die: null });
    g.d = new Proxy(g.d, { get(o, id) { faces.push(id); return o[id]; } });
    render({ c: { g, me, pose: noop, nm: id => id } });
    assert.deepEqual([...new Set(faces)], [me]);
  }
});
function game(late) {
  let dj = false, now = 20000, stops = 0, misses = 0; const starts = [], keys = {};
  const src = read("js/bangview.js").replace(/^import .*$/gm, "").replace("export function bang", "function bang");
  const bang = vm.runInNewContext(src + "\nbang", { chart, LEAD, BARS, PERFECT, GOOD, performance: { now: () => now }, sessionStorage,
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)), lerp: a => a, removeEventListener: noop, addEventListener: (k, f) => keys[k] = f,
    jam: (_, b, clock) => { starts.push(clock()); return () => stops++; }, isMuted: () => false, hasMusic: () => true, sfx: noop, buzz: noop });
  const g = bang({ seed: 2, me: "a", c: {}, g: { ph: "play", since: 1000, v: {} }, live: () => true, dj: () => dj, on: noop,
    fx: { pop: s => { if (s === "漏了") misses++; }, off: () => { throw Error("畫圖"); }, ring: noop, burst: noop }, sess: { now: () => 1000 + late, send: noop } });
  return { starts, get stops() { return stops; }, get misses() { return misses; }, g,
    step(v) { dj = v; assert.throws(() => g.step(x, .01, 360, 720), /畫圖/); },
    hit(n) { now += (n.t + LEAD) * 1000 - late; this.step(false); keys.keydown({ code: ["KeyA", "KeyS", "KeyD"][n.l] }); } };
}
await check("7 房主接手與交還", () => {
  const a = game(3000); a.step(false); a.step(true); a.step(true); a.step(false);
  assert.deepEqual(a.starts, [1]); assert.equal(a.stops, 1);
});
await check("8 重開不補播、不補漏、分數保留", () => {
  globalThis.sessionStorage = storage();
  const a = game(0); a.step(false); a.hit(chart(2).notes[0]); assert.equal(a.g.score(), 2);
  const b = game(12000); assert.equal(b.g.score(), 2); b.step(true); assert.deepEqual(b.starts, [10]); assert.equal(b.misses, 0); assert.equal(b.g.score(), 2);
});
await check("9 貼額頭直橫字級", () => {
  for (const k of [".bwd{", ".bn{", ".btm,.bgd{"]) assert.doesNotMatch(part(css, k, "}"), /cq[wh]/);
  assert.match(css, /\.bwd\{font:[^;]*vh/); assert.match(css, /\.bn\{font:[^;]*vh/); assert.match(css, /\.r1 \.bwd,\.r-1 \.bwd\{font-size:min\(56vw,calc\(84vh/);
  assert.match(css, /\.r1 \.bn,\.r-1 \.bn\{font-size:40vw/);
});
await check("10 鍵盤跟著可視範圍", () => {
  const vars = {}, v = { scale: 1, height: 330, offsetTop: 52, addEventListener(k, f) { this[k] = f; } };
  const style = { setProperty: (k, v) => vars[k] = v, removeProperty: k => delete vars[k] };
  vm.runInNewContext(app.match(/^\{ const v = window.visualViewport.*$/m)[0], { window: { visualViewport: v }, innerHeight: 740, upd: noop, requestAnimationFrame: noop,
    document: { getElementById: () => ({ style }), documentElement: { style, classList: { toggle: noop } } } });
  v.resize(); assert.ok(Object.values(vars).includes("330px") && Object.values(vars).includes("52px"));
  assert.match(css, /\.kb \.sheet\{/); assert.match(css, /\.kb \.arc\.qd\{/);
  v.height = 740; v.resize(); assert.ok(!Object.values(vars).includes("330px"));
});
await check("11 人物預覽保底", () => {
  assert.match(css, /\.figv\{[^}]*27vh/); assert.match(css, /\.figv\{[^}]*68vh/);
});
await check("12 常亮釋放重取、被拒後安靜重試", async () => {
  let calls = 0, warns = 0; const lock = new EventTarget(), App = { sess: {} };
  const awake = vm.runInNewContext(part(app, "let lock", "function sit") + "\nawake", { App, document: { addEventListener: noop }, setTimeout: f => setImmediate(f),
    navigator: { wakeLock: { request: async () => { if (++calls > 1) throw Error(); return lock; } } }, toast: () => warns++ });
  await awake(); lock.dispatchEvent(new Event("release")); await new Promise(r => setImmediate(r));
  assert.equal(calls, 2); await awake(); assert.equal(calls, 3); assert.equal(warns, 0);
});
await check("舊版橫向分欄與容器尺寸", () => {
  const fallback = css.slice(css.indexOf("@supports not (width:1cqw)"));
  assert.match(fallback, /\.spd\{width:100%;height:100%/);
  assert.match(fallback, /\.sgf button\{width:min\(100%,/);
  assert.match(css, /#app\.cards\{display:grid/);
  assert.match(css, /#app\.wide\{width:100%/);
});
await check("R5-3 同版已存齊就不動、抓一半就重抓，缺檔向原網址要", async () => {
  const h = {}, base = "https://example.org/game/", key = sw.match(/const C = "([^"]+)"/)[1];
  let deleted = false, changed = false, whole = true;
  const cache = { addAll: async () => { changed = true; }, match: async f => f === "./" && whole ? new Response("") : undefined };
  const caches = { keys: async () => [key], open: async () => cache, delete: async () => deleted = true };
  const fetch = async q => new Response(String(q));
  vm.runInNewContext(sw, { self: { registration: { scope: base }, addEventListener: (k, f) => h[k] = f }, caches, fetch, Response, Request, URL });
  let p; h.install({ waitUntil: v => p = v }); await p;
  assert.ok(!deleted && !changed);
  // 上次抓到一半就被關掉：要丟掉重抓，不能永遠卡住
  whole = false; h.install({ waitUntil: v => p = v }); await p.catch(() => {}); assert.ok(deleted && changed);
  h.fetch({ request: { method: "GET", url: base + key + "/js/app.js" }, respondWith: v => p = v });
  assert.equal(await (await p).text(), base + "js/app.js");
});
await check("R5-9 暫存人物不覆蓋另一分頁的永久座位", async () => {
  globalThis.localStorage = {}; const tab = globalThis.sessionStorage = storage();
  const a = await import("../js/net.js?temp"); globalThis.localStorage = storage(); globalThis.sessionStorage = storage();
  const b = await import("../js/net.js?perm"); assert.notEqual(a.me.id, b.me.id);
  globalThis.sessionStorage = tab; a.me.name = "小明"; a.saveMe(); assert.equal(JSON.parse(localStorage.getItem("ht.me")).id, b.me.id);
  assert.equal(JSON.parse(sessionStorage.getItem("ht.me")).name, "小明");
});
await check("R5-10 連續釋放有間隔和上限，回前景恢復", async () => {
  let calls = 0, lock, timer; const events = {};
  const awake = vm.runInNewContext(part(app, "let lock", "function sit") + "\nawake", { App: { sess: {} },
    document: { addEventListener: (k, f) => events[k] = f }, toast: noop, clearTimeout: noop,
    setTimeout: (f, ms) => { assert.ok(ms >= 1000); timer = f; },
    navigator: { wakeLock: { request: async () => { calls++; return lock = new EventTarget(); } } } });
  await awake();
  for (let i = 0; i < 10; i++) {
    const n = calls; timer = null; lock.dispatchEvent(new Event("release")); assert.equal(calls, n);
    if (!timer) break; await timer();
  }
  assert.ok(calls > 1 && calls <= 4); const n = calls; await events.visibilitychange(); assert.equal(calls, n + 1);
});
await check("舊 iPhone 讀不懂的語法一個都不能有（一出現整頁打不開）", async () => {
  const { readdirSync } = await import("node:fs");
  for (const d of ["js", "shared"]) for (const f of readdirSync(new URL("../" + d, import.meta.url))) if (f.endsWith(".js")) assert.ok(!/\(\?<[=!]/.test(read(d + "/" + f)), d + "/" + f + " 用了向後查找");
});
