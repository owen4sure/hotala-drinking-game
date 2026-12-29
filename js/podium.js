// 賽後頒獎台：第三名先上，再來第二、第一，最後灑彩帶。seen(i) 告訴名單可以寫出第 i 名了
import { html, useLayoutEffect, useRef } from "../vendor/preact.js";
import { canvasLoop, FX, TAU, clamp, lg, rg, rr, ell, txt, label, put, capS, shade } from "./fx.js";
import { sfx, buzz } from "./audio.js";
const INK = "#2a1610", COL = ["#ffcf33", "#d3dde4", "#e09a5c"], HI = [60, 44, 30], AT = [1.15, .62, .12];
const back = k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
export function Podium({ rows, pic, draw, seen }) {
  const ref = useRef(), im = useRef({});
  useLayoutEffect(() => {
    const cv = ref.current, x = cv.getContext("2d"), fx = new FX(), R = document.documentElement, Q = Math.min(3, (devicePixelRatio || 1) * (R.classList.contains("tvon") && +R.style.getPropertyValue("--tv") || 1)), n = rows.length, said = {}; let last = 0, t = fx.calm ? 9 : AT[Math.min(2, n - 1)] + .42;
    if (!draw) rows.forEach(r => { const m = new Image(); m.onload = () => animation.refresh(); m.src = pic(r.id); im.current[r.id] = m; });
    const f = (now, first) => {
      if (first) last = now; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; if (!fx.calm) t += dt; const W = cv.clientWidth, H = cv.clientHeight; if (!W) return; if (cv.width !== Math.round(W * Q) || cv.height !== Math.round(H * Q)) { cv.width = Math.round(W * Q); cv.height = Math.round(H * Q); }
      x.setTransform(Q, 0, 0, Q, 0, 0); x.clearRect(0, 0, W, H); const w = Math.min(112, W / 3.25), cx = W / 2, base = H - 6, hk = H / 178;
      if (t > AT[0]) { x.save(); x.translate(cx, base - HI[0] * hk - 40); x.globalAlpha = Math.min(1, (t - AT[0]) * 2) * .5; x.rotate(t * .22); for (let i = 0; i < 12; i++) { x.rotate(TAU / 12); x.beginPath(); x.moveTo(0, 0); x.lineTo(-17, -H); x.lineTo(17, -H); x.fillStyle = "rgba(255,196,50,.34)"; x.fill(); } x.restore(); }
      ell(x, cx, base + 1, w * 1.72, 7); x.fillStyle = "rgba(60,20,5,.2)"; x.fill();
      for (const i of [2, 1, 0]) {
        if (!rows[i]) continue; const r = rows[i], X = cx + [0, -1, 1][i] * (w + 3) + (n === 2 ? [w / 2, w / 2][i] : 0), k = clamp((t - AT[i]) / .34, 0, 1), h = HI[i] * hk * (k ? back(k) : 0), Y = base - h; if (!k) {
          const y = base - HI[i] * hk;
          rr(x, X - w / 2, y, w, base - y, 7); x.fillStyle = "#f1dcb6"; x.fill();
          label(x, "123"[i], X, y + (base - y) / 2, Math.min(26, base - y), "#973822");
          continue;
        }
        if (!said[i] && t > AT[i] + .3) { said[i] = 1; seen?.(i); if (!fx.calm && t < 3) sfx("cap"); }
        rr(x, X - w / 2, Y, w, h + 1, [9, 9, 0, 0]); x.fillStyle = lg(x, 0, Y, 0, base, "#d92a20", "#97140e"); x.fill(); x.lineWidth = 3; x.strokeStyle = INK; x.stroke(); rr(x, X - w / 2 - 4, Y - 5, w + 8, 15, 6); x.fillStyle = lg(x, 0, Y - 5, 0, Y + 10, shade(COL[i], .45), COL[i]); x.fill(); x.stroke();
        if (h > 12) label(x, "123"[i], X, Y + 11 + (h - 11) / 2, Math.min([42, 30, 22][i], Math.max(11, h - 9) * 1.05), COL[i], { o: INK, lw: 7 });
        const j = clamp((t - AT[i] - .22) / .42, 0, 1), y = Y - 8 - (1 - j) * 90 * (1 - j) - Math.abs(Math.sin(t * (i ? 3 : 5) + i)) * (i ? 3 : 5) * (j === 1 ? 1 : 0); if (!j) continue;
        x.save(); x.globalAlpha = Math.min(1, j * 3); ell(x, X, Y - 2, 25, 5); x.fillStyle = "rgba(40,10,0,.3)"; x.fill(); const s = (i ? 56 : 64) * Math.min(1, hk + .03); if (draw) draw(x, r, X, y - s * .42, t, s / 74); else { const m = im.current[r.id]; if (m?.complete && m.naturalWidth) x.drawImage(m, X - s * .62, y - s * 1.16, s * 1.24, s * 1.24); } x.restore();
        if (!i && j === 1) { const cy = y - s * (draw ? .98 : 1.2); x.save(); x.translate(X, cy); x.rotate(Math.sin(t * 5) * .06); x.scale(s / 64, s / 64); x.beginPath(); x.moveTo(-17, 9); x.lineTo(-21, -9); x.lineTo(-8, -1); x.lineTo(0, -14); x.lineTo(8, -1); x.lineTo(21, -9); x.lineTo(17, 9); x.closePath(); x.fillStyle = "#ffcf33"; x.fill(); x.lineWidth = 3; x.lineJoin = "round"; x.strokeStyle = INK; x.stroke(); x.restore(); if (!said.w) { said.w = 1; if (!fx.calm) { buzz(30); for (const q of [-1, 1]) fx.burst(cx + q * W * .4, base - 20, 26, { a: -Math.PI / 2 - q * .42, w: .8, v: 460, g: 620, k: "bit", c: ["#ffcf33", "#d5261c", "#2f9e5b", "#2f7fd0", "#fff3dc"], l: 1.7, s: 7 }); fx.ring(X, y - 30, 90, "#ffcf33", .5, 9); } } }
      }
      fx.step(dt); fx.draw(x);
      if (fx.calm) return false;
      return t > 4 ? 52 : 0;
    };
    // 首次繪製就讓末席站上台，後面照名次揭曉。
    f(performance.now(), true);
    const animation = canvasLoop(cv, f);
    const resize = new ResizeObserver(animation.refresh);
    resize.observe(cv);
    return () => { resize.disconnect(); animation.stop(); };
  }, []);
  return html`<canvas ref=${ref} class="pod" aria-hidden="true"></canvas>`;
}
