// 海龜湯：湯底不外洩、輪流問、三次不是喝一口、星星免喝、提示、猜對猜錯、時間暫停、湯主離開。用法：node test/soup.mjs
import assert from "node:assert"; import { Table, freshState } from "../shared/engine.js"; import { soup as G, TIME } from "../shared/soup.js"; import { SOUP } from "../shared/content.js";
const mk = (n, mode = "room") => { const T = new Table(freshState(mode)); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "人" + i, [0, 0]); T.act("p0", "lob", "soup"); assert(T.act("p0", "start")); return T; };
const all = T => [...T.S.players.map(p => p.id), "tv"], A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), sips = T => Object.fromEntries(T.S.players.map(p => [p.id, p.sips])), others = T => T.ids.filter(i => i !== T.S.g.t);
const serve = T => { A(T, T.S.g.t, "serve"); assert.equal(T.S.g.ph, "ask"); };
{ // 看湯底：只有湯主看得到，別人連湯面都還沒看到
  const T = mk(5), g = T.S.g, t = g.t; for (const v of all(T)) { const s = JSON.stringify(T.viewFor(v)); for (const x of [g.bt, g.f, ...g.H]) assert.equal(s.includes(x), v === t, "外洩 " + v); assert(v === t || !T.viewFor(v).lq?.length, "題號外洩"); }
  const f = g.f; A(T, others(T)[0], "swap"); assert.equal(g.f, f); A(T, t, "swap"); assert.notEqual(g.f, f); for (let i = 0; i < 9; i++) A(T, t, "swap"); assert.equal(g.sw, 5);
  A(T, others(T)[0], "serve"); assert.equal(g.ph, "read"); serve(T);
  for (const v of all(T)) { const s = JSON.stringify(T.viewFor(v)); assert(s.includes(g.f)); for (const x of [g.bt, ...g.H]) assert.equal(s.includes(x), v === t, "外洩 " + v); }
}
{ // 輪流問；只有湯主能答；三次不是喝一口；問到重點不用喝
  const T = mk(4), g = T.S.g, t = g.t; serve(T); const seen = []; for (let i = 0; i < 6; i++) { seen.push(g.w); A(T, t, "ans", 0); } assert.equal(new Set(seen).size, 3); assert(!seen.includes(t)); assert.deepEqual(seen.slice(0, 3), seen.slice(3));
  const n = g.L.length; A(T, others(T)[0], "ans", 1); A(T, t, "ans", 9); A(T, t, "ans", "x"); assert.equal(g.L.length, n);
  const old = g.r; T.act(t, "ans", 0, old); assert.equal(T.act(t, "ans", 0, old), false, "連按兩下算兩題");
  const w = g.w; let k = 0; while (k < 3) { if (g.w === w) { assert.equal(T.P(w).sips, 0); A(T, t, "ans", 1); k++; } else A(T, t, "ans", 2); } assert.equal(T.P(w).sips, 1); assert.equal(g.k[w], 0);
  const star = g.w; A(T, t, "ans", 3); assert(g.st.includes(star)); const z = g.w; A(T, t, "pass"); assert.notEqual(g.w, z);
  // 提示：湯主以外每人一口，只公布給過的
  const b = sips(T); A(T, others(T)[0], "hint"); assert.equal(g.n, 0); A(T, t, "hint"); const a = sips(T); for (const i of T.ids) assert.equal(a[i] - b[i], i === t ? 0 : 1); { const s = JSON.stringify(T.viewFor("tv")); assert(s.includes(g.H[0]) && !s.includes(g.H[1])); }
  A(T, t, "hint"); A(T, t, "hint"); const c = sips(T); A(T, t, "hint"); assert.equal(g.n, 3); assert.deepEqual(sips(T), c);
  // 猜：湯主不能猜；猜錯喝一口；差一點不用喝；猜的時候問答停下來
  A(T, t, "know"); assert.equal(g.ph, "ask"); const p = others(T).find(i => i !== star); g.endAt = T.now() + 100000; A(T, p, "know"); assert.equal(g.ph, "guess"); assert.equal(g.by, p); A(T, t, "ans", 0); assert.equal(g.ph, "guess"); A(T, p, "right"); assert.equal(g.ph, "guess", "自己不能說自己對");
  const d = sips(T); A(T, t, "wrong"); assert.equal(T.P(p).sips, d[p] + 1); assert.equal(g.ph, "ask"); assert(Math.abs(g.endAt - T.now() - 100000) < 1500, "猜的時候時間沒停");
  A(T, p, "know"); A(T, t, "near"); assert.equal(T.P(p).sips, d[p] + 1); A(T, p, "know"); A(T, p, "undo"); assert.equal(g.ph, "ask"); assert.equal(g.L.at(-1).a, "near");
  const e = sips(T), wins = T.P(p).wins; A(T, p, "know"); A(T, t, "right"); assert.equal(g.ph, "end"); const h = sips(T); for (const i of T.ids) assert.equal(h[i] - e[i], [t, p, star].includes(i) ? 0 : 1, "喝錯人 " + i); assert.equal(T.P(p).wins, wins + 1); assert.equal(g.ok, p);
  T.here.forEach(i => T.act(i, "next", null, g.r)); assert.equal(T.S.g.ph, "read"); assert.notEqual(T.S.g.t, t, "湯主沒換人"); assert.equal(T.S.g.L.length, 0);
}
{ // 時間到、放棄、湯主走了、輪到的人走了、猜的人走了
  let T = mk(4), g = T.S.g, t = g.t; g.due = 1; T.pump(); assert.equal(g.ph, "ask"); assert(g.endAt - T.now() > TIME * 1000 - 2000); g.due = 1; T.pump();
  assert.equal(g.ph, "ask"); assert(g.lastCall); assert.equal(g.n, 1);
  assert(!T.viewFor("tv").g.bt); assert.equal(T.viewFor("tv").g.H.length, 1);
  assert(T.S.players.every(p => !p.sips));
  g.due = 1; T.pump(); assert.equal(g.ph, "end"); assert.equal(g.ok, null); assert.equal(g.lose.length, 3); assert.equal(T.P(t).sips, 0);
  T = mk(4); g = T.S.g; serve(T); A(T, others(T)[0], "give"); assert.equal(g.ph, "ask"); A(T, g.t, "give"); assert.equal(g.ph, "end");
  T = mk(5); g = T.S.g; serve(T); const w = g.w; T.drop(w, true, true); assert.equal(g.ph, "ask"); assert(g.w && g.w !== w && T.on(g.w)); const p = others(T)[0]; A(T, p, "know"); T.drop(p, true, true); assert.equal(g.ph, "ask"); assert.equal(g.by, null);
  T = mk(5); g = T.S.g; serve(T); T.drop(g.t, true, true); assert.equal(T.S.g.ph, "end"); assert.equal(T.S.g.left, 1); assert(T.ids.every(i => !T.P(i).sips));
}
{ // 一支手機：湯主拿著手機，沒有時限，湯主選誰猜對
  const T = mk(4, "local"), g = T.S.g; assert.equal(g.due, 0); T.act("p0", "serve", null, g.r); assert.equal(g.ph, "ask"); assert.equal(g.due, 0); T.act("p0", "ans", 1, g.r); const p = others(T)[1]; T.act("p0", "solve", g.t, g.r); assert.equal(g.ph, "ask"); T.act("p0", "solve", p, g.r); assert.equal(g.ph, "end"); assert.equal(g.ok, p);
}
{ // 電腦玩家不當湯主
  for (let k = 0; k < 20; k++) { const T = new Table(freshState("room")); T.addPlayer("a", "甲", [0, 0]); T.addPlayer("b", "乙", [0, 0]); T.addPlayer("z", "機", [0, 0], true); T.act("a", "lob", "soup"); T.act("a", "start"); assert.notEqual(T.S.g.t, "z"); }
}
{ // 題庫：格式、長度、提示不能重複、湯面最後要問問題
  const len = s => [...s].length, T = new Set(), F = new Set(); for (const [n, f, b, ...h] of SOUP) { const m = "題目不對：" + n; assert(h.length === 3 && new Set(h).size === 3, m); assert(len(n) >= 2 && len(n) <= 6, m + " 標題"); assert(len(f) >= 24 && len(f) <= 62, m + " 湯面 " + len(f)); assert(len(b) >= 36 && len(b) <= 96, m + " 湯底 " + len(b)); assert(h.every(x => len(x) >= 6 && len(x) <= 24), m + " 提示"); assert(/？$/.test(f), m); assert(!T.has(n) && !F.has(f), m + " 重複"); T.add(n); F.add(f); }
  assert(SOUP.length >= 60);
}
console.log(`海龜湯沒問題，${SOUP.length} 碗`);
