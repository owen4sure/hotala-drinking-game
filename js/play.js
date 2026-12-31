import { raceScore, raceTime } from "./race3.js";
// 每款遊戲的操作面板。3D 道具的對應動作在最下面的 SCENE。
import { clearSprites, canvasLoop, tableHidden } from "./fx.js";
import { replayLine, botVerdict, places, noLoss, teamScores, reason, verdictTitle, tieWord } from "./seen.js";
import { h, html, useState, useEffect, useLayoutEffect, useRef } from "../vendor/preact.js";
import { countSeconds, finalRows, miniText, runText, runScore, tieBy, GAMES, has, bidOk, minBid, ANTE, sibala } from "../shared/games.js";
import { threeCup, teamName, teamMode, regroup, optionAllowed, WAIT } from "../shared/engine.js";

import { FIGHTERS, FK, MAPS, GMAPS } from "../shared/arena.js";
import { mineToSet } from "./law.js";
import { sfx, pauseBand, buzz } from "./audio.js";
import { INKS, Keep } from "./keep.js";
import { clearInk, paint, one, usePen, Tools } from "./ink.js";
import { titles, finishLine } from "../shared/award.js";
import { draft, draftKey, saveDraft } from "./net.js";
import { Breath, TableArt } from "./art.js";
import { chain, cipher, stroke } from "./word.js";
import { spy } from "./spyview.js";
import { react } from "./reactview.js";
import { bomb } from "./bombview.js";
import { king } from "./kingview.js";
import { shrimp } from "./shrimpview.js";
import { mine } from "./mineview.js";
import { far } from "./far.js";
import { sneak } from "./sneakview.js";
import { Haunt } from "./hauntview.js"; import { Raid } from "./raidview.js";
import { useLeft, Pic, Dark } from "./word.js";
import { Words } from "./quipview.js";
import { Gossip } from "./gossipview.js";
import { Soup } from "./soupview.js";
import { drawCardFace } from "./flat.js";
import { sheep } from "./sheepview.js";
import { SignGame } from "./signview.js";
import { BrowGame } from "./browview.js";
import { likely, never, minor } from "./voteview.js";
import { know, wave, deep } from "./talkview.js";
// 動作遊戲的程式很大，選款時在背景載。瀏覽器會記住失敗的下載，重抓沒用就得重整：
// 只在人已經等在遊戲門口、網路也通了才重整（桌號在網址上，會自己坐回去），不會打斷正在打名字的人
let AR = null, wait, need = 0; const get = () => import("./arcade.js").then(m => { try { sessionStorage.removeItem("ht.view"); } catch {} return AR = m; });
export const views = () => wait ??= get().catch(async () => { for (;;) { await new Promise(r => setTimeout(r, 1500)); try { return await get(); } catch {} if (!need || !await fetch("js/arcade.js").then(r => r.ok, () => 0)) continue; try { const n = +sessionStorage.getItem("ht.view") || 0; if (n < 6) { sessionStorage.setItem("ht.view", n + 1); location.reload(); await new Promise(() => {}); } } catch {} } });
export function clearViews() { if (AR) AR.clearArt(); else clearSprites(); clearInk(); }
const useViews = () => {
  const [, s] = useState(0), ready = AR;
  useEffect(() => {
    if (ready) return;
    let active = true;
    need++;
    views().then(() => { if (active) s(1); });
    return () => { active = false; need--; };
  }, [ready]);
  return ready;
};
const Arcade = p => useViews() ? html`<${AR.Arcade} ...${p}/>` : html`<div class="arc"><div class="tp1">遊戲載入中</div></div>`;

// 中文斷行：一個詞不拆成兩行
// 靜態樣板會保留上局父節點，斷詞與舞台元素逐次建立。
const SEG = (() => { try { return new Intl.Segmenter("zh-Hant", { granularity: "word" }); } catch { return null; } })(), zc = new Map();
export const Zh = t => { if (!SEG || typeof t !== "string" || t.length < 5) return t; let r = zc.get(t); if (!r) { const w = []; let open = ""; for (const { segment: s } of SEG.segment(t)) { if (/^[「『（《〈]$/.test(s)) open += s; else if (w.length && !open && (/^[^\p{L}\p{N}]+$/u.test(s) || /^[的了嗎呢吧啊過著得們個]$/.test(s))) w[w.length - 1] += s; else { w.push(open + s); open = ""; } } if (open) w.push(open); r = w; if (zc.size > 300) zc.clear(); zc.set(t, r); } return html`<span class="zh">${r.map((s, i) => i ? [h("wbr", null), s] : s)}</span>`; };

const RED = "#d5261c", PIP = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }, K = "一二三四五六七八九十".split("");
export const SIPS = n => (+n === 2 ? "兩" : K[n - 1] || n) + "口";
const dieFace = f => html`<rect x="1.500" y="4" width="57" height="55" rx="14" fill="#cdbb94"/><rect x="1.500" y="1" width="57" height="54" rx="14" fill="#fffaf0" stroke="#dfcda5" stroke-width="1"/>${PIP[f].map(i => html`<circle cx=${15 + i % 3 * 15} cy=${13 + (i / 3 | 0) * 15} r=${f === 1 ? 9 : 5.4} fill=${f === 1 || f === 4 ? RED : "#241009"}/>`)}`;
export const Die = ({ f, c = "" }) => html`<svg class=${"die " + c} viewBox="0 0 60 60" role="img" aria-label=${f + "點"}>${dieFace(f)}</svg>`;
const shortScreen = () => innerWidth >= 640 && innerHeight <= 500;
// 答案揭曉後才掛上雙欄，外層不一定會重畫。
function SplitResult({ body, scores }) {
  useLayoutEffect(() => {
    const root = document.getElementById("app");
    root.classList.add("split");
    return () => root.classList.remove("split");
  }, []);
  return html`<div class="pan splitResult"><div class="verdict" tabindex="0" role="region" aria-label="本局結果">${body}</div><div class="standings" tabindex="0" role="region" aria-label="本局成績">${scores}</div></div>`;
}
const groupAward = kind => ["tug", "shout", "raid", "haunt"].includes(kind);
const awardTitles = ({ c, kind, rows }) => groupAward(kind) ? {} : titles(kind, rows || c.g.tab);
export const Pan = ({ children, bare, c, pick, kind = "" }) => {
  // 矮螢幕讓名次獨立捲動，保留原本的準備流程
  if (Array.isArray(children) && shortScreen()) {
    const detail = kind === "answers";
    if (detail) children = children.flat();
    const next = children.find(v => v?.type === Next);
    const list = next && children.find(v => v?.type === Awards || v?.type === Board || (detail && ["frow", "fbr"].includes(v?.props?.class?.split(" ")[0])) || (v?.type === "ul" && v.props.class === "li"));
    if (list && next.props.c.g.ph === "end" && !next.props.c.sess.screen) {
      const body = children.filter(v => v !== list);
      let scores = list;
      if (list.type === Awards) {
        const { c } = list.props, badges = awardTitles(list.props);
        const id = !c.g.story && !c.g.void && Object.keys(badges).find(i=>!c.g.lose?.includes(i));
        if (id) {
          const [title, fact] = badges[id];
          body.splice(body.indexOf(next), 0, html`<p class="tableStar"><b>${c.nm(id)} · ${title}</b>${fact}</p>`);
          delete badges[id];
        }
        scores = html`<${Awards} ...${list.props} badges=${badges}/>`;
      }
      return html`<${SplitResult} body=${body} scores=${scores}/>`;
    }
  }
  return html`<div class=${"pan" + (kind ? " " + kind : "") + (bare ? " bare" : "") + (c ? " c" : "") + (pick ? " fighterPick" : "")}>${children}</div>`;
};
// 平面桌面只用玩家已收到的局面。動畫隨道具卸載。
export function Seats({c}) {
  const {g}=c,[id,pick]=useState(null), ids=g.ids||[], chosen=ids.includes(id)?id:null;
  const status=i=>i in g.v?"已完成":c.S.game==="timer"?"默數中":"選擇中";
  return html`<div class="seatWatch"><p role="status" data-focus=${chosen}>${chosen?c.raw(chosen)+" · "+status(chosen):ids.filter(i=>i in g.v).length+" / "+ids.length+" 人完成"}</p>
    <div>${ids.map(i=>html`<button class=${i in g.v?"done":""} key=${i} aria-label=${c.raw(i)+" "+status(i)} aria-pressed=${i===chosen} onClick=${()=>pick(i)}><img src=${c.pic(c.P(i)?.av)} alt=""/><span>${c.nm(i)}</span></button>`)}</div></div>`;
}
const pipText=n=>n>100?"四顆 "+(n-100):n+" 點";
function TumblingDie({f}) {
  const side=f===1 || f===6?2:1;
  return html`<span class="rollingDie" role="img" aria-label=${f+"點"}><span aria-hidden="true">
    ${[f,side,7-f,7-side].map(v=>html`<${Die} f=${v}/>`)}
  </span></span>`;
}
function DishDice({d,small,rolling}) {
  const Face=rolling?TumblingDie:Die;
  const n=sibala(d)[0], pair=n>100?0:Math.min(...d.filter((v,i)=>i!==d.indexOf(v)));
  const count=d.filter(v=>v!==pair);
  return html`<div class=${small?"miniDice":"dishDice porcelain"}>
    ${pair>0 && html`<div class="setAside"><${Face} f=${pair}/><${Face} f=${pair}/></div>`}
    ${count.map((f,i)=>html`${i===1 && pair>0 && !small && html`<b>＋</b>`}<${Face} f=${f}/>`)}
  </div>`;
}
function Bowls({c}) {
  const {g,me}=c, end=g.ph==="end", left=useLeft(c), ids=g.ids;
  const low=g.bottom||g.lose||[], scores=end?
    g.points || Object.fromEntries(Object.entries(g.c||{}).map(([id,d])=>[id,sibala(d)[0]])):
    g.stopped||{};
  const waiting=ids.length-Object.keys(scores).length;
  const personal=!c.sess.screen && !c.local && ids.includes(me);
  const hero=end && !personal ? low[0]||ids[0] : me;
  const d=g.c?.[hero], n=d && sibala(d)[0], count=g.tries?.[hero]||0;
  const active=!end && d && !(me in g.v) && !c.sess.screen;
  const rollKey=hero+"/"+count+"/"+g.r;
  const [landed,set]=useState("");
  useEffect(()=>{
    if(!d || end) return;
    sfx("dice");
    const t=setTimeout(()=>{set(rollKey);sfx("settle");},matchMedia("(prefers-reduced-motion: reduce)").matches?0:380);
    return ()=>clearTimeout(t);
  },[rollKey,end]);
  const rolling=!end && landed!==rollKey;
  const rows=ids.filter(i=>i!==hero || !d);
  const others=rows.map(i=>scores[i]).filter(Number.isFinite);
  const floor=Math.min(...others), top=Math.max(...others,n||0);
  const gap=n-floor;
  const note=!others.length?"":gap===0?"跟最低同點":n>100||floor>100?gap>0?"高過最低":"目前最低":
    gap>0?"比最低多 "+gap+" 點":"落後 "+(-gap)+" 點";
  const title=end ? !low.length?"全桌同點":low.includes(hero)?"點數最低":n===top?"點數最高":"安全" :
    active?"還能再擲 "+(2-count)+" 次 · "+left+" 秒":"已收手";
  return html`<section class=${"banquet diceGame"+(n>100?" lucky":"")}>
    ${d ? html`<div class=${end?"diceFocus finalDish":"diceFocus"} key=${rollKey}>
      <strong>${end && !personal?c.raw(hero)+" · ":""}${title}</strong>
      <${DishDice} d=${d} rolling=${rolling}/>
      <div class="diceSum">${g.previous?.[hero]===n && !end?"又是 ":""}${pipText(n)}
        ${note && html`<small>${note}</small>`}</div>
      ${!end && n<=12 && html`<div class="diceScale">${Array.from({length:10},(_,i)=>html`<b class=${i+3===n?"at":""}>${i+3}</b>`)}</div>`}
    </div>` : html`<strong>已收手 ${Object.keys(scores).length} / ${ids.length} 人</strong>`}
    <div class=${ids.length===2?"tableList tablePair":"tableList"}>${rows.map(i=>html`<div key=${i} class=${low.includes(i)?"loss":scores[i]===top && others.length?"goldDish":""}>
      <span>${c.raw(i)}</span>
      <b>${g.idle?.includes(i) || scores[i]===null?"沒選":scores[i]?(low.includes(i)?"最低 ":"")+pipText(scores[i]):"考慮中"}</b>
    </div>`)}</div>
    ${active && html`<div class="row"><button class="b" disabled=${rolling} onClick=${()=>c.act("keep",count)}>留著</button>
      <button class="b pap" disabled=${rolling} onClick=${()=>c.act("again",count)}>再擲</button></div>`}
    ${!active && !end && d && html`<strong>${waiting?"等 "+waiting+" 人收手":"全桌已收手"}</strong>`}
    ${end && c.settled && html`<div class="dishResult"><${Res} c=${c} h=${low.length?null:"平手，沒人喝"}/><${Next} c=${c} t="再擲一輪"/></div>`}
  </section>`;
}
function CupTable({ c, face }) {
  const { g, me } = c, b = g.bid, others = g.ids.filter(i => i !== me);
  const speaker = b ? b[2] : g.t;
  return html`<div class="cupTable">
    <div class="tableCall"><img alt="" src=${c.pose(speaker, "act")}/><b>${c.nm(speaker)}<strong>${b ? b[0] + " 個" + K[b[1]-1] + "！" : g.base + " 個起喊"}</strong></b></div>
    <div class=${others.length > 5 ? "closedCups many" : "closedCups"}>${others.map(i => html`<span key=${i} class=${g.t === i ? "calling" : ""}><i/>${c.nm(i)}</span>`)}</div>
    ${g.d[me] && !c.sess?.screen && html`<${MyDice} key=${me+":"+g.k} dice=${g.d[me]} face=${face || b?.[1]}/>`}
  </div>`;
}
function MyDice({dice,face}) {
  const [held,set]=useState(false), finger=useRef(null);
  useLayoutEffect(()=>{
    const hide=()=>{finger.current=null;set(false);};
    const up=e=>{if(e.pointerId===finger.current) hide();};
    const away=()=>{if(document.hidden) hide();};
    window.addEventListener("pointerup",up,true);
    window.addEventListener("pointercancel",up,true);
    window.addEventListener("blur",hide);
    document.addEventListener("visibilitychange",away);
    return ()=>{
      window.removeEventListener("pointerup",up,true);
      window.removeEventListener("pointercancel",up,true);
      window.removeEventListener("blur",hide);
      document.removeEventListener("visibilitychange",away);
    };
  },[]);
  const press=e=>{
    if(finger.current!==null) return;
    finger.current=e.pointerId;
    set(true);
  };
  const count=f=>dice.filter(x=>x===1 || x===f).length;
  const f=face || [2,3,4,5,6].sort((a,b)=>count(b)-count(a))[0];
  return html`<div class="handDice">
    <button class="myCup" onContextMenu=${e=>e.preventDefault()} onPointerDown=${press} onKeyDown=${e=>{if(e.key===" "||e.key==="Enter") set(true);}} onKeyUp=${()=>set(false)} onBlur=${()=>{if(finger.current===null)set(false);}}>按住看骰子</button>
    ${held ? html`<div><span class="dice">${dice.map(x=>html`<${Die} f=${x} c=${x===1||x===f?"hit":""}/>`)}</span>
      你有${count(f)===2?"兩":K[count(f)-1]||"零"}個${K[f-1]}（含一）</div>` : html`<span>一點萬用，放開就藏</span>`}
  </div>`;
}
function OpenCups({c}) {
  const {g}=c, b=g.bid, show=b && !g.timeout && !g.void, counting=show && !c.settled;
  // 數完留半秒多看清楚誰喝，再換結算單。
  const step=900/(g.ids.length+(g.n || 0));
  let tick=0;
  const times=[];
  const rows=g.ids.map(id=>{
    const at=350+step*tick++;
    return html`<div class="cupRow" key=${id}><b>${c.nm(id)}</b>
      <div class="cupHand">${g.d[id]?.map(x=>{
        const hit=show && (x===1 || x===b[1]);
        const delay=hit?350+step*tick++:at;
        if (hit) times.push(delay);
        return html`<span style=${"--at:"+delay+"ms"} class=${hit?"lit":show?"miss":""}><${Die} f=${x}/></span>`;
      })}
      ${counting && html`<em style=${"--at:"+at+"ms"}/>`}</div>
    </div>`;
  });
  return html`<${Pan} kind=${"bidResult"+(counting?" opening":"")}>
    <div class="cupVerdict">
      ${counting ? html`<h2>${c.nm(g.by)} 抓！</h2>` : html`<div class="cupLoser">${g.loser && html`<img alt="" src=${c.pose(g.loser,"blue")}/>`}
        <${Res} c=${c} p=${g.timeout?"十五秒沒出手":show?g.loser===g.by?"抓錯了！":"牛皮吹破了！":""}/></div>`}
      ${show && html`<div class="cupSum">${c.nm(b[2])} 喊 ${b[0]} 個${K[b[1]-1]} · ${counting?html`共 <strong class="cupCount">0${times.map((t,i)=>html`<i style=${"--at:"+t+"ms"}>${i+1}</i>`)}</strong> 個`:c.nm(g.by)+"抓，開出 "+g.n+" 個"}</div>`}
      ${counting && g.loser && html`<h2 style="animation:cupNumber .01s 1330ms both">${g.loser===g.by?"夠了":"不夠"}，${c.nm(g.loser)}喝！</h2>`}
    </div>
    <div class=${"cupGrid"+(g.ids.length>4?" full":"")}>${rows}</div>
    ${c.settled && html`<${Next} c=${{...c,owe:null}}/>`}
  <//>`;
}
function Spinner({ c }) {
  const { g } = c, ids = c.ids.includes(g.t) || !g.t ? c.ids : [...c.ids,g.t], spinning = g.ph === "spin";
  const angle=i=>i*360/Math.max(1,ids.length), rad=angle(Math.max(0,ids.indexOf(g.t||g.from)))*Math.PI/180;
  const a=Math.atan2(132*Math.sin(rad),140*Math.cos(rad))*180/Math.PI;
  const from=angle(Math.max(0,ids.indexOf(g.from)))*Math.PI/180;
  const start=Math.atan2(132*Math.sin(from),140*Math.cos(from))*180/Math.PI;
  return html`<svg key=${g.r} viewBox="0 0 360 338">
    <circle cx="180" cy="169" r="146" fill="#741710" stroke="#e6ac4c" stroke-width="4"/>
    <circle cx="180" cy="169" r="115" fill="#9d2016" stroke="#df862e" stroke-width="2" stroke-dasharray="4 6"/>
    ${ids.map((id,i) => {
      const t = angle(i)*Math.PI/180, name = [...c.raw(id)], mid=Math.ceil(name.length/2);
      const lines=name.length>4?[name.slice(0,mid), name.slice(mid)]:[name];
      return html`<g transform=${`translate(${180+132*Math.sin(t)} ${169-140*Math.cos(t)})`}>
        <rect x="-34" y="-17" width="68" height="34" rx="10" fill="#ffefd0"/>
        ${id === g.t && html`<rect class=${spinning ? "feltHit" : ""} x="-34" y="-17" width="68" height="34" rx="10" fill="#ffca21"/>`}
        ${lines.map((line,j)=>html`<text y=${lines.length===1?6:j?13:-2} font-size=${lines.length>1?14:line.length>3?16:19}
          ...${line.length>3?{textLength:60,lengthAdjust:"spacingAndGlyphs"}:{}} fill="#401705">${line.join("")}</text>`)}</g>`;
    })}
    <g transform="translate(180 169) scale(.88)"><g class=${spinning ? "feltSpin" : ""} style=${`--start:${start}deg;transform:rotate(${a+(spinning ? g.turns*360 : 0)}deg)`}>
      <path d="M0-116l12 17h-24Z" fill="#ffcf32"/>
      <path d="M-11-88h22l2 44Q14-35 26-28Q33-23 33-8V72Q33 86 20 86H-20Q-33 86-33 72V-8Q-33-23-26-28Q-14-35-13-44Z" fill="#124c39" stroke="#102e22" stroke-width="3"/>
      <path d="M-6-76v34Q-6-34-19-24Q-25-17-25-8v76" fill="none" stroke="#6da975" stroke-width="5" stroke-linecap="round"/>
      <rect x="-15" y="-91" width="30" height="10" rx="3" fill="#ffbc35"/>
      <rect x="-33" y="-2" width="66" height="64" fill="#fdf0ba"/>
      <circle cy="30" r="26" fill="#c12014"/><text y="43" font-size="37" fill="#fff6d7">乾</text>
    </g></g></svg>`;
}
function Fuse({ c }) {
  const { g } = c, end = g.ph === "end";
  return html`<svg viewBox="0 0 360 246" key=${end ? "end" : g.t}>
    <ellipse cx="180" cy="201" rx="91" ry="13" fill="#300c08"/>
    ${end ? html`<g class="feltBurst"><path d="M181 8l23 61 76-34-32 64 71 17-73 24 39 51-88-26-19 39-29-43-83 26 39-52-72-20 83-23-29-60 67 37Z" fill="#ffc42b"/><text x="178" y="138" fill="#ae1713" font-size="66">爆！</text></g>` : html`<g class="feltPass">
      <path d="M180 72Q172 21 204 30T248 21" stroke="#f8b44c" fill="none" stroke-width="8"/>
      ${g.ph==="run" && html`<path class="feltSpark" d="M248 0l5 13 15-6-9 15 11 11-17-2-7 14-4-17-15 1 12-10-7-14 13 8Z" fill="#ffda36"/>`}
      <rect x="158" y="50" width="44" height="30" rx="6" fill="#463637"/>
      <circle cx="180" cy="131" r="70" fill="#241c22"/><circle cx="173" cy="122" r="60" fill="#443839"/>
      <path d="M132 110Q140 88 160 83" fill="none" stroke="#907471" stroke-width="10" stroke-linecap="round"/>
      <circle cx="180" cy="135" r="42" fill="#bf2416" stroke="#e4ab4e" stroke-width="3"/>
      <text x="180" y="152" font-size="47" fill="#fff5c9">危</text></g>`}
    </svg>`;
}
function PaperCard({ value, shot }) {
  const cv = useRef();
  useEffect(() => {
    if (value == null) return;
    const x = cv.current.getContext("2d");
    x.save(); x.scale(.5, .5); drawCardFace(x, value); x.restore();
  }, [value]);
  return html`<div class=${shot ? "feltCard shooting" : "feltCard"}>
    ${value != null && html`<canvas ref=${cv} width="256" height="358" key=${value} role="img" aria-label=${"黑桃 紅心 方塊 梅花".split(" ")[value/13|0]+ "A 2 3 4 5 6 7 8 9 10 J Q K".split(" ")[value%13]}/>`}
  </div>`;
}
function Flat({ c }) {
  const { g, me, S } = c;
  switch (S.game) {
    case "bottle": return html`<${Spinner} c=${c}/>`;
    case "bomb": return html`<${Fuse} c=${c}/>`;


    case "gate": return html`<div class="feltGate">${[g.a,g.c,g.b].map((v,i)=>html`<${PaperCard} value=${v} shot=${i===1 && g.ph==="flip"}/>`)}</div>`;
  }
}
// 骰子聲和停頓：只有聲音，不畫東西
function TableSpace({ c }) {
  const { g, S, me } = c, flat = document.documentElement.classList.contains("no3d");
  const spin = S.game === "bottle" && g.ph === "ready" && !g.hand && me === g.from && !c.sess.screen;
  let label, delay = 0, key = g.r;

  if (S.game==="bottle" && g.ph==="spin") { label = "指到 "+c.nm(g.t); delay = 2.2; }
  if (S.game==="bomb" && g.ph==="end" && !flat && g.lose?.length) label = c.nm(g.lose[0])+" 中招！";
  return html`<div class=${"gap felt "+S.game} data-stage>
    ${flat && html`<div class=${S.game==="bottle"&&g.ph==="end"?"feltArt sixBottleArt":"feltArt"}><${Flat} c=${c}/></div>`}
    ${label && html`<strong class="feltCall" key=${key} style=${`animation-delay:${delay}s`}>${label}</strong>`}
    ${spin && html`<button class="spinGlass" aria-label="轉動酒瓶" onPointerDown=${e=>{
      if(!e.isPrimary||e.button!==0) return;
      e.preventDefault();
      if(flat) e.currentTarget.parentNode.querySelector(".feltArt svg>g:last-child>g")?.classList.add("nudge");
      else c.stage.nudgeBottle();
      c.act("spin");
    }} onClick=${e=>{if(!e.detail)c.act("spin");}}/>`}
  </div>`;
}

