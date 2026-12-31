// 打蟑螂：一局從頭走到尾，列出手機上的字，核對三種拍擊回饋和結果頁。
// 用法：node test/f_roach.mjs [看]，加「看」只列畫面不驗收。
import assert from "node:assert/strict";
const show=process.argv[2]==="看", say=(...a)=>{ if(show) console.log(...a); };
const noop=()=>{};
let clock=1.8e12;
Date.now=()=>clock;
Object.defineProperty(globalThis,"performance",{value:{now:()=>clock},configurable:true});

// ── 畫布只記填色、描邊和字 ──
function canvas(log) {
  let m=[1,0,0,1,0,0]; const stack=[];
  const mul=(a,b,c,d,e,f)=>{const [A,B,C,D,E,F]=m; m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F];};
  const at=(x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
  const o={globalAlpha:1,getTransform:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),measureText:s=>({width:[...String(s)].length*16}),
    save(){stack.push(m);},restore(){m=stack.pop()||m;},translate(x,y){mul(1,0,0,1,x,y);},scale(x,y){mul(x,0,0,y,0,0);},
    rotate(r){const c=Math.cos(r),s=Math.sin(r);mul(c,s,-s,c,0,0);},
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),
    fillText(s){log?.text.push(String(s));},
    fillRect(x,y,w,h){log?.rect.push({c:this.fillStyle,x,y,w,h});},
    ellipse(x,y,a,b){if(a===32&&b===17) log?.cat.push(at(0,0));},
    drawImage(c,x,y,w,h){if(c.W===90&&c.H===60) log?.bug.push(at(x+w/2,y+h/2));}};
  return new Proxy(o,{get:(q,k)=>k in q?q[k]:noop});
}
class Node {
  constructor(tag,data){ this.localName=tag; this.nodeType=tag?1:3; this.data=data; this.childNodes=[]; this.attributes=[]; this.at={}; this.on={}; this.parentNode=null;
    this.style={setProperty:noop,removeProperty:noop}; this.dataset={}; this.classList={contains:k=>k==="no3d",add:noop,remove:noop,toggle:noop}; this.onclick=null; this.disabled=false; }
  get firstChild(){ return this.childNodes[0]||null; }
  get nextSibling(){ const l=this.parentNode?.childNodes; return l?.[l.indexOf(this)+1]||null; }
  getContext(){ return canvas(); }
  setAttribute(k,v){ this.at[k]=String(v); } removeAttribute(k){ delete this.at[k]; } getAttribute(k){ return this.at[k]??null; }
  querySelector(){ return null; } querySelectorAll(){ return []; } focus(){}
  addEventListener(k,f){ this.on[k]=f; } removeEventListener(k){ delete this.on[k]; }
  appendChild(x){ return this.insertBefore(x,null); }
  insertBefore(x,ref){ x.remove(); const i=ref?this.childNodes.indexOf(ref):-1; i<0?this.childNodes.push(x):this.childNodes.splice(i,0,x); x.parentNode=this; return x; }
  removeChild(x){ this.childNodes=this.childNodes.filter(y=>y!==x); x.parentNode=null; }
  remove(){ this.parentNode?.removeChild(this); }
  get text(){ return this.nodeType===3?String(this.data):this.childNodes.map(x=>x.text).join(["div","ul","li","p","h2","section"].includes(this.localName)?" ":""); }
  all(f){ return [...(f(this)?[this]:[]),...this.childNodes.flatMap(x=>x.all(f))]; }
}
const make=t=>new Node(t), keep={getItem:k=>k==="ht.mute"?"1":null,setItem:noop,removeItem:noop};
Object.assign(globalThis,{window:globalThis,innerWidth:390,innerHeight:750,devicePixelRatio:1,Path2D:class{},Image:class{},
  document:{hidden:true,getElementById:make,body:make("body"),documentElement:make("html"),createElement:make,createElementNS:(_,t)=>make(t),createTextNode:t=>new Node(null,t),addEventListener:noop,removeEventListener:noop,querySelector:()=>null},
  location:{search:"",hash:"",hostname:"localhost",pathname:"/"},matchMedia:()=>({matches:false,addEventListener:noop}),getComputedStyle:()=>({getPropertyValue:()=>""}),
  requestAnimationFrame:noop,cancelAnimationFrame:noop,addEventListener:noop,removeEventListener:noop,localStorage:keep,sessionStorage:keep,ResizeObserver:class{observe(){}disconnect(){}}});
