// 打蟑螂：跑真的畫面類別、裁判與伺服器房間，量按下到畫面、碰到與判定、勝率。
// 用法：node test/g_roach.mjs [touch|cat|win|net]，不給就全跑。win 後面可再給人數 2、4、10。
import assert from "node:assert/strict";
const noop=()=>{};
let clock=1.8e12;
const realNow=Date.now;
Date.now=()=>clock;
Object.defineProperty(globalThis,"performance",{value:{now:()=>clock},configurable:true});

// 只記矩陣與畫了什麼。碰撞另外取樣，不呼叫遊戲自己的判定。
function canvas() {
  let m=[1,0,0,1,0,0], path=[]; const stack=[];
  const mul=(a,b,c,d,e,f)=>{const [A,B,C,D,E,F]=m; m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F];};
  const at=(x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
  const o={
    log:{bug:[],cat:[],slip:[],limb:[]}, globalAlpha:1,
    clearLog(){this.log={bug:[],cat:[],slip:[],limb:[]};},
    save(){stack.push([m,this.globalAlpha]);}, restore(){[m,this.globalAlpha]=stack.pop();},
    translate(x,y){mul(1,0,0,1,x,y);}, scale(x,y){mul(x,0,0,y,0,0);},
    rotate(r){const c=Math.cos(r),s=Math.sin(r);mul(c,s,-s,c,0,0);},
    getTransform:()=>({a:1,b:0,c:0,d:1,e:0,f:0}), measureText:()=>({width:30}),
    createLinearGradient:()=>({addColorStop:noop}), createRadialGradient:()=>({addColorStop:noop}),
    beginPath(){path=[];}, moveTo(x,y){path.push(at(x,y));}, lineTo(x,y){path.push(at(x,y));},
    stroke(){if(this.lineWidth===2.8 && this.strokeStyle==="#321407" && path.length===3) this.log.limb.push(path);},
    ellipse(x,y,a,b){if(a===32&&b===17) this.log.cat.push({m,x:at(-6,0)[0],y:at(-6,0)[1]});},
    drawImage(c,x,y,w,h){
      const kind=c.W===90&&c.H===60?"bug":c.W===90&&c.H===150?"slip":"";
      if(!kind) return;
      const [X,Y]=at(x+w/2,y+h/2), k=w/90*Math.hypot(m[0],m[1]);
      this.log[kind].push({x:X,y:Y,k,a:Math.atan2(m[1],m[0]),alpha:this.globalAlpha});
    }
  };
  return new Proxy(o,{get:(q,k)=>k in q?q[k]:noop});
}
Object.assign(globalThis,{window:{},addEventListener:noop,removeEventListener:noop,matchMedia:()=>({matches:false}),
  document:{hidden:true,createElement:()=>({getContext:()=>canvas()})}});
const {roach}=await import("../js/arcade.js");
const {FX,Feedback,rng}=await import("../js/fx.js");
const {status}=await import("../js/seen.js");
const {Table,freshState}=await import("../shared/engine.js");
const {bugs}=await import("../shared/mini.js");

