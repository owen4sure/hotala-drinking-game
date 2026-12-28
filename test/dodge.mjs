// node test/dodge.mjs [每組場數]。只跑虛擬時間，不開瀏覽器、音效或實際連線。
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
import { Live } from "../shared/live.js";
import * as D from "../shared/dodge.js";
globalThis.document = {};
globalThis.matchMedia = () => ({ matches: false });
globalThis.addEventListener = () => {};
const { DodgeSync, dodge } = await import("../js/dodgeview.js");
const { rng } = await import("../js/fx.js");
const dt = 1 / 30, N = Number(process.argv[2]) || 6;
const make = (n = 2, team = true, map = 0, seed = 33) => D.newDodge(Array.from({ length: n }, (_, i) => ({ id: "p" + i, tm: i % 2, f: "shrimp" })), team, map, rng(seed));
const ticks = (w, n) => { for (let i = 0; i < n; i++) D.step(w, dt); };
// 水平球路，回溯與現位的兩個圈要在同一點碰到。
for (const [past, now, hp] of [[49, 59, 2], [49, 59.01, 3], [50, 20, 3], [49, 91, 3]]) {
  const w = make(2, false), [a, b] = w.list;
  w.floor.length = 0; a.x = 400; a.y = 200; b.x = 439; b.y = 200 + past;
  ticks(w, 7); b.y = 200 + now; a.ball = 1;
  D.input(w, a.id, { k: "f", a: 0, l: 200 }); ticks(w, 1);
  assert.equal(b.hp, hp, "回溯 " + past + "，現位 " + now);
}
// 靠牆翻滾還剩 26.67 ms。已經飛過的球不能補中，30 ms 才碰到的可以。
for (const [gap, lag, hp] of [[-69, 0, 3], [18.75, 0, 2], [18.75, 200, 3]]) {
  const w = make(2, false), [a, b] = w.list;
  w.floor.length = 0; b.x = 948; a.x = b.x - 29 - 49 - gap; a.y = b.y = 200;
  D.input(w, b.id, { k: "d", a: 0 }); ticks(w, 7); a.ball = 1;
  D.input(w, a.id, { k: "f", a: 0, l: lag }); ticks(w, 3);
  assert.equal(b.hp, hp, "翻滾末格 " + gap + "/" + lag);
}
{
  const handlers = {}, sent = [], on = (k, fn) => { handlers[k] = fn; };
  const view = dodge({ W: 960, H: 540, me: "p0", g: { A: true, map: 0 }, fx: { stop: .08 },
    on, live: () => true, el: { getBoundingClientRect: () => ({ left: 0, top: 0 }) },
    sess: { on, live: m => sent.push(m) } });
  handlers.w({ k: "dodge", at: 0, ...D.snap(make()) });
  const touch = x => ({ pointerId: 1, pointerType: "touch", clientX: x, clientY: 350, preventDefault() {} });
  handlers.pointerdown(touch(100)); handlers.pointermove(touch(250)); handlers.pointermove(touch(170));
  view.step(null, 1 / 60, 960, 540);
  assert.equal(sent.find(m => m.k === "i")?.x, -1, "定格時往右拖遠再回拉 80 像素要能全速往左");
}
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
  for (const v of [NaN, null, 1e308, Infinity, "1", {}, []]) for (const k of ["i", "f", "c", "hold", "d"]) L.msg("p0", { k, rd: w.rd, x: v, y: v, n: v, a: v, l: v, s: v, score: 999, hp: 999, ball: 4 });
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

