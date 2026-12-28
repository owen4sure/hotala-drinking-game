import assert from "node:assert/strict";
import { Table, freshState, available, sides } from "../shared/engine.js";

let clock = 1e12, seed = 3819;
const failures = new Set();
function check(ok, msg) { if (!ok) failures.add(msg); }
function table(n) {
  const T = new Table(freshState("room"));
  T.now = () => clock;
  T.rnd = n => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) >>> 8) % n;
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "隊員" + i);
  assert(T.act("p0", "cup", ["new"]));
  return T;
}
let games = 0, rounds = 0, draws = 0, repeats = 0, unused = 0, seats = 0, maxGap = 0, missed = 0;
for (const n of [4, 6, 7, 10, 12]) for (let z = 0; z < 48; z++) {
  const T = table(n), S = T.S, C = S.cup, op = (...args) => assert(T.act(S.host, "cup", args));
  const ids = available(S), change = z >= 36;
  op("name", [0, "這支隊名一定超過八個字"]);
  assert.equal(C.name[0], "這支隊名一定超過");
  assert(!T.act("p1", "cup", ["new"]));
  assert(!T.act("p0", "side", ["p1", 2]));
  if (z % 2) ids.forEach((id, i) => assert(T.act(id, "side", i % 2)));
  else op("shuf");
  assert(T.act("p1", "dry", 1));
  op("to", [5,10,15][z % 3]);
  op("ready");

  if (change) {
    assert(T.act("p0", "host", "p1"));
    assert(!T.act("p0", "cup", ["game", "stack"]));
    const gone = sides(S)[1 - S.side.p1];
    gone.forEach(i => T.lost(i));
    assert(!T.act("p1", "cup", ["go"]));
    gone.forEach(i => T.addPlayer(i));
  }
  const pt = [0,0], count = {}, seen = new Set();
  let last = [];
  for (let r = 0; C.ph !== "over"; r++) {
    assert(r < 50);
    const duel = r % 2 === 1;
    if (C.mode !== (duel ? "duel" : "team")) op("mode", duel ? "duel" : "team");
    if (change && r === 1) {
      const id = C.pair.find(i => i !== S.host);
      T.drop(id, false, true);
      op("go");
      assert(!S.game && !C.pair.includes(id));
      T.addPlayer(id);
    }
    op("game", r % 3 ? "stack" : "order");
    op("go");
    const g = S.g;
    assert.equal(g.ph, "count");
    if (change && !r) {
      T.lost("p0"); T.addPlayer("p0");
      if (n < 12) { T.addPlayer("late"); assert(!g.ids.includes("late")); }
    }
    clock = g.due; T.pump(); clock += 6000;
    assert.equal(g.ph, "play");
    if (duel && !change) {
      for (const id of C.pair) {
        if (last.includes(id)) repeats++;
        count[id] = (count[id] || 0) + 1;
      }
      last = [...C.pair];
    }
    const w = r === 1 || r % 7 === 6 ? null : T.rnd(2);
    for (const id of g.ids) {
      seen.add(id);
      T.act(id, "score", S.side[id] === w ? 4 : 1, g.r);
    }
    assert.equal(g.ph, "end");
    rounds++;
    if (w === null) draws++; else pt[w] += duel ? 1 : 2;
    assert.deepEqual(C.pt, pt);
    assert.equal(C.log.length, r + 1);
    assert.equal(C.log[r].w, w);
    assert.equal(C.log[r].p, w === null ? 0 : duel ? 1 : 2);
    if (!r && !z) {
      check(!T.act(S.host, "next", null, g.r), "結算未滿兩秒可按準備");
      check(!T.act(S.host, "menu"), "房主可跳過準備");
      if (!S.g) continue;
    }
    clock += 2000;
    if (change && r === 2) {
      clock += 12999;
      assert(!T.act(S.host, "next", "all", g.r));
      clock++;
      assert(!T.act("p0", "next", "all", g.r));
      assert(T.act(S.host, "next", "all", g.r));
    } else for (const i of available(S)) {
      assert.equal(S.g, g);
      T.act(i, "next", null, g.r);
    }
    assert(!S.g);
  }
  assert.equal(S.cups.length, 1);
  assert.deepEqual(S.cups[0].pt, pt);
  assert(pt[C.win] >= C.to && pt[1-C.win] < C.to);
  assert(T.P("p1").dry);
  missed += ids.filter(i => !seen.has(i)).length;
  if (!change) {
    for (const L of sides(S)) {
      const a = L.map(i => count[i] || 0);
      seats += L.length;
      unused += a.filter(v => !v).length;
      maxGap = Math.max(maxGap, Math.max(...a) - Math.min(...a));
    }
  }
  check(!T.act(S.host, "cup", ["name", [0, "頒獎後改名"]]), "頒獎後隊名與收據不一致");
  op("again");
  assert.deepEqual(C.pt, [0,0]);
  assert(!C.log.length);
  games++;
}
console.log({ games, rounds, draws, repeats, seats, unused, maxGap, missed });
check(!repeats && maxGap <= 1 && !missed, "自動派代表連莊或漏派");
{
  const T = table(6), S = T.S, C = S.cup;
  for (const a of [["ready"], ["mode","duel"], ["game","stack"], ["go"]]) assert(T.act("p0","cup",a));
  assert(T.act("p0","menu"));
  check(!T.act(S.host, "cup", ["mode", "to"]), "接受非比賽模式");
  check(!Object.values(C.ap).some(Boolean), "取消的單挑仍占輪替次數");
}
assert.deepEqual([...failures], []);

// 隊友換隊不能改掉斷線者的隊籍，回來仍能為原隊取名。
{
  const T = table(6), S = T.S;
  for (const [i, id] of available(S).entries()) assert(T.act(id, "side", i % 2));
  T.lost("p1");
  assert(T.act("p0", "side", ["p2", 1]));
  T.addPlayer("p1");
  assert(sides(S)[1].includes("p1"), "隊友換隊後，重連被調到另一隊");
  assert(T.act("p1", "cup", ["name", [1, "熱炒隊"]]));
  for (const a of [["ready"], ["game","tug"], ["go"]]) assert(T.act("p0", "cup", a));
  const out = [...S.g.B];
  out.forEach(id => T.lost(id));
  clock = S.g.due;
  T.pump();
  assert(!S.game && S.cup.ph === "pick" && !S.cup.log.length);
  out.forEach(id => T.addPlayer(id));
  assert(T.act("p0", "cup", ["set"]));
  assert(T.act("p0", "cup", ["ready"]));
}

// 頒獎前結帳也只能結算一次。
{
  const T = table(4), S = T.S;
  for (const a of [["ready"], ["game","stack"], ["go"]]) assert(T.act("p0","cup",a));
  const [a,b] = S.g.B;
  T.P(a).sips = 8;
  T.act(b, "dry", 1);
  S.cup.pt[0] = 3;
  T.end({ winner:0, lose:[] });
  clock += 2000;
  assert(T.act("p0","bill"));
  assert.deepEqual(S.rcp.cups.map(x => x.pt), [[5,0]]);
  assert.equal(T.P(a).sips, 9);
  assert(T.P(b).dry && T.P(b).sips === 2);
  assert(!T.act("p0","bill"));
}
