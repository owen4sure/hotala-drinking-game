// 敲碗的譜：每份都敲得到、三個位置都用得到、越後面越密，同一個種子永遠一樣
import { chart, GAP, LIMIT, LEAD, CAP, best, TUNES } from "../shared/bang.js";
let bad = 0; const ok = (v, t) => { if (!v) { bad++; console.log("不對", t); } }, seen = new Set(); let lo = 9e9, hi = 0;
for (const T of TUNES) { ok(T.ld.length === 8 && T.ld.every(l => l.length === 16), T.n + " 旋律長度"); for (const k of ["k", "s", "h", "bs"]) ok(T[k].length === 16, T.n + k); }
for (let s = 0; s < 600; s++) {
  const c = chart(s * 7919), N = c.notes, used = [0, 0, 0]; seen.add(c.tune.n); ok(JSON.stringify(c) === JSON.stringify(chart(s * 7919)), "種子一樣譜不一樣");
  N.forEach((n, i) => { used[n.l]++; ok(n.l >= 0 && n.l < 3, "位置"); const p = N[i - 1]; if (p) { ok(n.t >= p.t, "順序"); if (n.two) ok(n.t === p.t && n.l !== p.l, "雙敲要兩個位置"); else ok(n.t - p.t >= GAP[2] - 1e-6, "太密"); } });
  ok(Math.min(...used) > N.length * .12, "有一個碗幾乎沒敲到 " + used); let run = 0; N.forEach((n, i) => { run = i && N[i - 1].l === n.l ? run + 1 : 0; ok(run < 5, "同一個碗連太多"); });
  const A = N.filter(n => n.t < c.roll / 4).length, Z = N.filter(n => n.t >= c.roll * .75).length; ok(Z > A, `後面沒有比較密 ${A} ${Z}`); ok((c.end + LEAD + 2) * 1000 < LIMIT, "時限太短"); const b = best(c); lo = Math.min(lo, b); hi = Math.max(hi, b); ok(b + 60 < CAP, "超過上限");
}
ok(seen.size === TUNES.length, "有歌抽不到"); console.log(`敲碗 三首歌 全完美 ${lo} 到 ${hi} 分，音符 ${chart(1).notes.length} 個左右`, bad ? `\n${bad} 個問題` : "，通過"); process.exit(bad ? 1 : 0);
