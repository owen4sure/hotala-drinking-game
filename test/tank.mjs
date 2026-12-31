import { move } from "./lib/play.mjs";
// node test/tank.mjs [每組場數]。只用虛擬時間，不建立瀏覽器、音訊或連線。
import assert from "node:assert/strict";
import * as G from "../shared/tank.js";
import { Table, freshState } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
import { Live } from "../shared/live.js";
globalThis.document = { hidden: true }; globalThis.addEventListener = () => {};
const { TankClient } = await import("../js/tankview.js"), { rng } = await import("../js/fx.js");
const dt = 1 / 30, ids = ["a", "b"], make = seed => G.newTank(ids.map(id => ({ id })), { rnd: rng(seed), map: seed % 3 });
for(let seed=1;seed<=120;seed++){
  const w=make(seed),[a,b]=w.all;
  assert.equal(Math.abs(a.x-b.x),4*G.CELL);
  assert.equal(a.y,b.y);
  assert(!G.direct(w.grid,a.x,a.y,b.x,b.y) && !G.direct(w.grid,b.x,b.y,a.x,a.y));
  assert.equal(w.grid[w.cell(a.x,a.y)]+w.grid[w.cell(b.x,b.y)],0);
}
// 第一包快照未到也能進入倒數。
{
  const {tank}=await import("../js/tankview.js");
  const noop=()=>{};
  document.createElement=()=>({});
  globalThis.removeEventListener=noop;
  try {
    const view=tank({me:"a",g:{ph:"count"},c:{},sess:{on:noop},on:noop,live:()=>false});
    view.step({},dt,844,358);
    view.end();
  } finally {
    delete document.createElement;
    delete globalThis.removeEventListener;
  }
}
// 斜推進窄巷，三種步長、兩軸及兩邊入口。
for (const hz of [30,60,120]) for (const swap of [false,true])
  for (const offset of [-29,-23,-15,15,23,29]) for (const m of [-.8,-.5,.5,.8]) {
    const w=make(1), b=w.b.a;
    w.grid.fill(0);
    for (let j=0;j<w.N;j++) if (j!==4) w.grid[swap ? 4*w.N+j : j*w.N+4]=1;
    Object.assign(b,{x:swap?360+offset:290,y:swap?290:360+offset,mx:swap?m:1,my:swap?1:m});
    for (let i=0;i<1.4*hz;i++) {
      G.drive(b,1/hz,w.grid);
      const along=swap?b.y:b.x, cross=swap?b.x:b.y;
      if (along>294 && along<426) assert(Math.abs(cross-360)<=14.001,"不能穿牆");
    }
    assert((swap?b.y:b.x)>426,"斜推過巷口");
  }
