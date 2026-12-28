// 誰最有可能、我從來沒有、少數決：投票、反轉、翻牌
import { html } from "../vendor/preact.js";
import { order } from "../shared/quip.js";
import { Gap, Pan, Q, Wait, Next, Res, People, Zh, SIPS, useOpen } from "./play.js";
import { Clock } from "./word.js";
import { sfx, buzz } from "./audio.js";

const Face = ({ c, id, k }) => html`<img class="vtf" src=${c.pose(id, k)} alt=${c.raw(id)}/>`;
const Faces = ({ c, ids }) => html`${ids.map(p => html`<img key=${p} src=${c.pic(c.P(p)?.av)} alt=${c.raw(p)}/>`)}`;

// 票一張張疊上去，疊完才知道是誰
function Tower({ c, vt, hot, k, o, ok }) {
  const ids = c.ids.filter(i => Object.values(vt).includes(i)), at = i => o.slice(0, k).filter(p => vt[p] === i);
  return html`<div class=${"twr" + (ids.length > 4 ? " s" : "")} role="img" aria-label=${ids.map(i => `${c.raw(i)} ${Object.values(vt).filter(x => x === i).length} 票`).join("，")}>${ids.map(i => { const v = at(i); return html`<div key=${i} class=${ok ? hot.includes(i) ? "hot" : "low" : ""}><i>${v.map((p, z) => html`<img key=${p} src=${c.pic(c.P(p)?.av)} alt="" style=${`--z:${z}`}/>`)}</i><strong>${v.length}</strong><img class="me" src=${c.pic(c.P(i)?.av)} alt=""/><b>${c.nm(i)}</b></div>`; })}</div>`;
}
const pile = (c, vt) => { const ids = c.ids.filter(i => Object.values(vt).includes(i)); return order(Object.fromEntries(Object.entries(vt).filter(([, x]) => ids.includes(x)).map(([p, x]) => [p, ids.indexOf(x)])), Math.max(1, ids.length)); };

