// 端酒不灑：難度、存活秒數、杯子互撞、撞擊時間不受操作影響、每支手機算出來一樣
import assert from "node:assert/strict";
import { trayBot, balance, newTray, trayTick, trayScore, CUPS, CR, TRAY_LIMIT } from "../shared/mini.js";
const seedOf = i => Math.imul(i, 2654435761) >>> 0, mid = (a, k, p = .5) => a.map(x => x[k]).sort((x, y) => x - y)[Math.floor(a.length * p)], R = {};
for (const [name, ms, noise, gain] of [["手拙", 260, .32, .8], ["一般", 180, .18, 1], ["高手", 100, .06, 1.2]]) { const a = Array.from({ length: 600 }, (_, i) => balance(seedOf(i), i + 10000, ms, noise, gain)); R[name] = a; console.log(name, "成績", mid(a, "n", .1), mid(a, "n"), mid(a, "n", .9), "撐", mid(a, "t"), "秒"); }
assert.equal(TRAY_LIMIT,20); assert.ok(mid(R.手拙,"t") > TRAY_LIMIT*.75);
assert.ok(mid(R.高手,"t") > mid(R.一般,"t") && mid(R.一般,"t") > mid(R.手拙,"t"));
assert.ok(mid(R.高手,"n") > mid(R.一般,"n") && mid(R.一般,"n") > mid(R.手拙,"n"));
for (let seed = 0; seed < 150; seed++) {
  const a = newTray(seed), b = newTray(seed), c = newTray(seed); let last = 0;
  while (!a.done) {
    assert.ok(a.next - last >= 300 && a.next - last <= 500); const next = a.next, p = [a.dx * a.push, a.dy * a.push];
    while (a.tick < next && !a.done) {
      const far = w => w.c.filter(q => q.on).sort((p, q) => Math.hypot(q.x, q.y) - Math.hypot(p.x, p.y))[0] || { x: 0, y: 0 }, f = far(b), ix = -1.6 * f.x, iy = -1.6 * f.y;
      trayTick(a, 0, 0); if (!b.done) trayTick(b, ix, iy); if (!c.done) trayTick(c, ix, iy);
      if (a.tick === next - 60 && !b.done) assert.deepEqual([b.next, b.dx * b.push, b.dy * b.push], [next, ...p], "撞擊不能受操作影響");
      assert.equal(a.c.length, CUPS.filter(k => k < a.tick).length, "加杯的時間"); const on = a.c.filter(q => q.on); assert.ok(on.every(q => Number.isFinite(q.x + q.y + q.vx + q.vy) && q.x * q.x + q.y * q.y < 1), "還在盤上的位置"); for (const q of on) for (const r of on) if (q.i < r.i) assert.ok(Math.hypot(q.x - r.x, q.y - r.y) > CR * 1.2, "杯子疊在一起");
    }
    last = next;
  }
  assert.ok(!a.n, "都不動一定會掉光"); assert.equal(trayScore(a), a.tick); assert.deepEqual([b.c, b.tick], [c.c, c.tick], "同樣操作要一樣結果"); assert.ok(b.tick <= TRAY_LIMIT * 100);
}
console.log("端酒不灑 ok");

for (let seed = 1; seed <= 20; seed++) {
  const [, total, ms, times] = trayBot({ rnd: () => seed }, { seed });
  assert.equal(times[times.length-1][1],total);
  assert.deepEqual(times.slice(0,8).map(r=>r[0]),Array.from({length:8},(_,i)=>(i+1)*250));
  assert(times.every(([t,n]) => t<=ms+.001 && t===n%10000*10));
}

// 換人時盤面轉九十度，同一手勢轉向後，結果要相同。
for(let seed=0;seed<40;seed++){
  const a=newTray(seed),b=newTray(seed,1);
  while(!a.done && !b.done) {
    const x=-.12*Math.cos(a.tick/200),y=-.12*Math.sin(a.tick/200);
    trayTick(a,x,y);trayTick(b,-y,x);
    assert.equal(trayScore(a),trayScore(b));
  }
  assert.equal(a.done,b.done);
}

// 舊版保留前三欄，新版能按同一局的種子看見實際杯位和來客。
import { trayFrame, readTray } from "../shared/mini.js";
import { Table, freshState } from "../shared/engine.js";
for(let seed=1;seed<=20;seed++) {
  const a=newTray(seed), remote=newTray(seed);
  assert.equal(readTray(remote,[100,99,0,0]),false);
  while(!a.done) {
    const cup=a.c.find(q=>q.on);
    trayTick(a,cup?-cup.x:0,cup?-cup.y:0);
    if(a.tick%25 && !a.done) continue;
    const data=trayFrame(a);
    assert.equal(data.length,6);
    assert.equal(data[0],trayScore(a));
    assert.equal(data[2],+a.done);
    assert(readTray(remote,data));
    assert.equal(remote.next,a.next);
    assert.equal(remote.dx,a.dx);
    for(const c of remote.c) {
      const real=a.c[c.i];
      assert(real.on && Math.hypot(real.x-c.x,real.y-c.y)<.006);
    }
  }
  const b=newTray(seed);
  trayTick(b,0,0);
  b.c[0].vy=1.5;
  for(let i=0;i<10;i++) trayTick(b,0,-1);
  assert(b.c[0].vy<0);
  trayTick(b,0,0);
  assert.equal(b.ay,0);
}
{
  const T=new Table(freshState("room"));
  let now=1e9; T.now=()=>now;
  for(const i of ["a","b","c"]) T.addPlayer(i,i,[0,0]);
  T.act("a","lob","tray"); T.act("a","start");
  now=T.S.g.due; T.pump();
  const g=T.S.g;
  now+=2200; T.act("a","score",[220,g.seed,"idle",0],g.r);
  assert.equal(g.stop-g.since,20000);
  now+=17800;
  T.act("b","score",[12000,g.seed,"played",0],g.r);
  T.act("c","score",[180,g.seed,"played",0],g.r);
  assert.deepEqual(g.lose,["a"]); assert.equal(T.P("c").sips,0);
}
console.log("觀戰、反推、全桌同時計時與未出手 PASS");
for(const held of [0,4800,4890]) {
  const T=new Table(freshState("room"));
  let now=1e9; T.now=()=>now;
  for(const i of ["a","b"]) T.addPlayer(i,i,[0,0]);
  T.act("a","lob","tray"); T.act("a","start");
  now=T.S.g.due; T.pump();
  const g=T.S.g;
  now+=20000;
  T.act("a","score",[12000,g.seed,"played",held],g.r);
  T.act("b","score",[12000,g.seed,"played",4800],g.r);
  assert.deepEqual(g.lose,held>4800?["b"]:[]);
}
