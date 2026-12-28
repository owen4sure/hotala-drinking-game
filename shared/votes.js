// 三款投票遊戲：誰最有可能（可以上訴）、我從來沒有（猜人數）、少數決（可以換邊）
import * as C from "./content.js";
export const OPEN = 2300;
const tops = v => { const c = {}; Object.values(v).forEach(x => c[x] = (c[x] || 0) + 1); const m = Math.max(0, ...Object.values(c)); return Object.keys(c).filter(k => c[k] === m); };
// 舉證的人不知道講什麼時的提示
export const PROOF = ["說說你親眼看過哪一次", "時間、地點、還有誰在場", "你上次看到他這樣是什麼時候？", "用一句話說服沒投他的人", "學他當時的樣子", "先講結論，再講故事", "有照片或對話紀錄可以拿出來", "講一件他以為大家忘記的事", "證人輪流講，一人一句", "想一件連他自己都不能反駁的事", "講最誇張的那一次", "舉不出來就說「直覺」，看大家信不信"];
const clock = (T, s, d = 0) => T.local ? { endAt: 0, due: 0 } : { endAt: T.now() + d + s * 1000, len: s, due: T.now() + d + s * 1000 + 700 };

export const likely = {
  n: "誰最有可能", f: "talk", min: 3, mins: 3, d: "投票選出最有可能的人。不服就讓旁人評評理。",
  lead: 3,
  how: ["投給最像的人，也能投自己。", "最高票各喝一口，獨得可不服。", "翻案證人各喝一口，敗訴你喝兩口。",
    "並列最高票各喝一口，不能上訴。", "自投獨得最高票，就挑人陪喝。", "不服就請投你的人舉證。", "除你和證人外，其他人來判。", "過半票喊冤，證人各喝一口。", "沒過半你喝兩口，沒人能判只喝一口。", "連線二十秒沒選，就算認了。"],
  start(T) { return { ph: "pick", q: T.draw("likely", C.LIKELY) }; },
  // 陪審團：不是當事人，也沒有投他
  jury: (T, g) => T.ids.filter(i => i !== g.t && g.vt?.[i] !== g.t),
  need(T, g) { return g.ph === "pick" ? T.ids : g.ph === "plea" || g.ph === "pal" ? [g.t] : g.ph === "jury" && !T.local ? this.jury(T, g) : null; },
  act(T, g, p, a, x) {
    if (g.ph === "pick") { if (a === "vote" && T.ids.includes(x)) g.v[p] = x; return; }
    if (g.ph === "pal") { if (p === g.t && a === "pal" && x !== p && T.ids.includes(x)) { T.drink([p, x], 1, "有自知之明"); T.end({ lose: [p, x], vd: "pal", n: 1 }); } return; }
    if (g.ph === "plea") { if (p !== g.t) return; if (a === "own") return this.fin(T, g, "own"); if (a === "no") { if (!this.jury(T, g).length) return this.fin(T, g, "iron"); T.go({ ph: "jury", v: {}, ev: T.pick(PROOF), ...clock(T, 75) }); } return; }
    if (g.ph === "jury" && a === "judge" && (x === 0 || x === 1)) { if (T.local) return this.fin(T, g, x ? "win" : "lost"); if (this.jury(T, g).includes(p)) g.v[p] = x; }
  },
  open(T, g) {
    if (g.ph === "jury") { const y = Object.values(g.v), w = y.filter(Boolean).length; return this.fin(T, g, w * 2 > y.length ? "win" : "lost"); }
    if (g.ph !== "pick") return this.fin(T, g, "own");
    const t = tops(g.v); if (t.length !== 1 || !T.on(t[0])) { T.drink(t, 1, "最高票"); return T.end({ lose: t, vt: g.v, n: 1, vd: "tie" }); }
    T.go({ ph: g.v[t[0]] === t[0] ? "pal" : "plea", t: t[0], vt: g.v, v: {}, ...clock(T, 20, OPEN) });
  },
  // own 認了、iron 沒有人可以判、win 翻案、lost 翻案失敗
  fin(T, g, vd) {
    const by = T.ids.filter(i => g.vt[i] === g.t && i !== g.t), lose = vd === "win" ? by : [g.t], n = vd === "lost" ? 2 : 1; T.drink(lose, n, { own: "自己認了", iron: "罪證確鑿", win: "冤枉好人", lost: "上訴失敗" }[vd]); if (vd === "win") T.win([g.t]);
    T.end({ lose, n, vd, jr: g.ph === "jury" ? { ...g.v } : {} });
  },
  tick(T, g) { this.open(T, g); },
  gone(T, g, id) { delete g.v[id]; if (g.ph === "pick") { for (const k in g.v) if (g.v[k] === id) delete g.v[k]; } else if (id === g.t) return T.begin("likely"); else if (g.ph === "jury" && !T.local && !this.jury(T, g).length) this.fin(T, g, "own"); },
  bot(T, g, id) {
    if (g.ph === "pick") return id in g.v ? null : ["vote", T.any]; if (g.ph === "pal") return id === g.t ? ["pal", T.pick(T.ids.filter(i => i !== id)), OPEN + 1500 + T.rnd(2000)] : null;
    if (g.ph === "plea") return id === g.t ? [T.rnd(5) < 3 ? "no" : "own", null, OPEN + 1500 + T.rnd(2500)] : null; return g.ph === "jury" && !(id in g.v) && this.jury(T, g).includes(id) ? ["judge", T.rnd(2), 5000 + T.rnd(5000)] : null;
  },
};

