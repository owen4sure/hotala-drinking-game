// 抓交替：答對往前跑，答錯跌倒。被鬼追上就換你當鬼，鬼答對可以抓一個答錯的人來替
import { QUIZ } from "./bank-quiz.js";
export const GOAL = 13, START = -3, GAP = n => n > 3 ? 1 : 2, LIMIT = [13, 8], SHOW = 5600, MAXR = 12;
// 第幾題以後鬼一次走幾步
export const stride = n => n <= 3 ? 1 : 2;
export const HX = { dark: ["停電了", "手指滑過去照題目"], flip: ["鬼上身", "題目整個倒過來"], swap: ["鬼打牆", "答案會換位置"], fog: ["起霧了", "題目慢慢才看得清楚"] };
const mean = v => v.reduce((a, b) => a + b, 0) / v.length;

// 一題結束：誰前進、誰跌倒、誰抓到誰。不改原本的資料，回傳新的位置和經過
export function settle({ ids, pos, dead, gp, n, v, tm, ok, A, B }) {
  pos = { ...pos }; dead = { ...dead };
  const hit = ids.filter(i => v[i] === ok).sort((a, b) => tm[a] - tm[b]), miss = ids.filter(i => !hit.includes(i)), ev = { hit, up: {}, swap: [], got: [], fast: null }, step = stride(n), side = i => A?.includes(i) ? 0 : B?.includes(i) ? 1 : i;
  const run = hit.filter(i => !dead[i]); ev.fast = run.length > 1 || ids.length > run.length ? run[0] ?? null : null;
  for (const i of run) { ev.up[i] = 2 + (i === ev.fast); pos[i] += ev.up[i]; }
  // 鬼一定貼在最後一個人後面三格內：連錯兩題就會被抓
  const al = ids.filter(i => !dead[i]).map(i => pos[i]); gp = Math.max(gp + step, al.length ? Math.min(...al) - GAP(ids.length) : -99);
  // 鬼抓交替：答得快的鬼先挑，抓跑在最後面、又答錯的那個人
  const prey = miss.filter(i => !dead[i]).sort((a, b) => pos[a] - pos[b]);
  for (const i of hit.filter(i => dead[i])) { const k = prey.findIndex(p => side(p) !== side(i)); if (k < 0) continue; const [p] = prey.splice(k, 1); pos[i] = Math.max(pos[p], gp + 1); delete dead[i]; dead[p] = 1; ev.swap.push([i, p]); }
  for (const i of ids) if (!dead[i] && pos[i] <= gp) { dead[i] = 1; ev.got.push(i); }
  for (const i of ids) if (dead[i]) pos[i] = gp;
  const over = ids.some(i => !dead[i] && pos[i] >= GOAL) || ids.every(i => dead[i]) || n >= MAXR;
  return { pos, dead, gp, ev, over };
}
// 誰要喝
export function judge({ ids, pos, dead, A, B, n = 1e9 }) {
  const out = ids.filter(i => !dead[i] && pos[i] >= GOAL);
  if (A && B) { const m = [A, B].map(L => { const v = L.filter(i => ids.includes(i)).map(i => dead[i] ? 0 : Math.max(0, Math.min(GOAL, pos[i]))); return v.length ? Math.round(mean(v) * 10) / 10 : 0; }), w = m[0] === m[1] ? null : +(m[0] < m[1]); return { how: "team", winner: w, avg: m, out, win: w === null ? [] : w ? B : A, lose: w === null ? [] : w ? A : B }; }
  const gh = ids.filter(i => dead[i]), al = ids.filter(i => !dead[i]), top = Math.max(...al.map(i => pos[i])), low = Math.min(...al.map(i => pos[i]));
  if (gh.length === ids.length) return { how: "all", out, win: [], lose: ids };
  return gh.length ? { how: "ghost", out, win: out.length ? out : al.filter(i => pos[i] === top), lose: gh } : { how: "last", out, win: out.length ? out : al.filter(i => pos[i] === top), /* 每一題都答對的人，跑得再慢也不用喝 */ lose: top === low || low >= n * 2 ? [] : al.filter(i => pos[i] === low) };
}

