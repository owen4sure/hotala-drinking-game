// 真引擎與房間，模擬時間、連線和休眠儲存
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { Live } from "../shared/live.js";
import * as engine from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
registerHooks({ resolve: (s, c, next) => s === "cloudflare:workers" ? { url: "data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}", shortCircuit: true } : next(s, c) });
const { Room } = await import("../worker/index.js");
let now = Date.now();
Date.now = () => now;
class Socket {
  readyState = 1;
  got = [];
  send(s) { this.got.push(JSON.parse(s)); }
  close() { this.readyState = 3; }
  serializeAttachment(a) { this.at = a; }
  deserializeAttachment() { return this.at; }
  last(t) { return this.got.findLast(m => m.t === t); }
}
Object.assign(globalThis, { WebSocket: Socket, location: { hostname: "", search: "" }, document: new EventTarget(), addEventListener() {}, removeEventListener() {} });
const { Room: Client, me } = await import("../js/net.js");
const ids = Array.from({ length: 8 }, (_, i) => "p" + i), [host, b] = ids, last = ids.at(-1);
function table(k) {
  const T = new engine.Table(engine.freshState("room"));
  ids.forEach(i => T.addPlayer(i, i));
  if (k) T.begin(k);
  return T;
}
function setup(T) {
  const data = new Map([["S", structuredClone(T.S)]]), W = [];
  const storage = {
    get(k) { return structuredClone(Array.isArray(k) ? new Map(k.map(i => [i, data.get(i)])) : data.get(k)); },
    put(k, v) { for (const [i, x] of Object.entries(typeof k === "string" ? { [k]: v } : k)) data.set(i, structuredClone(x)); },
    list() { return new Map(); }, setAlarm(t) { this.at = t; }
  };
  function socket(at = { born: ++now }) { const w = new Socket(); w.at = at; W.push(w); return w; }
  T.S.players.forEach(p => socket({ id: p.id }));
  async function boot() {
    const ctx = { storage, blockConcurrencyWhile(f) { this.ready = f(); }, getWebSockets: () => W.filter(w => w.readyState === 1) };
    const R = new Room(ctx, { DB: { prepare: () => ({ bind: () => ({ first: () => null, run() {} }) }) } });
    await ctx.ready;
    return R;
  }
  return { W, socket, boot, storage };
}
const act = (T, p, a, x) => T.act(p, a, x, T.S.g?.r);
const send = (R, w, m) => R.webSocketMessage(w, JSON.stringify(m));
function battle() { const T = table("brawl"); act(T, host, "go"); now = T.S.g.due; T.pump(); assert.equal(T.S.g.ph, "play"); return T; }
function answer(T, p, n = 0) { act(T, p, "vote", n); }
function paint() { const T = table("draw"); act(T, T.S.g.t, "word", 0); return T; }
// 只跑畫面的判斷，省掉舞台、音效與 DOM
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
function ui(src, c) {
  const env = { ...engine, GAMES, useReducer: () => [], useEffect() {}, html: () => true };
  return Function(...Object.keys(env), "c", src)(...Object.values(env), c);
}
test("1 重建後全桌收到新局與通知", async () => {
  const f = setup(battle()); f.socket({ tv: 1 }); f.socket({ fan: "viewer" });
  const R = await f.boot();
  for (const w of f.W) {
    assert.equal(w.last("s")?.S.g.ph, "ready");
    assert.equal(w.last("say")?.m, "這局的對戰進度沒存到，重新開始。前幾局成績保留。");
  }
  R.L.stop();
});
test("2 重建不延長交棒", async () => {
  const f = setup(table()); f.W[0].close(); await f.boot();
  now += 6000; await f.boot(); now += 6500;
  assert.equal((await f.boot()).T.S.host, b);
});
test("3 作答時閒置可接手，固定倒數不行", () => {
  const show = T => ui(app.match(/function Lead\([\s\S]*?\n}/)[0] + ";return Lead({c})", { S: T.viewFor(b), me: b, sess: { mode: "room", now: Date.now }, raw: String });
  const T = table("deep"), D = table("never");
  assert.ok(!show(T)); now += 91000; assert.ok(T.away()); assert.ok(show(T)); assert.ok(!show(D));
  assert.ok(act(T, b, "lead"));
});
test("4 只有下行戰場訊息仍會重連", t => {
  const c = new Client("AAAA"); t.after(() => c.close());
  const w = c.w, recv = m => w.onmessage({ data: JSON.stringify(m) });
  recv({ t: "s", S: table().viewFor(host), now });
  now += 10000; recv({ t: "pong", c: now, now }); now += 5000; c.ping(); assert.ok(c.up);
  now += 10000; recv({ t: "w" }); c.ping(); assert.equal(c.up, false);
});
test("5 塞車後方向、停手和心跳有效，洗版仍受限", async t => {
  const f = setup(table()), R = await f.boot(), w = f.W[0];
  R.boot(battle().S); R.L.sync(); t.after(() => R.L.stop());
  const body = R.L.w.b[host];
  for (let n = 1; n <= 66; n++) await send(R, w, { t: "l", k: "i", x: 1, y: 0, n });
  assert.equal(body.n, 66);
  await send(R, w, { t: "l", k: "halt" }); assert.equal(body.mx, 0);
  for (let n = 67; n <= 250; n++) await send(R, w, { t: "l", k: "i", x: 1, n });
  assert.ok(body.n < 250);
  await new Promise(r => setTimeout(r, 50)); assert.equal(body.n, 250);
  await send(R, w, { t: "l", k: "i", x: 1, n: 251 }); await send(R, w, { t: "l", k: "halt" });
  await new Promise(r => setTimeout(r, 50)); assert.equal(body.mx, 0);
  for (let i = 0; i < 200; i++) { await send(R, w, { t: "ping" }); await send(R, w, { t: "e", e: 1 }); }
  for (const k of ["pong", "e"]) { const n = w.got.filter(m => m.t === k).length; assert.ok(n > 0 && n <= 60); }
});
test("6 舊分頁重連不能搶座，重新整理和換手機可以", async t => {
  const f = setup(table()), clients = []; let R = await f.boot();
  t.after(() => clients.forEach(c => c.close()));
  async function join(c = new Client("AAAA")) {
    clients.push(c); const w = f.socket(); c.w.onopen(); await send(R, w, c.w.last("hi"));
    for (const m of w.got) c.w.onmessage({ data: JSON.stringify(m) });
    return w;
  }
  const old = new Client("AAAA"), a = await join(old); assert.equal(a.at.id, me.id);
  a.close(); R.left(a); old.lost();
  assert.equal(a.last("s").S.tabs, undefined);
  const current = new Client("AAAA"), fresh = await join(current); R = await f.boot(); old.again();
  assert.equal((await join(old)).last("moved")?.t, "moved"); assert.equal(fresh.readyState, 1);
  fresh.close(); R.left(fresh); current.lost(); current.again();
  const back = await join(current); assert.equal(back.at.id, me.id);
  const reload = await join(); assert.equal(back.last("moved").t, "moved");
  assert.equal((await join()).at.id, me.id); assert.equal(reload.last("moved").t, "moved");
});
test("7 斷線者回來旁觀，下局全桌按完再加入", () => {
  const T = table("never"), seven = ids.slice(0, 7);
  ids.forEach(i => answer(T, i)); T.lost(last); now+=2000; seven.forEach(i => act(T, i, "next"));
  assert.deepEqual(T.viewFor(b).g.need, seven); T.addPlayer(last);
  act(T, host, "host", last); assert.equal(T.S.host, last); assert.ok(T.on(last));
  assert.equal(T.next(seven.at(-1)), host); answer(T, last, 1); assert.ok(!(last in T.S.g.v));
  seven.forEach(i => answer(T, i)); assert.equal(T.S.g.ph, "end"); assert.equal(T.P(last).rounds, 1);
  now+=2000; seven.forEach(i => act(T, i, "next")); assert.equal(T.S.g.ph, "end"); act(T, last, "next");
  assert.deepEqual(T.viewFor(last).g.need, ids);
  const B = new engine.Table(engine.freshState("room")); [...ids.slice(0,5),last].forEach(i=>B.addPlayer(i,i)); B.lost(last); act(B, host, "lob", "bomb"); act(B, host, "start");
  B.addPlayer(last); B.S.opt.bomb = 2; act(B, host, "light"); act(B, B.S.g.t, "pass", last);
  assert.notEqual(B.S.g.t, last);
  const D = table(); D.lost(last); D.begin("draw"); D.addPlayer(last);
  assert.equal(D.viewFor(last).g.w2, undefined); act(D, D.S.g.t, "word", 0);
  assert.equal(D.viewFor(last).g.word, undefined); assert.ok(!D.viewFor(last).g.need.includes(last));
});
test("8 截止當下先結算", () => {
  const T = table("never"); ids.slice(0, 7).forEach(i => answer(T, i));
  now = T.dueAt(); act(T, last, "vote", 1); assert.equal(T.S.g.cn, 0); assert.equal(T.P(last).sips,1); assert.deepEqual(T.S.g.miss,[last]);
});
test("9 收據印出後不能再欠或還", () => {
  const T = table(); T.drink([b]); act(T, b, "owe", T.S.sip.id); T.drink([b]); const key = T.S.sip.id;
  let bill; T.onEnd = S => bill = structuredClone(S.players.find(p => p.id === b));
  act(T, host, "bill"); assert.equal(act(T, b, "owe", key), false); assert.equal(act(T, b, "pay", 1), false); assert.equal(T.P(b).owe, 1); assert.equal(bill.owe, T.P(b).owe);
});
test("10 聊天中不提示合併，成功才通知房主", async () => {
  const T = table("deep"); T.P(b).rounds = 1; T.lost(b); T.addPlayer("new", b);
  const twins = () => ui(app.match(/^const twins = .*/m)[0] + "return twins(c)", { boss: true, sess: T.S, S: T.S, idle: () => T.idle });
  assert.equal(twins().length, 0); T.clear(); assert.equal(twins().length, 1);
  const f = setup(T), R = await f.boot(), w = f.W[0];
  await send(R, w, { t: "a", a: "same", x: [host, "new"] }); assert.notEqual(w.last("say")?.m, "接好了，紀錄都在");
  await send(R, w, { t: "a", a: "same", x: [b, "new"] }); assert.equal(w.last("say")?.m, "接好了，紀錄都在"); assert.equal(R.T.P("new").rounds, 1);
});
test("11 作畫重建保留最後一筆，回顧與結算清空", async () => {
  const T=paint(), state=T.S.g;
  for(let i=1;i<state.groups[0].length;i++){
    now=state.due; T.pump(); assert.equal(state.ph,"recap");
    now=state.due; T.pump(); assert.equal(state.i,i);
  }
  const f=setup(T), R=await f.boot(), g=R.T.S.g;
  await send(R, f.W.find(w => w.at.id === g.t), { t: "ink", k: 1, h: 2, w: 8, p: [1, 2, 3, 4] });
  R.saveInk();
  const mid=await f.boot(), view=f.socket();
  await send(mid,view,{t:"tv"});
  assert.deepEqual(view.last("ink")?.all[0]?.p,[1,2,3,4]);
  now=g.endAt; await R.alarm(); assert.equal(g.ph,"draw"); // 路上的最後一筆多等一秒
  now=R.T.dueAt(); await R.alarm(); assert.equal(g.ph,"recap");
  assert.deepEqual((await f.boot()).T.ink,[]);
  now=g.due; await R.alarm(); assert.equal(g.ph,"end");
  const back = await f.boot(), screen = f.socket();
  await send(back, screen, { t: "tv" }); assert.equal(screen.last("ink"),undefined); assert.deepEqual(back.T.ink,[]);
  await send(back, f.W[0], { t: "a", a: "menu" }); assert.deepEqual((await f.boot()).T.ink, []);
});
test("12 新客試猜仍是旁觀者", () => {
  const T = paint(); T.addPlayer("watch"); T.addPlayer("guess"); assert.equal(act(T, "guess", "say", "試猜"),false);
  now = T.S.g.endAt; T.pump(); assert.equal(T.P("watch").rounds, 0); assert.equal(T.P("guess").rounds, 0);
});

