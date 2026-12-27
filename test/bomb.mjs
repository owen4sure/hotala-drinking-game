// 定時炸彈：傳遞、亂入的規矩、反方向、不算退回、不洩漏什麼時候爆
import { Table, freshState } from "../shared/engine.js"; import { TWIST } from "../shared/content.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗", m); } };
ok(new Set(TWIST).size === TWIST.length && TWIST.every(t => [...t].length <= 14), "規矩重複或太長");
const mk = (n, o = 0, mode = "room") => { const T = new Table(freshState(mode)); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", "bomb"); T.act("p0", "opt", o); T.act("p0", "start"); return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), seen = new Set();
for (const n of [2, 3, 5, 12]) for (const o of [0, 1, 2]) for (let z = 0; z < 25; z++) {
  const T = mk(n, o); ok(T.S.g.ph === "set", "開頭"); A(T, "p0", "light"); const due = T.S.g.due; let k = 0, last = -9, flips = 0;
  while (T.S.g.ph === "run" && k++ < 200) { const g = T.S.g, t = g.t, d = g.dir, L = T.ids, v = T.viewFor(t).g; ok(v.due === undefined && v.nx === undefined, "洩漏引信或下一次亂入"); const other = L.find(i => i !== t); A(T, other, "pass", t); ok(T.S.g.t === t, "不是你的炸彈不能丟"); const x = L[(L.indexOf(t) + 2) % n]; A(T, t, "pass", x); const h = T.S.g; ok(h.t !== t && T.on(h.t), "要傳給別人"); ok(h.due === due, "傳了引信不能變"); if (o < 2 || n < 3) ok(h.t === L[(L.indexOf(t) + h.dir + n) % n], "順序"); if (h.dir !== d) { flips++; ok(h.tw.k === "rev" && n > 2 && o !== 2, "什麼時候反方向"); } if (h.tw && h.tn === h.n) { ok(h.n - last >= 3, "亂入太密"); last = h.n; seen.add(h.tw.k); } if (h.tw) ok(h.n - h.tn < (h.tw.k === "say" ? 3 : 1), "規矩拖太久"); clock += 900; T.pump(); }
  ok(T.S.g.ph === "end" && T.S.g.lose.length === 1, "會爆");
}
ok(["say", "rev", "swap"].every(k => seen.has(k)), "三種亂入都要出現過");
for (const [n, need] of [[3, 2], [4, 2], [5, 3], [6, 3], [12, 6]]) { const T = mk(n); A(T, "p0", "light"); const t = T.S.g.t; A(T, t, "pass"); const due = T.S.g.due, O = T.ids.filter(i => i !== t); ok(T.viewFor(t).g.nq === need, `${n} 人要幾個不算 ` + T.viewFor(t).g.nq); A(T, t, "no"); A(T, O[0], "no"); A(T, O[0], "no"); ok(T.S.g.nv.length === 1, "自己不能投、不能重複投"); for (let i = 1; i < need - 1; i++) A(T, O[i], "no"); ok(T.S.g.t !== t, "還沒過半"); A(T, O[need - 1], "no"); ok(T.S.g.t === t && T.S.g.back && T.S.g.due === due && !T.S.g.last, "過半就退回"); O.forEach(i => A(T, i, "no")); ok(T.S.g.t === t, "退回後不能再喊"); A(T, t, "pass"); ok(!T.S.g.back && T.S.g.t !== t, "再說一個就能傳"); clock += 7000; if (T.S.g.ph === "run") { const w = T.S.g.t; O.forEach(i => A(T, i, "no")); ok(T.S.g.t === w, "過太久不能喊"); } }
{ const T = mk(2); A(T, "p0", "light"); const t = T.S.g.t; A(T, t, "pass"); A(T, T.S.g.t, "no"); ok(T.S.g.t !== t, "兩個人不能喊不算"); }
{ const T = mk(4); A(T, "p0", "light"); const t = T.S.g.t; A(T, t, "pass"); const h = T.S.g.t; T.drop(h, false); clock += 100; T.pump(); ok(T.S.g.ph === "run" && T.on(T.S.g.t), "拿著的人斷線要換人"); }
{ const T = mk(4, 0); T.S.mode = "local"; A(T, "p0", "light"); for (let i = 0; i < 6; i++) { const t = T.S.g.t; A(T, "p1", "pass"); ok(T.S.g.t !== t, "一支手機誰按都能傳"); } }
console.log(bad ? `定時炸彈：${bad} 個問題` : "定時炸彈 ok"); process.exit(bad ? 1 : 0);
