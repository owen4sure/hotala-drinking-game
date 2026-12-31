import * as C from "./content.js";

export const deadline = (T, len = 12) => {
  const due = T.now() + len * 1000;
  return { due, endAt: due, len, raw: true };
};
export const missing = (T, g) => T.roster.filter(i => !(i in g.v));
export const ballot = {
  f: "talk", mins: 2, lead: 3, ballot: true, phones: true, min: 3,
  need: (T, g) => g.ph === "pick" ? T.ids : null,
  tick(T, g) { this.open(T, g); },
  hide(g, id) {
    if (id in g.v) g.receipt = g.v[id];
    g.v = Object.fromEntries(Object.keys(g.v).map(i => [i, 1]));
  },
  check(T, g) {
    if (T.ids.length < this.min) { T.closeRound(); return false; }
    if (Object.keys(g.v).length) return true;
    T.begin(T.S.game, g);
    return false;
  },
};

const candidates = (T, g, p) => T.ids.filter(i => i !== p && !g.rest?.includes(i));
export const likely = {
  ...ballot, phones: false, passMax: 4, n: "誰最有可能", d: "最像誰？投完看誰拿最多票。",
  how: ["讀完題目，點最像的朋友", "別成為全桌的首選就安全", "拿到最多票的人喝一口"],
  localHow: ["數三秒，一起指最像題目的朋友", "別被最多人指到就安全", "最多人指的人喝一口"],
  start(T, prev) {
    const q = T.draw("likely", C.LIKELY);
    if (T.local) return { ph: "point", q };
    return { ph: "pick", q, rest: prev.repeat || [], prior: prev.chosen || [], ...deadline(T) };
  },
  need(T, g) {
    if (g.ph === "tie") return g.chosen.filter(i => !g.miss.includes(i) && T.active(i));
    if (g.ph !== "pick") return null;
    const ids = T.ids, pool = ids.filter(i => !g.rest?.includes(i));
    return pool.length === 1 ? ids.filter(i => i !== pool[0]) : ids;
  },
  act(T, g, p, a, x) {
    if (g.ph === "point" && a === "point") return T.end({ lose: [], vt: {} });
    if (g.ph === "tie" && a === "tap" && g.chosen.includes(p) && !g.miss.includes(p) && T.now() >= g.goAt) g.v[p] = 1;
    if (g.ph === "pick" && a === "vote" && !(p in g.v) && candidates(T, g, p).includes(x)) g.v[p] = x;
  },
  gone() {},
  open(T, g) {
    if (g.ph === "tie") {
      const pool = g.chosen.filter(i => i in g.v);
      return this.finish(T, g, pool.length ? T.pick(pool) : undefined);
    }
    if (!this.check(T, g)) return;
    const totals = Object.fromEntries(T.roster.map(i => [i, Object.values(g.v).filter(v => v === i).length]));
    const high = Math.max(...Object.values(totals));
    const chosen = T.roster.filter(i => totals[i] === high);
    const result = { totals, chosen, miss: missing(T,g).filter(i => candidates(T,g,i).length), v: {} };
    if (chosen.length > 1) return T.go({ ...result, ph: "tie", goAt: T.now() + 900, ...deadline(T, 3), due: T.now() + 3000 + (T.travel || 0) });
    Object.assign(g, result);
    this.finish(T, g);
  },
  finish(T, g, first) {
    if (T.ids.length < 3) return T.closeRound();
    const chosen = g.chosen.filter(i => i !== first);
    const lose = T.roster.filter(i => g.miss.includes(i) || chosen.includes(i));
    if (lose.length) T.drink(lose, 1, "最高票");
    T.end({ chosen, v: {}, vt: {}, repeat: chosen.filter(i => g.prior?.includes(i)), first, lose, n: 1 });
  },
  bot(T, g, id) {
    if (g.ph === "tie") return g.chosen.includes(id) && !(id in g.v) && !g.miss.includes(id) ? ["tap", null, 1160 + T.rnd(740)] : null;
    if (id in g.v) return null;
    const pool = candidates(T,g,id);
    return pool.length ? ["vote", T.pick(pool)] : null;
  },
};

export const never = {
  ...ballot, n: "我從來沒有", d: "匿名答有沒有，再猜幾人做過。",
  how: ["點有沒有做過，再猜全桌做過的人數", "連自己也算，猜得最準的人贏", "人數猜得差最多的人喝一口"],
  start(T) { return { ph: "pick", q: T.draw("never", C.NEVER), ...deadline(T) }; },
  act(T, g, p, a, x) {
    if (a !== "vote" || p in g.v) return;
    // 舊手機只回傳有無，不代猜。
    if (x === 0 || x === 1) g.v[p] = x;
    else if (Array.isArray(x) && x.length === 2 && [0,1].includes(x[0]) &&
      Number.isInteger(x[1]) && x[1] >= 0 && x[1] <= T.roster.length) g.v[p] = x;
  },
  open(T, g) {
    if (!this.check(T, g)) return;
    const answers = Object.values(g.v), cn = answers.filter(x => (Array.isArray(x) ? x[0] : x) === 1).length;
    const diff = i => Array.isArray(g.v[i]) ? Math.abs(g.v[i][1] - cn) : -1;
    const far = Math.max(...T.roster.map(diff));
    const lose = T.roster.filter(i => !(i in g.v) || far > 0 && diff(i) === far);
    if (lose.length) T.drink(lose, 1, "猜得最遠");
    const best = Math.min(...T.roster.map(diff).filter(x => x >= 0));
    if (far > best) T.win(T.ids.filter(i => diff(i) === best));
    T.end({ lose, cn, answered: answers.length, miss: missing(T,g), v: {}, n: 1 });
  },
  bot(T, g, id) {
    if (id in g.v) return null;
    const yes = T.rnd(2), n = T.ids.length;
    const guess = T.rnd(2) ? T.rnd(n) : Math.round((T.rnd(n) + T.rnd(n)) / 2);
    return ["vote", [yes, yes + guess]];
  },
};

export const minor = {
  ...ballot, n: "站對邊", d: "猜朋友會選哪邊，跟多數就贏。",
  how: ["兩個選項，點人會比較多的那邊", "跟多數人選同一邊就贏", "人少那邊每人喝一口"],
  start(T, prev) { return { ph: "pick", unanimous: prev?.ph === "pick" && !!Object.keys(prev.v).length, q: T.draw("minor", C.MINOR), ...deadline(T) }; },
  act(T, g, p, a, x) {
    if (a !== "vote" || p in g.v || ![0,1].includes(x)) return;
    g.v[p] = x;
  },
  hide(g, id) { ballot.hide(g, id); delete g.seq; },
  open(T, g) {
    if (!this.check(T, g)) return;
    const ids = Object.keys(g.v), a = ids.filter(i => g.v[i] === 0).length, b = ids.length - a;
    const miss = missing(T, g);
    if ((!a || !b) && !miss.length) return T.begin("minor", g);
    const side = a === b ? T.rnd(2) : a < b ? 0 : 1;
    const lose = T.roster.filter(i => miss.includes(i) || g.v[i] === side);
    if (lose.length) T.drink(lose, 1, "站錯邊");
    T.win(ids.filter(i => g.v[i] !== side));
    delete g.seq;
    const order = T.shuf(ids);
    T.end({ lose, miss, order, v: Object.fromEntries(order.map(i => [i,g.v[i]])), tie: a === b, side, n: 1 });
  },
  bot(T, g, id) {
    if (id in g.v) return null;
    const roll = T.rnd(4000);
    return ["vote", roll < 2000 ? 0 : 1, 1500 + roll % 2000];
  },
};
