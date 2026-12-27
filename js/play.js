// 每款遊戲的操作面板。3D 道具的對應動作在最下面的 SCENE。
import { html, useState, useEffect, useRef } from "../vendor/preact.js";
import { GAMES, bidOk, rank, sibala } from "../shared/games.js";
import * as C from "../shared/content.js";
import { teamName, teamMode } from "../shared/engine.js";
import { FIGHTERS, FK, MAPS, GMAPS } from "../shared/arena.js";
import { MODES } from "../shared/gun.js";
import { SHRIMP } from "./models.js";
import { sfx, startTick, stopTick, buzz } from "./audio.js";
import { Podium } from "./podium.js";
import { INKS, Keep } from "./keep.js";
import { paint, one, usePen, Tools } from "./ink.js";
import { titles } from "../shared/award.js";
import { draft, draftKey, saveDraft } from "./net.js";
import { Snatch, Breath } from "./art.js";
import { fib, chain, cipher, stroke } from "./word.js";
import { far } from "./far.js";
import { sneak } from "./sneakview.js";
import { Haunt } from "./hauntview.js";
import { useLeft, Pic, Dark } from "./word.js";
import { Quip, best } from "./quipview.js";
import { Gossip } from "./gossipview.js";
import { Soup } from "./soupview.js";
import { SignGame, SignEnd } from "./signview.js";
import { BrowGame, Log } from "./browview.js";
import { order } from "../shared/quip.js";
// 動作遊戲的程式很大，首頁先出來，再在背景載。瀏覽器會記住失敗的下載，重抓沒用就得重整：
// 只在人已經等在遊戲門口、網路也通了才重整（桌號在網址上，會自己坐回去），不會打斷正在打名字的人
let AR = null, wait, need = 0; const get = () => import("./arcade.js").then(m => { try { sessionStorage.removeItem("ht.view"); } catch {} return AR = m; });
export const views = () => wait ??= get().catch(async () => { for (;;) { await new Promise(r => setTimeout(r, 1500)); try { return await get(); } catch {} if (!need || !await fetch("js/arcade.js").then(r => r.ok, () => 0)) continue; try { const n = +sessionStorage.getItem("ht.view") || 0; if (n < 6) { sessionStorage.setItem("ht.view", n + 1); location.reload(); await new Promise(() => {}); } } catch {} } });
const useViews = () => { const [, s] = useState(0); useEffect(() => { if (AR) return; need++; views().then(() => s(1)); return () => { need--; }; }, []); return AR; };
const Arcade = p => useViews() ? html`<${AR.Arcade} ...${p}/>` : html`<div class="arc"><div class="tp1">遊戲載入中</div></div>`;

// 中文斷行：一個詞不拆成兩行
const SEG = (() => { try { return new Intl.Segmenter("zh-Hant", { granularity: "word" }); } catch { return null; } })(), zc = new Map();
export const Zh = t => { if (!SEG || typeof t !== "string" || t.length < 5) return t; let r = zc.get(t); if (!r) { const w = []; let open = ""; for (const { segment: s } of SEG.segment(t)) { if (/^[「『（《〈]$/.test(s)) open += s; else if (w.length && !open && (/^[^\p{L}\p{N}]+$/u.test(s) || /^[的了嗎呢吧啊過著得們個]$/.test(s))) w[w.length - 1] += s; else { w.push(open + s); open = ""; } } if (open) w.push(open); r = w; if (zc.size > 300) zc.clear(); zc.set(t, r); } return html`<span class="zh">${r.map((s, i) => i ? html`<wbr/>${s}` : s)}</span>`; };

const RED = "#d5261c", PIP = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }, K = "一二三四五六七八九十".split("");
export const SIPS = n => (+n === 2 ? "兩" : K[n - 1] || n) + "口";
export const Die = ({ f, c = "" }) => html`<svg class=${"die " + c} viewBox="0 0 60 60" role="img" aria-label=${f + "點"}><rect x="1.500" y="4" width="57" height="55" rx="14" fill="#cdbb94"/><rect x="1.500" y="1" width="57" height="54" rx="14" fill="#fffaf0"/>${PIP[f].map(i => html`<circle cx=${15 + i % 3 * 15} cy=${13 + (i / 3 | 0) * 15} r=${f === 1 ? 9 : 5.4} fill=${f === 1 || f === 4 ? RED : "#241009"}/>`)}</svg>`;
export const Pan = ({ children, bare, c }) => html`<div class=${"pan" + (bare ? " bare" : "") + (c ? " c" : "")}>${children}</div>`;
export const Gap = () => html`<div class="gap" data-stage></div>`;
export const Q = ({ t, children, s, col, k }) => html`<div class=${"q" + (s || String(children).length > 34 ? " s" : "")} key=${k} style=${col ? "--ql:" + col : ""}>${t && html`<small>${t}</small>`}${[].concat(children).every(x => typeof x === "string") ? Zh([].concat(children).join("")) : children}</div>`;
export const Dots = ({ children }) => html`<div class="wait"><i><u/></i>${children}</div>`;
export const Wait = ({ c, open, min = 1 }) => { const n = c.g.need || [], d = n.filter(i => i in c.g.v).length; return html`<div class="mt"><${Dots}>${d} / ${n.length} 人好了<//>${open !== false && d >= min && d < n.length && c.boss && html`<button class="b pap sm" onClick=${() => c.act("open")}>不等了，直接翻開</button>`}</div>`; };
export const People = ({ c, ids, on, sel }) => html`<div class=${"pk mt" + (ids.length === 2 || ids.length === 4 ? " two" : "")}>${ids.map(i => html`<button class="o" key=${i} aria-pressed=${sel === i} onClick=${() => { sfx("tap"); on(i); }}><img class="cup" src=${c.pic(c.P(i)?.av)} alt=""/>${c.nm(i)}</button>`)}</div>`;
const CupPt = ({ c }) => { const C = c.S.cup, p = c.g.cup; return html`<div class="cpt mt" role="status"><b class="t0">${C.name[0]}<strong>${C.pt[0]}</strong></b><span>${c.g.void ? "這局不算" : p?.p ? `${C.name[p.w]} 拿 ${p.p} 分` : "平手，沒有得分"}</span><b class="t1"><strong>${C.pt[1]}</strong>${C.name[1]}</b></div>`; };
// 觀戰：看別人的即時分數
function Watch({ c }) {
  const g = c.g, fmt = GAMES[c.S.game].fmt, [pos, set] = useState({}), L = c.S.only || g.ids || []; useEffect(() => { const off = c.sess.on("pos", m => set(p => ({ ...p, [m.p]: m.d[0] }))), h = c.sess.mode === "solo" ? setInterval(() => c.sess.send({ t: "pos", d: [0] }), 300) : 0; return () => { off(); clearInterval(h); }; }, []);
  return html`<${Gap}/><${Pan} c><p>${c.sess.screen ? "大家在自己的手機上拚分數" : c.S.only ? "觀戰中" : "這局已經開始，下一局就換你加入"}</p><div class="vs2 mt">${L.slice(0, 12).map(i => html`<div key=${i}><img src=${c.pic(c.P(i)?.av)} alt=""/><b>${c.nm(i)}</b><strong style=${fmt && "font-size:24px"}>${fmt && i in pos ? fmt(pos[i]) : i in g.v ? "好了" : pos[i] ?? "　"}</strong></div>`)}</div><//>`;
}
export const Next = ({ c, t = "再來一局" }) => { if (c.S.cup) return html`<${CupPt} c=${c}/><button class="b mt" onClick=${() => { sfx("ok"); c.act("next"); }}>下一戰</button>`; const N = c.S.plan, last = N && N.done + 1 >= N.p[N.i][1]; return html`<button class="b mt" onClick=${() => { sfx("ok"); c.act("next"); }}>${last ? "吃下一道" : t}</button>${!N && c.boss && html`<button class="b pap sm mt" onClick=${() => { sfx("card"); c.act("menu"); }}>換別款</button>`}${!N && c.boss && c.g.A && teamMode(c.S, c.S.game) === "pick" && html`<button class="b pap sm mt" onClick=${() => { sfx("tap"); c.act("lob", c.S.game); }}>重新分隊</button>`}`; };
// 結算：誰喝、為什麼
const side = (g, i) => g.A?.includes(i) ? 0 : g.B?.includes(i) ? 1 : -1;
const verdict = (c, h) => c.g.void ? "上場的人都斷線了，這局不算。" : c.g.winner != null ? teamName(c.S, c.g.winner) + "贏了，沒人喝" : h;
// 很多人一起喝就不一個一個念
const crowd = (c, lose) => { const rest = c.ids.filter(i => !lose.includes(i)); return lose.length > 3 && !rest.length ? "全桌" : lose.length > 4 && rest.length < 3 ? `除了${c.names(rest)}，全桌` : c.names(lose); };
export const Res = ({ c, h, p, lose = c.g.lose, n = 1 }) => c.g.A && lose?.length && !c.S.only ? html`<div class="c" role="status"><h2>${teamName(c.S, side(c.g, lose[0]))}喝${SIPS(n)}</h2><p>${side(c.g, c.me) < 0 || c.local ? "" : lose.includes(c.me) ? "你們這隊輸了。" : "你們這隊贏了！"}${c.g.avg && c.S.game !== "snake" ? `平均 ${teamName(c.S, 0)} ${GAMES[c.S.game].fmt?.(c.g.avg[0]) ?? c.g.avg[0]}，${teamName(c.S, 1)} ${GAMES[c.S.game].fmt?.(c.g.avg[1]) ?? c.g.avg[1]}` : p || ""}</p></div>` : html`<div class="c" role="status"><h2>${lose?.length ? h || `${crowd(c, lose)} 喝${SIPS(n)}` : verdict(c, h || "這局沒人喝")}</h2>${!c.g.void && p && html`<p>${p}</p>`}</div>`;
const Me = ({ c, id, children }) => html`<b>${id === c.me ? "你" : c.nm(id)}</b>${children}`;
export const Late = () => html`<${Pan} c><p>這局已經開始，下一局就換你加入。</p><//>`;
// 頒獎台加稱號
const TAU = Math.PI * 2, doll = (x, r, X, Y, t, s) => { if (!AR) return; const p = AR.poseS(r.f, 0, Math.floor(t / TAU * 5 * 8) & 7); x.drawImage(p, X - p.W * s / 2, Y - p.H * s / 2 + 4, p.W * s, p.H * s); };
const Awards = ({ c, kind, v, draw, rows }) => { const g = c.g, tab = rows || g.tab, t = titles(kind, tab), flat = rows && rows.every(r => r.n === rows[0].n), pod = tab.length > 1 && !flat, [top, setTop] = useState(pod ? Math.min(3, tab.length) : 0);
  // 名單的前三名等頒獎台揭曉才寫出來，不先破梗；萬一動畫沒跑，十秒後全部寫出來
  useEffect(() => { if (!pod) return; const h = setTimeout(() => setTop(0), 10000); return () => clearTimeout(h); }, []);
  return html`${pod && html`<${Podium} seen=${i => setTop(n => Math.min(n, i))} rows=${tab} draw=${draw} pic=${i => c.pic(c.P(i)?.av)}/>`}<ul class="li aw">${tab.map((r, i) => html`<li key=${r.id} class=${(g.lose?.includes(r.id) ? "hi" : "") + (i < top ? " wt" : "")} data-n=${"第" + "一二三"[i] + "名"}><img class="cup" src=${c.pic(c.P(r.id)?.av)} alt=""/>${side(g, r.id) >= 0 && html`<u class=${"t" + side(g, r.id)} aria-label=${teamName(c.S, side(g, r.id))}></u>`}<span>${c.nm(r.id)}${t[r.id] && html`<small><b>${t[r.id][0]}</b>${t[r.id][1]}</small>`}</span><em>${v(r, i)}</em></li>`)}</ul>`; };
