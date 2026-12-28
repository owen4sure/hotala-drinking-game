// 誰偷喝：每人一張身分牌，晚上同時動手腳，天亮討論，投一次票就結束
export const ROLE = {
  thief: ["偷喝的", "別讓任何偷喝的人出局。落單時能偷看一張底牌。"],
  cam: ["看監視器的", "晚上可以看一個人的牌，或看兩張沒人拿的牌。"],
  swap: ["換牌的", "晚上可以跟一個人換牌，換完看自己的新身分。"],
  mix: ["亂換的", "晚上可以把另外兩個人的牌對調，但自己看不到。"],
  drunk: ["喝茫的", "晚上要拿一張沒人拿的牌來換，自己也不知道換到什麼。"],
  pair: ["一起來的", "晚上知道另一個一起來的是誰。沒看到人，就是另一張沒人拿。"],
  goat: ["背鍋的", "被票選出局就獨贏。試著故意說漏嘴。"],
  guest: ["普通客人", "聽誰說漏嘴，找出偷喝的人。"],
};
export const deckOf = (n, goat = true) => {
  const L = ["thief", "thief", "cam", "swap", "mix"];
  if (n >= 4) L.push(goat ? "goat" : "guest"); if (n >= 5) L.push("drunk"); if (n >= 6) L.push("pair", "pair"); if (n >= 8) L.push("thief"); if (n >= 9) L.push("cam"); if (n >= 12) L.push("thief");
  while (L.length < n + 3) L.push("guest"); return L.sort((a, b) => Object.keys(ROLE).indexOf(a) - Object.keys(ROLE).indexOf(b));
};
const NIGHT = 45, VOTE = 45, talkSec = n => Math.min(110, 75 + n * 10), clock = (T, s) => ({ endAt: T.now() + s * 1000, due: T.now() + s * 1000 + 1500 });
const mid = x => Number.isInteger(x) && x >= 0 && x < 3;
// 這個身分晚上能不能這樣做
export function legal(g, p, x) {
  const k = g.card0[p], o = i => g.ids.includes(i) && i !== p;
  if (k === "thief") return g.ids.some(i => i !== p && g.card0[i] === "thief") ? x === 1 : mid(x);
  if (k === "cam") return Array.isArray(x) && (x.length === 1 && o(x[0]) || x.length === 2 && mid(x[0]) && mid(x[1]) && x[0] !== x[1]);
  if (k === "swap") return x === 0 || o(x);
  if (k === "mix") return x === 0 || Array.isArray(x) && x.length === 2 && o(x[0]) && o(x[1]) && x[0] !== x[1];
  if (k === "drunk") return mid(x);
  if (k === "pair") return x === 1;
  return o(x); // 沒能力的人選一個第一眼最可疑的，才不會被看出來沒事做
}
// 先看牌，再照 換牌、亂換、喝茫 的順序動手。info 是每個人自己知道的事，log 是最後攤牌用的
export function resolve(g) {
  const card = { ...g.card0 }, m = [...g.mid0], info = {}, log = [], who = k => g.ids.filter(i => g.card0[i] === k), v = i => g.v[i];
  for (const i of who("thief")) { const mates = who("thief").filter(q => q !== i); info[i] = { mates, see: !mates.length && mid(v(i)) ? [["m" + v(i), m[v(i)]]] : [] }; if (info[i].see.length) log.push([i, "peek", info[i].see]); }
  for (const i of who("pair")) info[i] = { mates: who("pair").filter(q => q !== i), see: [] };
  for (const i of who("cam")) { const x = v(i); info[i] = { see: !x ? [] : x.length === 1 ? [[x[0], g.card0[x[0]]]] : x.map(q => ["m" + q, m[q]]) }; if (x) log.push([i, "peek", info[i].see]); }
  for (const i of who("swap")) { const x = v(i); if (x) { [card[i], card[x]] = [card[x], card[i]]; info[i] = { with: x, now: card[i] }; log.push([i, "swap", x, card[i]]); } else info[i] = {}; }
  for (const i of who("mix")) { const x = v(i); if (x) { [card[x[0]], card[x[1]]] = [card[x[1]], card[x[0]]]; info[i] = { two: x }; log.push([i, "mix", x]); } else info[i] = {}; }
  for (const i of who("drunk")) { const x = v(i); if (mid(x)) { [card[i], m[x]] = [m[x], card[i]]; info[i] = { took: x }; log.push([i, "drunk", x, card[i]]); } else info[i] = {}; }
  for (const k of ["goat", "guest"]) for (const i of who(k)) info[i] = v(i) ? { hunch: v(i) } : {};
  return { card, mid: m, info, log };
}
export function judge(ids, card, votes) {
  const c = {}; Object.values(votes).forEach(x => c[x] = (c[x] || 0) + 1); const max = Math.max(0, ...Object.values(c)), hit = max >= 2 ? ids.filter(i => c[i] === max) : [], thief = ids.filter(i => card[i] === "thief"), goat = hit.filter(i => card[i] === "goat"), not = L => ids.filter(i => !L.includes(i));
  if (goat.length) return { how: "goat", c, hit, lose: not(goat), win: goat, n: 1 };
  if (thief.length) return hit.some(i => thief.includes(i)) ? { how: "caught", c, hit, lose: thief, win: not(thief).filter(i => card[i] !== "goat"), n: 2 } : { how: "escape", c, hit, lose: not(thief), win: thief, n: 1 };
  if (!hit.length) return { how: "none", c, hit, lose: [], win: ids, n: 0 };
  return { how: "wrong", c, hit, lose: ids.filter(i => hit.includes(votes[i])), win: hit, n: 1 };
}
const WHY = { goat: "被背鍋的騙了", caught: "偷喝被抓到", escape: "讓偷喝的跑了", wrong: "冤枉好人" };
export const sneak = {
  n: "誰偷喝", f: "wit", min: 3, keep: 3, phones: 1, mins: 5, d: "晚上照身分提示行動，天亮後討論誰偷喝了珍藏。",
  lead: 3,
  how: ["翻牌照提示行動，天亮投票抓偷喝的。", "抓到一個，偷喝的全喝兩口。", "沒抓到，偷喝以外各喝一口。",
    "桌上另有三張沒人拿的牌。", "天亮聊聊再投票，算最後身分。", "至少兩票才出局，最高票並列都算。", "沒人偷喝，投給出局者的才喝。", "背鍋的出局就獨贏，別人各一口。"],
  o: ["四人起有背鍋的", "沒有背鍋的"], oh: ["四人起才加背鍋牌，背鍋的人出局就獨贏。", "少一個搗蛋的，第一次玩比較好懂。"],
  start(T) { const ids = T.ids, deck = deckOf(ids.length, T.opt !== 1), L = T.shuf([...deck]); return { ph: "night", ids, deck, card0: Object.fromEntries(ids.map((i, k) => [i, L[k]])), mid0: L.slice(ids.length), claim: {}, ...clock(T, NIGHT) }; },
  need: (T, g) => g.ids.filter(i => T.on(i)),
  hide(g, id) {
    const my = g.ids.includes(id), k = my ? g.card0[id] : null; g.me = k; if (my && (k === "thief" || k === "pair")) g.mates = g.ids.filter(i => i !== id && g.card0[i] === k);
    g.info = my ? g.info?.[id] || null : null; delete g.card0; delete g.mid0; delete g.card; delete g.mid; delete g.log;
  },
  act(T, g, p, a, x) {
    if (!g.ids.includes(p)) return;
    if (a === "night" && g.ph === "night" && !(p in g.v) && legal(g, p, x)) g.v[p] = x;
    if (a === "claim" && (g.ph === "talk" || g.ph === "vote") && (x === null || g.deck.includes(x))) { g.claim = { ...g.claim }; if (x === null || g.claim[p] === x) delete g.claim[p]; else g.claim[p] = x; }
    if (a === "tovote" && g.ph === "talk") { if (p === T.S.host) this.vote(T, g); else g.v[p] = 1; }
    if (a === "vote" && g.ph === "vote" && g.ids.includes(x) && x !== p) g.v[p] = x;
  },
  vote(T, g) { T.go({ ph: "vote", v: {}, ...clock(T, VOTE) }); },
  open(T, g) {
    if (g.ph === "night") return T.go({ ph: "talk", ...resolve(g), first: T.pick(g.ids.filter(i => T.on(i))) || g.ids[0], v: {}, ...clock(T, talkSec(g.ids.length)) });
    if (g.ph === "talk") return this.vote(T, g);
    const r = judge(g.ids, g.card, g.v), lose = r.lose.filter(i => T.P(i)); if (lose.length) T.drink(lose, r.n, WHY[r.how]); T.win(r.win.filter(i => T.P(i)));
    T.end({ how: r.how, c: r.c, hit: r.hit, lose, win: r.win, votes: { ...g.v } });
  },
  tick(T, g) { this.open(T, g); },
  gone(T, g, id, nx, left) { if (!g.ids.includes(id)) return; /* 賊自己走了就沒得抓，重來一局 */ const thief = g.card && g.card[id] === "thief" && !g.ids.some(i => i !== id && T.on(i) && g.card[i] === "thief"); if (g.ids.filter(i => T.on(i)).length < 3 || left && (g.ph === "night" || thief)) return T.begin("sneak"); if (left) for (const k in g.v) if (g.v[k] === id) delete g.v[k]; },
  bot(T, g, id) {
    if (!g.ids.includes(id) || id in g.v) return null; const o = T.shuf(g.ids.filter(i => i !== id)), k = g.card0[id];
    if (g.ph === "vote") return ["vote", o[0], 2500]; if (g.ph !== "night") return null;
    return ["night", k === "thief" ? o.some(i => g.card0[i] === "thief") ? 1 : T.rnd(3) : k === "cam" ? T.rnd(2) ? [o[0]] : [0, 2] : k === "mix" ? [o[0], o[1]] : k === "drunk" ? T.rnd(3) : k === "pair" ? 1 : o[0], 2500];
  },
};
