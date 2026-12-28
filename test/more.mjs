// 憋八秒下注、匿名信最後兩封、起鬨要負責、離席不能改結果、晚到不算、欠酒不會漏
import { GAMES, near } from "../shared/games.js"; import { Table, freshState, cupPool } from "../shared/engine.js"; import { Crowd } from "../shared/crowd.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; if (bad < 20) console.log("✗", m); } };
const mk = (n, k, mode = "room") => { const T = new Table(freshState(mode)); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", k); T.act("p0", "start"); return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), S = T => T.S.players.map(p => p.sips).join();
for (const [kind, by, rows, score] of [["tag", "blast", [[1], [0]], [1, 0]], ["seat", "last", [[1], [0]], [1, 0]], ["seat", "alive", [[1], [1], [1]], [2, 1]], ["seat", "hp", [[2], [1]], [2, 1]], ["seat", "sits", [[1, 4], [1, 3]], [4, 3]], ["seat", "tie", [[1], [1]], [1, 1]]]) {
  const T = mk(rows.length, kind), g = T.S.g; g.A = T.ids.slice(0, -1); g.B = T.ids.slice(-1);
  GAMES[kind].over(T, g, rows.map(([hp, sits], i) => ({ id: T.ids[i], hp, sits, rd: hp ? 99 : 1 })));
  ok(!T.S.g.avg && T.S.g.by === by && T.S.g.sc?.join() === score.join() && T.S.g.winner === (by === "tie" ? null : 0), kind + " 決勝依據 " + by);
}
const tm = (L, dr) => { const T = mk(L.length, "timer"); for (let r = 0; r < 3; r++) { A(T, "p0", "dare", 1); ok(r === 2 || !T.S.g.dr, "只有最後一回合能賭"); if (r === 2) { A(T, "p0", "dare", 0); dr.forEach((x, i) => A(T, "p" + i, "dare", x)); } const g = T.S.g; L.forEach((e, i) => A(T, "p" + i, "score", g.goal + e)); if (r < 2) { clock += 5100; T.pump(); } } return T; };
{ let T = tm([10, 50, 90], [0, 0, 0]); ok(S(T) === "0,0,1", "沒人賭 " + S(T)); T = tm([10, 50, 90], [1, 0, 0]); ok(S(T) === "0,0,2", "賭中輸家兩口 " + S(T)); T = tm([10, 50, 90], [0, 1, 0]); ok(S(T) === "0,1,1", "沒中自己一口 " + S(T)); T = tm([10, 50, 90], [0, 0, 1]); ok(S(T) === "0,0,2", "沒中又墊底兩口 " + S(T)); T = tm([10, 50, 90], [1, 1, 0]); ok(S(T) === "0,1,2" && T.S.sip.ns.p1 === 1 && T.S.sip.n === 2, "每人口數不同 " + S(T)); T = tm([20, 20, 20], [1, 1, 1]); ok(S(T) === "0,0,0", "全部賭中 " + S(T)); }
{ const T = mk(2, "timer", "local"); A(T, "p0", "dare", 1); A(T, "p0", "score", T.S.g.goal + 5); A(T, "p1", "score", T.S.g.goal + 99); ok(S(T) === "0,2", "一支手機也能賭"); }
{
  const T = mk(10, "letter");
  T.ids.forEach(p => A(T,p,"text","信" + p));
  const g = T.S.g;
  T.ids.forEach(p => A(T,p,"vote",g.box[1][0]));
  ok(g.ph === "show" && g.trick.miss === 9, "不算作者那票");
  let n = 0;
  while (g.ph !== "end" && n++ < 20) {
    ok(g.due > clock && g.due <= clock + 40400, "揭曉與投票不能卡住");
    clock = g.due; T.pump();
  }
  ok(g.ph === "end" && g.trick.i === 0, "十封自動拆完，保留最多人猜錯的那封");
}
{ const T = mk(4, "letter"); T.ids.forEach((p, i) => A(T, p, "text", "信" + i)); let k = 0; while (T.S.g.ph !== "pair" && k++ < 9) { const g = T.S.g; if (g.ph === "read") { const w = g.box[g.i][0]; T.ids.forEach(p => A(T, p, "vote", w)); } else A(T, "p0", "more"); } const g = T.S.g; ok(g.ph === "pair" && g.i === 2, "最後兩封一起拆"); const v = T.viewFor(g.duo[0]).g; ok(v.box.every(b => !b[0]) && v.box[3][1] && v.duo.length === 2, "看得到信，不知道是誰"); const V = T.ids.filter(i => !g.duo.includes(i)), y = g.box[2][0] === g.duo[0] ? 0 : 1, b = V.map(i => T.P(i).sips); A(T, g.duo[0], "vote", 0); ok(!Object.keys(g.v).length, "作者不能配"); A(T, V[0], "vote", y); A(T, V[1], "vote", 1 - y); ok(T.S.g.ph === "end" && T.P(V[0]).sips === b[0] && T.P(V[1]).sips === b[1] + 1, "配錯的喝"); }
{ const T = mk(3, "letter"); T.ids.forEach((p, i) => A(T, p, "text", "信" + i)); T.ids.forEach(p => A(T, p, "vote", T.S.g.box[0][0])); A(T, "p0", "more"); const g = T.S.g, z = T.ids.find(i => !g.duo.includes(i)); ok(g.ph === "pair", "三個人也行"); T.drop(z); ok(T.S.g.ph === "end", "猜的人走了不能卡"); }
{ const T = mk(4, "gossip"); T.ids.forEach((p, i) => A(T, p, "pick", "p" + (i + 1) % 4)); const g = T.S.g, x = g.L[g.i].x, o = T.ids.filter(i => i !== x); A(T, o[0], "boo"); A(T, o[1], "boo"); T.rnd = () => 99; A(T, x, "bet"); clock += 2700; T.pump(); ok(T.P(o[0]).sips === 1 && T.P(o[1]).sips === 1 && !T.P(o[2]).sips && !T.P(x).sips, "起鬨失敗要喝"); }
{ const T = mk(4, "know"); T.S.g.t = "p0"; A(T, "p0", "vote", [0, 0]); A(T, "p1", "vote", [1, 1]); A(T, "p2", "vote", [0, 0]); T.drop("p1"); A(T, "p3", "vote", [1, 0]); ok(S(T) === "0,0,0,1", "走掉的人不能替人擋 " + S(T)); }
{ const T = mk(3, "sheep"), g = T.S.g; g.t = "p0"; g.d = 0; g.h = { p0: [0, 0], p1: [1], p2: [1] }; A(T, "p0", "serve", [0]); A(T, "p1", "lift"); clock += 5000; T.pump(); ok(T.S.g.ph === "cup" && T.S.g.t === "p1", "挑杯"); T.drop("p0"); ok(T.S.g.ph === "cup" && T.S.g.t === "p1", "別人走了還是要挑杯"); }
{ const T = mk(3, "never"); A(T, "p0", "vote", 0); A(T, "p0", "cnt", 0); A(T, "p1", "vote", 1); A(T, "p1", "undo"); ok(!("p1" in T.S.g.a), "可以重選"); A(T, "p1", "vote", 1); T.act("p0", "open", null, T.S.g.r); ok(!("p1" in T.S.g.v) && !T.P("p1").sips, "沒答完不能被公開"); }
{ const T = mk(5, "wave"); T.S.g.t = "p0"; A(T, "p0", "clue", "提示"); T.S.g.tg = 45; [20, 50, 100, 60].forEach((x, i) => A(T, "p" + (i + 1), "guess", x)); A(T, "p1", "lr", 0); T.drop("p3"); ok(T.S.g.av === 43 && !Object.keys(T.S.g.v).length, "有人走了平均要重算 " + T.S.g.av); }
{ const T = mk(4, "minor"); [0, 0, 0, 1].forEach((x, i) => A(T, "p" + i, "vote", x)); A(T, "p0", "vote", 0); A(T, "p0", "vote", 1); ok(T.S.g.v.p0 === 0, "換邊只有一次"); clock = T.S.g.due + 1; A(T, "p1", "vote", 1); ok(T.S.g.ph === "end" && !T.S.g.mv.p1, "時間到了，晚到的不算"); }
{ const T = mk(3, "quip"), C = new Crowd(T); C.here = () => ["f".repeat(12)]; C.join("f".repeat(12), "觀"); T.S.g.ids.forEach(p => T.S.g.D.forEach((d, i) => { if (d.p.includes(p)) A(T, p, "text", [i, "答" + p + i]); })); const g = T.S.g; C.vote("f".repeat(12), g.r, 1); clock += 5000; A(T, T.ids.find(i => !g.D[0].p.includes(i)), "vote", 0); ok(T.S.g.D[0].win === 1, "觀眾先投，平手算先的贏 " + T.S.g.D[0].win); }
{ const T = mk(3, "bowl"); T.drink(["p1"], 1, "a"); const k = T.S.sip.id; T.drink(["p1"], 2, "b"); ok(T.act("p1", "owe", k) && T.P("p1").owe === 1, "上一口也能欠"); ok(!T.act("p1", "owe", k), "同一口只能欠一次"); T.pour({ p0: 1, p1: 3 }, "c"); ok(T.act("p1", "owe", T.S.sip.id) && T.P("p1").owe === 4, "欠自己那份"); }
{ const T = mk(4, "stack"); clock += 3500; T.pump(); ok(T.S.g.ph === "play", "開打"); A(T, "p0", "zap", "p1"); ok(!T.S.g.zl, "還在玩不能丟"); A(T, "p0", "score", 3); A(T, "p0", "zap", "p1"); ok(T.S.g.zl?.join() === "1,p0,p1", "出局可以丟"); A(T, "p0", "zap", "p2"); ok(T.S.g.zl[0] === 1, "五秒一次"); clock += 1000; A(T, "p1", "score", 5); ok(T.S.g.zk?.[0].join() === "p0,p1", "算害到"); A(T, "p1", "zap", "p0"); ok(T.S.g.zl[0] === 1, "不能丟出局的"); A(T, "p1", "zap", "p2"); ok(T.S.g.zl[0] === 2, "換他丟"); clock += 5000; A(T, "p0", "zap", "p3"); A(T, "p1", "zap", "p3"); ok(T.S.g.zl[0] === 3, "剛被丟過有保護"); A(T, "p2", "score", 9); A(T, "p3", "score", 9); ok(T.S.g.ph === "end" && T.S.g.lose.join() === "p0", "照樣結算"); }
{ const T = new Table(freshState("solo")); T.addPlayer("me", "我", [0, 0]); for (let i = 0; i < 4; i++) { const p = T.addPlayer("b" + i, "電" + i, [0, 0]); p.bot = true; } T.S.host = "me"; let n = 0; for (const k of ["run", "stack", "tray", "order"]) for (let z = 0; z < 6; z++) { T.act("me", "lob", k); T.act("me", "start"); clock += 3500; T.pump(); A(T, "me", "score", 0); for (let q = 0; q < 900 && T.S.g.ph !== "end"; q++) { clock += 250; T.pump(); if (q % 22 === 0) { const t = T.S.g.ids.find(i => !(i in T.S.g.v)); if (t) A(T, "me", "zap", t); } } ok(T.S.g.ph === "end", "練習要能打完 " + k); n += T.S.g.zl?.[0] || 0; ok(Object.values(T.S.g.v).every(v => Number.isInteger(v) && v >= 0), "成績正常"); T.act("me", "menu"); } ok(n > 40, "電腦也會丟 " + n); }
{ const T = mk(3, "wave"); T.S.g.t = "p0"; A(T, "p0", "clue", "x"); T.S.g.tg = 40; A(T, "p1", "guess", 60); A(T, "p2", "guess", 90); A(T, "p1", "lr", 0); clock = T.S.g.due - 1; T.drop("p2"); ok(T.S.g.ph === "side" && T.S.g.due - clock > 20000, "重猜要重給時間"); }
{ const T = mk(3, "gossip"); T.ids.forEach((p, i) => A(T, p, "pick", "p" + (i + 1) % 3)); T.rnd = () => 99; const g = T.S.g, e = g.L[g.i]; A(T, e.x, "bet"); clock += 2700; T.pump(); const o = T.ids.find(i => i !== e.p); ok(e.r === "safe" && !JSON.stringify(T.viewFor(o)).includes(e.q) && !JSON.stringify(T.viewFor("tv")).includes(e.q), "燒掉的題目不能外流"); for (let i = 0; i < 30 && T.S.g.ph !== "end"; i++) { clock += 30000; T.pump(); } ok(T.S.lq.length === 0 || T.S.g.L.some(e => e.q), "題號也不能外流"); }
{ const T = mk(3, "timer"); const g = () => T.S.g; A(T, "p0", "score", g().goal + 500); A(T, "p1", "score", g().goal + 1); A(T, "p2", "score", g().goal); clock += 5100; T.pump(); T.drop("p0"); A(T, "p1", "score", g().goal + 1); A(T, "p2", "score", g().goal); clock += 5100; T.pump(); T.addPlayer("p0", "玩家0", [0, 0]); A(T, "p0", "score", g().goal); A(T, "p1", "score", g().goal); A(T, "p2", "score", g().goal); ok(g().ph === "end" && g().lose.join() === "p0", "離席回來不能洗掉誤差 " + g().lose); }
{ const T = mk(4, "catch"); clock += 3500; T.pump(); const g = T.S.g; T.hint = { p0: [g.seed, 50], p1: [g.seed, 9], p2: [g.seed, 30], p3: [g.seed - 1, 99] }; A(T, "p1", "hot"); ok(g.hl?.join() === "1,p1,p0", "送給第一名 " + g.hl); A(T, "p1", "hot"); ok(g.hl[0] === 1, "不能連送"); A(T, "p0", "hot"); ok(g.hl.join() === "2,p0,p2", "第一名送給第二名"); clock += 3000; A(T, "p0", "score", 40); A(T, "p2", "hot"); ok(g.hl[2] !== "p0" && g.hl[0] === 3, "不送給打完的人"); A(T, "p0", "hot"); ok(g.hl[0] === 3, "打完不能送"); }
{ const T = mk(4, "bowl"), S = T.S, over = () => T.end({ lose: ["p2"] }); over(); T.here.forEach(i => T.act(i, "next", null, S.g.r)); over(); ok(!S.law, "還不到三局"); T.here.forEach(i => T.act(i, "next", null, S.g.r)); over(); ok(S.law?.ph === "pick" && S.law.by === "p2" && new Set(S.law.c).size === 3, "三局輪輸家定"); ok(!T.act("p1", "law", ["set", 0]) && T.act("p2", "law", ["set", 1]) && S.law.ph === "on", "只有他能定"); clock += 9000; const b = T.P("p1").sips; ok(!T.act("p1", "law", ["got", "p1"]) && T.act("p0", "law", ["got", "p1"]) && T.P("p1").sips === b + 1, "抓到喝一口"); ok(!T.act("p3", "law", ["got", "p1"]), "不能連抓"); clock += 9000; T.here.forEach(i => T.act(i, "next", null, S.g.r)); ok(!T.act("p0", "law", ["got", "p1"]), "玩到一半不能抓"); ok(!T.act("p1", "law", ["off"]) && T.act("p0", "law", ["off"]) && !S.law, "房主能取消"); ok(!T.act("p0", "law", ["got", "p1"]) && !T.act("p0", "law", null), "沒規矩不能抓"); for (let k = 0; k < 3; k++) { over(); T.here.forEach(i => T.act(i, "next", null, S.g.r)); } T.drop("p2"); ok(S.law.by === "p2" && T.act("p1", "law", ["set", 0]) && S.law.by === "p1", "定的人走了別人能定"); }
{ // 說誰壞話：跳過的、燒掉的題目都不能外流
  const T = mk(4, "gossip"), S = T.S; T.ids.forEach((p, i) => T.act(p, "pick", T.ids[(i + 1) % 4], S.g.r)); ok(S.g.ph === "name", "開始公布"); const t = S.g.t, by = S.g.L[S.g.i].p; T.drop(t, true, true); const v = T.viewFor("tv").g; if (v.ph !== "end") ok(v.L.every(e => !e || !e.q), "離席的人那題不外流 " + JSON.stringify(v.L)); T.act(S.host, "menu"); ok(!T.viewFor("tv").lq.length, "回菜單不留題號"); }
{ // 撞碗：對手走了，第三個人不用喝
  const T = mk(3, "bowl"), S = T.S; Object.assign(S.g, { ph: "boom", ids: ["p0", "p1", "p2"], c: { p0: [2, 2, 2, 2], p1: [3, 3, 1, 2], p2: [4, 4, 1, 2] }, bt: ["p0", "p1"], nx: [5, 5, 5, 5], step: 4, t: null, due: clock + 3000 }); const b = T.P("p2").sips; T.drop("p1", true, true); for (let k = 0; k < 3; k++) { clock += 3200; T.pump(); } ok(S.g.ph === "end" && T.P("p2").sips === b && !S.g.lose.includes("p2"), "沒撞碗的不罰 " + JSON.stringify(S.g.lose)); }
{ // 平均只差一點點也要分輸贏
  const T = mk(11, "sumo"), S = T.S, L = [...T.ids]; S.g.A = L.slice(0, 5); S.g.B = L.slice(5); S.g.order = L; GAMES.sumo.over(T, S.g, L.map((id, i) => ({ id, pt: i === 0 || i === 5 ? 1 : 0, ko: 0 }))); ok(S.g.winner === 0 && S.g.avg[0] !== S.g.avg[1], "五對六 " + JSON.stringify([S.g.winner, S.g.avg])); }
{ // 斷線的人不會被丟抹布、收辣椒
  const T = mk(3, "catch"), S = T.S; Object.assign(S.g, { ph: "play", ids: ["p0", "p1", "p2"], v: {}, since: clock, due: clock + 60000, seed: 7 }); T.hint = { p1: [7, 99], p2: [7, 10] }; T.lost("p1"); T.act("p0", "hot", null, S.g.r); ok(S.g.hl?.[2] === "p2", "辣椒給在線的 " + JSON.stringify(S.g.hl)); }
{ // 規矩：結帳後不能抓；同時抓兩個人都算；結算沒有輸家就找喝過的
  const T = mk(4, "bowl"), S = T.S; S.lawN = 2; T.drink(["p3"], 1, "想看題目"); T.end({ lose: [] }); ok(S.law.by === "p3", "找喝過的人定 " + S.law.by); T.act("p3", "law", ["set", 0]); clock += 9000; const a = T.P("p1").sips, b = T.P("p2").sips; ok(T.act("p0", "law", ["got", "p1"]) && T.act("p0", "law", ["got", "p2"]) && !T.act("p3", "law", ["got", "p2"]) && T.P("p1").sips === a + 1 && T.P("p2").sips === b + 1, "兩個人都算，同一個人不重複"); T.act(S.host, "bill"); clock += 9000; ok(!T.act("p0", "law", ["got", "p1"]), "結帳後不能抓"); }
{ // 全形、標點不影響猜中；猜中的人走了，畫家不用喝
  ok(near("卡拉ＯＫ", "卡拉OK") === 2 && near("卡拉 ok！", "卡拉OK") === 2, "全形要算猜中"); const T = mk(4, "draw"), S = T.S; S.g.t = "p0"; S.g.w2 = ["珍珠奶茶", "蛋餅", "豆漿"]; A(T, "p0", "word", 0); A(T, "p1", "say", "珍珠奶茶"); T.drop("p1"); GAMES.draw.open(T, S.g); ok(!T.P("p0").sips && T.P("p2").sips === 1, "有人猜中過就不罰畫家 " + S.g.lose); }
{ const T = mk(3, "spy"), S = T.S; Object.assign(S.g, { ph: "guess", t: "p0", w: ["奶茶", "豆漿"], spy: ["p0"], last: "p0", vt: {} }); A(T, "p0", "word", "珍珠奶茶"); ok(S.g.win !== "spy", "白板要猜得一樣 " + S.g.win); }
{ const T = mk(4, "far"), S = T.S; S.g.a = 100; A(T, "p0", "num", 90); A(T, "p1", "num", 500); A(T, "p0", "open"); ok(S.g.ph === "bet", "開始押"); A(T, "p2", "bet", 90); ok(!("p2" in S.g.v), "沒交數字不能押"); A(T, "p0", "bet", 500); A(T, "p1", "bet", 500); ok(S.g.ph === "end" && S.g.lose.join() === "p1", "真的猜最遠的喝 " + S.g.ph + S.g.lose); }
{ const T = mk(4, "king"), S = T.S; Object.assign(S.g, { t: "p0", kn: 3, mate: ["p0", "p2"], deck: [12] }); A(T, "p0", "draw"); ok(S.g.ph === "end" && T.P("p0").sips === 2 && T.P("p2").sips === 2, "酒伴陪喝最後的國王"); }
{ const T = mk(2, "wave"), S = T.S; S.g.t = "p0"; for (const x of ["80", "８０", "八十", "八十分"]) { A(T, "p0", "clue", x); ok(S.g.ph === "clue", "數字不能當提示 " + x); } A(T, "p0", "clue", "剛買的一杯紅茶"); ok(S.g.ph === "guess", "一般的提示可以"); }
{ // 看過答案的隊長回來不能猜
  const T = mk(6, "cipher"), S = T.S, g = S.g, old = g.cap[g.tm], tm = g.tm; T.drop(old); T.addPlayer(old); ok(S.g === g || S.game === "cipher", "還在玩"); if (S.g.cap[tm] !== old && S.g.seen?.includes(old)) { A(T, S.g.cap[S.g.tm], "clue", ["嘿嘿嘿", 2]); const n = Object.keys(S.g.op).length; A(T, old, "tap", S.g.key.indexOf(tm)); ok(Object.keys(S.g.op).length === n, "卸任隊長不能點"); A(T, S.g.cap[S.g.tm], "clue", ["１２３", 2]); } else ok(0, "隊長沒換 " + JSON.stringify([S.g.cap, S.g.ex, old])); }
{ const T = mk(6, "cipher"), S = T.S; A(T, S.g.cap[S.g.tm], "clue", ["１２３", 2]); ok(S.g.ph === "clue", "全形數字不能當暗號"); }
{ // 貼額頭：隊友走了，對手不能接手
  const T = mk(6, "bowl"), S = T.S; T.act("p0", "menu"); T.act("p0", "lob", "brow"); T.act("p0", "opt", 1); T.act("p0", "start"); for (let k = 0; k < 2; k++) { const g = S.g, side = g.A.includes(g.t) ? g.A : g.B; ok(g.by.every(i => side.includes(i)), "搭檔同隊"); T.drop(g.by[0]); } ok(!S.g.A || S.g.by.every(i => (S.g.A.includes(S.g.t) ? S.g.A : S.g.B).includes(i)), "替補同隊 " + JSON.stringify([S.g.t, S.g.by])); ok(S.g.by.length > 0, "有人演"); }
{ // 單挑只能挑上場的人；練習抽不到要真人玩的
  const T = mk(4, "bomb"), S = T.S; S.only = ["p0", "p3"]; S.g.t = "p0"; S.opt.bomb = 2; A(T, "p0", "light"); A(T, "p0", "pass", "p1"); ok(S.g.t === "p3", "炸彈不能丟給觀戰的 " + S.g.t); const Z = freshState("solo"); Z.cup = { mode: "team" }; ok(!cupPool(Z).includes("brow") && cupPool(Z).length > 5, "練習的對抗賽沒有貼額頭"); }
{ const T = mk(3, "quip", "local"), S = T.S; for (let n = 0; S.g.ph === "write" && n < 20; n++) for (const p of T.ids) for (const d of T.viewFor(p).g.mine || []) if (!d.a) A(T, p, "text", [d.d, "答" + n + p]); ok(S.g.ph === "vote" && T.ids.every(p => T.viewFor(p).g.own === -1), "一支手機不標作者"); }
{ // 有同事長輩在、慢慢來
  const T = mk(4, "never"), S = T.S, C = await import("../shared/content.js"); ok(!T.act("p1", "tame", 1) && T.act("p0", "tame", 1) && S.tame === 1, "房主才能開"); const N = C.awk("never"); ok(N.size > 20 && N.size < C.NEVER.length / 3 && C.awk("wave").has(C.BANK.wave.findIndex(x => x[0] === "單身才做")), "過濾的量 " + N.size); let hit = 0; for (let k = 0; k < C.NEVER.length - N.size; k++) if (N.has(C.NEVER.indexOf(T.draw("never", C.NEVER)))) hit++; ok(!hit, "尷尬題沒有抽到 " + hit);
  for (const k of ["quip", "far", "cipher", "sign"]) { const a = mk(4, k).S.g, Z = new Table(freshState("room")); for (let i = 0; i < 4; i++) Z.addPlayer("p" + i, "玩家" + i, [0, 0]); Z.S.host = "p0"; Z.act("p0", "slow", 1); Z.act("p0", "lob", k); Z.act("p0", "start"); const b = Z.S.g; if (a.endAt) ok(Math.abs((b.endAt - clock) / (a.endAt - clock) - 1.5) < .01 && b.due - b.endAt === a.due - a.endAt, k + " 時間多一半"); } }
{ // 對抗賽：分數到了直接結帳，和按下一戰再結帳要一樣
  const go = nx => { const T = mk(2, "liar"), S = T.S; T.act("p0", "cup", ["new"]); S.cup.to = 5; S.cup.pt = [5, 0]; S.cup.ph = "play"; S.cup.log = [{ k: "liar", m: "duel", w: 0, p: 1 }]; S.game = "liar"; S.g = { ph: "end", r: 7, v: {}, due: 0 }; if (nx) T.act("p0", "next", null, 7); T.act("p0", "bill"); return S.players.map(p => p.wins + "/" + p.sips).sort().join() + S.rcp.cups.length; }; ok(go(0) === "0/2,1/01" && go(1) === "0/2,1/01", "直接結帳漏算 " + go(0) + " " + go(1));
  const T = mk(4, "liar"), S = T.S; T.act("p0", "cup", ["new"]); const C = S.cup; T.act("p0", "cup", ["match"]); C.ph = "pick"; C.mode = "team"; C.k = "brow"; T.drop("p3"); T.drop("p3", false, true); T.act("p0", "cup", ["go"]); ok(S.game !== "brow", "少一個人還是開了貼額頭");
}
{ // 打到一半才來的人不算這局；重開一晚觀眾歸零
  const T = mk(2, "far"), S = T.S; T.addPlayer("p9", "晚到", [0, 0]); T.end({ lose: [] }); ok(T.P("p9").rounds === 0 && T.P("p0").rounds === 1, "晚到的人多算一局"); S.fan = { k: { n: "觀眾", pt: 4, pick: "p0", at: 1, last: { id: 1, n: 2 } } }; T.act("p0", "fresh"); ok(S.fan.k.pt === 0 && !S.fan.k.pick && S.fan.k.n === "觀眾", "觀眾沒有歸零");
}
{ // 分數不能超過時間做得到的；拍錯不會變最快
  const T = mk(2, "run"), g = T.S.g; if (g.ph === "count") { clock = g.due + 1; T.pump(); } clock += 10000; A(T, "p0", "score", 5000); ok(T.S.g.v.p0 <= 156 && T.S.g.v.p0 > 100, "十秒跑了 " + T.S.g.v.p0);
}
{ // 酒蟲同時相撞同分：沒有人輸，也不看順序
  const N = await import("../shared/snake.js"); for (const L of [["p0", "p1"], ["p1", "p0"]]) { const w = N.newPit(L); L.forEach((id, i) => Object.assign(w.s[id], { x: 870 - i * 40, y: 850, a: i ? 0 : Math.PI, want: i ? 0 : Math.PI, n: 0, b: [] })); w.food = []; let n = 0; while (!N.stepPit(w, 1 / 30) && n++ < 60) w.food = []; const r = N.resultPit(w); ok(r.every(x => x.z >= 0) && r[0].z === r[1].z, "沒有同時出局"); const T = mk(2, "snake"); GAMES.snake.over(T, T.S.g, r); ok(!T.S.g.lose.length && T.P("p0").wins === 0, "同時相撞還有人輸"); }
}
{ // 拔河：拍子還沒到不能先報拉中；八個人全中也不會兩三拍就贏
  const G = await import("../shared/tug.js"); const w = G.newTug(["a"], ["b"]); ok(!G.hit(w, "a", 0, 2), "還沒到拍就拉中"); const z = G.newTug(["a"], [..."bcdefghi"]); let n = 0; for (const [i, b] of G.BEATS.entries()) { while (z.t < b && z.win === null) G.step(z, 1 / 60); if (z.win !== null) break; n++; for (const k of "abcdefghi") G.hit(z, k, i, 2); } ok(n >= 13, "八打一只撐 " + n + " 拍"); }
{ // 手機睡著就停下來
  const { Live } = await import("../shared/live.js"), R = Date.now; let t = 5e6; Date.now = () => t; const T = mk(2, "brawl"), L = new Live(T, () => {}, () => {}); T.S.g.ph = "play"; T.S.g.fs ||= {}; L.sync(); clearInterval(L.iv); if (L.w) { L.pre = false; L.msg("p0", { k: "i", x: 1, y: 0, n: 1 }); const b = L.w.b.p0, go = n => { for (let i = 0; i < n; i++) { t += 33; L.loop(); } }; go(5); ok(b.mx === 1, "正常要會走"); go(40); ok(b.mx === 0, "睡著了還在走"); L.msg("p0", { k: "i", x: 1, y: 0, n: 2 }); L.msg("p0", { k: "halt" }); ok(b.mx === 0, "halt"); } else ok(false, "沒有開場"); L.stop?.(); Date.now = R; }
{ // 射龍門沒選就算不信
  const T = mk(4, "gate"), t = T.S.g.t; A(T, t, "shoot", 1); clock += 10500; T.pump(); ok(Object.values(T.S.g.side).filter(x => x === "n").length === 3, "裝睡躲掉了"); }
{ // 地雷啤酒：人多時第一圈每人一瓶。數有幾個人開到
  let sum = 0, N = 300; for (let z = 0; z < N; z++) { const T = mk(12, "mine"), who = new Set, g = () => T.S.g; let n = 0; while (g().ph !== "end" && n++ < 60) { const t = g().t; if (g().ph === "give") A(T, t, "give", T.ids.find(i => i !== t)); else { who.add(t); A(T, t, "cap", [...Array(12).keys()].find(i => !g().op.includes(i))); } } sum += who.size; } ok(sum / N > 8.5, "十二人平均只有 " + sum / N + " 人開到"); console.log("地雷啤酒十二人，平均", (sum / N).toFixed(1), "人開到瓶"); }
{ // 貼額頭一隊一個人不能開；臥底第二輪只講三個；知己兩人猜錯自己喝；國王牌抓人有上限
  const T = mk(4, "far"); T.act("p0", "menu"); T.act("p0", "lob", "brow"); T.act("p0", "opt", GAMES.brow.tm.indexOf("pick")); T.act("p0", "side", ["p0", 0]); for (const p of ["p1", "p2", "p3"]) T.act("p0", "side", [p, 1]); ok(!T.act("p0", "start") && !T.S.game, "一打三還能開");
  const U = mk(9, "spy"), g = () => U.S.g; U.ids.forEach(p => A(U, p, "seen")); ok(g().od.length === 9, "第一輪全部講"); A(U, "p0", "tovote"); const civ = g().ids.filter(i => !g().spy.includes(i)), [x, y] = civ; U.ids.forEach(p => A(U, p, "vote", p === x ? y : x)); ok(g().ph === "out" && g().out.join() === x, "淘汰"); A(U, "p0", "more"); ok(g().od.length === 3 && g().od.includes(y) && !g().od.includes(x), "第二輪 " + g().od);
  const K = mk(2, "know"), t = K.S.g.t, o = t === "p0" ? "p1" : "p0"; A(K, t, "vote", [0, 0]); A(K, o, "vote", [1, 0]); ok(K.S.g.lose.join() === o, "兩人猜錯該自己喝");
  const Q = mk(3, "king"); Q.S.g.on = { 12: "p0" }; for (let i = 0; i < 40; i++) { clock += 5000; A(Q, "p0", "catch", [12, "p1"]); } ok(Q.P("p1").sips === 3, "國王牌抓了 " + Q.P("p1").sips); }
{ // 掛招牌：贏最多場的當冠軍，不是最後上場的
  const T = mk(6, "sign"), g = () => T.S.g; T.ids.forEach(p => A(T, p, "ink", [[1, 9, 1, 1, 900, 900]])); T.ids.forEach(p => { for (const n of ["一", "二", "三"]) A(T, p, "text", "店" + n + p); }); T.ids.forEach(p => A(T, p, "hang", [0, 0, 0])); const wn = {}; let n = 0; while (g().ph !== "end" && n++ < 30) { if (g().ph === "vote") { const last = !g().q.length, top = g().top, w = last ? 1 - top : top; wn[g().s[w]] = (wn[g().s[w]] || 0) + 1; T.ids.forEach(p => A(T, p, "vote", w)); } clock += 20000; T.pump(); } ok(g().ph === "end" && wn[g().champ] === Math.max(...Object.values(wn)) && wn[g().champ] === 4, "冠軍不是贏最多的 " + JSON.stringify(wn)); }
{ // 慢慢來的海龜湯：猜幾次，剩下的時間都不能變多
  const T = mk(4, "soup"), g = () => T.S.g; T.S.slow = 1; if (g().ph === "read") { GAMES.soup.open(T, g()); } const by = T.ids.find(i => i !== g().t); let was = g().endAt - clock; ok(was > 6e5, "慢慢來沒有加時間"); for (let i = 0; i < 5; i++) { clock += 5000; A(T, by, "know"); ok(g().ph === "guess", "猜"); clock += 4000; A(T, g().t, "near"); const now = g().endAt - clock; ok(now <= was, "時間變多了 " + was + " " + now); was = now; } ok(!("raw" in g()), "多餘的欄位"); }
{ // 人多也不會一個人喝到爆
  for (const [k, cap] of [["letter", 4], ["gossip", 5]]) for (let z = 0; z < 25; z++) { const T = new Table(freshState("room")); for (let i = 0; i < 12; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0], true); T.S.host = "p0"; T.act("p0", "lob", k); T.act("p0", "start"); let n = 0; while (T.S.g.ph !== "end" && n++ < 9000) { clock += 250; T.pump(); if (k === "letter" && T.S.g.ph === "show") A(T, "p0", "more"); } const m = Math.max(...T.S.players.map(p => p.sips)); ok(T.S.g.ph === "end" && m <= cap, k + " 一個人喝了 " + m); } }
{ // 喊菜：拿著單不喊的人也要算
  const G = await import("../shared/shout.js"); const ids = ["a", "b", "c", "d"], w = G.newShout([ids], G.panels(ids, a => a)); let n = 0; while (w.win === null && n++ < 9000) { w.kit[0].heat = 0; w.kit[0].fire = null; G.step(w, 1 / 30); for (const h of ids.slice(1)) { const o = w.p[h].o; if (o) G.press(w, o.q, w.p[o.q].i.indexOf(o.i), o.v); } } const L = ids.map(i => w.p[i].late); ok(L[0] > 0 && L[0] === Math.max(...L) && L.filter(x => x === L[0]).length === 1, "不喊的人沒有墊底 " + L); }
{ // 匿名信：最後一封是電腦自己寫的，也要投得出去
  const T = new Table(freshState("room")); ["a", "b"].forEach(i => T.addPlayer(i, i, [0, 0], true)); T.S.game = "letter"; T.S.g = { ph: "read", box: [["a", "x"], ["b", "y"]], i: 1, v: {}, r: 1 }; ok(GAMES.letter.bot(T, T.S.g, "b")[1] === "b", "電腦卡在自己的信"); }
{ // 有人放著手機不動：只差一個就倒數直接開，不會整桌一直等
  for (const k of ["likely", "never", "minor", "fib", "shrimp", "bowl", "gate", "letter"]) for (let z = 0; z < 4; z++) {
    const T = new Table(freshState("room")); for (let i = 0; i < 5; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0], i > 0); T.S.host = "p1"; T.act("p1", "lob", k); T.act("p1", "start"); const ph = T.S.g.ph, r = T.S.g.r; let n = 0, saw = 0; while (T.S.g.r === r && T.S.g.ph === ph && n++ < 600) { clock += 250; T.pump(); if (T.S.g.r === r && T.S.g.late) { saw = 1; ok(T.dueAt() <= T.S.g.late[1], "鬧鐘沒設"); ok(T.viewFor("p2").g.late, "畫面拿不到倒數"); } }
    ok(n < 600, k + " 一個人不動就卡住"); ok(saw || k === "gate", k + " 沒有倒數"); }
  { const T = mk(4, "likely"); for (const p of ["p0", "p1"]) A(T, p, "vote", "p0"); const a = T.viewFor("p0").g.late[1] - clock; A(T, "p2", "vote", "p0"); const b = T.viewFor("p0").g.late[1] - clock; ok(a === 60000 && b === 20000, "倒數沒有馬上更新 " + a + " " + b); }
  const T = mk(5, "liar"); const t = T.S.g.t; clock += 100000; T.pump(); clock += 61000; T.pump(); ok(T.S.g.t !== t || T.S.g.ph !== "bid", "吹牛骰輪到的人不動");
  const L = new Table(freshState("local")); for (let i = 0; i < 4; i++) L.addPlayer("p" + i, "玩" + i, [0, 0]); L.S.host = "p0"; L.act("p0", "lob", "minor"); L.act("p0", "start"); L.S.g.v = { p0: 1, p1: 1, p2: 0 }; L.pump(); ok(!L.S.g.late, "一支手機不能催"); }
{ // 分隊人數差很多：電腦來補，成績算進那一隊
  const { sideOf } = await import("../shared/games.js"); for (const k of ["brawl", "tag", "seat", "snake", "sumo"]) { const T = new Table(freshState("room")); for (let i = 0; i < 4; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.S.side = { p0: 0, p1: 1, p2: 1, p3: 1 }; T.act("p0", "lob", k); T.act("p0", "opt", 2); T.act("p0", "start"); if (T.S.g.ph === "ready") T.act("p0", "go", null, T.S.g.r); const g = T.S.g, all = [...g.order, ...Object.keys(g.cpu || {})], A = all.filter(i => sideOf(g, i) === 0).length; ok(all.length === 6 && A === 3, k + " 沒有補平 " + A + "/" + all.length);
    const r = all.map((id, i) => ({ id, tm: sideOf(g, id), cap: sideOf(g, id) ? 1 : 5, ko: 0, pt: sideOf(g, id) ? 1 : 5, rd: sideOf(g, id) ? i : 99, hp: 1, z: sideOf(g, id) ? i : -1, n: 3 })).sort((a, b) => a.tm - b.tm); GAMES[k].over(T, g, r); ok(T.S.g.winner === 0 && T.S.g.lose.length === 3 && T.S.g.lose.every(i => i !== "p0"), k + " 補位後結算不對 " + JSON.stringify(T.S.g.lose)); ok(T.S.g.tab.every(x => T.P(x.id)), k + " 電腦上了排行"); } }
{ // 今晚規矩：同一條規矩一個人最多兩口
  const T = mk(4, "deep"); T.S.law = { id: "x", ph: "on", by: "p0", q: "不能說不", n: 0, got: {} }; for (let i = 0; i < 6; i++) { clock += 7000; T.act("p0", "law", ["got", "p1"]); } ok(T.P("p1").sips === 2, "規矩一直罰同一個人 " + T.P("p1").sips); const seen = new Set(); for (let i = 0; i < 12; i++) { seen.add(T.S.g.t); T.act("p0", "next", null, T.S.g.r); } ok(seen.size === 4, "深聊沒有輪到每個人"); }
{ // 抓交替：每題都答對就不用喝
  const { judge } = await import("../shared/haunt.js"); const ids = ["a", "b", "c"]; ok(!judge({ ids, pos: { a: 30, b: 20, c: 20 }, dead: {}, n: 10 }).lose.length, "全對還要喝"); ok(judge({ ids, pos: { a: 30, b: 20, c: 12 }, dead: {}, n: 10 }).lose.join() === "c", "答錯的人沒喝"); }
{ // 真的酒桌會發生的事
  { const T = mk(3, "draw"); T.act("p0", "start"); const g0 = T.S.g; T.act(g0.t, "word", 0, g0.r); const o = T.ids.filter(i => i !== T.S.g.t); T.act(o[0], "say", T.S.g.word, T.S.g.r); T.addPlayer("new", "遲到", [0, 0]); while (T.S.g.ph !== "end") { clock += 1000; T.pump(); } ok(!T.P("new").sips && T.P(o[1]).sips === 1 && !T.S.g.lose.includes("new"), "剛坐下就被罰"); ok(T.S.g.ex.includes("new"), "沒說為什麼不罰"); }
  { const T = mk(3, "react"); T.drop("p2", false, true); let n = 0; while (T.S.g.ph !== "end" && n++ < 4000) { clock += 100; for (const p of ["p0", "p1"]) if (T.S.g.ph === "hit") A(T, p, "slap", p === "p0" ? 200 : 400); T.pump(); } ok(T.S.g.ph === "end" && !T.P("p2").sips && T.S.g.lose.join() === "p1", "回家的人還在喝 " + T.S.g.lose); }
  { const T = mk(2, "roach"); clock += 3500; T.pump(); T.hint = { p1: [T.S.g.seed, 2] }; clock += 4000; T.lost("p1"); A(T, "p0", "score", 10); let n = 0; while (T.S.g.ph !== "end" && n++ < 400) { clock += 500; T.pump(); } ok(T.S.g.ph === "end" && !T.P("p1").sips && !T.S.g.lose.length && T.S.g.ex.includes("p1") && T.S.g.void === "few", "接電話就被判輸"); }
  { const T = mk(3, "roach"); clock += 3500; T.pump(); T.lost("p1"); clock += 9000; T.addPlayer("p1", "玩家1"); for (const [p, v] of [["p0", 9], ["p1", 1], ["p2", 5]]) A(T, p, "score", v); ok(T.S.g.ph === "end" && !T.P("p1").sips && T.S.g.lose.join() === "p2", "斷線九秒回來還是墊底 " + T.S.g.lose); }
  { const T = mk(4, "deep"); T.act("p0", "menu"); ok(!T.act("p1", "lead"), "房主還在就被搶走"); clock += 95000; ok(T.act("p1", "lead") && T.S.host === "p1" && T.S.owner === "p0", "房主不在接不了手"); ok(!T.act("p2", "lead"), "馬上又被搶"); ok(T.act("p0", "lead") && T.S.host === "p0", "開桌的人拿不回來"); }
  { const T = new Table(freshState("room")); T.addPlayer("a", "小明", [0, 0]); T.addPlayer("b", "小明", [0, 0]); T.addPlayer("c", "阿華", [0, 0]); ok(T.P("b").name === "小明2", "同名分不出來"); T.addPlayer("b", "小明", [0, 0]); ok(T.P("b").name === "小明2", "重連名字會變"); T.S.host = "c"; Object.assign(T.P("a"), { sips: 2, rounds: 4, wins: 1, owe: 1, k: { c: [1, 2] } }); T.P("c").k = { a: [2, 3] }; ok(!T.act("c", "same", ["a", "b"]), "人還在線上不能合併"); T.lost("a"); ok(T.act("c", "same", ["a", "b"]), "接不回紀錄"); const b = T.P("b"); ok(!T.P("a") && b.sips === 2 && b.rounds === 4 && b.owe === 1 && b.k.c[1] === 2 && T.P("c").k.b[1] === 3 && b.name === "小明", "紀錄沒接好"); T.S.host = "c"; ok(T.act("c", "kick", "b") && T.P("b")?.sips === 2 && !T.on("b"), "請離席會洗掉紀錄"); }
  { const T = new Table(freshState("room")); T.addPlayer("a", "甲", [0, 0]); T.addPlayer("b", "乙", [0, 0]); ok(!T.act("b", "lead"), "剛開桌就能搶房主"); clock += 91000; ok(T.act("b", "lead"), "過了一分半還接不了"); }
  { const T = mk(4, "far"); A(T, "p0", "num", 5); T.act("p0", "open", null, T.S.g.r); T.addPlayer("x", "晚來", [0, 0]); T.drop("p0", false, true); ok(T.S.g.ph === "end", "猜過的人都走了就卡住 " + T.S.g.ph); }
  { const T = mk(2, "deep"); T.P("p0").owe = 2; T.act("p0", "pay", 2); T.act("p0", "pay", 2); ok(T.P("p0").owe === 1, "連點兩下還了兩口"); } }
// 規則漏洞：必勝打法、離席改變結果、結算講錯
{ const R = (k, n, o) => mk(n, k, o), G = T => T.S.g;
  { const { badClue } = await import("../shared/games.js"); for (const w of ["ABDGKMP", "甲乙丙", "一三五", "ㄅㄆㄇㄈ", "12", "ＡＢＣＤ"]) ok(badClue(w), "可以拿來報位置 " + w); for (const w of ["海邊", "KTV", "迪士尼", "嗯嗯嗯", "唱KTV", "一"]) ok(!badClue(w), "正常的詞不能用 " + w);
    const T = R("cipher", 4), g = G(T), cap = g.cap[g.tm]; g.words = Array.from({ length: 20 }, (_, i) => "詞" + i + "號"); A(T, cap, "clue", ["ABDGKMP", 7]); ok(G(T).ph === "clue", "字母暗號"); A(T, cap, "clue", ["海邊", 7]); ok(G(T).ph === "clue", "一次報七個"); A(T, cap, "clue", ["海邊", 3]); ok(G(T).ph === "guess", "正常暗號"); }
  { const T = R("far", 2); G(T).a = 100; A(T, "p0", "num", 9999999999); A(T, "p1", "num", 80); ok(G(T).ph === "end" && G(T).lose.join() === "p0", "兩個人亂猜最大還贏 " + G(T).ph + G(T).lose); }
  { const T = R("brow", 5); T.act("p0", "menu"); T.act("p0", "lob", "brow"); T.act("p0", "opt", GAMES.brow.tm.indexOf("pick")); ["p0", "p1"].forEach(p => T.act("p0", "side", [p, 0])); ["p2", "p3", "p4"].forEach(p => T.act("p0", "side", [p, 1])); ok(T.act("p0", "start") && G(T)?.A, "二打三開不了"); T.drop("p1", false, true); ok(!G(T) && T.S.lob === "brow", "剩一個人的隊直接判輸"); }
  { const T = R("sneak", 4), g = G(T); Object.assign(g, { ph: "vote", card: { p0: "thief", p1: "guest", p2: "guest", p3: "cam" }, v: { p1: "p0", p2: "p0", p3: "p1" } }); T.drop("p0", false, true); ok(G(T).ph === "night" && ["p1", "p2", "p3"].every(p => !T.P(p).sips), "賊跑了，抓對的人還要喝"); }
  { const T = R("bomb", 4); A(T, G(T).t, "light"); Object.assign(G(T), { t: "p3", dir: -1, last: null }); T.drop("p3", false, true); ok(G(T).t === "p2", "反方向傳錯人"); }
  { const T = R("bomb", 5); A(T, G(T).t, "light"); Object.assign(G(T), { t: "p1", last: "p0", lt: clock, nv: [], q: "x" }); A(T, "p2", "no"); T.drop("p2", false, true); ok(!G(T).nv.length, "走掉的人喊的還算"); G(T).nv = ["p3", "p4"]; }
  { const T = R("soup", 4), g = G(T); g.st = ["p1"]; g.k = { p1: 2 }; const w = T.ids.find(i => i !== g.t); g.st = [w]; g.k = { [w]: 2 }; T.drop(w); T.addPlayer(w); ok(G(T).st.includes(w) && G(T).k[w] === 2, "斷線回來星星不見"); }
  { const T = R("mine", 3); T.addPlayer("x", "晚來", [0, 0]); const g = G(T), t = g.t; A(T, t, "treat", [0, "x"]); A(T, "x", "no"); ok((G(T).sc.x || 0) === T.P("x").sips, "寫喝了但沒喝"); }
  { const T = R("quip", 4), g = G(T); GAMES.quip.open(T, g); const d = G(T).D[0].p, out = T.ids.filter(i => !d.includes(i)), n = () => T.viewFor("tv").g.need.length, a = n(); T.drop(out[0], false, true); ok(n() === a, "投票人數變了，看得出誰是作者 " + a + " " + n()); }
}

{ const R = (k, n) => mk(n, k), G = T => T.S.g, wait = T => { for (let i = 0; i < 130 && G(T).ph !== "end"; i++) { clock += 1000; T.pump(); } };
  { // 放著手機不動不能最安全
    const T = R("never", 5); for (const p of ["p1", "p2", "p3", "p4"]) { A(T, p, "vote", 0); A(T, p, "cnt", 0); } wait(T); ok(G(T).ph === "end" && T.P("p0").sips === 1 && G(T).nap.join() === "p0", "掛機沒喝 " + T.P("p0").sips);
    const Z = R("know", 5), t = G(Z).t, o = Z.ids.filter(i => i !== t); A(Z, t, "vote", [0, 0]); A(Z, o[0], "vote", [1, 0]); A(Z, o[1], "vote", [0, 0]); A(Z, o[2], "vote", [0, 0]); wait(Z); ok(Z.P(o[3]).sips === 1 && Z.P(o[0]).sips === 1 && Z.S.sip.who.length === 2, "跟輸的人一起喝 " + JSON.stringify(Z.S.sip));
    const Y = R("minor", 5); Y.addPlayer("x", "晚來", [0, 0]); [0, 0, 0, 1].forEach((v, i) => A(Y, "p" + i, "vote", v)); A(Y, "p4", "vote", 0); wait(Y); ok(!Y.P("x").sips, "晚來的發呆不能罰");
    const X = R("never", 5); for (const p of ["p1", "p2", "p3", "p4"]) { A(X, p, "vote", 0); A(X, p, "cnt", 0); } X.act("p0", "open", null, G(X).r); ok(!X.P("p0").sips, "房主說不算他們就不罰");
  }
  { const T = R("spy", 5), g = G(T); Object.assign(g, { md: 1, spy: ["p0"], out: ["p0"], ph: "guess", t: "p0", last: "p0", vt: {}, w: ["珍奶", "你是白板"] }); T.drop("p1", false, true); ok(G(T).ph === "guess", "別人走了，白板就沒得猜"); }
  { const T = R("haunt", 4), g = G(T); Object.assign(g, { ph: "show", over: 1, n: 5, pos: { p0: 15, p1: 10, p2: 8, p3: 3 }, dead: { p3: 1 }, ev: { swap: [], got: [], hit: [] }, due: clock + 100 }); T.drop("p3", true, true); clock += 200; T.pump(); ok(G(T).ph === "end" && !T.P("p2").sips, "鬼走了改罰活人"); }
  { const T = R("liar", 3), g = G(T); Object.assign(g, { bid: [2, 4, "p1"], t: "p2" }); T.drop("p2", false, true); ok(!G(T).bid, "骰子少了還照舊喊的算"); }
  { const T = R("minor", 4); [0, 0, 1, 1].forEach((v, i) => A(T, "p" + i, "vote", v)); const b = G(T).cnt.join(); T.drop("p3"); ok(G(T).cnt.join() === b, "票數變了會洩漏他選哪邊"); T.addPlayer("p3"); A(T, "p3", "vote", 1); ok("p3" in G(T).v, "回來還能換邊"); }
  { const T = R("never", 2); A(T, "p0", "vote", 0); A(T, "p0", "cnt", 0); A(T, "p1", "vote", 1); A(T, "p1", "cnt", 1); ok(G(T).lose.join() === "p0", "兩個人固定猜零還是會喝 " + G(T).lose); }
  { const T = R("never", 4); A(T, "p0", "vote", 1); A(T, "p0", "cnt", 4); T.drop("p3", false, true); ok(!("p0" in G(T).v), "不可能的人數要重猜"); }
  { const T = R("sign", 4), p = T.ids[1]; A(T, p, "ink", [[0, 9, 1, 1, 200, 200]]); const had = p in G(T).v; T.drop(p); T.addPlayer(p); ok(had && p in G(T).v, "畫完斷線回來要算交了"); }
  { const T = R("timer", 3), g = G(T); Object.assign(g, { rd: 2, goal: 800, sum: { p0: 0, p1: 0, p2: 0 } }); A(T, "p2", "dare", 1); A(T, "p2", "score", 900); T.drop("p2"); T.addPlayer("p2"); ok(G(T).dr.p2 === 1, "賭輸離席洗掉"); }
  { const T = R("tug", 3), g = G(T), one = g.A.length === 1 ? g.A[0] : g.B[0]; T.drop(one, false, true); clock += 5000; T.pump(); ok(!G(T) || G(T).A.length && G(T).B.length, "空隊開打"); }
}

{ const N = await import("../shared/snake.js"), w = N.newPit(["a", "b"]); let warn = 0, t = 0; Object.assign(w.s.a, { x: 700, y: 850, b: [] }); w.s.b.alive = true; while (w.s.a.alive && t++ < 900) { N.steer(w, "a", w.s.a.a + 1); Object.assign(w.s.b, { x: 1300, y: 850, b: [], sx: undefined }); N.stepPit(w, 1 / 30); if (N.snapPit(w).h.length) warn++; } ok(!w.s.a.alive && warn > 40 && t / 30 < 9, "原地繞圈還是最安全 " + t + " " + warn);
  const q = N.newPit(["a", "b"]); Object.assign(q.s.a, { x: 700, y: 850, b: [] }); for (let i = 0; i < 170; i++) { N.steer(q, "a", q.s.a.hot > 0 ? 0 : q.s.a.a + 1); Object.assign(q.s.b, { x: 850, y: 300, b: [], sx: undefined }); N.stepPit(q, 1 / 30); } ok(q.s.a.alive, "看到滾泡走開還是死"); }
// 房間節奏與暗號
{
  const { CODE } = await import("../shared/content.js");
  const { hitWord, badClue } = await import("../shared/games.js");
  const T = mk(4, "cipher"), g = T.S.g, d = GAMES.cipher;
  const team = [g.A, g.B][g.tm], cap = g.cap[g.tm], mate = team.find(i => i !== cap);
  const hint = (words, key) => d.bot(T, { ...g, words, key }, cap)[1];
  for (const word of CODE) {
    const [w, n] = hint([word], [g.tm]);
    ok(w && w !== "嗯嗯嗯" && !w.endsWith("個字") && n === 1 && !badClue(w) && !hitWord({ words: [word], op: {} }, w), "提示：" + word);
  }
  ok(hint(["未來題"], [g.tm])[0] === "三個字", "新題也有提示");
  ok(hint(["鳳梨", "草莓"], [g.tm, 3])[0] === "旺來", "水果也可能是假酒，要換提示");
  g.words = ["香蕉", "西瓜", "牛", "羊", "港口", "警察"];
  g.key = [g.tm, g.tm, g.tm, 3, 1 - g.tm, 2];
  const clue = d.bot(T, g, cap)[1];
  ok(clue.join() === "水果,2", "不把假酒算成一組");
  A(T, cap, "clue", clue);
  ok(T.viewFor(mate).g.key.every(k => k === null), "暗號不帶答案");
  T.P(mate).bot = true;
  for (let j = 0; j < 2; j++) {
    const at = T.dueAt();
    ok(at < g.due && at > clock, "猜中後接著猜");
    clock = at; T.pump();
    ok(Object.keys(g.op).length === j + 1 && g.last < 2, "隊友能照暗號猜");
  }
  clock = T.dueAt(); T.pump();
  ok(g.ph === "clue" && g.tm !== g.key[0], "猜完讓對面接手");
}
{
  const T = mk(5, "spy"), g = T.S.g;
  for (const p of T.ids) A(T, p, "seen");
  A(T, "p0", "tovote");
  for (const p of T.ids) A(T, p, "vote", p === "p0" || p === "p2" ? "p1" : p === "p4" ? "p3" : "p0");
  A(T, "p0", "more");
  ok(g.od.slice().sort().join() === "p0,p1,p3", "平票只請得票前三再說");
  A(T, "p0", "tovote");
  ok(GAMES.spy.need(T, g).length === 5, "沒補述的人仍能投票");
}
{
  const T = mk(10, "chain"), g = T.S.g;
  Object.assign(g, { ph: "show", k: 0, b: 0 });
  GAMES.chain.tick(T, g); ok(g.due - clock === 2100, "中間頁快翻");
  g.k = g.n - 2; GAMES.chain.tick(T, g); ok(g.due - clock === 5500, "留時間看結尾");
}
{
  const T = mk(4, "letter"), g = T.S.g;
  for (const p of T.ids) A(T, p, "text", "信" + p);
  for (const p of T.ids) A(T, p, "vote", g.box[0][0]);
  ok(g.ph === "show" && g.due - clock === 8400, "全猜中留八秒");
  clock = g.due; T.pump();
  for (const p of T.ids) A(T, p, "vote", p === g.box[2][0] ? g.box[1][0] : g.box[3][0]);
  ok(g.ph === "show" && g.due - clock === 6400, "一般信件六秒");
}
{
  const T = mk(4, "gossip"), g = T.S.g;
  for (const p of T.ids) A(T, p, "pick", T.next(p));
  A(T, g.t, "buy");
  ok(g.ph === "show" && g.due - clock === 4300, "直接揭題停四點三秒");
}
{
  const T = mk(4, "brow"), g = T.S.g;
  A(T, g.t, "cat", g.ops[0]); clock = g.due; T.pump();
  A(T, g.t, "mark", [0, 1]); clock = g.due; T.pump();
  ok(g.ph === "recap" && g.due - clock === 6000, "短清單六秒");
  clock += 4500; A(T, g.t, "fix", 0);
  ok(g.due - clock === 6000 && g.n === 0, "改分補足六秒");
}
for (const k of ["quip", "sign"]) {
  const T = mk(4, k), g = T.S.g;
  while (g.ph !== "vote" && g.due) { clock = g.due; T.pump(); }
  const duel = split => {
    const voters = GAMES[k].need(T, g);
    voters.forEach((p, i) => A(T, p, "vote", split ? i % 2 : 0));
    ok(g.ph === "show", k + " 揭票");
    return g.due - clock;
  };
  const fast = duel(false); clock = g.due; T.pump();
  const close = duel(true);
  ok(close > fast && fast > 3600, k + " 平手保留揭曉時間");
}
console.log(bad ? `新規則：${bad} 個問題` : "新規則 ok"); process.exit(bad ? 1 : 0);
