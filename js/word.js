// 三款靠嘴巴和手指的遊戲：唬爛大王、以訛傳訛、暗號點菜
import { html, useState, useEffect, useRef, useLayoutEffect } from "../vendor/preact.js";
import { longStroke, hitWord, badClue, CLUES, INK_MAX } from "../shared/games.js";

import { useVote } from "./voteview.js";
import { teamName } from "../shared/engine.js";
import { moves, Pan, Gap, Q, Dots, Wait, People, Next, Res, Late, Text, Zh, useDraft } from "./play.js";
import { draft, draftKey, saveDraft } from "./net.js";
import { sfx, buzz } from "./audio.js";
import { canvasLoop, tableHidden } from "./fx.js";
import { Keep, keep } from "./keep.js";
import { one, paint as ink, replay, usePen, Tools } from "./ink.js";

// 倒數。歸零的時候叫一次 zero
export function useLeft(c, zero) {
  const end = c.g.endAt || 0, [n, set] = useState(() => Math.max(0, Math.ceil((end - c.sess.now()) / 1000))), z = useRef(); z.current = zero;
  useEffect(() => {
    if (!end) return;
    let timer;
    const tick = () => {
      const ms = end - c.sess.now(), v = Math.max(0, Math.ceil(ms / 1000));
      set(o => { if (v !== o && v < 6 && v > 0) sfx("tick"); return v; });
      if (!v) { z.current?.(); return; }
      timer = setTimeout(tick, ms - (v - 1) * 1000 + 1);
    };
    tick();
    return () => clearTimeout(timer);
  }, [end]);
  return n;
}
export const Clock = ({ c }) => { const n = useLeft(c); return c.g.endAt > 0 && html`<${Clk} n=${n}/>`; };
export const Clk = ({ n }) => html`<b class=${"clk" + (n < 11 ? " hot" : "")} role="timer" aria-label=${`剩 ${n} 秒`}>${n}</b>`;

