import { text } from "./content.js";
import { common, clock, key, REVEAL, order } from "./quip.js";
// 手機送來的畫：[[顏色, 粗細, x, y, x, y…], …]，座標 0 到 1000。粗細 0 只有一個點，是倒色
export const INK_MAX = 2600;
export const sketch = x => { if (!Array.isArray(x) || !x.length || x.length > 300) return null; let n = 0; const o = []; for (const s of x) { if (!Array.isArray(s) || s.length < 4 || s.length % 2 || (n += s.length) > INK_MAX) return null; const v = s.map(z => Math.round(+z)); if (!v.every(Number.isFinite)) return null; o.push([Math.max(0, Math.min(12, v[0])), v[1] === 0 && v.length === 4 ? 0 : Math.max(1, Math.min(44, v[1])), ...v.slice(2).map(z => Math.max(0, Math.min(1000, z)))]); } return o; };
export const BOARDS = 6, PIC = 3, TXT = 4;
const stores=[
  "只賣昨天早餐的店","幫貓洗頭的沙龍","賣空氣的夜市攤","只剪瀏海的理髮廳",
  "幫人排隊的公司","專修破音的歌唱班","開在山頂的潛水店","只收襪子的洗衣店",
  "讓人補眠的健身房","半夜才開的早午餐","替狗拍證件照的相館","專賣麵包邊的烘焙坊",
  "幫人想藉口的事務所","只有白飯的熱炒店","收留落單筷子的旅館","靠猜拳打折的超市",
  "幫仙人掌按摩的店","賣冷笑話的冰店","只送樓下的快遞","讓客人自己找路的旅行社",
  "替蚊子取名的診所","會跟你搶唱的歌廳","借你勇氣的當鋪","只賣最後一顆的水餃攤"
];
export const sign = {
  ...common,judged:true,n:"掛招牌",f:"party",min:3,max:10,mins:1,clip:1,cv:1,
  d:"誰的店名最好笑？一人一票。",
  how:["掛店名，投別人一票", "票票都算，最高票都能點人", "被點或沒交都只喝一口"],
  start(T){
    return {ph:"make",ids:T.ids,q:T.draw("store",stores),...clock(T,15)};
  },
  need(T,g){
    if(g.ph==="name") return g.top.filter(i=>T.active(i));
    return T.ids.filter(i=>T.active(i)&&(g.ph==="make"||g.cards.some(c=>c.ids.includes(i))&&g.cards.some(c=>c.ids.some(p=>T.active(p))&&!c.ids.includes(i))));
  },
  hide(g,id,T){
    if(g.picks){g.choice=g.picks[id]; delete g.picks;}
    if(!g.cards) return;
    if(g.ph==="vote") {
      g.cards=(g.orders[id]||g.orders.tv).map(i=>({t:g.cards[i].t,own:g.cards[i].ids.includes(id),...(!g.cards[i].ids.some(p=>T.active(p))&&{away:true})}));
      delete g.orders;
    } else g.cards=g.cards.map(c=>({t:c.t,own:c.ids.includes(id)}));
  },
  act(T,g,p,a,x){
    if(p in g.v) return;
    if(g.ph==="make" && a==="text" && typeof x==="string" && key(text(x,12))) g.v[p]=text(x,12);
    if(g.ph==="vote" && a==="vote" && Number.isInteger(x) && this.need(T,g).includes(p)){
      const c=g.cards[g.orders[p][x]];
      if(c && !c.ids.includes(p)&&c.ids.some(i=>T.active(i))) g.v[p]=x;
    }
    if(g.ph==="name" && a==="name" && g.top.includes(p) && p!==x && T.ids.includes(x) && T.active(x)) g.v[p]=x;
  },
  open(T,g){
    if(g.ph==="make"){
      g.cards=[]; g.orders={};
      const entries=T.roster.filter(p=>g.v[p]&&!T.S.bench?.includes(p));
      if(!entries.length){T.closeRound(); g.void="idle"; return;}
      for(const i of entries){
        const c=g.cards.find(z=>key(z.t)===key(g.v[i]));
        if(c) c.ids.push(i); else g.cards.push({t:g.v[i],ids:[i]});
      }
      for(const i of [...g.ids,"tv"]) g.orders[i]=T.shuf(g.cards.map((_,k)=>k));
      T.go({ph:"vote",v:{},...clock(T,12)});
      if(this.need(T,g).length) return;
    }
    if(g.ph==="vote"){
      const fan=T.crowd?.(g.cards.length), picked=fan>=0?g.cards[g.orders.tv[fan]]:null;
      const choice=i=>g.cards[g.orders[i][g.v[i]]];
      const voters=g.ids.filter(i=>!T.S.bench?.includes(i)&&choice(i));
      g.picks=Object.fromEntries(voters.map(i=>[i,choice(i).t]));
      g.tab=T.roster.map(id=>{
        const own=g.cards.find(c=>c.ids.includes(id));
        const n=!own?-1:!T.active(id)?0:voters.filter(p=>choice(p)===own).length+Number(own===picked);
        return {id,n};
      }).sort((a,b)=>b.n-a.n);
      g.top=g.tab.filter(z=>z.n>0&&z.n===g.tab[0].n).map(z=>z.id);
      g.winning=g.cards.filter(c=>c.ids.some(i=>g.top.includes(i))).map(c=>c.t);
      delete g.orders;
      g.v={};
      if(g.top.length) return T.go({ph:"name",...clock(T,10)});
    }
    const missing=g.tab.filter(z=>z.n<0).map(z=>z.id);
    const lose=[...new Set([...missing,...Object.values(g.v)])], why="沒交招牌或被指定";
    T.judge({},why,{why,named:g.v,v:{}},{hitLosers:lose,hitWinners:g.top});
  },
};
export { REVEAL, order };
// 百格座標的折線和橢圓，出筆時才加手抖。
const oval = (x, y, a, b = a) => {
  const p = [];
  for (let i = 0; i <= 24; i++) {
    const t = i * Math.PI / 12;
    p.push(x + a * Math.cos(t), y + b * Math.sin(t));
  }
  return p;
};
const box = (x,y,w,h) => [x,y,x+w,y,x+w,y+h,x,y+h,x,y];
const art = {
  珍珠奶茶: [[22,29,31,88,69,88,78,29,22,29],[46,27,59,9,66,10,54,28],[26,44,75,44],...[[41,76],[53,67],[62,78],[36,58],[63,54]].map(([x,y])=>oval(x,y,3))],
  酒瓶: [box(42,9,16,7),[43,16,43,32,32,45,32,89,68,89,68,45,57,32,57,16],box(32,52,36,24),oval(50,64,7)],
  紅綠燈: [box(32,10,36,72),oval(50,23,8),oval(50,46,8),oval(50,69,8),[50,83,50,94]],
  眼鏡: [oval(28,55,18),oval(72,55,18),[46,52,50,48,54,52],[10,55,19,27,26,25],[90,55,81,27,73,25]],
  相機: [box(10,33,80,47),[33,32,39,20,61,20,67,32],oval(51,56,18),oval(51,56,12),box(73,39,10,6)],
  洗衣機: [box(20,9,60,82),[20,29,80,29],oval(50,58,23),oval(50,58,17),oval(68,19,4),[26,18,42,18]],
  冰箱: [box(24,8,52,84),[25,40,76,40],[33,20,33,32],[33,48,33,67]],
  微波爐: [box(9,26,82,48),box(16,34,48,32),oval(78,41,6),oval(78,59,6),[28,55,39,43],[36,57,49,44]],
  骰子: [box(19,19,62,62),oval(33,33,4),oval(67,33,4),oval(50,50,4),oval(33,67,4),oval(67,67,4)],
  甜甜圈: [oval(50,50,37,32),oval(50,50,13,11),[25,40,31,35],[46,26,52,29],[69,35,75,40],[66,66,62,71],[32,61,37,67]],
  荷包蛋: [[11,56,18,38,30,33,38,20,56,17,71,27,73,40,89,54,86,72,68,81,52,78,34,84,17,74,11,56],oval(50,50,18)],
  冰棒: [[29,69,29,31,34,18,42,12,58,12,68,21,71,30,71,69,29,69],[44,70,44,88,50,92,56,88,56,70],[41,29,41,55],[58,29,58,55]],
  冰淇淋: [[23,45,50,91,77,45,23,45],[23,45,22,32,30,18,43,11,59,12,73,22,78,33,77,45],[32,46,56,76],[41,46,63,66],[68,46,44,77],[54,46,37,64]],
  糖葫蘆: [[50,7,50,93],oval(50,21,11),oval(50,44,11),oval(50,67,11)],
  棒棒糖: [oval(50,37,28),[50,65,50,92],[50,37,55,33,61,39,56,47,43,49,34,39,37,26,52,20,68,28,71,45]],
  披薩: [[13,24,50,90,87,24,70,16,50,12,29,16,13,24],[19,34,35,26,52,24,67,27,81,34],oval(38,40,6),oval(62,41,6),oval(49,61,6)],
  薯條: [[20,43,33,86,67,86,80,43,63,51,37,51,20,43],...[25,37,49,61,73].map((x,i)=>[x-3,45,x-5,16+i%2*10,x+3,16+i%2*10,x+4,46])],
  漢堡: [[12,44,16,31,29,21,48,17,68,20,84,31,88,44,12,44],[13,46,27,55,42,46,58,54,72,46,86,54],box(12,56,76,10),[14,67,22,81,77,81,86,67],[30,31,34,30],[49,25,53,27],[64,32,67,31]],
  生日蛋糕: [box(15,44,70,38),[16,54,26,62,38,54,51,62,65,54,75,62,84,54],...[32,50,68].flatMap(x=>[box(x-3,28,6,16),oval(x,19,3,6)])],
  紅蘿蔔: [[20,86,39,29,53,23,68,32,73,47,20,86],[53,23,50,9,61,21,74,9,69,27,89,25,73,40],[36,41,47,48],[31,55,40,61]],
  香菇: [[12,53,16,36,30,20,51,14,72,22,86,39,88,53,12,53],[40,53,35,82,50,87,65,82,60,53],oval(34,37,6),oval(53,27,5),oval(69,41,6)],
  葡萄: [[48,24,55,9,72,10],[50,23,33,21,24,9,40,10,50,23],...[[29,35],[50,35],[71,35],[39,54],[61,54],[50,74]].map(([x,y])=>oval(x,y,10))],
  西瓜: [[9,36,91,36,86,57,71,72,50,79,29,73,15,57,9,36],[18,37,24,54,35,65,51,70,67,64,78,51,82,37],[34,45,36,50],[50,53,50,58],[65,46,63,51]],
  平底鍋: [oval(38,60,29),oval(38,60,23),[55,36,85,10,92,17,65,46]],
  叉子: [[31,12,31,41,44,49,44,89,56,89,56,49,69,41,69,12],[43,12,43,38],[56,12,56,38]],
  湯匙: [oval(50,31,19,23),[45,54,45,90,55,90,55,54]],
  雨傘: [[10,47,17,31,34,19,50,16,69,21,83,32,90,47,70,40,50,47,30,40,10,47],[50,10,50,80,44,88,34,87,30,79],[30,40,37,24,50,16,62,26,70,40]],
  皇冠: [[12,27,32,46,50,13,68,46,88,27,76,79,24,79,12,27],[22,66,78,66],oval(50,50,6)],
  帳篷: [[8,81,50,21,92,81,8,81],[32,81,50,48,69,81],[43,11,56,31],[57,11,43,31]],
  金字塔: [[8,78,45,15,92,78,8,78],[45,15,64,78],[30,42,54,42],[20,60,59,60],oval(79,21,9)],
  鉛筆: [[12,87,19,66,73,12,87,26,33,80,12,87],[19,66,33,80],[66,20,79,33],[26,73,73,27]],
  仙人掌: [[42,90,42,67,19,67,14,60,14,36,26,36,26,54,42,54,42,17,49,10,57,17,57,43,72,43,72,25,85,25,85,51,79,56,57,56,57,90],[26,90,73,90]],
  熱氣球: [oval(50,34,30,26),oval(50,34,12,26),[26,51,40,75],[74,51,60,75],box(39,75,22,14)],
  雪人: [oval(50,66,26,22),oval(50,27,18),oval(44,23,2),oval(56,23,2),[49,30,63,33,49,34],[26,59,9,43],[75,58,92,43],oval(50,61,2),oval(50,73,2)],
  聖誕樹: [[50,8,27,34,38,34,19,55,32,55,11,77,89,77,68,55,81,55,62,34,73,34,50,8],box(43,77,14,14)],
  機器人: [box(27,22,46,30),oval(39,36,4),oval(61,36,4),[50,22,50,11],oval(50,9,3),box(30,53,40,27),[30,58,14,69],[70,58,87,69],[38,80,38,92],[62,80,62,92]],
};
export const subjects = Object.keys(art);
export function doodle(word, random = Math.random) {
  return art[word].map((path, i) => {
    const line = [i ? 1 : 0, 17];
    const dot = z => Math.round(z * 10 + random() * 10 - 5);
    for (let j = 0; j < path.length; j += 2) {
      const x = path[j], y = path[j+1], dx = path[j-2] - x, dy = path[j-1] - y;
      if (j) for (let n = Math.ceil(Math.hypot(dx,dy)/6), k = n-1; k > 0; k--)
        line.push(dot(x+dx*k/n), dot(y+dy*k/n));
      line.push(dot(x), dot(y));
    }
    return line;
  });
}
