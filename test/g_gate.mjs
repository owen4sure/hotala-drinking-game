// 射龍門押注：判定、計分、舊動作、保密、電腦押法，再各跑 2000 局看喝酒率
// 用法 node test/g_gate.mjs [每組局數]
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { GAMES, ANTE } from "../shared/games.js";

const N=Number(process.argv[2]) || 2000;
let clock=1e12, seed=20261231;
Date.now=()=>clock;
const rnd=m=>{
  // xorshift，避免線性同餘低位有規律
  seed^=seed<<13; seed^=seed>>>17; seed^=seed<<5;
  return (seed>>>0)%m;
};
const table=(n,mode="room",bots=false)=>{
  const T=new Table(freshState(mode));
  T.rnd=rnd;
  for(let i=0;i<n;i++) T.addPlayer("p"+i,"八個字的玩家名"+i,[0,0],bots && i ? 1 : 0);
  T.S.host="p0"; T.act("p0","lob","gate"); assert(T.act("p0","start"));
  return T;
};
const act=(T,id,a,x)=>T.act(id,a,x,T.S.g.r);
const go=ms=>{ clock+=ms; };
const next=T=>{ clock=T.S.g.due; T.pump(); };
const gap=(g,id)=>g.gates[id][1]%13-g.gates[id][0]%13-1;

// 指定公牌，三種結果乘上 1 到 3 分，逐格核對
{
  const seen=new Set();
  for(const x of [0,1,2,3]) for(const [rank,out] of [[5,"in"],[2,"post"],[9,"post"],[0,"miss"],[12,"miss"]]){
    const T=table(2), g=T.S.g;
    g.gates={p0:[2,9],p1:[13+2,13+9]};
    T.rnd=m=>m===52?26+rank:rnd(m);
    act(T,"p0","stand",x); act(T,"p1","stand",0);
    assert.equal(g.ph,"flip"); assert.equal(g.outs.p0,out);
    const want=!x?-1:out==="in"?x:out==="post"?-2*x:-x;
    assert.equal(g.delta.p0,want,x+out); assert.equal(g.pt.p0,want); assert.equal(g.delta.p1,-ANTE);
    assert.equal(g.bet.p0,x); assert.equal(g.side.p0,x?"y":"n");
    seen.add(x+out);
  }
  assert.equal(seen.size,12);
}
// 舊格式照收，亂送不收也不丟錯；選了不能改
{
  for(const [a,x,want] of [["shoot",1,1],["shoot",2,2],["shoot",3,3],["fold",null,0],["fold",1,0],["stand","y",1],["stand","n",0],["stand",0,0],["stand",3,3]]){
    const T=table(3), g=T.S.g;
    act(T,"p0",a,x); assert.equal(g.v.p0,want,a+x);
    act(T,"p0","stand",want?0:3); assert.equal(g.v.p0,want,"鎖定");
  }
  const T=table(3), g=T.S.g;
  for(const [a,x] of [["shoot",0],["shoot",4],["shoot","y"],["shoot",null],["stand",4],["stand",-1],["stand",1.5],["stand","3"],["stand",null],["stand",{}],["stand",[1]],["bet",1]]){
    act(T,"p0",a,x); assert(!("p0" in g.v),a+JSON.stringify(x));
  }
  // 換版時正在玩的舊局，v 裡還是 y 和 n
  g.v={p0:"y",p1:"n"}; delete g.bet; act(T,"p2","stand",2);
  assert.equal(g.ph,"flip"); assert.deepEqual(g.bet,{p0:1,p1:0,p2:2});
}
// 翻牌前看不到別人的門、押分，也沒有門寬提示
{
  const T=table(4), g=T.S.g;
  act(T,"p1","stand",3);
  for(const id of ["p0","p2","tv"]){
    const v=T.viewFor(id).g;
    assert.equal(v.v.p1,1); assert.deepEqual(v.bet,{});
    for(const k of ["gates","plan","widths","outs","played"]) assert(!(k in v),k);
    assert.equal(v.c,null);
  }
  assert.equal(T.viewFor("p1").g.v.p1,3);
}
// 沒選的那輪也賠底注，不能靠拖時間躲掉；整局沒選排最後
{
  const T=table(3), g=T.S.g;
  for(let r=1;r<=3;r++){
    act(T,"p1","stand",0); if(r===1) act(T,"p2","stand",0);
    next(T); assert.equal(g.ph,"flip"); assert.equal(g.delta.p2,-1); next(T);
  }
  assert.equal(g.ph,"end"); assert.deepEqual(g.pt,{p0:-3,p1:-3,p2:-3}); assert.deepEqual(g.lose,["p0"]);
}
// 伺服器的寬限：倒數剛過、還在路上的選擇收得到
{
  const T=table(2); T.slack=900; const g=T.S.g;
  act(T,"p1","stand",0); clock=g.endAt+600; T.pump();
  assert.equal(g.ph,"bet"); act(T,"p0","stand",3);
  assert.equal(g.ph,"flip"); assert.equal(g.bet.p0,3);
}
// 電腦：門越寬平均押越多，窄門多半不射，但每種門寬都不只一種押法
{
  const seen={};
  for(let i=0;i<400;i++){
    const T=table(9), g=T.S.g;
    for(const id of g.ids){
      const [a,x,ms]=GAMES.gate.bot(T,g,id);
      assert(a==="stand" && [0,1,2,3].includes(x) && ms>=800);
      (seen[gap(g,id)] ||= []).push(x);
    }
  }
  const mean=l=>l.reduce((a,b)=>a+b,0)/l.length, avg=[3,4,5,6,7,8,9].map(k=>mean(seen[k]));
  for(const k in seen) assert(new Set(seen[k]).size>1,"門寬 "+k+" 每次都一樣");
  assert(avg[0]<.4 && avg[1]<.4 && avg[2]>.8 && avg[4]>1.6 && avg[5]>2.5,String(avg));
  console.log("電腦各門寬平均押分",[3,4,5,6,7,8,9].map((k,i)=>k+"格 "+avg[i].toFixed(2)).join("、"));
}

