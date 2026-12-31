import { move } from "./lib/play.mjs";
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
// 單打、分隊只差計分方式，接觸與撿球規則完全相同。
function duelAt(team, distance = 300, offset = 0) {
  const w = make(2, team), [a, b] = w.list;
  w.floor.length = 0;
  Object.assign(a, { x: 320, y: 210, ball: 1 });
  Object.assign(b, { ball:0, x: a.x + distance, y: a.y + offset });
  return { w, a, b, fire: () => D.input(w, a.id, { k: "f", a: 0, l: 200 }) };
}
for (const team of [false, true]) {
  for (const offset of [49, 49.01, 60]) {
    const { w, b, fire } = duelAt(team, 300, offset);
    fire();
    for (let i = 0; i < 45; i++) {
      D.step(w, dt);
    }
    assert.equal(b.falls, +(offset === 49), "只算真正碰到的球");
    assert.equal(w.b.p0.k, +(offset===49));
  }
  // 舊手機重送已退休的動作也不能改變命中。
  for (const held of [0,1]) for (let frame=0;frame<32;frame++) {
    const {w,a,b,fire}=duelAt(team);
    b.ball=held; fire(); ticks(w,frame);
    const message={at:frame*1000*dt,...D.snap(w)};
    assert(!message.b[1][23]);
    const sent=[], n=new DodgeSync(b.id,team,0,m=>sent.push(m));
    n.push(message,message.at); n.press(message.at);
    assert(!sent.some(m=>m.k==="c"));
    ticks(w,5); D.input(w,b.id,{k:"c",s:1}); ticks(w,30);
    assert.equal(b.falls,1); assert.equal(a.k,1);
    assert.deepEqual(w.sc,[+team,0]);
  }
  for (const crossing of [false, true]) {
    const { w, a, b, fire } = duelAt(team, 300, crossing ? 135 : 0);
    D.input(w, b.id, { k: "i", x: 0, y: crossing ? -1 : 1 });
    fire(); ticks(w, 1);
    ticks(w,15);
    assert.deepEqual([a.hp,b.hp,a.k],[1,+!crossing,+crossing]);
  }
  {
    const { w, b, fire } = duelAt(team, 560);
    const n = new DodgeSync(b.id, team, 0, m => D.input(w, b.id, m));
    fire(); n.push({ at: 0, ...D.snap(w) }, 0);
    assert.equal(n.press(0), "early");
    ticks(w, 29); n.push({ at: 967, ...D.snap(w) }, 967);
    assert.equal(n.press(1400), "late");
    assert(!b.hp && b.falls===1);
  }
  {
    const w = make(4, team), [a, b, , c] = w.list;
    Object.assign(a, { x: 360, y: 230, ball: 1 });
    Object.assign(b, { x: 590, y: 230, ball:0 });
    Object.assign(c, { x: 710, y: 230, ball:0 });
    D.input(w, a.id, { k: "f", a: 0 });
    assert.equal(w.shots.length,1);
    ticks(w, 11);
    assert(!b.hp && c.hp);
    w.floor.push({i:w.seq++,x:b.x,y:b.y,age:0});
    const x=b.x;
    D.input(w,b.id,{k:"f",a:0}); ticks(w,5);
    assert(!w.shots.length && !b.hp && !b.ball && b.x>=x && b.x>590);
    ticks(w,12); assert(b.hp && b.safe && b.falls===1);
    a.ball=1; D.input(w,a.id,{k:"f",a:0}); ticks(w,26);
    assert(b.hp && b.falls===1,"起身後暫時免傷");
  }
  {
    const w=make(2,team);
    for (let i=0;i<50;i++) {
      for (const b of w.list) D.bot(w,b.id,dt,true);
      D.step(w,dt,true);
    }
    assert(w.list.every(b=>!b.ball) && w.floor.length===1 && w.floor[0].x===D.W/2 && !w.shots.length && w.left===45);
    ticks(w,389); assert.equal(w.phase,"play"); assert(w.hurry>0 && w.hurry<=dt+.001);
    ticks(w,1); assert.equal(w.phase,"end");
    ticks(w,59); assert(!D.done(w));
    D.input(w,"p0",{k:"skip"}); assert(!D.done(w)); ticks(w,1); assert(D.done(w));
  }
}
// 腳圈相切就拿到，只有一位贏家，已撿走的球不能留在地上。
for (const gap of [0, .01]) {
  const w = make(3, false), [a, b] = w.list, c = {i:w.seq++,age:0,wait:0,k:1,shot:0}; w.floor=[c]; a.ball=b.ball=0;
  Object.assign(a, { x: 250, y: 200 });
  Object.assign(c, { x: a.x + D.R + D.PICK + gap, y: a.y + D.FOOT });
  Object.assign(b, { x: c.x + D.R + D.PICK + .1, y: a.y });
  ticks(w, 1);
  assert.equal(a.ball, +!gap); assert.equal(b.ball, 0);
  if (gap) { b.x -= 1; ticks(w, 1); }
  const m = D.snap(w);
  assert(!m.floor.some(row => row[0] === c.i));
  assert.deepEqual(m.e.filter(e => e[0] === "pick" && e[3] === c.i).map(e => e[1]), [gap ? b.id : a.id]);
}
for (const team of [false, true]) {
  const w = make(12, team);
  assert.equal(w.floor.length,6);
  for (let i = 0; i < 150; i++) {
    for (const b of w.list) D.input(w, b.id, { k: "i", x: Math.cos(i / 16), y: Math.sin(i / 16) });
    D.step(w, dt);
    for (const b of w.list) if (!b.ball) {
      const [lo, hi, top, bottom] = D.bounds(b);
      assert(w.floor.some(c => c.x >= lo && c.x <= hi && c.y - D.FOOT >= top && c.y - D.FOOT <= bottom &&
        Math.hypot(b.x - c.x, b.y + D.FOOT - c.y) <= 2 * D.SPEED), "兩秒內有球可撿");
    }
  }
}
console.log("雙模式碰撞、舊指令隔離、遮擋、起身、計時、撿球歸屬與補球 PASS");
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
  const w = make(4), [a] = w.list;
  D.away(w, a.id, true, 3.99); assert(!a.away); D.away(w, a.id, true, .01); assert(a.away);
  D.away(w, a.id, false, dt); assert(!a.away);
}
{
  const w = make(4), [a, b, , friend] = w.list;
  w.floor.length = 0; a.x = 370; b.x = 610; b.ball=0; a.y = b.y = 220;
  friend.hp = 0; a.ball = 1; D.input(w, a.id, { k: "f", a: 0 });
  D.input(w, b.id, { k: "c", s: 1 }); ticks(w, 11);
  assert.deepEqual([a.hp, b.hp, a.k, friend.hp, b.falls, b.ball], [1, 0, 1, 0, 1, 0]);
  ticks(w, 20); assert.equal(a.x, 370); assert.equal(w.phase, "play");
}
{
  const { w, a, b } = duelAt(false);
  D.input(w, a.id, { k: "f", a: -Math.PI / 2, power: 99 }); assert(!w.shots[0].fire);
  ticks(w, 20); assert(!w.shots.length); assert.equal(b.hp, 1);
}
for (const mode of ["team", "duel"]) {
  const t = party(4, 0); t.clear(); t.act("p0", "cup", ["new"]); t.act("p0", "cup", ["ready"]);
  t.act("p0", "cup", ["mode", mode]); t.S.cup.k = "dodge"; t.act("p0", "cup", ["go"]);
  const g = t.S.g, w = D.fromGame(g); assert.equal(w.list.length, mode === "duel" ? 2 : 4);
  w.sc = [2, 1]; t.P(g.B[0]).bot = true;
  for(const id of g.order) D.input(w,id,{k:"i",x:1,y:0});
  move(t,g.A[0]); w.b[g.A[0]].k=2; w.b[g.B[0]].k=1;
  GAMES.dodge.over(t, g, D.result(w)); assert.equal(t.P(g.B[0]).sips,0); assert.deepEqual(g.lose,g.B.slice(1));
  assert.equal(t.S.cup.pt[0], mode === "duel" ? 1 : 2);
}
{
  const t = party(5, 2); t.drop("p4", true, true); const g = t.S.g;
  GAMES.dodge.tick(t, g); assert.equal(g.order.length, 5); assert(g.order.includes("p4") && !t.active("p4"));
}

