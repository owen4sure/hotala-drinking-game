import { html, useEffect, useRef, useState } from "../vendor/preact.js";
import { teamName } from "../shared/engine.js";
import { Panel, End } from "./quipview.js";
import { CATS } from "../shared/brow.js";
import { useLeft } from "./word.js";
import { buzz } from "./audio.js";

const outcome=z=>z.hit?"答對加一題":z.foul?"犯規，不計分":z.wrong?"答錯":"跳過";
function Face({c}){
  const {g}=c,left=useLeft(c),prev=useRef(g.n);
  useEffect(()=>{
    if(g.n>prev.current) buzz("hit");
    prev.current=g.n;
  },[g.n]);
  const pause=g.ph==="lift"&&g.last;
  const word=g.word||(pause?outcome(g.last):"螢幕朝外");
  return html`<div class="face113"><strong style=${{fontSize:"min("+88/Math.max(2,[...word].length)+"vw,48vh)"}}>${word}</strong>
    ${pause?html`<b>${g.last.word}</b>`:html`<b role="timer">${left} 秒</b>`}
    ${!g.word&&!pause&&html`<span>貼額頭，聽隊友提示</span>`}</div>`;
}
function RefButtons({c,referee,opp}){
  const [ready,set]=useState(c.g.ph==="lift");
  useEffect(()=>{
    const id=setTimeout(()=>set(true),Math.max(0,c.g.since+250-c.sess.now()));
    return ()=>clearTimeout(id);
  },[]);
  return html`<div class="row">${referee&&html`<button class="b" disabled=${!ready} onClick=${()=>c.act("hit")}>猜對</button><button class="b pap" disabled=${!ready} onClick=${()=>c.act("skip")}>跳過</button>`}
    ${opp&&html`<button class="b pap foulBrow" disabled=${!ready} onClick=${()=>c.act("foul")}>不算，犯規</button>`}</div>`;
}
export function BrowGame(c){
  const {g,me,sess,S}=c, ready=g.ph==="ready", mine=!sess.screen&&g.t===me;
  const ref=!sess.screen&&(c.local||g.refs?.includes(me)),play=g.ph==="play";
  if(!c.local&&mine&&(g.ph==="lift"||play)) return html`<${Face} c=${c}/>`;
  if(g.ph==="end"&&!g.pt) return html`<${End} c=${c}/>`;
  const score=g.coop?"全桌 "+g.pt[0]+" / "+g.goal+" 題":html`<div class="teams113">${[g.A,g.B].map((team,i)=>html`
    <div class=${"teamVerdict t"+i}>${teamName(S,i)} <b key=${g.pt[i]} class="flash113">${g.pt[i]}</b> 題</div>`)}</div>`;
  if(g.ph==="end"&&c.locked&&!c.settled&&!g.void) return html`<${Panel} c=${{...c,g:{...g,endAt:0}}} title="時間到">${score}<//>`;
  if(g.ph==="end") return html`<${End} c=${c}>${score}
    ${g.decided&&html`<p>跳過加犯規　${g.errors[0]} 比 ${g.errors[1]}</p>`}
    <div class="teams113">${[g.A,g.B].filter(a=>a.length).map((team,i)=>html`<div data-team=${g.coop?null:i}>${team.map(id=>{
      const rows=g.log.filter(l=>l.t===id);
      return html`<div class="line92"><span>${c.raw(id)}</span><b>${!rows.length?"未輪到":rows.some(r=>r.left)?"離席":rows.every(r=>r.miss)?"沒開始":rows.reduce((n,r)=>n+r.n,0)+" 題"}</b></div>`;
    })}</div>`)}</div><//>`;
  // 舊桌尚未完成的選題。
  if(g.ph==="choose") return html`<${Panel} c=${c} title=${mine?"剛才猜了哪個詞？":c.raw(g.t)+"正在選答案"}>
    ${mine&&html`<div class="choices92">${g.options.map((word,i)=>html`<button onClick=${()=>c.act("pick",i)}>${word}</button>`)}</div>`}
    ${score}<//>`;
  const opp=!sess.screen&&!g.coop&&(c.local||(g.side?g.A:g.B).includes(me));
  const pause=g.ph==="lift"&&g.last;
  const name=c.raw(g.t),role=sess.screen?name+"猜，隊友給提示":mine?"螢幕朝外貼額頭":ref?"看"+name+"的額頭，猜對就按":"聽到講出題目的字就按犯規";
  const title=pause?g.last.word+" · "+outcome(g.last):c.local&&play?g.word:role;
  return html`<${Panel} c=${pause?{...c,g:{...g,endAt:0}}:c} title=${title}>
    <p class="browCue">${pause&&g.last.foul&&!c.local?c.raw(g.last.by)+"判犯規":c.local&&play?"隊友判斷，意思對就算":ref&&!mine?"意思對就算，別說出題目的字":mine?name+"猜，聽隊友提示":name+"猜"} · ${CATS[g.cat]}</p>
    ${score}
    <p>${!g.coop&&!sess.screen&&!c.local&&"你是"+teamName(S,g.A.includes(me)?0:1)+" · "}${g.k+1} / ${g.L.length} 輪${ready&&!c.local?" · 倒數完自動開始":g.auto&&!g.last?" · 已自動開始":""}</p>
    ${ready&&mine&&html`<button class="b" onClick=${()=>c.act("start")}>開始，三秒後出題</button>`}
    ${(play&&(ref||opp)||pause&&opp&&g.last.hit)&&html`<${RefButtons} key=${g.r} c=${c} referee=${ref&&play} opp=${opp}/>`}
  <//>`;
}