export function Gap({ c, scene }) {
  if (c) return html`<${TableSpace} c=${c}/>`;
  if (!scene || scene.sess.screen || !document.documentElement.classList.contains("no3d")) return h("div", { class:"gap", "data-stage":true });
  return html`<div class="gap stall" data-stage><${TableArt} game=${scene.S.game} phase=${scene.g.ph}/></div>`;
}
export const Q = ({ t, children, s, col, k }) => html`<div class=${"q" + (s || String(children).length > 34 ? " s" : "")} key=${k} style=${col ? "--ql:" + col : ""}>${t && html`<small>${t}</small>`}${[].concat(children).every(x => typeof x === "string") ? Zh([].concat(children).join("")) : children}</div>`;
export const Dots = ({ children }) => html`<div class="wait" role="status"><i><u/></i>${children}</div>`;
// 匿名回合只報進度，絕不從座位推回身分。
const waitTips = { fib: "先別說你寫了什麼", letter: "猜猜誰會故意學你的口頭禪？", far: "先別報數字，你跟隔壁誰猜得高？", wave: "先別報位置，等大家轉好指針", chain: "交齊就翻本子", cipher: "先保密，等大家寫完" };
function Pending({ c, ids }) {
  const hint = c.S.game==="chain" && c.g.i+1<c.g.n?"下一棒換人接力":waitTips[c.S.game];
  if (!hint || !ids.length || !["write", "draw", "guess"].includes(c.g.ph) || c.local || c.sess.screen || !(c.me in c.g.v) || ids.some(i => !c.P(i))) return null;
  return html`<div class="pending" role="status"><p>${ids.length===1?"只等":"還在等"}<b>${ids.map(c.raw).join("、")}</b></p><small>${hint}</small></div>`;
}
export const Wait = ({ c }) => {
  const n = c.g.need || [], waiting = n.filter(i => !(i in c.g.v));
  if(c.S.game==="fib"&&c.g.waiting) return html`<p class="fibWait" role="status">${c.g.waiting.length?"只等"+c.g.waiting.map(c.raw).join("、"):"收票中"}</p>`;
  const anonymous = ["likely","never"].includes(c.S.game) || ["letter","quip","fib","sign"].includes(c.S.game) && !["write","make"].includes(c.g.ph) || !n.every(i => c.P(i));
  return html`<div class="mt voteWait">
    ${!anonymous && waiting.length>0 && !(waitTips[c.S.game] && ["write","draw","guess"].includes(c.g.ph) && c.me in c.g.v) && html`<div class="pickFaces waitingFaces"><b>${waiting.length===1?"只等":"還在等"}</b>${waiting.map(i => html`<span key=${i}><img alt="" src=${c.pic(c.P(i).av)}/>${c.raw(i)}</span>`)}</div>`}
    <${Dots}>${n.length-waiting.length} / ${n.length} 人完成<//>
    ${!anonymous && waiting.length>0 && html`<${Pending} c=${c} ids=${waiting}/>`}</div>`;
};
export const People = ({ c, ids, on, sel }) => html`<div class=${"pk mt players" + (ids.length === 2 || ids.length === 4 ? " two" : "")}>${ids.map(i => html`<button class="o" key=${i} aria-pressed=${sel === i} onClick=${() => { sfx("tap"); on(i); }}><img class="cup" src=${c.pic(c.P(i)?.av)} alt=""/><span class="playerName">${c.raw(i)}</span></button>`)}</div>`;
// 三隊結算：大字是這一戰的成績，小字是加分後的總分
const TrioPt = ({ c }) => { const { cup: C } = c.S, { avg, sc, cup: p, void: off } = c.g, now = teamScores(c.S.game,c.g);
  return html`<div class="gsc trioResult">${C.name.map((t, i) => html`<span class=${"t" + i}>${t}<b>${!now.length || off ? "未計分" : now[i]}</b>${avg ? "平均" : "這戰"} · 總分 ${C.pt[i]}</span>`)}</div><p class="c">${off ? "這戰不加分" : p?.p ? C.name[p.w] + "拿兩分" : "並列第一，不加分"}</p>`; };
const CupPt = ({ c }) => { const C = c.S.cup, p = c.g.cup;
  return html`<div class="cpt mt" role="status"><b class="t0"><strong>${C.pt[0]}</strong>${C.name[0]}</b><span>${c.g.void ? "這局不算" : p?.p ? `${C.name[p.w]} +${p.p}` : "平手，沒有得分"}</span><b class="t1"><strong>${C.pt[1]}</strong>${C.name[1]}</b></div>`; };
