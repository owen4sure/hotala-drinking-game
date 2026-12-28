import { LawBar, LawSheet } from "./law.js";
import { html, render, useState, useEffect, useLayoutEffect, useRef, useReducer } from "../vendor/preact.js";
import qrcode from "../vendor/qrcode.js";
import { GAMES, CATS, has } from "../shared/games.js";
import { dishes, pace, course, PLANS, VESSELS, DRINKS, MAX, uid, clean, sides, teamMode, teamMin, sideMin, teamName, CUP, cupPool, NOBOT, canMerge, playing, available, LEAD, NAP } from "../shared/engine.js";
import { Stage, portraits, HOME } from "./stage.js";
import { PARTS, cast, randLook, lookOf } from "../shared/look.js";
import { api, store, me, saveMe, Room, Here } from "./net.js";
import { sfx, isMuted, setMuted, hasMusic, setMusic, buzz, music, countdown, pauseBand } from "./audio.js";
import { needsTilt, askTilt } from "./mini.js";
import { Mark, hanging } from "./icons.js";
import { VIEW, SCENE, SIPWAIT, SIPS, views, clearViews } from "./play.js";
import { sipCanvas } from "./sip.js";
import * as Mc from "./host.js";

// 在 LINE 裡打開的：先轉去手機的瀏覽器，這一頁停住，不然同一個人會坐兩個位子
if (window.htOut) await window.htOut;

const I = { back: "M15 5l-7 7 7 7", menu: "M4 7h16M4 12h16M4 17h16", close: "M6 6l12 12M18 6L6 18", say: "M4 5h16v11h-9l-5 4v-4H4z", share: "M12 15V4M8 7.500L12 4l4 3.500M5 12v8h14v-8", help: "M9 9.300a3 3 0 1 1 4.300 2.700c-.900.500-1.300 1.100-1.300 2v.4M12 17.900v.1", qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v6h-6v-2" };
const Ic = ({ n, l, on, b }) => html`<button class="ic" aria-label=${l} onClick=${() => { sfx("tap"); on(); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d=${I[n]}/></svg></button>`;
const VN = ["啤酒杯", "把手杯", "紅酒杯", "一口杯", "威士忌杯", "竹杯", "茶杯", "養樂多"], DN = ["啤酒", "黑啤", "紅酒", "梅酒", "茶", "奶酒", "沙瓦", "開水"];
const SAY = ["乾杯！", "養魚喔", "再來一局", "先不要", "哈哈哈", "換你了", "騙人", "厲害", "我醉了", "等我一下", "多喝水", "謝謝大家"];
const HAND = { sheep: ["play"], liar: ["bid"], spy: ["word", "vote"], stroke: ["word"], far: ["guess", "bet"], wave: ["clue", "guess"], quip: ["write"], fib: ["write", "vote"], know: ["pick"], letter: ["write", "read", "pair"], gossip: ["pick"], soup: ["read"], likely: ["pick"], never: ["pick"], shrimp: ["bet", "hand"], minor: ["pick"] };
const PK = [["never", "我從來沒有", "例：在電影院睡著"], ["likely", "誰最有可能", "例：半夜突然說要去看海"], ["ask", "真心話", "例：最近一次說謊是什麼時候？"], ["dare", "大冒險", "例：學在座一個人講話"], ["quip", "填空亂掰", "例：老闆最怕員工說＿＿"], ["letter", "匿名信題目", "例：寫一件你後悔沒做的事"], ["bomb", "炸彈主題", "例：便利商店買得到的東西"], ["draw", "畫畫題目", "例：珍珠奶茶"]];
const NAMES = store.get("names") || ["", "", ""], fmt = t => new Date(t).toLocaleDateString("zh-TW", { month: "long", day: "numeric", weekday: "short" }), url = c => location.origin + location.pathname + "#" + c, out = c => location.origin + location.pathname + "?openExternalBrowser=1#" + c; // 從 LINE 點這種連結，會直接用手機的瀏覽器開

const stage = new Stage(document.getElementById("stage"), document.getElementById("tags")), shot = portraits(stage), pic = av => av ? shot(av) : ""; pic.dish = shot.dish;
// 手指點一下就放開，抓不到的那一下不能讓整個操作斷掉
{ const P = Element.prototype, f = P.setPointerCapture; if (f) P.setPointerCapture = function (id) { try { f.call(this, id); } catch {} }; }
const App = { sess: null, page: "home", toast: null, sheet: null, bubs: [], sip: null, night: null, up: () => {} }; if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) Object.assign(window, { App, stage });
const upd = () => App.up(), sheet = (n, p) => { App.sheet = n ? { n, p } : null; upd(); }; let tt, previous, until = 0;
const toast = m => {
  if (!m || App.toast === m || previous === m && Date.now() < until) return;
  const ms = Math.min(6000, 1500 + [...m].length * 115);
  previous = App.toast = m; until = Date.now() + ms + 2000;
  clearTimeout(tt); tt = setTimeout(() => { App.toast = null; upd(); }, ms); upd();
};
stage.onChange = upd;
const share = async (t, u) => { if (navigator.share && matchMedia("(pointer:coarse)").matches) { try { await navigator.share({ title: "呼乾啦", text: t, url: u }); return; } catch (e) { if (e.name === "AbortError") return; } } try { await navigator.clipboard.writeText(u); toast("連結複製好了，貼給朋友就能進來"); } catch { toast(u); } };
const errs = { none: "找不到這一桌，代碼再對一次", full: `這桌坐滿 ${MAX} 個人了`, moved: "你在另一支手機或分頁坐下了", kicked: "房主請你先離席", auth: "身分對不上，請重新整理再試" };

// ── 開桌、入座、離席 ──
let lock, retryLock, releases = 0, asking = false, warned = false;
const awake = async () => {
  if (!App.sess || document.hidden || asking || lock) return;
  asking = true;
  try {
    const l = await navigator.wakeLock.request("screen");
    if (!App.sess || document.hidden) return l.release();
    lock = l;
    l.addEventListener("release", () => { if (lock === l) { lock = null; if (++releases <= 3) retryLock = setTimeout(awake, 2000); } }, { once: true });
  } catch {
    if (!warned && App.sess && !document.hidden) { warned = true; toast("螢幕可能會自動鎖住，記得偶爾碰一下喔"); }
  } finally { asking = false; }
};
function resumeLock() { clearTimeout(retryLock); releases = 0; return awake(); }
document.addEventListener("visibilitychange", resumeLock);
document.addEventListener("pointerdown", () => { if (releases > 3) resumeLock(); });
function sit(s, hash) {
  App.drawn = null; App.sess = s; App.page = "table"; App.night = null; sipOff(); Mc.reset(); App.ack = null; lastSip = undefined; App.first = true; { const u = hash ? "#" + hash : location.pathname + location.search; history.state?.t ? history.replaceState({ t: 1 }, "", u) : (history.replaceState(null, "", location.pathname + location.search), history.pushState({ t: 1 }, "", u)); }
  /* 已經換到別桌了，舊桌晚到的訊息都不理 */ const on = (k, f) => s.on(k, (...a) => { if (App.sess === s) f(...a); });
  on("s", () => { onState(s); upd(); }); on("bye", r => { const code = s.code; stand(false); if (r === "full" && !s.fan && !s.screen) return sheet("full", { code }); toast(r === "full" && s.fan ? "觀眾席也滿了，等一下再來" : errs[r]); }); on("e", m => m.p ? bubble(m.p, SAY[m.e], m.e) : jeer(m.n, SAY[m.e])); on("drank", m => bubble(m.p, "喝完了")); on("say", m => toast(m.m)); if (s.S) onState(s); resumeLock(); upd();
}
function stand(say = true) { const s = App.sess; if (s) { say ? s.leave() : s.close(); } sipOff(); Mc.reset(); App.sess = null; App.page = "home"; App.sheet = null; stage.clearSeats(); stage.hidden = false; try { lock?.release(); } catch {} lock = null; history.replaceState(null, "", location.pathname + location.search); upd(); }
// 觀眾丟的話：從畫面兩側冒出來。動作遊戲打到一半不顯示，免得擋到
const jeer = (n, t) => { const S = App.sess?.S, g = S?.g; if (!App.sess?.fan && g && GAMES[S.game].cv && g.ph !== "end") return; const o = { id: ++bid, x: innerWidth * (.24 + Math.random() * .52), y: innerHeight * (.2 + Math.random() * .16), t: `${n}：${t}`, f: 1 }; App.bubs = [...App.bubs.slice(-5), o]; sfx("emote"); upd(); setTimeout(() => { App.bubs = App.bubs.filter(b => b !== o); upd(); }, 2100); };
let bid = 0; function bubble(p, t, e) { const s = stage.seat?.get(p); let x = innerWidth / 2, y = innerHeight * .3; if (s?.el && !stage.lb.classList.contains("hide")) { const b = s.el.getBoundingClientRect(); x = Math.max(70, Math.min(innerWidth - 70, b.left + b.width / 2)); y = Math.max(100, b.top - 26); } else t = `${App.sess?.S?.players.find(q => q.id === p)?.name || ""}：${t}`; const o = { id: ++bid, x, y, t }; App.bubs = [...App.bubs.slice(-5), o]; sfx("emote"); stage.say(p); if (e === 4 && stage.ok && !stage.calm) void stage.act(p, "laugh"); if (e === 0) stage.clink(); upd(); setTimeout(() => { App.bubs = App.bubs.filter(b => b !== o); upd(); }, 2100); }

// 每次局面更新：有人要喝就排「喝！」的畫面
let sipNow = null; const flushSip = () => { if (!sipNow) return false; const f = sipNow; sipNow = null; f(); return !!App.sip; }; // 急著按下一局：先把誰要喝的畫面拿出來
let lastSip, sipQ = [], sipTs = []; const sipOff = () => { sipTs.forEach(clearTimeout); sipTs = []; sipQ = []; sipNow = null; App.sip = null; };
// 菜單上的分類：同場對打的自己一類
const catOf = k => GAMES[k].live || k === "slide" ? "vs" : GAMES[k].f;
// 動作遊戲的說明先放一小段真的畫面，載不到就不顯示
// 選了哪種玩法，說明要捲到看得見的地方
const Oh = ({ t }) => { const r = useRef(); useEffect(() => r.current.scrollIntoView({ block: "nearest", behavior: "smooth" }), []); return html`<p class="oh" ref=${r}>${t}</p>`; };
const Clip = ({ k }) => GAMES[k].f === "arcade" || GAMES[k].clip ? html`<picture class="clip" key=${k}><source media="(prefers-reduced-motion: reduce)" srcset=${`assets/pv/${k}-s.webp`}/><img src=${`assets/pv/${k}.webp`} width="448" height="252" alt="" decoding="async" onError=${e => e.target.parentNode.remove()}/></picture>` : null;
const RUSH = k => GAMES[k].f === "arcade" || ["draw", "bomb", "chain", "cipher", "stroke", "sneak", "haunt", "raid", "quip", "sign", "brow"].includes(k);
// 房主的手機比較新，開了這支手機還不認得的遊戲
const stale = S => [S.game, S.lob === "water" ? null : S.lob, S.cup?.k].some(k => k && !GAMES[k]);
const Old = () => html`<div class="bar"><${Ic} n="back" l="回首頁" on=${() => stand()}/><h1>要更新</h1></div><div class="gap" data-stage></div><div class="pan c"><h2>這款是新遊戲</h2><p>你的版本比較舊，更新一下就能一起玩。座位會幫你留著。</p><button class="b mt" onClick=${() => location.reload()}>更新，回到這桌</button></div>`;
// 自己還沒喝完就先排隊，不會被下一個人的蓋掉
const later = S => { const f = SIPWAIT[S.game], w = typeof f === "function" ? f(S.g || {}) : f ?? 350; return S.g?.ph !== "end" ? w : holds(S.game) && !S.g.void ? HOLD + 1700 : Math.max(w, 2000); }; // 先看懂為什麼，再跳喝酒畫面
function nextSip() { const s = App.sess; if (!s || !sipQ.length) return; const c = App.sip; if (c && (s.mode === "local" || c.who.includes(s.me))) return; App.sip = sipQ.shift(); upd(); }
function onState(s) {
  if (s.fan && s.my) { const l = s.my.last, id = l?.id || null; if (App.fanL === undefined || App.fanS !== s) { App.fanS = s; App.fanL = id; } else if (id !== App.fanL) { App.fanL = id; setTimeout(() => { if (App.sess !== s) return; sfx(l.n ? "win" : "bad"); toast(l.n ? `猜中了，加 ${l.n} 分` : "沒猜中，再猜下一個"); }, 900); } }
  const S = s.S; if (!S || stale(S)) return; if (S.rcp) sipOff(); if (S.lob !== App.drawn || S.game) App.drawn = null; /* 還在翻說明，房主已經開了別款：收起來 */ if (App.sheet?.n === "how" && App.sheet.p?.pick && (S.lob || S.game || S.rcp)) App.sheet = null; views().then(m => { const names = S.players.map(p => p.name).join(""); m?.warm(S.lob, names); m?.warm(S.game, names); }); if (S.game && S.g && S.g.ph !== "end" && RUSH(S.game) && (App.sip || sipQ.length || sipTs.length) && S.g.r !== App.sipR) sipOff(); if (App.sip && s.mode !== "local" && S.g && S.g.ph !== "end" && S.g.r !== App.sipR && !App.sip.who.includes(s.me)) App.sip = null;
  Mc.follow(s, toast); const id = S.sip?.id || null; if (lastSip === undefined) { lastSip = id; return; } if (id === lastSip) return; lastSip = id; if (!id) return; App.sipR = S.g?.r;
  const o = { ...S.sip, k: id }, r0 = S.g?.r; const show = () => { sipNow = null; if (App.sess !== s) return; /* 已經換下一題：要喝的人照樣喝，其他人不要被上一題的畫面蓋住 */ if (s.S?.g?.r !== r0 && s.mode !== "local" && !o.who.includes(s.me)) return; Mc.tell(s, o); sipQ = sipQ.filter(q => s.mode === "local" || q.who.includes(s.me)); sipQ.push(o); nextSip(); }; sipNow = () => { clearTimeout(h); show(); }; const h = setTimeout(show, later(S)); sipTs.push(h);
}
const need = (f, t) => { if (me.name) f(); else sheet("me", { then: f, t }); };
const openRoom = () => need(async () => { if (App.wait) return; App.wait = 1; upd(); try { const { code } = await api("/room", {}); App.wait = 0; sheet(); sit(new Room(code), code); } catch { App.wait = 0; toast("連不上伺服器，等一下再試，或先用一支手機玩"); upd(); } });
const joinRoom = c => { c = c.toUpperCase().replace(/[^A-Z0-9]/g, ""); if (c.length !== 4) return toast("桌號是四個英文字母"); need(() => { sheet(); sit(new Room(c), c); }, `坐進 ${c} 這桌`); };
const joinFan = c => need(() => { sheet(); sit(new Room(c, 1, 1), "fan/" + c); }, "先取個名字");
const solo = () => need(() => { sheet(); sit(new Here("solo", [{ id: me.id, name: me.name, av: me.av }, ...[["阿明", 0], ["小美", 1], ["老闆", 2]].map(([name, a], i) => ({ id: "b" + i + uid(6), name, av: cast(a), bot: 1 }))]), ""); });
const localGo = names => { NAMES.splice(0, 99, ...names); store.set("names", names); sheet(); sit(new Here("local", names.map((n, i) => ({ id: uid(12), name: n, av: cast(i) }))), ""); };

