import { Table, freshState, oldRound } from "../shared/engine.js";
import vm from "node:vm";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { client } from "../js/entry.js";

const read = name => readFileSync(new URL(name, import.meta.url), "utf8");
const noop = () => {};
Object.assign(globalThis, {
  location: { hostname: "localhost", search: "?guest=甲" },
  document: { addEventListener: noop, removeEventListener: noop },
  addEventListener: noop, removeEventListener: noop,
  WebSocket: class {
    readyState = 1;
    send(data) { this.last = JSON.parse(data); }
    close() { this.readyState = 3; }
  }
});

test("入座等桌況時回前景，不留下第二條連線", () => {
  const { Room } = client(), room = new Room("AAAA");
  try {
    const w = room.w;
    w.onopen();
    room.vis();
    assert.ok(w === room.w || w.readyState === 3);
  } finally { room.close(); }
});

test("無法儲存時觀眾斷線重試仍是同一席", () => {
  const { Room } = client(), room = new Room("AAAA", true, true);
  try {
    room.w.onopen();
    const first = room.w.last.k;
    room.lost();
    room.again();
    room.w.onopen();
    assert.equal(room.w.last.k, first);
  } finally { room.close(); }
});

test("離席後延遲到達的桌況不再觸發動作", () => {
  const { Room } = client(), room = new Room("AAAA");
  try {
    const w = room.w;
    let updates = 0;
    room.on("s", () => updates++);
    room.leave();
    w.onmessage({data:JSON.stringify({ t:"s", now:Date.now(), S:{} })});
    assert.equal(updates, 0);
    assert.equal(w.last.t, "bye");
  } finally { room.close(); }
});