{
  const failed = [], check = (v, name) => { if (!v) failed.push(name); };
  const court = (n = 4, team = true) => { const w = make(n, team); w.floor.length = 0; return w; };
  const put = (b, x, y, ball = 0) => Object.assign(b, { x, y, ball }), fire = (w, b, a = 0) => D.input(w, b.id, { k: "f", a });
  const client = (me = "tv", team = true) => new DodgeSync(me, team, 0, () => {});
  const push = (n, w, i) => n.push({ at: i * 1000 / 30, ...D.snap(w) }, i * 1000 / 30), frame = (n, i) => n.step(i * 1000 / 30, dt, 0, 0);
  for (const reverse of [false, true]) {
    const w = court(), [a, b, c] = w.list;
    put(a, 460, 180, 1); put(c, 300, 180, 1); put(b, 650, 180);
    for (const p of reverse ? [c, a] : [a, c]) fire(w, p);
    ticks(w,10);
    check(a.hp && !b.hp && c.hp && a.k===1 && !c.k && b.falls===1, "雙球先到先得分");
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
    check(b.hp && n.players[b.id].hp && n.players[a.id].score===1, "11 漏收後恢復 " + skip);
  }
  {
    const w = court(2), L = new Live({ S: { g: { r: 33 } } }), inbox = [], n = new DodgeSync("p0", true, 0, m => inbox.push(m));
    L.w = w; L.kind = "dodge";
    const [a, b] = w.list;
    put(a,410,200,1); put(b,640,200);
    n.push({at:0,r:33,...D.snap(w)},0); n.press(0); n.release(0,0);
    ticks(w,110);
    check(w.rd===1,"持續比賽"); L.T.S.g.r=34;
    const reply=inbox.find(m=>m.k==="f");
    L.msg("p0",reply); L.msg("p0",{...reply,r:32});
    check(reply.rd===1 && reply.r===33 && !w.shots.length,"舊局指令");
    L.msg("p0",{...reply,r:34}); ticks(w,12); check(a.hp && !b.hp && a.k===1,"當局出手");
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
    check(!ev.some(e => e[0] === "land") && n.players[b.id].hp && n.players[a.id].score===3 && Math.abs(n.players[b.id].x-b.x)<=.005 && !n.shots.L.length, "15 背景恢復");
  }
  {
    const w = court(2), [a, b] = w.list, n = client(); let landed = 0;
    put(a, 300, 200, 1); put(b, 600, 200, 1);
    for (let i = 0; i < 42; i++) {
      if (i === 1) fire(w, a); if (i === 6) fire(w, b, Math.PI);
      ticks(w, 1); push(n, w, i); landed += frame(n, i).filter(e => e[0] === "land").length;
    }
    check(!n.shots.L.length && landed === 2 && !w.shots.length && a.k===1 && b.k===1, "同時擊中各一分");
  }
  {
    const w = court(12, false);
    // 整列站在斜邊內，避免第一格被邊界推進別人的球路。
    w.list.forEach((b, i) => put(b, 224, 120 + i * 40, 1));
    for (const b of w.list) D.input(w, b.id, { k: "f", a: 0, l: 100 });
    check(w.ev.filter(e=>e[0]==="s").length===12,"十二人出手事件");
    ticks(w, 1); check(w.shots.length === 12 && w.list.every(b => b.hp), "十二人同時出手");
  }
  {
    globalThis.location = { hostname: "", search: "" };
    const { Room } = await import("../js/net.js"), room = Object.create(Room.prototype);
    const w = court(), n = new DodgeSync("p0", true, 0, m => room.live(m)), link = { readyState: 1, send() {} };
    w.b.p0.ball = 1; push(n, w, 0); frame(n, 0); room.w = link; n.press(0); room.w = null; n.release(0, 0);
    check(n.ball === 1 && !n.pending && !n.shots.L.length, "5 斷線放球");
    const b = w.b.p0; D.input(w, b.id, { k: "hold" }); D.away(w, b.id, true, dt);
    check(!("since" in b) && b.ball && !w.shots.length, "5 舊手機按住後斷線不出手"); D.away(w, b.id, false, dt);
    room.w = link; n.press(10); n.release(0, 10);
    for (let i = 16; i <= 90; i++) { ticks(w, 1); push(n, w, i); frame(n, i); }
    n.press(3100); check(n.aiming && n.ball === 1 && !n.pending, "5 未確認恢復");
    n.release(0, 3100); n.rejoin = true; push(n, w, 94);
    check(n.ball === 1 && !n.pending && !n.shots.L.length, "5 快速重連");
  }
  console.log("雙球、斷線、重連、殘球、舊局與十二人同時出手", failed.length ? failed : "PASS");
  assert.deepEqual(failed, []);
}
// 刻意讓整段飛行在同一批抵達。接觸才加分。
{
  const w = make(4), [a, b, , friend] = w.list, n = new DodgeSync("tv", true, 0, () => {});
  w.floor.length = 0; a.x = 370; b.x = 610; b.ball=0; a.y = b.y = 220; a.ball = 1; friend.hp = 0;
  n.push({ at: 100, ...D.snap(w) }, 100); n.step(100, 1 / 60, 0, 0);
  D.input(w, a.id, { k: "f", a: 0 }); D.input(w, b.id, { k: "c", s: 1 });
  ticks(w, 11); n.push({ at: 467, ...D.snap(w) }, 490);
  let caught = false;
  for (let i = 0; i < 50; i++) {
    const events = n.step(490 + i * 1000 / 60, 1 / 60, 0, 0);
    if (events.some(e => e[0] === "land")) { assert(i > 0); caught = true; }
    assert.equal(n.players[b.id].score,0);
    assert.deepEqual([n.players[a.id].hp, n.players[friend.id].hp, n.players[b.id].hp], [1, 0, +!caught]);
    assert.equal(n.players[a.id].score,+caught);
  }
  assert(caught && n.players[b.id].score===0);
}
// 實際 Live 斷線、回座、離席與回合結束。
{
  const T = party(4, 2), g = T.S.g, L = new Live(T, m => assert.equal(m.k, "dodge"), () => {});
  GAMES.dodge.tick(T, g); move(T,"p0"); L.sync();
  try {
    const b = L.w.b.p1, tick = () => { L.last = Date.now() - 100; L.loop(); };
    T.lost("p1"); for (let i = 0; i < 39; i++) tick(); assert(!b.away);
    tick(); assert(!b.away && !L.auto.has("p1")); T.P("p1").off = 0; tick(); assert(!b.away);
    T.drop("p1", true, true); tick(); assert(!b.away && L.auto.has("p1"));
    for (let i = 0; i < 1200 && L.w; i++) tick();
    assert.equal(g.ph, "end"); assert.equal(g.tab.length,4); assert.deepEqual(g.lose,g.sc[0]===g.sc[1]?[]:g.sc[0]<g.sc[1]?g.A:g.B);
  } finally { L.stop(); }
}
// 兩支手機用正式的同步、出手、消毒和命中程式。固定補球以累積交火樣本，時間到後換場。
function duel(one, jit, spike) {
  const R = rng(821), delay = () => one - Math.log(1 - R()) * jit, q = [], sk = 53000;
  const live = new Live({ S: {g:{}} }); live.kind = "dodge";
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
      if (w.phase === "play") for (const b of w.list) if (b.hp && !b.ball) b.ball = 1;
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
      if (now < 147000 && n.ready && now >= c.fire) {
        if (n.aiming) { n.release(null, now); c.fire = now + 260; }
        else { n.press(now); c.fire = now + (n.aiming ? R() < .5 ? 80 : 1020 : 250); }
      }
      const op = n.players[n.ids.find(id => id !== n.me)], hp = n.ids.map(id => n.players[id].hp);
      const ev = n.step(now, 1 / 60, Math.cos(c.dir), Math.sin(c.dir));
      if (c.prev) { frames++; if (Math.hypot(op.x - c.prev[0], op.y - c.prev[1]) > D.SPEED / 60 * 3.2 + 9) jumps++; }
      c.prev = [op.x, op.y];
      for (const [kind, s, h] of ev) {
        const near = (s, p) => p && Math.hypot(s.x - p.x, s.y - p.y) <= D.R + s.rad;
        if (kind === "touch" && near(s, n.players[h])) c.touches.set(s, h);
        if (kind !== "land") continue;
        hits++;
        const ball = s || n.shots.find(z => z.i === h.si);
        if (s ? !near(s, n.players[h.id]) : !ball || c.touches.get(ball) !== h.id) far++;
        if (h.data[2]) hp[n.ids.indexOf(h.data[2])]--;
      }
      n.ids.forEach((id,i)=>assert(n.players[id].hp>=hp[i],"還沒碰到就倒地"));
    }
  }
  console.log("單程", one, "抖動", jit, "卡頓", spike, "命中", hits, "沒碰到", far, "跳動", jumps, "/", frames);
  assert.equal(hits, expected); assert(hits >= 30 && frames > 10000 && far === 0 && jumps / frames < .01);
}
const TAU = Math.PI * 2;
for (const m of [[12, 4, 0], [30, 18, 0], [30, 18, .25], [45, 45, .25]]) duel(...m);

