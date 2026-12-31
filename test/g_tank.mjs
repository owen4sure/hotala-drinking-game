import assert from "node:assert/strict";
import * as G from "../shared/tank.js";
import {Live,compactFrame,expandFrame} from "../shared/live.js";

let clock=0;
Object.defineProperty(globalThis,"performance",{value:{now:()=>clock}});
const noop=()=>{}, labels=[];
function canvas(){
  const c={width:844,height:390};
  const ctx=new Proxy({canvas:c,globalAlpha:1,measureText:t=>({width:[...t].length*15}),
    fillText:t=>{c.text=t;},drawImage:img=>{if(img.text) labels.push(img.text);}},
    {get:(o,k)=>o[k] ?? (()=>ctx)});
  c.getContext=()=>ctx;
  return c;
}
Object.assign(globalThis,{window:globalThis,document:{hidden:true,createElement:canvas},
  addEventListener:noop,removeEventListener:noop,localStorage:{getItem:()=>"1"},
  matchMedia:()=>({matches:true}),devicePixelRatio:1,Path2D:class{constructor(){return canvas().getContext();}}});
const {TankClient,tank}=await import("../js/tankview.js"), {rng,FX}=await import("../js/fx.js");
const make=(n,seed,team=false)=>G.newTank(Array.from({length:n},(_,i)=>({id:"p"+i,tm:i%2})),{rnd:rng(seed),map:seed%3,team});
const failures=[];
function check(ok,msg){if(!ok)failures.push(msg);}
// 每張圖也檢查單獨炸開任一木箱時的出口。
function roads(n){
  let dead=0, maps=0, stalls=0, crates=0, walls=0, pits=0;
  for(let seed=1;seed<=300;seed++){
    const {N,grid}=make(n,seed);
    let count=0;
    for(let i=0;i<grid.length;i++) if(grid[i]!==1){
      const exits=[i%N?i-1:-1,i%N<N-1?i+1:-1,i-N,i+N].filter(j=>grid[j]===0);
      if(grid[i]===2){crates++; if(exits.length<2)pits++;}
      else if(exits.length<2)count++;
    }
    walls+=grid.filter(k=>k===1).length; dead+=count; if(count) maps++;
  }
  const w=make(n,1), rnd=rng(441), b=w.all[0];
  w.grid.fill(0); w.grid[w.cell(280,280)]=1;
  for(let i=0;i<10000;i++){
    const side=i%2 ? 1 : -1, d=i%4<2 ? 1 : -1, along=250+60*rnd(), across=280-side*(40+G.R);
    const speed=d*(.3+.7*rnd()), swap=i%8<4;
    Object.assign(b,{x:swap?along:across,y:swap?across:along,mx:swap?speed:side,my:swap?side:speed});
    G.drive(b,1/[30,60,120][i%3],w.grid);
    if(((swap?b.x:b.y)-along)*d<=0) stalls++;
  }
  console.log(n,{maps,dead,stalls,walls,crates,pits});
  check(!dead && !pits && !stalls,n+"人死巷或滑牆停頓");
}
function viewTest(n,W,H){
  const w=make(n,3,true), [a,,c]=w.all, on={}, bind=(k,f)=>on[k]=f;
  w.grid.fill(0); w.layout=w.grid.join(""); w.nextDrop=100;
  w.all.forEach((o,i)=>Object.assign(o,{x:200+100*(i%5),y:260+100*Math.floor(i/5)}));
  const ctx=canvas().getContext(), g={ph:"play",r:1,A:w.all.filter(o=>!o.tm).map(o=>o.id)};
  ctx.canvas.width=W; ctx.canvas.height=H;
  let at=1000,X;
  const view=tank({me:a.id,g,W,H,fx:new FX(noop),live:()=>true,locate:x=>{X=x;},on:bind,
    c:{S:{},raw:id=>id},sess:{on:bind,live:noop,now:()=>at},el:{getBoundingClientRect:()=>({left:0,top:0})}});
  function draw(){
    labels.length=0; at+=1000/60; clock=at;
    on.w({k:"tank",at,...G.snap(w)}); view.step(ctx,1/60,W,H);
  }
  a.safe=1.2; draw();
  const timer=labels.some(s=>s.includes("1.2秒"));
  const start=X, down=clock, finger={pointerId:1,clientX:90,clientY:H-80,preventDefault:noop};
  on.pointerdown(finger); on.pointermove({...finger,clientX:120}); draw();
  const dx=X-start, responseMs=clock-down;

  on.pointerup(finger);
  G.fire(w,(c||a).id,c?Math.PI:0);
  for(let i=0;i<27;i++){G.step(w,1/60);draw();}
  const credit=labels.some(s=>s.includes("藍隊") && s.includes(c?"p2":"你") && s.includes("+1"));
  console.log(n,W,H,JSON.stringify({dx,responseMs,timer,credit}));
  if(c){
    check(labels.includes("保護0.8秒"),"復活剩餘時間");
    G.fire(w,a.id,0); draw();
  }
  check(!labels.some(s=>s.startsWith("保護")),"開火解除保護");
  check(dx>0 && timer && credit,n+"人首幀、保護或分隊");
  assert(G.snap(w).b.every(row=>row.length===16));
  view.end();
}
function battle(n,mode){
  let win=0,tie=0, tiedAll=0;
  for(let seed=1;seed<=180;seed++){
    const w=make(n,seed), rnd=rng(seed+999), hero=w.all[seed%n];
    for(let tick=0;!w.end;tick++){
      G.bot(w,hero.id,1/30,.9);
      if(mode==="亂按" && tick%9===0) for(const b of w.all) if(b!==hero){
        const a=rnd()*Math.PI*2; b.mx=Math.cos(a); b.my=Math.sin(a);
        G.fire(w,b.id,rnd()*Math.PI*2);
      }
      G.step(w,1/30); w.ev.length=0;
    }
    const top=Math.max(...w.sc);
    if(top===Math.min(...w.sc))tiedAll++;
    if(w.sc.filter(v=>v===top).length>1) tie++;
    else if(hero.k===top) win++;
  }
  console.log(n,mode,{win,tie,tiedAll,total:180});
  check(win>180/n,n+"人對"+mode+"獨勝未超過均分");
}
// 一台手機，雙向各半延遲。用砲彈編號和受擊者配對，區分預測與確認。
function network(n,rtt){
  let mine=0,incoming=0,others=0,guardGap=0,hits=0,land=0,far=0,brush=0,miss=0,protectedTouch=0;
  for(let seed=1;seed<=3;seed++){
    const w=make(n,seed), live=new Live({S:{}},noop,noop), u=new TankClient("p0"), rnd=rng(42+seed);
    live.w=w; live.kind="tank";
    const queue=[], contacts=[], confirmed=new Set(), delay=rtt*60/2000;
    let prev,base,a=0;
    for(let i=0;i<3840;i++){
      const now=i*1000/60, send=m=>delay?queue.push([i+delay,()=>live.msg("p0",m)]):live.msg("p0",m);
      while(queue.length && queue[0][0]<=i)queue.shift()[1]();
      if(i%2===0 && !G.done(w)){
        for(const b of w.all) if(b.id!=="p0")G.bot(w,b.id,1/30);
        G.step(w,1/30);
        const m={k:"tank",at:now+10000,...G.snap(w)};
        for(const v of m.e) if(v[0]==="hit"){
          hits++; confirmed.add(v[3]+"/"+v[1]);
          if(Math.hypot(v[5]-v[8],v[6]-v[9])>=G.R+G.RAD) far++;
        }
        const data=JSON.stringify(compactFrame(m,prev)); prev=m;
        const receive=()=>{base=expandFrame(JSON.parse(data),base);u.push(base,now+rtt/2);};
        if(delay)queue.push([i+delay,receive]); else receive();
      }
      if(!u.my)continue;
      if(i%27===0)a=rnd()*Math.PI*2;
      const events=u.frame(now,1/60,Math.cos(a),Math.sin(a),send);
      for(const [k,id,,why,p,s] of events) if(k==="land"){
        land++;
        if(why==="guard" && s && u.pos[id] && Math.hypot(s.x-u.pos[id][0],s.y-u.pos[id][1])>=G.R+G.RAD)guardGap++;
        if(!s || Math.hypot(s.x-p[0],s.y-p[1])>=G.R+G.RAD)far++;
      }
      for(const s of u.shots.old) if(s.contact && s.contact.time===now) {
        contacts.push(s); if(u.rows[s.contact.id][7]===2)protectedTouch++;
      }
      if(i%6===0 && !u.my[6]){u.aim();if(u.aimId){const f=u.shoot(null,now);if(f)send(f);}}
    }
    brush+=contacts.length;
    for(const s of contacts) if(!confirmed.has(s.i+"/"+s.contact.id)){
      miss++;
      if(s.mine)mine++;else if(s.contact.id===u.me)incoming++;else others++;
    }
  }
  console.log(n,rtt,JSON.stringify({hits,land,far,brush,miss,protectedTouch,mine,incoming,others,guardGap}));
  check(!guardGap && !protectedTouch && hits===land && !far && hits>0,n+"人網路 "+rtt);
}
for(const n of [2,4,10]){
  roads(n);
  for(const [W,H] of [[553,375],[640,360],[760,390],[844,390]])viewTest(n,W,H);
  for(const rtt of [0,200,400])network(n,rtt);
  for(const mode of ["亂按","不動"])battle(n,mode);
}
assert.deepEqual(failures,[]);
