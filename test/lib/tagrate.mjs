// 勝率：不畫畫面，走真的桌子、裁判迴圈和結算。kinds 是每個人的打法 good / mash / idle / soso
import { open, time, brain, TG } from "./tagsim.mjs";
import { Live } from "../../shared/live.js";
export function match(kinds, seed, team = false) {
  const { T, R } = open(kinds.length, team, seed), g = T.S.g, style = Object.fromEntries(T.ids.map((id, i) => [id, kinds[i]]));
  const L = new Live(T, () => {}, () => {}); L.schedule = () => {}; L.sync(); time.now = g.due; T.pump(); L.sync();
  const w = L.w, hist = [], st = Object.fromEntries(T.ids.map(id => [id, { t: R() * 100, n: 0, side: R() < .5 ? 1 : -1 }]));
  for (let i = 0; i < 1600 && L.w; i++) {
    const ids = Object.keys(w.b), all = f => Object.fromEntries(ids.map(id => [id, f(w.b[id])]));
    hist.push({ pos: all(b => [b.x, b.y]), tm: all(b => b.tm), safe: all(b => b.safe), down: all(b => b.down), hot: w.bombs[0]?.id, blocked: w.bombs[0]?.blocked || [] });
    if (hist.length > 7) hist.shift(); // 看到到手動約兩百毫秒
    for (const id of ids) {
      const s = st[id], k = style[id]; if (k === "idle" || (s.t -= 1000 / 30) > 0) continue;
      s.t = k === "mash" ? 250 + R() * 250 : k === "soso" ? 250 + R() * 150 : 90 + R() * 70;
      let d;
      if (k === "mash") { const a = R() * 7; d = [Math.cos(a), Math.sin(a)]; }
      else { d = brain(id, { ...hist[0], side: s.side }, R); if (!d[0] && !d[1]) { const a = R() * 7; d = [Math.cos(a), Math.sin(a)]; } if (d[0] || d[1]) { const a = Math.atan2(d[1], d[0]) + (R() - .5) * (k === "soso" ? 1 : .2); d = [Math.cos(a), Math.sin(a)]; } }
      L.msg(id, { k: "i", x: d[0], y: d[1], n: ++s.n, r: T.S.g.r });
    }
    time.now += 1000 / 30; L.loop();
  }
  L.stop(); const e = T.S.g; time.now += 60000;
  return { lose: e.lose || [], void: !!e.void, miss: Object.fromEntries((e.tab || []).map(b => [b.id, b.misses])), ids: T.ids.slice(), A: e.A, B: e.B };
}
// 一個人用 a 打法，其他人用 b 打法，回傳喝酒率、不輸給別人的比例、沒人喝的比例
export function rate(n, a, b, N, team = false) {
  let drink = 0, beat = 0, tie = 0, other = 0, v = 0, losers = 0;
  for (let i = 0; i < N; i++) {
    const kinds = Array(n).fill(b), at = i % n; kinds[at] = a;
    const r = match(kinds, 5000 + i, team), me = r.ids[at], o = r.ids.filter(x => x !== me);
    if (r.void) v++; if (!r.lose.length) tie++; losers += r.lose.length;
    drink += r.lose.includes(me); other += o.filter(x => r.lose.includes(x)).length / o.length;
    beat += o.reduce((s, x) => s + (r.miss[me] < r.miss[x] ? 1 : r.miss[me] === r.miss[x] ? .5 : 0), 0) / o.length;
  }
  const p = x => +(x / N * 100).toFixed(1);
  return { 喝: p(drink), 別人平均喝: p(other), 對戰勝率: p(beat), 沒人喝: p(tie), 作廢: p(v), 每局幾人喝: +(losers / N).toFixed(2) };
}
