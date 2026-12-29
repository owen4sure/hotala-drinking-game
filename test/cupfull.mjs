import { GAMES } from "../shared/games.js";
import assert from "node:assert/strict";
import { Table, freshState, available, sides, cupPool } from "../shared/engine.js";

let clock = 1e12, seed = 3819;
const failures = new Set();
function check(ok, msg) { if (!ok) failures.add(msg); }
function table(n) {
  const T = new Table(freshState("room"));
  T.now = () => clock;
  T.rnd = n => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) >>> 8) % n;
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "隊員" + i);
  assert(T.act("p0", "cup", ["new"]));
  return T;
}
let games = 0, rounds = 0, draws = 0, repeats = 0, unused = 0, seats = 0, maxGap = 0, missed = 0;
for (const n of [4, 6, 7, 10, 12]) for (let z = 0; z < 48; z++) {
  const T = table(n), S = T.S, C = S.cup, op = (...args) => assert(T.act(S.host, "cup", args));
  const ids = available(S), change = z >= 36;
  op("name", [0, "這支隊名一定超過八個字"]);
  assert.equal(C.name[0], "這支隊名一定超過");
  assert(!T.act("p1", "cup", ["new"]));
  assert(!T.act("p0", "side", ["p1", 2]));
  if (z % 2) ids.forEach((id, i) => assert(T.act(id, "side", i % 2)));
  else op("shuf");
  assert(T.act("p1", "dry", 1));
  op("to", [5,10,15][z % 3]);
  op("ready");

  if (change) {
    assert(T.act("p0", "host", "p1"));
    assert(!T.act("p0", "cup", ["game", "stack"]));
    const gone = sides(S)[1 - S.side.p1];
    gone.forEach(i => T.lost(i));
    assert(!T.act("p1", "cup", ["go"]));
    gone.forEach(i => T.addPlayer(i));
  }
  const pt = [0,0], count = {}, seen = new Set();
  let last = [];
  for (let r = 0; C.ph !== "over"; r++) {
    assert(r < 50);
    const duel = r % 2 === 1;
    if (C.mode !== (duel ? "duel" : "team")) op("mode", duel ? "duel" : "team");
    if (change && r === 1) {
      const id = C.pair.find(i => i !== S.host);
      T.drop(id, false, true);
      op("go");
      assert(!S.game && !C.pair.includes(id));
      T.addPlayer(id);
    }
    op("game", r % 3 ? "stack" : "order");
    op("go");
    const g = S.g;
    assert.equal(g.ph, "count");
    if (change && !r) {
      T.lost("p0"); T.addPlayer("p0");
      if (n < 12) { T.addPlayer("late"); assert(!g.ids.includes("late")); }
    }
    clock = g.due; T.pump(); clock += 6000;
    assert.equal(g.ph, "play");
    if (duel && !change) {
      for (const id of C.pair) {
        if (last.includes(id)) repeats++;
        count[id] = (count[id] || 0) + 1;
      }
      last = [...C.pair];
    }
    const w = r === 1 || r % 7 === 6 ? null : T.rnd(2);
    for (const id of g.ids) {
      seen.add(id);
      T.act(id, "score", S.side[id] === w ? 4 : 1, g.r);
    }
    assert.equal(g.ph, "end");
    rounds++;
    if (w === null) draws++; else pt[w] += duel ? 1 : 2;
    assert.deepEqual(C.pt, pt);
    assert.equal(C.log.length, r + 1);
    assert.equal(C.log[r].w, w);
    assert.equal(C.log[r].p, w === null ? 0 : duel ? 1 : 2);
    if (!r && !z) {
      check(!T.act(S.host, "next", null, g.r), "結算未滿兩秒可按準備");
      check(!T.act(S.host, "menu"), "房主可跳過準備");
      if (!S.g) continue;
    }
    clock += 2000;
    if (change && r === 2) {
      clock += 12999;
      assert(!T.act(S.host, "next", "all", g.r));
      clock++;
      assert(!T.act("p0", "next", "all", g.r));
      assert(T.act(S.host, "next", "all", g.r));
    } else for (const i of available(S)) {
      assert.equal(S.g, g);
      T.act(i, "next", null, g.r);
    }
    assert(!S.g);
  }
  assert.equal(S.cups.length, 1);
  assert.deepEqual(S.cups[0].pt, pt);
  assert(pt[C.win] >= C.to && pt[1-C.win] < C.to);
  assert(T.P("p1").dry);
  missed += ids.filter(i => !seen.has(i)).length;
  if (!change) {
    for (const L of sides(S)) {
      const a = L.map(i => count[i] || 0);
      seats += L.length;
      unused += a.filter(v => !v).length;
      maxGap = Math.max(maxGap, Math.max(...a) - Math.min(...a));
    }
  }
  check(!T.act(S.host, "cup", ["name", [0, "頒獎後改名"]]), "頒獎後隊名與收據不一致");
  op("again");
  assert.deepEqual(C.pt, [0,0]);
  assert(!C.log.length);
  games++;
}
console.log({ games, rounds, draws, repeats, seats, unused, maxGap, missed });
check(!repeats && maxGap <= 1 && !missed, "自動派代表連莊或漏派");
{
  const T = table(6), S = T.S, C = S.cup;
  for (const a of [["ready"], ["mode","duel"], ["game","stack"], ["go"]]) assert(T.act("p0","cup",a));
  assert(T.act("p0","menu"));
  check(!T.act(S.host, "cup", ["mode", "to"]), "接受非比賽模式");
  check(!Object.values(C.ap).some(Boolean), "取消的單挑仍占輪替次數");
}
assert.deepEqual([...failures], []);

