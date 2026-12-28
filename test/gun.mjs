// 瓶蓋槍戰：每種玩法、隊數、地圖自己對打，看公不公平、會不會太長或打到沒完。用法：node test/gun.mjs [每組場數] [玩法] [隊數]
import * as G from "../shared/gun.js";
import assert from "node:assert/strict";

// 在同一顆子彈通過時，分別改變對手的回溯與現位。
function damage(g, then, now) {
  const w = G.newGun([{ id: "a", tm: 0 }, { id: "b", tm: 1 }], { rnd: () => .5 });
  const s = g === 9 ? G.lob(500, 150, 0, 250) : G.volley(g, 716, 150, 0).find(q => !q.vy);
  if (s.T) s.t = s.T - .001;
  w.shots.push({ ...s, i: 1, o: "a", lag: .2 });
  Object.assign(w.b.b, { x: 750, y: 150 + now, safe: 0, hs: [[0, 750, 150 + then]] });
  G.step(w, .003);
  return G.HP - w.b.b.hp;
}
assert.equal(damage(0, 40, 78), 0, "已經離開彈道");
assert.equal(damage(0, 45, 20), 0, "回溯位置沒碰到");
assert.equal(damage(0, 40, 52), 10, "回溯命中，現位仍在容許範圍內");
assert.equal(damage(0, 40, 53.1), 0, "超過兩者半徑和加十");
assert.equal(damage(1, 41, 41), 0, "散彈擦過");
assert.equal(damage(1, 39, 39), 10);
assert.equal(damage(2, 38, 38), 0, "竹籤擦過");
assert.equal(damage(2, 36, 36), 34);
assert.equal(damage(9, 100, 113), 0, "已經離開手榴彈警示圈");
assert.equal(damage(9, 113, 100), 0, "回溯位置在警示圈外");
assert.ok(damage(9, 100, 111) > 0);
const N = +process.argv[2] || 24, ONLY = +(process.argv[3] ?? -1), TEAMS = +(process.argv[4] ?? -1), rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; let bad = 0, seed = 1 + ONLY * 1e5;
const bot = (w, id) => G.bot(w, id, 1 / 30);
for (const [md, n, size] of [[0, 2, 2], [0, 2, 5], [0, 3, 2], [0, 3, 4], [0, 0, 4], [1, 2, 2], [1, 2, 4], [1, 3, 2], [2, 2, 2], [2, 2, 4], [2, 3, 2], [2, 2, 6]].filter(m => (ONLY < 0 || m[0] === ONLY) && (TEAMS < 0 || m[1] === TEAMS))) for (const map of [0, 1, 2]) {
  const win = Array(n || size).fill(0); let T = 0, K = 0, tie = 0, sc = 0, gap = 0, uses = {}, last = 0;
  for (let i = 0; i < N; i++) {
    const L = Array.from({ length: n ? n * size : size }, (_, k) => ({ id: "p" + k, f: "shrimp", tm: k % (n || 1) })), w = G.newGun(L, { md, n, map, rnd: rng(seed++) }); let t = 0;
    while (!G.done(w) && t < 240) { for (const id in w.b) bot(w, id); G.step(w, 1 / 30); t += 1 / 30; for (const v of w.ev) if (v[0] === "ko") uses[v[4]] = (uses[v[4]] || 0) + 1; const s = G.snap(w); if (s.b.some(b => b.includes(null) || b.some(Number.isNaN))) { bad++; console.log("快照有空值"); } }
    const r = G.result(w), S = r.sc.map((v, i) => v * 1e3 + r.kt[i]), hi = Math.max(...S), W = S.filter(v => v === hi).length; if (W > 1) tie++; else win[S.indexOf(hi)]++; T += t; K += r.kt.reduce((a, b) => a + b, 0); sc += Math.max(...r.sc); gap += Math.max(...r.sc) - Math.min(...r.sc); if (w.left <= 0) last++;
  }
  const f = win.map(v => Math.round(v / N * 100)); console.log(G.MODES[md].n, n ? `${n} 隊各 ${size} 人` : `各打各的 ${size} 人`, "地圖", map, "平均", Math.round(T / N), "秒，每分鐘放倒", (K / T * 60).toFixed(1), "贏的比例", f.join("/"), "平手", tie, "打到時間到", last, "最高分", (sc / N).toFixed(1), "分差", (gap / N).toFixed(1), "槍", Object.entries(uses).map(([k, v]) => k + ":" + Math.round(v / Math.max(1, K) * 100) + "%").join(" ")); if (N >= 40 && n && Math.max(...f) > (n === 2 ? 70 : 55)) bad++;
}
console.log(bad ? `有 ${bad} 項不對` : "槍戰正常"); process.exit(bad ? 1 : 0);
