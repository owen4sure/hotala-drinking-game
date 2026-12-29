// 中文字型一批一批到。畫進圖裡的字要知道「當時字到了沒」，沒到的那幾張之後重做。
// 不靠瀏覽器的 fonts.check 和 loadingdone：Safari 字還沒到也說有，到了也不一定通知
const faces = new Map(), known = new Set(), asked = new Set(); let count = -1;
export function clearGlyphs() { known.clear(); asked.clear(); }
const weights = f => { const w = String(f.weight || "400").replace("normal", "400").replace("bold", "700").split(/\s+/).map(Number); return [w[0], w[1] ?? w[0]]; };
const scan = () => {
  if (document.fonts.size === count) return; count = document.fonts.size; faces.clear();
  for (const f of document.fonts) { const n = f.family.replace(/["']/g, ""), R = (f.unicodeRange || "U+0-10FFFF").split(",").map(r => { const m = r.trim().slice(2).split("-"), a = parseInt(m[0].replace(/\?/g, "0"), 16); return [a, m[1] ? parseInt(m[1], 16) : parseInt(m[0].replace(/\?/g, "F"), 16)]; }); if (!faces.has(n)) faces.set(n, []); faces.get(n).push({ f, R, w: weights(f) }); }
};
const OURS = /"?(WDXL Lubrifont TC|Chiron GoRound TC|LXGW WenKai TC)"?/;
// 這串字用這個字型畫，現在是不是還會變成系統字
export const missing = (font, text) => {
  const n = OURS.exec(font)?.[1]; if (!n || !document.fonts) return false; const m = /\b([1-9]00|bold)\b/.exec(font), w = m ? m[1] === "bold" ? 700 : +m[1] : 400; let scanned = false;
  for (const c of new Set(String(text))) {
    if (c <= " ") continue; const k = n + w + c; if (known.has(k)) continue; if (!scanned) { scan(); scanned = true; }
    const all = faces.get(n); if (!all) return true; const p = c.codePointAt(0), hit = all.filter(q => q.R.some(([a, b]) => p >= a && p <= b)), same = hit.filter(q => w >= q.w[0] && w <= q.w[1]), use = same.length ? same : hit;
    if (use.length && !use.some(q => q.f.status === "loaded")) { if (!asked.has(k)) { asked.add(k); document.fonts.load(font, String(text)).catch(() => asked.delete(k)); } return true; } known.add(k);
  }
  return false;
};
// 畫圖時順便記下哪些字還沒到
export const watch = (x, q) => { const f = x.fillText; x.fillText = (t, ...a) => { if (missing(x.font, t)) (q.late ||= []).push([x.font, t]); f.call(x, t, ...a); }; return x; };
// 這張圖該不該重做：缺的字都到了就重做。最多每 0.3 秒看一次
export const stale = q => { if (!q.late) return false; const n = performance.now(); if (n < (q.look || 0)) return false; q.look = n + 300; return !q.late.some(([f, t]) => missing(f, t)); };
// 全桌貼圖共用一次字型檢查，最長等一分鐘。
const waiting = new Set();
let fontTimer;
function forget(job) {
  waiting.delete(job);
  if (!waiting.size) { clearInterval(fontTimer); fontTimer = null; }
}
export function later(q, again) {
  if (!q.late) return;
  const job = { q, again, until: performance.now() + 60000 };
  waiting.add(job);
  if (!fontTimer) fontTimer = setInterval(() => {
    for (const item of [...waiting]) {
      const ready = !item.q.late.some(([f,t]) => missing(f,t));
      if (ready || performance.now() >= item.until) forget(item);
      if (ready) item.again();
    }
  }, 300);
  return () => forget(job);
}
