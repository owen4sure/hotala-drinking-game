// 知己（拍胸脯）、心電感應（猜左右保命）、深聊到打烊（我也是、幫忙追問）
import * as C from "./content.js";
export const FOLLOW = ["那時候你幾歲？", "後來呢？", "當下你心裡在想什麼？", "有誰知道這件事？", "如果再來一次，你會怎麼做？", "為什麼是今天想講？", "你最記得的一個畫面是什麼？", "對方現在還好嗎？", "這件事改變了你什麼？", "你有後悔嗎？", "那時候最需要聽到哪句話？", "你有跟他說過嗎？", "最好笑的部分是哪裡？", "最難的部分是哪裡？", "你花了多久才放下？", "現在想起來是什麼感覺？", "在座的誰最能懂？", "如果他現在走進來，你會說什麼？", "你覺得別人誤會了什麼？", "這像你平常的作風嗎？", "你從這件事學到什麼？", "講一個你沒說過的細節。", "你爸媽知道會怎麼說？", "十年前的你會相信嗎？", "十年後你還會在意嗎？", "有什麼是你到現在還沒想通的？", "你希望我們怎麼幫你？", "你那時候有假裝沒事嗎？", "如果拍成電影，誰來演你？", "用三個字形容當時的你。", "是什麼讓你撐過來的？", "你最感謝誰？", "可以再講慢一點嗎？我想聽。", "所以真正的答案是什麼？", "你怕什麼？", "如果沒有人會評價你，你會怎麼選？"];

export const know = {
  n: "知己", f: "talk", min: 2, mins: 3, d: "主角選真心話，其他人猜。很有把握就拍胸脯。",
  how: ["每一題有一個主角，他照實選，其他人猜他會選哪一個。", "猜錯的喝。全部猜錯，換主角喝，誰叫你藏這麼深。只有兩個人玩時，猜錯就是猜的人喝。", "很有把握就先拍胸脯再選。猜對了，主角陪喝一口。", "拍了胸脯還猜錯，只有你喝兩口，其他人都不用喝，主角也不用。"],
  start(T, prev) { return { ph: "pick", q: T.draw("know", C.KNOW), t: prev.t ? T.next(prev.t) : T.any, bd: {} }; }, need: T => T.ids,
  act(T, g, p, a, x) { if (a !== "vote") return; const [i, b] = Array.isArray(x) ? x : [+x, 0]; if (![0, 1, 2, 3].includes(i)) return; g.v[p] = i; (g.bd ||= {})[p] = b && p !== g.t ? 1 : 0; },
  // 等不到主角選，就換下一個人當主角
  fillIn(T, g) { if (!(g.t in g.v)) T.begin("know", g); },
  open(T, g) {
    if (!(g.t in g.v)) return; const o = Object.keys(g.v).filter(i => i !== g.t), bad = o.filter(i => g.v[i] !== g.v[g.t]), good = o.filter(i => !bad.includes(i)), bd = g.bd || {}, fall = bad.filter(i => bd[i]), sure = good.filter(i => bd[i]); o.forEach(i => T.knew(i, g.t, good.includes(i)));
    const deep = o.length > 1 && !good.length, lose = fall.length ? fall : deep ? [g.t] : sure.length ? [...bad, g.t] : bad, n = fall.length ? 2 : 1;
    if (lose.length) T.drink(lose, n, fall.length ? "拍胸脯還猜錯" : deep ? "藏太深" : sure.length ? "主角陪喝" : "不夠懂他"); T.win(good); T.end({ lose, n, fall, sure, bad });
  },
  gone(T, g, id) { delete g.v[id]; if (g.bd) delete g.bd[id]; if (id === g.t) T.begin("know", g); }, bot: (T, g, id) => id in g.v ? null : ["vote", [T.rnd(4), T.rnd(6) ? 0 : 1]],
};

