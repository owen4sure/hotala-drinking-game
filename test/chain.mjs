// 以訛傳訛：四種玩法的順序、誰看到什麼、缺交、三個人選仿畫、每人每本都碰到不同的本子
import { GAMES } from "../shared/games.js";
import { Table, freshState } from "../shared/engine.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗", m); } };
const I = k => [[k % 6, 9, 100 + k, 100, 500, 500]], run = (n, md, miss) => {
  const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", "chain"); T.act("p0", "opt", md); T.act("p0", "start");
  const seq = [], hold = {}; let k = 0; while (T.S.g.ph !== "show" && k++ < 12) { const g = T.S.g; seq.push(g.ph + (g.ph === "draw" && Array.isArray(T.viewFor(g.ids[0]).g.see[1]) ? "仿" : "") + Math.round((g.endAt - clock) / 1000));
    for (const p of g.ids) { const v = T.viewFor(p).g, b = g.ph === "write" ? p : null; if (v.see) { ok(v.see[1].length || md !== 3 || g.ph === "guess", "仿畫看到空白"); ok(!v.books && v.see[0] !== p, `${n} 人玩法 ${md}：看到自己上一手的東西`); } const at = (g.ids.indexOf(p) - g.i + g.n * n) % n; ok(!(hold[p] ||= new Set()).has(at), `${n} 人玩法 ${md}：同一本碰兩次`); hold[p].add(at); }
    const r = g.r; for (const p of g.ids) if (p !== miss) T.act(p, g.ph === "draw" ? "ink" : "text", g.ph === "draw" ? I(g.ids.indexOf(p) + g.i * 10) : p + "寫的" + g.i, r); if (miss) { clock += 90000; T.pump(); } }
  ok(T.S.g.ph === "show", "走不到翻本子 " + T.S.g.ph); const B = T.S.g.books; for (const b of B) { ok(b.length === T.S.g.n && typeof b[0][1] === "string" && typeof b.at(-1)[1] === "string", "每本頭尾都要是字"); if (md === 3 && n >= 4) ok(b.slice(1, -1).every(x => Array.isArray(x[1]) && (x[1].length || x[0] === miss)), "仿畫中間都要有圖"); }
  ok(!GAMES.chain.book(T.S.g, T.S.g.r, 0), "不能偷翻後面");
  while (T.S.g.ph !== "end" && k++ < 200) { clock += 60000; T.pump(); } ok(T.S.g.ph === "end", "結束不了"); const g = T.S.g;
  ok(!T.viewFor("p0").g.books && !GAMES.chain.book(g, g.r + 1, 0), "不廣播、不跨局");
  B.forEach((book,i) => ok(GAMES.chain.book(g,g.r,i)?.pages === book, "跳頁仍能取回整本"));
  return seq.join(" "); };
const is = (a, b) => ok(a === b, `順序 ${a}，應該 ${b}`);
is(run(4, 0), "write45 draw80 guess45"); is(run(5, 0), "write45 draw80 guess45 draw80 guess45"); is(run(5, 1), "write45 draw80 guess45 draw80 guess45"); is(run(5, 2), "write20 draw20 guess20 draw20 guess20"); is(run(4, 3), "write45 draw80 draw仿66 guess45"); is(run(6, 3), "write45 draw80 draw仿66 draw仿66 draw仿66 guess45"); is(run(3, 3), "write45 draw80 guess45"); is(run(9, 3), "write45 draw80 draw仿66 draw仿66 draw仿66 guess45");
for (const md of [0, 1, 2, 3]) for (const n of [3, 4, 5, 7, 12]) run(n, md, "p1");
console.log(bad ? `以訛傳訛：${bad} 個問題` : "以訛傳訛 ok"); process.exit(bad ? 1 : 0);
