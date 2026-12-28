// 掛招牌：畫圖 → 取名 → 拼招牌 → 兩兩對決。招牌是夜市燈箱，輸的會熄燈、斷一條鏈子歪著掛
import { html, useState, useEffect, useRef } from "../vendor/preact.js";
import { LEN, NAMES, BOARDS, order, REVEAL } from "../shared/sign.js";
import { SHOPS, DOODLES } from "../shared/content.js";
import { T0, STEP } from "../shared/quip.js";
import { TAU, SIGN, rr, ell, lg, rg, rng } from "./fx.js";
import { watch, later } from "./type.js";
import { Keep } from "./keep.js";
import { paint } from "./ink.js";
import { Pan, Gap, Res, Next, useDraft } from "./play.js";
import { useLeft, Clk, Sketch } from "./word.js";
import { sfx, buzz } from "./audio.js";

// ── 畫一塊招牌，座標 800 × 500 ──
const LOOK = [
  { n: "黃底紅字", bg: ["#ffe45c", "#ffc81a"], ink: "#c4161a", edge: "#fff8e0", bar: "#c4161a" },
  { n: "紅底黃字", bg: ["#ba2119", "#a8120f"], ink: "#ffde4d", edge: "#5c0906", bar: "#ffd23a" },
  { n: "白底藍字", bg: ["#ffffff", "#f1ead6"], ink: "#1b4da6", edge: "#ffffff", bar: "#d5261c" },
  { n: "綠底白字", bg: ["#147347", "#0c5a37"], ink: "#fffdf0", edge: "#07301d", bar: "#ffd23a" },
  { n: "霓虹燈", bg: ["#231a45", "#100b22"], ink: "#ff7fb8", edge: "#3a0f2c", bar: "#4fe3f0", neon: 1 },
  { n: "老木匾", bg: ["#90562c", "#7a4522"], ink: "#fff0c8", edge: "#3a1c0c", bar: "#3a1c0c", wood: 1 },
];
export const BOARD_NAMES = LOOK.map(b => b.n);
// 被線圍住的地方補成奶油色，像整張剪下來的貼紙：從外面往裡灌水，灌不到的就是裡面
function inside(t) {
  const n = 200, c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true }); c.width = c.height = n; x.drawImage(t, 0, 0, n, n); const I = x.getImageData(0, 0, n, n), d = I.data, out = new Uint8Array(n * n), q = [0]; out[0] = 1;
  while (q.length) { const i = q.pop(), X = i % n; for (const j of [X && i - 1, X < n - 1 && i + 1, i - n, i + n]) if (j > 0 && j < n * n && !out[j] && d[j * 4 + 3] < 90) { out[j] = 1; q.push(j); } }
  for (let i = 0; i < n * n; i++) { d[i * 4] = 255; d[i * 4 + 1] = 250; d[i * 4 + 2] = 240; d[i * 4 + 3] = out[i] ? 0 : 255; } x.putImageData(I, 0, 0); return c;
}
// 一個圖案：只留有畫的地方放到最大，外面描一圈奶油色的邊，貼在什麼底色上都看得清楚
function sticker(d) {
  const S = 640, c = document.createElement("canvas"), x = c.getContext("2d"); c.width = c.height = S; let a = 1e4, b = 1e4, e = -1e4, f = -1e4;
  for (const s of d) if (s[0] !== 6 && s[1]) for (let i = 2; i < s.length; i += 2) { const w = s[1]; a = Math.min(a, s[i] - w); e = Math.max(e, s[i] + w); b = Math.min(b, s[i + 1] - w); f = Math.max(f, s[i + 1] + w); }
  if (e < a) { a = b = 0; e = f = 1000; } const w = Math.max(e - a, 120), h = Math.max(f - b, 120), k = Math.min((S - 60) / Math.max(w, h), 1.5); x.translate(S / 2, S / 2); x.scale(k, k); x.translate(-(a + e) / 2, -(b + f) / 2);
  paint(x, 1, d, { cut: 1 });
  const t = document.createElement("canvas"), y = t.getContext("2d"); t.width = t.height = S; for (let i = 0; i < 20; i++) y.drawImage(c, Math.cos(i / 20 * TAU) * 13, Math.sin(i / 20 * TAU) * 13); y.globalCompositeOperation = "source-in"; y.fillStyle = "#fffaf0"; y.fillRect(0, 0, S, S); y.globalCompositeOperation = "destination-over"; y.drawImage(inside(t), 0, 0, S, S); y.globalCompositeOperation = "source-over"; y.drawImage(c, 0, 0); return t;
}
// 店名怎麼斷行：全部斷法都試，字越大越好，斷在詞中間要扣分，標點不放行首
let SEG; const cuts = t => { try { SEG ||= new Intl.Segmenter("zh-Hant", { granularity: "word" }); } catch {} const s = new Set(); let n = 0; if (SEG) for (const w of SEG.segment(t)) { s.add(n); n += [...w.segment].length; } return s; };
const HEAD = "，。、？！」）)…：,.!?", TAIL = "「（(";
export function rows(x, t, W, H) {
  const L = [...t], n = L.length, at = cuts(t); x.font = `400 100px ${SIGN}`; const w = L.map(c => x.measureText(c).width), sum = [0]; w.forEach((v, i) => sum.push(sum[i] + v)); let best = { v: 0, z: 90, R: [t] };
  const go = (B, from) => { const p = [0, ...B, n], m = Math.max(...B.map((_, i) => sum[p[i + 1]] - sum[p[i]]), sum[n] - sum[p.at(-2)]), z = Math.min(W / m * 100, H / (B.length + 1) / 1.16, 176); let v = z; for (const b of B) v *= HEAD.includes(L[b]) || TAIL.includes(L[b - 1]) ? .3 : TAIL.includes(L[b]) || HEAD.includes(L[b - 1]) ? 1.3 : L.lastIndexOf("（", b) > L.lastIndexOf("）", b) ? .6 : at.has(b) || !at.size ? 1 : .7; if (n > 3 && p.some((q, i) => i && q - p[i - 1] === 1)) v *= .8; if (v > best.v * 1.01) best = { v, z, R: p.slice(1).map((q, i) => L.slice(p[i], q).join("")) }; if (B.length < 3) for (let b = from; b < n; b++) go([...B, b], b + 1); };
  go([], 1); return best;
}
export function drawSign(x, s, on = 1) {
  const b = LOOK[s.k] || LOOK[0], left = s.k % 2 === 0;
  // 鐵框和一圈燈泡
  rr(x, 6, 6, 788, 488, 30); x.fillStyle = lg(x, 0, 6, 0, 494, "#7d8590", "#4a515b", "#2c3138"); x.fill(); x.lineWidth = 5; x.strokeStyle = "#1a1410"; x.stroke();
  const n = 17, m = 10, B = []; for (let i = 0; i <= n; i++) { const X = 26 + 748 * i / n; B.push([X, 25], [X, 475]); } for (let i = 1; i < m; i++) { const Y = 25 + 450 * i / m; B.push([26, Y], [774, Y]); }
  B.forEach(([X, Y], i) => { if (on) { x.fillStyle = rg(x, X, Y, 0, 22, "rgba(255,224,130,.75)", "rgba(255,200,80,0)"); x.fillRect(X - 22, Y - 22, 44, 44); } ell(x, X, Y, 7.5, 7.5); x.fillStyle = on ? i % 2 ? "#fff6cf" : "#ffd257" : "#8a8475"; x.fill(); x.lineWidth = 2; x.strokeStyle = "#5a4420"; x.stroke(); });
  // 燈箱
  x.save(); rr(x, 44, 43, 712, 414, 14); x.fillStyle = lg(x, 0, 43, 0, 457, ...b.bg); x.fill(); x.clip();
  if (b.wood) { const r = rng(7); for (let i = 0; i < 5; i++) { const Y = 43 + i * 83; x.fillStyle = `rgba(40,16,4,${.06 + r() * .1})`; x.fillRect(44, Y, 712, 83); x.fillStyle = "rgba(30,12,2,.55)"; x.fillRect(44, Y - 2, 712, 4); x.strokeStyle = "rgba(50,20,6,.28)"; x.lineWidth = 2.5; for (let j = 0; j < 4; j++) { const y = Y + 12 + r() * 60; x.beginPath(); x.moveTo(44, y); x.bezierCurveTo(260, y - 12 + r() * 24, 520, y - 12 + r() * 24, 756, y - 6 + r() * 12); x.stroke(); } } }
  else { x.fillStyle = rg(x, 400, 230, 20, 430, b.neon ? "rgba(120,90,220,.35)" : "rgba(255,255,255,.42)", "rgba(255,255,255,0)"); x.fillRect(44, 43, 712, 414); }
  x.restore();
  if (b.neon) { x.save(); x.shadowColor = b.bar; x.shadowBlur = 22; rr(x, 62, 61, 676, 378, 16); x.lineWidth = 7; x.strokeStyle = b.bar; x.stroke(); x.lineWidth = 2.5; x.strokeStyle = "#e9feff"; x.stroke(); x.restore(); }
  else { rr(x, 60, 59, 680, 382, 10); x.lineWidth = b.wood ? 9 : 7; x.strokeStyle = b.bar; x.stroke(); if (s.k === 2) { rr(x, 74, 73, 652, 354, 6); x.lineWidth = 4; x.strokeStyle = b.ink; x.stroke(); } }
  // 圖和字
  const pw = 318, px = left ? 84 : 716 - pw, tx = left ? 84 + pw + 14 : 84, tw = 716 - 84 - pw - 14;
  x.drawImage(s.pic ||= sticker(s.d || []), px, 250 - pw / 2, pw, pw);
  const { z, R } = rows(x, s.t, tw, 344); x.font = `400 ${z}px ${SIGN}`; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round";
  R.forEach((t, i) => { const X = tx + tw / 2, Y = 252 + (i - (R.length - 1) / 2) * z * 1.14; if (b.neon) { x.save(); x.shadowColor = "#ff3f9a"; x.shadowBlur = 26; x.lineWidth = z * .075; x.strokeStyle = b.ink; x.strokeText(t, X, Y); x.restore(); x.lineWidth = z * .03; x.strokeStyle = b.ink; x.strokeText(t, X, Y); x.fillStyle = "#fff0f7"; } else { x.lineWidth = z * .15; x.strokeStyle = b.edge; x.strokeText(t, X, Y + z * .03); x.fillStyle = b.ink; } x.fillText(t, X, Y); });
  if (!on) { rr(x, 6, 6, 788, 488, 30); x.fillStyle = "rgba(10,6,14,.62)"; x.fill(); }
}
const ALT = s => `招牌：${s.t}`;
export function Sign({ s, on = 1, w = 960 }) {
  const cv = useRef(), pic = useRef({});
  useEffect(() => { const el = cv.current, k = s.t + s.d?.length + (s.d?.[0]?.length || 0), go = () => { el.width = w; el.height = w * .625; el.late = null; const x = watch(el.getContext("2d"), el); x.scale(w / 800, w / 800); const o = { ...s, pic: pic.current.k === k ? pic.current.c : undefined }; drawSign(x, o, on); pic.current = { k, c: o.pic }; }; go(); return later(el, go); }, [s.t, s.k, s.d, on, w]);
  return html`<canvas ref=${cv} class="sgn" role="img" aria-label=${ALT(s)}/>`;
}
function Ink({ d, n = 240 }) { const cv = useRef(); useEffect(() => { const el = cv.current; el.width = el.height = n; el.getContext("2d").drawImage(sticker(d), 0, 0, n, n); }, [d.length, d[0]?.length]); return html`<canvas ref=${cv}/>`; }

