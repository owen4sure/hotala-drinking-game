import { sfx } from "./audio.js";
import { html, useEffect, useState } from "../vendor/preact.js";
import { Gap, Pan, Q, Next, Res, People, Zh, useOpen } from "./play.js";
import { useLeft } from "./word.js";

// 部分遊戲只回傳已投的記號，不能把它當成選項編號。
export function useVote(c) {
  const { g, me, sess } = c, [sent,set] = useState(null);
  const mine = !sess.screen && me in g.v, current = sent?.r === g.r && sent?.me === me && !sess.screen;
  const pending = current && !mine, locked = mine || pending;
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => set(null),1800);
    return () => clearTimeout(timer);
  },[pending,g.r,me]);
  const choice = mine && !["likely","minor","never","know"].includes(c.S.game) ? g.v[me] : g.receipt ?? (current ? sent.x : undefined);
  const send = x => {
    if (locked) return;
    if (!sess.screen) set({r:g.r,me,x});
    c.act("vote",x);
  };
  const note = text => pending ? "送出中" : mine ? text ? "你選了「"+text+"」" : "已投票" : "";
  return {choice,locked,send,note};
}
export function RollCall({ c, compact }) {
  const {g,me}=c, lead=c.S.game==="know" && !(g.t in g.v);
  const waiting=lead ? [g.t] : g.need.filter(i=>!(i in g.v));
  const others=waiting.filter(i=>i!==me);
  const names=compact && others.length>3 ? others.length+" 人" :
    others.map((id,i)=>html`<span key=${id}>${c.raw(id)}${i+1<others.length?"、":""}</span>`);
  return html`<div class="ballotWait" role="status">
    <b>${others.length ? html`等 ${names}` : lead ? "你先選" : waiting.length ? "只差你了" : "開票中"}</b>
    <span>${g.need.filter(i=>i in g.v).length} / ${g.need.length} 人完成</span>
  </div>`;
}
export function Ballot({ c, label, children }) {
  const { g, me } = c, k = c.S.game, left = useLeft(c), vote = useVote(c);
  const choice = vote.choice, answer = choice === undefined ? "" : k === "likely" ? c.raw(choice) :
    k === "never" ? "" : g.q[choice + (k === "know" ? 1 : 0)];
  const title = k === "never" && vote.locked ? (me in g.v ?
    Array.isArray(choice) ? (choice[0] ? "做過" : "沒做過")+" · 你猜 "+choice[1]+" 人" : "已匿名送出" : "送出中") : vote.note(answer) || label;
  return html`<${Pan} c kind="voteMeal">
    <div class="voteHead"><b role="status">${title}</b><small role="timer">還剩 ${left} 秒</small></div>
    ${!c.sess.screen && !vote.locked && g.need.includes(me) && html`<fieldset class="answerSet">${children(x => { sfx("tap"); vote.send(x); },choice)}</fieldset>`}
    <${RollCall} c=${c} compact=${!vote.locked}/><//>`;
}
// 只換本機顯示順序，送出的仍是原選項。
export function Choices({ list, send, shuffle }) {
  const [flip] = useState(() => shuffle && Math.random()<.5);
  const order = list.map((_,i)=>i);
  return html`<div class="pk two mt">${(flip ? order.reverse() : order).map(i =>
    html`<button key=${i} class="o big" onClick=${() => send(i)}>${Zh(list[i])}</button>`)}</div>`;
}
export const Miss = ({ c }) => c.g.miss?.length ? html`<p>${c.names(c.g.miss)}沒作答，喝一口</p>` : null;