const SIZE=[["直拿",390,728],["橫拿",844,358]];
function open(seed,W,H,{lag=0}={}) {
  const on={},x=canvas(),fx=new FX(),start=clock; let end;
  const e={fx,W,H,g:{seed,ph:"play",v:{}},seed,c:{over:false},el:{getBoundingClientRect:()=>({left:0,top:0,width:W,height:H})},
    live:()=>clock-start>=lag, elapsed:()=>Math.min(15,(clock-start)/1000),on:(k,f)=>on[k]=f,
    feel:new Feedback(noop,false),sess:{send:noop},finish:n=>end=n};
  const v=roach(e);
  return {x,fx,e,v,get n(){return v.score();},get hits(){return +/打中 (\d+)/.exec(v.recap())[1];},get cats(){return +/誤拍 (\d+)/.exec(v.recap())[1];},get end(){return end;},
    frame(dt=1000/60,w=W,h=H){clock+=dt;fx.step(dt/1000);x.clearLog();v.step(x,dt/1000,w,h);return x.log;},
    tap(X,Y){on.pointerdown({clientX:X,clientY:Y,preventDefault:noop});}};
}
// 鞋底外框照畫面上的拖鞋取點。
const SOLE=[[0,-66],[15,-62],[25,-50],[30,-30],[27,18],[27,48],[23,59],[14,64],[0,66],[-14,64],[-23,59],[-27,48],[-27,18],[-30,-30],[-25,-50],[-15,-62]];
const inside=(P,x,y)=>P.every(([a,b],i)=>{const [c,d]=P[(i+1)%P.length];return (c-a)*(y-b)-(d-b)*(x-a)>=-1e-9;});
const GRID=[];
for(let y=-66;y<=66;y+=1.5) for(let x=-30;x<=30;x+=1.5) if(inside(SOLE,x,y)) GRID.push([x,y]);
for(let i=0;i<SOLE.length;i++) for(let t=0;t<1;t+=.04){const a=SOLE[i],b=SOLE[(i+1)%SOLE.length];GRID.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
const segDist=(p,a,b)=>{const u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*u+(p[1]-a[1])*v)/(u*u+v*v||1)));return Math.hypot(p[0]-a[0]-t*u,p[1]-a[1]-t*v);};
// pad 是容許誤差：量「沒碰到卻中」放寬線寬，量「碰到沒中」扣掉腳的線寬，擦到線邊不到兩像素不算錯。
function overlap(shoe,b,limbs,W,H,pad=0) {
  if(Math.hypot(shoe.x-b.x,shoe.y-b.y)>130*shoe.k/.58) return false;
  const c=Math.cos(b.a),s=Math.sin(b.a);
  for(const [u,v] of GRID) {
    const X=shoe.x+u*shoe.k,Y=shoe.y+v*shoe.k;
    if(X<0||X>W||Y<100||Y>H) continue;
    const p=(c*(X-b.x)+s*(Y-b.y))/b.k,q=(c*(Y-b.y)-s*(X-b.x))/b.k;
    for(const [cx,rx,ry] of [[-4,25,13.5],[15,9.5,11.5],[23.5,5.5,6.5]])
      if(((p-cx)/(rx+pad))**2+(q/(ry+pad))**2<=1) return true;
    if(limbs) for(const l of limbs) if(segDist([X,Y],l[0],l[1])<1.4+pad||segDist([X,Y],l[1],l[2])<1.4+pad) return true;
  }
  return false;
}
// 貓只算身體和頭，和畫出來的橢圓比對。
function overCat(shoe,c,W,H,pad) {
  const [A,B,C,D,E,F]=c.m,k=A*D-B*C;
  return GRID.some(([u,v])=>{
    const X=shoe.x+u*shoe.k,Y=shoe.y+v*shoe.k; if(X<0||X>W||Y<100||Y>H) return false;
    const p=(D*(X-E)-C*(Y-F))/k,q=(A*(Y-F)-B*(X-E))/k;
    return ((p+6)/(32+pad))**2+(q/(17+pad))**2<=1||((p-30)/(17+pad))**2+(q/(17+pad))**2<=1;
  });
}
const ownLimbs=(log,i)=>log.limb.slice(i*8,i*8+8);
const gauss=r=>Math.sqrt(-2*Math.log(1-r()))*Math.cos(6.2832*r());

