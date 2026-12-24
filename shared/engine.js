// 一桌的狀態與流程。伺服器（連線房間）和瀏覽器（單機、練習）跑的是同一份。
// 狀態 S 是純 JSON；g 是目前這一局。g.r 是回合代號，舊回合送來的動作一律不算。
import { GAMES, has } from "./games.js";
import * as C from "./content.js";

export const VESSELS = ["beer", "mug", "wine", "shot", "whisky", "bamboo", "tea", "yakult"];
export const DRINKS = ["beer", "stout", "red", "plum", "tea", "milk", "sour", "water"];
export const MAX = 12;
const GRACE = 25000;

const rnd32 = () => crypto.getRandomValues(new Uint32Array(1))[0];
export const uid = (n = 12) => [...crypto.getRandomValues(new Uint8Array(n / 2))].map(x => x.toString(16).padStart(2, "0")).join("");
export const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, " ").trim().slice(0, n);

export const PLANS = [
  { n: "熱身小菜", d: "約 20 分鐘，兩個人就能開。", min: 2, p: [["bottle", 2], ["roach", 1], ["never", 3], ["code", 1], ["stack", 1]] },
  { n: "招牌合菜", d: "約 60 分鐘，四個人以上最熱鬧。", min: 3, p: [["react", 2], ["likely", 3], ["mine", 1], ["snake", 2], ["liar", 2], ["water", 1], ["draw", 3], ["shrimp", 2], ["quip", 2], ["tug", 1], ["bomb", 2]] },
  { n: "打烊不走", d: "約 50 分鐘，越玩越慢，越聊越深。", min: 3, p: [["never", 3], ["know", 3], ["deep", 3, 1], ["letter", 1], ["water", 1], ["wave", 2], ["deep", 3, 2], ["deep", 3, 3]] },
];

export function freshState(mode) {
  return { v: 0, mode, code: null, host: null, players: [], opt: {}, lob: null, game: null, g: null, plan: null, rcp: null, wish: {}, cnt: {}, decks: {}, pack: null, sip: null, at: Date.now(), lv: 0, last: {} };
}

export class Table {
  constructor(S, { onEnd } = {}) { this.S = S; this.onEnd = onEnd; this.ink = []; }

