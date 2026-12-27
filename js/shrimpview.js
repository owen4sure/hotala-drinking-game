// 賽蝦：偷偷押、分段看、中途動手腳
import { html, useState, useEffect } from "../vendor/preact.js";
import { Pan, Gap, Res, Next, Wait } from "./play.js";
import { useLeft } from "./word.js";
import { SHRIMP } from "./models.js";
import { sfx, buzz } from "./audio.js";

const K = ["一", "二", "三", "四", "五"], dot = i => html`<span class="sdt" style=${`background:${SHRIMP[i][0]}`}/>`;
const Left = ({ c }) => { const n = useLeft(c); return c.g.endAt ? html`<p class="mnl">${n} 秒後開跑</p>` : null; };
// 上一輪誰動了誰
const Hands = ({ c, L }) => L.length ? html`<div class="shd">${L.map(([p, x]) => html`<span key=${p} class=${x > 0 ? "up" : "dn"}><b>${c.nm(p)}</b>${x > 0 ? "幫" : "潑"}<i style=${`color:${SHRIMP[Math.abs(x) - 1][0]}`}>${SHRIMP[Math.abs(x) - 1][1]}</i></span>`)}</div>` : html`<p>這次沒有人動手腳</p>`;
export function shrimp(c) {
  const { g, me } = c, my = g.bets?.[me], done = me in g.v && !c.local, [how, set] = useState(1), key = g.ph + g.leg + me, tv = c.sess.screen;
  useEffect(() => { set(1); if (g.ph === "hand") { sfx("ding"); buzz(30); } }, [key]);
  if (g.ph === "bet") return html`<${Gap}/><${Pan} c><h2>${c.local ? c.nm(me) + "，" : ""}偷偷押一隻</h2>${done ? html`<p>你押了${SHRIMP[g.v[me]][1]}，先不要說出來</p><${Wait} c=${c}/>` : html`<p>${tv ? "用手機押，先不要說" : "先不要說你押誰"}</p>${tv ? html`<${Wait} c=${c}/>` : html`<div class="shb">${SHRIMP.map(([col, n], i) => html`<button key=${i} style=${`background:${col}`} onClick=${() => { sfx("ok"); c.act("bet", i); }}>${n}</button>`)}</div>`}`}<//>`;
  if (g.ph === "race") return html`<${Gap}/><${Pan} c><h2>${g.leg >= g.legs ? "最後衝刺！" : `第${K[g.leg - 1]}段`}</h2>${g.hands ? html`<${Hands} c=${c} L=${g.hands}/>` : html`<p>跑完這段，可以動手腳</p>`}${my !== undefined && !c.local && html`<p class="shm">${dot(my)}你押${SHRIMP[my][1]}</p>`}<//>`;
  if (g.ph === "hand") {
    const rk = [0, 1, 2, 3, 4].sort((a, b) => g.now[b] - g.now[a]), can = !tv && (g.in || []).includes(me);
    return html`<${Gap}/><${Pan} c><h2>${c.local ? c.nm(me) + "，" : ""}動手腳嗎？</h2><p>現在${SHRIMP[rk[0]][1]}領先${my !== undefined && !c.local ? `，你押的${SHRIMP[my][1]}第${K[rk.indexOf(my)]}` : ""}</p>${!can || done ? html`${done && html`<p>${g.v[me] ? `你${g.v[me] > 0 ? "幫" : "潑"}了${SHRIMP[Math.abs(g.v[me]) - 1][1]}，開跑就會公布` : "你這次不動手"}</p>`}<${Wait} c=${c}/>` : html`<div class="seg mt">${[[1, "幫牠加油"], [-1, "潑牠冷水"]].map(([k, t]) => html`<button key=${k} aria-pressed=${how === k} onClick=${() => { sfx("tap"); set(k); }}>${t}</button>`)}</div><div class="shb">${SHRIMP.map(([col, n], i) => html`<button key=${i} style=${`background:${col}`} aria-label=${`${how > 0 ? "幫" : "潑"}${n}`} onClick=${() => { sfx(how > 0 ? "ok" : "gulp"); buzz(25); c.act("hand", how * (i + 1)); }}>${n}<small>第${K[rk.indexOf(i)]}</small></button>`)}</div><button class="b pap sm mt" onClick=${() => { sfx("tap"); c.act("hand", 0); }}>不動手，裝沒事</button>`}<${Left} c=${c}/><//>`;
  }
  const by = i => Object.keys(g.bets).filter(k => g.bets[k] === i), two = g.two || [], one = g.lose.filter(i => !two.includes(i));
  // 幫別人、潑自己押的，都是煙霧彈
  const spy = (g.all || []).filter(([, p, x]) => c.P(p) && (x > 0 ? x - 1 !== g.bets[p] : -x - 1 === g.bets[p])).slice(0, 2);
  return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? `冠軍是${SHRIMP[g.rk[0]][1]}` : "全部押中，碰個杯"} p=${`${two.length ? `${c.names(two)} 押到最後一名，喝兩口。` : ""}${one.length ? `${c.names(one)} 喝一口。` : ""}`}/><ul class="li">${g.rk.map((i, k) => html`<li key=${i}>${dot(i)}<span>第${K[k]}名 ${SHRIMP[i][1]}</span><em>${c.names(by(i))}</em></li>`)}</ul>${spy.map(([, p, x], i) => html`<p class="shs" key=${i}>${c.nm(p)}押${SHRIMP[g.bets[p]][1]}，卻${x > 0 ? "幫" : "潑"}了${SHRIMP[Math.abs(x) - 1][1]}</p>`)}<${Next} c=${c} t="再賽一場"/><//>`;
}
