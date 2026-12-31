import assert from "node:assert/strict";
import { GAMES } from "../../shared/games.js";
import { Table, freshState } from "../../shared/engine.js";

const keys = "deep,mine,bomb,bottle,likely,never,minor,know,fib,letter,sign,brow,quip,sheep,soup,gossip".split(",");
for(const k of keys.filter(k=>GAMES[k].tableTalk)){
  const S=freshState("room");
  S.game=k; S.g={ph:"end",r:2,since:Date.now(),lose:["p0"],h:{p0:"舊手牌"}};
  const g=new Table(S).viewFor("tv").g;
  assert(g.early && g.legacy && !g.h);
  assert.deepEqual(g.lose,["p0"]);
}
// 匿名信抽四封，作者不投，猜完才拆。
for(const n of [4,6,10,12]){
  const t=new Table(freshState("room"));
  for(let i=0;i<n;i++)t.addPlayer("p"+i,"玩家"+i,[0,0]);
  const act=(p,a,x)=>t.act(p,a,x,t.S.g?.r);
  act("p0","lob","letter");act("p0","start");
  const g=t.S.g;
  for(const p of t.ids)act(p,"text","信"+p);
  assert.equal(g.box.length,4);
  for(const [id] of g.box){
    assert.equal(g.ph,"read");
    assert(!t.viewFor(id).g.mine && t.viewFor(id).g.need.length===n-1);
    const v=t.viewFor("tv").g;
    assert(v.box.every(b=>b[0]===null) && !v.counts);
    act(id,"vote",t.next(id));assert(!(id in g.v));
    for(const p of t.ids.filter(i=>i!==id))act(p,"vote",id);
    assert(!t.viewFor("tv").g.pending);
  }
  for(const [id] of g.box){
    assert.equal(g.e.authors[0],id);
    assert(g.e.caught && g.e.hits===n-1);const now=g.due;t.now=()=>now;t.pump();
  }
  assert.equal(g.ph,"end");
  assert(g.lose.length===4 && t.S.sip.who.length===4 && g.lose.every(i=>t.P(i).sips===1));
}
for (const n of [4, 10]) {
  const t = new Table(freshState("room"));
  for (let i=0; i<n; i++) t.addPlayer("p"+i, "玩家"+i, [0,0]);
  const act = (p,a,x) => t.act(p,a,x,t.S.g?.r);
  act("p0","lob","fib"); act("p0","start");
  const g = t.S.g;
  // 其他人交同一個數字，答錯且原稿距離相同。
  const wrong=Number(g.a)>20?1:50;
  t.ids.forEach((p,i)=>act(p,"text",String(wrong+Number(i>0))));
  assert.equal(g.ph,"vote");
  const i = g.box.findIndex(b => b[1].includes("p0")), author=g.box[i][1][0];
  assert(!t.viewFor("p1").g.a);
  act(author,"vote",i); assert(!(author in g.v));
  t.ids.forEach(p => act(p,"vote",p===author ? g.box.findIndex(b => b[0]===g.a) : i));
  assert.equal(g.tab[0].n,1);assert(g.tab.slice(1).every(r=>r.n===0));assert.equal(g.tab[0].id,author); assert.equal(t.P(author).b.fib,1);
  assert.equal(Object.values(g.votes).filter(v=>v===i).length,n-1);
  assert.deepEqual(g.lose,t.ids.filter(p=>p!==author));
  assert.equal(act("p0","next"),false);
  g.since -= GAMES.fib.reveal(g)+1;
  t.ids.forEach(p => act(p,"next"));
  assert.equal(t.S.g.ph,"write"); assert.notEqual(t.S.g.q,g.q);
}


// 讀回改版前停在中途的房間。
for (const [key, old, phase] of [
  ["likely", { ph:"plea", vt:{p0:"p1",p1:"p2",p2:"p1"} }, "end"],
  ["minor", { ph:"swap", fst:{p0:0,p1:1,p2:0} }, "end"],
  ["never", { a:{p0:0,p1:1}, ct:{p0:2} }, "pick"],
  ["sign", { ph:"draw", K:{} }, "end"],
  ["letter", { ph:"pair", box:[["p0","信甲"],["p1","信乙"]], i:0 }, "end"],
  ["mine", { ph:"dare", ear:{p0:[0]} }, "end"],
  ["mine", {ph:"play",size:0,ear:{p0:[0]}}, "play"],
  ["bottle", { ph:"judge" }, "end"],
]) {
  const t = new Table(freshState("room"));
  for (let i=0; i<(key==="sign"?5:4); i++) t.addPlayer("p"+i,"玩家"+i,[0,0]);
  t.act("p0","lob",key); t.act("p0","start");
  delete t.S.g.talkVersion;
  if(old.ph==="dare" || old.ph==="judge") delete t.S.g.party;
  Object.assign(t.S.g,old);
  const u = new Table(t.S), g = u.viewFor("p3").g;
  assert.equal(g.ph,phase,key);
  if (key==="never") { assert.equal(u.S.g.v.p0,0); assert(!g.a && !g.ct); }
  if (key==="mine") {
    assert(!g.ear?.p0 && !g.bad);
    if(phase==="play") assert(g.size>=12 && g.cols===4);
    else assert(g.early && g.void && !g.lose.length);
  }
  if (["letter","sign"].includes(key)) assert(g.void && !g.duo && !g.box && !g.K && !g.lose.length);
  if (["likely","minor"].includes(key)) { assert.deepEqual(g.lose,["p1","p3"]); assert(!g.fst && !Object.keys(g.vt || {}).length); }
}

for (const key of [...keys.slice(8),...keys.slice(0,8)]) {
  const d = GAMES[key];
  for (const list of [d.how, d.localHow || d.how]) {
    assert(list.length && list.length <= 3 && list.length === d.lead, key);
    list.forEach((s,i)=>{
      if(key==="never" && i===0) assert.equal(s,"點有沒有做過，再猜全桌做過的人數");
      else assert(s.trim() && [...s].length <= 15, key + s);
    });
  }
}
console.log(keys.length+" 款三句規則與唬爛計分 PASS");