const {roach}=await import("../js/arcade.js"), {FX,Feedback,rng}=await import("../js/fx.js");
const play=await import("../js/play.js"); await play.views?.(); const {VIEW}=play, {Finish,status}=await import("../js/seen.js");
const {h,render}=await import("../vendor/preact.js");
const {Table,freshState}=await import("../shared/engine.js"), {GAMES}=await import("../shared/games.js"), {bugs}=await import("../shared/mini.js");

// ── 一支手機上的場內畫面 ──
function phone(seed,W=390,H=728,calm=false) {
  const on={},log={text:[],rect:[],bug:[],cat:[]},x=canvas(log),fx=new FX(),start=clock,buzz=[]; let end;
  fx.calm=calm;
  const e={fx,seed,W,H,g:{seed,ph:"play",v:{}},c:{over:false},el:{getBoundingClientRect:()=>({left:0,top:0,width:W,height:H})},
    live:()=>true,elapsed:()=>Math.min(15,(clock-start)/1000),on:(k,f)=>on[k]=f,feel:new Feedback(v=>buzz.push(v),calm),sess:{send:noop},finish:n=>end=n};
  const v=roach(e);
  return {fx,e,log,buzz,get n(){return v.score();},recap:()=>v.recap(),get end(){return end;},get t(){return (clock-start)/1000;},
    frame(){clock+=1000/60;fx.step(1/60);e.feel.step(1/60);log.text=[];log.rect=[];log.bug=[];log.cat=[];v.step(x,1/60,W,H);e.feel.draw(x,W,H);},
    tap(X,Y){on.pointerdown({clientX:X,clientY:Y,preventDefault:noop});}};
}
// 照畫面上的位置出手：打蟲、打貓、打空地。回報當格與之後看到什麼。
const far=(l,x,y,d)=>l.every(q=>Math.hypot(q[0]-x,q[1]-y)>d);
function spot(p,kind,W,H) {
  const {bug,cat}=p.log, ok=([x,y])=>x>40&&x<W-40&&y>150&&y<H-40;
  if(kind==="打中") return bug.find(q=>ok(q)&&far(cat,...q,130));
  if(kind==="打到貓") return cat.find(q=>ok(q)&&far(bug,...q,130));
  for(let y=170;y<H-40;y+=30) for(let x=50;x<W-40;x+=30) if(far([...bug,...cat],x,y,170)) return [x,y];
}
function strike(kind,W,H,{calm=false,score=5}={}) {
  for(let seed=1;seed<300;seed++) {
    const p=phone(seed*97,W,H,calm); let next=0;
    for(let f=0;f<800;f++) {
      p.frame();
      if(f<next) continue;
      if(p.n<score) { const q=spot(p,"打中",W,H); if(q) {p.tap(...q);next=f+20;} continue; }
      if(f<next+70) continue; // 等前一下的特效散掉
      const q=spot(p,kind,W,H); if(!q) continue;
      const was=p.n; p.buzz.length=0; p.tap(...q);
      const text={...p.fx.t[0]}, change=p.n-was, color=[...new Set(p.fx.p.map(o=>o.c))], shake=p.buzz.slice();
      p.frame();
      const side=p.log.rect.find(r=>r.w===4&&r.h>H*.4)?.c||"無";
      return {kind,分數:change,字:text.t,字級:text.s,字色:text.c,位置:text.x,碎片:color,側光:side,震動:shake};
    }
  }
  assert.fail("沒拍到 "+kind);
}
const KINDS=["打中","拍空","打到貓"];
// 認真拍的人：看到的慢 0.2 秒，會抓提前量，手會抖。回報前十二秒與最後三秒的命中。
const gauss=r=>Math.sqrt(-2*Math.log(1-r()))*Math.cos(6.2832*r());
function person(seed,W,H,R) {
  const p=phone(seed,W,H), seen=[], q={early:0,late:0,eTap:0,lTap:0}; let next=.35+R()*.3;
  for(let f=0;f<899;f++) {
    p.frame(); const t=f/60; seen.push({bug:p.log.bug,cat:p.log.cat}); if(seen.length>16) seen.shift();
    if(t<next||seen.length<16) continue;
    const a=seen[3],b=seen[0]; let best,cost=1e9;
    for(const o of a.bug) {
      const m=b.bug.reduce((m,v)=>Math.hypot(v[0]-o[0],v[1]-o[1])<Math.hypot(m[0]-o[0],m[1]-o[1])?v:m,b.bug[0]||o);
      const lead=Math.hypot(o[0]-m[0],o[1]-m[1])>60?0:4*(.8+R()*.3), X=o[0]+(o[0]-m[0])*lead,Y=o[1]+(o[1]-m[1])*lead;
      if(X<8||X>W-8||Y<112||Y>H-8||!far(a.cat,X,Y,80)) continue;
      const d=Math.hypot(X-W/2,Y-H/2); if(d<cost) {cost=d;best=[X,Y];}
    }
    if(!best) {next=t+.05;continue;}
    const n=p.n; p.tap(best[0]+gauss(R)*13,best[1]+gauss(R)*13);
    const late=t>=12; q[late?"lTap":"eTap"]++; if(p.n>n) q[late?"late":"early"]++;
    next=t+.4+.13*R();
  }
  return {...q,n:p.n};
}

