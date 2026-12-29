// 三款靠嘴巴和手指的遊戲：唬爛大王、以訛傳訛、暗號點菜
import { html, useState, useEffect, useRef } from "../vendor/preact.js";
import { hitWord, badClue, CLUES, INK_MAX } from "../shared/games.js";
import { teamName } from "../shared/engine.js";
import { Cheer, moves, Pan, Gap, Q, Dots, Wait, People, Next, Res, Late, Text, Zh, useDraft } from "./play.js";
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

// ── 唬爛大王 ──
const fill = (q, a) => { const [l, r] = q.split("＿＿"); return html`${Zh(l)}<mark>${a}</mark>${Zh(r)}`; };
function bluff(c, row) {
  if (!row.v.length) return "沒人信你這一套，哪裡穿幫了？";
  const mutual = row.v.find(i => c.g.box[c.g.votes[c.me]]?.[1].includes(i));
  return mutual ? `你和${c.nm(mutual)}互相上當！` : `你掰的「${row.t}」騙到 ${row.v.length} 人`;
}
export function fib(c) {
  const { g, me } = c, end = g.ph === "end";
  if (g.ph === "write") {
    const sent = me in g.v && !c.local && !c.sess.screen;
    return html`<${Gap} scene=${c}/><${Q} k=${g.q} t=${sent ? "你掰的版本" : "填個讓人信以為真的答案"}>${fill(g.q, sent ? g.v[me] : "　？　")}<//><${Pan} c>${c.sess.screen ? html`<h2>大家正在掰答案</h2><${Wait} c=${c} min="2"/>` : sent ? html`<h2>念起來像真的嗎？</h2><${Wait} c=${c} min="2"/>` : html`${g.hit && html`<div class="tip dk" role="alert">太像正解了，換個說法再試一次。</div>`}<${Text} key=${g.r + me} c=${c} max="16" rows="1" ph="掰一個像真的答案" btn="就掰這個"/>`}<//>`;
  }
  if (!end) return html`<${Gap} scene=${c}/><${Q} k=${g.q} s t="找出真相">${fill(g.q, "　？　")}<//><${Pan} c><div class=${"pk w fb" + (g.box.length > 5 ? " two" : "")}>${g.box.map((b, i) => html`<button class="o" key=${i} disabled=${g.mine === i} aria-pressed=${g.v[me] === i} onClick=${() => { sfx("tap"); c.act("vote", i); }}><span>${b[0]}</span>${g.mine === i && html`<em>你掰的</em>`}</button>`)}</div><${Wait} c=${c}/><//>`;
  const hit = i => Object.keys(g.votes).filter(p => g.votes[p] === i), rows = g.box.map((b, i) => ({ i, t: b[0], by: b[1], v: hit(i), ok: i === g.ok })).sort((a, b) => a.ok - b.ok || a.v.length - b.v.length), show = rows.filter(r => r.ok || r.v.length), rest = rows.filter(r => !r.ok && !r.v.length), mine = !c.local && me in g.votes;
  return html`<${Gap} scene=${c}/><${Q} k=${g.q + "x"} s>${fill(g.q, g.box[g.ok][0])}<//><${Pan} c kind="answers">${mine && html`<h2>${g.lose.includes(me) ? "你被唬爛了" : "你沒上當"}</h2>`}${g.lose.length > 0 && html`<p>${c.names(g.lose)} 喝一口</p>`}${mine && g.box.some(r => r[1].includes(me)) && html`<p class="tableCall">${bluff(c, rows.find(r => r.by.includes(me)))}</p>`}<ul class="fbr mt">${show.map((r, k) => html`<li key=${r.i} class=${r.ok ? "ok" : ""} style=${`--d:${k * Math.min(.55, 1.55 / Math.max(1, show.length - 1))}s`}><div><b>${r.t}</b><small>${r.ok ? "真的！" : r.by.length ? `${c.names(r.by)} 掰的` : "本店自己掰的"}</small></div><p>${r.v.length ? html`${r.v.slice(0, 5).map(p => html`<img class="cup" src=${c.pic(c.P(p)?.av)} alt=""/>`)}<span>${r.ok ? `${c.names(r.v)} 答對` : `騙到 ${c.names(r.v)}`}</span>` : html`<span>沒有人猜對</span>`}</p></li>`)}</ul>${rest.length > 0 && html`<p class="mt" style="font-size:14px">沒人上當：${rest.map(r => r.t).join("、")}</p>`}<p class="mt">${!g.lose.length && html`<b>全部人都答對，沒人喝</b>`}${g.hi > 0 && html`<br/>唬爛大王是 ${c.names(g.top)}，騙到 ${g.hi} 個人`}</p><${Next} c=${c} t="下一題"/><//>`;
}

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
  return html`<div class="two2"><div class="ch1"><p>${p}</p><h2>${see}</h2><${Clk} n=${left}/></div><div class="pad"><canvas ref=${cv} aria-label="畫布"/>${blind && html`<${Dark} n=${n}/>`}</div><div class="tray">${tip}<${Tools} pen=${pen} n=${n} back=${back} md=${blind ? 1 : 0}/><button class="b mt" disabled=${!n} onClick=${send}>${btn}</button></div></div>`;
}
// 仿畫：先看六秒，蓋起來再憑印象畫
const PEEK = 6000;
function Copy({ c, d }) {
  const left = () => Math.ceil((PEEK - (c.sess.now() - c.g.since)) / 1000), [n, set] = useState(left); useEffect(() => { const h = setInterval(() => set(o => { const v = left(); if (v !== o && v > 0) sfx("tick"); if (v <= 0) { clearInterval(h); if (o > 0) sfx("card"); } return v; }), 150); return () => clearInterval(h); }, []);
  return n > 0 ? html`<div class="two2"><div class="ch1"><p>記住這張圖</p><h2>等一下你要憑印象畫</h2><${Clk} n=${n}/></div><${Pic} d=${d}/><div class="tray c"><p style="color:var(--ink);font-weight:700">看清楚，${n} 秒後就蓋起來</p></div></div>` : html`<${Sketch} c=${c} p="憑印象再畫一張" see="剛剛那張圖"/>`;
}
function Guess({ c, d }) { const [t, set] = useDraft(c), sent = useRef(false), go = () => { if (sent.current || !t.trim()) return; sent.current = true; sfx("ok"); c.act("text", t); }, n = useLeft(c, go); return html`<div class="two2"><div class="ch1"><p>這張在畫什麼？</p><h2>用一句話寫下來</h2><${Clk} n=${n}/></div><${Pic} d=${d} play/><div class="tray"><div class="join"><input class="in" maxlength="24" placeholder="例：阿嬤騎著豬去上班" aria-label="你覺得這張在畫什麼" value=${t} onInput=${e => set(e.target.value)} onKeyDown=${e => e.key === "Enter" && !e.isComposing && go()}/><button class="b" style="flex-basis:104px" disabled=${!t.trim()} onClick=${go}>傳下去</button></div></div></div>`; }
function Start({ c }) { const n = useLeft(c); return html`<${Gap}/><${Pan} c><${Clk} n=${n}/><h2>挑一句讓人畫</h2><div class="pk w mt">${c.g.opt?.map(o => html`<button class="o" key=${o} onClick=${() => { sfx("ok"); c.act("text", o); }}>${o}</button>`)}</div><details class="roundLog"><summary>自己寫一句</summary><${Text} c=${c} max="24" multi=${false} ph="寫給下一位" btn="用我寫的"/></details><//>`; }
const Pass = ({ c, t }) => { const n = useLeft(c); return html`<${Gap}/><${Pan} c><${Clk} n=${n}/><h2>${t}</h2><${Wait} c=${c} open=${false}/><//>`; };
// 翻過的本子留在自己手機上，最後才存得成圖

