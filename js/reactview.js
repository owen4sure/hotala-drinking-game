import { Risk, Finish } from "./seen.js";
// 搶杯：規則、翻牌、拍、每回合的名次
import { html, useState, useEffect, useLayoutEffect, useRef } from "../vendor/preact.js";
import { RULES, ROUNDS, TINT, HITW, OOPS, LOCK } from "../shared/react.js";
import { rng } from "./fx.js";
import { Snatch } from "./art.js";
import { Pan, Gap, Res, Next, Awards } from "./play.js";
import { sfx, buzz } from "./audio.js";

const K = "#2a1610", CUP = {
  beer: html`<path d="M44 26h7q9 0 9 11t-9 11h-7" fill="none" stroke=${K} stroke-width="8"/><path d="M44 26h7q9 0 9 11t-9 11h-7" fill="none" stroke="#dff1f6" stroke-width="3.500"/><path d="M10 18h36l-2 46H12z" fill="#f5b22a" stroke=${K} stroke-width="3.500" stroke-linejoin="round"/><path d="M20 32v22M28 32v22M36 32v22" stroke="#ffdf85" stroke-width="4" stroke-linecap="round"/><path d="M7 21q-3-9 7-10 5-8 14-4 10-4 14 4 9 1 7 10 0 7-7 6-4 5-9 1-5 5-10 0-6 3-10-1-6 1-6-6z" fill="#fffaf0" stroke=${K} stroke-width="3.500"/>`,
  wine: html`<path d="M14 6h32q3 34-16 34T14 6z" fill="#eaf5f7" stroke=${K} stroke-width="3.500" stroke-linejoin="round"/><path d="M16 20h28q-1 18-14 18T16 20z" fill="#a3143a"/><path d="M30 40v20M17 63h26" fill="none" stroke=${K} stroke-width="4.500" stroke-linecap="round"/>`,
  boba: html`<path d="M34 2l-5 20" stroke=${K} stroke-width="8" stroke-linecap="round"/><path d="M34 2l-5 20" stroke="#e4572e" stroke-width="4" stroke-linecap="round"/><path d="M12 20h36l-5 45H17z" fill="#d9a273" stroke=${K} stroke-width="3.500" stroke-linejoin="round"/><path d="M9 20q0-6 6-6h30q6 0 6 6z" fill="#fffaf0" stroke=${K} stroke-width="3.500"/><g fill="#3a1c0c"><circle cx="22" cy="58" r="4"/><circle cx="31" cy="59" r="4"/><circle cx="39" cy="57" r="4"/><circle cx="26" cy="50" r="4"/><circle cx="36" cy="49" r="4"/></g>`,
  cola: html`<path d="M14 11q0-5 6-5h20q6 0 6 5v48q0 6-6 6H20q-6 0-6-6z" fill="#1f6fc4" stroke=${K} stroke-width="3.500"/><path d="M14 46q16-6 32-24v14q-14 16-32 20z" fill="#fffaf0"/><path d="M17 11h26" stroke="#cfe0ee" stroke-width="4" stroke-linecap="round"/>`,
  melon: html`<path d="M11 18h40l-6 46H17z" fill="#f4584c" stroke=${K} stroke-width="3"/><path d="M16 54h30l-1 9H17z" fill="#47a65c"/><path d="M25 29v4m11 7v4m4-18v4M25 44v3" stroke=${K} stroke-width="4" stroke-linecap="round"/><path d="M30 15Q42 0 56 7Q48 21 30 15" fill="#309255"/>`,
  lemon: html`<path d="M38 30L50 4" stroke="#117458" stroke-width="5"/><path d="M9 20h40q10 44-20 44T9 20" fill="#ffe249" stroke=${K} stroke-width="3"/><circle cx="17" cy="19" r="14" fill="#fff8cc" stroke="#689e29" stroke-width="4"/><path d="M17 8v22M6 19h22M9 11l16 16M9 27l16-16" stroke="#edbd1f" stroke-width="2"/><path d="M18 40l4 11" stroke="#fff" stroke-width="5"/>`,
  coffee: html`<path d="M13 15h36l-5 49H18z" fill="#fff1db" stroke=${K} stroke-width="3"/><path d="M8 20l5-13h36l5 13zM13 29h36l-3 25H16z" fill="#66301a"/><ellipse cx="31" cy="41" rx="7" ry="10" transform="rotate(32 31 41)" fill="#e9b671"/><path d="M36 33q-10 4-10 16" fill="none" stroke="#66301a" stroke-width="2"/>`,
  tea: html`<path d="M45 32h4q8 0 8 9t-10 9h-5" fill="none" stroke=${K} stroke-width="4"/><path d="M8 28h38q0 28-19 28T8 28z" fill="#fffaf0" stroke=${K} stroke-width="3.500" stroke-linejoin="round"/><ellipse cx="27" cy="29" rx="18" ry="5" fill="#4d8f3a" stroke=${K} stroke-width="3"/><path d="M4 62h46" stroke=${K} stroke-width="4.500" stroke-linecap="round"/><path d="M20 19q-4-5 0-9M32 19q-4-5 0-9" fill="none" stroke="#8fb0a0" stroke-width="3" stroke-linecap="round"/>`,
};
const Cup = ({ k }) => html`<svg viewBox="0 0 62 70" aria-hidden="true">${CUP[k]}</svg>`;
// 五杯那一題：散著放，不能看排列就知道幾杯
function Spread({ n, z }) { const r = rng(z), S = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i, r()]).sort((a, b) => a[1] - b[1]).slice(0, n).map(x => x[0]); return html`<svg class="rxs" viewBox="0 0 280 150" aria-hidden="true">${S.map(i => html`<g key=${i} transform=${`translate(${8 + i % 4 * 68 + r() * 12} ${6 + (i > 3) * 72 + r() * 8}) scale(.88)`}>${CUP.beer}</g>`)}</svg>`; }
const Card = ({ c, s }) => html`<div class=${"rxc" + (s ? " s" : "")}>${c.d ? (c.cups || c.d).map((k, i) => html`<${Cup} key=${i} k=${k}/>`) : c.s ? html`<${Spread} n=${c.s} z=${c.z || 1}/>` : html`<b class=${"n" + Math.min(5, [...c.t].length)} style=${`color:${TINT[c.c ?? (c.t.includes("＋") ? 3 : 0)]}`}>${c.t}</b>`}</div>`;
const Head = ({ g }) => html`<div class="rxh"><small>${g.i+1===ROUNDS?"最後一回合":`第 ${g.i + 1} 回合，共 ${ROUNDS} 回合`}</small><b>${RULES[g.k].t}</b></div>`;
function Tot({c}) {
  const {g,me}=c, ids=Object.keys(g.rv).filter(i=>g.rv[i]>0 && g.rv[i]<HITW).sort((a,b)=>g.rv[a]-g.rv[b]);
  const own=g.rv[me], rank=ids.findIndex(i=>g.rv[i]===own)+1, n=g.add[me];
  const line=(label,id)=>html`<p><span>${label}</span><b>${c.names(ids.filter(i=>g.rv[i]===g.rv[id]))}</b><strong>${g.rv[id]} 毫秒</strong></p>`;
  const solo=c.local && g.t!==g.ids[g.ids.length-1];
  return html`<div class="rxTicket" role="status">
    <small>第 ${g.i+1} 題　共 ${ROUNDS} 題</small>
    <h2>${own==null?"本題揭曉":own===HITW?"我漏拍":own<0?"手麻了":solo?own+" 毫秒":"我第 "+rank+" 名"}</h2>
    ${!solo && html`${ids.length?line("最快",ids[0]):"沒人拍對"}${ids.length>1 && line("最慢",ids[ids.length-1])}
      ${n!=null && html`<footer>${n>0?"+":""}${n} 分　累計 ${g.pt[me]} 分</footer>`}`}
    ${solo && "等大家拍完再排名"}
  </div>`;
}
export function react(c) {
  const {g,me}=c, wait=g.ph==="wait", go=g.ph==="hit", ck=g.r+":"+(g.step||0);
  const t0=useRef(0), rr=useRef(""), [hit,set]=useState(null);
  const until=Math.max(g.lock?.[me]||0,hit?.lock||0), now=()=>c.sess.now?.() || Date.now();
  useLayoutEffect(()=>{
    if (!until) return;
    const id=setTimeout(()=>set(h=>({...h})),Math.max(0,until-now()));
    return ()=>clearTimeout(id);
  },[until]);
  useEffect(()=>{
    if ((wait || go) && g.card) { sfx("card"); buzz(8); }
    if (g.ph==="res") sfx(g.add[me]>0?"ding":g.add[me]<0?"bad":"tick");
  },[ck,g.ph]);
  if (g.card && rr.current!==ck+go) { rr.current=ck+go; t0.current=performance.now(); }
  if(c.over) return html`<div class="slab snb rx res"><${Tot} c=${c}/><${Finish} c=${c}/></div>`;
  if (g.ph==="end") {
    const tie=g.top?.some(([i,n],j)=>j && n===g.top[j-1][1]);
    return html`<${Gap}/><${Pan}><${Res} c=${c}/>
      ${(tie || g.top?.length>5) && html`<p class="rxNote">${g.top.length>5?g.top.length+" 人排名，滑動看完整成績。":""}${tie?"同分比總反應時間，漏拍計 "+HITW+" 毫秒。":""}</p>`}
      ${g.top?.length>0 && html`<${Awards} c=${c} kind="react" badges=${{}} rows=${g.top.map(([id,n])=>({id,n}))} v=${r=>(g.idle?.[r.id]?"未出手 · ":tie && g.ms?.[r.id]!=null?g.ms[r.id]+" 毫秒 · ":"")+r.n+" 分"}/>`}
      <${Next} c=${c}/><//>`;
  }
  if (!g.k) return html`<${Gap}/>`;
  if (g.ph==="handoff") return html`<div class="slab snb rx rule"><h2>${c.raw(g.t)} 上場</h2><button class="b" onClick=${()=>c.act("serve")}>開始</button></div>`;
  const see=!g.ids.includes(me) || c.sess.screen || c.S?.bench?.includes(me);
  if (g.ph==="res") return html`<div class="slab snb rx res rxGame"><${Tot} c=${c}/>${!see && !c.local && html`<${Risk} c=${c}/>`}</div>`;
  const time=g.v[me] ?? (hit?.key===ck?hit.time:null), locked=until>now();
  const tap=e=>{
    e.preventDefault();
    if (see || !g.card || time!=null || until>now()) return;
    const spent=Math.round(performance.now()-t0.current);
    const ms=go?Math.max(100,Math.min(HITW,spent)):-2-(g.step||0)*1e5-spent;
    set(go?{key:ck,time:ms}:{lock:now()+LOCK});
    if (ms<HITW) { sfx(go?"clink":"bad"); buzz(go?40:[60,40,60]); }
    c.act("slap",ms);
  };
  const others=g.ids.filter(i=>i!==me || see).map(id=>({id,name:c.nm(id),hit:id in g.v}));
  const team=c.S?.cup?.name[c.S.side?.[me]], pts=(g.pt[me]||0)-(g.card?g.fault?.[me]||0:0)*OOPS;
  return html`<button class="slab snb rx rxGame" onPointerDown=${tap} aria-label="拍">
    <div class="rxInfo"><${Head} g=${g}/><span>${!see && team && html`<small>${team}</small>`}${see?"觀戰":"我 "+pts+" 分"}</span></div>
    <div class="rxBoard"><${Snatch} mine=${see?null:{id:me,name:"我",hit:time!=null || locked}} others=${others}/>
      ${g.card && html`<${Card} c=${g.card}/>`}
    </div>
    ${!see && !c.local && html`<${Risk} c=${c}/>`}
    <strong class="rxCue" aria-live="polite">${see?"觀戰中":locked?"拍錯扣二，稍等":!g.card?"準備":time===HITW?"漏拍":time!=null?time+" 毫秒":"一樣就拍任一處"}</strong>
  </button>`;
}
