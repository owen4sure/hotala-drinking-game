// 今晚規矩：每三局由輸的人定一條，全桌一起守，被抓到就喝。規則在 shared/engine.js 的 law
import { html, useEffect, useState } from "../vendor/preact.js";
import { buzz, sfx } from "./audio.js";
import { LAWMAX } from "../shared/engine.js";

let seen;
export const mineToSet = c => !c.sess.screen && !c.sess.fan && c.S.law?.ph === "pick" && (c.local || c.S.law.by === c.me || !c.P(c.S.law.by)?.on);
export function LawBar({ c, dock }) {
  const L = c.S.law, my = mineToSet(c), key = L && L.id, busy = c.sipBusy();
  const prompt = my && !c.local && c.quiet() && c.idle();
  useEffect(() => {
    if (!prompt || seen === key) return;
    const h = setTimeout(() => { if (c.quiet()) { seen = key; c.sheet("law"); } }, 3800);
    return () => clearTimeout(h);
  }, [key, prompt]);
  if (!L || c.S.rcp) return null; const look = c.sess.screen || c.sess.fan, go = () => { if (my) seen = key; sfx("card"); c.sheet("law"); };
  if (L.ph === "pick") return my ? html`<button class="lawb go" disabled=${busy} onClick=${go}><b>${dock ? "你定規矩" : (c.local ? c.raw(L.by) + "，換你" : "換你") + "定今晚規矩"}</b><span>三選一</span></button>` : html`<p class="lawb"><b>等${c.nm(L.by)}定今晚規矩</b></p>`;
  return look ? html`<p class="lawb"><b>今晚規矩</b><i>${L.q}</i></p>` : html`<button class="lawb" disabled=${busy} onClick=${go}><b>今晚規矩</b><i>${L.q}</i><span>抓人</span></button>`;
}
export function LawSheet({ c, close }) {
  const L = c.S.law, [who, set] = useState(null), [, up] = useState(0); useEffect(() => { const h = setInterval(() => up(n => n + 1), 1000); return () => clearInterval(h); }, []); if (!L) return html`<p>現在沒有規矩。每玩三局，輸的人會定一條。</p>`;
  if (L.ph === "pick") return html`<p>${mineToSet(c) ? "挑一條，全桌都要守，你也要。被抓到的喝一口" : `等${c.nm(L.by)}挑一條`}</p>${mineToSet(c) && html`<div class="pk w mt">${L.c.map((q, k) => html`<button class="o lawo" key=${k} onClick=${() => { sfx("slam"); buzz(30); c.act("law", ["set", k]); close(); }}>${q}</button>`)}</div>`}`;
  const busy = !c.idle(), just = who && c.sess.now() - (L.got?.[who] || 0) < 6300, full = who && (L.hit?.[who] || 0) >= LAWMAX, L2 = c.ids.filter(i => c.local || i !== c.me);
  return html`<div class="lawq">${L.q}</div><p class="c">${c.nm(L.by)}定的，全桌都要守。${L.n ? `抓到 ${L.n} 次了` : "還沒有人被抓到"}</p>${busy ? html`<p class="c mt"><b>這局玩完再抓，先記住是誰</b></p>` : html`<p class="mt">誰壞了規矩？</p><div class="fgx">${L2.map(i => html`<button class="o" key=${i} aria-pressed=${who === i} onClick=${() => { sfx("tap"); set(i); }}><img src=${c.pic(c.P(i)?.av)} alt=""/><span>${c.raw(i)}</span></button>`)}</div><div class="readyDock"><button class="b red" disabled=${!who || just || full} onClick=${() => { sfx("slam"); buzz(40); c.act("law", ["got", who]); close(); }}>${full ? `${c.raw(who)}這條罰滿兩口了` : just ? `${c.raw(who)}剛剛才被抓過` : who ? `抓到${c.raw(who)}了，喝一口` : "先點是誰"}</button></div>`}${c.boss && html`<button class="lk" onClick=${() => { sfx("tap"); c.act("law", ["off"]); close(); }}>不玩這條了</button>`}`;
}