const Board = ({ c, rows, unit }) => html`<ul class="li">${rows.map(([i, v], k) => html`<li class=${c.g.lose?.includes(i) ? "hi" : ""}><img class="cup" src=${c.pic(c.P(i)?.av)} alt=""/>${side(c.g, i) >= 0 && html`<u class=${"t" + side(c.g, i)} aria-label=${teamName(c.S, side(c.g, i))}></u>`}<span>${c.nm(i)}</span><em>${v}${unit ? " " + unit : ""}</em></li>`)}</ul>`;

const HAND = { 0: "拳", 5: "掌", 10: "雙掌" };

// 寫到一半的字，重新整理還在；換人或換回合就清空
export function useDraft(c) { const k = draftKey(c), [d, set] = useState(() => ({ k, t: draft(k) || "" })); useEffect(() => { if (d.k !== k) set({ k, t: draft(k) || "" }); }, [k]); return [d.k === k && typeof d.t === "string" ? d.t : "", t => { set({ k, t }); saveDraft(k, t); }]; }
export function Text({ c, max, rows = 2, ph, btn, a = "text", multi = true }) { const [t, set] = useDraft(c), go = () => { if (t.trim()) { sfx("ok"); c.act(a, t); } }; return html`<div class="col mt">${multi ? html`<textarea class="in" rows=${rows} maxlength=${max} placeholder=${ph} aria-label=${ph} value=${t} onInput=${e => set(e.target.value)}/>` : html`<input class="in" maxlength=${max} placeholder=${ph} aria-label=${ph} value=${t} onInput=${e => set(e.target.value)} onKeyDown=${e => e.key === "Enter" && !e.isComposing && go()}/>`}<button class="b" disabled=${!t.trim()} onClick=${go}>${btn}</button></div>`; }
const Dial = ({ tg, pins = [], val }) => { const pt = (x, r) => { const a = Math.PI * (1 - x / 100); return [150 + r * Math.cos(a), 150 - r * Math.sin(a)]; }, wd = (a, b, r) => { a = Math.max(0, a); b = Math.min(100, b); return `M150 150L${pt(a, r)}A${r} ${r} 0 0 1 ${pt(b, r)}Z`; };
  return html`<svg class="dl" viewBox="0 0 300 168" style="width:100%;display:block" aria-hidden="true"><path d=${wd(0, 100, 147)} fill="#d8bd86"/><path d=${wd(0, 100, 141)} fill="#fffaf0"/>${tg !== undefined && html`<path d=${wd(tg - 20, tg + 20, 141)} fill="#ffe59a"/><path d=${wd(tg - 10, tg + 10, 141)} fill="#ffcf33"/><path d=${wd(tg - 4, tg + 4, 141)} fill=${RED}/>`}${[...Array(41)].map((_, i) => { const p = pt(i * 2.5, 141), q = pt(i * 2.5, i % 10 ? i % 2 ? 136 : 132 : 124); return html`<path d=${`M${p}L${q}`} stroke="#2a1610" stroke-width=${i % 10 ? 1.2 : 2.6}/>`; })}${pins.map(([x, l]) => { const p = pt(x, 118), q = pt(x, 103); return html`<path d=${`M150 150L${p}`} stroke="#2a1610" stroke-width="3"/><circle cx=${q[0]} cy=${q[1]} r="13" fill="#2a1610"/><text x=${q[0]} y=${q[1] + 5} font-size="14" text-anchor="middle" fill="#fff3dc" font-weight="900">${[...l][0]}</text>`; })}${val !== undefined && html`<path d=${`M${pt(val, 122)}L${150 - 6 * Math.sin(Math.PI * (1 - val / 100))} ${150 - 6 * Math.cos(Math.PI * (1 - val / 100))}L${150 + 6 * Math.sin(Math.PI * (1 - val / 100))} ${150 + 6 * Math.cos(Math.PI * (1 - val / 100))}Z`} fill=${RED}/>`}<circle cx="150" cy="150" r="15" fill="#2a1610"/><circle cx="150" cy="150" r="6" fill="#ffcf33"/></svg>`; };

