// 敲碗的譜：每份都敲得到、三個位置都用得到、越後面越密，同一個種子永遠一樣
import { readFileSync } from "node:fs";
import { chart, BARS, PERFECT, GOOD, GAP, LIMIT, LEAD, CAP, best, TUNES } from "../shared/bang.js";
let bad = 0; const ok = (v, t) => { if (!v) { bad++; console.log("不對", t); } }, seen = new Set(); let lo = 9e9, hi = 0;
for (const T of TUNES) { ok(T.ld.length === 8 && T.ld.every(l => l.length === 16), T.n + " 旋律長度"); for (const k of ["k", "s", "h", "bs"]) ok(T[k].length === 16, T.n + k); }
for (let s = 0; s < 600; s++) {
  const c = chart(s * 7919), N = c.notes, used = [0, 0, 0]; seen.add(c.tune.n); ok(JSON.stringify(c) === JSON.stringify(chart(s * 7919)), "種子一樣譜不一樣");
  N.forEach((n, i) => { ok(!n.two,"不可雙敲"); used[n.l]++; ok(n.l >= 0 && n.l < 3, "位置"); const p = N[i - 1]; if (p) { ok(n.t >= p.t, "順序"); if (n.two) ok(n.t === p.t && n.l !== p.l, "雙敲要兩個位置"); else ok(n.t - p.t >= GAP[2] - 1e-6, "太密"); } });
  ok(Math.min(...used) > N.length * .12, "有一個碗幾乎沒敲到 " + used); let run = 0; N.forEach((n, i) => { run = i && N[i - 1].l === n.l ? run + 1 : 0; ok(run < 5, "同一個碗連太多"); });
  const A = N.filter(n => n.t < c.roll / 4).length, Z = N.filter(n => n.t >= c.roll * .75).length; ok(Z > A, `後面沒有比較密 ${A} ${Z}`); ok((c.end + LEAD + 2) * 1000 < LIMIT, "時限太短"); const b = best(c); ok(b===2*N.length && c.end+LEAD<=22,"滿分和時限"); lo = Math.min(lo, b); hi = Math.max(hi, b); ok(b + 60 < CAP, "超過上限");
}
// 用畫面的投影，確認判定窗內的三軌盤子都碰得到圈。
const src = readFileSync(new URL("../js/bangview.js", import.meta.url), "utf8");
const project = Function("GOOD", "AHEAD", "lerp", "W", "H", src.slice(src.indexOf("  const lay ="), src.indexOf("  const X =")) + "const G = lay(W,H); return { G, at };");
for (const [W,H] of [[360,640],[375,553],[390,760],[844,390]]) {
  const ahead = Number(src.match(/AHEAD = ([.0-9]+)/)[1]);
  const { G, at } = project(GOOD, ahead, (a,b,t) => a+(b-a)*t, W,H);
  for (const dt of [-GOOD, 0, GOOD]) {
    const [y, s] = at(dt / ahead);
    const dx = G.w * (1 - s), dy = y - 3 * s - G.y1;
    ok(Math.hypot(dx / ((50 + 46*s)*G.k), dy / ((35 + 34*s)*G.k)) <= 1, W + " 盤子沒碰圈 " + dt);
  }
}
// 三軌在圈內晚一點敲都要得分，不能拿軌道編號當秒數。
{
  const noop=()=>{},keys={};
  let now=0;
  const env={chart,LEAD,BARS,PERFECT,GOOD,performance:{now:()=>now},
    clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),lerp:a=>a,sfx:noop,buzz:noop,
    addEventListener:(k,f)=>keys[k]=f,removeEventListener:noop};
  const bang=Function(...Object.keys(env),src.replace(/^import .*$/gm,"").replace("export function bang","function bang").replace("const o = fx.off(),","return; const o = fx.off(),")+"\nreturn bang")(...Object.values(env));
  for(const delay of [.04,.12,.16]) {
    const g=bang({seed:2,me:"a",g:{seed:2,ph:"play",v:{}},c:{local:true},live:()=>true,dj:()=>false,
      on:noop,sess:{send:noop},fx:{},finish:noop});
    const start=now;
    g.step(null,.016,375,553);
    let n=0;
    for(const note of chart(2).notes){
      now=start+(LEAD+note.t+delay)*1000;
      g.step(null,.016,375,553);
      keys.keydown({code:["KeyA","KeyS","KeyD"][note.l]});
      n+=delay>GOOD?-1:delay<=PERFECT?2:1;
      ok(g.score()===n,"第 "+note.l+" 軌晚 "+delay+" 秒");
    }
    g.end();
  }
}
ok(seen.size === TUNES.length, "有歌抽不到"); console.log(`敲碗 三首歌 全完美 ${lo} 到 ${hi} 分，音符 ${chart(1).notes.length} 個左右`, bad ? `\n${bad} 個問題` : "，通過"); process.exit(bad ? 1 : 0);
