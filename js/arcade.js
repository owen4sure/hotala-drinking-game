// 比手腳的 2D 動作遊戲。每款遊戲是一個函式，回傳 step(每一格) 和收尾。
import { portraits, connectTable, remember, watchHits } from "./seen.js";
import { LINK, neighbor, countLinks } from "../shared/together.js";
import { html, useEffect, useRef, useState } from "../vendor/preact.js";
import { canvasLoop, clearSprites, arrows, edgeMarks, tagLayout, teamMark, Feedback, FX, TAU, clamp, lerp, rng, HUES, sprite, put, shade, rr, ell, lg, rg, txt, bottleS, capS, label, SIGN, BODY } from "./fx.js";
import { clearGlyphs, watch, stale } from "./type.js";
import { clearBackdrops, sky, kitchen, kitchenTop, shopWall, shopBar } from "./backdrop.js";
import { onPlate, savePlay } from "../shared/mini.js";
import { GAMES, sideOf } from "../shared/games.js";
import * as A from "../shared/arena.js";
import * as N from "../shared/snake.js";
import * as U from "../shared/sumo.js";
import * as TG from "../shared/tag.js";
import * as ST from "../shared/seat.js";
import { bladePoint, Worm, Playout, Walker, Ring, between, Shots, Crowd } from "./sync.js";
import { sfx, buzz, music, heat, countdown, isMuted, hasMusic } from "./audio.js";
import { tray, order, askTilt } from "./mini.js";
import { teamName } from "../shared/engine.js";
import { Zap, canZap, splat } from "./zap.js";

export { run, roach, stack, catchG, brawl };

const INK = "#2a1610", out = (x, w = 3, c = INK) => { x.strokeStyle = c; x.lineWidth = w; x.lineJoin = x.lineCap = "round"; x.stroke(); };

const keys = matchMedia("(hover:hover) and (pointer:fine)").matches;
const TIP = keys ? { sumo: "滑鼠往想去的方向拖，放開就衝", snake: "滑鼠指到哪，酒蟲就鑽到哪" } : { sumo: "找黃圈的你，往對手拖，放開撞下桌", snake: "拖著吃酒滴，避開蟲身和鍋邊" };
TIP.run = "點一下跳，單跳過關存第三跳";
TIP.roach = "打金的保連擊，貓別碰";
TIP.catch = keys ? "滑鼠移盤，搶蝦擋辣" : "左右拖盤，搶蝦擋辣";
TIP.stack = "對齊再點，完美能救一次落空";
TIP.bang = keys ? "按 A、S、D 敲三個碗" : "到圈就敲，斷拍後敲準能接回";
TIP.race2 = keys ? "左右鍵轉向，空白鍵甩尾，E 用道具" : "左手轉向，右手甩尾，跑兩圈";
TIP.tank = keys ? "按 WASD 開車，滑鼠瞄準，放開射擊" : "黃角是你，左手開車，右手放開射";
TIP.splash = keys ? "按 WASD 走，空白鍵放水球" : "黃牌是你，左手走，右手放球就跑";
TIP.floor = keys ? "WASD 走，空白鍵跳，E 推人" : "左手拖著走，右手跳，靠近就推";
TIP.dodge = keys ? "WASD 走位，滑鼠丟接，空白鍵翻滾" : "左手走，右手放開丟，空手按接";
TIP.tray = keys ? "滑鼠拖曳或按方向鍵" : "拿穩手機，開始時抓水平";
TIP.rush = "照口令做，失手後過關多拿五分";
TIP.order = "先看老闆報菜，再照順序點";
TIP.slide = keys ? "按住滑鼠往後拉，放開滑出去" : "按住往後拉，放開滑出去";
const goal = { brawl:"撿瓶蓋", tag:"把鞭炮傳出去", seat:"音樂停就搶凳", gun:"瞄準對手" };
function taskLabel(k, c) {
  const g = c.g, i = c.S.cup?.pt.length === 3 || k === "gun" && g.nt ? g.tms?.[c.me] : g.A?.includes(c.me) ? 0 : g.B?.includes(c.me) ? 1 : null;
  const team = i == null ? "" : teamName(c.S, i) + " ";
  return team + (k === "gun" ? ["放倒對手","站進光圈","撿鞭炮去敵桌"][g.md || 0] || goal[k] : goal[k]);
}
const Tip = ({ k, c }) => k === "gun" ? html`<div class="tp2"><div><b>${taskLabel(k,c)}</b><span>${keys ? "按 WASD" : "黃圈是你，左手走"}</span></div><div><b>開槍</b><span>${keys ? "滑鼠瞄準按住，E 丟鞭炮" : "右手按射連發"}</span></div></div>` : k === "brawl" || k === "tag" || k === "seat" ? html`<div class="tp2"><div><b>${taskLabel(k,c)}</b><span>${keys ? "按 WASD 或方向鍵" : k === "brawl" ? "黃圈是你，左手走" : "左手拖曳"}</span></div><div><b>${k !== "brawl" ? "衝刺" : "攻擊"}</b><span>${keys ? k !== "brawl" ? "按空白鍵" : "按空白鍵，大招 E，技能 Q" : k === "brawl" ? "右手點打或拖瞄" : "右手點衝"}</span></div></div>` : TIP[k] ? html`<div class=${"tp1" + (["splash", "floor", "race2", "tray", "bang", "dodge", "tank"].includes(k) ? " up k-" + k : k === "catch" || k === "order" ? " low" : "")}>${TIP[k]}${k === "bang" && html`<small>${from(c)}</small>`}</div>` : null;
// 歌只從一支播，要讓整桌知道是哪一支
const from = c => { const mine = c.sess.mode !== "room" || c.boss; return mine ? isMuted() || !hasMusic() ? "你把音樂關了，從選單打開才有歌" : "歌從這裡放，音量開大，別開靜音" : `歌從${c.raw(c.S.host)}的手機放，跟著拍子敲`; };
// 正在看別人打：中途加入、或單挑時沒上場
const outside = c => { const g = c.g, L = g.order || g.ids || (g.A && [...g.A, ...g.B]); return !!L && !L.includes(c.me); };
const watching = c => c.sess.screen ? null : c.S.only ? `觀戰中：${c.S.only.map(c.raw).join(" 對 ")}` : "這局先觀戰，下一局換你";
// 雙手對戰在窄螢幕轉向，槍戰平板保留直向。
const SIDE = new Set(["brawl", "gun", "tag", "seat", "race2"]), PORT = matchMedia("(orientation:portrait) and (pointer:coarse)");
const gunPort = matchMedia("(orientation:portrait) and (pointer:coarse) and (max-width:599px)");
const usePort = query => { const [p, set] = useState(query.matches); useEffect(() => { const f = () => set(query.matches); /* 舊 Safari 沒有 addEventListener */ query.addEventListener ? query.addEventListener("change", f) : query.addListener?.(f); f(); return () => query.removeEventListener ? query.removeEventListener("change", f) : query.removeListener?.(f); }, [query]); return p; };
// 畫面轉了，手指的位置也要跟著轉
const spin = (v, el) => { const b = el.getBoundingClientRect(); return new Proxy(v, { get(o, k) { if (k === "clientX") return b.left + o.clientY - b.top; if (k === "clientY") return b.top + b.right - o.clientX; const q = o[k]; return typeof q === "function" ? q.bind(o) : q; } }); };
// 換遊戲才釋放，同款連玩不用重畫。
export function clearArt() {
  clearSprites(); clearBackdrops(); clearGlyphs(); had.clear();
  for (const k in floorC) { floorC[k].width = 0; delete floorC[k]; }
  if (potC) { potC.width = 0; potC = null; }
}

// 選款就預載，直接入局的手機也走同一個入口。
async function load(k) {
  if (!KIND[k] && VIEWS[k]) KIND[k] = (await import(`./${VIEWS[k]}view.js`))[k];
}
export function Arcade(p) {
  const [, update] = useState(0), [failed, fail] = useState(false), ready = KIND[p.kind];
  useEffect(() => {
    if (ready) return;
    let active = true;
    load(p.kind).then(() => { if (active) update(n => n+1); }, () => { if (active) fail(true); });
    return () => { active = false; };
  }, [p.kind, ready]);
  if (ready) return html`<${Board} ...${p}/>`;
  return html`<div class="arc"><div class="tp1">${failed ? html`<button class="b retryView" onClick=${() => location.reload()}>重新載入遊戲</button>` : "遊戲載入中"}</div></div>`;
}
function Board({ c, kind }) {
  const port = usePort(kind === "gun" ? gunPort : PORT);
  const turn = c.g.ph === "aim" || c.g.ph === "roll";
  const paired = LINK[kind] && c.g.links && !c.local && !outside(c) && !!neighbor(c.g, c.me, 1);
  const cv = useRef(), api = useRef({}), [n, setN] = useState(null), [ready, setR] = useState(turn || !c.local), cnt = c.g.ph === "count", [tip, setTip] = useState(true); useEffect(() => { if (cnt || !ready) return; const t = setTimeout(() => setTip(false), kind === "gun" || kind === "brawl" ? 450 : 2600); return () => clearTimeout(t); }, [cnt, ready]); Object.assign(api.current, { c }); const see = outside(c), rot = port && SIDE.has(kind) && !see && !c.sess.screen; api.current.rot = rot; useEffect(() => { if (!rot) return; const root = document.documentElement, size = () => root.style.setProperty("--arc-h", innerHeight + "px"); root.classList.add("rotd"); size(); addEventListener("resize", size); return () => { removeEventListener("resize", size); root.style.removeProperty("--arc-h"); root.classList.remove("rotd"); }; }, [rot]); const showTip = SIDE.has(kind) || kind === "sumo" || kind === "snake" || ["splash", "race2", "floor", "bang"].includes(kind) || kind === "tank" || kind === "dodge" || kind === "tray" || kind === "order" || kind === "rush" || kind === "tug" || kind === "shout" ? cnt : tip && !(GAMES[kind].score && c.g.v && c.me in c.g.v);
  useEffect(() => {
    const el = cv.current, x = el.getContext("2d"), fx = new FX(() => { sfx("brush"); buzz(8); }), a = api.current; let W = 1, H = 1, D = 1, B = 1, cap = 2, slow = 0, last = performance.now(), dead = false;
    // 大螢幕沒有人在上面操作，畫布用小一點的座標再整張放大，計分板和名字遠看才清楚
    let cw = 0, ch = 0; const low = c.sess.screen ? .75 : 1.25, fit = () => { cw = el.clientWidth; ch = el.clientHeight; const S = c.sess.screen ? clamp(Math.min(cw / 1180, ch / 664), 1, 4) : 1; B = Math.min(devicePixelRatio || 1, 2, cap); D = B * S; W = cw / S; H = ch / S; el.width = cw * B; el.height = ch * B; }; fit(); const ro = window.ResizeObserver && new ResizeObserver(() => (el.clientWidth !== cw || el.clientHeight !== ch) && fit()); ro?.observe(el); addEventListener("resize", fit);
    const feel = new Feedback(see ? () => {} : buzz, fx.calm, sec => {
      if (a.dj && kind !== "bang") countdown(sec);
      if (!see && sec > 0 && sec <= 3 && !["bang", "seat", "sumo", "shout", "tug"].includes(kind)) sfx("count");
    });
    const acts = {}, env = { el, fx, feel, tv: c.sess.screen && !c.sess.fan, tip: TIP[kind], get W() { return W; }, get H() { return H; }, get c() { return a.c; }, get g() { return a.c.g; }, sess: c.sess, me: c.me, see, dj: () => !!a.dj, who(id, k) { const q = k + id; let A = acts[q]; const av = (a.c.P(id) || a.c.g.cpu?.[id])?.av, sig = av?.join(); if (!A || A.sig !== sig) { const d = a.c.actor?.(id, k); if (!d) return null; A = acts[q] = { sig, d }; } return A.d; }, on: (t, f) => { if (!see) el.addEventListener(t, v => {
      const event = a.rot ? spin(v, el) : v;
      if (t === "pointerdown") press(event);
      f(event);
    }, { passive: false }); }, live: () => a.c.over ? false : turn ? a.c.g.ph === "aim" && a.c.me === a.c.g.t : a.c.g.ph === "play" && a.go, tune: n => { if (a.dj) music(n); }, seed: c.g.seed || 1, finish(v) { if (a.sent) return; a.sent = 1; if (a.G?.recap) env.moment(a.G.recap()); setTimeout(() => !dead && a.c.act("score", env.link ? [v, ...env.link.packet] : v), a.c.local ? 900 : 300); }, pos: a.pos = {}, zap: () => !see && canZap(a.c) };
    if (paired || kind === "bang" || kind === "run" || kind === "sumo" || kind === "tug") env.face = portraits(c);
    // 只在倒數記下畫面上的本人，等場景畫完再圈起來。
    let spot;
    env.locate = (X,Y,r = 36) => {
      if (see || env.g.ph !== "count") return;
      const m = x.getTransform();
      spot = [(m.a*X+m.c*Y+m.e)/D, (m.b*X+m.d*Y+m.f)/D, r];
    };
    const ring = el.nextElementSibling;
    let fade, fell = false;
    const press = v => {
      if (!env.live()) return;
      const b = el.getBoundingClientRect();
      ring.style.left = v.clientX - b.left + "px";
      ring.style.top = v.clientY - b.top + "px";
      ring.classList.add("on");
      clearTimeout(fade);
      fade = setTimeout(() => ring.classList.remove("on"), 95);
      if (!feel.used) {
        feel.used = true; feel.hint = fx.calm ? 0 : .25;
        el.setAttribute("data-played", "");
      }
    };
    // 加分次數搭原本的位置包，漏包只少看一次叫好。
    const shout = { roach:"拍紅圈", catch:"接正中", stack:"加籠了", run:"抄近路", tray:"守住金圈" }[kind];
    const offs = [c.sess.on("pos", m => {
      const at = performance.now(), prev = env.pos[m.p], i = kind === "run" ? 4 : 1;
      if (shout && env.g.finale && prev && m.p !== env.me && m.d[i] > (prev.d[i] || 0) &&
          !(env.cheer?.until > at) && env.c.P(m.p)?.on) {
        const name = [...env.c.raw(m.p)].slice(0,4).join("");
        env.cheer = { name, shout, until: at + 1050 };
      }
      env.pos[m.p] = { d: m.d, at };
    })]; env.moment = text => { if (!see) remember(a.c, text); };
    if (!see && ["tank","gun","brawl","dodge","floor","snake","splash","tag"].includes(kind))
      offs.push(c.sess.on("w", m => watchHits(a.c, m)));
    if (paired) offs.push(connectTable(env, kind));
    if (!see && c.g.ph === "count" && c.g.finale === false)
      c.sess.send({ t: "finale", r: c.g.r, race: 1 });
    env.extra = () => env.g.pot?.[0] === env.me ? env.g.pot[1] : 0;
    let medalOwner, medalText;
    env.medal = () => {
      const pot = env.g.pot;
      if (!pot) return "";
      if (medalOwner === pot[0]) return medalText;
      medalOwner = pot[0];
      return medalText = (pot[0] === env.me ? "你" : [...env.c.raw(pot[0])].slice(0, 3).join("")) + "金牌 +" + pot[1];
    };
    const G = a.G = KIND[kind](env); offs.push(...(G.off || []));
    const loop = (t, first) => { if (first) last = t; let dt = Math.min(.05, (t - last) / 1000); env.raw = Math.min(.25, (t - last) / 1000); last = t; if (!(W > 0 && H > 0) || !Number.isFinite(dt) || dt < 0) return; if (env.raw < .2) { slow += (env.raw * 1000 - slow) * (1 - .98 ** (60 * env.raw)); if (slow > 25 && B > low) { cap = Math.max(low, B - .35); slow = 14; fit(); } } if (fx.stop > 0) { const pause = Math.min(dt, fx.stop); fx.stop -= pause; dt -= pause * .92; } fx.step(dt); x.setTransform(D, 0, 0, D, 0, 0); if (G.score && !a.sent && env.live() && !a.c.local && a.c.sess.now() - a.c.g.since > GAMES[kind].limit - 1500) env.finish(G.score()); feel.step(env.raw); G.step(x, dt, W, H); env.link?.draw(x, W, H);
      if (spot) {
        const [X,Y,r] = spot;
        spot = null;
        x.save();
        x.beginPath(); x.rect(0,0,W,H); x.moveTo(X+r,Y); x.arc(X,Y,r,0,TAU);
        x.fillStyle = "rgba(29,10,3,.3)"; x.fill("evenodd");
        ell(x,X,Y,r,r); out(x,5,"#5c270b"); out(x,3,"#ffcf33");
        x.restore();
      }
      if (!a.c.over && !a.sent) {
        if ((kind === "stack" || kind === "run") && !a.c.local && env.live())
          feel.clock((GAMES[kind].limit - (a.c.sess.now()-a.c.g.since))/1000);
        if (!!feel.fell !== fell) {
          fell = !!feel.fell;
          el.toggleAttribute("data-down", fell);
        }
        feel.draw(x,W,H);
      }
      if (a.hit && !splat(x, a.hit, Math.min(.05, env.raw), W, H, a.c.raw(a.hit.by), () => { sfx("slam"); buzz([50, 30, 50]); fx.shake(12); G.zap?.(); })) a.hit = null;
      // 飆車掉格時先畫眼前的車手，其他角度等順了再預畫。
      if (kind !== "race2" || env.raw < .025) for (const k in acts) if (acts[k].d.warm()) break;
    }; const animation = canvasLoop(el, loop, true); // 計時與交分數都在這裡，開選單也不能停
    return () => { dead = true; clearTimeout(fade); animation.stop(); removeEventListener("resize", fit); ro?.disconnect(); offs.forEach(f => f?.()); G.end?.(); env.face?.clear(); el.width = 0; };
  }, [GAMES[kind].live && see]);
  // 同時鬧場時，每人讀自己的那一筆。
  const rag = c.g.zv?.[c.me];
  useEffect(() => {
    const a = api.current;
    if (a.z0 !== undefined && rag && !see && !(c.me in c.g.v)) a.hit = { t: 0, n: rag[1] % 1000, by: rag[0] };
    a.z0 = rag?.[1] ?? null;
  }, [rag?.[1]]);
  const hl = c.g.hl, pepper = c.g.peppers?.[c.me] || (hl?.[2] === c.me ? hl : null);
  const sent = c.g.delivered?.[c.me] || (hl?.[1] === c.me ? hl : null);
  useEffect(() => {
    const a = api.current;
    if (a.h0 !== undefined && !see) {
      if (pepper && pepper[0] !== a.h0) a.G?.hot?.(c.raw(pepper[1]));
      if (sent && sent[0] > (a.h1 || 0)) a.G?.sent?.(c.raw(sent[2]));
    }
    a.h0 = pepper?.[0] ?? null; a.h1 = Math.max(a.h1 || 0, sent?.[0] || 0);
  }, [pepper?.[0], sent?.[0]]);
  // 配樂只從一支手機出來，不然整桌會亂成一團
  useEffect(() => { if (api.current.dj = c.sess.mode !== "room" || (c.sess.fan ? false : c.sess.tv && kind !== "bang" ? !!c.sess.screen : c.boss)) music(kind === "bang" || kind === "tug" ? null : ["run", "roach", "catch", "stack", "tray", "order"].includes(kind) ? "party" : "fight"); return () => music(null); }, [c.boss, c.sess.tv > 0]);
  useEffect(() => { if (!cnt) { api.current.go = ready; if (!turn && ready && !c.local) sfx("go"); setN(null); return; } let p = null; const f = () => { const v = Math.ceil((c.g.since + 3400 - 350 - c.sess.now()) / 1000), k = v > 3 ? 3 : v < 1 ? null : v; if (k !== p) { p = k; setN(k); if (k) sfx("count"); } }, h = setInterval(f, 60); f(); return () => clearInterval(h); }, [c.g.ph, ready]);
  return html`<div class=${"arc" + (rot ? " rot" : "") + (SIDE.has(kind) || kind === "sumo" || kind === "snake" ? " wideGame" + (cnt && !see ? " teaching" : "") : "") + (paired && cnt ? " paired" : "")}>
    ${paired && cnt && html`<div class="tableLink">${LINK[kind][2].replace("上家", c.raw(neighbor(c.g,c.me,-1))).replace("下家", c.raw(neighbor(c.g,c.me,1)))}</div>`}${c.over && html`<div class="fin" role="status"><b>結束！</b><span>${c.over}</span></div>`}${rot && cnt && html`<div class="trn"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="9" width="18" height="10.500" rx="2.200"/><path d="M8 5.500a7 7 0 0 1 7.500-1.200M15.800 1.800v2.700h-2.700"/></svg>橫拿</div>`}<canvas key=${GAMES[kind].live && see} ref=${cv}/><i class="press-ring" aria-hidden="true"/>${!see && !c.over && !c.local && ["run","stack","order","tray"].includes(kind) && c.me in c.g.v && html`<${Zap} c=${c} pos=${api.current.pos || {}}/>`}${turn ? null : see ? kind !== "tug" && kind !== "shout" && !c.sess.screen && html`<div class="tp1">${watching(c)}</div>` : showTip && (!paired || cnt) && html`<${Tip} k=${kind} c=${c}/>`}${n && html`<div class=${"ct" + (["brawl", "gun", "tag", "seat", "snake", "rush"].includes(kind) ? " dn" : kind === "bang" ? " hi" : "")}><span key=${n}>${n}</span></div>`}${(cnt || showTip) && (!SIDE.has(kind) || kind === "race2" || see) && c.g.A && (c.g.A.includes(c.me) || c.g.B.includes(c.me)) && html`<div class=${"myt t" + (c.g.B.includes(c.me) ? 1 : 0) + (c.local && c.S.cup ? " cupTurn" : "") + (kind === "gun" ? " gn" : "")}>${c.local && c.S.cup ? "" : (c.local ? c.raw(c.me) : "你") + "是"}${teamName(c.S, c.g.B.includes(c.me) ? 1 : 0)}</div>`}${!ready && html`<div class=${c.S.cup ? "cupHand" : ""} style="position:absolute;inset:0;display:grid;place-items:center;background:rgba(22,8,4,.6);z-index:21"><div class="c" style="width:min(300px,80%)"><p style="font:400 46px/1.1 var(--sign);margin-bottom:18px">${c.nm(c.me)} 上場</p><button class="b" onClick=${() => { if (kind === "tray") askTilt(); setR(true); sfx("go"); }}>開始</button></div></div>`}</div>`;
}
// 其他人的即時分數
function board(x, e, key, unit, W, top = 74, mid) { const L = e.c.S.players.filter(p => p.on && p.id !== e.me && e.pos[p.id]).map(p => [p.name, e.pos[p.id].d[key], e.pos[p.id].d[2], e.g.A ? e.g.B.includes(p.id) ? "#ffb3a3" : "#a9d3ff" : "#fff3dc"]).sort((a, b) => b[1] - a[1]).slice(0, 5); L.forEach(([n, v, d, col], i) => { const y = top + i * 25; x.globalAlpha = d ? .55 : 1; x.font = `700 14px ${BODY}`; const w = Math.min(150, x.measureText(n + " " + v).width + 22); x.fillStyle = "rgba(22,8,4,.62)"; const X = mid ? W / 2 - w / 2 : 10; rr(x, X, y - 11, w, 22, 7); x.fill(); txt(x, `${n} ${v}`, X + 11, y + 1, 14, col, { a: "left", w: 700, f: BODY }); }); x.globalAlpha = 1; }
export const head = (x, W, big, small, pop = 0) => { txt(x, big, W / 2, 46, 60 * (1 + pop * .22), "#ffcf33", { o: INK, lw: 11 }); if (small) txt(x, small, W / 2, 88, 17, "#fff3dc", { w: 900, f: BODY, o: "rgba(42,22,16,.85)", lw: 5 }); };
export const over = (x, e, W, H, t) => { x.fillStyle = `rgba(22,8,4,${Math.min(.55, t * .8)})`; x.fillRect(0, 0, W, H); const k = Math.min(1, t * 4); txt(x, e.lab, W / 2, H * .42, 74 * (2 - k), "#ffcf33", { o: INK, lw: 14 }); if (e.zap()) return; if (!e.c.local) txt(x, "等其他人玩完", W / 2, H * .42 + 66, 19, "#fff3dc", { w: 700, f: BODY }); board(x, e, 0, "", W, Math.min(H * .42 + 112, H - 124), 1); };

// ═════ 角色 ═════ 俯視偏斜角，朝右畫
const F = {
  shrimp(x, t, m) { const w = Math.sin(t * 16) * m; x.save(); for (let i = 5; i >= 1; i--) { const X = -8 - i * 7.2, Y = Math.sin(t * 12 - i * .8) * 3.4 * (.3 + m); ell(x, X, Y, 9 - i * .75, 15 - i * 1.7); x.fillStyle = lg(x, X, Y - 15, X, Y + 13, i % 2 ? "#ff8a66" : "#f2603c", i % 2 ? "#e4502e" : "#c93a1c"); x.fill(); out(x, 2.4, "#6e170a"); } const ty = Math.sin(t * 12 - 5) * 5 * (.3 + m); for (const s of [-1, 0, 1]) { x.save(); x.translate(-47, ty); x.rotate(s * .55); ell(x, -9, 0, 11, 4.6); x.fillStyle = "#f2603c"; x.fill(); out(x, 2.2, "#6e170a"); x.restore(); } for (const s of [-1, 1]) { x.save(); x.translate(13, s * 17); x.rotate(s * (.25 + w * .1)); rr(x, -4, -4, 17, 8, 4); x.fillStyle = "#e4502e"; x.fill(); out(x, 2.2, "#6e170a"); x.beginPath(); x.moveTo(11, -7); x.quadraticCurveTo(29, -13, 32, -2); x.lineTo(23, -1); x.lineTo(33, 3); x.quadraticCurveTo(27, 12, 11, 7); x.closePath(); x.fillStyle = lg(x, 0, -10, 0, 10, "#ff9b78", "#dd4726"); x.fill(); out(x, 2.4, "#6e170a"); x.restore(); } x.beginPath(); x.moveTo(-13, -17); x.quadraticCurveTo(14, -23, 30, -3); x.quadraticCurveTo(34, 0, 30, 3); x.quadraticCurveTo(14, 23, -13, 17); x.quadraticCurveTo(-20, 0, -13, -17); x.fillStyle = rg(x, 2, -8, 2, 30, "#ffab88", "#ee5a35", "#cf3e1e"); x.fill(); out(x, 2.8, "#6e170a"); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(24, s * 5); x.quadraticCurveTo(38, s * (17 + w * 2), 20 - w * 2, s * 31); out(x, 2, "#a52a12"); ell(x, 14, s * 11, 6.6, 6.6); x.fillStyle = "#fff"; x.fill(); out(x, 2, "#6e170a"); ell(x, 16, s * 11, 3.3, 3.3); x.fillStyle = "#1a0c08"; x.fill(); ell(x, 17.200, s * 11 - 1.4, 1.2, 1.2); x.fillStyle = "#fff"; x.fill(); } x.restore(); },
  wok(x, t, m) { const w = Math.sin(t * 14) * 5 * m; for (const s of [-1, 1]) { ell(x, -2 + w * s, s * 13, 9, 6.4); x.fillStyle = "#3b2a22"; x.fill(); out(x, 2); } ell(x, -3, 0, 19, 23); x.fillStyle = lg(x, 0, -22, 0, 22, "#ffffff", "#d9d2c4"); x.fill(); out(x, 2.8); x.beginPath(); x.moveTo(12, -11); x.lineTo(15, 0); x.lineTo(12, 11); x.lineTo(4, 7); x.lineTo(4, -7); x.closePath(); x.fillStyle = "#d5261c"; x.fill(); out(x, 2); x.save(); x.translate(15, 21); x.rotate(-.1 + Math.sin(t * 5) * .04); rr(x, 0, -2.6, 27, 5.2, 2.6); x.fillStyle = "#9b5f2e"; x.fill(); out(x, 2); x.beginPath(); x.moveTo(25, -9); x.lineTo(45, -11); x.quadraticCurveTo(48, 0, 45, 11); x.lineTo(25, 9); x.closePath(); x.fillStyle = lg(x, 25, -10, 45, 10, "#f7f9fa", "#9ea6ad"); x.fill(); out(x, 2.4); ell(x, 4, 0, 6.4, 6); x.fillStyle = "#f2c193"; x.fill(); out(x, 2); x.restore(); ell(x, 13, -20, 6.4, 6); x.fillStyle = "#f2c193"; x.fill(); out(x, 2); ell(x, 3, 0, 16, 16.500); x.fillStyle = rg(x, 8, -5, 2, 20, "#ffdcb4", "#eeb584"); x.fill(); out(x, 2.6); for (const s of [-1, 1]) { ell(x, 11.500, s * 5.6, 2.3, 3); x.fillStyle = INK; x.fill(); x.beginPath(); x.moveTo(15.500, s * 3); x.quadraticCurveTo(19, s * 5, 16, s * 10.500); out(x, 3.2); } x.save(); x.translate(-8, 0); for (const [a, b, r] of [[-7, -9, 9.500], [-7, 9, 9.500], [-13, 0, 10.500], [-1, -7, 8], [-1, 7, 8], [-5, 0, 11]]) { ell(x, a, b, r, r); x.fillStyle = "#fffdf8"; x.fill(); out(x, 2.3); } for (const [a, b, r] of [[-7, -8, 8], [-7, 8, 8], [-12, 0, 9], [-3, 0, 11]]) { ell(x, a, b, r, r); x.fillStyle = rg(x, a + 2, b - 3, 1, r, "#ffffff", "#ece6da"); x.fill(); } x.restore(); },
  bottle(x, t, m) { const w = Math.sin(t * 15) * 5 * m; for (const s of [-1, 1]) { ell(x, -4 + w * s, s * 12, 8.500, 6); x.fillStyle = "#e9e3d3"; x.fill(); out(x, 2); x.save(); x.translate(9, s * 21); x.rotate(-w * .04 * s); rr(x, -7, -4, 18, 8, 4); x.fillStyle = "#1c7a48"; x.fill(); out(x, 2, "#0a3a20"); ell(x, 12, 0, 5.6, 5.6); x.fillStyle = "#fff"; x.fill(); out(x, 2); x.restore(); } ell(x, -1, 0, 22, 22); x.fillStyle = rg(x, 5, -8, 2, 27, "#5fd08c", "#1f8a50", "#0f5a32"); x.fill(); out(x, 2.8, "#0a3a20"); x.beginPath(); x.arc(-1, 0, 16.500, 3.5, 4.8); out(x, 3.6, "rgba(255,255,255,.55)"); ell(x, -7, 0, 11, 11); x.fillStyle = rg(x, -5, -3, 1, 12, "#3bb070", "#156a3c"); x.fill(); out(x, 2.2, "#0a3a20"); x.save(); x.translate(-7, 0); x.scale(.56, .56); put(x, capS(), 0, 0); x.restore(); for (const s of [-1, 1]) { ell(x, 11, s * 7.5, 4.8, 5.4); x.fillStyle = "#fff"; x.fill(); out(x, 1.8, "#0a3a20"); ell(x, 12.800, s * 7.5, 2.4, 2.8); x.fillStyle = "#10130f"; x.fill(); } x.beginPath(); x.arc(14, 0, 4, -1.1, 1.1); out(x, 2, "#0a3a20"); for (const s of [-1, 1]) { ell(x, 9, s * 14, 3, 2.2); x.fillStyle = "rgba(255,130,110,.8)"; x.fill(); } },
  chop(x, t, m) { const w = Math.sin(t * 15) * 5 * m; x.save(); x.rotate(.0); for (const s of [-1, 1]) { x.save(); x.translate(-13, s * 2); x.rotate(Math.PI + s * .42); rr(x, -4, -2.4, 40, 4.8, 2); x.fillStyle = lg(x, 0, 0, 36, 0, "#d79a58", "#d79a58", "#c4201a"); x.fill(); out(x, 2); x.restore(); ell(x, -2 + w * s, s * 13, 8.500, 6); x.fillStyle = "#2f4f86"; x.fill(); out(x, 2); } x.restore(); for (const s of [-1, 1]) { x.save(); x.translate(12, s * 19); ell(x, 0, 0, 6, 5.6); x.fillStyle = "#f2c193"; x.fill(); out(x, 2); rr(x, -3, -2, 27, 3.6, 1.8); x.fillStyle = "#e0a864"; x.fill(); out(x, 1.7); x.restore(); } ell(x, -1, 0, 21, 21.500); x.fillStyle = rg(x, 5, -7, 2, 27, "#fbfcff", "#dfe5ee", "#a9b6ca"); x.fill(); out(x, 2.8); x.beginPath(); x.arc(-1, 0, 18.200, 0, TAU); out(x, 2.4, "#2a5ba8"); ell(x, -4, 0, 14, 14.500); x.fillStyle = rg(x, -2, -4, 1, 16, "#ffffff", "#f1e9d8"); x.fill(); out(x, 1.6, "#c9b896"); const r = rng(6); for (let i = 0; i < 22; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 11.500; ell(x, -4 + Math.cos(a) * q, Math.sin(a) * q, 2.4, 1.2, r() * 3); x.fillStyle = r() < .5 ? "#fff" : "#e8dcc2"; x.fill(); } ell(x, -7, -2, 3, 3); x.fillStyle = "#e0321f"; x.fill(); x.beginPath(); x.arc(-1, 0, 19.500, -1.05, 1.05); out(x, 6.4, "#d5261c"); ell(x, 18, 0, 3.6, 3.6); x.fillStyle = "#ffcf33"; x.fill(); out(x, 1.5); for (const s of [-1, 1]) { ell(x, 13.500, s * 8, 2.7, 3.5); x.fillStyle = INK; x.fill(); ell(x, 14.300, s * 8 - 1, 1, 1); x.fillStyle = "#fff"; x.fill(); } },
};
export function drawFighter(x, f, t, { a = 0, s = 1, m = 0, flash = 0 } = {}) { x.save(); x.scale(s, s); const fl = Math.cos(a) < 0 ? -1 : 1; x.save(); x.rotate(a); x.scale(1, fl); x.translate(0, Math.sin(t * 15) * m * .8); F[f](x, t, m); x.restore(); if (flash > 0) { x.globalCompositeOperation = "source-atop"; } x.restore(); }

