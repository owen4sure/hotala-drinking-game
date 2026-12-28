// 即時對戰的迴圈。伺服器房間和瀏覽器練習模式共用。
// out(msg) 是廣播；結束時把成績交回規則引擎。
import { GAMES, sideOf } from "./games.js";
import * as A from "./arena.js";
import * as N from "./snake.js";
import * as U from "./sumo.js";
import * as TG from "./tag.js";
import * as ST from "./seat.js";
import * as TK from "./tank.js";
import * as SP from "./splash.js";
import * as DG from "./dodge.js";
import * as RC from "./race2.js";
import * as FL from "./floor.js";
import * as GN from "./gun.js";
import * as TU from "./tug.js";
import * as SH from "./shout.js";

const HZ = 30, BEAT = new Set(["tug", "shout"]); // 看時間的遊戲：伺服器卡一下也不能少算
const SNAP = { brawl: A.snap, tag: TG.snap, seat: ST.snap, tank: TK.snap, splash: SP.snap, dodge: DG.snap, gun: GN.snap, snake: N.snapPit }, PRE = new Set(Object.keys(SNAP));
const LIM = { X: 3000, Y: 3000, h: 4, x: 1, y: 1, a: 0, d: 3000, n: 2e9, s: 2e9, l: 5000, p: 10, tile: 4096, rd: 1e6, r: 1e9 };
export class Live {
  constructor(table, out, onChange) { this.T = table; this.out = out; this.onChange = onChange; this.kind = null; this.tm = null; this.pos = {}; }
  // 每次狀態改變後呼叫：該開就開、該停就停
  sync() {
    const S = this.T.S, g = S.g, d = S.game && GAMES[S.game], pre = g?.ph === "count" && PRE.has(d?.live), want = (g?.ph === "play" || pre) && d?.live ? d.live + g.r : null;
    // 倒數時就把場地排好、先送位置，讓每個人看到自己站哪；開始後接著用同一個場地。倒數中有人進出就重排
    const on = want && (g.order || this.T.ids).filter(i => this.T.on(i)), sig = want && PRE.has(d.live) ? JSON.stringify([on, g.cpu, g.A, g.B, g.tms, g.fs, g.map, g.tb]) : null;
    // 倒數和開始的局號不一樣，所以接手時看的是名單，不是局號
    if (this.pre && want && !pre && this.kind === d.live && sig === this.sig) { this.pre = false; this.key = want; this.at = this.last = Date.now(); this.n = 0; return; }
    if (want === this.key && (!this.pre || sig === this.sig)) return;
    this.stop(); if (!want) return; this.key = want; this.sig = sig; this.pre = pre; this.kind = d.live; this.at = Date.now();
    if (this.kind === "tug") g.order ??= [...g.A, ...g.B];
    const ids = (g.order || this.T.ids).filter(i => this.T.on(i)), cpu = Object.keys(g.cpu || {}); this.cpu = cpu; // 電腦來湊人數
    if (this.kind === "brawl") this.w = A.newWorld([...ids, ...cpu].map(id => ({ id, f: g.fs[id], tm: sideOf(g, id) })), g.team, g.map || 0);
    if (this.kind === "snake") { this.w = N.newPit([...ids, ...cpu]); for (const p of this.T.S.players) if (this.w.s[p.id] && !p.bot && !p.off) this.w.s[p.id].man = 1; }
    if (this.kind === "sumo") { this.w = U.newRing([...ids, ...cpu].map((id, i) => ({ id, tm: g.A ? sideOf(g, id) : i })), Math.random, g.tb || 0); this.due = 0; }
    if (this.kind === "tag") this.w = TG.newTag([...ids, ...cpu].map(id => ({ id, f: g.fs[id], tm: sideOf(g, id) })), !!g.A, g.map || 0);
    if (this.kind === "seat") this.w = ST.newSeat([...ids, ...cpu].map(id => ({ id, f: g.fs[id], tm: sideOf(g, id) })), !!g.A, g.map || 0);
    if (this.kind === "tank") this.w = TK.newTank([...ids, ...cpu].map(id => ({ id, tm: g.tms?.[id] })), { team: !!g.A, map: g.map, goal: S.cup ? 3 : undefined });
    if (this.kind === "splash") this.w = SP.fromGame(g);
    if (this.kind === "race2") this.w = RC.fromGame(g);
    if (this.kind === "floor") this.w = FL.fromGame(g);
    if (this.kind === "dodge") this.w = DG.fromGame(g);
    if (this.kind === "gun") this.w = GN.newGun([...ids, ...cpu].map(id => ({ id, f: g.fs[id], tm: g.tms[id] ?? 0 })), { md: g.md, n: g.nt, map: g.map || 0 });
    if (this.kind === "tug") { this.w = TU.newTug(g.A, g.B, g.boost); this.w.t = Math.max(0, Date.now() - g.since) / 1000; }
    if (this.kind === "shout") this.w = SH.newShout(g.A ? [g.A, g.B] : [g.order], g.pan, g.hard);
    this.last = Date.now(); this.n = 0; this.schedule();
  }
  // 只暫停單機模擬，節拍遊戲沿用真實時間。
  schedule(hidden = this.hidden) {
    this.hidden = hidden;
    if (hidden && !BEAT.has(this.kind)) { clearInterval(this.tm); this.tm = null; }
    else if (this.kind && !this.tm) {
      this.last = Date.now();
      this.tm = setInterval(() => this.loop(), 1000 / HZ);
    }
  }
  stop() { clearInterval(this.tm); this.tm = null; this.key = null; this.sig = null; this.pre = false; this.kind = null; this.w = null; }
  done(r) {
    const k = this.T.S.game, g = this.T.S.g; this.stop();
    if (g) {
      // 上場的人全斷線，直接顯示作廢，跳過場次和積分。
      if (Array.isArray(r) && !r.length || !g.order.some(i => this.T.on(i) && !this.T.P(i).off))
        this.T.go({ ph: "end", due: 0, void: true, lose: [], tab: [], sc: [], taps: {} });
      else GAMES[k].over(this.T, g, r);
    }
    this.onChange();
  }
  // 分隊時，補位電腦的成績也算進那一隊
  keep(b) { return !!this.T.S.g?.A || !this.cpu.includes(b.id); }
  loop() {
    const now = Date.now(), dt = Math.min(BEAT.has(this.kind) ? 5 : .1, (now - this.last) / 1000), T = this.T, w = this.w; this.last = now; if (!w || dt <= 0) return; this.n++;
    if (this.pre) { if (this.n % 8 === 1) { const ev = w.ev, m = SNAP[this.kind](w); w.ev = ev; this.out({ t: "w", k: this.kind, at: now, r: T.S.g.r, ...m, e: [] }); } return; }
    if (w.b && this.kind !== "sumo") for (const id in w.b) { const b = w.b[id]; if (b.n > 0 && b.nt > 1 && (b.mx || b.my)) b.mx = b.my = 0; }
    if (this.kind === "brawl") {
      for (const p of T.S.players) { const b = w.b[p.id]; if (!b) continue; if (p.bot) A.botThink(w, p.id, dt, .5); else if (!p.on || p.off) A.setInput(w, p.id, 0, 0); }
      for (const id of this.cpu) A.botThink(w, id, dt, .5);
      A.step(w, dt); this.out({ t: "w", k: "brawl", at: now, ...A.snap(w) });
      if (w.left <= 0) this.done(Object.values(w.b).filter(b => this.keep(b)).map(b => ({ id: b.id, cap: b.cap, ko: b.ko, tm: b.tm, f: b.f, dmg: Math.round(b.dmg), it: b.it, out: b.out, bst: b.bst })));
    } else if (this.kind === "tag") {
      for (const id in w.b) { const p = T.P(id); if (this.cpu.includes(id) || p?.bot) TG.bot(w, id, dt); else if (!p?.on || p.off) A.setInput(w, id, 0, 0); }
      TG.step(w, dt); this.out({ t: "w", k: "tag", at: now, ...TG.snap(w) }); if (TG.done(w)) this.done(TG.result(w).filter(b => this.keep(b)));
    } else if (this.kind === "seat") {
      for (const id in w.b) { const p = T.P(id); if (this.cpu.includes(id) || p?.bot) ST.bot(w, id, dt); else if (!p?.on || p.off) A.setInput(w, id, 0, 0); }
      ST.step(w, dt); this.out({ t: "w", k: "seat", at: now, ...ST.snap(w) }); if (ST.done(w)) this.done(ST.result(w).filter(b => this.keep(b)));
    } else if (this.kind === "tank") {
      for (const id in w.b) { const p = T.P(id); if (this.cpu.includes(id) || p?.bot) TK.bot(w, id, dt); else TK.away(w, id, !p?.on || p.off, p?.on ? dt : 4); }
      TK.step(w, dt); this.out({ t: "w", k: "tank", at: now, ...TK.snap(w) });
      if (TK.done(w)) this.done(Object.assign(TK.result(w).filter(b => !this.cpu.includes(b.id)), { sc: w.sc.slice() }));
    } else if (this.kind === "splash") {
      for (const b of w.list) {
        const p = T.P(b.id);
        if (b.cpu || p?.bot && p.on) SP.bot(w, b.id, dt);
        else SP.away(w, b.id, !p?.on || p.off, p?.on ? dt : 4);
      }
      SP.step(w, dt);
      for (const e of w.ev) if (e[0] === "save" && T.P(e[4]) && T.P(e[1])) T.S.rescue = [e[4],e[1]];
      this.out({ t: "w", k: "splash", at: now, r: T.S.g.r, ...SP.snap(w) });
      if (SP.done(w)) this.done(SP.result(w));
    } else if (this.kind === "race2") {
      for (const b of w.list) {
        const p = T.P(b.id);
        RC.away(w, b.id, !b.cpu && (!p?.on || p.off), p?.on ? dt : 4);
        if (b.cpu || p?.bot && p.on && !p.off) RC.bot(w, b.id, dt);
      }
      RC.step(w, dt); this.out({ t: "w", k: "race2", at: now, r: T.S.g.r, ...RC.snap(w) });
      if (RC.done(w)) this.done(RC.result(w));
    } else if (this.kind === "floor") {
      for (const b of w.list) { const p = T.P(b.id); if (b.cpu || p?.bot && p.on) FL.bot(w, b.id, dt); else FL.away(w, b.id, !p?.on || p.off, p?.on ? dt : 4); }
      FL.step(w, dt); this.out({ t: "w", k: "floor", at: now, r: T.S.g.r, ...FL.snap(w) });
      if (FL.done(w)) this.done(FL.result(w));
    } else if (this.kind === "dodge") {
      for (const b of w.list) { const p = T.P(b.id); if (this.cpu.includes(b.id) || p?.bot && p.on) DG.bot(w, b.id, dt); else DG.away(w, b.id, !p?.on || p.off, p?.on ? dt : 4); }
      DG.step(w, dt);
      for (const e of w.ev) if (e[0] === "hit" && T.P(e[3]) && T.P(e[1])) T.S.rescue = [e[1],e[3]];
      this.out({ t: "w", k: "dodge", at: now, r: T.S.g.r, ...DG.snap(w) });
      if (DG.done(w)) this.done(DG.result(w, this.cpu));
    } else if (this.kind === "gun") {
      for (const id in w.b) { const p = T.P(id); if (this.cpu.includes(id) || p?.bot) GN.bot(w, id, dt); else { const gone = !p?.on || p.off; if (gone) A.setInput(w, id, 0, 0); GN.away(w, id, gone, p ? dt : 9); } }
      GN.step(w, dt); this.out({ t: "w", k: "gun", at: now, ...GN.snap(w) }); if (GN.done(w)) { const r = GN.result(w); this.done(Object.assign(r.tab.filter(b => !this.cpu.includes(b.id)), { sc: r.sc, kt: r.kt })); }
    } else if (this.kind === "snake") {
      for (const id in w.s) if (this.cpu.includes(id) || T.P(id)?.bot) N.botSnake(w, id, dt);
      let end = N.stepPit(w, dt); const g = T.S.g; if (g.A && [0, 1].some(k => !Object.values(w.s).some(s => N.inPit(s) && sideOf(g, s.id) === k))) end = true; if (this.cpu.length && !Object.values(w.s).some(s => N.inPit(s) && !this.cpu.includes(s.id))) end = true; /* 真人都出局就不用看電腦打 */ if (this.n % 2 === 0 || end) this.out({ t: "w", k: "snake", at: now, ...N.snapPit(w) });
      if (end) this.done(N.resultPit(w).filter(b => this.keep(b)));
    } else if (this.kind === "sumo") {
      for (const id in w.b) if (this.cpu.includes(id) || T.P(id)?.bot) U.bot(w, id, dt);
      for (this.due += dt; this.due >= U.DT; this.due -= U.DT) U.step(w, U.DT);
      if (w.ev.length || this.n % 3 === 0 || U.done(w)) this.out({ t: "w", k: "sumo", at: now - Math.round(this.due * 1000), ...U.snap(w) });
      if (U.done(w)) this.done(U.result(w).filter(b => this.keep(b)));
    } else if (this.kind === "tug") {
      for (const id in w.p) { const p = T.P(id); w.p[id].on = !!p?.on && !p.off; if (p?.bot) TU.bot(w, id); }
      TU.step(w, dt); if (w.ev.length || this.n % 3 === 0) this.out({ t: "w", k: "tug", at: now, ...TU.snap(w) }); if (TU.done(w)) this.done(TU.result(w));
    } else if (this.kind === "shout") {
      for (const id in w.p) { const p = T.P(id); SH.away(w, id, !p?.on || p.off); if (p?.bot) SH.bot(w, id); }
      SH.step(w, dt); if (w.ev.length || this.n % 5 === 0) this.out({ t: "w", k: "shout", at: now, ...SH.snap(w) }); if (SH.done(w)) this.done(SH.result(w));
    }
  }
  // 玩家送來的即時訊息
  msg(id, raw) {
    if (BEAT.has(this.kind) && Date.now() - this.last > 60) this.loop(); const w = this.w; if (!w || this.pre || !raw || typeof raw !== "object") return;
    // 即時操作只接受本局在場者。錯誤欄位不能變成自動瞄準或滿力出手。
    const roster = w.b || w.s || w.p;
    if (roster && (!Object.prototype.hasOwnProperty.call(roster, id) || roster[id].cpu || this.cpu?.includes(id))) return;
    if (typeof raw.k !== "string" || Array.isArray(raw)) return;
    if (raw.u != null && typeof raw.u !== "boolean" && raw.u !== 0 && raw.u !== 1) return;
    const m = { k: raw.k, u: !!raw.u };
    for (const k in LIM) {
      const v = raw[k];
      if (v === undefined) continue;
      // 延遲和流水號算不出來，不能害玩家按了沒反應；方向力道錯了才整則不收
      const aux = k === "l" || k === "s";
      if (!Number.isFinite(v)) { if (aux) continue; return; }
      if (!aux && k !== "a" && Math.abs(v) > Math.max(1e4, LIM[k])) return;
      m[k] = k === "a" ? Math.atan2(Math.sin(v), Math.cos(v)) : Math.max(-LIM[k], Math.min(LIM[k], v));
    }
    if (m.k === "halt") { const b = this.kind !== "sumo" && w.b && Object.hasOwn(w.b, id) && w.b[id]; if (b && "mx" in b) b.mx = b.my = 0; return; }
    if (this.kind === "brawl" && m.k === "s") A.skill(w, id, m.a, m.d); if (this.kind === "brawl") { if (m.k === "i") A.setInput(w, id, m.x, m.y, m.n | 0); if (m.k === "f") A.fire(w, id, typeof m.a === "number" ? m.a : null, m.d, m.s, !!m.u, A.lagOf(m.l)); }
    if (this.kind === "tag") { if (m.k === "i") A.setInput(w, id, m.x, m.y, m.n | 0); if (m.k === "d") TG.dash(w, id, typeof m.a === "number" ? m.a : NaN); }
    if (this.kind === "seat") { if (m.k === "i") A.setInput(w, id, m.x, m.y, m.n | 0); if (m.k === "d") ST.dash(w, id, typeof m.a === "number" ? m.a : NaN); }
    if (this.kind === "tank" && m.rd === w.rd && Object.hasOwn(w.b, id)) {
      if (m.k === "i" && !w.b[id].down) A.setInput(w, id, m.x, m.y, m.n | 0);
      if (m.k === "f") TK.fire(w, id, m.a, m.s, A.lagOf(m.l));
      if (m.k === "bean") TK.bean(w, id, m.x, m.y);
    }
    if (this.kind === "splash" && m.rd === w.rd && m.r === this.T.S.g?.r && !w.b[id]?.cpu) SP.input(w, id, m);
    if (this.kind === "race2" && m.r === this.T.S.g.r && !w.b[id]?.cpu) RC.input(w, id, m);
    if (this.kind === "floor" && m.rd === w.rd && raw.r === this.T.S?.g?.r) FL.input(w, id, m);
    if (this.kind === "dodge" && m.rd === w.rd && raw.r === this.T.S?.g?.r) DG.input(w, id, m);
    if (this.kind === "gun") { if (m.k === "i") A.setInput(w, id, m.x, m.y, m.n | 0); const a = typeof m.a === "number" ? m.a : NaN; if (m.k === "f") GN.fire(w, id, a, m.s, A.lagOf(m.l)); if (m.k === "n") GN.toss(w, id, a, m.d, m.s, A.lagOf(m.l)); }
    if (this.kind === "snake" && m.k === "i" && m.a !== undefined) { if (Object.hasOwn(w.s, id)) w.s[id].man = 1; N.report(w, id, m.a, m.X, m.Y, m.h); }
    if (this.kind === "snake" && m.k === "x" && typeof raw.by === "string") N.crash(w, id, raw.by, m.X, m.Y);
    if (this.kind === "sumo" && m.k === "d") U.dash(w, id, typeof m.a === "number" ? m.a : NaN, m.p, m.n);
    if (this.kind === "tug") { if (m.k === "h") TU.hit(w, id, m.n, m.s); if (m.k === "n") TU.mash(w, id, m.n); }
    if (this.kind === "shout") { if (m.k === "c") SH.press(w, id, m.n, m.s); if (m.k === "n") SH.tap(w, id, m.n); }
  }
}

