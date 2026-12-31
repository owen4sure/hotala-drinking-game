// nice node test/show.mjs，另加 --audio 用本機 Playwright 離線算波形
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GAMES } from "../shared/games.js";
import { NOTE, TUNES } from "../shared/bang.js";
import { hanging } from "../js/icons.js";
import { Feedback } from "../js/fx.js";
const read = file => readFileSync(new URL("../js/" + file + ".js", import.meta.url), "utf8");
const signs = Object.keys(GAMES).filter(k => !GAMES[k].retired).map(hanging);
assert.equal(new Set(signs).size, signs.length);
for (const mark of signs) assert.ok(decodeURIComponent(mark).includes("<svg"));
const audio = read("audio").replace(/^import .*$/m, "").replace(/export /g, "");
const factory = new Function("NOTE", "addEventListener", "localStorage", audio + "\nreturn {pulse, countdown, speed: () => pressure, S, SONG};");
const { pulse, countdown, speed, S, SONG } = factory(NOTE, () => {}, { getItem: () => null });
assert.equal(pulse(10), pulse("tap"));
assert.deepEqual(pulse([35,25,65]), pulse("result"));
assert.ok(pulse("hit") > pulse("tap"));
assert.ok(pulse("burst")[2] > pulse("result")[2]);
const clock = new Feedback(() => {}, false, countdown);
clock.clock(11); assert.equal(speed(), 1);
clock.clock(10); const start = speed();
clock.clock(1); assert.ok(speed() > start && start > 1);
clock.clock(0); assert.equal(speed(), 1);
for (const song of Object.values(SONG)) for (const row of [song.k, song.h, song.s, song.bs, ...song.ld]) assert.equal(row.length, 16, row);

// 測公開節點及切換遊戲時取消延時音
const app = read("app"), actions = app.slice(app.indexOf("const reveal ="), app.indexOf("function useHold"));
function scene(game, ph, g = {}, cancel = false, flat = true) {
  const queue = new Map(), sounds = [];
  const show = new Function("document", "useRef", "useEffect", "setTimeout", "clearTimeout", "sfx", "buzz", "pauseBand", "stage", "holds",
    actions + "\nreturn useShow;")({ documentElement: { classList: { contains: () => flat } } }, () => ({}),
    fn => { const stop = fn(); if (cancel) stop?.(); }, (f, t) => { queue.set(f, t); return f; }, f => queue.delete(f),
    n => { assert.equal(typeof S[n], "function"); sounds.push(n); }, () => {}, () => {}, { result() {} }, () => false);
  show({ S: { game }, g: { ph, since: 0, ...g }, sess: { now: () => 0 }, me: "a" }, false);
  for (const [f] of [...queue].sort((a,b) => a[1]-b[1])) f();
  return sounds;
}
for (const game of ["likely","never","minor"]) assert.deepEqual(scene(game,"end",{ lose:["a"] }), []);
assert.deepEqual(scene("spy","out"), ["card","seal"]);
assert.deepEqual(scene("bottle","spin",{},true), []);
assert.deepEqual(scene("gate","flip",{out:"in"}), ["card","whoosh","goal"]);
assert.deepEqual(scene("gate","flip",{out:"in",side:{a:"n"}}), ["card"]);
assert.deepEqual(scene("gate","flip",{out:"in",side:{a:"y"}},true), []);
assert.deepEqual(scene("sheep","show",{log:[{flip:true,lost:"b"}]}), ["dish","dish","slam"]);
assert.deepEqual(scene("bomb","end",{lose:["a"]}), ["boom"]);
assert.deepEqual(scene("bomb","end",{},false,false), []);
assert.deepEqual(scene("sheep","flip",{last:{n:2},lie:true}), ["dish","dish","slam"]);
assert.deepEqual(scene("shrimp","race",{}), []);
globalThis.addEventListener = () => {}; globalThis.window = {}; globalThis.document = {};
const { Stage } = await import("../js/stage.js");
// 首個影格的時間戳可能早於舞台初始化
globalThis.requestAnimationFrame = () => 0;
const firstFrame = Object.create(Stage.prototype);
Object.assign(firstFrame, { last:500, t:0, an:[], ring:{}, stepDots:()=>false, live:dt=>assert.equal(dt,0) });
firstFrame.loop(350);
const seen = [], table = Object.create(Stage.prototype);
Object.assign(table, { t: 30, idle: 0, dirty: 1, seat: new Map(["a","b"].map(id => [id,{g:{},u:{tick(){}, busy:()=>false},restAt:20}])),
  act:(...a)=>seen.push(a.slice(0,2)), ok:true });
