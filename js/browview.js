// 貼額頭的畫面：猜的人那支手機變成一張大字菜牌，搭檔看得到詞和按鈕，大螢幕只放人和秒數
import { Cheer } from "./play.js";
import { html, useState, useEffect, useRef, useMemo } from "../vendor/preact.js";
import { CATS, PREP, FOUL, nod, sky } from "../shared/brow.js";
import { teamName } from "../shared/engine.js";

import { needsTilt, askTilt } from "./mini.js";
import { sfx, buzz } from "./audio.js";
import { useLeft, Clk } from "./word.js";

const good = L => L.filter(x => x === 1).length, team = (g, i) => g.A ? g.A.includes(i) ? 0 : 1 : -1;
// 本人額頭上貼一張菜單。word 不給就是問號
const Head = ({ c, i, k = "hold", w = "？", s = "" }) => { const src = useMemo(() => c.pose(i, k), [i, k]); return html`<div class=${"bhd " + s}><img src=${src} alt=""/><b>${w}</b></div>`; };
const Actor = ({ c, i, k = "act" }) => { const src = useMemo(() => c.pose(i, k), [i, k]); return html`<div class="bhd"><img src=${src} alt=""/></div>`; };
const Score = ({ c }) => { const { g } = c, add = i => g.ph === "recap" && team(g, g.t) === i ? g.n : 0; return g.A ? html`<p class="bsc">${[0, 1].map(i => html`<span class=${"t" + i}>${teamName(c.S, i)} <b>${g.quick && g.A.length !== g.B.length ? "平均 " + ((g.pt[i] + add(i)) / (i ? g.B : g.A).length).toFixed(2) : g.pt[i] + add(i)}</b></span>`)}</p>` : null; };

// 手機的方向和點頭。沒有感應器的手機照樣能玩：點畫面左右兩邊，或讓搭檔按
function useBrow(on, hit) {
  const [rot, setR] = useState(() => innerHeight > innerWidth ? 1 : 0), [sig, setS] = useState(false), cb = useRef(), D = useRef(), go = useRef(); cb.current = hit; go.current = on; D.current ||= nod();
  useEffect(() => {
    let r = rot, got = false;
    const f = e => {
      if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return; if (!got) { got = true; setS(true); }
      const [x, y, z] = sky(e.beta, e.gamma), tall = innerHeight > innerWidth; let n = r;
      if (!tall) n = 0; else if (x > .45) n = 1; else if (x < -.45) n = -1; else if (Math.abs(x) < .3 && Math.abs(y) > .75) n = 0;
      if (n !== r) { r = n; setR(n); } const v = D.current(z, performance.now()); if (v && go.current) cb.current(v > 0 ? 1 : 0);
    }, size = () => { if (!got) { r = innerHeight > innerWidth ? 1 : 0; setR(r); } };
    addEventListener("deviceorientation", f); addEventListener("resize", size); return () => { removeEventListener("deviceorientation", f); removeEventListener("resize", size); };
  }, []);
  return [rot, sig];
}

function Ready({ c }) {
  const { g, me } = c, tv = c.sess.screen, mine = !tv && (c.local || me === g.t), act = !tv && g.by.includes(me), foe = g.A && team(g, me) >= 0 && team(g, me) !== team(g, g.t), busy = useRef(0);
  // iPhone 一定要在手指點下去的當下要權限；要不要給都照樣開始
  const pick = async i => { if (busy.current) return; busy.current = 1; sfx("ok"); buzz(12); if (needsTilt()) { try { await askTilt(); } catch {} } c.act("cat", i); setTimeout(() => { busy.current = 0; }, 1500); };
  const by = g.by.length > 2 ? "全隊" : c.names(g.by);
  return html`<div class="bw1"><div class="qtop"><b>第 ${g.k + 1} 輪，共 ${g.nl} 輪</b></div><${Score} c=${c}/><div class="bpr" style=${`--c:${1 + Math.min(g.by.length, tv ? 3 : 1)}`}><${Head} c=${c} i=${g.t}/>${g.by.slice(0, tv ? 3 : 1).map(i => html`<${Actor} key=${i} c=${c} i=${i}/>`)}</div>
    <h2>${mine && !c.local ? g.pickSec ? `換你猜，${g.pickSec} 秒內選一類` : "換你猜，選一類" : `${c.local ? c.raw(g.t) : c.nm(g.t)}猜，${act ? "你來演" : by + "演"}`}</h2>
    ${mine ? html`<div class="bct">${g.ops.map(i => html`<button key=${i} onClick=${() => pick(i)}>${CATS[i]}</button>`)}</div><p class="btp">猜 ${g.len} 秒，手機橫貼額頭，螢幕朝外。</p>` : html`<p class="btp">${tv ? "選好題目就把手機貼上額頭" : act ? "詞會出現在你的手機上。能說能演，別講外文或題目裡的字。" : foe ? "你當裁判，他們講出詞裡的字就按犯規。" : "你當裁判，演的人講出詞裡的字就按犯規。"}</p><div class="wait"><i><u/></i>${g.nx ? `下一輪換${c.nm(g.nx)}猜` : `等${c.nm(g.t)}選題目`}</div>`}</div>`;
}

