// nice node test/journey.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { GAMES, CATS, has } from "../shared/games.js";
import { available, passMax, NOBOT, freshState, Table } from "../shared/engine.js";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const part = (a,b) => {
  const i = app.indexOf(a), j = app.indexOf(b,i);
  assert(i >= 0 && j > i);
  return app.slice(i,j);
};
const { shortlist, lucky, drawDish } = vm.runInNewContext(
  part("const catOf =", "\n") + part("const whyNot =", "// 欠的酒") + "({shortlist,lucky,drawDish})",
  { GAMES, CATS, has, NOBOT, available, passMax }
);
for (const mode of ["local", "room", "solo"]) {
  const T = new Table(freshState(mode)), S = T.S;
  const c = { S, local: mode === "local", sess: { mode }, boss: false, act: assert.fail };
  for (let n = 1; n <= 12; n++) {
    T.addPlayer("p" + n, "客人" + n, [0,0]);
    const keys = shortlist(c, 0, "", 0);
    assert.deepEqual([...keys], Object.keys(GAMES).filter(k => T.can(k)));
    const all = Object.keys(GAMES).filter(k => has(k) && (!c.local || T.can(k)));
    assert.deepEqual([...shortlist(c, 0, "", -1)], all);
    assert.equal(all.includes("run"), !c.local || T.can("run"));
    const display=shortlist(c,0,"",-1,"",true);
    assert.deepEqual([...display].filter(k=>T.can(k)),[...keys]);
    assert.deepEqual([...display],Object.keys(GAMES).filter(k=>has(k) &&
      (!c.local || n<=passMax(k) && (!GAMES[k].phones || n<=GAMES[k].localMax))));
    if (c.local) {
      for (const k of Object.keys(GAMES)) {
        assert.equal(shortlist(c,0,"",-1,GAMES[k].n).includes(k), T.can(k), k+" 搜尋 "+n);
      }
    }
    if (mode==="room") assert(shortlist(c, 0, "", 3).every(k => GAMES[k].min <= 3));
    else assert.deepEqual([...shortlist(c,0,"",3)],[...keys]);
    const cats = CATS.flatMap(q => shortlist(c, 0, q.id, 0));
    assert.deepEqual(cats.sort(), [...keys].sort());
    assert.deepEqual([...shortlist(c, 2, "", 0)], [...keys].filter(k => GAMES[k].mins <= 2));
    drawDish(c,keys);
    const preview = shortlist(c, 0, "", 12);
    const pick = lucky(c, preview);
    assert.equal(!!pick,preview.some(k=>T.can(k)));
    if (pick) assert(T.can(pick) && preview.includes(pick));
    if (keys.length > 2) {
      S.lob = keys[0];
      S.cnt = Object.fromEntries(keys.slice(2).map(k => [k, 3]));
      assert.equal(lucky(c,keys), keys[1]);
      S.cnt[keys[1]] = 1;
      assert.equal(lucky(c,keys), keys[1]);
      S.lob = null;
    }
  }
  S.players[1].off = 1;
  assert.deepEqual([...shortlist(c, 0, "", 0)], Object.keys(GAMES).filter(k => T.can(k)));
}
const App = {}, jobs = [];
let now = 0;
const toast = vm.runInNewContext(part("let tt, previous", "\n};") + "\n};toast", {
  App, surface:()=>"home", upd() {}, setTimeout(fn,ms) { jobs.push({fn,ms}); }, clearTimeout() {}, Date:{now:()=>now}
});
toast("已記帳"); toast("已記帳");
assert.equal(jobs.length,1);
jobs[0].fn(); toast("已記帳");
assert.equal(jobs.length,1);
now = 9000; toast("已記帳，可從桌邊選單還");
assert(jobs[1].ms > jobs[0].ms);
toast("字".repeat(100)); assert.equal(jobs[2].ms,6000);
console.log("選款、人數、權限與提示時間 PASS");