// ── 整桌 ──
const NAMES=["小美","老闆","阿明","阿豪"];
function table(scores,mode=0,after) {
  const T=new Table(freshState("room")); T.now=()=>clock;
  scores.forEach((_,i)=>T.addPlayer("p"+i,NAMES[i],[0,0]));
  assert(T.act("p0","lob","roach")); if(mode) T.act("p0","opt",mode);
  T.act("p0","start"); after?.(T); return T;
}
const root=make("div");
function ctx(T,me) {
  const S=T.viewFor(me), P=i=>S.players.find(p=>p.id===i), raw=i=>P(i)?.name;
  return {S,g:S.g,final:S.g,over:S.g.ph==="end",me,P,raw,nm:i=>i===me?"你":raw(i),names:a=>a.map(raw).join("、"),ids:T.ids,duo:T.ids,pic:()=>"",pose:()=>"",boss:me==="p0",local:false,act:noop,
    sheet:noop,stage:{},quiet:()=>true,flush:noop,sipBusy:()=>false,sess:{me,S,mode:S.mode,screen:me==="tv",now:()=>clock,on:()=>noop,send:noop}};
}
const draw=(V,c,p=c)=>{ render(null,root); render(h(V,p),root); return root.text.replace(/\s+/g," ").trim(); };
const buttons=()=>root.all(x=>x.localName==="button").map(b=>b.text.trim());
function finish(T,scores) {
  const g=T.S.g; clock=Math.max(clock,g.due); T.pump(); clock+=15100;
  scores.forEach((n,i)=>T.act("p"+i,"score",[n,g.seed,n===null?"idle":"played",0],g.r));
  assert.equal(T.S.g.ph,"end"); return T.S.g;
}
function pages(name,scores,mode,rig) {
  const T=table(scores,mode); rig?.(T.S.g); if(T.S.g.ph==="ready") T.act("p0","go",0,T.S.g.r);
  const g=finish(T,scores), out={g,T};
  say("\n【"+name+"】分數",JSON.stringify(g.v),"喝",g.lose.map(i=>T.P(i).name).join("、")||"無",g.avg?"隊平均 "+g.avg:"");
  for(const me of [g.lose[0]||"p0",g.ids.find(i=>!g.lose.includes(i))||"p1","tv"]) {
    const c=ctx(T,me), who=me==="tv"?"電視":T.P(me).name+"的手機";
    const sign=draw(Finish,{c}), page=draw(VIEW.roach,c), b=buttons();
    out[me==="tv"?"tv":g.lose.includes(me)?"lost":"safe"]={sign,page};
    say(" "+who+"\n   收場牌子｜"+sign+"\n   結果頁　｜"+page+"\n   按鈕　　｜"+b.join(" / "));
  }
  return out;
}

{
  const T=table([0,0,0,0]);
  say("【倒數】",draw(VIEW.roach,ctx(T,"p0")),"｜按鈕",buttons().join(" / ")||"無");
  clock=T.S.g.due; T.pump(); clock+=8000;
  say("【開打】",draw(VIEW.roach,ctx(T,"p0")),"｜按鈕",buttons().join(" / ")||"無");
  const c=ctx(T,"p0");
  for(const pts of [[9,12,12,15],[15,12,12,9],[12,12,12,12]]) say("【場上那行】",pts.join(),"→",status(c,{current:{G:{score:()=>pts[0]},pos:Object.fromEntries(pts.map((n,i)=>["p"+i,{d:[n,0,0]}]))}}));
}
const solo=pages("個人賽",[21,26,30,25],0), tie=pages("兩人並列墊底",[21,21,30,25],0), all=pages("全桌同分",[20,20,20,20],0);
const team=pages("分隊",[21,26,30,24],1);

