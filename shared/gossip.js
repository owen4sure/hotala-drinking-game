// 說誰壞話：每個人一題只有自己看得到的「你覺得誰…」，點一個在場的人。被點的喝了才看得到題目，不喝就賭會不會被掀開
import { GOSSIP } from "./content.js";
export const PICK = 40, THINK = 15, FLIP = 2600, READ = 5000, ASH = 3200;
// 會被掀開的機率：三成起跳，全部的人都起鬨就是七成
export const odds = (boo, all) => 30 + Math.round(40 * Math.min(1, boo / Math.max(1, all)));
export const gossip = {
  n: "說誰壞話", f: "talk", min: 3, mins: 4, clip: 1, d: "偷偷點一個人，換他決定要不要掀開題目。",
  lead: 3,
  how: ["看秘密題目偷偷點名，不能點自己。", "被點可喝一口公開題目。", "也能裝沒事，掀開才喝兩口。",
    "公布誰點誰，先不說題目。", "連線十五秒沒選就算裝沒事。", "連線起鬨越多，越容易掀開。", "沒掀開就保密，起鬨的各喝一口。", "被點每局最多三口，起鬨另算兩口。"], lc: "一支手機不能起鬨，被掀開的機率固定一半。",
  start(T) { const ids = [...T.ids]; return { ph: "pick", ids, Q: Object.fromEntries(ids.map(i => [i, T.draw("gossip", GOSSIP)])), to: {}, L: [], i: 0, ...(T.local ? {} : { endAt: T.now() + PICK * 1000, len: PICK, due: T.now() + PICK * 1000 + 700 }) }; },
  need: (T, g) => g.ph === "pick" ? g.ids.filter(i => T.on(i)) : null,
  hide(g, id) {
    if (g.ph === "pick") { g.q = g.Q[id]; g.pick = g.to[id]; } else g.L = g.L.map((e, k) => k < g.i || k === g.i && g.ph === "show" ? e.r === "buy" || e.r === "bust" || e.p === id ? e : { ...e, q: undefined } : k === g.i ? { p: e.p, x: e.x } : 0);
    delete g.Q; delete g.to; delete g.sp;
  },
  act(T, g, p, a, x) {
    if (a === "pick" && g.ph === "pick" && g.ids.includes(p) && x !== p && g.ids.includes(x) && T.on(x)) { g.to[p] = x; g.v[p] = 1; return; }
    const e = g.L[g.i]; if (!e) return;
    if (g.ph === "name") {
      const me = T.local || p === e.x;
      if (a === "boo" && !T.local && p !== e.x) { g.v[p] = 1; return; }
      if (a === "buy" && me) { e.r = "buy"; e.n = this.sip(T, g, [e.x], 1, "想看題目", 3, "x")[e.x] || 0; return this.show(T, g); }
      if (a === "bet" && me) return this.flip(T, g);
    }
    if (a === "more" && g.ph === "show" && T.now() - g.since > 1500) this.next(T, g);
  },
  // 一局裡每個人最多喝幾口。被點的三口，起鬨的兩口，喝滿就只看戲
  sip(T, g, ids, n, why, cap, k) { const S = g.sp ||= {}, ns = {}; for (const i of ids) { const key = k + i, m = Math.min(n, cap - (S[key] || 0)); if (m > 0) { ns[i] = m; S[key] = (S[key] || 0) + m; } } if (Object.keys(ns).length) T.pour(ns, why); return ns; },
  pct: (T, g) => T.local ? 50 : odds(Object.keys(g.v).length, T.ids.length - 1),
  // 大家都點好了：洗牌，一個一個來。沒點的人這一輪就算了
  open(T, g) { if (g.ph !== "pick") return; const L = T.shuf(Object.keys(g.to)).map(p => ({ p, x: g.to[p], q: g.Q[p] })); g.L = L; g.i = -1; this.next(T, g); },
  next(T, g) {
    let i = g.i + 1; while (g.L[i] && (!T.on(g.L[i].x) || !T.P(g.L[i].p))) i++;
    if (!g.L[i]) return this.fin(T, g);
    T.go({ ph: "name", i, t: g.L[i].x, v: {}, Q: {}, to: {}, endAt: T.local ? 0 : T.now() + THINK * 1000, len: THINK, due: T.local ? 0 : T.now() + THINK * 1000 + 500 });
  },
  // 結果等牌抖完才決定，不會先傳到誰的手機上
  flip(T, g) { T.go({ ph: "flip", bo: Object.keys(g.v).filter(i => i !== g.L[g.i].x), pc: this.pct(T, g), v: {}, endAt: 0, due: T.now() + FLIP }); },
  show(T, g) { T.go({ ph: "show", v: {}, endAt: 0, due: T.local ? 0 : T.now() + (g.L[g.i].r === "safe" ? ASH : g.L[g.i].r === "buy" ? 4300 : READ) }); },
  tick(T, g) {
    if (g.ph === "pick") return this.open(T, g); if (g.ph === "name") return this.flip(T, g);
    if (g.ph === "flip") { const e = g.L[g.i]; e.r = T.rnd(100) < g.pc ? "bust" : "safe"; if (e.r === "bust") e.n = this.sip(T, g, [e.x], 2, "被掀開了", 3, "x")[e.x] || 0; else { T.win([e.x]); const L = (g.bo || []).filter(i => T.on(i)); e.bz = Object.keys(this.sip(T, g, L, 1, "起鬨失敗", 2, "b")); } return this.show(T, g); }
    this.next(T, g);
  },
  fin(T, g) {
    const L = g.L.filter(e => e.r).map(e => e.r === "safe" ? { p: e.p, x: e.x, r: e.r } : e), n = {}; g.L.forEach(e => { if (T.P(e.x)) n[e.x] = (n[e.x] || 0) + 1; });
    /* 沒掀開的題目不能從題號查回來 */ const open = L.map(e => e.q).filter(Boolean); T.S.lq = (T.S.lq || []).filter(([k, i]) => k !== "gossip" || open.includes(GOSSIP[i]));
    T.end({ lose: [], L, Q: null, to: null, tab: Object.entries(n).map(([id, k]) => ({ id, n: k })).sort((a, b) => b.n - a.n) });
  },
  gone(T, g, id) {
    delete g.v[id]; if (g.ph === "pick") { delete g.to[id]; for (const p in g.to) if (g.to[p] === id) { delete g.to[p]; delete g.v[p]; } return; }
    if (g.t === id) { if (g.ph === "show") g.t = null; else this.next(T, g); }
  },
  bot(T, g, id) {
    if (g.ph === "pick") return g.ids.includes(id) && !(id in g.v) ? ["pick", T.pick(g.ids.filter(i => i !== id && T.on(i))), 2200 + T.rnd(7000)] : null;
    if (g.ph !== "name") return null;
    if (g.L[g.i].x === id) return [T.rnd(5) < 2 ? "buy" : "bet", null, 5200 + T.rnd(3000)];
    return id in g.v || (id.charCodeAt(id.length - 1) + g.i) % 2 ? null : ["boo", null, 900 + T.rnd(3400)];
  },
};
