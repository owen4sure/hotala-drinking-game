// 水球大戰的打擊回饋。真的畫面類別、真的裁判，跑在可控時鐘上。
// 三級停格長度、隔 30 毫秒兩次、停格中按鍵有送出、效果歸零、減少動態、十人混戰。
// 加 --cost 檔案路徑，就拿另一份畫面檔一起量每格成本。
import assert from "node:assert/strict";
import * as G from "../shared/splash.js";
const noop=()=>{}, FPS=60, keys={}, frames=[];
let now=1000;
const gradient=()=>({addColorStop:noop});
function context(cv) {
  return new Proxy({canvas:cv,globalAlpha:1,measureText:t=>({width:String(t).length*9}),createLinearGradient:gradient,createRadialGradient:gradient,
    createPattern:()=>"布",getTransform:()=>({a:1,b:0,c:0,d:1,e:0,f:0})},{get:(o,k)=>o[k]??noop});
}
function el(tag) {
  const L=[], on={}, node={localName:tag,nodeType:1,childNodes:L,attributes:[],style:{setProperty:noop},clientWidth:844,clientHeight:390,on,
    classList:{add:noop,remove:noop,contains:()=>false,toggle:noop},setAttribute:noop,removeAttribute:noop,toggleAttribute:noop,
    addEventListener(k,f){(on[k]||=[]).push(f);},removeEventListener:noop,setPointerCapture:noop,
    getBoundingClientRect:()=>({left:0,top:0,right:844,bottom:390,width:844,height:390}),
    get nextElementSibling(){const P=node.parentNode?.childNodes;return P?.[P.indexOf(node)+1];},
    get nextSibling(){const P=node.parentNode?.childNodes;return P?.[P.indexOf(node)+1]||null;},get firstChild(){return L[0]||null;},
    insertBefore(c,b){c.parentNode?.removeChild?.(c);L.splice(b?L.indexOf(b):L.length,0,c);c.parentNode=node;return c;},
    appendChild:c=>node.insertBefore(c,null),removeChild(c){const i=L.indexOf(c);if(i>=0)L.splice(i,1);c.parentNode=null;return c;}};
  let ctx; node.getContext=()=>ctx||=context(node); return node;
}
Object.assign(globalThis,{window:globalThis,performance:{now:()=>now},devicePixelRatio:1,innerWidth:844,innerHeight:390,Image:class{},
  matchMedia:()=>({matches:false,addEventListener:noop,removeEventListener:noop}),
  addEventListener:(k,f)=>(keys[k]||=[]).push(f),removeEventListener:(k,f)=>{keys[k]=(keys[k]||[]).filter(g=>g!==f);},
  requestAnimationFrame:f=>frames.push(f),cancelAnimationFrame:noop,
  document:{hidden:false,createElement:el,createElementNS:(_,t)=>el(t),createTextNode:data=>({...el("#text"),data,nodeType:3}),
    documentElement:el("html"),getElementById:()=>null,querySelector:()=>null,addEventListener:noop,removeEventListener:noop}});
const {splash}=await import("../js/splashview.js"), {FX,Feedback,TAU}=await import("../js/fx.js");
const rng=s=>()=>(s=Math.imul(s,1664525)+1013904223>>>0)/4294967296;
const press=(code,type="keydown")=>keys[type]?.forEach(f=>f({code,type,preventDefault:noop}));

