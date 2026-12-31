import { goalOf } from "../shared/gun.js";
import { END as tugEnd } from "../shared/tug.js";
import { Closing } from "./closing.js";
import { dishesWithArt, propFrames } from "./art.js";
import { LawSheet } from "./law.js";
import { html, render, useState, useEffect, useLayoutEffect, useRef, useReducer, useErrorBoundary } from "../vendor/preact.js";
import qrcode from "../vendor/qrcode.js";
import { GAMES, CATS, has } from "../shared/games.js";
import { incompatible93, oldRound, dishes, pace, course, PLANS, VESSELS, DRINKS, MAX, uid, clean, sides, optionAllowed, passMax, teamMode, teamMin, sideMin, teamName, threeCup, CUP, cupRules, cupPool, NOBOT, canMerge, playing, available, LEAD, NAP } from "../shared/engine.js";
import { flatStage, flatPortraits } from "./flat.js";
import { early, stageFrame } from "./entry.js";
import { PARTS, nameInput, cleanName, cast, randLook, lookOf } from "../shared/look.js";
import { api, store, me, saveMe, Room, Here } from "./net.js";
import { sfx, isMuted, setMuted, hasMusic, setMusic, buzz, music, countdown, pauseBand } from "./audio.js";
import { tiltOn, askTilt } from "./mini.js";
import { Mark, hanging } from "./icons.js";
import { VIEW, SCENE, RoundSummary, Drinkers, ResultDock, unready, Dots, SIPWAIT, SIPS, views, clearViews } from "./play.js";

import * as Mc from "./host.js";