const secs = T => LIMIT[T.S.cup || T.S.opt.haunt !== 1 ? 0 : 1];
export const haunt = {
  n: "抓交替", f: "wit", min: 2, phones: 1, mins: 4, clip: 1, cv: 1, fmt: n => n + " 格", tm: [0, 0, "rand", "pick"], o: ["一般", "八秒快答", "隨機分隊", "自己選隊"], oh: ["", "快答八秒，特殊題再加三秒，放慢會延長。"],
  d: "鬧鬼的老旅社，答對才跑得掉。被抓到就換你當鬼，再抓別人來替。",
  lead: 3,
  how: ["搶答往前跑，被追上就變鬼。", "結束時鬼各喝一口，沒鬼就最後的喝。", "分隊平均低的各喝一口。",
    "搶答四選一，答對跑兩格。", "活人最快答對再跑一格。", "鬼答對能抓答錯的對手替身。", "快的鬼先抓，落後的先被抓。", "跑滿十三格、全變鬼或十二題就停。", "個人賽還是鬼的各喝一口。", "沒鬼就最後的喝，同距離全平免喝。", "最後也跑滿題數兩倍格就免喝。", "分隊比平均，鬼算零，最多十三格。", "平均低的整隊喝，平手免喝。"],
  start(T) { const t = T.split(), ids = [...T.ids]; T.hz = []; return { ph: "count", ids, seed: T.rnd(1e9), n: 0, pos: Object.fromEntries(ids.map(i => [i, 0])), dead: {}, gp: START, A: null, B: null, ...t, cnt: {}, due: T.now() + 3400 }; },
  ask(T, g) {
    const [q, a, ...w] = T.draw("quiz", QUIZ), o = T.shuf([a, ...w]), n = g.n + 1; let hx = null;
    if (n > 2 && T.rnd(10) < 7) { const L = Object.keys(HX).filter(k => !(T.hz ||= []).slice(-2).includes(k)); hx = T.pick(L); T.hz.push(hx); }
    const s = secs(T) + (hx ? 3 : 0); g.tm = {}; T.go({ ph: "ask", n, q, o, ok: o.indexOf(a), hx, boo: {}, ev: null, v: {}, endAt: T.now() + s * 1000, len: s, due: T.now() + s * 1000 + 700 });
  },
  need: (T, g) => g.ph === "ask" ? g.ids.filter(i => T.on(i)) : null,
  hide(g) { delete g.tm; if (g.ph === "ask") delete g.ok; },
  act(T, g, p, a, x) {
    if (g.ph !== "ask" || !g.ids.includes(p)) return;
    if (a === "ans" && !(p in g.v) && Number.isInteger(x) && x >= 0 && x < 4) { g.v[p] = x; g.tm[p] = T.now() - g.since; }
    if (a === "boo" && g.dead[p] && p in g.v && g.ids.includes(x) && !g.dead[x] && !(x in g.v) && !(x in g.boo) && !Object.values(g.boo).includes(p)) g.boo[x] = p;
  },
  open(T, g) {
    const r = settle(g), pk = { ...g.v };
    for (const i of g.ids) { const c = g.cnt[i] ||= { ok: 0, no: 0, fast: 0, sw: 0, got: 0, boo: 0 }; if (g.v[i] === g.ok) c.ok++; else c.no++; if (r.ev.fast === i) c.fast++; if (Object.values(g.boo).includes(i)) c.boo++; }
    r.ev.swap.forEach(([i, p]) => { g.cnt[i].sw++; g.cnt[p].got++; }); r.ev.got.forEach(i => g.cnt[i].got++);
    T.go({ ph: "show", was: { pos: g.pos, dead: g.dead, gp: g.gp }, pos: r.pos, dead: r.dead, gp: r.gp, ev: r.ev, pk, over: r.over, v: {}, due: T.now() + SHOW });
  },
  tick(T, g) {
    if (g.ph === "ask") return this.open(T, g);
    if (g.ph === "show" && g.over) return this.fin(T, g);
    this.ask(T, g);
  },
  fin(T, g) {
    const j = judge(g), here = L => L.filter(i => T.P(i)), lose = here(j.lose); if (lose.length) T.drink(lose, 1, j.how === "team" ? "整隊跑比較慢" : j.how === "last" ? "跑在最後面" : "被鬼抓走"); T.win(here(j.win));
    T.end({ ...j, lose, winner: j.winner ?? null, tab: g.ids.filter(i => T.P(i)).map(id => ({ id, n: g.pos[id], dead: +!!g.dead[id], ...(g.cnt[id] || {}) })).sort((a, b) => a.dead - b.dead || b.n - a.n || (b.ok || 0) - (a.ok || 0)) });
  },
  gone(T, g, id, nx, left) {
    if (!left || !g.ids.includes(id) || g.ph === "show" && g.over) return; /* 結局定了，現在走也不改 */ const ids = g.ids.filter(i => i !== id);
    if (ids.length < 2 || g.A && (!g.A.some(i => i !== id) || !g.B.some(i => i !== id))) return T.begin("haunt");
    g.ids = ids; for (const k of ["pos", "dead", "v", "boo", "tm", "cnt"]) if (g[k]) delete g[k][id]; for (const k of ["A", "B"]) if (g[k]) g[k] = g[k].filter(i => i !== id);
    if (g.ev) { const e = g.ev; e.swap = e.swap.filter(s => !s.includes(id)); e.got = e.got.filter(i => i !== id); e.hit = e.hit.filter(i => i !== id); }
  },
  bot(T, g, id) {
    if (g.ph !== "ask" || !g.ids.includes(id)) return null;
    if (!(id in g.v)) return ["ans", T.rnd(100) < 62 ? g.ok : (g.ok + 1 + T.rnd(3)) % 4, Math.min(g.len * 900, (g.hx ? 3200 : 2200) + T.rnd(4600))];
    if (g.dead[id]) { const L = g.ids.filter(i => !g.dead[i] && !(i in g.v) && !(i in g.boo)); return L.length ? ["boo", T.pick(L), 500 + T.rnd(700)] : null; } return null;
  },
};
