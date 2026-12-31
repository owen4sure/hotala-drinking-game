// node test/dodge.feel.mjs。只測躲避球，時間、封包與觸控都可重播。
import assert from "node:assert/strict";
import * as D from "../shared/dodge.js";
import { FK } from "../shared/arena.js";
globalThis.document = {};
globalThis.matchMedia = () => ({ matches: false });
globalThis.addEventListener = globalThis.removeEventListener = () => {};
const { DodgeSync, dodge } = await import("../js/dodgeview.js");
const make = (map = 0) => D.newDodge([{ id: "a" }, { id: "b" }], false, map);
const dt = 1 / 60;
for (let map = 0; map < 3; map++) {
  const w = make(map), b = w.b.a, x = b.x;
  b.mx = 1; D.move(b, dt);
  assert.equal(b.x - x, D.SPEED * dt);
  b.mx = -1; D.move(b, dt); assert.equal(b.x, x);
  b.x = D.LANE + D.R; b.my = .6; b.mx = -.8;
  const y = b.y; D.move(b, dt);
  assert.equal(b.x, D.LANE + D.R); assert(Math.abs(b.y - y - .6 * D.SPEED * dt) < 1e-8);
}
for (const k of [1,2,3,4]) for (const a of [0,.2,-1.3,Math.PI]) for (const power of [0,.5,1]) {
  const target = { x: 700, y: 150 }, paths = D.preview(k, 200, 340, a, power, target);
  const shots = D.volley(k, 200, 340, a, power);
  assert.deepEqual(shots,D.volley(k,200,340,a));
  assert.equal(paths.length, shots.length);
  shots.forEach((s,i) => {
    assert.equal(s.rad, D.RAD);
    while (!D.fly(s, 1/90, target)) assert(s.d < 1200);
    const [x,y] = paths[i][paths[i].length-1];
    assert(Math.hypot(x-s.x, y-s.y) < 1e-6);
  });
}
{
  const on = {}, bind = (k,f) => on[k] = f, sent = [], w = make();
  const v = dodge({ W:844, H:390, me:"a", g:{map:0}, on:bind, fx:{stop:.08},
    live:() => true, el:{ getBoundingClientRect:() => ({left:0, top:0}) },
    sess:{on:bind,live:m => sent.push(m)} });
  const touch = (type,id,x) => on[type]({ type, pointerType:"touch", pointerId:id, clientX:x, clientY:317, preventDefault() {} });
  w.b.a.ball = 1;
  on.w({k:"dodge",at:0,...D.snap(w)});
  touch("pointerdown",1,62); touch("pointermove",1,77);
  touch("pointerdown",2,780); touch("pointermove",2,725); touch("pointermove",2,780); touch("pointerup",2,780);
  v.step(null,dt,844,390);
  assert.deepEqual(sent.map(m=>m.k),["i"]);
  assert.equal(sent[0].x,1);
  touch("pointerdown",2,780); touch("pointerup",2,780);
  assert.equal(sent[sent.length-1].k,"f"); assert.equal(sent[sent.length-1].a,0);
  v.end();
}
{
  const w = make(), n = new DodgeSync("a",false,0,()=>{});
  w.b.a.ball = 1;
  n.push({at:0,...D.snap(w)},0); n.step(0,dt,0,0);
  n.press(1); n.release(null,1);
  assert.equal(n.shots.L.length,1);
  const p = n.players.a;
  n.step(17,dt,1,0);
  assert(Math.abs(p.ph - D.SPEED * dt * Math.PI * 2 / 94) < 1e-8);
}
console.log("三圖首格、反向、沿牆、48 組球路、半推、取消、當格發射、步幅 PASS");
// 單程 120 ms，加減 30 ms 抖動，雙向各有 2% 機會丟包。
let seed = 75;
const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
let drops = 0, total = 0, back = 0, peak = 0, frames = 0, jerks = 0;
for (let j = 0; j < 12; j++) {
  const w = D.newDodge([{id:"a"},{id:"b"}], false, j%3, rand), q = [], at = [0,0];
  let now = 0, prev;
  w.b.a.x = 500;
  function packet(i, f) {
    total++;
    if (rand() < .02) { drops++; return; }
    at[i] = Math.max(at[i], now + 120 + (rand() - .5) * 60);
    q.push([at[i],f]);
  }
  const n = new DodgeSync("a",false,j%3,m => packet(0,() => D.input(w,"a",m)));
  for (let i = 0; i < 1200; i++) {
    now = i * 1000 / 60;
    for (let k = 0; k < q.length;) if (q[k][0] <= now) q.splice(k,1)[0][1](); else k++;
    if (!(i%2)) {
      D.step(w,1/30);
      const m = {at:now, ...D.snap(w)};
      packet(1,() => n.push(m,now));
    }
    if (!n.P) continue;
    const dx = Math.floor(i/48)%2 ? -1 : 1;
    n.step(now,dt,dx,0);
    const x = n.players.a.x;
    if (prev != null) {
      const v = (x-prev) * dx;
      frames++;
      if (v < -.1) back++;
      if (Math.abs(v) > 6) jerks++;
      peak = Math.max(peak,Math.abs(v));
    }
    prev = x;
  }
}
console.log({total,drops,frames,back,peak,jerks});
assert.equal(back,0); assert.equal(jerks,0);
// 同種子輪換四個造型，實際重跑每場，排除出生點偏差。
for (const team of [false,true]) {
  const wins = [0,0,0,0];
  let longest = 0, first = 0, throws = 0, hit = 0;
  for (let j=0;j<30;j++) for (let k=0;k<4;k++) {
    let seed = j+1, last = 0;
    const w = D.newDodge(FK.map((_,i)=>({ id:"p"+i, tm:i%2, f:FK[(i+k)%4] })),team,j%3,
      () => (seed=seed*16807%2147483647)/2147483647);
    while (!D.done(w) && w.t < 120) {
      if (w.phase!=="play") last=w.t;
      for (const b of w.list) D.bot(w,b.id,1/30);
      D.step(w,1/30);
      for (const e of w.ev) {
        if (e[0]==="hit") hit++;
        if (e[0]==="s" || e[0]==="round") {
          if (!last) first=Math.max(first,w.t);
          longest=Math.max(longest,w.t-last); last=w.t;
          if (e[0]==="s") throws++;
        }
      }
      w.ev.length=0;
    }
    assert(D.done(w));
    for (const b of D.result(w).slice(0,team?2:1)) wins[FK.indexOf(b.f)]++;
  }
  console.log({team,wins,first,longest,throws,hit});
  assert(Math.max(...wins)-Math.min(...wins)<=120*.06);
  assert(first<30 && longest<=6);
}

