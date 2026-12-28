// 修過的問題不能再回來：亂送的訊息、離席的人、時間到之後的子彈、倒數中離席、滑酒杯斷線
import { Table, freshState } from "../shared/engine.js"; import { GAMES } from "../shared/games.js"; import { Live } from "../shared/live.js";
import * as G from "../shared/gun.js"; import * as A from "../shared/arena.js"; import { Crowd } from "../js/sync.js";
let bad = 0, n = 0; const ok = (v, t) => { n++; if (!v) { bad++; console.log("不對：", t); } }, D = 1 / 30;
{
  const tag = await import("../shared/tag.js"), seat = await import("../shared/seat.js");
  const players = [{ id: "a" }, { id: "b" }];
  for (const [x, y, sit] of [[51, 0, true], [53, 0, false], [0, 42, true], [0, 44, false]]) {
    const w = seat.newSeat(players, false);
    w.ph = "sit"; w.st = [{ i: 1, x: 750, y: 750, z: 0 }];
    Object.assign(w.b.a, { x: 750 + x, y: 750 + y });
    seat.step(w, D); ok(!!w.b.a.sit === sit, "入座提示圈 " + x + "/" + y);
  }
  for (const [x, y, hit] of [[0, 71, false], [0, 59, true], [73, 0, true], [75, 0, false], [50, 46, false], [50, 43, true]]) {
    for (const game of [tag, seat]) {
      const w = (game.newTag || game.newSeat)(players, false);
      Object.assign(w.b.a, { x: 750, y: 750, hold: 1, hit: .2 });
      Object.assign(w.b.b, { x: 750 + x, y: 750 + y });
      if (game === tag) w.bombs.push({ id: "a", left: 5, T: 5 });
      game.step(w, D);
      ok(!!(w.b.a.pass || w.b.a.bonk) === hit, (game === tag ? "傳鞭炮" : "撞人") + "腳圈 " + x + "/" + y);
    }
  }
}
const party = (k, m = 4) => { const T = new Table(freshState("room")); for (let i = 0; i < m; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.act("p0", "lob", k); return T; };
const gun = (o, tm = [0, 1]) => G.newGun(tm.map((t, i) => ({ id: "p" + i, f: "shrimp", tm: t })), { md: 0, n: 2, map: 0, rnd: () => .4, ...o });
{ const w = gun({}), L = new Live({ S: { players: [] } }, () => {}, () => {}); L.kind = "gun"; L.w = w;
  for (const v of [1e308, -1e308, NaN, Infinity, null, "3", {}, [], { toString: 1 }]) for (const k of ["i", "f", "n"]) L.msg("p0", { k, x: v, y: v, n: v, a: v, d: v, s: v, l: v }); L.msg("p0", null); L.msg("p0", 5); L.msg("p0", { k: "i", x: 1e308, y: 1e308 });
  for (let i = 0; i < 60; i++) G.step(w, D); ok(!JSON.stringify(G.snap(w)).includes("null") && Number.isFinite(w.b.p0.x), "亂送的數字弄壞位置");
  w.shots = []; w.b.p0.g = 1; w.b.p0.am = 5; w.b.p0.ft = 0; w.b.p0.down = 0; L.msg("p0", { k: "f", a: 1e17, s: 5 }); ok(new Set(w.shots.map(s => Math.atan2(s.vy, s.vx).toFixed(3))).size === w.shots.length && w.shots.length > 3, "散彈的散射被消掉"); }
{ const w = gun({ md: 1 }), [x, y] = G.zoneAt(w); Object.assign(w.b.p0, { x, y }); G.away(w, "p0", true, 9); for (let i = 0; i < 90; i++) G.step(w, D); ok(w.sc[0] === 0 && w.b.p0.down > 0, "離席的人還在佔圈"); G.away(w, "p0", false, D); for (let i = 0; i < 45; i++) G.step(w, D); ok(w.b.p0.down === 0, "回來沒有復活"); }
{ const w = gun({}); Object.assign(w.b.p0, { x: 600, y: 420, safe: 0 }); Object.assign(w.b.p1, { x: 850, y: 420, safe: 0, hp: 1 }); w.left = .08; for (let i = 0; i < 3; i++) { if (!i) G.fire(w, "p0", 0, 1); G.step(w, D); } for (let i = 0; i < 40; i++) G.step(w, D); ok(w.b.p0.k === 0, "時間到之後的子彈還算數"); }
{ const T = party("gun"); T.act("p0", "start"); ok(T.S.g.ph === "ready", "沒進分隊頁"); T.act("p1", "go", 0, T.S.g.r); ok(T.S.g.ph === "ready", "不是房主也能開打"); T.act("p0", "go", 0, T.S.g.r); ok(T.S.g.ph === "count", "房主不能開打"); T.drop("p3", true, true); GAMES.gun.tick(T, T.S.g); const g = T.S.g, all = [...g.order, ...Object.keys(g.cpu)], c = [0, 1].map(i => all.filter(p => g.tms[p] === i).length); ok(g.ph === "play" && c[0] === c[1] && all.every(p => g.fs[p]) && !g.order.includes("p3") && g.goal === G.goalOf(g.md, 2, all.length), "倒數中離席，人數沒補平"); }
{ const T = party("slide", 3); T.act("p0", "start"); const g = T.S.g; g.cups = [{ id: "p1", x: 0, y: 700 }]; g.t = "p0"; const p = T.P("p1"); p.on = 0; GAMES.slide.gone(T, g, "p1"); ok(g.cups.length === 1, "斷線的人杯子不見"); }
{ const run = safe => { A.use(0); const w = A.newWorld(["a", "b", "c"].map(id => ({ id, f: "wok" })), 0, 0); Object.assign(w.b.a, { x: 750, y: 250, safe: 0 }); for (const i of ["b", "c"]) Object.assign(w.b[i], { x: 830, y: 250, safe: 0 }); w.b.b.safe = safe; w.b.c.safe = safe ? 0 : 5; A.fire(w, "a", 0, 0, 1, false, 0); for (let i = 0; i < 12; i++) A.step(w, D); return Math.round(100 - w.b[safe ? "c" : "b"].hp); }; ok(run(5) === run(0) && run(0) > 5, "無敵的人吃掉鍋鏟力道 " + run(5) + "/" + run(0)); }
{ const c = new Crowd(); let x = 600, r; for (let i = 0; i < 90; i++) { const o = x; x = Math.max(296, x - 250 / 15); r = c.at("a", [0, o, 0], [0, x, 0], 1, 1 / 15); } ok(Math.abs(r[0] - 296) < 1, "掉幀後位置一直偏 " + r[0]); }
{ const T = party("catch", 3); T.act("p0", "start"); GAMES.catch.tick(T, T.S.g); const g = T.S.g; T.hint = { p1: [g.seed, 17], p2: [g.seed + 1, 99] }; g.v.p0 = 20; GAMES.catch.tick(T, g); ok(g.v.p1 === 17 && g.v.p2 === 0 && g.v.p0 === 20, "手機睡著，分數變零"); }
const live = Object.keys(GAMES).filter(k => GAMES[k].live), noop = () => {};
function count(k, mode, md = 0) {
  const T = party(k);
  if (mode) {
    T.act("p0", "cup", ["new"]);
    T.ids.forEach((id, i) => T.act("p0", "side", [id, i % 2]));
    for (const x of [["ready"], ["mode", mode], ["game", k], ["go"]]) T.act("p0", "cup", x);
  } else { T.act("p0", "opt", 0); T.act("p0", "start"); }
  if (k === "gun") T.act("p0", "md", md, T.S.g.r);
  if (T.S.g.ph === "ready") T.act("p0", "go", null, T.S.g.r);
  return T;
}
function start(T) {
  const L = new Live(T, noop, noop);
  if (T.S.g) { T.now = () => T.S.g.due; T.pump(); delete T.now; L.sync(); clearInterval(L.tm); }
  return L;
}
for (const k of live) {
  for (const mode of k === "shout" ? ["team"] : ["team", "duel"]) for (const lost of [true, false]) {
    const T = count(k, mode), C = T.S.cup;
    for (const id of mode === "duel" ? [C.pair[1]] : ["p1", "p3"]) lost ? T.lost(id) : T.drop(id, true, true);
    const L = start(T);
    ok(!L.w && C.ph === "pick" && !C.log.length && !C.pt.some(Boolean) && !Object.keys(C.mvp).length, "8 空隊退選 " + [k, mode, lost]);
  }
  {
    const T = count(k); T.ids.slice(1).forEach(i => T.lost(i));
    ok(!start(T).w && !T.S.g, "7 倒數只剩一人 " + k);
  }
  if (!["tank", "dodge", "gun", "splash", "race2", "floor"].includes(k)) {
    const T = count(k, "team"), g = T.S.g;
    T.drop("p3", false, true); start(T); T.addPlayer("p3", "回座");
    ok(!g.order?.includes("p3") && !g.B.includes("p3"), "18 回座觀眾 " + k);
  }
  for (const empty of [false, true]) {
    const T = count(k, "team"), g = T.S.g, L = start(T);
    T.addPlayer("late", "觀眾");
    if (empty) for (const id of g.order || [...g.A, ...g.B]) T.lost(id);
    const rows = [...g.A, ...g.B].map(id => ({ id, tm: +g.B.includes(id), cap: 1, pt: 1, n: 1, k: 1 }));
    L.done(k === "tug" ? { pos: -1, taps: {} } : k === "shout" ? { win: 0, sc: [2, 0], miss: [0, 0], tab: {} } : Object.assign(rows, { sc: [2, 0], kt: [0, 0] }));
    ok(g.ph === "end" && !T.P("late").rounds && T.P("p0").rounds === +!empty && (empty ? !T.S.cnt[k] && !T.S.cup.log.length && !T.S.players.some(p => p.rounds || p.wins || p.sips) : T.S.cnt[k] === 1), "18 " + (empty ? "全斷作廢 " : "觀眾零場 ") + k);
  }
}
for (const opt of [0, 2]) {
  const T = party("dodge", 2); T.act("p0", "opt", opt); T.act("p0", "start"); T.drop("p1", true, true);
  ok(!start(T).w && !T.S.g && !T.P("p0").wins, "7 躲避球離席 " + opt);
}
for (const k of live) for (const md of k === "gun" ? [0, 1, 2] : [0]) {
  const T = count(k, "team", md), g = T.S.g, L = start(T), w = L.w;
  for (const id of g.B) T.drop(id, true, true);
  if (["tank", "gun", "splash", "race2", "floor"].includes(k)) {
    if (k === "gun") { w.sc = [3, md === 1 ? 3 : 0]; w.b.p0.k = 1; w.left = .01; }
    for (let i = 0; i < 120 && L.w; i++) { L.last = Date.now() - 100; L.loop(); }
  } else {
    const rows = [...g.A, ...g.B].map(id => ({ id, tm: +g.B.includes(id), cap: +g.A.includes(id), pt: +g.A.includes(id), k: 0 }));
    L.done(k === "tug" ? { pos: -10, taps: {} } : k === "shout" ? { win: 0, sc: [2, 0], miss: [0, 0], tab: {} } : Object.assign(rows, { sc: [2, 0] }));
  }
  ok(g.ph === "end" && g.cup?.w === 0 && T.S.cup.pt.join() === "2,0" && !g.lose.length && T.P("p0").wins === 1, "9 裁判勝方 " + k + md);
}
for (const k of ["gun", "tank"]) {
  const T = count(k, "duel"), g = T.S.g, L = start(T); L.w.left = .01;
  for (let i = 0; i < 30 && L.w; i++) { L.last = Date.now() - 100; L.loop(); }
  ok(g.ph === "end" && g.cup?.w === null && !g.lose.length, "9 同分 " + k);
}
{
  const T = count("dodge"), L = start(T), g = T.S.g;
  T.ids.forEach(i => T.lost(i));
  for (let i = 0; i < 100 && L.w; i++) { L.last = Date.now() - 100; L.loop(); }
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
    w.b.p0.nd = 0; on.w({ k: "gun", at: now, ...G.snap(w) }); draw();
    pointer("pointerdown", 760, 300); pointer("pointerup", 760, 250); pointer("lostpointercapture"); draw();
    ok(shots().length === 1 && Math.abs(shots()[0].a + Math.PI / 2) < .03, "點射要照放開的方向開一槍");
    now += 200; draw(); pointer("pointerdown", 760, 300); pointer("pointercancel"); draw();
    ok(shots().length === 1, "取消射擊或放開後不能補射");
    for (const type of ["keydown", "keyup"]) keys[type]({ type, code: "Space", preventDefault: noop });
    draw(); ok(shots().length === 2, "空白鍵點射");
    pointer("pointerdown", 648, 330); pointer("pointerup", 603, 330);
    ok(sent.some(m => m.k === "n" && m.d === 235 && Math.abs(m.a - Math.PI) < .001), "手榴彈要照放開的位置丟");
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
      sess: { on: bind, live: m => sent.push(m) }, on: bind });
    on.w({ k: "race2", r: 1, at: now, ...R.snap(R.fromGame(g)) });
    const move = (type, clientX, clientY = 322) => on[type]({ pointerId: 1, clientX, clientY, preventDefault: noop });
    const turn = () => { now += 40; view.step(x, D, 844, 390); return sent.at(-1)?.x; };
    move("pointerdown", 52); move("pointermove", 58);
    ok(turn() === -1, "左轉輕滑不能變右轉");
    move("pointermove", 127); ok(turn() === 1, "滑到右鍵能右轉");
    move("pointercancel", 127); ok(turn() === 0, "取消轉向");
    move("pointerdown", 300, 110); move("pointermove", 325, 110);
    const x1 = turn(); ok(x1 > 0 && x1 < 1, "自由拖曳仍可微調方向");
    view.end();
  }
  for (const [kind, back] of [["tank", 84], ["splash", 15], ["floor", 10]]) {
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
    move("pointermove", 240 - back); draw();
    ok(sent.at(-1)?.x === -1, kind + " 拉回後滿速往左");
    move("pointerup", 240 - back); draw(); ok(sent.at(-1)?.x === 0, kind + " 放開停步");
    view.end();
  }
  const wait = () => new Promise(r => setTimeout(r, 130));
  for (const k of live) {
    const T = count(k), root = el("root"), sess = { mode: "room", on: () => noop, now: Date.now, live: noop };
    T.addPlayer("late", "新手"); down = 0;
    const draw = () => { const S = T.viewFor("late"); render(h(Arcade, { kind: k, key: S.g.seed, c: { S, g: S.g, me: "late", sess, P: i => T.P(i), pic: noop, raw: i => i } }), root); };
    draw(); await wait(); ok(!down, "6 倒數觀戰 " + k);
    start(T); draw(); await wait();
    const plays = ["gun", "tank", "dodge", "splash", "race2", "floor"].includes(k);
    // 電腦忙的時候觸控會晚一點才掛上，多等一下；真的漏掉的話等再久也不會有
    let late = 0; while (plays && !down && late < 12) { await wait(); late++; } if (late && process.env.LATE) console.log("晚掛上", k, late, down);
    ok(down === +plays && T.S.g.order?.includes("late") === plays, "6 開場觸控 " + k); render(null, root);
  }
  function screen(table, size = 2) {
    const sent = [], on = {}, x = el("canvas").getContext(), fx = new FX(), team = size === 2;
    const w = DG.newDodge(Array.from({ length: size }, (_, i) => ({ id: "p" + i, tm: i % 2, f: "shrimp" })), team);
    w.floor.length = 0; Object.assign(w.b.p0, { x: 400, y: 220, ball: 1 }); Object.assign(w.b.p1, { x: 600, y: 220 });
    const bind = (k, f) => on[k] = f, v = dodge({ me: "p0", g: { map: 0, A: team }, fx, W: 844, H: 390, live: () => true,
      c: { S: {}, raw: id => "客" + table + id }, el: { getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture: noop },
      sess: { on: bind, live: m => sent.push(m) }, on: bind });
    const draw = () => { now += 1000 / 30; on.w({ k: "dodge", at: now, ...DG.snap(w) }); fx.step(D); v.step(x, D, 844, 390); };
    draw(); return { w, draw, sent, close: v.end, pointer: (type, pointerId, clientX, clientY) => on[type]({ type, pointerId, clientX, clientY, preventDefault: noop }) };
  }
  for (const touch of [false, true]) {
    const s = screen(0), key = code => keys.keydown({ code, type: "keydown", preventDefault: noop });
    if (touch) { s.pointer("pointerdown", 1, 90, 320); s.pointer("pointermove", 1, 150, 320); s.pointer("pointerdown", 2, 781, 218); }
    else { key("KeyD"); key("Space"); }
    ok(s.sent.find(m => m.k === "d")?.a === 0, "17 同格翻滾 " + (touch ? "觸控" : "鍵盤")); s.close();
  }
  for (const caught of [false, true]) {
    const s = screen(0); draws.length = 0;
    if (caught) DG.input(s.w, "p1", { k: "c" }); DG.input(s.w, "p0", { k: "f", a: 0 });
    for (let i = 0; i < 22; i++) { DG.step(s.w, D); s.draw(); }
    const word = caught ? "接殺！" : "出局！";
    ok(draws.some(([t, x, y]) => t === word && Number.isFinite(x + y)), "19 跳字座標 " + word); s.close();
  }
  const visit = () => { for (let i = 1; i <= 30; i++) { const s = screen(i, 10); s.draw(); s.close(); draws.length = 0; } };
  visit(); const first = names; visit();
  ok(first >= 270 && names > first, "21 換桌重畫名字"); console.log("畫面回歸 6 17 19 21", bad === before ? "PASS" : "FAIL", "重畫", names - first);
}
// 一人一筆：冒牌看不到題目、抓錯和抓對的喝法、離開的人不會卡住
{ const { Table, freshState } = await import("../shared/engine.js"), mk = n => { const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "人" + i, [0, 0]); T.act("p0", "lob", "stroke"); T.act("p0", "start"); return T; }, sips = (T, i) => T.P(i).sips, all = (T, a, f) => { for (const i of [...T.S.g.ids]) T.act(i, a, f?.(i), T.S.g.r); }, paint = T => { let z = 0; while (T.S.g.ph === "draw" && z++ < 99) T.act(T.S.g.t, "ink", [[0, 9, 1, 1, 500, 500]], T.S.g.r); };
  for (const how of ["miss", "tie", "caught", "guess"]) { const T = mk(4), g0 = T.S.g, F = g0.fake; ok(T.viewFor(F).g.word === undefined && T.viewFor(F).g.me === 1 && T.viewFor("tv").g.word === undefined, "冒牌看到題目"); all(T, "seen"); ok(!T.act(T.S.g.ids[1], "ink", [[0, 9, 1, 1, 5, 5]], T.S.g.r) || !T.S.g.ink.length, "沒輪到也能畫"); paint(T); ok(T.S.g.ph === "vote" && T.S.g.ink.length === 12, "四個人要畫三輪");
    const o = T.S.g.ids.filter(i => i !== F); if (how === "tie") { T.act(o[0], "vote", F, T.S.g.r); T.act(o[1], "vote", F, T.S.g.r); T.act(o[2], "vote", o[0], T.S.g.r); T.act(F, "vote", o[0], T.S.g.r); } else all(T, "vote", i => how === "miss" ? i === o[0] ? o[1] : o[0] : i === F ? o[0] : F);
    if (how === "caught" || how === "guess") { const g = T.S.g; ok(g.ph === "guess" && T.viewFor(F).g.word === undefined, "猜題時洩漏"); T.act(F, "word", g.opt.findIndex(w => (w === g.word) === (how === "guess")), g.r); }
    ok(T.S.g.ph === "end" && sips(T, F) === (how === "caught" ? 2 : 0) && o.every(i => sips(T, i) === (how === "caught" ? 0 : 1)), "一人一筆喝法 " + how); }
  { const T = mk(4); all(T, "seen"); T.ink = [{ p: [100, 100, 200, 200] }, { p: [300, 300] }]; T.S.g.due = 1; T.pump(); ok(T.S.g.i === 1 && T.S.g.ink.length === 1 && T.S.g.ink[0].slice(2).join() === "100,100,200,200,300,300" && !T.ink.length, "時間到沒送出的那一筆不見了"); T.S.g.due = 1; T.pump(); ok(T.S.g.i === 2 && T.S.g.ink.length === 1, "沒畫的人要跳過"); ok(mk(7).S.g.n === 1 && mk(6).S.g.n === 2, "人多只畫一輪"); }
  { const T = mk(5); all(T, "seen"); const t = T.S.g.t; T.drop(t); ok(T.S.g.ph === "word" || T.S.g.t !== t, "輪到的人離開會卡住"); } }
