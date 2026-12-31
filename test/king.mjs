// 國王牌、心裡讀秒
import { Table, freshState } from "../shared/engine.js"; import { GAMES } from "../shared/games.js"; import { KRULE } from "../shared/content.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; if (bad < 15) console.log("✗", m); } };
ok(new Set(KRULE).size === KRULE.length, "規矩重複");
const mk = (n, k) => { const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", k); T.act("p0", "start"); return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), sips = T => T.ids.map(i => T.P(i).sips);
for(const n of [3,4,6,10,12]) {
  const T=mk(n,"king"), seen=new Set();
  for(let i=0;i<n;i++){
    const g=T.S.g,p=g.t,[x,y]=g.deck, before=T.P(x).sips, wx=T.P(x).wins, wy=T.P(y).wins;
    ok(!seen.has(p),"全桌輪流");seen.add(p);
    ok(!T.viewFor(p).g.deck && !T.viewFor(p).g.number && !T.viewFor(p).g.queue,"國王不能看牌");
    ok(T.viewFor(x).g.number===1 && !T.viewFor("tv").g.deck && !T.viewFor(x).g.tasks,"只送自己的號碼");
    A(T,x,"task",1); A(T,p,"give",1); ok(!g.q && !g.pair.length,"先選題");
    A(T,p,"task",0);A(T,x,"give",1);A(T,p,"give",12);ok(!g.pair.length,"非國王、無效號碼");
    A(T,p,"give",1);A(T,p,"give",1);ok(g.pair.length===1 && !T.viewFor(p).g.pair,"第一人保密");
    A(T,p,"give",2);ok(g.to===y && g.acting && g.due-clock===10000 && g.actor===0,"叫兩位先演");
    A(T,p,"vote",y); A(T,p,"perform"); A(T,y,"perform");
    ok(g.acting && !g.actor && !Object.keys(g.v).length,"表演期間不能投票或代演");
    A(T,x,"perform");
    ok(g.actor===1 && g.acting && g.due-clock===10000,"換人另給十秒");
    clock+=250; A(T,y,"perform");
    ok(!g.acting && g.due-clock===10000,"表演結束另給十秒");
    clock+=1000; A(T,x,"vote",x); ok(!(x in g.v),"不能自判");
    const prev=T.P(p).sips;
    if(i) for(const id of T.ids.filter(a=>a!==x && a!==y)) A(T,id,"vote",y);
    else {clock=g.due;T.pump();}
    ok(g.ph==="end" && T.P(x).sips===before+1 && T.P(x).wins===wx && T.P(y).wins===wy+Number(i>0) && T.P(p).sips===prev && (i||g.empty&&g.missed.length===n-2&&g.lose.length===2&&g.pair.every(id=>g.lose.includes(id))),"只罰輸家，零票台上兩人喝");
    T.begin("king",g);
  }
}
for(const second of [false,true]) for(const timeout of [false,true]){
  const T=mk(4,"king"),g=T.S.g,[x,y]=g.deck,quit=second?y:x;
  A(T,g.t,"task",0);A(T,g.t,"give",1);A(T,g.t,"give",2);
  A(T,g.t,"pass");ok(g.acting,"台下不能代棄演");
  if(second) A(T,x,"perform");
  if(timeout){clock=g.due;T.pump();}else A(T,quit,"pass");
  ok(g.ph==="end"&&g.quit===quit&&g.lose.join()===quit&&T.P(quit).sips===1&&!Object.keys(g.v).length,"棄演直接輸");
}
for (const n of [3,4,5,6]) {
  const T=mk(n,"king"),g=T.S.g,[x,y]=g.deck;
  const other=g.deck.slice(2);
  A(T,g.t,"task",0); A(T,g.t,"give",1); A(T,g.t,"give",2);
  A(T,x,"perform"); clock+=3000; A(T,y,"perform");
  clock+=1100;
  if(n===6) {
    A(T,g.t,"vote",x); T.lost(x);
    ok(g.ph==="king" && g.again && !g.pair.length && !Object.keys(g.v).length && !T.viewFor(g.t).g.nums.includes(1),"斷線重叫");
    continue;
  }
  if(n===3) A(T,g.t,"vote",y);
  else {
    A(T,other[0],"vote",y);
    if(n===5) A(T,other[1],"vote",x);
    clock=g.due;T.pump();
    if(n===5) {
      ok(g.ph==="end" && !g.champion && g.lose.length===2,"同票立即結算");
      A(T,g.t,"vote",y);
    }
  }
  ok(g.ph==="end" && g.champion===(n===5?null:y) && g.counts.join()===(n===5?"1,1":"0,1") && (n===5?g.lose.includes(x)&&g.lose.includes(y):g.lose.join()===x),"有效票和同票 "+n);
}
{
  const T=mk(5,"king"),g=T.S.g,[x,y,a,b]=g.deck;
  A(T,g.t,"task",0); A(T,g.t,"give",1); A(T,g.t,"give",2); A(T,x,"perform"); clock+=3000; A(T,y,"perform");
  A(T,a,"vote",x); A(T,b,"vote",y);
  clock=g.due;T.pump();
  ok(g.tie && g.lose.length===2 && g.missed.join()===g.t && !T.P(g.t).sips && T.P(x).sips===1 && T.P(y).sips===1,"平票兩人喝");
}
// 心裡讀秒倒數後按停。離席也照原成績計算，不轉罰別人。
function timer() {
  const T=mk(3,"timer"), g=T.S.g;
  ok(g.ph==="count" && g.at-clock===3000 && g.goal>=500 && g.goal<=1200,"三秒倒數與目標");
  clock=g.at; T.pump();
  return T;
}
for(const leave of [null,"best","worst"]) {
  const T=timer(), g=T.S.g;
  clock=g.at+g.goal*10;
  const order=leave==="best" ? ["p2","p0","p1"] : T.ids;
  // 先交離席者的成績，再收其餘兩人。
  if (leave) {
    const delta=leave==="best"?0:20;
    A(T,"p2","score",g.goal+delta);
    T.drop("p2",false,true);
  }
  order.forEach((p,i)=>{if(T.on(p)) A(T,p,"score",g.goal+i*10);});
  ok(g.ph==="end" && g.lose.join()===(leave?"p2":order[2]) && g.fin.map(x=>x[1]).join()==="0,10,20","單局誤差 "+leave);
  ok(T.P("p0").wins===1 && T.P("p2").sips===1 && T.P("p1").sips===0 && !T.P("p2").wins,"保留已交成績 "+leave);
}
{
  const T=timer(), g=T.S.g;
  clock=g.at+g.goal*10;
  T.ids.slice(0,2).forEach(p=>A(T,p,"score",g.goal));
  clock+=2999; T.pump(); ok(g.ph==="play","尚未逾時");
  clock++; T.pump();
  ok(g.ph==="end" && g.sum.p2===9999 && sips(T).join()==="0,0,1","沒按的時間到");
}
{
  const T=timer(), g=T.S.g;
  T.drop("p2",true,true);
  clock=g.at+g.goal*10;
  T.ids.forEach(p=>A(T,p,"score",g.goal));
  ok(g.ph==="end" && g.lose.join()==="p2" && T.P("p2").sips===1 && sips(T).join()==="0,0","離席未按排末，留桌兩人平手");
}
{ const T = mk(3, "king"), r = T.S.g.r; T.act("p1", "dry"); ok(T.P("p1").dry && T.viewFor("p2").players.find(p => p.id === "p1").dry && !T.P("p2").dry && T.S.g.r === r, "不喝酒只改自己，大家看得到，不打斷遊戲"); T.act("p1", "dry"); ok(!T.P("p1").dry, "可以關掉"); }
{
  const T=timer(), g=T.S.g;
  clock=g.at+g.goal*10;
  A(T,"p0","score",g.goal);
  ok(T.viewFor("tv").g.v.p0===1,"大螢幕不提早洩漏成績");
  clock=g.due; A(T,"p1","score",g.goal+299);
  ok(g.ph==="end" && g.lose.join()==="p1,p2","截止才送出和沒按並列最後");
  T.rnd=n=>n===8?g.goal/100-5:0;
  T.begin("timer",g);
  ok(T.S.g.goal!==g.goal,"再一局換目標");
}
// 輪流時按開始才倒數，倒數中連點不會按停。
import { readFileSync } from "node:fs";
const play = readFileSync(new URL("../js/play.js", import.meta.url), "utf8");
const timerView = play.slice(play.indexOf("  timer(c) {"), play.indexOf("\n  },", play.indexOf("  timer(c) {")) + 4);
const draw=new Function("html","Gap","Pan","TimerPrep","TimerTable","return ({" + timerView + "}).timer")(
  (parts,...args)=>parts[0].includes("readPlay") ? args[args.length-1] :
    args[parts.findIndex(x=>/on(PointerDown|Click)=$/.test(x))],null,null,null,null);
for(const local of [false,true]) {
  const T=local?new Table(freshState("local")):mk(3,"timer");
  if(local) { for(const p of ["p0","p1"]) T.addPlayer(p,p); T.begin("timer"); }
  const g=T.S.g;
  const c={local,g,me:"p0",nm:i=>i,sess:{now:()=>clock},act:(a,x)=>A(T,"p0",a,x)};
  if(local) {
    clock+=30000; T.pump();
    ok(g.ph==="handoff" && !g.due,"交接不計時");
    draw(c)();
  }
  ok(g.ph==="count" && !draw(c),"倒數無按停鍵");
  clock=g.at; T.pump(); clock+=160;
  draw(c)({preventDefault(){}});
  ok(g.v.p0===16,"按停使用實際經過時間 local="+local);
  if(local) ok(g.ph==="handoff" && g.t==="p1" && !g.due,"換人重新等開始");
}
console.log(bad ? `國王牌心裡讀秒：${bad} 個問題` : "國王牌心裡讀秒 ok"); process.exit(bad ? 1 : 0);