test("R5-1 作廢、正常結算和回菜單都解除旁觀", () => {
  for (const exit of ["void", "end", "menu"]) {
    const T = table(); T.lost(host); T.begin("brawl"); T.addPlayer(host); act(T, host, "go");
    now = T.S.g.due; T.pump(); assert.equal(T.S.g.ph, "play");
    assert.deepEqual(T.S.bench, [host]);
    if (exit === "void") new Live(T, () => {}, () => {}).done([]);
    else if (exit === "end") T.end();
    else act(T, host, "menu");
    assert.equal(T.S.bench, undefined);
    if (exit === "void") { now+=2000; ids.forEach(i => act(T, i, "next")); assert.equal(T.S.g.ph, "ready"); }
  }
});
test("R5-2 首次握手失敗仍主動入座，收到狀態才算重連", t => {
  const c = new Client("AAAA"); t.after(() => c.close());
  c.w.onopen(); c.lost(); c.again(); c.w.onopen(); assert.equal(c.w.last("hi").retry, false);
  c.w.onmessage({ data: JSON.stringify({ t: "s", now, S: table().viewFor(host) }) });
  c.lost(); c.again(); c.w.onopen(); assert.equal(c.w.last("hi").retry, true);
});
test("R5-4 舊房間按最後活動時間接手，新房間尊重 null", () => {
  const S = table().viewFor(b); delete S.leadAt;
  const show = () => ui(app.match(/function Lead\([\s\S]*?\n}/)[0] + ";return Lead({c})", { S, me: b, sess: { mode: "room", now: Date.now }, raw: String });
  now += 91000; assert.ok(show()); S.g = { ph: "ready", since: now }; assert.ok(!show());
  now += 91000; S.leadAt = null; assert.ok(!show());
});
test("R5-5 回前景先送心跳，持續收不到回覆才斷線", t => {
  const c = new Client("AAAA"); t.after(() => c.close());
  const state = () => c.w.onmessage({ data: JSON.stringify({ t: "s", now, S: table().viewFor(host) }) });
  state(); document.hidden = true; c.vis(); now += 16000; document.hidden = false; state(); c.vis();
  assert.ok(c.up); assert.equal(c.w.last("ping").c, now);
  now += 15000; c.ping(); assert.ok(!c.up);
});
test("R5-6 選單、指定分隊和積分賽只算連線的人", () => {
  const T = table(), S = T.S; S.players.length = 4; T.lost("p3");
  act(T, host, "lob", "brow"); act(T, host, "opt", 2);
  assert.ok(act(T, host, "start")); assert.ok(S.g.coop); assert.deepEqual([...S.g.A].sort(),[host,b,"p2"]); assert.deepEqual(S.g.B,[]); act(T, host, "menu");
  act(T, host, "cup", ["new"]); S.side = { p0: 0, p1: 1, p2: 0 };
  act(T, host, "cup", ["ready"]); assert.ok(!act(T, host, "cup", ["game", "sumo"]));
  T.lost("p2"); act(T, host, "cup", ["go"]); assert.equal(S.cup.mode, "duel"); assert.ok(!S.game);
  assert.ok(!T.can("likely"));
  assert.ok(ui(app.match(/^const whyNot = .*$/m)[0] + ';return whyNot(c,"likely")', { S, ids: T.ids, sess: { mode: "room" } }));
});
test("舊選單選到不能玩的動作款，只提示房主且不換款",async()=>{
  const T=table();
  for(const x of [["new"],["ready"]]) assert(act(T,host,"cup",x));
  const f=setup(T),R=await f.boot(), S=R.T.S;
  const pick=(w,k)=>send(R,w,{t:"a",a:"cup",x:["game",k]});
  await pick(f.W[0],"tank");assert.equal(S.cup.k,"tank");
  R.T.lost("p7");
  await pick(f.W[1],"race2");assert(!f.W[1].last("say"));
  await pick(f.W[0],"race2");assert.match(f.W[0].last("say").m,/兩隊人數相同/);
  assert.equal(S.cup.k,"tank");assert(!f.W[1].last("say"));
});
test("R5-7 舊版投給旁觀者只提醒本人，能改投", async () => {
  const T = table(); T.lost(last); T.begin("likely"); T.addPlayer(last);
  const f = setup(T), R = await f.boot(), w = f.W[0];
  const vote = x => send(R, w, { t: "a", a: "vote", x, r: R.T.S.g.r });
  await vote(last); assert.match(w.last("say")?.m || "", /旁觀/); assert.equal(f.W[1].last("say"), undefined);
  assert.deepEqual(R.T.S.g.v, {}); await vote(b); assert.equal(R.T.S.g.v[host], b);
});
test("R5-8 深聊旁觀房主能換題，最後一人離席也接得上", () => {
  for (const leave of [true, false]) {
    const T = table(); T.S.players.length = 2; T.lost(host); T.begin("deep"); T.addPlayer(host);
    if (leave) { T.drop(b, false, true); assert.equal(T.S.g.t, undefined); assert(!T.P(host).wins); }
    assert.ok(act(T, host, "next")); now+=3000; T.pump(); assert.ok(T.ids.includes(host));
  }
});
