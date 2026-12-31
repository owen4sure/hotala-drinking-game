import { QUIZ, TRICKY } from "./bank-quiz.js";
export const START = -3, MAXR = 10, SHOW = 2700;

// 每人用不同排列，送回來的是自己畫面上的位置。
const permutations = a => a.length ? a.flatMap(i => permutations(a.filter(j => j !== i)).map(b => [i, ...b])) : [[]];
const orders = permutations([0,1,2,3]);
function question(T, n) {
  const [q, a, ...wrong] = T.draw("quiz", QUIZ, i => TRICKY.has(i) === (n % 2 === 0));
  const o = T.shuf([a, ...wrong]), endAt = T.now() + 6000, pool = T.shuf(orders.slice());
  const layouts = Object.fromEntries((T.S.g.ids || T.ids).map(i => [i, pool.pop()]));
  return { ph: "ask", n, q, o, ok: o.indexOf(a), layouts, times: {}, v: {}, ev: null, len: 6, endAt, due: endAt, raw: true };
}
export const haunt = {
  n: "抓交替", f: "wit", min: 2, phones: 1, mins: 1, clip: 1, cv: 1, fmt: n => n + " 格",
  d: "答對往前跑，別讓鬼追上。",
  lead: 3, how: ["看題目，趕快點正確答案", "答對走兩格，最快多走一格", "被抓或最後離鬼最近的喝一口"],
  start(T) {
    const ids = T.ids;
    return { ids, seed: T.rnd(1e9), step: 2, pos: Object.fromEntries(ids.map(i => [i, 0])), correct: {}, dead: {}, gp: START, ...question(T, 1) };
  },
  need: (T, g) => g.ph === "ask" ? g.ids.filter(i => T.active(i)) : null,
  hide(g, id) {
    const order = g.layouts?.[id];
    if (order) {
      g.o = order.map(j => g.o[j]);
      if (g.ph === "show") {
        g.ok = order.indexOf(g.ok);
        g.pk = Object.fromEntries(Object.entries(g.pk).map(([i,v]) => [i, order.indexOf(v)]));
      }
    }
    delete g.layouts; delete g.times;
    if (g.ph === "ask") delete g.ok;
  },
  act(T, g, p, a, x) {
    if (a !== "ans" || g.ph !== "ask" || !g.ids.includes(p) || p in g.v || !Number.isInteger(x) || x < 0 || x >= 4 || T.now() >= g.endAt + T.tail(g)) return;
    g.v[p] = x;
    (g.times ||= {})[p] = (T.now() - g.since) / 100;
  },
  open(T, g) {
    const ids = g.ids, pk = Object.fromEntries(Object.entries(g.v).map(([i,v]) => [i, g.layouts?.[i]?.[v] ?? v]));
    const hit = ids.filter(i => pk[i] === g.ok), pos = { ...g.pos }, up = {}, gp = g.gp + 1;
    const time = i => g.times?.[i] ?? Infinity, first = Math.min(...hit.map(time)), fast = hit.filter(i => Math.round((time(i) - first) * 100) < 500);
    if (!g.correct) g.correct = Object.fromEntries(ids.map(i => [i, g.pos[i] / 2]));
    for (const i of hit) {
      up[i] = fast.length === 1 && fast[0] === i ? 3 : 2;
      pos[i] += up[i]; g.correct[i] = (g.correct[i] || 0) + 1;
    }
    const got = ids.filter(i => pos[i] <= gp), dead = Object.fromEntries(got.map(i => [i, 1]));
    T.go({ ph: "show", was: { pos: g.pos, dead: g.dead, gp: g.gp }, pos, gp, dead, pk, v: {}, endAt: 0,
      ev: { hit, up, got, swap: [] }, over: got.length > 0 || g.n >= MAXR, due: T.now() + SHOW });
  },
  tick(T, g) {
    if (g.ph === "ask") return this.open(T, g);
    if (!g.over) return T.go(question(T, g.n + 1));
    const ids = g.ids, back = Math.min(...ids.map(i => g.pos[i]));
    const lose = g.ev.got.length ? g.ev.got : ids.filter(i => g.pos[i] === back && ids.some(j => g.pos[j] > back));
    const win = lose.length ? ids.filter(i => !lose.includes(i)) : [];
    if (lose.length) T.drink(lose, 1, g.ev.got.length ? "被鬼追上" : "十題後離鬼最近");
    T.win(win);
    delete g.layouts; delete g.times;
    const tab = ids.map(id => {
      const ok = g.correct?.[id] ?? g.pos[id] / (g.step || 1);
      return { id, n: g.pos[id] - g.gp, ok, no: g.n - ok, dead: +!!g.dead[id] };
    }).sort((a,b) => b.n - a.n);
    T.end({ how: "ghost", out: win, lose, win, tab });
  },
  bot(T, g, id) {
    if (g.ph !== "ask" || !g.ids.includes(id) || id in g.v) return;
    const pick = T.rnd(100) < 64 ? g.ok : (g.ok + 1 + T.rnd(3)) % 4;
    return ["ans", g.layouts?.[id]?.indexOf(pick) ?? pick, 1350 + T.rnd(2200)];
  },
};
