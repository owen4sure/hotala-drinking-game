// 射龍門：選邊、開牌、指定、陪喝、逾時、離席、一支手機
import { Table, freshState } from "../shared/engine.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗", m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + " " + JSON.stringify(a));
const mk = (n, mode = "room") => { const T = new Table(freshState(mode)); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", "gate"); T.act("p0", "start"); return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), go = (T, ms) => { clock += ms; T.pump(); };
const seen = {}; for (let z = 0; z < 600; z++) {
  const T = mk(5), g = () => T.S.g, t = g().t, [a, b, c, d] = T.ids.filter(i => i !== t); A(T, a, "stand", "y"); A(T, b, "stand", "n"); A(T, c, "stand", "n"); A(T, t, "stand", "n"); ok(!(t in g().v), "射的人不能選邊"); eq(T.viewFor(a).g.v[b], 1, "開牌前看不到別人選哪邊"); eq(T.viewFor(a).g.v[a], "y", "看得到自己選的");
  A(T, a, "shoot", 3); ok(!g().bet, "別人不能射"); A(T, t, "shoot", 9); ok(!g().bet, "亂押"); A(T, t, "shoot", 3); A(T, t, "shoot", 1); eq(g().bet, 3, "押了不能改"); eq(g().ph, "bet", "等還沒選的"); if (z % 2) A(T, d, "stand", "y"); else go(T, 10500); ok(g().ph === "flip" && g().c !== null, "開牌"); go(T, 2600);
  const o = g().out, y = z % 2 ? [a, d] : [a]; seen[o] = (seen[o] || 0) + 1;
  if (o === "in") { eq([g().ph, g().ok], ["give", T.ids.filter(i => i === b || i === c)], "只能挑不信的"); A(T, t, "give", a); eq(g().ph, "give", "不能點挺他的"); A(T, b, "give", c); eq(g().ph, "give", "別人不能點"); A(T, t, "give", c); eq([g().ph, g().lose, T.S.sip.n], ["end", [c], 3], "指定"); }
  else { eq([...g().lose].sort(), [t, ...y].sort(), "挺他的陪喝"); eq(T.S.sip.n, o === "post" ? 4 : 3, "幾口"); }
}
ok(seen.in > 100 && seen.miss > 50 && seen.post > 20, "三種結果都有 " + JSON.stringify(seen));
{ const T = mk(3), t = T.S.g.t; A(T, t, "fold"); ok(T.S.g.ph === "end" && T.S.sip.n === 1, "不敢射"); }
for (const w of ["bet", "flip", "give"]) for (let z = 0; z < 60; z++) { const T = mk(4), g = () => T.S.g, t = g().t; A(T, t, "shoot", 1); if (w !== "bet") go(T, 10500); if (w === "give") go(T, 2600); if (g().ph !== w) continue; T.drop(z % 2 ? t : T.ids.find(i => i !== t), false, true); let n = 0; while (g().ph !== "end" && n++ < 30) { ok(T.on(g().t), "輪到不在的人 " + w); if (g().ph === "bet" && !g().bet) A(T, g().t, "shoot", 1); if (g().ph === "give") A(T, g().t, "give", g().ok[0]); go(T, 11000); } ok(g().ph === "end", w + " 時走一個人就卡住"); }
for (let z = 0; z < 40; z++) { const T = mk(3, "local"), g = () => T.S.g; A(T, g().t, "shoot", 2); eq(g().ph, "flip", "一支手機不用選邊"); go(T, 2600); if (g().ph === "give") A(T, g().t, "give", T.ids.find(i => i !== g().t)); eq(g().ph, "end", "一支手機玩完"); }
// 命運酒瓶：全桌評分、平手算過、換一題、逾時、離席、一支手機
const mb = (n, mode) => { const T = mk(n, mode); T.act("p0", "menu"); T.act("p0", "lob", "bottle"); T.act("p0", "start"); A(T, T.S.g.from, "spin"); go(T, 4400); return T; };
for (const [v, pass] of [["yyn", 1], ["ynn", 0], ["yn", 1], ["", 1], ["n", 0], ["nnn", 0]]) { const T = mb(4), g = () => T.S.g, t = g().t, O = T.ids.filter(i => i !== t); A(T, O[0], "kind", "ask"); eq(g().ph, "choose", "別人不能選"); A(T, t, "kind", "dare"); const q = g().q; A(T, t, "swap"); ok(g().q !== q, "換一題"); const q2 = g().q; A(T, t, "swap"); eq(g().q, q2, "只能換一次"); A(T, t, "done"); eq(g().ph, "judge", "請評分"); A(T, t, "rate", "y"); ok(!(t in g().v), "不能評自己"); A(T, O[0], "rate", "z"); ok(!Object.keys(g().v).length, "亂評"); [...v].forEach((x, i) => A(T, O[i], "rate", x)); if (v.length < 3) go(T, 16000); eq([g().ph, g().ok, g().lose.length], ["end", pass, pass ? 0 : 1], "評分 " + v); if (!pass) eq(T.S.sip.n, 1, "敷衍喝一口"); }
{ const T = mb(3), t = T.S.g.t; A(T, t, "kind", "ask"); A(T, t, "drink"); eq([T.S.g.ph, T.S.sip.n], ["end", 2], "放棄喝兩口"); }
{ const T = mb(3, "local"), t = T.S.g.t; A(T, t, "kind", "ask"); A(T, t, "done"); ok(!T.S.g.due, "一支手機不倒數"); A(T, t, "rate", "n"); eq([T.S.g.ph, T.S.g.ok], ["end", 0], "一支手機一起評"); }
{ const T = mb(3), g = () => T.S.g, t = g().t, O = T.ids.filter(i => i !== t); A(T, t, "kind", "ask"); A(T, t, "done"); A(T, O[0], "rate", "y"); T.drop(O[1], false, true); eq(g().ph, "end", "沒評的人走了就直接算"); }
console.log(bad ? `射龍門：${bad} 個問題` : `射龍門、命運酒瓶 ok ${JSON.stringify(seen)}`); process.exit(bad ? 1 : 0);