const Who = ({ c }) => html`<ul class="qrd">${c.g.ids.map(i => html`<li key=${i} class=${i in c.g.v ? "ok" : ""}><img src=${c.pic(c.P(i)?.av)} alt=""/><span>${c.raw(i)}</span></li>`)}</ul>`;
const Hold = ({ c, t, h, children }) => { const n = useLeft(c), need = c.g.need || [], left = need.filter(i => !(i in c.g.v)); return html`<div class="qw"><div class="qtop"><b>${t}</b>${c.g.endAt > 0 && html`<${Clk} n=${n}/>`}</div>${h && html`<h2>${h}</h2>`}<div class="sgq">${children}</div><div class="qft"><${Who} c=${c}/><p>${left.length ? `還在等 ${left.length > 3 ? `${left.length} 個人` : c.names(left)}` : "全部到齊"}</p>${c.boss && !c.sess.screen && left.length > 0 && left.length < need.length && n > 10 && html`<button class="b pap sm" onClick=${() => { sfx("tap"); c.act("hurry"); }}>再等十秒就好</button>`}</div></div>`; };

// 大螢幕等人的時候，老闆先掛幾塊示範
const Demo = () => { const [s, set] = useState(null); useEffect(() => { const f = () => set(o => ({ d: DOODLES[Math.random() * DOODLES.length | 0], t: SHOPS[Math.random() * SHOPS.length | 0], k: ((o?.k ?? 2) + 1) % BOARDS })), h = setInterval(f, 3200); f(); return () => clearInterval(h); }, []); return s && html`<div class="sgy" key=${s.t}><${Sign} s=${s}/></div>`; };
const Mine = ({ g }) => g.ph === "draw" ? g.my && html`<div class="sgy o"><${Ink} d=${g.my} n=${520}/></div>` : g.ph === "write" ? html`<ul class="sgl">${(g.mine || []).map(q => html`<li key=${q}>${q}</li>`)}</ul>` : g.my && html`<div class="sgy"><${Sign} s=${g.my}/></div>`;

