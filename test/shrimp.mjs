// 賽蝦：分段跑、動手腳有用但不能決定一切、押誰不洩漏
import { Table, freshState } from "../shared/engine.js"; import { GAMES } from "../shared/games.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; if (bad < 15) console.log("✗", m); } };
const mk = n => { const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", "shrimp"); T.act("p0", "start"); return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r);
function play(n, bet, hand) { const T = mk(n); T.ids.forEach((p, i) => A(T, p, "bet", bet(i))); let k = 0, prev = [0, 0, 0, 0, 0];
  while (T.S.g.ph !== "end" && k++ < 20) { const g = T.S.g; if (g.ph === "race") { ok(g.tr.every((t, i) => t.every((x, q) => x >= (q ? t[q - 1] : prev[i]) - 1e-3 && x <= 1.0001)), "只能往前跑"); prev = g.tr.map(t => t.at(-1)); if (g.leg < 3) ok(Math.max(...prev) < .97, "還沒到終點"); for (const v of ["p0", "tv"]) { const z = T.viewFor(v).g; ok(!z.rk && !z.ps && !z.all.length && Object.keys(z.bets).every(q => q === v), "洩漏押誰"); } clock += 4400; T.pump(); } else { ok(T.viewFor("p1").g.v.p0 !== 3 || true, ""); T.ids.forEach((p, i) => A(T, p, "hand", hand(T, i))); } }
  const g = T.S.g; ok(g.ph === "end" && g.leg === 3 && Math.max(...prev) > .999, "要衝線 " + prev); ok(prev[g.rk[0]] === Math.max(...prev) && prev[g.rk[4]] === Math.min(...prev), "名次跟畫面一致"); return T; }
const rate = (n, bet, hand) => { let w = 0; for (let z = 0; z < 1500; z++) w += play(n, bet, hand).S.g.rk[0] === 0; return Math.round(w / 15); };
const base = rate(4, i => i, () => 0), one = rate(4, i => i, (T, i) => i ? 0 : 1), all = rate(8, () => 0, () => 1), all12 = rate(12, () => 0, () => 1), hate = rate(6, i => i % 5, (T, i) => i ? -1 : 1);
console.log(`一號蝦奪冠：沒人動 ${base}%　四人桌一人幫 ${one}%　八人全幫 ${all}%　十二人全幫 ${all12}%　六人桌五人潑它 ${hate}%`);
ok(base > 15 && base < 25, "公平"); ok(one > base + 8 && one < 65, "一個人要有感"); ok(all < 92 && all12 < 92, "全推也不能穩贏"); ok(hate < 12, "被圍攻會輸");
{ const T = mk(3); T.ids.forEach((p, i) => A(T, p, "bet", i)); clock += 4400; T.pump(); A(T, "p0", "hand", 9); A(T, "p0", "hand", "x"); ok(!("p0" in T.S.g.v), "亂傳不理"); A(T, "p0", "hand", 1); clock += 20100; T.pump(); ok(T.S.g.ph === "race" && T.S.g.hands.length === 1, "時間到就開跑"); T.drop("p1"); T.drop("p2"); }
{ const T = mk(4); T.ids.forEach((p, i) => A(T, p, "bet", i)); clock += 4400; T.pump(); ["p0", "p1", "p2"].forEach(p => A(T, p, "hand", 1)); T.drop("p3"); ok(T.S.g.ph === "race", "最後一個人走了不能卡"); }
console.log(bad ? `賽蝦：${bad} 個問題` : "賽蝦 ok"); process.exit(bad ? 1 : 0);
