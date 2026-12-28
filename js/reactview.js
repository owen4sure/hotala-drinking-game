// 搶杯：規則、翻牌、拍、每回合的名次
import { html, useState, useEffect, useRef } from "../vendor/preact.js";
import { RULES, ROUNDS, TINT, HITW, chase } from "../shared/react.js";
import { rng } from "./fx.js";
import { Snatch } from "./art.js";
import { Pan, Gap, Res, Next, Awards } from "./play.js";
import { sfx, buzz } from "./audio.js";

const K = "#2a1610", CUP = {
  beer: html`<path d="M44 26h7q9 0 9 11t-9 11h-7" fill="none" stroke=${K} stroke-width="8"/><path d="M44 26h7q9 0 9 11t-9 11h-7" fill="none" stroke="#dff1f6" stroke-width="3.500"/><path d="M10 18h36l-2 46H12z" fill="#f5b22a" stroke=${K} stroke-width="3.500" stroke-linejoin="round"/><path d="M20 32v22M28 32v22M36 32v22" stroke="#ffdf85" stroke-width="4" stroke-linecap="round"/><path d="M7 21q-3-9 7-10 5-8 14-4 10-4 14 4 9 1 7 10 0 7-7 6-4 5-9 1-5 5-10 0-6 3-10-1-6 1-6-6z" fill="#fffaf0" stroke=${K} stroke-width="3.500"/>`,
  wine: html`<path d="M14 6h32q3 34-16 34T14 6z" fill="#eaf5f7" stroke=${K} stroke-width="3.500" stroke-linejoin="round"/><path d="M16 20h28q-1 18-14 18T16 20z" fill="#a3143a"/><path d="M30 40v20M17 63h26" fill="none" stroke=${K} stroke-width="4.500" stroke-linecap="round"/>`,
  boba: html`<path d="M34 2l-5 20" stroke=${K} stroke-width="8" stroke-linecap="round"/><path d="M34 2l-5 20" stroke="#e4572e" stroke-width="4" stroke-linecap="round"/><path d="M12 20h36l-5 45H17z" fill="#d9a273" stroke=${K} stroke-width="3.500" stroke-linejoin="round"/><path d="M9 20q0-6 6-6h30q6 0 6 6z" fill="#fffaf0" stroke=${K} stroke-width="3.500"/><g fill="#3a1c0c"><circle cx="22" cy="58" r="4"/><circle cx="31" cy="59" r="4"/><circle cx="39" cy="57" r="4"/><circle cx="26" cy="50" r="4"/><circle cx="36" cy="49" r="4"/></g>`,
  cola: html`<path d="M14 11q0-5 6-5h20q6 0 6 5v48q0 6-6 6H20q-6 0-6-6z" fill="#1f6fc4" stroke=${K} stroke-width="3.500"/><path d="M14 46q16-6 32-24v14q-14 16-32 20z" fill="#fffaf0"/><path d="M17 11h26" stroke="#cfe0ee" stroke-width="4" stroke-linecap="round"/>`,
  tea: html`<path d="M45 32h4q8 0 8 9t-10 9h-5" fill="none" stroke=${K} stroke-width="4"/><path d="M8 28h38q0 28-19 28T8 28z" fill="#fffaf0" stroke=${K} stroke-width="3.500" stroke-linejoin="round"/><ellipse cx="27" cy="29" rx="18" ry="5" fill="#4d8f3a" stroke=${K} stroke-width="3"/><path d="M4 62h46" stroke=${K} stroke-width="4.500" stroke-linecap="round"/><path d="M20 19q-4-5 0-9M32 19q-4-5 0-9" fill="none" stroke="#8fb0a0" stroke-width="3" stroke-linecap="round"/>`,
};
const Cup = ({ k }) => html`<svg viewBox="0 0 62 70" aria-hidden="true">${CUP[k]}</svg>`;
// 五杯那一題：散著放，不能看排列就知道幾杯
function Spread({ n, z }) { const r = rng(z), S = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i, r()]).sort((a, b) => a[1] - b[1]).slice(0, n).map(x => x[0]); return html`<svg class="rxs" viewBox="0 0 280 150" aria-hidden="true">${S.map(i => html`<g key=${i} transform=${`translate(${8 + i % 4 * 68 + r() * 12} ${6 + (i > 3) * 72 + r() * 8}) scale(.88)`}>${CUP.beer}</g>`)}</svg>`; }
const Card = ({ c, s }) => html`<div class=${"rxc" + (s ? " s" : "")}>${c.d ? c.d.map((k, i) => html`<${Cup} key=${i} k=${k}/>`) : c.s ? html`<${Spread} n=${c.s} z=${c.z || 1}/>` : html`<b class=${"n" + Math.min(5, [...c.t].length)} style=${`color:${TINT[c.c ?? (c.t.includes("＋") ? 3 : 0)]}`}>${c.t}</b>`}</div>`;
const EX = { gan: [{ t: "乾！" }, { t: "干！" }], red: [{ t: "乾！", c: 0 }, { t: "乾！", c: 1 }], beer: [{ d: ["beer"] }, { d: ["wine"] }], pair: [{ d: ["boba", "boba"] }, { d: ["boba", "tea"] }], five: [{ s: 5, z: 7 }, { s: 6, z: 9 }], ten: [{ t: "3＋7" }, { t: "4＋5" }], ink: [{ t: "藍", c: 1 }, { t: "藍", c: 0 }], rev: [{ t: "不要拍" }, { t: "拍！" }] };
const Head = ({ g }) => html`<div class="rxh"><small>${g.i === ROUNDS - 1 ? "末回合，加分扣分都加倍" : `第 ${g.i + 1} 回合，共 ${ROUNDS} 回合`}</small><b>${g.k === "gan" ? "乾才拍，干別拍" : RULES[g.k].t}</b></div>`;
function Tot({ c }) { const { g } = c, L = [...g.ids].filter(i => c.P(i)).sort((a, b) => (g.pt[b] || 0) - (g.pt[a] || 0) || (g.ms[a] || 0) - (g.ms[b] || 0)), v = i => g.rv[i]; return html`<ul class=${"rxl" + (L.length > 6 ? " two" : "")}>${L.map((i, k) => html`<li key=${i} class=${(i === c.me ? "me" : "") + (v(i) < 0 ? " bad" : "")} style=${`--d:${k * .05}s`}><img src=${c.pic(c.P(i)?.av)} alt=""/><span>${c.nm(i)}<small>${v(i) === undefined ? "" : v(i) < 0 ? "拍錯了" : v(i) >= HITW ? "沒拍到" : `${v(i)} 毫秒`}</small></span><em class=${g.add[i] > 0 ? "up" : g.add[i] < 0 ? "dn" : ""}>${g.add[i] > 0 ? "+" + g.add[i] : g.add[i] || ""}</em><b>${g.pt[i] || 0}</b></li>`)}</ul>`; }
export function react(c) {
  const { g, me } = c, old = !g.k, t0 = useRef(0), rr = useRef(""), [hit, set] = useState(null), ck = g.r + ":" + (g.step || 0), wait = g.ph === "wait", go = g.ph === "hit";
  useEffect(() => { if (g.ph === "wait" || g.ph === "rule") set(null); }, [g.i, g.ph === "rule", me]);
  useEffect(() => { if ((wait || go) && g.card) { sfx("card"); buzz(8); } if (g.ph === "res") { const n = g.add[me]; sfx(n > 0 ? "ding" : n < 0 ? "bad" : "tick"); } if (g.ph === "rule") sfx("whoosh"); }, [ck, g.ph]);
  if (go && rr.current !== ck) { rr.current = ck; t0.current = performance.now(); }
  if (old) return html`<${Gap}/>${g.ph === "end" && html`<${Pan}><${Next} c=${c}/><//>`}`;
  if (g.ph === "end") {
    const tie = new Set(g.top.map(([, n]) => n)).size < g.top.length;
    const p = tie ? "先比總分，同分比總毫秒，越少越快。最末一起喝。" : "五回合總分最低的喝。";
    return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : "一樣快，沒人喝"} p=${g.lose.length ? p : tie ? "大家總分和總反應時間都一樣。" : ""}/><${Awards} c=${c} kind="react" rows=${g.top.map(([id, n]) => ({ id, n, ms: g.ms[id], bad: g.bad[id] || 0 }))} v=${r => tie ? `${r.n} 分，${r.ms} 毫秒` : r.n + " 分"}/><${Next} c=${c}/><//>`;
  }
  const target = chase(g.rv || {}, me), rival = chase(g.previous || {}, me);
  const beat = rival && g.rv?.[me] > 0 && g.rv[me] < HITW && (g.rv[rival] < 0 || g.rv[me] < g.rv[rival]);
  if (g.ph === "rule") return html`<div class="slab snb rx rule"><div><${Head} g=${g}/>${target && c.P(target) && html`<p class="cupRace">這拍追 ${c.nm(target)}${g.rv[me] > 0 && g.rv[me] < HITW ? "，上拍差 " + (g.rv[me] - g.rv[target]) + " 毫秒" : ""}</p>`}</div><div class="rxe" key=${g.i}><div><${Card} c=${EX[g.k][0]} s=1/><em class="y">${g.k === "gan" ? "拍「乾」" : "拍"}</em></div><div><${Card} c=${EX[g.k][1]} s=1/><em>${g.k === "gan" ? "干別拍" : "別拍"}</em></div></div></div>`;
  if (g.ph === "res") return html`<div class="slab snb rx res"><${Head} g=${g}/><div class="rxa"><span>${beat && c.P(rival) ? "超過 " + [...c.nm(rival)].slice(0, 3).join("") : "答案"}</span><${Card} c=${g.card} s=1/></div><${Tot} c=${c}/></div>`;
  const see = !g.ids.includes(me) || c.sess.screen, done = !see && (hit !== null || me in g.v), tap = e => { e.preventDefault(); if (done || see || !g.card) return; const ms = go ? performance.now() - t0.current : -1; set(ms); sfx(go ? "clink" : "bad"); buzz(go ? 40 : [60, 40, 60]); c.act("slap", ms); };
  const oth = g.ids.filter(i => i !== me).slice(0, 11).map(i => ({ id: i, hit: i in g.v })), ok = done && hit !== null && hit >= 0;
  return html`<button class=${"slab snb rx" + (done ? ok ? " go" : " no" : "")} onPointerDown=${tap} aria-label="拍"><${Snatch} go=${ok} mine=${see ? null : done} others=${oth}/><${Head} g=${g}/><div class="rxw" key=${ck}>${g.card ? html`<${Card} c=${g.card}/>` : html`<p>準備</p>`}</div>${done && html`<strong class="rxd">${hit !== null && hit < 0 || wait ? "拍錯了" : ok ? `${Math.round(hit)} 毫秒` : "拍到了"}</strong>`}</button>`;
}
