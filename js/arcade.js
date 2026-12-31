// 比手腳的 2D 動作遊戲。每款遊戲是一個函式，回傳 step(每一格) 和收尾。
import { Risk, Finish, portraits, ownMoment, remember, watchHits, tieWord } from "./seen.js";
import { html, useEffect, useRef, useState } from "../vendor/preact.js";
import { headName, dimName, TEAM_TEXT, stickOffset, fitName, drawName, nameWidth, canvasLoop, clearSprites, arrows, edgeMarks, tagLayout, Feedback, FX, TAU, clamp, lerp, rng, HUES, sprite, put, shade, rr, ell, lg, rg, txt, bottleS, capS, label, SIGN, BODY } from "./fx.js";
import { clearGlyphs, watch, stale } from "./type.js";
import { clearBackdrops, sky, kitchen, kitchenTop, shopWall, shopBar } from "./backdrop.js";
import { pepper, podWidth, podRadius, rimRadius, onPlate, seatSeed, bugs, food, plateWidth, tower, basket, dropBasket, lean } from "../shared/mini.js";
import { runnerState, advanceRun, tapRun, runPos, runTie, runMarks, tieBy, GAMES, sideOf, countSeconds } from "../shared/games.js";
import * as A from "../shared/arena.js";
import * as N from "../shared/snake.js";
import * as U from "../shared/sumo.js";
import * as TG from "../shared/tag.js";
import * as ST from "../shared/seat.js";
import { bladePoint, Worm, STICK, stickAngle, Playout, Walker, Ring, between, Shots, Crowd } from "./sync.js";
import { sfx, buzz, music, heat, countdown, isMuted, hasMusic } from "./audio.js";
import { tray, order } from "./mini.js";
import { teamName } from "../shared/engine.js";

export { run, roach, stack, catchG, brawl, snake };

const INK = "#2a1610", out = (x, w = 3, c = INK) => { x.strokeStyle = c; x.lineWidth = w; x.lineJoin = x.lineCap = "round"; x.stroke(); };

const keys = matchMedia("(hover:hover) and (pointer:fine)").matches;
const TIP = {stack:"上下對齊就點一下",roach:"拍小強，別拍貓",bang:"圓牌進圈，點同色碗"};
if (keys) TIP.bang = "按 A、S、D 敲三個碗";
TIP.race2 = keys ? "左右轉向，Q 氮氣" : "順彎滑，冒煙就放手";
TIP.splash = keys ? "按 WASD 走，空白鍵放水球" : "黃字是你，左手推著走，右手放水球";


const Tip = ({ k, c }) => TIP[k] ? html`<div class=${"tp1" + (["splash", "race2", "bang", "dodge", "tank"].includes(k) ? " up k-" + k : k === "catch" ? " low" : "")}>${TIP[k]}${k === "bang" && !isMuted() && html`<small>${from(c)}</small>`}</div>` : null;
// 歌只從一支播，要讓整桌知道是哪一支
const from = c => { const mine = c.sess.mode !== "room" || c.boss; return mine ? isMuted() || !hasMusic() ? "你把音樂關了，從選單打開才有歌" : "歌從這裡放，音量開大，別開靜音" : `歌從${c.raw(c.S.host)}的手機放，跟著拍子敲`; };
// 正在看別人打：中途加入、或單挑時沒上場
const outside = c => { const g = c.g, L = g.order || g.ids || (g.A && [...g.A, ...g.B]); return !!L && !L.includes(c.me); };
const watching = c => c.sess.screen ? null : c.S.only ? `觀戰中：${c.S.only.map(c.raw).join(" 對 ")}` : "這局先觀戰，下一局換你";
// 全螢幕對戰一律橫著玩，手機直著拿就把畫面轉過去
export const SIDE = new Set(["slide", "brawl", "gun", "tank", "dodge", "splash", "floor", "tag", "seat", "snake", "sumo", "tug", "race2", "run", "rush"]), PORT = matchMedia("(orientation:portrait) and (pointer:coarse) and (max-width: 600px)");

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
const here = (c, i) => c.P(i)?.on && !c.P(i).off;
export function Follow({ c, pos, api }) {
  const g = c.g, [, up] = useState(0), fmt = GAMES[c.S.game].fmt || (n => n + " " + (GAMES[c.S.game].unit || "分")); useEffect(() => { const h = setInterval(() => up(n => n + 1), 250); return () => clearInterval(h); }, []);
  const [selected,select]=useState(null);
  const live = g.ids.filter(i => i!==c.me && here(c,i) && !(i in g.v));
  const focus = live.includes(selected)?selected:live.reduce((a,i) => !a || (pos[i]?.d[0] ?? -1) > (pos[a]?.d[0] ?? -1) ? i : a, null);
  const d = pos[focus]?.d;
  useEffect(()=>{
    if(c.sess.mode!=="solo") return;
    const h=setInterval(()=>c.sess.ghosts(),200);
    return ()=>clearInterval(h);
  },[c.sess]);
  if (!live.length) return null;
  if (c.S.game==="tray") {
    if(c.sess.screen && !c.sess.fan) return null;
    api.current.focus=focus;
    const cups=d?.length===6?Math.floor(d[0]/10000)+" 杯　":"";
    return html`<div class="watchGame trayWatch">
      ${live.length>2 && html`<div class=${"watchLead"+(g.A?" team "+(g.A.includes(focus)?"blue":"red"):"")} data-focus=${focus}>${cups}${c.raw(focus)}</div>`}
      ${live.length>2 && html`<div class="poolScores">${live.map(i=>html`<button key=${i} class=${g.A?g.A.includes(i)?"blue":"red":""} aria-pressed=${i===focus} onClick=${()=>select(i)}><span>${c.raw(i)}</span>${pos[i]?.d?.length===6 ? Math.floor(pos[i].d[0]/10000)+"杯":""}</button>`)}</div>`}
    </div>`;
  }
  return html`<div class="watchGame miniFollow">
    <div class="watchSeat">
      <p>你　${fmt(g.v[c.me])}</p><strong>${ownMoment(c)}</strong>
      ${focus && html`<div class="watchLead" data-focus=${focus}>
        <img src=${c.pic(c.P(focus).av)} alt=""/>
        <span><small>跟看</small> ${c.raw(focus)}<b>${d ? fmt(d[0])+(c.S.game==="rush" && Number.isInteger(d[3])?" · 第 "+(d[3]+1)+" 關":"") : "還在玩"}</b></span>
      </div>`}
    </div>
    <div class="poolScores">${live.map(i => html`<button key=${i} aria-pressed=${focus===i} onClick=${()=>select(i)}><img src=${c.pic(c.P(i).av)} alt=""/><span>${c.raw(i)} <b>${pos[i] ? fmt(pos[i].d[0]) : "還在玩"}</b></span></button>`)}</div>
  </div>`;
}
// 保留決勝畫面，沿用裁判送來的名次與分隊成績。
function FieldResult({c}) {
  const g=c.final, tug=c.S.game==="tug";
  const scores=tug?g.avg:g.sc, last=g.bottom || g.lose || [];
  if (g.cancelled || g.forfeit || g.idleLoss || g.noPlay) return html`<${Finish} c=${c}/>`;
  if (scores?.length) {
    const title=g.winner==null?"同分":teamName(c.S,g.winner)+"勝";
    const diff=Math.max(...scores)-Math.min(...scores);
    return html`<div class="fieldResult" role="status"><strong>${title}</strong>
      ${g.edge && html`<b>${tieWord(g.edge.by)}</b>`}
      ${!tug && html`<span>${scores.map((n,i)=>teamName(c.S,i)+" "+n).join("　")}</span>`}
      ${diff>0 && html`<b>${tug?"平均差 ":"差 "}${+diff.toFixed(2)} ${tug?"分力":"公尺"}</b>`}</div>`;
  }
  if (!g.top?.length) return html`<${Finish} c=${c}/>`;
  const [first,n]=g.top[0], falls=g.falls||{};
  const tie=g.top.filter(([id,v])=>v===n && !tieBy("run",g,id,first)).length>1;
  const [end,before]=g.top.slice(-2).reverse(), by=!g.scoreTie && before && before[1]===end[1] && tieBy("run",g,end[0],before[0]);
  const row=(name,id,v)=>html`<span><b>${name}</b> ${c.raw(id)}　${v} 公尺 · 摔 ${falls[id]||0} 次</span>`;
  return html`<div class="fieldResult distanceResult" role="status">
    ${g.scoreTie?"全桌同分":row(tie?"並列第一":"第一",first,n)}
    ${last.length>0 && row(last.length>1?"並列最低":"最低",last[0],g.top.find(a=>a[0]===last[0])?.[1])}
    ${by && html`<b>${tieWord(by)}</b>`}
  </div>`;
}
function Board({ c, kind }) {
  const timed = ["gun","sumo","floor","tag","seat"].includes(kind);
  const port = usePort(PORT);
  const team = c.S.cup?.pt.length === 3 ? c.g.tms?.[c.me] :
    c.g.A?.includes(c.me) ? 0 : c.g.B?.includes(c.me) ? 1 : undefined;
  const turn = c.g.ph === "aim" || c.g.ph === "roll";
  const cv = useRef(), api = useRef({}), [n, setN] = useState(null), [ready, setR] = useState(turn || !c.local || !!c.g.rows && c.g.ph!=="handoff"), cnt = c.g.ph === "count", [tip, setTip] = useState(true); useEffect(() => { if (cnt || !ready) return; const t = setTimeout(() => setTip(false), kind === "brawl" ? 450 : 2600); return () => clearTimeout(t); }, [cnt, ready]); Object.assign(api.current, { c, ready }); const see = outside(c), rot = port && SIDE.has(kind) && !see && !c.sess.screen; api.current.rot = rot; useEffect(() => { if (!rot) return; const root = document.documentElement, size = () => root.style.setProperty("--arc-h", innerHeight + "px"); root.classList.add("rotd"); size(); addEventListener("resize", size); return () => { removeEventListener("resize", size); root.style.removeProperty("--arc-h"); root.classList.remove("rotd"); }; }, [rot]); const showTip = kind === "brawl" || kind === "slide" ? false : GAMES[kind].score ? cnt && !!TIP[kind] : SIDE.has(kind) || kind === "sumo" || kind === "snake" || ["splash", "race2", "floor", "tank", "dodge", "tug", "shout"].includes(kind) ? cnt : tip;
  useEffect(() => {
    const el = cv.current, x = el.getContext("2d"), fx = new FX(() => { sfx("brush"); buzz(8); }), a = api.current; let W = 1, H = 1, D = 1, B = 1, cap = 2, slow = 0, last = performance.now(), dead = false;
    // 大螢幕沒有人在上面操作，畫布用小一點的座標再整張放大，計分板和名字遠看才清楚
    let cw = 0, ch = 0; const low = c.sess.screen ? .75 : 1.25, fit = () => { if (a.c.over && cw) return; cw = el.clientWidth; ch = el.clientHeight; const S = c.sess.screen ? clamp(Math.min(cw / 1180, ch / 664), 1, 4) : 1; B = Math.min(devicePixelRatio || 1, 2, cap); D = B * S; W = cw / S; H = ch / S; if (el.width!==Math.floor(cw*B)) el.width=cw*B; if (el.height!==Math.floor(ch*B)) el.height=ch*B; }; fit(); const ro = window.ResizeObserver && new ResizeObserver(() => (el.clientWidth !== cw || el.clientHeight !== ch) && fit()); ro?.observe(el); addEventListener("resize", fit);
    const feel = new Feedback(see ? () => {} : buzz, fx.calm, sec => {
      if (a.dj && kind !== "bang") countdown(sec);
      if ((!see || kind==="run" && a.dj) && sec > 0 && sec <= 3 && !["bang", "seat", "sumo", "shout", "tug"].includes(kind)) sfx("count");
    });
    // 倒數的畫格只開走位，觸控出手仍看實際階段。
    let touched = false;
    const mini = GAMES[kind].score && kind!=="run";
    const acts = {}, env = { el, fx, feel, risk:score=>a.risk?.(score), tv: c.sess.screen && !c.sess.fan, tip: TIP[kind], get focus() { return a.focus; }, get W() { return W; }, get H() { return H; }, get c() { return a.c; }, get g() { return a.c.g; }, sess: c.sess, me: c.me, see, dj: () => !!a.dj, who(id, k) { const q = k + id; let A = acts[q]; const av = (a.c.P(id) || a.c.g.cpu?.[id])?.av, sig = av?.join(); if (!A || A.sig !== sig) { const d = a.c.actor?.(id, k); if (!d) return null; A = acts[q] = { sig, d }; } return A.d; }, on: (t, f) => { if (!see) el.addEventListener(t, v => {
      if (kind!=="dodge" && !touched && t === "pointerdown" && ["count","play"].includes(a.c.g.ph) && c.S.mode === "room") {
        touched = true;
      }
      const event = a.rot ? spin(v, el) : v;
      if (t === "pointerdown" && kind !== "slide") { if(kind!=="order") press(event); if(kind==="rush" && env.live()) env.moved=true; }
      f(event);
    }, { passive: false }); }, live: () => a.c.over ? false : turn ? a.c.g.ph === "aim" && !a.c.g.sent && a.c.me === a.c.g.t : a.c.g.ph === "play" && (GAMES[kind].live ? a.ready : a.go), tune: n => { if (a.dj) music(n); }, seed: mini?seatSeed(c.g,c.me,c.local):c.g.seed || 1,
      elapsed:()=>Math.max(0,Math.min(env.limit(),(c.sess.now()-(c.local?(a.startAt??c.sess.now()):a.c.g.since))/1000)),
      limit:()=>!c.local && a.c.g.stop?(a.c.g.stop-a.c.g.since)/1000:(GAMES[kind].limit-500)/1000,
      finish(v) {
        if(a.sent) return;
        a.sent=1;
        if(a.G?.recap) env.moment(a.G.recap());
        if(mini) {
          const n=Array.isArray(v)?v[0]:v;
          v=!env.moved?[n,c.g.seed,"idle",0]:Array.isArray(v)?v:[n,c.g.seed,"played",0];
        } else if(!touched && c.S.mode==="room") v=[v,c.g.seed,"idle",0];
        setTimeout(()=>!dead && a.c.act("score",v),c.local?450:0);
      }, pos: a.pos = {} };
    if(kind==="gun") env.gunStatus=(gap,notice)=>{
      if(a.gap && a.gap.textContent!==gap) a.gap.textContent=gap;
      if(a.notice && a.notice.textContent!==notice) a.notice.textContent=notice;
    };
    if(mini) {
      env.sess=Object.create(c.sess);
      env.sess.send=m=>c.sess.send({...m,moved:!!env.moved});
    }
    if (["floor","tag","seat"].includes(kind) || kind === "gun" || kind === "stack" || kind === "bang" || kind === "run" || kind === "race2" || kind === "sumo" || kind === "tug") env.face = portraits(c);
    // 只在倒數記下畫面上的本人，等場景畫完再圈起來。
    let spot;
    env.locate = (X,Y,r = 36) => {
      if (see || kind === "race2" || env.g.ph !== "count") return;
      const m = x.getTransform();
      spot = [(m.a*X+m.c*Y+m.e)/D, (m.b*X+m.d*Y+m.f)/D, r];
    };
    const ring = el.nextElementSibling;
    let fade, fell = false;
    const press = v => {
      if (!env.live()) return;
      if (kind!=="dodge" && kind!=="snake") {
        const b = el.getBoundingClientRect();
        ring.style.left = v.clientX - b.left + "px";
        ring.style.top = v.clientY - b.top + "px";
        ring.classList.add("on");
        clearTimeout(fade);
        fade = setTimeout(() => ring.classList.remove("on"), 95);
      }
      if (!feel.used) {
        feel.used = true; feel.hint = fx.calm ? 0 : .25;
        el.setAttribute("data-played", "");
      }
    };
    const offs = [c.sess.on("pos", m => {
      if(kind==="tray" && m.d.length===3 && m.d[2] && env.pos[m.p]?.d.length===6) return;
      env.pos[m.p] = { d: m.d, at: performance.now() };
    })]; env.moment = text => { if (!see) remember(a.c, text); };
    if (!see && ["tank","gun","brawl","floor","snake","splash","tag"].includes(kind))
      offs.push(c.sess.on("w", m => watchHits(a.c, m)));
    // 躲避球用場次辨認預測器。倒數接手保留同一場，送出時仍帶伺服器局號。
    if (kind === "dodge") {
      let wire, stage, before;
      env.sess = Object.create(c.sess);
      env.sess.live = m => c.sess.live(m.r === stage ? { ...m, r:wire } : m);
      env.sess.on = (type, fn) => type !== "w" ? c.sess.on(type,fn) : c.sess.on(type,m => {
        if (m.k !== kind) return;
        if (before && (before.length !== m.b.length || before.some((q,i)=>q[0] !== m.b[i][0]))) stage = Symbol();
        else if (stage === undefined || !before && wire !== m.r) stage = m.r;
        before = m.pre ? m.b : null;
        wire = m.r;
        fn(wire === stage ? m : { ...m, r:stage });
      });
    }
    if(GAMES[kind].live) offs.push(c.sess.on("w",m=>{
      if(m.k!==kind || m.pre) return;
      if(m.standing) a.standing=m.standing;
      if(kind==="tug" && m.avg) a.standing=m.avg;
    }));
    const G = a.G = KIND[kind](env); offs.push(...(G.off || []));
    const loop = (t, first) => {
      // 命中只停特效，輸入和移動仍逐格跑。
      if (a.frozen || kind==="dodge" && env.finished) return false;
      // 停表後只放慢餘下的動作，不再接受輸入。
      if(a.c.over && !a.brake) a.brake=t;
      const coast=a.c.over && kind!=="run" && kind!=="tug" && !fx.calm ? Math.max(0,1-(t-a.brake)/460) : 0;
      a.frozen=!!a.c.over && !coast && kind!=="tug";
      if (first) last = t; let dt = Math.min(.05, (t - last) / 1000); env.raw = Math.min(.25, (t - last) / 1000); last = t; if (!(W > 0 && H > 0) || !Number.isFinite(dt) || dt < 0) return; if (env.raw < .2) { slow += (env.raw * 1000 - slow) * (1 - .98 ** (60 * env.raw)); if (slow > 25 && B > low) { cap = Math.max(low, B - .35); slow = 14; fit(); } } const elapsed=dt; if (fx.stop > 0) { const pause = Math.min(dt, fx.stop); fx.stop -= pause; dt -= pause * .92; } if(a.c.over && kind!=="tug" && kind!=="gun") { dt*=coast*.35; env.raw=dt; } fx.step(dt); x.setTransform(D, 0, 0, D, 0, 0); feel.step(env.raw);
      G.step(x,!a.c.over && (timed || kind==="brawl") ? elapsed : dt,W,H);
      if (kind==="tug" && a.c.over) a.frozen=!!env.landed;
      if (kind==="gun" && a.c.over) a.frozen=t-a.brake>650;
      if (kind==="tray" && env.finishMotion) a.frozen=false;
      if (env.freeze) { fx.stop=Math.max(fx.stop || 0,env.freeze/1000); env.freeze=0; }
      if (spot && !timed) {
        const [X,Y,r] = spot;
        spot = null;
        // 倒數牌讓開自己，開打前先認得出人。
        if (kind==="brawl" && !see) {
          const near=Math.abs(X-W/2)<r+62 && Math.abs(Y-H/2)<r+48;
          el.toggleAttribute("data-above",near && Y>=H*.42);
          el.toggleAttribute("data-below",near && Y<H*.42);
        }
        x.save();
        x.beginPath(); x.rect(0,0,W,H); x.moveTo(X+r,Y); x.arc(X,Y,r,0,TAU);
        x.fillStyle = "rgba(29,10,3,.3)"; x.fill("evenodd");
        ell(x,X,Y,r,r); out(x,5,"#5c270b"); out(x,3,"#ffcf33");
        x.restore();
      }
      if (kind==="brawl" && see && a.c.g.ph==="count") {
        const seconds=countSeconds(kind,a.c.g,c.sess.now());
        x.save(); x.fillStyle="#731913"; rr(x,W/2-35,H/2-17,70,34,10); x.fill();
        x.font="900 24px system-ui"; x.fillStyle="#ffed9b"; x.textAlign="center"; x.textBaseline="middle";
        x.fillText(seconds?String(seconds):"開打",W/2,H/2);
        x.restore();
      }
      if (!a.c.over && !a.sent && !env.finished) {
        if (!!feel.fell !== fell) {
          fell = !!feel.fell;
          el.toggleAttribute("data-down", fell);
        }
        if (kind!=="snake" && kind!=="seat" && kind!=="tug" && kind!=="slide") feel.draw(x,W,H);
      }
      if (env.plate) { env.plate(); env.plate=null; }
      // 飆車掉格時先畫眼前的車手，其他角度等順了再預畫。
      if (kind !== "race2" || env.raw < .025) for (const k in acts) if (acts[k].d.warm()) break;
    }; const animation = canvasLoop(el, loop, true); // 計時與交分數都在這裡，開選單也不能停
    return () => { dead = true; clearTimeout(fade); animation.stop(); removeEventListener("resize", fit); ro?.disconnect(); offs.forEach(f => f?.()); G.end?.(); env.face?.clear(); el.width = 0; };
  }, [GAMES[kind].live && see]);
  // 配樂只從一支手機出來，不然整桌會亂成一團
  useEffect(() => { if (api.current.dj = c.sess.mode !== "room" || (c.sess.fan ? false : c.sess.tv && kind !== "bang" ? !!c.sess.screen : c.boss)) music(kind === "bang" || kind === "tug" ? null : ["run", "roach", "catch", "stack", "tray", "order"].includes(kind) ? "party" : "fight"); return () => music(null); }, [c.boss, c.sess.tv > 0]);
  useEffect(() => { if (!cnt) { api.current.go = ready; if (!turn && ready && !c.local) sfx("go"); setN(null); return; } let p = null; const f = () => { const v = countSeconds(kind,c.g,c.sess.now()), k = v < 1 ? kind==="race2"?"出發":(kind==="brawl" || kind==="snake" || kind==="run" || kind==="splash" ? "開打" : null) : v; if (k !== p) { p = k; setN(k); if (typeof k==="number") sfx("count"); } }, h = setInterval(f, 60); f(); return () => clearInterval(h); }, [kind,c.g.r,c.g.ph,c.g.countEnd,ready]);
  const ranked=kind==="seat" || kind!=="slide" && !see && !c.local && !c.sess.screen;
  const rail=ranked && cnt && kind!=="snake" && SIDE.has(kind) && !timed && kind!=="tank" && kind!=="dodge";
  return html`<div class=${"arc"+(rail?" countRail":"")+(ranked?" ranked":"")+(kind==="run" && team!=null?" teamRun":"") + (c.over ? " ended" : "") + (rot ? " rot" : "") + (SIDE.has(kind) || kind === "sumo" || kind === "snake" ? " wideGame" + (cnt && !timed && !see && !["race2", "brawl", "tank", "dodge", "splash", "snake"].includes(kind) && SIDE.has(kind) ? " teaching" : "") : "")}>
    ${ranked && (!c.over || kind==="gun") && !c.S.waitBack && !c.S.resumeAt && html`<${Risk} c=${c} api=${api}/>`}
    ${c.over && kind!=="gun" && html`<${kind==="tug" || kind==="run"?FieldResult:Finish} c=${c}/>`}${rot && cnt && kind!=="snake" && !timed && !ranked && html`<div class="trn"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="9" width="18" height="10.500" rx="2.200"/><path d="M8 5.500a7 7 0 0 1 7.500-1.200M15.800 1.800v2.700h-2.700"/></svg>橫拿</div>`}<canvas key=${GAMES[kind].live && see} ref=${cv}/><i class="press-ring" aria-hidden="true"/>${!c.over && !c.local && (kind==="tray" && (see || c.me in c.g.v)) && html`<${Follow} api=${api} c=${c} pos=${api.current.pos || {}}/>`}${turn ? null : see ? !["tug","shout","stack","bang","tray"].includes(kind) && !c.sess.screen && html`<div class="tp1">${watching(c)}</div>` : showTip && !["race2", "brawl", "tank", "dodge", "splash", "snake"].includes(kind) && html`<${Tip} k=${kind} c=${c}/>`}${rail ? html`<div class="startNumber">${n || countSeconds(kind,c.g,c.sess.now()) || (kind==="tug"?"準備":kind==="race2"?"出發":"開打")}</div>` : n && !timed && kind!=="snake" && kind!=="order" && kind!=="brawl" && kind!=="dodge" && (kind !== "tank" || see) && html`<div class=${"ct" + (["gun", "tag", "seat", "rush"].includes(kind) ? " dn" : kind === "bang" ? " hi" : "")}><span key=${n}>${n}</span></div>`}${!ranked && (cnt || showTip) && kind!=="rush" && kind!=="catch" && kind!=="tray" && kind!=="run" && kind!=="dodge" && (!SIDE.has(kind) || kind === "race2" || see) && team !== undefined && html`<div class=${"myt t" + team + (c.local && c.S.cup ? " cupTurn" : "") + (kind === "gun" ? " gn" : "")}>${c.local && c.S.cup ? "" : (c.local ? c.raw(c.me) : "你") + "是"}${teamName(c.S, team)}</div>`}${!ready && html`<div class=${kind==="tug"?"tugServe":c.S.cup ? "cupHand" : ""} style="position:absolute;inset:0;display:grid;place-items:center;background:rgba(22,8,4,.6);z-index:21"><div class="c" style="width:min(300px,80%)"><p style="font:400 46px/1.1 var(--sign);margin-bottom:18px">${kind==="tug"?c.raw(c.me):c.nm(c.me)} 上場</p>${kind==="tug" && c.g.rows?.length>0 && html`<p>上一棒　${c.raw(c.g.rows[c.g.rows.length-1][0])}　${c.g.rows[c.g.rows.length-1][1]} 分力</p>`}<button class="b" onClick=${() => { api.current.startAt=c.sess.now(); if (kind === "run") api.current.G.start(); if (c.g.ph==="handoff") c.act("serve"); setR(true); sfx("go"); }}>開始</button></div></div>`}</div>`;
}
// 其他人的即時分數
function board(x, e, key, unit, W, top = 74, mid) { const L = e.c.S.players.filter(p => p.on && p.id !== e.me && e.pos[p.id]).map(p => [p.name, e.pos[p.id].d[key], e.pos[p.id].d[2], e.g.A ? e.g.B.includes(p.id) ? "#ffb3a3" : "#a9d3ff" : "#fff3dc"]).sort((a, b) => b[1] - a[1]).slice(0, 5); L.forEach(([n, v, d, col], i) => { const font = e.tv ? 24 : 14, y = top + i * (font + 11); x.globalAlpha = d ? .55 : 1; x.font = `700 ${font}px ${BODY}`; const w = x.measureText(n + " " + v).width + 22; x.fillStyle = "rgba(22,8,4,.62)"; const X = mid ? W / 2 - w / 2 : 10; rr(x, X, y - font/2 - 4, w, font + 8, 7); x.fill(); txt(x, `${n} ${v}`, X + 11, y + 1, font, col, { a: "left", w: 700, f: BODY }); }); x.globalAlpha = 1; }
export const head = (x, W, big, small, pop = 0) => { txt(x, big, W / 2, 46, 60 * (1 + pop * .22), "#ffcf33", { o: INK, lw: 11 }); if (small) txt(x, small, W / 2, 88, 17, "#fff3dc", { w: 900, f: BODY, o: "rgba(42,22,16,.85)", lw: 5 }); };
export const over = (x, e, W, H, t) => { x.fillStyle = `rgba(22,8,4,${Math.min(.55, t * .8)})`; x.fillRect(0, 0, W, H); const k = Math.min(1, t * 4); txt(x, e.lab, W / 2, H * .42, Math.min(65, W / 6) * (1.15 - .15 * k), "#ffcf33", { o: INK, lw: 14 }); if(e.see) board(x, e, 0, "", W, Math.min(H * .42 + 74, H - 124), 1); };

// ═════ 角色 ═════ 俯視偏斜角，朝右畫
const hands = {
  shrimp(x,w) { for (const s of [-1, 1]) { x.save(); x.translate(13, s * 17); x.rotate(s * (.25 + w * .1)); rr(x, -4, -4, 17, 8, 4); x.fillStyle = "#e4502e"; x.fill(); out(x, 2.2, "#6e170a"); x.beginPath(); x.moveTo(11, -7); x.quadraticCurveTo(29, -13, 32, -2); x.lineTo(23, -1); x.lineTo(33, 3); x.quadraticCurveTo(27, 12, 11, 7); x.closePath(); x.fillStyle = lg(x, 0, -10, 0, 10, "#ff9b78", "#dd4726"); x.fill(); out(x, 2.4, "#6e170a"); x.restore(); } },
  wok(x,w,t) { x.save(); x.translate(15, 21); x.rotate(-.1 + Math.sin(t * 5) * .04); rr(x, 0, -2.6, 27, 5.2, 2.6); x.fillStyle = "#9b5f2e"; x.fill(); out(x, 2); x.beginPath(); x.moveTo(25, -9); x.lineTo(45, -11); x.quadraticCurveTo(48, 0, 45, 11); x.lineTo(25, 9); x.closePath(); x.fillStyle = lg(x, 25, -10, 45, 10, "#f7f9fa", "#9ea6ad"); x.fill(); out(x, 2.4); ell(x, 4, 0, 6.4, 6); x.fillStyle = "#f2c193"; x.fill(); out(x, 2); x.restore(); ell(x, 13, -20, 6.4, 6); x.fillStyle = "#f2c193"; x.fill(); out(x, 2); },
  bottle(x,w) { for (const s of [-1, 1]) { x.save(); x.translate(9, s * 21); x.rotate(-w * .04 * s); rr(x, -7, -4, 18, 8, 4); x.fillStyle = "#1c7a48"; x.fill(); out(x, 2, "#0a3a20"); ell(x, 12, 0, 5.6, 5.6); x.fillStyle = "#fff"; x.fill(); out(x, 2); x.restore(); } },
  chop(x,w) { for (const s of [-1, 1]) { x.save(); x.translate(12, s * 19); ell(x, 0, 0, 6, 5.6); x.fillStyle = "#f2c193"; x.fill(); out(x, 2); rr(x, -3, -2, 27, 3.6, 1.8); x.fillStyle = "#e0a864"; x.fill(); out(x, 1.7); x.restore(); } },
};
const F = {
  shrimp(x, t, m, bodyOnly) { const w = Math.sin(t * 16) * m; x.save(); for (let i = 5; i >= 1; i--) { const X = -8 - i * 7.2, Y = Math.sin(t * 12 - i * .8) * 3.4 * (.3 + m); ell(x, X, Y, 9 - i * .75, 15 - i * 1.7); x.fillStyle = lg(x, X, Y - 15, X, Y + 13, i % 2 ? "#ff8a66" : "#f2603c", i % 2 ? "#e4502e" : "#c93a1c"); x.fill(); out(x, 2.4, "#6e170a"); } const ty = Math.sin(t * 12 - 5) * 5 * (.3 + m); for (const s of [-1, 0, 1]) { x.save(); x.translate(-47, ty); x.rotate(s * .55); ell(x, -9, 0, 11, 4.6); x.fillStyle = "#f2603c"; x.fill(); out(x, 2.2, "#6e170a"); x.restore(); } if (!bodyOnly) hands.shrimp(x,w); x.beginPath(); x.moveTo(-13, -17); x.quadraticCurveTo(14, -23, 30, -3); x.quadraticCurveTo(34, 0, 30, 3); x.quadraticCurveTo(14, 23, -13, 17); x.quadraticCurveTo(-20, 0, -13, -17); x.fillStyle = rg(x, 2, -8, 2, 30, "#ffab88", "#ee5a35", "#cf3e1e"); x.fill(); out(x, 2.8, "#6e170a"); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(24, s * 5); x.quadraticCurveTo(38, s * (17 + w * 2), 20 - w * 2, s * 31); out(x, 2, "#a52a12"); ell(x, 14, s * 11, 6.6, 6.6); x.fillStyle = "#fff"; x.fill(); out(x, 2, "#6e170a"); ell(x, 16, s * 11, 3.3, 3.3); x.fillStyle = "#1a0c08"; x.fill(); ell(x, 17.200, s * 11 - 1.4, 1.2, 1.2); x.fillStyle = "#fff"; x.fill(); } x.restore(); },
  wok(x, t, m, bodyOnly) { const w = Math.sin(t * 14) * 5 * m; for (const s of [-1, 1]) { ell(x, -2 + w * s, s * 13, 9, 6.4); x.fillStyle = "#3b2a22"; x.fill(); out(x, 2); } ell(x, -3, 0, 19, 23); x.fillStyle = lg(x, 0, -22, 0, 22, "#ffffff", "#d9d2c4"); x.fill(); out(x, 2.8); x.beginPath(); x.moveTo(12, -11); x.lineTo(15, 0); x.lineTo(12, 11); x.lineTo(4, 7); x.lineTo(4, -7); x.closePath(); x.fillStyle = "#d5261c"; x.fill(); out(x, 2); if (!bodyOnly) hands.wok(x,w,t); ell(x, 3, 0, 16, 16.500); x.fillStyle = rg(x, 8, -5, 2, 20, "#ffdcb4", "#eeb584"); x.fill(); out(x, 2.6); for (const s of [-1, 1]) { ell(x, 11.500, s * 5.6, 2.3, 3); x.fillStyle = INK; x.fill(); x.beginPath(); x.moveTo(15.500, s * 3); x.quadraticCurveTo(19, s * 5, 16, s * 10.500); out(x, 3.2); } x.save(); x.translate(-8, 0); for (const [a, b, r] of [[-7, -9, 9.500], [-7, 9, 9.500], [-13, 0, 10.500], [-1, -7, 8], [-1, 7, 8], [-5, 0, 11]]) { ell(x, a, b, r, r); x.fillStyle = "#fffdf8"; x.fill(); out(x, 2.3); } for (const [a, b, r] of [[-7, -8, 8], [-7, 8, 8], [-12, 0, 9], [-3, 0, 11]]) { ell(x, a, b, r, r); x.fillStyle = rg(x, a + 2, b - 3, 1, r, "#ffffff", "#ece6da"); x.fill(); } x.restore(); },
  bottle(x, t, m, bodyOnly) { const w = Math.sin(t * 15) * 5 * m; for (const s of [-1, 1]) { ell(x, -4 + w * s, s * 12, 8.500, 6); x.fillStyle = "#e9e3d3"; x.fill(); out(x, 2); } if (!bodyOnly) hands.bottle(x,w);  ell(x, -1, 0, 22, 22); x.fillStyle = rg(x, 5, -8, 2, 27, "#5fd08c", "#1f8a50", "#0f5a32"); x.fill(); out(x, 2.8, "#0a3a20"); x.beginPath(); x.arc(-1, 0, 16.500, 3.5, 4.8); out(x, 3.6, "rgba(255,255,255,.55)"); ell(x, -7, 0, 11, 11); x.fillStyle = rg(x, -5, -3, 1, 12, "#3bb070", "#156a3c"); x.fill(); out(x, 2.2, "#0a3a20"); x.save(); x.translate(-7, 0); x.scale(.56, .56); put(x, capS(), 0, 0); x.restore(); for (const s of [-1, 1]) { ell(x, 11, s * 7.5, 4.8, 5.4); x.fillStyle = "#fff"; x.fill(); out(x, 1.8, "#0a3a20"); ell(x, 12.800, s * 7.5, 2.4, 2.8); x.fillStyle = "#10130f"; x.fill(); } x.beginPath(); x.arc(14, 0, 4, -1.1, 1.1); out(x, 2, "#0a3a20"); for (const s of [-1, 1]) { ell(x, 9, s * 14, 3, 2.2); x.fillStyle = "rgba(255,130,110,.8)"; x.fill(); } },
  chop(x, t, m, bodyOnly) { const w = Math.sin(t * 15) * 5 * m; x.save(); x.rotate(.0); for (const s of [-1, 1]) { x.save(); x.translate(-13, s * 2); x.rotate(Math.PI + s * .42); rr(x, -4, -2.4, 40, 4.8, 2); x.fillStyle = lg(x, 0, 0, 36, 0, "#d79a58", "#d79a58", "#c4201a"); x.fill(); out(x, 2); x.restore(); ell(x, -2 + w * s, s * 13, 8.500, 6); x.fillStyle = "#2f4f86"; x.fill(); out(x, 2); } x.restore(); if (!bodyOnly) hands.chop(x,w); ell(x, -1, 0, 21, 21.500); x.fillStyle = rg(x, 5, -7, 2, 27, "#fbfcff", "#dfe5ee", "#a9b6ca"); x.fill(); out(x, 2.8); x.beginPath(); x.arc(-1, 0, 18.200, 0, TAU); out(x, 2.4, "#2a5ba8"); ell(x, -4, 0, 14, 14.500); x.fillStyle = rg(x, -2, -4, 1, 16, "#ffffff", "#f1e9d8"); x.fill(); out(x, 1.6, "#c9b896"); const r = rng(6); for (let i = 0; i < 22; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 11.500; ell(x, -4 + Math.cos(a) * q, Math.sin(a) * q, 2.4, 1.2, r() * 3); x.fillStyle = r() < .5 ? "#fff" : "#e8dcc2"; x.fill(); } ell(x, -7, -2, 3, 3); x.fillStyle = "#e0321f"; x.fill(); x.beginPath(); x.arc(-1, 0, 19.500, -1.05, 1.05); out(x, 6.4, "#d5261c"); ell(x, 18, 0, 3.6, 3.6); x.fillStyle = "#ffcf33"; x.fill(); out(x, 1.5); for (const s of [-1, 1]) { ell(x, 13.500, s * 8, 2.7, 3.5); x.fillStyle = INK; x.fill(); ell(x, 14.300, s * 8 - 1, 1, 1); x.fillStyle = "#fff"; x.fill(); } },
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
export const mug = (x,X,Y) => put(x,sprite("brawlMug",24,24,g=>{
  ell(g,0,0,11,11); g.fillStyle="#ac2215"; g.fill();
  g.scale(.79,.79); g.strokeStyle="#fff3dc"; g.lineWidth=2;
  rr(g,1,-4,8,10,3); g.stroke();
  rr(g,-8,-7,13,16,3); g.fillStyle="#ffb521"; g.fill(); g.stroke();
  g.fillStyle="#fff3dc"; rr(g,-9,-9,15,5,2); g.fill(); g.fillRect(-5,-2,2,8);
}),X,Y);

