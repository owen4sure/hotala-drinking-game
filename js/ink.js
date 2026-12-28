// 畫圖用的墨水和工具，四款畫圖遊戲共用。
// 一筆：[顏色, 粗細, x, y, x, y…]，座標 0 到 1000。粗細 0 是倒色：[顏色, 0, x, y]，從那一點往外填到線為止
import { html, useState, useRef } from "../vendor/preact.js";
import { sfx } from "./audio.js";
export const PAPER = "#fffdf6", RUB = 6;
export const INKS = ["#241009", "#d5261c", "#f0851a", "#1f8a5b", "#1d6aa8", "#8a5a3a", PAPER, "#ffcf9e", "#f278a8", "#ffd93b", "#74c5ee", "#7d4bb3", "#9a9ea3"];
const ROW = [0, 12, 5, 7, 1, 8, 2, 9, 3, 10, 4, 11], NAME = ["黑", "紅", "橘", "綠", "藍", "咖啡", "", "膚色", "粉紅", "黃", "天藍", "紫", "灰"];
export const one = (x, z, s, n = s.length, pal = INKS) => { const w = s[1]; if (!w) return; x.strokeStyle = x.fillStyle = pal[s[0]] || pal[0]; x.lineWidth = w * z * 1.6; x.lineCap = x.lineJoin = "round"; if (n < 6) { x.beginPath(); x.arc(s[2] * z, s[3] * z, w * z * .8, 0, 7); x.fill(); return; } x.beginPath(); x.moveTo(s[2] * z, s[3] * z); for (let i = 4; i < n - 2; i += 2) x.quadraticCurveTo(s[i] * z, s[i + 1] * z, (s[i] + s[i + 2]) / 2 * z, (s[i + 1] + s[i + 3]) / 2 * z); x.lineTo(s[n - 2] * z, s[n - 1] * z); x.stroke(); };
// 倒色一律在 500 格的小畫布上算，每支手機倒出來才會一樣。算過的記在那一筆上
const N = 500, done = new WeakMap(), Q = [];
// 算倒色的草稿紙：記得上次畫到哪，下次接著畫，不用整張重來
let W; const sheet = () => { const c = document.createElement("canvas"); c.width = c.height = N; return c.getContext("2d", { willReadFrequently: true }); };
export function clearInk() { for (const s of Q) done.delete(s); Q.length = 0; W = null; }
function pour(L, i, pal) {
  const s = L[i], had = done.get(s); if (had && had.pal === pal) return had;
  W ||= { x: sheet(), t: sheet(), L: [] }; const x = W.x;
  if (W.pal !== pal || W.L.length > i || W.L.some((q, k) => q !== L[k])) { W.pal = pal; W.L = []; x.fillStyle = PAPER; x.fillRect(0, 0, N, N); }
  for (let k = W.L.length; k < i; k++) { if (L[k][1]) one(x, N / 1000, L[k], L[k].length, pal); else { const m = pour(L, k, pal); if (W.L.length <= k) x.drawImage(m.c, 0, 0); } if (W.L.length <= k) W.L.push(L[k]); }
  const I = x.getImageData(0, 0, N, N), d = I.data, on = new Uint8Array(N * N), X = Math.min(N - 1, s[2] * N / 1000 | 0), Y = Math.min(N - 1, s[3] * N / 1000 | 0), at = Y * N + X, [r, g, b] = [d[at * 4], d[at * 4 + 1], d[at * 4 + 2]], ok = j => Math.abs(d[j] - r) + Math.abs(d[j + 1] - g) + Math.abs(d[j + 2] - b) < 90, q = [at]; on[at] = 1;
  while (q.length) { const p = q.pop(), h = p % N; if (h && !on[p - 1] && ok((p - 1) * 4)) { on[p - 1] = 1; q.push(p - 1); } if (h < N - 1 && !on[p + 1] && ok((p + 1) * 4)) { on[p + 1] = 1; q.push(p + 1); } if (p >= N && !on[p - N] && ok((p - N) * 4)) { on[p - N] = 1; q.push(p - N); } if (p < N * N - N && !on[p + N] && ok((p + N) * 4)) { on[p + N] = 1; q.push(p + N); } }
  // 往線底下多蓋一格，邊邊才不會留白
  const col = pal[s[0]] || pal[0], v = [1, 3, 5].map(k => parseInt(col.slice(k, k + 2), 16)); let e = 0; for (let k = 0; k < N; k++) e |= on[k] | on[N * N - N + k] << 1 | on[k * N] << 2 | on[k * N + N - 1] << 3;
  for (let p = 0; p < N * N; p++) { const h = p % N, f = on[p] || h && on[p - 1] || h < N - 1 && on[p + 1] || p >= N && on[p - N] || p < N * N - N && on[p + N]; d[p * 4] = v[0]; d[p * 4 + 1] = v[1]; d[p * 4 + 2] = v[2]; d[p * 4 + 3] = f ? 255 : 0; } W.t.putImageData(I, 0, 0); x.drawImage(W.t.canvas, 0, 0); W.L.push(s);
  const c = document.createElement("canvas"); c.width = c.height = N; c.getContext("2d").drawImage(W.t.canvas, 0, 0);
  const o = { c, pal, side: (e & 1) + (e >> 1 & 1) + (e >> 2 & 1) + (e >> 3 & 1) }; done.set(s, o); if (Q.push(s) > 80) done.delete(Q.shift()); return o;
}
// 整張畫。from 到 to 是第幾筆，n 是最後一筆畫到第幾個數字；cut 是剪成貼紙：橡皮擦真的挖掉、整片背景不要
export function paint(x, z, L, { from = 0, to = L.length, n, pal = INKS, cut } = {}) {
  for (let i = from; i < to; i++) { const s = L[i]; if (s[1]) { if (cut) x.globalCompositeOperation = s[0] === RUB ? "destination-out" : "source-over"; one(x, z, s, i === to - 1 && n || s.length, pal); if (cut) x.globalCompositeOperation = "source-over"; } else { const p = pour(L, i, pal); if (!cut || p.side < 3) x.drawImage(p.c, 0, 0, 1000 * z, 1000 * z); } }
}
// 照下筆的順序重播：t 從 0 到 1
export const replay = (x, z, L, t) => { let left = L.reduce((n, s) => n + s.length + (s[1] ? 0 : 40), 0) * t, i = 0; for (; i < L.length; i++) { const len = L[i].length + (L[i][1] ? 0 : 40); if (left < len) break; left -= len; } if (i < L.length && L[i][1] && left >= 4) paint(x, z, L, { to: i + 1, n: Math.max(4, left & ~1) }); else paint(x, z, L, { to: i }); };