export const never = {
  n: "我從來沒有", f: "talk", min: 2, mins: 2, d: "選有沒有做過，再猜幾人做過。結算時公開每個人的答案。",
  lead: 3,
  how: ["偷選有沒有做過，再猜幾人做過。", "做過又沒猜中，喝一口。", "猜得最遠且差兩人以上，也喝一口。",
    "兩三人交卷且有人做過時，最遠只差一人也算。",
    "自己也算，先開人數再逐個揭曉。", "並列最遠一起算，每人最多一口。", "兩步都答完才算交卷。"],
  start(T) { return { ph: "pick", q: T.draw("never", C.NEVER), a: {}, ct: {} }; }, need: T => T.ids,
  act(T, g, p, a, x) {
    g.a ??= {}; g.ct ??= {}; if (p in g.v) return; if (a === "vote") g.a[p] = +x ? 1 : 0; if (a === "undo") delete g.a[p];
    if (a === "cnt" && p in g.a && Number.isInteger(x) && x >= g.a[p] && x <= T.ids.length - 1 + g.a[p]) { g.ct[p] = x; g.v[p] = 1; }
  },
  hide(g, id) { g.my = g.a?.[id]; delete g.a; delete g.ct; },
  open(T, g) {
    const v = Object.fromEntries(Object.entries(g.a).filter(([i]) => i in g.v)), /* 還沒猜完人數的不算交卷 */ ct = g.ct, P = Object.keys(v), cn = P.filter(i => v[i]).length, off = i => i in ct ? Math.abs(ct[i] - cn) : 0, m = Math.max(0, ...P.map(off)), /* 兩三個人怎麼猜都差不到兩個，差一個就算 */ far = m > (P.length < 4 && cn ? 0 : 1) ? P.filter(i => off(i) === m) : [], hit = P.filter(i => ct[i] === cn), did = P.filter(i => v[i] && !hit.includes(i)), lose = P.filter(i => did.includes(i) || far.includes(i));
    if (lose.length) T.drink(lose, 1, !did.length ? "猜得太離譜" : far.some(i => !v[i]) ? "做過，或猜太離譜" : "真的做過"); T.win(hit); T.end({ lose, v, ct, cn, hit, far });
  },
  gone(T, g, id) { delete g.v[id]; if (g.a) { delete g.a[id]; delete g.ct[id]; /* 人少了，猜的數字已經不可能，請他重猜 */ for (const i in g.ct) if (g.ct[i] > T.ids.length - 1 + g.a[i]) { delete g.ct[i]; delete g.v[i]; } } },
  bk: (g, id) => g.a && id in g.a ? 1 : 0,
  bot: (T, g, id) => id in g.v ? null : !g.a || !(id in g.a) ? ["vote", T.rnd(2)] : ["cnt", g.a[id] + T.rnd(T.ids.length)],
};

