import { QUIP, text } from "./content.js";
export const LEN = 20, T0 = 700, STEP = 260, REVEAL = n => T0 + n * STEP + 420, SHOWN = n => REVEAL(n) + 3900;
// 較舊的手機仍會匯入配對和開票工具
export function pairs(o) {
  if (o.length <= 5) return o.map((p, i) => [p, o[(i + 1) % o.length]]);
  const L = []; for (let i = 0; i + 1 < o.length; i += 2) L.push([o[i], o[i + 1]]); if (o.length % 2) L.push([o.at(-1), o[0]]); return L;
}
export function score(d) {
  const n = d.p.map((_, i) => Object.values(d.v).filter(x => x === i).length);
  const all = n.reduce((a, b) => a + b, 0), win = n[0] === n[1] ? -1 : +(n[1] > n[0]);
  return { n, win, full: !d.one && all > 1 && n[win] === all, pt: n.map(x => all ? Math.round(x / all * 100) : 0) };
}
// 開票順序：兩邊輪流開，最多票的那邊最後一張才翻，懸念留到最後
export function order(v, n) { const L = Array.from({ length: n }, (_, k) => Object.keys(v).filter(i => v[i] === k)).sort((a, b) => a.length - b.length), o = []; for (let i = 0; L.some(x => x.length); i++) { const x = L[i % n]; if (x.length > (x === L[n - 1] && L.slice(0, -1).some(y => y.length) ? 1 : 0)) o.push(x.shift()); } return o; }
export const clock = (T,len) => {
  const due = T.now() + len * 1000;
  return { len, due, endAt:due, talkVersion:1 };
};
export const common = {
  tableTalk:true, ballot:true, phones:true, lead:3,
  invalid(T) { return T.ids.length < this.min; },
  tick(T,g) { this.open(T,g); },
};
export const key = x => x.normalize("NFKC").toLowerCase().replace(/[\s\p{P}]/gu,"");
export function result(T, points, why, patch={}, spareTie=false) {
  const tab=Object.entries(points).map(([id,n])=>({id,n})).sort((a,b)=>b.n-a.n);
  const idle=tab.filter(b=>b.n<0).map(b=>b.id);
  T.judge(points,why,{...patch,v:{},tab,why},{idle,spareTie});
}
// 一桌只配一次，最後的單數併在末組。
function duels(ids) {
  // 小桌若分兩組，每人只有兩個選項，太容易被迫互投。
  if(ids.length<=5) return [ids];
  const out=[];
  for(let i=0;i<ids.length-1;i+=2) out.push(ids.slice(i,ids.length-i===3?i+3:i+2));
  return out;
}
// 一句只列一張票，開票後再把結果分給所有作者。
export function quipCards(d) {
  const groups=new Map();
  d.a.forEach((t,i)=>{
    if(!t) return;
    const k=key(t);
    if(!groups.has(k)) groups.set(k,{t,rows:[]});
    groups.get(k).rows.push(i);
  });
  return [...groups.values()];
}
// 觀眾照大螢幕順序投，作者票匣移除自己那句後再對回原下標。
function ballot(d,id){
  return quipCards(d).map((c,x)=>({...c,x})).filter(c=>!c.rows.includes(d.p.indexOf(id)));
}
function tally(g){
  // 兩邊都用原票查，先扣其中一張會漏掉另一張。
  const picks=new Map();
  for(const d of g.D) {
    d.cards=quipCards(d);
    for(const [id,x] of Object.entries(d.v)) {
      if(id==="fans") continue;
      if(!picks.has(id)) picks.set(id,new Set());
      for(const i of d.cards[x].rows) picks.get(id).add(d.p[i]);
    }
  }
  for(const d of g.D) {
    const counts=d.cards.map(()=>0);
    for(const [id,x] of Object.entries(d.v)){
      if(id!=="fans" && d.cards[x].rows.some(i=>picks.get(d.p[i])?.has(id))) g.mutual=true;
      else counts[x]++;
    }
    const n=d.p.map(()=>0), total=counts.reduce((a,b)=>a+b,0);
    d.cards.forEach((c,x)=>c.rows.forEach(i=>n[i]=counts[x]));
    const miss=d.p.filter((p,i)=>!d.a[i]);
    const low=Math.min(...counts), high=Math.max(...counts);
    const lose=miss.length?miss:low===high?[]:d.p.filter((p,i)=>n[i]===low);
    const top=high>0 && high>low?d.p.filter((p,i)=>n[i]===high):[];
    const pt=n.map(x=>total?Math.round(x/total*100):0);
    Object.assign(d,{n,pt,lose,top,win:top.length===1?d.p.indexOf(top[0]):-1});
    delete d.cards;
  }
}
export const quip = {
  ...common, n:"神回覆", f:"party", min:4, mins:1, clip:1, cv:1,
  d:"每人寫一句，投給別人最好笑的。",
  how:["填空後投別人，互捧不算", "同組最高票贏，撞句合併", "缺答或同組票最少喝一口"],
  start(T) {
    const D=duels(T.shuf(T.ids)).map(p=>({p,q:T.draw("quip",QUIP),a:p.map(()=>""),v:{}}));
    return {ph:"write",ids:T.ids,D,i:0,...clock(T,15)};
  },
  need(T,g) {
    if(g.ph==="write") return T.ids;
    if(g.ph==="vote") return g.D.length===1?T.ids:T.ids.filter(p=>!g.D[g.i].p.includes(p));
    return [];
  },
  veil:g=>g.ph==="vote",
  hide(g,id,T) {
    const D=g.D,d=D[g.i];
    delete g.D; g.nd=D.length;
    if(g.ph==="write"){
      g.mine=D.map((z,i)=>({d:i,q:z.q,a:z.a[z.p.indexOf(id)]})).filter(z=>z.a!==undefined);
      return;
    }
    g.q=d.q; g.own=d.p.indexOf(id);
    if(g.ph==="show"){
      g.box=d.a;
      g.reveal={p:d.p,n:d.n,lose:d.lose,top:d.top};
      g.pick=quipCards(d)[d.v[id]]?.rows[0];
    } else {
      if(id in g.v) g.wait=this.need(T,T.S.g).filter(p=>!(p in g.v));
      if(D.length===1) g.own=-1;
      g.box=(D.length===1?ballot(d,id):quipCards(d)).map(c=>c.t);
    }
  },
  act(T,g,p,a,x) {
    if(g.ph==="write" && a==="text" && Array.isArray(x) && Number.isInteger(x[0])){
      const d=g.D[x[0]], k=d?d.p.indexOf(p):-1, t=typeof x[1]==="string"?text(x[1],LEN):"";
      if(k<0 || d.a[k] || !key(t)) return;
      d.a[k]=t;
      g.v[p]=1;
    }
    if(g.ph==="vote" && a==="vote" && this.need(T,g).includes(p) && Number.isInteger(x)&&ballot(g.D[g.i],p)[x]) g.v[p]=x;
  },
  open(T,g) {
    if(g.ph==="write" && !g.D.some(d=>d.a.some(Boolean))){
      T.closeRound();
      g.void="idle";
      return;
    }
    if(g.ph==="vote"){
      const d=g.D[g.i],fan=T.crowd?.(quipCards(d).length);
      d.v=Object.fromEntries(Object.entries(g.v).map(([p,x])=>[p,ballot(d,p)[x].x]));
      if(fan>=0) d.v.fans=fan;
      g.i++;
    }
    if(g.ph!=="show"){
      while(g.i<g.D.length){
        const d=g.D[g.i];
        if(quipCards(d).length>=2)
          return T.go({ph:"vote",v:{},vn:g.D.length===1?T.ids.length:T.ids.length-d.p.length,...clock(T,5)});
        g.i++;
      }
      tally(g);
      g.i=0;
    } else g.i++;
    if(g.i<g.D.length) return T.go({ph:"show",v:{},...clock(T,3)});
    const D=g.D, lose=D.flatMap(d=>d.lose);
    const tab=D.flatMap(d=>d.p.map((id,i)=>({id,n:d.a[i]?d.n[i]:-1})));
    const won=D.flatMap(d=>d.top);
    if(won.length) T.win(won);
    if(lose.length) T.drink(lose,1,"同題票少或沒寫");
    T.end({D:D.map(d=>({...d,v:{}})),tab,lose,v:{},why:"同題票少或沒寫"});
  },
};