// ── 以訛傳訛 ── 筆畫格式 [顏色, 粗細, x, y, x, y…]，座標 0 到 1000
const wipe = el => { const x = el.getContext("2d"); x.fillStyle = "#fffdf6"; x.fillRect(0, 0, el.width, el.height); return x; };
const square = (el, max, draw) => { const b = el.parentNode, s = Math.floor(Math.min(b.clientWidth, b.clientHeight, max)); if (s < 40) return; el.style.width = el.style.height = s + "px"; el.parentNode.style.setProperty("--s", s + "px"); const w = Math.round(s * Math.min(2, (devicePixelRatio || 1) * (+document.documentElement.classList.contains("tvon") && +document.documentElement.style.getPropertyValue("--tv") || 1))); if (el.width !== w) el.width = el.height = w; draw(); };
// 看別人畫的。play 會照下筆的順序重播一次
export function Pic({ d, play }) {
  const cv = useRef();
  useEffect(() => {
    const el = cv.current, all = d.reduce((n, s) => n + s.length, 0) || 1;
    const start = performance.now(), duration = play && !matchMedia("(prefers-reduced-motion: reduce)").matches ? Math.min(2400, 500 + all * 3) : 0;
    const animation = canvasLoop(el, () => {
      const x = wipe(el), z = el.width / 1000, elapsed = performance.now() - start;
      if (elapsed >= duration) { ink(x, z, d); return false; }
      replay(x, z, d, elapsed / duration);
    });
    const fit = () => square(el, 900, animation.refresh), o = new ResizeObserver(fit);
    o.observe(el.parentNode); fit();
    return () => { o.disconnect(); animation.stop(); };
  }, [JSON.stringify(d).length, play]);
  return html`<div class="pad"><canvas ref=${cv} role="img" aria-label="畫"/>${!d.length && html`<span class="nop">這個人沒畫出來</span>`}</div>`;
}
// 點太多就把每一筆抽稀，直到送得出去
const thin = (s, e) => { const o = [s[0], s[1], s[2], s[3]]; for (let i = 4; i < s.length; i += 2) if (i >= s.length - 2 || Math.hypot(s[i] - o[o.length - 2], s[i + 1] - o[o.length - 1]) >= e) o.push(s[i], s[i + 1]); return o; };
const pack = (L, cap = INK_MAX) => { let o = L.slice(-300); for (let e = 8; e < 400; e *= 1.4) { if (o.reduce((n, s) => n + s.length, 0) <= cap) break; o = L.slice(-300).map(s => thin(s, e)); } while (o.reduce((n, s) => n + s.length, 0) > cap) o.pop(); return o; };
export const Dark = ({ n }) => html`<span class="nop dkn">${n ? `畫了 ${n} 筆，自己看不到` : "放開手指，線就不見"}</span>`;
export function Sketch({ c, see, p = "把這句話畫出來", btn = "畫好了，傳下去", tip, cap = INK_MAX, blind }) {
  const dk = draftKey(c), [old] = useState(() => { const d = draft(dk); return Array.isArray(d) ? d : []; }), cv = useRef(), L = useRef(old), sent = useRef(false), [n, setN] = useState(old.length), pen = usePen();
  const live = useRef(null), paint = () => { const x = wipe(cv.current); if (!blind) ink(x, cv.current.width / 1000, L.current); }, send = () => { /* 時間到的時候手指還沒放開，那一筆也算 */ if (sent.current) return; if (live.current) { L.current.push(live.current); live.current = null; } if (!L.current.length) return; sent.current = true; sfx("ok"); c.act("ink", pack(L.current, cap)); }, left = useLeft(c, send);
  useEffect(() => { const el = cv.current, o = new ResizeObserver(() => square(el, 900, paint)); o.observe(el.parentNode); square(el, 900, paint); let cur = null, id = null; const pt = e => { const b = el.getBoundingClientRect(); return [Math.round((e.clientX - b.left) / b.width * 1000), Math.round((e.clientY - b.top) / b.height * 1000)].map(v => Math.max(0, Math.min(1000, v))); };
    const dn = e => { if (cur) return; e.preventDefault(); id = e.pointerId; el.setPointerCapture(id); cur = [...pen.head(), ...pt(e)]; if (!cur[1]) { const s = cur; cur = null; L.current.push(s); setN(L.current.length); sfx("pour"); paint(); saveDraft(dk, pack(L.current)); return; } live.current = cur; one(el.getContext("2d"), el.width / 1000, cur); }, mv = e => { if (!cur || e.pointerId !== id) return; for (const q of moves(e)) { const p = pt(q), k = cur.length; if (Math.hypot(p[0] - cur[k - 2], p[1] - cur[k - 1]) < 5) continue; one(el.getContext("2d"), el.width / 1000, [cur[0], cur[1], cur[k - 2], cur[k - 1], ...p]); cur.push(...p); } }, up = e => { if (!cur || e.pointerId !== id) return; if (live.current) L.current.push(cur); live.current = cur = null; setN(L.current.length); paint(); saveDraft(dk, pack(L.current)); };
    const ev = { pointerdown: dn, pointermove: mv, pointerup: up, pointercancel: up }; for (const k in ev) el.addEventListener(k, ev[k]); return () => { o.disconnect(); for (const k in ev) el.removeEventListener(k, ev[k]); }; }, []);
  const back = all => { sfx("tap"); if (all) L.current = []; else L.current.pop(); setN(L.current.length); paint(); saveDraft(dk, L.current); };
  return html`<div class="two2"><div class="ch1"><p>${p}</p><h2>${see}</h2>${!c.local && html`<${Clk} n=${left}/>`}</div><div class="pad"><canvas ref=${cv} aria-label="畫布"/>${blind && html`<${Dark} n=${n}/>`}</div><div class="tray">${tip}<${Tools} pen=${pen} n=${n} back=${back} md=${blind ? 1 : 0}/><button class="b mt" disabled=${!n} onClick=${send}>${btn}</button></div></div>`;
}
function Guess({ c, d, hint }) { const [t, set] = useDraft(c), sent = useRef(false), go = () => { if (sent.current || !t.trim()) return; sent.current = true; sfx("ok"); c.act("text", t); }, n = useLeft(c, go); return html`<div class="two2"><div class="ch1"><p>${hint||"這張在畫什麼？"}</p><h2>用一句話寫下來</h2>${!c.local && html`<${Clk} n=${n}/>`}</div><${Pic} d=${d} /><div class="tray"><div class="join"><input class="in" maxlength="24" placeholder="例：阿嬤騎著豬去上班" aria-label="你覺得這張在畫什麼" value=${t} onInput=${e => set(e.target.value)} onKeyDown=${e => e.key === "Enter" && !e.isComposing && go()}/><button class="b" style="flex-basis:104px" disabled=${!t.trim()} onClick=${go}>${c.g.i+1===c.g.n?"交卷":"傳下去"}</button></div></div></div>`; }
function Start({c,hint}) {
  const [t,set]=useDraft(c), send=()=>{if (t.trim()) c.act("text",t);}, n=useLeft(c,send);
  return html`<${Gap}/><${Pan} c><${Clk} n=${n}/><p>${hint}</p><h2>寫一句讓人畫</h2>
    <input class="in mt" maxlength="24" placeholder="例如阿嬤騎著豬去上班" value=${t} onInput=${e=>set(e.target.value)}
      onKeyDown=${e=>e.key==="Enter" && !e.isComposing && send()}/>
    <button class="b mt" disabled=${!t.trim()} onClick=${send}>傳下去</button><//>`;
}
const Pass = ({ c, t }) => { const n = useLeft(c); return html`<${Gap}/><${Pan} c>${!c.local && html`<${Clk} n=${n}/>`}<h2>${t}</h2><${Wait} c=${c} open=${false}/><//>`; };
// 翻過的本子留在自己手機上，最後才存得成圖

