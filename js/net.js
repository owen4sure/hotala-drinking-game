// 連線房間、單機輪流、電腦練習，三種玩法對畫面來說長得一樣。
import { Table, freshState, uid } from "../shared/engine.js";
import { doodle, subjects } from "../shared/sign.js";
import { Live, expandFrame } from "../shared/live.js";
import { GAMES } from "../shared/games.js";
import { botLink, recordLink } from "../shared/together.js";
import { BANK, mark, okSeen } from "../shared/content.js";
import { randLook } from "../shared/look.js";
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), dev = local && new URLSearchParams(location.search).get("api");
export const API = dev && /^http:\/\/localhost:\d+$/.test(dev) ? dev : "https://hotala.splitwise-pro-sync.workers.dev";
export const store = { get(k, d = null) { try { return JSON.parse(localStorage.getItem("ht." + k)) ?? d; } catch { return d; } }, set(k, v) { try { v === null ? localStorage.removeItem("ht." + k) : localStorage.setItem("ht." + k, JSON.stringify(v)); } catch {} } };
const tabMe = () => { try { return JSON.parse(sessionStorage.getItem("ht.me")); } catch {} };
export const me = store.get("me") || tabMe() || { id: uid(12), secret: uid(32), name: "", av: randLook() };
// 以前只有杯子的人：杯子和酒留著，長相先隨機給一個
if (me.av?.length !== 8) me.av = [...(me.av || [0, 0]).slice(0, 2), ...randLook().slice(2)];
if (new URLSearchParams(location.search).has("guest") && local) Object.assign(me, { id: uid(12), secret: uid(32), name: new URLSearchParams(location.search).get("guest") });
let warned = false;
export const saveMe = () => {
  if (local && new URLSearchParams(location.search).has("guest")) return;
  const data = JSON.stringify(me);
  for (const key of ["localStorage", "sessionStorage"]) try {
    const db = globalThis[key], saved = JSON.parse(db.getItem("ht.me") || "null");
    if (key === "localStorage" && saved && saved.id !== me.id) continue;
    db.setItem("ht.me", data);
    if (db.getItem("ht.me") === data) return;
  } catch {}
  if (!warned) { warned = true; globalThis.alert?.("這支手機存不了座位，重新整理就得重新入座喔"); }
};
saveMe();
// 這支手機玩過哪些題目。換局、換桌、隔天再玩都會避開
// 畫到一半、寫到一半的東西。切去回訊息再回來，頁面常會自己重載，這樣才不用重來
export const draftKey = c => [c.sess.code || c.sess.mode, c.S.game, c.g.r, c.g.ph, c.me].join();
export const draft = k => { const d = store.get("draft"); return d && d.k === k && Date.now() - d.at < 900000 ? d.v : null; };
export const saveDraft = (k, v) => store.set("draft", { k, v, at: Date.now() });
let done = "";
export function noteSeen(S) { const L = S?.lq || [], k = JSON.stringify(L); if (!L.length || k === done) return; done = k; const o = okSeen(store.get("seen")); for (const [q, i] of L) if (BANK[q]?.[i]) o[q] = mark(o[q], q, i); store.set("seen", o); }
export async function api(path, body) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 9000);
  try { const r = await fetch(API + path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: me.id, secret: me.secret, ...(me.name ? { name: me.name, av: me.av } : {}), ...body }), signal: c.signal } : { signal: c.signal }); const d = await r.json(); if (!r.ok) throw Object.assign(new Error(d.e), { code: d.e }); return d; } finally { clearTimeout(t); }
}

class Bus {
  inked(m) { if (m.all) this.ink = [...m.all]; else if (m.c === "clear") this.ink = []; else if (m.c === "undo") { const k = this.ink[this.ink.length - 1]?.k; this.ink = this.ink.filter(s => s.k !== k); } else this.ink.push(m); }
  constructor() { this.h = {}; } on(k, f) { (this.h[k] ||= new Set).add(f); return () => this.h[k].delete(f); } emit(k, ...a) { this.h[k]?.forEach(f => f(...a)); } }