function DrawLots({ c }) {
  const { g, me } = c, [ready,set] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => set(true), Math.max(0,g.goAt - c.sess.now()));
    return () => clearTimeout(t);
  },[g.r]);
  return html`<${Pan} c><h2>${c.names(g.chosen)} 並列最高票</h2>
    ${g.chosen.includes(me) && !g.miss.includes(me) && !c.sess.screen ?
      html`<button class="b mt raceTap" disabled=${!ready || me in g.v} onClick=${() => c.act("tap")}>${me in g.v ? "已抽籤" : ready ? "抽免喝籤" : "預備"}</button>` :
      html`<p>同票抽一人免喝</p>`}<//>`;
}
// 固定點第一格不會一直投給同一人。
function Friends({ c, send, choice }) {
  const [order] = useState(() => {
    const a = c.ids.slice();
    for (let i=a.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1));
      [a[i],a[j]] = [a[j],a[i]];
    }
    return a;
  });
  const ids = order.filter(i => c.ids.includes(i) && i !== c.me && !c.g.rest?.includes(i));
  return html`<${People} c=${c} sel=${choice} ids=${ids} on=${send}/>`;
}
export function likely(c) {
  const { g, me } = c;
  if (c.local) return html`<section class="afterHours"><div class="conversation"><small>數三秒一起指</small><h2>${g.q}？</h2></div>
    <div class="pan c">${g.ph === "end" ? html`<h2>最多人指的喝一口</h2><${Next} c=${c}/>` : html`<button class="b" onClick=${() => c.act("point")}>指好了</button>`}</div></section>`;
  return html`<${Gap} scene=${c}/><${Q} k=${g.q}>${g.q}？<//>
    ${g.ph === "tie" ? html`<${DrawLots} c=${c}/>` : g.ph === "end" ?
      html`<${Pan} c><${Res} c=${c} p=${g.first ? c.nm(g.first)+" 抽中免喝" : "最高票喝一口"}/>
        <div class="voteTotals">${Object.entries(g.totals || {}).sort((a,b) => b[1]-a[1]).map(([i,n]) => html`<span>${c.nm(i)} <b>${n} 票</b></span>`)}</div>
        <${Miss} c=${c}/><${Next} c=${c}/><//>` :
      html`<${Ballot} c=${c} label=${c.sess.screen ? "誰最像？" : !g.need.includes(me) ? "這題不用投" : g.rest?.length ? c.names(g.rest)+" 連中，這題免選" : "誰最像？"}>${(send,choice) => html`<${Friends} key=${g.r} c=${c} choice=${choice} send=${send}/>`}<//>`}`;
}

function Guess({ c, send }) {
  const [did,set] = useState(null);
  return did === null && !(c.me in c.g.v) ? html`<${Choices} list=${["做過","沒做過"]} send=${i => set(1-i)}/>` :
    html`<p>${did ? "算你在內，幾人做過？" : "其他人有幾個做過？"}</p><div class="voteNums">${Array.from({length:c.ids.length},(_,i) => i+did).map(i => html`<button class="o" onClick=${() => send([did,i])}>${i}</button>`)}</div>`;
}
export function never(c) {
  const { g } = c, [,ok] = useOpen(c,1);
  return html`<${Gap} scene=${c}/><${Q} k=${g.q}>${g.q}<//>${g.ph === "end" ?
    html`<${Pan} c><h2>${g.answered ?? Object.keys(g.v).length} 人回答，${g.cn} 人做過</h2>
      ${ok && html`<${Res} c=${c} p=${g.lose.length?"猜的人數差最多或沒回答":"大家都猜中了"}/><${Miss} c=${c}/><${Next} c=${c}/>`}<//>` :
    html`<${Ballot} c=${c} label="匿名回答，接著猜人數">${send => html`<${Guess} key=${g.r} c=${c} send=${send}/>`}<//>`}`;
}

export function minor(c) {
  const { g } = c, o = g.order || Object.keys(g.v), [k,ok] = useOpen(c,o.length);
  if (c.sess.screen) return html`<${Gap}/><${Q}>${g.q.join("，還是")}？<//>`;
  // 票序不依輸贏調整，足以判定多數的牌留到最後翻。
  const seen = [0,0], slips = o.slice(0,k).map(i => {
    const side = g.v[i], show = ok || ++seen[side] <= Math.floor(o.length/2) && seen[side] < o.length-1;
    return html`<span key=${i}>${c.nm(i)} · ${show ? g.q[side] : "？"}</span>`;
  });
  return html`<${Gap} scene=${c}/>${g.ph !== "end" ?
    html`<${Ballot} c=${c} label=${g.unanimous ? "全桌同邊，換一題" : "猜哪邊人多"}>${send => html`<${Choices} key=${g.r} shuffle list=${g.q} send=${send}/>`}<//>` :
    html`<${Pan} c><h2>${ok ? g.tie ? "同票抽中「"+g.q[g.side]+"」喝" : "站對邊" : "開票中"}</h2>
      <div class="voteSlips">${slips}</div>
      ${ok && html`<p>${g.q.map((x,i) => x+" "+o.filter(p => g.v[p] === i).length+" 票").join("　")}</p><${Res} c=${c}/><${Miss} c=${c}/><${Next} c=${c}/>`}<//>`}`;
}
