// 隨機傳遞，傳遞不延長引信
import { Table, freshState } from "../shared/engine.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗", m); } };
const mk = (n, o = 0, mode = "room") => { const T = new Table(freshState(mode)); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", "bomb"); T.act("p0", "opt", o); T.act("p0", "start"); return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), seen = new Set();
for (const n of [2,3,4,5,6]) {
  const T=mk(n), g=T.S.g; A(T,"p0","light");
  const due=g.due, q=g.q;
  ok(due-clock>=15000 && due-clock<=21000,"引信範圍");
  for(let i=0;i<15 && clock+1000<due;i++){
    const p=g.t, next=T.next(p);
    ok(!T.viewFor(p).g.due,"不能看到引信");
    A(T,next,"pass"); ok(g.t===p,"沒拿到不能傳");
    clock+=99; const old=g.r;
    clock++; A(T,p,"pass"); ok(g.t!==p && T.active(g.t) && g.due===due && g.q===q,"隨機傳，不延長引信");
    T.act(p,"pass",null,old); ok(g.r!==old && g.t!==p,"不可重送");
    if (!i) {
      const receiver=g.t; A(T,receiver,"repeat"); ok(g.t===receiver,"不能退回"); A(T,p,"repeat"); ok(g.t===receiver && g.last===p,"不能連退");
    }
  }
  if(n>2){const old=g.t; T.lost(old); ok(g.t!==old && g.due===due,"斷線換人"); T.addPlayer(old);const b=g.t;T.drop(b);ok(g.t!==b && g.due===due,"離席換人");}
  clock=due+1; T.pump();
  ok(g.ph==="end" && g.lose[0]===g.t && T.P(g.t).sips===1,"爆了喝");
}
if(bad) process.exit(1);
for(const n of [2,3,4,5,6])for(const mode of n<=4?["room","local"]:["room"]){
  const T=mk(n,0,mode),g=T.S.g;
  A(T,g.t,"light");
  let end=g.due, lap=new Set();
  while(clock+1000<end) {
    if(lap.has(g.t) || g.due!==end || g.ph!=="run")throw Error("輪完前重複或引信變長");
    lap.add(g.t); if(lap.size===n)lap.clear();
    clock+=1000; A(T,g.t,"pass");
    if(T.local) {
      if(!g.hand || T.viewFor(g.t).g.hand!==1) throw Error("交機或引信洩漏");
      const r=g.r;
      A(T,g.t,"pass");
      if(r!==g.r) throw Error("未接手先傳");
      clock+=300; end+=300; A(T,g.t,"serve");
    }
  }
  clock=end; T.pump();
  if(g.ph!=="end" || T.P(g.t).sips!==1) throw Error("引信到期未爆");
}
for(const n of [7,10,12])if(mk(n).S.game)throw Error("超過六人仍開局");
for(const n of [2,3,4,6]){
  const T=mk(n),g=T.S.g;
  clock=g.due;T.pump();
  const p=g.t, end=g.due;
  if(A(T,p,"touch") || !T.S.idleUntil)throw Error("空白算出手");
  clock+=10;A(T,p,"pass");
  const voters=T.ids.filter(i=>i!==p);
  A(T,p,"reject");
  for(let i=0;i<g.quorum;i++){
    if(g.t===p)throw Error("少數退回");
    A(T,voters[i],"reject"); A(T,voters[i],"reject");
  }
  if(g.t!==p || g.last || g.due!==end || g.passed[p])throw Error("退回");
  A(T,voters[0],"reject");if(g.last || g.t!==p)throw Error("可連退");
  A(T,p,"pass");if(g.last!==p)throw Error("新答案不能退");
}
console.log("炸彈 PASS");
{
  const T=mk(3),g=T.S.g;
  clock=g.due;T.pump();
  const p=g.t, end=g.due, voters=T.ids.filter(i=>i!==p);
  clock+=10000;
  A(T,p,"pass");
  for(const i of voters) A(T,i,"reject");
  clock=end-300;
  A(T,p,"pass");
  if(g.due!==clock+900 || T.viewFor(g.t).g.fuse)throw Error("退回時間或引信外洩");
  clock+=500;
  for(const i of voters) A(T,i,"reject");
  if(g.ph!=="end" || g.lose[0]!==p || T.P(p).sips!==1)throw Error("重答離題誤炸接手人");
}
