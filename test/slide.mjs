// 固定電腦玩家亂數，虛擬時間只往引擎排好的下一次動作走。
import assert from "node:assert/strict";
import { Table, freshState, CUP } from "../shared/engine.js";
import { sim, points, HALF, LEN, R, LIMIT } from "../shared/slide.js";

let now = 1e12, seed = 1993;
const table = (n, mode = "room", bots = false) => {
  const T = new Table(freshState(mode));
  T.now = () => now;
  T.rnd = n => Math.floor(((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296) * n);
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [i % 8, 0], bots);
  T.S.host = "p0";
  assert(T.act("p0", "lob", "slide") && T.act("p0", "start"));
  return T;
};
const pump = T => {
  const at = T.dueAt();
  assert(Number.isFinite(at) && at >= now, "排程卡住");
  now = at;
  assert(T.pump());
};
function check(cups) {
  for (let i = 0; i < cups.length; i++) {
    const c = cups[i];
    if (c.fallen) continue;
    assert(Math.abs(c.x) <= HALF && Number.isFinite(c.y) && c.y <= LEN);
    for (let j = 0; j < i; j++) {
      const b = cups[j];
      if (!b.fallen) assert(Math.hypot(b.x - c.x, b.y - c.y) >= R * 2 - 1e-6, "杯子重疊");
    }
  }
}
const line = [{ id: "a", x: 0, y: 710 }, { id: "b", x: 0, y: 755 }, { id: "c", x: 0, y: 900 }];
const shot = { id: "d", x: 0, vx: 0, vy: 1100 };
const original = JSON.stringify([line, shot]), ref = sim(line, shot, check);
assert(ref.events.some(e => e.type === "fall") && ref.events.filter(e => e.type === "hit").length >= 2);
for (let i = 0; i < 10000; i++) assert.deepEqual(sim(line, shot), ref);
assert.equal(JSON.stringify([line, shot]), original);
assert.deepEqual([0, 449, 450, 659, 660, 839, 840, 999].map(points), [0, 0, 1, 1, 2, 2, 3, 3]);
for (const [vy, n] of [[300, 0], [750, 1], [850, 2], [950, 3]]) {
  const q = sim([], { ...shot, vy });
  assert.equal(points(q.cups[0].y), n);
  assert(Math.abs(q.steps / 120 - vy / 500) < .02);
}
for (const vx of [-300, 0, 300]) assert.equal(sim([], { ...shot, vx, vy: 1050 }).cups.length, 0);
// 故意反覆用最低出手速度擠同一個起點，含第一格都不能疊杯。
let packed = [];
for (let i = 0; i < 14; i++) {
  const next = sim(packed, { id: String(i), x: 0, vx: 0, vy: 200 }, check);
  assert(next.steps < 1200);
  packed = next.cups;
}
assert.equal(packed.length, 14);
const pushed = sim([{ id: "d", x: 0, y: 800 }], { ...shot, vy: 940 });
assert.equal(points(pushed.cups[0].y), 3);
console.log("同一組連撞重播 10000 次，結果一致");

