// 貼額頭：配對公平、點頭偵測、詞不外洩、兩支手機同時按、犯規、離席、分隊、一支手機
import { pairs, rounds, nod, sky, FOUL } from "../shared/brow.js"; import { Table, freshState } from "../shared/engine.js"; import { BROW } from "../shared/content.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗", m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + " " + JSON.stringify(a));
for (let n = 2; n <= 12; n++) { const L = pairs(Array.from({ length: n }, (_, i) => i)), s = new Set(L.flatMap(x => [x.t, ...x.by])); ok(s.size === n && L.every(x => !x.by.includes(x.t)), n + " 人配對"); ok(L.length <= 6, n + " 人太多輪"); if (n <= 5) ok(new Set(L.map(x => x.t)).size === n, "每人猜一次"); }
{ const R = rounds(["a", "b", "c"], ["x", "y"]); ok(R.filter(r => "abc".includes(r.t)).length === R.length / 2, "兩隊猜一樣多次"); ok(R.every(r => !r.by.includes(r.t) && r.by.length), "隊友演"); }
// 手機的姿勢：橫拿貼額頭（左橫、右橫）、直拿，低頭和仰頭都要認得；拿起來的過程不能誤判
const near = (a, b) => Math.abs(a - b) < .02;
ok(near(sky(0, -90)[0], 1) && near(sky(0, 90)[0], -1) && near(sky(90, 0)[1], 1) && near(sky(0, 0)[2], 1), "天空方向");
const run = L => { const D = nod(), out = []; let t = 0; for (const [z, ms] of L) for (const e = t + ms; t < e; t += 16) { const v = D(z, t); if (v) out.push(v); } return out; };
eq(run([[1, 500], [.1, 600], [-.8, 300], [0, 500], [-.7, 300], [0, 500], [.8, 300], [.1, 500]]), [1, 1, -1], "點頭點頭仰頭"); eq(run([[1, 800], [.7, 400]]), [], "還平放在桌上不算"); eq(run([[0, 500], [-.8, 3000]]), [1], "一直低著頭只算一次"); eq(run([[0, 500], [-.8, 40], [0, 400]]), [], "晃一下不算"); for (const m of [-.2, 0, .15, .35]) eq(run([[m, 1500], [m - .62, 250], [m, 500], [m - .62, 250], [m, 500], [m + .62, 250], [m, 400]]), [1, 1, -1], "貼的角度偏 " + m);
eq(run([[.2, 500], [-.15, 400], [.5, 400], [.2, 400]]), [], "講話時頭小幅晃動不算");
{ const D = nod(); let t = 0, n = 0; for (let i = 0; i < 4000; i++) { t += 16; const g = -80 + Math.sin(i / 7) * 9, b = 5 + Math.sin(i / 11) * 8; if (D(sky(b, g)[2], t)) n++; } eq(n, 0, "自然晃動一分鐘不誤判"); }
{ const D = nod(), L = []; let t = 0; const go = (b, g, ms) => { for (const e = t + ms; t < e; t += 16) { const v = D(sky(b, g)[2], t); if (v) L.push(v); } }; go(0, -88, 500); go(180, 50, 300); go(0, -88, 500); go(0, -45, 300); eq(L, [1, -1], "橫拿超過九十度，角度翻面也認得"); }
const mk = (n, mode = "room", o = 0) => { const T = new Table(freshState(mode)); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", "brow"); T.act("p0", "opt", o); T.act("p0", "start"); return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), go = (T, ms) => { clock += ms; T.pump(); }, G = (T, p) => T.viewFor(p).g;
{ const T = mk(4), g = () => T.S.g, t = g().t, by = g().by[0], w = T.ids.filter(i => i !== t && i !== by); ok(g().ph === "ready" && g().ops.length === 4, "開局"); A(T, by, "cat", g().ops[0]); ok(g().ph === "ready", "只有猜的人能選"); A(T, t, "cat", 99); ok(g().ph === "ready", "亂選"); A(T, t, "cat", g().ops[1]); ok(g().ph === "count", "倒數"); go(T, 5001); ok(g().ph === "play" && g().q.length === 3, "開始");
  ok(!G(T, "tv").q.length && !JSON.stringify(G(T, "tv")).includes(g().q[0]), "大螢幕看不到詞"); eq(G(T, by).q, g().q.slice(0, 1), "搭檔只看得到現在的詞"); eq(G(T, t).q.length, 3, "猜的人先拿到後面的詞，換詞不用等網路"); ok(!T.viewFor(w[0]).lq.length, "抽題紀錄不外洩");
  A(T, w[0], "mark", [0, 1]); ok(!g().hit.length, "旁邊的人不能按"); A(T, t, "mark", [0, 1]); A(T, by, "mark", [0, 1]); eq(g().hit, [1], "兩支手機同時按只算一次"); clock += 300; A(T, by, "mark", [1, 1]); eq(g().hit, [1], "換人按要隔久一點"); clock += 700; A(T, by, "mark", [1, 0]); eq(g().hit, [1, 0], "搭檔也能按"); clock += 1000;
  A(T, w[0], "foul", 2); A(T, w[0], "foul", 2); eq(g().hit, [1, 0, 2], "犯規只算一次"); A(T, by, "foul", 3); eq(g().hit.length, 3, "演的人不能吹自己"); for (let i = 3; i < 8; i++) A(T, w[0], "foul", i); eq(g().hit.length, 2 + FOUL, "犯規次數有限"); for (const x of [null, [], ["0", 1], { 0: 4 }, 5]) A(T, t, "mark", x); eq(g().hit.length, 2 + FOUL, "亂傳");
  go(T, 45400); ok(g().ph === "recap" && g().n === 1, "時間到"); A(T, w[0], "fix", 1); eq(g().hit[1], 0, "旁邊的人不能改"); A(T, t, "fix", 1); A(T, t, "fix", 99); A(T, by, "fix", 0); A(T, by, "fix", 0); ok(g().n === 2 && G(T, "tv").fx[1] === t, "誤判可以改，全桌看得到"); { const q = G(T, "tv").q.length; A(T, by, "more"); eq([g().got[t], g().got[by], g().got[w[0]][1]], [[2, 1], [2, 1], 0], "猜的演的一起拿分"); ok(q === 2 + FOUL + 1, "結束就公布"); } let n = 0; while (g().ph !== "end" && n++ < 40) go(T, 60000); ok(g().ph === "end" && g().log.length === 4 && g().tab.length === 4, "沒人按也會結束"); ok(g().lose.length && g().lose.every(i => i !== t), "最低的喝"); }
{ const T = mk(6, "room", 1), g = () => T.S.g; ok(g().A && g().L.length === 6 && g().len === 60, "分隊"); const s = g().A.includes(g().t) ? 0 : 1; ok(g().by.length === 2, "隊友一起演"); A(T, g().t, "cat", g().ops[0]); go(T, 5001); A(T, g().t, "mark", [0, 1]); let n = 0; while (g().ph !== "end" && n++ < 60) go(T, 61000); eq(g().winner, s, "多的那隊贏"); eq([...g().lose].sort(), [...(s ? g().A : g().B)].sort(), "輸的整隊喝"); }
for (const n of [2, 3, 5, 7]) for (const who of ["t", "by"]) { const T = mk(n), g = () => T.S.g; A(T, g().t, "cat", g().ops[0]); go(T, 5001); const z = who === "t" ? g().t : g().by[0]; T.drop(z, false, true); let k = 0; while (T.S.g && g().ph !== "end" && k++ < 60) { ok(T.on(g().t) || g().ph === "recap" || g().ph === "play", "輪到不在的人"); ok(!g().by.includes(g().t), "自己演給自己猜"); go(T, 61000); } ok(!T.S.g || g().ph === "end", n + " 人走一個就卡住"); }
{ const T = mk(3, "local"), g = () => T.S.g; let n = 0; ok(!g().due, "一支手機等人按才開始"); while (g().ph !== "end" && n++ < 20) { if (g().ph === "ready") A(T, "p0", "cat", g().ops[0]); else if (g().ph === "play") { A(T, "p0", "mark", [0, 1]); go(T, 61000); } else if (g().ph === "recap") A(T, "p0", "more"); else go(T, 5001); } ok(g().ph === "end" && !g().lose.length, "一支手機玩完，一樣多就沒人喝"); }
{ const T = mk(2), g = () => T.S.g, a = g().t; A(T, a, "cat", g().ops[0]); go(T, 5001); A(T, a, "mark", [0, 1]); let n = 0; while (g().ph !== "end" && n++ < 20) go(T, 61000); ok(g().lose.length === 1 && g().lose[0] !== a, "兩個人只算自己猜的"); }
// 每輪都等到自動選題和回顧結束，不靠玩家跳過壓低秒數。
for (const mode of [0, 1]) {
  const T = mk(10, "room", mode), start = clock, seen = [];
  for (let step = 0; step < 60 && T.S.g.ph !== "end"; step++) {
    const g = T.S.g;
    if (g.ph === "play") {
      seen.push(g.t);
      ok(!g.by.includes(g.t) && g.by.length > 0, "大桌每輪都有搭檔");
      ok(!G(T, "tv").q.length && G(T, g.by[0]).q.length === 1, "大桌大螢幕不出題，搭檔只見當題");
      A(T, g.by[0], "mark", [0, 1]);
    }
    go(T, T.dueAt() - clock);
  }
  eq(seen.sort(), [...T.ids].sort(), "十人各猜一次");
  ok(T.S.g.ph === "end" && clock - start < 265000, "十人自動換手四分半內結束");
  ok(T.ids.every(i => !T.P(i).sips), "全桌同分不喝");
}
console.log(bad ? `貼額頭：${bad} 個問題` : `貼額頭 ok：${BROW.length} 類 ${BROW.flatMap(b => b[1]).length} 個詞`); process.exit(bad ? 1 : 0);
