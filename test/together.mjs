// 每支模擬手機使用自己的收件快照。只計算雙方都交回的互動，不計轉送封包。
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
import { botLink, neighbor, recordLink, linkState } from "../shared/together.js";

import { chart, LEAD } from "../shared/bang.js";
import { newRush, rushPoints } from "../shared/rush.js";
import { newOrder, orderStep, pickDish, newTray, trayTick, trayScore } from "../shared/mini.js";

// 事件時間用秒。模擬點擊與失誤，沒有執行瀏覽器繪圖或判定畫面碰撞。
function actions(k, seed, rand) {
  const events = [];
  const mark = (t, send = 0, take = 0, use = false) => events.push({ t, send, take, use });
  let raw = 0, duration = 0;
  if (k === "rush") {
    const w = newRush(seed);
    let retry = false;
    for (const q of w.T) {
      const left = q.k === "freeze" ? 1 : rand() * .6 + .15;
      const ok = rand() < .8 - q.hard * .25;
      if (ok) {
        mark(q.at + q.len * (q.k === "freeze" ? 1 : 1 - left), 1 << q.i, 1 << q.i);
        raw += rushPoints(q.i, left, retry);
      }
      retry = !ok;
    }
    duration = w.len;
  } else if (k === "bang") {
    const c = chart(seed), bar = n => n ? Math.floor(n.t / (c.step * 16) + 1e-6) : -1;
    c.notes.forEach((n, i) => {
      if (rand() > .78) return;
      const j = bar(n);
      raw += rand() < .5 ? 1 : 3;
      mark(n.t + LEAD, bar(c.notes[i - 1]) !== j ? 1 << j : 0, bar(c.notes[i + 1]) !== j ? 1 << j : 0);
    });
    duration = LEAD + c.end;
  } else if (k === "order") {
    const w = newOrder(seed);
    while (w.ph !== "end") {
      if (w.ph !== "answer") { orderStep(w, w.left); continue; }
      if (!w.at) mark(w.time, 0, 0, true);
      orderStep(w, .35 + rand() * .4);
      if (w.ph !== "answer") continue;
      pickDish(w, rand() > .02 + Math.max(0, w.round - 4) * .09 ? w.answer[w.at] : -1);
      if (w.ph === "clear" && w.round <= 12) mark(w.time, 1 << (w.round - 1));
    }
    raw = w.score; duration = w.time;
  } else if (k === "tray") {
    const w = newTray(seed);
    let x = 0, y = 0;
    while (!w.done) {
      if (w.tick % 15 === 0) {
        const cup = w.c.find(c => c.on);
        if (cup) {
          x = -(cup.x + .35 * cup.vx) * 1.6 + rand() * .28 - .14;
          y = -(cup.y + .35 * cup.vy) * 1.6 + rand() * .28 - .14;
        }
      }
      if (w.tick + 1 === w.next) mark(w.next / 100, 0, 0, true);
      trayTick(w, x, y);
      if (w.tick % 400 === 200 && w.c.some(c => c.on && Math.hypot(c.x, c.y) < .3))
        mark(w.tick / 100, 1 << Math.floor(w.tick / 400));
    }
    raw = trayScore(w); duration = w.tick / 100;
  } else if (k === "stack") {
    raw = 4 + Math.floor(rand() * 17);
    for (let i = 1; i <= raw; i++) {
      duration += .9 + rand() * .5;
      mark(duration, i % 2 ? 0 : 1 << (i / 2 - 1), 0, rand() > .2);
    }
    duration += 1;
  } else if (k === "run") {
    duration = 6 + rand() * 25;
    raw = Math.floor(6 * (Math.exp(.021 * duration) - 1) / .021);
    let sent = 0;
    for (let t = 2; t < duration; t += .9 + rand() * .8) {
      const single = rand() < .52;
      mark(t, single && sent < 8 ? 1 << sent++ : 0, 0, !single && rand() < .55);
    }
  } else {
    const period = k === "roach" ? 2 : 3;
    duration = k === "roach" ? 20 : 30;
    for (let t = 1.2; t < duration; t += .4 + rand() * .4) {
      const slot = Math.floor(t / period);
      if (rand() < .61) raw++;
      else if (slot < 8) mark(t, 1 << slot);
    }
  }
  return { events, raw, duration };
}
function advance(p, k, s) {
  p.link.receive(p.bits[0], p.seen);
  while (p.events.length && p.events[0].t <= s) {
    const e = p.events.shift();
    if (e.send) p.link.send(Math.log2(e.send));
    if (e.take) p.link.match(Math.log2(e.take));
    if (e.use) {
      if (k === "run") p.saved = false;
      else p.link.use();
    }
  }
  if (k === "run" && !p.saved && p.link.use()) p.saved = true;
  if ((k === "roach" || k === "catch") && s < p.duration - 2.5) p.link.use();
  p.bits = p.link.packet.slice();
}