// 分隊只比總蓋數。
export function brawlStandings(m,g,me) {
  const rows=m.b.slice(), team=!!g.team, sum=[0,0], knocks=[0,0];
  for (const [id,n,side] of m.scores || []) rows.push({0:id,8:n,10:side});
  if (team) for (const b of rows) { sum[b[10]]+=b[8]; knocks[b[10]]+=b[23]||0; }
  const avg=team ? sum : [], ko=knocks;
  const points=avg;
  const value=b=>team ? points[b[10]] : b[8]*1000+(b[23]||0);
  const list=rows.filter(b=>!g.cpu?.[b[0]]).sort((a,b)=>value(b)-value(a)||b[8]-a[8]);
  const rank=new Map(), last=new Set();
  let n=1;
  list.forEach((b,i)=>{
    if (i && value(b)!==value(list[i-1])) n=team?2:i+1;
    rank.set(b[0],n);
    if (n>1 && value(b)===value(list[list.length-1])) last.add(b[0]);
  });
  const show=list.length<6 ? list : list[0][0]===me ? list.slice(0,2) : list.filter((b,i)=>!i || b[0]===me || i===list.length-1);
  return {rows:list,rank,last,show,avg,ko,points};
}
// 提示字先找頭頂空位，再往兩旁排。
function fightTag(placed,W,H,x,top,w,h,ceiling,mine) {
  const base=clamp(top-h-2,ceiling+h,H-h-3);
  let best,cost=Infinity;
  for (const dx of [0,-w,w,-2*w,2*w]) {
    const X=clamp(x+dx,w+2,W-w-2);
    for (let i=0;i<26;i++) {
      const y=base+(i%2?-1:1)*Math.ceil(i/2)*(2*h+2);
      if (y<ceiling+h || y>H-h-3) continue;
      let area=Math.abs(y-base)+Math.abs(X-x)*1.25;
      if (area>=cost) continue;
      for(const q of placed) {
        if(Math.abs(q.x-X)>=w+q.w || Math.abs(q.y-y)>=h+q.h) continue;
        area+=q.player!=null ? 10000 : q.control ? 85 : 55;
        if (area>=cost) break;
      }
      if(area<cost) { best={x:X,y,w,h}; cost=area; }
      if(!area || mine) return best;
    }
  }
  return best;
}
export function arenaLabels(e) {
  const maxHP=A.HP, rows=[];
  let target;
  return {
    lock(id) { target=id; },
    add(b,q,mine,side,mate,special,tint) {
      rows.push({id:b[0],b,q,mine,side,special,tint});
    },
    draw(x,W,H,cx,cy,z,time,ammo,dry,face,aiming,reserved) {
      const used=[{x:W/2,y:0,w:e.g.team?116:41,h:46},{x:30,y:28,w:30,h:28},{x:W-55,y:0,w:55,h:60},...(reserved||[])];
      const scale=e.tv?1.65:e.sess.screen?1.45:1;
      const pads=reserved?.filter(q=>q.control) || [], focus=rows.find(p=>p.id===target);
      for (const p of rows) {
        p.x=W/2+(p.q.x-cx)*z; p.y=H/2+(p.q.y-cy)*z;
        if (p.x<0 || p.x>W || p.y<(e.see?22:58) || p.y>H) continue;
        p.box={x:p.x,y:p.y-3*z,w:(p.mine?47:35)*z,h:(p.mine?47:35)*z};
        used.push(p.box);
      }
      rows.sort((a,b)=>Number(!!b.mine)-Number(!!a.mine) || Number(b===focus)-Number(a===focus) || b.y-a.y);
      for(const p of rows) {
        if(!p.box) continue;
        const {id,b,mine}=p;
        const name=mine?"你":e.c.raw(id), size=mine?16:rows.length>=7?12:13;
        const count=String(b[8]), width=nameWidth(name,size)+20+count.length*8;
        const factor=scale, h=(mine?17:12)*factor, w=Math.max(26,width/2)*factor;
        const spot={x:clamp(p.x,w+3,W-w-3),y:Math.max((e.see?2:44)+h,p.y-(mine?50:42)*z-h),w,h,player:id};
        // 疊在同一處只往頭頂上排，保留各自的水平位置。
        if (!mine) {
          let y=spot.y;
          for (const other of used) {
            if (other.player==null || Math.abs(spot.x-other.x)>=w+other.w || Math.abs(y-other.y)>=h+other.h) continue;
            p.special=false;
            y=other.y-other.h-h-2;
          }
          if (y-h>=(e.see?2:44)) spot.y=y;
        }
        used.push(spot);
        Object.assign(p,{spot,width,name,size,count,factor,alpha:dimName(pads,spot.x,spot.y,w*.6,h*.6)});
      }
      rows.reverse();
      const paint = p => {
        const {q,mine,side,special,name,size,width:w,count}=p;
        x.save(); x.globalAlpha*=p.alpha; x.translate(p.spot.x,p.spot.y); x.scale(p.factor,p.factor);
        const line=mine?-9:-4, bar=mine?26:22, y0=mine?1:6;
        if (special) {
          x.beginPath(); x.moveTo(-7,line-9); x.lineTo(-8,line-16); x.lineTo(-3,line-13);
          x.lineTo(0,line-18); x.lineTo(3,line-13); x.lineTo(8,line-16); x.lineTo(7,line-9);
          x.fillStyle="#ffcf33"; x.fill(); out(x,1.5,INK);
        }
        headName(x,name,-w/2+nameWidth(name,size)/2,line,size,side>=0?TEAM_TEXT[side]:mine?"#ffdf67":p.tint||"#fff3dc");
        put(x,capS(),w/2-count.length*8-7,line,.4);
        headName(x,count,w/2-count.length*4,line,12,"#ffdf67");
        x.fillStyle="#2a1610b0"; x.fillRect(-bar-1,y0-1,bar*2+2,6);
        if (q.hp>q.hv) { x.fillStyle="#fff3dc"; x.fillRect(-bar,y0,bar*2*clamp(q.hp/maxHP,0,1),4); }
        x.fillStyle=mine?"#44ed87":side>=0?p.tint:"#ff7055"; x.fillRect(-bar,y0,bar*2*clamp(q.hv/maxHP,0,1),4);
        if (mine) {
          if(dry) headName(x,dry,0,12,11,"#ffea96");
          else for(let i=0;i<3;i++) {
            x.fillStyle=i<ammo() ? "#ffb02e" : "#2a161080";
            x.fillRect(-bar+i*(bar*2+2)/3,y0+7,(bar*2-4)/3,3);
          }
        }
        x.restore();
      }
      for (const p of rows) if (p.spot) paint(p);
      e.plate=null;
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
export const TVN = 27, tvZ = (z, fan) => Math.max(1, (fan ? 15.5 : 24) / (TVN * z));
export const nameS = (n, c, s = 19) => sprite("n" + s + c + n, nameWidth(n,s) + 26, s + 14, x => txt(x, n, 0, 1, s, c, { w: 900, f: BODY, o: "rgba(28,10,4,.9)", lw: 5 }), 2);
const lerpA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
function brawl(e) {
  const plates = arenaLabels(e), warnings = new Map();
  const palette=["#ffcf33","#ff9885","#81e6ff","#9af5a7","#ffb4da","#ffc394","#6df5d1","#b3caff","#edfa86","#f9eee0","#a5e0c8","#edbba9"];
  const colors=new Map([[e.me,palette[0]]]), tint=id=>e.g.team ? (body(id)?.[10]===0 ? "#359dff" : "#ff493f") : colors.get(id)||"#fff3dc", damage=tagLayout();
  let board, source, ultimate, castTag, firedAt = -1, nextWarn = 0, target, covered = 0, refill = 0;
  const fx = e.fx, me = e.me, buf = [], play = new Playout(), key = {}, move = {}, hurtT = {}, late = [], shots = new Shots(me, A.flyShot, A.R, true), crowd = new Crowd(), born = {}, fly = [], feed = [], map = e.g.map || 0, floor = (A.use(map), floorTex(map)), wallS = A.MAP.w.map((w, i) => crateTex(w, i)), WL = A.MAP.w;
  let lag = 0, P = null, my = null, joy = null, aim = null, cam = { x: A.W / 2, y: A.H / 2 }, T = 0, rec = 0, face = 0, trails = [], left = A.MATCH, capPop = 0, caps = [], items = [], tag = 0, pend = [], down = 0, wasUp = false, supPop = -Infinity, banner = null, lastTick = 99, supAt = [0, 0], queued = null;
  // 打擊回饋分三級。小：只有動作和聲音。中、大：我是當事人才停格和晃畫面。
  // 停格只是不重畫，預測、送出和倒數照跑。中級畫完命中那格就停，大級多畫一格讓閃白收掉再停。
  const STOP=[.045,.115], REST=260, SHAKE=[[3,.16],[8,.25]], HURT=.16;
  const hold={lead:0,to:0,len:0,big:false,end:-1e9,bigEnd:-1e9,size:""}, white={}, hurtA={};
  let jolt={v:0,l:0,L:1,a:0}, cut=-1e9;
  function punch(big,a) {
    if (fx.calm || e.see) return;
    const now=performance.now(), n=+big, [v,L]=SHAKE[n];
    if (v>=jolt.v*(jolt.l/jolt.L)**2) jolt={v,L,l:L,a};
    const active=hold.lead>0 || now<hold.to;
    // 停格中再中一下不加長。中途升成大的，扣掉已經停的時間。
    if (active ? !big || hold.big : now<(big ? hold.bigEnd : hold.end)+REST) return;
    const spent=active && !hold.lead ? (now-hold.to)/1000+hold.len : 0;
    hold.len=STOP[n]-spent; hold.big=big; hold.lead=1+n; hold.to=0; fx.stop=0;
  }
  const send = m => e.sess.live(m), foe = b => b[10] !== my?.[10] && !buf[buf.length-1]?.ghosts?.includes(b[0]), raw = id => id===me ? "你" : e.c.raw(id), body = id => buf[buf.length - 1]?.b.find(q => q[0] === id);
  const ammo = () => my ? Math.min(A.AMMO, my[5]) - pend.length : 0;
  const notify = (text, color = "#ffcf33") => e.feel.note(text, color, .7);
  let lock, superTarget, preview;
  const direction=()=>aim?.drag && Math.hypot(aim.x-aim.x0,aim.y-aim.y0)>16 ?
    Math.atan2(aim.y-aim.y0,aim.x-aim.x0) : null;
  function nearest(sup,tap=false,bearing=direction()) {
    A.use(map);
    const foes=[], f=my[9], origin={x:P.x,y:P.y,f};
    for (const row of buf[buf.length-1].b) {
      const q=move[row[0]];
      if (q && foe(row) && !row[6] && !row[7]) foes.push(q);
    }
    const held=foes.find(q=>q.id===lock);
    if (!held || !A.inSight(P,held) || Math.hypot(held.x-P.x,held.y-P.y)>A.reach(f,false)+96) lock=null;
    const keep=!tap && bearing==null && lock!=null;
    let picked;
    let lit,auto;
    const find=list=>{
      auto=A.autoAim(origin,list,sup,q=>picked=q,true,bearing,A.lagOf(lag));
      lit=auto && A.signal(origin,picked,sup,A.lagOf(lag),auto);
    };
    find(keep?[held]:foes);
    // 普攻的舊鎖定不能擋住另一個能打到的大招目標。
    if (sup && !lit && foes.length>1) {
      for (const o of foes) {
        if (picked===o) continue;
        find([o]); if (lit) break;
      }
    }
    if (!auto) auto=A.autoAim(origin,keep?[held]:foes,sup,q=>picked=q,false,bearing,A.lagOf(lag));
    if (!auto || !A.inSight(P,picked)) return null;
    const dx=picked.x-P.x,dy=picked.y-P.y,gap=Math.hypot(dx,dy)-A.reach(f,sup);
    if (gap>96 && !sup) return null;
    if (!sup) lock=picked.id;
    return {a:auto[0],d:auto[1],id:picked.id,x:picked.x,y:picked.y,gap,lit:!!lit};
  }
  const telegraph = () => {
    if (!aim || !P || !my || down || !e.live() || T<nextWarn || aim.sup || ammo()<=0) return;
    nextWarn=T+.13;
    const q=nearest(false);
    send({k:"warn",a:q?.a ?? direction() ?? face,d:q?.d || A.reach(my[9]),u:false});
  };
  const reload=()=>{
    const m=buf[buf.length-1];
    return ((m?.wait?.[me] || Math.ceil(A.RELOAD*(1-(m?.reload?.[me]||0)/20)*10))/10).toFixed(1)+"秒";
  };
  // 畫面上那個人現在的位置
  const at = id => id === me && P && !down ? [P.x, P.y] : move[id] ? [move[id].x, move[id].y] : (q => q ? [q[1], q[2]] : [0, 0])(body(id));
  const tossed=[], contacts=[];
  function blade(x) {
    rr(x,-34,-3,34,6,3); x.fillStyle="#9b5f2e"; x.fill(); out(x,2.4);
    rr(x,-2,-13,28,26,4); x.fillStyle="#e8ecef"; x.fill(); out(x,2.8);
  }
  let reentry=-9, released=-9, attempted=-9;
  // 飛行中保留舊分，接觸那一格再一起換名牌、總分和播報。
  function score(m) {
    if (!board || m.scores || m.b.length!==board.previous.length || m.b.some((b,i)=>{
      const a=board.previous[i];
      return a[0]!==b[0] || a[7]!==b[7] || a[8]!==b[8] || a[10]!==b[10] || a[23]!==b[23];
    })) {
      board=brawlStandings(m,e.g,me);
      board.previous=m.b;
      board.live=e.g.team ? board.points : board.rows.map(q=>[q[0],q[8],q[23]]);
      board.byId=new Map(m.b.map(row=>[row[0],row]));
      if (!e.g.team && board.last.size && !e.see) {
        const tail=board.rows[board.rows.length-1];
        const names=Array.from(board.last,raw).join("、");
        if (board.last.size>1 || board.rows.some(b=>b[8]===tail[8] && b[23]>tail[23]))
          board.risk=(board.last.size>1?"並列墊底 ":"墊底 ")+names+"　"+tail[8]+" 蓋 "+(tail[23]||0)+" 擊倒";
      }
    }
  }
  const apply = m => {
    if (m.k !== "brawl" || buf.length && m.at<=buf[buf.length-1].at) return;
    for (const b of m.b) if (!colors.has(b[0])) colors.set(b[0],palette[colors.size%palette.length]);
    const now = performance.now(); play.push(m.at, now); buf.push(m); if (buf.length > 40) buf.shift(); if (m.c) { caps = m.c; const ids = new Set(caps.map(c => c[0])); for (const c of caps) born[c[0]] ??= T; for (const k in born) if (!ids.has(+k)) delete born[k]; }
    if (m.i) items = m.i.filter(item=>item[1]===0); if (left > A.RUSH && m.l <= A.RUSH && m.l > 0) { banner = { t: "最後十秒", l: 2 }; sfx("go"); } left = m.l; const b = m.b.find(q => q[0] === me);
    if (b) {
      if (my && my[4] < b[4] && !down) refill = T + .28;
      if (my && my[13] < 1 && b[13] >= 1 && !b[6] && !down) buzz(16);
      my = b; if (!P) { P = new Walker(b); cam = { x: b[1], y: b[2] }; } down = b[6]; if (down > 0) { lock=null; queued=null; if (aim?.sup) aim=null; pend = []; P.warp(b[1], b[2]); wasUp = false; } else { if (!wasUp) { if (buf.length>1) reentry=T; face = Math.atan2(750 - b[2], 750 - b[1]); P.warp(b[1], b[2]); P.at=-Infinity; wasUp = true; } play.echo(P.ack(b, now)); P.b.spin=b[14]; } pend = pend.filter(p => p > b[15]); }
    // 自己打出去的馬上有反應；別人的動作等畫面播到那一刻才演
    let last = null; for (const v of m.e) { if (v[0] === "warn") { if (v[1] !== me && body(v[1]) && foe(body(v[1]))) warnings.set(v[1], { a:v[2], d:v[3], sup:v[4], end:T+.27 }); }
      else if (v[0] === "s") { warnings.delete(v[2]); if (v[2] !== me || v[9]===castTag) addShot(v, m.at); else shots.link(v[1], v[9], v[10]); }
      else if (v[0] === "x") shots.end(v[1], v[2], v[3]);
      else if (v[0] === "hit") { last = shots.confirm(v, m);
        if (!v[5] && v[4] === me) last.now = 1; }
      else if (v[0] === "ko" && last?.id === v[1]) {
        // 以同包事件順序辨認倒地後才命中的招式。
        const out=m.e.find(q=>q[0]==="ko" && q[1]===v[2]);
        const fell=out ? m.e.indexOf(out)<m.e.indexOf(v) : m.b.find(b=>b[0]===v[2])?.[6];
        last.ko=[...v,m.finishers?.[v[1]],fell];
      }
      else if (v[0] === "boom") { const shot=shots.find(q=>q.i===v[3]); if (shot) shot.boom=true; } else if (v[1] === me) event(v, m); else late.push([m.at, v, m]); }
  };
  const addShot = (v, t) => { const [, i, o, k, a, b, c, d, L, , n] = v, F = A.FIGHTERS[body(o)?.[9] || "shrimp"], w = k === "w"; shots.add(k === "l" ? { i, o, k, x0: a, y0: b, x: c, y: d, T: L, rad: F.rad || 86 } : { i, o, k, x: a, y: b, vx: Math.cos(c) * (w ? 430 : F.spd), vy: Math.sin(c) * (w ? 430 : F.spd), d: 0, rad: w ? 62 : F.rad, range: v[11] || (w ? 720 : k === "c" ? 540 : F.range), thru: w }, t); if (n === 0) late.push([t, ["snd", k], null]); };
  const splash = (s, X, Y) => fx.burst(X, Y, s.k === "c" ? 1 : 3, { c: s.k === "c" ? ["#f2cf95", "#c4201a"] : ["#dff4ff", "#8fd8ff"], v: s.k === "w" ? 240 : 120, l: .28, s: 6 });
  const boomFx = (X, Y) => { fx.ring(X, Y, 86, "#ffbc53", .25, 5); fx.burst(X, Y, 2, { k: "tri", c: ["#2f9e5b", "#7fdca4"], v: 330, l: .5, s: 13 }); const d = P ? Math.hypot(P.x - X, P.y - Y) : 999; if (d < 700) sfx("smash"); };
  const event = (v, m, ko) => {
    if (v[0] === "snd") sfx(v[1] === "l" ? "throw" : "shoot", .5);
    if (v[0]==="miss" && v[1]===me) ultimate={text:"大招落空",end:T+1.25};
    if (v[0] === "hit") {
      if (v[6]) {
        const [X,Y]=at(v[1]);
        fx.ring(X,Y,118,"#ffcf33",.42,18);
        fx.ring(X,Y,85,"#fff3dc",.34,11);
        if (!ko) fx.burst(X,Y,14,{c:["#fff","#ffd23f","#ff7a4a"],v:420,l:.5,s:8});
        if(v[4]===me) ultimate={text:"大招命中 "+raw(v[1]),end:T+1.25};
      }
      if (v[4] === me) firedAt = -1;
      if (v[1] === me) {
        const from = at(v[4]);
        source = { a: Math.atan2(from[1] - P.y, from[0] - P.x), id:v[4], end:T+.8 };
      }

      if (!v[5]) {
        const t=trails.find(t=>t.id===v[4]), from=body(v[4]);
        if (t) { t.seen.set(v[1],Infinity); t.hit=true; }
        if (from?.[9]==="wok" && !from[14]) {
          const [x,y]=at(v[1]);
          contacts.push({x,y,a:v[3],end:T+.09});
        }
      }
      const [X, Y] = at(v[1]), big = v[2] >= 28, t0 = performance.now();
      // 同一波筷子合計，避免數字疊成另一個數字。
      const number = fx.t.find(p=>p.victim===v[1] && p.by===v[4] && t0-p.at<170);
      hurtT[v[1]] = HURT; hurtA[v[1]] = v[3];
      // 同一個人一秒最多閃三次。
      if (!(t0-white[v[1]]<340)) white[v[1]] = t0;
      if (!number) { fx.burst(X, Y, 6, { c: ["#fff", "#ffd23f", "#ff7a4a"], v: 330, l: .3, s: 7, a: v[3], w: 1.7 }); fx.ring(X, Y, 52, "#fff", .16, 8); }
      if (number && v[2]) number.t=String((Number(number.t)||0)+v[2]);
      else if (!number) {
        fx.pop(v[2] ? String(v[2]) : "擋", X + (v[1]===me?-48:48), Y - 48, v[1]===me?"#ff5241":v[4]===me?"#ffda35":"#fff3dc", big ? 26 : 21);
        Object.assign(fx.t[fx.t.length-1], { victim:v[1], by:v[4], origin:Y, at:t0 });
      }
      if (v[1] === me || v[4] === me) {
        const hurt = v[1] === me;
        e.feel.impact(hurt); sfx(hurt ? "hit" : "slam");
        // 這一下有擊倒就留給擊倒那一級，手機的震動才不會被短的蓋掉。
        if (!ko) { punch(!!v[6], v[3]); buzz(v[6] ? [60, 30, 120] : 28); }
      } }
    if (v[0] === "ko") {
      const [X, Y] = at(v[1]);
      const gain=v[4];
      tossed.push({x:X,y:Y,f:body(v[1])?.[9],t:0,id:v[1],by:v[2],gain});
      if (gain>0) {
        for(let i=0;i<Math.min(6,gain);i++) fly.push({x:X,y:Y,id:v[2],l:0,gain,angle:TAU*i/Math.min(6,gain)});
        if (v[2]===me) {
          fx.pop("+"+gain,X,Y-35,"#ffcf33",22);
          Object.assign(fx.t[fx.t.length-1],{transfer:me,l:.52,L:.52});
        }
        if(v[2]===me) { capPop=1; sfx("coin"); }
      }
      const counter=e.g.team && v[6];
      const title=raw(v[2])+(counter?" 反殺 ":" 擊倒 ")+raw(v[1])+(gain?"　搶 "+gain+" 蓋":"");

      const side=body(v[2])?.[10];
      const deficit=e.g.team && board ? board.avg[1-side]-board.avg[side] : 0;
      const flip=deficit>=0 && gain*2>deficit;
      const own=v[1]===me || v[2]===me;
      const priority=own ? counter && gain ? 6 : 5 : counter && gain ? 4 : e.g.team && gain ? flip?3:2 : 0;
      if(priority>=(feed[0]?.priority || 0) || e.g.team && gain && feed[0]?.l<.8) feed[0]={text:title,l:1.45,priority,by:v[2],victim:v[1]};
      fx.burst(X, Y, 16, { c: ["#fff", "#ffd23f", "#ff7a4a", "#d5261c"], v: 460, l: .7, s: 10 }); fx.burst(X, Y, 4, { k: "smoke", c: "#fff3dc", v: 110, s: 18, l: .25 }); fx.ring(X, Y, 130, "#fff", .4, 12); sfx("ko");
      if (own) { punch(true, hurtA[v[1]] || 0); buzz([60, 30, 120]); } }
    if (v[0] === "sk" && v[1] !== me) skFx(v[1], v[2]);
    if (v[0] === "swing" && v[1] !== me) { warnings.delete(v[1]); swingFx(v[1], v[2]); }
    if (v[0]==="sup" && v[1]===me) {
      released=T;
      ultimate={text:A.FIGHTERS[my[9]].s+"出手",end:T+.85};
    }
    if (v[0] === "sup" && v[1] !== me) { const [X, Y] = at(v[1]); sfx("whoosh"); fx.ring(X, Y, 110, "#ffcf33", .4, 10);  }
    if (v[0] === "cap") {
      const id=v[1], mine=id===me;
      fly.push({ x:v[2], y:v[3], id, l:0 });
      fx.pop(mine?"你 +1":"+1",v[2],v[3],mine?"#ffdf4a":"#fff3dc",mine?18:15);
      Object.assign(fx.t[fx.t.length-1],{transfer:id,l:.62,L:.62});
      if (mine) { sfx("coin"); e.feel.score(false); capPop = 1; }
    }
    if (v[0] === "item" && v[2]===0) {
      fx.ring(v[3],v[4],74,"#7de08a",.35,9);
      if (v[1]===me) { notify("補血"); sfx("perfect"); buzz([15,25,35]); }
    }
    if (v[0] === "up") { const [X, Y] = v[1] === me && P ? [P.x, P.y] : at(v[1]); fx.ring(X, Y, 90, "#ffcf33", .5, 8); if (v[1] === me) { reentry=T; sfx("join"); } }
  };
  const skFx = (id, a) => { const [X, Y] = at(id), f = body(id)?.[9], F = A.FIGHTERS[f]; if (!F) return; if (id === me) notify(F.k, "#bfe6f3"); if (f === "wok") { fx.ring(X, Y, 70, "#e8ecef", .3, 9); sfx("plate"); } else if (f === "bottle") sfx("throw"); else { fx.burst(X, Y + 10, 10, { k: "smoke", c: "#fff3dc", v: 130, s: 16, l: .4, a: a + Math.PI, w: 1.2 }); sfx("whoosh"); } };
  const spun = new Map();
  function brushArc(seen, X, Y, a, lo, hi, radius, repeat) {
    if (!my || down || !e.live()) return;
    for (const b of buf[buf.length-1].b) {
      const id = b[0], q = move[id];
      if (!q || b[10] === my[10] || b[6] || b[7] || seen.get(id) > T) continue;
      const p = bladePoint(X,Y,a,lo,hi,radius,q.x,q.y);
      if (p && A.ray(X,Y,Math.atan2(q.y-Y,q.x-X),radius) >= Math.hypot(q.x-X,q.y-Y)) { seen.set(id,T+repeat); fx.glance(p[0],p[1],true); }
    }
  }
  const swingFx = (id, a) => { trails.push({ id, a, l: .24, r: 0, seen: new Map() }); sfx("swing"); };
  function approach(origin,a) {
    const enemies=[];
    for(const b of buf[buf.length-1].b) if(foe(b) && !b[6] && !b[7] && move[b[0]]) enemies.push(move[b[0]]);
    return A.lunge(origin,enemies,a);
  }
  const shoot = (a, d, sup, tap=false) => {
    if (!left || !e.live() || !P || down > 0 || !my) return;
    const now=performance.now();
    if (sup && (my[13]<1 || now-supPop<900)) { lastTick=0; return sfx("tick"); }
    if (sup) {
      const q=aim?.spot ? aim.cast : nearest(true,false,null);
      const cast=q?.lit ? q : aim?.cast;
      if (!cast) { if (!q) notify("附近沒人"); return; }
      if (a===null || my[9]==="bottle" && aim?.spot) { a=cast.a; d=cast.d; }
    } else if (a===null) {
      const auto=nearest(false,tap);
      a=auto?.a ?? face; d=auto?.d || A.FIGHTERS[my[9]].range;
    }
    if (sup) { queued=null; attempted=T; }
    if (!sup && P.b.cd>0) {
      if (P.b.cd<=.10) queued=[a,d,sup,now];
      else notify("收招中");
      return;
    }
    if (!sup && ammo()<1) { lastTick=0; return sfx("tick"); }
    const f=my[9], F=A.FIGHTERS[f];
    a = Math.round(a * 1000) / 1000; tag = tag % 9e5 + 1; send({ k: "f", a, d: Math.round(d || F.range), s: tag, u: sup ? 1 : 0, l: Math.round(lag) });
    firedAt = T; rec = 1; face = a; P.b.cd = A.CD; if (sup) { castTag=tag; supPop = performance.now(); fx.ring(P.x, P.y, 120, "#ffcf33", .4, 12); buzz(16); sfx("whoosh"); return; } else pend.push(tag);
    if (F.arc) { Object.assign(P.b,approach(P,a)); swingFx(me, a); return; }
    A.volley(f, P.x, P.y, a, d, sup).forEach((s, n) => shots.mine(s, tag, n)); sfx(F.lob ? "throw" : "shoot"); if (!F.lob) fx.burst(P.x + Math.cos(a) * 34, P.y + Math.sin(a) * 34 - 8, 4, { c: "#fff6dc", v: 160, l: .16, s: 6, a, w: .8 });
  };
  const pt = v => { const b = e.el.getBoundingClientRect(); return [v.clientX - b.left, v.clientY - b.top]; };
  const stopWalk = () => {
    joy=null;
    if (!P || !left || !e.live()) return;
    const packet=P.step(0,0,performance.now(),0);
    if (packet) send(packet);
  };
  const reset = () => {
    for (const k in key) key[k]=false;
    lock=aim=queued=null;
    stopWalk();
  };
  const hidden = () => { if (document.hidden) reset(); };
  document.addEventListener?.("visibilitychange",hidden);
  addEventListener("pagehide",reset);
  e.on("pointerdown", v => { v.preventDefault(); if (!left || !e.live() && e.g.ph!=="count") return; try { e.el.setPointerCapture(v.pointerId); } catch {} const [X, Y] = pt(v), sup = Math.hypot(X - supAt[0], Y - supAt[1]) < 39;
    if (X < e.W * .5 && !joy) joy = { id: v.pointerId, x0: X, y0: Y, x: X, y: Y }; else if ((!aim || sup && preview && !aim.sup) && !down && X >= e.W * .5) {
      aim = { id: v.pointerId, x0: X, y0: Y, x: X, y: Y, sup, cast:sup && preview, start:e.live()?T:T-.3, drag: false }; telegraph();
    } });
  e.on("pointermove", v => { const [X, Y] = pt(v); for (const s of [joy, aim]) if (s?.id === v.pointerId) { if (s === aim && (X!==s.x || Y!==s.y) && Math.hypot(X-s.x0,Y-s.y0)>16) s.changed=s.drag=true; s.x = X; s.y = Y; if (s === joy) { const d = Math.hypot(X - s.x0, Y - s.y0); if (d > 42) { s.x0 += (X - s.x0) * (1 - 42 / d); s.y0 += (Y - s.y0) * (1 - 42 / d); } } } });
  const up = v => {
    if (v.type!=="pointerup") {
      // 正常放手也會收到 lostpointercapture，不能清掉另一指。
      if (v.type==="pointercancel" || joy?.id===v.pointerId || aim?.id===v.pointerId) reset();
      return;
    }
    if (joy?.id === v.pointerId) stopWalk();
    if (aim?.id !== v.pointerId) return;
    const [X,Y]=pt(v), dx=X-aim.x0, dy=Y-aim.y0, d=Math.hypot(dx,dy);
    if (my) {
      if (aim.sup && aim.drag && d <= 16) buzz(8);
      else if (!aim.fired) {
        aim.x=X; aim.y=Y;
        const a=d>16?Math.atan2(dy,dx):null;
        const q=a==null?null:nearest(aim.sup,false,a);
        shoot(q?.a ?? a,q?.d ?? (aim.sup && a!=null ? A.reach(my[9],true) : undefined),aim.sup,!aim.sup && a==null);
      }
    }
    aim=null;
  };
  e.on("pointerup", up); e.on("pointercancel", up); e.on("lostpointercapture", up);
  const kd = v => { if (e.see) return; if (v.type === "keydown" && v.repeat) return; key[v.code] = v.type === "keydown"; if (v.type === "keydown" && v.code === "Space") { v.preventDefault(); shoot(null); } if (v.type === "keydown" && v.code === "KeyE") shoot(null, undefined, true); }, blur = reset; addEventListener("keydown", kd); addEventListener("keyup", kd); addEventListener("blur", blur);
  const aimShape = (x, origin, a, sup, enemy = false) => {
    x.save(); x.translate(origin.x,origin.y); x.rotate(a);
    x.beginPath(); x.moveTo(81,0); x.lineTo(48,-12); x.lineTo(48,12); x.closePath();
    x.fillStyle=enemy ? "#d5261c" : sup ? "#ffcf33" : "#fff3dc";
    x.fill(); x.strokeStyle=enemy ? "#fff3dc" : INK; x.lineWidth=2; x.stroke();
    x.restore();
  };
  const shotDraw = (x, s, X, Y, h) => {
    if (s.k === "l") { ell(x, X, Y, 15, 8); x.fillStyle = "rgba(20,5,0,.35)"; x.fill(); put(x, bottleS(), X, Y - h, 1.05, fx.calm ? 0 : T * 17); return; } ell(x, X, Y + 12, s.k === "w" ? 50 : 14, s.k === "w" ? 22 : 6); x.fillStyle = "rgba(20,5,0,.22)"; x.fill();
    if (s.k === "c") return put(x, sprite("stick", 54, 32, q => {
      // 筷子夾的丸子與碰撞半徑相同。
      ell(q,0,0,13,13); q.fillStyle="#fff0cb"; q.fill(); out(q,2,"#b9541d");
      ell(q,-3,-7,4,2); q.fillStyle="#fff"; q.fill();
      rr(q, -25, -2.6, 50, 5.2, 2.6); q.fillStyle = lg(q, -25, 0, 25, 0, "#c4201a", "#e3ad68", "#f2cf95"); q.fill(); out(q, 1.6); }), X, Y, 1, s.a);
    put(x, sprite("bubble", 48, 48, q => { ell(q, 0, 0, 20, 20); q.fillStyle = rg(q, -5, -6, 2, 22, "rgba(255,255,255,.95)", "rgba(150,225,255,.75)", "rgba(40,140,210,.85)"); q.fill(); out(q, 2.4, "#0e5f94"); ell(q, -7, -8, 5, 3.4, -.6); q.fillStyle = "#fff"; q.fill(); }), X, Y, s.rad / 20); if (!e.c.over && fx.emit(21.0)) fx.add({ x: X, y: Y - 8, s: s.k === "w" ? 11 : 5, c: "rgba(190,238,255,.8)", l: .3, vy: -20 });
  };
  const warn = (x,X,Y,r,k,enemy,landing=false) => {
    const danger=enemy && (!P || !down && !my?.[7] && Math.hypot(P.x-X,P.y-Y)<r+A.R*.6);
    x.save();
    ell(x,X,Y,r,r);
    if (landing) {
      x.fillStyle="rgba(255,226,90,.23)"; x.fill(); out(x,9,"#763b16");
    }
    if (enemy) {
      x.fillStyle=danger?"rgba(255,142,0,.52)":"rgba(58,21,8,.22)"; x.fill();
      out(x,10,"#481907");
    }
    out(x,enemy||landing?5:3,enemy?"#ffda33":landing?"#fffdf3":"#fff1beaa");
    x.beginPath(); x.arc(X,Y,r-6,-Math.PI/2,-Math.PI/2+k*TAU);
    out(x,enemy?6:3,enemy?"#fffdf3":"#fff4c199"); x.restore();
  };
  function controls(x,W,H) {
    const inactive=down>0;
    const glyph = (k, X, Y, color) => {
      x.save(); x.translate(X,Y);
      x.strokeStyle=color; x.fillStyle=color; x.lineWidth=3.5; x.lineCap="round"; x.lineJoin="round";
      if (k==="target") {
        ell(x,0,0,13,13); x.stroke();
        for (let i=0;i<4;i++) { x.rotate(Math.PI/2); x.beginPath(); x.moveTo(0,9); x.lineTo(0,18); x.stroke(); }
        ell(x,0,0,3,3); x.fill();
      } else if (k==="bolt") {
        x.beginPath(); x.moveTo(5,-17); x.lineTo(-12,3); x.lineTo(-2,3); x.lineTo(-5,17); x.lineTo(12,-3); x.lineTo(2,-3); x.closePath(); x.fill();
      } else if (k==="wok") {
        x.beginPath(); x.moveTo(0,-15); x.lineTo(13,-10); x.quadraticCurveTo(13,9,0,15); x.quadraticCurveTo(-13,9,-13,-10); x.closePath(); x.stroke();
      } else if (k==="bottle") {
        x.beginPath(); x.moveTo(0,-16); x.bezierCurveTo(3,-8,12,-2,12,4); x.arc(0,4,12,0,Math.PI); x.quadraticCurveTo(-12,-2,0,-16); x.fill();
      } else {
        if (k==="shrimp") x.rotate(Math.PI);
        for (const i of [-7,5]) { x.beginPath(); x.moveTo(i-4,-10); x.lineTo(i+5,0); x.lineTo(i-4,10); x.stroke(); }
      }
      x.restore();
    };
    const stick = (s, X, Y, c, lab) => { x.globalAlpha = (covered & (lab ? 1 : 8)) ? .32 : s || lab ? .95 : .5; ell(x, X, Y, 58, 58); x.fillStyle = "rgba(22,8,4,.4)"; x.fill(); x.strokeStyle = "rgba(255,243,220,.55)"; x.lineWidth = 3; x.stroke(); const [dx,dy]=stickOffset(lab?null:s,e.live() && P?.b,5.28); ell(x, X + dx, Y + dy + 3, 28, 28); x.fillStyle = shade(c, -.4); x.fill(); ell(x, X + dx, Y + dy, 28, 28); x.fillStyle = c; x.fill();  x.globalAlpha = 1; };
    const short = H < 460, bx = W - 86, by = H - (short ? 78 : 118); stick(joy, joy?.x0 ?? 86, joy?.y0 ?? by, "#fff3dc");
    const count=inactive?0:ammo();
    x.globalAlpha=covered&1 ? .12 : .97;
    ell(x,bx,by,51,51); x.fillStyle=count>0?"#a92515":"#55514c"; x.fill();
    if (covered&1) x.globalAlpha=.77;
    out(x,3,count>0?"#ffda82":"#b6b2aa");
    if (covered&1) x.globalAlpha=.2;
    if(count>0) for (let i=0;i<3;i++) {
      const X=bx+17*(i-1);
      rr(x,X-6,by-15,12,26,5); x.fillStyle=i<count?"#ffdb5a":"#302823"; x.fill();
      x.fillRect(X-6,by+13,12,4);
    }
    if (!inactive && count<=0) {
      x.beginPath(); x.arc(bx,by,49,-Math.PI/2,-Math.PI/2+TAU*(buf[buf.length-1]?.reload?.[me] || 0)/20);
      out(x,5,"#ffe493");
      if (!(covered&1)) label(x,reload(),bx,by,21,"#fff3dc",{o:INK,lw:4,w:900,f:BODY});
    }
    x.globalAlpha=1;
    supAt = short ? [bx - 104, by + 12] : [bx - 6, by - 112]; const sc = my?.[13] || 0, full = !inactive && sc >= 1 && !!preview && performance.now()-supPop>=900, [sx, sy] = supAt, sr = 34;
    if (covered&2) x.globalAlpha=.14; else if(!full) x.globalAlpha=.75;
    if (full) {
      ell(x,sx,sy,41,41); x.fillStyle=aim?.sup?"#fff3dc":"#ffcf3377"; x.fill();
      x.strokeStyle="#fff3dc"; x.lineWidth=2; x.stroke();
    }
    ell(x, sx, sy, sr, sr); x.fillStyle = full ? "#d5261c" : "rgba(22,8,4,.55)"; x.fill(); if (covered&2) x.globalAlpha=full ? .92 : .46; x.lineWidth = 6; x.strokeStyle = "rgba(255,243,220,.28)"; x.stroke(); x.beginPath(); x.arc(sx, sy, sr, -Math.PI / 2, -Math.PI / 2 + TAU * sc); x.strokeStyle = full ? "#ffcf33" : "#dac596"; x.stroke(); if (!full && lastTick < .42 && ammo() > 0) label(x,Math.floor(sc*100)+"%",sx,sy,18,"#fff3dc");
    else { if (covered&2) x.globalAlpha=full ? .44 : .2; glyph("bolt",sx,sy,full ? "#ffcf33" : "#fff3dcaa"); } if (full) {
      const cancel=aim?.sup && aim.drag && Math.hypot(aim.x-aim.x0,aim.y-aim.y0)<=16;
      x.globalAlpha=1;
      label(x,aim?.sup ? cancel?"放開取消":"放開施放" : A.FIGHTERS[my[9]].s,sx,sy-50,15,"#ffcf33",{o:INK,lw:4});
    }
    x.globalAlpha=1;
  }
  return {
    off: [e.sess.on("w", apply)], end() {
      document.removeEventListener?.("visibilitychange",hidden);
      removeEventListener("pagehide",reset);
      removeEventListener("keydown", kd); removeEventListener("keyup", kd); removeEventListener("blur", blur); },
    step(x, dt, W, H) {
      const rt = e.raw || dt, now = performance.now();
      A.use(map);
      T += dt;
      if (e.finished && e.finished===W+":"+H) return;
      if (!left) {
        aim=joy=queued=null;
        if (!shots.hits.some(h=>!h.land)) e.finished=W+":"+H;
      }
      if (firedAt >= 0 && T - firedAt > (my?.[9] === "wok" ? .35 : 1.35)) { firedAt = -1; sfx("whoosh"); } if (now >= hold.to) rec = Math.max(0, rec - rt * 6); capPop = Math.max(0, capPop - dt * 4); lastTick += rt;
      let mx = 0, my1 = 0; if (joy) { mx = (joy.x - joy.x0) / 44; my1 = (joy.y - joy.y0) / 44; const d = Math.hypot(mx, my1); if (d < .12) mx = my1 = 0; else { const k = Math.min(1, (d - .1) / .38) / d; /* 推半個圈就是全速，拇指不必一直頂到底 */ mx *= k; my1 *= k; } }
      mx += (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0); my1 += (key.KeyS || key.ArrowDown ? 1 : 0) - (key.KeyW || key.ArrowUp ? 1 : 0); const ml = Math.hypot(mx, my1); if (ml > 1) { mx /= ml; my1 /= ml; } const go = left>0 && e.live();
      // 只代走一次短步，左手轉向或放開攻擊就交還控制。
      let closing=false;
      if (P && go && !down && aim && !aim.sup && !aim.fired && !ml && ammo()>0 &&
          T-aim.start>=.085 && T-aim.start<.42 && P.b.cd<=0) {
        const q=nearest(false);
        if (q && !q.lit && q.gap<=96) {
          const a=Math.atan2(q.y-P.y,q.x-P.x), d=Math.hypot(q.x-P.x,q.y-P.y);
          if (d>70 && A.ray(P.x,P.y,a,d)>=d) {
            mx=Math.cos(a); my1=Math.sin(a); closing=true;
          }
        }
      }
      if (P && !go && e.g.ph==="count" && !down) { const o=P.step(mx,my1,now,0); if(o)send(o); }
      if (P && go && down) { const o=P.step(mx,my1,now,0); if(o) send(o); }
      if (P && go && !down) { const o = P.step(mx, my1, now, rt); if (o) send(o); if (queued && P.b.cd <= 0) { const q = queued; queued = null; if (q[2] || now - q[3] < 420) shoot(q[0], q[1], q[2]); } if (ml > .15) face = Math.atan2(my1, mx); }
      if (aim) {
        telegraph();
        if (!closing && e.live() && !aim.sup && !down && P && P.b.cd<=0 && ammo()>0 && (aim.drag || T-aim.start>=.085)) {
          const q=nearest(false);
          if (!q || q.lit || !aim.fired && T-aim.start>=.42) {
            shoot(q?.a ?? direction(),q?.d);
            aim.fired=true;
          }
        }
      }
      const tm = play.time(now, rt), sv = play.ahead(now); lag = tm === null ? 0 : sv - tm; const S = tm === null ? null : between(buf, tm), L = buf[buf.length - 1];
      while (late.length && tm !== null && late[0][0] <= tm) { const [, v, m] = late.shift(); event(v, m); }
      if (S) for (const b of S.b.b) {
        const a = S.a.b.find(q => q[0] === b[0]) || b, mine = b[0] === me && P, [cx0, cy0] = mine ? [P.x, P.y] : crowd.at(b[0], a, b, S.k, rt); let X = cx0, Y = cy0, an = lerpA(a[3], b[3], Math.min(1, S.k)); if (mine) { X = P.x; Y = P.y; an = face; }
        const q = move[b[0]] ||= { id:b[0], x: X, y: Y, m: 0, vx: 0, vy: 0, a: an, ph: Math.random() * 8, hp: b[4] }, vx = (X - q.x) / Math.max(rt, .004), vy = (Y - q.y) / Math.max(rt, .004); if (Math.hypot(X - q.x, Y - q.y) > 150) { q.vx = q.vy = 0; } else { const k = 1 - .00002 ** rt; q.vx = lerp(q.vx, vx, k); q.vy = lerp(q.vy, vy, k); }
        const distance = Math.hypot(X-q.x,Y-q.y);
        q.m = distance > 100 ? 0 : Math.min(1.2,distance/(A.SPEED*Math.max(rt,.004)));
        if (distance < 100) q.ph += distance * .08;
        q.x = X; q.y = Y; q.a = an; const hv = clamp((mine ? my[4] : b[4]) + shots.hp(b[0], mine ? Infinity : S.b.at), 0, A.HP); q.hv = hv; q.hp = hv > q.hp ? hv : lerp(q.hp, hv, 1 - .004 ** rt);
      }
      // 子彈：碰到人才演扣血
      if (S) for (const [k, s, h, X, Y] of shots.step(rt, tm, sv, S.b.b.map(b => b[0]), id => { const b = S.b.b.find(q => q[0] === id); return !b || (id === me ? down > 0 : b[6] > 0) && !shots.dying(id) ? null : at(id); }, (o, id) => { const a = body(o), b = body(id); return o !== id && a && b && a[10] !== b[10]; })) {
        if (k === "boom") { fx.contact(X, Y, s.rad); boomFx(X, Y); } if (k === "gone" && !s.felt) splash(s, X, Y);
        // 碰到那一下只畫一次，隨後的消失不再補水花。酒瓶已有爆開的圈，只留聲音。
        if (k === "touch") {
          if (s.mine || h === me) { s.felt=true; if (!s.T) fx.glance(X, Y, s.mine); else if (s.mine) fx.onBrush?.(); }
          else if (s.thru) splash(s, X, Y);
        }
        if (k === "land") {
          if (s) s.felt=true;
          // 這一格先算了未命中的血量，接觸確定才更新。
          const target = move[h.id];
          if (target) target.hv = Math.max(0, target.hv - h.dmg);
          if (s && !s.T && !s.blast) fx.contact(s.x, s.y, s.rad);
          else if (h.point) fx.contact(h.point.x, h.point.y, h.point.r);
          if (h.replay) {
            const { x, y, r, px, py } = h.replay, q = move[h.id];
            if (q && h.id !== me) { q.x = px; q.y = py; }
            fx.contact(x, y, r);
          }
          if (window.HL && s) { const [a, b] = at(h.id); HL.push([Math.hypot(a - s.x, b - s.y) - A.R - s.rad, 0, s.T ? "lob" : s.k]); } event(h.data, null, h.ko); if (h.ko) event(h.ko); }
      }
      if (L && (!board || !shots.hits.some(h=>h.ko && !h.land))) score(L);
      // 大招瞄準每格都算，停格中放手也用最新的方向。
      const bearing=aim?.sup ? direction() : null;
      const holding=aim?.sup && P && !down && my[13]>=1;
      const spinAim=holding && my[9]==="wok";
      const bottleAim=holding && my[9]==="bottle";
      if (bottleAim && aim.cast && (!aim.spot || aim.changed)) {
        const a=bearing ?? aim.cast.a, d=aim.cast.d;
        aim.spot=[P.x+Math.cos(a)*d,P.y+Math.sin(a)*d];
        aim.changed=false;
      }
      if (bottleAim && aim.spot) {
        // 右手沒有移動就守住原落點，走出射程時只縮到射程邊緣。
        const dx=aim.spot[0]-P.x,dy=aim.spot[1]-P.y;
        superTarget={a:Math.atan2(dy,dx),d:clamp(Math.hypot(dx,dy),60,A.reach("bottle",true)),lit:true};
      } else superTarget=P && !down && my[13]>=1 && nearest(true,false,spinAim?null:bearing);
      preview=superTarget?.lit ? superTarget : null;
      if (holding && preview) aim.cast=preview;
      const size=W+":"+H+":"+e.el.width+":"+e.el.height;
      if (hold.lead) {
        if (!--hold.lead) {
          hold.to=hold.end=now+hold.len*1000; fx.stop=hold.len;
          if (hold.big) { hold.bigEnd=hold.to; cut=now; }
        }
      } else if (now<hold.to && left>0 && hold.size===size) { e.feel.clock(left); return; }
      hold.size=size;
      // 鏡頭
      if (e.sess.screen && L) frameArena(cam, L.b, at, W, H, rt, fx.calm);
      else if (!P && L) { const b = L.b.filter(q => !q[6]).map(q => [q[0], ...at(q[0])]), k = 1 - .05 ** rt; if (b.length) { cam.x = lerp(cam.x, b.reduce((s, q) => s + q[1], 0) / b.length, k); cam.y = lerp(cam.y, b.reduce((s, q) => s + q[2], 0) / b.length, k); const sp = i => 2 * Math.max(...b.map(q => Math.abs(q[i] - (i === 1 ? cam.x : cam.y)))); cam.z = lerp(cam.z || .3, clamp(Math.min(W / (sp(1) + 260), H / (sp(2) + 420)), Math.min(W / (A.W + 60), H / (A.H + 60)), 1), k); } }
      const crowded=L && L.b.length>=7;
      const returning=T-reentry<.9;
      // 保留頭頂與腳下空間，鏡頭跟著可互擊的兩端取景。
      let z=cam.z || .5, cx=cam.x, cy=cam.y;
      if (P && L && !e.see) {
        let lo=P.x-175,hi=P.x+175,up=P.y-130,bt=P.y+130;
        for(const b of L.b) {
          const q=move[b[0]];
          if(!q || b[6] && !shots.dying(b[0]) || !foe(b)) continue;
          const dx=q.x-P.x, dy=q.y-P.y;
          const near=clamp(1-Math.max(Math.abs(dx)-A.VIEW_X-45,Math.abs(dy)-A.VIEW_Y-45)/160,0,1);
          lo=Math.min(lo,P.x+dx*near); hi=Math.max(hi,P.x+dx*near);
          up=Math.min(up,P.y+dy*near); bt=Math.max(bt,P.y+dy*near);
        }
        const pad=crowded?14:0;
        const fit=Math.min(.78,(W-146)/(hi-lo+54),(H-98-pad)/(bt-up+96));
        const k=1-Math.exp(-rt*6);
        z=cam.z=lerp(cam.z||fit,fit,fit<cam.z?1-Math.exp(-rt*10):1-Math.exp(-rt*1.4));
        const roomX=(W/2-73)/z-27, roomY=(H-98-pad)/2/z-48;
        const border=Math.min(750,W/2/z-48);
        const x0=clamp(clamp(P.x,border,A.W-border),hi-roomX,lo+roomX);
        const y0=clamp(P.y,bt-roomY,up+roomY);
        // 回場時從倒地的鏡位移過去，不把整張地圖瞬間換掉。
        const follow=returning ? 1-Math.exp(-rt*10) : k;
        cx=cam.x=lerp(cam.x,x0,follow);
        cam.y=lerp(cam.y,y0,follow);
        cy=cam.y-(36+pad/2)/z;
      }
      const vw=W/z/2, vh=H/z/2, jk=jolt.l/jolt.L, jv=fx.calm ? 0 : jolt.v*jk*jk*Math.cos((jolt.L-jolt.l)*75);
      jolt.l=Math.max(0,jolt.l-rt);
      x.fillStyle = "#1b0c07"; x.fillRect(0, 0, W, H); x.save(); x.translate(W / 2 + jv*Math.cos(jolt.a), H / 2 + jv*Math.sin(jolt.a)); x.scale(z, z); x.translate(-cx, -cy); x.drawImage(floor, -60, -60, A.W + 120, A.H + 120); if (!S) { x.restore(); if (!e.see) controls(x,W,H); return; }
      const inV = (X, Y, m = 90) => Math.abs(X - cx) < vw + m && Math.abs(Y - cy) < vh + m;

      // 拾取物落點和接觸範圍固定，只有外圈淡出。
      for (const [id,X,Y] of caps) {
        if (!inV(X,Y)) continue;
        const r=A.CAP_RADIUS || 18;
        if(P && Math.hypot(P.x-X,P.y-Y)<A.MAGNET+70) {
          ell(x,X,Y,A.MAGNET-A.R,A.MAGNET-A.R);
          x.fillStyle="rgba(255,210,69,.16)"; x.fill(); out(x,2,"#ffe484");
        }
        ell(x,X,Y+r-2,13,5); x.fillStyle="rgba(20,5,0,.35)"; x.fill();
        ell(x,X,Y,r+4,r+4); x.fillStyle="#ffde50"; x.fill(); out(x,3,"#fffce4");
        put(x,capS(),X,Y,r/14,fx.calm?0:Math.sin(T*3+id)*.2);
        const age=T-born[id];
        if (!fx.calm && age<.35) {
          ell(x,X,Y,r+age*36,r+age*36); x.lineWidth=3;
          x.strokeStyle="rgba(255,233,160,"+(1-age/.35)+")"; x.stroke();
        }
      }
      for (const [,kind,X,Y] of items) {
        if (!inV(X,Y)) continue;
        const r=A.ITEM_RADIUS || 30;
        ell(x,X,Y,r,r); x.fillStyle="rgba(45,17,7,.64)"; x.fill();
        x.strokeStyle="#7de08a"; x.lineWidth=4; x.stroke();
        put(x,soupS(),X,Y+6,1);
        ell(x,X,Y-18,20,20); x.fillStyle="#097644"; x.fill(); out(x,3,"#fffce4");
        x.fillStyle="#fff"; x.fillRect(X-5,Y-32,10,28); x.fillRect(X-14,Y-23,28,10);
      }
      for (const [id, v] of warnings) {
        if (v.end<T || !body(id)) { warnings.delete(id); continue; }
        const q=move[id];
        if (q && inV(q.x,q.y,760)) aimShape(x,q,v.a,v.sup,true);
      }
      if (aim && P && !down && (!aim.sup || my[13]>=1 && my[9]!=="wok")) {
        const a=direction();
        if (a!=null) aimShape(x,P,a,aim.sup);
      }
      target=aim?.sup ? superTarget : P && !down && nearest(false);
      const bright=target?.lit && (aim?.sup || ammo()>0 && P.b.cd<=0);
      plates.lock(target?.id);
      covered=0;
      const ents=[];
      for (let i=0;i<WL.length;i++) {
        const [a,b,w,h]=WL[i];
        if (inV(a+w/2,b+h/2,190)) x.drawImage(wallS[i],a-14,b-44,w+28,h+72);
      }
      const {rows,show,last,rank,avg}=board;
      const tied=e.g.team && avg[0]===avg[1];
      const shown=e.see?rows:show, columns=shown.length>5 && !e.tv ? 2 : 1, height=Math.ceil(shown.length/columns)*23;
      const reserved=e.see?[{x:6+columns*58,y:57+height/2,w:columns*58,h:height/2}]:[{x:W/2,y:21,w:W/2,h:23}];


      if(e.tv) reserved.push({x:110,y:58+height*.9,w:110,h:height*.9});
      if (P && !e.see) {
        const y=H-(H<460?78:118);
        reserved.push({x:joy?.x0 ?? 86,y:joy?.y0 ?? y,w:58,h:58,control:1},
          {x:W-86,y,w:53,h:53,control:1},{x:supAt[0],y:supAt[1]-7,w:42,h:50,control:1});
      }
      if (e.feel.ttl || down) reserved.push({x:W/2-(W<670?48:0),y:H-26,w:110,h:22});
      const fell = down > 0 && !shots.dying(me), top = Math.max(1,...rows.map(b=>b[8]));
      if (e.g.ph==="count") reserved.push({x:W/2,y:73,w:112,h:25});
      for (const b of S.b.b) {
        const q = move[b[0]], mine = b[0] === me && P, X = q.x, Y = q.y, dn = mine ? fell : b[6] > 0 && !shots.dying(b[0]); hurtT[b[0]] = Math.max(0, (hurtT[b[0]] || 0) - rt); if (dn && mine) plates.add(board.byId.get(me) || my,q,true,e.g.team?my[10]:-1,true,false,tint(me));
        if (dn || tossed.some(p=>p.id===b[0] && b[4]===0) || !inV(X, Y)) continue; const team = e.g.team, tm0 = mine ? my : b, col = tint(b[0]), spin = mine ? P.b.spin > 0 : b[14];
        if (P) {
          const px=W/2+(X-cx)*z, py=H/2+(Y-cy)*z, by=H-(H<460?78:118);
          if ((px-W+86)**2+(py-by)**2<(54+42*z)**2) covered|=1;
          if ((px-supAt[0])**2+(py-supAt[1])**2<(42+42*z)**2) covered|=2;
          if ((px-(joy?.x0 ?? 86))**2+(py-(joy?.y0 ?? by))**2<10000) covered|=8;
        }
        ents.push({ y: Y + (mine ? 120 : 0), d: () => {
          if (bright && target.id===b[0]) {
            ell(x,X,Y,51,51); x.fillStyle="#ffdc37"; x.fill();
          }
          ell(x, X, Y + 12, 33, 22); x.fillStyle = "rgba(20,5,0,.4)"; x.fill(); ell(x, X, Y, 38, 38); x.strokeStyle = !team && target?.id===b[0] ? "#fffdf3" : col; x.lineWidth = 5; x.globalAlpha = .9; x.stroke(); if (!team && tm0[13] >= 1) { ell(x, X, Y, 54, 54); x.strokeStyle = "#ffcf33"; x.lineWidth = 3; x.stroke(); }
          if (spin) { x.save(); x.translate(X, Y); x.rotate(fx.calm ? 0 : T * 20); for (let k = 0; k < 2; k++) { x.rotate(Math.PI); if (mine) brushArc(spun,X,Y,T*20+(k+1)*Math.PI,-.2,1.5,165,.24); x.beginPath(); x.arc(0, 0, 165, -.2, 1.5); x.arc(0, 0, 95, 1.5, -.2, true); x.closePath(); x.fillStyle = "rgba(255,205,80,.5)"; x.fill(); } x.restore(); }
          x.globalAlpha = tm0[7] ? .79 : 1; x.save(); const hk = fx.calm ? 0 : (hurtT[b[0]] / HURT) ** 2, an = spin && !fx.calm ? T * 20 : mine && aim?.drag ? Math.atan2(aim.y-aim.y0,aim.x-aim.x0) : q.a, w = q.m > .12; x.translate(X - (mine && !fx.calm ? Math.cos(an) * rec * 9 : 0), Y - (mine && !fx.calm ? Math.sin(an)*rec*9 : 0) - (w && !fx.calm ? Math.abs(Math.sin(q.ph)) * q.m * 3 : 0) - 3); if (hk) { x.translate(Math.cos(hurtA[b[0]])*10*hk, Math.sin(hurtA[b[0]])*10*hk); x.scale(1+.1*hk, 1-.07*hk); } const size = mine ? 1.56 : 1.17; x.scale(size, size); const f=b[9], frame=fx.calm?0:Math.floor(q.ph/TAU*8)&7;
          const heading=mine && ml>.15 ? Math.atan2(my1,mx) : mine ? face : q.a;
          const gun=mine && target ? target.a : an;
          const t=frame/8*TAU/(w?15:5);
          const torso=sprite("body"+f+Number(w)+":"+frame,124,104,g=>F[f](g,t,+w,true),2);
          const arms=sprite("arms"+f+Number(w)+":"+frame,124,104,g=>hands[f](g,Math.sin(t*(f==="shrimp"?16:f==="wok"?14:15))*+w*(f==="shrimp"?1:5),t),2);
          for (const [part,angle] of [[arms,gun],[torso,heading]]) {
            x.save(); x.rotate(angle); x.scale(1,Math.cos(angle)<0?-1:1);
            x.drawImage(part,-62,-52,124,104); x.restore();
          }
          // 閃白連停格算在內不超過 0.1 秒，正要停的那格只留給剛中的人。
          if (white[b[0]]>cut && now-white[b[0]]<(now<hold.to ? 40 : 80)) {
            x.globalAlpha=.85; x.rotate(heading); x.scale(1,Math.cos(heading)<0?-1:1);
            x.drawImage(sprite("white"+f,124,104,g=>{ F[f](g,0,0,true); g.globalCompositeOperation="source-atop"; g.fillStyle="#fff"; g.fillRect(-62,-52,124,104); },2),-62,-52,124,104);
          }
          x.restore(); x.globalAlpha = 1;
          if (tm0[21]) { ell(x,X,Y,58,46); x.strokeStyle="#e8ecef"; x.lineWidth=5; x.stroke(); }
          if (mine) {
            if (!team) { ell(x,X,Y,46,46); x.strokeStyle="#ffda33"; x.lineWidth=3.5; x.stroke(); }
            if (returning) {
              ell(x,X,Y,62,62); out(x,10,"#a12510"); out(x,6,"#ffe145");
              x.fillStyle="#ffe145"; x.beginPath();
              x.moveTo(X,Y+65); x.lineTo(X-17,Y+88); x.lineTo(X+17,Y+88); x.fill();
            }
            e.locate?.(X,Y,52);
            if (T < refill) label(x,"+",X+45,Y-24,28,"#6cf590",{o:INK,lw:4});
          }

          plates.add(board.byId.get(b[0]) || b,q,mine,team?b[10]:-1,team && !foe(b),b[8]===top,tint(b[0]));
        } });
      }
      trails = trails.filter(t => (t.l -= rt) > 0); for (const t of trails) { const [tx, ty] = at(t.id); ents.push({ y: ty + 60, d: () => { const k = t.l / .24, R = A.FIGHTERS.wok.range-A.R, w = A.FIGHTERS.wok.arc, q = 1 - k * k, a1 = -w + w * 2 * Math.min(1, q * 1.5), a0 = Math.max(-w, a1 - w * 1.5 * k - .15); if (t.id === me && k > .1) brushArc(t.seen,tx,ty,t.a,a0,a1,A.FIGHTERS.wok.range,1); x.save(); x.translate(tx, ty); x.rotate(t.a);
        x.beginPath(); x.moveTo(0,0);
        for (let i=0;i<=24;i++) {
          const a = -w+2*w*i/24, length=A.ray(tx,ty,t.a+a,R);
          x.lineTo(length*Math.cos(a),length*Math.sin(a));
        }
        x.closePath(); x.clip(); x.lineCap = "round"; for (const [r0, r1, c] of [[.42, 1, `rgba(255,120,40,${k * .55})`], [.55, .95, `rgba(255,205,80,${k * .8})`], [.72, .9, `rgba(255,255,240,${k})`]]) { x.beginPath(); x.arc(0, 0, R * r1, a0, a1); x.arc(-R * .1, 0, R * r0, a1, a0, true); x.closePath(); x.fillStyle = c; x.fill(); }
        // 起手先收半個身位，碰到才伸到對手身上。
        if (!t.hit) { x.rotate(a1); x.translate(R-A.R/2-26,0); blade(x); }
        x.restore();
      } }); }
      if (spinAim) {
        warn(x,P.x,P.y,A.reach("wok",true),1,false,true);
      } else if (holding && preview) {
        const f=my[9], a=preview.a, d=preview.d;
        if (f==="bottle") {
          for(const s of A.volley(f,P.x,P.y,a,d,true)) warn(x,s.x,s.y,s.rad,1,false,true);
        } else {
          const r=f==="shrimp"?62:42;
          const travel=Math.min(A.reach(f,true),d);
          warn(x,P.x+Math.cos(a)*travel,P.y+Math.sin(a)*travel,r,1,false,true);
        }
      }
      for (const s of shots.L) {
        if (!s.mine && s.lag === undefined) continue; if (s.k === "l") { const k = Math.min(1, s.t2 / s.T), X = lerp(s.x0, s.x, k), Y = lerp(s.y0, s.y, k), own = body(s.o); warn(x, s.x, s.y, s.rad, k, !s.mine && (!own || foe(own))); ents.push({ y: Y + 20, d: () => shotDraw(x, s, X, Y, Math.sin(k * Math.PI) * 170) }); } else ents.push({ y: s.y + 20, d: () => shotDraw(x, s, s.x, s.y, 0) });
      }
      ents.sort((a, b) => a.y - b.y).forEach(q => q.d());
      // 接觸那格用命中方向停鏟，回包慢也看得見。
      for (let i=contacts.length-1;i>=0;i--) {
        const p=contacts[i];
        if (T>p.end) { contacts.splice(i,1); continue; }
        x.save(); x.translate(p.x,p.y); x.rotate(p.a); x.translate(-A.R-14,0); blade(x); x.restore();
      }
      for (let i=tossed.length-1;i>=0;i--) {
        const p=tossed[i];
        p.t+=rt;
        if (p.t>1.05 || !p.f || !body(p.id)?.[6]) { tossed.splice(i,1); continue; }
        const fade=clamp((A.DOWN-p.t)/.2,0,1);
        if (fade) {
          x.save(); x.globalAlpha=fade;
          ell(x,p.x,p.y+10,43,22); x.fillStyle="#37180faa"; x.fill();
          put(x,poseS(p.f,0,0),p.x,p.y,1.18,1.42);
          x.restore();
        }
      }
      for (let i=fly.length-1;i>=0;i--) {
        const f=fly[i], [X,Y]=at(f.id);
        f.l+=rt*(f.gain?2.5:5);
        if (fx.calm || f.l>=1) { fly.splice(i,1); continue; }
        const k=f.l*f.l, arc=Math.sin(f.l*Math.PI), d=f.gain?arc*83:0;
        put(x,capS(),lerp(f.x,X,k)+d*Math.cos(f.angle||0),lerp(f.y,Y-20,k)+d*Math.sin(f.angle||0)-arc*34,1.25-k*.5,f.l*6);
      }
      fx.draw(x,false);
      if (target?.id!=null) {
        const {x:X,y:Y}=target, r=51;
        x.save(); x.translate(X,Y);
        ell(x,0,0,r,r); out(x,bright?11:6,"#442112");
        if (bright) out(x,7,"#ffe448");
        for (let i=0;i<4;i++) {
          x.rotate(Math.PI/2);
          x.fillStyle=bright?"#fffce2":"#442112"; x.fillRect(-4,r-8,8,19);
        }
        x.restore();
        // 在射程邊緣標一小段弧，留白就是距離差。
        const sup=!!aim?.sup, range=A.reach(my[9],sup);
        if (!target.lit && (target.gap>0 || my[9]==="wok")) {
          const a=Math.atan2(Y-P.y,X-P.x);
          const d=my[9]==="bottle" ? range : A.ray(P.x,P.y,a,range,sup && my[9]==="shrimp");
          x.beginPath(); x.arc(P.x,P.y,d,a-.16,a+.16);
          out(x,8,"#64321e"); out(x,4,"#fff0bc");
        }
      }
      x.restore();
      const blocked=plates.draw(x,W,H,cx,cy,z,T,ammo,ammo()<=0 && !down ? reload() : null,aim ? Math.atan2(aim.y-aim.y0,aim.x-aim.x0) : face,aim,reserved);
      for (const p of tossed) {
        if (e.g.team && (feed[0]?.by===p.id || feed[0]?.victim===p.id)) continue;
        const X=W/2+(p.x-cx)*z,Y=H/2+(p.y-cy)*z;
        if (X<0 || X>W || Y<0 || Y>H) continue;
        const text=raw(p.id)+" 倒地"+(p.gain?"　失 "+p.gain+" 蓋":"");
        const w=Math.min(118,nameWidth(text,14)/2+9);
        const spot=fightTag(blocked,W,H,X,Y+51,w,13,44,false);
        x.save(); x.globalAlpha=clamp((1.05-p.t)*5,0,1);
        x.beginPath(); x.moveTo(X,Y+10); x.lineTo(spot.x,spot.y); out(x,2,"#a92313");
        rr(x,spot.x-w,spot.y-12,w*2,24,7); x.fillStyle="#9d1f10"; x.fill();
        label(x,text,spot.x,spot.y,14,"#fff1c0",{f:BODY,w:900},Math.min(1,(w*2-10)/nameWidth(text,14)));
        x.restore(); blocked.push(spot);
      }
      // 數字避讓角色、名牌與飛行中的招式。
      if (fx.t.length) {
        for (const s of shots.L) {
          const lob=s.k==="l", k=lob?Math.min(1,s.t2/s.T):1;
          const X=lob?lerp(s.x0,s.x,k):s.x, Y=lob?lerp(s.y0,s.y,k)-Math.sin(k*Math.PI)*170:s.y;
          if (!inV(X,Y)) continue;
          const r=lob?26:Math.max(12,s.rad*z);
          blocked.push({x:W/2+(X-cx)*z,y:H/2+(Y-cy)*z,w:s.k==="c"?24:r,h:r});
        }
        for (const t of fx.t) {
          const recipient=move[t.transfer];
          if (recipient) {
            if (!inV(recipient.x,recipient.y,0)) continue;
            x.globalAlpha=Math.min(1,t.l*5);
            const X=clamp(W/2+(recipient.x-cx)*z,28,W-28);
            const Y=clamp(H/2+(recipient.y-cy)*z-55-(fx.calm?0:(t.L-t.l)*24),17,H-17);
            const plate=blocked.find(box=>box.player===t.transfer);
            let spot;
            if (!plate && t.transfer!==me) continue;
            if (plate) for (const side of [1,-1]) {
              const x=plate.x+side*(plate.w+31), y=plate.y-7;
              if (x<28 || x>W-28 || blocked.some(q=>Math.abs(q.x-x)<q.w+27 && Math.abs(q.y-y)<q.h+17)) continue;
              spot={x,y,w:28,h:17}; blocked.push(spot); break;
            }
            if (!spot && t.transfer===me) spot=damage(t,blocked,W,H,X,Y,28,17,[0,-30,32],true);
            if (spot) label(x,t.t,spot.x,spot.y,t.s,t.c,{o:INK,lw:5},Math.min(1,53/nameWidth(t.t,t.s)));
            continue;
          }
          const q=move[t.victim], follow=q && q.hv>0;
          const X=W/2+((follow?q.x+(t.victim===me?-48:48):t.x)-cx)*z, Y=H/2+(t.y+(follow?q.y-t.origin:0)-cy)*z;
          if (X<0 || X>W || Y<0 || Y>H) continue;
          const spot=damage(t,blocked,W,H,X,Y,22,15,t.victim===me?[35,8,62,-20]:[0,-26,30,-51],true);
          if (spot) {
            x.globalAlpha=Math.min(1,t.l*4);
            label(x,t.t,spot.x,spot.y,t.s,t.c,{o:INK,lw:5});
          }
        }
        x.globalAlpha=1;
      }
      // 畫面外的敵人：邊緣箭頭
      if (P && !down) {
        // 邊緣先排蓋最多的人，箭頭仍指向本人。
        let arrowsLeft=3;
        const ordered=e.g.team ? rows.slice().sort((a,b)=>b[8]-a[8]) : rows;
        for (const row of ordered) {
          if (!arrowsLeft) break;
          const id=row[0], q=move[id];
          if (!q || id===me || body(id)?.[6] || !foe(row) || blocked.some(b=>b.player===id)) continue;
          const dx=(q.x-cx)*z, dy=(q.y-cy)*z, name=raw(id);
          const lead=row[8]===top, w=(Math.min(88,nameWidth(name,13))+62)/2;
          const X=clamp(W/2+dx,w+3,W-w-3),Y=dy>0?H-15:59;
          let spot;
          for (const offset of [0,-1,1,-2,2,-3,3]) {
            const x=clamp(X+offset*(w+15),w+3,W-w-3);
            if (blocked.some(b=>Math.abs(x-b.x)<w+b.w && Math.abs(Y-b.y)<12+b.h)) continue;
            spot={x,y:Y,w,h:12}; break;
          }
          if (!spot && lead) spot=fightTag(blocked,W,H,X,Y+14,w,12,44,false);
          if (!spot) continue;
          arrowsLeft--;
          const a=spot.x-w, y=spot.y;
          blocked.push({...spot,player:id});
          const color=e.g.team?TEAM_TEXT[row[10]]:tint(id), nk=Math.min(1,88/Math.max(1,nameWidth(name,13)));
          arrows(x,[{x:a+12,y,angle:Math.atan2(q.y-P.y,q.x-P.x),color:lead?"#ffcf33":color}]);
          headName(x,name,a+26+nameWidth(name,13)*nk/2,y,13,lead?"#ffdf67":color,1,nk);
          put(x,capS(),a+w*2-26,y,.42);
          headName(x,String(row[8]),a+w*2-10,y,13,"#ffdf67");
        }
        const px = W/2+(P.x-cx)*z, py = H/2+(P.y-cy)*z;
        const clear=(a,b,r)=>!blocked.some(q=>Math.abs(a-q.x)<q.w+r && Math.abs(b-q.y)<q.h+r);
        let near = null, best = Infinity;
        for (const c of caps) {
          const d = (P.x-c[1])**2+(P.y-c[2])**2;
          if (d<best) { best=d; near=c; }
        }
        if (near && (!inV(near[1],near[2],-20) || left>A.MATCH-5 && best>150*150)) {
          const a=Math.atan2(near[2]-P.y,near[1]-P.x);
          const X=px+Math.cos(a)*79, Y=py+Math.sin(a)*79;
          if (clear(X,Y,12)) {
            arrows(x,[{x:X,y:Y,angle:a,color:"#ffcf33"}]);
            const u=X-18*Math.cos(a), v=Y-18*Math.sin(a);
            if (clear(u,v,10)) put(x,capS(),u,v,.72);
          }
        }
      }
      if (my && !down && (move[me]?.hv ?? 100) < 35) { const g = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .45, W / 2, H / 2, Math.max(W, H) * .62); g.addColorStop(0, "rgba(213,38,28,0)"); g.addColorStop(1, `rgba(213,38,28,${.3 + (fx.calm ? 0 : Math.sin(T * 6) * .12)})`); x.fillStyle = g; x.fillRect(0, 0, W, H); }
      // 上方計分和倒數

      e.risk?.(board.live);
      e.feel.clock(left);
      if (source && source.end>T && P && !down) {
        const X=clamp(W/2+(P.x-cx)*z,78,W-78), Y=clamp(H/2+(P.y-cy)*z+49*z,25,H-25);
        if (!blocked.some(q=>q.player!=null && Math.abs(X-q.x)<q.w+12 && Math.abs(Y-q.y)<q.h+12))
          arrows(x,[{x:X,y:Y,angle:source.a,color:"#e34625"}]);
      }
      const order=T-attempted<1.2 && (fell || tossed.some(p=>p.id===me));
      e.feel.down(fell ? down : 0, "倒下了");
      if (order) {
        const first=released>=attempted;
        e.feel.note(first?A.FIGHTERS[my[9]].s+"先出手":"先倒下，未施放","#ffdf79",.35);
      }
      const clockX=e.see ? W/2 : 81;
      if (!e.see) { x.fillStyle="#39160eed"; x.fillRect(0,0,W,43); }
      label(x,String(Math.ceil(left)),clockX,23,31,left<=10?"#ffda4b":"#fff3dc",{o:INK,lw:4});
      if (e.g.team) {
        avg.forEach((v,i)=>label(x,String(v),e.see?W/2+(i?74:-74):137+51*i,23,26,i?"#ff7560":"#62beff",{o:INK,lw:3}));
      }
      if (e.see && !tied && last.has(me)) {
        x.fillStyle="#b91f13"; x.fillRect(0,H-4,W,4);
        rr(x,W-100,54,92,23,8); x.fill(); mug(x,W-85,65);
        label(x,e.g.team?"隊伍落後":"你墊底",W-45,66,14,"#fff3dc",{w:900,f:BODY});
      }
      if(e.see) scoreStrip(x,e,shown,(b,i)=>{
        const id=b[0], mine=id===me, X=7+i%columns*116, y=(e.tv?72:68)+Math.floor(i/columns)*23;
        const ink=mine?INK:e.g.team?"#fff":tint(id);
        x.fillStyle=mine?"#ffcf33":"#2b120ded"; rr(x,X,y-11,113,21,5); x.fill();
        if (e.g.team) { x.fillStyle=tint(id); x.fillRect(X,y-8,3,16); }
        label(x,String(rank.get(id)),X+12,y,14,ink,{w:900,f:BODY});
        const name=mine?"你":raw(id);
        x.save(); x.translate(X+24,y); x.scale(Math.min(1,45/Math.max(1,nameWidth(name,14))),1);
        label(x,name,0,0,14,ink,{w:900,f:BODY,a:"left"}); x.restore();
        put(x,capS(),X+80,y,.46);
        label(x,String(b[8]),X+110,y,14,mine?INK:"#fff3dc",{w:900,f:BODY,a:"right"});
      });
      const special=ultimate?.end>T;
      const message=feed[0] || (special ? ultimate : null);
      if (banner && (banner.l-=rt)<=0) banner=null;
      const start=e.g.team?220:116, room=W-start-93;
      const mid=e.see?W/2:start+room/2;
      const risk=board.risk, f=message || banner;
      if (risk) {
        const scale=Math.min(1,(room-8)/nameWidth(risk,15));
        label(x,risk,mid,f?32:23,15,"#fff3dc",{w:900,f:BODY},scale);
      }
      if (f) {
        const line=f.text || f.t, size=e.tv?23:17;
        const width=Math.min(e.see?W-258:room,nameWidth(line,size)+24);
        if(e.see) { rr(x,mid-width/2,50,width,33,9); x.fillStyle="#49190d"; x.fill(); }
        label(x,line,mid,e.see?67:risk?12:23,size,"#ffdf79",{w:900,f:BODY},Math.min(1,(width-8)/nameWidth(line,size)));
        if (f===feed[0] && (f.l-=rt)<=0) feed.shift();
      }
      if (e.tv && W>(A.W+120)*z+420) {
        label(x,"尾刀搶一半",W-110,H-78,24,"#ffcf33",{o:INK,lw:5});
        label(x,e.g.team?"同蓋免喝":"同蓋比擊倒",W-110,H-43,21,"#fff3dc",{o:INK,lw:5});
      }
      if (e.see) return;
      const total=board.byId.get(me)?.[8] || 0, pop=fx.calm?0:capPop;
      put(x,capS(),W-67,22,.91+pop*.12);
      label(x,String(total),W-28,22,total<10?29:total<100?26:21,"#ffcf33",{o:INK,lw:7},1+pop*.08);
      if (left && !e.c.over) controls(x,W,H);
      window.App && window.probe?.({ now, target:target?.id, lit:!!bright, bolt:!!preview, covered, cam:[cx,cy], zoom:z, plates:blocked.filter(box=>box.player!=null), me: P && [P.x, P.y], op: S.b.b.filter(b => b[0] !== me).map(b => [b[0], move[b[0]].x, move[b[0]].y]), shots: shots.L.length, down });
    }
  };
}
// 地板：熱炒店的方磚，中間一張大紅圓毯
const floorC = {}; function floorTex(m = 0) { if (floorC[m] && !stale(floorC[m])) return floorC[m]; for (const k in floorC) delete floorC[k]; const c = floorC[m] = document.createElement("canvas"), k = .8, M = 60; c.width = (A.W + M * 2) * k; c.height = (A.H + M * 2) * k; const x = watch(c.getContext("2d"), c); x.scale(k, k); x.translate(M, M); [floorShop, floorStreet, floorIce][m](x, M); return c; }
const vign = (x, M, c, a) => { const C = A.W / 2, g = x.createRadialGradient(C, C, 500, C, C, 1130); g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(1, `rgba(${c},${a})`); x.fillStyle = g; x.fillRect(-M, -M, A.W + M * 2, A.H + M * 2); };
const rim = (x, a, b) => { x.strokeStyle = a; x.lineWidth = 26; x.strokeRect(-12, -12, A.W + 24, A.H + 24); x.strokeStyle = b; x.lineWidth = 7; x.strokeRect(-21, -21, A.W + 42, A.H + 42); };
// 夜市的柏油路：斑馬紋磚、停車格線
function floorStreet(x, M) {
  const r = rng(31), C = A.W / 2; x.fillStyle = "#33323a"; x.fillRect(-M, -M, A.W + M * 2, A.H + M * 2); for (let j = 0; j < 25; j++) for (let i = 0; i < 13; i++) { const v = (r() - .5) * 9, X = i * 120 + (j % 2 ? -60 : 0); x.fillStyle = `rgb(${76 + v | 0},${73 + v | 0},${84 + v | 0})`; rr(x, X + 1.5, j * 60 + 1.5, 117, 57, 4); x.fill(); x.fillStyle = "rgba(255,255,255,.05)"; rr(x, X + 3, j * 60 + 3, 114, 4, 2); x.fill(); } for (let i = 0; i < 1500; i++) { ell(x, r() * A.W, r() * A.H, 1 + r() * 2, 1 + r()); x.fillStyle = `rgba(${r() < .5 ? "10,8,14" : "225,215,235"},${r() * .2})`; x.fill(); }
  x.strokeStyle = "rgba(255,214,90,.8)"; x.lineWidth = 9; x.setLineDash([46, 34]); for (const X of [95, A.W - 95]) { x.beginPath(); x.moveTo(X, 0); x.lineTo(X, A.H); x.stroke(); } x.setLineDash([]); x.fillStyle = "rgba(245,240,228,.72)"; for (let i = 0; i < 8; i++) for (const Y of [28, A.H - 104]) { x.fillRect(C - 208 + i * 54, Y, 30, 76); }
  for (const [q, w, c] of [[236, 13, "#e0402c"], [212, 6, "#ffcf33"]]) { ell(x, C, C, q, q); x.strokeStyle = c; x.lineWidth = w; x.stroke(); } ell(x, C, C, 204, 204); x.fillStyle = "#274b63"; x.fill(); for (let i = 0; i < 20; i++) { x.save(); x.translate(C, C); x.rotate(i / 20 * TAU); x.fillStyle = "rgba(255,207,51,.9)"; x.beginPath(); x.moveTo(-9, -178); x.lineTo(9, -178); x.lineTo(0, -196); x.fill(); x.restore(); } txt(x, "夜", C, C + 10, 230, "#ffcf33");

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
const soupS = () => sprite("soup", 64, 64, x => {
  ell(x, 0, 14, 21, 8); x.fillStyle = "rgba(20,5,0,.25)"; x.fill(); x.beginPath(); x.moveTo(-22, -5); x.quadraticCurveTo(-18, 19, 0, 19); x.quadraticCurveTo(18, 19, 22, -5); x.closePath(); x.fillStyle = "#f7f4ec"; x.fill(); out(x, 3); ell(x, 0, -5, 22, 10); x.fillStyle = "#f7f4ec"; x.fill(); out(x, 3); ell(x, 0, -5, 17, 7); x.fillStyle = "#7a1f1a"; x.fill(); for (const [a, b] of [[-8, -6], [2, -3], [8, -7], [-2, -8]]) { ell(x, a, b, 3.6, 2.4); x.fillStyle = "#b8443a"; x.fill(); } x.fillStyle = "#5ed06a"; x.fillRect(-2.500, 3, 5, 13); x.fillRect(-6.500, 7, 13, 5);
});

// 擋路的桌子和啤酒箱
function crateTex([, , w, h, k], i) { return sprite("wall" + w + "x" + h + k + (k === "s" ? i % 3 : ""), w + 28, h + 72, x => { x.translate(-w / 2, -h / 2 + 8); if (k === "s") return stall(x, w, h, i % 3); if (k === "i" || k === "f") return iceBox(x, w, h, k === "f"); const beer = k === "b"; x.fillStyle = "rgba(20,5,0,.32)"; rr(x, -4, 14, w + 18, h + 14, 14); x.fill(); const up = 32; if (beer) { const n = Math.round(h / 50); x.fillStyle = lg(x, 0, h - up, 0, h, "#c98d12", "#8e5e06"); rr(x, 0, h - up, w, up + 2, 6); x.fill(); out(x, 3.5, "#573703"); x.fillStyle = "#573703"; for (let q = 0; q < 2; q++) { rr(x, 9 + q * (w / 2), h - up + 11, w / 2 - 18, 11, 4); x.fill(); } x.fillStyle = "#e9ac22"; rr(x, 0, -up, w, h, 8); x.fill(); out(x, 3.5, "#573703"); for (let a = 0; a < 2; a++) for (let b = 0; b < n; b++) { const X = 6 + a * (w - 12) / 2, Y = -up + 6 + b * (h - 12) / n, cw = (w - 12) / 2 - 4, ch = (h - 12) / n - 4; x.fillStyle = "#6b4405"; rr(x, X + 2, Y + 2, cw, ch, 5); x.fill(); const cx = X + 2 + cw / 2, cy = Y + 2 + ch / 2; ell(x, cx, cy, 13.500, 13.500); x.fillStyle = rg(x, cx - 3, cy - 4, 1, 14, "#4cc07c", "#14663a"); x.fill(); out(x, 2, "#0a3a20"); put(x, capS(), cx, cy, .5); } } else { x.fillStyle = "#5a5f64"; for (const X of [10, w - 20]) { rr(x, X, h - 24, 10, 26, 3); x.fill(); out(x, 2.6); } x.fillStyle = lg(x, 0, -up, 0, h - up, "#d63a2c", "#b21d16"); rr(x, 0, -up, w, h + 6, 10); x.fill(); out(x, 3.5, "#4f0a06"); x.fillStyle = "#8d120d"; rr(x, 1.500, h - up - 4, w - 3, 11, 5); x.fill(); x.strokeStyle = "#f0b64a"; x.lineWidth = 2.6; rr(x, 9, -up + 9, w - 18, h - 22, 5); x.stroke(); const r = rng(w * 3 + h), dish = (X, Y, q, f) => { ell(x, X, Y + 3, q, q * .92); x.fillStyle = "rgba(40,5,0,.35)"; x.fill(); ell(x, X, Y, q, q * .92); x.fillStyle = "#f7f4ec"; x.fill(); out(x, 2, "#8c8474"); ell(x, X, Y, q * .74, q * .68); x.fillStyle = f; x.fill(); for (let k = 0; k < 9; k++) { ell(x, X + (r() - .5) * q, Y + (r() - .5) * q * .9, 3.4, 2, r() * 3); x.fillStyle = ["#e0321f", "#4fae5a", "#f6d98a", "#8a4a22"][r() * 4 | 0]; x.fill(); } }; if (w > h * 1.4) { dish(w * .26, h / 2 - up + 1, Math.min(25, h * .33), "#c97b2c"); dish(w * .7, h / 2 - up + 1, Math.min(25, h * .33), "#4b9a50"); put(x, bottleS(), w * .49, h / 2 - up - 8, .8); } else { dish(w / 2, h * .3 - up, 23, "#c97b2c"); dish(w / 2, h * .73 - up, 23, "#d9553a"); } } }, 2); }

// ═════ 碰杯相撲 ═════ 斜斜看下去的一張圓桌，每個人坐在自己的杯子裡

function tableTex(R) { return sprite("ring" + R, R * 2 + 60, R * 2 + 60, x => { const r = rng(5); ell(x, 0, 0, R + 22, R + 22); x.fillStyle = lg(x, 0, -R, 0, R, "#7a1009", "#4a0805"); x.fill(); ell(x, 0, 0, R + 14, R + 14); x.fillStyle = rg(x, 0, -R * .3, R * .2, R * 1.25, "#d92a20", "#a91610"); x.fill();
  const band = R - 6; for (const [q, w, c] of [[band + 12, 4, "#f0b93c"], [band - 20, 3, "#f0b93c"]]) { ell(x, 0, 0, q, q); x.strokeStyle = c; x.lineWidth = w; x.stroke(); } const n = Math.round(R / 7.5); x.strokeStyle = "#f0b93c"; x.lineWidth = 3; x.lineJoin = "miter"; for (let i = 0; i < n; i++) { x.save(); x.rotate(i / n * TAU); x.translate(0, -band + 4); x.beginPath(); x.moveTo(-9, 7); x.lineTo(-9, -7); x.lineTo(8, -7); x.lineTo(8, 4); x.lineTo(-3, 4); x.lineTo(-3, -1); x.stroke(); x.restore(); }
  const S = R * .74; ell(x, 0, 6, S + 6, S + 6); x.fillStyle = "rgba(40,4,0,.45)"; x.fill(); ell(x, 0, 0, S, S); x.fillStyle = lg(x, -S, -S, S, S, "#e3e0d8", "#a19c93", "#d6d2c8"); x.fill(); for (let i = 0; i < 34; i++) { ell(x, 0, 0, S * (i / 34), S * (i / 34)); x.strokeStyle = `rgba(${i % 2 ? "255,255,255" : "70,62,55"},${.05 + r() * .09})`; x.lineWidth = 2; x.stroke(); } for (let i = 0; i < 2; i++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, S, -2.4 + i * Math.PI, -1.9 + i * Math.PI); x.closePath(); x.fillStyle = "rgba(255,255,255,.17)"; x.fill(); } ell(x, 0, 0, S, S); x.strokeStyle = "#f7f3ea"; x.lineWidth = 4; x.stroke(); ell(x, 0, 0, S - 9, S - 9); x.strokeStyle = "rgba(80,70,60,.4)"; x.lineWidth = 2; x.stroke();
  for (let i = 0; i < 9; i++) { const a = r() * TAU, d = S * (.35 + r() * .55); x.beginPath(); x.arc(Math.cos(a) * d, Math.sin(a) * d, 15 + r() * 9, 0, 5.4 + r()); x.strokeStyle = "rgba(255,255,255,.42)"; x.lineWidth = 3; x.stroke(); } }, 1.5); }
// 五款共用。座標都已投影到畫布，先避開腳圈再排文字。
// 角色進到搖桿下方時讓出視線，觸控範圍不變。
export function padAlpha(rows,x,y) {
  let distance = 85;
  for (const p of rows) if (!p.down && Number.isFinite(p.x)) distance = Math.min(distance, Math.hypot(p.x-x,clamp(y,p.y-p.up,p.y)-y));
  return clamp((distance-49)/36,.06,1);
}
// 鏡頭只改投影。邊界預留頭頂與腳圈，回場直接定位。
export function follow(e, span=365) {
  let cx,cy;
  return (p,W,H,dt,z,sy,w=A.W,h=A.H)=>{
    const near=p && !e.tv && !e.see && H<600;
    if (!near) { cx=cy=undefined; return {cx:w/2,cy:h/2,z,sy}; }
    z=H/span; sy=z*.79;
    const u=Math.min(w/2,W/(2*z)-54), v=Math.min(h/2,(H/2-66)/sy);
    const a=clamp(p.x,u,w-u), b=clamp(p.y,v,h-v);
    const k=cx===undefined || e.fx.calm || Math.hypot(a-cx,b-cy)>360 ? 1 : 1-Math.exp(-dt*9);
    cx=k===1?a:lerp(cx,a,k); cy=k===1?b:lerp(cy,b,k);
    return {cx,cy,z,sy};
  };
}
// 停格中也立刻送放手，保留被撞和跳躍的位移。
export function brake(p,send) {
  if(!p || !(p.b.mx || p.b.my)) return;
  const stop=p.step(0,0,performance.now(),0);
  if(stop) send(stop);
}
export function runner(x,f,a,walk,ph) {
  x.save();
  x.scale(Math.cos(a)<0?-1.08:1.08,1);
  put(x,poseS(f,+walk,walk?Math.floor(ph*8/TAU)&7:0),0,-9);
  x.restore();
}
export function impact(e,hurt) {
  if (e.see) return;
  e.feel?.impact(hurt);
  e.fx.shake(hurt?6:4);
  if (!e.fx.calm) e.freeze=hurt?56:44;
  buzz(hurt?24:12);
  sfx(hurt?"hit":"clink");
}
// 放手即停，動作鍵另記最後一次推桿方向。
export function thumb(e, act, stop, tap) {
  let joy, last, until=0, held;
  const point=v=>{
    const r=e.el.getBoundingClientRect();
    return [v.clientX-r.left,v.clientY-r.top];
  };
  const direction=()=>joy?.dx || joy?.dy ? [joy.dx,joy.dy] :
    performance.now()<=until && last ? last : [0,0];
  const clear=()=>{ joy=held=last=null; until=0; };
  e.on("pointerdown",v=>{
    if(e.see || e.c.over) return;
    v.preventDefault();
    const [x,y]=point(v);
    if(x<54 && y<54) return;
    try { e.el.setPointerCapture(v.pointerId); } catch {}
    if(Math.hypot(x-e.W+62,y-e.H+65)<54 || e.c.S?.game==="floor" && x>=e.W/2) {
      if(e.live()) act(...direction()); else held=v.pointerId;
    } else if(tap?.(x,y)) joy=null;
    else if(!joy) joy={id:v.pointerId,x,y,dx:0,dy:0,start:performance.now(),count:!e.live()};
  });
  e.on("pointermove",v=>{
    if(joy?.id!==v.pointerId) return;
    const [x,y]=point(v),dx=x-joy.x,dy=y-joy.y,d=Math.hypot(dx,dy);
    joy.dx=d<7?0:dx/d; joy.dy=d<7?0:dy/d; joy.distance=d;
    if(d>=7) joy.dir=[joy.dx,joy.dy];
  });
  const up=(v,released)=>{
    if(held===v.pointerId) held=null;
    if(joy?.id!==v.pointerId) return;
    const j=joy; joy=null;
    if(j.dir && released) { last=j.dir; until=performance.now()+600; }
    else last=null;
    stop(j,released);
  };
  for(const k of ["pointerup","pointercancel","lostpointercapture"]) e.on(k,v=>up(v,k==="pointerup"));
  return {clear,direction,get joy(){return joy;},step(){
    if(held!=null && e.live()){held=null;act(...direction());}
    return [joy?.dx||0,joy?.dy||0];
  }};
}

export function walkKeys(x,W,H,stick,title,wait,used,locked=false) {
  const hint=!wait || typeof wait==="string" ? wait : (Math.ceil(wait*10)/10).toFixed(1)+" 秒";
  const j=stick.joy, a=j?.x??62,b=j?.y??H-65,c=W-62,d=H-65;
  const disk=(u,v,r,color,edge,w)=>{
    ell(x,u,v,r,r); x.fillStyle=color; x.fill(); out(x,w,edge);
  };
  used.push({x:a,y:b,w:46,h:46,pad:true},{x:c,y:d,w:46,h:46,pad:true});
  x.save(); x.globalAlpha=.92;
  for(const [u,v] of [[a,b],[c,d]]) {
    disk(u,v+3,42,"#6d2513","#351006",2);
    disk(u,v,42,"#481b0e","#ffd261",2);
  }
  const u=a+(locked?0:j?.dx||0)*19,v=b+(locked?0:j?.dy||0)*19;
  disk(u,v,locked?36:21,locked?"#544f48":"#ffba36",locked?"#ccc6b9":"#ffe393",2);
  label(x,"走",u,v-(locked?9:0),20,locked?"#fff":INK,{f:BODY,w:900});
  if(locked) label(x,hint,u,v+13,14,"#fff",{f:BODY,w:900});
  disk(c,d,36,wait?"#544f48":"#c72d17",wait?"#ccc6b9":"#ffaf57",2);
  label(x,title,c,d-(wait?9:0),wait?21:28,"#fff5dd",{f:BODY,w:900});
  if(wait) label(x,hint,c,d+13,14,"#fff",{f:BODY,w:900});
  x.restore();
}

export function actionLabels(e, signed = false) {
  let ending=null, skip=false;
  e.on("click",()=>{if(ending!==null) skip=true;});
  return (x,W,H,rows,seconds,title,used=[],gun=false,targets=[],scores,won=false,round=0)=>{
    const team=!!(e.g.A || e.g.nt), sums=[], colors=["#9bd7ff","#ff9c85","#8fe6aa"];
    const fs=e.tv?18:gun || signed || e.c.S?.game==="floor" ? 14 : 12, me=rows.find(p=>p.id===e.me);
    const pads=used.filter(q=>q.pad);
    used.unshift({x:W/2,y:0,w:W/2,h:48});
    for(const p of rows) {
      sums[p.tm]=(sums[p.tm]||0)+p.score;
      p.mine=p===me;
      if(p.down || p.x<0 || p.x>W || p.y<0 || p.y>H) continue;
      p.visible=true;
      used.push({x:p.x,y:p.y-p.up/2,w:p.r+2,h:p.up/2+3});
      used.push({x:p.x,y:p.y,w:p.r+2,h:p.r*.8+3});
    }
    if(me && !e.see) {
      if(gun) for(const p of rows) {
        if(!p.down && p.tm!==me.tm) targets.push({x:p.x,y:p.y,color:team?colors[p.tm]:"#ff6542"});
      }
      const marks=edgeMarks(targets,me,W/2,H/2,1,W,H,used,gun ? 1 : targets.length);
      if(!marks.length && targets.length===1) {
        marks.push(...edgeMarks(targets,me,W/2,H/2,1,W,H,used.slice(0,1)));
      }
      arrows(x,marks);
      for(const p of marks) used.push({...p,w:15,h:15});
    }
    const close=round || e.c.S?.game==="tag";
    rows.sort((a,b)=>+b.mine- +a.mine || (a.id<b.id?-1:1));
    for(const p of rows) {
      if(!p.visible) continue;
      const name=p.mine?"你":e.c.raw(p.id), score=String(gun || signed ? p.score : Math.abs(p.score));
      const nw=nameWidth(name,fs), sw=p.noScore || !e.see && !p.mine?0:nameWidth(score,fs)+6;
      const w=(nw+sw)/2, h=fs/2+(gun?6:3), a=clamp(p.x,w+2,W-w-2), y=Math.max(49+h,p.y-p.up-h-3);
      used.push({x:a,y,w,h});
      const alpha=dimName(pads,a,y,gun?w:w*.6,h);
      const color=p.hot?"#ff7a50":p.mine?"#ffdf67":team?TEAM_TEXT[p.tm]:"#fff3dc", ty=y-(gun?3:0);
      headName(x,name,a-sw/2,ty,fs,color,alpha);
      if(sw) headName(x,score,a+w-(sw-6)/2,ty,fs,"#ffcf33",alpha);
      if(gun) {
        x.save(); x.globalAlpha*=alpha;
        x.fillStyle="#2a1610b0"; x.fillRect(a-23,y+h-6,46,6);
        x.fillStyle=team?["#75ceff","#ff7055","#71e799"][p.tm]:p.mine?"#44ed87":"#ff7055";
        x.fillRect(a-22,y+h-5,44*clamp(p.hp/100,0,1),4);
        x.restore();
      }
    }
    const sec=Math.max(0,Math.ceil(seconds-1e-6)), count=e.g.ph==="count";
    if(!round && !sec && ending===null){ending=performance.now();sfx("finish");}
    if(ending!==null) title=won || (!skip && performance.now()-ending<900?"時間到！":"本局成績");
    if(count) {
      const n=countSeconds(e.c?.S?.game,e.g,e.sess.now());
      title=n?"準備　"+n:e.c?.S?.game==="sumo"?"準備":"開打";
    }

    const floorTeam=e.c.S?.game==="floor" && team;
    const board=floorTeam || !round && (e.see || gun) && team && !count && (gun || ending===null) && title!=="" && (scores || sums).length>=2;
    const size=e.tv?26:title==="快搶！"?25:W<620?16:19;
    if(board) {
      const parts=(scores || sums).map((v,i)=>teamName(e.c.S,i)+" "+(gun || signed ? v : Math.abs(v)));
      const step=gun && W<680 ? 68 : parts.length===1?126:82;
      parts.forEach((t,i)=>{
        const a=W/2+(i-(parts.length-1)/2)*step;
        rr(x,a-step/2+1,6,step-2,36,9);
        x.fillStyle=["#165a9a","#a92214","#166d39"][i]; x.fill();
        label(x,t,a,24,19,"#fff3dc",{f:BODY,w:900},Math.min(1,(step-8)/nameWidth(t,19)));
      });
      if(gun && title) {
        const a=W/2+step*parts.length/2+4, space=W-a-(ending===null?80:8);
        const tw=Math.min(space,nameWidth(title,16)+22);
        rr(x,a+(space-tw)/2,9,tw,30,7); x.fillStyle="#431d11"; x.fill();
        label(x,title,a+space/2,24,16,"#ffdf80",{f:BODY,w:900},Math.min(1,(tw-10)/nameWidth(title,16)));
        title="";
      }
      if(title==="按衝撞人") title="";
      if(title) {
        const room=W/2-step*parts.length/2-65;
        label(x,title,57+room/2,25,size,"#fff3dc",{f:BODY,w:900,o:INK,lw:4},Math.min(1,room/nameWidth(title,size)));
      }
    } else if(title) {
      const span=Math.min(W-(round?260:176),nameWidth(title,size)+32);
      rr(x,W/2-span/2,7,span,35,10); x.fillStyle="#64170f"; x.fill();
      label(x,title,W/2,25,size,"#fff3dc",{f:BODY,w:900},Math.min(1,(span-10)/Math.max(1,nameWidth(title,size))));
    }
    if (round) {
      const clock=sec && !count ? " · "+sec+" 秒" : "";
      const cup=e.c.S.cup;
      if (cup && !won) {
        const step=W<620?34:44;
        cup.pt.forEach((v,i)=>{
          const left=58+i*step;
          rr(x,left,10,step-2,30,6);
          x.fillStyle=i?"#b42a1a":"#14639c"; x.fill();
          label(x,String(v),left+step/2-1,25,17,"#fff3dc",{f:BODY,w:900});
        });
      }
      if (!won) label(x,"第 "+round+" 輪"+clock,W-12,25,W<620?15:18,clock && sec<=2?"#ff9278":"#ffdf80",{a:"right",f:BODY,w:900,o:INK,lw:3});
      return;
    }
    if(gun && ending!==null) return;
    if(gun) {
      rr(x,W-73,8,68,32,8); x.fillStyle="#431d11"; x.fill();
      label(x,sec+" 秒",W-39,24,19,sec<=10?"#ff9982":"#ffdf80",{f:BODY,w:900});
      if(!count) e.feel?.clock(seconds);
      return;
    }
    label(x,sec+" 秒",title||board?W-14:W/2,25,22,sec<=10?"#ff735c":"#ffdf80",{a:title||board?"right":"center",o:INK,lw:4});
    if(!count) e.feel?.clock(seconds);
  };
}
export function sumo(e) {
  const labels = actionLabels(e, true);
  let contacts = [], TILT = .9;
  const fx = e.fx, me = e.me, G = new Ring(me), g = e.g, ids = [...(g.order || e.c.ids), ...Object.keys(g.cpu || {})], R0 = U.tableR(ids.length, U.MATCH);
  const sq = {}, face = {}, fall = [], hue = {};
  let T = 0, left = U.MATCH, feed = [], ready = null, z = 1, cx = 0, cy = 0;
  const team = id => g.A ? sideOf(g, id) : -1; ids.forEach((id, i) => { const t = team(id); hue[id] = t < 0 ? HUES[i % 12] : t ? "#e8472b" : "#2f7fd0"; e.who(id, "tub"); });
  const X = x => cx + x * z, Y = y => cy + y * z * TILT, pan = id => G.at(id) || [0, 0];
  // 回饋分三級：小不停不震，中停 48 毫秒，大停 114 毫秒。都只動畫面，預測和送出照常。
  const GRAZE=320, MID=48, BIG=114, blink={}, pin={}, lag={}, name = id => id===me ? "你" : e.c.raw(id);
  let stopAt=-1e9, stopLen=0, jolt=null, wash;
  const held=now=>now-stopAt<stopLen;
  // 停格中再中只補到較長那一級，從開始算 0.4 秒內不重停，連撞不會一直卡。
  const stop=ms=>{
    if(fx.calm) return;
    const now=performance.now(), age=now-stopAt;
    if(ms>stopLen && age<stopLen) stopLen=ms;
    else if(age<(ms>stopLen ? stopLen : 400)) return;
    else { stopAt=now; stopLen=ms; }
    e.freeze=stopLen-(now-stopAt);
  };
  const sway=now=>{ const p=jolt ? (now-jolt.at)/jolt.L : 1; return p<1 ? jolt.a*(1-p)**2 : 0; };
  const shake=(a,L,x,y)=>{
    const now=performance.now(), d=Math.hypot(x,y)||1;
    if(!fx.calm && a>=sway(now)) jolt={a,L,x:x/d,y:y/d,at:now};
  };
  const shift=now=>{ const a=sway(now); if(!a) { jolt=null; return [0,0]; } const c=a*Math.cos((now-jolt.at)*.11); return [jolt.x*c,jolt.y*c]; };
  const bump = (a, b, X0, Y0, v) => {
    const k = Math.min(1, v / 900), mine = !e.see && (a === me || b === me), now = performance.now(), sx = X(X0), sy = Y(Y0);
    if (v < GRAZE) {
      if (!fx.calm) sq[a] = sq[b] = .16;
      fx.burst(sx, sy - 6, 3, { c: ["#fff6dc", "#ffcf33"], v: 190, l: .26, s: 4, g: 420, up: 50 });
      if (mine) { e.feel?.impact(false); buzz(8); }
      sfx("clink"); return;
    }
    const speed = id => Math.hypot(G.w.b[id]?.vx || 0, G.w.b[id]?.vy || 0), hurt = mine && speed(me) > v * .55;
    const hit = mine ? hurt ? me : a === me ? b : a : speed(a) > speed(b) ? a : b, p = pan(hit), q = pan(hit === a ? b : a);
    const dx = p[0] - q[0], dy = (p[1] - q[1]) * TILT, d = Math.hypot(dx, dy) || 1;
    if (!fx.calm) sq[a] = sq[b] = .28 + k * .3;
    fx.burst(sx, sy - 6, 5 + Math.round(k * 5), { c: ["#fff6dc", "#ffcf33", "#fff"], v: 210 + k * 330, l: .34, s: 4, g: 420, up: 60 });
    fx.ring(sx, sy - 16, 30 + k * 46, "#fff", .18, 7);
    // 同一杯一秒最多閃三次
    if (!(now - blink[hit]?.at < 340)) blink[hit] = { at: now, x: dx / d, y: dy / d };
    if (!mine) return sfx("clink");
    e.feel?.impact(hurt); stop(MID); shake(hurt ? 5 : 3.5, 160, dx, dy);
    buzz(hurt ? 24 : 12); sfx(hurt ? "hit" : "clink");
  };
  const knock = (id, by, px, py, vx, vy) => {
    const own = !e.see && (id === me || by === me), sx = X(px), sy = Y(py);
    // 落地還有 16 顆，合計自己 38、別人 22。
    fx.burst(sx, sy - 10, own ? 22 : 6, { c: ["#fff", "#ffcf33", "#ff7a4a"], v: own ? 430 : 260, l: .5, s: own ? 7 : 5, g: 420, up: 80 });
    if (!own) return sfx("throw");
    fx.ring(sx, sy - 10, 92, id === me ? "#ff7a4a" : "#ffcf33", .3, 10);
    const text = by == null ? name(id) + " 掉下桌" : name(by) + " 撞下 " + name(id), size = Math.min(26, (e.W - 40) / [...text].length), half = [...text].length * size / 2 + 10;
    fx.pop(text, clamp(sx, half, Math.max(half, e.W - half)), clamp(sy - 46, 76, Math.max(76, e.H - 90)) + fx.t.length % 3 * 28, id === me ? "#ffb08a" : "#ffcf33", size);
    stop(BIG); shake(id === me ? 13 : 9, 360, vx, vy * TILT);
    if (id === me) { buzz([70, 40, 110]); sfx("ko"); } else { buzz([40, 30, 60]); sfx("slam"); sfx("coin"); }
  };
  // 畫面上碰到的當格就有手感，不等回包。
  const felt={}, shook={}, apart={}, pair=(a,b)=>a<b?a+" "+b:b+" "+a;
  const feel=dt=>{
    // 還沒貼到就先留著，等兩杯在畫面上貼到那一格。
    G.felt=G.felt.filter(([a,b,v,s])=>{
      const k=pair(a,b), p=G.at(a), q=G.at(b), now=performance.now();
      if(!p || !q || G.t-s>300 || Math.abs(s-(shook[k]??-1e9))<180) return false;
      if(Math.hypot(p[0]-q[0],p[1]-q[1])>2*U.R+18) return true;
      felt[k]=now; shook[k]=s; bump(a,b,(p[0]+q[0])/2,(p[1]+q[1])/2,v);
      return false;
    });
    // 對帳時才貼上的也算，回場保護中會穿過，不算。
    const a=G.w.b[me], p=a && G.at(me);
    for(const id in G.w.b) if(p && id!==me) {
      const b=G.w.b[id], k=pair(me,id), q=G.at(id), d=Math.hypot(p[0]-q[0],p[1]-q[1]), v=((apart[k]??d)-d)/dt;
      apart[k]=d;
      if(d>2*U.R+1 || v<200 || a.down || b.down || a.safe || b.safe || b.ghost || G.t-(shook[k]??-1e9)<180) continue;
      felt[k]=performance.now(); shook[k]=G.t; bump(me,id,(p[0]+q[0])/2,(p[1]+q[1])/2,v);
    }
  };
  const apply = m => {
    if (m.k !== "sumo" || m.at <= G.last) return;
    G.play.echo(e.sess.lag || 1);
    G.push(m, performance.now());
    left = m.l;
    for (const v of m.e) {
      // 手機已演過的碰撞不重播，也不把兩杯拉回舊接點。
      if (v[0] === "hit") { const k=pair(v[1],v[2]); if(felt[k]>performance.now()-G.play.rtt-350) delete felt[k]; else { contacts.push(v); shook[k]=m.at; } }
      if (v[0] === "go" && v[1] !== me && !e.see) sfx("swing");
      if (v[0] === "out") {
        if(v[1]===me) backAt=T+.5;
        const [, id, by, px, py, vx, vy] = v;
        if (!fx.calm) fall.push({ id, x: px, y: py, vx: vx * .55 + px / R0 * 90, vy: vy * .55 + py / R0 * 90,
          h: 0, vh: 150, a: 0, va: (vx > 0 ? 1 : -1) * (3 + Math.hypot(vx, vy) / 200), t: 0 });
        feed.unshift({ by, id, l: 3 });
        knock(id, by, px, py, vx, vy);
      }
    }
  };
  const go = (a, p) => { const m = G.dash(a, p, performance.now()); if (!m) return; e.sess.live(m); face[me] = a; if (!fx.calm) sq[me] = -.25; sfx("swing"); sfx("jump"); buzz(10); const [q, w] = pan(me); fx.burst(X(q), Y(w), 3, { k: "smoke", c: "#fff3dc", v: 120, s: 13, l: .35, a: a + Math.PI, w: 1 }); };
  let prevX=0,prevY=0,sent=0,backAt=0,aim;
  const walk=(dx,dy)=>{
    if(!e.live() || !G.w || e.see) return;
    G.walk(dx,dy);
    if(dx || dy) aim=[dx,dy];
    const now=performance.now();
    if(dx===prevX && dy===prevY && (!(dx || dy) || now-sent<350)) return;
    if(now-sent<30 && (dx || dy) && (prevX || prevY)) return;
    prevX=dx; prevY=dy; sent=now;
    e.sess.live({k:"i",x:dx,y:dy});
  };
  const dash=(dx,dy)=>{
    if(!e.live() || !G.w || G.w.b[me]?.down) return;
    // 沒推著方向也要有反應：照最後推的方向，還沒推過就朝桌心。
    if(!(dx || dy)) { const [a,b]=pan(me); [dx,dy]=aim || [-a,-b]; }
    go(Math.atan2(dy,dx),.72);
  };
  const stick=thumb(e,dash,(j,up)=>{
    walk(0,0);
    // 保留短促快滑與倒數蓄勢。正常走位放手即停。
    if(up && j.distance>=70 && (j.count || performance.now()-j.start<150)) dash(j.dx,j.dy);
  });
  const K = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  const kd = v => {
    if (!K[v.code] || v.repeat || e.c.over) return;
    v.preventDefault();
    const [dx, dy] = K[v.code];
    const args = [Math.atan2(dy, dx), .62];
    if (e.live() && G.w && !G.w.b[me]?.down) go(...args);
  };
  const off = () => { stick.clear(); walk(0,0); };
  if (!e.see) { addEventListener("keydown", kd); addEventListener("blur", off); }
  const cupScale=()=>clamp(z*1.38,(e.H+32)/585,(e.H+32)/415);
  const cup = (x, id, PX, PY, o = {}) => { const s = cupScale(), S = 84 * s, A = e.who(id, "tub"); x.save(); x.translate(PX, PY); if (o.a) { x.translate(0, -S * .4); x.rotate(o.a); x.translate(0, S * .4); } const q = o.sq || 0; x.scale(1 + q * .3, 1 - q * .3); if (o.lean) x.transform(1, 0, o.lean, 1, 0, 0); if (A) A.draw(x, 0, 4 * s, S * 1.62, { a: o.f }); else {
      const color = id===me ? "#ffcf33" : hue[id];
      x.save(); x.scale(S,S);
      rr(x,.12,-.59,.28,.37,.12); out(x,.075,"#fff3dc");
      rr(x,-.27,-.73,.54,.73,.09); x.fillStyle=color; x.fill(); out(x,.035,"#fff3dc");
      ell(x,0,-.7,.27,.095); x.fillStyle="#fff3dc"; x.fill();
      ell(x,0,-.69,.21,.055); x.fillStyle=shade(color,-.23); x.fill();
      rr(x,-.2,-.55,.058,.39,.03); x.fillStyle="#fff5dba0"; x.fill();
      x.restore();
      const face = e.face?.(id);
      if (face) x.drawImage(face, -S * .34, -S * .98, S * .68, S * .68);
    }
    if (!fx.calm && o.hurt) for (let i = 0; i < 3; i++) { const a = T * 7 + i * TAU / 3; txt(x, "★", Math.cos(a) * 30 * s, -S * 1.12 + Math.sin(a) * 8 * s, 17 * s, "#ffcf33", { f: BODY, o: INK, lw: 4 }); } x.restore(); };
  // 整杯刷白：先畫在小畫布上染白再疊回去，只有閃的那幾格才畫。
  const white = (x, id, PX, PY, o, a) => {
    const B = Math.ceil(84 * cupScale() * 2.6), foot = B * .8;
    wash ??= document.createElement("canvas");
    if (wash.width !== B * 2) wash.width = wash.height = B * 2;
    const c = wash.getContext("2d");
    c.setTransform(2, 0, 0, 2, 0, 0); c.globalCompositeOperation = "source-over"; c.clearRect(0, 0, B, B);
    cup(c, id, B / 2, foot, { ...o, hurt: 0 });
    c.globalCompositeOperation = "source-in"; c.fillStyle = "#fff"; c.fillRect(0, 0, B, B);
    x.globalAlpha = a; x.drawImage(wash, PX - B / 2, PY - foot, B, B); x.globalAlpha = 1;
  };
  return { off: [e.sess.on("w", apply)], end() { removeEventListener("keydown", kd); removeEventListener("blur", off); }, step(x, dt, W, H) {
    if (W <= 18 || H <= 0) return;
    T += dt; const now = performance.now(), wide = W > H * 1.05; TILT=clamp(.95*H/W,.49,.54);
    const room=clamp(H*.28,85,124);
    z=Math.min((W-175)/(2*R0+44),(H-76-room)/(2*R0*TILT));
    cx=W/2; cy=(H+26+room)/2;
    const [dx,dy]=stick.step();
    walk(dx,dy);
    if (!G.w) ready ??= Object.values(U.newRing(ids.map(id => ({ id, tm:g.A ? sideOf(g,id) : undefined }))).b);
    if (e.live() && G.w) {
      G.step(e.raw || dt, now); feel(e.raw || dt || 1/60);
    }
    const o = shift(now), Tt = G.w?.extra ? U.edgeOf(G.w) : U.tableR(ids.length, left), kT = Tt / (R0 + 22); x.fillStyle = "#23130d"; x.fillRect(0, 0, W, H); const fl = sumoFloor(); for (let i = -1; i < W / 240 + 1; i++) for (let j = -1; j < H / 200 + 1; j++) x.drawImage(fl, i * 240 + o[0] * .4, j * 192 + o[1] * .4, 240.5, 192.5); const vg = x.createRadialGradient(cx, cy, R0 * z * .7, cx, cy, Math.max(W, H) * .72); vg.addColorStop(0, "rgba(20,6,2,.1)"); vg.addColorStop(1, "rgba(14,4,1,.86)"); x.fillStyle = vg; x.fillRect(0, 0, W, H);
    x.save(); x.translate(o[0], o[1]);
    // 只收束出界後的動畫，碰杯仍用原座標。
    for (const q of fall) {
      // 停格時掉落也停，之後補快，不拖到回場。
      q.age=(q.age||0)+dt;
      const d=held(now) ? 0 : Math.min(dt*1.6,q.age-q.t);
      q.t+=d; q.x+=q.vx*d; q.y+=q.vy*d;
      q.h+=(q.vh-750*d)*d; q.vh-=1500*d; q.a+=q.va*d; q.back=q.y<0;
      q.scale=1-.45*clamp(q.t/.44,0,1);
      const size=84*cupScale()*q.scale, r=size*.86;
      q.px=clamp(X(q.x)+o[0],r,W-r)-o[0];
      q.py=clamp(Y(q.y)-q.h*z+o[1]-.4*size,48+r,H-r)-o[1]+.4*size;
      if (q.h < -80 && !q.hit) {
        q.hit=1;
        fx.burst(q.px,q.py,16,{k:"tri",c:["#dff4ff","#fff","#ffcf33"],v:250,l:.45,s:8,g:500,up:120});
        sfx("crash");
      }
    }
    for(let i=fall.length;i--;) if(fall[i].t>=.48) fall.splice(i,1);
    const falling=back=>{
      for(const q of fall) if(q.back===back && !q.hit) {
        x.save(); x.translate(q.px,q.py); x.scale(q.scale,q.scale);
        cup(x,q.id,0,0,{a:q.a,hurt:1}); x.restore();
      }
    };
    falling(true);
    ell(x, cx, cy + 58 * z + 20, (Tt + 40) * z, (Tt + 40) * z * TILT); x.fillStyle = "rgba(0,0,0,.42)"; x.fill(); x.beginPath(); x.ellipse(cx, cy + 30 * z, Tt * z, Tt * z * TILT, 0, 0, Math.PI); x.ellipse(cx, cy, Tt * z, Tt * z * TILT, 0, Math.PI, 0, true); x.closePath(); x.fillStyle = lg(x, cx - Tt * z, 0, cx + Tt * z, 0, "#4a0704", "#8d120c", "#3d0503"); x.fill(); ell(x, cx, cy + 30 * z, Tt * z, Tt * z * TILT); x.fillStyle = "#5c0a06"; x.fill();
    x.save(); x.translate(cx, cy); x.scale(z * kT, z * kT * TILT); put(x, tableTex(R0), 0, 0); x.restore();
    if (left < U.LAST) {
      ell(x, cx, cy, Tt * z, Tt * z * TILT);
      x.strokeStyle = "#ff5537"; x.lineWidth = 3; x.stroke();
    }
    const L = G.w ? Object.values(G.w.b) : ready;
    const order = L.filter(b => !b.down || contacts.some(v=>v[1]===b.id || v[2]===b.id)).map(b => ({ b, p: G.w ? pan(b.id) : [b.x, b.y] }));
    // 同一杯連撞時逐幀顯示，避免後一次覆寫前一次接點。
    const later=[];
    for (const hit of contacts) {
      const [,a,b,u,v,speed]=hit;
      const one=order.find(o=>o.b.id===a), two=order.find(o=>o.b.id===b);
      if (!one || !two) continue;
      if(one.hit || two.hit) { later.push(hit); continue; }
      one.hit=two.hit=true;
      const angle=Math.atan2(two.p[1]-one.p[1],two.p[0]-one.p[0]);
      const dx=U.R*Math.cos(angle), dy=U.R*Math.sin(angle);
      // 從接點滑回目前位置，不只閃一格。
      for(const [o,p] of [[one,[u-dx,v-dy]],[two,[u+dx,v+dy]]]) {
        const f=G.off[o.b.id];
        if(f && !o.b.down) { f[0]+=p[0]-o.p[0]; f[1]+=p[1]-o.p[1]; }
        o.p=p;
      }
      bump(a,b,u,v,speed);
    }
    contacts=later;
    // 停格只釘住畫出來的位置 v，放開後很快追上真正的位置 p。
    const still=held(now);
    for (const q of order) {
      const id=q.b.id;
      if (q.b.down) { delete pin[id]; delete lag[id]; q.v=q.p; continue; }
      if (still) { q.v=pin[id] ??= lag[id] ? [q.p[0]+lag[id][0],q.p[1]+lag[id][1]] : q.p; continue; }
      if (pin[id]) { lag[id]=[pin[id][0]-q.p[0],pin[id][1]-q.p[1]]; delete pin[id]; }
      const l=lag[id];
      if (l) { const f=Math.exp(-dt*22); l[0]*=f; l[1]*=f; if (Math.hypot(...l)<.5) delete lag[id]; }
      q.v=lag[id] ? [q.p[0]+l[0],q.p[1]+l[1]] : q.p;
    }
    for (const b of L) if (b.down) { delete pin[b.id]; delete lag[b.id]; }
    // 影子和腳下的圈
    for (const { b, v:p } of order) { const s = U.R, mine = b.id === me; ell(x, X(p[0]) + 5 * z, Y(p[1]) + 4 * z, s * z * 1.02, s * z * .74); x.fillStyle = "rgba(35,8,2,.4)"; x.fill(); ell(x, X(p[0]), Y(p[1]), s * z, s * z * TILT); x.fillStyle = shade(hue[b.id], -.1).replace("rgb", "rgba").replace(")", ",.5)"); x.fill(); x.strokeStyle = mine ? "#ffcf33" : hue[b.id]; x.lineWidth = mine ? 4 : 3; x.stroke(); }
    for (const { b, v:p } of order.sort((a,b) => a.v[1] - b.v[1])) {
      const id = b.id, sp = b.ghost ? 0 : Math.hypot(b.vx, b.vy);
      if (!still) sq[id] = (sq[id] || 0) * .0004 ** dt;
      if (Math.abs(sq[id])<.01) sq[id]=0;
      if (sp > 60) face[id] = Math.atan2(b.vy, b.vx);
      if (sp > 330 && fx.emit(30)) fx.add({ x: X(p[0]), y: Y(p[1]) + 2, s: 5 + Math.random() * 4, c: "#fff6dc", l: .3 });
      if (b.ghost) x.globalAlpha=.4;
      else if (b.safe) x.globalAlpha=fx.calm ? .65 : .65+.32*Math.sin(T*24);
      // 被撞的杯身往受力方向彈 0.17 秒再回來，腳下的圈不動；閃白 0.09 秒。
      const hit=blink[id], age=hit ? now-hit.at : 1e9, hop=!fx.calm && age<170 ? 11*z*Math.sin(Math.PI*Math.sqrt(age/170)) : 0;
      const PX=X(p[0])+(hop && hit.x*hop), PY=Y(p[1])+8*z+(hop && hit.y*hop), look={ sq: sq[id], lean: fx.calm ? 0 : clamp(b.vx / 2600, -.3, .3), f: face[id], hurt: sq[id] > .2 };
      cup(x, id, PX, PY, look); x.globalAlpha=1;
      if (age<90) white(x, id, PX, PY, look, .9*(1-age/90));
    }
    for(const {b,v:p} of order) if(b.id===me) {
      ell(x,X(p[0]),Y(p[1]),U.R*z,U.R*z*TILT);
      out(x,6,INK); out(x,3.5,U.ready(b) ? "#ffcf33" : "#c79557");
    }
    falling(false); fx.draw(x); x.restore();
    const used=[],self=G.w?.b[me];
    if(!e.see && !e.c.over){
      const wait=self?Math.max(0,self.down ? backAt-T : 0,self.wait,Math.log(Math.hypot(self.vx,self.vy)/210)/U.FRIC):0;
      walkKeys(x,W,H,stick,"衝",wait,used,!!self?.down);
    }
    feed = feed.filter(q => (q.l -= dt) > 0);
    const f = feed[0];
    let title = G.w?.extra ? "同分縮桌，先落桌輸" : left<=U.LAST ? "桌面縮小" : "按衝撞人";
    if (f) {
      if (f.by == null) title = name(f.id)+" 掉下桌 −1";
      else if (g.A && team(f.by)===team(f.id)) title = name(f.id)+" 掉下桌 −1";
      else title = name(f.by)+" +1　"+name(f.id)+" −1";
    }
    if (e.live() && left>U.MATCH-.55) title="開打";
    labels(x,W,H,L.map(b=>{
      const p=order.find(q=>q.b===b)?.v || [b.x,b.y];
      return {id:b.id,tm:b.tm,x:X(p[0])+o[0],y:Y(p[1])+o[1],r:U.R*z,down:b.down,up:clamp(126*z,(H+32)*.16,(H+32)*.24),score:U.score(b)};
    }),left,title,used);
    window.App && window.probe?.({ now, v: Object.fromEntries(order.map(q => [q.b.id, q.v])), o, sq, blink, z, me: G.w && pan(me), op: order.filter(q => q.b.id !== me).map(q => [q.b.id, ...q.p]), err: G.err, shots: 0, down: G.w?.b[me]?.down }); } };
}
const sumoFloor = () => sprite("sfloor", 300, 240, x => { x.fillStyle = "#3a2218"; x.fillRect(-150, -120, 300, 240); const r = rng(8); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const l = (i + j) % 2, b = l ? [120, 92, 68] : [86, 58, 42]; x.fillStyle = `rgb(${b.map(q => q + (r() - .5) * 10 | 0)})`; rr(x, -148 + i * 150, -118 + j * 120, 146, 116, 7); x.fill(); x.fillStyle = "rgba(255,255,255,.06)"; rr(x, -144 + i * 150, -114 + j * 120, 138, 7, 3); x.fill(); } for (let i = 0; i < 60; i++) { ell(x, -150 + r() * 300, -120 + r() * 240, 1 + r() * 2, 1 + r()); x.fillStyle = `rgba(${r() < .5 ? "20,8,4" : "240,215,180"},.25)`; x.fill(); } }, 1.5);

// ═════ 酒蟲大戰 ═════ 場地是一鍋鴛鴦鍋
function snake(e) {
  const fx=e.fx, me=e.me, buf=[], play=new Playout(67), C=N.SZ/2, P=new Worm();
  const cam={x:C,y:C,z:1}, pot=potTex(), hue={}, ahd={};
  let want=null, drag=null, released, T=0, notice, streak;
  // 還沒推過之前，圓盤先擺在左下角等拇指。
  const home=()=>want==null && {x:96,y:e.H-96,dx:0,dy:0};
  const ids=[...(e.g.order || e.c.ids), ...Object.keys(e.g.cpu || {})];
  const mineIndex=ids.indexOf(me);
  ids.forEach((id,i)=>{
    if (e.g.A) hue[id]=sideOf(e.g,id) ? "#ef402c" : "#2188e1";
    else hue[id]=id===me ? "#ffcd35" : HUES[i===2 && mineIndex>=0 ? mineIndex : i];
  });
  const shields=new Map(), bites=new Map(), pops=[];
  // 小：吃酒滴、剛碰到。中：撞鍋邊、沒掉節。大：敵我相撞掉節。
  const BLOW=[null,
    {stop:50,shake:3,fade:.2,n:6,v:210,push:10,sound:"hit",buzz:28},
    {stop:120,shake:8,fade:.36,n:24,v:300,push:18,sound:"ko",buzz:[80,40,100]}];
  const hold={at:-1e9,ms:0,until:0}, quake={at:-1e9,v:0,fade:1};
  const lit=new Map(), bumps=new Map(), shown=new Map(), slips=new Map(), ate=new Map(), flashes=[];
  let brushed=-1e9;
  // 停格、震動、手機震動都只給當事人。半秒內只停一次，連撞也不會一直卡。
  const strike=level=>{
    const b=BLOW[level], now=performance.now();
    sfx(b.sound); buzz(b.buzz);
    if (fx.calm) return;
    Object.assign(quake,{at:now,v:b.shake,fade:b.fade});
    if (now-hold.at<500) return;
    hold.at=now; hold.ms=e.freeze=b.stop;
  };
  // 整條閃白面積大，一秒最多三次，留一次給自己。
  const flash=(id,own)=>{
    const now=performance.now();
    while (flashes.length && now-flashes[0]>=1000) flashes.shift();
    if (flashes[flashes.length-1]!==now) {
      if (flashes.length>=(own ? 3 : 2)) return;
      flashes.push(now);
    }
    lit.set(id,now+90);
  };
  // 只改畫出來的位置：停格時留在原地，放開後追上，被撞的人彈一下。碰撞仍用真的座標。
  const pose=(id,pts,a,now)=>{
    const old=shown.get(id);
    if (old && now<hold.until) return old;
    if (old && hold.until && !slips.has(id)) {
      const dx=old.pts[0][0]-pts[0][0], dy=old.pts[0][1]-pts[0][1];
      slips.set(id,Math.hypot(dx,dy)<60 ? [dx,dy] : [0,0]);
    }
    const slip=slips.get(id), bump=bumps.get(id);
    let dx=0,dy=0;
    if (slip) { const u=Math.max(0,1-(now-hold.until)/90); dx=slip[0]*u; dy=slip[1]*u; }
    if (bump && now>=bump.at) {
      const u=(now-bump.at)/180;
      if (u>=1) bumps.delete(id);
      else { const v=bump.push*Math.sin(u*Math.PI); dx+=bump.x*v; dy+=bump.y*v; }
    }
    const next={a,pts:dx || dy ? pts.map((p,i)=>i<8 ? [p[0]+dx*(1-i/8),p[1]+dy*(1-i/8)] : p) : pts};
    shown.set(id,next);
    return next;
  };
  const friend=id=>id===me || !e.see && e.g.A && sideOf(e.g,id)===sideOf(e.g,me);
  const apply = m => {
    if (m.k !== "snake") return;
    const prev=buf[buf.length-1];
    if (prev && m.at<=prev.at) return;
    play.push(m.at, performance.now()); play.echo(e.sess.lag || 1);
    buf.push(m); if (buf.length>20) buf.shift();
    const s=m.s.find(q=>q[0]===me);
    const say=(text,color,drop,priority=false)=>{
      if (!priority && notice?.until>T) return;
      notice={text,color,drop,until:T+(priority?1.1:1)};
    };
    if (s) P.sync(s,performance.now());
    const mine=m.e.find(v=>v[0]==="die" && v[1]===me);
    let level=0, won=false;
    for (const v of m.e) {
      if (v[0]==="eat") {
        const f=prev?.f.find(q=>q[0]===v[2]), early=v[1]===me && ate.has(v[2]);
        if (!early) {
          bites.set(v[1],T);
          if (f && !fx.calm) pops.push({f,t:T});
        }
        ate.delete(v[2]);
        if (v[1]===me) {
          if (!early) { sfx("eat"); buzz(8); }
          // 連著吃就累加成同一個數字，停口才收掉。
          if (!(streak?.until>T)) streak={gain:0,from:T};
          streak.gain+=v[3] ?? f?.[3] ?? 1;
          streak.until=T+.9;
        }
        continue;
      }
      if (v[0]!=="die") continue;
      shields.set(v[1],m.tm+N.SHIELD);
      const [,id,by,X,Y]=v, old=prev?.s.find(q=>q[0]===id);
      const lost=v[6] ?? Math.floor((old?.[5] || 0)/2);
      const head=v[8] ?? m.e.some(q=>q[0]==="die" && q[1]===by && q[2]===id);
      const cx=v[9] ?? X, cy=v[10] ?? Y;
      const own=id===me || by===me, tier=own && by!=="pot" && lost ? 2 : 1, b=BLOW[tier];
      if (own) level=Math.max(level,tier);
      fx.contact(cx,cy,18);
      flash(id,own);
      if (!fx.calm) {
        fx.burst(cx,cy,b.n,{c:[hue[id] || "#fff","#fff3dc"],v:b.v,l:.32,s:8});
        fx.ring(cx,cy,tier>1 ? 80 : 52,"#fff",.28,6);
        // 鍋邊往鍋心彈，撞到人往反方向彈。停格放開才開始。
        const dx=by==="pot" ? C-X : X-cx, dy=by==="pot" ? C-Y : Y-cy, d=Math.hypot(dx,dy);
        if (d) bumps.set(id,{x:dx/d,y:dy/d,push:b.push,at:performance.now()+(own ? b.stop : 0)});
      }
      if (id===me) {
        streak=null;
        const what=by==="pot"?"撞到鍋邊":head?"和"+e.c.raw(by)+"對撞":"撞到"+e.c.raw(by)+"的身體";
        say(what+(lost?"，少 "+lost+" 節":"，剩 1 節"),"#ad2416",null,true);
      } else if (!mine && by===me) {
        say(e.c.raw(id)+"撞到你的身體，"+(v[7]?"掉 "+lost+" 節在旁邊":lost?"少 "+lost+" 節":"沒掉節"),"#106439",v[7],true);
        won=true;
      } else if (!e.see && e.g.A && !mine && sideOf(e.g,id)===sideOf(e.g,me)) say("隊友"+e.c.raw(id)+"少 "+lost+" 節","#862918");
    }
    // 撞擊聲先響，才不會被叮一聲搶走音量。
    if (level) strike(level);
    if (won) sfx("coin");
    const rows=m.s.filter(q=>!e.g.cpu?.[q[0]]);
    m.liveScore=e.g.A ? [0,1].map(i=>rows.reduce((n,q)=>n+(sideOf(e.g,q[0])===i?q[9]:0),0)) : rows.map(q=>[q[0],q[9]]);
  };
  const pt=v=>{
    const b=e.el.getBoundingClientRect();
    return [v.clientX-b.left,v.clientY-b.top];
  };
  e.on("pointerdown",v=>{
    if (drag || e.see) return;
    v.preventDefault();
    e.el.setPointerCapture(v.pointerId);
    const [x,y]=pt(v);
    released=null;
    drag={id:v.pointerId,x,y,dx:0,dy:0};
  });
  e.on("pointermove",v=>{
    if (drag?.id!==v.pointerId) return;
    const [x,y]=pt(v);
    want=stickAngle(drag,x,y) ?? want;
    drag.dx=x-drag.x;
    drag.dy=y-drag.y;
  });
  const up=v=>{ if (drag?.id===v.pointerId) {
    released={...drag,t:T};
    drag=null;
  } };
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) e.on(type,up);
  const kd = v => { const k = { ArrowUp: -1.571, KeyW: -1.571, ArrowDown: 1.571, KeyS: 1.571, ArrowLeft: 3.1416, KeyA: 3.1416, ArrowRight: 0, KeyD: 0 }[v.code]; if (k !== undefined) want=k; }; addEventListener("keydown", kd);
  const lengthOf=id=>buf[buf.length-1].s.find(row=>row[0]===id)?.[9] ?? N.START;
  const tags = [], heads = [], faces=[]; let behind;
  const body = (x, pts, col, w, id, a, z, W, H, safe, white) => { if (pts.length < 2) pts.push(pts[0]);
    // 整條在畫面外才略過繪製，碰撞仍用完整座標。
    const dx = W/(2*z)+85, dy = H/(2*z)+85;
    if (Math.abs(pts[0][0]-cam.x) > dx || Math.abs(pts[0][1]-cam.y) > dy) {
      const sx = Math.sign(pts[0][0]-cam.x), sy = Math.sign(pts[0][1]-cam.y);
      if (pts.every(p => (p[0]-cam.x)*sx > dx) || pts.every(p => (p[1]-cam.y)*sy > dy)) return;
    }
    const line = (lw, c, dy = 0) => { x.strokeStyle = c; x.lineWidth = lw; x.lineCap = x.lineJoin = "round"; x.beginPath(); x.moveTo(pts[0][0], pts[0][1] + dy); for (let i = 1; i < pts.length - 1; i++) x.quadraticCurveTo(pts[i][0], pts[i][1] + dy, (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2 + dy); x.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1] + dy); x.stroke(); };
    x.globalAlpha=safe && !white ? .42 : 1;
    const mine=id===me;
    line(w*2+(mine ? 10 : 4),mine ? "#7a360c" : shade(col,-.58));
    if (mine && e.g.A) line(w*2+6,"#ffe260");
    line(w*2,col);
    if (!mine) line(w*1.25,shade(col,.2),-w*.2);
    line(w*.38,"#fff7d980",-w*.56);
    const age=T-bites.get(id);
    if (age<.28 && !fx.calm) {
      const p=pts[Math.min(pts.length-1,1+Math.floor(age*10))],r=w*(1+.52*Math.sin(age/.28*Math.PI));
      ell(x,p[0],p[1],r,r); x.fillStyle=col; x.fill(); out(x,3,"#ffe16f");
    }
    x.globalAlpha=1;
    faces.push({pts,a,col,w,id,safe,white});
  };
  const face=(x,{pts,a,col,w,id,safe,white},z,W,H,time,opening)=>{
    const left=shields.get(id)-time;
    const blink=safe && left>0 && left<=.6 && left%.2>.1;
    x.globalAlpha=safe && !white ? (!fx.calm && blink ? .68 : .38) : 1;
    const [X, Y] = pts[0]; x.save(); x.translate(X, Y); x.rotate(a); ell(x, N.FACE_OFFSET, 0, N.FACE-1.5, N.FACE-1.5); x.fillStyle = rg(x, 5, -6, 2, w * 1.5, shade(col, .42), col); x.fill(); out(x, 3, shade(col, -.62)); for (const s of [-1, 1]) { ell(x, 9, s * 8.5, 7, 7.4); x.fillStyle = "#fff"; x.fill(); out(x, 2, shade(col, -.62)); ell(x, 11.500, s * 8.5, 3.7, 4.2); x.fillStyle = "#160a06"; x.fill(); ell(x, 13, s * 8.5 - 1.6, 1.4, 1.4); x.fillStyle = "#fff"; x.fill(); ell(x, 2, s * 14, 4, 2.7); x.fillStyle = "rgba(255,120,110,.75)"; x.fill(); }
    ell(x,N.MOUTH,0,3,5); x.fillStyle="#722112"; x.fill();
    x.restore();
    x.globalAlpha=1;
    if (id===me && !e.see) {
      ell(x,X,Y,N.HR+10,N.HR+10);
      out(x,6,INK); out(x,3,"#ffcf33");
    }
    // 白圈從撞到那刻開始縮，縮完就會再撞到。
    if (safe && left>0) {
      x.beginPath();
      x.arc(X,Y,33,-Math.PI/2,TAU*clamp(left/N.SHIELD,0,1)-Math.PI/2);
      out(x,7,"#742312"); out(x,4,"#fff9ce");
    }
    const mine = id === me, h = e.tv ? 20 : mine ? 16 : 13, name = (mine && !e.see ? opening ? "你·"+e.c.raw(id) : "你" : e.c.raw(id))+" "+lengthOf(id);
    const gx = (X-cam.x)*z + W/2, gy = (Y-cam.y)*z + H/2;
    if (gx < 0 || gx > W || gy < 0 || gy > H) return;
    const gap = Math.max(w*z*1.3,mine ? 29*z : 0) + h;
    heads.push({id,gx,gy,name,h,mine,gap});
    tags.push({x:gx,y:gy,w:N.FACE*z,h:N.FACE*z});
  };
  return { off: [e.sess.on("w", apply)], end() { removeEventListener("keydown", kd); pot.width=0; potC=null; }, step(x, dt, W, H) {
    T += dt; const L = buf[buf.length - 1], go = e.live(); if (P.alive && go && L && L.tm<N.LIMIT) { const m = P.step(want, e.raw || dt, performance.now(), N.radiusAt(L.tm)); if (m) e.sess.live(m); }
    const tv=e.see || e.tv, opening=e.g.ph==="count", k=fx.calm ? 1 : 1-.001**dt;
    const all=tv || opening;
    const base=tv ? Math.min(W,H-52)/(2*N.radiusAt(L?.tm || 0)+90) :
      opening && L?.s.length===2 ? .84 : opening ? Math.min((W-170)/1100,(H-122)/1100,.51) : Math.max(W/1530,H/920);
    if (all) { cam.x=C; cam.y=opening && !tv ? C : C-18/base; cam.z=base; }
    else if (P.on) {
      cam.x=lerp(cam.x,C+.6*(P.x-C),k);
      cam.y=lerp(cam.y,C+.84*(P.y-C),k);
      cam.z=lerp(cam.z,base,k);
    }
    const shock=(performance.now()-quake.at)/1000/quake.fade;
    fx.sh=shock<1 ? quake.v*(1-shock)**2 : 0;
    const z=cam.z,o=fx.off();
    x.fillStyle = "#2b1a12"; x.fillRect(0, 0, W, H); x.save(); x.translate(W / 2 + o[0], H / 2 + o[1]); x.scale(z, z); x.translate(-cam.x, -cam.y); x.drawImage(pot, C - 940, C - 940, 1880, 1880); if (!L) { x.restore(); return; }
    if (!fx.calm) for (let i = 0; i < 26; i++) { const p = (T * .5 + i * .37) % 1, a = i * 2.4, r = 60 + (i * 137) % 690; ell(x, C + Math.cos(a) * r, C + Math.sin(a) * r, 6 + p * 15, 5 + p * 13); x.strokeStyle = `rgba(255,255,255,${(1 - p) * .35})`; x.lineWidth = 3; x.stroke(); }
    const R = N.radiusAt(L.tm + clamp((e.sess.now() - L.at) / 1000,0,.15)); { x.beginPath(); x.arc(C, C, 960, 0, TAU); x.arc(C, C, R, 0, TAU, true); x.fillStyle = "rgba(24,7,3,.66)"; x.fill(); for (const [w, c] of [[20, "#3a4046"], [11, "#df3821"], [4, "#ffffff"]]) { x.beginPath(); x.arc(C, C, R + 8, 0, TAU); x.strokeStyle = c; x.lineWidth = w; x.stroke(); } }
    const drop = v => sprite("drop" + v, 44, 44, q => { ell(q, 0, 11, 10, 4); q.fillStyle = "rgba(30,6,0,.3)"; q.fill(); const s = v > 1 ? 1.3 : 1; q.beginPath(); q.moveTo(0, -14 * s); q.bezierCurveTo(4 * s, -6 * s, 10 * s, -1 * s, 10 * s, 5 * s); q.arc(0, 5 * s, 10 * s, 0, Math.PI); q.bezierCurveTo(-10 * s, -1 * s, -4 * s, -6 * s, 0, -14 * s); q.fillStyle = rg(q, -3, 0, 1, 17, "#fff2b8", "#ffc02e", "#d9820a"); q.fill(); out(q, 3.5, "#542608"); ell(q, -3.5 * s, 3 * s, 2.4 * s, 3.8 * s, .3); q.fillStyle = "rgba(255,255,255,.85)"; q.fill(); });
    const now = performance.now(), tp = play.time(now, e.raw || dt), { a: Aa, b: B, k: q } = between(buf, tp), bods = [], lead = P.alive && !e.see ? clamp((play.ahead(now) - tp) / 1000, 0, .26) : 0;
    tags.length = 0;
    if (released && T-released.t>=.38) released=null;
    const pad=drag || released;
    if (!e.see) tags.push({x:W/2,y:H-19,w:142,h:21});
    tags.push({x:26,y:26,w:26,h:26});
    if (opening) tags.push({x:W/2,y:H/2,w:52,h:27});
    else tags.push({x:W/2,y:22,w:e.g.A ? 158 : 92,h:22});
    if (notice?.until>T) tags.push({x:W/2,y:63,w:nameWidth(notice.text,18)/2+14,h:18});
    for (const s of [...B.s].sort((a, b) => (a[0] === me) - (b[0] === me))) { if (!s[4] && !s[7]) continue; const a = Aa.s.find(v => v[0] === s[0]) || s, mine = s[0] === me && P.on; const pts = [mine ? [P.x, P.y] : [lerp(a[1], s[1], q), lerp(a[2], s[2], q)]]; let ha = mine ? (!go && want != null ? want : P.a) : N.turnTo(a[3], s[3], 9 * q);
      // 別人的頭往前推到伺服器現在的位置，切到面前時看到的才是真的位置
      if (!mine && s[4] && go) { const m = ahd[s[0]] ||= { w: 0, l: 0 }, f = 1 - Math.exp(-(e.raw || dt) * 12), gap = (B.at - Aa.at) / 1000; m.w += ((gap > 0 ? clamp(Math.atan2(Math.sin(s[3] - a[3]), Math.cos(s[3] - a[3])) / gap, -N.TURN, N.TURN) * .5 : 0) - m.w) * f; m.l += (lead - m.l) * f; let [hx, hy] = pts[0]; for (let i = 0; i < 4; i++) { const t = m.l / 4; ha += m.w * t; hx += Math.cos(ha) * N.SPD * t; hy += Math.sin(ha) * N.SPD * t; pts.unshift([hx, hy]); } if (window.HS) { const o = HS[s[0]]; if (o) HD.push(Math.hypot(hx - o[0], hy - o[1]) / Math.max(.008, e.raw || dt) / 60); HS[s[0]] = [hx, hy]; } }
      const latest=L.s.find(row=>row[0]===s[0]) || s; const b = mine ? latest[6] : s[6]; for (let j = 0; j < b.length; j += 2) { const d = Math.hypot(b[j] - pts[0][0], b[j + 1] - pts[0][1]); if (pts.length > 1 && mine || d > 13) pts.push([b[j], b[j + 1]]); }
      const id=s[0],safe=!!latest[7] || L.ghosts?.includes(id);
      bods.push({id,pts,friend:safe || friend(id)});
      const p=pose(id,pts,ha,now), white=now<lit.get(id);
      body(x,p.pts,white ? "#ffffff" : hue[id] || HUES[0],N.HR,id,p.a,z,W,H,safe,white);
    }
    if (hold.ms) { hold.until=now+hold.ms; hold.ms=0; slips.clear(); }
    else if (hold.until && now-hold.until>90) { hold.until=0; slips.clear(); }
    // 臉碰到酒滴當格就咬，不等裁判。比裁判的範圍小一點，節數仍等裁判。
    if (go && P.alive && !P.hit && L.tm<N.LIMIT && L.s.find(q=>q[0]===me)?.[4]) {
      const X=P.x+Math.cos(P.a)*N.FACE_OFFSET, Y=P.y+Math.sin(P.a)*N.FACE_OFFSET, r=N.FACE-1.5;
      for (const f of L.f) if (Math.abs(f[1]-X)<r && (f[1]-X)**2+(f[2]-Y)**2<r*r && !ate.has(f[0])) {
        ate.set(f[0],now); bites.set(me,T);
        if (!fx.calm) { pops.push({f,t:T}); fx.burst(f[1],f[2],3,{c:"#ffcf33",v:120,l:.22,s:5}); }
        sfx("eat"); buzz(8);
      }
    }
    if (ate.size>60) for (const [id,t] of ate) if (now-t>3000) ate.delete(id);
    for (const f of L.f) if (!(now-ate.get(f[0])<900)) put(x,drop(f[3]),f[1],f[2],fx.calm ? 1 : 1+Math.sin(T*6+f[0])*.08);
    for (let i=pops.length-1;i>=0;i--) {
      const {f,t}=pops[i],u=(T-t)/.19;
      if (u>=1) pops.splice(i,1);
      else put(x,drop(f[3]),f[1],f[2]-24*u,1+.5*Math.sin(u*Math.PI),0,1-u);
    }
    const tm=L.tm+clamp((e.sess.now()-L.at)/1000,0,.15);
    for (const f of faces) face(x,f,z,W,H,tm,opening);
    faces.length=0;
    for (let j=heads.length-1;j>=0;j--) {
      const {id,gx,gy,name,h,mine,gap}=heads[j];
      const half=nameWidth(name,h)/2+(mine?7:3);
      let tag;
      if (mine) {
        let dx=0,dy=-gap;
        if (!opening) {
          // 自己的牌掛在頭的後面，前進方向的酒滴和對手才不會被擋住。
          const pts=bods.find(b=>b.id===id)?.pts, tail=pts?.[Math.min(3,pts.length-1)];
          const u=tail ? pts[0][0]-tail[0] : 0, v=tail ? pts[0][1]-tail[1] : 0, n=Math.hypot(u,v);
          if (n>1) { const c=-u/n, d=-v/n, far=N.FACE*z+8+Math.abs(c)*half+Math.abs(d)*13; dx=c*far; dy=d*far; }
          const m=fx.calm || !behind ? 1 : 1-.0005**dt;
          behind ||= [dx,dy]; behind[0]=lerp(behind[0],dx,m); behind[1]=lerp(behind[1],dy,m);
          [dx,dy]=behind;
        }
        tag={x:clamp(gx+dx,half,W-half),y:clamp(gy+dy,14,H-14),w:half,h:13};
      } else {
        // 名字固定在頭上，靠得再近也看得到。
        tag={x:clamp(gx,half,W-half),y:Math.max(h,gy-gap),w:half,h:h/2+2}; tags.push(tag);
      }
      if (mine) tags.push(tag);
      if (mine) {
        if (streak?.until>T && L.tm<N.LIMIT) {
          const t=streak.until-T, rise=fx.calm ? 0 : Math.min(1,(T-streak.from)*5)*9;
          const text="+"+streak.gain, w=nameWidth(text,18)+12, side=tag.x+half+w+2>W ? -1 : 1;
          const px=tag.x+side*(half+w/2+2), py=tag.y+4-rise;
          tags.push({x:px,y:py,w:w/2,h:13});
          const u=cam.x+(px-W/2)/z,v=cam.y+(py-H/2)/z;
          const covered=heads.some(q=>!q.mine && Math.abs(q.gx-px)<w/2+N.FACE*z && Math.abs(q.gy-py)<13+N.FACE*z);
          x.globalAlpha=Math.min(covered ? .45 : 1,t*6);
          rr(x,u-w/2/z,v-13/z,w/z,26/z,7/z);
          x.fillStyle="#0b5936"; x.fill();
          label(x,text,u,v,18,"#fff7ce",{w:900,f:BODY},1/z);
          x.globalAlpha=1;
        }
      }
      if (tag) label(x,name,cam.x+(tag.x-W/2)/z,cam.y+(tag.y-H/2)/z,h,mine?"#ffdf67":"#fff3dc",{w:900,f:BODY,o:INK,lw:3},1/z);
    }
    const overPad=pad && heads.some(q=>(q.gx-pad.x)**2+(q.gy-pad.y)**2<72**2);
    heads.length=0;
    if (go && P.alive && L.tm<N.LIMIT) {
      const m=P.touch(bods,R,me,now);
      if (m) {
        e.sess.live(m);
        // 剛碰到先給白光和輕聲，扣多少等裁判。沒收到會一直重送，只響一次。
        if (now-brushed>700) fx.glance(P.x,P.y,true);
        brushed=now;
        hold.until=0; slips.clear();
      }
    }
    const dropAt=notice?.until>T && notice.drop && L.f.find(f=>f[0]===notice.drop);
    if (dropAt) {
      ell(x,dropAt[1],dropAt[2],23,23); out(x,6,"#11653c"); out(x,2,"#fff7dd");
      arrows(x,[{x:dropAt[1],y:dropAt[2]-35,angle:Math.PI/2,color:"#86f6a4"}]);
    }
    fx.draw(x); x.restore();
    e.risk?.(L.liveScore);
    const my=L.s.find(s=>s[0]===me), left=Math.max(0,N.LIMIT-L.tm);
    const score=my && !e.see ? "    "+my[9]+" 節" : "";
    const sums=L.liveScore;
    const text=opening ? (countSeconds("snake",e.g,e.sess.now()) || "開打")+"" : (e.g.A ? "藍 "+sums[0]+"：紅 "+sums[1]+"    " : "")+Math.ceil(left)+" 秒"+score;
    const size=opening ? 34 : e.tv ? 26 : 20, width=nameWidth(text,size)+32;
    const y=opening ? H/2 : 14+size/2;
    rr(x,(W-width)/2,y-size/2-8,width,size+16,10); x.fillStyle="#671e12"; x.fill();
    label(x,text,W/2,y,size,"#ffda58",{w:900,f:BODY});
    e.feel.clock(left);
    if (notice?.until>T && left>0) {
      const w=Math.min(W-32,nameWidth(notice.text,18)+28);
      rr(x,(W-w)/2,47,w,32,9); x.fillStyle=notice.color; x.fill();
      label(x,notice.text,W/2,63,18,"#fff5df",{w:900,f:BODY},Math.min(1,(w-18)/nameWidth(notice.text,18)));
    }
    const rest=!pad && home();
    if (!e.see && left>0 && my && (pad || rest)) {
      const {x:X,y:Y}=pad || rest;
      // 等拇指時，圓心的黃點自己繞圈，看得出是用推的。
      const dx=pad ? pad.dx : 20*(fx.calm ? 1 : Math.cos(T*3)), dy=pad ? pad.dy : fx.calm ? 0 : 20*Math.sin(T*3);
      const fade=drag || rest ? 1 : Math.max(0,1-(T-pad.t)/.38);
      x.globalAlpha=fade*(rest ? .55 : overPad ? .12 : .32);
      ell(x,X,Y,STICK,STICK); x.fillStyle="#411f13"; x.fill(); out(x,3,"#fff3dc");
      x.globalAlpha=fade*(rest ? .9 : overPad ? .22 : .56);
      ell(x,X+dx,Y+dy,13,13); x.fillStyle="#ffcf33"; x.fill();
      x.globalAlpha=1;
    }
  } };
}
let potC; function potTex() { if (potC) return potC; const c = potC = document.createElement("canvas"); c.width = c.height = 1500; const x = c.getContext("2d"), r = rng(31); x.scale(1500 / 1880, 1500 / 1880); x.translate(940, 940); ell(x, 0, 20, 900, 900); x.fillStyle = "rgba(0,0,0,.35)"; x.fill(); for (const [q, ...s] of [[898, "#eef1f3", "#8f979e", "#dfe4e8"], [872, "#9aa2a9", "#5f676e", "#aab2b8"], [842, "#6c747b", "#3f464c", "#7f878e"]]) { ell(x, 0, 0, q, q); x.fillStyle = lg(x, -q, -q, q, q, ...s); x.fill(); } x.save(); ell(x, 0, 0, 816, 816); x.clip(); const half = red => { x.beginPath(); x.moveTo(0, -830); x.bezierCurveTo(420, -420, -420, 420, 0, 830); if (red) { x.lineTo(-900, 900); x.lineTo(-900, -900); } else { x.lineTo(900, 900); x.lineTo(900, -900); } x.closePath(); }; half(1); x.fillStyle = rg(x, -330, -60, 40, 900, "#e2502a", "#c2331a", "#94200f"); x.fill(); half(0); x.fillStyle = rg(x, 330, 60, 40, 900, "#fbeccb", "#efd6a4", "#d3b078"); x.fill(); for (let i = 0; i < 330; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 800, X = Math.cos(a) * q, Y = Math.sin(a) * q, red = X < Math.sin(Y / 830 * Math.PI) * -120; ell(x, X, Y, 5 + r() * 25, 4 + r() * 19); x.fillStyle = red ? `rgba(255,${150 + r() * 60 | 0},70,${.1 + r() * .22})` : `rgba(255,252,232,${.14 + r() * .28})`; x.fill(); if (r() < .4) { x.strokeStyle = red ? "rgba(255,215,130,.35)" : "rgba(255,255,255,.6)"; x.lineWidth = 2; x.stroke(); } } const bits = [(X, Y, a) => { x.save(); x.translate(X, Y); x.rotate(a); x.beginPath(); x.moveTo(-34, 0); x.quadraticCurveTo(-4, -17, 34, -6); x.quadraticCurveTo(4, 15, -34, 0); x.fillStyle = "#b81a12"; x.fill(); out(x, 3, "#6a0c07"); x.restore(); }, (X, Y, a) => { for (let i = 0; i < 4; i++) { ell(x, X + Math.cos(a + i * 1.7) * 24, Y + Math.sin(a + i * 1.7) * 24, 10, 8, a); x.strokeStyle = "#3f8f3f"; x.lineWidth = 5; x.stroke(); } }, (X, Y, a) => { x.save(); x.translate(X, Y); x.rotate(a); ell(x, 0, 0, 38, 33); x.fillStyle = rg(x, -8, -9, 4, 40, "#b27a48", "#7c4a25"); x.fill(); out(x, 3.5, "#4b2a12"); x.strokeStyle = "#f3dfbd"; x.lineWidth = 7; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(-20, 0); x.lineTo(20, 0); x.stroke(); x.rotate(1.047); } x.restore(); }, (X, Y, a) => { x.save(); x.translate(X, Y); x.rotate(a); rr(x, -29, -23, 58, 46, 9); x.fillStyle = "#fffaf0"; x.fill(); out(x, 3, "#cdb68a"); x.fillStyle = "rgba(200,170,110,.25)"; rr(x, -29, 9, 58, 14, 7); x.fill(); x.restore(); }]; x.globalAlpha = .82; for (let i = 0; i < 54; i++) { const a = r() * TAU, q = 90 + Math.sqrt(r()) * 660; bits[r() * 4 | 0](Math.cos(a) * q, Math.sin(a) * q, r() * TAU); } x.globalAlpha = 1; const g = x.createRadialGradient(0, 0, 560, 0, 0, 820); g.addColorStop(0, "rgba(40,8,0,0)"); g.addColorStop(1, "rgba(40,8,0,.5)"); x.fillStyle = g; x.fillRect(-900, -900, 1800, 1800); x.restore(); return c; }

