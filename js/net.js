// 連線房間、單機輪流、電腦練習，三種玩法對畫面來說長得一樣。
import { Table, freshState } from "../shared/engine.js";
import { doodle, subjects } from "../shared/sign.js";
import { Live, expandFrame } from "../shared/live.js";
import { GAMES } from "../shared/games.js";
import { botLink, recordLink } from "../shared/together.js";
import { BANK, mark, okSeen } from "../shared/content.js";
import { client, early } from "./entry.js";
const { rules, Bus, Room, api, API, store, me, saveMe } = early || client();
export { Room, api, API, store, me, saveMe };
Object.assign(rules, { okSeen, GAMES, expandFrame, noteSeen });

// 這支手機玩過哪些題目。換局、換桌、隔天再玩都會避開
// 畫到一半、寫到一半的東西。切去回訊息再回來，頁面常會自己重載，這樣才不用重來
export const draftKey = c => [c.sess.code || c.sess.mode, c.S.game, c.g.r, c.g.ph, c.me].join();
export const draft = k => { const d = store.get("draft"); return d && d.k === k && Date.now() - d.at < 900000 ? d.v : null; };
export const saveDraft = (k, v) => store.set("draft", { k, v, at: Date.now() });
let done = "";
export function noteSeen(S) {
  // 只從自己的畫面記秘密題，未掀開的題號仍不公開。
  const mine = S?.game === "gossip" && S.g?.ph === "pick" && S.g.q;
  const L = S?.lq || [];
  const key = mine || (L.length ? JSON.stringify(L) : "");
  if (key === done) return;
  done = key;
  if (!key) return;
  const o = okSeen(store.get("seen"));
  if (mine) {
    const i = BANK.gossip.indexOf(mine);
    if (i < 0) return;
    o.gossip = mark(o.gossip, "gossip", i);
  } else {
    for (const [q, i] of L) if (BANK[q]?.[i]) o[q] = mark(o[q], q, i);
  }
  store.set("seen", o);
}
// 單機：mode 是 local（一支手機輪流）或 solo（跟電腦練）
export class Here extends Bus {
  constructor(mode, players, saved) {
    super(); this.mode = mode; this.up = true; this.off = 0; this.lag = 0; const S = saved || freshState(mode); this.T = new Table(S);
    if (!saved) players.forEach(p => this.T.addPlayer(p.id, p.name, p.av, p.bot)); this.L = new Live(this.T, m => this.emit(m.t, m), () => this.changed());
    this.visibility = () => this.L.schedule(document.hidden);
    globalThis.document?.addEventListener?.("visibilitychange", this.visibility);
    if (globalThis.document?.hidden) this.visibility();
    if (mode === "solo") { this.me = (saved ? S.players.find(p => !p.bot) : players[0]).id; S.host = this.me; } else S.host = S.players[0]?.id; S.qz = { [S.players[0]?.id]: okSeen(store.get("seen")) };
    // 即時場地沒存，只重開這局。
    if (saved && S.g?.ph === "play" && GAMES[S.game]?.live) {
      this.T.begin(S.game, S.g);
      this.restarted = true;
    }
    if (saved) this.L.sync(); this.sel(); this.S = this.T.viewFor(this.me); this.keep(); this.plan();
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
    if (m.t === "book" && this.S.game === "chain") {
      const book = GAMES.chain.book(this.T.S.g, m.r, m.i);
      if (book) this.emit("book", book);
      return !!book;
    }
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