// 一支手機。外框迴圈照 js/arcade.js 的順序：先扣停格、fx.step、G.step，最後收 e.freeze。
function phone(me,n,{calm=false,view=splash,seed=3,open=true,team=false}={}) {
  now=1000; // 每支手機都從同一刻開始，前後對照才不差浮點
  const ids=Array.from({length:n},(_,i)=>"p"+i), rnd=rng(seed);
  const g={r:1,map:0,order:ids,cpu:{},tms:Object.fromEntries(ids.map((id,i)=>[id,i%2])),fs:Object.fromEntries(ids.map(id=>[id,"shrimp"])),flip:false,vertical:false,ph:"play",A:team||undefined};
  const w=G.fromGame(g,rnd); if(open) w.grid.fill(0);
  const s={w,me,sent:[],body:{},log:[],clocks:[],words:[],white:0,wide:0,stops:0,tick:0,on:null,t:0,cost:0,steps:0,calls:0};
  const fx=new FX(noop); fx.calm=calm; s.fx=fx;
  const feel=new Feedback(noop,calm), clock=feel.clock.bind(feel); feel.clock=v=>{s.clocks.push(v);clock(v);};
  const x=context(el("canvas")); let at=[0,0];
  x.translate=(a,b)=>{at=[a,b];};
  x.drawImage=(img,a,b,W)=>{s.calls++; if(img.width===240 && W===120) s.white++;};
  x.fillRect=(a,b,W,H)=>{if(W*H>844*390*.3) s.wide++;};
  const e=s.e={me,g,fx,feel,W:844,H:390,see:!ids.includes(me),live:()=>true,el:el("canvas"),on:noop,c:{raw:id=>id,S:{players:[]}},
    who:id=>({draw:c=>{if(c===x) s.body[id]=at;}}),
    sess:{on:(k,f)=>{if(k==="w")s.on=f;return noop;},live:m=>{s.sent.push({...m,t:s.t});G.input(w,me,m);return true;}}};
  const v=view(e);
  s.push=()=>{s.tick++;const m={k:"splash",r:1,at:now,...G.snap(w)};s.on(m);return m.e;};
  s.frame=(run=true,brake=1)=>{
    const dt=1/FPS; now+=1000*dt; s.t+=dt; s.white=s.wide=0;
    let ev=[]; if(run && Math.round(s.t*FPS)%2===0) {s.before?.(); G.step(w,1/30); ev=s.push();}
    e.raw=dt; let d=dt;
    if(fx.stop>0){const p=Math.min(d,fx.stop);fx.stop-=p;d-=p*.92;}
    if(brake<1) e.raw=d*=brake;
    const held=fx.stop>1e-9;
    const c0=process.hrtime.bigint();
    fx.step(d); feel.step(dt); v.step(x,d,844,390);
    s.cost+=Number(process.hrtime.bigint()-c0)/1e6; s.steps++;
    s.freeze=e.freeze||0; if(s.freeze) s.stops++;
    if(e.freeze){fx.stop=Math.max(fx.stop||0,e.freeze/1000);e.freeze=0;}
    s.log.push({t:s.t,freeze:s.freeze,held,sh:fx.sh,off:fx.off(),body:structuredClone(s.body),p:fx.p.length,bits:fx.p.filter(p=>p.k!=="ring").length,white:s.white,wide:s.wide,ev});
    return s.log.at(-1);
  };
  s.end=()=>v.end(); s.push();
  return s;
}
const place=(b,i)=>Object.assign(b,{x:G.X(i),y:G.Y(i),path:[],safe:0,mx:0,my:0});
// a 的球噴到誰：big 噴倒 p1，self 暈到自己
function blast(me,self,opt) {
  const s=phone(me,3,opt), {p0,p1,p2}=s.w.b;
  place(p0,71); place(p1,73); place(p2,142);
  G.input(s.w,"p0",{k:"f"}); if(!self) place(p0,111); else place(p1,0);
  for(let i=0;i<FPS*2.2;i++) s.frame();
  s.log.length=0; s.stops=0;
  for(let i=0;i<FPS*2;i++) s.frame();
  s.end(); return s;
}
function melee(view,seed,me="p0") {
  const s=phone(me,10,{view,seed,open:false}), r=rng(seed+99); s.before=()=>{for(const b of s.w.list) if(b.id!==me) G.bot(s.w,b.id,1/30,.8);};
  // 我自己用按鍵走動和放球，走真的預測
  let held; for(let i=0;i<FPS*40;i++) {
    if(i%20===0) {if(held) press(held,"keyup"); press(held=["KeyW","KeyA","KeyS","KeyD"][Math.floor(r()*4)]);}
    if(i%50===0) {press("Space"); press("Space","keyup");}
    s.frame();
  }
  press(held,"keyup"); s.end(); return s;
}
// 只量成本：兩份都從剛載入的狀態開始，輪流先跑，不受前面各節影響
const at=process.argv.indexOf("--cost"), old=at>0 && (await import(new URL(process.argv[at+1],"file://"+process.cwd()+"/"))).splash;
function cost(rounds) {
  const sum={}, views=[["現在",splash],...(old?[["之前",old]]:[])]; for(let i=0;i<(old?4:1);i++) for(const [,v] of views) melee(v,9);
  for(let r=0;r<rounds;r++) for(const [k,v] of r%2?views.slice().reverse():views) {const s=melee(v,20+(r>>1)), q=sum[k]||=[0,0,0,0,[]]; q[0]+=s.cost;q[1]+=s.steps;q[2]+=s.calls;q[3]=Math.max(q[3],...s.log.map(l=>l.p));q[4].push(s.cost/s.steps);}
  for(const k in sum) console.log("  10 人 step",k,(sum[k][0]/sum[k][1]).toFixed(4),"ms／格，各輪中位",sum[k][4].sort((a,b)=>a-b)[sum[k][4].length>>1].toFixed(4),"最低",sum[k][4][0].toFixed(4),"，貼圖",(sum[k][2]/sum[k][1]).toFixed(1),"次／格，同時粒子最多",sum[k][3]);
  assert(sum["現在"][0]/sum["現在"][1]<4,"每格太慢");
}
if(old) { cost(24); process.exit(0); }
const shown=s=>s.log.findIndex(q=>q.bits>=8);
// 真正停住的時間：從命中那格開始，人物畫的位置到第一次改變為止
const stopped=s=>{const i=s.log.findIndex(q=>q.freeze);if(i<0)return 0;let n=1;while(s.log[i+n].held)n++;return n*1000/FPS;};