// ═════ 醉步回家 ═════
function run(e) {
  const fx = e.fx, local = e.c.local, limit = local ? 15 : 25;
  let r, paused=-1;
  let blockedUntil=0;
  const taps=[];
  function resume() {
    paused=e.g.pausedMs || 0;
    r=runnerState(e.seed,local ? e.g.ids.indexOf(e.me) : 0);
    taps.length=0;
    for (const t of e.g.resumeJumps || []) if (tapRun(r,t)) taps.push(t);
  }
  resume();
  const actor=e.see ? null : e.who(e.me,"side");
  const runners=new Map(e.g.ids.map(id=>[id,{pass:-2}]));
  const lanes=[null,null,null,null];
  const shirts=["#ffcc36","#f4623e","#72d7ed","#31c499","#ffa488","#7dc060","#ffd583","#e57892","#75a9ff","#f4efcf","#ee9434","#54cdc8"];
  const shirt=id=>shirts[e.g.ids.indexOf(id)] || shirts[0];
  let lead="兩隊平手";
  let T = 0, sent = -1, score, started, falls = 0, heard = -1;
  const liveTie=d=>{ const m=runMarks(d); return runTie(m.falls,m.good,m.cm); };
  const endTie=id=>{ const f=e.c.final; return runTie(f?.falls?.[id],f?.good?.[id],f?.cm?.[id]); };
  const clock = () => Math.min(limit,Math.max(T,(e.sess.now()-(local ? started : e.g.since+paused))/1000));
  const send = () => {
    sent = T;
    e.sess.send({t:"pos",course:e.seed,tap:taps[taps.length-1],taps,gap:paused,end:+(T>=limit),d:runPos(r)});
  };
  const jump = v => {
    v.preventDefault();
    if (!e.live() || e.see || score != null) return;
    const t = clock();
    if (t >= limit) return;
    if (!tapRun(r,t)) { blockedUntil=t+.22; return; }
    blockedUntil=0;
    taps.push(t);
    if (!local) { send(); sent = t; }
  };
  e.on("pointerdown", jump);
  const kd = v => { if (["Space", "ArrowUp", "KeyW"].includes(v.code) && !v.repeat) jump(v); };
  addEventListener("keydown", kd);
  const street = sprite("street", 1200, 520, streetArt, 1.5), far = sprite("skyline", 900, 300, skyArt, 1.5);
  return { position:()=>runPos(r), score: () => score ?? r.n, start() { started = e.sess.now(); },
    end() { removeEventListener("keydown", kd); }, step(x,dt,W,H) {
    const gy = local ? H*.72 : e.g.ids.length===2 ? H*.67 : Math.min(H*.69,H-Math.min(226,Math.max(168,H*.37))), px = W*.23, k = Math.min((gy-56)/263,W/510,1.12), go = e.live();
    if ((e.g.pausedMs || 0)!==paused) { resume(); T=0; sent=-1; score=null; }
    if (go && score == null && !e.see) {
      if (started == null) started = e.sess.now();
      T = clock();
      advanceRun(r,T);
      if (r.falls !== falls) {
        falls = r.falls;
        if (r.down) { sfx("crash"); buzz(70); }
      }
      if (heard !== r.jump && r.jump <= T) {
        heard = r.jump;
        if (r.y) sfx("jump");
      }
      if (!local && T-sent >= .21) send();
      if (T >= limit) {
        score = r.n;
        if (local) e.finish([r.n,e.seed,taps,r.falls]);
        else send();
      }
    }
    if (e.see && e.g.ph === "play") T = clock();
    const final = e.c.final?.top;
    if (final) { advanceRun(r,limit); score = final.find(row => row[0] === e.me)?.[1] ?? score; T = limit; }
    if (go && !final) e.feel.clock?.(limit-T);
    const peers = [], meters = {};
    let rank = 1;
    meters[e.me] = r.moved ? r.n : 0;
    if (!local) for (const id of e.g.ids) {
      if (id===e.me || !here(e.c,id)) continue;
      const q = e.pos[id]?.d;
      if (e.c.S.bench?.includes(id)) continue;
      if (!q && T>0 && !final) continue;
      const state = q || [0,0,0,0,0,0], moved = state[5] == null || !!state[5];
      const p = runners.get(id);
      if (p.q!==state) {
        p.q=state;
        p.at=T;
        p.d=state[3] ?? state[0]*50;
      }
      const estimate=p.d+(state[2]?0:Math.min(.24,T-p.at)*480);
      const dist=!e.see && Math.abs(estimate-r.d)<1 ? r.d : estimate;
      meters[id]=moved ? state[0] : 0;
      if (moved !== r.moved ? moved : meters[id]>r.n || meters[id]===r.n && liveTie(state)>liveTie(runPos(r))) rank++;
      peers.push({id,q:state,d:dist,p});
    }
    if (final) {
      for (const [id,n] of final) meters[id]=n;
      for (const p of peers) p.d=meters[p.id]*50;
      const {noJump={}}=e.c.final;
      rank=1+final.filter(([id,n])=>!!noJump[id]!==!!noJump[e.me] ? !noJump[id] :
        n>score || n===score && endTie(id)>endTie(e.me)).length;
    }
    const fallCount=id=>e.c.final?.falls?.[id] ?? e.pos[id]?.d?.[4] ?? 0;
    const goodCount=id=>e.c.final ? e.c.final.good?.[id] || 0 : runMarks(e.pos[id]?.d).good;
    const extra=id=>e.c.final ? endTie(id) : liveTie(e.pos[id]?.d);
    if (e.see) peers.sort((a,b)=>meters[b.id]-meters[a.id] || extra(b.id)-extra(a.id));
    else peers.sort((a,b)=>b.d-a.d);
    const d = e.see ? peers[0]?.d || 0 : final ? score*50 : r.d, y = r.y;
    const slow = fx.calm ? 0 : clamp(T-limit+3,0,1);
    const sprint = !final && r.boost && T>=r.land && T<r.land+.55;
    const obs = r.road;
    const o = fx.off(); x.save(); x.translate(o[0], o[1]); x.fillStyle = lg(x, 0, 0, 0, gy, "#15204a", "#4a3470", "#c2604e"); x.fillRect(-30, -30, W + 60, H + 60); ell(x, W * .78, H * .17, 40, 40); x.fillStyle = "#fff0c2"; x.fill(); ell(x, W * .78 + 10, H * .17 - 7, 7, 6); x.fillStyle = "rgba(210,180,120,.5)"; x.fill(); ell(x, W * .78 - 13, H * .17 + 9, 10, 8); x.fill(); const rs = rng(4); for (let i = 0; i < 34; i++) { x.fillStyle = `rgba(255,250,225,${.3 + Math.sin(T * 2 + i) * .25})`; ell(x, rs() * W, rs() * H * .34, 1.4, 1.4); x.fill(); }
    const tile = (s, f, yb, z) => { const w = s.W * z; for (let X = -(((fx.calm?0:pan) * f) % w); X < W + 10; X += w - .5) x.drawImage(s, X, yb - s.H * z, w, s.H * z); };
    const pan=d-slow*Math.max(0,T-limit+3)*230;
    tile(far, .12, gy - 90, 1); tile(street, .55, gy + 1, Math.min(1.05, gy * .79 / 520));
    x.fillStyle = lg(x, 0, gy, 0, H, "#8d8177", "#574c47"); x.fillRect(-30, gy, W + 60, 34); for (let X = -(d % 62) - 62; X < W + 62; X += 62) { x.fillStyle = "rgba(40,25,20,.35)"; x.fillRect(X, gy, 3, 34); } x.fillStyle = "rgba(255,240,210,.4)"; x.fillRect(-30, gy, W + 60, 4); x.fillStyle = "#c8321f"; x.fillRect(-30, gy + 34, W + 60, 11); for (let X = -(d % 80) - 80; X < W + 80; X += 80) { x.fillStyle = "#f6efe0"; x.fillRect(X, gy + 34, 40, 11); } x.fillStyle = lg(x, 0, gy + 45, 0, H, "#38323a", "#1d191f"); x.fillRect(-30, gy + 45, W + 60, H); x.fillStyle = "#766958"; for (let X = -(d * 1.15 % 170) - 170; X < W + 170; X += 170) { x.beginPath(); x.moveTo(X, gy + 58); x.lineTo(X + 88, gy + 58); x.lineTo(X + 80, gy + 65); x.lineTo(X - 10, gy + 65); x.fill(); }
    for (const q of obs) {
      const X = px + (q.x - d) * k;
      if (X < -90 || X > W + 90) continue;
      if (q.t==="sign") {
        const bottom=gy+6-154*k;
        x.fillStyle="#ffcd67"; x.fillRect(X-2,0,4,bottom-42*k);
        rr(x,X-46*k,bottom-46*k,92*k,46*k,6*k); x.fillStyle="#ac2816"; x.fill();
        label(x,"熱炒",X,bottom-23*k,29*k,"#fff2c6");
        continue;
      }
      ell(x, X, gy + 9, q.w * .55 * k, 6); x.fillStyle = "rgba(15,5,5,.4)"; x.fill();
      const s = OB[q.t], size=q.t==="moto"?k*q.w/88:k; put(x, sprite("ob" + q.t, 120, 110, s), X, gy + 6 - 47 * size, size); if (q.t === "cat") { x.strokeStyle = "#2c2430"; x.lineWidth = 6 * k; x.lineCap = "round"; x.beginPath(); x.moveTo(X - 18 * k, gy - 6 * k); x.quadraticCurveTo(X - 34 * k, gy - 18 * k, X - (28 + Math.sin(fx.calm ? 0 : T * 5) * 7) * k, gy - 40 * k); x.stroke(); } }
    const team = id => e.g.tms?.[id] ?? (e.g.A?.includes(id)?0:e.g.B?.includes(id)?1:-1);
    const colors = ["#59baff","#ff5545","#46dc89"];
    const ring = (id,X,Y,w) => {
      if (team(id)<0) return;
      ell(x,X,Y,w,w*.26); x.lineWidth=3; x.strokeStyle=colors[team(id)]; x.stroke();
    };
    if (e.see && peers.length) {
      // 轉播主跑道跟著領先者，只讀已送達的動作。
      const {id,q}=peers[0];
      ring(id,px,gy+9,30*k);
      drunk(x,px,gy+6-q[1]*k,k,fx.calm?0:T,0,q[1]>0,q[2] ? .24 : 0,null,e.face(id),shirt(id));
    } else if (!e.see) {
      ell(x,px,gy+9,27*k,7); x.fillStyle = "rgba(15,5,5,.42)"; x.fill();
      ring(e.me,px,gy+9,30*k);
      if (sprint) {
        if (!fx.calm) for(let i=0;i<5;i++) {
          x.fillStyle=i%2?"#fff1bd":"#ffce35";
          x.fillRect(px-26*k-(T*660+i*17)%52,gy-(19+i*11+y)*k,-26,3);
        }
        const callY=H<450 ? 72 : 126;
        rr(x,W/2-55,callY-16,110,32,8); x.fillStyle="#ab2216"; x.fill();
        label(x,"好跳"+(r.streak>1?" ×"+r.streak:""),W/2,callY,21,"#ffdf52");
      }
      if (!final) {
        ell(x,px,gy+10,31*k,8*k);
        x.lineWidth=2; x.strokeStyle="#ffdc58"; x.stroke();
      }
      const tilt = !r.down ? 0 : fx.calm ? .25 : Math.min(.24-r.down,r.down)*2;
      drunk(x,px,gy+6-y*k,k,fx.calm || r.down ? 0 : T-Math.max(0,T-limit+3)*.55,0,y>0,tilt,actor,e.face(e.me),shirt(e.me),sprint && !fx.calm);
    }
    fx.draw(x); x.restore();
    // 同距離也分列，換人只用已停留一秒半的空位。
    const front=peers.filter(a=>a.d>d+1).slice(-2), back=peers.filter(a=>a.d<d-1).slice(0,2);
    const near=e.see ? peers.slice(0,4) : front.concat(back);
    if (!e.see) for (const a of peers) if (near.length<4 && Math.abs(a.d-d)<=1) near.push(a);
    for (let i=0;i<4;i++) {
      const old=lanes[i];
      if (old && (T-old.since>=1.5 || !here(e.c,old.id)) && !near.some(a=>a.id===old.id)) lanes[i]=null;
    }
    for (const a of near) {
      const i=lanes.findIndex(v=>!v);
      if(i>=0 && !lanes.some(v=>v?.id===a.id)) lanes[i]={id:a.id,since:T};
    }
    const visible=lanes.filter(Boolean);
    const row=(H-gy-27-(e.tv?48:0))/Math.max(e.g.ids.length===2?1:2,visible.length), base=e.see ? W*.65 : px;
    let scale=.28;
    for (const a of peers) if (lanes.some(v=>v?.id===a.id) && a.d!==d) {
      scale=Math.min(scale,(a.d<d?base-20:W-base-20)/Math.abs(a.d-d));
    }
    if (!local) {
      x.fillStyle="#302b30"; x.fillRect(0,gy+22,W,H-gy);
      x.fillStyle="#ffda83"; x.fillRect(0,gy+22,W,2);
      x.fillStyle="#625854";
      for (let X=-(fx.calm?0:d*.6%105);X<W;X+=105) x.fillRect(X,gy+19,52,3);
    }
    for (let i=0;i<visible.length;i++) {
      const a=peers.find(v=>v.id===visible[i].id);
      if (!a) continue;
      const {id,p,q}=a, delta=a.d-d, side=Math.abs(delta)>12?Math.sign(delta):0;
      if (!e.see && side && p.side && p.side!==side) { p.pass=T; p.direction=side; }
      if (side) p.side=side;
      const hot=!final && T-p.pass<1.05, pop=hot && !fx.calm ? Math.sin(Math.min(1,(T-p.pass)*2.6)*Math.PI) : 0;
      const Y=gy+25+row*(i+.5), X=base+delta*scale;
      x.fillStyle="#494045"; x.fillRect(0,Y+row/2-1,W,1);
      const z=Math.min(e.see ? .72 : k*.9,(row-4)/110);
      const floor=Y+Math.min(32,row*.36);
      ring(id,X,floor,16);
      const down=q[2], lean=down ? Math.min(.44,z)*42 : 0;
      const body=down ? clamp(X,lean+4,W-lean-4) : X;
      drunk(x,body-lean,floor-(down ? row*.22 : fx.calm ? 0 : q[1]*.03),down ? Math.min(.44,z) : z,fx.calm?0:T,0,q[1]>0,down ? .24 : 0,null,e.face(id),shirt(id));
      const tag=fitName(e.c.raw(id),Math.min(122,W/2-110),e.tv?20:15);
      const diff=meters[id]-meters[e.me];
      const note=e.see || final?meters[id]+" 公尺":!q[5] && q[5]!==undefined?"未跳":
        !diff?(q[4]!==r.falls?"摔 "+q[4]+" 次":runMarks(q).good!==r.good?"好跳 "+runMarks(q).good+" 次":"並肩"):(diff>0?"+":"")+diff+" 公尺";
      const w=tag.width+84, edge=down ? lean+7 : 22, left=body+w+edge<W ? body+edge : Math.max(2,body-edge-w);
      const h=Math.min(36,row*.84);
      x.fillStyle=colors[team(id)] || shirt(id); x.fillRect(left+4,Y-8,3,16);
      drawName(x,tag,left+14+tag.width/2,Y-pop*3,hot?"#ffda45":"#fff5db",INK);
      label(x,note,left+w-35,Y,13,"#ffda75",{w:800,f:BODY});
    }
    const gap = Math.min(W*.25,132), mid = W/2, size = Math.min(23,W/19);
    const split=local || e.see;
    rr(x,mid-gap*(split?1.45:1),8,gap*(split?2.9:2),40,10); x.fillStyle="#481e13"; x.fill();
    const stat = (v,X,col) => label(x,v,X,28,size,col,{w:900,f:BODY});
    stat(Math.ceil(limit-T)+" 秒",mid-gap*(split?1:.5),limit-T<=3?"#ffda40":"#fff3dc");
    const distance=e.see ? (meters[peers[0]?.id] ?? 0) : score ?? (r.moved?Math.floor(d/50):0);
    stat(distance+" 公尺",mid+(split?0:gap*.5),"#ffcf33");
    if (!e.see && !local) {
      const text=final ? "第 "+rank+" 名" : !go ? "點一下跳" : r.down ? "摔倒" :
        blockedUntil>T && y ? "等落地" : !r.moved ? "點一下跳" : "摔 "+r.falls+" 次";
      rr(x,W-121,8,113,40,10); x.fillStyle=r.down?"#a42111":"#481e13"; x.fill();
      label(x,text,W-64,28,18,"#fff2d8",{w:900,f:BODY});
    }
    if(split) stat(e.see ? "領先" : local ? "第 "+(e.g.ids.indexOf(e.me)+1)+" 棒" : "第 "+rank+" 名",mid+gap,"#fff3dc");
    if(e.g.A && (local || e.see)) {
      const totals=e.c.final?.sc?.length ? e.c.final.sc : [e.g.A,e.g.B].map(ids=>{
        const live=ids.filter(id=>meters[id]!=null);
        return live.length?live.reduce((sum,id)=>sum+meters[id],0):null;
      });
      if (!totals.includes(null)) {
        lead=totals.map((v,i)=>teamName(e.c.S,i)+" "+v).join("　");
      }
      const mine=team(e.me);
      rr(x,6,53,164,44,9); x.fillStyle="#481e13"; x.fill();
      label(x,mine<0?"全隊總距離":(local?e.c.raw(e.me):"你")+"是"+teamName(e.c.S,mine),88,65,14,mine===1?"#ff9184":mine===0?"#89ceff":"#ffda75",{w:900,f:BODY});
      label(x,lead,88,85,15,"#fff3dc",{w:900,f:BODY});
    }
    if(e.see && !peers.length && T>0) label(x,"等大家起跑",mid,H*.72,25,"#fff3dc");
    if(e.see && !local && peers.length) {
      const first=final?.[0]?.[0] ?? peers[0].id, face=e.face(first);
      const second=final?.[1]?.[0] ?? peers[1]?.id, next=meters[second];
      const fewer=fallCount(second)-fallCount(first), cleaner=goodCount(first)-goodCount(second);
      const ahead=Math.max(0,meters[first]-(next ?? meters[first]));
      rr(x,W-172,53,166,44,9);x.fillStyle="#481e13";x.fill();
      if(face)x.drawImage(face,W-170,55,40,40);
      drawName(x,fitName(e.c.raw(first),116,14),W-71,66,"#fff2d8");
      label(x,!second?"起跑":ahead?"領先 "+ahead+" 公尺":fewer>0?"少摔 "+fewer+" 次":!fewer && cleaner>0?"好跳多 "+cleaner+" 次":final && extra(first)>extra(second)?"多幾公分":"並列領先",W-71,85,14,"#ffce42",{w:900,f:BODY});
    }
  } };
}
function drunk(x, X, Y, k, t, sq, air, dead, A, face, color, rush) { x.save(); x.translate(X, Y); x.scale(k * (1 + sq * .5), k * (1 - sq)); if (dead) x.rotate(Math.min(1.45, dead * 6)); else x.rotate(rush ? .24 : air ? -.12 : Math.sin(t * 5) * .1); if (A) A.draw(x, 0, 2, 138, { a: 0, ph: air ? 1.4 : t * 13, m: 1 }); else {
    if(face) {
      x.save(); x.beginPath(); x.rect(-25,-103,72,53); x.clip();
      x.drawImage(face,-14,-101,50,68); x.restore();
    } else { ell(x,8,-65,19,20); x.fillStyle="#ffcb94"; x.fill(); }
    for (const side of [-1,1]) {
      const foot = side*(air ? 19 : t ? Math.sin(t*15)*20 : 14);
      x.beginPath(); x.moveTo(side*5,-28); x.lineTo(foot*.5+5,-17); x.lineTo(foot,-6);
      x.strokeStyle="#86614e"; x.lineWidth=9; x.lineCap="round"; x.stroke();
      ell(x,foot+3,-5,9,5); x.fillStyle="#fff3dc"; x.fill();
    }
    rr(x,-12,-55,28,30,9); x.fillStyle=color; x.fill();
    const arm=air || !t ? 15 : Math.sin(t*15)*16;
    x.beginPath(); x.moveTo(1,-46); x.lineTo(arm,-34); x.lineTo(arm+11,-41);
    x.lineCap="round"; x.lineWidth=7; x.strokeStyle="#ffcb94"; x.stroke();
  }
  x.restore();
}
const OB = {
  cone(x) { x.translate(0, 47); rr(x, -22, -8, 44, 9, 3); x.fillStyle = "#c9410f"; x.fill(); out(x, 2.6); x.beginPath(); x.moveTo(-15, -8); x.lineTo(-4, -46); x.quadraticCurveTo(0, -49, 4, -46); x.lineTo(15, -8); x.closePath(); x.fillStyle = lg(x, -15, 0, 15, 0, "#d9480f", "#ff8a3c", "#e8590c"); x.fill(); out(x, 2.6); x.beginPath(); x.moveTo(-11.200, -21); x.lineTo(-7.500, -33); x.lineTo(7.500, -33); x.lineTo(11.200, -21); x.closePath(); x.fillStyle = "#fff"; x.fill(); out(x, 1.8); },
  bag(x) { x.translate(0, 47); for (const [X, w, c] of [[-10, 19, "#2f3b46"], [13, 15, "#3f4d5a"]]) { x.beginPath(); x.moveTo(X - w, 0); x.quadraticCurveTo(X - w - 5, -25, X - 4, -29); x.quadraticCurveTo(X - 7, -37, X - 1, -36); x.quadraticCurveTo(X + 6, -38, X + 4, -29); x.quadraticCurveTo(X + w + 5, -23, X + w, 0); x.closePath(); x.fillStyle = rg(x, X - 5, -20, 2, 29, shade(c, .35), c); x.fill(); out(x, 2.6, "#10161c"); x.beginPath(); x.moveTo(X - 9, -20); x.quadraticCurveTo(X - 13, -12, X - 11, -5); out(x, 2, "rgba(255,255,255,.4)"); } },
  moto(x) { x.translate(0, 47); for (const X of [-30, 31]) { ell(x, X, -12, 13, 13); x.fillStyle = "#1d1a1c"; x.fill(); out(x, 2.6, "#0c0a0b"); ell(x, X, -12, 6.500, 6.500); x.fillStyle = "#c3c9ce"; x.fill(); } x.beginPath(); x.moveTo(-42, -25); x.quadraticCurveTo(-36, -44, -14, -40); x.lineTo(6, -40); x.lineTo(10, -20); x.lineTo(20, -20); x.lineTo(27, -57); x.lineTo(37, -54); x.lineTo(37, -26); x.quadraticCurveTo(45, -22, 44, -14); x.lineTo(24, -12); x.lineTo(-16, -11); x.quadraticCurveTo(-24, -25, -42, -25); x.fillStyle = lg(x, 0, -56, 0, -8, "#4fc0d8", "#1c7f9a"); x.fill(); out(x, 2.8, "#0c3944"); rr(x, -36, -49, 43, 11, 5); x.fillStyle = "#4b2a1c"; x.fill(); out(x, 2.6); x.beginPath(); x.moveTo(24, -61); x.lineTo(38, -66); out(x, 4.500); ell(x, 39, -47, 5, 6); x.fillStyle = "#ffe9a0"; x.fill(); out(x, 2); ell(x, -43, -31, 3.500, 5); x.fillStyle = "#e0321f"; x.fill(); out(x, 1.8); },
  cat(x) { x.translate(0, 47); x.fillStyle = "#3b313f"; x.beginPath(); x.moveTo(-19, 0); x.quadraticCurveTo(-23, -22, -2, -23); x.lineTo(14, -20); x.lineTo(16, 0); x.closePath(); x.fill(); out(x, 2.6, "#17111a"); x.beginPath(); x.moveTo(1, -24); x.lineTo(2, -41); x.lineTo(11, -34); x.lineTo(17, -34); x.lineTo(26, -41); x.lineTo(26, -21); x.quadraticCurveTo(14, -9, 1, -24); x.fill(); out(x, 2.6, "#17111a"); for (const X of [9, 20]) { ell(x, X, -26, 3.300, 4); x.fillStyle = "#ffe05a"; x.fill(); ell(x, X, -26, 1.1, 3.4); x.fillStyle = "#17111a"; x.fill(); } ell(x, 14.500, -20, 1.8, 1.3); x.fillStyle = "#ff9b9b"; x.fill(); },
};
function skyArt(x) { x.translate(-450, 150); const r = rng(77); for (let i = 0; i < 26; i++) { const X = i * 35, w = 34 + r() * 20, h = 70 + r() * 150; x.fillStyle = i % 2 ? "#33285c" : "#3d2f68"; x.fillRect(X % 880, -h, w, h); for (let b = 0; b < h / 17; b++) for (let a = 0; a < 3; a++) if (r() < .38) { x.fillStyle = r() < .7 ? "rgba(255,214,130,.8)" : "rgba(160,215,255,.6)"; x.fillRect(X % 880 + 6 + a * 10, -h + 9 + b * 16, 5, 7); } } x.fillStyle = "#2a2150"; const X = 640; x.fillRect(X - 14, -230, 28, 230); for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(X - 13, -200 + i * 23); x.lineTo(X - 19, -222 + i * 23); x.lineTo(X + 19, -222 + i * 23); x.lineTo(X + 13, -200 + i * 23); x.fill(); } x.fillRect(X - 5, -262, 10, 40); x.fillRect(X - 1.500, -292, 3, 40); }
function streetArt(x) { x.translate(-600, 260); const r = rng(9), S = [["熱炒一百", "#d5261c", "#ffe9b0"], ["檳榔", "#1f8a5b", "#f6ffd8"], ["鹹酥雞", "#f0a51a", "#5a1408"], ["麻辣鍋", "#a5140d", "#ffd23f"], ["卡拉OK", "#4a3aa8", "#ffd6f0"], ["豆漿大王", "#1d6aa8", "#fff3dc"]], w = 200; S.forEach(([n, bg, fg], i) => { const X = i * w, wall = ["#b98d6c", "#9a8f86", "#c2a078", "#a47862", "#8d8a94", "#b9a58c"][i]; x.fillStyle = lg(x, 0, -500, 0, 0, shade(wall, -.38), wall); x.fillRect(X, -500 + i % 3 * 26, w, 500); x.fillStyle = "rgba(30,14,10,.3)"; x.fillRect(X + w - 5, -500 + i % 3 * 26, 5, 500); for (let f = 0; f < 2; f++) { const Y = -452 + f * 108 + i % 3 * 18; for (let a = 0; a < 2; a++) { const lit = r() < .55, WX = X + 20 + a * 88; x.fillStyle = lit ? lg(x, 0, Y, 0, Y + 68, "#ffe9a8", "#f0ae4e") : "#3c4560"; x.fillRect(WX, Y, 70, 68); x.strokeStyle = "#4a2e22"; x.lineWidth = 4; x.strokeRect(WX, Y, 70, 68); x.lineWidth = 1.7; for (let q = 1; q < 7; q++) { x.beginPath(); x.moveTo(WX + q * 10, Y); x.lineTo(WX + q * 10, Y + 68); x.stroke(); } if (r() < .5) { x.fillStyle = "#d4d8d8"; rr(x, WX + 14, Y + 72, 42, 24, 3); x.fill(); x.strokeStyle = "#5e6466"; x.lineWidth = 2; x.stroke(); ell(x, WX + 28, Y + 84, 8.500, 8.500); x.stroke(); } } } x.fillStyle = "#2b1a14"; x.fillRect(X, -214, w, 214); const in1 = x.createRadialGradient(X + 100, -120, 10, X + 100, -90, 130); in1.addColorStop(0, "#ffdf96"); in1.addColorStop(1, "#a5531e"); x.fillStyle = in1; x.fillRect(X + 18, -168, w - 36, 168); x.fillStyle = "rgba(70,25,10,.75)"; for (let q = 0; q < 3; q++) { const PX = X + 45 + q * 48 + r() * 12; ell(x, PX, -78, 12, 13); x.fill(); rr(x, PX - 17, -66, 34, 66, 12); x.fill(); } x.fillStyle = "#7a4526"; x.fillRect(X + 18, -36, w - 36, 36); x.fillStyle = "#9c6038"; x.fillRect(X + 18, -40, w - 36, 7); x.fillStyle = shade(wall, -.25); x.fillRect(X, -214, 18, 214); x.fillRect(X + w - 18, -214, 18, 214); for (let q = 0; q < 10; q++) { x.fillStyle = q % 2 ? "#fff3dc" : bg; x.beginPath(); x.moveTo(X + q * 20, -186); x.lineTo(X + q * 20 + 20, -186); x.lineTo(X + q * 20 + 20, -164); x.arc(X + q * 20 + 10, -164, 10, 0, Math.PI); x.fill(); } x.save(); x.shadowColor = bg; x.shadowBlur = 26; x.fillStyle = bg; rr(x, X + 6, -240, w - 12, 56, 7); x.fill(); x.restore(); x.strokeStyle = shade(fg, -.15).startsWith("rgb") ? fg : fg; x.lineWidth = 3; rr(x, X + 11, -235, w - 22, 46, 5); x.stroke(); txt(x, n, X + w / 2, -211, n.length > 4 ? 32 : 40, fg); if (i % 2) { x.save(); x.fillStyle = "#e0321f"; x.shadowColor = "#ff5a30"; x.shadowBlur = 24; for (const q of [38, w - 38]) { ell(x, X + q, -140, 14, 17); x.fill(); } x.restore(); for (const q of [38, w - 38]) { x.fillStyle = "#ffcf33"; x.fillRect(X + q - 7, -159, 14, 4); x.fillRect(X + q - 7, -125, 14, 4); } } }); x.strokeStyle = "#1c1216"; x.lineWidth = 3; for (let q = 0; q < 3; q++) { x.beginPath(); x.moveTo(0, -335 + q * 14); x.quadraticCurveTo(300, -296 + q * 14, 600, -335 + q * 14); x.quadraticCurveTo(900, -296 + q * 14, 1200, -335 + q * 14); x.stroke(); } x.fillStyle = "#5e5450"; x.fillRect(592, -372, 15, 372); x.fillRect(566, -352, 67, 9); for (let q = 0; q < 5; q++) { x.fillStyle = q % 2 ? "#17110e" : "#ffcf33"; x.fillRect(592, -92 + q * 12, 15, 12); } }

