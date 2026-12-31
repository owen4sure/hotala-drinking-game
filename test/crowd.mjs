// 觀眾席：猜誰喝、合起來一票、看不到秘密
import { Table, freshState } from "../shared/engine.js"; import { Crowd, SEATS } from "../shared/crowd.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗", m); } };
const K = i => "fan" + String(i).padStart(12, "0"), A = (T, p, a, x) => T.act(p, a, x, T.S.g.r);
const mk = (n, k, f) => { const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; const C = new Crowd(T), L = []; C.here = () => L; for (let i = 0; i < f; i++) { ok(C.join(K(i), "觀" + i), "入席"); L.push(K(i)); } if (k) { T.act("p0", "lob", k); T.act("p0", "start");
    T.drink(["p1"], 1);
    ok(!T.S.sip && !C.settle(), "全桌未操作不記帳");
    ok(!A(T,"p0","touch") && T.S.idleUntil,"碰一下不算開玩");
    if(k==="king") ok(A(T,T.S.g.t,"task",0) && !T.S.idleUntil,"國王選題"); } return [T, C, L]; };
{ const [T, C, L] = mk(4, "king", 3); ok(C.pick(K(0), "p1") && C.pick(K(1), "p2") && !C.pick(K(2), "沒這人") && !C.pick("別人", "p1"), "猜");
  clock += 5000; ok(C.pick(K(2), "p1"), "晚猜"); clock += 1000; T.drink(["p1"], 1); ok(C.settle() && !C.settle(), "只結一次"); ok(C.view(K(0)).pt === 2 && C.view(K(0)).pick === null && C.view(K(1)).pt === 0 && C.view(K(1)).last.n === 0, "對答案"); ok(C.view(K(2)).pick === "p1" && C.view(K(2)).pt === 0, "三秒內改的留到下次");
  clock += 5000; T.drink(["p1", "p0"], 1); C.settle(); ok(C.view(K(2)).pt === 1, "兩個人喝只加一分"); ok(C.sum().n === 3 && C.sum().top[0].join() === "觀0,2", "排名"); const s = JSON.stringify(T.viewFor("p1")); ok(!s.includes(K(0)) && !s.includes("fsip"), "觀眾代號不外流");
  C.pick(K(0), "p3"); T.drop("p3"); ok(C.view(K(0)).pick === null, "猜的人走了"); ok(C.join(K(0), "觀0") && C.view(K(0)).pt === 2, "回來分數還在"); while (L.length < SEATS) { const k = K(L.length); ok(C.join(k, "多"), "還有位子"); L.push(k); } ok(!C.join(K(999), "多"), "坐滿"); }
for (const game of ["quip", "sign"]) for (const votes of [[1, 1, 0], [0, 1], []]) {
  const [T,C]=mk(game==="quip"?6:5,game,3), g=T.S.g;
  for(const p of T.ids){
    if(game==="sign") A(T,p,"text","招牌"+p);
    else for(const z of T.viewFor(p).g.mine) A(T,p,"text",[z.d,"答"+p]);
  }
  ok(g.ph==="vote",game+" 到投票");
  ok(!C.vote(K(0),g.r-1,0) && !C.vote(K(0),g.r,5),"亂投不收");
  votes.forEach((x,i)=>ok(C.vote(K(i),g.r,x),"投"));
  const majority=votes.length===3;
  if(game==="quip"){
    const second=T.viewFor("tv").g.box[1];
    ok(T.viewFor("tv").g.need.length===4,"兩位作者不投票");
    for(const p of T.ids.filter(p=>!g.D[0].p.includes(p))) A(T,p,"vote",0);
    const v=g.D[0].v;
    ok(g.ph==="vote" && g.i===1 && !T.viewFor("tv").g.D && !Object.keys(g.v).length,"下一組清票");
    clock=g.due;T.pump();
    ok(g.ph==="vote" && g.i===2 && !T.viewFor("tv").g.D && !Object.keys(g.v).length,"末組清票");
    clock=g.due;T.pump();
    ok(g.ph==="show" && g.i===0 && !T.viewFor("tv").g.D && T.viewFor("tv").g.reveal.n.join()===g.D[0].n.join(),"只揭當組");
    clock=g.due;T.pump();
    ok(v.fans===(majority?1:undefined) && Object.keys(v).length===4+Number(majority),"合併觀眾票");
    while(g.ph==="vote" || g.ph==="show") { clock=g.due; T.pump(); }
    ok(g.ph==="end" && g.D[0].a[1]===second && g.D.slice(1).every(d=>d.n.every(n=>n===0)),"神回覆依大螢幕順序計票，觀眾票不跨組");
    ok(g.D[0].n.join()===(majority?"4,1":"4,0"),"票數入帳");
  }else{
    const winner=T.ids.find(p=>"招牌"+p===T.viewFor("tv").g.cards[1].t);
    ok(!!winner,"大螢幕第二張有作者");
    for(const p of T.ids) A(T,p,"vote",g.orders[p].findIndex(j=>g.cards[j].ids.includes(T.next(p))));
    ok(g.ph==="name" && g.top.length===(majority?1:5) && g.top.includes(winner),"觀眾票決定誰能指定");
    for(const p of g.top) ok(A(T,p,"name",T.next(p)),"最高票指定");
    ok(g.ph==="end" && g.tab.length===5 && g.tab.every(z=>z.n===1+Number(majority&&z.id===winner)),"觀眾按大螢幕順序投票");
  }
}
{ const [T,C]=mk(4,"quip",1),g=T.S.g;
  for(const p of T.ids) A(T,p,"text",[0,"答"+p]);
  const [a,b]=g.D[0].p;
  ok(T.viewFor(a).g.box[0]===T.viewFor("tv").g.box[1],"移除本人答案");
  ok(C.vote(K(0),g.r,1),"觀眾投大螢幕第二句");
  A(T,a,"vote",0);
  clock=g.due;T.pump();
  ok(g.D[0].n.join()==="0,2,0,0" && g.D[0].top[0]===b,"四人桌觀眾與玩家計票一致");
}
{ const [T]=mk(4,"quip",0); T.crowd=null;
  for(const p of T.ids) for(const z of T.viewFor(p).g.mine) A(T,p,"text",[z.d,"答"+p]);
  for(let i=0;i<2;i++){clock=T.S.g.due;T.pump();}
  ok(T.S.g.ph==="end","沒有觀眾照樣玩完");
}
console.log(bad ? `觀眾席：${bad} 個問題` : "觀眾席 ok"); process.exit(bad ? 1 : 0);
