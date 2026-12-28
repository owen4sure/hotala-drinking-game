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
  lead: 3,
  how: ["拼別人的圖和店名，投票比招牌。", "贏最多場的當招牌王。", "比最高得票率，最低的掛牌人喝一口。",
    "先畫圖，再取一到三個店名。", "從別人的圖和字各挑一個，拼成招牌。", "兩塊招牌對決，沒上場的人投票。", "平票看第一票，沒票就由擂主守住。", "同勝場比最高得票率，再看誰留到最後。", "冠軍招牌的圖、字和掛牌的人都贏。", "冠軍掛牌人免喝，全桌一樣也免喝。"],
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
    const wn = { ...g.wn }; wn[g.s[r.w]] = (wn[g.s[r.w]] || 0) + 1; T.go({ ph: "show", ...r, wn, sv: g.v, v: {}, endAt: 0, run: r.w === g.top ? g.run + 1 : 1, due: T.now() + SHOWN(f.length) - (r.tie || !g.q.length || g.run >= 2 && r.w !== g.top ? 0 : 1200) });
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
    if (g.ph === "draw") { return ["ink", doodle(T.pick(subjects)), 6000 + T.rnd(9000)]; }
    if (g.ph === "write") return ["text", T.pick(SHOPS), 2500 + T.rnd(5000)];
    return g.ph === "make" ? ["hang", [T.rnd(g.O[id].d.length), T.rnd(g.O[id].t.length), T.rnd(BOARDS)], 4000 + T.rnd(7000)] : null;
  },
};
export { REVEAL, order };

