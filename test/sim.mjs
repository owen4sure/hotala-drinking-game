import { move, SimTable, firstPlay } from "./lib/play.mjs";
// 逐款模擬多局：不能卡住、不能洩漏祕密、一定要有結果。
import * as SH from "../shared/shout.js";
import { Table, freshState, awards, PLANS, CUP } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
import { titles } from "../shared/award.js";
import * as A from "../shared/arena.js";
import * as N from "../shared/snake.js";
import * as U from "../shared/sumo.js";
import * as TG from "../shared/tag.js";
import * as ST from "../shared/seat.js";
import * as TK from "../shared/tank.js";
import * as SP from "../shared/splash.js";
import * as DG from "../shared/dodge.js";
import * as RC from "../shared/race2.js";
import * as FL from "../shared/floor.js";
import * as GN from "../shared/gun.js";
// 固定亂數種子，失敗的時候照印出來的種子就能原樣重跑：SEED=數字 node test/sim.mjs
const SEED = +process.env.SEED || Math.floor(Math.random() * 2 ** 31); { let a = SEED >>> 0; const n = () => { a = a + 0x6d2b79f5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) >>> 0; }; Math.random = () => n() / 2 ** 32; crypto.getRandomValues = A => { for (let i = 0; i < A.length; i++) A[i] = n(); return A; }; } console.log("種子", SEED);
let clock = 1e12; Date.now = () => clock;
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log("失敗：" + m); } };
const table = (n, mode = "room", k) => { const T = new SimTable(freshState(mode)); for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0], !GAMES[k]?.tableTalk); T.S.host = "p0"; return T; };
import {talkStep} from "./endings.mjs";
const SECRET = { sheep: (g,id) => (g.served===undefined || id===g.from && g.ph==="check") && !g.h && !("card" in g) && g.log.every((e,i)=>i<g.i+Number(g.ph==="show") && [0,1].includes(e.card) && typeof e.flip==="boolean") && g.bad === undefined && g.fib === undefined && (g.ph !== "play" || !g.last || g.last.c === undefined), sign: (g,id) => !g.orders && (!g.cards || g.cards.every(c=>!("ids" in c))) && Object.entries(g.v).every(([i,x])=>i===id||x===1),
  soup: (g,id) => !g.H && (id===g.t || g.bt===undefined),
  gossip: g => !g.Q && !g.L && !g.miss && !g.match && (g.ph==="show" || !g.log.length),
  brow: (g,id) => g.ph==="play"&&g.t===id ? !!g.word : g.word===undefined,
  letter: (g,id) => !g.counts && g.box.every(([p,t],i)=>!p && (i===g.i||!t)) && (g.ph!=="read" || !g.mine && !g.log && !g.e && g.need.length>0 && Object.entries(g.v).every(([p,x])=>p===id||x===1)),
  haunt: g => g.tm === undefined && (g.ph !== "ask" || g.ok === undefined), liar: (g, id) => Object.keys(g.d).every(k => k === id), spy: g => !g.w && !g.spy, mine: g => g.bad === undefined, wave: (g, id) => id === g.t || g.tg === undefined, draw: (g, id) => ["op","opts","set","rooms","groups"].every(x => g[x] === undefined) && (g.ph !== "draw" || (g.t === id ? !!g.word : !g.word)), quip: g => !g.D && (g.ph === "show" || !g.cur && !g.q === (g.ph === "write")), king: g => !g.deck, shrimp: g => !g.rk && (g.ph === "race" || !g.bets && !g.tr), react: g => !g.seq, fib: g => g.a === undefined && g.f === undefined && g.box.every(b => b.length === 1), chain: g => !g.books, far: g => g.a === undefined && !g.nt, stroke: (g, id) => (g.ph === "guess" || g.fake === undefined) && (g.me === 0 || g.word === undefined), sneak: g => !g.drops && !g.taps && !("held" in g) && !g.release && !g.card0 && !g.mid0 && !g.card && !g.mid && !g.log, cipher: (g, id) => g.cap.includes(id) || g.key.every((k, i) => k === null || i in g.op) };