// ═════ 熱炒大亂鬥 ═════
// 角色和名字先畫成圖再貼。每格重畫十二個角色，舊手機會掉到二十幾格
export const poseS = (f, m, i) => sprite("f" + f + m + "_" + i, 124, 104, x => drawFighter(x, f, i / 8 * TAU / (m ? 15 : 5), { m }), 2.4);
// 轉播取存活者的外框，散開時立即拉遠，靠攏才緩慢推近。
export function frameArena(cam, rows, at, W, H, dt, calm) {
  const all = Math.min(W / (A.W + 140), H / (A.H + 240));
  let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
  for (const row of rows) if (!row[6]) {
    const [x,y] = at(row[0]);
    l = Math.min(l,x); r = Math.max(r,x); t = Math.min(t,y); b = Math.max(b,y);
  }
  if (calm || l > r) { cam.x = A.W / 2; cam.y = A.H / 2; cam.z = all; return; }
  const k = 1 - .016 ** dt;
  cam.x = lerp(cam.x, (l+r)/2, k);
  cam.y = lerp(cam.y, (t+b)/2 - 45, k);
  const width = 2 * Math.max(cam.x-l, r-cam.x) + 300;
  const height = 2 * Math.max(cam.y-t, b-cam.y) + 330;
  const goal = clamp(Math.min(W/width, H/height), all, 1);
  cam.z = Math.min(goal, lerp(cam.z || all, goal, k));
}
// 先畫完場景，再一起排血量、彈藥與分數。
export function arenaLabels(e, gunHP = 0) {
  const gun = !!gunHP, maxHP = gunHP || A.HP;
  const place = tagLayout(), rows = [];
  let target, previous, until = 0;
  return {
    lock(id, time) { target = id; until = time + .5; },
    add(b, q, mine, side, mate, special) {
      rows.push({id:b[0], b, q, mine, side, mate, special});
    },
    draw(x, W, H, cx, cy, z, time, ammo, dry, face, aiming) {
      const used = [{x:W/2,y:0,w:W/2,h:gun && W<H ? e.g.nt===3 ? 121 : 91 : 69}];
      const me = rows.find(p => p.mine), big = e.sess.screen, scale = e.tv ? 1.85 : big ? 1.6 : 1;
      if (!big) {
        used.push({x:60,y:100,w:60,h:60});
        if (gun) used.push({x:W-54,y:W>H?52:e.g.nt===3?150:112,w:54,h:54});
        if (!e.see) {
          used.push({x:84,y:H-90,w:73,h:88},{x:W-84,y:H-90,w:73,h:88});
          used.push({x:W-(H<460?194:gun?74:92),y:H-(H<460?63:232),w:40,h:40});
          if (!gun) used.push({x:W-190,y:H-(H<460?170:156),w:40,h:40});
        }
      }
      let focus, best = Infinity;
      for (const p of rows) {
        const q = p.q;
        p.x = W/2+(q.x-cx)*z; p.y = H/2+(q.y-cy)*z;
        p.visible = p.x>=0 && p.x<=W && p.y>=0 && p.y<=H;
        if (!p.visible) continue;
        used.push({x:p.x,y:p.y-(gun?21:4)*z,w:35*z,h:(gun?58:39)*z});
        if (!me || p.mine || p.mate || p.b[7]) continue;
        const dx=q.x-me.q.x, dy=q.y-me.q.y;
        const angle=aiming ? Math.atan2(dy,dx)-face : 0;
        const cost = time<until && p.id===target ? -Infinity :
          Math.hypot(dx,dy)+(aiming ? (1-Math.cos(angle))*1400 : 0)-(p.id===previous ? 18 : 0);
        if (cost<best) { best=cost; focus=p; }
      }
      previous=focus?.id;
      for (const p of rows) p.rank=p.mine?4:p===focus?3:p.special?2:0;
      rows.sort((a,b)=>b.rank-a.rank || (a.id<b.id?-1:1));
      for (const p of rows) {
        if (!p.visible) continue;
        const {id,b,mine,side,special} = p, major=p.rank>=2;
        const name=mine?"你":[...e.c.raw(id)].slice(0,big?5:3).join("");
        const size=mine?16:13, extra=special && gun ? 28 : 0;
        const w=Math.max(mine?60:46,[...name].length*size+21+(gun?0:18+String(b[8]).length*8)+extra)*scale;
        const h=((mine?19:15)+(special&&!gun?9:0))*scale, up=(gun?81:44)*z+h, down=41*z+h;
        const spot=place(id,used,W,H,p.x,p.y,w/2+2,h,major ? [-up,down,-up-2*h-3,down+2*h+3,-up-4*h-6] : [-up,down],major);
        const markY=p.y-9*z;
        if (!spot) {
          teamMark(x,p.x,markY,side,4*scale,mine?"#ffcf33":undefined);
          continue;
        }
        const a=spot.x, y=spot.y;
        x.beginPath(); x.moveTo(a,y); x.lineTo(p.x,markY);
        x.strokeStyle=mine?"#ffcf33":"#fff3dcb0"; x.lineWidth=mine?2:1; x.stroke();
        teamMark(x,p.x,markY,side,(mine?6:4)*scale,mine?"#ffcf33":undefined);
        p.spot=spot; p.width=w; p.name=name; p.size=size;
      }
      // 連線放在下層，不能穿過文字。
      for (const p of rows) {
        if (!p.spot) continue;
        const {b,q,mine,side,special,name,size,width:w}=p;
        x.save(); x.translate(p.spot.x,p.spot.y); x.scale(scale,scale);
        const half=w/(2*scale), top=mine?-17:-13, bar=half*2-8, hp=q.hv/maxHP;
        const focusOn=p===focus, mode=special?2:focusOn?1:0;
        const key="plate:"+side+":"+size+":"+half+":"+mode+":"+gun+":"+name;
        const plate=sprite(key,2*half+4,-2*top+(!gun&&special?22:4),x=>{
          rr(x,-half,top,half*2,-2*top,6); x.fillStyle=mine?"#ffcf33":"#31170ff5"; x.fill();
          if (focusOn || special) { x.lineWidth=1.5; x.strokeStyle=special?"#ffcf33":"#fff3dc"; x.stroke(); }
          if (!gun && special) {
            x.beginPath(); x.moveTo(-7,top-1); x.lineTo(-8,top-8); x.lineTo(-3,top-5);
            x.lineTo(0,top-10); x.lineTo(3,top-5); x.lineTo(8,top-8); x.lineTo(7,top-1);
            x.fillStyle="#ffcf33"; x.fill();
          }
          const text=mine?INK:"#fff3dc";
          teamMark(x,9-half,-4,side,4.6);
          txt(x,name,16-half,-4,size,text,{w:900,f:BODY,a:"left"});
        },2);
        put(x,plate,0,0);
        if (!gun) {
          put(x,capS(),half-10-String(b[8]).length*8,-4,.43);
          label(x,String(b[8]),half-4,-4,13,mine?INK:"#ffcf33",{w:900,f:BODY,a:"right"});
        } else if (special) special(x,half-15,-3);
        const y0=mine?5:4;
        x.fillStyle=mine?"#6c4627":"#755041"; x.fillRect(4-half,y0,bar,5);
        const health=clamp(hp,0,1);
        if (q.hp>q.hv) { x.fillStyle="#fff3dc"; x.fillRect(4-half,y0,bar*clamp(q.hp/maxHP,0,1),5); }
        x.fillStyle=mine||p.mate?"#55cb84":"#ff7055"; x.fillRect(4-half,y0,bar*health,5);
        if (mine) {
          const n=ammo(), parts=gun?1:A.AMMO;
          x.fillStyle=dry?"#bb2117":INK;
          if (n<=0) { x.fillStyle=dry?"#bb2117":"#967320"; x.fillRect(4-half,12,bar,2); }
          for(let k=0;k<parts;k++) x.fillRect(4-half+k*bar/parts,12,(bar/parts-1)*clamp(n-k,0,1),3);
        }
        x.restore();
      }
      rows.length=0;
      return used;
    }
  };
}
// 只用球場外的空間，鏡頭拉近時讓位。
export function tvSides(x, W, H, z, title, rule, status, detail) {
  const margin = (W - (A.W + 120) * z) / 2;
  if (margin < 206 || H < 440) return;
  const X = margin / 2, y = H * .55;
  for (const a of [X, W - X]) {
    x.fillStyle = "#d5261c";
    x.fillRect(a - 58, y - 61, 116, 5);
  }
  label(x, title, X, y - 19, 35, "#ffcf33");
  label(x, rule, X, y + 24, 24, "#fff3dc");
  label(x, status, W - X, y - 19, 32, "#ffcf33");
  label(x, detail, W - X, y + 24, 24, "#fff3dc");
}
export function scoreStrip(x, e, rows, draw) {
  if (!e.tv) { rows.forEach(draw); return; }
  x.save();
  x.translate(0,-48);
  x.scale(1.8,1.8);
  rows.forEach(draw);
  x.restore();
}
export const TVN = 27, tvName = n => [...n].length > 5 ? [...n].slice(0, 4).join("") + "…" : n, tvZ = (z, fan) => Math.max(1, (fan ? 15.5 : 24) / (TVN * z));
export const nameS = (n, c, s = 19) => sprite("n" + s + c + n, [...n].length * s + 26, s + 14, x => txt(x, n, 0, 1, s, c, { w: 900, f: BODY, o: "rgba(28,10,4,.9)", lw: 5 }), 2);
const lerpA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const STREAK = ["", "", "二連倒", "三連倒", "四連倒", "擋不住了"];
function brawl(e) {
  const plates = arenaLabels(e);
  const fx = e.fx, me = e.me, buf = [], play = new Playout(), key = {}, move = {}, hurtT = {}, late = [], shots = new Shots(me, A.flyShot, A.R), crowd = new Crowd(), born = {}, fly = [], feed = [], map = e.g.map || 0, floor = (A.use(map), floorTex(map)), wallS = A.MAP.w.map((w, i) => crateTex(w, i)), WL = A.MAP.w;
  let lag = 0, P = null, my = null, joy = null, aim = null, cam = { x: A.W / 2, y: A.H / 2 }, look = [0, 0], T = 0, rec = 0, face = 0, trails = [], left = A.MATCH, capPop = 0, caps = [], items = [], tag = 0, pend = [], down = 0, wasUp = false, supPop = 0, banner = null, kick = [0, 0], lastTick = 99, supAt = [0, 0], killer = null, queued = null, skT = -9, plus = 0, skQ = -9, skAt = [0, 0], puds = [];
  const send = m => e.sess.live(m), foe = b => b[10] !== my?.[10], raw = id => e.c.raw(id), body = id => buf[buf.length - 1]?.b.find(q => q[0] === id);
  const ammo = () => my ? Math.min(A.AMMO, my[5] + plus) - pend.length : 0;
  // 畫面上那個人現在的位置
  const at = id => id === me && P && !down ? [P.x, P.y] : move[id] ? [move[id].x, move[id].y] : (q => q ? [q[1], q[2]] : [0, 0])(body(id));
  const apply = m => {
    if (m.k !== "brawl") return; const now = performance.now(); play.push(m.at, now); buf.push(m); if (buf.length > 40) buf.shift(); if (m.c) { caps = m.c; const ids = new Set(caps.map(c => c[0])); for (const c of caps) born[c[0]] ??= T; for (const k in born) if (!ids.has(+k) && !items.some(c => c[0] === +k)) delete born[k]; }
    if (m.i) { for (const c of m.i) born[c[0]] ??= T; items = m.i; } if (left > A.RUSH && m.l <= A.RUSH && m.l > 0) { banner = { t: "最後十五秒", s: "瓶蓋掉得更快", l: 2 }; sfx("go"); } left = m.l; puds = (m.p || []).map(p => ({ x: p[1], y: p[2], r: p[3], tm: p[4], t: p[5], f: p[6] })); if (plus && (m.b.find(q => q[0] === me)?.[19] > 0 || T - skT > .6)) plus = 0; const b = m.b.find(q => q[0] === me);
    if (b) { my = b; if (!P) { P = new Walker(b); cam = { x: b[1], y: b[2] }; } down = b[6]; if (down > 0) { queued = null; P.warp(b[1], b[2]); wasUp = false; joy && (joy.x0 = joy.x, joy.y0 = joy.y); } else { if (!wasUp) { P.warp(b[1], b[2]); wasUp = true; } play.echo(P.ack(b, now)); if (!b[14] && P.b.spin < .7) P.b.spin = 0; } pend = pend.filter(p => p > b[15]); }
    // 自己打出去的馬上有反應；別人的動作等畫面播到那一刻才演
    let last = null; for (const v of m.e) { if (v[0] === "s") { if (v[2] !== me) addShot(v, m.at); else shots.link(v[1], v[9], v[10]); }
      else if (v[0] === "x") shots.end(v[1], v[2], v[3]);
      else if (v[0] === "hit") { last = shots.confirm(v, m); if (!v[5] && v[4] === me) last.now = 1; }
      else if (v[0] === "ko" && last?.id === v[1]) last.ko = v; // 倒下要等那一下真的打到
      else if (v[0] === "boom") {} else if (v[1] === me) event(v, m); else late.push([m.at, v, m]); }
  };
  const addShot = (v, t) => { const [, i, o, k, a, b, c, d, L, , n] = v, F = A.FIGHTERS[body(o)?.[9] || "shrimp"], w = k === "w"; shots.add(k === "l" ? { i, o, k, x0: a, y0: b, x: c, y: d, T: L, rad: F.rad || 86 } : { i, o, k, x: a, y: b, vx: Math.cos(c) * (w ? 430 : F.spd), vy: Math.sin(c) * (w ? 430 : F.spd), d: 0, rad: w ? 62 : F.rad, range: w ? 720 : k === "c" ? 540 : F.range, thru: w }, t); if (n === 0) late.push([t, ["snd", k], null]); };
  const splash = (s, X, Y) => fx.burst(X, Y, s.k === "w" ? 16 : 6, { c: s.k === "c" ? ["#f2cf95", "#c4201a"] : ["#dff4ff", "#8fd8ff"], v: s.k === "w" ? 240 : 120, l: .28, s: 6 });
  const boomFx = (X, Y) => { fx.ring(X, Y, 100, "#fff6dc", .34, 14); fx.burst(X, Y, 16, { c: ["#fff6dc", "#f5b83a"], v: 300, l: .5, s: 11 }); fx.burst(X, Y, 10, { k: "tri", c: ["#2f9e5b", "#7fdca4"], v: 330, l: .5, s: 9 }); const d = P ? Math.hypot(P.x - X, P.y - Y) : 999; if (d < 700) sfx("smash"); if (d < 260) fx.shake(6); };
  const event = (v, m) => {
    if (v[0] === "snd") sfx(v[1] === "l" ? "throw" : "shoot", .5);
    if (v[0] === "hit") { if (!v[5]) { const t = trails.filter(t => t.id === v[4]).pop(), [a, b] = at(v[1]), [c, d] = at(v[4]); if (t) { t.seen.set(v[1],Infinity); t.r = Math.min(290, Math.hypot(a - c, b - d) - 8); } } const [X, Y] = at(v[1]), big = v[2] >= 28; hurtT[v[1]] = .15; fx.burst(X, Y, big ? 14 : 8, { c: ["#fff", "#ffd23f", "#ff7a4a"], v: 330, l: .3, s: 6, a: v[3], w: 1.7 }); fx.ring(X, Y, big ? 62 : 44, "#fff", .16, 8); fx.pop(v[2] ? String(v[2]) : "擋", X + (Math.random() - .5) * 26, Y - 50, v[1] === me ? "#ff8a70" : v[4] === me ? "#ffe27a" : "#fff", big ? 40 : 31); if (v[1] === me) { e.feel.impact(true); fx.shake(big ? 13 : 8); kick = [Math.cos(v[3]) * 14, Math.sin(v[3]) * 14]; buzz(35); sfx("hit"); } else if (v[4] === me) { e.feel.impact(false); fx.shake(big ? 7 : 4); buzz(12); sfx("hit"); } }
    if (v[0] === "ko") { const [X, Y] = at(v[1]); fx.burst(X, Y, 34, { c: ["#fff", "#ffd23f", "#ff7a4a", "#d5261c"], v: 460, l: .7, s: 10 }); fx.burst(X, Y, 12, { k: "smoke", c: "#fff3dc", v: 150, s: 26, l: .7 }); fx.ring(X, Y, 130, "#fff", .4, 12); sfx("ko"); feed.unshift({ a: v[2], b: v[1], streak: v[2] === me && STREAK[Math.min(5, v[3])], l: 3.4 }); feed.length = Math.min(3, feed.length); if (v[1] === me) { killer = v[2]; fx.shake(20); fx.stop = .1; buzz([60, 30, 90]); } if (v[2] === me) { fx.shake(14); fx.stop = .08; buzz([40, 20, 60]); } }
    if (v[0] === "sk" && v[1] !== me) skFx(v[1], v[2]);
    if (v[0] === "swing" && v[1] !== me) swingFx(v[1], v[2]);
    if (v[0] === "sup" && v[1] !== me) { const [X, Y] = at(v[1]); fx.ring(X, Y, 110, "#ffcf33", .4, 10); fx.pop(A.FIGHTERS[body(v[1])?.[9]]?.s || "", X, Y - 74, "#ffcf33", 34); }
    if (v[0] === "cap") { fly.push({ x: v[2], y: v[3], id: v[1], l: 0 }); if (v[1] === me) { sfx("coin"); e.feel.score(); capPop = 1; } }
    if (v[0] === "item") { const c = ITC[v[2]], mine = v[1] === me; items = items.filter(q => q[2] !== v[3] || q[3] !== v[4]); fx.ring(v[3], v[4], 74, c, .35, 9); fx.burst(v[3], v[4], 12, { c: [c, "#fff"], v: 260, l: .45, s: 7 }); fx.pop(A.ITEMS[v[2]][mine ? 1 : 0], v[3], v[4] - 56, c, mine ? 36 : 24); if (mine) { sfx("perfect", v[2] * 3); buzz([15, 25, 35]); if (v[2] === 1 && P) P.b.fast = 6; } }
    if (v[0] === "brk") { const [X, Y] = at(v[1]); fx.burst(X, Y, 14, { k: "tri", c: ["#f6fafc", "#aebcc5"], v: 320, l: .5, s: 9 }); if (v[1] === me) { fx.pop("鍋蓋破了", X, Y - 80, "#d6e4ec", 24); fx.shake(6); } sfx("plate", 2); }
    if (v[0] === "up") { const [X, Y] = v[1] === me && P ? [P.x, P.y] : at(v[1]); fx.ring(X, Y, 90, "#ffcf33", .5, 8); if (v[1] === me) { sfx("join"); killer = null; } }
  };
  const skFx = (id, a) => { const [X, Y] = at(id), f = body(id)?.[9], F = A.FIGHTERS[f]; if (!F) return; fx.pop(F.k, X, Y - 74, "#bfe6f3", 28); if (f === "wok") { fx.ring(X, Y, 70, "#e8ecef", .3, 9); sfx("plate"); } else if (f === "bottle") sfx("throw"); else { fx.burst(X, Y + 10, 10, { k: "smoke", c: "#fff3dc", v: 130, s: 16, l: .4, a: a + Math.PI, w: 1.2 }); sfx("whoosh"); } };
  const skill = () => {
    if (!e.live() || !P || down > 0 || !my) return; const F = A.FIGHTERS[my[9]]; if (T - skT < .5 || my[19] > 0) { if (T - skT >= .5 && my[19] <= .35) skQ = T; /* 差一點點就好：先記著，好了馬上放 */ return sfx("tick"); } skT = T; skQ = -9; if (my[9] === "chop") plus = 1;
    const foes = (buf[buf.length - 1]?.b || []).filter(o => foe(o) && !o[6]).map(o => ({ x: move[o[0]]?.x ?? o[1], y: move[o[0]]?.y ?? o[2] })), [mx, my1] = stickNow(); let [a, d] = A.skillAim({ f: my[9], x: P.x, y: P.y, a: face }, foes, mx, my1); a = Math.round(Math.atan2(Math.sin(a), Math.cos(a)) * 1000) / 1000; send({ k: "s", a, d: Math.round(d) });
    if (A.SKDASH[my[9]]) { P.b.dash = A.SKDASH[my[9]]; P.b.da = a; } buzz(22); skFx(me, a);
  };
  const stickNow = () => { let x = joy ? (joy.x - joy.x0) / 44 : 0, y = joy ? (joy.y - joy.y0) / 44 : 0; if (Math.hypot(x, y) < .2) x = y = 0; return [x + (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0), y + (key.KeyS || key.ArrowDown ? 1 : 0) - (key.KeyW || key.ArrowUp ? 1 : 0)]; };
  const spun = new Map();
  function brushArc(seen, X, Y, a, lo, hi, radius, repeat) {
    if (!my || down || !e.live()) return;
    for (const b of buf[buf.length-1].b) {
      const id = b[0], q = move[id];
      if (!q || b[10] === my[10] || b[6] || b[7] || seen.get(id) > T) continue;
      const p = bladePoint(X,Y,a,lo,hi,radius,q.x,q.y);
      if (p) { seen.set(id,T+repeat); fx.glance(p[0],p[1],true); }
    }
  }
  const swingFx = (id, a) => { trails.push({ id, a, l: .24, r: 0, seen: new Map() }); sfx("swing"); };
  const shoot = (a, d, sup) => {
    if (!e.live() || !P || down > 0 || !my) return; if (P.b.cd > 0) { queued = [a, d, sup, performance.now()]; return; } if (sup ? my[13] < 1 || performance.now() - supPop < 900 : ammo() < 1) { lastTick = 0; return sfx("tick"); }
    const f = my[9], F = A.FIGHTERS[f], foes = (buf[buf.length - 1]?.b || []).filter(o => foe(o) && !o[6] && !o[7]).map(o => { const z = move[o[0]]; return { id:o[0], x: z?.x ?? o[1], y: z?.y ?? o[2], vx: z?.vx || 0, vy: z?.vy || 0 }; });
    if (a === null) { const t = A.autoAim({ f, x: P.x, y: P.y }, foes, sup, o => plates.lock(o.id,T)); a = t ? t[0] : face; d = t ? t[1] : F.range; } a = Math.round(a * 1000) / 1000; tag = tag % 9e5 + 1; send({ k: "f", a, d: Math.round(d || F.range), s: tag, u: sup ? 1 : 0, l: Math.round(lag) });
    rec = 1; face = a; P.b.cd = A.CD; if (sup) { supPop = performance.now(); fx.ring(P.x, P.y, 120, "#ffcf33", .4, 12); fx.pop(F.s, P.x, P.y - 80, "#ffcf33", 40); fx.shake(9); buzz(40); sfx("whoosh"); } else pend.push(tag);
    if (F.arc) { if (sup) P.b.spin = 1; else { P.b.dash = F.dash; P.b.da = a; swingFx(me, a); } return; }
    A.volley(f, P.x, P.y, a, d, sup).forEach((s, n) => shots.mine(s, tag, n)); sfx(F.lob ? "throw" : "shoot"); if (!F.lob) fx.burst(P.x + Math.cos(a) * 34, P.y + Math.sin(a) * 34 - 8, 5, { c: "#fff6dc", v: 160, l: .16, s: 6, a, w: .8 });
  };
  const pt = v => { const b = e.el.getBoundingClientRect(); return [v.clientX - b.left, v.clientY - b.top]; };
  e.on("pointerdown", v => { v.preventDefault(); try { e.el.setPointerCapture(v.pointerId); } catch {} const [X, Y] = pt(v), sup = Math.hypot(X - supAt[0], Y - supAt[1]) < 46; if (Math.hypot(X - skAt[0], Y - skAt[1]) < 40) return skill(); if (X < e.W * .5 && !joy) joy = { id: v.pointerId, x0: X, y0: Y, x: X, y: Y }; else if (!aim) aim = { id: v.pointerId, x0: X, y0: Y, x: X, y: Y, sup }; });
  e.on("pointermove", v => { const [X, Y] = pt(v); for (const s of [joy, aim]) if (s?.id === v.pointerId) { s.x = X; s.y = Y; if (s === joy) { const d = Math.hypot(X - s.x0, Y - s.y0); if (d > 42) { s.x0 += (X - s.x0) * (1 - 42 / d); s.y0 += (Y - s.y0) * (1 - 42 / d); } } } });
  const up = v => { if (joy?.id === v.pointerId) joy = null; if (aim?.id === v.pointerId) { if (v.type === "pointerup") [aim.x, aim.y] = pt(v); const dx = aim.x - aim.x0, dy = aim.y - aim.y0, d = Math.hypot(dx, dy); if (v.type === "pointerup") shoot(d > 16 ? Math.atan2(dy, dx) : null, d > 16 ? clamp(d / 85, .15, 1) * A.FIGHTERS[my?.[9] || "shrimp"].range : undefined, aim.sup); aim = null; } }; e.on("pointerup", up); e.on("pointercancel", up); e.on("lostpointercapture", up);
  const kd = v => { if (e.see) return; if (v.type === "keydown" && v.repeat) return; key[v.code] = v.type === "keydown"; if (v.type === "keydown" && v.code === "Space") { v.preventDefault(); shoot(null); } if (v.type === "keydown" && v.code === "KeyE") shoot(null, undefined, true); if (v.type === "keydown" && v.code === "KeyQ") skill(); }, blur = () => { for (const k in key) key[k] = false; joy = aim = queued = null; }; addEventListener("keydown", kd); addEventListener("keyup", kd); addEventListener("blur", blur);
  const aimShape = (x, f, a, d, sup) => {
    const F = A.FIGHTERS[f]; x.save(); x.translate(P.x, P.y); x.fillStyle = sup ? "rgba(255,207,51,.3)" : "rgba(255,243,220,.26)"; x.strokeStyle = sup ? "rgba(255,207,51,.9)" : "rgba(255,243,220,.75)"; x.lineWidth = 3;
    if (F.lob) { const r = clamp(d / 85, .15, 1) * F.range, X = Math.cos(a) * r, Y = Math.sin(a) * r; ell(x, X, Y, F.rad + (sup ? 100 : 0), F.rad + (sup ? 100 : 0)); x.fill(); x.stroke(); x.setLineDash([12, 10]); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(X / 2, Y / 2 - 130, X, Y); x.stroke(); }
    else if (F.arc) { if (sup) ell(x, 0, 0, 170, 170); else { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, F.range, a - F.arc, a + F.arc); x.closePath(); } x.fill(); x.stroke(); }
    else { const n = f === "chop" ? sup ? 9 : 3 : 1, rad = sup && n === 1 ? 62 : F.rad, R = sup ? n === 1 ? 720 : 520 : F.range; for (let i = 0; i < n; i++) { x.save(); x.rotate(a + (i - (n - 1) / 2) * (F.spread || 0)); rr(x, 30, -rad, R - 30, rad * 2, rad); x.fill(); if (n === 1) x.stroke(); x.restore(); } } x.restore();
  };
  const shotDraw = (x, s, X, Y, h) => {
    if (s.k === "l") { ell(x, X, Y, 15, 8); x.fillStyle = "rgba(20,5,0,.35)"; x.fill(); put(x, bottleS(), X, Y - h, 1.05, T * 17); return; } ell(x, X, Y + 12, s.k === "w" ? 50 : 14, s.k === "w" ? 22 : 6); x.fillStyle = "rgba(20,5,0,.22)"; x.fill();
    if (s.k === "c") return put(x, sprite("stick", 54, 10, q => { rr(q, -25, -2.6, 50, 5.2, 2.6); q.fillStyle = lg(q, -25, 0, 25, 0, "#c4201a", "#e3ad68", "#f2cf95"); q.fill(); out(q, 1.6); }), X, Y - 8, 1, s.a);
    put(x, sprite("bubble", 48, 48, q => { ell(q, 0, 0, 20, 20); q.fillStyle = rg(q, -5, -6, 2, 22, "rgba(255,255,255,.95)", "rgba(150,225,255,.75)", "rgba(40,140,210,.85)"); q.fill(); out(q, 2.4, "#0e5f94"); ell(q, -7, -8, 5, 3.4, -.6); q.fillStyle = "#fff"; q.fill(); }), X, Y - 8, (s.k === "w" ? 3.1 : 1) * (1 + Math.sin(T * 26) * .05)); if (fx.emit(21.0)) fx.add({ x: X, y: Y - 8, s: s.k === "w" ? 11 : 5, c: "rgba(190,238,255,.8)", l: .3, vy: -20 });
  };
  const warn = (x, X, Y, r, k, foeS) => { ell(x, X, Y, r, r); x.fillStyle = foeS ? `rgba(213,38,28,${.12 + k * .3})` : "rgba(255,243,220,.16)"; x.fill(); x.strokeStyle = foeS ? "rgba(255,120,80,.9)" : "rgba(255,243,220,.55)"; x.lineWidth = 4; x.stroke(); ell(x, X, Y, r * k, r * k); x.stroke(); };
  return {
    off: [e.sess.on("w", apply)], end() { removeEventListener("keydown", kd); removeEventListener("keyup", kd); removeEventListener("blur", blur); },
    step(x, dt, W, H) {
      const rt = e.raw || dt, now = performance.now(); T += dt; rec = Math.max(0, rec - rt * 6); capPop = Math.max(0, capPop - dt * 4); lastTick += rt; for (const k of [0, 1]) kick[k] *= .0006 ** rt;
      let mx = 0, my1 = 0; if (joy) { mx = (joy.x - joy.x0) / 44; my1 = (joy.y - joy.y0) / 44; const d = Math.hypot(mx, my1); if (d < .2) mx = my1 = 0; else { const k = Math.min(1, (d - .2) / .7) / d; mx *= k; my1 *= k; } }
      mx += (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0); my1 += (key.KeyS || key.ArrowDown ? 1 : 0) - (key.KeyW || key.ArrowUp ? 1 : 0); const ml = Math.hypot(mx, my1); if (ml > 1) { mx /= ml; my1 /= ml; } const go = e.live();
      if (P && go && !down) { P.b.wet = A.inPud(puds, P.x, P.y, my[10]); if (T - skQ < .5 && !(my[19] > 0)) skill(); const o = P.step(mx, my1, now, rt); if (o) send(o); if (queued && P.b.cd <= 0) { const q = queued; queued = null; if (now - q[3] < 420) shoot(q[0], q[1], q[2]); } if (ml > .15 && P.b.cd <= 0) face = lerpA(face, Math.atan2(my1, mx), 1 - .000001 ** rt); }
      const tm = play.time(now, rt), sv = play.ahead(now); lag = tm === null ? 0 : sv - tm; const S = tm === null ? null : between(buf, tm), L = buf[buf.length - 1];
      while (late.length && tm !== null && late[0][0] <= tm) { const [, v, m] = late.shift(); event(v, m); }
      if (S) for (const b of S.b.b) {
        const a = S.a.b.find(q => q[0] === b[0]) || b, mine = b[0] === me && P, [cx0, cy0] = mine ? [P.x, P.y] : crowd.at(b[0], a, b, S.k, rt); let X = cx0, Y = cy0, an = lerpA(a[3], b[3], Math.min(1, S.k)); if (mine) { X = P.x; Y = P.y; an = face; }
        const q = move[b[0]] ||= { x: X, y: Y, m: 0, vx: 0, vy: 0, a: an, ph: Math.random() * 8, hp: b[4] }, vx = (X - q.x) / Math.max(rt, .004), vy = (Y - q.y) / Math.max(rt, .004); if (Math.hypot(X - q.x, Y - q.y) > 150) { q.vx = q.vy = 0; } else { const k = 1 - .00002 ** rt; q.vx = lerp(q.vx, vx, k); q.vy = lerp(q.vy, vy, k); }
        const sp = Math.hypot(q.vx, q.vy) / A.SPEED; q.m = lerp(q.m, clamp(sp, 0, 1.2), 1 - .0001 ** rt); q.ph += rt * (q.m > .12 ? 11 * Math.max(.45, q.m) : 4); q.x = X; q.y = Y; q.a = an; const hv = clamp((mine ? my[4] : b[4]) + shots.hp(b[0], mine ? Infinity : S.b.at), 0, A.HP); q.hv = hv; q.hp = hv > q.hp ? hv : lerp(q.hp, hv, 1 - .004 ** rt);
      }
      // 子彈：碰到人才演扣血
      if (S) for (const [k, s, h, X, Y] of shots.step(rt, tm, sv, S.b.b.map(b => b[0]), id => { const b = S.b.b.find(q => q[0] === id); return !b || (id === me ? down > 0 : b[6] > 0) && !shots.dying(id) ? null : at(id); }, (o, id) => { const a = body(o), b = body(id); return o !== id && a && b && a[10] !== b[10]; })) {
        if (k === "boom") { fx.contact(X, Y, s.rad); boomFx(X, Y); } if (k === "gone") splash(s, X, Y); if (k === "touch") { if (s.thru) splash(s, X, Y); if (s.mine || h === me) fx.glance(X, Y, s.mine); } if (k === "land") {
          // 這一格先算了未命中的血量，接觸確定才更新。
          const target = move[h.id];
          if (target) target.hv = Math.max(0, target.hv - h.dmg);
          if (s && !s.T && !s.blast) fx.contact(s.x, s.y, s.rad);
          else if (h.point) fx.contact(h.point.x, h.point.y, h.point.r);
          if (h.replay) {
            const { x, y, r, px, py } = h.replay, q = move[h.id];
            if (q) { q.x = px; q.y = py; }
            fx.contact(x, y, r);
          }
          if (window.HL && s) { const [a, b] = at(h.id); HL.push([Math.hypot(a - s.x, b - s.y) - A.R - s.rad, 0, s.T ? "lob" : s.k]); } event(h.data); if (h.ko) event(h.ko); }
      }
      // 鏡頭
      if (e.sess.screen && L) frameArena(cam, L.b, at, W, H, rt, fx.calm);
      else if (!P && L) { const b = L.b.filter(q => !q[6]).map(q => [q[0], ...at(q[0])]), k = 1 - .05 ** rt; if (b.length) { cam.x = lerp(cam.x, b.reduce((s, q) => s + q[1], 0) / b.length, k); cam.y = lerp(cam.y, b.reduce((s, q) => s + q[2], 0) / b.length, k); const sp = i => 2 * Math.max(...b.map(q => Math.abs(q[i] - (i === 1 ? cam.x : cam.y)))); cam.z = lerp(cam.z || .3, clamp(Math.min(W / (sp(1) + 260), H / (sp(2) + 420)), Math.min(W / (A.W + 60), H / (A.H + 60)), 1), k); } }
      if (P) { const kl = 1 - .12 ** rt, k = 1 - .001 ** rt; look[0] = lerp(look[0], down ? 0 : P.b.vx * .3, kl); look[1] = lerp(look[1], down ? 0 : P.b.vy * .3, kl); let tx = P.x + look[0], ty = P.y + look[1]; if (down && down < 2.2 && killer && killer !== me && move[killer]) { tx = move[killer].x; ty = move[killer].y; } cam.x = lerp(cam.x, tx, k); cam.y = lerp(cam.y, ty + 26, k); }
      const z = e.see && cam.z ? cam.z : W > 700 || W > H ? Math.max(W / 1580, H / 1200) : Math.max(W / 600, H / 1260), vw = W / z / 2, vh = H / z / 2, cx = A.W + 160 < vw * 2 ? A.W / 2 : clamp(cam.x, vw - (W > H && !e.see ? 124 / z : 130), A.W - vw + (W > H && !e.see ? 124 / z : 130)), cy = A.H + 260 < vh * 2 ? A.H / 2 : clamp(cam.y, vh - (e.see ? 170 : Math.min(178, H * .24) / z), A.H - vh + (e.see ? 90 : Math.min(278, H * .5) / z)), o = fx.off();
      x.fillStyle = "#1b0c07"; x.fillRect(0, 0, W, H); x.save(); x.translate(W / 2 + o[0] + (fx.calm ? 0 : kick[0]), H / 2 + o[1] + (fx.calm ? 0 : kick[1])); x.scale(z, z); x.translate(-cx, -cy); x.drawImage(floor, -60, -60, A.W + 120, A.H + 120); if (!S) { x.restore(); return; }
      const inV = (X, Y, m = 90) => Math.abs(X - cx) < vw + m && Math.abs(Y - cy) < vh + m;
      for (const { x: X, y: Y, r: R, tm, t, f } of puds) { if (!inV(X, Y, R + 40)) continue; const bad = tm !== my?.[10], k = Math.min(1, t * 2); x.save(); x.globalAlpha = k * .82; x.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, q = R * (.95 + Math.sin(i * 2.7 + X) * .07); i ? x.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q) : x.moveTo(X + Math.cos(a) * q, Y + Math.sin(a) * q); } x.closePath(); x.fillStyle = f === "bottle" ? "rgba(240,176,50,.72)" : "rgba(120,205,240,.62)"; x.fill(); x.lineWidth = 5; x.strokeStyle = bad ? "#ff5b41" : "rgba(255,255,255,.85)"; x.stroke(); for (let i = 0; i < 6; i++) { const a = i * 2.4 + X, q = R * (.25 + (i * .37 % 1) * .55), b = 5 + Math.sin(T * 3 + i) * 2; ell(x, X + Math.cos(a) * q, Y + Math.sin(a) * q, b + 2, b); x.fillStyle = "rgba(255,255,255,.55)"; x.fill(); } x.restore(); }
      for (const c of caps) { const X = c[1], k = Math.min(1, (T - born[c[0]]) * 4), Y = c[2] + Math.sin(T * 4 + c[0]) * 4 - Math.sin(k * Math.PI) * 40; if (!inV(X, Y)) continue; ell(x, X, c[2] + 17, 13 * k, 5 * k); x.fillStyle = "rgba(20,5,0,.35)"; x.fill(); put(x, capS(), X, Y, 1.25 * k, Math.sin(T * 3 + c[0]) * .25); }
      for (const c of items) { const k = Math.min(1, (T - (born[c[0]] ?? T)) * 3), X = c[2], Y = c[3], b = Math.sin(T * 3.4 + c[0]) * 5, col = ITC[c[1]]; if (!inV(X, Y)) continue; ell(x, X, Y + 14, (34 + Math.sin(T * 5) * 3) * k, (22 + Math.sin(T * 5) * 2) * k); x.fillStyle = "rgba(20,5,0,.32)"; x.fill(); x.strokeStyle = col; x.lineWidth = 4; x.stroke(); x.save(); x.globalAlpha = .28; x.translate(X, Y - 4); x.rotate(T * .8); x.fillStyle = col; for (let i = 0; i < 6; i++) { x.rotate(TAU / 6); x.beginPath(); x.moveTo(0, 0); x.lineTo(-9, -52 * k); x.lineTo(9, -52 * k); x.fill(); } x.restore(); put(x, itemS(c[1]), X, Y - 8 + b - Math.sin(k * Math.PI) * 60, 1.1 * k); }
      if (aim && P && !down) { const dx = aim.x - aim.x0, dy = aim.y - aim.y0, d = Math.hypot(dx, dy); if (d > 16 && (!aim.sup || my[13] >= 1)) aimShape(x, my[9], Math.atan2(dy, dx), d, aim.sup); }
      const ents = WL.map((w, i) => ({ y: w[1] + w[3], d: () => inV(w[0] + w[2] / 2, w[1] + w[3] / 2, 190) && x.drawImage(wallS[i], w[0] - 14, w[1] - 44, w[2] + 28, w[3] + 72) }));
      const fell = down > 0 && !shots.dying(me), top = Math.max(1, ...L.b.map(b => b[8])), lead = L.b.filter(b => b[8] === top);
      for (const b of S.b.b) {
        const q = move[b[0]], mine = b[0] === me && P, X = q.x, Y = q.y, dn = mine ? fell : b[6] > 0 && !shots.dying(b[0]); hurtT[b[0]] = Math.max(0, (hurtT[b[0]] || 0) - rt); if (dn || !inV(X, Y)) continue; const team = e.g.team, tm0 = mine ? my : b, col = team ? (b[10] === 0 ? "#2f7fd0" : "#e0321f") : mine ? "#ffcf33" : "#e0321f", spin = mine ? P.b.spin > 0 : b[14];
        ents.push({ y: Y, d: () => {
          ell(x, X, Y + 12, 33, 22); x.fillStyle = "rgba(20,5,0,.4)"; x.fill(); ell(x, X, Y + 6, 37, 30); x.strokeStyle = col; x.lineWidth = 5; x.globalAlpha = .9; x.stroke(); if (tm0[13] >= 1) { ell(x, X, Y + 6, 43 + Math.sin(T * 8) * 2, 36 + Math.sin(T * 8) * 2); x.strokeStyle = "#ffcf33"; x.lineWidth = 3; x.stroke(); }
          if (spin) { x.save(); x.translate(X, Y); x.rotate(T * 20); for (let k = 0; k < 2; k++) { x.rotate(Math.PI); if (mine) brushArc(spun,X,Y,T*20+(k+1)*Math.PI,-.2,1.5,165,.24); x.beginPath(); x.arc(0, 0, 165, -.2, 1.5); x.arc(0, 0, 95, 1.5, -.2, true); x.closePath(); x.fillStyle = "rgba(255,205,80,.5)"; x.fill(); } x.restore(); }
          const fast = mine ? P.b.fast > 0 : b[16] > 0; if (fast && q.m > .3 && fx.emit(30.0)) fx.add({ x: X - q.vx * .06, y: Y + 14 - q.vy * .06, k: "smoke", s: 11, c: "#ffe9a0", l: .3 }); if (map === 2 && q.m > .5 && fx.emit(13.2)) fx.add({ x: X, y: Y + 18, s: 4, c: "#ffffff", l: .4, vy: -20 });
          x.globalAlpha = tm0[7] ? .55 + Math.sin(T * 20) * .2 : 1; x.save(); const hk = hurtT[b[0]] > 0, an = spin ? T * 20 : q.a, w = q.m > .12; x.translate(X - (mine ? Math.cos(an) * rec * 9 : 0) + (hk ? Math.sin(T * 90) * 3 : 0), Y - (w ? Math.abs(Math.sin(q.ph)) * q.m * 5 : 0) - 3); if (hk) x.scale(1.14, .88); x.scale(1.14, 1.14); x.rotate(an); x.scale(1, Math.cos(an) < 0 ? -1 : 1); const s = poseS(b[9], w ? 1 : 0, Math.floor(q.ph / TAU * 8) & 7); x.drawImage(s, -s.W / 2, -s.H / 2, s.W, s.H); if (hk) { x.globalAlpha = .6; ell(x, 0, 0, 27, 27); x.fillStyle = "#fff"; x.fill(); } x.restore(); x.globalAlpha = 1;
          if (tm0[21]) { x.save(); x.globalAlpha = .9; for (let i = 0; i < 4; i++) { const a = T * 7 + i * TAU / 4; put(x, itemS(2), X + Math.cos(a) * 46, Y - 4 + Math.sin(a) * 34, .8); } ell(x, X, Y, 58, 46); x.strokeStyle = "#e8ecef"; x.lineWidth = 5; x.stroke(); x.restore(); }
          if (tm0[20] && fx.emit(18.0)) fx.add({ x: X, y: Y + 14, s: 5, c: "#ffd98a", l: .35, vy: -26 });
          if (tm0[17] > 0) { x.save(); x.globalAlpha = .55 + tm0[17] / 45 * .4; for (let i = 0; i < 3; i++) { const a = T * 2.6 + i * TAU / 3; put(x, itemS(2), X + Math.cos(a) * 44, Y - 4 + Math.sin(a) * 32, .62); } x.restore(); }
          if (mine) e.locate?.(X,Y-22,40);
          plates.add(b,q,mine,team?b[10]:-1,team && !foe(b),lead.length===1 && lead[0][0]===b[0]);
        } });
      }
      trails = trails.filter(t => (t.l -= rt) > 0); for (const t of trails) { const [tx, ty] = at(t.id); ents.push({ y: ty + 60, d: () => { const k = t.l / .24, R = Math.max(A.FIGHTERS.wok.range + 18, t.r), w = A.FIGHTERS.wok.arc, q = 1 - k * k, a1 = -w + w * 2 * Math.min(1, q * 1.5), a0 = Math.max(-w, a1 - w * 1.5 * k - .15); if (t.id === me && k > .1) brushArc(t.seen,tx,ty,t.a,a0,a1,R,1); x.save(); x.translate(tx, ty); x.rotate(t.a); x.lineCap = "round"; for (const [r0, r1, c] of [[.42, 1, `rgba(255,120,40,${k * .55})`], [.55, .95, `rgba(255,205,80,${k * .8})`], [.72, .9, `rgba(255,255,240,${k})`]]) { x.beginPath(); x.arc(0, 0, R * r1, a0, a1); x.arc(-R * .1, 0, R * r0, a1, a0, true); x.closePath(); x.fillStyle = c; x.fill(); } x.save(); x.rotate(a1); x.translate(R * .72, 0); rr(x, -34, -3, 34, 6, 3); x.fillStyle = "#9b5f2e"; x.fill(); out(x, 2.4); rr(x, -2, -13, 28, 26, 4); x.fillStyle = "#e8ecef"; x.fill(); out(x, 2.8); x.restore(); x.restore(); } }); }
      for (const s of shots.L) {
        if (!s.mine && s.lag === undefined) continue; if (s.k === "l") { const k = Math.min(1, s.t2 / s.T), X = lerp(s.x0, s.x, k), Y = lerp(s.y0, s.y, k), own = body(s.o); warn(x, s.x, s.y, s.rad, k, !s.mine && (!own || foe(own))); ents.push({ y: Y + 20, d: () => shotDraw(x, s, X, Y, Math.sin(k * Math.PI) * 170) }); } else ents.push({ y: s.y + 20, d: () => shotDraw(x, s, s.x, s.y, 0) });
      }
      ents.sort((a, b) => a.y - b.y).forEach(q => q.d());
      for (let i = fly.length - 1; i >= 0; i--) { const f = fly[i]; f.l += rt * 5; if (f.l >= 1) { const [X, Y] = at(f.id); fx.burst(X, Y - 20, 5, { c: ["#ffe9a0", "#ffcf33"], v: 130, l: .35, s: 5 }); fly.splice(i, 1); continue; } const [X, Y] = at(f.id), k = f.l * f.l; put(x, capS(), lerp(f.x, X, k), lerp(f.y, Y - 20, k) - Math.sin(f.l * Math.PI) * 34, 1.25 - k * .5, f.l * 6); }
      fx.draw(x); x.restore();
      const blocked=plates.draw(x,W,H,cx,cy,z,T,ammo,lastTick<.25,aim ? Math.atan2(aim.y-aim.y0,aim.x-aim.x0) : face,aim);
      // 畫面外的敵人：邊緣箭頭
      if (P && !down) {
        const marks = [];
        for (const b of L.b) {
          const q = move[b[0]];
          if (!q || b[0] === me || b[6] || !foe(b)) continue;
          const color = lead.length === 1 && lead[0] === b ? "#ffcf33" : e.g.team && !b[10] ? "#56a8f0" : "#ff5b41";
          marks.push({ x:q.x, y:q.y, color, side:e.g.team?b[10]:-1 });
        }
        arrows(x, edgeMarks(marks, P, cx, cy, z, W, H, blocked));
      }
      if (my && !down && (move[me]?.hv ?? 100) < 35) { const g = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .45, W / 2, H / 2, Math.max(W, H) * .62); g.addColorStop(0, "rgba(213,38,28,0)"); g.addColorStop(1, `rgba(213,38,28,${.3 + Math.sin(T * 6) * .12})`); x.fillStyle = g; x.fillRect(0, 0, W, H); }
      // 上方計分和倒數
      e.feel.clock(left);
      e.feel.down(fell ? down : 0, fell && killer ? "被" + tvName(raw(killer)) + "放倒" : "倒下了");
      label(x, String(Math.ceil(left)), W / 2, 40, 48, left < 10 ? "#ff7a5c" : "#fff3dc", { o: INK, lw: 9 }, 1 + (left < 10 ? Math.abs(Math.sin(T * 5)) * .19 : 0)); if (e.g.team) { for (let i=0;i<2;i++) teamMark(x,W/2+(i?78:-78),14,i); const s = [0, 0]; L.b.forEach(b => s[b[10]] += b[8]); label(x, String(s[0]), W / 2 - 78, 40, 40, "#7dbdf5", { o: INK, lw: 8 }); label(x, String(s[1]), W / 2 + 78, 40, 40, "#ff8a70", { o: INK, lw: 8 }); }
      const rows = [...L.b].sort((a, b) => b[8] - a[8]), show = rows.slice(0, e.sess.screen ? 12 : 4); if (my && !show.some(b => b[0] === me)) show[3] = my; scoreStrip(x,e,show,(b, i) => { const y = 72 + i * 24, m = b[0] === me; x.fillStyle = m ? "rgba(255,207,51,.95)" : "rgba(22,8,4,.66)"; rr(x, 8, y - 10.500, 98, 21, 7); x.fill(); label(x, raw(b[0]).slice(0, 4), 16, y + 1, 13.500, m ? INK : "#fff3dc", { a: "left", w: 900, f: BODY }); label(x, String(b[8]), 99, y + 1, 15, m ? INK : "#ffcf33", { a: "right", w: 900, f: BODY }); });
      for (let i = feed.length - 1; i >= 0; i--) if ((feed[i].l -= rt) <= 0) feed.splice(i, 1); feed.forEach((f, i) => { x.globalAlpha = Math.min(1, f.l * 2); const t = `${f.streak || tvName(raw(f.a))} 放倒 ${tvName(raw(f.b))}`;
        const size = e.tv ? 24 : 13, h = e.tv ? 34 : 22;
        if (f.text !== t || !f.width) {
          x.font = `900 ${size}px ${BODY}`;
          f.width = x.measureText(t).width + 18;
          if (document.fonts?.status !== "loading") f.text = t;
        }
        const w = f.width, y = 78 + i * (h + 3);
        x.fillStyle = f.a === me ? "rgba(255,207,51,.95)" : f.b === me ? "rgba(213,38,28,.92)" : "rgba(22,8,4,.66)";
        rr(x, W - w - 8, y - h / 2, w, h, 7); x.fill();
        label(x, t, W - 17, y + 1, size, f.a === me ? INK : "#fff3dc", { a: "right", w: 900, f: BODY });
        x.globalAlpha = 1;
      });
      if (fell) banner = null;
      if (banner) { banner.l -= rt; banner.t0 = (banner.t0 || 0) + rt; const k = Math.min(1, banner.t0 * 6); x.globalAlpha = Math.max(0, Math.min(1, banner.l * 3)); label(x, banner.t, W / 2, H * .24, 50, "#ffcf33", { o: INK, lw: 12 }, 1.6 - k * .6); if (banner.s) label(x, banner.s, W / 2, H * .24 + 44, e.tv ? 24 : 21, "#fff3dc", { w: 900, f: BODY, o: "rgba(42,22,16,.85)", lw: 6 }); x.globalAlpha = 1; if (banner.l <= 0) banner = null; }
      if (e.see) return;
      { const b = my || [], L = [P?.b.fast > 0 && [1, P.b.fast / 6], b[17] > 0 && [2, b[17] / 45]].filter(Boolean); L.forEach(([k, v], i) => { const X = W - 26 - i * 46, Y = 176; ell(x, X, Y, 19, 19); x.fillStyle = "rgba(22,8,4,.7)"; x.fill(); put(x, itemS(k), X, Y, .5); x.beginPath(); x.arc(X, Y, 19, -1.571, -1.571 + TAU * v); x.strokeStyle = ITC[k]; x.lineWidth = 4; x.stroke(); }); }
      put(x, capS(), W - 74, 38, 1.15 * (1 + capPop * .3)); label(x, String(my?.[8] ?? 0), W - 46, 40, 42, "#ffcf33", { o: INK, lw: 8 }, 1 + capPop * .25);
      if (fell) return;
      const stick = (s, X, Y, c, lab) => { x.globalAlpha = s || lab ? .95 : .5; ell(x, X, Y, 58, 58); x.fillStyle = "rgba(22,8,4,.4)"; x.fill(); x.strokeStyle = "rgba(255,243,220,.55)"; x.lineWidth = 3; x.stroke(); const dx = s ? s.x - X : 0, dy = s ? s.y - Y : 0, d = Math.hypot(dx, dy), k = d > 48 ? 48 / d : 1; ell(x, X + dx * k, Y + dy * k + 3, 28, 28); x.fillStyle = shade(c, -.4); x.fill(); ell(x, X + dx * k, Y + dy * k, 28, 28); x.fillStyle = c; x.fill(); if (lab) label(x, lab, X + dx * k, Y + dy * k + 1, 28, INK); x.globalAlpha = 1; };
      const short = H < 460, bx = W - 86, by = H - (short ? 78 : 118); stick(joy, joy?.x0 ?? 86, joy?.y0 ?? by, "#fff3dc"); const na = aim && !aim.sup ? aim : null; stick(na, na?.x0 ?? bx, na?.y0 ?? by, ammo() > 0 ? "#ffcf33" : "#b9a88e", "打");
      supAt = short ? [bx - 104, by + 12] : [bx - 6, by - 112]; const sc = my?.[13] || 0, full = sc >= 1, [sx, sy] = supAt, sr = 34 + (full ? Math.sin(T * 7) * 2 : 0); ell(x, sx, sy, sr, sr); x.fillStyle = full ? "#d5261c" : "rgba(22,8,4,.55)"; x.fill(); x.lineWidth = 6; x.strokeStyle = "rgba(255,243,220,.28)"; x.stroke(); x.beginPath(); x.arc(sx, sy, sr, -Math.PI / 2, -Math.PI / 2 + TAU * sc); x.strokeStyle = "#ffcf33"; x.stroke(); label(x, "大招", sx, sy + 1, 22, full ? "#ffcf33" : "rgba(255,243,220,.6)"); if (aim?.sup) stick(aim, aim.x0, aim.y0, "#ffcf33");
      { skAt = short ? [bx - 50, by - 92] : [bx - 104, by - 40]; const F = A.FIGHTERS[my?.[9] || "shrimp"], cd = Math.max(my?.[19] || 0, T - skT < .5 ? F.kc : 0), on = cd <= 0, [kx, ky] = skAt; ell(x, kx, ky, 32, 32); x.fillStyle = on ? "#1d6aa8" : "rgba(22,8,4,.62)"; x.fill(); x.lineWidth = 5; x.strokeStyle = "rgba(255,243,220,.28)"; x.stroke(); x.beginPath(); x.arc(kx, ky, 32, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - cd / F.kc)); x.strokeStyle = "#8fd8ff"; x.stroke(); label(x, on ? F.k : String(Math.ceil(cd)), kx, ky + 1, on ? F.k.length > 2 ? 16 : 20 : 26, on ? "#fff" : "rgba(255,243,220,.75)"); }
      window.App && window.probe?.({ now, me: P && [P.x, P.y], op: S.b.b.filter(b => b[0] !== me).map(b => [b[0], move[b[0]].x, move[b[0]].y]), shots: shots.L.length, down });
    }
  };
}
// 地板：熱炒店的方磚，中間一張大紅圓毯
const floorC = {}; function floorTex(m = 0) { if (floorC[m] && !stale(floorC[m])) return floorC[m]; for (const k in floorC) delete floorC[k]; const c = floorC[m] = document.createElement("canvas"), k = .8, M = 60; c.width = (A.W + M * 2) * k; c.height = (A.H + M * 2) * k; const x = watch(c.getContext("2d"), c); x.scale(k, k); x.translate(M, M); [floorShop, floorStreet, floorIce][m](x, M); return c; }
const vign = (x, M, c, a) => { const C = A.W / 2, g = x.createRadialGradient(C, C, 500, C, C, 1130); g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(1, `rgba(${c},${a})`); x.fillStyle = g; x.fillRect(-M, -M, A.W + M * 2, A.H + M * 2); };
const rim = (x, a, b) => { x.strokeStyle = a; x.lineWidth = 26; x.strokeRect(-12, -12, A.W + 24, A.H + 24); x.strokeStyle = b; x.lineWidth = 7; x.strokeRect(-21, -21, A.W + 42, A.H + 42); };
// 夜市的柏油路：斑馬紋磚、停車格線、積水倒映著招牌
function floorStreet(x, M) {
  const r = rng(31), C = A.W / 2; x.fillStyle = "#33323a"; x.fillRect(-M, -M, A.W + M * 2, A.H + M * 2); for (let j = 0; j < 25; j++) for (let i = 0; i < 13; i++) { const v = (r() - .5) * 9, X = i * 120 + (j % 2 ? -60 : 0); x.fillStyle = `rgb(${76 + v | 0},${73 + v | 0},${84 + v | 0})`; rr(x, X + 1.5, j * 60 + 1.5, 117, 57, 4); x.fill(); x.fillStyle = "rgba(255,255,255,.05)"; rr(x, X + 3, j * 60 + 3, 114, 4, 2); x.fill(); } for (let i = 0; i < 1500; i++) { ell(x, r() * A.W, r() * A.H, 1 + r() * 2, 1 + r()); x.fillStyle = `rgba(${r() < .5 ? "10,8,14" : "225,215,235"},${r() * .2})`; x.fill(); }
  x.strokeStyle = "rgba(255,214,90,.8)"; x.lineWidth = 9; x.setLineDash([46, 34]); for (const X of [95, A.W - 95]) { x.beginPath(); x.moveTo(X, 0); x.lineTo(X, A.H); x.stroke(); } x.setLineDash([]); x.fillStyle = "rgba(245,240,228,.72)"; for (let i = 0; i < 8; i++) for (const Y of [28, A.H - 104]) { x.fillRect(C - 208 + i * 54, Y, 30, 76); }
  for (const [q, w, c] of [[236, 13, "#e0402c"], [212, 6, "#ffcf33"]]) { ell(x, C, C, q, q); x.strokeStyle = c; x.lineWidth = w; x.stroke(); } ell(x, C, C, 204, 204); x.fillStyle = "#274b63"; x.fill(); for (let i = 0; i < 20; i++) { x.save(); x.translate(C, C); x.rotate(i / 20 * TAU); x.fillStyle = "rgba(255,207,51,.9)"; x.beginPath(); x.moveTo(-9, -178); x.lineTo(9, -178); x.lineTo(0, -196); x.fill(); x.restore(); } txt(x, "夜", C, C + 10, 230, "#ffcf33");
  for (const [X, Y, R] of A.MAPS[1].mud) { x.save(); x.translate(X, Y); const blob = q => { x.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU, d = R * q * (1 + Math.sin(a * 3 + X) * .06 + Math.sin(a * 5 + Y) * .035); i ? x.lineTo(Math.cos(a) * d, Math.sin(a) * d) : x.moveTo(d, 0); } x.closePath(); }; blob(1.05); x.fillStyle = "rgba(14,14,24,.55)"; x.fill(); blob(.97); x.fillStyle = lg(x, 0, -R, 0, R, "#6fa6bd", "#2e5a78"); x.fill(); x.clip(); for (const [y, w, c] of [[-.45, .9, "255,95,70"], [-.2, 1.2, "255,207,51"], [.12, 1.05, "120,230,200"], [.4, .7, "255,130,190"]]) { x.fillStyle = `rgba(${c},.34)`; for (let i = 0; i < 5; i++) { rr(x, -R * w / 2 + (r() - .5) * 26, y * R + i * 7, R * w * (.5 + r() * .5), 3.5, 2); x.fill(); } } x.restore(); x.save(); x.translate(X, Y); blob(.97); x.strokeStyle = "rgba(225,245,255,.5)"; x.lineWidth = 3; x.stroke(); x.restore(); }
  vign(x, M, "12,6,18", .62); rim(x, "#221c2a", "#ffcf33");
}
// 冷凍庫：結霜的藍地磚
function floorIce(x, M) {
  const r = rng(77), C = A.W / 2; x.fillStyle = "#5e8ba6"; x.fillRect(-M, -M, A.W + M * 2, A.H + M * 2); for (let j = 0; j < 15; j++) for (let i = 0; i < 15; i++) { const v = (r() - .5) * 12; x.fillStyle = (i + j) % 2 ? `rgb(${178 + v | 0},${212 + v | 0},${228 + v | 0})` : `rgb(${157 + v | 0},${197 + v | 0},${217 + v | 0})`; rr(x, i * 100 + 2, j * 100 + 2, 96, 96, 8); x.fill(); x.fillStyle = "rgba(255,255,255,.38)"; rr(x, i * 100 + 5, j * 100 + 5, 90, 6, 3); x.fill(); }
  for (let i = 0; i < 70; i++) { const X = r() * A.W, Y = r() * A.H, L = 40 + r() * 130, a = -.6 + r() * .2; x.strokeStyle = `rgba(255,255,255,${.14 + r() * .3})`; x.lineWidth = 2 + r() * 5; x.lineCap = "round"; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * L, Y + Math.sin(a) * L); x.stroke(); } for (let i = 0; i < 15; i++) { let X = r() * A.W, Y = r() * A.H, a = r() * TAU; x.strokeStyle = "rgba(60,110,145,.42)"; x.lineWidth = 2.4; x.beginPath(); x.moveTo(X, Y); for (let k = 0; k < 6; k++) { a += (r() - .5) * 1.5; X += Math.cos(a) * 26; Y += Math.sin(a) * 26; x.lineTo(X, Y); } x.stroke(); }
  for (let i = 0; i < 46; i++) { const e = r() * 4 | 0, t = r() * A.W, d = r() * 70, X = e < 2 ? t : e === 2 ? d : A.W - d, Y = e > 1 ? t : e ? d : A.H - d; ell(x, X, Y, 40 + r() * 60, 26 + r() * 30); x.fillStyle = "rgba(255,255,255,.4)"; x.fill(); }
  ell(x, C, C, 236, 236); x.fillStyle = rg(x, C, C, 20, 236, "#eefaff", "#a9d8ec"); x.fill(); for (const [q, w, c] of [[228, 9, "#2a6f9b"], [206, 3, "#2a6f9b"]]) { ell(x, C, C, q, q); x.strokeStyle = c; x.lineWidth = w; x.stroke(); } x.save(); x.translate(C, C); x.strokeStyle = "rgba(42,111,155,.32)"; x.lineWidth = 8; for (let i = 0; i < 6; i++) { x.rotate(TAU / 6); x.beginPath(); x.moveTo(0, -112); x.lineTo(0, -194); x.moveTo(-24, -184); x.lineTo(0, -160); x.lineTo(24, -184); x.moveTo(-18, -152); x.lineTo(0, -134); x.lineTo(18, -152); x.stroke(); } x.restore(); txt(x, "凍", C, C + 10, 200, "#2a6f9b"); vign(x, M, "10,38,66", .6); rim(x, "#3c6076", "#dff3fb");
}
function floorShop(x, M) { x.fillStyle = "#4a2c1e"; x.fillRect(-M, -M, A.W + M * 2, A.H + M * 2); const r = rng(12), s = 75; for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) { const l = (i + j) % 2, b = l ? [226, 205, 166] : [186, 146, 104], v = (r() - .5) * 15; x.fillStyle = `rgb(${b.map(q => q + v | 0)})`; rr(x, i * s + 1.5, j * s + 1.5, s - 3, s - 3, 5); x.fill(); x.fillStyle = "rgba(255,255,255,.13)"; rr(x, i * s + 3, j * s + 3, s - 6, 5, 3); x.fill(); x.fillStyle = "rgba(60,25,8,.12)"; rr(x, i * s + 3, j * s + s - 8, s - 6, 5, 3); x.fill(); for (let q = 0; q < 5; q++) { x.fillStyle = `rgba(${r() < .5 ? "90,50,25" : "255,250,235"},${r() * .2})`; ell(x, i * s + 8 + r() * 58, j * s + 8 + r() * 58, 1 + r() * 2.6, 1 + r() * 2); x.fill(); } } for (let i = 0; i < 26; i++) { ell(x, r() * A.W, r() * A.H, 14 + r() * 44, 9 + r() * 26, r() * 3); x.fillStyle = `rgba(110,60,25,${.05 + r() * .07})`; x.fill(); } const C = A.W / 2; ell(x, C, C, 236, 236); x.fillStyle = rg(x, C, C, 20, 236, "#cf2a20", "#b01b15"); x.fill(); for (const [q, w] of [[226, 7], [205, 3]]) { ell(x, C, C, q, q); x.strokeStyle = "#f0b64a"; x.lineWidth = w; x.stroke(); } x.strokeStyle = "#f0b64a"; x.lineWidth = 3; for (let i = 0; i < 40; i++) { x.save(); x.translate(C, C); x.rotate(i / 40 * TAU); x.beginPath(); x.moveTo(-9, -193); x.lineTo(-9, -178); x.lineTo(8, -178); x.lineTo(8, -189); x.lineTo(-2, -189); x.stroke(); x.restore(); } txt(x, "乾", C, C + 10, 230, "rgba(240,182,74,.92)"); const g = x.createRadialGradient(C, C, 500, C, C, 1130); g.addColorStop(0, "rgba(40,14,4,0)"); g.addColorStop(1, "rgba(40,14,4,.6)"); x.fillStyle = g; x.fillRect(-M, -M, A.W + M * 2, A.H + M * 2); x.strokeStyle = "#7a2a16"; x.lineWidth = 26; x.strokeRect(-12, -12, A.W + 24, A.H + 24); x.strokeStyle = "#c2502c"; x.lineWidth = 7; x.strokeRect(-21, -21, A.W + 42, A.H + 42); }
// 夜市攤車：條紋棚子、招牌、一排燈泡
function stall(x, w, h, n) {
  const up = 40, c = ["#d5261c", "#1f8f86", "#e08a12"][n], t = ["鹽酥雞", "珍珠奶茶", "烤魷魚"][n]; x.fillStyle = "rgba(8,4,14,.42)"; rr(x, -4, 14, w + 18, h + 14, 12); x.fill(); x.fillStyle = "#6d4326"; rr(x, 4, h - 34, w - 8, 36, 5); x.fill(); out(x, 3.2, "#2c1509"); x.fillStyle = "#fff3dc"; rr(x, 12, h - 27, w - 24, 23, 4); x.fill(); out(x, 2, "#2c1509"); txt(x, t, w / 2, h - 14.500, 19, c);
  x.save(); rr(x, -2, -up, w + 4, h - 2, 9); x.fillStyle = "#fff6e4"; x.fill(); x.clip(); const s = w / Math.round(w / 42); for (let q = 0; q * s < w; q += 2) { x.fillStyle = c; x.fillRect(q * s - 2, -up, s, h); } x.fillStyle = "rgba(255,255,255,.2)"; x.fillRect(-2, -up, w + 4, 13); x.fillStyle = "rgba(40,8,0,.16)"; x.fillRect(-2, h - up - 24, w + 4, 24); x.restore(); rr(x, -2, -up, w + 4, h - 2, 9); out(x, 3.4, "#2c1509");
  for (let q = 0; q * s < w - 1; q++) { x.beginPath(); x.moveTo(q * s, h - up - 3); x.ellipse(q * s + s / 2, h - up - 3, s / 2, 10, 0, Math.PI, 0, true); x.closePath(); x.fillStyle = q % 2 ? "#fff6e4" : c; x.fill(); out(x, 2.6, "#2c1509"); } for (let q = 0; q < w / 38; q++) { const X = 14 + q * 38; if (X > w - 8) break; ell(x, X, -up + 6, 10, 10); x.fillStyle = "rgba(255,220,110,.35)"; x.fill(); ell(x, X, -up + 6, 5, 5); x.fillStyle = "#fff2b0"; x.fill(); out(x, 1.6, "#8a5a10"); }
}
// 冰塊（裡面凍著蝦）和白鐵冷凍櫃
function iceBox(x, w, h, steel) {
  const up = 34; x.fillStyle = "rgba(10,40,66,.34)"; rr(x, -4, 14, w + 18, h + 14, 14); x.fill();
  if (steel) { x.fillStyle = lg(x, 0, h - up, 0, h, "#8fa5b1", "#5b7280"); rr(x, 0, h - up - 8, w, up + 10, 7); x.fill(); out(x, 3.4, "#20333f"); x.fillStyle = lg(x, 0, -up, w, h - up, "#f3f9fc", "#c3d4dd", "#e9f3f7"); rr(x, 0, -up, w, h, 9); x.fill(); out(x, 3.4, "#20333f"); const v = h > w, n = 2; for (let i = 0; i < n; i++) { const X = v ? 9 : 9 + i * (w - 9) / n, Y = v ? -up + 9 + i * (h - 9) / n : -up + 9, a = v ? w - 18 : (w - 9) / n - 9, b = v ? (h - 9) / n - 9 : h - 18; rr(x, X, Y, a, b, 6); x.fillStyle = lg(x, X, Y, X + a, Y + b, "#a5dcf2", "#5fa9cb"); x.fill(); out(x, 2.6, "#20333f"); const r = rng(i * 9 + w); x.save(); rr(x, X, Y, a, b, 6); x.clip(); for (let q = 0; q < 6; q++) { x.save(); x.translate(X + r() * a, Y + r() * b); x.rotate(r() * TAU); ell(x, 0, 0, 15, 7); x.fillStyle = ["#ef8e6a", "#e9eef0", "#8fb4c6"][q % 3]; x.fill(); out(x, 1.8, "rgba(20,50,66,.6)"); x.beginPath(); x.moveTo(13, 0); x.lineTo(22, -6); x.lineTo(22, 6); x.closePath(); x.fill(); x.restore(); } x.fillStyle = "rgba(255,255,255,.34)"; x.beginPath(); x.moveTo(X, Y + b * .5); x.lineTo(X + a * .5, Y); x.lineTo(X + a * .8, Y); x.lineTo(X, Y + b * .8); x.fill(); x.restore(); } for (let q = 0; q < w / 9; q++) { const X = 4 + q * 9; if (X > w - 6) break; const L = 7 + (q * 37 % 13); x.beginPath(); x.moveTo(X, h - up - 1); x.lineTo(X + 7, h - up - 1); x.lineTo(X + 3.5, h - up + L); x.closePath(); x.fillStyle = "#f4fcff"; x.fill(); } }
  else { x.fillStyle = lg(x, 0, h - up, 0, h, "#6db5d6", "#3d84aa"); rr(x, 0, h - up - 10, w, up + 12, 9); x.fill(); out(x, 3.2, "#1f5877"); x.fillStyle = lg(x, 0, -up, w, h - up, "#e8faff", "#9ed8f0", "#c8effc"); rr(x, 0, -up, w, h, 12); x.fill(); out(x, 3.2, "#1f5877"); x.save(); x.translate(w / 2, h / 2 - up); x.globalAlpha = .55; x.beginPath(); x.arc(0, 4, 17, 2.6, 7.2); x.lineWidth = 11; x.strokeStyle = "#e8693f"; x.lineCap = "round"; x.stroke(); x.restore(); x.strokeStyle = "rgba(255,255,255,.9)"; x.lineWidth = 5; x.lineCap = "round"; for (const [a, b, c, d] of [[12, 24, 28, 9], [12, 39, 21, 30], [w - 14, h - 26, w - 26, h - 13]]) { x.beginPath(); x.moveTo(a, b - up); x.lineTo(c, d - up); x.stroke(); } }
}
// 場上道具：紅豆湯、提神飲料、鍋蓋、辣椒
const itemS = k => sprite("item" + k, 64, 64, x => {
  if (k === 0) { ell(x, 0, 14, 21, 8); x.fillStyle = "rgba(20,5,0,.25)"; x.fill(); x.beginPath(); x.moveTo(-22, -5); x.quadraticCurveTo(-18, 19, 0, 19); x.quadraticCurveTo(18, 19, 22, -5); x.closePath(); x.fillStyle = "#f7f4ec"; x.fill(); out(x, 3); ell(x, 0, -5, 22, 10); x.fillStyle = "#f7f4ec"; x.fill(); out(x, 3); ell(x, 0, -5, 17, 7); x.fillStyle = "#7a1f1a"; x.fill(); for (const [a, b] of [[-8, -6], [2, -3], [8, -7], [-2, -8]]) { ell(x, a, b, 3.6, 2.4); x.fillStyle = "#b8443a"; x.fill(); } x.fillStyle = "#5ed06a"; x.fillRect(-2.500, 3, 5, 13); x.fillRect(-6.500, 7, 13, 5); }
  if (k === 1) { rr(x, -11, -14, 22, 35, 6); x.fillStyle = lg(x, -11, 0, 11, 0, "#8a5a1c", "#d49a3a", "#7a4a12"); x.fill(); out(x, 3); rr(x, -7, -24, 14, 11, 3); x.fillStyle = "#ffcf33"; x.fill(); out(x, 2.8); rr(x, -11, -5, 22, 17, 1); x.fillStyle = "#d5261c"; x.fill(); x.beginPath(); x.moveTo(3, -4); x.lineTo(-6, 5); x.lineTo(-.5, 5); x.lineTo(-3, 12); x.lineTo(6, 2); x.lineTo(.5, 2); x.closePath(); x.fillStyle = "#ffe27a"; x.fill(); }
  if (k === 2) { ell(x, 0, 3, 23, 23); x.fillStyle = rg(x, -7, -5, 3, 27, "#f6fafc", "#aebcc5", "#74858f"); x.fill(); out(x, 3.2); ell(x, 0, 3, 15, 15); x.strokeStyle = "rgba(40,60,70,.35)"; x.lineWidth = 2; x.stroke(); ell(x, 0, 2, 6.500, 6.500); x.fillStyle = "#2a1610"; x.fill(); ell(x, -2, 0, 2, 2); x.fillStyle = "#fff"; x.fill(); }
  if (k === 3) { x.beginPath(); x.moveTo(-14, -14); x.quadraticCurveTo(10, -20, 12, 0); x.quadraticCurveTo(13, 18, -8, 23); x.quadraticCurveTo(3, 11, -3, 2); x.quadraticCurveTo(-7, -4, -16, -4); x.closePath(); x.fillStyle = lg(x, -14, -14, 12, 18, "#ff5a3c", "#c4140c"); x.fill(); out(x, 3); x.beginPath(); x.moveTo(-14, -9); x.quadraticCurveTo(-20, -17, -13, -23); out(x, 6.500); x.beginPath(); x.moveTo(-14, -9); x.quadraticCurveTo(-20, -17, -13, -23); out(x, 3, "#4fae5a"); x.beginPath(); x.moveTo(2, -10); x.quadraticCurveTo(7, -5, 6, 3); out(x, 3, "rgba(255,255,255,.7)"); }
});
const ITC = ["#7de08a", "#ffcf33", "#d6e4ec", "#ff7a5c"];
// 擋路的桌子和啤酒箱
function crateTex([, , w, h, k], i) { return sprite("wall" + w + "x" + h + k + (k === "s" ? i % 3 : ""), w + 28, h + 72, x => { x.translate(-w / 2, -h / 2 + 8); if (k === "s") return stall(x, w, h, i % 3); if (k === "i" || k === "f") return iceBox(x, w, h, k === "f"); const beer = k === "b"; x.fillStyle = "rgba(20,5,0,.32)"; rr(x, -4, 14, w + 18, h + 14, 14); x.fill(); const up = 32; if (beer) { const n = Math.round(h / 50); x.fillStyle = lg(x, 0, h - up, 0, h, "#c98d12", "#8e5e06"); rr(x, 0, h - up, w, up + 2, 6); x.fill(); out(x, 3.5, "#573703"); x.fillStyle = "#573703"; for (let q = 0; q < 2; q++) { rr(x, 9 + q * (w / 2), h - up + 11, w / 2 - 18, 11, 4); x.fill(); } x.fillStyle = "#e9ac22"; rr(x, 0, -up, w, h, 8); x.fill(); out(x, 3.5, "#573703"); for (let a = 0; a < 2; a++) for (let b = 0; b < n; b++) { const X = 6 + a * (w - 12) / 2, Y = -up + 6 + b * (h - 12) / n, cw = (w - 12) / 2 - 4, ch = (h - 12) / n - 4; x.fillStyle = "#6b4405"; rr(x, X + 2, Y + 2, cw, ch, 5); x.fill(); const cx = X + 2 + cw / 2, cy = Y + 2 + ch / 2; ell(x, cx, cy, 13.500, 13.500); x.fillStyle = rg(x, cx - 3, cy - 4, 1, 14, "#4cc07c", "#14663a"); x.fill(); out(x, 2, "#0a3a20"); put(x, capS(), cx, cy, .5); } } else { x.fillStyle = "#5a5f64"; for (const X of [10, w - 20]) { rr(x, X, h - 24, 10, 26, 3); x.fill(); out(x, 2.6); } x.fillStyle = lg(x, 0, -up, 0, h - up, "#d63a2c", "#b21d16"); rr(x, 0, -up, w, h + 6, 10); x.fill(); out(x, 3.5, "#4f0a06"); x.fillStyle = "#8d120d"; rr(x, 1.500, h - up - 4, w - 3, 11, 5); x.fill(); x.strokeStyle = "#f0b64a"; x.lineWidth = 2.6; rr(x, 9, -up + 9, w - 18, h - 22, 5); x.stroke(); const r = rng(w * 3 + h), dish = (X, Y, q, f) => { ell(x, X, Y + 3, q, q * .92); x.fillStyle = "rgba(40,5,0,.35)"; x.fill(); ell(x, X, Y, q, q * .92); x.fillStyle = "#f7f4ec"; x.fill(); out(x, 2, "#8c8474"); ell(x, X, Y, q * .74, q * .68); x.fillStyle = f; x.fill(); for (let k = 0; k < 9; k++) { ell(x, X + (r() - .5) * q, Y + (r() - .5) * q * .9, 3.4, 2, r() * 3); x.fillStyle = ["#e0321f", "#4fae5a", "#f6d98a", "#8a4a22"][r() * 4 | 0]; x.fill(); } }; if (w > h * 1.4) { dish(w * .26, h / 2 - up + 1, Math.min(25, h * .33), "#c97b2c"); dish(w * .7, h / 2 - up + 1, Math.min(25, h * .33), "#4b9a50"); put(x, bottleS(), w * .49, h / 2 - up - 8, .8); } else { dish(w / 2, h * .3 - up, 23, "#c97b2c"); dish(w / 2, h * .73 - up, 23, "#d9553a"); } } }, 2); }