const I = { back: "M15 5l-7 7 7 7", menu: "M4 7h16M4 12h16M4 17h16", close: "M6 6l12 12M18 6L6 18", say: "M4 5h16v11h-9l-5 4v-4H4z", share: "M12 15V4M8 7.500L12 4l4 3.500M5 12v8h14v-8", help: "M9 9.300a3 3 0 1 1 4.300 2.700c-.900.500-1.300 1.100-1.300 2v.4M12 17.900v.1", qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v6h-6v-2" };
const Ic = ({ n, l, on, b, disabled }) => html`<button class="ic" disabled=${disabled} aria-label=${l} onClick=${() => { sfx("tap"); on(); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d=${I[n]}/></svg></button>`;
const VN = ["啤酒杯", "把手杯", "紅酒杯", "一口杯", "威士忌杯", "竹杯", "茶杯", "養樂多"], DN = ["啤酒", "黑啤", "紅酒", "梅酒", "茶", "奶酒", "沙瓦", "開水"];
const SAY = ["乾杯！", "養魚喔", "再來一局", "先不要", "哈哈哈", "換你了", "騙人", "厲害", "我醉了", "等我一下", "多喝水", "謝謝大家"];
const PK = [["never", "我從來沒有", "例：在電影院睡著"], ["likely", "誰最有可能", "例：半夜突然說要去看海"], ["ask", "真心話", "例：誰來當主廚？"], ["dare", "大冒險", "例：學在座一個人講話"], ["quip", "神回覆", "例：老闆最怕員工說＿＿"], ["letter", "匿名信題目", "例：替炒飯寫一句廣告"], ["bomb", "炸彈主題", "例：便利商店買得到的東西"], ["draw", "畫畫題目", "例：珍珠奶茶"]];
const fmt = t => new Date(t).toLocaleDateString("zh-TW", { month: "long", day: "numeric", weekday: "short" }), url = c => location.origin + location.pathname + "#" + c, out = c => location.origin + location.pathname + "?openExternalBrowser=1#" + c; // 從 LINE 點這種連結，會直接用手機的瀏覽器開

let stage = flatStage(document.getElementById("stage"), document.getElementById("tags")), shot = flatPortraits(), HOME;
const pic = av => av ? shot(av) : "";
pic.dish = (...args) => shot.dish(...args);

function attach({ next, mod }) {
  HOME = mod.HOME;
  stage = next;
  if (window.App === App) window.stage = stage;
  stage.onChange = upd;
  shot = mod.portraits(stage);
  upd();
}
// 手指點一下就放開，抓不到的那一下不能讓整個操作斷掉
{ const P = Element.prototype, f = P.setPointerCapture; if (f) P.setPointerCapture = function (id) { try { f.call(this, id); } catch {} }; }
const App = { sess: null, page: "home", toast: null, sheet: null, message: null, sip: null, night: null, up: () => {} }; if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) Object.assign(window, { App, stage });
const upd = () => App.up(), sheet = (n, p) => { if (n === "how" && p.k !== App.openRules) App.openRules = null; App.sheet = n ? { n, p } : null; upd(); }; let tt, previous, until = 0;
const toast = (m, restart = false) => {
  if (!m || App.toast === m || previous === m && Date.now() < until) return;
  const ms = Math.min(6000, 1500 + [...m].length * 115);
  App.restartNotice = restart === true;
  App.toastAt = surface(); previous = App.toast = m; until = Date.now() + ms + 2000;
  clearTimeout(tt); tt = setTimeout(() => { App.toast = null; upd(); }, ms); upd();
};
stage.onChange = upd;
const share = async (t, u) => { if (navigator.share && matchMedia("(pointer:coarse)").matches) { try { await navigator.share({ title: "呼乾啦", text: t, url: u }); return; } catch (e) { if (e.name === "AbortError") return; } } try { await navigator.clipboard.writeText(u); toast("連結複製好了，貼給朋友就能進來"); } catch { sheet("link", u); } };
const errs = {
  none: "桌號可能打錯了，或這桌已經散了。請房主確認桌號，或傳新的連結給你。",
  full: "這桌已滿，請稍後再試。",
  moved: "你已在另一個分頁或裝置入座。請回到那一頁繼續玩。",
  kicked: "房主請你離席了。想再加入，先跟房主說一聲。",
  auth: "認不出這支手機。請用原本的瀏覽器開啟連結，或重新整理再試。"
};
function tableCode(value) {
  const text = value.normalize("NFKC").trim().toUpperCase();
  const link = text.match(/^(?:HTTPS?:\/\/[^#]*)?#([A-Z]{4})$/);
  return link ? link[1] : text.replace(/[\s-]/g, "");
}
function CodeEntry({ initial = "", tv = false, draft = "" }) {
  const [code, set] = useState(initial || draft), [error, warn] = useState(false);
  return html`<form class="join" onSubmit=${e => {
    e.preventDefault(); const k = tableCode(code);
    if (!/^[A-Z]{4}$/.test(k)) { warn(true); e.currentTarget.elements[0].select(); return; }
    sfx("tap"); tv ? joinTv(k) : joinRoom(k);
  }}><input class="code" maxlength="512" value=${code} placeholder="桌號（四個字母）" aria-label="四個字母的桌號" aria-invalid=${error} autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" onFocus=${e => e.target.select()} onInput=${e => { set(tableCode(e.target.value)); warn(false); }}/><button class=${tv || initial ? "b" : "b pap"}>${tv ? "轉播" : "入座"}</button></form>
  ${error && html`<p class="codeHelp" role="alert">請輸入桌號的四個英文字母，或貼上入座連結。</p>`}`;
}

// ── 開桌、入座、離席 ──
let lock, retryLock, denied = false, releases = 0, asking = false;
// 結算聊天時也要亮著，鎖定就會斷線；只有結完帳才放開
const needLock = () => {
  const s = App.sess, S = s?.S;
  return !!s && S !== null && !document.hidden && !S?.rcp;
};
const awake = async () => {
  if (!needLock()) {
    clearTimeout(retryLock);
    const old = lock; lock = null;
    if (old) { try { await old.release(); } catch {} }
    return;
  }
  if (!navigator.wakeLock) {
    if (!store.get("lockTip")) { store.set("lockTip", 1); toast("怕螢幕鎖住，偶爾點一下空白處"); }
    return;
  }
  if (asking || lock) return;
  asking = true;
  try {
    const l = await navigator.wakeLock.request("screen");
    if (!needLock()) return l.release();
    denied = false; lock = l;
    l.addEventListener("release", () => { if (lock === l) { lock = null; if (++releases <= 3) retryLock = setTimeout(awake, 2000); } }, { once: true });
  } catch {
    denied = true;
  } finally { asking = false; }
};
function resumeLock() {
  if (document.hidden && App.sess?.mode === "local" && App.ack) { App.ack = null; upd(); }
  clearTimeout(retryLock); releases = 0; return awake();
}
document.addEventListener("visibilitychange", resumeLock);
document.addEventListener("pointerdown", () => { if (denied || releases > 3) resumeLock(); });
// 觸控放開後，瀏覽器可能在新位置補送 click。
function surface() {
  const s = App.sess, S = s?.S;
  return [App.page, s?.mode, App.sheet?.n, App.sip?.k, S?.lob, S?.cup?.ph, S?.cup?.mode, S?.game, S?.g?.r, S?.g?.ph, s?.me, !!S?.rcp].join("/");
}
let press;
document.addEventListener("pointerdown", e => {
  if (!e.isPrimary) return;
  const button = e.target.closest("button");
  press = { id:e.pointerId, view:surface(), cancel:button?.matches(":disabled"), button, key:button?.dataset.pick, x:e.clientX, y:e.clientY };
}, true);
document.addEventListener("pointercancel", e => {
  if (press?.id === e.pointerId) press.cancel = true;
}, true);
document.addEventListener("pointerup", e => {
  const d = press;
  if (!d || d.id !== e.pointerId || !d.key) return;
  if (d.cancel) return;
  d.cancel = true;
  if (d.view === surface() && d.button.isConnected && d.button.dataset.pick === d.key &&
      !d.moved && Math.hypot(e.clientX-d.x, e.clientY-d.y) < 9) d.button.click();
}, true);
document.addEventListener("click", e => {
  if (!e.detail || !press) return;
  const d = press;
  press = null;
  if (d.cancel || d.view !== surface() || d.button !== e.target.closest("button")) {
    e.preventDefault(); e.stopImmediatePropagation();
  }
}, true);

function sit(s, hash) {
  if (seatSig === "home" || scene === "home") { stage.clearSeats(); seatSig = ""; }
  App.message = null; App.openRules = null; App.drawn = null; App.sess = s; App.page = "table"; App.night = null; sipOff(); stage.cancelDrink(); Mc.reset(); App.ack = null; lastSip = undefined; App.first = true; { const u = hash ? "#" + hash : location.pathname + location.search; history.state?.t ? history.replaceState({ t: 1 }, "", u) : (history.replaceState(null, "", location.pathname + location.search), history.pushState({ t: 1 }, "", u)); }
  /* 已經換到別桌了，舊桌晚到的訊息都不理 */ const on = (k, f) => s.on(k, (...a) => { if (App.sess === s) f(...a); });
  on("s", () => { onState(s); upd(); }); on("bye", r => { const code = s.code; stand(false); App.toast = null; sheet(r === "full" && !s.screen ? "full" : "lost", { code, r, screen: s.screen, fan: s.fan }); }); on("e", m => m.p ? bubble(m.p, SAY[m.e], m.e) : jeer(m.n, SAY[m.e])); on("drank", m => { if(s.S?.g?.ph==="end" && (m.r==null||m.r===s.S.g.r)) bubble(m.p, "喝完了"); }); on("say", m => toast(m.m)); if (s.S) onState(s); if (s.restarted) toast("這局的對戰進度沒存到，重新開始。前幾局成績保留。", true); resumeLock(); upd();
}
function stand(say = true) { const s = App.sess; if (s) { say ? s.leave() : s.close(); } sipOff(); stage.cancelDrink(); Mc.reset(); App.sess = null; App.finishedRound=null; App.page = "home"; App.sheet = null; stage.clearSeats(); stage.hidden = false; try { lock?.release(); } catch {} lock = null; history.replaceState(null, "", location.pathname + location.search); upd(); }
// 喊話只借用標題欄，留出桌面和比分。
const jeer = (name, t) => bubble(null, t, null, name);
function bubble(id, t, e, name) {
  const who = name || App.sess?.S?.players.find(p => p.id === id)?.name;
  const msg = App.message = { paid:t==="喝完了", t: who ? who + "：" + t : t };
  sfx("emote");
  if (id) {
    stage.say(id);
    if (e === 4 && stage.ok && !stage.calm) void stage.act(id, "laugh");
    if (e === 0 && App.sess?.S?.g?.ph !== "end" && !stage.drinkRun) stage.clink();
  }
  upd();
  setTimeout(() => { if (App.message === msg) { App.message = null; upd(); } }, 2100);
}

// 自己的杯子等讀完再開，其他人只佔標題列。
let lastSip, sipQ = [], sipTs = [];
const sipBusy = () => !!(App.sip || App.cheers || sipQ.length || sipTs.length);
const visibleSheet = () => App.sheet?.n === "law" && sipBusy() ? null : App.sheet;
function flushSip() {
  if (!App.sip && !App.roundSip && !App.undo && sipQ.length && !sipQ[0].reveal) {
    const o = sipQ.shift();
    if (o.big && App.sess?.screen) App.sip = o;
    else App.roundSip = o;
    App.paid = null;
    upd();
  }
  return !!(App.sip || App.roundSip);
}
const sipOff = () => { App.undo?.commit(); sipTs.forEach(clearTimeout); sipTs = []; sipQ = []; App.paid = App.roundSip = App.sip = App.cheers = null; };
function SipLine({ c, o }) {
  const n = o.ns?.[c.me] ?? o.n;
  useEffect(() => {
    const timer = setTimeout(() => { if (App.cheers === o) { App.cheers = null; upd(); } }, 3400);
    return () => clearTimeout(timer);
  }, [o]);
  const names = o.team || o.who.map(c.raw).join("、");
  const who = o.team || [...names].length <= 6 ? names : o.who.length + " 人";
  return html`<span class="sipLine" role="status" title=${names}>${who} ${o.ns ? "各喝各的" : "喝" + SIPS(o.n) + (o.who.every(i => c.P(i)?.dry) ? "飲料" : "")}</span>`;
}
// 菜單上的分類：同場對打的自己一類
const catOf = k => GAMES[k].live || k === "slide" ? "vs" : GAMES[k].f;
// 動作遊戲的說明先放一小段真的畫面，載不到就不顯示
// 慢網先讓出頻寬給操作畫面。
const stillClip = navigator.connection?.saveData || navigator.connection?.downlink < 1 || performance.getEntriesByType?.("resource").some(r => r.name.endsWith("/js/app.js") && r.duration > 2500);
const quickLook = {
  fib:"猜對一分，騙到一人再加一分",quip:"填空接梗，同組比人氣",letter:"猜完再揭曉，過半猜中作者喝",sign:"投最好笑的店名，贏家點人喝",
  sheep:"騙下家、猜上家，三輪比盤數",soup:"問出真相，湯主喝一口",gossip:"猜對作者喝，猜錯自己喝",brow:"舉著猜，隊友按猜對",
  race2:"順彎滑，冒煙放手衝，亮黃按氮氣",brawl:"圈亮就打，按住朝對手拖",
  bottle:"點瓶子轉，指到誰就換誰挑戰",bomb:"喊完就傳，亂喊按退回",mine:"看瓶蓋數字，避開周圍的雷",king:"輪流演給台下看，票少喝一口",
  shrimp:"選一隻蝦，幫牠加油",draw:"看圖搶前兩名，補中一分",chain:"點最歪的一格，同票抽一格",spy:"讀線索，選人再按投他",stroke:"合畫抓冒牌，同票再選",
  gun:"走位追射，踩槍換武器",sumo:"推方向按衝，把人撞下桌",floor:"朝好磚走，放手就按跳",
  tag:"按傳往前跑，碰到對手才換手",seat:"點地板卡位，音樂停就點空椅",snake:"用臉搶大滴，撞到少一半",tank:"點射白圈，拖曳打反彈",
  splash:"路口放球堵對手，轉彎躲十字水花",slide:"全桌一起滑，被撞下桌扣分",dodge:"搶飯糰，瞄準放手就丟",far:"猜整數，比誰離答案最近",haunt:"搶先答對能多走一步",
  never:"匿名回答，猜全桌幾人做過",minor:"猜哪邊人多，同票抽一邊",likely:"點最像的朋友，同票抽免喝籤",
  know:"主角先選，猜他選了什麼",deep:"聊完再換題，還想聊就按等等",
  raid:"喊好誰擋，剩下的人打",sneak:"抬頭看大家的手，抓偷喝的賊",bowl:"留著收手，整碗最多再擲兩次",gate:"看自己兩張牌，猜第三張落不落中間",
  nine:"點一疊猜大小，猜錯照張數喝",
  liar:"按住偷看，一點萬用",timer:"看到開再數，到點按停",tug:"橫拿跟鼓點，八拍後連點五秒"
};
const miniPreview={
  run:["點一下跳過路障","吊牌別跳"],
  bang:["咚","鏘","噹"],tray:["酒往右滑","往左拖"],order:["先記","照順序點"],
  catch:["毛豆 +1","辣椒 −3"],rush:["看字闖八關","一關一分"],react:["兩杯珍奶","拍！"],
  roach:["小強 +1","店貓 −2"],stack:["對齊再點","落空就停"]
};
const Clip = ({ k }) => quickLook[k] ? html`<div class="quickLook"><${Mark} k=${k}/><strong>${quickLook[k]}</strong></div>` : miniPreview[k] ? html`<div class="miniPreview" aria-label=${GAMES[k].n}>${k!=="bang" && html`<${Mark} k=${k}/>`}${miniPreview[k].map((v,i)=>html`<span key=${i}>${v}</span>`)}</div>` : GAMES[k].f === "arcade" || GAMES[k].clip ? html`<picture class="clip" key=${k}><source media="(prefers-reduced-motion: reduce)" srcset=${`assets/pv/${k}-s.webp`}/><img src=${`assets/pv/${k}${stillClip ? "-s" : ""}.webp`} width="448" height="252" alt="" decoding="async" onError=${e => e.target.parentNode.remove()}/></picture>` : null;
const RUSH = k => GAMES[k].f === "arcade" || ["draw", "bomb", "chain", "cipher", "stroke", "sneak", "haunt", "raid", "quip", "sign", "brow"].includes(k);
// 房主的手機比較新，開了這支手機還不認得的遊戲
function stale(S,older) {
  const k=S.game;
  if (k==="slide" && S.g && S.g.ph!=="end" && !S.g.starts) return true;
  if (older && (oldRound(S) || incompatible93(k) || GAMES[k]?.retired ||
      k==="liar" || k==="slide" || k==="far" && S.g?.ph==="bet")) return true;
  return [k, S.lob==="water" ? null : S.lob, S.cup?.k].some(key=>key && !GAMES[key]);
}
const Old = () => {
  const s=App.sess;
  if (s.olderServer) return html`<div class="bar"><${Ic} n="back" l="回首頁" on=${() => stand()}/><h1>要更新</h1></div>
    <div class="gap"></div><div class="pan c" role="alert"><h2>這桌還在用舊規則</h2>
    <p>更新完成會自動回到原位。房主也可以先換一款。</p>
    ${s.me===s.S.host && !s.screen ? html`<button class="b mt" onClick=${() => s.act("menu")}>換一款</button>` : html`<button class="b mt" onClick=${() => location.reload()}>重新整理</button>`}</div>`;
  return html`<div class="bar"><${Ic} n="back" l="回首頁" on=${() => stand()}/><h1>要更新</h1></div><div class="gap" data-stage></div><div class="pan c"><h2>這款是新遊戲</h2><p>你的版本比較舊，更新一下就能一起玩。座位會幫你留著。</p><button class="b mt" onClick=${() => location.reload()}>更新，回到這桌</button></div>`;
};
const tableGames = new Set(["bowl", "liar", "gate", "nine", "far", "king", "bottle", "shrimp"]);
const later = S => { const f = SIPWAIT[S.game], w = typeof f === "function" ? f(S.g || {}) : f ?? 350; return S.g?.ph !== "end" ? w : holds(S.game) && !S.g.void ? HOLD + 1700 : Math.max(w, HOLD); }; // 先看懂為什麼，再跳喝酒畫面
function onState(s) {
  if (s.fan && s.my) { const l = s.my.last, id = l?.id || null; if (App.fanL === undefined || App.fanS !== s) { App.fanS = s; App.fanL = id; } else if (id !== App.fanL) { App.fanL = id; setTimeout(() => { if (App.sess !== s) return; sfx(l.n ? "win" : "bad"); toast(l.n ? `猜中了，加 ${l.n} 分` : "沒猜中，再猜下一個"); }, 900); } }
  const S = s.S; if (!S || stale(S,s.olderServer)) return;
  if (s.olderServer && !s.updateShown && (!S.g || S.g.ph==="end") && !App.sheet) {
    s.updateShown = true;
    toast("這桌正在更新，完成後會自動接回。");
  }
  const dish = S.lob || S.game;
  if(App.message?.paid && S.g?.ph!=="end") App.message=null;

  if (S.game || S.rcp || s.lastHost !== S.host || S.browse) s.lastPick = null;
  if (has(S.lob)) s.lastPick = S.lob;
  if (dish && dish !== App.openRules) App.openRules = null;
  if (s.mode === "room" && !s.screen) {
    if (s.welcome) {
      s.welcome = false;
      if (S.host === s.me && !S.game && !S.lob && !S.rcp) App.sheet = { n: "qr", p: "welcome" };
    }
    if (s.lastHost && s.lastHost !== S.host) toast(S.host === s.me ? "你接任房主了，可以選遊戲和結帳" : `現在由${S.players.find(p => p.id === S.host)?.name || "同桌朋友"}當房主`);
    if (App.sheet?.n === "qr" && App.sheet.p === "welcome" && (S.host !== s.me || S.game || S.lob || S.cup || S.rcp)) App.sheet = null;
    if (!s.lastHost && S.g && S.g.ph !== "end") {
      const who = S.players.find(p => p.id === s.me), alias = who?.nm && who.nm !== who.name ? `同名，你是${who.name}。` : "";
      toast(alias + (S.bench?.includes(s.me) ? "先觀戰，下一局一起玩" : "已入座，桌邊選單可選不喝酒、看玩法"));
    }
    s.lastHost = S.host;
  }
  if (S.game && S.game !== s.lastGame && !s.screen && !S.bench?.includes(s.me) && (!S.only || S.only.includes(s.me) || s.mode === "local")) {
    store.set("recent", [S.game, ...recentGames().filter(k => k !== S.game)].slice(0, 6));
  }
  if (s.gallery && (S.game!=="draw" || S.g?.ph==="draw" && !S.g.i)) delete s.gallery;
  if (S.rcp) { s.pendingPay?.cancel(); s.menuChoice = null; s.menuTop = 0; }
  if (S.g?.ph !== "end") {
    if (App.sheet?.n === "law") App.sheet = null;
    if (s.ended != null) { sipOff(); stage.cancelDrink(); s.ended = null; App.message = null; }
  } else s.ended = S.g.r;
  if (App.sheet?.n==="cupstart" && (S.cup || S.game || S.lob || s.mode==="room" && S.host!==s.me)) App.sheet=null;
  if (App.sheet?.n==="cupk" && (S.cup?.ph!=="pick" || s.mode==="room" && S.host!==s.me)) App.sheet=null;
  if ((App.sheet?.n==="lineup" && S.lob!==App.sheet.p) || (App.sheet?.n==="how" && App.sheet.p.intro && S.lob!==App.sheet.p.k)) App.sheet=null;
  if (["regroup","pending"].includes(App.sheet?.n) && S.g?.r!==App.sheet.p) App.sheet=null;
  if (App.sheet?.n === "early" && (S.g?.r !== App.sheet.p || S.host !== s.me)) App.sheet = null;
  if (App.sheet?.n === "sug" && S.host === s.me) App.sheet = null;
  if (s.lastGame && s.lastGame !== S.game) { sipOff(); stage.cancelDrink(); App.message = null; }
  s.lastGame = S.game;
  if (S.rcp) sipOff(); if (S.lob !== App.drawn || S.game) App.drawn = null; /* 還在翻說明，房主已經開了別款：收起來 */ if ((App.sheet?.n === "how" && App.sheet.p?.pick || App.sheet?.n === "sug") && (S.lob || S.game && S.g?.ph !== "end" && !GAMES[S.game].free || S.rcp)) App.sheet = null; if ([S.lob, S.game].some(k => GAMES[k]?.f === "arcade" || GAMES[k]?.live)) views().then(m => { const names = S.players.map(p => p.name).join(""); m?.warm(S.lob, names); m?.warm(S.game, names); }); if (S.game && S.g && S.g.ph !== "end" && RUSH(S.game) && (App.sip || sipQ.length || sipTs.length) && S.g.r !== App.sipR) sipOff();
  Mc.follow(s, toast);
  const id = S.sip?.id || null;
  if (lastSip === undefined || S.rcp) { lastSip = id; return; }
  if (id === lastSip) return;
  lastSip = id;
  if (!id || s.screen && S.game === "minor") return;
  if((S.game==="bottle" || S.game==="nine") && S.sip.paid) {
    if(stage.ok && S.game==="bottle") stage.liftCup(S.sip.who[0]);
    Mc.tell(s,S.sip);
    return;
  }
  App.sipR = S.g?.r;
  const o = { ...S.sip, k: id, round: App.sipR, total: S.players.find(p => p.id === s.me)?.sips };

  if (threeCup(S) && (o.why === "三隊墊底" || o.why === "對抗賽季軍")) o.team = S.cup.name[S.side[o.who[0]]];
  const mine = s.mode !== "local" && o.who.includes(s.me);
  // 全桌看同一個畫面（輪流玩、大螢幕）：誰喝都用大招牌
  const wide = !mine && (s.mode === "local" || s.screen);
  if (wide && S.game==="sheep" && S.g?.ph!=="end") return;
  // 個人與輪流玩一律在標題列確認。
  o.big = wide;
  if (S.g?.ph === "end" && o.why !== "壞了規矩" && S.game !== "timer") {
    if (mine || s.mode === "local") { sipQ.push(o); flushSip(); }
    Mc.tell(s, o);
    return;
  }
  const show = () => {
    clearTimeout(h);
    sipTs = sipTs.filter(t => t !== h);
    delete o.reveal;
    if (App.sess !== s || !mine && s.mode !== "local" && s.S?.g?.r !== o.round) { sipQ = sipQ.filter(q => q !== o); upd(); return; }
    Mc.tell(s, o);
    App.cheers = mine || wide || S.game === "mine" ? null : o;
    if (!mine && !wide && stage.ok && S.g?.ph !== "end") void stage.drink(o.who, o.n, o.ns);
    if (mine || wide) flushSip();
    upd();
  };
  const h = setTimeout(show, S.game === "timer" && S.g?.ph === "end" ? 2150 : later(S));
  sipTs.push(h);
  if (mine || wide) { o.reveal = show; sipQ.push(o); }
}
const need = (f, t, label) => { if (me.name) f(); else sheet("me", { then: f, t, label }); };
const openRoom = () => need(async () => { if (App.wait) return; const origin=surface(); App.wait = 1; upd(); try { const { code } = await api("/room", {}); App.wait = 0; if (App.sess || App.page !== "home" || App.sheet) return upd(); const room = new Room(code); room.welcome = true; sit(room, code); } catch { App.wait = 0; if (origin===surface()) toast("開桌失敗，請檢查網路再按開桌，或用一支手機輪流玩"); upd(); } }, "取名開桌", "開桌邀朋友");
const joinRoom = c => { c = tableCode(c); if (!/^[A-Z]{4}$/.test(c)) return toast("桌號是四個英文字母"); need(() => { sheet(); sit(new Room(c), c); }, `加入 ${c} 桌`, "用這個造型入座"); };
const joinFan = c => need(() => { sheet(); sit(new Room(c, 1, 1), "fan/" + c); }, "先取個名字", "坐觀眾席");
const solo = () => need(() => { sheet(); sit(new Here("solo", [{ id: me.id, name: me.name, av: me.av }, ...[["阿明", 0], ["小美", 1], ["老闆", 2]].map(([name, a], i) => ({ id: "b" + i + uid(6), name, av: cast(a), bot: 1 }))]), ""); }, "取名試玩", "跟電腦練");
const localGo = (names, k) => {
  sheet();
  const s = new Here("local", names.map((n, i) => ({ id: uid(12), name: n, av: n === me.name ? me.av : cast(i) })));
  if (k && s.T.can(k)) s.menuChoice = { query: GAMES[k].n };
  sit(s, "");
};

// ── 給各遊戲面板用的資料 ──
function outfit(S,id,av) {
  const side=S.game==="gun" && S.g?.nt ? S.g.tms?.[id] : null;
  if (side==null || !av) return av;
  const a=lookOf(av);
  a[5]=[2,1,6][side];
  return a;
}
function ctx(s) { const S = s.S, my = s.me, P = i => S.players.find(p => p.id === i), raw = i => i === "fans" ? "觀眾席" : (P(i)?.name || S.g?.cpu?.[i]?.name || "離席的人") + (S.g?.departed?.includes(i) ? "（先走）" : ""), nm = i => s.mode !== "local" && i === my ? "你" : raw(i); return { stage, sheet, flush: flushSip, sipPending: !!(App.sip || sipQ.length), sipBusy, quiet: () => !sipBusy() && !App.sheet, idle: () => !S.game || !S.g || S.g.ph === "end" || GAMES[S.game].f === "talk", S, g: S.g, me: my, sess: s, P, raw, nm, names: L => L?.length > 4 && S.players.filter(p => p.on).every(p => L.includes(p.id)) ? "全桌" : (L || []).map(i => [...nm(i)].join("\u2060")).join("、") /* 名字中間不換行 */, ids: S.players.filter(p => playing(S, p)).map(p => p.id), duo: S.players.filter(p => playing(S, p) && (!S.only || S.only.includes(p.id))).map(p => p.id), pic, tub: av => shot.tub(av), full: i => shot.body((P(i) || S.g?.cpu?.[i] || {}).av, 420), pose: (i, k, size) => shot.pose((P(i) || {}).av || [0, 0, 1, 3, 2, 0, 0, 0], k, size), outfit: i=>outfit(S,i,P(i)?.av), actor: (i, k) => shot.actor(outfit(S,i,(P(i) || S.g?.cpu?.[i] || {}).av), k, S.game==="gun" && S.g?.nt ? ["#1479d6","#e0321f","#209659"][S.g.tms[i]] : ""), local: s.mode === "local", boss: s.mode !== "room" || S.host === my, act: (a, x) => s.act(a, x), cur: () => ctx(App.sess) }; }

// ═════ 畫面 ═════
const Home = () => { const old = store.get("table"), prac = store.get("solo"), more = !old && prac?.players?.some(p => !p.bot) && Date.now() - prac.seen < 12 * 3600e3;
  return html`<div class="bar" style="justify-content:flex-end;position:absolute;right:0;top:var(--st);z-index:3"><button class="mec" onClick=${() => { sfx("tap"); sheet("prof"); }} aria-label="我的紀錄">${me.name ? html`<img class="cup" src=${pic(me.av)} alt=""/><span>紀錄</span>` : html`<span style="padding-left:8px">取名選造型</span>`}</button></div>
  <header class="logo"><h1 aria-label="呼乾啦"><span>呼</span><span>乾</span><span>啦</span></h1><p>${menuKeys.length} 款遊戲，可連線或輪流玩</p></header><div class="gap" data-stage></div>
  <main class="home"><button class="b" disabled=${App.wait} onClick=${() => { sfx("ok"); openRoom(); }}>${App.wait ? "開桌中" : "開一桌"}<small>人手一支手機</small></button>
  <${CodeEntry} draft=${early?.code}/>
  <div class="alt"><button class="lk" onClick=${() => { sfx("tap"); solo(); }}><b>跟電腦練</b><small>自己練</small></button><button class="lk" onClick=${() => { sfx("tap"); sheet("names"); }}><b>一支手機輪流玩</b><small>一支手機傳著玩</small></button>${innerWidth >= 900 && html`<button class="lk" onClick=${() => { sfx("tap"); sheet("tv"); }}><b>當大螢幕</b><small>這台轉播給大家看</small></button>`}</div>
  ${old && html`<button class="b drk sm" onClick=${() => { sfx("ok"); sit(new Here("local", [], old), ""); }}>繼續上次的輪流玩</button>`}${more && html`<button class="b drk sm" onClick=${() => { sfx("ok"); sit(new Here("solo", [], prac), ""); }}>繼續剛剛的練習</button>`}<p class="fine">未滿十八歲請喝飲料。喝酒不開車。</p></main>`; };

function RoundSip({ c }) {
  const o = App.roundSip, n = o.ns?.[c.me] || o.n, p = c.P(c.me);
  const crossings = (total, count) => Math.floor(total / 8) > Math.floor((total - count) / 8);
  const water = c.local ? o.who.some(id=>!c.P(id)?.dry && crossings(c.P(id)?.sips, o.ns?.[id] || o.n))
    : !p?.dry && crossings(o.total, n);
  const finish = () => {
    if (App.roundSip !== o || c.locked) return;
    App.paid = c.g?.r || true;
    App.roundSip = null;
    // 本機立即確認，反悔期過後才通知同桌。
    const commit = () => {
      if (App.undo?.o !== o) return;
      clearTimeout(App.undo.timer);
      App.undo = null;
      if (!c.local) c.sess.send({ t:"drank",r:c.g.r });
      flushSip();
      upd();
    };
    App.undo = { o, commit, water, stage:c.stage, timer:setTimeout(commit, 2000) };
    if (c.stage?.ok && !c.stage.hidden) void c.stage.drink(c.local ? o.who : [c.me], o.n, o.ns);
    sfx("gulp");
    upd();
  };
  return html`<button class="roundDue" disabled=${c.locked} onClick=${finish}>我喝了<small>${c.local ? c.names(o.who) : p?.dry ? "飲料" : ""}${o.ns && c.local ? "各自確認" : SIPS(n)}</small></button>`;
}
function Paid({ pay } = {}) {
  const undo = pay || App.undo;
  const restore = () => {
    if (pay) return pay.cancel();
    if (!undo || App.undo !== undo) return;
    clearTimeout(undo.timer);
    undo.stage?.cancelDrink();
    App.roundSip = undo.o;
    App.undo = App.paid = null;
    upd();
  };
  return html`<span class="paid" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14l-2 16H7zM6 9h12M3 22h18"/></svg><span>喝完了${undo?.water && html`<small aria-label="喝滿八口，先喝水">先喝水</small>`}</span>${undo && html`<button onClick=${restore}>還沒</button>`}</span>`;
}
const cupExit = C => C.ph === "over" ? "回菜單" : C.log.length ? "結束對抗賽並頒獎" : "取消對抗賽";
function back(c) {
  const {S}=c;
  if (c.locked) return;
  if (!c.boss) return sheet("bye");
  if (S.cup) {
    if (!S.game && S.cup.ph==="pick") return c.act("cup",["set"]);
    return sheet("cupq");
  }
  if (S.game && c.g.ph!=="end" && App.finishedRound!==c.g.r) return sheet("stop");
  if (S.game || S.lob) return c.act("menu");
  sheet("bye");
}
const STORY = new Set(["spy","chain","stroke","sneak","king","bottle","fib","quip","soup","sheep","gossip","letter","sign","deep","bomb"]);
const Bar = ({ c, t, slim }) => { const N = c.S.plan, notice = c.S.game !== "mine" && !App.sip && App.cheers; if (slim) return html`<div class="mnb">${App.undo ? html`<${Paid}/>` : App.roundSip && !c.locked && html`<${RoundSip} c=${c}/>`}<${Ic} n="menu" l="桌邊選單" on=${() => sheet("menu")}/></div>`; return html`<div class="bar" style="position:relative;z-index:12"><${Ic} n=${c.boss && (c.S.cup?.ph==="pick" || c.S.lob || c.S.game && !c.S.cup) ? "back" : "close"} l=${!c.boss ? "離席" : c.S.cup?.ph==="pick" ? "回分隊" : c.S.cup ? c.S.game ? "結束這場" : cupExit(c.S.cup) : c.S.game || c.S.lob ? "回菜單" : "離席"} disabled=${c.locked} on=${()=>back(c)}/><h1 class=${[...t].length > 4 && c.S.g ? "l" : ""}>${App.undo || App.paid && App.paid === c.g?.r ? html`<${Paid}/>` : App.roundSip && !c.locked && (c.S.g?.ph !== "end" || c.settled) ? html`<${RoundSip} c=${c}/>${c.owe && html`<button class="sipOwe" aria-label="先記帳，晚點喝" onClick=${c.owe}>記帳</button>`}` : c.g?.late ? html`<${Late} c=${c}/>` : notice ? html`<${SipLine} c=${c} o=${notice}/>` : App.message ? html`<span class="tableMsg">${App.message.t}</span>` : t}</h1>${c.S.g && html`<${Ic} n="help" l="這款怎麼玩" on=${() => sheet("how", { k: c.S.game })}/>`}${!c.local && html`<${Ic} n="say" l="喊話" on=${() => sheet("emo")}/>`}<${Ic} n="menu" l="桌邊選單" on=${() => sheet("menu")}/></div>${N && html`<div class="prog" role="img" aria-label=${`合菜第 ${N.i + 1} 道，共 ${N.p.length} 道`}>${N.p.map((_, i) => html`<i class=${i < N.i ? "d" : i === N.i ? "n" : ""}/>`)}</div>`}`; };
// 每次畫面更新都重算，房主先點開再等人入座也會跟著變
const whyNot = (c, k, n = available(c.S).length) => { const d = GAMES[k]; return d.max && n>d.max ? "最多 "+d.max+" 人" : c.local && n > passMax(k) ? "請改用每人一支手機" : c.sess.mode === "solo" && NOBOT.includes(k) ? "跟朋友玩，" + (d.phones ? "每人一支手機" : "可輪流玩") : c.local && d.phones && !(available(c.S).length<=d.localMax) ? "每人一支手機" : n < d.min ? `還差 ${d.min-n} 人` : ""; };
function recentGames() {
  const keys = store.get("recent");
  return Array.isArray(keys) ? keys.filter(k => typeof k === "string" && has(k)) : [];
}
const menuKeys = Object.keys(GAMES).filter(has);
const menuOrder = CATS.flatMap(q=>menuKeys.filter(k=>catOf(k)===q.id));
function duration(k,c) {
  const d=GAMES[k];
  if (k==="fib") return "填數字 15 秒，猜題最多 15 秒";
  if (k==="soup") return "問答 90 秒";
  if (k==="brow") return available(c.S).length<4?"合作 60 秒":"每隊 60 秒";
  if (k==="quip") return "寫 15 秒，每組投 5 秒";
  if (k==="seat") return "逐輪減椅";
  if (k==="sheep") return "每輪吆喝 5 秒，吃或掀 6 秒";
  if (k==="tug" && !c.local) return Math.ceil(tugEnd)+" 秒內";
  if (k==="slide") return c.local?"每人三杯，輪流推、一起滑":"三輪同時推，每輪五秒";
  if (k==="mine") return c.local?"每人 10 秒":available(c.S).length>=7?"24 秒內":"36 秒內";
  if (k==="bomb") return "約 20 秒";
  const seconds=d.score && d.limit ? Math.floor(d.limit/1000) :
    ({gun:40,splash:45,snake:45,dodge:c.local?20:45,race2:49,tag:40,floor:40,sumo:30})[k];
  if (c.local && (d.score || k==="dodge") && seconds) return "每人 "+seconds+" 秒";
  return seconds ? seconds+" 秒" : d.mins+" 分鐘";
}
const searchText = value => value.normalize("NFKC").toLowerCase().replace(/\s/g, "").replace(/臺/g, "台");
const aliases = {
  brawl:"大亂鬥 打架 混戰", slide:"推酒杯 滑杯 冰壺", splash:"丟水球 水戰 水球", tank:"坦克大戰 戰車 酒桶車",
  gun:"槍戰 射瓶蓋 射擊", sumo:"相撲 推人 碰杯", floor:"地板消失 掉下去 踩地板", dodge:"躲避球 閃球 丟球",
  race2:"賽車 飆車 送外賣", tag:"鬼抓人 抓鬼 傳鞭炮", seat:"大風吹 搶椅子 音樂椅", snake:"貪吃蛇 蛇蛇 酒蟲",
  run:"走直線 酒醉走路 走回家", rush:"忙中出錯 手速挑戰 反應力", roach:"小強 拍蟑螂 打小強", catch:"接豆子 撿毛豆 接菜",
  stack:"疊疊樂 疊高高 疊籠子", bang:"敲碗公 打碗 節奏敲碗", tray:"端盤子 平衡 端啤酒", order:"記菜名 點餐 記憶點菜",
  react:"搶酒杯 比反應 搶杯子", tug:"拉繩子 拔河比賽 拉鋸", timer:"默數 計時 數秒", liar:"大話骰 吹牛 骰盅 骰子",
  bowl:"十八仔 十八豆 擲骰子", gate:"射門 撞柱 夾牌", nine:"九宮格 猜大小 比大小 疊牌 撲克牌", spy:"臥底 白板 誰是卧底", sneak:"抓小偷 偷喝酒 偷酒",
  haunt:"找替死鬼 抓替身 交替", raid:"打王 打魔王 打酒桶", far:"比大小 差多少 猜數字", stroke:"冒牌畫家 假畫家 接力畫 畫畫 畫圖",
  fib:"瞎掰王 說謊大賽 唬爛", bottle:"轉瓶子 真心話大冒險 轉酒瓶", bomb:"傳炸彈 炸彈接龍 燙手山芋", mine:"踩地雷 掃雷 地雷酒",
  king:"國王遊戲 抽國王 國王命令", shrimp:"賭蝦 跑蝦 蝦子賽跑", draw:"你畫我猜 畫畫猜題 猜圖 畫圖 畫家", chain:"傳話 畫畫接龍 傳聲筒",
  sheep:"掛羊頭賣狗肉 羊肉 掀牌 吃或掀", quip:"神回復 接梗 金句王", sign:"店名 取名 開店", brow:"比手畫腳 猜猜我是誰 額頭猜詞 你比我猜",
  soup:"情境推理 猜故事 龜湯", gossip:"講壞話 八卦 說壞話", letter:"寫信 匿名告白 猜作者", likely:"誰最可能 指人 最有可能",
  never:"我從沒 我沒做過 我有你沒有", minor:"少數決 二選一 站隊", know:"默契大考驗 好友測驗 你了解我嗎", deep:"深夜談心 真心話 聊天",
  shout:"喊單 廚房 喊指令", cipher:"機密代號 猜代碼 密碼戰", wave:"電波 默契頻率 猜指針"
};
const namesByGame = Object.fromEntries(menuKeys.map(k => [k,[GAMES[k].n,...(aliases[k] || "").split(" ")].map(searchText)]));
const searchIndex = Object.fromEntries(menuKeys.map(k => [k, [...namesByGame[k],searchText(GAMES[k].d)].join(" ")]));
function distance(a,b) {
  const row = Array.from({length:b.length+1},(_,j)=>j);
  for(let i=1;i<=a.length;i++){
    let prev=row[0]; row[0]=i;
    for(let j=1;j<=b.length;j++){
      const old=row[j];
      row[j]=Math.min(old+1,row[j-1]+1,prev+Number(a[i-1]!==b[j-1]));
      prev=old;
    }
  }
  return row[b.length];
}
function searchMenu(pool, term) {
  if (!term) return { results: pool };
  const direct = pool.filter(k => searchIndex[k].includes(term));
  if (direct.length) return { results: direct };
  const ranked = pool.map(k => ({
    k, score: Math.min(...namesByGame[k].map(name => distance(term.slice(0,32), name)))
  })).sort((a, b) => a.score - b.score);
  const near = ranked.filter(r => r.score === 1 && term.length > 1);
  if (near.length) return { results: near.map(r => r.k), hint: "你是不是想找" };
  return { results: ranked.slice(0,3).map(r => r.k), hint: "查無相符遊戲，最接近的是" };
}
function shortlist(c, minutes, mood, seats, query = "", preview = false) {
  const term = searchText(query);
  const n = c.sess.mode==="room" && seats>0 ? seats : available(c.S).length;
  return menuKeys.filter(k => {
    const d=GAMES[k];
    if (term && !searchIndex[k].includes(term) || minutes && d.mins>minutes || mood && catOf(k)!==mood) return false;
    if (seats===-1 && !c.local) return true;
    if (preview && c.local) return n<=passMax(k) && (!d.phones || n<=d.localMax);
    return !whyNot(c,k,n);
  });
}
const plays = (c, k) => c.S.cnt[k] || (k === "deep" && Object.keys(c.S.dt || {}).length ? 1 : 0);
function lucky(c, keys) {
  const n = available(c.S).length, pool = keys.filter(k => has(k) && k !== c.S.lob && !whyNot(c, k, n)), count = k => plays(c, k);
  const least = Math.min(...pool.map(count)), choices = pool.filter(k => count(k) === least);
  return choices[Math.floor(Math.random() * choices.length)];
}
function drawDish(c, keys) {
  if (!c.boss) return;
  const now = c.sess.now();
  const prior = store.get("draws"), drawn = Array.isArray(prior) ? prior.filter(k => has(k)) : [];
  const allowed = keys.filter(k => has(k) && k !== c.S.lob && !whyNot(c,k));
  const pool = dishes(c.S, allowed, now);
  // 同樣少玩的菜先抽還沒推薦的，保留晚場的輕鬆選項。
  const least = Math.min(...pool.map(k => plays(c,k)));
  const tied = pool.filter(k => plays(c,k) === least);
  const unseen = tied.filter(k => !drawn.includes(k));
  const recent = recentGames();
  const fresh = unseen.filter(k => !recent.includes(k));
  const k = fresh.length || unseen.length ? lucky(c, fresh.length ? fresh : unseen)
    : lucky(c, drawn.filter(k => tied.includes(k)).slice(0, Math.max(1, Math.floor(tied.length / 2))));
  if (!k || !c.boss) return;
  store.set("draws", [...drawn.filter(x => x !== k), k]);
  sfx("dice"); App.drawn = k; c.act("lob", k);
}
// 欠的酒，想到再還
function Owe({ c }) {
  const s = c.sess, p = c.P(c.me), n = p?.owe;
  if (c.S.rcp || c.local || !n) return null;
  const finish = () => {
    if (s.pendingPay) return;
    const cancel = () => {
      if (s.pendingPay?.cancel !== cancel) return;
      clearTimeout(timer);
      s.pendingPay = null;
      upd();
    };
    const timer = setTimeout(() => {
      cancel();
      if (App.sess === s && !s.S.rcp) c.act("pay", n);
    }, 2000);
    s.pendingPay = { cancel };
    sfx("gulp");
    upd();
  };
  const left = n - (s.pendingPay ? 1 : 0);
  return html`<div class="owe"><p>${left ? (p.dry ? "飲料還欠" : "你還欠") + SIPS(left) : "已還清"}</p>${s.pendingPay ? html`<${Paid} pay=${s.pendingPay}/>` : html`<button class="b red sm" onClick=${finish}>我喝了<small>一口</small></button>`}</div>`;
}
// 可先照預計人數看，開局仍依實到人數。
function Filters({ n, filters, change, room }) {
  const [minutes, mood, seats] = filters;
  return html`<div class="finder">
    ${room && html`<select aria-label="預計人數" value=${seats} onChange=${e => change([minutes, mood, +e.target.value])}><option value="0">這桌 ${n} 人</option><option value="-1">全部款式</option>${Array.from({ length: MAX - 1 }, (_, i) => html`<option value=${i + 2}>預計 ${i + 2} 人</option>`)}</select>`}
    <select aria-label="時間" value=${minutes} onChange=${e => change([+e.target.value, mood, seats])}><option value="0">不限時間</option>${[1,2,3,5,10].map(m => html`<option value=${m}>${m} 分內</option>`)}</select>
    <select aria-label="氣氛" value=${mood} onChange=${e => change([minutes, e.target.value, seats])}><option value="">所有氣氛</option>${CATS.map(q => html`<option value=${q.id}>${q.n}</option>`)}</select>
  </div>`;
}
const invite = code => share(`來呼乾啦，桌號 ${code}`, out(code));
function ShortTable({c,k}){
  const n=available(c.S).length, need=GAMES[k].min-n;
  const other=["sign","know","likely",...menuKeys].find(i=>!whyNot(c,i,n));
  return html`<div class="shortTable">
    <b>還差${need===1?"一":need}位</b>
    ${c.sess.mode==="solo"&&!NOBOT.includes(k)&&GAMES[k].min<=10?
      html`<button class="lk" onClick=${()=>{
        const s=c.sess;
        for(let i=n;i<GAMES[k].min;i++) s.T.addPlayer("b"+uid(6),"電腦"+i,cast(i),1);
        s.changed();sheet();c.act("lob",k);
      }}>加電腦補位</button>`:html`<button class="lk" onClick=${()=>sheet("qr")}>邀朋友入座</button>`}
    ${other&&html`<button class="b" onClick=${()=>{if(!c.boss)return suggest(c,other);sheet();c.act("lob",other)}}>${c.boss?"換玩":"建議"}${GAMES[other].n}</button>`}
  </div>`;
}
function OtherMode({ c, k }) {
  if (c.sess.mode === "room" || c.local && !GAMES[k].phones) return null;
  if (GAMES[k].phones) return html`<button class="b mt sheetAction" onClick=${() => { stand(false); openRoom(); }}>開一桌</button>`;
  return html`<button class="b mt sheetAction" onClick=${() => { stand(false); sheet("names", { k }); }}>一支手機輪流玩</button>`;
}
// 牌面跟手捲動，放手即停，兩份清單使用同一手勢。
const listDrag = {
  onPointerDown(e) {
    if (!press?.key || press.id !== e.pointerId || e.pointerType !== "touch") return;
    const list = e.currentTarget.closest(".scr,.cupList,.sheet");
    press.list = list; press.top = list.scrollTop;
  },
  onPointerMove(e) {
    const d = press;
    if (!d?.list || d.id !== e.pointerId || !e.buttons) return;
    const y = d.y - e.clientY;
    if (!d.moved && Math.abs(y) < 6) return;
    if (!d.moved) { d.moved = true; e.currentTarget.setPointerCapture(e.pointerId); }
    d.list.scrollTop = d.top + y;
  }
};
function PracticeSeats({ c, n }) {
  const adjust = delta => {
    const session = c.sess, table = session.T;
    const bots = table.S.players.filter(p => p.bot && p.on);
    if (session.mode !== "solo" || table.S.g || table.S.cup) return;
    if (delta < 0 && bots.length > 1) table.drop(bots[bots.length-1].id);
    if (delta > 0 && bots.length < 9) {
      const old = table.S.players.find(p => p.bot && !p.on);
      const i = bots.length;
      if (old) table.addPlayer(old.id);
      else table.addPlayer("b"+i+uid(6), ["阿明","小美","老闆","大雄","怡君","阿華","小安","阿誠","珍珠"][i], cast(i), 1);
    }
    if (table.S.lob && !optionAllowed(table.S,table.S.lob,table.S.opt[table.S.lob] || 0))
      table.act(session.me,"opt",table.S.lob==="gun"?2:0);
    session.changed();
  };
  return html`<div class="practiceSeats"><span>幾個人玩</span><button aria-label="減少電腦" disabled=${n<=2} onClick=${()=>adjust(-1)}>−</button>
    <strong aria-live="polite">${n}</strong>
    <button aria-label="增加電腦" disabled=${n>=10} onClick=${()=>adjust(1)}>+</button></div>`;
}
function Lobby({ c }) {
  const S = c.S, n = available(c.S).length, w = {}; Object.values(S.wish).forEach(k => w[k] = (w[k] || 0) + 1); const why = k => whyNot(c, k, n);
  const room = c.sess.mode === "room", H = c.P(S.host), sug = Object.keys(w).filter(k => has(k) && !why(k)).sort((a, b) => w[b] - w[a]).slice(0, 4);
  const scroll = useRef(), [choice, setChoice] = useState(c.sess.menuChoice || {});
  const { filters = [0, "", 0], query = "", expand = false } = choice;
  const term = searchText(query);
  const preview = room && n === 1 && !choice.filters;
  const active = preview || term ? [filters[0], "", filters[2] || -1] : filters;
  const solo = c.sess.mode === "solo";
  const pool = shortlist(c, active[0], active[1], active[2] || -1, "", true);
  const { results: keys, hint } = searchMenu(pool, term);
  const ready = keys.filter(k => !why(k)), missing = menuKeys.length - ready.length;
  const limits = keys.some(k => n > GAMES[k].max) ? "要調整人數或各拿手機" : "要更多人或各拿手機";
  const label = k => n < GAMES[k].min ? `還差 ${GAMES[k].min-n} 人` :
    solo && NOBOT.includes(k) ? "要真人" : why(k);
  const mood = active[1];
  const browsing = S.browse?.host === S.host ? S.browse : null;
  const hostPick = browsing ? browsing.pick : c.sess.lastPick;
  const hostCat = CATS.find(q => q.id === (browsing?.cat || (hostPick && catOf(hostPick))));
  useEffect(() => {
    if (room && c.boss && mood !== (browsing?.cat || "")) c.act("browse", [mood]);
  }, [room, c.boss, mood]);
  useLayoutEffect(()=>{
    if(!room || c.boss || !browsing) return;
    const k=browsing.pick;
    const cat=k?catOf(k):browsing.cat;
    const next={filters:[0,cat,k?-1:0]};
    c.sess.menuChoice=next;
    setChoice(next);
    c.sess.menuTop=scroll.current.scrollTop=0;
    if(k&&GAMES[k].min>n) sheet("how",{k,pick:1});
    else if(App.sheet?.n==="how"&&App.sheet.p.pick) sheet();
  },[room,c.boss,browsing?.host,browsing?.cat,browsing?.pick]);
  const filtered = !!(filters.some(Boolean) || query);
  const change = patch => {
    c.sess.menuChoice = patch ? { ...choice, ...patch } : {};
    setChoice(c.sess.menuChoice); c.sess.menuTop = scroll.current.scrollTop = 0;
  };
  useLayoutEffect(() => {
    const el = scroll.current;
    // 等外層套好橫直版寬度再還原。
    const top = c.sess.menuTop || 0;
    const frame = requestAnimationFrame(() => { el.scrollTop = top; });
    const save = () => { c.sess.menuTop = el.scrollTop; };
    el.addEventListener("scroll", save, { passive:true });
    return () => { cancelAnimationFrame(frame); el.removeEventListener("scroll", save); };
  }, []);
  const pick = k => {
    c.sess.menuTop = scroll.current.scrollTop;
    sfx("card");
    if (solo && NOBOT.includes(k)) return toast(GAMES[k].phones ? "要真人一起玩，請開一桌，一人一支手機" : "要真人一起玩，請開一桌或選一支手機輪流玩");
    if (room && c.boss && why(k)) c.act("browse", [mood, k]);
    if (why(k) || !c.boss) return sheet("how", { k, pick: 1 });
    c.act("lob", k);
  };
  const previousType = has(S.lastDish) && catOf(S.lastDish);
  const fresh = ready.filter(k => !plays(c, k) && catOf(k) !== previousType);
  const now = pace(S, c.sess.now()), tried = Object.keys(S.cnt).length;
  const rounds = Object.values(S.cnt).reduce((n,x) => n+x,0);
  const say = lines => lines[rounds % lines.length];
  const mix = tried > 0 && now < 3 && fresh.length > 0;
  const self = c.P(c.me), wish = S.wish[c.me], returning = twins(c)[0];
  const tip = preview ? "等人時可以先看玩法" : query && keys.length === 1 && why(keys[0]) ? why(keys[0]) : ready.length < keys.length ? `現在能玩 ${ready.length} 款` : "符合目前人數";
  const hostLine = room && H && html`<div class="hostLine"><b>${c.boss ? "你是房主" : `房主是${c.raw(S.host)}`}</b>
    ${c.boss ? n > 1 && html`<button onClick=${() => { sfx("tap"); sheet("hostto"); }}>交接房主</button>`
      : html`<span aria-live="polite">${has(hostPick) ? "房主點了" + GAMES[hostPick].n : hostCat ? "房主在看" + hostCat.n : S.lastDish ? "房主在選下一款" : "點遊戲推薦給房主"}</span>`}</div>`;
  const role = room && H && html`${self?.nm && self.name !== self.nm && html`<p class="nightLine">有人同名，你是「${self.name}」。換手機？局間請房主合併紀錄。</p>`}
  ${returning && html`<button class="b pap sm mt" onClick=${() => sheet("sameq", returning)}>確認${returning[0].name}是否換手機</button>`}
  ${!c.boss && has(wish) && html`<button class="b pap sm mt" onClick=${() => suggest(c, wish)}>收回建議「${GAMES[wish].n}」</button>`}
  ${c.boss && sug.length > 0 && html`<div class="sug"><small>朋友推薦</small>${sug.map(k => html`<button key=${k} data-pick=${k} onClick=${() => { sfx("card"); c.act("lob", k); }}>${GAMES[k].n}<b>${w[k]} 人</b></button>`)}</div>`}`;
  return html`<${Bar} c=${c} t=${self && !room ? self.name : "今晚玩什麼"}/><div class="gap menuSpace" data-stage>
    <div class="tableGuests peopleGames">${S.players.filter(p=>p.on).map(p=>html`<span key=${p.id}><img alt="" src=${pic(p.av)}/>${p.name}</span>`)}</div>
  </div><section class="lob">
  ${c.sess.mode==="solo" && !S.cup ? html`<${PracticeSeats} c=${c} n=${n}/>` : html`<div class="roster">${S.players.filter(p => p.on).map(p => html`<span key=${p.id}><img alt="" src=${pic(p.av)}/>${p.name}${room && S.host === p.id && " · 房主"}</span>`)}</div>`}
  ${c.sess.mode === "room" && html`<div class="inv"><div class="cd"><small>桌號 · 已入座 ${n} 人</small><strong>${S.code}</strong></div><${Ic} n="qr" l="顯示掃碼" on=${() => sheet("qr")}/><button class=${n > 1 ? "b pap sm" : "b sm"} style="width:auto;flex:0 0 auto" onClick=${() => { sfx("tap"); invite(S.code); }}>分享連結</button></div>`}
  <div class="scr" ref=${scroll} ...${listDrag}><div class="findBar">
    ${hostLine}
    <div class="findLine"><input type="search" placeholder="搜尋遊戲或玩法" aria-label="搜尋遊戲或玩法" autocomplete="off" enterkeyhint="search" value=${query} onInput=${e => change({ query: e.target.value })} onKeyDown=${e => { if (e.key === "Enter" && !e.isComposing) e.target.blur(); }}/>
    <button aria-expanded=${expand} onClick=${() => change({ expand: !expand })}>${expand ? "收起" : "篩選"}</button>
    ${filtered && html`<button onClick=${() => change(null)}>重設</button>`}</div>
    ${expand && html`<${Filters} room=${room} n=${n} filters=${active} change=${filters => change({ filters })}/>`}
    <div class="quickCat">${[{id:"", n:"全部"}, ...CATS].map(q => html`<button key=${q.id} aria-pressed=${q.id === mood} class=${!c.boss && hostCat?.id === q.id ? "hostCat" : ""} onClick=${() => change({ query:"", filters:[filters[0], q.id, filters[2]] })}>${q.n}</button>`)}</div>
  </div>
  <div class="menuExtras">${!query && html`<button class="teamCard" data-pick="cup" disabled=${!c.boss || n < 2} onClick=${() => { sfx("ok"); n>2 ? sheet("cupstart") : c.act("cup", ["new"]); }}><b>團隊對抗賽</b><small>${n < 2 ? "兩人起" : !c.boss ? "房主開賽" : "分隊搶分"}</small></button>`}
  ${c.boss && n > 1 && ready.length > 0 && !query && html`<button class="b rnd" onClick=${() => drawDish(c, mix ? fresh : ready)}>幫我挑一款<small>${mix ? say(["這桌沒玩過的","換個類型嚐鮮","挑一道新菜","這桌還沒點過","換一道試試"]) : tried && !now ? say(["再來一道","換個口味","再點一盤"]) : now === 3 ? say([course[3],"坐著聊兩句","慢慢來","輕鬆玩一輪"]) : now === 4 ? say([course[4],"收桌前聊聊","最後來道小菜"]) : course[now]}</small></button>`}
  </div>

  ${!term && now >= 3 && html`<p class="nightLine">${now === 4 ? say(["最後聊一題？從桌邊選單結帳、存合照。","準備收桌？選單裡能結帳、存合照。","聊完這輪，記得開選單結帳留合照。"]) : say(["先喝水，吃兩口菜。等大家回來再挑。","喝水歇一下，等大家吃完再開。","先喝水，這輪換誰來推薦？","趁熱夾菜，喝水潤個喉嚨。"])}</p>`}
  ${c.local && n>4 && html`<p class="c">五人以上已隱藏限四人的遊戲，改用每人一支手機就能玩。</p>`}
  <div class=${!c.local && self ? "menuNote withDrink" : "menuNote"} role="status">${hint && keys.length ? hint + " " + keys.length + " 款" : !filtered ? html`<span>這桌能玩 ${ready.length} 款${missing>0 && html`<small>有 ${missing} 款${limits}</small>`}</span>` : keys.length ? keys.length + " 款 · " + tip : "沒有符合的遊戲，試試其他關鍵字或人數"}${!c.local && self && !query && html`<button class="drinkChoice" aria-pressed=${!!self.dry} onClick=${() => { const dry = !self.dry; c.act("dry", dry ? 1 : 0); toast(dry ? "已換成飲料，一樣能玩" : "已取消不喝酒設定"); }}>${self.dry ? "已選飲料" : "我不喝酒"}</button>`}</div>

  ${!keys.length && html`<button class="b pap sm" onClick=${() => change({ filters: [0, "", -1], query: "", expand: false })}>查看全部可玩款式</button>`}
${CATS.filter(q => keys.some(k => catOf(k) === q.id)).map(q => html`<div class="sec" id=${"cat-" + q.id}><h2>${q.n}</h2><p>${q.d}</p></div><div class="wall">${keys.filter(k => catOf(k) === q.id).map(k => { const d = GAMES[k], no = why(k); return html`<button key=${k} data-pick=${k} class=${`dish${!c.boss && hostPick===k?" hostPick":""} f-${q.id}${no ? " no" : ""}${S.wish[c.me] === k && !c.boss ? " want" : ""}`} aria-label=${`${d.n}，${no ? label(k) : c.local && k === "likely" ? "看看大家會不會指向同一個人！" : d.d}`} onClick=${() => pick(k)}><${Mark} k=${k}/><b class=${[...d.n].length > 4 ? "l" : ""}>${d.n}</b><small>${no ? label(k) : duration(k,c)}</small>${w[k] && html`<i>${w[k]}人</i>`}</button>`; })}</div>`)}
  ${query && keys.length === 1 && why(keys[0]) && (!c.local || GAMES[keys[0]].phones) && html`<${OtherMode} c=${c} k=${keys[0]}/>`}<${Owe} c=${c}/>${role}<${Regulars} c=${c}/>  <details class="sets" hidden=${!!query || !c.boss && !S.tame && !S.slow}><summary>${c.boss ? "合菜與作答設定" : "本桌設定"}</summary>${c.boss && html`<div class="sec"><h2>合菜</h2><p>${c.boss ? "幫你排好順序，一路玩到收據" : "房主可以一次點一套"}</p></div><div class="plans">${PLANS.map((p, i) => html`<button class="plan" disabled=${!c.boss || n < p.min} onClick=${() => { sfx("ok"); c.act("plan", i); }}><b>${p.n}</b><span>${pace(S,c.sess.now()) >= 3 ? pace(S,c.sess.now()) === 4 ? "最多兩道輕鬆的，吃完結帳。" : "今晚慢慢玩，只上猜心和聊天的菜。" : p.d}${n < p.min ? `要 ${p.min} 個人。` : ""}</span></button>`)}</div>`}
  ${(c.boss || S.tame || S.slow) && html`<div class="tog">${[["tame", "同事長輩在", "不抽感情、薪水、主管的題目"], ["slow", "慢慢來", "部分作答倒數延長一半"]].map(([k, t, d]) => html`<button key=${k} aria-pressed=${!!S[k]} disabled=${!c.boss} onClick=${() => { sfx("tap"); c.act(k, S[k] ? 0 : 1); }}><i></i><b>${t}</b><small>${d}</small></button>`)}</div>`}
  </details></div></section>`;
}
// 分隊。點隊伍自己加入；房主點名字可以幫別人換隊
const lone = (c, k) => teamMode(c.S, k) === "pick" && available(c.S).length >= teamMin(k) && sides(c.S).some(l => l.length < sideMin(k) || (GAMES[k].battle || k==="run") && l.length*2!==available(c.S).length);
function Teams({ c, k }) {
  const m = teamMode(c.S, k); if (!m) return null; if (available(c.S).length < teamMin(k)) return html`<p class="c mt">${teamMin(k) > 3 ? "四" : "三"}個人以上才會分隊，現在先${GAMES[k].o[0]}。</p>`;
  if (m === "rand" && k==="tag") return html`<p class="c mt">每局重新分隊，碰對手傳炮。</p>`;
  if (m === "rand" && k==="seat") return html`<p class="c mt">每局重新分隊，場上只剩自己隊就贏。</p>`;
  if (m === "rand" && k==="floor") return html`<p class="c mt">兩隊摔一樣多就免喝。</p>`;
  if (m === "rand" && k==="sumo") return html`<p class="c mt">每局重新分隊，比整隊總分。</p>`;
  if (m === "rand" && (k==="race2" || k==="tray" || GAMES[k].localMax)) return null;
  if (m === "rand" && k==="splash") return html`<p class="c mt">每局重新分隊，${GAMES[k].teamRule}。</p>`;
  if (m === "rand") return html`<p class="c mt">開打時隨機分成藍隊和紅隊，每局重新打散。輸的整隊喝。</p>`;
  return html`<${Cols} c=${c}/><p class="c mt">${lone(c, k) ? sideMin(k) > 1 ? "這款每隊至少要兩個人。" : "兩隊都要有人才能開始。" : "沒選隊就補到人少的那隊。"}</p>`;
}
// 分隊名單。房主點別人可以換隊，自己點「加入」
function Cols({ c, name }) {
  const L = sides(c.S), my = L.findIndex(l => l.includes(c.me));
  const title=i=>teamName(c.S,i), ownRow=c.boss && L.length===2;
  return html`<div class=${L.length === 3 ? "tms mt gt3 trioTeams" : "tms mt"}>${L.map((l, s) => html`<div class=${"t" + s}>${name && s===2 && (c.boss || my === s) ? html`<button class="tn" onClick=${() => { sfx("tap"); sheet("tn", { s }); }} aria-label=${`改${title(s)}的隊名`}><b>${title(s)}</b><em>改隊名</em></button>` : html`<b>${title(s)} · ${l.length} 人</b>`}${my !== s && !ownRow && !c.local && !c.sess.screen && html`<button class="joinTeam" onClick=${() => { sfx("ok"); c.act("side", s); }}>加入${title(s)}</button>`}${l.map(i => c.boss && (ownRow || i !== c.me || c.local) ? html`<button class=${i===c.me?"me":""} key=${i} aria-label=${`把${c.raw(i)}換到${title((s + 1) % L.length)}`} onClick=${() => { sfx("tap"); c.act("side", [i, (s + 1) % L.length]); }}><img src=${pic(c.P(i).av)} alt=""/><span>${c.raw(i)}</span><em>換隊</em></button>` : html`<div key=${i} class=${i === c.me ? "me" : ""}><img src=${pic(c.P(i).av)} alt=""/><span>${c.raw(i)}</span></div>`)}</div>`)}</div>`;
}
// ═════ 團隊對抗賽 ═════
const typedName = e => e.isComposing ? e.target.value : nameInput(e.target.value);
function TeamName({ c, s }) { const [n, set] = useState(c.S.cup.name[s]), v = cleanName(n), dup = c.S.cup.name.some((t, i) => i !== s && t === v), ok = () => { if (!v || dup) return; sfx("ok"); c.act("cup", ["name", [s, v]]); sheet(); }; return html`<label class="lab" for="tn">八個字以內，越囂張越好</label><input id="tn" class="in" maxlength="16" value=${n} autocomplete="off" onInput=${e => set(typedName(e))} onKeyDown=${e => e.key === "Enter" && !e.isComposing && ok()}/>${threeCup(c.S) && html`<button class="lk" onClick=${() => {
    const names = ["三杯雞", "九層塔", "炒水蓮", "金沙蝦", "蒜泥白肉", "鳳梨蝦球", "鹽酥龍珠", "塔香蛤蜊"].filter(t => t !== v && !c.S.cup.name.includes(t));
    set(names[Math.floor(Math.random() * names.length)]); sfx("dice");
  }}>隨機取名</button>`}<button class="b mt" disabled=${!v || dup} onClick=${ok}>${dup ? "跟對手同名了" : "就叫這個"}</button>`; }
function CupMenu({c,first}) {
  const [query,set] = useState(""), S=first ? {...c.S,side:{},cup:{mode:"team"}} : c.S, duel=S.cup.mode==="duel";
  const choose=k=>{
    sheet(); sfx("ok");
    if (first) c.act("cup",["new"]);
    if (k) c.act("cup",["game",k]);
  };
  const pool=cupPool(S), term=searchText(query);
  const {results:keys,hint}=searchMenu(menuOrder.filter(k=>!c.local || available(S).length<=passMax(k)),term);
  const reason=k=>!CUP[S.cup.mode].includes(k) ? duel ? "不支援單挑" : CUP.duel.includes(k) ? "只能單挑" : "不支援分隊" :
    S.mode==="solo" && NOBOT.includes(k) ? "需要真人" : c.local && GAMES[k].phones ? "每人一支手機" :
    duel ? "至少 "+GAMES[k].min+" 人" : threeCup(S) && !GAMES[k].score && k!=="gun" ? "限兩隊" :
    k==="brow" ? "每隊至少兩人" : k==="tag" && available(S).length>6 ? "最多六人" : "各隊人數要相同";
  return html`<div class="findLine"><input type="search" placeholder="搜尋遊戲或玩法" aria-label="搜尋遊戲或玩法" value=${query} onInput=${e=>set(e.target.value)}/></div>
    <div class="cupList" key=${term} ...${listDrag}>${hint && html`<p>${hint} ${keys.length} 款</p>`}${[true,false].map(ok=>{
      const list=keys.filter(k=>pool.includes(k)===ok);
      return list.length>0 && html`<h3>${ok?"能":"不能"}${duel?"單挑":"分隊"} · ${list.length} 款</h3><div class="pk w">${list.map(k=>html`<button class="o col2" data-pick=${k} key=${k} disabled=${!ok} aria-pressed=${S.cup.k===k} onClick=${()=>choose(k)}>${GAMES[k].n}<em>${ok?cupRules(S,k)[0]:reason(k)}</em></button>`)}</div>`;
    })}</div>${first && html`<button class="lk" onClick=${()=>choose()}>先分隊，晚點選</button>`}`;
}
function Cup({ c }) {
  const C = c.S.cup, L = sides(c.S), my = L.findIndex(l => l.includes(c.me)), op = (o, v) => c.act("cup", [o, v]), trio = threeCup(c.S), enough = available(c.S).length >= 6, ok = L.every(l => l.length) && (!trio || enough), d = GAMES[C.k], duel = C.mode === "duel", last = C.log[C.log.length - 1];
  useEffect(() => { if (C.ph === "over") { sfx("win"); if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; const h = setTimeout(() => stage.cheer(), 300); return () => clearTimeout(h); } }, [C.ph]);
  const host = html`<div class="wait mt"><i><u/></i>等${c.raw(c.S.host)}${C.ph === "set" ? "開賽" : C.ph === "over" ? "結帳或再比" : "按開打"}</div>`;
  const point = duel ? 1 : 2, near = C.pt.map(x => x + point >= C.to);
  const pressure = near.every(Boolean) ? "決勝戰，誰贏誰封王" : near.some(Boolean) ? `${C.name.filter((_, i) => near[i]).join("、")}贏這戰就封王` : "";
  const rank = C.pt.map((_, i) => i).sort((a, b) => C.pt[b] - C.pt[a]);
  const gap = C.pt[rank[0]] - C.pt[rank[1]];
  const early = C.ph === "over" && !C.pt.some(n => n >= C.to);
  const podium = trio && C.ph === "over" && !early;
  const place = s => C.pt[rank[1]] === C.pt[rank[2]] && s !== rank[0] ? "並列亞軍" : ["冠軍", "亞軍", "季軍"][rank.indexOf(s)];
  const score = html`<div class=${"sb cupBoard" + (C.ph==="pick" && !duel ? " cupRoster" : "") + (trio ? " trioBoard" : "")}>${(podium ? rank : L.map((_, i) => i)).map(s => html`<div class=${"t" + s + (C.ph === "over" && gap && C.win === s ? " win" : "")}>${podium && html`<em>${place(s)}</em>`}<b>${C.name[s]}</b><strong key=${C.pt[s]}>${C.pt[s]}</strong>${!trio && C.ph === "pick" && C.pt[s] > C.pt[1 - s] && html`<small>領先 ${gap} 分</small>`}${C.ph==="pick" && !duel && html`<span>${L[s].map(id=>html`<span>${c.raw(id)}</span>`)}</span>`}<i><u style=${`width:${Math.min(100, C.pt[s] / C.to * 100)}%`}/></i></div>`)}</div>`;
  if (C.ph === "set") return html`<${Bar} c=${c} t=${d?.n || "團隊對抗賽"}/><div class="gap teamSpace"></div><div class=${"pan cupSet"+(available(c.S).length>6?" crowded":"")}>
    <div class="cupBody">${c.boss && (trio || enough && !c.local) && !C.log.length && html`<div class="seg cupTeams" aria-label="隊伍數" role="group">
      ${[2,3].map(n => html`<button disabled=${n === 3 && !enough} aria-pressed=${C.pt.length === n} onClick=${() => op("teams", n)}>${n === 2 ? "兩隊" : enough ? "三隊" : "三隊需六人"}</button>`)}
    </div>`}<p class="c">${trio ? "獨贏拿兩分。每戰和總分結算時，只有一隊墊底才各喝一口。" : "團體戰贏兩分，單挑贏一分，平手沒分。先達標就贏，輸隊另喝一口。"}</p><${Cols} c=${c} name=${trio}/>${c.boss ? html`<button class="b pap sm mt shuffle" onClick=${() => { sfx("dice"); op("shuf"); }}>隨機打散</button>` : null}</div>${c.boss ? html`<div class="seg mt cupTarget" role="group" aria-label="先拿幾分獲勝">${CUP.to.map(n => html`<button aria-pressed=${C.to === n} disabled=${trio && C.pt.some(v => v >= n)} onClick=${() => { sfx("tick"); op("to", n); }}>先拿 ${n} 分</button>`)}</div>` : html`<p class="c mt">先拿 ${C.to} 分的隊伍獲勝。</p>`}
    ${c.boss ? html`<button class="b mt" disabled=${!ok} onClick=${() => { sfx("ok"); op("ready"); }}>${ok ? `開賽　${L.map(l => l.length).join(" 對 ")} · 搶 ${C.to} 分` : trio ? enough ? "每隊都要有人" : "三隊至少六人" : "兩隊都要有人"}</button>` : host}</div>`;
  if (C.ph === "over") {
    const top = Math.max(0, ...Object.values(C.mvp));
    const stars = Object.keys(C.mvp).filter(id => C.mvp[id] === top).map(c.raw);
    const sip = c.S.sip;
    return html`<${Bar} c=${c} t="頒獎"/><div class="gap" data-stage></div>
      <div class="pan c cupPrize">
        <p>共 ${C.log.length} 戰 · ${early ? "提前結算" : "勝出 " + gap + " 分"}</p>
        <h2>${!gap ? "並列第一" : html`<span>${early ? "領先" : "冠軍"}</span>${C.name[C.win]}`}</h2>
        ${score}
        ${top > 0 && html`<p class="cupRank"><b>單挑王</b> ${stars.join("、")} · ${top} 勝</p>`}
        ${!early && trio && sip?.why === "對抗賽季軍" && html`<p class="mt">季軍${C.name[rank[2]]}每人再喝一口${sip.who.some(i => c.P(i)?.dry) ? "，不喝酒的喝飲料" : ""}</p>`}
        ${!early && !trio && sip?.why === "輸了對抗賽" && html`<p class="mt">${C.name[1 - C.win]}${"每人" + SIPS(sip.n)}${sip.who.some(i => c.P(i)?.dry) ? "，不喝酒的喝飲料" : ""}</p>`}
        ${c.boss ? html`<button class="b mt" onClick=${() => c.act("bill")}>結帳，印收據</button><button class="lk" onClick=${() => { sfx("ok"); op(trio && !ok ? "new" : "again"); }}>${trio && !ok ? "人數變了，重新分隊" : "原班人馬再比一場"}</button>
          <div class="row">${(!trio || ok) && html`<button class="lk" onClick=${() => { sfx("tap"); op("new"); }}>重新分隊</button>`}<button class="lk" onClick=${() => { sfx("back"); op("quit"); }}>回菜單</button></div>` : host}
        <details class="cupHistory"><summary>逐戰戰績 · ${C.log.length} 戰</summary>
          <ol>${C.log.map(x => html`<li><b>${GAMES[x.k]?.n || "收起來的遊戲"}</b> · ${x.p ? C.name[x.w] + " +" + x.p : "平手"}${x.who && html`<p>${x.who.join(" 對 ")}</p>`}</li>`)}</ol>
        </details>
      </div>`;
  }
  if (!d) return html`<${Bar} c=${c} t="這一戰比什麼"/><div class="gap" data-stage></div>
    <div class="pan c"><h2>目前人數沒有可玩的款式</h2>
    ${c.boss ? html`<button class="b mt" onClick=${()=>op("set")}>回分隊</button>` : host}</div>`;
  const fix = trio && !enough ? "回分隊等人" : !ok ? "重新分隊" : !duel && available(c.S).length < 3 ? "改成單挑" : duel && C.pair.some((i, s) => !L[s].includes(i)) ? "重選代表" : !cupPool(c.S).includes(C.k) ? "換可玩的款式" : "";
  const rep = s => { const i = C.pair[s], can = L[s].length > 1 && (c.boss || my === s && i !== c.me); return html`<div class=${"t" + s}><img src=${pic(c.P(i)?.av)} alt=""/><b>${i ? c.nm(i) : "沒有人"}</b>${can && html`<button class="lk" onClick=${() => { sfx("tap"); c.boss ? sheet("rep", { s }) : op("rep", c.me); }}>${c.boss ? "換人" : "我上場"}</button>`}</div>`; };
  return html`<${Bar} c=${c} t=${`第 ${C.log.length + 1} 戰`}/>${score}<p class="goal cupLead" role="status">
    <b>${pressure || (last ? last.p ? `上戰${C.name[last.w]} +${last.p}` : "上戰平手，繼續搶分" : trio ? "三隊搶分，獨勝拿兩分" : available(c.S).length === 2 ? "單挑，贏一戰拿一分" : "團體戰、單挑輪流打")}</b> · 搶 ${C.to} 分${near.some(Boolean) && html`<small>${trio ? "封王時，單獨墊底隊另喝一口" : "封王時，輸隊全員另喝一口"}</small>`}
  </p><div class="gap cupSpace" data-stage></div><div class="pan cupPick" key=${C.log.length}><div class="cupBody">${trio ? html`<p class="c">並列第一不加分，並列墊底免喝。</p>` : c.boss ? html`<div class="seg">${[["team", "團體戰　兩分"], ["duel", "單挑　一分"]].map(([m, t]) => html`<button aria-pressed=${C.mode === m} disabled=${m === "team" && (available(c.S).length < 3 || !cupPool(c.S,m).length)} onClick=${() => { sfx("tick"); op("mode", m); }}>${t}</button>`)}</div>` : html`<p class="c">${duel ? "單挑，贏的隊拿一分" : "團體戰，贏的隊拿兩分"}</p>`}${fix && html`<p role="status" class="c mt">${ok ? "人數變了，請房主" + fix : trio && !enough ? "三隊需六人，等朋友回來再開打" : "有一隊沒人，請房主重新分隊或等朋友入座"}。</p>`}<h2 class="c mt" key=${C.k}>${d.n}</h2>${duel && html`<div class="rep mt">${rep(0)}<strong>對</strong>${rep(1)}</div>`}${C.k !== "stack" && html`<div class="cupPreview"><${Clip} k=${C.k}/></div>`}${c.local && d.lc && html`<p class="tip dk">${d.lc}</p>`}<${Rules} c=${c} k=${C.k} playOnly/>${C.k === "tray" && html`<${TiltButton} c=${c}/>`}</div><p class="cupCost">${ruleLines(c,C.k)[2]}</p>${c.boss ? html`<div class="go"><button class="b" onClick=${() => { sfx("ok"); op(ok ? "go" : "set"); }}>${fix || "開打"}</button><button class="b pap" onClick=${() => { sfx("card"); op("lot"); }}>隨機換款</button><button class="b pap" onClick=${() => { sfx("tap"); sheet("cupk"); }}>自己挑</button></div>` : host}</div>`;
}
function TiltButton({ c }) {
  const [busy, set] = useState(false);
  if (c.sess.screen || !window.DeviceOrientationEvent) return null;
  return html`<button class="trayTilt" aria-pressed=${tiltOn()} disabled=${busy} onClick=${async () => {
    set(true); const before=tiltOn(), ok=await askTilt(); set(false);
    if (!before && !ok) toast("感應未開啟，用手指推就能玩");
  }}>手機傾斜　${tiltOn()?"開":"關"}</button>`;
}
function ruleLines(c,k) {
  const d = GAMES[k];
  const steps = c.local && d.localHow || d.how;

  // 成績頁看的是下一局，剛改成分隊就要寫整隊怎麼喝
  const team = c.S.g && c.S.g.ph!=="end" ? !!c.S.g.A : teamMode(c.S, k) && available(c.S).length >= teamMin(k);
  if (c.S.cup) {
    const lines=cupRules(c.S,k);
    if (k==="race2" && c.S.cup.mode==="team") lines[2]="輸隊每人喝一口";
    if (k==="floor" && c.S.cup.mode==="team" && !threeCup(c.S)) lines[2]="輸的整隊各喝一口";
    return lines;
  }
  if (k==="gun" && available(c.S).length===2) return [steps[0],"放倒加一分，先到三分贏",steps[2]];
  if (k==="gun") {
    const opt=c.S.opt[k] || 0, size=available(c.S).length;
    const n=c.S.g && c.S.g.ph!=="end" && c.S.game===k ? c.S.g.nt : c.S.cup?.pt?.length ||
      (!c.local && optionAllowed(c.S,k,opt) ? [2,3,0][opt] : 0);
    if (!n) return steps;
    const goal=goalOf(0,n,size);
    return [steps[0],size>=10 ? "滿25秒後，整隊達"+goal+"分且領先就贏" : "放倒加一分，整隊先到"+goal+"分贏",
      n===3 ? "單獨墊底的隊伍各喝一口，並列免喝" : "輸隊各喝一口，同分免喝"];
  }
  if (k==="splash" && team) return [steps[0],d.teamGoal,"總分低的各喝一口，同分免喝"];
  if (k==="slide" && team) return [steps[0],d.teamGoal,d.teamRule];
  if (team && (d.score || d.battle)) {
    const penalty={
      stack:"平均層數較少的那隊各喝一口", rush:"輸隊各喝一口，平均同分免喝", tray:"平均剩杯較少的那隊各喝一口", race2:"輸隊每人喝一口", brawl:"少的那隊各喝一口，同蓋免喝",
      seat:"輸的那隊各喝一口",tag:"被炸最多次的那隊各喝一口", floor:"輸的整隊各喝一口",
      snake:"總長較短的隊各喝一口，同長不喝", run:"總距離最短的那隊各喝一口"
    }[k] || (d.score ? "平均分數較低的那隊各喝一口" : "總分最低的那隊各喝一口");
    return [steps[0],d.teamGoal || steps[1],penalty];
  }
  if (k==="brow" && (c.S.g?.coop || !c.S.g && available(c.S).length<4)) return d.coopHow;
  return steps;
}
function Rules({ c, k, playOnly, brief }) {
  const d=GAMES[k], steps=ruleLines(c,k);
  const list = (rows, lead) => html`<ol class=${lead ? "how ruleLead" : "how"}>${rows.map(h => html`<li>${h}</li>`)}</ol>`;
  if (c.S.cup && playOnly) return list(steps.slice(0,2),true);
  if (brief || steps.length <= 3) return list(steps.slice(0,3), true);
  const toggle = e => {
    if (!e.currentTarget.isConnected) return;
    App.openRules = e.currentTarget.open ? k : null;
    if (App.openRules) e.currentTarget.scrollIntoView({ block:"start" });
  };
  return html`${list(steps.slice(0, 3), true)}
    <details key=${k} class="ruleMore" open=${App.openRules === k} onToggle=${toggle}>
    <summary>看其他規則</summary>
    ${list(steps.slice(3))}
    ${c.S.slow && !d.live && !d.score && !["mine","draw","stroke","chain","spy","king","shrimp","gate","nine","bowl","bottle","brow", "react", "timer", "bomb"].includes(k) && html`<p class="ruleNote">這桌選了「慢慢來」，作答秒數看倒數。</p>`}

    </details>`;
}
function Intro({ c }) {
  const k = c.S.lob, d = GAMES[k], N = c.S.plan, n = available(c.S).length;
  const option = c.S.opt[k] || 0;
  if (d && c.sess.screen) {
    const mode = d.o?.[option];
    return html`<${Bar} c=${c} t=${d.n}/><div class="gap" data-stage></div>
      <div class="pan c broadcastIntro">
        <p>${mode && mode + "　"}${duration(k,c)}</p>
        <h2>${c.local && k === "likely" ? "看看大家會不會指向同一個人！" : d.d}</h2><p>${d.oh?.[option] || ruleLines(c,k)[2]}</p>
        ${c.sess.fan && html`<p>你在觀眾席，猜中下一個喝的人就能得分。</p>`}
        <${Dots}>房主點了${GAMES[c.S.lob]?.n}，等${c.raw(c.S.host)}開始<//>
      </div>`;
  }
  if (k === "water") return html`<${Bar} c=${c} t="中場休息"/><div class="gap" data-stage></div><div class="pan c"><h2>先喝一杯水</h2><p>吃點東西，去一下洗手間。人齊了再繼續。</p>${c.boss ? html`<button class="b blu mt" onClick=${() => { sfx("ok"); c.act("start"); }}>喝完水，繼續玩</button>` : html`<${Dots}>等房主上菜<//>`}</div>`;
  const enough = n>=teamMin(k);
  const selected = optionAllowed(c.S,k,option) && (!d.tm?.[option] || enough) ? option : k==="gun" ? 2 : 0;
  const mode = teamMode(c.S,k), pick = mode==="pick" && enough;
  const team = c.S.cup ? c.S.cup.mode==="team" : k==="gun" ? !c.local && selected!==2 :
    k==="brow" ? n>=4 : !!mode && enough;
  const label = team && k==="slide" ? "分隊比平均" : team && k==="splash" ? "這局分隊" : team && k==="floor" ? "分隊比踩空次數，同分免喝" : team ? "這局分隊，輸的整隊喝" : k==="deep" ? "全桌聊，不用喝" :
    k==="raid" || k==="brow" ? "這局合作" : k==="spy" || k==="stroke" || k==="sneak" ? "這局分角色" : "這局個人賽";
  const options = !c.S.cup && d.o && !(c.local && d.localMax);
  return html`<${Bar} c=${c} t=${d.n}/>
    ${k==="snake" && n>=7 ? html`<div class="snakeSeats">${available(c.S).map(id=>html`<span key=${id}>${c.raw(id)}</span>`)}</div>` : html`<div class="gap" data-stage></div>`}
    <div class="dishSeats">${c.sess.mode==="solo" && !N ? html`<${PracticeSeats} c=${c} n=${n}/>` : html`<strong>這桌 ${n} 人</strong>`}</div>
    <div class="pan ruleIntro dishCard" key=${k}>
      <div class="dishPitch">${(!tableGames.has(k) || quickLook[k]) && html`<${Clip} k=${k}/>`}</div>
      <div class="dishMeta"><strong>${label}</strong><button onClick=${()=>sheet("how",{k,intro:true})}>完整規則</button></div>
      <${Rules} c=${c} k=${k} brief/>
      <div class="dishTools"><span>${duration(k,c)}${d.wide && " · 橫拿玩"}</span>
        ${k==="tray" && html`<${TiltButton} c=${c}/>`}
        ${pick && html`<button onClick=${()=>sheet("lineup",k)}>查看分隊</button>`}
        ${n<d.min && c.boss && c.sess.mode==="room" && html`<button onClick=${()=>sheet("qr")}>邀朋友入座</button>`}
        ${d.fill && selected===3 && n<4 && "電腦補到四人"}
      </div>
      ${options && html`<div class="seg">${d.o.map((o,i)=> c.sess.mode==="solo" && d.fill && i===3 || !optionAllowed(c.S,k,i) || d.tm?.[i] && !enough ? null :
        html`<button aria-pressed=${selected===i} disabled=${!c.boss} onClick=${()=>{
          sfx("tick"); c.act("opt",i);
          if(d.tm?.[i]==="pick" && n>=teamMin(k)) sheet("lineup",k);
        }}>${c.boss && team && (k==="gun"?i===2:d.tm?.[i]===0) ? "改回個人" : o}</button>`)}</div>`}
      <div class="foot go">${c.boss ? html`<button class="b" disabled=${n > d.max || n < d.min || lone(c, k)} onClick=${() => { sfx("ok"); c.act("start"); }}>${n < d.min ? `還差 ${d.min - n} 人` : lone(c, k) ? "請先分隊" : N ? `上菜，${N.p[N.i][1]} 回合` : k==="tug"?"橫拿開始":"開始"}</button>${!N && menuKeys.some(x => x !== k && !whyNot(c, x, n)) && html`<button class="b pap" onClick=${() => { drawDish(c, menuKeys); }}>隨機換款</button>`}` : html`<${Dots}>${teamMode(c.S, k) === "pick" && n >= teamMin(k) ? "可先換隊，" : ""}等${c.raw(c.S.host)}按開始<//>`}</div></div>`;
}
const handTask = {
  gate: { bet: "看兩張牌，押幾分或不射" }, bowl: { roll: "選留著或再擲" },
  liar: { bid: "看骰子，猜全桌有幾顆" },
  spy: { talk:"寫線索，別寫答案", word: "記住自己的詞", vote: "選好再按投他" }, stroke: { word: "記住題目", draw: "畫一筆", vote: "點你懷疑的畫家" },
  shrimp:{bet:"押一隻蝦"},king:{king:"選題叫號",do:"輪流演完再投票"},
  bottle:{ready:"轉瓶子",choose:"選真心話或大冒險"},
  far: { guess: "猜一個數字" }, wave: { clue: "給大家線索", guess: "猜線索的位置" },

};
function handKey(c) {
  const { g, S, me } = c;
  if (["bottle","bomb","mine"].includes(S.game)) return null;
  if (c.local && (g?.party || S.game==="spy")) return g.hand ? [S.game,g.r,me].join("/") : null;
  if (c.local && g && (!g.endAt || !["gate","bowl","liar","far"].includes(S.game)) && handTask[S.game]?.[g.ph]) return [S.game, g.r, g.ph, me, S.game === "letter" ? g.i : ""].join("/");
}
function Pass({ c, ok }) {
  const { g, me } = c, name = c.raw(me), task = handTask[c.S.game], ids = g.need || [];
  const step = ids.includes(me) && ids.length > 1 ? ids.filter(i => i in g.v).length + 1 : 0;
  return html`<div class="gap" data-stage></div><div class="pan c handOver">
    <p>${"手機交給"}</p><img src=${pic(c.P(me)?.av)} alt=""/><h2>${name}</h2>
    <p>${step > 0 && step <= ids.length ? `${step} / ${ids.length}　` : ""}${task[g.ph]}</p>
    <p>螢幕朝自己，其他人先移開視線</p>
    <button class="b mt" onClick=${() => { sfx("card"); ok(); }}>${g.party || ["spy","gate","bowl","liar","far"].includes(c.S.game)?"開始":"我是"+name+"，打開"}</button>
  </div>`;
}
// 對戰和比分數的遊戲，結束時先停在場上兩秒，看清楚最後發生什麼事，再換結算頁
const HOLD = 2000, holds = k => GAMES[k]?.f === "arcade" && k!=="timer";
// 只在公開階段配音，隱藏動作不依答案選音色
const reveal = { fib: "seal", spy: "card", stroke: "seal", draw: "settle", cipher: "seal", chain: "card", letter: "card", know: "ding", wave: "settle", timer: "settle" };
const resultDelay = { timer: 2150, far: 120, bowl: 450, spy: 740, liar: 2000, sheep: 950, mine: 660 };
// 只對已公開且需要本人操作的回合提示。
const turns = {
  liar: ["bid"], gate: ["bet"], nine: ["pick"], spy: ["talk"],
  draw: ["draw"], mine: ["play"],
  king: ["king"], sheep: ["play", "check"], wave: ["clue"]
};
function useShow(c, stay) {
  const { S, sess } = c, g = c.g || { ph: "", v: {}, void: true }, k = S.game, end = g.ph === "end"; // 大螢幕在挑遊戲時還沒有這一局
  const flat = document.documentElement.classList.contains("no3d");
  const last = useRef(null);
  useEffect(() => {
    const before = last.current;
    last.current = { k, op: g.op?.length, card: g.c, cup: g.k, turn: g.t, ph: g.ph };
    if (g.early || g.void || stay || sess.now() - g.since > (holds(k) ? HOLD + 700 : 850)) return;
    const timers = [], at = (ms, name, pulse) => {
      timers.push(setTimeout(() => {
        if (name) sfx(name);
        if (pulse && !sess.screen) buzz(pulse);
      }, ms));
    };
    if (!sess.screen && !sess.fan && g.t && g.t === c.me && turns[k]?.includes(g.ph) &&
        (before?.k !== k || before.turn !== g.t || before.ph !== g.ph)) {
      at(k === "liar" ? 560 : 120, "ding", k === "king" || k === "mine" ? null : "call");
    }
    if (k==="timer" && g.ph==="play" && sess.readAt!==g.at) at(0,"ding","call");
    if (k === "king" && g.ph === "do" && g.acting && g.pair?.[g.actor||0]===c.me && !sess.screen && !sess.fan) at(120, "ding", "call");
    if (g.ph === "show" && (k === "chain" || k === "letter")) at(0, "card");

    if (k === "spy" && g.ph === "out") {
      pauseBand(920); at(90, "card"); at(740, "seal", "result");
    }
    if (k === "mine" && before?.k === k && g.op?.length > before.op) {
      const bad = c.local || c.sess.screen ? g.miss?.length : g.miss?.includes(c.me);
      pauseBand(680); at(0, "cap"); if (bad) at(230, "spray", "burst");
    }
    if (flat && k === "liar" && !end && before?.cup !== g.k && g.d?.[c.me]) {
      const shake = before?.k === k;
      if (shake) at(0, "shake");
      at(shake ? 1250 : 300, "cup");
    }
    if (k === "gate" && g.ph === "flip") {
      pauseBand(2050);
      at(480,"card");
      if (!g.side || g.side[c.me]==="y") {
        at(650,"whoosh");
        at(960,g.out==="in"?"goal":g.out==="post"?"boom":"tap");
      }
    }
    if (k==="nine" && g.ph==="flip" && g.last) {
      at(0,"card");
      at(320,g.last.ok?"ding":"slam",!g.last.ok && g.last.p===c.me?"result":null);
    }
    if (k==="sheep" && (g.ph==="show" || g.ph==="flip")) {
      const last=g.log?.[g.log.length-1];
      at(0,"dish");
      if (last?.flip || g.last?.n===2) at(200,"dish");
      if (last?.lost || g.lie) at(490,"slam");
    }
    if (k === "bottle" && g.ph === "spin") {
      if (flat) at(0, "whoosh");
      if (flat || stage.calm) at(2200, "ding", "call");
      timers.push(setTimeout(() => pauseBand(500), 1840));
    }
    if (end) {
      const votes = k === "never" || k === "minor" || k === "likely";
      const delay = votes ? 2300 : k === "sneak" ? SIPWAIT.sneak(g) - 1000 : k==="fib" ? Math.max(0,(GAMES.fib.reveal?.(g) || 0)-1600) : resultDelay[k] || 250;
      pauseBand(delay + 540);
      if (flat && k === "bomb") at(120, "boom", "burst");
      if (flat && k === "sheep") at(870, "gulp", "result");
      if (k === "sneak") at(delay, "seal", "result");
      if (flat && k === "liar") at(0, "cup");
      if (reveal[k]) at(k === "spy" ? 60 : delay, reveal[k], "hit");
      timers.push(setTimeout(() => {
        if (sess.screen && k === "minor") return;
        stage.result(g);
        if(k==="king"&&g.champion){
          sfx("win");
          if(stage.ok&&!stage.hidden&&!stage.calm) void stage.act(g.champion,"up",1.45,.1);
          return;
        }
        if(k==="bottle"&&g.ok&&stage.ok&&!stage.hidden&&!stage.calm) void stage.clink();
        if (votes || k === "bomb" || c.local) return;
        if (g.lose?.includes(c.me)) sfx("loss");
        else if (g.podiumWins?.includes(c.me)) sfx("win");
      }, delay + (reveal[k] ? 220 : 0)));
    }
    return () => timers.forEach(h => clearTimeout(h));
  }, [k, g.r, stay, flat]);
}
function useHold(c) {
  const keep = useRef(null), K0 = c.S.game, G0 = c.g || {}, end = G0.ph === "end";
  // 結算固定同一張臉，不在讀榜時換圖。
  const seatFaces=useRef(null);
  if (K0==="seat" && end) {
    if (seatFaces.current?.r!==G0.r) seatFaces.current={r:G0.r, pics:new Map()};
    const {pics}=seatFaces.current, pic=c.pic;
    c.pic=av=>{
      const key=av?.join();
      if (!pics.has(key)) pics.set(key,pic(av));
      return pics.get(key);
    };
  } else seatFaces.current=null;
  if (!holds(K0) || c.S.only && !c.S.only.includes(c.me) && !c.sess.screen && !c.local) keep.current = null;
  else if (K0==="react" ? G0.ph==="res" : ["play","aim","roll"].includes(G0.ph)) keep.current = { c, k: K0 };
  else if (!end) keep.current = null;
  // 對打先停在場上，其他直接看成績；兩種都要晚一點才能按下一局。
  const [finish,announce] = useState(null);
  useLayoutEffect(() => {
    if (!GAMES[K0]?.live || G0.ph!=="play") { App.finishedRound=null; return; }
    let seen=false, reveal;
    const off=c.sess.on("w",m=>{
      if (seen || m.k!==K0 || m.finishR!==G0.r || !Array.isArray(m.lose)) return;
      seen=true;
      App.finishedRound=G0.r;
      if (App.sheet?.n==="stop") sheet();
      const show=()=>announce({...m.verdict,r:G0.r,k:K0,lose:m.lose,teamTie:m.teamTie,departed:m.departed});
      if (K0==="seat" && m.pause) reveal=setTimeout(show,1150);
      else show();
    });
    return ()=>{ off(); clearTimeout(reveal); };
  },[K0,G0.r,G0.ph,c.sess]);
  const z = keep.current, shown = finish && finish.k===K0 && finish.r===z?.c.g.r;
  const held = end && z?.k === K0 && !shown && (!G0.void || G0.scoreTie) && (!G0.early || G0.lastHere || G0.forfeit) && (!GAMES[K0].live || !c.local);
  const [done, setDone] = useState(""), now = c.sess.now();
  const flip = end && K0==="fib" ? GAMES.fib.reveal?.(G0) || 0 : 0;
  const dish=end && K0==="bowl" && G0.points && !G0.early;
  const revealFirst=end && !G0.early && (K0==="brow" && G0.pt && !G0.void || K0==="timer" && G0.tab || K0==="liar" && G0.bid && !G0.timeout && !G0.void);
  const show = G0.since + (held ? HOLD : 0);
  const after=K0==="seat" && shown && c.sess.mode==="solo" && !c.S.cup && !G0.party && !G0.forfeit ? 0 : held ? (["rush","catch"].includes(K0)?0:900) : shown ? 900 : HOLD; // 場上已停過的，成績頁只擋誤觸
  const open=show+(flip || (K0==="timer" && !G0.early?3300:after));
  const settled = end && (!held || done[0] === "s" && done.slice(1) == G0.r || done === "o"+G0.r || now >= show);
  const stay = end && !settled;
  useLayoutEffect(() => {
    if (!end) return;
    if (stay || dish) { pauseBand(HOLD); sfx("finish"); }
    // 等最後一碗畫出來，再留足兩秒。
    if (dish) {
      let timer;
      const frame=requestAnimationFrame(()=>{ timer=setTimeout(()=>{ setDone("o"+G0.r); upd(); }, HOLD); });
      return ()=>{ cancelAnimationFrame(frame); clearTimeout(timer); };
    }
    const wait = at => Math.max(0, at - c.sess.now()) + 1;
    const a = stay && setTimeout(() => { setDone("s"+G0.r); upd(); }, wait(show));
    const b = c.sess.now() < open && setTimeout(() => { setDone("o"+G0.r); upd(); }, wait(open));
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [end, G0.r]);
  c.settled = dish ? done==="o"+G0.r : settled && (!(flip || revealFirst) || now >= open);
  c.openAt = open;
  c.locked = settled && now < open && done !== "o"+G0.r;
  const sip = c.S.sip;
  useEffect(() => {
    if (sip?.paid || !c.settled || !sip || G0.void || sip.why === "壞了規矩" || stage.hidden || !stage.ok) return;
    const ids = sip.who.filter(id => !c.local && (c.sess.screen || id !== c.me) && (G0.lose?.includes(id) || G0.nap?.includes(id)));
    if (!ids.length || K0 === "mine" && !G0.last?.[3]) return;
    const timer = setTimeout(() => { if (!stage.hidden && !App.sheet && !App.paid) void stage.drink(ids, sip.n, sip.ns); }, 1600);
    return () => { clearTimeout(timer); stage.cancelDrink(); };
  }, [c.settled, G0.r, sip?.id]);
  useShow(c, stay);
  if (!end && shown) {
    const final={...G0,...finish};
    c={...c,final,over:1,locked:true};
  }
  if (stay) c = { ...z.c, final: G0, over: 1, locked: true, sess: c.sess };
  return c;
}
// 清單超過可視範圍才提示，翻到底就收起
function useListHint(game, phase) {
  useLayoutEffect(() => {
    const root = document.getElementById("app");
    root.dataset.phase = phase;
    return () => { delete root.dataset.phase; root.classList.remove("questionPair"); };
  }, [game, phase]);
  // 同一階段也會換版面，每次重畫都重看
  useLayoutEffect(() => { const root = document.getElementById("app"); /* 結算名單要整排寬度 */ root.classList.toggle("questionPair", phase !== "end" && !!root.querySelector(":scope > .gap + .q + .pan")); });
  useEffect(() => {
    if (game === "liar" || !["vote", "pick", "call", "bet", "recap", "res", "end", "pal", "judge"].includes(phase)) return;
    const boxes = document.querySelectorAll("#app .pan:not(.splitResult), #app .books, #app .blr, #app .standings, #app .verdict, #app .bookVote, #app .bookNext, #app .rx.res");
    if (!boxes.length) return;
    const update = el => el.toggleAttribute("data-more", el.scrollTop + el.clientHeight + 2 < el.scrollHeight);
    const scroll = e => update(e.currentTarget);
    const size = new ResizeObserver(() => boxes.forEach(update));
    boxes.forEach(el => {
      el.addEventListener("scroll", scroll, { passive: true });
      size.observe(el);
      for (const child of el.children) size.observe(child);
    });
    return () => {
      size.disconnect();
      boxes.forEach(el => { el.removeEventListener("scroll", scroll); el.removeAttribute("data-more"); });
    };
  }, [game, phase, innerWidth >= 640 && innerHeight <= 500]);
}
function Play({ c }) {
  c = useHold(c);
  const review=useRef(null);
  const setReview=r=>{ review.current=r; upd(); };
  useListHint(c.S.game, c.g.ph);
  useLayoutEffect(() => {
    if (c.g.ph !== "end") return;
    const root = document.getElementById("app"), live = document.getElementById("roundNotice");
    const result = root.querySelector(".roundBill [role=status], .pan .c[role=status], .dishResult .c[role=status]") || root.querySelector(".pan h2");
    if (result && live && !live.textContent) live.textContent = result.innerText;
    return () => { if (live) live.textContent = ""; };
  }, [c.g.ph, c.g.r, c.settled, innerWidth >= 640 && innerHeight <= 500]);
  const g = c.g, k = c.S.game, V = VIEW[k], key = handKey(c); if (key && App.ack !== key) { stage.hide = 1; return html`<${Bar} c=${c} t=${GAMES[k].n}/><${Pass} key=${key} c=${c} ok=${() => { App.ack = key; if (g.party || ["spy","bowl","gate","liar","far"].includes(k)) c.act("serve"); upd(); }}/>`; }
  if (g.early && !g.timeout) return html`<${Bar} c=${c} t=${GAMES[k].n}/><${Drinkers} c=${c}/><${EarlyResult} ...${c}/>`;
  const watch = c.S.bench?.includes(c.me) && !(k==="deep" && c.boss);
  c.owe = !c.local && !c.locked && App.roundSip && (() => {
    if (!App.roundSip) return;
    const o=App.roundSip, total=(c.P(c.me)?.owe || 0)+(o.ns?.[c.me] || o.n);
    App.roundSip=null; flushSip(); c.act("owe",o.id); toast("已記帳，還欠"+SIPS(total)); upd();
  });
  if(k==="brow"&&!watch&&!c.sess.screen&&!c.local&&g.t===c.me&&["lift","play"].includes(g.ph)) return html`<${V} key=${k} ...${c}/>`;
  c.story=c.settled && STORY.has(k) && !watch && !c.sess.screen && !c.S.cup;
  const view = watch ? { ...c, sess: Object.assign(Object.create(c.sess), { screen: true }) } : c;
  // 揭曉才是高潮的遊戲，直接看自己的結尾。
  const recap=c.settled && !c.sess.screen && !watch && !c.S.cup && !STORY.has(k);
  if (recap && review.current!==g.r) return html`<${Bar} c=${c} t=${GAMES[k].n}/>
    <${RoundSummary} key=${g.r} c=${c} more=${GAMES[k].live ? null : ()=>setReview(g.r)}/>
    <${ResultDock} c=${c}/>`;
  const slim = GAMES[k].cv ? g.ph !== "end" : (GAMES[k].live || GAMES[k].score) && (g.ph === "play" || g.ph === "count"); return html`<${Bar} c=${c} t=${GAMES[k].n} slim=${slim}/>${recap && html`<button class="backBill" onClick=${()=>setReview(null)}>回結算</button>`}${c.settled && html`<${Drinkers} c=${c}/>`}${watch && html`<p class="tip c">這局先觀戰，下一局一起玩</p>`}<${V} key=${k} ...${view}/>${c.settled && !c.sess.screen && html`<${ResultDock} c=${c}/>`}`;
}
function EarlyResult(c) {
  const g = c.g;
  return html`<div class="gap"></div><div class="pan">
    <div class="c" role="status"><h2>${g.partial ? "只算已判定的結果" : g.strokeReason ? g.strokeReason+"，這局不算" : g.forfeit ? "中途離席，判負" : g.legacy ? (g.void==="few" ? "規則已更新，這局不算" : "這局已結束") : g.timeout ? "時間到" : g.void === "few" ? "參與人數不足，這局不算" : g.void ? g.void==="idle"?"沒人動，這局不算":"平手，這局不算" : c.nm(g.lastHere) + " 留到最後，贏了"}</h2>
    ${g.lose.length > 0 && html`<p>${c.S.game==="nine" && g.ns ? g.lose.map(i=>c.nm(i)+"喝 "+g.ns[i]+" 口").join("、") : c.names(g.lose)+" 喝一口"}</p>`}</div>
    ${!g.void && GAMES[c.S.game].score && g.top.length > 0 && html`<ul class="li">${g.top.map(([i,n]) => html`<li>${c.nm(i)}<em>${n}</em></li>`)}</ul>`}
    </div>${c.settled && !c.sess.screen && html`<${ResultDock} c=${c}/>`}`;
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
  const classic = d.aw?.find(a => a[0] === "今晚最經典");
  const line = rival ? "上回宿敵 " + rival[1] + "，" + rival[2] :
    classic ? "上回經典：" + classic[2] : "上回「" + title[0] + "」" + title[1] + " 也來了";
  const old = store.get("regulars", []);
  if (old.some(x => x.key === key && x.at >= d.at)) return;
  store.set("regulars", [{key,line,at:d.at}, ...old.filter(x => x.key !== key)].slice(0,6));
}
function Regulars({ c }) {
  if (c.sess.mode === "solo" || c.sess.fan || c.sess.screen || Object.keys(c.S.cnt).length) return null;
  const key = groupKey(c.S.players.filter(p => p.on));
  const match = key && store.get("regulars", []).find(x => x.key === key && x.at <= c.S.at);
  return match ? html`<p class="nightLine">${match.line}</p>` : null;
}
function Receipt({ d, foot, screen }) {
  return html`<${Closing} sfx=${sfx} d=${d} pic=${pic} shot=${shot} screen=${screen}/>${foot}`;
}
function Bill({ c }) { const S = c.S, R = S.rcp, d = { at: R.at, code: S.code, aw: R.aw, cups: R.cups, q: R.q, players: S.players.filter(p => p.rounds || p.on), games: Object.entries(S.cnt).filter(([k]) => Object.hasOwn(GAMES,k)).map(([k, x]) => [GAMES[k].n, x]) }; useEffect(() => { remember(c,d); sfx("card"); }, []);
  return html`<${Bar} c=${c} t="今晚的收據"/><${Receipt} screen=${c.sess.screen} d=${d} foot=${html`<div class="home" style="padding-top:4px"><div class="row">${c.sess.mode === "room" && html`<button class="b pap" onClick=${() => share("我們今晚的收據", out("r/" + R.id))}>分享收據</button>`}${c.boss ? html`<button class="b" onClick=${() => { sfx("ok"); sheet("fresh"); }}>同桌重開</button>` : html`<button class="b drk" onClick=${() => stand()}>離席</button>`}</div></div>`}/>`; }
const Night = () => { const d = App.night; return html`<div class="bar"><${Ic} n="back" l="回首頁" on=${() => { App.page = "home"; App.night = null; history.replaceState(null, "", location.pathname + location.search); upd(); }}/><h1>那一晚的收據</h1></div>${d === "none" ? html`<div class="gap" data-stage></div><div class="pan c"><h2>找不到這張收據</h2><p>連結可能少複製了幾個字。</p></div>` : !d ? html`<div class="gap" data-stage></div><div class="wait" style="color:var(--cream);padding-bottom:40px"><i><u/></i>翻箱倒櫃中</div>` : html`<${Receipt} d=${d} foot=${html`<div class="home"><button class="b" onClick=${() => { App.page = "home"; App.night = null; history.replaceState(null, "", location.pathname + location.search); upd(); }}>回首頁開桌</button></div>`}/>`}`; };

// ═════ 抽屜 ═════
const Sheet = ({ t, children, lock: L }) => html`<div class="veil" onClick=${() => !L && sheet()}/><div class=${App.sheet?.n === "how" ? "sheet ruleSheet" : App.sheet?.n==="names" ? "sheet nameSheet" : ["cupk","cupstart"].includes(App.sheet?.n) ? "sheet cupSearch" : (App.sheet?.n==="regroup" || App.sheet?.n==="lineup") ? "sheet teamSheet" : "sheet"} key=${App.sheet?.n} role="dialog" aria-modal="true" tabindex="-1" aria-label=${t}>${App.toast && html`<div class="toast" role="status">${App.toast}</div>`}<div class="hd"><h2>${t}</h2><${Ic} n="close" l="關閉" on=${() => sheet()}/></div>${children}</div>`;
// 捏人：上面是會動的本人，下面一次改一樣
const TABS = [...PARTS.map((p, i) => ({ ...p, i: i + 2 })), { k: "drink", n: "喝什麼" }];
const Thumb = ({ av, k }) => { const [u, set] = useState(""), sig = av.join(); useEffect(() => { let on = 1; const q = Thumb.q = (Thumb.q || Promise.resolve()).then(() => on && new Promise(ok => requestAnimationFrame(() => { on && set(k === "wear" ? shot.body(av, 160) : shot(av, 144)); ok(); }))); void q; return () => { on = 0; }; }, [sig]); return html`<img src=${u || "data:,"} style=${u ? "" : "visibility:hidden"} alt=""/>`; };
function MeForm({ then, label }) {
  const [n, setN] = useState(me.name), [av, setA] = useState(() => lookOf(me.av)), [tab, setT] = useState(0), cv = useRef(), cur = useRef(av), box = useRef(), live = shot.ready(); cur.current = av; useEffect(() => live ? shot.show(cv.current, () => cur.current) : undefined, [live]); useEffect(() => { box.current?.scrollTo?.(0, 0); }, [tab]);
  const ok = () => { const v = cleanName(n); if (!v) return toast("取個名字，朋友才認得你"); me.name = v; me.av = av; saveMe(); seatSig = scene === "home" ? "" : seatSig; sfx("join"); sheet(); then?.(); }, t = TABS[tab], put = (i, v, s = "tap") => { sfx(s); setA(av.map((x, j) => j === i ? v : x)); }, on = (i, v) => av.map((x, j) => j === i ? v : x);
  return html`<div class="fig"><div class="figv">${live ? html`<canvas ref=${cv} aria-label="你現在的樣子，左右拖可以轉"></canvas>` : html`<img src=${shot(av)} alt="你現在的樣子"/>`}<button class="b pap sm dice" onClick=${() => { sfx("dice"); setA(randLook()); }}>隨機換一個</button></div><div class="figo"><label class="lab" for="nm">桌上的人怎麼叫你</label><input id="nm" class="in" maxlength="16" value=${n} placeholder="暱稱，最多八個字" autocomplete="off" onInput=${e => setN(typedName(e))} onKeyDown=${e => e.key === "Enter" && !e.isComposing && ok()}/><div class="figt" role="tablist">${TABS.map((p, i) => html`<button role="tab" aria-selected=${tab === i} onClick=${() => { sfx("tap"); setT(i); }}>${p.n}</button>`)}</div><div class="figg" ref=${box}>${t.k === "drink" ? html`<div class="vs">${VESSELS.map((_, i) => html`<button aria-label=${VN[i]} aria-pressed=${av[0] === i} onClick=${() => put(0, i, "clink")}>${live ? html`<img src=${shot.cup([i, av[1]])} alt=""/>` : VN[i]}</button>`)}</div><div class="seg mt" style="flex-wrap:wrap">${DRINKS.map((_, i) => html`<button style="flex:1 0 22%" aria-pressed=${av[1] === i} onClick=${() => put(1, i, "pour")}>${DN[i]}</button>`)}</div>` : t.c ? html`<div class="sw">${t.o.map((o, i) => html`<button key=${t.k + i} aria-pressed=${av[t.i] === i} onClick=${() => put(t.i, i)}><i style=${`background:${t.c[i]}`}/><span>${o}</span></button>`)}</div>` : html`<div class="vs">${t.o.map((o, i) => html`<button key=${t.k + i} aria-label=${o} aria-pressed=${av[t.i] === i} onClick=${() => put(t.i, i)}><${Thumb} av=${t.k === "hair" ? on(t.i, i).map((x, j) => j === 7 ? 0 : x) : on(t.i, i)} k=${t.k}/><span>${o}</span></button>`)}</div>`}</div><div class="figs"><button class="b" onClick=${ok}>${label || "儲存造型"}</button></div></div></div>`;
}
function Names() { const fields=useRef(), [L, set] = useState(() => store.get("names") || [me.name || "", "", ""]), v = L.map(x => cleanName(x)).filter(Boolean); useLayoutEffect(()=>{fields.current.scrollTop=fields.current.scrollHeight;},[L.length]);
  return html`<div class="col mt nameFields" ref=${fields}>${L.map((n, i) => html`<div class="join"><input class="in" maxlength="16" placeholder=${`第 ${i + 1} 個人`} aria-label=${`第 ${i + 1} 個人的名字`} value=${n} onInput=${e => set(L.map((x, j) => j === i ? typedName(e) : x))}/>${L.length > 2 && html`<${Ic} n="close" l=${"拿掉第 " + (i + 1) + " 人 " + n} on=${() => set(L.filter((_, j) => j !== i))}/>`}</div>`)}</div>${L.length < MAX && html`<button class="b pap sm mt" onClick=${() => { sfx("tap"); set([...L, ""]); }}>加一個人</button>`}<button class="b mt sheetAction" disabled=${v.length < 2 || new Set(v).size < v.length} onClick=${() => { sfx("ok"); localGo(v, App.sheet?.p?.k); }}>${new Set(v).size < v.length ? "同名的人請換個暱稱" : v.length < 2 ? "至少兩個人" : `${v.length} 個人，去選遊戲`}</button>`; }
function Prof() {
  const [d, set] = useState(null); useEffect(() => { if (me.name) api("/me", {}).then(set, () => set("err")); }, []); if (!me.name) return html`<${MeForm}/>`; const B = d?.best || {}, bests = [["react", "搶杯最快", "毫秒"], ["run", "走最遠", "公尺"], ["stack", "疊最高", "層"], ["rush", "手忙腳亂", "分"], ["roach", "打蟑螂", "分"], ["catch", "接毛豆", "分"], ["bang", "敲碗", "分"], ["brawl", "一場打倒", "人"], ["sumo", "一場撞下", "人"]].filter(x => B[x[0]] !== undefined);
  return html`<div class="row" style="align-items:center"><img src=${pic(me.av)} alt="" style="flex:0 0 84px;height:84px"/><div><h3 style="margin:0;font-size:30px">${me.name}</h3><button class="lk" style="color:var(--red);padding:0" onClick=${() => sheet("me", {})}>換名字或長相</button></div></div><p class="mt">暱稱、造型和看過的題目記在這個瀏覽器。換手機或清掉網站資料，這裡就認不出你了。</p>${!d ? html`<${Dots}>翻帳本<//>` : d === "err" ? html`<p class="mt">現在連不上伺服器，紀錄晚點再看。</p>` : html`<div class="stat"><div><strong>${d.nights}</strong><span>晚</span></div><div><strong>${d.wins}</strong><span>贏的局</span></div><div><strong>${d.sips}</strong><span>喝的口</span></div></div>${bests.length > 0 && html`<h3>最佳紀錄</h3><ul class="li">${bests.map(([k, n, u]) => html`<li><span>${n}</span><em>${B[k]} ${u}</em></li>`)}</ul>`}${d.mates.length > 0 && html`<h3>最常同桌</h3><ul class="li">${d.mates.map(m => html`<li><img class="cup" src=${pic(m.av)} alt=""/><span>${m.name}</span><em>${m.n} 晚</em></li>`)}</ul>`}<h3>最近幾晚</h3>${d.log.length ? html`<ul class="li">${d.log.map(n => html`<li><span>${fmt(n.at)}　${n.who.join("、")}</span><button class="lk" style="color:var(--red)" onClick=${() => { sheet(); location.hash = "r/" + n.id; }}>收據</button></li>`)}</ul>` : html`<p>還沒有。玩完按「結帳」，收據就會收在這裡。</p>`}<h3>我的題庫</h3>${d.packs.length ? html`<ul class="li">${d.packs.map(p => html`<li><span>${p.title}</span><em style="letter-spacing:.08em">${p.code}</em><button class="lk" onClick=${() => sheet("delpack", p)}>刪除</button></li>`)}</ul>` : html`<p>寫一份只有你們懂的題目，在桌上輸入代碼就能用。</p>`}<button class="b pap sm mt" onClick=${() => { sfx("tap"); sheet("pack", {}); }}>寫一份題庫</button>`}`;
}
function Pack() { const [k, setK] = useState(0), [t, setT] = useState(""), [x, setX] = useState(""), [done, setD] = useState(null), busy = useRef(0), L = [...new Set(x.split("\n").map(s => clean(s, PK[k][0] === "draw" ? 12 : 60)).filter(v=>v && (PK[k][0]!=="draw" || /[a-zA-Z0-9一-鿿]/.test(v))))].slice(0, 100), go = () => { if (busy.current) return; busy.current = 1; api("/pack", { title: t, kind: PK[k][0], items: L }).then(r => { sfx("win"); setD(r.code); }, e => toast(e.code === "limit" ? "最多存 20 份，先刪掉一份" : "沒存成功，再按一次")).finally(() => busy.current = 0); };
  if (done) return html`<p>房主在桌邊選單輸入這個代碼，「${PK[k][1]}」就會先抽你寫的題目。</p><div class="c num mt" style="font-size:62px;letter-spacing:.1em;color:var(--red)">${done}</div><button class="b mt2" onClick=${() => sheet("prof")}>好</button>`;
  return html`<p class="lab mt">哪款遊戲的題目</p><div class="pk">${PK.map((p, i) => html`<button class="o" style="font-size:15px" aria-pressed=${k === i} onClick=${() => { sfx("tick"); setK(i); }}>${p[1]}</button>`)}</div><label class="lab mt2" for="pt">題庫名字</label><input id="pt" class="in" maxlength="16" placeholder="例：大學室友專用" value=${t} onInput=${e => setT(e.target.value)}/><label class="lab mt2" for="px">一行一題，至少${PK[k][0]==="draw"?"四":"三"}題</label><textarea id="px" class="in" rows="6" placeholder=${PK[k][2]} value=${x} onInput=${e => setX(e.target.value)}/><button class="b mt" disabled=${L.length < (PK[k][0]==="draw"?4:3) || !t.trim()} onClick=${go}>${L.length ? `存 ${L.length} 題` : "存起來"}</button>`; }
function Menu({ c }) {
  const S = c.S, [mu, setM] = useState(isMuted()), [code, setC] = useState(""), d = GAMES[S.game || S.lob];
  return html`<div class="tableTools"><section><div class="col">${c.sess.mode === "room" && !c.sess.screen && !S.rcp && html`<button class="b pap sm" onClick=${() => sheet("qr")}>桌號 ${S.code} · 掃碼或分享連結</button>`}${c.boss && S.game && !c.over && App.finishedRound!==S.g?.r && S.g?.ph !== "end" && html`<button class="b pap" onClick=${() => { if (S.game !== "deep") return sheet("stop"); sheet(); c.act("closeTalk"); }}>${S.game === "deep" ? "聊完了，看回顧" : S.cup ? "這一戰不算，回比分板" : "不玩這局，回菜單"}</button>`}${c.boss && S.cup && S.cup.ph !== "over" && html`<button class="b pap" disabled=${S.g?.ph === "end" && c.sess.now() < S.g.since + 2000} onClick=${() => sheet("cupq")}>${cupExit(S.cup)}</button>`}${c.boss && S.plan && html`<button class="b pap" onClick=${() => sheet("skipq", { i: c.S.plan.i })}>跳過這道菜</button>`}${c.boss && (!S.cup || S.cup.ph === "over") && !S.rcp && (Object.keys(S.cnt).length > 0 || S.game === "deep" || Object.keys(S.dt || {}).length > 0) && html`<button class=${S.game && S.g?.ph !== "end" ? "b pap" : "b"} onClick=${() => sheet("billq")}>結帳，印收據</button>`}<div class="mnu"><button class="b pap" onClick=${() => { const v = !mu; setMuted(v); setM(v); if (v) Mc.hush(); if (!v) sfx("clink"); }}>${mu ? "打開聲音" : "關掉聲音"}</button>${!mu && html`<button class="b pap" onClick=${() => { setMusic(!hasMusic()); sfx("tap"); upd(); }}>${hasMusic() ? "關掉配樂" : "打開配樂"}</button>`}${!mu && Mc.mine(c.sess) && Mc.canTalk() && html`<button class="b pap" onClick=${() => { Mc.setHost(!Mc.hostOn(c.sess)); Mc.hello(c.sess); upd(); }}>${Mc.hostOn(c.sess) ? "請主持人安靜" : "請主持人唸題目"}</button>`}${c.sess.mode === "room" && html`<button class="b pap" onClick=${() => sheet("cast")}>投到電視</button>`}</div></div><${Owe} c=${c}/>${!c.local && !c.sess.fan && html`<button class="b pap sm dryb" aria-pressed=${!!c.P(c.me)?.dry} onClick=${() => { const v = !c.P(c.me)?.dry; c.act("dry", v ? 1 : 0); sfx("tap"); toast(v ? "好，輪到你就喝飲料" : "回到喝酒那邊了"); }}>${c.P(c.me)?.dry ? "已選飲料" : "我今晚不喝酒"}<small>${c.P(c.me)?.dry ? "輪到你喝飲料，再點一次取消設定" : "照玩，輪到就喝飲料，大家都看得到"}</small></button>`}${S.game && d && html`<h3>${d.n}怎麼玩</h3>${c.local && d.lc && html`<p class="tip dk">${d.lc}</p>`}<${Rules} c=${c} k=${S.game}/>`}${c.sess.mode === "room" && html`<h3>觀眾席${c.sess.fans.n ? `　${c.sess.fans.n} 人` : ""}</h3><p>不玩的人也能用手機看整局、猜誰會喝。</p><button class="b pap sm" onClick=${() => { sfx("tap"); share("來看我們玩，不用下場", out("fan/" + c.S.code)); }}>傳觀眾席連結</button>`}</section><section><h3>同桌的人</h3>${c.sess.mode === "room" && !c.sess.screen && html`<p>誤關分頁？用原瀏覽器輸入桌號 ${S.code}。</p><p>換手機？先關舊分頁，用原名入座。局間請房主合併紀錄。</p><p>房主斷線？稍候會自動換人。</p>`}${twins(c).map(L => html`<button class="b pap sm" onClick=${() => sheet("sameq", L)}>${L[0].name}換手機了？接回他的紀錄</button>`)}<ul class="li">${S.players.filter(p => p.on).map(p => html`<li><img class="cup" src=${pic(p.av)} alt=""/><span>${p.name}${p.id === S.host && c.sess.mode === "room" ? "（房主）" : ""}${p.dry ? "（喝飲料）" : ""}${p.off ? "（斷線）" : ""}</span><em>${drank(p)} 口${p.owe > 0 ? `，欠 ${p.owe}` : ""}</em>${c.boss && c.sess.mode === "room" && p.id !== c.me && html`<button class="lk" disabled=${!!p.off} onClick=${() => sheet("hostq", p)}>換他當房主</button><button class="lk" onClick=${() => sheet("kick", p)}>請離席</button>`}</li>`)}</ul>${c.boss && c.sess.mode === "room" && html`<h3>自訂題庫</h3>${S.pack ? html`<div class="row" style="align-items:center"><p>正在用「${S.pack.title}」，${S.pack.n} 題</p><button class="b pap sm" style="flex:0 0 96px" onClick=${() => c.act("pack", null)}>不用了</button></div>` : html`<div class="join"><input class="in" maxlength="6" placeholder="六碼代碼" aria-label="題庫代碼" autocapitalize="characters" value=${code} onInput=${e => setC(e.target.value.toUpperCase())}/><button class="b pap" disabled=${code.length !== 6} onClick=${() => { c.act("pack", code); setC(""); }}>使用</button></div>`}`}<button class="b pap sm mt2" onClick=${() => sheet("bye")}>離席</button></section></div>`;
}
const Ask = ({ t, p, y, on }) => html`<${Sheet} t=${t}><p>${p}</p><div class="row mt2"><button class="b pap" onClick=${() => { sfx("back"); sheet(); }}>取消</button><button class="b red" onClick=${() => { sfx("ok"); sheet(); on(); }}>${y}</button></div><//>`;
function leaveNote(c) {
  const next = c.boss && c.S.players.find(p => p.on && !p.off && !p.bot && p.id !== c.me);
  return (next ? `離席後由${next.name}接任房主。` : "") + `這桌還在時，可用原瀏覽器輸入桌號 ${c.S.code} 回來。`;
}
function Invitation({ c, welcome }) {
  const code = c.S.code, count = available(c.S).length, ready = welcome && count > 1;
  return html`<${Sheet} t=${welcome ? `已入座 ${count} 人` : "掃碼入座"}>
    <div class="scanTable"><${QR} t=${url(code)}/><div class="c">
      <strong>${code}</strong><p>掃碼入座。誤關分頁？用原瀏覽器輸入桌號回來</p>
      <button class=${welcome && !ready ? "b sm mt" : "b pap sm mt"} onClick=${() => invite(code)}>分享連結</button>
      ${welcome && html`<div class="startChoices">${ready && html`<button class="b sm" onClick=${() => { sheet(); drawDish(c, menuKeys); }}>幫我挑一款</button>`}<button class="lk" onClick=${() => sheet()}>${ready ? "自己挑" : "先看遊戲"}</button></div>`}
    </div></div><//>`;
}
function Suggest({ c }) {
  const [query, set] = useState(""), {results:keys,hint} = searchMenu(shortlist(c, 0, "", 0), searchText(query)), wish = c.S.wish[c.me];
  return html`<p>${has(wish) ? `已建議「${GAMES[wish].n}」，再點一次收回。` : "選一款讓房主知道你想玩什麼。"}</p>
    <input class="in mt" type="search" aria-label="搜尋遊戲或玩法" placeholder="搜尋遊戲或玩法" value=${query} onInput=${e => set(e.target.value)}/>
    ${hint && html`<p class="mt">${hint} ${keys.length} 款</p>`}
    ${CATS.filter(q => keys.some(k => catOf(k) === q.id)).map(q => html`<div class="sec"><h2>${q.n}</h2></div><div class="sgl">${keys.filter(k => catOf(k) === q.id).map(k => html`<button key=${k} class="o" aria-pressed=${wish === k} onClick=${() => suggest(c, k)}>${GAMES[k].n}</button>`)}</div>`)}`;
}
function suggest(c, k) {
  if (!c.sess.up) return toast("正在重新連線，連上後請再按一次");
  const cancel = c.S.wish[c.me] === k;
  c.act("wish", cancel ? null : k); sheet();
  toast(cancel ? `收回「${GAMES[k].n}」的建議` : `已建議「${GAMES[k].n}」給房主`);
}
// 彈窗切換時保留原本的入口
function useModal(selector, key, dismiss) {
  const origin = useRef(null);
  useLayoutEffect(() => {
    if (key == null) {
      if (origin.current?.isConnected) origin.current.focus({ preventScroll: true });
      origin.current = null;
      return;
    }
    const box = document.querySelector(selector);
    if (!box) return;
    if (!origin.current) origin.current = document.activeElement;
    const items = () => Array.from(box.querySelectorAll("button:enabled,input:enabled,textarea:enabled,select:enabled,a[href],summary,[tabindex='0']")).filter(b => b.getClientRects().length && b.tabIndex >= 0);
    const active = () => !document.querySelector(".kp") && (selector === ".sheet" || !visibleSheet());
    const enter = () => {
      const name = box.querySelector("#tn");
      (name || items()[0] || box).focus({ preventScroll: true });
      if (name) name.setSelectionRange(0, name.value.length);
    };
    const guard = e => { if (active() && !box.contains(e.target)) enter(); };
    const keydown = e => {
      if (!active() || e.isComposing || e.defaultPrevented) return;
      if (e.key === "Escape") { e.preventDefault(); dismiss(); return; }
      if (e.key !== "Tab") return;
      const all = items(), i = all.indexOf(document.activeElement);
      if (i < 0 || (e.shiftKey ? i === 0 : i === all.length - 1)) {
        e.preventDefault();
        (all[e.shiftKey ? all.length - 1 : 0] || box).focus();
      }
    };
    if (active()) enter();
    document.addEventListener("keydown", keydown);
    document.addEventListener("focusin", guard);
    return () => {
      document.removeEventListener("keydown", keydown);
      document.removeEventListener("focusin", guard);
      if (selector === ".sip" && origin.current?.isConnected) origin.current.focus({ preventScroll: true });
    };
  }, [key]);
}
function Sheets({ c }) {
  const { n, p } = visibleSheet() || {};
  useModal(".sheet", n, () => sheet());
  if (!n) return null;
  if (n === "browser") return html`<${Sheet} t=${`加入 ${p} 桌`}><p>一人一支手機，等房主選遊戲。切回聊天可能斷線，建議複製連結到 Safari 或 Chrome 入座。</p>
    <button class="b mt" onClick=${async () => { const u = out(p); try { await navigator.clipboard.writeText(u); toast("已複製，貼到手機瀏覽器就能入座"); } catch { sheet("link", u); } }}>複製入座連結</button>
    <button class="b pap sm mt" onClick=${() => { sheet(); joinRoom(p); }}>留在這裡入座</button><//>`;
  if (n === "link") return html`<${Sheet} t=${c && p === out(c.S.code) ? `${c.S.code} 桌 · ${available(c.S).length} 人` : "複製連結"}><p>點一下選取整段連結，長按複製。</p><input class="in selectable mt" readonly value=${p} onClick=${e => e.target.select()} aria-label="分享連結"/><//>`;
  if (n === "lost") return html`<${Sheet} t=${p.r === "none" ? (p.code ? `找不到 ${p.code} 桌` : "連結不完整") : `無法加入 ${p.code} 桌`}><p>${p.r === "full" ? (p.fan ? "觀眾席滿了，請稍後再開連結。" : "轉播已滿，請先關掉其他轉播。") : errs[p.r]}</p>
    ${p.r === "none" && !p.fan ? html`<${CodeEntry} initial=${p.code} tv=${p.screen}/>` : html`<button class="b mt" onClick=${() => sheet()}>回首頁</button>`}<//>`;
  if (n === "me") return html`<${Sheet} t=${p.t || (p.then ? "取名選造型" : "名字和長相")}><${MeForm} then=${p.then} label=${p.label}/><//>`; if (n === "names") return html`<${Sheet} t="今晚有誰"><${Names}/><//>`; if (n === "prof") return html`<${Sheet} t=${me.name ? "我的帳本" : "取名選造型"}><${Prof}/><//>`; if (n === "pack") return html`<${Sheet} t="寫題庫"><${Pack}/><//>`;
  if (n === "delpack") return html`<${Ask} t=${`刪掉「${p.title}」？`} p="代碼會失效，題目也拿不回來。" y="刪掉" on=${() => api("/pack/delete", { code: p.code }).then(() => sheet("prof"), () => toast("沒刪成功，再試一次"))}/>`; if (n === "tv") return html`<${Sheet} t="當大螢幕"><${TvAsk}/><//>`; if (n === "full") return html`<${Sheet} t=${`${p.code} 桌坐滿了`}><p>${MAX} 個位子都有人。先坐觀眾席看大家玩，有空位再用桌號入座。</p><p>換手機了？請房主確認舊座位已離席，再用原名入座。</p><button class="b mt" onClick=${() => { sfx("ok"); joinFan(p.code); }}>坐觀眾席</button><button class="b pap sm mt" onClick=${() => { sheet(); joinRoom(p.code); }}>再試一次入座</button><//>`; if (!c) return null;
  if (n === "how") { const k=p.k, d = GAMES[k], w = c.S.wish[c.me] === p.k, no = p.pick && whyNot(c, p.k); return html`<${Sheet} t=${d.n}><div class="ruleBody">${p.pick && html`<${Clip} k=${p.k}/>`}<p class="dishTime">${d.min} 人起　${duration(k,c)}</p><p style="font-weight:700">${c.local && p.k === "likely" ? "看看大家會不會指向同一個人！" : d.d}</p>${c.local && d.lc && html`<p class="tip dk">${d.lc}</p>`}<${Rules} c=${c} k=${p.k}/></div>${p.pick ? no && !c.local && d.min>available(c.S).length ? html`<${ShortTable} c=${c} k=${k}/>` : no ? html`<p class="tip dk">${no}</p><${OtherMode} c=${c} k=${p.k}/>` : c.boss ? html`<button class="b mt sheetAction" onClick=${() => { sfx("ok"); sheet(); c.act("lob", p.k); }}>就玩這款</button>` : html`<button class="b mt sheetAction" onClick=${() => suggest(c, p.k)}>${w ? "收回建議" : "建議給房主"}</button>` : html`<button class="b mt sheetAction" onClick=${() => sheet()}>${p.intro?"回到開局":"回到遊戲"}</button>`}<//>`; }
  if (n === "hostq") return html`<${Ask} t=${`讓${p.name}當房主？`} p="之後挑遊戲、開始和結帳都由他按。想拿回來要請他換你。" y="換他當" on=${() => { c.act("host", p.id); }}/>`;
  if (n === "sameq") return html`<${Ask} t=${`${p[0].name}換手機了？`} p=${`把${p[0].name}今晚的口數和輸贏，接到${p[1].name}這支手機上。只接今晚的紀錄，造型和看過的題目不會轉移。接了就分不開。`} y="是同一個人" on=${() => c.act("same", [p[0].id, p[1].id])}/>`;
  if (n === "cupq" && c.S.cup) {
    const C = c.S.cup, award = C.log.length && C.ph !== "over";
    return html`<${Ask} t=${c.S.game ? "結束這場？" : cupExit(C) + "？"} p=${(c.S.game && c.g.ph !== "end" ? "未完成的這戰不算。" : "") + (C.log.length ? "隊名和比分會印在收據上。" : "回到菜單選遊戲。")} y=${award ? "頒獎" : "回菜單"} on=${() => c.act("cup", ["quit"])}/>`;
  }
  if (n === "tn" && c.S.cup?.name[p.s]) return html`<${Sheet} t="取隊名"><${TeamName} c=${c} s=${p.s}/><//>`;
  if (n === "rep" && c.S.cup) return html`<${Sheet} t=${`${c.S.cup.name[p.s]}派誰上場`}><div class="pk mt">${sides(c.S)[p.s].map(i => html`<button class="o" key=${i} aria-pressed=${c.S.cup.pair[p.s] === i} onClick=${() => { sfx("ok"); c.act("cup", ["rep", i]); sheet(); }}><img class="cup" src=${pic(c.P(i)?.av)} alt=""/>${c.nm(i)}</button>`)}</div><//>`;
  if (n==="cupstart" && c.boss && !c.S.cup) return html`<${Sheet} t="第一戰比什麼"><${CupMenu} c=${c} first/><//>`;
  if (n === "cupk" && c.boss && c.S.cup?.ph==="pick") return html`<${Sheet} t="這一戰比什麼"><${CupMenu} c=${c}/><//>`;
  if (n === "law") return html`<${Sheet} t="今晚規矩"><${LawSheet} c=${c} close=${() => sheet()}/><//>`; if (n === "guess") return html`<${Sheet} t="下一個誰會喝"><p>猜中加一分，只有他一個人喝就加兩分。喝之前三秒內才改的，留到下一次算。</p><div class="fgx mt">${c.ids.map(i => html`<button class="o" key=${i} aria-pressed=${c.sess.my?.pick === i} onClick=${() => { sfx("ok"); c.sess.send({ t: "pick", p: i }); sheet(); }}><img src=${pic(c.P(i)?.av)} alt=""/><span>${c.raw(i)}</span></button>`)}</div><${Ranks} F=${c.sess.fans}/><//>`;
  if (n === "hostto") return html`<${Sheet} t="換誰當房主"><p>交出去以後，遊戲和設定就由他決定。</p><div class="sgl mt">${c.S.players.filter(p => p.on && !p.bot && !p.off && p.id !== c.me).map(p => html`<button key=${p.id} class="o" onClick=${() => { sfx("ok"); sheet("hostq", p); }}>${p.name}</button>`)}</div><//>`;
  if (n === "sug" && !c.boss) return html`<${Sheet} t="建議給房主"><${Suggest} c=${c}/><//>`;
  if (n === "emo") return html`<${Sheet} t="喊話"><div class="emo mt">${SAY.map((s, i) => html`<button class="o" onClick=${() => { c.sess.send({ t: "e", e: i }); sheet(); }}>${s}</button>`)}</div><//>`; if (n === "cast") return html`<${Sheet} t="投到電視"><ol class="how"><li>用電視或電腦的瀏覽器打開呼乾啦</li><li>按「當大螢幕」，輸入桌號 ${c.S.code}</li><li>大家看著電視玩，手機當遙控器</li></ol>${c.sess.tv > 0 && html`<p class="c mt"><b>大螢幕已經連上了</b></p>`}<button class="b mt" onClick=${() => { sfx("tap"); share("用電視或電腦打開這個連結，就能轉播這一桌", tvUrl(c.S.code)); }}>傳連結到那台</button><//>`; if (n === "menu") return html`<${Sheet} t="桌邊選單"><${Menu} c=${c}/><//>`;
  if (n === "qr") return html`<${Invitation} c=${c} welcome=${p === "welcome"}/>`;
  if (n==="pending" && c.g?.ph==="end" && c.g.r===p) return html`<${Sheet} t="全桌準備好就開始">
    <ul class="li">${unready(c.S,c.g).map(player=>html`<li>${player.name}</li>`)}</ul><//>`;
  if (n==="lineup" && p===c.S.lob) return html`<${Sheet} t="這局分隊"><div class="regroupBody"><${Teams} c=${c} k=${p}/></div><button class="b mt" onClick=${()=>sheet()}>完成</button><//>`;
  if (n==="regroup" && c.g?.ph==="end" && c.g.r===p) {
    const k=c.S.game, d=GAMES[k];
    return html`<${Sheet} t="下一局分隊"><div class="regroupBody"><div class="seg mt">${d.o.map((o,i)=>(c.sess.mode==="solo" && d.fill && i===3) || !optionAllowed(c.S,k,i) ? null : html`<button disabled=${!c.boss} aria-pressed=${(c.S.opt[k] || 0)===i} onClick=${()=>c.act("opt",i)}>${o}</button>`)}</div><${Teams} c=${c} k=${k}/></div><button class="b mt" disabled=${lone(c,k)} onClick=${()=>{ sheet(); toast("下一局玩"+d.o[c.S.opt[k] || 0]); }}>完成</button><//>`;
  }
  if (n === "early" && c.boss && c.g?.ph === "end" && c.g.r === p) return html`<${Ask} t="不等全桌，先開始？" p=${"還在等"+unready(c.S,c.g).map(player=>player.name).join("、")+"。確認大家都在桌邊再開。"} y="先開始" on=${() => c.act("next", "all")}/>`;
  if (n === "fresh") return html`<${Ask} t="同桌再開一晚？" p="請先存好收據。大家保留座位，口數和戰績重新計算。" y="重新開桌" on=${() => c.act("fresh")}/>`;
  if (n === "bye") return html`<${Ask} t="要離席嗎？" p=${c.sess.fan ? "分數會留著，用同一個連結可以再回來看。" : c.sess.mode === "room" ? leaveNote(c) : c.local ? "離席會清除這支手機上的本桌進度。" : "離席會清除這次練習進度。"} y="離席" on=${() => stand()}/>`; if (n === "skipq") return html`<${Ask} t="跳過這道菜？" p="直接吃下一道。已經喝掉的口數會留著。" y="跳過" on=${() => c.act("skip", p.i)}/>`; if (n === "billq") return html`<${Ask} t="今晚就到這裡？" p=${c.S.g && c.S.g.ph !== "end" ? "這局還沒玩完，現在結帳就不算這局。" : "全桌都會看到收據，可以存下合照。"} y="結帳" on=${() => c.act("bill")}/>`; if (n === "stop" && (c.over || App.finishedRound===c.g?.r || c.g?.ph==="end")) return null; if (n === "stop" && c.S.game === "deep" && c.g?.ph === "talk") return html`<${Ask} t="先聊到這裡？" p="把這題也放進回顧。" y="看回顧" on=${() => c.act("closeTalk")}/>`; if (n === "stop") return html`<${Ask} t=${c.S.cup ? "這一戰不打了？" : "回到菜單？"} p=${c.S.cup ? "這一戰不算分，回到比分板。" : c.S.plan ? "這套合菜會停在這裡。" : "這局不算輸贏。已經喝掉的口數會留著。"} y=${c.S.cup ? "回比分板" : "回菜單"} on=${() => c.act("menu")}/>`; if (n === "kick") return html`<${Ask} t=${`請 ${p.name} 離席？`} p="今晚的紀錄會留著，他還是可以用桌號再坐回來。" y="請離席" on=${() => c.act("kick", p.id)}/>`; return null;
}

// ═════ 喝！ ═════
// 全桌一起看的大招牌
function Sip({ c }) {
  const s = App.sip, mix = !!s.ns, sip1 = SIPS(s.n) + (s.who.every(i => c.P(i)?.dry) ? "飲料" : "");
  const L = s.team ? [s.team] : s.who.map(i => c.raw(i) + (mix ? " " + SIPS(s.ns[i]) + (c.P(i)?.dry ? "飲料" : "") : "")), who = L.join("、");
  const out = () => { if (App.sip !== s) return; App.sip = null; if (sipQ[0] && !sipQ[0].reveal) setTimeout(flushSip, 0); upd(); };
  useModal(".sip", s.k, out);
  useEffect(() => { sfx("slam"); if (stage.ok && !tableGames.has(c.S.game)) void stage.drink(s.who, s.n, s.ns); const h = setTimeout(out, 2500); return () => clearTimeout(h); }, []);
  return html`<div class="sip dim" role="alertdialog" aria-modal="true" tabindex="-1" aria-label=${mix ? L.join("、") : `${who} 喝${sip1}`} onClick=${() => !c.local && out()}><div class="roundSign"><small>呼乾啦　·　${GAMES[c.S.game]?.n || "今晚這桌"}</small><span class="why">${s.why}</span><div class=${"who" + (who.length > 4 ? " m" : "")}>${L.map((n, i) => html`<span class="nm" key=${i}>${n}${i < L.length - 1 && "、"}</span>`)}</div><div class=${"n" + (sip1.length > 3 || mix ? " sm" : "")}>${mix ? "各喝各的" : "喝" + sip1}</div></div></div>`;
}
// ═════ 主畫面 ═════
let seatSig = "", scene = "";
// ═════ 大螢幕 ═════ 電視或電腦只看不玩：左邊桌子，右邊戰況，隨時可以掃碼加入
const tvUrl = c => location.origin + location.pathname + "#tv/" + c;
const joinTv = c => { c = tableCode(c); if (!/^[A-Z]{4}$/.test(c)) return toast("桌號是四個英文字母"); sheet(); sit(new Room(c, 1), "tv/" + c); };
function QR({ t }) {
  const cache = useRef();
  if (cache.current?.url !== t) {
    const q = qrcode(0, "M"); q.addData(t); q.make();
    cache.current = { url: t, svg: { __html: q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }) } };
  }
  return html`<div class="qr" dangerouslySetInnerHTML=${cache.current.svg}/>`;
}
// ═════ 觀眾席 ═════
const Ranks = ({ F }) => F.top.length > 0 && html`<h3>觀眾席猜最準</h3><ul class="li">${F.top.map(([n, p], i) => html`<li key=${i}><span>${n}</span><em>${p} 分</em></li>`)}</ul>`;
const Seats = ({ c }) => { const F = c.sess.fans, n = c.ids.length; return html`<${Bar} c=${c} t="觀眾席"/><div class="gap" data-stage></div><div class="pan c"><h2>等${c.raw(c.S.host)}挑遊戲</h2><p>你現在是觀眾，不佔座位也不用喝。先猜下一個喝的是誰，猜中加分。</p><${Ranks} F=${F}/>${n < MAX && html`<button class="b mt" onClick=${() => { const k = c.S.code; stand(); joinRoom(k); }}>有空位，坐進去一起玩</button>`}</div>`; };
const FanBar = ({ c }) => { const m = c.sess.my, p = m?.pick && c.P(m.pick); return html`<div class="fanb"><button class=${"b sm" + (p ? " pap" : "")} onClick=${() => { sfx("tap"); sheet("guess"); }}>${p ? html`<img src=${pic(p.av)} alt=""/>猜${p.name}會喝` : "猜下一個誰喝"}</button><b>${m?.pt || 0} 分</b><${Ic} n="say" l="對大家喊話" on=${() => sheet("emo")}/></div>`; };
function TvAsk() { return html`<p>在手機上開桌後輸入桌號。這台只負責轉播，不佔座位。</p><${CodeEntry} tv/>`; }
function Tv({ c }) {
  c = useHold(c);
  const S = c.S, g = S.g, live = g && (GAMES[S.game].cv ? g.ph !== "end" : (GAMES[S.game].live || GAMES[S.game].tv) && (g.ph === "play" || g.ph === "count")), L = S.players.filter(p => p.on), rank = [...S.players].filter(p => p.on || p.rounds).sort((a, b) => b.wins - a.wins || a.sips - b.sips), [z, setZ] = useState(1), [mu, setM] = useState(isMuted()), V = g?.early ? EarlyResult : g && VIEW[S.game];
  useEffect(() => { const R = document.documentElement, f = () => { const v = Math.max(.7, Math.min(innerWidth / 1240, innerHeight / 700)); setZ(v); R.style.setProperty("--tv", v); }; R.classList.add("tvon"); f(); addEventListener("resize", f); return () => { removeEventListener("resize", f); R.classList.remove("tvon"); }; }, []);
  // 大螢幕沒有人能滑，內容太長就整塊縮小到看得完
  useEffect(() => { const box = document.querySelector(".tvp"); if (!box) return; let n = 0; const fit = () => { for (const p of box.querySelectorAll(":scope > .pan, :scope > .two2 > .pan, :scope > .lob")) { p.style.zoom = ""; for (let i = 0, k = 1; i < 4 && p.scrollHeight > p.clientHeight + 3 && k > .55; i++) p.style.zoom = k = Math.max(.55, k * Math.max(.8, p.clientHeight / p.scrollHeight) * .985); } }, go = () => { cancelAnimationFrame(n); n = requestAnimationFrame(fit); }, o = new MutationObserver(go); o.observe(box, { childList: true, subtree: true, characterData: true }); /* 彈出動畫那一瞬間會比較大，跑完要重新量，不然整塊一直縮著 */ box.addEventListener("animationend", go); go(); document.fonts?.ready.then(go); return () => { o.disconnect(); box.removeEventListener("animationend", go); cancelAnimationFrame(n); }; }, [live, z]);
  const home = !S.rcp && !g && !S.lob && !S.cup, t = S.rcp ? "今晚的收據" : g ? GAMES[S.game].n : S.lob ? GAMES[S.lob]?.n || "中場休息" : "", ctl = html`<div class=${"tvc" + (live ? "" : " u")}><button class="ic" aria-label="離開大螢幕" onClick=${() => stand()}><svg viewBox="0 0 24 24"><path d=${I.close}/></svg></button>${document.documentElement.requestFullscreen && html`<button class="ic" aria-label="全螢幕" onClick=${() => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); }}><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>`}<button class="ic" aria-label=${mu ? "打開聲音" : "關掉聲音"} onClick=${() => { setMuted(!mu); setM(!mu); if (!mu) Mc.hush(); }}><svg viewBox="0 0 24 24"><path d=${mu ? "M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6" : "M4 9h4l5-4v14l-5-4H4zM17 8.500a5 5 0 0 1 0 7M19.500 6a9 9 0 0 1 0 12"}/></svg></button>${!mu && Mc.canTalk() && html`<button class="ic" aria-pressed=${Mc.hostOn(c.sess)} aria-label=${Mc.hostOn(c.sess) ? "請主持人安靜" : "請主持人唸題目"} onClick=${() => { Mc.setHost(!Mc.hostOn(c.sess)); Mc.hello(c.sess); upd(); }}><svg viewBox="0 0 24 24"><path d=${"M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21" + (Mc.hostOn(c.sess) ? "" : "M4 4l16 16")}/></svg></button>`}</div>`;
  const join = html`<div class=${"tvj" + (g ? " s" : "")} style=${`--z:${z}`}><${QR} t=${url(S.code)}/><div><small>手機掃碼加入</small><strong>${S.code}</strong></div></div>`;
  if (S.game === "minor" && g && !g.early)
    return html`<div class="voteScreen"><section><h1>${g.ph==="end" ? g.q.map((x,i)=>x+" "+Object.values(g.v).filter(v=>v===i).length+" 票").join("，") : g.q.join("，還是")+"？"}</h1>
      ${g.ph==="end" ? html`<p>${g.tie?"同票抽籤":"少數"} · ${g.q[g.side]}</p><${Drinkers} c=${c}/>` :
        html`<p>${Object.keys(g.v).length} / ${g.need.length} 人完成</p>`}
    </section></div>${ctl}`;
  if (S.game==="timer" && g && !g.early) return html`<div class="readTV"><h1>${t}</h1><${V} key=${S.game} ...${c}/></div>${ctl}`;
  if (live) return html`<div class="tva"><${V} key=${S.game} ...${c}/></div>${ctl}`;
  return html`<div class=${S.rcp ? "tvp closingTv" : g && ["gate","nine","bowl","shrimp"].includes(S.game) ? "tvp tableBroadcast" : "tvp"} data-round=${g?.ph} style=${`--z:${z}`}><div data-stage class="tvs"></div>${home ? html`<h1 class="tvh"><span>呼</span><span>乾</span><span>啦</span></h1><div class="gap"></div><div class="pan c"><h2>${L.length < 2 ? "拿手機掃碼入座" : `${L.length} 個人到了`}</h2><p>${L.length < 2 ? `或在首頁輸入桌號 ${S.code}` : `等房主 ${c.raw(S.host)} 挑遊戲`}</p>${L.length < 2 ? html`<${QR} t=${url(S.code)}/><div class="c num" style="letter-spacing:.14em;text-indent:.14em;color:var(--red)">${S.code}</div>` : html`<ul class="li">${rank.slice(0, 12).map(p => html`<li key=${p.id}><img class="cup" src=${pic(p.av)} alt=""/><span>${p.name}</span><em>${p.rounds ? `贏 ${p.wins}　喝 ${drank(p)}` : "剛坐下"}</em></li>`)}</ul>${rank.length > 12 && html`<p>還有 ${rank.length - 12} 個人</p>`}`}</div>` : S.rcp ? html`<${Bill} c=${c}/>` : g ? html`<div class="tvt">${t}${g.ph === "end" && (!["fib","bowl"].includes(S.game) || c.settled) && html`<${Drinkers} c=${c}/>`}</div><${V} key=${S.game} ...${c}/>` : S.lob ? html`<${Intro} c=${c}/>` : html`<${Cup} c=${c}/>`}</div>${!S.rcp && !(home && L.length < 2) && join}${ctl}`;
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
  return html`<div class="late lead" role="status"><span>${mine ? `${c.raw(S.host)}先幫你當房主` : `${c.raw(S.host)}暫時沒動作`}</span><button onClick=${() => { sfx("ok"); c.act("lead");  }}>${mine ? "拿回房主" : "我來當房主"}</button></div>`;
}
// 有人放著手機沒動：最後二十秒大家都看得到倒數
function Late({ c }) {
  const l = c.g?.late, [, up] = useReducer(x => x + 1, 0), n = l ? Math.ceil((l[1] - c.sess.now()) / 1000) : 0; useEffect(() => { if (!l) return; const i = setInterval(up, 500); return () => clearInterval(i); }, [l?.[1]]);
  if (!l || l[0] !== c.g.r || n > 20 || n < 0) return GAMES[c.S.game].n; const L = l[2] === 3 ? [c.g.t || c.g.from] : (c.g.need || []).filter(i => !(i in c.g.v)), mine = !c.sess.screen && !c.sess.fan && L.includes(c.me);
  return html`<div class=${"late" + (mine ? " me" : "")} role="status"><b>${n}</b>${mine ? l[2] === 3 ? "換你了" : NAP[c.S.game]?.includes(c.g.ph) ? "選好就送出" : "快選" : l[2] === 3 ? `等${c.nm(c.g.t || c.g.from)}` : `等 ${L.length} 人`}</div>`;
}
// 雙欄成績可能比外層晚掛載，依最後的操作欄位置框景。
function fitRound(root) {
  if (!root.classList.contains("roundDesk") && !root.classList.contains("roundAside")) return;
  const b = root.getBoundingClientRect();
  stage.hidden = (root.classList.contains("roundAside") && b.left < 260) || !!root.querySelector(":scope > .splitResult");
  stage.cv.style.visibility = stage.lb.style.visibility = stage.hidden ? "hidden" : "";
  if (!stage.hidden) stage.setFrame(stageFrame(b, true, true));
}
// 某一頁畫壞了只換掉那一頁。桌況一往前走就重畫，不讓一支手機壞整晚
function Safe({ at, fall, children }) {
  const [bad, clear] = useErrorBoundary(e => console.error("畫面出錯", at, e));
  useLayoutEffect(() => { if (bad) clear(); }, [at]);
  return bad ? fall : children;
}
function Broken({ c }) {
  const g = c?.S.g, end = g?.ph === "end", mine = !!g?.rdy?.[c.me], play = c && !c.sess.screen && !c.sess.fan;
  return html`<div class="bar"><h1>${GAMES[c?.S.game]?.n || "呼乾啦"}</h1></div><div class="gap"></div><div class="pan c brokenPage" role="alert">
    ${c?.sess.olderServer && html`<p>這桌正在更新，完成後會自動接回。</p>${play && c.boss && !end && html`<button class="b mt" onClick=${() => c.act("menu")}>換一款</button>`}`}
    <h2>這頁沒畫出來</h2><p>${end ? "分數和口數都記好了，照常按準備就好。" : "桌子還在，重新整理就會回到原位。"}</p>
    ${end && play && (mine && !c.boss ? html`<div class="wait mt"><i><u/></i>你已準備，等大家到齊</div>` : html`<button class="b mt" onClick=${() => { sfx("ok"); c.act("next", mine ? "all" : null); }}>${mine ? "不等了，先開下一局" : "準備，下一局"}</button>`)}
    <button class=${play && (end || c.boss && c.sess.olderServer) ? "b pap sm mt" : "b mt"} onClick=${() => location.reload()}>重新整理</button></div>`;
}
function BackWait({c}) {
  const {S,sess}=c, wait=S.waitBack, until=wait?.until || S.resumeAt;
  const [,refresh]=useReducer(n=>n+1,0);
  useEffect(()=>{
    const timer=setInterval(refresh,200);
    return ()=>clearInterval(timer);
  },[until]);
  const seconds=Math.max(1,Math.ceil((until-sess.now())/1000));
  const field=GAMES[S.game]?.live && ["play","count"].includes(S.g?.ph);
  return html`<div class=${field?"backWait":"net"} role="status" style="pointer-events:none">${wait?"等"+c.raw(wait.id)+"回來":"繼續"} ${seconds}</div>`;
}
function Root() {
  if (App.toast && App.toastAt !== surface()) {
    clearTimeout(tt); previous = App.toast = null;
  }
  const [, up] = useReducer(x => x + 1, 0); App.up = up; const s = App.sess, old = s?.S && stale(s.S,s.olderServer), S = old ? null : s?.S, c = S ? ctx(s) : null;
  useLayoutEffect(() => {
    const root = document.getElementById("app");
    root.classList.toggle("frontPage", App.page === "home");
    if (S) window.fontGo?.();
    root.dataset.dish = S?.game || S?.lob || "";
    document.getElementById("tags")?.classList.toggle("tableNames",["sneak","king","bottle"].includes(S?.game));
    const labels=document.getElementById("tags")?.classList;
    labels?.toggle("dishReveal",S?.game==="sheep"&&S.g?.ph==="show");
    labels?.toggle("chatSeats", ["fib","letter","gossip","soup","sheep","brow","sign","quip"].includes(S?.game));
    root.style.setProperty("--hanging", hanging(root.dataset.dish));
    root.classList.toggle("intro", !!S?.lob && !S.game);
    root.classList.toggle("receiptPage", !!root.querySelector(":scope > .rc"));
  }, [!!S, S?.game, S?.game==="sheep"&&S.g?.ph==="show", S?.lob, S?.rcp, App.page, App.night, stage.ok, stage.lost]);
  const keepAwake = !!needLock();
  useLayoutEffect(() => { resumeLock(); }, [keepAwake]);
  // 場內音樂由動作遊戲自己接管
  const k = S?.game, dj = S && (s.mode !== "room" || !s.fan && (s.tv ? s.screen : c.boss));
  const tune = !dj ? null : S.rcp ? "bill" : !k ? "menu" : GAMES[k]?.f === "arcade" || k === "haunt" || k === "raid" ? null : GAMES[k]?.f === "talk" || k === "soup" ? "talk" : ["bomb", "shrimp", "mine"].includes(k) ? "party" : "puzzle";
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
    const root = document.getElementById("app"), gap = document.querySelector("[data-stage]");
    const landscape = innerWidth >= 600 && innerWidth > innerHeight;
    const wide = innerWidth >= 900 || s?.screen && !s.fan || innerHeight <= 480 && innerWidth > innerHeight;
    const el = gap || (S?.game!=="timer" && wide && !document.querySelector(".arc") ? root.querySelector(".bar") : null);
    root.classList.toggle("tableHalf", !!(S?.g && !s.screen && gap?.parentElement === root &&
      root.querySelector(":scope > .gap ~ .pan:not(.splitResult)") && !root.classList.contains("split")));
    root.classList.toggle("tableMenu", !!root.querySelector(":scope > .lob"));
    const bill = S?.g?.ph==="end" && !!root.querySelector(":scope > .roundBill");
    const roundScene = !bill && landscape && S?.g && !s.screen && stage.ok && !stage.lost &&
      !document.documentElement.classList.contains("no3d") && el?.parentElement === root &&
      (!SCENE[S.game] || S.game === "bottle" || S.game === "bomb");
    const round = !!(roundScene && gap && root.querySelector(":scope > .gap ~ .pan:not(.review)"));
    const aside = !!(roundScene && !gap);
    root.classList.toggle("pickSetup", !!root.querySelector(".ruleIntro .tms"));
    root.classList.toggle("teamSetup", !!root.querySelector(":scope > .cupSet"));
    root.classList.toggle("billPage", !!bill);
    root.classList.toggle("storyPage", !!(S?.g?.ph==="end" && STORY.has(S.game) && !s.screen && !S.cup));
    root.classList.toggle("hasDock", !!root.querySelector(":scope > .resultDock"));
    root.classList.toggle("roundDesk", round);
    root.classList.toggle("roundAside", aside);
    const covered = !!visibleSheet() || !!root.querySelector(".sip.mine");
    stage.covered = covered;
    stage.lb.classList.toggle("slideSeats", S?.lob==="slide");
    if (S?.lob==="slide" && stage.ok && (stage.resizePending || stage.frameW!==stage.cv.clientWidth || stage.frameH!==stage.cv.clientHeight)) {
      stage.resize();
      stage.switching = true;
      stage.cv.style.opacity = stage.lb.style.opacity = "0";
    }
    stage.lb.classList.toggle("brawlResult", S?.game === "brawl" && S.g?.ph === "end");
    if (root.hasAttribute("data-covered") !== covered) {
      root.toggleAttribute("data-covered", covered);
      window.dispatchEvent(new Event("tablevisibility"));
    }
    if (round || aside) fitRound(root);
    else {
      const b = el?.getBoundingClientRect();
      const small = !wide && b && (!S?.game || S.g?.ph === "end") && b.height < 50;
      // 交接和開牌都只畫牌桌，不在按開始時編譯背景。
      const tableOnly=S?.g && (S.game==="bowl" || S.game==="gate" || S.game==="nine") && (S.g.ph!=="end" || root.querySelector(".finalDish"));
      const flat = S?.g && S.g.ph !== "end" && ["liar","shrimp"].includes(S.game);
      stage.hidden = bill || !!tableOnly || small || !b?.width || b.bottom <= 0 || b.top >= innerHeight || b.right <= 0 || b.left >= innerWidth ||
        !!stage.drawn && (flat || !!S?.rcp || App.page === "night" || document.documentElement.classList.contains("no3d"));
      stage.cv.style.visibility = stage.lb.style.visibility = stage.hidden ? "hidden" : "";
      if (b) {
        const frame = stageFrame(b, wide);
        if (wide && S?.lob && root.querySelector(".dishSeats")) frame.h -= 52;
        if (!wide && b.height && (S?.lob || S?.g?.ph === "end")) frame.h = b.height;
        if (!wide && S?.g?.ph === "end" && root.querySelector(":scope > .drinkFirst") && b.height < 105) {
          stage.hidden = true;
          stage.cv.style.visibility = stage.lb.style.visibility = "hidden";
        }
        stage.setFrame(frame, App.page === "home", wide ? undefined : b.bottom);
      }
    }
    if (!stage.ok || stage.lost || stage.drawn && document.documentElement.classList.contains("no3d")) return; if (!c) { stage.atmosphere(); if (scene !== "home") { scene = "home"; seatSig = ""; stage.mode = ""; stage.set("home"); } if (!seatSig) { seatSig = "home"; stage.seats(HOME(me.name ? me.av : null), "h0"); } return; }
    const L = S.players.filter(p => p.on), sig = c.me + "|" + L.map(p => [p.id, p.name, p.av, !!p.off, p.sips].join()).join("|"); if (sig !== seatSig) { if (seatSig && seatSig !== "home" && L.length > stage.seat.size) sfx("join"); seatSig = sig; stage.seats(L, c.local ? L[0]?.id : c.me); }
    stage.perform(S.game==="king" && S.g?.ph==="do" && S.g.acting ? S.g.pair[S.g.actor||0] : null);
    if (!S.game && scene !== "idle") { stage.mode = ""; stage.set("idle"); scene = "idle"; }
    if (stage.seating) return;
    const g = S.g, k = S.game, f = !g?.early && SCENE[k]; stage.marks(g && g.ph !== "end" ? (g.need || []).filter(i => i in g.v) : [], g && k==="sheep" ? c.local||c.sess.screen?null:c.me : g && k !== "gate" && g.ph !== "end" && !(k === "bottle" && g.ph === "spin") ? k==="king"&&g.ph==="do"?g.acting?g.pair[g.actor||0]:null:g.t || (g.ph === "ready" ? g.from : null) || null : null); const key = handKey(c), hid = key && App.ack !== key;
    if (g && !hid && dishesWithArt.has(k)) {
      scene = k;
      stage.serve(k, g.ph === "end", propFrames);
    } else if (f && g && !hid) { const first = scene !== k; scene = k; f(stage, g, c, first); } else if (stage.mode !== "idle") { scene = "idle"; stage.set("idle"); }
    const table = !stage.hidden && ["idle", "special", "bomb", "bottle"].includes(stage.mode);
    stage.atmosphere(k, table && (g ? g.ph : "lobby"));
  });
  const body = App.page === "home" ? html`<${Home}/>` : App.page === "night" ? html`<${Night}/>` : old ? html`<${Old}/>` : !S ? html`<div class="bar"><${Ic} n="back" l="回首頁" on=${() => stand()}/><h1>找位子中</h1></div><div class="gap" data-stage></div><div class="wait" style="color:var(--cream);padding-bottom:60px"><i><u/></i>${s.tries > 2 ? "還是連不上，會一直幫你試" : "正在入座"}</div>${s.tries > 2 && html`<div class="nogo"><p>${s.code ? html`桌號是 <b>${s.code}</b>。` : ""}先確認網路有通。如果是從 LINE 或 IG 點進來的，把連結複製到 Safari 或 Chrome 打開試試。</p><button class="b" onClick=${() => { sfx("ok"); s.again?.(); }}>現在再連一次</button><button class="b pap" onClick=${async () => { try { await navigator.clipboard.writeText(s.code ? out((s.fan ? "fan/" : s.screen ? "tv/" : "") + s.code) : location.href); toast("複製好了，貼到瀏覽器打開"); } catch { sheet("link", location.href); } }}>複製連結</button></div>`}` : s.screen && !s.fan ? html`<${Tv} c=${c}/>` : S.rcp ? html`<${Bill} c=${c}/>` : S.g ? html`<${Play} c=${c}/>` : S.lob ? html`<${Intro} c=${c}/>` : S.cup ? html`<${Cup} c=${c}/>` : s.fan ? html`<${Seats} c=${c}/>` : html`<${Lobby} c=${c}/>`;
  const at = `${App.page}|${S?.game}|${S?.g?.r}|${S?.g?.ph}|${S?.lob}|${!!S?.rcp}|${S?.cup?.ph}`;
  document.documentElement.classList.toggle("fanon", !!(s?.fan && S)); document.documentElement.classList.toggle("fanp", !!(S?.g && !S.rcp && (s.fan || S.bench?.includes(s.me) && !c.boss))); return html`<span id="roundNotice" role="status" aria-live="polite" aria-atomic="true"></span><${Safe} at=${at} fall=${html`<${Broken} c=${c}/>`}>${body}<//>${s?.fan && S && html`<${FanBar} c=${c}/>`}${c && App.sip && html`<${Safe} at=${App.sip.k}><${Sip} key=${App.sip.k} c=${c}/><//>`}${c && s.up && !App.sip && !App.sheet && html`<${Lead} c=${c}/>`}${(S?.waitBack || S?.resumeAt) && s.up && html`<${BackWait} c=${c}/>`}${s && S && !s.up && html`<div class="net" role="status">正在重新連線，請留在這頁</div>`}<${Safe} at=${App.sheet}><${Sheets} c=${c}/><//>${!App.sheet && (!S?.g || S.g.ph==="end" || App.restartNotice) && (!s || s.up || !S) && App.toast && html`<div class="toast" role="status">${App.toast}</div>`}`;
}
// 手機的返回鍵：先關抽屜，再問要不要離席，不會一按就掉出去
addEventListener("popstate", () => { const s = App.sess; if (!s || App.page !== "table" || history.state?.t) return; history.pushState({ t: 1 }, "", s.code ? "#" + (s.fan ? "fan/" : s.screen ? "tv/" : "") + s.code : location.pathname + location.search); const kp = document.querySelector(".kp"); if (kp) kp.click(); else if (App.sheet) sheet(); else if(s.S?.cup || s.S?.lob) back(ctx(s)); else sheet("bye"); });
function route() { let h = ""; try { h = decodeURIComponent(location.hash.slice(1)); } catch { h = "?"; } if (!h && !App.sess && ["me", "browser"].includes(App.sheet?.n)) sheet(); if (!h && App.page === "night") { App.page = "home"; App.night = null; return upd(); } const r = h.match(/^r\/([0-9a-f]{16})$/), tv = h.match(/^tv\/([A-Za-z]{4})$/), fan = h.match(/^fan\/([A-Za-z]{4})$/); if (fan) { const k = fan[1].toUpperCase(); if (App.sess?.fan && App.sess.code === k) return; if (App.sess) stand(); return joinFan(k); } if (tv) { if (App.sess?.screen && App.sess.code === tv[1].toUpperCase()) return; if (App.sess) stand(); return joinTv(tv[1]); } if (r) { if (App.sess) stand(); location.hash !== "#" + h && history.replaceState(null, "", "#" + h); App.page = "night"; App.night = null; upd(); api("/night/" + r[1]).then(d => { App.night = { ...d, games: Object.entries(d.cnt || {}).filter(([k]) => Object.hasOwn(GAMES,k)).map(([k, x]) => [GAMES[k].n, x]) }; upd(); }, () => { App.night = "none"; upd(); }); } else if (/^[A-Za-z]{4}$/.test(h)) {
    if (App.sess?.code === h.toUpperCase()) return;
    if (App.sess) stand();
    if (/Instagram|FBAN|FBAV|MicroMessenger| Line\//i.test(navigator.userAgent)) return sheet("browser", h.toUpperCase());
    joinRoom(h);
  } else if (h && !App.sess) {
    history.replaceState(null, "", location.pathname + location.search);
    sheet("lost", { r: "none", code: "" });
  } }
async function mount() {
  await window.htStyle;
  window.htLoaded = true;
  await early.take();
  const root = document.getElementById("app");
  root.textContent = "";
  new MutationObserver(() => fitRound(root)).observe(root, { attributeFilter: ["class", "data-dish", "data-phase"] });
  render(html`<${Root}/>`, root);
  if (early.focus) root.querySelector(".code")?.focus();
  early.code = "";
  if (early.reason) {
    history.replaceState(null, "", location.pathname + location.search);
    sheet(early.reason === "full" ? "full" : "lost", { code: early.room.code, r: early.reason });
  } else if (early.room) sit(early.room, early.room.code);
  else if (early.failed) toast("開桌失敗，請檢查網路再按開桌，或用一支手機輪流玩");
  else if (early.action === "solo") solo();
  else if (early.action === "resume") {
    const saved = store.get(early.resume);
    if (saved?.players?.some(p => !p.bot)) sit(new Here(early.resume === "table" ? "local" : "solo", [], saved), "");
    else toast("這桌已經結束了，請重新開桌");
  } else if (early.action) sheet(early.action);
  else route();
  early.room = early.off = early.pending = early.take = early.finish = null;
  window.htReady = null;
  addEventListener("hashchange", route); addEventListener("resize", upd);
  early.attach(attach);
  early.attach = early.startStage = null;
// 螢幕鍵盤跳出來時，把整個畫面縮到鍵盤上面，輸入框和題目都看得到
{ const v = window.visualViewport, el = document.documentElement; let was = 0; const f = () => { const kb = v.scale < 1.05 && innerHeight - v.height > 120 ? 1 : 0; if (!kb && !was) return; was = kb; if (kb) { el.style.setProperty("--kt", Math.round(v.offsetTop) + "px"); el.style.setProperty("--kh", Math.round(v.height) + "px"); } else { el.style.removeProperty("--kt"); el.style.removeProperty("--kh"); } el.classList.toggle("kb", !!kb); requestAnimationFrame(upd); }; if (v) { v.addEventListener("resize", f); v.addEventListener("scroll", f); } }
document.getElementById("boot")?.remove(); document.fonts?.ready.then(upd); document.fonts?.addEventListener?.("loadingdone", upd); /* Safari 不一定通知 */ window.fontCss?.then(() => { for (const t of [500, 1500, 4000]) setTimeout(upd, t); }); document.addEventListener("gesturestart", e => e.preventDefault());
}
mount().catch(() => { window.htLoaded = false; window.htFix(); });
