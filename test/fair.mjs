import {move} from "./lib/play.mjs";
// 同一局面分支，核對名單、帳本、重連和實際結算。
import assert from "node:assert/strict";
import { Table, freshState, teamMode } from "../shared/engine.js";
import { GAMES, runHint } from "../shared/games.js";
import { talkStep } from "./endings.mjs";
import { Live } from "../shared/live.js";

let now = 1e12, seed = 73, branches = 0, comparisons = 0, replays = 0, endings = 0;
Date.now = () => now;
const random = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0);
crypto.getRandomValues = a => { for (let i = 0; i < a.length; i++) a[i] = random(); return a; };
Math.random = () => random() / 4294967296;
const games = Object.keys(GAMES), phases = {};
const ids = ["a","b","c","d","e","f"];
function create(k, count = 6, opt = 0) {
  const T = new Table(freshState("room"));
  for (const i of [...ids,"g","h","i","j"].slice(0,count)) T.addPlayer(i,i);
  assert(T.act("a","lob",k), k);
  if (opt) assert(T.act("a","opt",opt), k);
  assert(T.act("a","start"), k);
  return T;
}
const copy = T => new Table(structuredClone(T.S));
const counts = T => T.S.st.map(i => T.P(i).sips);
function leave(T,id,how) {
  if (how === 1) T.drop(id,true,true);
  else {
    T.lost(id);
    if (how === 2) { now += 10000; T.addPlayer(id); now -= 10000; }
  }
}
function tick(T) {
  const at = T.S.waitBack?.until || T.S.g.due || T.dueAt();
  assert(Number.isFinite(at), T.S.game + " " + T.S.g.ph);
  now = Math.max(now,at);
  T.pump();
}
const resumed = {};
const judged=k=>GAMES[k].live || GAMES[k].score || GAMES[k].judged;
const cancelFew=k=>["bottle","king","draw","stroke","chain","spy"].includes(k);
function resume(T,id) {
  const back=copy(T), {game:k,g,st}=T.S, tag=k+"/"+g.ph, d=GAMES[k];
  const until=now+10000, others=st.filter(i=>i!==id);
  const ledger=()=>others.map(i=>back.P(i).sips);
  const prior=ledger();
  const L=d.live && new Live(back,()=>{},()=>{});
  function sync() { if (L) { L.sync(); clearInterval(L.tm); } }
  sync(); back.lost(id);
  assert.deepEqual(back.ids,others,tag);
  while (now<until) {
    const at=back.dueAt();
    now=Math.min(until,at,now+100);
    if (now>=at) { assert(back.pump(),tag); sync(); }
    if (L?.w) {
      // 同桌仍持續移動，避免全場停手六秒先作廢。
      if(k==="tag" && !L.pre) {
        const x=Math.floor(L.w.t*2)%2 ? -1 : 1;
        L.msg(others[0],{k:"i",x,y:0,r:back.S.g.r});
        assert(!L.w.cancelled,tag);
      }
      L.loop();
    }
  }
  assert.deepEqual(back.ids,others,tag);
  const beforeSeat=ledger();
  back.addPlayer(id);
  assert.deepEqual(ledger(),beforeSeat,tag+" 回座未加扣");
  if (back.S.g.ph!=="end" || g.ph==="end") assert.deepEqual(ledger(),prior,tag+" 暫離未加扣");
  assert.deepEqual(back.ids,st,tag);
  assert(!back.S.bench?.includes(id),tag);
  const h=back.S.g;
  if (h.ph!=="end" && h.r===g.r)
    for (const key of ["h","d","spy","v","pt","deck","fs","card0","got","out"])
      assert.deepEqual(h[key],g[key],tag+key);
  let played;
  if (L?.w) {
    now+=100; L.loop();
    const w=L.w, b=w?.b?.[id] || w?.s?.[id] || w?.p?.[id];
    if (b) {
      if (k==="floor" && w.phase==="end") { played="已定案"; } else if (k==="tug") {
        const BEATS=w.beats,beat=BEATS.findIndex(t=>t>w.t);
        if (beat<0) {
          const before=b.n;
          L.msg(id,{k:"n",n:1}); assert.equal(b.n,before+1,tag); played="n";
        } else {
          now+=Math.round((BEATS[beat]-w.t)*1000); L.loop();
          L.msg(id,{k:"h",n:beat,s:2});
          assert.equal(b.b[beat],2,tag); played="h";
        }
      } else if (k==="snake") {
        if (b.alive) {
          L.msg(id,{k:"i",a:.51,X:b.x,Y:b.y,h:b.a});
          assert.equal(b.want,.51,tag); played="i";
        } else { assert(w.out.includes(id),tag); played="已出局"; }
      } else if (k==="sumo" && b.down || k==="tag" && b.down || k==="seat" && b.down || k==="floor" && b.z>=3 || k==="splash" && b.down || k==="tank" && b.dead) {
        played="已出局";
      } else {
        assert(!b.away && !b.aw,tag+JSON.stringify([b.away,b.aw,w.phase,back.P(id),h.ph,L.pre]));
        for (let j=0;j<40 && L.w && b.n!==77;j++) {
          L.msg(id,{k:k==="sumo"?"d":"i",a:0,p:.8,x:1,y:0,n:77,rd:w.rd,r:h.r});
          if (b.n!==77) { now+=100; L.loop(); }
        }
        assert.equal(b.n,77,tag); played=k==="sumo"?"d":"i";
      }
    }
  }
  if (L) L.stop();
  if (played) return played;
  const act=back.act.bind(back);
  back.act=(p,a,x,r)=>{
    const prev=JSON.stringify(back.S.g);
    const ok=act(p,a,x,r);
    if (ok && p===id && prev!==JSON.stringify(back.S.g)) played=a;
    return ok;
  };
  for (let n=0;n<500 && !played && back.S.g.ph!=="end";n++) {
    const h=back.S.g;
    if (k==="deep") back.act(id,"next",null,h.r);
    else if (k==="mine" && h.ph==="play" && !(id in h.v) && !h.sc[id]) back.act(id,"cap",d.freeBottles(h)[0],h.r); // 踩雷出局的人不再選
    else if (k==="bottle" && h.ph==="ready") {now=Math.max(now,h.spinAt||0);back.act(h.from,"spin",null,h.r);}
    else if (k==="draw" && h.ph==="draw" && h.t!==id && !(id in h.v)) { back.ink=[{w:9,p:[1,1,2,2]}]; back.act(id,"guess",0,h.r); }
    else if (k==="bomb" && h.ph==="run" && h.n<st.length) {now+=1000;back.act(h.t,"pass",null,h.r);}
    else if (k==="soup" && h.ph==="ask" && h.t===id) back.act(id,"ans",1,h.r);
    else advance(back);
  }
  if (!played) {
    const end=back.S.g;
    assert.equal(end.ph,"end",tag);
    now+=2000;
    assert(back.act(id,"next",null,end.r),tag);
    assert(end.rdy[id],tag);
  }
  assert(played,tag);
  return played;
}
function checkPhase(T, order) {
  const {game:k,g,st} = T.S;
  const before = counts(T), at = now, state = seed;
  const result = resume(T,k==="bottle" && g.ph==="ready" ? st.find(i=>i!==g.from) : k==="draw" && g.ph==="draw" ? st.find(i=>i!==g.t) : g.t || (g.ph==="ready" ? "a" : "c"));
  (resumed[k] ||= []).push(g.ph+"="+result);
  now=at; seed=state;
  if (g.ph !== "end") for (const last of [order[0],order[3],order[5]]) {
    // 同一批失聯，只剩一人就等八秒。
    const U = copy(T), others = st.filter(i => i !== last);
    const final = others.pop(), wins = U.P(last).wins, idle = !!U.S.idleUntil;
    for (const id of others) U.P(id).off = at;
    now = at; U.lost(final);
    if (k==="shrimp" && g.ph==="race") {
      assert.equal(U.dueAt(),g.due);
      now=g.due; U.pump(); assert.equal(U.S.g.ph,"end");
      assert.deepEqual(U.S.g.rk,g.rk);
      assert.deepEqual(counts(U),st.map(i=>Number(g.bets[i]===g.rk[2])));
      endings++; continue;
    }
    const label = [k,g.ph,last].join("/");
    assert.equal(U.dueAt(),at+8000,label);
    const missing=U.groups().filter(l=>!l.includes(last)).flat();
    assert.equal(U.viewFor(last).waitBack.id,missing.length&&!missing.includes(final)?missing[0]:final,label);
    now+=7999; U.pump(); assert.notEqual(U.S.g.ph,"end");
    now++; U.pump();
    const h=U.S.g;
    assert(!U.S.waitBack && !U.viewFor(last).g.word && !U.viewFor(last).g.bt,label);
    assert.deepEqual(U.roster,st,label);
    assert.equal(h.ph,"end",label);
    const fixed=new Set([...(T.S.hit||[]),...(g.missing||g.blank||[]),...(k==="gossip" && g.miss instanceof Array?g.miss:[])]);
    if(k==="quip") for(const row of g.D||[]) for(const i of row.lose||[]) fixed.add(i);
    const due=id=>Number(fixed.has(id) && !T.S.hit?.includes(id));
    assert.equal(U.P(last).sips,T.P(last).sips+due(last),label);
    if(U.groups().length && h.forfeit){
      const lost=U.groups().filter(l=>!l.includes(last)).flat();
      assert.deepEqual(counts(U),before.map((n,i)=>n+Number(lost.includes(st[i]))),label);
      assert.equal(h.lastHere,last,label);
      assert.equal(U.P(last).wins,wins+Number(k!=="brow" || !!U.actors?.has(last)),label);
    } else {
      if(h.partial) assert(h.lose.length && !h.void,label);
      else assert.equal(h.void,k==="deep"?undefined:idle?"idle":"few",label);
      assert.equal(U.P(last).wins,wins,label);
      assert.deepEqual(counts(U),before.map((n,i)=>n+due(st[i])),label);
    }
    endings++;
  }
  for (const i of [order[0],order[3],order[5]]) for (let how=0;how<3;how++) {
    now = at; seed = state;
    const U = copy(T), tag = [k,g.ph,i,how].join("/");
    leave(U,i,how);
    assert.deepEqual(U.S.st,st,tag);
    assert(U.P(i),tag);
    if (g.ph === "end") assert.deepEqual(counts(U),before,tag);
    else if (U.S.g?.ph !== "end") {
      assert.equal(U.ids.includes(i),how===2,tag);
      assert.deepEqual(counts(U),before,tag);
      if (g.A) for (const key of ["A","B"]) assert.deepEqual(U.S.g[key],g[key],tag);
    }
    for (const id of U.ids) JSON.stringify(U.viewFor(id));
    branches++;
    if (g.ph === "end") continue;
    // 重連走完整名單，離席、斷線各自重播核對。
    const R = copy(U), save = seed;
    function replay(V) {
      now=at; seed=save;
      for (let step=0;step<600 && V.S.g && V.S.g.ph !== "end";step++) advance(V);
      assert.equal(V.S.g?.ph,"end",tag);
      return counts(V);
    }
    assert.deepEqual(replay(U),replay(R),tag); replays++;
  }
  now = at; seed = state;
}
function board(T) {
  const {game:k,g,st} = T.S;
  const rows = st.map((id,i) => ({id,tm:g.tms?.[id] ?? i, n:6-i, score:6-i, cap:6-i, k:6-i, ko:0, out:6-i, firstOut:6-i, rd:6-i, z:6-i, time:i+1}));
  if (k==="gun") {
    rows.sc = [0,0];
    for (const r of rows) {
      r.k=+!r.tm; r.d=+!!r.tm;
      rows.sc[r.tm]+=r.k;
    }
  } else if (["sumo","floor","tag","seat"].includes(k)) {
    rows.forEach((row,i)=>{ row.misses=i; row.falls=i; });
    if (k==="floor") rows.sc=rows.map(row=>-row.falls);
  } else rows.sc = [6,5,4,3,2,1];
  return k === "tug" ? {pos:10,taps:{}} : rows;
}
function advance(T) {
  const {game:k,g,host} = T.S, d = GAMES[k];
  if (T.S.waitBack) return tick(T);
  const act = (i,a,x) => T.act(i,a,x,g.r);
  if (d.live && g.ph === "play") {
    T.moved();
    return GAMES[k].over(T,g,board(T));
  }
  if (d.live && g.ph === "ready" && T.active(host)) return act(host,"go");
  if (k === "deep" && T.active(host)) return act(host,"closeTalk");
  if (k==="bottle" && g.ph==="ready" && g.spinAt>now) now=g.spinAt;
  if (k==="bottle" && T.active(g.t||g.from) && g.ph!=="spin")
    return act(g.t||g.from, {ready:"spin",choose:"kind",card:"done"}[g.ph],"ask");
  if (k==="king" && g.ph==="king" && T.active(g.t)) {
    const n=g.deck.findIndex(i=>T.active(i)&&!g.pair.includes(i));
    if(n>=0) return act(g.t,g.q?"give":"task",g.q?n+1:0);
  }
  if (k==="stroke" && g.ph==="draw" && T.active(g.t)) return act(g.t,"ink",[[0,9,20,20,300,300]]);
  if (k==="chain" && g.ph==="show") {
    if(!Object.keys(g.v).length) act(T.ids[0],"funny");
    return tick(T);
  }
  if (["king","chain","stroke","draw"].includes(k)) {
    const p=d.need(T,g)?.find(i=>T.active(i)&&!(i in g.v));
    if (!p) return tick(T);
    if (k==="king") {now+=1000;return act(p,"vote",g.pair[0]);}
    if (k==="stroke") return act(p,g.ph==="word"?"seen":"vote",T.ids.find(i=>i!==p));
    if (k==="chain") {
      const h=T.viewFor(p).g;
      if (h.stage==="poll") {
        const [i,pages]=h.ballot.find(([,l])=>l.some(x=>x[1]));
        return act(p,"funny",[i,pages.findIndex(x=>x[1])]);
      }
      if (h.stage==="pick") return act(p,"pick",T.ids.find(i=>i!==p && i!==h.hero));
      return h.ph==="draw"?act(p,"ink",[[0,9,20,20,300,300]]):act(p,"text","大象放風箏");
    }
    T.ink=[{w:9,p:[1,1,2,2]}];
    return act(p,"guess",T.viewFor(p).g.options.indexOf(g.rooms.find(r=>r.ids.includes(p)).word));
  }
  if(d.tableTalk) {
    if(k==="brow" && g.ph==="play" && g.n===0){
      const ref=g.refs.find(i=>T.active(i));
      if(!ref) return tick(T);
      now+=1000;
      return act(ref,"hit");
    }
    if(k==="brow" && g.ph==="ready" && !T.active(g.t)) return tick(T);
    if(!talkStep(T)) tick(T);
    return;
  }
  if (k === "bomb" && g.ph === "set") return act(T.ids[0],"light");
  if (k==="spy" && ["word","talk"].includes(g.ph)) {
    const p=d.need(T,g).find(i=>T.active(i) && !(i in g.v));
    return p?act(p,g.ph==="word"?"seen":"said","abcdef"):tick(T);
  }
  if (k === "spy" && g.ph === "vote" && !g.out.length) {
    const target = g.ids.find(i=>!g.spy.includes(i));
    for (const i of T.ids) if (target !== i && g.ph === "vote") act(i,"vote",target);
    if (g.ph === "vote") tick(T);
    return;
  }
  if (k === "bomb" && g.ph === "run") return tick(T);
  if (g.ph === "count") return tick(T);
  if (k==="slide" && g.ph==="aim" && now<g.since+g.readyMs) {
    const before=JSON.stringify(g);
    for (const id of T.ids) act(id,"throw",[0,0,850]);
    assert.equal(JSON.stringify(g),before,"倒數不能偷跑");
    now=g.since+g.readyMs;
  }
  if (d.score) now += 12000;
  for (const i of T.ids) {
    const a = d.bot?.(T,g,i);
    if (!a) continue;
    const prev = JSON.stringify(g);
    act(i,a[0],a[1]);
    if (prev !== JSON.stringify(g)) { now += 50; return; }
  }
  tick(T);
}
for (const k of games) {
  const T = create(k), idle = copy(T);
  if (k==="deep") {
    now+=600000; idle.pump(); assert.equal(idle.S.g.ph,"talk"); assert(!idle.S.g.void);
  } else if (GAMES[k].tableTalk) {
    for (let j=0;j<40 && idle.S.g.ph!=="end";j++) { assert(idle.S.g.due>now,k); tick(idle); }
    assert.equal(idle.S.g.ph,"end",k); assert.equal(idle.S.g.void,"idle",k);
  } else if (GAMES[k].ballot) {
    for (let j=0;j<250;j++) {
      const old=idle.S.g; tick(idle); assert.notEqual(idle.S.g.r,old.r);
      assert.equal(idle.S.g.ph,"pick"); assert.equal(idle.S.g.due,now+12000);
    }
  } else {
    for (let j=0;j<250 && idle.S.g && idle.S.g.ph !== "end";j++) tick(idle);
    assert.equal(idle.S.g?.void,"idle",k);
  }
  assert(idle.S.players.every(p => !p.sips && !p.wins && !p.rounds),k);
  now = T.S.g.since;
  for (const how of [0,1,2]) {
    const U = copy(T);
    U.moved();
    // 同一批心跳逾時，只剩 a。避免臥底等玩法先達成自然勝利條件。
    for (const i of ids.slice(2)) U.P(i).off = now;
    if (how === 2) { U.lost("b"); now+=8000; U.pump(); U.addPlayer("b"); }
    else { leave(U,"b",how); now+=8000; U.pump(); }
    assert(!U.S.waitBack,k); assert.deepEqual(U.roster,ids,k);
    assert.equal(U.S.g?.ph,"end",k);
    if(U.groups().some(l=>l.length===1 && l[0]==="b") && how===1) {
      const lost=["b"];
      assert.equal(U.S.g.lastHere,"a",k);
      assert.equal(U.P("a").wins,Number(k!=="brow"),k);
      assert.deepEqual(counts(U),ids.map(i=>Number(lost.includes(i))),k);
    } else {
      assert.equal(U.S.g.void,k==="deep"?undefined:"few",k);
      assert(U.S.players.every(p=>!p.sips && !p.wins),k);
    }
    assert(!U.viewFor("a").g.word && !U.viewFor("a").g.d,k);
  }
  now = T.S.g.since;
  const snapshots = new Map();
  for (let j=0;j<500 && T.S.g;j++) {
    const ph = T.S.g.ph;
    if (!snapshots.has(ph)) snapshots.set(ph,[copy(T),now]);
    if (ph === "end") break;
    if(k==="likely" && ph==="pick"){
      for(const id of T.ids) T.act(id,"vote",T.next(id),T.S.g.r);
      assert.equal(T.S.g.ph,"tie");
    } else advance(T);
  }
  assert.equal(T.S.g?.ph,"end",k+" "+T.S.g?.ph);
  const ranking = T.S.players.slice().sort((a,b) => b.wins-a.wins || a.sips-b.sips).map(p => p.id);
  for (const [U,time] of snapshots.values()) { now = time; checkPhase(U,ranking); }
  phases[k] = [...snapshots.keys()];
  const d = GAMES[k];
  if (!d.live && !d.score && !["timer","react"].includes(k)) continue;
  const [base,at] = snapshots.get(k === "react" ? "rule" : "play");
  now = at + 12000;
  if (k==="timer") { base.S.g.goal=1200; base.S.g.due=base.S.g.at+15000; }
  function finish(i,how) {
    const U = copy(base), g = U.S.g;
    U.moved();
    const scores = Object.fromEntries(ids.map((id,n) => [id,k==="timer"?1200-n:6-n]));
    if (d.score || k === "timer") {
      if(["rush","stack"].includes(k)) U.hint=Object.fromEntries(ids.map(i=>[i,[g.seed,scores[i]]]));
      for (const id of ids.slice(0,5)) U.act(id,"score",scores[id],g.r);
      U.hint = {f:[g.seed,1]};
      if(k==="run"){assert.deepEqual(g.v,{});g.v={...scores};}
      if (k === "timer") { g.v.f = scores.f; assert.deepEqual(g.v,scores); }
    } else if (k === "react") g.pt = scores;
    if (i) leave(U,i,how);
    if (g.ph !== "end") {
      if (d.live) d.over(U,g,board(U));
      else if (k === "react") d.fin(U,g);
      else { if (d.score) d.freeze(U,g,"f"); d.open(U,g); }
    }
    if (k === "run") { const saved=now; now=g.due; U.pump(); now=saved; }
    return counts(U);
  }
  const baseline = finish();
  assert(baseline.some(Boolean),k);
  for (const i of ["a","c","f"]) for (let h=0;h<3;h++) {
    const expected=h===1 ? ids.map(id=>Number(id===i || !!d.score && k!=="run" && id==="f")) : baseline;
    assert.deepEqual(finish(i,h),expected,[k,i,h].join("/")); comparisons++;
  }
}
for (const k of games.filter(k => GAMES[k].score)) {
  const T = create(k,4,2);
  tick(T); now += k==="catch"?14000:15000;
  const g = T.S.g;
  const [x,y] = g.A;
  // 舊版單值交卷需保留先前的進度封包。
  const submit=(id,n)=>{
    if(k==="stack" || k==="rush") (T.hint ||= {})[id]=[g.seed,n];
    T.act(id,"score",n,g.r);
    if(k==="run"){assert(!(id in g.v));T.moved();g.v[id]=n;}
    assert.equal(g.v[id],k==="tray"?n*100:n,k);
  };
  submit(x,k==="rush"?8:10); submit(y,0);
  T.drop(y,true,true);
  for (const id of g.B) submit(id,7);
  if (k === "run") tick(T);
  if(k==="run") {
    assert.deepEqual(g.sc,[10,14]); assert.deepEqual(g.lose,[y]);assert.equal(g.winner,null); assert(g.top.some(([id])=>id===y));
    assert.equal(T.P(x).sips,0); assert.equal(T.P(y).sips,1);
    T.addPlayer(y); assert.equal(T.P(y).du.at(-1)[1],1);
  } else {
    assert.deepEqual(g.avg,[k==="rush"?4:5,7]); assert.deepEqual(g.lose,[y]); assert.equal(g.winner,null);assert.equal(T.P(y).sips,1);
    T.addPlayer(y); assert.equal(T.P(y).du.at(-1)[1],1);
  }
}
for (const k of games.filter(k => GAMES[k].live || GAMES[k].score)) {
  const T = create(k,3);
  if (T.S.g.ph === "ready") T.act("a","go",null,T.S.g.r);
  T.addPlayer("late","旁觀");
  assert(T.S.bench.includes("late"));
  tick(T);
  assert(!T.S.st.includes("late"));
  assert.equal(Object.keys(T.S.g.cpu || {}).length,0,k);
}
for (const k of ["snake","tank","splash"]) {
  const T = create(k,3);
  T.S.opt[k]=1; assert.equal(teamMode(T.S,k),0);
}
console.log(JSON.stringify(phases));
console.log("回座",JSON.stringify(resumed));
console.log("階段核對",games.length,"款",Object.values(phases).flat().length,"階段",branches,"分支",comparisons,"結算比對",replays,"重播比對",endings,"末人結算");