// ═════ 打蟑螂 ═════ 武器是藍白拖
function roach(e) {
  const fx=e.fx,LEN=15,L=bugs(e.seed,e.g.seed);
  let t=0,n=0,slap=[],stain=[],sent=0,fin=0,pop=0,T=0;
  let hits=0, cats=0, width=0, height=0, zoom=1;
  const visible=[], pets=[];
  const sole=[[0,-66],[15,-62],[25,-50],[30,-30],[27,18],[27,48],[23,59],[14,64],[0,66]];
  sole.push(...sole.slice(1,-1).reverse().map(([x,y])=>[-x,y]));
  // 鞋底先裁在場內，再轉入昆蟲的繪圖座標。
  function contact(poly,p,cat) {
    const c=Math.cos(p[2]),s=Math.sin(p[2]);
    const local=poly.map(([x,y])=>[(c*(x-p[0])+s*(y-p[1]))/zoom,(c*(y-p[1])-s*(x-p[0]))/zoom]);
    function body(cx,rx,ry) {
      let u,v,inside=true;
      for(let i=0;i<=local.length;i++) {
        const q=local[i%local.length];
        const x=(q[0]/1.12-cx)/rx,y=q[1]/(1.12*ry);
        if(i) {
          const a=x-u,b=y-v,t=clamp(-(u*a+v*b)/(a*a+b*b||1),0,1);
          if((u+t*a)**2+(v+t*b)**2<=1) return true;
          if(u*y-v*x<0) inside=false;
        }
        u=x; v=y;
      }
      return inside;
    }
    if(cat) return body(-6,32,17)||body(30,17,17);
    if(body(-4,25,13.5)||body(15,9.5,11.5)||body(23.5,5.5,6.5)) return true;
    // 用鞋底各邊裁切腳與觸角線段。
    function touches(x,y,X,Y) {
      let lo=0,hi=1;
      for(let i=0;i<local.length;i++) {
        const a=local[i],b=local[(i+1)%local.length],dx=b[0]-a[0],dy=b[1]-a[1];
        const u=dx*(y-a[1])-dy*(x-a[0]),v=dx*(Y-a[1])-dy*(X-a[0]);
        if(u<0 && v<0) return false;
        if(u<0) lo=Math.max(lo,u/(u-v));
        if(v<0) hi=Math.min(hi,u/(u-v));
        if(lo>hi) return false;
      }
      return true;
    }
    return limbs(null,touches);
  }
  function limbs(x,test) {
    function stroke(a,b,c,d,f,h) {
      if(test) return test(a,b,c,d)||test(c,d,f,h);
      x.beginPath(); x.moveTo(a,b); x.lineTo(c,d); x.lineTo(f,h); x.stroke();
    }
    for(const s of [-1,1]) {
      if(stroke(22,s*3,37,s*11,47,s*23)) return true;
      for(let i=0;i<3;i++) {
        const q=Math.sin(T*34+i*2+s)*6;
        if(stroke(12-i*11,s*9,17-i*15+q*.6,s*19,19-i*21+q,s*26)) return true;
      }
    }
    return false;
  }
  function clip(poly,axis,edge,sign) {
    const out=[];
    let a=poly[poly.length-1];
    for(const b of poly) {
      const u=sign*(a[axis]-edge),v=sign*(b[axis]-edge);
      if((u<0)!==(v<0)) out.push([lerp(a[0],b[0],u/(u-v)),lerp(a[1],b[1],u/(u-v))]);
      if(v>=0) out.push(b);
      a=b;
    }
    return out;
  }
  // 身體與命中區同步隨可玩面積縮放。
  const scale=(W,H)=>Math.sqrt(W*Math.max(1,H-100)/(375*453));
  const at = (b, W, H, s = t) => { const q = (s - b.at) * b.sp, y0 = 104 / H, Y = v => y0 + v * (1 - y0 - .04), wob = Math.sin(s * b.w + b.ph) * b.am, pad=b.kind==="cat"?.12:0, len=1+pad*2; let X, Yy, ax, ay; if (b.side === 0) { X = -pad + q * len; Yy = Y(lerp(b.u, b.v, q)) + wob; ax = 1; ay = (b.v - b.u) * .7; } else if (b.side === 1) { X = 1+pad - q * len; Yy = Y(lerp(b.u, b.v, q)) + wob; ax = -1; ay = (b.v - b.u) * .7; } else { X = lerp(b.u, b.v, q) + wob; Yy = Y(b.side === 2 ? -pad + q*len : 1+pad - q*len); ax = (b.v - b.u) * .5; ay = b.side === 2 ? 1 : -1; } return [X * W, Yy * H, Math.atan2(ay * H, ax * W) + Math.cos(s * b.w + b.ph) * .35, q > 1]; };
  // 店貓出場前先挑和蟲重疊最少的路線，走進來就走完，不會中途消失或冒出來。
  function route(W,H) {
    const z=scale(W,H), ready=[];
    for(const b of L) {
      if(b.dead) continue;
      if(b.kind!=="cat" || b.entered) { ready.push(b); continue; }
      const p=b.plan ||= [b.side,b.u,b.v], end=b.at+1/b.sp;
      const others=[...ready,...L.filter(q=>q.kind==="bug" && !q.dead && q.at>b.at)].filter(q=>q.at<end && q.at+1/q.sp>b.at);
      let best,least=Infinity;
      for(let i=0;i<32 && least>0;i++) {
        b.side=(p[0]+i)%4; b.u=.12+(p[1]-.12+i*.29)%.76; b.v=.12+(p[2]-.12+i*.47)%.76;
        let cost=0;
        for(let s=b.at;s<end && cost<least;s+=.06) {
          const [X,Y]=at(b,W,H,s);
          for(const q of others) {
            if(s<q.at) continue;
            const o=at(q,W,H,s);
            if(!o[3]) cost+=Math.max(0,1-Math.hypot(o[0]-X,o[1]-Y)/(z*(q.kind==="cat"?172:110)))**2;
          }
        }
        if(cost<least) { least=cost; best=[b.side,b.u,b.v]; }
      }
      [b.side,b.u,b.v]=best;
      ready.push(b);
    }
  }
  // 點下去和拖鞋還壓著時，打中蟲都走這裡。
  function squash(o,X,Y) {
    if(Array.isArray(fx.t)) fx.t.length=0;
    const p=o.drawn;
    e.moved=true; o.dead=t; n++; hits++; pop=1;
    fx.pop("+1",clamp(X,52,width-52),clamp(Y-36,163,height-25),"#ffda51",35);
    fx.burst(p[0], p[1], 16, { c: ["#6b3a1c", "#a5cf5a", "#d8e88a"], v: 260, l: .45, s: 7 });
    stain.push([p[0], p[1], Math.random() * 6]); sfx("squish"); e.feel.score(false);
  }
  e.on("pointerdown",v=>{
    v.preventDefault();
    if(!width || fin || !e.live() || e.elapsed()>=LEN) return;
    const box=e.el.getBoundingClientRect();
    const X=(v.clientX-box.left)*width/(box.width||width), Y=(v.clientY-box.top)*height/(box.height||height);
    if(Y<100) return;
    const shoe=sole.map(([x,y])=>[X+x*.58*zoom,Y+y*.58*zoom]);
    const poly=clip(clip(clip(clip(shoe,0,0,1),0,width,-1),1,100,1),1,height,-1);
    if(poly.length<3) return;
    let hit,best=Infinity;
    for(const o of visible) {
      if(o.dead || o.hurt) continue;
      const p=o.drawn,d=Math.hypot(p[0]-X,p[1]-Y),cat=o.kind==="cat";
      if(cat && hit?.kind==="bug" || d>=best || d>zoom*101) continue;
      if(contact(poly,p,cat)) {
        hit=o; best=d;
      }
    }
    if(Array.isArray(fx.t)) fx.t.length=0;
    // 拍到貓，拖鞋馬上拿開，露出貓的臉。
    slap.push({x:X,y:Y,l:hit?.kind==="cat"?.12:.26,poly:!hit && poly});
    const py=clamp(Y-36,163,height-25);
    if(hit) e.moved=true;
    if(!hit) {
      fx.pop("拍空",clamp(X,52,width-52),py,"#fff3dc",20);
      return sfx("land");
    }
    const o=hit;
    if(o.kind==="cat") {
      cats++; o.hurt=t;
      const loss=Math.min(n, 2); n-=loss; pop=1;
      fx.pop("打到貓"+(loss?" −"+loss:""),clamp(X,96,width-96),py,"#ff8a70",36);
      if(!fx.calm) fx.ring(o.drawn[0],o.drawn[1],80*zoom,"#f45339",.45,10);
      e.feel.impact(true);
      sfx("meow"); buzz([50,30,50]);
    } else squash(o,X,Y);
  });
  const bug = () => sprite("bug", 90, 60, x => { const c = "#7a3d1c", k = "#321407"; x.strokeStyle = k; x.lineWidth = 2.6; x.lineCap = "round"; ell(x, -4, 0, 25, 13.500); x.fillStyle = rg(x, 0, -5, 2, 27, shade(c, .5), c, shade(c, -.35)); x.fill(); out(x, 2.6, k); x.beginPath(); x.moveTo(9, -1); x.quadraticCurveTo(-10, 0, -29, 0); out(x, 1.8, k); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(6 - i * 9, s * 8); x.quadraticCurveTo(-8 - i * 9, s * 6, -24 - i * 5, s * 2.5); out(x, 1, shade(c, -.25)); } ell(x, 15, 0, 9.500, 11.500); x.fillStyle = rg(x, 16, -4, 1, 13, shade(c, .65), shade(c, .05)); x.fill(); out(x, 2.6, k); ell(x, 23.500, 0, 5.500, 6.500); x.fillStyle = shade(c, -.3); x.fill(); out(x, 2, k); for (const s of [-1, 1]) { ell(x, 25, s * 4, 2.5, 2.5); x.fillStyle = "#fff"; x.fill(); ell(x, 25.800, s * 4, 1.2, 1.2); x.fillStyle = "#111"; x.fill(); } ell(x, -7, -6, 11, 2.600, -.08); x.fillStyle = "rgba(255,255,255,.4)"; x.fill(); });
  const slip = () => sprite("slip", 90, 150, x => { x.beginPath(); for(const [a,b] of sole) x.lineTo(a,b); x.closePath(); x.fillStyle = lg(x, -30, 0, 30, 0, "#f7f9fb", "#ffffff", "#dbe3ea"); x.fill(); out(x, 3.5, "#1c3f75"); x.save(); x.clip(); x.strokeStyle = "rgba(60,100,160,.28)"; x.lineWidth = 2; for (let i = -70; i < 74; i += 8) { x.beginPath(); x.moveTo(-40, i); x.quadraticCurveTo(0, i + 5, 40, i); x.stroke(); } x.restore(); x.beginPath(); x.moveTo(-31, -12); x.quadraticCurveTo(-26, -43, 0, -45); x.quadraticCurveTo(26, -43, 31, -12); x.lineTo(27, 10); x.quadraticCurveTo(0, -17, -27, 10); x.closePath(); x.fillStyle = lg(x, 0, -45, 0, 8, "#4b93e6", "#1f5fb8"); x.fill(); out(x, 3.5, "#12335f"); x.beginPath(); x.moveTo(-20, -24); x.quadraticCurveTo(0, -38, 20, -24); out(x, 3, "rgba(255,255,255,.5)"); });
  const cat = (x, X, Y, a, h) => { x.save(); x.translate(X, Y); x.rotate(a); x.scale(1.12, 1.12); const w = Math.sin(T * 12); for (const [px, s] of [[16, -1], [16, 1], [-20, -1], [-20, 1]]) { ell(x, px + w * s * 6 * (px > 0 ? 1 : -1), s * 14, 8, 5.500); x.fillStyle = "#fff3e2"; x.fill(); out(x, 2.2); } x.beginPath(); x.moveTo(-34, 0); x.quadraticCurveTo(-54, Math.sin(T * 6) * 16, -66, Math.sin(T * 6) * 24); out(x, 12); x.beginPath(); x.moveTo(-34, 0); x.quadraticCurveTo(-54, Math.sin(T * 6) * 16, -66, Math.sin(T * 6) * 24); out(x, 7.500, "#f09a3e"); ell(x, -6, 0, 32, 17); x.fillStyle = lg(x, 0, -17, 0, 17, "#ffb866", "#e88a2c"); x.fill(); out(x, 2.8); for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(-26 + i * 11, -14); x.quadraticCurveTo(-22 + i * 11, 0, -26 + i * 11, 14); out(x, 3.500, "#c4661a"); } for (const s of [-1, 1]) { x.beginPath(); x.moveTo(21, s * 13); x.lineTo(20, s * 24); x.lineTo(32, s * 15); x.closePath(); x.fillStyle = "#f09a3e"; x.fill(); out(x, 2.4); } ell(x, 30, 0, 17, 17); x.fillStyle = rg(x, 34, -5, 2, 20, "#ffcf92", "#f09a3e"); x.fill(); out(x, 2.8); ell(x, 41, 0, 6, 8); x.fillStyle = "#fff3e2"; x.fill(); for (const s of [-1, 1]) { x.beginPath(); if (h) { x.moveTo(34, s * 5); x.lineTo(39, s * 8); x.lineTo(34, s * 11); } else x.arc(36, s * 8, 3, 0, TAU); if (h) out(x, 2.6); else { x.fillStyle = INK; x.fill(); } x.beginPath(); x.moveTo(43, s * 5); x.lineTo(50, s * 14); out(x, 1.3); } ell(x, 45.500, 0, 2.2, 2.6); x.fillStyle = "#f0777a"; x.fill(); x.restore(); };
  return { score: () => n, recap: () => "打中 "+hits+" 隻，誤拍 "+cats+" 次，得 "+n+" 分",
    step(x, dt, W, H) { T += dt; pop = Math.max(0, pop - dt * 5); if (e.live() && !fin) { t = e.elapsed(); e.feel.clock(LEN-t);
    if (t >= LEN) { fin = .001; e.lab = `${n} 分`; sfx("finish"); e.finish(n); } if (fin || performance.now() - sent > 300) { sent = performance.now(); e.sess.send({ t: "pos", d: [n, 0, fin ? 1 : 0] }); } } else if (fin && e.c.over) t+=dt; if(width!==W || height!==H) route(W,H); width=W; height=H; zoom=scale(W,H); x.save(); kitchen(x, W, H); kitchenTop(x,W,H); x.save(); x.beginPath(); x.rect(0,100,W,H-100); x.clip(); for (const s of stain) { x.save(); x.translate(s[0], s[1]); x.rotate(s[2]); x.globalAlpha = .6; for (const [a, b, q] of [[0, 0, 17], [15, 7, 7], [-13, 11, 8], [-9, -14, 6], [18, -10, 4]]) { ell(x, a, b, q, q * .8); x.fillStyle = "#8fa84a"; x.fill(); } x.restore(); } if (stain.length > 26) stain.shift(); x.globalAlpha = 1;
    visible.length=pets.length=0;
    for(const b of L) {
      if(t<b.at || b.dead) continue;
      const p=b.drawn=at(b,W,H);
      if(p[3]) { b.dead=t; continue; }
      const r=zoom*(b.kind==="cat"?86:54);
      if(p[0]<-r || p[0]>W+r || p[1]<100-r || p[1]>H+r) continue;
      (b.kind==="cat"?pets:visible).push(b);
    }
    // 揮空的拖鞋還清楚壓在地上，蟲鑽進來也算；貓只在點下去那一刻算。
    if(!fin && e.live()) for(const s of slap) {
      if(!s.poly || s.l<.15) continue;
      const o=visible.find(b=>!b.dead && contact(s.poly,b.drawn));
      if(o) { s.poly=null; squash(o,s.x,s.y); }
    }
    for(const b of pets) { b.entered=true; visible.push(b); }
    for(const b of visible) {
      if(b.dead) continue;
      const [X,Y,a]=b.drawn;
    x.save(); x.translate(X,Y); x.scale(zoom,zoom); x.translate(-X,-Y);
    ell(x, X, Y + 8, b.kind === "cat" ? 40 : 26, 12); x.fillStyle = "rgba(20,45,38,.28)"; x.fill(); if (b.kind === "cat") cat(x, X, Y, a, b.hurt && t - b.hurt < 1); else { x.save(); x.translate(X, Y); x.rotate(a); x.strokeStyle = "#321407"; x.lineWidth = 2.8; x.lineCap = "round"; limbs(x); x.restore(); put(x, bug(), X, Y, 1.12, a); } x.restore(); }
    for(const s of slap) put(x,slip(),s.x,s.y,.58*zoom,0,Math.min(.94,s.l*6));
    slap=slap.filter(s=>(s.l-=dt)>0);
    x.restore(); fx.draw(x); x.restore();
    head(x,W,String(n),`剩 ${Math.max(0,Math.ceil(LEN-t))} 秒`,fx.calm?0:pop);
    } };
}