// ── 各遊戲 ──
const SIM = (t, body) => c => body(c);
// 憋八秒：數字消失以後，同桌的人在旁邊亂數
const NUM = "一二三四五六七八九十".split("");
function Noise({ c }) {
  const [L, set] = useState([]); useEffect(() => { let n = 0, h; const who = c.g.ids.filter(i => i !== c.me).map(c.raw), f = () => { const k = n++; set(o => [...o.slice(-3), { k, t: NUM[Math.random() * 10 | 0] + (Math.random() < .3 ? "點五" : "") + "！", w: who[Math.random() * who.length | 0] || "老闆", x: [8, 56, 30, 64, 14][k % 5] + Math.random() * 8, y: [10, 20, 5, 62, 70][k % 5] + Math.random() * 6, r: Math.random() * 16 - 8 }]); sfx("tick"); h = setTimeout(f, 380 + Math.random() * 900); }; h = setTimeout(f, 300); return () => clearTimeout(h); }, []);
  return html`<span class="nz" aria-hidden="true">${L.map(q => html`<i key=${q.k} style=${`left:${q.x}%;top:${q.y}%;rotate:${q.r}deg`}><small>${q.w}</small>${q.t}</i>`)}</span>`;
}
// 大家停在哪裡：中間是目標，左邊太快、右邊太慢
// 兩邊各站了誰。w 是贏的那邊
const Camps = ({ c, S, T, w }) => { const at = k => Object.keys(S || {}).filter(i => S[i] === k); return at("y").length + at("n").length > 0 && html`<div class="gsd">${["y", "n"].map((k, z) => html`<div class=${k + (!w ? "" : w === k ? " ok" : " no")}><b>${T[z]}</b><i>${at(k).map(i => html`<img key=${i} src=${c.pic(c.P(i)?.av)} alt=${c.raw(i)}/>`)}${!at(k).length && "沒有人"}</i></div>`)}</div>`; };
// 開票：不管幾個人，都在兩秒左右翻完。照伺服器的時間走，每支手機、電視同時翻。回傳 [翻了幾張, 翻完沒]
export const OPEN = 2300;
export function useOpen(c, n) {
  const on = c.g.ph === "end", [k, set] = useState(0);
  useEffect(() => { if (!on) { set(0); return; } let p = -1; const f = () => { const t = c.sess.now() - c.g.since, v = t >= OPEN ? n + 1 : Math.max(0, Math.min(n, Math.floor((t - 250) / (1750 / Math.max(1, n))) + 1)); if (v === p) return; const late = p < 0 && v > n; p = v; set(v); if (late) return; if (v > n) sfx(c.g.lose?.length ? "slam" : "win"); else if (v) sfx("clink"); }, h = setInterval(f, 40); f(); return () => clearInterval(h); }, [c.g.r, on]);
  return [Math.min(k, n), k > n];
}
const Line = ({ c }) => { const g = c.g, m = Math.max(60, ...g.tab.map(r => Math.min(400, r[2]))), at = x => 50 + Math.max(-1, Math.min(1, (x - g.goal) / m)) * 43; return html`<div class="tln" aria-hidden="true"><b></b><small>太快</small><small>太慢</small>${[...g.tab].reverse().map(([i, x], k) => html`<img key=${i} class=${g.lose.includes(i) ? "hi" : ""} src=${c.pic(c.P(i)?.av)} alt="" style=${`left:${at(x)}%;--h:${k % 3 * 15}px;animation-delay:${k * .09}s`}/>`)}</div>`; };
export const VIEW = {
  fib, chain, cipher, stroke, far, sneak,
  liar(c) {
    const { g, me } = c, b = g.bid, mine = g.t === me, max = g.ids.length * 5, [n, setN] = useState(1), [f, setF] = useState(2);
    useEffect(() => { if (!mine || g.ph === "end") return; let N = b ? b[0] : Math.max(1, g.ids.length - 1), F = b ? b[1] : 2; if (b && !bidOk(g, N, F)) { F = F === 6 ? 1 : F === 1 ? 2 : F + 1; if (!bidOk(g, N, F)) { N++; F = b[1] === 1 ? 2 : b[1]; } } setN(Math.min(max, N)); setF(F); }, [g.r, mine]);
    if (g.ph === "end") return html`<${Gap}/><${Pan}><${Res} c=${c} p=${g.lose[0] === g.by ? "人家真的有這麼多。" : "牛皮吹破了。"}/><div class="say mt">${c.nm(b[2])} 喊 ${b[0]} 個 <${Die} f=${b[1]}/></div><p class="c">${c.nm(g.by)} 抓，全場實際有 ${g.n} 個</p><ul class="li">${g.ids.map(i => html`<li><span>${c.nm(i)}</span><span class="dice" style="flex:0 0 auto">${g.d[i]?.map(x => html`<${Die} f=${x} c=${"sm" + (x === b[1] || g.wild && x === 1 ? "" : " dim")}/>`)}</span></li>`)}</ul><${Next} c=${c} t="再搖一次"/><//>`;
    if (!g.ids.includes(me) && !c.sess.screen) return html`<${Gap}/><${Late}/>`;
    const ok = bidOk(g, n, f);
    return html`<${Gap}/><${Pan}><div class="c"><p>${b ? html`<${Me} c=${c} id=${b[2]}/> 喊` : "還沒有人喊，大膽開個頭"}</p><p style="font-size:14px">全場 ${max} 顆，${g.wild ? "一點可當任何數" : "一點不萬用"}</p>${b && html`<div class="say">${b[0]} 個 <${Die} f=${b[1]}/></div>`}</div>
      ${document.documentElement.classList.contains("no3d") && html`<div class="c mt">${g.d[me]?.map(x => html`<${Die} f=${x}/>`)}</div>`}${mine ? html`<div class="step mt"><button class="b pap" aria-label="少一個" onClick=${() => { sfx("tick"); setN(Math.max(1, n - 1)); }}>−</button><div class="num" style="min-width:96px;text-align:center">${n}</div><button class="b pap" aria-label="多一個" onClick=${() => { sfx("tick"); setN(Math.min(max, n + 1)); }}>+</button></div><div class="fc mt">${[2, 3, 4, 5, 6, 1].map(x => html`<button aria-pressed=${f === x} onClick=${() => { sfx("tick"); setF(x); }}><${Die} f=${x}/></button>`)}</div>` : html`<${Dots}>輪到 ${c.nm(g.t)} 喊<//>`}
      <div class="row mt">${b && b[2] !== me && html`<button class="b red" onClick=${() => { sfx("slam"); c.act("catch"); }}>抓！</button>`}${mine && html`<button class="b" style="flex:2" disabled=${!ok} onClick=${() => { sfx("ok"); c.act("bid", [n, f]); }}>${ok ? `喊 ${n} 個 ${K[f - 1]}` : "要比上一個大"}</button>`}</div><//>`;
  },
  bowl(c) {
    const { g, me } = c, done = me in g.v, end = g.ph === "end", rows = Object.keys(g.v).sort((a, b) => sibala(g.v[b])[0] - sibala(g.v[a])[0]);
    return html`<${Gap}/><${Pan}>${end ? html`<${Res} c=${c} n=${g.lose.length && sibala(g.v[g.lose[0]])[0] === 3 ? 2 : 1} h=${g.lose.length ? null : "全部平手，碰個杯"}/>` : g.last && html`<div class="say">${sibala(g.v[g.last])[1]}</div><p class="c">${c.nm(g.last)} 擲的</p>`}${rows.length > 0 && html`<${Board} c=${c} rows=${rows.map(i => [i, sibala(g.v[i])[1]])}/>`}${end ? html`<${Next} c=${c} t="再擲一輪"/>` : !g.ids.includes(me) ? c.sess.screen ? html`<${Wait} c=${c}/>` : html`<p class="c">下一局就換你加入。</p>` : done ? html`<${Wait} c=${c}/>` : html`<button class="b mt" onClick=${() => { buzz(30); c.act("roll"); }}>${c.local ? c.nm(me) + "，擲下去" : "擲下去"}</button>`}<//>`;
  },
  gate(c) {
    const { g, me } = c, R = "A 2 3 4 5 6 7 8 9 10 J Q K".split(" "), a = R[g.a % 13], b = R[g.b % 13], w = g.b % 13 - g.a % 13 - 1, mine = me === g.t && !c.sess.screen, end = g.ph === "end", S = g.side || {}, left = useLeft(c);
    if (g.ph === "flip") return html`<${Gap}/><${Pan} c><h2>${c.nm(g.t)}押${SIPS(g.bet)}，開牌！</h2><${Camps} c=${c} S=${S} T=${["挺他", "不信"]} w=${g.ph === "flip" ? null : g.out === "in" ? "y" : "n"}/><//>`;
    if (end) return html`<${Gap}/><${Pan} c><${Res} c=${c} n=${g.out === "fold" ? 1 : g.n || g.bet} p=${{ in: `${c.nm(g.t)} 射進了，指定他喝。`, post: `撞到門柱，喝加倍，最多四口。${g.lose.length > 1 ? "挺他的一起喝。" : ""}`, miss: `射歪了。${g.lose.length > 1 ? "挺他的一起喝。" : ""}`, fold: "不敢射，喝一口走人。" }[g.out]}/><${Camps} c=${c} S=${S} T=${["挺他", "不信"]} w=${g.ph === "flip" ? null : g.out === "in" ? "y" : "n"}/><${Next} c=${c} t="換下一位射"/><//>`;
    if (g.ph === "give") return html`<${Gap}/><${Pan} c>${mine || c.local ? html`<h2>進了！誰喝${SIPS(g.bet)}？</h2>${Object.values(S).includes("n") && html`<p>從不信你的人裡面挑一個</p>`}<${People} c=${c} ids=${g.ok || c.ids.filter(i => i !== g.t)} on=${i => c.act("give", i)}/>` : html`<h2>${c.nm(g.t)}射進了！</h2><${Camps} c=${c} S=${S} T=${["挺他", "不信"]} w=${g.ph === "flip" ? null : g.out === "in" ? "y" : "n"}/><${Dots}>他正在挑人喝<//>`}<//>`;
    const v = g.v[me], N = g.need || [], got = N.filter(i => i in g.v).length;
    return html`<${Gap}/><${Pan} c><h2>${a} 和 ${b} 中間</h2><p>13 種點數，有 ${w} 種射得進</p>${mine || c.local ? g.bet ? html`<${Dots}>你押${SIPS(g.bet)}，等大家選邊　${got} / ${N.length}<//>` : html`<div class="row mt">${[1, 2, 3].map(n => html`<button class="b" onClick=${() => { sfx("whoosh"); c.act("shoot", n); }}>押${SIPS(n)}</button>`)}</div><button class="b pap sm mt" onClick=${() => c.act("fold")}>不敢射，喝一口</button>`
      : c.sess.screen ? html`<${Dots}>${g.bet ? `${c.nm(g.t)}押${SIPS(g.bet)}，還有 ${left} 秒選邊` : `${c.nm(g.t)}正在考慮，其他人選邊　${got} / ${N.length}`}<//>`
      : html`<div class="pk two mt"><button class="o big y" aria-pressed=${v === "y"} style=${v === "n" ? "opacity:.4" : ""} onClick=${() => { sfx("tap"); buzz(10); c.act("stand", "y"); }}>挺他<em>沒進陪他喝</em></button><button class="o big n" aria-pressed=${v === "n"} style=${v === "y" ? "opacity:.4" : ""} onClick=${() => { sfx("tap"); buzz(10); c.act("stand", "n"); }}>不信<em>進了可能被點名</em></button></div><${Dots}>${g.bet ? `${c.nm(g.t)}押${SIPS(g.bet)}，${v ? "馬上開牌" : `還有 ${left} 秒選邊`}` : `${c.nm(g.t)}正在考慮`}<//>`}<//>`;
  },
  spy(c) {
    const { g, me } = c, [on, set] = useState(false), al = g.ids.filter(i => !g.out.includes(i)), inn = g.ids.includes(me); useEffect(() => set(false), [g.r, me]);
    const card = inn && html`<button class=${"idc" + (on ? " on" : "")} onClick=${() => { sfx("card"); set(!on); }} aria-label=${on ? "蓋起來" : "看我的詞"}><span><i>${on ? "" : html`你的詞<small style="font:700 15px var(--body);margin-top:6px">點一下翻開</small>`}</i><i>${on ? g.word : ""}</i></span></button>`, list = html`<div class="pk mt">${g.ids.map(i => html`<div class="o" style=${g.out.includes(i) ? "opacity:.4;text-decoration:line-through" : ""}>${c.nm(i)}</div>`)}</div>`;
    if (g.ph === "word") return html`<${Gap}/><${Pan} c><h2>記住你的詞</h2><p>你不會知道自己是不是臥底。</p><div class="mt">${card}</div>${me in g.v || !inn ? html`<${Wait} c=${c}/>` : inn && html`<button class="b mt" onClick=${() => { set(false); c.act("seen"); }}>記住了</button>`}<//>`;
    if (g.ph === "talk") return html`<${Gap}/><${Pan} c><h2>從 ${c.nm(g.first)} 開始，每人一句</h2><p>描述你的詞，不能說出詞裡的字，也不能重複別人的話。</p>${!c.local && html`<div class="mt">${card}</div>`}<button class="b mt" onClick=${() => c.act("tovote")}>講完一輪，投票</button><//>`;
    if (g.ph === "vote") return html`<${Gap}/><${Pan} c><h2>${c.local ? c.nm(me) + "，" : ""}誰是臥底？</h2>${al.includes(me) ? html`<${People} c=${c} ids=${al.filter(i => i !== me)} sel=${g.v[me]} on=${i => c.act("vote", i)}/>` : html`<p>你出局了，看他們怎麼吵。</p>`}<${Wait} c=${c}/><//>`;
    if (g.ph === "out") return html`<${Gap}/><${Pan} c><h2>${g.last ? `${c.nm(g.last)} ${g.lastSpy ? "是臥底，還有一個" : "不是臥底"}` : "平手，沒有人出局"}</h2>${list}<button class="b mt" onClick=${() => c.act("more")}>再描述一輪</button><//>`;
    return html`<${Gap}/><${Pan} c><${Res} c=${c} h=${g.win === "civ" ? "抓到臥底了" : "臥底贏了"} p=${`臥底是 ${c.names(g.spy)}，${c.names(g.lose)} 喝一口`}/><div class="row mt"><div class="o big"><em>大家的詞</em>${g.w[0]}</div><div class="o big n"><em>臥底的詞</em>${g.w[1]}</div></div><${Next} c=${c}/><//>`;
  },
  wave(c) {
    const { g, me } = c, [v, set] = useState(50); useEffect(() => set(50), [g.r, me]); const ends = html`<div style="display:flex;justify-content:space-between;font-weight:900;font-size:17px;margin-top:6px"><span>${g.q[0]}</span><span>${g.q[1]}</span></div>`;
    if (g.ph === "clue") return html`<${Gap}/><${Pan} c>${me === g.t ? html`<h2>想一個落在紅色位置的東西</h2><div class="mt"><${Dial} tg=${g.tg}/></div>${ends}<${Text} c=${c} a="clue" max="24" multi=${false} ph="你的提示，不能說數字" btn="送出提示"/>` : html`<h2>${c.nm(g.t)} 正在想提示</h2><div class="mt"><${Dial}/></div>${ends}`}<//>`;
    if (g.ph === "guess") return html`<${Gap}/><${Pan} c><p>${c.nm(g.t)} 的提示是</p><h2>${g.clue || "（用說的）"}</h2><div class="mt">${me === g.t ? html`<${Dial} tg=${g.tg}/>` : html`<${Dial} val=${me in g.v ? g.v[me] : v}/>`}</div>${ends}${me === g.t ? html`<p class="mt">別露出表情</p>` : !(me in g.v) && html`<input class="rng" type="range" aria-label="轉動指針" min="0" max="100" value=${v} style=${`--p:${v}%`} onInput=${e => { set(+e.target.value); if (e.target.value % 5 === 0) sfx("tick"); }}/><button class="b" onClick=${() => { sfx("ok"); c.act("guess", v); }}>就猜這裡</button>`}${(me === g.t || me in g.v) && html`<${Wait} c=${c}/>`}<//>`;
    const e = Object.entries(g.v).sort((a, b) => Math.abs(a[1] - g.tg) - Math.abs(b[1] - g.tg));
    return html`<${Gap}/><${Pan} c><${Res} c=${c} h=${g.lose.length ? null : "心有靈犀，沒人喝"} p=${`提示是「${g.clue || "用說的"}」`}/><div class="mt"><${Dial} tg=${g.tg} pins=${e.map(([i, x]) => [x, c.raw(i)])}/></div>${ends}<${Board} c=${c} rows=${e.map(([i, x]) => [i, "差 " + Math.abs(x - g.tg)])}/><${Next} c=${c} t="換下一位出題"/><//>`;
  },
  bottle(c) {
    const { g, me } = c, left = useLeft(c);
    if (g.ph === "ready") return html`<${Gap}/><${Pan} c><h2>${me === g.from ? "換你轉" : `等 ${c.nm(g.from)} 轉`}</h2>${me === g.from ? html`<button class="b mt" onClick=${() => c.act("spin")}>轉動酒瓶</button>` : html`<${Dots}>瓶口指到誰就是誰<//>`}<//>`;
    if (g.ph === "spin") return html`<${Gap}/><${Pan} bare c><h2>轉啊轉</h2><//>`;
    if (g.ph === "choose") return html`<${Gap}/><${Pan} c><h2>${me === g.t ? "就是你！選一個" : `${c.nm(g.t)} 被指到了`}</h2>${me === g.t ? html`<div class="pk two mt"><button class="o big n" onClick=${() => { sfx("card"); c.act("kind", "ask"); }}>真心話</button><button class="o big y" onClick=${() => { sfx("card"); c.act("kind", "dare"); }}>大冒險</button></div>` : html`<${Dots}>他正在選<//>`}<//>`;
    return html`<${Gap}/><${Q} k=${g.q} t=${g.kind === "ask" ? "真心話" : "大冒險"} col=${g.kind === "ask" ? RED : "#1f8a5b"}>${g.q}<//><${Pan} c>${g.ph === "end" ? html`<${Res} c=${c} n=${g.n || 2} h=${g.ok ? `${c.nm(g.t)}過關！` : null} p=${g.ok ? "" : g.n === 1 ? "過半的人覺得太敷衍。" : "放棄挑戰，喝兩口。"}/><${Camps} c=${c} S=${g.side} T=${["過關", "太敷衍"]} w=${g.ok ? "y" : "n"}/><${Next} c=${c} t="再轉一次"/>`
      : g.ph === "judge" ? c.local || me !== g.t && !c.sess.screen ? html`<h2>${c.local ? "大家說，算不算過關？" : `${c.nm(g.t)}做得怎麼樣？`}</h2><div class="pk two mt">${[["y", "過關"], ["n", "太敷衍"]].map(([k, t]) => html`<button class=${"o big " + k} aria-pressed=${g.v[me] === k} style=${g.v[me] && g.v[me] !== k ? "opacity:.4" : ""} onClick=${() => { sfx("tap"); buzz(10); c.act("rate", k); }}>${t}</button>`)}</div>${!c.local && html`<${Dots}>還有 ${left} 秒，過半敷衍就要喝<//>`}` : html`<h2>${me === g.t && !c.sess.screen ? "評審在打分數" : `${c.nm(g.t)}等評審打分數`}</h2><${Dots}>${(g.need || []).filter(i => i in g.v).length} / ${(g.need || []).length} 人評好了<//>`
      : me === g.t ? html`<div class="row"><button class="b pap" onClick=${() => c.act("drink")}>我喝兩口</button><button class="b grn" onClick=${() => { sfx("ok"); c.act("done"); }}>做完了</button></div>${!g.sw && html`<button class="b pap sm mt" onClick=${() => { sfx("card"); c.act("swap"); }}>這題不行，換一題（只能換一次）</button>`}` : html`<${Dots}>看 ${c.nm(g.t)} 表演，等一下換你評分<//>`}<//>`;
  },
  bomb(c) {
    const { g, me } = c, run = g.ph === "run", my = me === g.t || c.local; useEffect(() => { if (run) startTick(c.S.opt.bomb === 1 ? 2 : 1); return stopTick; }, [run]); useEffect(() => { if (run && g.t === me) buzz(40); }, [g.t]);
    return html`<${Gap}/><${Pan} c><p>主題</p><h2 style="font-size:39px">${g.q}</h2>${g.ph === "set" ? html`<p>從 ${c.nm(g.t)} 開始</p><button class="b red mt" onClick=${() => { sfx("spicy"); c.act("light"); }}>點燃引信</button>` : run ? my ? c.S.opt.bomb === 2 && c.ids.length > 2 ? html`<p class="mt">說完，丟給誰？</p><${People} c=${c} ids=${c.ids.filter(i => i !== g.t)} on=${i => c.act("pass", i)}/>` : html`<p>${c.local ? `炸彈在 ${c.nm(g.t)} 手上` : "炸彈在你手上！"}</p><button class="b red mt" style="min-height:92px;font-size:27px" onClick=${() => c.act("pass")}>說完了，丟出去</button>` : html`<${Dots}>在 ${c.nm(g.t)} 手上，先想好你的詞<//>` : html`<div class="mt"><${Res} c=${c} p="炸彈在他手上爆了。"/></div><${Next} c=${c} t="下一顆炸彈"/>`}<//>`;
  },
  mine(c) {
    const { g, me } = c, my = me === g.t;
    return html`<${Gap}/><${Pan} c>${g.ph === "end" ? html`<${Res} c=${c} n="2" p="那瓶被搖過。"/><${Next} c=${c} t="再搬一箱"/>` : g.ph === "give" ? my ? html`<h2>連開三瓶都沒事</h2><p>指定一個人喝一口</p><${People} c=${c} ids=${c.ids.filter(i => i !== me)} on=${i => c.act("give", i)}/>` : html`<h2>${c.nm(g.t)} 連開三瓶沒事</h2><${Dots}>他正在挑人喝<//>` : html`<h2>${my ? g.run ? "再開一瓶？" : c.local ? `${c.nm(me)}，挑一瓶開` : "換你，挑一瓶開" : `${c.nm(g.t)} 正在挑`}</h2><p>剩 ${12 - g.op.length} 瓶，其中一瓶被搖過${my ? "。直接點上面的瓶蓋" : ""}</p>${my && html`<div class="pk mt" style="grid-template-columns:repeat(6,1fr);gap:6px">${[...Array(12).keys()].map(i => html`<button class="o" style="min-height:44px;padding:4px 0 8px" disabled=${g.op.includes(i)} aria-label=${`第 ${i + 1} 瓶`} onClick=${() => c.act("cap", i)}>${g.op.includes(i) ? html`<span style="opacity:.3">開</span>` : i + 1}</button>`)}</div>`}${my && g.run > 0 && html`<button class="b mt" onClick=${() => { sfx("ok"); c.act("pass"); }}>見好就收，換下一位</button>`}`}<//>`;
  },
  king(c) {
    const { g, me } = c, r = g.c === null ? 0 : g.c % 13 + 1, k = C.KING[r], on = [[8, "有酒伴"], [11, "的規矩有效"], [12, "是提問女王"]].filter(x => g.on[x[0]]);
    return html`<${Gap}/><${Pan} c>${r ? html`<p><b>${c.nm(g.by)}</b> 抽到</p><h2>${g.ph === "end" ? "最後的國王" : k[0]}</h2><p>${g.ph === "end" ? "四張國王到齊，全場敬他，他自己喝兩口。" : k[1]}</p>` : html`<h2>翻開第一張</h2>`}${on.length > 0 && html`<div class="pk mt">${on.map(([z, t]) => html`<div class="o" style="font-size:14px;min-height:42px">${c.nm(g.on[z])} ${t}</div>`)}</div>`}${g.ph === "end" ? html`<${Next} c=${c} t="洗牌重來"/>` : g.ph === "give" ? me === g.by ? html`<${People} c=${c} ids=${c.ids.filter(i => i !== me)} on=${i => c.act("give", i)}/>` : html`<${Dots}>${c.nm(g.by)} 正在挑人<//>` : me === g.t || c.local ? html`<button class="b mt" onClick=${() => c.act("draw")}>${c.local ? `${c.nm(g.t)} 抽牌` : "換我抽牌"}</button>` : html`<${Dots}>等 ${c.nm(g.t)} 抽牌<//>`}<p style="font-size:14px;margin-top:10px">剩 ${g.left ?? g.deck?.length} 張，國王出現 ${g.kn} 張</p><//>`;
  },
  shrimp(c) {
    const { g, me } = c, v = g.bets || g.v, dot = i => html`<span style=${`flex:0 0 16px;height:16px;border-radius:50%;background:${SHRIMP[i][0]}`}/>`;
    if (g.ph === "bet") return html`<${Gap}/><${Pan} c><h2>${c.local ? c.nm(me) + "，" : ""}押哪一隻？</h2>${me in g.v && !c.local ? html`<p>你押了 ${SHRIMP[g.v[me]][1]}</p><${Wait} c=${c}/>` : html`<div class="pk mt" style="grid-template-columns:repeat(5,1fr);gap:7px">${SHRIMP.map(([col, n], i) => html`<button class="o col2" style=${`padding:10px 2px 13px;background:${col};color:#fff;box-shadow:inset 0 -5px 0 rgba(0,0,0,.25);text-shadow:0 1px 2px rgba(0,0,0,.45)`} onClick=${() => { sfx("ok"); c.act("bet", i); }}>${n}</button>`)}</div>`}<//>`;
    const by = i => Object.keys(g.bets).filter(k => g.bets[k] === i);
    if (g.ph === "race") return html`<${Gap}/><${Pan}><ul class="li" style="margin:0">${SHRIMP.map(([, n], i) => by(i).length > 0 && html`<li>${dot(i)}<span>${n}</span><em>${c.names(by(i))}</em></li>`)}</ul><//>`;
    return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? `冠軍是${SHRIMP[g.rk[0]][1]}` : "全部押中，碰個杯"} p=${g.lose.length ? `${g.two.length ? `${c.names(g.two)} 押到最後一名，喝兩口。` : ""}${g.lose.length > g.two.length ? `${c.names(g.lose.filter(i => !g.two.includes(i)))} 喝一口。` : ""}` : ""}/><ul class="li">${g.rk.map((i, k) => html`<li>${dot(i)}<span>第${K[k]}名 ${SHRIMP[i][1]}</span><em>${c.names(by(i))}</em></li>`)}</ul><${Next} c=${c} t="再賽一場"/><//>`;
  },
  draw(c) {
    const { g, me } = c, my = me === g.t, [t, set] = useState(""), box = useRef(null), [left, setL] = useState(80); useEffect(() => set(""), [g.r]);
    useEffect(() => { if (g.ph !== "draw") return; const f = () => setL(Math.max(0, Math.ceil((g.endAt - c.sess.now()) / 1000))), h = setInterval(f, 250); f(); return () => clearInterval(h); }, [g.r]);
    const say = () => { if (t.trim()) { c.act("say", t); set(""); } };
    if (g.ph === "choose") return html`<${Gap}/><${Pan} c>${my ? html`<h2>挑一個詞來畫</h2><div class="pk w mt">${g.w2.map((w, i) => html`<button class="o big" onClick=${() => { sfx("ok"); c.act("word", i); }}>${w}</button>`)}</div>` : html`<h2>${c.nm(g.t)} 正在挑題目</h2><${Dots}>準備搶答<//>`}<//>`;
    return html`<div class="two2"><div class="dwh" style="padding:0 16px 8px;display:flex;justify-content:space-between;align-items:baseline"><strong style="font:400 27px var(--sign)">${g.ph === "end" ? `答案是${g.word}` : my ? `畫「${g.word}」` : html`<span class="gwd" aria-label=${`${g.len} 個字` + (g.tip?.some(Boolean) ? "，提示 " + g.tip.map(x => x || "空").join("") : "")}>${(g.tip || Array(g.len).fill("")).map((x, i) => html`<i key=${i + x} class=${x ? "on" : ""}>${x}</i>`)}</span>`}</strong>${g.ph === "draw" && html`<strong style=${`font:400 32px var(--sign);color:${left < 11 ? "#ff7a5c" : "var(--yel)"}`}>${left}</strong>`}</div>${g.ph === "end" && c.sess.ink?.length > 0 ? html`<${Pic} key="pic" d=${c.sess.ink.map(m => [m.h, m.w, ...m.p])} play/>` : html`<${Pad} c=${c} my=${my && g.ph === "draw"} md=${g.md} key="pad"/>`}${html`<${Pan}>${g.ph === "end" ? html`<${Res} c=${c} n=${g.lose[0] === g.t ? 2 : 1} p=${g.lose[0] === g.t ? "沒人看得懂，畫家負責。" : g.lose.length ? "沒猜出來。" : "全部猜中，畫得真好。"}/><${Next} c=${c} t="換下一位畫"/>${c.sess.ink?.length > 0 && html`<${Keep} c=${c} o=${() => ({ t: "酒後畫家", s: `這是「${g.word}」`, L: [{ who: `${c.raw(g.t)} 畫的`, d: c.sess.ink.map(s => [s.h, s.w, ...s.p]) }] })}/>`}` : html`<div class=${"log" + (my ? " dr" : "")} ref=${box} style=${my ? "height:118px;justify-content:flex-end;overflow:hidden" : "height:88px;justify-content:flex-end;overflow:hidden;margin-bottom:10px"}>${!g.log.length && html`<p>${my ? "大家的答案會出現在這裡" : "邊看邊猜，猜幾次都行"}</p>`}${g.log.slice(my ? -4 : -3).map(([i, s, k]) => html`<span class=${s === null ? "g" : k ? "k" : ""}>${c.nm(i)} ${s === null ? "猜中了！" : s}${k ? html`<em>很接近！</em>` : ""}</span>`)}</div>${my ? null : me in g.v ? html`<${Dots}>你猜中了，等其他人<//>` : html`<div class="join mt"><input class="in" maxlength="24" placeholder="打字搶答" aria-label="你的答案" value=${t} onInput=${e => set(e.target.value)} onKeyDown=${e => e.key === "Enter" && !e.isComposing && say()}/><button class="b" style="flex-basis:88px" onClick=${say}>猜</button></div>`}`}<//>`}</div>`;
  },
  brow(c) {
    const { g } = c; if (g.ph !== "end") return html`<${BrowGame} c=${c}/>`;
    return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : g.A ? "兩隊一樣多，沒人喝" : g.ids.length < 3 ? "兩個人猜得一樣多，沒人喝" : "默契都一樣好，沒人喝"} p=${g.lose.length ? g.A ? "" : "猜的跟演的都算，平均最少的喝。" : ""}/><${Log} c=${c}/>${!g.A && html`<${Board} c=${c} rows=${g.tab.map(r => [r.id, `平均 ${r.n}`])} unit="個"/>`}<${Next} c=${c} t="再玩一場"/><//>`;
  },
  quip(c) {
    const { g } = c; if (!g.nd && !g.tab) return html`<${Gap}/><${Pan} c><h2>神回覆改版了</h2><p>換成兩個人一對一比好笑。</p><${Next} c=${c} t="開新的一局"/><//>`; if (g.ph !== "end") return html`<${Quip} c=${c}/>`; const B = best(g);
    return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : "一樣好笑，沒人喝"} p=${g.lose.length ? "總分最低，下次想好笑一點。" : ""}/>${B.length > 0 && html`<ul class="qtops">${B.slice(0, 2).map(x => html`<li key=${x.q + x.p}><p>${Zh(x.q.replace(/＿+/, "＿＿＿"))}</p><b>${Zh(x.a)}</b><small>${c.nm(x.p)}　${x.full ? "全部的票" : x.n + " 票"}</small></li>`)}</ul>`}<${Board} c=${c} rows=${g.tab.map(r => [r.id, r.n + " 分", r.full ? `${r.full} 次神回覆` : null])}/><${Next} c=${c} t="再比一場"/>${B.length > 0 && html`<${Keep} c=${c} o=${() => ({ t: "神回覆", s: "", L: B.flatMap(x => [{ who: "題目", t: x.q.replace(/＿+/, "＿＿＿") }, { who: `${c.raw(x.p)}　${x.n} 票`, t: x.a, hot: x === B[0] }]) })}/>`}<//>`;
  },
  deep(c) {
    const { g } = c, all = g.q.startsWith("【全場】");
    return html`<${Gap}/><${Q} k=${g.q} t=${C.LV[g.lv][0]}>${g.q.replace("【全場】", "")}<//><${Pan} c><p>${all ? html`從 <b>${c.nm(g.t)}</b> 開始，每個人都說` : html`這題請 <b>${c.nm(g.t)}</b> 回答`}</p><div class="seg mt">${C.LV.map(([n, d], i) => html`<button aria-pressed=${g.lv === i} onClick=${() => { sfx("tap"); c.act("lv", i); }}>${d}</button>`)}</div><div class="row mt"><button class="b pap sm" onClick=${() => { sfx("card"); c.act("swap"); }}>換一題</button><button class="b pap sm" onClick=${() => c.act("pass")}>換人答</button></div><${Next} c=${c} t="聊完了，下一題"/><//>`;
  },
  know(c) {
    const { g, me } = c, [q, ...o] = g.q, end = g.ph === "end", my = me === g.t;
    return html`<${Gap}/><${Q} k=${q + g.t}>${q.replace("{n}", my && !c.local ? "你" : c.raw(g.t))}<//><${Pan} c>${end ? html`<${Res} c=${c} p=${g.lose[0] === g.t ? "沒有人猜對，說說你為什麼選這個。" : g.lose.length ? "主角可以補充一下。" : "被看透了，一起碰個杯。"} h=${g.lose.length ? null : "全部猜對"}/>` : html`<p>${my ? c.local ? html`<b>${c.nm(me)}</b> 是主角，選真心話` : "你是主角，選真心話" : html`${c.local ? c.nm(me) + "，" : ""}猜 <b>${c.nm(g.t)}</b> 會選哪個`}</p>`}<div class="pk w mt">${o.map((t, i) => end ? html`<div class=${"o " + (g.v[g.t] === i ? "y" : "")}>${t}<em style="width:auto">${c.names(Object.keys(g.v).filter(k => k !== g.t && g.v[k] === i))}</em></div>` : html`<button class="o" aria-pressed=${g.v[me] === i} onClick=${() => { sfx("tap"); c.act("vote", i); }}>${t}</button>`)}</div>${end ? html`<${Next} c=${c} t="換下一位主角"/>` : html`<${Wait} c=${c} open=${g.t in g.v}/>`}<//>`;
  },
  gossip: c => html`<${Gossip} c=${c}/>`,
  soup: c => html`<${Soup} c=${c}/>`,
  sign: c => c.g.ph === "end" ? html`<${SignEnd} c=${c}/>` : html`<${SignGame} c=${c}/>`,
  letter(c) {
    const { g, me } = c;
    if (g.ph === "write") return html`<${Gap}/><${Q} k=${g.q}>${g.q}<//><${Pan} c>${me in g.v && !c.local ? html`<h2>信寄出了</h2><${Wait} c=${c} min="2"/>` : html`<${Text} c=${c} max="60" rows="3" ph="寫一句就好，60 字以內" btn="封起來"/>`}<//>`;
    const b = g.box[g.i], sh = g.ph !== "read";
    return html`<${Gap}/><${Q} k=${g.i} t=${`第 ${g.i + 1} 封，共 ${g.box.length} 封`}>${b[1]}<//><${Pan} c>${sh ? html`<${Res} c=${c} h=${`是 ${c.nm(b[0])} 寫的`} p=${g.lose.length ? `${c.names(g.lose)} 喝一口${g.lose[0] === b[0] ? "，全部人都認得你" : ""}` : "沒有人要喝"}/>${g.ph === "show" ? html`<button class="b mt" onClick=${() => { sfx("card"); c.act("more"); }}>拆下一封</button>` : html`<${Next} c=${c} t="換一個題目"/>`}` : html`<p>${g.mine ? "這封是你寫的，隨便投一個，別露餡" : `${c.local ? c.nm(me) + "，" : ""}你覺得是誰寫的？`}</p><${People} c=${c} ids=${g.who || []} sel=${g.v[me]} on=${i => c.act("vote", i)}/><${Wait} c=${c}/>`}<//>`;
  },
  likely(c) {
    const { g, me } = c, end = g.ph === "end", ids = end ? c.ids.filter(i => Object.values(g.v).includes(i)) : [], o = end ? order(Object.fromEntries(Object.entries(g.v).map(([p, x]) => [p, ids.indexOf(x)])), Math.max(1, ids.length)) : [], [k, ok] = useOpen(c, o.length), at = i => o.slice(0, k).filter(p => g.v[p] === i);
    return html`<${Gap}/><${Q} k=${g.q} t="誰最有可能">${g.q}？<//><${Pan} c>${end ? html`<div class=${ok ? "" : "rvl"}><${Res} c=${c} p=${g.lose.some(i => g.v[i] === i) ? `${c.names(g.lose.filter(i => g.v[i] === i))} 有自知之明，指定一個人陪喝。` : "投給他的人，請舉證。"}/></div><div class=${"twr" + (ids.length > 6 ? " s" : "")} role="img" aria-label=${ids.map(i => `${c.raw(i)} ${Object.values(g.v).filter(x => x === i).length} 票`).join("，")}>${ids.map(i => { const v = at(i); return html`<div key=${i} class=${ok ? g.lose.includes(i) ? "hot" : "low" : ""}><i>${v.map((p, z) => html`<img key=${p} src=${c.pic(c.P(p)?.av)} alt="" style=${`--z:${z}`}/>`)}</i><strong>${v.length}</strong><img class="me" src=${c.pic(c.P(i)?.av)} alt=""/><b>${c.nm(i)}</b></div>`; })}</div><div class=${ok ? "" : "rvl"}><${Next} c=${c} t="下一題"/></div>` : html`${c.local && html`<p><b>${c.nm(me)}</b> 投票</p>`}<${People} c=${c} ids=${c.ids} sel=${g.v[me]} on=${i => c.act("vote", i)}/><${Wait} c=${c}/>`}<//>`;
  },
  never(c) {
    const { g, me } = c, end = g.ph === "end", w = Object.keys(g.v).filter(i => g.v[i] === 1), P = end ? Object.keys(g.v) : [], last = w.at(-1), o = [...P.filter(i => i !== last).sort((a, b) => (a + g.r > b + g.r ? 1 : -1)), ...(last ? [last] : [])], [k, ok] = useOpen(c, o.length), seen = o.slice(0, k);
    return html`<${Gap}/><${Q} k=${g.q} t="我從來沒有">${g.q}<//><${Pan} c>${end ? html`<div class=${ok ? "" : "rvl"}><${Res} c=${c} h=${w.length ? null : "全場清白，碰個杯"} p=${w.length === 1 ? "只有你，故事時間。" : w.length ? "誰的故事最精彩，先講。" : ""}/></div><div class=${"flp" + (P.length > 8 ? " s" : "")}>${P.map(i => html`<div key=${i} class=${seen.includes(i) ? g.v[i] ? "on y" : "on" : ""}><img src=${c.pic(c.P(i)?.av)} alt=""/><b>${c.nm(i)}</b><em>${seen.includes(i) ? g.v[i] ? "我有" : "我沒有" : "？"}</em></div>`)}</div><div class=${ok ? "" : "rvl"}><${Next} c=${c} t="下一題"/></div>` : html`${c.local && html`<p><b>${c.nm(me)}</b> 偷偷選</p>`}<div class="pk two"><button class="o big y" style=${me in g.v && !c.local && g.v[me] !== 0 ? "opacity:.4" : ""} onClick=${() => { sfx("tap"); c.act("vote", 0); }}>我沒有</button><button class="o big n" style=${me in g.v && !c.local && g.v[me] !== 1 ? "opacity:.4" : ""} onClick=${() => { sfx("tap"); c.act("vote", 1); }}>我有</button></div><${Wait} c=${c}/>`}<//>`;
  },
  minor(c) {
    const { g, me } = c, end = g.ph === "end", by = i => Object.keys(g.v).filter(k => g.v[k] === i), o = end ? order(g.v, 2) : [], [k, ok] = useOpen(c, o.length), at = i => o.slice(0, k).filter(p => g.v[p] === i), tie = by(0).length === by(1).length;
    return html`<${Gap}/><${Pan} c>${end ? html`<div class=${ok ? "" : "rvl"}><${Res} c=${c} h=${g.lose.length ? null : "全場同心，碰個杯"} p=${g.lose.length && tie ? "平手，一起喝。" : ""}/></div>` : html`<h2>${c.local ? c.nm(me) + "，" : ""}二選一</h2><p>跟少數人站同一邊的要喝</p>`}<div class="pk two mt">${[0, 1].map(i => end ? html`<div class=${"o big sde " + (i ? "y" : "n") + (ok && g.lose.length && !tie && by(i).some(p => g.lose.includes(p)) ? " few" : "")}>${Zh(g.q[i])}<strong>${at(i).length}</strong><i>${at(i).map(p => html`<img key=${p} src=${c.pic(c.P(p)?.av)} alt=${c.raw(p)}/>`)}</i>${ok && html`<em>${c.names(by(i)) || "沒有人"}</em>`}</div>` : html`<button class=${"o big " + (i ? "y" : "n")} style=${me in g.v && !c.local && g.v[me] !== i ? "opacity:.4" : ""} onClick=${() => { sfx("tap"); c.act("vote", i); }}>${Zh(g.q[i])}</button>`)}</div>${end ? html`<div class=${ok ? "" : "rvl"}><${Next} c=${c} t="下一題"/></div>` : html`<${Wait} c=${c}/>`}<//>`;
  },
  react(c) {
    const { g, me } = c, t0 = useRef(0), rr = useRef(0), [hit, set] = useState(null); useEffect(() => { set(null); }, [g.r, me]); useEffect(() => { if (g.ph === "hit") { sfx("slam"); buzz(30); } else if (g.say) sfx("tick"); }, [g.ph, g.step]); if (g.ph === "hit" && rr.current !== g.r) { rr.current = g.r; t0.current = performance.now(); }
    if (g.ph === "end") return html`<${Gap}/><${Pan}><${Res} c=${c} p=${g.early ? "搶拍，先喝再說。" : "手最慢。"}/><${Board} c=${c} rows=${g.tab.map(([i, ms]) => [i, ms < 0 ? "搶拍" : ms >= 3000 ? "沒拍到" : ms + " 毫秒"])}/><${Next} c=${c}/><//>`;
    const see = c.S.only && !c.S.only.includes(me), go = g.ph === "hit", done = !see && (hit !== null || me in g.v), tap = e => { e.preventDefault(); if (done || see) return; const ms = go ? performance.now() - t0.current : -1; set(ms); sfx(go ? "clink" : "bad"); buzz(go ? 40 : [60, 40, 60]); c.act("slap", ms); };
    const oth = (c.S.only || c.ids).filter(i => i !== me).slice(0, 11).map(i => ({ id: i, hit: i in g.v }));
    return html`<button class=${"slab snb" + (go && !done ? " go" : "") + (done ? " dn" : "")} onPointerDown=${tap} aria-label="搶杯"><${Snatch} go=${go} mine=${see ? null : done} others=${oth}/><span class="wd">${done ? html`<b class="s">${hit !== null && hit >= 0 ? `${Math.round(hit)} 毫秒` : go && hit === null ? "拍到了" : "搶拍了"}</b>` : g.say ? html`<b key=${g.step + g.ph}>${g.say}</b>` : html`<b class="s">${see ? "看誰手快" : "看到「乾！」就拍"}</b>`}</span></button>`;
  },
  timer(c) {
    const { g, me } = c, [t0, set] = useState(0), [now, setN] = useState(0), sent = me in g.v, from = useRef(0); useEffect(() => { set(0); setN(0); from.current = performance.now(); }, [g.r, me]); useEffect(() => { if (!t0 || sent) return; let h; const f = () => { setN(performance.now() - t0); h = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(h); }, [t0, sent]);
    const z = v => (v / 100).toFixed(2);
    if (g.ph === "end") return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : "一樣準，沒人喝"} p=${`目標 ${z(g.goal)} 秒`}/><${Line} c=${c}/><${Board} c=${c} rows=${g.tab.map(([i, x, d]) => [i, `${z(x)}　差 ${z(d)}`])}/><${Next} c=${c} t="換一個秒數"/><//>`;
    if (!g.ids.includes(me)) return html`<${Watch} c=${c}/>`; const go = e => { e.preventDefault(); if (sent || performance.now() - from.current < 700) return; if (!t0) { sfx("go"); set(performance.now()); } else if (now > 400) { sfx("ding"); c.act("score", (performance.now() - t0) / 10); } };
    return html`<div class="c" style="padding:8px 0 16px"><p>${c.local ? c.nm(me) + "，" : ""}停在</p><div class="num" style="font-size:96px;color:var(--yel)">${z(g.goal)}</div></div><button class=${"slab tmb " + (sent ? "dn" : t0 ? "ho" : "")} onPointerDown=${go}><${Breath} s=${sent ? "out" : t0 ? "hold" : "idle"}/>${!!t0 && !sent && now > 2000 && html`<${Noise} c=${c} key=${g.r + me}/>`}${sent ? html`<${Wait} c=${c} open=${false}/>` : html`<strong>${!t0 ? "吸一口氣，開始" : now < 2000 ? (now / 1000).toFixed(2) : "到了就按"}</strong>`}</button>`;
  },
  brawl(c) {
    const { g, me } = c;
    if (g.ph === "ready" && c.S.only && !c.S.only.includes(me)) return html`<${Gap}/><${Pan} c><h2>${c.S.only.map(c.raw).join(" 對 ")}</h2><${Dots}>他們正在挑角色<//>${c.boss && html`<button class="b mt" onClick=${() => { sfx("ok"); c.act("go"); }}>開打</button>`}<//>`;
    if (g.ph === "ready") return html`<${Gap}/><${Pan} c><h2>${c.sess.screen ? "在手機上挑角色" : "挑一個角色"}</h2><p>這場在<b>${MAPS[g.map || 0].n}</b>，${MAPS[g.map || 0].s}。</p><div class="pk two mt fgs">${FK.map(f => html`<button class="o col2" style="min-height:142px;padding:8px 6px 13px" aria-pressed=${g.fs[me] === f} onClick=${() => { sfx("tap"); c.act("pick", f); }}><${Fighter} f=${f}/><span style="font:400 22px/1 var(--sign)">${FIGHTERS[f].n}</span><em>${FIGHTERS[f].d}</em><em>大招：${FIGHTERS[f].s}</em></button>`)}</div>${c.boss ? html`<button class="b mt" onClick=${() => { sfx("ok"); c.act("go"); }}>開打</button>` : html`<${Dots}>等桌長開打<//>`}<//>`;
    if (g.ph === "end") return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : "平分秋色，沒人喝"} p=${g.A ? "" : "瓶蓋最少的喝，一樣多就比打倒幾個。"}/><${Awards} c=${c} kind="brawl" v=${r => `${r.cap} 蓋`} draw=${doll}/><${Next} c=${c} t="再打一場"/><//>`;
    return html`<${Arcade} c=${c} kind="brawl" key=${g.seed}/>`;
  },
  slide(c) { const { g } = c; return g.ph === "end" ? html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : "大家同分，沒人喝"} p=${g.lose.length ? "總分最低的喝，同分一起喝。" : ""}/><${Awards} c=${c} kind="slide" rows=${g.tab} v=${r => `${r.n} 分`}/><${Next} c=${c} t="再滑一局"/><//>` : html`<${Arcade} c=${c} kind="slide" key=${g.seed}/>`; },
  splash(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Arcade} c=${c} kind="splash" key=${g.seed}/>`;
    return html`<${Gap}/><${Pan}><${Res} c=${c} p=${g.A || !g.lose.length ? "" : "最低分喝，同分一起喝。"}/><${Awards} c=${c} kind="splash" rows=${g.tab} v=${r => `${r.n} 分`}/><${Next} c=${c} t="再潑一場"/><//>`;
  },
  tank(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Arcade} c=${c} kind="tank" key=${g.seed}/>`;
    return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : "平手，沒人喝"} p=${g.A ? "" : "最低分喝，同分一起喝。"}/><${Awards} c=${c} kind="tank" rows=${g.tab} v=${r => `${r.n} 分`}/><${Next} c=${c} t="再轟一場"/><//>`;
  },
  gun(c) {
    const { g, me } = c, tn = i => i === 2 ? "綠隊" : teamName(c.S, i), L = Object.keys(g.tms || {}).filter(i => c.P(i));
    if (g.ph === "ready") return html`<${Gap}/><${Pan} c><h2>${g.nt ? c.boss ? "這場怎麼打" : "看看你在哪隊" : "各打各的"}</h2><p>地圖是<b>${GMAPS[g.map].n}</b>，${GMAPS[g.map].s}。</p>${g.nt > 0 && html`<div class="gmd mt">${MODES.map((m, i) => html`<button aria-pressed=${g.md === i} disabled=${!c.boss} onClick=${() => { sfx("tap"); c.act("md", i); }}><b>${m.n}</b><span>${m.d}</span></button>`)}</div><div class=${"tms mt gt" + g.nt}>${Array.from({ length: g.nt }, (_, i) => html`<div class=${"t" + i}><b>${tn(i)}</b>${L.filter(p => g.tms[p] === i).map(p => html`<span class=${p === me ? "mine" : ""}>${c.nm(p)}</span>`)}${!L.some(p => g.tms[p] === i) && html`<span style="opacity:.65">電腦上場</span>`}${!g.fix && g.tms[me] !== i && !c.sess.screen && html`<button onClick=${() => { sfx("tick"); c.act("team", i); }}>換來這隊</button>`}</div>`)}</div>${!c.S.only && html`<p style="font-size:14px;margin-top:8px">人數不一樣，電腦會補到一樣多。電腦不用喝。</p>`}`}${c.boss ? html`<button class="b mt" onClick=${() => { sfx("ok"); c.act("go"); }}>開打</button>${g.nt > 0 && !g.fix && c.ids.length > 2 && html`<button class="b pap sm mt" onClick=${() => { sfx("shake"); c.act("mix"); }}>重新打散</button>`}` : html`<${Dots}>等桌長開打<//>`}<//>`;
    if (g.ph === "end") { const o = [...new Set(g.tab.map(x => x.tm))]; return html`<${Gap}/><${Pan}>${g.nt ? html`<div class="c" role="status"><h2>${g.lose.length ? `${tn(g.tms[g.lose[0]])}喝${g.lose.some(i => g.tms[i] !== g.tms[g.lose[0]]) ? "，同分一起喝" : "一口"}` : verdict(c, "平分秋色，沒人喝")}</h2><div class="gsc">${g.sc.map((v, i) => html`<span class=${"t" + i}>${tn(i)}<b>${v}</b></span>`)}</div></div>` : html`<${Res} c=${c} h=${g.lose.length || o.length < 2 ? null : "平分秋色，沒人喝"} p="放倒最少的喝。"/>`}<${Awards} c=${c} kind="gun" v=${r => `${r.k} 倒`}/><${Next} c=${c} t="再打一場"/><//>`; }
    return html`<${Arcade} c=${c} kind="gun" key=${g.seed}/>`;
  },
  sumo(c) { const { g } = c; return g.ph === "end" ? html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : "平分秋色，沒人喝"} p=${g.A ? "" : "分數最低的喝，同分比撞下幾個。"}/><${Awards} c=${c} kind="sumo" v=${r => `${r.pt} 分`}/><${Next} c=${c} t="再撞一場"/><//>` : html`<${Arcade} c=${c} kind="sumo" key=${g.seed}/>`; },
  floor(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Arcade} c=${c} kind="floor" key=${g.seed}/>`;
    return html`<${Gap}/><${Pan}><${Res} c=${c} p=${g.A ? "" : "最早出局的喝。"}/><${Awards} c=${c} kind="floor" v=${r => `${r.n} 分`}/><${Next} c=${c} t="再踩一盤"/><//>`;
  },
  dodge(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Arcade} c=${c} kind="dodge" key=${g.seed}/>`;
    const p = !g.tab.length ? "上場的人都斷線了，這局不算。" : g.A ? `${teamName(c.S, 0)} ${g.sc[0]} 比 ${g.sc[1]} ${teamName(c.S, 1)}` : "最早出局的喝。";
    return html`<${Gap}/><${Pan}><${Res} c=${c} p=${p}/><${Awards} c=${c} kind="dodge" v=${(r, i) => g.A ? `${r.k} 分` : r.hp ? "活到最後" : `第 ${i + 1}`}/><${Next} c=${c} t="再丟一場"/><//>`;
  },
  race2(c) {
    const { g } = c;
    if (g.ph !== "end") return html`<${Arcade} c=${c} kind="race2" key=${g.seed}/>`;
    return html`<${Gap}/><${Pan}><${Res} c=${c} p=${g.A ? "比平均名次積分" : g.lose.length ? "最後到的喝。" : ""}/><${Awards} c=${c} kind="race2" v=${r => g.A ? r.n + " 分" : r.time ? r.time.toFixed(2) + " 秒" : "未到站"}/><${Next} c=${c} t="再跑兩圈"/><//>`;
  },
  tag(c) { const { g } = c; return g.ph === "end" ? html`<${Gap}/><${Pan}><${Res} c=${c} p=${!g.tab.length ? "上場的人都斷線了，這局不算。" : g.A ? "" : "最早被炸出局的喝。"}/><${Awards} c=${c} kind="tag" v=${r => g.tab.indexOf(r) ? `第 ${g.tab.indexOf(r) + 1}` : "活到最後"}/><${Next} c=${c} t="再點一串"/><//>` : html`<${Arcade} c=${c} kind="tag" key=${g.seed}/>`; },
  seat(c) { const { g } = c; return g.ph === "end" ? html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length || !g.tab.length ? null : "同時沒位子，沒人喝"} p=${!g.tab.length ? "上場的人都斷線了，這局不算。" : g.A ? "" : "最早沒位子坐的喝。"}/><${Awards} c=${c} kind="seat" v=${r => r.rd === 99 ? "坐到最後" : `第 ${r.rd} 輪`}/><${Next} c=${c} t="再搶一次"/><//>` : html`<${Arcade} c=${c} kind="seat" key=${g.seed}/>`; },
  snake(c) { const { g } = c; return g.ph === "end" ? html`<${Gap}/><${Pan}><${Res} c=${c} h=${null} p=${g.tab[0] ? `${c.nm(g.tab[0].id)} 撐到最後，酒蟲王。` : "上場的人都斷線了，這局不算。"} /><${Awards} c=${c} kind="snake" v=${r => `第${K[g.tab.indexOf(r)] || g.tab.indexOf(r) + 1}`}/><${Next} c=${c} t="再鑽一鍋"/><//>` : html`<${Arcade} c=${c} kind="snake" key=${g.seed}/>`; },
  haunt(c) { const { g } = c; if (g.ph !== "end") return html`<${Haunt} c=${c} key=${g.seed}/>`; const T = !!g.A, top = c.names(g.win || []); return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : "一起逃出來了，沒人喝"} p=${T ? "" : g.how === "all" ? "整間旅社只剩下鬼。" : g.out.length ? `${c.names(g.out)} 衝出大門。${g.how === "ghost" ? "還在當鬼的喝。" : "跑在最後面的喝。"}` : g.how === "ghost" ? "天亮了，還在當鬼的喝。" : "天亮了，跑在最後面的喝。"}/><${Awards} c=${c} kind="haunt" rows=${g.tab} v=${r => `${r.dead ? "變成鬼" : r.n >= 13 ? "逃出去" : `第 ${r.n} 格`}，對 ${r.ok || 0} 題`}/><${Next} c=${c} t="再住一晚"/><//>`; },
  shout(c) { const { g } = c; if (g.ph !== "end") return html`<${Arcade} c=${c} kind="shout" key=${g.seed}/>`; const T = !!g.A, rows = g.order.map(id => ({ id, n: g.tab?.[id]?.[0] || 0, l: g.tab?.[id]?.[1] || 0 })).sort((a, b) => a.l - b.l || b.n - a.n); return html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.void ? "大家都斷線了，這局不算" : g.lose.length ? null : T ? "兩間廚房一樣快，碰個杯" : "零失誤打烊，沒人喝"} p=${g.void ? "" : T ? `${teamName(c.S, 0)} ${g.sc[0]} 道，${teamName(c.S, 1)} ${g.sc[1]} 道` : g.win < 0 ? `出了 ${g.sc[0]} 道，漏了 ${g.miss[0]} 張單，客人翻桌了` : `準時打烊，出了 ${g.sc[0]} 道${g.hi ? g.sc[0] > g.hi ? "，破本桌紀錄！" : `，本桌紀錄 ${g.hi} 道` : ""}`}/>${!g.void && html`<${Awards} c=${c} kind="shout" rows=${rows} v=${r => `${r.n} 道${r.l ? `，漏 ${r.l}` : ""}`}/>`}<${Next} c=${c} t="再開一餐"/><//>`; },
  tug(c) { const { g, me } = c; return g.ph === "end" ? html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : "拉成平手，碰個杯"}/><${Awards} c=${c} kind="tug" rows=${[...g.A, ...g.B].map(id => ({ id, n: g.taps[id] || 0 })).sort((a, b) => b.n - a.n)} v=${r => `${r.n} 分力`}/><${Next} c=${c} t="再拉一次"/><//>` : html`<${Arcade} c=${c} kind="tug" key=${g.seed}/>`; },
};
for (const k of ["rush", "run", "roach", "catch", "stack", "bang", "tray", "order"]) VIEW[k] = c => { const { g, me } = c; return g.ph === "end" ? html`<${Gap}/><${Pan}><${Res} c=${c} h=${g.lose.length ? null : g.top[0]?.[1] ? "大家一樣厲害，沒人喝" : "全部零分，沒人喝"} p=${g.lose.length ? `${GAMES[k].why}的喝。` : ""}/><${Awards} c=${c} kind=${k} rows=${g.top.map(([id, n]) => ({ id, n }))} v=${r => GAMES[k].fmt?.(r.n) ?? `${r.n} ${GAMES[k].unit}`}/><${Next} c=${c}/><//>` : k !== "rush" && !g.ids.includes(me) ? html`<${Watch} c=${c}/>` : html`<${Arcade} c=${c} kind=${k} key=${(c.local ? me : "x") + g.seed}/>`; };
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
  const ctx = () => cv.current?.getContext("2d"), last = () => { const x = ctx(), L = st.current.ink; if (x) paint(x, cv.current.width / 1000, L.map(arr), { from: L.length - 1 }); }, all = () => { const x = ctx(); if (!x) return; x.fillStyle = "#fffdf6"; x.fillRect(0, 0, cv.current.width, cv.current.height); if (!hid) paint(x, cv.current.width / 1000, st.current.ink.map(arr)); };
  const wipe = m => { const I = st.current; if (m === "clear") I.ink = []; else { const k = I.ink.at(-1)?.k; I.ink = I.ink.filter(s => s.k !== k); } all(); num(); };
  useEffect(() => { const fit = () => { const el = cv.current, b = el.parentNode, s = Math.floor(Math.min(b.clientWidth, b.clientHeight)); if (s < 40) return; el.style.width = el.style.height = s + "px"; b.style.setProperty("--s", s + "px"); el.width = el.height = Math.round(s * Math.min(2, devicePixelRatio || 1)); all(); }, o = new ResizeObserver(fit); o.observe(cv.current.parentNode); fit(); const off = c.sess.on("ink", m => { if (m.all) { st.current.ink = [...m.all]; all(); num(); } else if (m.c) wipe(m.c); else { st.current.ink.push(m); m.w ? last() : all(); } }); return () => { o.disconnect(); off(); }; }, []);
  useEffect(() => {
    if (!my) return; const el = cv.current; let buf = null, at = null, hd = null, id = null; const pt = e => { const b = el.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 1000, (e.clientY - b.top) / b.height * 1000].map(v => Math.max(0, Math.min(1000, Math.round(v)))); };
    const put = p => { const s = { k: st.current.k, h: hd[0], w: hd[1], p }; st.current.ink.push(s); c.sess.send({ t: "ink", ...s }); }, flush = () => { if (!buf || buf.length < 2) return; put(buf); buf = [...at]; }, tm = setInterval(() => buf && buf.length > 3 && flush(), 90), line = p => one(el.getContext("2d"), el.width / 1000, [...hd, ...p]);
    const dn = e => { if (id !== null) return; e.preventDefault(); if (md === 2 && st.current.ink.length) { sfx("bad"); return; } st.current.k++; hd = pen.head(); at = pt(e); if (!hd[1]) { sfx("pour"); put(at); all(); num(); return; } id = e.pointerId; el.setPointerCapture(id); buf = [...at]; line(at); }, mv = e => { if (!buf || e.pointerId !== id) return; for (const q of moves(e)) { const p = pt(q); if (Math.hypot(p[0] - at[0], p[1] - at[1]) < 4) continue; line([...at, ...p]); buf.push(...p); at = p; } }, up = e => { if (e.pointerId !== id) return; flush(); buf = id = null; all(); num(); };
    const ev = { pointerdown: dn, pointermove: mv, pointerup: up, pointercancel: up }; for (const k in ev) el.addEventListener(k, ev[k]); return () => { clearInterval(tm); flush(); for (const k in ev) el.removeEventListener(k, ev[k]); };
  }, [my]);
  const tool = a => { sfx("tap"); const m = a ? "clear" : "undo"; wipe(m); c.sess.send({ t: "ink", c: m }); };
  return html`<div class="pad"><canvas ref=${cv} aria-label="畫布"/>${hid && html`<${Dark} n=${new Set(st.current.ink.map(s => s.k)).size}/>`}${one1 && html`<span class="nop dkn">${n ? "一筆畫完了，不滿意可以清空重來" : "手指放開就不能再畫"}</span>`}</div>${my && html`<div class="tray"><${Tools} pen=${pen} n=${n} back=${tool} md=${md}/></div>`}`;
}

