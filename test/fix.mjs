import { move } from "./lib/play.mjs";
// 修過的問題不能再回來：亂送的訊息、離席的人、時間到之後的子彈、倒數中離席、滑酒杯斷線
import { Table, freshState } from "../shared/engine.js"; import { GAMES } from "../shared/games.js"; import { Live } from "../shared/live.js";
import * as G from "../shared/gun.js"; import * as A from "../shared/arena.js"; import { Crowd } from "../js/sync.js";
let bad = 0, n = 0; const ok = (v, t) => { n++; if (!v) { bad++; console.log("不對：", t); } }, D = 1 / 30;
{
  const tag = await import("../shared/tag.js"), seat = await import("../shared/seat.js");
  const players = [{ id: "a" }, { id: "b" }];
  const w = tag.newTag([0, 0, 1, 1].map((tm, i) => ({ id: "p" + i, tm })), true);
  Object.assign(w.b.p0, { down: 1, x: 750, y: 750 });
  Object.assign(w.b.p1, { x: 790, y: 750 });
  tag.step(w, D);
  ok(!w.b.p0.hold, "出局的人不再拿鞭炮");
  for (const [x, y, sit] of [[51, 0, true], [53, 0, false], [0, 42, true], [0, 44, false]]) {
    const w = seat.newSeat(players, false);
    w.ph = "sit"; w.st = [{ i: 1, x: 750, y: 750, z: 0 }];
    Object.assign(w.b.a, { x: 750 + x, y: 750 + y });
    seat.step(w, D); ok(!!w.b.a.sit === sit, "入座提示圈 " + x + "/" + y);
  }
  for (const [x, y, hit] of [[0, 71, false], [0, 59, true], [73, 0, true], [75, 0, false], [50, 46, false], [50, 43, true]]) {
    {
      const w = tag.newTag(players, false);
      Object.assign(w.b.a, { x: 750, y: 750, hold: 1 });
      Object.assign(w.b.b, { x: 750 + x, y: 750 + y });
      w.bombs.push({ id: "a", left: 5, T: 5 });
      tag.step(w, D);
      ok(!!w.b.a.pass === hit, "傳鞭炮腳圈 " + x + "/" + y);
    }
  }
}
const party = (k, m = 4) => { const T = new Table(freshState("room")); for (let i = 0; i < m; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.act("p0", "lob", k); return T; };
const gun = (o, tm = [0, 1]) => G.newGun(tm.map((t, i) => ({ id: "p" + i, f: "shrimp", tm: t })), { md: 0, n: 2, map: 0, rnd: () => .4, ...o });
{ const w = gun({}), L = new Live({ S: { players: [] } }, () => {}, () => {}); L.kind = "gun"; L.w = w;
  for (const v of [1e308, -1e308, NaN, Infinity, null, "3", {}, [], { toString: 1 }]) for (const k of ["i", "f", "n"]) L.msg("p0", { k, x: v, y: v, n: v, a: v, d: v, s: v, l: v }); L.msg("p0", null); L.msg("p0", 5); L.msg("p0", { k: "i", x: 1e308, y: 1e308 });
  for (let i = 0; i < 60; i++) G.step(w, D); ok(!JSON.stringify(G.snap(w)).includes("null") && Number.isFinite(w.b.p0.x), "亂送的數字弄壞位置");
  w.shots = []; w.b.p0.g = 1; w.b.p0.am = 5; w.b.p0.ft = 0; w.b.p0.down = 0; L.msg("p0", { k: "f", a: 1e17, s: 5 }); ok(new Set(w.shots.map(s => Math.atan2(s.vy, s.vx).toFixed(3))).size === w.shots.length && w.shots.length > 3, "散彈的散射被消掉"); }
{ const w = gun({}); G.away(w, "p0", true, 9); for (let i = 0; i < 90; i++) G.step(w, D); ok(w.sc[0] === 0 && w.b.p0.down > 0, "離席的人仍在場"); G.away(w, "p0", false, D); for (let i = 0; i < 45; i++) G.step(w, D); ok(w.b.p0.down === 0, "回來沒有復活"); }
{ const w = gun({}); Object.assign(w.b.p0, { x: 600, y: 420, safe: 0 }); Object.assign(w.b.p1, { x: 850, y: 420, safe: 0, hp: 1 }); w.left = .08; for (let i = 0; i < 3; i++) { if (!i) G.fire(w, "p0", 0, 1); G.step(w, D); } for (let i = 0; i < 40; i++) G.step(w, D); ok(w.b.p0.k === 0, "時間到之後的子彈還算數"); }
{ const T = party("gun"); T.act("p0", "start"); ok(T.S.g.ph === "ready", "沒進分隊頁"); T.act("p1", "go", 0, T.S.g.r); ok(T.S.g.ph === "ready", "不是房主也能開打"); T.act("p0", "go", 0, T.S.g.r); ok(T.S.g.ph === "count", "房主不能開打"); T.drop("p3", true, true); GAMES.gun.tick(T, T.S.g); const g = T.S.g, all = [...g.order, ...Object.keys(g.cpu)], c = [0, 1].map(i => all.filter(p => g.tms[p] === i).length); ok(g.ph === "play" && c[0] === c[1] && all.every(p => g.fs[p]) && g.order.includes("p3") && !T.active("p3") && !Object.keys(g.cpu).length && g.goal === G.goalOf(g.md, 2, all.length), "倒數離席改變開局名單"); }
{ const T = party("slide", 3); T.act("p0", "start"); const g = T.S.g; g.cups = [{ id: "p1", x: 0, y: 700 }]; g.t = "p0"; const p = T.P("p1"); p.on = 0; GAMES.slide.gone(T, g, "p1"); ok(g.cups.length === 1, "斷線的人杯子不見"); }
{ const run = safe => { A.use(0); const w = A.newWorld(["a", "b", "c"].map(id => ({ id, f: "wok" })), 0, 0); Object.assign(w.b.a, { x: 750, y: 250, safe: 0 }); for (const i of ["b", "c"]) Object.assign(w.b[i], { x: 830, y: 250, safe: 0 }); w.b.b.safe = safe; w.b.c.safe = safe ? 0 : 5; A.fire(w, "a", 0, 0, 1, false, 0); for (let i = 0; i < 12; i++) A.step(w, D); return Math.round(100 - w.b[safe ? "c" : "b"].hp); }; ok(run(5) === run(0) && run(0) > 5, "無敵的人吃掉鍋鏟力道 " + run(5) + "/" + run(0)); }
{ const c = new Crowd(); let x = 600, r; for (let i = 0; i < 90; i++) { const o = x; x = Math.max(296, x - 250 / 15); r = c.at("a", [0, o, 0], [0, x, 0], 1, 1 / 15); } ok(Math.abs(r[0] - 296) < 1, "掉幀後位置一直偏 " + r[0]); }
{ const T = party("catch", 3); T.act("p0", "start"); GAMES.catch.tick(T, T.S.g); const g = T.S.g; T.hint = { p1: [g.seed, 17], p2: [g.seed + 1, 99] }; g.v.p0 = 20; GAMES.catch.tick(T, g); ok(g.v.p1 === 0 && g.v.p2 === 0 && g.v.p0 === 20 && g.idle.p1 && g.idle.p2, "未驗進度不能代交，已交分保留"); }
const live = Object.keys(GAMES).filter(k => GAMES[k].live), noop = () => {};
function count(k, mode, md = 0) {
  const T = party(k);
  if (mode) {
    T.act("p0", "cup", ["new"]);
    T.ids.forEach((id, i) => T.act("p0", "side", [id, i % 2]));
    for (const x of [["ready"], ["mode", mode], ["game", k], ["go"]]) T.act("p0", "cup", x);
    if (k==="floor" && mode==="duel") {
      ok(T.S.game!==k,"新局拒開雙人踩空");
      // 舊桌仍要驗證原有單挑的斷線與離席。
      T.S.cup.k=k; T.begin(k);
      ok(T.S.game===k && T.S.g.order.length===2,"舊桌雙人踩空");
    }
  } else { T.act("p0", "opt", 0); T.act("p0", "start"); }
  if (k === "gun") T.act("p0", "md", md, T.S.g.r);
  if (T.S.g.ph === "ready") GAMES[k].act(T,T.S.g,"p0","go");
  return T;
}
function expire(T) {
  ok(T.S.waitBack?.until>T.now() && T.S.g.ph!=="end","斷線不移除角色或提前結束");
}
function start(T) {
  const L = new Live(T, noop, noop);
  if(T.S.waitBack){
    expire(T);
    for(const p of T.S.players) if(p.off) T.addPlayer(p.id);
    ok(!T.S.waitBack && T.S.g.ph!=="end","回座後繼續");
  }
  if (T.S.g) { T.now = () => T.S.g.due; T.pump(); delete T.now; L.sync(); clearInterval(L.tm); }
  return L;
}
for (const k of live) {
  for (const mode of k === "shout" || k === "tag" ? ["team"] : ["team", "duel"]) for (const lost of [true, false]) {
    const T = count(k, mode), C = T.S.cup;
    for (const id of mode === "duel" ? [C.pair[1]] : ["p1", "p3"]) lost ? T.lost(id) : T.drop(id, true, true);
    if (mode==="duel" && lost) expire(T);
    const L = start(T);
    ok(lost ? L.w && !C.log.length && !C.pt.some(Boolean) && !Object.keys(C.mvp).length : !L.w && T.S.g.forfeit && C.log.length===1 && C.pt[0]===(mode==="duel"?1:2), "8 斷線續打，離席判負 " + [k, mode, lost]);
  }
  {
    const T = count(k); T.ids.slice(1).forEach(i => T.lost(i));
    expire(T); ok(start(T).w && T.S.g.order.length===4, "7 倒數只剩一人 " + k);
  }
  if (!["tank", "dodge", "gun", "splash", "race2", "floor"].includes(k)) {
    const T = count(k, "team"), g = T.S.g;
    T.lost("p3"); start(T); T.addPlayer("p3", "回座");
    ok(g.order?.includes("p3") && g.B.includes("p3") && T.active("p3"), "18 回座上場 " + k);
  }
  for (const empty of [false, true]) {
    const T = count(k, "team"), g = T.S.g, L = start(T);
    T.addPlayer("late", "觀眾");
    if (empty) for (const id of g.order || [...g.A, ...g.B]) T.lost(id);
    if (empty) expire(T); else move(T,g.A[0],L);
    const rows = [...g.A, ...g.B].map(id => ({ id, tm: +g.B.includes(id), score:1, cap: 1, pt: 1, n: 1, k: 1 }));
    L.done(k === "tug" ? { pos: -1, taps: {} } : k === "shout" ? { win: 0, sc: [2, 0], miss: [0, 0], tab: {} } : Object.assign(rows, { sc: [2, 0], kt: [0, 0] }));
    ok(g.ph === "end" && !T.P("late").rounds && T.P("p0").rounds === +!empty && (empty ? !T.S.cnt[k] && !T.S.cup.log.length && !T.S.players.some(p => p.rounds || p.wins || p.sips) : T.S.cnt[k] === 1), "18 " + (empty ? "全斷作廢 " : "觀眾零場 ") + k);
  }
}
for (const opt of [0, 2]) {
  const T = party("dodge", 2); T.act("p0", "opt", opt); T.act("p0", "start"); T.drop("p1", true, true);
  ok(!start(T).w && T.P("p1").sips===1 && T.P("p0").wins===1, "7 躲避球離席 " + opt);
}
for (const k of live) {
  const T = count(k, "team"), g = T.S.g, L = start(T), w = L.w;
  move(T,g.A[0],L);
  for (const id of g.B) T.drop(id, true, true);
  if (["tank", "gun", "splash", "race2", "floor"].includes(k)) {
    if (k === "gun") { w.sc = [3, 0]; w.b.p0.k = 1; w.left = .01; }
    for (let i = 0; i < 120 && L.w; i++) { L.last = Date.now() - 100; L.loop(); }
  } else {
    const rows = [...g.A, ...g.B].map(id => ({ id, tm: +g.B.includes(id), score: +g.A.includes(id), cap: +g.A.includes(id), pt: +g.A.includes(id), misses: +g.B.includes(id), hp: +g.A.includes(id), out: +g.B.includes(id), z: g.A.includes(id) ? -1 : 1, rd: g.A.includes(id) ? 99 : 1, k: 0 }));
    L.done(k === "tug" ? { pos: -10, taps: {} } : k === "shout" ? { win: 0, sc: [2, 0], miss: [0, 0], tab: {} } : Object.assign(rows, { sc: [2, 0] }));
  }
  ok(g.ph === "end" && g.cup?.w === 0 && T.S.cup.pt.join() === "2,0" && (g.forfeit ? g.lose.length===g.B.length && g.B.every(id=>T.P(id).sips===1 && g.lose.includes(id)) : g.lose.slice().sort().join()===g.B.slice().sort().join()) && T.P("p0").wins === 1, "9 裁判勝方 " + k);
  if (k==="floor") ok(g.forfeit && g.B.every(id=>T.P(id).sips===1),"離場隊列入");
}
for (const k of ["gun", "tank"]) {
  const T = count(k, "duel"), g = T.S.g, L = start(T); move(T,g.A[0],L); L.w.left = .01;
  for (let i = 0; i < 30 && L.w; i++) { L.last = Date.now() - 100; L.loop(); }
  ok(g.ph === "end" && g.cup?.w === null && !g.lose.length, "9 同分 " + k);
}
{
  const T = count("dodge"), L = start(T), g = T.S.g;
  T.ids.forEach(i => T.lost(i)); expire(T);
  T.now=()=>Date.now()+8001; T.pump(); ok(!T.S.waitBack,"八秒全斷");
  for (let i = 0; i < 500 && L.w; i++) { L.last = Date.now() - 100; L.loop(); }
  ok(g.ph === "end" && g.void && !T.S.cnt.dodge && T.S.players.every(p => !p.rounds), "18 全斷實跑");
}
console.log("即時回歸 7 8 9 18", live.join(), bad ? "FAIL" : "PASS");
// 模擬 Canvas 和 Preact 掛載，記錄輸入與實際繪圖參數。
{
  const before = bad, draws = [], keys = {}; let now = 0, names = 0, down = 0;
  const gradient = () => ({ addColorStop: noop });
  function el(tag) {
    const children = [], node = { localName: tag, nodeType: 1, childNodes: children, attributes: [], style: {}, clientWidth: 844, clientHeight: 390,
      setAttribute: noop, removeAttribute: noop, addEventListener(k) { if (tag === "canvas" && k === "pointerdown") down++; }, removeEventListener: noop,
      insertBefore(c, b) { children.splice(b ? children.indexOf(b) : children.length, 0, c); c.parentNode = node; },
      appendChild(c) { node.insertBefore(c, null); }, removeChild(c) { children.splice(children.indexOf(c), 1); } };
    const ctx = new Proxy({ canvas: node, globalAlpha: 1, measureText: () => ({ width: 40 }), createLinearGradient: gradient, createRadialGradient: gradient,
      fillText(s) { node.text = s; if (/^客\d+p\d$/.test(s)) names++; }, drawImage(s, x, y) { if (s.text) draws.push([s.text, x, y]); }
    }, { get: (o, k) => o[k] ?? noop });
    node.getContext = () => ctx; return node;
  }
  Object.assign(globalThis, { window: {}, performance: { now: () => now }, devicePixelRatio: 1, Image: class {}, matchMedia: () => ({ matches: false }),
    addEventListener: (k, f) => keys[k] = f, removeEventListener: noop, requestAnimationFrame: f => { if (!f.name) setImmediate(f); return 1; }, cancelAnimationFrame: noop,
    document: { hidden: true, createElement: el, createElementNS: (_, t) => el(t), createTextNode: data => ({ ...el("text"), data, nodeType: 3 }) } });
  const { h, render } = await import("../vendor/preact.js"), { Arcade } = await import("../js/arcade.js"), { FX } = await import("../js/fx.js");
  const { dodge } = await import("../js/dodgeview.js"), DG = await import("../shared/dodge.js");
  {
    const { gun: view } = await import("../js/gunview.js"), w = gun({}), sent = [], on = {}, x = el("canvas").getContext();
    const bind = (k, f) => on[k] = f, v = view({ me: "p0", g: { goal: w.goal }, fx: new FX(), W: 844, H: 390, live: () => true,
      c: { raw: id => id }, who: noop, el: { getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture: noop },
      sess: { on: bind, live: m => sent.push(m) }, on: bind });
    const draw = () => { now += 1000 / 30; v.step(x, D, 844, 390); };
    const pointer = (type, clientX, clientY) => on[type]({ type, pointerId: 1, clientX, clientY, preventDefault: noop });
    const shots = () => sent.filter(m => m.k === "f");
    on.w({ k: "gun", at: now, ...G.snap(w) }); draw();
    pointer("pointerdown", 760, 300); pointer("pointerup", 760, 250); pointer("lostpointercapture"); draw();
    ok(shots().length === 1 && Math.abs(shots()[0].a + Math.PI / 2) < .03, "點射要照放開的方向開一槍");
    now += 200; draw(); pointer("pointerdown", 760, 300); pointer("pointercancel"); draw();
    ok(shots().length === 1, "取消射擊或放開後不能補射");
    for (const type of ["keydown", "keyup"]) keys[type]({ type, code: "Space", preventDefault: noop });
    draw(); ok(shots().length === 2, "空白鍵點射");
    pointer("pointerdown", 90, 300); pointer("pointermove", 240, 300); draw(); pointer("pointermove", 185, 300); draw();
    ok(sent.some(m => m.k === "i" && m.x < 0), "槍戰搖桿拉滿後能回頭");
    v.end();
  }
  {
    const { race2 } = await import("../js/raceview.js"), R = await import("../shared/race2.js");
    const g = { map: 0, r: 1, order: ["a", "b"], cpu: {}, tms: { a: 0, b: 1 } }, sent = [], on = {};
    const bind = (k, f) => on[k] = f, x = el("canvas").getContext();
    const view = race2({ me: "a", g, fx: new FX(), W: 844, H: 390, live: () => true,
      c: { raw: id => id }, who: noop, el: { getBoundingClientRect: () => ({ left: 0, top: 0 }) },
      sess: { on: bind, now:()=>now, live: m => sent.push(m) }, on: bind });
    on.w({ k: "race2", r: 1, at: now, ...R.snap(R.fromGame(g)) });
    const move = (type, clientX, clientY = 322) => on[type]({ pointerId: 1, clientX, clientY, preventDefault: noop });
    const turn = () => { now += 40; view.step(x, D, 844, 390); return sent.at(-1)?.x; };
    turn(); // 第一格先把車放進畫面，下一格起才有車頭方向
    move("pointerdown", 80); move("pointermove", 84); ok(!turn(), "輕碰不能亂轉");
    move("pointermove", 20, 260); ok(turn() === -1, "左滑到底向左轉");
    move("pointermove", 140, 340); ok(turn() === 1, "右滑到底向右轉");
    move("pointercancel", 80); ok(turn() === 0, "取消轉向");
    move("pointerdown", 300, 110); move("pointermove", 340, 118);
    const x1 = turn(); ok(x1 > 0 && x1 < 1, "可以微調方向");
    move("pointermove",380);
    for(let i=0;i<10;i++){
      on.w({k:"race2",r:1,at:now,...R.snap(R.fromGame(g))});
      turn();
    }
    ok(sent.some(m=>m.k==="i" && m.y===1 && m.x>0), "左半屏按住滑到底自動甩尾");
    move("pointermove",540);
    ok(turn()>0,"跨過中線繼續轉");
    const tap=()=>on.pointerdown({pointerId:2,clientX:759,clientY:314,preventDefault:noop});
    const text=[]; x.fillText=t=>text.push(t);
    tap(); turn();
    ok(text.includes("未集滿") && !sent.some(v=>v.k==="gas"),"沒滿要提示且不扣氣");
    const w=R.fromGame(g); w.b.a.nitro=2;
    on.w({k:"race2",r:1,at:now,...R.snap(w)});
    tap(); tap(); turn();
    ok(sent.filter(v=>v.k==="gas").length===2 && text.some(t=>t.endsWith("km/h") && parseInt(t)>0),"同格噴射並延長");
    move("pointermove",255); ok(turn()<0,"按完氮氣仍依原起點左轉");
    move("pointercancel",380);
    g.ph="count";g.since=now;
    move("pointerdown",759); now+=2900; move("pointerdown",759);
    ok(sent.filter(m=>m.k==="start").length===1 && sent.at(-1).k==="start","起步未亮不搶按，亮了第一下就送");
    view.end();
  }
  for (const [kind, back] of [["tank", 84], ["splash", 32], ["floor", 30]]) {
    const G = await import("../shared/" + kind + ".js"), ui = await import("../js/" + kind + "view.js");
    const g = { map: 0, r: 1, order: ["a","b"], cpu: {}, tms: { a: 0, b: 1 }, fs: { a: "shrimp", b: "shrimp" } };
    const w = kind === "tank" ? G.newTank(g.order.map(id => ({ id }))) : G.fromGame(g);
    const sent = [], on = {}, bind = (k, f) => on[k] = f, x = el("canvas").getContext();
    const view = ui[kind]({ me: "a", g, fx: new FX(), W: 844, H: 390, live: () => true,
      c: { raw: id => id }, who: noop, el: { getBoundingClientRect: () => ({ left: 0, top: 0 }) },
      sess: { on: bind, live: m => sent.push(m) }, on: bind });
    on.w({ k: kind, r: 1, at: now, ...G.snap(w) });
    const move = (type, clientX) => on[type]({ type, pointerType: "touch", pointerId: 1, clientX, clientY: 300, preventDefault: noop });
    const draw = () => { now += 40; view.step(x, D, 844, 390); };
    draw(); move("pointerdown", 90); move("pointermove", 240); draw();
    ok(sent.at(-1)?.x === 1, kind + " 滿速往右");
    if (kind !== "tank") { move("pointermove", 234); draw(); ok(sent.at(-1)?.x === 1, kind + " 手指微退不能停"); }
    move("pointermove", 240 - back); draw();
    if (kind==="floor") {
      ok(sent.at(-1)?.x===1,"踩空尚在按下點右側，圓心不跟手跑");
      move("pointermove",90);draw();
      ok(sent.at(-1)?.x===0,"踩空推回原點停步");
      move("pointermove",90-back);draw();
    }
    ok(sent.at(-1)?.x === -1, kind + " 拉回後滿速往左");
    move("pointerup", (kind==="floor"?90:240) - back); draw(); ok(sent.at(-1)?.x === 0, kind + " 放開停步");
    if (kind === "tank") {
      move("pointerdown",90); move("pointermove",111); draw();
      ok(sent.at(-1).x === 1, "坦克半程滿速");
      const fire = x => on[x[0]]({ type:x[0], pointerType:"touch", pointerId:2, clientX:x[1], clientY:300, preventDefault:noop });
      fire(["pointerdown",730]); fire(["pointermove",680]); draw();
      fire(["pointermove",730]); fire(["pointerup",730]);
      ok(!sent.some(m=>m.k==="f"), "坦克拉回取消");
      fire(["pointerdown",730]); fire(["pointerup",700]);
      ok(sent.at(-1).k==="f" && Math.abs(sent.at(-1).a-Math.PI)<.001, "坦克移動中放手當格朝左射");
      const words=[]; x.drawImage=img=>{ if(img.text) words.push(img.text); };
      on.w({k:kind,r:1,at:now,...G.snap(w),l:.02}); draw();
      words.length=0;
      on.w({k:kind,r:1,at:now,...G.snap(w),l:0,end:true}); draw();
      ok(words.includes("0秒") && !words.includes("1秒"),"坦克終場當格歸零");
    }
    view.end();
  }
  {
    const { TankClient }=await import("../js/tankview.js");
    const net=new TankClient("a"), row=(id,t)=>[id,0,0,0,0,0,0,0,0,0,t];
    net.my=row("a",0); net.last={b:[net.my,row("b",1),row("c",2)]};
    net.grid=Array(121).fill(0); net.walk={x:120,y:120,b:{dir:0}};
    net.pos={a:[120,120],b:[320,120],c:[120,360]};
    net.aim(); ok(net.aimId==="b","坦克點射最近");
    net.locked=net.aimId; net.pos.c[1]=200; net.aim();
    ok(net.aimId==="b","坦克近處有人經過也不轉砲");
    net.grid[13]=1; net.aim(); ok(net.aimId==="c","坦克隔牆換目標");
    net.last.b[2][14]=1; net.aim(); ok(!net.aimId,"坦克不圈保護中的車");
    net.grid[13]=0; net.pos.b[0]=860; net.aim(); ok(!net.aimId,"坦克不圈射程外的車");
  }
  {
    const U=await import("../shared/sumo.js"), {sumo}=await import("../js/arcade.js");
    const on={},bind=(k,f)=>on[k]=f, sent=[], w=U.newRing([{id:"a"},{id:"b"}]);
    const v=sumo({me:"a",g:{order:["a","b"]},fx:new FX(),live:()=>true,c:{},on:bind,who:noop,
      el:{getBoundingClientRect:()=>({left:0,top:0})},sess:{on:bind,live:m=>sent.push(m)}});
    const push=down=>{now+=70; w.b.a.down=down;on.w({k:"sumo",at:now,...U.snap(w)});};
    const finger=x=>({pointerId:1,clientX:x,clientY:300,preventDefault:noop});
    push(0); on.pointerdown(finger(100)); push(1); on.pointermove(finger(180)); push(0);
    ok(!sent.length,"相撲回場不自動衝"); on.pointerup(finger(180));
    ok(sent.length===1 && sent[0].k==="d","相撲同一指回場放開能衝");
    v.end();
  }
  {
    const w=DG.newDodge([{id:"a"},{id:"b"}],false);
    const sent=[],on={},bind=(k,f)=>on[k]=f;
    w.b.a.ball=1;
    const v=dodge({me:"a",g:{map:0},fx:new FX(),W:844,H:390,live:()=>true,on:bind,c:{raw:id=>id},
      el:{getBoundingClientRect:()=>({left:0,top:0})},sess:{on:bind,live:m=>sent.push(m)}});
    on.w({k:"dodge",at:now,...DG.snap(w)});
    const start=now;
    on.pointerdown({pointerId:1,clientX:780,clientY:300,preventDefault:noop});
    while(now-start<140 && !sent.some(m=>m.k==="f")){now+=1000/30; v.step(null,D,844,390);}
    while(now-start<900){now+=1000/30; v.step(null,D,844,390);}
    ok(sent.filter(m=>m.k==="f").length===0,"躲避球按住可以慢慢瞄，放手才丟");
    on.pointerup({type:"pointerup",pointerId:1,clientX:780,clientY:300});
    ok(sent.filter(m=>m.k==="f").length===1,"躲避球放手丟一次");
    v.end();
  }
  // 同一指從倒數推到回場，倒地時反向，放手才煞車。
  for (const kind of ["tank","gun","dodge","brawl"]) {
    const G=await import("../shared/"+(kind==="brawl"?"arena":kind)+".js");
    const view=(await import("../js/"+(kind==="brawl"?"arcade":kind+"view")+".js"))[kind];
    const players=["a","b"].map(id=>({id,f:"shrimp"}));
    const w=kind==="gun"?G.newGun(players,{n:0}):kind==="tank"?G.newTank(players):kind==="brawl"?G.newWorld(players,false):G.newDodge(players,false);
    const g={ph:"count",map:0,r:1,order:["a","b"],cpu:{},due:now+3000}, on={}, bind=(k,f)=>on[k]=f, x=el("canvas").getContext();
    const sent=[], a=w.b.a, v=view({me:"a",g,fx:new FX(),W:844,H:390,live:()=>g.ph==="play",
      c:{raw:id=>id,S:{game:kind}},feel:new Proxy({},{get:()=>noop}),who:noop,on:bind,
      el:{getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture:noop},
      sess:{now:()=>now,on:bind,live:m=>{if(m.k==="i"){ sent.push(m); A.setInput(w,"a",m.x,m.y,m.n); }}}});
    const draw=()=>{now+=40;on.w({k:kind,r:1,at:now,pre:g.ph==="count",...G.snap(w)});v.step(x,D,844,390);};
    const touch=(type,clientX)=>on[type]({type,pointerId:1,pointerType:"touch",clientX,clientY:300,preventDefault:noop});
    draw(); touch("pointerdown",80);touch("pointermove",124);draw();
    ok(a.mx>.9,kind+" 倒數先推");
    g.ph="play"; draw(); a.down=kind==="tank"?1:.02; a.hp=0; a.dead=w.t+.01;
    touch("pointermove",40);draw();
    ok(a.mx<-.9,kind+" 倒下仍可反向");
    G.step(w,D); draw();
    ok(!a.down && a.mx<-.9 && a.vx<0,kind+" 回場第一格持續左推");
    touch("pointerup",40); draw();ok(sent.at(-1).x===0,kind+" 放手煞車");
    v.end();
  }
  const wait = () => new Promise(r => setTimeout(r, 130));
  for (const k of live) {
    const T = count(k), root = el("root"), sess = { mode: "room", on: () => noop, now: Date.now, live: noop };
    T.addPlayer("late", "新手"); down = 0;
    const draw = () => { const S = T.viewFor("late"); render(h(Arcade, { kind: k, key: S.g.seed, c: { S, g: S.g, me: "late", sess, P: i => T.P(i), pic: noop, raw: i => i } }), root); };
    draw(); await wait(); ok(!down, "6 倒數觀戰 " + k);
    start(T); draw(); await wait();
    ok(!down && !T.S.g.order?.includes("late"), "6 新客開場仍旁觀 " + k); render(null, root);
  }
  // 按住方向跨過倒數。用實際畫面模組和伺服器封包，不補第二次按下。
  for (const kind of ["gun","tank","dodge","splash","race2","floor"]) {
    const view = await import("../js/"+(kind==="race2"?"race":kind)+"view.js");
    const T=count(kind), g=T.S.g, on={}, sent=[], bind=(k,f)=>on[k]=f;
    const x=el("canvas").getContext(), fx=new FX(), me="p0";
    const sess={on:bind, now:()=>now, live:m=>{sent.push(m); L.msg(me,m);}};
    const v=view[kind]({g,me,fx,W:844,H:390,live:()=>g.ph==="play",on:bind,sess,
      c:{S:T.S,raw:id=>id},who:noop,el:{getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture:noop}});
    const L=new Live(T,m=>on.w(m),noop);
    const sync=()=>{L.sync();clearInterval(L.tm);};
    const draw=()=>{now+=40; L.last=Date.now()-40; L.loop(); fx.step(D); v.step(x,D,844,390);};
    sync(); draw(); draw();
    const move=(type,clientX)=>on[type]({type,pointerId:1,pointerType:"touch",clientX,clientY:300,preventDefault:noop});
    move("pointerdown",90); move("pointermove",240); draw();
    const pre=sent.slice(); sent.length=0;
    GAMES[kind].tick(T,g); sync(); draw();
    const forward=m=>m.k==="i" && m.x>0;
    ok(sent.some(forward) || pre.some(forward) && !sent.some(m=>m.k==="i" && !m.x),"6 開場按住 "+kind);
    ok(L.w.b[me].mx>0 && !T.S.idleUntil,"6 第一格生效 "+kind);
    move("pointerup",240); draw(); v.end(); L.stop();
  }
  // 短點走向地板，拖曳放手停，方向鍵仍能接續。
  {
    const { tag }=await import("../js/arcade.js"), seat=await import("../shared/seat.js");
    const w=seat.newSeat(["a","b","c"].map(id=>({id})),false,0,()=>.5);
    Object.assign(w.b.b,{x:1500-w.b.a.x,y:1500-w.b.a.y});
    Object.assign(w.b.c,{x:750,y:750});
    const on={}, bind=(k,f)=>on[k]=f, x=el("canvas").getContext(), sent=[];
    const v=tag({me:"a",g:{ph:"play"},W:844,H:390,fx:new FX(),live:()=>true,tune:noop,
      c:{S:{game:"seat"},raw:id=>id},who:noop,on:bind,sess:{on:bind,live:m=>sent.push(m)},
      el:{getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture:noop}},1);
    const draw=()=>{now+=34;on.w({k:"seat",at:now,...seat.snap(w)});v.step(x,D,844,390);};
    const touch=(type,clientX,clientY)=>on[type]({type,pointerId:1,clientX,clientY,preventDefault:noop});
    const tap=(x,y)=>{touch("pointerdown",x,y);touch("pointerup",x,y);};
    for(let i=0;i<6;i++) draw();
    tap(422,240); draw();
    ok(sent.at(-1).x<-.7,"搶椅點地板自走");
    touch("pointerdown",64,302);touch("pointermove",64,345);draw();
    ok(sent.at(-1).y===1,"搶椅推桿接管自走");
    touch("pointerup",64,345);draw();
    ok(sent.at(-1).y===0 && sent.at(-1).x===0,"搶椅拖曳放手不當成點地板");
    now+=510;tap(782,325);draw();
    ok(sent.at(-1).y===1,"搶椅抬手半秒保留方向");
    w.ph="sit";w.pt=5;
    w.st=[{i:1,x:750,y:750,z:0},{i:2,x:540,y:650,z:0}];
    draw();tap(422,240);draw();
    ok(sent.at(-1).x<-.7,"搶椅點空椅接管走位");
    w.st[0].by="b";draw();
    ok(draws.some(([t])=>t.includes("撲空")),"搶椅被搶走提示撲空");
    v.end();
  }
  {
    const { tag } = await import("../js/arcade.js"), TG = await import("../shared/tag.js");
    const w = TG.newTag(["a", "b", "c"].map(id => ({ id, f: "shrimp" })), false);
    const x = el("canvas").getContext(), on = {}, bind = (k, f) => on[k] = f, sent = [];
    const v = tag({ g: { lv: 1 }, me: "a", W: 844, H: 390, live: () => true, fx: new FX(), feel: { clock: noop },
      c: { raw: id => id }, who: () => ({ draw: noop }), on: bind, el: { getBoundingClientRect: () => ({ left: 0, top: 0 }) },
      sess: { on: bind, live: m => sent.push(m) } });
    const draw = () => { now += 33; on.w({ k: "tag", at: now, ...TG.snap(w) }); v.step(x, D, 844, 390); };
    w.b.a.hold = 1;
    w.bombs = [{ id: "a", T: 8, left: 5 }];
    w.ev.push(["lit", "a"]);
    for (let i = 0; i < 8; i++) draw();
    ok(draws.some(([t]) => t.includes("鞭炮在你身上")), "持有人要看得到鞭炮");
    v.end();
  }
  {
    const { tug } = await import("../js/tugview.js"), { BEATS } = await import("../shared/tug.js");
    const words = [], x = el("canvas").getContext(), g = { A: ["a"], B: ["b"], ph: "play", since: 0 };
    x.fillText = t => words.push(t);
    x.getTransform = () => ({ a: 1 });
    let clock = 0, receive;
    const c = { S: {}, raw: id => id };
    let shown;
    const v = tug({ g, me: "a", fx: new FX(), c, who: noop, on: noop, risk:avg=>{shown=avg;},
      tune:noop, sess: { on: (k, f) => { receive = f; }, now: () => clock } });
    for (const avg of [[49.75,50.17],[53.75,53.67]]) {
      receive({k:"tug",pos:0,w:null,e:[],avg});
      draws.length=0; v.step(x,D,553,375);
      ok(shown===avg && avg.every(n=>draws.some(([t])=>String(t).endsWith(" "+n))),"拔河反超當格同步兩隊平均和底欄");
    }
    for (const i of [1, 2, 3]) {
      words.length = 0;
      clock = (BEATS[i] + .05) * 1000;
      v.step(x, D, 375, 553);
      ok(words.includes("點") && words.includes("第 " + (i + 1) + " 拍，共 8 拍"), "拔河拍後仍可命中時，鼓面與判定一致 " + i);
    }
    clock=(BEATS[7]+.21)*1000; words.length=0; v.step(x,D,844,390);
    ok(words.includes("差點") && words.includes("第 8 拍，共 8 拍"),"最後一拍仍可得三分，不能提早叫連點");
    for (const [at,word] of [[.3,"等"],[BEATS[7]+.4,"接著連點"],[BEATS[7]+5.71,"收手"]]) {
      clock=at*1000; words.length=0; v.step(x,D,844,390);
      ok(words.includes(word) && !words.includes("點") && !words.includes("狂點"),"拔河提示 "+word);
    }
    clock=(BEATS[7]+1.6)*1000;
    for (const [n,points,next] of [[5,5,2],[6,5,1],[7,6,2],[35,20,4],[67,28,0]]) {
      receive({k:"tug",pos:0,w:null,e:[],counts:[n,0],n:{a:40+points}});
      words.length=0; v.step(x,D,844,390);
      ok(words.includes("算 "+n+" 下　+"+points) && words.includes(next?"再 "+next+" 下 +1":"連點滿分"),"拔河顯示裁判連點及下個得分門檻 "+n);
    }
    receive({ k: "tug", pos: 100, w: 1, e: [] });
    for (const over of [false, true]) {
      c.over = over;
      words.length = 0;
      v.step(x, .6, 360, 640);
      ok(words.includes("下鍋了") === !over, "拔河勝負不能與結束提示重疊");
      if(over)ok(words.includes("八拍 40　連點 67 下 +28　共 68 分力"),"拔河終場能核對兩段力氣");
    }
    v.end();
  }
  function screen(table, size = 2) {
    const sent = [], on = {}, x = el("canvas").getContext(), fx = new FX(), team = size === 2;
    const w = DG.newDodge(Array.from({ length: size }, (_, i) => ({ id: "p" + i, tm: i % 2, f: "shrimp" })), team);
    w.floor.length = 0; Object.assign(w.b.p0, { x: 400, y: 220, ball: 1 }); Object.assign(w.b.p1, { x: 600, y: 220, ball:0 });
    const bind = (k, f) => on[k] = f, v = dodge({ me: "p0", g: { map: 0, A: team }, fx, W: 844, H: 390, live: () => true,
      c: { S: {}, raw: id => "客" + table + id }, el: { getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture: noop },
      sess: { on: bind, live: m => sent.push(m) }, on: bind });
    const draw = () => { now += 1000 / 30; on.w({ k: "dodge", at: now, ...DG.snap(w) }); fx.step(D); v.step(x, D, 844, 390); };
    draw(); return { w, draw, sent, close: v.end, pointer: (type, pointerId, clientX, clientY) => on[type]({ type, pointerId, clientX, clientY, preventDefault: noop }) };
  }
  for (const touch of [false, true]) {
    const s = screen(0), key = code => keys.keydown({ code, type: "keydown", preventDefault: noop });
    if (touch) { s.pointer("pointerdown", 1, 90, 320); s.pointer("pointermove", 1, 150, 320); }
    else key("KeyD");
    s.pointer("pointerdown", 2, 781, 320); s.pointer("pointerup", 2, 781, 320); s.draw();
    ok(s.sent.some(m => m.k === "i" && m.x === 1) && s.sent.some(m => m.k === "f" && m.a === 0), "17 同格走丟 " + (touch ? "觸控" : "鍵盤")); s.close();
  }
  for (const legacy of [false, true]) {
    const s = screen(0); draws.length = 0;
    DG.input(s.w, "p0", { k: "f", a: 0 });
    if (legacy) DG.input(s.w, "p1", { k: "c", s: 1 });
    for (let i = 0; i < 22; i++) { DG.step(s.w, D); s.draw(); }
    for (const word of ["你 打中 客0p1","+1","客0p1 被你打中"])
    ok(draws.some(([t, x, y]) => t === word && Number.isFinite(x + y)), "19 跳字座標 " + word); s.close();
  }
  const visit = () => { for (let i = 1; i <= 30; i++) { const s = screen(i, 10); s.draw(); s.close(); draws.length = 0; } };
  visit(); const first = names; visit();
  ok(first >= 270 && names > first, "21 換桌重畫名字"); console.log("畫面回歸 6 17 19 21", bad === before ? "PASS" : "FAIL", "重畫", names - first);
}
// 一人一筆：冒牌看不到題目、抓錯和抓對的喝法、離開的人不會卡住
{ const { Table, freshState } = await import("../shared/engine.js"), mk = n => { const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "人" + i, [0, 0]); T.act("p0", "lob", "stroke"); T.act("p0", "start"); return T; }, sips = (T, i) => T.P(i).sips, all = (T, a, f) => { for (const i of [...T.S.g.ids]) T.act(i, a, f?.(i), T.S.g.r); }, paint = T => { let z = 0; while (T.S.g.ph === "draw" && z++ < 99) T.act(T.S.g.t, "ink", [[0, 9, 1, 1, 500, 500]], T.S.g.r); };
  for (const how of ["miss", "tie", "caught"]) { const T = mk(4), g0 = T.S.g, F = g0.fake; ok(T.viewFor(F).g.word === undefined && T.viewFor(F).g.me === 1 && T.viewFor("tv").g.word === undefined, "冒牌看到題目"); all(T, "seen"); ok(!T.act(T.S.g.ids[1], "ink", [[0, 9, 1, 1, 5, 5]], T.S.g.r) || !T.S.g.ink.length, "沒輪到也能畫"); paint(T); ok(T.S.g.ph === "vote" && T.S.g.ink.length === 4 && T.ids.every(p=>g0.ink.filter(s=>s[0]===g0.ids.indexOf(p)).length===1), "四個人各一筆");
    const o = T.S.g.ids.filter(i => i !== F); if (how === "tie") {
      for (let round=0;round<2;round++) {
        if (round) ok(T.S.g.ph==="vote" && T.S.g.runoff.length===2 && T.S.g.runoff.includes(F) && T.S.g.runoff.includes(o[0]),"只重投最高票兩人");
        T.act(o[0], "vote", F, T.S.g.r); T.act(o[1], "vote", F, T.S.g.r); T.act(o[2], "vote", o[0], T.S.g.r); T.act(F, "vote", o[0], T.S.g.r);
      }
    } else all(T, "vote", i => how === "miss" ? i === o[0] ? o[1] : o[0] : i === F ? o[0] : F);
    ok(T.S.g.ph === "end" && sips(T, F) === (how === "caught" ? 1 : 0) && o.every(i => sips(T, i) === (how === "miss" ? 1 : 0)), "一人一筆喝法 " + how); }
  { const T = mk(4); all(T, "seen"); T.ink = [{ p: [100, 100, 200, 200] }, { p: [300, 300] }]; T.S.g.due = 1; T.pump(); ok(T.S.g.i === 1 && T.S.g.ink.length === 1 && T.S.g.ink[0].slice(2).join() === "100,100,200,200,300,300" && !T.ink.length, "時間到沒送出的那一筆不見了"); T.S.g.due = 1; T.pump(); ok(T.S.g.i === 2 && T.S.g.ink.length === 1, "沒畫的人要跳過"); ok([5,6].every(n=>mk(n).S.g.n===1) && [7,8].every(n=>!mk(n).S.g), "五六人一圈，七八人禁開"); }
  { const T = mk(5); all(T, "seen"); const t = T.S.g.t; T.drop(t); ok(T.S.g.ph === "word" || T.S.g.t !== t, "輪到的人離開會卡住"); } }
