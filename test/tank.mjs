// node test/tank.mjs [每組場數]。只用虛擬時間，不建立瀏覽器、音訊或連線。
import assert from "node:assert/strict";
import * as G from "../shared/tank.js";
import { Table, freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
import { Live } from "../shared/live.js";
globalThis.document = { hidden: true }; globalThis.addEventListener = () => {};
const { TankClient } = await import("../js/tankview.js"), { rng } = await import("../js/fx.js");
const dt = 1 / 30, ids = ["a", "b"], make = seed => G.newTank(ids.map(id => ({ id })), { rnd: rng(seed), map: seed % 3 });
function lobby(n, opt, rnd) {
  const T = new Table(freshState("room")); T.rnd = n => rnd() * n | 0;
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "車手" + i, [0, 0]);
  T.act("p0", "lob", "tank"); T.act("p0", "opt", opt);
  if (opt === 2) for (let i = 0; i < n; i++) T.act("p0", "side", ["p" + i, i % 2]);
  assert(T.act("p0", "start")); GAMES.tank.tick(T, T.S.g); return T;
}
{
  const failed = [], check = (v, name) => { if (!v) failed.push(name); };
  const field = n => { const w = G.newTank(Array.from({ length: n }, (_, i) => ({ id: "p" + i })), { rnd: rng(1) }); w.grid.fill(0); w.layout = w.grid.join(""); return w; };
  for (const x of [515, 509]) for (const first of [0, 1]) {
    const w = field(2), [a, b] = w.all; w.grid[60] = 2; a.x = 372; b.x = x; a.y = b.y = 440;
    for (const i of [first, 1 - first]) G.fire(w, w.all[i].id, i * Math.PI);
    for (let j = 0; j < 12; j++) G.step(w, dt);
    check(a.boxes === 1 && a.dead && !b.dead && w.sc[1] === 1, "1 先撞箱 " + x + "/" + first);
  }
  for (const skip of [20, 150]) {
    const w = field(4), n = new TankClient("p0");
    w.all.forEach((b, i) => { b.x = 100 + i * 140; b.y = i < 2 ? 200 : 500; });
    for (let i = 0; i <= skip + 30; i++) {
      if (i === 1) G.fire(w, "p1", Math.PI);
      G.away(w, "p0", i > 0 && i <= skip, dt); G.step(w, dt);
      const at = i * 1000 / 30, m = { at, ...G.snap(w) };
      if (!i || i > skip) { n.push(m, at); n.frame(at, dt, 0, 0, () => {}); }
    }
    check(w.b.p0.dead && n.fallen.p0 && !n.pos.p0, "10 漏收爆車 " + skip);
  }
  {
    const w = field(2), n = new TankClient("tv"); let landed = 0;
    w.all.forEach((b, i) => { b.x = 300 + i * 300; b.y = 200; });
    for (let i = 0; i < 42; i++) {
      if (i === 1) G.fire(w, "p0", 0); if (i === 6) G.fire(w, "p1", Math.PI);
      G.step(w, dt); const at = i * 1000 / 30, m = { at, ...G.snap(w) }; n.push(m, at);
      landed += n.frame(at, dt, 0, 0, () => {}).filter(v => v[0] === "land").length;
      if (w.pause && (m.shots.length || n.shots.L.some(s => s.o === "p1"))) { check(false, "16 坦克殘彈"); break; }
    }
    check(w.pause && landed === 1, "16 坦克最後一擊");
  }
  {
    const w = field(12); let reads = 0;
    w.all.forEach((b, i) => { b.x = 130; b.y = 36 + i * 55; });
    for (let i = 0; i < 8; i++) G.step(w, dt);
    for (const b of w.all) { const hs = b.hs; Object.defineProperty(b, "hs", { get() { reads++; return hs; } }); G.fire(w, b.id, 0, 1, .1); }
    G.step(w, dt); check(w.shots.length === 12 && reads === 24, "20 坦克回溯 " + (reads - 12));
  }
  console.log("坦克回歸 1 10 16 20", failed.length ? failed : "PASS");
  assert.deepEqual(failed, []);
}
// 歷史位置和現位都要在各自的範圍內。
for (const [then, now, hit] of [[34, 67.2, false], [34, 46.1, false], [34, 45, true], [40, 20, false]]) {
  const w = make(1), { a, b } = w.b;
  w.grid.fill(0); w.t = 1;
  Object.assign(a, { x: 180, y: 400 });
  Object.assign(b, { x: 400, y: 400 + now, hs: [[.8, 400, 400 + then], [1, 400, 400 + then]] });
  G.fire(w, "a", 0, 1, .2);
  w.shots[0].x = 394;
  G.step(w, dt);
  assert.equal(!!b.down, hit, "彈珠距離 " + now);
}
{
  const w = make(1), { a, b } = w.b;
  w.grid.fill(0); w.t = 1;
  Object.assign(a, { x: 400, y: 420, hs: [[.8, 400, 440], [1, 400, 440]] });
  Object.assign(b, { x: 700, y: 700 });
  G.fire(w, "a", 0, 1, .2);
  Object.assign(w.shots[0], { x: 394, y: 400, hops: 1 });
  G.step(w, dt);
  assert(!a.down, "反彈打自己也要碰到回溯位置");
}
function checks() {
  const w = make(4), L = new Live({}, () => {}, () => {}); L.w = w; L.kind = "tank";
  const { a, b } = w.b;
  for (const v of [1e308, -1e308, null, Infinity, NaN, {}, [], "7"]) for (const k of ["f", "i", "bean"])
    L.msg("a", { k, rd: 1, x: v, y: v, a: v, l: v, n: v, s: v, score: 99, hit: "b" });
  assert(w.shots.length <= 1 && !b.down && !w.sc[0] && !w.beans.length);
  for (let i = 0; i < 119; i++) G.away(w, "a", true, dt);
  assert(!a.down); G.away(w, "a", true, dt); assert(a.down && !G.fire(w, "a", 1));
  G.away(w, "a", false, dt); assert(!a.down);
  w.shots.length = 0; w.grid.fill(0);
  Object.assign(a, { x: 380, y: 440, cd: 0 }); Object.assign(b, { x: 420, y: 440 });
  assert(G.fire(w, "a", 0)); w.left = .01; const before = G.result(w); for (let i = 0; i < 60; i++) G.step(w, dt);
  assert(G.done(w) && !b.down); assert.deepEqual(G.result(w), before); assert(!G.fire(w, "a", 0));
  const arena = make(1); arena.grid.fill(0);
  const s = G.marble(440, 440, 0, 0); let stop = false;
  for (let i = 0; i < 500 && !stop; i++) stop = G.fly(s, dt, arena.grid);
  assert(stop && s.hops === 2 && s.vx > 0);
  arena.grid[5 * G.N + 6] = 2;
  const p = G.marble(440, 440, 0, 2); assert(!G.fly(p, .5, arena.grid) && p.x > 560);
  const A = arena.b.a; Object.assign(A, { x: 440, y: 440, power: 1 });
  G.fire(arena, "a", 0); assert.equal(arena.shots.length, 3);
  A.cd = 0; assert(!G.fire(arena, "a", 0)); G.step(arena, .1); assert.equal(A.boxes, 1);
  const self = make(1); Object.assign(self.b.a, { x: 80, y: 40 }); Object.assign(self.b.b, { x: 840, y: 840 });
  G.fire(self, "a", Math.PI); for (let i = 0; i < 20; i++) G.step(self, dt);
  assert.equal(self.b.a.self, 1); assert.equal(self.sc[1], 1);
  const z = G.newTank(["a", "b", "c"].map(id => ({ id })), { rnd: rng(32) });
  Object.assign(z.b.a, { x: 80, y: 40, shield: 1 }); G.fire(z, "a", Math.PI);
  for (let i = 0; i < 20; i++) G.step(z, dt);
  assert(!z.b.a.shield && !z.b.a.down); G.fire(z, "a", Math.PI);
  for (let i = 0; i < 20; i++) G.step(z, dt);
  assert(z.b.a.down && !G.bean(z, "a", .5, .5));
  for (let i = 0; i < 90; i++) G.step(z, dt);
  assert(G.bean(z, "a", z.b.b.x / G.W, z.b.b.y / G.W) && !G.bean(z, "a", .5, .5));
  for (let i = 0; i < 12; i++) G.step(z, dt);
  assert(z.b.a.push && !z.b.b.down);
  const T = lobby(4, 0, rng(5)); T.P("p1").bot = true;
  GAMES.tank.over(T, T.S.g, [3, 0, 0, 0].map((n, i) => ({ id: "p" + i, n })));
  assert.deepEqual(T.S.sip.who, ["p1", "p2", "p3"]);
}
// 雙向延遲、抖動、短暫斷流。兩端對同一發的顯示各算一次，連沒播到的也算錯。
function duel(one, jit, spike, seed) {
  const rnd = rng(seed), Q = [], C = ids.map(me => ({ me, client: new TankClient(me), up: 0, dn: 0, stall: 0, turn: 0, cool: 0 }));
  const delay = () => one - Math.log(1 - rnd()) * jit;
  const w = make(seed), live = new Live({}, () => {}, () => {}); live.kind = "tank"; live.w = w;
  // 半數保留隨機出生點，半數在各張迷宮中央通道迎面交火，避免只測到自爆。
  let round = 0;
  let hits = 0, far = 0, jump = 0, frames = 0, confirmed = 0, moving = 0, bounced = 0, enemy = 0;
  for (let t = 0, ts = 0, tc = 0; t < 154000; t++) {
    for (let i = 0; i < Q.length;) if (Q[i][0] <= t) Q.splice(i, 1)[0][1](t); else i++;
    if (t >= ts && !G.done(w)) {
      const D = (1000 / 30 + (rnd() - .5) * 6) / 1000; ts += D * 1000; G.step(w, D);
      if (round !== w.rd && seed % 2 === 0) {
        round = w.rd;
        Object.assign(w.b.a, { x: 365, y: 440 }); Object.assign(w.b.b, { x: 515, y: 440 });
      }
      const m = G.snap(w); m.at = t + 55555;
      for (const v of m.e) if (v[0] === "hit" && v[3]) confirmed += C.length;
      const data = JSON.stringify(m);
      for (const c of C) {
        if (rnd() < spike / 30) c.stall = t + 260;
        c.dn = Math.max(c.dn, c.stall, t + delay()); Q.push([c.dn, now => c.client.push(JSON.parse(data), now)]);
      }
    }
    if (t < tc) continue; tc += 1000 / 60;
    for (const c of C) {
      const u = c.client, id = c.me === "a" ? "b" : "a", send = o => { c.up = Math.max(c.up, t + delay()); Q.push([c.up, () => live.msg(c.me, o)]); };
      if (!u.my) continue;
      if (t >= c.turn) { c.turn = t + 280 + rnd() * 480; const [x, y] = u.pos[id] || [440, 440]; c.a = Math.atan2(y - u.walk.y, x - u.walk.x) + (rnd() - .5) * 2.5; }
      const E = u.frame(t, 1 / 60, Math.cos(c.a), Math.sin(c.a), send), p = u.pos[id];
      if (p && c.prev && c.rd === u.last.rd && !u.last.pause) {
        const d = Math.hypot(p[0] - c.prev[0], p[1] - c.prev[1]); frames++; if (d > .4) moving++;
        if (d > G.SPEED / 60 * 3.2 + 9) jump++;
      }
      c.rd = u.last.rd; c.prev = p;
      if (p && t >= c.cool) { const o = u.shoot(null, t); if (o) { send(o); c.cool = t + 540; } }
      for (const [k, victim, by, why, at, s] of E) if (k === "land" && (s || why === "ball")) {
        hits++; if (by !== victim) enemy++; if (s?.hops) bounced++;
        if (!s || !u.pos[victim] || Math.hypot(s.x - at[0], s.y - at[1]) > G.R + G.RAD + 1) far++;
      }
    }
    if (G.done(w) && !Q.length && t > ts + 1000) break;
  }
  return { hits, far: far + Math.abs(confirmed - hits), jump, frames, confirmed, moving, bounced, enemy };
}
function network() {
  for (const [name, one, jit, spike] of [["家用", 12, 4, 0], ["行動", 30, 18, 0], ["壅塞", 45, 45, .25]]) {
    const sum = {};
    for (let j = 0; j < 40; j++) {
      const v = duel(one, jit, spike, j + 101);
      for (const k in v) sum[k] = (sum[k] || 0) + v[k];
    }
    console.log(name, "未碰先爆", sum.far, "/", sum.confirmed, "對手跳動", sum.jump, "/", sum.frames, "反彈命中", sum.bounced, "打中別人", sum.enemy);
    assert(sum.confirmed >= 100 && sum.bounced > 0 && sum.enemy >= 40 && sum.moving > 1000);
    assert(sum.far / sum.confirmed < .03 && sum.jump / sum.frames < .01);
  }
}
function cup(mode) {
  const T = lobby(5, 0, rng(17)), op = (...a) => assert(T.act("p0", "cup", a));
  op("new"); op("ready"); op("mode", mode); op("game", "tank"); op("go");
  const g = T.S.g, duel = mode === "duel";
  assert.equal(T.S.game, "tank"); assert.equal(g.order.length, duel ? 2 : 5);
  if (duel) assert.deepEqual([...g.order].sort(), [...T.S.only].sort());
  GAMES.tank.tick(T, g);
  const L = new Live(T, () => {}, () => {});
  L.sync();
  try {
    const w = L.w;
    assert.equal(w.all.length, duel ? 2 : 6);
    if (duel) L.msg(T.here.find(id => !T.ids.includes(id)), { k: "f", a: 1, rd: 1 });
    L.msg(g.order[0], { k: "f", a: 1, rd: 2 });
    assert.equal(w.shots.length, 0);
    const p = T.P(g.A[0]); p.off = 1;
    for (let i = 0; i < 122; i++) { L.last = Date.now() - 34; L.loop(); }
    assert(w.b[p.id].out); p.off = 0;
    let back = false; for (let i = 0; i < 54; i++) { L.last = Date.now() - 34; L.loop(); back ||= !w.b[p.id].down; }
    assert(back && !w.b[p.id].out); // 回到場上就好，之後又被轟倒不算
    w.sc[0] = 2;
    for (const b of w.all) if (b.tm === 1) b.down = 1;
    for (let i = 0; i < 60 && L.w; i++) { L.last = Date.now() - 34; L.loop(); }
    assert.equal(g.ph, "end"); assert.deepEqual(T.S.cup.pt, [duel ? 1 : 2, 0]);
    assert.deepEqual([...T.S.sip.who].sort(), [...g.B].sort());
  } finally { L.stop(); }
}
checks(); cup("duel"); cup("team"); network();

