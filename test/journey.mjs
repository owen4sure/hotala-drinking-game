// nice node test/journey.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { GAMES, CATS } from "../shared/games.js";
import { available, NOBOT, freshState, Table } from "../shared/engine.js";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const part = (a,b) => {
  const i = app.indexOf(a), j = app.indexOf(b,i);
  assert(i >= 0 && j > i);
  return app.slice(i,j);
};
const { shortlist, lucky, drawDish } = vm.runInNewContext(
  part("const catOf =", "\n") + part("const whyNot =", "// 欠的酒") + "({shortlist,lucky,drawDish})",
  { GAMES, NOBOT, available }
);
for (const mode of ["local", "room", "solo"]) {
  const T = new Table(freshState(mode)), S = T.S;
  const c = { S, local: mode === "local", sess: { mode }, boss: false, act: assert.fail };
  for (let n = 1; n <= 12; n++) {
    T.addPlayer("p" + n, "客人" + n, [0,0]);
    const keys = shortlist(c, 0, "", 0);
    assert.deepEqual([...keys], Object.keys(GAMES).filter(k => T.can(k)));
    assert.equal(shortlist(c, 0, "", -1).length, 55);
    assert(shortlist(c, 0, "", 3).every(k => GAMES[k].min <= 3));
    const cats = CATS.flatMap(q => shortlist(c, 0, q.id, 0));
    assert.deepEqual(cats.sort(), [...keys].sort());
    assert.deepEqual([...shortlist(c, 2, "", 0)], [...keys].filter(k => GAMES[k].mins <= 2));
    drawDish(c,keys);
    const preview = shortlist(c, 0, "", 12);
    const pick = lucky(c, preview);
    assert(pick ? T.can(pick) : !keys.length);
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
  App, upd() {}, setTimeout(fn,ms) { jobs.push({fn,ms}); }, clearTimeout() {}, Date:{now:()=>now}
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
  html: (_, names, hint) => ({ names, hint })
});
const c = { S: { game: "fib" }, me: "a", g: { ph: "write", v: { a: "假答案" } }, sess: {}, P: i => i === "b", raw: () => "小林" };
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
const answerer = table.S.g.t, listener = answerer === "b" ? "c" : "b";
act(listener,"me2",1); act(listener,"ask");
assert.equal(table.S.g.m2[listener],1);
assert.equal(table.S.g.fu[0],listener);
act(listener,"pass"); assert.notEqual(table.S.g.t,answerer);
act("a","lv",3); act("b","lv",1);
assert.equal(table.S.g.lv,3);
act("a","menu");
const view = { S:table.viewFor("a"), sess:{mode:"room"} };
assert.equal(lucky(view,["deep","never"]),"never");
act("a","lob","never"); act("a","start");
for (const id of ["a","b","c"]) { act(id,"vote",0); act(id,"cnt",0); }
act("a","next"); act("b","next");
assert.equal(table.S.g.ph,"end");
act("c","next"); assert.equal(table.S.g.ph,"pick");
act("b","bill"); assert(!table.S.rcp);
act("a","bill"); assert(table.S.rcp);
console.log("深聊、換款、全桌準備與結帳權限 PASS");
