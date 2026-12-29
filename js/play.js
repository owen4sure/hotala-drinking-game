// 每款遊戲的操作面板。3D 道具的對應動作在最下面的 SCENE。
import { clearSprites, canvasLoop, tableHidden } from "./fx.js";
import { highlight, replayLine } from "./seen.js";
import { LINK } from "../shared/together.js";
import { html, useState, useEffect, useLayoutEffect, useRef } from "../vendor/preact.js";
import { GAMES, bidOk, rank, sibala } from "../shared/games.js";
import * as C from "../shared/content.js";
import { threeCup, teamName, teamMode, WAIT } from "../shared/engine.js";
import { MEAT } from "../shared/sheep.js";
import { FIGHTERS, FK, MAPS, GMAPS } from "../shared/arena.js";
import { MODES } from "../shared/gun.js";
import { LawBar, mineToSet } from "./law.js";
import { sfx, pauseBand, startTick, stopTick, buzz } from "./audio.js";
import { Podium } from "./podium.js";
import { INKS, Keep } from "./keep.js";
import { clearInk, paint, one, usePen, Tools } from "./ink.js";
import { titles, finishLine } from "../shared/award.js";
import { draft, draftKey, saveDraft } from "./net.js";
import { Breath, TableArt } from "./art.js";
import { fib, chain, cipher, stroke } from "./word.js";
import { spy } from "./spyview.js";
import { react } from "./reactview.js";
import { bomb } from "./bombview.js";
import { king } from "./kingview.js";
import { shrimp } from "./shrimpview.js";
import { mine, tap } from "./mineview.js";
import { far } from "./far.js";
import { sneak } from "./sneakview.js";
import { Haunt } from "./hauntview.js"; import { Raid } from "./raidview.js";
import { useLeft, Clk, Pic, Dark } from "./word.js";
import { Quip, best } from "./quipview.js";
import { Gossip } from "./gossipview.js";
import { Soup } from "./soupview.js";
import { drawCardFace } from "./flat.js";
import { sheep, Counter, pick as dish } from "./sheepview.js";
import { SignGame, SignEnd } from "./signview.js";
import { BrowGame, Log } from "./browview.js";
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
const SEG = (() => { try { return new Intl.Segmenter("zh-Hant", { granularity: "word" }); } catch { return null; } })(), zc = new Map();
export const Zh = t => { if (!SEG || typeof t !== "string" || t.length < 5) return t; let r = zc.get(t); if (!r) { const w = []; let open = ""; for (const { segment: s } of SEG.segment(t)) { if (/^[「『（《〈]$/.test(s)) open += s; else if (w.length && !open && (/^[^\p{L}\p{N}]+$/u.test(s) || /^[的了嗎呢吧啊過著得們個]$/.test(s))) w[w.length - 1] += s; else { w.push(open + s); open = ""; } } if (open) w.push(open); r = w; if (zc.size > 300) zc.clear(); zc.set(t, r); } return html`<span class="zh">${r.map((s, i) => i ? html`<wbr/>${s}` : s)}</span>`; };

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
    const timing = kind === "timerReport";
    const list = (next || timing) && children.find(v => v?.type === Awards || v?.type === Board || (detail && ["frow", "fbr"].includes(v?.props?.class?.split(" ")[0])) || (v?.type === "ul" && v.props.class === "li"));
    if (list && (timing ? !list.props.c.sess.screen : next.props.c.g.ph === "end" && !next.props.c.sess.screen)) {
      const body = children.filter(v => v !== list);
      let scores = list;
      if (list.type === Awards) {
        const { c } = list.props, badges = awardTitles(list.props);
        const id = !c.g.story && !c.g.void && Object.keys(badges)[0];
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
const bowlDice = g => g.last && (g.c?.[g.last] || g.v[g.last]);
const rollKey = g => {
  const d = bowlDice(g);
  return Array.isArray(d) ? g.last + (g.step || 0) + d.join("") : "";
};
function Bowl({ g }) {
  const d = bowlDice(g);
  return html`<svg viewBox="0 0 360 240">
    <ellipse cx="180" cy="204" rx="117" ry="24" fill="#300b06"/>
    <path d="M38 104Q48 225 180 216T322 104" fill="#d3dbe1"/>
    <path d="M50 145Q180 243 310 145M75 176Q180 242 285 176" fill="none" stroke="#285382" stroke-width="5"/>
    <ellipse cx="180" cy="107" rx="143" ry="91" fill="#fff7de" stroke="#284b76" stroke-width="4"/>
    <ellipse cx="180" cy="107" rx="132" ry="81" fill="#e2d5bb" stroke="#426997" stroke-width="3" stroke-dasharray="14 5 3 5"/>
    <ellipse cx="180" cy="117" rx="114" ry="68" fill="#fffaf0"/>
    ${Array.isArray(d) ? html`<g key=${rollKey(g)}>${d.map((f,i) => html`<g transform=${`translate(${[118,181,130,194][i]} ${[56,44,114,102][i]}) rotate(${[-13,8,6,18][i]} 26 26)`}><g class="feltRoll" style=${`animation-delay:${i*.05}s`}><g transform="scale(.86)" role="img" aria-label=${f+"點"}>${dieFace(f)}</g></g></g>`)}</g>` : html`<text x="180" y="134" fill="#345e89" font-size="48">十八啦</text>`}
  </svg>`;
}
function Spinner({ c }) {
  const { g } = c, ids = c.ids.includes(g.t) || !g.t ? c.ids : [...c.ids,g.t], spinning = g.ph === "spin", angle = i => i * 360 / ids.length, a = angle(Math.max(0,ids.indexOf(g.t)));
  return html`<svg viewBox="0 0 360 338">
    <circle cx="180" cy="169" r="146" fill="#741710" stroke="#e6ac4c" stroke-width="4"/>
    <circle cx="180" cy="169" r="115" fill="#9d2016" stroke="#df862e" stroke-width="2" stroke-dasharray="4 6"/>
    ${ids.map((id,i) => {
      const t = angle(i)*Math.PI/180, name = [...c.nm(id)], split = name.length > 3, mid = Math.ceil(name.length / 2);
      return html`<g transform=${`translate(${180+132*Math.sin(t)} ${169-140*Math.cos(t)})`}>
        <rect x="-34" y="-17" width="68" height="34" rx="10" fill="#ffefd0"/>
        ${id === g.t && html`<rect class=${spinning ? "feltHit" : ""} x="-34" y="-17" width="68" height="34" rx="10" fill="#ffca21"/>`}
        ${(split ? [name.slice(0,mid), name.slice(mid)] : [name]).map((line,j) => html`<text y=${split ? j*16-2 : 7} font-size=${split ? 16 : 19} fill="#401705" ...${line.length>3 ? {textLength:60,lengthAdjust:"spacingAndGlyphs"} : {}}>${line.join("")}</text>`)}</g>`;
    })}
    <g transform="translate(180 169) scale(.88)"><g class=${spinning ? "feltSpin" : ""} style=${`transform:rotate(${a+(spinning ? g.turns*360 : 0)}deg)`}>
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
function CupDice({ dice, round }) {
  const initial = useRef(round);
  return html`<div class=${initial.current===round ? "feltCup" : "feltCup shakeCup"} key=${round} style=${`--open:${initial.current===round ? .3 : 1.25}s`}>
    <svg viewBox="0 0 180 108"><path d="M39 14Q90-3 141 14L157 94Q90 115 23 94Z" fill="#9e2017" stroke="#e9b559" stroke-width="4"/>
    <ellipse cx="90" cy="14" rx="51" ry="10" fill="#d94323" stroke="#ffc55a" stroke-width="3"/>
    <path d="M28 83Q90 102 152 83" fill="none" stroke="#ffc55a" stroke-width="4"/>
    <text x="90" y="74" font-size="46" fill="#ffe7a2">吹牛</text></svg>
    <div class="dice">${dice?.map(f=>html`<${Die} f=${f}/>`)}</div></div>`;
}
function Flat({ c, dice }) {
  const { g, me, S } = c;
  switch (S.game) {
    case "bowl": return html`<${Bowl} g=${g}/>`;
    case "bottle": return html`<${Spinner} c=${c}/>`;
    case "bomb": return html`<${Fuse} c=${c}/>`;
    case "sheep": return html`<${Counter} c=${c}/>`;
    case "liar": return html`<${CupDice} dice=${dice} round=${g.k+me}/>`;
    case "king": return html`<div class="feltGate"><${PaperCard} key=${g.c} value=${g.c}/></div>`;
    case "gate": return html`<div class="feltGate">${[g.a,g.c,g.b].map((v,i)=>html`<${PaperCard} value=${v} shot=${i===1 && g.ph==="flip"}/>`)}</div>`;
  }
}
// 骰子聲和停頓：只有聲音，不畫東西
function RollFx({ roll, flat }) {
  useEffect(() => {
    if (!roll) return;
    pauseBand(1630);
    if (!flat) return;
    sfx("dice");
    const h = setTimeout(() => { sfx("settle"); buzz("hit"); }, 1400);
    return () => clearTimeout(h);
  }, [roll, flat]);
  return null;
}
function TableSpace({ c }) {
  const { g, S, me } = c, flat = document.documentElement.classList.contains("no3d"), dice = flat && S.game === "liar" ? g.d[me] : null;
  let label, delay = 0, key = g.r;
  if (S.game==="gate" && g.ph==="flip") { label = {in:"射進了！",post:"撞柱！",miss:"射歪了"}[g.out]; delay = 1.79; }
  if (S.game==="bowl" && rollKey(g) && g.ph==="roll" && g.last!==c.me && g.c?.[c.me] && !(c.me in g.v)) { key = rollKey(g); label = c.nm(g.last)+"　"+sibala(bowlDice(g))[1]; delay = 1.4; }
  if (S.game==="bottle" && g.ph==="spin") { label = "指到 "+c.nm(g.t); delay = 3.9; }
  if (S.game==="bomb" && g.ph==="end" && !flat && g.lose?.length) label = c.nm(g.lose[0])+" 中招！";
  return html`<div class=${"gap felt "+S.game} data-stage>
    ${flat && html`<div class="feltArt"><${Flat} c=${c} dice=${dice}/></div>`}
    ${label && html`<strong class="feltCall" key=${key} style=${`animation-delay:${delay}s`}>${label}</strong>`}
    ${S.game==="bowl" && html`<${RollFx} roll=${rollKey(g)} flat=${flat}/>`}
  </div>`;
}

export function Gap({ c, scene }) {
  if (c) return html`<${TableSpace} c=${c}/>`;
  if (!scene || scene.sess.screen || !document.documentElement.classList.contains("no3d")) return html`<div class="gap" data-stage></div>`;
  return html`<div class="gap stall" data-stage><${TableArt} game=${scene.S.game} phase=${scene.g.ph}/></div>`;
}
export const Q = ({ t, children, s, col, k }) => html`<div class=${"q" + (s || String(children).length > 34 ? " s" : "")} key=${k} style=${col ? "--ql:" + col : ""}>${t && html`<small>${t}</small>`}${[].concat(children).every(x => typeof x === "string") ? Zh([].concat(children).join("")) : children}</div>`;
export const Dots = ({ children }) => html`<div class="wait" role="status"><i><u/></i>${children}</div>`;
// 匿名回合只報進度，絕不從座位推回身分。
const waitTips = { fib: "想個理由，等一下替自己的答案掛保證", letter: "猜猜誰會故意學你的口頭禪？", far: "先別報數字，你跟隔壁誰猜得高？", wave: "先別報位置，等大家轉好指針", chain: "先別說內容，看看誰接手就笑了", cipher: "先保密，等大家寫完" };
function Pending({ c, ids }) {
  const hint = waitTips[c.S.game];
  if (!hint || !ids.length || !["write", "draw", "guess"].includes(c.g.ph) || c.local || c.sess.screen || !(c.me in c.g.v) || ids.some(i => !c.P(i))) return null;
  return html`<div class="pending" role="status"><p>還在等 <b>${ids.map(c.raw).join("、")}</b></p><small>${hint}</small></div>`;
}
function letterReaders(c, author) {
  const votes = c.g.v, readers = Object.keys(votes).filter(i => i !== author && votes[i] === author);
  if (!readers.length) return "藏得真好，沒人猜中作者";
  return readers.length === 1 ? `只有${c.nm(readers[0])}認出來，哪個字露餡了？` : `${readers.length} 人認出來了，哪一句最像本人？`;
}
export const Wait = ({ c, open, min = 1 }) => { const n = c.g.need || [], d = n.filter(i => i in c.g.v).length, [ask, set] = useState(0); useEffect(() => set(0), [c.g.r]); min = Math.max(min, Math.ceil(n.length / 2)); const can = open !== false && d >= min && d < n.length && c.boss;
  const last = c.sess.mode === "room" && c.me in c.g.v && d === n.length - 1 && !waitTips[c.S.game] && c.P(n.find(i => !(i in c.g.v)));
  return html`<div class=${can ? "mt advance" : "mt"}><${Dots}>${d} / ${n.length} 人完成${last ? "，等" + last.name : ""}<//>${waitTips[c.S.game] && d < n.length && html`<${Pending} c=${c} ids=${n.filter(i => !(i in c.g.v))}/>`}${can && (ask ? html`<p>還有 ${n.length - d} 個人沒好，這次就不算他們。</p><div class="row"><button class="b sm" onClick=${() => { sfx("ok"); c.act("open"); }}>確定，不等了</button><button class="b pap sm" onClick=${() => { sfx("tap"); set(0); }}>再等一下</button></div>` : html`<button class="b pap sm" onClick=${() => { sfx("tap"); set(1); }}>不等了，直接${c.S.game === "shrimp" ? "開跑" : "翻開"}</button>`)}</div>`; };
export const People = ({ c, ids, on, sel }) => html`<div class=${"pk mt players" + (ids.length === 2 || ids.length === 4 ? " two" : "")}>${ids.map(i => html`<button class="o" key=${i} aria-pressed=${sel === i} onClick=${() => { sfx("tap"); on(i); }}><img class="cup" src=${c.pic(c.P(i)?.av)} alt=""/>${c.nm(i)}</button>`)}</div>`;
// 三隊結算：大字是這一戰的成績，小字是加分後的總分
const TrioPt = ({ c }) => { const { cup: C } = c.S, { avg, sc, cup: p, void: off } = c.g, now = avg || sc;
  return html`<div class="gsc trioResult">${C.name.map((t, i) => html`<span class=${"t" + i}>${t}<b>${!now || off ? "－" : +now[i].toFixed(1)}</b>${avg ? "平均" : "這戰"} · 總分 ${C.pt[i]}</span>`)}</div><p class="c">${off ? "這戰不加分" : p?.p ? C.name[p.w] + "拿兩分" : "並列第一，不加分"}</p>`; };
const CupPt = ({ c }) => { const C = c.S.cup, p = c.g.cup;
  return html`<div class="cpt mt" role="status"><b class="t0">${C.name[0]}<strong>${C.pt[0]}</strong></b><span>${c.g.void ? "這局不算" : p?.p ? `${C.name[p.w]} 拿 ${p.p} 分` : "平手，沒有得分"}</span><b class="t1"><strong>${C.pt[1]}</strong>${C.name[1]}</b></div>`; };
// 觀戰：看別人的即時分數
function Watch({ c }) {
  const g = c.g, fmt = GAMES[c.S.game].fmt, [pos, set] = useState({}), L = c.S.only || g.ids || []; useEffect(() => { const off = c.sess.on("pos", m => set(p => ({ ...p, [m.p]: m.d[0] }))), h = c.sess.mode === "solo" ? setInterval(() => c.sess.send({ t: "pos", d: [0] }), 300) : 0; return () => { off(); clearInterval(h); }; }, []);
  const d = GAMES[c.S.game], count = g.ph === "count", timer = c.S.game === "timer";
  const [left, setLeft] = useState(3);
  useEffect(() => {
    if (!count) return;
    const tick = () => setLeft(Math.max(1, Math.min(3, Math.ceil((g.since + 3050 - c.sess.now()) / 1000))));
    tick();
    const h = setInterval(tick, 200);
    return () => clearInterval(h);
  }, [count, g.since]);
  const done = L.filter(i => i in g.v).length;
  return html`<${Gap}/><${Pan} c>
    <h2 class="watchTitle">${count ? `準備開賽　${left}` : timer ? `觀戰 · 第 ${(g.rd || 0) + 1} 回合` : d.n + (d.unit ? "　" + d.unit : "")}</h2>
    <p>${count ? d.d : `${done} / ${L.length} 人完成`}</p>
    ${g.hl && html`<p><b>${c.nm(g.hl[1])}送一把辣椒給${c.nm(g.hl[2])}！</b></p>`}
    ${g.zl && html`<p><b>${c.nm(g.zl[1])}把抹布丟到${c.nm(g.zl[2])}臉上！</b></p>`}
    <div class="vs2 mt">${L.slice(0, 12).map(i => html`<div key=${i}><img src=${c.pic(c.P(i)?.av)} alt=""/><b>${c.nm(i)}</b>
      ${!count && html`<strong>${timer ? i in g.v ? "完成" : "未完成" : i in pos ? fmt ? fmt(pos[i]) : pos[i] : i in g.v ? "完成" : "準備中"}</strong>`}
    </div>`)}</div><//>`;
}
// 下一局：每個人都要按，全到齊才開始。畫面會說還差誰；一直沒人按，房主可以先開
const early = c => c.g.ph === "end" && (c.sess.now() - c.g.since < 2000 || c.flush?.()); // 剛結束，手指還在點遊戲，先不收
const crowdy = c => !c.S.cup && c.S.game !== "deep" && c.S.players.filter(p => p.on).length > 6;
function StartDelay({ c }) {
  const [, tick] = useState(0);
  const ms = c.g.since + WAIT - c.sess.now();
  useEffect(() => {
    if (ms <= 0) return;
    const timer = setTimeout(() => tick(n => n + 1), (ms % 1000 || 1000) + 10);
    return () => clearTimeout(timer);
  }, [ms]);
  return html`<small class="waitTip" aria-live="off">${Math.max(1, Math.ceil(ms / 1000))} 秒後可先開</small>`;
}
const OnTo = ({ c, t, inline, change }) => {
  const g = c.g, room = c.sess.mode === "room", [, up] = useState(0), ok = g.rdy || {}, L = c.S.players.filter(p => p.on && !p.bot && !p.off), miss = L.filter(p => !ok[p.id]), now = c.sess.now(), left = g.since + WAIT - now, pause = g.ph === "end" ? g.since + 2000 - now : 0;
  useEffect(() => { const L = [pause, room ? left : 0].filter(t => t > 0).map(t => setTimeout(() => up(n => n + 1), t + 60)); return () => L.forEach(clearTimeout); }, [g.r, g.ph]);
  const vote = room && g.ph === "end", waiting = vote && ok[c.me];
  if (vote && (c.sess.screen || c.sess.fan)) return html`<p class="c mt publicReady">${L.length ? `${L.length - miss.length} / ${L.length} 人準備好` : "等大家按準備"}${miss.length && miss.length <= 2 ? "，等" + c.names(miss.map(p => p.id)) : ""}</p>`;
  const force = vote && c.boss && left <= 0 && miss.length > 0;
  const swap = change && html`<button class=${inline ? "b pap sm" : "b pap sm mt"} disabled=${pause > 0} onClick=${() => { if (early(c)) return; sfx("card"); c.act("menu"); }}>換別款</button>`;
  // 人多的桌：抓人放在底部固定列，名單多長都按得到
  const side = crowdy(c) && c.S.law && c.S.law.ph !== "pick" && html`<${LawBar} c=${c}/>`;
  const pickLaw = !c.S.cup && c.S.law?.ph === "pick" && html`<${LawBar} c=${c}/>`, mine = vote && pickLaw && mineToSet(c); // 輪到自己選，就排在準備旁邊，不必捲過整份名單
  // 按完仍保留同一塊位置，連點不會碰到換別款
  return html`${g.story && html`<p class="nightLine">${g.story}</p>`}
    ${vote && miss.length > 0 && html`<div class="needReady" role="status"><strong>還差 ${miss.length} 人按準備</strong>${miss.map(p => html`<span key=${p.id}>${c.nm(p.id)}</span>`)}</div>`}
    ${vote && !mine && pickLaw}
    <div class=${"readyDock" + (side || mine ? " with" : "") + (inline ? " linkDock" : "") + (vote ? " roomDock" : "")}>
      ${!vote && pickLaw}
      ${force && waiting ? html`<button class="b" onClick=${() => { if (early(c)) return; sfx("ok"); c.sheet("early", g.r); }}>還差 ${miss.length} 人，先開下一局</button>` : waiting ? html`<${Dots}><span>${!miss.length ? "人數不夠，等斷線的人回來" : "你已準備，等大家到齊"}${c.boss && miss.length > 0 && left > 0 && html`<${StartDelay} c=${c}/>`}</span><//>` : html`<button class="b" disabled=${pause > 0} onClick=${() => { if (early(c)) return; sfx("ok"); c.act("next"); }}>${pause > 0 ? "先看結果" : (vote ? "準備，" : "") + t}</button>`}
      ${inline && swap}${side}${mine && html`<${LawBar} c=${c} dock/>`}
    </div>${!inline && swap}`;
};
// 房主換遊戲，其他人只能建議
const Sug = ({ c }) => { const n = {}; Object.values(c.S.wish || {}).forEach(k => n[k] = (n[k] || 0) + 1); const L = Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 3), my = c.S.wish?.[c.me];
  if (c.S.cup || c.S.plan || c.sess.screen || c.sess.fan) return null;
  return c.boss ? L.length > 0 && html`<div class="sug mt"><small>朋友推薦</small>${L.map(k => html`<button key=${k} onClick=${() => { if (early(c)) return; sfx("card"); c.act("lob", k); }}>${GAMES[k].n}<b>${n[k]} 人</b></button>`)}</div>` : html`<button class="b pap sm mt" onClick=${() => { sfx("tap"); c.sheet("sug"); }}>${my ? `已建議「${GAMES[my].n}」，要改嗎` : "建議別款給房主"}</button>`; };
export const Next = ({ c, t = "再來一局" }) => { if (c.S.cup) return html`${!threeCup(c.S) && html`<${CupPt} c=${c}/>`}<${OnTo} c=${c} t=${c.S.cup.pt.join(" 比 ") + (c.S.cup.pt.some(n => n >= c.S.cup.to) ? "　看頒獎" : "　下一戰")}/>`; const N = c.S.plan, last = N && N.done + 1 >= N.p[N.i][1]; // 人多的桌：換款和今晚規矩並排一列，不會被黏底的主按鈕蓋住
  if (last && c.S.game === "deep" && c.g.ph === "talk") return null;
  const inline = (c.g.ph === "end" || LINK[c.S.game] || c.S.game === "bomb" || c.S.game === "never" || shortScreen()) && !N && c.boss && !c.S.law;
  const law = c.S.law?.ph !== "pick" && html`<${LawBar} c=${c}/>`, duo = crowdy(c) && c.S.law;
  return html`<${OnTo} c=${c} t=${last ? "吃下一道" : t} inline=${inline} change=${!N && c.boss}/><${Sug} c=${c}/>${!N && c.boss && c.g.A && teamMode(c.S, c.S.game) === "pick" && html`<button class="b pap sm mt" onClick=${() => { if (early(c)) return; sfx("tap"); c.act("lob", c.S.game); }}>重新分隊</button>`}${!duo && law}`; };
// 結算：誰喝、為什麼
const side = (g, i) => g.A?.includes(i) ? 0 : g.B?.includes(i) ? 1 : -1;
const verdict = (c, h) => c.g.void ? "上場的人都斷線了，這局不算。" : c.g.winner != null ? teamName(c.S, c.g.winner) + "贏了，沒人喝" : h;
// 很多人一起喝就不一個一個念
const crowd = (c, lose) => lose.length > 3 && c.ids.every(i => lose.includes(i)) ? "全桌" : c.names(lose);
const each = (c, ns) => { const L = Object.entries(ns).sort((a, b) => b[1] - a[1]), m = new Map(); L.forEach(([i, n]) => m.set(n, [...(m.get(n) || []), i])); return [...m].map(([n, w]) => `${c.names(w)}喝${SIPS(n)}`).join("，"); };
// 中途才坐下或斷線的人這局不罰，要講清楚不然大家以為算錯
export function Cheer({ c }) {
  const v = c.g.cheer;
  if (!v || c.sess.screen || c.local) return null;
  return html`<button class="cheer" disabled=${v.mine} onClick=${() => c.act("cheer", v.key)}>${v.label}${v.n ? " · " + v.n : ""}</button>`;
}

function matchingDice(g, id) {
  return (g.d[id] || []).filter(x => x === g.bid[1] || g.wild && x === 1).length;
}

function encore(c) {
  const { g, raw } = c, best = g.bestShow, [who, x, page] = best?.item || [], n = best?.n;
  if (g.void) return "";
  switch (c.S.game) {
    case "mine": return n ? `${n} 人猜 ${who + 1} 號會爆，${[].concat(g.bad).includes(who) ? "還真有地雷！" : "結果是好酒一瓶！"}` : "";
    case "bottle": return n && g.kind ? `${n} 人猜大冒險，${raw(g.t)}${g.kind === "dare" ? "果然選了大冒險！" : "偏偏選了真心話！"}` : "";
    case "liar": {
      if (!g.bid || !g.by) return "";
      const [need, , bidder] = g.bid, own = matchingDice(g, bidder), hand = matchingDice(g, g.by);
      if (g.n < need) return own ? `${raw(bidder)}自己有 ${own} 顆，全桌還差 ${need - g.n} 顆。` : `${raw(bidder)}自己半顆都沒有，還敢喊 ${need} 個！`;
      if (g.n - hand < need) return `${raw(g.by)}自己就有 ${hand} 顆，拿掉才抓得贏！`;
      return `不算${raw(g.by)}的骰子，也有 ${g.n - hand} 顆，照樣抓錯！`;
    }
    case "likely": {
      const votes = g.vt || g.v, pair = Object.keys(votes).find(i => votes[i] !== i && votes[votes[i]] === i && c.P(i) && c.P(votes[i]));
      if (pair) return `${raw(pair)}和${raw(votes[pair])}互投！誰先說一件對方的事？`;
      const self = Object.keys(votes).filter(i => votes[i] === i);
      return self.length ? `${self.length} 人投自己，這桌挺誠實！` : "";
    }
    case "bomb": return g.back ? `最後一手被退貨，還沒再傳就爆了！` :
      g.last && g.lt && g.since >= g.lt ? `${raw(g.last)}最後出手，${g.since - g.lt < 100 ? "不到 0.1" : ((g.since - g.lt) / 1000).toFixed(1)} 秒後在${raw(g.t)}手上爆了！` : "";
    case "brow": {
      const top = g.log?.reduce((a, b) => !a || b.n > a.n ? b : a, null);
      return n ? `${n} 人敲碗，請${raw(who)}再演一次「${x}」！` :
        top && `${raw(top.t)}猜中 ${top.n} 個，${top.n ? "這段默契可以拿去報名綜藝節目了。" : "今晚大家都在演默劇？"}`;
    }
    case "chain": {
      const book = g.sum?.[x ?? 0];
      if (n) return `第 ${x + 1} 本第 ${page + 1} 頁，${raw(who)}一出手就歪了，${n} 人作證！`;
      return book && `點的是「${book[0]}」，端來「${book[1]}」！`;
    }
    case "draw": {
      const wrong = x || g.log?.find(v => v[1])?.[1];
      return wrong ? `明明是「${g.word}」，「${wrong}」${n ? "卻逗笑了 " + n + " 人" : "也有人敢猜"}！` : `${raw(g.t)}的「${g.word}」，看懂的有 ${Object.keys(g.v).length} 人，請舉手認親！`;
    }
    case "sheep": return g.hitsCup ? `${g.hitsCup} 人押中高粱，這桌有裝透視眼？` : g.missesCup ? `喊了 ${g.missesCup} 次高粱，端來的全是茶！` : "";
    case "soup": return !g.left && (n ? `${raw(who)}一問，${n} 人覺得有料，湯主差點被撈起來！` : `這鍋湯撈出 ${g.L.filter(a => a.a === 1).length} 個「不是」，湯主辛苦了！`);
    case "gossip": return n ? x === "safe" ? `${raw(who)}的秘密燒了，${n} 人還在翻灰燼！` : `${n} 人說這題根本在寫${raw(who)}！` : !!g.L.length && `這桌傳了 ${g.L.length} 句八卦，菜都要涼了！`;
    case "king": return g.betsK ? `全桌喊了 ${g.betsK} 次 K，喊中 ${g.hitsK || 0} 次。王位還是給了${raw(g.by)}！` : `${raw(g.by)}，恭喜登基，任期到這句唸完！`;
  }
}
export function Moment({ c }) {
  const line = encore(c) || replayLine(c);
  return line ? html`<p class="moment">${line}</p>` : null;
}
const Free = c => html`<${Moment} c=${c}/>${c.g.nap?.length ? html`<p>${c.names(c.g.nap)}發呆沒選，也喝一口。</p>` : null}${c.g.ex?.length ? html`<p>${c.names(c.g.ex)}中途才來或斷線了，這局不罰。</p>` : null}`;
// 只用結算已公開的成績，舊桌缺欄位就沿用原說明。
function recapLine(c, lose) {
  const { g, S } = c;
  if (g.A || lose?.length !== 1 || !Array.isArray(g.tab)) return "";
  const r = g.tab.find(q => q.id === lose[0]);
  if (!r) return "";
  const who = c.nm(r.id);
  switch (S.game) {
    case "brawl": if (r.ko > 0 && r.cap != null) return `${who}放倒 ${r.ko} 人，撿了 ${r.cap} 蓋。`; break;
    case "sumo": if (r.out > 0 && r.ko != null) return `${who}撞下 ${r.ko} 人，自己掉了 ${r.out} 次。`; break;
    case "floor": if (r.jumps > 0) return `${who}跳了 ${r.jumps} 次，還是踩空了。`; break;
    case "dodge": if (r.rolls > 0) return `${who}翻滾 ${r.rolls} 次，還是沒躲過。`; break;
    case "tag": if (r.pass > 0) return `${who}把鞭炮傳出 ${r.pass} 次。`; break;
    case "race2": {
      const prev = g.tab[g.tab.length - 2];
      const gap = r.time - prev?.time;
      if (prev?.time && gap > 0) return `${who}比前一單晚 ${gap < .01 ? "不到 0.01" : gap.toFixed(2)} 秒。`;
    }
  }
  return "";
}
export const Res = ({ c, h, p, lose = c.g.lose, n = 1 }) => {
  const { g, S } = c;
  if (threeCup(S)) {
    const title = g.void ? "缺隊，這戰不算，沒人喝" : lose?.length ? teamName(S, g.tms[lose[0]]) + "墊底，每人喝一口" : "並列墊底，沒人喝";
    return html`<div class="c" role="status"><h2>${title}</h2>${lose?.some(i => c.P(i)?.dry) && html`<p>不喝酒的喝飲料</p>`}<${TrioPt} c=${c}/></div>`;
  }
  if (g.void === "few") return html`<div class="c" role="status"><h2>這局不算，沒人喝</h2><p>${g.ex.length ? c.names(g.ex) + "斷線了，" : "有人中途離開，"}能比成績的不到兩個人。</p></div>`;
  if (g.eased && g.ns) return html`<div class="c" role="status"><h2 class="mix">${each(c,g.ns)}</h2><p>連局被點名或滿八口，多口算一口。</p>${Free(c)}</div>`;
  if (lose?.length) {
    const line = recapLine(c, lose);
    if (line) p = html`${p}<br/>${line}`;
    let why = "";
    switch (S.game) {
      case "spy": why = g.win === "civ" ? "臥底全被抓了。" : g.hit ? "白板猜中大家的詞，好人輸了。" : "臥底贏了，好人喝。"; break;
      case "sheep": why = "挑到高粱，喝兩口。"; break;
      case "shrimp": why = "押冠軍免喝，押最後兩口，其餘一口。抓人另算。"; break;
      case "minor": if (Object.values(g.v).filter(x => x === 0).length * 2 !== Object.keys(g.v).length) why = "人少的那邊喝。"; break;
      case "never": if (lose.some(i => g.v[i] && !g.far?.includes(i))) why = "做過又沒猜中人數的喝。"; break;
      case "know": if (lose.some(i => i !== g.t) && !g.fall?.length) why = "猜錯主角答案的喝。"; break;
      case "wave": if (lose[0] !== g.t) why = (g.sd ? "猜對邊免喝，剩下的人裡" : "") + "差超過十格又最遠的喝。"; break;
      case "far": if (!g.duo && !lose.includes(c.me)) why = "沒押中的人裡，猜得最遠的喝。"; break;
    }
    if (why) p = why + (p || "");
  }
  const many = !h && lose?.length > 4, mix = !h && g.ns && new Set(Object.values(g.ns)).size > 1;
  return g.A && lose?.length && !S.only ? html`<div class="c" role="status"><h2>${teamName(c.S, side(c.g, lose[0]))}喝${SIPS(n)}</h2><p>${side(c.g, c.me) < 0 || c.local ? "" : side(c.g, c.me) === side(c.g, lose[0]) ? "你們這隊輸了。" : "你們這隊贏了！"}${c.g.avg && c.S.game !== "snake" ? `${p || ""}平均 ${teamName(c.S, 0)} ${GAMES[c.S.game].fmt?.(c.g.avg[0]) ?? c.g.avg[0]}，${teamName(c.S, 1)} ${GAMES[c.S.game].fmt?.(c.g.avg[1]) ?? c.g.avg[1]}` : p || ""}</p>${Free(c)}</div>` : html`<div class="c" role="status"><h2 class=${many ? "feltTitle" : mix ? "mix" : ""}>${many ? (crowd(c, lose) === "全桌" ? "全桌" : lose.length+" 人")+(mix ? "分別喝" : "各喝"+SIPS(n)) : lose?.length ? h || (mix ? each(c, g.ns) : `${crowd(c, lose)} 喝${SIPS(n)}${lose.every(i => c.P(i)?.dry) ? "飲料" : ""}`) : verdict(c, h || "這局沒人喝")}</h2>${many && (mix || crowd(c, lose) !== "全桌") && html`<p class="feltNames">${mix ? each(c,g.ns) : c.names(lose)}</p>`}${!c.g.void && p && html`<p>${p}</p>`}${Free(c)}</div>`;
};
const Me = ({ c, id, children }) => html`<b>${id === c.me ? "你" : c.nm(id)}</b>${children}`;
// 骰子停了才寫出點數
const Wake = ({ children, ms = 1500 }) => { const [on, set] = useState(false); useEffect(() => { const h = setTimeout(() => set(true), ms); return () => clearTimeout(h); }, []); return html`<div style=${`min-height:58px;opacity:${on ? 1 : 0}`}>${children}</div>`; };
export const Late = () => html`<${Pan} c><p>這局已經開始，下一局就換你加入。</p><//>`;
// 頒獎台加稱號
const TAU = Math.PI * 2, doll = (x, r, X, Y, t, s) => { if (!AR) return; const p = AR.poseS(r.f, 0, Math.floor(t / TAU * 5 * 8) & 7); x.drawImage(p, X - p.W * s / 2, Y - p.H * s / 2 + 4, p.W * s, p.H * s); };
export const Awards = ({ c, kind, v, draw, rows, badges }) => {
  const g = c.g, tab = rows || g.tab, flat = rows && rows.every(r => r.n === rows[0].n);
  const race = !g.A && !flat && finishLine(kind, tab, c.local ? null : c.me, c.names);
  const group = groupAward(kind);
  const win = g.podiumWins || [], outcome = !GAMES[kind]?.score && win.length && !race && !group && !g.A && !g.nt;
  const t = badges || awardTitles({ c, kind, rows });
  const tied = ["slide","tank","splash"].includes(kind) && tab.slice(1,4).some((r,i) => r.n === tab[i].n);
  const pod = !(shortScreen() && !c.sess.screen) && !tied && tab.length > 1 && !flat && !race?.tie && !group &&
    !["floor", "seat", "dodge"].includes(kind) && !(g.nt && kind === "gun") &&
    !(g.A && ["tank","splash","brawl","sumo","tag","snake","race2"].includes(kind)) &&
    !(outcome && (win.length > 1 || tab[0].id !== win[0]));
  const [top, setTop] = useState(pod && !matchMedia("(prefers-reduced-motion: reduce)").matches ? Math.min(3, tab.length) : 0);
  // 名單的前三名等頒獎台揭曉才寫出來，不先破梗；萬一動畫沒跑，十秒後全部寫出來
  useEffect(() => { if (!pod) return; const h = setTimeout(() => setTop(0), 10000); return () => clearTimeout(h); }, []);
  return html`${!!outcome && !pod && html`<p class="finishLine">${c.names(win)}勝出</p>`}${race && html`<p class="finishLine">${top ? "正在揭曉名次" : race.text}</p>`}${pod && html`<${Podium} seen=${i => setTop(n => Math.min(n, i))} rows=${tab} draw=${draw} pic=${i => c.pic(c.P(i)?.av)}/>`}<ul class="li aw">${tab.map((r, i) => html`<li key=${r.id} class=${(g.lose?.includes(r.id) ? "hi" : win.includes(r.id) && !pod && !GAMES[kind]?.score ? "winner" : "") + (i < top ? " wt" : "")} data-n=${i < top ? "第" + (i + 1) + " 名" : null}><img class="cup" src=${c.pic(c.P(r.id)?.av)} alt=""/>${side(g, r.id) >= 0 && html`<u class=${"t" + side(g, r.id)} aria-label=${teamName(c.S, side(g, r.id))}></u>`}<span>${c.nm(r.id)}${t[r.id] && html`<small><b>${t[r.id][0]}</b>${t[r.id][1]}</small>`}</span><em>${v(r, i)}</em></li>`)}</ul>`; };
export const Board = ({ c, rows, unit }) => html`<ul class="li">${rows.map(([i, v], k) => html`<li class=${c.g.lose?.includes(i) ? "hi" : ""}><img class="cup" src=${c.pic(c.P(i)?.av)} alt=""/>${side(c.g, i) >= 0 && html`<u class=${"t" + side(c.g, i)} aria-label=${teamName(c.S, side(c.g, i))}></u>`}<span>${c.nm(i)}</span><em>${v}${unit ? " " + unit : ""}</em></li>`)}</ul>`;

const HAND = { 0: "拳", 5: "掌", 10: "雙掌" };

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
const SIM = (t, body) => c => body(c);
// 憋八秒：數字消失以後，同桌的人在旁邊亂數
function Noise({ c }) {
  const calls = Object.entries(c.g.calls || {}), [call, set] = useState(null);
  useEffect(() => {
    if (!calls.length) return;
    set(calls[calls.length - 1]); sfx("tick");
    const t = setTimeout(() => set(null), 1400);
    return () => clearTimeout(t);
  }, [calls.length]);
  return call && html`<span class="nz" aria-hidden="true"><i key=${call[0]} style="top:12%;left:8%"><small>${c.nm(call[0])} 喊</small>${call[1]} 秒！</i></span>`;
}
// 用實際秒數，不算末輪加倍和逾時。
function timerStory(c, z) {
  const { goal, tab, rs } = c.g, rows = tab.filter(([i, x]) => x > 0 && c.P(i));
  if (rows.length < 2) return null;
  const gap = Math.max(...rows.map(([, x]) => Math.abs(x - goal)));
  if (!gap) return null;
  const far = rows.filter(([, x]) => Math.abs(x - goal) === gap), [id, time] = far[0];
  const who = far.length > 1 ? `${far.length} 人都差` : c.nm(id) + (time < goal ? "早了" : "晚了");
  return html`<p class="tableCall">${rs > 1 ? "最後一輪" : "這輪"}誰差最多？${who} ${z(gap)} 秒！</p>`;
}
// 兩邊各站了誰。w 是贏的那邊
const Camps = ({ c, S, T, w }) => {
  const label = k => !w || c.S.game === "bottle" ? "" : w === k ? "猜對　" : "猜錯　";
  const at = k => Object.keys(S || {}).filter(i => S[i] === k); return at("y").length + at("n").length > 0 && html`<div class="gsd">${["y", "n"].map((k, z) => html`<div class=${k + (!w ? "" : w === k ? " ok" : " no")}><b>${label(k)}${T[z]}${c.S.game === "bottle" ? " " + at(k).length + " 票" : ""}</b><i>${at(k).map(i => html`<img key=${i} src=${c.pic(c.P(i)?.av)} alt=${c.raw(i)}/>`)}${!at(k).length && c.S.game !== "bottle" && "沒有人"}</i></div>`)}</div>`; };
// 開票：不管幾個人，都在兩秒左右翻完。照伺服器的時間走，每支手機、電視同時翻。回傳 [翻了幾張, 翻完沒]
export const OPEN = 2300;
export function useOpen(c, n, live) {
  const on = live || c.g.ph === "end", [k, set] = useState(0);
  useEffect(() => {
    if (!on) { set(0); return; }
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
  return [Math.min(k, n), k > n];
}
const Line = ({ c }) => {
  const g = c.g, m = Math.max(60, ...g.tab.map(r => Math.min(400, r[2])));
  const points = g.tab.map(([id, x]) => ({ id, at: 50 + Math.max(-1, Math.min(1, (x - g.goal) / m)) * 43 })).sort((a, b) => a.at - b.at);
  // 每排最多六人。只挪頭像，線尾留在實際落點。
  const step = 16;
  points.forEach((p, i) => { p.left = Math.max(p.at, i < 2 ? 8 : points[i - 2].left + step); });
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    p.left = Math.min(p.left, i + 2 >= points.length ? 92 : points[i + 2].left - step);
  }
  const initials = points.map(p => [...c.nm(p.id)]);
  const suffix = new Set(initials.map(n => n[n.length - 1])).size > new Set(initials.map(n => n[0])).size;
  return html`<div class="tln" aria-hidden="true"><b></b><small>太快</small><small>太慢</small>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none">${points.map(({ left, at }, i) => html`<line x1=${left} y1=${i % 2 ? 84 : 36} x2=${at} y2="100" vector-effect="non-scaling-stroke"/>`)}</svg>
    ${points.map(({ id, at, left }, i) => html`<i key=${id} style=${`left:${at}%`}></i><img key=${"face" + id} class=${g.lose?.includes(id) ? "hi" : ""} src=${c.pic(c.P(id)?.av)} alt="" style=${`left:${left}%;--h:${i % 2 ? 0 : 1};animation-delay:${i * .09}s`}/><span class="timeName" style=${`left:${left}%;--h:${i % 2 ? 0 : 1}`}>${initials[i][suffix ? initials[i].length - 1 : 0]}</span>`)}
  </div>`;
};
export const VIEW = {
  chain, cipher, stroke, far, sneak, spy, react, bomb, mine, shrimp, king,
  fib(c) {
    const page = fib(c);
    if (c.g.ph !== "end" || !c.g.lose.length) return page;
    // 保留原本的答題結果和揭曉順序
    return page.map(v => {
      if (v.type !== Pan) return v;
      const [title, ...rows] = v.props.children;
      return html`<${Pan} c kind="answers">${title || html`<h2>答案揭曉</h2>`}<p>選到假答案的喝一口。</p>${rows}<//>`;
    });
  },
  liar(c) {
    const { g, me } = c, b = g.bid, mine = g.t === me, max = g.ids.length * 5, [n, setN] = useState(1), [f, setF] = useState(2);
    useEffect(() => { if (!mine || g.ph === "end") return; let N = b ? b[0] : Math.max(1, g.ids.length - 1), F = b ? b[1] : 2; if (b && !bidOk(g, N, F)) { F = F === 6 ? 1 : F === 1 ? 2 : F + 1; if (!bidOk(g, N, F)) { N++; F = b[1] === 1 ? 2 : b[1]; } } setN(Math.min(max, N)); setF(F); }, [g.r, mine]);
    if (g.ph === "end") return html`<${Gap} c=${c}/><${Pan}><${Res} c=${c} p=${g.lose[0] === g.by ? "人家真的有這麼多。" : "牛皮吹破了。"}/><div class="say mt">${c.nm(b[2])} 喊 ${b[0]} 個 <${Die} f=${b[1]}/></div><p class="c">${c.nm(g.by)} 抓，全場實際有 ${g.n} 個</p><ul class="li">${g.ids.map(i => html`<li><span>${c.nm(i)}</span><span class="dice" style="flex:0 0 auto">${g.d[i]?.map(x => html`<${Die} f=${x} c=${"sm" + (x === b[1] || g.wild && x === 1 ? "" : " dim")}/>`)}</span></li>`)}</ul><${Next} c=${c} t="再搖一次"/><//>`;
    if (!g.ids.includes(me) && !c.sess.screen) return html`<${Gap} c=${c}/><${Late}/>`;
    const ok = bidOk(g, n, f);
    return html`<${Gap} c=${c}/><${Pan}><div class=${b && !mine ? "c lastBid" : "c"}><p>${b ? html`<${Me} c=${c} id=${b[2]}/> 喊` : "還沒有人喊，大膽開個頭"}</p><p style="font-size:14px">全場 ${max} 顆，${g.wild ? "一點可當任何數" : "一點不萬用"}</p>${b && html`<div class="say">${b[0]} 個 <${Die} f=${b[1]}/></div>`}</div>
      ${mine ? html`<div class="step mt"><button class="b pap" aria-label="少一個" onClick=${() => { sfx("tick"); setN(Math.max(1, n - 1)); }}>−</button><div class="num" style="min-width:96px;text-align:center">${n}</div><button class="b pap" aria-label="多一個" onClick=${() => { sfx("tick"); setN(Math.min(max, n + 1)); }}>+</button></div><div class="fc mt">${[2, 3, 4, 5, 6, 1].map(x => html`<button aria-pressed=${f === x} onClick=${() => { sfx("tick"); setF(x); }}><${Die} f=${x}/></button>`)}</div>` : html`<${Dots}>輪到 ${c.nm(g.t)} 喊<//>${!mine && b && !c.sess.screen && html`<p class="c">${b[2] === me ? "猜猜誰會先抓你？" : `你有 ${matchingDice(g, me)} 顆算數，不信就抓！`}</p>`}`}
      <div class="row mt advance">${b && b[2] !== me && html`<button class=${mine ? "b pap" : "b red"} onClick=${() => { sfx("slam"); c.act("catch"); }}>抓！</button>`}${mine && html`<button class="b" style="flex:2" disabled=${!ok} onClick=${() => { sfx("ok"); c.act("bid", [n, f]); }}>${ok ? `喊 ${n} 個 ${K[f - 1]}` : "要比上一個大"}</button>`}</div><//>`;
  },
  bowl(c) {
    const { g, me } = c, sec = useLeft(c), done = me in g.v, end = g.ph === "end", D = { ...g.c, ...g.v }, k = g.k || {}, mine = g.c?.[me], left = 2 - (k[me] || 0), rows = Object.keys(D).sort((a, b) => sibala(D[b])[0] - sibala(D[a])[0]), tag = i => `${sibala(D[i])[1]}${k[i] ? `　不服 ${k[i]} 次` : ""}`, show = !done && mine && !c.sess.screen ? me : g.last;
    const low = rows[rows.length - 1], behind = i => sibala(D[i])[0] === sibala(D[low])[0];
    const bottom = !end && rows.length > 1 ? rows.filter(behind) : [];
    if (g.ph === "boom") return html`<${Gap} c=${c}/><${Pan} c><h2>${c.nm(g.bt[0])}撞${c.nm(g.bt[1])}的碗！</h2><p>${c.nm(g.last)}重擲，小的兩口，平手各一口</p><${Wake} key=${g.r}><div class="say">${c.nm(g.last)} ${sibala(D[g.last])[1]}</div><//><//>`;
    if (g.ph === "boot") { const my = me === g.t && !c.sess.screen, L = rows.filter(i => i !== g.t && c.P(i)?.on); return html`<${Gap} c=${c}/><${Pan} c><h2>${my && !c.local ? "你最小！" : `${c.nm(g.t)}最小`}　${sibala(D[g.t])[1]}</h2>${my ? html`<p>兩人重擲，小的兩口，平手各一口</p><div class="pk mt shp">${L.map(i => html`<button class="o" key=${i} onClick=${() => { sfx("slam"); buzz(40); c.act("boot", i); }}><img class="cup" src=${c.pic(c.P(i)?.av)} alt=""/>${c.nm(i)}<em>${sibala(D[i])[1]}</em></button>`)}</div><button class="b pap sm mt advance" onClick=${() => { sfx("tap"); c.act("boot", 0); }}>不撞，認了喝${SIPS(1 + (sibala(D[g.t])[0] === 3 ? 1 : 0) + (k[g.t] || 0))}</button>` : html`<${Dots}>他在想要撞誰的碗<//><${Board} c=${c} rows=${rows.map(i => [i, tag(i)])}/>`}${!c.local && html`<${Clk} n=${sec}/>`}<//>`; }
    return html`<${Gap} c=${c}/><${Pan}>${end ? html`<${Res} c=${c} n=${g.n || 1} h=${g.lose.length ? null : new Set(rows.map(i => sibala(D[i])[0])).size > 1 ? "最小的人先走了，沒人喝" : "全部平手，碰個杯"} p=${g.bt ? `${c.nm(g.bt[0])}撞${c.nm(g.bt[1])}，${g.lose.length > 1 ? "一樣大，兩個都喝。" : g.lose[0] === g.bt[0] ? "撞輸了。" : "撞贏了！"}` : g.lose.length ? "最低分喝一口，並列都算。每次不服加一口，三點再加一口。" : ""}/>` : show && D[show] && html`<div key=${show===g.last ? rollKey(g) : show} class=${show===g.last ? "say feltScore" : "say"}>${sibala(D[show])[1]}</div><p class="c">${c.nm(show)}${k[show] ? "不服再擲的" : "擲的"}</p>`}${bottom.length > 0 && html`<p class="tableCall">${bottom.length > 1 ? "並列最小" : "暫時最小"}　${bottom.length > 2 ? bottom.length + " 人" : c.names(bottom)} · ${sibala(D[low])[1]}${bottom.includes(me) && !done && !c.local ? "，要拚重擲嗎？" : ""}</p>`}${!end && !done && mine && !c.sess.screen && g.ids.includes(me) && html`<div class="two2b mt"><button class="b" onClick=${() => { sfx("ok"); c.act("keep"); }}>${c.local ? c.nm(me) + "，" : ""}認了</button><button class="b pap" onClick=${() => { buzz(30); c.act("roll"); }}>不服，再擲<small>${left > 1 ? "還有兩次" : "最後一次"}，墊底 ${(k[me] || 0) + 2} 口，三點再加一口</small></button></div>`}${rows.length > 0 && html`<${Board} c=${c} rows=${rows.map(i => [i, tag(i)])}/>`}${end ? html`<${Next} c=${c} t="再擲一輪"/>` : !g.ids.includes(me) ? c.sess.screen ? html`<${Wait} c=${c}/>` : html`<p class="c">下一局就換你加入。</p>` : done ? html`<${Wait} c=${c}/>` : mine ? null : html`<p class="c">先湊一對，再比另外兩顆的總點數。最小喝一口，三點再加一口。</p><button class="b mt" onClick=${() => { buzz(30); c.act("roll"); }}>${c.local ? c.nm(me) + "，擲下去" : "擲下去"}</button>`}<//>`;
  },
  gate(c) {
    const { g, me } = c, R = "A 2 3 4 5 6 7 8 9 10 J Q K".split(" "), a = R[g.a % 13], b = R[g.b % 13], w = g.b % 13 - g.a % 13 - 1, mine = me === g.t && !c.sess.screen, end = g.ph === "end", S = g.side || {}, left = useLeft(c);
    if (g.ph === "flip") return html`<${Gap} c=${c}/><${Pan} c><h2>${c.nm(g.t)}押${SIPS(g.bet)}，開牌！</h2><${Camps} c=${c} S=${S} T=${["挺他", "不信"]} w=${g.ph === "flip" ? null : g.out === "in" ? "y" : "n"}/><//>`;
    if (end) return html`<${Gap} c=${c}/><${Pan} c><${Res} c=${c} n=${g.out === "fold" ? 1 : g.n || g.bet} h=${g.lose.length ? null : g.lone ? "這局沒人喝" : "射進了，大家碰個杯"} p=${g.hot ? `${g.lose.includes(g.t) ? c.nm(g.t) + (g.out === "post" ? "撞柱" : "射歪了") + "，喝" + SIPS(g.ns?.[g.t] ?? (g.out === "post" ? Math.min(4, g.bet * 2) : g.bet)) + "。" : ""}${c.nm(g.lone)}是唯一押對的，${g.lose.includes(g.hot) ? "指定" + c.nm(g.hot) + "喝兩口。" : "點的人免喝。"}` : !g.lose.length ? "沒有人不信他。" : { in: `${c.nm(g.t)} 射進了，指定他喝。`, post: `撞柱加倍，最多四口。${g.lose.length > 1 ? "挺他陪喝。" : ""}`, miss: `射歪了。${g.lose.length > 1 ? "挺他的一起喝。" : ""}`, fold: w > 0 ? `${a} 和 ${b} 中間${w === 1 ? "只收 " + R[g.a % 13 + 1] : "有 " + w + " 種點數"}，棄射。` : "不敢射，喝一口走人。" }[g.out]}/><${Camps} c=${c} S=${S} T=${["挺他", "不信"]} w=${g.ph === "flip" ? null : g.out === "in" ? "y" : "n"}/>${g.double?.length > 0 && html`<p>少數押對，${c.names(g.double)}拿兩勝</p>`}<${Next} c=${c} t="換下一位射"/><//>`;
    if (g.ph === "give" && g.lone) { const me1 = me === g.lone && !c.sess.screen; return html`<${Gap} c=${c}/><${Pan} c><h2>${me1 ? "只有你押對！" : `只有${c.nm(g.lone)}押對`}</h2><p>${g.out === "in" ? `${c.nm(g.t)}射進了。` : `${c.nm(g.t)}${g.out === "post" ? "撞到門柱" : "射歪了"}，喝${SIPS(g.n)}。`}${me1 ? "挑一個押錯的人喝兩口" : ""}</p>${me1 ? html`<${People} c=${c} ids=${g.ok} on=${i => c.act("give", i)}/>` : html`<${Camps} c=${c} S=${S} T=${["挺他", "不信"]} w=${g.out === "in" ? "y" : "n"}/><${Dots}>${c.nm(g.lone)}正在點名<//>`}<//>`; }
    if (g.ph === "give") return html`<${Gap} c=${c}/><${Pan} c>${mine || c.local ? html`<h2>進了！誰喝${SIPS(g.bet)}？</h2>${Object.values(S).includes("n") && html`<p>從不信你的人裡面挑一個</p>`}<${People} c=${c} ids=${g.ok || c.ids.filter(i => i !== g.t)} on=${i => c.act("give", i)}/>` : html`<h2>${c.nm(g.t)}射進了！</h2><${Camps} c=${c} S=${S} T=${["挺他", "不信"]} w=${g.ph === "flip" ? null : g.out === "in" ? "y" : "n"}/><${Dots}>他正在挑人喝<//>`}<//>`;
    const v = g.v[me], N = g.need || [], got = N.filter(i => i in g.v).length;
    return html`<${Gap} c=${c}/><${Pan} c><h2>${mine && !c.local ? "你" : c.nm(g.t)}瞄準 ${a} 和 ${b} 之間</h2><div class="gateRanks" aria-hidden="true">${R.map((rank, i) => html`<b class=${rank === a || rank === b ? "post" : i > g.a % 13 && i < g.b % 13 ? "goalRank" : ""}>${rank}</b>`)}</div><p>50 張中 ${w * 4} 進、6 撞柱，撞柱加倍最多四口${!c.local && c.ids.length >= 4 ? "。少數押對兩勝，獨中可點人喝兩口" : ""}</p>${mine || c.local ? g.bet ? html`<${Dots}>你押${SIPS(g.bet)}，等大家選邊　${got} / ${N.length}<//>` : html`<div class="row mt">${[1, 2, 3].map(n => html`<button class="b pap" onClick=${() => { sfx("whoosh"); c.act("shoot", n); }}>押${SIPS(n)}</button>`)}</div><button class="b pap sm mt" onClick=${() => c.act("fold")}>不敢射，喝一口</button>`
      : c.sess.screen ? html`<${Dots}>${g.bet ? `${c.nm(g.t)}押${SIPS(g.bet)}，還有 ${left} 秒選邊` : `${c.nm(g.t)}正在考慮，其他人選邊　${got} / ${N.length}`}<//>`
      : html`<div class="pk two mt gateSide"><button class="o big y" aria-pressed=${v === "y"} onClick=${() => { sfx("tap"); buzz(10); c.act("stand", "y"); }}>挺他<em>沒進可能陪喝</em></button><button class="o big n" aria-pressed=${v === "n"} onClick=${() => { sfx("tap"); buzz(10); c.act("stand", "n"); }}>不信<em>進球可能被點名</em></button></div><${Dots}>${g.bet ? `${c.nm(g.t)}押${SIPS(g.bet)}，${v ? `你選「${v === "y" ? "挺他" : "不信"}」，還差 ${N.length - got} 人` : `還有 ${left} 秒，沒選就算不信`}` : `${c.nm(g.t)}正在考慮`}<//>`}<//>`;
  },
  bottle(c) {
    const { g, me } = c, left = useLeft(c);
    if (g.ph === "ready") return html`<${Gap} c=${c}/><${Pan} c><h2>${me === g.from ? "換你轉，這次不會轉到你" : `等${c.nm(g.from)}轉酒瓶`}</h2>${me === g.from ? html`<button class="b mt" onClick=${() => c.act("spin")}>轉動酒瓶</button>` : html`<${Dots}>瓶口優先指向還沒被點過的人<//>`}<//>`;
    if (g.ph === "spin") return html`<${Gap} c=${c}/><${Pan} bare c><h2 class="feltTurning">${c.local ? "猜猜會選哪一種？" : "轉啊轉"}</h2><${Cheer} c=${c}/><//>`;
    if (g.ph === "choose") return html`<${Gap} c=${c}/><${Pan} c><h2>${me === g.t ? "就是你！選一個" : `${c.nm(g.t)} 被指到了`}</h2>${me === g.t ? html`<div class="pk two mt"><button class="o big n" onClick=${() => { sfx("card"); c.act("kind", "ask"); }}>真心話</button><button class="o big y" onClick=${() => { sfx("card"); c.act("kind", "dare"); }}>大冒險</button></div>` : html`<${Dots}>猜猜看，會選真心話還是大冒險？<//>`}<//>`;
    return html`<${Gap} c=${c}/><${Q} k=${g.q} t=${g.kind === "ask" ? "真心話" : "大冒險"} col=${g.kind === "ask" ? RED : "#1f8a5b"}>${g.q}<//><${Pan} c>${g.ph === "end" ? html`<${Res} c=${c} n=${g.n || 2} h=${g.ok ? `${c.nm(g.t)}過關！` : null} p=${g.ok ? "" : g.n === 1 ? "「太敷衍」超過半數選票。" : "放棄挑戰，喝兩口。"}/><${Camps} c=${c} S=${g.side} T=${["過關", "太敷衍"]} w=${g.ok ? "y" : "n"}/><${Next} c=${c} t="再轉一次"/>`
      : g.ph === "judge" ? c.local || me !== g.t && !c.sess.screen ? html`<h2>${c.local ? "大家說，算不算過關？" : `${c.nm(g.t)}做得怎麼樣？`}</h2><div class="pk two mt">${[["y", "過關"], ["n", "太敷衍"]].map(([k, t]) => html`<button class=${"o big " + k} aria-pressed=${g.v[me] === k} onClick=${() => { sfx("tap"); buzz(10); c.act("rate", k); }}>${t}</button>`)}</div>${!c.local && html`<${Dots}>還有 ${left} 秒，過半敷衍就要喝<//>`}` : html`<h2>${me === g.t && !c.sess.screen ? "評審在打分數" : `${c.nm(g.t)}等評審打分數`}</h2><${Dots}>${(g.need || []).filter(i => i in g.v).length} / ${(g.need || []).length} 人評好了<//>`
      : me === g.t ? html`${!g.sw && html`<button class="b pap sm" onClick=${() => { sfx("card"); c.act("swap"); }}>這題不行，換一題（只能換一次）</button>`}<div class="row advance mt"><button class="b pap" onClick=${() => c.act("drink")}>我喝兩口</button><button class="b grn" onClick=${() => { sfx("ok"); c.act("done"); }}>做完了</button></div>` : html`<${Dots}>看 ${c.nm(g.t)} 表演，做完再評分<//>`}<//>`;
  },
  draw(c) {
    const { g, me } = c, my = me === g.t, [t, set] = useState(""), box = useRef(null), [left, setL] = useState(80); useEffect(() => set(""), [g.r]);
    useEffect(() => { if (g.ph !== "draw") return; const f = () => setL(Math.max(0, Math.ceil((g.endAt - c.sess.now()) / 1000))), h = setInterval(f, 250); f(); return () => clearInterval(h); }, [g.r, g.endAt]);
    const say = () => { if (t.trim()) { sfx("tap"); c.act("say", t); set(""); } };
    if (g.ph === "choose") return html`<${Gap}/><${Pan} c>${my ? html`<h2>挑個詞畫，逾時選第一個</h2><div class="pk w mt">${g.w2.map((w, i) => html`<button class="o big" onClick=${() => { sfx("ok"); c.act("word", i); }}>${w}</button>`)}</div>` : html`<h2>${c.nm(g.t)} 正在挑題目</h2><${Dots}>先看輪廓，畫個圈會是什麼？<//>`}<//>`;
    return html`<div class="two2"><div class=${"dwh" + (!my && g.ph === "draw" ? " guessing" : "")} style="padding:0 16px 8px;display:flex;justify-content:space-between;align-items:baseline"><strong style="font:400 27px var(--sign)">${g.ph === "end" ? `答案是${g.word}` : my ? `畫「${g.word}」` : html`<span class="gwd" aria-label=${`${g.len} 個字` + (g.tip?.some(Boolean) ? "，提示 " + g.tip.map(x => x || "空").join("") : "")}>${(g.tip || Array(g.len).fill("")).map((x, i) => html`<i key=${i + x} class=${x ? "on" : ""}>${x}</i>`)}</span>`}</strong>${g.ph === "draw" && html`<span class="guessed">${Object.keys(g.v).length} 人猜中${g.praise && my ? " · " + g.praise + " 次打氣" : ""}</span>`}${g.ph === "draw" && html`<strong class=${left <= 5 ? "lastFive" : ""} role="timer" style=${`font:400 32px var(--sign);color:${left < 11 ? "#ff7a5c" : "var(--yel)"}`}>${left}</strong>`}</div>${g.ph === "end" && c.sess.ink?.length > 0 ? html`<${Pic} key="pic" d=${c.sess.ink.map(m => [m.h, m.w, ...m.p])} play/>` : html`<${Pad} c=${c} my=${my && g.ph === "draw"} md=${g.md} key="pad"/>`}${html`<${Pan}>${g.ph === "end" ? html`<${Res} c=${c} n=${g.lose[0] === g.t ? 2 : 1} p=${g.lose[0] === g.t ? "沒人看得懂，畫家負責。" : g.lose.length ? "沒猜出來。" : g.savedClose ? "很接近也過關，沒人喝。" : "全部猜中，畫得真好。"}/>${g.log.some(q => q[1]) && html`<p class="c">猜過 ${g.log.filter(q => q[1]).slice(-3).map(q => q[1]).join("、")}</p>`}<${Next} c=${c} t="換下一位畫"/>${c.sess.ink?.length > 0 && html`<${Keep} c=${c} o=${() => ({ t: "酒後畫家", s: `這是「${g.word}」`, L: [{ who: `${c.raw(g.t)} 畫的`, d: c.sess.ink.map(s => [s.h, s.w, ...s.p]) }] })}/>`}` : html`<div class=${"log" + (my ? " dr" : "")} ref=${box} style=${my ? "height:118px;justify-content:flex-end;overflow:hidden" : "height:88px;justify-content:flex-end;overflow:hidden;margin-bottom:10px"}>${!g.log.length && html`<p>${my ? "大家的答案會出現在這裡" : "從輪廓猜答案，猜錯再試"}</p>`}${g.log.slice(my ? -4 : -3).map(([i, s, k]) => html`<span class=${s === null ? "g" : k ? "k" : ""}>${c.nm(i)} ${s === null ? "猜中了！" : s}${k ? html`<em>很接近！</em>` : ""}</span>`)}</div>${my ? null : me in g.v ? g.cheer ? html`<${Cheer} c=${c}/>` : html`<${Dots}>猜中了，等一下選最好笑的錯答<//>` : html`<div class="join mt"><input class="in" maxlength="24" placeholder="打字搶答" aria-label="你的答案" value=${t} onInput=${e => set(e.target.value)} onKeyDown=${e => e.key === "Enter" && !e.isComposing && say()}/><button class="b" style="flex-basis:88px" onClick=${say}>猜</button></div>`}`}<//>`}</div>`;
  },
  brow(c) {
    const { g } = c; if (g.ph !== "end") return html`<${BrowGame} c=${c}/>`;
    return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : g.A ? "兩隊平手，沒人喝" : g.quick ? "墊底同分，沒人喝" : g.ids.length < 3 ? "兩個人猜得一樣多，沒人喝" : "默契都一樣好，沒人喝"} p=${g.lose.length ? g.A ? g.quick ? "平均猜對比較少的那隊喝。" : "猜對比較少的那隊喝。" : g.ids.length < 3 ? "只比自己猜對的題數，猜得少的喝。" : "猜的跟演的都算，平均最少的喝。" : ""}/>${!g.A && html`<${Board} c=${c} rows=${g.tab.map(r => [r.id, `平均 ${r.n}`])} unit="個"/>`}<${Log} c=${c}/><${Next} c=${c} t="再玩一場"/><//>`;
  },
  quip(c) {
    const { g } = c; if (!g.nd && !g.tab) return html`<${Gap}/><${Pan} c><h2>神回覆改版了</h2><p>換成兩個人一對一比好笑。</p><${Next} c=${c} t="開新的一局"/><//>`; if (g.ph !== "end") return html`<${Quip} c=${c}/>`; const B = best(g);
    return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : "一樣好笑，沒人喝"} p=${g.lose.length ? "總分最低，下次想好笑一點。" : ""}/>${B.length > 0 && html`<ul class="qtops">${B.slice(0, 2).map(x => html`<li key=${x.q + x.p}><p>${Zh(x.q.replace(/＿+/, "＿＿＿"))}</p><b>${Zh(x.a)}</b><small>${c.nm(x.p)}　${x.full ? "全票" : x.n + " 票"}${g.pt?.[x.p] != null ? "，總分 " + g.pt[x.p] : ""}</small></li>`)}</ul>`}<${Board} c=${c} rows=${g.tab.map(r => [r.id, r.n + " 分", r.full ? `${r.full} 次神回覆` : null])}/><${Next} c=${c} t="再比一場"/>${B.length > 0 && html`<${Keep} c=${c} o=${() => ({ t: "神回覆", s: "", L: B.flatMap(x => [{ who: "題目", t: x.q.replace(/＿+/, "＿＿＿") }, { who: `${c.raw(x.p)}　${x.n} 票`, t: x.a, hot: x === B[0] }]) })}/>`}<//>`;
  },
  gossip: c => html`<${Gossip} c=${c}/>`,
  soup: c => html`<${Soup} c=${c}/>`, sheep,
  sign: c => c.g.ph === "end" ? html`<${SignEnd} c=${c}/>` : html`<${SignGame} c=${c}/>`,
  letter(c) {
    const { g, me } = c, left = useLeft(c), timer = g.endAt && g.ph !== "end" ? html`<small class="mailTime">剩 ${left} 秒</small>` : null;
    if (g.ph === "write") return html`<${Gap} scene=${c}/><${Q} k=${g.q}>${g.q}<//><${Pan} c>${timer}${c.sess.screen || me in g.v && !c.local ? html`<h2>${c.sess.screen ? "大家正在寫信" : "信寄出了"}</h2><${Wait} c=${c} min="2"/>` : html`<${Text} c=${c} max="60" rows="3" ph="寫一句就好，60 字以內" btn="封起來"/>`}<//>`;
    const clue = g.trick, moment = g.ph === "end" && clue && html`<p class="turnPoint">第 ${clue.i + 1} 封騙過 ${clue.miss} 個人，${clue.votes === clue.miss ? "沒人猜中" : `只有 ${clue.votes - clue.miss} 人猜中`}。</p>`;
    if (g.ph === "pair" || g.pr) { const end = g.ph === "end", [x, y] = g.duo, L = g.box.slice(g.i), au = !c.local && g.duo.includes(me), see = i => end ? L[i][0] : g.v[me] === undefined ? null : g.v[me] ? g.duo[1 - i] : g.duo[i];
      return html`<${Gap} scene=${c}/><${Pan} c>${end ? html`<${Res} c=${c} h=${g.lose.length ? null : "沒有人要喝"} p=${!g.lose.length ? "" : g.bad?.length ? "配錯信的喝。" : "沒有人配錯，兩個作者一起喝。"}/>` : html`${timer}<h2>最後兩封，哪封是誰的？</h2><p>${au ? "其中一封是你寫的。替自己辯解，或故意誤導大家" : c.sess.screen ? `作者是${c.nm(x)}和${c.nm(y)}` : `${c.local ? c.nm(me) + "，" : ""}配錯另喝一口，全對換兩位作者喝`}</p>`}${moment}${end && !c.local && html`<p class="tableCall">${Object.keys(g.v).length ? `${Object.keys(g.v).length} 人猜，${Object.keys(g.v).length - (g.bad || []).length} 人兩封都認對` : "這次沒人猜"}</p>`}<div class="ltr">${L.map((b, i) => html`<div key=${i}><p>${b[1]}</p><b>${see(i) ? c.nm(see(i)) : "？"}</b></div>`)}</div>${end ? html`<${Next} c=${c} t="換一個題目"/>` : html`${!au && !c.sess.screen && html`<div class="pk two mt ltk">${[0, 1].map(k => html`<button class="o" key=${k} aria-pressed=${g.v[me] === k} onClick=${() => { sfx("card"); buzz(10); c.act("vote", k); }}><span>第一封<b>${c.nm(g.duo[k])}</b></span><span>第二封<b>${c.nm(g.duo[1 - k])}</b></span></button>`)}</div>`}<${Wait} c=${c}/>`}<//>`; }
    const b = g.box[g.i], sh = g.ph !== "read";
    return html`<${Gap} scene=${c}/><${Q} k=${g.i} t=${html`<span class="mailStep">第 ${g.i + 1} 封 ${g.box.map((_, i) => html`<i class=${i <= g.i ? "read" : ""}></i>`)} 共 ${g.box.length} 封${!sh && timer}</span>`}>${b[1]}<//><${Pan} c>${sh ? html`<${Res} c=${c} h=${`是 ${c.nm(b[0])} 寫的`} p=${g.lose.length ? `${c.names(g.lose)} 喝一口${g.lose[0] === b[0] ? "，全部人都認得你" : "，猜錯作者了"}${g.full?.length ? `。${c.names(g.full)}也猜錯，但已經喝滿三口` : ""}` : g.full?.length ? "猜錯的人都喝滿三口了" : "沒有人要喝"}/>${moment}${!c.local && g.ph === "show" && html`<p class="tableCall">${letterReaders(c, b[0])}</p>`}${g.ph === "show" ? html`<button class="b mt advance" onClick=${() => { if (!c.flush()) { sfx("card"); c.act("more"); } }}>拆下一封${g.endAt ? `（${left} 秒後自動拆）` : ""}</button>` : html`<${Next} c=${c} t="換一個題目"/>`}` : html`<p>${g.mine ? "這封是你寫的，隨便投一個，別露餡" : `${c.local ? c.nm(me) + "，" : ""}你覺得是誰寫的？`}</p>${!c.local && me in g.v && html`<p>找一句最像他的用詞，揭曉後說說看。</p>`}<${People} c=${c} ids=${g.who || []} sel=${g.v[me]} on=${i => c.act("vote", i)}/><${Wait} c=${c}/>`}<//>`;
  },
  likely, never, minor, know, wave, deep,
  timer(c) {
    const { g, me } = c, [t0, set] = useState(0), [now, setN] = useState(0), sent = me in g.v, from = useRef(0), fk = useRef([0, 0, 1]), fg = useRef(null), rd = g.rd || 0; useEffect(() => { set(0); setN(0); from.current = performance.now(); fk.current = [0, 0, 1]; if (g.ph === "show") sfx("clink"); }, [g.r, me]); useEffect(() => { if (!t0 || sent) return; let h; const f = () => { const n = performance.now() - t0, k = fk.current; /* 假時鐘：一下快一下慢，看著它數一定數錯 */ if (Math.random() < .02) k[2] = .45 + Math.random() * 1.3; k[0] += (n - k[1]) * k[2]; k[1] = n; setN(n); h = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(h); }, [t0, sent]);
    const z = v => (v / 100).toFixed(2), R = ["第一回合", "第二回合，假時鐘", "最後一回合，按住不放"];
    if (g.ph === "show") return html`<${Gap}/><${Pan} kind="timerReport"><div class="c"><h2>${R[rd].slice(0, 4)}　${z(g.goal)} 秒</h2></div><${Line} c=${c}/><${Board} c=${c} rows=${g.tab.map(([i, x, d]) => [i, `${x === g.goal ? "差" : x < g.goal ? "早" : "晚"} ${z(Math.abs(x-g.goal))} 秒　累計 ${z(g.sum[i] || d)} 秒`])}/><${Dots}>${rd ? "下一回合要按住，誤差算兩倍" : "下一回合有假時鐘，別看它"}<//><//>`;
    if (g.ph === "end") return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : g.hit?.length ? "全部賭中，沒人喝" : "一樣準，沒人喝"} n=${g.n || 1} p=${(g.lose.length ? g.hit?.length ? "賭中的免喝，其他人裡總誤差最大的喝兩口。" : g.fin?.[0]?.[1] === g.fin?.at(-1)?.[1] ? "" : "總誤差最大的喝。" : "") + ([g.hit?.length ? `${c.names(g.hit)}賭中了。` : "", g.flop?.length ? `${c.names(g.flop)}沒賭中，上面已含賭注。` : ""].join("") || (g.rs > 1 ? "第三回合誤差算兩倍。" : `目標 ${z(g.goal)} 秒`))}/>${timerStory(c, z)}${!(g.rs > 1) && html`<${Line} c=${c}/>`}<${Board} c=${c} rows=${(g.fin || g.tab.map(r => [r[0], r[2]])).map(([i, d]) => [i, `${g.rs > 1 ? "累計差" : "差"} ${z(d)} 秒`])}/><${Next} c=${c} t="再憋一次"/><//>`;
    if (c.over) return html`<${Gap}/><${Pan} c><h2>時間到</h2><p>目標 ${z(g.goal)} 秒</p><//>`;
    if (!g.ids.includes(me)) return html`<${Watch} c=${c}/>`; const hold = rd === 2, fin = rd + 1 >= (g.rs || 1), bet = g.dr?.[me], dares = Object.keys(g.dr || {}).filter(i => g.dr[i] && i !== me), end = () => { sfx("ding"); c.act("score", (performance.now() - t0) / 10); };
    const go = e => { e.preventDefault(); if (sent || performance.now() - from.current < 700) return; if (!t0) { sfx("go"); if (hold) fg.current = e.pointerId; if (hold && e.pointerId != null) try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} set(performance.now()); } else if (!hold && now > 400) end(); }, up = e => { if (hold && t0 && !sent && e.pointerId === fg.current) end(); }, lost = e => { /* 系統打斷的不算放手，重新按住再來 */ if (hold && t0 && !sent && e.pointerId === fg.current) { set(0); setN(0); from.current = 0; } };
    const press = e => { if (sent && !c.local && !g.calls?.[me]) c.act("heckle"); else go(e); }, key = e => e.key === "Enter" || e.key === " ";
    const waiting = sent && !c.local ? g.need.filter(id => !(id in g.v)) : [];
    return html`<div class="c tmh"><p>${c.local ? c.nm(me) + "，" : ""}${g.rs > 1 ? R[rd] + "，目標秒數" : "本局目標"}</p><div class="num" style="font-size:88px;line-height:1.1;color:var(--yel)">${z(g.goal)}<small> 秒</small></div>${fin && !t0 && !sent ? html`<button class=${"b sm" + (bet ? " red" : " pap")} aria-pressed=${!!bet} onClick=${() => { sfx(bet ? "tap" : "slam"); buzz(20); c.act("dare", bet ? 0 : 1); }}>${bet ? "賭了：差不到 0.30 秒" : "敢不敢賭差不到 0.30 秒？"}</button><p>賭中免喝，輸家喝兩口。沒中自己多喝一口</p>` : bet ? html`<p><b>你賭了差不到 0.30 秒</b></p>` : ""}${dares.length > 0 && html`<p>${c.names(dares)}下了賭注</p>`}</div><button class=${"slab tmb " + (sent ? "dn" : t0 ? "ho" : "")} style="touch-action:none;-webkit-touch-callout:none" onPointerDown=${press}
      onKeyDown=${e => { if (key(e)) { e.preventDefault(); if (!e.repeat) press(e); } }}
      onKeyUp=${e => { if (key(e)) up(e); }} onBlur=${lost}
      onClick=${e => { if (!e.detail && !hold) press(e); }} onPointerUp=${up} onPointerCancel=${lost} onContextMenu=${e => e.preventDefault()}>${waiting.length ? html`<span class="timing" aria-label="還在計時">${waiting.map(id => html`<span key=${id}><img src=${c.pic(c.P(id)?.av)} alt=""/>${c.raw(id)}</span>`)}</span>` : html`<${Breath} s=${sent ? "out" : t0 ? "hold" : "idle"}/>` }${!!t0 && !sent && now > 2000 && html`<${Noise} c=${c} key=${g.r + me}/>`}${sent ? html`<strong>${z(g.v[me])} 秒</strong><span>${g.v[me] === g.goal ? "正好命中" : (g.v[me] < g.goal ? "早了 " : "晚了 ") + z(Math.abs(g.v[me]-g.goal)) + " 秒"}</span>${!c.local && html`<span class="timerCall">${g.calls?.[me] ? "你喊了 " + g.calls[me] + " 秒" : "點一下喊假秒數鬧大家"}</span>` }<${Wait} c=${c} open=${false}/>` : html`<strong>${!t0 ? hold ? "按住開始" : "點開始，再點停" : rd === 1 && now > 1200 ? (fk.current[0] / 1000).toFixed(2) : now < 2000 ? (now / 1000).toFixed(2) : hold ? "到了就放開" : "到了就按"}</strong>${rd === 1 && !!t0 && now > 1200 && html`<small class="tfk">假的，別看</small>`}`}</button>`;
  },
  brawl(c) {
    const { g, me } = c;
    if (g.ph === "ready" && c.S.only && !c.S.only.includes(me)) return html`<${Gap}/><${Pan} c><h2>${c.S.only.map(c.raw).join(" 對 ")}</h2><${Dots}>他們正在挑角色<//>${c.boss && html`<button class="b mt advance" onClick=${() => { sfx("ok"); c.act("go"); }}>開打</button>`}<//>`;
    if (g.ph === "ready") return html`<${Gap}/><${Pan} c pick><h2>${c.sess.screen ? "在手機上挑角色" : "選角撿瓶蓋"}</h2><p>這場在<b>${MAPS[g.map || 0].n}</b>，${MAPS[g.map || 0].s}。</p>${FIGHTERS[g.fs[me]] && !c.sess.screen && html`<div class="fgk" role="status"><p><b>技能　${FIGHTERS[g.fs[me]].k}</b>${FIGHTERS[g.fs[me]].kd}</p><p><b>大招　${FIGHTERS[g.fs[me]].s}</b>打中人集滿氣就能放</p></div>`}<div class="pk two mt fgs">${FK.map(f => html`<button class="o col2" style="min-height:118px;padding:6px 6px 10px" aria-pressed=${g.fs[me] === f} onClick=${() => { sfx("tap"); c.act("pick", f); }}><${Fighter} f=${f}/><span style="font:400 22px/1 var(--sign)">${FIGHTERS[f].n}</span><em>${FIGHTERS[f].d}</em></button>`)}</div>${c.boss ? html`<button class="b mt advance" onClick=${() => { sfx("ok"); c.act("go"); }}>開打</button>` : html`<${Dots}>等房主開打<//>`}<//>`;
    if (g.ph === "end") return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : "平分秋色，沒人喝"} p=${!g.lose.length ? "" : g.A ? "平均瓶蓋比較少的那隊喝。" : "瓶蓋最少的喝，一樣多就比打倒幾個。"}/><${Awards} c=${c} kind="brawl" v=${r => `${r.cap} 蓋`} draw=${doll}/><${Next} c=${c} t="再打一場"/><//>`;
    return html`<${Arcade} c=${c} kind="brawl" key=${g.seed}/>`;
  },
  slide(c) { const { g } = c; return g.ph === "end" ? html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : "大家同分，沒人喝"} p=${g.lose.length ? "總分最低的喝，同分一起喝。" : ""}/><${Awards} c=${c} kind="slide" rows=${g.tab} v=${r => `總分 ${r.n}${r.best == null ? "" : "，單杯最高 " + r.best}`}/><${Next} c=${c} t="再滑一局"/><//>` : html`<${Arcade} c=${c} kind="slide" key=${g.seed}/>`; },
  splash(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Arcade} c=${c} kind="splash" key=${g.seed}/>`;
    return html`<${Gap}/><${Pan}><${Res} c=${c} p=${!g.lose.length ? "" : g.A ? "分數比較低的那隊喝。" : "最低分喝，同分一起喝。"}/><${Awards} c=${c} kind="splash" rows=${g.tab} v=${r => `${r.n} 分`}/><${Next} c=${c} t="再潑一場"/><//>`;
  },
  tank(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Arcade} c=${c} kind="tank" key=${g.seed}/>`;
    return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : "平手，沒人喝"} p=${!g.lose.length ? "" : g.A ? "贏的局數比較少的那隊喝。" : "最低分喝，同分一起喝。"}/><${Awards} c=${c} kind="tank" rows=${g.tab} v=${r => `贏 ${r.n} 局`}/><${Next} c=${c} t="再轟一場"/><//>`;
  },
  gun(c) {
    const { g, me } = c, tn = i => teamName(c.S, i), L = Object.keys(g.tms || {}).filter(i => c.P(i));
    if (g.ph === "ready") return html`<${Gap}/><${Pan} c><h2>${g.nt ? c.boss ? "選打法，確認隊伍" : c.sess.screen ? "隊伍分好了" : "看看你在哪隊" : "各打各的"}</h2><p>地圖是<b>${GMAPS[g.map].n}</b>，${GMAPS[g.map].s}。</p>${g.nt > 0 && html`<div class="gmd mt">${MODES.map((m, i) => html`<button aria-pressed=${g.md === i} disabled=${!c.boss} onClick=${() => { sfx("tap"); c.act("md", i); }}><b>${m.n}</b><span>${m.d}</span></button>`)}</div><div class=${"tms mt gt" + g.nt}>${Array.from({ length: g.nt }, (_, i) => html`<div class=${"t" + i}><b>${tn(i)}</b>${L.filter(p => g.tms[p] === i).map(p => html`<span class=${p === me ? "mine" : ""}>${c.nm(p)}</span>`)}${!L.some(p => g.tms[p] === i) && html`<span style="opacity:.65">電腦上場</span>`}${!g.fix && g.tms[me] !== i && !c.sess.screen && html`<button onClick=${() => { sfx("tick"); c.act("team", i); }}>換來這隊</button>`}</div>`)}</div>${!c.S.only && html`<p style="font-size:14px;margin-top:8px">${threeCup(c.S) ? "缺人電腦補，同分比放倒數。" : "缺人電腦補，電腦免喝。"}</p>`}`}${c.boss ? html`<button class="b mt advance" onClick=${() => { sfx("ok"); c.act("go"); }}>開打</button>${g.nt > 0 && !g.fix && c.ids.length > 2 && html`<button class="b pap sm mt" onClick=${() => { sfx("shake"); c.act("mix"); }}>重新打散</button>`}` : html`<${Dots}>等房主開打<//>`}<//>`;
    if (g.ph === "end") { const o = [...new Set(g.tab.map(x => x.tm))]; return html`<${Gap}/><${Pan}>${g.nt ? html`<div class="c" role="status">${threeCup(c.S) ? html`<${Res} c=${c}/>` : html`<h2>${g.lose.length ? `${[...new Set(g.lose.map(i => g.tms[i]))].map(i => tn(i)).join("、")}喝一口` : verdict(c, "平分秋色，沒人喝")}</h2>${g.lose.length > 0 && html`<p>分數最低的隊伍喝，同分就比放倒幾個，少的喝。</p>`}`}<${Moment} c=${c}/>${!threeCup(c.S) && html`<div class="gsc">${g.sc.map((v, i) => html`<span class=${"t" + i}>${tn(i)}<b>${v}</b></span>`)}</div>`}</div>` : html`<${Res} c=${c} h=${g.lose.length || o.length < 2 ? null : "平分秋色，沒人喝"} p="放倒最少的喝。"/>`}<${Awards} c=${c} kind="gun" v=${r => `${r.k} 倒`}/><${Next} c=${c} t="再打一場"/><//>`; }
    return html`<${Arcade} c=${c} kind="gun" key=${g.seed}/>`;
  },
  sumo(c) { const { g } = c; return g.ph === "end" ? html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : "平分秋色，沒人喝"} p=${!g.lose.length ? "" : g.A ? "平均分數比較低的那隊喝。" : "分數最低的喝，同分比撞下幾個。"}/><${Awards} c=${c} kind="sumo" v=${r => `${r.pt} 分，撞下 ${r.ko} 人`}/><${Next} c=${c} t="再撞一場"/><//>` : html`<${Arcade} c=${c} kind="sumo" key=${g.seed}/>`; },
  floor(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Arcade} c=${c} kind="floor" key=${g.seed}/>`;
    return html`<${Gap}/><${Pan}><${Res} c=${c} p=${!g.lose.length ? "" : g.A ? "分數比較低的那隊喝。" : "最早出局的喝。"}/><${Awards} c=${c} kind="floor" v=${r => `${r.n} 分，${r.out ? r.out.toFixed(1) + " 秒出局" : r.out == null ? "" : "還在場上"}`}/><${Next} c=${c} t="再踩一盤"/><//>`;
  },
  dodge(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Arcade} c=${c} kind="dodge" key=${g.seed}/>`;
    const p = !g.tab.length ? "上場的人都斷線了，這局不算。" : g.A ? `沒先拿到兩勝的那隊喝。${teamName(c.S, 0)} ${g.sc[0]} 比 ${g.sc[1]} ${teamName(c.S, 1)}` : g.lose.length ? "最早出局的喝。" : "沒人出局。";
    return html`<${Gap}/><${Pan}><${Res} c=${c} p=${p}/><${Awards} c=${c} kind="dodge" v=${(r, i) => g.A ? `${r.k} 分` : r.hp ? "活到最後" : `第 ${i + 1} 名`}/><${Next} c=${c} t="再丟一場"/><//>`;
  },
  race2(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Arcade} c=${c} kind="race2" key=${g.seed}/>`;
    const short = g.tab.some(r => !r.time), p = (short ? "沒到站的比跑了多遠。" : "") + (g.A ? g.winner == null ? "兩隊平均名次積分一樣，平手。" : "平均名次積分比較低的那隊喝。" : g.lose.length ? short ? "跑得最少的喝。" : "最後到的喝。" : "大家並列，沒人喝。");
    const score = r => {
      if (r.time) return g.A ? r.n + " 分" : "送達 " + r.time.toFixed(2) + " 秒";
      if (!g.lap) return "未到站";
      const lap = Math.max(0, r.s / g.lap);
      return `${g.A ? r.n + " 分，" : ""}未完賽，第${lap >= 1 ? "二" : "一"}圈 ${Math.floor(lap * 1000) % 1000 / 10}%`;
    };
    return html`<${Gap}/><${Pan}><${Res} c=${c} p=${p}/><${Awards} c=${c} kind="race2" v=${score}/><${Next} c=${c} t="再跑兩圈"/><//>`;
  },
  tag(c) {
    const { g } = c; if (g.ph !== "end") return html`<${Arcade} c=${c} kind="tag" key=${g.seed}/>`;
    const alive = g.tab.filter(r => r.hp).map(r => r.id);
    const p = !g.A ? "排名最後的喝。" : g.by === "timeout" ? `時間到，${teamName(c.S, g.winner)}拿下第一名，另一隊喝。` : `${teamName(c.S, 1 - g.winner)}先被炸光，整隊喝。${alive.length ? c.names(alive) + "撐到最後。" : ""}`;
    return html`<${Gap}/><${Pan}><${Res} c=${c} p=${p}/><${Awards} c=${c} kind="tag" v=${(r, i) => r.hp ? "活到最後" : `第 ${i + 1} 名`}/><${Next} c=${c} t="再點一串"/><//>`;
  },
  seat(c) {
    const { g } = c; if (g.ph !== "end") return html`<${Arcade} c=${c} kind="seat" key=${g.seed}/>`;
    let p = g.lose.length ? "最早出局的喝，同輪一起喝。" : "";
    const first = g.tab.find(r => r.id === g.lose[0]);
    if (!g.A && first?.rd > 0 && first.rd !== 99) p = `第 ${first.rd} 輪最先出局，${g.lose.length > 1 ? "同輪一起喝" : "找不到位子"}。`;
    if (g.A && !g.void && g.by) {
      const stat = i => teamName(c.S, i) + ({ alive: `剩 ${g.sc[i]} 人`, hp: `剩 ${g.sc[i]} 條命`, sits: `坐下 ${g.sc[i]} 次` })[g.by];
      p = g.by === "last" ? `${teamName(c.S, 1 - g.winner)}先全隊出局，整隊喝。` : g.by === "tie" ? "時間到，兩隊剩的人、命和坐下次數都一樣。" : `時間到，${stat(0)}，${stat(1)}，少的那隊喝。`;
    }
    return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length || !g.tab.length ? null : g.A ? "兩隊平手，沒人喝" : "大家並列，沒人喝"} p=${p}/><${Awards} c=${c} kind="seat" v=${r => r.rd === 99 ? "坐到最後" : `第 ${r.rd} 輪出局`}/><${Next} c=${c} t="再搶一次"/><//>`;
  },
  snake(c) { const { g } = c; return g.ph === "end" ? html`<${Gap}/><${Pan}><${Res} c=${c} h=${null} p=${g.A ? g.winner == null ? "兩隊同時出局，沒人喝。" : "先全隊出局的喝。" : g.tab.length > 1 && g.tab.every(q => q.z === g.tab[0].z && q.n === g.tab[0].n) ? "同時撞上，誰也不是酒蟲王。" : g.tab[0] ? `${c.names(g.tab.filter(r => r.z === g.tab[0].z && r.n === g.tab[0].n).map(r => r.id))}撐到最後。${g.lose.length ? "最早出局的喝，同時出局就比分數，低的喝。" : ""}` : "上場的人都斷線了，這局不算。"} /><${Awards} c=${c} kind="snake" v=${r => g.tab.length > 1 && g.tab.every(q => q.z === r.z && q.n === r.n) ? "同時出局" : `第 ${g.tab.findIndex(q => q.z === r.z && q.n === r.n) + 1} 名`}/><${Next} c=${c} t="再鑽一鍋"/><//>` : html`<${Arcade} c=${c} kind="snake" key=${g.seed}/>`; },
  raid(c) { const { g } = c; if (g.ph !== "end") return html`<${Raid} c=${c} key=${g.seed}/>`; const w = g.how === "win"; return html`<${Gap}/><${Pan}><${Res} c=${c} h=${w && !g.lose.length ? "打倒魔王，沒人喝" : null} p=${w ? g.by && g.lose.length ? `打倒魔王了！${c.nm(g.by)}打最兇，點名${c.names(g.lose)}喝。` : "" : `魔王還剩 ${g.hp} 滴血。${g.how === "dead" ? "心扣完了，" : "天亮了還沒打倒，"}全桌一起喝。`}/><${Awards} c=${c} kind="raid" rows=${g.tab.map(r => ({ ...r, n: r.d }))} v=${r => `傷害 ${r.d}，擋 ${r.g} 次`}/><${Next} c=${c} t=${w ? "再打一隻" : "再打一次"}/><//>`; },
  haunt(c) { const { g } = c; if (g.ph !== "end") return html`<${Haunt} c=${c} key=${g.seed}/>`;
    const out = g.out.length ? c.names(g.out) + "衝出大門。" : "天亮了，", rest = g.tab.filter(r => !g.out.includes(r.id));
    let h = null, p;
    if (g.A) p = g.winner == null ? "兩隊平均跑得一樣遠。" : "平均前進格數比較少的那隊喝。";
    else if (g.lose.length) p = g.how === "all" ? "整間旅社只剩下鬼，全桌喝。" : out + (g.how === "ghost" ? "還在當鬼的喝。" : "跑在最後面的喝。");
    else if (g.out.length === g.ids.length) { h = "一起逃出來了，沒人喝"; p = "大家都跑到出口了。"; }
    else if (g.win.length === g.ids.length) p = "大家跑得一樣遠，平手。";
    else {
      h = g.out.length ? c.names(g.out) + "率先逃出" : c.names(g.win) + "跑最遠";
      const safe = rest.filter(r => r.ok === g.n).map(r => r.id);
      p = safe.length === rest.length && safe.length ? `${c.names(safe)}${K[g.n - 1] || g.n}題全對，免喝。` : g.ex?.length ? "落後的人這局免喝。" : "最後一名也跑夠遠了，免喝。";
    }
    return html`<${Gap}/><${Pan}><${Res} c=${c} h=${h} p=${p}/><${Awards} c=${c} kind="haunt" rows=${g.tab} v=${r => `${r.dead ? "變成鬼" : r.n >= 13 ? "逃出去" : `第 ${r.n} 格`}，對 ${r.ok || 0} 題`}/><${Next} c=${c} t="再住一晚"/><//>`; },
  shout(c) { const { g } = c; if (g.ph !== "end") return html`<${Arcade} c=${c} kind="shout" key=${g.seed}/>`; const T = !!g.A, rows = g.order.map(id => ({ id, n: g.tab?.[id]?.[0] || 0, l: g.tab?.[id]?.[1] || 0 })).sort((a, b) => a.l - b.l || b.n - a.n); return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.void ? "大家都斷線了，這局不算" : g.lose.length ? null : T ? "兩間廚房一樣快，碰個杯" : "零失誤打烊，沒人喝"} p=${g.void ? "" : T ? `${g.quit ? "有一隊的人都斷線了，留下來的那隊贏。" : g.lose.length ? "平均每人出菜比較少的那隊喝。" : ""}${teamName(c.S, 0)} ${g.A.length} 人出 ${g.sc[0]} 道，${teamName(c.S, 1)} ${g.B.length} 人出 ${g.sc[1]} 道` : g.win < 0 ? `出了 ${g.sc[0]} 道，漏了 ${g.miss[0]} 張單，客人翻桌了，全桌喝。` : `${g.lose.length ? "漏單最多的喝。" : ""}準時打烊，出了 ${g.sc[0]} 道${g.hi ? g.sc[0] > g.hi ? "，破本桌紀錄！" : `，本桌紀錄 ${g.hi} 道` : ""}`}/>${!g.void && html`<${Awards} c=${c} kind="shout" rows=${rows} v=${r => `${r.n} 道${r.l ? `，漏 ${r.l}` : ""}`}/>`}<${Next} c=${c} t="再開一餐"/><//>`; },
  tug(c) { const { g, me } = c; return g.ph === "end" ? html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : "拉成平手，碰個杯"} p=${g.lose.length ? "被拉向麻辣鍋的那隊喝。" : ""}/>${!g.void && html`<${Awards} c=${c} kind="tug" rows=${[...g.A, ...g.B].map(id => ({ id, n: g.taps[id] || 0 })).sort((a, b) => b.n - a.n)} v=${r => `${r.n} 分力`}/>`}<${Next} c=${c} t="再拉一次"/><//>` : html`<${Arcade} c=${c} kind="tug" key=${g.seed}/>`; },
};
function tableRecap(c, k) {
  const { g } = c;
  const line = highlight(k, g, c.raw);
  return line && html`<p class="tableRecap">${line}</p>`;
}
for (const k of ["rush", "run", "roach", "catch", "stack", "bang", "tray", "order"]) VIEW[k] = c => { const { g, me } = c; return g.ph === "end" ? html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : g.pot ? "金牌救場，沒人喝" : g.top[0]?.[1] ? "大家一樣厲害，沒人喝" : "全部零分，沒人喝"} p=${(g.lose.length ? g.A && !c.S.only ? "平均成績比較低的那隊喝。" : `${GAMES[k].why}的喝。` : "") + (g.zk?.length ? g.zk.slice(-2).map(([a, b]) => `${c.nm(a)}的抹布害到${c.nm(b)}。`).join("") : "")}/>${!g.void && g.pot && html`<p class="c">${c.nm(g.pot[0])}守住金牌，加 ${g.pot[1]} ${GAMES[k].unit}</p>`}${!g.void && !threeCup(c.S) && tableRecap(c,k)}${!g.void && html`<${Awards} c=${c} kind=${k} rows=${g.top.map(([id, n]) => ({ id, n }))} v=${r => GAMES[k].fmt?.(r.n) ?? `${r.n} ${GAMES[k].unit}`}/>`}<${Next} c=${c}/><//>` : k !== "rush" && !g.ids.includes(me) ? html`<${Watch} c=${c}/>` : html`<${Arcade} c=${c} kind=${k} key=${(c.local ? me : "x") + g.seed}/>`; };
void SIM;