// 方向不影響選敵，距離交錯立即換人，倒地和免傷不鎖。
{
  const w=D.newDodge(["a","b","c","d"].map(id=>({id})),false);
  w.list.forEach((b,i)=>Object.assign(b,{x:[450,380,620,640][i],y:300}));
  const n=new DodgeSync("a",false,0,()=>{});
  n.push({at:0,...D.snap(w)},0);
  const {a,b,c,d}=n.players;
  assert.equal(n.target(a),b);
  b.x=180; d.x=615; assert.equal(n.target(a),d);
  d.x=555; assert.equal(n.target(a),d);
  a.face=Math.PI; assert.equal(n.target(a),d); assert.equal(n.aim(0),0);
  b.hp=0; d.latest[21]=1; assert.equal(n.target(a),c);
}
// 末秒只收已接觸的球，未到的球不計，計分板留兩秒。
for (const dist of [90,140]) {
  const w=make(), [a,b]=w.list;
  w.left=.05;
  Object.assign(a,{x:300,ball:1}); b.x=a.x+dist;
  D.input(w,a.id,{k:"f",a:0});
  D.step(w,.05);
  assert.equal(a.k,+(dist===90));
  assert(!w.shots.length && b.hp===+(dist===140));
  D.step(w,1.99); assert(!D.done(w));
  D.step(w,.01); assert(D.done(w));
}
console.log("瞄準方向、回頭、末秒觸球與停留 PASS");
// 不同往返延遲下，空手不能攔下飛球。
for (const lag of [6,10,16]) for (let tick=0;tick<32;tick++) {
  const w=make(),[a,b]=w.list;
  w.floor=[]; a.ball=1; a.x=300; b.ball=0; b.x=620;
  D.input(w,"a",{k:"f",a:0});
  for(let j=0;j<tick;j++) D.step(w,1/30);
  const sent=[], n=new DodgeSync("b",false,0,m=>sent.push(m));
  n.push({at:0,...D.snap(w)},0); n.play.rtt=lag*1000/30;
  n.press(0); assert.equal(sent.length,0);
  for(let j=0;j<lag+30;j++) D.step(w,1/30);
  assert.equal(a.k,1); assert.equal(b.falls,1);
}

