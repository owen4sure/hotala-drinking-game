// 酒桶魔王：全桌一起打。每回合偷偷選打、擋、集氣，魔王出的招會逼你們分工。
// 贏了，傷害最高的人指定一個人喝；輸了全桌喝。所以大家都想打，不想擋
export const HEARTS = 3, MAXR = 8, LIMIT = [15, 10], SHOW = 5200, CH = 2, INTRO = 6500;
// need(n)：這一招要幾個人做什麼才過得去
export const MV = {
  smash: { n: "拳頭砸下來", t: k => `至少 ${k} 個人擋`, x: "不夠就扣一顆心，全桌的氣也會散掉", need: n => Math.max(1, Math.ceil(n * .4)) },
  spike: { n: "全身長刺", t: k => k ? `最多 ${k} 個人打` : "誰都別打", x: "太多人打就扣一顆心", need: n => n < 2 ? 0 : Math.max(1, Math.floor(n * .4)) },
  gulp: { n: "大口補酒", t: k => `至少 ${k} 個人打`, x: "不夠他就會補血", need: n => Math.max(1, Math.ceil(n * .6)) },
  grab: { n: "伸手抓人", t: k => `別人要有 ${k} 個來擋`, x: "沒擋住，那個人停一回合", need: n => n > 6 ? 2 : 1 },
  nap: { n: "打瞌睡", t: () => "打下去傷害兩倍", need: () => 0 },
};
export const power = ch => 1 + (ch || 0) * 2; // 集一次氣，下一拳三倍；集兩次五倍
export const hpOf = n => n === 3 ? 24 : Math.round(n * 8.2 + 1);

