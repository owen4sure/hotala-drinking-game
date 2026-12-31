// 伺服器房間：假的連線、真的 SQLite。斷線換房主、重複登入、結帳寫入失敗、重開
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
registerHooks({ resolve: (s, c, n) => s === "cloudflare:workers" ? { url: "data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}", shortCircuit: true } : n(s, c) });
const { Room } = await import("../worker/index.js"), { createHash } = await import("node:crypto");
let bad = 0, clock = Date.now(); const ok = (x, m) => { if (!x) { bad++; console.log("✗", m); } }, real = Date.now; Date.now = () => clock;
const later = globalThis.setTimeout, tick = (n = 25) => new Promise(r => later(r, n)); globalThis.setTimeout = (f, ms, ...a) => { const t = later(f, Math.min(ms, 5), ...a); return t; };
const err = console.error; console.error = () => {};
class WS { constructor() { this.readyState = 1; this.got = []; } send(m) { if (this.readyState !== 1) throw 1; this.got.push(JSON.parse(m)); } close(c) { this.readyState = 3; this.code = c; } serializeAttachment(a) { this.at = structuredClone(a); } deserializeAttachment() { return this.at; } last(t) { return this.got.filter(m => m.t === t).at(-1); } }
globalThis.WebSocketPair = function () { return { 0: new WS, 1: new WS }; }; globalThis.Response = class { constructor(b, o) { Object.assign(this, o); } };
const sql = new DatabaseSync(":memory:"); sql.exec(fs.readFileSync(new URL("../worker/schema.sql", import.meta.url), "utf8"));
const D = { fail: 0, gate: null, prepare(q) { const st = sql.prepare(q), mk = a => ({ bind: (...b) => mk(b), run() { const r = st.run(...a); return { meta: { changes: r.changes } }; }, all: () => ({ results: st.all(...a) }), async first() { if (D.gate) await D.gate; return st.get(...a) ?? null; }, async runGate() { return this.run(); }, go: () => /^SELECT/.test(q) ? { results: st.all(...a) } : (st.run(...a), {}) }); return mk([]); }, async batch(L) { if (D.gate) await D.gate; if (D.fail > 0) { D.fail--; throw new Error("D1"); } sql.exec("BEGIN"); try { const r = L.map(x => x.go()); sql.exec("COMMIT"); return r; } catch (e) { sql.exec("ROLLBACK"); throw e; } } };
class Store { constructor(m = new Map) { this.m = m; } async get(k) { return Array.isArray(k) ? new Map(k.filter(x => this.m.has(x)).map(x => [x, structuredClone(this.m.get(x))])) : structuredClone(this.m.get(k)); } async put(k, v) { if (typeof k === "object") for (const x in k) this.m.set(x, structuredClone(k[x])); else this.m.set(k, structuredClone(v)); } async delete(k) { this.m.delete(k); } async deleteAll() { this.m.clear(); } async list({ prefix }) { return new Map([...this.m].filter(([k]) => k.startsWith(prefix))); } async setAlarm(t) { this.al = t; } }
const mk = async (st = new Store, socks = []) => { const ctx = { storage: st, W: socks, p: [], blockConcurrencyWhile(f) { this.p.push(f()); }, waitUntil(p) { this.p.push(p); }, acceptWebSocket(w) { this.W.push(w); }, getWebSockets() { return this.W.filter(w => w.readyState === 1); } }; const R = new Room(ctx, { DB: D }); await Promise.all(ctx.p); return R; };
const id = n => "0a" + n + "f".repeat(9), sec = n => "0b" + n + "e".repeat(29), hi = n => JSON.stringify({ t: "hi", slideSync: 1, id: id(n), secret: sec(n), name: "人" + n, av: [0, 0, 1, 3, 2, 0, 0, 0] });
const join = async (R, n, wait = 1) => { await R.fetch(); const w = R.ctx.W.at(-1), p = R.webSocketMessage(w, hi(n)); if (wait) await p; else w.p = p; return w; };
const say = (R, w, a, x) => R.webSocketMessage(w, JSON.stringify({ t: "a", a, x, r: R.T.S.g?.r })), row = n => sql.prepare("SELECT rounds,wins,sips,nights FROM players WHERE id=?").get(id(n));

