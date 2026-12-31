import { RoundWait } from "./quipview.js";
import { buzz,sfx } from "./audio.js";
import { html,useRef,useEffect,useState } from "../vendor/preact.js";
import { FULL } from "../shared/sneak.js";
import { Pan, Gap, Next, penalty, drinkTitle } from "./play.js";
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
function Thumb({c,cooling,press}) {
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
    ${early&&g.peek?"太快，沒偷到":held?g.peek?"按好了，等開始":cooling?"按住，等一下":"已按住":"拇指按住這裡"}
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
    if(g.wine<last.current){sfx("gulp");if(g.progress)buzz("tap");}
    last.current=g.wine;
  },[g.wine]);
  if(g.ph==="end"){
    const thief=g.ids.find(i=>g.card?.[i]==="thief"), lost=new Set([...g.lose,...(g.nap||[])]);
    const why=g.how==="none"?g.left?"有人離席":g.nap?.length===g.ids.length?"全桌漏投":"投票未過半":g.how==="caught"?"賊被抓到了":g.hit.length>1?"平票，賊逃走":"賊逃走了";
    const right=g.ids.filter(i=>g.votes?.[i]===thief);
    return html`<${Gap} scene=${c}/><${Pan} c kind="thiefEnd">
      <h2 class="roundHero">${drinkTitle(c,[...lost])}</h2>
      ${thief&&html`<p>賊是${c.raw(thief)}</p>`}
      <div class="thiefDetails" key=${g.r}>
        <p>${g.short?"只偷了 "+(FULL-g.wine)+" 次":why}${g.votes?.[me]?" · 你投給"+c.raw(g.votes[me]):""}</p>
        ${!g.short&&!g.left&&html`<p class="rightGuess">${right.length?"猜對了 · "+right.map(c.raw).join("、"):"沒人猜對"}</p>`}
        ${[...lost].map(i=>html`<p class="drinkLine">${penalty(c,i,g.short?"沒偷完":!g.votes?.[i]?"漏投":i===thief?"被抓到了":"猜錯人")}</p>`)}
        ${!g.short&&!g.left&&html`<ul class="li sneakResult">${g.ids.map(i=>html`<li><span>${c.raw(i)}</span><em>${g.c[i]||0} 票</em></li>`)}</ul>`}
      </div>
      <${Next} c=${c}/><//>`;
  }
  const thief=g.me==="thief" || g.progress!=null;
  const title=!g.wine?"桶空了！":g.peek?thief?"你是賊":inn?"你是客人":"大家按住":thief?flash?"等一下再偷":"鬆手再按回":"抬頭看大家的手";
  return html`<${Gap} scene=${c}/><${Pan} c kind="sixWatch">
    ${g.ph==="night"?html`<h2>${title}</h2>
      <div class="caskMeter"><${Cask} wine=${g.wine}/>
        <div aria-hidden="true">${[1,2,3,4,5].map(i=>html`<i class=${i<=FULL-g.wine?"lit":""}/>`)}</div>
      </div>
      <p>${!!g.wine&&left+" 秒 · "}${!g.wine?"鬆手，準備投票":g.peek?thief?"隔兩秒鬆手按回，偷五次":"抬頭看大家的手":thief?"還要偷 "+g.wine+" 次":"抓鬆手又按回的人"}</p>
      ${inn&&!!g.wine&&html`<${Thumb} key=${g.r} c=${c} press=${press} cooling=${thief&&flash}/>`}`:
    html`<h2>${thief?"讓誰背鍋？":"誰偷喝？"} · ${left} 秒</h2><p>${vote.locked?vote.note(c.raw(vote.choice)):"抓到賊只罰賊，漏投也喝一口"}</p>
      ${inn&&!vote.locked&&html`<div class="choices92 sixNames" data-size=${g.need.length-1}>${g.need.filter(i=>i!==me).map(i=>html`<button key=${i} onClick=${()=>vote.send(i)}>${c.raw(i)}</button>`)}</div>`}
      <${RoundWait} c=${c}/>`}
  <//>`;
}
sneak.sipWait=()=>1200;
