// 以訛傳訛：用真的裁判和畫面類別走完整局。加參數 show（可再加人數、skip）會列出每個階段手機上的字和按鈕
import assert from "node:assert/strict";
import {Table,freshState} from "../shared/engine.js";
import {GAMES} from "../shared/games.js";
globalThis.innerWidth=375;globalThis.innerHeight=553;
const SHOW=process.argv[2]==="show";
const jobs=[], noop=()=>{}, blank=()=>"", ctx=new Proxy({measureText:()=>({width:30})},{get:(o,k)=>o[k]||(()=>ctx)});
function el(tag){
  return {localName:tag,dataset:{},hasAttribute:()=>false,nodeType:tag?1:3,style:{setProperty:noop,removeProperty:noop},childNodes:[],attributes:[],attrs:{},
    classList:{contains:k=>k==="no3d",add:noop,remove:noop,toggle:noop},
    get clientWidth(){return innerWidth;},get clientHeight(){return innerHeight;},getBoundingClientRect:()=>({width:innerWidth,height:innerHeight,top:0,left:0}),
    addEventListener(k,f){(this.on||={})[k]=f;},removeEventListener:noop,getContext:()=>ctx,setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},
    getAttribute:()=>null,querySelector:()=>null,querySelectorAll:()=>[],focus:noop,
    appendChild(x){this.insertBefore(x);},
    insertBefore(x,b){if(x.parentNode)x.parentNode.removeChild(x);const i=b?this.childNodes.indexOf(b):-1;i<0?this.childNodes.push(x):this.childNodes.splice(i,0,x);x.parentNode=this;},
    removeChild(x){const i=this.childNodes.indexOf(x);if(i>=0)this.childNodes.splice(i,1);x.parentNode=null;},remove(){this.parentNode?.removeChild(this);}};
}
Object.assign(globalThis,{window:globalThis,getComputedStyle:()=>({getPropertyValue:blank}),devicePixelRatio:1,Path2D:class{constructor(){return ctx;}},document:{getElementById:el,...el("document"),body:el("body"),documentElement:el("html"),
  createElement:el,createElementNS:(_,tag)=>el(tag),createTextNode:t=>({...el(),data:t})},
  location:{search:"",hash:"",hostname:"localhost",pathname:"/"},innerWidth:375,innerHeight:553,
  matchMedia:q=>({get matches(){return q.includes("portrait")?innerWidth<innerHeight:q.includes("reduced-motion")},addEventListener:noop,removeEventListener:noop}),
  requestAnimationFrame:noop,cancelAnimationFrame:noop,addEventListener:noop,removeEventListener:noop,
  localStorage:{getItem:k=>k==="ht.mute"?"1":null,setItem:noop},sessionStorage:{getItem:()=>null,removeItem:noop,setItem:noop},
  ResizeObserver:class{observe(){}disconnect(){}},Image:class{},setTimeout:(f,ms=0)=>jobs.push([f,ms]),clearTimeout:noop,setInterval:noop});
const {h,render}=await import("../vendor/preact.js");
const {VIEW,views}=await import("../js/play.js");
await import("../js/arcade.js");
await views();

