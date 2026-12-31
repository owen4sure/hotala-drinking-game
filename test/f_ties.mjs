// 疊蒸籠、醉步、拔河的平手率與同分比法。真的房間裁判、真的即時迴圈。
// node test/f_ties.mjs          全部檢查
// node test/f_ties.mjs 2000 report  只印平手率
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
const ROUNDS=+process.argv[2] || 300, REPORT=process.argv[3]==="report";
let clock=1.8e12;
Date.now=()=>clock;
const { Table, freshState }=await import("../shared/engine.js");
const { Live }=await import("../shared/live.js");
const { runnerState, advanceRun, tapRun, crossing, runHint, teamEdge, tieBy, GAMES }=await import("../shared/games.js");
const { tower, basket, dropBasket, lean }=await import("../shared/mini.js");
const { MASH, END, judge, beats, newTug, hit, mash, step, result, edge }=await import("../shared/tug.js");

const noop=()=>{}, flight=740/1120;
const seeded=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
function open(kind,n,team,seed) {
  const rnd=seeded(seed*7919+n*31+team), T=new Table(freshState("room"));
  Math.random=rnd; T.now=()=>clock; T.rnd=k=>Math.floor(rnd()*k);
  for (let i=0;i<n;i++) T.addPlayer("p"+i,"客"+i,[0,0]);
  assert(T.act("p0","lob",kind));
  if (team && kind!=="tug") assert(T.act("p0","opt",team));
  assert(T.act("p0","start"));
  const gauss=()=>Math.sqrt(-2*Math.log(1-rnd()))*Math.cos(6.283185*rnd());
  return {T,rnd,gauss};
}
// 每個人手一樣穩：放籠誤差 50 毫秒
function stack(n,team,seed) {
  const {T,gauss}=open("stack",n,team,seed);
  clock=T.S.g.due; T.pump();
  const g=T.S.g, left=T.ids.map(id=>{
    const w=tower(g.seed), taps=[];
    while (!w.dead) {
      const cur=basket(w,w.at), b=w.levels.at(-1), t=w.at+Math.max(.2,(b.x-cur.x)/cur.v+gauss()*.05);
      if (t>=20) break;
      dropBasket(w,t); taps.push(t);
    }
    return {id,taps,end:w.dead?taps.at(-1)*1000:1e9};
  });
  while (left.length && g.ph==="play") {
    left.sort((a,b)=>a.end-b.end);
    const p=left.shift(), at=Math.min(p.end,g.stop-g.since), taps=p.taps.filter(t=>t*1000<at || t*1000===p.end && p.end<=at);
    clock=Math.max(clock,g.since+at);
    T.act(p.id,"score",[0,g.seed,taps,Math.round(at)],g.r);
    assert(p.id in g.v,"成績被退");
  }
  if (g.ph!=="end") { clock=g.due; T.pump(); }
  assert.equal(g.ph,"end"); assert(!g.idle);
  return T;
}
// 起跳誤差 55 毫秒是 g_run 的認真玩家；熟手 25 毫秒，平手最多
function run(n,team,seed,sd=.055) {
  const {T,gauss}=open("run",n,team,seed);
  clock=T.S.g.due; T.pump();
  const g=T.S.g, events=[];
  for (const id of T.ids) {
    const r=runnerState(g.seed), taps=[];
    let aim=-1;
    for (let t=0;t<25;t+=1/60) {
      advanceRun(r,t);
      if (r.i===aim) continue;
      const o=r.road[r.i];
      if (!o) break;
      aim=r.i;
      if (o.t==="sign" || o.tail) continue;
      const at=Math.max(t,crossing(r)-flight/2+(o.pair||0)/960+gauss()*sd);
      if (at<25 && tapRun(r,at)) { taps.push(at); events.push([at,id,at]); t=at; }
    }
    events.push([25,id]);
  }
  for (const [t,id,tap] of events.sort((a,b)=>a[0]-b[0])) {
    clock=g.since+t*1000;
    if (g.ph==="play") runHint(T,g,id,{course:g.seed,tap,end:+(tap===undefined),d:[0,0,0,0,0,1]});
  }
  while (g.ph!=="end") { clock=Math.max(clock,T.dueAt()); T.pump(); }
  return T;
}
// 平均晚 40 毫秒、誤差 60 毫秒，連點每秒約七下
function tug(n,team,seed) {
  const {T,rnd,gauss}=open("tug",n,team,seed), L=new Live(T,noop,noop);
  L.schedule=noop;
  clock=T.S.g.due; T.pump(); L.sync();
  const g=T.S.g, B=beats(g.seed);
  const hands=T.ids.map(id=>({id,i:0,e:B.map(()=>.04+gauss()*.06),m:MASH+.1+rnd()*.15,r:.12+rnd()*.045}));
  const zero=clock;
  for (let k=1;g.ph!=="end" && k<1200;k++) {
    const t=k/60;
    clock=zero+t*1000;
    for (const p of hands) {
      if (p.i<8 && t>=B[p.i]+p.e[p.i]) { const j=judge(t,B); if (j.near) L.msg(p.id,{k:"h",n:j.i,s:j.q}); p.i++; }
      if (t>=p.m && t<END) { L.msg(p.id,{k:"n",n:1}); p.m=t+p.r*(.8+rnd()*.4); }
    }
    if (k%2===0) L.loop();
  }
  assert.equal(g.ph,"end"); L.stop();
  return T;
}
// ── 比法本身 ──
let bad=0;
const check=(name,f)=>{ try { f(); console.log("PASS",name); } catch(e) { bad++; console.log("FAIL",name,"｜",e.message.split("\n").slice(0,6).join(" ")); } };
const room=(k,n,team=0)=>{ const {T}=open(k,n,team,77); clock=T.S.g.due; T.pump(); return T; };
if (!REPORT) {
  const flat=new Proxy({measureText:()=>({width:30}),getTransform:()=>({a:1})},{get:(o,k)=>o[k]??(()=>({addColorStop:noop})),set:()=>true});
  Object.assign(globalThis,{window:globalThis,innerWidth:844,innerHeight:390,devicePixelRatio:1,addEventListener:noop,removeEventListener:noop,Path2D:class{},
    location:{search:"",href:"",hostname:"localhost"},getComputedStyle:()=>({getPropertyValue:()=>""}),document:{hidden:true,documentElement:{classList:{contains:()=>false}},addEventListener:noop,createElement:()=>({getContext:()=>flat})},
    matchMedia:()=>({matches:false,addEventListener:noop}),localStorage:{getItem:()=>null,setItem:noop,removeItem:noop},sessionStorage:{getItem:()=>null,setItem:noop}});
  // 結果牌和疊蒸籠畫面沒有單獨匯出，載入時補一行，不改正式檔。
  registerHooks({load(url,ctx,next){ const r=next(url,ctx); return url.endsWith("/js/arcade.js") ? {...r,source:String(r.source)+"\nexport {FieldResult};"} : r; }});
  const A=await import("../js/arcade.js"), P=await import("../js/play.js"), Seen=await import("../js/seen.js"), Fx=await import("../js/fx.js");
  const text=v=>v==null || v===false || v===true ? "" : Array.isArray(v) ? v.map(text).join("") : typeof v!=="object" ? String(v) :
    typeof v.type==="function" ? "" : text(v.props?.children);
  const ctx=(T,me="p0")=>({S:T.S,g:T.S.g,final:T.S.g,me,ids:T.ids,local:T.local,over:true,sess:{now:()=>clock},P:id=>T.P(id),raw:id=>T.P(id).name,nm:id=>T.P(id).name,names:l=>l.join("、"),pic:()=>""});
  const pages=T=>[text(P.RoundSummary({c:ctx(T)})),text(A.FieldResult({c:ctx(T)}))];
  const stackPage=T=>text(P.RoundSummary({c:ctx(T)}));

  check("疊蒸籠：同層比誰歪得少，裁判重播落點算，手機報的層數不採用",()=>{
    let seen=0;
    for (let s=1;s<=60;s++) {
      const T=stack(4,0,s), g=T.S.g, c=g.top.at(-1), b=g.top.at(-2);
      if (b[1]!==c[1] || g.off[b[0]]===g.off[c[0]]) continue;
      seen++;
      assert(g.off[c[0]]>g.off[b[0]]); assert.deepEqual(g.lose,[c[0]]); assert.equal(T.P(c[0]).sips,1);
      assert(stackPage(T).includes("同層數，比誰疊得準"),stackPage(T));
    }
    assert(seen>8,"樣本不夠");
    const T=room("stack",2), g=T.S.g, w=tower(g.seed), b=basket(w,0), first=-b.x/b.v, at=(first>0?first:first+880/w.speed)+.05;
    dropBasket(w,at); clock=g.stop;
    T.act("p0","score",[99,g.seed,[at],at*1000],g.r);
    assert.equal(g.v.p0,w.levels.length-1); assert.equal(g.off.p0,lean(w.levels.map(q=>q.x)));
    T.act("p1","score",[9,g.seed,[at],0,0],g.r); assert(!("p1" in g.v),"多塞欄位也收");
  });
  check("疊蒸籠：有舊手機沒交落點，整桌不比，照舊並列",()=>{
    const T=room("stack",3), g=T.S.g; T.moved();
    g.off={p0:5}; g.v={p0:4,p1:4,p2:6};
    clock=g.due; T.pump();
    assert.deepEqual([...g.lose].sort(),["p0","p1"]); assert(!g.off);
  });
  check("疊蒸籠：真畫面算別人歪多少，和裁判一樣",()=>{
    const T=room("stack",3), g=T.S.g, on={}, fx=new Fx.FX(noop);
    const view=A.stack({fx,feel:new Fx.Feedback(noop,false),me:"p0",g,seed:g.seed,pos:{},W:390,H:760,on:noop,face:noop,moment:noop,el:{},live:()=>true,
      sess:{send:noop,on:(k,f)=>{on[k]=f;return noop;}},c:{S:T.S,raw:id=>id},elapsed:()=>0,limit:()=>20,finish:noop});
    const w=tower(g.seed);
    for (let i=0;i<9;i++) {
      const c=basket(w,w.at); dropBasket(w,w.at+Math.max(.2,(w.levels.at(-1).x-c.x)/c.v+.03));
      if (w.dead) break;
      const b=w.levels.at(-1); on.pos({p:"p1",d:[w.levels.length-1,0,0,b.x,b.w,0]});
    }
    assert(w.levels.length>3); assert.equal(view.crooked("p1"),lean(w.levels.map(b=>b.x))); assert(view.crooked("p1")>0); assert.equal(view.crooked("p0"),0);
    view.end();
  });
  // 成績直接放進場上，再由正式的收桌流程判。
  const runTable=(rows,team)=>{
    const T=room("run",rows.length,team), g=T.S.g, L=g.A ? [...g.A,...g.B] : T.ids; T.moved();
    for (const k of ["falls","good","cm"]) g[k]={};
    L.forEach((id,i)=>{ [g.v[id],g.falls[id],g.good[id],g.cm[id]]=rows[i]; });
    while (g.ph!=="end") { clock=Math.max(clock,T.dueAt()); T.pump(); }
    return {T,g,L};
  };
  check("醉步：先比摔倒，再比好跳，最後比公分，全同才平手",()=>{
    for (const [rows,lose,word] of [
      [[[200,1,9,0],[200,0,0,0]],[0],"比摔倒次數"],[[[200,1,3,90],[200,1,4,0]],[0],"比好跳次數"],[[[200,0,5,12.5],[200,0,5,12.6]],[0],"只差幾公分"],
      [[[200,0,5,9],[200,0,5,9]],[],""],[[[200,0,5,9],[200,0,5,9],[201,3,0,0]],[0,1],""]]) {
      const {T,g}=runTable(rows);
      assert.deepEqual([...g.lose].sort(),lose.map(i=>"p"+i));
      if (word) for (const page of pages(T)) assert(page.includes(word),page);
    }
  });
  check("分隊：同分用同一個比法，喝的是整隊",()=>{
    for (const [rows,by] of [[[[200,1,5,0],[180,0,5,0],[190,0,5,0],[190,0,5,0]],"falls"],[[[200,0,3,0],[180,0,5,0],[190,0,5,0],[190,0,5,0]],"good"],[[[200,0,5,1],[180,0,5,0],[190,0,5,1],[190,0,5,1]],"cm"]]) {
      const {T,g,L}=runTable(rows,1);
      assert.equal(g.edge.by,by); assert.deepEqual([...g.lose].sort(),L.slice(0,2).sort()); assert.equal(g.winner,1); assert(!g.teamTie);
      for (const page of pages(T)) assert(page.includes(Seen.tieWord(by)),page);
    }
    const T=room("stack",4,1), g=T.S.g; T.moved(); g.off={};
    for (const [i,n,o] of [[g.A[0],9,40],[g.A[1],7,10],[g.B[0],8,30],[g.B[1],8,30]]) { g.v[i]=n; g.off[i]=o; }
    clock=g.due; T.pump();
    assert.deepEqual([...g.lose].sort(),[...g.B].sort()); assert.equal(g.winner,0); assert(stackPage(T).includes("比誰疊得準"),stackPage(T));
    const tie=runTable([[200,0,5,1],[180,0,5,1],[190,0,5,1],[190,0,5,1]],1).g; assert(tie.teamTie && !tie.lose.length && !tie.edge);
  });
  check("三隊：墊底兩隊同分才寫第二項，全同才並列",()=>{
    const g={off:{a:10,b:20,c:0}}, L=[["a"],["b"],["c"]];
    assert.deepEqual(teamEdge("stack",L,[5,5,7],g).edge,{by:"off",win:2,lose:1});
    const top=teamEdge("stack",L,[7,7,5],g); assert.equal(top.edge,undefined); assert.deepEqual(top.rank,[2,1,0]);
    assert.equal(teamEdge("stack",L,[5,6,7],g),null); assert.equal(teamEdge("rush",L,[5,5,7],g),null);
  });
  check("拔河：同分比連點下數，再比誰先敲到最後一拍，人數不同比平均",()=>{
    const beat=(w,ids)=>{ w.t=w.beats[7]; for (const i of ids) assert(hit(w,i,7,2)); };
    const taps=(w,id,n)=>{ w.t=MASH+4; while (n>0) { mash(w,id,Math.min(8,n)); n-=8; } };
    let w=newTug(["a"],["b"],1); beat(w,["b","a"]); taps(w,"a",6); taps(w,"b",5); assert.equal(w.pos,0);
    assert.deepEqual(edge(w),{by:"m",win:0,lose:1});
    w=newTug(["a"],["b"],1); beat(w,["b","a"]); taps(w,"a",6); taps(w,"b",6); assert.deepEqual(edge(w),{by:"beat",win:1,lose:0});
    w.t=END; step(w,1); assert.equal(w.win,1); assert.equal(result(w).pos,0);
    w=newTug(["a","c"],["b"],1); beat(w,["a","c","b"]); taps(w,"a",6); taps(w,"c",6); taps(w,"b",6); assert.equal(edge(w).by,"beat","兩人隊總數多不能佔便宜");
    w=newTug(["a"],["b"],1); w.t=END; step(w,1); assert.equal(w.win,0); assert.equal(edge(w),null,"都沒出手還是平手");
  });
  check("拔河：場上判決、喝酒名單、畫面句子一致",()=>{
    let seen=0;
    for (let s=1;s<=160;s++) {
      const T=tug(4,1,s), g=T.S.g;
      if (g.pos) { assert(!g.edge); continue; }
      seen++; assert.deepEqual([...g.lose].sort(),[...(g.edge.lose?g.B:g.A)].sort()); assert.equal(g.winner,g.edge.win);
      for (const page of pages(T)) assert(page.includes(Seen.tieWord(g.edge.by)),page);
      const line=Seen.status({...ctx(T,g.lose[0]),sess:{}},null,Object.assign([...g.avg],{edge:g.edge}));
      assert.equal(line,"你們輸，"+Seen.tieWord(g.edge.by));
    }
    assert(seen>5,"樣本不夠");
  });
  check("拔河輪流玩：同分力也分得出高下，名次跟著排",()=>{
    const T=new Table(freshState("local")); T.now=()=>clock;
    for (const i of ["a","b","c"]) T.addPlayer(i,i);
    T.begin("tug");
    for (const [n,m,last] of [[40,30,.1],[40,31,.2],[40,30,.05]]) GAMES.tug.over(T,T.S.g,{taps:{[T.S.g.t]:n},marks:{[T.S.g.t]:[m,last]}});
    const g=T.S.g, ids=g.rows.map(r=>r[0]);
    assert.equal(g.ph,"end"); assert.deepEqual(g.lose,[ids[0]]);
    assert.deepEqual(Seen.places("tug",g,[ids[1],ids[2],ids[0]]),[1,2,3]);
  });
  check("場上狀態列的名次，和結算名次一樣",()=>{
    let ties=0;
    for (const [k,play] of [["stack",stack],["run",(n,t,s)=>run(n,t,s,.03)]]) for (let s=1;s<=25;s++) {
      const T=play(10,0,s), g=T.S.g, ids=g.top.map(r=>r[0]), rank=Seen.places(k,g,ids);
      const d=id=>[g.v[id],0,0,g.v[id]*50+Math.floor((g.cm?.[id]||0)/2),g.falls?.[id],1+(g.good?.[id]||0)];
      const live={...g,ph:"play",v:k==="stack"?g.v:{}}, pos=Object.fromEntries(ids.map(id=>[id,{d:d(id)}]));
      ids.forEach((id,i)=>{
        // 場上只有整數距離，只差公分的先後等結算才準。
        if (k==="run" && ids.some(q=>q!==id && g.v[q]===g.v[id] && tieBy("run",g,id,q)==="cm")) return;
        const line=Seen.status({...ctx(T,id),g:live},{current:{pos,G:k==="run"?{position:()=>d(id)}:{score:()=>g.v[id]}}});
        assert.equal(+line.match(/第 (\d+) 名/)?.[1],rank[i],[k,s,id,line].join(" "));
        if (k==="stack" && ids.some(q=>q!==id && g.v[q]===g.v[id] && g.off[q]!==g.off[id])) { ties++; assert(/比誰疊得準|並列/.test(line),line); }
      });
    }
    assert(ties>10);
  });
  check("沒人出手照舊不算，沒人喝",()=>{
    for (const k of ["stack","run"]) {
      const T=room(k,2), g=T.S.g;
      while (g.ph!=="end") { clock=Math.max(clock,T.dueAt()); T.pump(); }
      assert(g.void); assert.deepEqual(g.lose,[]);
    }
  });
}