console.log("一、三級");
for (const [name,me,self,lo,hi,bits,shake] of [["大，噴倒人","p0",false,100,140,[20,40],5],["大，被噴倒","p1",false,100,140,[20,40],5],["中，暈到自己","p0",true,40,60,[6,16],1]]) {
  const s=blast(me,self), i=shown(s), q=s.log[i], after=s.log.slice(i), white=after.filter(v=>v.white).length*1000/FPS;
  assert(i>=0,name+"沒有打中");
  assert.equal(s.stops,1,name+"停格次數"); assert(q.freeze>=lo && q.freeze<=hi,name+" "+q.freeze);
  assert(Math.abs(stopped(s)-q.freeze)<=1000/FPS,name+"實際停 "+stopped(s));
  // 同格還有水球爆開的 4 顆小水花
  assert(q.bits>=bits[0] && q.bits<=bits[1]+4,name+"粒子 "+q.bits);
  assert(q.white && white<=100,name+"閃白 "+white); assert(q.sh>shake*.5,name+"震動 "+q.sh);
  const quiet=after.findIndex(v=>!v.sh); assert(quiet*1000/FPS<=400,name+"震動 "+quiet);
  const id=self?"p0":"p1", rest=s.log.at(-1).body[id], push=Math.hypot(q.body[id][0]-rest[0],q.body[id][1]-rest[1]);
  assert(push>5 && push<20,name+"彈開 "+push);
  if(!self) assert(q.body.p1[0]>rest[0]+5,"往受力方向彈");
  console.log("  "+name,"停格",q.freeze,"ms，畫面實停",stopped(s).toFixed(0),"ms，粒子",q.bits-4,"閃白",white.toFixed(0),"ms，彈開",push.toFixed(1),"px，震動",q.sh,"收完",(quiet*1000/FPS).toFixed(0),"ms");
}
{
  const s=blast("p2",false), i=shown(s);
  assert(i>=0 && !s.stops && s.log.every(q=>!q.sh) && s.log[i].white,"旁觀別人被噴倒：看得到，不停不震");
}
{
  const s=phone("p0",2); place(s.w.b.p0,71); place(s.w.b.p1,0); for(let i=0;i<20;i++) s.frame();
  press("Space"); const n=s.sent.filter(m=>m.k==="f").length, bits=s.fx.p.length, q=s.frame();
  assert.equal(n,1); assert(bits>0 && bits<=4 && !q.freeze && !q.sh,"放球：同格有水花");
  press("Space","keyup");
  s.w.items[71]=1; let max=0; for(let i=0;i<8;i++){const q=s.frame();max=Math.max(max,q.bits);assert(!q.freeze && !q.sh);} assert(max<=8 && max>0);
  s.end();
  // 保護中被水花掃過
  const v=phone("p0",2); place(v.w.b.p0,71); place(v.w.b.p1,73); v.w.b.p0.safe=99; G.input(v.w,"p1",{k:"f"}); place(v.w.b.p1,0);
  let jet=0; for(let i=0;i<FPS*3;i++){const q=v.frame();if(q.ev.length)jet++;assert(!q.freeze && !q.sh && q.bits<=7);} assert(jet); v.end();
  console.log("  小：放球、撿道具、擦過，都不停不震，放球水花",bits,"顆");
}

