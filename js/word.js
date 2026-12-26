// 三款靠嘴巴和手指的遊戲：唬爛大王、以訛傳訛、暗號點菜
import { html, useState, useEffect, useRef } from "../vendor/preact.js";
import { hitWord, INK_MAX } from "../shared/games.js";
import { teamName } from "../shared/engine.js";
import { moves, Pan, Gap, Q, Dots, Wait, People, Next, Res, Late, Text, INKS, Zh } from "./play.js";
import { sfx, buzz } from "./audio.js";

// 倒數。歸零的時候叫一次 zero
function useLeft(c, zero) {
  const end = c.g.endAt || 0, [n, set] = useState(() => Math.max(0, Math.ceil((end - c.sess.now()) / 1000))), z = useRef(); z.current = zero;
  useEffect(() => { if (!end) return; let done = false; const f = () => { const v = Math.max(0, Math.ceil((end - c.sess.now()) / 1000)); set(o => { if (v !== o && v < 6 && v > 0) sfx("tick"); return v; }); if (!v && !done) { done = true; z.current?.(); } }, h = setInterval(f, 200); f(); return () => clearInterval(h); }, [end]);
  return n;
}
const Clk = ({ n }) => html`<b class=${"clk" + (n < 11 ? " hot" : "")} role="timer" aria-label=${`剩 ${n} 秒`}>${n}</b>`;

// ── 唬爛大王 ──
const fill = (q, a) => { const [l, r] = q.split("＿＿"); return html`${Zh(l)}<mark>${a}</mark>${Zh(r)}`; };
export function fib(c) {
  const { g, me } = c, end = g.ph === "end";
  if (g.ph === "write") {
    const mine = g.v[me];
    return html`<${Gap}/><${Q} k=${g.q} t="這件事是真的，空格是什麼？">${g.q}<//><${Pan} c>${c.sess.screen ? html`<h2>大家正在掰答案</h2><${Wait} c=${c} min="2"/>` : me in g.v && !c.local ? html`<h2>你掰的是「${mine}」</h2><${Wait} c=${c} min="2"/>` : html`${g.hit && html`<div class="tip dk" role="alert">你居然寫中真的答案了！換一個假的，去騙別人。</div>`}<${Text} key=${g.r + me} c=${c} max="16" rows="1" ph="掰一個像真的答案" btn="就掰這個"/>`}<//>`;
  }
  if (!end) return html`<${Gap}/><${Q} k=${g.q} s t="哪一個是真的？">${g.q}<//><${Pan} c><div class=${"pk w fb" + (g.box.length > 5 ? " two" : "")}>${g.box.map((b, i) => html`<button class="o" key=${i} disabled=${g.mine === i} aria-pressed=${g.v[me] === i} onClick=${() => { sfx("tap"); c.act("vote", i); }}><span>${b[0]}</span>${g.mine === i && html`<em>你掰的</em>`}</button>`)}</div><${Wait} c=${c}/><//>`;
  const hit = i => Object.keys(g.votes).filter(p => g.votes[p] === i), rows = g.box.map((b, i) => ({ i, t: b[0], by: b[1], v: hit(i), ok: i === g.ok })).sort((a, b) => a.ok - b.ok || a.v.length - b.v.length), show = rows.filter(r => r.ok || r.v.length), rest = rows.filter(r => !r.ok && !r.v.length), mine = !c.local && me in g.votes;
  return html`<${Gap}/><${Q} k=${g.q + "x"} s>${fill(g.q, g.box[g.ok][0])}<//><${Pan} c>${mine && html`<h2>${g.lose.includes(me) ? "你被唬爛了" : "你沒上當"}</h2>`}<ul class="fbr mt">${show.map((r, k) => html`<li key=${r.i} class=${r.ok ? "ok" : ""} style=${`--d:${k * .55}s`}><div><b>${r.t}</b><small>${r.ok ? "真的！" : r.by.length ? `${c.names(r.by)} 掰的` : "本店自己掰的"}</small></div><p>${r.v.length ? html`${r.v.slice(0, 5).map(p => html`<img class="cup" src=${c.pic(c.P(p)?.av)} alt=""/>`)}<span>${r.ok ? `${c.names(r.v)} 答對` : `騙到 ${c.names(r.v)}`}</span>` : html`<span>沒有人猜對</span>`}</p></li>`)}</ul>${rest.length > 0 && html`<p class="mt" style="font-size:14px">沒人上當：${rest.map(r => r.t).join("、")}</p>`}<p class="mt"><b>${g.lose.length ? `${c.names(g.lose)} 喝一口` : "全部人都答對，沒人喝"}</b>${g.hi > 0 && html`<br/>唬爛大王是 ${c.names(g.top)}，騙到 ${g.hi} 個人`}</p><${Next} c=${c} t="下一題"/><//>`;
}

