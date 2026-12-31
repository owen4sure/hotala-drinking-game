// 圈著誰就打誰：按下到放開之間，對方躲到牆後或別人更靠近，都朝按下時圈的人。
import assert from "node:assert/strict";
import fs from "node:fs";
const pick=(file,name)=>{ const s=fs.readFileSync(new URL("../js/"+file,import.meta.url),"utf8"), i=s.indexOf("\n  "+name+"("); assert.ok(i>0,name);
  let d=0,j=s.indexOf("{",i); const k=j; do { d+=(s[j]==="{")-(s[j]==="}"); j++; } while(d); return "function "+s.slice(i+3,k)+s.slice(k,j); };
const mark=Function("return "+pick("tankview.js","mark"))();
let worst=0;
for(let n=0;n<1000;n++){
  const r=Math.random, net={walk:{x:r()*900,y:r()*900},pos:{a:[r()*900,r()*900],b:[r()*900,r()*900]},rows:{a:[],b:[]},fallen:{}};
  const a=mark.call(net,"a"), want=Math.atan2(net.pos.a[1]-net.walk.y,net.pos.a[0]-net.walk.x);
  worst=Math.max(worst,Math.abs(a-want)); assert.equal(net.aimId,"a");
}
assert.ok(worst<.001);
const net={walk:{x:0,y:0},pos:{a:[1,1]},rows:{a:[]},fallen:{a:true}};
assert.equal(mark.call(net,"a"),null,"倒下的人不能再瞄"); assert.equal(mark.call(net,undefined),null);
const s=fs.readFileSync(new URL("../js/dodgeview.js",import.meta.url),"utf8");
assert.match(s,/this\.mark=\{p:this\.lock,at:now\}/); assert.match(s,/this\.mark\.p : null/);
console.log("PASS 圈到誰就朝誰");
{
  // 圈著的人照現在的走法移動，點射打得中的比例。
  const G=await import("../shared/tank.js"), lead=Function("G","return "+pick("tankview.js","lead"))(G);
  const grid=Array(G.N*G.N).fill(0); let seed=5; const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const rate=on=>{ let hit=0,n=0; for(let i=0;i<2000;i++){
    const me={x:G.W/2,y:G.W/2}, a=rnd()*7, d=120+rnd()*220, w=rnd()*7, q=[me.x+Math.cos(a)*d,me.y+Math.sin(a)*d], v=[Math.cos(w)*G.SPEED,Math.sin(w)*G.SPEED];
    const straight=Math.atan2(q[1]-me.y,q[0]-me.x), z=on?lead.call({walk:me,pos:{x:q},speed:{x:v},grid},"x",straight):straight;
    n++; for(let t=0;t<1.4;t+=1/120){ const X=q[0]+v[0]*t,Y=q[1]+v[1]*t,b=[me.x+Math.cos(z)*G.BALL*t,me.y+Math.sin(z)*G.BALL*t]; if(Math.hypot(b[0]-X,b[1]-Y)<G.R+G.RAD){hit++;break;} } }
    return hit/n; };
  const before=rate(false), after=rate(true); console.log("移動中的人，點射命中",before.toFixed(2),"→",after.toFixed(2)); assert.ok(after>.9 && before<after);
}