let clock=1e12; Date.now=()=>clock;
const NAMES=["阿明","小美","老闆","小林","阿吉","大頭","妞妞","胖虎","靜香","小夫"];
function table(n) {
  const T=new Table(freshState("room"));
  for(let i=0;i<n;i++) T.addPlayer("p"+i,NAMES[i],[0,0]);
  T.S.host="p0"; T.act("p0","lob","chain"); T.act("p0","start");
  assert.equal(T.S.game,"chain");
  return T;
}
// 把畫面攤平：按鈕用【】，不能按的用〔〕，輸入框用＿，畫用🖼
function screen(T,id,root=el("div"),hear=new Set()) {
  const S=JSON.parse(JSON.stringify(T.viewFor(id))), g=S.g, sent=[];
  const P=i=>S.players.find(p=>p.id===i), raw=i=>P(i)?.name||"離席的人", ids=S.players.filter(p=>p.on).map(p=>p.id);
  const c={S,g,me:id,P,raw,nm:raw,names:a=>(a||[]).map(raw).join("、"),ids,duo:ids,pic:blank,tub:blank,pose:blank,actor:blank,full:blank,
    boss:id===S.host,local:false,story:true,act:(a,x)=>{sent.push([a,x]);},cur:()=>c,sheet:noop,stage:{},quiet:()=>true,flush:noop,sipBusy:()=>false,
    sess:{me:id,S,mode:S.mode,screen:id==="tv",now:()=>clock,
      on:(k,f)=>{hear.add(f);return ()=>hear.delete(f);},
      // 跟伺服器一樣：電視要不到本子
      send:m=>{const b=m.t==="book"&&id!=="tv"&&GAMES.chain.book(T.S.g,m.r,m.i);if(b)for(const f of [...hear])f(JSON.parse(JSON.stringify(b)));}}};
  render(h(VIEW.chain,c),root);
  return {...read(root),sent,g,root,hear};
}
// 讓效果和重畫跑完，等於手機上的下一瞬間
async function settle(root) {
  for(let i=0;i<4;i++) {
    await Promise.resolve();await Promise.resolve();
    for(const [f,ms] of jobs.splice(0)) if(ms<=100) f();
  }
  await Promise.resolve();
  return read(root);
}
const click=x=>{assert(x&&x.attrs.disabled===undefined,"按不到");x.on.Click.call(x,{type:"Click",currentTarget:x});};
function read(root) {
  const nodes=[], text=x=>x.nodeType===3?String(x.data):x.childNodes.map(text).join("");
  const flat=x=>{
    if(x.nodeType===3) return x.data;
    nodes.push(x);
    if(x.localName==="canvas") return "🖼";
    if(x.localName==="input"&&x.type!=="radio") return "＿"+(x.placeholder||x.attrs.placeholder||"")+"＿";
    if(x.localName==="option") return "";
    const t=x.childNodes.map(flat).join("");
    if(x.localName==="button") return x.attrs.disabled!==undefined?"〔"+t+"〕":"【"+t+"】";
    return ["div","p","h2","section","li","small","footer","strong"].includes(x.localName)?"\n"+t+"\n":t;
  };
  const s=flat(root).split("\n").map(x=>x.trim()).filter(Boolean).join("\n");
  const find=(tag,cls)=>nodes.filter(x=>x.localName===tag&&(!cls||String(x.className||x.attrs.class||"").split(" ").includes(cls)));
  return {s,text,find};
}
const show=(t,s)=>SHOW&&console.log("\n── "+t+" ──\n"+s);
const PIC=[[0,9,100,100,400,400]];
const LINES=["恐龍在刷牙","阿嬤騎豬","老闆追公車","貓在唱歌","馬桶爆炸","蝦子跳舞","鬼在排隊","豬在相親","警察溜冰","和尚燙頭髮"];
// 接力到底，skip 的人全程白卷
function relay(T,skip=[],peek=noop) {
  const g=T.S.g;
  while(["write","draw","guess"].includes(g.ph)) {
    const r=g.r; peek(T,g);
    for(const p of g.ids) {
      if(g.r!==r) break;
      if(skip.includes(p)) continue;
      const v=T.viewFor(p).g;
      T.act(p,v.ph==="draw"?"ink":"text",v.ph==="draw"?PIC:LINES[+p.slice(1)]+(g.i||""),r);
    }
    if(g.r===r){clock=g.due;T.pump();}
  }
  assert.equal(g.ph,"show");
}
const pass=T=>{clock=T.S.g.due;T.pump();};
const toPoll=T=>{while(T.S.g.ph==="show") pass(T);assert.equal(T.S.g.ph,"poll");};

