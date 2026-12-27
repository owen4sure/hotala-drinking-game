// 觀眾席：猜誰喝、合起來一票、看不到秘密
import { Table, freshState } from "../shared/engine.js"; import { Crowd, SEATS } from "../shared/crowd.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗", m); } };
const K = i => "fan" + String(i).padStart(12, "0"), A = (T, p, a, x) => T.act(p, a, x, T.S.g.r);
const mk = (n, k, f) => { const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; const C = new Crowd(T), L = []; C.here = () => L; for (let i = 0; i < f; i++) { ok(C.join(K(i), "觀" + i), "入席"); L.push(K(i)); } if (k) { T.act("p0", "lob", k); T.act("p0", "start"); } return [T, C, L]; };
{ const [T, C, L] = mk(4, "king", 3); ok(C.pick(K(0), "p1") && C.pick(K(1), "p2") && !C.pick(K(2), "沒這人") && !C.pick("別人", "p1"), "猜");
  clock += 5000; ok(C.pick(K(2), "p1"), "晚猜"); clock += 1000; T.drink(["p1"], 1); ok(C.settle() && !C.settle(), "只結一次"); ok(C.view(K(0)).pt === 2 && C.view(K(0)).pick === null && C.view(K(1)).pt === 0 && C.view(K(1)).last.n === 0, "對答案"); ok(C.view(K(2)).pick === "p1" && C.view(K(2)).pt === 0, "三秒內改的留到下次");
  clock += 5000; T.drink(["p1", "p0"], 1); C.settle(); ok(C.view(K(2)).pt === 1, "兩個人喝只加一分"); ok(C.sum().n === 3 && C.sum().top[0].join() === "觀0,2", "排名"); const s = JSON.stringify(T.viewFor("p1")); ok(!s.includes(K(0)) && !s.includes("fsip"), "觀眾代號不外流");
  C.pick(K(0), "p3"); T.drop("p3"); ok(C.view(K(0)).pick === null, "猜的人走了"); ok(C.join(K(0), "觀0") && C.view(K(0)).pt === 2, "回來分數還在"); while (L.length < SEATS) { const k = K(L.length); ok(C.join(k, "多"), "還有位子"); L.push(k); } ok(!C.join(K(999), "多"), "坐滿"); }
for (const game of ["quip", "sign"]) for (const votes of [[1, 1, 0], [0, 1], []]) {
  const [T, C] = mk(4, game, 3); let n = 0; while (T.S.g.ph !== "vote" && n++ < 9) { clock += 200000; T.pump(); } ok(T.S.g.ph === "vote", game + " 到投票");
  ok(!C.vote(K(0), T.S.g.r - 1, 0) && !C.vote(K(0), T.S.g.r, 5), "亂投不收"); votes.forEach((x, i) => ok(C.vote(K(i), T.S.g.r, x), "投")); const need = T.viewFor("tv").need; T.S.g.need; for (const p of T.ids) A(T, p, "vote", 0); const v = game === "quip" ? T.S.g.D[T.S.g.i].v : T.S.g.sv; ok(T.S.g.ph === "show", "開票"); ok(v.fans === (votes.length === 3 ? 1 : undefined), `${game} 多數決 ${votes} → ${v.fans}`); ok(Object.keys(v).length === 2 + (votes.length === 3), "玩家的票都在"); }
{ const [T] = mk(4, "quip", 0); T.crowd = null; let n = 0; while (T.S.g.ph !== "end" && n++ < 40) { clock += 200000; T.pump(); } ok(T.S.g.ph === "end", "沒有觀眾照樣玩完"); }
console.log(bad ? `觀眾席：${bad} 個問題` : "觀眾席 ok"); process.exit(bad ? 1 : 0);