// 觀戰：看別人的即時分數
function Watch({ c }) {
  const g = c.final || c.g, fmt = GAMES[c.S.game].fmt, [pos, set] = useState({}), L = c.S.only || g.ids || []; useEffect(() => { const off = c.sess.on("pos", m => set(p => ({ ...p, [m.p]: m.d }))), h = c.sess.mode === "solo" ? setInterval(() => c.sess.send({ t: "pos", d: [0] }), 300) : 0; return () => { off(); clearInterval(h); }; }, []);
  const d = GAMES[c.S.game], count = g.ph === "count", timer = c.S.game === "timer";
  const [left, setLeft] = useState(3);
  useEffect(() => {
    if (!count) return;
    const tick = () => setLeft(countSeconds(c.S.game,g,c.sess.now()) || "開打");
    tick();
    const h = setInterval(tick, 200);
    return () => clearInterval(h);
  }, [count, g.since, g.countEnd]);
  const done = L.filter(i => i in g.v).length;
  const beans=c.S.game==="catch", rush=c.S.game==="rush";
  const rushTeam=rush && g.A && !c.S.only;
  const points=id=>g.v[id]??pos[id]?.[0]??0;
  const order=L.slice(0,12).sort((a,b)=>points(b)-points(a) || (rush?(g.times?.[a]??33000)-(g.times?.[b]??33000):0));
  return html`<${Gap}/><${Pan} c>
    <h2 class="watchTitle">${timer ? "觀戰 · 心裡讀秒" : count ? `準備開賽　${left}` : rush ? "手忙腳亂　全桌進度" : d.n + (d.unit ? "　" + d.unit : "")}</h2>
    <p>${count ? ["roach","order","bang"].includes(c.S.game)?d.how[0]:d.d : `${done} / ${L.length} 人完成`}</p>
    <div class=${"vs2 mt"+(beans||rush?" miniScores":"")}>${order.map(i => html`<div key=${i}><img src=${c.pic(c.P(i)?.av)} alt=""/><b>${rushTeam && teamName(c.S,g.B.includes(i)?1:0)+" "}${c.nm(i)}</b>
      ${beans && Number.isFinite(pos[i]?.[3]) && html`<i class="podDish" style=${"left:"+Math.min(90,Math.max(10,pos[i][3]/3.6))+"%"}></i>`}
      ${!count && html`<strong>${timer ? i in g.v ? "完成" : "未完成" : i in g.v && d.score ? fmt?fmt(g.v[i]):g.v[i] : i in pos ? fmt ? fmt(points(i)) : points(i) : i in g.v ? "完成" : "準備中"}</strong>`}
      ${rush && !count && html`<small>${g.times?.[i]!=null?(g.times[i]/1000).toFixed(3)+" 秒":Number.isInteger(pos[i]?.[3])?"第 "+(pos[i][3]+1)+" 關":""}</small>`}
    </div>`)}</div><//>`;
}
// 下一局：每個人都要按，全到齊才開始。畫面會說還差誰；一直沒人按，房主可以先開
const early = c => c.g.ph === "end" && c.locked;
function StartDelay({ c }) {
  const [, tick] = useState(0);
  const ms = (c.g.since + WAIT) - c.sess.now();
  useEffect(() => {
    if (ms <= 0) return;
    const timer = setTimeout(() => tick(n => n + 1), (ms % 1000 || 1000) + 10);
    return () => clearTimeout(timer);
  }, [ms]);
  const seconds = Math.max(1, Math.ceil(ms / 1000));
  return html`<small class="waitTip" aria-live="off">未到齊可在 ${seconds} 秒後先開</small>`;
}
export const unready = (S,g) => S.players.filter(p => p.on && !p.bot && !p.off && !g.rdy?.[p.id]);
const suggestHere=c=>!c.boss && !c.sess.screen && !c.S.plan && !c.S.cup && ["sneak","king","bottle"].includes(c.S.game);
export function ResultDock({ c, t }) {
  const { S, g, sess } = c, end = g.ph === "end", vote = end && sess.mode === "room";
  const [, up] = useState(0), left = g.since + WAIT - sess.now();
  useEffect(() => {
    if (!vote || !c.boss || left <= 0) return;
    const h = setTimeout(() => up(x => x + 1), left + 10);
    return () => clearTimeout(h);
  }, [g.r, c.boss, vote, left > 0]);
  const hold=S.game==="seat" && c.locked ? Math.max(0,c.openAt-sess.now()) : 0;
  useEffect(()=>{
    if (hold>1000) {
      const h=setTimeout(()=>up(x=>x+1),hold-990);
      return ()=>clearTimeout(h);
    }
  },[hold>1000]);
  const wordGame=["spy","draw","stroke"].includes(S.game);
  const heldOnField=end && !g.early && !g.forfeit && !g.lastHere && !S.cup && !S.plan && !g.party &&
    (S.game==="slide" && !!g.starts && sess.now()>=g.since+2000 || S.game==="tug" && (g.avg || g.rows?.length && g.taps) || S.game==="gate" && g.rd===3 && g.c!=null);
  const pause=(wordGame || S.game==="splash") && c.locked && c.openAt>sess.now()?Math.ceil((c.openAt-sess.now())/1000):0;
  useEffect(()=>{
    if (pause<2) return;
    const timer=setTimeout(()=>up(x=>x+1),c.openAt-sess.now()-999);
    return ()=>clearTimeout(timer);
  },[pause,g.r]);
  if (hold) return html`<div class="resultDock"><span class="seatWait" role="status">${Math.ceil(hold/1000)} 秒後可繼續</span></div>`;
  const miss = unready(S,g);
  const teams=S.game==="gun" ? S.opt.gun!==2 && optionAllowed(S,"gun",S.opt.gun || 0) : teamMode(S,S.game);
  const waiting = end && g.rdy?.[c.me], force = vote && waiting && c.boss && left <= 0 && miss.length;
  const next = S.cup ? S.cup.pt.some(n => n >= S.cup.to) ? "看頒獎" : "下一戰" :
    S.plan && S.plan.done + 1 >= S.plan.p[S.plan.i][1] ? "吃下一道" : t || "再一局";
  const law=end && !S.cup && !sess.screen && S.law;
  return html`<div class=${end ? "resultDock"+(law?" withRule":"") : "readyDock linkDock"}>
    ${law && html`<button class="lk ruleLink" onClick=${()=>c.sheet("law")}>${law.ph==="on"?"今晚規矩":mineToSet(c)?"定規矩":"等定規矩"}</button>`}
    ${!S.cup && !S.plan && c.boss && html`<button class="b pap sm" disabled=${c.locked && !heldOnField} onClick=${() => { sfx("card"); if(wordGame || S.game==="tug" || S.game==="gate"){sess.menuChoice=null;sess.menuTop=0;} c.act("menu"); }}>換別款</button>`}
    ${end && suggestHere(c) && html`<button class="b pap sm" onClick=${()=>c.sheet("sug")}>建議別款</button>`}
    ${end && regroup(S) && (c.boss || teamMode(S,S.game)==="pick") && html`<button class="lk regroup" disabled=${c.locked && c.over && !heldOnField} onClick=${()=>c.sheet("regroup",g.r)}>${teams?"換隊":"改成分隊"}</button>`}
    ${force ? html`<button class="b" onClick=${() => c.sheet("early", g.r)}>先開下一局</button>`
      : waiting ? html`<${Dots}><span class="readyStatus">${!vote?"已準備":miss.length ? html`<span class="stillWaiting">${miss.length===1?"只等":"等"}${miss.map(p=>p.name).join("、")}</span>` : c.locked?"全桌已準備":"等斷線的人回來"}
        ${vote && c.boss && miss.length > 0 && left > 0 && html`<${StartDelay} c=${c}/>`}</span><//>`
      : html`<button class="b" disabled=${c.locked && !heldOnField} onClick=${() => { sfx("ok"); c.act("next",heldOnField && c.locked?(vote?"ready":"skip"):undefined); }}>${c.locked && !heldOnField ? pause?pause+" 秒後再玩":"先看成績" : end && !S.cup && !S.plan ? "再一局" : next}</button>`}
  </div>`;
}
// 房主換遊戲，其他人只能建議
const Sug = ({ c }) => { const n = {}; Object.values(c.S.wish || {}).filter(has).forEach(k => n[k] = (n[k] || 0) + 1); const L = Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 3), my = c.S.wish?.[c.me];
  if (c.S.cup || c.S.plan || c.sess.screen || c.sess.fan) return null;
  return c.boss ? L.length > 0 && html`<div class="sug mt"><small>朋友推薦</small>${L.map(k => html`<button key=${k} disabled=${early(c)} onClick=${() => { if (early(c)) return; sfx("card"); c.act("lob", k); }}>${GAMES[k].n}<b>${n[k]} 人</b></button>`)}</div>` : html`<button class="b pap sm mt" onClick=${() => { sfx("tap"); c.sheet("sug"); }}>${has(my) ? `已建議「${GAMES[my].n}」，要改嗎` : "建議別款給房主"}</button>`; };
export const Next = ({ c, t = "再一局" }) => {
  const { S, g } = c;
  if (g.ph !== "end") {
    if (S.game === "deep" && S.plan && S.plan.done + 1 >= S.plan.p[S.plan.i][1]) return null;
    return html`<${ResultDock} c=${c} t=${t}/><${Sug} c=${c}/>`;
  }
  return html`${S.cup && !threeCup(S) && html`<${CupPt} c=${c}/>`}
    ${g.story && !(S.game==="sneak" && g.story.includes("連贏")) && !g.story.includes("又對上了") && !["bowl","gate","shrimp","timer"].includes(S.game) && html`<p class="nightLine">${g.story}</p>`}
    ${!suggestHere(c)&&!c.sess.screen&&html`<${Sug} c=${c}/>`}
    ${!S.plan && !S.cup && c.boss && !regroup(S) && g.A && teamMode(S, S.game) === "pick" && html`<button class="lk" disabled=${c.locked} onClick=${() => c.act("lob", S.game)}>重新分隊</button>`}`;
};
// 結算：誰喝、為什麼
function side(g,i) {
  if (g.A?.includes(i)) return 0;
  if (g.B?.includes(i)) return 1;
  return g.nt || !g.order && (g.sc?.length===3 || g.avg?.length===3) ? g.tms?.[i] ?? -1 : -1;
}
const byLoss = (g,id) => (a,b)=>Number(!!g.lose?.includes(id(b)))-Number(!!g.lose?.includes(id(a)));
// 只取本機已收到的公開成績。沒有個人成績的玩法只標記本局結果。
function roundScores({ S, g }) {
  const k=S.game, d=GAMES[k];
  if (g.early || g.void && !g.scoreTie) return [];
  if (d.score || k==="react") return (g.top || []).map(([id,n])=>[id,
    g.noJump?.[id] ? "沒起跳" : g.idle?.[id] ? "未出手" :
    k==="run" ? runScore(g,id,n) : miniText(k,g,{id,n})]);
  if (k==="liar" && g.bid && !g.timeout && !g.void && g.by)
    return [[g.bid[2],"喊 "+g.bid[0]+" 個"+K[g.bid[1]-1]],[g.by,"抓，開出 "+g.n+" 個"]];
  if (k==="timer") return (g.fin || []).map(([id,n])=>{
    const row=g.tab?.find(r=>r[0]===id);
    const prefix=!row?"差 ":row[1]<(row[3]||g.goal)?"早 ":"晚 ";
    return [id,n===9999?"沒及時按停":!n?"正中":prefix+(n/100).toFixed(2)+" 秒"];
  });
  if (k==="brow") return [...new Set((g.log||[]).map(r=>r.t))].map(id=>{
    const rows=g.log.filter(r=>r.t===id);
    return [id,rows.some(r=>r.left)?"離席":rows.every(r=>r.miss)?"沒開始":rows.reduce((sum,r)=>sum+r.n,0)+" 題"];
  }).sort(byLoss(g,r=>r[0]));
  if (k==="fib"&&g.numeric) return g.tab.map(r=>[r.id,r.n<0?"漏交":(r.total??r.n)+" 分，填 "+(g.hit[r.id]?g.a:g.box.find(b=>b[1].includes(r.id))?.[0])]);
  if(k==="shout" && g.tab) return Object.entries(g.tab).sort((a,b)=>a[1][1]-b[1][1]).map(([id,[n,l]])=>[id,n+" 道，漏 "+l]);
  if (k==="tug" && g.taps) {
    // 輪流比時同分的人排好先後，並寫出連點下數。
    const row=id=>g.rows?.find(r=>r[0]===id) || [], rank=id=>(row(id)[2]||0)*100-(row(id)[3]||0);
    const list=Object.entries(g.taps).sort((a,b)=>b[1]-a[1] || rank(b[0])-rank(a[0]));
    return list.map(([id,v])=>[id,v+" 分力"+(row(id)[2]!=null && list.some(q=>q[0]!==id && q[1]===v)?" · 連點 "+row(id)[2]+" 下":"")]);
  }
  if (k==="far" && g.cards) return g.ids.map(id=>{
    const a=g.cards[id][1], n=g.no[id];
    return [id,n==null?"沒答":"差 "+(100*Math.abs(n-a)/a).toFixed(2)+"%"];
  });
  if (k==="minor" && g.q) return (g.order || Object.keys(g.v)).map(i=>[i,g.q[g.v[i]]]);
  if (k==="know" && g.t && g.ids) return g.ids.map(id=>[id,id===g.t?"主角":g.miss?.includes(id)?"沒猜":g.allWrong || (g.bottom || g.lose).includes(id)?"猜錯":"猜中"]);
  // 真人的口數寫在右邊那格，電腦的另外標明。
  if (k==="nine" && g.sum) return nineOrder(g).map(id=>[id,g.sum[id] && !g.lose?.includes(id)?"電腦代喝 "+g.sum[id]+" 口":""]);
  const values = {bowl:g.points,gate:g.pt,likely:g.totals,far:g.no}[k];
  if (values) return Object.entries(values).sort((a,b)=>k==="far" ? Math.abs(a[1]-g.a)-Math.abs(b[1]-g.a) : b[1]-a[1])
    .map(([id,v])=>[id,k==="far"?"猜 "+v:v+({bowl:" 點",likely:" 票"}[k] || " 分")]);
  if (Array.isArray(g.rows?.[0])) return g.rows.map(([id,n])=>[id,k==="chain" && n<0?"沒寫":n+({mine:" 次",chain:" 票"}[k] || " 分")]);
  if (!Array.isArray(g.tab)) return [];
  const unit = {sign:" 票",quip:" 票",letter:"%",snake:" 節"}[k] || " 分";
  const tab=k==="splash" ? g.tab.slice().sort((a,b)=>+!!a.idle-+!!b.idle || b.k-a.k) : g.tab;
  return tab.map(r=>{
    let v;
    if (r.n<0 && ["letter","fib","quip","sign"].includes(k)) v="棄權";
    else if (r.idle || g.inactive?.includes(r.id)) v="未出手";
    else if (k==="splash") v=r.k+" 分";
    else if (k==="brawl") v=r.cap+" 瓶蓋 · "+r.ko+" 擊倒";
    else if (k==="gun") v="放倒 "+r.k+" 次 · 倒下 "+r.d+" 次";
    else if (k==="sumo" && r.pt!=null) v=r.pt+" 分 · 落桌 "+r.misses+" 次";
    else if (k==="seat") v=r.rd===99?(g.A?"守住勝局":"最後坐到"):"第 "+r.rd+" 輪淘汰";
    else if (k==="tag" || k==="floor") v=(k==="tag"?"被炸 ":"踩空 ")+(r.misses ?? r.falls)+" 次";
    else if (k==="race2") v=r.time?raceTime(r.time,g.tab)+" 秒":g.lap?Math.floor(r.s/g.lap*1000)%1000/10+"%":"未到站";
    else if (k==="raid") v=r.n==null?"傷害 "+r.d:"出力 "+r.n;
    else if (k==="haunt") v=r.dead?"被抓":"離鬼 "+r.n+" 格";
    else v=(r.score ?? r.pt ?? r.n ?? r.k)+unit;
    return [r.id,v];
  });
}

// 九疊牌：喝最多的排最前面。
const nineOrder = g => g.ids.slice().sort((a,b)=>g.sum[b]-g.sum[a]);
function nineTitle(c) {
  const {g}=c, high=Math.max(0,...Object.values(g.sum)), top=g.ids.filter(i=>g.sum[i]===high);
  if (!high) return "這局沒人喝";
  return (top.length>2?top.length+" 人都":top.map(c.raw).join("、"))+"喝最多，"+(top.length>1?"各 ":"")+high+" 口";
}
function NinePiles({c}) {
  const {g,me}=c, left=useLeft(c), [draft,setDraft]=useState({r:0,list:[],sent:0});
  const ranks="A 2 3 4 5 6 7 8 9 10 J Q K".split(" "), word={up:"大",down:"小"};
  const end=g.ph==="end", pick=g.ph==="pick", last=g.ph==="flip"?g.last:null;
  const mine=pick && g.t===me && !c.sess.screen;
  // 自己的手指最準，不等伺服器回傳；重新連線才拿桌上那份。
  const own=draft.r===g.r?draft:{r:g.r,list:g.sel || [],sent:0};
  const list=mine?own.list:pick?g.sel || []:last?g.q:[];
  const ask=mine ? list.find(z=>!z[1]) || (list.length===1 ? list[0] : null) : null;
  const ready=list.length>0 && list.every(z=>z[1]), top=i=>g.piles[i].c[g.piles[i].c.length-1];
  useEffect(()=>{
    if (!draft.sent) return;
    // 線路漏掉這一手時，兩秒後按鈕會回來。
    const h=setTimeout(()=>setDraft(d=>({...d,sent:0})),2000);
    return ()=>clearTimeout(h);
  },[draft.sent]);
  const go=next=>{ setDraft({r:g.r,list:next,sent:own.sent+1}); sfx("card"); c.act("flip",next); };
  const save=next=>{ setDraft({r:g.r,list:next,sent:0}); sfx("tap"); c.act("sel",next); };
  const tap=i=>{ if (!own.sent) save(list.some(z=>z[0]===i)?list.filter(z=>z[0]!==i):[...list,[i,null]]); };
  const guess=v=>{
    if (!ask || own.sent) return;
    const next=list.map(z=>z===ask?[z[0],v]:z);
    // 只選一疊，點大小就直接翻。
    if (next.length===1) go(next); else save(next);
  };
  const who=c.raw(g.t), dry=c.P(g.t)?.dry?"飲料":"";
  const say=last ? last.ok ? "翻到 "+ranks[last.card%13]+"，猜對了" :
      last.sip ? c.raw(last.p)+"喝 "+last.sip+" 口"+dry : "翻到 "+ranks[last.card%13]+"，這疊收掉" :
    !mine ? list.length ? who+"選了 "+list.length+" 疊" : "等"+who+"選牌" :
    own.sent ? "翻牌中" : !list.length ? "點一疊，猜下一張大或小" :
    ready && list.length>1 ? "猜好 "+list.length+" 疊了，翻牌吧" : "下一張比 "+ranks[top(ask[0])%13]+" 大還是小？";
  const note=last ? last.auto ? "時間到，自動選一疊" : last.ok ? "這疊變 "+(last.n+1)+" 張" :
      "翻到 "+ranks[last.card%13]+"，猜"+word[last.dir]+"猜錯" : "猜錯就喝那疊的張數";
  return html`<section class=${"banquet nineGame"+(end?" nineEnd":last?last.ok?" nineHit":" nineMiss":"")}>
    ${end?html`<div class="dishResult"><div class="c" role="status"><h2>${nineTitle(c)}</h2><p>猜錯那疊有幾張，就喝幾口</p></div><${Next} c=${c} t="再翻一局"/></div>`:
    html`<div class="nineHead"><b class=${[...who].length>5 && !mine?"long":""}>${mine?"輪到你":"輪到 "+who}</b><span>公牌 ${g.left} 張</span>${pick && g.endAt>0 && html`<em class=${left<=3?"late":""}>${left} 秒</em>`}</div>`}
    <div class="nineGrid">${g.piles.map((z,i)=>{
      const shown=last?.i===i, dead=z.out>0 && !shown, at=list.find(q=>q[0]===i), mark=shown?last.dir:at?.[1];
      const n=shown && !last.ok?last.n:z.c.length;
      return html`<button key=${i} disabled=${!mine || dead} aria-pressed=${!!at}
        aria-label=${dead?"第 "+(i+1)+" 疊收掉了":"第 "+(i+1)+" 疊，"+ranks[top(i)%13]+"，"+n+" 張"}
        class=${"ninePile"+(dead?" dead":"")+(at?" chosen":"")+(ask && ask[0]===i?" asking":"")+(shown?last.ok?" hit":" miss":"")} onClick=${()=>tap(i)}>
        <${PaperCard} key=${dead?"back":top(i)} value=${dead?null:top(i)}/>
        <span>${dead?html`<small>收掉</small>`:html`<strong>${n}</strong><small>張</small>${(at || shown) && html`<em>${word[mark] || "？"}</em>`}`}</span>
      </button>`;
    })}</div>
    ${!end && html`<strong class="nineSay" role="status">${say}</strong>`}
    ${!end && (mine ? html`<div class="row">
      ${["up","down"].map(v=>html`<button key=${v} class="b pap" disabled=${!ask || own.sent>0} onClick=${()=>guess(v)}>${word[v]}</button>`)}
      ${(list.length>1 || ready) && html`<button key="go" class="b" disabled=${!ready || own.sent>0} onClick=${()=>go(list)}>翻牌</button>`}</div>` :
      html`<div class="nineNote">${note}</div>`)}
    <div class=${g.ids.length===2?"tableList tablePair":"tableList"}>${(end?nineOrder(g):g.ids).map(i=>html`<div key=${i} class=${end?g.sum[i]?"loss":"":i===g.t?"yourSeat":""}>
      <span>${c.raw(i)}</span><b>${g.sum[i]} 口</b></div>`)}</div>
  </section>`;
}

function wholeSide(g,ids){
  return [g.A,g.B].some(team=>team?.length===ids.length&&team.every(id=>ids.includes(id)));
}
export function RoundSummary({c,more}) {
  const {g,S,me}=c, k=S.game;
  const due=new Set(g.void?[]:[...(g.lose || []),...(g.nap || [])]);
  const sip=S.sip?.why!=="壞了規矩" && S.sip?.who.some(id=>due.has(id)) ? S.sip : null;
  const rows=roundScores(c), scored=rows.length>0;
  const listed=new Set(rows.map(r=>r[0]));
  for (const id of scored || !due.size ? due : [...c.ids,...due]) if (!listed.has(id)) {
    listed.add(id);
    rows.push([id,""]);
  }
  const team=!g.coop && !(k==="tug" && g.rows) && (g.A || k==="gun" && g.nt), sides=new Set([...due].map(id=>side(g,id)));
  const oneTeam=team && sides.size===1 && !sides.has(-1) &&
    (k==="brow"?wholeSide(g,[...due]):c.ids.every(id=>!sides.has(side(g,id)) || due.has(id)));
  const who=oneTeam ? teamName(S,[...sides][0]) : k==="brow" && g.coop && g.ids?.every(id=>due.has(id)) ? "全桌" : due.size===1 ? c.nm([...due][0]) : due.size+" 人";
  const longName=due.size===1 && [...who].length>6;
  const amount=id=>g.ns?.[id] ?? sip?.ns?.[id] ?? (sip?.who.includes(id)?sip.n:1);
  const counts=new Set([...due].map(amount));
  let title=due.size ? who+(counts.size>1?"分別喝":(due.size>1?"各":"")+"喝"+SIPS([...counts][0])) :
    k==="likely" && c.local ? "最多人指的喝一口" : noLoss(c,g);
  if (k==="nine" && g.sum && !g.void) title=nineTitle(c);
  let why = sip?.why || g.why || "";
  if (g.scoreTie) why="成績全部一樣";
  else if (due.size) {
    if (k==="tray" && g.A?.length && g.top?.length && g.B?.length) {
      const scores=new Map(g.top);
      const cups=ids=>ids.reduce((n,id)=>n+Math.floor(scores.get(id)/10000),0)/ids.length;
      why=cups(g.A)===cups(g.B)?"平均剩杯相同，比撐多久":"平均剩杯較少";
    }
    else if (k==="run" && !g.A && g.top?.length>1 && g.top[g.top.length-1][1]===g.top[g.top.length-2][1]) why=tieWord(tieBy(k,g,g.top[g.top.length-1][0],g.top[g.top.length-2][0])) || "同距離，比摔倒次數";
    else if (k==="far" && !g.cards && g.a!=null) why="答案 "+g.a+g.u+"，"+why;
    else if (k==="liar" && g.bid && !g.timeout) why+="，喊 "+g.bid[0]+" 顆，實際 "+g.n+" 顆";
    else if (g.sums) why=Number.isInteger(g.front)?"名次合計相同，沒搶到第一":"整隊名次合計較大";
    if (!why) why=GAMES[k].how[2];
  } else if (!g.botLast) {
    if (k==="raid" && !g.hp) why="打倒魔王";
    else if (k==="deep") why=g.recap?"聊了 "+g.recap.total+" 題":"聊到打烊";
    else if (k==="bottle") why="轉了 "+g.count+" 次，局中另計";
    else if (k==="king" && g.timeoutKing) why="時間到";
    else if (g.win==="tie" && k==="spy") why="參與未過半";
    else if (g.coop) why="全桌猜對 "+g.pt[0]+" 題";
    else if (!g.teamTie) why=why || (g.A && g.winner!=null ? teamName(S,g.winner)+"獲勝" : "本局免喝");
  }
  const pts=team && k!=="seat" && !g.void && teamScores(k,g);
  const meal=["never","minor","likely","know","far","raid","haunt","deep"].includes(k) && !g.early && !g.forfeit;
  if (meal && due.size) rows.sort((a,b)=>Number(due.has(b[0]))-Number(due.has(a[0])));
  const gap=k==="brawl" && pts?.length===2 && g.sc && !g.forfeit && !g.inactive?.length ?
    Math.abs(g.sc[0]-g.sc[1]) : null;
  why=reason(c,g,why);
  if(GAMES[k].f==="arcade" && k!=="timer" && !g.early && (!g.void || g.scoreTie)) {
    if(due.size<=2 && [...counts].every(n=>n===1)) title=verdictTitle(c,g);
  }
  if (k==="floor" && team && (due.size || g.botLast) && !g.teamTie && !g.void &&
      !g.forfeit && !g.idleLoss && !g.inactive?.length && !g.ex?.length && !g.departed?.length &&
      !g.early && !g.nap?.length && [...counts].every(n=>n===1)) {
    why="輸的整隊各喝一口"+(g.botLast ? "，電腦代喝，你安全" : "");
  }
  if (k==="tug" && team && g.avg && g.winner!=null && !g.void && !g.early &&
      !g.idleLoss && !g.forfeit && !g.quit && !g.departed?.length && !g.ex?.length &&
      !g.nap?.length && [...counts].every(n=>n===1)) {
    const lost=teamName(S,1-g.winner);
    title=teamName(S,g.winner)+"勝";
    why=(g.edge ? tieWord(g.edge.by)+"，" : "")+(g.botLast ? lost+"全是電腦，電腦代喝" : lost+"每人一口"+(g.bottom?.some(id=>c.P(id)?.bot)?"，電腦代喝自己的份":""));
    rows.sort(([a],[b])=>Number(side(g,b)===g.winner)-Number(side(g,a)===g.winner));
  }
  if (k==="gate" && g.rd===3 && g.pt && !g.early && !g.void && !g.idleLoss && !g.forfeit && !g.nap?.length && !g.ex?.length && !g.departed?.length) {
    const low=Math.min(...Object.values(g.pt));
    why=g.scoreTie?"三輪同分，免喝":"三輪最低 "+(low<0?"−"+-low:low)+" 分"+(g.botLast?"，電腦代喝":g.bottom?.length>1?"，並列一起喝":"");
  }
  let fact="";
  if (k==="liar" && g.d) fact=encore(c);
  if (k==="gun" && !g.void && !g.forfeit) {
    const last=g.tab?.find(r=>r.lastVictim);
    if(last) fact=(g.nt?"勝隊最後一分":"最後得分")+"　"+c.nm(last.id)+" 放倒 "+c.nm(last.lastVictim);
  }
  if (meal) {
    if (k==="know" && g.q && g.t in g.v) fact=c.nm(g.t)+"選「"+g.q[g.v[g.t]+1]+"」";
    if (k==="never" && g.cn!=null) fact=(g.answered ?? Object.keys(g.v).length)+" 人作答，"+g.cn+" 人做過";
    if (k==="minor" && g.q) fact=g.q.map((x,i)=>html`<span>${x} <b>${Object.values(g.v).filter(v=>v===i).length} 票</b></span>`);
    if (k==="likely" && g.totals) fact="最高 "+Math.max(...Object.values(g.totals))+" 票";
    if (k==="far" && !g.cards && g.a!=null) fact="答案 "+g.a.toLocaleString("en-US")+(g.u || "");
    if (k==="raid" && g.hp!=null) fact=g.hp?"魔王剩 "+g.hp+" 滴血":"第 "+g.n+" 回合擊倒";
    if (k==="haunt" && g.ev) fact="第 "+g.n+" 題 · "+g.o[g.ok];
    if (k==="deep" && g.q) fact=g.q.replace("【全場】","");
    if (k==="never" && why.startsWith(g.cn+" 人做過，")) why=why.slice(why.indexOf("，")+1);
    if (k==="far" && why.startsWith("答案 ")) why=why.slice(why.indexOf("，")+1);
  }
  if (g.nap?.length) why+="，逾時沒選也喝";
  if (g.ex?.length && due.size) why+="，中途加入或斷線的不罰";
  else if (g.departed?.length && !g.forfeit) why+="，有人中途離席";
  return html`<section class="roundBill">
    <header><div role="status"><h2 class=${longName?"longName":""}>${title}</h2><p>${why}</p></div>
      ${more && html`<button onClick=${more}>本局回顧</button>`}</header>
    ${fact && html`<div class="mealFact">${fact}</div>`}
    ${pts?.length>0 && html`<div class="billTeams">${gap!=null ? gap ? "差 "+gap+" 蓋" : "同蓋免喝" : g.sums?(Number.isInteger(g.front)?teamName(S,g.front)+"先到":"差 "+Math.abs(g.sums[0]-g.sums[1])+" 名"):g.avg?"隊平均":"合計"}
      ${pts.map((v,i)=>html`<b class=${"t"+i}>${teamName(S,i)} ${v}</b>`)}</div>`}
    ${rows.length ? html`<${BillRows} c=${c} rows=${rows} due=${due} amount=${amount} team=${team}/>` :
      html`<div class="billArt" aria-hidden="true"></div>`}
  </section>`;
}
// 輸的人裡有電腦，直接寫電腦代喝，整隊誰喝才對得上。
function lastMark(c,g,id,team) {
  if ((c.P(id)?.bot || g.cpu?.[id]) && !g.void && !g.cancelled && !g.teamTie) return "電腦代喝";
  return team?"輸隊":"墊底";
}
function BillRows({c,rows,due,amount,team}) {
  const ref=useRef(), [left,set]=useState(0);
  const faces=["floor","sumo","tag","seat"].includes(c.S.game) || rows.length<=5 || rows.every(([id])=>[...c.raw(id)].length<=5);
  useLayoutEffect(()=>{
    const el=ref.current;
    const update=()=>{
      const bottom=el.getBoundingClientRect().bottom+1;
      set(Array.from(el.children).filter(x=>x.getBoundingClientRect().bottom>bottom).length);
    };
    // 超出時露出半列提醒還能滑。
    const fit=()=>{
      el.style.gridAutoRows="";
      const over=el.scrollHeight>el.clientHeight+1;
      el.classList.toggle("overflow",over);
      if (over) {
        const high=Math.max(...Array.from(el.children,x=>x.offsetHeight));
        const lines=Math.max(.5,Math.floor(el.clientHeight/high-.5)+.5);
        el.style.gridAutoRows=el.clientHeight/lines+"px";
      }
      update();
    };
    const ro=new ResizeObserver(fit);
    // 等外層切換成結算寬度，再由首次尺寸通知排榜。
    ro.observe(el);
    el.addEventListener("scroll",update,{passive:true});
    return ()=>{ro.disconnect();el.removeEventListener("scroll",update);};
  },[rows.length]);
  const ranked=!(team && c.S.game==="tug") && GAMES[c.S.game].f==="arcade" && c.S.game!=="timer" && rows.some(r=>r[1]!=="");
  const ranks=ranked?places(c.S.game,c.g,rows.map(r=>r[0])):[];
  return html`${rows.length===2 && html`<div class="billArt duelArt" aria-hidden="true"></div>`}<div class=${"billList"+(rows.length>5?" full":"")+(["splash","slide","run"].includes(c.S.game)?" matchList":"")} ref=${ref}>
    ${rows.map(([id,value],index)=>{
      const mine=!c.local && c.me===id, loss=due.has(id), t=team ? side(c.g,id) : -1;
      return html`<div key=${id} class=${(mine?"self ":"")+(loss?"due":"")} data-team=${t>=0?t:null}>
        ${t>=0 && html`<i class=${"t"+t} aria-label=${teamName(c.S,t)}></i>`}
        ${ranked && html`<small class="placeNo">第${ranks[index]}名</small>`}
        ${faces && html`<img src=${c.pic(c.P(id)?.av)} alt=""/>`}
        <b>${mine?"你 · ":""}${c.raw(id)}${(ranked || c.S.game==="tug" && !loss) && c.g.bottom?.includes(id) && html`<small class="bottomName">${lastMark(c,c.g,id,t>=0)}</small>`}</b><span>${value}</span>
        ${loss ? html`<strong>${c.P(id)?.dry?"飲料":"喝"}${SIPS(amount(id))}</strong>` : mine ? html`<small class="safeSelf">免喝</small>` : !value && html`<span>免喝</span>`}
      </div>`;
    })}
  </div><small class="billRest">${left>0 && "還有 "+left+" 人"}</small>`;
}
// 國王與偷喝仍逐人列原因，先告訴本人這局怎麼喝。
export function drinkTitle(c,ids){
  if (!ids.length) return "這局沒人喝";
  const one=ids.length===1, mine=!c.local && !c.sess.screen && c.g.ids?.includes(c.me);
  const who=one ? c.nm(ids[0]) : ids.length+" 人各";
  const amount=one && c.P(ids[0])?.dry ? "喝一口飲料" : "喝一口";
  const note=!mine ? "" : !ids.includes(c.me) ? "，你免喝" : one ? "" : c.P(c.me)?.dry ? "，你喝飲料" : "，含你";
  return who+amount+note;
}
export function penalty(c,id,reason) {
  return c.raw(id)+"，"+reason+"，喝一口"+(c.P(id)?.dry?"飲料":"");
}
export function Drinkers({c}) {
  const {S,g}=c;
  if (S.game==="timer" && !g.early) return null;
  if (S.game==="draw" && g.scores?.length && !g.early && !g.forfeit && !S.cup && !c.sess.screen) return null;
  if(!g.early&&!g.forfeit&&!S.cup&&["chain","gossip","letter","sign"].includes(S.game)) return null;
  const ids=[...new Set([...(g.lose||[]),...(g.nap||[])])];
  if (!ids.length || g.void) return null;
  if(["king","sneak","bottle"].includes(S.game)) return null;
  const groups=[...new Set(ids.map(id=>side(g,id)))].sort();
  return html`<div class=${ids.length>1?"drinkFirst multiple":"drinkFirst"}>${groups.map(i=>{
    const list=ids.filter(id=>side(g,id)===i);
    return html`<div class=${"dueGroup t"+i}>
      <b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16l-2 17H6zM5 10h14"/></svg>${S.game==="bottle"?"已喝":"喝"}${i>=0?" · "+teamName(S,i):""}</b>
      <span>${list.map(id=>html`<strong><img alt="" src=${c.pic(c.P(id)?.av)}/>${c.nm(id)}${c.P(id)?.dry?"（飲料）":""}</strong>`)}</span>
    </div>`;
  })}</div>`;
}
// 很多人一起喝就不一個一個念
const crowd = (c, lose) => lose.length > 3 && c.ids.every(i => lose.includes(i)) ? "全桌" : c.names(lose);
const each = (c, ns) => { const L = Object.entries(ns).sort((a, b) => b[1] - a[1]), m = new Map(); L.forEach(([i, n]) => m.set(n, [...(m.get(n) || []), i])); return [...m].map(([n, w]) => `${c.names(w)}喝${SIPS(n)}`).join("，"); };
function matchingDice(g, id) {
  return (g.d[id] || []).filter(x => x === g.bid[1] || g.wild && x === 1).length;
}

function encore(c) {
  const { g, raw } = c;
  if (g.void) return "";
  switch (c.S.game) {
    case "liar": {
      if (g.timeout || !g.bid || !g.by) return "";
      const [need, , bidder] = g.bid, own = matchingDice(g, bidder), hand = matchingDice(g, g.by);
      if (g.n < need) return own ? `${raw(bidder)}自己有 ${own} 顆，全桌還差 ${need - g.n} 顆。` : `${raw(bidder)}自己半顆都沒有，還敢喊 ${need} 個！`;
      if (g.n - hand < need) return `${raw(g.by)}自己就有 ${hand} 顆，剛好幫對方湊足！`;
      return `不算${raw(g.by)}的骰子，也有 ${g.n - hand} 顆，照樣抓錯！`;
    }

  }
}
export function Moment({ c }) {
  const line = encore(c) || replayLine(c);
  return line ? html`<p class="moment">${line}</p>` : null;
}
const Free = c => html`${!!c.g.lose?.length && botVerdict(c,c.g) && html`<p>${botVerdict(c,c.g)}</p>`}<${Moment} c=${c}/>${c.g.nap?.length ? html`<p>${c.names(c.g.nap)}${c.S.game === "far" ? "沒填，各喝一口。" : "發呆沒選，也喝一口。"}</p>` : null}${c.g.ex?.length ? html`<p>${c.names(c.g.ex)}中途才來或斷線了，這局不罰。</p>` : null}`;
// 只用結算已公開的成績，舊桌缺欄位就沿用原說明。
function recapLine(c, lose) {
  const { g, S } = c;
  if (g.A && g.sc?.length===2 && !S.only && !g.forfeit && !g.inactive?.length) {
    const gap=Math.abs(g.sc[0]-g.sc[1]);
    if (S.game==="run" && gap) return teamName(S,g.sc[0]<g.sc[1]?0:1)+"落後 "+gap+" 公尺。";
    if (gap && ["tank","brawl","gun","sumo","dodge","splash"].includes(S.game))
      return "相差 "+gap+(S.game==="brawl"?" 瓶蓋":" 分")+"。";
  }
  if(S.game==="rush" && lose?.length===1 && g.top?.length>1 && g.times) {
    const last=g.top[g.top.length-1], prev=g.top[g.top.length-2];
    const ms=g.times[last[0]]-g.times[prev[0]];
    if(last[1]===prev[1] && ms>0 && last[0]===lose[0]) return "同分，慢了 "+(ms/1000).toFixed(3)+" 秒。";
  }
  if (g.A || lose?.length !== 1) return "";
  if (g.top?.length>1 && GAMES[S.game].score && S.game!=="tray") {
    const bottom=g.top[g.top.length-1], gap=g.top[g.top.length-2][1]-bottom[1];
    if (gap>0 && bottom[0]===lose[0] && !g.idle?.[lose[0]] && !g.noJump?.[lose[0]])
      return "差 "+gap+" "+GAMES[S.game].unit+" 追上前一名。";
  }
  if (!Array.isArray(g.tab)) return "";
  const r = g.tab.find(q => q.id === lose[0]);
  if (!r) return "";
  const who = c.nm(r.id);
  if (!g.inactive?.length && !r.idle && g.tab.length>1 && g.tab[g.tab.length-1]===r) {
    const prev=g.tab[g.tab.length-2];
    const value=b=>S.game==="brawl"?b.cap:S.game==="gun"?b.k:b.score ?? b.pt ?? b.n;
    const diff=value(prev)-value(r);
    if (diff>0 && ["brawl","gun","tank","slide","sumo","splash","dodge"].includes(S.game))
      return "差 "+diff+(S.game==="brawl"?" 瓶蓋":" 分")+" 追上前一名。";
  }
  switch (S.game) {
    case "race2": {
      const prev = g.tab[g.tab.length - 2];
      if (!prev?.time || !r.time) break;
      const gap = r.time - prev.time;
      if (gap > 0) return `${who}比前一單晚 ${gap.toFixed(gap<.01?4:2)} 秒。`;
    }
  }
  return "";
}
function sipReason(k,g,id){
  if(g.departed?.includes(id)) return "離席";
  if(k==="gossip"){
    if(g.miss?.includes(id)) return "沒交";
    const e=g.log.find(x=>x.x===id);
    if(e?.lost===id) return e.guess?"猜錯":"沒猜";
    return "被認出";
  }
  if(k==="letter"){
    if(g.missing?.includes(id)) return "沒寫信";
    if(g.log.some(e=>e.caught&&e.authors.includes(id))) return "被認出";
  }
  if(k==="sign"&&g.tab.some(z=>z.id===id&&z.n<0)) return "沒掛牌";
  if(k==="chain"&&g.blank?.includes(id)) return "交白卷";
  return "被點名";
}
export const Res = ({ c, h, p, lose = c.g.lose, n = 1 }) => {
  const { g, S } = c;
  if(S.mode!=="solo" && !S.cup && !g.void && !g.forfeit && ["gossip","letter","sign","chain"].includes(S.game)){
    return html`<section class="mySlip tableSips" role="status">
      <strong>${g.lose.length?"各喝一口":"這局免喝"}${g.lose.some(i=>c.P(i)?.dry)?" · 不喝酒的喝飲料":""}</strong>
      <div>${g.lose.map(i=>html`<span class=${i===c.me?"mine":""}>${(c.raw||c.nm)(i)} <b>${sipReason(S.game,g,i)}</b></span>`)}</div>
    </section>`;
  }
  if(g.idleLoss && lose?.length && !g.void) return html`<div class="c" role="status"><h2>${crowd(c,lose)}${lose.length>1?"各":""}喝一口</h2><p>${reason(c,g)}${S.cup?"，這戰不加分":""}</p>${threeCup(S)?html`<${TrioPt} c=${c}/>`:Free(c)}</div>`;
  if (c.sess?.screen && !S.cup && !g.void && !g.early && !g.forfeit && !g.ex?.length && !g.departed?.length && !g.nap?.length) {
    if (S.game==="tug" && g.avg && g.winner!=null && !g.quit && !g.rows) {
      const w=g.winner, l=1-w;
      return html`<div class="c" role="status"><h2>${teamName(S,w)}勝</h2>
        <p>隊平均 ${g.avg[w]} 比 ${g.avg[l]}，${g.edge ? tieWord(g.edge.by)+"，" : ""}${teamName(S,l)}${g.botLast?"全是電腦，電腦代喝":"每人一口"}</p></div>`;
    }
    if (S.game==="gate" && g.botLast && g.pt)
      return html`<div class="c" role="status"><h2>電腦代喝</h2><p>三輪最低 ${Math.min(...Object.values(g.pt))} 分</p></div>`;
  }
  const bots=botVerdict(c,g);
  if (bots && !lose?.length) {
    return html`<div class="c" role="status"><h2>${bots}</h2><p>${reason(c,g)}</p>${threeCup(S) ? html`<${TrioPt} c=${c}/>` : Free(c)}</div>`;
  }
  if (threeCup(S)) {
    const title = g.void ? "缺隊，這戰不算，沒人喝" : lose?.length ? teamName(S, g.tms[lose[0]]) + "墊底，每人喝一口" : "並列墊底，沒人喝";
    return html`<div class="c" role="status"><h2 class=${lose?.length?"teamVerdict t"+g.tms[lose[0]]:""}>${title}</h2>${lose?.some(i => c.P(i)?.dry) && html`<p>不喝酒的喝飲料</p>`}<${TrioPt} c=${c}/></div>`;
  }
  if (g.void === "few") return html`<div class="c" role="status"><h2>這局不算，沒人喝</h2><p>${g.ex?.length ? c.names(g.ex) + "斷線了，" : "有人中途離開，"}能比成績的不到兩個人。</p></div>`;
  if (g.eased && g.ns) return html`<div class="c" role="status"><h2 class="mix">${each(c,g.ns)}</h2>${Free(c)}</div>`;
  if (lose?.length) {
    const line = recapLine(c, lose);
    if (line) p = html`${p}<br/>${line}`;
    let why = "";
    switch (S.game) {
      case "spy": why = g.win === "civ" ? "臥底全被抓了。" : g.tied ? "再平票，臥底贏了。" : "臥底贏了，好人喝。"; break;
      case "minor": if (!g.tie) why = g.miss?.length?"少數和沒選的都喝。":"這邊人比較少。"; break;
      case "know": why = g.allWrong ? "沒人猜中，換主角喝。" : g.miss?.length?"猜錯和沒答的都喝。":"沒猜中主角的答案。"; break;
      case "wave": if (lose[0] !== g.t) why = (g.sd ? "猜對邊免喝，剩下的人裡" : "") + "差超過十格又最遠的喝。"; break;

    }
    if (why) p = why + (p || "");
  }
  if (g.forfeit) p = g.lastHere ? c.nm(g.lastHere)+"留到最後，贏了。" : "中途離席，判負。";
  if (!g.forfeit && S.cup && !S.only && g.avg && GAMES[S.game].score && lose?.length) {
    const winner = g.winner, loser = 1-winner, pts=teamScores(S.game,g);
    return html`<div class="c" role="status"><h2 class=${"cupLoss teamVerdict t"+loser}>${teamName(S,loser)}各喝一口</h2>
      <p>隊平均　${teamName(S,winner)} ${pts[winner]} 比 ${pts[loser]}</p>${Free(c)}</div>`;
  }
  // 多人名單已在揭曉上方。
  if (c.story && !h && lose?.length>1 && !g.ns)
    h=lose.length+" 人各喝"+SIPS(n);
  const many = !h && lose?.length > 4, mix = !h && g.ns && new Set(Object.values(g.ns)).size > 1;

  const team=i=>teamName(S,i), pts=teamScores(S.game,g);
  return g.A && !g.coop && !g.lastHere && lose?.length && !S.only && (S.game!=="brow"||wholeSide(g,lose)) ? html`<div class="c" role="status"><h2 class=${"teamVerdict t"+side(g,lose[0])}>${team(side(c.g, lose[0]))}喝${SIPS(n)}</h2><p>${side(c.g, c.me) < 0 || c.local ? "" : side(c.g, c.me) === side(c.g, lose[0]) ? "你們這隊輸了。" : "你們這隊贏了！"}${c.g.avg && c.S.game !== "snake" ? `${p || ""}平均 ${team(0)} ${pts[0]}，${team(1)} ${pts[1]}` : p || ""}</p>${Free(c)}</div>` : html`<div class="c" role="status"><h2 class=${lose?.length && side(g,lose[0])>=0 && lose.every(id=>side(g,id)===side(g,lose[0])) ? "teamVerdict t"+side(g,lose[0]) : many ? "feltTitle" : mix ? "mix" : ""}>${many ? (crowd(c, lose) === "全桌" ? "全桌" : lose.length+" 人")+(mix ? "分別喝" : "各喝"+SIPS(n)) : lose?.length ? h || (mix ? each(c, g.ns) : `${crowd(c, lose)} 喝${SIPS(n)}${lose.every(i => c.P(i)?.dry) ? "飲料" : ""}`) : noLoss(c,g,h)}</h2>${many && (mix || crowd(c, lose) !== "全桌") && html`<p class="feltNames">${mix ? each(c,g.ns) : c.names(lose)}</p>`}${!c.g.void && p && html`<p>${Zh(p)}</p>`}${Free(c)}</div>`;
};
const Me = ({ c, id, children }) => html`<b>${id === c.me ? "你" : c.nm(id)}</b>${children}`;
// 骰子停了才寫出點數
export const Late = () => html`<${Pan} c><p>這局已經開始，下一局就換你加入。</p><//>`;
export const Awards = ({ c, kind, v, rows, badges }) => {
  const g = c.g, tab = rows || g.tab, flat = rows && rows.every(r => r.n === rows[0].n);
  const simple = GAMES[kind]?.score || kind === "react" || kind === "slide";
  const race = !simple && !g.A && !flat && finishLine(kind, g.substitutes ? tab.filter(r=>!g.substitutes.includes(r.id)) : tab, c.local ? null : c.me, c.names);
  const group = groupAward(kind);
  const win = g.podiumWins || [], outcome = !simple && win.length && !race && !group && !g.A && !g.nt;
  const t = badges || awardTitles({ c, kind, rows });
  const order=tab, ranks=places(kind,g,tab.map(r=>r.id));
  return html`<ul class="li aw">${order.map(r=>{
    const i=tab.indexOf(r), team=side(g,r.id), lost=g.lose?.includes(r.id);
    const badge=!lost && t[r.id], score=v(r,i);
    const numbers=String(score).match(/\d+/g) || [];
    const fact=badge && !(String(badge[1]).match(/\d+/g) || []).some(n=>numbers.includes(n)) ? badge[1] : "";
    return html`<li key=${r.id} data-self=${!c.local && c.me===r.id ? "yes" : null} class=${(lost?"hi":win.includes(r.id) && !GAMES[kind]?.score?"winner":"")+(team>=0?" teamRow t"+team:"")}>
      <small class="placeNo">第${ranks[i]}名</small>
      <img class="cup" src=${c.pic(c.P(r.id)?.av)} alt=""/>
      ${team>=0 && html`<u class=${"t"+team} aria-label=${teamName(c.S,team)}></u>`}
      <span>${!c.local && c.me===r.id?"你 · ":""}${c.raw(r.id)}${g.bottom?.includes(r.id) && html`<small class="bottomName">${lastMark(c,g,r.id,team>=0)}</small>`}${badge && html`<small><b>${badge[0]}</b>${fact && html`<span class="awardFact">${fact}</span>`}</small>`}</span><em>${score}</em>
    </li>`;
  })}</ul>${race && html`<p class="finishLine">${race.text}</p>`}${!!outcome && html`<p class="finishLine">${c.names(win)}勝出</p>`}`;
};
export const Board = ({ c, rows, unit }) => html`<ul class="li">${[...rows].sort(byLoss(c.g,r=>r[0])).map(([i, v]) => html`<li data-self=${!c.local && c.me===i ? "yes" : null} class=${(c.g.lose?.includes(i) ? "hi" : "")+(side(c.g,i)>=0?" teamRow t"+side(c.g,i):"")}><img class="cup" src=${c.pic(c.P(i)?.av)} alt=""/>${side(c.g, i) >= 0 && html`<u class=${"t" + side(c.g, i)} aria-label=${teamName(c.S, side(c.g, i))}></u>`}<span>${c.nm(i)}</span><em>${v}${unit ? " " + unit : ""}</em></li>`)}</ul>`;

