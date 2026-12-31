import { html } from "../vendor/preact.js";
import { Panel, End } from "./quipview.js";
import { ANS } from "../shared/soup.js";
export function Soup(c){
  const {g,me,sess}=c,host=!sess.screen&&g.t===me;
  if(g.ph==="end") return html`<${End} c=${c}>${!g.void&&html`<h2>${g.ok?(g.solver?c.raw(g.solver)+"猜中":"猜中了")+"，湯主"+c.raw(g.t)+"喝一口":"沒人猜中，湯主"+c.raw(g.t)+"免喝"}</h2>`}
    ${g.bt&&html`<p class="key92 soupTruth113">${g.bt}</p>`}${g.f&&html`<p>${g.f}</p>`}<//>`;
  const guests=c.ids.filter(i=>i!==g.t);
  if(g.ph==="who") return html`<${Panel} c=${c} title="誰猜中了？">
    ${host?html`<button class="b pap" onClick=${()=>c.act("back")}>回到問答</button>
      <div class="choices92 names113">${guests.map(i=>html`
        <button key=${i} onClick=${()=>c.act("winner",i)}>${c.raw(i)}</button>`)}</div>`:html`<p>等湯主${c.raw(g.t)}確認</p>`}
  <//>`;
  const answers=g.answers||[], mine=!sess.screen&&!c.local&&g.asker===me;
  return html`<${Panel} c=${c} title=${host?"你是湯主":mine?"輪到你，開口問"+c.raw(g.t):"輪到"+c.raw(g.asker)+"提問"}>
    <div class="soupCase">
    <p><b class="key92">《${g.ti}》</b>${!host&&html`<span class="soupName113">${c.raw(g.t)}當湯主</span>`}</p>
    <p class="story113">${g.f}</p>
    ${g.tips.map((tip,i)=>html`<p key=${i} class="hint113">提示 ${i+1}　${tip}</p>`)}
    ${host&&g.bt&&html`<p class="secret92">湯底　${g.bt}</p>`}
    </div>
    <div class="answers113" role="status">${answers.length?answers.map((a,i)=>{
      const id=g.asked?.[g.asked.length-answers.length+i];
      return html`<b key=${g.n-answers.length+i} class="flash113">${id&&html`<small>${c.raw(id)}問</small><br/>`}${g.n-answers.length+i+1} · ${a}</b>`;
    }):!host&&"問一句能答「是」或「不是」的話"}</div>
    ${host&&(g.ph==="ready"?html`<button class="b" onClick=${()=>c.act("start")}>開始，${c.raw(me)}看湯底</button>`:html`
      <label>回答 <select aria-label="回答誰的問題" style="font:inherit;min-height:40px" value=${g.asker} onChange=${e=>c.act("asker",e.target.value)}>
        ${guests.map(i=>html`<option key=${i} value=${i}>${c.raw(i)}</option>`)}</select> 的問題</label>
      <div class="choices92 ans92">${ANS.map((t,i)=>html`<button onClick=${()=>c.act("ans",i)}>${t}</button>`)}</div>
      <div class="row"><button class="b pap" disabled=${g.tips.length>=3} onClick=${()=>c.act("hint")}>給提示</button>
      <button class="b" disabled=${!g.n} onClick=${()=>c.act("solved")}>猜中了</button></div>`)}
  <//>`;
}