// 猜的人那支手機：整面都是字，三公尺外也看得到
function Brow({ c }) {
  const { g } = c, play = g.ph === "play", n = useLeft(c), [k, setK] = useState(g.hit.length), at = Math.max(k, g.hit.length), last = useRef(g.hit.length), [fl, setF] = useState(null), lock = useRef(0);
  const flash = (v, i) => { setF([v, i]); sfx(v === 1 ? "ding" : v === 2 ? "bad" : "whoosh"); buzz(v === 1 ? [30, 40, 60] : v === 2 ? [120, 60, 120] : 40); };
  const mark = v => { const t = performance.now(); if (!play || n < 1 || t < lock.current) return; lock.current = t + 450; last.current = at + 1; setK(at + 1); flash(v, at); c.act("mark", [at, v]); };
  // 搭檔幫忙按的、裁判吹的犯規，這支手機也要叫一聲
  useEffect(() => { if (g.hit.length > last.current) { last.current = g.hit.length; lock.current = performance.now() + 450; flash(g.hit.at(-1), g.hit.length - 1); } }, [g.hit.length]);
  // 送出去沒成功（斷線或晚了一步）：兩秒後照伺服器的進度
  useEffect(() => { if (k <= g.hit.length) return; const h = setTimeout(() => { last.current = g.hit.length; setK(g.hit.length); }, 2000); return () => clearTimeout(h); }, [k, g.hit.length]);
  useEffect(() => { if (!fl) return; const h = setTimeout(() => setF(null), 520); return () => clearTimeout(h); }, [fl]);
  useEffect(() => { if (play) { sfx("go"); buzz(80); } }, [play]);
  const [rot, sig] = useBrow(play, mark), w = g.q[at] || "", fr = useRef(); fr.current = mark;
  useEffect(() => { const f = e => { if (e.key === "ArrowRight" || e.key === "ArrowDown") fr.current(1); if (e.key === "ArrowLeft" || e.key === "ArrowUp") fr.current(0); }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  return html`<div class=${"arc bwf r" + rot + (fl ? " f" + fl[0] : "")}><div class="bin">${!play ? html`<p>把手機貼在額頭上，螢幕朝外</p><strong class="bn" key=${n}>${n || "開始"}</strong><p class="s">低頭是猜對，抬頭是跳過</p>` : fl ? html`<strong class="bwd" style="--n:3" key=${"f" + fl[1]}>${["跳過", "猜對了", "犯規"][fl[0]]}</strong>` : html`<strong class="bwd" style=${`--n:${Math.max(2, [...w].length)}`} key=${at}>${w}</strong>`}
    ${play && html`<b class=${"btm" + (n < 6 ? " hot" : "")}>${n}</b><b class="bgd">${good(g.hit)}</b><button class="bhl" aria-label="跳過" onClick=${() => mark(0)}>${!sig && "點這邊跳過"}</button><button class="bhr" aria-label="猜對了" onClick=${() => mark(1)}>${!sig && "點這邊猜對"}</button>`}</div></div>`;
}

function Side({ c }) {
  const { g, me } = c, tv = c.sess.screen, count = g.ph === "count", act = !tv && g.by.includes(me), n = useLeft(c), i = g.hit.length, w = g.q[i], seen = useRef(i), [fl, setF] = useState(null), [wait, setW] = useState(false), left = FOUL - (g.fw[me] || 0);
  useEffect(() => { if (i <= seen.current) return; seen.current = i; const v = g.hit[i - 1]; setF([v, g.q[i - 1], i]); if (tv || c.sess.tv < 1) sfx(v === 1 ? "ding" : v === 2 ? "bad" : "whoosh"); const h = setTimeout(() => setF(null), 900); return () => clearTimeout(h); }, [i]);
  // 換了新的詞先鎖半秒，才不會連按兩個
  useEffect(() => { setW(true); const h = setTimeout(() => setW(false), 800); return () => clearTimeout(h); }, [i, count]);
  const go = v => { if (wait || n < 1) return; setW(true); buzz(14); c.act("mark", [i, v]); }, foul = () => { if (wait || n < 1 || left < 1) return; setW(true); buzz([60, 40, 60]); c.act("foul", i); };
  const tag = fl && html`<b class=${"bfl f" + fl[0]} key=${fl[2]}>${["跳過", "猜對了", "犯規"][fl[0]]}</b>`;
  if (tv) return html`<div class="bw1 bt"><div class="qtop"><b>${CATS[g.cat]}</b><${Clk} n=${n}/></div><${Score} c=${c}/><div class="bpr" style=${`--c:${1.7 + Math.min(g.by.length, 2)}`}><${Head} c=${c} i=${g.t}/><div class="bcn"><strong key=${good(g.hit)}>${good(g.hit)}</strong><span>${count ? "把手機貼上額頭" : "個猜對了"}</span>${tag}</div>${g.by.slice(0, 2).map(p => html`<${Actor} key=${p} c=${c} i=${p}/>`)}</div><ul class="bdn">${g.q.slice(0, i).map((t, z) => html`<li key=${z} class=${"f" + g.hit[z]}>${t}</li>`).slice(-8)}</ul></div>`;
  return html`<div class="bw1 bs"><div class="qtop"><b>${CATS[g.cat]}</b><span class="bgo">猜對 ${good(g.hit)}</span><${Clk} n=${n}/></div>
    <div class="bcd">${count ? html`<div class="qpp"><span>${act ? "準備好，馬上出題" : "準備開始"}</span></div>` : html`<div class="qpp" key=${i}><span style=${`--n:${Math.max(3, [...(w || "")].length)}`}>${w}</span></div>`}${tag}</div>
    <div class="bpr"><${Head} c=${c} i=${g.t}/></div>
    ${act ? html`<p class="btp">不能講出詞裡的字，也不能講外文。</p><div class="bbt"><button class="b pap" disabled=${count || wait} onClick=${() => go(0)}>跳過</button><button class="b grn" disabled=${count || wait} onClick=${() => go(1)}>猜對了</button></div>` : html`<p class="btp">${g.by.length > 1 ? "他們" : c.nm(g.by[0])}講出詞裡的字，就按犯規。</p><div class="browCalls"><${Cheer} c=${c}/><button class="b red" disabled=${count || wait || left < 1} onClick=${foul}>${left < 1 ? "已用完" : `犯規（剩 ${left} 次）`}</button></div>`}</div>`;
}

function Recap({ c }) {
  const { g, me } = c, tv = c.sess.screen, can = !tv && (c.local || c.boss || me === g.t || g.by.includes(me)), last = !g.nx, fix = !tv && (c.local || me === g.t || g.by.includes(me)), W = ["跳過", "猜對", "犯規"], L = g.q.slice(0, g.hit.length);
  useEffect(() => { sfx(g.n ? "win" : "bad"); buzz([60, 40, 90]); }, []);
  return html`<div class="bw1 br"><div class="qtop"><b>時間到</b></div><${Score} c=${c}/><h2>${c.nm(g.t)}猜對 ${g.n} 個</h2><p class="btp">${g.A ? `${teamName(c.S, team(g, g.t))}加 ${g.n} 分` : c.ids.length > 2 || g.ids.length > 2 ? `${c.names(g.by)}演的，一起拿 ${g.n} 分` : `${c.names(g.by)}演的`}</p>
    <ul class="blr">${L.map((t, i) => html`<li key=${i} class=${"f" + g.hit[i]} style=${`--d:${Math.min(i, 12) * .06}s`}>${fix ? html`<button aria-label=${`${t}，${W[g.hit[i]]}，點一下更改`} onClick=${() => { sfx("tick"); buzz(10); c.act("fix", i); }}><b>${t}</b><small>${W[g.hit[i]]}</small></button>` : html`<b>${t}</b><small>${W[g.hit[i]]}${g.fx?.[i] ? "（改過）" : ""}</small>`}</li>`)}${g.q[L.length] && html`<li class="f0" style=${`--d:${Math.min(L.length, 12) * .06}s`}><b>${g.q[L.length]}</b><small>來不及</small></li>`}</ul><div class="bpr" style="--c:2">${[g.t, g.by[0]].map((i, z) => i && html`<${Actor} key=${i} c=${c} i=${i} k=${g.n ? z ? "act" : "win" : "blue"}/>`)}</div>
    ${fix && L.length > 0 && html`<p class="btp">記錯了？點那個詞就能改。</p>`}${can ? html`<button class="b" onClick=${() => { sfx("ok"); c.act("more"); }}>${last ? "看結果" : `換${g.nx === me && !c.local ? "你" : c.raw(g.nx)}猜`}</button>` : html`<p class="btp">${last ? "等一下公布結果" : `下一個換${c.nm(g.nx)}猜`}</p>`}</div>`;
}
export function BrowGame({ c }) {
  const { g, me } = c, on = g.ph === "count" || g.ph === "play";
  if (on && !c.sess.screen && (c.local || me === g.t)) return html`<${Brow} c=${c} key=${g.k}/>`;
  return html`<div class=${"arc qd" + (c.sess.screen && !c.sess.fan ? " big" : "")}>${g.ph === "ready" ? html`<${Ready} c=${c} key=${g.k}/>` : on ? html`<${Side} c=${c} key=${g.k}/>` : html`<${Recap} c=${c} key=${g.k}/>`}</div>`;
}
// 結果頁：每一輪誰猜、誰演、猜對幾個
export const Log = ({ c }) => html`<ul class="bll">${[...c.g.log].sort((a, b) => b.n - a.n).slice(0, c.g.quick ? 12 : 6).map(x => html`<li><img src=${c.pic(c.P(x.t)?.av)} alt=""/><span><b>${c.nm(x.t)}</b> 猜，${x.by.length > 2 ? "全隊" : c.names(x.by)}演<small>${CATS[x.cat]}</small></span><em>${x.n} 個</em></li>`)}</ul>`;