const play = readFileSync(new URL("../js/play.js", import.meta.url), "utf8");
const pending = vm.runInNewContext(play.slice(play.indexOf("const waitTips"), play.indexOf("export const Wait =")) + "Pending", {
  html: (_, prefix, names, hint) => ({ prefix, names, hint })
});
const c = { S: { game: "fib" }, me: "a", g: { ph: "write", v: { a: "假答案" } }, sess: {}, P: i => i === "b", raw: () => "小林" };
assert.equal(pending({ c, ids: ["b"] }).prefix, "只等");
assert.equal(pending({ c, ids: ["b"] }).names, "小林");
assert.equal(pending({ c, ids: ["#1"] }), null);
assert.equal(pending({ c: { ...c, sess: { screen:true } }, ids:["b"] }), null);
assert.equal(pending({ c: { ...c, local:true }, ids:["b"] }), null);
assert.equal(pending({ c: { ...c, g: { ph:"vote", v:{ a:1 } } }, ids:["b"] }), null);

const sip = readFileSync(new URL("../js/sip.js", import.meta.url), "utf8");
let frame, draws = 0, done = 0;
const noop = () => {};
const ctx = new Proxy({ clearRect: () => draws++, createLinearGradient: () => ({ addColorStop:noop }) }, { get:(x,k) => x[k] || noop });
const canvas = { getContext: () => ctx, clientWidth:375, clientHeight:553 };
// 真正的 canvasLoop 由 idle.mjs 在瀏覽器裡驗，這裡只照一樣的約定叫下一格
const canvasLoop = (cv, draw) => { let first = true; const q = () => { frame = t => { frame = null; const d = draw(t, first); first = false; if (d !== false) q(); }; }; q(); return { refresh: q, stop() { frame = null; } }; };
let resized; class ResizeObserver { constructor(f) { resized = f; } observe() {} disconnect() {} }
const sipCanvas = vm.runInNewContext(sip.slice(sip.indexOf("const L =")).replace("export function","function") + "\nsipCanvas", {
  matchMedia: () => ({ matches:true }), performance:{ now:()=>0 }, devicePixelRatio:1.25,
  requestAnimationFrame: fn => (frame = fn), cancelAnimationFrame: () => { frame = null; }, sfx:noop, buzz:noop, navigator:{}, canvasLoop, ResizeObserver
});
const hold = { current:false }, stop = sipCanvas(canvas, 0, 1, hold, () => done++);
frame(16); frame?.(32); assert.equal(draws,1); assert.equal(frame,null,"沒在喝就停下來");
canvas.clientHeight = 760; resized(); frame(48); assert.equal(canvas.height,950);
hold.current = true; hold.wake();
for (let t=64; t<2500; t+=16) frame?.(t);
assert.equal(done,1);
stop(); assert.equal(frame,null);
console.log("候答保密、減少動態、喝酒完成與釋放 PASS");

const table = new Table(freshState("room"));
for (const name of ["a","b","c"]) table.addPlayer(name,name,[0,0]);
table.S.host = "a";
const act = (id,a,x) => table.act(id,a,x,table.S.g?.r);
act("a","lob","deep"); act("a","start");
const question=table.S.g.q;
act("b","next");
assert.equal(table.S.g.pending,"b");
act("c","stay");
assert.equal(table.S.g.pending,null);
assert.equal(table.S.g.q,question);
act("a","lv",3); act("b","lv",1);
assert.equal(table.S.g.lv,3);
act("a","closeTalk");
assert.equal(table.S.g.ph,"end");
act("a","menu");
const view = { S:table.viewFor("a"), sess:{mode:"room"} };
assert.equal(lucky(view,["deep","never"]),"never");
act("a","lob","never"); act("a","start");
// 舊手機只答有無，仍可結算。
for (const id of ["a","b","c"]) act(id,"vote",0);
assert.deepEqual(table.S.g.lose,[]);
const end = table.S.g.since;
table.now = () => end + 1999;
assert(!act("a","next"));
table.now = () => end + 2000;
assert(act("a","next")); assert(act("b","next"));
assert.equal(table.S.g.ph,"end");
act("c","next"); assert.equal(table.S.g.ph,"pick");
act("b","bill"); assert(!table.S.rcp);
act("a","bill"); assert(table.S.rcp);
console.log("深聊、換款、全桌準備與結帳權限 PASS");