// ═════ 接毛豆 ═════
function catchG(e) {
  let first = 0;
  const fx=e.fx,LEN=e.limit?.()||14,L=food(e.seed), fingers=new Map();
  let t=0,n=0,px=180,sent=0,fin=0,bad=0,hand=null,scale=1,travel=0;
  // 同一支手機重開這局才接回分數，拖過才有存檔
  const mine=()=>[e.sess.code,e.me,e.seed,e.g.since].join();
  const save=()=>{ if(!e.c?.local && !e.see && e.moved) try { sessionStorage.setItem("ht.catch",JSON.stringify([mine(),n])); } catch {} };
  if(!e.c?.local && !e.see && e.g.ph==="play") try {
    const a=JSON.parse(sessionStorage.getItem("ht.catch"));
    if(a?.[0]===mine() && Number.isSafeInteger(a[1]) && a[1]>=0) { n=a[1]; e.moved=true; }
  } catch {}
  // 倒數時先擺好位置也算出過手，盤子看得出動了就算
  const slide=dx=>{
    const next=clamp(px+dx,plateWidth,360-plateWidth);
    travel+=Math.abs(next-px);
    px=next;
    if(travel>=4) e.moved=true;
  };
  e.on("pointerdown",v=>{
    v.preventDefault();
    if(fin) return;
    fingers.set(v.pointerId,v.clientX);
    if(hand===null) hand=v.pointerId;
    try { e.el.setPointerCapture(v.pointerId); } catch {}
  });
  const move=v=>{
    if(!fingers.has(v.pointerId) || fin) return;
    const dx=v.clientX-fingers.get(v.pointerId);
    fingers.set(v.pointerId,v.clientX);
    if(hand===v.pointerId && (e.live() || e.g.ph==="count")) slide(dx/scale);
  };
  e.on("pointermove",move);
  for(const k of ["pointerup","pointercancel","lostpointercapture"]) e.on(k,v=>{
    if(k==="pointerup") move(v);
    fingers.delete(v.pointerId);
    if(hand===v.pointerId) hand=fingers.keys().next().value ?? null;
  });
  const key={},kd=v=>key[v.code]=v.type==="keydown";
  addEventListener("keydown",kd); addEventListener("keyup",kd);
  const item=kind=>sprite("pod"+kind,64,28,x=>{
    if(kind==="chili") {
      for(let i=0;i<pepper.length;i++) {
        const [a,b,r]=pepper[i];
        ell(x,a,b,r,r); x.fillStyle=i<3?"#356519":"#821b0d"; x.fill();
      }
      const red=lg(x,0,-11,0,11,"#ff9166","#eb260d","#c51c0d");
      for(let i=3;i<pepper.length;i++) {
        const [a,b,r]=pepper[i]; ell(x,a,b,r-1.4,r-1.4); x.fillStyle=red; x.fill();
      }
      x.beginPath(); x.moveTo(-17,-6); x.quadraticCurveTo(-10,-10,3,-2); out(x,2.6,"#ffdeb1");
      return;
    }
    rr(x,-podWidth,-podRadius,podWidth*2,podRadius*2,podRadius);
    x.fillStyle="#28540f"; x.fill();
    rr(x,-28,-10,56,20,10);
    x.fillStyle=lg(x,0,-10,0,10,"#d6ef70","#5c9c26"); x.fill();
    for(const a of [-16,0,16]) {
      ell(x,a,0,7,7); x.fillStyle=rg(x,a-2,-3,1,9,"#edffac","#75b434"); x.fill();
    }
  });
  const plate=()=>sprite("beanPlate",80,32,x=>{
    x.beginPath(); x.moveTo(-36,1); x.quadraticCurveTo(-24,15,0,14);
    x.quadraticCurveTo(24,15,36,1); x.fillStyle="#ffeec7"; x.fill(); out(x,2,"#24406e");
    for(let i=-2;i<=2;i++){ell(x,i*9,8-Math.abs(i),2,2); x.fillStyle="#235793"; x.fill();}
    rr(x,-plateWidth,-rimRadius,plateWidth*2,rimRadius*2,rimRadius);
    x.fillStyle="#284c86"; x.fill(); rr(x,-36,-2,72,4,2); x.fillStyle="#fff"; x.fill();
  });
  return { score: () => n, end() { removeEventListener("keydown", kd); removeEventListener("keyup", kd); }, step(x, dt, width, height) {
    const side=width>height*1.1,W=360,H=520,was=t, py=H*.81+11;
    const top=side?0:72, foot=side?0:e.g.A?80:46;
    const sy=(height-top-foot)/H;
    scale=side?Math.min(width*.56/W,sy*1.8):Math.min(width/W,sy*1.38);
    const left=(width-W*scale)/2;
    x.save(); x.fillStyle="#581f10"; x.fillRect(0,0,width,height);
    x.translate(left,top); x.scale(scale,sy);
    x.beginPath(); x.rect(0,0,W,H); x.clip();
    bad=Math.max(0,bad-dt*2.4);
    if(e.live()&&!fin) t=Math.min(LEN,e.elapsed());
    if(key.ArrowLeft || key.KeyA) slide(-(t-was)*540);
    if(key.ArrowRight || key.KeyD) slide((t-was)*540);
    const X0=px;
    if(e.live()&&!fin) {
      e.feel.clock(LEN-t);
      while(first<L.length && L[first].done) first++;
      for(let i=first;i<L.length;i++) {
        const b=L[i];
        if(t<b.at) break;
        if(b.done) continue;
        const Y=-40+(t-b.at)*b.v*H,X=b.x*W;
        if(!e.moved || !onPlate(X-X0,(Y-py)*sy/scale,b)) {
          if(Y>H+60) b.done=1;
          continue;
        }
        b.done=1; b.caught=t;
        if(Array.isArray(fx.t)) fx.t.length=0;
        if(b.kind==="chili") {
          const loss=Math.min(n, 3);
          n-=loss; bad=1;
          fx.pop(loss?"好辣！−"+loss:"好辣！",clamp(X,94,W-94),py-60,"#ffad89",32);
          fx.burst(X,py-20,12,{c:["#ff3a1c","#ffb02e","#ffe08a"],v:300,l:.4,s:8,up:140});
          sfx("spicy"); buzz([60,30,60]);
        } else {
          n++; e.feel.score(false);
          fx.pop("+1",clamp(X,40,W-40),py-52,"#fff",28);
          fx.burst(X,py-18,8,{c:["#b6e07a","#e4f6b8"],v:170,l:.35,s:6,up:90});
          sfx("combo",n);
        }
        save();
      }
      if(t>=LEN) { fin=1; e.lab=(e.moved?n:0)+" 分"; sfx("finish"); e.finish(n); }
      if(fin || performance.now()-sent>300) {
        sent=performance.now(); save(); e.sess.send({t:"pos",d:[e.moved?n:0,0,+!!fin,Math.round(px)]});
      }
    }
    shopWall(x,W,H); shopBar(x,W,H);
    x.save(); x.translate(X0,py); x.scale(1,scale/sy); put(x,plate(),0,0); x.restore();
    const unit=sy/scale; x.save(); x.scale(1,1/unit);
    for(let i=first;i<L.length;i++) {
      const b=L[i]; if(t<b.at) break;
      if(b.caught===t) {
        const [u,v,radius]=b.contact || [0,0,podRadius];
        const span=plateWidth+(b.contact?radius:podWidth);
        const dx=clamp(b.x*W-X0+u,-span,span);
        const r=radius+rimRadius, edge=Math.max(0,Math.abs(dx)-span+r);
        put(x,item(b.kind),X0+dx-u,py*unit-v-Math.sqrt(r*r-edge*edge));
      } else if(!b.done) put(x,item(b.kind),b.x*W,(-40+(t-b.at)*b.v*H)*unit);
    }
    x.restore();
    fx.draw(x);
    if(!fx.calm && bad>0){ x.fillStyle="rgba(255,50,20,"+bad*.25+")"; x.fillRect(0,0,W,H); }
    x.restore();
    const cx=side?left/2:width/2, cy=side?height*.42:24;
    label(x,(e.moved?n:0)+" 分　"+Math.ceil(LEN-t)+" 秒",cx,cy,side?26:24,LEN-t<=5?"#ffb591":"#ffcf33");
    label(x,"毛豆 +1　辣椒 −3",cx,cy+31,16,"#fff3dc",{f:BODY,w:900});
    if(side) label(x,"接毛豆",cx,cy-62,38,"#fff3dc");
    if(!e.c?.local && e.g.ph==="play") {
      let rival=null, lead=-1;
      for(const id of e.g.ids) {
        const score=e.g.v[id] ?? e.pos[id]?.d[0];
        if(id!==e.me && score>lead) { rival=id; lead=score; }
      }
      if(rival) {
        const rx=side?width-left/2:width/2, ry=side?height*.42:height-foot+13;
        const delta=(e.moved?n:0)-lead;
        const gap=delta?(delta>0?"領先":"落後")+Math.abs(delta)+" 分":"同分";
        const name=e.c.raw(rival);
        label(x,side?name:name+" "+lead+" 分　"+gap,rx,ry,side?16:14,"#ffeac6",{f:BODY,w:800});
        const other=e.pos[rival]?.d[3];
        if(Number.isFinite(other)) {
          const X=side?width-left+24+clamp(other/360,0,1)*(left-48):left+other*scale;
          put(x,plate(),X,side?ry-38:ry+18,.55);
        }
        if(side) {
          label(x,lead+" 分",rx,ry+29,22,"#ffcf33");
          label(x,gap,rx,ry+58,17,"#fff3dc",{f:BODY,w:800});
        }
      }
    }
    if(e.g.ph==="count") label(x,"左右滑動接毛豆",width/2,height*.69,23,"#fff3dc",{o:INK,lw:4});

  } };
}

