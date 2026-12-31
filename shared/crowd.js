import { quipCards } from "./quip.js";
// 觀眾席：滿桌還能進來看。猜下一個誰喝、丟話，對決類的投票全體觀眾合起來算一票
export const SEATS = 30, HOLD = 3000, KEY = /^[a-z0-9]{12,40}$/i;
export class Crowd {
  constructor(T) { this.T = T; const S = T.S; S.fan ||= {}; if (S.fsip === undefined) S.fsip = S.sip?.id ?? null; this.here = () => []; T.crowd = n => this.poll(n); T.crowdAt = () => this.at; }
  // 重新連回來分數還在。走掉的人太多就從最舊的清起
  join(k, name) { const F = this.T.S.fan; if (!KEY.test(k || "") || !name) return false; const live = this.here(); if (!live.includes(k) && live.length >= SEATS) return false; F[k] = { pt: 0, ...F[k], n: name }; for (const o of Object.keys(F)) { if (Object.keys(F).length <= SEATS * 2) break; if (o !== k && !live.includes(o)) delete F[o]; } return true; }
  pick(k, id) { const f = this.T.S.fan[k]; if (!f || !this.T.on(id)) return false; if (f.pick !== id) { f.pick = id; f.at = this.T.now(); } return true; }
  vote(k, r, x) { const g = this.T.S.g, f = this.T.S.fan[k]; if (!f || !g || g.r !== r || g.ph !== "vote" || g.due && this.T.now() >= g.due || !["quip", "sign"].includes(this.T.S.game)) return false; const n = this.T.S.game === "sign" ? g.cards?.length || 0 : g.D?.[g.i] ? quipCards(g.D[g.i]).length : 0; if (!Number.isInteger(x) || x < 0 || x >= n) return false; this.T.moved(); f.vt = [r, x, f.vt?.[0] === r && f.vt[1] === x ? f.vt[2] : this.T.now()]; return true; }
  // 觀眾席的那一票：多數決，平手就不投
  poll(n) { const S = this.T.S, c = Array(n).fill(0); for (const k of this.here()) { const v = S.fan[k]?.vt; if (v && v[0] === S.g?.r && v[1] < n) c[v[1]]++; } const hi = Math.max(...c), w = hi && c.filter(x => x === hi).length === 1 ? c.indexOf(hi) : -1; /* 平手比快：從第一個投這邊的觀眾算起 */ this.at = Math.min(...this.here().map(k => S.fan[k]?.vt).filter(v => v && v[0] === S.g?.r && v[1] === w).map(v => v[2] ?? this.T.now()), this.T.now()); return w; }
  // 有人喝了就對答案。最後三秒才改的不算，留到下一次
  settle() {
    const S = this.T.S, s = S.sip; if (!s || s.id === S.fsip) return false; S.fsip = s.id; const t = this.T.now();
    for (const f of Object.values(S.fan)) { if (!f.pick || f.at > Math.min(t - HOLD, S.g?.sure ?? t)) continue; const ok = s.who.includes(f.pick), n = ok ? s.who.length === 1 ? 2 : 1 : 0; f.pt += n; f.last = { id: s.id, n }; f.pick = null; }
    return true;
  }
  view(k) { const f = this.T.S.fan[k]; return f && { pick: this.T.on(f.pick) ? f.pick : null, pt: f.pt, last: f.last || null, vt: f.vt || null }; }
  sum() { const L = this.here(), F = this.T.S.fan; return { n: L.length, top: L.map(k => F[k]).filter(f => f?.pt > 0).sort((a, b) => b.pt - a.pt).slice(0, 3).map(f => [f.n, f.pt]) }; }
}
