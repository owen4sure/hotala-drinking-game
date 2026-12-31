// 從結算前一刻餵入固定局面。先攔原始數字，再讓引擎照常記帳。
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { Table, freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
Object.assign(globalThis,{window:{},getComputedStyle:()=>({getPropertyValue:()=>""}),document:{addEventListener(){},documentElement:{},createElement:()=>({style:{},getContext:()=>null})},location:{search:"",hostname:"localhost"},addEventListener(){}});
const { WHY, drinks } = await import("../js/host.js");
const { castNight } = await import("../js/closing.js");
const { Res } = await import("../js/play.js");
const ids = ["a","b","c","d"], teams = {A:["a","b"], B:["c","d"]};
const map = (f, roster=ids) => Object.fromEntries(roster.map((id,i)=>[id,f(i)]));
const text = v => Array.isArray(v) ? v.map(text).join("") : v?.props ? text(v.props.children) : typeof v === "string" ? v : "";
const keys = Object.getOwnPropertyNames(GAMES), played = new Set(), reasons = new Set();
let cases = 0, entries = 0;
for (const k of keys) {
  const d = GAMES[k];
  for (const lines of [d.how,d.localHow].filter(Boolean)) {
    const amounts = lines.join(" ").match(/[零一二兩三四五六七八九十0-9]+口/g) || [];
    if (k === "deep") assert.match(lines.join(""),/不用喝/);
    else if (k === "nine") assert.match(lines[2],/幾張就喝幾口/);
    else assert.ok(amounts.length,k);
    for (const n of amounts) assert.equal(n,"一口",k);
  }
  assert.doesNotMatch(d.d,/[兩二三四五六七八九2-9]口/,k);
}
// 保留配菜、喝水提醒和累計上限。
const ui = new URL("../js/",import.meta.url);
for (const f of readdirSync(ui).filter(f=>f.endsWith(".js"))) {
  const src = readFileSync(new URL(f,ui),"utf8").replace(/吃兩口菜|喝滿八口|喝滿三口|罰滿兩口/g,"");
  const bad = src.match(/[兩二三四五六七八九2-9]\s*口|<\$\{Res\}[^>]* n=\$\{[^}]*[2-9]/);
  assert.equal(bad?.[0],undefined,f);
}
function check(k, why, who, patch, run, extra=false, roster=ids) {
  const ids=roster;
  const label = k+" "+(why || "免喝"), T = new Table(freshState("room")), S = T.S, d = GAMES[k];
  for (const i of ids) T.addPlayer(i,i,[0,0]);
  S.host="a"; S.game=k; S.st=ids.slice(); S.hit=[];
  const g = S.g = {r:1,ph:"play",v:{},ids:ids.slice(),order:ids.slice(),t:"a",...patch};
  const expected = map(()=>0,ids);
  for (const id of who) expected[id]++;
  const calls = [];
  for (const method of ["drink","pour"]) {
    const original = T[method];
    T[method] = function (list,n,w) {
      const amounts = method === "pour" ? Object.entries(list) : list.map(id=>[id,n]);
      for (const [,value] of amounts) assert.equal(value,1,label);
      if (amounts.length) assert.equal(method === "pour" ? n : w,why,label);
      const before = map(i=>T.P(ids[i]).sips,ids);
      const result = original.apply(T,arguments);
      if (!amounts.length || method === "pour") return result;
      calls.push(...list);
      assert.equal(S.sip.why,why,label);
      assert.deepEqual(S.sip.who,list,label);
      assert.equal(S.sip.n,1,label);
      assert.match(drinks(S,S.sip),/喝一口/,label);
      for (const id of ids) {
        const delta=T.P(id).sips-before[id];
        assert.equal(delta,+list.includes(id),label);
        if (delta) assert.equal(T.P(id).du.at(-1)[1],delta,label);
      }
      return result;
    };
  }
  const judged=["king","chain","sign","letter","gossip"].includes(k);
  let decisions=0;
  if(judged){
    const judge=T.judge.bind(T);
    T.judge=(points,reason,patch,options)=>{
      assert.deepEqual([...options.hitLosers].sort(),[...new Set(who)].sort(),label);
      decisions++;
      return judge(points,reason,patch,options);
    };
  }
  run(d,T,g);
  if(judged) assert.equal(decisions,1,label);
  if (!extra) {
    assert.equal(g.ph,"end",label);
    played.add(k);
    assert.deepEqual([...new Set([...(g.lose||[]),...(g.nap||[])])].sort(),[...new Set(who)].sort(),label);
    if (g.ns) for (const id of ids) assert.equal(g.ns[id]||0,expected[id],label);
    if (k==="sheep" && who) assert.equal(g.n ?? S.sip.n,1,label);
    if (["gate","timer","bowl","know","king","bottle"].includes(k) && who) assert.equal(g.n,1,label);
    if (who && k!=="mine") {
      const c={S,g,me:"a",ids,P:i=>T.P(i),nm:i=>i,names:L=>L.join("、")};
      assert.match(text(Res({c})),/喝一口/,label);
    }
  }
  if (why) { assert(WHY[why]?.every(line=>line.trim()) && WHY[why].length,label); reasons.add(why); }
  assert.deepEqual(calls.sort(),[...who].sort(),label);
  T.finish();
  const receipt = castNight({...S.rcp,players:S.players});
  assert.equal(receipt.rank.length,ids.length,label);
  for (const p of receipt.rank) {
    assert.equal(p.sips,expected[p.id],label);
    assert.equal(p.amount,expected[p.id],label);
  }
  cases++; entries+=who.length;
}
const open=(d,T,g)=>d.open(T,g), tick=(d,T,g)=>d.tick(T,g), fin=(d,T,g)=>d.fin(T,g);
const over=r=>(d,T,g)=>d.over(T,g,r);
const scores = {run:"跑得最短",rush:"分數最低",roach:"分數最低",catch:"分數最低",stack:"疊最矮",bang:"分數最低",tray:"撐最短",order:"點對最少"};
for (const [k,why] of Object.entries(scores)) {
  for (const team of [false,true]) {
    const base=team?teams:{};
    check(k,(team?"整隊":"")+why,"cd",{...base,v:{a:4,b:3,c:1,d:1}},open);
    check(k,"","",{...base,v:map(()=>1)},open);
  }
  check(k,"沒有操作","bcd",{cut:{b:1,c:1,d:1},v:{a:1}},open);
}
const arenas = {
  brawl:["瓶蓋最少","整隊瓶蓋最少"],splash:["水球最低分","水球輸隊"],tank:["坦克分數最低","整隊坦克分數最低"],
  gun:["槍戰最低分","整隊槍戰最低分"],sumo:["掉下桌最多次","整隊掉下桌最多次"],floor:["踩空最多次","整隊踩空最多次"],
  dodge:["躲避球最低分","躲避球最低分"],race2:["最後送到","整隊送太慢"],tag:["被炸最多次","整隊被炸最多次"],
  seat:["沒坐到最多次","整隊沒坐到最多次"],snake:["酒蟲最短","酒蟲輸隊"]
};
for (const [k,why] of Object.entries(arenas)) for (const team of [0,1]) for (const tie of [false,true]) {
  const r=ids.map((id,i)=>{
    const n=+(tie || i<2), out=n?2:1;
    return {id,tm:team?i>>1:i,n,misses:1-n,score:n,cap:n,k:0,ko:0,out,firstOut:out,rd:out,z:out,time:10};
  });
  r.sc=team?[1,+tie]:r.map(x=>x.n);
  if (["floor","tag","sumo","seat"].includes(k)) delete r.sc;
  const base={...(team?teams:{}),nt:team*2,map:0};
  if (!team && tie && ["splash","snake","dodge"].includes(k))
    check(k,"沒有操作","d",base,over(r.map(x=>({...x,idle:x.id==="d"}))));
  check(k,tie?"":why[team],tie?"":"cd",base,over(r));
  if (k==="race2" && !tie && !team) check(k,"跑得最少","cd",base,over(r.map(x=>({...x,time:0}))));
}
for (const pos of [-1,0,1]) check("tug",pos?"掉進麻辣鍋":"",pos<0?"cd":pos?"ab":"",teams,over({pos}));
for (const [win,team,why,who] of [[-1,0,"",""],[1,0,"拖最多單","d"],[1,0,"",""],[0,1,"出菜比較慢","cd"],[2,1,"",""]])
  check("shout",why,who,team?teams:{},over({win,sc:[1,win===2?1:0],tab:map(i=>[0,+(i===3 && who==="d")])}));
for (const lose of [false,true]) {
  const why=w=>lose?w:"", who=lose?"d":"", v=map(i=>+(lose && i===3));
  check("slide",why("滑酒杯分數最低"),who,{ph:"roll",per:5,k:19,played:map(()=>1),cups:[],bank:map(i=>[-v[ids[i]],0])},tick);
  check("react",why("搶杯分數最低"),who,{pt:map(i=>1-v[ids[i]])},fin);
  check("timer",why("誤差最多"),who,{goal:800,v:map(i=>800+v[ids[i]])},open);
  check("bowl",why("點數最小"),who,{c:map(i=>[1,1,3,5-v[ids[i]]])},open);
  check("far",why("猜得最遠"),who,{ph:"guess",a:0,v:{...v}},open);
  check("shrimp",why("押到最後一名"),who,{ph:"race",bets:v,v,rk:[0,2,1]},tick);
  check("never",why("猜得最遠"),who,{v:map(i=>[0,v[ids[i]]])},open);
  check("know",why("不夠懂他"),who,{v},open);
  if (lose) check("minor","站錯邊","d",{v},open);
  else for (const side of [0,1]) check("minor","站錯邊",side?"ab":"cd",{v:{a:1,b:1,c:0,d:0}},(d,T,g)=>{
    const rnd=T.rnd.bind(T);
    T.rnd=n=>n===2?side:rnd(n);
    open(d,T,g);
    assert.equal(g.side,side);
  });
  check("bottle",why("放棄挑戰"),who,{ph:"card",t:"d",count:6,log:[]},(d,T,g)=>d.act(T,g,"d",lose?"drink":"done"));
  check("king",lose?"對決落敗":"表演平手",lose?"d":"cd",{ph:"do",pair:["c","d"],v:{a:"c",b:lose?"c":"d"}},open);
  const books=[...ids,"e"].map(p=>[[p,"字"]]);
  for(const blank of [[],["d"]]) check("chain",why(blank.length?"交白卷":"原作者指定"),who,{books,blank,by:"a",hero:"b"},(d,T,g)=>d.finish(T,g,[...who]),false,[...ids,"e"]);
}
// 唬爛大王的假答案各有作者。全猜中平手，猜錯或棄權才分出高下。
for (const [who,v] of [["",{a:0,b:0,c:0,d:0}],["d",{a:0,b:0,c:0,d:1}],["",{a:0,b:0,c:4,d:3}],["cd",{a:0,b:0,c:1,d:2}],["d",{a:0,b:0,c:0}]])
  check("fib",who?"分數最低或棄權":"",who,{ph:"vote",hit:{},box:[["真",[]],...ids.map(i=>[i,[i]])],a:"真",v},open);
// 兩組都翻票，平票免喝，各組各判。
for (const [first,second,who] of [[1,1,""],[1,0,"ad"],[0,1,"bc"],[0,0,"bd"]])
  check("quip",who?"同題票少或沒寫":"",who,{ph:"vote",i:0,D:[
    {p:["a","b"],a:["甲","乙"],v:{}},
    {p:["c","d"],a:["丙","丁"],v:{}}
  ],v:{c:0,d:first}},(d,T,g)=>{
    d.open(T,g);assert.equal(g.ph,"vote");
    assert.deepEqual(g.v,{});g.v={a:0,b:second};d.open(T,g);assert.equal(g.ph,"show");d.tick(T,g);d.tick(T,g);
  });
// 最高票全員有指定權，互投雙方都算票。
const five=[...ids,"e"];
for(const [v,top] of [[{a:1,b:2,c:3,d:4,e:0},"abcde"],[{a:1,b:2,c:3,d:0,e:0},"a"],[{a:1,b:0,c:3,d:4,e:2},"abcde"],[{a:1,b:2,c:3,d:4},"bcde"]])
  check("sign","沒交招牌或被指定",top==="a"?"b":top==="bcde"?"ac":"ab",{ph:"vote",cards:five.map(i=>({t:i,ids:[i]})),orders:Object.fromEntries(five.map(i=>[i,[0,1,2,3,4]])),v},(d,T,g)=>{
    d.tick(T,g);assert.equal(g.top.join(""),top);
    for(const p of g.top)d.act(T,g,p,"name",p===top[0]?(p==="b"?"c":"b"):"a");
    d.tick(T,g);
  },false,five);
for (const [pt,who] of [[[2,2],""],[[3,2],"cd"],[[1,2],"ab"]])
  check("brow",who?"猜中總題數較少":"",who,{...teams,pt,L:ids,k:3,side:1,n:0,log:[],coop:false},tick);
for (const n of [5,6,7])
  check("brow",n<6?"默契挑戰差一點":"",n<6?"abc":"",{A:ids.slice(0,3),B:[],pt:[n,0],L:ids.slice(0,3),k:2,side:0,n:n-6,log:[],coop:true,goal:6},tick,false,ids.slice(0,3));
check("brow","同分，跳過加犯規較多","ab",{...teams,pt:[3,3],errors:[2,1],L:ids,k:3,side:1,n:0,log:[],coop:false},tick);
check("brow","猜中總題數較少","ab",{...teams,browVersion:3,ph:"ready",pt:[3,4],L:ids,k:3,side:0,n:0,log:[],coop:false,ms:30000,cat:0},(d,T,g)=>{
  d.tick(T,g);assert(g.auto);d.tick(T,g);assert.equal(g.ph,"play");d.tick(T,g);
});
check("brow","未開始或離席","a",{...teams,ph:"play",pt:[3,4],L:ids,k:3,side:0,n:0,log:[{t:"a",left:true}],coop:false},tick);
check("soup","猜中湯主喝","a",{ph:"ask",n:1},(d,T,g)=>{
  d.act(T,g,"a","solved");d.act(T,g,"b","winner","c");assert(!T.S.sip);
  d.act(T,g,"a","winner","b");d.act(T,g,"b","name","c");
});
for(const n of [0,1])check("soup",n?"時間到沒破案":"",n?"bcd":"",{ph:"ask",n,tips:["線索"]},tick);
check("soup","","",{ph:"ask",n:1},(d,T,g)=>{T.P("a").off=true; T.settle(); assert.equal(g.void,"few");});
for (const [guess,who] of [["a","a"],["b","d"],[null,"d"]])
  check("gossip","沒交、猜錯或被認出",who,{ph:"guess",t:"d",i:0,L:[{p:"a",x:"d"}],miss:[],log:[]},(d,T,g)=>{
    if(guess) d.act(T,g,"d","guess",guess); d.tick(T,g);
    d.tick(T,g);
  });
check("gossip","沒交、猜錯或被認出","bd",{ph:"show",i:2,L:[{},{}],log:[{lost:"b"},{lost:"d"},{lost:"d"}]},tick);
for (const [card,act,who] of [[0,"eat",""],[1,"eat","a"],[0,"flip","a"],[1,"flip",""],[1,null,"a"],[0,null,"a"]])
  check("sheep",who?act?"三輪合計贏最少盤":"沒出菜或沒猜":"",who,{},(d,T,g)=>{
    Object.assign(g,d.start(T),{ids,round:3,cards:{a:0,b:0,c:0,d:card}});
    for(const id of ids) d.act(T,g,id,"serve",0);
    for(const id of ids.slice(1)) d.act(T,g,id,"eat");
    if(act) d.act(T,g,"a",act); else d.tick(T,g);
    assert.equal(g.ph,"show");assert.equal(g.log[3].card,card);
    assert.equal(g.log[3].late,!act);d.tick(T,g);
  });
// 舊版作者誤投不算，漏票不列分母。過半、剛好一半、漏票、全錯。
for(const [v,who] of [[{c:"b",d:"a"},"ab"],[{c:"b",d:"c"},"d"],[{c:"b"},"ab"],[{d:"c"},"c"],[{c:"d",d:"c"},"c"]])
  check("letter","沒寫、被認出或被指定",who,{ph:"read",box:[["a","乙",["a","b"]]],i:0,missing:[],log:[],v:{a:"b",b:"a",...v}},(d,T,g)=>{
    d.open(T,g);assert.equal(g.e.total,Object.keys(v).length);assert.equal(g.e.caught,who==="ab");
    if(!g.e.caught) for(const p of ["a","b"])d.act(T,g,p,"name",who);
    const caught=g.e.caught;
    d.tick(T,g);
    if(!caught){
      assert.equal(g.ph,"show");assert(g.due-g.since>=2000);
      assert.deepEqual(g.e.named,{a:who,b:who});d.tick(T,g);
    }
  });
check("far","猜得最遠","bc",{ph:"guess",a:10,v:{a:10,b:0,c:20,d:11}},open);
check("far","發呆太久","d",{ph:"guess",a:5,v:{a:5,b:5,c:5}},tick);
check("haunt","被鬼追上","ac",{...teams,ph:"show",over:1,n:1,step:1,gp:0,pos:{a:0,b:1,c:0,d:1},dead:{a:1,c:1},ev:{got:["a","c"]}},tick);
check("timer","誤差最多","d",{goal:800,cut:{d:1},v:{a:800,b:830,c:840,d:900}},open);
check("minor","","",{v:map(()=>1)},(d,T,g)=>{d.open(T,g);assert.notEqual(T.S.g,g);assert.equal(T.S.g.ph,"pick");assert.equal(T.S.g.due,T.S.g.endAt);},true);
check("know","沒人猜中","a",{v:{a:0,b:1,c:1,d:1}},open);
check("likely","最高票","a",{v:{a:"b",b:"a",c:"a",d:"a"}},open);
check("likely","最高票","ad",{v:{a:"d",b:"a",c:"d",d:"a"}},(d,T,g)=>{d.open(T,g);assert.equal(g.ph,"tie");const at=g.due;T.now=()=>at;T.pump();});
check("bomb","炸彈爆了","a",{n:6},tick);
check("deep","","",{q:"聊聊"},(d,T,g)=>d.act(T,g,"a","closeTalk"));
check("timer","沒按停","d",{goal:800,v:{a:800,b:800,c:800,d:0}},open);
check("liar","喊價逾時","a",{ph:"bid",bid:null},tick);
check("tug","掉進麻辣鍋","cd",teams,over({pos:-1,quit:true}));
check("tug","掉進麻辣鍋","cd",teams,over({pos:-1,taps:{a:0,b:6,c:1,d:1}}));
check("tug","力氣最小","a",{...teams,t:"d",rows:[["a",3],["b",6],["c",7]]},over({taps:{d:10}}));
for (const card of [0,12]) check("nine",card?"":"猜錯",card?"":"a",{ph:"pick",sel:[],q:[],sum:map(()=>0),deck:[card],piles:Array.from({length:9},()=>({c:[6],out:0}))},(d,T,g)=>{d.flip(T,g,[[0,"up"]]);d.tick(T,g);});
check("gate","整局沒選","c",{rd:3,ph:"flip",pt:{a:1,b:2,c:0,d:3},played:{a:1,b:1,d:1}},tick);
check("gate","離席或沒出手","a",{rd:3,ph:"flip",pt:{a:5,b:2,c:0,d:3},played:map(()=>1)},(d,T,g)=>{T.S.bench=["a"];tick(d,T,g);});
check("gate","整局沒選","c",{rd:3,ph:"flip",pt:map(()=>0),played:{a:1,b:1,d:1}},tick);
for (const out of ["in","post","miss"]) {
  const flip={ph:"flip",rd:3,out,side:{a:"y",b:"n"},played:map(()=>1)};
  check("gate","總分最低",out==="in"?"b":"a",{...flip,pt:{a:out==="in"?2:-1,b:0,c:1,d:1}},tick);
  check("gate","","",{...flip,pt:map(()=>2)},tick);
  check("gate","總分最低","bd",{...flip,pt:{a:1,b:0,c:2,d:0}},tick);
}
for (const caught of [false,true]) {
  check("liar",caught?"吹破牛皮":"抓錯人",caught?"a":"b",{t:"b",bid:[caught?5:4,2,"a"],wild:true,d:map(()=>[1,3,4,5,6])},(d,T,g)=>d.act(T,g,"b","catch"));
  check("cipher",caught?"點到假酒":"菜被搶光了","cd",teams,(d,T,g)=>d.fin(T,g,0,caught));
}
check("cipher","","",{idle:3},tick);
check("wave","","",{tg:50,av:45},(d,T,g)=>d.fin(T,g,{b:35,c:55},{b:1,c:0}));
for (const [win,why,who] of [["civ","臥底被抓","a"],["spy","被臥底騙了","bcd"],["tie","",""]])
  check("spy",why,who,{spy:["a"]},(d,T,g)=>d.fin(T,g,win));
for (const [how,why,who] of [["caught","冒牌畫家被抓","a"],["miss","抓錯冒牌畫家","bcd"],["tie","",""]]) {
  check("stroke",why,who,{fake:"a",ink:[],v:how==="tie"?{a:"b",b:"a",c:"a",d:"b"}:{a:"b",b:"c",c:"b",d:"b"}},(d,T,g)=>d.fin(T,g,how));
  check("sneak",who?how==="caught"?"偷喝被抓":"抓錯人":"",who,{ph:"vote",card0:{a:"thief"},wine:0,taps:map(()=>16),v:who?how==="caught"?{a:"c",b:"a",c:"a",d:"a"}:{a:"b",b:"d",c:"b",d:"b"}:{a:"b",b:"a"}},open);
}
for (const [who,sc] of [["a",{a:0,b:1,c:2,d:3}],["cd",{a:3,b:2,c:1,d:1}],["",map(()=>1)]])
  check("draw",who?"總分最低":"",who,{ph:"recap",i:3,groups:[ids],sc,played:map(()=>1)},tick);
for (const [why,who,v] of [["提示太爛","a",90],["差最遠","b",70],["","",55]]) check("wave",why,who,{tg:50},(d,T,g)=>d.fin(T,g,{b:v},null));
check("sneak","沒偷喝夠","a",{ph:"vote",card0:{a:"thief"},wine:1,taps:map(()=>15),v:{a:"b",b:"c",c:"b",d:"c"}},open);
check("king","全桌漏投","cd",{ph:"do",pair:["c","d"],v:{}},open);
check("king","國王沒叫完號","a",{ph:"king",pair:[],v:{}},tick);
check("raid","愛心用完","bc",{ph:"show",over:2,hearts:0,cnt:map(i=>({h:1,n:i===1||i===2?1:2}))},tick);
for (const [why,over,hearts] of [["愛心用完",2,0],["五回合沒打倒魔王",2,1],["",1,0]]) check("raid",why,why?"abcd":"",{ph:"show",over,hearts,cnt:{}},tick);
for (const [why,who] of [["被鬼追上","a"],["十題後離鬼最近","a"],["十題後離鬼最近","ab"],["",""]])
  check("haunt",why,who,{ph:"show",over:1,n:10,step:1,gp:0,pos:{a:1,b:who==="ab"?1:who?2:1,c:who?2:1,d:who?2:1},dead:{a:why==="被鬼追上"},ev:{got:why==="被鬼追上"?["a"]:[]},...(who==="ab"?teams:{})},tick);
for (const [who,sc] of [["ab",{a:3,b:1,c:0,d:0}],["",map(()=>0)],["abc",{a:2,b:2,c:1,d:0}],["abcd",map(()=>1)]])
  check("mine",who?"踩到地雷":"",who,{ph:"reveal",rd:3,sc},tick);
check("stack","壞了規矩","b",{ph:"end"},(d,T)=>{
  T.S.law={ph:"on",n:0}; assert(T.act("a","law",["got","b"]));
},true);
for (const [pt,why,who] of [[[5,0],"輸了對抗賽","bd"],[[5,2,1],"對抗賽季軍","c"],[[5,1,1],"",""]])
  check("stack",why,who,{},(d,T)=>{
    T.S.cup={pt,to:5,name:["甲","乙","丙"].slice(0,pt.length),log:[]};
    T.S.side=map(i=>i%pt.length); T.onward();
  },true);
for (const k of [...Object.keys(scores),"gun"]) for (const tie of [false,true]) {
  check(k,tie?"":k==="gun"?"整隊槍戰最低分":"三隊墊底",tie?"":"c",{},(d,T,g)=>{
    T.S.cup={pt:[0,0,0],log:[],name:["甲","乙","丙"]}; T.S.side=g.tms=map(i=>i%3);
    const sc=[4,2,tie?2:1];
    if (k==="gun") {
      g.nt=3;
      d.over(T,g,Object.assign(ids.map(id=>({id,tm:g.tms[id],k:0})),{sc}));
    } else {
      g.v=map(i=>sc[i%3]); open(d,T,g);
    }
  });
}
// 同一人中兩次雷，欠一口只扣一次，飲料也照記。
for (const pay of [false,true]) {
  const T=new Table(freshState("room"));
  for (const i of ids) T.addPlayer(i,i,[0,0]);
  T.begin("mine");
  const g=T.S.g;
  g.simul=false; // 舊箱仍可能中兩次
  g.bad=[0,4,11]; g.t="a"; T.act("a","dry",1);
  for (let i=0;i<3;i++) {
    for (const p of ids) T.act(p,"cap",[[0,4,6],[1,5,7],[2,8,9],[3,10,12]][ids.indexOf(p)][i],g.r);
    GAMES.mine.tick(T,g);
  }
  assert.equal(g.ph,"end");
  assert.equal(g.sc.a,2);
  assert(T.act("a","owe",T.S.sip.id));
  if (pay) assert(T.act("a","pay",1));
  T.finish();
  const p=castNight({...T.S.rcp,players:T.S.players}).rank[0];
  assert(p.dry); assert.equal(p.sips,1); assert.equal(p.amount,pay?1:0);
}
assert.deepEqual([...played].sort(),keys.sort());
assert.deepEqual([...reasons].sort(),Object.keys(WHY).sort());
console.log("PASS",played.size,"款",cases,"情境",reasons.size,"種理由",entries,"人次");
