// 即時對戰的同步。不碰畫面，所以 test/net.mjs 可以在虛擬網路上驗證。
import { walk } from "../shared/arena.js";
import * as SUMO from "../shared/sumo.js";

// 對手的播放時間：網路穩就貼近現在，網路晃就多留一點緩衝。調整時放慢或加快一點點，絕不跳時間
export class Playout {
  constructor(gap = 34) { this.gap = gap; this.q = []; this.D = null; this.last = 0; this.base = 0; this.rtt = 60; }
  push(at, now) {
    if (now - this.last > 1500) { this.q = []; this.D = null; } this.last = now;
    const d = now - at; this.q.push(d); if (this.q.length > 90) this.q.shift();
    const s = [...this.q].sort((a, b) => a - b), jit = s[Math.min(s.length - 1, Math.ceil(s.length * .97) - 1)] - s[0];
    this.base = s[0]; this.want = this.base + this.gap + Math.min(240, jit + 8); if (this.D === null) this.D = this.want + (this.q.length < 5 ? 30 : 0);
  }
  time(now, dt) { if (this.D === null) return null; const e = this.want - this.D; this.D += e > 0 ? Math.min(e, dt * 220) : Math.max(e, -dt * 45); return now - this.D; }
  // 我現在按的鍵，伺服器會在哪個時間點收到
  ahead(now) { return now - this.base + Math.min(this.rtt, 200); }
  echo(ms) { if (ms > 0 && ms < 2000) this.rtt += (ms - this.rtt) * (ms < this.rtt ? .3 : .04); }
}
// 在兩份快照之間取位置。資料晚到就照原本的方向再走一小段
export function between(buf, t) {
  let i = buf.length - 1; while (i > 0 && buf[i].at > t) i--; const a = buf[i], b = buf[i + 1]; if (b) return { a, b, k: Math.max(0, Math.min(1, (t - a.at) / (b.at - a.at))) };
  const p = buf[i - 1]; return p ? { a: p, b: a, k: 1 + Math.min(100, Math.max(0, t - a.at)) / Math.max(20, a.at - p.at) } : { a, b: a, k: 0 };
}

// 自己：手機先走，伺服器回報後對帳。有誤差就慢慢滑過去，畫面不會被拉一下
export class Walker {
  constructor(b) { this.b = { x: b[1], y: b[2], vx: 0, vy: 0, kx: 0, ky: 0, mx: 0, my: 0, cd: 0, dash: 0, da: 0, spin: 0 }; this.ex = this.ey = 0; this.h = []; this.sent = new Map(); this.n = 0; this.at = -1e9; }
  get x() { return this.b.x + this.ex; } get y() { return this.b.y + this.ey; }
  // 回傳要送出的輸入；沒有變就回傳 null。手機只照「已送出」的輸入走，兩邊才會一樣
  step(mx, my, now, dt) {
    const b = this.b; let out = null; mx = Math.round(mx * 50) / 50; my = Math.round(my * 50) / 50;
    if ((mx !== b.mx || my !== b.my) && now - this.at > 30 || now - this.at > 400) { b.mx = mx; b.my = my; this.at = now; out = { k: "i", x: mx, y: my, n: ++this.n }; this.sent.set(this.n, now - dt * 1000); if (this.sent.size > 80) this.sent.delete(this.sent.keys().next().value); }
    for (let r = dt; r > 1e-4; r -= 1 / 30) walk(b, Math.min(r, 1 / 30));
    this.h.push([now, b.x, b.y]); if (this.h.length > 200) this.h.shift(); const k = Math.exp(-dt * 9); this.ex *= k; this.ey *= k; return out;
  }
  // q 是快照裡自己那一列
  ack(q, now) {
    this.b.fast = q[16] || 0; this.b.hold = q[18] || 0;
    const t0 = this.sent.get(q[11]); if (t0 === undefined || !this.h.length) return null; const t = t0 + q[12] * 1000, h = this.h; if (t < h[0][0]) return now - t; let i = h.length - 1; while (i > 0 && h[i][0] > t) i--;
    const a = h[i], c = h[i + 1] || a, k = c === a ? 0 : (t - a[0]) / (c[0] - a[0]), dx = q[1] - (a[1] + (c[1] - a[1]) * k), dy = q[2] - (a[2] + (c[2] - a[2]) * k), d = Math.hypot(dx, dy); this.err = d;
    if (d > .8) { this.b.x += dx; this.b.y += dy; for (let j = i; j < h.length; j++) { h[j][1] += dx; h[j][2] += dy; } if (d > 260) this.ex = this.ey = 0; else { this.ex -= dx; this.ey -= dy; } } return now - t;
  }
  warp(x, y) { Object.assign(this.b, { x, y, vx: 0, vy: 0, kx: 0, ky: 0, dash: 0, spin: 0, cd: 0, fast: 0, stun: 0 }); this.ex = this.ey = 0; this.h = []; }
}

