// 判錯誰喝：隨機打法跑真裁判，照說明三句規則另外算一份該喝名單。
// 這裡不呼叫裁判的計分函式，只讀玩家送出的動作和攤開的牌面。
import { Table, freshState, teamMode } from "../../shared/engine.js";
import { GAMES, runHint, badSpy, runResult } from "../../shared/games.js";
import { Live } from "../../shared/live.js";
import * as A from "../../shared/arena.js";
import * as N from "../../shared/snake.js";
import * as U from "../../shared/sumo.js";
import * as TG from "../../shared/tag.js";
import * as ST from "../../shared/seat.js";
import * as TK from "../../shared/tank.js";
import * as SP from "../../shared/splash.js";
import * as DG from "../../shared/dodge.js";
import * as RC from "../../shared/race2.js";
import * as FL from "../../shared/floor.js";
import * as GN from "../../shared/gun.js";
import * as TU from "../../shared/tug.js";

export const clock = { t: 1.8e12 };
let seed = 1;
const next = () => { seed = seed + 0x6d2b79f5 >>> 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) >>> 0; };
export const reseed = n => { seed = n >>> 0; };
export const rnd = n => next() % n;
const chance = p => next() / 2 ** 32 < p;
const pick = a => a[rnd(a.length)];
Date.now = () => clock.t;
Math.random = () => next() / 2 ** 32;
crypto.getRandomValues = a => { for (let i = 0; i < a.length; i++) a[i] = next(); return a; };

const brains = { brawl: (w, i, dt) => A.botThink(w, i, dt), snake: N.botSnake, sumo: U.bot, tag: TG.bot, seat: ST.bot, tank: TK.bot, splash: SP.bot, dodge: DG.bot, race2: RC.bot, floor: FL.bot, gun: GN.bot, tug: TU.bot };
const uniq = a => [...new Set(a)];
const count = a => { const c = {}; for (const x of a) c[x] = (c[x] || 0) + 1; return c; };
const lows = (ids, f) => { const m = Math.min(...ids.map(f)); return ids.filter(i => f(i) === m); };
// 比輸贏：最低的喝，全部一樣就沒人喝
const bottom = (ids, cmp) => {
  const last = ids.filter(i => ids.every(j => cmp(i, j) <= 0));
  return last.length === ids.length ? [] : last;
};
const by = f => (i, j) => { const a = f(i), b = f(j); for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return a[k] - b[k]; return 0; };

export function setup(k, n, opt = 0, bots = 0) {
  const T = new Table(freshState("room"));
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "客" + i, [0, 0], i >= n - bots);
  if (!T.act("p0", "lob", k)) return null;
  if (opt && !T.act("p0", "opt", opt)) return null;
  if (!T.act("p0", "start")) return null;
  return T;
}