const Idea = ({ L = [] }) => { const [i, set] = useState(0); return L.length > 0 && html`<p class="sgi"><span>想不到？畫<b>${L[i % L.length]}</b></span><button class="lk" onClick=${() => { sfx("tick"); set(i + 1); }}>換一個</button></p>`; };

function Names({ c }) {
  const { g } = c, L = g.mine || [], [t, set] = useDraft(c), busy = useRef(0), box = useRef(), r = useRef(null);
  const add = () => { const v = t.trim(); if (!v || busy.current > Date.now()) return; busy.current = Date.now() + 250; sfx("ok"); buzz(10); c.act("text", v); set(""); box.current?.focus({ preventScroll: true }); }, n = useLeft(c, add);
  const tip = () => { sfx("tick"); let v; do v = SHOPS[Math.random() * SHOPS.length | 0]; while (v === r.current || L.includes(v)); r.current = v; set(v); };
  return html`<div class="qw sgw"><div class="qtop"><b>第 ${Math.min(NAMES, L.length + 1)} 個，最多 ${NAMES} 個</b><${Clk} n=${n}/></div><h2>幫怪店取個名字</h2><p class="qtip">不知道會配到誰的圖，越怪越好。</p>
    <div class="qin"><input ref=${box} class="in" maxlength=${LEN} value=${t} placeholder="例：睡到自然醒早餐" aria-label="店名" autocomplete="off" enterkeyhint="done" onInput=${e => set(e.target.value)} onKeyDown=${e => e.key === "Enter" && !e.isComposing && add()}/><small>${[...t].length} / ${LEN}</small></div>
    <div class="row"><button class="b pap" onClick=${tip}>給我靈感</button><button class="b" disabled=${!t.trim()} onClick=${add}>就叫這個</button></div>
    <ul class="sgl">${L.map(q => html`<li key=${q}>${q}</li>`)}</ul>${L.length > 0 && html`<button class="b pap sm" onClick=${() => { sfx("ok"); c.act("done"); }}>寫 ${L.length} 個就好</button>`}</div>`;
}