for (const seat of table.seat.values()) seat.g.userData = seat.u;
table.live(.05);
table.result({ lose:["b"], podiumWins:["a"] });
assert.deepEqual(seen,[["a","bored"],["b","bored"],["a","wave"],["b","sad"]]);
console.log("PASS 上架遊戲圖樣、倒數、震動、公開揭曉、卸載、久候與勝負");

if (process.argv.includes("--audio")) {
  const { chromium, bin } = await import("./lib/browser.mjs");
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM || bin,
    args: ["--mute-audio", "--disable-background-networking"] });
  try {
    const page = await browser.newPage({ viewport: { width:375, height:553 }, serviceWorkers:"block" });
    await page.route("**/*", r => r.fulfill({ contentType:"text/html", body:"<!doctype html>" }));
    await page.goto("http://127.0.0.1:18197/?guest=波形");
    const rows = await page.evaluate(async ({ audio, NOTE, TUNES, sounds, songs }) => {
      localStorage.setItem("ht.mute","1");
      // 注入離線時鐘，音訊只流到記憶體
      const build = new Function("NOTE","window","localStorage","addEventListener", audio + `
        unlock();
        return { fx:sfx, musicAt(name,k,w) {
          const score = typeof name === "string" ? SONG[name] : name;
          if (!mg) { mg = ac.createGain(); mg.connect(bus()); mg.gain.value = score.v || .34; }
          band(score,k,w,!!score.v);
        }};
      `);
      const logs = [];
      async function render(label, seconds, run, mute = false) {
        const ctx = new OfflineAudioContext(1, Math.ceil(seconds * 44100), 44100);
        let time = 0, voices = 0;
        const virtual = new Proxy(ctx, { get(o, k) {
          if (k === "createOscillator" || k === "createBufferSource") return (...args) => { voices++; return o[k](...args); };
          if (k === "state") return "running";
          if (k === "currentTime") return time;
          return typeof o[k] === "function" ? o[k].bind(o) : o[k];
        } });
        const player = build(NOTE, { AudioContext: function() { return virtual; } },
          { getItem: key => mute ? localStorage.getItem(key) : null }, () => {});
        run(player, t => time = t);
        const data = (await ctx.startRendering()).getChannelData(0);
        let peak = 0, sq = 0;
        for (const x of data) { peak = Math.max(peak, Math.abs(x)); sq += x*x; }
        const first = data.findIndex(v=>Math.abs(v)>=.0001);
        let last=data.length-1;
        while(last>first && Math.abs(data[last])<.0001) last--;
        logs.push({label, peak, voices, start:first/44.1, ms:(last-first+1)/44.1, rms:Math.sqrt(sq / Math.max(1,last-first+1))});
      }
      for (const n of sounds) await render(n, 1.8, p => n==="raceMotor" ? p.fx(n,120) : p.fx(n));
      for (const n of ["brush","hit"]) await render(n+"10",1,p=>{
        for (let i=0;i<10;i++) p.fx(n);
      });
      await render("muted",1,p => p.fx("slam"),true);
      for (const name of [...Object.keys(songs), ...TUNES]) {
        const score = songs[name] || name, step = 15 / score.b;
        await render("music." + (score.n || name), 256 * step + 1, p => {
          for (let k = 0; k < 256; k++) p.musicAt(name,k,k*step);
        });
      }
      await render("crowd", 4, (p, at) => {
        for (let k = 0; k < 32; k++) p.musicAt("fight",k,k*.1);
        for (let j = 0; j < 60; j++) {
          at(j*.05);
          for (const n of ["shoot","hit","smash","boom"]) p.fx(n);
        }
        at(3); p.fx("finish");
      });
      return logs;
    }, {audio, NOTE, TUNES, sounds:Object.keys(S), songs:SONG});
    for (const row of rows) console.log(row.label, row.peak.toFixed(5), row.rms.toFixed(6),row.start.toFixed(2),row.ms.toFixed(1));
    for (const n of ["brush","hit"]) assert.equal(rows.find(r=>r.label===n+"10").voices,rows.find(r=>r.label===n).voices);
    for (const {label,peak,rms,start} of rows) {
      assert.ok(start<=20 && peak<=.88,label);
      assert.ok(peak < 1 && (label === "muted" ? peak === 0 : rms > .0001), label);
    }
    console.log("PASS OfflineAudioContext", Object.keys(S).length, Object.keys(SONG).length + TUNES.length);
  } finally { await browser.close(); }
}
