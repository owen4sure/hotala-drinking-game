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
  constructor(b, move = walk) { this.move = move; this.b = { x: b[1], y: b[2], vx: 0, vy: 0, kx: 0, ky: 0, mx: 0, my: 0, cd: 0, dash: 0, da: 0, spin: 0 }; this.ex = this.ey = 0; this.h = []; this.sent = new Map(); this.n = 0; this.at = -1e9; }
  get x() { return this.b.x + this.ex; } get y() { return this.b.y + this.ey; }
  // 回傳要送出的輸入；沒有變就回傳 null。手機只照「已送出」的輸入走，兩邊才會一樣
  step(mx, my, now, dt, move = this.move) {
    const b = this.b; let out = null; mx = Math.round(mx * 50) / 50; my = Math.round(my * 50) / 50;
    if ((mx !== b.mx || my !== b.my) && now - this.at > 30 || now - this.at > 400) { b.mx = mx; b.my = my; this.at = now; out = { k: "i", x: mx, y: my, n: ++this.n }; this.sent.set(this.n, now - dt * 1000); if (this.sent.size > 80) this.sent.delete(this.sent.keys().next().value); }
    for (let r = dt; r > 1e-4; r -= 1 / 30) move(b, Math.min(r, 1 / 30));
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

// 別人的位置：播放剛剛的快照。資料斷了先照原方向慢慢停下，接上後滑過去，不會瞬移
export class Crowd {
  constructor() { this.m = {}; }
  // 回傳這一格要畫的位置。a、b 是前後兩份快照裡的同一個人，k 是中間的比例
  at(id, a, b, k, dt) {
    const near = Math.hypot(b[1] - a[1], b[2] - a[2]) < 90 && !a[6], o = k > 1 ? 1 + (k - 1) * Math.exp(-(k - 1) * .28) : k, X = near ? a[1] + (b[1] - a[1]) * o : b[1], Y = near ? a[2] + (b[2] - a[2]) * o : b[2];
    const m = this.m[id]; if (!m || a[6] || b[6]) { this.m[id] = { X, Y, vx: 0, vy: 0, ox: 0, oy: 0 }; return [X, Y]; }
    // 這一格本來會走到哪；差太多就是接上斷掉的資料，差的部分留著慢慢還
    const jx = X - m.X - m.vx * dt, jy = Y - m.Y - m.vy * dt, j = Math.hypot(jx, jy); if (j > 9 && j < 260) { m.ox -= jx; m.oy -= jy; m.vx *= .5; m.vy *= .5; } else if (j >= 260) m.ox = m.oy = 0;
    if (j <= 9 && dt > .001) { m.vx = (X - m.X) / dt; m.vy = (Y - m.Y) / dt; } m.X = X; m.Y = Y; const f = Math.exp(-dt * 10); m.ox *= f; m.oy *= f; return [X + m.ox, Y + m.oy];
  }
  // 貼身追逐用：越靠近我，就越把他推算到伺服器現在的位置，兩邊看到的距離才會一樣。lead 是秒
  near(id, a, b, k, dt, me, lead) {
    const p = this.at(id, a, b, k, dt), m = this.m[id], d = Math.hypot(p[0] - me[0], p[1] - me[1]), w = Math.max(0, Math.min(1, (420 - d) / 200)), g = a[6] || b[6] ? 0 : w * w * (3 - 2 * w) * Math.min(.26, Math.max(0, lead)), f = 1 - Math.exp(-dt * 9), c = Math.min(1, 330 / (Math.hypot(m.vx, m.vy) || 1));
    m.lx = (m.lx || 0) + (m.vx * c * g - (m.lx || 0)) * f; m.ly = (m.ly || 0) + (m.vy * c * g - (m.ly || 0)) * f; return [p[0] + m.lx, p[1] + m.ly];
  }
}

// 畫面上的子彈。原則只有一個：子彈在畫面上真的碰到人，才演扣血。
// 自己的子彈按下去就飛；別人朝我來的，追上「我現在動、伺服器收到的那一刻」，所以看到就閃得掉；
// 打別人的，跟著別人的時間播。伺服器說打中了，子彈就會飛到那個人身上才算
export class Shots {
  // fly(s, dt) 回傳 true 表示撞牆或飛完；R 是身體半徑
  constructor(me, fly, R) { this.me = me; this.fly = fly; this.R = R; this.L = []; this.old = []; this.hits = []; this.bend = []; this.again = []; }
  // 自己射的。tag 和 n 用來跟伺服器的編號對起來
  mine(s, tag, n) { this.L.push(Object.assign(s, { o: this.me, tag, n, mine: 1, a: s.vx || s.vy ? Math.atan2(s.vy, s.vx) : 0, age: 0, seen: [], ox: s.x, oy: s.y })); }
  // 別人射的。at 是伺服器時間
  add(s, at) { this.L.push(Object.assign(s, { at, age: 0, seen: [], a: s.vx || s.vy ? Math.atan2(s.vy, s.vx) : 0, ox: s.x, oy: s.y, f: 0 })); }
  link(i, tag, n) { const s = this.find(q => q.mine && q.tag === tag && q.n === n); if (s) s.i = i; }
  find(f) { return this.L.find(f) || this.old.find(f); }
  end(i, x, y) { const s = this.find(q => q.i === i); if (!s) return; /* 自己畫面上擦到牆角先爆了，伺服器其實飛過去才爆：在真正的地方再炸一次，不然對手像隔空扣血 */ if (s.dead && s.blast && Math.hypot(s.x - x, s.y - y) > 40) { s.x = x; s.y = y; this.again.push(s); } s.end = [x, y]; }
  // 伺服器說打中了。畫面上還沒碰到就先記著
  hit(id, dmg, si, at, data) { const s = si ? this.find(q => q.i === si) : null, h = { id, dmg, si, at, data, land: 0, wait: 0, s: s && !s.seen.includes(id) && !(s.dead && (s.T || s.blast)) ? s : null };
    if (h.s?.dead) { s.dead = 0; s.age = 0; s.end = null; this.old = this.old.filter(q => q !== s); this.L.push(s); h.back = 1; }
    this.hits.push(h); if (h.s) (h.s.go ??= []).push(h); return h; }
  // 血條要跟畫面一致：還沒碰到的先不扣，已經碰到但播放還沒跟上的先扣
  hp(id, t) { let v = 0; for (const h of this.hits) if (h.id === id) { if (!h.land && h.at <= t) v += h.dmg; else if (h.land && h.at > t) v -= h.dmg; } return v; }
  // pos(id) 是畫面上那個人的位置（倒了就給 null），foe(o, id) 是不是敵人。回傳 [種類, 子彈, 對象或打中資料, x, y]
  step(rt, tm, ahead, ids, pos, foe) {
    const ev = this.again.splice(0).map(s => ["gone", s, null, s.x, s.y]), me = pos(this.me);
    for (let i = this.L.length - 1; i >= 0; i--) {
      const s = this.L[i]; let gone = false, dt = rt;
      if (!s.mine) {
        const near = me && (s.T ? Math.hypot(s.x - me[0], s.y - me[1]) < 230 : (() => { const l = Math.hypot(s.vx, s.vy) || 1, dx = me[0] - s.x, dy = me[1] - s.y, u = (dx * s.vx + dy * s.vy) / l; return u > -60 && Math.abs(dx * s.vy - dy * s.vx) / l < 150; })()) && foe(s.o, this.me), slow = Math.max(0, ahead - tm);
        if (s.lag === undefined) { if (!near && tm < s.at) continue; s.lag = Math.max(0, ahead - s.at); } const was = s.lag, want = near ? 0 : slow; s.lag += (want - s.lag) * (1 - Math.exp(-rt / .1)); dt = Math.max(0, rt + (was - s.lag) / 1000);
      }
      s.age += rt; s.t2 = (s.t2 || 0) + dt;
      if (s.T) { // 拋物線：落地那一刻，圈圈裡的人才會被炸到
        if (s.t2 >= s.T) { gone = true; ev.push(["boom", s, null, s.x, s.y]); for (const id of ids) { const p = foe(s.o, id) && pos(id); if (p && Math.hypot(p[0] - s.x, p[1] - s.y) < s.rad + this.R * .6) { s.seen.push(id); ev.push(["touch", s, id, p[0], p[1]]); } } }
      } else if (!s.blast && s.go?.some(h => !h.land)) { // 已經確定打中：往那個人身上飛
        const h = s.go.find(h => !h.land), p = pos(h.id); h.wait += rt; const reach = this.R + s.rad * .7; if (h.back && p && Math.hypot(p[0] - s.x, p[1] - s.y) > reach + 120) { this.L.splice(i, 1); s.dead = 1; this.old.push(s); this.land(h, ev, null); continue; } h.back = 0;
        if (p) { const dx = p[0] - s.x, dy = p[1] - s.y, d = Math.hypot(dx, dy), v = Math.max(Math.hypot(s.vx, s.vy), 500) * (h.wait > .12 ? 2.2 : 1) * dt; if (h.off === undefined) { const l = Math.hypot(s.vx, s.vy) || 1; h.off = Math.max(0, Math.abs(dx * s.vy - dy * s.vx) / l - reach); this.bend.push(h.off); } if (d > reach) { const k = Math.min(v, d - reach) / (d || 1); s.x += dx * k; s.y += dy * k; if (d > 60) s.a = Math.atan2(dy, dx); } if (d - v <= reach + 1) { s.seen.push(h.id); this.land(h, ev, s); if (!s.thru) gone = true; } } else { this.land(h, ev, s); if (!s.thru) gone = true; }
      } else {
        for (let r = dt; r > 1e-4 && !gone; r -= .016) {
          gone = this.fly(s, Math.min(r, .016)); if (!gone) for (const id of ids) { if (s.seen.includes(id) || !foe(s.o, id, s)) continue; const p = pos(id); if (!p || Math.hypot(p[0] - s.x, p[1] - s.y) >= this.R + s.rad * .8) continue; s.seen.push(id); ev.push(["touch", s, id, s.x, s.y]); if (!s.thru) { gone = true; break; } }
          if (!gone && s.end && (!s.go || s.blast) && (s.x - s.end[0]) * s.vx + (s.y - s.end[1]) * s.vy > -900) gone = true;
        }
      }
      if (gone || s.age > 4) { s.dead = 1; this.L.splice(i, 1); this.old.push(s); if (this.old.length > 60) this.old.shift(); if (!s.T) ev.push(["gone", s, null, s.x, s.y]); for (const h of s.go || []) if (!h.land) h.s = null; }
    }
    // 打中的消息來了，而子彈早就在畫面上碰過那個人（或這一下根本不是子彈）：馬上演
    for (const h of this.hits) if (!h.land && !h.s && (h.si || h.at <= tm || h.now)) this.land(h, ev, null);
    this.hits = this.hits.filter(h => !(h.land && h.at <= tm)); return ev;
  }
  // 正要被最後一槍打到的人：資料說倒了，但子彈還沒飛到，先讓他站著
  dying(id) { return this.hits.some(h => h.id === id && h.s && !h.land); }
  land(h, ev, s) { h.land = 1; ev.push(["land", s, h, 0, 0]); }
}
