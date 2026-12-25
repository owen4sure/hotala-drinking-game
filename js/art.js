// 搶杯、憋八秒用的插圖。全部是 SVG，動作用 CSS 做
import { html } from "../vendor/preact.js";
const INK = "#2a1610", SKIN = ["#f2c193", "#e0a878", "#f7d3ae", "#c98d5f"], SLV = ["#d5261c", "#2f7fd0", "#2f9e5b", "#a04fc0", "#f0a81f", "#1fa9a5", "#ef6fa0", "#6b7bd6", "#8a5a3a", "#5b6470", "#b7c53a", "#d98a5a"];
// 從上往下看的手，手指朝上
const Reach = ({ i = 0 }) => html`<g stroke="#6d3517" stroke-width="4" stroke-linejoin="round"><rect x="-30" y="84" width="60" height="420" rx="12" fill=${SLV[i % 12]} stroke=${INK}/><path d="M-30 106h60" stroke="rgba(255,255,255,.4)" stroke-width="5"/><path d="M-21 92V60q-18-14-16-34l-20-18q-7-9 1-15t15 1l16 14V-32q0-9 8-9t8 9v-14q0-9 8-9t8 9v14-8q0-9 8-9t8 9v15q0-8 7.500-8t7.500 8v52q0 24-18 36v29z" fill=${SKIN[i % 4]}/><path d="M-13-28V-2M3-32V-3M19-28V-2" fill="none" stroke-width="3" stroke-linecap="round"/></g>`;
const Rays = ({ c, n = 18 }) => html`<g fill=${c}>${Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832, w = 3.1416 / n * .92; return html`<path d=${`M0 0L${900 * Math.cos(a - w / 2)} ${900 * Math.sin(a - w / 2)}L${900 * Math.cos(a + w / 2)} ${900 * Math.sin(a + w / 2)}Z`}/>`; })}</g>`;
export function Snatch({ go, mine, others, n }) {
  return html`<svg class=${"snt" + (go ? " go" : "")} viewBox="-195 -330 390 660" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g class="rays"><${Rays} c=${go ? "#ffe171" : "#8d150e"}/></g>
    <ellipse cx="0" cy="82" rx="186" ry="180" fill="rgba(30,4,0,.4)"/><circle cx="0" cy="66" r="180" fill="#5e3014"/><circle cx="0" cy="58" r="178" fill="#a8622c"/><circle cx="0" cy="58" r="164" fill="#c47a3a"/>
    <g fill="none" stroke="#a8622c" stroke-width="5" opacity=".75"><path d="M-150 10q150 26 300 0M-160 60q160 24 320 0M-150 112q150 22 300 0M-112 160q110 18 224 0M-116-44q116 20 232 0"/></g>
    ${others.map((o, i) => { const L = others.length, a = L < 2 ? 180 : 68 + i / (L - 1) * 224; return html`<g key=${o.id} transform=${`translate(0 58) rotate(${a})`}><g class=${"hnd" + (o.hit ? " hit" : "")} style=${`--d:${(i * .13) % .5}s`}><${Reach} i=${i + 1}/></g></g>`; })}
    <g transform="translate(0 58)"><g class="mug"><ellipse cx="6" cy="14" rx="70" ry="68" fill="rgba(50,15,0,.4)"/><path d="M56-24h26q16 0 16 24T82 24H56" fill="none" stroke=${INK} stroke-width="22"/><path d="M56-24h26q16 0 16 24T82 24H56" fill="none" stroke="#dff1f6" stroke-width="13"/><circle r="64" fill="#cfe6ec" stroke=${INK} stroke-width="5"/><circle r="54" fill="#f5b22a" stroke=${INK} stroke-width="4"/><path d="M-50-6q-2-34 28-42 18-8 36 2 32 6 34 34 6 20-10 36-14 22-40 20-26 4-38-16-14-14-10-34z" fill="#fffaf0"/><g fill="#efe2c4"><circle cx="-20" cy="-18" r="9"/><circle cx="16" cy="-24" r="6"/><circle cx="24" cy="10" r="10"/><circle cx="-12" cy="20" r="7"/><circle cx="2" cy="-2" r="5"/></g></g></g>
    ${mine !== null && html`<g transform="translate(0 58)"><g class=${"hnd me" + (mine ? " hit" : "")}><${Reach} i=${0}/></g></g>`}
    ${mine && html`<g class="spl" transform="translate(0 58)" fill="#fffaf0" stroke=${INK} stroke-width="3">${Array.from({ length: 11 }, (_, i) => html`<circle r=${7 + i % 3 * 4} style=${`--x:${Math.round(Math.cos(i * .571) * (130 + i % 4 * 18))}px;--y:${Math.round(Math.sin(i * .571) * (130 + i % 3 * 22))}px`}/>`)}</g>`}
  </svg>`;
}
// 憋氣的啤酒杯。抖動速度固定，不會洩漏過了幾秒
export function Breath({ s }) {
  const hold = s === "hold", out = s === "out";
  return html`<svg class=${"brt " + s} viewBox="-150 -150 300 290" aria-hidden="true"><ellipse cx="0" cy="124" rx="92" ry="13" fill="rgba(40,8,0,.3)"/><g class="bod">
    <path d="M70-26h22q30 0 30 42T92 58H72" fill="none" stroke=${INK} stroke-width="30"/><path d="M70-26h22q30 0 30 42T92 58H72" fill="none" stroke="#fff0c9" stroke-width="17"/>
    <path d="M-78-54H78L70 104q-2 18-20 18H-50q-18 0-20-18z" fill=${hold ? "#f0632e" : "#ffc12e"} stroke=${INK} stroke-width="7" stroke-linejoin="round"/><path d="M-62-40l7 132" stroke="rgba(255,255,255,.55)" stroke-width="11" stroke-linecap="round"/>
    <path d="M-90-52q-16-34 18-42 8-34 46-24 24-24 52-2 34-10 42 22 32 8 18 46-14 18-32 4-16 18-34 2-16 20-36 2-14 16-32 0-26 14-42-8z" fill="#fffaf0" stroke=${INK} stroke-width="7" stroke-linejoin="round"/>
    ${hold ? html`<g class="chk"><circle cx="-50" cy="44" r="27" fill="#ff8b5e" stroke=${INK} stroke-width="6"/><circle cx="50" cy="44" r="27" fill="#ff8b5e" stroke=${INK} stroke-width="6"/></g><path d="M-48-2l24 10-24 10M48-2L24 8l24 10" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M-9 48q9-9 18 0" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round"/>`
      : out ? html`<path d="M-50 10q12-14 24 0M26 10q12-14 24 0" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round"/><ellipse cx="0" cy="48" rx="15" ry="19" fill="#7a1a10" stroke=${INK} stroke-width="6"/><g class="puf" fill="#fffaf0" stroke=${INK} stroke-width="4"><circle cx="0" cy="48" r="15"/><circle cx="0" cy="48" r="11"/><circle cx="0" cy="48" r="8"/></g>`
      : html`<g fill="#fff" stroke=${INK} stroke-width="6"><ellipse cx="-34" cy="8" rx="18" ry="21"/><ellipse cx="34" cy="8" rx="18" ry="21"/></g><g fill=${INK} class="eye"><circle cx="-31" cy="10" r="9"/><circle cx="37" cy="10" r="9"/></g><path d="M-18 46q18 17 36 0" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round"/>`}</g></svg>`;
}
