// 手忙腳亂：每一關都要過得了、時間夠、不會提早看到答案、跳時間也不會壞
import assert from "node:assert/strict";
import { newRush, tick, press, drag, lift, cur, live, flyAt, needle, cupAt, cell, tagAt, N, KINDS, INTRO, RUSH_LIMIT, RUSH_MAX } from "../shared/rush.js";
// 照真人的節奏玩：看到口令以後過 lag 秒才動手，拖曳每秒 900 單位，連點每秒 7 下
function play(seed, lag, fps = 60, miss = false) {
  const w = newRush(seed), D = 1 / fps; let t = 0, st = null, k = -1, tap = 0;
  while (!w.over) {
    t += D; tick(w, t); if (w.over) break; const q = cur(w); if (q.i !== k) { k = q.i; st = null; tap = 0; }
    if (miss || !live(w) || t - q.at < lag) continue; const a = t - q.at;
    switch (q.k) {
      case "freeze": break;
      case "open": case "swipe": { if (!st) { st = [0, 40]; press(w, ...st); break; } const g = q.k === "open" ? 0 : q.rev ? (q.dir + 2) % 4 : q.dir, v = 900 * D; st = [st[0] + [0, v, 0, -v][g], st[1] + [-v, 0, v, 0][g]]; drag(w, ...st); break; }
      case "pour": if (!st) { st = 1; press(w, 0, 0); } else if (q.p >= (q.lo + q.hi) / 2) lift(w); break;
      case "fly": if (a > lag + .25) press(w, ...flyAt(q, a)); break;
      case "price": if (a > lag + .45) press(w, ...tagAt(q, q.want)); break;
      case "fan": if (t > tap) { tap = t + 1 / 7; press(w, 0, 0); } break;
      case "catch": { const c = cupAt(q, a), X = c[2] ? c[0] : 0; st ??= 0; st += Math.max(-900 * D, Math.min(900 * D, X - st)); press(w, st, 100); break; }
      case "count": if (t > tap) { tap = t + .3; press(w, ...q.xy[q.p]); } break;
      case "wipe": { st ??= [a, 0]; if (!w.down) press(w, 0, 0); else { const X = Math.sin((a - st[0]) * 11) * 95; drag(w, X, 0); } break; }
      case "odd": if (a > lag + .6) press(w, ...cell(q, q.want)); break;
      case "stop": if (Math.abs(needle(q, a) - q.c) < q.w * .6) press(w, 0, 0); break;
    }
  }
  return w;
}
const fail = {}, n = 400, S = [];
for (let s = 0; s < n; s++) {
  const w = newRush(s * 7919), K = w.T.map(q => q.k); assert.equal(K.length, N); assert.equal(new Set(K.slice(0, KINDS.length)).size, KINDS.length); assert.equal(new Set(K.slice(-3)).size, 3); K.forEach((k, i) => assert.notEqual(k, K[i - 1]));
  assert(w.len * 1000 < RUSH_LIMIT - 9000, "太長 " + w.len); for (const q of w.T) { if (q.k === "count") assert.equal(q.xy.length, q.c); if (q.k === "price") assert.equal(new Set(q.n).size, q.n.length); }
  for (const q of play(s * 7919, .35).T) if (!q.ok) fail[q.k + (q.i >= 12 ? "尾" : "")] = (fail[q.k + (q.i >= 12 ? "尾" : "")] || 0) + 1;
  const z = play(s * 7919, .35); assert(z.score <= RUSH_MAX); S.push(z.score);
  const lazy = play(s * 7919, 0, 60, true); assert.deepEqual(lazy.T.filter(q => q.ok).map(q => q.k).filter(k => k !== "freeze"), [], "沒動手也過關");
}
console.log("反應 0.35 秒的人過不了的關（四百局）", fail, "平均", S.reduce((a, b) => a + b) / n | 0);
for (const k in fail) assert(fail[k] / n < .06, k + " 太難 " + fail[k]);
// 同一套動作，30 格和 120 格的手機分數要差不多
let gap = 0; for (let s = 0; s < 60; s++) gap = Math.max(gap, Math.abs(play(s, .35, 30).score - play(s, .35, 120).score)); console.log("30 格和 120 格最多差", gap); assert(gap <= 45);
// 手機睡著二十秒再醒來：跳到對的關，中間算沒過
{ const w = newRush(5); tick(w, 3); tick(w, 23); const q = cur(w); assert(w.t >= q.at - INTRO - .6 && w.t <= q.at + q.len + .6); tick(w, 500); assert(w.over); press(w, 0, 0); drag(w, 5, 5); lift(w); }
// 出題的時候（口令還在畫面中間）按下去不算
{ for (let s = 0; s < 50; s++) { const w = newRush(s); tick(w, w.T[0].at - .1); press(w, 0, 0); assert.equal(w.T[0].ok, null); } }
console.log("手忙腳亂 PASS", newRush(1).len.toFixed(0) + " 秒");
