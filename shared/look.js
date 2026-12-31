// 首頁只讀菜單，不載入整包題庫與規則。
const keys = "brawl slide splash tank gun sumo floor dodge race2 tag seat snake run rush roach catch stack bang tray order react tug timer liar bowl gate nine spy sneak haunt raid far stroke fib bottle bomb mine king shrimp draw chain sheep quip sign brow soup gossip letter likely never minor know deep".split(" ");
export const catalogue = {
  ...Object.fromEntries(keys.map(k => [k, {}])),
  shout: { retired: true }, wave: { retired: true }, cipher: { retired: true }
};
export const WIRE = 1;
export const menu = Object.keys(catalogue).filter(k => !catalogue[k].retired);

export const VESSELS = ["beer", "mug", "wine", "shot", "whisky", "bamboo", "tea", "yakult"];
export const DRINKS = ["beer", "stout", "red", "plum", "tea", "milk", "sour", "water"];
export const uid = (n = 12) => [...crypto.getRandomValues(new Uint8Array(n / 2))].map(x => x.toString(16).padStart(2, "0")).join("");
export const clean = (s, n) => typeof s !== "string" ? "" : s.replace(/[\u0000-\u001f\u007f-\u009f\u061c\u2066-\u2069\u200b-\u200f\u202a-\u202e]/g, " ").trim().slice(0, n).replace(/[\ud800-\udfff]/gu, "");
// 暱稱按 Unicode 字元計，避免表情占兩格。
export function nameInput(value) {
  let name = "", count = 0;
  for (const ch of value) {
    if (++count > 8) break;
    name += ch;
  }
  return name;
}
export const cleanName = value => nameInput(clean(value, 16));
// 每個人的長相。av = [杯型, 喝什麼, 髮型, 髮色, 膚色, 衣服, 表情, 配件]。舊資料只有前兩格，後面用編號固定補出來。
export const PARTS = [
  { k: "hair", n: "髮型", o: ["清爽短髮", "鮑伯頭", "長直髮", "馬尾", "丸子頭", "爆炸頭", "光頭", "平頭", "雙馬尾", "油頭", "鍋蓋頭", "大波浪"] },
  { k: "tint", n: "髮色", o: ["黑", "深棕", "栗子", "奶茶", "金", "酒紅", "粉紅", "霧藍", "灰白"], c: ["#231815", "#4a2b1b", "#7d4523", "#b98d5c", "#e9bd55", "#93233a", "#ea8ea6", "#4d80ab", "#b9b4ad"] },
  { k: "skin", n: "膚色", o: ["白皙", "自然", "蜜糖", "小麥", "古銅", "深邃"], c: ["#ffdcc4", "#f7c39c", "#e6a673", "#c98550", "#99603a", "#68412a"] },
  { k: "wear", n: "衣服", o: ["白吊嘎", "花襯衫", "條紋衫", "帽T", "西裝", "老闆圍裙", "棒球外套", "格子襯衫", "針織衫", "乾字T恤"] },
  { k: "face", n: "表情", o: ["開心", "瞇瞇眼", "電眼", "耍酷", "傻笑", "微醺"] },
  { k: "gear", n: "配件", o: ["不戴", "圓框眼鏡", "墨鏡", "棒球帽", "漁夫帽", "耳機", "頭巾", "小鬍子", "貓耳", "大紅花"] },
];
const N = [8, 8, ...PARTS.map(p => p.o.length)];
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ h >>> 13) >>> 0; };
const ok = (v, i) => Number.isInteger(v) && v >= 0 && v < N[i];
export function lookOf(a) {
  a = Array.isArray(a) ? a : []; const seed = a.slice(0, 2).join(); return N.map((n, i) => ok(a[i], i) ? a[i] : i < 2 ? 0 : i === 7 && hash(seed + "g") % 2 ? 0 : hash(seed + "|" + i) % (i === 3 ? 5 : n));
}
// 伺服器收下的長相：舊版只有兩格，新版八格，其他的一律當成預設
export const okLook = a => Array.isArray(a) && ok(a[0], 0) && ok(a[1], 1) ? a.length === N.length && a.every(ok) ? a.slice() : [a[0], a[1]] : [0, 0];
export const randLook = (r = Math.random) => N.map((n, i) => i === 3 && r() < .7 ? r() * 5 | 0 : i === 7 && r() < .4 ? 0 : r() * n | 0);
// 電腦和傳手機玩的人：十二張一眼就分得出來的臉
export const CAST = [[1, 0, 0, 0, 1, 1, 0, 0], [6, 6, 8, 6, 0, 8, 2, 0], [0, 0, 7, 0, 3, 5, 0, 6], [2, 2, 2, 2, 1, 2, 1, 1], [4, 1, 9, 1, 2, 4, 3, 2], [5, 4, 5, 5, 4, 9, 4, 0], [7, 5, 4, 0, 0, 3, 0, 0], [3, 7, 10, 7, 1, 7, 1, 7], [0, 6, 3, 4, 0, 6, 2, 3], [1, 3, 11, 5, 2, 1, 5, 9], [4, 0, 6, 0, 2, 0, 4, 1], [6, 4, 1, 3, 1, 8, 0, 8]];
export const cast = i => CAST[(i % 12 + 12) % 12].slice();