// 寫到一半的字，重新整理還在；換人或換回合就清空
export function useDraft(c) { const k = draftKey(c), [d, set] = useState(() => ({ k, t: draft(k) || "" })); useEffect(() => { if (d.k !== k) set({ k, t: draft(k) || "" }); }, [k]); return [d.k === k && typeof d.t === "string" ? d.t : "", t => { set({ k, t }); saveDraft(k, t); }]; }
export function Text({ c, max, rows = 2, ph, btn, a = "text", multi = true, no }) { const [t, set] = useDraft(c), bad = t.trim() && no?.(t), go = () => { if (t.trim() && !bad) { sfx("ok"); c.act(a, t); } }; return html`<div class="col mt">${multi ? html`<textarea class="in" rows=${rows} maxlength=${max} placeholder=${ph} aria-label=${ph} value=${t} onInput=${e => set(e.target.value)}/>` : html`<input class="in" maxlength=${max} placeholder=${ph} aria-label=${ph} value=${t} onInput=${e => set(e.target.value)} onKeyDown=${e => e.key === "Enter" && !e.isComposing && go()}/>`}${bad && html`<p class="err" role="alert">${bad}</p>`}<button class="b" disabled=${!t.trim() || !!bad} onClick=${go}>${btn}</button></div>`; }
// 指針保留原角度，靠太近的名牌合併顯示人數。
function dialLabels(pins) {
  const labels = [];
  for (const [x,name] of [...pins].sort((a,b) => a[0]-b[0])) {
    const prev = labels[labels.length-1];
    if (prev && x - prev.x < 9) prev.n++;
    else labels.push({ x, name, n: 1 });
  }
  return labels;
}
export const Dial = ({ tg, pins = [], val }) => { const pt = (x, r) => { const a = Math.PI * (1 - x / 100); return [150 + r * Math.cos(a), 150 - r * Math.sin(a)]; }, wd = (a, b, r) => { a = Math.max(0, a); b = Math.min(100, b); return `M150 150L${pt(a, r)}A${r} ${r} 0 0 1 ${pt(b, r)}Z`; };
  return html`<svg class="dl" viewBox="0 0 300 168" style="width:100%;display:block" aria-hidden="true"><path d=${wd(0, 100, 147)} fill="#d8bd86"/><path d=${wd(0, 100, 141)} fill="#fffaf0"/>${tg !== undefined && html`<path d=${wd(tg - 20, tg + 20, 141)} fill="#ffe59a"/><path d=${wd(tg - 10, tg + 10, 141)} fill="#ffcf33"/><path d=${wd(tg - 4, tg + 4, 141)} fill=${RED}/>`}${[...Array(41)].map((_, i) => { const p = pt(i * 2.5, 141), q = pt(i * 2.5, i % 10 ? i % 2 ? 136 : 132 : 124); return html`<path d=${`M${p}L${q}`} stroke="#2a1610" stroke-width=${i % 10 ? 1.2 : 2.6}/>`; })}${pins.map(([x]) => html`<path d=${`M150 150L${pt(x, 118)}`} stroke="#2a1610" stroke-width="3"/>`)}${dialLabels(pins).map(({x,name,n}) => { const q = pt(x, 103); return html`<circle cx=${q[0]} cy=${q[1]} r="13" fill="#2a1610"/><text x=${q[0]} y=${q[1] + 5} font-size="14" text-anchor="middle" fill="#fff3dc" font-weight="900">${n > 1 ? n : [...name][0]}</text>`; })}${val !== undefined && html`<path d=${`M${pt(val, 122)}L${150 - 6 * Math.sin(Math.PI * (1 - val / 100))} ${150 - 6 * Math.cos(Math.PI * (1 - val / 100))}L${150 + 6 * Math.sin(Math.PI * (1 - val / 100))} ${150 + 6 * Math.cos(Math.PI * (1 - val / 100))}Z`} fill=${RED}/>`}<circle cx="150" cy="150" r="15" fill="#2a1610"/><circle cx="150" cy="150" r="6" fill="#ffcf33"/></svg>`; };