// ═════ 碰杯相撲 ═════ 斜斜看下去的一張圓桌，每個人坐在自己的杯子裡
const TILT = .9;
function tableTex(R, tb = 0) { return sprite("ring" + R + tb, R * 2 + 60, R * 2 + 60, x => { const r = rng(5), ice = tb === 3; if (ice) return iceTable(x, R); ell(x, 0, 0, R + 22, R + 22); x.fillStyle = lg(x, 0, -R, 0, R, "#7a1009", "#4a0805"); x.fill(); ell(x, 0, 0, R + 14, R + 14); x.fillStyle = rg(x, 0, -R * .3, R * .2, R * 1.25, "#d92a20", "#a91610"); x.fill();
  const band = R - 6; for (const [q, w, c] of [[band + 12, 4, "#f0b93c"], [band - 20, 3, "#f0b93c"]]) { ell(x, 0, 0, q, q); x.strokeStyle = c; x.lineWidth = w; x.stroke(); } const n = Math.round(R / 7.5); x.strokeStyle = "#f0b93c"; x.lineWidth = 3; x.lineJoin = "miter"; for (let i = 0; i < n; i++) { x.save(); x.rotate(i / n * TAU); x.translate(0, -band + 4); x.beginPath(); x.moveTo(-9, 7); x.lineTo(-9, -7); x.lineTo(8, -7); x.lineTo(8, 4); x.lineTo(-3, 4); x.lineTo(-3, -1); x.stroke(); x.restore(); }
  const S = R * .74; ell(x, 0, 6, S + 6, S + 6); x.fillStyle = "rgba(40,4,0,.45)"; x.fill(); ell(x, 0, 0, S, S); x.fillStyle = lg(x, -S, -S, S, S, "#e3e0d8", "#a19c93", "#d6d2c8"); x.fill(); for (let i = 0; i < 34; i++) { ell(x, 0, 0, S * (i / 34), S * (i / 34)); x.strokeStyle = `rgba(${i % 2 ? "255,255,255" : "70,62,55"},${.05 + r() * .09})`; x.lineWidth = 2; x.stroke(); } for (let i = 0; i < 2; i++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, S, -2.4 + i * Math.PI, -1.9 + i * Math.PI); x.closePath(); x.fillStyle = "rgba(255,255,255,.17)"; x.fill(); } ell(x, 0, 0, S, S); x.strokeStyle = "#f7f3ea"; x.lineWidth = 4; x.stroke(); ell(x, 0, 0, S - 9, S - 9); x.strokeStyle = "rgba(80,70,60,.4)"; x.lineWidth = 2; x.stroke();
  for (let i = 0; i < 9; i++) { const a = r() * TAU, d = S * (.35 + r() * .55); x.beginPath(); x.arc(Math.cos(a) * d, Math.sin(a) * d, 15 + r() * 9, 0, 5.4 + r()); x.strokeStyle = "rgba(255,255,255,.42)"; x.lineWidth = 3; x.stroke(); } }, 1.5); }