// 每款沒有電腦打法的，用隨機真人動作補上
export function human(T, g, id, tie) {
  const k = T.S.game, d = GAMES[k], others = T.ids.filter(i => i !== id);
  const seen = id in g.v;
  if (k === "quip") {
    if (g.ph === "write") { const i = g.D.findIndex(z => z.p.includes(id) && !z.a[z.p.indexOf(id)]); return i < 0 ? null : ["text", [i, tie ? "同一句" : "句" + rnd(tie ? 2 : 999)]]; }
    if (g.ph === "vote" && !seen && d.need(T, g).includes(id)) return ["vote", rnd(T.viewFor(id).g.box.length)];
    return null;
  }
  if (k === "sign") {
    if (seen || !d.need(T, g).includes(id)) return null;
    if (g.ph === "make") return ["text", "店" + rnd(tie ? 2 : 999)];
    if (g.ph === "vote") return ["vote", rnd(g.cards.length)];
    return ["name", pick(others)];
  }
  if (k === "letter") {
    if (seen || !d.need(T, g)?.includes(id)) return null;
    if (g.ph === "write") return ["text", "信" + rnd(tie ? 2 : 999)];
    if (g.ph === "read") return ["vote", tie ? others[0] : pick(others)];
    const t = d.targets(g).filter(i => T.active(i)); return t.length ? ["name", pick(t)] : null;
  }
  if (k === "gossip") {
    if (seen || !d.need(T, g)?.includes(id)) return null;
    return g.ph === "pick" ? ["pick", rnd(3)] : ["guess", chance(.4) ? g.L.find(e => e.x === id).p : pick(others)];
  }
  if (k === "spy") {
    if (seen || !d.need(T, g)?.includes(id)) return null;
    if (g.ph === "word") return ["seen", null];
    if (g.ph === "talk") { const s = ["週末會碰到", "朋友喜歡", "有點貴", "涼爽", "好玩"].find(x => !badSpy(d.word(g, id), x)); return s ? ["said", s] : null; }
    return ["vote", pick((g.runoff || d.alive(T, g)).filter(i => i !== id).concat(others[0]))];
  }
  if (k === "stroke") {
    if (g.ph === "word" && !seen) return ["seen", null];
    if (g.ph === "draw" && g.t === id) return ["ink", [[0, 9, 20, 20, 300, 300]]];
    if (g.ph === "vote" && !seen) return ["vote", chance(.4) && g.fake !== id && (!g.runoff || g.runoff.includes(g.fake)) ? g.fake : pick((g.runoff || g.ids).filter(i => i !== id).concat(others[0]))];
    return null;
  }
  if (k === "chain") {
    if (seen || !g.ids.includes(id) || g.blank?.includes(id) || g.ph === "show") return null;
    if (g.ph === "pick") return id === g.by ? ["pick", pick(g.ids.filter(i => i !== id && i !== g.hero))] : null;
    if (g.ph === "poll") { const b = pick(g.order); return ["funny", [b, rnd(g.books[b].length)]]; }
    return d.task(g, id) === "draw" ? ["ink", [[0, 9, 20, 20, 300, 300]]] : ["text", "話" + rnd(99)];
  }
  if (k === "draw") {
    if (g.ph !== "draw" || g.t === id || seen || T.now() < g.locks[id]) return null;
    T.ink = [{ w: 9, p: [20, 20, 300, 300] }]; return ["guess", rnd(4)];
  }
  if (k === "brow") {
    if (g.ph === "ready") return g.t === id ? ["start", null] : null;
    if (g.ph === "play" && g.refs.includes(id) && T.now() - g.since > 300) return [chance(T.sour ? .15 : .75) ? "hit" : "skip", null];
    return null;
  }
  if (k === "soup") {
    if (id !== g.t) return null;
    if (g.ph === "ask") return g.n && chance(.12) ? ["solved", null] : ["ans", rnd(3)];
    if (g.ph === "who") return ["winner", pick(others)];
  }
  if (k === "king") {
    if (g.ph === "king") { if (id !== g.t) return null; if (!g.q) return ["task", rnd(3)]; const c = g.deck.filter(i => T.active(i) && !g.pair.includes(i)); return c.length ? ["give", g.deck.indexOf(pick(c)) + 1] : null; }
    if (g.acting) return id === g.pair[g.actor] ? [chance(.9) ? "perform" : "pass", null] : null;
    return !seen && d.need(T, g)?.includes(id) ? ["vote", pick(g.pair)] : null;
  }
  if (k === "bottle") {
    if (g.ph === "ready") return id === g.from ? ["spin", null] : null;
    if (id !== g.t) return null;
    if (g.ph === "choose") return ["kind", pick(["ask", "dare"])];
    if (g.ph === "card") return [chance(.6) ? "done" : "drink", null];
    return null;
  }
  if (k === "bomb") return g.ph === "run" && id === g.t ? ["pass", null] : g.ph === "run" && g.last && id !== g.last && chance(.15) ? ["reject", null] : null;
  if (k === "deep") return id === T.S.host ? ["closeTalk", null] : null;
}
export function botMove(T, g, id, tie) {
  const k = T.S.game, d = GAMES[k];
  if (d.score) {
    if (g.ph !== "play" || id in g.v) return null;
    if (k === "run") return null;
    const a = d.bot(T, g, id); if (!a) return null;
    let x = a[1];
    if (tie) x = k === "tray" ? 20000 + 900 : 1 + rnd(2);
    if (k === "tray") x = Math.floor(x / 10000) * 10000 + Math.min(x % 10000, 2000);
    if (k === "stack" || k === "rush") (T.hint ||= {})[id] = [g.seed, x];
    return ["score", x];
  }
  if (k === "timer") return g.ph === "play" && !(id in g.v) ? ["score", null] : null;
  if (tie && k === "far" && !(id in g.v)) return ["num", g.a + pick([-2, 2, 3])];
  if (tie && k === "bowl" && !(id in g.v)) return ["keep", g.tries?.[id] || 0];
  const a = d.bot(T, g, id);
  return a && [a[0], a[1]];
}

