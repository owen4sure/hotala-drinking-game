// 拔河：拍子判定、作弊擋掉、人數不同要公平、每局有結果
import assert from "node:assert/strict";
import * as G from "../shared/tug.js";
const { BEATS, MASH, END } = G; assert.equal(BEATS.length, 8); for (let i = 1; i < 8; i++) assert(BEATS[i] - BEATS[i - 1] >= .5); assert(END < 14); assert.equal(END-MASH,5); assert(!G.judge(BEATS[0]-.27).near); assert(G.force(G.judge(BEATS[0]-.21).q)>0);
BEATS.forEach((b, i) => { assert.deepEqual([G.judge(b).i, G.judge(b).q], [i, 2]); for (const d of [-.09,.13,.15,.19,.2]) assert.equal(G.judge(b+d).q, 2);
  assert.equal(G.judge(b+.21).q,1);
  assert.equal(G.judge(b-.091).q,1); assert.equal(G.judge(b - .2).q, 0); });
{ const w = G.newTug(["a"], ["b"]); G.step(w, BEATS[0]); assert(G.hit(w, "b", 0, 2)); assert(!G.hit(w, "b", 0, 2)); assert(!G.hit(w, "b", 5, 2)); assert(!G.hit(w, "x", 0, 2)); assert(!G.hit(w, "__proto__", 0, 2)); assert(!G.hit(w, "a", 0, 9)); assert(w.pos > 0); G.mash(w, "a", 6); assert(w.pos > 0, "還沒到狂點就能點"); while (w.t < MASH + 1) G.step(w, 1 / 30); for (let i = 0; i < 99; i++) G.mash(w, "a", 8); assert(w.p.a.m <= 20, "連點器"); }
// skill：每拍拉中的準度；rate：狂點每秒幾下
const play = (A, B) => { const w = G.newTug(A.map((_, i) => "a" + i), B.map((_, i) => "b" + i)), P = [...A.map((s, i) => ["a" + i, s]), ...B.map((s, i) => ["b" + i, s])]; let bi = 0, n = 0; while (!G.done(w) && n++ < 1200) { G.step(w, 1 / 30); while (bi < 8 && w.t >= BEATS[bi] + .1) { for (const [id, s] of P) { const r = Math.random(); G.hit(w, id, bi, r < s ? 2 : r < s + .35 ? 1 : 0); } bi++; } if (w.t > MASH && w.t < END) for (const [id, s] of P) if (Math.random() < (5 + s * 4) / 30) G.mash(w, id, 1); } assert(G.done(w), "沒結束"); return [w.win, w.t]; };
const rate = (A, B, n = 1500) => { let b = 0, t = 0; for (let i = 0; i < n; i++) { const r = play(A, B); b += r[0] > 0 ? 1 : r[0] ? 0 : .5; t += r[1]; } return [b / n, t / n]; };
const f = n => Array(n).fill(.45); for (const [a, b] of [[1, 1], [3, 3], [2, 3], [1, 4], [5, 6]]) { const [r, t] = rate(f(a), f(b)); console.log(`${a} 對 ${b}　紅隊贏 ${(r * 100).toFixed(0)}%　平均 ${t.toFixed(1)} 秒`); assert(r > .38 && r < .62, "人數不同不公平"); }
{ const [r] = rate([.4, .4], [.7, .7]); console.log("準的隊贏", (r * 100).toFixed(0) + "%"); assert(r > .8); }
{ const w = G.newTug(["a", "b"], ["c", "d"]); while (!G.done(w)) { G.step(w, 1 / 30); for (const i of "abcd") G.bot(w, i); } assert(Object.values(G.result(w).taps).every(n => n > 10)); }
{ const w = G.newTug(["a"], ["b"]); let n = 0; while (!G.done(w)) { G.step(w, 1 / 30); n++; } assert.equal(G.result(w).pos, 0); assert(n / 30 < 17); }
console.log("拔河 PASS");
{
 const w=G.newTug(["a","b","c","d","e"],["f","g","h","i","j"]);
 G.step(w,MASH+.2);G.mash(w,"f",1);G.step(w,5.3);
 assert.equal(w.win,1);assert.equal(G.result(w).pos,.2);
 assert.deepEqual(G.snap(w).n,G.result(w).taps);
 const q=G.newTug(["a"],["b"]);q.p.a.on=false;G.step(q,.03);
 assert.equal(q.win,1);assert(G.result(q).quit);
 const z=G.newTug(["a"],["b"]);for(const [i,t] of BEATS.entries()){
   G.step(z,t-z.t);assert(G.hit(z,"a",i,2));assert.equal(z.win,null);
 }
 G.step(z,MASH-z.t+.5);G.mash(z,"a",5);assert.equal(z.win,-1);
 const last=G.snap(z);G.mash(z,"b",6);assert.deepEqual(G.result(z).taps,last.n);
}
for (let seed=0;seed<7;seed++) {
  const w=G.newTug(["beat"],["spam"],seed,true);
  let i=0,next=0;
  while(w.win===null) {
    G.step(w,1/60);
    if(w.t>=w.beats[i]) assert(G.hit(w,"beat",i++,2));
    if(w.t>=next && next<END) {
      const r=G.judge(next,w.beats);
      if(next>=MASH) G.mash(w,"spam",1);
      else if(r.near) G.hit(w,"spam",r.i,r.q);
      next+=1/14;
    }
  }
  assert.equal(w.p.beat.n,40);
  assert(w.p.spam.n<40 && w.win===-1);
  assert(w.t>=END+.3);
}
{
  const w=G.newTug(["a"],["b"],0,true);
  for(const [i,t] of w.beats.entries()){
    G.step(w,t-w.t);assert(G.hit(w,"a",i,2));
  }
  G.step(w,MASH-w.t+.5);G.mash(w,"a",5);assert.equal(w.win,null);
  G.step(w,4.96);assert.equal(w.win,-1);
}
{
  // 裝置合併連點封包，不影響同樣手數的分數。
  const w=G.newTug(["a"],["b"],1,true);
  G.step(w,END);
  for(let n=0;n<70;n++) G.mash(w,"a",1);
  for(let n=0;n<70;n+=7) G.mash(w,"b",7);
  assert.equal(w.p.a.n,w.p.b.n);
  assert.equal(w.p.a.n,G.mashPoints(70));
  for(let n=1;n<=70;n++) assert([0,1].includes(G.mashPoints(n)-G.mashPoints(n-1)));
  assert(G.mashPoints(70)<8*G.force(2));
}
{
  const w=G.newTug(["a","b"],["c"]);
  G.step(w,MASH+.5);
  G.mash(w,"b",6);
  G.mash(w,"c",5);
  assert.deepEqual(G.snap(w).counts,[0,6,5]);
  assert.equal(w.p.b.n,5);
  G.mash(w,"b",1);
  assert.equal(w.p.b.n,6);
  G.step(w,5);
  G.step(w,1.99);
  assert(!G.done(w));
  G.step(w,.01);
  assert(G.done(w));
}
