// 賽蝦：偷偷押、分段看、中途動手腳
import { html, useState, useEffect, useRef } from "../vendor/preact.js";
import { Pan, Gap, Res, Next, Wait, SIPS } from "./play.js";
import { useLeft } from "./word.js";
import { SHRIMP } from "./models.js";
import { sfx, buzz } from "./audio.js";

const K = ["一", "二", "三", "四", "五"], dot = i => html`<span class="sdt" style=${`background:${SHRIMP[i][0]}`}/>`;
// 和立體賽道共用每段的實際位置
function Track({ g }) {
  const flat = document.documentElement.classList.contains("no3d");
  const ref = useRef();
  useEffect(() => {
    if (!flat || !g.tr || g.ph !== "race" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const runs = g.tr.map((a, i) => ref.current.children[i].querySelector("i").animate(
      [g.from?.[i] || 0, ...a].map(x => ({ transform: `scaleX(${x})` })), 3700));
    return () => runs.forEach(a => a.cancel());
  }, [flat, g.ph, g.leg]);
  const pos = g.ph === "hand" ? g.now : g.tr?.map(a => a[a.length - 1]);
  if (!flat || !pos) return html`<${Gap}/>`;
  return html`<div class="gap felt" data-stage><div class="feltArt"><div class="raceLanes" ref=${ref}>${SHRIMP.map(([color, name], i) => html`<div>${name}<span><i style=${`background:${color};transform:scaleX(${pos[i]})`}/></span></div>`)}</div></div></div>`;
}
const Left = ({ c }) => { const n = useLeft(c); return c.g.endAt ? html`<p class="mnl">${n} 秒後${c.g.ph === "call" ? "開獎" : "開跑"}</p>` : null; };
// 上一輪誰動了誰
const Hands = ({ c, L }) => L.length ? html`<div class="shd">${L.map(([p, x]) => html`<span key=${p} class=${x > 0 ? "up" : "dn"}><b>${c.nm(p)}</b>${x > 0 ? "幫" : "潑"}<i style=${`color:${SHRIMP[Math.abs(x) - 1][0]}`}>${SHRIMP[Math.abs(x) - 1][1]}</i></span>`)}</div>` : html`<p>這次沒有人動手腳</p>`;
// 跑完了，開獎前抓一個人：猜他押哪隻
function Call({ c }) {
  const { g, me } = c, [who, set] = useState(null), can = !c.sess.screen && (g.in || []).includes(me), done = me in g.v, h = p => (g.all || []).filter(a => a[1] === p).map(([, , x]) => `${x > 0 ? "幫" : "潑"}${SHRIMP[Math.abs(x) - 1][1]}`).join("、"), o = (g.in || []).filter(i => i !== me && c.P(i));
  return html`<${Gap}/><${Pan} c><h2>${who ? `${c.nm(who)}押哪一隻？` : "抓一個人"}</h2><p>${who ? h(who) || "他完全沒動手腳" : `${SHRIMP[g.rk[0]][1]}第一，${SHRIMP[g.rk[4]][1]}最後。猜中他押誰，他多喝一口；猜錯換你`}</p>${!can || done ? html`${done && html`<p><b>${g.v[me] ? "抓好了，等開獎" : "你這次不抓人"}</b></p>`}<ul class="li shc">${o.slice(0, 6).map(i => html`<li key=${i}><img class="cup" src=${c.pic(c.P(i)?.av)} alt=""/><span>${c.nm(i)}</span><em>${h(i) || "沒動手"}</em></li>`)}</ul><${Wait} c=${c}/>` : who ? html`<div class="shb">${SHRIMP.map(([col, n], i) => html`<button key=${i} style=${`background:${col}`} onClick=${() => { sfx("slam"); buzz(30); c.act("call", [who, i]); }}>${n}</button>`)}</div><button class="b pap sm mt" onClick=${() => { sfx("tap"); set(null); }}>換一個人抓</button>` : html`<div class="pk mt shp">${o.map(i => html`<button class="o" key=${i} onClick=${() => { sfx("tap"); set(i); }}><img class="cup" src=${c.pic(c.P(i)?.av)} alt=""/>${c.nm(i)}<em>${h(i) || "沒動手"}</em></button>`)}</div><button class="b pap sm mt advance" onClick=${() => { sfx("tap"); c.act("call", 0); }}>不抓人</button>`}<${Left} c=${c}/><//>`;
}
export function shrimp(c) {
  const { g, me } = c, my = g.bets?.[me], done = me in g.v && !c.local, [how, set] = useState(1), key = g.ph + g.leg + me, tv = c.sess.screen;
  useEffect(() => { set(1); if (g.ph === "hand") { sfx("ding"); buzz(30); } }, [key]);
  if (g.ph === "bet") return html`<${Gap}/><${Pan} c><h2>${c.local ? c.nm(me) + "，" : ""}偷偷押一隻</h2>${done ? html`<p>你押了${SHRIMP[g.v[me]][1]}，先不要說出來</p><${Wait} c=${c}/>` : html`<p>${tv ? "用手機押，先不要說" : "先不要說你押誰"}</p>${tv ? html`<${Wait} c=${c}/>` : html`<div class="shb">${SHRIMP.map(([col, n], i) => html`<button key=${i} style=${`background:${col}`} onClick=${() => { sfx("ok"); c.act("bet", i); }}>${n}</button>`)}</div>`}`}<//>`;
  if (g.ph === "race") return html`<${Track} g=${g} key=${g.leg}/><${Pan} c><h2>${g.leg >= g.legs ? "最後衝刺！" : `第${K[g.leg - 1]}段`}</h2>${g.hands ? html`<${Hands} c=${c} L=${g.hands}/>` : html`<p>跑完這段，可以動手腳</p>`}${my !== undefined && !c.local && html`<p class="shm">${dot(my)}你押${SHRIMP[my][1]}</p>`}<//>`;
  if (g.ph === "hand") {
    const rk = [0, 1, 2, 3, 4].sort((a, b) => g.now[b] - g.now[a]), can = !tv && (g.in || []).includes(me);
    return html`<${Track} g=${g}/><${Pan} c><h2>${c.local ? c.nm(me) + "，" : ""}動手腳嗎？</h2><p>現在${SHRIMP[rk[0]][1]}領先${my !== undefined && !c.local ? `，你押的${SHRIMP[my][1]}第${K[rk.indexOf(my)]}` : ""}</p>${!can || done ? html`${done && html`<p>${g.v[me] ? `你${g.v[me] > 0 ? "幫" : "潑"}了${SHRIMP[Math.abs(g.v[me]) - 1][1]}，開跑就會公布` : "你這次不動手"}</p>`}<${Wait} c=${c}/>` : html`<div class="seg mt">${[[1, "幫牠加油"], [-1, "潑牠冷水"]].map(([k, t]) => html`<button key=${k} aria-pressed=${how === k} onClick=${() => { sfx("tap"); set(k); }}>${t}</button>`)}</div><div class="shb">${SHRIMP.map(([col, n], i) => html`<button key=${i} style=${`background:${col}`} aria-label=${`${how > 0 ? "幫" : "潑"}${n}`} onClick=${() => { sfx(how > 0 ? "ok" : "gulp"); buzz(25); c.act("hand", how * (i + 1)); }}>${n}<small>第${K[rk.indexOf(i)]}</small></button>`)}</div><button class="b pap sm mt advance" onClick=${() => { sfx("tap"); c.act("hand", 0); }}>不動手，裝沒事</button>`}<${Left} c=${c}/><//>`;
  }
  if (g.ph === "call") return html`<${Call} c=${c} key=${g.r}/>`;
  const by = i => Object.keys(g.bets).filter(k => g.bets[k] === i), two = g.two || [], one = g.lose.filter(i => !two.includes(i)), cl = (g.cl || []).filter(x => c.P(x[0]) && c.P(x[1]));
  // 幫別人、潑自己押的，都是煙霧彈
  const spy = (g.all || []).filter(([, p, x]) => c.P(p) && (x > 0 ? x - 1 !== g.bets[p] : -x - 1 === g.bets[p])).slice(0, 2);
  return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? `冠軍是${SHRIMP[g.rk[0]][1]}` : "全部押中，碰個杯"} p=${Object.keys(g.ns || {}).length ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => [n, Object.keys(g.ns).filter(i => g.ns[i] === n)]).filter(x => x[1].length).reverse().map(([n, L]) => `${c.names(L)}喝${SIPS(n)}。`).join("") : ""}/><ul class="li">${g.rk.map((i, k) => html`<li key=${i}>${dot(i)}<span>第${K[k]}名 ${SHRIMP[i][1]}</span><em>${c.names(by(i))}</em></li>`)}</ul>${cl.slice(0, 3).map(([p, i, k, y]) => html`<p class="shs" key=${"c" + p}>${c.nm(p)}抓${c.nm(i)}押${SHRIMP[k][1]}，${y ? "抓到了" : "抓錯"}</p>`)}${spy.map(([, p, x], i) => html`<p class="shs" key=${i}>${c.nm(p)}押${SHRIMP[g.bets[p]][1]}，卻${x > 0 ? "幫" : "潑"}了${SHRIMP[Math.abs(x) - 1][1]}</p>`)}<${Next} c=${c} t="再賽一場"/><//>`;
}
