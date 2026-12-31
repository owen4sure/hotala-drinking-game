// 十七款嘴巴和投票的遊戲：最後一秒才交，慢網路、手機時鐘不準，答案都要收得到。
// 真的手機連線（js/entry.js 的 Room）接真的裁判（Table），只有線路和時間是假的。
// 用法：node test/g_late2.mjs [每格局數] [代號,代號 或 all] [修正前]
const wall=performance.now.bind(performance);
let clock=1.8e12, skew=0, seq=0, jobs=[], bad=0;
const later=(f,ms=0)=>{ const j={at:clock+Math.max(0,ms||0),n:seq++,f,skew}; jobs.push(j); return j; };
const clear=j=>{ const i=jobs.indexOf(j); if(i>=0) jobs.splice(i,1); };
const run=until=>{
  for(;;){
    let k=-1;
    for(let i=0;i<jobs.length;i++) if(jobs[i].at<=until && (k<0 || jobs[i].at<jobs[k].at || jobs[i].at===jobs[k].at && jobs[i].n<jobs[k].n)) k=i;
    if(k<0) break;
    const [j]=jobs.splice(k,1); clock=Math.max(clock,j.at); skew=j.skew; j.f(); skew=0;
  }
  clock=until;
};
Date.now=()=>clock+skew;
const as=(s,f)=>{ const old=skew; skew=s; try{ return f(); } finally{ skew=old; } };
const noop=()=>{};
Object.assign(globalThis,{setTimeout:later,clearTimeout:clear,setInterval:()=>0,clearInterval:noop,addEventListener:noop,removeEventListener:noop,
  window:globalThis,location:{hostname:"x",search:""},document:{hidden:false,addEventListener:noop,removeEventListener:noop,getElementById:()=>null},
  localStorage:{getItem:()=>null,setItem:noop,removeItem:noop},sessionStorage:{getItem:()=>null,setItem:noop}});