// ── 給各遊戲面板用的資料 ──
function ctx(s) { const S = s.S, my = s.me, P = i => S.players.find(p => p.id === i), raw = i => i === "fans" ? "觀眾席" : P(i)?.name || S.g?.cpu?.[i]?.name || "離席的人", nm = i => s.mode !== "local" && i === my ? "你" : raw(i); return { sheet, flush: flushSip, quiet: () => !App.sip && !App.sheet, idle: () => !S.game || !S.g || S.g.ph === "end" || GAMES[S.game].f === "talk", S, g: S.g, me: my, sess: s, P, raw, nm, names: L => (L || []).map(i => [...nm(i)].join("\u2060")).join("、") /* 名字中間不換行 */, ids: S.players.filter(p => playing(S, p)).map(p => p.id), duo: S.players.filter(p => playing(S, p) && (!S.only || S.only.includes(p.id))).map(p => p.id), pic, tub: av => shot.tub(av), full: i => shot.body((P(i) || S.g?.cpu?.[i] || {}).av, 420), pose: (i, k) => shot.pose((P(i) || {}).av || [0, 0, 1, 3, 2, 0, 0, 0], k), actor: (i, k) => shot.actor((P(i) || S.g?.cpu?.[i] || {}).av, k), local: s.mode === "local", boss: s.mode !== "room" || S.host === my, act: (a, x) => s.act(a, x), cur: () => ctx(App.sess) }; }

// ═════ 畫面 ═════
const Home = () => { const [c, set] = useState(""), old = store.get("table"), prac = store.get("solo"), more = !old && prac?.players?.some(p => !p.bot) && Date.now() - prac.seen < 12 * 3600e3;
  return html`<div class="bar" style="justify-content:flex-end;position:absolute;right:0;top:var(--st);z-index:3"><button class="mec" onClick=${() => { sfx("tap"); sheet("prof"); }} aria-label="我的紀錄">${me.name ? html`<img class="cup" src=${pic(me.av)} alt=""/><span>${me.name}</span>` : html`<span style="padding-left:8px">取名捏人</span>`}</button></div>
  <header class="logo"><h1 aria-label="呼乾啦"><span>呼</span><span>乾</span><span>啦</span></h1><p>${Object.keys(GAMES).length} 款酒桌遊戲，一人一支手機</p></header><div class="gap" data-stage></div>
  <main class="home"><ol class="st3"><li>房主開桌</li><li>朋友掃碼入座</li><li>挑一款開玩</li></ol><button class="b" disabled=${App.wait} onClick=${() => { sfx("ok"); openRoom(); }}>${App.wait ? "擦桌子中" : "開一桌"}</button>
  <form class="join" onSubmit=${e => { e.preventDefault(); sfx("tap"); joinRoom(c); }}><input class="code" value=${c} maxlength="4" placeholder="朋友的桌號" aria-label="四個字母的桌號" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" onInput=${e => set(e.target.value = e.target.value.replace(/[^a-zA-Z]/g, ""))}/><button class="b pap">入座</button></form>
  <div class="alt"><button class="lk" onClick=${() => { sfx("tap"); solo(); }}><b>跟電腦練</b><small>一個人先試玩</small></button><button class="lk" onClick=${() => { sfx("tap"); sheet("names"); }}><b>一支手機輪流玩</b><small>免開房，輪流傳手機</small></button>${innerWidth >= 900 && html`<button class="lk" onClick=${() => { sfx("tap"); sheet("tv"); }}><b>當大螢幕</b><small>這台轉播給大家看</small></button>`}</div>
  ${old && html`<button class="b drk sm" onClick=${() => { sfx("ok"); sit(new Here("local", [], old), ""); }}>回到剛剛那桌</button>`}${more && html`<button class="b drk sm" onClick=${() => { sfx("ok"); sit(new Here("solo", [], prac), ""); }}>繼續剛剛的練習</button>`}<p class="fine">未滿十八歲請喝飲料。喝酒不開車。</p></main>`; };

