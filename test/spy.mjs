// 誰是臥底：同步、描述、投票、離席、保密
import { Table, freshState } from "../shared/engine.js"; import { leak, badSpy } from "../shared/games.js"; import { PAIRS } from "../shared/content.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗", m); } };
ok(!leak("珍珠奶茶", "好喝的茶") && leak("珍珠奶茶", "喝珍珠奶茶") && !leak("珍珠奶茶", "要搖一搖") && !leak("你是白板", "你是"), "只擋完整詞"); ok(new Set(PAIRS.map(p => [...p].sort().join())).size === PAIRS.length && PAIRS.every(p => p.length === 2 && p[0] !== p[1]), "詞組重複");
const mk = (n, o) => { const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", "spy"); T.act("p0", "opt", o); T.act("p0", "start"); return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), G = (T, p) => T.viewFor(p).g, seen = T => T.ids.forEach(p => A(T, p, "seen"));
// 更新前的白板局，白板玩家也拿不到另一個詞。
{ const T = mk(5,0), g = T.S.g, id = g.spy[0];
  g.md = 1; g.w = ["綠茶","紅茶"];
  const v = G(T,id);
  ok(v.word === "你是白板" && !v.w && !G(T,"tv").word, "白板局不洩詞");
  ok(G(T,g.ids.find(i=>i!==id)).word === "綠茶","一般玩家照常拿詞");
}
ok(PAIRS.every(([a,b])=>!a.includes(b)&&!b.includes(a)),"不含對方的詞");
for(const n of [2,3,9,10,12]) ok(!mk(n).S.game,"限制人數");
const line=(T,p)=>["下班常常經過市場會聽到這種聲音","熱鬧的時候大家都想來看看","陰天躲在家裡吃飽再出門逛街","朋友聚餐聊天打發時間很不錯","abcdefg hecho"].find(x=>!badSpy(G(T,p).word,x));
function round(T) {
  const g=T.S.g;
  for (const p of g.od) {
    const h=G(T,p);
    ok(h.t===p && !h.w && !h.spy && !G(T,"tv").word,"只見自己的詞");
    for(const bad of ["","第一個字","！",h.word]) {A(T,p,"said",bad);ok(!(p in g.v),"必填且不能破題");}
    A(T,p,"said",line(T,p));
    if(g.ph==="talk") {
      ok(G(T,"tv").v[p]===1 && !G(T,"tv").say.some(x=>x[2]===g.n),"提交不可偷看");
      A(T,"p0","tovote");ok(g.ph==="talk","不能代按");
    }
  }
  ok(g.ph==="vote" && g.say.filter(x=>x[2]===g.n && x[1].length===12).length===g.od.length,"完整公開");
}
function vote(T,x) {
  const g=T.S.g;
  for(const p of g.ids) {
    A(T,p,"vote",p===x?g.od.find(i=>i!==p):x);
    if(g.ph==="vote") ok(G(T,"tv").v[p]===1 && G(T,p).v[p]!==1,"保留自己票向");
  }
}
for(const n of [4,5,6,7,8]) for(let z=0;z<24;z++) {
  const T=mk(n),g=T.S.g;
  ok(g.spy.length===(n>=7?2:1),"臥底人數");
  if(z%2) seen(T); else {ok(g.due-clock===10000,"看詞十秒");clock=g.due;T.pump();}
  round(T);
  if(z%3===0) {
    const x=g.ids.find(i=>!g.spy.includes(i));
    vote(T,x);ok(g.ph==="out" && G(T,"tv").lastSpy===false && Object.keys(g.vt).length===n,"冤枉好人");
    A(T,"p0","more");ok(!g.od.includes(x),"出局不再描述");round(T);
  }
  for(const x of g.spy) {if(g.ph==="out"){clock=g.due;T.pump();round(T);}vote(T,x);}
  ok(g.ph==="end" && g.win==="civ" && g.lose.length===g.spy.length && g.lose.every(i=>g.spy.includes(i)),"輸贏與口數");
  ok(!A(T,T.S.host,"next"),"先停兩秒");clock+=2000;T.here.forEach(p=>A(T,p,"next"));
  ok(T.S.g.ph==="word" && !T.S.g.say.length,"下一局");
}
for(let z=0;z<60;z++){
  const T=mk(5),g=T.S.g;seen(T);
  if(z%3) round(T);
  else {
    const id=g.od[0];
    ok(G(T,id).t===id && A(T,id,"said",line(T,id)) && !T.S.idleUntil,"本人描述後才算開玩");
  }
  const p=g.ids[0],due=g.due;
  if(z%4<2){T.drop(p,true,true);ok(g.out.includes(p)&&["end","out"].includes(g.ph),"離席");}
  else {T.lost(p);clock+=700;T.pump();ok(!g.out.length && g.due===due,"短斷不出局");T.addPlayer(p);ok(G(T,p).word,"重連拿詞");}
}
for(const short of [true,false]){
  const T=mk(4),g=T.S.g;seen(T);round(T);
  for(let k=0;k<2 && g.ph==="vote";k++){
    for(const p of short?["p0"]:T.ids) A(T,p,"vote",["p1","p0","p1","p0"][+p[1]]);
    if(short){clock=g.due;T.pump();}else if(!k)ok(g.runoff.length===2 && g.ph==="vote","重投");
  }
  ok(short?g.win==="tie"&&!g.lose.length&&T.ids.every(i=>!T.P(i).sips):g.win==="spy"&&g.lose.length===3&&T.ids.every(i=>T.P(i).sips===+!g.spy.includes(i)),"票少免喝，再平臥底贏");
}
for(const o of [0,1]) {
  const T=mk(4,o);T.S.mode="local";T.begin("spy");const g=T.S.g;
  for(const a of ["seen","said","vote"])for(const p of g.od) {
    ok(!g.due && g.hand,"交棒不倒數"); A(T,p,"serve");ok(g.due>clock,"開始計時");
    A(T,p,a,a==="vote"?p===g.spy[0]?g.ids.find(i=>i!==p):g.spy[0]:line(T,p));
  }
  ok(g.win==="civ","共機結束");
}
{const T=mk(4),g=T.S.g;delete g.od;delete g.say;delete g.n;delete g.md;seen(T);round(T);vote(T,g.spy[0]);ok(g.win==="civ","接舊局");}
{
  const T=mk(4);T.S.mode="local";T.begin("spy");const g=T.S.g;
  for(let j=0;j<12 && g.ph!=="end";j++){
    const p=T.viewFor("tv").g.need.find(i=>!(i in g.v));
    ok(p && g.hand && !g.due,"共機逾時交給下一位");
    A(T,p,"serve");
    if(g.ph==="vote") {clock=g.due;T.pump();}
    else A(T,p,g.ph==="talk"?"said":"seen",line(T,p));
  }
  ok(g.ph==="end"&&!g.lose.length,"共機全棄票不循環");
}
{
  const T=mk(4),g=T.S.g;seen(T);round(T);
  const spy=g.spy[0];
  while(g.ph==="vote"){
    vote(T,g.od.find(i=>i!==spy));
    if(g.ph==="out"){A(T,"p0","more");round(T);}
  }
  ok(g.win==="spy" && g.lose.length===3 && !T.P(spy).sips,"追平好人即勝");
}
console.log("誰是臥底",bad);if(bad)process.exit(1);
for(const x of ["我珍四喔","好喝的茶","針線","像蜘蛛","好喝３","第貳杯","①"]) if(!badSpy("珍珠奶茶",x)) throw Error(x);
if (badSpy("珍珠奶茶","甜甜的飲料")) throw Error("一般線索");
{
  const T=mk(4),g=T.S.g;seen(T);round(T);
  const [a,b,c]=g.ids.filter(i=>i!==g.spy[0]), s=g.spy[0];
  A(T,a,"vote",s); A(T,s,"vote",a); T.lost(s);
  A(T,b,"vote",s);
  if(g.v[a]!==s || g.v[b]!==s || g.v[s]!==a) throw Error("斷線票");
  T.addPlayer(s);
  if(G(T,s).v[s]!==a) throw Error("重連票");
  clock=g.due;T.pump();
  if(T.P(c).sips || !T.P(s).sips || g.win!=="civ") throw Error("漏投不加罰");
}
{
  const T=mk(4),g=T.S.g;seen(T);
  T.ids.slice(1).forEach(i=>T.lost(i));clock+=9000;T.pump();
  if(!g.void || T.S.players.some(p=>p.sips||p.wins)) throw Error("不足四人");
}
// 漏看後不必重等，回來選人就給正常時間。
for(const wake of [true,false]){
  const T=mk(4),g=T.S.g,[a,b,c,d]=T.ids;
  for(const p of [a,b,c]) A(T,p,"seen");
  clock=g.due; T.pump();
  const start=clock;
  for(const p of [a,b,c]) A(T,p,"said",line(T,p));
  if(g.due!==start+3000) throw Error("漏看後只等三秒");
  if(wake){
    clock+=1500; A(T,d,"awake");
    if(g.endAt!==start+15000) throw Error("恢復描述時限");
    A(T,d,"said",line(T,d));
  }else{clock=g.due;T.pump();}
  if(g.ph!=="vote" || g.due!==clock+30000)throw Error("投票三十秒");
  clock+=4100;
  for(const p of [a,b,c])A(T,p,"vote",p===a?b:a);
  if(wake){
    if(g.ph!=="vote")throw Error("已回來不能跳過");
    A(T,d,"awake");if(g.due!==g.since+30000)throw Error("恢復投票");
    A(T,d,"vote",b);
    const tv=G(T,"tv");
    if(tv.firstVote || tv.counts[a]!==2 || tv.counts[b]!==2) throw Error("重投只公開票數");
    A(T,a,"vote",c);if(a in g.v)throw Error("不可改投其他人");
  }else if(g.ph==="vote")throw Error("其他人都投完就開");
}