function Make({ c }) {
  const { g } = c, o = g.opt, [d, setD] = useState(0), [t, setT] = useState(0), [k, setK] = useState(() => Math.random() * BOARDS | 0), sent = useRef(false), put = f => { sfx("card"); f(); };
  const go = () => { if (sent.current) return; sent.current = true; sfx("slam"); buzz([20, 30, 40]); c.act("hang", [d, t, k]); }, n = useLeft(c, go);
  return html`<div class="sgm"><div class="qtop"><b>拼一塊最好笑的招牌</b><${Clk} n=${n}/></div><div class="sgp"><${Sign} s=${{ d: o.d[d], t: o.t[t], k }}/></div>
    <div class="sgo"><div class="sgx" role="group" aria-label="選一張圖">${o.d.map((q, i) => html`<button key=${i} aria-label=${"第 " + (i + 1) + " 張圖"} aria-pressed=${d === i} onClick=${() => put(() => setD(i))}><${Ink} d=${q}/></button>`)}</div>
    <div class="sgt" role="group" aria-label="選一個店名">${o.t.map((q, i) => html`<button key=${i} aria-pressed=${t === i} onClick=${() => put(() => setT(i))}>${q}</button>`)}</div>
    <div class="sgk" role="group" aria-label="選底板">${LOOK.map((b, i) => html`<button key=${i} aria-label=${b.n} aria-pressed=${k === i} style=${`--a:${b.bg[0]};--b:${b.ink}`} onClick=${() => put(() => setK(i))}>字</button>`)}</div>
    <button class="b" onClick=${go}>掛上去</button></div></div>`;
}