// 一回合結束。回傳新的狀態和經過，不改原本的
export function settle({ on, v, mv, k, who, ch, hp, max, hearts }) {
  const L = a => on.filter(i => v[i] === a), hit = L("hit"), guard = L("guard"), dm = {}, c = { ...ch }; let sum = 0;
  for (const i of hit) { dm[i] = power(c[i]) * (mv === "nap" ? 2 : 1); sum += dm[i]; c[i] = 0; }
  for (const i of L("charge")) c[i] = Math.min(CH, (c[i] || 0) + 1);
  const helpers = guard.filter(i => i !== who).length, bad = mv === "smash" ? guard.length < k : mv === "spike" ? hit.length > k : mv === "gulp" ? hit.length < k : mv === "grab" ? on.includes(who) && helpers < k : false;
  hp = Math.max(0, hp - sum); let heal = 0, out = null;
  // 先算你們打的，倒了就贏
  if (hp > 0 && bad) { if (mv === "gulp") { heal = Math.min(max - hp, Math.ceil(max * .15)); hp += heal; } else if (mv === "grab") out = who; else { hearts--; /* 被拳頭砸到，集的氣全散。不然大家永遠不擋也會贏 */ if (mv === "smash") for (const i in c) c[i] = 0; } }
  return { hp, hearts, ch: c, dm, sum, bad, heal, out, hit, guard };
}
const act = (T, g) => g.ids.filter(i => T.on(i) && i !== g.out);
export const raid = {
  n: "酒桶魔王", f: "wit", min: 2, phones: 1, mins: 4, clip: 1, cv: 1, o: ["一般", "魔王生氣"], oh: ["", "血比較厚，每回合十秒，放慢時十五秒。"],
  d: "全桌聯手打魔王。打、擋、集氣，邊喊邊分工，就怕有人搶功。",
  lead: 3,
  how: ["看預告，分工打、擋或集氣。", "沒打倒魔王，全桌各喝一口。", "打贏由傷害最高的點人喝一口。",
    "集氣一次下拳三倍，兩次五倍。", "沒守住會扣心、散氣或讓他補血。", "被抓就停一回合，兩人玩不抓人。", "第三回合起可能只有你看到，快喊。", "三顆心用完，全桌各喝一口。", "八回合沒打倒，全桌也各喝一口。", "打贏由傷害最高的點一人喝一口。", "同分比誰擋得多，再平就抽籤。", "二十秒沒點名就隨機抽。"],
  start(T) { const ids = [...T.ids], max = Math.round(hpOf(ids.length) * (T.opt === 1 ? 1.2 : 1)); T.rmv = []; return { ph: "count", ids, seed: T.rnd(1e9), n: 0, hp: max, max, hearts: HEARTS, ch: {}, tot: {}, cnt: {}, out: null, mv: null, due: T.now() + INTRO }; },
  ask(T, g) {
    const n = g.n + 1; g.n = n; const A = act(T, g), H = T.rmv ||= [];
    // 招式不連著出一樣的；第一回合一定是最好懂的拳頭；人太少就不抓人
    const L = Object.keys(MV).filter(m => m !== H.at(-1) && (m !== "grab" || A.length > 2) && (m !== "nap" || n > 2 && !H.slice(-3).includes("nap"))), mv = n === 1 ? "smash" : T.pick(L); H.push(mv);
    // 第三回合開始，一半的回合只有一個人看得到。盡量輪流
    const up = A.filter(i => !T.P(i).off), fresh = up.filter(i => i !== g.last), seer = n > 2 && up.length > 1 && T.rnd(2) ? T.pick(fresh) : null; if (seer) g.last = seer;
    const s = LIMIT[T.S.opt.raid === 1 ? 1 : 0] * (T.S.slow ? 1.5 : 1);
    T.go({ ph: "ask", mv, k: MV[mv].need(A.length), who: mv === "grab" ? T.pick(A) : null, seer, v: {}, ev: null, len: s, due: T.now() + s * 1000 + 500 });
  },
  need: (T, g) => g.ph === "ask" ? act(T, g) : null,
  // 看得到的那個人離席或斷線了，就公開給大家看，不然沒人能問
  hide(g, id, T) { if (g.seer && (!T.on(g.seer) || T.P(g.seer).off)) g.seer = null; if (g.ph === "ask" && g.seer && g.seer !== id) { delete g.mv; delete g.k; delete g.who; } },
  act(T, g, p, a, x) {
    if (a === "do" && g.ph === "ask" && act(T, g).includes(p) && ["hit", "guard", "charge"].includes(x) && !(x === "charge" && (g.ch[p] || 0) >= CH)) g.v[p] = x;
    if (a === "pick" && g.ph === "pick" && p === g.t && x !== p && g.ids.includes(x) && T.on(x)) this.done(T, g, x);
  },
  open(T, g) {
    const on = act(T, g), was = { hp: g.hp, hearts: g.hearts }, r = settle({ ...g, on });
    for (const i of on) { const c = g.cnt[i] ||= { d: 0, h: 0, g: 0, z: 0 }; if (r.dm[i]) { c.d += r.dm[i]; c.h++; } else if (g.v[i] === "guard") c.g++; else if (!g.v[i]) c.z++; }
    T.go({ ph: "show", pk: Object.fromEntries(on.filter(i => g.v[i]).map(i => [i, g.v[i]])), ev: r, was, hp: r.hp, hearts: r.hearts, ch: r.ch, out: r.out, over: r.hp <= 0 ? 1 : r.hearts <= 0 || g.n >= MAXR ? 2 : 0, v: {}, due: T.now() + SHOW });
  },
  tick(T, g) {
    if (g.ph === "ask") return this.open(T, g);
    if (g.ph === "pick") return this.done(T, g, T.pick(g.ids.filter(i => i !== g.t && T.on(i))));
    if (g.ph === "show" && g.over === 2) { const lose = g.ids.filter(i => T.on(i)); T.drink(lose, 1, "被魔王灌倒"); return T.end({ how: g.hearts > 0 ? "time" : "dead", lose, sure: g.since, tab: this.tab(g) }); }
    if (g.ph === "show" && g.over) { const L = g.ids.filter(i => T.on(i)), t = this.top(T, g); if (L.length < 2) return T.end({ how: "win", lose: [], tab: this.tab(g) }); return T.go({ ph: "pick", t, v: {}, due: T.now() + 20000 }); }
    this.ask(T, g);
  },
  // 傷害最高的點名；一樣高就看誰擋得多，再一樣才抽籤
  top(T, g) { const L = g.ids.filter(i => T.on(i)), q = i => (g.cnt[i]?.d || 0) * 100 + (g.cnt[i]?.g || 0), m = Math.max(...L.map(q)); return T.pick(L.filter(i => q(i) === m)); },
  tab: g => g.ids.map(id => ({ id, d: 0, h: 0, g: 0, z: 0, ...g.cnt[id] })).sort((a, b) => b.d - a.d || b.g - a.g || (b.id === g.t) - (a.id === g.t)),
  done(T, g, x) { const lose = x ? [x] : []; T.drink(lose, 1, "被打倒魔王的人點名"); T.win(g.ids.filter(i => T.on(i) && i !== x)); T.end({ how: "win", by: g.t, lose, tab: this.tab(g) }); },
  gone(T, g, id) { if (g.ph === "pick" && id === g.t) { const L = g.ids.filter(i => T.on(i)); if (L.length < 2) return this.done(T, g, null); g.t = this.top(T, g); return; }
    // 中途來的人不能上場，原本在打的只剩一個就收局；還夠人就照現在的人數重算這招要幾個
    if (g.ids.filter(i => T.on(i)).length < 2) return T.pause(); if (g.ph === "ask" && g.mv !== "spike") g.k = Math.min(g.k, MV[g.mv].need(act(T, g).length)); },
  // 電腦會聽預告分工，但偶爾搶功
  bot(T, g, id) {
    if (g.ph === "pick") return g.t === id ? ["pick", T.pick(g.ids.filter(i => i !== id && T.on(i))), 2500] : null;
    if (g.ph !== "ask" || id in g.v || !act(T, g).includes(id)) return null; const A = act(T, g), n = A.length, at = 1800 + T.rnd(g.len * 380), c = g.ch[id] || 0, q = T.rnd(100);
    if (q < 12) return ["do", T.pick(c < CH ? ["hit", "guard", "charge"] : ["hit", "guard"]), at]; const i = (A.indexOf(id) + g.n * 3) % n, sw = g.mv;
    return ["do", sw === "smash" ? i < g.k ? "guard" : c ? "hit" : "charge" : sw === "spike" ? i < g.k ? "hit" : c < CH ? "charge" : "guard" : sw === "gulp" ? i < g.k ? "hit" : c < CH ? "charge" : "hit" : sw === "grab" ? id !== g.who && A.filter(j => j !== g.who).indexOf(id) < g.k ? "guard" : c ? "hit" : "charge" : "hit", at];
  },
};
