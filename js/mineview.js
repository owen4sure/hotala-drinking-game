// 地雷啤酒：開瓶、偷聽、請客
import { html, useState, useEffect, useRef } from "../vendor/preact.js";
import { Cheer, Moment, Pan, Gap, Next, SIPS, Dots, People } from "./play.js";
import { useLeft } from "./word.js";
import { sfx, buzz } from "./audio.js";

// 直接點桌上的酒瓶也可以，跟下面的格子走同一條路
export const tap = { on: null };
const NO = i => `${i + 1} 號`;
// 剛剛發生什麼事，一句話講完
function news(c, g) {
  const l = g.last; if (!l) return ""; const n = c.nm, k = l[0];
  if (k === "ear") return `${n(l[1])}偷聽了 ${NO(l[2])}`;
  if (k === "cap") return l[3] ? `${n(l[1])}開到地雷！` : `${NO(l[2])}沒事`;
  if (k === "pass") return `${n(l[1])}見好就收`;
  if (k === "give") return `${n(l[1])}請${n(l[2])}喝一口`;
  if (k === "reply") return l[4] === 0 ? `${n(l[3])}不敢開 ${NO(l[2])}，喝一口` : l[4] === 2 ? `${n(l[3])}開到地雷！` : `${n(l[3])}開了沒事，${n(l[1])}自己喝`;
  return "";
}
// 收攤後公布：誰早就知道還叫別人開
function Truth({ c, g }) {
  const bad = [].concat(g.bad), heard = {}, L = [];
  for (const l of g.log || []) { if (l[0] === "ear") heard[l[1] + ":" + l[2]] = 1; if (l[0] === "treat") { const [, by, b, to, yes] = l, k = heard[by + ":" + b], m = bad.includes(b); L.push([k && m ? 0 : k ? 1 : 2, `${c.nm(by)}叫${c.nm(to)}開 ${NO(b)}：`, k ? m ? "早就聽到是地雷" : "明知道沒事，故意嚇他" : `自己也沒聽過，結果${m ? "是地雷" : "沒事"}`, yes ? m ? "上當" : "有膽" : m ? "躲過" : "被嚇到"]); } }
  L.sort((a, b) => a[0] - b[0]); if (!L.length) return null;
  return html`<div class="mnt"><p>真相</p>${L.slice(0, 4).map((l, i) => html`<div key=${i} class=${"k" + l[0]}><span>${l[1]}<b>${l[2]}</b></span><i>${l[3]}</i></div>`)}</div>`;
}
const Left = ({ c, g }) => { const t = useLeft(c); return g.endAt ? html`<p class="mnl">${t} 秒後算「不敢」</p>` : null; };
export function mine(c) {
  const { g, me } = c, my = me === g.t && !c.sess.screen, [md, set] = useState("cap"), [bt, pick] = useState(null), [peek, setPeek] = useState(false);
  const left = (o, i = me) => o?.[i] ?? g.q, ears = left(g.e), tr = left(g.t2), own = g.mine || {}, hot = g.last?.[0] === "ear" && g.last[1] === me ? g.last[2] : null;
  // 每次換人或進下一步，都回到「自己開」
  useEffect(() => { pick(null); set("cap"); setPeek(false); if (my && !g.run) buzz(g.ph === "dare" ? [50, 40, 50] : 30); }, [g.t, g.ph]);
  const rest = useRef(0); useEffect(() => { if (hot !== null) { set("cap"); rest.current = performance.now(); } }, [g.r]);
  const go = i => { if (!my || g.ph !== "play" || g.op.includes(i)) return; if (md === "ear") { if (!g.run && ears > 0 && !(g.ear[me] || []).includes(i)) c.act("ear", i); } else if (md === "treat") { sfx("tap"); pick(i); } else if (performance.now() - rest.current > 900) c.act("cap", i); };
  useEffect(() => { tap.on = go; return () => { tap.on = null; }; });
  if (g.ph === "end") { const who = g.lose?.[0], tie = g.lose?.length > 1; return html`<${Gap}/><${Pan} c><h2>${tie ? `${g.lose?.length > 4 ? g.lose.length+" 人" : c.names(g.lose)}${c.duo.length === 2 ? "平手" : "並列喝最多"}` : who ? `${c.nm(who)}喝最多` : "收攤了"}</h2>${g.lose?.length > 4 && html`<p class="feltNames">${c.names(g.lose)}</p>`}<p>${tie ? `這箱各喝${SIPS(g.sc[who])}。` : who ? `這箱喝了 ${g.sc[who]} 口。` : "這箱沒人喝。"}地雷在 ${[].concat(g.bad).map(i => i + 1).sort((a, b) => a - b).join("、")} 號</p><${Moment} c=${c}/><${Truth} c=${c} g=${g}/><${Next} c=${c} t="再搬一箱"/><//>`; }
  if (!g.hit) return html`<${Gap}/><${Pan} c><h2>換一箱新的</h2>${my && html`<button class="b mt" onClick=${() => c.act("cap", 0)}>搬上桌</button>`}<//>`;
  const opened = {};
  for (const l of g.log || []) {
    if (l[0] === "cap") opened[l[2]] = l[1];
    if (l[0] === "treat" && l[4]) opened[l[2]] = l[3];
  }
  const grid = html`<div class="mng">${[...Array(12).keys()].map(i => { const op = g.op.includes(i), bm = g.hit.includes(i), E = Object.keys(g.ear).filter(p => g.ear[p].includes(i) && c.P(p)), k = !c.local && i in own ? own[i] ? " bad" : " good" : "", dis = !my || op || md === "ear" && (g.ear[me] || []).includes(i); return html`<button key=${i} class=${(op ? bm ? "op bm" : "op" : k) + (g.b === i || bt === i ? " on" : "")} disabled=${dis} aria-label=${`${NO(i)}${op ? bm ? "，地雷" : "，已經開了" : k ? own[i] ? "，你聽到有鬼" : "，你聽到沒事" : ""}`} onClick=${() => go(i)}><b>${i + 1}</b><i>${op ? bm ? "地雷" : "開了" : k ? own[i] ? "有鬼" : "沒事" : ""}</i>${op && c.P(opened[i]) && html`<span><img src=${c.pic(c.P(opened[i]).av)} alt=${c.nm(opened[i])+"開的"}/></span>`}${!op && E.length > 0 && html`<span>${E.slice(0, 3).map(p => html`<img key=${p} src=${c.pic(c.P(p).av)} alt=""/>`)}</span>`}</button>`; })}</div>`;
  if (g.ph === "give") return html`<${Gap}/><${Pan} c>${my ? html`<h2>連開三瓶都沒事</h2><p>指定一個人喝一口</p><${People} c=${c} ids=${c.duo.filter(i => i !== me)} on=${i => c.act("give", i)}/>` : html`<h2>${c.nm(g.t)}連開三瓶沒事</h2><${Dots}>正在挑人喝<//>`}<//>`;
  if (g.ph === "dare") { const his = (g.ear[g.by] || []).includes(g.b), I = c.local ? undefined : own[g.b]; return html`<${Gap}/><${Pan} c><p>${c.nm(g.by)}請客</p><h2>${my && !c.local ? `${NO(g.b)}，你敢開嗎？` : `${c.raw(g.t)}，${NO(g.b)}敢開嗎？`}</h2><p class=${his ? "mnh" : ""}>${his ? `${c.nm(g.by)}偷聽過這瓶` : `${c.nm(g.by)}沒聽過這瓶`}${my && I !== undefined ? I ? "，你也聽過：有鬼" : "，你也聽過：沒事" : ""}</p>${my ? html`<div class="mn2 advance"><button class="b red" onClick=${() => { sfx("cap"); c.act("yes"); }}>開！<small>沒事就${c.nm(g.by)}喝，地雷喝兩口</small></button><button class="b pap" onClick=${() => { sfx("bad"); c.act("no"); }}>不敢<small>喝一口</small></button></div>` : g.cheer ? html`<${Cheer} c=${c}/>` : html`<${Dots}>快問${c.nm(g.by)}聽到什麼<//>`}<${Left} c=${c} g=${g}/><//>`; }
  if (my && md === "treat" && bt !== null) return html`<${Gap}/><${Pan} c><h2>請誰開 ${NO(bt)}？</h2><p>安全你喝一口，對方拒絕或沒回就換他喝一口。</p><p>${c.local ? "叫他開，看他敢不敢" : bt in own ? own[bt] ? "你知道這瓶有鬼，裝得像一點" : "你知道這瓶沒事，嚇嚇他" : "你沒聽過這瓶，用膽子撐"}</p><${People} c=${c} ids=${c.duo.filter(i => i !== me)} on=${i => { c.act("treat", [bt, i]); pick(null); }}/><button class="b pap sm mt" onClick=${() => pick(null)}>換一瓶</button><//>`;
  const tip = md === "ear" ? "點瓶探雷，只有你聽到" : md === "treat" ? "請人開，安全你喝一口" : g.lap ? "先偷聽探雷，或直接點瓶開" : g.run ? `已經開了 ${g.run} 瓶，連開三瓶沒事又沒收攤就能點名` : hot !== null ? "現在點瓶就開，想再聽按「偷聽」" : "點一瓶打開，連開三瓶沒事又沒收攤就能點名";
  return html`<${Gap}/><${Pan} c><h2 class="mnt1">${my ? c.local ? `換${c.raw(me)}` : g.run ? "再開一瓶？" : "換你了" : html`${c.nm(g.t)}的回合`}</h2><p class="mns" key=${g.r}>${news(c, g) || "十二瓶裡有三瓶被搖過"}<b>${g.hit.length ? `剩 ${3 - g.hit.length} 顆地雷` : ""}</b></p>
    ${my && hot !== null && !g.run && (c.local ? html`<button class=${"b sm mt " + (peek ? own[hot] ? "red" : "grn" : "pap")} onPointerDown=${() => setPeek(true)} onPointerUp=${() => setPeek(false)} onPointerLeave=${() => setPeek(false)} onContextMenu=${e => e.preventDefault()}>${peek ? own[hot] ? "有鬼！" : "沒事" : `遮好，按住看 ${NO(hot)}`}</button>` : html`<p class=${"mnr " + (own[hot] ? "bad" : "good")} key=${"h" + hot}>${NO(hot)}${own[hot] ? "滋滋響，有鬼！" : "很安靜，沒事"}</p>`)}
    ${my && html`<div class="seg mt mnm">${[["cap", "自己開", 1], ["ear", `偷聽 ${ears}`, ears > 0 && !g.run], ["treat", `請客 ${tr}`, tr > 0]].map(([k, t, can]) => html`<button key=${k} aria-pressed=${md === k} disabled=${!can} onClick=${() => { sfx("tap"); set(k); }}>${t}</button>`)}</div><p class="mnp">${tip}</p>`}${grid}
    ${my ? g.run > 0 && html`<button class="b mt" onClick=${() => { sfx("ok"); c.act("pass"); }}>見好就收，換下一位</button>` : g.cheer ? html`<${Cheer} c=${c}/>` : html`<${Dots}>${g.run ? "正在想要不要再開" : "正在挑"}<//>`}<//>`;
}
