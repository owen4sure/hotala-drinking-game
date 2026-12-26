// 長相資料：新舊格式都要能用，亂塞的不能進資料庫。用法：node test/look.mjs
import { PARTS, CAST, cast, lookOf, okLook, randLook } from "../shared/look.js";
let bad = 0; const ok = (n, v) => { if (!v) { bad++; console.log("不對：" + n); } }, same = (a, b) => JSON.stringify(a) === JSON.stringify(b), N = [8, 8, ...PARTS.map(p => p.o.length)], fine = L => L.length === 8 && L.every((v, i) => Number.isInteger(v) && v >= 0 && v < N[i]);
for (const p of PARTS) ok(p.n + " 名稱和顏色數量不同", !p.c || p.c.length === p.o.length);
ok("十二個角色要各不相同", new Set(CAST.map(String)).size === 12 && CAST.every(fine)); ok("cast 會繞回來", same(cast(12), cast(0)) && same(cast(-1), cast(11))); { const a = cast(0); a[0] = 7; ok("cast 要給副本", cast(0)[0] === CAST[0][0]); }
for (let i = 0; i < 4000; i++) { const L = randLook(); if (!fine(L) || !same(okLook(L), L) || !same(lookOf(L), L)) { ok("隨機長相 " + L, 0); break; } }
const old = new Set(); for (let v = 0; v < 8; v++) for (let d = 0; d < 8; d++) { const L = lookOf([v, d]); ok("舊資料 " + [v, d], fine(L) && L[0] === v && L[1] === d && same(L, lookOf([v, d])) && same(okLook([v, d]), [v, d])); old.add(L.slice(2).join()); } ok("舊資料補出來的長相太少種 " + old.size, old.size > 55);
for (const x of [null, undefined, 3, "x", {}, [], [9, 0], [0, 8], [-1, 0], ["0", 0], [1.5, 0]]) { ok("亂塞 " + JSON.stringify(x), same(okLook(x), [0, 0])); ok("亂塞也要畫得出來", fine(lookOf(x))); }
ok("八格裡有一格亂塞，退回兩格", same(okLook([1, 2, 99, 0, 0, 0, 0, 0]), [1, 2]) && same(okLook([1, 2, 0, 0, 0, 0, 0, "<b>"]), [1, 2]) && same(okLook([1, 2, 3]), [1, 2]) && same(okLook([1, 2, ...Array(500).fill(0)]), [1, 2]));
console.log(bad ? bad + " 項不對" : "長相資料全部正確"); process.exit(bad ? 1 : 0);