// 實跑伺服器迴圈，不送操作時，自走、逾時與電腦不能算真人出手。
function simulation(k,n,opt) {
  const legacy=opt===3 && !GAMES[k].fill;
  const T = create(k,n,legacy?0:opt), L = new Live(T,()=>{},()=>{});
  if(legacy){
    assert(!GAMES[k].o?.[3],k);
    // 舊桌有補位，重連後照舊名單跑。
    const g=T.S.g;
    g.cpu={cpu0:{name:"補位"}};
    if(g.fs)g.fs.cpu0="shrimp";
  }
  if (T.S.g.ph === "ready") GAMES[k].act(T,T.S.g,"a","go");
  tick(T); L.sync(); clearInterval(L.tm);
  assert(L.w,k);
  return {T,L};
}
// 這段的賽車情境看亂數。固定起點，加新遊戲才不會換掉原本驗的局面。
seed = 3603974017;
for (const k of games.filter(k => GAMES[k].live)) {
  const {T,L} = simulation(k,4,0);
  for (let n=0;n<2400 && L.w;n++) { now+=100; L.loop(); }
  assert.equal(T.S.g.void,"idle",k);
  assert(!counts(T).some(Boolean),k);
  L.stop();
}
for (const k of ["snake","sumo","tag","seat","dodge","race2","floor","splash","tank"]) {
  const {T,L} = simulation(k,3,3);
  assert.equal(L.cpu.length,1,k);
  const g = T.S.g, w = L.w;
  if (k === "race2") {
    const cpu = w.b[L.cpu[0]];
    cpu.s = w.m.L-1; cpu.v = 200;
    now+=100; L.loop();
    assert(cpu.time && !w.first && w.left>8);
    w.b.a.steered = true;
  }
  if (k === "dodge") {
    w.b.a.k=4; w.b.b.k=2; w.left=.01;
  }
  if (k === "snake") {
    w.t=44.95; w.s.a.len=24; w.s.b.len=20; w.s.a.n=16; w.s.b.n=12; w.s.a.played=w.s.b.played=true; w.s.c.alive=false; w.s.c.t=w.t;
  }
  assert(!T.act("a","touch",null,g.r));
  for(const id of ["a","b"]) L.msg(id,k==="sumo"?{k:"d",p:1,a:0}:{k:"i",x:1,y:0,a:0,u:true,n:1,r:g.r,rd:w.rd});
  T.lost("c"); T.addPlayer("c");
  for (let n=0;n<2400 && L.w;n++) { now+=100; L.loop(); }
  assert.equal(g.ph,"end",k);
  assert.equal(g.tab.length,3,k);
  assert(!g.tab.some(x=>x.id===L.cpu[0]));
  if (k === "dodge" || k === "snake") assert.deepEqual(counts(T),[0,0,1],k);
  L.stop();
}
for (const k of games.filter(k=>GAMES[k].score)) {
  const T = create(k,2); tick(T);
  const g = T.S.g;
  now+=5000;
  move(T,"a");
  T.lost("b");
  assert.equal(T.S.waitBack.id,"b"); now+=8000; T.pump();
  assert(!T.S.waitBack);
  assert.equal(g.ph,"end");
  assert(!g.lastHere && g.void && !g.forfeit);
  assert.equal(T.P("a").wins,0,k+JSON.stringify(g));
  assert.deepEqual(counts(T),[0,0],k+JSON.stringify(g));
  T.addPlayer("b");
  assert(!T.P("b").du && !T.S.sip);
  const U = create(k,3); tick(U);
  const h = U.S.g;
  if(k==="stack"){
    U.act("a","score",[0,h.seed,"idle",0],h.r);
    assert.equal(h.v.a,undefined);
    now+=15000;
  }
  for (const i of U.ids) U.act(i,"score",[5,h.seed,"idle",0],h.r);
  if (k === "run") tick(U);
  assert.equal(h.void,"idle"); assert(!counts(U).some(Boolean));
}
console.log("PASS 即時無操作、補位、重連、兩人離席、無觸控交分");

