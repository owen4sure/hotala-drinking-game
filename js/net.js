import { progress } from "../shared/games.js";
// 連線房間、單機輪流、電腦練習，三種玩法對畫面來說長得一樣。
import { Table, freshState } from "../shared/engine.js";

import { Live, expandFrame } from "../shared/live.js";
import { GAMES, runHint, runnerState, advanceRun, tapRun, runPos } from "../shared/games.js";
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
    for(const q of S.g.options||[mine]){
      const i=BANK.gossip.indexOf(q);
      if(i>=0) o.gossip=mark(o.gossip,"gossip",i);
    }
  } else {
    for (const [q, i] of L) if (BANK[q]?.[i]) o[q] = mark(o[q], q, i);
  }
  store.set("seen", o);
}
// 單機：mode 是 local（一支手機輪流）或 solo（跟電腦練）
export class Here extends Bus {
  constructor(mode, players, saved) {
    super(); this.mode = mode; this.up = true; this.off = 0; this.lag = 0; const S = saved || freshState(mode); this.T = new Table(S);
    if (!saved) players.forEach(p => this.T.addPlayer(p.id, p.name, p.av, p.bot)); this.L = new Live(this.T, (m, views) => this.emit(m.t, views ? views(this.me) : m), () => this.changed());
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
  sel() { if (this.mode !== "local") return; const S = this.T.S, g = S.g, first = S.players.find(p => p.on)?.id; if (!g || g.ph === "end") { this.me = first; return; } const full = this.T.viewFor(first).g, wait = full.need.filter(i => !(i in g.v)); this.me = S.game==="sheep" ? g.t : wait[0] || (g.ph === "give" && g.by) || (g.ph === "ready" && g.from) || (g.t && this.T.on(g.t) ? g.t : first); }
  changed() { this.L.sync(); this.sel(); this.T.S.v++; this.S = this.T.viewFor(this.me); noteSeen(this.T.S); this.keep(); this.emit("s"); this.plan(); }
  plan() { clearTimeout(this.tm); if (this.dead) return; const d = this.T.dueAt(); if (d < Infinity) this.tm = setTimeout(() => { if (this.T.pump()) this.changed(); else this.plan(); }, Math.max(0, d - Date.now())); }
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
      if (this.T.S.game === "run" && g?.ph === "play") runHint(this.T,g,this.me,m);
      else if (g?.seed && g.ids) (this.T.hint ||= {})[this.me] = [g.seed, m.d[0],m.moved];
      this.ghosts();
    }
  }
  // 練習模式的電腦進度，醉步照實際起跳時間跑
  ghosts() { const S = this.T.S, g = S.g; if (g?.ph !== "play") return; const s = (Date.now() - g.since) / 1000; for (const p of S.players) { const w = p.bot && this.T.bw?.[p.id];
    if (p.bot && GAMES[S.game]?.score && S.game!=="run" && p.id in g.v) { this.emit("pos", { p: p.id, d: [g.v[p.id], 0, 1] }); continue; }
    if (!w?.a || w.a[0] !== "score") continue;
    if (S.game === "run" && w.a[3]?.seed === g.seed) {
      const r = w.runner ||= runnerState(g.seed), taps = w.a[3].taps;
      w.next ??= 0;
      while (w.next < taps.length && taps[w.next] <= s) tapRun(r,taps[w.next++]);
      this.emit("pos",{p:p.id,d:runPos(advanceRun(r,Math.min(25,s)))});
      continue;
    }
    if(Array.isArray(w.a[3])) this.emit("pos",{p:p.id,d:progress(w.a,Math.min(s*1000,g.stop?g.stop-g.since:Infinity))});
  } }
  close() { this.dead = true; this.picture = this.ink = null; clearTimeout(this.tm); this.L.stop(); globalThis.document?.removeEventListener?.("visibilitychange", this.visibility); } leave() { store.set(this.mode === "local" ? "table" : "solo", null); this.close(); }
}
