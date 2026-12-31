// 每款都把有高低的名次送進共用結算，檢查手機實際收到的判決。
import assert from "node:assert/strict";
import { Table,freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
Object.assign(globalThis,{window:{},getComputedStyle:()=>({getPropertyValue:()=>""}),location:{hostname:"localhost",search:""},addEventListener(){},
  document:{documentElement:{classList:{contains:()=>false}},createElement:()=>({style:{},getContext:()=>null})}});
const {Res}=await import("../js/play.js");
const text=v=>Array.isArray(v)?v.map(text).join(""):v?.props?text(v.props.children):typeof v==="string"?v:"";
function table(k,n=4) {
  const T=new Table(freshState("solo"));
  for (let i=0;i<n;i++) T.addPlayer("p"+i,i?"老闆"+i:"阿明",[0,0],i>0);
  T.S.game=k;
  T.S.g={ph:"play",r:1,v:{},ids:T.ids};
  return T;
}
function check(T) {
  const S=T.viewFor("p0"), g=S.g, P=i=>S.players.find(p=>p.id===i);
  const title=text(Res({c:{S,g,P,names:L=>L.map(i=>P(i).name).join("、")},h:"大家同分，沒人喝"}));
  assert.doesNotMatch(title,/同分|平手|一樣厲害/,S.game);
  assert.match(title,/電腦代喝，你安全/,S.game);
  const side=S.cup?.mode==="team" && S.cup.name.some(n=>title.includes(n+"墊底"));
  for(const i of g.bottom) assert.ok(side || title.includes(P(i).name),S.game);
  assert.deepEqual(g.lose,[]);
  assert(!S.sip);
}
for(const k of Object.getOwnPropertyNames(GAMES)) {
  const T=table(k), top=T.ids.map((id,i)=>[id,5-i]);
  T.judge(Object.fromEntries(top),"最低分",{top,tab:top.map(([id,n])=>({id,n}))});
  assert.deepEqual(T.S.g.bottom,["p3"],k);
  check(T);
}
for(const count of [2,3]) {
  const T=table("stack",count*2), S=T.S;
  S.cup={mode:"team",pt:Array(count).fill(0),name:["甲","乙","丙"].slice(0,count),ph:"play",log:[]};
  S.g.nt=count;
  S.g.tms=Object.fromEntries(T.ids.map((id,i)=>[id,i%count]));
  T.judge({},"隊分最低",{},{team:[4,1,2].slice(0,count)});
  assert.deepEqual(S.cup.pt,[2,0,0].slice(0,count));
  assert.equal(S.cup.log[0].w,0);
  check(T);
}
for(const k of ["liar","react"]) {
  const T=table(k,2), S=T.S;
  S.cup={mode:"duel",pt:[0,0],ph:"play",pair:T.ids,log:[],mvp:{}};
  if (k==="liar") {T.drink(["p1"]); T.end({lose:["p1"]});}
  else T.judge({p0:8,p1:2},"最低分");
  assert.deepEqual(S.cup.pt,[1,0]);
  assert.equal(S.cup.mvp.p0,1);
  check(T);
}
console.log(Object.getOwnPropertyNames(GAMES).length,"款共用結算、單挑、二隊及三隊通過");

// 再走各款自己的流程，避免只有手工建立的判決正確。
const {endings}=await import("./endings.mjs");
const seen=new Set();
let ranked=0;
endings(({v:S,label})=>{
  const {game,g}=S;
  seen.add(game);
  if (g.void || g.forfeit || g.A || g.nt || g.coop) return;
  const rows=g.top || g.rows || g.tab;
  if (!Array.isArray(rows)) return;
  const scores=rows.map(r=>Array.isArray(r)?r[1]:r.n).filter(Number.isFinite);
  if (new Set(scores).size<2) return;
  ranked++;
  const P=i=>S.players.find(p=>p.id===i);
  const c={S,g,P,local:S.mode==="local",names:l=>l.map(i=>P(i)?.name).join("、")};
  if (!g.lose?.length && (GAMES[game].score || ["react","bowl","gate","sign","quip","fib"].includes(game))) {
    const title=text(Res({c,h:"大家同分，沒人喝"}));
    assert.doesNotMatch(title,/同分|平手/,label);
  }
  if (g.botLast) assert.match(text(Res({c})),/電腦代喝，你安全/,label);
});
assert(ranked>0);
console.log("實際規則",seen.size,"款，分數不同的結算畫面資料",ranked);