// ═════ 疊蒸籠 ═════
function stack(e) {
  const w=tower(e.seed), S=w.levels, taps=[], BH=38, fx=e.fx;
  let n=0, sent=-1, dead=false, missX=0, focus, buttons=[], msg="", until=0, t=0, seen, skew=0, bill, billed=0;
  const send=()=>{
    const b=S[n], c=dead?null:basket(w,t);
    e.sess.send({t:"pos",d:[n,c?c.x:missX,+dead,b.x,b.w,c?c.v:0]});
    sent=performance.now();
  };
  const close=()=>{
    dead=true; send(); billed=performance.now();
    bill=[n,e.g.seed,taps,Math.round(t*1000)];
    e.finish(bill);
    if(!e.moved) bill=[n,e.g.seed,"idle",0];
  };
  // 時鐘校正時慢慢追上，籠子不瞬移也不倒退。
  const tick=dt=>{
    const now=e.elapsed();
    skew=seen===undefined || dt>=.2 ? 0 : skew-(now-seen-dt);
    skew-=clamp(skew,-dt*.1,dt*.1);
    seen=now;
    t=Math.max(t,Math.min(e.limit(),now+skew));
    return now;
  };
  const hit=v=>{
    v.preventDefault?.();
    if(dead) {
      const box=e.el.getBoundingClientRect();
      const b=buttons.find(b=>Math.abs(v.clientX-box.left-b.x)<b.w/2 && Math.abs(v.clientY-box.top-b.y)<23);
      if(b) focus=b.id;
      return;
    }
    if(e.see || !e.live() || v.isPrimary===false || e.elapsed()>=e.limit() || t>=e.limit()) return;
    // 新的一籠還沒畫出來，這一下不算。
    if(taps.length && t<=w.at) return;
    e.moved=true;
    const cur=dropBasket(w,t);
    taps.push(t);
    if(w.dead) {
      missX=cur.x;
      msg="偏"+(missX>S[n].x?"右":"左")+"，差 "+Math.max(1,Math.ceil(w.gap/cur.w*100))+"% 籠寬";
      e.moment("第 "+(n+1)+" 層"+msg); sfx("crash"); buzz(45); close(); return;
    }
    n++; e.feel.score(false); msg=S[n].p?"完美":"";
    until=t+.45; sfx(S[n].p?"perfect":"plate",n); send();
  };
  e.on("pointerdown",hit);
  const kd=v=>{if(v.code==="Space"&&!v.repeat) hit(v);};
  addEventListener("keydown",kd);
  const bas = (x, w, top) => { const h = BH;
    if (w < 24) {
      x.fillStyle = "#ffdb85"; x.fillRect(-w/2, 0, w, h);
      x.fillStyle = "#63360e"; x.fillRect(-w/2, 0, w, 3); return;
    } x.fillStyle = lg(x, -w / 2, 0, w / 2, 0, "#a8743a", "#e9c58a", "#d8ab68", "#94602a"); x.beginPath(); x.moveTo(-w / 2, 6); x.lineTo(-w / 2, h - 4); x.quadraticCurveTo(-w / 2, h + 6, -w / 2 + 12, h + 6); x.lineTo(w / 2 - 12, h + 6); x.quadraticCurveTo(w / 2, h + 6, w / 2, h - 4); x.lineTo(w / 2, 6); x.closePath(); x.fill(); out(x, 3, "#4f2f0e"); x.fillStyle = "rgba(90,50,14,.55)"; x.fillRect(-w / 2 + 2, 12, w - 4, 3); x.fillRect(-w / 2 + 2, h - 5, w - 4, 3); x.strokeStyle = "rgba(90,50,14,.4)"; x.lineWidth = 1.6; for (let i = -w / 2 + 11; i < w / 2 - 4; i += 13) { x.beginPath(); x.moveTo(i, 16); x.lineTo(i + 7, h - 7); x.stroke(); } ell(x, 0, 6, w / 2, Math.min(13, w * .09)); x.fillStyle = "#d9b070"; x.fill(); out(x, 3, "#4f2f0e"); ell(x, 0, 6, Math.max(2, w / 2 - 7), Math.min(9, w * .06)); x.fillStyle = "#7d5222"; x.fill(); if (top) { const c = Math.max(1, Math.floor(w / 48)); for (let i = 0; i < c; i++) { const X = (i - (c - 1) / 2) * (w - 30) / c; ell(x, X, 2, Math.min(17, w * .3), 11.500); x.fillStyle = rg(x, X - 3, -3, 1, 17, "#ffffff", "#f3e8d4"); x.fill(); out(x, 2.200, "#8a7350"); for (let k = -2; k <= 2; k++) { x.beginPath(); x.moveTo(X, -8); x.quadraticCurveTo(X + k * 4, -5, X + k * 5, 1); out(x, 1.400, "#c4af88"); } } } };
  // 只記錄收到的實際落點，漏包或舊手機不補造塔形。
  const towers = new Map();
  const value=id=>e.g.v[id]??e.pos[id]?.d[0]??0;
  // 自己看塔，別人看收到的落點，交卷後以裁判為準。
  const off=id=>e.g.off?.[id] ?? lean(id===e.me && !e.see ? S.map(b=>b.x) :
    [...(towers.get(id)?.levels || [])].sort((a,b)=>a[0]-b[0]).map(q=>q[1].x));
  const higher=(a,b)=>value(b)-value(a) || off(a)-off(b);
  function seats(x,W,H) {
    const ids=e.g.ids.filter(id=>id!==e.me);
    const cols=Math.min(W>H?6:3,ids.length), rows=Math.ceil(ids.length/cols);
    const cw=W/cols, h=H-rows*49-10;
    const live=ids.filter(id=>!(id in e.g.v));
    if(e.see || !live.includes(focus)) focus=(e.see?ids.slice():live).sort(higher)[0];
    sky(x,W,H,0,0);
    if(!e.see) label(x,"你疊了 "+n+" 層　"+msg,W/2,29,17,"#fff3dc",{o:INK,lw:4});
    buttons=ids.map((id,i)=>({id,x:(i%cols+.5)*cw,y:h+Math.floor(i/cols)*49+23,w:cw}));
    for(const b of buttons) {
      const hot=b.id===focus;
      rr(x,b.x-cw/2+3,b.y-22,cw-6,44,7); x.fillStyle=hot?"#ffcf33":"#562311"; x.fill();
      const face=e.face?.(b.id);
      if(face) x.drawImage(face,b.x-cw/2+6,b.y-16,32,32);
      drawName(x,fitName(e.c.raw(b.id),cw-46,14),b.x+16,b.y-9,hot?INK:"#fff3dc");
      label(x,value(b.id)+" 層"+(e.see || live.includes(b.id)?"":" 收籠"),b.x+16,b.y+10,e.see || live.includes(b.id)?14:12,hot?INK:"#ffcf33");
    }
    if(!focus) return;
    const count=clamp(Math.floor(value(focus)),0,110), d=e.pos[focus]?.d, levels=towers.get(focus)?.levels;
    drawName(x,fitName((e.see?"最高 ":"跟看 ")+e.c.raw(focus)+"　"+count+" 層",W-12,21),W/2,e.see?38:68,"#ffcf33");
    if(e.see && count && ids.some(id=>id!==focus && value(id)===value(focus) && off(id)!==off(focus))) label(x,tieWord("off"),W/2,64,15,"#fff3dc",{o:INK,lw:4});
    const k=Math.min(1.25,W/640,(h-100)/140);
    if(!levels || k<=0) return;
    x.save(); x.translate(W/2,Math.min(h-46*k,128+BH*k*2)); x.scale(k,k);
    for(let i=count;i>=0 && (count-i+1)*BH*k<h-125;i--) {
      const b=levels.get(i); if(!b) continue;
      x.save(); x.translate(b.x,(count-i)*BH); bas(x,b.w,i===count); x.restore();
    }
    if(d?.length===6 && !d[2] && !(focus in e.g.v)) {
      x.translate(clamp(d[1]+d[5]*Math.min(.25,(performance.now()-e.pos[focus].at)/1000),-220,220),-BH-7);
      bas(x,clamp(d[4],1,194),true);
    }
    x.restore();
  }
  function record(m) {
    const [i,,,cx,w] = m.d;
    if (!e.g.ids.includes(m.p) || m.d.length !== 6 || !Number.isInteger(i) || i<0 || i>1000 || w<=0 || w>210) return;
    if (!towers.has(m.p)) towers.set(m.p,{levels:new Map([[0,S[0]]])});
    const tower = towers.get(m.p);
    if (m.d[2] && !tower.fell) tower.fell = performance.now();
    if (!tower.levels.has(i)) tower.levels.set(i,{x:cx,w});
  }
  return { off:[e.sess.on("pos",record)], score:()=>n,crooked:off,end(){removeEventListener("keydown",kd);},
    step(x,dt,W,H) {
      // 手機時鐘偏快會早交被退，沒入帳就補交。
      if(bill && !e.c.local && !(e.me in e.g.v) && e.g.ph==="play" && performance.now()-billed>700) {
        billed=performance.now(); e.c.act("score",bill);
      }
      if(e.see || dead && !e.c.local && e.me in e.g.v) {
        if(e.sess.mode==="solo" && performance.now()-sent>200) send();
        seats(x,W,H); return;
      }
      if(e.live()&&!dead) {
        const now=tick(e.raw||dt);
        if(now>=e.limit() || !taps.length && now>=15) close();
        else if(performance.now()-sent>250) send();
      }
      const left=Math.ceil(e.limit()-t);
      e.feel.clock(left);
      const rows=Math.ceil((e.g.ids.length-1)/(W>H?6:3));
      const k=Math.min(W/640,1.22,H/365), y=Math.max(H*.47,Math.min(H*.73,H-rows*26-64*k-12)-BH*n*k);
      sky(x,W,H,0,fx.calm?0:t);
      x.save(); x.translate(W/2,y); x.scale(k,k);
      for(let i=n;i>=0;i--) {
        const y0=(n-i)*BH;
        if(y0*k>H-y) break;
        x.save(); x.translate(S[i].x,y0); bas(x,S[i].w,i===n); x.restore();
      }
      x.fillStyle="#a52817"; x.fillRect(-W/k,(n+1)*BH+5,2*W/k,H/k);
      if(!dead || w.dead) {
        x.translate(dead?missX:basket(w,t).x,-BH-7); bas(x,S[n].w,true);
      }
      x.restore();
      label(x,n+" 層　"+Math.max(0,left)+" 秒",W/2,36,29,left<=5?"#ff926e":"#ffcf33",{o:INK,lw:5});
      if(!taps.length && !dead && t>=10 && e.limit()>15) label(x,Math.ceil(15-t)+" 秒沒點就收籠",W/2,75,17,"#fff3dc",{o:INK,lw:4});
      if(!taps.length && e.live() && !dead && t<3) label(x,"對齊就點一下",W/2,75,19,"#fff3dc",{o:INK,lw:4});
      if(dead || t<until) label(x,msg,W/2,75,19,"#fff3dc",{o:INK,lw:4});
      const ids=e.g.ids.filter(i=>i!==e.me), cols=Math.min(W>H?6:3,ids.length);
      if(e.see) ids.forEach((id,i)=>{
        const a=(i%cols+.5)*W/cols, b=H-22-26*Math.floor(i/cols);
        rr(x,a-W/cols/2+3,b-12,W/cols-6,24,6); x.fillStyle="#54210f"; x.fill();
        drawName(x,fitName(e.c.raw(id)+" "+value(id)+"層",W/cols-12,14),a,b,"#fff3dc");
      });
    }
  };
}

