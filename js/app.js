import { dishesWithArt, propFrames } from "./art.js";
import { LawBar, LawSheet } from "./law.js";
import { html, render, useState, useEffect, useLayoutEffect, useRef, useReducer, useErrorBoundary } from "../vendor/preact.js";
import qrcode from "../vendor/qrcode.js";
import { GAMES, CATS, has } from "../shared/games.js";
import { dishes, pace, course, PLANS, VESSELS, DRINKS, MAX, uid, clean, sides, teamMode, teamMin, sideMin, teamName, threeCup, CUP, cupPool, NOBOT, canMerge, playing, available, LEAD, NAP } from "../shared/engine.js";
import { flatStage, flatPortraits } from "./flat.js";
import { early, stageFrame } from "./entry.js";
import { PARTS, cast, randLook, lookOf } from "../shared/look.js";
import { api, store, me, saveMe, Room, Here } from "./net.js";
import { sfx, isMuted, setMuted, hasMusic, setMusic, buzz, music, countdown, pauseBand } from "./audio.js";
import { needsTilt, askTilt } from "./mini.js";
import { Mark, hanging } from "./icons.js";
import { VIEW, SCENE, Dots, SIPWAIT, SIPS, views, clearViews } from "./play.js";
import { sipCanvas } from "./sip.js";
import * as Mc from "./host.js";

const I = { back: "M15 5l-7 7 7 7", menu: "M4 7h16M4 12h16M4 17h16", close: "M6 6l12 12M18 6L6 18", say: "M4 5h16v11h-9l-5 4v-4H4z", share: "M12 15V4M8 7.500L12 4l4 3.500M5 12v8h14v-8", help: "M9 9.300a3 3 0 1 1 4.300 2.700c-.900.500-1.300 1.100-1.300 2v.4M12 17.900v.1", qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v6h-6v-2" };
const Ic = ({ n, l, on, b }) => html`<button class="ic" aria-label=${l} onClick=${() => { sfx("tap"); on(); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d=${I[n]}/></svg></button>`;
const VN = ["啤酒杯", "把手杯", "紅酒杯", "一口杯", "威士忌杯", "竹杯", "茶杯", "養樂多"], DN = ["啤酒", "黑啤", "紅酒", "梅酒", "茶", "奶酒", "沙瓦", "開水"];
const SAY = ["乾杯！", "養魚喔", "再來一局", "先不要", "哈哈哈", "換你了", "騙人", "厲害", "我醉了", "等我一下", "多喝水", "謝謝大家"];
const PK = [["never", "我從來沒有", "例：在電影院睡著"], ["likely", "誰最有可能", "例：半夜突然說要去看海"], ["ask", "真心話", "例：最近一次說謊是什麼時候？"], ["dare", "大冒險", "例：學在座一個人講話"], ["quip", "填空亂掰", "例：老闆最怕員工說＿＿"], ["letter", "匿名信題目", "例：寫一件你後悔沒做的事"], ["bomb", "炸彈主題", "例：便利商店買得到的東西"], ["draw", "畫畫題目", "例：珍珠奶茶"]];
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
const App = { sess: null, page: "home", toast: null, sheet: null, bubs: [], sip: null, night: null, up: () => {} }; if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) Object.assign(window, { App, stage });
const upd = () => App.up(), sheet = (n, p) => { if (n === "how" && p.k !== App.openRules) App.openRules = null; App.sheet = n ? { n, p } : null; upd(); }; let tt, previous, until = 0;
const toast = m => {
  if (!m || App.toast === m || previous === m && Date.now() < until) return;
  const ms = Math.min(6000, 1500 + [...m].length * 115);
  previous = App.toast = m; until = Date.now() + ms + 2000;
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
let lock, retryLock, denied = false, releases = 0, asking = false, warned = false;
const lockTip = "怕螢幕鎖住，偶爾點一下空白處";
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
  if (asking || lock) return;
  asking = true;
  try {
    const l = await navigator.wakeLock.request("screen");
    if (!needLock()) return l.release();
    denied = false; lock = l;
    l.addEventListener("release", () => { if (lock === l) { lock = null; if (++releases <= 3) retryLock = setTimeout(awake, 2000); } }, { once: true });
  } catch {
    denied = true;
    if (App.sess && !App.sess.S?.game && !document.hidden) warnLock();
  } finally { asking = false; }
};
function warnLock() {
  if (denied && !warned && !App.toast && !App.sheet) { warned = true; toast(lockTip); }
}
function resumeLock() {
  if (document.hidden && App.sess?.mode === "local" && App.ack) { App.ack = null; upd(); }
  clearTimeout(retryLock); releases = 0; return awake();
}
document.addEventListener("visibilitychange", resumeLock);
document.addEventListener("pointerdown", () => { if (releases > 3) resumeLock(); });
function sit(s, hash) {
  App.openRules = null; App.drawn = null; App.sess = s; App.page = "table"; App.night = null; sipOff(); Mc.reset(); App.ack = null; lastSip = undefined; App.first = true; { const u = hash ? "#" + hash : location.pathname + location.search; history.state?.t ? history.replaceState({ t: 1 }, "", u) : (history.replaceState(null, "", location.pathname + location.search), history.pushState({ t: 1 }, "", u)); }
  /* 已經換到別桌了，舊桌晚到的訊息都不理 */ const on = (k, f) => s.on(k, (...a) => { if (App.sess === s) f(...a); });
  on("s", () => { onState(s); upd(); }); on("bye", r => { const code = s.code; stand(false); App.toast = null; sheet(r === "full" && !s.screen ? "full" : "lost", { code, r, screen: s.screen, fan: s.fan }); }); on("e", m => m.p ? bubble(m.p, SAY[m.e], m.e) : jeer(m.n, SAY[m.e])); on("drank", m => bubble(m.p, "喝完了")); on("say", m => toast(m.m)); if (s.S) onState(s); if (s.restarted) toast("這局的對戰進度沒存到，重新開始。前幾局成績保留。"); resumeLock(); upd();
}
function stand(say = true) { const s = App.sess; if (s) { say ? s.leave() : s.close(); } sipOff(); Mc.reset(); App.sess = null; App.page = "home"; App.sheet = null; stage.clearSeats(); stage.hidden = false; try { lock?.release(); } catch {} lock = null; history.replaceState(null, "", location.pathname + location.search); upd(); }
// 觀眾丟的話：從畫面兩側冒出來。動作遊戲打到一半不顯示，免得擋到
const jeer = (n, t) => { const S = App.sess?.S, g = S?.g; if (!App.sess?.fan && g && GAMES[S.game].cv && g.ph !== "end") return; const o = { id: ++bid, x: innerWidth * (.24 + Math.random() * .52), y: innerHeight * (.2 + Math.random() * .16), t: `${n}：${t}`, f: 1 }; App.bubs = [...App.bubs.slice(-5), o]; sfx("emote"); upd(); setTimeout(() => { App.bubs = App.bubs.filter(b => b !== o); upd(); }, 2100); };
let bid = 0; function bubble(p, t, e) { const s = stage.seat?.get(p); let x = innerWidth / 2, y = innerHeight * .3; if (s?.el && !stage.lb.classList.contains("hide")) { const b = s.el.getBoundingClientRect(); x = Math.max(70, Math.min(innerWidth - 70, b.left + b.width / 2)); y = Math.max(100, b.top - 26); } else t = `${App.sess?.S?.players.find(q => q.id === p)?.name || ""}：${t}`; const o = { id: ++bid, x, y, t }; App.bubs = [...App.bubs.slice(-5), o]; sfx("emote"); stage.say(p); if (e === 4 && stage.ok && !stage.calm) void stage.act(p, "laugh"); if (e === 0) stage.clink(); upd(); setTimeout(() => { App.bubs = App.bubs.filter(b => b !== o); upd(); }, 2100); }

// 自己的杯子等讀完再開，其他人只佔標題列。
let lastSip, sipQ = [], sipTs = [];
const sipBusy = () => !!(App.sip || App.cheers || sipQ.length || sipTs.length);
const visibleSheet = () => App.sheet?.n === "law" && sipBusy() ? null : App.sheet;
function flushSip() {
  if (!App.sip && sipQ.length) {
    App.sip = sipQ.shift();
    App.sip.reveal?.();
    upd();
  }
  return !!App.sip;
}
const sipOff = () => { sipTs.forEach(clearTimeout); sipTs = []; sipQ = []; App.sip = App.cheers = null; };
function SipLine({ c, o }) {
  const mine = o === sipQ[0], n = o.ns?.[c.me] ?? o.n;
  useEffect(() => {
    if (mine) return;
    const timer = setTimeout(() => { if (App.cheers === o) { App.cheers = null; upd(); } }, 3400);
    return () => clearTimeout(timer);
  }, [o]);
  if (mine) return html`<span class="sipLine due" role="button" tabindex="0" onClick=${flushSip} onKeyDown=${e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flushSip(); } }}>你喝${SIPS(n)}${c.P(c.me)?.dry ? "飲料" : ""}<small>點開${sipQ.length > 1 ? " (" + sipQ.length + ")" : ""}</small></span>`;
  const names = o.team || o.who.map(c.raw).join("、");
  const who = o.team || [...names].length <= 6 ? names : o.who.length + " 人";
  return html`<span class="sipLine" role="status" title=${names}>${who} ${o.ns ? "各喝各的" : "喝" + SIPS(o.n) + (o.who.every(i => c.P(i)?.dry) ? "飲料" : "")}</span>`;
}
// 菜單上的分類：同場對打的自己一類
const catOf = k => GAMES[k].live || k === "slide" ? "vs" : GAMES[k].f;
// 動作遊戲的說明先放一小段真的畫面，載不到就不顯示
// 慢網先讓出頻寬給操作畫面。
const stillClip = navigator.connection?.saveData || navigator.connection?.downlink < 1 || performance.getEntriesByType?.("resource").some(r => r.name.endsWith("/js/app.js") && r.duration > 2500);
const Clip = ({ k }) => GAMES[k].f === "arcade" || GAMES[k].clip ? html`<picture class="clip" key=${k}><source media="(prefers-reduced-motion: reduce)" srcset=${`assets/pv/${k}-s.webp`}/><img src=${`assets/pv/${k}${stillClip ? "-s" : ""}.webp`} width="448" height="252" alt="" decoding="async" onError=${e => e.target.parentNode.remove()}/></picture>` : null;
const RUSH = k => GAMES[k].f === "arcade" || ["draw", "bomb", "chain", "cipher", "stroke", "sneak", "haunt", "raid", "quip", "sign", "brow"].includes(k);
// 房主的手機比較新，開了這支手機還不認得的遊戲
const stale = S => [S.game, S.lob === "water" ? null : S.lob, S.cup?.k].some(k => k && !GAMES[k]);
const Old = () => html`<div class="bar"><${Ic} n="back" l="回首頁" on=${() => stand()}/><h1>要更新</h1></div><div class="gap" data-stage></div><div class="pan c"><h2>這款是新遊戲</h2><p>你的版本比較舊，更新一下就能一起玩。座位會幫你留著。</p><button class="b mt" onClick=${() => location.reload()}>更新，回到這桌</button></div>`;
const later = S => { const f = SIPWAIT[S.game], w = typeof f === "function" ? f(S.g || {}) : f ?? 350; return S.g?.ph !== "end" ? w : holds(S.game) && !S.g.void ? HOLD + 1700 : Math.max(w, 2000); }; // 先看懂為什麼，再跳喝酒畫面
function onState(s) {
  if (s.fan && s.my) { const l = s.my.last, id = l?.id || null; if (App.fanL === undefined || App.fanS !== s) { App.fanS = s; App.fanL = id; } else if (id !== App.fanL) { App.fanL = id; setTimeout(() => { if (App.sess !== s) return; sfx(l.n ? "win" : "bad"); toast(l.n ? `猜中了，加 ${l.n} 分` : "沒猜中，再猜下一個"); }, 900); } }
  const S = s.S; if (!S || stale(S)) return;
  const dish = S.lob || S.game;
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
    const recent = recentGames();
    store.set("recent", [S.game, ...recent.filter(k => k !== S.game)].slice(0, 6));
  }
  if (S.game || S.rcp) s.menuChoice = null;
  if (S.lob && !S.game && !document.hidden) warnLock();
  if (App.sheet?.n === "early" && (S.g?.r !== App.sheet.p || S.host !== s.me)) App.sheet = null;
  if (App.sheet?.n === "sug" && S.host === s.me) App.sheet = null;
  if ((S.game && App.toast === lockTip) || (S.lob && App.toast?.startsWith("已建議「"))) App.toast = null;
  if (s.lastGame && s.lastGame !== S.game) sipOff();
  s.lastGame = S.game;
  if (S.rcp) sipOff(); if (S.lob !== App.drawn || S.game) App.drawn = null; /* 還在翻說明，房主已經開了別款：收起來 */ if ((App.sheet?.n === "how" && App.sheet.p?.pick || App.sheet?.n === "sug") && (S.lob || S.game && S.g?.ph !== "end" && !GAMES[S.game].free || S.rcp)) App.sheet = null; if ([S.lob, S.game].some(k => GAMES[k]?.f === "arcade" || GAMES[k]?.live)) views().then(m => { const names = S.players.map(p => p.name).join(""); m?.warm(S.lob, names); m?.warm(S.game, names); }); if (S.game && S.g && S.g.ph !== "end" && RUSH(S.game) && (App.sip || sipQ.length || sipTs.length) && S.g.r !== App.sipR) sipOff();
  if (App.cheers && App.cheers.round !== S.g?.r) App.cheers = null;
  if (S.g?.ph === "end" && sipQ.some(q => q.hold)) {
    sipQ.forEach(q => { q.hold = false; });
    const h = setTimeout(() => {
      sipTs = sipTs.filter(t => t !== h);
      if (App.sess === s && !flushSip()) upd();
    }, later(S));
    sipTs.push(h);
  }
  Mc.follow(s, toast);
  const id = S.sip?.id || null;
  if (lastSip === undefined || S.rcp) { lastSip = id; return; }
  if (id === lastSip) return;
  lastSip = id;
  if (!id) return;
  App.sipR = S.g?.r;
  const o = { ...S.sip, k: id, round: App.sipR, total: S.players.find(p => p.id === s.me)?.sips };
  if (threeCup(S) && (o.why === "三隊墊底" || o.why === "對抗賽季軍")) o.team = S.cup.name[S.side[o.who[0]]];
  const mine = s.mode !== "local" && o.who.includes(s.me);
  // 全桌看同一個畫面（輪流玩、大螢幕）：誰喝都用大招牌
  const wide = !mine && (s.mode === "local" || s.screen);
  // 猜心、說話的局還沒完，正在讀字：先縮成一小條。動作遊戲或這局結束了，就直接跳大杯子
  o.big = wide; o.hold = mine && !!S.g && S.g.ph !== "end" && !GAMES[S.game]?.live && GAMES[S.game]?.f !== "arcade";
  const show = () => {
    clearTimeout(h);
    sipTs = sipTs.filter(t => t !== h);
    delete o.reveal;
    if (App.sess !== s || !mine && s.mode !== "local" && s.S?.g?.r !== o.round) { sipQ = sipQ.filter(q => q !== o); upd(); return; }
    Mc.tell(s, o);
    App.cheers = mine || wide ? null : o;
    if (!mine && !wide && stage.ok) void stage.drink(o.who, o.n);
    if ((mine || wide) && !o.hold) flushSip();
    upd();
  };
  const h = setTimeout(show, later(S));
  sipTs.push(h);
  if (mine || wide) { o.reveal = show; sipQ.push(o); }
}
const need = (f, t, label) => { if (me.name) f(); else sheet("me", { then: f, t, label }); };
const openRoom = () => need(async () => { if (App.wait) return; App.wait = 1; upd(); try { const { code } = await api("/room", {}); App.wait = 0; if (App.sess || App.page !== "home" || App.sheet) return upd(); const room = new Room(code); room.welcome = true; sit(room, code); } catch { App.wait = 0; toast("開桌失敗，請檢查網路再按開桌，或用一支手機輪流玩"); upd(); } }, "取名開桌", "開桌邀朋友");
const joinRoom = c => { c = tableCode(c); if (!/^[A-Z]{4}$/.test(c)) return toast("桌號是四個英文字母"); need(() => { sheet(); sit(new Room(c), c); }, `加入 ${c} 桌`, "用這個造型入座"); };
const joinFan = c => need(() => { sheet(); sit(new Room(c, 1, 1), "fan/" + c); }, "先取個名字", "坐觀眾席");
const solo = () => need(() => { sheet(); sit(new Here("solo", [{ id: me.id, name: me.name, av: me.av }, ...[["阿明", 0], ["小美", 1], ["老闆", 2]].map(([name, a], i) => ({ id: "b" + i + uid(6), name, av: cast(a), bot: 1 }))]), ""); }, "取名試玩", "跟電腦練");
const localGo = names => { store.set("names", names); sheet(); sit(new Here("local", names.map((n, i) => ({ id: uid(12), name: n, av: n === me.name ? me.av : cast(i) }))), ""); };

