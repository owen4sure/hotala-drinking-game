// 伺服器房間：假的連線、真的 SQLite。斷線換房主、重複登入、結帳寫入失敗、重開
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
registerHooks({ resolve: (s, c, n) => s === "cloudflare:workers" ? { url: "data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}", shortCircuit: true } : n(s, c) });
const { Room } = await import("../worker/index.js"), { createHash } = await import("node:crypto");
let bad = 0, clock = Date.now(); const ok = (x, m) => { if (!x) { bad++; console.log("✗", m); } }, real = Date.now; Date.now = () => clock;
const later = globalThis.setTimeout, tick = (n = 25) => new Promise(r => later(r, n)); globalThis.setTimeout = (f, ms, ...a) => { const t = later(f, Math.min(ms, 5), ...a); return t; };
const err = console.error; console.error = () => {};
class WS { constructor() { this.readyState = 1; this.got = []; } send(m) { if (this.readyState !== 1) throw 1; this.got.push(JSON.parse(m)); } close(c) { this.readyState = 3; this.code = c; } serializeAttachment(a) { this.at = structuredClone(a); } deserializeAttachment() { return this.at; } last(t) { return this.got.filter(m => m.t === t).at(-1); } }
globalThis.WebSocketPair = function () { return { 0: new WS, 1: new WS }; }; globalThis.Response = class { constructor(b, o) { Object.assign(this, o); } };
const sql = new DatabaseSync(":memory:"); sql.exec(fs.readFileSync(new URL("../worker/schema.sql", import.meta.url), "utf8"));
const D = { fail: 0, gate: null, prepare(q) { const st = sql.prepare(q), mk = a => ({ bind: (...b) => mk(b), run() { const r = st.run(...a); return { meta: { changes: r.changes } }; }, all: () => ({ results: st.all(...a) }), async first() { if (D.gate) await D.gate; return st.get(...a) ?? null; }, async runGate() { return this.run(); }, go: () => /^SELECT/.test(q) ? { results: st.all(...a) } : (st.run(...a), {}) }); return mk([]); }, async batch(L) { if (D.gate) await D.gate; if (D.fail > 0) { D.fail--; throw new Error("D1"); } sql.exec("BEGIN"); try { const r = L.map(x => x.go()); sql.exec("COMMIT"); return r; } catch (e) { sql.exec("ROLLBACK"); throw e; } } };
class Store { constructor(m = new Map) { this.m = m; } async get(k) { return Array.isArray(k) ? new Map(k.filter(x => this.m.has(x)).map(x => [x, structuredClone(this.m.get(x))])) : structuredClone(this.m.get(k)); } async put(k, v) { if (typeof k === "object") for (const x in k) this.m.set(x, structuredClone(k[x])); else this.m.set(k, structuredClone(v)); } async delete(k) { this.m.delete(k); } async deleteAll() { this.m.clear(); } async list({ prefix }) { return new Map([...this.m].filter(([k]) => k.startsWith(prefix))); } async setAlarm(t) { this.al = t; } }
const mk = async (st = new Store, socks = []) => { const ctx = { storage: st, W: socks, p: [], blockConcurrencyWhile(f) { this.p.push(f()); }, waitUntil(p) { this.p.push(p); }, acceptWebSocket(w) { this.W.push(w); }, getWebSockets() { return this.W.filter(w => w.readyState === 1); } }; const R = new Room(ctx, { DB: D }); await Promise.all(ctx.p); return R; };
const id = n => "0a" + n + "f".repeat(9), sec = n => "0b" + n + "e".repeat(29), hi = n => JSON.stringify({ t: "hi", id: id(n), secret: sec(n), name: "人" + n, av: [0, 0, 1, 3, 2, 0, 0, 0] });
const join = async (R, n, wait = 1) => { await R.fetch(); const w = R.ctx.W.at(-1), p = R.webSocketMessage(w, hi(n)); if (wait) await p; else w.p = p; return w; };
const say = (R, w, a, x) => R.webSocketMessage(w, JSON.stringify({ t: "a", a, x, r: R.T.S.g?.r })), row = n => sql.prepare("SELECT rounds,wins,sips,nights FROM players WHERE id=?").get(id(n));

