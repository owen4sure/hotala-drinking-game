// SHOTS=檔名跑矩陣後，nice node test/bug1-dom.mjs 檔名
import fs from "node:fs";
import {registerHooks} from "node:module";
import {Table,freshState} from "../shared/engine.js";
const noop=()=>{}, blank=()=>"", ctx=new Proxy({measureText:()=>({width:30})},{get:(o,k)=>o[k]||(()=>ctx)});
function el(tag){
  return {localName:tag,dataset:{},hasAttribute:()=>false,nodeType:tag?1:3,style:{setProperty:noop,removeProperty:noop},childNodes:[],attributes:[],
    classList:{contains:k=>k==="no3d",add:noop,remove:noop,toggle:noop},
    get clientWidth(){return globalThis.innerWidth;},get clientHeight(){return globalThis.innerHeight;},getBoundingClientRect:()=>({width:innerWidth,height:innerHeight,top:0,left:0}),
    addEventListener:noop,removeEventListener:noop,getContext:()=>ctx,setAttribute:noop,removeAttribute:noop,
    getAttribute:()=>null,querySelector:()=>null,querySelectorAll:()=>[],focus:noop,
    appendChild(x){this.insertBefore(x);},insertBefore(x){this.childNodes.push(x);x.parentNode=this;},removeChild(x){x.parentNode=null;},remove:noop};
}
Object.assign(globalThis,{window:globalThis,getComputedStyle:()=>({getPropertyValue:blank}),devicePixelRatio:1,Path2D:class{constructor(){return ctx;}},document:{getElementById:el,...el("document"),body:el("body"),documentElement:el("html"),
  createElement:el,createElementNS:(_,tag)=>el(tag),createTextNode:t=>({...el(),data:t})},
  location:{search:"",hash:"",hostname:"localhost",pathname:"/"},innerWidth:375,innerHeight:553,
  matchMedia:q=>({get matches(){return q.includes("portrait")?innerWidth<innerHeight:q.includes("reduced-motion")},addEventListener:noop,removeEventListener:noop}),
  requestAnimationFrame:noop,cancelAnimationFrame:noop,addEventListener:noop,removeEventListener:noop,
  localStorage:{getItem:k=>k==="ht.mute"?"1":null,setItem:noop},sessionStorage:{getItem:()=>null,removeItem:noop},
  ResizeObserver:class{observe(){}disconnect(){}},Image:class{},setTimeout:noop,setInterval:noop});