test("環境缺漏或子程序被中止時總結必須失敗", () => {
  const dir = mkdtempSync(join(tmpdir(), "ht-audit-"));
  try {
    writeFileSync(join(dir,"all.mjs"), read("all.mjs"));
    mkdirSync(join(dir,"lib")); writeFileSync(join(dir,"lib/port.mjs"), read("lib/port.mjs"));
    writeFileSync(join(dir,"mixed.mjs"), read("mixed.mjs").replace(/^import .*from "\.\..*$/gm,""));
    writeFileSync(join(dir,"browser.mjs"), read("lib/browser.mjs").replace("const home = homedir()", 'const home = "/missing"'));
    writeFileSync(join(dir,"stopped.mjs"), 'process.kill(process.pid,"SIGTERM")');
    const run = spawnSync(process.execPath, ["all.mjs"], {cwd:dir, env:{PATH:"",HT_SERIAL:"1"},encoding:"utf8"});
    assert.equal(run.status, 1, run.stdout);
    assert.match(run.stdout, /3 支沒過/);
    assert.match(run.stdout, /Git/);
    assert.match(run.stdout, /Playwright|瀏覽器/);
    assert.match(run.stdout, /SIGTERM/);
  } finally { rmSync(dir, {recursive:true,force:true}); }
});

function ten() {
  const T = new Table(freshState("room"));
  for (let i=0; i<10; i++) T.addPlayer("p"+i,"玩家"+i);
  return T;
}
test("交接確認前對方斷線，保留原房主", () => {
  const T = ten();
  T.lost("p1");
  T.act("p0","host","p1");
  assert.deepEqual([T.S.host,T.S.owner],["p0","p0"]);
  T.addPlayer("p1");
  assert.ok(T.act("p0","host","p1"));
});
test("國王選題叫兩人，只有對決落敗者喝", () => {
  const T = ten();
  T.begin("king");
  const g = T.S.g, id = g.deck[0];
  T.P(id).sips = 8;
  let now=T.now();
  T.now=()=>now;
  T.act(g.t,"task",0,g.r);
  T.act(g.t,"give",1,g.r);
  T.act(g.t,"give",2,g.r);
  assert.equal(g.ph,"do");
  assert(g.acting); T.act(g.t,"perform",null,g.r); assert(g.acting && !g.actor); T.act(g.pair[0],"perform",null,g.r); now+=3000; T.act(g.pair[1],"perform",null,g.r); assert(!g.acting);
  now+=1000;
  for (const p of T.ids) if (!g.pair.includes(p)) T.act(p,"vote",g.deck[1],g.r);
  assert.equal(g.ph,"end");
  assert.deepEqual(g.lose,[id]);
  assert.equal(T.P(id).sips,9);
  assert.equal(T.P(g.t).sips,0);
});
test("合菜深聊時原房主回座可收尾，旁觀者不能代按",()=>{
  const T = ten();
  let now=Date.now();
  T.now=()=>now;
  T.act("p0","plan",2);
  while (T.S.plan && T.S.lob!=="deep") assert.ok(T.act("p0","skip",T.S.plan.i));
  assert.equal(T.S.lob,"deep");
  T.lost("p0");
  now+=13000; T.pump();
  assert.ok(T.act("p1","start"));
  T.addPlayer("p0");
  assert.equal(T.S.host,"p0");
  assert.ok(T.S.bench.includes("p0"));
  T.act("p1","closeTalk",null,T.S.g.r);
  assert.equal(T.S.g.ph,"talk");
  T.act("p0","closeTalk",null,T.S.g.r);
  assert.equal(T.S.g.ph,"end");
});

test("離開喊菜後不再播放電腦催單",()=>{
  let send;
  const pending=new Set(), sounds=[];
  const src=read("../js/shoutview.js").split("export function shout")[1];
  const shout=new Function("addEventListener","removeEventListener","kinds","sfx","setTimeout","clearTimeout","return function shout"+src)(
    noop,noop,()=>"b",v=>sounds.push(v),fn=>{pending.add(fn);return fn;},fn=>pending.delete(fn));
  const view=shout({g:{order:["a","b"],pan:{a:[0]}},me:"a",on:noop,sess:{on(k,f){send=f;}},c:{P:()=>({bot:true})}});
  send({k:"shout",t0:1,kt:[[0,0,0]],w:null,e:[],p:{},o:{b:[1,0,1,6,7,"a"]}});
  assert.equal(pending.size,1);
  view.end();
  for (const f of pending) f();
  assert.deepEqual(sounds,[]);
});

test("缺少垃圾回收介面時不把記憶體檢查算通過",()=>{
  const src=read("duel2.mjs");
  const series=src.slice(src.indexOf("function series"),src.indexOf("function extra"));
  const run=new Function("global","timers","start","assert","console",series+";series('tank')");
  assert.throws(()=>run({},()=>0,()=>({T:{S:{players:[],g:{ph:"end"}}},tm:null,stop:noop}),assert,{log:noop}),/expose-gc/);
});

test("容量已滿時停止自動重載，保留手動重試",async()=>{
  const html=read("../index.html");
  const src=html.slice(html.indexOf("// 載入失敗的保險")).split("</script>")[0];
  let reloads=0;
  const boot={firstChild:{},style:{}}, window={};
  vm.runInNewContext(src,{
    window, location:{reload:()=>reloads++}, setTimeout:noop, clearTimeout:noop, addEventListener:noop,
    document:{getElementById:id=>id==="boot"?boot:null,querySelector:()=>({sheet:true,addEventListener:noop}),querySelectorAll:()=>[]},
    sessionStorage:{getItem:()=>null,setItem(){throw new DOMException("已滿","QuotaExceededError")}}
  });
  window.htFix();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(reloads,0);
  boot.firstChild.onclick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(reloads,1);
});

test("第一格時間比起點早，畫面經過時間不會變負",()=>{
  for (const [file,at] of [["raidview.js","n"],["hauntview.js","n"],["sip.js","t"]]) {
    const src=read("../js/"+file), m=src.match(new RegExp("const (?:raw|dt) = (Math[^;]+\\("+at+" - last\\) / 1000\\)+);"));
    assert.ok(m,file);
    const time=new Function(at,"last","return "+m[1]);
    assert.equal(time(990,1000),0,file);
    assert.ok(Math.abs(time(1016,1000)-.016)<1e-9,file);
  }
});

test("新頁面遇到舊桌況會提示更新，重連同版後解除",()=>{
  const { Room }=client(), room=new Room("AAAA");
  try {
    const w=room.w;
    w.onopen();
    const wire=w.last.wire;
    assert(wire>0);
    for(const version of [undefined,wire]){
      w.onmessage({data:JSON.stringify({t:"s",wire:version,now:Date.now(),S:{players:[]}})});
      assert.equal(room.olderServer,version===undefined);
      assert(room.up);
    }
  } finally {room.close();}
});

test("同名舊規則要提示更新，現行桌況不能被攔",()=>{
  for(const [game,g] of [["gate",{pt:{}}],["king",{party:1}],["quip",{talkVersion:1}]]) {
    assert(oldRound({game,g:{ph:"bet"}}));
    assert(!oldRound({game,g}));
    assert(!oldRound({game}));
  }
});