// 差很多：直接比距離
{ const { Table, freshState } = await import("../shared/engine.js"), run = nums => { const T = new Table(freshState("room")); nums.forEach((_, i) => T.addPlayer("p" + i, "人" + i, [0, 0])); T.act("p0", "lob", "far"); T.act("p0", "start"); T.S.g.a = 100; ok(T.viewFor("p1").g.a === undefined && T.viewFor("p1").lq.length === 0, "答案外洩"); nums.forEach((n, i) => T.act("p" + i, "num", n, T.S.g.r)); ok(T.S.g.ph === "end", "交齊就結束"); return T.S.g.lose.join(); };
  ok(run([90,500,10]) === "p1", "最遠的喝"); ok(run([90,110,0,200]) === "p2,p3", "並列最遠"); ok(run([90,110,110]) === "", "全平免喝");
  const T = new Table(freshState("room")); for (let i = 0; i < 3; i++) T.addPlayer("p" + i, "人", [0, 0]); T.act("p0", "lob", "far"); T.act("p0", "start"); for (const x of [-1, 1.5, NaN, "5", 1e13, null]) T.act("p1", "num", x, T.S.g.r); ok(!("p1" in T.S.g.v), "亂填的數字被收下"); }
// 首頁要預先載的程式檔，要和真正用到的一樣，少一個就多等一趟
{ const { readFileSync: rd } = await import("node:fs"), { posix } = await import("node:path"), at = f => rd(new URL("../" + f, import.meta.url), "utf8"), seen = new Set(), go = f => { if (seen.has(f)) return; seen.add(f); for (const m of at(f).matchAll(/\bfrom\s*"(\.[^"]+)"/g)) go(posix.join(posix.dirname(f), m[1])); }; go("js/app.js");
  const pre = [...at("index.html").matchAll(/modulepreload" href="([^"]+)"/g)].map(m => m[1]), sw = at("sw.js");
  ok(pre.length === seen.size && pre.every(f => seen.has(f)), "首頁預載清單 " + [...seen].filter(f => !pre.includes(f)) + " / " + pre.filter(f => !seen.has(f)));
  ok(!seen.has("js/arcade.js"), "首頁不該等遊戲畫面"); ok([...seen].every(f => sw.includes(f)), "離線清單少檔"); }
// 弄丟檔案要自己補齊；寫到一半的東西重新整理還在；每種題庫都出完才重複
{ const { readFileSync: rd } = await import("node:fs"), at = f => rd(new URL("../" + f, import.meta.url), "utf8"), C = await import("../shared/content.js");
  ok(/x\.rel !== "modulepreload"/.test(at("index.html")) && /css\.addEventListener\("error", dress\)/.test(at("index.html")), "弄丟檔案不會自己補"); ok(/saveDraft\(dk, pack/.test(at("js/word.js")) && /useDraft\(c\)/.test(at("js/play.js")), "畫到一半重新整理會不見");
  for (const k in C.BANK) { const T = new Table(freshState("room")), L = C.BANK[k]; T.addPlayer("a", "a", [0, 0]); const S = new Set(L.map(() => JSON.stringify(T.draw(k, L)))); ok(S.size === L.length, k + " 還沒出完就重複"); } }
// 喝酒畫面每款都會用到，裡面的類別不能被某一款遊戲的樣式蓋到；地板兩側要融進背景
{ const { readFileSync: rd } = await import("node:fs"), css = rd(new URL("../css/app.css", import.meta.url), "utf8").replace(/\/\*.*?\*\//gs, ""), sel = [...css.matchAll(/([^{}]+)\{/g)].flatMap(m => m[1].split(",")).map(s => s.trim());
  ok(!sel.some(s => /^\.(who|n|ft|sip)(:|\s|$)/.test(s) && !/^\.sip/.test(s)), "有遊戲的樣式會漏到喝酒畫面 " + sel.filter(s => /^\.(who|n|ft)(:|\s|$)/.test(s))); ok(/smoothstep\(12\., 32\., length\(vFar\)\)/.test(rd(new URL("../js/models.js", import.meta.url), "utf8")), "橫向會看到地板盡頭"); }
// Safari 不理 backface-visibility：翻牌一定要自己換面，不然一開始就看到正面
{ const { readFileSync: rd } = await import("node:fs"), css = rd(new URL("../css/app.css", import.meta.url), "utf8"); ok(/\.gosa\{visibility:hidden\}/.test(css) && /\.gos\.open \.gosa\{visibility:visible\}/.test(css), "說誰壞話的牌沒有自己換面"); }
// 動畫不能撞名，後面的會蓋掉前面的
{ const { readFileSync: rd } = await import("node:fs"), k = [...rd(new URL("../css/app.css", import.meta.url), "utf8").matchAll(/@keyframes ([\w-]+)/g)].map(m => m[1]), d = k.filter((x, i) => k.indexOf(x) !== i); ok(!d.length, "動畫撞名 " + d); }
// 踩空電腦免喝，不能改罰真人。
{ const { Table, freshState } = await import("../shared/engine.js"), { GAMES } = await import("../shared/games.js");
  for (const [k, sc] of [["floor", [-2, 0, -3, -4]], ["splash", [1, 0, 2, 1]]]) { const T = new Table(freshState("solo")); for (let i = 0; i < 4; i++) T.addPlayer("p" + i, "人" + i, [0, 0], i > 0); T.act("p0", "lob", k); T.act("p0", "start"); const g = T.S.g;
    const r = T.S.players.map((p, i) => ({ id: p.id, tm: i, out: [2, 0, 3, 1][i], n: sc[i], k: 0 })); r.sc = sc; GAMES[k].over(T, g, r); const L = T.S.g.lose.join(); ok(!L && g.botLast && !T.S.sip && g.tab[g.tab.length-1].id === (k==="floor"?"p3":"p1"), k + " 電腦墊底卻算別人喝 " + L); } }
{ const fs = await import("node:fs"), D = new URL("../shared/", import.meta.url), R = [...fs.readFileSync(new URL("engine.js", D), "utf8").matchAll(/case "(\w+)":/g)].map(m => m[1]), hit = [];
  for (const f of fs.readdirSync(D)) if (f.endsWith(".js") && f !== "engine.js") for (const m of fs.readFileSync(new URL(f, D), "utf8").matchAll(/\ba === "(\w+)"/g)) if (R.includes(m[1])) hit.push(f + ":" + m[1]);
  ok(R.length > 10 && !hit.length, "遊戲動作撞到引擎保留的名稱 " + hit); }
{ // 呼叫到不存在的音效會靜靜地沒聲音，沒人會發現
  const fs = await import("node:fs"), D = new URL("../js/", import.meta.url), A = fs.readFileSync(new URL("audio.js", D), "utf8"), B = A.slice(A.indexOf("const S = {"), A.indexOf("\n};", A.indexOf("const S = {"))), H = [...B.matchAll(/(?:^|[ ,{])([a-z0-9]+)\([^()]*\) \{/gm)].map(m => m[1]).filter(k => k !== "for" && k !== "if"), no = [], two = H.filter((k, i) => H.indexOf(k) !== i);
  for (const f of fs.readdirSync(D)) { const s = fs.readFileSync(new URL(f, D), "utf8"); for (const m of s.matchAll(/sfx\([^()]*?\)/g)) for (const q of m[0].replace(/[=!]==? *"[^"]*"/g, "").matchAll(/"([a-z0-9]+)"/g)) if (!H.includes(q[1])) no.push(f + ":" + q[1]); for (const m of s.matchAll(/SND = \[.*?\](?=[,;] ?[A-Z]|;)/g)) for (const q of m[0].matchAll(/"([a-z0-9]+)"/g)) if (!H.includes(q[1])) no.push(f + ":" + q[1]); }
  ok(H.length > 50 && !no.length && !two.length, "沒有這個音效 " + no + " 重複 " + two); }
console.log(bad ? `有 ${bad} 項壞了` : `修過的 ${n} 項都還在`); process.exit(bad ? 1 : 0);

{
  const T=party("catch",3);
  T.act("p0","start"); GAMES.catch.tick(T,T.S.g);
  const g=T.S.g;
  T.now=()=>g.since+100;
  T.act("p0","score",[42,g.seed,"played",0],g.r);
  if(g.v.p0!==0)throw Error("還沒落下就能拿分");
}