// 隊友換隊不能改掉斷線者的隊籍，回來仍能為原隊取名。
{
  const T = table(6), S = T.S;
  for (const [i, id] of available(S).entries()) assert(T.act(id, "side", i % 2));
  T.lost("p1");
  assert(T.act("p0", "side", ["p2", 1]));
  T.addPlayer("p1");
  assert(sides(S)[1].includes("p1"), "隊友換隊後，重連被調到另一隊");
  assert(T.act("p1", "cup", ["name", [1, "熱炒隊"]]));
  for (const a of [["ready"], ["game","tug"], ["go"]]) assert(T.act("p0", "cup", a));
  const out = [...S.g.B];
  out.forEach(id => T.lost(id));
  clock = S.g.due;
  T.pump();
  assert(!S.game && S.cup.ph === "pick" && !S.cup.log.length);
  out.forEach(id => T.addPlayer(id));
  assert(T.act("p0", "cup", ["set"]));
  assert(T.act("p0", "cup", ["ready"]));
}

// 頒獎前結帳也只能結算一次。
{
  const T = table(4), S = T.S;
  for (const a of [["ready"], ["game","stack"], ["go"]]) assert(T.act("p0","cup",a));
  const [a,b] = S.g.B;
  T.P(a).sips = 8;
  T.act(b, "dry", 1);
  S.cup.pt[0] = 3;
  T.end({ winner:0, lose:[] });
  clock += 2000;
  assert(T.act("p0","bill"));
  assert.deepEqual(S.rcp.cups.map(x => x.pt), [[5,0]]);
  assert.equal(T.P(a).sips, 9);
  assert(T.P(b).dry && T.P(b).sips === 2);
  assert(!T.act("p0","bill"));
}