// ── 給各遊戲面板用的資料 ──
function ctx(s) { const S = s.S, my = s.me, P = i => S.players.find(p => p.id === i), raw = i => i === "fans" ? "觀眾席" : P(i)?.name || S.g?.cpu?.[i]?.name || "離席的人", nm = i => s.mode !== "local" && i === my ? "你" : raw(i); return { sheet, flush: flushSip, sipBusy, quiet: () => !sipBusy() && !App.sheet, idle: () => !S.game || !S.g || S.g.ph === "end" || GAMES[S.game].f === "talk", S, g: S.g, me: my, sess: s, P, raw, nm, names: L => L?.length > 4 && S.players.filter(p => p.on).every(p => L.includes(p.id)) ? "全桌" : (L || []).map(i => [...nm(i)].join("\u2060")).join("、") /* 名字中間不換行 */, ids: S.players.filter(p => playing(S, p)).map(p => p.id), duo: S.players.filter(p => playing(S, p) && (!S.only || S.only.includes(p.id))).map(p => p.id), pic, tub: av => shot.tub(av), full: i => shot.body((P(i) || S.g?.cpu?.[i] || {}).av, 420), pose: (i, k) => shot.pose((P(i) || {}).av || [0, 0, 1, 3, 2, 0, 0, 0], k), actor: (i, k) => shot.actor((P(i) || S.g?.cpu?.[i] || {}).av, k), local: s.mode === "local", boss: s.mode !== "room" || S.host === my, act: (a, x) => s.act(a, x), cur: () => ctx(App.sess) }; }

// ═════ 畫面 ═════
const Home = () => { const old = store.get("table"), prac = store.get("solo"), more = !old && prac?.players?.some(p => !p.bot) && Date.now() - prac.seen < 12 * 3600e3;
  return html`<div class="bar" style="justify-content:flex-end;position:absolute;right:0;top:var(--st);z-index:3"><button class="mec" onClick=${() => { sfx("tap"); sheet("prof"); }} aria-label="我的紀錄">${me.name ? html`<img class="cup" src=${pic(me.av)} alt=""/><span>紀錄</span>` : html`<span style="padding-left:8px">取名選造型</span>`}</button></div>
  <header class="logo"><h1 aria-label="呼乾啦"><span>呼</span><span>乾</span><span>啦</span></h1><p>${Object.keys(GAMES).length} 款酒桌遊戲，一人一支手機</p></header><div class="gap" data-stage></div>
  <main class="home"><ol class="st3"><li>房主開桌</li><li>朋友用相機掃碼</li><li>房主挑遊戲</li></ol><button class="b" disabled=${App.wait} onClick=${() => { sfx("ok"); openRoom(); }}>${App.wait ? "開桌中" : "開一桌"}</button>
  <${CodeEntry} draft=${early?.code}/>
  <div class="alt"><button class="lk" onClick=${() => { sfx("tap"); solo(); }}><b>跟電腦練</b><small>一個人先試玩</small></button><button class="lk" onClick=${() => { sfx("tap"); sheet("names"); }}><b>一支手機輪流玩</b><small>免開桌，輪流傳手機</small></button>${innerWidth >= 900 && html`<button class="lk" onClick=${() => { sfx("tap"); sheet("tv"); }}><b>當大螢幕</b><small>這台轉播給大家看</small></button>`}</div>
  ${old && html`<button class="b drk sm" onClick=${() => { sfx("ok"); sit(new Here("local", [], old), ""); }}>繼續上次的輪流玩</button>`}${more && html`<button class="b drk sm" onClick=${() => { sfx("ok"); sit(new Here("solo", [], prac), ""); }}>繼續剛剛的練習</button>`}<p class="fine">未滿十八歲請喝飲料。喝酒不開車。</p></main>`; };