// ── 各遊戲 ──
// 兩邊各站了誰。w 是贏的那邊
const Camps = ({ c, S, T, w }) => {
  const label = k => w === k ? "猜對　" : "猜錯　";
  const at = k => Object.keys(S || {}).filter(i => S[i] === k); return at("y").length + at("n").length > 0 && html`<div class="gsd">${["y", "n"].map((k, z) => html`<div class=${k + (w === k ? " ok" : " no")}><b>${label(k)}${T[z]}</b><i>${at(k).map(i => html`<img key=${i} src=${c.pic(c.P(i)?.av)} alt=${c.raw(i)}/>`)}${!at(k).length && "沒有人"}</i></div>`)}</div>`; };
// 開票：不管幾個人，都在兩秒左右翻完。照伺服器的時間走，每支手機、電視同時翻。回傳 [翻了幾張, 翻完沒]
export const OPEN = 2300;
export function useOpen(c, n, live) {
  const on = live || c.g.ph === "end", [k, set] = useState(0);
  useEffect(() => {
    if (!on || c.settled) { set(0); return; }
    let p = -1, timer;
    const step = () => {
      const t = c.sess.now() - c.g.since;
      const v = t >= OPEN ? n + 1 : Math.min(n, Math.max(0, Math.floor((t - 180) / (1510 / Math.max(1, n))) + 1));
      if (v !== p) {
        const late = p < 0 && v > n;
        p = v; set(v);
        if (!late && v > n) { sfx("seal"); if (!c.sess.screen) buzz("result"); }
        else if (v && !late) { sfx(v === n ? "settle" : "ballot"); if (v === n) pauseBand(OPEN - t + 180); }
      }
      if (v <= n) timer = setTimeout(step, 40);
    };
    step();
    return () => clearTimeout(timer);
  }, [c.g.r, on, n]);
  return c.settled ? [n, true] : [Math.min(k, n), k > n];
}
// 準備時逐格畫好兩種表情，避免開場同時算十張。
function TimerPrep({c}) {
  const {g}=c;
  useEffect(()=>{
    if (document.documentElement.classList.contains("no3d")) return;
    const ids=c.local?[g.t]:g.ids;
    let i=0, frame;
    const warm=()=>{
      if (c.sess.now()>=g.at-250) return;
      c.pose(ids[i%ids.length],i<ids.length?"tense":"smug",ids.length>4?160:300);
      if (++i<2*ids.length) frame=requestAnimationFrame(warm);
    };
    frame=requestAnimationFrame(warm);
    return ()=>cancelAnimationFrame(frame);
  },[g.r]);
  // 每支手機照同一個起點亮「開」，不等封包，延遲才不會算進成績。
  const hold=c.S?.waitBack || c.S?.resumeAt;
  useEffect(()=>{
    if (hold) return;
    let h;
    const open=()=>{
      const left=g.at-c.sess.now();
      if (left>0) { h=setTimeout(open,left); return; }
      c.sess.readAt=g.at;
      sfx("ding"); if (!c.sess.screen) buzz("call");
      c.sess.emit("s");
    };
    h=setTimeout(open,Math.max(0,g.at-c.sess.now()));
    return ()=>clearTimeout(h);
  },[g.r,g.at,!!hold]);
  return html`<div class="readPrep" role="status">${h("span", null, "心裡數")}<strong>${g.goal/100} 秒</strong><${Breath} s="ready"/></div>`;
}
// 全桌共用起點，按停前只呈現動作。
function TimerTable({c,watch}) {
  const {g}=c, ids=c.local?[g.t]:g.ids, [focus,set]=useState(null);
  const status=i=>i in g.v?"已按停":"默數中";
  const cols=ids.length<=5?ids.length:Math.ceil(ids.length/2);
  return html`<section class=${"readTable"+(watch?" seatWatch":"")} style=${"--seats:"+cols+";--guests:"+ids.length}>
    ${watch && html`<p role="status" data-focus=${focus}>${focus?c.raw(focus)+" · "+status(focus):ids.filter(i=>i in g.v).length+" / "+ids.length+" 人完成"}</p>`}
    <div>${ids.map((i,j)=>{
      const done=watch && i in g.v, Tag=watch&&!c.sess.screen?"button":"div";
      return html`<${Tag} key=${i} class=${"readGuest"+(done?" done":"")} aria-label=${c.raw(i)+" "+(watch?status(i):"默數中")}
        aria-pressed=${Tag==="button"?focus===i:undefined} onClick=${Tag==="button"?()=>set(i):undefined}>
        <i style=${"--lag:"+((j*73)%137)+"ms"}><img src=${c.pose(i,done?"smug":"tense",ids.length>4?160:300)} alt=""/></i>
        <span>${c.nm(i)}</span></${Tag}>`;
    })}</div>
  </section>`;
}
function TimerResult({c}) {
  const {g}=c, rows=g.tab, [shown,set]=useState(false);
  const elapsed=c.sess.now()-g.since, open=shown || elapsed>=2150;
  useEffect(()=>{
    if (open) return;
    const h=setTimeout(()=>set(true),2150-elapsed);
    return ()=>clearTimeout(h);
  },[g.r,open]);
  const sec=n=>(n/100).toFixed(2), best=rows[0], sharp=best && best[2]<=10;
  const max=Math.max(g.goal,...rows.map(r=>Math.max(r[1],r[3]||0)))+45;
  // 接近目標時放慢，密集的成績才看得清楚。
  const near=c.local?max*.3:g.goal-130;
  const pct=x=>100*x/max+"%", ms=x=>Math.round(x<near?600*x/near:600+1360*(x-near)/(max-near))+"ms";
  const many=rows.length>6, local=c.local;
  return html`<section class=${"readResult pan"+(local?" readLocal":"")+(many?" dense":"")+(open?" opened":"")} style=${"--goalNum:"+g.goal/max+";--near:"+near/max}>
    <header>
      ${!many && best && html`<div class="readCast">${(open && sharp?[best[0]]:g.ids).map(id=>html`<img key=${id} alt="" src=${c.pose(id,!open?"smug":g.lose.includes(id)?"blue":"win",240)}/>`)}</div>`}
      ${open && sharp?html`<div class="readAce"><strong>神準！</strong><b>${c.raw(best[0])}　${best[2]?"只差 "+sec(best[2])+" 秒":"正中紅心"}</b></div>`:
        html`<strong>${local?"各自的目標":g.goal/100+" 秒"}<small>${open?"由近到遠":"誰先按停？"}</small></strong>`}
      ${open && html`<${Res} c=${c} h=${g.lose.length?null:noLoss(c,g,"平手，沒人喝")}/>`}
    </header>
    <div class="readTrack">
      <div class="readAxis"><span>0</span>${!local&&html`<b>${g.goal/100} 秒</b>`}<span>誤差</span></div>
      <div class="readLanes">
        ${!open && html`<div class="readSweep"></div>`}
        ${rows.map(([id,x,d,goal])=>{
          const at=x||max, lost=g.lose.includes(id), name=c.raw(id);
          const width=[...name].length+(local?8.5:5);
          return html`<div key=${id} class=${"readLane"+(lost?" last":"")+(d<=10?" ace":"")} style=${"--minPin:"+width+"em;--pin:"+pct(at)+";--when:"+ms(at)+";--mark:"+pct(goal||g.goal)+";--flash:"+ms(goal||g.goal)}>
            <div><i></i><u></u><b class=${at<max*.5?"earlyPin":""}><span>${name}</span>${x?sec(x):"沒按停"}${local?" / "+(goal||g.goal)/100+"秒":""}</b></div>
            <em>${!x?"逾時":d===0?"正中":(x<(goal||g.goal)?"早":"晚")+sec(d)}</em>
          </div>`;
        })}
      </div>
    </div>
    <footer>${open && !c.sess.screen && html`<${Next} c=${c}/>`}</footer>
  </section>`;
}
export const VIEW = {
  chain, cipher, stroke, far, sneak, spy, react, bomb, mine, shrimp, king,
  fib:Words,
  liar(c) {
    const {g,me}=c, b=g.bid, active=g.ids.includes(me) && !c.sess.screen, mine=g.t===me && active, left=useLeft(c);
    const [offer,set]=useState(null), f=offer?.r===g.r ? offer.f : 0, n=offer?.n;
    const [sent,setSent]=useState(null), wait=sent?.r===g.r ? sent.a : "";
    useEffect(()=>{
      if (!sent) return;
      // 線路漏掉這一手時，兩秒後按鈕會回來。
      const h=setTimeout(()=>setSent(null),2000);
      return ()=>clearTimeout(h);
    },[sent]);
    const send=(a,x)=>{ if (wait) return; setSent({r:g.r,a}); sfx(a==="catch"?"slam":"card"); c.act(a,x); };
    if (g.ph==="end") return html`<${OpenCups} c=${c} key=${g.r}/>`;
    const max=g.ids.length*5, ok=f && bidOk(g,n,f), forced=b && b[0]===max && b[1]===6;
    const canCatch=active && b && b[2]!==me;
    const seats=g.ids.filter(i=>c.P(i)?.on), away=(seats.indexOf(me)-seats.indexOf(g.t)+seats.length)%seats.length;
    // 第二指點按不一定產生 click。
    const another=e=>{
      if(e.isPrimary || e.pointerType!=="touch") return;
      const button=e.target.closest("button");
      if(button && button.contains(document.elementFromPoint(e.clientX,e.clientY))) button.click();
    };
    const turn=mine ? forced?"只能抓":"換你喊" : "等"+c.nm(g.t)+(active ? away===1?"，下個是你":"，還有 "+away+" 人到你":"出手");
    return html`<div class="gap felt liar"><${CupTable} c=${c} face=${f}/></div><${Pan} kind="bidPad">
      <p class="c">${turn} · ${left} 秒 · ${b?"全桌 "+max+" 顆":"至少 "+g.base+" 顆"}</p>
      ${mine && !forced ? html`<div class="calls" onPointerUp=${another}>${[2,3,4,5,6].map(x=>html`<button disabled=${minBid(g,x)>max} aria-pressed=${f===x} onClick=${()=>set({r:g.r,f:x,n:minBid(g,x)})}><${Die} f=${x}/>${minBid(g,x)>max?"已滿":minBid(g,x)+" 個"}</button>`)}</div>
      <div class="adjust" onPointerUp=${another}><button disabled=${!ok || n<=minBid(g,f)} onClick=${()=>set({...offer,n:n-1})}>少一顆</button><b>${ok?n+" 個"+K[f-1]:"選點數"}</b><button disabled=${!ok || n>=max} onClick=${()=>set({...offer,n:n+1})}>多一顆</button></div>` :
        html`<div class="bidWait">${!b?"等第一聲喊價":forced?"喊到頂了！":b[2]===me?"你喊了 "+b[0]+" 個"+K[b[1]-1]:"湊得出 "+b[0]+" 個"+K[b[1]-1]+" 嗎？"}</div>`}
      <div class="row mt advance" onPointerUp=${another}>${canCatch && html`<button class=${forced||!mine?"b":"b pap"} disabled=${!!wait} onClick=${()=>send("catch")}>${wait==="catch"?"抓了！":"抓！"}</button>`}${mine && !forced && html`<button class="b" disabled=${!ok || !!wait} onClick=${()=>send("bid",[n,f])}>${wait==="bid"?"喊了！":"喊出去"}</button>`}</div><//>`;
  },
  bowl(c) { return html`<${Bowls} c=${c}/>`; },
  gate(c) {
    const {g,me}=c, ranks="A 2 3 4 5 6 7 8 9 10 J Q K".split(" "),lo=g.a%13,hi=g.b%13,left=useLeft(c);
    const flip=g.ph==="flip", end=g.ph==="end";
    const mine=g.ids?.includes(me) && !c.sess.screen && !(c.local && flip);
    const [tap,setTap]=useState(null);
    const points=i=>g.pt[i];
    const last=Math.min(...g.ids.map(points)), first=Math.max(...g.ids.map(points));
    const final=flip && g.rd===3;
    // 舊局存的是 y 和 n。按下先亮自己那顆，裁判收到才鎖住。
    const pick=g.v[me]==="y"?1:g.v[me]==="n"?0:g.v[me], sent=pick!=null;
    const shown=sent?pick:tap?.r===g.r && tap.me===me?tap.n:null;
    const wait=g.ids.length-Object.keys(g.v).length;
    const risk=mine && points(me)===last;
    const lead=first===last?"全桌同分":risk ? (final?"總分最低":"目前最低") :
      "比最低多 "+(points(me)-last)+" 分";
    const signed=n=>n>0?"+"+n:n<0?"−"+-n:"0";
    const shot=i=>g.side[i]==="y";
    const result=i=>g.played && g.played[i]!==g.rd?"沒選":!shot(i)?"不射":g.outs[i]==="in"?"射進":g.outs[i]==="post"?"撞柱":"射偏";
    const mark=i=>!flip || !shot(i)?"":g.outs[i]==="in"?"hitMark":g.outs[i]==="post"?"postMark":"";
    const effect=mine && flip && shot(me)?g.out:"";
    const rows=end?g.ids.slice().sort((a,b)=>Number(g.lose.includes(b))-Number(g.lose.includes(a))||points(a)-points(b)):g.ids;
    return html`<section class=${"banquet gateGame gate-"+effect+(final?" gateLast":"")}>
      ${end?html`<div class="dishResult"><${Res} c=${c} h=${g.lose.length?null:g.botLast?"電腦代喝":"同分，沒人喝"} p=${g.idle?.length?"整局沒選，列最後。":g.lose.length?"三輪最低 "+signed(last)+" 分。":""}/><${Next} c=${c} t="再射一局"/></div>`:html`
      <div class="gateFocus">
        <div>第 ${g.rd} / 3 輪　<b class=${!flip && left<=1?"gateDue":""}>${flip?"一起開牌":left+" 秒"}</b></div>
        <div class="feltGate">${(mine?[g.a,flip?g.c:null,g.b]:[flip?g.c:null]).map((v,i)=>html`<${PaperCard} key=${i+"/"+v} value=${v}/>`)}</div>
        <strong role="status" class=${flip?"gateNews":""}>${flip?mine?result(me)+" "+signed(g.delta[me])+" 分":"翻到 "+ranks[g.c%13]:!mine?"各自看牌押分":shown==null?"第三張會落在中間嗎？":(shown?"押 "+shown+" 分":"這輪不射")+(sent?"，等 "+wait+" 人":"")}</strong>
        ${mine && html`<div class="gateRanks">${ranks.map((r,i)=>html`<b class=${flip && i===g.c%13?"publicRank":i===lo||i===hi?"post":i>lo&&i<hi?"goalRank":""}>${r}</b>`)}</div>`}
        ${!flip && html`<div>射進加分　射偏扣分　同點撞柱扣兩倍</div>`}
        <div>${mine?"你 "+signed(points(me))+" 分　"+lead:"最高 "+signed(first)+" 分　最低 "+signed(last)+" 分"}</div>
      </div>`}
      <div class=${g.ids.length===2?"tableList tablePair":"tableList"}>${rows.map(i=>{
        return html`<div class=${(end || final) && first!==last && points(i)===last?"loss":mine && i===me?"yourSeat":""}>
          <span>${i===me && !c.local && !end?"你":c.raw(i)}</span>
          ${!end && html`<em>共 ${signed(points(i))} 分</em>`}
          <b class=${mark(i)}>${end?(g.idle?.includes(i)?"沒選":signed(points(i))+" 分"):flip?result(i)+" "+signed(g.delta[i]):i in g.v?"選好":"看牌中"}</b>
        </div>`;
      })}</div>
      ${mine && !end && !flip && html`<div class=${shown==null?"row":"row gatePicked"}>${[0,1,2,3].map(n=>html`<button class=${n?"b":"b pap"} disabled=${sent} aria-pressed=${shown===n} onClick=${()=>{ setTap({r:g.r,me,n}); c.act("stand",n); }}>${n?"押 "+n+" 分":"不射 −"+ANTE}</button>`)}</div>`}
      ${mine && flip && html`<div class="gateChoice">${final?first===last?"全桌同分":"總分最低 "+signed(last)+" 分":"第 "+g.rd+" 輪結束"}</div>`}
    </section>`;
  },
  nine(c) { return html`<${NinePiles} c=${c}/>`; },
  bottle(c) {
    const {g,me}=c, my=me===g.t&&!c.sess.screen;
    useLeft(c);
    const left=Math.max(0,Math.ceil((g.endAt-c.sess.now())/1000));
    const total=g.total||6, last=g.log[g.log.length-1], timed=i=>g.timeouts?.includes(i);
    const alert=(g.ph==="choose"||g.ph==="card")&&!g.hand&&left<=3;
    const line=(p,a,i)=>a==="drink"?penalty(c,p,timed(i)?"逾時放棄":"放棄挑戰"):c.raw(p)+"過關";
    const toast=last?.[1]==="drink" && (g.ph==="ready" || g.ph==="end") && document.documentElement.classList.contains("no3d") && html`<span class="flatSip" aria-hidden="true"><img src=${c.pic(c.P(last[0])?.av)}/><svg viewBox="0 0 30 40"><path d="M2 3H28L24 38H6Z" fill="#ffb728" stroke="#ffd88a" stroke-width="2"/><path d="M2 3H28L27 13H3Z" fill="#fff9de"/></svg></span>`;
    if(g.ph==="end"){
      const drank=[...new Set(g.log.filter(z=>z[1]==="drink").map(z=>z[0]))];
      return html`<${Gap} c=${c}/><${Pan} c kind="sixBottleEnd">
        ${!!g.ok&&html`<svg class="tableToast" viewBox="0 0 300 100" aria-hidden="true">
          ${c.ids.map((id,i)=>{
            const a=(i-(c.ids.length-1)/2)*Math.min(22,115/c.ids.length);
            return html`<g transform=${"rotate("+a+" 150 -30) translate(150 52)"}>
              <path d="M-13 -22H13L9 26H-9Z" fill="#ffd052" stroke="#9e3617" stroke-width="2"/>
              <path d="M-12 -20H12L11 -9H-11Z" fill="#fffdf1"/><path d="M-6 -5L-4 17" stroke="#fff" stroke-width="3"/>
            </g>`;
          })}
        </svg>`}
        <h2 class="roundHero">${toast}${g.ok?"全桌過關，沒人喝":drank.length?drank.map(c.raw).join("、")+"已喝過":"這局不算"}</h2>
        <p>${g.count} 轉收工${drank.length?" · 不加喝":""}</p>
        <ol class="turnLog">${g.log.map(([p,a],i)=>html`<li class=${a==="drink"?"drinkLine":""}>${c.raw(p)}<span>${a==="drink"?(timed(i+1)?"超時":"放棄")+" · 已喝一口"+(c.P(p)?.dry?"飲料":""):"過關"}</span></li>`)}</ol>
        <${Next} c=${c} t="再轉一輪"/><//>`;
    }
    const again=g.ph==="ready"&&g.count>0;
    const mine=me===g.from&&!c.sess.screen;
    return html`<${Gap} c=${c}/><${Pan} c kind="sixSpin">
      <p class=${alert?"bottleDue":""} role="timer">${alert?c.raw(g.t)+"剩 "+left+" 秒，逾時喝一口":"第 "+(g.count||1)+" / "+total+" 轉"+(g.hand||g.ph==="spin"?"":g.ph==="ready"?" · "+left+" 秒後自轉":" · "+left+" 秒")}</p>
      ${g.hand?html`<h2>${c.raw(g.t||g.from)}，換你了</h2><button class="b" onClick=${()=>c.act("serve")}>開始</button>`:g.ph==="ready"?again?html`
        <h2 class=${last[1]==="drink"?"drinkLine":""}>${toast}${line(last[0],last[1],g.count)}</h2>
        <p class="spinNext">${mine?"換你點瓶子轉":"換"+c.raw(g.from)+"點瓶子轉"}</p>`:
        html`<h2>${mine?"點瓶子轉":"等"+c.raw(g.from)+"轉酒瓶"}</h2>`:
        g.ph==="spin"?html`<h2>瓶口會指誰？</h2>`:
        html`${g.ph==="card"&&!alert&&html`<p>${c.raw(g.t)} · ${g.kind==="ask"?"真心話":"大冒險"}</p>`}
        <h2>${g.ph==="choose"&&!alert&&c.raw(g.t)+"，"}${Zh(g.q||"選一個")}</h2>
        ${g.ph==="choose"&&!alert&&html`<p>10 秒沒選就喝一口</p>`}
        ${my&&(g.ph==="choose"?html`<div class="pk two mt"><button class="o" onClick=${()=>c.act("kind","ask")}>真心話</button><button class="o" onClick=${()=>c.act("kind","dare")}>大冒險</button></div>`:
        html`<div class="row mt"><button class="b pap" onClick=${()=>c.act("drink")}>我喝一口</button><button class="b" onClick=${()=>c.act("done")}>做完了</button></div>`)}`}
    <//>`;
  },
  draw(c) {
    const {g,me}=c, left=useLeft(c), my=g.t===me && !c.sess.screen;
    const [,refresh]=useState(0), [paper,setPaper]=useState(null);
    const ready=paper===g.canvas;
    useEffect(()=>{
      if (!g.lock) return;
      let timer;
      const tick=()=>{
        const ms=g.lock-c.sess.now();
        refresh(v=>v+1);
        if (ms>0) timer=setTimeout(tick,ms>1000?ms-999:ms+1);
      };
      tick();
      return ()=>clearTimeout(timer);
    },[g.lock]);
    const [page,turn]=useState(0);
    if (g.ph==="end") {
      const scores=g.scores||[], entry=scores[page], lines=c.sess.gallery?.[page];
      const complete=scores.length>0 && scores.every(q=>q.gain) && g.rows.every(([id,n])=>scores.reduce((sum,q)=>sum+(q.gain[id]||0),0)===n);
      const bill=html`<${Pan} c kind="drawBill"><${Res} c=${c} p=${g.lose.length>1?"同樣拿最低分，一起喝一口":g.lose.length?"總分最低":"大家同分，免喝"}/>
        <div class="htScores">${g.rows.map(([p,n])=>html`<span data-self=${p===me && !c.local ? "yes" : null}>${c.raw(p)} <b>${n} 分</b>
          ${complete && html`<small>${scores.map((q,i)=>html`${i?" + ":""}<strong class=${i===page?"picked":""}>${q.gain[p]||0}</strong>`)}</small>`}</span>`)}</div>
        <${Next} c=${c} t="再畫一場"/><//>`;
      if (!entry || c.sess.screen) return html`<${Gap}/>${bill}`;
      return html`<div class="two2 scoreBook">
        <div class="ch1"><select aria-label="看哪一題" value=${page} onChange=${e=>turn(+e.currentTarget.value)}>
          ${scores.map(({word,t},i)=>html`<option value=${i}>第 ${i+1} 題　${word} · ${c.raw(t)}畫的</option>`)}
        </select></div>
        ${lines?.length?html`<${Pic} d=${lines} key=${page}/>`:html`<div class="pad">這支手機沒有留到畫</div>`}
        ${bill}</div>`;
    }
    const recap=g.ph==="recap", hits=g.hits||[], tried=g.tried||[], won=hits.includes(me);
    const wait=Math.max(0,Math.ceil((g.lock-c.sess.now())/1000))||0;
    const waiting=(g.need||[]).filter(i=>!hits.includes(i));
    const gain=id=>g.gain?.[id]==null?"":" +"+g.gain[id];
    const status=my?(hits.length?hits.length+" 人猜中"+(g.gain?" · 畫家"+gain(g.t):""):"禁寫字 · "+(g.ids.length===3?"一":"兩")+"人中才得分"):c.raw(g.t)+"在畫";
    const low=recap?Math.min(...g.ids.map(p=>g.sc[p])):0;
    const last=recap && g.ids.filter(p=>g.sc[p]===low);
    return html`<div class="two2 painting htPaint">
      <div class="ch1"><p>第 ${g.i+1} / ${g.total} 題 · ${recap?left+" 秒後"+(g.i+1===g.total?"結算":"下一題"):status}</p>
      <h2>${recap?"答案 · "+g.word:my?"畫「"+g.word+"」":hits.length+" 人猜中"}</h2>${!recap && html`<b class="clk">${left}</b>`}</div>
      <${Pad} c=${c} my=${my && !recap} onInk=${ok=>setPaper(ok?g.canvas:null)} key=${g.canvas}/>
      ${recap && html`<div class=${hits.length>5?"drawRecap many":"drawRecap"}><p>${last.length===g.ids.length?"全桌同分":"暫時墊底 · "+c.names(last)}　${low} 分</p>
        <${Gain} c=${c} entry=${g}/></div>`}
      ${!recap && !my && g.options && html`<div class="tray c">
        <div class="pk two">${g.options.map((w,i)=>{
          const good=won && g.choice===i, wrong=tried.includes(i);
          const label=good?"猜中"+gain(me):wrong?(wait && tried.length<3 && i===tried.at(-1)?"錯 · 等 "+wait+" 秒":"猜錯"):"";
          return html`<button class=${"o "+(good?"correct":wrong?"wrong":"")} disabled=${!ready||won||wait>0||wrong||tried.length>=3} onClick=${()=>c.act("guess",i)}>${w}<small>${label}</small></button>`;
        })}</div>
        <p>${won?(waiting.length===1?"只等"+c.raw(waiting[0]):waiting.length>3?"還有 "+waiting.length+" 人沒猜中":"還沒猜中 · "+c.names(waiting)):tried.length===3?"三次都沒中":tried.length?"還能猜 "+(3-tried.length)+" 次 · 補中 1 分":!ready?"等畫家下筆":"前兩名 5、4 分，其餘 3 分 · 補中 1 分"}</p></div>`}
    </div>`;
  },
  brow:BrowGame, quip:Words, gossip:Gossip, soup:Soup, sheep, sign:SignGame, letter:Words,
  likely, never, minor, know, wave, deep,
  timer(c) {
    // 按下先換畫面。裁判沒收到就還回按鈕，斷線時等接回補送。
    const {g,me,sess}=c, cut=sess.readCut;
    const sent=me in g.v || cut?.r===g.r && (!sess.up || sess.now()-cut.at<2500);
    if (g.ph==="end") return html`<${TimerResult} c=${c} key=${g.r}/>`;
    if (g.ph==="handoff") return html`<${Gap}/><${Pan} c><h2>手機交給${c.nm(g.t)}</h2><button class="b mt" onClick=${()=>c.act("serve")}>開始</button><//>`;
    if (g.ph==="count" && sess.readAt!==g.at) return html`<${TimerPrep} c=${c}/>`;
    const watch=!g.ids.includes(me)||sent||c.sess.screen;
    const tap=e=>{
      e.preventDefault();
      if (g.ph!=="play") return;
      c.act("score",Math.max(1,Math.round((sess.now()-g.at)/10)));
      if (sess.mode!=="room" || c.S.waitBack || c.S.resumeAt) return;
      sess.readCut={r:g.r,at:sess.now()};
      sess.emit("s");
      setTimeout(()=>{ if (sess.S?.g?.r===g.r && !(me in sess.S.g.v)) sess.emit("s"); },2510);
    };
    return html`<div class="readPlay${watch?" watching":""}">
      <${TimerTable} c=${c} watch=${watch}/>
      ${watch?html`<strong>${sent?"你停了，等大家":"看誰先按停"}</strong>`:html`<button class="readStop" onPointerDown=${tap} onClick=${e=>{if (!e.detail) tap(e);}}><span aria-hidden="true">開！</span>停<small>目標 ${g.goal/100} 秒</small></button>`}
    </div>`;
  },
  brawl(c) {
    const { g, me } = c;
    if (g.ph === "ready" && c.S.only && !c.S.only.includes(me)) return html`<${Gap}/><${Pan} c><h2>${c.S.only.map(c.raw).join(" 對 ")}</h2><${Dots}>他們正在挑角色<//>${c.boss && html`<button class="b mt advance" onClick=${() => { sfx("ok"); c.act("go"); }}>開打</button>`}<//>`;
    if (g.ph === "ready") {
      const chosen=FIGHTERS[g.fs[me]], team=teamMode(c.S,"brawl") || c.S.cup?.mode==="team";
      return html`<${Gap}/><${Pan} c pick>
        <h2>${c.sess.screen ? "在手機上挑角色" : chosen ? chosen.n+"上場" : "挑角色"}</h2>
        <p><b>${MAPS[g.map || 0].n}</b>　${team ? "比全隊總蓋數，同蓋免喝" : "同蓋比擊倒，墊底喝一口"}</p>
        ${!c.sess.screen && html`<div class="pk two mt fgs">${FK.map(f=>html`<button class="o col2" aria-pressed=${g.fs[me]===f} onClick=${()=>{sfx("tap");c.act("pick",f);}}><${Fighter} f=${f}/><span>${FIGHTERS[f].n}</span></button>`)}</div>
        ${chosen && html`<div class="fgk" role="status"><p>${chosen.d}</p><p><b>${chosen.s}</b>按住看落點，放開施放</p></div>`}`}
        ${c.boss ? html`<button class="b mt advance" onClick=${()=>{sfx("ok");c.act("go");}}>開打</button>` : html`<${Dots}>等房主開打<//>`}
      <//>`;
    }
    if (g.ph === "end") {
      const mine=!c.local && !c.sess.screen && g.tab?.find(r=>r.id===me);
      const gap=g.A && g.sc ? Math.abs(g.sc[0]-g.sc[1]) : 0;
      const why=g.inactive?.length ? "沒出手，排最後。" : g.A && g.sc && !g.forfeit ?
        `${teamName(c.S,0)} ${g.sc[0]}、${teamName(c.S,1)} ${g.sc[1]}，${gap ? teamName(c.S,Number(g.sc[0]>g.sc[1]))+"少 "+gap+" 蓋" : "同蓋免喝"}。` : reason(c,g,"瓶蓋最少。");
      return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : noLoss(c,g,"平手，沒人喝")} p=${why}/>${mine && mine.ko!=null && html`<p class="c">你放倒 ${mine.ko} 人。</p>`}<${Awards} c=${c} kind="brawl" v=${r => `${r.cap} 瓶蓋 · 放倒 ${r.ko} 人`}/><${Next} c=${c} t="再一局"/><//>`;
    }
    // 比賽中先讓舞台依序備好每張本人頭像。
    for(const p of c.S.players) if(p.on) c.pic(p.av);
    return html`<${Arcade} c=${c} kind="brawl" key=${g.seed}/>`;
  },
  slide(c) {
    const { g } = c;
    if (c.local && g.waitCup) return html`<${Gap}/><${Pan}><h2 class="c">${c.raw(g.t)}，第${1 + Math.floor(g.k/g.order.length)}杯</h2><button class="b" onClick=${() => c.act("cupReady")}>開始</button><//>`;
    if (g.ph !== "end") return html`<${Arcade} c=${c} kind="slide" key=${g.seed}/>`;
    const ranks=places("slide",g,g.tab.map(q=>q.id));
    const why = g.tab.some(r => r.idle) ? g.A && !c.S.only ? "比全隊平均。" : "沒出手先墊底。" : "";
    return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.botLast ? verdictTitle(c,g) : g.lose.length ? null : "同分，沒人喝"} p=${g.botLast ? reason(c,g) : why}/>
      ${g.A && g.display && !c.S.only && html`<div class="slideAvg">隊平均　${g.display.map((n,i)=>teamName(c.S,i)+" "+n+" 分").join("　")}</div>`}
      <div class=${g.tab.length > 6 ? "slideRanks many" : "slideRanks"}>${g.tab.map((r,i) => html`<div key=${r.id}>
        <small>第${ranks[i]}名</small>
        ${g.A && html`<small class=${"t"+side(g,r.id)}>${teamName(c.S,side(g,r.id))}</small>`}
        <span>${c.raw(r.id)}</span><b>${r.idle ? "未推 " : ""}${r.n}分</b>
        ${g.lose.includes(r.id) && html`<strong>${c.P(r.id)?.dry ? "飲料" : "喝"}</strong>`}
      </div>`)}</div>
      ${!c.sess.screen && g.log?.length>0 && html`<section class="slideBook"><h3>掉桌紀錄</h3>
        ${g.log.map((q,i)=>html`<p key=${i}>第${q.round+1}輪　${q.minus?c.raw(q.by)+" 撞掉 "+c.raw(q.id):c.raw(q.id)+(q.old?" 撞掉自己的杯":" 自己滑出桌")}　${q.lost+q.minus?"−"+(q.lost+q.minus)+" 分":"這杯 0 分"}</p>`)}
      </section>`}
      <${Next} c=${c} pending=${c.sipPending} t="再滑一局"/><//>`;
  },
  splash(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Arcade} c=${c} kind="splash" key=${g.seed}/>`;
    return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.botLast?verdictTitle(c,g):null} p=${g.botLast || !g.lose.length ? "" : g.A ? GAMES.splash.teamRule : g.tab.some(r=>r.idle) ? "沒操作排最後。" : g.lose.length>1 ? "並列最低分，各喝一口。" : "最低分喝一口。"}/><${Awards} c=${c} kind="splash" rows=${g.tab} v=${r => `${r.k} 分`}/><${Next} c=${c} t="再潑一場"/><//>`;
  },
  tank(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Arcade} c=${c} kind="tank" key=${g.seed}/>`;
    const summary=g.A && g.sc ? "總分"+"　"+teamName(c.S,0)+" "+g.sc[0]+" 比 "+g.sc[1]+" "+teamName(c.S,1) :
      g.inactive?.length ? "沒出手，排最後。" : g.lose.length ? "最低 "+Math.min(...g.tab.map(r=>r.n))+" 分" : "";
    return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : noLoss(c,g,"平手，沒人喝")} p=${summary}/><${Awards} c=${c} kind="tank" rows=${g.tab} v=${r => `${r.n} 分`}/><${Next} c=${c} t="再轟一場"/><//>`;
  },
  gun(c) {
    const { g, me } = c, tn = i => teamName(c.S, i), L = Object.keys(g.tms || {}).filter(i => c.P(i));
    if (g.ph === "ready") return html`<${Gap}/><${Pan} c><h2>${g.nt ? c.boss ? "確認隊伍" : c.sess.screen ? "隊伍分好了" : "看看你在哪隊" : "各打各的"}</h2><p>地圖是<b>${GMAPS[g.map].n}</b>，${GMAPS[g.map].s}。</p>${g.nt > 0 && html`<div class=${"tms mt gt" + g.nt}>${Array.from({ length: g.nt }, (_, i) => html`<div class=${"t" + i}><b>${tn(i)}</b>${L.filter(p => g.tms[p] === i).map(p => html`<span class=${p === me ? "mine" : ""}><img width="32" height="32" alt="" src=${c.pic(c.outfit?.(p) || c.P(p).av)}/>${c.raw(p)}</span>`)}${!L.some(p => g.tms[p] === i) && html`<span style="opacity:.65">尚未入隊</span>`}${!g.fix && g.tms[me] !== i && !c.sess.screen && html`<button onClick=${() => { sfx("tick"); c.act("team", i); }}>換來這隊</button>`}</div>`)}</div>`}${c.boss ? html`<button class="b mt advance" onClick=${() => { sfx("ok"); c.act("go"); }}>開打</button>${g.nt > 0 && !g.fix && c.ids.length > 2 && html`<button class="b pap sm mt" onClick=${() => { sfx("shake"); c.act("mix"); }}>重新打散</button>`}` : html`<${Dots}>等房主開打<//>`}<//>`;
    return actionResult(c,"gun","分","再打一場");
  },
  sumo(c) { return actionResult(c,"sumo","分","再撞一場"); },
  floor(c) { return actionResult(c,"floor","踩空","再踩一盤"); },
  dodge(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Arcade} c=${c} kind="dodge" key=${g.seed}/>`;
    const score = g.A || g.nt===3 ? g.sc.map((n,i)=>teamName(c.S,i)+" "+n).join(" 比 ")+"。" : "";
    const p = !g.tab.length ? "上場的人都斷線了，這局不算。" : score + (g.lose.length ? g.A ? "" : g.inactive?.length ? "沒操作排最後。" : "最低分喝一口，並列一起喝。" : g.botLast || g.teamTie ? "" : "同分免喝。");
    return html`<${Gap}/><${Pan}><${Res} c=${c} p=${p}/><${Awards} c=${c} kind="dodge" v=${r => `打中 ${r.score ?? r.k} 球`}/><${Next} c=${c}/><//>`;
  },
  race2(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Arcade} c=${c} kind="race2" key=${g.seed}/>`;
    const note = g.tab.some(r=>r.idle) ? "沒操駕的並列最後。" : g.tab.some(r=>!r.time) ? "未送達的比跑了多遠。" : "";
    const p = note + (g.sums ? "名次合計　"+teamName(c.S,0)+" "+g.sums[0]+"，"+teamName(c.S,1)+" "+g.sums[1]+"。" : "") +
      (g.botLast ? "電腦墊底，電腦代喝。" : !g.lose.length ? "平手，免喝。" : g.A ? (Number.isInteger(g.front)?"同分看誰先到，":"")+"輸隊每人喝一口。" : note ? "" : "最後到的喝一口");
    const score = r => raceScore(g,r,c.sess.screen);
    return html`<${Gap}/><${Pan}><${Res} c=${c} p=${p}/><${Awards} c=${c} kind="race2" rows=${finalRows("race2",g)} v=${score}/><${Next} c=${c} t="同一條再跑一圈"/><//>`;
  },
  tag(c) { return actionResult(c,"tag","被炸","再點一串"); },
  seat(c) { return actionResult(c,"seat","沒坐到","再搶一次"); },
  snake(c) { const { g } = c; return g.ph === "end" ? html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : noLoss(c,g)} p=${!g.lose.length ? "" : g.A ? "總長較短的隊伍各喝一口。" : g.tab.some(r=>r.idle) ? "沒操作排最後。" : "收鍋時最短的各喝一口。"}/><${Awards} c=${c} kind="snake" v=${r => `${r.n} 節`}/><${Next} c=${c} t="再鑽一鍋"/><//>` : html`<${Arcade} c=${c} kind="snake" key=${g.seed}/>`; },
  raid(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Raid} c=${c} key=${g.seed}/>`;
    const win = g.how === "win";
    return html`<${Gap}/><${Pan}><${Res} c=${c} h=${win ? "打倒魔王，沒人喝" : null} p=${win ? "" : g.hearts ? `魔王剩 ${g.hp} 滴血，出力最少的喝。` : "愛心用完，出力最少的喝。"}/><${Awards} c=${c} kind="raid" rows=${g.tab} v=${r => `${r.n ?? r.d} 分 · 打 ${r.h} 擋 ${r.g}`}/><${Next} c=${c} t="再打一隻"/><//>`;
  },
  haunt(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Haunt} c=${c} key=${g.seed}/>`;
    return html`<${Gap}/><${Pan}><${Res} c=${c} p=${g.lose.length ? g.ev?.got?.length ? "被鬼追上了。" : "十題結束，離鬼最近。" : "大家同距離，免喝。"}/><${Awards} c=${c} kind="haunt" rows=${g.tab} v=${r => `${r.dead ? "被抓" : `離鬼 ${r.n} 格`}，答對 ${r.ok} 題`}/><${Next} c=${c} t="再住一晚"/><//>`;
  },
  shout(c) { const { g } = c; if (g.ph !== "end") return html`<${Arcade} c=${c} kind="shout" key=${g.seed}/>`; const T = !!g.A, rows = g.order.map(id => ({ id, n: g.tab?.[id]?.[0] || 0, l: g.tab?.[id]?.[1] || 0 })).sort((a, b) => a.l - b.l || b.n - a.n); return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.void ? "大家都斷線了，這局不算" : g.lose.length ? null : T ? "兩間廚房一樣快，碰個杯" : "零失誤打烊，沒人喝"} p=${g.void ? "" : T ? `${g.quit ? "有一隊的人都斷線了，留下來的那隊贏。" : g.lose.length ? "平均每人出菜比較少的那隊喝。" : ""}${teamName(c.S, 0)} ${g.A.length} 人出 ${g.sc[0]} 道，${teamName(c.S, 1)} ${g.B.length} 人出 ${g.sc[1]} 道` : g.win < 0 ? `出了 ${g.sc[0]} 道，漏了 ${g.miss[0]} 張單，客人翻桌了，漏單最多的喝。` : `${g.lose.length ? "漏單最多的喝。" : ""}準時打烊，出了 ${g.sc[0]} 道${g.hi ? g.sc[0] > g.hi ? "，破本桌紀錄！" : `，本桌紀錄 ${g.hi} 道` : ""}`}/>${!g.void && html`<${Awards} c=${c} kind="shout" rows=${rows} v=${r => `${r.n} 道${r.l ? `，漏 ${r.l}` : ""}`}/>`}<${Next} c=${c} t="再開一餐"/><//>`; },
  tug(c) { const { g, me } = c; return g.ph === "end" ? html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : g.botLast ? "拉贏了" : "拉成平手，碰個杯"} p=${g.rows ? "比每個人的力氣。" : g.quit ? "有一隊離席了。" : g.avg ? "平均力氣 "+g.avg.join(" 比 ")+(g.edge ? "，"+tieWord(g.edge.by) : "") : ""}/>${!g.void && html`<${Awards} c=${c} kind="tug" rows=${[...g.A, ...g.B].map(id => ({ id, n: g.taps[id] || 0 })).sort((a,b)=>Number(side(g,b.id)===g.winner)-Number(side(g,a.id)===g.winner) || b.n-a.n)} v=${r => `${r.n} 分力`}/>`}<${Next} c=${c} t="再拉一次"/><//>` : html`<${Arcade} c=${c} kind="tug" key=${g.seed}/>`; },
};
// 舊局只剩判決時，沿用共用結算，不讀已清掉的明細。
for (const [k,field] of Object.entries({draw:"rows",sheep:"log",spy:"out",stroke:"ink",fib:"box",gate:"pt",tug:"taps"})) {
  const Game=VIEW[k];
  VIEW[k]=c=>c.g.ph==="end" && !c.g[field] ? html`<${RoundSummary} c=${c}/>` : html`<${Game} ...${c}/>`;
}
function TrayResult({c}) {
  const {g,me}=c, rows=g.top||[], last=rows[rows.length-1];
  const prior=last && [...rows].reverse().find(([i])=>!g.lose.includes(i) && !g.idle?.[i]);
  let gap="";
  if(g.lose.length && !g.void) {
    if(g.A && g.display) {
      // 與畫面顯示的兩隊精度一致。
      const [a,b]=g.display.map(s=>s.split("·").map(v=>parseFloat(v)));
      const cups=a[0]-b[0];
      gap="差 "+Math.abs(cups || a[1]-b[1]).toFixed(2)+(cups?" 杯。":" 秒。");
    }
    else if(g.A) gap="";
    else if(g.idle?.[last?.[0]]) gap="未出手排最後";
    else if(prior) {
      const cups=Math.floor(prior[1]/10000)-Math.floor(last[1]/10000);
      if(prior[1]===last[1] && g.held) gap="各杯合計差 "+((g.held[prior[0]]-g.held[last[0]])/100).toFixed(2)+" 秒";
      else gap="差 "+(cups?cups+" 杯":((prior[1]-last[1])/100).toFixed(2)+" 秒")+" 就追平"+c.raw(prior[0]);
    }
  }
  const ranks=places("tray",g,rows.map(r=>r[0]));
  return html`<${Gap}/><${Pan} kind="trayResult">
    <${Res} c=${c} h=${g.lose.length?null:"平手，沒人喝"} p=${gap}/>
    <div class="trayList">${rows.map(([i,n],index)=>html`
      <div class=${(g.lose.includes(i)?"lost ":"")+(i===me?"mine":"")}>
        <b>第${ranks[index]}名　${g.bottom?.includes(i)?lastMark(c,g,i,!!g.A)+" ":""}${g.A?html`<i class=${side(g,i)===0?"blue":"red"}></i>`:null}${i===me&&!c.local?"你 · ":""}${c.raw(i)}</b>
        <span>${g.idle?.[i]?"未出手":GAMES.tray.fmt(n)}</span>
      </div>`)}</div>
    <${Next} c=${c}/>
  <//>`;
}
VIEW.tray=c=>c.g.ph==="end"?html`<${TrayResult} c=${c}/>`:html`<${Arcade} c=${c} kind="tray" key=${(c.local?c.me:"x")+c.g.seed}/>`;
for (const k of ["rush", "run", "roach", "catch", "stack", "bang", "order"]) VIEW[k] = c => { const { g, me } = c; return g.ph === "end" ? html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : noLoss(c,g,k==="rush" && g.A && !c.S.only?"平均同分，免喝":"平手，沒人喝")} p=${(g.lose.length ? !g.A && k==="run" && g.lose.some(id=>g.noJump?.[id]) ? "沒起跳，排最後。" : g.A && !c.S.only ? k==="run" ? "整隊總距離最短的喝。" : ["rush","catch","order","roach"].includes(k) && g.avg ? "平均差 "+Math.round(Math.abs(g.avg[0]-g.avg[1])*100)/100+" 分。" : "平均成績比較低的那隊喝。" : k === "run" ? "跑最短的喝，同距離比誰摔得少。" : g.lose.some(id=>g.idle?.[id])?"未出手排最後。": k==="tray"?"先比剩杯數，同杯比撐多久。":k==="rush"?"一關一分，同分先完成的贏。":k==="roach" && g.v?.[g.lose[0]]!=null?g.v[g.lose[0]]+" 分墊底。":`${GAMES[k].why}的喝。` : ["rush","catch","order","roach"].includes(k) && g.avg ? "隊平均　"+g.avg.map((v,i)=>teamName(c.S,i)+" "+v).join("　") : "")}/>${!g.void && html`<${Awards} c=${c} kind=${k} rows=${finalRows(k,g)} v=${r => k === "run" ? runText(g,r) : miniText(k,g,r)}/>`}<${Next} c=${c}/><//>` : k !== "run" && k !== "stack" && !(k === "bang" && c.S.only) && !g.ids.includes(me) ? html`<${Watch} c=${c}/>` : html`<${Arcade} c=${c} kind=${k} key=${(c.local ? me : "x") + g.seed}/>`; };
function Fighter({ f }) { const r = useRef(), ok = useViews(); useEffect(() => { if (!ok) return; const c = r.current, d = Math.min(3, devicePixelRatio || 1); c.width = 130 * d; c.height = 92 * d; const x = c.getContext("2d"); x.scale(d, d); x.translate({ shrimp: 74, wok: 56, bottle: 63, chop: 68 }[f], { shrimp: 48, wok: 40, bottle: 45, chop: 46 }[f]); AR.drawFighter(x, f, 0, { s: { shrimp: .92, wok: 1.05, bottle: 1.4, chop: 1.2 }[f], a: .45 }); }, [f, ok]); return html`<canvas ref=${r} style="width:130px;height:92px"/>`; }