const random = seed => () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) >>> 0) / 4294967296;
function room(k, n, opt, seed) {
  const T = new Table(freshState("room")), S = T.S, rand = random(seed);
  let now = 1e12;
  T.now = () => now;
  T.rnd = n => Math.floor(rand() * n);
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "人" + i, [0, 0]);
  assert.equal(T.act("p1", "lob", k), false);
  T.act(S.host, "lob", k);
  T.act(S.host, "opt", opt);
  T.act(S.host, "start");
  const g = S.g;
  assert.equal(g.ph, "count");
  now = g.due;
  T.pump();
  assert.equal(g.ph, "play");
  const start = now, r = g.r;
  return { T, g, at(ms) { now = start + ms; T.pump(); }, score(id, x) { T.act(id, "score", x, r); } };
}

const count = n => n.toString(2).split("1").length - 1;
const result = g => [g.ph, g.top, g.lose, g.joins, g.avg, g.winner];
function simulate(k, round) {
  const opt = round % 3, seed = 4819 + round, { T, g, at, score } = room(k, 10, opt, seed);
  const lost = random(179 + round);
  const rand = random(seed + 85);
  const phones = g.ids.map(id => ({
    id, link: linkState(k,g,id), ...actions(k, g.seed, rand), seen: {}, bits: [g.seed, 0, 0], prev: neighbor(g, id, -1)
  }));
  const deadline = g.due - g.since;
  // 一格上行、一格下行，各 250 毫秒，兩向各自丟包。交分遺失則重傳同一份。
  let up = [], down = [];
  for (let ms = 0; ms < deadline && g.ph === "play"; ms += 250) {
    at(ms);
    for (const [phone, links] of down) phone.seen = links;
    for (const [phone, bits] of up) {
      if (phone.final && bits === phone.final) score(phone.id, bits);
      else recordLink(T, phone.id, bits);
    }
    if (g.ph === "end") break;
    const snapshot = structuredClone(g.links || {});
    up = []; down = [];
    for (const p of phones) {
      if (p.id in g.v) continue;
      if (lost() >= .05) down.push([p, snapshot]);
      if (!p.final) {
        advance(p, k, ms / 1000);
        if (ms >= Math.min(p.duration * 1000, deadline - 1500)) p.final = [p.raw, ...p.bits];
      }
      if (lost() >= .05) up.push([p, p.final || p.bits]);
    }
  }
  assert.equal(g.ph, "end", k + " 超時前未結算");
  assert.equal(g.top.length, phones.length);
  let sum = 0;
  for (const p of phones) {
    assert.ok(p.final, k + " 漏交");
    const source = phones.find(q => q.id === p.prev);
    const expected = count(source.bits[1] & p.bits[2]);
    assert.equal(g.joins?.[p.id] || 0, expected, k + " 互動遺失或重複");
    const base = Math.min(k === "rush" ? 360 : Infinity, p.raw);
    assert.equal(g.v[p.id], base + expected * (k === "rush" ? 3 : k === "bang" ? 5 : 0));
    sum += expected;
    const view = T.viewFor(p.id).g;
    assert.deepEqual(result(view), result(g));
    assert.ok(T.P(p.id).sips <= 1);
  }
  // 將相同交分資料倒序送入乾淨的房間，每份送兩次。並列者不比較排序。
  const replay = room(k, 10, opt, seed);
  replay.at(deadline - 1);
  for (const p of [...phones].reverse()) {
    replay.score(p.id, p.final);
    replay.score(p.id, p.final);
  }
  const outcome = g => [g.ph, Object.fromEntries(g.top), [...g.lose].sort(), g.joins, g.avg, g.winner];
  assert.deepEqual(outcome(replay.g), outcome(g), k + " 先後手影響結算");
  return sum;
}