// 除最後一票外都已送達，對照不離席的同一局。
for (const k of ["minor","likely","never","know","far","shrimp"]) {
  const T = create(k), g = T.S.g;
  if (k==="know") g.t="b";
  const vote = (U,n) => U.act(ids[n],k === "far" ? "num" : k === "shrimp" ? "bet" : "vote",
    k === "far" ? g.a + n : k === "likely" ? (n===2 ? "b" : "c") : k === "never" ? [0,n===2?3:0] : k === "shrimp" ? n % 3 : +(n === 2),g.r);
  for (const n of [1,0,2,3,4]) vote(T,n);
  const at = now, state = seed;
  function finish(id,h) {
    now = at; seed = state;
    const U = copy(T);
    if (id) leave(U,id,h);
    vote(U,5);
    if (k==="likely" && id && (id==="c" || h===2)) {
      for (const i of U.ids) if (!(i in U.S.g.v) || U.S.g.v[i]==="c") {
        U.act(i,"vote",h===2 ? i==="c"?"b":"c" : i==="b"?"d":"b",U.S.g.r);
      }
      if (U.S.g.ph!=="end") tick(U);
    }
    if (k==="minor" && id==="c" && h!==2) {
      assert.notEqual(U.S.g.r,g.r); assert.equal(U.S.g.ph,"end"); assert(U.S.sip);
      return counts(U);
    }
    if (k === "shrimp") tick(U);
    assert.equal(U.S.g.ph,"end",k);
    return counts(U);
  }
  const control = finish();
  assert(control.some(Boolean),k);
  for (const id of ["a","c","e"]) for (let h=0;h<3;h++) {
    const actual=finish(id,h);
    if(k==="far" && h===1) assert.deepEqual(actual,ids.map(i=>Number(i===id)));
    else if (GAMES[k].ballot && id==="c" && h!==2) {
      assert.deepEqual(actual,control,k+" 投完離席照判");
    } else assert.deepEqual(actual,control,k);
  }
}
for (const n of [5,7,9,11]) {
  const T = new Table(freshState("room"));
  for (let j=0;j<n;j++) T.addPlayer("p"+j,"玩家"+j);
  for (const args of [["new"],["ready"],["mode","team"],["game","rush"],["go"]])
    assert(T.act("p0","cup",args),args.join());
  const {A,B} = T.S.g;
  assert.equal(A.length,B.length); assert.equal(A.length+B.length,n-1);
  tick(T);
  for (const id of T.ids) {
    const n=A.includes(id)?8:2;
    if(["rush","stack"].includes(T.S.game)) (T.hint ||= {})[id]=[T.S.g.seed,n];
    T.act(id,"score",n,T.S.g.r);
    assert.equal(T.S.g.v[id],T.S.game==="tray"?n*100:n);
  }
  assert.deepEqual(T.S.cup.pt,[2,0]);
  assert.equal(T.S.players.filter(p=>!p.rounds).length,1);
}
console.log("PASS 54 次交卷對照、5/7/9/11 人等額上場");