function live(T, k) {
  if (T.S.idleUntil) move(T);
  const g = T.S.g; if (GAMES[k].live === "brawl") { const w = A.newWorld(g.order.map(id => ({ id, f: g.fs[id], tm: g.B?.includes(id) ? 1 : 0 })), g.team, g.map); while (w.left > 0) { for (const i in w.b) A.botThink(w, i, 1 / 30); A.step(w, 1 / 30); A.snap(w); } GAMES[k].over(T, g, Object.values(w.b).map(b => ({ id: b.id, cap: b.cap, ko: b.ko, tm: b.tm, f: b.f }))); }
  else if (k === "splash") { const w = SP.fromGame(g); while (!SP.done(w) && w.t < 900) { for (const b of w.list) SP.bot(w, b.id, 1 / 30); SP.step(w, 1 / 30); SP.snap(w); } ok(SP.done(w), "水球沒有結束"); GAMES[k].over(T, g, SP.result(w)); }
  else if (k === "floor") { const w = FL.fromGame(g); while (!FL.done(w) && w.t < 1100) { for (const b of w.list) FL.bot(w, b.id, 1 / 30); FL.step(w, 1 / 30); if (w.ev.length) FL.snap(w); } ok(FL.done(w), "踩空沒有結束"); GAMES[k].over(T, g, FL.result(w)); }
  else if (GAMES[k].live === "dodge") { const w = DG.fromGame(g); while (!DG.done(w) && w.t < 120) { for (const b of w.list) DG.bot(w, b.id, 1 / 30); DG.step(w, 1 / 30); DG.snap(w); } ok(DG.done(w), "躲避球沒有結束"); GAMES[k].over(T, g, DG.result(w, Object.keys(g.cpu))); }
  else if (GAMES[k].live === "tag") { const w = TG.newTag(g.order.map(id => ({ id, f: g.fs[id], tm: g.B?.includes(id) ? 1 : 0 })), !!g.A, g.map); while (!TG.done(w)) { for (const i in w.b) TG.bot(w, i, 1 / 30); TG.step(w, 1 / 30); TG.snap(w); } GAMES[k].over(T, g, TG.result(w)); }
  else if (GAMES[k].live === "tank") { const w = TK.newTank([...g.order, ...Object.keys(g.cpu)].map(id => ({ id, tm: g.tms?.[id] })), { team: !!g.A, map: g.map }); while (!TK.done(w) && w.t < 63) { for (const id in w.b) TK.bot(w, id, 1 / 30); TK.step(w, 1 / 30); TK.snap(w); } ok(TK.done(w), "坦克沒結束"); GAMES[k].over(T, g, TK.result(w)); }
  else if (GAMES[k].live === "race2") { const w = RC.fromGame(g); for (let i = 0; i < 2800 && !RC.done(w); i++) { for (const b of w.list) RC.bot(w, b.id, 1 / 30); RC.step(w, 1 / 30); if (i % 30 === 0) RC.snap(w); } ok(RC.done(w), "飆車沒結束"); GAMES[k].over(T, g, RC.result(w)); }
  else if (GAMES[k].live === "gun") { const w = GN.newGun([...g.order, ...Object.keys(g.cpu)].map(id => ({ id, f: g.fs[id], tm: g.tms[id] })), { md: g.md, n: g.nt, map: g.map }); let t = 0; while (!GN.done(w) && t++ < 9000) { for (const i in w.b) GN.bot(w, i, 1 / 30); GN.step(w, 1 / 30); GN.snap(w); } ok(GN.done(w) && w.goal === g.goal, "槍戰沒有結束"); const r = GN.result(w); GAMES[k].over(T, g, Object.assign(r.tab.filter(b => !g.cpu[b.id]), { sc: r.sc, kt: r.kt })); }
  else if (GAMES[k].live === "seat") {
    const w=ST.newSeat(g.order.map(id=>({id,f:g.fs[id],tm:g.B?.includes(id)?1:0})),!!g.A,g.map);
    let rounds=0,players=g.order.length;
    while(!ST.done(w)){
      for(const i in w.b) ST.bot(w,i,1/30);
      ST.step(w,1/30);
      const m=ST.snap(w);
      if(m.e.some(e=>e[0]==="stop")){
        const chairs=rounds ? Math.round(players*.6) : players-(players>=10 ? 2 : 1);
        ok(++rounds===w.round && m.s.length===chairs && chairs<players,"搶板凳逐輪減椅");
        players=chairs;
      }
    }
    const alive=ST.alive(w);
    const won=alive.length===1 || g.A && alive.length>1 && alive.every(b=>b.tm===alive[0].tm);
    ok(w.round>=1 && w.round===rounds && w.round<g.order.length && w.t<=ST.MAXT+.04 &&
      (won && alive.length===players && alive.every(b=>b.sit) || w.t>=ST.MAXT-.04) &&
      ST.result(w).every(b=>b.rd===99 || b.rd>=1 && b.rd<=w.round),"搶板凳逐輪淘汰");
    GAMES[k].over(T,g,ST.result(w));
  }
  else if (GAMES[k].live === "sumo") { const w = U.newRing(g.order.map((id, i) => ({ id, tm: g.A ? (g.B.includes(id) ? 1 : 0) : i }))); while (!U.done(w)) { for (const i in w.b) U.bot(w, i, 1 / 30); U.step(w, 1 / 60); U.step(w, 1 / 60); U.snap(w); } GAMES[k].over(T, g, U.result(w)); }
  else if (GAMES[k].live === "snake") { const cp = Object.keys(g.cpu || {}), w = N.newPit([...g.order, ...cp]); let e = false, n = 0; while (!e) { for (const i in w.s) N.botSnake(w, i, 1 / 30); e = N.stepPit(w, 1 / 30); N.snapPit(w); n++; } GAMES[k].over(T, g, N.resultPit(w).filter(s => !cp.includes(s.id))); (globalThis.snakeT ??= []).push(n / 30); }
  else if (GAMES[k].live === "shout") { const w = SH.newShout(g.A ? [g.A, g.B] : [g.order], g.pan, g.hard); while (!SH.done(w)) { for (const i in w.p) SH.bot(w, i); SH.step(w, 1 / 30); SH.snap(w); } GAMES[k].over(T, g, SH.result(w)); }
  else GAMES[k].over(T, g, { pos: T.rnd(200) - 100, taps: {} });
}
for (const [k, n, score] of [["tray", 20900, "2 杯 · 9.00 秒"], ["order", 12, "12 道"]]) {
  const T = table(3, "local"); T.act("p0", "lob", k); T.act("p0", "start");
  const g = T.S.g;
  T.act("p0", "score", n, g.r); T.act("p0", "score", 0, g.r);
  T.act("p1", "score", n - 1, g.r); T.act("p2", "score", n - 1, g.r);
  ok(g.ph === "end" && g.top[0][1] === n && g.lose.join() === "p1,p2", k + " 重複送分或並列最低分結算錯誤");
  ok(GAMES[k].fmt(n) === score && titles(k, g.top.map(([id, n]) => ({ id, n }))).p0?.[1].includes(score), k + " 稱號分數格式不對");
}
{ // 已選離席保留決定與成績。
  const T=table(5); for(const p of T.S.players) delete p.bot; T.act("p0","lob","gate");T.act("p0","start");
  const g=T.S.g, shooter=T.ids[0];
  T.act(shooter,"shoot",1,g.r); T.drop(shooter,true,true);
  ok(g.ph==="bet" && !g.t && g.v[shooter]===1,"離席保留選擇");
  for(const i of T.ids) T.act(i,"stand","n",g.r);
  const score=g.pt[shooter]; ok(score!==0,"已選照計");
  for(let n=0;n<3 && g.ph!=="end";n++){
    clock=g.due; T.pump();
    if(g.ph==="bet"){for(const i of T.ids)T.act(i,"stand","n",g.r);clock=g.due;T.pump();}
  }
  ok(g.ph==="end" && g.pt[shooter]===score-2 && g.lose.join()===shooter && !T.P(shooter).wins,"保留已得分，後兩輪沒選各賠底注");
}
{ // 電腦想好要抓，喊的人剛好離席：它要重新想，不能停在那裡
  const T = table(5); T.act("p0", "lob", "liar"); T.act("p0", "start"); const g = T.S.g, [a, b] = T.ids; g.t = b; g.bid = [9, 6, a]; T.bw = {};
  T.botAt(b); T.bw[b].a = ["catch", null, 1500]; T.drop(a, true); clock += 2e4; T.pump(); clock += 2e4; T.pump();
  ok(!T.S.g || T.S.g.ph === "end" || T.S.g.bid || T.dueAt() < Infinity, "吹牛骰有人離席後電腦不動了");
  const U = table(5); U.act("p0", "lob", "liar"); U.act("p0", "start"); const h = U.S.g, y = U.ids[1]; h.t = y; h.bid = null; U.bw = {}; U.botAt(y); U.bw[y].a = ["catch", null, 1500]; U.bw[y].at = clock; U.pump(); clock += 9e3; U.pump();
  ok(U.S.g.bid || U.S.g.ph === "end", "電腦的動作被退回後沒有重新想");
}
{ // 誰是臥底：兩個活人斷線沒回來，再淘汰一個，剩兩個在場的不能一直平手
  const T = table(5); T.act("p0", "lob", "spy"); T.act("p0", "start"); const g = T.S.g, [a, b, c, d, e] = g.ids; g.ph = "vote"; g.spy = [a]; g.v = {}; g.md = 0; T.P(d).on = T.P(e).on = false;
  g.v = { [a]: c, [b]: c, [c]: a }; GAMES.spy.open(T, g); ok(T.S.g.ph === "end", "誰是臥底剩兩個人在場，分不出勝負");
}
const stat = {};
for (const k in GAMES) for (const n of [2, 3, 5, 8, 12]) {
  if (n < GAMES[k].min || n > (GAMES[k].max || 99)) continue; for (let o = 0; o < (GAMES[k].o?.length || 1); o++) {
    const T = table(n,"room",k); T.act("p0", "lob", k); T.act("p0", "opt", o); T.act("p0", "start"); let rounds = 0, idle = 0; const t0 = clock;
    for (let s = 0; s < 6000 && rounds < (GAMES[k].live ? 2 : 12); s++) {
      const g = T.S.g;  ok(g, k + " 沒有局面"); if (!g) break;
      for (const p of T.S.players) { const v = T.viewFor(p.id); JSON.stringify(v); if (g.ph !== "end" && SECRET[k]) ok(SECRET[k](v.g, p.id), `${k} 洩漏祕密 ph=${g.ph}`); } { const v = T.viewFor("tv"); JSON.stringify(v); if (g.ph !== "end" && SECRET[k]) ok(SECRET[k](v.g, "tv"), `${k} 大螢幕看得到祕密 ph=${g.ph}`); if (g.ph !== "end" && k === "spy") ok(!v.g.word, "spy 大螢幕看得到詞"); }
      if (g.ph === "end" || GAMES[k].free) { const st = stat[k] ??= { r: 0, d: 0, t: 0 }; st.r++; st.d += T.S.sip ? 1 : 0; rounds++; T.S.sip = null; clock += 2000; T.here.forEach(i => T.act(i, "next", null, g.r)); T.bw = {}; continue; }
      if (g.ph === "play" && GAMES[k].live) { live(T, k); clock += 6e4; continue; }
      firstPlay(T,ms=>clock+=ms);
      if(GAMES[k].tableTalk && talkStep(T)) continue;
      const before = g.r + g.ph + JSON.stringify(g.v), hint = { ready: ["go"], set: ["light"], talk: ["tovote"], out: ["more"], show: ["more"] }[g.ph];
      const at = T.dueAt(); if (at === Infinity) { if (hint) T.act("p0", hint[0], null, g.r); } else { clock = Math.max(clock, at); T.pump(); if (hint && !T.S.g?.due && T.rnd(3) === 0) T.act("p0", hint[0], null, T.S.g?.r); }
      const h = T.S.g; idle = h && h.r + h.ph + JSON.stringify(h.v) === before ? idle + 1 : 0; if (idle > 60) { ok(false, `${k} ${n} 人 選項${o} 卡在 ${g.ph}`); break; }
    }
    ok(rounds >= (GAMES[k].live ? 2 : 12), `${k} ${n} 人 選項${o} 只跑了 ${rounds} 局`); 
  }
}
// 玩到一半有人離開，不能卡死或爆掉
for (const k in GAMES) for (let z = 0; z < 40; z++) {
  const T = table(6,"room",k); T.act("p0", "lob", k); T.act("p0", "start"); try { for (let s = 0; s < 260; s++) { const g = T.S.g; if (!g) break;  if (s === 5 + z % 20) T.drop("p" + (1 + z % 5), z % 2 === 0); if (s === 60) T.drop("p" + (1 + (z + 2) % 5)); if (!T.S.g) break; if (T.S.g.ph === "end" || GAMES[k].free) { clock += 2000; const round=T.S.g.r; T.here.forEach(i => T.act(i, "next", null, round)); continue; } if (T.S.g.ph === "play" && GAMES[k].live) { if (T.S.g.fs || T.S.g.order || T.S.g.A) { if (GAMES[k].live !== "tug") break; } live(T, k); continue; } const at = T.dueAt(); if (at < Infinity) { clock = Math.max(clock, at); T.pump(); } const h = { ready: "go", set: "light", talk: "tovote", out: "more", show: "more" }[T.S.g?.ph]; if (h) T.act("p0", h, null, T.S.g.r); const now = T.S.g?.t; if (now && T.S.g.ph !== "recap") ok(T.P(now)?.on || T.S.g.ph === "end" || (T.S.g.due>clock && T.dueAt()<=T.S.g.due), `${k} 輪到已離開的人 ph=${T.S.g.ph}`); } } catch (e) { ok(false, `${k} 有人離開時出錯：${e.stack.split("\n").slice(0, 3).join(" ")}`); }
}
// 桌子停在已經下架的遊戲：要能回到菜單繼續玩
{ const S = freshState("room"); S.game = "fist"; S.g = { ph: "pick", v: {}, due: 1 }; S.lob = null; S.wish = { p0: "truth" }; S.plan = { i: 0, done: 0, p: [["code", 1]] }; const T = new Table(S); T.addPlayer("p0", "甲", [0, 0], true); T.addPlayer("p1", "乙", [0, 0], true); S.host = "p0"; T.pump(); T.viewFor("p0"); ok(!S.game && !S.g && !S.plan && !S.wish.p0, "下架的遊戲沒有清乾淨"); T.act("p0", "lob", "liar"); T.act("p0", "start"); ok(S.g?.ph === "bid", "清掉後不能開新局"); }
// 套餐能從頭走到收據；亂送資料不會壞
for (let x = 0; x < PLANS.length; x++) { const T = table(5); T.act("p0", "plan", x); let n = 0; while (T.S.plan && n++ < 99) { T.act("p0", "start"); T.act("p0", "skip"); } ok(T.S.rcp?.id && Array.isArray(awards(T.S)), "套餐沒有走到收據"); }
// 團隊對抗賽：自動打到分出勝負，積分要對得起來；中途有人離開也不能卡住
for (let z = 0; z < 40; z++) {
  const n = 2 + z % 9, T = table(n); T.act("p0", "cup", ["new"]); T.act("p0", "cup", ["to", CUP.to[z % 3]]); ok(T.act("p0", "cup", ["name", [0, "爛醉隊"]]), "取不了隊名"); ok(T.act("p0", "cup", ["ready"]), "開不了賽"); let steps = 0, c = null;
  while (T.S.cup?.ph !== "over" && steps++ < 9000) {
    const C = T.S.cup, g = T.S.g; if (!C) { ok(false, "對抗賽不見了"); break; } if (z % 4 === 3 && steps === 40 && n > 4) T.drop("p" + (n - 1), true, true);
    if (C.ph === "pick") { ok(T.act("p0", "cup", ["go"]), "開打沒反應 " + C.k); T.bw = {}; continue; }
    if(T.S.game==="brow"){
      if(g.ph==="ready") { T.act(g.t,"start",null,g.r);continue; }
      if(g.ph==="play") { clock+=1000;T.act(g.refs.find(id=>T.active(id)),"hit",null,g.r);continue; }
      if(g.ph==="choose") { T.act(g.t,"pick",T.rnd(g.options.length),g.r);continue; }
    }
    firstPlay(T,ms=>clock+=ms); for (const p of T.S.players) JSON.stringify(T.viewFor(p.id));
    if (g.ph === "end") { ok(T.S.only === null || T.S.only.length === 2, "單挑人數不對"); clock += 2000; T.here.forEach(i => T.act(i, "next", null, g.r)); continue; }
    if (g.ph === "play" && GAMES[T.S.game].live) { live(T, T.S.game); clock += 6e4; continue; }
    const hint = { ready: ["go"], set: ["light"] }[g.ph]; if (hint && !g.due) { T.act("p0", hint[0], null, g.r); continue; } const at = T.dueAt(); if (at === Infinity) { ok(false, "對抗賽卡在 " + T.S.game + " " + g.ph); break; } clock = Math.max(clock, at); T.pump();
  }
  c = T.S.cup; ok(c?.ph === "over", "對抗賽沒有結束 "+JSON.stringify([z,c?.pt,c?.log.length,c?.k,T.S.g?.ph,T.S.g?.idleLoss])); if (c) for (const s of [0, 1]) ok(c.log.filter(x => x.w === s).reduce((a, x) => a + x.p, 0) === c.pt[s], "積分對不上"); T.act("p0", "bill"); ok(T.S.rcp?.cups.length === 1, "收據沒有對抗賽比分");
}
const junk = [null, undefined, -1, 1e9, "x", "__proto__", {}, [], [NaN, 1], { s: [1, 2] }, "<b>", true];
for (const k in GAMES) { const T = table(4,"room",k); T.act("p0", "lob", k); T.act("p0", "start"); for (let i = 0; i < 500; i++) { const g = T.S.g; if (!g) break; try { T.act("p" + T.rnd(4), T.pick(["vote", "score", "bid", "catch", "text", "word", "say", "guess", "clue", "shoot", "throw", "give", "cap", "pick", "bet", "fist", "three", "lv", "kind", "opt", "lob", "constructor"]), T.pick(junk), g.r); JSON.stringify(T.viewFor("p1")); } catch (e) { ok(false, `${k} 被亂資料弄壞：${e.message} ${e.stack.split("\n")[1]}`); break; } } }
{ const T = table(3); T.act("p1", "lob", "bowl"); ok(!T.S.lob, "不是房主也能換遊戲"); T.act("p0", "lob", "bowl"); T.act("p0", "start"); const r = T.S.g.r; T.act("p1", "roll", null, r - 1); ok(!("p1" in T.S.g.v), "舊回合的動作被接受"); }
for (const k in stat) console.log(GAMES[k].n.padEnd(8, "　"), "局數", String(stat[k].r).padStart(3), "有人喝", (stat[k].d / stat[k].r * 100).toFixed(0) + "%");
const m = globalThis.snakeT; console.log("酒蟲一場平均", (m.reduce((a, b) => a + b) / m.length).toFixed(0), "秒"); console.log(fail ? `共 ${fail} 個失敗` : "全部通過"); process.exit(fail ? 1 : 0);
