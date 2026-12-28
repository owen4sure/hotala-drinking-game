// 說誰壞話的畫面：蓋著的秘密牌、起鬨的機率條、掀開或燒掉
import { html, useEffect, useState } from "../vendor/preact.js";
import { odds } from "../shared/gossip.js";
import { Cheer, Moment, Zh, Q, Gap, Pan, People, Wait, Dots, Next, SIPS } from "./play.js";
import { sfx, buzz } from "./audio.js";
import { useLeft } from "./word.js";

// st：shut 蓋著、shake 正在抖、open 掀開、ash 燒掉
const Card = ({ st, q, c, e, n }) => html`<div class=${"gos " + st} role="img" aria-label=${st === "open" ? `${c.nm(e.p)}點了${c.nm(e.x)}，${q}` : st === "ash" ? "題目燒掉了" : `${c.nm(e.p)}點了${c.nm(e.x)}，題目保密`}><em class="gosi">${n}</em><p class="gosn">永遠是秘密</p><div class="gosf"><div class="gosb"><${Pair} c=${c} e=${e}/></div><div class="gosa"><small>${c.nm(e.p)} 點了 ${c.nm(e.x)}</small><b class=${q && q.length > 14 ? "s" : ""}>${q && Zh(q)}</b></div></div>${st === "ash" && [0, 1, 2, 3, 4, 5, 6].map(i => html`<u key=${i} style=${`left:${8 + i * 13}%;animation-delay:${.3 + i * 37 % 5 * .13}s`}></u>`)}</div>`;
const Pair = ({ c, e }) => html`<div class="gosw"><span><img src=${c.pic(c.P(e.p)?.av)} alt=""/>${c.nm(e.p)}</span><i>點了</i><span class="x"><img src=${c.pic(c.P(e.x)?.av)} alt=""/>${c.nm(e.x)}</span></div>`;
const Meter = ({ v, n }) => html`<div class="gosm"><div role="meter" aria-valuenow=${v} aria-valuemin="0" aria-valuemax="100" aria-label="被掀開的機率"><i style=${`width:${v}%`}></i></div><b>${v}%</b><small>被掀開的機率${n ? `，${n} 個人在起鬨` : ""}</small></div>`;