// ── 以訛傳訛 ── 筆畫格式 [顏色, 粗細, x, y, x, y…]，座標 0 到 1000
const one = (x, z, s, n = s.length) => { const w = s[1]; x.strokeStyle = x.fillStyle = INKS[s[0]] || INKS[0]; x.lineWidth = w * z * 1.6; x.lineCap = x.lineJoin = "round"; if (n < 6) { x.beginPath(); x.arc(s[2] * z, s[3] * z, w * z * .8, 0, 7); x.fill(); return; } x.beginPath(); x.moveTo(s[2] * z, s[3] * z); for (let i = 4; i < n - 2; i += 2) x.quadraticCurveTo(s[i] * z, s[i + 1] * z, (s[i] + s[i + 2]) / 2 * z, (s[i + 1] + s[i + 3]) / 2 * z); x.lineTo(s[n - 2] * z, s[n - 1] * z); x.stroke(); };
const wipe = el => { const x = el.getContext("2d"); x.fillStyle = "#fffdf6"; x.fillRect(0, 0, el.width, el.height); return x; };
const square = (el, max, draw) => { const b = el.parentNode.getBoundingClientRect(), s = Math.floor(Math.min(b.width, b.height, max)); if (s < 40) return; el.style.width = el.style.height = s + "px"; const w = Math.round(s * Math.min(2, devicePixelRatio || 1)); if (el.width !== w) el.width = el.height = w; draw(); };
// 看別人畫的。play 會照下筆的順序重播一次
function Pic({ d, play }) {
  const cv = useRef();
  useEffect(() => { const el = cv.current, all = d.reduce((n, s) => n + s.length, 0) || 1, t0 = performance.now(), T = play ? Math.min(2400, 500 + all * 3) : 1; let raf = 0, over = !play; const paint = () => { const x = wipe(el), z = el.width / 1000; let left = over ? Infinity : (performance.now() - t0) / T * all; for (const s of d) { if (left <= 0) break; const n = left >= s.length ? s.length : Math.max(4, left & ~1); one(x, z, s, n); left -= s.length; } }, run = () => { over = performance.now() - t0 >= T; paint(); if (!over) raf = requestAnimationFrame(run); }, o = new ResizeObserver(() => square(el, 900, paint)); o.observe(el.parentNode); square(el, 900, paint); if (play) run(); return () => { o.disconnect(); cancelAnimationFrame(raf); }; }, [JSON.stringify(d).length, play]);
  return html`<div class="pad"><canvas ref=${cv} role="img" aria-label="畫"/>${!d.length && html`<span class="nop">這個人沒畫出來</span>`}</div>`;
}
// 點太多就把每一筆抽稀，直到送得出去
const thin = (s, e) => { const o = [s[0], s[1], s[2], s[3]]; for (let i = 4; i < s.length; i += 2) if (i >= s.length - 2 || Math.hypot(s[i] - o[o.length - 2], s[i + 1] - o[o.length - 1]) >= e) o.push(s[i], s[i + 1]); return o; };
const pack = L => { let o = L.slice(-300); for (let e = 8; e < 400; e *= 1.4) { if (o.reduce((n, s) => n + s.length, 0) <= INK_MAX) break; o = L.slice(-300).map(s => thin(s, e)); } while (o.reduce((n, s) => n + s.length, 0) > INK_MAX) o.pop(); return o; };
function Sketch({ c, see }) {
  const cv = useRef(), L = useRef([]), sent = useRef(false), [h, setH] = useState(0), [w, setW] = useState(9), [n, setN] = useState(0), pen = useRef({}); pen.current = { h, w };
  const paint = () => { const x = wipe(cv.current); L.current.forEach(s => one(x, cv.current.width / 1000, s)); }, send = () => { if (sent.current || !L.current.length) return; sent.current = true; sfx("ok"); c.act("ink", pack(L.current)); }, left = useLeft(c, send);
  useEffect(() => { const el = cv.current, o = new ResizeObserver(() => square(el, 900, paint)); o.observe(el.parentNode); square(el, 900, paint); let cur = null, id = null; const pt = e => { const b = el.getBoundingClientRect(); return [Math.round((e.clientX - b.left) / b.width * 1000), Math.round((e.clientY - b.top) / b.height * 1000)].map(v => Math.max(0, Math.min(1000, v))); };
    const dn = e => { if (cur) return; e.preventDefault(); id = e.pointerId; el.setPointerCapture(id); cur = [pen.current.h, pen.current.w, ...pt(e)]; one(el.getContext("2d"), el.width / 1000, cur); }, mv = e => { if (!cur || e.pointerId !== id) return; for (const q of moves(e)) { const p = pt(q), k = cur.length; if (Math.hypot(p[0] - cur[k - 2], p[1] - cur[k - 1]) < 5) continue; one(el.getContext("2d"), el.width / 1000, [cur[0], cur[1], cur[k - 2], cur[k - 1], ...p]); cur.push(...p); } }, up = e => { if (!cur || e.pointerId !== id) return; L.current.push(cur); cur = null; setN(L.current.length); paint(); };
    const ev = { pointerdown: dn, pointermove: mv, pointerup: up, pointercancel: up }; for (const k in ev) el.addEventListener(k, ev[k]); return () => { o.disconnect(); for (const k in ev) el.removeEventListener(k, ev[k]); }; }, []);
  const back = all => { sfx("tap"); if (all) L.current = []; else L.current.pop(); setN(L.current.length); paint(); };
  return html`<div class="two2"><div class="ch1"><p>把這句話畫出來</p><h2>${see}</h2><${Clk} n=${left}/></div><div class="pad"><canvas ref=${cv} aria-label="畫布"/></div><div class="tray"><div class="inks">${INKS.map((q, i) => html`<button key=${i} aria-label=${i === 6 ? "橡皮擦" : "顏色 " + (i + 1)} aria-pressed=${h === i} style=${`background:${q}`} onClick=${() => { sfx("tick"); setH(i); if (i === 6) setW(26); else if (w === 26) setW(9); }}/>`)}<button class="tx" onClick=${() => setW(w === 9 ? 20 : 9)}>${w === 9 ? "細筆" : "粗筆"}</button><button class="tx" disabled=${!n} onClick=${() => back()}>退一筆</button><button class="tx" disabled=${!n} onClick=${() => back(true)}>清空</button></div><button class="b mt" disabled=${!n} onClick=${send}>畫好了，傳下去</button></div></div>`;
}
function Guess({ c, d }) { const [t, set] = useState(""), sent = useRef(false), go = () => { if (sent.current || !t.trim()) return; sent.current = true; sfx("ok"); c.act("text", t); }, n = useLeft(c, go); return html`<div class="two2"><div class="ch1"><p>這張在畫什麼？</p><h2>用一句話寫下來</h2><${Clk} n=${n}/></div><${Pic} d=${d} play/><div class="tray"><div class="join"><input class="in" maxlength="24" placeholder="例：阿嬤騎著豬去上班" aria-label="你覺得這張在畫什麼" value=${t} onInput=${e => set(e.target.value)} onKeyDown=${e => e.key === "Enter" && !e.isComposing && go()}/><button class="b" style="flex-basis:104px" disabled=${!t.trim()} onClick=${go}>傳下去</button></div></div></div>`; }
function Start({ c }) { const n = useLeft(c); return html`<${Gap}/><${Pan} c><${Clk} n=${n}/><h2>挑一句怪話</h2><p>下一個人要把它畫出來。</p><div class="pk w mt">${c.g.opt?.map(o => html`<button class="o" key=${o} onClick=${() => { sfx("ok"); c.act("text", o); }}>${o}</button>`)}</div><${Text} c=${c} max="24" multi=${false} ph="或自己寫一句" btn="用我寫的"/><//>`; }
const Pass = ({ c, t }) => { const n = useLeft(c); return html`<${Gap}/><${Pan} c><${Clk} n=${n}/><h2>${t}</h2><${Wait} c=${c} open=${false}/><//>`; };
export function chain(c) {
  const { g, me } = c, inn = g.ids.includes(me), T = { write: "大家正在挑題目", draw: "大家正在畫", guess: "大家正在猜" }[g.ph];
  if (T) { if (!inn) return html`<${Pass} key=${g.r} c=${c} t=${c.sess.screen ? T : "這局已經開始，下一局就換你"}/>`; if (me in g.v) return html`<${Pass} key=${g.r + "w"} c=${c} t="傳出去了，等其他人"/>`; return g.ph === "write" ? html`<${Start} key=${g.r} c=${c}/>` : g.ph === "draw" ? html`<${Sketch} key=${g.r} c=${c} see=${g.see[1]}/>` : html`<${Guess} key=${g.r} c=${c} d=${g.see[1]}/>`; }
  if (g.ph === "show") {
    const L = g.cur, k = g.k, is = Array.isArray(L[k][1]), pic = is ? L[k] : L[k - 1], cap = is ? L[k - 1] : L[k - 2], last = k === g.n - 1, say = (x, big) => html`<div class=${"cpn" + (big ? " new" : "")} key=${g.b + "." + (big ? k : "o")}><small>${c.nm(x[0])} ${x === L[0] ? "出的題目" : "看著畫寫下"}</small><b>${Zh(x[1])}</b></div>`;
    return html`<div class=${"two2" + (pic ? "" : " one")}><div class="ch1"><p>第 ${g.b + 1} 本，共 ${g.ids.length} 本</p><h2>${c.nm(L[0][0])} 的本子</h2></div>${cap && say(cap, false)}${pic ? html`<div class="pby">${c.nm(pic[0])} 畫的</div><${Pic} key=${g.b + "." + (is ? k : k - 1)} d=${pic[1]} play=${is}/>` : html`<${Gap}/>`}${!is && say(L[k], true)}<div class="tray c">${last && g.n > 3 && html`<p class="fin">從「${L[0][1]}」<br/>變成「${L[k][1]}」</p>`}${c.boss ? html`<button class="b" onClick=${() => { sfx("card"); c.act("more"); }}>${!last ? "翻下一頁" : g.b + 1 < g.ids.length ? "換下一本" : "投票抓戰犯"}</button>` : html`<${Dots}>${c.nm(c.S.host)} 可以按快一點<//>`}</div></div>`;
  }
  const sum = html`<ul class="sum mt">${g.sum.map(([a, z, who], i) => html`<li key=${i}><b>${Zh(a)}</b><i>變成</i><b>${Zh(z)}</b><small>經手人：${who.map(p => c.nm(p)).join("、")}</small></li>`)}</ul>`;
  if (g.ph === "vote") return html`<${Gap}/><${Pan} c><h2>是誰把話傳歪的？</h2>${inn ? html`<${People} c=${c} ids=${g.ids.filter(i => i !== me)} sel=${g.v[me]} on=${i => c.act("vote", i)}/>` : html`<p>等上場的人投票</p>`}<${Wait} c=${c}/>${sum}<//>`;
  return html`<${Gap}/><${Pan} c><${Res} c=${c} h=${g.lose.length ? null : "人人有責，沒人喝"} p=${g.lose.length ? `${Math.max(...Object.values(g.c))} 票，傳話戰犯。` : ""}/>${sum}<${Next} c=${c} t="再傳一輪"/><//>`;
}

