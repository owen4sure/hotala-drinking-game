// 瓶蓋槍戰。用法：node test/gun.mjs [每組場數] [隊數]
import * as A from "../shared/arena.js";
import { gunTitle, gunGap } from "../js/seen.js";
import * as G from "../shared/gun.js";
import assert from "node:assert/strict";
// 在同一顆子彈通過時，分別改變對手的回溯與現位。
function damage(g, then, now) {
  const w = G.newGun([{ id: "a", tm: 0 }, { id: "b", tm: 1 }], { rnd: () => .5 });
  const s = G.volley(g, 716, 150, 0).find(q => !q.vy);
  Object.assign(w.b.a,{x:716,y:150});
  w.shots.push({ ...s, i: 1, o: "a", lag: .2 });
  Object.assign(w.b.b, { x: 750, y: 150 + now, safe: 0, hs: [[0, 750, 150 + then]] });
  G.step(w, .003);
  return G.HP - w.b.b.hp;
}
assert.equal(damage(0, 40, 78), 0, "已經離開彈道");
assert.equal(damage(0, 45, 20), 0, "回溯位置沒碰到");
assert.equal(damage(0, 40, 44), 0);
assert.equal(damage(0, 40, 56), 0, "現位已閃開");
assert.equal(damage(0, 40, 42), 10, "兩處都碰到瓶蓋");
assert.equal(damage(2, 36, 50), 0, "現位已避開籤身");
assert.equal(damage(1, 41, 41), 0, "散彈擦過");
assert.equal(damage(1, 39, 39), 10);
assert.equal(damage(2, 38, 38), 0, "竹籤擦過");
assert.equal(damage(2, 36, 36), 34);
// 最後一發仍是原槍，下一發直接用瓶蓋。持續射擊也能撿槍。
for (const g of [1,2,3,4]) {
  const w = G.newGun([{id:"a",tm:0},{id:"b",tm:1}]), a=w.b.a;
  Object.assign(a,{g,am:1,trigger:2,firing:2});
  assert(G.fire(w,"a",0,1));
  assert.equal(w.shots[0].g,g);
  assert.equal(a.g,0); assert.equal(a.am,14);
  G.step(w,.2);
  assert(G.fire(w,"a",0,2)); assert.equal(w.shots.at(-1).g,0);
  w.items.push({i:1,k:2,x:a.x,y:a.y});
  G.step(w,1/30);
  assert.equal(a.g,2); assert.equal(a.am,G.GUNS[2].am); assert.equal(w.items.length,0);
}
{
  const w=G.newGun(["a","b","c"].map(id=>({id})));
  assert.equal(w.n,0);
  const a={x:500,y:150,tm:0}, b={x:700,y:150,tm:1,vy:150}, c={x:800,y:150,tm:2};
  const invalid=[{...b,safe:1},{...b,down:1},{...b,tm:0},{...b,x:1121}];
  assert.equal(G.autoAim(a,invalid,G.GUNS[0]),null);
  const [angle,,,target]=G.autoAim(a,[...invalid,c,b],G.GUNS[0]);
  assert.equal(target,b); assert(angle>0 && angle<Math.PI/4);
}
for (const n of [0,2]) {
  const w=G.newGun([{id:"a"},{id:"b"}],{n,rnd:()=>.5});
  assert.equal(w.left,40);
  // 先互換兩次擊倒，三比二即結束。
  for (const [i,id] of ["a","b","a","b","a"].entries()) {
    const foe=id==="a"?"b":"a";
    Object.assign(w.b[id],{x:500,y:150});
    Object.assign(w.b[foe],{x:620,y:150,hp:1});
    assert(G.fire(w,id,0,i+1));
    for(let j=0;j<60;j++) G.step(w,1/30);
    assert.equal(w.b[foe].d,1+Math.floor(i/2));
    assert.equal(!!w.end,i===4);
    assert.equal(G.done(w),false);
    if(i===4) {
      assert.equal(w.left,0);
      for(let j=0;j<6;j++) G.step(w,1/30);
      assert(G.done(w));
    }
  }
  assert.deepEqual(G.result(w).kt,[3,2]);
}
// 舊房間的模式數字不影響單打或分隊的分數。
for (const n of [0, 2, 3]) for (const md of [0, 1, 2]) {
  const w = G.newGun(["a","b","c"].map((id,i) => ({ id, tm: i % (n || 3) })), { md, n, rnd: () => .5 });
  Object.assign(w.b.a, { x: 500, y: 150 });
  Object.assign(w.b.b, { x: 620, y: 150, hp: 1 });
  Object.assign(w.b.c, { x: 800, y: 150 });
  w.left = 10;
  assert(G.fire(w, "a", 0, 1));
  for (let i = 0; i < 6; i++) G.step(w, 1/30);
  assert(w.b.b.down>0 && !w.end);
  assert(!G.fire(w,"b",0,1));
  for(let i=0;i<30;i++) G.step(w,1/30);
  assert(w.b.b.safe>0);
  assert.equal(w.b.b.hp, G.HP);
  assert.equal(w.b.b.down, 0);
  assert(!G.fire(w, "b", 0, 1));
  for(let i=0;i<35;i++) G.step(w,1/30);
  assert(G.fire(w, "b", 0, 1));
  assert.equal(w.sc[0], 1);
  assert.equal(G.result(w).tab[0].k, 1);
  const snap = G.snap(w);
  assert.equal(snap.b[0].length, 20);
  assert.equal(snap.b[0][14], 0);
  assert(snap.e.some(v => v[0] === "ko" && v[1] === "b" && v[2] === "a"));
  assert(snap.e.some(v => v[0] === "up" && v[1] === "b"));
}