// ── 畫板 ── 座標固定 1000×1000，筆畫一小段一小段送
export { INKS };
// 有些瀏覽器會給空的清單，那就用事件本身
export const moves = e => { const L = e.getCoalescedEvents?.(); return L?.length ? L : [e]; };
// 連線的一小段 { k: 第幾筆, h: 顏色, w: 粗細, p: 座標 } 換成畫得出來的格式；同一段只換一次，倒過的色才記得住
const seg = new WeakMap(), arr = m => { let a = seg.get(m); if (!a) seg.set(m, a = [m.h, m.w, ...m.p]); return a; };
export function paintFace(e) {
  const eyes = e === 4 ? "M7 10l5 3 -5 2M25 10l-5 3 5 2" : "M7 14q2 -6 5 0M20 14q2 -6 5 0";
  return html`<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="16" cy="16" r="14" fill="#ffd258" stroke="none"/><path d=${eyes}/><path d="M9 18Q16 22 23 18C22 28 10 28 9 18Z" fill="currentColor"/></svg>`;
}
function Gain({c,entry}) {
  if(!entry.gain) return null;
  const order=entry.hits?[entry.t,...entry.hits]:Object.keys(entry.gain);
  return html`<div class="paintGain" data-count=${order.length}>${order.map(i=>html`<span class=${i===c.me?"mine":""}>${c.nm(i)}${i===entry.t?" · 畫家":""}<b>+${entry.gain[i]}</b></span>`)}</div>`;
}
function Pad({ c, my, md = 0, onInk }) {
  const hid = my && md === 1, one1 = my && md === 2;
  const cv = useRef(), st = useRef(null); if (!st.current) { const L = [...(c.sess.ink || [])]; st.current = { ink: L, k: Math.max(0, ...L.map(s => s.k || 0)) }; }
  // 只在這支手機留本局畫稿，不把整本畫塞進房間狀態。
  useLayoutEffect(()=>{
    if (c.g.ph==="recap" && st.current.ink.length) (c.sess.gallery ||= [])[c.g.i]=st.current.ink.map(arr);
  },[c.g.ph]);
  const pen = usePen(), [n, setN] = useState(st.current.ink.length), num = () => setN(st.current.ink.length);
  const ctx = () => !tableHidden() && cv.current?.getContext("2d"), last = () => { const x = ctx(), L = st.current.ink; if (x) paint(x, cv.current.width / 1000, L.map(arr), { from: L.length - 1 }); }, all = () => { const x = ctx(); if (!x) return; x.fillStyle = "#fffdf6"; x.fillRect(0, 0, cv.current.width, cv.current.height); if (!hid) paint(x, cv.current.width / 1000, st.current.ink.map(arr)); };
  const wipe = m => { const I = st.current; if (m === "clear") I.ink = []; else { const k = I.ink.at(-1)?.k; I.ink = I.ink.filter(s => s.k !== k); } all(); num(); };
  useLayoutEffect(() => { const fit = () => { const el = cv.current, b = el.parentNode, s = Math.floor(Math.min(b.clientWidth, b.clientHeight)); if (s < 40) return; el.style.width = el.style.height = s + "px"; b.style.setProperty("--s", s + "px"); el.width = el.height = Math.round(s * Math.min(2, devicePixelRatio || 1)); all(); }, o = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); }); let raf = 0; o.observe(cv.current.parentNode); fit(); const restore = canvasLoop(cv.current, () => { all(); return false; }); const ready=()=>onInk?.(st.current.ink.some(m=>m.w>=0 && m.h!==6));
    ready();
    const off = c.sess.on("ink", m => {
      if (m.all) { st.current.ink = [...m.all]; all(); num(); ready(); }
      else if (m.c) { wipe(m.c); ready(); }
      else { st.current.ink.push(m); m.w ? last() : all(); if (m.w>=0 && m.h!==6) onInk?.(true); }
    }); return () => { restore.stop(); cancelAnimationFrame(raf); o.disconnect(); off(); }; }, []);
  useLayoutEffect(() => {
    if (!my) return; const el = cv.current; let buf = null, at = null, hd = null, id = null; const pt = e => { const b = el.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 1000, (e.clientY - b.top) / b.height * 1000].map(v => Math.max(0, Math.min(1000, Math.round(v)))); };
    const put = p => { const s = { k: st.current.k, h: hd[0], w: hd[1], p }; st.current.ink.push(s); c.sess.send({ t: "ink", canvas:c.g.canvas, ...s }); }, flush = () => { if (!buf || buf.length < 2) return; put(buf); buf = [...at]; }, line = p => one(el.getContext("2d"), el.width / 1000, [...hd, ...p]);
    let tm;
    const dn = e => { if (id !== null) return; e.preventDefault(); if (md === 2 && st.current.ink.length) { sfx("bad"); return; } st.current.k++; hd = pen.head(); at = pt(e); if (!hd[1]) { sfx("pour"); put(at); all(); num(); pen.set(o => ({ ...o, m: "pen" })); return; } id = e.pointerId; el.setPointerCapture(id); buf = [...at]; tm = setInterval(() => buf.length > 3 && flush(), 90); line(at); }, mv = e => { if (!buf || e.pointerId !== id) return; for (const q of moves(e)) { const p = pt(q); if (Math.hypot(p[0] - at[0], p[1] - at[1]) < 4) continue; line([...at, ...p]); buf.push(...p); at = p; } }, up = e => { if (e.pointerId !== id) return; clearInterval(tm); flush(); buf = id = null; all(); num(); };
    const ev = { pointerdown: dn, pointermove: mv, pointerup: up, pointercancel: up }; for (const k in ev) el.addEventListener(k, ev[k]); return () => { clearInterval(tm); flush(); for (const k in ev) el.removeEventListener(k, ev[k]); };
  }, [my]);
  const tool = a => { sfx("tap"); const m = a ? "clear" : "undo"; wipe(m); c.sess.send({ t: "ink", canvas:c.g.canvas, c: m }); };
  return html`<div class="pad"><canvas ref=${cv} aria-label="畫布"/>${hid && html`<${Dark} n=${new Set(st.current.ink.map(s => s.k)).size}/>`}${one1 && html`<span class="nop dkn">${n ? "一筆畫完了，不滿意可以清空重來" : "手指放開就不能再畫"}</span>`}</div>${my && html`<div class="tray"><${Tools} pen=${pen} n=${n} back=${tool} md=${md}/></div>`}`;
}