// md：1 矇眼（放開手線就不見）、2 一筆畫完。這兩種都沒有倒色和橡皮擦
// ── 工具列 ── 12 色一排，下面是粗細、倒色、橡皮擦、退一筆、清空
const SIZE = [5, 11, 24], ERASE = [14, 26, 44];
export function usePen() { const [p, set] = useState({ h: 0, k: 1, m: "pen" }), r = useRef(p); r.current = p; return { p, set, head: () => { const q = r.current; return q.m === "fill" ? [q.h, 0] : q.m === "rub" ? [RUB, ERASE[q.k]] : [q.h, SIZE[q.k]]; } }; }
const I = { fill: `<path d="M10 3 20 13l-7.500 7.500a2 2 0 0 1-2.800 0L4 14.800a2 2 0 0 1 0-2.800L12 4M5 13h14"/><path class="f" d="M21 15s2.200 3 2.200 4.500a2.200 2.200 0 0 1-4.400 0C18.800 18 21 15 21 15z"/>`, rub: `<path d="M9 20 3.500 14.500a2 2 0 0 1 0-2.800l8-8a2 2 0 0 1 2.800 0l6 6a2 2 0 0 1 0 2.800L13 20zM8 8.500l8 8M7 20h14"/>`, back: `<path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3"/>`, wipe: `<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>` };
const Tl = ({ i, t, on, off, go }) => html`<button class="itb" aria-pressed=${on} disabled=${off} onClick=${go}><svg viewBox="0 0 26 24" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: I[i] }}/><span>${t}</span></button>`;
export function Tools({ pen: { p, set }, n, back, md = 0 }) {
  const go = m => () => { sfx("tick"); set(o => ({ ...o, m: o.m === m ? "pen" : m })); }, wipe = useRef(0), [sure, setSure] = useState(false);
  // 清空要點兩下，免得手滑整張不見
  const clr = () => { if (sure) { clearTimeout(wipe.current); setSure(false); back(true); } else { sfx("tap"); setSure(true); wipe.current = setTimeout(() => setSure(false), 2200); } };
  return html`<div class="ink2"><div class="ipal" role="group" aria-label="顏色">${ROW.map(i => html`<button key=${i} aria-label=${NAME[i]} aria-pressed=${p.h === i && p.m !== "rub"} style=${`--q:${INKS[i]}`} onClick=${() => { sfx("tick"); set(o => ({ ...o, h: i, m: o.m === "rub" ? "pen" : o.m })); }}/>`)}</div>
    <div class="itl"><div class="isz" role="group" aria-label="粗細">${SIZE.map((_, k) => html`<button key=${k} aria-label=${["細", "中", "粗"][k]} aria-pressed=${p.k === k && p.m !== "fill"} onClick=${() => { sfx("tick"); set(o => ({ ...o, k, m: o.m === "fill" ? "pen" : o.m })); }}><i style=${`width:${[6, 11, 19][k]}px;height:${[6, 11, 19][k]}px;background:${p.m === "rub" ? "#c9b48e" : INKS[p.h]}`}/></button>`)}</div>
    ${!md && html`<${Tl} i="fill" t="倒色" on=${p.m === "fill"} go=${go("fill")}/><${Tl} i="rub" t="擦掉" on=${p.m === "rub"} go=${go("rub")}/>`}<${Tl} i="back" t="退一筆" off=${!n} go=${() => back()}/><${Tl} i="wipe" t=${sure ? "確定？" : "清空"} on=${sure} off=${!n} go=${clr}/></div></div>`;
}