  // ---- 小工具 ----
  now() { return Date.now(); }
  rnd(n) { return rnd32() % n; }
  pick(a) { return a[this.rnd(a.length)]; }
  shuf(a) { a = [...a]; for (let i = a.length; i > 1;) { const j = this.rnd(i--); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  P(id) { return this.S.players.find(p => p.id === id); }
  get ids() { return this.S.players.filter(p => p.on).map(p => p.id); }
  on(id) { return !!this.P(id)?.on; }
  get any() { return this.pick(this.ids); }
  get opt() { return this.S.opt[this.S.game || this.S.lob] || 0; }
  get local() { return this.S.mode === "local"; }
  next(id, among, dir = 1) {
    const a = this.S.players, i = Math.max(0, a.findIndex(p => p.id === id));
    for (let k = 1; k <= a.length; k++) { const p = a[(i + dir * k + a.length * 2) % a.length]; if (p.on && (!among || among.includes(p.id))) return p.id; }
    return id;
  }
  // 抽題：自訂題庫先抽。內建題先挑這桌沒出過、在座的人也都沒玩過的；真的全部出完，才從最久以前的開始重複
  draw(kind, list) {
    const S = this.S, pk = S.pack, use = pk?.kind === kind ? pk.items : null;
    if (use) { const k = "x" + kind; S.decks[k] ??= this.shuf(use.map((_, i) => i)); if (S.decks[k].length) return use[S.decks[k].pop()]; }
    const used = (S.used ||= {})[kind] ||= [], at = new Map(used.map((x, i) => [x, i + 1])), B = S.players.filter(p => p.on && S.qz?.[p.id]?.[kind]).map(p => C.bits(S.qz[p.id][kind]));
    let best = Infinity, L = []; list.forEach((_, i) => { const z = (at.get(i) || 0) * 100 + B.reduce((n, b) => n + C.saw(b, i), 0); if (z < best) { best = z; L = []; } if (z === best) L.push(i); });
    const i = this.pick(L), o = used.indexOf(i); if (o >= 0) used.splice(o, 1); used.push(i); (S.lq ||= []).push([kind, i]); return list[i];
  }
  drink(who, n = 1, why = "") {
    who = who.filter(i => this.P(i)); if (!who.length) return;
    who.forEach(i => { const p = this.P(i); p.sips += n; p.hits++; });
    this.S.sip = { id: uid(8), who, n, why };
  }
  win(who) { who.forEach(i => { const p = this.P(i); if (p) p.wins++; }); }
  knew(p, t, ok) { const q = this.P(p); if (!q) return; const k = q.k[t] ||= [0, 0]; k[1]++; if (ok) k[0]++; }
  best(id, key, v, low) { const p = this.P(id); if (!p) return; const o = p.b[key]; if (o === undefined || (low ? v < o : v > o)) p.b[key] = v; }
  go(patch) { const g = this.S.g; Object.assign(g, patch); g.r = rnd32() % 1e9; g.since = this.now(); }
  tally() { const S = this.S, k = S.game; S.cnt[k] = (S.cnt[k] || 0) + 1; S.last[k] = this.now(); this.ids.forEach(i => this.P(i).rounds++); }
  end(patch = {}) { this.tally(); this.go({ ph: "end", due: 0, ...patch }); }

  // ---- 玩家 ----
  addPlayer(id, name, av, bot) {
    let p = this.P(id);
    if (p) { p.on = true; p.off = 0; if (name) p.name = name; if (av) p.av = av; return p; }
    if (this.S.players.length >= MAX) return null;
    p = { id, name: name || "無名", av: av || [0, 0], on: true, off: 0, sips: 0, hits: 0, wins: 0, rounds: 0, k: {}, b: {} };
    if (bot) p.bot = 1;
    this.S.players.push(p);
    if (!this.S.host) this.S.host = id;
    return p;
  }
  // 斷線先記時間，寬限內回來就當沒事
  lost(id) { const p = this.P(id); if (p?.on) p.off = this.now(); }
  drop(id, remove) {
    const p = this.P(id); if (!p) return;
    const was = p.on, nx = this.next(id, this.S.g?.ids);
    p.on = false; p.off = 0;
    delete this.S.wish[id];
    if (this.S.host === id) { const h = this.S.players.find(q => q.on && !q.bot); if (h) this.S.host = h.id; }
    if (was && this.S.g && this.S.g.ph !== "end" && this.ids.length) {
      const d = GAMES[this.S.game];
      if (this.ids.length < Math.min(2, d.min)) this.clear();
      else if (d.gone) d.gone(this, this.S.g, id, nx);
      else if (this.S.g.t === id) this.S.g.t = nx;
      this.settle();
    }
    if (remove) this.S.players = this.S.players.filter(q => q.id !== id);
  }

  // ---- 流程 ----
  clear() { this.S.g = this.S.game = this.S.lob = null; this.ink = []; }
  can(k) { const d = has(k) && GAMES[k]; return !!d && this.ids.length >= d.min && !(this.local && d.phones) && !(this.S.mode === "solo" && ["spy", "draw", "deep"].includes(k)); }
  begin(k, prev) {
    this.S.game = k; this.S.lob = null; this.S.wish = {}; this.ink = [];
    this.S.g = { ph: "", v: {}, due: 0 }; this.S.lq = [];
    const o = GAMES[k].start(this, prev || {});
    this.S.g = { v: {}, due: 0, ...o };
    this.go({});
  }
  step() {
    const N = this.S.plan;
    while (++N.i < N.p.length) {
      const [k, , lv] = N.p[N.i];
      if (k === "water" || this.can(k)) { this.clear(); this.S.lob = k; N.done = 0; if (lv !== undefined) this.S.lv = lv; return; }
    }
    this.finish();
  }
  finish() {
    this.clear(); this.S.plan = null;
    this.S.nid ??= uid(16);
    this.S.rcp = { id: this.S.nid, at: this.now(), aw: awards(this.S), q: this.closing() };
    this.onEnd?.(this.S);
  }
  closing() { const lv = this.rnd(4); this.S.lq = []; return this.draw("deep" + lv, C.DEEP[lv]).replace("【全場】", ""); }
  settle() {
    for (let i = 0; i < 4; i++) {
      const g = this.S.g; if (!g || g.ph === "end") return;
      const d = GAMES[this.S.game], n = d.need?.(this, g);
      if (!n || !n.length || !n.every(k => k in g.v)) return;
      const r = g.r; d.open(this, g); if (this.S.g?.r === r) return;
    }
  }
  // 玩家動作。回傳 true 代表狀態有變。
  act(p, a, x, r) {
    const S = this.S, boss = this.local || p === S.host || S.mode === "solo";
    if (!this.P(p)) return false;
    switch (a) {
      case "wish": if (!S.lob && !S.game && (x === null || has(x))) { if (x && S.wish[p] !== x) S.wish[p] = x; else delete S.wish[p]; return true; } return false;
      case "lob": if (boss && this.can(x)) { this.clear(); S.plan = null; S.rcp = null; S.lob = x; return true; } return false;
      case "opt": if (boss && S.lob && Number.isInteger(x) && GAMES[S.lob]?.o?.[x]) { S.opt[S.lob] = x; return true; } return false;
      case "start": if (!boss || !S.lob) return false; if (S.lob === "water") this.step(); else if (this.can(S.lob)) this.begin(S.lob); return true;
      case "menu": if (!boss) return false; this.clear(); S.plan = null; S.rcp = null; return true;
      case "plan": if (!boss || !Number.isInteger(x) || !PLANS[x]) return false; S.rcp = null; S.plan = { x, i: -1, done: 0, p: PLANS[x].p }; this.step(); return true;
      case "skip": if (!boss || !S.plan) return false; this.step(); return true;
      case "bill": if (!boss || S.rcp) return false; this.finish(); return true;
      case "fresh": if (!boss) return false; this.clear(); S.rcp = null; S.plan = null; S.cnt = {}; S.nid = null; S.at = this.now(); S.last = {}; S.players.forEach(q => Object.assign(q, { sips: 0, hits: 0, wins: 0, rounds: 0, k: {}, b: {}, sv: null })); return true;
      case "kick": if (!boss || x === p) return false; this.drop(x, true); return true;
      case "pack": if (!boss) return false; S.pack = x; delete S.decks["x" + x?.kind]; return true;
    }
    const g = S.g; if (!S.game || !g || r !== g.r) return false;
    const d = GAMES[S.game];
    if (a === "next" && (g.ph === "end" || d.free)) {
      const k = S.game; if (d.free) this.tally();
      if (S.plan && ++S.plan.done >= S.plan.p[S.plan.i][1]) this.step();
      else if (!this.can(k)) this.clear();
      else this.begin(k, g);
      return true;
    }
    if (g.ph === "end") return false;
    if (a === "open") { const n = d.need?.(this, g); if (n && Object.keys(g.v).length && !d.phones) d.open(this, g); }
    else d.act?.(this, g, p, a, x);
    this.settle();
    return true;
  }
  // 時間推進：到期的計時、離線太久的人、電腦玩家
  dueAt() {
    let t = Infinity; const g = this.S.g;
    if (g?.due) t = g.due;
    if (g && g.ph !== "end") this.S.players.forEach(p => { if (p.bot && p.on) { const at = this.botAt(p.id); if (at) t = Math.min(t, at); } });
    this.S.players.forEach(p => { if (p.on && p.off) t = Math.min(t, p.off + (p.id === this.S.host ? GRACE / 2 : GRACE)); });
    return t;
  }
  botAt(id) {
    const g = this.S.g, d = GAMES[this.S.game]; if (!d?.bot) return 0;
    this.bw ??= {}; const key = g.r + ":" + g.ph + ":" + (g.t || "") + ":" + Object.keys(g.v).includes(id) + ":" + (g.step || 0);
    const w = this.bw[id];
    if (w?.key === key) return w.at;
    const a = d.bot(this, g, id);
    this.bw[id] = { key, a, at: a ? this.now() + (a[2] ?? 900 + this.rnd(1600)) : 0 };
    return this.bw[id].at;
  }
  pump() {
    let ch = false; const now = this.now();
    for (let guard = 0; guard < 20; guard++) {
      const g = this.S.g;
      if (g?.due && now >= g.due) { g.due = 0; GAMES[this.S.game].tick(this, g); this.settle(); ch = true; continue; }
      if (g && g.ph !== "end") {
        const b = this.S.players.find(p => { if (!p.bot || !p.on) return false; const at = this.botAt(p.id); return at && now >= at; });
        if (b) { const [a, x] = this.bw[b.id].a; this.bw[b.id].at = 0; this.act(b.id, a, x, g.r); ch = true; continue; }
      }
      const z = this.S.players.find(p => p.on && p.off && now >= p.off + (p.id === this.S.host ? GRACE / 2 : GRACE));
      if (z) { this.drop(z.id); ch = true; continue; }
      break;
    }
    return ch;
  }

  // 給某位玩家看的狀態：別人的牌、答案、身分都先拿掉
  viewFor(id) {
    const S = this.S, d = S.game && GAMES[S.game]; let g = S.g;
    if (g) {
      g = { ...g };
      if (g.ph !== "end") {
        if (!d.openV) g.v = Object.fromEntries(Object.entries(g.v).map(([k, x]) => [k, k === id ? x : 1]));
        d.hide?.(g, id, this);
      }
      delete g.due; g.need = d.need && S.g.ph !== "end" ? (d.need(this, S.g) || []) : [];
    }
    const hush = g && g.ph !== "end" && (S.game === "draw" || S.game === "spy");
    return { ...S, g, decks: undefined, used: undefined, qz: undefined, lq: hush ? [] : S.lq, pack: S.pack && { title: S.pack.title, kind: S.pack.kind, n: S.pack.items.length } };
  }
}

export function awards(S) {
  const a = S.players, o = [];
  const say = (t, ps, d) => { if (ps.length && ps.length <= 2) o.push([t, ps.map(p => p.name).join("、"), d]); };
  const top = (f, min, low) => { const v = a.map(f).filter(x => x !== undefined); if (!v.length) return []; const m = low ? Math.min(...v) : Math.max(...v); return low || m >= min ? a.filter(p => f(p) === m) : []; };
  say("今晚贏最多", top(p => p.wins, 2), "桌上最難纏的對手");
  const fast = top(p => p.b.react, 0, true); if (fast.length) say("手最快", fast, `${fast[0].b.react} 毫秒搶到杯子`);
  const st = top(p => p.b.stack, 3); if (st.length) say("蒸籠疊最高", st, `疊了 ${st[0].b.stack} 層`);
  const rn = top(p => p.b.run, 100); if (rn.length) say("最會走回家", rn, `走了 ${rn[0].b.run} 公尺`);
  const rate = p => { const v = Object.values(p.k), n = v.reduce((s, x) => s + x[1], 0); return n >= 3 ? v.reduce((s, x) => s + x[0], 0) / n : 0; };
  say("最懂大家", top(rate, .01), "猜人心最準");
  let bp = null;
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const n = (a[i].k[a[j].id]?.[0] || 0) + (a[j].k[a[i].id]?.[0] || 0); if (n >= 2 && (!bp || n > bp[0])) bp = [n, a[i].name + " 和 " + a[j].name]; }
  if (bp && a.length > 2) o.push(["最有默契", bp[1], `互相猜中 ${bp[0]} 次`]);
  say("吹牛大王", top(p => p.b.bluff ?? 0, 1), "骰盅底下贏最多");
  say("最佳臥底", top(p => p.b.spy ?? 0, 1), "撐到最後沒被抓");
  say("最常被點名", top(p => p.hits, 3), "回家前記得喝水");
  return o.slice(0, 6);
}
