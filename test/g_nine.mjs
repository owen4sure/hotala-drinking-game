// 九疊牌：發牌、判定、記帳、離線、收尾與畫面。
// 用法：node test/g_nine.mjs          規則測試
//       node test/g_nine.mjs sim 500  模擬 2／4／10 人各 500 局
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";

let now = 1.8e12;
Date.now = () => now;
const N = GAMES.nine, IDS = "abcdefghij".split("");
const mk = (n, mode = "room", bots = 0) => {
  const T = new Table(freshState(mode));
  for (let i = 0; i < n; i++) T.addPlayer(IDS[i], "玩家" + IDS[i], [0, 0]);
  T.S.host = "a";
  for (let i = n - bots; i < n; i++) T.P(IDS[i]).bot = 1;
  assert(T.act("a", "lob", "nine")); assert(T.act("a", "start"));
  assert.equal(T.S.g.ph, "pick");
  return T;
};
const act = (T, a, x, p = T.S.g.t) => T.act(p, a, x, T.S.g.r);
const due = T => { now = Math.max(now, T.dueAt()); T.pump(); };
const cards = g => [...(g.deck || []), ...g.piles.flatMap(z => z.c)];
const full = g => { const L = cards(g); assert.equal(L.length, 52); assert.equal(new Set(L).size, 52); };
// 指定每疊最上面的牌和接下來翻的牌，整副仍是 52 張不重複。card 可寫點數 1 到 13。
function rig(g, tops, next) {
  const pool = Array.from({ length: 52 }, (_, i) => i);
  const take = v => { const at = pool.findIndex(c => c % 13 === v - 1); assert(at >= 0, "同點只有四張"); return pool.splice(at, 1)[0]; };
  const a = tops.map(take), b = next.map(take);
  g.piles = a.map(c => ({ c: [c], out: 0 }));
  g.deck = [...pool, ...b.reverse()];
  full(g);
}
const seven = [7, 7, 7, 8, 2, 3, 4, 5, 6];
const board = g => JSON.stringify([g.piles, g.deck.length, g.t, g.ph]);

if (process.argv[2] === "sim") { simulate(+process.argv[3] || 500); process.exit(); }