console.log("二、連續命中");
// 照裁判的封包格式連續送出命中
function volley(gaps,opt) {
  const s=phone("p0",6,opt), out=i=>s.w.ev.push(["out","p"+(1+i%5),s.w.b["p"+(1+i%5)].x,s.w.b["p"+(1+i%5)].y,"p0"]);
  for(let i=0;i<30;i++) s.frame();
  let i=0; const start=s.t+.01, due=gaps.map(g=>start+g/1000);
  s.before=()=>{while(i<due.length && s.t>=due[i]-1e-9) out(i++);};
  s.log.length=0; for(let k=0;k<FPS*(1+gaps.at(-1)/1000);k++) s.frame(); s.end(); return s;
}
{
  const s=volley([0,33]); assert.equal(s.stops,1); assert(s.log.filter(q=>q.held).length*1000/FPS<=140);
  assert(s.log.filter(q=>q.bits).length,"第二下仍有水花");
  const many=volley(Array.from({length:40},(_,i)=>i*100)), rate=many.log.filter(q=>q.held||q.freeze).length/many.log.length;
  let run=0,top=0; for(const q of many.log){run=q.held||q.freeze?run+1:0;top=Math.max(top,run);}
  assert(top*1000/FPS<=151 && rate<.35,"連續傷害一直停 "+top+" "+rate);
  console.log("  隔 33 ms 兩下停",s.stops,"次，共",(s.log.filter(q=>q.held||q.freeze).length*1000/FPS).toFixed(0),"ms；每 100 ms 一下連打 4 秒，最長連停",(top*1000/FPS).toFixed(0),"ms，占",(rate*100).toFixed(0)+"%");
}