// 結冰的桌子
function iceTable(x, R) {
  const r = rng(6); ell(x, 0, 0, R + 22, R + 22); x.fillStyle = lg(x, 0, -R, 0, R, "#2c6d94", "#17435f"); x.fill(); ell(x, 0, 0, R + 14, R + 14); x.fillStyle = rg(x, -R * .2, -R * .3, R * .1, R * 1.3, "#f2fbff", "#b7e2f4", "#7fbfdc"); x.fill(); x.save(); ell(x, 0, 0, R + 12, R + 12); x.clip(); for (let i = 0; i < 26; i++) { const X = (r() - .5) * R * 2, Y = (r() - .5) * R * 2, L = 40 + r() * 130; x.strokeStyle = `rgba(255,255,255,${.35 + r() * .5})`; x.lineWidth = 3 + r() * 7; x.lineCap = "round"; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + L * .8, Y - L * .55); x.stroke(); } for (let i = 0; i < 9; i++) { let X = (r() - .5) * R * 1.8, Y = (r() - .5) * R * 1.8, a = r() * TAU; x.strokeStyle = "rgba(38,100,140,.5)"; x.lineWidth = 2.6; x.beginPath(); x.moveTo(X, Y); for (let k = 0; k < 6; k++) { a += (r() - .5) * 1.6; X += Math.cos(a) * 24; Y += Math.sin(a) * 24; x.lineTo(X, Y); } x.stroke(); } x.restore(); for (const [q, w] of [[R + 4, 4], [R - 22, 3]]) { ell(x, 0, 0, q, q); x.strokeStyle = "rgba(38,100,140,.75)"; x.lineWidth = w; x.stroke(); } for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; ell(x, Math.cos(a) * (R + 8), Math.sin(a) * (R + 8), 17 + r() * 17, 10 + r() * 9, a + 1.57); x.fillStyle = "rgba(255,255,255,.92)"; x.fill(); }
}
// 會轉的那片轉盤，上面畫箭頭才看得出方向
const plateS = S => sprite("plate" + S, S * 2 + 12, S * 2 + 12, x => { ell(x, 0, 0, S, S); x.fillStyle = "#f0b93c"; x.fill(); ell(x, 0, 0, S - 7, S - 7); x.fillStyle = "#8d120c"; x.fill(); for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, S - 13, i / 8 * TAU, (i + 1) / 8 * TAU); x.closePath(); x.fillStyle = i % 2 ? "#e8d9b4" : "#fff6e0"; x.fill(); } for (let i = 0; i < 4; i++) { x.save(); x.rotate(i / 4 * TAU); const q = S * .72; x.beginPath(); x.arc(0, 0, q, -.42, .3); x.lineWidth = 15; x.strokeStyle = "#d5261c"; x.stroke(); x.rotate(.3); x.beginPath(); x.moveTo(q - 24, -2); x.lineTo(q + 24, -2); x.lineTo(q, 34); x.closePath(); x.fillStyle = "#d5261c"; x.fill(); x.restore(); } ell(x, 0, 0, S * .42, S * .42); x.strokeStyle = "rgba(141,18,12,.5)"; x.lineWidth = 3; x.stroke(); }, 1.5);
const potS = () => sprite("hotpot", 160, 190, x => { ell(x, 0, 42, 66, 40); x.fillStyle = "rgba(30,8,0,.35)"; x.fill(); for (const s of [-1, 1]) { rr(x, s * 62 - 13, 2, 26, 13, 6); x.fillStyle = "#3b3230"; x.fill(); out(x, 3); } x.beginPath(); x.moveTo(-56, 0); x.lineTo(-48, 40); x.quadraticCurveTo(0, 72, 48, 40); x.lineTo(56, 0); x.closePath(); x.fillStyle = lg(x, -56, 0, 56, 0, "#8d959b", "#eef2f4", "#7c848a"); x.fill(); out(x, 3.4); ell(x, 0, 0, 57, 35); x.fillStyle = "#cdd4d8"; x.fill(); out(x, 3.4); ell(x, 0, 2, 48, 28); x.fillStyle = rg(x, -10, -6, 4, 52, "#f0642e", "#b32614"); x.fill(); out(x, 2.4, "#6a1409"); for (const [X, Y, c] of [[-22, -4, "#fff0cf"], [14, 9, "#fff0cf"], [22, -8, "#4d9a45"], [-6, 13, "#4d9a45"], [2, -10, "#ffd46b"]]) { ell(x, X, Y, 9, 6); x.fillStyle = c; x.fill(); out(x, 1.6, "rgba(80,20,5,.6)"); } });
const bigS = () => sprite("bigmug", 64, 70, x => { ell(x, 0, 26, 24, 8); x.fillStyle = "rgba(30,8,0,.35)"; x.fill(); x.beginPath(); x.arc(17, 4, 11, -1.3, 1.5); out(x, 9); x.beginPath(); x.arc(17, 4, 11, -1.3, 1.5); out(x, 4.5, "#fff6dc"); rr(x, -20, -18, 36, 44, 7); x.fillStyle = lg(x, -20, 0, 16, 0, "#ffd85c", "#f2a71c"); x.fill(); out(x, 3); for (const X of [-9, 3]) { x.beginPath(); x.moveTo(X, -6); x.lineTo(X, 19); out(x, 3.4, "rgba(255,255,255,.65)"); } for (const [X, Y, q] of [[-15, -18, 9], [-2, -23, 11], [11, -18, 9]]) { ell(x, X, Y, q, q); x.fillStyle = "#fffaf0"; x.fill(); out(x, 2.6); } for (const [X, Y, q] of [[-14, -16, 8], [-2, -19, 10], [10, -16, 8]]) { ell(x, X, Y, q, q); x.fillStyle = "#fffaf0"; x.fill(); } });
function sumo(e) {
  const place = tagLayout();
  const fx = e.fx, me = e.me, G = new Ring(me), g = e.g, ids = [...(g.order || e.c.ids), ...Object.keys(g.cpu || {})], R0 = U.tableR(ids.length, 99), sq = {}, roll = {}, fall = [], hue = {}; let T = 0, aim = null, face = {}, left = U.MATCH, banner = null, my = null, pop = 0, feed = [], tk = 99, ready = null, intro = 0, tb = g.tb || 0, TB = U.TABLES[tb], z = 1, cx = 0, cy = 0, heldT = 0;
  const team = id => g.A ? sideOf(g, id) : -1; ids.forEach((id, i) => { const t = team(id); hue[id] = t < 0 ? HUES[i % 12] : t ? "#e8472b" : "#2f7fd0"; e.who(id, "tub"); });
  const X = x => cx + x * z, Y = y => cy + y * z * TILT, pan = id => G.at(id) || [0, 0];
  const bump = (a, b, X0, Y0, v) => { const k = Math.min(1, v / 900), mine = a === me || b === me; sq[a] = sq[b] = .28 + k * .3; fx.burst(X(X0), Y(Y0) - 6, 4 + k * 10, { c: ["#fff6dc", "#ffcf33", "#fff"], v: 210 + k * 330, l: .34, s: 4, g: 420, up: 60 }); if (k > .35) fx.ring(X(X0), Y(Y0) - 16, 30 + k * 46, "#fff", .18, 7); if (mine) { fx.shake(3 + k * 11); buzz(12 + k * 26 | 0); if (k > .6) fx.stop = .035; } sfx("clink"); };
  const seenHit = {}; const hitKey = (a, b) => a < b ? a + b : b + a;
  const apply = m => { if (m.k !== "sumo") return; G.play.echo(e.sess.lag || 1); const now = performance.now(), before = {}; for (const v of m.e) if (v[0] === "out") before[v[1]] = pan(v[1]); G.push(m, now); if (left > U.LAST && m.l <= U.LAST && m.l > 0) { banner = { t: "桌子變小了", l: 1.6 }; sfx("go"); } if (left > 0 && m.l <= 0 && !U.done(G.w)) { banner = { t: "同分，驟死賽！", l: 2 }; sfx("go"); buzz([40, 40, 40]); } left = m.l; my = m.b.find(q => q[0] === me);
    for (const v of m.e) {
      if (v[0] === "hit") { const k = hitKey(v[1], v[2]); if (T - (seenHit[k] || -9) > .3) bump(v[1], v[2], v[3], v[4], v[5]); seenHit[k] = T; }
      if (v[0] === "go" && v[1] !== me) { roll[v[1]] = .2; if (!e.see) sfx("swing"); }
      if (v[0] === "pot") { const [a, b] = pan(v[1]); fx.burst(X(a * .7), Y(b * .7) - 30, 10, { c: ["#f0642e", "#ffd46b"], v: 200, l: .45, s: 7, g: 500, up: 90 }); if (ids.length < 8 || v[1] === me) fx.pop("燙！", X(a), Y(b) - 58, "#ff9a6b", 26); if (v[1] === me) { fx.shake(6); buzz(25); } sfx("hop2"); }
      if (v[0] === "big") { const [a, b] = pan(v[1]); fx.ring(X(a), Y(b) - 16, 70, "#ffcf33", .35, 9); if (ids.length < 8 || v[1] === me) fx.pop("大杯！", X(a), Y(b) - 66, "#ffcf33", 34); sfx("coin"); if (v[1] === me) buzz([20, 20, 40]); }
      if (v[0] === "out") { const q = before[v[1]] || [v[3], v[4]], s = Math.hypot(v[5], v[6]) || 1; fall.push({ in: TB.hole && Math.hypot(v[3], v[4]) < U.HOLE + 30, id: v[1], x: v[3], y: v[4], vx: v[5] * .55 + v[3] / R0 * 90, vy: v[6] * .55 + v[4] / R0 * 90, h: 0, vh: 150, a: 0, va: (v[5] > 0 ? 1 : -1) * (3 + s / 200), t: 0 }); feed.unshift({ a: v[2], b: v[1], l: 3 }); feed.length = Math.min(3, feed.length); if (v[1] === me) { fx.shake(16); buzz([70, 40, 110]); sfx("ko"); aim = null; } else if (v[2] === me) { fx.shake(9); fx.stop = .07; e.feel.score(); pop = 1; sfx("coin"); } else sfx("throw"); }
      if (v[0] === "up") { const [a, b] = pan(v[1]); fx.ring(X(a), Y(b), 46, "#fff3dc", .3, 6); if (v[1] === me) sfx("set"); }
    } };
  const at = v => { const b = e.el.getBoundingClientRect(); return [v.clientX - b.left, v.clientY - b.top]; }, go = (a, p) => { const m = G.dash(a, p, performance.now()); if (!m) { return false; } e.sess.live(m); face[me] = a; roll[me] = .24; sq[me] = -.25; sfx("swing"); sfx("jump"); buzz(10); const [q, w] = pan(me); fx.burst(X(q), Y(w), 7, { k: "smoke", c: "#fff3dc", v: 120, s: 13, l: .35, a: a + Math.PI, w: 1 }); return true; };
  const power = d => clamp((d - 14) / 92, 0, 1);
  e.on("pointerdown", v => { v.preventDefault(); if (aim) return; try { e.el.setPointerCapture(v.pointerId); } catch {} const [a, b] = at(v); aim = { id: v.pointerId, x0: a, y0: b, x: a, y: b }; }); e.on("pointermove", v => { if (aim?.id !== v.pointerId) return; [aim.x, aim.y] = at(v); });
  let queue = null; const up = v => { if (aim?.id !== v.pointerId) return; if (v.type === "pointerup") [aim.x, aim.y] = at(v); const dx = aim.x - aim.x0, dy = (aim.y - aim.y0) / TILT, d = Math.hypot(dx, dy); aim = null; if (d < 14 || !e.live()) return; const a = Math.atan2(dy, dx), p = power(d); if (!go(a, p)) queue = { a, p, l: .4 }; }; e.on("pointerup", up); e.on("pointercancel", () => { aim = null; });
  const K = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }, held = {}; const kd = v => { if (K[v.code]) { held[v.code] = 1; v.preventDefault(); } }, ku = v => { delete held[v.code]; }, off = () => { for (const k in held) delete held[k]; aim = queue = null; }; if (!e.see) { addEventListener("keydown", kd); addEventListener("keyup", ku); addEventListener("blur", off); }
  const cup = (x, id, PX, PY, o = {}) => { const s = (o.big ? 1.36 : 1) * z * 1.3, S = 84 * s, A = e.who(id, "tub"); x.save(); x.translate(PX, PY); if (o.a) { x.translate(0, -S * .4); x.rotate(o.a); x.translate(0, S * .4); } const q = o.sq || 0; x.scale(1 + q * .3, 1 - q * .3); if (o.lean) x.transform(1, 0, o.lean, 1, 0, 0); if (A) A.draw(x, 0, 4 * s, S * 1.62, { a: o.f }); else { rr(x, -S * .26, -S * .72, S * .52, S * .72, 8); x.fillStyle = hue[id]; x.fill(); out(x, 3);
      const face = e.face?.(id);
      if (face) x.drawImage(face, -S * .34, -S * .98, S * .68, S * .68);
    }
    if (o.hurt) for (let i = 0; i < 3; i++) { const a = T * 7 + i * TAU / 3; txt(x, "★", Math.cos(a) * 30 * s, -S * 1.12 + Math.sin(a) * 8 * s, 17 * s, "#ffcf33", { f: BODY, o: INK, lw: 4 }); } x.restore(); };
  return { off: [e.sess.on("w", apply)], end() { removeEventListener("keydown", kd); removeEventListener("keyup", ku); removeEventListener("blur", off); }, step(x, dt, W, H) {
    if (W <= 18 || H <= 0) return;
    T += dt; pop = Math.max(0, pop - dt * 4); const now = performance.now(), wide = W > H * 1.05; z = Math.min((W - 18) / (R0 * 2 + 44), H * (wide ? .74 : .6) / (R0 * 2 * TILT + 40)); cx = W / 2; cy = wide ? H * .56 : H * .49;
    if (!G.w && !e.live()) ready ??= Object.values(U.newRing(ids.map((id, i) => ({ id, tm: i })), Math.random, tb).b);
    if (!e.live() && !intro) { intro = 1; banner = { t: TB.n, s: TB.s, l: 3.2 }; } if (e.live() && G.w) { for (const v of G.step(e.raw || dt, now)) if (v[0] === "hit") { /* 只在伺服器確認後才出聲，避免重複 */ } const w = G.w, L = w.b; for (const a in L) for (const b in L) if (a < b && (a === me || b === me) && !(L[a].down > 0 || L[b].down > 0)) { const A0 = L[a], B0 = L[b], d = Math.hypot(A0.x - B0.x, A0.y - B0.y), m = U.size(A0) + U.size(B0); if (d < m && !(A0.safe > 0 || B0.safe > 0)) { const k = hitKey(a, b), v = -((B0.vx - A0.vx) * (B0.x - A0.x) + (B0.vy - A0.vy) * (B0.y - A0.y)) / (d || 1); if (v > 90 && T - (seenHit[k] || -9) > .3) { seenHit[k] = T; bump(a, b, (A0.x + B0.x) / 2, (A0.y + B0.y) / 2, v); } } }
      const kx = Object.keys(held).reduce((s, k) => s + K[k][0], 0), ky = Object.keys(held).reduce((s, k) => s + K[k][1], 0); if (kx || ky) go(Math.atan2(ky, kx), .62); if (queue) { queue.l -= dt; if (go(queue.a, queue.p) || queue.l <= 0) queue = null; } }
    const o = fx.off(), Tt = U.tableR(ids.length, left), kT = Tt / R0; x.fillStyle = "#23130d"; x.fillRect(0, 0, W, H); const fl = sumoFloor(); for (let i = -1; i < W / 240 + 1; i++) for (let j = -1; j < H / 200 + 1; j++) x.drawImage(fl, i * 240 + o[0] * .4, j * 192 + o[1] * .4, 240.5, 192.5); const vg = x.createRadialGradient(cx, cy, R0 * z * .7, cx, cy, Math.max(W, H) * .72); vg.addColorStop(0, "rgba(20,6,2,.1)"); vg.addColorStop(1, "rgba(14,4,1,.86)"); x.fillStyle = vg; x.fillRect(0, 0, W, H);
    x.save(); x.translate(o[0], o[1]);
    // 掉下去的先畫在桌子後面
    for (const q of fall) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.h += (q.vh - 750 * dt) * dt; q.vh -= 1500 * dt; q.a += q.va * dt; q.back = q.y < 0; if (q.in ? q.t > .34 && !q.hit : q.h < -330 && !q.hit) { q.hit = 1; const PX = q.in ? cx : X(q.x), PY = q.in ? cy : Y(q.y) + 330 * z; fx.burst(PX, PY, 22, { k: "tri", c: ["#dff4ff", "#fff", "#ffcf33"], v: 300, l: .6, s: 9, g: 500, up: 120 }); fx.burst(PX, PY, 12, { c: ["#ffcf33", "#fff6dc"], v: 220, l: .5, s: 8, g: 500, up: 80 }); sfx("crash"); } } for (let i = fall.length; i--;) if (fall[i].t > 1.3) fall.splice(i, 1);
    const falling = b => { for (const q of fall) if (q.back === b && !q.hit && !q.in) cup(x, q.id, X(q.x), Y(q.y) - q.h * z, { a: q.a, hurt: 1 }); }; falling(true);
    ell(x, cx, cy + 58 * z + 20, (Tt + 40) * z, (Tt + 40) * z * TILT); x.fillStyle = "rgba(0,0,0,.42)"; x.fill(); x.beginPath(); x.ellipse(cx, cy + 30 * z, (Tt + 22) * z, (Tt + 22) * z * TILT, 0, 0, Math.PI); x.ellipse(cx, cy, (Tt + 22) * z, (Tt + 22) * z * TILT, 0, Math.PI, 0, true); x.closePath(); x.fillStyle = lg(x, cx - Tt * z, 0, cx + Tt * z, 0, "#4a0704", "#8d120c", "#3d0503"); x.fill(); ell(x, cx, cy + 30 * z, (Tt + 22) * z, (Tt + 22) * z * TILT); x.fillStyle = "#5c0a06"; x.fill();
    x.save(); x.translate(cx, cy); x.scale(z * kT, z * kT * TILT); put(x, tableTex(R0, tb), 0, 0); if (TB.spin) put(x, plateS(Math.round(R0 * .74)), 0, 0, 1, (U.MATCH - left) * TB.spin); x.restore();
    if (TB.hole) { const h = U.HOLE * z; ell(x, cx, cy, h + 9, (h + 9) * TILT); x.fillStyle = "#f0b93c"; x.fill(); ell(x, cx, cy, h + 3, (h + 3) * TILT); x.fillStyle = "#3a0604"; x.fill(); x.save(); ell(x, cx, cy, h, h * TILT); x.clip(); x.fillStyle = "#8d120c"; x.fillRect(cx - h, cy - h, h * 2, h * 2); ell(x, cx, cy + 20 * z, h, h * TILT); x.fillStyle = "#5c0a06"; x.fill(); ell(x, cx, cy + 34 * z, h * .94, h * TILT * .94); x.fillStyle = "#140705"; x.fill(); for (const q of fall) if (q.in) cup(x, q.id, cx + (X(q.x) - cx) * .5, cy + (24 + q.t * 330) * z, { a: q.a * .5, hurt: 1 }); x.restore(); } if (left < U.LAST + 2) { ell(x, cx, cy, (Tt + 4) * z, (Tt + 4) * z * TILT); x.strokeStyle = `rgba(255,240,140,${.35 + Math.sin(T * 11) * .3})`; x.lineWidth = 7 * z + 2; x.stroke(); }
    const L = G.w ? Object.values(G.w.b) : (ready || []).map(b => ({ ...b, safe: 0 })), order = L.filter(b => !(b.down > 0)).map(b => ({ b, p: G.w ? pan(b.id) : [b.x, b.y] })), lead = Math.max(...L.map(b => b.pt), 0);
    const it = G.w?.item; if (it) { const h = Math.abs(Math.sin(T * 4)) * 6; ell(x, X(it[0]), Y(it[1]) + 4, 30 * z * (1.2 + Math.sin(T * 6) * .12), 24 * z); x.strokeStyle = "rgba(255,207,51,.75)"; x.lineWidth = 3; x.stroke(); put(x, bigS(), X(it[0]), Y(it[1]) - 14 * z - h, z * 1.15); }
    // 影子和腳下的圈
    for (const { b, p } of order) { const s = U.size(b), mine = b.id === me; ell(x, X(p[0]) + 5 * z, Y(p[1]) + 4 * z, s * z * 1.02, s * z * .74); x.fillStyle = "rgba(35,8,2,.4)"; x.fill(); ell(x, X(p[0]), Y(p[1]), s * z, s * z * TILT); x.fillStyle = shade(hue[b.id], -.1).replace("rgb", "rgba").replace(")", ",.5)"); x.fill(); x.strokeStyle = mine ? "#ffcf33" : hue[b.id]; x.lineWidth = mine ? 4 : 3; x.stroke(); if (mine && b.cd > 0) { x.beginPath(); x.ellipse(X(p[0]), Y(p[1]), s * z + 6, (s * z + 6) * TILT, 0, -1.57, -1.57 + TAU * (1 - b.cd / (G.w?.cd || U.CD))); x.strokeStyle = "#ffcf33"; x.lineWidth = 4; x.stroke(); } }
    // 瞄準箭頭
    if (aim && my && G.w && !(G.w.b[me]?.down > 0)) { const dx = aim.x - aim.x0, dy = (aim.y - aim.y0) / TILT, d = Math.hypot(dx, dy); if (d > 14) { const a = Math.atan2(dy, dx), p = power(d), len = U.slide(TB, p), [q, w] = pan(me); face[me] = a; x.save(); x.translate(X(q), Y(w)); x.scale(z, z * TILT); x.rotate(a); const l0 = 44, l1 = Math.max(l0 + 34, len), wd = 11 + p * 9; x.beginPath(); x.moveTo(l0, -wd * .55); x.lineTo(l1 - 30, -wd); x.lineTo(l1 - 30, -wd * 2.1); x.lineTo(l1 + 8, 0); x.lineTo(l1 - 30, wd * 2.1); x.lineTo(l1 - 30, wd); x.lineTo(l0, wd * .55); x.closePath(); x.fillStyle = lg(x, l0, 0, l1, 0, "rgba(255,246,220,.25)", p > .75 ? "#ff6a3c" : "#ffcf33"); x.fill(); out(x, 3.5, "rgba(42,22,16,.85)"); x.restore(); } }
    const items = [...order.map(q => ({ y: q.p[1], ...q })), ...(TB.hole ? [] : [{ y: 26, pot: 1 }])].sort((a, b) => a.y - b.y);
    for (const q of items) { if (q.pot) { put(x, potS(), X(0), Y(0) - 20 * z, z * .98 * (1 + Math.sin(T * 7) * .008)); if (fx.emit(9.6)) fx.add({ x: X((Math.random() - .5) * 50), y: Y(0) - 34 * z, k: "smoke", s: 15, c: "#fff3dc", vy: -46, l: 1 }); continue; }
      const { b, p } = q, id = b.id, sp = Math.hypot(b.vx, b.vy); sq[id] = (sq[id] || 0) * .0004 ** dt; roll[id] = Math.max(0, (roll[id] || 0) - dt); if (sp > 60 && id !== me || sp > 60 && !aim) face[id] = Math.atan2(b.vy, b.vx); if (sp > 330 && fx.emit(30.0)) fx.add({ x: X(p[0]), y: Y(p[1]) + 2, s: 5 + Math.random() * 4, c: "#fff6dc", l: .3 }); if (b.safe > 0 && (fx.calm || (T * 9 | 0) % 2)) x.globalAlpha = .5; cup(x, id, X(p[0]), Y(p[1]) + 8 * z, { big: b.big > 0, sq: sq[id], lean: clamp(b.vx / 2600, -.3, .3), f: face[id], hurt: sq[id] > .2, fast: sp > 300 }); x.globalAlpha = 1; }
    // 名牌避開排行與已畫的人名，擠不下就留頭像。
    const tags = [{ x: 57, y: wide ? 135 : 110, w: 59, h: wide ? 75 : 51 }, { x: W/2, y: 32, w: 90, h: 32 }];
    const ordered = order.slice().sort((a,b)=>+(b.b.id===me)-+(a.b.id===me)||ids.indexOf(a.b.id)-ids.indexOf(b.b.id));
    for (const {b,p} of ordered) {
      const a=X(p[0]), y=Y(p[1]), h=(b.big>0?190:142)*z;
      tags.push({x:a,y:y-h*.39,w:36*z,h:h*.42});
      if (g.A) teamMark(x,a,y,team(b.id));
    }
    for (const {b,p} of ordered) {
      const mine=b.id===me, h=(b.big>0?190:142)*z, a=X(p[0]), y=Y(p[1]);
      const n=mine ? b.cd>0 ? "你 "+Math.ceil(b.cd*10)/10 : "你" : tvName(e.c.raw(b.id));
      const fs=e.tv?24:mine?16:15, w=mine?30:[...n].length*fs/2+5;
      const first=lead>0 && b.pt===lead && L.filter(q=>q.pt===lead).length===1;
      const tag=place(b.id,tags,W,H,a,y,w,fs/2+6,[-h-10,32,-h-fs-20,60],mine);
      if (mine) e.locate?.(a,y-46*z,35);
      if (!tag) { if (!g.A) teamMark(x,a,y,-1,4,hue[b.id]); continue; }
      if (mine) { rr(x,tag.x-w+2,tag.y-12,2*w-4,24,9); x.fillStyle="#ffcf33"; x.fill(); }
      label(x,n,tag.x,tag.y,fs,mine?INK:first?"#ffcf33":"#fff3dc",{w:900,f:BODY,o:mine?"#ffcf33":INK,lw:4});
    }
    falling(false); fx.draw(x); x.restore();
    // 上方：時間、分數、排名
    const s = Math.ceil(left); if (s !== tk) { tk = s; heat(s <= 20); if (s <= 5 && s > 0 && e.live()) sfx("count"); } label(x, left <= 0 ? "驟死" : String(s), W / 2, 40, left <= 0 ? 38 : 48, s < 10 ? "#ff7a5c" : "#fff3dc", { o: INK, lw: 9 }, 1 + (s < 10 ? Math.abs(Math.sin(T * 5)) * .18 : 0)); if (my) { label(x, String(my[8]), W - 24, 40, 42, "#ffcf33", { o: INK, lw: 8, a: "right" }, 1 + pop * .3); label(x, "分", W - 16, 74, 14, "#fff3dc", { w: 900, f: BODY, o: "rgba(28,10,4,.8)", lw: 4, a: "right" }); }
    if (g.A) for (const t of [0, 1]) { const v = L.filter(b => team(b.id) === t), n = v.length ? v.reduce((q, b) => q + b.pt, 0) / v.length : 0; label(x, String(Math.round(n * 10) / 10), W / 2 + (t ? 74 : -74), 40, 32, t ? "#ffb3a3" : "#a9d3ff", { o: INK, lw: 7 }); }
    scoreStrip(x,e,[...L].sort((a, b) => b.pt - a.pt).slice(0, e.sess.screen ? 12 : wide ? 6 : 4),(b, i) => { const y = 72 + i * 24; x.fillStyle = b.id === me ? "#ffcf33" : "rgba(22,8,4,.7)"; rr(x, 8, y - 10.5, 104, 21, 7); x.fill(); ell(x, 19, y, 5.5, 5.5); x.fillStyle = hue[b.id]; x.fill(); label(x, e.c.raw(b.id).slice(0, 4), 29, y + 1, 13.5, b.id === me ? INK : "#fff3dc", { a: "left", w: 900, f: BODY }); label(x, String(b.pt), 105, y + 1, 14, b.id === me ? INK : "#ffcf33", { a: "right", w: 900, f: BODY }); });
    feed = feed.filter(q => (q.l -= dt) > 0); feed.forEach((q, i) => { const t = q.a === me ? `撞下${tvName(e.c.raw(q.b))} +2` : q.a ? `${tvName(e.c.raw(q.a))} 撞下 ${tvName(e.c.raw(q.b))}` : `${e.c.raw(q.b)} 自己滑下去`, w = [...t].length * 14 + 18, y = 76 + i * 26; x.globalAlpha = Math.min(1, q.l * 2); x.fillStyle = q.b === me ? "rgba(213,38,28,.92)" : q.a === me ? "#ffcf33" : "rgba(22,8,4,.76)"; rr(x, W - 8 - w, y - 11, w, 22, 7); x.fill(); label(x, t, W - 17, y + 1, 14, q.a === me ? INK : "#fff3dc", { a: "right", w: 900, f: BODY }); x.globalAlpha = 1; });
    e.feel.clock(left);
    e.feel.down(my && G.w?.b[me]?.down, "掉下去了");
    if (banner && (banner.l -= dt) > 0 && !e.feel.fell) {
      if (banner.s && W <= H) label(x, banner.t + "　" + banner.s, W / 2, H - 27, 18, "#ffcf33", { o: INK, lw: 5 });
      else {
        const X = banner.s ? W * .86 : W / 2, Y = banner.s ? H * .42 : H * .235;
        label(x, banner.t, X, Y, banner.s ? 38 : 46, "#ffcf33", { o: INK, lw: 11 }, fx.calm ? 1 : 1 + clamp(banner.l - (banner.s ? 2.95 : 1.35), 0, 1) * 2);
        if (banner.s) label(x, banner.s, X, Y + 34, 17, "#fff3dc", { w: 900, f: BODY, o: "rgba(28,10,4,.9)", lw: 6 });
      }
    }
    // 手指拉多遠
    if (aim) { ell(x, aim.x0, aim.y0, 46, 46); x.strokeStyle = "rgba(255,243,220,.4)"; x.lineWidth = 3; x.stroke(); ell(x, aim.x, aim.y, 20, 20); x.fillStyle = "rgba(255,243,220,.85)"; x.fill(); } window.App && window.probe?.({ now, me: G.w && pan(me), op: order.filter(q => q.b.id !== me).map(q => [q.b.id, ...q.p]), err: G.err, shots: 0, down: G.w?.b[me]?.down }); } };
}
const sumoFloor = () => sprite("sfloor", 300, 240, x => { x.fillStyle = "#3a2218"; x.fillRect(-150, -120, 300, 240); const r = rng(8); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const l = (i + j) % 2, b = l ? [120, 92, 68] : [86, 58, 42]; x.fillStyle = `rgb(${b.map(q => q + (r() - .5) * 10 | 0)})`; rr(x, -148 + i * 150, -118 + j * 120, 146, 116, 7); x.fill(); x.fillStyle = "rgba(255,255,255,.06)"; rr(x, -144 + i * 150, -114 + j * 120, 138, 7, 3); x.fill(); } for (let i = 0; i < 60; i++) { ell(x, -150 + r() * 300, -120 + r() * 240, 1 + r() * 2, 1 + r()); x.fillStyle = `rgba(${r() < .5 ? "20,8,4" : "240,215,180"},.25)`; x.fill(); } }, 1.5);