{ // 發牌
  const T = mk(4), g = T.S.g;
  full(g); assert.equal(g.piles.length, 9); assert.equal(g.deck.length, 43);
  assert(g.piles.every(z => z.c.length === 1 && !z.out));
  const v = T.viewFor("b").g; assert(!v.deck && v.left === 43, "公牌順序不能送到手機");
}
{ // 只選一疊直接翻，A 最小、K 最大
  for (const [top, next, dir, ok] of [[7, 8, "up", 1], [7, 6, "down", 1], [7, 6, "up", 0], [7, 8, "down", 0], [7, 7, "up", 0], [7, 7, "down", 0], [1, 13, "up", 1], [13, 1, "down", 1], [1, 13, "down", 0]]) {
    const T = mk(3), g = T.S.g, p = g.t; rig(g, [top, 2, 3, 4, 5, 6, 8, 9, 10], [next]);
    assert(act(T, "flip", [[0, dir]])); full(g);
    assert.equal(g.ph, "flip"); assert.equal(g.last.ok, !!ok, `${top} 翻 ${next} 猜 ${dir}`);
    assert.equal(g.piles[0].c.length, 2); assert.equal(g.piles[0].out, ok ? 0 : 1);
    assert.equal(T.P(p).sips, ok ? 0 : 1);
    assert.equal(g.due - now, ok ? 900 : 2000, "翻錯停兩秒");
    due(T); assert.equal(g.ph, "pick"); assert.notEqual(g.t, p, "換下一位");
  }
}
{ // 口數等於翻牌前張數，滿八口、連局都不減量，局中可以記好幾次
  const T = mk(2), g = T.S.g, p = g.t; T.P(p).sips = 9; T.S.historyBook = { ...(T.S.historyBook || {}), chain: { [p]: 2 } };
  rig(g, [7, 7, 2, 3, 4, 5, 6, 9, 10], [1, 2]);
  const spare = g.deck.splice(0, 6); g.piles[0].c.unshift(...spare.slice(0, 4)); g.piles[1].c.unshift(...spare.slice(4)); full(g);
  assert(act(T, "flip", [[0, "up"], [1, "up"]]));
  assert.equal(g.piles[0].out, 5); assert.equal(T.P(p).sips, 14); assert.equal(g.last.sip, 5);
  assert(T.S.sip.paid && T.S.sip.n === 5 && !T.P(p).du.length, "當場記帳，不用再按");
  due(T); assert.equal(g.piles[1].out, 3); assert.equal(T.P(p).sips, 17); assert.equal(g.sum[p], 8);
}
{ // 收掉的、重複的、格式不對的都不收
  const T = mk(3), g = T.S.g; rig(g, [7, 7, 2, 3, 4, 5, 6, 9, 10], [1]);
  act(T, "flip", [[0, "up"]]); due(T);
  const was = board(g);
  for (const x of [[[0, "up"]], [[1, "up"], [0, "down"]], [[1, "up"], [1, "down"]], [[9, "up"]], [[-1, "up"]], [[1, "x"]], [[1, null]], [[1.5, "up"]], [], null, "up", [[1]], [1], Array(10).fill([1, "up"])]) act(T, "flip", x);
  act(T, "flip", [[1, "up"]], g.ids.find(i => i !== g.t));
  assert.equal(board(g), was);
  act(T, "sel", [[0, null]]); assert.deepEqual(g.sel, []);
}
{ // 多疊依序結算：照點的順序，一張一張翻，錯了也繼續
  const T = mk(4), g = T.S.g, p = g.t; rig(g, seven, [9, 1, 7, 13]);
  assert(act(T, "flip", [[3, "up"], [0, "up"], [2, "down"], [4, "up"]]));
  const seen = [];
  while (g.ph === "flip") { full(g); assert.equal(g.t, p); seen.push([g.last.i, g.last.card % 13 + 1, g.last.ok]); due(T); }
  assert.deepEqual(seen, [[3, 9, true], [0, 1, false], [2, 7, false], [4, 13, true]]);
  assert.equal(T.P(p).sips, 2); assert.notEqual(g.t, p);
}
{ // 九疊一次全選，全錯就直接收桌
  const T = mk(2), g = T.S.g, p = g.t; rig(g, [1, 1, 1, 1, 2, 2, 2, 2, 3], [5, 5, 5, 5, 6, 6, 6, 6, 8]);
  assert(act(T, "flip", g.piles.map((_, i) => [i, "down"])));
  for (let i = 0; i < 20 && g.ph !== "end"; i++) due(T);
  assert.equal(g.ph, "end"); assert.equal(T.P(p).sips, 9); assert.deepEqual(g.lose, [p]); assert.deepEqual(g.ns, { [p]: 9 });
  assert.equal(T.P(g.ids.find(i => i !== p)).wins, 1); assert.equal(T.P(p).wins, 0);
}
{ // 旁觀的人看得到正在選哪疊、猜大還是小
  const T = mk(3), g = T.S.g, other = g.ids.find(i => i !== g.t), r = g.r;
  act(T, "sel", [[2, "up"], [5, null]]);
  const v = T.viewFor(other).g; assert.deepEqual(v.sel, [[2, "up"], [5, null]]); assert.equal(v.t, g.t);
  assert.equal(g.r, r, "選牌不能重設倒數");
}
{ // 十二秒沒選：張數最少的一疊；已經猜好的照翻
  const T = mk(3), g = T.S.g; act(T, "sel", [[1, null]]); act(T, "sel", []);
  g.piles.forEach((z, i) => { if (i !== 6) z.c.push(...g.deck.splice(0, 1)); }); full(g);
  assert.equal(g.due - now, 12000); due(T);
  assert.equal(g.last.i, 6); assert(g.last.auto);
  while (g.ph !== "pick") due(T);
  act(T, "sel", [[1, "up"], [2, null]]); if (g.piles[1].out || g.piles[2].out) assert.fail("測試前提");
  due(T); assert.equal(g.last.i, 1); assert.equal(g.last.dir, "up"); assert(!g.last.auto); assert.equal(g.q.length, 0);
}
{ // 最後一秒的選擇收得到：倒數歸零後 0.9 秒內送到都算，之後不收
  for (const [late, ok] of [[-1, 1], [0, 1], [899, 1], [900, 0]]) {
    const T = mk(3), g = T.S.g; T.slack = 900; T.travel = 1000; const p = g.t;
    act(T, "sel", []); rig(g, [7, 7, 2, 3, 4, 5, 6, 9, 10], [9]);
    now = g.endAt + late; T.act(p, "flip", [[1, "up"]], g.r);
    assert.equal(g.ph, "flip"); assert.equal(g.last.auto, !ok, "晚 " + late);
    if (ok) assert.equal(g.last.i, 1);
  }
}
{ // 離線、離席都跳過
  const T = mk(4), g = T.S.g; act(T, "sel", []);
  const p = g.t; T.drop(p, true, true); assert.equal(g.ph, "pick"); assert.notEqual(g.t, p);
  const seen = new Set();
  for (let i = 0; i < 12 && g.ph !== "end"; i++) { if (g.ph === "pick") { seen.add(g.t); act(T, "sel", []); } due(T); }
  assert(!seen.has(p) && seen.size === 3, "離席的人不再輪到");
  const U = mk(4), h = U.S.g; act(U, "sel", []); const q = h.t, nx = U.next(q, h.ids); U.lost(nx);
  rig(h, seven, [9]); act(U, "flip", [[0, "up"]]); due(U); assert.notEqual(h.t, nx, "斷線的人先跳過");
  // 翻到一半離席，剩下的疊不再替他翻
  const V = mk(4), k = V.S.g; const m = k.t; rig(k, seven, [9, 9]);
  act(V, "flip", [[0, "up"], [1, "up"]]); V.drop(m, true, true); due(V);
  assert.equal(k.ph, "pick"); assert.equal(k.piles[1].c.length, 1); assert.notEqual(k.t, m);
}
{ // 只剩一人：已喝的口數留在結算
  const T = mk(2), g = T.S.g, p = g.t, o = g.ids.find(i => i !== p); rig(g, [7, 7, 2, 3, 4, 5, 6, 9, 10], [1]);
  act(T, "flip", [[0, "up"]]); T.drop(o, true, true); for (let i = 0; i < 5 && g.ph !== "end"; i++) due(T);
  assert.equal(g.ph, "end"); assert(g.forfeit); assert.deepEqual(g.sum, { [p]: 1, [o]: 1 }); assert.equal(T.P(o).sips, 1);
  const U = mk(4), h = U.S.g, q = h.t; rig(h, seven, [1]); h.piles[0].c.unshift(...h.deck.splice(0, 3));
  act(U, "flip", [[0, "up"]]); assert.equal(U.P(q).sips, 4);
  for (const i of h.ids.filter(i => i !== q)) U.lost(i);
  for (let i = 0; i < 5 && h.ph !== "end"; i++) due(U);
  assert.equal(h.ph, "end"); assert(h.partial); assert.deepEqual(h.ns, { [q]: 4 }); assert.equal(h.n, 4); assert.equal(U.P(q).sips, 4);
}
{ // 公牌用完就結束，沒翻到的疊不算
  const T = mk(2), g = T.S.g; rig(g, seven, [9]);
  g.piles[8].c.unshift(...g.deck.splice(0, 42)); assert.equal(g.deck.length, 1); full(g);
  act(T, "flip", [[0, "up"], [1, "up"]]); due(T);
  assert.equal(g.ph, "end"); assert.equal(g.left, 0); assert.equal(g.piles[1].c.length, 1); assert.deepEqual(g.lose, []); assert(!g.deck);
}
{ // 整桌都沒碰手機：不記口數，三分鐘內收桌
  const T = mk(4), at = now; for (let i = 0; i < 99 && T.S.g.ph !== "end"; i++) due(T);
  assert.equal(T.S.g.void, "idle"); assert(now - at <= 180000); assert(T.S.players.every(p => !p.sips));
}
{ // 結算排序、下一局換人先
  const T = mk(3), g = T.S.g; T.moved(); Object.assign(g.sum, { a: 2, b: 5, c: 0 }); g.piles.forEach(z => z.out = 1); g.ph = "flip"; g.due = now;
  T.pump(); assert.deepEqual(g.lose, ["b", "a"]); assert.equal(g.n, 5); assert.equal(T.P("c").wins, 1);
}
{ // 一支手機輪流玩：2 到 10 人都能開，沒有倒數，不會卡
  for (const n of [2, 5, 10]) {
    const T = mk(n, "local"), g = T.S.g; now += 60000; T.pump(); assert.equal(g.ph, "pick"); assert(!g.endAt);
    for (let i = 0; i < 300 && g.ph !== "end"; i++) g.ph === "pick" ? act(T, "flip", [[N.alive(g)[0], "up"]]) : due(T);
    assert.equal(g.ph, "end"); assert.deepEqual(g.ids.map(i => T.P(i).sips), g.ids.map(i => g.sum[i]));
  }
  const T = new Table(freshState("room")); for (let i = 0; i < 11; i++) T.addPlayer("p" + i, "玩" + i, [0, 0]); assert(!T.can("nine"), "最多十人");
}
{ // 電腦：選離七最遠的疊、往機率大的方向，1 到 2 秒出手
  const T = mk(4, "solo", 3), g = T.S.g; g.t = "b"; let far = 0;
  rig(g, [7, 7, 8, 6, 9, 5, 8, 6, 13], [3]);
  for (let i = 0; i < 400; i++) { const [a, [[k, d]], ms] = N.bot(T, g, "b"); assert.equal(a, "flip"); assert(ms >= 1000 && ms <= 2000); if (k === 8) { far++; assert.equal(d, "down"); } }
  assert(far > 260 && far < 390, "多數時候選最遠的 " + far);
}
await views();
console.log("PASS 九疊牌：發牌守恆、同點算錯、口數、收掉的疊、多疊順序、最後一秒、離線、公牌用完、輪流玩、電腦、畫面");

