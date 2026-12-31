import { move, SimTable, firstPlay } from "./lib/play.mjs";
// 固定種子重跑真局，僅替換時鐘與亂數。
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { Table, freshState, passMax, CUP } from "../shared/engine.js";
import { Live } from "../shared/live.js";
import { GAMES } from "../shared/games.js";

// 只用本人能看到的選項操作，給跨款流程測試共用。
export function talkStep(T) {
  const {game:k,g}=T.S, send=(p,a,x)=>T.act(p,a,x,g.r);
  if(g.ph==="ready") return send(g.t,"start");
  if(k==="soup"){
    if(g.ph==="who") return send(g.t,"winner",T.next(g.t));
    return send(g.t,g.n?"solved":"ans",0);
  }
  if(k==="brow"&&g.ph==="choose") return send(g.t,"pick",0);
  if(k==="sheep" && g.ph==="play"){
    const id=T.local?g.t:T.ids.find(p=>!(p in g.v));
    return id&&send(id,"serve",T.viewFor(id).g.mine[0]);
  }
  if(k==="sheep" && g.ph==="check") return send(g.t,g.i%2?"eat":"flip");
  if(g.ph==="guess"&&k!=="gossip") return send(g.t,"guess",T.next(g.t));
  for(const id of T.ids){
    if(id in g.v) continue;
    const v=T.viewFor(id).g;
    if(!v.need.includes(id)) continue;
    if(g.ph==="write" || g.ph==="make"){
      const text=k==="fib"?String(100+T.ids.indexOf(id)):"回覆"+id;
      return send(id,"text",k==="quip"?[v.mine.find(z=>!z.a).d,text]:text);
    }
    if(g.ph==="pick") return send(id,"pick",k==="gossip"?0:T.next(id));
    if(g.ph==="guess") return send(id,"guess",T.next(id));
    if(g.ph==="name") return v.targets&&!v.targets.length?false:send(id,"name",v.targets?.[0]||T.next(id));
    if(g.ph==="read") return send(id,"vote",T.next(id));
    if(g.ph==="vote") return send(id,"vote",k==="sign"?v.cards.findIndex(z=>!z.own&&!z.away):k==="fib"&&v.mine===0?1:0);
  }
  return false;
}
let now;
function finish(T, k, scenario, observe) {
  const d = GAMES[k], live = new Live(T, () => {}, () => {});
  live.schedule = () => {}; // 手動推進每一幀
  for (let step = 0; step < 6000; step++) {
    const g = T.S.g;
    if(g) observe?.(T);
    if (!g || g.ph === "end") return g;
    if(T.local && g.hand) {
      const id=d.need?.(T,g)?.find(i=>!(i in g.v)) || g.t || g.from;
      assert.equal(g.due,k==="mine"?now+15000:0,k);
      assert(T.act(id,"serve",null,g.r) && g.due>now,k);
      if(k==="mine") assert.equal(g.due,now+10000);
      continue;
    }
    if (T.local && !g.due && ["far","bowl","gate"].includes(k) && g.ids) {
      const id=g.t || g.ids.find(i=>!(i in g.v));
      assert(T.act(id,"serve",null,g.r) && g.due>now,k);
      continue;
    }
    if (g.ph==="handoff") {
      assert(T.local && !g.due && T.act(g.t,"serve",null,g.r),k);
      assert.notEqual(g.ph,"handoff",k);
      continue;
    }
    if (k==="bottle" && g.ph==="ready") {
      if(g.spinAt) now=g.spinAt;
      assert(T.act(g.from,"spin",null,g.r) && g.ph==="spin");
      continue;
    }
    if(k==="bottle" && g.ph==="choose") {
      assert(T.act(g.t,"kind","ask",g.r) && g.ph==="card");
      continue;
    }
    if(k==="bottle" && g.ph==="card"){
      assert(T.act(g.t,g.count===g.total?"drink":"done",null,g.r));
      continue;
    }
    if(k==="king" && g.ph==="king"){
      const nums=T.viewFor(g.t).g.nums;
      if(!g.q) T.act(g.t,"task",0,g.r);
      for(const x of nums.slice(0,2)) T.act(g.t,"give",x,g.r);
      assert.equal(g.ph,"do"); assert(g.acting); T.act(g.t,"perform",null,g.r); assert(g.acting && !g.actor); T.act(g.pair[0],"perform",null,g.r); now+=3000; T.act(g.pair[1],"perform",null,g.r); assert(!g.acting); continue;
    }
    if(k==="king" && g.ph==="do"){
      now=g.since+1300;
      for(const id of d.need(T,g)) T.act(id,"vote",g.pair[0],g.r);
      assert.equal(g.ph,"end");continue;
    }
    if (g.waitCup) {
      assert(T.local && !g.due && T.act(g.t,"cupReady",null,g.r));
      assert(!g.waitCup && g.due>now);
      continue;
    }
    if(!["tie","zero","alone","few"].includes(scenario)) firstPlay(T,ms=>now+=ms);
    if(k==="spy" && g.ph==="word" && !T.local){
      for(const id of T.ids) T.act(id,"seen",null,g.r);
      assert.equal(g.ph,"talk");
      continue;
    }
    if(k==="spy" && g.ph==="talk" && !T.local){
      for(const id of g.od) for(const phrase of ["我在巷口看過","有點貴","好吃","喜歡","快樂","涼爽"]){
        if(g.ph!=="talk" || id in g.v) break;
        T.act(id,"said",phrase,g.r);
      }
      if(g.ph==="talk") {now=g.due;T.pump();}
      continue;
    }
    if(d.tableTalk && talkStep(T)) continue;
    if (scenario==="catchSpy" && g.ph==="vote") {
      const spy=g.spy[0];
      T.ids.forEach(i=>T.act(i,"vote",i===spy?T.next(i):spy,g.r));
      assert.equal(T.S.g.win,"civ");
      continue;
    }
    if (scenario==="soloPick" && g.ph==="bet") {
      T.ids.forEach((id,j)=>T.act(id,"stand",j?"n":"y",g.r));
      assert.equal(g.ph,"flip");
      assert.equal(Object.values(g.side).filter(v=>v==="y").length,1);
      continue;
    }
    if (scenario==="perfect" && g.ph==="play") {
      now=g.at+g.goal*10;
      for (const i of T.ids) T.act(i,"score",g.goal,g.r);
      assert.equal(g.ph,"end");
      assert(g.tab.every(row=>row[2]===0));
      continue;
    }
    if (d.free) { T.act("p0", "closeTalk", null, g.r); continue; }
    if (d.live && g.ph === "play") {
      live.sync();
      if (scenario === "void") T.ids.forEach(i => T.lost(i));
      else if(scenario!=="silent" && T.S.idleUntil) assert(move(T,T.ids[0],live));
      for (let i = 0; live.w && i < 15000; i++) {
        now += i % 3 ? 33 : 34;
        live.loop();
      }
      assert(!live.w, k);
      continue;
    }
    if (d.score && g.ph==="play" && ["few","alone","tie","zero"].includes(scenario)) {
      now = g.due-500;
      const lost=scenario==="few" || scenario==="alone";
      if (lost) {
        if(scenario==="few") move(T);
        T.lost("p1");
        assert.equal(T.S.waitBack.id,"p1");
        now=T.S.waitBack.until; T.pump();
        assert(!T.S.waitBack);
        assert.equal(g.ph,"end");
        if (scenario==="few") T.lost("p0");
        assert.deepEqual(g.lose,[]);
        assert.equal(g.void,scenario==="few"?"few":"idle");
        assert(!g.lastHere && !T.S.sip && T.S.players.every(p=>!p.wins && !p.sips));
        continue;
      }
      else for (const id of T.ids) {
        if(k==="run" && scenario==="tie") move(T,id);
        T.act(id,"score",scenario==="tie"?1:0,g.r);
      }
      now+=lost?1:500;
      T.pump();
      assert(g.void,k);
      assert.deepEqual(g.lose,[],k);
      continue;
    }
    if (scenario==="boom") {
      const cap = g.cap[g.tm], who = (g.tm ? g.B : g.A).find(i=>i!==cap);
      T.act(cap,"clue",["晨光",1],g.r);
      T.act(who,"tap",g.key.indexOf(3),g.r);
      assert(T.S.g.boom);
      continue;
    }
    const at = T.dueAt();
    // 十位一般玩家照機器人的決策送操作，保留完整待準備名單。
    if (scenario==="table" && !d.tableTalk) {
      const moves=T.ids.map(id=>[id,T.botAt(id)]).filter(x=>x[1]).sort((a,b)=>a[1]-b[1]);
      if (moves.length && moves[0][1] < at) {
        const [id,t]=moves[0], [a,x]=T.bw[id].a;
        now=Math.max(now,t);
        delete T.bw[id];
        T.act(id,a,x,g.r);
        continue;
      }
    }
    if (Number.isFinite(at)) { now = Math.max(now, at); T.pump(); }
    else {
      now += 2100;
      const a = { point:"point",read:"serve",ask:"give",recap:"more", ready:"go", set:"light", talk:"tovote", out:"more", show:"more" }[g.ph];
      if (!a || !T.act("p0", a, null, g.r)) throw Error(k+" 卡在 "+g.ph);
    }
  }
  throw Error(k+" 超時 "+T.S.g?.ph);
}

