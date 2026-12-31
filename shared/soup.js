import { SOUP } from "./content.js";
import { common, clock } from "./quip.js";
export const TIME=90, ANS=["是","不是","沒關係"];
function asker(g,T){
  const guests=T.ids.filter(i=>i!==g.t);
  return guests.includes(g.asker)?g.asker:T.next(g.t,guests);
}
export const soup={
  ...common, phones:false, passMax:4, n:"海龜湯", f:"wit", min:3, mins:2, clip:1, cv:1,
  d:"故事只講一半，真相藏在哪一句？",
  how:["輪流問是非題，湯主回答", "湯主認定破案就輸，否則猜方輸", "輸的一方每人喝一口"],
  invalid(T,g){ return T.ids.length<3 || !T.active(g.t); },
  start(T,prev){
    const t=prev.t&&T.active(prev.t)?T.next(prev.t,T.ids):T.pick(T.ids);
    const [ti,f,bt,...H]=T.draw("soup",SOUP);
    return {ph:T.local?"ready":"ask",t,ti,f,bt,H,tips:[],answers:[],asked:[],asker:T.next(t,T.ids),n:0,...clock(T,TIME),...(T.local?{due:0,endAt:0}:{})};
  },
  hide(g,id,T){
    delete g.H;
    if(id!==g.t || g.ph!=="ask") delete g.bt;
    g.asker=asker(g,T);
  },
  act(T,g,p,a,x){
    if(p!==g.t) return;
    if(g.ph==="ready") { if(a==="start") T.go({ph:"ask",...clock(T,TIME)}); return; }
    if(g.ph==="who"){
      if(a==="back") T.go({ph:"ask"});
      if(a==="winner"&&g.n&&x!==p&&T.ids.includes(x)){
        T.drink([g.t],1,"猜中湯主喝");
        T.end({lose:[g.t],ok:true,solver:x,H:[]});
      }
      return;
    }
    if(g.ph!=="ask") return;
    if(a==="asker"&&x!==p&&T.ids.includes(x)) T.go({asker:x});
    if(a==="ans"&&Number.isInteger(x)&&ANS[x]){
      const last=ANS[x], who=asker(g,T);
      T.go({last,n:g.n+1,answers:[...(g.answers||[]),last].slice(-3),
        asked:[...(g.asked||[]),who].slice(-3),asker:T.next(who,T.ids.filter(i=>i!==g.t))});
    }
    if(a==="hint"&&g.tips.length<g.H.length) T.go({tips:[...g.tips,g.H[g.tips.length]]});
    if(a==="solved"&&g.n) T.go({ph:"who"});
  },
  tick(T,g){
    // 確認中也沿用問答期限，給提示或選提問者都不算問答。
    if(!g.n){
      T.S.idleUntil=T.now()+1;
      return T.closeRound();
    }
    // 湯主已經按了猜中，只差點名，拖到時間到還是湯主喝。
    if(g.ph==="who"){
      T.drink([g.t],1,"猜中湯主喝");
      return T.end({lose:[g.t],ok:true,H:[]});
    }
    const lose=T.ids.filter(i=>i!==g.t);
    T.drink(lose,1,"時間到沒破案");
    T.end({lose,ok:false,H:[]});
  },
};
