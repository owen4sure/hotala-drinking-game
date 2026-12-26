// 喊菜：出單合理、難度剛好、人數不同也公平
import * as H from "../shared/shout.js";
const shuf = a => { a = [...a]; for (let i = a.length; i > 1;) { const j = Math.random() * i-- | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
let bad = 0; const no = (c, m) => { if (c) { bad++; console.log("✗", m); } };
if (new Set(H.ITEMS.map(q => q[1])).size !== H.ITEMS.length) no(1, "有兩樣東西同名");
const play = (teams, slow = 1, lazy = null, hard = 0) => {
  const ids = teams.flat(), pan = H.panels(ids, shuf); no(new Set(Object.values(pan).flat()).size !== Object.values(pan).flat().length, "檯子上有重複"); const w = H.newShout(teams, pan, hard); let own = 0, all = 0, seen = 0;
  while (!H.done(w)) { for (const i of ids) if (i !== lazy) H.bot(w, i, Math.random, Array.isArray(slow) ? slow[w.p[i].k] : slow); H.step(w, 1 / 30); for (const i of ids) { const o = w.p[i].o; if (o && o.n > seen) { seen = o.n; all++; own += o.q === i; const s = w.p[o.q].i.indexOf(o.i); no(s < 0 || w.p[o.q].k !== w.p[i].k, "單子指到別家廚房"); no(H.kinds(o.i) !== "b" && w.p[o.q].v[s] === o.v, "一出單就已經做好了"); no(!H.words(o.i, o.v)[0], "單子沒有字"); } } }
  return { ...H.result(w), own: own / all, t: w.t };
};
const T = n => Array.from({ length: n }, (_, i) => "p" + i), N = 160;
for (const n of [2, 3, 4, 6, 9, 12]) { const row = [.8, 1, 1.35, 1.8].map(s => { let ok = 0, sc = 0, own = 0; for (let k = 0; k < N; k++) { const r = play([T(n)], s); ok += r.win === 1; sc += r.sc[0]; own += r.own; } return [Math.round(ok / N * 100), Math.round(sc / N), Math.round(own / N * 100)]; }); console.log(n + " 人", "撐到打烊%/出幾道/自己做%", "手快", row[0].join("/"), "普通", row[1].join("/"), "慢", row[2].join("/"), "很慢", row[3].join("/")); no(row[0][0] < 85, n + " 人手快還會炸"); no(row[3][0] > 85, n + " 人很慢也不會輸"); const h = [.8, 1, 1.35].map(s => { let ok = 0; for (let k = 0; k < N; k++) ok += play([T(n)], s, null, 1).win === 1; return Math.round(ok / N * 100); }); console.log("　尖峰時段撐到打烊%", h.join("/")); no(h[0] < 70 || h[2] > 40, n + " 人尖峰難度不對"); }
for (const [a, b] of [[2, 2], [3, 3], [2, 3], [3, 5], [6, 6]]) { let A = 0, D = 0; for (let k = 0; k < 300; k++) { const r = play([T(a), T(a + b).slice(a)], 1.15); A += r.win === 0; D += r.win === 2; } const q = A / (300 - D); console.log(`${a} 對 ${b}`, "第一隊贏", Math.round(q * 100) + "%", "平手", D); no(q < .36 || q > .64, "分隊不公平"); }
{ let A = 0; for (let k = 0; k < 120; k++) A += play([T(3), T(6).slice(3)], [.8, 1.3]).win === 0; console.log("快的那隊贏", Math.round(A / 1.2) + "%"); no(A < 100, "快的那隊沒有優勢"); }
{ let L = 0; for (let k = 0; k < 100; k++) { const r = play([T(5)], 1, "p2"), m = Math.max(...Object.values(r.tab).map(q => q[1])); L += r.tab.p2[1] === m; } console.log("有人擺爛，抓得到他", L + "%"); no(L < 97, "擺爛的人沒被抓到"); }
{ const w = H.newShout([["a", "b"]], H.panels(["a", "b"], shuf)); for (const v of [[0, 9], [-1, 1], [99, 1], [0, NaN], ["x", 1], [1.5, 1]]) no(H.press(w, "a", ...v), "怪數字被收下"); no(H.press(w, "zz", 0, 1), "陌生人也能按"); H.tap(w, "a", 5); H.away(w, "b", true); for (let i = 0; i < 300; i++) H.step(w, 1 / 30); no(Object.values(w.p).some(p => p.o?.q === "b"), "斷線的人還被點名"); }
console.log(bad ? "有 " + bad + " 個問題" : "喊菜通過"); process.exit(bad ? 1 : 0);