console.log("三、停格中操作");
// 同一套手勢，一支會停格、一支減少動態。送出去的每個字、倒數、裁判位置都要一樣
function script(calm) {
  const s=phone("p0",3,{calm}), {p0,p1,p2}=s.w.b; place(p0,65); place(p1,20); place(p2,142); s.w.left=20.42;
  now+=600; s.push(); // 擺好位置後重新對帳
  s.server=[]; press("KeyD"); for(let i=0;i<24;i++) s.frame();
  s.before=()=>{s.before=null;s.w.ev.push(["out","p1",p1.x,p1.y,"p0"]);};
  let hit=-1; for(let i=0;i<90;i++) {
    const q=s.frame(); if(hit<0 && q.bits>=(calm?3:20)) hit=i;
    if(hit>=0 && i===hit+2) { q.key=1; if(!calm) assert(s.fx.stop>0,"按的時候正在停格"); const n=s.sent.length; press("Space"); assert.equal(s.sent.length,n+1,"停格中放球當下就送出"); }
    if(hit>=0 && i===hit+3) {press("KeyD","keyup");press("KeyS");}
    s.server.push([p0.x,p0.y]);
  }
  s.hit=hit; for(const k of ["KeyD","KeyS","Space"]) press(k,"keyup"); for(let i=0;i<150;i++) s.frame(); s.end(); return s;
}
{
  const a=script(false), b=script(true), wire=s=>s.sent.map(({k,x,y,px,py,n,t})=>[k,x,y,px,py,n,Math.round(t*FPS)]);
  assert.equal(a.stops,1); assert.equal(b.stops,0); assert.equal(a.hit,b.hit);
  assert.deepEqual(wire(a),wire(b)); assert.deepEqual(a.server,b.server); assert.deepEqual(a.clocks,b.clocks);
  const i=a.log.findIndex(q=>q.freeze), go=i+a.log.slice(i+1).findIndex(q=>!q.held)+1;
  assert(a.log.slice(i,go).every(q=>q.body.p0[0]===a.log[i].body.p0[0]),"停格時自己也停在畫面上");
  const turn=wire(a).find(m=>m[0]==="i" && m[2]===1); assert(turn && a.log[go].t*FPS>turn[6],"停格中轉向已送出");
  let jump=0; for(let k=i;k<a.log.length-1;k++) jump=Math.max(jump,Math.abs(a.log[k+1].body.p0[0]-a.log[k].body.p0[0]));
  assert(jump<14,"放開時瞬移 "+jump);
  // 效果歸零：最後和從沒停過的那支畫得一模一樣
  const x=a.log.at(-1), y=b.log.at(-1);
  for(const id in x.body) assert(Math.hypot(x.body[id][0]-y.body[id][0],x.body[id][1]-y.body[id][1])<.05,id+"沒有回到原位");
  assert(!x.sh && !x.p && !x.white && !(a.fx.stop>1e-9) && !a.fx.t.length); assert.deepEqual(x.off,[0,0]);
  console.log("  送出",a.sent.length,"包逐包相同，放球和轉向都在停格中送出；放開後每格最多移",jump.toFixed(1),"px，收尾歸零");
}

{
  // 命中當下就終局：外框把動作放慢到幾乎不動，回饋仍要在 0.46 秒內收完
  const s=phone("p0",3); place(s.w.b.p0,65); place(s.w.b.p1,20); now+=600; s.push(); for(let i=0;i<30;i++) s.frame();
  const rest=s.log.at(-1).body.p1; s.w.ev.push(["out","p1",...rest,"p0"]);
  s.w.b.p1.x=rest[0]; s.w.b.p1.y=rest[1]; let i=0; while(i++<40 && !s.stops) s.frame(); assert.equal(s.stops,1);
  const hit=s.log.at(-1).body.p1; assert(Math.hypot(hit[0]-rest[0],hit[1]-rest[1])>5);
  for(let i=0;i<27;i++) s.frame(false,.05);
  const q=s.log.at(-1); assert(!q.white && !q.sh && Math.hypot(q.body.p1[0]-rest[0],q.body.p1[1]-rest[1])<.05,"終局定格留下特效"); s.end();
}

console.log("四、減少動態");
for (const [me,self] of [["p0",false],["p1",false],["p0",true]]) {
  const s=blast(me,self,{calm:true}), i=s.log.findIndex(q=>q.white);
  assert(i>=0 && s.log[i].p>0,"看得出打中"); assert(!s.stops && s.log.every(q=>!q.sh && !q.off[0] && !q.off[1]));
  const id=self?"p0":"p1", a=s.log[i].body[id], b=s.log.at(-1).body[id]; assert(Math.hypot(a[0]-b[0],a[1]-b[1])<.05,"不彈開");
}
console.log("  不停格、不震動、不彈開，仍有閃白、水圈和戰況");