// 畫面：用假的節點把真的元件畫出來，核對字、按鈕和按下的反應
{
  const noop=()=>{}, ctx=new Proxy({measureText:()=>({width:30})},{get:(o,k)=>o[k]||(()=>ctx),set:()=>true});
  class Node {
    constructor(tag,data){ this.localName=tag; this.nodeType=tag?1:3; this.data=data; this.childNodes=[]; this.attributes=[]; this.at={}; this.on={}; this.parentNode=null;
      this.style={setProperty:noop,removeProperty:noop}; this.dataset={}; this.classList={contains:k=>k==="no3d",add:noop,remove:noop,toggle:noop}; this.width=0; this.height=0; this.onclick=null; this.disabled=false; }
    get firstChild(){ return this.childNodes[0]||null; }
    get nextSibling(){ const l=this.parentNode?.childNodes; return l?.[l.indexOf(this)+1]||null; }
    getContext(){ return ctx; } getBoundingClientRect(){ return {width:360,height:640,top:0,left:0,bottom:640}; }
    setAttribute(k,v){ this.at[k]=String(v); } removeAttribute(k){ delete this.at[k]; } getAttribute(k){ return this.at[k]??null; }
    querySelector(){ return null; } querySelectorAll(){ return []; } focus(){}
    addEventListener(k,f){ this.on[k]=f; } removeEventListener(k){ delete this.on[k]; }
    appendChild(x){ return this.insertBefore(x,null); }
    insertBefore(x,ref){ x.remove(); const i=ref?this.childNodes.indexOf(ref):-1; i<0?this.childNodes.push(x):this.childNodes.splice(i,0,x); x.parentNode=this; return x; }
    removeChild(x){ this.childNodes=this.childNodes.filter(y=>y!==x); x.parentNode=null; }
    remove(){ this.parentNode?.removeChild(this); }
    get text(){ return this.nodeType===3?String(this.data):this.childNodes.map(x=>x.text).join(""); }
    all(f){ return [...(f(this)?[this]:[]),...this.childNodes.flatMap(x=>x.all(f))]; }
    get cls(){ return this.className || this.class || this.at.class || ""; }
  }
  const make=t=>new Node(t);
  const real={setTimeout,setInterval};
  Object.assign(globalThis,{window:globalThis,getComputedStyle:()=>({getPropertyValue:()=>""}),devicePixelRatio:1,Path2D:class{constructor(){return ctx;}},
    document:{getElementById:make,body:make("body"),documentElement:make("html"),createElement:make,createElementNS:(_,t)=>make(t),createTextNode:t=>new Node(null,t),addEventListener:noop,querySelector:()=>null},
    location:{search:"",hash:"",hostname:"localhost",pathname:"/"},innerWidth:360,innerHeight:640,matchMedia:()=>({matches:false,addEventListener:noop}),
    requestAnimationFrame:noop,cancelAnimationFrame:noop,addEventListener:noop,removeEventListener:noop,localStorage:{getItem:k=>k==="ht.mute"?"1":null,setItem:noop},
    sessionStorage:{getItem:()=>null,removeItem:noop},ResizeObserver:class{observe(){}disconnect(){}},Image:class{},setTimeout:noop,setInterval:noop});
  const {h,render}=await import("../vendor/preact.js");
  const {VIEW,RoundSummary}=await import("../js/play.js");
  const sent=[], root=make("div");
  const draw=(T,me,V=VIEW.gate)=>{
    const S=T.viewFor(me), P=i=>S.players.find(p=>p.id===i), raw=i=>P(i)?.name, screen=me==="tv";
    const c={S,g:S.g,me,P,raw,nm:i=>i===me?"你":raw(i),names:a=>a.map(raw).join("、"),ids:T.ids,duo:T.ids,pic:()=>"",pose:()=>"",boss:me==="p0",local:false,act:(a,x)=>sent.push([a,x]),
      sheet:noop,stage:{},quiet:()=>true,flush:noop,sipBusy:()=>false,sess:{me,S,mode:S.mode,screen,now:()=>clock,on:()=>noop,send:noop}};
    render(h(V,V===RoundSummary?{c}:c),root); return root.text;
  };
  const buttons=()=>root.all(x=>x.localName==="button");
  const T=table(4), g=T.S.g;
  const rig=()=>{ g.gates={p0:[2,9],p1:[15,22],p2:[3,8],p3:[5,12]}; T.rnd=m=>m===52?26+5:rnd(m); }; // 公牌是 6：前三人射進，第四人撞柱
  rig();
  let t=draw(T,"p0");
  assert.deepEqual(buttons().map(b=>b.text),["不射 −1","押 1 分","押 2 分","押 3 分"]);
  assert.doesNotMatch(t,/格|勝率|機率|建議|%/);
  // 還沒等到裁判，按下去自己那顆先亮
  buttons()[3].on.click.call(buttons()[3],{type:"click"});
  await Promise.resolve(); await new Promise(r=>setImmediate(r));
  assert.deepEqual(sent,[["stand",3]]);
  assert.equal(buttons()[3].at["aria-pressed"],"true"); assert.match(root.text,/押 3 分/); assert(!buttons()[3].disabled);
  act(T,"p0","stand",3); t=draw(T,"p0");
  assert.match(t,/押 3 分，等 3 人/); assert(buttons().every(b=>b.disabled));
  act(T,"p1","stand",0); act(T,"p2","stand",2); act(T,"p3","stand",3);
  assert.equal(g.ph,"flip"); t=draw(T,"p0");
  assert.match(t,/射進 \+3 分/); assert.match(t,/不射 −1/); assert.match(t,/射進 \+2/); assert.match(t,/撞柱 −6/);
  assert.match(draw(T,"p3"),/撞柱 −6 分/);
  assert.match(t,/八個字的玩家名3/);
  assert.match(draw(T,"tv"),/翻到 6.*撞柱 −6/s);
  for(let r=2;r<=3;r++){
    next(T); rig(); for(const id of g.ids) act(T,id,"stand",1);
    t=draw(T,"p0");
  }
  assert.match(t,/總分最低 −10 分/);
  next(T); assert.equal(g.ph,"end"); assert.deepEqual(g.lose,["p3"]);
  for(const V of [VIEW.gate,RoundSummary]) for(const me of ["p0","p3","tv"]){
    t=draw(T,me,V); assert.match(t,/喝一口/,me); assert.match(t,/三輪最低 −10 分/,me);
    assert.match(t,/八個字的玩家名3/,me);
  }
  render(null,root); Object.assign(globalThis,real);
  console.log("PASS 按鈕、按下先亮、三種結果、誰喝幾分");
}

