import { move } from "./lib/play.mjs";
import assert from "node:assert/strict";
import { GAMES } from "../shared/games.js";
import { Table, freshState } from "../shared/engine.js";
import * as tag from "../shared/tag.js";
import { newSeat, step, snap } from "../shared/seat.js";
import { newPit, stepPit, crash } from "../shared/snake.js";
import { rushBot, N } from "../shared/rush.js";
import { bangBot, CAP } from "../shared/bang.js";

const table = (k, n = 4) => {
  const T = new Table(freshState("room"));
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "客人" + i, [0, 0]);
  T.act("p0", "lob", k);
  T.act("p0", "start");
  if(GAMES[k].live) move(T);
  return T;
};
assert.deepEqual(Object.getOwnPropertyNames(GAMES).filter(k => GAMES[k].retired).sort(), ["cipher","shout","wave"]);
for (const k of ["gun","tag","seat","floor","sumo"]) {
  for (const pts of [[0,0,0,0],[0,-1,-1,0],[0,0,0,-1],[-1,-1,-1,0]]) {
    const T=table(k), g=T.S.g;
    Object.assign(g,{order:T.ids,nt:0,A:null,B:null,cpu:{}});
    T.P("p3").bot=true;
    const rows=T.ids.map((id,i)=>({id,tm:i,rd:2+pts[i],pt:pts[i],n:pts[i],misses:-pts[i],ko:0,k:k==="gun"?1+pts[i]:0,d:k==="gun"?i:-pts[i]}));
    if(k==="gun"||k==="floor")rows.sc=k==="gun"?rows.map(r=>r.k):pts.slice();
    GAMES[k].over(T,g,rows);
    assert.deepEqual(T.S.g.lose,rows.slice(0,3).filter(r=>pts[r.tm]===-1).map(r=>r.id));
    const bot=T.P("p3");assert.equal(bot.sips+bot.wins+bot.rounds,0);assert.deepEqual(Object.keys(bot.b),[]);
  }
}
{
  const T=table("gun",6), order=T.ids;
  Object.assign(T.S.g,{order,A:null,B:null,nt:3,tms:Object.fromEntries(order.map((id,i)=>[id,i%3]))});
  const rows=order.map((id,i)=>({id,tm:i%3,k:i%3===0?2:0,d:i%3===0?0:1}));
  GAMES.gun.over(T,T.S.g,Object.assign(rows,{sc:[4,0,0]}));
  assert.equal(T.S.g.winner,0);
  assert.deepEqual(T.S.g.lose,[]);
  assert.deepEqual(order.map(id=>T.P(id).sips),[0,0,0,0,0,0]);
}
for (const n of [2,3,4,6,10,12]) for (const map of [0,1,2]) {
  const w=newSeat(Array.from({length:n},(_,i)=>({id:"p"+i})),false,map,()=>.5);
  for(let i=0;i<1235;i++){
    step(w,1/30);
    if(w.ph==="sit")assert.equal(w.st.length,n-(n>=10?2:1));
    w.ev.length=0;
  }
  assert.equal(w.round,1);assert(w.end>=2);
  assert(Object.values(w.b).every(b=>b.rd===1 && b.misses===1));
}
for (const d of Object.values(GAMES)) assert(d.d && d.how.length, d.n);
{
  const w = newSeat([{id:"a"}, {id:"b"}], false, 0, () => .5);
  w.pt = .01;
  step(w, 1 / 30);
  assert.equal(w.ph, "sit");
  assert.equal(w.st.length, 1);
  const seat = w.st[0];
  Object.assign(w.b.a, { x: seat.x, y: seat.y });
  for (let i = 0; i < 20; i++) step(w, 1 / 30);
  assert.equal(seat.by, "a");
  assert.equal(w.b.b.misses, 1);
  assert.equal(w.b.b.rd, 1);
  const packet = snap(w);
  assert.equal(packet.s[0][4], 1);
  assert.equal(packet.b[0][14], 1);
  assert.equal(packet.b[1][6], 1);
}
{
  const w = tag.newTag([{id:"a"}, {id:"b"}], false, 0, () => 0);
  tag.step(w, 1 / 30);
  Object.assign(w.b.a, { x: 750, y: 750 });
  Object.assign(w.b.b, { x: 800, y: 750 });
  for (let i = 0; i < 30; i++) tag.step(w, 1 / 30);
  assert.equal(w.b.b.hold, 1, "同一次接觸只傳一次");
  assert.equal(w.b.a.pass, 1);
  w.b.a.x = 700; tag.step(w, 1 / 30);
  assert.equal(w.b.b.hold, 1);
  w.b.a.x = 750; tag.step(w, 1 / 30);
  assert.equal(w.b.a.hold, 1);
  for(let i=0;i<15;i++) tag.step(w,1/30);
  assert.equal(w.b.a.hold, 1);
  w.bombs[0].left = .01; tag.step(w, 1 / 30);
  assert.equal(w.b.a.hp, 0);
  assert.equal(tag.result(w)[1].id, "a");
}
{
  const w = newPit(["a", "b", "c"]);
  Object.assign(w.s.a, { x: 800, y: 800 });
  Object.assign(w.s.b, { x: 850, y: 800, b: [[800, 800]] });
  assert(crash(w, "a", "b", 800, 800));
  assert(!w.s.b.say, "撞到身體不能把遠處的頭一起判死");
}
for (const time of [1, 16]) {
  const w = newPit(["a", "b", "c"]);
  w.t = time; w.s.a.x = 1699;
  for (let i = 0; i < 70; i++) stepPit(w, 1 / 30);
  assert(w.s.a.alive && w.ev.some(v=>v[0]==="die" && v[1]==="a") && w.s.a.t0>time);
}
for (let seed = 1; seed <= 50; seed++) {
  let n = seed;
  const T = { rnd: max => (n = n * 16807 % 2147483647) % max };
  for (const bot of [rushBot, bangBot]) {
    const [, score, time, track] = bot(T, { seed });
    assert(score > 0 && score <= (bot === rushBot ? N : CAP));
    assert.equal(track[track.length - 1][1], score);
    assert(track.every(([t, pts], i) => t <= time && (!i || t >= track[i - 1][0] && pts >= track[i - 1][1] - (bot===bangBot?1:0) && pts <= track[i-1][1]+(bot===bangBot?2:1))));
  }
}
{
  const T = table("timer"), g = T.S.g;
  T.act("p0", "heckle", null, g.r);
  assert(!g.calls);
  assert.equal(g.ph, "count");
  T.act("p0", "score", 805, g.r);
  assert(!("p0" in g.v));
  T.now = () => g.at;
  T.pump();
  assert.equal(g.ph, "play");
  T.now = () => g.at + g.goal * 10 + 50;
  T.act("p0", "score", g.goal + 5, g.r);
  assert.equal(g.v.p0, g.goal + 5);
  T.act("p0", "heckle", null, g.r);
  const v = T.viewFor("p1").g;
  assert(!v.calls);
  assert.equal(v.v.p0, 1);
  T.act("p0", "heckle", null, g.r);
  assert.equal(g.calls, undefined);
  for (const i of T.ids.slice(1)) T.act(i, "score", g.goal + 4, g.r);
  assert.deepEqual(g.lose, ["p0"]);
  assert.equal(g.ph, "end");
  assert.deepEqual(g.calls, undefined);
}
{
  const T = table("far"), g = T.S.g;
  g.a = 100;
  assert.equal(T.viewFor("p0").g.a, undefined);
  [700, 80, 101, 330].forEach((n, i) => T.act("p" + i, "num", n, g.r));
  assert.equal(g.ph, "end");
  assert.deepEqual(g.hit, ["p2"]);
  assert.deepEqual(g.lose, ["p0"]);
}
{
  const T = table("bottle", 10), seen = new Set();
  let target;
  T.pick = arr => arr.includes(target) ? target : arr[0];
  for (let i = 0; i < 10; i++) {
    const g = T.S.g;
    target=T.ids[i]; g.from=T.next(target);
    T.act(T.ids.find(id => id !== g.from), "spin", null, g.r);
    assert.equal(g.ph, "ready");
    T.act(g.from, "spin", null, g.r);
    assert.notEqual(g.t, g.from);
    assert.equal(g.count,1);
    assert.equal(g.ph,"spin");
    assert.equal(g.t,target);
    seen.add(g.t);
    for(let j=1;j<=10;j++){
      assert.equal(g.count,j);
      const who=g.t;
      GAMES.bottle.tick(T,g);
      T.act(who,"kind","ask",g.r);
      T.act(who,"done",null,g.r);
      if(j<10){
        assert(g.from===who && g.ph==="ready");
        T.now=()=>g.spinAt; T.act(T.next(who),"spin",null,g.r); assert.equal(g.ph,"ready");
        T.act(who,"spin",null,g.r); assert(g.t!==who && g.ph==="spin");
      }
    }
    assert(g.ph==="end" && g.log.length===10 && !g.lose.length);
    T.begin("bottle", g);
  }
  assert.equal(seen.size,10);
}
{
  const T = table("far", 2), g = T.S.g;
  g.a = 100;
  T.act("p0", "num", 800, g.r);
  T.act("p1", "num", 100, g.r);
  assert.deepEqual(g.lose, ["p0"]);
  assert.deepEqual(g.saved, {});
}
console.log("互動與文案欄位通過");