// 三人組總分 18 高於兩人組 14，但平均 6 低於 7。
for (const k of games.filter(k => GAMES[k].score)) {
  if(k==="run"){
    const U=create(k,5);
    assert(!U.S.g.A && !U.S.g.B);
    U.S.opt[k]=1; assert.equal(teamMode(U.S,k),0); continue;
  }
  const T = create(k,5,1);
  tick(T); now += 12000;
  const g = T.S.g, large = g.A.length === 3 ? g.A : g.B;
  assert.equal(large.length,3);
  for (const id of T.ids) {
    const n=large.includes(id)?6:7;
    if(["rush","stack"].includes(T.S.game)) (T.hint ||= {})[id]=[g.seed,n];
    T.act(id,"score",n,g.r);
    assert.equal(g.v[id],T.S.game==="tray"?n*100:n);
  }
  if (k === "run") tick(T);
  assert.deepEqual([...g.lose].sort(),[...large].sort(),k);
}
console.log("PASS 奇數人計分比平均");

// 旁觀者的進出不能重置喊價，抓到吹牛時仍記在原喊價者帳上。
{
  const T = create("liar"), g = T.S.g, by = g.t;
  T.act(by,"bid",[30,6],g.r);
  assert.equal(g.bid[2],by);
  assert(Object.values(g.d).flat().some(n => n !== 1 && n !== 6));
  const next = g.t;
  T.addPlayer("late","新客"); T.drop("late",true,true);
  assert.deepEqual(g.bid,[30,6,by]);
  for (const id of ids)
    assert.deepEqual(Object.keys(T.viewFor(id).g.d),[id]);
  for (const how of [0,1,2]) {
    const U = copy(T);
    leave(U,by,how);
    U.act(next,"catch",null,U.S.g.r);
    assert.deepEqual(U.S.g.lose,[by]);
    assert.equal(U.P(by).sips,1);
  }
}
console.log("PASS 吹牛骰旁觀進出、手牌、離場後抓骰");