const bookNo=(g,i)=>(g.bookNos?.[i]||i+1)+" 號本";
const bookPic = (c, b) => ({ t: "以訛傳訛", s: `${c.raw(b[0][0])} 的本子`, L: b.map((x, i) => Array.isArray(x[1]) ? { who: `${c.raw(x[0])} 畫的`, d: x[1] } : { who: `${c.raw(x[0])} ${i ? "看著畫寫下" : "出的題目"}`, t: x[1], hot: i > 0 && i === b.length - 1 }) });
function Books({ c }) {
  const { g, me, sess } = c, [view, setView] = useState(0), [page, setPage] = useState(g.sum[g.winning]?g.winning:0);
  const [busy, setBusy] = useState(false), [retry, setRetry] = useState(false), box = useRef(), stop = useRef();
  useEffect(() => () => stop.current?.(), [g.r]);
  const mine = !c.local && !sess.screen && g.ids.includes(me);
  const ids = g.sum.map((_, i) => i).filter(i => !view || (view === 1 ? g.sum[i][2][0] === me : g.sum[i][2].includes(me)));
  const i = ids[page] ?? ids[0], who = g.sum[i]?.[2];
  const pages=useBooks(c,i==null?[]:[i])[i];
  const choose = (v, j) => {
    stop.current?.(); setBusy(false); setRetry(false);
    setView(v); setPage(j); box.current.scrollTop = 0;
    box.current.scrollIntoView({block:"start"});
  };
  const save = event => {
    const opener = event.currentTarget;
    setBusy(true);
    const fail = () => { stop.current(); setBusy(false); setRetry(true); };
    const timer = setTimeout(fail, 8000);
    const off = sess.on("book", m => {
      if (m.r !== g.r || m.i !== i) return;
      if (!Array.isArray(m.pages) || m.pages.length !== who.length || m.pages.some((x, j) => {
        const drawing = j % 2;
        return x?.[0] !== who[j] || (drawing ? !Array.isArray(x[1]) : typeof x[1] !== "string");
      })) return fail();
      stop.current();
      keep(bookPic(c, m.pages), null, opener).finally(() => setBusy(false));
    });
    stop.current = () => { clearTimeout(timer); off(); stop.current = null; };
    if (sess.send({ t: "book", r: g.r, i }) === false) fail();
  };
  return html`<section class="books" ref=${box}>
    ${mine && html`<div class="bookTabs" role="radiogroup" aria-label="回顧本子">
      ${["全部", "我的那本", "我參與的"].map((t, j) => html`<label key=${j}><input type="radio" name="books" checked=${view === j} onChange=${() => choose(j, 0)}/><span>${t}</span></label>`)}
    </div>`}
    ${!ids.length && html`<p>這次沒有留下這一本</p>`}
    ${!!ids.length && !sess.screen && html`<div class="bookNav">
      ${ids.length > 1 && html`<button onClick=${() => choose(view, (page + ids.length - 1) % ids.length)}>上一本</button>`}
      <label><b>${page + 1} / ${ids.length}</b>
        <select aria-label="直接翻到哪一本" value=${page} onChange=${e => choose(view, +e.currentTarget.value)}>
          ${ids.map((j,n) => html`<option value=${n}>${bookNo(g,j)}　${g.sum[j][0]}</option>`)}
        </select>
      </label>
      ${ids.length > 1 && html`<button onClick=${() => choose(view, (page + 1) % ids.length)}>下一本</button>`}
    </div>`}
    <ul class="sum">${ids.map(j => {
      const [first, final, hands] = g.sum[j];
      return html`<li key=${j} hidden=${!sess.screen && j !== i}><b>${bookNo(g,j)} · ${Zh(first)}</b><i>變成</i><b>${Zh(final)}</b>
        <small>經手人：${hands.map((p,k) => html`${k ? "、" : ""}${p === me && mine ? html`<strong>你</strong>` : c.nm(p)}`)}</small>
        ${j===i && pages && html`<div class="pageStrip">${pages.map(([p,v],k)=>html`<div key=${j+":"+k}>
          <b>${k+1} · ${c.raw(p)} · ${g.scores?.[j]?.[k]||0}票</b>
          ${Array.isArray(v)?html`<${Pic} d=${v}/>`:v}</div>`)}</div>`}
        ${g.printable && !sess.screen && j === i && html`<button class="b pap sm sv" disabled=${busy} onClick=${save}>${busy ? "正在整理圖畫" : retry ? "沒收到完整的本子，重試" : "存這一本"}</button>`}
      </li>`;
    })}</ul>
  </section>`;
}
// 沿用翻本子的訊息，投票時只取已公開的圖文。
function useBooks(c,ids,initial={}){
  const {sess,g}=c, [books,set]=useState(initial);
  useEffect(()=>{
    if(!g.printable&&!g.ballot&&g.stage!=="pick" || ids.every(i=>books[i])) return;
    const off=sess.on("book",m=>{
      if(m.r===g.r&&ids.includes(m.i)) set(prev=>({...prev,[m.i]:m.pages}));
    });
    for(const i of ids) if(!books[i]) sess.send({t:"book",r:g.r,i});
    return off;
  },[g.r,ids.join(",")]);
  return books;
}
function Poll({c,left,mine,album}){
  const {g,me}=c, choice=g.v[me], waiting=g.need.filter(i=>!(i in g.v));
  const books=useBooks(c,g.ballot.map(([i])=>i),album), [zoom,set]=useState(null);
  const can=mine&&!choice&&g.need.includes(me);
  const title=g.ballot.find(([i])=>choice?.[0]===i)?.[1][0][0];
  const vote=(i,j)=>{set(null);c.act("funny",[i,j])};
  return html`<div class="bookPoll"><h2>${choice?"已投 "+bookNo(g,choice[0])+"「"+title+"」第"+(choice[1]+1)+"格":"投最歪的一格"} · ${left} 秒</h2>
    <p>${can?"自己的不能投 · 同票抽一格":"等"+waiting.map(c.raw).join("、")}</p>
    <div>${g.ballot.map(([i,pages])=>html`<section key=${i}>
      <div class="cellGrid" style=${"--cells:"+(pages.length===6?3:Math.min(pages.length,4))}>${pages.map(([t,ok],j)=>{
        const v=t??books[i]?.[j]?.[1], selected=choice?.[0]===i&&choice[1]===j;
        return html`<div key=${j}><button disabled=${!v||c.sess.screen} aria-pressed=${selected} onClick=${()=>set({i,j,v,ok,t:pages[0][0]})}>
          ${Array.isArray(v)?html`<${Pic} d=${v}/>`:v||"讀圖中"}
          <small>${j?j+1+"格":bookNo(g,i)+" · 1格"}${!ok?" · 自己":selected?" · 已投":""}</small></button></div>`;
      })}</div></section>`)}</div>
    ${zoom&&html`<aside class="zoomPage"><b>${bookNo(g,zoom.i)} · ${zoom.t} · 第${zoom.j+1}格 · ${left}秒</b>
      ${Array.isArray(zoom.v)?html`<${Pic} d=${zoom.v}/>`:html`<h2>${zoom.v}</h2>`}<footer><button onClick=${()=>set(null)}>返回</button>
      ${can&&zoom.ok&&html`<button onClick=${()=>vote(zoom.i,zoom.j)}>投這格</button>`}</footer></aside>`}</div>`;
}
function Flip({c}){
  const {g}=c, pages=g.pages||g.cur.map(x=>x[1]), step=Math.min(.7,2.8/pages.length);
  return html`<div class="htBook flipBook">
    <p>${bookNo(g,g.b)} · 第 ${(g.index||0)+1} / ${g.bookCount||g.ids.length} 本</p>
    <h2>${pages[0]}</h2>
    <div class="relay" style=${"--pages:"+Math.max(1,Math.min(3,pages.length-1))+";--rows:"+Math.max(1,Math.ceil((pages.length-1)/3))}>${pages.slice(1).map((v,j)=>html`<section key=${j} style=${`animation-delay:${(.5+j*step).toFixed(2)}s`}>
      ${Array.isArray(v)?html`<${Pic} d=${v}/>`:html`<strong>${v}</strong>`}
      <b>第 ${j+2} 格</b></section>`)}</div></div>`;
}
// 最歪那一格。翻本時看過的直接拿來用，電視不能另外要
function Winner({c,album}){
  const {g}=c, i=g.winning, seen=album[g.bookNos?g.bookNos[i]-1:i];
  const v=useBooks(c,[i],seen&&{[i]:seen})[i]?.[g.page-1]?.[1];
  const won=!g.void&&!g.early&&!g.lose?.includes(g.hero);
  return html`<h2>${c.raw(g.hero)}最歪${won?"，贏了":""}</h2>
    <p>${c.raw(g.by)}出題「${g.sum?.[i]?.[0]||g.topic}」${g.page>1?"，第 "+g.page+" 格變這樣":""}${g.ties>1?" · 同票抽出":""}</p>
    ${g.page>1&&v&&html`<div class="pageStrip winCell"><div>${Array.isArray(v)?html`<${Pic} d=${v}/>`:html`<h2>${v}</h2>`}</div></div>`}`;
}
export function chain(c) {
  const {g,me}=c, left=useLeft(c), mine=g.ids.includes(me) && !c.sess.screen;
  const cache=useRef(null);
  if(!cache.current||cache.current.id!==g.album) cache.current={id:g.album,books:{}};
  if(g.ph==="show"&&g.pages) cache.current.books[g.b]=g.pages.map(v=>["",v]);
  if (g.empty) return html`<${Gap}/><${Pan} c><h2>全桌白卷，沒人喝</h2><${Next} c=${c}/><//>`;
  const hero=g.hero && html`<${Winner} c=${c} album=${cache.current.books} key=${g.ph+g.r}/>`;
  // 舊局面可能只有判定，沒有完整的本子。
  const summary=g.ph==="end" && Array.isArray(g.sum) && g.sum.every(b=>Array.isArray(b?.[2])) ? g.sum : null;
  if (g.ph==="end") return html`<${Gap}/><${Pan} c kind="review">
    <div class="bookVote"><${Res} c=${c}/>
    ${g.by&&!g.blank?.length&&!g.void&&!g.early&&html`<p>${c.raw(g.by)}${g.lose.length?"點"+c.raw(g.lose[0])+"喝":"沒點人"}</p>`}${hero}
    ${g.short&&html`<p>沒收到票</p>`}
    ${g.choice&&summary?.[g.choice[0]]&&html`<p>你投了${bookNo(g,g.choice[0])}「${summary[g.choice[0]][0]}」第${g.choice[1]+1}格</p>`}
    ${summary&&g.scores?.map((counts,i)=>summary[i]&&counts.some(Boolean)&&html`<p class="cellCount"><b>${bookNo(g,i)} · ${summary[i][0]}</b>
      ${counts.map((n,j)=>n>0&&html`<span class="hit">${j+1}格 ${n}票</span>`)}</p>`)}</div>
    ${summary&&html`<${Books} c=${c} key=${g.r}/>`}<div class="bookNext"><${Next} c=${c} t="再傳一輪"/></div><//>`;
  if (g.ph==="show") return html`<${Flip} c=${c} key=${g.r}/>`;
  if (g.stage==="pick") return html`<${Gap}/><${Pan} c>${me!==g.by&&hero}<p>${me===g.by?"點誰喝一口":"等"+c.raw(g.by)+"點名"} · ${left} 秒</p>
    ${me===g.by && html`<div class="pk two">${g.ids.filter(i=>i!==me && i!==g.hero && c.P(i)?.on && !c.P(i).off).map(i=>html`<button class="o" onClick=${()=>c.act("pick",i)}>${c.raw(i)}</button>`)}</div>${hero}`}<//>`;
  if (g.stage==="poll") return html`<${Poll} c=${c} album=${cache.current.books} mine=${mine} left=${left} key=${g.r}/>`;
  const step="第 "+(g.i+1)+" / "+g.n+" 棒", hint=g.fill?c.raw(g.fill)+(g.ph==="draw"?"沒畫":"沒寫")+"，換你補":step;
  if (!mine || me in g.v || g.rest) return html`<${Pass} key=${g.r} c=${c} t=${step+" · "+(g.rest?"白卷，這局旁觀":mine?"交好了":"大家正在接力")}/>`;
  if (g.ph==="write") return html`<${Start} key=${g.r} c=${c} hint=${hint}/>`;
  if (g.ph==="draw") return html`<${Sketch} key=${g.r} c=${c} see=${g.see[1]} p=${hint+" · 只能畫，不能寫字"} btn=${g.i+1===g.n?"畫好了，交卷":"畫好了，傳下去"}/>`;
  return html`<${Guess} key=${g.r} c=${c} hint=${hint} d=${g.see[1]}/>`;
}
// ── 一人一筆 ── 每個人一個顏色，畫完才好抓人
const CREW = ["#d5261c", "#1d6fb8", "#1f8a4c", "#e8940c", "#7a3fa0", "#2a1610", "#e0569b", "#17a3a3", "#8a5a2b", "#8bab1a", "#5b6fd6", "#8d8d8d"];
// 大家共用的畫布。交棒直接顯示完整筆畫
function Shared({ c, my, pen, onPen, hi = -1 }) {
  const cv=useRef(), st=useRef({r:c.g.r,live:[]}), run=useRef(), g=c.g, k=g.ids.indexOf(c.me);
  run.current=()=>{
    const el=cv.current;
    if (!el || tableHidden()) return false;
    const x=wipe(el), z=el.width/1000, S=st.current;
    x.globalAlpha=hi<0?1:.15;
    for (const s of g.ink) if (s[0]!==hi) one(x,z,s,s.length,CREW);
    x.globalAlpha=1;
    if (hi>=0) for (const s of g.ink) if (s[0]===hi) one(x,z,s,s.length,CREW);
    if (!my && S.live.length>3 && g.ph==="draw" && S.r===g.r)
      one(x,z,[g.ids.indexOf(g.t),11,...S.live],S.live.length+2,CREW);
    if (my && pen.current) one(x,z,pen.current,pen.current.length,CREW);
    return false;
  };
  useLayoutEffect(()=>{
    if (st.current.r!==g.r) st.current={r:g.r,live:[]};
    run.current();
    return canvasLoop(cv.current,()=>run.current()).stop;
  },[g.r,g.ink.length,my,k,hi]);
  useEffect(() => { const el = cv.current, fit = () => square(el, 900, () => run.current()), o = new ResizeObserver(fit); o.observe(el.parentNode); fit();
    // 別人正在畫的線，邊畫邊看得到
    const off = c.sess.on("ink", m => { const S = st.current; if (m.all) S.live = m.all.flatMap(q => q.p || []); else if (m.c) S.live = []; else S.live = [...S.live, ...m.p].slice(-1600); run.current(); }); return () => { o.disconnect(); off(); }; }, []);
  useEffect(() => {
    if (!my) return; let sent = 2, tm; const push = () => { const s = pen.current; if (s && s.length > sent) { const p = s.slice(sent, sent + 390); sent += p.length; c.sess.send({ t: "ink", k: 0, h: 0, w: 11, p }); } if (id === null && (!s || s.length <= sent)) clearInterval(tm); }; const el = cv.current; let id = null; const pt = e => { const b = el.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 1000, (e.clientY - b.top) / b.height * 1000].map(v => Math.max(0, Math.min(1000, Math.round(v)))); };
    const dn = e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; el.setPointerCapture(id); pen.current = [k, 11, ...pt(e)]; sent = 2; clearInterval(tm); tm = setInterval(push, 90); c.sess.send({ t: "ink", c: "clear" }); onPen(false); run.current(); }, mv = e => { if (e.pointerId !== id) return; const s = pen.current; for (const q of moves(e)) { const p = pt(q), n = s.length; if (Math.hypot(p[0] - s[n - 2], p[1] - s[n - 1]) < 5) continue; s.push(...p); one(el.getContext("2d"), el.width / 1000, [k, 11, ...s.slice(-4)], 6, CREW); } }, up = e => { if (e.pointerId !== id) return; id = null; push(); run.current(); onPen(longStroke(pen.current)?true:"short"); };
    const ev = { pointerdown: dn, pointermove: mv, pointerup: up, pointercancel: up }; for (const q in ev) el.addEventListener(q, ev[q]); return () => { clearInterval(tm); for (const q in ev) el.removeEventListener(q, ev[q]); };
  }, [my, k]);
  return html`<div class="pad"><canvas ref=${cv} class=${my ? "me" : ""} style=${`--c:${CREW[k] || "#2a1610"}`} aria-label=${my ? "換你在這裡畫一筆" : "大家合畫的圖"}/></div>`;
}
const slim = s => { for (let e = 7; s.length > 240; e *= 1.35) s = thin(s, e); return s; };
// 縮圖對準這一筆的範圍
function Marks({ ink, k }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current, x = wipe(el);
    for (const s of ink) if (s[0]===k) {
      const xs=s.filter((v,i)=>i>=2 && i%2===0), ys=s.filter((v,i)=>i>=2 && i%2);
      const l=Math.min(...xs), t=Math.min(...ys), w=Math.max(...xs)-l, h=Math.max(...ys)-t;
      const z=820/Math.max(1,w,h);
      const line=s.map((v,i)=>i%2?500+(v-t-h/2)*z:500+(v-l-w/2)*z);
      line[0]=k; line[1]=54;
      one(x,el.width/1000,line,line.length,CREW);
    }
  }, [ink, k]);
  return html`<canvas ref=${ref} width="72" height="72" aria-hidden="true"/>`;
}
function Crew({c,on,vote,look,see}) {
  const {g,me}=c, ids=g.ph==="vote" && g.runoff || g.ids;
  return html`<div class=${vote?"crew samples":"crew"} data-size=${ids.length}>
    ${ids.map(i=>{
      const k=g.ids.indexOf(i), n=g.c?.[i]||0;
      const label=html`${vote?html`<${Marks} ink=${g.ink} k=${k}/>`:html`<i style=${"background:"+CREW[k]}></i>`}
        <span>${i===me && !c.local?"你":c.raw(i)}</span>${n>0 && html`<em>${n} 票</em>`}`;
      const cl=g.t===i && g.ph==="draw"?"now":g.ph==="end" && i===g.fake?"fk":"";
      if (vote) return html`<button key=${i} class="o" disabled=${i===me || !c.P(i)?.on} aria-pressed=${on===i}
        onClick=${()=>{sfx("tap");vote(i);}}>${label}</button>`;
      if (see) return html`<button key=${i} class=${"eye "+cl} aria-pressed=${look===k} aria-label=${"只看"+c.raw(i)+"畫的"}
        onClick=${()=>{sfx("tap");see(look===k?-1:k);}}>${label}</button>`;
      return html`<div key=${i} class=${cl}>${label}</div>`;
    })}</div>`;
}
export function stroke(c) {
  const ballot=useVote(c), [pick,select]=useState(null);
  const choice=ballot.locked?ballot.choice:pick?.r===c.g.r?pick.id:null;
  const {g,me}=c, who=c.sess.screen || !g.ids.includes(me), my=!who && !c.S.waitBack && g.ph==="draw" && g.t===me;
  const pen=useRef(null), [ok,set]=useState(false), [look,see]=useState(-1), [up,show]=useState(false);
  const send=()=>{ if (!pen.current) return; const s=slim(pen.current); if (!longStroke(s)) return; sfx("ok"); buzz(15); c.act("ink",[s]); set(false); };
  const left=useLeft(c,()=>my && send());
  useEffect(()=>{pen.current=null; set(false); show(false); see(-1); if(my){sfx("ding");buzz([40,50,40]);}},[g.r]);
  useEffect(()=>{
    if (!up || g.ph!=="word" || c.S.waitBack) return;
    const cover=()=>{show(false);c.act("seen");};
    const timer=setTimeout(cover,3000);
    window.addEventListener("blur",cover);
    return ()=>{clearTimeout(timer);window.removeEventListener("blur",cover);};
  },[up,g.r,c.S.waitBack?.at]);
  if (c.S.waitBack) return html`<${Gap}/><${Pan} c><h2>暫停，等${c.raw(c.S.waitBack.id)}回來</h2><//>`;
  const waiting=(g.need||[]).filter(i=>!(i in g.v));
  if (g.ph==="word") return html`<div class="two2 stk inkStart">
    <div class="ch1"><p>看題剩 ${left} 秒 · 每人畫六秒</p><h2>${g.ids[0]===me?"你":c.raw(g.ids[0])}先畫</h2></div>
    <div class="pad"><div class=${up?"inkCard inkSecret":"inkCard"}>
      ${who || me in g.v ? html`<h2>${who?"大家在看題":"已蓋牌"}</h2><p>${waiting.length===1?"只等"+c.raw(waiting[0]):"還有 "+waiting.length+" 人在看"}</p>` : up ?
        html`<p>${g.me===1?"冒牌畫家":"真人畫家"}</p><h2>${g.me===1?g.cat:g.word}</h2><p>大家看完才開始畫</p>`
        : html`<button class="inkPeek" onClick=${()=>show(true)}>看題三秒</button>`}
    </div></div>
    <div class="tray sm1"><${Crew} c=${c}/><div class="inkActions"></div></div></div>`;
  const hi=g.ph==="vote"?g.ids.indexOf(choice):g.ph==="end"||g.ph==="draw"&&!my?look:-1;
  const pad=html`<${Shared} c=${c} hi=${hi} my=${my} pen=${pen} onPen=${set} key=${g.ids.join()}/>`, total=g.n*g.ids.length;
  if (g.ph==="draw") {
    const next=(g.n===2?g.ids.concat(g.ids):g.ids).slice(g.i+1).find(i=>c.P(i)?.on&&!c.P(i).off);
    return html`<div class="two2 stk"><div class="ch1"><p>第 ${g.i+1} / ${total} 筆　${!next?"畫完投票":!who && next===me?"下一筆換你":"下一筆 "+c.raw(next)}</p>
      <h2>${my?"畫一筆"+(g.hint?" · "+g.hint:""):c.raw(g.t)+"在畫"}</h2><${Clk} n=${left}/></div>${pad}
      <div class="tray sm1"><${Crew} c=${c} look=${look} see=${who||my?null:see}/>
      <div class="inkActions">${my && html`<button class="b" disabled=${ok!==true} onClick=${send}>${ok==="short"?"太短，再畫長一點":"交棒"}</button>`}</div></div></div>`;
  }
  if (g.ph==="vote") return html`<div class="two2 stk"><div class="ch1"><h2>${!who && ballot.note(ballot.locked && c.raw(ballot.choice)) || (g.runoff?"同票再選，再平免喝":"誰是冒牌畫家？")}</h2><${Clk} n=${left}/></div>${pad}
    <${Pan} c><${Crew} c=${c} on=${choice} vote=${who || ballot.locked?null:id=>select({id,r:g.r})}/>
      ${!who && !ballot.locked?html`<button class="b inkVote" disabled=${!choice} onClick=${()=>ballot.send(choice)}>投他</button>`:html`<p>${waiting.length===1?"只等"+c.raw(waiting[0]):"還有 "+waiting.length+" 人要投票"}</p>`}<//></div>`;
  const h=g.how==="tie"?"再平，沒人贏也沒人喝":null;
  const p=(g.how==="caught"?"抓到了！":g.how==="miss"?"真人沒抓到。":"")+"冒牌是"+c.raw(g.fake)+(g.missed?.length?"。漏畫："+c.names(g.missed):"");
  return html`<div class="two2 stk"><div class="ch1"><p>題目是</p><h2>${g.word}</h2><${Keep} t="存圖" s c=${c} o=${() => ({ t: "一人一筆", s: `題目是「${g.word}」`, L: [{ who: "大家一起畫的", d: g.ink, pal: CREW }, { dots: g.ids.map((q, i) => [CREW[i], c.raw(q) + (q === g.fake ? " 是冒牌的" : ""), q === g.fake]) }] })}/></div>${pad}<${Pan} c><${Res} c=${c} h=${h} p=${p}/><${Crew} c=${c} look=${hi} see=${c.sess.screen ? null : see}/><${Next} c=${c} t="再畫一張"/><//></div>`;
}