// 用假的 DOM 把畫面跑一遍，只驗內容和按鍵，不驗排版。
async function views() {
  const noop = () => {};
  Object.assign(globalThis, { addEventListener: noop, getComputedStyle: () => ({ getPropertyValue: () => "" }), window: {}, location: { hostname: "localhost", search: "" },
    document: { documentElement: { classList: { contains: () => false } }, createElement: () => ({ style: {}, getContext: () => null }) } });
  const { VIEW, RoundSummary } = await import("../js/play.js");
  const { h, render, options } = await import("../vendor/preact.js").then(m => m, () => ({}));
  assert(VIEW.nine && RoundSummary);
  const src = (await import("node:fs")).readFileSync(new URL("../js/play.js", import.meta.url), "utf8");
  const body = src.slice(src.indexOf("function NinePiles"), src.indexOf("function wholeSide"));
  const head = src.slice(src.indexOf("const nineOrder"), src.indexOf("function NinePiles"));
  // 換掉 hook，直接呼叫元件，讀回文字和按鍵。
  const { html } = await import("../vendor/preact.js");
  let state;
  const make = new Function("html", "useLeft", "useState", "useEffect", "PaperCard", "Next", "sfx", head + body + "return {NinePiles,nineTitle}");
  const { NinePiles, nineTitle } = make(html, () => 9, v => [state ??= v, f => { state = typeof f === "function" ? f(state) : f; }], noop, "card", "next", noop);
  const T = mk(3), g = T.S.g, long = "八個字的名字喔喔"; T.P(g.t).name = long; const me = g.t;
  const draw = who => {
    const S = T.viewFor(who), out = { text: "", buttons: [] };
    const c = { S, g: S.g, me: who, sess: { screen: false, now: () => now }, P: i => T.P(i), raw: i => T.P(i).name, act: (a, x) => T.act(who, a, x, T.S.g.r) };
    const walk = v => { if (Array.isArray(v)) return v.forEach(walk); if (typeof v === "string" || typeof v === "number") { out.text += v; return; } if (!v?.props) return; if (v.type === "button") out.buttons.push(v.props); walk(v.props.children); };
    walk(NinePiles({ c })); return out;
  };
  const name = i => T.P(i).name, watcher = g.ids.find(i => i !== me);
  rig(g, [7, 7, 2, 3, 4, 5, 6, 9, 10], [1]);
  assert(draw(watcher).text.includes("輪到 " + long));
  let v = draw(me); assert(v.text.includes("輪到你") && v.text.includes("公牌 43 張"));
  assert.equal(v.buttons.length, 11); assert(v.buttons[9].disabled && v.buttons[10].disabled, "還沒選疊不能猜");
  assert(draw(watcher).buttons.slice(0, 9).every(b => b.disabled), "沒輪到不能點");
  state = undefined; v = draw(me); v.buttons[0].onClick(); // 第一下
  assert.deepEqual(g.sel, [[0, null]]); v = draw(me); assert(v.text.includes("下一張比 7 大還是小？"));
  const mineState = state; state = undefined; assert(draw(watcher).text.includes(long + "選了 1 疊")); state = mineState;
  v.buttons[9].onClick(); // 第二下就翻
  assert.equal(g.ph, "flip"); assert(!g.last.ok);
  state = undefined; assert(draw(watcher).text.includes(long + "喝 1 口"));
  due(T); // 換人，兩疊要按翻牌
  const p2 = g.t; state = undefined; draw(p2).buttons[1].onClick(); draw(p2).buttons[2].onClick(); v = draw(p2);
  assert.equal(v.buttons.length, 12); assert(v.buttons[11].disabled);
  v.buttons[9].onClick(); v = draw(p2); assert.equal(g.ph, "pick"); v.buttons[10].onClick();
  assert.deepEqual(g.sel, [[1, "up"], [2, "down"]]); v = draw(p2); assert(v.text.includes("猜好 2 疊了")); assert(!v.buttons[11].disabled); v.buttons[11].onClick(); assert.equal(g.ph, "flip");
  for (let i = 0; i < 400 && g.ph !== "end"; i++) due(T);
  assert.equal(g.ph, "end"); state = undefined;
  const e = draw(watcher).text, sums = [...e.slice(e.lastIndexOf("就喝幾口")).matchAll(/(\d+) 口/g)].map(m => +m[1]);
  assert(g.ids.every(i => e.includes(name(i)))); assert.deepEqual(sums.slice(-3), Object.values(g.sum).sort((a, b) => b - a), "喝最多的排最前面");
  assert(nineTitle({ g, raw: name }).includes("喝最多，"));
}