// 十八啦，前三人已擲出 3、5、9 點，最後一人擲出 7 點。
{
  const T = create("bowl",4), g = T.S.g;
  g.c = {a:[6,6,1,2], b:[6,6,2,3], c:[6,6,4,5]};
  for (const id of ["a","b","c"]) T.act(id,"roll",null,g.r);
  function roll(id,h) {
    const U = copy(T);
    if (id) leave(U,id,h);
    U.S.g.c.d = [6,6,3,4];
    U.act("d","roll",null,g.r);
    assert.equal(U.P("c").wins,Number(!(id==="c" && h===1)));
    assert.deepEqual(U.S.g.c.c,[6,6,4,5]);
    return counts(U);
  }
  const control = roll();
  assert.deepEqual(control,[1,0,0,0]);
  for (const id of ["a","b","c"]) for (let h=0;h<3;h++) assert.deepEqual(roll(id,h),h===1?["a","b","c","d"].map(i=>Number(i===id)):control);
}
console.log("PASS 十八啦 9 次已擲點數對照");

const checkpoint=[seed,now];
for (const k of games) {
  const U=create(k), g=U.S.g;
  U.addPlayer("late","新朋友");
  assert(!U.act("late","touch",null,g.r),k);
  if (k==="deep") { assert(!U.S.idleUntil && !U.act("b","touch",null,g.r)); continue; }
  assert(U.S.idleUntil,k);
  assert(!U.act("b","touch",null,g.r) && U.S.idleUntil,k);
  for(let j=0;j<40 && U.S.idleUntil && g.ph!=="end";j++){
    if(GAMES[k].score || GAMES[k].live) move(U);
    else if(k==="bomb" && g.ph==="run"){now+=1000;U.act(g.t,"pass",null,g.r);}
    else advance(U);
  }
  assert.notEqual(g.void,"idle",k);
  assert(!U.S.idleUntil,k);
}
{
  const T=create("run",3); tick(T); now+=12000;
  const g=T.S.g;
  T.act("b","score",3,g.r);
  T.lost("b");
  const late=copy(T);
  now+=10000; T.addPlayer("b");
  assert.equal(g.v.b,undefined); assert(!T.S.waitBack);
  T.act("a","score",2,g.r);
  assert.equal(g.ph,"play"); tick(T);
  assert.equal(g.ph,"end"); assert(g.void);
  now+=10000; late.addPlayer("b");
  assert(!late.S.g.lastHere && !late.P("b").sips);
  const U=create("liar",2);
  U.act(U.S.g.t,"bid",[U.S.g.base,3],U.S.g.r);
  U.drop("b",true,true);
  assert.equal(U.S.g.lastHere,"a");
}
console.log("PASS 首觸、旁觀、寬限內外、明確離席");
for (const [k,a,x] of [["spy","seen"],["likely","vote","b"],["gun","go"],["brawl","go"],["deep","swap"],["deep","pass"],["deep","closeTalk"],["bottle","spin"],["king","task",1]]) {
  const T=create(k), g=T.S.g;
  if (k==="deep") assert(!T.S.idleUntil); else assert(T.S.idleUntil);
  T.act(k==="king" ? g.t : k==="bottle" ? g.from : "a",a,x,g.r);
  if(a==="seen") {
    assert(T.S.idleUntil);
    for(const id of T.ids) T.act(id,"seen",null,g.r);
    T.act("a","said","市場有賣",g.r);
  }
  if(a==="go"){assert(T.S.idleUntil);move(T);}
  assert(!T.S.idleUntil,k+"/"+a);
  assert(!g.void,k);
}
{
  const T=create("deep",3), g=T.S.g;
  T.act("a","next",null,g.r);
  assert.equal(T.S.g,g); now+=3000; T.pump();
  assert.equal(T.S.cnt.deep,1);
  assert(T.S.g!==g);
  T.act("a","closeTalk",null,T.S.g.r);
  assert.equal(T.S.cnt.deep,2);
}
{
  const T=create("liar",3), g=T.S.g, id=g.t, dice=structuredClone(g.d);
  T.lost(id);
  assert.equal(g.t,id); assert.equal(g.due-now,15000);
  now+=10000; T.addPlayer(id); assert.equal(g.due-now,5000);
  assert.deepEqual(g.d,dice);
  for(let n=g.base;n<=g.base+3;n++) {
    const p=g.t;
    T.act(p,"bid",[n,3],g.r);
    assert.equal(g.bid[2],p);
  }
  assert.equal(g.bid[2],id);
}
console.log("PASS 稀少操作、換題、跳過後再次輪到");
[seed,now]=checkpoint;