for (const scores of [[2,0,0,1],[3,3,3,3],[0,0,0,0]]) {
  const T=party(4,0),g=T.S.g,w=D.fromGame(g);
  w.list.forEach((b,i)=>b.k=scores[i]);
  move(T,g.order[0]); GAMES.dodge.over(T,g,D.result(w));
  assert.deepEqual(w.list.map(b=>T.P(b.id).sips),scores[0]===2?[0,1,1,0]:[0,0,0,0]);
}
{
  // Owen 玩到的：球就在旁邊卻撿不到。人碰到球就要拿到，任何一顆停著的球都要走得到。
  const D = await import("../shared/dodge.js"), assert = (await import("node:assert/strict")).default;
  let seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  let near = 0, walks = 0, worst = 0, last = new Set();
  for (const team of [false, true]) for (const n of [2, 5, 10]) for (let g = 0; g < 12; g++) {
    const w = D.newDodge(Array.from({ length: n }, (_, i) => ({ id: "p" + i, tm: i % 2, f: "shrimp" })), team, g % 3, rnd);
    for (let i = 0; i < 45 * 30 && w.phase === "play"; i++) {
      for (const b of w.list) D.bot(w, b.id, 1 / 30);
      D.step(w, 1 / 30);
      const held = new Set(); // 剛落地的球下一格就要被撿走，不能連兩格貼著卻沒拿到
      for (const c of w.floor) for (const b of w.list) if (b.hp && !b.away && !b.ball) {
        near++; if (D.touch(b, c.x, c.y) <= (D.R + 22) ** 2) { assert(!last.has(b.id + ":" + c.i), "碰到球卻沒拿到"); held.add(b.id + ":" + c.i); }
      }
      last = held;
      if (i % 150 === 75) for (const c of w.floor) {
        // 從這顆球的八個方向各派一個空手的人走過去
        const b=w.list[i%n];
        for (let q = 0; q < 8; q++) {
          const p = { ...b, x: c.x + Math.cos(q * Math.PI / 4) * 160, y: c.y - D.FOOT + Math.sin(q * Math.PI / 4) * 160, hp: 1, mx: 0, my: 0 };
          D.move(p, 0); let t = 0;
          for (; D.touch(p, c.x, c.y) > (D.R + D.PICK) ** 2 && t < 3; t += 1 / 60) {
            const dx = c.x - p.x, dy = c.y - D.FOOT - p.y, l = Math.hypot(dx, dy) || 1; p.mx = dx / l; p.my = dy / l; D.move(p, 1 / 60);
          }
          assert(t <= .3, "這顆球走不到 " + Math.round(c.x) + "," + Math.round(c.y)); walks++; worst = Math.max(worst, t);
        }
      }
    }
  }
  console.log("撿球 PASS 相鄰檢查", near, "走過去撿", walks, "最久", worst.toFixed(2), "秒");
}