// 三隊沿用團體戰與舊版比分格式，開打前才鎖定名單。
{
  let T = table(5);
  const op = (...x) => T.act(T.S.host, "cup", x);
  const reload = () => { T = new Table(JSON.parse(JSON.stringify(T.S))); T.now = () => clock; };
  assert(!op("teams", 3));
  T.addPlayer("p5","隊員5");
  T.lost("p5"); assert(!op("teams", 3)); T.addPlayer("p5");
  for (const x of ["3", [3], {}, 3.2, -1, 4, true]) assert(!op("teams", x));
  assert(!T.act("p1","cup",["teams",3]));
  assert(op("teams",3)); assert(op("teams",2)); assert(op("teams",3)); assert(op("shuf"));
  assert.deepEqual(sides(T.S).map(l => l.length), [2,2,2]);
  T.ids.forEach((i,n) => assert(T.act(i,"side",n % 3)));
  assert(!T.act("p2","side",["p1",2]));
  assert(!T.act("p0","side",["p1","2"]));
  assert(T.act("p2","cup",["name",[2,"九層塔"]]));
  assert(!T.act("p1","cup",["name",[2,"番茄"]]));
  assert(!op("name",[1,"九層塔"])); assert(!op("name",["2","菜"]));
  assert(T.act("p0","side",["p5",1])); assert(T.act("p2","side",1));
  assert(!op("ready")); assert(T.act("p2","side",2)); assert(op("ready"));
  assert(!op("mode","duel")); assert(!op("game","tug")); assert(!op("game","tank"));
  assert(!T.act("p1","cup",["game","rush"]));
  T.lost("p0"); assert(!op("go")); T.addPlayer("p0");
  assert(T.act("p0","host","p1")); assert(!T.act("p0","cup",["go"]));
  assert(T.act("p1","dry",1)); T.P("p2").sips = 8;
  function start() {
    assert(op("game","rush")); assert(op("go"));
    clock = T.S.g.due; T.pump(); clock += 6000;
    assert.equal(T.S.g.ph, "play");
  }
  function score(points,w) {
    const g = T.S.g;
    for (const i of g.ids) if (T.on(i)) T.act(i,"score",points[T.S.side[i]],g.r);
    assert.equal(g.ph,"end"); assert.equal(g.cup.w,w);
    assert.equal(g.cup.p,w === null ? 0 : 2);
    assert(!T.act(T.S.host,"next",null,g.r));
    clock += 2000;
    for (const i of available(T.S)) {
      assert.equal(T.S.g,g);
      assert(T.act(i,"next",null,g.r));
    }
  }
  start(); T.addPlayer("late","候補"); assert(T.S.bench.includes("late"));
  assert(!T.act("late","score",100,T.S.g.r));
  T.lost("p2"); T.addPlayer("p2"); reload();
  assert.equal(T.S.cup.name[2],"九層塔");
  assert(T.act("p0","score",60,T.S.g.r)); assert.equal(T.viewFor("p1").g.v.p0,1);
  score([60,60,20],null); assert.deepEqual(T.S.cup.pt,[0,0,0]);
  assert.equal(T.S.side.late,2); start(); assert(T.S.g.ids.includes("late"));
  T.drop("late",true,true); score([30,20,40],2);
  start(); T.drop("p2",false,true); assert.equal(T.S.cup.ph,"pick"); assert(!op("go"));
  assert(op("set")); assert(!op("teams",2)); T.addPlayer("p2","隊員2"); assert(op("ready"));
  start(); score([90,10,20],0); start(); score([90,10,20],0);
  start(); score([30,40,90],2);
  assert.deepEqual(T.S.cup.pt,[4,0,4]);
  assert(op("game","gun")); assert(op("go")); const g = T.S.g;
  assert.equal(g.nt,3); assert(g.fix); assert.deepEqual(g.tms,Object.fromEntries(T.ids.map(i => [i,T.S.side[i]])));
  T.act(T.S.host,"go",null,g.r); clock = g.due; T.pump(); assert.equal(g.ph,"play");
  GAMES.gun.over(T,g,Object.assign(T.ids.map(id => ({id,k:0,tm:g.tms[id]})),{sc:[4,1,4],kt:[1,0,2]}));
  assert.equal(g.cup.w,2);
  clock += 14999; assert(!T.act(T.S.host,"next","all",g.r));
  clock++; assert(!T.act("p0","next","all",g.r)); assert(T.act(T.S.host,"next","all",g.r));
  reload(); assert.equal(T.S.cup.win,2); assert.deepEqual(T.S.cups[0].pt,[4,0,6]);
  assert(T.P("p1").dry); assert.equal(T.P("p1").sips,5);
  assert.deepEqual(T.S.sip.who.sort(), sides(T.S)[1].sort());
  assert(op("again")); assert.deepEqual(T.S.cup.pt,[0,0,0]); assert(!T.S.cup.log.length);
  assert(T.act(T.S.host,"bill")); assert.deepEqual(T.S.rcp.cups[0].name,["藍隊","紅隊","九層塔"]);
  assert(T.act(T.S.host,"fresh")); assert(!T.S.cup && !T.S.cups.length);
  assert(op("new")); assert.deepEqual(T.S.cup.pt,[0,0]);
}