export function Gossip({ c }) {
  const { g, me } = c, e = g.L?.[g.i], tv = c.sess.screen, left = useLeft(c), mine = e && (c.local || !tv && e.x === me), [ok, setOk] = useState(false), boo = Object.keys(g.v).filter(i => i !== e?.x).length;
  useEffect(() => {
    if (g.ph === "name") { sfx("card"); if (mine && !c.local) buzz([30, 40, 30]); }
    if (g.ph === "flip") { const L = [0, 420, 800, 1140, 1440, 1700, 1930, 2140, 2330].map(t => setTimeout(() => { sfx("tick"); if (mine) buzz(10); }, t)); return () => L.forEach(clearTimeout); }
    if (g.ph === "show") { sfx(e.r === "safe" ? "whoosh" : e.r === "bust" ? "slam" : "card"); if (e.r === "bust" && mine) buzz([60, 40, 120]); setOk(false); const h = setTimeout(() => setOk(true), 1700); return () => clearTimeout(h); }
  }, [g.r]);
  useEffect(() => { if (boo && g.ph === "name") sfx("cap"); }, [boo]);
  if (g.ph === "pick") {
    if (tv || !g.ids.includes(me)) return html`<${Gap}/><${Pan} c><h2>${tv ? "每個人的題目都不一樣" : "這局已經開始"}</h2><p>${tv ? "看手機，偷偷點一個在場的人。" : "等一下可以跟著起鬨。"}</p><${Wait} c=${c} open=${!tv} min="2"/><//>`;
    return html`<${Gap}/><${Q} k=${g.q} t=${c.local ? "只有你看得到，不要唸出來" : "只有你看得到"}>${g.q}<//><${Pan} c>${me in g.v && !c.local ? html`<h2>你點了 ${c.nm(g.pick)}</h2><p>${c.nm(g.pick)}會裝沒事，還是忍不住想看？</p><${Wait} c=${c} min="2"/>` : html`<h2>你選誰？</h2><${People} c=${c} ids=${g.ids.filter(i => i !== me && c.ids.includes(i))} sel=${g.pick} on=${i => c.act("pick", i)}/>${!c.local && html`<${Dots}>還有 ${left} 秒<//>`}`}<//>`;
  }
  if (g.ph === "end") {
    const pairs = g.L.filter((a, i) => g.L.some((b, j) => j > i && a.p === b.x && b.p === a.x));
    const pair = pairs[0];
    const top = g.tab.filter(r => r.n === g.tab[0].n), lock = g.L.filter(x => x.r === "safe").length;
    return html`<${Gap}/><${Pan} c><h2>${!g.tab.length ? "沒有人敢講" : g.tab[0].n < 2 ? g.tab.length >= g.ids.length ? "大家都被講了一次" : g.tab.length > 4 ? `${g.tab.length} 個人被講了一次` : `${c.names(top.map(r => r.id))}被講了一次` : `${c.names(top.map(r => r.id))}最常被講`}</h2>${!pair ? html`<${Moment} c=${c}/>` : html`<p class="tableCall">${pairs.length > 1 ? `全桌有 ${pairs.length} 對互點！` : ""}${c.nm(pair.p)}和${c.nm(pair.x)}互點了，原來都在想對方！</p>`}${g.tab.length > 0 && html`<p>${g.tab[0].n > 1 ? `被點了 ${g.tab[0].n} 次。` : ""}${lock ? `有 ${lock} 題永遠是秘密。` : "全部的題目都掀開了。"}</p>`}<ul class="li gosl">${g.L.map((x, i) => html`<li key=${i} class=${x.r}><img class="cup" src=${c.pic(c.P(x.x)?.av)} alt=""/><span><small>${c.nm(x.p)} 點了 <b>${c.nm(x.x)}</b></small>${x.r === "safe" ? "燒掉了" : Zh(x.q)}</span></li>`)}</ul><${Next} c=${c} t="再講一輪"/><//>`;
  }
  if (!e) return html`<${Gap}/>`;
  const v = g.ph === "flip" ? g.pc : c.local ? 50 : odds(boo, c.ids.length - 1), st = g.ph === "name" ? "shut" : g.ph === "flip" ? "shake" : e.r === "safe" ? "ash" : "open", last = g.i >= g.L.length - 1;
  return html`<${Gap}/><${Card} key=${g.i} n=${`第 ${g.i + 1} 個，共 ${g.L.length} 個`} st=${st} q=${st === "open" ? e.q : ""} c=${c} e=${e}/><${Pan} c><div class="gosx">${g.ph === "show" ? html`<h2>${e.r === "buy" ? e.n === 0 ? `${c.nm(e.x)} 已達上限，直接掀開` : `${c.nm(e.x)} 喝一口，掀開了` : e.r === "bust" ? e.n === 0 ? "被掀開了，已達上限免喝" : `被掀開了，${c.nm(e.x)} 喝${SIPS(e.n ?? 2)}` : "沒掀開，題目保密"}</h2>${e.r === "safe" && html`<p>只有 ${c.nm(e.p)} 知道。${(e.bz || g.bo)?.length ? `${c.names(e.bz || g.bo)}起鬨失敗，喝一口。` : ""}</p>`}<${Cheer} c=${c}/>${!tv && (c.boss || mine) && html`<button class="b mt" disabled=${!ok} onClick=${() => { if (!c.flush()) { sfx("card"); c.act("more"); } }}>${last ? "看這桌戰績" : "下一個"}</button>`}`
    : html`${g.ph === "flip" ? html`<${Meter} v=${v}/><p>先別笑，看題目會不會被掀開</p>` : mine ? html`${c.local && html`<p>${c.nm(e.x)}，你想知道題目嗎？</p>`}<div class="gosz"><button class="b red" onClick=${() => { sfx("clink"); c.act("buy"); }}>喝一口，掀開題目</button><button class="b pap" onClick=${() => { sfx("tap"); c.act("bet"); }}>裝沒事，掀開最多兩口</button></div><${Meter} v=${v} n=${boo}/>${!c.local && html`<${Dots}>還有 ${left} 秒，不選就是裝沒事<//>`}`
    : html`<${Meter} v=${v} n=${boo}/>${tv ? html`<${Dots}>${c.nm(e.x)}正在考慮，還有 ${left} 秒<//>` : html`<button class="b mt" disabled=${me in g.v} onClick=${() => { sfx("cap"); buzz(15); c.act("boo"); }}>${me in g.v ? "已起鬨" : "起鬨"}</button><p>${e.p === me ? "題目只有你知道，別笑出來。" : "越多人起鬨越容易掀開。沒掀開，起鬨的喝一口。"}</p>`}`}`}</div><//>`;
}