// 底線附近四個補球點被占用，不能把球補回原地。
{
  const w=make(5,false), a=w.list[0];
  [[540,598],[390,598],[540,448],[390,448],[690,598]].forEach(([x,y],i)=>Object.assign(w.list[i],{x,y,ball:+!!i}));
  w.floor=[]; w.ballCount=5; w.refill=[dt]; ticks(w,2);
  assert(!a.ball && w.floor.length===1);
  const c=w.floor[0];
  assert(w.list.every(b=>D.touch(b,c.x,c.y)>(D.R+D.PICK)**2));
}
// 四角、四邊與場內格點，每五度各走一次。
let walks=0, worst=0;
for (const team of [false,true]) for (const y of [118,200,320,360,412,474,520,598]) {
  const [l,r]=D.bounds({y});
  for (const x of [l,l+30,360,540,720,r-30,r]) for (let deg=0;deg<360;deg+=5) {
    for (const state of ["walk","safe","down","roll"]) {
      const w=make(2,team), [b]=w.list, a=deg*Math.PI/180;
      Object.assign(b,{x:x+160*Math.cos(a),y:y+160*Math.sin(a),ball:0});
      D.move(b,0);
      // 沿實際來向取距離 160 的合法起點。
      const d0=Math.hypot(b.x-x,b.y-y);
      if (d0>160) { b.x=x+(b.x-x)*160/d0; b.y=y+(b.y-y)*160/d0; D.move(b,0); }
      if (state==="safe") b.safe=1;
      if (state==="down") Object.assign(b,{hp:0,down:dt,kx:0,ky:0});
      const c={i:w.seq++,k:1,x,y:y+D.FOOT,age:0,vx:state==="roll"?24:0,vy:0};
      w.list[1].ball=1; w.floor=[c];
      let n=0;
      while (!b.ball && n<9) {
        const dx=c.x-b.x,dy=c.y-D.FOOT-b.y,d=Math.hypot(dx,dy)||1;
        D.input(w,b.id,{k:"i",x:dx/d,y:dy/d}); ticks(w,1); n++;
      }
      assert(b.ball && !w.floor.includes(c),[x,y,deg,state,n].join(","));
      walks++; worst=Math.max(worst,n*dt);
    }
  }
}
console.log("實撿",walks,"最慢",worst,"秒");
for (const reverse of [false,true]) {
  const w=make(),[a,b]=w.list;
  Object.assign(a,{x:465,y:300,ball:0}); Object.assign(b,{x:555,y:300,ball:0});
  if (reverse) w.list.reverse();
  w.floor=[{x:540,y:332,age:0,i:1}]; ticks(w,1); assert(!a.ball && b.ball);
  a.mx=1; b.mx=-1; ticks(w,30); assert(a.x>540 && b.x<540);
}
{
  const {w,a,fire}=duelAt(false);
  w.floor.push({i:w.seq++,k:1,x:a.x-D.R-D.PICK,y:a.y+D.FOOT,age:0});
  fire(); assert(a.ball && !w.floor.length && w.shots.length===1);
}