// ── 平手率 ──
const games={stack,run,ace:(n,team,seed)=>run(n,team,seed,.025),tug}, title={stack:"疊蒸籠",run:"醉步回家",ace:"醉步回家（熟手）",tug:"拔河"};
for (const [k,play] of Object.entries(games)) for (const team of k==="tug"?[1]:[0,1]) for (const n of [2,4,10]) {
  if (n===2 && team && k!=="tug") continue;
  let none=0, shared=0, all=0;
  for (let s=1;s<=ROUNDS;s++) {
    const g=play(n,team,s).S.g;
    if (!g.lose.length) none++;
    else if (!team && g.lose.length>1) shared++;
  }
  const pct=v=>(100*v/ROUNDS).toFixed(1)+"%";
  console.log(title[k],team?"分隊":"個人",n+" 人",ROUNDS+" 局","沒人喝",pct(none),team?"":"最後一名並列同喝 "+pct(shared));
  if (!REPORT) assert((none+shared)/ROUNDS<.03,title[k]+n+" 人平手太多");
}
if (!REPORT) console.log(bad ? "同分比法 "+bad+" 項沒過" : "PASS 同分比法");
process.exit(bad ? 1 : 0);

// 遊戲畫面回傳的 off 是取消訂閱清單，不能被別的欄位蓋掉。
{
  const {readFileSync}=await import("node:fs");
  for(const f of ["js/arcade.js","js/tugview.js"])
    assert(!/off:\s*\[[^\n]*[,{]\s*off\s*[,}(:]/.test(readFileSync(new URL("../"+f,import.meta.url),"utf8")),f+" 的 off 重複");
}