// 跑一局。回傳 { T, g, log } ，log 是另一份帳本，記每一次收下的動作
export function play(k, n, { opt = 0, bots = 0, idle = 0, tie = false, chaos = null, tail = false, offAt = 0, offWho = null, offFor = 3000, cut = null, sour = 0 } = {}) {
  const T = setup(k, n, opt, bots); if (!T) return null;
  T.sour = sour;
  const d = GAMES[k], log = { v: {}, rounds: [], quit: new Set(), off: {}, gap: 0, dead: [], events: [] };
  const lazy = new Set(T.ids.filter(i => !T.P(i).bot && chance(idle)));
  const before = Object.fromEntries(T.S.players.map(p => [p.id, p.sips]));
  const g0 = T.S.g, wait = {};
  let chaosAt = chaos ? clock.t + 1500 + rnd(9000) : Infinity, backAt = Infinity, gone = null, steps = 0, froze = 0;
  if (offAt) chaosAt = offAt;
  const churn = () => {
    if (cut && !gone && T.S.g.ph !== "end") { gone = cut(T, T.S.g) || null; if (gone) { log.events.push(["off", gone, T.S.g.ph]); T.lost(gone); backAt = clock.t + 40000; } }
    // 交了票或已公布結果，切出去回訊息，結算後才回來
    if (chaos === "flick") { const G = T.S.g, some = T.ids.filter(i => !T.P(i).bot && T.S.st.includes(i)); chaosAt = Infinity; if (!gone && G.ph !== "end") { const L = ["show", "lift"].includes(G.ph) ? some : some.filter(i => i in (G.v || {})); if (L.length && chance(G.ph === "show" && T.S.game === "sheep" && G.round < 3 ? .05 : .35)) { gone = pick(L); log.events.push(["off", gone, G.ph]); T.lost(gone); backAt = clock.t + 20000; } } }
    if (offAt && clock.t >= chaosAt) { chaosAt = Infinity; if (T.S.g.ph === "end") return; gone = offWho; log.events.push(["off", gone, T.S.g.ph]); T.lost(gone); backAt = clock.t + offFor; return; }
    if (clock.t >= chaosAt) {
      chaosAt = Infinity; const people = T.ids.filter(i => !T.P(i).bot && T.S.st.includes(i));
      gone = chaos === "host" ? T.S.host : pick(people); if (!gone || people.length < 2 || T.S.g.ph === "end") return;
      log.events.push([chaos, gone, T.S.g.ph]);
      if (chaos === "quit") { T.drop(gone, false, true); log.quit.add(gone); }
      else { T.lost(gone); backAt = clock.t + (chaos === "host" ? 14000 : 1000 + rnd(6000)); }
    }
    if (clock.t >= backAt) { backAt = Infinity; T.addPlayer(gone); }
  };
  const note = () => {};
  // 電腦和真人都走同一個入口，收下的票才記
  const act = T.act.bind(T); let asked = T.S.g;
  T.act = (id, a, x, r) => {
    const g = T.S.g, ph = g?.ph, h = JSON.stringify(g), late = g?.due && clock.t >= g.due, ok = act(id, a, x, r);
    if (g !== asked) { asked = g; log.final = {}; }
    if (g && !late && r === g.r | 0 || ok) if (JSON.stringify(g) !== h || T.S.g !== g) { log.rounds.push({ ph, id, a, x }); if (a === "vote" || a === "funny") (log.final ||= {})[id] = x; }
    return ok;
  };
  let live = null;
  while (T.S.g && T.S.g.ph !== "end") {
    if (++steps > 9000) { log.stuck = T.S.g.ph; break; }
    churn();
    const g = T.S.g; if (!g || g.ph === "end") break;
    if (g.ph === "ready" && d.live) { T.act(T.S.host, "go", null, g.r); continue; }
    if (d.live && (g.ph === "play" || g.ph === "count")) {
      if (!live) { live = new Live(T, () => {}, () => {}); live.schedule = () => {}; }
      live.sync();
      clock.t += 33;
      if (g.ph === "count" && clock.t >= g.due) { T.pump(); live.sync(); }
      const w = live.w; if (!w) continue;
      if (!live.pre && !T.S.waitBack && !T.S.resumeAt) for (const id of g.order || T.roster) {
        if (T.P(id).bot || lazy.has(id) || !T.active(id) || live.decision) continue;
        const b = (w.b || w.s || w.p)[id];
        live.played.add(id); T.moved(); b.played = true; b.steered = true; if ("walked" in b) b.walked = 1;
        brains[d.live](w, id, .033);
      }
      log.w = w; log.lazy = lazy; live.loop(); T.pump();
      continue;
    }
    if (k === "run" && g.ph === "play") {
      if (!log.run) { log.run = {}; for (const id of T.ids) if (!T.P(id).bot && !lazy.has(id)) log.run[id] = tie ? [.4, 1.7, 3.1] : d.bot(T, g, id)[3].taps.slice(); }
      const due = Object.entries(log.run).flatMap(([id, l]) => l.map(t => [t, id])).sort((a, b) => a[0] - b[0])[0];
      if (due && clock.t - g.since >= due[0] * 1000) { log.run[due[1]].shift(); if (T.active(due[1])) runHint(T, g, due[1], { course: g.seed, d: [0], tap: due[0] }); }
      else { clock.t = Math.min(clock.t + 100, Math.max(clock.t + 1, g.due)); T.pump(); }
      continue;
    }
    // 換一個階段就重新決定誰這次不出手、幾點出手
    const key = g.r + g.ph, moves = [];
    for (const id of T.ids) {
      if (T.P(id).bot || !T.S.st.includes(id) || T.S.waitBack || T.S.resumeAt > clock.t) continue;
      const slot = key + id; if (lazy.has(id) && !(["bottle", "bomb", "soup", "deep"].includes(k))) continue;
      wait[slot] ??= tail && (g.endAt || g.due) ? Math.max(clock.t, (g.endAt || g.due) - 900 - rnd(80)) : clock.t + 300 + rnd(d.score ? 14000 : 2600);
      moves.push([wait[slot], id, slot]);
    }
    moves.sort((a, b) => a[0] - b[0]);
    const at = Math.min(T.dueAt(), backAt, chaosAt);
    let acted = false;
    for (const [when, id, slot] of moves) {
      if (when >= at) break;
      const tNow = Math.max(clock.t, when), save = clock.t; clock.t = tNow;
      const a = d.bot && !["spy"].includes(k) ? botMove(T, g, id, tie) : human(T, g, id, tie);
      if (!a) { clock.t = save; delete wait[slot]; wait[slot] = tNow + 400; if (tNow + 400 >= at) continue; continue; }
      if (k === "timer") { a[1] = Math.round((clock.t - g.at) / 10); if (!tail) { const goal = g.at + g.goal * 10 + (tie ? pick([-300, 300]) : rnd(4000) - 2000); if (clock.t < goal) { wait[slot] = goal; clock.t = save; continue; } } }
      const ph = g.ph, h = JSON.stringify(g);
      T.act(id, a[0], a[1], g.r);
      if (JSON.stringify(g) !== h || T.S.g !== g) note({ ph, r: g.r }, id, a[0], a[1]);
      else if (tail) log.dead.push([k, ph, id, a[0]]);
      wait[slot] = clock.t + 350 + rnd(900); acted = true;
      if (k === "sneak" && g.ph === "night") wait[slot] = clock.t + (d.bot(T, g, id)?.[2] || 400); break;
    }
    if (acted) continue;
    const soon = Math.min(at, ...moves.map(m => wait[m[2]] ?? Infinity).filter(t => t > clock.t));
    if (!Number.isFinite(soon)) { log.stuck = g.ph; break; }
    froze = soon <= clock.t ? froze + 1 : 0; if (froze > 50) { log.stuck = g.ph; break; }
    clock.t = Math.max(clock.t, soon); T.pump(); if (live) live.sync();
  }
  live?.stop();
  log.endAt = clock.t;
  const g = T.S.g; log.paid = Object.fromEntries(T.S.players.map(p => [p.id, p.sips - (before[p.id] || 0)])); log.lazy = lazy;
  return { T, g, log, k, n };
}