// 真正走過倒數輸入、伺服器接手與第一格。
for (const drag of [false,true]) {
  const T=party(2,1), L=new Live(T,()=>{},()=>{});
  try {
    L.sync();
    const w=L.w, a=w.b.p0, b=w.b.p1;
    a.ball=1; w.floor=[]; a.x=600; b.x=760; a.y=b.y=300;
    const n=new DodgeSync(a.id,true,0,m=>L.msg(a.id,m));
    n.push({at:0,r:T.S.g.r,count:2,...D.snap(w)},0);
    n.step(1,1/60,-1,0); n.press(10); n.release(drag ? Math.PI/2 : null,110);
    D.step(w,dt,true);
    L.msg(a.id,{k:"f",rd:w.rd,r:T.S.g.r,a:0});
    assert(a.ball && !w.shots.length && !n.shots.L.length && w.left===45);
    assert.equal(a.x,600); assert.equal(n.players[a.id].x,600); assert.equal(a.mx,-1);
    GAMES.dodge.tick(T,T.S.g); L.sync(); assert.equal(L.w,w);
    D.step(w,dt);
    assert.equal(w.shots.length,0); assert.equal(a.throws,0); assert.equal(a.x,600-D.SPEED*dt);
    n.push({at:200,r:T.S.g.r,...D.snap(w)},200);
    n.press(210); n.release(drag ? Math.PI/2 : null,310);
    assert.equal(w.shots.length,1); assert.equal(a.a,drag ? Math.PI/2 : 0);
    assert.equal(a.throws,1); assert.equal(a.ball,0);
  } finally { L.stop(); }
}

