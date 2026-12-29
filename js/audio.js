// 所有聲音都是即時合成的，沒有音檔
import { NOTE } from "../shared/bang.js";
let ac, out, muted = false; try { muted = localStorage.getItem("ht.mute") === "1"; } catch {}
export const isMuted = () => muted;
export function setMuted(v) {
  muted = v;
  try { localStorage.setItem("ht.mute", v ? "1" : "0"); } catch {}
  if (v) {
    slots.length = 0; recent.clear();
    clearTimeout(mt); clearTimeout(tk);
    if (jamLoud) loud(jamLoud = false);
  } else {
    unlock();
    if (ticking) startTick(ticking);
    if (song) beat();
  }
  if (out) out.gain.setTargetAtTime(v ? 0 : .85, ac.currentTime, .008);
}
// 來電後先嘗試恢復，下次手勢仍停住才重建。
let wk = 0;
function rebuild() {
  try { ac.close()?.catch?.(() => {}); } catch {}
  ac = out = mg = mb = dl = nb = null;
  nt = hushUntil = wk = 0;
  slots.length = 0;
  recent.clear();
  for (const key in busy) delete busy[key];
  resultAt = brushAt = stamp = -1;
  bank = 3;
  unlock();
}
function resume(ctx) {
  try { ctx.resume()?.catch?.(() => {}); } catch {}
}
export function unlock(e) {
  if (muted || document.hidden) return;
  if (ac?.state === "closed") return rebuild();
  if (ac) {
    if (ac.state === "running") wk = 0;
    else if (e && wk && Date.now() - wk > 600) rebuild();
    else {
      resume(ac);
      wk ||= Date.now();
    }
    return;
  }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const ctx = ac;
    ctx.addEventListener?.("statechange", () => {
      if (ctx !== ac || muted || document.hidden) return;
      if (ctx.state === "running") { wk = 0; if (song) beat(); }
      else if (ctx.state === "interrupted") unlock();
    });
    if (ctx.state !== "running") resume(ctx);
    const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; const m = ac.createDynamicsCompressor(); m.threshold.value = -7; m.knee.value = 2; m.ratio.value = 20; m.attack.value = .001; m.release.value = .08; out = ac.createGain(); out.gain.value = muted ? 0 : .85; const ceiling = ac.createGain(); ceiling.gain.value = .82;
    // 一般音量維持原波形，突發疊音平滑限制在 0.88 以內。
    const guard = ac.createWaveShaper(), curve = new Float32Array(2049);
    for (let i=0; i<curve.length; i++) {
      const x=i/1024-1, a=Math.abs(x);
      curve[i]=a<=.68 ? x : Math.sign(x)*(.68+.2*Math.tanh((a-.68)/.2));
    }
    guard.curve=curve;
    out.connect(c).connect(m).connect(ceiling).connect(guard).connect(ac.destination);
    if (song) beat();
  } catch {}
}
["pointerdown", "touchend", "click", "keydown"].forEach(e => addEventListener(e, unlock, { passive: true }));
["pageshow", "focus"].forEach(e => addEventListener(e, () => { if (ac && !document.hidden) unlock(); }));
// iPhone 側邊的靜音鍵會把網頁聲音關掉。敲碗沒有歌玩不下去，只有那時候改成播歌模式；平常不動，才不會打斷你在放的音樂
let jamLoud = false;
const loud = v => { try { if (navigator.audioSession) navigator.audioSession.type = v ? "playback" : "auto"; } catch {} };
const R = Math.random; let lv = 1;
// 收尾固定降 38 分貝再歸零。直接收到零的話，音量越大掉得越快，短的聲音會聽不到
const fade = (g, v, t) => { g.gain.exponentialRampToValueAtTime(v * .0125, t); g.gain.linearRampToValueAtTime(0, t + .015); };
// 一次音效可有多個分音，最後一個排程結束才歸還名額。
const slots = [], recent = new Map();
let tail = 0;
function endSource(src, end, ...chain) {
  tail = Math.max(tail, end);
  src.onended = () => {
    src.disconnect();
    for (const node of chain) node.disconnect();
    src.onended = null;
  };
  src.stop(end);
}
function tone(f, d = .1, v = .15, w = 0, ty = "sine", f2, to = out) { const t = ac.currentTime + w, o = ac.createOscillator(), g = ac.createGain(); o.type = ty; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * lv, t + .004); fade(g, v * lv, t + d); o.connect(g).connect(to); o.start(t); endSource(o, t + d + .02, g); }
let nb; function noise(d, v, f, w = 0, ty = "lowpass", q = 1, f2, to = out) { if (!nb) { nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const x = nb.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = R() * 2 - 1; } const t = ac.currentTime + w, s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; l.type = ty; l.Q.value = q; l.frequency.setValueAtTime(f, t); if (f2) l.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * lv, t + .003); fade(g, v * lv, t + d); s.connect(l).connect(g).connect(to); s.start(t, R()); endSource(s, t + d + .02, l, g); }
const glass = (f, v, w = 0) => { tone(f, .75, v, w); tone(f * 2.76, .5, v * .5, w); tone(f * 5.4, .22, v * .28, w); noise(.02, v * .6, 6000, w, "highpass"); };
const relay = {
  roach: [760, 105, "sawtooth"], catch: [330, 630, "sine"],
  stack: [260, 420, "triangle"], run: [380, 980, "triangle"],
  tray: [480, 720, "sine"], order: [620, 1240, "sine"],
  rush: [520, 880, "triangle"], bang: [830, 1120, "sine"]
};
const S = {
  brush() { tone(1430,.058,.14,0,"triangle",870); noise(.025,.085,4000); },
  relay(key, out) {
    const [a,b,wave] = relay[key], v = (out ? .29 : .41) * (key === "roach" || key === "rush" ? 2.7 : wave === "triangle" ? 1.25 : 1);
    tone(a, .085, v, 0, wave, b);
    if (key === "roach" || key === "rush") noise(.065, v, 3200, .04);
    else tone(b, .12, v*.8, .065, wave);
  },
  splash() { noise(.24, .46, 3500, 0, "bandpass", .7, 820); for (let i = 0; i < 3; i++) tone(480 + i * 180, .085, .14, .056 * i, "sine", 1020 + i * 190); },
  settle() { noise(.045, .5, 1650); tone(880, .16, .16, 0, "triangle", 740); tone(1320, .21, .09, .045); },
  ballot() { noise(.075, .35, 2400, 0, "bandpass", .8, 500); tone(360, .055, .18, .028, "triangle", 235); },
  seal() { tone(245, .22, .34, 0, "sine", 88); noise(.07, .3, 1700); glass(1180, .1, .055); },
  goal() { [660, 990, 1320].forEach((f, i) => tone(f, .31, .15, i * .075, "triangle")); noise(.45, .16, 1350, .12, "bandpass", .8, 2450); },
  knockout() { noise(.09, .55, 2300, 0, "bandpass", .8, 420); tone(330, .22, .3, 0, "triangle", 85); tone(540, .26, .14, .12, "sine", 180); },
  tap() { noise(.035, .3, 2800, 0, "bandpass", 1); tone(620, .07, .13, 0, "triangle", 460); }, back() { tone(500, .09, .13, 0, "triangle", 320); }, ok() { tone(660, .09, .12, 0, "triangle"); tone(990, .16, .12, .07, "triangle"); },
  finish() { tone(740,.16,.2); tone(740,.22,.2,.19); },
  loss() { tone(440,.22,.16,0,"triangle",330); tone(294,.36,.19,.18,"triangle",165); },
  bad() { tone(294, .22, .13, 0, "square", 185); }, join() { [523, 659, 784].forEach((f, i) => tone(f, .16, .1, i * .07, "triangle")); }, set() { noise(.05, .34, 900); glass(1500 + R() * 300, .035); },
  clink() { glass(2100, .13); glass(2540, .1, .05); glass(1890, .07, .11); }, gulp() { [0, .2, .4].forEach((w, i) => { tone(170 - i * 12, .12, .07, w, "sine", 100); tone(330 - i * 25, .09, .26, w + .02, "triangle", 690 - i * 60); noise(.05, .2, 520, w, "bandpass", 3); }); }, ahh() { noise(.5, .1, 1500, 0, "bandpass", 2, 600); },
  dice() { for (let i = 0; i < 12; i++) { const w = i * .065 + (i ? R() * .05 : 0), k = 1 - i / 15; noise(.035, .55 * k, 3400 + R() * 2200, w, "bandpass", 2); tone(1700 + R() * 1200, .06, .06 * k, w); } }, shake() { for (let i = 0; i < 13; i++) noise(.04, .4, 1500 + R() * 1200, i * .06, "bandpass", 1.6); }, cup() { noise(.1, .5, 1000, 0, "bandpass", 1.2, 600); tone(460, .09, .16, 0, "triangle", 320); },
  snipe() { noise(.05, .6, 3200, 0, "highpass"); noise(.22, .34, 1300, .02, "bandpass", .9, 260); tone(1100, .12, .16, 0, "sawtooth", 160); }, rocket() { noise(.34, .4, 700, 0, "bandpass", 1.1, 3000); tone(320, .22, .22, 0, "sine", 70); },
  ghost() { [0, .09].forEach((w, i) => tone(330 + i * 9, .9, .16, w, "sine", 620)); noise(.9, .16, 700, 0, "bandpass", 5, 1700); }, scream() { tone(1250, .5, .16, 0, "sawtooth", 520); tone(1330, .55, .12, .02, "square", 480); noise(.45, .3, 2600, 0, "bandpass", 1.6, 900); }, grab() { noise(.2, .5, 500, 0, "bandpass", 1.2, 3200); tone(150, .4, .3, .16, "sawtooth", 60); tone(720, .3, .16, .18, "triangle", 1500); },
  scratch() { noise(.3, .6, 3400, 0, "bandpass", 3, 420); tone(760, .26, .13, 0, "sawtooth", 80); },
  // 點鞭炮：火花嘶嘶，越來越急。贏了：全桌歡呼。全寫完：杯子叮一聲
  bomb() { noise(.55, .5, 5200, 0, "highpass"); for (let i = 0; i < 9; i++) noise(.02, .6, 3000 + R() * 2600, .05 + i * .055 + R() * .02, "bandpass", 2); tone(300, .5, .1, 0, "triangle", 900); },
  cheer() { noise(1.2, .3, 900, 0, "bandpass", 1.1, 1700); noise(.9, .22, 2200, .12, "bandpass", 1.4, 1300); [523, 659, 784, 1047].forEach((f, i) => tone(f, i === 3 ? .5 : .16, .12, .05 + i * .1, "triangle")); },
  // 泡沫槍：噗嚕一聲，連著射不吵
  foam() { noise(.13, .4, 1100, 0, "bandpass", 1.4, 2300); tone(420 + R() * 60, .1, .2, 0, "triangle", 780); },
  glass() { glass(1760, .13); glass(2640, .07, .06); },
  pour() { noise(.28, .3, 900, 0, "lowpass", 1, 380); tone(240, .2, .16, 0, "sine", 520); }, card() { noise(.09, .32, 3600, 0, "bandpass", .8, 1600); noise(.03, .3, 1000, .3); }, tick() { tone(1500, .04, .13, 0, "square"); }, ding() { glass(1180, .15); }, whoosh() { noise(.26, .22, 500, 0, "bandpass", 1.4, 2400); },
  cap() { noise(.05, .55, 1900, 0, "highpass"); tone(900, .07, .16, 0, "triangle", 2600); noise(.4, .13, 5200, .04, "highpass"); }, spray() { noise(1.3, .55, 3800, 0, "bandpass", .6, 900); tone(130, .4, .3, 0, "sine", 48); }, boom() { noise(1.5, 1, 900, 0, "lowpass", 1, 70); tone(310, .45, .33, 0, "triangle", 220); tone(95, .95, .41, 0, "sine", 28); noise(.12, .7, 4200, 0, "highpass"); },
  race() { [392, 392, 392, 587].forEach((f, i) => tone(f, i === 3 ? .5 : .14, .12, i * .17, "square")); }, step() { noise(.035, .3, 2300, 0, "bandpass", 1.5); }, slam() { noise(.3, .75, 480, 0, "lowpass", 1, 90); tone(140, .3, .25, 0, "sine", 46); noise(.18, .8, 1500, 0, "bandpass", .7, 500); tone(430, .2, .49, 0, "triangle", 120); }, win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .3, .11, i * .085, "triangle")); glass(2093, .06, .42); },
  bowl() { tone(330, .2, .3, 0, "sine", 210); noise(.03, .6, 1900); tone(880, .1, .24, 0, "triangle", 700); }, mug() { glass(1480, .17); noise(.02, .4, 3000); }, dish() { glass(2350, .12); noise(.04, .45, 4200, 0, "highpass"); },
  count() { tone(620, .13, .18, 0, "square"); }, go() { tone(1240, .36, .2, 0, "square"); noise(.1, .25, 3000, 0, "highpass"); }, jump() { tone(380, .17, .17, 0, "triangle", 860); }, hop2() { tone(440, .16, .13, 0, "triangle", 1040); }, land() { noise(.08, .4, 1000, 0, "bandpass", 1, 500); tone(330, .08, .16, 0, "triangle", 190); }, crash() { noise(.35, .7, 1500, 0, "lowpass", 1, 200); glass(1300, .12); glass(1750, .1, .05); }, eat() { tone(700 + R() * 260, .1, .17, 0, "triangle", 1250); }, combo(n = 1) { tone(520 * 2 ** (Math.min(n, 14) / 12), .11, .13, 0, "triangle"); },
  hit() { noise(.11, .8, 1900, 0, "bandpass", .7, 900); tone(420, .12, .3, 0, "square", 140); }, shoot() { noise(.09, .34, 2600, 0, "bandpass", 1, 900); tone(820, .1, .2, 0, "triangle", 340); }, swing() { noise(.17, .32, 900, 0, "bandpass", 1.2, 2800); }, throw() { noise(.2, .28, 1550, 0, "bandpass", 1.2, 460); tone(450,.15,.09,0,"triangle",170); }, smash() { noise(.22, .5, 3600, 0, "bandpass", .7, 900); glass(1650, .1); }, ko() { tone(520, .42, .22, 0, "square", 70); noise(.3, .4, 1200, 0, "lowpass", 1, 200); }, coin() { tone(1319, .06, .1, 0, "square"); tone(1760, .16, .1, .055, "square"); }, plate(n = 0) { glass(720 + n * 24, .13); noise(.05, .3, 1400); }, perfect(n = 1) { glass(900 * 2 ** (Math.min(n, 12) / 12), .16); tone(1200 * 2 ** (Math.min(n, 12) / 12), .2, .07, .05, "triangle"); }, squish() { noise(.12, .3, 700, 0, "lowpass", 2, 200); noise(.12, .6, 1700, 0, "bandpass", 2.5, 600); tone(300, .1, .16, 0, "sawtooth", 110); }, meow() { tone(620, .28, .12, 0, "sawtooth", 430); }, spicy() { tone(880, .3, .13, 0, "sawtooth", 220); }, emote() { tone(780, .1, .16, 0, "triangle", 1180); },
};
// 每個聲音的音量倍率：照手機喇叭放得出來的頻率量過，打中要蓋過配樂、按鈕輕輕的就好
const VOL = { brush: 14, splash: 2, settle: 2, ballot: 4, seal: 1.6, goal: 1.5, knockout: 1.8, finish: 1.15, loss: 1.65, bomb: 0.62, foam: 4.5, cheer: 2, glass: 1.1, ghost: 0.8, scream: 1.4, grab: 0.84, boom: 0.62, ko: 1.15, smash: 2.3, spray: 0.99, slam: 1.1, crash: 1.2, hit: 2, snipe: 6.6, cap: 2.6, win: 1.6, clink: 1.1, go: 1.7, rocket: 2.5, scratch: 3.4, race: 1.1, perfect: 1.2, ding: 1.2, mug: 1.1, dish: 1.4, bowl: 2, squish: 9, coin: 2.3, count: 5.3, shake: 2.1, dice: 1.7, join: 2.1, ok: 2.2, gulp: 1.2, plate: 1.3, spicy: 4.2, cup: 9, meow: 5.1, bad: 2.9, land: 9, shoot: 7.5, swing: 7.5, jump: 6.7, hop2: 7.5, eat: 7.5, combo: 9, card: 10, set: 7, throw: 8, emote: 5.8, pour: 3, ahh: 16, whoosh: 13, tick: 12, tap: 12, back: 9, step: 40 };
// 同一種聲音連著響就越來越小聲，十二個人一起開槍才不會吵成一片
const busy = {}, CROWD = new Set("shoot foam hit throw swing step rocket snipe smash ko coin eat land crash boom cap slam bowl knockout squish".split(" "));
const cues = new Set("finish win loss go count ding bad goal knockout seal".split(" "));
let brushAt = -1, bank = 3, stamp = -1, resultAt = -1;
export function sfx(n, ...a) {
  if (muted || !ac || ac.state !== "running" || document.hidden) return;
  const t = ac.currentTime;
  const important = cues.has(n);
  for (let i = slots.length - 1; i >= 0; i--) if (slots[i] <= t) slots.splice(i, 1);
  const result = n === "finish" || n === "loss" || n === "win";
  if (slots.length >= (result ? 12 : important ? 11 : 9)) return;
  const key = n === "relay" ? n + a[0] + !!a[1] : n;
  const prev = recent.get(key);
  if (t >= prev && t - prev < (n === "count" ? .32 : .045)) return;
  let k = 1;
  if (result) {
    if (t >= resultAt && t - resultAt < .35) return;
    resultAt = t;
  }
  // 自己的輕碰獨立保留一聲，散彈同格合併。
  if (n === "brush") {
    if (t >= brushAt && t-brushAt < .075) return;
    brushAt = t;
  }
  if (CROWD.has(n)) {
    // 所有戰鬥聲共用額度，保留收尾提示
    bank = t < stamp ? 3 : Math.min(3, bank + (t - stamp) * 14);
    stamp = t;
    if (bank < 1 || t >= resultAt && t - resultAt < .4) return;
    const q = busy[n] || (busy[n] = [-1, 0]);
    if (t < q[0]) { q[0] = -1; q[1] = 0; }
    if (t - q[0] < .055 && q[0] >= 0) return;
    q[1] = Math.max(0, q[1] - (t - q[0]) * 5) + 1; q[0] = t;
    k = Math.max(.3, 1.12 - q[1] * .12) * (.08 + .92 * (bank / 3) ** 2);
    bank--;
  }
  recent.set(key, t);
  if (important && song) pauseBand(result ? 700 : 300);
  tail = t;
  try { lv = (VOL[n] || 1) * k; S[n]?.(...a); } catch {} lv = 1;
  if (tail > t) slots.push(tail);
}
let tk, ticking; export function startTick(rate) { stopTick(); ticking = rate || 1; if (muted) return; const t0 = Date.now(), f = () => { sfx("tick"); tk = setTimeout(f, Math.max(150, 640 - (Date.now() - t0) * .013 * (rate || 1))); }; f(); }
export function stopTick() { ticking = 0; clearTimeout(tk); tk = null; }
// ── 配樂 ── 也是即時合成。比音效小聲，每桌只由一台播放
let mg, song = null, mt, nt = 0, st = 0, hot = 1, mus = true; try { mus = localStorage.getItem("ht.music") !== "0"; } catch {}
const hz = m => 440 * 2 ** ((m - 69) / 12);
const SONG = {
  menu: { b: 101, v: .106, k: "x.....x.x.......", s: "....x.......x...", h: "..x...x...x...x.", ch: [[48,1],[43,1],[45,0],[41,1]], bs: "x.....x.x.....x.", ld: ["e..g..e...d.c...", "G...d..g....d...", "c.e...a...c.....", "a..c....G......."], ty: "triangle" },
  puzzle: { b: 89, v: .052, k: "x.........x.....", s: "..............x.", h: "..x.......x.....", ch: [[45,0],[40,0],[41,1],[43,1]], bs: "x.......x..x....", ld: ["a.....e...c.....", "G...E.......G...", "a..c....e.......", "d.....G........."], ty: "sine" },
  talk: { b: 68, v: .045, k: "................", s: "................", h: "................", ch: [[41,1],[48,1],[43,1],[45,0]], bs: "x...............", ld: ["a.......c.......", "E...............", "G.........d.....", "c.....a........."], ty: "sine" },
  bill: { b: 82, v: .09, k: "x.......x.......", s: "............x...", h: "......x.......x.", ch: [[48,1],[45,0],[41,1],[48,1]], bs: "x.......x.......", ld: ["g...e..d..c.....", "e.....c..a......", "a..c....e...d...", "c..............."], ty: "triangle" },
  spook: { b: 122, v: .14, k: "x.....x.x.....x.", s: "....x.......x...", h: "x.x.x.x.x.x.x.xx", ch: [[45, 0], [44, 0], [41, 1], [40, 1]], bs: "x..x..x.x..x....", ld: ["a.....G...a.....", "c.....d.c.a.....", "a.G.a.c...a.G...", "e...d...c...G...", "a..a..G.a.c.....", "d..c..a.G.......", "e.d.c.a.G.a.c...", "a.......G......."], ty: "square" },
  fight: { b: 138, v: .15, k: "x...x...x...x.x.", s: "....x.......x..x", h: "..x...x...x...xx", ch: [[45, 0], [45, 0], [41, 1], [43, 1]], bs: "x..x..x.x..x.xx.", ld: ["a..a..c.d.c.a...", "e..e..d.c.d.e...", "c..c..d.e.d.c.a.", "d.d.e.d.c.a.G...", "A..A..g.e.g.A...", "e.e.g.e.d.c.d...", "c.d.e.g.e.d.c.a.", "d.e.d.c.a.G.a..."], ty: "square" },
  party: { b: 116, v: .15, k: "x.....x.x.......", s: "....x.......x...", h: "x.xxx.x.x.xxx.x.", ch: [[48, 1], [45, 0], [41, 1], [43, 1]], bs: "x...x.x.x...x.x.", ld: ["e.g.A.g.e...c...", "d.e.d.c.a.......", "a.c.d.c.a...c...", "d...e.d.G.......", "e.g.A.g.e.g.A...", "g.e.d.c.d.......", "c.d.e.d.c.a.G...", "a.c.d.e.c......."], ty: "triangle" },
};
let hushUntil = 0, pressure = 1;
export function pauseBand(ms) {
  if (!ac || !song) return;
  hushUntil = Math.max(hushUntil, ac.currentTime + ms / 1000);
  mg?.gain.setTargetAtTime(0, ac.currentTime, .028);
}
export function countdown(left) {
  pressure = left > 0 && left <= 10 ? 1 + (11 - left) * .018 : 1;
}
function beat() { clearTimeout(mt); if (!song || muted || !mus) return; if (document.hidden) { nt = 0; return; } mt = setTimeout(beat, 90); if (!ac || ac.state !== "running") { nt = 0; return; } try { if (!mg) { mg = ac.createGain(); mg.gain.value = 0; mg.connect(bus()); } const t = ac.currentTime; mg.gain.setTargetAtTime(t < hushUntil ? 0 : SONG[song].v, t, t < hushUntil ? .028 : .065); if (nt < t) { nt = t; } while (nt < t + .24) { band(SONG[song], st, nt - t, true); nt += 15 / (SONG[song].b * Math.max(hot, pressure)); st++; } } catch {} }
globalThis.document?.addEventListener?.("visibilitychange", () => {
  if (document.hidden) {
    clearTimeout(mt); nt = 0; buzz(0);
    if (jamLoud) loud(jamLoud = false);
    if (out) out.gain.setTargetAtTime(0, ac.currentTime, .008);
  }
  else if (ac && !muted) { unlock(); out.gain.setTargetAtTime(.85, ac.currentTime, .008); beat(); }
});
// 換曲斷開回授，不把上一局的回聲帶到下一局。
function stopEcho() {
  dl?.disconnect();
  dl = null;
}
export function music(n) { if (n === song) return; stopEcho(); song = SONG[n] ? n : null; st = 0; nt = hushUntil = 0; hot = pressure = 1; clearTimeout(mt); if (song) beat(); else if (mg) try { mg.gain.setTargetAtTime(0, ac.currentTime, .12); } catch {} }
// 一個小樂團，敲碗和動作遊戲共用。手機喇叭放不出 300 Hz 以下，低音和大鼓都帶泛音，主旋律最前面
let dl; function voice(f, d, v, w, ty, cut, to, wide = 7) { const t = ac.currentTime + w, l = ac.createBiquadFilter(), g = ac.createGain(); l.type = "lowpass"; l.Q.value = 2; l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(cut * .4, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.setTargetAtTime(v * .55, t + .02, .06); g.gain.setTargetAtTime(.0001, t + d * .8, .03);
  for (const c of wide ? [-wide, wide] : [0]) { const o = ac.createOscillator(); o.type = ty; o.frequency.value = f; o.detune.value = c; o.connect(l); o.start(t); if (c < 0) endSource(o, t + d + .16); else endSource(o, t + d + .16, l, g); } l.connect(g).connect(to); }
// 每八小節換聲部與答句，敲碗保留原譜
function band(s, k, w, backing = false) {
  const phrase = backing ? Math.floor(k / 128) : 0, soft = s === SONG.talk, thin = soft || phrase % 5 === 3;
  const bar = (k >> 4) % 16, rest = k >= 256 && (k >> 7) % 3 === 2, up = bar < 4 ? .8 : bar < 10 ? .95 : 1.12, i = k % 16, S = 15 / s.b, sec = bar < 4 ? 0 : bar < 10 ? 1 : 2, [r, maj] = s.ch[bar % s.ch.length], on = p => p[i] === "x", fill = (bar === 3 || bar === 9 || bar === 15) && i > 11;
  if (!dl) { dl = ac.createDelay(1); const fb = ac.createGain(), wet = ac.createGain(); fb.gain.value = .3; wet.gain.value = .26; dl.connect(fb).connect(dl); dl.connect(wet).connect(mg); } dl.delayTime.value = 3 * S;
  if (on(s.k)) { tone(150, .16, .62, w, "sine", 46, mg); noise(.018, .5, 1600, w, "lowpass", 1, undefined, mg); }
  if (!thin && (on(s.s) || fill)) { const v = fill ? .5 + (i - 12) * .14 : 1; noise(.12, .62 * v, 2100, w, "bandpass", .7, undefined, mg); tone(230, .07, .3 * v, w, "triangle", 130, mg); }
  if (!thin && (sec ? on(s.h) : i % 4 === 2)) noise(i % 4 === 2 ? .06 : .03, .26, 7500, w, "highpass", 1, undefined, mg);
  if (!thin && i === 0 && (bar === 4 || bar === 10)) noise(.9, .42, 4800, w, "highpass", 1, undefined, mg);
  if (on(s.bs)) voice(hz(r + (i === 14 ? 12 : 0)), S * 1.7, .34, w, soft ? "sine" : "sawtooth", 1100, mg, 0);
  if (thin ? i === 4 : i % 8 === 4 || sec && i === 14) for (const q of [12, maj ? 16 : 15, 19]) voice(hz(r + q), S * (thin ? 4 : 1.4), .1, w, thin ? "triangle" : "square", 2600, mg, 0);
  if (!thin && sec === 2 && i % 2) voice(hz(r + 24 + [0, maj ? 4 : 3, 7, 12][(i >> 1) % 4]), S * .9, .075, w, "triangle", 5000, mg, 0);
  const L = s.ld[bar % s.ld.length], answer = phrase % 7;
  const n = NOTE[L[i]] && (answer === 2 || answer === 5 ? r + (answer === 2 ? 24 : 12) + [0, maj ? 4 : 3, 7, 12][(bar + (i >> 1)) % 4] : NOTE[L[i]]); if (!n || rest) return; let len = 1; while (i + len < 16 && len < 6 && L[i + len] === ".") len++;
  const sq = s.ty === "square"; voice(hz(n), S * Math.max(1.5, len * .8), (sq ? .2 : .32) * up, w, backing ? (phrase % 4 === 1 ? "triangle" : s.ty) : sq ? "square" : "sawtooth", 2600 * up, mg); voice(hz(n), S * 1.2, .13, w, "triangle", 4000, dl, 0); if (sec && !thin) voice(hz(n + 12), S * 1.2, .09 * up, w, "triangle", 6000, mg, 0); }
// 敲碗用的整首歌：clock() 回傳歌播到第幾秒。喇叭會慢半拍，照瀏覽器說的延遲提早送出去
export function jam(s, bars, clock) {
  let k = 0, off = false, id; const S = 15 / s.b, f = () => { if (off) return; id = setTimeout(f, 60); const L = !muted && mus && !document.hidden; if (L !== jamLoud) loud(jamLoud = L); if (!ac || ac.state !== "running" || document.hidden || muted || !mus) return; try { if (!mg) { mg = ac.createGain(); mg.gain.value = 0; mg.connect(bus()); } mg.gain.setTargetAtTime(.34, ac.currentTime, .05); const now = clock() + (ac.outputLatency || ac.baseLatency || 0); while (k < bars * 16 + 1 && k * S < now + .26) { const w = k * S - now; if (w > -.01) { if (k < bars * 16) band(s, k, Math.max(0, w)); else { tone(hz(s.ch[0][0]), .9, .5, Math.max(0, w), "triangle", undefined, mg); noise(.5, .5, 5200, Math.max(0, w), "highpass", 1, undefined, mg); } } k++; } } catch {} }; f();
  return () => { off = true; clearTimeout(id); stopEcho(); if (jamLoud) loud(jamLoud = false); try { mg?.gain.setTargetAtTime(0, ac.currentTime, .1); } catch {} };
}
export const heat = v => { hot = v ? 1.14 : 1; };
// 主持人講話時配樂退後一點
let mb, low = false; const bus = () => { if (!mb) { mb = ac.createGain(); mb.gain.value = low ? .3 : 1; mb.connect(out); } return mb; };
export function duck(v) { low = v; try { mb?.gain.setTargetAtTime(v ? .3 : 1, ac.currentTime, v ? .06 : .35); } catch {} }
export const hasMusic = () => mus;
export function setMusic(v) { mus = v; try { localStorage.setItem("ht.music", v ? "1" : "0"); } catch {} if (v && song) beat(); if (!v && mg) try { mg.gain.setTargetAtTime(0, ac.currentTime, .08); } catch {} }
// 單拍是操作或撞擊，雙拍是提醒，長尾留給出局
const pulses = {
  relayroach:[14,22,18], relaycatch:12, relaystack:24, relayrun:[10,20,14],
  relaytray:32, relayorder:16, relayrush:[14,18,14], relaybang:[10,32,10],
  tap: 10, hit: 28, call: [18, 46, 26], result: [30, 44, 62], burst: [52, 45, 105] };
export function pulse(p) {
  if (Array.isArray(p)) return pulses[p[p.length - 1] >= 120 ? "burst" : p[p.length - 1] >= 55 ? "result" : "call"];
  if (typeof p === "string") return pulses[p];
  return !p ? 0 : p <= 16 ? pulses.tap : p <= 45 ? pulses.hit : p < 100 ? pulses.result : pulses.burst;
}
let pulseEnd = 0;
export function buzz(p) {
  try {
    if (!navigator.vibrate || (p && document.hidden)) return;
    const v = pulse(p), now = performance.now();
    if (v && now < pulseEnd && v !== pulses.burst) return;
    if (v && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    navigator.vibrate(v);
    pulseEnd = v ? now + (Array.isArray(v) ? v[0] + v[1] + v[2] : v) : 0;
  } catch {}
}
