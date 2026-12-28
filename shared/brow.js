// 貼額頭：手機貼在額頭上，自己看不到詞；搭檔用說的、用演的讓他猜。點頭算猜對，仰頭跳過
import { BROW } from "./content.js";
export const CATS = BROW.map(c => c[0]), PREP = 5, FOUL = 2, REST = 9;
// 誰猜、誰演。五個人以下圍成一圈，每人猜一次、演一次；六個人以上兩兩一組，單數的最後一個找第一個人演
export function pairs(o) {
  if (o.length <= 5) return o.map((p, i) => ({ t: p, by: [o[(i + 1) % o.length]] }));
  const L = []; for (let i = 0; i < o.length; i += 2) L.push({ t: o[i], by: [o[i + 1] ?? o[0]] }); return L;
}
// 兩隊輪流，每隊猜一樣多次，整隊一起演
export function rounds(A, B) { const n = Math.max(2, Math.min(3, Math.max(A.length, B.length))), L = []; for (let i = 0; i < n; i++) for (const T of [A, B]) L.push({ t: T[i % T.length], by: T.filter(p => p !== T[i % T.length]) }); return L; }

// 點頭偵測。只看螢幕朝上還是朝下，跟手機橫拿、直拿、左橫右橫都無關。
// up 是「天空方向」在手機座標裡的三個分量：x 右、y 上、z 螢幕正面
export const sky = (b, g) => { const B = b * Math.PI / 180, G = g * Math.PI / 180; return [-Math.cos(B) * Math.sin(G), Math.sin(B), Math.cos(B) * Math.cos(G)]; };
// 低頭讓螢幕朝地板是猜對，仰頭讓螢幕朝天花板是跳過。一定要先回正才算下一次，手機剛拿起來的晃動也不會誤判
export function nod() {
  // 每個人額頭的斜度、拿法都不一樣：頭擺正時慢慢記住那個角度，點頭仰頭都跟它比
  let armed = false, side = 0, since = 0, calm = 0, last = -9e9, mid = .1, pt = null, set = false; // set：第一次擺正半秒，量好角度才開始算
  return (z, t) => {
    const dt = pt === null ? 0 : Math.min(100, t - pt), d = z - mid, s = d < -.43 ? 1 : d > .43 ? -1 : 0; pt = t;
    if (Math.abs(d) < (set ? .3 : .6)) mid = Math.max(-.3, Math.min(.45, mid + d * (1 - Math.exp(-dt / (set ? 2500 : 150)))));
    if (Math.abs(d) < .3) { if (!calm) calm = t; if (t - calm > 450) set = true; if (set && t - calm > 120 && t - last > 350) armed = true; } else calm = 0;
    if (s !== side) { side = s; since = t; }
    if (!armed || !s || t - since < 70) return 0;
    armed = false; last = t; calm = 0; return s;
  };
}
const good = L => L.filter(x => x === 1).length;
export const brow = {
  n: "貼額頭", f: "party", min: 2, mins: 6, clip: 1, cv: 1, tm: [0, "rand", "pick"], o: ["兩人一組", "隨機分隊", "自己選隊"], d: "手機貼在額頭上，搭檔用說的、用演的，讓你猜出上面的詞。",
  lead: 3,
  how: ["手機橫貼額頭，螢幕朝外猜題。", "猜對低頭，跳過抬頭，再回正。", "最低分各喝一口，全同分免喝。",
    "搭檔用說的或演的，禁外文和題中字。", "搭檔也能按，記錯了結束時能改。", "猜和演都算分，兩人玩只算自己猜的。", "個人比平均，分隊比總分。", "八人起連線玩快局，每人猜十五秒。", "這時分隊比平均。", "快局個人賽三人以上同墊底免喝。"],
  start(T) {
    const ids = [...T.ids], s = T.split(), fast = !T.local && ids.length >= 8;
    const order = s ? [] : T.shuf(ids);
    // 大桌每人猜一次，分隊人數不同時按每人平均結算。
    const L = !fast ? (s ? rounds(T.shuf(s.A), T.shuf(s.B)) : pairs(order))
      : s ? [T.shuf(s.A), T.shuf(s.B)].flatMap((team, side) =>
        team.map((t, i) => ({ t, by: team.filter(p => p !== t), seat: 2 * i + side }))).sort((a, b) => a.seat - b.seat)
      : order.map((t, i) => ({ t, by: [order[(i + 1) % order.length]] }));
    const len = fast ? 15 : s || ids.length < 4 ? 60 : 45;
    return { ids, ...(s || {}), L, k: 0, len, ...(fast && { quick: true }), got: Object.fromEntries(ids.map(i => [i, [0, 0]])), pt: [0, 0], log: [], ...this.turn(T, L, 0, s) };
  },
  // 輪到第 k 組。猜的人走了就跳過；演的人走了就請旁邊的人幫忙
  turn(T, L, k, s) {
    while (k < L.length && !T.on(L[k].t)) k++; if (k >= L.length) return null;
    const t = L[k].t, mate = s?.A ? (s.A.includes(t) ? s.A : s.B) : null; let by = (mate ? mate.filter(i => i !== t) : L[k].by).filter(i => T.on(i)); if (!by.length) by = mate ? [] : [T.next(t)].filter(i => i !== t); if (mate && !by.length) return this.turn(T, L, k + 1, s);
    const pickSec = T.local ? 0 : L.length >= 8 ? 5 : 12;
    return { ph: "ready", k, t, by, pickSec, cat: null, ops: T.shuf(CATS.map((_, i) => i)).slice(0, 4), q: [], hit: [], fw: {}, fx: null, endAt: 0, due: pickSec ? T.now() + pickSec * 1000 : 0 };
  },
  deal(T, g) { while (g.q.length < g.hit.length + 3) g.q.push(T.draw("brow" + g.cat, BROW[g.cat][1])); },
  hide(g, id, T) {
    delete g.at; delete g.who; g.nl = g.L.length; g.nx = g.L[g.k + 1]?.t; delete g.L;
    // 大螢幕不放詞：猜的人可能正對著它。其他人的手機看得到現在這一個，看不到下一個
    if (g.ph === "play" && id !== g.t && T.S.mode !== "local") g.q = g.q.slice(0, g.hit.length + (g.ids.includes(id) || T.on(id) ? 1 : 0)); if (g.ph === "count") g.q = [];
  },
  act(T, g, p, a, x) {
    const one = T.local, now = T.now();
    if (g.ph === "ready" && a === "cat" && (one || p === g.t) && g.ops.includes(x)) return this.pickCat(T, g, x);
    if (g.ph === "recap" && a === "more" && (one || p === g.t || g.by.includes(p) || p === T.S.host)) return this.tick(T, g);
    // 感應誤判：猜的人或演的人點一下那個詞，對的改成沒猜到、沒猜到的改成對。全桌都看得到誰改了
    if (g.ph === "recap" && a === "fix" && (one || p === g.t || g.by.includes(p)) && Number.isInteger(x) && x >= 0 && x < g.hit.length) { g.hit[x] = g.hit[x] === 1 ? 0 : 1; (g.fx ||= {})[x] = p; g.n = good(g.hit); if (!one) g.due = Math.max(g.due, Math.min(now + 6000, g.till ?? Infinity)); return; }
    if (g.ph !== "play" || !Array.isArray(x) && a === "mark") return;
    // 編號對不上就是慢了一步，兩支手機同時按也只算一次
    if (a === "mark" && (one || p === g.t || g.by.includes(p)) && x[0] === g.hit.length) { if (now - (g.at || 0) < (g.who === p ? 250 : 900)) return; g.hit.push(x[1] ? 1 : 0); g.at = now; g.who = p; this.deal(T, g); }
    if (a === "foul" && !one && T.on(p) && p !== g.t && !g.by.includes(p) && x === g.hit.length && (g.fw[p] || 0) < FOUL) { g.fw[p] = (g.fw[p] || 0) + 1; g.hit.push(2); g.at = now; g.who = p; this.deal(T, g); }
  },
  pickCat(T, g, x) {
    const due = T.now() + (g.ids.length >= 8 && !T.local ? 3 : PREP) * 1000;
    T.go({ ph: "count", cat: x, endAt: due, due });
  },
  open() {},
  bk: g => g.hit.length,
  bot(T, g, id) {
    if (g.ph === "ready") return id === g.t ? ["cat", T.pick(g.ops), 1800 + T.rnd(1500)] : null;
    return g.ph === "play" && g.by[0] === id ? ["mark", [g.hit.length, T.rnd(4) ? 1 : 0], 1800 + T.rnd(6000)] : null;
  },
  tick(T, g) {
    if (g.ph === "ready") return this.pickCat(T, g, T.pick(g.ops));
    if (g.ph === "count") { this.deal(T, g); return T.go({ ph: "play", at: 0, endAt: T.now() + g.len * 1000, due: T.now() + g.len * 1000 + 350 }); }
    if (g.ph === "play") {
      return T.go({ ph: "recap", n: good(g.hit), q: g.q.slice(0, g.hit.length + 1), endAt: 0, due: T.local ? 0 : T.now() + (g.quick ? 3 : g.hit.length <= 10 && !g.hit.includes(2) ? (g.ids.length >= 8 ? 4 : 6) : REST) * 1000, till: T.now() + 25000 });
    }
    if (g.ph === "recap") {
      const n = g.n; if (g.A) g.pt[g.A.includes(g.t) ? 0 : 1] += n; for (const i of [g.t, ...(g.A || g.ids.length < 3 ? [] : g.by)]) { const s = g.got[i] ||= [0, 0]; s[0] += n; s[1]++; }
      g.log.push({ t: g.t, by: g.by, cat: g.cat, n }); T.best(g.t, "brow", n); if (n) T.win(g.A ? [g.t] : [g.t, ...g.by]);
    }
    const z = this.turn(T, g.L, g.k + 1, g); if (z) return T.go(z); this.fin(T, g);
  },
  fin(T, g) {
    const avg = i => { const s = g.got[i]; return s?.[1] ? s[0] / s[1] : null; }, ids = g.ids.filter(i => T.P(i));
    if (g.A) { const scores = g.quick ? [g.pt[0] * g.B.length, g.pt[1] * g.A.length] : g.pt;
      const [a, b] = scores, w = a === b ? null : a > b ? 0 : 1, lose = w === null ? [] : (w ? g.A : g.B).filter(i => T.P(i)); if (lose.length) T.drink(lose, 1, "猜得比較少"); return T.end({ lose, winner: w }); }
    const L = ids.filter(i => avg(i) !== null), v = L.map(avg), lo = Math.min(...v), hi = Math.max(...v), lose = !L.length || lo === hi ? [] : L.filter(i => avg(i) === lo);
    if (g.quick && lose.length > 2) lose.length = 0;
    if (lose.length) T.drink(lose, 1, "默契最差"); T.end({ lose, tab: L.map(id => ({ id, n: Math.round(avg(id) * 10) / 10 })).sort((a, b) => b.n - a.n) });
  },
  gone(T, g, id) {
    if (g.A && [g.A, g.B].some(L => L.filter(i => i !== id && T.on(i)).length < 2)) { const uneven = this.tm[T.S.opt.brow || 0] === "pick" && T.ids.length > 3; if (T.S.cup || uneven) { T.pause(); if (!T.S.cup) T.S.lob = "brow"; return; } /* 自己選的隊只剩一個人，沒人能演給他看：回去重新分隊 */ return T.begin("brow"); }
    if (g.ph === "recap") return; if (id !== g.t) { g.by = g.by.filter(i => i !== id); if (!g.by.length && !g.A) g.by = [T.next(g.t)].filter(i => i !== g.t); return; }
    if (g.ph === "play") { g.due = T.now() + 1; g.endAt = T.now(); return; } const z = this.turn(T, g.L, g.k + 1, g); if (z) T.go(z); else if (g.log.length) this.fin(T, g); else T.begin("brow");
  },
};
