// 題庫檢查：格式、完全重複、太像的題目。用法：node test/content.mjs
import * as C from "../shared/content.js";
const B = { ...C, ...Object.fromEntries(C.DEEP.map((d, i) => ["DEEP" + i, d])) }; delete B.DEEP;
const norm = s => s.replace(/【全場】|\{n\}|[\s，。？！、：「」《》＿…（）]/g, ""), key = q => norm(Array.isArray(q) ? q[0].includes("{n}") ? q[0] : q.length === 2 ? [...q].sort().join("|") : q[0] : q);
const grams = s => new Set([...s].map((_, i, a) => a[i] + (a[i + 1] || ""))), sim = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / Math.min(a.size, b.size) * (Math.min(a.size, b.size) / Math.max(a.size, b.size)) ** .5; };
let bad = 0, sum = 0; const near = [], all = [];
for (const [n, w] of C.BROW) { if (w.length < 90 || w.some(x => [...x].length < 2 || [...x].length > 6)) { bad++; console.log("貼額頭的詞不對", n); } } if (new Set(C.BROW.flatMap(b => b[1])).size !== C.BROW.flatMap(b => b[1]).length) { bad++; console.log("貼額頭有重複的詞"); }
for (const k of ["NEVER", "LIKELY", "ASK", "DARE", "MINOR", "KNOW", "PAIRS", "DRAW", "BOMB", "QUIP", "GOSSIP", "LETTER", "WAVE", "FIB", "QUIZ", "CODE", "PAINTS", "NUMS", "DEEP0", "DEEP1", "DEEP2", "DEEP3"]) {
  const v = B[k], seen = new Map(); sum += v.length; console.log(k.padEnd(7), v.length);
  v.forEach((q, i) => {
    const n = { MINOR: 2, PAIRS: 2, WAVE: 2, KNOW: 5, FIB: 5, QUIZ: 5, PAINTS: 2, NUMS: 4 }[k]; if (n ? q.length !== n || (k === "NUMS" ? !q[0] || !Number.isSafeInteger(q[1]) || q[1] <= 0 || !/[？。]$/.test(q[0]) : q.some(x => !x)) : typeof q !== "string" || !q.trim()) { bad++; console.log("格式不對", k, i, q); }
    if (k === "QUIP" && !q.includes("＿＿")) { bad++; console.log("少了空格", q); } if (k === "FIB" && (!q[0].includes("＿＿") || new Set(q).size !== 5 || q.slice(1).some(x => x.length > 12))) { bad++; console.log("答案不對", q); } if (k === "QUIZ" && (new Set(q).size !== 5 || q.slice(1).some(x => [...x].length > 10) || [...q[0]].length > 27 || !q[0].endsWith("？"))) { bad++; console.log("四選一不對", q); } if (k === "KNOW" && !q[0].includes("{n}")) { bad++; console.log("少了主角", q[0]); }
    const s = key(q); if (seen.has(s)) { bad++; console.log("重複", k, q); } seen.set(s, i);
    if (!["DRAW", "PAIRS", "BOMB", "WAVE", "CODE", "PAINTS", "NUMS"].includes(k)) all.push([k, s, grams(s), q]);
  });
}
for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const [a, , g, x] = all[i], [b, , h, y] = all[j], z = sim(g, h); if (z > (a === b ? .6 : .72)) near.push([z, a, x, b, y]); }
near.sort((a, b) => b[0] - a[0]); if (process.argv[2]) near.forEach(n => console.log(n[0].toFixed(2), n[1], [n[2]].flat()[0], "｜", n[3], [n[4]].flat()[0]));
// 同一群人隔天換一桌再玩，整份題庫抽完之前不能重複
{ const { Table, freshState } = await import("../shared/engine.js"); for (const k in C.BANK) { const L = C.BANK[k], got = new Set(), mem = [{}, {}]; for (let day = 0; got.size < L.length; day++) { const T = new Table(freshState("room")); T.S.qz = { a: { ...mem[0] }, b: { ...mem[1] } }; T.addPlayer("a", "a", [0, 0]); T.addPlayer("b", "b", [0, 0]); T.S.lq = []; for (let i = 0; i < 9 && got.size < L.length; i++) { T.draw(k, L); const [, x] = T.S.lq.at(-1); if (got.has(x)) { bad++; console.log("提早重複", k, "第", got.size + 1, "題"); got.add(-Math.random()); } got.add(x); for (const m of mem) m[k] = C.mark(m[k], k, x); } } const T = new Table(freshState("room")); T.addPlayer("a", "a", [0, 0]); T.S.lq = []; for (let i = 0; i < L.length * 2; i++) T.draw(k, L); const s = T.S.lq.map(x => x[1]); for (let i = L.length; i < s.length; i++) if (s.slice(i - L.length + 1, i).includes(s[i])) { bad++; console.log("同桌太快重複", k); break; } } console.log("換桌、隔天不重複：測完", Object.keys(C.BANK).length, "類"); }
console.log(`共 ${sum} 題，太像的 ${near.length} 組`); process.exit(bad ? 1 : 0);
