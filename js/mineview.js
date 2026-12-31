import { html } from "../vendor/preact.js";
import { Pan, Gap, Next, Res } from "./play.js";
import { useLeft } from "./word.js";

const Bottle=()=>html`<svg viewBox="0 0 32 58" aria-hidden="true">
  <path fill="#13503b" d="M10 3h12v13q0 3 5 7t4 9v19q0 6-6 6H7q-6 0-6-6V32q0-5 5-9t4-7Z"/>
  <path fill="#418457" d="M12 8h3v10L8 30H5l7-13Z"/><rect x="8" width="16" height="6" rx="2" fill="#d68b15"/>
  <path fill="#ffe3a3" d="M1 31h30v16H1z"/><circle cx="16" cy="39" r="7" fill="#bc2818"/>
  <path fill="#ffdc72" d="m16 33 2 4 4 1-4 2 1 4-3-2-4 2 1-4-3-2 4-1Z"/>
</svg>`;
export function mine(c) {
  const {g,me}=c, left=useLeft(c), reveal=g.ph==="reveal", picked=me in g.v, watch=c.sess.screen || !g.ids.includes(me);
  if (g.ph==="end") {
    const personal=!watch && !c.local && g.sc?.[me]!=null;
    const result=personal?(g.sc[me]?"你踩雷出局，喝一口":"你每輪都安全"):"踩雷 "+g.hit.length+" 人，每人一口";
    return html`<${Gap}/><${Pan} c kind="capResult"><${Res} c=${c} h=${g.lose.length?null:"全桌安全"} p=${result}/>
      <p>雷在 ${g.bad.map(i=>i+1).sort((a,b)=>a-b).join("、")} 號</p><${Next} c=${c} t="再開一箱"/><//>`;
  }
  const taken=g.taken||[], mine=g.v[me], out=!!g.sc[me], hand=c.local && g.hand;
  const title=reveal ? g.miss.length?g.miss.length+" 人踩雷":"這輪安全" :
    watch?"等大家選瓶":out?"你已踩雷，看看誰能過關":c.local?"換 "+c.raw(me):picked?"選了 "+(mine+1)+" 號":"選一瓶";
  return html`<${Gap}/><${Pan} c kind="htCrate">
    <div class=${reveal?"capTitle openedCrate":"capTitle"}><p>第 ${g.rd} / ${g.rounds||3} 輪${!reveal && !hand && "　"+left+" 秒"}</p>
    <h2 role="status">${title}</h2>
    ${!reveal && html`<p>${g.rd===1?"藏了 "+g.count+" 顆雷，撞瓶抽籤換瓶":"數字是上下左右的雷數"}</p>`}
    ${!!hand && html`<button class="b" onClick=${()=>c.act("serve")}>開始</button>`}
    ${reveal && html`<div class="capNames">${Object.entries(g.picks).map(([p,i])=>html`<span class=${g.miss.includes(p)?"bad":""}>${c.raw(p)}　${g.auto?.includes(p)?"抽":g.swapped?.includes(p)?"換":""}${i+1}號</span>`)}</div>`}</div>
    <div class=${reveal?"htBottles revealed":"htBottles"} style=${"--cols:"+(g.cols||4)}>${Array.from({length:g.size||12},(_,i)=>{
      const open=g.op.includes(i), hit=g.hit.includes(i), own=mine===i && !watch, gone=taken.includes(i)||own;
      const mark=open?hit?"雷":g.hints[i]:gone?own?"你":"已選":"";
      return html`<button disabled=${!!hand||open||gone||reveal||picked||watch||out} class=${open?hit?"hit":"opened":gone?"taken":""} aria-label=${i+1+" 號 "+mark} aria-pressed=${own} onClick=${()=>c.act("cap",i)}>
        <b>${i+1}</b>${open||gone?html`<strong>${mark}</strong>`:html`<${Bottle}/>`}
      </button>`;
    })}</div>
  <//>`;
}
