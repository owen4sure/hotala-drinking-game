// 一次投票結算
import {talkStep} from "./endings.mjs";
import { Table, freshState } from "../shared/engine.js"; import { GAMES } from "../shared/games.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; if (bad < 15) console.log("✗", m); } };
const mk = (n, k, mode = "room") => { const T = new Table(freshState(mode)); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", k); T.act("p0", "start"); return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), sips = T => T.ids.map(i => T.P(i).sips).join(), all = (T, a, L) => L.forEach((x, i) => A(T, "p" + i, a, x));
for (const k of ["likely","never","minor","know"]) for (const n of [2,3,4,6,10,12]) {
  for (const count of [0,1,Math.floor(n/2),n]) {
    const T = mk(n,k), g = T.S.g;
    if (n < GAMES[k].min) { ok(!g,k+" 最低人數"); continue; }
    const people = g.t ? [g.t,...T.ids.filter(i => i !== g.t)] : T.ids;
    ok(T.dueAt() === clock+12000,k+" 出題倒數");
    for (let j=0; j<count; j++) {
      const id=people[j], x=k==="likely" ? people[j ? 0 : 1] : k==="never" ? [j%2,n-j] : +(j===1);
      A(T,id,"vote",x);
      if (j===0) {
        ok(T.viewFor(people[1]).g.v[id]===1,k+" 遮住");
        A(T,id,"vote",k==="likely" ? people[2] : k==="never" ? [1,0] : 1);
        ok(JSON.stringify(g.v[id])===JSON.stringify(x),k+" 鎖定");
        ok(!A(T,"p0","open") && g.ph==="pick",k+" 不能提前開");
      }
    }
    if (count<n) {
      clock+=11999; T.pump(); ok(T.S.g===g && g.ph==="pick",k+" 倒數沒縮短");
      clock++; T.pump();
    }
    if (!count) { ok(g!==T.S.g && !T.ids.some(i=>T.P(i).sips),k+" 全空換題"); continue; }
    if (g.ph==="tie") { clock+=3000; T.pump(); }
    ok(g.ph==="end",k+" 開票 "+n+"/"+count);
    for (const i of people.slice(count)) ok(T.P(i).sips===1,k+" 漏答");
    ok(T.ids.every(i=>T.P(i).sips<=1),k+" 一口上限");
    if (["likely","never"].includes(k)) for (const i of [...T.ids,"tv"]) {
      const h=T.viewFor(i).g;
      ok(!Object.keys(h.v).length && !Object.keys(h.vt||{}).length,k+" 結算無原票");
    }
  }
}
for (const k of ["likely","never","minor","know","deep"]) {
  ok(!mk(5,k,"local").S.g,k+" 共機上限");
  ok(!!mk(4,k,"local").S.g===["likely","deep"].includes(k),k+" 共機範圍");
}
{
  const T=mk(4,"likely");
  A(T,"p0","vote","p0"); ok(!("p0" in T.S.g.v),"禁止自投");
  all(T,"vote",["p1","p2","p1","p2"]); ok(T.S.g.ph==="tie","決勝");
  A(T,"p2","tap"); ok(T.S.g.ph==="tie","不能預按");
  clock+=901; A(T,"p3","tap"); A(T,"p2","tap");
  ok(T.S.g.ph==="tie" && Object.keys(T.S.g.v).join()==="p2","只有並列者能抽籤，等到截止");
  clock=T.S.g.due; T.pump(); ok(sips(T)==="0,1,0,0","只有參加者能免喝");
  clock+=2001; T.ids.forEach(i=>A(T,i,"next")); all(T,"vote",["p1","p2","p1","p1"]);
  clock+=2001; T.ids.forEach(i=>A(T,i,"next")); A(T,"p0","vote","p1");
  ok(!("p0" in T.S.g.v),"連中免選");
}
{
  const T=mk(4,"never"); all(T,"vote",[[1,2],[1,2],[0,0],[0,4]]);
  ok(sips(T)==="0,0,1,1" && T.S.g.cn===2,"只看猜測距離，並列");
}
for (const votes of [[0,1,1,0],[1,1,1,0],[0,0,0,0]]) {
  const T=mk(4,"minor"), g=T.S.g; T.rnd=()=>0; all(T,"vote",votes);
  ok(votes[1] ? g.ph==="end" && sips(T)===(votes[0]?"0,0,0,1":"1,0,0,1") : T.S.g!==g && !T.S.sip,"站對邊");
}
for (const k of ["bowl","gate","spy","fib","king","mine","liar","bottle"]) {
  for (const count of [0,1,3,6]) {
    const T=mk(6,k), g=T.S.g, r=g.r;
    for (const id of T.ids.slice(0,count)) {
      if(GAMES[k].tableTalk){ if(T.S.g.r===r) ok(talkStep(T),k+" 交稿"); continue; }
      const b=GAMES[k].bot?.(T,g,id);
      if (b && T.S.g.r===r) A(T,id,b[0],b[1]);
    }
    if (T.S.g.r===r) { clock+=15000; T.pump(); }
    ok(T.S.g?.r!==r,k+" 有人沒動仍推進 "+count);
  }
}
{ const T=mk(4,"likely"); A(T,"p1","vote","p3"); T.drop("p3"); ok(!("p1" in T.S.g.v),"被選者離席重投"); }
// 有獨立題型的投票，從正常流程進入開票階段。
for (const k of ["spy","sneak","stroke","fib","chain","sign","quip","letter"]) {
  const T=mk(6,k), d=GAMES[k], phase=k==="letter"?"read":k==="chain"?"poll":"vote";
  for(let step=0;step<100 && T.S.g.ph!==phase;step++) {
    const g=T.S.g, r=g.r;
    if (g.ph==="end") break;
    if(d.tableTalk && talkStep(T)) continue;
    if(k==="sneak"){
      const thief=T.ids.find(id=>T.viewFor(id).g.me==="thief");
      A(T,thief,"hold");clock=g.due;T.pump();
      for(let j=0;j<5;j++){A(T,thief,"lift");clock+=2000;A(T,thief,"hold");}
      ok(!g.wine && g.due-clock===1000,"偷滿五格");clock=g.due;T.pump();clock+=500;
      continue;
    }
    if(k==="stroke"){
      if(g.ph==="word") for(const id of T.ids) A(T,id,"seen");
      else if(g.ph==="draw") A(T,g.t,"ink",[[0,11,20,20,300,300]]);
      continue;
    }
    if(k==="spy"){
      for(const id of T.ids) ok(T.act(id,g.ph==="word"?"seen":"said","abcdef",r),"臥底看詞寫提示");
      continue;
    }
    if(k==="chain"){
      if(g.ph==="show"){A(T,"p0","funny",[0,1]);ok(!Object.keys(g.v).length,"翻書不能搶投");clock=g.due;T.pump();continue;}
      for(const id of T.ids){
        const ink=T.viewFor(id).g.ph==="draw";
        ok(T.act(id,ink?"ink":"text",ink?[[0,9,1,2,3,4]]:"第"+step+id,r),"交接力");
      }
      continue;
    }
    if(!d.tableTalk) for(const id of T.ids) {
      if(T.S.g.r!==r) break;
      const b=d.bot?.(T,g,id);
      if(b) A(T,id,b[0],b[1]);
    }
    if(T.S.g.r===r) { clock=T.dueAt(); T.pump(); }
  }
  ok(T.S.g.ph===phase,k+" 進投票");
  if(T.S.g.ph!==phase) continue;
  const ids=k==="chain"?T.ids:d.need(T,T.S.g), base=clock;
  if(k==="stroke") {
    const U=new Table(structuredClone(T.S)), g=U.S.g;
    ok(g.ink.length===6 && U.dueAt()===base+15000,"六筆畫完有十五秒投票");
    const [p,q,r]=ids.filter(i=>i!==g.fake);
    const V=new Table(structuredClone(T.S)), until=V.dueAt();
    for(const id of [p,q,r]) A(V,id,"vote",g.fake);
    clock=until-1; V.pump();
    ok(V.S.g.ph==="vote","差一毫秒不能開票");
    clock++; V.pump();
    ok(V.S.g.how==="caught" && V.P(g.fake).sips===1 && !V.P(g.fake).wins,"冒牌漏投仍被抓");
    ok(!A(V,g.fake,"vote",p) && !(g.fake in V.S.g.v),"逾時不收票");
    clock=base;
    A(U,p,"vote",q);
    ok(!A(U,p,"vote",r) && g.v[p]===q,"不能改投別人");
    U.drop(q,true,true);
    ok(!(p in g.v) && A(U,p,"vote",r) && g.v[p]===r && U.dueAt()===base+15000,"原目標離席可補投，不加時");
  }
  for(const count of [0,1,Math.floor(ids.length/2),ids.length]) {
    clock=base;
    const U=new Table(structuredClone(T.S)), g=U.S.g, r=g.r, until=U.dueAt();
    ok(k==="spy"?until===base+30000:until>base && until<=base+15000,k+" 投票有固定期限");
    for(const id of ids.slice(0,count)) {
      if(d.tableTalk) ok(talkStep(U),k+" 送票");
      else if(k==="stroke") A(U,id,"vote",U.next(id));
      else if(k==="spy") ok(A(U,id,"vote",U.next(id)),"臥底送票");
      else if(k==="chain"){
        const [i,pages]=U.viewFor(id).g.ballot.find(([,l])=>l.some(x=>x[1]));
        ok(A(U,id,"funny",[i,pages.findIndex(x=>x[1])]),"選一本一棒");
      }
      else { const b=d.bot(U,g,id); A(U,id,b[0],b[1]); }
      if(g.r===r) {
        const v=g.v[id];
        if(k==="chain"){
          const [i,l]=U.viewFor(id).g.ballot.find(([i,l])=>i!==v[0] && l.some(x=>x[1]));
          A(U,id,"funny",[i,l.findIndex(x=>x[1])]);
          ok(Array.isArray(v) && g.v[id]===v,k+" 每人只投一棒");
        }
        else ok(id in g.v && !A(U,id,"vote",v) && v===g.v[id],k+" 投完鎖定");
      }
    }
    if(count<ids.length) {
      ok(U.dueAt()===until && U.S.g.r===r && !A(U,"p0","open"),k+" 不能提前開票");
      clock=until; U.pump();
    }
    ok(U.S.g.r!==r,k+" 期限內完成 "+count);
    if(k==="stroke"){
      if (count*2>=ids.length) {
        const tied=ids.slice(0,count).map(id=>U.next(id));
        ok(g.ph==="vote" && g.runoff?.length===count && tied.every(p=>g.runoff.includes(p)) &&
          U.dueAt()===clock+15000 && !Object.keys(g.v).length,"只重投同票者 "+count);
        for (const id of ids.slice(0,count)) A(U,id,"vote",U.next(id));
        if(count<ids.length){clock=U.dueAt();U.pump();}
        ok(g.how==="tie" && !g.lose.length,"再平才免喝 "+count);
      }
      ok(g.ph==="end" && !!g.void===(count*2<ids.length),"半數成局 "+count);
      for(const id of ids.slice(count))
        ok(!U.P(id).wins && U.P(id).sips===Number(g.how==="miss" && id!==g.fake || g.how==="caught" && id===g.fake),"漏投不記勝，僅敗方喝");
    }
  }
}
{
  const T=mk(3,"likely");
  T.S.g.rest=["p1","p2"];
  ok(!T.viewFor("p0").g.need.includes("p0"),"唯一候選人不用自投");
  A(T,"p1","vote","p0"); A(T,"p2","vote","p0");
  ok(T.S.g.ph==="end" && !T.S.g.miss.length,"唯一候選人不算漏投");
}
for (const [k,old] of [["likely",{ph:"plea",vt:{p0:"p1",p1:"p2",p2:"p1"}}],["minor",{ph:"swap",fst:{p0:0,p1:1,p2:0}}]]) {
  const T=mk(4,k);
  Object.assign(T.S.g,old);
  const U=new Table(T.S), g=U.viewFor("p3").g;
  ok(g.ph==="end" && g.lose.join()==="p1,p3" && !g.fst && !Object.keys(g.vt||{}).length,k+" 舊桌結算");
}
for (const side of [0,1]) for (const reverse of [false,true]) {
  for(const k of ["minor","likely"]){
    const T=mk(4,k), ids=reverse?[3,2,1,0]:[0,1,2,3];
    T.rnd=n=>side%n;
    for(const i of ids) A(T,"p"+i,"vote",k==="minor"?i%2:"p"+(i%2?2:1));
    if(k==="likely"){
      clock+=901;
      for(const i of ids) if(T.S.g.ph==="tie") A(T,"p"+i,"tap");
      ok(T.S.g.first==="p"+(1+side) && sips(T)===(side?"0,1,0,0":"0,0,1,0"),"免喝籤不看先後");
    }else ok(sips(T)===(side?"0,1,0,1":"1,0,1,0"),"平票不看先後");
  }
}
for (const k of ["minor","likely","never","know"]) {
  const T=mk(4,k), p=T.S.g.t || "p0", x=k==="never"?[1,3]:k==="likely"?"p2":0;
  if(k==="know") clock+=11900;
  A(T,p,"vote",x);
  if(k==="know") ok(T.dueAt()-clock===6000,"主角壓線仍有作答時間");
  for(const id of [...T.ids,"tv"]){
    const g=T.viewFor(id).g;
    ok(id===p ? JSON.stringify(g.receipt)===JSON.stringify(x) : g.receipt===undefined && g.v[p]===1,k+" 只有本人能回看");
  }
}
const seen = {}; for (const k of ["likely", "never", "minor"]) for (let z = 0; z < 400; z++) { const T = mk(3 + z % 9, k); let n = 0; while (T.S.g.ph !== "end" && n++ < 400) { clock+=1000; T.pump(); for (const p of [...T.ids]) { if (T.S.g.ph === "end") break; if (z % 7 === 0 && n === 2 && T.ids.length > 3 && p === "p1") { T.drop(p); continue; } const b = GAMES[k].bot(T, T.S.g, p); if (b) A(T, p, b[0], b[1]); } } ok(T.S.g.ph === "end", k + " 走不完 " + T.S.g.ph); const d = k; seen[d] = (seen[d] || 0) + 1; }
console.log(JSON.stringify(seen)); console.log(bad ? `投票遊戲：${bad} 個問題` : "投票遊戲 ok"); process.exit(bad ? 1 : 0);
