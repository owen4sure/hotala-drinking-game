// 鬧場：先出局的人把抹布丟到朋友的畫面上。規則在 shared/games.js 的 zap
import { html, useEffect, useState } from "../vendor/preact.js";
import { ownMoment } from "./seen.js";
import { GAMES, prey, ZAP, ZAP_CD, ZAP_SAFE } from "../shared/games.js";
import { TAU, clamp, sprite, put, txt, BODY } from "./fx.js";
import { buzz, sfx } from "./audio.js";

const INK = "#2a1610", FLY = .2, STAY = 1.25;
const here = (c, i) => c.P(i)?.on && !c.P(i).off;
export const canZap = c => !c.local && ZAP.includes(c.S.game) && prey(c.g, c.me).some(i => here(c, i));
export function Zap({ c, pos }) {
  const g = c.g, [, up] = useState(0), L = prey(g, c.me).filter(i => here(c, i)), fmt = GAMES[c.S.game].fmt || (n => n + " " + GAMES[c.S.game].unit); useEffect(() => { const h = setInterval(() => up(n => n + 1), 250); return () => clearInterval(h); }, []);
  const now = c.sess.now(), wait = Math.ceil(((g.zc?.[c.me] || 0) + ZAP_CD - now) / 1000), mine = (g.zk || []).filter(z => z[0] === c.me).at(-1), z = g.zl;
  const live = g.ids.filter(i => !(i in g.v) && here(c,i) && !pos[i]?.d[2]);
  if (!live.length && !L.length) return null;
  const focus = live.reduce((a,i) => !a || (pos[i]?.d[0] ?? -1) > (pos[a]?.d[0] ?? -1) ? i : a, null);
  const d = pos[focus]?.d;
  const rival = c.S.game === "stack" && d && live.reduce((a,i) =>
    i !== focus && pos[i] && (!a || pos[i].d[0] > pos[a].d[0]) ? i : a, null);
  const cue = i => {
    if (c.S.game !== "order") return "";
    if (g.zv?.[i]) return "中過";
    const seat = (g.ids.indexOf(i) - g.ids.indexOf(c.me) + g.ids.length) % g.ids.length;
    if (seat === g.ids.length - 1) return "上家";
    if (seat === 1) return "下家";
    return c.P(i)?.wins ? c.P(i).wins + "勝" : "";
  };
  const jump = c.S.game === "run" && d ? clamp(d[1]/6,0,28) : 0;
  return html`<div class="watchGame">
    <div class="watchSeat">
      <p>你　${fmt(g.v[c.me])}</p><strong>${ownMoment(c)}</strong>
      ${focus && html`<div class="watchLead" data-focus=${focus}>
        <img style=${"transform:translateY(-"+jump+"px)"} src=${c.pic(c.P(focus).av)} alt=""/>
        <span><small>跟看</small> ${c.raw(focus)}<b>${d ? fmt(d[0]) : "還在玩"}</b>${rival && html`<small>${c.raw(rival)}${d[0] === pos[rival].d[0] ? " 同層" : " 差 " + (d[0]-pos[rival].d[0]) + " 層"}</small>`}</span>
      </div>`}
    </div>
    ${L.length > 0 && html`<div class="zap"><p>${mine ? html`<b>你害到${c.raw(mine[1])}了！</b>` : wait > 0 ? z?.[1] === c.me ? html`<b>丟中${c.raw(z[2])}！</b>再 ${wait} 秒可以丟` : `再 ${wait} 秒可以丟` : "丟抹布給誰？"}</p><div>${L.map(i => { const safe = now - (g.zv?.[i]?.[1] || 0) < ZAP_SAFE; return html`<button key=${i} disabled=${wait > 0 || safe} onClick=${() => { sfx("whoosh"); buzz(20); c.act("zap", i); }}><img src=${c.pic(c.P(i)?.av)} alt=""/><span>${c.raw(i)}<small>${pos[i] ? fmt(pos[i].d[0]) : "還在玩"} ${safe ? "保護中" : cue(i)}</small></span></button>`; })}</div></div>`}</div>`;
}
// 一條溼抹布：藍格子、邊邊捲起來，旁邊噴水
const rag = () => sprite("wetRag", 300, 270, x => {
  const P = [[-112, -78], [-52, -98], [8, -84], [66, -102], [118, -70], [104, -14], [124, 38], [96, 92], [34, 82], [-22, 102], [-78, 84], [-122, 62], [-104, 8], [-126, -34]];
  const path = () => { x.beginPath(); P.forEach(([a, b], i) => { const [c, d] = P[(i + 1) % P.length], m = [(a + c) / 2, (b + d) / 2]; i ? x.quadraticCurveTo(a, b, ...m) : x.moveTo(...m); }); const [a, b] = P[0], [c, d] = P[1]; x.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2); x.closePath(); };
  for (const [a, b, r] of [[-134, -96, 9], [136, -84, 7], [140, 66, 10], [-138, 92, 8], [10, 122, 7], [-10, -122, 6]]) { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fillStyle = "#bfe6f3"; x.fill(); x.lineWidth = 3; x.strokeStyle = INK; x.stroke(); }
  x.save(); x.translate(5, 9); path(); x.fillStyle = "rgba(22,8,4,.4)"; x.fill(); x.restore();
  path(); x.fillStyle = "#f3efe2"; x.fill(); x.save(); path(); x.clip();
  x.fillStyle = "rgba(47,121,178,.5)"; for (let i = -4; i < 5; i++) { x.save(); x.rotate(.09); x.fillRect(i * 46 - 9, -160, 19, 320); x.restore(); x.save(); x.rotate(-.06); x.fillRect(-170, i * 46 - 9, 340, 19); x.restore(); }
  x.lineCap = "round"; x.lineWidth = 7; x.strokeStyle = "rgba(90,70,50,.26)"; for (const [a, b, c, d, e, f] of [[-90, -50, -40, -20, -58, 40], [-10, -70, 12, -10, -8, 60], [70, -64, 48, 0, 82, 56], [-60, 66, 0, 40, 50, 74]]) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(c, d, e, f); x.stroke(); }
  x.lineWidth = 5; x.strokeStyle = "rgba(255,255,255,.75)"; for (const [a, b, c, d, e, f] of [[-82, -52, -32, -22, -50, 36], [78, -62, 57, 0, 90, 50]]) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(c, d, e, f); x.stroke(); }
  x.restore(); path(); x.lineWidth = 6; x.lineJoin = "round"; x.strokeStyle = INK; x.stroke();
}, 2);
// h = {t, n, by}。回傳 false 表示演完了
export function splat(x, h, dt, W, H, name, land) {
  const was = h.t; h.t += dt; const a = h.n * 2.399, X = W * (.5 + Math.cos(a) * .15), Y = H * (.47 + Math.sin(a) * .1), side = h.n % 2 ? 1 : -1, S = Math.min(W, H) * .44 / 250; if (was < FLY && h.t >= FLY) land();
  const k = Math.min(1, h.t / FLY), q = Math.max(0, h.t - FLY), end = clamp((q - STAY) / .3, 0, 1), slide = q * q * H * .05, sq = q < .12 ? 1 + .22 * (1 - q / .12) : 1;
  x.save(); x.globalAlpha = 1 - end; x.translate(X + side * W * .7 * (1 - k) ** 1.4, Y + H * .5 * (1 - k) + slide); x.rotate(side * (1 - k) * 4 + a % .5 - .25); x.scale(S * (1.9 - .9 * k) * sq, S * (1.9 - .9 * k) / sq); put(x, rag(), 0, 0); x.restore();
  if (q > 0) { x.globalAlpha = 1 - end; txt(x, `${name}丟的！`, X, Y + slide + 118 * S + 22, 21, "#ffcf33", { o: INK, lw: 7, w: 900, f: BODY }); x.globalAlpha = 1; } return end < 1;
}
