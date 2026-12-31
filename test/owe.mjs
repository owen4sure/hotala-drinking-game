// 欠酒帳：同一口只能欠一次、還完就沒了、別人的不能亂欠
import { Table, freshState } from "../shared/engine.js";
const T = new Table(freshState("room"), { onEnd() {} }); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("失敗：" + m); } };
for (const i of ["a", "b"]) T.addPlayer(i, i, [0, 0]); T.S.game = "mine"; T.drink(["a"], 2, "x"); T.S.game = null; const id = T.S.sip.id;
ok(!T.act("b", "owe", id), "沒輪到喝的人不能欠"); ok(!T.act("a", "owe", "zzz"), "編號不對不能欠"); ok(T.act("a", "owe", id) && T.P("a").owe === 2, "欠兩口"); ok(!T.act("a", "owe", id), "同一次不能欠兩遍");
T.act("a", "pay"); T.act("a", "pay"); ok(T.P("a").owe === 0 && !T.act("a", "pay"), "還完就不能再還"); T.drink(["a"], 1); T.act("a", "owe", T.S.sip.id); T.act("a", "fresh"); ok(!T.P("a").owe, "新的一晚從零開始");
console.log(bad ? `有 ${bad} 項不對` : "欠酒帳正確"); process.exit(bad ? 1 : 0);