const oldRoot=process.env.OLD_ROOT;
const base=oldRoot?oldRoot+"/":"../";
const {h,render}=await import(base+"vendor/preact.js");
const {VIEW,views}=await import(base+"js/play.js");
if(!oldRoot){
  await import("../js/arcade.js");
  await views();
}
registerHooks({resolve:(s,c,next)=>s==="cloudflare:workers"?{url:"data:text/javascript,export class DurableObject{}",shortCircuit:true}:next(s,c)});
const {Room}=await import("../worker/index.js");
const errors={},seen=new Set();
let n=0,total=0;
function draw(S,me,screen,variant){
  const g=S.g,k=S.game,P=i=>S.players.find(p=>p.id===i),raw=i=>P(i)?.name||"離席的人",ids=S.players.filter(p=>p.on).map(p=>p.id);
  const c={S,g,me,P,raw,nm:raw,names:a=>(a||[]).map(raw).join("、"),ids,duo:ids,pic:blank,tub:blank,pose:blank,actor:blank,full:blank,
    boss:me===S.host,local:S.mode==="local",act:noop,cur:()=>c,sheet:noop,stage:{},quiet:()=>true,flush:noop,sipBusy:()=>false,
    sess:{me,S,mode:S.mode,screen,now:()=>g.since+3100,on:()=>noop,send:noop}};
  const root=el("div");
  total++;
  try{
    render(h(VIEW[k],c),root);
    if(k==="chain"&&g.ph==="end"&&!screen&&!root.childNodes.length)throw Error("結算空白");
    render(null,root);
    n++;
    seen.add(k+"/"+g.ph);
  }
  catch(e){
    const key=[k,g.ph,e.message,e.stack.split("\n")[1]?.trim()].join(" ");
    if(!errors[key])console.log("FAIL",variant,key);
    errors[key]=(errors[key]||0)+1;
  }
}
// 沒有矩陣檔時，只重播四人交卷、翻本、投票和結算。
function chainStates(){
  let clock=1e12;Date.now=()=>clock;
  const T=new Table(freshState("room")),list=[];
  for(let i=0;i<4;i++) T.addPlayer("p"+i,"玩家"+i,[0,0]);
  T.act("p0","lob","chain");T.act("p0","start");
  const g=T.S.g;
  for(let j=0;j<15;j++){
    list.push(structuredClone(T.S));
    if(g.ph==="end"&&g.lose.length)return list;
    const r=g.r;
    for(const i of T.ids){
      if(g.ph==="poll")T.act(i,"funny",[i===g.ids[0]?1:0,0],r);
      else if(g.ph==="pick")T.act(i,"pick",T.ids.find(p=>p!==g.hero&&p!==g.by),r);
      else if(g.ph==="draw")T.act(i,"ink",[[0,9,20,20,300,300]],r);
      else T.act(i,"text","甲",r);
      if(r!==g.r)break;
    }
    if(g.r===r){clock=g.due;T.pump();}
  }
  throw Error("未到結算");
}
const samples=process.argv[2]?Object.values(JSON.parse(fs.readFileSync(process.argv[2]))):chainStates();
if(process.env.END_PHASES){
  const {endings}=await import("./endings.mjs");
  const added=new Set();
  for(const k of ["dodge","race2","tug","timer"]){
    const T=new Table(freshState("local"));
    for(let i=0;i<4;i++)T.addPlayer("p"+i,"玩家"+i,[0,0]);
    T.act("p0","lob",k);
    T.act("p0","start");
    samples.push(structuredClone(T.S));
  }
  endings(undefined,T=>{
    const {game,g,mode}=T.S,key=[game,g.ph,mode,g.early||0,!!g.A].join("/");
    if(!added.has(key)){
      added.add(key);
      samples.push(structuredClone(T.S));
    }
  });
}
for(const S of samples){
  if(oldRoot&&S.game!=="chain")continue;
  const T=new Table(S),g=T.S.g;
  if(g.early&&!g.timeout)continue;
  Date.now=()=>g.since+3100;
  for(const [w,h] of [[375,553],[390,760],[844,390],[360,640]]){
    innerWidth=w;innerHeight=h;
    for(const id of T.local?[g.t||T.S.host]:[...T.here,"tv","late"]){
      if(oldRoot){
        const v=JSON.parse(Room.prototype.state.call({T},id,0,{},true,true)).S;
        draw(v,id,!T.on(id),"舊頁面");
        continue;
      }
      const v=JSON.parse(JSON.stringify(T.viewFor(id)));
      draw(v,id,!T.on(id),"正常");
      if(id!==T.S.host||T.local)continue;
      const old=structuredClone(v);
      for(const key of ["needTouch","bookNos","choice","album","scores","pages","departed","rdy","eased","early","party","talkVersion"])delete old.g[key];
      if(v.game==="chain"&&v.g.ph==="end"){
        delete old.g.sum;
        const partial=structuredClone(v);
        delete partial.g.sum;
        draw(partial,id,false,"僅缺摘要");
      }
      draw(old,id,false,"舊欄位");
      for(const event of ["離席","重連"]){
        const U=new Table(structuredClone(S)),p=U.ids.at(-1);
        if(event==="離席")U.drop(p,false,true);
        else{U.lost(id);U.addPlayer(id,"回來");}
        if(U.S.g&&!U.S.g.early)draw(U.viewFor(id),id,false,event);
      }
    }
  }
}
if(process.argv[3])for(const row of JSON.parse(fs.readFileSync(process.argv[3]))){
  if(oldRoot&&row.k!=="chain")continue;
  Date.now=()=>row.now;
  for(const [w,h] of [[375,553],[844,390]]){
    innerWidth=w;innerHeight=h;
    for(const [i,v] of row.views.entries()){
      if((oldRoot?i>=4:i<4)||v.g.early)continue;
      draw(v,"p"+i,false,"混桌");
    }
  }
}
// 舊頁面缺少逐題、逐人分數，仍要看得到揭曉與下一局。
if(!process.argv[2]&&!oldRoot){
  let clock=1e12;
  Date.now=()=>clock;
  for(const k of ["draw","sheep","bowl","spy","stroke","fib","gate","tug"]){
    const T=new Table(freshState("room"));
    for(let i=0;i<(k==="tug"?2:4);i++)T.addPlayer("p"+i,"玩家"+i,[0,0]);
    T.act("p0","lob",k);T.act("p0","start");
    const g=T.S.g;
    function partial(id,field){
      const v=T.viewFor(id);
      delete v.g[field];
      draw(v,id,false,"缺 "+field);
    }
    if(k!=="bowl"){
      const U=new Table(structuredClone(T.S));
      if(k==="tug")U.drop("p1",false,true);
      else U.closeRound();
      const v=U.viewFor("tv");
      delete v.g.early;
      draw(v,"tv",true,"舊版簡表");
    }
    if(k==="draw"){
      T.ink=[{w:9,p:[10,20,50,60]}];
      const p=T.next(g.t);
      T.act(p,"guess",T.viewFor(p).g.options.indexOf(g.rooms[0].word),g.r);
      partial(g.t,"gain");
      partial(p,"gain");
      clock=g.due;T.pump();
      if(g.ph!=="recap")throw Error("未到畫圖回顧");
      partial(p,"gain");
    }else if(k==="sheep"){
      for(const id of T.ids)T.act(id,"serve",0,g.r);
      for(const id of T.ids)T.act(id,"eat",null,g.r);
      if(g.ph!=="show")throw Error("未到揭曉");
      partial("p0","points");
    }else if(k==="bowl"){
      for(const id of T.ids)T.act(id,"keep",0,g.r);
      if(g.ph!=="end")throw Error("未到比點");
      partial("p0","points");
    }
  }
}
console.log({n,total,phases:seen.size,games:new Set([...seen].map(x=>x.split("/")[0])).size});
console.log([...seen].join(" "));
process.exit(n===total?0:1);
