// 搶杯：題目對錯、假牌不會混進真的、五回合流程、分數、搶拍、斷線、看不到答案
import { Table, freshState } from "../shared/engine.js"; import { RULES, ROUNDS, isYes, deal, plan, score, HITW, GRACE } from "../shared/react.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗", m); } };
const mk = n => { const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", "react"); T.act("p0", "start"); return T; }, A = (T, p, x) => T.act(p, "slap", x, T.S.g.r), step = T => { clock = Math.max(clock, T.S.g.due) + 5; T.pump(); };
{ const T = mk(3); for (const k in RULES) for (let i = 0; i < 1500; i++) { const [L, y] = deal(T, k); ok(isYes(k, y), k + " 真的不對 " + JSON.stringify(y)); for (const [j, c] of L.entries()) { ok(!isYes(k, c), k + " 假的其實是對的 " + JSON.stringify(c)); if (j) ok(JSON.stringify({ ...c, z: 0 }) !== JSON.stringify({ ...L[j - 1], z: 0 }) || L.length < 2, k + " 連著兩張一樣"); } ok(L.length<=3, k + " 假牌張數"); }
  for (let i = 0; i < 300; i++) { const R = plan(T); ok(R.length === ROUNDS && R.every(k=>k==="pair" && RULES[k].t==="兩杯一樣就拍"), "五回合規則 " + R); } }
ok(JSON.stringify(score({ a: 200, b: 300, c: 300, d: 400, e: -1, f: HITW })) === JSON.stringify({ a: 2, b: 0, c: 0, d: -1, e: -2, f: -1 }), "分數 " + JSON.stringify(score({ a: 200, b: 300, c: 300, d: 400, e: -1, f: HITW })));
for (const n of [2, 3, 6, 12]) for (let z = 0; z < 20; z++) {
  const T = mk(n), want = {}; T.ids.forEach(i => want[i] = 0); let out = null; const acted=new Set();
  for (let r = 0; r < ROUNDS; r++) { ok(T.S.g.ph === "rule" && T.S.g.i === r, "回合開頭 " + T.S.g.ph); const v = T.viewFor("p1").g; ok(!v.R && !v.seq && !v.yes, "洩漏答案"); step(T); ok(T.S.g.ph === "wait" && !T.S.g.card, "翻牌前是空的"); const early = z % 2 ? "p" + (r % n) : null; if (early) { step(T); if (T.S.g.ph === "wait") { A(T, early, -1); ok(T.S.g.fault[early] === 1, "拍假的"); A(T, early, 200); ok(T.S.g.fault[early] === 1, "冷卻不能再拍"); } } let k = 0; while (T.S.g.ph === "wait" && k++ < 9) { ok(!T.viewFor("p1").g.yes, "洩漏"); step(T); if(T.S.g.card) ok(T.S.g.due-clock===HITW+(T.S.g.ph==="hit"?GRACE:0),"真假停留不同"); } ok(T.S.g.ph === "hit", "沒有出真的"); const was = { ...T.S.g.v };
    T.ids.forEach((p, i) => { if (!(p in was) && !(z % 5 === 0 && p === "p1")) A(T, p, 200 + i * 40); }); if (T.S.g.ph === "hit") step(T); ok(T.S.g.ph === "res", "拍完要公布"); const sc = score(T.S.g.rv); for (const i in sc) {want[i] += sc[i]-2*(T.S.g.fault[i]||0);if(T.S.g.rv[i]!==HITW || T.S.g.fault[i])acted.add(i);} ok(T.ids.every(i => T.S.g.pt[i] === want[i]), "累計分數"); if (z === 7 && r === 2 && n > 3) { out = "p" + (n - 1); T.drop(out, true, true);  } step(T); }
  const g = T.S.g; ok(g.ph === "end", "五回合要結束 " + g.ph); const lo=Math.min(...[...acted].map(i=>want[i]));
  const all=Object.keys(want), idle=all.filter(i=>!acted.has(i));
  const slow=Math.max(...[...acted].filter(i=>want[i]===lo).map(i=>g.ms[i]));
  const bottom=[...acted].filter(i=>want[i]===lo && g.ms[i]===slow);
  const losers=out?[out]:idle.length?idle:bottom.length===acted.size?[]:bottom;
  ok(g.lose.slice().sort().join()===losers.sort().join(),"最低分喝 "+n+" "+z+" "+JSON.stringify({want,lose:g.lose,losers}));
  ok(g.top.every(([id,v])=>v===want[id]) && g.top.length===n,"末格成績不一致");
  clock+=1999; ok(!T.act("p0","next",null,g.r),"未滿兩秒不可再開"); clock++; T.here.forEach(i => T.act(i, "next", null, g.r)); ok(T.S.g.ph === "rule" && T.S.g.i === 0 && !Object.keys(T.S.g.pt).length, "再來一局要歸零");
}
{ const T = mk(4); step(T); T.drop("p2", false); let k = 0; while (T.S.g.ph !== "hit" && k++ < 9) step(T); for (const p of ["p0", "p1", "p3"]) A(T, p, 300); ok(T.S.g.ph === "res", "斷線的人不用等"); k = 0; while (T.S.g.ph !== "end" && k++ < 60) step(T); ok(T.S.g.ph === "end", "都不拍也走得完"); }
{ const T = mk(3); step(T); T.ids.forEach(p => A(T, p, -1)); ok(T.S.g.ph === "wait" && !Object.keys(T.S.g.v).length, "空牌不計"); }
{ const T = mk(3), g = T.S.g; T.S.g = { ph: "wait", seq: [], step: 0, say: "", v: {}, r: g.r, due: clock + 100 }; T.viewFor("p1"); A(T, "p1", -1); step(T); ok(T.S.g.R && T.S.g.ph === "rule", "舊的局要能重開"); }
// 用畫面的按下事件核對回饋與規則，包含相同的截止時間。
import { readFileSync } from "node:fs";
import vm from "node:vm";
const view = readFileSync(new URL("../js/reactview.js", import.meta.url), "utf8");
for (const [elapsed, expected] of [[65, 100], [345, 345], [HITW-1,HITW-1],[HITW,HITW],[HITW+100,HITW]]) {
  let now = 2000, shown, sent, sound, buzzed;
  const render = vm.runInNewContext("(" + view.slice(view.indexOf("function react(c)")) + ")", {
    useRef: current => ({ current }), useState: () => [null, v => shown = v], useEffect() {}, useLayoutEffect() {},
    performance: { now: () => now }, HITW, ROUNDS, OOPS:2, html: (_, ...args) => args,
    Risk: 0, Snatch: 0, Head: 0, Card: 0, sfx: v => sound = v, buzz: () => buzzed = true
  });
  const T = mk(3);
  while (T.S.g.ph !== "hit") step(T);
  const [tap] = render({ me: "p0", P: () => true, nm: i => i, sess: {}, g: T.viewFor("p0").g, act: (_, v) => A(T, "p0", sent = v) });
  now += elapsed;
  tap({ preventDefault() {} });
  ok(sent === expected && shown.time === T.S.g.v.p0, "按下與計分 " + elapsed);
  ok((sound === "clink") === (elapsed < HITW) && !!buzzed === (elapsed < HITW), "搶杯聲振 " + elapsed);
}
{
  const T=new Table(freshState("local"));
  for(let i=0;i<4;i++)T.addPlayer("p"+i,"客人"+i,[0,0]);
  T.act("p0","lob","react"); T.act("p0","start");
  for(const id of T.ids){
    const g=T.S.g;
    ok(g.ph==="handoff" && g.t===id && !g.due,"共機等待按開始");
    clock+=60000;T.pump();ok(g.ph==="handoff","交接時間要排除");
    T.act(id,"serve",null,g.r);
    for(let i=0;i<ROUNDS;i++){
      while(g.ph==="rule" || g.ph==="wait")step(T);
      ok(g.ph==="hit","共機翻牌");
      A(T,id,250+50*T.ids.indexOf(id));
      ok(g.ph==="res","共機揭曉"); step(T);
    }
  }
  ok(T.S.g.ph==="end" && T.S.g.lose.join()==="p3","共機四人逐輪比較");
}
{
  let seed=126, ties=0, locked=0, elapsed=0, first=0;
  const rnd=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)%n;
  for (let j=0;j<1000;j++) {
    const T=mk(10), g=T.S.g;
    T.rnd=rnd;
    let prev;
    for(let r=0;r<ROUNDS;r++) {
      step(T); step(T);
      if(g.ph==="hit") first++;
      while(g.ph==="wait") step(T);
      ok(g.yes.cups[0]!==prev,"連續同杯"); prev=g.yes.cups[0];
      const taps=T.ids.map(id=>[id,300+rnd(500)]).sort((a,b)=>a[1]-b[1]);
      const start=clock;
      for(const [id,ms] of taps) {clock=start+ms; A(T,id,ms);}
      step(T);
    }
    if(g.bottom.length>1) ties++;
    const U=mk(10), h=U.S.g;
    U.rnd=rnd;
    for(const id of U.ids.slice(1)) U.P(id).bot=1;
    const start=clock;
    for(let r=0;r<ROUNDS;r++) {
      step(U); step(U);
      const wrong=h.ph==="wait";
      clock+=300; A(U,"p0",wrong?-1:300);
      if(wrong) locked+=800;
      while(h.ph==="wait") {clock=U.dueAt();U.pump();}
      const hit=clock;
      if(wrong){
        while(U.dueAt()<=hit+300){clock=U.dueAt();U.pump();}
        clock=hit+300;A(U,"p0",300);
      }
      const done=clock;
      while(h.ph==="hit"){clock=U.dueAt();U.pump();}
      locked+=clock-done;
      step(U);
    }
    elapsed+=clock-start;
  }
  console.log({ties,first,locked,elapsed,ratio:locked/elapsed});
  ok(ties<50 && first>0 && locked/elapsed<.2,"千局並列或鎖手");
}
{
  const T=mk(3),g=T.S.g;
  step(T);g.seq=[RULES.pair.no(T)];step(T);
  clock+=500;A(T,"p1",-1);
  const at=clock;step(T);clock=at+799;A(T,"p1",249);
  ok(!("p1" in g.v),"冷卻未滿");
  clock++;A(T,"p1",250);A(T,"p0",320);A(T,"p2",410);
  ok(g.add.p1===0 && g.add.p0===0 && g.add.p2===-1,"拍錯後補拍");
  T.lost("p2");clock+=9000;T.pump();T.addPlayer("p2");
  while(g.ph!=="hit") step(T);
  A(T,"p2",100);
  ok(g.v.p2===100,"回座能繼續拍");
  while(g.ph!=="end"){
    if(g.ph==="hit"){A(T,"p0",200);A(T,"p1",300);A(T,"p2",900);}
    step(T);
  }
  ok(g.top.some(([id])=>id==="p2") && g.lose.join()==="p2","回座仍計成績與墊底");
}
console.log(bad ? `搶杯：${bad} 個問題` : "搶杯 ok"); process.exit(bad ? 1 : 0);
