// 本機訊息規格與正常遊玩速率，時鐘只在這支測試內推進。
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { Table, freshState, clean } from "../shared/engine.js";
registerHooks({ resolve: (s, c, next) => s === "cloudflare:workers"
  ? { url: "data:text/javascript,export class DurableObject{}", shortCircuit: true }
  : next(s, c) });
const { Room } = await import("../worker/index.js");
const T = new Table(freshState("room"));
const sockets = Array.from({ length: 10 }, (_, i) => {
  const id = "p" + i;
  T.addPlayer(id, "玩家" + i, [0, 0]);
  return { deserializeAttachment: () => ({ id }) };
});
T.S.host = "p0";
const received = new Map(), sent = [];
const room = Object.assign(Object.create(Room.prototype), {
  T, L: { msg(id) { received.set(id, (received.get(id) || 0) + 1); } },
  cast(m) { sent.push(m); }, keepInk() {}
});
const real = Date.now;
let now = real();
try {
  Date.now = () => now;
  for (let n = 1; n <= 200; n++, now += 50) {
    for (const w of sockets) await room.webSocketMessage(w, JSON.stringify({ t: "l", k: "i", x: 1, y: 0, n }));
  }
} finally { Date.now = real; }
assert.equal(received.size, 10);
for (const count of received.values()) assert.equal(count, 200);
T.S.game = "draw";
T.S.g = { ph: "draw", t: "p0" };
T.ink = [];
const ink = { t: "ink", k: 1, h: 2, w: 11, p: [12, 23, 34, 45] };
await room.webSocketMessage(sockets[0], JSON.stringify(ink));
assert.deepEqual(sent[0], {...ink,group:0});
await room.webSocketMessage(sockets[0], JSON.stringify({ t: "ink", c: "clear", k: 1 }));
assert.deepEqual(T.ink, []);
assert.deepEqual(sent[1], { t: "ink", c: "clear",group:0 });
T.S.g.rooms=[{t:"p0",ids:["p0","p2"]},{t:"p1",ids:["p1","p3"]}];
await room.webSocketMessage(sockets[2], JSON.stringify(ink));
assert.equal(sent.length,2);
await room.webSocketMessage(sockets[1], JSON.stringify(ink));
assert.deepEqual(sent[2], {...ink,group:1});
await room.webSocketMessage(sockets[0], JSON.stringify({t:"ink",c:"clear"}));
assert.deepEqual(T.ink,[sent[2]]);
assert.equal(clean("  小林𠮷  ", 8), "小林𠮷");
assert.equal(clean("一二三四五六七𠮷", 8), "一二三四五六七");
assert.equal(clean("小林\u2069", 8), "小林");
console.log("PASS 10 人各 200 則正常輸入、筆畫、姓名");