// ── 3D 道具跟著局面走 ── first 表示剛進來，不補播動畫
export const SCENE = {
  liar(s, g, c, first) { s.set("cup"); const my = g.d[c.me]; if (s.P.k !== g.k + c.me) { s.P.k = g.k + c.me; s.P.open = 1; s.cupOpen(0); if (my) setTimeout(() => { s.cupDice(my); if (!first) s.cupShake(); }, 60); setTimeout(() => { if (s.P?.k === g.k + c.me) s.cupOpen(1); }, first ? 300 : 1250); } if (g.ph === "end") s.cupOpen(1); },
  bowl(s, g) { s.set("bowl"); const k = g.last ? g.last + g.v[g.last]?.join("") : ""; if (k && s.P.k !== k) { s.P.k = k; if (Array.isArray(g.v[g.last])) s.roll(g.v[g.last]); } if (!k && s.P.k) { s.P.k = ""; s.P.d?.forEach(d => d.visible = false); s.dirty = 2; } },
  gate(s, g) { s.set("cards"); s.flipCard(0, g.a); s.flipCard(2, g.b); g.ph === "flip" ? s.shootCard(g.c, g.out) : s.flipCard(1, g.c); },
  king(s, g, c, first) { s.set("king"); s.deckLeft(g.left ?? g.deck?.length ?? 52); if (g.c !== null) s.drawCard(g.c, first); },
  bottle(s, g, c, first) { s.set("bottle"); if (g.ph === "spin" && s.P.k !== g.r) { s.P.k = g.r; s.spinTo(g.t, g.turns); } else if (first && g.t) s.pointAt(g.t); },
  bomb(s, g, c, first) { if (g.ph === "set" && s.P?.gone) s.mode = ""; s.set("bomb"); s.bombLit(g.ph === "run"); if (g.ph === "end") { if (!s.P.gone) { s.P.gone = 1; if (!first) s.boom(); } } else s.bombTo(g.t); },
  mine(s, g, c, first) { if (s.P?.op && g.op.length < s.P.op.size) s.mode = ""; s.set("crate"); s.onPick = i => { const z = c.cur(); if (z.S.g?.t === z.me && z.S.g.ph === "play") z.act("cap", i); }; g.op.forEach(i => s.openCap(i, g.ph === "end" && i === g.bad, first)); },
  shrimp(s, g, c, first) { if (g.ph === "bet" && s.P?.ran) s.mode = ""; s.set("race"); s.onPick = i => { const z = c.cur(); if (z.S.g?.ph === "bet") { sfx("ok"); z.act("bet", i); } }; if (g.ph === "race") { s.P.ran = 1; s.race(g.tr); } if (g.ph === "end" && first) s.raceEnd(g.tr); },
};
export const SIPWAIT = { likely: OPEN + 500, never: OPEN + 500, minor: OPEN + 500, far: 3000, fib: 2600, splash: 650, race2: 650, floor: 650, dodge: 650, gun: 500, slide: 650, bowl: 1500, gate: 350, king: 900, bomb: 950, mine: 1500, shrimp: 500, liar: 500, brawl: 500, tag: 700, seat: 700, sumo: 500, snake: 600, tug: 500, shout: 500, gossip: 3200 };