// 差很多：押中最準的安全，剩下最離譜的喝；答案先藏好
{ const { Table, freshState } = await import("../shared/engine.js"), run = (nums, bets) => { const T = new Table(freshState("room")); nums.forEach((_, i) => T.addPlayer("p" + i, "人" + i, [0, 0])); T.act("p0", "lob", "far"); T.act("p0", "start"); T.S.g.a = 100; ok(T.viewFor("p1").g.a === undefined && T.viewFor("p1").lq.length === 0, "答案外洩"); nums.forEach((n, i) => T.act("p" + i, "num", n, T.S.g.r)); ok(T.S.g.ph === "bet", "沒進到押注"); bets.forEach((n, i) => T.act("p" + i, "bet", n, T.S.g.r)); ok(T.S.g.ph === "end", "押完沒結束"); return T.S.g.lose.join(); };
  ok(run([90, 500, 10], [90, 90, 90]) === "", "全押中不該有人喝"); ok(run([90, 500, 10], [10, 90, 10]) === "p2", "押中的人要安全"); ok(run([90, 500, 10], [10, 10, 10]) === "p1", "最離譜的沒喝"); ok(run([90, 110, 0, 200], [110, 0, 0, 0]) === "p2,p3", "一樣離譜要一起喝");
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
// 坐在桌邊的電腦玩家每一款都一樣要喝，練習時不會什麼都算到自己頭上
{ const { Table, freshState } = await import("../shared/engine.js"), { GAMES } = await import("../shared/games.js");
  for (const [k, sc] of [["floor", [0, 2, 1, 0]], ["splash", [1, 0, 2, 1]]]) { const T = new Table(freshState("solo")); for (let i = 0; i < 4; i++) T.addPlayer("p" + i, "人" + i, [0, 0], i > 0); T.act("p0", "lob", k); T.act("p0", "start"); const g = T.S.g;
    const r = T.S.players.map((p, i) => ({ id: p.id, tm: i, out: [2, 0, 3, 1][i], n: sc[i], k: 0 })); r.sc = sc; GAMES[k].over(T, g, r); const L = T.S.g.lose.join(); ok(L === (k === "floor" ? "p3" : "p1"), k + " 電腦墊底卻算別人喝 " + L); } }
{ const fs = await import("node:fs"), D = new URL("../shared/", import.meta.url), R = [...fs.readFileSync(new URL("engine.js", D), "utf8").matchAll(/case "(\w+)":/g)].map(m => m[1]), hit = [];
  for (const f of fs.readdirSync(D)) if (f.endsWith(".js") && f !== "engine.js") for (const m of fs.readFileSync(new URL(f, D), "utf8").matchAll(/\ba === "(\w+)"/g)) if (R.includes(m[1])) hit.push(f + ":" + m[1]);
  ok(R.length > 10 && !hit.length, "遊戲動作撞到引擎保留的名稱 " + hit); }
{ // 呼叫到不存在的音效會靜靜地沒聲音，沒人會發現
  const fs = await import("node:fs"), D = new URL("../js/", import.meta.url), A = fs.readFileSync(new URL("audio.js", D), "utf8"), B = A.slice(A.indexOf("const S = {"), A.indexOf("\n};", A.indexOf("const S = {"))), H = [...B.matchAll(/(?:^|[ ,{])([a-z0-9]+)\([^()]*\) \{/gm)].map(m => m[1]).filter(k => k !== "for" && k !== "if"), no = [], two = H.filter((k, i) => H.indexOf(k) !== i);
  for (const f of fs.readdirSync(D)) { const s = fs.readFileSync(new URL(f, D), "utf8"); for (const m of s.matchAll(/sfx\([^()]*?\)/g)) for (const q of m[0].replace(/[=!]==? *"[^"]*"/g, "").matchAll(/"([a-z0-9]+)"/g)) if (!H.includes(q[1])) no.push(f + ":" + q[1]); for (const m of s.matchAll(/SND = \[.*?\](?=[,;] ?[A-Z]|;)/g)) for (const q of m[0].matchAll(/"([a-z0-9]+)"/g)) if (!H.includes(q[1])) no.push(f + ":" + q[1]); }
  ok(H.length > 50 && !no.length && !two.length, "沒有這個音效 " + no + " 重複 " + two); }
console.log(bad ? `有 ${bad} 項壞了` : `修過的 ${n} 項都還在`); process.exit(bad ? 1 : 0);