// ── 獨立計算：照說明該喝的人（含電腦），回傳 null 代表規則沒規定 ──
export function expected({ T, g, log, k }) {
  const d = GAMES[k], st = T.S.st, quit = [...log.quit], P = i => T.P(i);
  if (g.void || g.early) return null;
  if (g.forfeit) return quit;
  const L = g.A && g.B?.length ? [g.A, g.B] : g.nt === 3 ? [0, 1, 2].map(t => st.filter(i => g.tms[i] === t)) : g.nt === 2 ? [0, 1].map(t => st.filter(i => g.tms[i] === t)) : null;
  // 沒出手或離席只罰本人，其他人免喝
  const teamLow = f => { const v = L.map(f), m = Math.min(...v); return v.filter(x => x === m).length > 1 ? [] : L[v.indexOf(m)]; };
  const mean = f => l => l.reduce((s, i) => s + f(i), 0) / l.length, sum = f => l => l.reduce((s, i) => s + f(i), 0);
  if (d.score) {
    const val = Object.fromEntries(g.top), out = uniq([...st.filter(i => g.idle?.[i] || g.noJump?.[i]), ...quit]);
    if (out.length) return out;
    const lowBy = (...fs) => { const v = L.map(l => fs.map(f => f(l))), c = (a, b) => { const j = a.findIndex((n, j) => n !== b[j]); return j < 0 ? 0 : a[j] - b[j]; }, o = v.map((_, i) => i).sort((a, b) => c(v[a], v[b])); return c(v[o[0]], v[o[1]]) ? L[o[0]] : []; };
    if (L && k === "run") return lowBy(sum(i => val[i]), mean(i => -(g.falls?.[i] || 0)), mean(i => g.good?.[i] || 0), mean(i => g.cm?.[i] || 0));
    if (L && k === "stack") return lowBy(mean(i => val[i]), mean(i => -(g.off?.[i] || 0)));
    if (L) return k === "tray" ? (() => { const c = L.map(mean(i => Math.floor(val[i] / 10000))); return c[0] !== c[1] ? L[+(c[1] < c[0])] : teamLow(mean(i => val[i] % 10000)); })() : teamLow(mean(i => val[i]));
    return bottom(st, by(i => k === "rush" ? [val[i], -(g.times?.[i] ?? 33000)] : k === "run" ? [val[i], -(g.falls?.[i] || 0), g.good?.[i] || 0, g.cm?.[i] || 0] : k === "stack" ? [val[i], -(g.off?.[i] || 0)] : k === "tray" ? [val[i], st.every(j => g.held?.[j]) ? g.held[i] : 0] : [val[i]]));
  }
  if (d.live) {
    const row = Object.fromEntries((Array.isArray(g.tab) ? g.tab : []).map(r => [r.id, r]));
    const out = uniq([...st.filter(i => log.lazy.has(i) && !P(i).bot), ...quit]);
    const f = { brawl: i => row[i].cap, tank: i => row[i].k, gun: i => row[i].k, sumo: i => row[i].ko - row[i].misses, floor: i => -row[i].misses, dodge: i => row[i].k, tag: i => -row[i].misses, snake: i => row[i].n, splash: i => row[i].k, tug: i => g.taps[i] }[k];
    if (k === "seat" && !L && st.some(i => row[i].sits > 0) && st.some(i => row[i].rd === 1 && !row[i].sits)) return st.filter(i => row[i].rd === 1 && !row[i].sits);
    if (out.length) return out;
    if (k === "seat") { const champ = st.find(i => row[i].rd === 99); if (L && champ) return L.find(l => !l.includes(champ)); return null; }
    if (k === "race2") { const place = i => 1 + st.filter(j => row[j].time && (!row[i].time || row[j].time < row[i].time) || !row[j].time && !row[i].time && row[j].s > row[i].s).length; if (!L) return bottom(st, by(i => [-place(i)])); const s = L.map(sum(place)); return s[0] !== s[1] ? L[+(s[1] > s[0])] : L.find(l => !l.some(i => place(i) === 1)); }
    if (L) return teamLow(k === "tug" ? mean(f) : sum(f));
    return bottom(st, by(i => k === "brawl" ? [f(i), row[i].ko] : [f(i)]));
  }
  const R = log.rounds, acts = ph => R.filter(r => r.ph === ph);
  const judgedOut = idle => uniq([...idle, ...quit]);
  switch (k) {
    case "timer": { const v = Object.fromEntries(g.tab.map(r => [r[0], r[1]])), out = judgedOut(st.filter(i => !v[i])); return out.length ? out : bottom(st, by(i => [-Math.abs(v[i] - g.goal)])); }
    case "bowl": { const pts = c => { const m = count(c), ks = Object.keys(m).map(Number); if (ks.length === 1) return 100 + ks[0]; if (ks.length === 2) return 2 * Math.max(...ks); return ks.filter(x => m[x] === 1).reduce((a, b) => a + b, 0); }, out = judgedOut(st.filter(i => !P(i).bot && !R.some(r => r.id === i))); return out.length ? out : bottom(st, by(i => [pts(g.v[i])])); }
    case "far": { const out = judgedOut(st.filter(i => !(i in g.no))); return out.length ? out : bottom(st, by(i => [-Math.abs(g.no[i] - g.a)])); }
    case "react": { const out = judgedOut(st.filter(i => !g.acted[i])); return out.length ? out : bottom(st, by(i => [g.pt[i] || 0, -(g.ms[i] || 0)])); }
    case "slide": { const row = Object.fromEntries(g.tab.map(r => [r.id, r])), out = judgedOut(st.filter(i => row[i].idle)); if (out.length) return out; const pt = i => g.cups.filter(c => c.id === i).reduce((s, c) => s + (c.y > 1000 ? 0 : c.y >= 870 ? 3 : c.y >= 660 ? 2 : c.y >= 450 ? 1 : 0), 0) - (g.hits || []).filter(h => h.id === i).length; return L ? teamLow(mean(pt)) : bottom(st, by(i => [pt(i)])); }
    case "gate": { const out = judgedOut(st.filter(i => !g.played[i])); return out.length ? out : bottom(st, by(i => [g.pt[i]])); }
    case "draw": { const ids = st.filter(i => !quit.includes(i)), s = Object.fromEntries(st.map(i => [i, 0])); for (const x of g.scores) for (const i in x.gain) s[i] += x.gain[i]; return quit.length ? quit : bottom(ids, by(i => [s[i]])); }
    case "mine": return st.filter(i => g.log.some(e => e[1] === i && g.bad.includes(e[2])));
    case "fib": {
      const miss = st.filter(i => g.missing?.includes(i) || !g.hit[i] && !(i in g.votes) || quit.includes(i)); if (miss.length) return miss;
      const own = i => g.box.find(b => b[1].includes(i)), right = i => g.hit[i] || g.box[g.votes[i]][0] === g.a;
      return bottom(st, by(i => [+!!right(i) + Object.values(g.votes).filter(v => g.box[v][1].includes(i)).length, g.hit[i] ? 0 : -Math.abs(Number(own(i)[0]) - Number(g.a))]));
    }
    case "liar": { if (g.timeout) return [g.by]; const [n, f, who] = g.bid, c = Object.values(g.d).flat().filter(x => x === 1 || x === f).length; return [c >= n ? g.by : who]; }
    case "raid": { if (!g.hp) return []; const none = g.idle; return none.length ? none : lows(st, i => g.cnt[i].n); }
    case "haunt": { if (g.ev.got.length) return st.filter(i => g.pos[i] <= g.gp); return bottom(st, by(i => [g.pos[i]])); }
    case "shrimp": return st.filter(i => g.bets[i] == null || g.bets[i] === g.rk[2]);
    case "likely": { const v = log.final, c = count(Object.values(v)), m = Math.max(...Object.values(c)), top = st.filter(i => c[i] === m && i !== g.first); return uniq([...top, ...g.miss]); }
    case "minor": { const miss = st.filter(i => !(i in g.v)); return uniq([...miss, ...st.filter(i => g.v[i] === g.side)]); }
    case "never": { const v = log.final, yes = Object.values(v).filter(x => x[0] === 1).length, dist = i => Math.abs(v[i][1] - yes), a = st.filter(i => i in v), m = Math.max(...a.map(dist)); return uniq([...st.filter(i => !(i in v)), ...a.filter(i => m > 0 && dist(i) === m)]); }
    case "know": { const v = log.final, o = st.filter(i => i !== g.t), right = o.filter(i => v[i] === v[g.t]), all = o.every(i => i in v); return !right.length && all ? [g.t] : o.filter(i => !right.includes(i)); }
    case "sheep": {
      const lost = {}, pts = Object.fromEntries(st.map(i => [i, 0]));
      for (const e of g.log) { if (e.missed) lost[e.p] = 1; else if (e.late) lost[e.x] = 1; else pts[(e.flip === !!e.card) ? e.x : e.p]++; }
      return Object.keys(lost).length ? Object.keys(lost) : bottom(st.filter(i => !quit.includes(i)), by(i => [pts[i]]));
    }
    case "quip": return uniq(g.D.flatMap(z => { const no = z.p.filter((p, i) => !z.a[i]); if (no.length) return no; const m = Math.min(...z.n); return z.n.every(x => x === m) ? [] : z.p.filter((p, i) => z.n[i] === m); }));
    case "sign": return uniq([...st.filter(i => !g.cards.some(c => c.ids.includes(i))), ...Object.values(g.named)]);
    case "letter": return uniq([...(g.missing || []), ...g.log.flatMap(e => { const o = Object.values(e.votes).filter(Boolean); return o.filter(x => e.authors.includes(x)).length * 2 > o.length ? e.authors : Object.values(e.named); })]);
    // 猜對作者喝，猜錯自己喝，沒交也喝；猜到沒交的人那句，猜錯不罰。場上已經公布過的都算
    case "gossip": return uniq([...(g.miss || []), ...g.log.map(e => e.guess && (e.fill || e.guess === e.p) ? e.p : e.x)]).filter(i => !quit.includes(i));
    case "brow": {
      const out = uniq(g.log.filter(l => l.miss || l.left).map(l => l.t)); if (out.length) return out;
      if (g.coop) return g.pt[0] < 6 ? st : [];
      return g.pt[0] !== g.pt[1] ? L[+(g.pt[1] < g.pt[0])] : g.errors[0] !== g.errors[1] ? L[+(g.errors[1] > g.errors[0])] : [];
    }
    case "soup": return g.ok ? [g.t] : st.filter(i => i !== g.t);
    case "spy": return g.win === "tie" ? [] : g.ids.filter(i => T.on(i) && g.spy.includes(i) === (g.win === "civ"));
    case "stroke": return g.how === "tie" ? [] : g.votes && Object.keys(count(Object.values(g.votes))).length ? (g.top[0] === g.fake ? [g.fake] : st.filter(i => i !== g.fake && !quit.includes(i))) : null;
    case "sneak": {
      const thief = st.find(i => g.card[i] === "thief"), v = g.votes, here = st.filter(i => !quit.includes(i));
      if (g.short) return [thief];
      if (g.how === "none") return here.filter(i => !(i in v));
      const c = count(Object.values(v)), m = Math.max(...Object.values(c)), top = Object.keys(c).filter(i => c[i] === m), caught = top.length === 1 && top[0] === thief;
      return here.filter(i => !(i in v) && T.active(i) || i in v && (i === thief ? caught : !caught && v[i] !== thief));
    }
    case "king": return g.timeoutKing ? (T.active(g.t) ? [g.t] : null) : g.quit ? [g.quit] : g.pair.filter((p, i) => !(g.counts[i] > g.counts[1 - i]));
    case "bomb": return [g.t];
    case "chain": { const no = g.blank.filter(i => !quit.includes(i)); return no.length ? no : null; }
    case "bottle": return null;
    case "deep": return [];
  }
}
