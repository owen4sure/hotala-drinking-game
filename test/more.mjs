import { move } from "./lib/play.mjs";
import assert from "node:assert/strict";
// 心裡讀秒、匿名信最後兩封、起鬨要負責、離席不能改結果、晚到不算、欠酒不會漏
import { GAMES, near } from "../shared/games.js"; import { Table, freshState, cupPool } from "../shared/engine.js"; import { Crowd } from "../shared/crowd.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; if (bad < 20) console.log("✗", m); } };
const mk = (n, k, mode = "room") => { const T = new Table(freshState(mode)); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; if (GAMES[k].retired) {
  // 只在舊規則單測建立下架款的初始局面。
  T.S.game = k; T.S.g = { v: {}, due: 0 };
  T.go(T.slowly(GAMES[k].start(T, {})));
} else { T.act("p0", "lob", k); T.act("p0", "start"); } return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), S = T => T.S.players.map(p => p.sips).join();
for (const kind of ["tag", "seat"]) for (const tie of [false, true]) {
  const T = mk(4, kind), g = T.S.g; g.A = T.ids.slice(0, 2); g.B = T.ids.slice(2);
  move(T); GAMES[kind].over(T, g, T.ids.map((id, i) => ({ id, tm:i>>1, rd:i===2 && !tie ? 1 : 2, sits:i===2 && !tie ? 0 : 1, misses: i === 2 && !tie ? 1 : 0 })));
  ok(T.S.g.sc?.join() === (kind==="seat" ? tie?"2,2":"2,1" : tie ? "0,0" : "0,-1") && T.S.g.winner === (tie ? null : 0), kind + " 整隊合計");
}
for (const mode of ["local", "room"]) {
  const T = mk(3,"timer",mode);
  A(T,"p0","dare",1);
  for (const i of mode==="local"?[0,1,2]:[1,0,2]) {
    if(mode==="local") A(T,"p"+i,"serve");
    if(T.S.g.ph==="count"){clock=T.S.g.due;T.pump();}
    const n=T.S.g.goal+[0,-60,60][i];
    clock=T.S.g.at+10*n; A(T,"p"+i,"score",n);
  }
  ok(T.S.g.goal>=500 && T.S.g.goal<=1200 && !T.S.g.dr && S(T) === "0,1,1", "誤差並列各一口");
}
import {talkStep} from "./endings.mjs";
function writeAll(T){
  for(let i=0;i<30 && ["write","make"].includes(T.S.g.ph);i++) assert(talkStep(T));
}
function privateLetter(T){
  const g=T.S.g;
  for(const id of [...T.ids,"tv"]){
    const v=JSON.parse(JSON.stringify(T.viewFor(id).g));
    assert(!v.counts && !v.guesses);
    assert.deepEqual(v.box,g.box.map((z,i)=>[null,i===g.i?z[1]:""]));
    assert(!v.mine&&!v.log&&!v.e);
    assert.equal(v.need.length,T.ids.length-g.box[g.i][2].length);
    assert.equal(v.own,g.box[g.i][2].includes(id));
    assert(v.need.every(p=>p===id||p.startsWith("#")));
    assert(Object.entries(v.v).every(([p,x])=>p===id||x===1));
  }
}
{
  const T=mk(10,"letter"),g=T.S.g;
  writeAll(T);
  assert.equal(g.box.length,4);assert.equal(g.unread.length,6);
  const author=g.box[0][0];
  for(const id of T.ids.filter(i=>i!==author)){privateLetter(T);A(T,id,"vote",author);}
  assert.equal(g.ph,"read");assert.equal(g.pending[0].hits,9);assert(!T.viewFor("tv").g.pending);
  for(let i=1;i<4;i++){
    privateLetter(T);assert.equal(g.due-clock,10000);
    clock=g.due;T.pump();
  }
  assert.equal(g.ph,"show");assert.equal(g.e.hits,9);clock=g.due;T.pump();
  for(let i=1;i<4;i++){
    assert.equal(g.ph,"name");clock=g.due;T.pump();
  }
  assert.equal(g.ph,"end");assert.equal(g.i,4);
  assert.deepEqual(g.lose,[author]);assert.equal(g.log.length,4);
}
{
  assert(!mk(3,"letter").S.g);
  const T=mk(4,"letter"),g=T.S.g;
  T.ids.forEach((p,i)=>A(T,p,"text",i<2?"同一封":"信"+p));
  assert.deepEqual(g.box.find(z=>z[1]==="同一封")[2].slice().sort(),["p0","p1"]);
  for(const [w,t,authors] of g.box){
    privateLetter(T);
    for(const p of authors) { A(T,p,"vote",T.next(p));assert(!(p in g.v)); }
    for(const p of T.ids.filter(i=>!authors.includes(i))) A(T,p,"vote",w);
    assert.equal((g.pending.at(-1)||g.e).hits,4-authors.length);
  }
  for(const b of g.box){
    assert.equal(g.ph,"show");clock=g.due;T.pump();
  }
  assert(g.ph==="end" && g.lose.length===4 && T.ids.every(p=>T.P(p).sips===1&&!g.perfect));
}
{ const T = mk(4, "know"); T.S.g.t = "p0"; A(T, "p0", "vote", [0, 0]); A(T, "p1", "vote", [1, 1]); A(T, "p2", "vote", [0, 0]); T.drop("p1"); A(T, "p3", "vote", [1, 0]); ok(S(T) === "0,1,0,1", "投完離席仍列入 " + S(T)); }
{ const T=mk(4,"sheep"), g=T.S.g;
  for(const i of T.ids) A(T,i,"serve",1);const next=g.t,from=g.from; g.cards[from]=1;
  T.drop(T.ids.find(i=>i!==g.from&&i!==g.t));
  assert.equal(g.ph,"check");assert.equal(g.t,next);
  A(T,next,"flip");for(const i of T.ids) if(i!==next) A(T,i,"eat");assert.equal(g.log[0].lost,from);
}
{ const T = mk(3, "never"); [[0,1],[1,1],[0,3]].forEach((v,i)=>A(T,"p"+i,"vote",v)); ok(T.S.g.cn===1 && T.S.g.lose.join()==="p2","猜最遠的喝，承認做過的不罰"); }
{ const T = mk(5, "wave"); T.S.g.t = "p0"; A(T, "p0", "clue", "提示"); T.S.g.tg = 45; [20, 50, 100, 60].forEach((x, i) => A(T, "p" + (i + 1), "guess", x)); A(T, "p1", "lr", 0); T.drop("p3"); ok(T.S.g.av === 58 && T.S.g.v.p1 === 0, "有人走了保留原平均 " + T.S.g.av); }
{ const T = mk(4, "minor"); [0, 0, 0, 1].forEach((x, i) => A(T, "p" + i, "vote", x)); ok(T.S.g.ph==="end" && T.S.g.lose.join()==="p3","少數喝"); }
{ const T=mk(4,"quip"), C=new Crowd(T), g=T.S.g, key="f".repeat(12);
  C.here=()=>[key]; C.join(key,"觀");writeAll(T);
  assert(C.vote(key,g.r,1));clock+=4999;
  A(T,g.D[0].p[1],"vote",0);
  clock=g.due;T.pump();
  while(g.ph==="vote"){clock=g.due;T.pump();}
  assert.deepEqual(g.D[0].n,[1,1,0,0]);assert.equal(g.D[0].win,-1);
}
{ const T = mk(3, "bomb"); A(T,"p0","light"); T.drink(["p1"], 1, "a"); const k = T.S.sip.id; T.drink(["p1"], 2, "b"); ok(T.act("p1", "owe", k) && T.P("p1").owe === 1, "上一口也能欠"); ok(!T.act("p1", "owe", k), "同一口只能欠一次"); T.pour({ p0: 1, p1: 3 }, "c"); ok(T.act("p1", "owe", T.S.sip.id) && T.P("p1").owe === 4, "欠自己那份"); }
{ const T = mk(4, "stack"); clock += 3500; T.pump(); ok(T.S.g.ph === "play", "開打"); A(T, "p0", "zap", "p1"); ok(!T.S.g.zl, "還在玩不能丟"); A(T, "p0", "score", 3); A(T, "p0", "zap", "p1"); ok(!T.S.g.zl, "舊手機也不能丟抹布"); }
{ const T = new Table(freshState("solo")); T.addPlayer("me", "我", [0, 0]); for (let i = 0; i < 4; i++) { const p = T.addPlayer("b" + i, "電" + i, [0, 0]); p.bot = true; } T.S.host = "me"; let n = 0; for (const k of ["run", "stack", "tray", "order"]) for (let z = 0; z < 6; z++) { T.act("me", "lob", k); T.act("me", "start"); clock += 3500; T.pump(); A(T, "me", "score", 0); for (let q = 0; q < 900 && T.S.g.ph !== "end"; q++) { clock += 250; T.pump(); if (q % 22 === 0) { const t = T.S.g.ids.find(i => !(i in T.S.g.v)); if (t) A(T, "me", "zap", t); } } ok(T.S.g.ph === "end", "練習要能打完 " + k); n += T.S.g.zl?.[0] || 0; ok(Object.values(T.S.g.v).every(v => Number.isInteger(v) && v >= 0), "成績正常"); T.act("me", "menu"); } ok(n === 0, "電腦不能丟 " + n); }
{ const T = mk(3, "wave"); T.S.g.t = "p0"; A(T, "p0", "clue", "x"); T.S.g.tg = 40; A(T, "p1", "guess", 60); A(T, "p2", "guess", 90); A(T, "p1", "lr", 0); ok(T.S.g.due-clock>20000,"猜邊時間"); clock = T.S.g.due - 1; T.drop("p2"); ok(T.S.g.ph === "end" && T.S.g.av===75 && T.S.g.sd.p1===0,"不抹去離席前的答案"); }
{ const T=mk(5,"gossip"), g=T.S.g;
  for(const p of T.ids){
    const v=T.viewFor(p).g;
    assert.deepEqual(v.options,g.Q[p]);assert(!v.Q && !T.viewFor("tv").g.q);
    A(T,p,"pick",1);
  }
  clock=g.due;T.pump();assert.equal(g.ph,"guess");assert(!T.viewFor("tv").g.L);
  for(const e of g.L)A(T,e.x,"guess",e.p);assert.equal(g.log[0].lost,g.L[0].p);
}
{ const T = mk(4, "catch"); clock += 3500; T.pump(); const g = T.S.g; T.hint = { p0: [g.seed, 50], p1: [g.seed, 9], p2: [g.seed, 30], p3: [g.seed - 1, 99] }; A(T, "p1", "hot"); ok(!g.hl, "不可送辣椒"); }
{ const T = mk(4, "bowl"), S = T.S, over = () => { A(T,"p0","roll"); T.end({ lose: ["p2"] }); clock+=2000; }; over(); T.here.forEach(i => T.act(i, "next", null, S.g.r)); over(); ok(!S.law, "還不到三局"); T.here.forEach(i => T.act(i, "next", null, S.g.r)); over(); ok(S.law?.ph === "pick" && S.law.by === "p2" && new Set(S.law.c).size === 3, "三局輪輸家定"); ok(!T.act("p1", "law", ["set", 0]) && T.act("p2", "law", ["set", 1]) && S.law.ph === "on", "只有他能定"); clock += 9000; const b = T.P("p1").sips; ok(!T.act("p1", "law", ["got", "p1"]) && T.act("p0", "law", ["got", "p1"]) && T.P("p1").sips === b + 1, "抓到喝一口"); ok(!T.act("p3", "law", ["got", "p1"]), "不能連抓"); clock += 9000; T.here.forEach(i => T.act(i, "next", null, S.g.r)); ok(!T.act("p0", "law", ["got", "p1"]), "玩到一半不能抓"); ok(!T.act("p1", "law", ["off"]) && T.act("p0", "law", ["off"]) && !S.law, "房主能取消"); ok(!T.act("p0", "law", ["got", "p1"]) && !T.act("p0", "law", null), "沒規矩不能抓"); for (let k = 0; k < 3; k++) { over(); T.here.forEach(i => T.act(i, "next", null, S.g.r)); } T.drop("p2"); ok(S.law.by === "p2" && T.act("p1", "law", ["set", 0]) && S.law.by === "p1", "定的人走了別人能定"); }
{ // 跳過的題目不能出現在回顧。
  const T=mk(5,"gossip"), g=T.S.g;
  T.ids.forEach(p=>A(T,p,"pick",1));
  clock=g.due;T.pump();const q=g.L[0].q; T.drop(g.L[0].p,true,true);
  assert(!T.viewFor("tv").g.L);
  for(let n=0;n<15&&g.ph!=="end";n++){clock=g.due;T.pump();}
  assert(g.ph==="end" && !g.log.some(e=>e.q===q));
  T.act(T.S.host,"menu");assert(!T.viewFor("tv").lq.length);
}
{ // 落桌最多的隊伍喝，撞下對手次數不影響勝負
  const T = mk(11, "sumo"), S = T.S, L = [...T.ids];
  S.g.A = L.slice(0, 5); S.g.B = L.slice(5); S.g.order = L;
  move(T); GAMES.sumo.over(T, S.g, L.map((id, i) => ({ id, misses: i, ko: i === 5 ? 2 : 0 })));
  ok(S.g.winner === 0 && S.g.lose.length === 6, "五對六比落桌合計"); }
{ // 斷線的人不會被丟抹布、收辣椒
  const T = mk(3, "catch"), S = T.S; Object.assign(S.g, { ph: "play", ids: ["p0", "p1", "p2"], v: {}, since: clock, due: clock + 60000, seed: 7 }); T.hint = { p1: [7, 99], p2: [7, 10] }; T.lost("p1"); T.act("p0", "hot", null, S.g.r); ok(!S.g.hl, "斷線也不送辣椒"); }
{ // 規矩：結帳後不能抓；同時抓兩個人都算；結算沒有輸家就找喝過的
  const T = mk(4, "bowl"), S = T.S; S.lawN = 2; A(T,"p0","roll"); T.drink(["p3"], 1, "想看題目"); T.end({ lose: [] }); ok(S.law.by === "p3", "找喝過的人定 " + S.law.by); T.act("p3", "law", ["set", 0]); clock += 9000; const a = T.P("p1").sips, b = T.P("p2").sips; ok(T.act("p0", "law", ["got", "p1"]) && T.act("p0", "law", ["got", "p2"]) && !T.act("p3", "law", ["got", "p2"]) && T.P("p1").sips === a + 1 && T.P("p2").sips === b + 1, "兩個人都算，同一個人不重複"); T.act(S.host, "bill"); clock += 9000; ok(!T.act("p0", "law", ["got", "p1"]), "結帳後不能抓"); }
{ // 全形、標點不影響猜中；猜中的人走了，畫家不用喝
  ok(near("卡拉ＯＫ", "卡拉OK") === 2 && near("卡拉 ok！", "卡拉OK") === 2, "全形要算猜中"); const T=mk(4,"draw"), g=T.S.g, artist=g.t, [hit,...others]=T.ids.filter(p=>p!==artist);
  T.ink=[{p:[10,10,20,20],w:3}];clock+=1500;
  A(T,hit,"say",g.rooms[0].word); T.drop(hit); GAMES.draw.open(T,g);
  ok(g.sc[artist]===0 && g.sc[hit]===5 && !T.P(artist).sips,"只中一人不給畫家分");
  while(g.ph!=="end" && g.due){clock=g.due;T.pump();}
  ok(g.ph==="end" && !T.P(artist).sips && others.every(p=>T.P(p).sips===0),"離席後全桌同分免喝"); }
{ const T = mk(4, "far"), S = T.S; S.g.a = 100; A(T, "p0", "num", 90); A(T, "p1", "num", 500); ok(!A(T, "p0", "open") && S.g.ph === "guess", "不能提前收卷"); clock = S.g.due; T.pump(); ok(S.g.ph === "end" && S.g.lose.join() === "p2,p3" && S.g.idle.join() === "p2,p3" && S.players.map(p=>p.sips).join() === "0,0,1,1", "只有沒答的人各一口"); }
{ const T = mk(2, "wave"), S = T.S; S.g.t = "p0"; for (const x of ["80", "８０", "八十", "八十分"]) { A(T, "p0", "clue", x); ok(S.g.ph === "clue", "數字不能當提示 " + x); } A(T, "p0", "clue", "剛買的一杯紅茶"); ok(S.g.ph === "guess", "一般的提示可以"); }
{ // 看過答案的隊長回來不能猜
  const T = mk(6, "cipher"), S = T.S, g = S.g, old = g.cap[g.tm], tm = g.tm; T.drop(old); T.addPlayer(old); ok(S.g === g || S.game === "cipher", "還在玩"); if (S.g.cap[tm] !== old && S.g.seen?.includes(old)) { A(T, S.g.cap[S.g.tm], "clue", ["嘿嘿嘿", 2]); const n = Object.keys(S.g.op).length; A(T, old, "tap", S.g.key.indexOf(tm)); ok(Object.keys(S.g.op).length === n, "卸任隊長不能點"); A(T, S.g.cap[S.g.tm], "clue", ["１２３", 2]); } else ok(0, "隊長沒換 " + JSON.stringify([S.g.cap, S.g.ex, old])); }
{ const T = mk(6, "cipher"), S = T.S; A(T, S.g.cap[S.g.tm], "clue", ["１２３", 2]); ok(S.g.ph === "clue", "全形數字不能當暗號"); }
{ // 貼額頭：隊友走了，對手不能接手
  const T=mk(6,"brow"),g=T.S.g;
  assert(g.by.every(i=>g.A.includes(i)));
  A(T,g.t,"start");T.drop(g.by[0]);
  assert(g.ph==="lift" && !T.S.sip && !T.viewFor("tv").g.word);
  assert(g.by.every(i=>g.A.includes(i)) && g.refs.every(i=>g.A.includes(i)));
}
{ // 單挑只能挑上場的人；練習抽不到要真人玩的
  const T = mk(4, "bomb"), S = T.S; S.only = ["p0", "p3"]; S.g.t = "p0"; A(T, "p0", "light"); clock+=200; A(T, "p0", "pass", "p1"); ok(S.g.t === "p3", "炸彈不能丟給觀戰的 " + S.g.t); const Z = freshState("solo"); Z.cup = { mode: "team" }; ok(!cupPool(Z).includes("brow") && cupPool(Z).length > 5, "練習的對抗賽沒有貼額頭"); }
{ assert(!mk(4,"quip","local").S.g);
  const T=mk(4,"quip");writeAll(T);
  for(const p of T.ids){
    const v=T.viewFor(p).g;
    assert.equal(v.need.length,4);assert.equal(v.need.includes(p),v.own===-1);
  }
}
{ // 有同事長輩在、慢慢來
  const T = mk(4, "never"), S = T.S, C = await import("../shared/content.js"); ok(!T.act("p1", "tame", 1) && T.act("p0", "tame", 1) && S.tame === 1, "房主才能開"); const N = C.awk("never"); ok(N.size > 20 && N.size < C.NEVER.length / 3 && C.awk("wave").has(C.BANK.wave.findIndex(x => x[0] === "單身才做")), "過濾的量 " + N.size); let hit = 0; for (let k = 0; k < C.NEVER.length - N.size; k++) if (N.has(C.NEVER.indexOf(T.draw("never", C.NEVER)))) hit++; ok(!hit, "尷尬題沒有抽到 " + hit);
  for (const k of ["quip", "far", "sign"]) { const a = mk(5, k).S.g, Z = new Table(freshState("room")); for (let i = 0; i < 5; i++) Z.addPlayer("p" + i, "玩家" + i, [0, 0]); Z.S.host = "p0"; Z.act("p0", "slow", 1); Z.act("p0", "lob", k); Z.act("p0", "start"); const b = Z.S.g; ok(a.endAt>clock && b.endAt === a.endAt && b.due - b.endAt === a.due - a.endAt, k + " 固定時間或慢速"); } }
{ // 對抗賽：分數到了直接結帳，和按下一戰再結帳要一樣
  const go = nx => { const T = mk(2, "liar"), S = T.S; T.act("p0", "cup", ["new"]); S.cup.to = 5; S.cup.pt = [5, 0]; S.cup.ph = "play"; S.cup.log = [{ k: "liar", m: "duel", w: 0, p: 1 }]; S.game = "liar"; S.g = { ph: "end", r: 7, v: {}, due: 0 }; if (nx) T.act("p0", "next", null, 7); T.act("p0", "bill"); return S.players.map(p => p.wins + "/" + p.sips).sort().join() + S.rcp.cups.length; }; ok(go(0) === "0/0,0/11" && go(1) === "0/0,0/11", "直接結帳漏算 " + go(0) + " " + go(1));
  const T = mk(4, "liar"), S = T.S; T.act("p0", "cup", ["new"]); const C = S.cup; T.act("p0", "cup", ["match"]); C.ph = "pick"; C.mode = "team"; C.k = "brow"; T.drop("p3"); T.drop("p3", false, true); T.act("p0", "cup", ["go"]); ok(S.game !== "brow", "少一個人還是開了貼額頭");
}
{ // 打到一半才來的人不算這局；重開一晚觀眾歸零
  const T = mk(2, "far"), S = T.S; T.addPlayer("p9", "晚到", [0, 0]); A(T,"p0","num",10); T.end({ lose: [] }); ok(T.P("p9").rounds === 0 && T.P("p0").rounds === 1, "晚到的人多算一局"); S.fan = { k: { n: "觀眾", pt: 4, pick: "p0", at: 1, last: { id: 1, n: 2 } } }; T.act("p0", "fresh"); ok(S.fan.k.pt === 0 && !S.fan.k.pick && S.fan.k.n === "觀眾", "觀眾沒有歸零");
}
{ // 分數不能超過時間做得到的；拍錯不會變最快
  const T = mk(2, "run"), g = T.S.g; if (g.ph === "count") { clock = g.due + 1; T.pump(); } clock += 10000; A(T, "p0", "score", 5000); ok(!("p0" in T.S.g.v), "醉步拒絕單值報分");
}
{ // 酒蟲同時相撞同分：沒有人輸，也不看順序
  const N = await import("../shared/snake.js"); for (const L of [["p0", "p1"], ["p1", "p0"]]) { const w = N.newPit(L); L.forEach((id, i) => Object.assign(w.s[id], { x: 870 - i * 40, y: 850, a: i ? 0 : Math.PI, want: i ? 0 : Math.PI, n: 0, b: [] })); w.food = []; let n = 0; while (!N.stepPit(w, 1 / 30) && n++ < 60) w.food = []; const r = N.resultPit(w); ok(r.every(x => x.z >= 0) && r[0].z === r[1].z, "沒有同時縮回"); const T = mk(2, "snake"); GAMES.snake.over(T, T.S.g, r); ok(!T.S.g.lose.length && T.P("p0").wins === 0, "同時相撞還有人輸"); }
}
{ // 拔河：拍子還沒到不能先報拉中；八個人全中也不會兩三拍就贏
  const G = await import("../shared/tug.js"); const w = G.newTug(["a"], ["b"]); ok(!G.hit(w, "a", 0, 2), "還沒到拍就拉中"); const z = G.newTug(["a"], [..."bcdefghi"]); let n = 0; for (const [i, b] of G.BEATS.entries()) { while (z.t < b && z.win === null) G.step(z, 1 / 60); if (z.win !== null) break; n++; for (const k of "abcdefghi") G.hit(z, k, i, 2); } ok(n===8 && z.pos===0, "八打一只撐 " + n + " 拍"); }
{ // 手機睡著就停下來
  const { Live } = await import("../shared/live.js"), R = Date.now; let t = 5e6; Date.now = () => t; const T = mk(2, "brawl"), L = new Live(T, () => {}, () => {}); A(T,"p0","go");clock=T.S.g.due;T.pump();t=clock; L.sync(); clearInterval(L.tm); if (L.w) { L.pre = false; L.msg("p0", { k: "i", x: 1, y: 0, n: 1 }); const b = L.w.b.p0, go = n => { for (let i = 0; i < n; i++) { t += 33; L.loop(); } }; go(5); ok(b.mx === 1, "正常要會走"); go(40); ok(b.mx === 0, "睡著了還在走"); L.msg("p0", { k: "i", x: 1, y: 0, n: 2 }); L.msg("p0", { k: "halt" }); ok(b.mx === 0, "halt"); } else ok(false, "沒有開場"); L.stop?.(); Date.now = R; }
{ // 射龍門沒選不代押
  const T=mk(4,"gate"),t=T.ids[0]; A(T,t,"shoot",1); clock+=7999; T.pump();
  ok(T.S.g.ph==="bet" && Object.keys(T.S.g.v).length===1,"八秒前等候");
  A(T,T.next(t),"stand","n"); clock++; T.pump();
  ok(T.S.g.ph==="flip" && T.S.g.side[t]==="y" && T.S.g.side[T.next(t)]==="n" && Object.keys(T.S.g.played).length===2 && Object.values(T.S.g.side).join()==="y,n,n,n","未選算不射"); }
{ // 地雷啤酒：人多時第一圈每人一瓶。數有幾個人開到
  let sum=0;
  for(let j=0;j<300;j++){
    const T=mk(12,"mine"),g=T.S.g;
    const bad=[...g.bad], viewers=[...T.ids,"tv"];
    assert.equal(g.size,30); assert.equal(bad.length,10);
    // 同一桌只換尚未開出的雷位，手機與大螢幕不應看出差異。
    const other=new Table(structuredClone(T.S));
    other.S.g.bad[0]=Array.from({length:g.size},(_,i)=>i).find(i=>!bad.includes(i));
    for(const p of viewers) assert.deepEqual(T.viewFor(p),other.viewFor(p));
    const hidden=()=>{
      for(const p of viewers) {
        const v=T.viewFor(p).g;
        assert(!("bad" in v));
        assert.deepEqual(v.hit,v.op.filter(i=>bad.includes(i)));
        assert.deepEqual(Object.keys(v.hints).map(Number),v.op.slice().sort((a,b)=>a-b));
        assert.deepEqual(v.log.map(l=>l[2]),v.op);
      }
    };
    for(let rd=1;rd<=2;rd++){
      assert.equal(g.rd,rd); assert.equal(g.ph,"play"); hidden();
      const start=12*(rd-1);
      // 踩過雷的人出局，不再選瓶
      const live=T.ids.filter((p,i)=>rd===1||!bad.includes(i));
      T.ids.forEach((p,i)=>{
        if(live.includes(p)) A(T,p,"cap",start+i);
        if(i===10) hidden();
      });
      assert.equal(g.ph,"reveal"); hidden();
      const count=Object.keys(g.picks).length;
      assert.equal(count,live.length); assert.equal(g.op.length,rd===1?12:12+live.length);
      assert.deepEqual(g.bad,bad);
      assert.deepEqual(g.auto,[]);
      T.ids.forEach((p,i)=>live.includes(p)&&assert.equal(g.picks[p],start+i));
      assert.deepEqual(g.miss,T.ids.filter((p,i)=>live.includes(p)&&bad.includes(start+i)));
      if(rd===1)sum+=count;
      clock=g.due;T.pump();
    }
    assert.equal(g.ph,"end");
    assert.deepEqual(g.lose,T.ids.filter((p,i)=>bad.includes(i)||bad.includes(12+i)));
    assert.deepEqual(T.viewFor("tv").g.bad,bad);
  }
  ok(sum/300===12,"十二人平均開瓶");console.log("地雷啤酒十二人，平均",sum/300,"人開到瓶"); }
{ // 貼額頭自動分隊、臥底輪流說、知己全錯換主角喝
  const T=mk(4,"brow");assert.equal(T.S.g.A.length,2);assert.equal(T.S.g.B.length,2);
  const U = mk(8, "spy"), g = () => U.S.g; U.ids.forEach(p => A(U, p, "seen")); ok(g().od.length === 8, "第一輪全部講"); U.ids.forEach(p=>A(U,p,"said","abcdef")); const civ = g().ids.filter(i => !g().spy.includes(i)), [x, y] = civ; U.ids.forEach(p => A(U, p, "vote", p === x ? y : x)); ok(g().ph === "out" && g().out.join() === x, "淘汰"); A(U, "p0", "more"); ok(g().od.length === 7 && !g().od.includes(x), "剩下的人都能說");
  const K = mk(2, "know"), t = K.S.g.t, o = t === "p0" ? "p1" : "p0"; A(K, t, "vote", [0, 0]); A(K, o, "vote", [1, 0]); ok(K.S.g.lose.join() === t, "全部猜錯換主角喝");
}
{ // 互投雙方都得票。
  const T=mk(6,"sign"),g=T.S.g;writeAll(T);
  for(const p of T.ids){
    const other=p==="p0"?"p1":"p0";
    A(T,p,"vote",g.orders[p].findIndex(j=>g.cards[j].ids.includes(other)));
  }
  assert.equal(g.ph,"name");A(T,"p0","name","p3");assert.equal(g.ph,"end");assert.deepEqual(g.lose,["p3"]);assert.deepEqual(g.tab.map(z=>z.n),[5,1,0,0,0,0]);
}
{
  const T=mk(4,"soup"),g=T.S.g;T.S.slow=1;
  const end=clock+90000;
  for(let i=0;i<5;i++){
    clock+=5000;A(T,g.t,"ans",i%3);
    assert.equal(g.n,i+1);assert.equal(g.endAt,end);
  }
  A(T,g.t,"solved");const [a,b]=T.ids.filter(i=>i!==g.t);A(T,g.t,"winner",a);A(T,a,"name",b);assert.deepEqual(g.lose,[g.t]);assert.equal(T.P(g.t).sips,1);assert(!T.P(b).sips);
}
for(const k of ["letter","gossip"])for(let z=0;z<25;z++){
  const T=mk(12,k),g=T.S.g;
  // 每封信全桌各投一次，另留署名和指定。
  const steps=T.ids.length+4*(T.ids.length+2);
  for(let n=0;n<steps&&g.ph!=="end";n++) if(!talkStep(T)){assert(g.due>clock);clock=g.due;T.pump();}
  assert.equal(g.log.length,k==="letter"?4:12);
  assert.equal(g.ph,"end");assert.equal(Math.max(...T.S.players.map(p=>p.sips)),1);
}
{ // 喊菜：拿著單不喊的人也要算
  const G = await import("../shared/shout.js"); const ids = ["a", "b", "c", "d"], w = G.newShout([ids], G.panels(ids, a => a)); let n = 0; while (w.win === null && n++ < 9000) { w.kit[0].heat = 0; w.kit[0].fire = null; G.step(w, 1 / 30); for (const h of ids.slice(1)) { const o = w.p[h].o; if (o) G.press(w, o.q, w.p[o.q].i.indexOf(o.i), o.v); } } const L = ids.map(i => w.p[i].late); ok(L[0] > 0 && L[0] === Math.max(...L) && L.filter(x => x === L[0]).length === 1, "不喊的人沒有墊底 " + L); }
{ // 自己的信不能投。
  const T=mk(4,"letter"),g=T.S.g;writeAll(T);
  for(const [id] of g.box){
    A(T,id,"vote",T.next(id));assert(!(id in g.v));
    for(const p of T.ids.filter(p=>p!==id)) A(T,p,"vote",id);
    assert.equal((g.pending.at(-1)||g.e).hits,3);
  }
  for(const [id] of g.box){
    assert.equal(g.e.authors[0],id);assert.equal(g.e.hits,3);clock=g.due;T.pump();
  }
  assert.equal(g.ph,"end");
}
{ // 有人放著手機不動：只差一個就倒數直接開，不會整桌一直等
  for (const k of ["likely", "never", "minor", "fib", "shrimp", "bowl", "gate", "letter"]) for (let z = 0; z < 4; z++) {
    const T = new Table(freshState("room")); for (let i = 0; i < 5; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0], !GAMES[k].tableTalk && i > 0); T.S.host = "p1"; T.act("p1", "lob", k); T.act("p1", "start"); if(GAMES[k].tableTalk) for(let j=0;j<4;j++) assert(talkStep(T)); const ph = T.S.g.ph, r = T.S.g.r; let n = 0, at = T.viewFor("p2").g.endAt - clock, saw = at > 0 && at <= 120000; while (T.S.g.r === r && T.S.g.ph === ph && n++ < 600) { clock += 250; T.pump(); if (T.S.g.r === r && T.S.g.late) { saw = 1; ok(T.dueAt() <= T.S.g.late[1], "鬧鐘沒設"); ok(T.viewFor("p2").g.late, "畫面拿不到倒數"); } }
    ok(n < 600, k + " 一個人不動就卡住"); ok(saw || k === "gate" || k === "shrimp" && T.S.g.ph === "race", k + " 沒有倒數"); }
  { const T = mk(4, "likely"); const g0 = T.S.g, due = g0.due; ok(due - clock > 0 && due - clock <= 14000, "投票沒有固定倒數 " + (due - clock)); A(T, "p0", "vote", "p1"); ok(T.S.g.due === due, "有人投票後倒數變了"); clock = due; T.pump(); ok(T.S.g.ph !== "pick" || T.S.g.r !== g0.r || T.S.g.due > clock, "時間到還停在投票"); }
  const T = mk(5, "liar"); const t = T.S.g.t; clock += 100000; T.pump(); clock += 61000; T.pump(); ok(T.S.g.t !== t || T.S.g.ph !== "bid", "吹牛骰輪到的人不動");
  const L = new Table(freshState("local")); for (let i = 0; i < 4; i++) L.addPlayer("p" + i, "玩" + i, [0, 0]); L.S.host = "p0"; L.act("p0", "lob", "minor"); L.act("p0", "start"); ok(!L.S.g, "站對邊不該能一支手機玩"); L.act("p0", "lob", "bowl"); L.act("p0", "start"); ok(L.S.g, "十八啦一支手機開不了"); L.pump(); ok(!L.S.g.late, "一支手機不能催"); }
{ // 生存分隊重排，計分保留指定隊籍
  const { sideOf } = await import("../shared/games.js"); for (const k of ["brawl", "tag", "seat", "snake", "sumo"]) { const T = new Table(freshState("room")); for (let i = 0; i < 4; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.S.side = { p0: 0, p1: 1, p2: 1, p3: 1 }; T.act("p0", "lob", k); if(k==="seat"){
      ok(!T.act("p0","opt",2),"板凳一般局沒有選隊");
      T.act("p0","cup",["new"]); T.S.side={p0:0,p1:0,p2:1,p3:1};
      for(const a of [["ready"],["mode","team"],["game",k],["go"]])ok(T.act("p0","cup",a),"板凳對抗賽"+a);
    } else {
      T.act("p0","opt",2);ok(!T.act("p0","start"),k+" 不可一打三");
      T.act("p0","side",["p1",0]);ok(T.act("p0","start"),k+" 二打二");
    }
    if (T.S.g.ph === "ready") T.act("p0", "go", null, T.S.g.r); const g = T.S.g, all = [...g.order, ...Object.keys(g.cpu || {})], A = all.filter(i => sideOf(g, i) === 0).length; ok(all.length === 4 && A === 2, k + " 開局隊籍有誤 " + A + "/" + all.length);
    const r = all.map((id, i) => ({ id, tm: sideOf(g, id), misses: sideOf(g, id), cap: sideOf(g, id) ? 1 : 5, ko: 0, out: sideOf(g, id) ? i + 1 : 0, rd: sideOf(g, id) ? i + 1 : 99, hp: sideOf(g, id) ? 0 : 1, z: sideOf(g, id) ? i + 1 : -1, n: k==="snake" && !sideOf(g,id) ? 14 : 3 })).sort((a, b) => a.tm - b.tm); move(T,"p0"); GAMES[k].over(T, g, r); ok(T.S.g.winner === 0 && T.S.g.lose.length === g.B.length && T.S.g.lose.every(i => g.B.includes(i)), k + " 補位後結算不對 " + JSON.stringify(T.S.g.lose)); ok(T.S.g.tab.every(x => T.P(x.id)), k + " 電腦上了排行"); } }
{ // 今晚規矩：同一條規矩一個人最多兩口
  const T = mk(4, "deep"); T.S.law = { id: "x", ph: "on", by: "p0", q: "不能說不", n: 0, got: {} }; for (let i = 0; i < 6; i++) { clock += 7000; T.act("p0", "law", ["got", "p1"]); } ok(T.P("p1").sips === 2, "規矩一直罰同一個人 " + T.P("p1").sips); const seen=new Set();
  for(let i=0;i<12;i++){
    const p=T.ids[i%4],q=T.S.g.q; A(T,p,"next");seen.add(T.S.g.pending);
    clock+=2999;T.pump();ok(T.S.g.q===q,"三秒前還能等等");
    clock++;T.pump();ok(T.S.g.q!==q && T.S.g.recap.total===i+1,"深聊換題與回顧");
  }
  ok(seen.size===4,"深聊每人都能換題"); }
{ // 抓交替：每題都答對就不用喝
  const T = mk(3, "haunt"); for (let n=0;n<10;n++) { for (const p of T.ids) A(T,p,"ans",T.S.g.layouts[p].indexOf(T.S.g.ok)); clock += 3000; T.pump(); } ok(T.S.g.ph === "end" && !T.S.g.lose.length, "全對不喝"); }
{ // 真的酒桌會發生的事
  { const T=mk(3,"draw"),g=T.S.g;
    const [hit,miss]=T.ids.filter(i=>i!==g.t);
    T.addPlayer("new","遲到",[0,0]);
    while(g.ph!=="end" && g.due){
      if(g.ph==="draw"){
        T.ink=[{p:[10,10,20,20],w:4}];clock+=1500;
        if(hit!==g.t) A(T,hit,"say",g.rooms[0].word);
      }
      clock=g.due;T.pump();
    }
    ok(g.ph==="end" && !T.P("new").sips && T.P(miss).sips===1 && !g.lose.includes("new"),"剛坐下就被罰");
    ok(T.S.bench===undefined && !T.P("new").rounds,"晚到不計場次"); }
  { const T = mk(3, "react"); T.drop("p2", false, true); let n = 0; while (T.S.g.ph !== "end" && n++ < 4000) { clock += 100; for (const p of ["p0", "p1"]) if (T.S.g.ph === "hit") A(T, p, "slap", p === "p0" ? 200 : 400); T.pump(); } ok(T.S.g.ph === "end" && T.P("p2").sips===1 && T.S.g.lose.join() === "p2" && !T.P("p1").sips, "離席不連累搶杯最低分 " + T.S.g.lose); }
  { const T = mk(2, "roach"); clock += 3500; T.pump(); T.hint = { p1: [T.S.g.seed, 2] }; clock += 10000; T.lost("p1"); clock+=500; T.addPlayer("p1"); clock+=1000;T.pump(); A(T,"p1","score",2); A(T, "p0", "score", 4); let n = 0; while (T.S.g.ph !== "end" && n++ < 400) { clock += 500; T.pump(); } ok(T.S.g.ph === "end" && T.P("p1").sips===1 && T.S.g.lose.join()==="p1" && T.S.g.top.some(([id,n])=>id==="p1" && n===2) && !T.S.g.void, "接電話就被判輸"); }
  { const T = mk(3, "roach"); clock += 3500; T.pump(); T.lost("p1"); clock += 9000; T.addPlayer("p1", "玩家1"); for (const [p, v] of [["p0", 9], ["p1", 1], ["p2", 5]]) A(T, p, "score", v); ok(T.S.g.ph === "end" && T.P("p1").sips===1 && T.S.g.lose.join() === "p1", "斷線九秒回來還是墊底 " + T.S.g.lose); }
  { const T = mk(4, "deep"); T.act("p0", "menu"); ok(!T.act("p1", "lead"), "房主還在就被搶走"); clock += 95000; ok(T.act("p1", "lead") && T.S.host === "p1" && T.S.owner === "p0", "房主不在接不了手"); ok(!T.act("p2", "lead"), "馬上又被搶"); ok(T.act("p0", "lead") && T.S.host === "p0", "開桌的人拿不回來"); }
  { const T = new Table(freshState("room")); T.addPlayer("a", "小明", [0, 0]); T.addPlayer("b", "小明", [0, 0]); T.addPlayer("c", "阿華", [0, 0]); ok(T.P("b").name === "小明2", "同名分不出來"); T.addPlayer("b", "小明", [0, 0]); ok(T.P("b").name === "小明2", "重連名字會變"); T.S.host = "c"; Object.assign(T.P("a"), { sips: 2, rounds: 4, wins: 1, owe: 1, k: { c: [1, 2] } }); T.P("c").k = { a: [2, 3] }; ok(!T.act("c", "same", ["a", "b"]), "人還在線上不能合併"); T.lost("a"); ok(T.act("c", "same", ["a", "b"]), "接不回紀錄"); const b = T.P("b"); ok(!T.P("a") && b.sips === 2 && b.rounds === 4 && b.owe === 1 && b.k.c[1] === 2 && T.P("c").k.b[1] === 3 && b.name === "小明", "紀錄沒接好"); T.S.host = "c"; ok(T.act("c", "kick", "b") && T.P("b")?.sips === 2 && !T.on("b"), "請離席會洗掉紀錄"); }
  { const T = new Table(freshState("room")); T.addPlayer("a", "甲", [0, 0]); T.addPlayer("b", "乙", [0, 0]); ok(!T.act("b", "lead"), "剛開桌就能搶房主"); clock += 91000; ok(T.act("b", "lead"), "過了一分半還接不了"); }
  { const T = mk(4, "far"); A(T, "p0", "num", 5); ok(!T.act("p0", "open", null, T.S.g.r),"禁止提前開"); T.addPlayer("x", "晚來", [0, 0]); T.drop("p0", false, true); clock = T.S.g.due; T.pump(); ok(T.S.g.ph === "end" && T.S.g.no.p0===5 && !T.S.g.lose.length && T.S.g.noPlay && T.S.players.every(p=>!p.sips && !p.wins), "猜過的人都走了就卡住 " + T.S.g.ph); }
  { const T = mk(2, "deep"); T.P("p0").owe = 2; T.act("p0", "pay", 2); T.act("p0", "pay", 2); ok(T.P("p0").owe === 1, "連點兩下還了兩口"); } }
// 規則漏洞：必勝打法、離席改變結果、結算講錯
{ const R = (k, n, o) => mk(n, k, o), G = T => T.S.g;
  { const { badClue } = await import("../shared/games.js"); for (const w of ["ABDGKMP", "甲乙丙", "一三五", "ㄅㄆㄇㄈ", "12", "ＡＢＣＤ"]) ok(badClue(w), "可以拿來報位置 " + w); for (const w of ["海邊", "KTV", "迪士尼", "嗯嗯嗯", "唱KTV", "一"]) ok(!badClue(w), "正常的詞不能用 " + w);
    const T = R("cipher", 4), g = G(T), cap = g.cap[g.tm]; g.words = Array.from({ length: 20 }, (_, i) => "詞" + i + "號"); A(T, cap, "clue", ["ABDGKMP", 7]); ok(G(T).ph === "clue", "字母暗號"); A(T, cap, "clue", ["海邊", 7]); ok(G(T).ph === "clue", "一次報七個"); A(T, cap, "clue", ["海邊", 3]); ok(G(T).ph === "guess", "正常暗號"); }
  { const T = R("far", 2); G(T).a = 100; A(T, "p0", "num", 9999999999); A(T, "p1", "num", 80); ok(G(T).ph === "end" && G(T).lose.join() === "p0", "兩個人亂猜最大還贏 " + G(T).ph + G(T).lose); }
  { const T=R("brow",5),g=G(T);assert.deepEqual([g.A.length,g.B.length],[3,2]);
    T.drop(g.B[0],false,true);assert(g.ph==="ready" && !T.S.sip && g.B.length===2);
  }
  { const T = R("sneak", 4), g = G(T); Object.assign(g, { ph: "vote", card: { p0: "thief", p1: "guest", p2: "guest", p3: "guest" }, v: { p2: "p0", p3: "p1" } }); g.card0 = g.card; clock+=501; A(T,"p1","vote","p0"); T.drop("p0", false, true); ok(G(T).ph === "end" && G(T).how==="none" && T.P("p0").sips===0 && ["p1", "p2", "p3"].every(p => !T.P(p).sips), "賊跑了，抓對的人還要喝"); }
  { const T = R("bomb",4); A(T,G(T).t,"light"); G(T).t="p3"; T.drop("p3",false,true); ok(G(T).ph==="run" && T.ids.includes(G(T).t) && !G(T).last && S(T)==="0,0,0,0","持彈主動離席交給在座者"); }
  { const T = R("mine",3); T.addPlayer("x","晚來",[0,0]); A(T,"x","cap",0); ok(!G(T).op.length,"晚來不能代開"); }
  { const T=R("quip",6),g=G(T);writeAll(T);
    const p=GAMES.quip.need(T,g)[0]; T.drop(p,false,true);
    const v=T.viewFor("tv").g; assert.equal(v.need.length,4);
    assert(v.need.every(i=>i.startsWith("#")) && !v.D);
  }
}
{ const R = (k, n) => mk(n, k), G = T => T.S.g, wait = T => { for (let i = 0; i < 130 && G(T).ph !== "end"; i++) { clock += 1000; T.pump(); } };
  { // 放著手機不動不能最安全
    const T = R("never", 5); for (const p of ["p1", "p2", "p3", "p4"]) { A(T, p, "vote", 0); } wait(T); ok(G(T).ph === "end" && G(T).cn===0 && G(T).answered===4 && S(T)==="1,0,0,0,0", "未答不算做過，未出手一口");
    const Z = R("know", 5), t = G(Z).t, o = Z.ids.filter(i => i !== t); A(Z, t, "vote", [0, 0]); A(Z, o[0], "vote", [1, 0]); A(Z, o[1], "vote", [0, 0]); A(Z, o[2], "vote", [0, 0]); wait(Z); ok(Z.P(o[3]).sips === 1 && Z.P(o[0]).sips === 1 && Z.S.sip.who.length === 2 && Z.S.sip.n===1, "猜錯與未答各一口 " + JSON.stringify(Z.S.sip));
    const Y = R("minor", 5); Y.addPlayer("x", "晚來", [0, 0]); [0, 0, 0, 1].forEach((v, i) => A(Y, "p" + i, "vote", v)); A(Y, "p4", "vote", 0); wait(Y); ok(!Y.P("x").sips, "晚來的發呆不能罰");
    const X = R("never", 5); for (const p of ["p1", "p2", "p3", "p4"]) { A(X, p, "vote", 0); } X.act("p0", "open", null, G(X).r); ok(!X.P("p0").sips, "房主說不算他們就不罰");
  }
  { const T = R("haunt", 4), g = G(T); Object.assign(g, { ph: "show", over: 1, n: 5, pos: { p0: 15, p1: 10, p2: 8, p3: 3 }, dead: { p3: 1 }, ev: { swap: [], got: [], hit: [] }, due: clock + 100 }); T.drop("p3", true, true); clock += 200; T.pump(); ok(G(T).ph === "end" && !T.P("p2").sips, "鬼走了改罰活人"); }
  { const T = R("liar", 3), g = G(T); Object.assign(g, { bid: [2, 4, "p1"], t: "p2" }); T.drop("p2", false, true); ok(G(T).bid.join()==="2,4,p1" && G(T).d.p2.length===5 && G(T).t==="p0", "離席保留骰子及喊價"); }
  { const T = R("minor", 4); T.rnd=n=>n-1; [0, 0, 1, 1].forEach((v, i) => A(T, "p" + i, "vote", v)); ok(G(T).tie && S(T)==="0,0,1,1","票數相同抽中右邊喝"); }
  { const T = R("sign", 6), p = T.ids[1]; A(T, p, "text", "招牌"); const had = p in G(T).v; T.lost(p); T.addPlayer(p); ok(had && p in G(T).v, "掛牌斷線回來要算交了"); }
  { const T = R("tug", 3), g = G(T), one = g.A.length === 1 ? g.A[0] : g.B[0]; T.drop(one, false, true); clock += 5000; T.pump(); ok(!G(T) || G(T).A.length && G(T).B.length, "空隊開打"); }
}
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
  T.ids.forEach(p=>A(T,p,"said","abcdef"));
  for (const p of T.ids) A(T, p, "vote", p === "p0" || p === "p2" ? "p1" : p === "p4" ? "p3" : "p0");
  ok(g.ph==="vote" && g.runoff.length===2,"平票重投");
  for (const p of T.ids.slice(0,4)) A(T,p,"vote",p==="p0"||p==="p2"?"p1":"p0");
  clock=g.due;T.pump();ok(g.ph==="end" && g.win==="spy" && g.lose.length===4,"再平票臥底贏");
}
{ // 十人桌六棒
  const L = mk(10, "chain"); ok(L.S.game==="chain" && L.S.g.ids.length===10 && L.S.g.n===6, "以訛傳訛十人六棒");
  ok(mk(8, "chain").S.g?.ph === "write", "以訛傳訛八人開不了");
}
{
  const T=mk(4,"letter"),g=T.S.g;writeAll(T);
  for(let i=0;i<4;i++){
    assert.equal(g.i,i);assert.equal(g.due-clock,10000);assert.equal(g.endAt,g.due);
    privateLetter(T);
    const w=g.box[i][0];
    for(const p of T.ids.filter(id=>id!==w)) A(T,p,"vote",p==="p0"?w:T.ids.find(id=>id!==w&&id!==p));
    if(i<3){assert.equal(g.ph,"read");privateLetter(T);}
  }
  for(const [w] of g.box){
    assert.equal(g.e.authors[0],w);
    assert.equal(g.ph,"name");
    if(w!=="p0"){ A(T,w,"name","p0");assert.deepEqual(g.v,{}); }
    A(T,w,"name",w==="p1"?"p2":"p1");
    assert.equal(g.ph,"show");assert(g.due-clock>=2000);clock=g.due;T.pump();
  }
  assert.equal(g.ph,"end");assert.equal(S(T),"0,1,1,0");
  for(const id of [...T.ids,"tv"])for(const e of T.viewFor(id).g.log)
    assert.deepEqual(Object.keys(e.votes),id==="tv"||e.authors.includes(id)?[]:[id]);
}
{
  const T=mk(4,"gossip"),g=T.S.g;
  for(const p of T.ids) A(T,p,"pick",1);
  clock=g.due;T.pump();for(const p of T.ids) A(T,p,"guess",T.next(p));
  assert.equal(g.ph,"show");assert.equal(g.due-clock,2000);
}
{
  const T=mk(4,"brow"),g=T.S.g;
  A(T,g.t,"start");clock=g.due;T.pump();clock+=1000;A(T,g.refs[0],"hit");assert.equal(g.ph,"lift");assert.equal(g.n,1);assert.equal(g.options,null);clock=g.due;T.pump();clock=g.due;T.pump();
  assert.equal(g.log[0].n,1);assert.equal(g.ph,"ready");assert.equal(g.due-clock,12000);
}
for(const k of ["quip","sign"]){
  const T=mk(6,k),g=T.S.g;writeAll(T);
  assert.equal(g.ph,"vote");assert.equal(g.due-clock,k==="sign"?12000:5000);
  for(let n=0;n<30&&g.ph!=="end";n++){
    if(k==="quip"&&g.ph==="show"){assert.equal(g.due-clock,3000);clock=g.due;T.pump();}
    else assert(talkStep(T));
  }
  assert.equal(g.ph,"end");clock+=1999;assert(!A(T,"p0","next"));clock++;assert(A(T,"p0","next"));
}
{
  const T=mk(3,"far"),g=T.S.g;
  Object.defineProperty(g,"a",{get(){throw Error("電腦偷看正解")}});
  assert.equal(GAMES.far.bot(T,g,"p1")[0],"num");
}
{ const T=mk(4,"far"),g=T.S.g;clock=g.due;T.pump();
  assert.deepEqual(g.lose,[]);assert.equal(g.void,"idle");assert.deepEqual(g.v,{});assert.equal(T.S.sip,null);
  assert(T.ids.every(i=>!T.P(i).wins&&!T.P(i).sips));
}
// 差很多：已交數字、題號、時間及共機交接。
for(const n of [2,3,4,6,10]){
  for(const same of [false,true]){
    const T=mk(n,"far"),g=T.S.g;
    assert.equal(g.due-g.since,15000);
    const last={};
    T.ids.forEach((id,i)=>{
      const v=T.viewFor(id).g;
      assert(!v.cards && !v.a && !v.nt);
      const num=1000000000+(same?0:i);
      T.act(id,"num",num,g.r);
      last[id]=T.viewFor(id).g.v[id];
      assert.equal(last[id],num);
    });
    assert.deepEqual(g.no,last);
    assert.equal(g.same,same);
    if(same)assert(T.ids.every(i=>!T.P(i).wins&&!T.P(i).sips));
  }
  const L=new Table(freshState("local"));
  for(let i=0;i<n;i++)L.addPlayer("p"+i,"人"+i,[0,0]);
  assert.equal(L.can("far"),n<=4);
  if(n>4)continue;
  L.begin("far");
  const g=L.S.g,seen=new Set();
  for(const i of L.ids){
    assert(!g.due);
    const v=L.viewFor(i).g;
    assert(!seen.has(v.q));seen.add(v.q);
    L.act(i,"serve",null,g.r);
    assert.equal(g.due-g.since,15000);
    if(i==="p0"){clock=g.due;L.pump()}
    else L.act(i,"num",g.cards[i][1],g.r);
  }
  assert.equal(g.ph,"end");assert.deepEqual(g.lose,["p0"]);
}
console.log(bad ? `新規則：${bad} 個問題` : "新規則 ok"); process.exit(bad ? 1 : 0);

// 漏交的人只旁觀，猜完才拆信。
{
  const T=mk(4,"letter"),g=T.S.g, writers=T.ids.slice(0,3);
  writers.forEach(p=>A(T,p,"text","手寫"+p));
  clock=g.due;T.pump();
  for(const [author] of g.box){
    const v=T.viewFor("p3").g;
    assert.equal(v.ph,"read");assert.equal(v.need.length,2);assert.deepEqual(v.targets,writers);
    assert(!v.log&&!v.pending&&!v.e&&!v.previous);
    A(T,"p3","vote",author);
    const [a,b]=writers.filter(i=>i!==author);
    A(T,a,"vote","p3");assert.deepEqual(g.v,{});
    A(T,a,"vote",author);assert.deepEqual(T.viewFor(b).g.wait,writers.filter(i=>i!==a));
    A(T,b,"vote",author);
  }
  for(const [author] of g.box){
    assert.equal(g.ph,"show");assert.equal(g.e.total,2);assert.equal(g.e.hits,2);
    assert.equal(g.e.authors[0],author);clock=g.due;T.pump();
  }
  assert.equal(g.ph,"end");assert.deepEqual(g.lose,T.ids);assert(T.ids.every(i=>T.P(i).sips===1));
}
