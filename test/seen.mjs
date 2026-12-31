import assert from "node:assert/strict";
const noop = () => {};
globalThis.document = {};
const { portraits } = await import("../js/seen.js");
let decoded = 0;
globalThis.Image = class { set src(value) { decoded++; this.onload(); } };
document.createElement = () => ({ getContext: () => ({ drawImage: noop }) });
const face = portraits({ P: () => ({ av: [] }), pic: () => "portrait" });
const cached = face("p0");
assert.equal(face("p0"),cached);
assert.equal(decoded,1);
face.clear();
assert.equal(cached.width,0);
console.log("PASS 換款釋放頭像");

const { places, noLoss, teamScores, reason, verdictTitle, rankKey, Finish }=await import("../js/seen.js");
const { countSeconds }=await import("../shared/games.js");
const { Table,freshState }=await import("../shared/engine.js");
for(const k of ["dodge","tug","brawl","tank","stack"]) {
  const T=new Table(freshState("room"));
  for(const id of ["a","b","c","d"]) T.addPlayer(id,id);
  T.act("a","lob",k); T.act("a","start");
  if(T.S.g.ph==="ready") T.act("a","go",null,T.S.g.r);
  const g=T.viewFor("tv").g;
  assert.equal(g.ph,"count",k);
  assert.equal(countSeconds(k,g,g.since),3,k);
  assert.equal(countSeconds(k,g,T.S.g.due-750),1,k);
  assert.equal(countSeconds(k,g,T.S.g.due),0,k);
}
assert.deepEqual(places("brawl",{tab:[{id:"a",cap:3,ko:2},{id:"b",cap:3,ko:2},{id:"c",cap:3,ko:1}]},["a","b","c"]),[1,1,3]);
assert.deepEqual(places("run",{scoreTie:true,top:[["a",10],["b",10]],falls:{a:1,b:2}},["a","b"]),[1,1]);
assert.deepEqual(teamScores("tray",{display:["1 杯","1 杯"],avg:[1.003,1.004],seconds:true}),["1.003 秒","1.004 秒"]);
assert.equal(noLoss({},{void:true,scoreTie:true}),"平手，沒人喝");
for(const [game,why] of [["tag","全桌停下六秒"],["brawl","全桌零瓶蓋、零擊倒"]]){
  const c={S:{game},raw:id=>id,P:()=>({}),pic:()=>assert.fail("作廢不點名")},g={cancelled:true,void:"idle",scoreTie:true,lose:[],bottom:[]};
  assert.equal(reason(c,g),why);
  assert.equal(verdictTitle(c,g),"這局不算，沒人喝");
  for(const lose of [[],["a"]]){
    c.final={...g,lose,bottom:["a"]};
    assert.equal(verdictTitle(c,c.final),"這局不算，沒人喝");
    Finish({c});
  }
}
assert.equal(reason({S:{game:"seat"}},{lose:["a","b"],inactive:["a"],tab:[{id:"a",rd:1,sits:0}]}),"第一輪沒坐到");
assert.match(reason({S:{game:"floor"}},{idleLoss:"both"}),/沒出手.*墊底/);
{
const c={S:{game:"slide"},raw:id=>id,P:id=>({bot:id==="老闆"})};
const g={lose:[],bottom:["老闆"],botLast:true};
assert.equal(verdictTitle(c,g),"老闆墊底");
assert.equal(reason(c,g),"電腦代喝，你安全");
assert.equal(verdictTitle(c,{A:["阿明"],B:["阿美"],lose:["阿美"]}),"阿美喝一口");
const scores={tab:[{id:"a",n:0,idle:true},{id:"b",n:0}]};
assert.notEqual(rankKey("slide",scores,"a"),rankKey("slide",scores,"b"));
assert.notEqual(rankKey("splash",{tab:[{id:"a",k:2,n:5}]},"a"),rankKey("splash",{tab:[{id:"b",k:3,n:5}]},"b"));
const t=new Table(freshState("room"));
for (const id of ["a","b","c","d"]) t.addPlayer(id,id);
for (const k of ["splash","slide","run"]) {
  assert(t.act("a","lob",k));
  assert(t.act("a","opt",1));
  assert.equal(t.S.opt[k],1);
  assert(t.act("a","menu"));
  assert.equal(t.S.opt[k],0);
}
console.log("PASS 電腦代喝、個人分數、換款還原");
}

