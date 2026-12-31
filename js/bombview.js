import { html, useEffect } from "../vendor/preact.js";
import { Pan, Gap, Res, Next } from "./play.js";
import { sfx, buzz } from "./audio.js";

export function bomb(c) {
  const {g,me,sess}=c, run=g.ph==="run", my=!sess.screen && me===g.t;
  const start=c.local && (!run || g.hand);
  useEffect(()=>{
    if (!my || !run) return;
    buzz(40); sfx("ding");
  },[g.r,my,run]);
  useEffect(()=>{
    if (!run || g.hand) return;
    let timer;
    const pulse=()=>{
      const elapsed=Math.max(0,sess.now()-g.at), beat=Math.max(156,720-elapsed*.033);
      if (!document.hidden) {
        sfx("tick");
        if (!sess.screen && !matchMedia("(prefers-reduced-motion: reduce)").matches) buzz(beat<320?25:12);
        const spark=document.querySelector(".feltSpark");
        if (spark) spark.style.animationDuration=beat/2+"ms";
      }
      timer=setTimeout(pulse,beat);
    };
    pulse();
    return ()=>clearTimeout(timer);
  },[run,g.at,g.hand]);
  if (g.ph==="end" && c.locked && !g.void) return html`<${Gap} c=${c}/><${Pan} c kind="hotFuse"><p>傳了 ${g.n} 手</p><h2>${c.raw(g.t)} 被炸到了！</h2><//>`;
  if (g.ph==="end") return html`<${Gap} c=${c}/><${Pan} c><p>已傳 ${g.n} 手</p><h2>${g.q}</h2><div class="mt"><${Res} c=${c} p="炸彈在手上爆了。"/></div><${Next} c=${c} t="下一顆炸彈"/><//>`;
  return html`<${Gap} c=${c}/><${Pan} c kind="hotFuse">
    <p role="status">${g.redo?c.raw(g.t)+" 被退回，換個詞":c.local ? (start?"手機交給":"換你喊，")+c.raw(g.t):my?"換你了，大聲喊一個詞":c.raw(g.t)+(run?" 正拿著炸彈":" 先喊")}</p>
    <h2 class="bmq">${g.q}</h2>
    ${my && html`<button key=${g.r+(start?"s":"p")} class="b red mt" disabled=${!run&&!start} onClick=${()=>c.act(start?g.hand?"serve":"light":"pass")}>${start?"開始":"傳炸彈"}</button>`}
    ${run && !start && !!g.last && me!==g.last && !sess.screen && c.S.st?.includes(me) && html`<button class="fuseBack" disabled=${g.votes?.includes(me)} onClick=${()=>c.act("reject")}>
      重複或離題？退回給${c.raw(g.last)}${!c.local && "　"+g.votes.length+"/"+g.quorum}
    </button>`}
  <//>`;
}