// 實際推桿事件經過方向換算與送包，半秒內只允許邊線截斷分量。
{
  let cases=0, worst=0;
  const [l,r,t,u]=D.bounds();
  for (const [W,H] of [[360,640],[375,553],[390,760],[844,390]]) {
    const port=W<H, squash=(H-36)/(port ? D.W : D.H)/(W/(port ? D.H : D.W));
    for (let deg=0;deg<360;deg++) {
      const on={},bind=(k,f)=>on[k]=f,w=make(),p=w.b.a;
      const v=dodge({W,H,me:"a",g:{map:0},fx:{},on:bind,live:()=>true,
        el:{getBoundingClientRect:()=>({left:0,top:0})},sess:{on:bind,live:m=>D.input(w,"a",m)}});
      on.w({k:"dodge",at:0,...D.snap(w)});
      const a=deg*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a);
      for (const d of [0,30]) on[d?"pointermove":"pointerdown"]({pointerId:1,pointerType:"touch",clientX:60+dx*d,clientY:H-60+dy*d,preventDefault(){}});
      v.step(null,dt,W,H); v.end();
      const mx=port ? -dy/squash : dx, my=port ? dx : dy/squash, len=Math.hypot(mx,my);
      for (const x of [l,l+1,221,440,650,r-1,r]) for (const y of [t,t+1,250,390,u-1,u]) {
        p.x=x; p.y=y;
        for(let i=0;i<30;i++) {
          const px=p.x,py=p.y; D.move(p,dt);
          assert((p.x-px)*mx>=-1e-9 && (p.y-py)*my>=-1e-9);
        }
        const cx=Math.min(r,Math.max(l,x+mx/len*135)),cy=Math.min(u,Math.max(t,y+my/len*135));
        assert(Math.hypot(p.x-cx,p.y-cy)<.02);
        if (cx!==l && cx!==r && cy!==t && cy!==u) {
          const X=port?p.y-y:p.x-x,Y=(port?x-p.x:p.y-y)*squash;
          const error=Math.abs(Math.atan2(X*dy-Y*dx,X*dx+Y*dy))*180/Math.PI;
          assert(error<=1);worst=Math.max(worst,error);
        }
        cases++;
      }
    }
  }
  console.log("半秒方向",cases,"組，最大角差",worst);
}

// 實際雙指輸入。向左跑時，右邊唯一對手剛起身也不能朝左空丟。
{
  let total=0, maxError=0;
  for (let lag=0;lag<=250;lag++) for (let i=0;i<36;i++) {
    const on={},bind=(k,f)=>on[k]=f,w=make(),sent=[];
    const [b,o]=w.list, angle=i*Math.PI/18, jitter=lag%2 ? 24 : (lag+i)%25;
    b.ball=1; w.floor=[];
    o.safe=lag%3===0 ? 1 : 0;
    if (lag%3===1) { o.hp=0; o.down=.3; o.kx=o.ky=0; }
    const v=dodge({W:844,H:390,me:b.id,g:{map:0},fx:{},on:bind,live:()=>true,
      el:{getBoundingClientRect:()=>({left:0,top:0})},sess:{on:bind,live:m=>sent.push(m)}});
    const finger=(type,pointerId,clientX,clientY)=>on[type]({type,pointerId,pointerType:"touch",clientX,clientY,preventDefault(){}});
    on.w({k:"dodge",at:0,...D.snap(w)});
    finger("pointerdown",1,90,280);
    finger("pointermove",1,90+30*Math.cos(angle),280+30*Math.sin(angle));
    v.step(null,dt,844,390);
    const move=sent.find(m=>m.k==="i");
    assert(move); D.input(w,b.id,move); D.move(b,dt);
    const expected=Math.atan2(o.y-b.y,o.x-b.x);
    finger("pointerdown",2,780,300);
    for (const type of ["pointermove","pointerup"]) finger(type,2,780+jitter*Math.cos(i+lag),300+jitter*Math.sin(i+lag));
    const shot=sent.find(m=>m.k==="f");
    if (!o.hp || o.safe) {
      assert.equal(shot,undefined); assert.equal(b.ball,1); assert(!D.nearest(w.list,b));
      v.end(); total++; continue;
    }
    assert(shot);
    for (let ms=lag;ms>0;ms-=10) D.step(w,Math.min(ms,10)/1000);
    D.input(w,b.id,shot);
    assert.equal(w.shots.length,1);
    maxError=Math.max(maxError,Math.abs(Math.atan2(w.shots[0].vy,w.shots[0].vx)-expected));
    v.end(); total++;
  }
  assert(maxError<.00001);
  console.log("雙指點丟",total,"組，延遲 0 到 250 ms，最大弧度誤差",maxError);
}
{
  const w=make(),n=new DodgeSync("a",false,0,()=>{});
  n.push({at:0,...D.snap(w)},0); n.step(0,dt,0,0);
  const {a,b}=n.players;
  b.vy=180; assert.equal(n.aim(),0);
  b.latest[6]=1; n.press(2); n.release(null,2); assert(!n.shots.L.length);
  n.latest.floor=[[8,1,250,330],[9,1,600,330]];
  assert.equal(n.groundTarget(a)[0],8);
  a.x=590; assert.equal(n.groundTarget(a)[0],9);
  a.x=260; assert.equal(n.groundTarget(a)[0],8);
  n.latest.floor[0][4]=1; assert.equal(n.groundTarget(a)[0],9);
  n.latest.floor[0][4]=0; n.latest.floor[0][5]=1;
  assert.equal(n.groundTarget(a)[0],9);
  n.latest.floor.shift(); assert.equal(n.groundTarget(a)[0],9);
}
// 兩人交錯，放手前若還沒畫下一格，照最後一個圈出手。
{
  const w=D.newDodge(["a","b","c"].map(id=>({id})),false);
  const [a,b,c]=w.list, sent=[];
  Object.assign(a,{x:500,y:320,ball:1});
  Object.assign(b,{x:650,y:320});
  Object.assign(c,{x:300,y:320});
  const n=new DodgeSync("a",false,0,m=>sent.push(m));
  n.push({at:0,...D.snap(w)},0); n.step(0,dt,-1,0);
  assert.equal(n.lock.id,"b"); n.press(1);
  b.x=900; c.x=400;
  n.push({at:50,...D.snap(w)},50);
  n.release(null,51);
  const f=sent.find(m=>m.k==="f"); assert(f && Math.cos(f.a)>.999);
  D.input(w,"a",f); assert(w.shots[0].vx>0);
}