function Plea({ c }) {
  const { g, me } = c, o = pile(c, g.vt), [k, ok] = useOpen(c, o.length, 1), pal = g.ph === "pal", my = !c.sess.screen && (c.local || me === g.t), who = c.local ? c.raw(g.t) : c.nm(g.t), by = Object.keys(g.vt).filter(i => g.vt[i] === g.t && i !== g.t);
  return html`<${Pan} c>${ok ? html`<div class=${"vth" + (my ? " my" : "")}><h2>${pal ? `${who}投給自己` : `就是${who}`}</h2><${Clock} c=${c}/></div>` : html`<h2>開票中</h2>`}<${Tower} c=${c} vt=${g.vt} hot=${[g.t]} k=${k} o=${o} ok=${ok}/>
    <div class=${!ok ? "rvl" : my && !pal ? "advance" : ""}>${pal ? my ? html`<p>有自知之明，挑一個人陪你喝</p><${People} c=${c} ids=${c.ids.filter(i => i !== g.t)} on=${i => c.act("pal", i)}/>` : html`<p>有自知之明，他可以挑一個人陪喝。</p>`
      : my ? html`<div class="two2b mt"><button class="b pap" onClick=${() => { sfx("ok"); c.act("own"); }}>認了<small>喝一口</small></button><button class="b red" onClick=${() => { sfx("slam"); buzz(30); c.act("no"); }}>不服<small>失敗兩口，沒人判一口</small></button></div>` : html`<p>${by.includes(me) ? "先想好在哪一攤、他當時說了什麼。" : "如果他不服，問證人「當時還有誰在？」"}</p>`}</div><//>`;
}
function Jury({ c }) {
  const { g, me } = c, by = Object.keys(g.vt).filter(i => g.vt[i] === g.t && i !== g.t), can = !c.sess.screen && (c.local || (g.need || []).includes(me)), sel = c.local ? undefined : g.v[me], my = me === g.t && !c.local;
  const vote = x => { sfx("tap"); buzz(12); c.act("judge", x); };
  return html`<${Pan} c><div class="vth"><h2>${my ? "你不服" : `${c.nm(g.t)}不服`}</h2><${Clock} c=${c}/></div><div class="vtc"><${Face} c=${c} id=${g.t} k="sad"/><div><small>證人</small><b>${c.names(by)}</b><p>${by.includes(me) && !c.local ? "換你舉證：" : "舉證："}${g.ev}</p></div></div>
    ${can ? html`<p>${c.local ? "聽完，大家一起判" : "聽完雙方再判，過半數才翻案"}</p><div class="pk two">${[["有道理", "他喝兩口", "n"], ["冤枉", "證人喝一口", "y"]].map(([t, s, k], i) => html`<button class=${"o big " + k} aria-pressed=${sel === i} onClick=${() => vote(i)}>${t}<em>${s}</em></button>`)}</div>` : html`<p>${my ? "為自己講兩句，其他人在判了" : by.includes(me) ? "說服其他人，不然換你們喝" : "陪審團正在判"}</p>`}${!c.local && html`<${Wait} c=${c}/>`}<//>`;
}
const VD = { own: "自己認了，乾脆。", iron: "其他人都投他，沒人能判，喝一口。", pal: "投自己又獨得最高票，可以挑一人陪喝。", tie: "並列最高票，一起喝，不用舉證。" };
function Verdict({ c }) {
  const { g } = c, vt = g.vt || g.v, jr = g.jr || {}, J = Object.keys(jr), o = g.vd === "tie" || !g.vd ? pile(c, vt) : [...J].sort((a, b) => jr[a] - jr[b]), [k, ok] = useOpen(c, o.length), n = g.n || 1, judged = J.length > 0;
  if (g.vd === "tie" || !g.vd) return html`<${Pan} c><div class=${ok ? "" : "rvl"}><${Res} c=${c} p=${VD.tie}/></div><${Tower} c=${c} vt=${vt} hot=${g.lose} k=${k} o=${o} ok=${ok}/>${ok && html`<${Next} c=${c} t="下一題"/>`}<//>`;
  const now = !judged || ok, win = g.vd === "win";
  return html`<${Pan} c>${judged && html`<h2>上訴表決</h2><div class=${"vts" + (ok ? " fin" : "")}>${[["有道理", 0], ["冤枉", 1]].map(([t, x]) => { const L = o.slice(0, k).filter(i => jr[i] === x); return html`<div class=${"o big sde " + (x ? "y" : "n") + (ok && win === !!x ? " few" : "")}>${t}<strong>${L.length}</strong><i><${Faces} c=${c} ids=${L}/></i></div>`; })}</div>`}
    ${now ? html`<div class="vtc end"><${Face} c=${c} id=${g.t || g.lose[0]} k=${win ? "cheer" : "sad"}/><${Res} c=${c} n=${n} p=${win ? `翻案成功，${c.nm(g.t)}是冤枉的。` : g.vd === "lost" ? "上訴失敗，加倍。" : g.vd === "pal" && g.t && g.lose.length === 2 ? `${c.nm(g.t)}投自己又拿最高票，選${c.nm(g.lose[1])}陪喝。` : VD[g.vd]}/></div><${Next} c=${c} t="下一題"/>` : html`<h2>宣判</h2>`}<//>`;
}
export function likely(c) {
  const { g, me } = c;
  return html`<${Gap} scene=${c}/><${Q} k=${g.q}>${g.q}？<//>${g.ph === "end" ? html`<${Verdict} c=${c} key="e"/>` : g.ph === "jury" ? html`<${Jury} c=${c} key="j"/>` : g.ph !== "pick" ? html`<${Plea} c=${c} key="p"/>` : html`<${Pan} c>${c.local && html`<p><b>${c.nm(me)}</b> 投票，自投獨得最高票就挑人陪喝</p>`}${c.sess.screen ? html`<h2>大家正在投票</h2>` : html`${!c.local && !(me in g.v) && html`<p>可投自己，獨得最高票就挑人陪喝</p>`}<${People} c=${c} ids=${c.ids} sel=${g.v[me]} on=${i => c.act("vote", i)}/>`}${!c.local && !c.sess.screen && me in g.v && html`<p class="tableCall">${g.v[me] === me ? "你投自己，獨得最高票就能挑人陪喝。" : `要是${c.nm(g.v[me])}上訴，你要拿哪件事當證據？`}</p>`}<${Wait} c=${c}/><//>`}`;
}

