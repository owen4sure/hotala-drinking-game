// 知己、深聊收尾
import { Table, freshState } from "../shared/engine.js"; import { GAMES } from "../shared/games.js"; import { FOLLOW } from "../shared/talk.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; if (bad < 15) console.log("✗", m); } };
const mk = (n, k, mode = "room") => { const T = new Table(freshState(mode)); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", k); T.act("p0", "start"); if (k==="know") T.S.g.t = "p0"; return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), sips = T => T.ids.map(i => T.P(i).sips).join(), all = (T, a, L) => L.forEach((x, i) => x !== null && A(T, "p" + i, a, x));
const K = L => { const T = mk(L.length, "know"); all(T, "vote", L); return T; };
ok(sips(K([0,1,0,1]))==="0,1,0,1","一般猜錯");
ok(sips(K([0,1,1,1]))==="1,0,0,0","全錯主角喝");
ok(sips(K([0,[1,1],[1,0],0]))==="0,1,1,0","舊版選項只取答案");
ok(sips(K([1,1,1,1]))==="0,0,0,0","全對免喝");
{
  const T=mk(2,"know"), g=T.S.g;
  ok(g.q.length===3 && T.viewFor("p1").g.q.length===1 && !T.viewFor("tv").lq.length,"先藏選項");
  A(T,"p1","vote",0); A(T,"p0","vote",9); ok(!Object.keys(g.v).length,"搶答、亂選無效");
  A(T,"p0","vote",0); ok(T.viewFor("p1").g.q.length===3,"主角鎖定後才給選項");
  A(T,"p1","vote",1); clock+=2000; T.ids.forEach(i=>A(T,i,"next"));
  ok(T.S.g.t==="p1","兩人輪當主角");
}
ok(new Set(FOLLOW).size===FOLLOW.length,"追問有重複");
for (const k of ["know"]) for (let z = 0; z < 300; z++) { const T = mk(2 + z % 10, k); let n = 0; while (T.S.g.ph !== "end" && n++ < 200) for (const p of [...T.ids]) { if (T.S.g.ph === "end") break; if (z % 7 === 0 && n === 2 && T.ids.length > 3 && p === "p1") { T.drop(p); continue; } const b = GAMES[k].bot(T, T.S.g, p); if (b) A(T, p, b[0], b[1]); } ok(T.S.g.ph === "end", k + " 走不完"); }
{
  const T = mk(10, "deep"), q = T.S.g.q;
  A(T, "p1", "closeTalk"); ok(T.S.g.ph === "talk", "只有房主能收尾");
  clock+=600000; T.pump(); ok(T.S.g.ph==="talk" && !T.S.g.t,"不限時、不點名");
  for (const a of ["pass","swap","me2"]) A(T,"p1",a,1);
  ok(!T.S.g.m2 && T.S.g.q===q,"舊動作無效");
  A(T,"p1","next"); clock+=2999; A(T,"p1","stay"); ok(T.S.g.pending,"自己不能取消");
  A(T,"p0","stay"); clock++; T.pump(); ok(!T.S.g.pending && T.S.g.q===q,"別人能喊停");
  A(T,"p0","next"); clock+=3000; T.pump();
  ok(T.S.g.recap.total===1 && T.S.g.lv===1,"第二杯");
  A(T,"p0","closeTalk");
  const g=T.viewFor("tv").g;
  ok(g.ph==="end" && g.recap.total===2 && g.recap.last[0].q===q.replace("【全場】","") && !g.recap.best,"只記聊過的題目");
  ok(!g.fu && !g.m2 && T.S.cnt.deep===2,"不保留追問和同感名單");
  A(T, "p0", "next"); ok(T.S.g.ph === "end", "還要等大家");
  clock += 15001; A(T, "p0", "next", "all");
  ok(T.S.g.ph === "talk" && !T.S.g.recap && T.S.cnt.deep === 2, "房主先開，新一輪不重算");
}
console.log(bad ? `聊天遊戲：${bad} 個問題` : "聊天遊戲 ok"); process.exit(bad ? 1 : 0);
