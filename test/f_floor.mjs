// node test/f_floor.mjs。踩空打擊手感：真的畫面類別接真的裁判，量三級停格、按鍵、歸零與減少動態。
import assert from "node:assert/strict";
import * as F from "../shared/floor.js";
import { Live } from "../shared/live.js";
let clock=0, calm=false, whites=[], words=[], tones=0, pulses=[];
const noop=()=>{};
const ctx=new Proxy({measureText:()=>({width:32}),fillText:t=>words.push(t)},{get:(o,k)=>o[k] || (()=>ctx),
  set:(o,k,v)=>{if(k==="globalCompositeOperation" && v==="source-atop")whites.push(clock);return true;}});
const node=new Proxy(noop,{get:(o,k)=>k==="connect"?()=>node:k==="getChannelData"?()=>[]:k===Symbol.toPrimitive?()=>0:node,set:()=>true,apply:()=>node});
class Sound { state="running"; sampleRate=8; destination=node; get currentTime(){return clock/1000;}
  createOscillator(){tones++;return node;} createGain(){return node;} createDynamicsCompressor(){return node;} createWaveShaper(){return node;}
  createBuffer(){return node;} createBufferSource(){tones++;return node;} createBiquadFilter(){return node;} }
const doc={hidden:false,createElement:()=>({getContext:()=>ctx})};
Object.assign(globalThis,{window:globalThis,innerWidth:844,innerHeight:390,devicePixelRatio:1,addEventListener:noop,removeEventListener:noop,AudioContext:Sound,
  Path2D:class{},document:doc,matchMedia:()=>({matches:calm}),localStorage:{getItem:()=>null,setItem:noop}});
Object.defineProperty(globalThis,"navigator",{configurable:true,value:{vibrate:v=>pulses.push(v)}});
performance.now=()=>clock;
const { FloorSync, floor }=await import("../js/floorview.js"), { FX, Feedback, rng, clearSprites }=await import("../js/fx.js");
(await import("../js/audio.js")).unlock();
const bad=[], check=(name,ok,...v)=>{console.log(ok?"PASS":"FAIL",name,...v);if(!ok)bad.push(name);};
const step=FloorSync.prototype.step; let last;
FloorSync.prototype.step=function(...v){last=this;return last.out=step.apply(this,v);};

// 一桌：4 毫秒一格，停格長度量得準。放大迴圈的停格算法照抄 arcade.js 的 loop。
function table({n=4,rtt=60,frame=4,slow=false,seed=27,cracks=false}={}) {
  clearSprites(); // 字圖有快取，清掉才看得到這一桌寫了什麼
  calm=slow; clock=1000; whites=[]; words=[]; pulses=[]; last=null;
  const w=F.newFloor(Array.from({length:n},(_,i)=>({id:"p"+i,tm:i})),false,0,rng(seed));
  if(!cracks) for(const t of w.g.tiles){t.end=999;t.at=998;}
  const L=new Live({S:{g:{r:51}}}); L.w=w; L.kind="floor";
  const wire={}, h={}, q=[], sent=[], g={ph:"play",r:51,order:w.list.map(b=>b.id),cpu:{},tms:{},fs:{}};
  const actor={draw:c=>c.drawImage()}, fx=new FX(noop);
  const e={W:844,H:390,me:"p0",g,c:{S:{game:"floor",g},raw:id=>id},fx,feel:new Feedback(noop,fx.calm),live:()=>true,who:()=>actor,
    on:(k,f)=>{(h[k]??=[]).push(f);},el:{getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture:noop},
    sess:{on:(k,f)=>{wire[k]=f;return noop;},now:()=>clock,live:m=>{sent.push({at:clock,...m});q.push([clock+rtt/2,()=>L.msg("p0",m)]);}}};
  const v=floor(e); let server=clock, paint=clock;
  const o={w,e,fx,sent,each:null,tick:null,stops:[],
    fire(k,id,X,Y){for(const f of h[k])f({pointerId:id,clientX:X,clientY:Y,preventDefault:noop,type:k});},
    run(ms){
      for(const end=clock+ms;clock<end;clock++){
        for(let i=0;i<q.length;) if(q[i][0]<=clock) q.splice(i,1)[0][1](); else i++;
        if(clock>=server){server+=1000/30;o.tick?.(w);F.step(w,1/30);const s=JSON.stringify({k:"floor",at:clock+51000,r:51,...F.snap(w)});q.push([clock+rtt/2,()=>wire.w(JSON.parse(s))]);}
        if(clock<paint) continue;
        paint+=frame; let dt=frame/1000;
        if(fx.stop>0){const p=Math.min(dt,fx.stop);fx.stop-=p;dt-=p*.92;}
        fx.step(dt); e.feel.step(frame/1000); const before=fx.p.length;
        v.step(ctx,frame/1000,844,390); o.added=fx.p.length-before; o.dots=fx.p.slice(before).filter(p=>p.k!=="ring").length;
        if(e.freeze){fx.stop=Math.max(fx.stop||0,e.freeze/1000);o.stops.push([clock,e.freeze]);e.freeze=0;}
        if(last?.g) o.each?.(last,last.out);
      }
      return o;
    }};
  o.run(400); return o;
}
const place=(w,list)=>w.list.forEach((b,i)=>Object.assign(b,list[i]?{x:list[i][0],y:list[i][1]}:{x:-150+i*60,y:-190}));
// 從事件那格起，某人的畫面位置多久沒動
function still(o,kind,who,pass=()=>true,ms=2600) {
  const r={at:0,ms:0,shake:0,shakeEnd:0,dots:0,moved:0};
  let X,Y,open=false,from;
  o.each=(N,ev)=>{
    const p=N.players[who], v=!r.at && ev.find(v=>v[0]===kind && pass(v));
    if(v){r.at=clock;r.dots=o.dots;X=p.X;Y=p.Y;open=true;from=N.players[who].x;}
    else if(open){ r.ms=clock-r.at; if(p.X===X && p.Y===Y)r.moved=Math.abs(p.x-from); else open=false; }
    if(r.at){r.shake=Math.max(r.shake,o.fx.sh);if(o.fx.sh>0)r.shakeEnd=clock-r.at;}
  };
  o.run(ms); o.each=null; return r;
}
const ram=(dir,by)=>o=>{ // 兩人在中間對上，by 是主動走過去的人
  place(o.w,[[0,0],[dir*90,0]]);
  o.tick=w=>{const b=w.b[by];b.mx=w.ev.some(v=>v[0]==="hit")||b.done?0:by==="p0"?dir:-dir;if(w.list[0].kick){b.done=1;b.mx=0;}};
};

