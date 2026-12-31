// 舊桌尚未翻完的牌仍可辨認。
import { FAKE } from "./content.js";
export const ROUNDS=5, SHOWR=410, HITW=1050, RESW=1650, LOCK=800, OOPS=2;
// 真牌收牌後多等這段，慢網路拍到的那一下才趕得上
export const GRACE=500;
export const DRINK=["beer","wine","boba","cola","tea","melon","lemon","coffee"], TINT=["#d5261c","#1f6fc4","#e09a00","#2a1610"], TINTN=["紅","藍","黃","黑"];
const other = (T, a, x) => T.pick(a.filter(y => y !== x));
// 牌：t 是字（c 顏色）、d 是飲料、s 是散著放的杯數
export const RULES = {
  gan: { t: "看到「乾！」就拍", yes: () => ({ t: "乾！" }), no: T => ({ t: T.pick(FAKE) }) },
  red: { t: "紅色的「乾！」才拍", yes: () => ({ t: "乾！", c: 0 }), no: T => T.rnd(3) ? { t: "乾！", c: 1 + T.rnd(3) } : { t: T.pick(["干！", "韓！", "早！"]), c: 0 } },
  beer: { t: "看到啤酒才拍", yes: () => ({ d: ["beer"] }), no: T => ({ d: [other(T, DRINK, "beer")] }) },
  pair: { t: "兩杯一樣就拍", yes: T => { const x = T.pick(DRINK); return { d: [x, x] }; }, no: T => { const x = T.pick(DRINK); return { d: [x, other(T, DRINK, x)] }; } },
  five: { t: "剛好五杯才拍", yes: T => ({ s: 5, z: T.rnd(1e6) }), no: T => ({ s: T.pick([3, 4, 6, 7]), z: T.rnd(1e6) }) },
  ten: { t: "加起來是 10 才拍", hard: 1, yes: T => { const a = 1 + T.rnd(9); return { t: `${a}＋${10 - a}` }; }, no: T => { const n = T.pick([8, 9, 11, 12]), a = 2 + T.rnd(6); return { t: `${a}＋${n - a}` }; } },
  ink: { t: "字和顏色一樣才拍", hard: 1, yes: T => { const k = T.rnd(4); return { t: TINTN[k], c: k }; }, no: T => { const k = T.rnd(4); return { t: TINTN[k], c: other(T, [0, 1, 2, 3], k) }; } },
  rev: { t: "看到「不要拍」才拍", hard: 1, yes: () => ({ t: "不要拍" }), no: T => ({ t: T.pick(["拍！", "快拍！", "拍下去", "要拍", "不拍嗎", "不要停"]) }) },
};
// 舊手機只認得前五款，保留同樣的配對關係。
function pair(a,b) {
  const old=x=>DRINK[DRINK.indexOf(x)%5];
  const x=old(a), y=old(b);
  return {d:[x,a!==b && x===y ? DRINK[(DRINK.indexOf(y)+1)%5] : y], cups:[a,b]};
}
const same = (a, b) => JSON.stringify({ ...a, z: 0 }) === JSON.stringify({ ...b, z: 0 });
export const isYes = (k, c) => k === "gan" ? c.t === "乾！" : k === "red" ? c.t === "乾！" && c.c === 0 : k === "beer" ? c.d[0] === "beer" : k === "pair" ? c.d[0] === c.d[1] : k === "five" ? c.s === 5 : k === "ten" ? eval10(c.t) : k === "ink" ? TINTN[c.c] === c.t : c.t === "不要拍";
const eval10 = t => { const [a, b] = t.split("＋"); return +a + +b === 10; };
export const FAKES=[0,1,2,2,3];
export const plan = () => Array(ROUNDS).fill("pair");
// 先出幾張假的，再出真的。同一張不會連著出現，不然看不出換了
export const deal = (T, k, count, previous) => {
  const n = count ?? (k==="pair" ? T.pick(FAKES) : T.rnd(3)), L = [];
  if (k==="pair") {
    let recent=[];
    for (let i=0;i<n;i++) {
      const pool=DRINK.filter(x=>!recent.includes(x));
      const x=T.pick(pool), y=other(T,pool,x);
      recent=[x,y]; L.push(pair(x,y));
    }
    const x=T.pick(DRINK.filter(x=>x!==previous && !recent.includes(x)));
    return [L,pair(x,x)];
  }
   for (let i = 0; i < n; i++) { let c, g = 0; do c = RULES[k].no(T); while (g++ < 9 && L.length && same(c, L[L.length-1])); L.push(c); } return [L, RULES[k].yes(T)]; };
export function score(v) {
  const ok=Object.values(v).filter(ms=>ms>0 && ms<HITW);
  const first=Math.min(...ok), last=Math.max(...ok), o={};
  for(const id in v) {
    const t=v[id];
    o[id]=t<0 ? -OOPS : t>=HITW ? -1 : t===first ? 2 : t===last ? -1 : 0;
  }
  return o;
}
