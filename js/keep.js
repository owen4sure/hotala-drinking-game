import { billPoster } from "./closing.js";
// 好笑的畫和句子存成一張長圖，傳到群組。圖只在自己的手機上畫，不會上傳
import { html } from "../vendor/preact.js";
import { SIGN, BODY, rr, ell, lg, txt, label } from "./fx.js";
import { sfx } from "./audio.js";
import { INKS, paint } from "./ink.js";
const HAND = getComputedStyle(document.documentElement).getPropertyValue("--hand").trim() || BODY, INK = "#2a1610", W = 1080, M = 60;
export { INKS };
// 照寬度斷行，標點不放行首
const wrap = (x, t, w) => { const L = [""]; for (const c of String(t)) { const l = L[L.length - 1]; if (l && x.measureText(l + c).width > w && !"，。、？！」』）…".includes(c)) L.push(c); else L[L.length - 1] += c; } return L; };
/* o = { t: 遊戲名, s: 副標, L: [{ who, t, hot } 或 { who, d, pal } 或 { dots: [[色, 名字, 亮]] }] } */
async function poster(o) {
  const all = o.t + (o.s || "") + "呼乾啦掃碼開一桌" + o.L.map(i => (i.who || "") + (i.t || "") + (i.x || "") + (i.dots || []).map(d => d[1]).join("")).join("");
  await Promise.race([Promise.all([document.fonts?.load(`60px ${SIGN}`, all), document.fonts?.load(`700 40px ${HAND}`, all), document.fonts?.load(`900 30px ${BODY}`, all)]).catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
  const c = document.createElement("canvas"); c.width = W; c.height = 10; let x = c.getContext("2d");
  const IN = W - M * 2, rows = o.L.map(i => { if (i.fn) return { ...i, h: i.h + 64 }; if (i.d) return { ...i, h: 850 + 64 }; if (i.dots) { let X = 0, r = 1; x.font = `900 32px ${BODY}`; const P = i.dots.map(d => { const w = x.measureText(d[1]).width + 74; if (X + w > IN) { X = 0; r++; } const q = [X, r - 1, w]; X += w + 14; return q; }); return { ...i, P, h: r * 72 }; } x.font = `700 ${i.hot ? 62 : 52}px ${HAND}`; const T = wrap(x, i.t, IN - 110); return { ...i, T, h: 64 + 70 + T.length * (i.hot ? 82 : 70) }; }), gap = 30, top = 250, H = top + rows.reduce((n, r) => n + r.h + gap, 0) + 150;
  c.height = H; x = c.getContext("2d"); x.fillStyle = lg(x, 0, 0, 0, H, "#7a1711", "#3a0f0a", "#22100b"); x.fillRect(0, 0, W, H);
  x.strokeStyle = "rgba(255,207,51,.5)"; x.lineWidth = 4; rr(x, 22, 22, W - 44, H - 44, 34); x.stroke();
  label(x, o.t, W / 2, 112, 108, "#ffcf33", { o: INK, lw: 20 }); if (o.s) txt(x, o.s, W / 2, 200, 36, "#ffe9c4", { w: 900, f: BODY });
  let y = top; rows.forEach((r, k) => {
    if (r.dots) { r.dots.forEach(([col, n, on], i) => { const [X, l, w] = r.P[i], Y = y + l * 72; rr(x, M + X, Y, w, 58, 16); x.fillStyle = on ? "#d5261c" : "#fff7e6"; x.fill(); ell(x, M + X + 30, Y + 29, 13, 13); x.fillStyle = col; x.fill(); if (on) { x.lineWidth = 4; x.strokeStyle = "#fff"; x.stroke(); } txt(x, n, M + X + 52, Y + 30, 32, on ? "#fff" : INK, { a: "left", w: 900, f: BODY }); }); y += r.h + gap; return; }
    txt(x, r.who, M + 8, y + 28, 34, r.hot ? "#ffcf33" : "#f0c9a0", { a: "left", w: 900, f: BODY });
    if (r.fn) { x.save(); x.translate(M, y + 60); r.fn(x); x.restore(); }
    else if (r.d) { const s = 850, X = (W - s) / 2, Y = y + 60; x.save(); rr(x, X, Y, s, s, 26); x.fillStyle = "#fffdf6"; x.fill(); x.clip(); x.translate(X, Y); if (r.d.length) paint(x, s / 1000, r.d, { pal: r.pal }); else txt(x, "這個人沒畫出來", s / 2, s / 2, 44, "#b9a58c", { w: 900, f: BODY }); x.restore(); }
    else { rr(x, M, y + 60, IN, r.h - 64, 26); x.fillStyle = r.hot ? "#ffcf33" : "#fff7e6"; x.fill(); r.T.forEach((l, i) => txt(x, l, W / 2, y + 60 + 35 + (i + .5) * (r.hot ? 82 : 70), r.hot ? 62 : 52, INK, { w: 700, f: HAND })); }
    y += r.h + gap;
  });
  label(x, "呼乾啦", M + 100, H - 88, 62, "#ffcf33", { o: INK, lw: 12 }); txt(x, new Date().toLocaleDateString("zh-TW", { year: "numeric", month: "long", day: "numeric" }), W - M, H - 104, 30, "#ffe9c4", { a: "right", w: 900, f: BODY }); txt(x, "手機打開就能玩，不用下載", W - M, H - 62, 28, "#d9b48c", { a: "right", w: 700, f: BODY });
  return c;
}
let box, origin;
function shut() {
  if (!box) return;
  box.remove();
  box = null;
  removeEventListener("keydown", dialogKey, true);
  if (origin?.isConnected) origin.focus({ preventScroll: true });
  origin = null;
}
function dialogKey(e) {
  if (e.key === "Escape") { e.stopPropagation(); shut(); return; }
  if (e.key !== "Tab") return;
  const [first, last] = box.querySelectorAll("button");
  if (e.target === (e.shiftKey ? first : last) || !box.contains(e.target)) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}
export async function keep(o, el, opener = el || document.activeElement) {
  if (box || el?.disabled) return; if (el) el.disabled = true;
  try {
    const c = await (o.bill ? billPoster(o) : poster(o)), src = c.toDataURL("image/jpeg", .9), blob = await (await fetch(src)).blob(), name = `呼乾啦-${o.t}.jpg`, f = typeof File === "function" ? new File([blob], name, { type: "image/jpeg" }) : null, can = f && navigator.canShare?.({ files: [f] }) && matchMedia("(pointer:coarse)").matches;
    if (box) return;
    origin = opener;
    box = document.createElement("div"); box.className = "kp"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "存下來"); box.innerHTML = `<div class="kpi"><img alt=""/></div><p></p><div class="row"><button class="b pap">關掉</button><button class="b"></button></div>`;
    box.querySelector("img").src = src; box.querySelector("img").alt = `${o.t}的長圖`; box.querySelector("p").textContent = matchMedia("(pointer:coarse)").matches ? "按住圖片也能存到手機" : "存下來，傳到群組";
    const [no, go] = box.querySelectorAll("button"); go.textContent = can ? "分享或存圖" : "下載圖片"; no.onclick = () => { sfx("back"); shut(); }; box.onclick = e => { if (e.target === box) shut(); };
    const status = box.querySelector("p");
    status.setAttribute("role","status");
    go.onclick = async () => {
      sfx("ok");
      if (can) {
        try { await navigator.share({ files:[f] }); status.textContent="分享完成，可以關閉"; return; }
        catch (e) { if (e.name === "AbortError") { status.textContent="已取消，可再分享或長按圖片"; return; } }
      }
      const a = document.createElement("a");
      a.href = src; a.download = name; document.body.append(a);
      try { a.click(); status.textContent="已下載，請查看下載項目"; go.textContent="再下載一次"; }
      catch { status.textContent="下載失敗，請長按圖片儲存"; }
      finally { a.remove(); }
    };
    document.body.append(box); addEventListener("keydown", dialogKey, true); go.focus({ preventScroll: true });
  } catch { shut(); if (el) el.textContent="產圖失敗，點此重試"; } finally { if (el) el.disabled = false; }
}
addEventListener("hashchange", shut);
// 電視上沒有人能點，所以不顯示
export const Keep = ({ c, o, t = "存成圖片傳給大家", s }) => c.sess.screen ? null : html`<button class=${"b pap sm sv" + (s ? "" : " mt")} onClick=${e => { sfx("tap"); keep(o(), e.currentTarget); }}>${t}</button>`;