// 換隊只影響下一局，有人先準備也要重按。
{
  const T=new Table(freshState("room"));
  for (const id of ["a","b","c","d"]) T.addPlayer(id,id,[0,0]);
  T.S.host="a";
  let now=1e12;
  T.now=()=>now;
  const send=(id,a,x)=>T.act(id,a,x,T.S.g?.r);
  send("a","lob","run"); send("a","start");
  T.end({lose:[],top:[]});
  now+=2000;
  assert(send("b","next"));
  assert(!send("b","opt",1));
  assert(send("a","opt",2));
  assert(!T.S.g.rdy);
  assert(send("b","next"));
  assert(send("a","side",["a",1]));
  assert(!T.S.g.rdy);
  assert.equal(T.S.game,"run");
  assert(send("a","opt",1));
  assert(!send("a","next","all"));
  now+=13000;
  assert(!send("b","next","all"));
  assert(send("a","next","all"));
  assert.equal(T.S.g.A.length,2);
  assert.equal(T.S.g.B.length,2);
  send("a","menu");
  const cup=(op,v)=>send("a","cup",[op,v]);
  cup("new"); cup("ready"); cup("mode","duel");
  assert(cup("game","slide"));
  assert(!send("b","cup",["game","run"]));
  cup("set"); cup("shuf"); cup("ready");
  assert.equal(T.S.cup.k,"slide");
  assert.equal(T.S.cup.mode,"duel");
  assert.equal(T.S.cup.log.length,0);
}
console.log("換隊、準備、十五秒與單挑返回 PASS");

// 第一戰在分隊前挑，返回不送下一戰。
{
  const T=new Table(freshState("room"));
  for (let i=0;i<10;i++) T.addPlayer("p"+i,"同學"+i,[0,0]);
  T.S.host="p0";
  const cup=(...x)=>T.act("p0","cup",x);
  assert(cup("new"));
  assert(!T.act("p1","cup",["game","stack"]));
  assert(!cup("game","bowl"));
  assert(cup("game","stack"));
  assert(cup("ready"));
  assert.equal(T.S.cup.k,"stack");
  assert.equal(T.S.cup.mode,"team");
  const events=[];
  const back=vm.runInNewContext(part("function back(c)", "const Bar =")+"back",{sheet:n=>events.push(n)});
  const c={boss:true,S:T.S,act:(...x)=>events.push(x.join())};
  back(c);
  assert(cup("go"));
  back({...c,g:T.S.g});
  back({...c,g:{ph:"end"}});
  assert.deepEqual(events,["cup,set","cupq","cupq"]);
}

// 終場廣播與正式成績只能停一次，舊桌缺終場廣播時由手機補停。
for (const k of Object.keys(GAMES).filter(has)) {
  let time=0, i=0, notify;
  const state=[], refs=[];
  let refIndex=0;
  const sess={now:()=>time,on:(type,fn)=>{notify=fn;return noop;}};
  const useHold=vm.runInNewContext(part("const HOLD =", "\n")+part("function useHold(c)", "// 清單超過")+"useHold",{
    App:{}, GAMES, useRef:v=>refs[refIndex++] ||= {current:v}, useState:v=>{const j=i++;return [state[j]??v,x=>state[j]=x];},
    useLayoutEffect:f=>f(),useEffect:noop,useShow:noop,sfx:noop,pauseBand:noop,setTimeout:noop
  });
  const render=(ph,r)=>{i=refIndex=0;return useHold({S:{game:k},g:{ph,r,since:0},sess});};
  render(k==="react"?"res":"play",1);
  if (GAMES[k].live) {
    notify({k,finishR:2,lose:["a"]});
    assert(!render("play",1).over);
    notify({k,finishR:1,lose:["a"]});
    assert.equal(render("play",1).final.lose[0],"a");
  }
  const hold=GAMES[k].f==="arcade" && !GAMES[k].live && k!=="timer";
  for (time of [300,1500,1999,2000,2500,4000]) {
    const c=render("end",2);
    assert.equal(!!c.settled,!hold || time>=2000,k+" "+time);
    assert.equal(!!c.locked,time<(hold?(["rush","catch"].includes(k)?2000:2900):k==="timer"?3300:GAMES[k].live?900:2000),k+" "+time);
  }
}
console.log("分隊前選款、返回與全款結算時序 PASS");