// ═════ 酒蟲大戰 ═════ 場地是一鍋鴛鴦鍋
function snake(e) {
  const place = tagLayout();
  const fx = e.fx, me = e.me, buf = [], play = new Playout(67), C = N.SZ / 2; const P = new Worm(); let follow = null, bump = null, want = null, drag = null, T = 0, last = 0, cam = { x: C, y: C, z: 1 }, dead = 0, ate = 0; const pot = potTex(), hue = {}, ahd = {}, exits = []; [...(e.g.order || e.c.ids), ...Object.keys(e.g.cpu || {})].forEach((id, i) => hue[id] = HUES[i % 12]); const BL = ["#2f7fd0", "#56a8f0", "#1b5da3", "#3fb6d9", "#6b7bd6", "#1fa9a5"], RD = ["#e8472b", "#ff7a4d", "#b52a18", "#ef6fa0", "#f0a81f", "#d14b6b"]; if (e.g.A) { e.g.A.forEach((id, i) => hue[id] = BL[i % 6]); e.g.B.forEach((id, i) => hue[id] = RD[i % 6]); Object.keys(e.g.cpu || {}).forEach((id, i) => hue[id] = (sideOf(e.g, id) ? RD : BL)[5 - i % 6]); }
  const apply = m => { if (m.k !== "snake") return; play.push(m.at, performance.now()); play.echo(e.sess.lag || 1); buf.push(m); if (buf.length > 20) buf.shift(); const s = m.s.find(q => q[0] === me); if (s) { const was = P.alive; P.sync(s, performance.now()); if (P.alive && !was) { if (dead > 0) { e.feel.note("回來了！","#ffcf33"); buzz([12,38,12]); } follow = null; want = null; bump = null; dead = 0; } }
    for (const v of m.e) { if (v[0] === "eat" && v[1] === me) { sfx("eat"); ate = 1; e.feel.score(); fx.burst(P.x, P.y, 5, { c: "#ffe08a", v: 90, l: .3, s: 5 }); } if (v[0] === "boil" && v[1] === me) { sfx("bad"); buzz([40, 40, 40]); } if (v[0] === "die") { fx.burst(v[3], v[4], 40, { c: [hue[v[1]] || "#fff", "#fff3dc"], v: 420, l: .8, s: 12 }); fx.ring(v[3], v[4], 150, "#fff", .45, 12); if (v[1] !== me) {
        exits.unshift({ text: tvName(e.c.raw(v[1])) + (m.s.find(q => q[0] === v[1])?.[7] ? " 被撞" : " 出局"), until: T + 2 });
        if (exits.length > 2) exits.pop();
      } if (v[1] === me && bump) continue; sfx("ko"); fx.shake(v[1] === me ? 24 : 8); if (v[1] === me) { bump = [v[3], v[4], v[2], v[5]]; buzz([80, 40, 140]); fx.stop = .12; } } } };
  const pt = v => { const b = e.el.getBoundingClientRect(); return [v.clientX - b.left, v.clientY - b.top]; }; e.on("pointerdown", v => { v.preventDefault(); e.el.setPointerCapture(v.pointerId); const [X, Y] = pt(v);
    const mine = buf[buf.length-1]?.s.find(q => q[0] === me);
    if (mine && !mine[4] && !mine[7]) {
      const live = buf[buf.length-1].s.filter(q => q[4]);
      if (live.length) follow = live[(live.findIndex(q => q[0] === follow) + 1) % live.length]?.[0];
      return;
    }
    if (drag) return; drag = { id: v.pointerId, x: X, y: Y, cx: X, cy: Y }; if (v.pointerType === "mouse") want = Math.atan2(Y - e.H / 2, X - e.W / 2); }); e.on("pointermove", v => { const [X, Y] = pt(v); if (v.pointerType === "mouse") { want = Math.atan2(Y - e.H / 2, X - e.W / 2); return; } if (drag?.id !== v.pointerId) return; drag.cx = X; drag.cy = Y; const dx = X - drag.x, dy = Y - drag.y, d = Math.hypot(dx, dy); if (d > 6) want = Math.atan2(dy, dx); if (d > 20) { drag.x = X - dx / d * 20; drag.y = Y - dy / d * 20; } }); const up = v => { if (drag?.id === v.pointerId) drag = null; }; e.on("pointerup", up); e.on("pointercancel", up); e.on("lostpointercapture", up);
  const kd = v => { const k = { ArrowUp: -1.571, KeyW: -1.571, ArrowDown: 1.571, KeyS: 1.571, ArrowLeft: 3.1416, KeyA: 3.1416, ArrowRight: 0, KeyD: 0 }[v.code]; if (k !== undefined) want = k; }; addEventListener("keydown", kd);
  const tags = [], heads = [];
  const body = (x, pts, col, w, id, a, z, W, H) => { if (pts.length < 2) return;
    // 整條在畫面外才略過繪製，碰撞仍用完整座標。
    const dx = W/(2*z)+85, dy = H/(2*z)+85;
    if (Math.abs(pts[0][0]-cam.x) > dx || Math.abs(pts[0][1]-cam.y) > dy) {
      const sx = Math.sign(pts[0][0]-cam.x), sy = Math.sign(pts[0][1]-cam.y);
      if (pts.every(p => (p[0]-cam.x)*sx > dx) || pts.every(p => (p[1]-cam.y)*sy > dy)) return;
    }
    const line = (lw, c, dy = 0) => { x.strokeStyle = c; x.lineWidth = lw; x.lineCap = x.lineJoin = "round"; x.beginPath(); x.moveTo(pts[0][0], pts[0][1] + dy); for (let i = 1; i < pts.length - 1; i++) x.quadraticCurveTo(pts[i][0], pts[i][1] + dy, (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2 + dy); x.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1] + dy); x.stroke(); }; line(w * 2 + 4, "rgba(30,6,0,.28)", 9); line(w * 2 + 5, shade(col, -.62)); line(w * 2, col); line(w * 1.25, shade(col, .2), -w * .2); for (let i = 3; i < pts.length - 1; i += 3) { ell(x, pts[i][0], pts[i][1], w * .64, w * .64); x.fillStyle = shade(col, -.2); x.fill(); ell(x, pts[i][0] - 1.5, pts[i][1] - 3, w * .36, w * .3); x.fillStyle = shade(col, .5); x.fill(); } line(w * .4, "rgba(255,255,255,.33)", -w * .58);
    const [X, Y] = pts[0]; x.save(); x.translate(X, Y); x.rotate(a); ell(x, 2, 0, w * 1.3, w * 1.2); x.fillStyle = rg(x, 5, -6, 2, w * 1.5, shade(col, .42), col); x.fill(); out(x, 3, shade(col, -.62)); for (const s of [-1, 1]) { ell(x, 9, s * 8.5, 7, 7.4); x.fillStyle = "#fff"; x.fill(); out(x, 2, shade(col, -.62)); ell(x, 11.500, s * 8.5, 3.7, 4.2); x.fillStyle = "#160a06"; x.fill(); ell(x, 13, s * 8.5 - 1.6, 1.4, 1.4); x.fillStyle = "#fff"; x.fill(); ell(x, 2, s * 14, 4, 2.7); x.fillStyle = "rgba(255,120,110,.75)"; x.fill(); } x.restore();
    const mine = id === me, h = e.tv ? 24 : 13, name = mine ? "你" : tvName(e.c.raw(id));
    const gx = (X-cam.x)*z + W/2, gy = (Y-cam.y)*z + H/2;
    if (gx < 0 || gx > W || gy < 0 || gy > H) return;
    const gap = w*z*1.3 + h;
    heads.push({id,gx,gy,name,h,mine,gap,col});
    tags.push({x:gx,y:gy,w:w*z*1.3,h:w*z*1.3});
  };
  return { off: [e.sess.on("w", apply)], end() { removeEventListener("keydown", kd); }, step(x, dt, W, H) {
    T += dt; ate = Math.max(0, ate - dt * 5); const L = buf[buf.length - 1], go = e.live(); if (P.alive && go && L) { const m = P.step(want, e.raw || dt, performance.now()); if (m) e.sess.live(m); }
    if (P.on && !P.alive) dead += e.raw || dt; let fx0 = P.on ? P : null; if ((e.see || P.on && !P.alive) && L) { const lead = (follow && L.s.find(s => s[4] && s[0] === follow)) || L.s.reduce((best,s) => s[4] && (!best || s[5] > best[5]) ? s : best, null); if (lead && (e.see || dead > 1.6 || follow)) { fx0 = { x: lead[1], y: lead[2] }; if (!e.see) follow = lead[0]; } } const tv = e.sess.screen, base = tv ? Math.min(W, H) / (2 * (L?.r || C) + 150) : W > H ? Math.max(W / 1530, H / 920) : Math.max(W / 760, H / 1350), k = 1 - .003 ** dt; if (tv) { cam.x = cam.y = C; } else if (fx0) { cam.x = lerp(cam.x, fx0.x, k); cam.y = lerp(cam.y, fx0.y, k); } cam.tz = cam.tz ? lerp(cam.tz, base, 1 - .1 ** dt) : base; const z = tv ? cam.tz : base, o = fx.off();
    x.fillStyle = "#2b1a12"; x.fillRect(0, 0, W, H); x.save(); x.translate(W / 2 + o[0], H / 2 + o[1]); x.scale(z, z); x.translate(-cam.x, -cam.y); x.drawImage(pot, C - 940, C - 940, 1880, 1880); if (!L) { x.restore(); return; }
    for (let i = 0; i < 26; i++) { const p = (T * .5 + i * .37) % 1, a = i * 2.4, r = 60 + (i * 137) % 690; ell(x, C + Math.cos(a) * r, C + Math.sin(a) * r, 6 + p * 15, 5 + p * 13); x.strokeStyle = `rgba(255,255,255,${(1 - p) * .35})`; x.lineWidth = 3; x.stroke(); }
    const R = N.radiusAt(L.tm + (e.sess.now() - L.at) / 1000); if (R < 799) { x.beginPath(); x.arc(C, C, 960, 0, TAU); x.arc(C, C, R, 0, TAU, true); x.fillStyle = "rgba(24,7,3,.66)"; x.fill(); for (const [w, c] of [[20, "#3a4046"], [11, "#c5ccd2"], [4, "#ffffff"]]) { x.beginPath(); x.arc(C, C, R + 8, 0, TAU); x.strokeStyle = c; x.lineWidth = w; x.stroke(); } for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + T * .1; fx.p.length < 160 && fx.emit(3.0) && fx.add({ x: C + Math.cos(a) * R, y: C + Math.sin(a) * R, k: "smoke", s: 26, c: "#fff3dc", vy: -34, l: 1.1 }); } }
    const drop = v => sprite("drop" + v, 44, 44, q => { ell(q, 0, 11, 10, 4); q.fillStyle = "rgba(30,6,0,.3)"; q.fill(); const s = v > 1 ? 1.3 : 1; q.beginPath(); q.moveTo(0, -14 * s); q.bezierCurveTo(4 * s, -6 * s, 10 * s, -1 * s, 10 * s, 5 * s); q.arc(0, 5 * s, 10 * s, 0, Math.PI); q.bezierCurveTo(-10 * s, -1 * s, -4 * s, -6 * s, 0, -14 * s); q.fillStyle = rg(q, -3, 0, 1, 17, "#fff2b8", "#ffc02e", "#d9820a"); q.fill(); out(q, 2, "#7a4305"); ell(q, -3.5 * s, 3 * s, 2.4 * s, 3.8 * s, .3); q.fillStyle = "rgba(255,255,255,.85)"; q.fill(); }); for (const f of L.f) put(x, drop(f[3]), f[1], f[2] + Math.sin(T * 5 + f[0]) * 3, 1 + Math.sin(T * 6 + f[0]) * .06);
    for (const [hx, hy, left, id] of L.h || []) { // 滾泡：圈圈越來越實，滿了就燙熟
      const p = clamp(1 - left / N.WARN, 0, 1); ell(x, hx, hy, N.BOIL, N.BOIL); x.fillStyle = `rgba(255,70,20,${.2 + p * .35})`; x.fill(); x.strokeStyle = "#fff3dc"; x.lineWidth = 7; x.setLineDash([22, 14]); x.lineDashOffset = -T * 60; x.stroke(); x.setLineDash([]);
      for (let i = 0; i < 12; i++) { const b = (T * 1.6 + i * .31) % 1, a = i * 2.4, d = N.BOIL * .85 * Math.sqrt((i * .37) % 1); ell(x, hx + Math.cos(a) * d, hy + Math.sin(a) * d, 5 + b * 17, 5 + b * 15); x.strokeStyle = `rgba(255,255,255,${(1 - b) * .9})`; x.lineWidth = 4; x.stroke(); }
      if (id === me) txt(x, "這裡滾了，快走！", hx, hy - N.BOIL - 24, 34, "#ffcf33", { o: INK, lw: 9 }); }
    const now = performance.now(), tp = play.time(now, e.raw || dt), { a: Aa, b: B, k: q } = between(buf, tp), bods = [], lead = P.alive && !e.see ? clamp((play.ahead(now) - tp) / 1000, 0, .26) : 0;
    tags.length = 0;
    tags.push({ x: W/2, y: 32, w: W/2, h: 32 }, { x: 64, y: 64, w: 64, h: (tv ? 12 : 5)*27 });
    if (exits[0]?.until > T) tags.push({ x: W-70, y: 88, w: 70, h: 28 });
    if (P.alive) tags.push({ x: W/2+(P.x-cam.x)*z, y: H/2+(P.y-cam.y)*z, w: N.HR*z*1.3, h: N.HR*z*1.3 });
    for (const s of [...B.s].sort((a, b) => (a[0] === me) - (b[0] === me))) { if (!s[4]) continue; const a = Aa.s.find(v => v[0] === s[0]) || s, mine = s[0] === me && P.on; const pts = [mine ? [P.x, P.y] : [lerp(a[1], s[1], q), lerp(a[2], s[2], q)]]; let ha = mine ? P.a : N.turnTo(a[3], s[3], 9 * q);
      // 別人的頭往前推到伺服器現在的位置，切到面前時看到的才是真的位置
      if (!mine) { const m = ahd[s[0]] ||= { w: 0, l: 0 }, f = 1 - Math.exp(-(e.raw || dt) * 12), gap = (B.at - Aa.at) / 1000; m.w += ((gap > 0 ? clamp(Math.atan2(Math.sin(s[3] - a[3]), Math.cos(s[3] - a[3])) / gap, -N.TURN, N.TURN) * .5 : 0) - m.w) * f; m.l += (lead - m.l) * f; let [hx, hy] = pts[0]; for (let i = 0; i < 4; i++) { const t = m.l / 4; ha += m.w * t; hx += Math.cos(ha) * N.SPD * t; hy += Math.sin(ha) * N.SPD * t; pts.unshift([hx, hy]); } if (window.HS) { const o = HS[s[0]]; if (o) HD.push(Math.hypot(hx - o[0], hy - o[1]) / Math.max(.008, e.raw || dt) / 60); HS[s[0]] = [hx, hy]; } }
      const b = mine ? L.s.find(v => v[0] === me)[6] : s[6]; for (let j = 0; j < b.length; j += 2) { const d = Math.hypot(b[j] - pts[0][0], b[j + 1] - pts[0][1]); if (pts.length > 1 && mine || d > 13) pts.push([b[j], b[j + 1]]); } if (!mine && !s[8]) bods.push({ id: s[0], pts, len: s[9] }); body(x, pts, hue[s[0]] || HUES[0], N.HR, s[0], ha, z, W, H);
      if (mine && !go) {
        e.locate?.(P.x,P.y,30);
        ell(x, pts[0][0], pts[0][1], N.HR + 10, N.HR + 10);
        x.strokeStyle = "#ffcf33"; x.lineWidth = 5; x.stroke();
      } }
    if(bump && !P.alive && dead<1.6) tags.push({x:W/2+(bump[0]-cam.x)*z,y:H/2+(bump[1]+92-cam.y)*z,w:155*z,h:27*z});
    for (let j=heads.length-1;j>=0;j--) {
      const {id,gx,gy,name,h,mine,gap,col}=heads[j];
      const tag=place(id,tags,W,H,gx,gy,[...name].length*h/2+3,h/2+2,[-gap,gap,-gap-h-5,gap+h+5],mine||id===follow);
      if (tag) label(x,name,cam.x+(tag.x-W/2)/z,cam.y+(tag.y-H/2)/z,h,mine?"#ffcf33":"#fff3dc",{w:900,f:BODY,o:INK,lw:3},1/z);
      if (e.g.A || !tag) teamMark(x,cam.x+(gx-W/2)/z,cam.y+(gy-H/2)/z,e.g.A?sideOf(e.g,id):-1,5/z,col);
    }
    heads.length=0;
    // 畫面上碰到了才算撞到
    { const row = L.s.find(s => s[0] === me); if (go && P.alive && row && !row[8]) { const m = P.touch(bods, R, row[9], now); if (m) { e.sess.live(m); bump = [P.x, P.y, m.by]; fx.burst(P.x, P.y, 40, { c: [hue[me], "#fff3dc"], v: 420, l: .8, s: 12 }); fx.ring(P.x, P.y, 150, "#fff", .45, 12); sfx("ko"); buzz([80, 40, 140]); fx.shake(24); fx.stop = .12; } } }
    // 撞到哪裡，圈起來看清楚
    if (bump && !P.alive && dead < 1.6) { const k = Math.min(1, dead * 5); ell(x, bump[0], bump[1], 90 - k * 34, 90 - k * 34); x.strokeStyle = "#ffcf33"; x.lineWidth = 7; x.stroke(); label(x, bump[2] === "pot" ? bump[3] ? "被煮熟了" : "撞到鍋邊" : `撞到${e.c.raw(bump[2])}`, bump[0], bump[1] + 92, 40, "#ffcf33", { o: INK, lw: 9 }); }
    fx.draw(x); x.restore();
    if (go && P.alive && W > H && !e.see) {
      const distant = [];
      for (const s of B.s) if (s[4] && s[0] !== me && (Math.abs(s[1]-cam.x)*z >= W/2 || Math.abs(s[2]-cam.y)*z >= H/2))
        distant.push({x:s[1],y:s[2],color:hue[s[0]],side:e.g.A?sideOf(e.g,s[0]):-1});
      if (distant.length) arrows(x,edgeMarks(distant,P,cam.x,cam.y,z,W,H,tags));
    }
    // 淘汰訊息排在分數下，撞擊處只留下自己的原因。
    for (let i = 0; i < exits.length; i++) {
      const q = exits[i], y = 75 + i * 27;
      if (q.until <= T) break;
      x.fillStyle = "rgba(34,12,4,.8)"; rr(x, W - 140, y - 12, 132, 24, 7); x.fill();
      label(x, q.text, W - 15, y, 14, "#ffdf92", { a: "right", w: 900, f: BODY });
    }
    const al = L.s.filter(s => s[4]).length, my = L.s.find(s => s[0] === me); txt(x, `剩 ${al} 隻`, W / 2, 40, 40, "#fff3dc", { o: INK, lw: 9 }); if (!e.see) { put(x, drop(1), W - 76, 40, .95 + ate * .3); txt(x, String(my?.[5] ?? 0), W - 44, 40, 38 * (1 + ate * .2), "#ffcf33", { o: INK, lw: 8 }); } scoreStrip(x,e,[...L.s].sort((a, b) => b[4] - a[4] || b[5] - a[5]).slice(0, e.sess.screen ? 12 : 5),(s, i) => { const y = 74 + i * 27; x.globalAlpha = s[4] ? 1 : .45; x.fillStyle = "rgba(22,8,4,.66)"; rr(x, 8, y - 12, 116, 24, 7); x.fill(); teamMark(x,19,y,e.g.A?sideOf(e.g,s[0]):-1,5.5,hue[s[0]]); txt(x, e.c.raw(s[0]).slice(0, 4), 30, y + 1, 16, "#fff3dc", { a: "left", w: 900, f: BODY }); txt(x, String(s[5]), 118, y + 1, 17, "#ffcf33", { a: "right", w: 900, f: BODY }); }); x.globalAlpha = 1; e.feel.clock(N.LIMIT-L.tm); if (my && !my[4]) txt(x, my[7] ? "再 " + my[7].toFixed(1) + " 秒回鍋" : follow ? "看 " + tvName(e.c.raw(follow)) + "　點一下換人" : "出局了，點一下觀戰", W / 2, H - 32, 18, "#fff3dc", { o: INK, lw: 7 });
    if (drag && my?.[4]) { ell(x, drag.cx, drag.cy, 50, 50); x.strokeStyle = "rgba(255,243,220,.5)"; x.lineWidth = 3; x.stroke(); ell(x, drag.cx + Math.cos(want ?? 0) * (want === null ? 0 : 27), drag.cy + Math.sin(want ?? 0) * (want === null ? 0 : 27), 22, 22); x.fillStyle = "rgba(255,207,51,.9)"; x.fill(); } } };
}
let potC; function potTex() { if (potC) return potC; const c = potC = document.createElement("canvas"); c.width = c.height = 1500; const x = c.getContext("2d"), r = rng(31); x.scale(1500 / 1880, 1500 / 1880); x.translate(940, 940); ell(x, 0, 20, 900, 900); x.fillStyle = "rgba(0,0,0,.35)"; x.fill(); for (const [q, ...s] of [[898, "#eef1f3", "#8f979e", "#dfe4e8"], [872, "#9aa2a9", "#5f676e", "#aab2b8"], [842, "#6c747b", "#3f464c", "#7f878e"]]) { ell(x, 0, 0, q, q); x.fillStyle = lg(x, -q, -q, q, q, ...s); x.fill(); } x.save(); ell(x, 0, 0, 816, 816); x.clip(); const half = red => { x.beginPath(); x.moveTo(0, -830); x.bezierCurveTo(420, -420, -420, 420, 0, 830); if (red) { x.lineTo(-900, 900); x.lineTo(-900, -900); } else { x.lineTo(900, 900); x.lineTo(900, -900); } x.closePath(); }; half(1); x.fillStyle = rg(x, -330, -60, 40, 900, "#e2502a", "#c2331a", "#94200f"); x.fill(); half(0); x.fillStyle = rg(x, 330, 60, 40, 900, "#fbeccb", "#efd6a4", "#d3b078"); x.fill(); for (let i = 0; i < 330; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 800, X = Math.cos(a) * q, Y = Math.sin(a) * q, red = X < Math.sin(Y / 830 * Math.PI) * -120; ell(x, X, Y, 5 + r() * 25, 4 + r() * 19); x.fillStyle = red ? `rgba(255,${150 + r() * 60 | 0},70,${.1 + r() * .22})` : `rgba(255,252,232,${.14 + r() * .28})`; x.fill(); if (r() < .4) { x.strokeStyle = red ? "rgba(255,215,130,.35)" : "rgba(255,255,255,.6)"; x.lineWidth = 2; x.stroke(); } } const bits = [(X, Y, a) => { x.save(); x.translate(X, Y); x.rotate(a); x.beginPath(); x.moveTo(-34, 0); x.quadraticCurveTo(-4, -17, 34, -6); x.quadraticCurveTo(4, 15, -34, 0); x.fillStyle = "#b81a12"; x.fill(); out(x, 3, "#6a0c07"); x.restore(); }, (X, Y, a) => { for (let i = 0; i < 4; i++) { ell(x, X + Math.cos(a + i * 1.7) * 24, Y + Math.sin(a + i * 1.7) * 24, 10, 8, a); x.strokeStyle = "#3f8f3f"; x.lineWidth = 5; x.stroke(); } }, (X, Y, a) => { x.save(); x.translate(X, Y); x.rotate(a); ell(x, 0, 0, 38, 33); x.fillStyle = rg(x, -8, -9, 4, 40, "#b27a48", "#7c4a25"); x.fill(); out(x, 3.5, "#4b2a12"); x.strokeStyle = "#f3dfbd"; x.lineWidth = 7; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(-20, 0); x.lineTo(20, 0); x.stroke(); x.rotate(1.047); } x.restore(); }, (X, Y, a) => { x.save(); x.translate(X, Y); x.rotate(a); rr(x, -29, -23, 58, 46, 9); x.fillStyle = "#fffaf0"; x.fill(); out(x, 3, "#cdb68a"); x.fillStyle = "rgba(200,170,110,.25)"; rr(x, -29, 9, 58, 14, 7); x.fill(); x.restore(); }]; x.globalAlpha = .82; for (let i = 0; i < 54; i++) { const a = r() * TAU, q = 90 + Math.sqrt(r()) * 660; bits[r() * 4 | 0](Math.cos(a) * q, Math.sin(a) * q, r() * TAU); } x.globalAlpha = 1; x.beginPath(); x.moveTo(0, -830); x.bezierCurveTo(420, -420, -420, 420, 0, 830); for (const [w, q] of [[32, "#4a5259"], [22, "#c8cfd5"], [7, "#ffffff"]]) { x.strokeStyle = q; x.lineWidth = w; x.stroke(); } const g = x.createRadialGradient(0, 0, 560, 0, 0, 820); g.addColorStop(0, "rgba(40,8,0,0)"); g.addColorStop(1, "rgba(40,8,0,.5)"); x.fillStyle = g; x.fillRect(-900, -900, 1800, 1800); x.restore(); return c; }