const Bar = ({ c, t, slim }) => { const N = c.S.plan; if (slim) return html`<div class="mnb"><${Ic} n="menu" l="桌邊選單" on=${() => sheet("menu")}/></div>`; return html`<div class="bar" style="position:relative;z-index:12"><${Ic} n=${c.boss && (c.S.game || c.S.lob) ? "back" : "close"} l=${c.boss && (c.S.game || c.S.lob) ? "回菜單" : "離席"} on=${() => c.boss && c.S.cup && !c.S.game ? sheet("cupq") : c.boss && (c.S.game || c.S.lob) ? N || c.S.game && c.g?.ph !== "end" ? sheet("stop") : c.S.cup ? c.act("next") : c.act("menu") : sheet("bye")}/><h1 class=${[...t].length > 4 && c.S.g ? "l" : ""}>${t}</h1>${c.S.g && html`<${Ic} n="help" l="這款怎麼玩" on=${() => sheet("how", { k: c.S.game })}/>`}${!c.local && html`<${Ic} n="say" l="喊話" on=${() => sheet("emo")}/>`}<${Ic} n="menu" l="桌邊選單" on=${() => sheet("menu")}/></div>${N && html`<div class="prog" role="img" aria-label=${`合菜第 ${N.i + 1} 道，共 ${N.p.length} 道`}>${N.p.map((_, i) => html`<i class=${i < N.i ? "d" : i === N.i ? "n" : ""}/>`)}</div>`}`; };
const dishW = {}; Object.keys(GAMES).forEach((k, i) => dishW[k] = ((i * 7) % 5 - 2) * .55);
// 每次畫面更新都重算，房主先點開再等人入座也會跟著變
const whyNot = (c, k, n = available(c.S).length) => { const d = GAMES[k]; return c.sess.mode === "solo" && NOBOT.includes(k) ? "這款要跟真人玩才有意思" : c.local && d.phones ? "這款要一人一支手機" : n < d.min ? `要 ${d.min} 個人才能玩` : ""; };
const menuKeys = Object.keys(GAMES);
function shortlist(c, minutes, mood, seats) {
  const n = seats > 0 ? seats : available(c.S).length;
  return menuKeys.filter(k => (!minutes || GAMES[k].mins <= minutes) && (!mood || catOf(k) === mood) && (seats === -1 || !whyNot(c, k, n)));
}
const plays = (c, k) => c.S.cnt[k] || (k === "deep" && Object.keys(c.S.dt || {}).length ? 1 : 0);
function lucky(c, keys) {
  const n = available(c.S).length, pool = keys.filter(k => k !== c.S.lob && !whyNot(c, k, n)), count = k => plays(c, k);
  const least = Math.min(...pool.map(count)), choices = pool.filter(k => count(k) === least);
  return choices[Math.floor(Math.random() * choices.length)];
}
function drawDish(c, keys) {
  if (!c.boss) return;
  const k = lucky(c, dishes(c.S, keys.filter(k => !whyNot(c,k)), c.sess.now()));
  if (!k || !c.boss) return;
  sfx("dice"); App.drawn = k; c.act("lob", k);
}
// 欠的酒，想到再還
const Owe = ({ c }) => { const n = !c.S.rcp && c.sess.mode !== "local" && c.P(c.me)?.owe; return n > 0 && html`<div class="owe"><p>你還欠 <b>${SIPS(n)}</b></p><button class="b red sm" onClick=${() => { sfx("gulp"); c.act("pay", n); toast(n > 1 ? `還了一口，剩 ${SIPS(n - 1)}` : "還清了，好漢"); }}>還一口</button></div>`; };
// 可先照預計人數看，開局仍依實到人數。
function Filters({ n, filters, change }) {
  const [minutes, mood, seats] = filters;
  return html`<div class="finder">
    <select aria-label="人數" value=${seats} onChange=${e => change([minutes, mood, +e.target.value])}><option value="0">這桌 ${n} 人</option><option value="-1">全部款式</option>${Array.from({ length: MAX - 1 }, (_, i) => html`<option value=${i + 2}>預計 ${i + 2} 人</option>`)}</select>
    <select aria-label="時間" value=${minutes} onChange=${e => change([+e.target.value, mood, seats])}><option value="0">不限時間</option>${[1,2,3,5,10].map(m => html`<option value=${m}>${m} 分內</option>`)}</select>
    <select aria-label="氣氛" value=${mood} onChange=${e => change([minutes, e.target.value, seats])}><option value="">所有氣氛</option>${CATS.map(q => html`<option value=${q.id}>${q.n}</option>`)}</select>
  </div>`;
}
function Lobby({ c }) {
  const S = c.S, n = available(c.S).length, w = {}; Object.values(S.wish).forEach(k => w[k] = (w[k] || 0) + 1); const why = k => whyNot(c, k, n);
  const room = c.sess.mode === "room", H = c.P(S.host), sug = Object.keys(w).filter(k => GAMES[k] && !why(k)).sort((a, b) => w[b] - w[a]).slice(0, 4);
  const scroll = useRef(), [filters, change] = useState([0, "", 0]), keys = shortlist(c, ...filters), ready = filters[2] ? keys.filter(k => !why(k)) : keys;
  const tip = filters[2] && ready.length < keys.length ? `目前能玩 ${ready.length} 款` : !c.boss ? "點一款推薦給房主" : room && n < 2 ? "按揪人分享連結，或讓朋友掃碼入座" : "點一款先看玩法";
  const role = room && H && html`<div class=${"hst" + (c.boss ? " me" : "")}><img src=${pic(H.av)} alt=""/><p><b>${c.boss ? "你是房主" : `房主是${c.raw(S.host)}`}</b><span>${c.boss ? "挑遊戲、按開始" : "等房主選，也可以推薦"}</span></p>${c.boss && n > 1 && html`<button class="lk" onClick=${() => { sfx("tap"); sheet("hostto"); }}>換人當</button>`}</div>${c.boss && sug.length > 0 && html`<div class="sug"><small>大家想玩</small>${sug.map(k => html`<button key=${k} onClick=${() => { sfx("card"); c.act("lob", k); }}>${GAMES[k].n}<b>${w[k]}</b></button>`)}</div>`}`;
  return html`<${Bar} c=${c} t="今晚玩什麼"/><div class="gap" data-stage></div><section class="lob"><${LawBar} c=${c}/>${c.sess.mode === "room" && html`<div class="inv"><div class="cd"><small>桌號，朋友輸入就能入座</small><strong>${S.code}</strong></div><${Ic} n="qr" l="顯示掃碼" on=${() => sheet("qr")}/><button class=${n > 1 ? "b pap sm" : "b sm"} style="width:auto;flex:0 0 auto" onClick=${() => { sfx("tap"); share(`來呼乾啦，桌號 ${S.code}`, out(S.code)); }}>揪人</button></div>`}
  <div class="scr" ref=${scroll}><${Owe} c=${c}/>${role}<${Regulars} c=${c}/><${Filters} n=${n} filters=${filters} change=${value => { change(value); scroll.current.scrollTop = 0; }}/>
  ${c.boss && n > 1 && ready.length > 0 && html`<button class="b rnd" onClick=${() => drawDish(c, ready)}>幫我挑一款<small>${course[pace(S,c.sess.now())]}</small></button>`}
  ${pace(S,c.sess.now()) >= 3 && html`<p class="nightLine">${pace(S,c.sess.now()) === 4 ? "最後聊一題？從桌邊選單結帳、存合照。" : "先喝水，吃兩口菜。等大家回來再挑。"}</p>`}
  <div class="menuNote">${keys.length} 款 · ${tip}</div>
  ${!keys.length && html`<button class="b pap sm" onClick=${() => change([0, "", -1])}>沒有符合的，查看全部 ${menuKeys.length} 款</button>`}
  <details class="sets" hidden=${!c.boss && !S.tame && !S.slow}><summary>${c.boss ? "合菜、團隊賽與作答設定" : "本桌設定"}</summary>${c.boss && html`<button class="cupb" disabled=${!c.boss || n < 2} onClick=${() => { sfx("ok"); c.act("cup", ["new"]); }}><b>團隊對抗賽</b><span>${n < 2 ? "要兩個人以上。" : c.boss ? "分兩隊、自己取隊名，用單挑和團體戰搶積分。" : "分兩隊搶積分，房主可以開賽。"}</span></button>`}${c.boss && html`<div class="sec"><h2>合菜</h2><p>${c.boss ? "幫你排好順序，一路玩到收據" : "房主可以一次點一套"}</p></div><div class="plans">${PLANS.map((p, i) => html`<button class="plan" disabled=${!c.boss || n < p.min} onClick=${() => { sfx("ok"); c.act("plan", i); }}><b>${p.n}</b><span>${pace(S,c.sess.now()) >= 3 ? pace(S,c.sess.now()) === 4 ? "只留最後兩道輕鬆的，吃完結帳。" : "今晚慢慢玩，只上猜心和聊天的菜。" : p.d}${n < p.min ? `要 ${p.min} 個人。` : ""}</span></button>`)}</div>`}
  ${(c.boss || S.tame || S.slow) && html`<div class="tog">${[["tame", "同事長輩在", "不抽感情、薪水、主管的題目"], ["slow", "慢慢來", "作答時間多一半，對戰不變"]].map(([k, t, d]) => html`<button key=${k} aria-pressed=${!!S[k]} disabled=${!c.boss} onClick=${() => { sfx("tap"); c.act(k, S[k] ? 0 : 1); }}><i></i><b>${t}</b><small>${d}</small></button>`)}</div>`}
  </details>${CATS.filter(q => keys.some(k => catOf(k) === q.id)).map(q => html`<div class="sec" id=${"cat-" + q.id}><h2>${q.n}</h2><p>${q.d}</p></div><div class="wall">${keys.filter(k => catOf(k) === q.id).map(k => { const d = GAMES[k], no = why(k); return html`<button key=${k} class=${`dish f-${q.id}${no ? " no" : ""}${S.wish[c.me] === k && !c.boss ? " want" : ""}`} style=${`--r:${dishW[k]}deg`} aria-label=${`${d.n}，${d.d}`} onClick=${() => { sfx("card"); if (no || !c.boss) return sheet("how", { k, pick: 1 }); c.act("lob", k); }}><${Mark} k=${k}/><b class=${[...d.n].length > 4 ? "l" : ""}>${d.n}</b><small>${no ? d.min > n ? d.min + " 人起" : "限其他模式" : d.mins + " 分鐘"}</small>${w[k] && html`<i>${w[k]}</i>`}</button>`; })}</div>`)}</div></section>`;
}
// 分隊。點隊伍自己加入；房主點名字可以幫別人換隊
const lone = (c, k) => teamMode(c.S, k) === "pick" && available(c.S).length >= teamMin(k) && sides(c.S).some(l => l.length < sideMin(k));
function Teams({ c, k }) {
  const m = teamMode(c.S, k); if (!m) return null; if (available(c.S).length < teamMin(k)) return html`<p class="c mt">${teamMin(k) > 3 ? "四" : "三"}個人以上才會分隊，現在先${GAMES[k].o[0]}。</p>`;
  if (m === "rand") return html`<p class="c mt">開打時隨機分成藍隊和紅隊，每局重新打散。輸的整隊喝。</p>`;
  return html`<${Cols} c=${c}/><p class="c mt">${lone(c, k) ? sideMin(k) > 1 ? "這款每隊至少要兩個人。" : "兩隊都要有人才能開始。" : ["tank", "dodge", "splash", "race2", "floor"].includes(k) ? "人少的那隊會補電腦，輸的整隊喝。" : k === "brow" ? "兩隊輪流猜，次數一樣多。輸的整隊喝。" : "人數不一樣沒關係，會用平均來比。輸的整隊喝。"}</p>`;
}
// 兩隊名單。房主點別人可以換隊，自己點「加入」
function Cols({ c, name }) {
  const L = sides(c.S), my = L.findIndex(l => l.includes(c.me));
  return html`<div class="tms mt">${L.map((l, s) => html`<div class=${"t" + s}>${name && (c.boss || my === s) ? html`<button class="tn" onClick=${() => { sfx("tap"); sheet("tn", { s }); }} aria-label=${`改${teamName(c.S, s)}的隊名`}><b>${teamName(c.S, s)}</b><em>改隊名</em></button>` : html`<b>${teamName(c.S, s)}</b>`}${l.map(i => c.boss && (i !== c.me || c.local) ? html`<button key=${i} aria-label=${`把${c.raw(i)}換到${teamName(c.S, 1 - s)}`} onClick=${() => { sfx("tap"); c.act("side", [i, 1 - s]); }}><img src=${pic(c.P(i).av)} alt=""/><span>${c.nm(i)}</span><em>換隊</em></button>` : html`<div key=${i} class=${i === c.me ? "me" : ""}><img src=${pic(c.P(i).av)} alt=""/><span>${c.nm(i)}</span></div>`)}${my !== s && !c.local && html`<button class="go" onClick=${() => { sfx("ok"); c.act("side", s); }}>我要這隊</button>`}</div>`)}</div>`;
}
// ═════ 團隊對抗賽 ═════
function TeamName({ c, s }) { const [n, set] = useState(c.S.cup.name[s]), v = clean(n, 8), dup = v === c.S.cup.name[1 - s], ok = () => { if (!v || dup) return; sfx("ok"); c.act("cup", ["name", [s, v]]); sheet(); }; return html`<label class="lab" for="tn">八個字以內，越囂張越好</label><input id="tn" class="in" maxlength="8" value=${n} autocomplete="off" onInput=${e => set(e.target.value)} onKeyDown=${e => e.key === "Enter" && !e.isComposing && ok()}/><button class="b mt" disabled=${!v || dup} onClick=${ok}>${dup ? "跟對手同名了" : "就叫這個"}</button>`; }
function Cup({ c }) {
  const C = c.S.cup, L = sides(c.S), my = L.findIndex(l => l.includes(c.me)), op = (o, v) => c.act("cup", [o, v]), ok = L.every(l => l.length), d = GAMES[C.k], duel = C.mode === "duel", last = C.log[C.log.length - 1];
  useEffect(() => { if (C.ph === "over") { sfx("win"); setTimeout(() => stage.cheer(), 300); } }, [C.ph]);
  const host = html`<div class="wait mt"><i><u/></i>等${c.raw(c.S.host)}${C.ph === "set" ? "開賽" : "按開打"}</div>`;
  const score = html`<div class="sb">${[0, 1].map(s => html`<div class=${"t" + s + (C.ph === "over" && C.win === s ? " win" : "")}><b>${C.name[s]}</b><strong key=${C.pt[s]}>${C.pt[s]}</strong><i><u style=${`width:${Math.min(100, C.pt[s] / C.to * 100)}%`}/></i></div>`)}</div>`;
  if (C.ph === "set") return html`<${Bar} c=${c} t="團隊對抗賽"/><div class="gap" data-stage></div><div class="pan"><p class="c">分好兩隊，取個隊名。單挑贏一分，團體戰贏兩分。</p><${Cols} c=${c} name=${1}/>${c.boss ? html`<button class="b pap sm mt" onClick=${() => { sfx("dice"); op("shuf"); }}>隨機打散</button><div class="seg mt" role="group" aria-label="先拿幾分獲勝">${CUP.to.map(n => html`<button aria-pressed=${C.to === n} onClick=${() => { sfx("tick"); op("to", n); }}>先拿 ${n} 分</button>`)}</div><button class="b mt stk" disabled=${!ok} onClick=${() => { sfx("ok"); op("ready"); }}>${ok ? "開賽" : "兩隊都要有人"}</button>` : html`<p class="c mt">先拿 ${C.to} 分的隊伍獲勝。</p>${host}`}</div>`;
  if (C.ph === "over") { const m = Object.entries(C.mvp).sort((a, b) => b[1] - a[1])[0]; return html`<${Bar} c=${c} t="分出勝負"/><div class="gap" data-stage></div><div class="pan c"><h2 style="font-size:42px">${C.name[C.win]}贏了</h2><p>${C.name[1 - C.win]}全隊喝兩口</p>${score}${m && html`<p class="mt"><b>${c.raw(m[0])}</b> 單挑贏最多，${m[1]} 場</p>`}<ul class="li">${C.log.map((x, i) => html`<li><span>${i + 1}　${GAMES[x.k]?.n || "收起來的遊戲"}${x.who ? `（${x.who.join(" 對 ")}）` : ""}</span><em>${x.p ? `${C.name[x.w]} +${x.p}` : "平手"}</em></li>`)}</ul>${c.boss ? html`<button class="b mt" onClick=${() => { sfx("ok"); op("again"); }}>不服，再比一場</button><div class="row mt"><button class="b pap sm" onClick=${() => { sfx("tap"); op("new"); }}>重新分隊</button><button class="b pap sm" onClick=${() => { sfx("back"); op("quit"); }}>回菜單</button></div>` : host}</div>`; }
  const rep = s => { const i = C.pair[s], can = L[s].length > 1 && (c.boss || my === s && i !== c.me); return html`<div class=${"t" + s}><img src=${pic(c.P(i)?.av)} alt=""/><b>${i ? c.nm(i) : "沒有人"}</b>${can && html`<button class="lk" onClick=${() => { sfx("tap"); c.boss ? sheet("rep", { s }) : op("rep", c.me); }}>${c.boss ? "換人" : "我上場"}</button>`}</div>`; };
  return html`<${Bar} c=${c} t=${`第 ${C.log.length + 1} 戰`}/>${score}<p class="goal">${last ? `上一戰${last.p ? `，${C.name[last.w]}拿 ${last.p} 分` : "平手"}。` : ""}先拿 ${C.to} 分獲勝</p><div class="gap" data-stage></div><div class="pan">${c.boss ? html`<div class="seg">${[["team", "團體戰　兩分"], ["duel", "單挑　一分"]].map(([m, t]) => html`<button aria-pressed=${C.mode === m} disabled=${m === "team" && available(c.S).length < 3} onClick=${() => { sfx("tick"); op("mode", m); }}>${t}</button>`)}</div>` : html`<p class="c">${duel ? "單挑，贏的隊拿一分" : "團體戰，贏的隊拿兩分"}</p>`}<h2 class="c mt" key=${C.k}>${d.n}</h2>${duel && html`<div class="rep mt">${rep(0)}<strong>對</strong>${rep(1)}</div>`}<div class="mt"><${Clip} k=${C.k}/></div>${c.local && d.lc && html`<p class="tip dk">${d.lc}</p>`}<ol class="how">${howSteps(d, c).map(h => html`<li>${h}</li>`)}</ol>${C.k === "tray" && html`<${TiltButton} c=${c}/>`}${c.boss ? html`<div class="foot go"><button class="b" disabled=${!ok} onClick=${() => { sfx("ok"); op("go"); }}>${ok ? "開打" : "有一隊沒人"}</button>${!ok && html`<button class="b pap" onClick=${() => { sfx("tap"); op("set"); }}>重新分隊</button>`}<button class="b pap" onClick=${() => { sfx("card"); op("lot"); }}>抽別款</button><button class="b pap" onClick=${() => { sfx("tap"); sheet("cupk"); }}>自己挑</button></div>` : host}</div>`;
}
function TiltButton({ c }) {
  const [busy, set] = useState(false);
  if (c.sess.screen || !needsTilt()) return null;
  return html`<button class="b pap mt" disabled=${busy} onClick=${async () => {
    set(true); const ok = await askTilt(); set(false);
    toast(ok ? "感應開好了" : "用手指拖就能玩");
  }}>打開平衡感應</button>`;
}
const howSteps = (d, c) => (d === GAMES.deep && c.local ? ["輪到的人先說，全場題就輪流聊。", "想接話就按「幫我追問」，不想答可以換題或換人。", "從暖場到打烊後，隨時能換杯。"] : d.how);
function Intro({ c }) {
  const k = c.S.lob, d = GAMES[k], N = c.S.plan, n = available(c.S).length;
  if (k === "water") return html`<${Bar} c=${c} t="中場休息"/><div class="gap" data-stage></div><div class="pan c"><h2>先喝一杯水</h2><p>吃點東西，去一下洗手間。人齊了再繼續。</p>${c.boss ? html`<button class="b blu mt" onClick=${() => { sfx("ok"); c.act("start"); }}>喝完了，上下一道</button>` : html`<div class="wait"><i><u/></i>等房主上菜</div>`}</div>`;
  return html`<${Bar} c=${c} t=${d.n}/><div class="gap" data-stage></div><div class="pan" key=${k}><${Clip} k=${k}/><p class="dishTime">${App.drawn === k && c.boss && n >= d.min ? `${n} 人能玩，今晚${plays(c, k) ? "玩過" : "還沒玩過"}` : `${d.min} 人起`}　約 ${d.mins} 分鐘</p><p style="font-weight:700">${d.d}</p>${d.wide && html`<p class="rot"><svg viewBox="0 0 24 24"><rect x="3" y="9" width="18" height="10.500" rx="2.200"/><path d="M8 5.500a7 7 0 0 1 7.500-1.200M15.800 1.800v2.700h-2.700"/></svg>${["brawl", "gun", "tag", "seat", "race2"].includes(k) ? "這款打橫玩，開打後畫面會自己轉過去" : "手機橫著拿，看得更遠"}</p>`}${c.local && d.lc && html`<p class="tip dk">${d.lc}</p>`}<ol class="how">${howSteps(d, c).map(h => html`<li>${h}</li>`)}</ol>${k === "tray" && html`<${TiltButton} c=${c}/>`}${d.o && html`<div class="seg mt">${d.o.map((o, i) => html`<button aria-pressed=${(c.S.opt[k] || 0) === i} disabled=${!c.boss} onClick=${() => { sfx("tick"); c.act("opt", i); }}>${o}</button>`)}</div>`}${d.oh?.[c.S.opt[k] || 0] && html`<${Oh} key=${c.S.opt[k]} t=${d.oh[c.S.opt[k]]}/>`}${d.fill && c.S.opt[k] === 3 && n < 4 ? html`<p class="c mt">電腦上場當對手，不佔名次也不用喝。</p>` : ""}<${Teams} c=${c} k=${k}/>${n < d.min ? html`<p class="tip dk mt">還差 ${d.min - n} 個人才能開始。</p>` : ""}<div class="foot go">${c.boss ? html`<button class="b" disabled=${n < d.min || lone(c, k)} onClick=${() => { sfx("ok"); c.act("start"); }}>${N ? `上菜，${N.p[N.i][1]} 回合` : "開始"}</button>${!N && menuKeys.some(x => x !== k && !whyNot(c, x, n)) && html`<button class="b pap" onClick=${() => { drawDish(c, menuKeys); }}>抽別款</button>`}` : html`<div class="wait"><i><u/></i>先看玩法，等${c.raw(c.S.host)}按開始</div>`}</div></div>`;
}
const Pass = ({ c, ok }) => html`<div class="gap" data-stage></div><div class="pan c"><img src=${pic(c.P(c.me)?.av)} alt="" style="width:92px;height:92px"/><p>手機交給</p><h2 style="font-size:50px">${c.raw(c.me)}</h2><p>其他人先不要偷看</p><button class="b mt" onClick=${() => { sfx("card"); ok(); }}>我是${c.raw(c.me)}，打開</button></div>`;
// 對戰和比分數的遊戲，結束時先停在場上兩秒，看清楚最後發生什麼事，再換結算頁
const HOLD = 2200, holds = k => GAMES[k]?.f === "arcade" && !["timer", "react"].includes(k);
const FINISH = { brawl: "時間到，數瓶蓋", gun: "分出勝負", tank: "分出勝負", sumo: "時間到，算分數", splash: "分出勝負", floor: "分出勝負", dodge: "分出勝負", race2: "看看誰先到", tag: "分出勝負", seat: "分出勝負", snake: "分出勝負", tug: "分出勝負", shout: "廚房打烊" };
// 只在公開階段配音，隱藏動作不依答案選音色
const reveal = { fib: "seal", spy: "card", stroke: "seal", draw: "settle", cipher: "seal", chain: "card", letter: "card", know: "ding", wave: "settle", timer: "settle" };
const resultDelay = { far: 1500, fib: 1650, bowl: 1450, spy: 740, liar: 430, sheep: 950, mine: 660 };
function useShow(c, stay) {
  const { S, g, sess } = c, k = S.game, end = g.ph === "end";
  const flat = document.documentElement.classList.contains("no3d");
  const last = useRef(null);
  useEffect(() => {
    const before = last.current;
    last.current = { k, op: g.op?.length, card: g.c, cup: g.k };
    if (g.void || stay || sess.now() - g.since > (holds(k) ? HOLD + 700 : 850)) return;
    const timers = [], at = (ms, name, pulse) => {
      timers.push(setTimeout(() => {
        if (name) sfx(name);
        if (pulse && !sess.screen) buzz(pulse);
      }, ms));
    };
    if (g.ph === "show" && (k === "chain" || k === "letter")) at(0, "card");
    if (k === "stroke" && g.ph === "guess") at(150, "seal");
    if (k === "spy" && g.ph === "out") {
      pauseBand(920); at(90, "card"); at(740, "seal", "result");
    }
    if (flat && k === "mine" && before?.k === k && g.op?.length > before.op) {
      const bad = g.hit?.includes(g.op[g.op.length - 1]);
      pauseBand(680); at(0, "cap"); if (bad) at(230, "spray", "burst");
    }
    if (k === "king" && g.c != null && g.c !== before?.card) {
      pauseBand(560);
      if (flat) at(60, "card");
    }
    if (flat && k === "liar" && !end && before?.cup !== g.k && g.d?.[c.me]) {
      const shake = before?.k === k;
      if (shake) at(0, "shake");
      at(shake ? 1250 : 300, "cup");
    }
    if (k === "gate" && g.ph === "flip") {
      pauseBand(2050);
      if (flat) { at(70, "card"); at(1620, "whoosh"); at(1790, g.out === "in" ? "goal" : "slam", "result"); }
    }
    if (k === "bottle" && g.ph === "spin") {
      if (flat) { at(0, "whoosh"); at(3900, "ding", "call"); }
      timers.push(setTimeout(() => pauseBand(740), 3420));
    }
    if (k === "sheep" && g.ph === "flip" && g.last) {
      const t = 700 + g.last.n * 620;
      pauseBand(t + 180);
      if (flat) {
        for (let i = 0; i < g.last.n; i++) at(550 + i * 620, "dish");
        at(t, g.lie ? "slam" : "seal", "result");
      }
    }
    if (k === "shrimp" && g.ph === "race") {
      if (!flat && g.hands?.some(a => a[1] < 0)) at(520, "splash");
      if (g.leg >= g.legs) timers.push(setTimeout(() => pauseBand(920), 3120));
    }
    if (end) {
      const votes = k === "never" || k === "minor" || k === "likely" && (!g.vd || g.vd === "tie" || Object.keys(g.jr || {}).length);
      const delay = votes ? 2300 : k === "sneak" ? SIPWAIT.sneak(g) - 1000 : resultDelay[k] || 250;
      pauseBand(delay + 540);
      if (flat && k === "bomb") at(120, "boom", "burst");
      if (flat && k === "sheep") at(870, "gulp", "result");
      if (k === "sneak") at(delay, "seal", "result");
      if (flat && k === "liar") at(0, "cup");
      if (reveal[k]) at(k === "spy" ? 60 : delay, reveal[k], "hit");
      timers.push(setTimeout(() => {
        stage.result(g);
        if (votes || k === "bomb" || c.local) return;
        if (g.lose?.includes(c.me)) sfx("loss");
        else if (g.podiumWins?.includes(c.me)) sfx("win");
      }, delay + (reveal[k] ? 220 : 0)));
    }
    return () => timers.forEach(h => clearTimeout(h));
  }, [k, g.r, stay, flat]);
}
function useHold(c) {
  const keep = useRef(null), K0 = c.S.game, G0 = c.g || {};
  if (holds(K0)) { if (G0.ph === "play" || G0.ph === "aim" || G0.ph === "roll") keep.current = { c, k: K0 }; else if (G0.ph !== "end") keep.current = null; } else keep.current = null;
  const z = keep.current, stay = !!z && G0.ph === "end" && !G0.void && z.k === K0 && z.done !== G0.r;
  useEffect(() => { if (!stay) return; pauseBand(HOLD + 500); sfx("finish"); const h = setTimeout(() => { z.done = G0.r; upd(); /* 整頁重算，桌子才會回來 */ }, HOLD); return () => clearTimeout(h); }, [stay && G0.r]);
  useShow(c, stay);
  if (stay) c = { ...z.c, over: FINISH[K0] || "大家都玩完了，算成績", sess: c.sess };
  return c;
}
function Play({ c }) {
  c = useHold(c);
  const g = c.g, k = c.S.game, V = VIEW[k], sec = c.local && HAND[k]?.includes(g.ph), key = g.r + g.ph + c.me + (k === "letter" ? g.i : ""); if (sec && App.ack !== key) { stage.hide = 1; return html`<${Bar} c=${c} t=${GAMES[k].n}/><${Pass} key=${key} c=${c} ok=${() => { App.ack = key; upd(); }}/>`; }
  const watch = c.S.bench?.includes(c.me);
  const view = watch ? { ...c, sess: Object.assign(Object.create(c.sess), { screen: true }) } : c;
  const slim = GAMES[k].cv ? g.ph !== "end" : (GAMES[k].live || GAMES[k].score) && (g.ph === "play" || g.ph === "count"); return html`<${Bar} c=${c} t=${GAMES[k].n} slim=${slim}/>${watch && html`<p class="tip c">這局先觀戰，下一局一起玩</p>`}<${V} key=${k} ...${view}/>`;
}
const drank = p => Math.max(0, p.sips - (p.owe || 0)); // 欠著的還沒喝，不算
const groupKey = ps => {
  const names = ps.map(p => p.name).sort();
  return names.length >= 3 && new Set(names).size === names.length ? JSON.stringify(names) : "";
};
function remember(c, d) {
  if (c.sess.mode === "solo" || c.sess.fan || c.sess.screen) return;
  const key = groupKey(d.players.filter(p => p.rounds)), rival = d.aw?.find(a => a[0] === "今晚宿敵");
  const title = d.aw?.find(a => a[0] !== "今晚最經典");
  if (!key || !title) return;
  const line = rival ? "上回宿敵 " + rival[1] + "，今天坐對面？" : "上回「" + title[0] + "」" + title[1] + " 也來了";
  const old = store.get("regulars", []);
  store.set("regulars", [{key,line,at:d.at}, ...old.filter(x => x.key !== key)].slice(0,6));
}
function Regulars({ c }) {
  if (c.sess.mode === "solo" || c.sess.fan || c.sess.screen || Object.keys(c.S.cnt).length) return null;
  const key = groupKey(c.S.players.filter(p => p.on));
  const match = key && store.get("regulars", []).find(x => x.key === key && x.at <= c.S.at);
  return match ? html`<p class="nightLine">${match.line}</p>` : null;
}
function Receipt({ d, foot, screen }) {
  const ps = d.players, notes = d.aw || [], feature = a => ["今晚最經典","今晚宿敵"].includes(a[0]);
  const stars = notes.filter(feature), awards = notes.filter(a => !feature(a));
  const group = ps.length && ps.length <= 12 && stage.ok && shot.ready() ? shot.group(ps.map(p => p.av)) : "";
  const save = async e => {
    const el = e.currentTarget, { keep } = await import("./keep.js");
    if (!el.isConnected) return;
    keep({t:"今晚這桌", bill:d, group, pic, stars, awards}, el);
  };
  return html`<article class="rc">
    <header class="billHead"><h2>呼乾啦</h2><b>今晚共 ${ps.length} 人</b></header>
    ${ps.length > 0 && html`<figure class="souvenir">${group ? html`<img class="gp" src=${group} alt="今晚的合照"/>` : html`<div class="lineup">${ps.map(p => html`<img src=${pic(p.av)} alt=${p.name}/> `)}</div>`}<figcaption>這桌，下次還要坐一起</figcaption></figure>`}
    <p class="c">${fmt(d.at)}${d.code ? "　桌號 " + d.code : ""}</p>
    ${stars.map(([t,n,x]) => html`<section class="billStory"><small>${t}</small><b>${n}</b><p>${x}</p></section>`)}
    ${!screen && ps.length > 0 && html`<button class="b pap sm mt" onClick=${save}>合照和收據存成圖片</button>`}
    ${awards.length > 0 && html`<hr/>${awards.map(([t,n,x]) => html`<div class="billAward"><b>${n}</b><strong>${t}</strong><small>${x}</small></div>`)}`}
    ${d.games?.length > 0 && html`<hr/>${d.games.map(([n,x]) => html`<div class="ln"><span>${n}</span><span>${x} 局</span></div>`)}`}
    <hr/>${ps.filter(p => p.rounds || p.sips || p.wins).map(p => html`<div class="ln"><b class="wh"><img src=${pic(p.av)} alt=""/>${p.name}</b><span>贏 ${p.wins}　記 ${drank(p)} 口${p.owe > 0 ? "，欠 " + p.owe + " 口" : ""}</span></div>`)}
    ${d.cups?.length > 0 && html`<hr/>${d.cups.map(x => html`<div class="ln"><b>${x.name[0]} 對 ${x.name[1]}</b><span>${x.pt[0]} 比 ${x.pt[1]}</span></div>`)}`}
    ${d.q && html`<hr/><p class="c">散會前，每個人回答這一題</p><p class="tq">${d.q}</p>`}
    <hr/><p class="c">回家前多喝水。喝酒不開車。</p></article>${foot}`;
}
function Bill({ c }) { const S = c.S, R = S.rcp, d = { at: R.at, code: S.code, aw: R.aw, cups: R.cups, q: R.q, players: S.players.filter(p => p.rounds || p.on), games: Object.entries(S.cnt).filter(([k]) => has(k)).map(([k, x]) => [GAMES[k].n, x]) }; useEffect(() => { remember(c,d); sfx("card"); if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; const h = setTimeout(() => stage.cheer(), 700); return () => clearTimeout(h); }, []);
  return html`<${Bar} c=${c} t="今晚的收據"/><${Receipt} screen=${c.sess.screen} d=${d} foot=${html`<div class="home" style="padding-top:4px"><div class="row">${c.sess.mode === "room" && html`<button class="b pap" onClick=${() => share("我們今晚的收據", out("r/" + R.id))}>分享收據</button>`}${c.boss ? html`<button class="b" onClick=${() => { sfx("ok"); c.act("fresh"); }}>再開新的一晚</button>` : html`<button class="b drk" onClick=${() => stand()}>離席</button>`}</div></div>`}/>`; }
