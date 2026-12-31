import { html, useState, useRef } from "../vendor/preact.js";
import { Zh } from "./play.js";
import { Panel, End, RoundWait, RoundNames } from "./quipview.js";

function Verdict({c,e}){
  const p=c.raw(e.p),x=c.raw(e.x);
  return html`<article class="sixVerdict">
    <strong class="sipCall">${c.raw(e.lost)}喝一口</strong>
    <b>${x}${!e.guess?"沒猜":e.p===e.guess?"抓到"+p:"猜了"+c.raw(e.guess)+"，猜錯了"}</b>
    <div>${p}${e.fill?"沒交，用現成句":"寫給"+x}</div>
  </article>`;
}
function Pick({c}){
  const {g,me}=c,[choice,set]=useState(-1),[value,edit]=useState("");
  const input=useRef(), fresh=useRef(false);
  if(me in g.v) return html`<p class="sixPick">已送出</p><p>${g.options[g.v[me]]}</p>`;
  const select=i=>{
    set(i); edit(g.options[i]); fresh.current=true;
    const el=input.current;
    el.value=g.options[i]; el.disabled=false;
    el.setSelectionRange(el.value.length,el.value.length);
  };
  return html`<div class="choices92 quip92 spicy">${g.options.map((q,i)=>html`<button aria-pressed=${i===choice} onClick=${()=>select(i)}>${q}</button>`)}</div>
    <form class="spiceEdit" onSubmit=${e=>{e.preventDefault();if(choice>=0)c.act("pick",[choice,value])}}>
      <textarea ref=${input} rows="3" disabled=${choice<0} aria-label="改成你的口氣" maxlength="36" value=${value}
        onClick=${e=>{if(!fresh.current)return;fresh.current=false;const el=e.currentTarget;el.setSelectionRange(el.value.length,el.value.length)}}
        onInput=${e=>edit(e.target.value)} placeholder=${choice<0?"先挑一句，再加口頭禪":"留白用原句"}/>
      <button class="b" disabled=${choice<0}>送出</button></form>`;
}
export function Gossip(c){
  const {g,me,sess}=c;
  if(g.ph==="end") return html`<${End} c=${c}>
    ${g.log.map(e=>html`<p>${Zh(e.q)}</p><${Verdict} c=${c} e=${e}/>`)}<//>`;
  if(g.ph==="show") return html`<${Panel} c=${c} title=${g.q}>
    <p>第 ${g.log.length} / ${g.total} 張 · 每人最多一口</p><${Verdict} c=${c} e=${g.log[g.log.length-1]}/><//>`;
  if(g.ph==="pick") return html`<${Panel} c=${c} title=${g.sealed?"全到齊，準備猜":g.target?"挑一句虧"+c.raw(g.target):"各自挑一句虧朋友"}>
    ${g.options&&!sess.screen&&html`<${Pick} c=${c} key=${g.r}/>`}
    <${RoundWait} c=${c} unit="人送出"/><//>`;
  return html`<${Panel} c=${c} title=${g.q?g.q:sess.screen?"大家一起猜作者":g.skipped?"你沒送出，這局喝一口":"等大家猜作者"}>
    ${g.q&&html`<p>誰虧你？${g.except&&"你虧過的"+c.raw(g.except)+"已排除"}</p><${RoundNames} c=${c} a="guess"/>`}
    <${RoundWait} c=${c}/><//>`;
}