// ═════ 醉步回家 ═════
// 只用同桌已送出的分數，平手不算換手。
function rival(e) {
  let next = 0, until = 0, was = 0, name = "", line = "", call = "";
  return (x, W, score) => {
    const now = performance.now();
    if (now >= next) {
      next = now + 200;
      let top = -1;
      name = "";
      for (const p of e.c.S.players) {
        const d = e.pos[p.id]?.d;
        if (!p.on || p.off || p.id === e.me || !d || d[0] <= top) continue;
        top = d[0]; name = p.name;
      }
      if (!name) return;
      name = [...name].slice(0,4).join("");
      const gap = score - top;
      if (gap * was < 0) {
        until = now + 1100;
        call = gap > 0 ? "你超車了" : "被超車了";
      }
      if (gap) was = gap;
      line = gap ? (gap > 0 ? "領先 " : "差 ") + Math.abs(gap) : "並列第一";
    }
    if (!name) return;
    const hot = now < until, X = W - 53;
    const cheer = !hot && e.cheer?.until > now && e.cheer;
    rr(x,X-47,9,94,53,10); x.fillStyle = hot || cheer ? "#ad2017" : "#482116"; x.fill();
    label(x,e.g.pot ? e.medal() : cheer ? cheer.name : name,X,24,e.g.pot ? 12 : 14,"#fff3dc",{f:BODY,w:900});
    label(x,hot ? call : cheer ? cheer.shout : line,X,46,17,"#ffcf33",{f:BODY,w:900});
  };
}
function run(e) {
  let shortcut = 0, peak = false, accuracy = 0;
  const meters = () => Math.floor(d / 50) + shortcut;
  const sprint = () => e.g.finale && d >= 4500;
  const place = tagLayout();
  const fx = e.fx, r = rng(e.seed), G = 2150, obs = [], pass = savePlay(); let cleared = false, assists = 0, helped = false; let d = 0, y = 0, vy = 0, jumps = 0, totalJumps = 0, sp = 300, T = 0, dead = 0, next = 520, sent = 0, squash = 0; e.lab = "";
  const more = () => { while (next < d + 1500) { const k = r(), t = next === 520 ? ["cone", "bag", "cat"][e.seed % 3] : k < .3 ? "cone" : k < .5 ? "bag" : k < .68 ? "moto" : k < .86 ? "cat" : "sign"; const w = { cone: 34, bag: 46, moto: 88, cat: 46, sign: 44 }[t], h = { cone: 46, bag: 36, moto: 60, cat: 34, sign: 78 }[t]; obs.push({ x: next, t, w, h }); if (t === "cone" && r() < .35) obs.push({ x: next + 38, t: "cone", w, h }); next += (330 + r() * 330) * (1 + Math.min(.75, next / 26000)); } };
  const jump = v => { v?.preventDefault?.(); if (!e.live() || dead) return; if (jumps < 2 || (jumps === 2 && (helped || pass.spend()))) { if (jumps === 2) { helped = false; fx.pop("第三跳！", e.W / 2, e.H * .45, "#ffcf33", 30); } vy = jumps ? 700 : 780; jumps++; totalJumps++; squash = -.3; sfx(jumps === 1 ? "jump" : "hop2"); if (jumps === 2) fx.burst(e.W * .28, e.H * .7 - y, 9, { c: "#fff3dc", v: 130, l: .3, s: 6 }); } }; e.on("pointerdown", jump); const kd = v => { if (["Space", "ArrowUp", "KeyW"].includes(v.code) && !v.repeat) jump(v); }; addEventListener("keydown", kd);
  const street = sprite("street", 1200, 520, streetArt, 1.5), far = sprite("skyline", 900, 300, skyArt, 1.5);
  return { score: () => meters(), end() { removeEventListener("keydown", kd); }, step(x, dt, W, H) {
    T += dt; const gy = H * .74, px = W * .28, k = Math.max(.86, Math.min(1.25, W / 390)), go = e.live(); more(); squash *= .002 ** dt; if (go && !dead) { if (!helped && e.link?.use(() => ({ y: gy + 6 - y * k }))) helped = true; sp = 300 + Math.min(330, d * .021); d += sp === 630 ? sp * dt : sp * Math.expm1(.021 * dt) / .021; y += (vy - G * dt / 2) * dt; vy -= G * dt; if (y <= 0) { if (jumps && vy < -200) { sfx("land"); squash = .28; fx.burst(px, gy, 6, { c: "#c9b79c", v: 90, l: .3, s: 6, up: 30 }); }
      if (jumps === 1 && cleared) {
        e.link?.send(assists++);
        if (peak) {
          shortcut += 2;
          fx.pop("抄近路 +2", W * .32, gy - 120, "#ffcf33", 28);
        }
      }
      if (pass.earn(jumps === 1 && cleared)) fx.pop("存到第三跳", W / 2, H * .43, "#ffcf33", 28);
      cleared = peak = false; y = 0; vy = 0; jumps = 0;
    }
    for (const o of obs) {
      // 用跨過中心時的垂直速度判定最高點。
      if (jumps === 1 && d >= o.x && d - sp * dt < o.x) {
        const error = Math.abs(vy + G * (d - o.x) / sp);
        if (sprint() && error < 125) peak = true;
        if (e.g.race) accuracy += Math.max(0, 100 - Math.round(error / 3));
      }
      const edge = o.x + o.w / 2 + 14;
      if (jumps === 1 && d >= edge && d - sp * dt < edge) cleared = true;
      if (d + 17 > o.x - o.w / 2 + 7 && d - 14 < o.x + o.w / 2 - 7 && y < o.h - 9) { dead = .001; e.lab = `${meters()} 公尺`;
        const obstacle = { cone:"三角錐", bag:"垃圾袋", cat:"貓", moto:"機車", sign:"招牌" }[o.t];
        e.moment((totalJumps ? "第 " + totalJumps + " 跳後，" : "") + "在 " + e.lab + "撞上" + obstacle); sfx("crash"); buzz([80, 40, 120]); fx.shake(22); fx.stop = .12; fx.burst(px + 14, gy - 40 - y, 26, { c: ["#fff", "#ffcf33", "#ff7a4a"], v: 380, l: .6, s: 9, g: 600 }); vy = 420; e.finish(meters()); break; } } } else if (dead) { dead += dt; y = Math.max(0, y + (vy - G * dt / 2) * dt); vy -= G * dt; }
    while (obs.length && obs[0].x < d - 400) obs.shift(); if (go && performance.now() - sent > 210) { sent = performance.now(); e.sess.send({ t: "pos", link: e.link?.packet, d: [meters(), Math.round(y), dead ? 1 : 0, Math.round(d), shortcut, accuracy] }); }
    const o = fx.off(); x.save(); x.translate(o[0], o[1]); x.fillStyle = lg(x, 0, 0, 0, gy, "#15204a", "#4a3470", "#c2604e"); x.fillRect(-30, -30, W + 60, H + 60); ell(x, W * .78, H * .17, 40, 40); x.fillStyle = "#fff0c2"; x.fill(); ell(x, W * .78 + 10, H * .17 - 7, 7, 6); x.fillStyle = "rgba(210,180,120,.5)"; x.fill(); ell(x, W * .78 - 13, H * .17 + 9, 10, 8); x.fill(); const rs = rng(4); for (let i = 0; i < 34; i++) { x.fillStyle = `rgba(255,250,225,${.3 + Math.sin(T * 2 + i) * .25})`; ell(x, rs() * W, rs() * H * .34, 1.4, 1.4); x.fill(); }
    const tile = (s, f, yb, z) => { const w = s.W * z; for (let X = -((d * f) % w); X < W + 10; X += w - .5) x.drawImage(s, X, yb - s.H * z, w, s.H * z); }; tile(far, .12, gy - 90, 1); tile(street, .55, gy + 1, Math.min(1.05, H * .56 / 520));
    x.fillStyle = lg(x, 0, gy, 0, H, "#8d8177", "#574c47"); x.fillRect(-30, gy, W + 60, 34); for (let X = -(d % 62) - 62; X < W + 62; X += 62) { x.fillStyle = "rgba(40,25,20,.35)"; x.fillRect(X, gy, 3, 34); } x.fillStyle = "rgba(255,240,210,.4)"; x.fillRect(-30, gy, W + 60, 4); x.fillStyle = "#c8321f"; x.fillRect(-30, gy + 34, W + 60, 11); for (let X = -(d % 80) - 80; X < W + 80; X += 80) { x.fillStyle = "#f6efe0"; x.fillRect(X, gy + 34, 40, 11); } x.fillStyle = lg(x, 0, gy + 45, 0, H, "#38323a", "#1d191f"); x.fillRect(-30, gy + 45, W + 60, H); x.fillStyle = "#e8d9a8"; for (let X = -(d * 1.15 % 170) - 170; X < W + 170; X += 170) { x.beginPath(); x.moveTo(X, gy + 118); x.lineTo(X + 88, gy + 118); x.lineTo(X + 80, gy + 130); x.lineTo(X - 10, gy + 130); x.fill(); }
    for (const q of obs) { const X = px + (q.x - d) * k; if (X < -90 || X > W + 90) continue; ell(x, X, gy + 9, q.w * .55 * k, 6); x.fillStyle = "rgba(15,5,5,.4)"; x.fill(); const s = OB[q.t]; put(x, sprite("ob" + q.t, 120, 110, s), X, gy + 8 - 55 * k, k); if (q.t === "cat") { x.strokeStyle = "#2c2430"; x.lineWidth = 6 * k; x.lineCap = "round"; x.beginPath(); x.moveTo(X - 18 * k, gy - 6 * k); x.quadraticCurveTo(X - 34 * k, gy - 18 * k, X - (28 + Math.sin(T * 5) * 7) * k, gy - 40 * k); x.stroke(); } }
    // 十個人常常擠在一起：只畫離自己最近的四位，名字疊到就往上讓，讓不開或壓到計分牌就不寫。
    const now = performance.now(), near = [], tags = [];
    for (const p of e.c.S.players) { const g = e.pos[p.id]; if (!g || p.id === e.me || !p.on) continue; const X = px + (g.d[3] + (g.d[2] ? 0 : Math.min(.35, (now - g.at) / 1000) * sp) - d) * k; if (X > -60 && X < W + 60) near.push([p, X, g.d[1]]); }
    near.sort((a, b) => Math.abs(a[1] - px) - Math.abs(b[1] - px)).length = Math.min(4, near.length);
    for (const [p, X, up] of near.slice().reverse()) { x.globalAlpha = .5; drunk(x, X, gy + 6 - up * k, k, T + p.id.charCodeAt(1), 0, up > 0, 0, e.who(p.id, "side"), e.face(p.id)); }
    x.globalAlpha = .95;
    tags.push({x:W/2,y:0,w:W/2,h:98},{x:82,y:144,w:83,h:58},{x:px,y:gy-y*k-65*k,w:52*k,h:79*k});
    for (const [p,X,up] of near) {
      const base=gy-118*k-up*k, spot=place(p.id,tags,W,H,X,base,p.name.length*7.5+5,10,[0,-21,-42]);
      if (spot) txt(x,p.name,spot.x,spot.y,15,"#fff3dc",{w:900,f:BODY,o:INK,lw:4});
    }
    x.globalAlpha = 1;
    ell(x, px, gy + 9, 27 * k * (1 - Math.min(.6, y / 300)), 7); x.fillStyle = "rgba(15,5,5,.42)"; x.fill(); drunk(x, px, gy + 6 - y * k, k, T, squash, y > 0, dead, e.who(e.me, "side"), e.face(e.me)); fx.draw(x); x.restore(); head(x, W, String(meters() + (e.extra?.() || 0)), "公尺" + (pass.ready() || helped ? " · 可三跳" : "") + (sprint() ? " · 單跳最高點 +2" : "")); if (dead > .5) over(x, e, W, H, dead - .5); else if (e.sess.screen) board(x,e,0,"",W);
    else if (!e.c.local) {
      const mine = meters() + (e.extra?.() || 0);
      let rank = 1, best = null, high = -1;
      for (const p of e.c.S.players) {
        if (!p.on || p.id === e.me || !e.pos[p.id]) continue;
        const v = e.pos[p.id].d[0];
        if (v > mine) rank++;
        if (v > high) { high = v; best = p; }
      }
      if (best) {
        const gap = Math.abs(high - mine);
        const msg = high === mine ? "並肩" : high > mine ? "追" : "領先";
        const line = rank === 1 && !gap ? "並列第一　"+tvName(best.name) : `第 ${rank} 名　${msg}${tvName(best.name)} ${gap} 公尺`;
        const cx = W < 500 ? (W - 78) / 2 : W / 2;
        rr(x,cx-134,H-38,268,30,9); x.fillStyle = "#281208df"; x.fill();
        label(x,e.g.pot ? e.medal() + " · 第 " + rank + " 名" : e.cheer?.until > now ? e.cheer.name + "抄近路 +2" : line, cx, H-22, 16, "#fff3dc", {f:BODY,w:900,o:INK,lw:4});
      }
    }
  } };
}
// 喝茫的你，邊跑邊晃
function drunk(x, X, Y, k, t, sq, air, dead, A, face) { x.save(); x.translate(X, Y); x.scale(k * (1 + sq * .5), k * (1 - sq)); if (dead) x.rotate(Math.min(1.45, dead * 6)); else x.rotate(air ? -.12 : Math.sin(t * 5) * .1); if (A) A.draw(x, 0, 2, 138, { a: 0, ph: air ? 1.4 : t * 13, m: 1 }); else if (face) x.drawImage(face,-36,-72,72,72); else { rr(x, -18, -72, 36, 72, 13); x.fillStyle = "#f2603c"; x.fill(); out(x, 3); } x.restore(); }
const OB = {
  cone(x) { x.translate(0, 47); rr(x, -22, -8, 44, 9, 3); x.fillStyle = "#c9410f"; x.fill(); out(x, 2.6); x.beginPath(); x.moveTo(-15, -8); x.lineTo(-4, -46); x.quadraticCurveTo(0, -49, 4, -46); x.lineTo(15, -8); x.closePath(); x.fillStyle = lg(x, -15, 0, 15, 0, "#d9480f", "#ff8a3c", "#e8590c"); x.fill(); out(x, 2.6); x.beginPath(); x.moveTo(-11.200, -21); x.lineTo(-7.500, -33); x.lineTo(7.500, -33); x.lineTo(11.200, -21); x.closePath(); x.fillStyle = "#fff"; x.fill(); out(x, 1.8); },
  bag(x) { x.translate(0, 47); for (const [X, w, c] of [[-10, 19, "#2f3b46"], [13, 15, "#3f4d5a"]]) { x.beginPath(); x.moveTo(X - w, 0); x.quadraticCurveTo(X - w - 5, -25, X - 4, -29); x.quadraticCurveTo(X - 7, -37, X - 1, -36); x.quadraticCurveTo(X + 6, -38, X + 4, -29); x.quadraticCurveTo(X + w + 5, -23, X + w, 0); x.closePath(); x.fillStyle = rg(x, X - 5, -20, 2, 29, shade(c, .35), c); x.fill(); out(x, 2.6, "#10161c"); x.beginPath(); x.moveTo(X - 9, -20); x.quadraticCurveTo(X - 13, -12, X - 11, -5); out(x, 2, "rgba(255,255,255,.4)"); } },
  moto(x) { x.translate(0, 47); for (const X of [-30, 31]) { ell(x, X, -12, 13, 13); x.fillStyle = "#1d1a1c"; x.fill(); out(x, 2.6, "#0c0a0b"); ell(x, X, -12, 6.500, 6.500); x.fillStyle = "#c3c9ce"; x.fill(); } x.beginPath(); x.moveTo(-42, -25); x.quadraticCurveTo(-36, -44, -14, -40); x.lineTo(6, -40); x.lineTo(10, -20); x.lineTo(20, -20); x.lineTo(27, -57); x.lineTo(37, -54); x.lineTo(37, -26); x.quadraticCurveTo(45, -22, 44, -14); x.lineTo(24, -12); x.lineTo(-16, -11); x.quadraticCurveTo(-24, -25, -42, -25); x.fillStyle = lg(x, 0, -56, 0, -8, "#4fc0d8", "#1c7f9a"); x.fill(); out(x, 2.8, "#0c3944"); rr(x, -36, -49, 43, 11, 5); x.fillStyle = "#4b2a1c"; x.fill(); out(x, 2.6); x.beginPath(); x.moveTo(24, -61); x.lineTo(38, -66); out(x, 4.500); ell(x, 39, -47, 5, 6); x.fillStyle = "#ffe9a0"; x.fill(); out(x, 2); ell(x, -43, -31, 3.500, 5); x.fillStyle = "#e0321f"; x.fill(); out(x, 1.8); },
  cat(x) { x.translate(0, 47); x.fillStyle = "#3b313f"; x.beginPath(); x.moveTo(-19, 0); x.quadraticCurveTo(-23, -22, -2, -23); x.lineTo(14, -20); x.lineTo(16, 0); x.closePath(); x.fill(); out(x, 2.6, "#17111a"); x.beginPath(); x.moveTo(1, -24); x.lineTo(2, -41); x.lineTo(11, -34); x.lineTo(17, -34); x.lineTo(26, -41); x.lineTo(26, -21); x.quadraticCurveTo(14, -9, 1, -24); x.fill(); out(x, 2.6, "#17111a"); for (const X of [9, 20]) { ell(x, X, -26, 3.300, 4); x.fillStyle = "#ffe05a"; x.fill(); ell(x, X, -26, 1.1, 3.4); x.fillStyle = "#17111a"; x.fill(); } ell(x, 14.500, -20, 1.8, 1.3); x.fillStyle = "#ff9b9b"; x.fill(); },
  sign(x) { x.translate(0, 47); rr(x, -17, -82, 34, 78, 5); x.fillStyle = "#fffaf0"; x.fill(); out(x, 2.8); x.fillStyle = "#d5261c"; x.fillRect(-15, -80, 30, 13); ["熱", "炒", "百"].forEach((t, i) => txt(x, t, 0, -56 + i * 18, 17, i < 2 ? "#d5261c" : "#1f8a5b")); rr(x, -22, -7, 44, 8, 3); x.fillStyle = "#6a7076"; x.fill(); out(x, 2.4); },
};
function skyArt(x) { x.translate(-450, 150); const r = rng(77); for (let i = 0; i < 26; i++) { const X = i * 35, w = 34 + r() * 20, h = 70 + r() * 150; x.fillStyle = i % 2 ? "#33285c" : "#3d2f68"; x.fillRect(X % 880, -h, w, h); for (let b = 0; b < h / 17; b++) for (let a = 0; a < 3; a++) if (r() < .38) { x.fillStyle = r() < .7 ? "rgba(255,214,130,.8)" : "rgba(160,215,255,.6)"; x.fillRect(X % 880 + 6 + a * 10, -h + 9 + b * 16, 5, 7); } } x.fillStyle = "#2a2150"; const X = 640; x.fillRect(X - 14, -230, 28, 230); for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(X - 13, -200 + i * 23); x.lineTo(X - 19, -222 + i * 23); x.lineTo(X + 19, -222 + i * 23); x.lineTo(X + 13, -200 + i * 23); x.fill(); } x.fillRect(X - 5, -262, 10, 40); x.fillRect(X - 1.500, -292, 3, 40); }
function streetArt(x) { x.translate(-600, 260); const r = rng(9), S = [["熱炒一百", "#d5261c", "#ffe9b0"], ["檳榔", "#1f8a5b", "#f6ffd8"], ["鹹酥雞", "#f0a51a", "#5a1408"], ["麻辣鍋", "#a5140d", "#ffd23f"], ["卡拉OK", "#4a3aa8", "#ffd6f0"], ["豆漿大王", "#1d6aa8", "#fff3dc"]], w = 200; S.forEach(([n, bg, fg], i) => { const X = i * w, wall = ["#b98d6c", "#9a8f86", "#c2a078", "#a47862", "#8d8a94", "#b9a58c"][i]; x.fillStyle = lg(x, 0, -500, 0, 0, shade(wall, -.38), wall); x.fillRect(X, -500 + i % 3 * 26, w, 500); x.fillStyle = "rgba(30,14,10,.3)"; x.fillRect(X + w - 5, -500 + i % 3 * 26, 5, 500); for (let f = 0; f < 2; f++) { const Y = -452 + f * 108 + i % 3 * 18; for (let a = 0; a < 2; a++) { const lit = r() < .55, WX = X + 20 + a * 88; x.fillStyle = lit ? lg(x, 0, Y, 0, Y + 68, "#ffe9a8", "#f0ae4e") : "#3c4560"; x.fillRect(WX, Y, 70, 68); x.strokeStyle = "#4a2e22"; x.lineWidth = 4; x.strokeRect(WX, Y, 70, 68); x.lineWidth = 1.7; for (let q = 1; q < 7; q++) { x.beginPath(); x.moveTo(WX + q * 10, Y); x.lineTo(WX + q * 10, Y + 68); x.stroke(); } if (r() < .5) { x.fillStyle = "#d4d8d8"; rr(x, WX + 14, Y + 72, 42, 24, 3); x.fill(); x.strokeStyle = "#5e6466"; x.lineWidth = 2; x.stroke(); ell(x, WX + 28, Y + 84, 8.500, 8.500); x.stroke(); } } } x.fillStyle = "#2b1a14"; x.fillRect(X, -214, w, 214); const in1 = x.createRadialGradient(X + 100, -120, 10, X + 100, -90, 130); in1.addColorStop(0, "#ffdf96"); in1.addColorStop(1, "#a5531e"); x.fillStyle = in1; x.fillRect(X + 18, -168, w - 36, 168); x.fillStyle = "rgba(70,25,10,.75)"; for (let q = 0; q < 3; q++) { const PX = X + 45 + q * 48 + r() * 12; ell(x, PX, -78, 12, 13); x.fill(); rr(x, PX - 17, -66, 34, 66, 12); x.fill(); } x.fillStyle = "#7a4526"; x.fillRect(X + 18, -36, w - 36, 36); x.fillStyle = "#9c6038"; x.fillRect(X + 18, -40, w - 36, 7); x.fillStyle = shade(wall, -.25); x.fillRect(X, -214, 18, 214); x.fillRect(X + w - 18, -214, 18, 214); for (let q = 0; q < 10; q++) { x.fillStyle = q % 2 ? "#fff3dc" : bg; x.beginPath(); x.moveTo(X + q * 20, -186); x.lineTo(X + q * 20 + 20, -186); x.lineTo(X + q * 20 + 20, -164); x.arc(X + q * 20 + 10, -164, 10, 0, Math.PI); x.fill(); } x.save(); x.shadowColor = bg; x.shadowBlur = 26; x.fillStyle = bg; rr(x, X + 6, -240, w - 12, 56, 7); x.fill(); x.restore(); x.strokeStyle = shade(fg, -.15).startsWith("rgb") ? fg : fg; x.lineWidth = 3; rr(x, X + 11, -235, w - 22, 46, 5); x.stroke(); txt(x, n, X + w / 2, -211, n.length > 4 ? 32 : 40, fg); if (i % 2) { x.save(); x.fillStyle = "#e0321f"; x.shadowColor = "#ff5a30"; x.shadowBlur = 24; for (const q of [38, w - 38]) { ell(x, X + q, -140, 14, 17); x.fill(); } x.restore(); for (const q of [38, w - 38]) { x.fillStyle = "#ffcf33"; x.fillRect(X + q - 7, -159, 14, 4); x.fillRect(X + q - 7, -125, 14, 4); } } }); x.strokeStyle = "#1c1216"; x.lineWidth = 3; for (let q = 0; q < 3; q++) { x.beginPath(); x.moveTo(0, -335 + q * 14); x.quadraticCurveTo(300, -296 + q * 14, 600, -335 + q * 14); x.quadraticCurveTo(900, -296 + q * 14, 1200, -335 + q * 14); x.stroke(); } x.fillStyle = "#5e5450"; x.fillRect(592, -372, 15, 372); x.fillRect(566, -352, 67, 9); for (let q = 0; q < 5; q++) { x.fillStyle = q % 2 ? "#17110e" : "#ffcf33"; x.fillRect(592, -92 + q * 12, 15, 12); } }

// ═════ 打蟑螂 ═════ 武器是藍白拖
function roach(e) {
  const fx = e.fx, r = rng(e.seed), LEN = 20, L = [], pass = savePlay(); let t = 0, n = 0, slap = [], stain = [], sent = 0, fin = 0, pop = 0, T = 0, row = 0; { let a = .3; while (a < LEN - .6) { const k = r(), kind = L.length === 2 + e.seed % 3 ? "gold" : k < .15 ? "cat" : k < .26 ? "gold" : "bug", side = r() * 4 | 0, u = .12 + r() * .76, v = .15 + r() * .7; L.push({ at: a, kind, side, u, v, sp: (kind === "cat" ? .3 : kind === "gold" ? .72 : .42) * (1 + a / LEN * .55), w: 3 + r() * 5, am: .02 + r() * .05, ph: r() * 6 }); a += (.62 - a / LEN * .3) * (.5 + r()); } }
  const chase = rival(e);
  // 同一批普通蟑螂加速，出場亂數與金蟑螂不變。
  let mark = 12;
  for (const b of L) if (b.kind === "bug" && b.at >= mark && b.at < 19 && mark < 18) {
    b.fast = true; mark += 2;
  }
  let reds = 0, marker = {}, hits = 0, best = 0, miss = "";
  const firstSide = L.length % 2;
  const at = (b, W, H) => { const q = (t - b.at) * b.sp, y0 = 120 / H, Y = v => y0 + v * (1 - y0 - .04), wob = Math.sin(t * b.w + b.ph) * b.am, len = 1.24; let X, Yy, ax, ay; if (b.side === 0) { X = -.12 + q * len; Yy = Y(lerp(b.u, b.v, q)) + wob; ax = 1; ay = (b.v - b.u) * .7; } else if (b.side === 1) { X = 1.12 - q * len; Yy = Y(lerp(b.u, b.v, q)) + wob; ax = -1; ay = (b.v - b.u) * .7; } else { X = lerp(b.u, b.v, q) + wob; Yy = b.side === 2 ? -.1 + q * 1.2 : 1.1 - q * 1.2; ax = (b.v - b.u) * .5; ay = b.side === 2 ? 1 : -1; } return [X * W, Yy * H, Math.atan2(ay * H, ax * W) + Math.cos(t * b.w + b.ph) * .35, q > 1]; };
  e.on("pointerdown", v => { v.preventDefault(); if (!e.live() || t >= LEN) return; const b = e.el.getBoundingClientRect(), X = v.clientX - b.left, Y = v.clientY - b.top; let hit = null, bd = Infinity; for (const o of L) { if (o.dead || t < o.at) continue; const p = at(o, e.W, e.H); if (p[3] || p[0] < 0 || p[0] > e.W || p[1] < 0 || p[1] > e.H) continue;
    const dx = p[0] - X, dy = p[1] - Y, d = Math.hypot(dx, dy);
    if (d > (o.kind === "cat" ? 45 : 36)) continue;
     if (d < bd) { bd = d; hit = [o, p]; } } slap.push({ x: X, y: Y, l: .3, a: (Math.random() - .5) * .7 }); fx.shake(6); if (!hit) { if (row && pass.spend()) { fx.pop("保住連擊", e.W / 2, e.H * .4, "#ffcf33", 30); return; } miss = t.toFixed(1) + " 秒揮空"; if (row > 4) fx.pop("斷了", X, Y - 40, "#ff8a70", 30); row = 0; return sfx("land"); } const [o, p] = hit; o.dead = t; if (o.kind === "cat") { miss = t.toFixed(1) + " 秒打到貓"; n = Math.max(0, n - 2); row = 0; fx.pop("−2", p[0], p[1] - 30, "#ff8a70", 46); sfx("meow"); buzz([50, 30, 50]); o.dead = 0; o.at -= .0; o.hurt = t; o.sp *= 1.9; o.at = t - (t - o.at) / 1.9; } else { const s = o.fast && e.g.finale ? 6 : o.kind === "gold" ? 3 : 1; if (s === 6) reds++; pass.earn(s === 3); n += s; pop = 1; hits++; best = Math.max(best, ++row); if (row % 5 === 0) { n += 2; fx.pop(`連打 ${row}　+2`, e.W / 2, e.H * .42, "#ffcf33", 44); fx.ring(p[0], p[1], 110, "#ffcf33", .45, 9); sfx("perfect", row / 2); } fx.pop("+" + s, p[0], p[1] - 30, s > 1 ? "#ffcf33" : "#fff", s > 1 ? 54 : 40); fx.burst(p[0], p[1], 16, { c: s > 1 ? ["#ffe9a0", "#ffcf33"] : ["#6b3a1c", "#a5cf5a", "#d8e88a"], v: 260, l: .45, s: 7 }); stain.push([p[0], p[1], Math.random() * 6, s]); sfx("squish"); if (s > 1) sfx("coin"); e.feel.score(false); } });
  const bug = g => sprite("bug" + g, 90, 60, x => { const c = g ? "#f0b42c" : "#7a3d1c", k = g ? "#8a5a06" : "#321407"; x.strokeStyle = k; x.lineWidth = 2.6; x.lineCap = "round"; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(20, s * 3); x.quadraticCurveTo(34, s * 7, 42, s * 21); x.stroke(); } ell(x, -4, 0, 25, 13.500); x.fillStyle = rg(x, 0, -5, 2, 27, shade(c, .5), c, shade(c, -.35)); x.fill(); out(x, 2.6, k); x.beginPath(); x.moveTo(9, -1); x.quadraticCurveTo(-10, 0, -29, 0); out(x, 1.8, k); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(6 - i * 9, s * 8); x.quadraticCurveTo(-8 - i * 9, s * 6, -24 - i * 5, s * 2.5); out(x, 1, shade(c, -.25)); } ell(x, 15, 0, 9.500, 11.500); x.fillStyle = rg(x, 16, -4, 1, 13, shade(c, .65), shade(c, .05)); x.fill(); out(x, 2.6, k); ell(x, 23.500, 0, 5.500, 6.500); x.fillStyle = shade(c, -.3); x.fill(); out(x, 2, k); for (const s of [-1, 1]) { ell(x, 25, s * 4, 2.5, 2.5); x.fillStyle = "#fff"; x.fill(); ell(x, 25.800, s * 4, 1.2, 1.2); x.fillStyle = "#111"; x.fill(); } ell(x, -7, -6, 11, 2.600, -.08); x.fillStyle = "rgba(255,255,255,.4)"; x.fill(); });
  const slip = () => sprite("slip", 90, 150, x => { x.beginPath(); x.moveTo(0, -66); x.bezierCurveTo(34, -66, 35, -28, 28, 2); x.bezierCurveTo(24, 24, 31, 40, 26, 54); x.bezierCurveTo(20, 70, -20, 70, -26, 54); x.bezierCurveTo(-31, 40, -24, 24, -28, 2); x.bezierCurveTo(-35, -28, -34, -66, 0, -66); x.fillStyle = lg(x, -30, 0, 30, 0, "#f7f9fb", "#ffffff", "#dbe3ea"); x.fill(); out(x, 3.5, "#1c3f75"); x.save(); x.clip(); x.strokeStyle = "rgba(60,100,160,.28)"; x.lineWidth = 2; for (let i = -70; i < 74; i += 8) { x.beginPath(); x.moveTo(-40, i); x.quadraticCurveTo(0, i + 5, 40, i); x.stroke(); } x.restore(); x.beginPath(); x.moveTo(-31, -12); x.quadraticCurveTo(-26, -43, 0, -45); x.quadraticCurveTo(26, -43, 31, -12); x.lineTo(27, 10); x.quadraticCurveTo(0, -17, -27, 10); x.closePath(); x.fillStyle = lg(x, 0, -45, 0, 8, "#4b93e6", "#1f5fb8"); x.fill(); out(x, 3.5, "#12335f"); x.beginPath(); x.moveTo(-20, -24); x.quadraticCurveTo(0, -38, 20, -24); out(x, 3, "rgba(255,255,255,.5)"); });
  const cat = (x, X, Y, a, h) => { x.save(); x.translate(X, Y); x.rotate(a); x.scale(1.12, 1.12); const w = Math.sin(T * 12); for (const [px, s] of [[16, -1], [16, 1], [-20, -1], [-20, 1]]) { ell(x, px + w * s * 6 * (px > 0 ? 1 : -1), s * 14, 8, 5.500); x.fillStyle = "#fff3e2"; x.fill(); out(x, 2.2); } x.beginPath(); x.moveTo(-34, 0); x.quadraticCurveTo(-54, Math.sin(T * 6) * 16, -66, Math.sin(T * 6) * 24); out(x, 12); x.beginPath(); x.moveTo(-34, 0); x.quadraticCurveTo(-54, Math.sin(T * 6) * 16, -66, Math.sin(T * 6) * 24); out(x, 7.500, "#f09a3e"); ell(x, -6, 0, 32, 17); x.fillStyle = lg(x, 0, -17, 0, 17, "#ffb866", "#e88a2c"); x.fill(); out(x, 2.8); for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(-26 + i * 11, -14); x.quadraticCurveTo(-22 + i * 11, 0, -26 + i * 11, 14); out(x, 3.500, "#c4661a"); } for (const s of [-1, 1]) { x.beginPath(); x.moveTo(21, s * 13); x.lineTo(20, s * 24); x.lineTo(32, s * 15); x.closePath(); x.fillStyle = "#f09a3e"; x.fill(); out(x, 2.4); } ell(x, 30, 0, 17, 17); x.fillStyle = rg(x, 34, -5, 2, 20, "#ffcf92", "#f09a3e"); x.fill(); out(x, 2.8); ell(x, 41, 0, 6, 8); x.fillStyle = "#fff3e2"; x.fill(); for (const s of [-1, 1]) { x.beginPath(); if (h) { x.moveTo(34, s * 5); x.lineTo(39, s * 8); x.lineTo(34, s * 11); } else x.arc(36, s * 8, 3, 0, TAU); if (h) out(x, 2.6); else { x.fillStyle = INK; x.fill(); } x.beginPath(); x.moveTo(43, s * 5); x.lineTo(50, s * 14); out(x, 1.3); } ell(x, 45.500, 0, 2.2, 2.6); x.fillStyle = "#f0777a"; x.fill(); x.restore(); };
  return { score: () => n, recap: () => (miss ? "在 " + miss + "，" : "") + "打中 " + hits + " 隻，最高 " + best + " 連擊",
    step(x, dt, W, H) { T += dt; pop = Math.max(0, pop - dt * 5); if (e.live() && !fin) { t += dt; e.feel.clock(LEN-t);
    if (mark && t >= 12) {
      if (e.g.finale) for (const b of L) if (b.fast) b.sp *= 1.45;
      mark = 0;
    }
    if (t < LEN - 2.4 && e.link?.use(marker)) {
      L.push({ guest: marker, at: t, kind: "bug", side: L.length % 2, u: .38, v: .67, sp: .46, w: 4, am: .04, ph: 0 });
      marker = {};
    }
    if (t >= LEN) { fin = .001; e.lab = `${n} 分`; sfx("finish"); e.finish(n); } if (performance.now() - sent > 300) { sent = performance.now(); e.sess.send({ t: "pos", link: e.link?.packet, d: [n, reds, fin ? 1 : 0] }); } } else if (fin) fin += dt; const o = fx.off(); x.save(); x.translate(o[0], o[1]); kitchen(x, W, H); for (const s of stain) { x.save(); x.translate(s[0], s[1]); x.rotate(s[2]); x.globalAlpha = .6; for (const [a, b, q] of [[0, 0, 17], [15, 7, 7], [-13, 11, 8], [-9, -14, 6], [18, -10, 4]]) { ell(x, a, b, q, q * .8); x.fillStyle = s[3] > 1 ? "#e8bb3a" : "#8fa84a"; x.fill(); } x.restore(); } if (stain.length > 26) stain.shift(); x.globalAlpha = 1;
    for (const b of L) { if (t < b.at || b.dead) continue; const [X, Y, a, gone] = at(b, W, H); if (gone) {
      b.dead = t;
      if (!fin && !b.guest && b.kind !== "cat") e.link?.send(Math.floor(t / 2), { sprite: bug(false), side: firstSide ^ (countLinks(e.link.packet[1]) % 2) });
      continue;
    }
    if (b.guest) { b.guest.x = X; b.guest.y = Y; ell(x, X, Y, 37, 32); x.strokeStyle = "#ffcf33"; x.lineWidth = 4; x.stroke(); }
    if (b.fast && e.g.finale) {
      ell(x,X,Y,39,39); x.strokeStyle = "#fff3dc"; x.lineWidth = 7; x.stroke();
      x.strokeStyle = "#cf2416"; x.lineWidth = 4; x.stroke();
    }
    ell(x, X, Y + 8, b.kind === "cat" ? 40 : 26, 12); x.fillStyle = "rgba(20,45,38,.28)"; x.fill(); if (b.kind === "cat") cat(x, X, Y, a, b.hurt && t - b.hurt < 1); else { x.save(); x.translate(X, Y); x.rotate(a); x.strokeStyle = b.kind === "gold" ? "#8a5a06" : "#321407"; x.lineWidth = 2.8; x.lineCap = "round"; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const q = Math.sin(T * 34 + i * 2 + s) * 6; x.beginPath(); x.moveTo(12 - i * 11, s * 9); x.lineTo(17 - i * 15 + q * .6, s * 19); x.lineTo(19 - i * 21 + q, s * 26); x.stroke(); } x.restore(); put(x, bug(b.kind === "gold"), X, Y, 1.12, a); if (b.kind === "gold" && fx.emit(18.0)) fx.add({ x: X, y: Y, s: 4, c: "#ffe9a0", l: .4, vy: -30 }); } }
    kitchenTop(x, W, H); fx.draw(x); slap = slap.filter(s => (s.l -= dt) > 0); for (const s of slap) { const k = 1 - s.l / .3, z = !fx.calm && k < .22 ? 1.3 - k / .22 * .3 : 1, a = k > .55 ? 1 - (k - .55) / .45 : 1; ell(x, s.x + 6, s.y + 10, 19 * z, 33 * z, s.a); x.fillStyle = `rgba(15,35,30,${.3 * a})`; x.fill(); put(x, slip(), s.x, s.y - (z - 1) * 70, .58 * z, s.a, a * .68); } x.restore(); head(x, W, String(n + (e.extra?.() || 0)), `剩 ${Math.max(0, Math.ceil(LEN - t))} 秒${e.g.finale && t >= 12 ? " · 紅圈 6 分" : ""}${pass.ready() ? " · 保連擊" : ""}`, pop); if (fin > .4) over(x, e, W, H, fin - .4);
    else chase(x,W,n + (e.extra?.() || 0)); } };
}

