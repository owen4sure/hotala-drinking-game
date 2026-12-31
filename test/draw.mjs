// 你畫我猜：四選一、每人畫一次、不洩題
import { near } from "../shared/games.js"; import { Table, freshState } from "../shared/engine.js"; import { DRAW } from "../shared/content.js";
let clock = 1e12; Date.now = () => clock; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗", m); } };
for (const [s, w, k] of [["珍珠奶茶", "珍珠奶茶", 2], [" 珍珠 奶茶！", "珍珠奶茶", 2], ["是珍珠奶茶", "珍珠奶茶", 2], ["奶茶", "珍珠奶茶", 1], ["珍珠", "珍珠奶茶", 1], ["紅茶", "珍珠奶茶", 0], ["貓", "貓", 2], ["黑貓", "貓", 1], ["狗", "貓", 0], ["  ", "貓", -1], ["貓狗鳥魚豬羊", "貓", 0], ["飛機火車汽車船珍珠奶茶", "珍珠奶茶", 0], ["KTV", "ktv", 2]]) ok(near(s, w) === k, `${s} 對 ${w} 應該是 ${k}，現在 ${near(s, w)}`);
for (const w of DRAW) ok(near(w, w) === 2, "題目自己猜不中 " + w);
const mk = (n = 4) => { const T = new Table(freshState("room")); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", "draw"); T.act("p0", "start"); return T; }, A = (T, p, a, x) => T.act(p, a, x, T.S.g.r), G = (T, p) => T.viewFor(p).g;
ok(!mk(2).S.game,"兩人不可開");
for(const n of [3,4,5,6,7,8,9,10,11,12]){
  const T=mk(n),g=T.S.g, artists=new Set();
  ok(!new Table(freshState("solo")).can("draw"),"禁練習");
  while(g.ph!=="end"){
    ok(g.ph==="draw" && g.due-clock===15000 && g.rooms.length===1 && g.rooms[0].ids.length===n,"時間及組數");
    ok(!G(T,"tv").word && !G(T,"tv").options && !G(T,"tv").rooms && !T.viewFor("tv").lq.length,"大螢幕不洩題");
    T.ink=g.rooms.map((r,group)=>({group,w:9,p:[1,1,100,100]}));
    for(const r of g.rooms) {
      ok(!artists.has(r.t)&&G(T,r.t).word===r.word,"畫家輪流");
      artists.add(r.t);
      const prev=g.due;A(T,r.t,"finished");A(T,r.t,"guess",0);
      ok(g.due===prev && !(r.t in g.v),"不可自猜或修改時間");
      for(const p of r.ids.filter(p=>p!==r.t)){
        const h=G(T,p),opts=h.options,ans=opts.indexOf(r.word);
        ok(!h.word && !h.rooms && !h.wrong && h.t===r.t && ans>=0 && new Set(opts).size===4,"猜者只看四選一");
        A(T,p,"guess",(ans+1)%4);
        A(T,p,"guess",ans);
        ok(!(p in g.v)&&G(T,p).lock===clock+3000,"猜錯鎖定");
      }
    }
    clock+=2999;
    for(const r of g.rooms) for(const p of r.ids.filter(p=>p!==r.t)) A(T,p,"guess",G(T,p).options.indexOf(r.word));
    ok(!Object.keys(g.v).length,"不足三秒不可猜");
    clock++;
    for(const r of g.rooms) for(const p of r.ids.filter(p=>p!==r.t)) A(T,p,"guess",G(T,p).options.indexOf(r.word));
    ok(g.ph==="recap" && !T.ink.length && g.recap.every(([p,w,n])=>n===g.rooms.find(r=>r.t===p).ids.length-1),"全猜中、清空畫布、畫家得分");
    ok(g.hits.every((p,j)=>g.gain[p]===1) && g.gain[g.t]===n-1,"補猜一分及畫家分");
    clock=g.due;T.pump();
  }
  ok(artists.size===n && T.ids.every(p=>+g.lose.includes(p)===T.P(p).sips),"輪完對帳");
  clock+=3500; T.pump();ok(T.S.game==="draw" && g.ph==="end","不能自動退桌");
}
{
  const T=mk(),g=T.S.g,r=g.rooms[0];
  T.ink=[{w:9,p:[30,30,40,40]}];
  for (const p of T.ids.filter(p=>p!==r.t)) A(T,p,"guess",G(T,p).options.indexOf(r.word));
  ok(g.ph==="recap" && g.sc[r.t]===3 && !g.recap[0][3],"點畫不歸零");
}
{
  const T=mk(),g=T.S.g;
  A(T,"p0","touch");T.drop(g.t,false,true);
  ok(g.ph==="end" && g.void && !G(T,"tv").rooms && T.S.players.every(p=>!p.sips&&!p.wins),"畫家離席不判旁人輸");
}
{
  const T=mk(),g=T.S.g,p=T.ids.find(i=>i!==g.t),q=G(T,p).options.indexOf(g.rooms[0].word),due=g.due;
  A(T,p,"guess",q);ok(!g.hits.length,"不能對白紙搶答");
  T.ink=[{p:[5,5],w:8}];
  for(const i of [1,2,3,0]){A(T,p,"guess",(q+i)%4);clock+=3000;}
  ok(g.due===due && !g.hits.length && g.wrong[p].length===3,"不縮時，不可掃四鍵");
}
{
  const T=mk(7),g=T.S.g,p=g.ids[6];
  T.drop(p,true,true);
  const seen=new Set();
  while(g.ph!=="end"){
    if(g.ph==="draw"){
      seen.add(g.t);T.ink=[{w:9,p:[12,10]}];
      for(const i of T.ids)if(i!==g.t)A(T,i,"guess",G(T,i).options.indexOf(g.rooms[0].word));
    }
    clock=g.due;T.pump();
  }
  ok(seen.size===6&&!seen.has(p)&&!g.rows.some(([i])=>i===p)&&T.P(p).sips===1&&g.lose.join()===p,"離席跳過排程與排名，只罰本人");
}
for (const word of DRAW) {
  const T=mk(3);T.draw=()=>word;T.begin("draw");const set=T.S.g.rooms[0].set;
  ok(new Set(set).size===4 && set.includes(word),"四個選項 "+word);
  for (const x of set) {T.draw=()=>x;T.begin("draw");ok(T.S.g.rooms[0].set.includes(word),"反向可出題 "+word);}
}
for(const n of [4,5,6]) for(const caught of [true,false]){
  const T=mk(n);T.begin("stroke");const g=T.S.g,f=g.fake,o=g.ids.filter(i=>i!==f);
  ok(G(T,f).cat===g.cat&&!G(T,"tv").cat&&!G(T,f).word&&!G(T,"tv").word&&!G(T,o[0]).fake,"冒牌只看類別，觀眾不能洩題");
  for(const p of g.ids){A(T,p,"seen");ok(!G(T,p).word && !G(T,p).cat && G(T,p).me==null,"蓋牌不再洩題");}
  ok(g.n===1,"畫圖圈數"); for(let i=0;i<g.n*n;i++){
    ok(g.due-clock===6000,"六秒一筆");
    A(T,g.t,"ink",[[0,9,20,10,50,40,80,70]]);
  }
  for(const [i,p] of o.entries()) A(T,p,"vote",caught?f:p===o[0]?o[1]:o[0]);
  ok(G(T,f).v[o[0]]===1 && !G(T,f).votes,"結算前隱藏票向");
  A(T,f,"vote",o[0]);
  ok(g.ph==="end" && T.P(f).sips===+caught && o.every((p,i)=>T.P(p).sips===+!caught&&T.P(p).wins===+caught)&&T.P(f).wins===+!caught,"輸的一方各一口");
}
{
  const T=mk(6);T.begin("stroke");const g=T.S.g;A(T,g.fake,"seen");T.drop(g.fake,false,true);
  ok(g.void && !g.lose.length && !g.word,"冒牌離席作廢");
}
console.log("畫家與一人一筆",bad);if(bad)process.exit(1);
{
  const T=mk(6); T.begin("stroke");const g=T.S.g;
  for(const p of g.ids.slice(1)) A(T,p,"seen");
  clock=g.due;T.pump();
  if(!g.void || g.word || g.lose.length)throw Error("有人還沒看題");
}
for(const votes of [1,2,3,4]) {
  const T=mk(6); T.begin("stroke");const g=T.S.g,f=g.fake,o=g.ids.filter(i=>i!==f);
  for(const p of g.ids) A(T,p,"seen");
  while(g.ph==="draw") A(T,g.t,"ink",[[0,9,20,10,50,40,80,70]]);
  if(G(T,f).word || G(T,"tv").word || G(T,"tv").cat || G(T,o[0]).word || G(T,o[0]).cat)throw Error("蓋牌後不可重看");
  for(let j=0;j<votes;j++) A(T,o[j],"vote",j<2?f:o[j-1]);
  clock=g.due;T.pump();
  if(votes<3 ? !g.void||g.lose.length : g.how!=="caught"||T.P(f).sips!==1)throw Error("有效票半數或相對多數");
  if(o.some(p=>T.P(p).sips))throw Error("漏投不罰");
}
for(const n of [2,3,7,8,10,12]) {
  const t=mk(n); if(t.can("stroke")) throw Error("人數 "+n);
}
for(const mode of ["tie","short","resume","expire"]){
  const t=mk(4);t.begin("stroke");const g=t.S.g;
  for(const i of g.ids) A(t,i,"seen");
  for(const i of g.ids) A(t,i,"ink",[[0,11,0,0,mode==="short"?5:200,0]]);
  if(mode==="short"){if(!g.void || g.lose.length)throw Error("全桌漏畫");continue;}
  const [a,b,c]=g.ids.filter(i=>i!==g.fake);
  A(t,a,"vote",g.fake);A(t,b,"vote",g.fake);
  if(mode==="tie"){
    A(t,c,"vote",a);A(t,g.fake,"vote",a);
    if(g.ph!=="vote" || g.runoff.length!==2 || g.c[a]!==2 || g.c[g.fake]!==2 || G(t,b).votes) throw Error("重投只亮票數");
    A(t,a,"vote",c);
    if(a in g.v)throw Error("不可投非平票者");
    A(t,a,"vote",g.fake);A(t,b,"vote",g.fake);A(t,c,"vote",a);A(t,g.fake,"vote",a);
    if(g.ph!=="end" || g.how!=="tie" || t.S.players.some(p=>p.sips||p.wins))throw Error("平票");
  }else{
    const due=g.due;
    t.lost(g.fake);
    if(!t.S.waitBack || A(t,c,"vote",a) || g.v[a]!==g.fake || g.v[b]!==g.fake)throw Error("斷線暫停");
    if(mode==="expire"){
      clock=t.dueAt();t.pump();if(!g.void || g.lose.length)throw Error("斷線逾時");
    }else{
      clock+=1000;t.addPlayer(g.fake);
      if(g.due!==due+1000)throw Error("暫停計時");
      A(t,c,"vote",g.fake);A(t,g.fake,"vote",a);
      if(g.how!=="caught"||!t.P(g.fake).sips)throw Error("重連計票");
    }
  }
}
{
  const t=mk(4),pack=items=>t.act("p0","pack",{kind:"draw",items});
  const list=["小豪","小可","小花",DRAW[0]];
  if(pack(list.slice(1)) || !pack(list))throw Error("題庫下限");
  t.begin("draw");const g=t.S.g;
  for(let i=0;i<4;i++){
    const r=g.rooms[0];
    if(r.set.some(w=>!list.includes(w)) || new Set(r.set).size!==4)throw Error("混庫");
    t.ink=[{w:0,h:3,p:[10,10]}];
    const [a,b,c]=g.ids.filter(p=>p!==r.t);
    const hit=p=>A(t,p,"guess",G(t,p).options.indexOf(r.word));
    hit(a);if(g.gain[r.t] || g.gain[a]!==5)throw Error("單人送分");
    hit(b);if(g.gain[r.t]!==2 || g.due!==clock+15000 || g.endAt!==g.due)throw Error("最後一人保留原倒數");
    hit(c);if(g.ph!=="recap" || g.gain[c]!==3 || g.gain[b]!==4)throw Error("首猜");
    if(i===3){g.sc={p0:12,p1:10,p2:8,p3:6};t.lost("p3");}
    clock=g.due;t.pump();
  }
  if(g.rows.length!==4 || g.lose.join()!=="p3" || t.P("p3").sips!==1)throw Error("斷線仍排名");
}
{
  const t=mk(6);
  let prev={};
  for(let n=0;n<300;n++){
    t.begin("stroke",prev);
    const g=t.S.g;
    if(g.ids[0]===prev.ids?.[0] || g.fake===prev.fake) throw Error("連續先畫或連續冒牌");
    for(const id of g.ids)A(t,id,"seen");
    for(const id of g.ids){
      if(G(t,id).hint!==(id===g.fake?g.cat:g.word) || G(t,"tv").hint || G(t,g.ids.find(x=>x!==id)).hint)throw Error("只留自己的提示");
      A(t,id,"ink",[[0,11,20,20,80,80]]);
    }
    prev=g;
  }
}
{
  const t=mk(5),g=t.S.g;
  while(g.ph!=="end"){
    const [a,b,c,d]=g.ids.filter(p=>p!==g.t),word=g.rooms[0].word;
    t.ink=[{h:0,w:11,p:[10,20]}];clock+=6000;
    A(t,a,"say",word);A(t,b,"say",word);A(t,c,"say",word);
    A(t,d,"say",G(t,d).options.find(x=>x!==word));clock+=3000;A(t,d,"say",word);
    if([a,b,c,d].map(p=>g.gain[p]).join()!=="5,4,3,1" || g.gain[g.t]!==4)throw Error("超過五秒仍按名次");
    clock=g.due;t.pump();
  }
  for(const [id,n] of g.rows)if(g.scores.reduce((sum,q)=>sum+q.gain[id],0)!==n)throw Error("逐題分數對帳");
}