const plan={
  reader:w=>w>=8?3:w===7?2:w>=5?1:0,
  random:()=>rnd(4),
  never:()=>0,
  one:()=>1,
  max:()=>3,
};
// who 一人用指定押法，其餘都用 rest
function play(n,who,rest){
  const T=table(n), g=T.S.g;
  for(let r=0;r<3;r++){
    const w=Object.fromEntries(g.ids.map(id=>[id,gap(g,id)]));
    for(const id of g.ids) act(T,id,"stand",plan[id==="p0"?who:rest](w[id]));
    assert.equal(g.ph,"flip"); next(T);
  }
  assert.equal(g.ph,"end");
  const low=Math.min(...Object.values(g.pt)), last=g.ids.filter(i=>g.pt[i]===low);
  assert.deepEqual(g.lose.slice().sort(),last.length===n?[]:last.sort());
  return {one:last.length===1, all:last.length===n, me:g.lose.includes("p0"), share:g.lose.length/n, pt:g.pt.p0};
}
const pct=x=>(100*x).toFixed(1)+"%";
const run=(n,who,rest)=>{
  const s={one:0,all:0,me:0,share:0,pt:0};
  for(let i=0;i<N;i++){ const r=play(n,who,rest); for(const k in s) s[k]+=Number(r[k])/N; }
  return s;
};
const report={};
for(const n of [2,4,10]){
  const R=report[n]={};
  for(const rest of ["random","reader"]) for(const who of ["reader","random","never","one","max"]) {
    const s=R[who+"/"+rest]=run(n,who,rest);
    console.log(`${n} 人　p0 ${who}，其他人 ${rest}：p0 喝酒 ${pct(s.me)}，每人平均 ${pct(s.share)}，最低只有一人 ${pct(s.one)}，全桌同分 ${pct(s.all)}，p0 平均 ${s.pt.toFixed(2)} 分`);
  }
  // 會看牌要比亂選安全
  assert(R["reader/random"].me<R["random/random"].me,n+" 人看牌沒有比較安全");
}
console.log("PASS 射龍門押注，每組 "+N+" 局");