// 百格座標的折線和橢圓，出筆時才加手抖。
const oval = (x, y, a, b = a) => {
  const p = [];
  for (let i = 0; i <= 24; i++) {
    const t = i * Math.PI / 12;
    p.push(x + a * Math.cos(t), y + b * Math.sin(t));
  }
  return p;
};
const box = (x,y,w,h) => [x,y,x+w,y,x+w,y+h,x,y+h,x,y];
const art = {
  珍珠奶茶: [[22,29,31,88,69,88,78,29,22,29],[46,27,59,9,66,10,54,28],[26,44,75,44],...[[41,76],[53,67],[62,78],[36,58],[63,54]].map(([x,y])=>oval(x,y,3))],
  酒瓶: [box(42,9,16,7),[43,16,43,32,32,45,32,89,68,89,68,45,57,32,57,16],box(32,52,36,24),oval(50,64,7)],
  紅綠燈: [box(32,10,36,72),oval(50,23,8),oval(50,46,8),oval(50,69,8),[50,83,50,94]],
  眼鏡: [oval(28,55,18),oval(72,55,18),[46,52,50,48,54,52],[10,55,19,27,26,25],[90,55,81,27,73,25]],
  相機: [box(10,33,80,47),[33,32,39,20,61,20,67,32],oval(51,56,18),oval(51,56,12),box(73,39,10,6)],
  洗衣機: [box(20,9,60,82),[20,29,80,29],oval(50,58,23),oval(50,58,17),oval(68,19,4),[26,18,42,18]],
  冰箱: [box(24,8,52,84),[25,40,76,40],[33,20,33,32],[33,48,33,67]],
  微波爐: [box(9,26,82,48),box(16,34,48,32),oval(78,41,6),oval(78,59,6),[28,55,39,43],[36,57,49,44]],
  骰子: [box(19,19,62,62),oval(33,33,4),oval(67,33,4),oval(50,50,4),oval(33,67,4),oval(67,67,4)],
  甜甜圈: [oval(50,50,37,32),oval(50,50,13,11),[25,40,31,35],[46,26,52,29],[69,35,75,40],[66,66,62,71],[32,61,37,67]],
  荷包蛋: [[11,56,18,38,30,33,38,20,56,17,71,27,73,40,89,54,86,72,68,81,52,78,34,84,17,74,11,56],oval(50,50,18)],
  冰棒: [[29,69,29,31,34,18,42,12,58,12,68,21,71,30,71,69,29,69],[44,70,44,88,50,92,56,88,56,70],[41,29,41,55],[58,29,58,55]],
  冰淇淋: [[23,45,50,91,77,45,23,45],[23,45,22,32,30,18,43,11,59,12,73,22,78,33,77,45],[32,46,56,76],[41,46,63,66],[68,46,44,77],[54,46,37,64]],
  糖葫蘆: [[50,7,50,93],oval(50,21,11),oval(50,44,11),oval(50,67,11)],
  棒棒糖: [oval(50,37,28),[50,65,50,92],[50,37,55,33,61,39,56,47,43,49,34,39,37,26,52,20,68,28,71,45]],
  披薩: [[13,24,50,90,87,24,70,16,50,12,29,16,13,24],[19,34,35,26,52,24,67,27,81,34],oval(38,40,6),oval(62,41,6),oval(49,61,6)],
  薯條: [[20,43,33,86,67,86,80,43,63,51,37,51,20,43],...[25,37,49,61,73].map((x,i)=>[x-3,45,x-5,16+i%2*10,x+3,16+i%2*10,x+4,46])],
  漢堡: [[12,44,16,31,29,21,48,17,68,20,84,31,88,44,12,44],[13,46,27,55,42,46,58,54,72,46,86,54],box(12,56,76,10),[14,67,22,81,77,81,86,67],[30,31,34,30],[49,25,53,27],[64,32,67,31]],
  生日蛋糕: [box(15,44,70,38),[16,54,26,62,38,54,51,62,65,54,75,62,84,54],...[32,50,68].flatMap(x=>[box(x-3,28,6,16),oval(x,19,3,6)])],
  紅蘿蔔: [[20,86,39,29,53,23,68,32,73,47,20,86],[53,23,50,9,61,21,74,9,69,27,89,25,73,40],[36,41,47,48],[31,55,40,61]],
  香菇: [[12,53,16,36,30,20,51,14,72,22,86,39,88,53,12,53],[40,53,35,82,50,87,65,82,60,53],oval(34,37,6),oval(53,27,5),oval(69,41,6)],
  葡萄: [[48,24,55,9,72,10],[50,23,33,21,24,9,40,10,50,23],...[[29,35],[50,35],[71,35],[39,54],[61,54],[50,74]].map(([x,y])=>oval(x,y,10))],
  西瓜: [[9,36,91,36,86,57,71,72,50,79,29,73,15,57,9,36],[18,37,24,54,35,65,51,70,67,64,78,51,82,37],[34,45,36,50],[50,53,50,58],[65,46,63,51]],
  平底鍋: [oval(38,60,29),oval(38,60,23),[55,36,85,10,92,17,65,46]],
  叉子: [[31,12,31,41,44,49,44,89,56,89,56,49,69,41,69,12],[43,12,43,38],[56,12,56,38]],
  湯匙: [oval(50,31,19,23),[45,54,45,90,55,90,55,54]],
  雨傘: [[10,47,17,31,34,19,50,16,69,21,83,32,90,47,70,40,50,47,30,40,10,47],[50,10,50,80,44,88,34,87,30,79],[30,40,37,24,50,16,62,26,70,40]],
  皇冠: [[12,27,32,46,50,13,68,46,88,27,76,79,24,79,12,27],[22,66,78,66],oval(50,50,6)],
  帳篷: [[8,81,50,21,92,81,8,81],[32,81,50,48,69,81],[43,11,56,31],[57,11,43,31]],
  金字塔: [[8,78,45,15,92,78,8,78],[45,15,64,78],[30,42,54,42],[20,60,59,60],oval(79,21,9)],
  鉛筆: [[12,87,19,66,73,12,87,26,33,80,12,87],[19,66,33,80],[66,20,79,33],[26,73,73,27]],
  仙人掌: [[42,90,42,67,19,67,14,60,14,36,26,36,26,54,42,54,42,17,49,10,57,17,57,43,72,43,72,25,85,25,85,51,79,56,57,56,57,90],[26,90,73,90]],
  熱氣球: [oval(50,34,30,26),oval(50,34,12,26),[26,51,40,75],[74,51,60,75],box(39,75,22,14)],
  雪人: [oval(50,66,26,22),oval(50,27,18),oval(44,23,2),oval(56,23,2),[49,30,63,33,49,34],[26,59,9,43],[75,58,92,43],oval(50,61,2),oval(50,73,2)],
  聖誕樹: [[50,8,27,34,38,34,19,55,32,55,11,77,89,77,68,55,81,55,62,34,73,34,50,8],box(43,77,14,14)],
  機器人: [box(27,22,46,30),oval(39,36,4),oval(61,36,4),[50,22,50,11],oval(50,9,3),box(30,53,40,27),[30,58,14,69],[70,58,87,69],[38,80,38,92],[62,80,62,92]],
};
export const subjects = Object.keys(art);
export function doodle(word, random = Math.random) {
  return art[word].map((path, i) => {
    const line = [i ? 1 : 0, 17];
    const dot = z => Math.round(z * 10 + random() * 10 - 5);
    for (let j = 0; j < path.length; j += 2) {
      const x = path[j], y = path[j+1], dx = path[j-2] - x, dy = path[j-1] - y;
      if (j) for (let n = Math.ceil(Math.hypot(dx,dy)/6), k = n-1; k > 0; k--)
        line.push(dot(x+dx*k/n), dot(y+dy*k/n));
      line.push(dot(x), dot(y));
    }
    return line;
  });
}