if(!SHOW) {
  for(const n of [4,5,8,10]) for(const skip of [[],["p2"]]) {
    const T=table(n), g=T.S.g, tag=n+"人"+(skip.length?"白卷":"");
    relay(T,skip);
    // 每支手機和電視都從翻本一路開著
    const open=Object.fromEntries([...g.ids,"tv"].map(p=>[p,screen(T,p)]));
    const look=async p=>{const o=open[p],v=screen(T,p,o.root,o.hear);open[p]=v;return {...v,...await settle(o.root)};};
    // 翻本：一格一格掀，最後一格還留得下時間看
    const wait=(g.due-clock)/1000, cells=(await look("p0")).find("section");
    const at=cells.map(x=>parseFloat(x.style.cssText.match(/animation-delay:([\d.]+)s/)[1]));
    assert.equal(at.length,g.books[g.b].length-1);
    at.forEach((t,i)=>assert(t>(at[i-1]??0),tag+"同時掀開"));
    assert(wait-at.at(-1)-.35>=1.2,tag+"最後一格來不及看");
    while(g.ph==="show"){for(const p in open) await look(p);pass(T);}

    // 投票：點格子只打開，按「投這格」才送
    const me=g.ids.find(p=>!skip.includes(p)), k=g.order.find(i=>![0,1].some(j=>g.books[i][j][0]===me));
    let v=await look(me);
    assert(!v.s.includes("讀圖中"),tag+"圖沒出來");assert(!v.s.includes("放大"));
    const row=v.g.ballot.findIndex(([i])=>i===k), cell=(v,r,j)=>v.find("section")[r].childNodes[0].childNodes[j].childNodes[0];
    for(const j of [0,1]) {
      v=await look(me);click(cell(v,row,j));let z=await settle(v.root);
      assert.equal(v.sent.length,0,tag+"一碰就送出");
      const page=z.find("aside","zoomPage")[0], s=read(page).s;
      assert(s.includes("【投這格】")&&s.includes("【返回】"));assert(j?s.includes("🖼"):s.includes(g.books[k][0][1]));
      if(!j) click(z.find("button").find(x=>z.text(x)==="返回")); else click(z.find("button").find(x=>z.text(x)==="投這格"));
      z=await settle(v.root);assert(!z.find("aside").length);
      assert.deepEqual(v.sent,j?[["funny",[k,1]]]:[]);
    }
    // 自己那格看得到、投不了；電視不能按
    const own=v.g.ballot.findIndex(([,l])=>l.some(x=>!x[1]));
    v=await look(me);click(cell(v,own,v.g.ballot[own][1].findIndex(x=>!x[1])));
    let z=await settle(v.root);assert(z.find("aside").length&&!z.s.includes("投這格"));
    click(z.find("button").find(x=>z.text(x)==="返回"));await settle(v.root);
    assert(!(await look("tv")).s.includes("【"));
    // 投完：寫明投了什麼，只剩看圖
    T.act(me,"funny",[k,1],g.r);v=await look(me);
    assert(v.s.startsWith("已投 "+(k+1)+" 號本"));
    click(cell(v,row,1));z=await settle(v.root);assert(!z.s.includes("投這格"));
    click(z.find("button").find(x=>z.text(x)==="返回"));await settle(v.root);
    for(const p of g.ids) if(g.ph==="poll"&&p!==g.books[k][1][0]) T.act(p,"funny",[k,1],g.r);
    if(g.ph==="poll") pass(T);
    const by=g.by, hero=g.hero, name=p=>T.P(p).name, topic=g.topic;

    if(!skip.length) {
      assert.equal(g.ph,"pick");
      assert(!GAMES.chain.book(g,g.r,(g.winning+1)%n),"點名時只給贏的那本");
      assert(GAMES.chain.book(g,g.r,g.winning).pages.every(([a])=>!a),"點名時不洩漏作者");
      for(const p of [...g.ids,"tv"]) {
        v=await look(p);
        // 出題人只有八秒，按鈕要排在圖前面，矮手機才不用捲
        assert(p===by?v.s.startsWith("點誰喝一口")&&v.s.lastIndexOf("】")<v.s.indexOf("最歪，贏了"):v.s.startsWith(name(hero)+"最歪，贏了"),tag+v.s);assert(v.s.includes(name(by)+"出題「"+topic+"」"));
        assert.equal(v.find("div","winCell").length,1,tag+p+"沒看到最歪的圖");
        assert(v.s.includes(p===by?"點誰喝一口":"等"+name(by)+"點名"));
        assert.equal(v.find("button").length,p===by?n-2:0);
      }
      // 剛重新整理的手機也補得到圖
      const fresh=screen(T,g.ids[0]);assert.equal((await settle(fresh.root)).find("div","winCell").length,1);
      v=await look(by);const b=v.find("button")[0];click(b);
      assert.equal(v.sent[0][0],"pick");T.act(by,...v.sent[0],g.r);
    }
    assert.equal(g.ph,"end");
    const loser=g.lose[0];assert.equal(g.lose.length,1);
    for(const p of [...g.ids,"tv"]) {
      v=await look(p);const L=v.s.split("\n");
      assert.equal(L[0],"各喝一口");assert(L[1].startsWith(name(loser)),tag+L[1]);
      if(skip.length) assert(L[1].endsWith("交白卷")&&!v.s.includes("沒點人"));
      else assert.equal(L[2],name(by)+"點"+name(loser)+"喝");
      assert(v.s.includes(name(hero)+"最歪，贏了"));
      assert.equal(v.find("div","winCell").length,1,tag+p+"結算沒看到最歪的圖");
      assert(!/(^|\D)0票/.test(v.find("p","cellCount").map(v.text).join()),"零票的格子還在");
      assert.equal(v.find("p","cellCount").length,1);
      if(p!=="tv") {
        const shown=v.find("li").filter(x=>x.attrs.hidden===undefined);
        assert.equal(shown.length,1);assert(v.text(shown[0]).startsWith((k+1)+" 號本"),"沒翻到贏的那本");
      }
    }
    assert.equal(T.P(loser).sips,1);assert.equal(T.P(hero).wins,1);
  }
  // 出題人沒點、沒人投票、點名時散桌，都要說得通
  for(const how of ["不點","沒票","散桌"]) {
    const T=table(4), g=T.S.g;relay(T);toPoll(T);
    if(how!=="沒票") for(const p of g.ids) T.act(p,"funny",[0,g.books[0][1][0]===p?0:1],g.r);
    if(how==="散桌") T.drop(g.ids.find(p=>p!==g.by&&p!==g.hero),true,true); else pass(T);
    assert.equal(g.ph,"end");assert(!g.lose.length);
    const s=(await settle(screen(T,"p0").root)).s;
    if(how==="不點") assert(s.includes("這局免喝\n"+T.P(g.by).name+"沒點人"));
    if(how==="沒票") assert(s.includes("沒收到票")&&!s.includes("最歪"));
    if(how==="散桌") assert(!s.includes("贏了")&&!s.includes("沒點人"),s);
  }
  console.log("PASS 以訛傳訛：四到十人、白卷、逐格掀開、先看再投、點名與結算都看得到最歪的圖");
} else {
  const T=table(+process.argv[3]||5), g=T.S.g, t0=clock;
  relay(T,process.argv[4]?["p2"]:[],(T,g)=>{
    if(g.i<3){show("第"+(g.i+1)+"棒 阿明",screen(T,"p0").s);if(g.i===1){T.act("p0","ink",PIC,g.r);show("交完 阿明",screen(T,"p0").s);show("電視",screen(T,"tv").s);}}
  });
  console.log("接力結束",(clock-t0)/1000,"秒"); show("翻本",screen(T,"p0").s); toPoll(T);
  console.log("翻本結束",(clock-t0)/1000,"秒"); show("投票前",screen(T,"p0").s);
  const b=g.order.find(i=>g.books[i][1][0]!=="p0"&&g.books[i][0][0]!=="p0");
  T.act("p0","funny",[b,1],g.r); show("投票後",screen(T,"p0").s); show("投票 電視",screen(T,"tv").s);
  for(const p of g.ids) if(g.ph==="poll"&&p!==g.books[b][1][0]) T.act(p,"funny",[b,1],g.r);
  if(g.ph==="poll") pass(T);
  if(g.ph==="pick") {show("點名 出題人",screen(T,g.by).s);show("點名 旁人",screen(T,g.ids.find(p=>p!==g.by&&p!==g.hero)).s);show("點名 最歪",screen(T,g.hero).s);
    T.act(g.by,"pick",g.ids.find(p=>p!==g.by&&p!==g.hero),g.r);}
  show("結算 喝的人",screen(T,g.lose[0]).s); show("結算 最歪",screen(T,g.hero).s); show("結算 電視",screen(T,"tv").s);
}