// 舊版仍讀團體戰、兩個代表欄與前兩隊比分，第三隊沿用陣列索引。
for (const n of [6,7,10,12]) {
  const T = table(n), S = T.S, op = (...x) => T.act(S.host, "cup", x);
  assert(op("teams",3)); assert(op("ready"));
  const pool = cupPool(S);
  assert.deepEqual(pool,["gun","rush","run","roach","catch","stack","bang","tray","order"]);
  assert(!cupPool({...S, mode:"local"}).includes("gun"));
  for (const k of pool.slice(1)) {
    assert(op("game",k)); assert(op("go"));
    const g = S.g;
    clock = g.due; T.pump(); clock += 10000;
    assert.equal(g.ids.length,n);
    for (const id of g.ids) T.act(id,"score",S.side[id] === 2 ? 3 : 1,g.r);
    const {cup, g: result} = JSON.parse(JSON.stringify(T.viewFor("p0")));
    assert.equal(cup.mode,"team"); assert.equal(cup.pair.length,2);
    assert(cup.name.slice(0,2).every(Boolean)); assert(cup.pt.slice(0,2).every(Number.isFinite));
    assert.equal(result.cup.w,2); assert.equal(cup.name[result.cup.w],"綠隊");
    assert.deepEqual(result.avg,[1,1,3]); assert.deepEqual(result.lose,[]);
    clock += 15000; assert(T.act(S.host,"next","all",g.r));
    if (S.cup.ph === "over") assert(op("again"));
  }
  assert(op("game","gun")); assert(op("go")); T.act(S.host,"go",null,S.g.r);
  for (const id of sides(S)[(S.side[S.host] + 1) % 3]) T.lost(id);
  clock = S.g.due; T.pump(); assert.equal(S.cup.ph,"pick");
  assert(!op("go")); assert(op("quit")); assert(!S.cup && !S.game);
}

// 每戰與頒獎分開核對實扣，含同一人連續墊底。
for (const tie of [false, true]) {
  const T = table(9), S = T.S, op = (...x) => assert(T.act(S.host,"cup",x));
  op("teams",3);
  T.ids.forEach((i,n) => assert(T.act(i,"side",n % 3)));
  assert(T.act("p2","dry",1)); T.P("p5").sips = 8;
  op("ready");
  const counts = () => S.players.map(p => p.sips);
  function checkSip(before, who, why) {
    assert.deepEqual(counts().map((v,i) => v - before[i]), S.players.map(p => Number(who.includes(p.id))));
    assert.deepEqual(S.sip?.who || [], who);
    if (who.length) { assert.equal(S.sip.n,1); assert.equal(S.sip.why,why); }
  }
  function battle(points, who, prize = [], missing = false) {
    op("game","rush"); op("go");
    const g = S.g;
    clock = g.due; T.pump(); clock += 6000;
    const before = counts();
    for (const i of T.ids) if (i !== S.host) T.act(i,"score",points[S.side[i]],g.r);
    if (missing) { T.lost("p2"); T.lost("p5"); }
    T.lost("p8");
    T.act(S.host,"score",points[S.side[S.host]],g.r);
    assert.equal(g.ph,"end"); assert.equal(!!g.void,missing);
    assert.deepEqual(g.lose,who); checkSip(before,who,"三隊墊底");
    const after = counts();
    clock += 15000; assert(T.act(S.host,"next","all",g.r));
    checkSip(after,prize,"對抗賽季軍");
    for (const i of ["p2","p5","p8"]) if (T.P(i).off) T.addPlayer(i);
  }
  battle([6,4,2],[],[],true);
  assert.deepEqual(S.cup.pt,[0,0,0]);
  battle([6,6,2],["p2","p5"]);
  assert.deepEqual(S.cup.pt,[0,0,0]); assert(T.P("p2").dry); assert.equal(T.P("p5").sips,9);
  battle([6,2,2],[]);
  if (!tie) battle([4,6,2],["p2","p5"]);
  battle([6,4,2],["p2","p5"]);
  battle([6,4,2],["p2","p5"],tie ? [] : ["p2","p5"]);
  assert.equal(S.cup.ph,"over"); assert.deepEqual(S.cup.pt,[6,tie ? 0 : 2,0]);
}
