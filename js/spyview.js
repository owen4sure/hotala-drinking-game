// 誰是臥底：看詞、一起描述、投票、翻身分
import { html, useState, useEffect } from "../vendor/preact.js";
import { badSpy } from "../shared/games.js";
import { Gap, Res, Next, useDraft } from "./play.js";
import { useLeft, Clk } from "./word.js";
import { sfx, buzz } from "./audio.js";

const Img = ({ c, i }) => html`<img src=${c.pic(c.P(i)?.av)} alt=""/>`;
// 投票整格可點，結算可看歷輪描述
function Board({ c, ids, on, sel }) {
  const { g } = c, said = i => g.say.filter(x => x[0] === i && (g.ph==="end" || x[2]===g.n));
  return html`<div class=${"undb" + (ids.length > 6 ? " s" : "")}>${ids.map(i => { const L = said(i), out = g.ph !== "end" && g.out.includes(i), T = on ? "button" : "div"; return html`<${T} key=${i} class=${"undi" + (g.t === i ? " on" : "") + (out ? " undz" : "")} ...${on ? { disabled: c.me in g.v || i === c.me || out || !!g.runoff && !g.runoff.includes(i), "aria-pressed": sel === i, onClick: () => { sfx("tap"); buzz(10); on(i); } } : {}}><${Img} c=${c} i=${i}/><span><b>${c.nm(i)}${g.ph==="vote" && g.runoff && g.counts && html`<em>${g.counts[i]} 票</em>`}${out ? html`<em>出局</em>` : ""}</b>${L.length ? html`<small class="w">${L.map(x => x[1]).join("、")}</small>` : html`<small>沒交描述</small>`}</span><//>`; })}</div>`;
}
// 誰投給誰
const Votes = ({ c, vt, hot }) => { const L = Object.values(vt || {}), R = [...new Set(L)].map(i => [i, Object.keys(vt).filter(p => vt[p] === i)]).sort((a, b) => b[1].length - a[1].length); return R.length > 0 && html`<ul class="undv">${R.map(([i, P]) => html`<li key=${i} class=${i === hot ? "hot" : ""}><b>${c.nm(i)}</b><span>${P.map(p => html`<small key=${p}>${c.raw(p)} </small>`)}</span><em>${P.length} 票</em></li>`)}</ul>`; };
function Card({c,flip,s,covered}) {
  const {g,me}=c, peek=covered || g.ph!=="word" || me in g.v;
  const [on,set]=useState(c.local && !peek);
  useEffect(()=>{
    const close=()=>set(false);
    window.addEventListener("blur",close);
    document.addEventListener("visibilitychange",close);
    return ()=>{ window.removeEventListener("blur",close); document.removeEventListener("visibilitychange",close); };
  },[]);
  return html`<button class=${"spyPeek"+(s?" mini":"")+(on?" open":"")}
    onClick=${()=>{if (!peek) {set(!on);flip?.();}}}
    onPointerDown=${e=>{if(peek){e.currentTarget.setPointerCapture(e.pointerId);set(true);}}}
    onPointerUp=${()=>peek && set(false)} onPointerCancel=${()=>set(false)} onLostPointerCapture=${()=>peek && set(false)}
    onKeyDown=${e=>peek && [" ","Enter"].includes(e.key) && set(true)} onKeyUp=${()=>peek && set(false)}
    onBlur=${()=>set(false)} onContextMenu=${e=>e.preventDefault()}>
    ${on?g.word:peek?"按住看我的詞":"點一下翻牌"}</button>`;
}
function Mine({c}) {
  const {g,me}=c,[t,set]=useDraft(c), bad=badSpy(g.word,t);
  const send=()=>{if (!bad) c.act("said",t);};
  const n=useLeft(c);
  const due=c.g.endAt;
  useEffect(()=>{
    if (!due || bad) return;
    const timer=setTimeout(send,Math.max(0,due-c.sess.now()-400));
    return ()=>clearTimeout(timer);
  },[due,t]);
  return html`<div class="undh"><h2>各寫一句</h2><${Clk} n=${n}/></div>
    <p>避開原字、同音字和數字</p><${Card} c=${c} s=1 key=${me}/>
    <input class="in mt" maxlength="12" placeholder="用一句話形容" aria-label="描述" value=${t}
      onInput=${e=>set(e.target.value)} onKeyDown=${e=>e.key==="Enter" && !e.isComposing && send()}/>
    ${t && bad && html`<p class="undx">換個說法，別破題</p>`}
    <button class="b mt" disabled=${bad} onClick=${send}>送出描述</button>`;
}
function VoteTime({c}) { return html`<b role="timer">還剩 ${useLeft(c)} 秒</b>`; }
export function spy(c) {
  const [read, setRead] = useState(null), [shown, show] = useState(null), [covered,cover]=useState(null);
  useEffect(() => {
    if (c.g.ph !== "end") return;
    const t = setTimeout(() => show(c.g.r), Math.max(0, c.g.since + 2000 - c.sess.now()));
    return () => clearTimeout(t);
  }, [c.g.r, c.g.ph]); c.g.say ||= []; const { g, me } = c, al = g.ids.filter(i => !g.out.includes(i)), inn = g.ids.includes(me), P = x => html`<${Gap} scene=${c}/><div class="pan c spyDesk" data-phase=${g.ph}>${x}</div>`;
  const n=useLeft(c), sent=me in g.v || g.ph==="word" && covered===g.r, waiting=(g.need||[]).filter(i=>!(i in g.v));
  const [pick,select]=useState(null);
  const choice=pick?.r===g.r && pick.me===me ? pick.id : null;
  useEffect(()=>{
    if (!inn || sent || c.local || !["talk","vote"].includes(g.ph)) return;
    const wake=()=>{off();c.act("awake");};
    const off=()=>{window.removeEventListener("pointerdown",wake);window.removeEventListener("keydown",wake);};
    window.addEventListener("pointerdown",wake);
    window.addEventListener("keydown",wake);
    return off;
  },[g.r,me,sent]);
  const progress=html`<p role="status">剩 ${n} 秒 ${waiting.length && !c.local?waiting.length===1?" · 只等"+c.raw(waiting[0]):" · 還有 "+waiting.length+" 人":""}</p>`;
  if (g.ph==="word") return P(html`<h2>${inn?sent?"已蓋牌":"記住你的詞":"大家正在看詞"}</h2>
    ${progress}<p>寫線索避開原字、同音字和數字</p>${inn && html`<${Card} key=${me+sent} c=${c} covered=${sent} flip=${()=>setRead(g.r)}/>
    ${!sent && html`<button class="b mt" disabled=${!c.local && read!==g.r} onClick=${()=>{cover(g.r);c.act("seen");}}>記住了</button>`}`}`);
  if (g.ph==="talk") return P(al.includes(me) && !sent?html`<${Mine} key=${g.r} c=${c}/>`:html`
    <h2>${sent?"已送出，等大家一起公開":inn?"等大家寫完，你也能投票":"大家正在寫描述"}</h2>${progress}
    ${sent && html`<p>${g.v[me]}</p><${Card} s=1 c=${c}/>`}`);
  if (g.ph==="guess") return P(html`<h2>等候揭曉</h2>`);
  if (g.ph==="vote") return P(html`<h2>${sent?"投給了"+c.raw(g.v[me]):g.runoff?"最高票打平，再選一次":inn && !al.includes(me)?"出局也能投，誰是臥底？":"誰是臥底？"}</h2>
    ${progress}
    <${Board} c=${c} ids=${g.runoff||al} sel=${g.v[me]||choice} on=${inn?id=>select({id,r:g.r,me}):null}/>
    <div class="spyConfirm">
      ${al.includes(me) && html`<${Card} key=${me} c=${c} s=1/>`}
      ${inn && !sent ? html`<button class="b" disabled=${!choice} onClick=${()=>c.act("vote",choice)}>投他${g.runoff?" · 再平，臥底贏":""}</button>` : g.runoff && html`<b>再平，臥底贏</b>`}
    </div>`);
  const votes = Object.values(g.vt || {}).filter(i => i === g.last).length;
  const top = g.last && html`<p class="spyTop">${votes ? "最高 " + votes + " 票" : "離席"}　${c.raw(g.last)}出局</p>`;
  if (g.ph === "out") return P(html`${top}${g.last ? html`<div class=${"undr" + (g.lastSpy ? " y" : "")} key=${g.r}><${Img} c=${c} i=${g.last}/><b>${c.nm(g.last)}</b><strong>${g.lastSpy ? "是臥底" : "是好人"}</strong></div><p>${g.lastSpy ? "還有一個躲著，繼續抓。" : "冤枉人了，臥底還在桌上。"}</p>` : html`<h2>平手，沒有人出局</h2>`}<${Votes} c=${c} vt=${g.vt} hot=${g.last}/><button class="b mt" onClick=${() => c.act("more")}>再說一輪</button>`);
  const reveal = g.last && html`${top}<h2>${g.spy.includes(g.last) ? "臥底" : "好人"}拿到「${g.w[Number(g.spy.includes(g.last))]}」</h2>`;
  if (shown !== g.r && g.last) return P(html`<div class="spyReveal"><${Img} c=${c} i=${g.last}/>${reveal}</div>`);
  return P(html`${g.tied && html`<p>${c.names(g.tied)} 各 ${Object.values(g.vt).filter(i=>i===g.tied[0]).length} 票</p>`}${reveal}<${Res} c=${c} p=${g.absent?.length && g.win!=="tie"?c.names(g.absent)+"沒交描述。":""} h=${g.short?"參與未過半，免喝":null}/><div class="undw"><div><em>大家的詞</em><b>${g.w[0]}</b></div><div class="n"><em>${c.names(g.spy)}</em><b>${g.md ? "白板" : g.w[1]}</b></div></div><details class="spyHistory"><summary>${g.say.length ? "發言與投票" : "看投票紀錄"}</summary>${g.say.length > 0 && html`<${Board} c=${c} ids=${g.ids.filter(i => g.say.some(x => x[0] === i))}/>`}${g.firstVote && html`<${Votes} c=${c} vt=${g.firstVote}/>`}<${Votes} c=${c} vt=${g.vt} hot=${g.last}/></details><${Next} c=${c}/>`);
}