function Fighter({ f }) { const r = useRef(), ok = useViews(); useEffect(() => { if (!ok) return; const c = r.current, d = Math.min(3, devicePixelRatio || 1); c.width = 130 * d; c.height = 92 * d; const x = c.getContext("2d"); x.scale(d, d); x.translate({ shrimp: 74, wok: 56, bottle: 63, chop: 68 }[f], { shrimp: 48, wok: 40, bottle: 45, chop: 46 }[f]); AR.drawFighter(x, f, 0, { s: { shrimp: .92, wok: 1.05, bottle: 1.4, chop: 1.2 }[f], a: .45 }); }, [f, ok]); return html`<canvas ref=${r} style="width:130px;height:92px"/>`; }

// ── 畫板 ── 座標固定 1000×1000，筆畫一小段一小段送
export { INKS };
// 有些瀏覽器會給空的清單，那就用事件本身
export const moves = e => { const L = e.getCoalescedEvents?.(); return L?.length ? L : [e]; };
// 連線的一小段 { k: 第幾筆, h: 顏色, w: 粗細, p: 座標 } 換成畫得出來的格式；同一段只換一次，倒過的色才記得住
const seg = new WeakMap(), arr = m => { let a = seg.get(m); if (!a) seg.set(m, a = [m.h, m.w, ...m.p]); return a; };
function Pad({ c, my, md = 0 }) {
  const hid = my && md === 1, one1 = my && md === 2;
  const cv = useRef(), st = useRef(null); if (!st.current) { const L = [...(c.sess.ink || [])]; st.current = { ink: L, k: Math.max(0, ...L.map(s => s.k || 0)) }; }
  const pen = usePen(), [n, setN] = useState(st.current.ink.length), num = () => setN(st.current.ink.length);
  const ctx = () => !tableHidden() && cv.current?.getContext("2d"), last = () => { const x = ctx(), L = st.current.ink; if (x) paint(x, cv.current.width / 1000, L.map(arr), { from: L.length - 1 }); }, all = () => { const x = ctx(); if (!x) return; x.fillStyle = "#fffdf6"; x.fillRect(0, 0, cv.current.width, cv.current.height); if (!hid) paint(x, cv.current.width / 1000, st.current.ink.map(arr)); };
  const wipe = m => { const I = st.current; if (m === "clear") I.ink = []; else { const k = I.ink.at(-1)?.k; I.ink = I.ink.filter(s => s.k !== k); } all(); num(); };
  useEffect(() => { const fit = () => { const el = cv.current, b = el.parentNode, s = Math.floor(Math.min(b.clientWidth, b.clientHeight)); if (s < 40) return; el.style.width = el.style.height = s + "px"; b.style.setProperty("--s", s + "px"); el.width = el.height = Math.round(s * Math.min(2, devicePixelRatio || 1)); all(); }, o = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); }); let raf = 0; o.observe(cv.current.parentNode); fit(); const restore = canvasLoop(cv.current, () => { all(); return false; }); const off = c.sess.on("ink", m => { if (m.all) { st.current.ink = [...m.all]; all(); num(); } else if (m.c) wipe(m.c); else { st.current.ink.push(m); m.w ? last() : all(); } }); return () => { restore.stop(); cancelAnimationFrame(raf); o.disconnect(); off(); }; }, []);
  useEffect(() => {
    if (!my) return; const el = cv.current; let buf = null, at = null, hd = null, id = null; const pt = e => { const b = el.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 1000, (e.clientY - b.top) / b.height * 1000].map(v => Math.max(0, Math.min(1000, Math.round(v)))); };
    const put = p => { const s = { k: st.current.k, h: hd[0], w: hd[1], p }; st.current.ink.push(s); c.sess.send({ t: "ink", ...s }); }, flush = () => { if (!buf || buf.length < 2) return; put(buf); buf = [...at]; }, line = p => one(el.getContext("2d"), el.width / 1000, [...hd, ...p]);
    let tm;
    const dn = e => { if (id !== null) return; e.preventDefault(); if (md === 2 && st.current.ink.length) { sfx("bad"); return; } st.current.k++; hd = pen.head(); at = pt(e); if (!hd[1]) { sfx("pour"); put(at); all(); num(); return; } id = e.pointerId; el.setPointerCapture(id); buf = [...at]; tm = setInterval(() => buf.length > 3 && flush(), 90); line(at); }, mv = e => { if (!buf || e.pointerId !== id) return; for (const q of moves(e)) { const p = pt(q); if (Math.hypot(p[0] - at[0], p[1] - at[1]) < 4) continue; line([...at, ...p]); buf.push(...p); at = p; } }, up = e => { if (e.pointerId !== id) return; clearInterval(tm); flush(); buf = id = null; all(); num(); };
    const ev = { pointerdown: dn, pointermove: mv, pointerup: up, pointercancel: up }; for (const k in ev) el.addEventListener(k, ev[k]); return () => { clearInterval(tm); flush(); for (const k in ev) el.removeEventListener(k, ev[k]); };
  }, [my]);
  const tool = a => { sfx("tap"); const m = a ? "clear" : "undo"; wipe(m); c.sess.send({ t: "ink", c: m }); };
  return html`<div class="pad"><canvas ref=${cv} aria-label="畫布"/>${hid && html`<${Dark} n=${new Set(st.current.ink.map(s => s.k)).size}/>`}${one1 && html`<span class="nop dkn">${n ? "一筆畫完了，不滿意可以清空重來" : "手指放開就不能再畫"}</span>`}</div>${my && html`<div class="tray"><${Tools} pen=${pen} n=${n} back=${tool} md=${md}/></div>`}`;
}