{ // 每次鬧鐘前房間都重開，房主照樣換得掉
  const st = new Store; let R = await mk(st); await R.open("AAAA"); const a = await join(R, 1), b = await join(R, 2); ok(R.T.S.players.length === 2, "兩人入座 " + JSON.stringify(a.got.map(m => m.t))); ok(R.T.S.host === id(1), "先坐的是房主"); a.readyState = 2; R.webSocketClose(a); ok(a.readyState === 3, "收到離線關閉時完成握手");
  for (let k = 0; k < 4; k++) { clock += 5000; R = await mk(st, [b]); await R.alarm(); } ok(R.T.S.host === id(2), "重開也會換房主"); }
{ // 舊分頁的登入比較晚完成，不能踢掉新分頁
  const R = await mk(); await R.open("BBBB"); await join(R, 1); let go; D.gate = new Promise(r => go = r); const old = await join(R, 2, 0); D.gate = null; clock += 10; const nw = await join(R, 2); go(); await old.p; await tick(); ok(nw.readyState === 1 && nw.last("s"), "新分頁留著"); ok(old.code === 4001, "舊的收到換分頁");
  let go2; D.gate = new Promise(r => go2 = r); const gone = await join(R, 3, 0); D.gate = null; gone.readyState = 3; R.webSocketClose(gone); go2(); await gone.p; ok(!R.T.P(id(3)), "已經斷的線不佔座位"); 
  clock += 10; const again = await join(R, 2); ok(nw.code === 4001 && again.readyState === 1, "後來開的分頁接手"); }
{ // 寫入失敗之後補得回來，重複寫不會多算
  const st = new Store, R = await mk(st); await R.open("CCCC"); const a = await join(R, 4); await join(R, 5); const p = R.T.P(id(4)), base = row(4).rounds; ok(base === 0, "從零開始"); Object.assign(p, { rounds: 5, dry: true, wins: 3, sips: 2 }); R.T.P(id(5)).rounds = 5; D.fail = 8; await say(R, a, "bill"); await Promise.all(R.ctx.p); ok(row(4).rounds === 0 && [...st.m.keys()].some(k => k.startsWith("bill:")), "失敗的帳留著"); D.fail = 0;
  clock += 61000; await R.alarm(); let q = row(4); ok(q.rounds === 5 && q.wins === 3 && q.sips === 2 && q.nights === 1, "一分鐘後補上 " + JSON.stringify(q)); ok(![...st.m.keys()].some(k => k.startsWith("bill:")), "寫完清掉");
  const saved = JSON.parse(sql.prepare("SELECT data FROM nights WHERE id=?").get(R.T.S.rcp.id).data);
  ok(saved.players[0].dry === true && saved.players[1].dry === false, "補寫收據保留飲料標記");
  R.T.S.rcp = null; p.rounds = 6; p.sips = 4; await say(R, a, "bill"); await Promise.all(R.ctx.p); await R.flush(); q = row(4); ok(q.rounds === 6 && q.sips === 4 && q.nights === 1, "同一晚只補差額 " + JSON.stringify(q));
  // 還在寫就開新的一晚，上一晚不會變成零
  R.T.S.rcp = null; p.rounds = 9; let go; D.gate = new Promise(r => go = r); await say(R, a, "bill"); await say(R, a, "fresh"); D.gate = null; go(); await Promise.all(R.ctx.p); q = row(4); ok(q.rounds === 9, "新的一晚不影響舊帳 " + JSON.stringify(q)); const nk = sql.prepare("SELECT rounds FROM night_players WHERE player=?").all(id(4)); ok(nk.length === 1 && nk[0].rounds === 9, "收據和戰績一致");
  p.rounds = 2; await say(R, a, "bill"); await Promise.all(R.ctx.p); q = row(4); ok(q.rounds === 11 && q.nights === 2, "第二晚另外算 " + JSON.stringify(q)); }
{ // 重開：畫布接得回來，即時對戰重新倒數
  const st = new Store; let R = await mk(st); await R.open("DDDD"); const a = await join(R, 6), b = await join(R, 7), c = await join(R, 8), W = [a, b, c]; await say(R, a, "lob", "draw"); await say(R, a, "start"); const g = R.T.S.g; if (g.ph !== "draw") Object.assign(g, { ph: "draw", t: g.t || id(6) }); const w = W.find(x => x.at.id === R.T.S.g.t);
  await R.webSocketMessage(w, JSON.stringify({ t: "ink", k: 1, h: 2, w: 8, p: [1, 2, 3, 4] })); ok(R.T.ink.length === 1, "畫了一筆"); await tick(40); R.L.stop(); R = await mk(st, W); ok(R.T.ink.length === 1 && R.T.ink[0].p[3] === 4, "重開後畫還在"); R.T.ink = [];
  await say(R, a, "menu"); await say(R, a, "lob", "snake"); await say(R, a, "start"); R.T.S.g.due = 1; await R.alarm(); ok(R.T.S.g.ph === "play", "開打 " + R.T.S.g.ph); const r0 = R.T.S.g.r; R.L.stop(); R = await mk(st, [a,b]); ok(R.T.S.game === "snake" && R.T.S.g.ph === "count" && R.T.S.g.r !== r0, "重開就重新倒數");
  const notice = socket => socket.got.some(m => m.t === "say" && m.m.includes("前幾局成績保留"));
  ok(notice(a) && notice(b), "在線玩家知道重開原因");
  ok(notice(await join(R, 8)), "漏接公告，回桌補一次");
  ok(!notice(await join(R, 8)), "同一個人不重播");
  R.L.stop(); }
console.error = err; Date.now = real; console.log(bad ? `房間：${bad} 個問題` : "房間 ok"); process.exit(bad ? 1 : 0);