{ // 小：起跳與回場
  const o=table({rtt:200}); place(o.w,[[0,0]]); o.run(500); tones=0; pulses=[];
  const at=clock; let first=0, dots=0, stop=0, sh=0;
  o.each=N=>{first||=N.players.p0.height>0?clock:0;if(first===clock)dots=o.dots;sh=Math.max(sh,o.fx.sh);};
  o.fire("pointerdown",2,782,325); o.run(5); const heard=tones;
  o.run(700); stop=o.stops.length;
  check("小：起跳當格有動作、聲音、灰，不停不震",first-at<=4 && heard>0 && dots>0 && dots<=4 && !stop && !sh && pulses.length===1,"動作",first-at,"毫秒，粒子",dots,"停格",stop,"震動",sh);
}
{ // 中：撞人、被撞
  for(const frame of [4,1000/60]) for(const [who,by] of [["撞到人","p0"],["被撞","p1"]]) {
    const o=table({frame}), name=(frame>4?"60 格 ":"")+who; ram(1,by)(o); const r=still(o,"hit",by==="p0"?"p1":"p0");
    check("中："+name+"停 40 到 60 毫秒",r.at && r.ms>=40 && r.ms<=60 && r.dots>=6 && r.dots<=12 && r.shake>0 && r.shake<=6 && r.shakeEnd<=400 && r.moved>4,
      "停",r.ms,"粒子",r.dots,"震",r.shake.toFixed(1),"到",r.shakeEnd,"毫秒，停格中真的位置仍走了",r.moved.toFixed(1));
    const lit=whites.length?Math.floor(whites.at(-1)-whites[0]+frame):0;
    check("中："+name+"閃白不超過 0.1 秒",lit>0 && lit<=100,lit,"毫秒");
  }
}
// 把腳下和周圍的磚挖掉，撞過去就會掉
const pit=(o,x)=>{for(const t of o.w.g.tiles) if(Math.abs(t.c.x-x)<60 && Math.abs(t.c.y)<100) t.at=0;};
{ // 大：把人撞下去、自己掉下去
  for(const frame of [4,1000/60]) for(const [what,by,down] of [["把人撞下去","p0","p1"],["被撞下去","p1","p0"]]) {
    const o=table({frame}), name=(frame>4?"60 格 ":"")+what; words=[];
    place(o.w,[...(by==="p0"?[[-20,0],[36,0]]:[[36,0],[-20,0]]),[-150,-190],[-150,120]]); pit(o,152); pit(o,228);
    let n=0;
    o.tick=w=>{w.b[by].mx=w.b[down].kick||w.b[by].done?0:1;if(w.b[down].kick)w.b[by].done=1;w.b.p3.mx=(n++/15|0)%2?-1:1;};
    // 掉下去的人本來就停在洞裡，改看旁邊一直來回走的 p3 停了多久
    const r=still(o,"fall","p3",v=>v[1]===down), stop=r.ms;
    check("大："+name+"停 100 到 140 毫秒",r.at && stop>=100 && stop<=140 && r.dots>=20 && r.dots<=40 && r.shake>=10 && r.shakeEnd<=400,
      "停",stop,"粒子",r.dots,"震",r.shake.toFixed(1),"到",r.shakeEnd,"毫秒");
    const want=by==="p0"?"你把 p1 撞下去":"p1 把你撞下去";
    check("大：寫出"+want,words.includes(want));
  }
}
// 直接在封包裡塞事件，排得出規則下很難湊的間隔
const inject=(o,list)=>{const base=o.w.t+.1;let left=list.map(([d,...v])=>[base+d/1000,v]);
  o.tick=w=>{const due=left.filter(v=>v[0]<=w.t);left=left.filter(v=>v[0]>w.t);for(const [at,v] of due)w.ev.push([v[0],v[1],at,...v.slice(2)]);};};