function balance(repeats) {
  let games = 0, time = 0, capped = 0, min = Infinity, max = 0, rounds = 0;
  const solo = Array(12).fill(0), expected = Array(12).fill(0);
  for (let map = 0; map < G.MAPS.length; map++) {
    const wins = [0, 0]; let count = 0, seconds = 0;
    for (let n = 2; n <= 12; n++) for (let opt = 0; opt < 4; opt++) {
      for (let i = 0; i < repeats; i++) {
        const rnd = rng(1 + i + n * 1000 + opt * 20000 + map * 100000);
        const T = lobby(n, opt, rnd), g = T.S.g, team = opt === 1 || opt === 2;
        assert.equal(!!g.A, team);
        const list = [...g.order, ...Object.keys(g.cpu)].map(id => ({ id, tm: g.tms?.[id] }));
        if (team) {
          assert.equal(list.filter(b => b.tm === 0).length, list.length / 2);
          if (opt === 2) for (let j = 0; j < n; j++) assert.equal(g.tms["p" + j], j % 2);
        } else assert.equal(list.length, opt === 3 ? Math.max(n, 4) : n);
        const w = G.newTank(list, { team, map, rnd }); let rd = 0, last;
        while (!G.done(w) && w.t < 155) {
          if (rd !== w.rd) {
            assert.notEqual(w.layout, last); last = w.layout;
            assert.equal(last, [...last].reverse().join("")); rd = w.rd; rounds++;
            assert.equal(new Set(w.all.map(b => b.x + "," + b.y)).size, list.length);
          }
          for (const b of w.all) G.bot(w, b.id, dt);
          G.step(w, dt);
          for (const b of w.all) assert(b.x >= G.R && b.x <= G.W - G.R && b.y >= G.R && b.y <= G.W - G.R && Number.isFinite(b.dir) && b.am >= 0 && b.am <= 3);
          for (const s of w.shots) assert(Number.isFinite(s.x + s.y) && s.hops <= 2);
          if (w.ev.length || w.pause) {
            const m = G.snap(w); assert(m.b.every(q => q.every((v, j) => !j || Number.isFinite(v))));
          }
        }
        assert(G.done(w)); const result = G.result(w), hi = result[0].n;
        const goal = team ? 4 : 3;
        assert(hi === goal || w.left === 0); if (!w.left) capped++;
        if (hi === goal) {
          if (team) wins[result[0].tm]++;
          else { solo[result[0].tm]++; for (let j = 0; j < list.length; j++) expected[j] += 1 / list.length; }
        }
        const tab = result.filter(b => !g.cpu[b.id]); GAMES.tank.over(T, g, tab);
        const lo = Math.min(...tab.map(b => b.n));
        assert.deepEqual(T.S.sip?.who || [], tab.filter(b => b.n === lo && b.n !== tab[0].n).map(b => b.id));
        count++; games++; seconds += w.t; time += w.t; min = Math.min(w.t, min); max = Math.max(w.t, max);
      }
    }
    const blue = wins[0] / (wins[0] + wins[1]);
    console.log(G.MAPS[map], count, "場，平均", (seconds / count).toFixed(1), "秒，藍紅勝場", wins.join("/"));
    if (repeats >= 5) assert(Math.abs(blue - .5) < .17);
  }
  console.log("各打各的各位置勝場", solo.join("/"), "期望值", expected.map(Math.round).join("/"));
  if (repeats >= 5) for (const [j, x] of solo.entries()) assert(Math.abs(x - expected[j]) < 4 * Math.sqrt(expected[j]));
  console.log(games, "場", rounds, "回合，平均", (time / games).toFixed(2), "秒，範圍", min.toFixed(1), max.toFixed(1), "秒，時間到", capped);
  assert(time / games >= 60 && time / games <= 100);
}
balance(+process.argv[2] || 5);