{
  const w=G.newGun(["a","b","c","d"].map((id,i)=>({id,tm:i%2})),{n:2});
  const {a,b}=w.b;
  w.sc[0]=a.k=w.goal-1;
  Object.assign(a,{x:500,y:150}); Object.assign(b,{x:620,y:150,hp:1});
  assert(G.fire(w,"a",0,1));
  for(let i=0;i<6;i++)G.step(w,1/30);
  assert(w.end && !G.done(w) && w.sc[0]===w.goal);
  assert.equal(G.snap(w).kills[0],w.goal);
  assert.equal(G.autoAim(a,[{tm:1,x:950,y:150}],G.GUNS[0]),null);
}
{
  const w=G.newGun(Array.from({length:10},(_,i)=>({id:"p"+i,tm:i%2})),{n:2});
  assert.equal(w.goal,8);
  w.sc[0]=w.b.p0.k=w.goal-1;
  Object.assign(w.b.p0,{x:500,y:150}); Object.assign(w.b.p1,{x:620,y:150,hp:1});
  assert(G.fire(w,"p0",0,1));
  for (let i=0;i<749;i++) G.step(w,1/30);
  assert.equal(w.sc[0],8); assert(!w.end);
  for (let i=0;i<2;i++) G.step(w,1/30);
  assert(w.end && !G.done(w));
  assert.equal(w.ev.filter(e=>e[0]==="win").length,1);
  assert.equal(w.b[w.ev.find(e=>e[0]==="win")[1]].tm,0);
}
// 兩發在空中交會，先倒地的那方也能拿一分。
{
  const w=G.newGun([{id:"a"},{id:"b"}],{n:0,rnd:()=>.5});
  const {a,b}=w.b;
  a.hp=b.hp=1;
  assert(G.fire(w,"a",0,1) && G.fire(w,"b",Math.PI,2));
  for(let i=0;i<14;i++) G.step(w,1/30);
  assert.deepEqual([a.k,b.k,a.d,b.d],[1,1,1,1]);
  assert.deepEqual(w.sc,[1,1]);
  for(let i=0;i<19;i++) G.step(w,1/30);
  assert(a.safe>0 && b.safe>0);
  assert(!G.fire(w,"a",0,3) && !G.fire(w,"b",Math.PI,4));
  assert(Math.hypot(a.x-b.x,a.y-b.y)<=326);
  const x=a.x,y=a.y;
  w.items=[{i:11,x:x+55,y,k:2}]; G.step(w,1/30);
  assert.equal(a.g,0); assert.equal(w.items.length,1);
  w.items[0].x=x; G.step(w,1/30);
  assert.equal(a.g,2); assert(w.ev.some(v=>v[0]==="item" && v[1]==="a" && v[2]===2));
}
for (const gun of G.GUNS) assert(gun.range<=G.VISIBLE);
let contacts=0;
function visible(w,v) {
  if(v[0]!=="hit") return;
  contacts++;
  const shooter=w.b[v[4]], victim=w.b[v[1]];
  for (const [W,H] of [[553,344],[640,328],[760,358],[844,358]]) {
    const {cx,cy,z,sy}=G.gunCamera(victim,W,H);
    const x=(shooter.x-cx)*z+W/2, y=(shooter.y-cy)*sy+H/2+28;
    assert(x>=30 && x<=W-30 && y>=43 && y<=H-12, [W,H,x,y]);
  }
}
const N = +process.argv[2] || 24, TEAMS = +(process.argv[3] ?? -1), rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; let bad = 0, seed = 1;
assert.equal(gunGap([7,7],1),"平手");
assert.equal(gunGap([15,16],1),"你們領先 1 分");
assert.equal(gunGap([15,16],0),"你們落後 1 分");
assert.equal(gunGap([4,5,1],0),"你們落後 1 分");
assert.equal(gunTitle(10,8,15,[15,15]),"下一分決勝");
assert.equal(gunTitle(10,8,15,[7,7]),"下一分決勝");
assert.equal(gunTitle(10,8,15,[0,0]),"達8分且領先");
assert.doesNotMatch(gunTitle(10,8,14,[6,5]),/先到/);
assert.doesNotMatch(gunTitle(10,8,16,[12,11]),/先到/);
// 三張圖隨機選圓角，含正對角心，連續四格不能停在原地。
{
  const random=rng(125);
  for(let i=0;i<10000;i++) {
    A.use(G.GMAP+Math.floor(random()*3));
    const [x,y,w,h]=A.MAP.w[Math.floor(random()*A.MAP.w.length)];
    const sx=random()<.5?1:-1,sy=random()<.5?1:-1;
    const angle=.2+random()*1.17,t=i%5===0?angle:angle+(random()-.5)*.38;
    const b={direct:true,mx:-sx*Math.cos(t),my:-sy*Math.sin(t),
      x:x+(sx>0?w:0)+sx*Math.cos(angle)*34.1,y:y+(sy>0?h:0)+sy*Math.sin(angle)*34.1,cd:0};
    let slow=0;
    for(let j=0;j<10;j++) {
      const X=b.x,Y=b.y;
      A.walk(b,1/30);
      slow=Math.hypot(b.x-X,b.y-Y)<A.SPEED/60?slow+1:0;
      assert(slow<4,"圓角連續四格低於半速 "+i);
    }
  }
}
{
  const w=G.newGun(Array.from({length:10},(_,i)=>({id:"p"+i,tm:i%2})),{n:2,rnd:rng(245)});
  const a=w.b.p0,b=w.b.p1;
  Object.assign(a,{x:500,y:150}); Object.assign(b,{x:500,y:150});
  G.step(w,1/30);
  assert(Math.hypot(a.x-b.x,a.y-b.y)>=2*A.R);
  Object.assign(a,{x:500,y:150,k:15}); Object.assign(b,{x:620,y:150,k:15,hp:1});
  w.sc=[15,15]; w.t=25; w.left=15;
  assert(G.fire(w,a.id,0,1));
  for(let i=0;i<6;i++) G.step(w,1/30);
  const m=G.snap(w);
  assert.deepEqual(m.sc,[16,15]);
  assert.deepEqual(m.finalKO,[a.id,b.id]);
  assert.deepEqual(G.snap(w).finalKO,m.finalKO);
  assert.equal(G.result(w).tab.find(q=>q.id===a.id).lastVictim,b.id);
  assert(w.end && !G.done(w));
}
const bot = (w, id) => G.bot(w, id, 1 / 30);
for (const [n, size] of [[2,2],[2,5],[2,6],[3,2],[3,4],[0,4],[0,10]].filter(m => TEAMS < 0 || m[0] === TEAMS)) for (const map of [0, 1, 2]) {
  const win = Array(n || size).fill(0); let T = 0, K = 0, tie = 0, sc = 0, gap = 0, uses = {}, last = 0;
  for (let i = 0; i < N; i++) {
    const L = Array.from({ length: n ? n * size : size }, (_, k) => ({ id: "p" + k, f: "shrimp", tm: k % (n || 1) })), w = G.newGun(L, { n, map, rnd: rng(seed++) }); let t = 0;
    while (!G.done(w) && t < 240) { for (const id in w.b) bot(w, id); G.step(w, 1 / 30); t += 1 / 30; for (const v of w.ev) visible(w,v); for (const v of w.ev) if (v[0] === "ko") uses[v[4]] = (uses[v[4]] || 0) + 1; const s = G.snap(w); if (s.b.some(b => b.includes(null) || b.some(Number.isNaN))) { bad++; console.log("快照有空值"); } }
    assert(G.done(w) && t <= G.LIMIT + 2.1);
    for (const [i,v] of w.sc.entries()) assert.equal(v, Object.values(w.b).filter(b => b.tm === i).reduce((s,b) => s + b.k,0));
    const r = G.result(w), S = r.sc, hi = Math.max(...S), W = S.filter(v => v === hi).length; if (W > 1) tie++; else win[S.indexOf(hi)]++; T += t; K += r.kt.reduce((a, b) => a + b, 0); sc += Math.max(...r.sc); gap += Math.max(...r.sc) - Math.min(...r.sc); if (t>=G.LIMIT+2) last++;
  }
  const f = win.map(v => Math.round(v / N * 100)); console.log(n ? `${n} 隊各 ${size} 人` : `各打各的 ${size} 人`, "地圖", map, "平均", Math.round(T / N), "秒，每分鐘放倒", (K / T * 60).toFixed(1), "贏的比例", f.join("/"), "平手", tie, "打到時間到", last, "最高分", (sc / N).toFixed(1), "分差", (gap / N).toFixed(1), "槍", Object.entries(uses).map(([k, v]) => k + ":" + Math.round(v / Math.max(1, K) * 100) + "%").join(" ")); if (N >= 40 && n && Math.max(...f) > (n === 2 ? 70 : 55)) bad++;
}
assert(contacts>0); console.log("命中畫面",contacts);
console.log(bad ? `有 ${bad} 項不對` : "槍戰正常"); process.exit(bad ? 1 : 0);