// 一、按下到畫面、當格判定、揮空後拖鞋和蟲疊住。lag 是單程延遲，決定晚多久看到開打。
function contactRun(W,H,lag,fps,seeds) {
  const R=rng(77+lag+W), q={taps:0,hit:0,ghost:0,skip:0,miss:0,later:0,wait:0,cat:0,wrong:0,free:0};
  for(let seed=1;seed<=seeds;seed++) {
    const g=open(seed*97,W,H,{lag}); let log=g.frame(1000/fps), watch=[];
    for(let f=1;f<15*fps-1;f++) {
      // 揮空的拖鞋還清楚看得見時，有沒有蟲鑽到底下
      for(const w of watch) if(!w.done) {
        const shoe=log.slip.find(s=>Math.hypot(s.x-w.x,s.y-w.y)<.01);
        if(!shoe || shoe.alpha<.9 || g.hits>w.n) {w.done=true;continue;}
        if(log.bug.some((b,i)=>overlap(shoe,b,null,W,H,-3))) {
          q.later++;w.done=true;
          if(process.argv[3]==="why") console.log("鑽進去沒算",W,"種子",seed*97,"格",f,"剩",((899-f)/60).toFixed(2),"拖鞋",shoe,"蟲",log.bug.filter(b=>overlap(shoe,b,null,W,H,-3)),"打中",w.n,g.hits);
        }
      }
      if(clock%1<2 && f%Math.round(fps*.3)===0 && log.bug.length) {
        const b=log.bug[Math.floor(R()*log.bug.length)], X=b.x+gauss(R)*30,Y=b.y+gauss(R)*30;
        if(X>1&&X<W-1&&Y>101&&Y<H-1) {
          const shoe={x:X,y:Y,k:.58*b.k/1.12}, touch=log.bug.some((b,i)=>overlap(shoe,b,ownLimbs(log,i),W,H,-1.35)), near=log.bug.some((b,i)=>overlap(shoe,b,ownLimbs(log,i),W,H,1.5));
          const n=g.n, cats=g.cats; g.tap(X,Y); q.taps++;
          const got=g.n>n;
          if(got) {q.hit++; if(!near) q.ghost++;}
          else if(touch) {
            q.skip++;
            if(process.argv[3]==="why") console.log("沒中",W,"分",n,"→",g.n,"拍在",X|0,Y|0,"文字",g.fx.t.map(p=>p.t).join(),
              "身體碰到",log.bug.some(b=>overlap(shoe,b,null,W,H)),"最近",Math.min(...log.bug.map(b=>Math.hypot(b.x-X,b.y-Y)))|0,"貓",Math.min(999,...log.cat.map(b=>Math.hypot(b.x-X,b.y-Y)))|0);
          }
          else if(g.cats===cats) {q.miss++; watch.push({x:X,y:Y,n:g.hits});}
          log=g.frame(1000/fps);
          if(!log.slip.some(s=>Math.hypot(s.x-X,s.y-Y)<.01)) q.wait++;
          continue;
        }
      }
      if(f%Math.round(fps*.7)===5 && log.cat.length) {
        const c=log.cat[0],X=c.x+gauss(R)*45,Y=c.y+gauss(R)*45,shoe={x:X,y:Y,k:.58*Math.hypot(c.m[0],c.m[1])/1.12};
        if(X>1&&X<W-1&&Y>101&&Y<H-1) {
          const cats=g.cats; g.tap(X,Y);
          const struck=g.cats>cats;
          if(struck) {q.cat++; if(!log.cat.some(o=>overCat(shoe,o,W,H,1))) q.wrong++; if(log.bug.some((b,i)=>overlap(shoe,b,ownLimbs(log,i),W,H,-1.35))) q.free++;}
        }
      }
      log=g.frame(1000/fps);
    }
  }
  return q;
}
// 二、店貓在場中央憑空不見或冒出來。
function catRun(W,H,seeds) {
  const q={cats:0,shown:0,gone:0,born:0,on:0,mix:0};
  for(let seed=1;seed<=seeds;seed++) {
    const g=open(seed*97,W,H); let old=[];
    q.cats+=bugs(seed*97).filter(b=>b.kind==="cat").length;
    for(let f=0;f<890;f++) {
      const log=g.frame(), now=log.cat, k=Math.sqrt(W*(H-100)/(375*453)), mid=c=>c.x>40*k&&c.x<W-40*k&&c.y>100+40*k&&c.y<H-40*k;
      for(const c of now) if(!old.some(o=>Math.hypot(o.x-c.x,o.y-c.y)<30)) {q.shown++; if(mid(c)) q.born++;}
      for(const o of old) if(!now.some(c=>Math.hypot(o.x-c.x,o.y-c.y)<30) && mid(o)) q.gone++;
      for(const c of now) if(mid(c)) {q.on++; if(log.bug.some(b=>Math.hypot(b.x-c.x,b.y-c.y)<60*k)) q.mix++;}
      old=now;
    }
  }
  return q;
}
// 打到一半把手機轉向，場上的貓照比例留在原來的路上。
function turnRun(seeds) {
  let n=0,lost=0;
  for(let seed=1;seed<=seeds;seed++) for(const cut of [180,330,480,630,780]) {
    const a=open(seed*97,390,728); let log; for(let f=0;f<cut;f++) log=a.frame();
    const from=log.cat.map(c=>[c.x/390,c.y/728]).filter(([x,y])=>x>.15&&x<.85&&y>.3&&y<.85);
    const to=a.frame(1,844,358).cat.map(c=>[c.x/844,c.y/358]);
    for(const [x] of from) {n++; if(!to.some(q=>Math.abs(q[0]-x)<.02)) lost++;}
  }
  return {n,lost};
}
// 三、三種玩法。認真的人約 0.4 秒拍一下，看到的比畫面晚，手也會抖。
export function person(kind,seed,W,H,R) {
  const g=open(seed,W,H), seen=[]; let next=.35+R()*.3;
  const skill=.7+R()*.6;
  for(let f=0;f<900;f++) {
    const log=g.frame(), t=f/60; seen.push(log); if(seen.length>16) seen.shift();
    if(kind==="idle" || t<next) continue;
    if(kind==="mash") {g.tap(R()*W,102+R()*(H-104)); next=t+.13+R()*.08; continue;}
    const a=seen[seen.length-13],b=seen[seen.length-16]; // 0.2 秒前看到的，和再早 0.05 秒
    let best,cost=1e9;
    for(const q of a.bug) {
      const p=b.bug.reduce((m,o)=>Math.hypot(o.x-q.x,o.y-q.y)<Math.hypot(m.x-q.x,m.y-q.y)?o:m,b.bug[0]||q);
      const jump=Math.hypot(q.x-p.x,q.y-p.y)>60, lead=jump?0:4*(.8+R()*.3), X=q.x+(q.x-p.x)*lead,Y=q.y+(q.y-p.y)*lead;
      if(X<8||X>W-8||Y<112||Y>H-8||a.cat.some(c=>Math.hypot(c.x-X,c.y-Y)<75*q.k)) continue;
      const d=Math.hypot(X-(g.last?.[0]??W/2),Y-(g.last?.[1]??H/2));
      if(d<cost){cost=d;best=[X,Y];}
    }
    if(!best) {next=t+.05;continue;}
    g.last=best; g.tap(best[0]+gauss(R)*13,best[1]+gauss(R)*13);
    next=t+(.33+.13*R()+cost/3200)/skill;
  }
  while(g.end===undefined) g.frame();
  return g.end;
}
function judge(list,seed) {
  const T=new Table(freshState("room")); T.now=()=>clock;
  list.forEach((_,i)=>T.addPlayer("p"+i,"客"+i,[0,0]));
  assert(T.act("p0","lob","roach")); T.act("p0","start");
  clock=T.S.g.due; T.pump(); clock+=15100; const g=T.S.g; g.seed=seed;
  list.forEach(([n,idle],i)=>T.act("p"+i,"score",[n,g.seed,idle?"idle":"played",0],g.r));
  assert.equal(g.ph,"end"); return g;
}
const only=process.argv[2], run=k=>!only||only===k, N=60, pct=(a,b)=>(100*a/Math.max(1,b)).toFixed(1)+"%";
const out={touch:[],cat:[]};
for(const [name,W,H] of SIZE) {
  if(run("touch")) for(const lag of [0,200,400]) {
    const q=contactRun(W,H,lag,60,40); out.touch.push(q);
    console.log(name,"延遲",lag,"｜拍",q.taps,"中",q.hit,"沒碰到卻中",q.ghost,"碰到沒中",q.skip,"｜下一格沒看到拖鞋",q.wait,"｜揮空",q.miss,"其中拖鞋還在、蟲鑽進去沒算",q.later,pct(q.later,q.miss),"｜扣貓",q.cat,"沒碰到貓卻扣",q.wrong,"有碰到蟲卻扣貓",q.free);
  }
  if(!run("cat")) continue;
  const c=catRun(W,H,60); out.cat.push(c);
  console.log(name,"店貓",c.cats,"出現",c.shown,"場中突然不見",c.gone,"場中突然冒出",c.born,"｜每局貓在場秒數",(c.on/3600).toFixed(1),"和蟲疊在一起",pct(c.mix,c.on));
}
if(run("cat")) {out.turn=turnRun(60); console.log("中途轉向，場上的貓",out.turn.n,"不見",out.turn.lost);}
const sizes=[2,4,10].filter(n=>only!=="win"||!process.argv[3]||+process.argv[3]===n);
if(run("win")) {
  const R=rng(5);
  for(const n of sizes) {
    const s={mashLose:0,serLose:0,top:0,tie:0,all:0,ser:[],mash:[],idle:0,duel:0};
    for(let j=0;j<N;j++) {
      const seed=3+j*7919,[,W,H]=SIZE[j%2];
      const ser=Array.from({length:n-1},()=>person("play",seed,W,H,R)), m=person("mash",seed,W,H,R);
      s.ser.push(...ser); s.mash.push(m);
      const g=judge([...ser.map(v=>[v]),[m]],seed);
      if(g.lose.includes("p"+(n-1))) s.mashLose++;
      if(g.top[0][1]>m) s.top++;
      const ownTable=[...ser,person("play",seed,W,H,R)];
      const h=judge(ownTable.map(v=>[v]),seed);
      if(h.scoreTie) s.all++;
      if(h.lose.length>1) s.tie++;
      if(judge([...ser.map(v=>[v]),[0,true]],seed).lose.join()==="p"+(n-1)) s.idle++;
    }
    const mean=a=>(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1);
    out[n]={mash:s.mashLose/N,idle:s.idle/N,all:s.all/N};
    console.log(n,"人｜認真平均",mean(s.ser),"亂按平均",mean(s.mash),"｜亂按墊底",pct(s.mashLose,N),"不動喝",pct(s.idle,N),"｜全認真：全桌平手",pct(s.all,N),"並列墊底",pct(s.tie,N));
  }
}

