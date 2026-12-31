import { RoundWait } from "./quipview.js";
import { buzz,sfx } from "./audio.js";
import { html,useRef,useEffect,useState } from "../vendor/preact.js";
import { FULL } from "../shared/sneak.js";
import { Pan, Gap, Next, drinkTitle } from "./play.js";
import { useVote } from "./voteview.js";
import { useLeft } from "./word.js";

function Cask({ wine }) {
  const level = 130 * wine / FULL;
  return html`<svg class="tapCask" viewBox="0 0 230 182" role="img" aria-label=${"剩 " + wine + " 格"}>
    <path fill="#853a20" d="M39 15Q14 88 39 166Q115 181 191 166Q216 88 191 15Z"/>
    <path fill="#ab502c" d="M54 19Q37 90 54 163L176 163Q193 90 176 19Z"/>
    <path stroke="#592812" stroke-width="3" fill="none" d="M65 20Q49 90 65 166M165 20Q181 90 165 166"/>
    <path stroke="#e4af50" stroke-width="11" fill="none" d="M35 34Q115 49 195 34M34 143Q115 158 196 143"/>
    <ellipse cx="115" cy="16" rx="77" ry="11" fill="#57270d" stroke="#d5813b" stroke-width="5"/>
    <rect x="72" y="26" width="86" height="138" rx="6" fill="#fff1cd"/>
    <rect x="76" y=${160-level} width="78" height=${level} fill="#ffb719"/>
    <path d="M77 56h12M77 82h12M77 108h12M77 134h12" stroke="#74350d" stroke-width="2"/>
    <text x="117" y="110" fill="#661d0e" text-anchor="middle" font-size="54" font-weight="900">${wine}</text>
  </svg>`;
}
// 按鈕離場就丟掉手指，避免最後一次按回跨到下一局。
function Thumb({c,press}) {
  const {g}=c, finger=useRef(null), [held,setHeld]=useState(false), [early,setEarly]=useState(false);
  const release=(e,a)=>{
    if(finger.current!==e.pointerId) return;
    finger.current=null;
    setHeld(false);
    setEarly(g.peek && g.me==="thief" && a==="lift");
    c.act(a);
  };
  const down=e=>{
    e.preventDefault();
    if(finger.current!=null || !e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    finger.current=e.pointerId;
    setHeld(true);setEarly(false);
    if(g.progress>0) press(c.sess.now());
    c.act("hold");
  };
  return html`<div class="sixThumb" role="button" aria-label="按住不放" aria-pressed=${held}
    data-wait=${g.peek?"yes":"no"} onContextMenu=${e=>e.preventDefault()}
    onPointerDown=${down} onPointerUp=${e=>release(e,"lift")}
    onPointerCancel=${e=>release(e,"cancel")} onLostPointerCapture=${e=>release(e,"cancel")}>
    ${early&&g.peek?"太快，沒偷到":held?g.peek?"按好了，等開始":"已按住":"拇指按住這裡"}
  </div>`;
}
export function sneak(c) {
  const {g,me}=c, inn=g.ids.includes(me)&&!c.sess.screen, left=useLeft(c), vote=useVote(c);
  const last=useRef(g.wine), [pressed,press]=useState(0), [flash,show]=useState(false);
  useEffect(()=>{
    const ms=g.progress && g.wine && g.ph==="night" ? Math.max(g.dropAt,pressed)+2000-c.sess.now() : 0;
    if(!(ms>0)) {show(false);return;}
    show(true);
    const timer=setTimeout(()=>show(false),ms);
    return ()=>clearTimeout(timer);
  },[g.dropAt,g.ph,pressed]);
  useEffect(()=>{
    // 全桌一起震，抬著頭也知道剛被偷；只震賊等於告密。
    if(g.wine<last.current){sfx("gulp");buzz("hit");}
    last.current=g.wine;
  },[g.wine]);
  if(g.ph==="end"){
    const thief=g.ids.find(i=>g.card?.[i]==="thief"), lost=new Set([...g.lose,...(g.nap||[])]);
    const votes=g.votes||{}, wrong=[...lost].some(i=>i!==thief&&votes[i]);
    const why=g.how==="none"?g.left?"有人離席":Object.keys(votes).length?"投票未過半，漏投的喝":"全桌漏投":
      g.short?(g.wine===FULL?"一次都沒偷":"只偷了 "+(FULL-g.wine)+" 次，沒偷完"):g.how==="caught"?"被抓到了":(g.hit.length>1?"平票溜掉了":"溜掉了")+(wrong?"，猜錯的喝":"");
    // 兩三個人喝就直接點名，喝的人排最前面。
    const ids=[...lost].sort((a,b)=>(b===me)-(a===me));
    const hero=ids.length<2||ids.length>3?drinkTitle(c,ids):
      ids.map(c.nm).join("、")+"各喝一口"+(!inn?"":!lost.has(me)?"，你免喝":c.P(me)?.dry?"，你喝飲料":"");
    const line=i=>{
      const sip="，喝一口"+(c.P(i)?.dry?"飲料":""), to=votes[i];
      if(lost.has(i)) return [i===thief&&g.how==="caught"?"被抓到"+sip:to?"投"+c.raw(to)+sip:"漏投"+sip,"drinkLine"];
      if(i===thief) return ["賊"+(g.how==="escape"?"，溜掉了":"")];
      return to===thief?["投"+c.raw(to)+"，猜對","rightGuess"]:[to?"投"+c.raw(to)+"，免喝":"漏投"];
    };
    return html`<${Gap} scene=${c}/><${Pan} c kind="thiefEnd">
      <h2 class="roundHero">${hero}</h2>
      <p>${thief?"賊是"+c.raw(thief)+"，":""}${why}</p>
      ${!g.short&&!g.left&&Object.keys(votes).length>0&&html`<div class="thiefDetails" key=${g.r}>
        <ul class="li sneakResult">${[...ids,...g.ids.filter(i=>!lost.has(i))].map(i=>{
          const [say,kind]=line(i);
          return html`<li><span>${c.raw(i)}</span><em class=${kind}>${say}</em></li>`;
        })}</ul>
      </div>`}
      <${Next} c=${c}/><//>`;
  }
  const thief=g.me==="thief" || g.progress!=null;
  // 大家都盯著手看，開始後大字和按鈕全桌一樣，賊的提示只放小字。
  const title=!g.wine?"桶空了！":g.peek?thief?"你是賊":inn?"你是客人":"大家按住":"賊開始偷了！";
  return html`<${Gap} scene=${c}/><${Pan} c kind="sixWatch">
    ${g.ph==="night"?html`<h2>${title}</h2>
      <div class="caskMeter"><${Cask} wine=${g.wine}/>
        <div aria-hidden="true">${[1,2,3,4,5].map(i=>html`<i class=${i<=FULL-g.wine?"lit":""}/>`)}</div>
      </div>
      <p>${!!g.wine&&left+" 秒 · "}${!g.wine?"鬆手，準備投票":g.peek?thief?"隔兩秒鬆手按回，偷五次":"抬頭看大家的手":thief?(flash?"先按住":"鬆手再按回")+"，還要偷 "+g.wine+" 次":"抬頭看誰鬆手又按回"}</p>
      ${inn&&!!g.wine&&html`<${Thumb} key=${g.r} c=${c} press=${press}/>`}`:
    html`<h2>${vote.locked?vote.note(c.raw(vote.choice)):"誰偷喝？"} · ${left} 秒</h2>${!vote.locked&&html`<p>${thief?"挑個人背鍋，漏投也喝一口":"抓到賊只罰賊，漏投也喝一口"}</p>`}
      ${inn&&!vote.locked&&html`<div class="choices92 sixNames" data-size=${g.need.length-1}>${g.need.filter(i=>i!==me).map(i=>
        // 拇指還沒放開時，另一手點的不是主要手指，瀏覽器不會補 click。
        html`<button key=${i} onClick=${()=>vote.send(i)} onPointerUp=${e=>{if(!e.isPrimary)vote.send(i);}}>${c.raw(i)}</button>`)}</div>`}
      <${RoundWait} c=${c}/>`}
  <//>`;
}
sneak.sipWait=()=>1200;
