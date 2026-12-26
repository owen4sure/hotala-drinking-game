// node test/dodge.mjs [每組場數]。只跑虛擬時間，不開瀏覽器、音效或實際連線。
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
import { Live } from "../shared/live.js";
import * as D from "../shared/dodge.js";
globalThis.document = {};
globalThis.matchMedia = () => ({ matches: false });
globalThis.addEventListener = () => {};
const { DodgeSync } = await import("../js/dodgeview.js");
const { rng } = await import("../js/fx.js");
const dt = 1 / 30, N = Number(process.argv[2]) || 6;
const make = (n = 2, team = true, map = 0, seed = 33) => D.newDodge(Array.from({ length: n }, (_, i) => ({ id: "p" + i, tm: i % 2, f: "shrimp" })), team, map, rng(seed));
const ticks = (w, n) => { for (let i = 0; i < n; i++) D.step(w, dt); };
function party(n, opt, seed = 1) {
  const t = new Table(freshState("room")), R = rng(seed);
  t.rnd = n => Math.floor(R() * n);
  for (let i = 0; i < n; i++) t.addPlayer("p" + i, "玩家" + i, [0, 0]);
  t.act("p0", "lob", "dodge"); t.act("p0", "opt", opt);
  if (opt === 2) for (let i = 0; i < n; i++) t.act("p" + i, "side", i % 2);
  t.act("p0", "start"); return t;
}
{
  const w = make(), L = new Live({ S: {} }); L.kind = "dodge"; L.w = w;
  for (const v of [NaN, null, 1e308, Infinity, "1", {}, []]) for (const k of ["i", "f", "c", "hold", "d"]) L.msg("p0", { k, x: v, y: v, n: v, a: v, l: v, s: v, score: 999, hp: 999, ball: 4 });
  ticks(w, 90); assert(!JSON.stringify(D.snap(w)).includes("null")); assert.equal(w.b.p0.k, 0);
  assert(w.b.p0.x <= 508); assert.equal(w.b.p0.hp, 1);
}
{
  const w = make(4), [a, b] = w.list;
  D.away(w, a.id, true, 3.99); assert(!a.away); D.away(w, a.id, true, .01); assert(a.away);
  D.away(w, a.id, false, dt); assert(!a.away);
  D.input(w, a.id, { k: "c" }); ticks(w, 10); assert(a.guard > 0); ticks(w, 1); assert(a.stun > .47);
  D.input(w, a.id, { k: "d", a: 0 }); assert(!a.dash); ticks(w, 15);
  D.input(w, a.id, { k: "d", a: 0 }); assert.equal(a.cd, 2); ticks(w, 59);
  D.input(w, a.id, { k: "d", a: 0 }); assert(!a.dash); ticks(w, 2); assert(!a.cd);
  a.ball = 1; a.x = 400; b.x = 600; a.y = b.y = 100;
  w.left = .08; D.input(w, a.id, { k: "f", a: 0, s: 1 }); ticks(w, 30);
  assert.equal(a.k, 0); assert.equal(b.hp, 1);
}
{
  const w = make(4), [a, b, , friend] = w.list;
  w.floor.length = 0; a.x = 370; b.x = 610; a.y = b.y = 220;
  friend.hp = 0; a.ball = 1; D.input(w, b.id, { k: "c" }); D.input(w, a.id, { k: "f", a: 0 }); ticks(w, 11);
  assert.deepEqual([a.hp, b.hp, b.catches, friend.hp, b.saves, b.ball], [0, 1, 1, 1, 1, 1]);
  ticks(w, 20); assert.equal(a.x, 44); assert.equal(w.phase, "play");
  const mate = w.b.p2; mate.x = 260; mate.y = a.y; a.ball = 1;
  D.input(w, a.id, { k: "f", a: 0 }); ticks(w, 12); assert.equal(mate.ball, 1); assert(mate.hp);
}
for (const k of [1, 2, 3, 4]) {
  const w = make(), [a, b] = w.list;
  w.floor.length = 0; a.ball = k; a.x = 350; b.x = 700; a.y = b.y = 220;
  D.input(w, a.id, { k: "hold" }); ticks(w, 31); D.input(w, a.id, { k: "f", a: k === 2 ? .19 : 0 });
  assert.equal(w.shots.length, k === 4 ? 3 : 1); assert(w.shots[0].fire);
  ticks(w, 15); assert(k === 3 ? b.hp && b.ice > 0 : !b.hp);
}
{
  const w = make(), [a, b] = w.list;
  w.floor.length = 0; a.ball = 1; a.y = 110; b.x = a.x; b.y = 205;
  D.input(w, a.id, { k: "f", a: -Math.PI / 2, power: 99 }); assert(!w.shots[0].fire);
  ticks(w, 4); assert(!w.shots.length && w.floor[0].vy > 0); ticks(w, 20); assert.equal(b.hp, 1);
}
for (const mode of ["team", "duel"]) {
  const t = party(4, 0); t.clear(); t.act("p0", "cup", ["new"]); t.act("p0", "cup", ["ready"]);
  t.act("p0", "cup", ["mode", mode]); t.S.cup.k = "dodge"; t.act("p0", "cup", ["go"]);
  const g = t.S.g, w = D.fromGame(g); assert.equal(w.list.length, mode === "duel" ? 2 : 4);
  w.sc = [2, 1]; t.P(g.B[0]).bot = true;
  GAMES.dodge.over(t, g, D.result(w)); assert.equal(t.P(g.B[0]).sips, 1);
  assert.equal(t.S.cup.pt[0], mode === "duel" ? 1 : 2);
}
{
  const t = party(5, 2); t.drop("p4", true, true); const g = t.S.g;
  GAMES.dodge.tick(t, g); assert.equal(g.order.length, 4); assert(!g.order.includes("p4"));
}

