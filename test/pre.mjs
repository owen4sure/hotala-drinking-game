// 倒數時就看得到大家站哪：位置和開始那一刻一樣、倒數中不能動不能打、有人離開會重排
import { Table, freshState } from "../shared/engine.js"; import { Live } from "../shared/live.js";
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("✗", m); } }, wait = ms => new Promise(r => setTimeout(r, ms));
const POS = { snake: m => m.s.map(s => [s[0], s[1], s[2]]), def: m => (m.b || m.p).map(b => [b[0], b[1], b[2]]) };
const got = async o => { for (let i = 0; i < 200 && !o.length; i++) await wait(25); };
await Promise.all(["brawl", "tag", "seat", "tank", "splash", "dodge", "gun", "snake"].map(async k => {
  const T = new Table(freshState("room")), out = []; for (let i = 0; i < 5; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", k); T.act("p0", "start"); if (T.S.g.ph === "ready") T.act("p0", "go", null, T.S.g.r); ok(T.S.g.ph === "count", k + " 沒有倒數 " + T.S.g.ph);
  const L = new Live(T, m => out.push(m), () => {}); L.sync(); await got(out); const a = out.at(-1), pos = POS[k] || POS.def; ok(out.length >= 1 && a.k === k && (k === "seat" || a.r === T.S.g.r) && !a.e.length, k + " 倒數時沒送位置"); ok(pos(a).filter(v => v[0].startsWith?.("p")).length >= 5, k + " 有人沒出現 " + JSON.stringify(pos(a)).slice(0, 120));
  L.msg("p0", { k: "i", x: 1, y: 0, a: 1, n: 1, rd: 1 }); L.msg("p0", { k: "f", a: 0, s: 1, rd: 1 }); out.length = 0; await got(out); ok(JSON.stringify(pos(out.at(-1))) === JSON.stringify(pos(a)), k + " 倒數時就動了");
  const w = L.w;  out.length = 0; await got(out); const c = out.at(-1), w2 = L.w; ok(w2 === w, k + " 沒人走卻重排"); T.S.g.due = 1; T.pump(); ok(T.S.g.ph === "play", k + " 沒開始"); L.sync(); ok(L.w === w2 && !L.pre, k + " 開始後換了場地"); L.sync(); ok(L.w === w2, k + " 重複同步換了場地"); out.length = 0; await got(out);
  const d = out[0], far = Math.max(...pos(d).map((v, i) => Math.hypot(v[1] - pos(c)[i][1], v[2] - pos(c)[i][2]))); ok(far < 30, k + " 開始時跳了 " + far); L.stop(); { const Q = new Table(freshState("room")); for (let i = 0; i < 5; i++) Q.addPlayer("p" + i, "玩家" + i, [0, 0]); Q.S.host = "p0"; Q.act("p0", "lob", k); Q.act("p0", "start"); if (Q.S.g.ph === "ready") Q.act("p0", "go", null, Q.S.g.r); const M = new Live(Q, () => {}, () => {}); M.sync(); const a = M.w; Q.drop("p4", false, true); M.sync(); ok(M.w && M.w !== a, k + " 有人走了沒重排"); Q.S.g.due = 1; Q.pump(); M.sync(); ok(Q.S.g.ph === "play" && M.w && !M.pre && !(M.w.b?.p4 || M.w.s?.p4), k + " 走掉的人還在場上"); M.stop(); } T.S.g.ph = "end"; L.sync(); ok(!L.w && !L.tm, k + " 結束沒停");
}));
console.log(bad ? `倒數：${bad} 個問題` : `倒數 ${n} 項 ok`); process.exit(bad ? 1 : 0);
