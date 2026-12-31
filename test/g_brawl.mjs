// 大亂鬥單機重現，記錄 Canvas 的鏟頭、腳圈和文字。
import assert from "node:assert/strict";
import * as A from "../shared/arena.js";
import {Live,compactFrame,expandFrame} from "../shared/live.js";
import {FX,Feedback} from "../js/fx.js";
let now=10000, seed=190;
Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
const noop=()=>{}, gradient=()=>({addColorStop:noop});
function canvas(owner={}) {
  let m=[1,0,0,1,0,0], stack=[];
  const point=(x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
  return new Proxy({globalAlpha:1,getTransform:()=>({a:m[0]}),measureText:t=>({width:String(t).length*14}),
    createLinearGradient:gradient,createRadialGradient:gradient,
    save(){stack.push(m)},restore(){m=stack.pop()},
    translate(x,y){assert(Number.isFinite(x+y),"畫面座標");m=[...m.slice(0,4),...point(x,y)]},
    scale(x,y){m=[m[0]*x,m[1]*x,m[2]*y,m[3]*y,m[4],m[5]]},
    rotate(t){const [a,b,c,d,x,y]=m,u=Math.cos(t),v=Math.sin(t);m=[a*u+c*v,b*u+d*v,c*u-a*v,d*u-b*v,x,y]},
    fillText(t){owner.text=t},drawImage(q){if(q.text)this.labels.push(q.text)},
    labels:[],heads:[],rings:[],
    roundRect(x,y,w,h){if(w===28 && h===26)this.heads.push([...point(x+w/2,y+h/2),...m.slice(0,2)])},
    ellipse(x,y,r,s){if(r===s)this.rings.push([r,x,y,...point(x,y)])}
  },{get:(o,k)=>o[k]??noop});
}
Object.assign(globalThis,{performance:{now:()=>now},window:{App:{}},matchMedia:()=>({matches:false}),
  addEventListener:noop,removeEventListener:noop,document:{hidden:true,createElement:()=>({getContext(){return canvas(this)}})}});
const {brawl,arenaLabels,brawlStandings}=await import("../js/arcade.js");
const list=(n,f)=>Array.from({length:n},(_,i)=>({id:"客"+i,f:i?"shrimp":f}));
function game(n,rtt=0,f="wok",team=false,W=844,H=390){
  const w=A.newWorld(list(n,f),team),[a,b,c]=Object.values(w.b);
  Object.assign(a,{x:550,y:150,safe:0,sc:1});
  Object.assign(b,{x:670,y:150,safe:0});
  const g={team,r:1,ph:"play"}, net=new Live({S:{g}},noop,noop);
  Object.assign(net,{kind:"brawl",w,last:Date.now()});
  const on={}, bind=(k,fn)=>on[k]=fn, x=canvas(), fx=new FX(), sent=[],queue=[];
  let state,prev,base,tick=0;
  window.probe=q=>state=q;
  const send=m=>{sent.push(m);queue.push([tick+rtt*.03,()=>net.msg(a.id,m)])};
  const v=brawl({me:a.id,fx,g,W,H,live:()=>true,on:bind,c:{raw:id=>id},feel:new Feedback(noop,false),
    el:{getBoundingClientRect:()=>({left:0,top:0})},sess:{on:bind,live:send}});
  const packet=()=>{
    const m={k:"brawl",at:now,...A.snap(w)}, data=JSON.parse(JSON.stringify(compactFrame(m,prev)));
    prev=m;
    queue.push([tick+rtt*.03,()=>on.w(base=expandFrame(data,base))]);
  };
  const drain=()=>{while(queue.length && queue[0][0]<=tick)queue.shift()[1]()};
  function frame(){
    now+=1000/60;tick++;drain();
    if(tick%2===0){A.step(w,1/30);packet();drain()}
    x.heads.length=x.rings.length=x.labels.length=0;
    fx.step(1/60);v.step(x,1/60,W,H);
    return state;
  }
  const touch=(type,X,Y,id=1)=>on["pointer"+type]({type:"pointer"+type,pointerId:id,clientX:X,clientY:Y,preventDefault:noop});
  return {w,a,b,c,x,fx,sent,frame,touch,end:()=>v.end(),start(){for(let i=0;i<20;i++)frame();return state}};
}
const failures=[];
function check(ok,msg){if(!ok) failures.push(msg)}
for(const n of [2,4,10]){
  // 不看特效，另驗裁判的扇形邊界和桌面遮擋。
  const w=A.newWorld(list(n,"wok"),false),[a,b]=Object.values(w.b);
  Object.assign(a,{x:550,y:150,safe:0});b.safe=0;
  let wrong=0;
  for(const r of [60,176.9,177,177.1,200])for(const angle of [-1,-.94,0,.94,1]){
    Object.assign(b,{x:a.x+r*Math.cos(angle),y:a.y+r*Math.sin(angle),hp:100});
    A.swing(w,a.id,0,.95,177,25);
    if((b.hp<100)!==(r<=177 && Math.abs(angle)<=.95))wrong++;
  }
  Object.assign(a,{x:350,y:260});Object.assign(b,{x:350,y:420,hp:100});
  A.swing(w,a.id,Math.PI/2,.95,177,25);
  if(b.hp<100)wrong++;
  console.log(n,"人，裁判邊界及隔桌錯判",wrong,"/26");
  check(!wrong,"裁判");
  let stalls=0;
  for(let i=0;i<10000;i++){
    A.use(i%3);
    const [x,y,,h]=A.MAP.w[0],dy=(.15+.8*Math.random())*(i%2?1:-1);
    const b={x:x-A.R,y:y+10+Math.random()*(h-20),brawl:1,mx:Math.sqrt(1-dy*dy),my:dy,cd:0};
    const before=b.y;
    A.walk(b,1/30);
    if((b.y-before)/dy<.01)stalls++;
  }
  const pass=A.newWorld(list(n),false);
  Object.values(pass.b).forEach((q,i)=>Object.assign(q,{x:100+15*i,y:150,mx:i?-1:1}));
  for(let i=0;i<30;i++)A.step(pass,1/30);
  assert(Math.abs(pass.b["客0"].x-100-A.SPEED)<.001);
  console.log(n,"人，擦牆停頓",stalls,"穿越人群位移",Math.round(pass.b["客0"].x-100));
  check(!stalls,"擦牆");
  for(const rtt of [0,200,400]){
    const p=game(n,rtt),start=p.start().me[0],t=now;
    p.touch("down",80,300);p.touch("move",120,300);
    while(p.frame().me[0]===start && now-t<500){}
    const ms=now-t;p.end();check(ms<17,"首格");
    let ghost=0,miss=0,hit=0,blank=0;
    for(const d of [45,80,120,155,177,195,230,270,281,300])for(const dy of [-.7,0,.7]){
      const {x,a,b,fx,start,frame,touch,end}=game(n,rtt);
      b.x=a.x+d;
      start();
      b.my=dy;
      touch("down",758,312);touch("up",758,312);
      let seen=false,land=false;
      for(let j=0;j<48;j++){
        const state=frame(),[,u,v]=state.op.find(q=>q[0]===b.id);
        const ring=x.rings.find(q=>q[0]===38 && q[1]===u && q[2]===v);
        const contact=ring && x.heads.some(([X,Y,c,s])=>{
          const dx=ring[3]-X,dy=ring[4]-Y,k=c*c+s*s;
          return Math.hypot(Math.max(0,Math.abs((dx*c+dy*s)/k)-14),Math.max(0,Math.abs((dy*c-dx*s)/k)-13))<=A.R;
        });
        seen ||= contact;
        if(!land && fx.t.some(q=>q.victim===b.id)){
          land=true;
          if(!contact)blank++;
        }
      }
      const damaged=b.hp<100;
      assert.equal(land,damaged);
      if(damaged)hit++;
      if(!seen && damaged)ghost++;
      if(seen && !damaged)miss++;
      end();
    }
    console.log({n,rtt,ms:ms.toFixed(2),hit,ghost,miss,blank});
    check(!ghost && !miss && !blank,"鏟頭 "+n+"/"+rtt);
  }
}
{
  const p=game(2);
  p.b.x=780;p.start();p.touch("down",654,324);p.touch("move",720,250);p.frame();
  const ring=p.x.rings.some(q=>q[0]===170 && q[1]===p.a.x && q[2]===p.a.y);
  console.log("拖曳旋風有圈",ring);check(ring,"旋風");p.end();
}
{
  const p=game(4,0,"bottle");
  p.b.x=840;
  Object.assign(p.c,{x:210,y:150,safe:0});
  p.start();p.touch("down",654,324);p.frame();
  const spot=()=>p.x.rings.find(q=>q[0]===86)?.slice(1,3);
  const first=spot();p.b.mx=1;p.touch("down",90,300,2);p.touch("move",48,300,2);
  let state;
  for(let j=0;j<40;j++)state=p.frame();
  const last=spot();p.touch("up",654,324);
  const shot=p.sent.find(q=>q.u);
  for(let j=0;j<15;j++)p.frame();
  const landed=p.w.shots.find(q=>q.o===p.a.id);
  check(landed && Math.hypot(landed.x-last[0],landed.y-last[1])<8,"實際投瓶");
  console.log("酒瓶",first,last,shot?.a,shot?.d);
  check(first && last && Math.hypot(first[0]-last[0],first[1]-last[1])<1 && shot && Math.abs(state.me[0]+Math.cos(shot.a)*shot.d-last[0])<2,"酒瓶");
  p.end();
}
for(const [W,H] of [[553,375],[760,390],[844,390],[640,360]]){
  const plates=arenaLabels({g:{team:true},c:{raw:id=>id},sess:{}});
  for(let i=0;i<3;i++)plates.add(["客"+i,,,,,,,,3],{x:750+i*5,y:750,hp:80,hv:80},!i,i%2);
  const boxes=plates.draw(canvas(),W,H,750,750,.65,0,()=>3,false,0,false,[]).filter(q=>q.player);
  const overlaps=boxes.filter((p,i)=>boxes.some((q,j)=>j<i && Math.abs(p.y-q.y)<p.h+q.h && Math.abs(p.x-q.x)<p.w+q.w)).length;
  console.log(W,"重疊",overlaps);check(!overlaps && boxes.length===3,"頭頂");
}
{
  const p=game(10);
  for(const b of Object.values(p.w.b))b.cap=3;
  p.a.cap=p.b.cap=p.c.cap=1;p.c.ko=1;p.start();
  const tied=p.x.labels.find(t=>String(t).includes("客1") && String(t).includes("墊底"));
  console.log("同喝",tied);check(tied && !tied.includes("客2"),"同喝");p.end();
}
{
  const p=game(4,0,"wok",true);
  p.start();p.w.left=2;
  p.a.hp=p.b.hp=1;p.b.cap=9;p.a.cap=5;
  A.swing(p.w,p.b.id,Math.PI,1,177,25);
  A.swing(p.w,p.a.id,0,1,177,25);
  for(let i=0;i<10;i++)p.frame();
  console.log("反殺",p.x.labels.filter(s=>/搶|倒地/.test(s)));
  check(p.x.labels.some(s=>/反殺.*客1.*5/.test(s)) && !p.x.labels.some(s=>/你 倒地/.test(s)),"反殺");p.end();
}
for(const n of [2,4,10])for(const opponent of ["亂按","不動"]){
  let win=0,tie=0,draw=0;
  for(let i=0;i<36;i++){
    seed=190+i;
    const players=list(n).map((p,j)=>({...p,f:A.FK[(i+j)%4]})),w=A.newWorld(players,false,i%3);
    const id=players[i%n].id;
    for(let t=0;w.left>0;t++){
      A.botThink(w,id,1/30,1);
      if(opponent==="亂按" && t%6===0)for(const p of players)if(p.id!==id){
        const a=Math.random()*Math.PI*2;
        A.setInput(w,p.id,Math.cos(a),Math.sin(a),t+1);
        A.fire(w,p.id,Math.random()*Math.PI*2,300,t+1,w.b[p.id].sc>=1);
      }
      A.step(w,1/30);w.ev.length=0;
    }
    const {rank,last}=brawlStandings(A.snap(w),{},id);
    if([...rank.values()].filter(v=>v===1).length>1)tie++;
    else if(rank.get(id)===1)win++;
    if(!last.size)draw++;
  }
  console.log(n,opponent,{win,tie,draw,total:36});
}
assert.deepEqual(failures,[]);