const bump=(o,d,id,to,by)=>{const a=o.w.b[id],b=o.w.b[to];return [d,"hit",id,900+d,to,a.x,a.y,b.x,b.y,by];};
const span=(o,ms)=>{ // 實際停住的總毫秒：停格中裂磚動畫不走，拿 p3 的步伐相位量
  let total=0,X; const runs=[]; let open=0;
  o.each=N=>{const p=N.players.p3;const on=!!p.still && p.X===X;X=p.X;if(on){total+=4;open+=4;}else if(open){runs.push(open);open=0;}};
  o.run(ms);o.each=null;if(open)runs.push(open);return {total,runs};
};
{
  const walkers=o=>{const tick=o.tick, p=o.w.b.p3;let n=0;
    // p3 來回走，畫面有沒有停看他就知道
    o.tick=w=>{tick(w);if(n++%30===0)p.mx=p.mx>0?-1:1;};};
  const case30=(events)=>{const o=table();for(const b of o.w.list)b.safe=1e9;place(o.w,[[0,0],[48,0],[-48,0],[-150,120]]);inject(o,events(o));walkers(o);return span(o,900);};
  const one=case30(o=>[bump(o,0,"p0","p1","p0")]), two=case30(o=>[bump(o,0,"p0","p1","p0"),bump(o,30,"p0","p2","p0")]);
  check("隔 30 毫秒兩次只停一次",one.runs.length===1 && two.runs.length===1 && two.total<=60 && Math.abs(two.total-one.total)<=4,"一次",one.total,"兩次",two.total);
  const many=case30(o=>Array.from({length:20},(_,i)=>bump(o,i*34,"p1","p0","p1")));
  check("連續被撞不會一直停",many.runs.every(n=>n<=60) && many.runs.length<=2,"0.7 秒撞 20 次，停",many.runs.join("、"),"毫秒");
}
{ // 停格中按鍵
  const o=table(); let got=0, jumped=0;
  for(const b of o.w.list)b.safe=1e9; place(o.w,[[0,0],[48,0]]);
  inject(o,[bump(o,0,"p0","p1",null)]); // 只拿來記撞人者
  o.w.b.p1.safe=0; const t0=F.tile(o.w.g,0,48,0);
  const kick=o.tick; let n=0; o.tick=w=>{kick(w);if(++n===12){t0.at=0;}};
  let age,seen;
  o.each=(N,ev)=>{
    if(!got && ev.some(v=>v[0]==="fall" && v[1]==="p1")) { got=clock; age=N.age; o.fire("pointerdown",1,90,300); o.fire("pointermove",1,130,300); }
    if(got && !jumped && clock>=got+40){jumped=clock;o.fire("pointerdown",2,782,325);seen=N.players.p0;}
    if(got && clock===got+80) o.mid={x:N.players.p0.x,X:N.players.p0.X,age:N.age,hold:!!seen.still};
    if(got && clock===got) o.start={x:N.players.p0.x,X:N.players.p0.X};
  };
  o.run(1200); o.each=null;
  const during=o.sent.filter(m=>m.at>=got && m.at<=got+100);
  check("停格中推桿和跳都當下送出、裁判有收",got && during.some(m=>m.k==="i" && m.x===1) && during.some(m=>m.k==="jump" && m.at===jumped) && o.w.b.p0.jumps===1,"停格後",during.map(m=>m.k+(m.at-got)).join(" "),"起跳",o.w.b.p0.jumps);
  check("停格中腳步照算、倒數照走、只有畫面不動",o.mid?.hold && o.mid.x>o.start.x+8 && o.mid.X===o.start.X && o.mid.age-age>.07,"真的位置走",(o.mid.x-o.start.x).toFixed(1),"畫面走",o.mid.X-o.start.X,"倒數走",(o.mid.age-age).toFixed(3));
}
{ // 歸零，且有沒有效果，裁判那邊一模一樣
  const trace=slow=>{const o=table({slow}), path=[]; ram(1,"p1")(o); const t=o.tick; o.tick=w=>{t(w);path.push(w.b.p0.x,w.b.p1.x,last.P.x,last.P.y);}; o.run(1600); return {o,path,N:last};};
  const a=trace(false), b=trace(true), p=a.N.players;
  const view=a.o, u=Object.values(p).every(p=>p.still===null || p.still===undefined);
  const unit=(p.p1.X-p.p0.X)/(p.p1.x-p.p0.x), lit=whites.length, gone=view.fx.sh===0 && view.fx.off().every(v=>v===0) && !(view.fx.stop>0) && view.fx.p.length===0;
  const quiet=clock-p.p0.kick.at>170 && clock-p.p0.white>85;
  check("效果結束回到原樣",u && gone && quiet && Math.abs(p.p0.X-(422+p.p0.x*unit))<.01,"震動",view.fx.sh,"粒子",view.fx.p.length,"畫面偏差",Math.abs(p.p0.X-(422+p.p0.x*unit)).toFixed(3));
  assert.deepEqual(a.path,b.path); check("開關效果，雙方位置和預測逐格相同",a.path.length>100,a.path.length,"個數值");
  assert(lit>0);
}
{ // 減少動態
  const o=table({slow:true}); place(o.w,[[-20,0],[36,0]]); pit(o,152); pit(o,228); pulses=[]; words=[];
  o.tick=w=>{w.b.p0.mx=w.b.p1.kick||w.b.p0.done?0:1;if(w.b.p1.kick)w.b.p0.done=1;};
  let sh=0, bars=0, hits=0, kept=0; o.each=(N,ev)=>{sh=Math.max(sh,o.fx.sh);bars+=o.e.feel.flash>0;hits+=ev.some(v=>v[0]==="hit"||v[0]==="fall");kept+=Object.values(N.players).some(p=>p.still);};
  o.run(2600);
  check("減少動態：不停不震，仍有閃白、邊條和字",hits>=2 && !o.stops.length && !kept && !sh && !pulses.length && whites.length>0 && bars>0 && words.some(t=>t.includes("撞")),"停",o.stops.length,"震",sh,"閃白格",whites.length);
}
{ // 十人混戰：自己站著護身，別人撞、掉都不震我
  let hits=0,falls=0,sh=0,stops=0,kept=0;
  for(const seed of [5,6,7]) {
    const o=table({n:10,seed,cracks:true,frame:16}); const me=o.w.b.p0; me.safe=1e9;
    o.tick=w=>{for(const b of w.list)if(b!==me)F.bot(w,b.id,1/30);};
    o.each=(N,ev)=>{for(const v of ev){hits+=v[0]==="hit";falls+=v[0]==="fall";}sh=Math.max(sh,o.fx.sh);kept+=Object.values(N.players).some(p=>p.still);};
    o.run(20000); stops+=o.stops.length;
  }
  check("十人混戰，別人的事件不停不震我的畫面",hits>3 && falls>10 && !sh && !stops && !kept,"別人相撞",hits,"掉落",falls);
}
{ // 十人每格成本，只印數字；前後對照寫在報告
  const wall=process.hrtime.bigint(), o=table({n:10,cracks:true,frame:16}); o.tick=w=>{for(const b of w.list)F.bot(w,b.id,1/30);};
  let n=0;o.each=()=>n++;o.run(30000);console.log("十人整桌（含裁判與封包）每格",(Number(process.hrtime.bigint()-wall)/1e6/n).toFixed(3),"毫秒");
}
assert.deepEqual(bad,[]);
console.log("踩空打擊手感 PASS");
process.exit(0);