// 看過的招牌留在自己手機上，最後才拼得出整條街
let seen = { k: "", m: {} };
const akey = c => c.sess.code + c.g.ids.join();
const Faces = ({ c, ids, m }) => html`${ids.slice(0, m).map(p => p === "fans" ? html`<b class="qfan" key=${p}>觀眾</b>` : html`<img key=${p} src=${c.pic(c.P(p)?.av)} alt=${c.raw(p)}/>`)}${ids.length > m && html`<small>+${ids.length - m}</small>`}`;
const nm = (c, p) => p ? c.nm(p) : "老闆";
const By = ({ c, by }) => html`<p class="sgb"><span>圖 <b>${nm(c, by[1])}</b></span><span>字 <b>${nm(c, by[2])}</b></span><span>掛 <b>${nm(c, by[0])}</b></span></p>`;
function Duel({ c }) {
  const { g, me } = c, vote = g.ph === "vote", tv = c.sess.screen, S = g.two, own = g.own, fv = c.sess.fan && c.sess.my?.vt?.[0] === g.r ? c.sess.my.vt[1] : undefined, sel = c.sess.fan ? fv : g.v[me], can = vote && (c.sess.fan || !tv && own < 0 && !(me in g.v)), n = useLeft(c), need = g.need || [], got = need.filter(i => i in g.v).length, sv = g.sv || {};
  const [k, setK] = useState(0), O = vote ? [] : order(sv, 2), end = !vote && k > O.length, cnt = i => O.slice(0, k).filter(p => sv[p] === i), at = useRef([0, 0]);
  if (vote && at.current.no !== g.no) { at.current = [0, 1].map(i => i === g.top && g.no > 1 ? at.current[i] : g.no); at.current.no = g.no; }
  if (!vote) { const a = akey(c); if (seen.k !== a) seen = { k: a, m: {} }; S.forEach(s => { seen.m[s.by[0]] = s.d; }); }
  // 開票照伺服器的時間走，每支手機、電視同時翻
  useEffect(() => { if (vote) { sfx("card"); const h = setTimeout(() => sfx("slam"), 420); return () => clearTimeout(h); } let winTimer, p = -1; const f = () => { const u = c.sess.now() - g.since, v = u > REVEAL(O.length) ? O.length + 1 : Math.max(0, Math.min(O.length, Math.floor((u - T0) / STEP) + 1)); if (v === p) return; const late = p < 0 && v > 2; p = v; setK(v); if (late) return; if (v > O.length) { sfx("glass"); winTimer = setTimeout(() => sfx("win"), 260); if (own === g.w) buzz([30, 30, 60]); } else if (v) sfx("clink"); }, h = setInterval(f, 50); f(); return () => { clearInterval(h); clearTimeout(winTimer); }; }, [g.r]);
  const pick = i => { if (!can) return; sfx("tap"); buzz(12); c.act("vote", i); }, pr = useRef(); pr.current = pick;
  useEffect(() => { const f = e => { if (!e.metaKey && !e.ctrlKey && (e.key === "1" || e.key === "2")) pr.current(e.key - 1); }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  const foot = vote ? c.sess.fan ? fv === undefined ? "點一下投票，觀眾席合起來算一票" : "投好了，多數決算觀眾席一票" : tv ? `${got} / ${need.length} 人投了` : own >= 0 ? "你掛的在台上，忍住不要笑" : me in g.v ? `投好了，${got} / ${need.length} 人投了` : "想走進哪一家？點一下投票" : !end ? "開票中" : !O.length ? "沒有人投票，台上的留下" : g.tie ? `平手，先被投的「${S[g.w].t}」留下` : `「${S[g.w].t}」留在台上`;
  return html`<div class="sgd"><div class="qtop"><b>第 ${g.no} 戰，共 ${g.all} 戰</b>${vote && html`<${Clk} n=${n}/>`}</div><div class="sgs">${S.map((s, i) => { const w = end && g.w === i, l = end && !w, v = cnt(i); return html`<div key=${i + "." + at.current[i]} class=${"sgc" + (w ? " win" : l ? " out" : "")} style=${`--i:${i}`}><div class="sgf"><button disabled=${!can} aria-pressed=${vote && sel === i} aria-label=${"投給" + s.t} onClick=${() => pick(i)}><${Sign} s=${s} on=${l ? 0 : 1} w=${tv ? 1280 : 960}/>${vote && sel === i && html`<em>你投的</em>`}${vote && own === i && html`<em>你掛的</em>`}${i === g.top && g.no > 1 && vote && html`<em class="r">${g.run} 連勝</em>`}</button></div>
      <div class="sgu">${!vote && html`<div class="qvt"><strong>${k ? Math.round(v.length / O.length * 100) || 0 : 0}<small>%</small></strong><span><${Faces} c=${c} ids=${v} m=${tv && !c.sess.fan ? 9 : 6}/></span></div>`}${end && html`<${By} c=${c} by=${s.by}/>`}</div></div>`; })}</div><p class=${"qfo" + (end ? " e" : "")} role="status" key=${g.r + !!end}>${foot}</p></div>`;
}

export function SignGame({ c }) {
  const { g, me } = c, see = c.sess.screen || !g.ids.includes(me), did = me in g.v, T = { draw: "大家正在畫圖案", write: "大家正在取店名", make: "大家正在拼招牌" }[g.ph];
  if (!T) return html`<div class=${"arc qd sg" + (c.sess.screen && !c.sess.fan ? " big" : "")}><${Duel} c=${c} key="duel"/></div>`;
  if (!see && !did && g.ph === "draw") return html`<div class="arc qd sg"><${Sketch} key=${g.r} c=${c} p="第一步，畫一個圖案" see="等一下會變成招牌" btn="畫好了" cap=${1700} tip=${html`<${Idea} L=${g.idea}/>`}/></div>`;
  return html`<div class=${"arc qd sg" + (c.sess.screen && !c.sess.fan ? " big" : "")}>${see || did ? html`<${Hold} key=${g.r} c=${c} t=${see ? T : { draw: "畫好了", write: "寫好了", make: "掛好了" }[g.ph]} h=${see ? c.sess.screen ? { draw: "畫圖、取名、拼招牌，看哪一塊最好笑", write: "店名越怪越好", make: "別人的圖，配別人的字" }[g.ph] : "這局已經開始，等一下你可以投票" : { draw: "接下來幫怪店取名字", write: "接下來把圖和字拼起來", make: "接下來兩兩對決，全桌投票" }[g.ph]}>${see ? html`<${Demo}/>` : html`<${Mine} g=${g}/>`}<//>` : g.ph === "write" ? html`<${Names} c=${c} key=${g.r}/>` : html`<${Make} c=${c} key=${g.r}/>`}</div>`;
}
// 結算：冠軍招牌、三個功臣、整條街
export function SignEnd({ c }) {
  const { g } = c, m = seen.k === akey(c) ? seen.m : {}, L = g.L.map(s => ({ ...s, d: s.d || m[s.id] })), [a, ...rest] = L;
  return html`<${Gap}/><${Pan}><div class="sge"><${Sign} s=${a}/></div><${Res} c=${c} h=${g.lose.length ? null : "每一塊都有人要，沒人喝"} p=${g.lose.length ? "招牌最沒人要的喝。" : ""}/><div class="sgh"><small>今晚的冠軍招牌${g.won > 1 ? `，贏了 ${g.won} 場` : ""}</small><${By} c=${c} by=${a.by}/></div>
    <ul class="sgz">${rest.map(s => html`<li key=${s.id} class=${g.lose.includes(s.id) ? "hi" : ""}>${s.d ? html`<${Sign} s=${s} w=${480}/>` : html`<strong>${s.t}</strong>`}<${By} c=${c} by=${s.by}/></li>`)}</ul><${Next} c=${c} t="再開一條街"/><${Keep} c=${c} o=${() => ({ t: "掛招牌", s: "今晚開的店", L: L.filter(s => s.d).slice(0, 6).map((s, i) => ({ who: `${i ? "" : "冠軍　"}圖 ${nm2(c, s.by[1])}　字 ${nm2(c, s.by[2])}　掛 ${nm2(c, s.by[0])}`, hot: !i, h: 600, x: s.t, fn: x => { x.scale(1.2, 1.2); drawSign(x, { ...s }); } })) })}/><//>`;
}
const nm2 = (c, p) => p ? c.raw(p) : "老闆";