// 真人選牌抓 4 到 8 秒，兩成機率一次選兩到三疊；電腦照 bot。
function simulate(rounds) {
  const rnd = n => Math.floor(Math.random() * n), rows = [];
  for (const n of [2, 4, 10]) for (const kind of ["真人", "電腦"]) {
    let ms = 0, sum = 0, max = 0, most = 0, stuck = 0, turns = 0, left = 0, long = 0;
    for (let k = 0; k < rounds; k++) {
      const T = mk(n, "room"), g = T.S.g, at = now; T.moved();
      let step = 0;
      for (; step < 1000 && g.ph !== "end"; step++) {
        if (g.ph !== "pick") { due(T); continue; }
        turns++;
        const first = N.bot(T, g, g.t), list = first[1];
        if (kind === "真人" && !rnd(5)) for (const i of T.shuf(N.alive(g)).slice(0, 1 + rnd(2))) if (i !== list[0][0]) { const v = g.piles[i].c.at(-1) % 13 + 1; list.push([i, v < 7 ? "up" : "down"]); }
        now += kind === "真人" ? 4000 + rnd(4000) : first[2];
        assert(act(T, "flip", list));
      }
      if (g.ph !== "end") { stuck++; continue; }
      const s = Object.values(g.sum); assert.deepEqual(g.ids.map(i => T.P(i).sips), g.ids.map(i => g.sum[i]));
      ms += now - at; long = Math.max(long, now - at); sum += s.reduce((a, b) => a + b, 0) / n; max = Math.max(max, ...s); most += Math.max(...s); left += g.left === 0;
    }
    rows.push({ 人數: n, 出手: kind, 平均分鐘: +(ms / rounds / 60000).toFixed(2), 最長分鐘: +(long / 60000).toFixed(2), 平均手數: +(turns / rounds).toFixed(1), 每人平均口: +(sum / rounds).toFixed(2), 每局最多那人平均口: +(most / rounds).toFixed(2), 單局最多口: max, 公牌用完局: left, 卡住: stuck });
  }
  console.table(rows);
}