for (const d of [0,35,51]) {
  const w=make(1); w.grid.fill(0);
  w.all.forEach((b,i)=>Object.assign(b,{x:G.R+i*d,y:160,mx:-i}));
  for (let j=0;j<30;j++) {
    G.step(w,dt);
    assert(w.b.a.x>=G.R && w.b.b.x-w.b.a.x>=2*G.R-.001);
  }
}
{
  const {tankTag}=await import("../js/tankview.js");
  for (const [W,H] of [[553,343],[640,328],[760,358],[844,358]]) {
    const used=[{x:W/2,y:21,w:166,h:21},{x:W/2,y:67,w:140,h:31}];
    for (let i=0;i<12;i++) {
      const tag=tankTag(used,[],W,H,W/2,120,64,46);
      assert(tag && tag.x>=64 && tag.x<=W-64 && tag.y>=11 && tag.y<=H-11);
      assert(used.every(q=>Math.abs(tag.x-q.x)>=q.w+tag.w || Math.abs(tag.y-q.y)>=q.h+tag.h));
      used.push(tag);
    }
  }
}
{
  const w=make(18), n=new TankClient("a"), rnd=rng(176);
  w.grid.fill(0); w.layout=w.grid.join("");
  n.push({at:0,...G.snap(w)},0);
  n.frame(0,dt,0,0,()=>{});
  const rival=n.rows.c=n.rows.b.slice(); rival[0]="c";
  n.last.b.push(rival);
  let worst=0;
  for (let i=1;i<=1000;i++) {
    const a=rnd()*Math.PI*2, d=85+rnd()*90, walk=n.walk;
    walk.warp(300+100*rnd(),300+100*rnd());
    n.pos.b=[walk.x+Math.cos(a)*d,walk.y+Math.sin(a)*d];
    n.pos.c=[580,580];
    n.locked=null; n.aim();
    const id=n.aimId;
    assert.equal(id,"b");
    n.pos.c=[walk.x+55,walk.y]; n.locked=null; n.aim();
    assert.equal(n.aimId,"c");
    n.lag=180*rnd(); walk.b.y+=rnd()*15; n.pos.b[0]+=rnd()*15;
    const f=n.shoot(null,i*700,id), shot=n.shots.L.pop();
    const want=Math.atan2(n.pos.b[1]-walk.y,n.pos.b[0]-walk.x);
    const off=Math.atan2(shot.vy,shot.vx)-want;
    worst=Math.max(worst,Math.abs(Math.atan2(Math.sin(off),Math.cos(off)))*180/Math.PI);
    assert.equal(f.a,want);
    n.pending.length=0;
  }
  console.log("移動換人 1000 砲最大角差",worst,"度");
  assert(worst<3);
}
// 坦克體感。空場換向、滑牆、砲口、連發和結算節拍。
{
  const { layout, muzzle } = await import("../js/tankview.js");
  for (const [W,H] of [[375,553],[360,640],[390,760],[844,390]]) {
    const v = layout(W,H);
    assert.equal(v.width,W); assert.equal(v.height,H);
    assert(v.zoom*G.R*2 >= Math.min(W,H)*(v.wide ? .16 : .14));
  }
  const w=G.newTank(["a","b","c"].map(id=>({id})),{rnd:rng(1)}), [a,b,c]=w.all;
  w.grid.fill(0); w.grid[5*w.N+5]=1; w.layout=w.grid.join("");
  Object.assign(a,{x:374,y:440,mx:.6,my:.8});
  G.drive(a,1/60,w.grid); assert(a.x===374 && a.y>442);
  Object.assign(a,{mx:-1,my:0}); G.drive(a,1/60,w.grid);
  assert(a.x<372 && a.vx===-166 && !a.vy);
  Object.assign(a,{x:320,y:440,mx:0}); Object.assign(b,{x:520,y:440}); Object.assign(c,{x:320,y:180});
  const n=new TankClient("a");
  n.push({at:0,...G.snap(w)},0); n.frame(0,1/60,0,0,()=>{});
  assert.deepEqual(muzzle(a.x,a.y,0),[379,440]);
  assert.deepEqual(muzzle(a.x,a.y,Math.PI/2),[320,499]);
  const code=(await import("node:fs")).readFileSync("js/tankview.js","utf8");
  assert.doesNotMatch(code,/sightLine|function guide|while \(ray\.d/);
  assert.equal(n.aim(),-Math.PI/2); assert.equal(n.aimId,"c","隔牆不能鎖定");
  n.grid[5*w.N+5]=0;
  assert.equal(n.aim(),0); assert.equal(n.aimId,"b");
  n.last.ghosts=["b"];
  assert.equal(n.aim(),-Math.PI/2); assert.equal(n.aimId,"c");
  n.last.ghosts=[];
  n.view={cx:320,cy:310,width:300,height:320,z:1};
  assert.equal(n.aim(),-Math.PI/2); assert.equal(n.aimId,"c");
  n.view.width=500; n.hitId="c"; assert.equal(n.aim(),-Math.PI/2);
  n.view.height=40; assert.equal(n.aim(),n.walk.b.dir); assert.equal(n.aimId,undefined);
  for (const ms of [0,600,1200]) {
    assert(n.shoot(0,ms)); assert(!n.shoot(0,ms+599)); w.t=ms/1000; a.cd=0; assert(G.fire(w,"a",0));
  }
  assert.equal(a.cd,.6); assert.equal(n.next,1800);
  w.left=.01; G.step(w,dt);
  for(let i=0;i<59;i++) G.step(w,dt);
  assert(!G.done(w)); G.step(w,dt); assert(G.done(w));
}
// 單程 120 ms，抖動正負 35 ms，雙向獨立丟包。只計空地持續推桿反向。
{
  const rnd=rng(321), queue=[], w=make(2), n=new TankClient("a"), live=new Live({S:{}},()=>{},()=>{});
  w.grid.fill(0); w.layout=w.grid.join(""); w.nextDrop=200;
  Object.assign(w.b.a,{x:440,y:440}); Object.assign(w.b.b,{x:100,y:100});
  live.w=w; live.kind="tank";
  let back=0,frames=0,lost=0,total=0;
  const due=[0,0];
  for(let i=0;i<3600;i++){
    const now=i*1000/60;
    const send=(j,fn)=>{
      total++; if(rnd()<.02){lost++;return;}
      due[j]=Math.max(due[j],now+85+rnd()*70); queue.push([due[j],fn]);
    };
    for(let j=0;j<queue.length;) if(queue[j][0]<=now) queue.splice(j,1)[0][1](now); else j++;
    if(!(i%2)){
      G.step(w,dt); const m={at:now,...G.snap(w)}; send(0,t=>n.push(m,t));
    }
    if(!n.walk) continue;
    const x=n.walk.x, sign=Math.floor(i/70)%2 ? -1 : 1;
    n.frame(now,1/60,sign,0,m=>send(1,()=>live.msg("a",m)));
    if((n.walk.x-x)*sign < -.01) back++;
    frames++;
  }
  console.log("坦克單程120ms ±35ms，漏包",lost,total,"反向",back,frames);
  assert(lost && frames>3500 && !back);
}
function lobby(n, opt, rnd) {
  const T = new Table(freshState("room")); T.rnd = n => rnd() * n | 0;
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "車手" + i, [0, 0]);
  T.act("p0", "lob", "tank"); assert.equal(!!T.act("p0", "opt", opt), opt===0 || opt<3 && n%2===0);
  if (opt === 2) for (let i = 0; i < n; i++) T.act("p0", "side", ["p" + i, i % 2]);
  const start = T.now(); T.now=()=>start;
  assert(T.act("p0", "start")); assert.equal(T.S.g.due-T.S.g.since,3400); assert(T.S.g.since>=start);
  GAMES.tank.tick(T, T.S.g); move(T,"p0"); return T;
}
{
  const failed = [], check = (v, name) => { if (!v) failed.push(name); };
  const field = n => { const w = G.newTank(Array.from({ length: n }, (_, i) => ({ id: "p" + i })), { rnd: rng(1) }); w.grid.fill(0); w.layout = w.grid.join(""); return w; };
  for (const x of [515, 509]) for (const first of [0, 1]) {
    const w = field(2), [a, b] = w.all; w.grid[w.cell(440,440)] = 2; a.x = 372; b.x = x; a.y = b.y = 440;
    for (const i of [first, 1 - first]) G.fire(w, w.all[i].id, i * Math.PI);
    for (let j = 0; j < 12; j++) G.step(w, dt);
    check(a.boxes === 1 && a.dead && !b.dead && w.sc[1] === 1, "1 先撞箱 " + x + "/" + first);
  }
  for (const skip of [20, 150]) {
    const w = field(4), n = new TankClient("p0");
    w.all.forEach((b, i) => { b.x = 100 + i * 140; b.y = i < 2 ? 200 : 500; });
    for (let i = 0; i <= skip + 30; i++) {
      if (i === 1) G.fire(w, "p1", Math.PI);
      G.away(w, "p0", i > 0 && i <= skip, dt); G.step(w, dt);
      const at = i * 1000 / 30, m = { at, ...G.snap(w) };
      if (!i || i > skip) { n.push(m, at); n.frame(at, dt, 0, 0, () => {}); }
    }
    check(w.b.p0.d===1 && !w.b.p0.dead && !n.fallen.p0 && !!n.pos.p0, "10 漏收爆車後回場 " + skip);
  }
  {
    const w = field(2), n = new TankClient("tv"); let landed = 0;
    w.all.forEach((b, i) => { b.x = 300 + i * 300; b.y = 200; });
    for (let i = 0; i < 42; i++) {
      if (i === 1) G.fire(w, "p0", 0); if (i === 6) G.fire(w, "p1", Math.PI);
      G.step(w, dt); const at = i * 1000 / 30, m = { at, ...G.snap(w) }; n.push(m, at);
      landed += n.frame(at, dt, 0, 0, () => {}).filter(v => v[0] === "land").length;
    }
    check(!w.shots.length && landed===2 && w.sc.every(v=>v===1), "16 同歸於盡兩人都得分");
  }
  {
    const w = field(12); let reads = 0;
    w.all.forEach((b, i) => { b.x = 130; b.y = 36 + i * 55; });
    for (let i = 0; i < 8; i++) G.step(w, dt);
    for (const b of w.all) { const hs = b.hs; Object.defineProperty(b, "hs", { get() { reads++; return hs; } }); G.fire(w, b.id, 0, 1, .1); }
    G.step(w, dt); check(w.shots.length === 12 && reads === 24, "20 坦克回溯 " + (reads - 12));
  }
  console.log("坦克回歸 1 10 16 20", failed.length ? failed : "PASS");
  assert.deepEqual(failed, []);
}
// 歷史位置和現位都要在各自的範圍內。
for (const [then, now, hit] of [[34, 67.2, false], [34, 46.1, false], [34, 45, false], [34, 36, false], [34, 35, true], [40, 20, false]]) {
  const w = make(1), { a, b } = w.b;
  w.grid.fill(0); w.t = 1;
  Object.assign(a, { x: 180, y: 400 });
  Object.assign(b, { x: 400, y: 400 + now, hs: [[.8, 400, 400 + then], [1, 400, 400 + then]] });
  G.fire(w, "a", 0, 1, .2);
  w.shots[0].x = 394;
  G.step(w, dt);
  assert.equal(!!b.down, hit, "彈珠距離 " + now);
}
{
  const w = make(1), { a, b } = w.b;
  w.grid.fill(0); w.t = 1;
  Object.assign(a, { x: 400, y: 420, hs: [[.8, 400, 440], [1, 400, 440]] });
  Object.assign(b, { x: 700, y: 700 });
  G.fire(w, "a", 0, 1, .2);
  Object.assign(w.shots[0], { x: 394, y: 400, hops: 1 });
  G.step(w, dt);
  assert(!a.down, "回溯也不能打自己");
}
function checks() {
  assert.deepEqual(GAMES.tank.how, ["左手開車，右手點射白圈或拖曳瞄準", "打爆一台加一分，最高分贏", "最低分的人各喝一口"]);
  const w = make(4), L = new Live({S:{}}, () => {}, () => {}); L.w = w; L.kind = "tank";
  const { a, b } = w.b;
  for (const v of [1e308, -1e308, null, Infinity, NaN, {}, [], "7"]) for (const k of ["f", "i", "bean"])
    L.msg("a", { k, rd: 1, x: v, y: v, a: v, l: v, n: v, s: v, score: 99, hit: "b" });
  assert(w.shots.length <= 1 && !b.down && !w.sc[0] && !G.snap(w).mines.length);
  for (let i = 0; i < 119; i++) G.away(w, "a", true, dt);
  assert(!a.down); G.away(w, "a", true, dt); assert(a.down && !G.fire(w, "a", 1));
  G.away(w, "a", false, dt); assert(!a.down);
  w.shots.length = 0; w.grid.fill(0);
  Object.assign(a, { x: 380, y: 440, cd: 0 }); Object.assign(b, { x: 420, y: 440 });
  assert(G.fire(w, "a", 0)); w.left = .01; const before = G.result(w); for (let i = 0; i < 61; i++) G.step(w, dt);
  assert(G.done(w) && !b.down); assert.deepEqual(G.result(w), before); assert(!G.fire(w, "a", 0));
  const arena = make(1); arena.grid.fill(0);
  const s = G.marble(440, 440, 0, 0); let stop = false;
  for (let i = 0; i < 500 && !stop; i++) stop = G.fly(s, dt, arena.grid);
  assert(stop && s.hops === 1 && s.vx < 0);
  arena.grid[5 * arena.N + 6] = 2;
  const p = G.marble(440, 440, 0, 2); assert(!G.fly(p, .5, arena.grid) && p.x > 560);
  const A = arena.b.a; Object.assign(A, { x: 440, y: 440, power: 1 });
  G.fire(arena, "a", 0); assert.equal(arena.shots.length, 3);
  A.cd = 0; assert(!G.fire(arena, "a", 0)); G.step(arena, .1); assert.equal(A.boxes, 1);
  const self = make(1); Object.assign(self.b.a, { x: 80, y: 40 }); Object.assign(self.b.b, { x: self.W-40, y: self.W-40 });
  G.fire(self, "a", Math.PI); for (let i = 0; i < 20; i++) G.step(self, dt);
  assert.equal(self.b.a.self, 0); assert.equal(self.sc[1], 0); assert(!self.b.a.down);
  const z = G.newTank(["a", "b", "c"].map(id => ({ id })), { rnd: rng(32) });
  Object.assign(z.b.a, { x: 80, y: 40, shield: 1 }); G.fire(z, "a", Math.PI);
  for (let i = 0; i < 20; i++) G.step(z, dt);
  assert(z.b.a.shield && !z.b.a.down); G.fire(z, "a", Math.PI);
  for (let i = 0; i < 20; i++) G.step(z, dt);
  assert(z.b.a.shield && !z.b.a.down);
  const live = new Live({S:{}}, () => {}, () => {}); live.kind = "tank"; live.w = z;
  for (let i = 0; i < 100; i++) G.step(z, dt);
  live.msg("a", { k: "bean", rd: z.rd, x: .5, y: .5 });
  const m = G.snap(z);
  assert(m.b.every(q => q.length === 16 && q[9] === 0));
  assert(!m.e.some(v => v[0] === "lob") && !m.mines.length && m.b[0][13] === -1);
  assert(m.items.length && m.items.every(q => q[2] === 3));
  const shield = make(23), driver = shield.b.a;
  shield.items.push({ x:driver.x, y:driver.y, born:-1, k:3 });
  G.step(shield,dt);
  assert(driver.shield && !shield.items.length && shield.ev.some(e => e[0]==="item" && e[1]==="a"));
  for (const shoot of [false,true]) {
    const q=make(25), [a,b]=q.all; q.grid.fill(0); q.nextDrop=100;
    Object.assign(a,{x:40,y:40}); Object.assign(b,{x:100,y:40});
    q.left=8; G.fire(q,"a",0);
    for(let i=0;i<6 && !b.down;i++) G.step(q,dt);
    assert.equal(a.k,1); assert.equal(q.sc[0],1);
    for(let i=0;i<16;i++) G.step(q,dt);
    assert(b.down && !G.fire(q,"b",0));
    G.step(q,dt);
    assert.equal(Math.hypot(b.x-a.x,b.y-a.y),320);
    assert.deepEqual([b.safe,b.down],[2,0]);
    if (shoot) assert(G.fire(q,"b",0));
    else {
      for (let i=0;i<59;i++) G.step(q,dt);
      assert(b.safe>0); G.step(q,dt);
    }
    assert.equal(b.safe,0);
  }
  const q=make(4); q.grid.fill(0); q.grid[q.cell(440,440)]=2; q.nextDrop=100;
  Object.assign(q.b.a,{x:380,y:440}); Object.assign(q.b.b,{x:q.W-40,y:q.W-40});
  G.fire(q,"a",0); G.step(q,dt); assert.equal(q.grid[q.cell(440,440)],0);
  for(let i=0;i<299;i++) G.step(q,dt);
  assert.equal(q.grid[q.cell(440,440)],0); q.b.a.x=440;
  G.step(q,dt); assert.equal(q.grid[q.cell(440,440)],0);
  q.b.a.x=360; G.step(q,dt); assert.equal(q.grid[q.cell(440,440)],2);
  const T = lobby(4,0,rng(5)); T.P("p1").bot=true;
  const sc=[3,0,0,0], tab=sc.map((n,tm)=>({id:"p"+tm,n,tm}));
  GAMES.tank.over(T,T.S.g,Object.assign(tab,{sc}));
  assert.deepEqual(T.S.sip.who,["p2","p3"]);
  const U=lobby(4,2,rng(6)), g=U.S.g;
  GAMES.tank.over(U,g,Object.assign([3,2,0,0].map((n,i)=>({id:"p"+i,n,tm:i%2})),{sc:[3,2]}));
  assert.deepEqual(g.sc,[3,2]); assert(!g.perPerson); assert.deepEqual(g.lose,["p1","p3"]);
}
// 雙向延遲、抖動、短暫斷流。兩端對同一發的顯示各算一次，連沒播到的也算錯。
function duel(one, jit, spike, seed) {
  const rnd = rng(seed), Q = [], C = ids.map(me => ({ me, client: new TankClient(me), up: 0, dn: 0, stall: 0, turn: 0, cool: 0 }));
  const delay = () => one - Math.log(1 - rnd()) * jit;
  const w = make(seed), live = new Live({S:{}}, () => {}, () => {}); live.kind = "tank"; live.w = w;
  // 半數保留隨機出生點，半數在各張迷宮中央通道迎面交火，避免只測到自爆。
  let placed = false;
  let hits = 0, far = 0, jump = 0, frames = 0, confirmed = 0, moving = 0, bounced = 0, enemy = 0;
  for (let t = 0, ts = 0, tc = 0; t < 64000; t++) {
    for (let i = 0; i < Q.length;) if (Q[i][0] <= t) Q.splice(i, 1)[0][1](t); else i++;
    if (t >= ts && !G.done(w)) {
      const D = (1000 / 30 + (rnd() - .5) * 6) / 1000; ts += D * 1000; G.step(w, D);
      if (!placed && seed % 2 === 0) {
        placed = true;
        Object.assign(w.b.a, { x: 365, y: 440 }); Object.assign(w.b.b, { x: 515, y: 440 });
      }
      const m = G.snap(w); m.at = t + 55555;
      for (const v of m.e) if (v[0] === "hit" && v[3]) confirmed += C.length;
      const data = JSON.stringify(m);
      for (const c of C) {
        if (rnd() < spike / 30) c.stall = t + 260;
        c.dn = Math.max(c.dn, c.stall, t + delay()); Q.push([c.dn, now => c.client.push(JSON.parse(data), now)]);
      }
    }
    if (t < tc) continue; tc += 1000 / 60;
    for (const c of C) {
      const u = c.client, id = c.me === "a" ? "b" : "a", send = o => { c.up = Math.max(c.up, t + delay()); Q.push([c.up, () => live.msg(c.me, o)]); };
      if (!u.my) continue;
      if (t >= c.turn) { c.turn = t + 280 + rnd() * 480; const [x, y] = u.pos[id] || [440, 440]; c.a = Math.atan2(y - u.walk.y, x - u.walk.x) + (rnd() - .5) * 2.5; }
      const E = u.frame(t, 1 / 60, Math.cos(c.a), Math.sin(c.a), send), p = u.pos[id];
      if (p && c.prev) {
        const d = Math.hypot(p[0] - c.prev[0], p[1] - c.prev[1]); frames++; if (d > .4) moving++;
        if (d > G.SPEED / 60 * 3.2 + 9) jump++;
      }
      c.prev = p;
      if (p && t >= c.cool) { const o = u.shoot(null, t); if (o) { send(o); c.cool = t + 540; } }
      for (const [k, victim, by, why, at, s] of E) if (k === "land" && (s || why === "ball")) {
        hits++; if (by !== victim) enemy++; if (s?.hops) bounced++;
        if (!s || !u.pos[victim] || Math.hypot(s.x - at[0], s.y - at[1]) > G.R + G.RAD + 1) far++;
      }
    }
    if (G.done(w) && !Q.length && t > ts + 1000) break;
  }
  return { hits, far: far + Math.abs(confirmed - hits), jump, frames, confirmed, moving, bounced, enemy };
}
function network() {
  for (const [name, one, jit, spike] of [["家用", 12, 4, 0], ["行動", 30, 18, 0], ["壅塞", 45, 45, .25]]) {
    const sum = {};
    for (let j = 0; j < 40; j++) {
      const v = duel(one, jit, spike, j + 101);
      for (const k in v) sum[k] = (sum[k] || 0) + v[k];
    }
    console.log(name, "未碰先爆", sum.far, "/", sum.confirmed, "對手跳動", sum.jump, "/", sum.frames, "反彈命中", sum.bounced, "打中別人", sum.enemy);
    assert(sum.confirmed >= 100 && sum.bounced > 0 && sum.enemy >= 40 && sum.moving > 1000);
    assert(sum.far / sum.confirmed < .03 && sum.jump / sum.frames < .01);
  }
}
function cup(mode) {
  const T = lobby(5, 0, rng(17)), op = (...a) => assert(T.act("p0", "cup", a));
  op("new"); op("ready"); op("mode", mode);
  if(mode==="team"){
    assert(!T.act("p0","cup",["game","tank"]));
    op("set");
    T.drop("p4",false,true);
    T.ids.forEach((id,i)=>assert(T.act(id,"side",i%2)));
    op("ready");
  }
  op("game","tank"); op("go");
  if(mode==="team") T.addPlayer("p4","候補");
  const g = T.S.g, duel = mode === "duel";
  assert.equal(T.S.game, "tank"); assert.equal(g.order.length, duel ? 2 : 4);
  if (!duel) { assert.equal(T.S.bench.length,1); assert(!g.order.includes(T.S.bench[0])); }
  if (duel) assert.deepEqual([...g.order].sort(), [...T.S.only].sort());
  GAMES.tank.tick(T, g); move(T,g.A[0]);
  const L = new Live(T, () => {}, () => {});
  L.sync();
  try {
    const w = L.w;
    assert.equal(w.all.length, duel ? 2 : 4);
    if (duel) L.msg(T.here.find(id => !T.ids.includes(id)), { k: "f", a: 1, rd: 1 });
    L.msg(g.order[0], { k: "f", a: 1, rd: 2 });
    assert.equal(w.shots.length, 0);
    for(const id of g.order)L.msg(id,{k:"i",rd:1,n:1,x:1,y:0});
    const p = T.P(g.A[0]); T.lost(p.id);
    const timeout=p.off+8001; T.now=()=>timeout; T.pump();
    for (let i = 0; i < 122; i++) { L.last = Date.now() - 34; L.loop(); }
    if (duel) {
      assert(!L.w && !g.forfeit && g.void==="few");
      assert.deepEqual(T.S.cup.pt,[0,0]);
      assert(!T.S.sip && !g.lose.length && !T.S.cup.log.length);
      return;
    }
    assert(w.b[p.id] && L.auto.has(p.id)); p.off = 0;
    let back = false; for (let i = 0; i < 54; i++) { L.last = Date.now() - 34; L.loop(); back ||= !w.b[p.id].down; }
    assert(back && !w.b[p.id].out); // 回到場上就好，之後又被轟倒不算
    for(let i=0;i<100;i++){L.last=Date.now()-34;L.loop();}
    w.sc[0] = 2; w.b[g.A[1]].k=2;
    w.left=.01;
    for (let i = 0; i < 61 && L.w; i++) { L.last = Date.now() - 34; L.loop(); }
    assert.equal(g.ph, "end"); assert.deepEqual(T.S.cup.pt, [2, 0]);
    assert.deepEqual([...T.S.sip.who].sort(), [...g.B].sort());
  } finally { L.stop(); }
}
checks(); cup("duel"); cup("team"); network();