export function never(c) {
  const { g, me } = c, end = g.ph === "end", w = Object.keys(g.v).filter(i => g.v[i] === 1), P = end ? Object.keys(g.v) : [], last = w.at(-1), o = [...P.filter(i => i !== last).sort((a, b) => (a + g.r > b + g.r ? 1 : -1)), ...(last ? [last] : [])], [k, ok] = useOpen(c, o.length), seen = o.slice(0, k), done = me in g.v && !c.local, step = !end && !done && g.my !== undefined, N = c.ids.length, ct = g.ct || {}, hit = g.hit || [];
  const p = [hit.length > 0 && `${hit.length > 3 ? hit.length + " 人" : c.names(hit)}猜中人數${hit.some(i => g.v[i]) ? "，免喝" : ""}。`, g.far?.length > 0 && `${c.names(g.far)}猜的人數差最多。`, w.length === 1 ? `只有${c.nm(w[0])}做過，想分享嗎？` : w.length > 1 && "誰的故事最精彩，先講。"].filter(Boolean).join("");
  return html`<${Gap} scene=${c}/><${Q} k=${g.q} t="我從來沒有">${g.q}<//><${Pan} c>${end ? html`${ok ? html`<${Res} c=${c} h=${g.lose.length ? null : w.length ? "做過的都猜中了，沒人喝" : "全場清白，碰個杯"} p=${p}/>` : html`<h2>${P.length} 個人裡，<b class="vtn">${g.cn ?? w.length}</b> 個做過</h2><p>${w.length ? "是誰呢" : "來看看大家猜了幾人"}</p>`}<div class=${"flp" + (P.length > 10 ? " s dozen" : P.length > 8 ? " s" : "")} style=${`--seats:${Math.min(5, Math.ceil(P.length / 2))}`}>${P.map(i => html`<div key=${i} class=${seen.includes(i) ? g.v[i] ? "on y" : "on" : ""}><img src=${c.pic(c.P(i)?.av)} alt=""/><b>${c.nm(i)}</b><em>${seen.includes(i) ? g.v[i] ? "我有" : "我沒有" : "？"}</em>${i in ct && html`<small class=${ok && hit.includes(i) ? "ok" : ""}>猜 ${ct[i]} 人</small>`}</div>`)}</div>${ok && html`<${Next} c=${c} t="下一題"/>`}`
    : c.sess.screen ? html`<h2>猜猜看，有幾個人做過？</h2><${Wait} c=${c}/>` : step ? html`<h2>第二步，猜幾人做過</h2><p>全桌 ${N} 人，你選「${g.my ? "我有" : "我沒有"}」。<br/>${g.my ? `算上自己，猜 1 到 ${N} 人` : `只算其他人，猜 0 到 ${N - 1} 人`}。</p><div class="vtg">${Array.from({ length: N }, (_, i) => i + g.my).map(i => html`<button class="o" key=${i} onClick=${() => { sfx("ok"); buzz(12); c.act("cnt", i); }}>${i}</button>`)}</div><button class="lk" onClick=${() => { sfx("tap"); c.act("undo"); }}>按錯了，重選</button><${Wait} c=${c}/>`
    : done ? html`<h2>兩步都完成了，等開票</h2><${Wait} c=${c}/>`
    : html`${c.local && html`<p><b>${c.nm(me)}</b> 偷偷選</p>`}<p>先選有沒有做過，再猜幾個人做過</p><div class="pk two"><button class="o big y" onClick=${() => { sfx("tap"); c.act("vote", 0); }}>我沒有</button><button class="o big n" onClick=${() => { sfx("tap"); c.act("vote", 1); }}>我有</button></div><${Wait} c=${c}/>`}<//>`;
}

