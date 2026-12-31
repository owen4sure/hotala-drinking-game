// 知己、心電感應、深聊到打烊
import { html, useState, useEffect } from "../vendor/preact.js";
import * as C from "../shared/content.js";
import { Gap, Pan, Q, Wait, Next, Res, Dial, Text, Board } from "./play.js";
import { Ballot, Choices, Miss } from "./voteview.js";
import { Clock } from "./word.js";
import { sfx, buzz } from "./audio.js";


export function know(c) {
  const { g, me } = c, [q,...list] = g.q, my = me === g.t;
  const role = my ? "你是主角，選喜歡的" : c.nm(g.t) + (list.length ? "會選哪個？" : "正在選");
  return html`<${Gap}/><${Q} k=${g.r}>${q.replace("{n}", c.nm(g.t))}<//>
    ${g.ph === "end" ? html`<${Pan} c>
      <h2>${c.nm(g.t)}選了「${list[g.v[g.t]]}」</h2>
      <${Res} c=${c} h=${g.lose.length ? null : "大家很懂他，免喝"}/>
      <${Miss} c=${c}/><${Next} c=${c}/><//>` :
      html`<${Ballot} c=${c} label=${role}>${send => list.length ? html`<${Choices} key=${g.r} shuffle list=${list} send=${send}/>` : null}<//>`}`;
}

export function wave(c) {
  const { g, me } = c, [v, set] = useState(50); useEffect(() => set(50), [g.r, me]); const my = me === g.t, ends = html`<div class="tke"><span>${g.q[0]}</span><span>${g.q[1]}</span></div>`;
  if (g.ph === "clue") return html`<${Gap}/><${Pan} c>${my ? html`<h2>用生活中的東西形容紅點</h2><p>全都差超過二十五格，只有你喝一口。</p><div class="mt"><${Dial} tg=${g.tg}/></div>${ends}<${Text} c=${c} a="clue" max="24" multi=${false} no=${t => C.hasNum(t) ? "不能說數字，換個東西形容" : ""} ph="例如剛出爐的地瓜，別說數字" btn="送出提示"/>${!g.sw && html`<button class="lk" onClick=${() => { sfx("card"); c.act("swap"); }}>想不出來，換一題（只有一次）</button>`}` : html`<h2>${c.nm(g.t)} 正在想提示</h2>${!c.sess.screen && html`<p>等提示出來，再轉指針猜位置</p>`}<div class="mt"><${Dial}/></div>${ends}`}<//>`;
  if (g.ph === "guess") return html`<${Gap}/><${Pan} c><p>${c.nm(g.t)} 的提示是</p><h2>${g.clue || "（用說的）"}</h2><div class="mt">${my ? html`<${Dial} tg=${g.tg}/>` : html`<${Dial} val=${me in g.v ? g.v[me] : v}/>`}</div>${ends}${my ? html`<p class="mt">別露出表情</p>` : !(me in g.v) && !c.sess.screen && html`<input class="rng" type="range" aria-label="轉動指針" min="0" max="100" value=${v} style=${`--p:${v}%`} onInput=${e => { set(+e.target.value); if (e.target.value % 5 === 0) sfx("tick"); }}/><button class="b" onClick=${() => { sfx("ok"); c.act("guess", v); }}>就猜這裡</button>`}${(my || me in g.v || c.sess.screen) && html`<${Wait} c=${c}/>`}<//>`;
  if (g.ph === "side") { const can = !c.sess.screen && me in g.no, sel = g.v[me];
    return html`<${Gap}/><${Pan} c><div class="vth"><h2>紅心在平均的哪一邊</h2><${Clock} c=${c}/></div><p>「${g.clue || "用說的"}」</p>
      ${my ? html`<div class="mt"><${Dial} val=${g.av} tg=${g.tg} pins=${Object.entries(g.no).map(([i, x]) => [x, c.raw(i)])}/></div>${ends}` : html`
        <div class="waveScale" style=${"--mid:" + g.av + "%"}>
          ${Object.entries(g.no).map(([i, x]) => html`<i key=${i} title=${c.raw(i)} style=${"left:" + x + "%"}></i>`)}
          <b>平均 ${g.av}</b>
        </div>${!can && ends}`}
      ${can ? html`<div class="pk two wavePick">${["左邊", "右邊"].map((t, i) => html`<button class=${"o big " + (i ? "y" : "n")} aria-pressed=${sel === i} onClick=${() => { sfx("tap"); buzz(12); c.act("lr", i); }}>${t}<em>更${g.q[i]}</em></button>`)}</div>` : my ? html`<p class="mt">你知道答案，不要笑出來</p>` : ""}<${Wait} c=${c}/><//>`; }
  const e = Object.entries(g.v).sort((a, b) => Math.abs(a[1] - g.tg) - Math.abs(b[1] - g.tg)), safe = g.safe || [];
  return html`<${Gap}/><${Pan} c><${Res} c=${c} h=${g.lose.length ? null : "心有靈犀，沒人喝"} p=${g.lose[0] === g.t ? "大家都差超過 25 格，換出題人喝。" : `目標 ${g.tg} 格，提示「${g.clue || "用說的"}」`}/><div class="mt"><${Dial} tg=${g.tg} pins=${e.map(([i, x]) => [x, c.raw(i)])}/></div>${ends}<${Board} c=${c} rows=${e.map(([i, x]) => [i, `${safe.includes(i) ? "猜對邊，保命　" : ""}差 ${Math.abs(x - g.tg)}`])}/><${Next} c=${c} t="換下一位出題"/><//>`;
}

export function deep(c) {
  const {g,me} = c, [cup,mood] = C.LV[g.lv], recap = g.recap;
  const past = recap && html`<details class="chatLog" open=${g.ph === "end"}>
    <summary>回顧聊過的 ${recap.total} 題</summary>
    ${recap.last.slice().reverse().map(item => html`<p>${item.q}</p>`)}
  </details>`;
  if (g.ph === "end") return html`<${Gap}/><${Pan} c><h2>謝謝你，說給我們聽</h2>${past}<${Next} c=${c}/><//>`;
  const question = g.q.replace("【全場】", "");
  return html`<section class=${"afterHours cup"+g.lv}>
    <div class="conversation" key=${g.q}><small>${cup}　·　${mood}</small>
      <h2 class=${question.length > 30 ? "long" : ""}>${question}</h2>
    </div>
    ${c.sess.screen && g.pending && html`<div class="pan c">準備換題 <${Clock} c=${c}/></div>`}
    ${!c.sess.screen && html`<div class="pan c">
      ${g.pending ? html`<div class="voteHead">
        ${g.pending === me && !c.local ? "準備換題" : html`<button class="b" onClick=${() => c.act("stay")}>等等，還在聊</button>`}
        <${Clock} c=${c}/></div>` : html`<button class="b" onClick=${() => c.act("next")}>下一題</button>`}
      ${past}</div>`}
  </section>`;
}
