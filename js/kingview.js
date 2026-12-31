import { html } from "../vendor/preact.js";
import { Pan, Gap, Next, Zh, penalty, drinkTitle } from "./play.js";
import { useLeft } from "./word.js";

export function king(c) {
  const {g,me}=c, left=useLeft(c), mine=!c.sess.screen && g.t===me;
  if (g.ph==="end") {
    const score=g.counts&&!g.quit?g.pair.map((p,i)=>c.raw(p)+" "+g.counts[i]+" 票").join(" · "):"";
    const result=g.forfeit?"中途離席":g.quit?c.raw(g.quit)+"棄演":g.champion?c.raw(g.champion)+"贏了！":g.empty?"零票，台上兩人都喝":g.tie?"平手，兩人都喝":"叫號逾時";
    return html`<${Gap} scene=${c}/><${Pan} c kind="kgEnd">
      <h2 class="roundHero">${drinkTitle(c,g.lose)}</h2>
      <p>${result}</p>
      ${score&&html`<p>${score}</p>`}
      ${g.lose.map(p=>html`<p class="drinkLine">${penalty(c,p,g.forfeit?result:g.quit?"棄演":g.empty?"零票":g.tie?"平手":g.champion?"落敗":result)}</p>`)}
      <${Next} c=${c} t="換下一位國王"/><//>`;
  }
  const question=g.q?.split("。輪流演")[0];
  const actor=g.pair?.[g.actor||0], choosing=g.ph==="king";
  const waiting=g.need.filter(i=>!(i in g.v));
  const audience=waiting.length===1?"只等"+c.raw(waiting[0]):"等台下"+(waiting.length===2?"兩":waiting.length)+"個人投";
  const canVote=g.need.includes(me)&&!c.sess.screen;
  return html`<${Gap} scene=${c}/><${Pan} c kind="htKing">
    ${choosing&&html`<p>${c.raw(g.t)}當國王 · ${left} 秒</p>`}
    ${choosing ? mine ? !g.q ? html`<h2>選一道對決題</h2><div class="htTasks">${g.tasks.map((q,i)=>html`<button class="o" onClick=${()=>c.act("task",i)}>${Zh(q.split("。輪流演")[0])}</button>`)}</div>`
      : html`<h2>${g.first?"已叫 "+g.first+" 號，再叫一位":g.again?"有人離線，重新叫號":"叫兩個號碼"}</h2><p>${Zh(question)}</p><div class="pk mt kingNumbers">${g.nums.map(i=>html`<button class="o" aria-pressed=${i===g.first} disabled=${i===g.first} onClick=${()=>c.act("give",i)}>${i}</button>`)}</div>`
      : html`<h2>${g.number?"你是 "+g.number+" 號":"等國王叫號"}</h2><p>${g.first?"已叫 "+g.first+" 號":"叫到兩人就對決"}</p>`
    : g.acting ? html`${document.documentElement.classList.contains("no3d")&&html`<img class="kgPlayer" alt="" src=${c.pose(actor,"act",120)}/>`}<h2 class="kgCue">${c.raw(actor)}演 <b>${left}</b> 秒</h2>
      <p class="kgd">${Zh(question)}</p>
      ${!c.sess.screen&&actor===me?html`<div class="row mt"><button class="lk" onClick=${()=>c.act("pass")}>棄演喝一口</button><button class="b" onClick=${()=>c.act("perform")}>我演完了</button></div>`:
        !g.actor&&html`<p>下一位 · ${c.raw(g.pair[1])}</p>`}`:
      !canVote||me in g.v?html`<h2>${audience}</h2>
        <p>${canVote?"你投給"+c.raw(g.v[me])+" · ":""}${left} 秒</p>`:
      html`<h2>誰比較好笑？ <small>${left} 秒</small></h2>
        <div class="pk two mt kgBallot">${g.pair.map(p=>html`<button class="o" onClick=${()=>c.act("vote",p)}>${c.raw(p)}</button>`)}</div>
        <p>${waiting.length===1?audience:Zh(question)}</p>`}
  <//>`;
}
