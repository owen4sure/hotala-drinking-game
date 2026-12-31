// 身分與進度只送本人，手勢留在伺服器。
export const ROLE = { thief:["賊"], guest:["客人"] };
export const GOAL = 5, FULL = 5;
const clock = (T,s) => ({endAt:T.now()+s*1000,due:T.now()+s*1000,raw:true});
const thiefOf = g => g.ids.find(i=>g.card0[i]==="thief");
export const sneak = {
  n:"誰偷喝", f:"party", min:3, keep:3, phones:1, mins:1,
  d:"抬頭看大家的手，抓偷喝的賊",
  lead:3, how:["都按住，賊隔兩秒鬆手按回共五次", "偷不完或獨得最高票，賊喝", "賊逃走才罰猜錯，漏投也喝一口"],
  start(T) {
    const ids=T.ids, thief=T.pick(ids);
    return {ph:"night",ids,goal:GOAL,mid0:[],card0:Object.fromEntries(ids.map(i=>[i,i===thief?"thief":"guest"])),
      taps:{},wine:FULL,held:false,drops:[],peek:true,...clock(T,3)};
  },
  need:(T,g)=>g.ph==="vote"?g.ids.filter(i=>T.active(i)):null,
  hide(g,id,T) {
    if(g.peek) g.me=g.card0[id]||null;
    if(!g.peek && g.card0[id]==="thief") g.progress=FULL-g.wine;
    delete g.taps; delete g.card0; delete g.mid0; delete g.held; delete g.drops; delete g.release;
  },
  act(T,g,p,a,x) {
    if(!g.ids.includes(p)) return;
    if(g.ph==="vote" && a==="vote" && p!==x && g.ids.includes(x) && !(p in g.v)) {
      g.v[p]=x;
    }
    if(g.ph!=="night" || !g.wine || T.now()>=g.endAt+T.tail(g) || !["hold","lift","cancel"].includes(a)) return;
    const last=g.taps[p];
    if(a==="hold" && !g.held) g.taps[p]=T.now()||1;
    else if(!last) g.taps[p]=1;
    if(p!==thiefOf(g)) return;
    if(a==="lift" && g.held && !g.peek) g.release=true;
    if(a==="cancel") delete g.release;
    g.held=a==="hold";
    if(g.held && g.release && g.wine>0){
      delete g.release;
      // 從上一次按回起算，連點不能累積時間。
      if(g.dropAt!=null && T.now()<Math.max(g.dropAt,last||0)+2000) return;
      g.wine--;
      g.dropAt=T.now();
      if(!g.wine) g.due=g.endAt=T.now()+1000;
    }
  },
  open(T,g) {
    const thief=thiefOf(g), ids=g.ids.filter(i=>T.active(i));
    if(!ids.includes(thief)||ids.length<3) return this.gone(T,g,thief);
    if(g.ph==="night"){
      // 看牌和按住共用同一輪，倒數跨界仍接受原手指。
      if(g.peek) {
        Object.assign(g,{peek:false,since:T.now(),...clock(T,15)});
        return;
      }
      if(g.endAt>T.now()) {g.due=g.endAt;return;}
      if(!g.wine) return T.go({ph:"vote",v:{},suspect:[],...clock(T,10)});
      if(T.S.idleUntil) return T.closeRound();
    }
    const c={};
    const seated=g.ids.filter(i=>!T.S.bench?.includes(i));
    for(const i of Object.values(g.v)) if(seated.includes(i)) c[i]=(c[i]||0)+1;
    const max=Math.max(0,...Object.values(c)), hit=seated.filter(i=>c[i]===max);
    const short=g.wine>0, caught=short || hit.length===1 && hit[0]===thief;
    const valid=short||Object.keys(g.v).length>ids.length/2;
    const how=!valid?"none":caught?"caught":"escape";
    if(!short&&!Object.keys(g.v).length) g.nap=ids;
    const lose=!valid?[]:g.ids.filter(i=>T.active(i)||i in g.v).filter(i=>i===thief?caught||!g.v[i]:!short&&(!g.v[i]||!caught&&g.v[i]!==thief));
    const win=!valid?[]:ids.filter(i=>!lose.includes(i)&&g.taps[i]&&(i===thief||g.v[i]===thief));
    if(lose.length) T.drink(lose,1,caught?short?"沒偷喝夠":"偷喝被抓":"抓錯人");
    T.win(win);
    delete g.taps; delete g.held; delete g.release; delete g.drops;
    T.end({how,c,hit,short,lose,win,card:g.card0,votes:{...g.v},endAt:0});
  },
  gone(T,g,id) {
    if(id===thiefOf(g)||T.ids.length<3) {
      delete g.nap; delete g.held; delete g.release; delete g.drops; delete g.taps;
      T.end({how:"none",card:g.card0,c:{},hit:[],lose:[],win:[],left:true,void:"left"});
    }
  },
  bk:(g,id)=>g.ph==="night"?[g.peek,g.taps[id],g.held,g.wine].join():g.ph,
  bot(T,g,id){
    if(g.ph==="night"){
      if(!g.taps[id]) return ["hold",null,400+T.rnd(1200)];
      if(!g.peek && id===thiefOf(g)) return g.held?["lift",null,Math.max(0,(g.dropAt||0)+2000-T.now())+350+T.rnd(700)]:["hold",null,120+T.rnd(300)];
    }
    if(g.ph==="vote"&&!(id in g.v)) return ["vote",T.pick(g.ids.filter(i=>i!==id)),1200+T.rnd(3500)];
  },
  tick(T,g){this.open(T,g);},
};
