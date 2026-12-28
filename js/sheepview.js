// 掛羊頭的畫面：桌上是 3D 的菜，手上的菜用同一份模型拍的照片
import { html, useState, useEffect } from "../vendor/preact.js";
import { MEAT, ANY } from "../shared/sheep.js";
import { Cheer, Gap, Pan, Next, Dots, Res } from "./play.js";
import { Clock } from "./word.js";
import { sfx, buzz } from "./audio.js";

export const pick = { on: null }; // 直接點桌上的茶杯也可以
const NUM = ["", "一", "兩", "三"];
const Hand = ({ c, g, on, sel }) => html`<div class=${"ramh n" + g.mine.length}>${g.mine.map((k, i) => { const ok = k === g.d || k === ANY; return html`<button key=${i + "." + k} class=${"ramd" + (ok ? " ok" : "")} aria-pressed=${sel.includes(i)} disabled=${!on} onClick=${() => on(i)}><img src=${c.pic.dish(k)} alt=""/><b>${MEAT[k]}</b></button>`; })}</div>`;
// 每個人手上剩幾盤、罰過幾次
const Row = ({ c, g }) => html`<ul class=${g.ids.length >= 8 ? "ramr fullTable" : "ramr"} aria-label="每人剩下的盤數">${g.ids.map(i => html`<li key=${i} class=${(i === g.t ? "on" : "") + (g.v[i] === 1 ? " no" : g.v[i] === 0 ? " ye" : "")}><img src=${c.pic(c.P(i)?.av)} alt=${c.raw(i)}/><b>${g.hc?.[i] ?? 0}</b>${i === c.me && !c.local && !c.sess.screen && html`<small>你</small>`}${i in g.v && html`<em>${g.v[i] ? "有鬼" : "我信"}</em>`}</li>`)}</ul>`;