// ── 3D 道具跟著局面走 ── first 表示剛進來，不補播動畫
export const SCENE = {
  liar(s, g, c, first) { s.set("cup"); const my = g.d[c.me]; if (s.P.k !== g.k + c.me) { s.P.k = g.k + c.me; s.dealCup(my, first); } if (g.ph === "end") s.cupOpen(1); },
  bowl(s, g) { s.set("bowl"); const D = bowlDice(g), k = rollKey(g); if (k && s.P.k !== k) { s.P.k = k; s.roll(D); } if (!g.last && s.P.k) { s.P.k = ""; s.P.d?.forEach(d => d.visible = false); s.dirty = 2; } },
  gate(s, g) { s.set("cards"); s.flipCard(0, g.a); s.flipCard(2, g.b); g.ph === "flip" ? s.shootCard(g.c, g.out) : s.flipCard(1, g.c); },
  king(s, g, c, first) { s.set("king"); s.deckLeft(g.left ?? g.deck?.length ?? 52); if (g.c !== null) s.drawCard(g.c, first); },
  bottle(s, g, c, first) { s.set("bottle"); if (g.ph === "spin" && s.P.k !== g.r) { s.P.k = g.r; s.spinTo(g.t, g.turns); } else if (first && g.t) s.pointAt(g.t); },
  bomb(s, g, c, first) { if (g.ph === "set" && s.P?.gone) s.mode = ""; s.set("bomb"); s.bombLit(g.ph === "run"); if (g.ph === "end") { if (!s.P.gone) { s.P.gone = 1; if (!first) { const prop = s.P; pauseBand(680); s.cue(.12, () => {}).then(() => { if (s.P === prop) s.boom(); }); } } } else s.bombTo(g.t); },
  sheep(s, g, c, first) {
    s.set("shop"); const P = s.P; if (!P?.d) return; s.shopSign(MEAT[g.d], first); s.onPick = i => dish.on?.(i);
    if (["cup", "safe", "end"].includes(g.ph)) { s.shopCups(g.tr.map((v, i) => g.x === i && g.ph !== "cup" ? 0 : v), first); if (g.ph !== "cup") s.shopSip(g.x, g.ph === "end", first); return; }
    const k = g.last ? g.rd + g.last.p + g.hc[g.last.p] : ""; if (P.k !== k || !k && (P.d.length || P.g.length)) { P.k = k; if (k) s.shopServe(g.last.p, g.last.n, first); else s.shopAway(); } if (g.ph === "flip") s.shopOpen(g.last.c, g.d, first);
  },
  mine(s, g, c, first) { if (s.P?.op && g.op.length < s.P.op.size) s.mode = ""; s.set("crate"); s.onPick = i => tap.on?.(i); g.op.forEach(i => s.openCap(i, (g.hit || []).includes(i), first)); s.lift(g.ph === "dare" ? g.b : null); if (!first && g.last?.[0] === "ear" && s.P?.ear !== g.r) { s.P.ear = g.r; s.listen(g.last[2]); } },
  shrimp(s, g, c, first) { if (g.ph === "bet" && s.P?.leg) s.mode = ""; s.set("race"); s.onPick = i => { const z = c.cur(); if (z.S.g?.ph === "bet" && !z.sess.screen) { sfx("ok"); z.act("bet", i); } }; if (g.ph === "race") { if (s.P.leg !== g.leg) { s.P.leg = g.leg; s.race(g.tr, null, g.from, g.leg >= g.legs); } } else if (g.tr) { s.P.leg ??= g.leg; s.raceEnd(g.tr); } },
};
export const SIPWAIT = { sneak: g => sneak.sipWait(g), sheep: 2100, likely: g => g.vd && g.vd !== "tie" && !Object.keys(g.jr || {}).length ? 400 : OPEN + 500, never: OPEN + 500, minor: OPEN + 500, far: 3000, fib: 2600, splash: 650, race2: 650, floor: 650, dodge: 650, gun: 500, slide: 650, bowl: 1500, gate: 350, king: 900, bomb: 950, mine: 1500, shrimp: 500, liar: 500, brawl: 500, tag: 700, seat: 700, sumo: 500, snake: 600, tug: 500, shout: 500, gossip: 3200 };
