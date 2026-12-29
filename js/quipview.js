// 神回覆的對決畫面：兩張手寫菜牌從上面垂下來，票一張張貼上去，贏的蓋章、輸的整張掉下去
import { html, useState, useEffect, useRef, useMemo } from "../vendor/preact.js";
import { LEN, order, T0, STEP, REVEAL } from "../shared/quip.js";
import { Zh, useDraft } from "./play.js";
import { sfx, buzz } from "./audio.js";
import { useLeft, Clk } from "./word.js";

const sum = d => REVEAL(Object.keys(d.v).length);
// 空格後面的標點跟著空格走，不會自己跑到下一行開頭
const Fill = ({ q }) => { const [l0, r = ""] = q.split(/＿+/), o = l0.match(/[「『（《]+$/)?.[0] || "", l = l0.slice(0, l0.length - o.length), z = r.match(/^[。，、？！；：」』》）]+/)?.[0] || ""; return html`${Zh(l)}<span style="white-space:nowrap">${o}<i class="qbl" aria-label="空格"></i>${z}</span>${Zh(r.slice(z.length))}`; };
const Faces = ({ c, ids, m = 8 }) => html`${ids.slice(0, m).map(p => p === "fans" ? html`<b class="qfan" key=${p}>觀眾</b>` : html`<img key=${p} src=${c.pic(c.P(p)?.av)} alt=${c.raw(p)}/>`)}${ids.length > m && html`<small>+${ids.length - m}</small>`}`;

function Write({ c }) {
  const { g, me } = c, L = g.mine || [], k = L.findIndex(x => !x.a), x = L[k], [t, set] = useDraft(c), busy = useRef(""), need = g.need || [], wait = need.filter(i => !(i in g.v));
  const go = safe => { if (!x || busy.current === g.r + ":" + x.d) return; if (!safe && !t.trim()) return; busy.current = g.r + ":" + x.d; sfx(safe ? "clink" : "ok"); buzz(12); c.act(safe ? "safe" : "text", safe ? x.d : [x.d, t]); set(""); setTimeout(() => { busy.current = ""; }, 1500); };
  const n = useLeft(c, () => go()), mug = useMemo(() => c.sess.screen ? "" : c.pose(me, "think"), [me]), who = html`<ul class="qrd">${g.ids.map(i => html`<li key=${i} class=${i in g.v ? "ok" : ""}><img src=${c.pic(c.P(i)?.av)} alt=""/><span>${c.raw(i)}</span></li>`)}</ul>`;
  if (c.sess.screen || !g.ids.includes(me)) return html`<div class="qw"><div class="qtop"><b>${c.sess.screen ? "大家正在寫" : "這局已經開始"}</b>${g.endAt > 0 && html`<${Clk} n=${n}/>`}</div><h2>${c.sess.screen ? "兩個人答同一題，越好笑越好" : "等一下你可以投票"}</h2>${who}</div>`;
  if (!x) return html`<div class="qw"><div class="qtop"><b>寫好了</b>${g.endAt > 0 && html`<${Clk} n=${n}/>`}</div>${L.map(z => html`<div class="qme" key=${z.d}><p><${Fill} q=${z.q}/></p><strong>${z.a}</strong>${z.s > 0 && html`<small>老闆代答</small>`}</div>`)}<div class="qft"><p class="quipHint">先別念出來，等一下投給最好笑的答案</p>${who}<p>${wait.length ? `等 ${wait.map(c.raw).join("、")} 寫完` : "準備開場"}</p>${c.boss && wait.length > 0 && wait.length < need.length && html`<button class="b pap sm" onClick=${() => c.act("open")}>不等了，直接開場</button>`}</div></div>`;
  return html`<div class="qw"><div class="qtop"><b>${L.length > 1 ? `第 ${k + 1} 題，共 ${L.length} 題` : "你的題目"}</b>${g.endAt > 0 && html`<${Clk} n=${n}/>`}</div><h2 class="qp" key=${x.d}><${Fill} q=${x.q}/></h2><div class="qin"><input class="in" key=${"i" + x.d} maxlength=${LEN} value=${t} placeholder="越好笑越好" aria-label="填進空格的答案" autocomplete="off" enterkeyhint="done" onInput=${e => set(e.target.value)} onKeyDown=${e => e.key === "Enter" && !e.isComposing && go()}/><small>${[...t].length} / ${LEN}</small></div><button class="b" disabled=${!t.trim()} onClick=${() => go()}>寫好了</button><button class="b pap sm" onClick=${() => go(1)}>想不出來，請老闆代答（分數砍半）</button><p class="qtip">還有一人答這題，看誰寫得好笑。</p><img class="qmy" src=${mug} alt=""/></div>`;
}

