// 掛羊頭：蓋好菜再上桌，每盤都說是招牌菜。誰都能掀蓋，掀錯自己受罰。受罰的從六個杯子挑一杯，一杯是高粱
export const MEAT = ["羊肉", "牛肉", "豬肉", "老闆招待"], CUPS = 6, FLIP = 4200, SAFE = 2100, ANY = 3;
const size = n => n <= 4 ? 5 : n <= 8 ? 4 : 3, good = (g, c) => c === g.d || c === ANY;
export function deck(T, n) { const N = n * size(n), J = Math.max(1, Math.round(N / 10)), L = Array(J).fill(ANY); for (let i = 0; L.length < N; i++) L.push(i % 3); return T.shuf(L); }
// 不能一直拖。練習時輪到自己不催，一支手機也不催
const clock = (T, id, s = 35) => T.local || T.S.mode === "solo" && !T.P(id)?.bot ? { endAt: 0, due: 0 } : { endAt: T.now() + s * 1000, len: s, due: T.now() + s * 1000 + 700 };
export const sheep = {
  n: "掛羊頭", f: "wit", min: 2, mins: 5, clip: 1, openV: 1, d: "蓋好菜再上桌，每盤都說是招牌菜。誰在騙人，掀開來看。",
  lead: 3,
  how: ["蓋好一到三盤菜，都說是招牌菜。", "掀蓋有假罰上菜的，全真罰掀的。", "受罰挑杯，挑到高粱喝兩口。",
    "「老闆招待」可以當任何一種肉。", "連線時，除了上菜的人都能搶掀蓋。", "受罰就挑杯，六杯裡只有一杯高粱。", "挑到茶就少一杯，換招牌重新發牌。", "挑杯時間到，系統會幫你挑。", "挑到高粱喝兩口收桌，沒受罰的贏。"], lc: "一支手機照順序來：只有下一個要上菜的人可以掀蓋。",
  start(T) { const ids = [...T.ids]; return { ids, tr: Array(CUPS).fill(0), bad: T.rnd(CUPS), fib: {}, pn: {}, ...this.deal(T, ids, T.any, -1, 1) }; },
  deal(T, ids, t, old, rd) { const D = deck(T, ids.length), k = size(ids.length); let d; do d = T.rnd(3); while (d === old); return { ph: "play", rd, d, h: Object.fromEntries(ids.map((i, n) => [i, D.slice(n * k, n * k + k).sort((a, b) => a - b)])), t, must: 0, last: null, by: null, lie: null, x: null, v: {}, ...clock(T, t) }; },
  need: () => null,
  hide(g, id) { g.mine = g.h?.[id]; g.hc = Object.fromEntries(Object.entries(g.h || {}).map(([i, L]) => [i, L.length])); delete g.h; delete g.bad; delete g.fib; if (g.last && g.ph === "play") g.last = { p: g.last.p, n: g.last.n }; },
  // 手上還有菜的下一個。只剩他有菜的話，他一定要掀
  turn(T, g, p) { const L = g.ids.filter(i => i !== p && g.h[i]?.length); if (!L.length) return { t: T.next(p, g.ids), must: 1 }; return { t: T.next(p, L), must: L.length === 1 && !g.h[p]?.length ? 1 : 0 }; },
  act(T, g, p, a, x) {
    if (!g.ids.includes(p)) return;
    if (g.ph === "cup") { if (a === "glass" && p === g.t && Number.isInteger(x) && g.tr[x] === 0) this.drinkUp(T, g, x); return; }
    if (g.ph !== "play") return;
    if (a === "serve" && p === g.t && !g.must) this.serve(T, g, p, x);
    else if (a === "lift" && g.last && p !== g.last.p && (!T.local || p === g.t)) this.lift(T, g, p);
    else if (a === "sus" && g.last && p !== g.last.p && !T.local && (x === 0 || x === 1)) g.v = { ...g.v, [p]: x };
  },
  serve(T, g, p, x) {
    const H = g.h[p]; if (!Array.isArray(x) || x.length < 1 || x.length > 3 || new Set(x).size !== x.length || !x.every(i => Number.isInteger(i) && H[i] !== undefined)) return;
    // 上一個人沒被掀開，騙過就算他的
    if (g.last?.c.some(c => !good(g, c))) g.fib[g.last.p] = (g.fib[g.last.p] || 0) + 1;
    (g.sv ??= {})[p] = 1; const c = x.map(i => H[i]); g.h = { ...g.h, [p]: H.filter((_, i) => !x.includes(i)) }; const n = this.turn(T, g, p); T.go({ ...n, last: { p, n: c.length, c }, v: {}, ...clock(T, n.t) });
  },
  // 每少一盤，省掉一次等掀蓋的時間。
  lift(T, g, p) { const lie = g.last.c.some(c => !good(g, c)), t = lie ? g.last.p : p; g.pn[t] = (g.pn[t] || 0) + 1; T.go({ ph: "flip", by: p, lie: lie ? 1 : 0, t, must: 0, endAt: 0, due: T.now() + FLIP - (3 - g.last.n) * 620 }); },
  drinkUp(T, g, x) {
    if (g.applause?.r === g.r) {
      const n = g.applause.voters.length;
      if (x === g.bad) g.hitsCup = n;
      else g.missesCup = (g.missesCup || 0) + n;
    }
    const tr = g.tr.map((v, i) => i === x ? 1 : v); if (x !== g.bad) return T.go({ ph: "safe", tr, x, endAt: 0, due: T.now() + SAFE });
    T.drink([g.t], 2, "挑到高粱"); T.win(g.ids.filter(i => !g.pn[i])); T.end({ lose: [g.t], n: 2, tr, x, h: null, tab: g.ids.filter(i => T.P(i)).map(id => ({ id, n: g.fib[id] || 0, p: g.pn[id] || 0 })).sort((a, b) => b.n - a.n || a.p - b.p) });
  },
  tick(T, g) {
    if (g.ph === "flip") return T.go({ ph: "cup", v: {}, ...clock(T, g.t, 15) });
    if (g.ph === "cup") return this.drinkUp(T, g, T.pick(g.tr.flatMap((v, i) => v ? [] : [i])));
    if (g.ph === "safe") { /* 一支手機：先給還沒上過菜的人開始，不然人多時一半的人整局沒玩到 */ const L = T.local ? g.ids.filter(i => T.on(i) && !g.sv?.[i]) : []; return T.go(this.deal(T, g.ids, L.length ? T.pick(L) : g.t, g.d, g.rd + 1)); }
    if (g.must) return this.lift(T, g, g.t); const H = g.h[g.t], i = H.findIndex(c => good(g, c)); this.serve(T, g, g.t, [Math.max(0, i)]);
  },
  gone(T, g, id) {
    if (!g.ids.includes(id)) return; const nx = T.next(id, g.ids.filter(i => i !== id)); g.ids = g.ids.filter(i => i !== id); delete g.v[id]; if (g.h) delete g.h[id]; if (g.ids.length < 2) return T.begin(T.S.game); // 同局只剩一個，連剛坐下的一起重開
    if (g.t === id || g.ph === "play" && g.last?.p === id) return T.go(this.deal(T, g.ids, g.t === id ? nx : g.t, g.d, g.rd)); if (g.ph === "play" && g.last) g.must = this.turn(T, g, g.last.p).must;
  },
  bk: (g, id) => (g.last ? g.last.p : "") + (id in g.v),
  bot(T, g, id) {
    if (!g.ids.includes(id)) return null; if (g.ph === "cup") return id === g.t ? ["glass", T.pick(g.tr.flatMap((v, i) => v ? [] : [i])), 1600 + T.rnd(1800)] : null; if (g.ph !== "play") return null;
    const H = g.h[id] || [], mine = H.filter(c => good(g, c)).length, risk = g.last ? .06 + .16 * (g.last.n - 1) + .09 * mine : 0;
    if (id !== g.t) return g.last && g.last.p !== id && !(id in g.v) && T.rnd(3) === 0 ? ["sus", T.rnd(100) < risk * 130 ? 1 : 0, 900 + T.rnd(1500)] : null;
    if (g.last && (g.must || T.rnd(100) < risk * 100)) return ["lift", null, 2600 + T.rnd(2200)];
    const ok = H.flatMap((c, i) => good(g, c) ? [i] : []), no = H.flatMap((c, i) => good(g, c) ? [] : [i]), bluff = !ok.length || no.length && T.rnd(100) < 24, L = bluff ? no : ok; return ["serve", L.slice(0, Math.min(L.length, 1 + (T.rnd(3) === 0 ? 1 : 0))), 2600 + T.rnd(2600)];
  },
};