// ═════ 拔河 ═════
// ═════ 鞭炮鬼抓人 ═════ 和大亂鬥同一套場地與走位預測
const crackS = n => sprite("crack" + n, 60, 112, x => { x.beginPath(); x.moveTo(0, -46); x.lineTo(0, 44); out(x, 4, "#7a4a12"); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { x.save(); x.translate(s * 9, -34 + i * 15); x.rotate(s * .5); rr(x, -6, -9, 12, 19, 3); x.fillStyle = lg(x, -6, 0, 6, 0, "#ff5a3c", "#c4140c"); x.fill(); out(x, 2.4, "#5c0a06"); x.fillStyle = "#ffcf33"; x.fillRect(-6, -6, 12, 3); x.restore(); } }, 2.5);
const stoolS = () => sprite("stool", 96, 100, x => {
  const A0 = "#f04a3a", B0 = "#b81c14", D0 = "#6d0d08";
  for (const [X, Y, l] of [[-25, -6, 30], [25, -6, 30], [-31, 10, 34], [31, 10, 34]]) { x.beginPath(); x.moveTo(X - 6, Y); x.lineTo(X + 6, Y); x.lineTo(X * 1.1 + 5, Y + l); x.lineTo(X * 1.1 - 5, Y + l); x.closePath(); x.fillStyle = lg(x, 0, Y, 0, Y + l, B0, D0); x.fill(); out(x, 2.8); }
  rr(x, -36, -29, 72, 50, 15); x.fillStyle = B0; x.fill(); out(x, 3.2); rr(x, -36, -35, 72, 48, 15); x.fillStyle = lg(x, -20, -35, 16, 13, "#ff7a66", A0); x.fill(); out(x, 3.2); rr(x, -28, -29, 56, 35, 10); out(x, 2.2, "rgba(255,225,210,.5)"); ell(x, 0, -11, 8, 5.6); x.fillStyle = D0; x.fill();
});
// 鞭炮鬼抓人與搶板凳共用全畫面搖桿。
export function tag(e, seat) {
  const labels = actionLabels(e);
  let destination=null, pressed=null, view=null, zoom=1, tile=null, missed=0, freeze=0, camX, camY;
  // 搶板凳帶上延遲，裁判才能從手指轉向那一刻算起。
  const send=m=>e.sess.live(seat && e.sess.lag>0 ? {...m,l:Math.round(e.sess.lag)} : m);
  const fallen=new Set();
  let phase = "go", stools = [], free = 0;
  const fx = e.fx, me = e.me, buf = [], play = new Playout(), key = {}, move = {}, late = [], feed = [], crowd = new Crowd(), map = seat ? A.SEAT_MAP : A.TAG_MAP, floor = (A.use(map), floorTex(0)), wallS = A.MAP.w.map((w, i) => crateTex(w, i)), WL = A.MAP.w, raw = id => id===me?"你":e.c.raw(id), team = !!e.g.A;
  let contact = null, P = null, my = null, stride = null, backAt = 0, T = 0, face = 0, tk = 0, rnd = 1;
  // 裁判說換手、畫面上還差一點：先讓對手貼上來碰到，才演換手。
  let lunge = null;
  const land = () => { const v = lunge.v; lunge = null; event(v); };
  // 貼身時用最新封包把對手推到裁判收到我這一步的那一刻，碰桌子一樣會滑開。遠處照播放時間走。
  const drift = {}, chase = (id, a, b, k, dt, now) => {
    const p = crowd.at(id, a, b, k, dt), n = buf.length - 1, c = buf[n], o = buf[Math.max(0, n - 2)];
    const q = c.b.find(r => r[0] === id), s = o.b.find(r => r[0] === id), g = drift[id] ||= { x: 0, y: 0 };
    if (!q || !s || q[6] || s[6] || a[6] || b[6]) { g.x = g.y = 0; return p; }
    if (lunge?.id === id && move[id]) {
      const l = lunge, k = Math.min(1, dt / Math.max(dt, l.left)), o = move[id], f = TG.footDistance(P, o), u = f ? 1 - k * Math.max(0, 1 - (TG.TOUCH - 3) / f) : 1;
      l.left -= dt;
      const X = P.x + (o.x - P.x) * u, Y = P.y + (o.y - P.y) * u;
      g.x = X - p[0]; g.y = Y - p[1];
      if (TG.footDistance(P, { x: X, y: Y }) < TG.TOUCH || l.left <= 0) l.hit = true;
      return [X, Y];
    }
    const w = clamp((420 - Math.hypot(p[0] - P.x, p[1] - P.y)) / 200, 0, 1), span = Math.max(1, c.at - o.at) / 1000, top = A.SPEED * 1.14;
    let vx = n ? (q[1] - s[1]) / span : 0, vy = n ? (q[2] - s[2]) / span : 0; const v = Math.hypot(vx, vy); if (v > top) { vx *= top / v; vy *= top / v; }
    const body = { direct: true, x: q[1], y: q[2], mx: vx / A.SPEED, my: vy / A.SPEED, cd: 0 };
    if (v > 8) for (let r = clamp((now - play.base + play.rtt - c.at) / 1000, 0, .4); r > 1e-4; r -= 1 / 30) A.walk(body, Math.min(r, 1 / 30));
    // 對手轉向時推算會改，差的部分限速滑過去，不讓人閃一下
    const u = w * w * (3 - 2 * w), X = (body.x - p[0]) * u - g.x, Y = (body.y - p[1]) * u - g.y;
    const f = Math.min(1 - Math.exp(-dt * 14), 2.6 * A.SPEED * dt / (Math.hypot(X, Y) || 1));
    g.x += X * f; g.y += Y * f;
    const dx = p[0] + g.x - P.x, dy = p[1] + g.y - P.y, gap = Math.hypot(dx / 74, dy / 60), push = gap && gap < .77 ? Math.min(.36, .77 / gap - 1) : 0;
    return [P.x + dx * (1 + push), P.y + dy * (1 + push)];
  };
  // 畫面上腳圈碰到就告訴裁判，附上當時兩個人畫在哪。
  // 換過手的兩個人要先在畫面上分開，才算下一次碰到。
  let told = 0; const stuck = new Set();
  const tell = now => {
    const m = buf[buf.length - 1], hot = m.b.find(b => b[18]);
    for (const id of stuck) if (!move[id] || TG.footDistance(P, move[id]) > TG.TOUCH + 8) stuck.delete(id);
    if (!hot || my[6] || my[7] || now - told < 60) return;
    let best = TG.TOUCH - 4, by;
    for (const b of m.b) {
      if (b[0] === me || b[10] === my[10] || b[6] || b[7] || !move[b[0]] || stuck.has(b[0]) || hot[0] !== me && hot[0] !== b[0] || m.blocked?.includes(hot[0] === me ? b[0] : me)) continue;
      const d = TG.footDistance(P, move[b[0]]);
      if (d < best) { best = d; by = b[0]; }
    }
    if (!by) return;
    told = now;
    e.sess.live({ k: "x", by, X: P.x, Y: P.y, px: move[by].x, py: move[by].y, d: m.l, l: Math.round(play.rtt) });
  };
  const at = id => id === me && P ? [P.x, P.y] : move[id] ? [move[id].x, move[id].y] : [A.W / 2, A.H / 2], rows = () => buf[buf.length - 1]?.b || [], outOfPlay = () => my?.[6] > 0;
  const event = v => {
    if (v[0] === "lit") { const [X, Y] = at(v[1]), mine = v[1] === me; fx.ring(X, Y, 120, "#ffcf33", .4, 12); fx.burst(X, Y - 50, 14, { c: ["#ffcf33", "#ff7a4a", "#fff"], v: 240, l: .5, s: 6 }); sfx("bomb"); if (mine) { buzz([60, 40, 60]); fx.shake(9); } }
    if (v[0] === "pass") { contact = v; const X = v[5], Y = v[6]; fx.ring(X, Y, 96, "#fff", .26, 10); fx.burst(X, Y - 30, 16, { c: ["#ffcf33", "#ff7a4a", "#fff"], v: 330, l: .4, s: 7 }); if(v[1]!==me && v[2]!==me) sfx("clink"); feed.unshift({ t: `傳給${raw(v[2])}`, pass:true, me: v[2] === me ? 2 : v[1] === me ? 1 : 0, l: .85 }); feed.length = Math.min(3, feed.length); if (v[2] === me) impact(e,true); if (v[1] === me) impact(e,false); }
    if (v[0] === "boom") { if(v[1]===me) backAt=T+1; feed.unshift({ t: `${raw(v[1])} 被炸了`, me: v[1] === me ? 2 : 0, l: .85 }); feed.length = Math.min(3, feed.length); const X = v[2], Y = v[3], mine = v[1] === me, d = P ? Math.hypot(P.x - X, P.y - Y) : 400; fx.ring(X, Y, 140, "#fff6dc", .45, 18); fx.ring(X, Y, 130, "#ff7a4a", .3, 14); fx.burst(X, Y, 44, { c: ["#fff", "#ffcf33", "#ff7a4a", "#d5261c"], v: 620, l: .8, s: 11 }); fx.burst(X, Y, 26, { k: "bit", c: ["#d5261c", "#ff5a3c", "#ffcf33"], v: 420, l: 1.3, s: 7, g: 160 }); fx.burst(X, Y, 14, { k: "smoke", c: "#fff3dc", v: 190, s: 34, l: .9 });  sfx("boom"); if(mine) impact(e,true); else if(d<500) fx.shake(4);  }
    if (v[0] === "go") { e.tune("fight"); }
    if (v[0] === "stop") { e.tune(null); sfx("scratch"); buzz([70, 30, 70]); fx.shake(8); }
    if (v[0] === "sit") { const mine = v[1] === me, X = v[2], Y = v[3]; fx.ring(X, Y, 74, mine ? "#ffcf33" : "#fff", .25, 8); fx.burst(X, Y, mine ? 18 : 8, { c: ["#ffcf33", "#fff", "#ff7a4a"], v: 260, l: .4, s: 6 }); if (mine) { buzz(15); sfx("perfect", 3); } else sfx("cap"); }
    if (v[0] === "lose") { const mine = v[1] === me, X = v[2], Y = v[3]; fx.burst(X, Y, 12, { k: "smoke", c: "#fff3dc", v: 170, s: 26, l: .7 }); fallen.add(v[1]); if (mine) { sfx("bad"); buzz([90, 40, 120]); } }
  };
  const apply = m => {
    if (m.k !== (seat ? "seat" : "tag")) return; const now = performance.now(); play.push(m.at, now); buf.push(m); if (buf.length > 40) buf.shift(); const b = m.b.find(q => q[0] === me);
    if (seat) {
      phase=m.p; stools=m.s; free=m.s.filter(s=>!s[4]).length; rnd=m.r;
      if (m.pause && !freeze) { freeze=now; stride=destination=null; } // 手指還按著，下一輪接著走
      if (!m.pause) { freeze=0; fallen.clear(); }
      if (phase==="go") missed=0;
      else tile=null;
      if (destination && !b?.[14] && stools.some(s=>s[0]===destination && s[4])) {
        destination=null; missed=now+950; buzz(35); sfx("bad");
      }
      if (m.pause || b?.[6] || b?.[14]) tile=null;
    } else e.feel.clock(m.l);
    if (b) {
      if (seat && P && m.e.some(v=>v[0]==="go")) {
        P.warp(b[1],b[2]); destination=null; tile=null;
      }
      my = b;
      if (!P) { P = new Walker(b); P.b.direct=true; face = b[3]; }
      if (b[14] || b[6]) { if (P.x !== b[1] || P.y !== b[2] || P.b.vx || P.b.vy) P.warp(b[1], b[2]); destination=null; }
      else { const rtt=P.ack(b, now); play.echo(seat && e.sess.lag>0 ? e.sess.lag : rtt); }
    }
    // 跟自己有關的馬上演，別人的等畫面播到那一刻
    if (lunge && (outOfPlay() || m.e.some(v => v[0] === "boom"))) land();
    for (const v of m.e) if (!seat && P && v[0] === "pass" && (v[1] === me || v[2] === me)) {
      if (lunge) land();
      const id = v[1] === me ? v[2] : v[1]; stuck.add(id); lunge = { v, id, left: .1, end: now + 200 };
      if (!move[id] || outOfPlay() || m.e.some(q => q[0] === "boom")) land();
    } else if (v[1] === me || v[2] === me || ["pass", "boom", "stop", "go", "lose"].includes(v[0])) event(v); else late.push([m.at, v]);
  };
  // 椅子按下就追，地板等放手確認沒有拖曳。
  const tap=(X,Y,released)=>{
    if(!released) stride=destination=tile=null;
    if(!seat || !view) return;
    // 坐著或停格時先按好搖桿，換輪就能走。
    if(freeze || outOfPlay() || my?.[14]) return !!released || outOfPlay();
    if(released){
      if(phase!=="go") return;
      const x=(X-view.x)/view.z, y=(Y-view.y)/view.sy;
      if(x<0 || x>A.W || y<0 || y>A.H) return;
      tile=[clamp(x,A.R,A.W-A.R),clamp(y,A.R,A.H-A.R)];
      fx.ring(x,y,55,"#ffdc51",.3,6);
      return true;
    }
    if(phase!=="sit") return;
    const d=s=>Math.hypot(X-view.x-s[1]*view.z,Y-view.y-s[2]*view.sy);
    // 看得到的黃圈都點得到。
    const lit=s=>!s[4] && Math.hypot((X-view.x-s[1]*view.z)/(ST.SIT*view.z),(Y-view.y-s[2]*view.sy)/(43*view.sy))<1;
    const chair=stools.filter(s=>d(s)<26 || lit(s)).sort((a,b)=>d(a)-d(b))[0];
    if(!chair) return;
    if(chair[4]){
      missed=performance.now()+950;
      brake(P,send); buzz(35); sfx("bad");
    } else {
      missed=0; destination=chair[0]; pressed=null; fx.ring(chair[1],chair[2],80,"#ffdc51",.22,7);
    }
    return true;
  };
  const stick=thumb(e,(dx,dy)=>{
    if(freeze || !P || my[14] || outOfPlay() || !(dx || dy)) return;
    tile=null;
    // 傳炮仍要腳圈相碰，按鍵只是沿原方向繼續跑。
    if(seat && phase==="sit" && view){
      let best=Infinity;
      for(const s of stools) if(!s[4]){
        const x=(s[1]-P.x)*view.z,y=(s[2]-P.y)*view.sy,d=Math.hypot(x,y);
        const alignment=(dx*x+dy*y)/(d||1);
        if(alignment>.45 && d/alignment<best){best=d/alignment;destination=s[0];}
      }
      if(destination) { pressed=[dx,dy]; return; }
    }
    stride={dx,dy,end:performance.now()+600};
  },(j,released)=>{
    if(seat && released && !j.dir && tap(j.x,j.y,true)) return;
    if(e.live() && !outOfPlay() && !my?.[14] && !stride && !destination) brake(P,send);
  },tap);
  const kd = v => { if (e.see || v.type === "keydown" && v.repeat) return; key[v.code] = v.type === "keydown"; }, blur = () => { for (const k in key) key[k] = false; stick.clear(); stride=destination=tile=null; }; addEventListener("keydown", kd); addEventListener("keyup", kd); addEventListener("blur", blur);
  return {
    off: [e.sess.on("w", apply)], end() { removeEventListener("keydown", kd); removeEventListener("keyup", kd); removeEventListener("blur", blur); },
    step(x, dt, W, H) {
      const rt = e.raw || dt, now = performance.now(); T += dt;
      let [mx,my1]=stick.step();
      if(stride && (now>=stride.end || my?.[14] || outOfPlay())) stride=null;
      if(stride && !mx && !my1){mx=stride.dx;my1=stride.dy;}
      if (tile && P) {
        mx=tile[0]-P.x; my1=tile[1]-P.y;
        if (Math.hypot(mx,my1)<Math.max(9,A.SPEED*rt)) { tile=null; mx=my1=0; }
      }
      if (destination && P) {
        const s=stools.find(s=>s[0]===destination && !s[4]);
        if (s) {
          const dx=s[1]-P.x, dy=s[2]-P.y, d=Math.hypot(dx,dy);
          // 按搶之後又把搖桿推去別處，聽手指的。
          if(pressed && (mx || my1) && mx*pressed[0]+my1*pressed[1]<.7 && (mx*dx+my1*dy)/(d||1)<.5) destination=null;
          // 走到椅心就站著等裁判，不來回抖。
          else if(d<Math.max(9,A.SPEED*rt)) mx=my1=0;
          else { mx=dx; my1=dy; }
        } else destination=null;
      }
      mx += (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0); my1 += (key.KeyS || key.ArrowDown ? 1 : 0) - (key.KeyW || key.ArrowUp ? 1 : 0); const ml = Math.hypot(mx, my1); if (ml > 1) { mx /= ml; my1 /= ml; }
      if (P && rows().length && buf[buf.length-1].l && (e.live() || e.g.ph==="count") && !outOfPlay() && !my[14]) {
        P.b.hold=my[18]; const o = P.step(mx, my1, now, e.live()?rt:0); if (o) send(o);
        if (ml > .15) face = lerpA(face, Math.atan2(my1, mx), 1 - .000001 ** rt);
      }
      const tm = play.time(now, rt), S = tm === null ? null : between(buf, tm); let L = rows();
      while (late.length && tm !== null && late[0][0] <= tm) event(late.shift()[1]);
      if (S) for (const b of S.b.b) {
        const a = S.a.b.find(q => q[0] === b[0]) || b, mine = b[0] === me && P, [cx0, cy0] = mine ? [P.x, P.y] : (P && !seat ? chase(b[0], a, b, S.k, rt, now) : P ? crowd.near(b[0], a, b, S.k, rt, [P.x, P.y], (play.ahead(now) - tm) / 1000) : crowd.at(b[0], a, b, S.k, rt)); let X = cx0, Y = cy0, an = lerpA(a[3], b[3], Math.min(1, S.k)); if (mine) { X = P.x; Y = P.y; an = face; }
        const q = move[b[0]] ||= { x: X, y: Y, m: 0, vx: 0, vy: 0, ph: Math.random() * 8 }, vx = (X - q.x) / Math.max(rt, .004), vy = (Y - q.y) / Math.max(rt, .004), k = 1 - .00002 ** rt; q.vx = lerp(q.vx, vx, k); q.vy = lerp(q.vy, vy, k); q.m = lerp(q.m, clamp(Math.hypot(q.vx, q.vy) / A.SPEED, 0, 1.2), 1 - .0001 ** rt); q.ph += rt * (q.m > .12 ? 11 * Math.max(.45, q.m) : 4); q.x = X; q.y = Y; q.a = an;
      }
      if (lunge && (lunge.hit || now > lunge.end)) land();
      if (!seat && S && P && e.live()) tell(now);
      // 傳炮這一幀畫實際接觸點，避免網路插值讓兩人隔空換手。
      const hit = contact; contact = null;
      if(hit && !fx.calm) {
        const a=move[hit[1]], b=move[hit[2]];
        if(a && b) {
          a.push=Math.atan2(hit[4]-hit[6],hit[3]-hit[5]);
          b.push=a.push+Math.PI;
          a.bump=b.bump=T;
        }
      }
      // 貼上來之前，鞭炮還畫在原本的人身上。
      if (lunge) {
        const from = lunge.v[1], to = L.find(b => b[0] === lunge.v[2]), swap = (b, f, h) => { b = b.slice(); b[5] = f; b[18] = h; return b; };
        if (to?.[18]) L = L.map(b => b[0] === from ? swap(b, to[5], 1) : b === to ? swap(b, 0, 0) : b);
      }
      const hot = L.find(b => b[18]), mineHot = hot?.[0] === me ? Math.max(.01, hot[5]) : 0;
      const m=buf[buf.length-1], o=fx.off();
      // 用入座座標定格，避免遠端插值把人畫在椅外。
      const last=freeze && !m.l && L.find(b=>b[0]===m.last && b[14]);
      const age=freeze?(now-freeze)/1000:0;
      const focus=last ? fx.calm?1:1-Math.pow(1-clamp((age-.28)/.46,0,1),3) : 0;
      const body=Math.min(148,(H+32)*.25)*(1+focus*.55);
      const mid=H/2+45, scale=Math.min((W-202)/A.W,(H-60)/(A.H*.46));
      const pitch=Math.min(scale*.69,(H-138)/A.H);
      let cx=A.W/2, cy=A.H/2;
      if(seat){
        // 只框住本輪玩家與椅子，兩側留給拇指。
        let left=A.W,right=0,top=A.H,bottom=0;
        const include=(x,y)=>{
          left=Math.min(left,x);right=Math.max(right,x);
          top=Math.min(top,y);bottom=Math.max(bottom,y);
        };
        for(const b of L){
          const q=move[b[0]];
          if(b[6] && !fallen.has(b[0])) continue;
          if(b[14] || b[6] || !q) include(b[1],b[2]);
          else include(q.x,q.y);
        }
        for(const s of stools) include(s[1],s[2]);
        if(right>=left){
          const fit=Math.min(2.6,(A.W-80)/Math.max(1,right-left),(A.H-110)/Math.max(1,bottom-top));
          zoom=!view || fx.calm ? fit : Math.min(fit,zoom+rt*.5);
          cx=(left+right)/2; cy=(top+bottom)/2;
          // 椅子一出現鏡頭滑過去，不整個畫面跳一下。
          const k=camX===undefined || fx.calm ? 1 : 1-Math.exp(-rt*12);
          cx=camX=lerp(camX??cx,cx,k); cy=camY=lerp(camY??cy,cy,k);
        }
        if(last){cx=lerp(cx,last[1],focus);cy=lerp(cy,last[2],focus);}
      } else if(!e.tv){
        let fit=1.75;
        for(const b of L){
          const q=move[b[0]];
          if(!q) continue;
          fit=Math.min(fit,cx/(Math.abs(q.x-cx)+48),cy/(Math.abs(q.y-cy)+48));
        }
        zoom=e.g.ph==="count" || fx.calm ? fit : Math.min(fit,zoom+rt*.24);
      }
      const z=scale*zoom*(1+focus*.8),sy=pitch*zoom*(1+focus*.8);
      view={x:W/2-cx*z+o[0],y:mid-cy*sy+o[1],z,sy};
      const vw=W/z/2,vh=H/sy/2;
      x.fillStyle="#381b11"; x.fillRect(0,0,W,H);
      x.save(); x.translate(W/2+o[0],mid+o[1]); x.scale(z,sy); x.translate(-cx,-cy);
      x.drawImage(floor,-60,-60,A.W+120,A.H+120);
      // 淡化中央招牌，留出腳圈和空椅的對比。
      ell(x,A.W/2,A.H/2,237,237); x.fillStyle="rgba(101,42,23,.72)"; x.fill();
      const inV = (X, Y, m = 100) => Math.abs(X - cx) < vw + m && Math.abs(Y - cy) < vh + m, ents = WL.map((w, i) => ({ y: w[1] + w[3], d: () => inV(w[0] + w[2] / 2, w[1] + w[3] / 2, 190) && x.drawImage(wallS[i], w[0] - 14, w[1] - 44, w[2] + 28, w[3] + 72) }));
      if (!S) { x.restore(); return; }
      const used=[], names=[], targets=[];
      let nearest=Infinity;
      for (const [i,X,Y,,by] of stools) {
        used.push({x:W/2+(X-cx)*z+o[0],y:mid+(Y-cy)*sy+o[1],w:Math.max(18,54*z),h:18});
        if(!by && P && !my[14] && !outOfPlay() && !freeze) {
          const d=Math.hypot(X-P.x,Y-P.y);
          if(d<nearest){nearest=d; targets[0]={x:W/2+(X-cx)*z,y:mid+(Y-cy)*sy,color:"#ffcf33"};}
        }
        if(!inV(X,Y)) continue;
        ents.push({ y: Y - 2, d: () => {
          ell(x, X, Y + 25, 42, 17); x.fillStyle = "rgba(20,5,0,.4)"; x.fill();
          if (!by) {
            const g = fx.calm ? 1 : .5 + .5 * Math.sin(T * 8);
            ell(x,X,Y,ST.SIT,43); x.fillStyle=i===destination?"#ffcd31":"#fff2cf"; x.fill(); x.strokeStyle = `rgba(255,207,51,${.65 + g * .35})`; x.lineWidth = 6 + g * 4; x.stroke();
          }
          x.save(); x.translate(X,Y);
          const size=Math.max(by ? .32 : .43,Math.min(.7,z))*(1+focus*.5);
          x.scale(size/z,size/sy);
          put(x,stoolS(),0,0);
          x.restore();
        } });
      }
      for (const b of L) {
        const q=move[b[0]]; if (!q) continue;
        const mine=b[0]===me, sat=b[14], hot=b[18], fell=fallen.has(b[0]), w=!freeze && q.m>.12;
        const pos=hit && (seat || !P || hit[1]!==me && hit[2]!==me) && (b[0]===hit[1]?3:b[0]===hit[2]?5:0);
        const X=pos?hit[pos]:sat||b[6]?b[1]:q.x, Y=pos?hit[pos+1]:sat||b[6]?b[2]:q.y;
        const col=mine?"#ffcf33":team?b[10]?"#e0321f":"#2f7fd0":"#fff3dc";
        names.push({id:b[0],tm:b[10],x:W/2+(X-cx)*z+o[0],y:mid+(Y-cy)*sy+o[1],
          r:Math.max(z*39,body*.25),up:body*.7,score:seat?(m.sits?.[b[0]]||0):-b[8],hot,noScore:!!seat,down:b[6] && !fell,focus:fell});
        if(hot && !mine && b[10]!==my?.[10]) targets.push({x:W/2+(X-cx)*z,y:mid+(Y-cy)*sy,color:"#ff5828"});
        if(b[6] && !fell || !inV(X,Y,180)) continue;
        ents.push({ y: fell ? Y-3 : mine ? Infinity : sat ? b[2] + 6 : Y, d: () => {
          const f = b[5]; if (!sat) ell(x, X, Y + 12, 33, 22); else x.beginPath(); x.fillStyle = "rgba(20,5,0,.4)"; x.fill(); if (hot) { const k = fx.calm ? 1 : .5 + .5 * Math.sin(T * lerp(34, 9, f)); ell(x, X, Y + 6, 46 + k * 10, 38 + k * 8); x.fillStyle = `rgba(255,70,30,${.22 + k * .25})`; x.fill(); } if (!sat) ell(x, X, Y, seat?20:TG.TOUCH / 2, seat?16:30); else x.beginPath(); x.strokeStyle = hot ? "#ff5a3c" : col; x.lineWidth = 5; x.stroke();
          x.save(); if (b[7]) x.globalAlpha=fx.calm ? .65 : .65+.32*Math.sin(T*24); x.translate(X, Y - (w && !sat && !fx.calm ? Math.abs(Math.sin(q.ph)) * q.m * 5 : 0) - 3); const A = e.who(b[0], "run");
          if(T-q.bump<.18) {
            const kick=10*Math.sin((T-q.bump)*Math.PI/.18);
            x.translate(kick*Math.cos(q.push),kick*Math.sin(q.push));
          }
          x.scale(1/z,1/sy);
          if(fell) x.rotate((X>(last?last[1]:cx)?1:-1)*(fx.calm?1:Math.min(1,age/.26))*1.45);
          if(sat && A){
            x.beginPath(); x.rect(-body,-body,body*2,body+4); x.clip();
            x.translate(0,body*.11);
          }
          if(A) A.draw(x,0,5,body,{a:sat?Math.PI/2:q.a,ph:fx.calm?0:q.ph,m:w && !sat && !fx.calm});
          else {
            const face=e.face?.(b[0]),size=body*.63;
            if(face) x.drawImage(face,-size/2,-size-2,size,size);
          }
          x.restore(); x.globalAlpha = 1;
          if(mine) {
            x.beginPath(); x.ellipse(X,Y,seat?20:TG.TOUCH/2,seat?16:30,0,0,Math.PI);
            out(x,8,INK); out(x,5,"#ffcf33");
          }
          if (hot && mid+(Y-cy)*sy>=0) {
            const n=Math.max(1,Math.ceil(f*5)), sw=fx.calm ? 0 : Math.sin(T*7)*.13-clamp(q.vx/1400,-.3,.3);
            const HY=Y-body*.4/sy;
            const HX=X+(X>cx?-1:1)*body*.42/z;
            x.save(); x.translate(HX,HY); x.scale(.28/z,.28/sy); ell(x, 0, 0, 43, 58); x.fillStyle = "#701707"; x.fill(); x.strokeStyle = "#ffdb56"; x.lineWidth = 5; x.stroke(); x.rotate(sw); put(x, crackS(n), 0, 6, fx.calm ? 1 : 1.05 + (1 - f) * .22 * (.5 + .5 * Math.sin(T * 30))); const fy = -34 + n * 15 + 6; if (!fx.calm && fx.emit(30.0)) fx.add({ x: HX - Math.sin(sw) * fy*.72, y: HY + fy*.72, vx: (Math.random() - .5) * 190, vy: -40 - Math.random() * 150, g: 420, s: 4 + Math.random() * 4, c: Math.random() < .5 ? "#ffcf33" : "#fff6dc", l: .35 }); ell(x, 0, fy, fx.calm ? 10 : 8 + Math.random() * 5, fx.calm ? 10 : 8 + Math.random() * 5); x.fillStyle = "#fff2b0"; x.fill(); x.restore(); }
        } });
      }
      ents.sort((a, b) => a.y - b.y).forEach(q => q.d());
      fx.draw(x); x.restore();
      if (mineHot && P) {
        const d=p=>Math.hypot(p.x-P.x,p.y-P.y);
        const near=L.filter(b=>b[0]!==me && b[10]!==my[10] && !b[6] && !b[7] && !m.ghosts?.includes(b[0]) && !m.blocked?.includes(b[0])).map(b=>move[b[0]]).filter(Boolean).sort((a,b)=>d(a)-d(b))[0];
        if (near) {
          x.save(); x.translate(view.x+P.x*z,view.y+P.y*sy);
          x.rotate(Math.atan2((near.y-P.y)*sy,(near.x-P.x)*z));
          x.beginPath(); x.moveTo(30,0); x.lineTo(18,-6); x.lineTo(18,6); x.closePath();
          x.fillStyle="#ffcf33"; x.fill(); out(x,2,INK); x.restore();
        }
      }
      for (let i=feed.length-1;i>=0;i--) if ((feed[i].l-=rt)<=0) feed.splice(i,1);
      const fuse=m.fuse ?? (hot?hot[5]*5:0);
      if (hot && (tk-=rt)<=0) { tk=lerp(.1,.62,hot[5]); sfx("tick"); if (mineHot && fuse<1) buzz(8); }
      let title;
      if (seat) {
        const n=L.reduce((n,b)=>n+Number(!b[6]),0), count=Math.max(1,n-(m.cut??1));
        const num=i=>"零一兩三四五六七八九十"[i] || (i===11?"十一":"十二");
        if (freeze) title=last ? (team?teamName(e.c.S,last[10])+"贏了，":"")+raw(last[0])+"坐到了！" :
          n? (my?.[14]?"你坐穩了　":"")+num(n)+" 人晉級":"沒人坐到";
        else if (phase==="go") title=(outOfPlay()?"觀戰　":"")+"這輪"+num(n)+"人搶"+num(count)+"張";
        else title=outOfPlay() || e.see?"剩 "+free+" 張空椅":my?.[14]?"坐穩了！":destination?"正在跑去":now<missed?"撲空了，快換一張！":free===1?"搶最後一張！":"快搶！";
      } else if (hot) title=mineHot?"鞭炮在你身上，碰對手":"鞭炮　"+raw(hot[0]);
      else title="快散開！";
      if (!seat && feed.length && !m.warm && (!hot || feed[0].pass)) title=feed[0].t;
      if (hot && !m.warm) title+="　"+Math.max(.1,fuse).toFixed(1)+" 秒";
      if(!e.see && !e.c.over){
        const wait=seat ? (outOfPlay()?"觀戰":my?.[14]?"坐穩":0) : outOfPlay()?Math.max(0,backAt-T):0;
        walkKeys(x,W,H,stick,seat && phase==="sit"?"搶":mineHot?"傳":"跑",wait,used,!!wait);
      }
      labels(x,W,H,names,seat?(phase==="sit" && !freeze ? m.sec??m.l : 0):m.l,title,used,false,targets,undefined,!!last,seat?rnd:0);
      if (P) window.probe?.({now,me:[P.x,P.y],err:P.err,hot:hot?.[0],op:names.filter(p=>!p.mine).map(p=>[p.id,move[p.id].x,move[p.id].y])});
    }
  };
}
const KIND = { tray, order, brawl, tag, seat: e => tag(e, 1), sumo, snake, run, roach, catch: catchG, stack };
// 選了遊戲就先把畫面上會出現的字載好，不要開打了才從系統字跳成招牌字。畫面寫在別的檔案的，連那個檔案裡的字一起
const VIEWS = { bang: "bang", dodge: "dodge", floor: "floor", gun: "gun", race2: "race", rush: "rush", shout: "shout", slide: "slide", splash: "splash", tank: "tank", tug: "tug" }, warmed = new Set(), had = new Set();
const han = s => s.replace(/^\s*\/\/.*$|\s\/\/ .*$|\/\*.*?\*\//gm, "").match(/[\u4e00-\u9fff]/g) || [];
const glyphs = async s => { await window.fontCss; const t = [...new Set(s)].filter(c => !had.has(c)).join(""); if (!t) return; for (const c of t) had.add(c); for (const f of [`40px ${SIGN}`, `900 13px ${BODY}`]) document.fonts.load(f, t).catch(() => {}); };
export const warm = async (k, names = "") => {
  if (!KIND[k] && VIEWS[k]) { try { await load(k); } catch { return; } }
  if (!KIND[k] || !document.fonts?.load) return; glyphs(names + "你是藍隊紅準備拉開始喝口手指拖曳調整方向點一下感應拿穩機0123456789" + (k === "race2" ? "起步氮氣尾流集氣" : "")); if (warmed.has(k)) return; warmed.add(k);
  const more = VIEWS[k] ? await fetch(new URL(`./${VIEWS[k]}view.js`, import.meta.url)).then(r => r.text()).catch(() => "") : ""; glyphs(han(KIND[k].toString() + (k === "seat" ? tag.toString() : "") + GAMES[k].n + more));
};
