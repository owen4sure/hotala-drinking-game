// 差很多：猜一個數字，最後看誰離譜
import { html, useState, useEffect, useRef } from "../vendor/preact.js";
import { Pan, Gap, Q, Next, Res, Late } from "./play.js";
import { RollCall } from "./voteview.js";
import { useLeft } from "./word.js";
import { sfx, buzz } from "./audio.js";

const N = n => Math.round(n).toLocaleString("en-US"), wan = n => n >= 1e8 ? `約 ${+(n / 1e8).toFixed(1)} 億` : n >= 1e4 ? `約 ${+(n / 1e4).toFixed(1)} 萬` : "";
const Num = ({ n, u, y }) => html`${y && n < 1e5 ? n : N(n)}${u && html`<small>${u}</small>`}`;
const DEL = html`<svg viewBox="0 0 32 24" width="30" height="23" aria-hidden="true"><path d="M11 2h18v20H11L2 12z" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linejoin="round"/><path d="M16 8l8 8M24 8l-8 8" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/></svg>`;

function Pad({ c }) {
  const { g } = c, [t, set] = useState(""), at = useRef(), y = g.u === "年" && g.q.includes("西元幾年");
  const hit = k => { sfx("tap"); set(o => k === "del" ? o.slice(0, -1) : (o + k).replace(/^0+(?=\d)/, "").slice(0, 10)); }, go = () => { if (!t) return; sfx("ok"); buzz(15); c.act("num", +t); };
  at.current = { hit, go };
  useEffect(() => { const f = e => { if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]") || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (/^\d$/.test(e.key)) at.current.hit(e.key); else if (e.key === "Backspace") at.current.hit("del"); else if (e.key === "Enter" && e.target.tagName !== "BUTTON") at.current.go(); else return; e.preventDefault(); }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  return html`<div class="fpad"><div class="fnum" role="status">${t ? html`<b><${Num} n=${+t} u=${g.u} y=${y}/></b><em>${y ? "" : wan(+t)}</em>` : html`<b class="no">輸入數字<small>${g.u && `（${g.u}）`}</small></b>`}</div><div class="fkeys">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "del"].map(k => html`<button key=${k} class=${"k" + k} disabled=${!t && (k === "00" || k === "del")} aria-label=${k === "del" ? "刪一個數字" : k} onClick=${() => hit(k)}>${k === "del" ? DEL : k}</button>`)}</div><button class="b" disabled=${!t} onClick=${go}>就猜這個</button></div>`;
}
function Countdown({ c }) {
  const left = useLeft(c), sent = c.me in c.g.v || c.sess.screen;
  return html`<p class="farTime"><b role="timer">剩 ${left} 秒</b>${sent ? "" : "輸入整數，再按就猜這個"}</p>`;
}

export function far(c) {
  const { g, me } = c, inn = g.ids.includes(me), y = g.u === "年" && g.q.includes("西元幾年"), scr = c.sess.screen;
  if (g.ph !== "end" && !inn && !scr) return html`<${Gap} scene=${c}/><${Late}/>`;
  if (g.ph === "guess") return html`${!scr && !(me in g.v) && innerHeight <= 680 && innerWidth < innerHeight ? html`<div class="gap farEntry" data-stage></div>` : html`<${Gap} scene=${c}/>`}<${Q} k=${g.q} s>${g.q}<//><${Pan} c>
    ${!!g.endAt && html`<${Countdown} c=${c}/>`}
    ${scr || me in g.v ? html`<h2>${scr ? "大家正在猜" : html`你猜 <${Num} n=${g.v[me]} u=${g.u} y=${y}/>`}</h2><${RollCall} c=${c}/>`
      : html`<${Pad} key=${g.r + me} c=${c}/>`}
  <//>`;

  if (g.cards) return html`<${Gap}/><${Pan} c><${Res} c=${c} h=${g.lose.length ? null : g.idle?.length ? "沒人作答，這題不算" : "同分免喝"} p=${g.idle?.length ? "沒填答案，排在最後" : "比誤差百分比"}/>
    <ul class="li">${g.ids.map(i => {
      const [q,a,u] = g.cards[i], n = g.no[i];
      return html`<li><div><b>${c.nm(i)}</b>　${q}<p>正解 ${N(a)}${u} · ${n == null ? "沒答" : "猜 "+N(n)+"，差 "+(100*Math.abs(n-a)/a).toFixed(2)+"%"}</p></div></li>`;
    })}</ul><${Next} c=${c} t="下一題"/><//>`;
  // 同一個數字的人放在一起，最接近的排前面
  const by = new Map();
  for (const i of g.ids) if (i in g.no) by.set(g.no[i], [...(by.get(g.no[i]) || []), i]);
  const top = [...by].map(([n, ids]) => ({ n, ids, d: Math.abs(n - g.a) })).sort((a, b) => a.d - b.d || a.n - b.n);
  const title = g.lose.length ? null : !top.length ? "沒人作答，換題" : g.same ? "全桌同答，換題" : "平手，沒人喝";
  return html`<${Q} k=${g.q} s>${g.q}<//><${Pan} c kind="answers">
    <div class="fans" role="status"><small>答案是</small><b><${Num} n=${g.a} u=${g.u} y=${y}/></b></div>
    ${g.nt && html`<p class="fnt">${g.nt}</p>`}
    <${Res} c=${c} h=${title} p=${g.idle?.length && top.length ? "沒填答案，排在最後。" : g.lose.length ? "離答案最遠。" : ""}/>
    <div class=${"frow mt" + (top.length > 5 ? " two" : "")}>${top.map(r => html`
      <div key=${r.n} class=${"o" + (r.d === g.best ? " ok" : r.ids.some(i => g.lose.includes(i)) ? " bad" : "")}>
        <span class="fp">${r.ids.slice(0, 3).map(p => html`<img class="cup" src=${c.pic(c.P(p)?.av)} alt=""/>`)}</span>
        <div><p><b><${Num} n=${r.n} y=${y}/></b></p>
          <p><small>${r.ids.map(c.nm).join("、")}</small><small class="df">${r.d ? `差 ${N(r.d)}` : "完全正確"}</small></p>
        </div>
      </div>`)}</div>
    <${Next} c=${c} t="下一題"/>
  <//>`;
}