function boundaries(k) {
  for (const force of [false,true]) {
    const { T, g, score, at } = room(k,10,0,42);
    at(5000);
    for (const id of g.ids) score(id,[1,g.seed,1,1]);
    assert.equal(g.ph,"end");
    const next = (id,x) => T.act(id,"next",x,g.r);
    for (const id of g.ids.slice(0,9)) next(id);
    assert.equal(T.S.g.ph,"end");
    at(19999);
    assert.equal(next(T.S.host,"all"),false);
    at(20000);
    assert.equal(next(g.ids[1],"all"),false);
    if (force) next(T.S.host,"all");
    else next(g.ids[9]);
    assert.equal(T.S.g.ph,"count");
    assert.deepEqual(T.S.g.links,{});
    assert.notEqual(T.S.g.seed,g.seed);
  }
  const local = new Table(freshState("local"));
  for (let i=0; i<3; i++) local.addPlayer("l"+i,"玩家"+i,[0,0]);
  local.act("l0","lob",k); local.act("l0","start");
  assert.equal(local.S.g.links,undefined);
  for (const id of local.ids) local.act(id,"score",3,local.S.g.r);
  assert.equal(local.S.g.ph,"end");
  assert.deepEqual(local.S.g.lose,[]);

  for (let n = 2; n <= 12; n++) for (const opt of [0, 1, 2]) {
    const { T, g, score, at } = room(k, n, opt, n + 100);
    for (const id of g.ids) {
      const team = g.A ? (g.A.includes(id) ? g.A : g.B) : g.ids;
      const seats = g.ids.filter(q => team.includes(q));
      const j = seats.indexOf(id);
      for (const delta of [-1, 1]) assert.equal(neighbor(g, id, delta),
        seats.length < 2 ? undefined : seats[(j + delta + seats.length) % seats.length]);
    }
    const device = linkState(k,g,g.ids[0]), source = neighbor(g,g.ids[0],-1);
    if (source) {
      const incoming = { [source]: [1,0] };
      device.receive(g.seed + 1,incoming);
      assert.equal(device.use(),false);
      device.receive(g.seed,incoming);
      assert.equal(device.use(),true);
      device.receive(g.seed,incoming);
      assert.equal(device.use(),false);
    }
    // 錯局、無效欄位、外人及舊封包不得改變已收紀錄。
    const id = g.ids[0];
    recordLink(T, id, [g.seed, 1, 0]);
    recordLink(T, id, [g.seed, 0, 1]);
    recordLink(T, id, [g.seed, 0, 0]);
    recordLink(T, id, [g.seed + 1, 2, 2]);
    recordLink(T, id, [g.seed, -1, 2]);
    recordLink(T, "outsider", [g.seed, 1, 0]);
    assert.deepEqual(g.links, { [id]: [1, 1] });
    at(8000);
    for (const player of g.ids) score(player, player === id ? [8, g.seed, 1, 1] : 7);
    assert.equal(g.ph, "end");
    assert.equal(g.top.length, n);
    assert.equal(g.v.p1, 7);
    assert.equal(g.v.p0, 8);
  }
  const { T, g, at, score } = room(k, 5, 0, 303);
  const input = GAMES[k].bot(T, g, "p1");
  assert.equal(input[0], "score");
  const initial = botLink(k, g, "p1", input, 0);
  assert.deepEqual(initial, [g.seed, 0, 0]);
  recordLink(T, "p0", [g.seed, 1, 0]);
  const last = botLink(k, g, "p1", input, input[2] / 1000 + 1);
  recordLink(T, "p1", last);
  assert.deepEqual(g.links.p1, last.slice(1));
  at(5000);
  T.lost("p3");
  for (const id of g.ids) if (id !== "p3") score(id, 9);
  at(g.due - g.since + 1);
  assert.equal(g.ph, "end");
  assert.ok(!g.lose.includes("p3"));
}