function* plans(k,d) {
  yield [Math.min(10,d.max || 10),0,"room"];
  if (d.min <= 2) yield [2,0,"room"];
  for (let o = 1; o < d.o?.length; o++) yield [6,o,"room"];
  if (!d.phones) yield [Math.min(5,passMax(k)),0,"local"];
  yield [6,0,"drop"];
  if (k==="soup") { yield [4,0,"solve"]; yield [5,0,"leave"]; }
  if (k==="spy") yield [4,0,"catchSpy"];
  if (k==="raid") yield [4,0,"silent"];
  if (k==="gate") yield [4,0,"soloPick",15];
  if (k==="timer") yield [3,0,"perfect"];
  if (k==="tug") yield [2,0,"silent"];
  if (d.score) for (const m of ["few","alone","tie","zero"]) yield [2,0,m];
  if (k==="spy") yield [4,0,"quit"];
  if (k==="sneak") yield [8,0,"repeat",35];
  if (k==="cipher") { yield [4,0,"silent"]; yield [4,0,"boom",10]; }
  if (k==="shout") { yield [6,1,"idle"]; yield [6,2,"silent"]; }
  if (["likely","spy","minor","bottle","sheep","gate","shrimp","soup","never","know","wave","bowl","timer","draw","stroke"].includes(k)) yield [5,0,"repeat",40];
  if (d.live) yield [Math.max(2,d.min),0,"void"];
  for (const m of ["team","duel"]) if (CUP[m].includes(k)) yield [6,0,m];
  if (!d.live && !d.free) yield [Math.max(3,d.min),0,"repeat",k==="sneak"?120:30];
  yield [Math.min(10,d.max || 10),0,"table"];
}