// 四、真的手機連線層接真的伺服器房間，只把線路延遲換成虛擬時間。
const {registerHooks}=await import("node:module");
registerHooks({resolve:(s,c,n)=>s==="cloudflare:workers"?{url:"data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}",shortCircuit:true}:n(s,c)});
const {Room:Server}=await import("../worker/index.js");
async function online(n,lag,jit,seed,plan) {
  const R=rng(seed), queue=[], wall=[globalThis.setTimeout,globalThis.setInterval,globalThis.clearTimeout,globalThis.clearInterval], random=Math.random;
  let serial=0,alarm=Infinity; const dead=new Set(), wait=()=>lag+R()*jit;
  const put=(at,f)=>{const id=++serial;queue.push([at,id,f]);return id;};
  Math.random=R;
  globalThis.setTimeout=(f,ms=0,...a)=>put(clock+ms,()=>f(...a));
  globalThis.setInterval=(f,ms)=>{const id=++serial,again=()=>queue.push([clock+ms,id,()=>{again();f();}]);again();return id;};
  globalThis.clearTimeout=globalThis.clearInterval=id=>dead.add(id);
  Object.assign(globalThis,{location:{hostname:"x",search:"",hash:""},localStorage:{getItem:()=>null,setItem:noop,removeItem:noop},sessionStorage:{getItem:()=>null,setItem:noop}});
  document.addEventListener=document.removeEventListener=noop; document.hidden=false;
  const sockets=[], ctx={storage:{get:async()=>undefined,put:async()=>{},list:async()=>new Map(),setAlarm:async t=>{alarm=t;},delete:async()=>{},deleteAll:async()=>{}},
    blockConcurrencyWhile:f=>f(),waitUntil:noop,getWebSockets:()=>sockets};
  const server=new Server(ctx,{}); server.record=noop; await server.open("ROCH");
  const skew=[]; const flush=async()=>{for(let i=0;i<6;i++) await Promise.resolve();};
  const {client}=await import("../js/entry.js"); const phones=[];
  for(let i=0;i<n;i++) {
    let up=0,down=0; const off=(R()-.5)*8000;
    const sock={readyState:1,at:{id:"p"+i,born:clock,party:true,talk:true,table6:true,slideSync:true,circuit:true,delta:true,fast:true},
      deserializeAttachment(){return this.at;},serializeAttachment(a){this.at=a;},close:noop,
      send(m){down=Math.max(down,clock+wait());put(down,()=>phones[i].w?.onmessage?.({data:m}));}};
    globalThis.WebSocket=class{constructor(){this.readyState=1;}close(){}send(m){up=Math.max(up,clock+wait());put(up,()=>server.webSocketMessage(sock,m));}};
    server.T.addPlayer("p"+i,"客"+i,[0,0]); sockets.push(sock);
    const kit=client(); kit.me.id="p"+i; kit.rules.GAMES=GAMES;
    const s=new kit.Room("ROCH"); s.w.onopen=noop; phones[i]=s; skew.push(off);
  }
  const step=async()=>{ clock+=1000/60; for(;;){ queue.sort((a,b)=>a[0]-b[0]||a[1]-b[1]); if(!queue.length||queue[0][0]>clock) break; const [,id,f]=queue.shift(); if(!dead.has(id)) {f(); await flush();} } if(clock>=alarm){alarm=Infinity;await server.alarm();} };
  server.pushState(); for(let i=0;i<120;i++) await step();
  server.T.act("p0","lob","roach"); server.T.act("p0","start"); server.changed();
  const g=server.T.S.g, views=phones.map((s,i)=>{
    const on={},x=canvas(),fx=new FX(),pos={}; let v,score,sent;
    s.on("pos",m=>pos[m.p]={d:m.d});
    const c={sess:s,me:"p"+i,raw:id=>"客"+id.slice(1),get S(){return s.S;},get g(){return s.S.g;},P:id=>s.S.players.find(p=>p.id===id)};
    const e={fx,seed:0,get g(){return s.S.g;},c:{get over(){return s.S.g.ph==="end";}},el:{getBoundingClientRect:()=>({left:0,top:0,width:390,height:728})},live:()=>s.S.g.ph==="play",
      elapsed:()=>Math.max(0,Math.min(15,(s.now()-s.S.g.since)/1000)),on:(k,f)=>on[k]=f,feel:new Feedback(noop,false),
      sess:{send:m=>s.send({...m,moved:!!e.moved})},finish:n=>{sent=n;s.act("score",[n,s.S.g.seed,e.moved?"played":"idle",0]);}};
    return {s,x,get sent(){return sent;},line:()=>status(c,{current:{pos,G:v}}),frame(){
      if(!s.S?.g) return; if(!v){e.seed=s.S.g.seed;v=roach(e);} fx.step(1/60); x.clearLog(); v.step(x,1/60,390,728);
      if(e.live() && !sent) plan(i,x.log,(X,Y)=>on.pointerdown({clientX:X,clientY:Y,preventDefault:noop}),R); }};
  });
  let lines;
  for(let i=0;i<60*25 && g.ph!=="end";i++) { await step(); for(const v of views) v.frame(); if(!lines && g.ph==="play" && clock-g.since>=14000) lines=views.map(v=>v.line()); }
  phones.forEach(s=>s.close()); server.L.stop?.();
  [globalThis.setTimeout,globalThis.setInterval,globalThis.clearTimeout,globalThis.clearInterval]=wall; Math.random=random; document.hidden=true;
  assert.equal(g.ph,"end");
  return {lost:views.filter((v,i)=>v.sent!==g.v["p"+i]).length,idle:Object.keys(g.idle||{}).length,lose:g.lose,lines,v:g.v};
}
const {GAMES}=await import("../shared/games.js");
out.net=[]; out.lines=[];
if(run("net")) for(const [lag,jit] of [[0,0],[200,0],[400,0],[400,60],[400,150]]) {
  const q={lag,jit,all:0,lost:0,idle:0};
  for(const n of [2,4,10]) for(let j=1;j<=3;j++) {
    const due=Array(n).fill(0);
    const r=await online(n,lag,jit,j*31+n,(i,log,tap,R)=>{ if(clock<due[i]||!log.bug.length) return; const b=log.bug[Math.floor(R()*log.bug.length)]; if(b.x<5||b.x>385||b.y<110||b.y>720) return; tap(b.x,b.y); due[i]=clock+300+i*90+R()*150; });
    q.all+=n; q.lost+=r.lost; q.idle+=r.idle; if(!jit) out.lines.push(r);
  }
  out.net.push(q); console.log("連線 單程",lag,"抖動",jit,"｜交分",q.all,"分數不符",q.lost,"被當成沒出手",q.idle);
}
if(run("net")) console.log("剩一秒的提示", out.lines[1].lines, "結果喝", out.lines[1].lose, out.lines[1].v);