// 碰杯相撲：手機跑同一套物理，把整張桌子往前算到「我現在按下去，伺服器收到的那一刻」。
// 快照一來就從那裡重算，算錯的部分慢慢滑回去
export class Ring {
  constructor(me) { this.me = me; this.play = new Playout(); this.w = null; this.t = 0; this.pend = []; this.n = 0; this.off = {}; this.acc = 0; }
  at(id) { const b = this.w?.b[id], o = this.off[id] || [0, 0]; return b ? [b.x + b.vx * this.acc + o[0], b.y + b.vy * this.acc + o[1]] : null; }
  run(to) { const w = this.w, U = SUMO, P = this.pend; for (this.acc += Math.max(0, to - this.t) / 1000, this.t = Math.max(this.t, to); this.acc >= U.DT; this.acc -= U.DT) { const s = this.t - this.acc * 1000; for (const p of P) if (!p.done && p.t <= s) { p.done = 1; U.dash(w, this.me, p.a, p.p); } U.step(w, U.DT, false); } }
  push(m, now) {
    this.play.push(m.at, now); if (m.at <= (this.last || 0)) return; this.last = m.at; const old = {}, was = this.w, t = Math.max(this.t, m.at); if (was) for (const id in was.b) old[id] = [...this.at(id), was.b[id].down > 0];
    this.w = SUMO.load(m); this.w.ev = []; const row = m.b.find(q => q[0] === this.me); if (row) this.pend = this.pend.filter(p => p.n > row[10] && now - p.at < 900); this.pend.forEach(p => { p.done = 0; });
    const goal = was ? t : this.play.ahead(now); this.t = m.at; this.acc = 0; this.run(Math.min(goal, m.at + 420)); this.t = Math.max(this.t, was ? goal : 0);
    for (const id in this.w.b) { this.off[id] = [0, 0]; const o = old[id], q = this.at(id), dn = this.w.b[id].down > 0; if (!o || o[2] !== dn) continue; const dx = o[0] - q[0], dy = o[1] - q[1], d = Math.hypot(dx, dy); this.err = id === this.me ? d : this.err; if (d < 260) this.off[id] = [dx, dy]; }
  }
  step(dt, now) {
    if (!this.w) return []; const gap = this.play.ahead(now) - this.t, k = gap > 400 || gap < -400 ? gap : dt * 1000 + Math.max(-dt * 300, Math.min(dt * 300, gap - dt * 1000)); this.run(this.t + Math.max(0, k));
    const f = Math.exp(-dt * 11); for (const id in this.off) { this.off[id][0] *= f; this.off[id][1] *= f; } const e = this.w.ev; this.w.ev = []; return e;
  }
  // 自己衝：馬上動，同時回傳要送給伺服器的訊息
  dash(a, p, now) { const b = this.w?.b[this.me]; if (!b || b.down > 0 || b.cd > 0) return null; a = +a.toFixed(3); p = +p.toFixed(2); const n = ++this.n; SUMO.dash(this.w, this.me, a, p); this.pend.push({ n, a, p, t: this.t, at: now, done: 1 }); return { k: "d", a, p, n }; }
}