// 觀眾的代號只用來認回自己的分數，跟帳號無關
const fanKey = () => { let k = store.get("fan"); if (!k) { k = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join(""); store.set("fan", k); } return k; };
export class Room extends Bus {
  constructor(code, screen, fan) { super(); this.fan = !!fan; this.fans = { n: 0, top: [] }; this.my = null; this.code = code; this.mode = "room"; this.screen = !!screen; this.tv = 0; this.me = screen ? "tv" : me.id; this.S = null; this.ink = []; this.off = 0; this.up = false; this.tries = 0; this.open(); this.pg = setInterval(() => this.ping(), 5000); this.vis = () => { if (document.hidden) this.background = true; if (document.hidden && this.up && this.S?.g?.ph === "play" && GAMES[this.S.game]?.live) this.live({ k: "halt" }); if (document.hidden || this.dead) return; if (this.up) { this.pong = Date.now(); this.ping(); return; } clearTimeout(this.rt); if (this.w?.readyState !== 0) this.open(); }; document.addEventListener("visibilitychange", this.vis); addEventListener("online", this.vis); this.gone = () => { if (this.up) this.lost(); }; addEventListener("offline", this.gone); }
  now() { return Date.now() + this.off; }
  open() {
    if (this.dead) return; const w = this.w = new WebSocket(API.replace(/^http/, "ws") + "/ws?room=" + this.code); this.pong = Date.now();
    const retry = !!this.S; this.tab ??= uid(16);
    w.onopen = () => this.w === w && w.send(this.fan ? JSON.stringify({ t: "fan", k: fanKey(), name: me.name }) : this.screen ? '{"t":"tv"}' : JSON.stringify({ t: "hi", delta: 1, tab: this.tab, retry, id: me.id, secret: me.secret, name: me.name, av: me.av, seen: okSeen(store.get("seen")) }));
    w.onmessage = e => { if (this.w !== w) return; let m = JSON.parse(e.data);
      if (m.t === "w" && ["floor", "splash", "race2"].includes(m.k)) {
        m = expandFrame(m, this.frame);
        if (!m) return;
        this.frame = m;
      }
      if (m.t === "s" && m.S) { if (!this.up) this.pong = Date.now(); if (!this.sync) this.off = m.now - Date.now(); const back = !this.up; this.S = m.S; this.tv = m.tv || 0; this.fans = m.fans || this.fans; if (m.my) this.my = m.my; if (!this.screen) noteSeen(m.S); this.up = true; this.tries = 0; if (m.S.game !== "draw" || m.S.g?.ph !== "draw" && m.S.g?.ph !== "end") this.ink = []; this.redo(back); if (back) this.emit("back"); this.emit("s"); if (!this.sync) this.ping(); }
      else if (m.t === "my") { this.my = m.my; this.emit("s"); }
      else if (m.t === "pos" && m.batch) {
        if (this.S?.g?.ph !== "play" || m.seed !== this.S.g.seed || !GAMES[this.S.game]?.score) return;
        for (const p in m.batch) if (p !== this.me) this.emit("pos", { p, d: m.batch[p] });
        if (m.links) this.emit("links", { seed: m.seed, links: m.links });
      }
      else if (m.t === "pong") { this.pong = Date.now(); const rtt = Date.now() - m.c; if (!this.sync || rtt <= this.rtt + 20) { this.rtt = rtt; this.off = m.now + rtt / 2 - Date.now(); this.sync = 1; } this.lag = rtt; }
      else if (["none", "auth", "full", "moved", "kicked"].includes(m.t)) { this.close(); this.emit("bye", m.t); } else { if (m.t === "ink") this.inked(m); this.emit(m.t, m); } };
    w.onclose = () => { if (this.w === w) this.lost(); }; clearTimeout(this.ot); this.ot = setTimeout(() => { if (this.w === w && !this.up) this.lost(); }, 9000);
  }
  again() { if (this.dead || this.up) return; clearTimeout(this.rt); const w = this.w; this.w = null; try { w?.close(); } catch {} this.open(); }
  // 不等瀏覽器走完關閉流程，網路半死不活時那要等很久
  lost() { if (this.dead) return; const w = this.w; this.w = null; try { w?.close(); } catch {} this.up = false; this.sync = 0; this.emit("s"); clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), Math.min(8000, 400 * 2 ** this.tries++)); }
  // 斷線瞬間按的那一下會消失。連回來時，如果還是同一回合、伺服器也沒收到，就補送一次
  redo(back) { const p = this.pend; if (!p) return; const g = this.S?.g; if (g && g.r === p.r && g.ph === "end" && p.a === "next" && !p.x && !g.rdy?.[this.me] && Date.now() - p.at < 120000) { if (back) this.send({ t: "a", a: "next", x: null, r: p.r }); return; } if (!g || g.r !== p.r || g.ph === "end" || this.me in g.v || Date.now() - p.at > 120000) { this.pend = null; return; } if (back) this.send({ t: "a", a: p.a, x: p.x, r: p.r }); }
  // 畫布內容留一份在這裡，畫面重開時才補得回來
  send(m) { if (this.screen && m.t !== "ping" && !(this.fan && ["e", "pick", "fv"].includes(m.t))) return false; if (m.t === "ink") this.inked(m); if (this.w?.readyState !== 1) return false; this.w.send(JSON.stringify(m)); return true; }
  ping() {
    // 回前景時，計時器或狀態訊息可能比前景事件早到。
    if (this.background && !document.hidden) { this.background = false; this.pong = Date.now(); }
    if (this.up && !document.hidden && Date.now() - this.pong > 14000) return this.lost();
    this.send({ t: "ping", c: Date.now() });
  }
  act(a, x) { if (this.fan && a === "vote") { this.send({ t: "fv", r: this.S?.g?.r, x }); return; } if (this.screen) return; const r = this.S?.g?.r; if (r !== undefined && !["menu", "kick", "host", "bill", "skip", "wish", "pay", "dry", "law", "tame", "slow", "lead", "same"].includes(a)) this.pend = { a, x: x ?? null, r, at: Date.now() }; this.send({ t: "a", a, x: x ?? null, r }); }
  live(m) { return this.send({ t: "l", ...m }); }
  close() { this.dead = true; clearInterval(this.pg); clearTimeout(this.rt); clearTimeout(this.ot); document.removeEventListener("visibilitychange", this.vis); removeEventListener("online", this.vis); removeEventListener("offline", this.gone); this.w?.close(); }
  leave() { this.send({ t: "bye" }); this.dead = true; setTimeout(() => this.close(), 120); }
}