{ // 每次鬧鐘前房間都重開，房主照樣換得掉
  const st = new Store; let R = await mk(st); await R.open("AAAA"); const a = await join(R, 1), b = await join(R, 2); ok(R.T.S.players.length === 2, "兩人入座 " + JSON.stringify(a.got.map(m => m.t))); ok(R.T.S.host === id(1), "先坐的是房主"); a.readyState = 2; R.webSocketClose(a); ok(a.readyState === 3, "收到離線關閉時完成握手");
  for (let k = 0; k < 4; k++) { clock += 5000; R = await mk(st, [b]); await R.alarm(); } ok(R.T.S.host === id(2), "重開也會換房主"); }
{ // 舊分頁的登入比較晚完成，不能踢掉新分頁
  const R = await mk(); await R.open("BBBB"); await join(R, 1); let go; D.gate = new Promise(r => go = r); const old = await join(R, 2, 0); D.gate = null; clock += 10; const nw = await join(R, 2); go(); await old.p; await tick(); ok(nw.readyState === 1 && nw.last("s"), "新分頁留著"); ok(old.code === 4001, "舊的收到換分頁");
  let go2; D.gate = new Promise(r => go2 = r); const gone = await join(R, 3, 0); D.gate = null; gone.readyState = 3; R.webSocketClose(gone); go2(); await gone.p; ok(!R.T.P(id(3)), "已經斷的線不佔座位"); 
  clock += 10; const again = await join(R, 2); ok(nw.code === 4001 && again.readyState === 1, "後來開的分頁接手"); }
{ // 寫入失敗之後補得回來，重複寫不會多算
  const st = new Store, R = await mk(st); await R.open("CCCC"); const a = await join(R, 4); await join(R, 5); const p = R.T.P(id(4)), base = row(4).rounds; ok(base === 0, "從零開始"); Object.assign(p, { rounds: 5, dry: true, wins: 3, sips: 2 }); R.T.P(id(5)).rounds = 5; D.fail = 8; await say(R, a, "bill"); await Promise.all(R.ctx.p); ok(row(4).rounds === 0 && [...st.m.keys()].some(k => k.startsWith("bill:")), "失敗的帳留著"); D.fail = 0;
  clock += 61000; await R.alarm(); let q = row(4); ok(q.rounds === 5 && q.wins === 3 && q.sips === 2 && q.nights === 1, "一分鐘後補上 " + JSON.stringify(q)); ok(![...st.m.keys()].some(k => k.startsWith("bill:")), "寫完清掉");
  const saved = JSON.parse(sql.prepare("SELECT data FROM nights WHERE id=?").get(R.T.S.rcp.id).data);
  ok(saved.players[0].dry === true && saved.players[1].dry === false, "補寫收據保留飲料標記");
  R.T.S.rcp = null; p.rounds = 6; p.sips = 4; await say(R, a, "bill"); await Promise.all(R.ctx.p); await R.flush(); q = row(4); ok(q.rounds === 6 && q.sips === 4 && q.nights === 1, "同一晚只補差額 " + JSON.stringify(q));
  // 還在寫就開新的一晚，上一晚不會變成零
  R.T.S.rcp = null; p.rounds = 9; let go; D.gate = new Promise(r => go = r); await say(R, a, "bill"); await say(R, a, "fresh"); D.gate = null; go(); await Promise.all(R.ctx.p); q = row(4); ok(q.rounds === 9, "新的一晚不影響舊帳 " + JSON.stringify(q)); const nk = sql.prepare("SELECT rounds FROM night_players WHERE player=?").all(id(4)); ok(nk.length === 1 && nk[0].rounds === 9, "收據和戰績一致");
  p.rounds = 2; await say(R, a, "bill"); await Promise.all(R.ctx.p); q = row(4); ok(q.rounds === 11 && q.nights === 2, "第二晚另外算 " + JSON.stringify(q)); }
{ // 重開：畫布接得回來，即時對戰重新倒數
  const st = new Store; let R = await mk(st); await R.open("DDDD"); const a = await join(R, 6), b = await join(R, 7), c = await join(R, 8), W = [a, b, c]; await say(R, a, "lob", "draw"); await say(R, a, "start"); const g = R.T.S.g; if (g.ph !== "draw") Object.assign(g, { ph: "draw", t: g.t || id(6) }); const w = W.find(x => x.at.id === R.T.S.g.t);
  await R.webSocketMessage(w, JSON.stringify({ t: "ink", k: 1, h: 2, w: 8, p: [1, 2, 3, 4] })); ok(R.T.ink.length === 1, "畫了一筆"); await tick(40); R.L.stop(); R = await mk(st, W); ok(R.T.ink.length === 1 && R.T.ink[0].p[3] === 4, "重開後畫還在"); R.T.ink = [];
  await say(R, a, "menu"); await say(R, a, "lob", "snake"); await say(R, a, "start"); R.T.S.g.due = 1; await R.alarm(); ok(R.T.S.g.ph === "play", "開打 " + R.T.S.g.ph); const r0 = R.T.S.g.r; R.L.stop(); R = await mk(st, [a,b]); ok(R.T.S.game === "snake" && R.T.S.g.ph === "count" && R.T.S.g.r !== r0, "重開就重新倒數");
  const notice = socket => socket.got.some(m => m.t === "say" && m.m.includes("前幾局成績保留"));
  ok(notice(a) && notice(b), "在線玩家知道重開原因");
  ok(notice(await join(R, 8)), "漏接公告，回桌補一次");
  ok(!notice(await join(R, 8)), "同一個人不重播");
  R.L.stop(); }
{
  const R=await mk();await R.open("EFGH");
  const a=await join(R,1),b=await join(R,2);
  await R.fetch();
  const c=R.ctx.W.at(-1);
  await R.webSocketMessage(c,JSON.stringify({...JSON.parse(hi(3)),talk:1,delta:1}));
  await say(R,a,"lob","fib"); await say(R,a,"start");
  const latest=w=>w.got.filter(m=>m.t==="s").at(-1).S;
  ok(a.got.some(m=>m.t==="say" && m.m.includes("重新整理")),"舊頁面收到更新通知");
  ok(latest(c) && c.last("s").wire>0,"桌況提供相容版本");
  ok(latest(a).game==="talk92"&&!latest(a).g,"舊版走更新提示");
  ok(latest(c).game==="fib"&&latest(c).g.ph==="write"&&!latest(c).g.a,"新版保密");
  ok(R.T.ids.length===3&&b.readyState===1,"保留舊座位");
  await say(R,a,"menu");
  ok(!latest(b).game,"回菜單恢復正常");
  await R.fetch();
  const d=R.ctx.W.at(-1);
  await R.webSocketMessage(d,JSON.stringify({...JSON.parse(hi(4)),talk:1,table6:1,delta:1}));
  for(const k of ["sneak","letter"]){
    await say(R,d,"lob",k);ok(R.T.S.lob!==k,k+" 非房主不能選");
    await say(R,a,"lob",k);await say(R,a,"start");
    for(const old of [a,b,c]) ok(latest(old).game==="talk92"&&!latest(old).g&&old.readyState===1,k+" 舊版只收到更新提示");
    ok(latest(d).game===k && latest(d).g.ph===(k==="sneak"?"night":"write") && !latest(d).g.card0,k+" 新版正常開局");
    await say(R,a,"menu");
    ok(!latest(c).game && R.T.ids.length===4,k+" 舊版留座回菜單");
  }
  R.L.stop();
}
{
  const R=await mk(), sockets=[];
  await R.open("HAND");
  for(let i=1;i<=4;i++){
    await R.fetch();
    const w=R.ctx.W.at(-1);
    await R.webSocketMessage(w,JSON.stringify({...JSON.parse(hi(i)),talk:1,table6:1,party:1}));
    sockets.push(w);
  }
  await say(R,sockets[0],"lob","sneak");await say(R,sockets[0],"start");
  const g=R.T.S.g, thief=sockets.find(w=>w.last("s").S.g.me==="thief");
  await say(R,thief,"hold");clock=g.due;await R.alarm();
  for(let i=1;i<=5;i++){
    if(i>1){
      await say(R,thief,"lift");clock+=120;await say(R,thief,"hold");
      ok(g.wine===6-i,"連點不多扣");
      clock+=1880;
    }
    await say(R,thief,"lift");clock+=120;
    await say(R,thief,"hold");
    for(const w of sockets){
      const v=w.last("s").S.g;
      ok(v.wine===5-i && (w===thief?v.progress===i:!("progress" in v)),"第"+i+"次按回立即廣播，進度只送本人");
      ok(!v.me&&!v.card0&&!v.held&&!v.taps,"手勢保密");
    }
  }
  ok(g.ph==="night"&&g.due-clock===1000,"桶空一秒");clock=g.due;await R.alarm();ok(g.ph==="vote","五次進投票");
  R.L.stop();
}
{ // 舊連線同桌，換款時補送上一款動作，再關房重開。
  const {GAMES}=await import("../shared/games.js");
  const R=await mk();await R.open("TEST");
  R.L.schedule=()=>{};
  const host=await join(R,1),guest=await join(R,2);
  for(let i=3;i<=6;i++)await join(R,i);
  let prior=-1;
  for(const k of Object.keys(GAMES)){
    clock+=2500;
    await say(R,guest,"lob",k);
    ok(!R.T.S.lob,k+" 僅房主能選");
    await say(R,host,"lob",k);
    await say(R,host,"start");
    const r=R.T.S.g.r;
    await say(R,host,"start");
    await R.webSocketMessage(guest,JSON.stringify({t:"a",a:"next",r:prior,x:"all"}));
    await R.webSocketMessage(guest,JSON.stringify({t:"l",k:"i",r:prior,x:1,y:0}));
    for(const x of ["",null,{},1e300,["p1"],"字".repeat(17000)]){
      await say(R,guest,"score",x);
      await say(R,guest,"vote",x);
    }
    ok(R.T.S.game===k&&host.readyState===1&&guest.readyState===1,k+" 舊封包後留在原桌");
    prior=r;
    await say(R,host,"menu");
    ok(!R.T.S.g&&!R.L.w,k+" 回選單釋放場地");
  }
  for(const w of R.ctx.getWebSockets()){ w.readyState=2; R.webSocketClose(w); }
  for(let i=0;i<12&&R.T;i++){ clock=R.ctx.storage.al; await R.alarm(); }
  ok(!R.T&&await R.open("TEST")&&!R.T.S.players.length,"收桌後重新開房");
  R.L.stop();
}
{ // 舊版依頁碼翻本，晚到的座位只能看等待畫面。
  const R=await mk();await R.open("BOOK");
  const seats=[];
  for(let i=1;i<=4;i++)seats.push(await join(R,i));
  const host=seats[0],old=()=>host.last("s").S.g;
  await say(R,host,"lob","chain");await say(R,host,"start");
  const g=R.T.S.g, late=await join(R,5);
  for(let turn=0;turn<4;turn++)for(const w of seats){
    if(turn%2)await say(R,w,"ink",[[0,9,20,20,300,300]]);
    else await say(R,w,"text","吃熱炒");
  }
  ok(g.ph==="show" && old().cur[old().k]?.[1] && old().cur.every(([p])=>!p),"舊版翻到公開頁且不洩漏作者");
  for(let i=0;i<4;i++){clock=g.due;await R.alarm();}
  ok(g.ph==="poll" && late.last("s").S.g.ph==="write","舊旁觀者等投票");
  for(const w of seats)await say(R,w,"text",w.at.id===g.ids[0]?"21":"11");
  ok(g.ph==="pick" && late.last("s").S.g.ph==="write","舊旁觀者等點名");
  const victim=g.ids.find(p=>p!==g.hero&&p!==g.by);
  await say(R,seats.find(w=>w.at.id===g.by),"text",R.T.P(victim).name);
  ok(g.ph==="end" && old().lose[0]===victim && Math.max(...Object.values(old().c))===3,"舊版結算有實際最高票");
  delete g.sum; R.pushState();
  ok(host.last("s").S.game==="talk92" && host.readyState===1,"舊版無本可翻時提示更新並留座");
  R.L.stop();
}
{ // 同一桌新舊手機混玩，第一人出手後從存檔恢復。
  const st=new Store(), seats=[], topics=new Set(), sizes=[], counts={};
  let R=await mk(st), seed=161, repeats=0;
  const rnd=n=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*n);
  await R.open("NITE");
  for(let i=1;i<=6;i++){
    await R.fetch();
    const w=R.ctx.W.at(-1);
    await R.webSocketMessage(w,JSON.stringify({...JSON.parse(hi(i)),...(i>1?{wire:1,party:1,table6:1,talk:1,delta:1}:{})}));
    seats.push(w);
  }
  const host=seats[0];
  ok(host.last("say")?.m.includes("重新整理"),"舊手機更新提示");
  for(let j=0;j<300;j++){
    clock+=60000;
    const k=["minor","never","far","likely"][rnd(4)];
    counts[k]=(counts[k]||0)+1;
    await say(R,host,"lob",k); await say(R,host,"start");
    const {r,q}=R.T.S.g, key=k+JSON.stringify(q);
    if(topics.has(key)) repeats++;
    topics.add(key);
    const action=k==="far"?"num":"vote";
    await R.webSocketMessage(host,JSON.stringify({t:"a",a:action,r:r-1,x:1}));
    await R.webSocketMessage(host,JSON.stringify({t:"a",a:action,r,x:"字".repeat(16001)}));
    await R.webSocketMessage(host,'{"t":"a","a":"vote","x":NaN}');
    ok(!Object.keys(R.T.S.g.v).length,k+" 過期或不合法輸入");
    for(const [i,w] of seats.entries()){
      const x=k==="far"?rnd(10000):k==="likely"?id((i+1)%6+1):k==="never"&&i?[rnd(2),rnd(7)]:rnd(2);
      await say(R,w,action,x);
      if(!i){
        R.L.stop(); R=await mk(st,seats);
        ok(R.T.S.g.r===r && id(1) in R.T.S.g.v,k+" 重開後首手保留");
      }
    }
    for(let i=0;i<5&&R.T.S.g.ph!=="end";i++){
      if(!R.T.S.g.due)break;
      clock=R.T.S.g.due; await R.alarm();
    }
    ok(R.T.S.g.ph==="end",k+" 存檔後完成");
    const sip=JSON.stringify(seats[1].last("s").S.sip);
    for(const w of seats){
      // 第八十八版頁面在改過玩法的款式只收更新提示，座位保留
      ok(w.readyState===1 && (w.last("s").S.game==="talk92" && !w.at.party || JSON.stringify(w.last("s").S.sip)===sip),k+" 同桌名單一致");
      w.got=[];
    }
    sizes.push(Buffer.byteLength(JSON.stringify(await st.get("S"))));
    await say(R,host,"menu");
  }
  R.L.stop();
  console.log("同桌",counts,"重複",repeats,"位元組",sizes.filter((_,i)=>i===0||i%50===49),"最大",Math.max(...sizes));
}
console.error = err; Date.now = real; console.log(bad ? `房間：${bad} 個問題` : "房間 ok"); process.exit(bad ? 1 : 0);
