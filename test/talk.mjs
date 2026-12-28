// 知己拍胸脯、心電感應猜左右、深聊追問
import { Table, freshState } from "../shared/engine.js"; import { GAMES } from "../shared/games.js"; import { FOLLOW } from "../shared/talk.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; if (bad < 15) console.log("✗", m); } };
const mk = (n, k, mode = "room") => { const T = new Table(freshState(mode)); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", k); T.act("p0", "start"); T.S.g.t = "p0"; return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), sips = T => T.ids.map(i => T.P(i).sips).join(), all = (T, a, L) => L.forEach((x, i) => x !== null && A(T, "p" + i, a, x));
const K = L => { const T = mk(L.length, "know"); all(T, "vote", L); return T; };
{ const T = K([0, 1, 0, 2]); ok(sips(T) === "0,1,0,1", "一般：猜錯的喝"); } { const T = K([0, 1, 2, 3]); ok(sips(T) === "1,0,0,0", "藏太深"); }
{ const T = K([0, [1, 1], [2, 0], 0]); ok(sips(T) === "0,2,0,0" && T.S.g.fall.join() === "p1", "拍胸脯猜錯自己扛 " + sips(T)); } { const T = K([0, [0, 1], [2, 0], 0]); ok(sips(T) === "1,0,1,0", "拍胸脯猜對主角陪 " + sips(T)); }
{ const T = K([[0, 1], [0, 0]]); ok(sips(T) === "0,0", "主角不能拍胸脯"); const Q = mk(4, "know"); A(Q, "p1", "vote", [9, 1]); ok(!("p1" in Q.S.g.v), "亂選不收"); A(Q, "p1", "vote", [1, 1]); A(Q, "p1", "vote", [1, 0]); ok(!Q.S.g.bd.p1, "可以收回"); }
const W = (tg, L) => { const T = mk(L.length + 1, "wave"); A(T, "p0", "clue", "提示"); T.S.g.tg = tg; L.forEach((x, i) => A(T, "p" + (i + 1), "guess", x)); return T; };
{ const T = W(80, [70, 40, 50]); ok(T.S.g.ph === "side" && T.S.g.av === 53, "平均 " + T.S.g.av); ok(T.viewFor("p1").g.tg === undefined && T.viewFor("p0").g.tg === 80, "目標保密"); A(T, "p0", "lr", 1); ok(!("p0" in T.S.g.v), "出題的不能猜"); A(T, "p1", "lr", 0); A(T, "p2", "lr", 1); A(T, "p3", "lr", 0); ok(sips(T) === "0,0,0,1", "差最遠的保命，換下一個 " + sips(T)); ok(T.S.g.v.p2 === 40, "結果看得到指針"); }
{ const T = W(90, [10, 20, 15]); all(T, "lr", [null, 1, 1, 1]); ok(sips(T) === "1,0,0,0" && !T.S.g.safe.length, "提示太爛"); } { const T = W(50, [45, 55, 52]); all(T, "lr", [null, 0, 0, 0]); ok(sips(T) === "0,0,0,0", "都很近不用喝"); }
{ const T = W(80, [70, 40, 50]); clock += 26000; T.pump(); ok(T.S.g.ph === "end" && sips(T) === "0,0,1,0", "沒猜邊不保命"); } { const T = W(50, [20, 80]); all(T, "lr", [null, 0, 1]); ok(T.S.g.lose.join() === "p0", "兩個都離很遠"); }
{ const T = mk(4, "wave"), q = T.S.g.q; A(T, "p1", "swap"); ok(T.S.g.q === q, "別人不能換題"); A(T, "p0", "swap"); const z = T.S.g.q; ok(z !== q, "換題"); A(T, "p0", "swap"); ok(T.S.g.q === z, "只能換一次"); }
{ const T = mk(4, "wave", "local"); A(T, "p0", "clue", "提示"); all(T, "guess", [null, 1, 2, 3]); ok(T.S.g.ph === "end", "一支手機不多傳一圈"); } { const T = W(80, [70, 40, 50]); T.drop("p0"); ok(T.S.g.ph === "clue", "出題的走了換人"); }
{ const T = mk(4, "deep"); A(T, "p1", "me2", 1); A(T, "p1", "me2", 1); A(T, "p2", "me2", 1); A(T, "p2", "me2", 0); A(T, "p0", "me2", 1); ok(Object.keys(T.S.g.m2).join() === "p1", "我也是"); A(T, "p3", "ask"); const f = T.S.g.fu; ok(f[0] === "p3" && FOLLOW.includes(f[1]), "追問"); A(T, "p3", "ask"); ok(T.S.g.fu[1] !== f[1], "追問不重複"); A(T, "p1", "swap"); ok(!T.S.g.fu && !Object.keys(T.S.g.m2).length, "換題清空"); T.drop("p0"); ok(T.on(T.S.g.t), "答題的人走了"); ok(new Set(FOLLOW).size === FOLLOW.length, "追問有重複"); }
for (const k of ["know", "wave"]) for (let z = 0; z < 300; z++) { const T = mk(2 + z % 10, k); let n = 0; while (T.S.g.ph !== "end" && n++ < 200) for (const p of [...T.ids]) { if (T.S.g.ph === "end") break; if (z % 7 === 0 && n === 2 && T.ids.length > 3 && p === "p1") { T.drop(p); continue; } const b = GAMES[k].bot(T, T.S.g, p); if (b) A(T, p, b[0], b[1]); } ok(T.S.g.ph === "end", k + " 走不完"); }
{
  const T = mk(10, "deep"), q = T.S.g.q;
  A(T, "p1", "closeTalk"); ok(T.S.g.ph === "talk", "只有房主能收尾");
  A(T, "p1", "me2", 1); A(T, "p0", "next"); A(T, "p1", "ask"); A(T, "p0", "closeTalk");
  const g = T.viewFor("tv").g;
  ok(g.ph === "end" && g.recap.total === 2 && g.recap.best.q === q.replace("【全場】", "") && g.recap.best.n === 1, "收尾只算聊過的題目");
  ok(!g.fu && !Object.keys(g.m2).length && T.S.cnt.deep === 2, "不保留追問和同感名單");
  A(T, "p0", "next"); ok(T.S.g.ph === "end", "還要等大家");
  clock += 15001; A(T, "p0", "next", "all");
  ok(T.S.g.ph === "talk" && !T.S.g.recap && T.S.cnt.deep === 2, "房主先開，新一輪不重算");
}
{
  const T = mk(10, "deep"), first = T.S.g.t, other = T.next(first), q = T.S.g.q;
  A(T, other, "joinTalk");
  ok(T.S.g.t === first, "要先按我也是");
  A(T, other, "me2", 1); A(T, other, "joinTalk");
  ok(T.S.g.t === other && T.S.g.q === q, "有同感的人接著答同一題");
  A(T, "p0", "closeTalk");
  const g = T.viewFor("tv").g;
  ok(g.recap.counts[first] === 1 && g.recap.best?.n === 1 && !Object.keys(g.m2).length, "接話保留帶頭者與共鳴次數，收尾清名單");
}
console.log(bad ? `聊天遊戲：${bad} 個問題` : "聊天遊戲 ok"); process.exit(bad ? 1 : 0);