// ── 暗號點菜 ──
export function cipher(c) {
  const { g, me } = c, end = g.ph === "end", my = g.A.includes(me) ? 0 : g.B.includes(me) ? 1 : -1, cap = g.cap.includes(me), turn = my === g.tm, [t, set] = useState(""), [n, setN] = useState(2), [sel, pick] = useState(null), left = useLeft(c);
  useEffect(() => { set(""); setN(2); pick(null); }, [g.r]); useEffect(() => { if (g.last !== undefined && !end) sfx(g.key[g.last] === g.log.at(-1)?.[0] ? "ok" : "bad"); if (sel !== null && sel in g.op) pick(null); }, [Object.keys(g.op).length]);
  const rem = s => (s === g.fst ? 7 : 6) - Object.keys(g.op).filter(i => g.key[i] === s).length, bad = t.trim() && (hitWord(g, t) || /\d/.test(t)), can = !end && g.ph === "guess" && turn && !cap, team = s => html`<div class=${`t${s}${!end && g.tm === s ? " on" : ""}`}><b>${teamName(c.S, s)}</b><strong>${rem(s)}</strong><small>${my === s ? html`<u>你這隊</u>` : ""}隊長 ${c.nm(g.cap[s])}</small></div>`;
  const who = i => Object.keys(g.mark).filter(p => g.mark[p] === i);
  const board = html`<div class=${"cb" + (cap || end ? " all" : "")}>${g.words.map((w, i) => { const k = g.key[i], op = i in g.op, m = who(i); return html`<button key=${g.fst + w} class=${`${k === null ? "" : "k" + k}${op ? " op" : ""}${sel === i ? " sel" : ""}${g.last === i && !end ? " new" : ""}`} disabled=${!can || op} aria-pressed=${sel === i} aria-label=${w + (op ? "，已經點掉" : "")} onClick=${() => { sfx("tap"); pick(sel === i ? null : i); c.act("mark", i); }}><span class=${[...w].length > 3 ? "s" : ""}>${w}</span>${k === 3 && (op || cap || end) && html`<em>假酒</em>`}${m.length > 0 && html`<i>${m.length}</i>`}</button>`; })}</div>`;
  const clue = g.clue && !end && html`<div class=${"clu t" + g.tm}><small>${c.nm(g.cap[g.tm])} 的暗號</small><b>${g.clue[0]}</b><strong>${g.clue[1]}</strong></div>`;
  const log = g.log.length > 0 && html`<ul class="clg">${g.log.slice(end ? 0 : -3).map(([s, w, k, L]) => html`<li class=${"t" + s}><b>${w} ${k}</b>${L.map(i => html`<span class=${"k" + g.key[i]}>${g.words[i]}</span>`)}</li>`)}</ul>`;
  return html`<div class="cph"><div class="cst">${team(0)}${!end && html`<${Clk} n=${left}/>`}${team(1)}</div>${clue}${board}</div><${Pan} c>${end ? html`<${Res} c=${c} n=${g.boom ? 2 : 1} h=${g.idle > 3 ? "太久沒人點，這桌收了" : null} p=${g.idle > 3 ? "" : g.boom ? "有人點到假酒了。" : "菜先被對面點完了。"}/>${log}<${Next} c=${c} t="再開一桌菜"/>`
    : g.ph === "clue" ? cap && turn ? html`<h2>給隊友一個暗號</h2><p>${teamName(c.S, g.tm)}的詞是${g.tm ? "紅" : "藍"}色，避開假酒。</p><div class="join mt"><input class="in" maxlength="8" placeholder="一個詞，例如：海邊" aria-label="暗號" value=${t} onInput=${e => set(e.target.value)}/></div>${bad && html`<p class="err" role="alert">${/\d/.test(t) ? "不能寫數字" : `桌上有「${hitWord(g, t)}」，換一個說法`}</p>`}<div class="step sm mt"><button class="b pap" aria-label="少一個" onClick=${() => { sfx("tick"); setN(Math.max(1, n - 1)); }}>−</button><div class="num">${n}<small>個詞有關</small></div><button class="b pap" aria-label="多一個" onClick=${() => { sfx("tick"); setN(Math.min(7, n + 1)); }}>+</button></div><button class="b mt" disabled=${!t.trim() || !!bad} onClick=${() => { sfx("ok"); buzz(20); c.act("clue", [t, n]); }}>說出暗號</button>` : html`<h2>${c.nm(g.cap[g.tm])} 正在想暗號</h2><${Dots}>${my < 0 ? "觀戰中" : turn ? "你們這隊準備猜" : cap ? "先幫你們隊想下一個" : "對面的回合"}<//>${log}`
    : can ? html`<p>${g.left > 1 ? `最多再點 ${g.left} 個，和隊友討論好再點。` : "最後一次機會。"}</p><div class="row mt">${g.log.at(-1)[3].length > 0 && html`<button class="b pap" onClick=${() => { sfx("tap"); c.act("stop"); }}>見好就收</button>`}<button class="b" style="flex:2" disabled=${sel === null} onClick=${() => { buzz(30); c.act("tap", sel); }}>${sel === null ? "先選一個詞" : `就點「${g.words[sel]}」`}</button></div>` : html`<h2>${turn ? "隊友正在猜，不能出聲" : `${teamName(c.S, g.tm)}正在猜`}</h2>${log}`}<//>`;
}
