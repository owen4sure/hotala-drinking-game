import assert from "node:assert/strict";
import { Shots } from "../js/sync.js";
import { Feedback, FX } from "../js/fx.js";

for (const [W,H] of [[375,553],[390,760],[844,390]]) {
  const words = [], pulses = [], bars = [];
  const f = new Feedback(p => pulses.push(p), false);
  const x = {
    save(){}, restore(){}, beginPath(){}, roundRect(){}, fill(){},
    fillText(t,a,b){ words.push([t,a,b]); },
    fillRect(a,b,w,h){ bars.push([a,b,w,h,this.fillStyle]); }
  };
  assert.equal(f.hintAlpha,1);
  f.used = true; f.hint = .25; f.step(.125);
  assert.equal(f.hintAlpha,.5);
  f.step(.2);
  assert.equal(f.hintAlpha,0);
  f.clock(10.1); f.draw(x,W,H);
  assert.equal(bars.length,0);
  for (let s=10;s>=1;s--) {
    f.clock(s); f.clock(s-.2);
    f.draw(x,W,H);
    assert.equal(bars.at(-1)[2], W*s/10);
    assert.ok(bars.at(-1)[3] <= 5);
  }
  assert.deepEqual(pulses,[[12,70,12],10,10,10]);
  f.clock(0); bars.length=0;
  f.impact(false); f.draw(x,W,H);
  const hit = bars.at(-1);
  f.impact(true); f.draw(x,W,H);
  assert.notEqual(hit[4],bars.at(-1)[4]);
  assert.ok(bars.every(([a,,w]) => a+w<=4 || a>=W-4));
  f.score(); f.step(.25); f.score(); f.draw(x,W,H);
  assert.match(words.at(-1)[0],/連拿 2 次/);
  f.down(1.2,"掉下去了"); f.draw(x,W,H);
  assert.match(words.at(-1)[0],/掉下去了.*2 秒回場/);
  f.down(0); f.draw(x,W,H);
  assert.match(words.at(-1)[0],/回來了/);
  const count=pulses.length;
  f.down(0);
  assert.equal(pulses.length,count);
  assert.ok(words.every(([,a,b]) => a===W/2 && b>=H-45));
  f.step(3); words.length=0; f.score(); f.draw(x,W,H);
  assert.equal(words.length,0);
}
for (const me of ["a","b"]) {
  const S = new Shots(me, (s,dt) => { s.x += s.vx*dt; return false; },34);
  const bullet = { x:0,y:0,vx:500,vy:0,rad:8,i:1,o:"a" };
  if (me === "a") S.mine(bullet,1,0); else S.add(bullet,0);
  const frame = () => S.step(.016,0,0,["a","b"],i=>[i==="a"?0:80,0],(a,b)=>a!==b);
  const events = Array.from({length:8},frame).flat();
  assert.equal(events.filter(e=>e[0]==="touch").length,1);
  assert.equal(S.hp("b",0),0);
  const h = S.confirm(["hit","b",10,0,"a",1],{at:650,e:[]});
  assert.equal(S.hp("b",650),10);
  assert.equal(frame().filter(e=>e[0]==="land").length,1);
  assert.ok(Math.abs(h.point.x-80) <= 34+h.point.r);
  assert.equal(S.hp("b",650),0);
}
globalThis.matchMedia = () => ({matches:true});
const fx = new FX();
fx.shake(20); fx.burst(0,0,80); fx.pop("得分",10,20); fx.step(.1);
assert.deepEqual(fx.off(),[0,0]);
assert.ok(fx.p.length<=3);
assert.equal(fx.t[0].y,20);
console.log("倒數、命中、連得、回場位置及減少動態 PASS");
