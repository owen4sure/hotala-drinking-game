// 知己、心電感應、深聊到打烊
import { html, useState, useEffect } from "../vendor/preact.js";
import * as C from "../shared/content.js";
import { Gap, Pan, Q, Wait, Next, Res, Dial, Text, Board } from "./play.js";
import { Clock } from "./word.js";
import { sfx, buzz } from "./audio.js";


// 猜全桌默契只留在自己手機，揭曉才看答案。
function useTableGuess(c) {
  const { g, me } = c, [guess, set] = useState(null);
  useEffect(() => { if (g.ph === "pick") set(null); }, [g.r]);
  if (c.local || c.sess.screen || !(me in g.v)) return null;
  if (g.ph !== "end") return html`<div class="knowGuess" role="group" aria-label="猜測默契，只有自己看得到"><span>會有過半的人猜中嗎？</span>
    ${["會", "不會"].map((v, i) => html`<button aria-pressed=${guess === i} onClick=${() => set(i)}>${v}</button>`)}
  </div>`;
  const ids = Object.keys(g.v).filter(i => i !== g.t), right = ids.filter(i => g.v[i] === g.v[g.t]), n = right.length;
  if (!ids.length || !(g.t in g.v) || guess === null && n !== 1) return null;
  const call = guess === null ? "" : (guess === 0) === (n * 2 > ids.length) ? "你看透這桌了！" : "這桌跟你想的不一樣！";
  return html`<p class="tableCall">${call}${ids.length} 人猜，${n === 1 ? "只有" + c.nm(right[0]) + "猜中" : n + " 人猜中"}</p>`;
}