let seed = 12;
for (let map = 0; map < D.MAPS.length; map++) for (const mode of [0, 1, 2, 3, 4]) {
  let time = 0, wins = 0, total = 0, hits = 0, thrown = 0, expected = 0;
  const duel = mode === 4, teams = mode !== 0 && mode !== 3;
  for (let n = 2; n <= (duel ? 2 : 12); n++) for (let j = 0; j < (duel ? 11 * N : N); j++) {
    const team=teams && n%2===0;
    const T = party(n, duel ? 1 : mode, seed++);
    if (duel) {
      T.clear(); T.act("p0", "cup", ["new"]); T.act("p0", "cup", ["ready"]);
      T.S.cup.k = "dodge"; T.act("p0", "cup", ["go"]); assert.equal(T.S.only.length, 2);
    }
    const g = T.S.g; g.map = map;
    const w = D.fromGame(g, rng(seed++)), cpu = Object.keys(g.cpu);
    if (mode === 2 && team) assert(g.A.every(i => Number(i.slice(1)) % 2 === 0));
    assert.equal(w.team, team); if (!team) assert.equal(w.list.length, mode === 3 ? Math.max(4, n) : n); if (team) { assert.equal(w.list.length,n); assert.equal(w.list.filter(b=>b.tm===0).length,g.A.length); assert.equal(Math.abs(g.A.length-g.B.length),0); }
    expected += team ? .5 : w.list.filter(b => !cpu.includes(b.id) && b.home === 0).length / n;
    while (!D.done(w) && w.t < 120) {
      for (const b of w.list) D.bot(w, b.id, dt);
      D.step(w, dt);
      for (const b of w.list) {
        assert(b.x >= 0 && b.x <= D.W && b.y >= 0 && b.y <= D.H);
        if (b.hp) { const [l,r,t,u]=D.bounds(b); assert(b.x>=l && b.x<=r && b.y>=t && b.y<=u); }
      }
      for (const L of [w.shots, w.floor]) for (const c of L) assert(Number.isFinite(c.x + c.y + c.vx + c.vy));
      w.ev.length = 0;
    }
    assert(D.done(w)); assert.equal(w.t.toFixed(2),"45.00"); if (team) for (const i of [0,1]) assert.equal(w.sc[i],w.list.filter(b=>b.tm===i).reduce((s,b)=>s+b.k,0));
    const r = D.result(w, cpu); move(T,g.order[0]); GAMES.dodge.over(T, g, r);
    assert(!g.lose.some(i => cpu.includes(i))); assert.equal(g.ph, "end");
    const value=b=>team?w.sc[b.tm]:b.k;
    const min=Math.min(...r.map(value)),max=Math.max(...r.map(value));
    assert.deepEqual([...g.lose].sort(),min===max?[]:r.filter(b=>value(b)===min).map(b=>b.id).sort());
    for (const b of w.list) { hits += b.falls; thrown += b.throws; }
    wins += team ? +(w.sc[0]>w.sc[1]) + .5*(w.sc[0]===w.sc[1]) : +(r[0].tm % 2 === 0); time += w.t; total++;
  }
  const avg = time / total, fraction = wins / total;
  console.log(D.MAPS[map].n, duel ? "單挑" : GAMES.dodge.o[mode], total, "場，平均", avg.toFixed(1), "秒，", teams ? "分隊或個人" : "左側出生", wins, "勝，打中", hits, "出手", thrown);
  assert(hits > 0 && thrown > hits && Math.abs(avg-45)<.01);
  if (total >= 60) assert(Math.abs(fraction - expected / total) < .2, "出生位置勝率偏差太大");
}

