// 賽蝦：偷偷押、分段看、中途動手腳
import { html, useState, useEffect, useLayoutEffect, useRef } from "../vendor/preact.js";
import { Pan, Gap, Res, Next, Wait, SIPS } from "./play.js";
import { useLeft } from "./word.js";
import { SHRIMP } from "./flat.js";
import { sfx, buzz } from "./audio.js";

const K = ["一", "二", "三", "四", "五"], dot = i => html`<span class="sdt" style=${`background:${SHRIMP[i][0]}`}/>`;
function Racer({ color, wet, boost }) {
  return html`<svg viewBox="0 0 61 40" preserveAspectRatio="xMaxYMid meet" fill="none" stroke="#fff1cd" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <ellipse cx="38" cy="32" rx="20" ry="2.6" fill="#082f46" stroke="none"/>
    ${boost && html`<path class="prawnBoost" stroke="#ffd354" stroke-width="2.5" d="M3 14h9M0 20h16M6 26h8"/>`}
    <g class="prawnBody">
      <path class="prawnLeg" d="M33 20l-5 8-5 1m16-9-4 9-5 1m15-10-2 8-5 2m12-10 3 7-5 3"/>
      <path d="M55 16Q65 4 73 9M54 14Q53 2 41 6"/>
      <path fill=${color} d="M24 20Q12 14 12 22l8 2q-6 5-1 8l9-8q12 4 25 0 13-4 4-11-17-10-33 7Z"/>
      <path d="M28 17l4 7m2-11 5 11m2-13 5 13M46 14l-3-1"/>
      <circle cx="53" cy="15" r="3.7" fill="#351c12"/><circle cx="54" cy="14" r="1" fill="white" stroke="none"/>
      <path d="M53 21l3-1M54 24l6 1 4-3m-4 3 5 1"/>
    </g>
    ${wet && html`<g class="prawnWater" fill="#55dfff" stroke="#e5ffff">
      <path d="M14 4q14 3 18 12L42 7l-3 11 9-4q-2 12-18 10L16 12l8 1Z"/>
      <circle cx="51" cy="6" r="2.5"/><circle cx="17" cy="28" r="2.8"/><circle cx="31" cy="4" r="2"/>
    </g>`}
  </svg>`;
}
// 和立體賽道共用每段的實際位置，只顯示上一段已公開的動作
function Track({ c }) {
  const { g } = c, flat = document.documentElement.classList.contains("no3d"), racing = g.ph === "race";
  const ref = useRef(), hands = racing && g.hands ? g.hands.map(a => a[1]) : [];
  const pos = g.ph === "hand" && g.now || g.tr?.map(a => a[a.length - 1]);
  useLayoutEffect(() => {
    if (!flat || !racing || !g.tr || !ref.current) return;
    const age = Math.max(0, c.sess.now() - (g.since || c.sess.now())), runs = [], timers = [];
    const cue = (t, name) => { if (age < t + 200) timers.push(setTimeout(() => sfx(name), Math.max(0, t - age))); };
    cue(0, "race");
    if (hands.some(x => x < 0)) cue(520, "splash");
    if (g.leg >= g.legs) {
      cue(3700, "goal");
      // 只標出真的到線者，名次留給正式開獎
      timers.push(setTimeout(() => ref.current?.classList.add("arrived"), Math.max(0, 3700 - age)));
    }
    if (age < 3700 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ref.current.querySelectorAll(".prawnRun>div").forEach((el, i) => {
        if (el.animate) runs.push(el.animate([g.from?.[i] || 0, ...g.tr[i]].map(x => ({ transform: `translateX(${x * 100}%)` })), { duration: 3700, delay: -age }));
      });
    }
    return () => { runs.forEach(a => a.cancel()); timers.forEach(h => clearTimeout(h)); };
  }, [flat, racing, g.leg]);
  if (!flat || !pos) return html`<${Gap}/>`;
  return html`<div class="gap felt prawnTrack" data-stage><div class="feltArt">
    <div class=${"prawnPool" + (racing ? " racing" : "")} ref=${ref}>
      ${SHRIMP.map(([color, name], i) => html`<div class=${"prawnLane" + (pos[i] === 1 ? " atLine" : "")} key=${i} style=${`--hop:-${i * .07}s`}>
        <b>${dot(i)}${name}</b><div class="prawnRun"><div style=${`transform:translateX(${pos[i] * 100}%)`}>
          <${Racer} color=${color} wet=${hands.includes(-i - 1)} boost=${hands.includes(i + 1)}/>
        </div></div>
      </div>`)}
    </div>
  </div></div>`;
}
const Left = ({ c }) => { const n = useLeft(c); return c.g.endAt ? html`<span class="mnl">${n} 秒後${c.g.ph === "call" ? "開獎" : "開跑"}</span>` : null; };
// 上一輪誰動了誰
const Hands = ({ c, L }) => L.length ? html`<div class="shd">${L.map(([p, x]) => html`<span key=${p} class=${x > 0 ? "up" : "dn"}><b>${c.nm(p)}</b>${x > 0 ? "幫" : "潑"}<i style=${`color:${SHRIMP[Math.abs(x) - 1][0]}`}>${SHRIMP[Math.abs(x) - 1][1]}</i></span>`)}</div>` : html`<p>這次沒有人動手腳</p>`;
// 跑完了，開獎前猜他押哪隻
function Call({ c }) {
  const { g, me } = c, [who, set] = useState(null), can = !c.sess.screen && (g.in || []).includes(me), done = me in g.v, h = p => (g.all || []).filter(a => a[1] === p).map(([, , x]) => `${x > 0 ? "幫" : "潑"}${SHRIMP[Math.abs(x) - 1][1]}`).join("、"), o = (g.in || []).filter(i => i !== me && c.P(i));
  return html`<${Gap}/><${Pan} c><h2 class="catchTitle"><${Left} c=${c}/>${who ? `${c.nm(who)}押哪一隻？` : "猜猜誰押了哪隻蝦"}</h2><p>${who ? h(who) || "他完全沒動手腳" : `${SHRIMP[g.rk[0]][1]}第一，${SHRIMP[g.rk[4]][1]}最後。猜中他押誰，他多喝一口；猜錯換你`}</p>${!can || done ? html`${done && html`<p><b>${g.v[me] ? "抓好了，等開獎" : "你這次不抓人"}</b></p>`}<ul class="li shc">${o.map(i => html`<li key=${i}><img class="cup" src=${c.pic(c.P(i)?.av)} alt=""/><span>${c.nm(i)}</span><em>${h(i) || "沒動手"}</em></li>`)}</ul><${Wait} c=${c}/>` : who ? html`<div class="shb">${SHRIMP.map(([col, n], i) => html`<button key=${i} style=${`background:${col}`} onClick=${() => { sfx("slam"); buzz(30); c.act("call", [who, i]); }}>${n}</button>`)}</div><button class="b pap sm mt" onClick=${() => { sfx("tap"); set(null); }}>換一個人抓</button>` : html`<div class="pk mt shp">${o.map(i => html`<button class="o" key=${i} onClick=${() => { sfx("tap"); set(i); }}><img class="cup" src=${c.pic(c.P(i)?.av)} alt=""/>${c.nm(i)}<em>${h(i) || "沒動手"}</em></button>`)}</div><button class="b pap sm mt advance" onClick=${() => { sfx("tap"); c.act("call", 0); }}>不抓人</button>`}<//>`;
}
export function shrimp(c) {
  const { g, me } = c, my = g.bets?.[me], done = me in g.v && !c.local, [how, set] = useState(1), key = g.ph + g.leg + me, tv = c.sess.screen;
  useEffect(() => { set(1); if (g.ph === "hand") { sfx("ding"); buzz(30); } }, [key]);
  if (g.ph === "bet") return html`<${Gap}/><${Pan} c><h2>${c.local ? c.nm(me) + "，" : ""}押誰先到？</h2>${done ? html`<p>${dot(g.v[me])}你押了${SHRIMP[g.v[me]][1]}，先保密</p><p class="tableCall">要幫牠衝，還是幫別隻掩人耳目？</p><${Wait} c=${c}/>` : html`<p>${tv ? "用手機押，先不要說" : "選一隻，別說出來"}</p>${tv ? html`<${Wait} c=${c}/>` : html`<div class="shb">${SHRIMP.map(([col, n], i) => html`<button key=${i} style=${`background:${col}`} onClick=${() => { sfx("ok"); c.act("bet", i); }}>${n}</button>`)}</div>`}`}<//>`;
  if (g.ph === "race") return html`<${Track} c=${c} key=${g.leg}/><${Pan} c><h2>${g.leg >= g.legs ? "最後衝刺！" : `第${K[g.leg - 1]}段`}</h2>${g.hands ? html`<${Hands} c=${c} L=${g.hands}/>` : html`<p>跑完這段，可以動手腳</p>`}${my !== undefined && !c.local && html`<p class="shm">${dot(my)}你押${SHRIMP[my][1]}</p>`}<//>`;
  if (g.ph === "hand") {
    const rk = [0, 1, 2, 3, 4].sort((a, b) => g.now[b] - g.now[a]), can = !tv && (g.in || []).includes(me);
    return html`<${Track} c=${c}/><${Pan} c><h2>${c.local ? c.nm(me) + "，" : ""}動手腳嗎？</h2><p>現在${SHRIMP[rk[0]][1]}領先${my !== undefined && !c.local ? `，你押的${SHRIMP[my][1]}第${K[rk.indexOf(my)]}` : ""}</p>${!can || done ? html`${done && html`<p>${g.v[me] ? `你${g.v[me] > 0 ? "幫" : "潑"}了${SHRIMP[Math.abs(g.v[me]) - 1][1]}，開跑就會公布` : "你這次不動手"}</p>`}<${Wait} c=${c}/>` : html`<div class="seg mt">${[[1, "幫牠加油"], [-1, "潑牠冷水"]].map(([k, t]) => html`<button key=${k} aria-pressed=${how === k} onClick=${() => { sfx("tap"); set(k); }}>${t}</button>`)}</div><div class="shb">${SHRIMP.map(([col, n], i) => html`<button key=${i} style=${`background:${col}`} aria-label=${`${how > 0 ? "幫" : "潑"}${n}`} onClick=${() => { sfx("ok"); buzz(25); c.act("hand", how * (i + 1)); }}>${n}<small>第${K[rk.indexOf(i)]}</small></button>`)}</div><button class="b pap sm mt advance" onClick=${() => { sfx("tap"); c.act("hand", 0); }}>不動手，裝沒事</button>`}<${Left} c=${c}/><//>`;
  }
  if (g.ph === "call") return html`<${Call} c=${c} key=${g.r}/>`;
  const by = i => Object.keys(g.bets).filter(k => g.bets[k] === i), two = g.two || [], one = g.lose.filter(i => !two.includes(i)), cl = (g.cl || []).filter(x => c.P(x[0]) && c.P(x[1]));
  const winner = g.rk[0], start = g.from?.[winner], passed = g.from?.filter(x => x > start).length;
  // 幫別人、潑自己押的，都是煙霧彈
  const spy = (g.all || []).filter(([, p, x]) => c.P(p) && (x > 0 ? x - 1 !== g.bets[p] : -x - 1 === g.bets[p])).slice(0, 2);
  return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? `${SHRIMP[winner][1]}${passed ? `最後一段超過 ${passed} 隻奪冠` : "奪冠"}` : "全部押中，碰個杯"} p=${Object.keys(g.ns || {}).length ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => [n, Object.keys(g.ns).filter(i => g.ns[i] === n)]).filter(x => x[1].length).reverse().map(([n, L]) => `${c.names(L)}喝${SIPS(n)}。`).join("") : ""}/>${cl.length > 0 && html`<p class="shs">抓錯或被抓加一口</p>`}<ul class="li">${g.rk.map((i, k) => html`<li key=${i}>${dot(i)}<span>第${K[k]}名 ${SHRIMP[i][1]}</span><em>${c.names(by(i))}</em></li>`)}</ul>${cl.slice(0, 3).map(([p, i, k, y]) => html`<p class="shs" key=${"c" + p}>${c.nm(p)}抓${c.nm(i)}押${SHRIMP[k][1]}，${y ? "抓到了" : "抓錯"}</p>`)}${spy.map(([, p, x], i) => html`<p class="shs" key=${i}>${c.nm(p)}押${SHRIMP[g.bets[p]][1]}，卻${x > 0 ? "幫" : "潑"}了${SHRIMP[Math.abs(x) - 1][1]}</p>`)}<${Next} c=${c} t="再賽一場"/><//>`;
}