const Night = () => { const d = App.night; return html`<div class="bar"><${Ic} n="back" l="回首頁" on=${() => { App.page = "home"; App.night = null; history.replaceState(null, "", location.pathname + location.search); upd(); }}/><h1>那一晚的收據</h1></div>${d === "none" ? html`<div class="gap" data-stage></div><div class="pan c"><h2>找不到這張收據</h2><p>連結可能少複製了幾個字。</p></div>` : !d ? html`<div class="gap" data-stage></div><div class="wait" style="color:var(--cream);padding-bottom:40px"><i><u/></i>翻箱倒櫃中</div>` : html`<${Receipt} d=${d} foot=${html`<div class="home"><button class="b" onClick=${() => { App.page = "home"; App.night = null; history.replaceState(null, "", location.pathname + location.search); upd(); }}>我們也來開一桌</button></div>`}/>`}`; };

// ═════ 抽屜 ═════
const Sheet = ({ t, children, lock: L }) => html`<div class="veil" onClick=${() => !L && sheet()}/><div class="sheet" role="dialog" aria-label=${t}>${App.toast && html`<div class="toast" role="status">${App.toast}</div>`}<div class="hd"><h2>${t}</h2><${Ic} n="close" l="關閉" on=${() => sheet()}/></div>${children}</div>`;
// 捏人：上面是會動的本人，下面一次改一樣
const TABS = [...PARTS.map((p, i) => ({ ...p, i: i + 2 })), { k: "drink", n: "喝什麼" }];
const Thumb = ({ av, k }) => { const [u, set] = useState(""), sig = av.join(); useEffect(() => { let on = 1; const q = Thumb.q = (Thumb.q || Promise.resolve()).then(() => on && new Promise(ok => requestAnimationFrame(() => { on && set(k === "wear" ? shot.body(av, 160) : shot(av, 144)); ok(); }))); void q; return () => { on = 0; }; }, [sig]); return html`<img src=${u || "data:,"} style=${u ? "" : "visibility:hidden"} alt=""/>`; };
function MeForm({ then }) {
  const [n, setN] = useState(me.name), [av, setA] = useState(() => lookOf(me.av)), [tab, setT] = useState(0), cv = useRef(), cur = useRef(av), box = useRef(), live = shot.ready(); cur.current = av; useEffect(() => live ? shot.show(cv.current, () => cur.current) : undefined, [live]); useEffect(() => { box.current?.scrollTo?.(0, 0); }, [tab]);
  const ok = () => { const v = clean(n, 8); if (!v) return toast("取個名字，朋友才認得你"); me.name = v; me.av = av; saveMe(); seatSig = scene === "home" ? "" : seatSig; sfx("join"); sheet(); then?.(); }, t = TABS[tab], put = (i, v, s = "tap") => { sfx(s); setA(av.map((x, j) => j === i ? v : x)); }, on = (i, v) => av.map((x, j) => j === i ? v : x);
  return html`<div class="fig"><div class="figv">${live ? html`<canvas ref=${cv} aria-label="你現在的樣子，左右拖可以轉"></canvas>` : html`<img src=${shot(av)} alt="你現在的樣子"/>`}<button class="b pap sm dice" onClick=${() => { sfx("dice"); setA(randLook()); }}>隨機換一個</button></div><div class="figo"><label class="lab" for="nm">桌上的人怎麼叫你</label><input id="nm" class="in" maxlength="8" value=${n} placeholder="暱稱，最多八個字" autocomplete="off" onInput=${e => setN(e.target.value)} onKeyDown=${e => e.key === "Enter" && !e.isComposing && ok()}/><div class="figt" role="tablist">${TABS.map((p, i) => html`<button role="tab" aria-selected=${tab === i} onClick=${() => { sfx("tap"); setT(i); }}>${p.n}</button>`)}</div><div class="figg" ref=${box}>${t.k === "drink" ? html`<div class="vs">${VESSELS.map((_, i) => html`<button aria-label=${VN[i]} aria-pressed=${av[0] === i} onClick=${() => put(0, i, "clink")}><img src=${shot.cup([i, av[1]])} alt=""/></button>`)}</div><div class="seg mt" style="flex-wrap:wrap">${DRINKS.map((_, i) => html`<button style="flex:1 0 22%" aria-pressed=${av[1] === i} onClick=${() => put(1, i, "pour")}>${DN[i]}</button>`)}</div>` : t.c ? html`<div class="sw">${t.o.map((o, i) => html`<button key=${t.k + i} aria-pressed=${av[t.i] === i} onClick=${() => put(t.i, i)}><i style=${`background:${t.c[i]}`}/><span>${o}</span></button>`)}</div>` : html`<div class="vs">${t.o.map((o, i) => html`<button key=${t.k + i} aria-label=${o} aria-pressed=${av[t.i] === i} onClick=${() => put(t.i, i)}><${Thumb} av=${t.k === "hair" ? on(t.i, i).map((x, j) => j === 7 ? 0 : x) : on(t.i, i)} k=${t.k}/><span>${o}</span></button>`)}</div>`}</div><div class="figs"><button class="b" onClick=${ok}>${then ? "用這個造型入座" : "存起來"}</button></div></div></div>`;
}
function Names() { const [L, set] = useState([...NAMES]), v = L.map(x => clean(x, 8)).filter(Boolean); return html`<p>輪到誰，畫面就會叫誰接手機。</p><div class="col mt">${L.map((n, i) => html`<div class="join"><input class="in" maxlength="8" placeholder=${`第 ${i + 1} 個人`} aria-label=${`第 ${i + 1} 個人的名字`} value=${n} onInput=${e => set(L.map((x, j) => j === i ? e.target.value : x))}/>${L.length > 2 && html`<${Ic} n="close" l="拿掉這個人" on=${() => set(L.filter((_, j) => j !== i))}/>`}</div>`)}</div>${L.length < MAX && html`<button class="b pap sm mt" onClick=${() => { sfx("tap"); set([...L, ""]); }}>多一張椅子</button>`}<button class="b mt" disabled=${v.length < 2 || new Set(v).size < v.length} onClick=${() => { sfx("ok"); localGo(v); }}>${new Set(v).size < v.length ? "有人同名" : v.length < 2 ? "至少兩個人" : `${v.length} 個人，開始`}</button>`; }
function Prof() {
  const [d, set] = useState(null); useEffect(() => { if (me.name) api("/me", {}).then(set, () => set("err")); }, []); if (!me.name) return html`<${MeForm}/>`; const B = d?.best || {}, bests = [["react", "搶杯最快", "毫秒"], ["run", "走最遠", "公尺"], ["stack", "疊最高", "層"], ["rush", "手忙腳亂", "分"], ["roach", "打蟑螂", "分"], ["catch", "接毛豆", "分"], ["bang", "敲碗", "分"], ["brawl", "一場打倒", "人"], ["sumo", "一場撞下", "人"]].filter(x => B[x[0]] !== undefined);
  return html`<div class="row" style="align-items:center"><img src=${pic(me.av)} alt="" style="flex:0 0 84px;height:84px"/><div><h3 style="margin:0;font-size:30px">${me.name}</h3><button class="lk" style="color:var(--red);padding:0" onClick=${() => sheet("me", {})}>換名字或長相</button></div></div>${!d ? html`<div class="wait"><i><u/></i>翻帳本</div>` : d === "err" ? html`<p class="mt">現在連不上伺服器，紀錄晚點再看。</p>` : html`<div class="stat"><div><strong>${d.nights}</strong><span>晚</span></div><div><strong>${d.wins}</strong><span>贏的局</span></div><div><strong>${d.sips}</strong><span>喝的口</span></div></div>${bests.length > 0 && html`<h3>最佳紀錄</h3><ul class="li">${bests.map(([k, n, u]) => html`<li><span>${n}</span><em>${B[k]} ${u}</em></li>`)}</ul>`}${d.mates.length > 0 && html`<h3>最常同桌</h3><ul class="li">${d.mates.map(m => html`<li><img class="cup" src=${pic(m.av)} alt=""/><span>${m.name}</span><em>${m.n} 晚</em></li>`)}</ul>`}<h3>最近幾晚</h3>${d.log.length ? html`<ul class="li">${d.log.map(n => html`<li><span>${fmt(n.at)}　${n.who.join("、")}</span><button class="lk" style="color:var(--red)" onClick=${() => { sheet(); location.hash = "r/" + n.id; }}>收據</button></li>`)}</ul>` : html`<p>還沒有。玩完按「結帳」，收據就會收在這裡。</p>`}<h3>我的題庫</h3>${d.packs.length ? html`<ul class="li">${d.packs.map(p => html`<li><span>${p.title}</span><em style="letter-spacing:.08em">${p.code}</em><button class="lk" onClick=${() => sheet("delpack", p)}>刪除</button></li>`)}</ul>` : html`<p>寫一份只有你們懂的題目，在桌上輸入代碼就能用。</p>`}<button class="b pap sm mt" onClick=${() => { sfx("tap"); sheet("pack", {}); }}>寫一份題庫</button>`}`;
}
function Pack() { const [k, setK] = useState(0), [t, setT] = useState(""), [x, setX] = useState(""), [done, setD] = useState(null), busy = useRef(0), L = [...new Set(x.split("\n").map(s => clean(s, PK[k][0] === "draw" ? 12 : 60)).filter(Boolean))].slice(0, 100), go = () => { if (busy.current) return; busy.current = 1; api("/pack", { title: t, kind: PK[k][0], items: L }).then(r => { sfx("win"); setD(r.code); }, e => toast(e.code === "limit" ? "最多存 20 份，先刪掉一份" : "沒存成功，再按一次")).finally(() => busy.current = 0); };
  if (done) return html`<p>房主在桌邊選單輸入這個代碼，「${PK[k][1]}」就會先抽你寫的題目。</p><div class="c num mt" style="font-size:62px;letter-spacing:.1em;color:var(--red)">${done}</div><button class="b mt2" onClick=${() => sheet("prof")}>好</button>`;
  return html`<p class="lab mt">哪款遊戲的題目</p><div class="pk">${PK.map((p, i) => html`<button class="o" style="font-size:15px" aria-pressed=${k === i} onClick=${() => { sfx("tick"); setK(i); }}>${p[1]}</button>`)}</div><label class="lab mt2" for="pt">題庫名字</label><input id="pt" class="in" maxlength="16" placeholder="例：大學室友專用" value=${t} onInput=${e => setT(e.target.value)}/><label class="lab mt2" for="px">一行一題，至少三題</label><textarea id="px" class="in" rows="6" placeholder=${PK[k][2]} value=${x} onInput=${e => setX(e.target.value)}/><button class="b mt" disabled=${L.length < 3 || !t.trim()} onClick=${go}>${L.length ? `存 ${L.length} 題` : "存起來"}</button>`; }
