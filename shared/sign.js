// 掛招牌：每人畫一個圖案、寫幾個店名，全部打散重發，各自拼成一塊招牌，兩兩對決全桌投票，贏的留在台上
import { SHOPS, IDEAS, DOODLES, text } from "./content.js";
import { REVEAL, order } from "./quip.js";
// 手機送來的畫：[[顏色, 粗細, x, y, x, y…], …]，座標 0 到 1000。粗細 0 只有一個點，是倒色
export const INK_MAX = 2600;
export const sketch = x => { if (!Array.isArray(x) || !x.length || x.length > 300) return null; let n = 0; const o = []; for (const s of x) { if (!Array.isArray(s) || s.length < 4 || s.length % 2 || (n += s.length) > INK_MAX) return null; const v = s.map(z => Math.round(+z)); if (!v.every(Number.isFinite)) return null; o.push([Math.max(0, Math.min(12, v[0])), v[1] === 0 && v.length === 4 ? 0 : Math.max(1, Math.min(44, v[1])), ...v.slice(2).map(z => Math.max(0, Math.min(1000, z)))]); } return o; };
export const LEN = 12, BOARDS = 6, NAMES = 3, PIC = 3, TXT = 4;
export const SHOWN = n => REVEAL(n) + 3800;
const clock = (T, s) => ({ endAt: T.now() + s * 1000, len: s, due: T.now() + s * 1000 + 2500 });
// 發牌：每人幾張，不發自己的，先發大家手上最少的，真人做的排在老闆補的前面。每人的第一張盡量不同，隨手掛上去才不會撞在一起
export function deal(T, ids, pool, n) { const use = pool.map(() => 0), out = {}, top = new Set(); for (const id of ids) { const L = T.shuf(pool.map((_, i) => i)).filter(i => pool[i][0] !== id).sort((a, b) => use[a] - use[b] || !pool[a][0] - !pool[b][0]).slice(0, n), f = Math.max(0, L.findIndex(i => !top.has(i))); L.unshift(...L.splice(f, 1)); top.add(L[0]); L.forEach(i => use[i]++); out[id] = L; } return out; }
// 一場對決：回傳各得幾票、誰贏。平手看誰先被投；沒人投就由台上那塊留下
export function judge(v, fast, champ) { const n = [0, 1].map(k => Object.values(v).filter(x => x === k).length), all = n[0] + n[1]; return { n, w: !all ? champ : n[0] !== n[1] ? +(n[1] > n[0]) : v[fast[0]], tie: all > 0 && n[0] === n[1] ? 1 : 0, pct: n.map(x => all ? Math.round(x / all * 100) : 0) }; }
export const sign = {
  n: "掛招牌", f: "party", min: 3, keep: 3, phones: 1, mins: 7, clip: 1, cv: 1, d: "你畫圖、他取名、我來拼。打散重組成招牌，看哪一塊最好笑。",
  how: ["先畫一個圖案，再寫幾個店名，越怪越好。", "全部打散重發。你拿到別人的圖和別人的字，挑一組拼成招牌掛上去。", "招牌兩兩對決，全桌投票，贏的留在台上繼續被挑戰。", "最沒人要的那塊，掛的人喝一口。贏最多場的是招牌王，畫圖、寫字、掛牌的三個人都算贏。"],
  start(T) { const ids = T.shuf(T.ids); return { ph: "draw", ids, K: {}, W: {}, idea: Object.fromEntries(ids.map(i => [i, [0, 1, 2, 3].map(() => T.draw("idea", IDEAS))])), ...clock(T, 90) }; },
  veil: g => g.ph === "vote", need: (T, g) => g.ph === "show" ? null : g.ph === "vote" ? T.ids.filter(i => !g.s.includes(i)) : g.ids.filter(i => T.on(i)),
  hide(g, id) {
    const { K, W, D, X, O, M } = g; for (const k of ["K", "W", "D", "X", "O", "M", "tm", "q", "best", "wn"]) delete g[k];
    g.idea = g.ph === "draw" ? g.idea?.[id] : null;
    if (g.ph === "draw" && K[id]) g.my = K[id];
    if (g.ph === "make" && M[id]) g.my = { d: D[M[id][0]][1], t: X[M[id][1]][1], k: M[id][2] };
    if (g.ph === "write") g.mine = W[id] || [];
    if (g.ph === "make" && O[id]) g.opt = { d: O[id].d.map(i => D[i][1]), t: O[id].t.map(i => X[i][1]) };
    if (g.ph === "vote" || g.ph === "show") { const open = g.ph === "show"; g.two = g.s.map(p => { const m = M[p]; return { d: D[m[0]][1], t: X[m[1]][1], k: m[2], ...(open ? { by: [p, D[m[0]][0], X[m[1]][0]] } : {}) }; }); g.own = g.s.indexOf(id); if (!open) { g.s = null; g.v = Object.fromEntries(Object.entries(g.v).map(([k, x]) => [k, k === id ? x : 9])); } }
    else if (g.ph === "make") g.v = Object.fromEntries(Object.keys(g.v).map(k => [k, 1]));
  },
  act(T, g, p, a, x) {
    if (a === "vote" && g.ph === "vote" && (x === 0 || x === 1) && !g.s.includes(p)) { g.v[p] = x; g.tm[p] = T.now(); return; }
    // 房主催一下：剩十秒，還沒好的手機到時自己交卷，不會白畫
    if (a === "hurry" && ["draw", "write", "make"].includes(g.ph) && (p === T.S.host || T.S.mode === "solo") && Object.keys(g.v).length && g.endAt > T.now() + 10000) { g.endAt = T.now() + 10000; g.due = g.endAt + 2500; return; }
    if (!g.ids.includes(p)) return;
    if (a === "ink" && g.ph === "draw" && !(p in g.K)) { const d = sketch(x); if (d) { g.K[p] = d; g.v[p] = 1; } }
    if (g.ph === "write") { const L = g.W[p] ||= []; if (a === "text" && L.length < NAMES && !(p in g.v)) { const t = text(x, LEN); if (t && !L.includes(t)) L.push(t); if (L.length === NAMES) g.v[p] = 1; } if (a === "done" && L.length) g.v[p] = 1; }
    if (a === "hang" && g.ph === "make" && !(p in g.v) && Array.isArray(x)) { const o = g.O[p], [d, t, k] = x; if (o && o.d[d] !== undefined && o.t[t] !== undefined && Number.isInteger(k) && k >= 0 && k < BOARDS) { g.M[p] = [o.d[d], o.t[t], k]; g.v[p] = 1; } }
  },
  open(T, g) {
    if (g.ph === "draw") return T.go({ ph: "write", v: {}, idea: null, ...clock(T, 60) });
    if (g.ph === "write") {
      const D = g.ids.filter(i => g.K[i]).map(i => [i, g.K[i]]), X = g.ids.flatMap(i => (g.W[i] || []).map(t => [i, t])).filter(([, t], k, A) => A.findIndex(q => q[1] === t) === k), n = g.ids.length;
      // 有人沒交，或人太少選擇不夠，老闆補幾張
      const B = T.shuf(DOODLES); while (D.length < Math.max(PIC + 1, n)) D.push([null, B[D.length % B.length]]);
      while (X.length < Math.max(TXT + NAMES, n + 2)) { const t = T.draw("shop", SHOPS); if (!X.some(q => q[1] === t)) X.push([null, t]); }
      const a = deal(T, g.ids, D, PIC), b = deal(T, g.ids, X, TXT); return T.go({ ph: "make", v: {}, K: null, W: null, D, X, O: Object.fromEntries(g.ids.map(i => [i, { d: a[i], t: b[i] }])), M: {}, ...clock(T, 50) });
    }
    if (g.ph === "make") { for (const i of g.ids) if (!g.M[i]) g.M[i] = [g.O[i].d[0], g.O[i].t[0], T.rnd(BOARDS)]; const q = T.shuf(g.ids); return this.duel(T, { ...g, best: Object.fromEntries(g.ids.map(i => [i, 0])), run: 0, no: 0, wn: {} }, [q[0], q[1]], 0, q.slice(2)); }
    const aud = T.local ? -1 : T.crowd?.(2) ?? -1; if (aud >= 0) { g.v.fans = aud; g.tm.fans = T.crowdAt?.() ?? T.now(); }
    for (const i in g.v) if (i !== "fans" && !T.P(i)) delete g.v[i]; const f = Object.keys(g.v).sort((a, b) => (g.tm[a] ?? 0) - (g.tm[b] ?? 0)), r = judge(g.v, f, g.top); g.s.forEach((p, k) => { g.best[p] = Math.max(g.best[p], r.pct[k]); });
    const wn = { ...g.wn }; wn[g.s[r.w]] = (wn[g.s[r.w]] || 0) + 1; T.go({ ph: "show", ...r, wn, sv: g.v, v: {}, endAt: 0, run: r.w === g.top ? g.run + 1 : 1, due: T.now() + SHOWN(f.length) });
  },
  duel(T, g, s, top, q) { T.go({ ph: "vote", s, top, q, best: g.best, wn: g.wn || {}, run: g.run, no: g.no + 1, all: g.ids.length - 1, O: null, v: {}, tm: {}, sv: null, ...clock(T, 25) }); const n = this.need(T, T.S.g).length; T.S.g.vn = n; if (!n) T.S.g.due = T.now() + 2500; },
  tick(T, g) {
    if (g.ph !== "show") return this.open(T, g);
    if (g.q.length) { const s = [...g.s]; s[1 - g.w] = g.q[0]; return this.duel(T, g, s, g.w, g.q.slice(1)); }
    const last = g.s[g.w], wn = g.wn || {}, /* 冠軍看贏幾場，再看最高得票；都一樣才算最後站著的。最後才上場的人不會撿便宜 */ c = [...g.ids].sort((a, b) => (wn[b] || 0) - (wn[a] || 0) || g.best[b] - g.best[a] || (b === last) - (a === last))[0], ids = g.ids.filter(i => T.P(i)), b = ids.map(i => g.best[i]), lo = Math.min(...b), low = ids.filter(i => i !== c && g.best[i] === lo), lose = lo === Math.max(...b) ? [] : low, m = g.M[c], win = [...new Set([c, g.D[m[0]][0], g.X[m[1]][0]])].filter(i => i && T.P(i));
    if (lose.length) T.drink(lose, 1, "招牌沒人要"); T.win(win);
    const L = g.ids.map(i => { const q = g.M[i]; return { id: i, d: i === c ? g.D[q[0]][1] : null, t: g.X[q[1]][1], k: q[2], by: [i, g.D[q[0]][0], g.X[q[1]][0]], n: g.best[i] }; }).sort((x, y) => (y.id === c) - (x.id === c) || y.n - x.n);
    T.end({ lose, champ: c, won: wn[c] || 0, L, K: null, W: null, D: null, X: null, O: null, M: null, s: null, q: null, tm: null });
  },
  gone(T, g, id) { /* 交過的留著，回來不用重畫 */ if (g.ph === "vote" && !this.need(T, g).length) g.due = T.now() + 900; },
  bk: (g, id) => g.ph === "write" ? g.W?.[id]?.length || 0 : 0,
  bot(T, g, id) {
    if (g.ph === "vote") return id in g.v || g.s.includes(id) ? null : ["vote", T.rnd(2), 2600 + T.rnd(4200)];
    if (!g.ids.includes(id) || id in g.v) return null;
    if (g.ph === "draw") { const u = Object.values(g.K).map(String), L = DOODLES.filter(d => !u.includes(String(d))); return ["ink", T.pick(L.length ? L : DOODLES), 6000 + T.rnd(9000)]; }
    if (g.ph === "write") return ["text", T.pick(SHOPS), 2500 + T.rnd(5000)];
    return g.ph === "make" ? ["hang", [T.rnd(g.O[id].d.length), T.rnd(g.O[id].t.length), T.rnd(BOARDS)], 4000 + T.rnd(7000)] : null;
  },
};
export { REVEAL, order };