const bookPic = (c, b) => ({ t: "以訛傳訛", s: `${c.raw(b[0][0])} 的本子`, L: b.map((x, i) => Array.isArray(x[1]) ? { who: `${c.raw(x[0])} 畫的`, d: x[1] } : { who: `${c.raw(x[0])} ${i ? "看著畫寫下" : "出的題目"}`, t: x[1], hot: i > 0 && i === b.length - 1 }) });
function Books({ c }) {
  const { g, me, sess } = c, [view, setView] = useState(0), [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false), [retry, setRetry] = useState(false), box = useRef(), stop = useRef();
  useEffect(() => () => stop.current?.(), [g.r]);
  const mine = !sess.screen && g.ids.includes(me);
  const ids = g.sum.map((_, i) => i).filter(i => !view || (view === 1 ? g.sum[i][2][0] === me : g.sum[i][2].includes(me)));
  const i = ids[page] ?? ids[0], who = g.sum[i][2];
  const choose = (v, j) => {
    stop.current?.(); setBusy(false); setRetry(false);
    setView(v); setPage(j); box.current.scrollTop = 0;
  };
  const save = event => {
    const opener = event.currentTarget;
    setBusy(true);
    const fail = () => { stop.current(); setBusy(false); setRetry(true); };
    const timer = setTimeout(fail, 8000);
    const off = sess.on("book", m => {
      if (m.r !== g.r || m.i !== i) return;
      if (!Array.isArray(m.pages) || m.pages.length !== g.n || m.pages.some((x, j) => {
        const drawing = j > 0 && j < g.n - 1 && (g.md === 3 || j % 2);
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
    ${!sess.screen && html`<div class="bookNav">
      ${ids.length > 1 && html`<button onClick=${() => choose(view, (page + ids.length - 1) % ids.length)}>上一本</button>`}
      <label><b>${page + 1} / ${ids.length}</b>
        <select aria-label="直接翻到哪一本" value=${page} onChange=${e => choose(view, +e.currentTarget.value)}>
          ${ids.map((j,n) => html`<option value=${n}>${n + 1}　${g.sum[j][0]}</option>`)}
        </select>
      </label>
      ${ids.length > 1 && html`<button onClick=${() => choose(view, (page + 1) % ids.length)}>下一本</button>`}
    </div>`}
    <ul class="sum">${ids.map(j => {
      const [first, final, hands] = g.sum[j];
      return html`<li key=${j} hidden=${!sess.screen && j !== i}><b>${Zh(first)}</b><i>變成</i><b>${Zh(final)}</b>
        <small>經手人：${hands.map((p,k) => html`${k ? "、" : ""}${p === me && mine ? html`<strong>你</strong>` : c.nm(p)}`)}</small>
        ${g.printable && !sess.screen && j === i && html`<button class="b pap sm sv" disabled=${busy} onClick=${save}>${busy ? "正在整理圖畫" : retry ? "沒收到完整的本子，重試" : "存這一本"}</button>`}
      </li>`;
    })}</ul>
  </section>`;
}
export function chain(c) {
  const { g, me } = c, inn = g.ids.includes(me), T = { write: "大家正在挑題目", draw: "大家正在畫", guess: "大家正在猜" }[g.ph];
  if (T) { if (!inn) return html`<${Pass} key=${g.r} c=${c} t=${c.sess.screen ? T : "這局已經開始，下一局就換你"}/>`; if (me in g.v) return html`<${Pass} key=${g.r + "w"} c=${c} t=${g.i + 1 < g.n ? html`<small>第 ${g.i + 1} 棒，共 ${g.n} 棒</small><br/>下一棒是${c.names([g.ids[(g.ids.indexOf(me) + 1) % g.ids.length]])}` : "最後一棒交卷，等著看原句"}/>`; return g.ph === "write" ? html`<${Start} key=${g.r} c=${c}/>` : g.ph === "draw" ? Array.isArray(g.see[1]) ? html`<${Copy} key=${g.r} c=${c} d=${g.see[1]}/>` : html`<${Sketch} key=${g.r} c=${c} see=${g.see[1]} blind=${g.md === 1} p=${g.md === 1 ? "矇著眼把這句話畫出來" : "把這句話畫出來"}/>` : html`<${Guess} key=${g.r} c=${c} d=${g.see[1]}/>`; }
  if (g.ph === "show") {
    const L = g.cur; const k = g.k, is = Array.isArray(L[k][1]), pic = is ? L[k] : L[k - 1], cap = L.slice(0, is ? k : k - 1).filter(x => !Array.isArray(x[1])).at(-1), last = k === g.n - 1, say = (x, big) => html`<div class=${"cpn" + (big ? " new" : "")} key=${g.b + "." + (big ? k : "o")}><small>${c.nm(x[0])} ${x === L[0] ? "出的題目" : "看著畫寫下"}</small><b>${Zh(x[1])}</b></div>`;
    return html`<div class=${"two2 bookShow" + (pic ? "" : " one")}><div class="ch1"><p>第 ${g.b + 1} 本，共 ${g.ids.length} 本</p><h2>${c.nm(L[0][0])} 的本子</h2></div>${cap && say(cap, false)}${pic ? html`<div class="pby">${c.nm(pic[0])} ${g.md === 1 ? "矇著眼畫的" : g.md === 3 && L.indexOf(pic) > 1 ? "憑印象畫的" : "畫的"}</div><${Pic} key=${g.b + "." + (is ? k : k - 1)} d=${pic[1]} play=${is}/>` : html`<${Gap}/>`}${!is && say(L[k], true)}<div class="tray c">${last && g.n > 3 && html`<p class="fin">從「${L[0][1]}」<br/>變成「${L[k][1]}」</p>`}<div class="bookCalls"><${Cheer} c=${c}/>${c.boss ? html`<button class="b" onClick=${() => c.act("more")}>${!last ? "翻下一頁" : g.b + 1 < g.ids.length ? "換下一本" : "投票抓戰犯"}</button>` : g.cheer ? null : html`<${Dots}>${c.nm(c.S.host)} 可以按快一點<//>`}</div>${last && html`<${Keep} c=${c} o=${() => bookPic(c, L)}/>`}</div></div>`;
  }
  const sum = html`<${Books} c=${c} key=${me}/>`;
  if (g.ph === "vote") return html`<${Gap}/><${Pan} c kind="review"><div class="bookVote"><h2>是誰把話傳歪的？</h2>${inn ? html`<${People} c=${c} ids=${g.ids.filter(i => i !== me)} sel=${g.v[me]} on=${i => c.act("vote", i)}/>` : html`<p>等上場的人投票</p>`}<${Wait} c=${c}/></div>${sum}<//>`;
  return html`<${Gap}/><${Pan} c kind="review"><div class="bookVote"><${Res} c=${c} h=${g.lose.length ? null : "人人有責，沒人喝"} p=${g.lose.length ? `${Math.max(...Object.values(g.c))} 票，傳話戰犯。` : ""}/></div>${sum}<div class="bookNext"><${Next} c=${c} t="再傳一輪"/></div><//>`;
}

// ── 一人一筆 ── 每個人一個顏色，畫完才好抓人
const CREW = ["#d5261c", "#1d6fb8", "#1f8a4c", "#e8940c", "#7a3fa0", "#2a1610", "#e0569b", "#17a3a3", "#8a5a2b", "#8bab1a", "#5b6fd6", "#8d8d8d"];
// 大家共用的畫布。新的一筆會照著畫的方向再走一次；輪到我就能在上面畫，放開手還可以重畫
function Shared({ c, my, pen, onPen, hi = -1 }) {
  const cv = useRef(), st = useRef({ n: c.g.ink.length, at: 0, live: [] }), run = useRef(), g = c.g, k = g.ids.indexOf(c.me);
  run.current = () => { const el = cv.current; if (!el || tableHidden()) return false; const x = wipe(el), z = el.width / 1000, S = st.current, L = c.cur().g?.ink || g.ink, f = Math.min(1, (performance.now() - S.at) / 750); L.forEach((s, i) => { const n = i === S.n - 1 && f < 1 ? Math.max(4, s.length * f & ~1) : s.length; x.globalAlpha = hi < 0 || s[0] === hi ? 1 : .13; if (hi < 0 || s[0] !== hi) one(x, z, s, n, CREW); }); x.globalAlpha = 1; if (hi >= 0) L.forEach(s => s[0] === hi && one(x, z, s, s.length, CREW)); const t = c.cur().g; if (!my && S.live.length > 3 && t?.ph === "draw" && t.ink?.length === S.n) one(x, z, [g.ids.indexOf(t.t), 11, ...S.live], S.live.length + 2, CREW); if (pen.current) one(x, z, pen.current, pen.current.length, CREW); return f < 1; };
  useEffect(() => { const S = st.current; if (g.ink.length > S.n) { S.n = g.ink.length; S.at = S.live.length > 3 || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : performance.now(); S.live = []; if (!my) sfx("card"); } const animation = canvasLoop(cv.current, () => { if (!run.current()) return false; }); return animation.stop; }, [g.ink.length, my, k, hi]);
  useEffect(() => { const el = cv.current, fit = () => square(el, 900, () => run.current()), o = new ResizeObserver(fit); o.observe(el.parentNode); fit();
    // 別人正在畫的線，邊畫邊看得到
    const off = c.sess.on("ink", m => { const S = st.current; if (m.all) S.live = m.all.flatMap(q => q.p || []); else if (m.c) S.live = []; else S.live = [...S.live, ...m.p].slice(-1600); run.current(); }); return () => { o.disconnect(); off(); }; }, []);
  useEffect(() => {
    if (!my) return; let sent = 2, tm; const push = () => { const s = pen.current; if (s && s.length > sent) { const p = s.slice(sent, sent + 390); sent += p.length; c.sess.send({ t: "ink", k: 0, h: 0, w: 11, p }); } if (id === null && (!s || s.length <= sent)) clearInterval(tm); }; const el = cv.current; let id = null; const pt = e => { const b = el.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 1000, (e.clientY - b.top) / b.height * 1000].map(v => Math.max(0, Math.min(1000, Math.round(v)))); };
    const dn = e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; el.setPointerCapture(id); pen.current = [k, 11, ...pt(e)]; sent = 2; clearInterval(tm); tm = setInterval(push, 90); c.sess.send({ t: "ink", c: "clear" }); onPen(false); run.current(); }, mv = e => { if (e.pointerId !== id) return; const s = pen.current; for (const q of moves(e)) { const p = pt(q), n = s.length; if (Math.hypot(p[0] - s[n - 2], p[1] - s[n - 1]) < 5) continue; s.push(...p); one(el.getContext("2d"), el.width / 1000, [k, 11, ...s.slice(-4)], 6, CREW); } }, up = e => { if (e.pointerId !== id) return; id = null; push(); run.current(); onPen(true); };
    const ev = { pointerdown: dn, pointermove: mv, pointerup: up, pointercancel: up }; for (const q in ev) el.addEventListener(q, ev[q]); return () => { clearInterval(tm); for (const q in ev) el.removeEventListener(q, ev[q]); };
  }, [my, k]);
  return html`<div class="pad"><canvas ref=${cv} class=${my ? "me" : ""} style=${`--c:${CREW[k] || "#2a1610"}`} aria-label=${my ? "換你在這裡畫一筆" : "大家合畫的圖"}/></div>`;
}
const slim = s => { for (let e = 7; s.length > 240; e *= 1.35) s = thin(s, e); return s; };
// 縮圖沿用全圖座標，保留每個人落筆的位置
function Marks({ ink, k }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current, x = wipe(el);
    for (const s of ink) if (s[0] === k) one(x, el.width / 1000, [k, 42, ...s.slice(2)], s.length, CREW);
  }, [ink, k]);
  return html`<canvas ref=${ref} width="72" height="72" aria-hidden="true"/>`;
}
const Crew = ({ c, on, vote, look, see }) => { const { g, me } = c, n = i => g.c?.[i] || 0; return html`<div class=${vote ? "crew samples" : "crew"}>${g.ids.map((i, k) => { const b = html`${vote ? html`<${Marks} ink=${g.ink} k=${k}/>` : html`<i style=${`background:${CREW[k]}`}></i>`}<span>${i === me && !c.local ? "你" : c.raw(i)}</span>${n(i) > 0 && html`<em>${n(i)} 票</em>`}`, cl = (g.t === i && g.ph === "draw" ? "now" : "") + (g.ph === "end" && i === g.fake ? " fk" : ""); return vote ? html`<button key=${i} class="o" disabled=${i === me} aria-pressed=${on === i} onClick=${() => { sfx("tap"); vote(i); }}>${b}</button>` : see ? html`<button key=${i} class=${"eye " + cl} aria-pressed=${look === k} aria-label=${`只看${c.raw(i)}畫的`} onClick=${() => { sfx("tap"); see(look === k ? -1 : k); }}>${b}</button>` : html`<div key=${i} class=${cl}>${b}</div>`; })}</div>`; };
export function stroke(c) {
  const { g, me } = c, inn = g.ids.includes(me), fake = g.me === 1, my = g.ph === "draw" && g.t === me, pen = useRef(null), [ok, set] = useState(false), [up, show] = useState(false), [look, see] = useState(-1), who = c.sess.screen || !inn;
  const send = () => { if (!pen.current) return; const s = slim(pen.current); if (s.length < 6) s.push(s[2] + 1, s[3]); sfx("ok"); buzz(15); c.act("ink", [s]); set(false); }, left = useLeft(c, () => my ? send() : g.ph === "vote" && inn && look >= 0 && !(me in g.v) && c.act("vote", g.ids[look]));
  useEffect(() => { pen.current = null; set(false); see(-1); if (my) { sfx("ding"); buzz([40, 50, 40]); } }, [g.r]);
  if (g.ph === "word") return html`<${Gap}/><${Pan} c>${who ? html`<h2>${c.sess.screen ? "看手機，記住題目" : "這局已經開始，下一局就換你"}</h2><p>有一個人是冒牌畫家，他看不到題目。</p><${Wait} c=${c}/>` : html`<h2>類別是「${g.cat}」</h2><p>自己看牌，別讓旁邊的人看到。</p><div class="mt"><button class=${"idc" + (up ? " on" : "")} onClick=${() => { sfx("card"); show(!up); }} aria-label=${up ? "蓋起來" : "看題目"}><span><i>${up ? "" : html`題目<small style="font:700 15px var(--body);margin-top:6px">點一下翻開</small>`}</i><i style=${fake ? "font-size:29px" : ""}>${up ? fake ? html`你是冒牌畫家<small style="font:700 15px/1.4 var(--body);margin-top:6px">先看線在哪轉彎，再接一筆</small>` : g.word : ""}</i></span></button></div>${me in g.v ? html`<${Wait} c=${c}/>` : html`<button class="b mt" onClick=${() => { show(false); sfx("ok"); c.act("seen"); }}>記住了</button>`}`}<//>`;
  const hi = g.ph === "end" ? look === -1 ? g.ids.indexOf(g.fake) : look === -2 ? -1 : look : g.ph === "vote" ? look >= 0 ? look : g.ids.indexOf(g.v[me]) : g.ph === "draw" && !my ? look : -1, pad = html`<${Shared} c=${c} hi=${who && g.ph === "vote" ? -1 : hi} my=${my} pen=${pen} onPen=${set} key=${g.word + g.ids.join()}/>`, total = g.n * g.ids.length;
  if (g.ph === "draw") return html`<div class="two2 stk"><div class="ch1"><p>${up ? "題目是" : `${g.cat}　第 ${Math.min(total, g.i + 1)} / ${total} 筆`}</p><h2>${!up && html`<i class="penDot" style=${`background:${CREW[g.ids.indexOf(g.t)]}`}></i>`}${up ? fake ? "看輪廓，接著畫" : g.word : my ? "換你，畫一筆" : `${c.raw(g.t)} 在畫`}</h2><${Clk} n=${left}/></div>${pad}<div class="tray sm1"><${Crew} c=${c} look=${look} see=${who || my ? null : see}/>${!who && html`<div class="row mt"><button class="b pap pk1" onPointerDown=${e => { e.currentTarget.setPointerCapture?.(e.pointerId); show(true); }} onPointerUp=${() => show(false)} onPointerCancel=${() => show(false)} onContextMenu=${e => e.preventDefault()}>按住看題目</button>${my && html`<button class="b" disabled=${!ok} onClick=${send}>${ok ? "就這一筆" : "在上面畫"}</button>`}</div>${my && ok && html`<p class="c hnt">不滿意就直接重畫</p>`}`}</div></div>`;
  if (g.ph === "vote") return html`<div class="two2 stk"><div class="ch1"><p>冒牌猜錯，投對算兩勝</p><h2>誰是冒牌畫家？</h2><${Clk} n=${left}/></div>${pad}<${Pan} c>${!who && html`<p class="hnt">點名字看筆跡</p>`}<${Crew} c=${c} on=${hi >= 0 ? g.ids[hi] : null} vote=${who ? null : i => see(g.ids.indexOf(i))}/>${who || g.v[me] && (look < 0 || g.ids[look] === g.v[me]) ? html`${!who && html`<p class="mt">你投了<b>${c.raw(g.v[me])}</b>，還可以改。</p>`}<${Wait} c=${c}/>` : html`<button class="b mt vt" disabled=${look < 0} onClick=${() => { sfx("ok"); c.act("vote", g.ids[look]); }}>${look < 0 ? "先點一個人" : `就是${c.raw(g.ids[look])}`}</button>`}<//></div>`;
  if (g.ph === "guess") return html`<div class="two2 stk"><div class="ch1"><p>${c.names([g.fake])} 被抓到了</p><h2>${g.fake === me ? "猜中獨拿兩勝" : "他猜中就拿兩勝"}</h2><${Clk} n=${left}/></div>${pad}<${Pan} c>${g.fake === me ? html`<div class="pk two">${g.opt.map((w, i) => html`<button class="o" key=${w} onClick=${() => { sfx("ok"); c.act("word", i); }}>${w}</button>`)}</div>` : html`<${Dots}>別說出來，看他猜哪一個<//><div class="pk two mt">${g.opt.map(w => html`<div class="o" key=${w}>${w}</div>`)}</div>`}<//></div>`;
  const f = c.names([g.fake]), h = g.how === "caught" ? `${f} 喝兩口` : "冒牌畫家贏了", who2 = `冒牌畫家是 ${f}，其他人喝一口。`, p = g.how === "caught" ? g.said ? `被抓到，還把題目猜成「${g.said}」。` : "被抓到，也沒猜出題目。" : g.how === "guess" ? `被抓到還猜中題目！${who2}` : g.top?.length > 1 ? `票數一樣，沒抓到人。${who2}` : g.top?.length ? `你們抓的是 ${c.names(g.top)}。${who2}` : `沒有人投票。${who2}`;
  return html`<div class="two2 stk"><div class="ch1"><p>題目是</p><h2>${g.word}</h2></div>${pad}<${Pan} c><${Res} c=${c} h=${h} p=${p}/>${g.double?.length > 0 && html`<p>兩勝入袋 · ${c.names(g.double)}</p>`}<${Crew} c=${c} look=${hi} see=${c.sess.screen ? null : k => see(k < 0 ? -2 : k)}/><${Next} c=${c} t="再畫一張"/><${Keep} c=${c} o=${() => ({ t: "一人一筆", s: `題目是「${g.word}」`, L: [{ who: "大家一起畫的", d: g.ink, pal: CREW }, { dots: g.ids.map((q, i) => [CREW[i], c.raw(q) + (q === g.fake ? " 是冒牌的" : ""), q === g.fake]) }] })}/><//></div>`;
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
  return html`<div class="cph"><div class="cst">${team(0)}${!end && html`<${Clk} n=${left}/>`}${team(1)}</div>${clue}${board}</div><${Pan} c>${end ? html`<${Res} c=${c} n=${g.boom ? 2 : 1} h=${g.idle > 3 ? "太久沒人點，這桌收了" : null} p=${g.idle > 3 ? "" : g.boom ? "有人點到假酒了。" : "菜先被對面點完了。"}/>${g.log.length > 0 && html`<details class="roundLog"><summary>回合紀錄（${g.log.length}）</summary>${log}</details>`}<${Next} c=${c} t="再開一桌菜"/>`
    : g.ph === "clue" ? cap && turn ? html`<div class="cipherEntry"><div class="join"><input class="in" maxlength="8" placeholder=${g.tm ? "紅牌，如海邊" : "藍牌，如海邊"} aria-label="暗號" value=${t} onInput=${e => set(e.target.value)}/></div><div class="step sm"><button class="b pap" aria-label="少一個" onClick=${() => { sfx("tick"); setN(Math.max(1, n - 1)); }}>−</button><div class="num">${n}<small>張</small></div><button class="b pap" aria-label="多一個" onClick=${() => { sfx("tick"); setN(Math.min(CLUES, n + 1)); }}>+</button></div></div>${bad && html`<p class="err" role="alert">${badClue(t) || `桌上有「${hitWord(g, t)}」，換個說法`}</p>`}<button class="b mt" disabled=${!t.trim() || !!bad} onClick=${() => { sfx("ok"); buzz(20); c.act("clue", [t, n]); }}>送出暗號，連結 ${n} 張${g.tm ? "紅" : "藍"}牌</button>` : html`<h2 class="clueTask">${my < 0 ? "觀戰中" : turn ? "等暗號，找相關的詞" : cap ? "先想下一個暗號" : "先找能連在一起的詞"}</h2>${log}`
    : can ? html`<p>${g.left > 1 ? `最多翻 ${g.left} 張，假酒整隊各喝兩口。` : "最後一張，假酒整隊各喝兩口。"}</p><div class="row mt">${g.log.at(-1)[3].length > 0 && html`<button class="b pap" onClick=${() => { sfx("tap"); c.act("stop"); }}>見好就收</button>`}<button class="b" style="flex:2" disabled=${sel === null} onClick=${() => { buzz(30); c.act("tap", sel); }}>${sel === null ? "先標記一個詞" : `確認翻開「${g.words[sel]}」`}</button></div>` : html`<h2>${out ? "你看過答案了，這局不能猜" : turn ? "隊友正在猜，不能出聲" : `${teamName(c.S, g.tm)}正在猜`}</h2>${log}`}<//>`;
}
