// 差很多：猜一個數字，押一個最準的，最後看誰離譜
import { html, useState, useEffect, useRef } from "../vendor/preact.js";
import { Pan, Gap, Q, Wait, Next, Res, Late } from "./play.js";
import { sfx, buzz } from "./audio.js";

const N = n => Math.round(n).toLocaleString("en-US"), wan = n => n >= 1e8 ? `約 ${+(n / 1e8).toFixed(1)} 億` : n >= 1e4 ? `約 ${+(n / 1e4).toFixed(1)} 萬` : "";
// 上億的亂猜用「約 30 億」，不然十人桌的小格子裝不下
const short = n => n >= 1e8 ? wan(n).slice(2) : N(n);
const Num = ({ n, u, y, s }) => html`${y && n < 1e5 ? n : s ? short(n) : N(n)}${u && html`<small>${u}</small>`}`;
const DEL = html`<svg viewBox="0 0 32 24" width="30" height="23" aria-hidden="true"><path d="M11 2h18v20H11L2 12z" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linejoin="round"/><path d="M16 8l8 8M24 8l-8 8" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/></svg>`;

function Pad({ c }) {
  const { g } = c, [t, set] = useState(""), at = useRef(), y = g.u === "年" && g.q.includes("西元幾年");
  const hit = k => { sfx("tap"); set(o => k === "del" ? o.slice(0, -1) : (o + k).replace(/^0+(?=\d)/, "").slice(0, 10)); }, go = () => { if (!t) return; sfx("ok"); buzz(15); c.act("num", +t); };
  at.current = { hit, go };
  useEffect(() => { const f = e => { if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]") || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (/^\d$/.test(e.key)) at.current.hit(e.key); else if (e.key === "Backspace") at.current.hit("del"); else if (e.key === "Enter" && e.target.tagName !== "BUTTON") at.current.go(); else return; e.preventDefault(); }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  return html`<div class="fpad"><div class="fnum" role="status">${t ? html`<b><${Num} n=${+t} u=${g.u} y=${y}/></b><em>${y ? "" : wan(+t)}</em>` : html`<b class="no">輸入數字<small>${g.u && `（${g.u}）`}</small></b>`}</div><div class="fkeys">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "del"].map(k => html`<button key=${k} class=${"k" + k} disabled=${!t && (k === "00" || k === "del")} aria-label=${k === "del" ? "刪一個數字" : k} onClick=${() => hit(k)}>${k === "del" ? DEL : k}</button>`)}</div><button class="b" disabled=${!t} onClick=${go}>就猜這個</button></div>`;
}
// 答案從零跳上去，跳完才公布誰喝
function Roll({ c, y, done }) {
  const { g } = c, [n, set] = useState(0);
  useEffect(() => { if (matchMedia("(prefers-reduced-motion: reduce)").matches) { set(1); sfx("ding"); done(); return; } const t0 = performance.now(); let raf, tk = 0; const f = () => { const k = Math.min(1, (performance.now() - t0) / 1500); set(1 - (1 - k) ** 3); if (k - tk > .08) { tk = k; sfx("tick"); } if (k < 1) raf = requestAnimationFrame(f); else { sfx("ding"); buzz(30); done(); } }; f(); return () => cancelAnimationFrame(raf); }, []);
  return html`<div class="fans"><small>答案是</small><b><${Num} n=${n < 1 ? Math.round(g.a * n) : g.a} u=${g.u} y=${y}/></b></div>`;
}
export function far(c) {
  const { g, me } = c, inn = g.ids.includes(me), y = g.u === "年" && g.q.includes("西元幾年"), scr = c.sess.screen, [ok, set] = useState(false); useEffect(() => { if (g.ph !== "end") set(false); }, [g.ph]);
  if (g.ph !== "end" && !inn && !scr) return html`<${Gap} scene=${c}/><${Late}/>`;
  if (g.ph === "guess") return html`<${Gap} scene=${c}/><${Q} k=${g.q} s>${g.q}<//><${Pan} c>${scr ? html`<h2>大家正在猜</h2><${Wait} c=${c}/>` : me in g.v && !c.local ? html`<p><b>你猜 ${y ? g.v[me] : N(g.v[me])}${g.u && " " + g.u}</b>，${c.ids.length > 2 ? "等一下押誰最準" : "離答案遠的喝"}</p><${Wait} c=${c}/>` : html`<${Pad} key=${g.r + me} c=${c}/>`}<//>`;
  // 同一個數字的人放在一起，由小到大
  const by = new Map(); for (const i of g.ids) if (i in g.no) by.set(g.no[i], [...(by.get(g.no[i]) || []), i]); const L = [...by].sort((a, b) => a[0] - b[0]);
  const pics = ids => html`<span class="fp">${ids.slice(0, 3).map(p => html`<img class="cup" src=${c.pic(c.P(p)?.av)} alt=""/>`)}</span>`;
  if (g.ph === "bet") return html`<${Gap} scene=${c}/><${Q} k=${g.q} s t=${scr || !(me in g.no) ? "哪一個最接近？" : "押最準的，押對能救押你的人"}>${g.q}<//><${Pan} c>${L.length > 1 && html`<p class="tableCall">${c.nm(L[0][1][0])}和${c.nm(L[L.length - 1][1][0])}差了 ${N(L[L.length - 1][0] - L[0][0])}${g.u}，你信誰？</p>`}<div class=${"frow bet" + (L.length > 4 ? " two" : "")}>${L.map(([n, ids]) => html`<button key=${n} class="o" disabled=${scr || !(me in g.no)} aria-pressed=${g.v[me] === n && !scr} onClick=${() => { sfx("tap"); c.act("bet", n); }}>${pics(ids)}<div><b><${Num} n=${n} y=${y}/></b><small>${ids.map(c.nm).join("、")}</small></div></button>`)}</div>${!scr && !(me in g.no) && html`<p class="mt">沒交數字不能押，逾時沒答可能喝一口。</p>`}<${Wait} c=${c}/><//>`;
  const top = L.map(([n, ids]) => ({ n, ids, d: Math.abs(n - g.a), v: Object.keys(g.bets).filter(p => g.bets[p] === n) })).sort((a, b) => a.d - b.d), none = g.ids.filter(i => !(i in g.no)), mine = inn && !c.local && !scr;
  return html`<${Gap} scene=${c}/><${Q} k=${g.q} s>${g.q}<//><${Pan} c kind="answers"><${Roll} key=${g.r} c=${c} y=${y} done=${() => set(true)}/>${ok ? html`${g.nt && html`<p class="fnt">${g.nt}</p>`}<${Res} c=${c} h=${g.lose.length ? null : g.duo ? Object.keys(g.no).length > 1 ? "一樣準，沒人喝" : "沒得比，沒人喝" : Object.keys(g.saved || {}).length ? "有人被救，沒人喝" : "全部押中，沒人喝"} p=${g.duo ? Object.keys(g.no).length > 1 ? "兩個人直接比，離答案遠的喝。" : "要有兩個人猜才能比。" : mine ? g.saved?.[me] ? "" : g.hit.includes(me) ? "你押中了，安全。" : g.lose.includes(me) ? "沒押中，自己又猜得最遠。" : me in g.no ? `你猜 ${N(g.no[me])}，差 ${N(Math.abs(g.no[me] - g.a))}${g.u}，這次免喝。` : "" : ""}/>${Object.entries(g.saved || {}).map(([p, by]) => html`<p>${c.nm(by)}押對，救了${c.nm(p)}！</p>`)}<div class=${"frow mt" + (top.length > 5 ? " two" : "")}>${top.map((r, k) => html`<div key=${r.n} class=${"o" + (r.d === g.best ? " ok" : r.ids.some(i => g.lose.includes(i)) ? " bad" : "")}>${pics(r.ids)}<div><p><b><${Num} n=${r.n} y=${y} s=${top.length > 5}/></b>${r.v.length > 0 && html`<i>${r.v.length} 人押</i>`}</p><p><small>${r.ids.map(c.nm).join("、")}</small><small class="df">${r.d ? `差 ${r.d < 1e4 ? N(r.d) : wan(r.d).slice(2)}` : "完全正確"}</small></p></div></div>`)}</div>${none.length > 0 && html`<p class="mt">${c.names(none)} 沒有猜。</p>`}<${Next} c=${c} t="下一題"/>` : html`<div class="fgap"></div>`}<//>`;
}