// 貼身、護盾出手與分隊視角。
{
  const w=D.newDodge(["a","b","c","d"].map(id=>({id})),false);
  for (const p of w.list) Object.assign(p,{x:540,y:330});
  D.step(w,1/30);
  for (const p of w.list) for (const q of w.list) if (p!==q)
    assert(Math.hypot(p.x-q.x,p.y-q.y)>=D.R*2,"四人擠在同一處");
  const [a,b]=w.list;
  Object.assign(a,{safe:1,ball:1});
  assert.notEqual(D.nearest(w.list,b),a);
  D.input(w,a.id,{k:"f",a:0});
  assert.equal(w.shots.length,1);
  assert.equal(a.safe,0);
  const {status,reason}=await import("../js/seen.js");
  const c={S:{game:"dodge"},me:"a",g:{A:["a","c"],B:["b","d"]}};
  assert.equal(status(c,null,[3,2]),"你們贏 1 分");
  assert.equal(reason(c,{...c.g,sc:[2,3]}),"你們輸 1 分");
  assert.equal(status({...c,me:"b"},null,[3,2]),"你們輸 1 分");
}

// 同一幀裡有人更近，點丟仍鎖原本那個人。
{
  const w=D.newDodge(["a","b","c"].map(id=>({id})),false);
  const [a,b,c]=w.list, n=new DodgeSync("a",false,0,m=>D.input(w,"a",m));
  Object.assign(a,{x:500,y:300,ball:1});
  Object.assign(b,{x:640,y:300});
  Object.assign(c,{x:300,y:300});
  n.push({at:0,...D.snap(w)},0); n.step(0,dt,0,0);
  n.press(1); c.x=400;
  n.push({at:50,...D.snap(w)},50); n.step(140,.14,0,0);
  assert.equal(n.target(n.players.a).id,"c");
  assert.equal(n.lock.id,"b");
  n.release(null,141); assert(w.shots[0].vx>0);
}
// 高分者有盾時不鎖定，沒盾時優先打他。
for (const safe of [0,1]) {
  const w=D.newDodge(["a","b","c"].map(id=>({id})),false,0,()=>0);
  const [a,b,c]=w.list;
  Object.assign(a,{x:500,y:300,ball:1,picked:4,th:0});
  Object.assign(b,{x:640,y:300});
  Object.assign(c,{x:250,y:300,k:5,safe});
  w.t=5;
  D.bot(w,a.id,dt);
  assert.equal(w.shots.length,1);
  assert.equal(w.shots[0].vx>0,!!safe);
}