function Menu({ c }) {
  const S = c.S, [mu, setM] = useState(isMuted()), [code, setC] = useState(""), d = GAMES[S.game || S.lob];
  return html`<div class="col">${c.boss && S.game && S.g?.ph !== "end" && html`<button class="b pap" onClick=${() => sheet("stop")}>${S.cup ? "這一戰不算，回比分板" : "不玩這局，回菜單"}</button>`}${c.boss && S.cup && html`<button class="b pap" onClick=${() => sheet("cupq")}>結束對抗賽</button>`}${c.boss && S.plan && html`<button class="b pap" onClick=${() => sheet("skipq", { i: c.S.plan.i })}>跳過這道菜</button>`}${c.boss && !S.rcp && (Object.keys(S.cnt).length > 0 || S.game === "deep" || Object.keys(S.dt || {}).length > 0) && html`<button class="b" onClick=${() => sheet("billq")}>結帳，印收據</button>`}<div class="mnu"><button class="b pap" onClick=${() => { const v = !mu; setMuted(v); setM(v); if (v) Mc.hush(); if (!v) sfx("clink"); }}>${mu ? "打開聲音" : "關掉聲音"}</button>${!mu && html`<button class="b pap" onClick=${() => { setMusic(!hasMusic()); sfx("tap"); upd(); }}>${hasMusic() ? "關掉配樂" : "打開配樂"}</button>`}${!mu && Mc.mine(c.sess) && Mc.canTalk() && html`<button class="b pap" onClick=${() => { Mc.setHost(!Mc.hostOn(c.sess)); Mc.hello(c.sess); upd(); }}>${Mc.hostOn(c.sess) ? "請主持人安靜" : "請主持人唸題目"}</button>`}${c.sess.mode === "room" && html`<button class="b pap" onClick=${() => sheet("cast")}>投到電視</button>`}</div></div><${LawBar} c=${c}/><${Owe} c=${c}/>${!c.local && !c.sess.fan && html`<button class="b pap sm dryb" aria-pressed=${!!c.P(c.me)?.dry} onClick=${() => { const v = !c.P(c.me)?.dry; c.act("dry", v ? 1 : 0); sfx("tap"); toast(v ? "好，輪到你就喝飲料" : "回到喝酒那邊了"); }}>${c.P(c.me)?.dry ? "今晚不喝酒：開" : "我今晚不喝酒"}<small>${c.P(c.me)?.dry ? "照樣一起玩，輪到你就喝飲料" : "照玩，輪到就喝飲料，大家都看得到"}</small></button>`}${S.game && d && html`<h3>${d.n}怎麼玩</h3>${c.local && d.lc && html`<p class="tip dk">${d.lc}</p>`}<ol class="how">${howSteps(d, c).map(h => html`<li>${h}</li>`)}</ol>`}${c.sess.mode === "room" && html`<h3>觀眾席${c.sess.fans.n ? `　${c.sess.fans.n} 人` : ""}</h3><p>不玩的人也能用手機看整局、猜誰會喝。</p><button class="b pap sm" onClick=${() => { sfx("tap"); share("來看我們玩，不用下場", out("fan/" + c.S.code)); }}>傳觀眾席連結</button>`}<h3>同桌的人</h3>${twins(c).map(L => html`<button class="b pap sm" onClick=${() => sheet("sameq", L)}>${L[0].name}換手機了？接回他的紀錄</button>`)}<ul class="li">${S.players.filter(p => p.on).map(p => html`<li><img class="cup" src=${pic(p.av)} alt=""/><span>${p.name}${p.id === S.host && c.sess.mode === "room" ? "（房主）" : ""}${p.dry ? "（喝飲料）" : ""}${p.off ? "（斷線）" : ""}</span><em>${drank(p)} 口${p.owe > 0 ? `，欠 ${p.owe}` : ""}</em>${c.boss && c.sess.mode === "room" && p.id !== c.me && html`<button class="lk" onClick=${() => sheet("hostq", p)}>換他當房主</button><button class="lk" onClick=${() => sheet("kick", p)}>請離席</button>`}</li>`)}</ul>${c.boss && c.sess.mode === "room" && html`<h3>自訂題庫</h3>${S.pack ? html`<div class="row" style="align-items:center"><p>正在用「${S.pack.title}」，${S.pack.n} 題</p><button class="b pap sm" style="flex:0 0 96px" onClick=${() => c.act("pack", null)}>不用了</button></div>` : html`<div class="join"><input class="in" maxlength="6" placeholder="六碼代碼" aria-label="題庫代碼" autocapitalize="characters" value=${code} onInput=${e => setC(e.target.value.toUpperCase())}/><button class="b pap" disabled=${code.length !== 6} onClick=${() => { c.act("pack", code); setC(""); }}>使用</button></div>`}`}<button class="b red sm mt2" onClick=${() => sheet("bye")}>離席</button>`;
}
const Ask = ({ t, p, y, on }) => html`<${Sheet} t=${t}><p>${p}</p><div class="row mt2"><button class="b pap" onClick=${() => { sfx("back"); sheet(); }}>算了</button><button class="b red" onClick=${() => { sfx("ok"); sheet(); on(); }}>${y}</button></div><//>`;
function Sheets({ c }) {
  const { n, p } = App.sheet || {}; useEffect(() => { const f = e => e.key === "Escape" && sheet(); if (n) addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, [n]); if (!n) return null;
  if (n === "me") return html`<${Sheet} t=${p.t || (p.then ? "先取名捏人" : "名字和長相")}><${MeForm} then=${p.then}/><//>`; if (n === "names") return html`<${Sheet} t="今晚有誰"><${Names}/><//>`; if (n === "prof") return html`<${Sheet} t=${me.name ? "我的帳本" : "先取名捏人"}><${Prof}/><//>`; if (n === "pack") return html`<${Sheet} t="寫題庫"><${Pack}/><//>`;
  if (n === "delpack") return html`<${Ask} t=${`刪掉「${p.title}」？`} p="代碼會失效，題目也拿不回來。" y="刪掉" on=${() => api("/pack/delete", { code: p.code }).then(() => sheet("prof"), () => toast("沒刪成功，再試一次"))}/>`; if (n === "tv") return html`<${Sheet} t="當大螢幕"><${TvAsk}/><//>`; if (n === "full") return html`<${Sheet} t="這桌坐滿了"><p>${MAX} 個位子都有人。你可以先坐觀眾席：手機上看整局、猜下一個誰喝、跟大家喊話，有些遊戲還能投票。</p><button class="b mt" onClick=${() => { sfx("ok"); joinFan(p.code); }}>坐觀眾席</button><button class="b pap sm mt" onClick=${() => { sheet(); joinRoom(p.code); }}>再試一次入座</button><//>`; if (!c) return null;
  if (n === "how") { const d = GAMES[p.k], w = c.S.wish[c.me] === p.k, no = p.pick && whyNot(c, p.k); return html`<${Sheet} t=${d.n}>${p.pick && html`<${Clip} k=${p.k}/>`}<p class="dishTime">${d.min} 人起　約 ${d.mins} 分鐘</p><p style="font-weight:700">${d.d}</p>${c.local && d.lc && html`<p class="tip dk">${d.lc}</p>`}<ol class="how">${howSteps(d, c).map(h => html`<li>${h}</li>`)}</ol>${p.pick ? no ? html`<p class="tip dk">${no}</p>` : c.boss ? html`<button class="b mt" onClick=${() => { sfx("ok"); sheet(); c.act("lob", p.k); }}>就玩這款</button>` : html`<button class="b mt" onClick=${() => { c.act("wish", w ? null : p.k); sheet(); toast(w ? `收回「${d.n}」的建議` : `跟${c.raw(c.S.host)}建議了「${d.n}」`); }}>${w ? "收回建議" : "跟房主建議這款"}</button>` : html`<button class="b mt" onClick=${() => sheet()}>知道了，繼續玩</button>`}<//>`; }
  if (n === "hostq") return html`<${Ask} t=${`讓${p.name}當房主？`} p="之後挑遊戲、開始和結帳都由他按。想拿回來要請他換你。" y="換他當" on=${() => { c.act("host", p.id); toast(`${p.name} 現在是房主`); }}/>`;
  if (n === "sameq") return html`<${Ask} t=${`${p[0].name}換手機了？`} p=${`把${p[0].name}今晚的口數和輸贏，接到${p[1].name}這支手機上。接了就分不開。`} y="是同一個人" on=${() => c.act("same", [p[0].id, p[1].id])}/>`;
  if (n === "cupq") return html`<${Ask} t="結束對抗賽？" p="比分不會保留。想留下比分，請從選單按結帳。" y="結束" on=${() => { c.act("cup", ["quit"]); }}/>`;
  if (n === "tn" && c.S.cup) return html`<${Sheet} t="取隊名"><${TeamName} c=${c} s=${p.s}/><//>`;
  if (n === "rep" && c.S.cup) return html`<${Sheet} t=${`${c.S.cup.name[p.s]}派誰上場`}><div class="pk mt">${sides(c.S)[p.s].map(i => html`<button class="o" key=${i} aria-pressed=${c.S.cup.pair[p.s] === i} onClick=${() => { sfx("ok"); c.act("cup", ["rep", i]); sheet(); }}><img class="cup" src=${pic(c.P(i)?.av)} alt=""/>${c.nm(i)}</button>`)}</div><//>`;
  if (n === "cupk" && c.S.cup) return html`<${Sheet} t="這一戰比什麼"><div class="pk w mt">${cupPool(c.S).map(k => html`<button class="o col2" key=${k} aria-pressed=${c.S.cup.k === k} onClick=${() => { sfx("ok"); c.act("cup", ["game", k]); sheet(); }}>${GAMES[k].n}<em>${GAMES[k].d}</em></button>`)}</div><//>`;
  if (n === "law") return html`<${Sheet} t="今晚規矩"><${LawSheet} c=${c} close=${() => sheet()}/><//>`; if (n === "guess") return html`<${Sheet} t="下一個誰會喝"><p>猜中加一分，只有他一個人喝就加兩分。喝之前三秒內才改的，留到下一次算。</p><div class="fgx mt">${c.ids.map(i => html`<button class="o" key=${i} aria-pressed=${c.sess.my?.pick === i} onClick=${() => { sfx("ok"); c.sess.send({ t: "pick", p: i }); sheet(); }}><img src=${pic(c.P(i)?.av)} alt=""/><span>${c.raw(i)}</span></button>`)}</div><${Ranks} F=${c.sess.fans}/><//>`;
  if (n === "hostto") return html`<${Sheet} t="換誰當房主"><p>交出去以後，遊戲和設定就由他決定。</p><div class="sgl mt">${c.S.players.filter(p => p.on && !p.bot && !p.off && p.id !== c.me).map(p => html`<button key=${p.id} class="o" onClick=${() => { sfx("ok"); c.act("host", p.id); sheet(); toast(`現在${p.name}是房主`); }}>${p.name}</button>`)}</div><//>`;
  if (n === "sug") return html`<${Sheet} t="想玩哪一款"><p>選一款，房主會看到有幾個人想玩。</p>${CATS.map(q => html`<div class="sec"><h2>${q.n}</h2></div><div class="sgl">${Object.keys(GAMES).filter(k => catOf(k) === q.id && !whyNot(c, k)).map(k => html`<button key=${k} class="o" aria-pressed=${c.S.wish[c.me] === k} onClick=${() => { const w = c.S.wish[c.me] === k; c.act("wish", w ? null : k); sheet(); toast(w ? `收回「${GAMES[k].n}」` : `跟房主建議了「${GAMES[k].n}」`); }}>${GAMES[k].n}</button>`)}</div>`)}<//>`;
  if (n === "emo") return html`<${Sheet} t="喊話"><div class="emo mt">${SAY.map((s, i) => html`<button class="o" onClick=${() => { c.sess.send({ t: "e", e: i }); sheet(); }}>${s}</button>`)}</div><//>`; if (n === "cast") return html`<${Sheet} t="投到電視"><ol class="how"><li>用電視或電腦的瀏覽器打開呼乾啦</li><li>按「當大螢幕」，輸入桌號 ${c.S.code}</li><li>大家看著電視玩，手機當遙控器</li></ol>${c.sess.tv > 0 && html`<p class="c mt"><b>大螢幕已經連上了</b></p>`}<button class="b mt" onClick=${() => { sfx("tap"); share("用電視或電腦打開這個連結，就能轉播這一桌", tvUrl(c.S.code)); }}>傳連結到那台</button><//>`; if (n === "menu") return html`<${Sheet} t="桌邊選單"><${Menu} c=${c}/><//>`;
  if (n === "qr") { const q = qrcode(0, "M"); q.addData(url(c.S.code)); q.make(); return html`<${Sheet} t="掃碼入座"><div class="qr" dangerouslySetInnerHTML=${{ __html: q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }) }}/><div class="c num" style="letter-spacing:.14em;text-indent:.14em;color:var(--red)">${c.S.code}</div><p class="c">用手機相機掃，或在首頁輸入桌號</p><//>`; }
  if (n === "bye") return html`<${Ask} t="要離席嗎" p=${c.sess.fan ? "分數會留著，用同一個連結可以再回來看。" : c.sess.mode === "room" ? "這桌會留著，用同一個桌號可以再坐回來。" : c.local ? "這桌的紀錄不會留下來。" : "練習的成績不會記錄。"} y="離席" on=${() => stand()}/>`; if (n === "skipq") return html`<${Ask} t="跳過這道菜？" p="直接吃下一道。已經喝掉的口數會留著。" y="跳過" on=${() => c.act("skip", p.i)}/>`; if (n === "billq") return html`<${Ask} t="今晚就到這裡？" p="會印出今晚的收據，玩到一半的這局不算。" y="結帳" on=${() => c.act("bill")}/>`; if (n === "stop") return html`<${Ask} t=${c.S.cup ? "這一戰不打了？" : "回到菜單？"} p=${c.S.cup ? "這一戰不算分，回到比分板。" : c.S.plan ? "這套合菜會停在這裡。" : "這局不算輸贏。已經喝掉的口數會留著。"} y=${c.S.cup ? "回比分板" : "回菜單"} on=${() => c.act("menu")}/>`; if (n === "kick") return html`<${Ask} t=${`請 ${p.name} 離席？`} p="今晚的紀錄會留著，他還是可以用桌號再坐回來。" y="請離席" on=${() => c.act("kick", p.id)}/>`; return null;
}

// ═════ 喝！ ═════
function Sip({ c }) {
  const s = App.sip, mine = c.sess.mode !== "local" && s.who.includes(c.me), my = mine ? s.ns?.[c.me] ?? s.n : s.n, mix = !mine && !!s.ns, tot = c.P(c.me)?.sips || 0, dry = c.P(c.me)?.dry, /* 每喝滿八口，提醒喝水 */ thirst = mine && !s.water && !dry && Math.floor(tot / 8) > Math.floor((tot - my) / 8), kind = s.water || dry ? 7 : c.P(c.me)?.av[1], sip1 = SIPS(my) + ((mine ? dry : s.who.every(i => c.P(i)?.dry)) ? "飲料" : ""), cv = useRef(), hold = useRef(false), [dn, setD] = useState(false), out = d => { if (App.sip !== s) return; App.sip = null; setTimeout(nextSip, 0); if (d && !s.water) { if (thirst) App.sip = { water: 1, k: "w" + s.k, who: [c.me], n: 1, why: `今晚已記 ${tot} 口` }; c.sess.send({ t: "drank" }); if (stage.ok) void stage.drink([c.me], my); } upd(); };
  useEffect(() => { sfx("slam"); if (mine) { buzz([90, 40, 160]); let close; const stop = sipCanvas(cv.current, kind, my, hold, () => { setD(true); sfx("ahh"); close = setTimeout(() => out(true), 1000); }); return () => { stop(); clearTimeout(close); }; } void stage.drink(s.who, s.n); const h = c.local ? 0 : setTimeout(() => out(), 2500); return () => clearTimeout(h); }, []); const L = s.who.map(i => c.raw(i) + (mix ? " " + SIPS(s.ns[i]) : "")), who = mix ? s.who.length > 4 ? `${s.who.length} 個人` : s.who.map(i => c.raw(i) + " " + SIPS(s.ns[i])).join("、") : mine ? L.length > 1 ? `你和${L.length > 3 ? `另外 ${L.length - 1} 人` : s.who.filter(i => i !== c.me).map(c.raw).join("、")}` : "你" : L.length > 4 ? `${L.length} 個人` : L.join("、"), press = v => e => { e.preventDefault(); hold.current = v; };
  if (mine) return html`<div class=${"sip mine" + ([1, 2, 3, 4].includes(kind) ? " dk" : "")} role="alertdialog" aria-label=${s.water ? "先喝口水" : `你要喝${sip1}`}><canvas ref=${cv}/><div class="roundSign"><small>呼乾啦　·　${GAMES[c.S.game]?.n || "今晚這桌"}</small><span class="why">${s.why}</span>${!s.water && html`<div class=${"who" + (who.length > 5 ? " m" : "")}>${who}</div>`}<div class=${"n" + (s.water || dry ? " sm" : "")}>${s.water ? dn ? "舒服" : "先喝口水" : dn ? "乾！" : "喝" + sip1}</div>${s.soft?.includes(c.me) && !s.water && html`<small class="soft">今晚滿八口了，這次算一口就好</small>`}</div><div class="ft">${!dn && html`<button class="b red" onPointerDown=${press(true)} onPointerUp=${press(false)} onPointerLeave=${press(false)} onPointerCancel=${press(false)} onContextMenu=${e => e.preventDefault()} onKeyDown=${e => (e.key === " " || e.key === "Enter") && (hold.current = true)} onKeyUp=${() => hold.current = false}>${s.water ? "按住，喝水" : "按住，喝下去"}</button><button class="lk" onClick=${() => { if (s.water) return out(); c.act("owe", s.k); toast("已記帳，可從桌邊選單還"); out(); }}>${s.water ? "等一下再喝" : "這次先欠著"}</button>`}</div></div>`;
  return html`<div class="sip dim" role="alertdialog" aria-label=${`${who} 喝${sip1}`} onClick=${() => !c.local && out()}><div class="roundSign"><small>呼乾啦　·　${GAMES[c.S.game]?.n || "今晚這桌"}</small><span class="why">${s.why}</span><div class=${"who" + (who.length > 4 ? " m" : "")}>${L.length > 4 ? who : L.map((n, i) => html`<span key=${i}>${n}${i < L.length - 1 && "、"}</span>`)}</div><div class=${"n" + (sip1.length > 3 || mix ? " sm" : "")}>${mix ? "各喝各的" : "喝" + sip1}</div></div>${!c.local && html`<p class="sipSkip">輕點回到桌上</p>`}${c.local && html`<div class="ft"><button class="b" style="min-height:64px" onClick=${() => out()}>喝了</button></div>`}</div>`;
}

// ═════ 主畫面 ═════
let seatSig = "", scene = "";
// ═════ 大螢幕 ═════ 電視或電腦只看不玩：左邊桌子，右邊戰況，隨時可以掃碼加入
const tvUrl = c => location.origin + location.pathname + "#tv/" + c;
const joinTv = c => { c = c.toUpperCase().replace(/[^A-Z]/g, ""); if (c.length !== 4) return toast("桌號是四個英文字母"); sheet(); sit(new Room(c, 1), "tv/" + c); };
const QR = ({ t }) => { const q = qrcode(0, "M"); q.addData(t); q.make(); return html`<div class="qr" dangerouslySetInnerHTML=${{ __html: q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }) }}/>`; };
// ═════ 觀眾席 ═════
const Ranks = ({ F }) => F.top.length > 0 && html`<h3>觀眾席猜最準</h3><ul class="li">${F.top.map(([n, p], i) => html`<li key=${i}><span>${n}</span><em>${p} 分</em></li>`)}</ul>`;
const Seats = ({ c }) => { const F = c.sess.fans, n = c.ids.length; return html`<${Bar} c=${c} t="觀眾席"/><div class="gap" data-stage></div><div class="pan c"><h2>等${c.raw(c.S.host)}挑遊戲</h2><p>你現在是觀眾，不佔座位也不用喝。先猜下一個喝的是誰，猜中加分。</p><${Ranks} F=${F}/>${n < MAX && html`<button class="b mt" onClick=${() => { const k = c.S.code; stand(); joinRoom(k); }}>有空位，坐進去一起玩</button>`}</div>`; };
const FanBar = ({ c }) => { const m = c.sess.my, p = m?.pick && c.P(m.pick); return html`<div class="fanb"><button class=${"b sm" + (p ? " pap" : "")} onClick=${() => { sfx("tap"); sheet("guess"); }}>${p ? html`<img src=${pic(p.av)} alt=""/>猜${p.name}會喝` : "猜下一個誰喝"}</button><b>${m?.pt || 0} 分</b><${Ic} n="say" l="對大家喊話" on=${() => sheet("emo")}/></div>`; };
function TvAsk() { const [c, set] = useState(""); return html`<p>在手機上開好桌，把桌號打進來。這台只負責轉播，不佔座位。</p><form class="join mt" onSubmit=${e => { e.preventDefault(); sfx("ok"); joinTv(c); }}><input class="in" maxlength="4" value=${c} placeholder="四個字母的桌號" aria-label="四個字母的桌號" autocomplete="off" autocapitalize="characters" spellcheck="false" onInput=${e => set(e.target.value = e.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase())}/><button class="b">轉播</button></form>`; }
function Tv({ c }) {
  c = useHold(c);
  const S = c.S, g = S.g, live = g && (GAMES[S.game].cv ? g.ph !== "end" : (GAMES[S.game].live || GAMES[S.game].tv) && (g.ph === "play" || g.ph === "count")), L = S.players.filter(p => p.on), rank = [...S.players].filter(p => p.on || p.rounds).sort((a, b) => b.wins - a.wins || a.sips - b.sips), [z, setZ] = useState(1), [mu, setM] = useState(isMuted()), V = g && VIEW[S.game];
  useEffect(() => { const R = document.documentElement, f = () => { const v = Math.max(.7, Math.min(innerWidth / 1240, innerHeight / 700)); setZ(v); R.style.setProperty("--tv", v); }; R.classList.add("tvon"); f(); addEventListener("resize", f); return () => { removeEventListener("resize", f); R.classList.remove("tvon"); }; }, []);
  // 大螢幕沒有人能滑，內容太長就整塊縮小到看得完
  useEffect(() => { const box = document.querySelector(".tvp"); if (!box) return; let n = 0; const fit = () => { for (const p of box.querySelectorAll(":scope > .pan, :scope > .two2 > .pan, :scope > .lob")) { p.style.zoom = ""; for (let i = 0, k = 1; i < 4 && p.scrollHeight > p.clientHeight + 3 && k > .55; i++) p.style.zoom = k = Math.max(.55, k * Math.max(.8, p.clientHeight / p.scrollHeight) * .985); } }, go = () => { cancelAnimationFrame(n); n = requestAnimationFrame(fit); }, o = new MutationObserver(go); o.observe(box, { childList: true, subtree: true, characterData: true }); /* 彈出動畫那一瞬間會比較大，跑完要重新量，不然整塊一直縮著 */ box.addEventListener("animationend", go); go(); document.fonts?.ready.then(go); return () => { o.disconnect(); box.removeEventListener("animationend", go); cancelAnimationFrame(n); }; }, [live, z]);
  const home = !S.rcp && !g && !S.lob && !S.cup, t = S.rcp ? "今晚的收據" : g ? GAMES[S.game].n : S.lob ? GAMES[S.lob]?.n || "中場休息" : "", ctl = html`<div class=${"tvc" + (live ? "" : " u")}><button class="ic" aria-label="離開大螢幕" onClick=${() => stand()}><svg viewBox="0 0 24 24"><path d=${I.close}/></svg></button>${document.documentElement.requestFullscreen && html`<button class="ic" aria-label="全螢幕" onClick=${() => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); }}><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>`}<button class="ic" aria-label=${mu ? "打開聲音" : "關掉聲音"} onClick=${() => { setMuted(!mu); setM(!mu); if (!mu) Mc.hush(); }}><svg viewBox="0 0 24 24"><path d=${mu ? "M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6" : "M4 9h4l5-4v14l-5-4H4zM17 8.500a5 5 0 0 1 0 7M19.500 6a9 9 0 0 1 0 12"}/></svg></button>${!mu && Mc.canTalk() && html`<button class="ic" aria-pressed=${Mc.hostOn(c.sess)} aria-label=${Mc.hostOn(c.sess) ? "請主持人安靜" : "請主持人唸題目"} onClick=${() => { Mc.setHost(!Mc.hostOn(c.sess)); Mc.hello(c.sess); upd(); }}><svg viewBox="0 0 24 24"><path d=${"M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21" + (Mc.hostOn(c.sess) ? "" : "M4 4l16 16")}/></svg></button>`}</div>`;
  const join = html`<div class=${"tvj" + (g ? " s" : "")} style=${`--z:${z}`}><${QR} t=${url(S.code)}/><div><small>手機掃碼加入</small><strong>${S.code}</strong></div></div>`;
  if (live) return html`<div class="tva"><${V} key=${S.game} ...${c}/></div>${join}${ctl}`;
  return html`<div class="tvp" style=${`--z:${z}`}><div data-stage class="tvs"></div>${home ? html`<h1 class="tvh"><span>呼</span><span>乾</span><span>啦</span></h1><div class="gap"></div><div class="pan c"><h2>${L.length < 2 ? "拿手機掃碼入座" : `${L.length} 個人到了`}</h2><p>${L.length < 2 ? `或在首頁輸入桌號 ${S.code}` : `等房主 ${c.raw(S.host)} 挑遊戲`}</p>${L.length < 2 ? html`<${QR} t=${url(S.code)}/><div class="c num" style="letter-spacing:.14em;text-indent:.14em;color:var(--red)">${S.code}</div>` : html`<ul class="li">${rank.slice(0, 8).map(p => html`<li key=${p.id}><img class="cup" src=${pic(p.av)} alt=""/><span>${p.name}</span><em>${p.rounds ? `贏 ${p.wins}　喝 ${drank(p)}` : "剛坐下"}</em></li>`)}</ul>${rank.length > 8 && html`<p>還有 ${rank.length - 8} 個人</p>`}`}</div>` : S.rcp ? html`<${Bill} c=${c}/>` : g ? html`<div class="tvt">${t}</div><${V} key=${S.game} ...${c}/>` : S.lob ? html`<${Intro} c=${c}/>` : html`<${Cup} c=${c}/>`}</div>${!(home && L.length < 2) && join}${ctl}`;
}
// 同名、舊的那支已經斷線：多半是換了手機
const twins = c => !c.boss || c.sess.mode !== "room" || !canMerge(c.S) ? [] : c.S.players.filter(o => (!o.on || o.off) && (o.rounds || o.sips)).map(o => [o, c.S.players.find(n => n !== o && n.on && !n.off && n.nm && n.nm === o.nm)]).filter(L => L[1]);
// 房主人不在，手機卻還開著：別人可以先接手；開桌的人回來隨時拿回去
function Lead({ c }) {
  const S = c.S, [, up] = useReducer(x => x + 1, 0); useEffect(() => { const h = setInterval(up, 5000); return () => clearInterval(h); }, []);
  if (c.boss || c.sess.mode !== "room" || c.sess.screen || c.sess.fan) return null;
  const mine = S.owner === c.me, g = S.g;
  const at = "leadAt" in S ? S.leadAt : !g || g.ph === "end" || g.ph === "ready" ? Math.max(S.hostAt ?? c.sess.now(), g?.since || 0) + LEAD : null;
  if (!mine && (at == null || c.sess.now() <= at)) return null;
  return html`<div class="late lead" role="status"><span>${mine ? `${c.raw(S.host)}先幫你當房主` : `${c.raw(S.host)}好像不在`}</span><button onClick=${() => { sfx("ok"); c.act("lead"); toast("你現在是房主"); }}>${mine ? "拿回來" : "我來當房主"}</button></div>`;
}
// 有人放著手機沒動：最後二十秒大家都看得到倒數
function Late({ c }) {
  const l = c.g?.late, [, up] = useReducer(x => x + 1, 0), n = l ? Math.ceil((l[1] - c.sess.now()) / 1000) : 0; useEffect(() => { if (!l) return; const i = setInterval(up, 500); return () => clearInterval(i); }, [l?.[1]]);
  if (!l || l[0] !== c.g.r || n > 20 || n < 0) return null; const L = l[2] === 3 ? [c.g.t || c.g.from] : (c.g.need || []).filter(i => !(i in c.g.v)), mine = !c.sess.screen && !c.sess.fan && L.includes(c.me);
  return html`<div class=${"late" + (mine ? " me" : "")} role="status"><b>${n}</b>${mine ? l[2] === 3 ? "換你了，不然幫你出" : NAP[c.S.game]?.includes(c.g.ph) ? "快選，不選就喝一口" : "快選，不然不等你了" : l[2] === 3 ? `等${c.nm(c.g.t || c.g.from)}，時間到幫忙出` : `還差 ${L.length} 個人，時間到直接開`}</div>`;
}
function Root() {
  const [, up] = useReducer(x => x + 1, 0); App.up = up; const s = App.sess, old = s?.S && stale(s.S), S = old ? null : s?.S, c = S ? ctx(s) : null;
  useLayoutEffect(() => {
    const root = document.getElementById("app");
    root.dataset.dish = S?.game || S?.lob || "";
    if (document.documentElement.classList.contains("no3d")) root.style.setProperty("--hanging", hanging(root.dataset.dish));
    root.classList.toggle("intro", !!S?.lob && !S.game);
  }, [S?.game, S?.lob, stage.ok, stage.lost]);
  // 場內音樂由動作遊戲自己接管
  const k = S?.game, dj = S && (s.mode !== "room" || !s.fan && (s.tv ? s.screen : c.boss));
  const tune = !dj ? null : S.rcp ? "bill" : !k ? "menu" : GAMES[k]?.f === "arcade" || k === "haunt" || k === "raid" ? null : k === "deep" ? "talk" : ["bomb", "shrimp", "mine"].includes(k) ? "party" : "puzzle";
  useLayoutEffect(() => {
    if (!tune) return;
    music(tune);
    return () => music(null);
  }, [tune]);
  const until = S?.g?.ph !== "end" && (S?.g?.endAt || S?.g?.late?.[1]);
  useEffect(() => {
    if (!tune || !until || until <= s.now()) return;
    let h;
    const beat = () => {
      const left = until - s.now();
      countdown(Math.ceil(left / 1000));
      if (left > 0) h = setTimeout(beat, Math.max(250, left - 10000));
    };
    beat();
    return () => { clearTimeout(h); countdown(0); };
  }, [until, tune]);
  // 同款連玩沿用，換遊戲才釋放
  useLayoutEffect(() => {
    if (S?.game) return () => { clearViews(); shot.clearActors(); };
  }, [S?.game]);
  useLayoutEffect(() => {
    if (!CSS.supports("selector(:has(*))")) {
      const root = document.getElementById("app");
      root.classList.toggle("cards", !!root.querySelector(".cph"));
      root.classList.toggle("wide", !!root.querySelector(".cph,.two2:not(.one),.sup"));
      root.classList.toggle("dimmed", !!root.querySelector(".sip.dim"));
    }
    const wide = innerWidth >= 900 || s?.screen && !s.fan || innerHeight <= 480 && innerWidth > innerHeight, el = document.querySelector("[data-stage]") || (wide && !document.querySelector(".arc") ? document.querySelector("#app .bar") : null), b = el?.getBoundingClientRect(); stage.hidden = !el; stage.cv.style.visibility = stage.lb.style.visibility = el ? "" : "hidden"; if (b) { const h = Math.max(b.height, 190); stage.setFrame(wide ? { x: innerWidth * .02, y: innerHeight * .06, w: Math.max(200, b.left - innerWidth * .04), h: innerHeight * .88 } : { x: b.left, y: b.top, w: b.width, h }); }
    if (!stage.ok || stage.lost || document.documentElement.classList.contains("no3d")) return; if (!c) { stage.dusk(0); if (scene !== "home") { scene = "home"; seatSig = ""; stage.mode = ""; stage.set("home"); } if (!seatSig) { seatSig = "home"; stage.seats(HOME(me.name ? me.av : null), "h0"); } return; }
    const L = S.players.filter(p => p.on), sig = c.me + "|" + L.map(p => [p.id, p.name, p.av, !!p.off, p.sips].join()).join("|"); if (sig !== seatSig) { if (seatSig && seatSig !== "home" && L.length > stage.seat.size) sfx("join"); seatSig = sig; stage.seats(L, c.local ? L[0]?.id : c.me); }
    const g = S.g, k = S.game, f = SCENE[k]; stage.dusk(k === "sneak" && g?.ph === "night"); stage.marks(g && g.ph !== "end" ? (g.need || []).filter(i => i in g.v) : [], g && g.ph !== "end" && !(k === "bottle" && g.ph === "spin") ? g.t || (g.ph === "ready" ? g.from : null) || null : null); const hid = c.local && g && HAND[k]?.includes(g.ph) && App.ack !== g.r + g.ph + c.me + (k === "letter" ? g.i : "");
    if (f && g && !hid) { const first = scene !== k; scene = k; f(stage, g, c, first); } else if (stage.mode !== "idle") { scene = "idle"; stage.set("idle"); }
  });
  const body = App.page === "home" ? html`<${Home}/>` : App.page === "night" ? html`<${Night}/>` : old ? html`<${Old}/>` : !S ? html`<div class="bar"><${Ic} n="back" l="回首頁" on=${() => stand()}/><h1>找位子中</h1></div><div class="gap" data-stage></div><div class="wait" style="color:var(--cream);padding-bottom:60px"><i><u/></i>${s.tries > 2 ? "還是連不上，會一直幫你試" : "正在入座"}</div>${s.tries > 2 && html`<div class="nogo"><p>${s.code ? html`桌號是 <b>${s.code}</b>。` : ""}先確認網路有通。如果是從 LINE 或 IG 點進來的，把連結複製到 Safari 或 Chrome 打開試試。</p><button class="b" onClick=${() => { sfx("ok"); s.again?.(); }}>現在再連一次</button><button class="b pap" onClick=${async () => { try { await navigator.clipboard.writeText(s.code ? out((s.fan ? "fan/" : s.screen ? "tv/" : "") + s.code) : location.href); toast("複製好了，貼到瀏覽器打開"); } catch { toast(location.href); } }}>複製連結</button></div>`}` : s.screen && !s.fan ? html`<${Tv} c=${c}/>` : S.rcp ? html`<${Bill} c=${c}/>` : S.g ? html`<${Play} c=${c}/>` : S.lob ? html`<${Intro} c=${c}/>` : S.cup ? html`<${Cup} c=${c}/>` : s.fan ? html`<${Seats} c=${c}/>` : html`<${Lobby} c=${c}/>`;
  document.documentElement.classList.toggle("fanon", !!(s?.fan && S)); document.documentElement.classList.toggle("fanp", !!(S?.g && !S.rcp && (s.fan || S.bench?.includes(s.me) && !c.boss))); return html`${body}${s?.fan && S && html`<${FanBar} c=${c}/>`}${c && App.sip && html`<${Sip} key=${App.sip.k} c=${c}/>`}${c && s.up && !App.sip && !App.sheet && html`<${Lead} c=${c}/>`}${c?.g?.late && s.up && html`<${Late} c=${c}/>`}${s && S && !s.up && html`<div class="net" role="status">正在重新連線，請留在這頁</div>`}${App.bubs.map(b => html`<div class=${"bub" + (b.f ? " fan" : "")} key=${b.id} style=${`left:${b.x}px;top:${b.y}px`}>${b.t}</div>`)}<${Sheets} c=${c}/>${!App.sheet && (!s || s.up || !S) && App.toast && html`<div class="toast" role="status">${App.toast}</div>`}`;
}
// 手機的返回鍵：先關抽屜，再問要不要離席，不會一按就掉出去
addEventListener("popstate", () => { const s = App.sess; if (!s || App.page !== "table" || history.state?.t) return; history.pushState({ t: 1 }, "", s.code ? "#" + (s.fan ? "fan/" : s.screen ? "tv/" : "") + s.code : location.pathname + location.search); const kp = document.querySelector(".kp"); if (kp) kp.click(); else if (App.sheet) sheet(); else sheet("bye"); });
function route() { let h = ""; try { h = decodeURIComponent(location.hash.slice(1)); } catch {} if (!h && App.page === "night") { App.page = "home"; App.night = null; return upd(); } const r = h.match(/^r\/([0-9a-f]{16})$/), tv = h.match(/^tv\/([A-Za-z]{4})$/), fan = h.match(/^fan\/([A-Za-z]{4})$/); if (fan) { const k = fan[1].toUpperCase(); if (App.sess?.fan && App.sess.code === k) return; if (App.sess) stand(); return joinFan(k); } if (tv) { if (App.sess?.screen && App.sess.code === tv[1].toUpperCase()) return; if (App.sess) stand(); return joinTv(tv[1]); } if (r) { if (App.sess) stand(); location.hash !== "#" + h && history.replaceState(null, "", "#" + h); App.page = "night"; App.night = null; upd(); api("/night/" + r[1]).then(d => { App.night = { ...d, games: Object.entries(d.cnt || {}).filter(([k]) => has(k)).map(([k, x]) => [GAMES[k].n, x]) }; upd(); }, () => { App.night = "none"; upd(); }); } else if (/^[A-Za-z]{4}$/.test(h) && App.sess?.code !== h.toUpperCase()) { if (App.sess) stand(); joinRoom(h); } }
render(html`<${Root}/>`, document.getElementById("app")); route(); addEventListener("hashchange", route); addEventListener("resize", upd);
// 螢幕鍵盤跳出來時，把整個畫面縮到鍵盤上面，輸入框和題目都看得到
{ const v = window.visualViewport, el = document.documentElement; let was = 0; const f = () => { const kb = v.scale < 1.05 && innerHeight - v.height > 120 ? 1 : 0; if (!kb && !was) return; was = kb; if (kb) { el.style.setProperty("--kt", Math.round(v.offsetTop) + "px"); el.style.setProperty("--kh", Math.round(v.height) + "px"); } else { el.style.removeProperty("--kt"); el.style.removeProperty("--kh"); } el.classList.toggle("kb", !!kb); requestAnimationFrame(upd); }; if (v) { v.addEventListener("resize", f); v.addEventListener("scroll", f); } }
document.getElementById("boot")?.remove(); setTimeout(() => { window.fontGo?.(); views(); }, 60); document.fonts?.ready.then(upd); document.fonts?.addEventListener?.("loadingdone", upd); /* Safari 不一定通知 */ window.fontCss?.then(() => { for (const t of [500, 1500, 4000]) setTimeout(upd, t); }); document.addEventListener("gesturestart", e => e.preventDefault());
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