for (const k of ["run", "rush", "roach", "catch", "stack", "bang", "tray", "order"]) {
  boundaries(k);
  let total = 0;
  for (let r = 0; r < 30; r++) total += simulate(k, r);
  assert.ok(total > 0);
  console.log(k, "PASS 十人三十局，互動", total, "次，平均每桌每局", (total / 30).toFixed(2), "次");
}

// 走實際房間收發，替換 Cloudflare 容器、儲存及連線。
import { registerHooks } from "node:module";
registerHooks({ resolve: (s,c,next) => s === "cloudflare:workers" ?
  { url: "data:text/javascript,export class DurableObject{}", shortCircuit: true } : next(s,c) });
const { Room } = await import("../worker/index.js");
const real = Date.now;
try {
  let peak = 0;
  for (const k of ["run", "rush", "roach", "catch", "stack", "bang", "tray", "order"]) {
    const { T, g, at } = room(k, 10, 0, 213);
    const sockets = g.ids.map(id => ({
      sent: [], received: [], deserializeAttachment: () => ({ id }),
      send(m) { this.received.push([Date.now(), JSON.parse(m)]); }
    }));
    const server = Object.assign(Object.create(Room.prototype), {
      T, ctx: { getWebSockets: () => sockets, storage: { put() {}, setAlarm() {} } },
      L: { sync() {} }, C: { settle() {}, sum: () => ({}) }
    });
    const start = g.since;
    Date.now = () => T.now();
    const send = (w,m) => { w.sent.push([Date.now()]); return server.webSocketMessage(w,JSON.stringify(m)); };
    for (let ms = 0; ms < 3000; ms += 200) {
      at(ms);
      for (const w of sockets) await send(w, { t: "pos", d: [1,0,0], link: [g.seed,1,1] });
    }
    at(2900);
    const act = (w,a,x) => send(w,{ t: "a", a, x, r: g.r });
    if (k === "catch") {
      for (const w of sockets) await act(w,"hot",null);
      assert.ok(Object.keys(g.peppers).length >= 9);
      for (const [id,entry] of Object.entries(g.peppers)) assert.equal(entry[2],id);
    }
    if (["run","stack","tray","order"].includes(k)) {
      for (let i=0; i<5; i++) {
        await act(sockets[i],"score",[1,g.seed,1,1]);
        await act(sockets[i],"zap",g.ids[i+5]);
      }
      assert.equal(Object.keys(g.zv).length,5);
    }
    at(3000);
    for (const w of sockets) if (!(w.deserializeAttachment().id in g.v)) await send(w, { t: "a", a: "score", x: [1,g.seed,1,1], r: g.r });
    for (const w of sockets) {
      const batch = w.received.filter(([,m]) => m.t === "pos").pop()[1];
      assert.equal(Object.keys(batch.batch).length,10);
      assert.deepEqual(batch.d,batch.batch[batch.p]);
      assert.deepEqual(batch.links,g.links);
      const end = w.received[w.received.length-1][1];
      assert.equal(end.S.g.ph,"end");
      assert.deepEqual(end.S.g.joins,g.joins);
      assert.equal(Date.now()-start,3000);
      for (const list of [w.sent,w.received]) for (const [t] of list)
        peak = Math.max(peak,list.filter(([u]) => u >= t && u < t+1000).length);
    }
  }
  assert.ok(peak <= 10);
  console.log("十人房連續位置、鬧場與同秒交分 PASS，單向每秒最高",peak,"則");
} finally { Date.now = real; }

