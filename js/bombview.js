// 定時炸彈：主題、亂入的規矩、丟出去、不算
import { html, useState, useEffect } from "../vendor/preact.js";
import { Pan, Gap, Res, Next, People } from "./play.js";
import { sfx, buzz, startTick, stopTick } from "./audio.js";

const LIVE = 5500;
// 剛傳出去的那個詞，幾秒內可以喊不算
function Nope({ c }) {
  const { g, me } = c, left = () => LIVE - (c.sess.now() - g.lt), [on, set] = useState(() => left() > 0), mine = g.nv.includes(me);
  useEffect(() => { const n = left(); set(n > 0); if (n <= 0) return; const t = setTimeout(() => set(false), n); return () => clearTimeout(t); }, [g.r]);
  if (!g.last || c.local || c.duo.length < 3) return null;
  if (!on) return html`<div class="bmn"><p>上一手是${c.nm(g.last)}</p></div>`;
  if (me === g.last || c.sess.screen) return html`<div class="bmn"><p>${g.nv.length ? `${g.nv.length} 人說不算，${g.nq} 人就退回去` : me === g.last ? "丟出去了" : ""}</p></div>`;
  return html`<div class="bmn"><button class="b pap sm" disabled=${mine} onClick=${() => { sfx("bad"); buzz(20); c.act("no"); }}>${mine ? `不算　${g.nv.length} / ${g.nq}` : `${c.nm(g.last)}說的不算${g.nv.length ? `　${g.nv.length} / ${g.nq}` : ""}`}</button></div>`;
}
export function bomb(c) {
  const { g, me } = c, run = g.ph === "run", my = me === g.t || c.local, pick = c.S.opt.bomb === 2 && c.duo.length > 2, neu = g.tw && g.tn === g.n;
  useEffect(() => { if (run) startTick(c.S.opt.bomb === 1 ? 2 : 1); return stopTick; }, [run]);
  useEffect(() => { if (!run) return; if (g.t === me) buzz(g.back ? [60, 40, 60] : 40); if (g.back) sfx("bad"); else if (neu) sfx("spicy"); else if (my && !c.sess.screen && !c.sess.fan) sfx("ding"); }, [g.r]);
  if (g.ph === "end") return html`<${Gap} c=${c}/><${Pan} c><p>已傳 ${g.n} 手</p><h2>${g.q}</h2><div class="mt"><${Res} c=${c} p="炸彈在手上爆了。"/></div><${Next} c=${c} t="下一顆炸彈"/><//>`;
  if (!run) return html`<${Gap} c=${c}/><${Pan} c><h2 style="font-size:39px">${g.q}</h2><p>${c.local ? "" : "誰都能點火，"}${c.nm(g.t)}先說第一個詞</p><button class="b red mt" onClick=${() => { sfx("spicy"); c.act("light"); }}>點燃引信</button><//>`;
  return html`<${Gap} c=${c}/><${Pan} c>${my ? html`<p>已傳 ${g.n} 手</p>` : html`<p class="receiver" role="status">${g.back ? "退回給" : ""}<b>${c.nm(g.t)}</b> 接招 · 已傳 ${g.n} 手</p>`}<h2 class=${"bmq" + (neu && g.tw.k === "swap" ? " new" : "")} key=${g.q}>${g.q}</h2>${g.tw && html`<p class=${"bmt " + g.tw.k} key=${g.tn}>${g.tw.t}</p>`}<${Nope} c=${c}/>${my ? html`<p class="bmy">${g.back ? "大家說不算，再說一個！" : c.local ? `炸彈在 ${c.nm(g.t)} 手上` : "炸彈在你手上！"}</p>${pick ? html`<${People} c=${c} ids=${c.duo.filter(i => i !== g.t)} on=${i => c.act("pass", i)}/>` : html`<button class="b red mt bmb advance" onClick=${() => { sfx("whoosh"); c.act("pass"); }}>說完了，丟出去</button>`}` : null}<//>`;
}