// 分隊異動後重新準備，房主依然要等十五秒。
for (const early of [false,true]) {
  const T=party(4,0), g=T.S.g, w=D.fromGame(g);
  move(T,"p0"); g.paused=true;
  GAMES.dodge.over(T,g,D.result(w));
  const act=(id,a,x)=>T.act(id,a,x,g.r);
  assert(!act("p1","opt",2));
  assert(act("p0","next")); assert(g.rdy.p0);
  assert(act("p0","opt",2)); assert(!g.rdy);
  assert(act("p1","next")); assert(g.rdy.p1);
  assert(act("p0","side",["p1",0])); assert(!g.rdy);
  assert(act("p0","next")); assert.equal(g.ph,"end");
  if (early) {
    const now=T.now(); T.now=()=>now;
    g.since=now-14999; assert(!act("p0","next","all"));
    g.since=now-15000; assert(act("p0","next","all"));
  } else {
    for(const id of ["p1","p2"]) { assert(act(id,"next")); assert.equal(g.ph,"end"); }
    assert(act("p3","next"));
  }
  assert.equal(T.S.g.ph,"count"); assert(T.S.g.A.includes("p1"));
}

// 輪流時只結算各自的一場，手上還沒按開始不計時。
for (const count of [2,3,4,5]) {
  const T=new Table(freshState("local")),starts=new Set();
  for (let i=0;i<count;i++) T.addPlayer("p"+i,"玩家"+i,[0,0]);
  assert.equal(T.can("dodge"),count<=4);
  if (count>4) continue;
  T.act("p0","lob","dodge"); T.act("p0","start");
  const g=T.S.g;
  for (let i=0;i<count;i++) {
    assert.equal(g.ph,"handoff"); assert.equal(g.due,0); assert.equal(g.t,"p"+i);
    T.act(g.t,"serve",null,g.r);
    assert.equal(g.ph,"count");
    GAMES.dodge.tick(T,g);
    const w=D.fromGame(g), b=w.b[g.t];
    assert.equal(w.left,20);
    starts.add([b.x,b.y].join());
    D.step(w,dt); assert.equal(w.phase,"play");
    b.k=i; b.throws=1;
    GAMES.dodge.over(T,g,D.result(w,Object.keys(g.cpu)));
  }
  assert.equal(starts.size,count);
  assert.equal(g.ph,"end"); assert.equal(g.tab.length,count);
  assert.deepEqual(g.lose,["p0"]);
}
console.log("輪流開局、位置、成績、五人上限 PASS");