// 電腦想不出好比喻，就老實說偏哪邊、偏多少
const HINT = [["完全倒向「{l}」，沒得商量", "幾乎就是「{l}」"], ["靠「{l}」，但還有更誇張的", "大部分的人會選「{l}」"], ["只比中間偏「{l}」一點點", "硬要選的話是「{l}」"], ["剛好卡在正中間", "兩邊各半，吵不出結果"], ["只比中間偏「{r}」一點點", "硬要選的話是「{r}」"], ["靠「{r}」，但還有更誇張的", "大部分的人會選「{r}」"], ["完全倒向「{r}」，沒得商量", "幾乎就是「{r}」"]];
export const wave = {
  n: "心電感應", f: "wit", min: 2, mins: 3, d: "給一個提示，看朋友能不能把指針轉到你心裡的位置。",
  how: ["出題的人看得到目標位置，想一個剛好落在那裡的東西當提示。題目不順手可以換一次。", "例如「冷」到「熱」之間偏右，可以說「剛買的紅茶」。不能說數字。", "大家的指針攤開後，再猜目標在平均的左邊還是右邊，猜對的人保命。", "沒保住命的人裡面，差最遠的喝。每個人都差很多，出題的人喝。"], lc: "一支手機猜完位置就直接比，沒有猜左右。",
  start(T, prev) { return { ph: "clue", q: T.draw("wave", C.WAVE), tg: 8 + T.rnd(85), t: prev.t ? T.next(prev.t) : T.any, clue: "" }; },
  hide(g, id) { if (id !== g.t) delete g.tg; }, need: (T, g) => g.ph === "guess" ? T.ids.filter(i => i !== g.t) : g.ph === "side" ? T.ids.filter(i => i in g.no) : null,
  act(T, g, p, a, x) {
    if (g.ph === "clue" && p === g.t) { if (a === "clue" && !C.hasNum(x)) T.go({ ph: "guess", clue: C.text(x, 24) }); if (a === "swap" && !g.sw) T.go({ q: T.draw("wave", C.WAVE), tg: 8 + T.rnd(85), sw: 1 }); }
    if (a === "guess" && g.ph === "guess" && p !== g.t) g.v[p] = Math.max(0, Math.min(100, Math.round(+x) || 0));
    if (a === "lr" && g.ph === "side" && p in g.no && (x === 0 || x === 1)) g.v[p] = x;
  },
  open(T, g) {
    if (g.ph === "side") return this.fin(T, g, g.no, g.v);
    const L = Object.values(g.v); if (T.local || L.length < 2) return this.fin(T, g, g.v, null);
    T.go({ ph: "side", no: g.v, av: Math.round(L.reduce((a, b) => a + b, 0) / L.length), v: {}, endAt: T.now() + 25000, len: 25, due: T.now() + 25700 });
  },
  // 猜對邊就保命。每個人都差超過二十五格是出題的人的問題，跟猜哪邊無關
  fin(T, g, no, sd) {
    const e = Object.entries(no).map(([i, x]) => [i, Math.abs(x - g.tg)]), mi = Math.min(...e.map(x => x[1])), safe = sd ? e.map(x => x[0]).filter(i => g.tg === g.av ? i in sd : sd[i] === (g.tg > g.av ? 1 : 0)) : [], r = e.filter(x => !safe.includes(x[0]) && x[1] > 10), m = Math.max(0, ...r.map(x => x[1])), all = mi > 25, lose = all ? [g.t] : r.filter(x => x[1] === m).map(x => x[0]);
    e.forEach(x => T.knew(x[0], g.t, x[1] <= 10)); if (lose.length) T.drink(lose, 1, all ? "提示太爛" : "差最遠"); T.win(e.filter(x => x[1] === mi && !all).map(x => x[0])); T.end({ lose, v: no, sd, safe: all ? [] : safe });
  },
  tick(T, g) { this.open(T, g); },
  gone(T, g, id) { delete g.v[id]; if (id === g.t) return T.begin("wave", g); if (g.no) { delete g.no[id]; const L = Object.values(g.no); if (!L.length) return T.begin("wave", g); /* 平均變了，左右重猜 */ const av = Math.round(L.reduce((a, b) => a + b, 0) / L.length); if (av !== g.av) T.go({ ph: "side", av, v: {}, endAt: T.now() + 25000, due: T.now() + 25700 }); } },
  bot: (T, g, id) => g.ph === "clue" && id === g.t ? ["clue", T.pick(HINT[(z => z < 18 ? 0 : z < 34 ? 1 : z < 46 ? 2 : z < 55 ? 3 : z < 67 ? 4 : z < 83 ? 5 : 6)(g.tg - 9 + T.rnd(19))]).replace("{l}", () => g.q[0]).replace("{r}", () => g.q[1]), 2600] : g.ph === "guess" && id !== g.t && !(id in g.v) ? ["guess", Math.max(0, Math.min(100, g.tg - 24 + T.rnd(25) + T.rnd(25)))] : g.ph === "side" && id in g.no && !(id in g.v) ? ["lr", T.rnd(2), 2000 + T.rnd(4000)] : null,
};

export const deep = {
  n: "深聊到打烊", f: "talk", min: 1, mins: 10, free: 1, d: "四杯酒，從暖場聊到打烊後。",
  how: ["抽到題目的人先回答，其他人只聽。有同感就按「我也是」。", "不知道怎麼接話，按「幫我追問」，會給一句可以問的話。", "不想答就換一題，不用說理由。", "四杯是四種深度，聊開了再往下一杯走。"],
  // 講過最少次的人先講，合菜分三段也不會一直輪到同一批
  who(T, prev) { const n = T.S.dt ??= {}, c = i => n[i] || 0, m = Math.min(...T.ids.map(c)), L = T.ids.filter(i => c(i) === m), x = prev.t && L.includes(T.next(prev.t)) ? T.next(prev.t) : T.pick(L); n[x] = c(x) + 1; return x; },
  start(T, prev) { const lv = T.S.lv; return { ph: "talk", lv, t: this.who(T, prev), q: T.draw("deep" + lv, C.DEEP[lv]), m2: {}, fu: null }; },
  act(T, g, p, a, x) {
    const fresh = { m2: {}, fu: null };
    if (a === "swap") T.go({ q: T.draw("deep" + g.lv, C.DEEP[g.lv]), ...fresh });
    if (a === "pass") { const o = T.ids.filter(i => i !== g.t); if (o.length) { const t = T.pick(o); T.go({ t, fu: null, m2: Object.fromEntries(Object.entries(g.m2 || {}).filter(([i]) => i !== t)) }); } }
    if (a === "lv" && [0, 1, 2, 3].includes(x) && (T.S.mode !== "room" || p === T.S.host)) { T.S.lv = x; T.go({ lv: x, q: T.draw("deep" + x, C.DEEP[x]), ...fresh }); }
    if (a === "me2" && p !== g.t) { g.m2 ||= {}; if (x === 0) delete g.m2[p]; else g.m2[p] = 1; }
    if (a === "ask") { const L = FOLLOW.filter(f => f !== g.fu?.[1]); g.fu = [p, T.pick(L)]; }
  },
  gone(T, g, id) { if (g.m2) delete g.m2[id]; if (id === g.t) T.begin("deep", g); },
};
