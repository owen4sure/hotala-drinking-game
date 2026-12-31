import { BROW } from "./content.js";
import { common, clock } from "./quip.js";
export const CATS=BROW.map(c=>c[0]);
const draw=(T,g)=>T.draw("brow"+g.cat,BROW[g.cat][1]);
export const brow={
  ...common,judged:true,phones:false,passMax:4,n:"貼額頭",f:"party",min:2,mins:3,clip:1,cv:1,
  d:"舉著猜，隊友按猜對，對手抓犯規",
  how:["貼額頭猜，意思對就算一題","同分時，跳過和犯規合計少的贏","六十秒猜對較少，整隊各喝一口"],
  coopHow:["貼額頭聽提示，隊友按猜對","六十秒猜六題，意思對就算","不到六題，全桌各喝一口"],
  start(T){
    const ids=T.shuf(T.ids), split=T.split(), coop=ids.length<4;
    const A=coop?ids:split?T.shuf(split.A):ids.slice(0,Math.ceil(ids.length/2));
    const B=coop?[]:split?T.shuf(split.B):ids.slice(A.length);
    const L=[];
    for(let i=0;i<Math.max(A.length,B.length);i++) for(const team of [A,B]) if(team[i]){
      const by=team.filter(x=>x!==team[i]);
      L.push({t:team[i],by,side:team===A?0:1,refs:by,
        ms:Math.round(60000*(i+1)/team.length)-Math.round(60000*i/team.length)});
    }
    return {browVersion:3,ids,A,B,L,k:0,coop,goal:6,pt:[0,0],errors:[0,0],log:[],cat:T.rnd(BROW.length),...this.turn(T,L[0])};
  },
  invalid(T,g){ return g.ids.some(i=>!T.active(i)); },
  gone(T,g,id){
    if(g.ph==="end" || id!==g.t && !g.by.includes(id)) return;
    if(!g.by.some(p=>T.active(p))) return this.short(T,g);
    if(id===g.t) this.advance(T,g,true);
  },
  short(T,g){
    const absent=g.ids.filter(i=>!T.active(i));
    return T.judge({},"中途離席",{early:1,word:null,options:null,winner:null},{hitLosers:absent});
  },
  turn(T,r,sec=12){
    return {...r,ph:"ready",n:0,word:null,options:null,last:null,stop:0,auto:false,...clock(T,sec),...(T.local?{due:0,endAt:0}:{})};
  },
  hide(g,id){
    if(id!==g.t||g.ph!=="play") delete g.word;
    if(id!==g.t||g.ph!=="choose") delete g.options;
  },
  act(T,g,p,a,x){
    if(g.ph==="ready"&&p===g.t&&a==="start") return T.go({ph:"lift",...clock(T,3)});
    // 接完更新前已經亮出的選項，新局不進這一段。
    if(g.ph==="choose"&&p===g.t&&a==="pick"&&Number.isInteger(x)&&g.options?.[x]){
      const hit=g.options[x]===g.word;
      if(hit){g.n++;g.pt[g.side]++;}
      else g.errors[g.side]++;
      return T.go({ph:"lift",last:{word:g.word,hit,wrong:!hit},word:null,options:null,
        remaining:g.stop-T.now(),...clock(T,1.2)});
    }
    const foul=a==="foul"&&!g.coop&&(T.local?p===g.t:(g.side?g.A:g.B).includes(p));
    if(foul&&g.ph==="lift"&&g.last?.hit){
      g.pt[g.side]--; g.n--; g.errors[g.side]++;
      return T.go({last:{word:g.last.word,foul:true,by:p}});
    }
    if(g.ph!=="play"||T.now()-g.since<250) return;
    if(!foul&&(!(g.refs.includes(p)||T.local&&p===g.t)||!["hit","skip"].includes(a))) return;
    const hit=a==="hit";
    if(hit){g.n++;g.pt[g.side]++;}
    else g.errors[g.side]++;
    // 換題時暫停，讓對手能撤掉剛加的那一分。
    const last=foul?{word:g.word,foul:true,by:p}:{word:g.word,hit,wrong:false};
    T.go({ph:"lift",last,word:null,remaining:g.stop-T.now(),...clock(T,1.2)});
  },
  tick(T,g){
    if(g.ph==="ready"&&!T.local) return T.go({ph:"lift",auto:true,...clock(T,3)});
    if(g.ph==="lift"){
      const ms=g.last?(g.remaining ?? g.stop-T.now()):g.ms;
      if(ms>1000) return T.go({ph:"play",word:draw(T,g),stop:T.now()+ms,...clock(T,ms/1000)});
    }
    this.advance(T,g,false);
  },
  // 離席的剩餘時間優先交給還沒輪到的隊友。
  transfer(T,g,side,ms){
    const team=(side?g.B:g.A).filter(i=>T.active(i));
    if(team.length<2) return false;
    const next=g.L.slice(g.k+1).find(r=>r.side===side&&team.includes(r.t));
    if(next) next.ms+=ms;
    else {
      const [t,...by]=team;
      g.L.push({t,by,refs:by,side,ms});
    }
    return true;
  },
  advance(T,g,left){
    const miss=g.ph==="ready";
    g.log.push({t:g.t,n:g.n,miss,left,auto:g.auto});
    const carry=g.ph==="lift"&&g.last?g.remaining:g.stop?g.stop-T.now():g.ms;
    if(left&&carry>0&&!this.transfer(T,g,g.side,carry)) return this.short(T,g);
    while(++g.k<g.L.length){
      const r=g.L[g.k];
      if(!T.active(r.t)){
        g.log.push({t:r.t,n:0,miss:true,left:true});
        if(!this.transfer(T,g,r.side,r.ms)) return this.short(T,g);
        continue;
      }
      if(!r.by.some(i=>T.active(i))) return this.short(T,g);
      return T.go(this.turn(T,r));
    }
    const idle=g.log.filter(l=>l.miss||l.left).map(l=>l.t);
    const clear={word:null,options:null,winner:null};
    if(T.S.idleUntil||g.log.every(l=>l.miss)&&!g.pt.some(Boolean)){
      T.go({...clear,ph:"end",due:0,void:"idle",lose:[]});
      if(T.S.cup?.ph==="play") T.score();
      return;
    }
    if(idle.length)
      return T.judge({},"未開始或離席",clear,{hitLosers:[...new Set(idle)]});
    if(!g.coop&&g.pt[0]===g.pt[1]&&g.errors&&g.errors[0]!==g.errors[1])
      return T.judge({},"同分，跳過加犯規較多",{...clear,decided:true},{team:g.errors.map(n=>-n)});
    if(!g.coop) return T.judge({},"猜中總題數較少",clear,{team:g.pt});
    const lose=g.pt[0]<g.goal?T.roster.filter(i=>!T.S.bench?.includes(i)):[];
    if(lose.length) T.drink(lose,1,"默契挑戰差一點");
    T.end({...clear,lose});
  },
};