// 刻意讓整段飛行在同一批抵達。接球那一格以前，丟的人還在場上，隊友還沒復活。
{
  const w = make(4), [a, b, , friend] = w.list, n = new DodgeSync("tv", true, 0, () => {});
  w.floor.length = 0; a.x = 370; b.x = 610; a.y = b.y = 220; a.ball = 1; friend.hp = 0;
  n.push({ at: 100, ...D.snap(w) }, 100); n.step(100, 1 / 60, 0, 0);
  D.input(w, b.id, { k: "c" }); D.input(w, a.id, { k: "f", a: 0 });
  ticks(w, 11); n.push({ at: 467, ...D.snap(w) }, 490);
  let caught = false;
  for (let i = 0; i < 50; i++) {
    const events = n.step(490 + i * 1000 / 60, 1 / 60, 0, 0);
    if (events.some(e => e[0] === "land")) { assert(i > 0); caught = true; }
    assert.deepEqual([n.players[a.id].hp, n.players[friend.id].hp, n.players[b.id].score], caught ? [0, 1, 1] : [1, 0, 0]);
  }
  assert(caught);
}
// 實際 Live 斷線、回座、離席與回合結束。
{
  const T = party(4, 2), g = T.S.g, L = new Live(T, m => assert.equal(m.k, "dodge"), () => {});
  GAMES.dodge.tick(T, g); L.sync();
  try {
    const b = L.w.b.p1, tick = () => { L.last = Date.now() - 100; L.loop(); };
    T.lost("p1"); for (let i = 0; i < 39; i++) tick(); assert(!b.away);
    tick(); assert(b.away); T.P("p1").off = 0; tick(); assert(!b.away);
    T.drop("p1", true, true); tick(); assert(b.away);
    for (let i = 0; i < 1200 && L.w; i++) tick();
    assert.equal(g.ph, "end"); assert.equal(Math.max(...g.sc), 2);
  } finally { L.stop(); }
}
// 兩支手機用正式的同步、出手、消毒和命中程式。固定補球以累積交火樣本，真正出局後換場。
function duel(one, jit, spike) {
  const R = rng(821), delay = () => one - Math.log(1 - R()) * jit, q = [], sk = 53000;
  const live = new Live({ S: {} }); live.kind = "dodge";
  let w, phones, now = 0, next = 0, client = 0, hits = 0, far = 0, jumps = 0, frames = 0, expected = 0, games = 0, reset = 0;
  function start() {
    games++; w = live.w = make(2, games % 2 === 0, games % 3, games);
    phones = w.list.map((b, i) => {
      const c = { up: 0, dn: 0, fire: now + 450 + 410 * i, touches: new Map(), turn: 0 };
      c.net = new DodgeSync(b.id, w.team, w.map, m => {
        c.up = Math.max(c.up, now + delay()); q.push([c.up, () => live.msg(b.id, m)]);
      });
      return c;
    });
  }
  start();
  for (; now < 150000 || now < reset; now++) {
    for (let i = 0; i < q.length;) if (q[i][0] <= now) q.splice(i, 1)[0][1](); else i++;
    if (now >= next) {
      const step = dt + (R() - .5) * .006; next += step * 1000;
      if (reset && now >= reset) { q.length = 0; reset = 0; start(); }
      if (now > 146000 && w.phase === "play") w.left = .001;
      if (w.phase === "play") for (const b of w.list) if (b.hp && !b.ball && !b.guard && b.lock < -.25) b.ball = 1 + Math.floor(R() * 4);
      D.step(w, step);
      for (const e of w.ev) if (e[0] === "hit") expected += 2;
      const data = JSON.stringify({ at: now + sk, ...D.snap(w) });
      for (const c of phones) {
        c.dn = Math.max(c.dn, now + delay(), R() < spike / 30 ? now + 260 : 0);
        q.push([c.dn, () => c.net.push(JSON.parse(data), now)]);
      }
      if (D.done(w) && !reset && now < 144000) reset = now + 500;
    }
    if (now < client) continue;
    client += 1000 / 60;
    for (const c of phones) {
      const n = c.net; if (!n.P) continue;
      if (c.rd !== n.latest.rd) { c.prev = null; c.rd = n.latest.rd; c.touches.clear(); }
      if (now > c.turn) { c.turn = now + 300 + R() * 400; c.dir = TAU * R(); }
      if (n.ready && now >= c.fire) {
        if (n.charging) { n.release(null, now); c.fire = now + 260; }
        else { n.press(now); c.fire = now + (n.charging ? R() < .5 ? 80 : 1020 : 250); }
      }
      const op = n.players[n.ids.find(id => id !== n.me)], hp = n.ids.map(id => n.players[id].hp);
      const ev = n.step(now, 1 / 60, Math.cos(c.dir), Math.sin(c.dir));
      if (c.prev) { frames++; if (Math.hypot(op.x - c.prev[0], op.y - c.prev[1]) > D.SPEED / 60 * 3.2 + 9) jumps++; }
      c.prev = [op.x, op.y];
      for (const [kind, s, h] of ev) {
        const near = (s, p) => p && Math.hypot(s.x - p.x, s.y - p.y) <= D.R + s.rad + 4;
        if (kind === "touch" && near(s, n.players[h])) c.touches.set(s, h);
        if (kind !== "land") continue;
        hits++;
        const ball = s || n.shots.find(z => z.i === h.si);
        if (s ? !near(s, n.players[h.id]) : !ball || c.touches.get(ball) !== h.id) far++;
        if (h.data[2]) hp[n.ids.indexOf(h.data[2])]--;
      }
      assert.deepEqual(n.ids.map(id => n.players[id].hp), hp, "還沒碰到就扣血");
    }
  }
  console.log("單程", one, "抖動", jit, "卡頓", spike, "命中", hits, "沒碰到", far, "跳動", jumps, "/", frames);
  assert.equal(hits, expected); assert(hits >= 30 && frames > 10000 && far / hits < .03 && jumps / frames < .01);
}
const TAU = Math.PI * 2;
for (const m of [[12, 4, 0], [30, 18, 0], [30, 18, .25], [45, 45, .25]]) duel(...m);