// 中線開球、預約出手和補球共用一份球數。
for (const n of [2,3,4,6,10]) for (const team of [false,true]) {
  const w=make(n,team);
  assert(w.list.every(b=>!b.ball) && w.floor.every(c=>c.x===D.W/2));
  assert.equal(w.floor.length,Math.ceil(n/2));
  let first=0;
  for (let i=0;i<1349;i++) {
    for (const b of w.list) D.bot(w,b.id,dt);
    D.step(w,dt);
    assert.equal(w.phase,"play");
    assert.equal(w.floor.length+w.shots.length+w.refill.length+w.list.filter(b=>b.ball).length,w.ballCount);
    if (!first && w.ev.some(e=>e[0]==="hit")) first=w.t;
    w.ev.length=0;
  }
  assert(first>=3 && first<13);
}
// 同一球，看到出手後過 350 毫秒才側移。
for (const dodge of [false,true]) {
  const w=make(), [a,b]=w.list;
  a.x=540; b.x=930; w.t=5; ticks(w,1);
  assert(a.ball && !a.wait);
  const n=new DodgeSync(a.id,true,0,m=>D.input(w,a.id,m));
  n.push({at:0,...D.snap(w)},0); n.press(1); n.release(null,2);
  assert(!a.cast && n.shots.L.length===1);
  assert.equal(a.throws,1); assert.equal(w.shots.length,1);
  const m=D.snap(w);
  assert.equal(m.b[0][5],0); assert.equal(m.air.length,1);
  ticks(w,11);
  if (dodge) D.input(w,b.id,{k:"i",x:0,y:1});
  ticks(w,30);
  assert.equal(a.k,+!dodge); assert.equal(b.falls,+!dodge);
}
console.log("中線、球數、立即出手、站定與側閃 PASS");

{
  // 同一顆球：真人先踩到圈就拿到，電腦要真的踩上去。沒人搶時，真人碰到圈的那一刻就有。
  const D=await import("../shared/dodge.js"), assert=(await import("node:assert/strict")).default;
  for (let n=0;n<500;n++) {
    const w=D.newDodge([{id:"人",tm:0,f:"shrimp"},{id:"電",tm:1,f:"shrimp"}],false,n%3), [a,b]=w.list;
    for (let i=0;i<60;i++) D.step(w,1/30);
    const c=w.floor[0]; if (!c || a.ball) continue; c.vx=c.vy=0;
    const t=n*.7; a.ball=b.ball=0;
    b.x=c.x+Math.cos(t+2)*70; b.y=c.y+Math.sin(t+2)*70-D.FOOT; b.auto=w.t; b.mx=b.my=0;
    a.x=c.x+Math.cos(t)*88; a.y=c.y; a.mx=a.my=0;
    if (D.touch(a,c.x,c.y)>=(D.R+D.PICK)**2 || D.touch(b,c.x,c.y)<=(D.R+22)**2) continue;
    D.step(w,1/60); assert(a.ball && !b.ball,"人先到卻被電腦拿走");
  }
}