// 同一局的名次不能被上一包的出手名單蓋掉。
{
  const {status}=await import("../js/seen.js");
  const c={S:{game:"tank"},g:{},me:"a",raw:id=>id,P:()=>({})};
  const api={current:{inactive:["a"]}};
  assert.equal(status(c,api,[["a",3],["b",2]]),"安全　目前第一");
  assert.equal(status(c,api,[["a",1],["b",2]]),"目前你要喝　離第一差 1 分");
  assert.equal(status(c,api,[["a",2],["b",2]]),"安全　目前第一");
  assert.equal(status(c,api,[["a",2],["b",2],["c",5]]),"目前你要喝　離第一差 3 分");
  assert.equal(status(c,api,[["a",2],["b",1],["c",5]]),"安全　離第一差 3 分");
  assert.equal(status({...c,g:{A:["a"],B:["b"]}},api,[2,5]),"目前你要喝　離第一差 3 分");
  const title=g=>Finish({c:{...c,final:g}}).props.children.props.children[0].props.children;
  assert.equal(title({best:["a"],lose:["b"]}),"你贏了");
  assert.equal(title({podiumWins:["a"],lose:["b"]}),"你贏了");
  assert.equal(title({lose:["a"]}),"你喝一口");
  assert.equal(title({lose:["b"]}),"你安全");
  console.log("PASS 戰況與個人結算");
}

// 全桌準備之後，只有首次上場需要挑角色。
for (const newcomer of [false,true]) {
  const t=new Table(freshState("room"));
  let now=1e12;
  t.now=()=>now;
  const send=(id,a,x)=>t.act(id,a,x,t.S.g?.r);
  for(const id of ["a","b"]) t.addPlayer(id,id);
  send("a","lob","brawl"); send("a","start");
  assert.equal(t.S.g.ph,"ready");
  send("a","go");
  const pick=t.S.g.fs.a;
  t.moved();
  t.end({lose:[]});
  if(newcomer) t.addPlayer("c","c");
  now+=2000;
  send("a","next");
  assert.equal(t.S.g.ph,"end");
  if(newcomer) send("c","next");
  send("b","next");
  assert.equal(t.S.g.ph,newcomer?"ready":"count");
  assert.equal(t.S.g.fs.a,pick);
}
console.log("PASS 首次選角與新玩家");
{
  const {status}=await import("../js/seen.js");
  const c={g:{},S:{game:"floor"},me:"a"};
  for(const [a,b,d,line] of [[3,2,1,"目前你喝，再少摔 2 次"],[1,1,0,"目前你喝，再少摔 1 次"],[0,1,2,"目前不用喝"],[2,2,2,"目前不用喝"]])
    assert.equal(status(c,null,[["a",-a],["b",-b],["c",-d]]),line);
}
{
  const {status}=await import("../js/seen.js");
  const c={g:{},S:{game:"seat"},me:"a"}, rows=[["a",1],["b",0]];
  assert.equal(status(c,{},rows),"第一輪已坐到，這局安全");
}
{
  const {status}=await import("../js/seen.js");
  const c={me:"a",g:{ids:["a","b","c","d"]},S:{game:"run"}};
  const pos=n=>({d:[n,0,0,n*50,1,1]});
  const api={current:{G:{position:()=>[10,0,0,500,2,1]},pos:{b:pos(13),c:pos(14),d:pos(11)}}};
  assert.match(status(c,api),/第 4 名.*落後 1 公尺/);
  api.current.pos.d=pos(10);
  assert.match(status(c,api),/多摔 1 次/);
  Object.assign(c.g,{A:["a","b"],B:["c","d"]});
  assert.match(status(c,api),/23.*24.*差 1 公尺/);
}