{
  const T = table(3), g = T.S.g, before = JSON.stringify(g);
  const good = [0, 0, 900];
  for (const x of [null, {}, [], "0,0,900", [0, 0], [...good, 1], ["0", 0, 900], [true, 0, 900], [0, null, 900], [0, 0, {}], [0, NaN, 900], [Infinity, 0, 900], [0, 0, -10], [0, 0, 1e6], [LIMIT + 1, 0, 900], [0, 600, 900], [0, 200, 1120]]) T.act(g.t, "throw", x, g.r);
  T.act(g.t, "throw", good, g.r - 1);
  T.act(T.next(g.t), "throw", good, g.r);
  assert.equal(JSON.stringify(g), before);
  assert.equal(T.dueAt(), now + 20000);
  pump(T);
  assert.equal(g.ph, "roll");
  assert.equal(g.next.length, 1);
  assert.equal(points(g.next[0].y), 0);
  const roll = JSON.stringify(g);
  T.act(g.t, "throw", good, g.r);
  assert.equal(JSON.stringify(g), roll);
  T.drop(g.shot.id, true, true);
  pump(T);
  T.drop(g.t, true, true);
  assert.equal(T.S.game, null);
}
for (const disconnect of [false, true]) {
  const T = table(5), g = T.S.g, id = g.t;
  if (disconnect) T.lost(id);
  else T.drop(id, true, true);
  for (let i = 0; i < 40 && g.ph !== "end"; i++) {
    if (g.t) assert(T.on(g.t));
    pump(T);
  }
  assert.equal(g.ph, "end");
  assert(!g.tab.some(r => r.id === id));
}
for (const tied of [true, false]) {
  const T = table(3, "local"), g = T.S.g;
  for (let i = 0; i < 9; i++) {
    assert.equal(T.dueAt(), Infinity);
    now += 30000;
    T.act(g.t, "throw", !tied && i === 0 ? [0, 0, 950] : [150, 300, 900], g.r);
    assert.equal(g.ph, "roll");
    pump(T);
  }
  assert.equal(g.ph, "end");
  assert.deepEqual(g.tab.map(r => r.n), [tied ? 0 : 3, 0, 0]);
  assert.deepEqual(g.lose.slice().sort(), tied ? [] : g.order.slice(1).sort());
  assert.deepEqual(T.S.sip?.who || [], g.lose);
}
assert(CUP.duel.includes("slide") && !CUP.team.includes("slide"));
{
  const T = table(6, "local");
  for (const a of [["new"], ["ready"], ["mode", "duel"], ["game", "slide"], ["go"]]) assert(T.act("p0", "cup", a));
  const g = T.S.g;
  assert.equal(g.order.length, 2);
  assert.deepEqual(g.order.slice().sort(), T.S.cup.pair.slice().sort());
  for (let i = 0; i < 6; i++) {
    T.act(g.t, "throw", i ? [150, 300, 900] : [0, 0, 950], g.r);
    pump(T);
  }
  assert.equal(g.cup.p, 1);
  assert.equal(T.S.cup.pair[g.cup.w], g.order[0]);
}
let games = 0, ms = 0, shots = 0, wins = 0, losses = 0, ko = 0, fall = 0;
for (let n = 2; n <= 12; n++) {
  const per = n <= 4 ? 3 : 2;
  for (let j = 0; j < 40; j++) {
    const T = table(n, "room", true), g = T.S.g, start = now, sum = {};
    assert.deepEqual([...g.order].sort(), T.ids.sort());
    for (let i = 0; i < n * per; i++) {
      const id = (g.seq || g.order)[i % n], pre = structuredClone(g.cups);
      assert.equal(g.ph, "aim");
      assert.equal(g.t, id);
      assert(T.dueAt() < g.due, "電腦沒有出手");
      pump(T);
      assert.equal(g.ph, "roll");
      assert.equal(g.shot.id, id);
      assert.deepEqual(g.cups, pre);
      const tv = JSON.parse(JSON.stringify(T.viewFor("tv").g));
      const replay = sim(tv.cups, tv.shot, check);
      assert.deepEqual(replay.cups, g.next);
      assert(Math.abs(g.due - now - replay.steps * 1000 / 120 - (replay.events.length || g.k + 1 === g.order.length * g.per ? 900 : 400)) < 1.01);
      pump(T);
      // 最後一杯滑完全部留著算；中途四人以下每輪清桌，五人以上只留最新四杯
      const last = i + 1 === n * per, keep = last ? replay.cups : n > 4 ? replay.cups.slice(-4) : (i + 1) % n ? replay.cups : [];
      for (const c of last ? replay.cups : replay.cups.slice(0, replay.cups.length - keep.length)) { const q = sum[c.id] ||= [0, 0], v = points(c.y); q[0] += v; q[1] = Math.max(q[1], v); }
      assert.deepEqual(g.cups, keep);
      shots++;
    }
    assert.equal(g.ph, "end");
    assert.equal(g.tab.length, n);
    const high = g.tab[0].n, low = g.tab.at(-1).n;
    assert.deepEqual(g.lose.slice().sort(), high === low ? [] : g.tab.filter(r => r.n === low).map(r => r.id).sort());
    for (const [i, r] of g.tab.entries()) {
      assert.equal(r.n, sum[r.id]?.[0] || 0);
      assert.equal(r.best, sum[r.id]?.[1] || 0);
      assert(!i || r.n <= g.tab[i - 1].n);
      assert.equal(T.P(r.id).sips, +g.lose.includes(r.id));
      ko += r.ko; fall += r.fall;
    }
    if (n === 2) { wins += T.P("p0").wins; losses += T.P("p0").sips; }
    ms += now - start; games++;
  }
}
assert(wins && losses && ko > 0 && ko <= fall);
console.log(`電腦 2 到 12 人各 40 場，共 ${games} 場 ${shots} 杯，模擬平均 ${(ms / games / 1000).toFixed(1)} 秒，摔落 ${fall} 杯，其中撞掉對手 ${ko} 杯`);
console.log(`雙人玩家 p0 ${wins} 勝 ${losses} 敗 ${40 - wins - losses} 平`);