const Bar = ({ c, t, slim }) => { const N = c.S.plan, notice = !App.sip && (!sipQ[0]?.reveal && sipQ[0] || App.cheers); if (slim) return html`<div class="mnb"><${Ic} n="menu" l="桌邊選單" on=${() => sheet("menu")}/></div>`; return html`<div class="bar" style="position:relative;z-index:12"><${Ic} n=${c.boss && (c.S.game || c.S.lob) ? "back" : "close"} l=${c.boss && c.S.cup ? (c.S.game ? c.g?.ph === "end" ? "準備下一戰" : "回比分板" : "結束對抗賽") : c.boss && (c.S.game || c.S.lob) ? "回菜單" : "離席"} on=${() => c.boss && c.g?.ph === "end" && (c.sess.now() - c.g.since < 2000 || c.flush()) ? undefined : c.boss && c.S.cup && !c.S.game ? sheet("cupq") : c.boss && (c.S.game || c.S.lob) ? N || c.S.game && c.g?.ph !== "end" ? sheet("stop") : c.S.cup ? c.act("next") : c.act("menu") : sheet("bye")}/><h1 class=${[...t].length > 4 && c.S.g ? "l" : ""}>${notice ? html`<${SipLine} c=${c} o=${notice}/>` : t}</h1>${c.S.g && html`<${Ic} n="help" l="這款怎麼玩" on=${() => sheet("how", { k: c.S.game })}/>`}${!c.local && html`<${Ic} n="say" l="喊話" on=${() => sheet("emo")}/>`}<${Ic} n="menu" l="桌邊選單" on=${() => sheet("menu")}/></div>${N && html`<div class="prog" role="img" aria-label=${`合菜第 ${N.i + 1} 道，共 ${N.p.length} 道`}>${N.p.map((_, i) => html`<i class=${i < N.i ? "d" : i === N.i ? "n" : ""}/>`)}</div>`}`; };
const dishW = {}; Object.keys(GAMES).forEach((k, i) => dishW[k] = ((i * 7) % 5 - 2) * .55);
// 每次畫面更新都重算，房主先點開再等人入座也會跟著變
const whyNot = (c, k, n = available(c.S).length) => { const d = GAMES[k]; return c.sess.mode === "solo" && NOBOT.includes(k) ? "這款要跟真人玩才有意思" : c.local && d.phones ? "這款要一人一支手機" : n < d.min ? `要 ${d.min} 個人才能玩` : ""; };
function recentGames() {
  const keys = store.get("recent");
  return Array.isArray(keys) ? keys.filter(k => typeof k === "string" && has(k)) : [];
}
const menuKeys = Object.keys(GAMES);
const searchText = value => value.normalize("NFKC").toLowerCase().replace(/\s/g, "").replace(/臺/g, "台");
const searchIndex = Object.fromEntries(menuKeys.map(k => [k, searchText(GAMES[k].n + " " + GAMES[k].d)]));
function shortlist(c, minutes, mood, seats, query = "") {
  const term = searchText(query);
  const n = seats > 0 ? seats : available(c.S).length;
  return menuKeys.filter(k => (!term || searchIndex[k].includes(term)) && (!minutes || GAMES[k].mins <= minutes) && (!mood || catOf(k) === mood) && (seats === -1 || !whyNot(c, k, n)));
}
const plays = (c, k) => c.S.cnt[k] || (k === "deep" && Object.keys(c.S.dt || {}).length ? 1 : 0);
function lucky(c, keys) {
  const n = available(c.S).length, pool = keys.filter(k => k !== c.S.lob && !whyNot(c, k, n)), count = k => plays(c, k);
  const least = Math.min(...pool.map(count)), choices = pool.filter(k => count(k) === least);
  return choices[Math.floor(Math.random() * choices.length)];
}
function drawDish(c, keys) {
  if (!c.boss) return;
  const now = c.sess.now();
  const prior = store.get("draws"), drawn = Array.isArray(prior) ? prior.filter(k => has(k)) : [];
  const allowed = keys.filter(k => k !== c.S.lob && !whyNot(c,k));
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
const Owe = ({ c }) => { const n = !c.S.rcp && c.sess.mode !== "local" && c.P(c.me)?.owe; return n > 0 && html`<div class="owe"><p>${c.P(c.me)?.dry ? "飲料還欠" : "你還欠"} <b>${SIPS(n)}</b></p><button class="b red sm" onClick=${() => { sfx("gulp"); c.act("pay", n); toast(n > 1 ? `還了一口，剩 ${SIPS(n - 1)}` : "這筆喝完了"); }}>還一口</button></div>`; };
// 可先照預計人數看，開局仍依實到人數。
function Filters({ n, filters, change }) {
  const [minutes, mood, seats] = filters;
  return html`<div class="finder">
    <select aria-label="人數" value=${seats} onChange=${e => change([minutes, mood, +e.target.value])}><option value="0">這桌 ${n} 人</option><option value="-1">全部款式</option>${Array.from({ length: MAX - 1 }, (_, i) => html`<option value=${i + 2}>預計 ${i + 2} 人</option>`)}</select>
    <select aria-label="時間" value=${minutes} onChange=${e => change([+e.target.value, mood, seats])}><option value="0">不限時間</option>${[1,2,3,5,10].map(m => html`<option value=${m}>${m} 分內</option>`)}</select>
    <select aria-label="氣氛" value=${mood} onChange=${e => change([minutes, e.target.value, seats])}><option value="">所有氣氛</option>${CATS.map(q => html`<option value=${q.id}>${q.n}</option>`)}</select>
  </div>`;
}
const invite = code => share(`來呼乾啦，桌號 ${code}`, out(code));
function Lobby({ c }) {
  const S = c.S, n = available(c.S).length, w = {}; Object.values(S.wish).forEach(k => w[k] = (w[k] || 0) + 1); const why = k => whyNot(c, k, n);
  const room = c.sess.mode === "room", H = c.P(S.host), sug = Object.keys(w).filter(k => GAMES[k] && !why(k)).sort((a, b) => w[b] - w[a]).slice(0, 4);
  const scroll = useRef(), [choice, setChoice] = useState(c.sess.menuChoice || {}), [recent] = useState(recentGames);
  const { filters = [0, "", 0], query = "", expand = false } = choice;
  const preview = room && n === 1 && !choice.filters;
  const active = preview ? [0, "", -1] : filters;
  const keys = shortlist(c, ...active, query), ready = keys.filter(k => !why(k));
  const filtered = !!(filters.some(Boolean) || query), last = recent.filter(k => ready.includes(k)).slice(0, 3);
  const change = patch => {
    c.sess.menuChoice = patch ? { ...choice, ...patch } : {};
    setChoice(c.sess.menuChoice); scroll.current.scrollTop = 0;
  };
  const pick = k => {
    sfx("card");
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
  const tip = preview ? "等人時可以先看玩法" : ready.length < keys.length ? `現在能玩 ${ready.length} 款` : "符合目前人數";
  const role = room && H && html`<div class=${"hst" + (c.boss ? " me" : "")}><img src=${pic(H.av)} alt=""/><p><b>${c.boss ? "你是房主" : `房主是${c.raw(S.host)}`}</b><span>${c.boss ? say(["選一款給大家看","這次想玩哪道？","挑個拿手的吧","換個口味試試"]) : say(["你可以先看玩法，再建議給房主","想玩哪款？點進去推薦","看完玩法，可以推薦給房主"])}</span></p>${c.boss && n > 1 && html`<button class="lk" onClick=${() => { sfx("tap"); sheet("hostto"); }}>交接房主</button>`}</div>${self?.nm && self.name !== self.nm && html`<p class="nightLine">有人同名，你是「${self.name}」。換手機？局間請房主合併紀錄。</p>`}
  ${returning && html`<button class="b pap sm mt" onClick=${() => sheet("sameq", returning)}>確認${returning[0].name}是否換手機</button>`}
  ${!c.boss && GAMES[wish] && html`<button class="b pap sm mt" onClick=${() => suggest(c, wish)}>收回建議「${GAMES[wish].n}」</button>`}
  ${c.boss && sug.length > 0 && html`<div class="sug"><small>朋友推薦</small>${sug.map(k => html`<button key=${k} onClick=${() => { sfx("card"); c.act("lob", k); }}>${GAMES[k].n}<b>${w[k]} 人</b></button>`)}</div>`}`;
  return html`<${Bar} c=${c} t="今晚玩什麼"/><div class="gap" data-stage></div><section class="lob"><${LawBar} c=${c}/>${c.sess.mode === "room" && html`<div class="inv"><div class="cd"><small>桌號 · 已入座 ${n} 人</small><strong>${S.code}</strong></div><${Ic} n="qr" l="顯示掃碼" on=${() => sheet("qr")}/><button class=${n > 1 ? "b pap sm" : "b sm"} style="width:auto;flex:0 0 auto" onClick=${() => { sfx("tap"); invite(S.code); }}>分享連結</button></div>`}
  <div class="scr" ref=${scroll}><${Owe} c=${c}/>${role}<${Regulars} c=${c}/><div class="findBar">
    <div class="findLine"><input type="search" placeholder="搜尋遊戲或玩法" aria-label="搜尋遊戲或玩法" autocomplete="off" enterkeyhint="search" value=${query} onInput=${e => change({ query: e.target.value })} onKeyDown=${e => { if (e.key === "Enter" && !e.isComposing) e.target.blur(); }}/>
    <button aria-expanded=${expand} onClick=${() => change({ expand: !expand })}>${expand ? "收起" : "篩選"}</button>
    ${filtered && html`<button onClick=${() => change(null)}>重設</button>`}</div>
    ${expand && html`<${Filters} n=${n} filters=${active} change=${filters => change({ filters })}/>`}
  </div>
  ${c.boss && n > 1 && ready.length > 0 && !query && html`<button class="b rnd" onClick=${() => drawDish(c, mix ? fresh : ready)}>幫我挑一款<small>${mix ? say(["這桌沒玩過的","換個類型嚐鮮","挑一道新菜","這桌還沒點過","換一道試試"]) : tried && !now ? say(["再來一道","換個口味","再點一盤"]) : now === 3 ? say([course[3],"坐著聊兩句","慢慢來","輕鬆玩一輪"]) : now === 4 ? say([course[4],"收桌前聊聊","最後來道小菜"]) : course[now]}</small></button>`}
  ${!query && !expand && !filtered && html`<div class="quickCat">${CATS.filter(q => keys.some(k => catOf(k) === q.id)).map(q => html`<button key=${q.id} onClick=${() => change({filters:[0,q.id,active[2]]})}>${q.n}</button>`)}</div>`}
  ${!query && last.length > 0 && html`<div class="recentGames"><small>最近玩過</small>${last.map(k => html`<button key=${k} onClick=${() => pick(k)}>${GAMES[k].n}</button>`)}</div>`}
  ${now >= 3 && html`<p class="nightLine">${now === 4 ? say(["最後聊一題？從桌邊選單結帳、存合照。","準備收桌？選單裡能結帳、存合照。","聊完這輪，記得開選單結帳留合照。"]) : say(["先喝水，吃兩口菜。等大家回來再挑。","喝水歇一下，等大家吃完再開。","先喝水，這輪換誰來推薦？","趁熱夾菜，喝水潤個喉嚨。"])}</p>`}
  <div class=${!c.local && self ? "menuNote withDrink" : "menuNote"} role="status">${keys.length ? keys.length + " 款 · " + tip : "沒有符合的遊戲，試試其他關鍵字或人數"}${!c.local && self && !query && html`<button class="drinkChoice" aria-pressed=${!!self.dry} onClick=${() => { const dry = !self.dry; c.act("dry", dry ? 1 : 0); toast(dry ? "已換成飲料，一樣能玩" : "已取消不喝酒設定"); }}>${self.dry ? "已選飲料" : "我不喝酒"}</button>`}</div>
  ${!keys.length && html`<button class="b pap sm" onClick=${() => change({ filters: [0, "", -1], query: "", expand: false })}>查看全部 ${menuKeys.length} 款</button>`}
  <details class="sets" hidden=${!!query || !c.boss && !S.tame && !S.slow}><summary>${c.boss ? "合菜、團隊賽與作答設定" : "本桌設定"}</summary>${c.boss && html`<button class="cupb" disabled=${!c.boss || n < 2} onClick=${() => { sfx("ok"); c.act("cup", ["new"]); }}><b>團隊對抗賽</b><span>${n < 2 ? "要兩個人以上。" : c.boss ? n >= 6 ? "兩隊或三隊，取個隊名搶冠軍。" : "分兩隊、自己取隊名，用單挑和團體戰搶積分。" : "分兩隊搶積分，房主可以開賽。"}</span></button>`}${c.boss && html`<div class="sec"><h2>合菜</h2><p>${c.boss ? "幫你排好順序，一路玩到收據" : "房主可以一次點一套"}</p></div><div class="plans">${PLANS.map((p, i) => html`<button class="plan" disabled=${!c.boss || n < p.min} onClick=${() => { sfx("ok"); c.act("plan", i); }}><b>${p.n}</b><span>${pace(S,c.sess.now()) >= 3 ? pace(S,c.sess.now()) === 4 ? "最多兩道輕鬆的，吃完結帳。" : "今晚慢慢玩，只上猜心和聊天的菜。" : p.d}${n < p.min ? `要 ${p.min} 個人。` : ""}</span></button>`)}</div>`}
  ${(c.boss || S.tame || S.slow) && html`<div class="tog">${[["tame", "同事長輩在", "不抽感情、薪水、主管的題目"], ["slow", "慢慢來", "部分作答倒數延長一半"]].map(([k, t, d]) => html`<button key=${k} aria-pressed=${!!S[k]} disabled=${!c.boss} onClick=${() => { sfx("tap"); c.act(k, S[k] ? 0 : 1); }}><i></i><b>${t}</b><small>${d}</small></button>`)}</div>`}
  </details>${CATS.filter(q => keys.some(k => catOf(k) === q.id)).map(q => html`<div class="sec" id=${"cat-" + q.id}><h2>${q.n}</h2><p>${q.d}</p></div><div class="wall">${keys.filter(k => catOf(k) === q.id).map(k => { const d = GAMES[k], no = why(k); return html`<button key=${k} class=${`dish f-${q.id}${no ? " no" : ""}${S.wish[c.me] === k && !c.boss ? " want" : ""}`} style=${`--r:${dishW[k]}deg`} aria-label=${`${d.n}，${d.d}`} onClick=${() => pick(k)}><${Mark} k=${k}/><b class=${[...d.n].length > 4 ? "l" : ""}>${d.n}</b><small>${no ? d.min > n ? d.min + " 人起" : "限其他模式" : d.mins + " 分鐘"}</small>${w[k] && html`<i>${w[k]}人</i>`}</button>`; })}</div>`)}</div></section>`;
}
// 分隊。點隊伍自己加入；房主點名字可以幫別人換隊
const lone = (c, k) => teamMode(c.S, k) === "pick" && available(c.S).length >= teamMin(k) && sides(c.S).some(l => l.length < sideMin(k));
function Teams({ c, k }) {
  const m = teamMode(c.S, k); if (!m) return null; if (available(c.S).length < teamMin(k)) return html`<p class="c mt">${teamMin(k) > 3 ? "四" : "三"}個人以上才會分隊，現在先${GAMES[k].o[0]}。</p>`;
  if (m === "rand") return html`<p class="c mt">開打時隨機分成藍隊和紅隊，每局重新打散。輸的整隊喝。</p>`;
  return html`<${Cols} c=${c}/><p class="c mt">${lone(c, k) ? sideMin(k) > 1 ? "這款每隊至少要兩個人。" : "兩隊都要有人才能開始。" : "沒選隊就補到人少的那隊。"}</p>`;
}
// 分隊名單。房主點別人可以換隊，自己點「加入」
function Cols({ c, name }) {
  const L = sides(c.S), my = L.findIndex(l => l.includes(c.me));
  return html`<div class=${L.length === 3 ? "tms mt gt3 trioTeams" : "tms mt"}>${L.map((l, s) => html`<div class=${"t" + s}>${name && (c.boss || my === s) ? html`<button class="tn" onClick=${() => { sfx("tap"); sheet("tn", { s }); }} aria-label=${`改${teamName(c.S, s)}的隊名`}><b>${teamName(c.S, s)}</b><em>改隊名</em></button>` : html`<b>${teamName(c.S, s)} · ${l.length} 人</b>`}${my !== s && !c.local && !c.sess.screen && html`<button class="go" onClick=${() => { sfx("ok"); c.act("side", s); }}>加入${teamName(c.S, s)}</button>`}${l.map(i => c.boss && (i !== c.me || c.local) ? html`<button key=${i} aria-label=${`把${c.raw(i)}換到${teamName(c.S, (s + 1) % L.length)}`} onClick=${() => { sfx("tap"); c.act("side", [i, (s + 1) % L.length]); }}><img src=${pic(c.P(i).av)} alt=""/><span>${c.nm(i)}</span><em>換隊</em></button>` : html`<div key=${i} class=${i === c.me ? "me" : ""}><img src=${pic(c.P(i).av)} alt=""/><span>${c.nm(i)}</span></div>`)}</div>`)}</div>`;
}
// ═════ 團隊對抗賽 ═════
function TeamName({ c, s }) { const [n, set] = useState(c.S.cup.name[s]), v = clean(n, 8), dup = c.S.cup.name.some((t, i) => i !== s && t === v), ok = () => { if (!v || dup) return; sfx("ok"); c.act("cup", ["name", [s, v]]); sheet(); }; return html`<label class="lab" for="tn">八個字以內，越囂張越好</label><input id="tn" class="in" maxlength="8" value=${n} autocomplete="off" onInput=${e => set(e.target.value)} onKeyDown=${e => e.key === "Enter" && !e.isComposing && ok()}/>${threeCup(c.S) && html`<button class="lk" onClick=${() => {
    const names = ["三杯雞", "九層塔", "炒水蓮", "金沙蝦", "蒜泥白肉", "鳳梨蝦球", "鹽酥龍珠", "塔香蛤蜊"].filter(t => t !== v && !c.S.cup.name.includes(t));
    set(names[Math.floor(Math.random() * names.length)]); sfx("dice");
  }}>隨機取名</button>`}<button class="b mt" disabled=${!v || dup} onClick=${ok}>${dup ? "跟對手同名了" : "就叫這個"}</button>`; }
function Cup({ c }) {
  const C = c.S.cup, L = sides(c.S), my = L.findIndex(l => l.includes(c.me)), op = (o, v) => c.act("cup", [o, v]), trio = threeCup(c.S), enough = available(c.S).length >= 6, ok = L.every(l => l.length) && (!trio || enough), d = GAMES[C.k], duel = C.mode === "duel", last = C.log[C.log.length - 1];
  useEffect(() => { if (C.ph === "over") { sfx("win"); if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; const h = setTimeout(() => stage.cheer(), 300); return () => clearTimeout(h); } }, [C.ph]);
  const host = html`<div class="wait mt"><i><u/></i>等${c.raw(c.S.host)}${C.ph === "set" ? "開賽" : C.ph === "over" ? "決定是否再比" : "按開打"}</div>`;
  const point = duel ? 1 : 2, near = C.pt.map(x => x + point >= C.to);
  const pressure = near.every(Boolean) ? "決勝戰，誰贏誰封王" : near.some(Boolean) ? `${C.name.filter((_, i) => near[i]).join("、")}贏這戰就封王` : "";
  const rank = C.pt.map((_, i) => i).sort((a, b) => C.pt[b] - C.pt[a]);
  const gap = C.pt[rank[0]] - C.pt[rank[1]];
  const podium = trio && C.ph === "over";
  const place = s => C.pt[rank[1]] === C.pt[rank[2]] && s !== rank[0] ? "並列亞軍" : ["冠軍", "亞軍", "季軍"][rank.indexOf(s)];
  const score = html`<div class=${"sb cupBoard" + (trio ? " trioBoard" : "")}>${(podium ? rank : L.map((_, i) => i)).map(s => html`<div class=${"t" + s + (C.ph === "over" && C.win === s ? " win" : "")}>${podium && html`<em>${place(s)}</em>`}<b>${C.name[s]}</b><strong key=${C.pt[s]}>${C.pt[s]}</strong>${!trio && C.ph === "pick" && C.pt[s] > C.pt[1 - s] && html`<small>領先 ${gap} 分</small>`}<i><u style=${`width:${Math.min(100, C.pt[s] / C.to * 100)}%`}/></i></div>`)}</div>`;
  if (C.ph === "set") return html`<${Bar} c=${c} t="團隊對抗賽"/><div class="gap" data-stage></div><div class="pan cupSet">
    <div class="cupBody">${c.boss && (trio || enough) && !C.log.length && html`<div class="seg cupTeams" aria-label="隊伍數" role="group">
      ${[2,3].map(n => html`<button disabled=${n === 3 && !enough} aria-pressed=${C.pt.length === n} onClick=${() => op("teams", n)}>${n === 2 ? "兩隊" : enough ? "三隊" : "三隊需六人"}</button>`)}
    </div>`}<p class="c">${trio ? "全員比隊平均，獨贏拿兩分，墊底隊喝一口。" : "團體戰贏兩分，單挑贏一分，平手沒分。總分先達標就贏，輸隊另喝兩口，已滿八口改一口。點隊名改名。"}</p><${Cols} c=${c} name=${1}/>${c.boss ? html`<button class="b pap sm mt" onClick=${() => { sfx("dice"); op("shuf"); }}>隨機打散</button><div class="seg mt" role="group" aria-label="先拿幾分獲勝">${CUP.to.map(n => html`<button aria-pressed=${C.to === n} disabled=${trio && C.pt.some(v => v >= n)} onClick=${() => { sfx("tick"); op("to", n); }}>先拿 ${n} 分</button>`)}</div>` : html`<p class="c mt">先拿 ${C.to} 分的隊伍獲勝。</p>`}</div>
    ${c.boss ? html`<button class="b mt" disabled=${!ok} onClick=${() => { sfx("ok"); op("ready"); }}>${ok ? `開賽　${L.map(l => l.length).join(" 對 ")} · 搶 ${C.to} 分` : trio ? enough ? "每隊都要有人" : "三隊至少六人" : "兩隊都要有人"}</button>` : host}</div>`;
  if (C.ph === "over") {
    const top = Math.max(0, ...Object.values(C.mvp));
    const stars = Object.keys(C.mvp).filter(id => C.mvp[id] === top).map(c.raw);
    const sip = c.S.sip;
    return html`<${Bar} c=${c} t="頒獎"/><div class="gap" data-stage></div>
      <div class="pan c cupPrize">
        <p>共 ${C.log.length} 戰 · 勝出 ${gap} 分</p>
        <h2><span>冠軍</span>${C.name[C.win]}</h2>
        ${score}
        ${top > 0 && html`<p class="cupRank"><b>單挑王</b> ${stars.join("、")} · ${top} 勝</p>`}
        ${trio && sip?.why === "對抗賽季軍" && html`<p class="mt">季軍${C.name[rank[2]]}每人再喝一口${sip.who.some(i => c.P(i)?.dry) ? "，不喝酒的喝飲料" : ""}</p>`}
        ${!trio && sip && html`<p class="mt">${C.name[1 - C.win]}${sip.ns ? "每人兩口，已滿八口減為一口" : "每人" + SIPS(sip.n)}${sip.who.some(i => c.P(i)?.dry) ? "，不喝酒的喝飲料" : ""}</p>`}
        ${c.boss ? html`<button class="b mt" onClick=${() => { sfx("ok"); op(trio && !ok ? "new" : "again"); }}>${trio && !ok ? "人數變了，重新分隊" : "原班人馬再比一場"}</button>
          <div class="row">${(!trio || ok) && html`<button class="lk" onClick=${() => { sfx("tap"); op("new"); }}>重新分隊</button>`}<button class="lk" onClick=${() => { sfx("back"); op("quit"); }}>回菜單</button></div>` : host}
        <details class="cupHistory"><summary>逐戰戰績 · ${C.log.length} 戰</summary>
          <ol>${C.log.map(x => html`<li><b>${GAMES[x.k]?.n || "收起來的遊戲"}</b> · ${x.p ? C.name[x.w] + " +" + x.p : "平手"}${x.who && html`<p>${x.who.join(" 對 ")}</p>`}</li>`)}</ol>
        </details>
      </div>`;
  }
  const fix = trio && !enough ? "回分隊等人" : !ok ? "重新分隊" : !duel && available(c.S).length < 3 ? "改成單挑" : duel && C.pair.some((i, s) => !L[s].includes(i)) ? "重選代表" : !cupPool(c.S).includes(C.k) ? "換可玩的款式" : "";
  const rep = s => { const i = C.pair[s], can = L[s].length > 1 && (c.boss || my === s && i !== c.me); return html`<div class=${"t" + s}><img src=${pic(c.P(i)?.av)} alt=""/><b>${i ? c.nm(i) : "沒有人"}</b>${can && html`<button class="lk" onClick=${() => { sfx("tap"); c.boss ? sheet("rep", { s }) : op("rep", c.me); }}>${c.boss ? "換人" : "我上場"}</button>`}</div>`; };
  return html`<${Bar} c=${c} t=${`第 ${C.log.length + 1} 戰`}/>${score}<p class="goal cupLead" role="status">
    <b>${pressure || (last ? last.p ? `上戰${C.name[last.w]} +${last.p}` : "上戰平手，繼續搶分" : trio ? "三隊搶分，獨勝拿兩分" : "團體戰、單挑輪流打")}</b> · 搶 ${C.to} 分
  </p><div class="gap" data-stage></div><div class="pan cupPick" key=${C.log.length}><div class="cupBody">${trio ? html`<p class="c">${C.k === "gun" ? "比隊分，同分比放倒數" : "全員比隊平均"}，獨贏拿兩分，墊底隊喝一口。</p>` : c.boss ? html`<div class="seg">${[["team", "團體戰　兩分"], ["duel", "單挑　一分"]].map(([m, t]) => html`<button aria-pressed=${C.mode === m} disabled=${m === "team" && available(c.S).length < 3} onClick=${() => { sfx("tick"); op("mode", m); }}>${t}</button>`)}</div>` : html`<p class="c">${duel ? "單挑，贏的隊拿一分" : "團體戰，贏的隊拿兩分"}</p>`}${fix && html`<p role="status" class="c mt">${ok ? "人數變了，請房主" + fix : trio && !enough ? "三隊需六人，等朋友回來再開打" : "有一隊沒人，請房主重新分隊或等朋友入座"}。</p>`}<h2 class="c mt" key=${C.k}>${d.n}</h2>${duel && html`<div class="rep mt">${rep(0)}<strong>對</strong>${rep(1)}</div>`}<div class="mt"><${Clip} k=${C.k}/></div>${c.local && d.lc && html`<p class="tip dk">${d.lc}</p>`}<${Rules} c=${c} k=${C.k}/>${C.k === "tray" && html`<${TiltButton} c=${c}/>`}</div>${c.boss ? html`<div class="go"><button class="b" onClick=${() => { sfx("ok"); op(ok ? "go" : "set"); }}>${fix || "開打"}</button><button class="b pap" onClick=${() => { sfx("card"); op("lot"); }}>隨機換款</button><button class="b pap" onClick=${() => { sfx("tap"); sheet("cupk"); }}>自己挑</button></div>` : host}</div>`;
}
function TiltButton({ c }) {
  const [busy, set] = useState(false);
  if (c.sess.screen || !needsTilt()) return null;
  return html`<button class="b pap mt" disabled=${busy} onClick=${async () => {
    set(true); const ok = await askTilt(); set(false);
    toast(ok ? "感應開好了" : "用手指拖就能玩");
  }}>打開平衡感應</button>`;
}
function Rules({ c, k }) {
  const d = GAMES[k];
  const steps = c.local && d.localHow || d.how;
  const trio = threeCup(c.S);
  const list = (rows, lead) => {
    if (trio) {
      rows = rows.filter(h => !h.includes("喝") && !h.includes("金牌"));
      if (lead) rows.push("只有一隊墊底時，該隊每人喝一口。");
    }
    return rows.length > 0 && html`<ol class=${lead ? "how ruleLead" : "how"}>${rows.map(h => html`<li>${h}</li>`)}</ol>`;
  };
  const toggle = e => {
    if (!e.currentTarget.isConnected) return;
    App.openRules = e.currentTarget.open ? k : null;
  };
  return html`${list(steps.slice(0, d.lead), true)}
    <details key=${k} class="ruleMore" open=${App.openRules === k} onToggle=${toggle}>
    <summary>看其他規則</summary>
    ${list(steps.slice(d.lead, d.basic))}
    ${d.linked > d.basic && steps.length > d.basic && html`<h3 class="ruleHead">加碼怎麼拿</h3>
      ${c.sess.mode === "room" && html`<p>全桌手機都支援才有加碼。</p>`}
      ${list(steps.slice(d.basic, d.linked))}`}
    ${d.score && !c.local && html`<h3 class="ruleHead">連線怎麼玩</h3>${list(steps.slice(d.linked))}`}
    ${c.S.slow && !d.live && !d.score && !["brow", "react", "timer", "bomb"].includes(k) && html`<p class="ruleNote">這桌選了「慢慢來」，作答秒數看倒數。</p>`}
    ${!c.local && NAP[k] && html`<p class="ruleNote">倒數時看到「不選就喝」，沒送出也算一口。</p>`}
    ${trio && html`<p class="ruleNote">並列第一不加分，並列墊底不喝。缺隊這戰不算。季軍每人再喝一口，二、三名同分就不喝這口。可換飲料。</p>`}
    ${!trio && k !== "deep" && html`<p class="ruleNote">沒寫口數就一口，可換飲料。${!d.score && !d.live && html`已滿八口${c.S.cup ? "" : "或連兩局被點名"}，多口只算一口。`}</p>`}
    </details>`;
}
function Intro({ c }) {
  const k = c.S.lob, d = GAMES[k], N = c.S.plan, n = available(c.S).length;
  const option = c.S.opt[k] || 0, hint = useRef(), previous = useRef({ k, option });
  useEffect(() => {
    if (previous.current.k === k && previous.current.option !== option) {
      hint.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
    previous.current = { k, option };
  }, [k, option]);
  if (d && c.sess.screen) {
    const mode = d.o?.[option];
    return html`<${Bar} c=${c} t=${d.n}/><div class="gap" data-stage></div>
      <div class="pan c broadcastIntro">
        <p>${mode && mode + "　"}約 ${d.mins} 分鐘</p>
        <h2>${d.d}</h2><p>${d.oh?.[option] || d.how[0]}</p>
        ${c.sess.fan && html`<p>你在觀眾席，猜中下一個喝的人就能得分。</p>`}
        <${Dots}>等房主 ${c.raw(c.S.host)} 開始<//>
      </div>`;
  }
  if (k === "water") return html`<${Bar} c=${c} t="中場休息"/><div class="gap" data-stage></div><div class="pan c"><h2>先喝一杯水</h2><p>吃點東西，去一下洗手間。人齊了再繼續。</p>${c.boss ? html`<button class="b blu mt" onClick=${() => { sfx("ok"); c.act("start"); }}>喝完水，繼續玩</button>` : html`<${Dots}>等房主上菜<//>`}</div>`;
  return html`<${Bar} c=${c} t=${d.n}/><div class="gap" data-stage></div><div class="pan ruleIntro" key=${k}><div class="introBody"><${Clip} k=${k}/><p class="dishTime">${App.drawn === k && c.boss && n >= d.min ? `${n} 人能玩，今晚${plays(c, k) ? "玩過" : "還沒玩過"}` : `${d.min} 人起`}　約 ${d.mins} 分鐘</p><p style="font-weight:700">${d.d}</p>${d.wide && html`<p class="rot"><svg viewBox="0 0 24 24"><rect x="3" y="9" width="18" height="10.500" rx="2.200"/><path d="M8 5.500a7 7 0 0 1 7.500-1.200M15.800 1.800v2.700h-2.700"/></svg>${["brawl", "gun", "tag", "seat", "race2"].includes(k) ? "這款打橫玩，開打後畫面會自己轉過去" : "手機橫著拿，看得更遠"}</p>`}${c.local && d.lc && html`<p class="tip dk">${d.lc}</p>`}<${Rules} c=${c} k=${k}/>${k === "tray" && html`<${TiltButton} c=${c}/>`}${d.o && html`<div class="seg mt">${d.o.map((o, i) => html`<button aria-pressed=${(c.S.opt[k] || 0) === i} disabled=${!c.boss} onClick=${() => { sfx("tick"); c.act("opt", i); }}>${o}</button>`)}</div>`}${d.oh?.[option] && html`<p class="oh" ref=${hint}>${d.oh[option]}</p>`}${d.fill && c.S.opt[k] === 3 && n < 4 ? html`<p class="c mt">電腦補到四人，不用喝。${k === "seat" ? "補位後每人一命。" : k === "snake" ? "補位後前十五秒能復活。" : ""}</p>` : ""}<${Teams} c=${c} k=${k}/>${n < d.min ? html`<p class="tip dk mt">還差 ${d.min - n} 個人才能開始。${c.boss && c.sess.mode === "room" && html`<button class="lk" onClick=${() => sheet("qr")}>邀朋友入座</button>`}</p>` : ""}</div><div class="foot go">${c.boss ? html`<button class="b" disabled=${n < d.min || lone(c, k)} onClick=${() => { sfx("ok"); c.act("start"); }}>${n < d.min ? `還差 ${d.min - n} 人` : lone(c, k) ? "請先分隊" : N ? `上菜，${N.p[N.i][1]} 回合` : "開始"}</button>${!N && menuKeys.some(x => x !== k && !whyNot(c, x, n)) && html`<button class="b pap" onClick=${() => { drawDish(c, menuKeys); }}>隨機換款</button>`}` : html`<${Dots}>${teamMode(c.S, k) === "pick" && n >= teamMin(k) ? "可先換隊，" : ""}等${c.raw(c.S.host)}按開始<//>`}</div></div>`;
}
const handTask = {
  sheep: { play: "選肉蓋菜或掀蓋" }, liar: { bid: "看骰子再喊點" },
  spy: { word: "記住自己的詞", vote: "投給你懷疑的人" }, stroke: { word: "記住題目" },
  far: { guess: "猜一個數字", bet: "押最接近的答案" }, wave: { clue: "給大家線索", guess: "猜線索的位置" },
  quip: { write: "寫下你的答案" }, fib: { write: "掰一個可信的答案", vote: "選出真答案" },
  letter: { write: "寫一封匿名信", read: "猜這封信的作者", pair: "配對最後兩封信" },
  gossip: { pick: "偷偷選人" }, soup: { read: "記住湯底" }, likely: { pick: "偷偷投票" },
  shrimp: { bet: "押一隻蝦", hand: "決定要不要動手腳" }, minor: { pick: "選一邊" },
  know: { pick: "選答案" }, never: { pick: "選自己的答案" }
};
function handKey(c) {
  const { g, S, me } = c;
  if (c.local && g && handTask[S.game]?.[g.ph]) return [S.game, g.r, g.ph, me, S.game === "letter" ? g.i : ""].join("/");
}
function Pass({ c, ok }) {
  const { g, me } = c, name = c.raw(me), task = handTask[c.S.game], ids = g.need || [];
  const step = ids.includes(me) && ids.length > 1 ? ids.filter(i => i in g.v).length + 1 : 0;
  return html`<div class="gap" data-stage></div><div class="pan c handOver">
    <p>手機交給</p><img src=${pic(c.P(me)?.av)} alt=""/><h2>${name}</h2>
    <p>${step > 0 && step <= ids.length ? `${step} / ${ids.length}　` : ""}${task[g.ph]}</p>
    <p>螢幕朝自己，其他人先移開視線</p>
    <button class="b mt" onClick=${() => { sfx("card"); ok(); }}>我是${name}，打開</button>
  </div>`;
}
// 對戰和比分數的遊戲，結束時先停在場上兩秒，看清楚最後發生什麼事，再換結算頁
const HOLD = 2200, holds = k => GAMES[k]?.f === "arcade" && k !== "react";
const FINISH = { brawl: "時間到，數瓶蓋", gun: "分出勝負", tank: "分出勝負", sumo: "時間到，算分數", splash: "分出勝負", floor: "分出勝負", dodge: "分出勝負", race2: "看看誰先到", tag: "分出勝負", seat: "分出勝負", snake: "分出勝負", tug: "分出勝負", shout: "廚房打烊" };
// 只在公開階段配音，隱藏動作不依答案選音色
const reveal = { fib: "seal", spy: "card", stroke: "seal", draw: "settle", cipher: "seal", chain: "card", letter: "card", know: "ding", wave: "settle", timer: "settle" };
const resultDelay = { far: 1500, fib: 1650, bowl: 1450, spy: 740, liar: 430, sheep: 950, mine: 660 };
// 只對已公開且需要本人操作的回合提示。
const turns = {
  liar: ["bid"], bowl: ["boot"], gate: ["bet", "give"], spy: ["talk", "guess"],
  draw: ["choose"], mine: ["play", "dare", "give"],
  king: ["play", "give", "mate", "rule", "king"], sheep: ["play", "cup"], wave: ["clue"], deep: ["talk"]
};
function useShow(c, stay) {
  const { S, sess } = c, g = c.g || { ph: "", v: {}, void: true }, k = S.game, end = g.ph === "end"; // 大螢幕在挑遊戲時還沒有這一局
  const flat = document.documentElement.classList.contains("no3d");
  const last = useRef(null);
  useEffect(() => {
    const before = last.current;
    last.current = { k, op: g.op?.length, card: g.c, cup: g.k, turn: g.t, ph: g.ph };
    if (g.void || stay || sess.now() - g.since > (holds(k) ? HOLD + 700 : 850)) return;
    const timers = [], at = (ms, name, pulse) => {
      timers.push(setTimeout(() => {
        if (name) sfx(name);
        if (pulse && !sess.screen) buzz(pulse);
      }, ms));
    };
    if (!sess.screen && !sess.fan && g.t && g.t === c.me && turns[k]?.includes(g.ph) &&
        (before?.k !== k || before.turn !== g.t || before.ph !== g.ph) &&
        !(k === "deep" && g.q?.startsWith("【全場】"))) {
      at(k === "liar" ? 560 : 120, "ding", k === "king" || k === "mine" ? null : "call");
    }
    if (k === "king" && g.ph === "do" && g.to === c.me && !sess.screen && !sess.fan) at(120, "ding", "call");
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
      if (flat) at(0, "whoosh");
      if (flat || stage.calm) at(3900, "ding", "call");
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
  useListHint(c.S.game, c.g.ph);
  useLayoutEffect(() => {
    if (c.g.ph !== "end") return;
    const root = document.getElementById("app"), live = document.getElementById("roundNotice");
    const result = root.querySelector(".pan .c[role=status]") || root.querySelector(".pan h2");
    if (result && live && !live.textContent) live.textContent = result.innerText;
    return () => { if (live) live.textContent = ""; };
  }, [c.g.ph, c.g.r, innerWidth >= 640 && innerHeight <= 500]);
  const g = c.g, k = c.S.game, V = VIEW[k], key = handKey(c); if (key && App.ack !== key) { stage.hide = 1; return html`<${Bar} c=${c} t=${GAMES[k].n}/><${Pass} key=${key} c=${c} ok=${() => { App.ack = key; upd(); }}/>`; }
  const watch = c.S.bench?.includes(c.me);
  const view = watch ? { ...c, sess: Object.assign(Object.create(c.sess), { screen: true }) } : c;
  const slim = GAMES[k].cv ? g.ph !== "end" : (GAMES[k].live || GAMES[k].score) && (g.ph === "play" || g.ph === "count"); return html`<${Bar} c=${c} t=${k === "timer" && g.ph === "play" ? "默數挑戰" : GAMES[k].n} slim=${slim}/>${watch && html`<p class="tip c">這局先觀戰，下一局一起玩</p>`}<${V} key=${k} ...${view}/>`;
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
  const total = d.games?.reduce((n,g) => n + g[1], 0);
  const ps = d.players, notes = d.aw || [], feature = a => ["今晚最經典","今晚宿敵"].includes(a[0]);
  const stars = notes.filter(feature), awards = notes.filter(a => !feature(a));
  const group = ps.length && ps.length <= 12 && stage.ok && shot.ready() ? shot.group(ps.map(p => p.av)) : "";
  const save = async e => {
    const el = e.currentTarget, { keep } = await import("./keep.js");
    if (!el.isConnected) return;
    keep({t:"今晚這桌", bill:d, group, pic, stars, awards}, el);
  };
  return html`<article class="rc" tabindex="0" aria-label="今晚的收據">
    <header class="billHead"><h2>呼乾啦</h2><b>累計 ${ps.length} 人${total ? ` · ${total} 局` : ""}</b>${!screen && ps.length > 0 && html`<button class="saveBill" onClick=${save}>存合照與收據</button>`}</header>
    ${ps.length > 0 && html`<figure class="souvenir">${group ? html`<img class="gp" src=${group} alt="今晚的合照"/>` : html`<div class=${ps.length === 10 ? "lineup tenSeats" : "lineup"}>${ps.map(p => html`<span><img src=${pic(p.av)} alt=""/><b>${p.name}</b></span>`)}</div>`}<figcaption>這桌，下次還要坐一起</figcaption></figure>`}
    <p class="c">${fmt(d.at)}${d.code ? "　桌號 " + d.code : ""}</p>
    ${stars.map(([t,n,x]) => html`<section class="billStory"><small>${t}</small><b>${n}</b><p>${x}</p></section>`)}
    ${awards.length > 0 && html`<hr/>${awards.map(([t,n,x]) => html`<div class="billAward"><b>${n}</b><strong>${t}</strong><small>${x}</small></div>`)}`}
    ${d.games?.length > 0 && html`<hr/>${d.games.map(([n,x]) => html`<div class="ln"><span>${n}</span><span>${x} 局</span></div>`)}`}
    <hr/>${ps.filter(p => p.rounds || p.sips || p.wins).map(p => html`<div class="ln tallyRow"><b class="wh"><img src=${pic(p.av)} alt=""/>${p.name}</b><span>贏 ${p.wins}　${p.dry ? "飲料" : "記"} ${drank(p)} 口${p.owe > 0 ? "，欠 " + p.owe + " 口" : ""}</span></div>`)}
    ${d.cups?.length > 0 && html`<hr/>${d.cups.map(x => html`<div class="ln"><b>${x.name.join(" 對 ")}</b><span>${x.pt.join(" 比 ")}</span></div>`)}`}
    ${d.q && html`<hr/><p class="c">打烊前，一人留一句</p><p class="tq">${d.q}</p>`}
    <hr/><p class="c">回家前多喝水。喝酒不開車。</p></article>${foot}`;
}
function Bill({ c }) { const S = c.S, R = S.rcp, d = { at: R.at, code: S.code, aw: R.aw, cups: R.cups, q: R.q, players: S.players.filter(p => p.rounds || p.on), games: Object.entries(S.cnt).filter(([k]) => has(k)).map(([k, x]) => [GAMES[k].n, x]) }; useEffect(() => { remember(c,d); sfx("card"); if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; const h = setTimeout(() => stage.cheer(), 700); return () => clearTimeout(h); }, []);
  return html`<${Bar} c=${c} t="今晚的收據"/><${Receipt} screen=${c.sess.screen} d=${d} foot=${html`<div class="home" style="padding-top:4px"><div class="row">${c.sess.mode === "room" && html`<button class="b pap" onClick=${() => share("我們今晚的收據", out("r/" + R.id))}>分享收據</button>`}${c.boss ? html`<button class="b" onClick=${() => { sfx("ok"); sheet("fresh"); }}>同桌重開</button>` : html`<button class="b drk" onClick=${() => stand()}>離席</button>`}</div></div>`}/>`; }
const Night = () => { const d = App.night; return html`<div class="bar"><${Ic} n="back" l="回首頁" on=${() => { App.page = "home"; App.night = null; history.replaceState(null, "", location.pathname + location.search); upd(); }}/><h1>那一晚的收據</h1></div>${d === "none" ? html`<div class="gap" data-stage></div><div class="pan c"><h2>找不到這張收據</h2><p>連結可能少複製了幾個字。</p></div>` : !d ? html`<div class="gap" data-stage></div><div class="wait" style="color:var(--cream);padding-bottom:40px"><i><u/></i>翻箱倒櫃中</div>` : html`<${Receipt} d=${d} foot=${html`<div class="home"><button class="b" onClick=${() => { App.page = "home"; App.night = null; history.replaceState(null, "", location.pathname + location.search); upd(); }}>回首頁開桌</button></div>`}/>`}`; };

// ═════ 抽屜 ═════
const Sheet = ({ t, children, lock: L }) => html`<div class="veil" onClick=${() => !L && sheet()}/><div class=${App.sheet?.n === "how" ? "sheet ruleSheet" : "sheet"} key=${App.sheet?.n} role="dialog" aria-modal="true" tabindex="-1" aria-label=${t}>${App.toast && html`<div class="toast" role="status">${App.toast}</div>`}<div class="hd"><h2>${t}</h2><${Ic} n="close" l="關閉" on=${() => sheet()}/></div>${children}</div>`;
// 捏人：上面是會動的本人，下面一次改一樣
const TABS = [...PARTS.map((p, i) => ({ ...p, i: i + 2 })), { k: "drink", n: "喝什麼" }];
const Thumb = ({ av, k }) => { const [u, set] = useState(""), sig = av.join(); useEffect(() => { let on = 1; const q = Thumb.q = (Thumb.q || Promise.resolve()).then(() => on && new Promise(ok => requestAnimationFrame(() => { on && set(k === "wear" ? shot.body(av, 160) : shot(av, 144)); ok(); }))); void q; return () => { on = 0; }; }, [sig]); return html`<img src=${u || "data:,"} style=${u ? "" : "visibility:hidden"} alt=""/>`; };
function MeForm({ then, label }) {
  const [n, setN] = useState(me.name), [av, setA] = useState(() => lookOf(me.av)), [tab, setT] = useState(0), cv = useRef(), cur = useRef(av), box = useRef(), live = shot.ready(); cur.current = av; useEffect(() => live ? shot.show(cv.current, () => cur.current) : undefined, [live]); useEffect(() => { box.current?.scrollTo?.(0, 0); }, [tab]);
  const ok = () => { const v = clean(n, 8); if (!v) return toast("取個名字，朋友才認得你"); me.name = v; me.av = av; saveMe(); seatSig = scene === "home" ? "" : seatSig; sfx("join"); sheet(); then?.(); }, t = TABS[tab], put = (i, v, s = "tap") => { sfx(s); setA(av.map((x, j) => j === i ? v : x)); }, on = (i, v) => av.map((x, j) => j === i ? v : x);
  return html`<div class="fig"><div class="figv">${live ? html`<canvas ref=${cv} aria-label="你現在的樣子，左右拖可以轉"></canvas>` : html`<img src=${shot(av)} alt="你現在的樣子"/>`}<button class="b pap sm dice" onClick=${() => { sfx("dice"); setA(randLook()); }}>隨機換一個</button></div><div class="figo"><label class="lab" for="nm">桌上的人怎麼叫你</label><input id="nm" class="in" maxlength="8" value=${n} placeholder="暱稱，最多八個字" autocomplete="off" onInput=${e => setN(e.target.value)} onKeyDown=${e => e.key === "Enter" && !e.isComposing && ok()}/><div class="figt" role="tablist">${TABS.map((p, i) => html`<button role="tab" aria-selected=${tab === i} onClick=${() => { sfx("tap"); setT(i); }}>${p.n}</button>`)}</div><div class="figg" ref=${box}>${t.k === "drink" ? html`<div class="vs">${VESSELS.map((_, i) => html`<button aria-label=${VN[i]} aria-pressed=${av[0] === i} onClick=${() => put(0, i, "clink")}>${live ? html`<img src=${shot.cup([i, av[1]])} alt=""/>` : VN[i]}</button>`)}</div><div class="seg mt" style="flex-wrap:wrap">${DRINKS.map((_, i) => html`<button style="flex:1 0 22%" aria-pressed=${av[1] === i} onClick=${() => put(1, i, "pour")}>${DN[i]}</button>`)}</div>` : t.c ? html`<div class="sw">${t.o.map((o, i) => html`<button key=${t.k + i} aria-pressed=${av[t.i] === i} onClick=${() => put(t.i, i)}><i style=${`background:${t.c[i]}`}/><span>${o}</span></button>`)}</div>` : html`<div class="vs">${t.o.map((o, i) => html`<button key=${t.k + i} aria-label=${o} aria-pressed=${av[t.i] === i} onClick=${() => put(t.i, i)}><${Thumb} av=${t.k === "hair" ? on(t.i, i).map((x, j) => j === 7 ? 0 : x) : on(t.i, i)} k=${t.k}/><span>${o}</span></button>`)}</div>`}</div><div class="figs"><button class="b" onClick=${ok}>${label || "儲存造型"}</button></div></div></div>`;
}
function Names() { const [L, set] = useState(() => store.get("names") || [me.name || "", "", ""]), v = L.map(x => clean(x, 8)).filter(Boolean); return html`<p>輪到誰，畫面就會叫誰接手機。</p><div class="col mt nameFields">${L.map((n, i) => html`<div class="join"><input class="in" maxlength="8" placeholder=${`第 ${i + 1} 個人`} aria-label=${`第 ${i + 1} 個人的名字`} value=${n} onInput=${e => set(L.map((x, j) => j === i ? e.target.value : x))}/>${L.length > 2 && html`<${Ic} n="close" l=${"拿掉第 " + (i + 1) + " 人 " + n} on=${() => set(L.filter((_, j) => j !== i))}/>`}</div>`)}${L.length < MAX && html`<button class="b pap sm mt" onClick=${() => { sfx("tap"); set([...L, ""]); }}>加一個人</button>`}</div><button class="b mt sheetAction" disabled=${v.length < 2 || new Set(v).size < v.length} onClick=${() => { sfx("ok"); localGo(v); }}>${new Set(v).size < v.length ? "同名的人請換個暱稱" : v.length < 2 ? "至少兩個人" : `${v.length} 個人，去選遊戲`}</button>`; }
function Prof() {
  const [d, set] = useState(null); useEffect(() => { if (me.name) api("/me", {}).then(set, () => set("err")); }, []); if (!me.name) return html`<${MeForm}/>`; const B = d?.best || {}, bests = [["react", "搶杯最快", "毫秒"], ["run", "走最遠", "公尺"], ["stack", "疊最高", "層"], ["rush", "手忙腳亂", "分"], ["roach", "打蟑螂", "分"], ["catch", "接毛豆", "分"], ["bang", "敲碗", "分"], ["brawl", "一場打倒", "人"], ["sumo", "一場撞下", "人"]].filter(x => B[x[0]] !== undefined);
  return html`<div class="row" style="align-items:center"><img src=${pic(me.av)} alt="" style="flex:0 0 84px;height:84px"/><div><h3 style="margin:0;font-size:30px">${me.name}</h3><button class="lk" style="color:var(--red);padding:0" onClick=${() => sheet("me", {})}>換名字或長相</button></div></div><p class="mt">暱稱、造型和看過的題目記在這個瀏覽器。換手機或清掉網站資料，這裡就認不出你了。</p>${!d ? html`<${Dots}>翻帳本<//>` : d === "err" ? html`<p class="mt">現在連不上伺服器，紀錄晚點再看。</p>` : html`<div class="stat"><div><strong>${d.nights}</strong><span>晚</span></div><div><strong>${d.wins}</strong><span>贏的局</span></div><div><strong>${d.sips}</strong><span>喝的口</span></div></div>${bests.length > 0 && html`<h3>最佳紀錄</h3><ul class="li">${bests.map(([k, n, u]) => html`<li><span>${n}</span><em>${B[k]} ${u}</em></li>`)}</ul>`}${d.mates.length > 0 && html`<h3>最常同桌</h3><ul class="li">${d.mates.map(m => html`<li><img class="cup" src=${pic(m.av)} alt=""/><span>${m.name}</span><em>${m.n} 晚</em></li>`)}</ul>`}<h3>最近幾晚</h3>${d.log.length ? html`<ul class="li">${d.log.map(n => html`<li><span>${fmt(n.at)}　${n.who.join("、")}</span><button class="lk" style="color:var(--red)" onClick=${() => { sheet(); location.hash = "r/" + n.id; }}>收據</button></li>`)}</ul>` : html`<p>還沒有。玩完按「結帳」，收據就會收在這裡。</p>`}<h3>我的題庫</h3>${d.packs.length ? html`<ul class="li">${d.packs.map(p => html`<li><span>${p.title}</span><em style="letter-spacing:.08em">${p.code}</em><button class="lk" onClick=${() => sheet("delpack", p)}>刪除</button></li>`)}</ul>` : html`<p>寫一份只有你們懂的題目，在桌上輸入代碼就能用。</p>`}<button class="b pap sm mt" onClick=${() => { sfx("tap"); sheet("pack", {}); }}>寫一份題庫</button>`}`;
}
function Pack() { const [k, setK] = useState(0), [t, setT] = useState(""), [x, setX] = useState(""), [done, setD] = useState(null), busy = useRef(0), L = [...new Set(x.split("\n").map(s => clean(s, PK[k][0] === "draw" ? 12 : 60)).filter(Boolean))].slice(0, 100), go = () => { if (busy.current) return; busy.current = 1; api("/pack", { title: t, kind: PK[k][0], items: L }).then(r => { sfx("win"); setD(r.code); }, e => toast(e.code === "limit" ? "最多存 20 份，先刪掉一份" : "沒存成功，再按一次")).finally(() => busy.current = 0); };
  if (done) return html`<p>房主在桌邊選單輸入這個代碼，「${PK[k][1]}」就會先抽你寫的題目。</p><div class="c num mt" style="font-size:62px;letter-spacing:.1em;color:var(--red)">${done}</div><button class="b mt2" onClick=${() => sheet("prof")}>好</button>`;
  return html`<p class="lab mt">哪款遊戲的題目</p><div class="pk">${PK.map((p, i) => html`<button class="o" style="font-size:15px" aria-pressed=${k === i} onClick=${() => { sfx("tick"); setK(i); }}>${p[1]}</button>`)}</div><label class="lab mt2" for="pt">題庫名字</label><input id="pt" class="in" maxlength="16" placeholder="例：大學室友專用" value=${t} onInput=${e => setT(e.target.value)}/><label class="lab mt2" for="px">一行一題，至少三題</label><textarea id="px" class="in" rows="6" placeholder=${PK[k][2]} value=${x} onInput=${e => setX(e.target.value)}/><button class="b mt" disabled=${L.length < 3 || !t.trim()} onClick=${go}>${L.length ? `存 ${L.length} 題` : "存起來"}</button>`; }
function Menu({ c }) {
  const S = c.S, [mu, setM] = useState(isMuted()), [code, setC] = useState(""), d = GAMES[S.game || S.lob];
  return html`<div class="tableTools"><section><div class="col">${c.sess.mode === "room" && !c.sess.screen && !S.rcp && html`<button class="b pap sm" onClick=${() => sheet("qr")}>桌號 ${S.code} · 掃碼或分享連結</button>`}${c.boss && S.game && S.g?.ph !== "end" && html`<button class="b pap" onClick=${() => sheet("stop")}>${S.cup ? "這一戰不算，回比分板" : "不玩這局，回菜單"}</button>`}${c.boss && S.cup && html`<button class="b pap" onClick=${() => sheet("cupq")}>結束對抗賽</button>`}${c.boss && S.plan && html`<button class="b pap" onClick=${() => sheet("skipq", { i: c.S.plan.i })}>跳過這道菜</button>`}${c.boss && !S.rcp && (Object.keys(S.cnt).length > 0 || S.game === "deep" || Object.keys(S.dt || {}).length > 0) && html`<button class="b" onClick=${() => sheet("billq")}>結帳，印收據</button>`}<div class="mnu"><button class="b pap" onClick=${() => { const v = !mu; setMuted(v); setM(v); if (v) Mc.hush(); if (!v) sfx("clink"); }}>${mu ? "打開聲音" : "關掉聲音"}</button>${!mu && html`<button class="b pap" onClick=${() => { setMusic(!hasMusic()); sfx("tap"); upd(); }}>${hasMusic() ? "關掉配樂" : "打開配樂"}</button>`}${!mu && Mc.mine(c.sess) && Mc.canTalk() && html`<button class="b pap" onClick=${() => { Mc.setHost(!Mc.hostOn(c.sess)); Mc.hello(c.sess); upd(); }}>${Mc.hostOn(c.sess) ? "請主持人安靜" : "請主持人唸題目"}</button>`}${c.sess.mode === "room" && html`<button class="b pap" onClick=${() => sheet("cast")}>投到電視</button>`}</div></div><${LawBar} c=${c}/><${Owe} c=${c}/>${!c.local && !c.sess.fan && html`<button class="b pap sm dryb" aria-pressed=${!!c.P(c.me)?.dry} onClick=${() => { const v = !c.P(c.me)?.dry; c.act("dry", v ? 1 : 0); sfx("tap"); toast(v ? "好，輪到你就喝飲料" : "回到喝酒那邊了"); }}>${c.P(c.me)?.dry ? "已選飲料" : "我今晚不喝酒"}<small>${c.P(c.me)?.dry ? "輪到你喝飲料，再點一次取消設定" : "照玩，輪到就喝飲料，大家都看得到"}</small></button>`}${S.game && d && html`<h3>${d.n}怎麼玩</h3>${c.local && d.lc && html`<p class="tip dk">${d.lc}</p>`}<${Rules} c=${c} k=${S.game}/>`}${c.sess.mode === "room" && html`<h3>觀眾席${c.sess.fans.n ? `　${c.sess.fans.n} 人` : ""}</h3><p>不玩的人也能用手機看整局、猜誰會喝。</p><button class="b pap sm" onClick=${() => { sfx("tap"); share("來看我們玩，不用下場", out("fan/" + c.S.code)); }}>傳觀眾席連結</button>`}</section><section><h3>同桌的人</h3>${c.sess.mode === "room" && !c.sess.screen && html`<p>誤關分頁？用原瀏覽器輸入桌號 ${S.code}。</p><p>換手機？先關舊分頁，用原名入座。局間請房主合併紀錄。</p><p>房主斷線？稍候會自動換人。</p>`}${twins(c).map(L => html`<button class="b pap sm" onClick=${() => sheet("sameq", L)}>${L[0].name}換手機了？接回他的紀錄</button>`)}<ul class="li">${S.players.filter(p => p.on).map(p => html`<li><img class="cup" src=${pic(p.av)} alt=""/><span>${p.name}${p.id === S.host && c.sess.mode === "room" ? "（房主）" : ""}${p.dry ? "（喝飲料）" : ""}${p.off ? "（斷線）" : ""}</span><em>${drank(p)} 口${p.owe > 0 ? `，欠 ${p.owe}` : ""}</em>${c.boss && c.sess.mode === "room" && p.id !== c.me && html`<button class="lk" disabled=${!!p.off} onClick=${() => sheet("hostq", p)}>換他當房主</button><button class="lk" onClick=${() => sheet("kick", p)}>請離席</button>`}</li>`)}</ul>${c.boss && c.sess.mode === "room" && html`<h3>自訂題庫</h3>${S.pack ? html`<div class="row" style="align-items:center"><p>正在用「${S.pack.title}」，${S.pack.n} 題</p><button class="b pap sm" style="flex:0 0 96px" onClick=${() => c.act("pack", null)}>不用了</button></div>` : html`<div class="join"><input class="in" maxlength="6" placeholder="六碼代碼" aria-label="題庫代碼" autocapitalize="characters" value=${code} onInput=${e => setC(e.target.value.toUpperCase())}/><button class="b pap" disabled=${code.length !== 6} onClick=${() => { c.act("pack", code); setC(""); }}>使用</button></div>`}`}<button class="b pap sm mt2" onClick=${() => sheet("bye")}>離席</button></section></div>`;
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
  const [query, set] = useState(""), keys = shortlist(c, 0, "", 0, query), wish = c.S.wish[c.me];
  return html`<p>${GAMES[wish] ? `已建議「${GAMES[wish].n}」，再點一次收回。` : "選一款讓房主知道你想玩什麼。"}</p>
    <input class="in mt" type="search" aria-label="搜尋遊戲或玩法" placeholder="搜尋遊戲或玩法" value=${query} onInput=${e => set(e.target.value)}/>
    ${!keys.length && html`<p class="mt">這桌沒有符合的遊戲，換個關鍵字試試。</p>`}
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
    const enter = () => (items()[0] || box).focus({ preventScroll: true });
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
  if (n === "how") { const d = GAMES[p.k], w = c.S.wish[c.me] === p.k, no = p.pick && whyNot(c, p.k); return html`<${Sheet} t=${d.n}><div class="ruleBody">${p.pick && html`<${Clip} k=${p.k}/>`}<p class="dishTime">${d.min} 人起　約 ${d.mins} 分鐘</p><p style="font-weight:700">${d.d}</p>${c.local && d.lc && html`<p class="tip dk">${d.lc}</p>`}<${Rules} c=${c} k=${p.k}/></div>${p.pick ? no ? html`<p class="tip dk">${no}</p>` : c.boss ? html`<button class="b mt sheetAction" onClick=${() => { sfx("ok"); sheet(); c.act("lob", p.k); }}>就玩這款</button>` : html`<button class="b mt sheetAction" onClick=${() => suggest(c, p.k)}>${w ? "收回建議" : "建議給房主"}</button>` : html`<button class="b mt sheetAction" onClick=${() => sheet()}>回到遊戲</button>`}<//>`; }
  if (n === "hostq") return html`<${Ask} t=${`讓${p.name}當房主？`} p="之後挑遊戲、開始和結帳都由他按。想拿回來要請他換你。" y="換他當" on=${() => { c.act("host", p.id); }}/>`;
  if (n === "sameq") return html`<${Ask} t=${`${p[0].name}換手機了？`} p=${`把${p[0].name}今晚的口數和輸贏，接到${p[1].name}這支手機上。只接今晚的紀錄，造型和看過的題目不會轉移。接了就分不開。`} y="是同一個人" on=${() => c.act("same", [p[0].id, p[1].id])}/>`;
  if (n === "cupq") return html`<${Ask} t="結束對抗賽？" p="比分不會保留。想留下比分，請從選單按結帳。" y="結束" on=${() => { c.act("cup", ["quit"]); }}/>`;
  if (n === "tn" && c.S.cup?.name[p.s]) return html`<${Sheet} t="取隊名"><${TeamName} c=${c} s=${p.s}/><//>`;
  if (n === "rep" && c.S.cup) return html`<${Sheet} t=${`${c.S.cup.name[p.s]}派誰上場`}><div class="pk mt">${sides(c.S)[p.s].map(i => html`<button class="o" key=${i} aria-pressed=${c.S.cup.pair[p.s] === i} onClick=${() => { sfx("ok"); c.act("cup", ["rep", i]); sheet(); }}><img class="cup" src=${pic(c.P(i)?.av)} alt=""/>${c.nm(i)}</button>`)}</div><//>`;
  if (n === "cupk" && c.S.cup) return html`<${Sheet} t="這一戰比什麼"><div class="pk w mt">${cupPool(c.S).map(k => html`<button class="o col2" key=${k} aria-pressed=${c.S.cup.k === k} onClick=${() => { sfx("ok"); c.act("cup", ["game", k]); sheet(); }}>${GAMES[k].n}<em>${GAMES[k].d}</em></button>`)}</div><//>`;
  if (n === "law") return html`<${Sheet} t="今晚規矩"><${LawSheet} c=${c} close=${() => sheet()}/><//>`; if (n === "guess") return html`<${Sheet} t="下一個誰會喝"><p>猜中加一分，只有他一個人喝就加兩分。喝之前三秒內才改的，留到下一次算。</p><div class="fgx mt">${c.ids.map(i => html`<button class="o" key=${i} aria-pressed=${c.sess.my?.pick === i} onClick=${() => { sfx("ok"); c.sess.send({ t: "pick", p: i }); sheet(); }}><img src=${pic(c.P(i)?.av)} alt=""/><span>${c.raw(i)}</span></button>`)}</div><${Ranks} F=${c.sess.fans}/><//>`;
  if (n === "hostto") return html`<${Sheet} t="換誰當房主"><p>交出去以後，遊戲和設定就由他決定。</p><div class="sgl mt">${c.S.players.filter(p => p.on && !p.bot && !p.off && p.id !== c.me).map(p => html`<button key=${p.id} class="o" onClick=${() => { sfx("ok"); sheet("hostq", p); }}>${p.name}</button>`)}</div><//>`;
  if (n === "sug" && !c.boss) return html`<${Sheet} t="建議給房主"><${Suggest} c=${c}/><//>`;
  if (n === "emo") return html`<${Sheet} t="喊話"><div class="emo mt">${SAY.map((s, i) => html`<button class="o" onClick=${() => { c.sess.send({ t: "e", e: i }); sheet(); }}>${s}</button>`)}</div><//>`; if (n === "cast") return html`<${Sheet} t="投到電視"><ol class="how"><li>用電視或電腦的瀏覽器打開呼乾啦</li><li>按「當大螢幕」，輸入桌號 ${c.S.code}</li><li>大家看著電視玩，手機當遙控器</li></ol>${c.sess.tv > 0 && html`<p class="c mt"><b>大螢幕已經連上了</b></p>`}<button class="b mt" onClick=${() => { sfx("tap"); share("用電視或電腦打開這個連結，就能轉播這一桌", tvUrl(c.S.code)); }}>傳連結到那台</button><//>`; if (n === "menu") return html`<${Sheet} t="桌邊選單"><${Menu} c=${c}/><//>`;
  if (n === "qr") return html`<${Invitation} c=${c} welcome=${p === "welcome"}/>`;
  if (n === "early" && c.boss && c.g?.ph === "end" && c.g.r === p) return html`<${Ask} t="不等全桌，先開始？" p="還有人沒按準備。確認大家都在桌邊再開。" y="先開始" on=${() => c.act("next", "all")}/>`;
  if (n === "fresh") return html`<${Ask} t="同桌再開一晚？" p="請先存好收據。大家保留座位，口數和戰績重新計算。" y="重新開桌" on=${() => c.act("fresh")}/>`;
  if (n === "bye") return html`<${Ask} t="要離席嗎？" p=${c.sess.fan ? "分數會留著，用同一個連結可以再回來看。" : c.sess.mode === "room" ? leaveNote(c) : c.local ? "離席會清除這支手機上的本桌進度。" : "離席會清除這次練習進度。"} y="離席" on=${() => stand()}/>`; if (n === "skipq") return html`<${Ask} t="跳過這道菜？" p="直接吃下一道。已經喝掉的口數會留著。" y="跳過" on=${() => c.act("skip", p.i)}/>`; if (n === "billq") return html`<${Ask} t="今晚就到這裡？" p=${c.S.g && c.S.g.ph !== "end" ? "這局還沒玩完，現在結帳就不算這局。" : "全桌都會看到收據，可以存下合照。"} y="結帳" on=${() => c.act("bill")}/>`; if (n === "stop") return html`<${Ask} t=${c.S.cup ? "這一戰不打了？" : "回到菜單？"} p=${c.S.cup ? "這一戰不算分，回到比分板。" : c.S.plan ? "這套合菜會停在這裡。" : "這局不算輸贏。已經喝掉的口數會留著。"} y=${c.S.cup ? "回比分板" : "回菜單"} on=${() => c.act("menu")}/>`; if (n === "kick") return html`<${Ask} t=${`請 ${p.name} 離席？`} p="今晚的紀錄會留著，他還是可以用桌號再坐回來。" y="請離席" on=${() => c.act("kick", p.id)}/>`; return null;
}

// ═════ 喝！ ═════
const Sip = ({ c }) => App.sip.big ? html`<${SipAll} c=${c}/>` : html`<${SipMine} c=${c}/>`;
// 全桌一起看的大招牌
function SipAll({ c }) {
  const s = App.sip, mix = !!s.ns, sip1 = SIPS(s.n) + (s.who.every(i => c.P(i)?.dry) ? "飲料" : "");
  const L = s.team ? [s.team] : s.who.map(i => c.raw(i) + (mix ? " " + SIPS(s.ns[i]) : "")), who = L.length > 4 ? `${L.length} 個人` : L.join("、");
  const out = () => { if (App.sip !== s) return; App.sip = null; if (sipQ[0] && !sipQ[0].reveal) setTimeout(flushSip, 0); upd(); };
  useModal(".sip", s.k, out);
  useEffect(() => { sfx("slam"); if (stage.ok) void stage.drink(s.who, s.n); const h = c.local ? 0 : setTimeout(out, 2500); return () => clearTimeout(h); }, []);
  return html`<div class="sip dim" role="alertdialog" aria-modal="true" tabindex="-1" aria-label=${mix ? L.join("、") : `${who} 喝${sip1}`} onClick=${() => !c.local && out()}><div class="roundSign"><small>呼乾啦　·　${GAMES[c.S.game]?.n || "今晚這桌"}</small><span class="why">${s.why}</span><div class=${"who" + (who.length > 4 ? " m" : "")}>${L.length > 4 ? who : L.map((n, i) => html`<span key=${i}>${n}${i < L.length - 1 && "、"}</span>`)}</div><div class=${"n" + (sip1.length > 3 || mix ? " sm" : "")}>${mix ? "各喝各的" : "喝" + sip1}</div></div>${c.local && html`<div class="ft"><button class="b" style="min-height:64px" onClick=${out}>喝了</button></div>`}</div>`;
}
function SipMine({ c }) {
  const s = App.sip, my = s.ns?.[c.me] ?? s.n, tot = s.total ?? c.P(c.me)?.sips ?? 0, dry = c.P(c.me)?.dry, /* 每喝滿八口，提醒喝水 */ thirst = !s.water && !dry && Math.floor(tot / 8) > Math.floor((tot - my) / 8), kind = s.water || dry ? 7 : c.P(c.me)?.av[1], sip1 = SIPS(my) + (dry ? "飲料" : ""), cv = useRef(), hold = useRef(false), [dn, setD] = useState(false), out = d => { if (App.sip !== s) return; App.sip = null; if (d && !s.water) { if (thirst) App.sip = { water: 1, k: "w" + s.k, who: [c.me], n: 1, why: `今晚已記 ${tot} 口` }; c.sess.send({ t: "drank" }); if (stage.ok) void stage.drink([c.me], my); } if (sipQ[0] && !sipQ[0].hold && !sipQ[0].reveal) setTimeout(flushSip, 0); upd(); };
  useModal(".sip", s.k, () => out());
  useEffect(() => { sfx("slam"); buzz([90, 40, 160]); let close; const stop = sipCanvas(cv.current, kind, my, hold, () => { setD(true); sfx("ahh"); close = setTimeout(() => out(true), 1000); }); return () => { stop(); clearTimeout(close); }; }, []);
  const who = s.team || (s.who.length > 3 ? `你和另外 ${s.who.length - 1} 人` : ["你", ...s.who.filter(i => i !== c.me).map(c.raw)].join("、")), press = v => e => { e.preventDefault(); hold.current = v; if (v) hold.wake?.(); };
  return html`<div class=${"sip mine" + ([1, 2, 3, 4].includes(kind) ? " dk" : "")} role="alertdialog" aria-modal="true" tabindex="-1" aria-label=${s.water ? "先喝口水" : `你要喝${sip1}`}><canvas ref=${cv}/><div class="roundSign"><small>呼乾啦　·　${GAMES[c.S.game]?.n || "今晚這桌"}</small><span class="why">${s.why}</span>${!s.water && html`<div class=${"who" + (who.length > 5 ? " m" : "")}>${who}</div>`}<div class=${"n" + (s.water || dry ? " sm" : "")}>${s.water ? dn ? "舒服" : "先喝口水" : dn ? "乾！" : "喝" + sip1}</div>${s.soft?.includes(c.me) && !s.water && html`<small class="soft">今晚滿八口了，這次算一口就好</small>`}</div><div class="ft">${!dn && html`<button class="b red" onPointerDown=${press(true)} onPointerUp=${press(false)} onPointerLeave=${press(false)} onPointerCancel=${press(false)} onContextMenu=${e => e.preventDefault()} onKeyDown=${e => (e.key === " " || e.key === "Enter") && !e.repeat && press(true)(e)} onKeyUp=${() => hold.current = false}>${s.water ? "按住，喝水" : "按住直到動畫結束"}</button><button class="lk" onClick=${() => { if (s.water) return out(); c.act("owe", s.k); toast("已記帳，喝完到右上角選單按「還一口」"); out(); }}>${s.water ? "等一下再喝" : "先記帳，晚點再喝"}</button>`}</div></div>`;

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
  const S = c.S, g = S.g, live = g && (GAMES[S.game].cv ? g.ph !== "end" : (GAMES[S.game].live || GAMES[S.game].tv) && (g.ph === "play" || g.ph === "count")), L = S.players.filter(p => p.on), rank = [...S.players].filter(p => p.on || p.rounds).sort((a, b) => b.wins - a.wins || a.sips - b.sips), [z, setZ] = useState(1), [mu, setM] = useState(isMuted()), V = g && VIEW[S.game];
  useEffect(() => { const R = document.documentElement, f = () => { const v = Math.max(.7, Math.min(innerWidth / 1240, innerHeight / 700)); setZ(v); R.style.setProperty("--tv", v); }; R.classList.add("tvon"); f(); addEventListener("resize", f); return () => { removeEventListener("resize", f); R.classList.remove("tvon"); }; }, []);
  // 大螢幕沒有人能滑，內容太長就整塊縮小到看得完
  useEffect(() => { const box = document.querySelector(".tvp"); if (!box) return; let n = 0; const fit = () => { for (const p of box.querySelectorAll(":scope > .pan, :scope > .two2 > .pan, :scope > .lob")) { p.style.zoom = ""; for (let i = 0, k = 1; i < 4 && p.scrollHeight > p.clientHeight + 3 && k > .55; i++) p.style.zoom = k = Math.max(.55, k * Math.max(.8, p.clientHeight / p.scrollHeight) * .985); } }, go = () => { cancelAnimationFrame(n); n = requestAnimationFrame(fit); }, o = new MutationObserver(go); o.observe(box, { childList: true, subtree: true, characterData: true }); /* 彈出動畫那一瞬間會比較大，跑完要重新量，不然整塊一直縮著 */ box.addEventListener("animationend", go); go(); document.fonts?.ready.then(go); return () => { o.disconnect(); box.removeEventListener("animationend", go); cancelAnimationFrame(n); }; }, [live, z]);
  const home = !S.rcp && !g && !S.lob && !S.cup, t = S.rcp ? "今晚的收據" : g ? GAMES[S.game].n : S.lob ? GAMES[S.lob]?.n || "中場休息" : "", ctl = html`<div class=${"tvc" + (live ? "" : " u")}><button class="ic" aria-label="離開大螢幕" onClick=${() => stand()}><svg viewBox="0 0 24 24"><path d=${I.close}/></svg></button>${document.documentElement.requestFullscreen && html`<button class="ic" aria-label="全螢幕" onClick=${() => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); }}><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>`}<button class="ic" aria-label=${mu ? "打開聲音" : "關掉聲音"} onClick=${() => { setMuted(!mu); setM(!mu); if (!mu) Mc.hush(); }}><svg viewBox="0 0 24 24"><path d=${mu ? "M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6" : "M4 9h4l5-4v14l-5-4H4zM17 8.500a5 5 0 0 1 0 7M19.500 6a9 9 0 0 1 0 12"}/></svg></button>${!mu && Mc.canTalk() && html`<button class="ic" aria-pressed=${Mc.hostOn(c.sess)} aria-label=${Mc.hostOn(c.sess) ? "請主持人安靜" : "請主持人唸題目"} onClick=${() => { Mc.setHost(!Mc.hostOn(c.sess)); Mc.hello(c.sess); upd(); }}><svg viewBox="0 0 24 24"><path d=${"M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21" + (Mc.hostOn(c.sess) ? "" : "M4 4l16 16")}/></svg></button>`}</div>`;
  const join = html`<div class=${"tvj" + (g ? " s" : "")} style=${`--z:${z}`}><${QR} t=${url(S.code)}/><div><small>手機掃碼加入</small><strong>${S.code}</strong></div></div>`;
  if (live) return html`<div class="tva"><${V} key=${S.game} ...${c}/></div>${ctl}`;
  return html`<div class="tvp" data-round=${g?.ph} style=${`--z:${z}`}><div data-stage class="tvs"></div>${home ? html`<h1 class="tvh"><span>呼</span><span>乾</span><span>啦</span></h1><div class="gap"></div><div class="pan c"><h2>${L.length < 2 ? "拿手機掃碼入座" : `${L.length} 個人到了`}</h2><p>${L.length < 2 ? `或在首頁輸入桌號 ${S.code}` : `等房主 ${c.raw(S.host)} 挑遊戲`}</p>${L.length < 2 ? html`<${QR} t=${url(S.code)}/><div class="c num" style="letter-spacing:.14em;text-indent:.14em;color:var(--red)">${S.code}</div>` : html`<ul class="li">${rank.slice(0, 12).map(p => html`<li key=${p.id}><img class="cup" src=${pic(p.av)} alt=""/><span>${p.name}</span><em>${p.rounds ? `贏 ${p.wins}　喝 ${drank(p)}` : "剛坐下"}</em></li>`)}</ul>${rank.length > 12 && html`<p>還有 ${rank.length - 12} 個人</p>`}`}</div>` : S.rcp ? html`<${Bill} c=${c}/>` : g ? html`<div class="tvt">${t}${g.ph === "end" && html`<span>本局揭曉</span>`}</div><${V} key=${S.game} ...${c}/>` : S.lob ? html`<${Intro} c=${c}/>` : html`<${Cup} c=${c}/>`}</div>${!(home && L.length < 2) && join}${ctl}`;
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
  if (!l || l[0] !== c.g.r || n > 20 || n < 0) return null; const L = l[2] === 3 ? [c.g.t || c.g.from] : (c.g.need || []).filter(i => !(i in c.g.v)), mine = !c.sess.screen && !c.sess.fan && L.includes(c.me);
  return html`<div class=${"late" + (mine ? " me" : "")} role="status"><b>${n}</b>${mine ? l[2] === 3 ? "換你了，不然幫你出" : NAP[c.S.game]?.includes(c.g.ph) ? "快選，不選就喝一口" : "快選，不然不等你了" : l[2] === 3 ? `等${c.nm(c.g.t || c.g.from)}，時間到幫忙出` : `還差 ${L.length} 個人，時間到直接開`}</div>`;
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
    <h2>這頁沒畫出來</h2><p>${end ? "分數和口數都記好了，照常按準備就好。" : "桌子還在，重新整理就會回到原位。"}</p>
    ${end && play && (mine && !c.boss ? html`<div class="wait mt"><i><u/></i>你已準備，等大家到齊</div>` : html`<button class="b mt" onClick=${() => { sfx("ok"); c.act("next", mine ? "all" : null); }}>${mine ? "不等了，先開下一局" : "準備，下一局"}</button>`)}
    <button class=${end && play ? "b pap sm mt" : "b mt"} onClick=${() => location.reload()}>重新整理</button></div>`;
}
function Root() {
  const [, up] = useReducer(x => x + 1, 0); App.up = up; const s = App.sess, old = s?.S && stale(s.S), S = old ? null : s?.S, c = S ? ctx(s) : null;
  useLayoutEffect(() => {
    const root = document.getElementById("app");
    root.classList.toggle("frontPage", App.page === "home");
    if (S) window.fontGo?.();
    root.dataset.dish = S?.game || S?.lob || "";
    if (document.documentElement.classList.contains("no3d")) root.style.setProperty("--hanging", hanging(root.dataset.dish));
    root.classList.toggle("intro", !!S?.lob && !S.game);
    root.classList.toggle("receiptPage", !!root.querySelector(":scope > .rc"));
  }, [!!S, S?.game, S?.lob, S?.rcp, App.page, stage.ok, stage.lost]);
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
    const landscape = innerWidth >= 680 && innerWidth > innerHeight;
    const wide = innerWidth >= 900 || s?.screen && !s.fan || innerHeight <= 480 && innerWidth > innerHeight;
    const el = gap || (wide && !document.querySelector(".arc") ? root.querySelector(".bar") : null);
    const roundScene = landscape && S?.g && !s.screen && stage.ok && !stage.lost &&
      !document.documentElement.classList.contains("no3d") && el?.parentElement === root &&
      (!SCENE[S.game] || S.game === "bottle" || S.game === "bomb");
    const round = !!(roundScene && gap && root.querySelector(":scope > .gap ~ .pan:not(.review)"));
    const aside = !!(roundScene && !gap);
    root.classList.toggle("roundDesk", round);
    root.classList.toggle("roundAside", aside);
    const covered = !!visibleSheet() || !!root.querySelector(".sip.mine");
    stage.covered = covered;
    stage.lb.classList.toggle("brawlResult", S?.game === "brawl" && S.g?.ph === "end");
    if (root.hasAttribute("data-covered") !== covered) {
      root.toggleAttribute("data-covered", covered);
      window.dispatchEvent(new Event("tablevisibility"));
    }
    if (round || aside) fitRound(root);
    else {
      const b = el?.getBoundingClientRect();
      stage.hidden = (stage.drawn && document.documentElement.classList.contains("no3d")) || !b?.width || b.bottom <= 0 || b.top >= innerHeight || b.right <= 0 || b.left >= innerWidth;
      stage.cv.style.visibility = stage.lb.style.visibility = stage.hidden ? "hidden" : "";
      if (b) stage.setFrame(stageFrame(b, wide), App.page === "home", wide ? undefined : b.bottom);
    }
    if (!stage.ok || stage.lost || stage.drawn && document.documentElement.classList.contains("no3d")) return; if (!c) { stage.atmosphere(); if (scene !== "home") { scene = "home"; seatSig = ""; stage.mode = ""; stage.set("home"); } if (!seatSig) { seatSig = "home"; stage.seats(HOME(me.name ? me.av : null), "h0"); } return; }
    const L = S.players.filter(p => p.on), sig = c.me + "|" + L.map(p => [p.id, p.name, p.av, !!p.off, p.sips].join()).join("|"); if (sig !== seatSig) { if (seatSig && seatSig !== "home" && L.length > stage.seat.size) sfx("join"); seatSig = sig; stage.seats(L, c.local ? L[0]?.id : c.me); }
    if (stage.seating) return;
    const g = S.g, k = S.game, f = SCENE[k]; stage.marks(g && g.ph !== "end" ? (g.need || []).filter(i => i in g.v) : [], g && g.ph !== "end" && !(k === "bottle" && g.ph === "spin") ? g.t || (g.ph === "ready" ? g.from : null) || null : null); const key = handKey(c), hid = key && App.ack !== key;
    if (g && !hid && dishesWithArt.has(k)) {
      scene = k;
      stage.serve(k, g.ph === "end", propFrames);
    } else if (f && g && !hid) { const first = scene !== k; scene = k; f(stage, g, c, first); } else if (stage.mode !== "idle") { scene = "idle"; stage.set("idle"); }
    const table = !stage.hidden && ["idle", "special", "bomb", "bottle"].includes(stage.mode);
    stage.atmosphere(k, table && (g ? g.ph : "lobby"));
  });
  const body = App.page === "home" ? html`<${Home}/>` : App.page === "night" ? html`<${Night}/>` : old ? html`<${Old}/>` : !S ? html`<div class="bar"><${Ic} n="back" l="回首頁" on=${() => stand()}/><h1>找位子中</h1></div><div class="gap" data-stage></div><div class="wait" style="color:var(--cream);padding-bottom:60px"><i><u/></i>${s.tries > 2 ? "還是連不上，會一直幫你試" : "正在入座"}</div>${s.tries > 2 && html`<div class="nogo"><p>${s.code ? html`桌號是 <b>${s.code}</b>。` : ""}先確認網路有通。如果是從 LINE 或 IG 點進來的，把連結複製到 Safari 或 Chrome 打開試試。</p><button class="b" onClick=${() => { sfx("ok"); s.again?.(); }}>現在再連一次</button><button class="b pap" onClick=${async () => { try { await navigator.clipboard.writeText(s.code ? out((s.fan ? "fan/" : s.screen ? "tv/" : "") + s.code) : location.href); toast("複製好了，貼到瀏覽器打開"); } catch { sheet("link", location.href); } }}>複製連結</button></div>`}` : s.screen && !s.fan ? html`<${Tv} c=${c}/>` : S.rcp ? html`<${Bill} c=${c}/>` : S.g ? html`<${Play} c=${c}/>` : S.lob ? html`<${Intro} c=${c}/>` : S.cup ? html`<${Cup} c=${c}/>` : s.fan ? html`<${Seats} c=${c}/>` : html`<${Lobby} c=${c}/>`;
  const at = `${App.page}|${S?.game}|${S?.g?.r}|${S?.g?.ph}|${S?.lob}|${!!S?.rcp}|${S?.cup?.ph}`;
  document.documentElement.classList.toggle("fanon", !!(s?.fan && S)); document.documentElement.classList.toggle("fanp", !!(S?.g && !S.rcp && (s.fan || S.bench?.includes(s.me) && !c.boss))); return html`<span id="roundNotice" role="status" aria-live="polite" aria-atomic="true"></span><${Safe} at=${at} fall=${html`<${Broken} c=${c}/>`}>${body}<//>${s?.fan && S && html`<${FanBar} c=${c}/>`}${c && App.sip && html`<${Safe} at=${App.sip.k}><${Sip} key=${App.sip.k} c=${c}/><//>`}${c && s.up && !App.sip && !App.sheet && html`<${Lead} c=${c}/>`}${c?.g?.late && s.up && html`<${Late} c=${c}/>`}${s && S && !s.up && html`<div class="net" role="status">正在重新連線，請留在這頁</div>`}${App.bubs.map(b => html`<div class=${"bub" + (b.f ? " fan" : "")} key=${b.id} style=${`left:${b.x}px;top:${b.y}px`}>${b.t}</div>`)}<${Safe} at=${App.sheet}><${Sheets} c=${c}/><//>${!App.sheet && (!s || s.up || !S) && App.toast && html`<div class="toast" role="status">${App.toast}</div>`}`;
}
// 手機的返回鍵：先關抽屜，再問要不要離席，不會一按就掉出去
addEventListener("popstate", () => { const s = App.sess; if (!s || App.page !== "table" || history.state?.t) return; history.pushState({ t: 1 }, "", s.code ? "#" + (s.fan ? "fan/" : s.screen ? "tv/" : "") + s.code : location.pathname + location.search); const kp = document.querySelector(".kp"); if (kp) kp.click(); else if (App.sheet) sheet(); else sheet("bye"); });
function route() { let h = ""; try { h = decodeURIComponent(location.hash.slice(1)); } catch { h = "?"; } if (!h && !App.sess && ["me", "browser"].includes(App.sheet?.n)) sheet(); if (!h && App.page === "night") { App.page = "home"; App.night = null; return upd(); } const r = h.match(/^r\/([0-9a-f]{16})$/), tv = h.match(/^tv\/([A-Za-z]{4})$/), fan = h.match(/^fan\/([A-Za-z]{4})$/); if (fan) { const k = fan[1].toUpperCase(); if (App.sess?.fan && App.sess.code === k) return; if (App.sess) stand(); return joinFan(k); } if (tv) { if (App.sess?.screen && App.sess.code === tv[1].toUpperCase()) return; if (App.sess) stand(); return joinTv(tv[1]); } if (r) { if (App.sess) stand(); location.hash !== "#" + h && history.replaceState(null, "", "#" + h); App.page = "night"; App.night = null; upd(); api("/night/" + r[1]).then(d => { App.night = { ...d, games: Object.entries(d.cnt || {}).filter(([k]) => has(k)).map(([k, x]) => [GAMES[k].n, x]) }; upd(); }, () => { App.night = "none"; upd(); }); } else if (/^[A-Za-z]{4}$/.test(h)) {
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
