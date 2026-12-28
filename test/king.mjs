// 國王牌、憋八秒：每種牌都真的執行，三回合累計誤差
import { Table, freshState } from "../shared/engine.js"; import { GAMES } from "../shared/games.js"; import { KRULE } from "../shared/content.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; if (bad < 15) console.log("✗", m); } };
ok(new Set(KRULE).size === KRULE.length, "規矩重複");
const mk = (n, k) => { const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", k); T.act("p0", "start"); return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), sips = T => T.ids.map(i => T.P(i).sips), put = (T, r) => T.S.g.deck.push(r - 1);
const card = (T, r) => { put(T, r); const p = T.S.g.t; A(T, p, "draw"); return p; };
{ const T = mk(4, "king"); let p = card(T, 4); ok(T.S.g.ph === "slap", "搶拍"); T.ids.forEach((i, n) => A(T, i, "slap", 300 + n * 100)); ok(T.S.g.ph === "play" && sips(T).join() === "0,0,0,1", "最慢的喝 " + sips(T)); ok(T.S.g.t === T.next(p), "換下一位");
  p = card(T, 7); A(T, "p0", "slap", 300); clock += 7100; T.pump(); ok(T.S.g.ph === "play" && sips(T).join() === "0,1,1,2", "沒拍的都喝 " + sips(T)); }
{ const T = mk(4, "king"); const p = card(T, 8), x = T.next(p), y = T.next(x); A(T, p, "give", x); ok(T.S.g.mate.join() === [p, x].join(), "綁酒伴"); const q = card(T, 2); ok(q === x, "輪到"); A(T, q, "give", p); ok(T.P(p).sips === 1 && T.P(x).sips === 1 && T.P(y).sips === 0, "酒伴陪喝"); card(T, 1); ok(T.P(p).sips === 2, "全場喝不能喝兩次"); }
{ const T = mk(4, "king"); const p = card(T, 11); ok(T.S.g.L.length === 3, "三條規矩"); A(T, p, "rule", 1); ok(T.S.g.rule && T.S.g.on[11] === p, "規矩掛著"); const x = T.next(p); A(T, x, "catch", [11, p]); ok(!sips(T).some(Boolean), "只有本人能抓"); A(T, p, "catch", [11, x]); A(T, p, "catch", [11, x]); ok(T.P(x).sips === 1, "連點不重複"); A(T, p, "catch", [12, x]); A(T, p, "catch", "x"); ok(T.P(x).sips === 1, "沒有女王不能抓"); T.drop(p); ok(!T.S.g.rule && !T.S.g.on[11], "人走了規矩就沒了"); }
{ const T = mk(4, "king"); const p = card(T, 13), x = T.next(p); A(T, p, "give", x); ok(T.S.g.ph === "do" && T.S.g.q, "下令"); A(T, x, "no"); ok(T.S.g.ph === "do", "國王說了算"); A(T, p, "no"); ok(T.P(x).sips === 2 && T.S.g.t === x, "違抗喝兩口"); }
{ const T = mk(3, "king"); const g = T.S.g; delete g.v5; g.ph = "give"; g.by = "p1"; A(T, g.t, "draw"); ok(T.S.g.v5 && T.S.g.ph === "play", "舊桌子換新牌"); }
let steps = 0; for (let z = 0; z < 200; z++) { const T = mk(2 + z % 6, "king"); let k = 0; while (T.S.g.ph !== "end" && k++ < 900) { for (const p of T.ids) { if (T.S.g.ph === "end") break; const b = GAMES.king.bot(T, T.S.g, p); if (b) A(T, p, b[0], b[1]); } } ok(T.S.g.ph === "end" && T.S.g.kn === 4, "打得完"); steps += T.S.g.full - T.S.g.deck.length; } console.log("國王牌平均抽", (steps / 200).toFixed(0), "張");
{ const T = mk(3, "timer"); const E = [0, 0, 0]; for (let r = 0; r < 3; r++) { const g = T.S.g; ok(g.ph === "play" && g.rd === r, "回合"); const go = g.goal; T.ids.forEach((p, i) => { A(T, p, "score", go + i * 10); E[i] += i * 10 * (r === 2 ? 2 : 1); }); if (r < 2) { ok(T.S.g.ph === "show", "看結果"); clock += 5100; T.pump(); } } const g = T.S.g; ok(g.ph === "end" && g.lose.join() === "p2" && g.fin.map(x => x[1]).join() === E.join(), "累計誤差 " + JSON.stringify(g.fin)); }
{ const T = mk(3, "timer"); T.ids.slice(0, 2).forEach(p => A(T, p, "score", T.S.g.goal)); clock += 45100; T.pump(); ok(T.S.g.ph === "show" && T.S.g.sum.p2 > 0, "沒按的時間到"); clock += 5100; T.pump(); T.drop("p2"); T.ids.forEach(p => A(T, p, "score", 700)); ok(T.S.g.ph === "show", "有人走也能繼續"); }
{ const T = mk(3, "king"), r = T.S.g.r; T.act("p1", "dry"); ok(T.P("p1").dry && T.viewFor("p2").players.find(p => p.id === "p1").dry && !T.P("p2").dry && T.S.g.r === r, "不喝酒只改自己，大家看得到，不打斷遊戲"); T.act("p1", "dry"); ok(!T.P("p1").dry, "可以關掉"); }
{
  const T = mk(10, "king"), p = T.next(T.S.g.t), key = T.viewFor(p).g.cheer.key;
  A(T, p, "cheer", key); A(T, p, "cheer", key);
  ok(!T.viewFor(p).g.deck && !T.S.g.lastBetsK, "押牌不洩底");
  card(T, 3);
  ok(T.S.g.lastBetsK === 1 && !T.S.g.hitsK, "重按只算一次");
  card(T, 3);
  ok(T.S.g.lastBetsK === 0 && T.S.g.betsK === 1, "不沿用上張押注");
}
console.log(bad ? `國王牌憋八秒：${bad} 個問題` : "國王牌憋八秒 ok"); process.exit(bad ? 1 : 0);