// 頁面用真正的模板組按鈕，分別送點擊和長按。
{
  const {html}=await import("../vendor/preact.js");
  const {cupPool,cupRules,CUP,threeCup}=await import("../shared/engine.js");
  const buttons=v=>Array.isArray(v)?v.flatMap(buttons):v?.type==="button"?[v.props]:v?.props?buttons(v.props.children):[];
  let query="";
  const CupMenu=vm.runInNewContext(part("const catOf =", "\n")+part("const whyNot =", "// 欠的酒")+part("function CupMenu(", "function Cup({")+"CupMenu",{
    html, GAMES, CATS, has, available, NOBOT, CUP, cupPool, cupRules, threeCup, listDrag:{}, useState:()=>[query,noop], sheet:noop, sfx:noop
  });
  for (const mode of ["room","solo"]) {
    const T=new Table(freshState(mode));
    for (let i=0;i<4;i++) T.addPlayer("p"+i,"玩家"+i,[0,0],mode==="solo" && i>0);
    T.S.host="p0";
    const c={S:T.S,act:(a,x)=>T.act("p0",a,x)};
    query="";
    const choices=buttons(CupMenu({c,first:true})).filter(b=>b["data-pick"]);
    assert.equal(choices.length,Object.keys(GAMES).filter(has).length);
    assert(choices.find(b=>b["data-pick"]==="bowl").disabled);
    query="十八";
    const bowl=buttons(CupMenu({c,first:true})).find(b=>b["data-pick"]==="bowl");
    assert(bowl.disabled);
    choices.find(b=>b["data-pick"]==="stack").onClick();
    assert.equal(T.S.cup.k,"stack");
  }
  for (const undo of [false,true]) {
    let sent=0, timer;
    const App={roundSip:{n:2,total:8,id:"s"}};
    const {RoundSip,Paid}=vm.runInNewContext(part("function RoundSip(", "const cupExit")+"({RoundSip,Paid})",{
      flushSip:noop,
      App, html, SIPS:n=>n+"口", sfx:noop, toast:noop, upd:noop, useRef:()=>({}), useState:()=>[false,noop],
      useLayoutEffect:noop, setTimeout:f=>timer=f, clearTimeout:noop
    });
    const c={P:()=>({}),g:{r:91},settled:true,sess:{send:m=>{assert.equal(m.t,"drank");sent++;}}};
    const locked=RoundSip({c:{...c,locked:true}}).props;
    assert(locked.disabled);locked.onClick();assert.equal(sent,0);
    const b=RoundSip({c}).props;
    assert.equal(b.onPointerDown,undefined);
    b.onClick(); b.onClick();
    assert.equal(sent,0);assert.equal(App.paid,91);assert.equal(App.roundSip,null);
    if(undo){
      const button=Paid().props.children.find(v=>v?.type==="button");
      button.props.onClick();
      timer();
      assert.equal(sent,0);assert.equal(App.paid,null);assert.equal(App.roundSip.id,"s");
    } else {
      timer();timer();assert.equal(sent,1);
    }
  }
}
console.log("分隊搜尋、灰階限制、我喝了防重送 PASS");