const shots={};
for(const [name,W,H] of [["直拿",390,728],["橫拿",844,358]]) for(const k of KINDS) { const r=shots[name+k]=strike(k,W,H); say(name,JSON.stringify(r)); }
shots.zero=strike("打到貓",390,728,{score:0}); say("零分",JSON.stringify(shots.zero));
const late={};
for(const [name,W,H] of [["直拿",390,728],["橫拿",844,358]]) {
  const R=rng(9), sum={early:0,late:0,eTap:0,lTap:0,n:0,zero:0}; const N=60;
  for(let i=1;i<=N;i++) {const q=person(i*7919+3,W,H,R); for(const k in q) sum[k]+=q[k]; if(!q.late) sum.zero++;}
  late[name]=sum; say(name,"平均",(sum.n/N).toFixed(1),"分｜前十二秒命中",(100*sum.early/sum.eTap).toFixed(0)+"%","最後三秒命中",(100*sum.late/sum.lTap).toFixed(0)+"%","每局",(sum.late/N).toFixed(1),"隻，最後三秒零分",sum.zero+"/"+N);
}

// 輸的整隊都是電腦：真人沒得喝，但要知道贏多少。
const bots=(()=>{
  const T=table([0,0,0,0],1); if(T.S.g.ph==="ready") T.act("p0","go",0,T.S.g.r);
  const g=T.S.g; g.B.forEach(i=>T.P(i).bot=1); clock=Math.max(clock,g.due); T.pump(); clock+=15100;
  for(const i of g.ids) T.act(i,"score",[g.A.includes(i)?25:18,g.seed,"played",0],g.r);
  if(T.S.g.ph!=="end") { clock=Math.max(clock,T.S.g.due); T.pump(); }
  const c=ctx(T,g.A[0]), r={sign:draw(Finish,{c}),page:draw(VIEW.roach,c)};
  say("\n【輸的整隊是電腦】喝",T.S.g.lose,"\n   收場牌子｜"+r.sign+"\n   結果頁｜"+r.page); return r;
})();
if(show) process.exit();

// ── 驗收 ──
for(const way of ["直拿","橫拿"]) {
  const [hit,miss,cat]=KINDS.map(k=>shots[way+k]);
  assert.equal(hit.字,"+1"); assert.equal(miss.字,"拍空"); assert.equal(cat.字,"打到貓 −2");
  assert.deepEqual([hit.分數,miss.分數,cat.分數],[1,0,-2]);
  // 側光、字色、碎片三樣，三種結果兩兩都不一樣；拍空最安靜
  for(const key of ["側光","字色"]) assert.equal(new Set([hit,miss,cat].map(r=>r[key])).size,3,way+key);
  assert.equal(miss.側光,"無"); assert.equal(miss.碎片.length,0);
  assert(cat.碎片.length && !cat.碎片.some(c=>hit.碎片.includes(c)));
  assert(cat.字級>=34 && miss.字級<=22,"拍空的字比較小");
  const half=(3*cat.字級+cat.字級*1.7)/2, W=way==="直拿"?390:844;
  assert(cat.位置>=half && cat.位置<=W-half,"打到貓的字超出螢幕");
}
assert.equal(shots.zero.字,"打到貓"); assert.equal(shots.zero.分數,0); assert.equal(shots.zero.側光,shots.直拿打到貓.側光);
const calm=KINDS.map(k=>strike(k,390,728,{calm:true})); // 減少動態時靠側光和字
assert.equal(new Set(calm.map(r=>r.側光)).size,3); assert.equal(calm[2].碎片.length,0);
for(const q of Object.values(late)) assert(q.zero===0 && q.late/q.lTap>.7,"最後三秒拍不到");

assert.deepEqual(solo.g.lose,["p0"]);
for(const v of [solo.lost,solo.safe,solo.tv]) { assert.match(v.sign,/小美喝一口.*21 分墊底/); assert.match(v.page,/小美 喝一口 21 分墊底。 差 4 分/); }
assert.match(solo.lost.sign,/^你喝一口/); assert.match(solo.safe.sign,/^你(安全|贏了)/);
assert.deepEqual(tie.g.lose,["p0","p1"]); assert.match(tie.lost.page,/小美、老闆 喝一口 21 分墊底。/);
assert.deepEqual(all.g.lose,[]); assert.match(all.safe?.page||all.lost.page,/平手，沒人喝/);
if(team.g.lose.length) {
  const d=Math.round(Math.abs(team.g.avg[0]-team.g.avg[1])*100)/100;
  for(const v of [team.lost,team.safe]) { assert(v.page.includes("平均差 "+d+" 分。"),v.page); assert(!v.page.includes("平均成績比較低"),v.page); assert(v.sign.includes("平均差 "+d+" 分")); }
  assert.match(team.lost.page,/你們這隊輸了/); assert.match(team.safe.page,/你們這隊贏了/);
}
assert.match(bots.sign,/電腦代喝.*平均差 7 分/); assert.match(bots.page,/平均差 7 分，你安全/);
console.log("PASS 打蟑螂：三種拍擊分得出來、誰喝和差幾分");