function Duel({ c }) {
  const { g, me } = c, vote = g.ph === "vote", tv = c.sess.screen, d = g.cur, own = g.own ?? (d ? d.p.indexOf(me) : -1), fv = c.sess.fan && c.sess.my?.vt?.[0] === g.r ? c.sess.my.vt[1] : undefined, can = vote && (c.sess.fan || !tv && (c.local || own < 0 && !(me in g.v))), sel = c.sess.fan ? fv : c.local ? undefined : g.v[me], n = useLeft(c), need = g.need || [], got = need.filter(i => i in g.v).length;
  const [k, setK] = useState(0), O = d ? order(d.v, d.p.length) : [], end = d && k > O.length, cnt = i => d ? O.slice(0, k).filter(p => d.v[p] === i).length : 0, seen = Math.min(k, O.length);
  // 開票的進度照伺服器的時間算，每支手機、電視同時翻
  useEffect(() => { if (vote) { sfx("card"); const h = setTimeout(() => sfx("card"), 350); return () => clearTimeout(h); } let p = -1, h; const f = () => { const t = c.sess.now() - g.since, v = t > sum(d) ? O.length + 1 : Math.max(0, Math.min(O.length, Math.floor((t - T0) / STEP) + 1)); if (v <= O.length) {
      const next = v === O.length ? sum(d) : T0 + v * STEP;
      h = setTimeout(f, Math.max(1, next - t + 1));
    }
    if (v === p) return; const late = p < 0 && v > 2; p = v; setK(v); if (late) return; if (v > O.length) { sfx(d.full ? "slam" : d.win < 0 ? "bad" : "win"); if (d.full) buzz([40, 30, 90]); else if (d.win >= 0 && d.p[d.win] === me) buzz(40); } else if (v) sfx("clink"); }; f(); return () => clearTimeout(h); }, [g.r]);
  // 剪影大家共用同一個，看不出是誰；本人的樣子在開票那一刻先畫好
  const shade = useMemo(() => c.pose(null, "think"), []), guy = useMemo(() => d ? d.p.map((p, i) => c.pose(p, d.win < 0 ? "think" : d.win === i ? "cheer" : "sad")) : [], [d?.p.join()]);
  const pick = i => { if (!can || i === own) return; sfx("tap"); buzz(12); c.act("vote", i); }, pr = useRef(); pr.current = pick;
  useEffect(() => { const f = e => { const i = "123".indexOf(e.key); if (e.key.length === 1 && i >= 0 && i < g.box.length && !e.metaKey && !e.ctrlKey) pr.current(i); }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  const foot = vote ? c.local ? "大家一起指，哪一句比較好笑？點贏的那張" : c.sess.fan ? fv === undefined ? "點一下投票，觀眾席合起來算一票" : "投好了，多數決算觀眾席一票" : tv ? `${got} / ${need.length} 人投了` : own >= 0 ? "你寫的在台上，表情不要露餡" : me in g.v ? `投好了，${got} / ${need.length} 人投了` : "哪一句比較好笑？點一下投票" : !end ? "開票中" : d.win < 0 ? (O.length ? "平手，兩邊都有人笑" : "沒有人投票") : d.tb ? `平手！${c.nm(d.p[d.win])}先拿到票，加二十分` : d.full ? `全部的票都給${c.nm(d.p[d.win])}` : `${c.nm(d.p[d.win])}拿下這題`;
  return html`<div class=${vote ? "qd2 voting" : "qd2"}><div class="qtop"><b>第 ${g.i + 1} 題，共 ${g.nd} 題</b>${vote && !tv && need.length > 0 && html`<span class="voteCount">已投 ${got} / ${need.length} 人</span>`}${vote && g.endAt > 0 && html`<${Clk} n=${n}/>`}</div><h2 class="qp" key=${"q" + g.i}><${Fill} q=${g.q}/></h2>
    <div class=${"qsl n" + g.box.length} key=${"s" + g.i}>${g.box.map((t, i) => { const w = end && d.win === i, l = end && d.win >= 0 && !w, v = d ? O.slice(0, k).filter(p => d.v[p] === i) : []; return html`<div key=${i} class=${"qcd c" + i + (w ? " win" : l ? " out" : "") + (w && d.full ? " full" : "")} style=${`--i:${i}`}><button class="qpp" disabled=${!can || i === own} aria-pressed=${sel === i} onClick=${() => pick(i)}><span>${Zh(t)}</span>${sel === i && html`<em>你投的</em>`}${own === i && vote && html`<em>你寫的</em>`}</button>
      ${w && html`<b class="qst">${d.full ? "神回覆" : d.tb ? "先笑" : "好笑"}</b>`}<div class="qun"><div>${d && html`<div class="qvt"><strong>${seen ? Math.round(cnt(i) / O.length * 100) : 0}<small>%</small></strong><span><${Faces} c=${c} ids=${v} m=${tv && !c.sess.fan ? 10 : 5}/></span></div>`}${end && html`<div class="qby"><img src=${c.pic(c.P(d.p[i])?.av)} alt=""/><b>${c.nm(d.p[i])}</b><u>＋${d.pt[i]}</u>${d.s[i] > 0 && html`<small>代答砍半</small>`}</div>`}</div><i class=${"qgy" + (end ? "" : " who")} key=${"g" + !!end}><img src=${end ? guy[i] : shade} alt=""/></i></div></div>`; })}</div>
    <p class=${"qfo" + (end ? d.full ? " y" : " e" : "")} role="status" key=${g.r + !!end}>${foot}</p></div>`;
}
export const Quip = ({ c }) => html`<div class=${"arc qd" + (c.sess.screen && !c.sess.fan ? " big" : "")}>${c.g.ph === "write" ? html`<${Write} c=${c} key=${c.g.r + c.me}/>` : html`<${Duel} c=${c} key=${"d" + c.g.i}/>`}</div>`;
// 整場最好笑的幾句
export const best = (g, n = 3) => g.D.flatMap(d => d.p.map((p, i) => ({ p, q: d.q, a: d.a[i], pt: d.pt[i], n: d.n[i], full: d.full && i === d.win }))).filter(x => x.n).sort((a, b) => b.pt - a.pt || b.n - a.n).slice(0, n);