// ── 3D 道具跟著局面走 ── first 表示剛進來，不補播動畫
export const SCENE = {
  liar(s) { s.set("idle"); },
  bowl(s) { s.set("idle"); },
  gate(s) { s.set("idle"); },
  nine(s) { s.set("idle"); },

  bottle(s, g, c, first) { s.set("bottle"); if (g.ph === "spin" && s.P.k !== g.r) { s.P.k = g.r; s.spinTo(g.t, g.turns, Math.max(.05,2.2-(c.sess.now()-g.since)/1000)); } else if (g.ph==="choose" || g.ph==="card" || g.ph==="ready" && g.count) s.pointAt(g.t||g.from); },
  bomb(s, g, c, first) { if (g.ph === "set" && s.P?.gone) s.mode = ""; s.set("bomb"); s.bombLit(g.ph === "run"); if (g.ph === "end") { if (!s.P.gone) { s.P.gone = 1; if (!first) { const prop = s.P; pauseBand(680); s.cue(.12, () => {}).then(() => { if (s.P === prop) s.boom(); }); } } } else s.bombTo(g.t); },
  sheep(s) { s.set("idle"); },
  mine(s) { s.set("idle"); },
  shrimp(s) { s.set("idle"); },
};
export const SIPWAIT = { sneak: g => sneak.sipWait(g), sheep: 2100, likely: OPEN + 500, never: OPEN + 500, minor: OPEN + 500, far: 0, fib: g => (GAMES.fib.reveal?.(g) || 0), splash: 650, race2: 650, floor: 650, dodge: 650, gun: 500, slide: 650, bowl: 0, gate: 350, king: 900, bomb: 950, mine: 1500, shrimp: 500, liar: 500, brawl: 500, tag: 700, seat: 700, sumo: 500, snake: 600, tug: 500, shout: 500, gossip: 3200 };

