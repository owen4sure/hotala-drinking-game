// 射龍門：各自門柱，共翻三輪
import { Table, freshState } from "../shared/engine.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗", m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + " " + JSON.stringify(a));
const mk = (n, mode = "room") => { const T = new Table(freshState(mode)); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", "gate"); T.act("p0", "start"); return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), go = (T, ms) => { clock += ms; T.pump(); };
const seen = {};
for (const mode of ["room","local"]) for (let z=0;z<300;z++) {
  const T=mk(mode==="room"?10:4,mode),g=T.S.g;
  const points=Object.fromEntries(T.ids.map(i=>[i,0]));
  for (let rd=1;rd<=3;rd++) {
    ok(g.ph==="bet" && g.rd===rd && !g.t,"三輪沒有射手");
    ok(new Set(Object.values(g.gates).map(l=>l.map(i=>i%13).join())).size===T.ids.length,"門柱不同");
    const picks={};
    for (const [j,id] of T.ids.entries()) {
      const view=T.viewFor(id).g, tv=T.viewFor("tv").g;
      ok(!view.plan && !tv.plan && !view.gates && !tv.gates && tv.c==null && view.c==null && !view.side[id],"門柱及公牌保密");
      eq([view.a,view.b],g.gates[id],"自己門柱正確");
      const gap=view.b%13-view.a%13-1;
      ok(gap>=3 && gap<=9,"不發太窄太寬");
      ok(!tv.widths && !view.widths && !tv.outs,"不公開別人的門寬");
      eq(tv.side,{},"翻牌前看不到射或不射");
      if (T.local) {
        go(T,16000);ok(!g.due && !(id in g.v),"交接不計時");
        A(T,T.next(id),"serve");ok(!g.due,"不能代開");
        A(T,id,"serve");
      }
      if (!j) {
        go(T,5100); ok(g.ph==="bet","不能提前開");
        A(T,id,"stand","bad");ok(!(id in g.v),"錯誤輸入");
      }
      picks[id]=(z+j+rd)%2?"y":"n";
      A(T,id,j?"stand":picks[id]==="y"?"shoot":"fold",j?picks[id]:1);
      if (g.ph==="bet") {
        eq(T.viewFor(T.next(id)).g.v[id],1,"選邊保密");
        A(T,id,"stand",picks[id]==="y"?"n":"y");
        eq(g.v[id],+(picks[id]==="y"),"鎖定");
      }
    }
    ok(g.ph==="flip","全部選好翻牌");
    for (const id of T.ids) {
      const [a,b]=g.gates[id], rank=g.c%13;
      ok(g.c!==a && g.c!==b,"公牌不得重複門柱");
      const out=rank>a%13 && rank<b%13?"in":rank===a%13 || rank===b%13?"post":"miss";
      seen[out]=(seen[out]||0)+1;
      eq(T.viewFor(id).g.out,out,"各自判定");
      const change=picks[id]==="n"?-1:out==="in"?1:out==="post"?-2:-1;
      eq(g.delta[id],change,"舊格式射與不射逐席計分");
      points[id]+=change;
    }
    eq(g.pt,points,"翻牌分數"); ok(Object.values(g.pt).every(Number.isInteger),"整數計分");
    for (const id of [...T.ids,"tv"]) {
      const shown=T.viewFor(id).g;
      eq(shown.pt,points,"開牌即公布總分");
      eq(shown.delta,g.delta,"每席看見當輪分差");
    }
    go(T,1999);ok(g.ph==="flip","全桌看滿兩秒");
    go(T,1);
  }
  eq(g.ph,"end","三輪結算");
  eq(g.pt,points,"終幀相同");
  const scores=Object.values(points), lose=new Set(scores).size===1?[]:T.ids.filter(i=>points[i]===Math.min(...scores));
  eq(g.lose,lose,"總分最低");
  ok(T.ids.every(i=>T.P(i).sips===+lose.includes(i)),"最低各一口");
}
ok(Object.keys(seen).length===3,"三種結果");
{
  const T=mk(4),g=T.S.g; A(T,"p0","shoot",1);T.drop("p0",false,true);
  go(T,8000);eq(g.side,{p0:"y",p1:"n",p2:"n",p3:"n"},"離席不重發，逾時不射");
}
// 命運酒瓶只由被點的人決定
const mb = (n, mode) => { const T = mk(n, mode); T.act("p0", "menu"); T.act("p0", "lob", "bottle"); T.act("p0", "start"); const g=T.S.g;
  if(T.local){ok(g.hand && !g.due && !g.endAt,"等轉瓶者開始"); A(T,g.from,"serve");}
  A(T,g.from,"spin"); go(T,2400);
  if(T.local){ok(g.hand && !g.due && !g.endAt,"等被指者開始"); A(T,g.t,"serve");} return T; };
for (const mode of ["local","room"]) for (const a of ["done","drink"]) {
  const T = mb(4,mode), g = T.S.g, t = g.t;
  A(T,T.next(t),"kind","ask"); eq(g.ph,"choose","別人不能選");
  A(T,t,"kind","dare"); A(T,T.next(t),"drink"); eq(g.ph,"card","別人不能代喝");
  A(T,t,a); eq([g.log[0],T.P(t).sips],[[t,a],+(a==="drink")],"本人完成或記一口");
  eq(g.from,t,"接手轉瓶");
  eq(g.ph,"ready","完成和喝一口都可手轉"); eq(g.due-g.since,3000,"三秒內可以手轉");
  for(let i=2;i<=6;i++){
    if(g.ph==="ready"){A(T,g.from,"spin");eq(g.ph,"spin","點瓶立即續轉");eq(g.due-clock,2400,"轉動和停留");}
    go(T,2400);
    if(T.local)A(T,g.t,"serve");
    A(T,g.t,"kind","ask"); A(T,g.t,i===6?a:"done");
    eq(g.log.length,i,"只記一次");
  }
  eq([g.ph,g.ok],["end",+(a==="done")],"六轉結算");
}
{
  const T=mk(4),g=T.S.g;
  let wait=0;
  for(let i=0;i<3;i++){
    for(const id of T.ids.slice(1)) A(T,id,"stand","y");
    wait+=g.due-clock;
    go(T,g.due-clock);
    eq(g.ph,"flip","等不到人也照常開牌");
    eq(g.delta.p0,-1,"沒選跟不射一樣賠底注");
    go(T,2000);
  }
  eq(wait,15000,"三輪等同一席合計最多十五秒");
  eq(g.ph,"end","三次開牌後結算");
}
// 同一批牌對電腦，看門寬押分要比永遠不射少墊底。
for(const n of [2,4,10]){
  const losses=[0,0];
  for(let i=0;i<300;i++) for(let k=0;k<2;k++){
    let seed=1773+n*901+i*7919;
    const T=new Table(freshState("solo"));
    T.rnd=m=>Math.floor((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296*m);
    for(let j=0;j<n;j++) T.addPlayer("p"+j,"玩家"+j,[0,0],j?1:0);
    T.S.host="p0";T.act("p0","lob","gate");T.act("p0","start");
    const g=T.S.g;
    for(let r=1;r<=3;r++){
      const [a,b]=g.gates.p0, w=b%13-a%13-1;
      A(T,"p0","stand",k?0:w>=8?3:w===7?2:w>=5?1:0);
      for(let j=0;j<20 && g.ph==="bet";j++)go(T,T.dueAt()-clock);
      eq(g.ph,"flip","策略對照確實開牌");
      go(T,2000);
    }
    eq(g.ph,"end","策略對照確實結算");
    losses[k]+=Number(g.lose.includes("p0"));
  }
  ok(losses[0]<losses[1],n+" 人看門寬少墊底 "+losses);
}
console.log(bad ? `射龍門：${bad} 個問題` : `射龍門、命運酒瓶 ok ${JSON.stringify(seen)}`); process.exit(bad ? 1 : 0);