{
  const failed = [], check = (v, name) => { if (!v) failed.push(name); };
  const court = (n = 4, team = true) => { const w = make(n, team); w.floor.length = 0; return w; };
  const put = (b, x, y, ball = 0) => Object.assign(b, { x, y, ball }), fire = (w, b, a = 0) => D.input(w, b.id, { k: "f", a });
  const client = (me = "tv", team = true) => new DodgeSync(me, team, 0, () => {});
  const push = (n, w, i) => n.push({ at: i * 1000 / 30, ...D.snap(w) }, i * 1000 / 30), frame = (n, i) => n.step(i * 1000 / 30, dt, 0, 0);
  for (const x of [487, 499]) for (const rev of [false, true]) {
    const w = court(), [a, b, c] = w.list;
    put(a, 500, 180, 1); put(c, x, 180, 1); put(b, 582, 180); D.input(w, b.id, { k: "c" });
    for (const p of rev ? [c, a] : [a, c]) fire(w, p);
    ticks(w, 1); check(!a.hp && !b.hp && c.hp && b.catches === 1, "2 雙球先到 " + x + "/" + rev);
  }
  for (const x of [590, 598]) {
    const w = court(2), [a, b] = w.list;
    put(a, 508, 300, 1); put(b, x, 300); D.input(w, b.id, { k: "c" }); ticks(w, 10);
    fire(w, a); ticks(w, 1); check(b.hp === +(x === 590) && !b.stun, "12 接球末格 " + x);
  }
  for (const x of [925, 926, 927, 928, 929]) {
    const w = court(2), [a, b] = w.list; put(a, 160, 200, 1); put(b, x, 200);
    fire(w, a); const s = w.shots[0]; ticks(w, 36);
    check(b.hp === +(x > 928) && s.d <= 690, "13 射程邊界 " + x);
  }
  {
    const w = court(), [a, b, c, d] = w.list, n = client(b.id); let revived = false, stale = false;
    put(a, 300, 500, 1); put(d, 710, 500); put(c, 500, 180, 1); put(b, 582, 180);
    for (let i = 0; i <= 70; i++) {
      if (i === 1) fire(w, a);
      if (i === 17) { D.input(w, b.id, { k: "c" }); fire(w, c); }
      if (i) ticks(w, 1); push(n, w, i);
      for (const j of [i, i + .5]) {
        const ev = n.step(j * 1000 / 30, 1 / 60, 0, 0);
        if (ev.some(e => e[0] === "land" && e[2].data[3] === d.id)) revived = true;
        if (revived && !n.players[d.id].hp) stale = true;
      }
    }
    check(revived && d.hp && !stale && n.players[a.id].score === 1, "3 復活後舊命中");
  }
  {
    const w = court(3, false), [a, b, c] = w.list, n = client("tv", false); let hidden = 0, touched = false;
    put(a, 160, 180, 1); put(b, 460, 180); put(c, 790, 180, 1); fire(w, c, Math.PI); ticks(w, 15);
    for (let i = 0; i < 90; i++) {
      if (i === 1) fire(w, a); ticks(w, 1); push(n, w, i);
      if (frame(n, i).some(e => e[0] === "touch" && e[2] === b.id)) touched = true;
      if (w.shots.length && !n.shots.L.length) hidden++;
    }
    check(!touched && !hidden && b.hp === 2 && c.hp === 2, "4 穿過保護 " + hidden);
  }
  {
    const w = court(3, false), [a, b] = w.list, n = client("tv", false);
    put(a, 160, 180, 1); put(b, 460, 180); push(n, w, 0); fire(w, a); ticks(w, 1); push(n, w, 1);
    const shot = n.shots.L.pop(); n.shots.old.push(shot);
    ticks(w, 1); push(n, w, 2);
    check(n.shots.L[0]?.i === shot.i && n.shots.L[0].x === n.latest.air[0][3], "4 補回空中球");
  }
  for (const skip of [6, 20, 150]) {
    const w = court(), [a, b] = w.list, n = client(b.id);
    put(a, 460, 200, 1); put(b, 620, 200);
    for (let i = 0; i <= skip + 60; i++) {
      if (i === 1) fire(w, a); D.away(w, b.id, i > 0 && i <= skip, dt); ticks(w, 1);
      if (!i || i > skip) push(n, w, i); else D.snap(w);
      frame(n, i);
    }
    check(!b.hp && !n.players[b.id].hp && n.players[a.id].score === 1, "11 漏收出局 " + skip);
  }
  {
    const w = court(2), L = new Live({ S: { g: { r: 33 } } }), inbox = [], n = new DodgeSync("p0", true, 0, m => inbox.push(m));
    L.w = w; L.kind = "dodge"; w.left = .08;
    n.push({ at: 0, r: 33, ...D.snap(w) }, 0); n.press(0);
    while (w.rd === 1) ticks(w, 1);
    L.msg("p0", inbox[0]); L.msg("p0", { k: "c", rd: 2, r: 32 }); ticks(w, 12);
    check(inbox[0].rd === 1 && inbox[0].r === 33 && !w.b.p0.stun, "14 舊局指令");
    L.msg("p0", { k: "c", rd: 2, r: 33 }); check(w.b.p0.guard > 0, "14 當局接球");
  }
  {
    const w = court(4, false), [a, b, c, d] = w.list, n = client(b.id, false);
    put(a, 200, 150); put(b, 680, 150); put(c, 200, 500); put(d, 900, 500);
    push(n, w, 0); frame(n, 0);
    for (let i = 1; i <= 600; i++) {
      if ([1, 151, 301].includes(i)) { a.ball = 1; fire(w, a); }
      ticks(w, 1); push(n, w, i);
    }
    const ev = n.step(20000, .25, 0, 0);
    check(!ev.some(e => e[0] === "land") && !n.players[b.id].hp && n.players[b.id].x === b.x && !n.shots.L.length, "15 背景恢復");
  }
  {
    const w = court(2), [a, b] = w.list, n = client(); let landed = 0, rem = false;
    put(a, 300, 200, 1); put(b, 600, 200, 1);
    for (let i = 0; i < 42; i++) {
      if (i === 1) fire(w, a); if (i === 6) fire(w, b, Math.PI);
      ticks(w, 1); push(n, w, i); landed += frame(n, i).filter(e => e[0] === "land").length;
      if (w.pause && (n.latest.air.length || n.shots.L.some(s => s.o === b.id))) rem = true;
    }
    check(w.pause && !rem && landed === 1, "16 躲避球殘球");
  }
  {
    const w = court(12, false); let reads = 0;
    w.list.forEach((b, i) => put(b, 130, 36 + i * 55, 1)); ticks(w, 8);
    for (const b of w.list) { const hs = b.hs; Object.defineProperty(b, "hs", { get() { reads++; return hs; } }); D.input(w, b.id, { k: "f", a: 0, l: 100 }); }
    ticks(w, 1); check(w.shots.length === 12 && reads === 24, "20 躲避球回溯 " + (reads - 12));
  }
  {
    globalThis.location = { hostname: "", search: "" };
    const { Room } = await import("../js/net.js"), room = Object.create(Room.prototype);
    const w = court(), n = new DodgeSync("p0", true, 0, m => room.live(m)), link = { readyState: 1, send() {} };
    w.b.p0.ball = 1; push(n, w, 0); frame(n, 0); room.w = link; n.press(0); room.w = null; n.release(0, 0);
    check(n.ball === 1 && !n.pending && !n.shots.L.length, "5 斷線放球");
    const b = w.b.p0; D.input(w, b.id, { k: "hold" }); D.away(w, b.id, true, dt);
    check(b.since < 0, "5 斷線取消蓄力"); D.away(w, b.id, false, dt);
    room.w = link; n.press(10); n.release(0, 10);
    for (let i = 16; i <= 90; i++) { ticks(w, 1); push(n, w, i); frame(n, i); }
    n.press(3100); check(n.charging && n.ball === 1 && !n.pending, "5 未確認恢復");
    n.release(0, 3100); n.rejoin = true; push(n, w, 94);
    check(n.ball === 1 && !n.pending && !n.shots.L.length, "5 快速重連");
  }
  console.log("躲避球回歸 2 3 4 5 11 12 13 14 15 16 20", failed.length ? failed : "PASS");
  assert.deepEqual(failed, []);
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