// 五、驗收線。前四條在修正前會失敗。
const bad=[], must=(ok,why)=>{if(!ok) bad.push(why);};
if(out.turn) must(out.turn.n>20 && !out.turn.lost,"轉向後貓不見 "+out.turn.lost);
out.touch.forEach((q,i)=>{const at=SIZE[Math.floor(i/3)][0]+[0,200,400][i%3]+"ms ";
  must(!q.ghost,at+"沒碰到卻中 "+q.ghost); must(q.skip/q.taps<=.003,at+"碰到沒中 "+q.skip); must(!q.wrong && !q.free,at+"貓誤扣 "+q.wrong+"／"+q.free); must(!q.wait,at+"下一格沒看到拖鞋 "+q.wait); must(!q.later,at+"拖鞋還在、蟲鑽進去沒算 "+q.later);});
out.cat.forEach((q,i)=>{must(!q.gone && !q.born,SIZE[i][0]+" 店貓場中不見 "+q.gone+"、冒出 "+q.born); must(q.mix/q.on<=.15,SIZE[i][0]+" 店貓和蟲疊在一起太久"); must(q.shown/60>=2.5,SIZE[i][0]+" 店貓太少 "+q.shown/60);});
for(const r of out.lines) if(r.lose.length) out.vague=(out.vague||0)+r.lines.filter(l=>!/墊底|同分|平手/.test(l)).length;
must(!out.vague,"剩一秒看不出誰墊底 "+out.vague+" 支手機");
if(run("win")) for(const n of sizes) {must(out[n].mash>=.85,n+" 人亂按墊底只有 "+out[n].mash); must(out[n].idle===1,n+" 人不動沒喝");}
for(const q of out.net) if(q.lag+q.jit<=460) must(!q.lost && !q.idle,"單程 "+q.lag+" 抖動 "+q.jit+" 分數沒到 "+q.lost);
Date.now=realNow;
if(bad.length) {console.log("✗ "+bad.join("\n✗ ")); process.exit(1);}
console.log("PASS 打蟑螂");