export function minor(c) {
  const { g, me } = c, end = g.ph === "end", swap = g.ph === "swap", by = i => Object.keys(g.v).filter(k => g.v[k] === i), o = end ? order(g.v, 2) : [], [k, ok] = useOpen(c, o.length), at = i => o.slice(0, k).filter(p => g.v[p] === i), tie = by(0).length === by(1).length, mv = g.mv || {}, L = Object.keys(mv), done = me in g.v;
  if (swap) { const eq = g.cnt[0] === g.cnt[1], few = eq ? -1 : g.cnt[0] < g.cnt[1] ? 0 : 1, my = g.my, on = my !== undefined && !c.sess.screen;
    return html`<${Gap} scene=${c}/><${Pan} c><div class="vth reconsider"><h2>${eq ? "平手，" : ""}${done ? "等大家選好" : "要換邊嗎？"}</h2><${Clock} c=${c}/></div><div class="pk two mt">${[0, 1].map(i => html`<div class=${"o big sde " + (i ? "y" : "n") + (few === i ? " few" : "")}><span>${Zh(g.q[i])}</span><strong>${g.cnt[i]} 票</strong><em>${on && my === i ? "你的原選擇" : few === i ? "現在要喝" : ""}</em></div>`)}</div>
      ${!on ? html`<p class="mt">每個人都有一次機會偷偷換邊。</p>` : done ? html`<p class="mt">${g.v[me] ? "你偷偷換過去了" : "你留在原地"}，表情穩住。</p>` : html`<p class="mt">${eq ? "一個人換邊就能破平手" : `兩邊差 ${Math.abs(g.cnt[0] - g.cnt[1])} 票，換邊前先探探口風`}。換到少數那邊，整邊喝兩口。</p><div class="two2b"><button class="b" onClick=${() => { sfx("ok"); c.act("vote", 0); }}>留著</button><button class="b pap" onClick=${() => { sfx("card"); buzz(20); c.act("vote", 1); }}>偷偷換邊</button></div>`}<${Wait} c=${c}/><//>`; }
  return html`<${Gap} scene=${c}/><${Pan} c>${end ? html`<div class=${ok ? "" : "rvl"}><${Res} c=${c} n=${g.n || 1} h=${g.lose.length ? null : "全場同心，碰個杯"} p=${[g.lose.length && tie ? "平手，一起喝。" : "", g.n > 1 ? `${c.names(L.filter(i => g.lose.includes(i)))}偷偷換過來，這邊多喝一口。` : ""].join("")}/></div>` : html`<h2>${c.local ? c.nm(me) + "，" : ""}${done && !c.local ? "已選好，開票前能改" : "二選一"}</h2><p>人少的那邊喝，平手一起喝${c.local ? "" : "。開票後能換邊一次"}</p>`}<div class="pk two mt">${[0, 1].map(i => end ? html`<div class=${"o big sde " + (i ? "y" : "n") + (ok && g.lose.length && !tie && by(i).some(p => g.lose.includes(p)) ? " few" : "")}>${Zh(g.q[i])}<strong>${at(i).length} 票</strong>${ok && g.cnt && html`<small>原本 ${g.cnt[i]} 票</small>`}<i><${Faces} c=${c} ids=${at(i)}/></i>${ok && html`<em>${by(i).map(id => c.nm(id) + (L.includes(id) ? "（換邊）" : "")).join("、") || "沒有人"}</em>`}</div>` : html`<button class=${"o big " + (i ? "y" : "n")} aria-pressed=${!c.local && g.v[me] === i} onClick=${() => { sfx("tap"); c.act("vote", i); }}>${Zh(g.q[i])}</button>`)}</div>${end ? html`${ok && html`<${Next} c=${c} t="下一題"/>`}` : html`<${Wait} c=${c}/>`}<//>`;
}