{
  const [A, G, S, T, U, D] = await Promise.all(["arena", "gun", "splash", "tank", "sumo", "dodge"].map(name => import("../shared/" + name + ".js")));
  assert.equal(G.GUNS[1].n, "汽水散彈");
  assert.equal(G.volley(1, 0, 0, 0).length, 7);
  const trials = Number(process.env.FUN_ROUNDS || 24), dt = 1 / 30;
  const games = [
    [A, "熱炒大亂鬥", (p, i) => A.newWorld(p, true, i % A.MAPS.length), A.ITEMS.map(a => a[0])],
    [G, "瓶蓋槍戰", (p, i) => G.newGun(p, { map: i % 3 }), G.GUNS.slice(1).map(g => g.n)],
    [S, "水球大戰", (p, i) => S.newSplash(p, true, i % S.MAPS.length), S.ITEMS],
    [T, "酒桶坦克", (p, i) => T.newTank(p, { team: true, map: i % T.MAPS.length }), T.ITEMS.filter(Boolean)],
    [U, "碰杯相撲", p => U.newRing(p), []],
    [D, "熱炒躲避球", (p, i) => D.newDodge(p, true, i % D.MAPS.length), D.BALL.slice(1)]
  ];
  const ratio = (v, n) => n ? +(100 * v / n).toFixed(1) : null;
  const avg = a => a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : null;
  const old = Math.random;
  try {
    for (const [game, name, start, items] of games) {
      const uses = items.map(() => 0), wins = A.FK.map(() => 0), field = A.FK.map(() => 0);
      const rounds = [], fights = [], returns = [], exchanges = [];
      const shots = game === G ? G.GUNS.map(g => g.n) : game === T ? ["普通彈"] : game === D ? items : [];
      const fires = shots.map(() => 0);
      let rookie = 0, tied = 0, sweep = 0, ko = 0;
      for (let i = 0; i < trials; i++) {
        let seed = Math.imul(17971 + i, 0x9e3779b1);
        Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
        const deck = A.FK.slice(), list = A.FK.map((_, j) => ({ id: "p" + j, f: deck.splice(Math.floor(Math.random() * deck.length), 1)[0], tm: j % 2 }));
        const w = start(list, i), players = Object.values(w.b), novice = list[i % 4];
        let n = 0, first = null, last = null, begin = 0;
        const down = new Map();
        while (!(game === A ? w.left <= 0 : game.done(w))) {
          assert(++n < 18000, name + " 未結算");
          for (const p of list) {
            // 一位新手每五幀漏看一幀，維持原移動，反應計時也暫停。
            if (novice === p && n % 5 === 0) continue;
            (game.bot || A.botThink)(w, p.id, dt, game === D ? false : .5);
          }
          if (game === U) { U.step(w, U.DT); U.step(w, U.DT); }
          else game.step(w, dt);
          for (const e of w.ev) {
            if (game === S ? e[0] === "out" && e[4] : e[0] === "hit" && !(game === D && e[6] === "pass")) {
              first ??= n;
              if (last === null || n - last > 90) {
                if (last !== null) exchanges.push((last - begin + 1) * dt);
                begin = n;
              }
              last = n;
            }
            if (e[0] === "s" && game === G) fires[e[3]]++;
            if (e[0] === "s" && game === T && !e[8]) { assert.equal(e[6],0); fires[e[6]]++; }
            if (e[0] === "s" && game === D) fires[e[3] - 1]++;
            if (e[0] === "pick") uses[e[2] - 1]++;
            if (e[0] === "item") {
              const index = game === S ? e[3]-1 : game === T ? items.indexOf(T.ITEMS[e[2]]) : game === G ? e[2]-1 : e[2];
              assert(index >= 0 && index < items.length, name);
              uses[index]++;
            }
          }
          w.ev.length = 0;
          for (const b of players) {
            if (game === D ? b.hp <= 0 : b.down > 0) {
              if (!down.has(b)) { ko++; down.set(b, n); }
            } else if (down.has(b)) {
              returns.push((n - down.get(b)) * dt); down.delete(b);
            }
          }
        }
        if (last !== null) exchanges.push((last - begin + 1) * dt);
        rounds.push(n * dt);
        if (first !== null) fights.push(first * dt);
        const sc = game === A || game === U ? [0, 1].map(t => players.filter(b => b.tm === t).reduce((v, b) => v + (game === A ? b.cap : -b.misses), 0)) : game === G ? G.result(w).sc : w.sc;
        assert(sc.length === 2 && sc.every(Number.isFinite), name);
        const gap = Math.abs(sc[0] - sc[1]), rank = sc;
        const winner = rank[0] === rank[1] ? -1 : +(rank[1] > rank[0]);
        if (winner < 0) tied++;
        else if (winner === novice.tm) rookie++;
        if (game === U ? gap === list.length / 2 : gap && Math.max(...sc) >= 3 * Math.min(...sc)) sweep++;
        for (const p of list) {
          const j = A.FK.indexOf(p.f);
          field[j]++; if (p.tm === winner) wins[j]++;
        }
      }
      if (game === U) {
        assert(fights.length && returns.length && returns.every(t=>Math.abs(t-.5)<=dt+1e-6) && ko >= trials * 2);
        console.log(name, { 場數: trials, 平均全場秒: avg(rounds), 首次碰杯秒: avg(fights), 掉落: ko, 回場秒: avg(returns),
          新手隊勝率: ratio(rookie, trials), 平手: tied });
        continue;
      }
      assert(fights.length && returns.length && uses.every(v => Number.isFinite(v) && v > 0), name);
      const total = uses.reduce((a, b) => a + b, 0);
      const fired = fires.reduce((a, b) => a + b, 0);
      if (shots.length) assert(fired > 0);
      assert(total > 0 && field.every(v => v === trials));
      // 兩隊各兩人。連續三秒沒命中算一次交戰結束，回場只計有回來的，三倍分差算一面倒。
      console.log(name, { 場數: trials, 平均全場秒: avg(rounds), 平均交戰秒: avg(exchanges), 首次命中秒: avg(fights), 回場秒: avg(returns), 回場: returns.length, 倒地: ko,
        一面倒率: ratio(sweep, trials), 新手隊勝率: ratio(rookie, trials), 平手: tied, 撿取: total,
        ...(shots.length ? { 出手占比: Object.fromEntries(shots.map((s, i) => [s, ratio(fires[i], fired)])) } : {}),
        撿取占比: Object.fromEntries(items.map((it, i) => [it, ratio(uses[i], total)])),
        角色出場占比及隊勝率: game === T ? "無角色" : Object.fromEntries(A.FK.map((k, i) => [k, [ratio(field[i], 4 * trials), ratio(wins[i], field[i])]])) });
    }
  } finally { Math.random = old; }
}
{
  const n=4, T=new Table(freshState("room"));
  for(let i=0;i<n;i++) T.addPlayer("s"+i,"客"+i);
  T.begin("seat");
  move(T,"s0");
  const g=T.S.g;
  Object.assign(g,{A:["s0","s3"],B:["s1","s2"]});
  const rows=T.ids.map((id,i)=>({id,rd:i?4-i:99,sits:3-i}));
  const r=GAMES.seat.over(T,g,rows,true);
  assert.deepEqual(r.sc,[3,3]);assert.equal(r.winner,0);
  assert.deepEqual(r.lose.sort(),["s1","s2"]);
  delete g.A;delete g.B;
  assert.deepEqual(GAMES.seat.over(T,g,rows,true).lose,["s3"]);
  rows.idle=["s3"];
  const personal=GAMES.seat.over(T,g,rows,true);
  assert.deepEqual(personal.lose,["s3"]);
  assert.deepEqual(personal.decision.best,["s0"]);
  Object.assign(rows[2],{rd:1,sits:0});
  const both=GAMES.seat.over(T,g,rows,true);
  assert.deepEqual(both.lose,["s2","s3"]);
  assert.deepEqual(both.decision.best,["s0"]);
}
{
  let seed=42;
  const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  for(const n of [2,4,6,9]){
    const players=Array.from({length:n},(_,i)=>({id:"s"+i})),draws=new Set();
    for(let i=0;i<120;i++){
      const w=newSeat(players,false,0,random);w.pt=0;step(w,1/30);
      const s=w.st[0],d=b=>Math.hypot(b.x-s.x,b.y-s.y);
      const pair=Object.values(w.b).sort((a,b)=>d(a)-d(b)).slice(0,2);
      if(n===2){
        assert(Math.abs(d(pair[0])-d(pair[1]))<1e-6);
        assert(Math.hypot(s.x-750,s.y-750)>150);
      }
      pair.forEach(b=>draws.add(b.id));
    }
    assert.equal(draws.size,n);
  }
}