// 只壓公開快照。每秒重送完整資料，座位、場次變更也從頭送。
export function compactFrame(m, prev) {
  if (!prev || m.k !== prev.k || m.r !== prev.r || m.rd !== prev.rd ||
      m.b.length !== prev.b.length || m.b.some((row,i) => row[0] !== prev.b[i][0] || row.length !== prev.b[i].length)) return m;
  const out = { ...m, base: prev.at };
  if (m.k === "splash") {
    if (m.grid === prev.grid) delete out.grid;
    if (m.items === prev.items) delete out.items;
  }
  out.b = m.b.map((row,i) => {
    const a = prev.b[i], values = [0];
    for (let j = 1; j < row.length; j++) if (row[j] !== a[j]) {
      values[0] |= 1 << j;
      values.push(row[j]);
    }
    return values;
  });
  return out;
}

export function expandFrame(m, prev) {
  if (m.base === undefined) return m;
  if (!prev || prev.at !== m.base || prev.k !== m.k) return null;
  const out = { ...m };
  delete out.base;
  if (m.k === "splash") {
    out.grid = m.grid ?? prev.grid;
    out.items = m.items ?? prev.items;
  }
  out.b = m.b.map((values,i) => {
    const row = prev.b[i].slice();
    for (let j = 1, n = 1; j < row.length; j++) if (values[0] & (1 << j)) row[j] = values[n++];
    return row;
  });
  return out;
}