let seed = 12;
for (let map = 0; map < D.MAPS.length; map++) for (const mode of [0, 1, 2, 3, 4]) {
  let time = 0, wins = 0, total = 0, hits = 0, thrown = 0, expected = 0;
  const duel = mode === 4, team = mode !== 0 && mode !== 3;
  for (let n = 2; n <= (duel ? 2 : 12); n++) for (let j = 0; j < (duel ? 11 * N : N); j++) {
    const T = party(n, duel ? 1 : mode, seed++);
    if (duel) {
      T.clear(); T.act("p0", "cup", ["new"]); T.act("p0", "cup", ["ready"]);
      T.S.cup.k = "dodge"; T.act("p0", "cup", ["go"]); assert.equal(T.S.only.length, 2);
    }
    const g = T.S.g; g.map = map;
    const w = D.fromGame(g, rng(seed++)), cpu = Object.keys(g.cpu);
    if (mode === 2) assert(g.A.every(i => Number(i.slice(1)) % 2 === 0));
    assert.equal(w.team, team); if (!team) assert.equal(w.list.length, mode === 3 ? Math.max(4, n) : n); if (team) assert.equal(w.list.filter(b => b.tm === 0).length, w.list.length / 2);
    expected += team ? .5 : w.list.filter(b => !cpu.includes(b.id) && b.home === 0).length / n;
    while (!D.done(w) && w.t < 120) {
      for (const b of w.list) D.bot(w, b.id, dt);
      D.step(w, dt);
      for (const b of w.list) {
        assert(b.x >= 0 && b.x <= D.W && b.y >= 0 && b.y <= D.H);
        if (team && b.hp) assert(b.tm ? b.x > D.W / 2 : b.x < D.W / 2);
      }
      for (const L of [w.shots, w.floor]) for (const c of L) assert(Number.isFinite(c.x + c.y + c.vx + c.vy));
      w.ev.length = 0;
    }
    assert(D.done(w)); if (team) assert.equal(Math.max(...w.sc), 2);
    const r = D.result(w, cpu); GAMES.dodge.over(T, g, r);
    assert(!g.lose.some(i => cpu.includes(i))); assert.equal(g.ph, "end");
    if (team) assert.deepEqual(g.lose.slice().sort(), (w.last ? g.A : g.B).slice().sort());
    else { const first = w.list.filter(b => b.out && !cpu.includes(b.id)).sort((a, b) => a.out - b.out)[0]; assert.deepEqual(g.lose, first ? [first.id] : []); }
    for (const b of w.list) { hits += b.k; thrown += b.throws; }
    wins += team ? +(w.last === 0) : +(r[0].tm % 2 === 0); time += w.t; total++;
  }
  const avg = time / total, fraction = wins / total;
  console.log(D.MAPS[map].n, duel ? "單挑" : GAMES.dodge.o[mode], total, "場，平均", avg.toFixed(1), "秒，", team ? "藍隊" : "左側出生", wins, "勝，得分", hits, "出手", thrown);
  assert(hits > 0 && thrown > hits && avg >= 55 && avg <= 110);
  if (total >= 60) assert(Math.abs(fraction - expected / total) < .2, "出生位置勝率偏差太大");
}