// ── 暗號點菜 ──
export function cipher(c) {
  const { g, me } = c, end = g.ph === "end", my = g.A.includes(me) ? 0 : g.B.includes(me) ? 1 : -1, cap = g.cap.includes(me), turn = my === g.tm, [t, set] = useDraft(c), [n, setN] = useState(2), [sel, pick] = useState(null), left = useLeft(c);
  useEffect(() => { setN(2); pick(null); }, [g.r]); useEffect(() => { if (g.last !== undefined && !end) sfx(g.key[g.last] === g.log.at(-1)?.[0] ? "ok" : "bad"); if (sel !== null && sel in g.op) pick(null); }, [Object.keys(g.op).length]);
  const rem = s => (s === g.fst ? 7 : 6) - Object.keys(g.op).filter(i => g.key[i] === s).length, bad = t.trim() && (badClue(t) || hitWord(g, t)), out = !cap && g.seen?.includes(me), can = !end && g.ph === "guess" && turn && !cap && !out, team = s => html`<div class=${`t${s}${!end && g.tm === s ? " on" : ""}`}><b>${teamName(c.S, s)}</b><strong>${rem(s)}</strong><small>${my === s ? html`<u>我方</u>` : ""}<span>隊長 ${c.nm(g.cap[s])}</span></small></div>`;
  const who = i => Object.keys(g.mark).filter(p => g.mark[p] === i);
  const board = html`<div class=${"cb" + (cap || end ? " all" : "")}>${g.words.map((w, i) => { const k = g.key[i], op = i in g.op, m = who(i); return html`<button key=${g.fst + w} class=${`${k === null ? "" : "k" + k}${op ? " op" : ""}${sel === i ? " sel" : ""}${g.last === i && !end ? " new" : ""}`} disabled=${!can || op} aria-pressed=${sel === i} aria-label=${w + (op ? "，已經點掉" : "")} onClick=${() => { sfx("tap"); pick(sel === i ? null : i); c.act("mark", i); }}><span class=${[...w].length > 3 ? "s" : ""}>${w}</span>${k === 3 && (op || cap || end) && html`<em>假酒</em>`}${m.length > 0 && html`<i>${m.length}</i>`}</button>`; })}</div>`;
  const clue = !end && g.ph === "clue" && !(cap && turn) ? html`<div class=${"clu pendingClue t" + g.tm}><small>${turn ? "我方" : "對方"}隊長</small><b>${c.nm(g.cap[g.tm])}</b>正在想暗號</div>` : g.clue && !end && html`<div class=${"clu t" + g.tm}><small>${c.nm(g.cap[g.tm])} 的暗號</small><b>${g.clue[0]}</b><strong>${g.clue[1]}</strong></div>`;
  const log = g.log.length > 0 && html`<ul class="clg">${g.log.slice(end ? 0 : -3).map(([s, w, k, L]) => html`<li class=${"t" + s}><b>${w} ${k}</b>${L.map(i => html`<span class=${"k" + g.key[i]}>${g.words[i]}</span>`)}</li>`)}</ul>`;
  return html`<div class="cph"><div class="cst">${team(0)}${!end && html`<${Clk} n=${left}/>`}${team(1)}</div>${clue}${board}</div><${Pan} c>${end ? html`<${Res} c=${c} h=${g.idle > 3 ? "太久沒人點，這桌收了" : null} p=${g.idle > 3 ? "" : g.boom ? "有人點到假酒了。" : "菜先被對面點完了。"}/>${g.log.length > 0 && html`<details class="roundLog"><summary>回合紀錄（${g.log.length}）</summary>${log}</details>`}<${Next} c=${c} t="再開一桌菜"/>`
    : g.ph === "clue" ? cap && turn ? html`<div class="cipherEntry"><div class="join"><input class="in" maxlength="8" placeholder=${g.tm ? "紅牌，如海邊" : "藍牌，如海邊"} aria-label="暗號" value=${t} onInput=${e => set(e.target.value)}/></div><div class="step sm"><button class="b pap" aria-label="少一個" onClick=${() => { sfx("tick"); setN(Math.max(1, n - 1)); }}>−</button><div class="num">${n}<small>張</small></div><button class="b pap" aria-label="多一個" onClick=${() => { sfx("tick"); setN(Math.min(CLUES, n + 1)); }}>+</button></div></div>${bad && html`<p class="err" role="alert">${badClue(t) || `桌上有「${hitWord(g, t)}」，換個說法`}</p>`}<button class="b mt" disabled=${!t.trim() || !!bad} onClick=${() => { sfx("ok"); buzz(20); c.act("clue", [t, n]); }}>送出暗號，連結 ${n} 張${g.tm ? "紅" : "藍"}牌</button>` : html`<h2 class="clueTask">${my < 0 ? "觀戰中" : turn ? "等暗號，找相關的詞" : cap ? "先想下一個暗號" : "先找能連在一起的詞"}</h2>${log}`
    : can ? html`<p>${g.left > 1 ? `最多翻 ${g.left} 張，假酒整隊各喝一口。` : "最後一張，假酒整隊各喝一口。"}</p><div class="row mt">${g.log.at(-1)[3].length > 0 && html`<button class="b pap" onClick=${() => { sfx("tap"); c.act("stop"); }}>見好就收</button>`}<button class="b" style="flex:2" disabled=${sel === null} onClick=${() => { buzz(30); c.act("tap", sel); }}>${sel === null ? "先標記一個詞" : `確認翻開「${g.words[sel]}」`}</button></div>` : html`<h2>${out ? "你看過答案了，這局不能猜" : turn ? "隊友正在猜，不能出聲" : `${teamName(c.S, g.tm)}正在猜`}</h2>${log}`}<//>`;
}