export function endings(visit = () => {}, observe) {
  const real = Date.now, random = Math.random, bytes = crypto.getRandomValues;
  let seed = 371, count = 0, total = 0, types = 0;
  const rnd = () => seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
  now = 1e12;
  Math.random = () => rnd()/4294967296;
  crypto.getRandomValues = a => { for (let i=0;i<a.length;i++) a[i]=rnd()>>>8; return a; };
  Date.now = () => now;
  try {
    for (const [k,d] of Object.entries(GAMES)) {
      if (process.env.END_ONLY && !process.env.END_ONLY.split(",").includes(k)) continue;
      seed = [...k].reduce((v,c)=>v*31+c.charCodeAt(0),371)>>>0;
      now = 1e12;
      const seen = new Set(), flags = new Set(), results = new Set();
      for (const [n,o,scenario,reps=1] of plans(k,d)) {
        const mode = ["local","solve"].includes(scenario) ? "local" : "room";
        const T = new SimTable(freshState(mode)), S = T.S;
        for (let i=0;i<n;i++) {
          T.addPlayer("p"+i,"玩家"+"甲乙丙丁戊己庚辛壬癸"[i],[0,0,1,3,2,0,0,0],!d.tableTalk && !["table","few","alone","tie","zero","silent"].includes(scenario) && (scenario!=="idle" || i===1));
          if (i%2===0) T.act("p"+i,"dry",1);
        }
        S.host = "p0";
        const act = (a,x) => assert(T.act("p0",a,x,S.g?.r), k+" "+a+" "+x);
        if (d.max && d.max<10 && scenario==="room" && !o) {
          const full=new SimTable(freshState(mode));
          for(let j=0;j<10;j++) full.addPlayer("p"+j,"玩家"+j);
          assert(!full.can(k),k);
        }
        if (CUP[scenario]) {
          if(scenario==="duel" && d.min>2){
            for(const x of [["new"],["ready"],["mode","duel"]]) act("cup",x);
            assert(!T.act(S.host,"cup",["game",k]));
            assert(!S.game);
            continue;
          }
          for (const x of [["new"],["ready"],["mode",scenario],["game",k],["go"]]) act("cup",x);
        } else {
          act("lob",k);
          if (d.o) act("opt",o);
          act("start");
        }
        if(scenario==="table") for(let i=n;i<10;i++) {
          T.addPlayer("p"+i,"觀眾"+i);
          assert(S.bench.includes("p"+i));
        }
        for (let r=0;r<reps;r++) {
          if (r) {
            now+=3000;
            if(d.tableTalk && !T.local) for(const id of T.ids) assert(T.act(id,"next",null,S.g.r));
            else act("next");
          }
          const last = S.sip, before = S.players.map(p=>p.sips), chain = {...S.historyBook?.chain};
          if (S.idleUntil && !["void","alone","silent","zero","tie","table"].includes(scenario)) {
            assert(!T.act(T.ids[0],"touch",null,S.g.r));
            if (scenario==="leave") assert(talkStep(T));
            if (scenario==="quit") {
              for(const id of T.ids) T.act(id,"seen",null,S.g.r);
              assert(T.act(S.g.od[0],"said","週末在市場附近見過",S.g.r));
            }
          }
          if (scenario==="quit") T.drop(S.g.spy[0],false,true);
          if (scenario==="leave") T.drop(S.g.t,false,true);
          if (scenario==="drop") T.drop("p5");
          const g = finish(T,k,scenario,observe);
          total++;
          assert(g,k+" "+scenario);
          if(scenario==="solve") assert(g.ok);
          const loss = g.lose || [], wins = S.roundWins || [];
          // 信件和海龜湯途中也會喝，結算只列最後一次。
          const paid = Object.fromEntries(S.players.map((p,i)=>[p.id,["letter","soup"].includes(k)
            ? (last!==S.sip && S.sip?.who.includes(p.id) ? S.sip.ns?.[p.id] ?? S.sip.n : 0)
            : p.sips-before[i]]));
          const label = [k,n,o,scenario,r].join("/");
          assert.equal(new Set(loss).size,loss.length,label);
          if(k==="mine" && !g.void && !g.forfeit)
            assert.deepEqual(loss,g.ids.filter(i=>g.sc[i]>0 && (T.local || !T.P(i).bot)),label);
          for (const id of loss) {
            assert(paid[id]>0,label+" "+id);
            if(k==="mine") {
              if(!g.forfeit) assert(g.sc[id]>0,label);
              assert.equal(paid[id],1,label);
            } else if (g.eased || g.ns?.[id]) assert.equal(g.ns[id], paid[id],label+" "+id);
          }
          if (g.void) assert(!Object.values(paid).some(Boolean),label);
          if (scenario==="idle") assert(g.win<0 && loss.length===n,label);
          if (scenario==="void") assert(g.void,label);
          const playing = S.only || T.ids;
          const result = [g.void?"作廢":playing.every(i=>loss.includes(i))?"全輸":loss.length?"有罰":playing.every(i=>wins.includes(i))?"全贏":
            (g.winner===null && g.A && !g.idle || d.score) ? "平手":"免罰",
            g.how,g.vd,typeof g.out==="string" && g.out,g.win,g.winner,["soup","bottle"].includes(k)?+!!g.ok:null,last!==S.sip&&S.sip?.why].filter(x=>typeof x==="string"||typeof x==="number").join("/");
          results.add(result);
          const tags = [n+"人",scenario,g.A&&"分隊",g.eased&&"減",g.hot&&"點名",loss.some(id=>T.P(id).dry)&&"乾",g.eased&&loss.some(i=>chain[i]&&before[+i.slice(1)]<8)&&"連",g.eased&&S.sip?.soft?.length&&"八"].filter(Boolean);
          tags.forEach(t=>flags.add(t));
          const key = result+" 選項"+o+" "+tags.join(" ")+" "+[...new Set(loss.map(i=>paid[i]))].join();
          if (seen.has(key)) continue;
          seen.add(key); count++;
          const ids = mode==="local"?["p0"]:new Set(["p0",...loss.slice(0,1),...loss.filter(i=>T.P(i).dry).slice(0,1),...wins.slice(0,1),"tv"]);
          for (const id of ids) {
            const v = JSON.parse(JSON.stringify(T.viewFor(id)));
            assert.equal(v.g.ph,"end",label);
            if (k==="shout"&&!g.void) assert.deepEqual(v.g.miss,g.miss,label);
            if (g.eased) for (const i of loss) assert.equal(v.g.ns[i],paid[i],label);
            if (scenario==="table") assert.equal(v.players.filter(p=>!p.bot).length,10,label);
            visit({label,id,v,paid,now,fresh:last!==S.sip});
          }
          if (scenario==="table") {
            const saved=now, round=g.r;
            const U=new Table(structuredClone(S));
            now=g.since+1999;
            assert(!U.act(S.host,"next",null,round),k);
            now++;
            const ready=U.here;
            for(const id of ready) {
              assert.equal(U.S.g.r,round,k);
              assert(U.act(id,"next",null,round),k+" 準備 "+id);
            }
            assert.notEqual(U.S.g?.r,round,k);
            assert(!U.act("p1","lob","minor"),k);
            assert(U.act(S.host,"menu"),k);
            const next=k==="minor"?"never":"minor";
            assert(U.act(S.host,"lob",next) && U.act(S.host,"start"),k);
            assert.equal(U.S.game,next);
            now=g.since+14999;
            assert(!T.act(S.host,"next","all",round),k);
            now++;
            assert(T.act(S.host,"next","all",round),k);
            now=saved;
          }
        }
      }
      types+=results.size;
      console.log(k,d.n,seen.size,[...flags].join(),[...results].join(" "));
    }
    console.log("總局數",total,"結局類型",types,"結局情境",count);
  } finally { Date.now=real; Math.random=random; crypto.getRandomValues=bytes; }
}
if (import.meta.url===pathToFileURL(process.argv[1]).href) endings();