export function know(c) {
  const { g, me } = c, [q, ...o] = g.q, end = g.ph === "end", my = me === g.t, [bold, set] = useState(0), bd = g.bd || {}, B = Object.keys(bd).filter(i => bd[i]); useEffect(() => set(0), [g.q[0], g.t, me]);
  const pick = i => { sfx("tap"); buzz(12); c.act("vote", [i, bold]); }, flip = () => { const b = bold ? 0 : 1; sfx(b ? "slam" : "tap"); buzz(b ? 30 : 8); set(b); if (me in g.v && !c.local) c.act("vote", [g.v[me], b]); };
  const say = end && (g.fall?.length ? `${c.names(g.fall)}拍胸脯還猜錯${(g.bad?.length || 0) > g.fall.length ? "，替其他猜錯的人擋了" : ""}。` : g.lose[0] === g.t && !g.sure?.length ? "沒有人猜對，說說你為什麼選這個。" : g.sure?.length ? `${c.names(g.sure)}拍胸脯猜對了，主角陪喝。` : g.lose.length ? "主角可以補充一下。" : "被看透了，一起碰個杯。");
  const wrong = end && Number.isInteger(g.v[g.t]) ? o.map((_, i) => i === g.v[g.t] ? 0 : Object.values(g.v).filter(v => v === i).length) : [];
  const most = Math.max(0, ...wrong), guess = useTableGuess(c);
  const role = my ? (c.local ? c.nm(me) : "你") + "是主角，選真心話" : (c.local ? c.nm(me) + "，" : "") + "猜" + c.nm(g.t) + "會選哪個";
  return html`<${Gap}/><${Q} k=${q + g.t} t=${end ? "" : role}>${q.replace("{n}", my && !c.local ? "你" : c.raw(g.t))}<//><${Pan} c>${end ? html`<${Res} c=${c} n=${g.n || 1} p=${say} h=${g.lose.length ? null : "全部猜對"}/>${guess}${most >= 2 && html`<p class="tableCall">${most} 人都猜「${o[wrong.indexOf(most)]}」，${c.nm(g.t)}卻選了「${o[g.v[g.t]]}」</p>`}` : !my && !c.sess.screen && html`<button class="tkb" aria-pressed=${!!bold} onClick=${flip}><b>${bold ? "拍胸脯了" : "我要拍胸脯"}</b><small>拍錯各兩口，沒人拍錯主角才陪喝</small></button>`}${my && !end && c.ids.length >= 3 && html`<p>至少兩人猜卻全錯，沒人拍胸脯就只罰你一口。</p>`}<div class="pk w mt">${o.map((t, i) => end ? html`<div class=${"o " + (g.v[g.t] === i ? "y" : "")}>${t}<em style="width:auto">${Object.keys(g.v).filter(k => k !== g.t && g.v[k] === i).map(k => c.nm(k) + (bd[k] ? "（拍胸脯）" : "")).join("、")}</em></div>` : html`<button class="o" aria-pressed=${g.v[me] === i} onClick=${() => pick(i)}>${t}</button>`)}</div>${!end && guess}${end ? html`<${Next} c=${c} t="換下一位主角"/>` : html`${B.length > 0 && !c.local && html`<p class="mt"><b>${c.names(B)}</b> 拍了胸脯</p>`}<${Wait} c=${c} open=${g.t in g.v}/>`}<//>`;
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
  const { g, me } = c, all = g.q.startsWith("【全場】"), M = Object.keys(g.m2 || {}).filter(i => c.P(i)), my = me === g.t, on = !my && M.includes(me);
  if (g.ph === "end" && g.recap) {
    const { total, counts, best, last } = g.recap, lead = best || last[last.length - 1];
    return html`<${Gap}/><${Pan} c kind="talkEnd"><section class="lastCup">
      <small>今晚聊了 ${total} 題</small><h2>謝謝你，說給我們聽</h2>
      <p>${lead.q}</p>
      ${best && html`<b>這題有 ${best.n} 人說「我也是」</b>`}
      ${last.filter(v => v.q !== lead.q).slice(-2).map(v => html`<div>${v.q}</div>`)}
      <footer><strong>帶頭聊了幾次</strong>${Object.keys(counts).map(i => html`<span>${c.raw(i)} × ${counts[i]}</span>`)}</footer>
    </section><${Next} c=${c} t="再聊一輪"/><//>`;
  }
  const question = g.q.replace("【全場】", ""), [cup, mood] = C.LV[g.lv];
  return html`<section class=${"afterHours cup" + g.lv}>
    <div class="conversation" key=${g.q + g.t}>
      <small>${cup}　·　${mood}</small>
      <h2 class=${question.length > 32 || question.split(/[，？。]/).some(t => t.length > 11) ? "long" : ""}>${/* 在逗號後換行，不把字拆在行尾 */ question.match(/[^，？。]+[，？。]*/g).map((t, i) => html`<span key=${i}>${t.split(/(「[^」]{1,8}」[，？。]?)/).map((u, j) => j % 2 ? html`<i key=${j}>${u}</i>` : u)}</span>`)}</h2>
      <p>${all ? "從" : "換"}<b>${c.nm(g.t)}</b>${all ? "開始，輪流說" : "說"}</p>
      ${g.fu && html`<div class="tkf" role="status" key=${g.fu[0] + g.fu[1]}><small>${c.local ? "可以接著問" : `${c.nm(g.fu[0])}接著問`}</small><b>${g.fu[1]}</b></div>`}
    </div>
    <div class="pan c"><div class="tkx">${M.length > 0 && html`<div class="tkm" role="status">${M.slice(0, 4).map(i => html`<img key=${i} src=${c.pic(c.P(i)?.av)} alt=${c.raw(i)}/>`)}<span>${M.length > 1 ? `${M.length} 人說「我也是」` : c.nm(M[0]) + "也是"}</span></div>`}</div>
    <div class="tka mt">${!c.local && !my && html`<button class=${"b sm" + (on ? "" : " pap")} aria-pressed=${on} onClick=${() => { sfx("clink"); buzz(10); c.act("me2", on ? 0 : 1); }}>我也是</button>`}${(c.local || !my) && html`<button class="b pap sm followUp" onClick=${() => { sfx("card"); c.act("ask"); }}>${g.fu ? "再追問" : "幫我追問"}</button>`}<button class="b pap sm" onClick=${() => { sfx("card"); c.act("swap"); }}>換一題</button>${c.ids.length > 1 && html`<button class="b pap sm" onClick=${() => { sfx("tap"); c.act(on ? "joinTalk" : "pass"); }}>${on ? "換我答" : "換人答"}</button>`}</div><div class="seg mt">${C.LV.map(([n, d], i) => html`<button aria-pressed=${g.lv === i} disabled=${!c.boss || g.lv === i} onClick=${() => { sfx("tap"); c.act("lv", i); }}>${d}</button>`)}</div>${c.boss && html`<button class="talkClose" onClick=${() => c.act("closeTalk")}>聊到這裡，看看今晚</button>`}<div class="talkNext"><${Next} c=${c} t="聊完了，下一題"/></div></div></section>`;
}
