// 誰是臥底：看詞、輪流說、吵架、投票、翻身分、白板猜詞
import { html, useState, useEffect } from "../vendor/preact.js";
import { leak } from "../shared/games.js";
import { Gap, Res, Next, Wait, Dots, useDraft } from "./play.js";
import { useLeft, Clk } from "./word.js";
import { sfx, buzz } from "./audio.js";

const Img = ({ c, i }) => html`<img src=${c.pic(c.P(i)?.av)} alt=""/>`;
// 每個人說過什麼。輪到的人亮起來，投票的時候整格可以點
function Board({ c, ids, on, sel }) {
  const { g } = c, said = i => g.say.filter(x => x[0] === i);
  return html`<div class=${"undb" + (ids.length > 6 ? " s" : "")}>${ids.map(i => { const L = said(i), out = g.ph !== "end" && g.out.includes(i), T = on ? "button" : "div"; return html`<${T} key=${i} class=${"undi" + (g.t === i ? " on" : "") + (out ? " undz" : "")} ...${on ? { "aria-pressed": sel === i, onClick: () => { sfx("tap"); buzz(10); on(i); } } : {}}><${Img} c=${c} i=${i}/><span><b>${c.nm(i)}${out ? html`<em>出局</em>` : ""}</b>${L.length ? html`<small class="w">${L.map(x => x[1]).join("、")}</small>` : g.t === i ? html`<small>正在說</small>` : ""}</span><//>`; })}</div>`;
}
// 誰投給誰
const Votes = ({ c, vt, hot }) => { const L = Object.values(vt || {}), R = [...new Set(L)].map(i => [i, Object.keys(vt).filter(p => vt[p] === i)]).sort((a, b) => b[1].length - a[1].length); return R.length > 0 && html`<ul class="undv">${R.map(([i, P]) => html`<li key=${i} class=${i === hot ? "hot" : ""}><b>${c.nm(i)}</b><span>${P.map(p => html`<img key=${p} src=${c.pic(c.P(p)?.av)} alt=${c.raw(p)}/>`)}</span><em>${P.length} 票</em></li>`)}</ul>`; };
function Card({ c, s }) {
  const { g, me } = c, open = c.local && g.ph === "word", [on, set] = useState(open); useEffect(() => set(open), [g.ph, me, g.n, open]);
  return html`<button class=${"idc spyword" + (on ? " on" : "") + (s ? " s" : "")} onClick=${() => { sfx("card"); set(!on); }} aria-label=${on ? "蓋起來" : "看我的詞"}><span><i>${on ? "" : html`你的詞<small style="font:700 15px var(--body);margin-top:6px">點一下翻開</small>`}</i><i>${on ? g.word : ""}</i></span></button>`;
}
function Mine({ c }) {
  const { g, me } = c, [t, set] = useDraft(c), bad = t.trim() && leak(g.word, t), go = () => { sfx("ok"); c.act("said", bad ? "" : t); }, n = useLeft(c, go);
  return html`<div class="undh"><h2>換你描述，說一句就好</h2><${Clk} n=${n}/></div><p>${g.word === "你是白板" ? "你沒有詞，聽別人怎麼說，跟著掰。" : "描述你的詞，不能用到詞裡的字。"}</p><${Card} key=${me + "." + g.n} c=${c} s=1/>${g.say.length > 0 && html`<p class="undl">前面說過：${g.say.map(x => x[1]).slice(-8).join("、")}</p>`}<input class="in mt" maxlength="12" placeholder="關鍵字，給大家看（可以不填）" aria-label="關鍵字" value=${t} onInput=${e => set(e.target.value)}/>${bad && html`<p class="undx" role="alert">用到詞裡的字了，換個說法</p>`}<button class="b mt" disabled=${!!bad} onClick=${go}>說完了，換下一個</button>`;
}
function Talk({ c }) {
  const { g, me } = c, al = g.ids.filter(i => !g.out.includes(i)), few = g.od.length < al.length, n = useLeft(c), inn = al.includes(me);
  if (!g.t) return html`<h2>哪兩個人說的對不上？</h2>${!c.sess.screen && html`<p>聊完誰都能按「開始投票」</p>`}<${Board} c=${c} ids=${al}/>${!c.sess.screen && html`<button class="b mt" onClick=${() => c.act("tovote")}>開始投票</button>`}`;
  if (c.local) return html`<h2>${c.nm(g.t)}，說一句</h2><p>不能說出詞裡的字，也不能重複別人的話。</p><${Board} c=${c} ids=${al}/><button class="b mt" onClick=${() => { sfx("ok"); c.act("said", ""); }}>說完了，換下一個</button>`;
  if (g.t === me) return html`<${Mine} key=${g.r} c=${c}/>`;
  return html`<div class="undh"><h2>${c.nm(g.t)} 正在說</h2><${Clk} n=${n}/></div>${few && html`<p>這輪只有最可疑的三個人要說</p>`}${inn && html`<${Card} key=${me + "." + g.n} c=${c} s=1/>`}<${Board} c=${c} ids=${al}/>${c.boss && html`<button class="b pap sm mt advance" onClick=${() => c.act("said", "")}>他說完了，換下一個</button>`}`;
}
function Guess({ c }) {
  const { g, me } = c, [t, set] = useDraft(c), go = () => { if (t.trim()) { sfx("ok"); c.act("word", t); } }, n = useLeft(c, go), mine = me === g.t || c.local;
  return html`<div class="undh"><h2>${mine && !c.local ? "被抓到了！" : `${c.nm(g.t)} 是白板！`}</h2><${Clk} n=${n}/></div><p>最後一次機會，猜中大家的詞就翻盤。</p>${mine ? html`<${Board} c=${c} ids=${g.ids.filter(i => i !== g.t && g.say.some(x => x[0] === i))}/><div class="join mt advance"><input class="in" maxlength="12" placeholder="大家的詞是什麼？" aria-label="大家的詞" value=${t} onInput=${e => set(e.target.value)} onKeyDown=${e => e.key === "Enter" && !e.isComposing && go()}/><button class="b" style="flex-basis:104px" disabled=${!t.trim()} onClick=${go}>猜</button></div>` : html`<${Votes} c=${c} vt=${g.vt} hot=${g.last}/><${Dots}>他正在想，別提示他<//>`}`;
}
export function spy(c) {
  c.g.say ||= []; const { g, me } = c, al = g.ids.filter(i => !g.out.includes(i)), inn = g.ids.includes(me), P = x => html`<${Gap} scene=${c}/><div class="pan c spyDesk" data-phase=${g.ph}>${x}</div>`;
  if (g.ph === "word" && !inn) return P(html`<h2>大家正在看詞</h2><p>${c.sess.screen ? "等大家看完就開始輪流描述。" : "這局已發完詞，先聽大家描述。結束後按準備，下一局一起猜。"}</p><${Wait} c=${c}/>`);
  if (g.ph === "word") return P(html`<h2>記住你的詞</h2><p>${g.md ? `有 ${g.ns} 個人拿到白板，別讓人知道你拿到什麼。` : "你不會知道自己是不是臥底。"}</p><div class="mt"><${Card} c=${c}/></div>${me in g.v ? html`<${Wait} c=${c}/>` : html`<button class="b mt" onClick=${() => c.act("seen")}>記住了</button>`}`);
  if (g.ph === "talk") return P(html`<${Talk} c=${c}/>`);
  if (g.ph === "guess") return P(html`<${Guess} key=${g.r} c=${c}/>`);
  if (g.ph === "vote") return P(html`<h2>${c.local ? c.nm(me) + "，" : ""}誰是臥底？</h2>${al.includes(me) ? html`<${Board} c=${c} ids=${al.filter(i => i !== me)} sel=${g.v[me]} on=${i => c.act("vote", i)}/>` : html`${inn && html`<p>你出局了，看他們怎麼吵。</p>`}<${Board} c=${c} ids=${al}/>`}<${Wait} c=${c}/>`);
  if (g.ph === "out") return P(html`${g.last ? html`<div class=${"undr" + (g.lastSpy ? " y" : "")} key=${g.r}><${Img} c=${c} i=${g.last}/><b>${c.nm(g.last)}</b><strong>${g.lastSpy ? "是臥底" : "是好人"}</strong></div><p>${g.gs ? `他猜「${g.gs}」，猜錯了。` : ""}${g.lastSpy ? "還有一個躲著，繼續抓。" : "冤枉人了，臥底還在桌上。"}</p>` : html`<h2>平手，沒有人出局</h2>`}<${Votes} c=${c} vt=${g.vt} hot=${g.last}/><button class="b mt" onClick=${() => c.act("more")}>${al.length > 5 ? "最可疑的三個人再說一輪" : "再說一輪"}</button>`);
  return P(html`<${Res} c=${c} h=${g.hit ? `${c.nm(g.last)}猜中，翻盤了` : g.win === "civ" ? "抓到臥底了" : "臥底贏了"} p=${`${g.gs && !g.hit ? `最後猜「${g.gs}」，沒猜中。` : ""}${g.lose.length ? c.names(g.lose) + "喝一口。" : "沒人喝。"}`}/><div class="undw"><div><em>大家的詞</em><b>${g.w[0]}</b></div><div class="n"><em>${c.names(g.spy)}</em><b>${g.md ? "白板" : g.w[1]}</b></div></div><details class="spyHistory" open><summary>發言與投票</summary>${g.say.length > 0 && html`<${Board} c=${c} ids=${g.ids.filter(i => g.say.some(x => x[0] === i))}/>`}<${Votes} c=${c} vt=${g.vt} hot=${g.last}/></details><${Next} c=${c}/>`);
}