// 用一般座位送動作，走到自然結算。真人名額不足的組合驗證拒絕開局。
function playLive(T, actions) {
  const k = T.S.game, g = T.S.g, L = new Live(T,()=>{},()=>{});
  L.sync(); clearInterval(L.tm);
  if (k==="snake") { assert(!T.act("a","touch",null,g.r)); }
  for (let n=1;n<=1800 && L.w;n++) {
    now+=100; L.loop();
    if (!L.w || n%5!==1 && !(k==="tug" && n===13)) continue;
    for (const [j,id] of g.order.entries()) {
      const a = j + n/17, m = {k:"i",x:Math.cos(a),y:Math.sin(a),n,r:g.r,rd:L.w.rd};
      if (k==="sumo") Object.assign(m,{k:"d",a,p:.8});
      if (k==="snake") { delete m.x; delete m.y; Object.assign(m,{a,X:L.w.s[id].x,Y:L.w.s[id].y,h:1}); }
      if (k==="tug") { if(n!==13) continue; Object.assign(m,{k:"h",n:0,s:2}); }
      if (["gun","tank","splash","dodge","brawl"].includes(k) && n%10===6) Object.assign(m,{k:"f",a,s:n});
      L.msg(id,m); actions.add(m.k);
    }
  }
  assert(!L.w,k);
}
let played=0, unavailable=0;
for (const k of games) {
  const d=GAMES[k], actions=new Set(), results=[];
  for (const n of [2,3,6,10]) {
    if(n<d.min || n>d.max) {
      const U=new Table(freshState("room"));
      for(const i of [...ids,"g","h","i","j"].slice(0,n)) U.addPlayer(i,i);
      assert(!U.act("a","lob",k)); assert(!U.act("a","start"));
      results.push("拒開"); unavailable+=50; continue;
    }
    let voids=0;
    for(let j=0;j<50;j++) {
      const T=create(k,n), act=T.act.bind(T);
      T.act=(p,a,x,r)=>{
        const before=JSON.stringify(T.S.g), ok=act(p,a,x,r);
        if(ok && before!==JSON.stringify(T.S.g)) actions.add(a);
        return ok;
      };
      for(let step=0;step<1000 && T.S.g.ph!=="end";step++) {
        const g=T.S.g;
        if (d.live && g.ph==="play") playLive(T,actions);
        else if(d.score && g.ph==="play") {
          now=g.due-1;
          for(const [j,id] of T.ids.entries()) {
            const v=j+1;
            if(k==="stack" || k==="rush") (T.hint ||= {})[id]=[g.seed,v];
            if(k==="run") {
              runHint(T,g,id,{course:g.seed,d:[0],tap:.3+j*.09});
            } else T.act(id,"score",v,g.r);
          }
          if(g.ph==="play") tick(T);
        } else if(k==="bomb" && g.ph==="run" && !g.n) {now+=1000;T.act(g.t,"pass",null,g.r);}
        else advance(T);
      }
      const tag=[k,n,j,T.S.g.ph].join("/");
      assert.equal(T.S.g.ph,"end",tag);
      if(T.S.g.void) {
        assert(judged(k) && T.S.g.void===true,tag);
        assert.deepEqual(T.S.g.lose,[],tag);
        assert(!T.S.sip && !T.S.cnt[k] && T.S.players.every(p=>!p.rounds),tag);
        voids++; played++; continue;
      }
      assert.equal(T.S.cnt[k],1,tag);
      assert(T.S.players.every(p=>p.rounds===1),tag);
      played++;
    }
    if (!judged(k)) assert.equal(voids,0,k); results.push(voids+"/50");
  }
  console.log("矩陣",k,results.join(" "),[...actions].join(","));
}
console.log("PASS 正常結算",played,"低於人數下限",unavailable);

