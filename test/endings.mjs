// 固定種子重跑真局，僅替換時鐘與亂數。
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { Table, freshState, CUP } from "../shared/engine.js";
import { Live } from "../shared/live.js";
import { GAMES } from "../shared/games.js";

let now;
function finish(T, k, scenario) {
  const d = GAMES[k], live = new Live(T, () => {}, () => {});
  live.schedule = () => {}; // 手動推進每一幀
  for (let step = 0; step < 6000; step++) {
    const g = T.S.g;
    if (!g || g.ph === "end") return g;
    if (scenario==="appeal" || scenario==="reject") {
      T.ids.forEach((i,j)=>T.act(i,"vote",["p1","p0","p0","p2"][j],g.r));
      T.act("p0","no",null,T.S.g.r);
      T.act("p3","judge",+(scenario==="appeal"),T.S.g.r);
      assert.equal(T.S.g.vd,scenario==="appeal"?"win":"lost");
      continue;
    }
    if (scenario==="solve") {
      T.act(g.t,"serve",null,g.r);
      T.act(g.t,"solve",T.next(g.t),T.S.g.r);
      assert(T.S.g.ok);
      continue;
    }
    if (scenario==="white" && g.ph==="vote") {
      const spy=g.spy[0];
      T.ids.forEach(i=>T.act(i,"vote",i===spy?T.next(i):spy,g.r));
      T.act(spy,"word",g.w[0],T.S.g.r);
      assert(T.S.g.hit);
      continue;
    }
    if (scenario==="bad" && g.ph==="judge") {
      T.ids.filter(i=>i!==g.t).forEach(i=>T.act(i,"rate","n",g.r));
      continue;
    }
    if (scenario==="soloPick" && g.ph==="bet") {
      T.ids.filter(i=>i!==g.t).forEach((i,j)=>T.act(i,"stand",j?"y":"n",g.r));
      T.act(g.t,"shoot",3,g.r);
      continue;
    }
    if (scenario==="perfect" && g.ph==="play") {
      for (const i of T.ids) {
        T.act(i,"dare",1,g.r);
        T.act(i,"score",g.goal,g.r);
      }
      continue;
    }
    if (d.free) { T.act("p0", "closeTalk", null, g.r); continue; }
    if (d.live && g.ph === "play") {
      live.sync();
      if (scenario === "void") T.ids.forEach(i => T.lost(i));
      for (let i = 0; live.w && i < 15000; i++) {
        now += i % 3 ? 33 : 34;
        live.loop();
      }
      assert(!live.w, k);
      continue;
    }
    if (d.score && g.ph==="play" && ["few","tie","zero"].includes(scenario)) {
      now = g.due-500;
      if (scenario==="few") T.lost("p1");
      else for (const id of T.ids) T.act(id,"score",scenario==="tie"?1:0,g.r);
      now+=500;
      T.pump();
      assert(scenario==="few"?T.S.g.void==="few":!T.S.g.lose.length,k);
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
    if (scenario==="table") {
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
      const a = { read:"serve",ask:"give",recap:"more", ready:"go", set:"light", talk:"tovote", out:"more", show:"more" }[g.ph];
      if (!a || !T.act("p0", a, null, g.r)) throw Error(k+" 卡在 "+g.ph);
    }
  }
  throw Error(k+" 超時 "+T.S.g?.ph);
}

function* plans(k,d) {
  yield [10,0,"room"];
  if (d.min <= 2) yield [2,0,"room"];
  for (let o = 1; o < d.o?.length; o++) yield [6,o,"room"];
  if (!d.phones) yield [5,0,"local"];
  yield [6,0,"drop"];
  if (k==="likely") { yield [4,0,"appeal"]; yield [4,0,"reject",7]; }
  if (k==="soup") { yield [4,0,"solve"]; yield [5,0,"leave"]; }
  if (k==="spy") yield [4,1,"white"];
  if (k==="raid") yield [4,1,"silent"];
  if (k==="gate") yield [4,0,"soloPick",15];
  if (k==="timer") yield [3,0,"perfect"];
  if (k==="bottle") yield [3,0,"bad",6];
  if (k==="tug") yield [2,0,"silent"];
  if (d.score) for (const m of ["few","tie","zero"]) yield [2,0,m];
  if (k==="spy") yield [4,0,"quit"];
  if (k==="sneak") yield [8,0,"repeat",35];
  if (k==="cipher") { yield [4,0,"silent"]; yield [4,0,"boom",10]; }
  if (k==="shout") { yield [6,1,"idle"]; yield [6,2,"silent"]; }
  if (["likely","spy","minor","bottle","sheep","gate","shrimp","soup","never","know","wave","bowl","timer","draw","stroke"].includes(k)) yield [5,0,"repeat",40];
  if (d.live) yield [2,0,"void"];
  for (const m of ["team","duel"]) if (CUP[m].includes(k)) yield [6,0,m];
  if (!d.live && !d.free) yield [Math.max(3,d.min),0,"repeat",k==="sneak"?120:30];
  yield [10,0,"table"];
}

export function endings(visit = () => {}) {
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
        const T = new Table(freshState(mode)), S = T.S;
        for (let i=0;i<n;i++) {
          T.addPlayer("p"+i,"玩家"+"甲乙丙丁戊己庚辛壬癸"[i],[0,0,1,3,2,0,0,0],!["table","few","tie","zero","silent"].includes(scenario) && (scenario!=="idle" || i===1));
          if (i%2===0) T.act("p"+i,"dry",1);
        }
        S.host = "p0";
        const act = (a,x) => assert(T.act("p0",a,x,S.g?.r), k+" "+a+" "+x);
        if (CUP[scenario]) {
          for (const x of [["new"],["ready"],["mode",scenario],["game",k],["go"]]) act("cup",x);
        } else {
          act("lob",k);
          if (d.o) act("opt",o);
          act("start");
        }
        for (let r=0;r<reps;r++) {
          if (r) { now+=3000; act("next"); }
          const last = S.sip, before = S.players.map(p=>p.sips), chain = {...S.historyBook?.chain};
          if (scenario==="quit") T.drop(S.g.spy[0],false,true);
          if (scenario==="leave") T.drop(S.g.t,false,true);
          if (scenario==="drop") T.drop("p5");
          const g = finish(T,k,scenario);
          total++;
          assert(g,k+" "+scenario);
          const loss = g.lose || [], wins = S.roundWins || [];
          // 國王、信件和海龜湯途中也會喝，結算只列最後一次。
          const paid = Object.fromEntries(S.players.map((p,i)=>[p.id,["king","letter","soup"].includes(k)
            ? (last!==S.sip && S.sip?.who.includes(p.id) ? S.sip.ns?.[p.id] ?? S.sip.n : 0)
            : p.sips-before[i]]));
          const label = [k,n,o,scenario,r].join("/");
          assert.equal(new Set(loss).size,loss.length,label);
          for (const id of loss) {
            assert(paid[id]>0,label+" "+id);
            if (g.eased || g.ns?.[id] || k==="mine") assert.equal(k==="mine"?g.sc[id]:g.ns[id], paid[id],label+" "+id);
          }
          if (g.void) assert(!Object.values(paid).some(Boolean),label);
          if (scenario==="idle") assert(g.win<0 && loss.length===n,label);
          if (scenario==="void") assert(g.void,label);
          const playing = S.only || T.ids;
          const result = [g.void?"作廢":playing.every(i=>loss.includes(i))?"全輸":loss.length?"有罰":playing.every(i=>wins.includes(i))?"全贏":
            (g.winner===null && g.A && !g.idle || d.score && !g.pot) ? "平手":"免罰",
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
        }
      }
      types+=results.size;
      console.log(k,d.n,seen.size,[...flags].join(),[...results].join(" "));
    }
    console.log("總局數",total,"結局類型",types,"結局情境",count);
  } finally { Date.now=real; Math.random=random; crypto.getRandomValues=bytes; }
}
if (import.meta.url===pathToFileURL(process.argv[1]).href) endings();
