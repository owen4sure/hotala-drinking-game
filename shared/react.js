// 搶杯：五回合，每回合的規則不一樣。這裡只管題目和規則
import { FAKE } from "./content.js";
export const ROUNDS = 5, SHOWR = 3200, HITW = 3000, RESW = 3600, PTS = [3, 2, 1], OOPS = 2;
export const DRINK = ["beer", "wine", "boba", "cola", "tea"], TINT = ["#d5261c", "#1f6fc4", "#e09a00", "#2a1610"], TINTN = ["紅", "藍", "黃", "黑"];
const other = (T, a, x) => T.pick(a.filter(y => y !== x));
// 牌：t 是字（c 顏色）、d 是飲料、s 是散著放的杯數
export const RULES = {
  gan: { t: "看到「乾！」就拍", yes: () => ({ t: "乾！" }), no: T => ({ t: T.pick(FAKE) }) },
  red: { t: "紅色的「乾！」才拍", yes: () => ({ t: "乾！", c: 0 }), no: T => T.rnd(3) ? { t: "乾！", c: 1 + T.rnd(3) } : { t: T.pick(["干！", "韓！", "早！"]), c: 0 } },
  beer: { t: "看到啤酒才拍", yes: () => ({ d: ["beer"] }), no: T => ({ d: [other(T, DRINK, "beer")] }) },
  pair: { t: "兩杯一樣才拍", yes: T => { const x = T.pick(DRINK); return { d: [x, x] }; }, no: T => { const x = T.pick(DRINK); return { d: [x, other(T, DRINK, x)] }; } },
  five: { t: "剛好五杯才拍", yes: T => ({ s: 5, z: T.rnd(1e6) }), no: T => ({ s: T.pick([3, 4, 6, 7]), z: T.rnd(1e6) }) },
  ten: { t: "加起來是 10 才拍", hard: 1, yes: T => { const a = 1 + T.rnd(9); return { t: `${a}＋${10 - a}` }; }, no: T => { const n = T.pick([8, 9, 11, 12]), a = 2 + T.rnd(6); return { t: `${a}＋${n - a}` }; } },
  ink: { t: "字和顏色一樣才拍", hard: 1, yes: T => { const k = T.rnd(4); return { t: TINTN[k], c: k }; }, no: T => { const k = T.rnd(4); return { t: TINTN[k], c: other(T, [0, 1, 2, 3], k) }; } },
  rev: { t: "看到「不要拍」才拍", hard: 1, yes: () => ({ t: "不要拍" }), no: T => ({ t: T.pick(["拍！", "快拍！", "拍下去", "要拍", "不拍嗎", "不要停"]) }) },
};
const same = (a, b) => JSON.stringify({ ...a, z: 0 }) === JSON.stringify({ ...b, z: 0 });
export const isYes = (k, c) => k === "gan" ? c.t === "乾！" : k === "red" ? c.t === "乾！" && c.c === 0 : k === "beer" ? c.d[0] === "beer" : k === "pair" ? c.d[0] === c.d[1] : k === "five" ? c.s === 5 : k === "ten" ? eval10(c.t) : k === "ink" ? TINTN[c.c] === c.t : c.t === "不要拍";
const eval10 = t => { const [a, b] = t.split("＋"); return +a + +b === 10; };
// 第一回合暖身，最後一回合挑難的，中間三個不重複
export const plan = T => { const K = Object.keys(RULES), last = T.pick(K.filter(k => RULES[k].hard)); return ["gan", ...T.shuf(K.filter(k => k !== "gan" && k !== last)).slice(0, ROUNDS - 2), last]; };
// 先出幾張假的，再出真的。同一張不會連著出現，不然看不出換了
export const deal = (T, k) => { const n = k === "gan" ? T.rnd(4) : 1 + T.rnd(4), L = []; for (let i = 0; i < n; i++) { let c, g = 0; do c = RULES[k].no(T); while (g++ < 9 && L.length && same(c, L.at(-1))); L.push(c); } return [L, RULES[k].yes(T)]; };
export function chase(times, me) {
  if (!(me in times)) return null;
  const faster = Object.keys(times).filter(id => times[id] > 0 && times[id] < HITW && (times[me] < 0 || times[id] < times[me]));
  return faster.sort((a, b) => times[b] - times[a])[0] || null;
}
// 最快三名拿 3、2、1 分，搶拍扣 2 分。
export const score = v => { const o = {}, ok = Object.entries(v).filter(x => x[1] > 0 && x[1] < HITW).sort((a, b) => a[1] - b[1]); for (const i in v) o[i] = v[i] < 0 ? -OOPS : 0; ok.forEach(([i, ms]) => { const r = ok.findIndex(x => x[1] === ms); o[i] = PTS[r] || 0; }); return o; };
