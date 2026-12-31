import { GOSSIP, text } from "./content.js";
import { common, clock, key } from "./quip.js";
export const PICK=10, THINK=12;
export const gossip={
  ...common,n:"說誰壞話",f:"talk",min:4,mins:1,clip:1,cv:1,
  d:"加句口頭禪，看誰認得出你。",
  how:["各寫一句，猜一次誰虧你", "猜對作者喝，猜錯自己喝", "沒交也算，每人最多喝一口"],
  start(T){
    const ids=T.ids, deck=T.shuf(ids), Q={}, match={};
    deck.forEach((p,i)=>{
      match[p]=deck[(i+1)%deck.length];
      Q[p]=[0,1,2].map(()=>T.draw("gossip",GOSSIP));
    });
    return {ph:"pick",syncGuess:true,ids,Q,match,L:[],i:0,log:[],...clock(T,PICK)};
  },
  need:(T,g)=>g.ph==="pick"&&!g.sealed?T.ids:g.ph==="guess"?g.L.map(e=>e.x).filter(i=>T.active(i)&&!g.miss?.includes(i)):null,
  hide(g,id){
    if(g.ph==="pick" && g.Q[id]){
      g.options=g.Q[id]; g.target=g.match[id]; g.q=g.options[0]; g.full=[];
    }
    if(g.ph==="guess"){
      if(!g.miss?.includes(id)) g.q=g.L.find(e=>e.x===id)?.q;
      else g.skipped=true;
      g.except=g.L.find(e=>e.p===id)?.x;
    }
    g.total=g.L.length;
    delete g.match; delete g.Q; delete g.L; delete g.miss; delete g.skip;
  },
  act(T,g,p,a,x){
    if(p in g.v || g.sealed) return;
    if(g.ph==="pick" && a==="pick"){
      const [i,line]=Array.isArray(x)?x:[x];
      if(!Number.isInteger(i)||!g.Q[p]?.[i]) return;
      const edit=typeof line==="string"&&text(line,36);
      if(edit && key(edit)) g.Q[p][i]=edit;
      g.v[p]=i;
      g.receipt=T.now()+1300;
    }
    if(g.ph==="guess" && a==="guess" && p!==x && T.active(x) && this.need(T,g).includes(p)) g.v[p]=x;
  },
  open(T,g){
    if(g.ph==="pick"){
      if(g.receipt>T.now()&&T.ids.every(i=>i in g.v)) return T.go({sealed:true,due:g.receipt,endAt:g.receipt});
      delete g.sealed;
      g.miss=T.ids.filter(p=>!(p in g.v));
      if(!Object.keys(g.v).length){T.closeRound(); g.void="idle"; return;}
      g.L=T.shuf(T.ids.filter(p=>T.active(p)&&T.active(g.match[p])).map(p=>({
        p,x:g.match[p],q:g.Q[p][g.v[p]??0],fill:!(p in g.v)
      })));
      delete g.Q; delete g.match;
      if(!g.L.length){T.closeRound(); g.void="idle"; return;}
      T.go({ph:"guess",v:{},...clock(T,THINK)});
      if(this.need(T,g).length) return;
    }
    if(g.ph==="guess"){
      for(const e of g.L){
        e.guess=g.v[e.x]||null;
        // 沒交的人用現成句，猜的人沒線索，猜錯不罰
        e.lost=e.guess&&(e.fill||e.p===e.guess)?e.p:e.x;
      }
      g.v={};
    }
    while(g.i<g.L.length){
      const e=g.L[g.i++];
      if(!e.guess && (!T.active(e.x)||!T.active(e.p))) continue;
      g.log.push(e);
      return T.go({ph:"show",t:e.lost,q:e.q,...clock(T,2)});
    }
    const lose=T.roster.filter(i=>!T.S.bench?.includes(i)).filter(i=>g.miss?.includes(i)||g.log.some(e=>e.lost===i));
    const safe=T.ids.filter(i=>!lose.includes(i)&&g.log.some(e=>e.x===i&&e.p===e.guess));
    T.judge({},"沒交、猜錯或被認出",{v:{},L:[],why:"猜對作者喝，猜錯自己喝"},{hitLosers:lose,hitWinners:safe});
  },
  gone(T,g,id){
    if(g.ph==="guess") g.L=g.L.filter(e=>e.p!==id&&e.x!==id);
  },
};