// 奇數桌不可分大小隊。用對抗賽等額上場，另核對旁觀者與末格總分。
for (const k of ["gun","sumo","seat","tag","floor"]) for (const n of [3,5,7]) {
  const T=new Table(freshState("room"));
  for(const id of [...ids,"g"].slice(0,n))T.addPlayer(id,id);
  T.act("a","lob",k);
  assert(!T.act("a","opt",k==="gun"?0:1),k);
  if(k==="tag" && n===7)assert(!T.can(k));
  if(k!=="seat"){
    for(const a of [["new"],["ready"],["mode","team"]]) assert(T.act("a","cup",a));
    assert(!T.act("a","cup",["game",k]),k);
    assert(T.act("a","cup",["quit"]));
    if(n===3)T.addPlayer("d","d");
    else T.drop(T.ids.at(-1),true,true);
  }
  for(const a of [["new"],["ready"],["mode","team"],["game",k],["go"]]) assert(T.act("a","cup",a),k+a);
  if(k==="gun") T.act("a","go",null,T.S.g.r);
  tick(T);
  const U=copy(T),g=T.S.g,L=new Live(T,()=>{},()=>{});
  L.sync();clearInterval(L.tm);
  const w=L.w;
  assert.equal(g.A.length,g.B.length,k);
  assert.equal(g.order.length,n===3 && k!=="seat"?4:n-1);
  assert.equal(L.cpu.length,0);
  T.addPlayer("late","旁觀");
  assert(!g.order.includes("late") && T.S.bench.includes("late"),k);
  for (const id of g.order) L.msg(id,k==="sumo"?{k:"d",a:0,p:.5}:{k:"i",x:1,y:0,r:g.r,rd:w.rd});
  let frame;
  const eliminated={};
  let round=1;
  L.out=m=>{
    frame=m;
    // 同一幀可能先淘汰再開下一輪，依事件順序認定輪次。
    if(k==="seat"){
      for(const [ev,id] of m.e){
        if(ev==="go") round=id;
        if(ev==="lose") eliminated[id]=round;
      }
      assert.equal(round,m.r);
    }
  };
  for (let i=0;i<500 && L.w;i++) { now+=100; L.loop(); }
  assert.equal(g.ph,"end",k);
  assert.equal(g.tab.length,g.order.length,k);
  const totals=[0,0];
  for (const row of g.tab) {
    const b=frame.b.find(q=>q[0]===row.id);
    const value=k==="floor"?-b[19]:k==="gun"||k==="sumo"?b[8]:k==="seat"?(eliminated[row.id]||99):-b[8];
    assert.equal(value||0,(k==="gun"?row.k:k==="sumo"?row.pt:k==="seat"?row.rd:-row.misses)||0,k);
    if (k==="seat") {
      assert.equal(frame.sits[row.id],row.sits);
      assert.equal(row.sits,row.rd===99 ? round : row.rd-1);
    }
    totals[+g.B.includes(row.id)]+=k==="seat" ? frame.sits[row.id] : value;
  }
  assert.deepEqual(g.sc,totals,k);
  assert.equal(T.P("late").rounds,0);
  const h=U.S.g;
  U.moved();
  for(const tie of [false,true]){
    const V=copy(U), rows=h.order.map(id=>{
      const tm=+h.B.includes(id), loss=+(id===h.A[0] || tie && id===h.B[0]);
      return {id,tm,misses:loss,rd:2-loss,k:k==="gun" ? +(id===h.B[0] || tie && id===h.A[0]) : 0,d:loss,pt:-loss,ko:0};
    });
    GAMES[k].over(V,V.S.g,rows);
    assert.deepEqual(V.S.g.lose.slice().sort(),tie?[]:h.A.slice().sort(),k);
    assert.equal(V.S.g.winner,tie?null:1,k);
  }
}
console.log("PASS 五款等額分隊、總分、旁觀與末格成績");
for (const k of ["gun","sumo","seat","tag","floor","tank","brawl"]) {
  const opt=k==="gun"?2:0;
  const idle=simulation(k,3,opt);
  for(let j=0;j<150 && idle.L.w;j++){now+=100; idle.L.loop();}
  assert.equal(idle.T.S.g.void,"idle",k);
  const {T,L}=simulation(k,3,opt), g=T.S.g;
  L.msg("late",{k:"i",x:1,y:0});
  L.msg("a",k==="sumo"?{k:"d",p:1,a:0}:{k:"i",x:1,y:0,r:g.r,rd:L.w.rd});
  now+=300; L.loop();
  L.msg("a",k==="sumo"?{k:"d",p:1,a:1,n:2}:{k:"i",x:0,y:1,r:g.r,rd:L.w.rd});
  const {a,b}=L.w.b;
  if(k==="tag") b.misses=1;
  else if(k==="floor") b.falls=1;
  else a[({sumo:"ko",seat:"sits",brawl:"cap"})[k] || "k"]=1;
  assert(!L.rows(L.w).nudge,k);
  for(let j=0;j<(["tank","brawl"].includes(k)?622:450) && L.w;j++){
    if(k==="tag") L.msg("a",{k:"i",x:Math.floor(j/5)%2?-1:1,y:0,r:g.r});
    now+=100; L.loop();
  }
  if(k==="tag") assert(!g.cancelled);
  assert.deepEqual(g.lose.slice().sort(),["b","c"],k);
  assert.deepEqual(counts(T),[0,1,1],k);
  assert.equal(g.tab[0].id,"a",k);
}
console.log("PASS 七款個人賽未出手並列末位、全桌無動作十五秒收桌");

{
  const {T,L}=simulation("tank",2,0), g=T.S.g;
  const since=g.since, left=L.w.left;
  T.lost("b"); now+=2000; L.loop();
  T.addPlayer("b"); assert.equal(T.dueAt(),now+1000);
  now+=999; L.loop();
  L.msg("a",{k:"i",x:1,y:0,r:g.r});
  assert(!L.played.size && T.S.resumeAt);
  assert.equal(L.w.left,left);
  now++; L.loop();
  assert(!T.S.resumeAt && !T.S.waitBack);
  assert.equal(g.since,since+3000);
  move(T,"a",L); L.stop();
}
// 主動離席和整批心跳逾時分開驗。
{
  const {T,L}=simulation("tank",6,0),g=T.S.g;
  move(T,"a",L);
  for(const id of ids.slice(1)) T.drop(id,false,true);
  assert.equal(g.lastHere,"a");
  assert.equal(T.P("a").wins,1);
  assert.deepEqual(counts(T),[0,1,1,1,1,1]);
  assert(!T.S.waitBack && !g.void);
  L.stop();
}