export function sheep(c) {
  const { g, me } = c, [sel, set] = useState([]), [ask, setAsk] = useState(false), view = c.sess.screen || c.sess.fan, inn = g.ids.includes(me) && !view, my = g.t === me && !view, nm = MEAT[g.d], L = g.last;
  useEffect(() => { set([]); setAsk(false); }, [g.r, g.ph, me]);
  const cup = i => { if (g.ph === "cup" && my && !g.tr[i]) { sfx("tap"); buzz(20); c.act("glass", i); } }; pick.on = cup;
  if (g.ph === "end") { const T = g.tab?.[0]; return html`<${Gap} c=${c}/><${Pan} c><${Res} c=${c} n=${2} p=${T?.n ? `今晚最會騙：${c.nm(T.id)}，騙過 ${T.n} 次都沒被抓。` : "這一局沒有人騙成功，都太老實了。"}/><ul class="li raml">${(g.tab || []).slice(0, 6).map(t => html`<li key=${t.id} class=${g.lose.includes(t.id) ? "hi" : ""}><img class="cup" src=${c.pic(c.P(t.id)?.av)} alt=""/><span>${c.nm(t.id)}</span><em>騙過 ${t.n}　受罰 ${t.p}</em></li>`)}</ul><${Next} c=${c}/><//>`; }
  if (g.ph === "flip") return html`<${Gap} c=${c}/><${Pan} c><p>${c.nm(g.by)}掀了 ${c.nm(L.p)} 的蓋子</p><h2 class=${"ramv " + (g.lie ? "bad" : "good")} style=${`animation-delay:${.7 + L.n * .62}s`}>${g.lie ? "掛羊頭！" : "貨真價實"}</h2><p class="ramw" style=${`animation-delay:${1 + L.n * .62}s`}>${g.lie ? html`${c.nm(g.t)}被抓包，去挑一杯` : html`${c.nm(g.t)}冤枉人，去挑一杯`}</p><//>`;
  if (g.ph === "cup") { const left = g.tr.filter(v => !v).length; return html`<${Gap} c=${c}/><${Pan} c><div class="vth"><h2>${my ? c.local ? `換${c.raw(g.t)}挑一杯` : "挑一杯" : `${c.nm(g.t)} 在挑杯子`}</h2><${Clock} c=${c}/></div><p>剩 ${left} 杯，其中一杯是高粱${left === 1 ? "，跑不掉了" : ""}</p>${my ? html`<div class="ramg">${g.tr.map((v, i) => html`<button class="o" key=${i} disabled=${v} aria-label=${`第 ${i + 1} 杯${v ? "，喝過了" : ""}`} onClick=${() => cup(i)}>${v ? "茶" : i + 1}</button>`)}</div>` : g.cheer ? html`<${Cheer} c=${c}/>` : html`<${Dots}>等 ${c.nm(g.t)} 挑<//>`}<//>`; }
  if (g.ph === "safe") return html`<${Gap} c=${c}/><${Pan} c><h2 class="ramv good" style="animation-delay:.9s">是茶，沒事</h2><p class="ramw" style="animation-delay:1.1s">換一塊招牌，重新發菜</p><//>`;
  const tog = i => { sfx("card"); buzz(8); set(s => s.includes(i) ? s.filter(x => x !== i) : s.length < 3 ? [...s, i] : s); }, lift = () => { sfx("slam"); buzz(40); c.act("lift"); }, serve = () => { sfx("whoosh"); buzz(15); c.act("serve", sel); }, bluff = sel.some(i => g.mine[i] !== g.d && g.mine[i] !== ANY), can = inn && L && L.p !== me && (!c.local || my);
  return html`<${Gap} c=${c}/><${Pan} c><div class="vth sheepTurn"><h2>${my ? g.must ? "換你，只能掀蓋" : "換你，先選肉" : `輪到${c.nm(g.t)}`}</h2><${Clock} c=${c}/></div>
    <p>${L ? html`${c.nm(L.p)}說這${NUM[L.n]}盤${L.n > 1 ? "都" : ""}是<b>${nm}</b>` : html`招牌是<b>${nm}</b>，上什麼都說是${nm}`}</p>
    ${!c.local && html`<${Row} c=${c} g=${g}/>`}
    ${inn && g.mine && (g.mine.length ? html`<${Hand} c=${c} g=${g} sel=${sel} on=${my && !g.must ? tog : null}/>` : html`<p class="mt">你的菜上完了，沒被掀開就安全</p>`)}
    ${my && !g.must ? html`<div class="ramb">${can && html`<button class="b pap" onClick=${lift}>掀他的蓋</button>`}<button class="b" disabled=${!sel.length} onClick=${serve}>${sel.length ? `蓋上${NUM[sel.length]}盤${bluff ? "，裝沒事" : ""}` : "先選一到三盤"}</button></div>`
      : my ? html`<button class="b red mt" onClick=${lift}>掀他的蓋</button>`
      : can ? ask ? html`<div class="ramb"><button class="b red" onClick=${lift}>確定掀</button><button class="b pap" onClick=${() => { sfx("tap"); setAsk(false); }}>先不要</button></div>` : html`<div class="ramb"><button class="b pap sm" aria-pressed=${g.v[me] === 1} onClick=${() => { sfx("tap"); c.act("sus", g.v[me] === 1 ? 0 : 1); }}>${g.v[me] === 1 ? "算了，我信" : "我覺得有鬼"}</button><button class="b red sm" onClick=${() => { sfx("tap"); setAsk(true); }}>搶著掀蓋</button></div>` : ""}<//>`;
}

export function Counter({ c }) {
  const { g } = c, cups = ["cup","safe","end"].includes(g.ph), flip = g.ph==="flip", last = g.last;
  return html`<div class="feltShop">
    <b>招牌　${MEAT[g.d]}</b>
    ${cups ? html`<div class="feltGlasses">${g.tr.map((used,i) => {
      const show = i===g.x && g.ph!=="cup";
      return html`<div key=${i} class=${show ? "picked" : used ? "empty" : ""}>
        <svg viewBox="0 0 52 58"><path fill="#fff5da" d="M4 15h44l-6 35q-16 7-32 0Z"/><path fill="none" stroke="#355c8a" stroke-width="3" d="M6 24q20 6 40 0M9 44q17 6 34 0"/>
        <ellipse cx="26" cy="15" rx="22" ry="6" fill=${show && g.ph==="end" ? "#fff" : "#b66a28"}/>
        ${(!used || show) && html`<path class="teaLid" fill="#f5f3de" stroke="#355c8a" stroke-width="2" d="M2 15Q4 9 22 7V3h8v4q18 1 20 8Q26 25 2 15Z"/>`}</svg>
        ${show ? g.ph==="end" ? "高粱" : "茶" : used ? "茶" : i+1}</div>`;
    })}</div>` : html`<div class="feltDishes" key=${g.rd+"."+last?.p}>${Array.from({length:last?.n || 1},(_,i)=>{
      const k = !last ? g.d : flip ? last.c[i] : null;
      return html`<div style=${`--lift:${.55+i*.62}s;--serve:${i*.13}s`}>
        ${k!=null && html`<img class=${flip ? "served" : ""} src=${c.pic.dish(k)} alt=""/>`}
        ${last && html`<svg class=${flip ? "lift" : ""} viewBox="0 0 100 100"><ellipse cx="50" cy="61" rx="48" ry="18" fill="#ffeaca"/>
        <path d="M5 60Q9 18 50 18T95 60Q50 86 5 60" fill="#d5933b" stroke="#ffe598" stroke-width="3"/>
        <path d="M16 55Q20 37 37 31" stroke="#ffe598" stroke-width="6" stroke-linecap="round" fill="none"/><ellipse cx="50" cy="17" rx="11" ry="6" fill="#ffda82"/></svg>`}
        <span class=${flip ? "served" : ""}>${k==null ? "待掀蓋" : MEAT[k]}</span></div>`;
    })}</div>`}
  </div>`;
}
