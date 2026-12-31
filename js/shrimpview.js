import { html, useRef } from "../vendor/preact.js";
import { Res, Next } from "./play.js";
import { useLeft } from "./word.js";
import { SHRIMP } from "./flat.js";
function Racer({ color, i }) {
  return html`<svg viewBox="0 0 61 40" preserveAspectRatio="xMaxYMid meet" fill="none" stroke="#fff1cd" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <ellipse cx="38" cy="32" rx="20" ry="2.6" fill="#082f46" stroke="none"/>
    <g class="prawnBody">
      <path class="prawnLeg" d="M33 20l-5 8-5 1m16-9-4 9-5 1m15-10-2 8-5 2m12-10 3 7-5 3"/>
      <path d="M55 16Q65 4 73 9M54 14Q53 2 41 6"/>
      <path fill=${color} d="M24 20Q12 14 12 22l8 2q-6 5-1 8l9-8q12 4 25 0 13-4 4-11-17-10-33 7Z"/>
      <path d="M28 17l4 7m2-11 5 11m2-13 5 13M46 14l-3-1"/>
      <circle cx="53" cy="15" r="3.7" fill="#351c12"/><circle cx="54" cy="14" r="1" fill="white" stroke="none"/>
      <path d="M53 21l3-1M54 24l6 1 4-3m-4 3 5 1"/>
      ${[
        html`<path stroke="#ffdf52" stroke-width="3" d="M38 12l15-4M39 12L30 6m9 6-11 2"/>`,
        html`<path fill="#152538" stroke="#ffc546" d="M43 13h17l-2 6h-5l-2-4-2 4h-4Z"/>`,
        html`<path fill="#ffce2a" d="M40 10l-2-8 6 4 4-6 3 6 6-3-3 8Z"/>`,
        html`<path fill="#87dc55" d="M46 11Q33 9 35 2q9 0 11 9Q48 0 56 2q0 8-10 9Z"/>`,
        html`<path fill="#ff98a3" d="M46 10Q32 0 36 13l10-3q11 7 10-5Z"/>`
      ][i]}
    </g>
  </svg>`;
}
export function shrimp(c) {
  const {g,me}=c, left=useLeft(c), bet=g.ph==="bet", end=g.ph==="end";
  const delay=useRef({});
  if (g.ph==="race" && delay.current.r!==g.r) delay.current={r:g.r,ms:Math.min(0,g.since-c.sess.now())};
  const entries=Object.keys(g.bets||{}), mine=c.local || c.sess.screen?null:bet?g.v[me]:g.bets?.[me];
  const same=entries.length && new Set(Object.values(g.bets)).size===1 && g.bets[entries[0]]!=null;
  const seats=[[0,1,2],[1,2,0],[2,0,1],[0,2,1]];
  const order=end?g.rk:bet && c.local?seats[g.need.indexOf(me)]||seats[0]:seats[0];
  const last=end && SHRIMP[g.rk[g.rk.length-1]][1];
  return html`<section class=${"banquet prawnRace "+g.ph}>
    ${end?html`<div class="dishResult"><${Res} c=${c} h=${g.lose.length?null:"全桌免喝"} p=${(same?"全桌押"+SHRIMP[g.bets[entries[0]]][1]+"，":"")+last+" 最後到"+(entries.some(i=>g.bets[i]==null)?"，沒押也算輸":"")}/><${Next} c=${c} t="再跑一趟"/></div>`:
    html`<strong>${bet?me in g.v?"等大家押好":"押一隻":"衝啊！"}　${left} 秒</strong>`}
    ${order.map((i,k)=>{
      const [color,name]=SHRIMP[i], chosen=mine===i;
      const body=html`<${Racer} color=${color} i=${i}/>`;
      if (bet) return html`<button class="prawnPick" aria-pressed=${chosen} disabled=${c.sess.screen||me in g.v} onClick=${()=>c.act("bet",i)}>${body}${name}${chosen?" · 你押的":""}</button>`;
      const fans=entries.filter(p=>g.bets[p]===i).map(c.raw);
      return html`<div class=${"prawnLane"+(chosen?" backed":"")}>
        <div><b>${end?k+1+"　":""}${name}${chosen?" · 你押的":""}</b> ${fans.join("、")||"沒人押"}</div>
        ${!end && html`<div class="prawnTrack"><i style=${{animationDuration:g.finish[i]+"ms",animationDelay:delay.current.ms+"ms","--progress":(8-left)*12.5+"%"}}>${body}</i></div>`}
      </div>`;
    })}
  </section>`;
}
