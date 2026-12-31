import { common, clock } from "./quip.js";
export const MEAT=["真羊肉","假羊肉"];
export const PITCH=["保證是羊肉","這盤有點怪"];
const seat=(ids,id,dir)=>ids[(ids.indexOf(id)+dir+ids.length)%ids.length];
const timer=(T,step)=>clock(T,step==="play"?5:6);
function turn(T,step,t){
  return T.local?{t,step,ph:"ready",due:0,endAt:0,talkVersion:1}:{t,step,ph:step,...timer(T,step)};
}
function deal(T,round){
  const ids=T.roster.filter(id=>T.on(id)&&!T.S.bench?.includes(id)), cards=Object.fromEntries(ids.map(id=>[id,T.rnd(2)]));
  return {ids,round,cards,h:{},v:{},picks:{},from:null,...turn(T,"play",T.ids[0])};
}
export const sheep={
  ...common,phones:false,passMax:4,n:"掛羊頭",f:"wit",min:3,mins:1,clip:1,cv:1,
  d:"端菜騙下家，三輪比誰贏得多",
  how:["看真假，選句話騙下家","吃真掀假，猜對或騙到都贏一盤","三輪合計贏最少盤的各喝一口"],
  start(T){
    return {log:[],miss:[],lose:[],i:0,points:Object.fromEntries(T.ids.map(id=>[id,0])),...deal(T,1)};
  },
  hide(g,id,T){
    if(g.ids.includes(id)&&(!T.local||g.t===id)){
      if(g.ph==="play"){
        g.t=id; g.mine=id in g.h?[]:[0,1]; g.meat=g.cards?.[id]; g.to=seat(g.ids,id,1);
      }
      if(g.ph==="check"&&g.cards){
        g.from=seat(g.ids,id,-1); g.pitch=g.h[g.from];
        g.t=g.pitch!==undefined && !(id in g.v)?id:null;
      }
    }
    if(g.ph==="play"||g.ph==="check") g.waiting=g.ids.filter(i=>!(i in g.v)&&(g.ph==="play"||seat(g.ids,i,-1) in g.h));
    delete g.cards; delete g.h; delete g.picks; delete g.card; delete g.miss;
  },
  act(T,g,p,a,x){
    if(!g.ids.includes(p)||T.local&&p!==g.t||p in g.v) return;
    if(g.ph==="ready"&&a==="start") return T.go({ph:g.step,...timer(T,g.step)});
    if(g.ph==="play"&&a==="serve"&&(x===0||x===1)) g.h[p]=x;
    else if(g.ph==="check"&&(a==="eat"||a==="flip")&&seat(g.ids,p,-1) in g.h) g.picks[p]=a==="flip";
    else return;
    g.v[p]=1;
    this.advance(T,g);
  },
  advance(T,g,timeout=false){
    const check=g.ph==="check";
    // 這輪的上下家固定。沒出菜就沒有這一盤，不替人猜。
    const next=g.ids.find(id=>T.ids.includes(id)&&!(id in g.v)&&(!check||seat(g.ids,id,-1) in g.h));
    if(next&&(T.local||!timeout)){
      const from=check?seat(g.ids,next,-1):null;
      if(T.local) return T.go({...turn(T,g.ph,next),from});
      g.t=next; g.from=from;
      return;
    }
    if(check) return this.reveal(T,g);
    if(T.S.idleUntil||g.round===1&&!Object.keys(g.h).length&&!T.local) return T.closeRound();
    const from=g.ids.find(p=>p in g.h&&T.ids.includes(seat(g.ids,p,1)));
    if(!from) return this.reveal(T,g);
    T.go({...turn(T,"check",seat(g.ids,from,1)),from,v:{}});
  },
  reveal(T,g){
    for(const p of g.ids){
      const x=seat(g.ids,p,1), card=g.cards[p], pitch=g.h[p];
      const missed=pitch===undefined, late=!missed&&!(x in g.picks), flip=g.picks[x]===true;
      const right=flip===Boolean(card);
      const lost=missed?p:late||!right?x:card?p:null;
      const repeat=!!lost&&g.log.some(z=>z.lost===lost);
      if(missed||late){
        if(!g.miss.includes(lost)) g.miss.push(lost);
      }else g.points[right?x:p]++;
      g.log.push({round:g.round,p,x,card,pitch,flip,lost,late,missed,repeat});
    }
    T.go({ph:"show",i:g.log.length,v:{},h:{},cards:{},picks:{},...clock(T,3)});
  },
  tick(T,g){
    if(g.ph==="play"||g.ph==="check"){
      if(T.local) g.v[g.t]=1;
      return this.advance(T,g,true);
    }
    if(g.round<3) return T.go(deal(T,g.round+1));
    // 揭曉後斷線的人成績已定，照算；離席的才不列入。
    const seated=T.roster.filter(id=>T.on(id)&&!T.S.bench?.includes(id));
    const played=seated.filter(id=>!g.miss.includes(id));
    const high=Math.max(...played.map(id=>g.points[id]));
    const best=played.filter(id=>g.points[id]===high);
    const top=best.length===seated.length?[]:best;
    const low=Math.min(...played.map(id=>g.points[id]));
    const lose=g.miss.length?g.miss:high===low?[]:played.filter(id=>g.points[id]===low);
    const why=g.miss.length?"沒出菜或沒猜":"三輪合計贏最少盤";
    if(lose.length) T.drink(lose,1,why);
    if(top.length) T.win(top);
    delete g.h; delete g.cards; delete g.picks;
    T.end({lose,leaders:top,why:lose.length?why:"全桌同分"});
  },
  bot(T,g,id){
    if(id in g.v) return;
    const delay=ms=>Math.max(1,g.since+ms-T.now());
    if(g.ph==="play") return ["serve",T.rnd(T.ids.length>6?8:7)?g.cards[id]:1-g.cards[id],delay(1200+T.rnd(2000))];
    if(g.ph==="check"){
      const pitch=g.h[seat(g.ids,id,-1)];
      if(pitch!==undefined) return [(T.rnd(T.ids.length>6?8:7)?pitch:1-pitch)?"flip":"eat",null,delay(1600+T.rnd(1900))];
    }
  },
};
