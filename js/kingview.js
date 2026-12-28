// 國王牌：照牌面執行
import { html, useState, useEffect, useRef } from "../vendor/preact.js";
import { Cheer, Moment, Pan, Gap, Next, Dots, People } from "./play.js";
import * as C from "../shared/content.js";
import { sfx, buzz } from "./audio.js";

// 搶拍：算自己手機上的反應時間，網路慢不吃虧
function Slap({ c }) {
  const { g, me } = c, t0 = useRef(0), [go, set] = useState(false), done = me in g.v;
  useEffect(() => { set(false); const h = setTimeout(() => { t0.current = performance.now(); set(true); sfx("go"); buzz([40, 30, 40]); }, 900); return () => clearTimeout(h); }, [g.r]);
  if (c.sess.screen) return html`<${Dots}>有人沒拍就只罰沒拍的，否則罰最慢的<//>`;
  const hit = e => { e.preventDefault(); if (!go || done) return; sfx("slam"); buzz(60); c.act("slap", performance.now() - t0.current); };
  return done ? html`<p class="kgt">${(g.v[me] / 1000).toFixed(2)} 秒</p><${Dots}>${Object.keys(g.v).length} / ${c.ids.length} 人拍了<//>` : html`<button class=${"kgs" + (go ? " go" : "")} disabled=${!go} onPointerDown=${hit}>${go ? "拍！" : "等口令"}</button>`;
}
export function king(c) {
  const { g, me } = c, r = g.c === null ? 0 : g.c % 13 + 1, k = C.KING[r], my = me === g.t && !c.sess.screen, [bust, setB] = useState(0), end0 = g.ph === "end", O = c.ids.filter(i => i !== me), who = c.nm(g.t), Pick = ({ a = "give", ids = O }) => html`<${People} c=${c} ids=${ids} on=${i => c.act(a, i)}/>`;
  useEffect(() => { if (my) buzz(25); }, [g.r]);
  useEffect(() => { if (end0 || g.on[bust] !== me && !c.local) setB(0); }, [g.on[11], g.on[12], end0]); // 別人抽牌時，正在點的名單不能自己收掉
  const M = (g.mate || []).filter(i => c.P(i)), own = [11, 12].filter(z => g.on[z] === me || c.local && g.on[z]), st = [M.length === 2 && ["酒伴", `${c.nm(M[0])}和${c.nm(M[1])}一起喝`], g.on[11] && g.rule && [`${c.nm(g.on[11])}的規矩`, g.rule], g.on[12] && ["提問女王", `回答${c.nm(g.on[12])}的問題就喝`]].filter(Boolean);
  const wait = t => html`<${Dots}>${t}<//>`, end = g.ph === "end";
  const amount = i => (g.ns?.[i] ?? g.n ?? 2) === 1 ? "一口" : "兩口";
  const draw = g.ph === "play" && (my || c.local && !c.sess.screen);
  const body = end ? html`<h2>最後國王是${c.nm(g.by)}</h2><p>四張到齊，${g.lose.includes(g.by) ? "國王喝" + amount(g.by) : "國王免喝"}。${g.lose.filter(i => i !== g.by).map(i => html`<br/>${c.nm(i)}是酒伴，陪喝${amount(i)}。`)}</p><${Moment} c=${c}/><${Next} c=${c} t="洗牌重來"/>`
    : g.ph === "slap" ? html`<h2>搶拍！漏拍先罰，沒漏罰最慢</h2><${Slap} c=${c}/>`
    : g.ph === "give" ? html`<h2>${k[0]}</h2><p>${k[1]}</p>${my ? html`<${Pick}/>` : wait(`${who}正在挑人`)}`
    : g.ph === "mate" ? html`<h2>酒伴</h2><p>${k[1]}</p>${my ? html`<${Pick}/>` : wait(`${who}正在選酒伴`)}`
    : g.ph === "lose" ? html`<h2>${k[0]}</h2><p>${c.local && (r === 4 || r === 7) ? "大家馬上拍桌子，最慢的人喝一口。" : k[1]}</p>${my ? html`<p class="kgq">點選輸的人</p><${Pick} ids=${c.ids}/>` : wait(`等${who}選出輸家`)}`
    : g.ph === "rule" ? html`<h2>立規矩</h2><p>${my ? "選一條，到下一張 J 為止" : `${who}正在立規矩`}</p>${my ? html`<div class="pk w mt">${(g.L || []).map((t, i) => html`<button class="o" key=${t} onClick=${() => { sfx("ok"); c.act("rule", i); }}>${t}</button>`)}</div>` : wait("想清楚再說話")}`
    : g.ph === "king" ? html`<h2>國王下令</h2><p class="kgd">${g.q}</p>${my ? html`<p class="kgq">命令誰去做？</p><${Pick}/>` : wait(`${who}正在挑人`)}`
    : g.ph === "do" ? html`<p>${c.nm(g.by)}命令${c.nm(g.to)}</p><h2 class="kgd">${g.q}</h2>${my ? html`<div class="two2b"><button class="b" onClick=${() => { sfx("win"); c.act("yes"); }}>做到了</button><button class="b red" onClick=${() => { sfx("bad"); c.act("no"); }}>他不做<small>喝兩口</small></button></div>` : wait(g.to === me ? "做給國王看，不做喝兩口" : "國王說了算")}`
    : html`${r ? html`<p><b>${c.nm(g.by)}</b>抽到${k[0]}</p>` : html`<h2>翻開第一張</h2>`}${r && ![4, 7].includes(r) ? html`<p>${[1, 3, 5, 6].includes(r) ? k[1] : ""}</p>` : ""}${g.sl && [4, 7].includes(r) ? html`<p>最快是${c.nm(g.sl[0][0])}，${(g.sl[0][1] / 1000).toFixed(2)} 秒</p>` : ""}${!draw && wait(g.kn === 3 ? `${who}會是最後的國王嗎？` : `等${who}抽牌`)}`;
  return html`<${Gap} c=${c}/><${Pan} c>${!!g.lastBetsK && !bust && html`<p class="tableCall">這張有 ${g.lastBetsK} 人押 K，${g.lastBetsK > 1 ? "全" : ""}${r === 13 ? "押中！" : "槓龜！"}</p>`}${body}${!bust && html`<${Cheer} c=${c}/>`}
    ${!end && !bust && st.length > 0 && html`<div class="kgl">${st.map(([a, b]) => html`<div key=${a}><b>${a}</b><span>${b}</span></div>`)}</div>`}
    ${g.ph === "play" && own.length > 0 && !c.sess.screen && (bust ? html`<div class="kgh"><p class="kgq">${bust === 11 ? "誰犯規？" : "誰回答了？"}</p><button class="b pap sm" onClick=${() => { sfx("tap"); setB(0); }}>算了</button></div><${People} c=${c} ids=${c.ids.filter(i => i !== g.on[bust])} on=${i => { setB(0); c.act("catch", [bust, i]); }}/>` : html`<div class="kgb">${own.map(z => html`<button key=${z} class="b pap sm" onClick=${() => { sfx("tap"); setB(z); }}>${z === 11 ? "抓到犯規" : "抓到回答"}</button>`)}</div>`)}
    ${!end && html`<p class="kingOdds"><span aria-hidden="true">${[0,1,2,3].map(i => html`<b class=${i < g.kn ? "up" : ""}>K</b>`)}</span>剩 ${g.left ?? g.deck?.length} 張 · ${g.kn === 3 ? "剩一張國王，抽到就結束" : `還有 ${4 - g.kn} 張國王`}</p>`}
    ${draw && !bust && html`<button class="b mt advance" onClick=${() => !c.flush() && c.act("draw")}>${c.local ? `${c.nm(g.t)}抽牌` : "換你抽牌"}</button>`}<//>`;
}
