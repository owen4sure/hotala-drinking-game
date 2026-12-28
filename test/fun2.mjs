import assert from "node:assert/strict";
import { GAMES } from "../shared/games.js";
import { Table, freshState } from "../shared/engine.js";
import { newSeat, step, dash } from "../shared/seat.js";
import { newPit, stepPit, crash, BACK } from "../shared/snake.js";
import { rushPoints, rushBot, RUSH_MAX } from "../shared/rush.js";
import { recoverBeat, bangBot, CAP } from "../shared/bang.js";
import { chase, HITW } from "../shared/react.js";

const table = (k, n = 4) => {
  const T = new Table(freshState("room"));
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "客人" + i, [0, 0]);
  T.act("p0", "lob", k);
  T.act("p0", "start");
  return T;
};
assert.equal(Object.keys(GAMES).length, 55);
for (const d of Object.values(GAMES)) assert(d.d && d.how.length, d.n);
{
  const w = newSeat([0, 0, 1, 1].map((tm, i) => ({ id: "p" + i, tm })), true);
  const a = w.b.p0;
  a.down = 1; a.dc = 5; w.pt = .01;
  step(w, 1 / 30);
  assert.equal(w.ph, "sit");
  assert(dash(w, a.id, 0));
  Object.assign(w.b.p1, { x: a.x, y: a.y });
  step(w, 1 / 30);
  assert.equal(w.b.p1.stun, 0);
  assert.equal(a.scare, 0);
  Object.assign(w.b.p2, { x: a.x, y: a.y });
  step(w, 1 / 30);
  assert.equal(a.scare, 1);
}
{
  const w = newPit(["a", "b", "c"]);
  Object.assign(w.s.a, { x: 800, y: 800 });
  Object.assign(w.s.b, { x: 850, y: 800, b: [[800, 800]] });
  assert(crash(w, "a", "b", 800, 800));
  assert(!w.s.b.say, "撞到身體不能把遠處的頭一起判死");
}
for (const time of [1, 16]) {
  const w = newPit(["a", "b", "c"]);
  w.t = time; w.s.a.x = 1699;
  stepPit(w, 1 / 30);
  if (time > 15) assert(w.out.includes("a"));
  else {
    assert.equal(w.s.a.back, BACK);
    for (let i = 0; i < 50; i++) stepPit(w, 1 / 30);
    assert(w.s.a.alive && w.s.a.gh > 0);
  }
}
assert.equal(rushPoints(12, .5, true), 35);
assert.equal(rushPoints(12, .5, false), 30);
assert.equal(recoverBeat(0, 12, true), 13);
assert.equal(recoverBeat(0, 12, false), 1);
assert.equal(recoverBeat(4, 0, true), 5);
for (let seed = 1; seed <= 50; seed++) {
  let n = seed;
  const T = { rnd: max => (n = n * 16807 % 2147483647) % max };
  for (const bot of [rushBot, bangBot]) {
    const [, score, time, track] = bot(T, { seed });
    assert(score > 0 && score <= (bot === rushBot ? RUSH_MAX : CAP));
    assert.equal(track[track.length - 1][1], score);
    assert(track.every(([t, pts], i) => t <= time && (!i || t >= track[i - 1][0] && pts >= track[i - 1][1])));
  }
}
assert.equal(chase({ a: 550, b: 520, c: 300, d: -1 }, "a"), "b");
assert.equal(chase({ a: HITW, b: 300 }, "a"), "b");
assert.equal(chase({ a: 300, b: 300 }, "a"), null);
{
  const T = table("timer"), g = T.S.g;
  T.act("p0", "heckle", null, g.r);
  assert(!g.calls);
  T.act("p0", "score", 805, g.r);
  T.act("p0", "heckle", null, g.r);
  const v = T.viewFor("p1").g, shouted = v.calls.p0;
  assert(v.calls.p0 > 0 && v.calls.p0 < 10);
  assert.equal(v.v.p0, 1);
  T.act("p0", "heckle", null, g.r);
  assert.equal(g.calls.p0, shouted);
  for (const i of T.ids.slice(1)) T.act(i, "score", 804, g.r);
  GAMES.timer.tick(T, g);
  assert.deepEqual(g.calls, {});
}
{
  const T = table("far"), g = T.S.g;
  g.a = 100;
  [700, 80, 101, 330].forEach((n, i) => T.act("p" + i, "num", n, g.r));
  assert.equal(T.viewFor("p0").g.a, undefined);
  [80, 101, 101, 330].forEach((n, i) => T.act("p" + i, "bet", n, g.r));
  assert.deepEqual(g.saved, { p0: "p1" });
  assert.deepEqual(g.lose, []);
}
{
  const T = table("bottle", 10), seen = new Set();
  T.pick = arr => arr[0];
  delete T.S.g.played;
  for (let i = 0; i < 10; i++) {
    const g = T.S.g;
    T.act(T.ids.find(id => id !== g.from), "spin", null, g.r);
    assert.equal(g.ph, "ready");
    T.act(g.from, "spin", null, g.r);
    assert.notEqual(g.t, g.from);
    seen.add(g.t);
    T.begin("bottle", g);
  }
  assert.equal(seen.size, 10);
}
{
  const T = table("far", 2), g = T.S.g;
  g.a = 100;
  T.act("p0", "num", 800, g.r);
  T.act("p1", "num", 100, g.r);
  assert.deepEqual(g.lose, ["p0"]);
  assert.deepEqual(g.saved, {});
}
console.log("八款互動與 55 款文案欄位通過");