function balance(repeats) {
  let games = 0, time = 0, min = Infinity, max = 0;
  const solo = Array(12).fill(0), expected = Array(12).fill(0);
  for (let map = 0; map < G.MAPS.length; map++) {
    const wins = [0, 0]; let count = 0, seconds = 0;
    for (let n = 2; n <= 12; n++) for (let opt = 0; opt < 4; opt++) {
      for (let i = 0; i < repeats; i++) {
        const rnd = rng(1 + i + n * 1000 + opt * 20000 + map * 100000);
        const T = lobby(n, opt, rnd), g = T.S.g, team = (opt === 1 || opt === 2) && n%2===0;
        assert.equal(!!g.A, team);
        const list = [...g.order, ...Object.keys(g.cpu)].map(id => ({ id, tm: g.tms?.[id] }));
        if (team) {
          assert(Math.abs(list.filter(b=>b.tm===0).length-list.length/2)===0);
          if (opt === 2) for (let j = 0; j < n; j++) assert.equal(g.tms["p" + j], j % 2);
        } else assert.equal(list.length, n);
        const w = G.newTank(list, { team, map, rnd });
        assert.equal(w.left,60);
        assert.equal(w.layout,[...w.layout].reverse().join(""));
        assert.equal(new Set(w.all.map(b => b.x + "," + b.y)).size, list.length);
        while (!G.done(w) && w.t<63) {
          for (const b of w.all) G.bot(w, b.id, dt);
          G.step(w, dt);
          for (const b of w.all) assert(b.x >= G.R && b.x <= w.W - G.R && b.y >= G.R && b.y <= w.W - G.R && Number.isFinite(b.dir) && b.am >= 0 && b.am <= 3);
          for (const s of w.shots) assert(Number.isFinite(s.x + s.y) && s.hops <= 1);
          if (w.ev.length) {
            const m = G.snap(w); assert(m.b.every(q => q.every((v, j) => !j || Number.isFinite(v))));
          }
        }
        assert(G.done(w) && !w.left && Math.abs(w.t-62)<1e-6);
        const result=G.result(w), tab=result.filter(b=>!g.cpu[b.id]);
        const scores=w.sc.map((n,i)=>team && g.A.length!==g.B.length ? n/(i?g.B:g.A).length : n);
        const hi=Math.max(...scores), lo=Math.min(...scores);
        assert.equal(w.all.reduce((v,b)=>v+b.d,0),w.sc.reduce((a,b)=>a+b));
        if (hi!==lo) {
          if (team) wins[scores.indexOf(hi)]++;
          else {
            const leaders=result.filter(b=>b.n===hi);
            for (const b of leaders) solo[b.tm]+=1/leaders.length;
            for (let j=0;j<list.length;j++) expected[j]+=1/list.length;
          }
        }
        GAMES.tank.over(T,g,result);
        assert.deepEqual([...(T.S.sip?.who || [])].sort(),tab.filter(b=>scores[b.tm]===lo && lo!==hi).map(b=>b.id).sort());
        count++; games++; seconds += w.t; time += w.t; min = Math.min(w.t, min); max = Math.max(w.t, max);
      }
    }
    const blue = wins[0] / (wins[0] + wins[1]);
    console.log(G.MAPS[map], count, "場，平均", (seconds / count).toFixed(1), "秒，藍紅勝場", wins.join("/"));
    if (repeats >= 5) assert(Math.abs(blue - .5) < .17);
  }
  console.log("各打各的各位置勝場", solo.map(Math.round).join("/"), "期望值", expected.map(Math.round).join("/"));
  if (repeats >= 5) for (const [j, x] of solo.entries()) assert(Math.abs(x - expected[j]) < 4 * Math.sqrt(expected[j]));
  console.log(games, "場", "場均含結束停留", (time / games).toFixed(2), "秒，範圍", min.toFixed(1), max.toFixed(1), "秒");
  assert(time / games >= 20 && time / games <= 65);
}
balance(+process.argv[2] || 5);