export const minor = {
  n: "少數決", f: "talk", min: 3, mins: 2, d: "二選一，人少的那邊喝。連線兩邊都有票就能換邊。",
  localHow: ["偷偷選一邊，盡量跟大家選一樣。", "少數那邊各喝一口。", "平手全桌各一口，全選同邊免喝。"],
  lead: 3,
  how: ["偷選一邊，盡量跟大家選一樣。", "少數那邊各喝一口。", "有人換進少數，整邊改喝兩口。",
    "連線兩邊都有票，先看票數再決定。", "四十秒內能換一次，沒按就留著。", "平手全桌各一口，全選同邊免喝。"], lc: "一支手機選完直接開票，沒有換邊。",
  start(T) { return { ph: "pick", q: T.draw("minor", C.MINOR) }; }, need: (T, g) => g.ph === "swap" ? T.ids.filter(i => i in g.fst) : T.ids,
  act(T, g, p, a, x) { if (a !== "vote" || x !== 0 && x !== 1) return; if (g.ph === "swap" && (!(p in g.fst) || p in g.v)) return; g.v[p] = x; },
  hide(g, id) { g.v = Object.fromEntries(Object.entries(g.v).map(([k, v]) => [k, k === id ? v : 9])); if (g.fst) { g.my = g.fst[id]; delete g.fst; } },
  open(T, g) {
    if (g.ph === "swap") { const v = {}, mv = {}; for (const i in g.fst) { const m = g.v[i] === 1 ? 1 : 0; v[i] = g.fst[i] ^ m; if (m) mv[i] = 1; } return this.fin(T, v, mv); }
    const n = [0, 1].map(z => Object.values(g.v).filter(x => x === z).length); if (T.local || !n[0] || !n[1]) return this.fin(T, g.v, {});
    T.go({ ph: "swap", fst: g.v, cnt: n, v: {}, ...clock(T, 40) });
  },
  fin(T, v, mv) {
    const s = [0, 1].map(z => Object.keys(v).filter(i => v[i] === z)), tie = s[0].length === s[1].length, lose = !s[0].length || !s[1].length ? [] : tie ? [...s[0], ...s[1]] : s[0].length < s[1].length ? s[0] : s[1], n = !tie && lose.some(i => mv[i]) ? 2 : 1;
    if (lose.length) { T.drink(lose, n, tie ? "平手" : n > 1 ? "換邊還站錯" : "站錯邊"); T.win([...s[0], ...s[1]].filter(i => !lose.includes(i))); } T.end({ lose, v: Object.fromEntries(Object.entries(v).filter(([i]) => T.P(i))), mv, n, fst: null });
  },
  tick(T, g) { this.open(T, g); },
  // 換邊的時候有人走，他那一票留著：票數一變，大家就知道他選哪邊
  gone(T, g, id) { if (!g.fst) { delete g.v[id]; return; } if (Object.keys(g.fst).filter(i => T.on(i)).length < 2) return T.begin("minor"); },
  bot(T, g, id) { if (id in g.v) return null; if (g.ph === "pick") return ["vote", T.rnd(2)]; if (!(id in g.fst)) return null; const few = g.cnt[g.fst[id]] < g.cnt[1 - g.fst[id]]; return ["vote", T.rnd(10) < (few ? 6 : 2) ? 1 : 0, 2500 + T.rnd(5000)]; },
};