// ═════ 接毛豆 ═════
function catchG(e) {
  const chase = rival(e);
  let centers = 0, first = 0;
  const sweet = () => e.g.finale && t >= 22;
  const fx = e.fx, r = rng(e.seed), LEN = 30, L = [], pass = savePlay(); let t = 0, n = 0, combo = 0, px = .5, tx = .5, sent = 0, fin = 0, T = 0, pop = 0, tilt = 0, pile = [], bad = 0; { let a = .2; while (a < LEN - 1.6) { const k = r(), kind = L.length === 2 + e.seed % 3 ? "prawn" : k < .2 ? "chili" : k < .3 ? "prawn" : "bean"; L.push({ at: a, x: .08 + r() * .84, dr: (r() - .5) * .22, v: .42 + a / LEN * .34 + r() * .1, kind, rot: r() * 6, vr: (r() - .5) * 7 }); a += (.52 - a / LEN * .27) * (.55 + r() * .9); } }
  const mv = v => { v.preventDefault(); const b = e.el.getBoundingClientRect(); tx = clamp((v.clientX - b.left) / b.width, .08, .92); }; e.on("pointerdown", mv); e.on("pointermove", mv); const key = {}, kd = v => key[v.code] = v.type === "keydown"; addEventListener("keydown", kd); addEventListener("keyup", kd);
  let marker = {};
  const it = { bean: () => sprite("bean", 74, 44, x => { x.beginPath(); x.moveTo(-32, 5); x.quadraticCurveTo(-27, -11, -12, -10); x.quadraticCurveTo(-4, -16, 6, -11); x.quadraticCurveTo(18, -14, 25, -5); x.quadraticCurveTo(34, -5, 33, -1); x.quadraticCurveTo(26, 12, 10, 12); x.quadraticCurveTo(-3, 17, -14, 12); x.quadraticCurveTo(-26, 14, -32, 5); x.fillStyle = lg(x, 0, -14, 0, 15, "#b6e07a", "#6cb13c", "#4a8a26"); x.fill(); out(x, 2.6, "#28540f"); for (const X of [-15, 2, 18]) { ell(x, X, 0, 8, 7.500); x.fillStyle = rg(x, X - 2, -3, 1, 9, "#d6f0a0", "#7cc04a"); x.fill(); } }), prawn: () => sprite("prawn", 80, 70, x => { for (let i = 6; i >= 0; i--) { const a = 3.5 + i * .47, X = Math.cos(a) * 19, Y = Math.sin(a) * 19 + 5; ell(x, X, Y, 12.500 - i * .9, 10 - i * .6, a + 1.57); x.fillStyle = i % 2 ? "#ffa25c" : "#ff7f3a"; x.fill(); out(x, 2.4, "#8a2c08"); } for (const s of [-.4, .4]) { ell(x, 22 + s * 9, 14, 6, 11, s - .3); x.fillStyle = "#e8472b"; x.fill(); out(x, 2.2, "#8a2c08"); } const q = rng(5); for (let i = 0; i < 16; i++) { x.fillStyle = q() < .5 ? "#fff3c4" : "#5aa83c"; x.fillRect(-24 + q() * 44, -16 + q() * 26, 3, 3); } }), chili: () => sprite("chili", 72, 46, x => { x.beginPath(); x.moveTo(-22, -10); x.quadraticCurveTo(2, -20, 32, 9); x.quadraticCurveTo(4, 14, -20, 7); x.quadraticCurveTo(-29, -2, -22, -10); x.fillStyle = lg(x, 0, -16, 0, 12, "#ff6a4a", "#d5170f", "#8e0a06"); x.fill(); out(x, 2.6, "#560603"); x.beginPath(); x.moveTo(-14, -8); x.quadraticCurveTo(2, -12, 14, -3); out(x, 3.400, "rgba(255,255,255,.6)"); x.beginPath(); x.moveTo(-23, -2); x.quadraticCurveTo(-32, -4, -33, -13); out(x, 6, "#28540f"); x.beginPath(); x.moveTo(-23, -2); x.quadraticCurveTo(-32, -4, -33, -13); out(x, 3.400, "#5fae3a"); }) };
  const plate = red => sprite(red ? "cplateRed" : "cplate", 150, 60, x => { ell(x, 0, 12, 58, 10); x.fillStyle = "rgba(30,5,0,.3)"; x.fill(); x.beginPath(); x.moveTo(-68, -8); x.quadraticCurveTo(-46, 22, -24, 22); x.lineTo(24, 22); x.quadraticCurveTo(46, 22, 68, -8); x.closePath(); x.fillStyle = lg(x, -68, 0, 68, 0, "#cdd6e2", "#ffffff", "#b9c4d4"); x.fill(); out(x, 3, "#24406e"); x.strokeStyle = "#2a5ba8"; x.lineWidth = 2.6; for (let i = -4; i <= 4; i++) { x.beginPath(); x.arc(i * 12, 9 - Math.abs(i) * 1.2, 4.500, 0, 5); x.stroke(); } ell(x, 0, -8, 68, 13); x.fillStyle = lg(x, 0, -20, 0, 5, "#e6ecf3", "#ffffff"); x.fill(); out(x, 3, "#24406e");
    if (red) { x.fillStyle = "#d5261c"; rr(x,-16,-11,32,6,3); x.fill(); }
  });
  // 別人送來的辣椒：三根從不同地方掉下來，看得到就閃得掉
  const hot = by => { if (fin || t > LEN - 2) return; const s = Math.random(); for (let i = 0; i < 3; i++) L.push({ at: t + .35 + i * .3, x: .12 + (s + i * .37) % 1 * .76, dr: 0, v: .6, kind: "chili", rot: Math.random() * 6, vr: 5 }); fx.pop(`${by}送你辣椒！`, e.W / 2, e.H * .32, "#ff8a70", 34); sfx("whoosh"); buzz([30, 30, 30]); }, gave = to => { fx.pop(`辣椒送給${to}！`, e.W / 2, e.H * .32, "#ffcf33", 34); sfx("whoosh"); };
  return { score: () => n, hot, sent: gave, end() { removeEventListener("keydown", kd); removeEventListener("keyup", kd); }, step(x, dt, W, H) { T += dt; pop = Math.max(0, pop - dt * 5); bad = Math.max(0, bad - dt * 2.4); if (key.ArrowLeft || key.KeyA) tx = Math.max(.08, tx - dt * 1.5); if (key.ArrowRight || key.KeyD) tx = Math.min(.92, tx + dt * 1.5); const ox = px; px = lerp(px, tx, 1 - .00000004 ** dt); tilt = lerp(tilt, clamp((px - ox) / Math.max(dt, .005) * .14, -.32, .32), 1 - .75 ** (60 * dt)); const py = H * .81, X0 = px * W, hw = Math.min(76, W * .17); if (e.live() && !fin) { t += dt; e.feel.clock(LEN-t);
    if (t < LEN - 2.5 && e.link?.use(marker)) {
      L.push({ guest: marker, at: t, kind: "bean", x: L.length % 2 ? .32 : .68, dr: .16, v: .48, rot: 1, vr: 4 });
      marker = {};
    }
    while (first < L.length && L[first].done) first++;
    for (let i = first; i < L.length; i++) { const b = L[i]; if (b.done || t < b.at) continue; const q = (t - b.at) * b.v, Y = -40 + q * H, X = clamp(b.x + Math.sin(q * 5 + b.rot) * b.dr * .4, .05, .95) * W; if (Y > py - 24 && Y < py + 48 && onPlate(X - X0, Y - py - 11 - pop * 4, hw, tilt)) { b.done = 1; if (b.kind === "chili") { if (pass.spend()) { fx.pop("蝦幫你擋辣", W / 2, py - 60, "#ffcf33", 30); continue; } n = Math.max(0, n - 3); combo = 0; bad = 1; fx.pop("好辣！−3", X, py - 60, "#ff8a70", 42); fx.burst(X, py - 20, 22, { c: ["#ff3a1c", "#ffb02e", "#ffe08a"], v: 300, l: .5, s: 9, up: 140 }); fx.shake(16); sfx("spicy"); buzz([60, 30, 60]); pile = []; } else { pass.earn(b.kind === "prawn"); combo++; e.feel.score(false); const m = 1 + Math.min(4, Math.floor(combo / 5)), extra = sweet() && b.kind === "bean" && Math.abs((X-X0)*Math.cos(tilt) + (Y-py-11-pop*4)*Math.sin(tilt)) <= hw*.24;
        if (extra) centers++;
        const v = (b.kind === "prawn" ? 5 : 1) * m + (extra ? 5 : 0); n += v; pop = 1; fx.pop("+" + v, clamp(X,40,W-40), py - 52 - combo % 2 * 43, extra || m > 1 || v > 4 ? "#ffcf33" : "#fff", extra ? 32 : 26); fx.burst(X, py - 18, 8, { c: b.kind === "prawn" ? ["#ffb27a", "#fff3c4"] : ["#b6e07a", "#e4f6b8"], v: 170, l: .35, s: 6, up: 90 }); sfx("combo", combo); if (combo % 5 === 0 && combo <= 20) { fx.pop(`${m} 倍`, W / 2, H * .5, "#ffcf33", 66); sfx("perfect", m * 3); } if (combo % 10 === 0) e.c.act("hot"); if (pile.length < 16) pile.push([b.kind, (Math.random() - .5) * 74, Math.random() * 3]); } } else if (Y > H + 30) { b.done = 1; if (!b.guest && b.kind === "bean") e.link?.send(Math.floor(t / 3), { sprite: it.bean() }); if (b.kind !== "chili") { if (combo > 4) sfx("back"); combo = 0; } } } if (t >= LEN) { fin = .001; e.lab = `${n} 分`; sfx("finish"); e.finish(n); } if (performance.now() - sent > 300) { sent = performance.now(); e.sess.send({ t: "pos", link: e.link?.packet, d: [n, centers, fin ? 1 : 0] }); } } else if (fin) fin += dt; const o = fx.off(); x.save(); x.translate(o[0], o[1]); shopWall(x, W, H); for (let i = first; i < L.length; i++) { const b = L[i]; if (b.done || t < b.at) continue; const q = (t - b.at) * b.v, Y = -40 + q * H, X = clamp(b.x + Math.sin(q * 5 + b.rot) * b.dr * .4, .05, .95) * W; if (b.guest) { b.guest.x = X; b.guest.y = Y; ell(x, X, Y, 30, 30); x.lineWidth = 4; x.strokeStyle = "#ffcf33"; x.stroke(); } put(x, it[b.kind](), X, Y, .98, b.rot + b.vr * (t - b.at)); } { const A = e.who(e.me, "bust"), z = hw / 68; if (A) { x.save(); x.translate(X0 - tilt * 26, H * .885 - 24 * z + pop * 2); x.rotate(-tilt * .35); if (bad > .3) x.translate(Math.sin(T * 60) * 3, 0); A.draw(x, 0, 0, 290 * z, { a: Math.PI / 2 - clamp(tilt * 4, -.8, .8) }); x.restore(); } shopBar(x, W, H); } // 人站在檯子後面端著盤子
    x.save(); x.translate(X0, py + 11 + pop * 4); x.rotate(tilt); x.scale(hw / 68, hw / 68); pile.forEach(([k, a], i) => put(x, it[k](), a * (1 - Math.floor(i / 6) * .22), -15 - Math.floor(i / 6) * 11, .56, i * 1.3)); put(x, plate(sweet()), 0, 4); x.restore(); fx.draw(x); if (bad > 0) { x.fillStyle = `rgba(255,50,20,${bad * .28})`; x.fillRect(-20, -20, W + 40, H + 40); } x.restore(); head(x, W, String(n), `剩 ${Math.max(0, Math.ceil(LEN - t))} 秒${sweet() ? " · 紅線接豆 +5" : ""}${pass.ready() ? " · 擋辣" : ""}${combo > 4 ? `　${1 + Math.min(4, Math.floor(combo / 5))} 倍` : ""}`, pop); if (fin > .4) over(x, e, W, H, fin - .4); else chase(x,W,n); } };
}

// ═════ 疊蒸籠 ═════
function stack(e) {
  let gift = 0;
  const chase = rival(e), double = () => e.g.finale && n >= 8 && gift < 3;
  const fx = e.fx, r = rng(e.seed), BH = 38, pass = savePlay(), levels = new Map(), S = [{ x: 0, w: 210 }]; let cur = null, n = 0, dead = 0, cam = 0, T = 0, perf = 0, cut = [], sent = 0, pop = 0, sway = 0, drop = null; const over1 = {}, spawn = () => { const s = r() < .5 ? -1 : 1; cur = { x: s * 200, d: -s, w: S[S.length - 1].w, v: 185 + Math.min(270, n * 9) + [0, -24, 24][(n + e.seed) % 3] }; }; spawn();
  const hit = v => { v?.preventDefault?.(); if (!e.live() || dead || !cur || drop) return; const b = S[S.length - 1], dx = cur.x - b.x, ad = Math.abs(dx), Y = -(S.length) * BH; if (ad >= cur.w) { if (pass.spend()) { perf = 0; fx.pop("救回來，再放！", 0, Y + 96, "#ffcf33", 32); sfx("hop2"); spawn(); return; } e.moment("第 " + (n+1) + " 層偏" + (dx < 0 ? "左" : "右") + "落空，" + (ad - cur.w < 12 ? "只差一點點" : "整籠放歪了"));
      cut.push({ x: cur.x, w: cur.w, y: Y, vy: 0, vx: cur.d * 60, r: 0, vr: cur.d * 1.6 }); cur = null; dead = .001; e.lab = `${n} 層`; sfx("crash"); buzz([70, 40, 110]); fx.shake(14); e.finish(n); return; }
    const extra = double() && ad < 7;
    if (extra) {
      gift++; n++; S.push({ x: b.x, w: cur.w });
      if (!(n % 2)) e.link?.send(n / 2 - 1);
    }
    n++; if (!(n % 2)) e.link?.send(n / 2 - 1); e.feel.score(); pop = 1; { const k = e.c.S.players.filter(p => p.on && p.id !== e.me && e.pos[p.id]?.d[0] === n - 1 && !over1[p.id]); for (const p of k) over1[p.id] = 1; if (n > 2 && k.length) fx.pop(`超過 ${k[0].name}${k.length > 1 ? ` 等 ${k.length} 人` : ""}`, b.x, Y - 84, "#9fe8c2", 26); if (!extra && n % 10 === 0) { fx.pop(`${n} 層`, b.x, Y - 120, "#ffcf33", 64); for (const q of [-1, 1]) fx.burst(b.x + q * 150, Y + 20, 26, { a: -Math.PI / 2 - q * .4, w: .8, v: 460, g: 620, k: "bit", c: ["#ffcf33", "#d5261c", "#2f9e5b", "#2f7fd0", "#fff3dc"], l: 1.6, s: 8 }); sfx("win"); } } if (ad < 7) { pass.earn(true); perf++; S.push({ x: b.x, w: Math.min(210, cur.w + (perf > 2 ? 9 : 0)), p: 1 }); fx.ring(b.x, Y + BH / 2, cur.w * .8, "#fff6d0", .4, 9); fx.pop(extra ? "加籠！+2" : perf > 1 ? `完美 ${perf} 連` : "完美", b.x, Y + (e.H < 450 ? 18 : 68), "#ffcf33", extra ? 30 : 34); fx.burst(b.x, Y + BH, 16, { c: ["#fff", "#ffe9a0"], v: 260, l: .4, s: 6 }); sfx("perfect", perf); buzz(20); } else { perf = 0; const w = cur.w - ad, x0 = b.x + dx / 2, s = Math.sign(dx); S.push({ x: x0, w: e.link?.use(() => {
      const k = Math.min(e.W / 420, 1.35);
      return { x: e.W / 2 + x0 * k, y: e.H * .78 + cam + (Y + BH / 2) * k, w: w * k };
    }) ? Math.min(cur.w, w + 24) : w }); cut.push({ x: x0 + s * (w / 2 + ad / 2), w: ad, y: Y, vy: -60, vx: s * 90, r: 0, vr: s * 3 }); fx.burst(x0 + s * w / 2, Y + BH / 2, 8, { c: ["#e8c98a", "#b98a48"], v: 150, l: .4, s: 6, g: 400 }); sfx("plate", n); } fx.burst(S[S.length - 1].x, Y + BH, 6, { k: "smoke", c: "#fff", v: 70, s: 15, l: .5 }); sway = (cur.d) * .012; spawn(); }; e.on("pointerdown", hit); const kd = v => { if (v.code === "Space" && !v.repeat) hit(v); }; addEventListener("keydown", kd);
  const bas = (x, w, top) => { const h = BH; x.fillStyle = lg(x, -w / 2, 0, w / 2, 0, "#a8743a", "#e9c58a", "#d8ab68", "#94602a"); x.beginPath(); x.moveTo(-w / 2, 6); x.lineTo(-w / 2, h - 4); x.quadraticCurveTo(-w / 2, h + 6, -w / 2 + 12, h + 6); x.lineTo(w / 2 - 12, h + 6); x.quadraticCurveTo(w / 2, h + 6, w / 2, h - 4); x.lineTo(w / 2, 6); x.closePath(); x.fill(); out(x, 3, "#4f2f0e"); x.fillStyle = "rgba(90,50,14,.55)"; x.fillRect(-w / 2 + 2, 12, w - 4, 3); x.fillRect(-w / 2 + 2, h - 5, w - 4, 3); x.strokeStyle = "rgba(90,50,14,.4)"; x.lineWidth = 1.6; for (let i = -w / 2 + 11; i < w / 2 - 4; i += 13) { x.beginPath(); x.moveTo(i, 16); x.lineTo(i + 7, h - 7); x.stroke(); } ell(x, 0, 6, w / 2, Math.min(13, w * .09)); x.fillStyle = "#d9b070"; x.fill(); out(x, 3, "#4f2f0e"); ell(x, 0, 6, Math.max(2, w / 2 - 7), Math.min(9, w * .06)); x.fillStyle = "#7d5222"; x.fill(); if (top) { const c = Math.max(1, Math.floor(w / 48)); for (let i = 0; i < c; i++) { const X = (i - (c - 1) / 2) * (w - 30) / c; ell(x, X, 2, Math.min(17, w * .3), 11.500); x.fillStyle = rg(x, X - 3, -3, 1, 17, "#ffffff", "#f3e8d4"); x.fill(); out(x, 2.200, "#8a7350"); for (let k = -2; k <= 2; k++) { x.beginPath(); x.moveTo(X, -8); x.quadraticCurveTo(X + k * 4, -5, X + k * 5, 1); out(x, 1.400, "#c4af88"); } } } };
  return { score: () => n, end() { removeEventListener("keydown", kd); }, step(x, dt, W, H) { T += dt; pop = Math.max(0, pop - dt * 5); sway *= .2 ** dt; if (e.live() && !dead && cur) { cur.x += cur.d * cur.v * dt; if (Math.abs(cur.x) > 205) { cur.x = Math.sign(cur.x) * 410 - cur.x; cur.d *= -1; } } if (dead) dead += dt; if (e.live() && performance.now() - sent > 300) { sent = performance.now(); e.sess.send({ t: "pos", link: e.link?.packet, d: [n, gift, dead ? 1 : 0] }); } const k = Math.min(W / 420, 1.35), base = H * .78, want = Math.max(0, S.length * BH * k - H * .36); cam = lerp(cam, dead > .9 ? Math.max(0, want * .5) : want, 1 - .02 ** dt);
    if (!dead) cam = Math.max(cam, 133 + (S.length * BH + 22) * k - base); const o = fx.off(), x0 = 0; x.save(); x.translate(o[0], o[1]); sky(x, W, H, cam, T); x.translate(W / 2, base + cam); x.rotate(sway * Math.sin(T * 9)); x.scale(k, k); x.fillStyle = lg(x, 0, BH, 0, 500, "#c0261c", "#6e0f0a"); rr(x, -330, BH + 4, 660, 900, 18); x.fill(); x.fillStyle = "#e6503c"; rr(x, -330, BH + 4, 660, 12, 6); x.fill(); x.strokeStyle = "#f0b64a"; x.lineWidth = 4; x.beginPath(); x.moveTo(-330, BH + 32); x.lineTo(330, BH + 32); x.stroke(); const from = Math.max(0, Math.floor((cam - H * .3) / k / BH) - 1); S.forEach((b, i) => { if (i < from) return; x.save(); x.translate(b.x, -i * BH); bas(x, b.w, i === S.length - 1); x.restore(); }); if (cur) { x.save(); x.translate(cur.x, -S.length * BH - 7 - Math.sin(T * 6) * 2); x.globalAlpha = .22; x.fillStyle = "#1c0a04"; ell(x, S[S.length - 1].x - cur.x, 14, S[S.length - 1].w * .42, 7); x.fill(); x.globalAlpha = 1; bas(x, cur.w, true); x.restore(); } for (const c of cut) { c.y += (c.vy + 650 * dt) * dt; c.vy += 1300 * dt; c.x += c.vx * dt; c.r += c.vr * dt; x.save(); x.translate(c.x, c.y + BH / 2); x.rotate(c.r); x.translate(0, -BH / 2); bas(x, Math.max(6, c.w), false); x.restore(); } cut = cut.filter(c => c.y < 900); if (fx.emit(16.8)) { const b = S[S.length - 1]; fx.add({ x: b.x + (Math.random() - .5) * b.w * .7, y: -S.length * BH + 20, k: "smoke", s: 17, c: "#ffffff", vy: -52, vx: (Math.random() - .5) * 18, l: 1.2 }); } levels.clear();
    for (const p of e.c.S.players) {
      const v = e.pos[p.id]?.d[0];
      if (!p.on || p.id === e.me || !v || base + cam - v * BH * k < 130) continue;
      const row = levels.get(v);
      if (row) row.n++;
      else levels.set(v, { name:tvName(p.name), n:1 });
    }
    levels.forEach((row,v) => { const Y = -v * BH; x.strokeStyle = "rgba(255,243,220,.7)"; x.lineWidth = 2.500; x.setLineDash([9, 9]); x.beginPath(); x.moveTo(-W, Y); x.lineTo(W, Y); x.stroke(); x.setLineDash([]); txt(x, `${row.n > 1 ? row.n + " 人" : row.name}　${v}`, W / 2 / k - 10, Y - 13, 16, "#fff3dc", { a: "right", w: 900, f: BODY, o: "rgba(22,8,4,.75)", lw: 4 }); }); fx.draw(x); x.restore(); head(x, W, String(n), "層" + (pass.ready() ? " · 可重放" : "") + (double() ? " · 完美疊兩層" : ""), pop); if (!dead) chase(x,W,n); if (dead > 1.1) over(x, e, W, H, dead - 1.1); } };
}

