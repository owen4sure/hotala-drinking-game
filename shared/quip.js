// 神回覆：兩個人答同一題，一對一對決，全桌投票。想不出來可以請老闆代答，分數砍半
import { QUIP, SAFE, text } from "./content.js";
// 開票：第一張票多久後翻、每張隔多久、翻完多久公布
export const LEN = 20, T0 = 700, STEP = 260, REVEAL = n => T0 + n * STEP + 420, SHOWN = n => REVEAL(n) + 4300;
// 誰跟誰對決：五個人以下每人答兩題、圍成一圈；六個人以上每人一題，單數就有一個人多答一題，分數算平均
export function pairs(o) {
  if (o.length <= 5) return o.map((p, i) => [p, o[(i + 1) % o.length]]);
  const L = []; for (let i = 0; i + 1 < o.length; i += 2) L.push([o[i], o[i + 1]]); if (o.length % 2) L.push([o.at(-1), o[0]]); return L;
}
// 一題的得分：得票率就是分數，兩票以上全拿再加五十，老闆代答的砍半。平手就看誰先被投：最快讓人笑出來的贏，加二十
export function score(d) {
  const n = d.p.map((_, i) => Object.values(d.v).filter(x => x === i).length), all = n.reduce((a, b) => a + b, 0), hi = Math.max(...n), top = n.flatMap((x, i) => x === hi ? [i] : []), tie = all > 1 && top.length > 1 && d.fast?.map(p => d.v[p]).find(i => top.includes(i)), win = !all ? -1 : top.length === 1 ? top[0] : tie >= 0 ? tie : -1, full = !d.one && all > 1 && hi === all;
  return { n, win, full, tb: top.length > 1 && win >= 0 ? 1 : 0, pt: n.map((x, i) => Math.round((all ? x / all * 100 + (full && i === win ? 50 : 0) + (top.length > 1 && i === win ? 20 : 0) : 0) / (d.s[i] ? 2 : 1))) };
}
// 開票順序：兩邊輪流開，最多票的那邊最後一張才翻，懸念留到最後
export function order(v, n) { const L = Array.from({ length: n }, (_, k) => Object.keys(v).filter(i => v[i] === k)).sort((a, b) => a.length - b.length), o = []; for (let i = 0; L.some(x => x.length); i++) { const x = L[i % n]; if (x.length > (x === L[n - 1] && L.slice(0, -1).some(y => y.length) ? 1 : 0)) o.push(x.shift()); } return o; }
const left = (g, id) => g.D.map((d, i) => i).filter(i => { const k = g.D[i].p.indexOf(id); return k >= 0 && !g.D[i].a[k]; });
export const quip = {
  n: "神回覆", f: "party", min: 3, mins: 4, clip: 1, cv: 1, d: "兩人答同一題，其他人選哪句好笑。",
  lead: 3,
  how: ["寫笑話對決，大家投票打分。", "請老闆代答或來不及寫，分數砍半。", "最低分各喝一口，全同分免喝。",
    "其他人投票，得票率換成百分制。", "連線全票至少兩票才加五十分。", "平票先拿到票的加二十分。", "五人以下各答兩題，六人起各答一題。", "六人起若是單數，多答的那位算平均。"],
  start(T) {
    const ids = [...T.ids], one = T.local, D = pairs(T.shuf(ids)).map(p => ({ q: T.draw("quip", QUIP), p: T.shuf(p), a: p.map(() => ""), s: p.map(() => 0), v: {} })), s = ids.length <= 5 ? 100 : ids.length % 2 ? 80 : 65;
    return { ph: "write", ids, D, i: 0, pt: Object.fromEntries(ids.map(i => [i, 0])), ...(one ? {} : { endAt: T.now() + s * 1000, len: s, due: T.now() + s * 1000 + 900 }) };
  },
  veil: g => g.ph === "vote", need: (T, g) => !g.D ? null : g.ph === "write" ? g.ids.filter(i => T.on(i)) : g.ph === "vote" && !T.local ? T.ids.filter(i => !g.D[g.i].p.includes(i)) : null,
  hide(g, id, T) {
    delete g.tm;
    if (!g.D) return; /* 改版前就開著的舊局 */ const D = g.D, d = D[g.i]; g.nd = D.length; if (g.ph === "end") return;
    delete g.D; const v = g.v; g.v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === id ? x : 9]));
    if (g.ph === "write") { g.mine = D.map((x, i) => [i, x]).filter(([, x]) => x.p.includes(id)).map(([i, x]) => { const k = x.p.indexOf(id); return { d: i, q: x.q, a: x.a[k], s: x.s[k] }; }); return; }
    g.q = d.q; g.box = d.a; if (g.ph === "vote") g.own = T.local ? -1 : d.p.indexOf(id); else g.cur = d;
  },
  act(T, g, p, a, x) {
    if (!g.D) return T.begin("quip");
    if (g.ph === "write" && g.ids.includes(p)) {
      if (a === "text" && Array.isArray(x)) { const t = text(x[1], LEN), d = g.D[x[0]], k = d?.p.indexOf(p) ?? -1; if (t && k >= 0 && !d.a[k]) d.a[k] = t; }
      if (a === "safe") { const d = g.D[x], k = d?.p.indexOf(p) ?? -1; if (k >= 0 && !d.a[k]) this.fill(T, g, d, k); }
      if (!left(g, p).length) g.v[p] = 1;
    }
    if (a === "vote" && g.ph === "vote" && g.D[g.i].p[x]) { if (T.local) { g.v = Object.fromEntries(T.ids.filter(i => !g.D[g.i].p.includes(i)).map(i => [i, x])); this.open(T, g); } else if (!g.D[g.i].p.includes(p)) { g.v[p] = x; (g.tm ||= {})[p] = T.now(); } }
  },
  fill(T, g, d, k) { let t, n = 0; do t = T.draw("safe", SAFE); while (g.D.some(z => z.a.includes(t)) && n++ < 9); d.a[k] = t; d.s[k] = 1; },
  open(T, g) {
    if (!g.D) return T.begin("quip");
    if (g.ph === "write") { for (const d of g.D) d.p.forEach((_, k) => { if (!d.a[k]) this.fill(T, g, d, k); }); return this.ask(T, g, 0); }
    const aud = T.local ? -1 : T.crowd?.(g.D[g.i].p.length) ?? -1; if (aud >= 0) { g.v.fans = aud; (g.tm ||= {}).fans = T.crowdAt?.() ?? T.now(); }
    for (const i in g.v) if (i !== "fans" && !T.P(i) && !T.local) delete g.v[i]; const d = g.D[g.i]; d.v = { ...g.v }; d.fast = Object.keys(d.v).sort((a, b) => (g.tm?.[a] ?? 0) - (g.tm?.[b] ?? 0)); g.tm = {}; if (T.local) d.one = 1; Object.assign(d, score(d)); d.p.forEach((p, k) => { if (p in g.pt) g.pt[p] += d.pt[k]; }); T.win(d.win < 0 ? [] : [d.p[d.win]]);
    T.go({ ph: "show", v: {}, endAt: 0, due: T.now() + SHOWN(Object.keys(d.v).length) - (d.tb || g.i + 1 === g.D.length ? 0 : 1500) });
  },
  ask(T, g, i) { const s = 25; T.go({ ph: "vote", i, v: {}, endAt: T.local ? 0 : T.now() + s * 1000, len: s, due: T.local ? 0 : T.now() + s * 1000 + 700 }); if (!T.local) { const n = this.need(T, T.S.g).length; T.S.g.vn = n; if (!n) T.S.g.due = T.now() + 2500; } },
  tick(T, g) { if (g.ph !== "show") return this.open(T, g); if (g.i + 1 < g.D.length) return this.ask(T, g, g.i + 1); this.fin(T, g); },
  fin(T, g) {
    const ct = {}; g.D.forEach(d => d.p.forEach(i => ct[i] = (ct[i] || 0) + 1)); if (g.ids.length > 5) for (const i in g.pt) if (ct[i] > 1) g.pt[i] = Math.round(g.pt[i] / ct[i]);
    const ids = g.ids.filter(i => T.P(i)), v = ids.map(i => g.pt[i]), lo = Math.min(...v), hi = Math.max(...v), lose = lo === hi ? [] : ids.filter(i => g.pt[i] === lo);
    if (lose.length) T.drink(lose, 1, "最冷的一句"); ids.forEach(i => T.best(i, "quip", g.pt[i])); T.end({ lose, D: g.D, tab: ids.map(id => ({ id, n: g.pt[id], full: g.D.filter(d => d.full && d.p[d.win] === id).length })).sort((a, b) => b.n - a.n) });
  },
  // 有人先走，他寫的答案照樣上場；剩不到三個人就重來
  gone(T, g, id) { if (g.ph === "write") delete g.v[id]; /* 人數固定不變，不然看得出誰是作者 */ if (g.ph === "vote" && !this.need(T, g)?.length && !T.local) g.due = T.now() + 900; },
  bk: (g, id) => g.ph === "write" ? left(g, id).length : 0,
  bot(T, g, id) {
    if (g.ph === "write") { const L = left(g, id); return L.length ? ["text", [L[0], T.pick(SAFE.filter(t => !g.D.some(d => d.a.includes(t))))], 2500 + T.rnd(9000)] : null; }
    return g.ph === "vote" && !(id in g.v) && !g.D[g.i].p.includes(id) ? ["vote", T.rnd(g.D[g.i].p.length), 2600 + T.rnd(4200)] : null;
  },
};