// 單機：mode 是 local（一支手機輪流）或 solo（跟電腦練）
export class Here extends Bus {
  constructor(mode, players, saved) {
    super(); this.mode = mode; this.up = true; this.off = 0; this.lag = 0; const S = saved || freshState(mode); this.T = new Table(S);
    if (!saved) players.forEach(p => this.T.addPlayer(p.id, p.name, p.av, p.bot)); this.L = new Live(this.T, m => this.emit(m.t, m), () => this.changed());
    this.visibility = () => this.L.schedule(document.hidden);
    globalThis.document?.addEventListener?.("visibilitychange", this.visibility);
    if (globalThis.document?.hidden) this.visibility();
    if (mode === "solo") { this.me = (saved ? S.players.find(p => !p.bot) : players[0]).id; S.host = this.me; } else S.host = S.players[0]?.id; S.qz = { [S.players[0]?.id]: okSeen(store.get("seen")) }; /* 即時對戰的場地沒有存，接回來就重新倒數 */ if (saved && S.g?.ph === "play" && GAMES[S.game]?.live) this.T.begin(S.game, S.g); if (saved) this.L.sync(); this.sel(); this.S = this.T.viewFor(this.me); this.keep(); this.plan();
  }
  keep() { this.T.S.seen = Date.now(); store.set(this.mode === "local" ? "table" : "solo", this.T.S); }
  now() { return Date.now(); }
  // 輪流玩的時候，現在手機該在誰手上
  sel() { if (this.mode !== "local") return; const S = this.T.S, g = S.g, first = S.players.find(p => p.on)?.id; if (!g || g.ph === "end") { this.me = first; return; } const full = this.T.viewFor(first).g, wait = full.need.filter(i => !(i in g.v)); this.me = wait[0] || (g.ph === "give" && g.by) || (g.ph === "ready" && g.from) || (g.t && this.T.on(g.t) ? g.t : first); }
  changed() { this.L.sync(); this.sel(); this.T.S.v++; this.S = this.T.viewFor(this.me); noteSeen(this.T.S); this.keep(); this.emit("s"); this.plan(); }
  // 練習桌只傳筆畫給畫布。跟著原本的鬧鐘走，換款就停。
  paintBot() {
    const { game, g } = this.T.S;
    if (game !== "draw" || !g || g.ph === "choose") {
      if (this.ink) { this.ink = null; this.picture = null; }
      return Infinity;
    }
    if (g.ph !== "draw" || g.t === this.me || !subjects.includes(g.word)) return Infinity;
    if (!this.picture || this.picture.id !== g.canvas) {
      const lines = doodle(g.word);
      const strokes = g.md === 2 ? [[0, 17, ...lines.flatMap(s => s.slice(2))]] : lines;
      const parts = [];
      strokes.forEach(([h,w,...p], i) => {
        for (let j = 0; j < p.length; j += 24)
          parts.push({ t: "ink", k: i+1, h, w, p: p.slice(Math.max(0,j-2), j+24) });
      });
      this.picture = { id: g.canvas, parts };
      this.ink = [];
    }
    const { parts } = this.picture;
    const n = Math.floor((this.now() - g.at) / 220) + 1;
    while (this.ink.length < Math.min(n, parts.length)) {
      const m = parts[this.ink.length];
      this.ink.push(m);
      this.emit("ink", m);
    }
    return this.ink.length < parts.length ? g.at + this.ink.length * 220 : Infinity;
  }
  plan() { clearTimeout(this.tm); if (this.dead) return; const d = Math.min(this.T.dueAt(), this.paintBot()); if (d < Infinity) this.tm = setTimeout(() => { if (this.T.pump()) this.changed(); else this.plan(); }, Math.max(0, d - Date.now())); }
  act(a, x) { if (this.T.act(this.me, a, x ?? null, this.T.S.g?.r)) { store.set("draft", null); this.changed(); } }
  live(m) { this.L?.msg?.(this.me, m); }
  send(m) {
    if (m.t === "ink" && this.S.game === "draw") { this.ink ||= []; this.inked(m); }
    if (m.t === "e") this.emit("e", { p: this.me, e: m.e });
    if (m.t === "pos" && this.mode === "solo") {
      const g = this.T.S.g;
      if (g?.seed && g.ids) (this.T.hint ||= {})[this.me] = [g.seed, m.d[0]];
      if (m.link !== undefined) recordLink(this.T, this.me, m.link);
      this.ghosts();
      if (g?.links) this.emit("links", { seed: g.seed, links: g.links });
    }
  }
  // 練習模式：電腦的即時進度，照它最後的分數往前推
  ghosts() { const S = this.T.S, g = S.g; if (g?.ph !== "play") return; const s = (Date.now() - g.since) / 1000; if (S.game === "catch" && s > 5 && Math.random() < .05) { const b = S.players.filter(p => p.bot && !(p.id in g.v)); if (b.length && this.T.act(b[Math.floor(Math.random() * b.length)].id, "hot", null, g.r)) this.changed(); } for (const p of S.players) { const w = p.bot && this.T.bw?.[p.id];
    if (p.bot && (S.game === "tray" || S.game === "order") && p.id in g.v) { this.emit("pos", { p: p.id, d: [g.v[p.id], 0, 1] }); continue; }
    if (!w?.a || w.a[0] !== "score") continue;
    if (GAMES[S.game]?.score) recordLink(this.T, p.id, botLink(S.game, g, p.id, w.a, s));
    const n = w.a[1], k = Math.min(1, s * 1000 / w.a[2]), run = S.game === "run", px = run ? Math.min(n * 50, 300 / .021 * (Math.exp(.021 * s) - 1)) : 0, end = k >= 1;
    if ((S.game === "rush" || S.game === "bang") && w.a[3]) {
      const steps = w.a[3];
      w.next ??= 0;
      while (w.next < steps.length && steps[w.next][0] <= s * 1000) w.next++;
      if (w.next) this.emit("pos", { p: p.id, d: steps[w.next - 1].slice(1) });
      continue;
    }
    if (S.game === "order" && w.a[3]) { this.emit("pos", { p: p.id, d: [w.a[3].filter(t => t <= s * 1000).length, 0, +end] }); continue; }
    this.emit("pos", { p: p.id, d: run ? [Math.floor(px / 50), end ? 0 : Math.round(Math.max(0, Math.sin(s * 2.4 + p.id.charCodeAt(3))) * 90), end ? 1 : 0, Math.round(px)] : [Math.floor(n * k), 0, end ? 1 : 0] }); } }
  close() { this.dead = true; this.picture = this.ink = null; clearTimeout(this.tm); this.L.stop(); globalThis.document?.removeEventListener?.("visibilitychange", this.visibility); } leave() { store.set(this.mode === "local" ? "table" : "solo", null); this.close(); }
}