{
  const [A, G, S, T, U, D] = await Promise.all(["arena", "gun", "splash", "tank", "sumo", "dodge"].map(name => import("../shared/" + name + ".js")));
  assert.equal(G.GUNS[1].n, "汽水散彈");
  assert.equal(G.volley(1, 0, 0, 0).length, 7);
  const trials = Number(process.env.FUN_ROUNDS || 24), dt = 1 / 30;
  const games = [
    [A, "熱炒大亂鬥", (p, i) => A.newWorld(p, true, i % A.MAPS.length), A.ITEMS.map(a => a[0])],
    [G, "瓶蓋槍戰", (p, i) => G.newGun(p, { md: i % 3, map: Math.floor(i / 3) % 3 }), ["補血", ...G.GUNS.slice(1).map(g => g.n)]],
    [S, "水球大戰", (p, i) => S.newSplash(p, true, i % S.MAPS.length), S.ITEMS],
    [T, "酒桶坦克", (p, i) => T.newTank(p, { team: true, map: i % T.MAPS.length }), T.ITEMS.slice(1)],
    [U, "碰杯相撲", (p, i) => U.newRing(p, Math.random, i % U.TABLES.length), ["變大"]],
    [D, "熱炒躲避球", (p, i) => D.newDodge(p, true, i % D.MAPS.length), D.BALL.slice(1)]
  ];
  const ratio = (v, n) => n ? +(100 * v / n).toFixed(1) : null;
  const avg = a => a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : null;
  const old = Math.random;
  try {
    for (const [game, name, start, items] of games) {
      const uses = items.map(() => 0), wins = A.FK.map(() => 0), field = A.FK.map(() => 0);
      const rounds = [], fights = [], returns = [], exchanges = [];
      const shots = game === G ? G.GUNS.map(g => g.n).concat("手榴彈") : game === T ? ["普通彈", "三連發", "穿牆彈"] : game === D ? items : [];
      const fires = shots.map(() => 0);
      let rookie = 0, tied = 0, sweep = 0, ko = 0;
      for (let i = 0; i < trials; i++) {
        let seed = Math.imul(17971 + i, 0x9e3779b1);
        Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
        const deck = A.FK.slice(), list = A.FK.map((_, j) => ({ id: "p" + j, f: deck.splice(Math.floor(Math.random() * deck.length), 1)[0], tm: j % 2 }));
        const w = start(list, i), players = Object.values(w.b), novice = list[i % 4];
        let n = 0, first = null, last = null, begin = 0;
        const down = new Map();
        while (!(game === A ? w.left <= 0 : game.done(w))) {
          assert(++n < 18000, name + " 未結算");
          for (const p of list) {
            // 一位新手每五幀漏看一幀，維持原移動，反應計時也暫停。
            if (novice === p && n % 5 === 0) continue;
            (game.bot || A.botThink)(w, p.id, dt, .5);
          }
          if (game === U) { U.step(w, U.DT); U.step(w, U.DT); }
          else game.step(w, dt);
          for (const e of w.ev) {
            if (e[0] === "hit" && !(game === D && e[6] === "pass")) {
              first ??= n;
              if (last === null || n - last > 90) {
                if (last !== null) exchanges.push((last - begin + 1) * dt);
                begin = n;
              }
              last = n;
            }
            if (e[0] === "big") uses[0]++;
            if (e[0] === "s" && game === G) fires[e[3]]++;
            if (e[0] === "n" && game === G) fires[shots.length - 1]++;
            if (e[0] === "s" && game === T && !e[8]) fires[e[6]]++;
            if (e[0] === "s" && game === D) fires[e[3] - 1]++;
            if (e[0] === "pick") uses[e[2] - 1]++;
            if (e[0] === "item") uses[game === S ? e[3] - 1 : game === T ? e[2] - 1 : e[2]]++;
          }
          w.ev.length = 0;
          for (const b of players) {
            if (game === D ? b.hp <= 0 : b.down > 0) {
              if (!down.has(b)) { ko++; down.set(b, n); }
            } else if (down.has(b)) {
              returns.push((n - down.get(b)) * dt); down.delete(b);
            }
          }
        }
        if (last !== null) exchanges.push((last - begin + 1) * dt);
        rounds.push(n * dt);
        if (first !== null) fights.push(first * dt);
        const sc = game === A || game === U ? [0, 1].map(t => players.filter(b => b.tm === t).reduce((v, b) => v + (game === A ? b.cap : b.pt), 0)) : game === G ? G.result(w).sc : w.sc;
        assert(sc.length === 2 && sc.every(Number.isFinite), name);
        const gap = Math.abs(sc[0] - sc[1]), rank = game === G ? sc.map((s, k) => s * 1000 + G.result(w).kt[k]) : sc;
        const winner = rank[0] === rank[1] ? -1 : +(rank[1] > rank[0]);
        if (winner < 0) tied++;
        else if (winner === novice.tm) rookie++;
        if (game === U ? gap >= 8 : gap && Math.max(...sc) >= 3 * Math.min(...sc)) sweep++;
        for (const p of list) {
          const j = A.FK.indexOf(p.f);
          field[j]++; if (p.tm === winner) wins[j]++;
        }
      }
      assert(fights.length && returns.length && uses.every(v => Number.isFinite(v) && v > 0), name);
      const total = uses.reduce((a, b) => a + b, 0);
      const fired = fires.reduce((a, b) => a + b, 0);
      if (shots.length) assert(fired > 0);
      assert(total > 0 && field.every(v => v === trials));
      // 兩隊各兩人。連續三秒沒命中算一次交戰結束，回場只計有回來的，三倍分差或相撲差八分算一面倒。
      console.log(name, { 場數: trials, 平均全場秒: avg(rounds), 平均交戰秒: avg(exchanges), 首次命中秒: avg(fights), 回場秒: avg(returns), 回場: returns.length, 倒地: ko,
        一面倒率: ratio(sweep, trials), 新手隊勝率: ratio(rookie, trials), 平手: tied, 撿取: total,
        ...(shots.length ? { 出手占比: Object.fromEntries(shots.map((s, i) => [s, ratio(fires[i], fired)])) } : {}),
        撿取占比: Object.fromEntries(items.map((it, i) => [it, ratio(uses[i], total)])),
        角色出場占比及隊勝率: game === T || game === U ? "無角色" : Object.fromEntries(A.FK.map((k, i) => [k, [ratio(field[i], 4 * trials), ratio(wins[i], field[i])]])) });
    }
  } finally { Math.random = old; }
}
