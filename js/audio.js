// 所有聲音都是即時合成的，沒有音檔
import { NOTE } from "../shared/bang.js";
let ac, out, muted = false; try { muted = localStorage.getItem("ht.mute") === "1"; } catch {}
export const isMuted = () => muted;
export function setMuted(v) { muted = v; try { localStorage.setItem("ht.mute", v ? "1" : "0"); } catch {} if (v) stopTick(); }
export function unlock() { if (ac) { if (ac.state !== "running") ac.resume(); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; out = ac.createGain(); out.gain.value = .85; out.connect(c).connect(ac.destination); } catch {} }
["pointerdown", "touchend", "click", "keydown"].forEach(e => addEventListener(e, unlock, { passive: true }));
const R = Math.random;
function tone(f, d = .1, v = .15, w = 0, ty = "sine", f2, to = out) { const t = ac.currentTime + w, o = ac.createOscillator(), g = ac.createGain(); o.type = ty; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(to); o.start(t); o.stop(t + d + .02); }
let nb; function noise(d, v, f, w = 0, ty = "lowpass", q = 1, f2, to = out) { if (!nb) { nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const x = nb.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = R() * 2 - 1; } const t = ac.currentTime + w, s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; l.type = ty; l.Q.value = q; l.frequency.setValueAtTime(f, t); if (f2) l.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(l).connect(g).connect(to); s.start(t, R()); s.stop(t + d + .02); }
const glass = (f, v, w = 0) => { tone(f, .75, v, w); tone(f * 2.76, .5, v * .5, w); tone(f * 5.4, .22, v * .28, w); noise(.02, v * .6, 6000, w, "highpass"); };
const S = {
  tap() { noise(.03, .22, 2400); tone(520, .05, .07, 0, "triangle", 380); }, back() { tone(420, .07, .07, 0, "triangle", 260); }, ok() { tone(660, .09, .12, 0, "triangle"); tone(990, .16, .12, .07, "triangle"); },
  bad() { tone(196, .22, .13, 0, "square", 130); }, join() { [523, 659, 784].forEach((f, i) => tone(f, .16, .1, i * .07, "triangle")); }, set() { noise(.05, .34, 900); glass(1500 + R() * 300, .035); },
  clink() { glass(2100, .13); glass(2540, .1, .05); glass(1890, .07, .11); }, gulp() { [0, .17, .34].forEach((w, i) => tone(210 - i * 18, .11, .26, w, "sine", 105)); }, pour() { noise(.7, .13, 700, 0, "bandpass", 3, 2100); }, ahh() { noise(.5, .1, 1500, 0, "bandpass", 2, 600); },
  dice() { for (let i = 0; i < 12; i++) { const w = i * .065 + R() * .05, k = 1 - i / 15; noise(.035, .55 * k, 3400 + R() * 2200, w, "bandpass", 2); tone(1700 + R() * 1200, .06, .06 * k, w); } }, shake() { for (let i = 0; i < 13; i++) noise(.04, .4, 1500 + R() * 1200, i * .06, "bandpass", 1.6); }, cup() { noise(.09, .4, 520); },
  snipe() { noise(.05, .6, 3200, 0, "highpass"); noise(.22, .34, 1300, .02, "bandpass", .9, 260); tone(1100, .12, .16, 0, "sawtooth", 160); }, rocket() { noise(.34, .4, 700, 0, "bandpass", 1.1, 3000); tone(180, .22, .3, 0, "sine", 70); }, foam() { noise(.07, .12, 4200, 0, "bandpass", .8, 2200); },
  scratch() { noise(.3, .6, 3400, 0, "bandpass", 3, 420); tone(760, .26, .13, 0, "sawtooth", 80); },
  card() { noise(.09, .32, 3600, 0, "bandpass", .8, 1600); noise(.03, .3, 1000, .3); }, tick() { tone(1500, .025, .08, 0, "square"); }, ding() { glass(1180, .15); }, whoosh() { noise(.26, .22, 500, 0, "bandpass", 1.4, 2400); },
  cap() { noise(.05, .55, 1900, 0, "highpass"); tone(900, .07, .16, 0, "triangle", 2600); noise(.4, .13, 5200, .04, "highpass"); }, spray() { noise(1.3, .55, 3800, 0, "bandpass", .6, 900); tone(130, .4, .3, 0, "sine", 48); }, boom() { noise(1.5, 1, 900, 0, "lowpass", 1, 70); tone(95, .95, .75, 0, "sine", 28); noise(.12, .7, 4200, 0, "highpass"); },
  race() { [392, 392, 392, 587].forEach((f, i) => tone(f, i === 3 ? .5 : .14, .12, i * .17, "square")); }, step() { noise(.025, .1, 2300, 0, "bandpass", 3); }, slam() { noise(.3, .75, 480, 0, "lowpass", 1, 90); tone(140, .3, .5, 0, "sine", 46); }, win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .3, .11, i * .085, "triangle")); glass(2093, .06, .42); },
  bowl() { tone(330, .2, .3, 0, "sine", 210); noise(.03, .6, 1900); tone(880, .1, .24, 0, "triangle", 700); }, mug() { glass(1480, .17); noise(.02, .4, 3000); }, dish() { glass(2350, .12); noise(.04, .45, 4200, 0, "highpass"); },
  count() { tone(620, .13, .18, 0, "square"); }, go() { tone(1240, .36, .2, 0, "square"); noise(.1, .25, 3000, 0, "highpass"); }, jump() { tone(300, .15, .13, 0, "triangle", 720); }, hop2() { tone(440, .16, .13, 0, "triangle", 1040); }, land() { noise(.06, .3, 600); }, crash() { noise(.35, .7, 1500, 0, "lowpass", 1, 200); glass(1300, .12); glass(1750, .1, .05); }, eat() { tone(700 + R() * 260, .07, .11, 0, "triangle", 1250); }, combo(n = 1) { tone(520 * 2 ** (Math.min(n, 14) / 12), .11, .13, 0, "triangle"); },
  hit() { noise(.09, .5, 1800, 0, "bandpass", .8); tone(230, .09, .26, 0, "square", 90); }, shoot() { noise(.07, .2, 2600, 0, "bandpass", 1.2, 900); tone(760, .08, .09, 0, "triangle", 300); }, swing() { noise(.17, .32, 900, 0, "bandpass", 1.2, 2800); }, throw() { noise(.2, .18, 600, 0, "bandpass", 1.4, 1500); }, smash() { noise(.22, .5, 3600, 0, "bandpass", .7, 900); glass(1650, .1); }, ko() { tone(520, .42, .22, 0, "square", 70); noise(.3, .4, 1200, 0, "lowpass", 1, 200); }, coin() { tone(1319, .06, .1, 0, "square"); tone(1760, .16, .1, .055, "square"); }, plate(n = 0) { glass(720 + n * 24, .13); noise(.05, .3, 1400); }, perfect(n = 1) { glass(900 * 2 ** (Math.min(n, 12) / 12), .16); tone(1200 * 2 ** (Math.min(n, 12) / 12), .2, .07, .05, "triangle"); }, squish() { noise(.12, .5, 700, 0, "lowpass", 2, 200); tone(170, .1, .2, 0, "sawtooth", 60); }, meow() { tone(620, .28, .12, 0, "sawtooth", 430); }, spicy() { tone(880, .3, .13, 0, "sawtooth", 220); }, emote() { tone(780, .07, .12, 0, "triangle", 1180); },
};
export function sfx(n, ...a) { if (muted || !ac || ac.state !== "running" || document.hidden) return; try { S[n]?.(...a); } catch {} }
let tk; export function startTick(rate) { stopTick(); const t0 = Date.now(), f = () => { sfx("tick"); tk = setTimeout(f, Math.max(150, 640 - (Date.now() - t0) * .013 * (rate || 1))); }; f(); }
export function stopTick() { clearTimeout(tk); tk = null; }
// ── 配樂 ── 也是即時合成。比音效小聲，只在動作遊戲時響
let mg, song = null, mt, nt = 0, st = 0, hot = 1, mus = true; try { mus = localStorage.getItem("ht.music") !== "0"; } catch {}
const hz = m => 440 * 2 ** ((m - 69) / 12);
const SONG = {
  fight: { b: 138, v: .15, k: "x...x...x...x.x.", s: "....x.......x..x", h: "..x...x...x...xx", ch: [[45, 0], [45, 0], [41, 1], [43, 1]], bs: "x..x..x.x..x.xx.", ld: ["a..a..c.d.c.a...", "e..e..d.c.d.e...", "c..c..d.e.d.c.a.", "d.d.e.d.c.a.G...", "A..A..g.e.g.A...", "e.e.g.e.d.c.d...", "c.d.e.g.e.d.c.a.", "d.e.d.c.a.G.a..."], ty: "square" },
  party: { b: 116, v: .15, k: "x.....x.x.......", s: "....x.......x...", h: "x.xxx.x.x.xxx.x.", ch: [[48, 1], [45, 0], [41, 1], [43, 1]], bs: "x...x.x.x...x.x.", ld: ["e.g.A.g.e...c...", "d.e.d.c.a.......", "a.c.d.c.a...c...", "d...e.d.G.......", "e.g.A.g.e.g.A...", "g.e.d.c.d.......", "c.d.e.d.c.a.G...", "a.c.d.e.c......."], ty: "triangle" },
};
function beat() { clearTimeout(mt); if (!song) return; mt = setTimeout(beat, 90); if (!ac || ac.state !== "running" || document.hidden || muted || !mus) { nt = 0; return; } try { if (!mg) { mg = ac.createGain(); mg.connect(out); } const t = ac.currentTime; mg.gain.setTargetAtTime(SONG[song].v, t, .2); if (nt < t) { nt = t + .06; } while (nt < t + .24) { band(SONG[song], st, nt - t); nt += 15 / (SONG[song].b * hot); st++; } } catch {} }
export function music(n) { if (n === song) return; song = SONG[n] ? n : null; st = 0; nt = 0; hot = 1; clearTimeout(mt); if (song) beat(); else if (mg) try { mg.gain.setTargetAtTime(0, ac.currentTime, .12); } catch {} }
// 一個小樂團，敲碗和動作遊戲共用。手機喇叭放不出 300 Hz 以下，低音和大鼓都帶泛音，主旋律最前面
let dl; function voice(f, d, v, w, ty, cut, to, wide = 7) { const t = ac.currentTime + w, l = ac.createBiquadFilter(), g = ac.createGain(); l.type = "lowpass"; l.Q.value = 2; l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(cut * .4, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.setTargetAtTime(v * .55, t + .02, .06); g.gain.setTargetAtTime(.0001, t + d * .8, .03);
  for (const c of wide ? [-wide, wide] : [0]) { const o = ac.createOscillator(); o.type = ty; o.frequency.value = f; o.detune.value = c; o.connect(l); o.start(t); o.stop(t + d + .16); } l.connect(g).connect(to); }
function band(s, k, w) { const bar = (k >> 4) % 16, rest = k >= 256 && (k >> 7) % 3 === 2, up = bar < 4 ? .8 : bar < 10 ? .95 : 1.12, i = k % 16, S = 15 / s.b, sec = bar < 4 ? 0 : bar < 10 ? 1 : 2, [r, maj] = s.ch[bar % s.ch.length], on = p => p[i] === "x", fill = (bar === 3 || bar === 9 || bar === 15) && i > 11;
  if (!dl) { dl = ac.createDelay(1); const fb = ac.createGain(), wet = ac.createGain(); fb.gain.value = .3; wet.gain.value = .26; dl.connect(fb).connect(dl); dl.connect(wet).connect(mg); } dl.delayTime.value = 3 * S;
  if (on(s.k)) { tone(150, .16, .62, w, "sine", 46, mg); noise(.018, .5, 1600, w, "lowpass", 1, undefined, mg); }
  if (on(s.s) || fill) { const v = fill ? .5 + (i - 12) * .14 : 1; noise(.12, .62 * v, 2100, w, "bandpass", .7, undefined, mg); tone(230, .07, .3 * v, w, "triangle", 130, mg); }
  if (sec ? on(s.h) : i % 4 === 2) noise(i % 4 === 2 ? .06 : .03, .26, 7500, w, "highpass", 1, undefined, mg);
  if (i === 0 && (bar === 4 || bar === 10)) noise(.9, .42, 4800, w, "highpass", 1, undefined, mg);
  if (on(s.bs)) voice(hz(r + (i === 14 ? 12 : 0)), S * 1.7, .34, w, "sawtooth", 1100, mg, 0);
  if (i % 8 === 4 || sec && i === 14) for (const q of [12, maj ? 16 : 15, 19]) voice(hz(r + q), S * 1.4, .1, w, "square", 2600, mg, 0);
  if (sec === 2 && i % 2) voice(hz(r + 24 + [0, maj ? 4 : 3, 7, 12][(i >> 1) % 4]), S * .9, .075, w, "triangle", 5000, mg, 0);
  const L = s.ld[bar % 8], n = NOTE[L[i]]; if (!n || rest) return; let len = 1; while (i + len < 16 && len < 6 && L[i + len] === ".") len++;
  const sq = s.ty === "square"; voice(hz(n), S * Math.max(1.5, len * .8), (sq ? .2 : .32) * up, w, sq ? "square" : "sawtooth", 2600 * up, mg); voice(hz(n), S * 1.2, .13, w, "triangle", 4000, dl, 0); if (sec) voice(hz(n + 12), S * 1.2, .09 * up, w, "triangle", 6000, mg, 0); }
// 敲碗用的整首歌：clock() 回傳歌播到第幾秒。喇叭會慢半拍，照瀏覽器說的延遲提早送出去
export function jam(s, bars, clock) {
  let k = 0, off = false, id; const S = 15 / s.b, f = () => { if (off) return; id = setTimeout(f, 60); if (!ac || ac.state !== "running" || document.hidden || muted || !mus) return; try { if (!mg) { mg = ac.createGain(); mg.connect(out); } mg.gain.setTargetAtTime(.34, ac.currentTime, .05); const now = clock() + (ac.outputLatency || ac.baseLatency || 0); while (k < bars * 16 + 1 && k * S < now + .26) { const w = k * S - now; if (w > -.01) { if (k < bars * 16) band(s, k, Math.max(0, w)); else { tone(hz(s.ch[0][0]), .9, .5, Math.max(0, w), "triangle", undefined, mg); noise(.5, .5, 5200, Math.max(0, w), "highpass", 1, undefined, mg); } } k++; } } catch {} }; f();
  return () => { off = true; clearTimeout(id); try { mg?.gain.setTargetAtTime(0, ac.currentTime, .1); } catch {} };
}
export const heat = v => { hot = v ? 1.14 : 1; };
export const hasMusic = () => mus;
export function setMusic(v) { mus = v; try { localStorage.setItem("ht.music", v ? "1" : "0"); } catch {} if (!v && mg) try { mg.gain.setTargetAtTime(0, ac.currentTime, .08); } catch {} }
export const buzz = p => { try { navigator.vibrate?.(p); } catch {} };