// 使用既有成績單，只換各款的分數與理由。
function actionResult(c,kind,unit,again) {
  const g = c.g;
  if (g.ph !== "end") return html`<${Arcade} c=${c} kind=${kind} key=${g.seed}/>`;
  const gun = kind === "gun", team = g.nt || g.A;
  const score = r => g.inactive?.includes(r.id) ? "未出手" : kind==="seat" ? (r.rd===99?(team?"守住勝局":"最後坐到"):"第 "+r.rd+" 輪淘汰") : kind==="sumo" ? r.pt+" 分 · 落桌 "+r.misses+" 次" : gun ? `放倒 ${r.k} 次 · 倒下 ${r.d} 次` : `${unit} ${r.misses ?? r.falls ?? 0} 次`;
  const text = g.forfeit ? "對手離席，留場方獲勝。" : !g.lose.length ? "" : g.inactive ? "未出手算墊底。" : kind==="floor" && team ? "輸的整隊各喝一口。" : kind==="seat" ? (team?"輸的那隊各喝一口。":"第一輪沒坐到的人喝一口。") : g.lose.length ? (team ? "整隊" : "") + (gun || kind==="sumo" ? "最低分" : unit+"最多次") + "喝一口。" : "";
  const title = g.lose.length || g.forfeit ? null : noLoss(c,g,"平手，沒人喝");
  const teamScore=(v,i)=>{
    if (kind==="seat" && !g.forfeit && Number.isInteger(g.winner) && g.winner>=0)
      return g.winner===i ? "最後坐到" : "沒搶到";
    if (gun || kind==="sumo") return v+" 分";
    return (kind==="seat" ? v : -v)+" 次";
  };
  const spared = (threeCup(c.S) || gun && g.nt===3) && !g.void && !g.lose.length && !g.botLast;
  return html`<${Gap}/><${Pan}>${spared ? html`<div role="status" class="c"><h2>並列墊底，免喝</h2>${threeCup(c.S) && html`<${TrioPt} c=${c}/>`}</div>` : html`<${Res} c=${c} h=${title} p=${text}/>`}
    ${team && !(kind==="seat" && c.S.cup) && !threeCup(c.S) && g.sc && html`<div class="gsc actionScore">${g.sc.map((v,i)=>html`<span class=${"t"+i}>${teamName(c.S,i)}<b>${teamScore(v,i)}</b></span>`)}</div>`}
    <${Awards} c=${c} kind=${kind} v=${score}/><${Next} c=${c} t=${again}/><//>`;
}