// 倒數少一支回覆就全桌用舊規則，晚到或重送都不能改變本局。
for (const k of ["run", "roach", "catch", "stack", "tray"]) {
  for (const mixed of [false, true]) {
    const T = new Table(freshState("room"));
    let now = 1e12;
    T.now = () => now;
    for (let i = 0; i < 10; i++) T.addPlayer("p" + i, "人" + i, [0,0]);
    T.act(T.S.host, "lob", k);
    T.act(T.S.host, "start");
    const g = T.S.g, r = g.r;
    const server = Object.assign(Object.create(Room.prototype), { T });
    const confirm = (id, round) => server.webSocketMessage({ deserializeAttachment: () => ({ id }) },
      JSON.stringify({ t: "finale", r: round }));
    for (const id of g.ids) await confirm(id, mixed && id === "p9" ? r+1 : r);
    await confirm("p0", r);
    now = g.due;
    T.pump();
    await confirm("p9", r);
    for (const id of g.ids) assert.equal(T.viewFor(id).g.finale, !mixed);
    now += 5000;
    for (const id of g.ids) T.act(id, "score", mixed && id === "p9" ? 7 : [7,g.seed,0,0], g.r);
    assert.equal(g.ph, "end");
    assert.deepEqual(g.lose, []);
    assert.ok(g.top.every(([,n]) => n === 7));
  }
}
console.log("五款十人全新版、混版與延遲回覆 PASS");

// 金牌只由房間結算，交分仍用原分，上一版手機只回覆 finale。
for (const k of ["run", "tray", "roach"]) for (const mixed of [true, false]) {
  const T = new Table(freshState("room"));
  let now = 1e12;
  T.now = () => now;
  for (let i = 0; i < 10; i++) T.addPlayer("p"+i, "客人"+i, [0,0]);
  T.act(T.S.host,"lob",k);
  T.act(T.S.host,"start");
  const g = T.S.g, messages = [];
  const sockets = g.ids.map(id => ({ deserializeAttachment: () => ({ id }), send: m => messages.push(JSON.parse(m)) }));
  const server = Object.assign(Object.create(Room.prototype), { T, ctx: { getWebSockets: () => sockets } });
  const send = (i,m) => server.webSocketMessage(sockets[i], JSON.stringify(m));
  for (let i = 0; i < 10; i++) await send(i,{ t:"finale", r:g.r, race:mixed && i === 9 ? undefined : 1 });
  now = g.due; T.pump();
  assert.equal(!!g.race,!mixed);
  const span = k === "roach" ? 2000 : 4000;
  const pos = (i,n) => send(i,{ t:"pos", d:[n,0,0,n,0,n], link:[g.seed,0,0] });
  Date.now = () => now;
  try {
    await pos(0,3); await pos(1,2);
    now += span; await pos(0,4);
    assert.equal(messages.at(-1).pot?.[0], mixed ? undefined : "p0");
    await pos(1,8);
    now += span; await pos(0,5);
    assert.equal(messages.at(-1).pot?.[0], mixed ? undefined : "p1");
    assert.equal(messages.at(-1).batch.p1[0],8);
  } finally { Date.now = real; }
  for (const id of g.ids) T.act(id,"score",id === "p1" ? 8 : 10,g.r);
  assert.equal(g.v.p1,mixed ? 8 : k === "tray" ? 16 : 14);
  assert.equal(g.v.p0,10);
  assert.deepEqual(g.lose,mixed ? ["p1"] : []);
}
console.log("三款十人金牌轉手、原分與混版 PASS");