let line;
globalThis.WebSocket=class{ constructor(){ this.readyState=1; line=this; } send(raw){ this.up(raw); } close(){} };
const {client}=await import("../js/entry.js");
const {Table,freshState}=await import("../shared/engine.js");
const {GAMES}=await import("../shared/games.js");
// 寬限由真的伺服器房間設定，這裡直接問它，不自己編
const {registerHooks}=await import("node:module");
registerHooks({resolve:(s,c,n)=>s==="cloudflare:workers"?{url:"data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}",shortCircuit:true}:n(s,c)});
const {Room:Server}=await import("../worker/index.js");
function server(){
  const W=[], storage={get:async()=>undefined,put:async()=>{},list:async()=>new Map(),setAlarm:async()=>{}};
  const S=new Server({storage,blockConcurrencyWhile:noop,getWebSockets:()=>W},{});
  S.boot(freshState("room"));
  return {S,W,sit(id){ S.T.addPlayer(id,"客"+id,[0,0]); const at={id,party:true,talk:true,table6:true,slideSync:true,delta:true};
    const w={readyState:1,got:[],send:m=>w.got.push(JSON.parse(m)),close:noop,serializeAttachment:noop,deserializeAttachment:()=>at}; W.push(w); return w; }};
}
const travel=process.argv[4]==="修正前"?0:server().S.T.travel;
const ok=(v,m)=>{ if(!v){ bad++; console.log("✗",m); } };
const rng=s=>()=>{ s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const line1=[0,11,100,100,300,300,500,200];
const cut=(L,R)=>L[Math.floor(R()*L.length)];

// 每款只看自己手機上的畫面資料出手。回傳 [動作, 內容, 是否不用等最後一秒]
const PLAY={
  king(g,me,ids,R){
    if(g.ph==="king" && g.t===me){
      if(!g.q) return ["task",0];
      const n=g.nums.filter(i=>i!==g.first);
      return ["give",cut(n,R),!g.first];
    }
    if(g.acting) return g.pair[g.actor]===me?["perform",null]:null;
    if(g.ph==="do" && g.need.includes(me)) return ["vote",cut(g.pair,R)];
  },
  draw(g,me,ids,R){
    if(g.ph!=="draw") return;
    if(g.t===me) return ["畫",null,true];
    const left=[0,1,2,3].filter(i=>!g.tried.includes(i));
    return g.tried.length?null:["guess",cut(left,R)];
  },
  stroke(g,me,ids,R){
    if(g.ph==="word") return ["seen",null];
    if(g.ph==="draw" && g.t===me) return ["ink",[line1]];
    if(g.ph==="vote") return ["vote",cut((g.runoff||g.ids).filter(i=>i!==me),R)];
  },
  chain(g,me,ids,R){
    if(g.stage==="pick") return g.by===me?["pick",cut(g.ids.filter(i=>i!==me&&i!==g.hero),R)]:null;
    if(g.stage==="poll"){
      const L=g.ballot.flatMap(([i,p])=>p.map(([,can],j)=>can&&[i,j]).filter(Boolean));
      return ["funny",cut(L,R)];
    }
    if(g.rest) return;
    if(g.ph==="draw") return ["ink",[line1]];
    if(g.ph==="write"||g.ph==="guess") return ["text","阿嬤騎豬"+me];
  },
  sheep(g,me,ids,R){
    if(g.ph==="play" && g.mine?.length) return ["serve",R()<.5?0:1];
    if(g.ph==="check" && g.t===me) return [R()<.5?"eat":"flip",null];
  },
  quip(g,me,ids,R){
    if(g.ph==="write") return g.mine.length?["text",[g.mine[0].d,"答案"+me]]:null;
    if(g.ph==="vote" && g.need.includes(me)) return ["vote",Math.floor(R()*g.box.length)];
  },
  sign(g,me,ids,R){
    if(g.ph==="make") return ["text","店名"+me];
    if(g.ph==="vote" && g.need.includes(me)) return ["vote",cut(g.cards.map((c,i)=>c.own?null:i).filter(i=>i!==null),R)];
    if(g.ph==="name" && g.top.includes(me)) return ["name",cut(ids.filter(i=>i!==me),R)];
  },
  brow(g,me){
    if(g.ph==="ready" && g.t===me) return ["start",null,true];
    if(g.ph==="play" && g.refs[0]===me) return ["hit",null];
  },
  soup(g,me,ids){
    if(g.t!==me) return;
    if(g.ph==="ask") return g.n?["solved",null,true]:["ans",0,true];
    if(g.ph==="who") return ["winner",ids.find(i=>i!==me)];
  },
  gossip(g,me,ids,R){
    if(g.ph==="pick" && g.need.includes(me)) return ["pick",[0,"講得很好聽"]];
    if(g.ph==="guess" && g.need.includes(me)) return ["guess",cut(ids.filter(i=>i!==me&&i!==g.except),R)];
  },
  letter(g,me,ids,R){
    if(g.ph==="write") return ["text","我想說的是"+me];
    if(g.ph==="read" && g.need.includes(me)) return ["vote",cut(g.targets.filter(i=>i!==me),R)];
    if(g.ph==="name" && g.targets) return g.targets.length?["name",cut(g.targets,R)]:null;
  },
  likely(g,me,ids,R){
    if(g.ph==="pick") return ["vote",cut(ids.filter(i=>i!==me&&!g.rest?.includes(i)),R)];
    if(g.ph==="tie" && g.need.includes(me)) return ["tap",null];
  },
  never:(g,me,ids,R)=>g.ph==="pick"?["vote",[R()<.5?0:1,Math.floor(R()*ids.length)]]:null,
  minor:(g,me,ids,R)=>g.ph==="pick"?["vote",R()<.5?0:1]:null,
  know:(g,me,ids,R)=>g.ph==="pick" && (g.t===me||g.t in g.v)?["vote",R()<.5?0:1]:null,
  deep(g,me,ids){
    if(g.pending) return me===ids[1]?["stay",null]:null;
    if(me===ids[0]) return ["next",null,true];
  },
  spy(g,me,ids,R){
    if(!g.need.includes(me)) return;
    if(g.ph==="word") return ["seen",null];
    if(g.ph==="talk") return ["said","嗯哼"];
    if(g.ph==="vote") return ["vote",cut((g.runoff||g.ids.filter(i=>!g.out.includes(i))).filter(i=>i!==me),R)];
  },
};

function phone(T,id,oneWay,ahead,o,changed){
  const net=client(); net.me.id=id;
  const room=as(ahead,()=>new net.Room("1234")), w=line, ph={id,room,lost:new Set()};
  let up=0, back=0;
  w.up=raw=>{
    const m=JSON.parse(raw); up=Math.max(up,clock+oneWay());
    as(0,()=>later(()=>{
      if(m.t==="ping") return ph.down({t:"pong",c:m.c,now:clock});
      if(m.t!=="a") return;
      const g=T.S.g, before=JSON.stringify(g);
      const late=!g || m.r!==g.r || g.due && clock>=T.deadline(g);
      const moved=T.act(id,m.a,m.x,m.r);
      if(m.x!=="ready" && m.a!=="hi"){
        o.交出++;
        if(late){ o.沒收++; ph.lost.add(m.a); (o.哪裡[m.a] ??= 0); o.哪裡[m.a]++; }
        else if(T.S.g===g && JSON.stringify(g)===before) o.退回++;
      }
      if(moved) changed();
    },up-clock));
  };
  ph.down=m=>{ const data=JSON.stringify(m); back=Math.max(back,clock+oneWay()); as(ahead,()=>later(()=>w.onmessage({data}),back-clock)); };
  return ph;
}
function table(k,n,rtt,aheads,R,o){
  jobs=[]; clock+=1e6;
  const T=new Table(freshState("room")), ps=[]; T.travel=travel; T.rnd=m=>Math.floor(R()*m);
  let tm=null;
  const send=p=>p.down({t:"s",wire:99,now:clock,S:T.viewFor(p.id)});
  const plan=()=>{ clear(tm); const d=T.dueAt(); if(d<Infinity) tm=later(()=>T.pump()?changed():plan(),d-clock); };
  const changed=()=>{ ps.forEach(send); plan(); };
  for(let i=0;i<n;i++) T.addPlayer("p"+i,"客"+"甲乙丙丁戊己庚辛"[i],[0,0]);
  T.S.host="p0";
  const drank=new Set(), drink=T.drink; T.drink=function(ids,...a){ ids.forEach(i=>drank.add(i)); return drink.call(this,ids,...a); };
  for(let i=0;i<n;i++) ps.push(phone(T,"p"+i,()=>rtt/2+(rtt?R()*120:0),aheads(i),o,changed));
  ps.forEach(send); run(clock+3000);
  T.act("p0","lob",k); T.act("p0","start"); changed();
  return {T,ps,drank,changed};
}
const blamed=g=>new Set(["miss","missing","blank","idle","absent","nap","missed"].flatMap(k=>Array.isArray(g[k])?g[k]:[]).concat(g.quit||[],g.timeoutKing?g.t:[],
  Array.isArray(g.tab)?g.tab.filter(z=>z.n<0).map(z=>z.id):[]));

export function measure(k,games,rtt,ahead,seed){
  const R=rng(seed), o={交出:0,沒收:0,退回:0,當沒玩:0,漏收又喝:0,作廢:0,卡住:0,哪裡:{}};
  for(let z=0;z<games;z++){
    const {T,ps,drank}=table(k,5,rtt,i=>i%2?ahead:0,R,o), ids=T.ids, end=clock+(k==="deep"?40000:600000);
    for(const p of ps){
      let key="";
      p.room.on("s",()=>{
        const S=p.room.S, g=S?.g;
        if(!g || S.game!==k || g.ph==="end" || p.id in (g.v||{})) return;
        const a=PLAY[k](g,p.id,ids,R); if(!a) return;
        const now=[g.r,g.ph,g.first,g.n].join(); if(now===key) return; key=now;
        const wait=a[2]?300:Math.max(0,g.endAt-p.room.now()-30-R()*900);
        later(()=>{
          if(p.room.S.g?.r!==g.r) return; // 畫面已經換了，按不到
          if(a[0]==="畫"){ later(()=>{ T.moved(); T.ink.push({t:"ink",k:1,h:2,w:8,p:[1,2,300,300]}); },rtt/2); return; }
          p.room.act(a[0],a[1]);
        },wait);
      });
    }
    while(clock<end && T.S.g?.ph!=="end" && T.S.g) run(clock+100);
    const g=T.S.g;
    run(clock+1900); // 還在路上的也要算
    if(k!=="deep" && g?.ph!=="end"){ o.卡住++; continue; }
    if(k==="deep") continue;
    if(g.void||g.strokeReason||g.short||g.early) o.作廢++;
    const who=blamed(g);
    for(const p of ps) if(p.lost.size){ if(who.has(p.id)) o.當沒玩++; if(drank.has(p.id)) o.漏收又喝++; }
  }
  return o;
}

const N=+process.argv[2]||8, only=process.argv[3]==="all"?null:process.argv[3]?.split(",");
for(const k of Object.keys(PLAY)){
  if(only && !only.includes(k)) continue;
  for(const rtt of [0,400,800]){
    const t={交出:0,沒收:0,退回:0,當沒玩:0,漏收又喝:0,作廢:0,卡住:0,哪裡:{}};
    for(const ahead of [0,2000,-2000]){
      const o=measure(k,N,rtt,ahead,rtt*7+ahead+k.length*31+5);
      for(const x in t) if(x!=="哪裡") t[x]+=o[x];
      for(const x in o.哪裡) t.哪裡[x]=(t.哪裡[x]||0)+o.哪裡[x];
      ok(!o.沒收,`${k} 來回 ${rtt} 時鐘差 ${ahead}：交了沒收 ${o.沒收}/${o.交出}，被當沒玩 ${o.當沒玩}`);
      ok(!o.卡住,`${k} 來回 ${rtt} 時鐘差 ${ahead}：整桌卡住 ${o.卡住}`);
    }
    ok(t.交出>0,k+" 沒有人出手");
    console.log(k+" 來回 "+rtt,JSON.stringify(t));
  }
}

const mute=(k,n=5)=>{ const T=new Table(freshState("room")); T.travel=travel; for(let i=0;i<n;i++) T.addPlayer("p"+i,"客"+i,[0,0]); T.S.host="p0"; T.act("p0","lob",k); T.act("p0","start"); return T; };
if(!only){
  { // 一個人晚到，不能順便把還在路上的別人關在門外
    clock+=1e6; const T=mute("spy"), g=T.S.g, r=g.r;
    T.act("p0","seen",null,r); clock=g.endAt+300;
    T.act("p1","seen",null,r); ok(g.ph==="word" && "p1" in g.v,"臥底：第一個晚到的就關門");
    for(const i of [2,3,4]) T.act("p"+i,"seen",null,r);
    ok(g.ph==="talk" && !g.quiet?.length,"臥底：晚到的四位都要算有看牌");
  }
  { // 沒人在交，不能一直等；倒數的數字也不能變
    for(const k of Object.keys(PLAY)) if(k!=="deep"){
      clock+=1e6; const T=mute(k), g=T.S.g, r=g.r, shown=T.viewFor("p1").g.endAt;
      ok(shown===g.endAt && T.dueAt()-shown<=1700,k+" 沒人交時多等太久 "+(T.dueAt()-shown));
      clock=T.dueAt(); T.pump(); ok(T.S.g.r!==r || T.S.g.ph==="end",k+" 時間到沒有前進");
    }
  }
  { // 走完整的伺服器收件：倒數歸零後半秒才到的那一票和那一筆都要收，超過就不收
    clock+=1e6; const {S,sit}=server(), w=["a","b","c","d"].map(sit), T=S.T;
    const say=(i,a,x)=>S.webSocketMessage(w[i],JSON.stringify({t:"a",a,x,r:T.S.g?.r}));
    T.S.host="a"; await say(0,"lob","never"); await say(0,"start");
    const g=T.S.g; clock=g.endAt+520; await say(1,"vote",[1,1]);
    ok("b" in g.v && g.ph==="pick","伺服器：晚半秒的票沒收");
    clock=g.endAt+1000; await say(2,"vote",[1,1]);
    ok(g.ph==="end" && g.lose.includes("c"),"伺服器：超過寬限還在收");
    await say(0,"menu"); await say(0,"lob","draw"); await say(0,"start");
    const d=T.S.g, i=T.S.players.findIndex(p=>p.id===d.t); clock=d.endAt+520;
    await S.webSocketMessage(w[i],JSON.stringify({t:"ink",k:1,h:2,w:8,p:[1,2,300,300]}));
    ok(T.ink.length===1,"伺服器：晚半秒的筆畫沒收");
    const k=new Table(freshState("solo")); ok(!k.travel,"單機不該有寬限");
  }
  { // 大家都交了就馬上往下，不用等寬限
    clock+=1e6; const T=mute("never"); for(let i=0;i<5;i++) T.act("p"+i,"vote",[1,i],T.S.g.r);
    ok(T.S.g.ph==="end","都投完還在等");
  }
}
console.log((bad?"最後一秒 "+bad+" 個問題":"最後一秒 ok")+"，"+Math.round(wall()/1000)+" 秒");
process.exit(bad?1:0);