// 同隊包下本輪，保留兩位贏家及最後一張，兩秒內不能再開。
{
  const w=newSeat([0,0,1].map((tm,i)=>({id:"p"+i,tm})),true,0,()=>.5);
  const tick=()=>step(w,1/30);
  while(w.ph==="go") tick();
  const start=snap(w);
  assert.equal(start.sec,7);
  assert.equal(start.until,6.6);
  assert.equal(start.cut,1);
  for (const [i,s] of w.st.entries()) {
    Object.assign(w.b["p"+i],{x:s.x,y:s.y});
    tick();
  }
  const shot=snap(w);
  assert.equal(shot.pause,1);
  assert.equal(shot.last,"p1");
  assert.equal(shot.l,0);
  assert.deepEqual(shot.e.filter(e=>e[0]==="lose").map(e=>e[1]),["p2"]);
  assert.deepEqual(shot.b.map(b=>[b.length,b[6],b[14]]),[[20,0,1],[20,0,1],[20,1,0]]);
  for(let i=0;i<59;i++) tick();
  assert(w.end>1.9 && w.end<2);
  tick();
  assert(w.end>=2);
  assert.equal(w.round,1);
  assert.deepEqual(snap(w).s,shot.s);
  assert.deepEqual(Object.values(w.b).map(b=>b.rd),[99,99,1]);
}

// 真桌核對首輪並列、分隊包辦與全桌同分。
for(const teams of [false,true]) for(const empty of [false,true]) {
  const T=table("seat"), g=T.S.g;
  if(teams) Object.assign(g,{A:["p0","p1"],B:["p2","p3"]});
  const rows=T.ids.map((id,i)=>{
    const out=empty || i<2;
    return {id,tm:teams?Number(i>=2):i,rd:out?1:99,sits:out?0:1,misses:Number(out)};
  });
  GAMES.seat.over(T,g,rows);
  assert.deepEqual(g.lose,empty?[]:["p0","p1"]);
  assert.deepEqual(T.ids.map(id=>T.P(id).sips),empty?[0,0,0,0]:[1,1,0,0]);
  if (teams) assert.equal(g.winner,empty?null:1);
}