console.log("五、十人混戰");
{
  let own=0,others=0,stop=0,all=0;
  for(let seed=1;seed<=4;seed++) {
    const s=melee(splash,seed); let last=-9,quakes=0;
    for(const q of s.log) {
      // 封包有緩衝，事件最多晚 0.35 秒才畫
      for(const v of q.ev) if(v[0]==="out") {if(v[1]==="p0"||v[4]==="p0"){last=q.t;own++;}else others++;}
      if(q.sh) assert(q.t-last<.8,"別人的事件震了我的畫面");
      assert(q.wide<=1,"整片閃光"); if(q.held||q.freeze) stop++; all++;
    }
  }
  assert(own && others>own);
  console.log("  跟我有關",own,"次，別人",others,"次；停格占",(100*stop/all).toFixed(1)+"%，沒有全畫面閃光");
  // 將爆的紅格閃爍是原本就有的，整片同步，換算每秒次數
  assert(17/TAU<3);
}

cost(2);

console.log("六、真的外框");
{
  const {h,render}=await import("../vendor/preact.js"), {Arcade}=await import("../js/arcade.js");
  const {Table,freshState}=await import("../shared/engine.js"), {GAMES}=await import("../shared/games.js");
  const T=new Table(freshState("room")); for(let i=0;i<3;i++) T.addPlayer("p"+i,"客"+i,[0,0]);
  T.act("p0","lob","splash"); T.act("p0","opt",0); T.act("p0","start"); if(T.S.g.ph==="ready") GAMES.splash.act(T,T.S.g,"p0","go"); GAMES.splash.tick(T,T.S.g);
  const g=T.S.g, w=G.fromGame(g), on={}, sent=[], root=el("root"), body={}; assert.equal(g.ph,"play"); w.grid.fill(0);
  const sess={mode:"room",now:()=>now,on:(k,f)=>{(on[k]||=[]).push(f);return noop;},live:m=>{sent.push(m);G.input(w,"p0",m);return true;},send:noop};
  let at=[0,0]; const mark=(id,x)=>{body[id]=at;};
  const S=T.viewFor("p0"), c={S,g:S.g,me:"p0",sess,P:i=>T.P(i),pic:()=>"",raw:i=>T.P(i)?.name||i,nm:i=>i,names:L=>L.join(),act:noop,
    actor:id=>({draw:x=>{if(x.canvas===cv)mark(id);},warm:()=>false})};
  let cv; render(h(Arcade,{kind:"splash",c}),root);
  const settle=()=>new Promise(r=>setTimeout(r,60));
  for(let i=0;i<3;i++){await settle();for(const f of frames.splice(0)) f(now);}
  const find=n=>n.localName==="canvas"?n:n.childNodes?.map(find).find(Boolean); cv=find(root); assert(cv,"外框沒有掛上畫布");
  cv.getContext().translate=(a,b)=>{at=[a,b];};
  place(w.b.p0,65); place(w.b.p1,20); place(w.b.p2,142);
  const log=[]; let n=0;
  const tick=()=>{now+=1000/FPS; if(n++%2===0){if(n>60&&!w.done){w.done=1;w.ev.push(["out","p1",w.b.p1.x,w.b.p1.y,"p0"]);} G.step(w,1/30);const m={t:"w",k:"splash",r:S.g.r,at:now,...G.snap(w)};on.w.forEach(f=>f(m));} for(const f of frames.splice(0)) f(now); log.push([body.p0?.[0],w.b.p0.x]);};
  for(let i=0;i<30;i++) tick(); press("KeyD"); for(let i=0;i<70;i++) tick();
  let best=0,run=1; for(let i=45;i<log.length;i++){run=log[i][0]===log[i-1][0]?run+1:1;best=Math.max(best,run);}
  const ms=best*1000/FPS; assert(ms>=100 && ms<=151,"外框實停 "+ms); assert(sent.some(m=>m.k==="i"&&m.x===1));
  press("KeyD","keyup"); for(let i=0;i<60;i++) tick();
  assert(Math.abs(log.at(-1)[0]-log.at(-1)[1])<8,"停格後對不回裁判位置 "+log.at(-1));
  console.log("  從 Arcade 外框跑，畫面實停",ms.toFixed(0),"ms，之後對回裁判位置");
  render(null,root);
}
console.log("PASS 水球大戰打擊回饋");
process.exit(0);