// ═════ 拔河 ═════
// ═════ 鞭炮鬼抓人 ═════ 和大亂鬥同一套場地與走位預測
const crackS = n => sprite("crack" + n, 60, 112, x => { x.beginPath(); x.moveTo(0, -46); x.lineTo(0, 44); out(x, 4, "#7a4a12"); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { x.save(); x.translate(s * 9, -34 + i * 15); x.rotate(s * .5); rr(x, -6, -9, 12, 19, 3); x.fillStyle = lg(x, -6, 0, 6, 0, "#ff5a3c", "#c4140c"); x.fill(); out(x, 2.4, "#5c0a06"); x.fillStyle = "#ffcf33"; x.fillRect(-6, -6, 12, 3); x.restore(); } }, 2.5);
const heartS = on => sprite("heart" + on, 22, 20, x => { x.beginPath(); x.moveTo(0, 8); x.bezierCurveTo(-14, -2, -8, -11, 0, -4); x.bezierCurveTo(8, -11, 14, -2, 0, 8); x.fillStyle = on ? "#ff4b38" : "rgba(28,10,4,.55)"; x.fill(); out(x, 2.4); });
const ghostS = () => sprite("ghost", 92, 92, x => { x.beginPath(); x.moveTo(-25, 26); x.lineTo(-25, -4); x.arc(0, -4, 25, Math.PI, 0); x.lineTo(25, 26); x.quadraticCurveTo(17, 17, 12.500, 26); x.quadraticCurveTo(6, 34, 0, 26); x.quadraticCurveTo(-6, 17, -12.500, 26); x.quadraticCurveTo(-18, 34, -25, 26); x.closePath(); x.fillStyle = lg(x, 0, -30, 0, 30, "#ffffff", "#cfe3ee"); x.fill(); out(x, 3); for (const s of [-1, 1]) { ell(x, s * 9, -6, 4.4, 6.4); x.fillStyle = INK; x.fill(); ell(x, s * 9 + 1.5, -8.500, 1.6, 2); x.fillStyle = "#fff"; x.fill(); ell(x, s * 16, 4, 4, 2.6); x.fillStyle = "rgba(255,110,90,.5)"; x.fill(); } ell(x, 0, 6, 4, 5); x.fillStyle = INK; x.fill(); }, 2.4);
const stoolS = bad => sprite("stool" + bad, 96, 100, x => {
  if (bad) x.rotate(.13); const A0 = bad ? "#e8806f" : "#f04a3a", B0 = bad ? "#a84638" : "#b81c14", D0 = "#6d0d08";
  for (const [X, Y, l] of [[-25, -6, 30], [25, -6, 30], [-31, 10, bad ? 20 : 34], [31, 10, 34]]) { x.beginPath(); x.moveTo(X - 6, Y); x.lineTo(X + 6, Y); x.lineTo(X * 1.1 + 5, Y + l); x.lineTo(X * 1.1 - 5, Y + l); x.closePath(); x.fillStyle = lg(x, 0, Y, 0, Y + l, B0, D0); x.fill(); out(x, 2.8); }
  rr(x, -36, -29, 72, 50, 15); x.fillStyle = B0; x.fill(); out(x, 3.2); rr(x, -36, -35, 72, 48, 15); x.fillStyle = lg(x, -20, -35, 16, 13, bad ? "#f3a194" : "#ff7a66", A0); x.fill(); out(x, 3.2); rr(x, -28, -29, 56, 35, 10); out(x, 2.2, "rgba(255,225,210,.5)"); ell(x, 0, -11, 8, 5.6); x.fillStyle = D0; x.fill();
  if (bad) { for (const r of [.62, -.5]) { x.save(); x.translate(0, -11); x.rotate(r); x.fillStyle = "#e9dfb8"; x.fillRect(-35, -5.5, 70, 11); x.strokeStyle = "rgba(60,40,10,.45)"; x.lineWidth = 1.6; x.strokeRect(-35, -5.5, 70, 11); x.restore(); } x.beginPath(); x.moveTo(-14, 13); x.lineTo(-6, 4); x.lineTo(-10, -2); out(x, 2.6, "#3c0805"); }
});
// 鞭炮鬼抓人和搶板凳共用走位、鏡頭、按鈕；seat 為真就是搶板凳
function tag(e, seat) {
  const place = tagLayout();
  const MOD = seat ? ST : TG; let phase = "go", stools = [], fell = new Set(), free = 0, resume = 0;
  const fx = e.fx, me = e.me, buf = [], play = new Playout(), key = {}, move = {}, late = [], feed = [], toss = [], crowd = new Crowd(), map = e.g.map || 0, floor = (A.use(map), floorTex(map)), wallS = A.MAP.w.map((w, i) => crateTex(w, i)), WL = A.MAP.w, raw = id => e.c.raw(id), team = !!e.g.A;
  let P = null, my = null, joy = null, cam = { x: A.W / 2, y: A.H / 2 }, look = [0, 0], T = 0, left = 0, calm = 0, face = 0, banner = null, tk = 0, btn = [0, 0], press = 0, last = 0, dcAt = -9, hot = 0, intro = 0, seen = {}, rnd = 1; const drops = {};
  const at = id => id === me && P ? [P.x, P.y] : move[id] ? [move[id].x, move[id].y] : [A.W / 2, A.H / 2], rows = () => buf[buf.length - 1]?.b || [], ghost = () => my?.[6] > 0;
  const event = v => {
    if (v[0] === "lit") { const [X, Y] = at(v[1]), mine = v[1] === me; fx.ring(X, Y, 120, "#ffcf33", .4, 12); fx.burst(X, Y - 50, 14, { c: ["#ffcf33", "#ff7a4a", "#fff"], v: 240, l: .5, s: 6 }); sfx("bomb"); if (mine) { banner = { t: "鞭炮在你身上", s: "碰到別人就丟過去", l: 1.7 }; buzz([60, 40, 60]); fx.shake(9); } else if (!ghost()) banner = { t: `${raw(v[1])} 點著了`, s: "快跑", l: 1.2 }; }
    if (v[0] === "pass" && !v.fly) { v.fly = 1; toss.push({ v, l: 0 }); sfx("throw"); return; }
    if (v[0] === "pass") { const [X, Y] = at(v[2]); fx.ring(X, Y, 96, "#fff", .26, 10); fx.burst(X, Y - 30, 16, { c: ["#ffcf33", "#ff7a4a", "#fff"], v: 330, l: .4, s: 7 }); sfx("clink"); feed.unshift({ t: `${raw(v[1])} 丟給 ${raw(v[2])}`, me: v[2] === me ? 2 : v[1] === me ? 1 : 0, l: 2.6 }); feed.length = Math.min(3, feed.length); if (v[2] === me) { e.feel.impact(true); fx.shake(13); fx.stop = .06; buzz([50, 30, 80]); } if (v[1] === me) { buzz(25); sfx("perfect", 4); } }
    if (v[0] === "boom") { const X = v[2], Y = v[3], mine = v[1] === me, d = P ? Math.hypot(P.x - X, P.y - Y) : 400; fx.ring(X, Y, TG.BLAST, "#fff6dc", .45, 18); fx.ring(X, Y, 130, "#ff7a4a", .3, 14); fx.burst(X, Y, 44, { c: ["#fff", "#ffcf33", "#ff7a4a", "#d5261c"], v: 620, l: .8, s: 11 }); fx.burst(X, Y, 26, { k: "bit", c: ["#d5261c", "#ff5a3c", "#ffcf33"], v: 420, l: 1.3, s: 7, g: 160 }); fx.burst(X, Y, 14, { k: "smoke", c: "#fff3dc", v: 190, s: 34, l: .9 }); if (!mine) fx.pop(v[4] ? "出局！" : "砰！", X, Y - 70, "#ffcf33", 60); sfx("boom"); fx.shake(mine ? 26 : d < 500 ? 16 : 8); fx.stop = mine ? .12 : .06; buzz(mine ? [120, 40, 160] : 40); if (mine) { banner = null; e.feel.note(v[4] ? "變成鬼了，衝去嚇人" : "炸掉一條命，還有一條", "#fff3dc", 2.6); } }
    if (v[0] === "go") { fell.clear(); for (const k in drops) delete drops[k]; e.tune("fight"); if (v[1] > 1) banner = { t: `第 ${v[1]} 輪`, s: "音樂放著，繼續走", l: 1.3 }; }
    if (v[0] === "stop") { if (ghost()) dcAt = -9; resume = 0; e.tune(null); sfx("scratch"); buzz([70, 30, 70]); fx.shake(8); if (!ghost()) banner = null; }
    if (v[0] === "fake") { e.tune(null); sfx("scratch"); resume = .5; banner = { t: "還沒停喔", s: "", l: .8 }; }
    if (v[0] === "none") banner = { t: "沒人坐下？", s: "這輪不算，再來", l: 1.5 };
    if (v[0] === "sit") { const mine = v[1] === me, X = v[2], Y = v[3]; fx.ring(X, Y, 74, mine ? "#ffcf33" : "#fff", .25, 8); fx.burst(X, Y, mine ? 18 : 8, { c: ["#ffcf33", "#fff", "#ff7a4a"], v: 260, l: .4, s: 6 }); if (mine) { sfx("perfect", 3); buzz(35); } else sfx("cap"); }
    if (v[0] === "crack") { const mine = v[1] === me, X = v[2], Y = v[3]; fx.burst(X, Y, 20, { k: "bit", c: ["#f04a3a", "#b81c14", "#e9dfb8"], v: 330, l: .8, s: 9, g: 500 }); fx.burst(X, Y, 8, { k: "smoke", c: "#fff3dc", v: 130, s: 22, l: .5 }); fx.pop("垮了", X, Y - 70, "#ff8a70", mine ? 44 : 30); sfx("hit"); if (mine) { fx.shake(16); buzz([60, 30, 90]); } }
    if (v[0] === "bonk") { const [X, Y] = at(v[2]); fx.ring(X, Y, 80, "#fff", .22, 9); fx.burst(X, Y, 12, { c: ["#fff", "#ffcf33"], v: 330, l: .35, s: 6 }); sfx("hit"); if (v[1] === me) { e.feel.impact(false); fx.pop("撞開", X, Y - 74, "#ffe27a", 32); buzz(25); fx.stop = .04; } if (v[2] === me) { e.feel.impact(true); fx.shake(13); buzz([40, 20, 60]); } }
    if (v[0] === "lose") { const mine = v[1] === me, X = v[2], Y = v[3]; fx.burst(X, Y, 12, { k: "smoke", c: "#fff3dc", v: 170, s: 26, l: .7 }); feed.unshift({ t: `${raw(v[1])} ${v[4] ? "出局" : "少一條命"}`, me: mine ? 2 : 0, l: 2.6 }); feed.length = Math.min(3, feed.length); if (mine) { sfx("bad"); fx.shake(16); buzz([90, 40, 120]); banner = null; e.feel.note(v[4] ? "沒位子了，變成鬼去嚇人" : "沒坐到，還有一條命", "#fff3dc", 2.6); } }
    if (v[0] === "dash" && v[1] !== me) { const [X, Y] = at(v[1]); fx.burst(X, Y + 8, 7, { k: "smoke", c: "#fff3dc", v: 90, s: 14, l: .35 }); }
    if (v[0] === "boo") { const [X, Y] = at(v[2]); fx.pop("哇！", X, Y - 70, "#d6ecf6", 34); fx.ring(X, Y, 70, "#d6ecf6", .3, 7); if (v[1] === me || v[2] === me) { sfx("meow"); buzz(35); fx.shake(6); } }
  };
  const apply = m => {
    if (m.k !== (seat ? "seat" : "tag")) return; const now = performance.now(); play.push(m.at, now); buf.push(m); if (buf.length > 40) buf.shift(); left = m.l; e.feel.clock(left); calm = m.c || 0; if (seat) { phase = m.p; stools = m.s; free = m.s.filter(s => !s[3] && !s[4]).length; rnd = m.r; } const b = m.b.find(q => q[0] === me);
    if (b) { my = b; if (!P) { P = new Walker(b); P.warp(b[1], b[2]); cam = { x: b[1], y: b[2] }; face = b[3]; } play.echo(P.ack(b, now)); P.b.hold = b[18]; if (Math.abs(b[19] - P.b.stun) > .15 || !b[19]) P.b.stun = b[19]; if (b[14]) { P.b.stun = 9; P.b.dash = P.b.vx = P.b.vy = 0; } }
    // 跟自己有關的馬上演，別人的等畫面播到那一刻
    for (const v of m.e) if (v[1] === me || v[2] === me || ["boom", "stop", "go", "fake", "none"].includes(v[0])) { if (v[0] === "pass" && P) { P.b.hold = v[2] === me ? 1 : 0; if (v[2] === me) P.b.stun = .5; } event(v); } else late.push([m.at, v]);
  };
  const aimed = () => { let x = joy ? (joy.x - joy.x0) / 44 : 0, y = joy ? (joy.y - joy.y0) / 44 : 0; if (Math.hypot(x, y) < .2) x = y = 0; return [x + (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0), y + (key.KeyS || key.ArrowDown ? 1 : 0) - (key.KeyW || key.ArrowUp ? 1 : 0)]; };
  const dash = () => { if (!e.live() || !P || !my) return; const now = performance.now() / 1000; if (now - dcAt < (ghost() ? MOD.GHOST_CD : MOD.DASH_CD) + .05 || P.b.stun > 0) { press = -1; return sfx("tick"); } dcAt = now; press = 1; const [sx, sy] = aimed(); let a = Math.hypot(sx, sy) > .15 ? Math.atan2(sy, sx) : face; a = Math.round(a * 1000) / 1000; P.b.dash = MOD.DASH; P.b.da = a; e.sess.live({ k: "d", a }); sfx("whoosh"); buzz(18); fx.burst(P.x, P.y + 10, 9, { k: "smoke", c: "#fff3dc", v: 120, s: 16, l: .4, a: a + Math.PI, w: 1.2 }); };
  const pt = v => { const b = e.el.getBoundingClientRect(); return [v.clientX - b.left, v.clientY - b.top]; };
  e.on("pointerdown", v => { v.preventDefault(); try { e.el.setPointerCapture(v.pointerId); } catch {} const [X, Y] = pt(v); if (X < e.W * .55 && !joy) joy = { id: v.pointerId, x0: X, y0: Y, x: X, y: Y }; else dash(); });
  e.on("pointermove", v => { if (joy?.id !== v.pointerId) return; const [X, Y] = pt(v), d = Math.hypot(X - joy.x0, Y - joy.y0); joy.x = X; joy.y = Y; if (d > 42) { joy.x0 += (X - joy.x0) * (1 - 42 / d); joy.y0 += (Y - joy.y0) * (1 - 42 / d); } });
  const up = v => { if (joy?.id === v.pointerId) joy = null; }; e.on("pointerup", up); e.on("pointercancel", up); e.on("lostpointercapture", up);
  const kd = v => { if (e.see || v.type === "keydown" && v.repeat) return; key[v.code] = v.type === "keydown"; if (v.type === "keydown" && v.code === "Space") { v.preventDefault(); dash(); } }, blur = () => { for (const k in key) key[k] = false; joy = null; }; addEventListener("keydown", kd); addEventListener("keyup", kd); addEventListener("blur", blur);
  return {
    off: [e.sess.on("w", apply)], end() { removeEventListener("keydown", kd); removeEventListener("keyup", kd); removeEventListener("blur", blur); },
    step(x, dt, W, H) {
      const rt = e.raw || dt, now = performance.now(); T += dt; if (press) press = Math.abs(press) < .05 ? 0 : press * .001 ** rt; if (!intro && !e.live()) { intro = 1; banner = { t: A.MAP.s, map: true, l: 2.8 }; }
      let mx = 0, my1 = 0; if (joy) { mx = (joy.x - joy.x0) / 44; my1 = (joy.y - joy.y0) / 44; const d = Math.hypot(mx, my1); if (d < .2) mx = my1 = 0; else { const k = Math.min(1, (d - .2) / .7) / d; mx *= k; my1 *= k; } }
      mx += (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0); my1 += (key.KeyS || key.ArrowDown ? 1 : 0) - (key.KeyW || key.ArrowUp ? 1 : 0); const ml = Math.hypot(mx, my1); if (ml > 1) { mx /= ml; my1 /= ml; }
      if (P && e.live()) { const sat = my?.[14]; if (P.b.stun > 0 && !sat) P.b.stun -= rt; const o = P.step(sat ? 0 : mx, sat ? 0 : my1, now, rt); if (o) e.sess.live(o); if (ml > .15) face = lerpA(face, Math.atan2(my1, mx), 1 - .000001 ** rt); }
      const tm = play.time(now, rt), S = tm === null ? null : between(buf, tm), L = rows();
      if (resume && (resume -= rt) <= 0) { resume = 0; if (phase === "go") e.tune("fight"); }
      while (late.length && tm !== null && late[0][0] <= tm) event(late.shift()[1]);
      if (S) for (const b of S.b.b) {
        const a = S.a.b.find(q => q[0] === b[0]) || b, mine = b[0] === me && P, [cx0, cy0] = mine ? [P.x, P.y] : (P ? crowd.near(b[0], a, b, S.k, rt, [P.x, P.y], (play.ahead(now) - tm) / 1000) : crowd.at(b[0], a, b, S.k, rt)); let X = cx0, Y = cy0, an = lerpA(a[3], b[3], Math.min(1, S.k)); if (mine) { X = P.x; Y = P.y; an = face; }
        const q = move[b[0]] ||= { x: X, y: Y, m: 0, vx: 0, vy: 0, ph: Math.random() * 8 }, vx = (X - q.x) / Math.max(rt, .004), vy = (Y - q.y) / Math.max(rt, .004), k = 1 - .00002 ** rt; q.vx = lerp(q.vx, vx, k); q.vy = lerp(q.vy, vy, k); q.m = lerp(q.m, clamp(Math.hypot(q.vx, q.vy) / A.SPEED, 0, 1.2), 1 - .0001 ** rt); q.ph += rt * (q.m > .12 ? 11 * Math.max(.45, q.m) : 4); q.x = X; q.y = Y; q.a = an;
      }
      const hold = L.filter(b => b[18]), mineHot = my?.[18] ? my[5] : 0, live = L.filter(b => !b[6]);
      // 坐穩後跟拍還在搶的玩家，鬼停下時只偏向目標，保留自己的位置。
      const seated = seat && my?.[14] && phase === "sit";
      const focus = (seated || !P || ghost() && !joy && !ml) && (hold[0] || live.find(b => !b[14]));
      if (focus && !e.sess.screen) {
        const [a,b] = at(focus[0]), k = 1 - .04 ** rt;
        const dx = P && ghost() ? P.x + clamp(a - P.x, -250, 250) : a;
        const dy = P && ghost() ? P.y + clamp(b - P.y, -110, 110) : b;
        cam.x = lerp(cam.x, dx, k); cam.y = lerp(cam.y, dy, k);
      } else if (P) { const kl = 1 - .12 ** rt, k = 1 - .001 ** rt; look[0] = lerp(look[0], P.b.vx * .32, kl); look[1] = lerp(look[1], P.b.vy * .32, kl); cam.x = lerp(cam.x, P.x + look[0], k); cam.y = lerp(cam.y, P.y + look[1] + 26, k); }
      // 轉播把人數與點火提示留在場外，鏡頭只用剩下的高度。
      const header = e.tv && !seat && W >= 720 && H >= 440;
      if (header) {
        H -= 60;
        x.save(); x.translate(0, 60);
        x.beginPath(); x.rect(0, 0, W, H); x.clip();
      }
      const wide = W > H; if (e.sess.screen) { const v = live.map(b => at(b[0])), all = Math.min(W / (A.W + 60), H / (A.H + 60)), sp = i => { const q = v.map(p => p[i]); return Math.max(...q) - Math.min(...q); }, mid = i => { const q = v.map(p => p[i]); return (Math.max(...q) + Math.min(...q)) / 2; }, k = 1 - .05 ** rt; if (!seat && v.length) { cam.x = lerp(cam.x, mid(0), k); cam.y = lerp(cam.y, mid(1) - 50, k); } cam.z = lerp(cam.z || all, seat || !v.length ? all : clamp(Math.min(W / (sp(0) + 280), H / (sp(1) + 430)), all, W / 1700), k); }
      const z = e.sess.screen ? cam.z : (W > 700 || W > H ? Math.max(W / 1580, H / 1200) : Math.max(W / 640, H / 1330)) * (e.see ? .82 : seat ? .88 : 1), vw = W / z / 2, vh = H / z / 2, sx = wide && !e.see ? 124 / z : 130, cx = A.W + 160 < vw * 2 ? A.W / 2 : clamp(cam.x, vw - sx, A.W - vw + sx), cy = A.H + 260 < vh * 2 ? A.H / 2 : clamp(cam.y, vh - Math.min(150, H * .2) / z, A.H - vh + Math.min(230, H * .4) / z), o = fx.off();
      x.fillStyle = "#1b0c07"; x.fillRect(0, 0, W, H); x.save(); x.translate(W / 2 + o[0], H / 2 + o[1]); x.scale(z, z); x.translate(-cx, -cy); x.drawImage(floor, -60, -60, A.W + 120, A.H + 120);
      const inV = (X, Y, m = 100) => Math.abs(X - cx) < vw + m && Math.abs(Y - cy) < vh + m, ents = WL.map((w, i) => ({ y: w[1] + w[3], d: () => inV(w[0] + w[2] / 2, w[1] + w[3] / 2, 190) && x.drawImage(wallS[i], w[0] - 14, w[1] - 44, w[2] + 28, w[3] + 72) }));
      if (!S) {
        ents.sort((a, b) => a.y - b.y).forEach(q => q.d()); x.restore();
        if (header) { x.restore(); tagBar(x, W, rt, live.length, false); }
        else if (banner) ban(x, W, H, rt);
        return;
      }
      for (const s of stools) { // 影子先出現，板凳再掉下來
        const [i, X, Y, bad, by, z0] = s, d = drops[i] ??= { z: z0, k: 0 }; d.z = Math.max(0, d.z - rt); d.k = Math.max(0, d.k - rt * 4); if (!d.z && !fell.has(i)) { fell.add(i); d.k = 1; if (inV(X, Y)) { sfx("step"); fx.burst(X, Y + 24, 6, { k: "smoke", c: "#fff3dc", v: 120, s: 16, l: .35 }); } } if (!inV(X, Y, 60) && !d.z) continue;
        const h = (d.z / ST.FALL) ** 2 * 520, k = 1 - Math.min(1, d.z / ST.FALL) * .55; ents.push({ y: Y - 2, d: () => { ell(x, X, Y + 25, 42 * k, 17 * k); x.fillStyle = `rgba(20,5,0,${.18 + k * .26})`; x.fill(); if (!by && !bad && !d.z) { const g = fx.calm ? 1 : .5 + .5 * Math.sin(T * 8); ell(x, X, Y + 6, 52 + g * 9, 43 + g * 7); x.strokeStyle = `rgba(255,207,51,${.78 + g * .22})`; x.lineWidth = 9; x.stroke(); } x.save(); x.translate(X + (bad ? Math.sin(T * 9 + i) * 1.6 : 0), Y + 4 - h); x.scale(1 + d.k * .16, 1 - d.k * .2); put(x, stoolS(bad ? 1 : 0), 0, 0); x.restore(); } });
      }
      const names = [], used = [
        { x: W/2, y: 23, w: 154, h: 23 },
        { x: 30, y: 30, w: 30, h: 30 }
      ];
      if (feed.length) used.push({ x: W-114, y: 61 + feed.length*13, w: 114, h: feed.length*13 });
      for (const b0 of S.b.b) {
        const mine = b0[0] === me && P, b = mine ? my : b0, q = move[b[0]], X = q.x, sat = b[14], Y = q.y - (sat ? 20 : 0); if (!inV(X, Y, 130)) continue; const col = team ? b[10] ? "#e0321f" : "#2f7fd0" : mine ? "#ffcf33" : "rgba(255,243,220,.75)", w = q.m > .12, ns = () => { const c = b[0] === me ? "#ffcf33" : "#fff3dc"; return e.sess.screen ? nameS(tvName(raw(b[0])), c, TVN) : nameS(mine ? "你" : tvName(raw(b[0])), c, mine ? 26 : 19); };
        const hot = b[18] && !toss.some(t => t.v[2] === b[0]), gx = W/2 + (X-cx)*z + o[0], gy = H/2 + (Y-cy)*z + o[1];
        if (!b[6] || mine) used.push({ x: gx, y: gy - 30*z, w: 35*z, h: 55*z });
        if (hot) used.push({ x: gx, y: gy - 116*z, w: 48*z, h: 62*z });
        if (!b[6] || mine || e.sess.screen) names.push({ gx, gy, b, mine, hot, ns });
        if (b[6]) { ents.push({ y: Y + 400, d: () => { x.save(); x.globalAlpha = mine ? .8 : .28; const f = Math.sin(T * 3 + q.ph) * 5; ell(x, X, Y + 32, 18, 6); x.fillStyle = "rgba(20,5,0,.3)"; x.fill(); x.translate(X, Y - 6 + f); x.rotate(clamp(q.vx / 900, -.3, .3)); put(x, ghostS(), 0, 0); x.restore(); } }); continue; }
        ents.push({ y: q.y + (sat ? 6 : 0), d: () => {
          const f = b[5]; if (!sat) ell(x, X, Y + 12, 33, 22); else x.beginPath(); x.fillStyle = "rgba(20,5,0,.4)"; x.fill(); if (hot) { const k = .5 + .5 * Math.sin(T * lerp(34, 9, f)); ell(x, X, Y + 6, 46 + k * 10, 38 + k * 8); x.fillStyle = `rgba(255,70,30,${.22 + k * .25})`; x.fill(); } if (!sat) ell(x, X, Y + 6, 37, 30); else x.beginPath(); x.strokeStyle = hot ? "#ff5a3c" : col; x.lineWidth = 5; x.stroke();
          x.save(); x.globalAlpha = b[7] ? .62 + Math.sin(T * 22) * .2 : 1; const dz = b[19] > 0 && !b[7] && !sat; x.translate(X + (dz ? Math.sin(T * 60) * 2.5 : 0), Y - (w ? Math.abs(Math.sin(q.ph)) * q.m * 5 : 0) - 3); const A = e.who(b[0], "run"); A ? A.draw(x, 0, 20, 128, { a: q.a, ph: q.ph, m: w && !sat }) : (x.rotate(q.a), put(x, poseS(b[9], 0, 0), 0, 0)); x.restore(); x.globalAlpha = 1;
          if (dz) for (let i = 0; i < 3; i++) { const a = T * 6 + i * TAU / 3; txt(x, "★", X + Math.cos(a) * 27, Y - 74 + Math.sin(a) * 8, 17, "#ffcf33", { f: BODY, o: INK, lw: 4 }); }
          if (hot) { const n = Math.max(1, Math.ceil(f * 5)), sw = Math.sin(T * 7) * .13 - clamp(q.vx / 1400, -.3, .3), HY = Y - 116; x.save(); x.translate(X + 4, HY); ell(x, 0, 0, 43, 58); x.fillStyle = "#701707"; x.fill(); x.strokeStyle = "#ffdb56"; x.lineWidth = 5; x.stroke(); x.rotate(sw); put(x, crackS(n), 0, 6, 1.05 + (1 - f) * .22 * (.5 + .5 * Math.sin(T * 30))); const fy = -34 + n * 15 + 6; if (fx.emit(30.0)) fx.add({ x: X + 4 - Math.sin(sw) * fy, y: HY + fy, vx: (Math.random() - .5) * 190, vy: -40 - Math.random() * 150, g: 420, s: 4 + Math.random() * 4, c: Math.random() < .5 ? "#ffcf33" : "#fff6dc", l: .35 }); ell(x, 0, fy, 8 + Math.random() * 5, 8 + Math.random() * 5); x.fillStyle = "#fff2b0"; x.fill(); x.restore(); }
        } });
      }
      ents.sort((a, b) => a.y - b.y).forEach(q => q.d());
      // 鞭炮真的飛過去，到了才算丟到
      for (let i = toss.length - 1; i >= 0; i--) { const t = toss[i]; t.l += rt / .15; if (t.l >= 1) { toss.splice(i, 1); event(t.v); continue; } const [a, c] = at(t.v[1]), [d, f] = at(t.v[2]); put(x, crackS(3), lerp(a, d, t.l), lerp(c, f, t.l) - 34 - Math.sin(t.l * Math.PI) * 46, .8, t.l * 9); }
      fx.draw(x); x.restore();
      // 名牌讓開角色和鞭炮，太擠就省略次要名字。
      const rank=n=>n.mine?3:n.b[0]===focus?.[0]?2:n.hot?1:0;
      names.sort((a,b)=>rank(b)-rank(a));
      for (const n of names) {
        if (n.mine) e.locate?.(n.gx,n.gy-16,40);
        if (n.gx < 0 || n.gx > W || n.gy < 0 || n.gy > H) continue;
        const img = n.ns(), scale = e.sess.screen ? tvZ(z,e.sess.fan)*z : Math.max(.69,z);
        const hp = !n.b[6] && e.g.lv > 1 ? e.g.lv : 0, extra = hp ? 7 : 0;
        if (team) teamMark(x,n.gx,n.gy,n.b[10]);
        const tag = place(n.b[0],used, W, H, n.gx, n.gy, Math.max(img.W,hp*23)*scale/2, Math.max(img.H*scale/2 + extra,hp ? 35*scale-extra : 0),
          [-(n.hot ? 183 : 88)*z - img.H*scale/2 - extra, 25*z + img.H*scale/2 + extra*2],n.mine||n.hot||n.b[0]===focus?.[0]);
        if (!tag) { if (!team) teamMark(x,n.gx,n.gy,-1,4,n.mine?"#ffcf33":n.hot?"#ff5a3c":"#fff3dc"); continue; }
        put(x,img,tag.x,tag.y+extra,scale);
        for (let i=0; i<hp; i++) put(x,heartS(i<n.b[4]?1:0),tag.x+(i-(hp-1)/2)*23*scale,tag.y+extra-23*scale,scale);
      }
      // 畫面外：拿鞭炮的人用紅箭頭；自己拿著時指向最近的目標
      if (P) {
        const marks = [];
        for (const b of live) if (b[0] !== me && (b[18] || mineHot && b[10] !== my[10])) {
          const [x,y] = at(b[0]);
          marks.push({ x, y, side:team?b[10]:-1, priority:b[18]?1:0, color:b[18] ? "#ff4b38" : "#ffcf33" });
        }
        if (seat && phase==="sit" && !my?.[14] && !ghost()) {
          for (const s of stools) if (!s[3] && !s[4]) marks.push({x:s[1],y:s[2],color:"#ffcf33",priority:2});
        }
        arrows(x, edgeMarks(marks, P, cx, cy, z, W, H, used));
      }
      if (mineHot) { const k = .5 + .5 * Math.sin(T * lerp(34, 9, mineHot)), g = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .42, W / 2, H / 2, Math.max(W, H) * .62); g.addColorStop(0, "rgba(255,70,20,0)"); g.addColorStop(1, `rgba(255,60,20,${.28 + k * .3})`); x.fillStyle = g; x.fillRect(0, 0, W, H); }
      if (e.tv && feed.length < 6) {
        if (seat) tvSides(x, W, H, z, "搶板凳", "避開貼膠帶的凳", `剩 ${live.length} 人`, phase === "sit" ? `空位 ${free} 張` : "音樂停就搶");
        else tvSides(x, W, H, z, "鞭炮鬼抓人", "碰對手傳鞭炮", `${hold.length} 串鞭炮`, hold.length ? "引信燒完扣命" : "準備接招");
      }
      const nearest = Math.max(0, ...hold.map(b => 1 - b[5])); if (hold.length && (tk -= rt) <= 0) { tk = lerp(.62, .1, nearest); if (mineHot || !P || hold.some(b => Math.hypot(at(b[0])[0] - cx, at(b[0])[1] - cy) < 700)) sfx("tick"); if (mineHot && mineHot < .35) buzz(8); }
      if (header) {
        x.restore();
        tagBar(x, W, rt, live.length, !hold.length && calm > 0 && e.live() && live.length > 1);
      } else if (seat) {
        const go = phase === "sit", title = go ? free ? `停！剩 ${free} 張` : "坐滿了" : `第 ${rnd || 1} 輪`;
        const hint = ghost() ? go ? "衝去嚇對手" : "先跟緊，停樂補衝刺" : go ? my?.[14] ? "坐穩了" : "快找板凳坐" : "停樂找黃圈";
        const w = Math.min(W-125, [...title].length*24 + [...hint].length*(e.tv ? 24 : 16) + 35);
        x.fillStyle = "rgba(45,15,6,.9)"; rr(x,W/2-w/2,6,w,37,12); x.fill();
        label(x,title,W/2-w/2+12,25,24,go?"#ffcf33":"#fff3dc",{a:"left"});
        label(x,hint,W/2+w/2-12,25,e.tv ? 24 : 16,go?"#fff3dc":"#ffcf33",{a:"right",w:900,f:BODY});
      }
      else {
        let close, dist = Infinity;
        if (P && !my?.[18]) for (const b of hold) {
          const q = move[b[0]];
          if (!q) continue;
          const d = (q.x-P.x)**2 + (q.y-P.y)**2;
          if (d < dist) { dist = d; close = b; }
        }
        const title = my?.[18] ? "快傳出去" : close ? "最近的鞭炮　" + tvName(raw(close[0])) : "剩 " + live.length + " 人";
        label(x,title,W/2,32,24,hold.length?"#ffcf33":"#fff3dc",{o:INK,lw:5});
      }
      if (!header && !seat && !hold.length && calm > 0 && e.live() && live.length > 1) label(x, "找地方躲好", W / 2, 74, e.tv ? 24 : 18, "#ffcf33", { o: INK, lw: 6, w: 900, f: BODY });
      for (let i = feed.length - 1; i >= 0; i--) if ((feed[i].l -= rt) <= 0) feed.splice(i, 1); feed.forEach((f, i) => { x.globalAlpha = Math.min(1, f.l * 2); const size = e.tv ? 24 : 13, h = e.tv ? 34 : 22; x.font = `900 ${size}px ${BODY}`; const w = x.measureText(f.t).width + 18, y = 74 + i * (h + 3); x.fillStyle = f.me === 1 ? "rgba(255,207,51,.95)" : f.me === 2 ? "rgba(213,38,28,.92)" : "rgba(22,8,4,.66)"; rr(x, W - w - 8, y - h / 2, w, h, 7); x.fill(); label(x, f.t, W - 17, y + 1, size, f.me === 1 ? INK : "#fff3dc", { a: "right", w: 900, f: BODY }); x.globalAlpha = 1; });
      if (header) return;
      banner && ban(x, W, H, rt); if (e.see || !P) return;
      const by = H - (H < 460 ? 78 : 118), jx = joy?.x0 ?? 86, jy = joy?.y0 ?? by; x.globalAlpha = joy ? .95 : .5; ell(x, jx, jy, 58, 58); x.fillStyle = "rgba(22,8,4,.4)"; x.fill(); x.strokeStyle = "rgba(255,243,220,.55)"; x.lineWidth = 3; x.stroke(); { const dx = joy ? joy.x - jx : 0, dy = joy ? joy.y - jy : 0, d = Math.hypot(dx, dy), k = d > 48 ? 48 / d : 1; ell(x, jx + dx * k, jy + dy * k + 3, 28, 28); x.fillStyle = "#998f7d"; x.fill(); ell(x, jx + dx * k, jy + dy * k, 28, 28); x.fillStyle = "#fff3dc"; x.fill(); } x.globalAlpha = 1;
      const cd = ghost() ? MOD.GHOST_CD : MOD.DASH_CD, k = clamp((performance.now() / 1000 - dcAt) / cd, 0, 1), ok = k >= 1, bx = W - 82, R0 = 46 - Math.max(0, press) * 6 + (press < 0 ? Math.sin(T * 60) * 2 : 0); ell(x, bx, by + 4, R0, R0); x.fillStyle = "rgba(22,8,4,.6)"; x.fill(); ell(x, bx, by, R0, R0); x.fillStyle = ok ? ghost() ? "#d6ecf6" : "#ffcf33" : "#6d5a48"; x.fill(); out(x, 3.5); if (!ok) { x.beginPath(); x.arc(bx, by, R0 - 5, -Math.PI / 2, -Math.PI / 2 + TAU * k); x.strokeStyle = "#ffcf33"; x.lineWidth = 6; x.stroke(); } label(x, ghost() ? "嚇" : "衝", bx, by + 1, 40, ok ? INK : "#cbb79c");
      window.App && window.probe?.({ now, me: [P.x, P.y], err: P.err, op: S.b.b.filter(b => b[0] !== me).map(b => [b[0], move[b[0]].x, move[b[0]].y]) });
    }
  };
  function tagBar(x, W, rt, n, hide) {
    x.fillStyle = "#1b0c07"; x.fillRect(0, 0, W, 60);
    if (n) label(x, "剩 " + n + " 人", 100, 30, 24, "#fff3dc");
    const text = banner ? banner.t + (banner.s ? "　" + banner.s : "") : hide ? "找地方躲好" : "碰對手傳鞭炮";
    label(x, text, W / 2, 30, Math.min(30, (W - 360) / [...text].length), "#ffcf33");
    if (banner && (banner.l -= rt) <= 0) banner = null;
  }
  function ban(x, W, H, rt) { banner.l -= rt; if (seat && banner.map) { if (banner.l <= 0) banner = null; return; } banner.t0 = (banner.t0 || 0) + rt; const k = Math.min(1, banner.t0 * 6), n = [...banner.t].length; x.globalAlpha = Math.max(0, Math.min(1, banner.l * 3)); label(x, banner.t, W / 2, banner.map ? 74 : H * .22, banner.map ? (e.tv ? 24 : 16) : Math.min(36, (W - 50) / n), "#ffcf33", { o: INK, lw: 5 }, banner.map || fx.calm ? 1 : 1.5 - k * .5); if (banner.s) label(x, banner.s, W / 2, H * .22 + 42, e.tv ? 24 : 20, "#fff3dc", { w: 900, f: BODY, o: "rgba(42,22,16,.85)", lw: 6 }); x.globalAlpha = 1; if (banner.l <= 0) banner = null; }
}
const KIND = { tray, order, brawl, tag, seat: e => tag(e, 1), sumo, snake, run, roach, catch: catchG, stack };
// 選了遊戲就先把畫面上會出現的字載好，不要開打了才從系統字跳成招牌字。畫面寫在別的檔案的，連那個檔案裡的字一起
const VIEWS = { bang: "bang", dodge: "dodge", floor: "floor", gun: "gun", race2: "race", rush: "rush", shout: "shout", slide: "slide", splash: "splash", tank: "tank", tug: "tug" }, warmed = new Set(), had = new Set();
const han = s => s.replace(/^\s*\/\/.*$|\s\/\/ .*$|\/\*.*?\*\//gm, "").match(/[\u4e00-\u9fff]/g) || [];
const glyphs = async s => { await window.fontCss; const t = [...new Set(s)].filter(c => !had.has(c)).join(""); if (!t) return; for (const c of t) had.add(c); for (const f of [`40px ${SIGN}`, `900 13px ${BODY}`]) document.fonts.load(f, t).catch(() => {}); };
export const warm = async (k, names = "") => {
  if (!KIND[k] && VIEWS[k]) { try { await load(k); } catch { return; } }
  if (!KIND[k] || !document.fonts?.load) return; glyphs(names + "你是藍隊紅準備拉開始喝口手指拖曳調整方向點一下感應拿穩機0123456789" + (k === "race2" ? "道具可樂滷蛋油漬護罩蚵仔煎" : "")); if (warmed.has(k)) return; warmed.add(k);
  const more = VIEWS[k] ? await fetch(new URL(`./${VIEWS[k]}view.js`, import.meta.url)).then(r => r.text()).catch(() => "") : ""; glyphs(han(KIND[k].toString() + (k === "seat" ? tag.toString() : "") + GAMES[k].n + more));
};
