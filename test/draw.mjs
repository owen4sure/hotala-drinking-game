// 酒後畫家：猜得多近、露字的時機、誰看得到什麼、三個詞、重播資料
import { near } from "../shared/games.js"; import { Table, freshState } from "../shared/engine.js"; import { DRAW } from "../shared/content.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗", m); } };
for (const [s, w, k] of [["珍珠奶茶", "珍珠奶茶", 2], [" 珍珠 奶茶！", "珍珠奶茶", 2], ["是珍珠奶茶", "珍珠奶茶", 2], ["奶茶", "珍珠奶茶", 1], ["珍珠", "珍珠奶茶", 1], ["紅茶", "珍珠奶茶", 0], ["貓", "貓", 2], ["黑貓", "貓", 1], ["狗", "貓", 0], ["  ", "貓", -1], ["貓狗鳥魚豬羊", "貓", 0], ["飛機火車汽車船珍珠奶茶", "珍珠奶茶", 0], ["KTV", "ktv", 2]]) ok(near(s, w) === k, `${s} 對 ${w} 應該是 ${k}，現在 ${near(s, w)}`);
for (const w of DRAW) ok(near(w, w) === 2, "題目自己猜不中 " + w);
const mk = () => { const T = new Table(freshState("room")); for (let i = 0; i < 4; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", "draw"); T.act("p0", "start"); return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), G = (T, p) => T.viewFor(p).g;
for (const word of ["珍珠奶茶", "貓", "手機", "長頸鹿"]) { const T = mk(), t = T.S.g.t, o = T.ids.filter(i => i !== t), n = [...word].length; ok(G(T, t).w2.length === 3 && new Set(T.S.g.w2).size === 3 && !G(T, o[0]).w2, "三個詞只有畫家看得到"); T.S.g.w2[1] = word; A(T, t, "word", 1); const r = T.S.g.r; ok(G(T, o[0]).tip.length === n && !G(T, o[0]).tip.some(Boolean), "一開始不露字");
  if (n > 1) { A(T, o[0], "say", [...word][0] + (n > 2 ? [...word][1] : "")); ok(G(T, o[0]).log.at(-1)[2] === 1 && !G(T, o[1]).log.at(-1)[2] && !G(T, "tv").log.at(-1)[2], "很接近只有自己知道"); }
  clock += 43000; T.pump(); ok(T.S.g.ph === "draw" && T.S.g.r === r && G(T, o[0]).tip.filter(Boolean).length === (n > 1 ? 1 : 0), word + " 過一半露一個字"); clock += 20000; T.pump(); ok(G(T, o[0]).tip.filter(Boolean).length === (n >= 4 ? 2 : n > 1 ? 1 : 0), word + " 長的再露一個"); ok(!JSON.stringify(G(T, o[0])).includes(word), "整個詞漏出去"); A(T, o[0], "say", word); ok(o[0] in T.S.g.v && T.S.g.log.at(-1)[1] === null, "猜中不會把答案貼出來"); clock += 18000; T.pump(); ok(T.S.g.ph === "end" && T.S.g.lose.length === 2 && !T.S.g.lose.includes(o[0]), "時間到沒猜中的喝 " + T.S.g.ph); }
{ const T = mk(), t = T.S.g.t; A(T, t, "word", 0); const w = T.S.g.word; for (const p of T.ids) if (p !== t) A(T, p, "say", w); ok(T.S.g.ph === "end" && !T.S.g.lose.length, "全部猜中就結束"); }
function ten(game) {
  const T = new Table(freshState("room"));
  for (let i = 0; i < 10; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]);
  T.S.host = "p0"; T.act("p0", "lob", game); T.act("p0", "start");
  return T;
}
{
  const T = ten("draw"), g = T.S.g, o = T.ids.filter(i => i !== g.t);
  g.w2[0] = "珍珠奶茶"; A(T, g.t, "word", 0); clock += 15000;
  const original = g.endAt;
  A(T, o[0], "say", "珍珠奶茶");
  const first = g.endAt, hint = T.dueAt(), key = G(T, o[0]).cheer.key;
  ok(first < original && !JSON.stringify(G(T, o[1])).includes("珍珠奶茶"), "破題後縮時，不公布答案");
  A(T, o[1], "cheer", key); ok(T.dueAt() === hint, "未猜中不能催提示");
  A(T, o[0], "cheer", key); const early = T.dueAt();
  A(T, o[0], "cheer", key); ok(early < hint && T.dueAt() === early, "猜中能催提示，重送無效");
  clock = early; T.pump();
  ok(G(T, o[1]).tip.filter(Boolean).length === 1, "其他手機實際提早露字");
  A(T, o[1], "say", g.word); const second = g.endAt;
  A(T, o[2], "say", g.word);
  ok(first > second && second - g.endAt > first - second, "越多人猜中縮時越快");
  for (const id of o.slice(3, 7)) A(T, id, "say", g.word);
  ok(g.endAt >= clock + 12000, "連續猜中仍留搶答時間");
  A(T, o[7], "say", "珍珠");
  ok(!G(T, o[8]).closeGuess && !G(T, o[8]).log.at(-1)[2], "接近答案不提示別人");
  clock = g.endAt; T.pump();
  ok(g.ph === "end" && T.P(o[7]).sips === 0 && T.P(o[8]).sips === 1, "縮時局接近免喝，未答只喝一口");
}
for (const count of [2, 7]) {
  const T = ten("gate"), g = T.S.g, o = T.ids.filter(i => i !== g.t);
  o.forEach((id, i) => A(T, id, "stand", i < count ? "y" : "n"));
  ok(G(T, o[0]).v[o[0]] === "y" && G(T, g.t).v[o[0]] === 1 && !G(T, g.t).side, "開牌前不能偷看別人選邊");
  // 固定第三張射進，分別驗證少數與多數。
  const rnd = T.rnd.bind(T);
  T.rnd = n => n === 52 ? g.a % 13 + 1 : rnd(n);
  A(T, g.t, "shoot", 2); clock = T.dueAt(); T.pump();
  A(T, g.t, "give", o[8]);
  ok(g.ph === "end" && T.P(g.t).wins === 1 && o.every((id, i) => T.P(id).wins === (i >= count ? 0 : count === 2 ? 2 : 1)), "射進只給押對的少數派兩勝");
  ok(T.ids.every(id => T.P(id).sips === (id === o[8] ? 2 : 0)), "兩勝不加口數");
}
for (const escape of [false, true]) {
  const T = ten("stroke"), g = T.S.g, f = g.fake, o = T.ids.filter(i => i !== f);
  ok(!G(T, f).word && !G(T, "tv").word && !G(T, o[0]).fake, "冒牌看不到題目，其他人看不到身分");
  for (const id of T.ids) A(T, id, "seen");
  for (let i = 0; i < 10; i++) A(T, g.t, "ink", [[0, 9, 20, 10, 50, 40, 80, 70]]);
  o.forEach((id, i) => A(T, id, "vote", i === 8 ? o[0] : f));
  ok(G(T, f).v[o[0]] === 1 && !G(T, f).votes, "投完前隱藏票向");
  A(T, f, "vote", o[0]);
  ok(g.ph === "guess" && !G(T, f).word, "抓到後仍不送正解");
  A(T, f, "word", g.opt.findIndex(w => (w === g.word) === escape));
  ok(g.ph === "end" && T.P(f).wins === (escape ? 2 : 0) && o.every((id, i) => T.P(id).wins === (escape ? 0 : i === 8 ? 1 : 2)), "冒牌猜中獨拿兩勝，猜錯投對才兩勝");
  ok(T.P(f).sips === (escape ? 0 : 2) && o.every(id => T.P(id).sips === +escape), "一人一筆口數維持原判");
}
console.log(bad ? `酒後畫家、射龍門、一人一筆：${bad} 個問題` : "酒後畫家、射龍門、一人一筆 ok"); process.exit(bad ? 1 : 0);
