// 即時對戰的同步。不碰畫面，所以 test/net.mjs 可以在虛擬網路上驗證。
import { walk, FIGHTERS, sees, R, SPEED } from "../shared/arena.js";
import * as SUMO from "../shared/sumo.js";
import * as PIT from "../shared/snake.js";

// 對手的播放時間：網路穩就貼近現在，網路晃就多留一點緩衝。調整時放慢或加快一點點，絕不跳時間
export class Playout {
  constructor(gap = 34) { this.gap = gap; this.q = []; this.sorted = []; this.D = null; this.last = 0; this.base = 0; this.rtt = 60; }
  push(at, now) {
    if (now - this.last > 1500) { this.q = []; this.sorted = []; this.D = null; } this.last = now;
    // 維持九十筆有序延遲，不用每包複製重排。
    const d = now - at, s = this.sorted;
    if (this.q.length === 90) s.splice(s.indexOf(this.q.shift()), 1);
    this.q.push(d);
    let i = s.length;
    while (i && s[i-1] > d) { s[i] = s[i-1]; i--; }
    s[i] = d;
    const jit = s[Math.ceil(s.length * .97) - 1] - s[0];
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
  constructor(b, move = walk, maxStep = 1/30) { this.maxStep = maxStep; this.move = move; this.b = { direct: b.length === 20 && b[19] === 1, brawl: b[22] === "b", x: b[1], y: b[2], vx: 0, vy: 0, kx: 0, ky: 0, mx: 0, my: 0, cd: 0, dash: 0, da: 0, spin: 0 }; this.ex = this.ey = 0; this.h = []; this.sent = new Map(); this.n = 0; this.at = -1e9; }
  get x() { return this.b.x + this.ex; } get y() { return this.b.y + this.ey; }
  // 回傳要送出的輸入；沒有變就回傳 null。手機只照「已送出」的輸入走，兩邊才會一樣
  step(mx, my, now, dt, move = this.move) {
    if (!Number.isFinite(dt) || dt < 0 || dt > 1.2) return null;
    const b = this.b, x = b.x, y = b.y; let out = null; // 小幅推桿保留方向，避免兩軸各自取整後偏轉。
    const unit = this.precise || Math.hypot(mx,my) < .85 ? 10000 : 50;
    mx = Math.round(mx * unit) / unit; my = Math.round(my * unit) / unit;
    // 起步、停下、大轉彎馬上算數；小幅微調才合併，免得一直送
    const len = Math.hypot(mx, my), was = Math.hypot(b.mx, b.my), sharp = !len !== !was || mx * b.mx + my * b.my < .6 * len * was;
    if ((mx !== b.mx || my !== b.my) && (sharp || now - this.at > 30) || now - this.at > 400) { b.mx = mx; b.my = my; this.at = now; out = { k: "i", x: mx, y: my, n: ++this.n }; this.sent.set(this.n, now - dt * 1000); if (this.sent.size > 80) this.sent.delete(this.sent.keys().next().value); }
    // 衝刺或冷卻在格內結束，剩下的時間照正常速度走。
    for (let r = dt; r > 1e-7;) {
      let step = Math.min(r, this.maxStep);
      if (move === walk) {
        if (b.dash > 0) step = Math.min(step,b.dash);
        if (b.cd > 0) step = Math.min(step,b.cd);
        if (b.spin > 0) step = Math.min(step,b.spin);
        if (b.fast > 0) step = Math.min(step,b.fast);
      }
      move(b,step);
      r -= step;
    }
    const row = this.h.length === 200 ? this.h.shift() : [];
    row[0] = now; row[1] = b.x; row[2] = b.y; row[3] = b.mx; row[4] = b.my;
    row[5] = dt; row[6] = b.vx; row[7] = b.vy;
    this.h.push(row);
    if (this.ex || this.ey) this.ease(dt, Math.hypot(b.x-x,b.y-y));
    return out;
  }
  // 依實際走出的距離限制補差。貼牆時也不能吃掉切向步幅。
  ease(dt, distance) {
    const d = Math.hypot(this.ex,this.ey);
    if (!d || !dt) return;
    const b = this.b, moving = b.mx || b.my || b.v;
    const budget = (this.speed || SPEED) * dt;
    const travel = moving && distance>1e-7 ? Math.min(distance,budget) : budget;
    if (moving && distance<=1e-7) {
      // 牆邊只消掉側向誤差，不向後拉。
      const dot=this.ex*b.mx+this.ey*b.my;
      if (dot>0) {
        const k=dot/(b.mx*b.mx+b.my*b.my);
        const f=Math.min(1-Math.exp(-dt*9),.09*budget/d);
        this.ex-=(this.ex-k*b.mx)*f; this.ey-=(this.ey-k*b.my)*f;
        return;
      }
    }
    const f = Math.min(1 - Math.exp(-dt*9), (this.easeLimit || .09)*travel/d);
    this.ex *= 1-f; this.ey *= 1-f;
  }
  // q 是快照裡自己那一列
  ack(q, now) {
    this.b.fast = q[16] || 0; this.b.hold = q[18] || 0;
    const b0 = this.b, t0 = this.sent.get(q[11]); if (t0 === undefined || !this.h.length) return null; const t = t0 + q[12] * 1000, h = this.h; if (t < h[0][0] || t > h[h.length-1][0]) return now - t; let i = h.length - 1; while (i > 0 && h[i][0] > t) i--;
    const a = h[i], c = h[i + 1] || a, k = c === a ? 0 : (t - a[0]) / (c[0] - a[0]), dx = q[1] - (a[1] + (c[1] - a[1]) * k), dy = q[2] - (a[2] + (c[2] - a[2]) * k), d = Math.hypot(dx, dy); this.err = d;
    // 巷子裡走會自動靠中線，不能把整段路平移。從伺服器那一刻照原本按的重走一次。
    if ((this.redo || this.move === walk && !(b0.dash > 0) && !b0.kx && !b0.ky) && d > .8 && d < 90) {
      const b = b0, X = this.x, Y = this.y, keep = { ...b }; b.x = q[1]; b.y = q[2]; b.vx = h[i][6]; b.vy = h[i][7];
      for (let j = i + 1; j < h.length; j++) {
        const s = h[j]; b.mx = s[3]; b.my = s[4];
        for (let r = Math.min(s[5], (s[0] - t) / 1000); r > 1e-7; r -= this.maxStep) this.move(b, Math.min(r, this.maxStep));
        s[1] = b.x; s[2] = b.y;
      }
      keep.x = b.x; keep.y = b.y; keep.vx = b.vx; keep.vy = b.vy; Object.assign(b, keep); this.ex = X - b.x; this.ey = Y - b.y;
    } else if (d > .8) { this.b.x += dx; this.b.y += dy; for (let j = i; j < h.length; j++) { h[j][1] += dx; h[j][2] += dy; } this.ex -= dx; this.ey -= dy; } return now - t;
  }
  warp(x, y) { Object.assign(this.b, { x, y, vx: 0, vy: 0, kx: 0, ky: 0, dash: 0, spin: 0, cd: 0, fast: 0, stun: 0 }); this.ex = this.ey = 0; this.h = []; }
}

// 碰杯相撲：手機跑同一套物理，把整張桌子往前算到「我現在按下去，伺服器收到的那一刻」。
// 快照一來就從那裡重算，算錯的部分慢慢滑回去
export class Ring {
  constructor(me) { this.me = me; this.play = new Playout(); this.w = null; this.t = 0; this.pend = []; this.n = 0; this.off = {}; this.acc = 0; this.steer = []; this.felt = []; }
  // 相撲用實測往返延遲。共用的上限兩百毫秒會讓慢網路的出手一直被拉回。
  ahead(now) { return now - this.play.base + Math.min(this.play.rtt, 420); }
  // 記下推桿時刻。收到舊快照時照當時按的重走，不被伺服器還沒更新的方向拉回去。
  walk(x, y) {
    const last = this.steer.at(-1);
    if (!this.w || (last ? last.x === x && last.y === y : !x && !y)) return;
    this.steer.push({ t: this.t, x, y });
    if (this.steer.length > 120) this.steer.shift();
    SUMO.walk(this.w, this.me, x, y);
  }
  at(id) { const b = this.w?.b[id], o = this.off[id] || [0, 0]; return b?.ghost ? [b.x,b.y] : b ? [b.x + b.vx * this.tail + o[0], b.y + b.vy * this.tail + o[1]] : null; }
  get tail() { return (1-Math.exp(-SUMO.FRIC*this.acc))/SUMO.FRIC; }
  run(to) {
    // 補算只接受短時間差。過大的累積值甚至可能減掉一格仍等於原值。
    const gap = to - this.t;
    if (!Number.isFinite(gap) || gap <= 0 || gap > 1200) return;
    this.acc += gap / 1000;
    this.t = to;
    for (; this.acc + 1e-10 >= SUMO.DT; this.acc -= SUMO.DT) {
      const s = this.t - this.acc * 1000;
      for (const p of this.pend) if (!p.done && p.t <= s) { p.done = 1; SUMO.dash(this.w, this.me, p.a, p.p); }
      for (let i = this.steer.length; i--;) if (this.steer[i].t < s + SUMO.DT * 1000) { SUMO.walk(this.w, this.me, this.steer[i].x, this.steer[i].y); break; }
      SUMO.step(this.w, SUMO.DT, false);
    }
  }
  push(m, now) {
    if (!Number.isFinite(m.at) || !Number.isFinite(now)) return;
    this.play.push(m.at, now); if (m.at <= (this.last || 0)) return; this.last = m.at; const old = {}, was = this.w, t = Math.max(this.t, m.at); if (was) for (const id in was.b) old[id] = [...this.at(id), was.b[id].down > 0];
    this.w = SUMO.load(m); this.w.ev = [];
    // 補算時只收剛發生的接觸，更早的由伺服器確認。
    const fresh = t - 200; this.w.touch = (a, b, v) => { const s = this.t - this.acc * 1000; if (s >= fresh) this.felt.push([a.id, b.id, v, s]); };
    if (m.e?.some(v=>v[0]==="hit" && (v[1]===this.me || v[2]===this.me))) this.glide=null;
    const row = m.b.find(q => q[0] === this.me);
    if (row) this.n = Math.max(this.n, row[10] || 0);
    if (row?.[5]) { this.pend = []; this.glide=null; }
    // 冷卻只預估單程，避免往返延遲讓手機提早出手。
    if (row) this.readyAt = m.at + row[7]*1000 + this.play.base - Math.min(50,this.play.rtt/2);
    if (row) this.pend = this.pend.filter(p => p.n > row[10] && now - p.at < 900); this.pend.forEach(p => { p.done = 0; });
    const goal = was ? t : this.ahead(now); this.t = m.at; this.acc = 0; this.run(Math.min(goal, m.at + 640)); this.t = Math.max(this.t, was ? goal : 0);
    for (const id in this.w.b) { this.off[id] = [0, 0]; const o = old[id], q = this.at(id), dn = this.w.b[id].down > 0; if (!o || o[2] !== dn) continue; const dx = o[0] - q[0], dy = o[1] - q[1], d = Math.hypot(dx, dy); this.err = id === this.me ? d : this.err; this.off[id] = [dx, dy]; }
  }
  step(dt, now) {
    if (!this.w || !Number.isFinite(dt) || dt < 0 || dt > 1.2 || !Number.isFinite(now)) return []; if (this.ahead(now) - this.t > 1200) return []; /* 切出去再回來：不補算幾百步，等新的快照 */ const gap = this.ahead(now) - this.t, k = gap > 400 || gap < -400 ? gap : dt * 1000 + Math.max(-dt * 300, Math.min(dt * 300, gap - dt * 1000)); this.run(this.t + Math.max(0, k));
    // 自己滑行用本機經過時間，避免封包改變摩擦力與剩餘步長。
    const g=this.glide, me=this.w.b[this.me];
    if (g && me) {
      const f=Math.exp(-SUMO.FRIC*dt), t=(1-f)/SUMO.FRIC;
      const tx=me.x+me.vx*this.tail, ty=me.y+me.vy*this.tail;
      const speed=Math.hypot(g.vx,g.vy);
      if (Math.hypot(me.vx-g.vx*f,me.vy-g.vy*f)>Math.max(45,speed*.6) && !this.pend.length) this.glide=null;
      else {
        g.x+=g.vx*t; g.y+=g.vy*t; g.vx*=f; g.vy*=f;
        const dx=tx-g.x, dy=ty-g.y;
        const k=Math.min(1-f, .09*Math.min(SUMO.V0*dt,speed*t)/(Math.hypot(dx,dy)||1));
        g.x+=dx*k; g.y+=dy*k;
        this.off[this.me][0]=g.x-tx; this.off[this.me][1]=g.y-ty;
      }
    }
    for (const id in this.off) {
      const o = this.off[id], b = this.w.b[id];
      if (!b || id===this.me && this.glide) continue;
      const limit = Math.max(300, 1340 - Math.hypot(b.vx, b.vy));
      const f = Math.max(Math.exp(-dt * 11), 1 - limit * dt / Math.max(1,Math.hypot(...o)));
      o[0] *= f; o[1] *= f;
    }
    const e = this.w.ev; this.w.ev = []; return e;
  }
  // 自己衝：馬上動，同時回傳要送給伺服器的訊息
  dash(a, p, now) { const b = this.w?.b[this.me]; if (!SUMO.ready(b) || now<this.readyAt || Math.hypot(b.x,b.y)>SUMO.edgeOf(this.w) || !this.w.left || SUMO.done(this.w)) return null; a = +a.toFixed(3); p = +p.toFixed(2); const n = ++this.n;
    const [x,y]=this.at(this.me);
    SUMO.dash(this.w, this.me, a, p);
    this.off[this.me]=[x-b.x-b.vx*this.tail,y-b.y-b.vy*this.tail];
    this.glide={x,y,vx:b.vx,vy:b.vy}; this.pend.push({ n, a, p, t: this.t, at: now, done: 1 }); return { k: "d", a, p, n }; }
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
    m.lx = (m.lx || 0) + (m.vx * c * g - (m.lx || 0)) * f; m.ly = (m.ly || 0) + (m.vy * c * g - (m.ly || 0)) * f; // 貼身時限制外推重疊，實際交棒格由事件座標覆蓋。
    const dx=p[0]+m.lx-me[0], dy=p[1]+m.ly-me[1], gap=Math.hypot(dx/74,dy/60);
    const push=gap && gap<.77 ? Math.min(.36,.77/gap-1) : 0;
    return [me[0]+dx*(1+push),me[1]+dy*(1+push)];
  }
}

// 畫面上的子彈。原則只有一個：子彈在畫面上真的碰到人，才演扣血。
// 自己的子彈按下去就飛；別人朝我來的，追上「我現在動、伺服器收到的那一刻」，所以看到就閃得掉；
// 打別人的，跟著別人的時間播。伺服器說打中了，子彈就會飛到那個人身上才算
export class Shots {
  // fly(s, dt) 回傳 true 表示撞牆或飛完；R 是身體半徑
  constructor(me, fly, R, waitBoom=false) { this.waitBoom=waitBoom; this.me = me; this.fly = fly; this.R = R; this.L = []; this.old = []; this.hits = []; this.bend = []; this.again = []; }
  // 自己射的。tag 和 n 用來跟伺服器的編號對起來
  mine(s, tag, n) { this.L.push(Object.assign(s, { o: this.me, tag, n, mine: 1, a: s.vx || s.vy ? Math.atan2(s.vy, s.vx) : 0, age: 0, seen: [], ox: s.x, oy: s.y })); }
  // 別人射的。at 是伺服器時間
  add(s, at) { this.L.push(Object.assign(s, { at, age: 0, seen: [], a: s.vx || s.vy ? Math.atan2(s.vy, s.vx) : 0, ox: s.x, oy: s.y, f: 0 })); }
  link(i, tag, n) { const s = this.find(q => q.mine && q.tag === tag && q.n === n); if (s) s.i = i; }
  find(f) { return this.L.find(f) || this.old.find(f); }
  end(i, x, y) { const s = this.find(q => q.i === i); if (!s) return; /* 自己畫面上擦到牆角先爆了，伺服器其實飛過去才爆：在真正的地方再炸一次，不然對手像隔空扣血 */ if (s.dead && s.blast && Math.hypot(s.x - x, s.y - y) > 40) { s.x = x; s.y = y; this.again.push(s); } s.end = [x, y]; }
  // 伺服器說打中了。畫面上還沒碰到就先記著
  hit(id, dmg, si, at, data) { const s = si ? this.find(q => q.i === si) : null, h = { id, dmg, si, at, data, land: 0, wait: 0, s: s && !s.seen.includes(id) && !(s.dead && (s.T || s.blast)) ? s : null };
    if (s?.seen.includes(id) && !s.T && !s.blast) h.point = s.points?.[id];
    if (h.s?.dead) { s.dead = 0; s.age = 0; s.end = null; this.old = this.old.filter(q => q !== s); this.L.push(s); }
    this.hits.push(h); if (h.s) (h.s.go ??= []).push(h); return h; }
  // 爆炸落點和中招位置取同一包。預測落空時留一格重播實際接觸。
  confirm(v, m) {
    const h = this.hit(v[1], v[2], v[5], m.at, v);
    const boom = v[5] && m.e.find(e => e[0] === "boom" && e[3] === v[5]);
    if (boom) {
      const q = m.b.find(b => b[0] === h.id), r = boom[4] || FIGHTERS.bottle.rad;
      if (q && Math.hypot(q[1]-boom[1], q[2]-boom[2]) <= r + this.R)
        h.area = { x: boom[1], y: boom[2], r, px: q[1], py: q[2] };
    } else if (h.si && !h.s && !h.point) {
      // 漏收發射事件時，從同包的終點及受擊者還原相對接觸點。
      const end = m.e.find(e => e[0] === "x" && e[1] === h.si);
      const q = m.b?.find(b => b[0] === h.id);
      if (q && end?.[4] > 0) {
        const dx = end[2]-q[1], dy = end[3]-q[2], r = end[4];
        const d = Math.hypot(dx,dy);
        // 終點取整最多差一像素，竹籤另有半長十九。
        if (d <= this.R+r+1+(r===2.6 ? 19 : 0)) {
          const scale = Math.min(1, (this.R+r-.1)/(d||1));
          h.offset = [dx*scale, dy*scale, r];
        }
      }
    }
    return h;
  }
  // 血條要跟畫面一致：還沒碰到的先不扣，已經碰到但播放還沒跟上的先扣
  hp(id, t) { let v = 0; for (const h of this.hits) if (h.id === id) { if (!h.land && h.at <= t) v += h.dmg; else if (h.land && h.at > t) v -= h.dmg; } return v; }
  // pos(id) 是畫面上那個人的位置（倒了就給 null），foe(o, id) 是不是敵人。回傳 [種類, 子彈, 對象或打中資料, x, y]
  step(rt, tm, ahead, ids, pos, foe) {
    this.contact = null;
    const ev = [], me = pos(this.me);
    for (const s of this.again) ev.push(["gone", s, null, s.x, s.y]);
    this.again.length = 0;
    for (let i = this.L.length - 1; i >= 0; i--) {
      const s = this.L[i]; let gone = false, dt = rt;
      if (!s.mine) {
        const near = me && (s.T ? Math.hypot(s.x - me[0], s.y - me[1]) < 230 : (() => { const l = Math.hypot(s.vx, s.vy) || 1, dx = me[0] - s.x, dy = me[1] - s.y, u = (dx * s.vx + dy * s.vy) / l; return u > -60 && Math.abs(dx * s.vy - dy * s.vx) / l < 150; })()) && foe(s.o, this.me), slow = Math.max(0, ahead - tm);
        if (s.lag === undefined) { if (!near && tm < s.at) continue; s.lag = Math.max(0, ahead - s.at); } const was = s.lag, want = near ? 0 : slow; s.lag += (want - s.lag) * (1 - Math.exp(-rt / .1)); dt = Math.max(0, rt + (was - s.lag) / 1000);
      }
      s.age += rt; s.t2 = (s.t2 || 0) + dt;
      if (s.T) { // 拋物線：落地那一刻，圈圈裡的人才會被炸到
        // 大亂鬥等落地封包才收圈，漏包時不留下殘影。
        if (s.boom || s.t2 >= s.T+(this.waitBoom ? .45:0)) { gone = true; ev.push(["boom", s, null, s.x, s.y]); for (const id of ids) { const p = foe(s.o, id) && pos(id); if (p && Math.hypot(p[0] - s.x, p[1] - s.y) < s.rad + this.R * .6) { s.seen.push(id); ev.push(["touch", s, id, p[0], p[1]]); } } }
      } else if (!s.blast && s.go?.some(h => !h.land)) { // 已經確定打中：往那個人身上飛
        const h = s.go.find(h => !h.land), p = pos(h.id); h.wait += rt; const reach = this.R + s.rad * .7;
        if (p) { const dx = p[0] - s.x, dy = p[1] - s.y, d = Math.hypot(dx, dy), v = Math.max(Math.hypot(s.vx, s.vy), 500) * (h.wait > .12 ? 2.2 : 1) * dt; if (h.off === undefined) { const l = Math.hypot(s.vx, s.vy) || 1; h.off = Math.max(0, Math.abs(dx * s.vy - dy * s.vx) / l - reach); if (this.bend.length >= 256) this.bend.shift(); this.bend.push(h.off); } if (d > reach) { const k = Math.min(v, d - reach) / (d || 1); s.x += dx * k; s.y += dy * k; if (d > 60) s.a = Math.atan2(dy, dx); } if (d - v <= reach) { s.seen.push(h.id); this.land(h, ev, s); if (!s.thru) gone = true; } } else { this.land(h, ev, s); if (!s.thru) gone = true; }
      } else {
        for (let r = Math.min(dt, 4); r > 1e-4 && !gone; r -= .016) {
          gone = this.fly(s, Math.min(r, .016)); if (!gone) for (const id of ids) { if (s.seen.includes(id) || !foe(s.o, id, s)) continue; const p = pos(id); if (!p || Math.hypot(p[0] - s.x, p[1] - s.y) >= this.R + s.rad * .8) continue; s.seen.push(id);
            // 收到較晚的確認時，標出當時真正擦到的位置。
            (s.points ||= {})[id] = { x: s.x, y: s.y, r: s.rad };
            ev.push(["touch", s, id, s.x, s.y]); if (!s.thru) { gone = true; break; } }
          if (!gone && s.end && (!s.go || s.blast) && (s.x - s.end[0]) * s.vx + (s.y - s.end[1]) * s.vy > -900) gone = true;
        }
      }
      if (gone || s.age > 4) { s.dead = 1; this.L.splice(i, 1); this.old.push(s); if (this.old.length > 60) this.old.shift(); if (!s.T) ev.push(["gone", s, null, s.x, s.y]); for (const h of s.go || []) if (!h.land) h.s = null; }
    }
    // 打中的消息來了，而子彈早就在畫面上碰過那個人（或這一下根本不是子彈）：馬上演
    for (const h of this.hits) if (!h.land && !h.s && (h.si || h.at <= tm || h.now)) {
      if (h.offset) {
        const p = pos(h.id);
        if (p) h.area = { x:p[0]+h.offset[0], y:p[1]+h.offset[1], r:h.offset[2], px:p[0], py:p[1] };
      }
      this.land(h, ev, null);
    }
    let kept = 0;
    for (const h of this.hits) if (!(h.land && h.at <= tm)) this.hits[kept++] = h;
    this.hits.length = kept;
    return ev;
  }
  // 正要被最後一槍打到的人：資料說倒了，但子彈還沒飛到，先讓他站著
  dying(id) { return this.contact?.has(id) || this.hits.some(h => h.id === id && !h.land); }
  land(h, ev, s) {
    if (h.area && !this.find(q => q.i === h.si)?.seen.includes(h.id)) {
      h.replay = h.area;
      if (!this.contact) this.contact = new Set();
      this.contact.add(h.id);
    }
    h.land = 1; ev.push(["land", s, h, 0, 0]);
  }
}

// 酒蟲：手機自己走、自己看有沒有撞到，再告訴伺服器。看到什麼就是什麼
export const STICK = 44;
export function stickAngle(center,x,y) {
  const dx=x-center.x,dy=y-center.y,d=Math.hypot(dx,dy);
  if (d<2) return null;
  if (d>STICK) {
    center.x=x-dx*STICK/d;
    center.y=y-dy*STICK/d;
  }
  return Math.atan2(dy,dx);
}
export class Worm {
  constructor() { this.x = this.y = this.a = 0; this.alive = 0; this.on = 0; this.h = []; this.at = -1e9; this.hit = 0; this.pull = 0; }
  // row 是快照裡自己那一列。只有伺服器沒收我的位置時才會差很多，這時才拉回去
  sync(row, now) {
    const [,x,y,a,up]=row;
    this.safe=!!row[7];
    if (this.safe || !up || now-this.hit>160) this.hit=0;
    if (!this.on || !this.alive && !this.hit)
      Object.assign(this,{x,y,a,on:1,h:[],ex:0,ey:0});
    this.alive=up || this.safe ? 1 : 0;
    if (!this.alive) return;
    let d = Math.hypot(x - this.x, y - this.y); for (const p of this.h) d = Math.min(d, Math.hypot(x - p[1], y - p[2])); if (d > 110 && this.h.length && now - this.h[0][0] > 650) { this.pull++; this.ex=this.x-x; this.ey=this.y-y; this.h.length=0; }
  }
  // 回傳要送的訊息
  step(want, dt, now, radius) {
    if (!this.alive || !Number.isFinite(dt) || dt < 0 || dt > 1.2) return null; const w = want ?? this.a; for (let r = dt; r > 1e-5; r -= 1 / 120) { const t = Math.min(r, 1 / 120); this.a = PIT.turnTo(this.a, w, PIT.TURN * t); this.x += Math.cos(this.a) * PIT.SPD * t; this.y += Math.sin(this.a) * PIT.SPD * t; }
    if (this.ex || this.ey) {
      const k=Math.min(1, .09*PIT.SPD*dt/Math.hypot(this.ex,this.ey));
      this.x-=this.ex*k; this.y-=this.ey*k;
      this.ex*=1-k; this.ey*=1-k;
    }
    if ((this.safe || this.hit) && radius) PIT.contain(this,radius);
    this.a = Math.atan2(Math.sin(this.a), Math.cos(this.a)); this.h.push([now, this.x, this.y]); while (this.h.length && now - this.h[0][0] > 1500) this.h.shift();
    if (now - this.at < 32) return null; this.at = now; const f = v => Math.round(v * 10) / 10; return { k: "i", u:want!=null, a: +w.toFixed(3), X: f(this.x), Y: f(this.y), h: +this.a.toFixed(3) };
  }
  // others: [{id, pts}] 是畫面上正在畫的身體，pts[0] 是頭。R 是畫面上的鍋邊
  touch(others, R, me, now) {
    if (!this.alive || this.hit || this.safe) return null; const C = PIT.SZ / 2; let by = Math.hypot(this.x - C, this.y - C) > R - PIT.WALL ? "pot" : null;
    if (!by) for (const o of others) { if (o.id===me || o.friend) continue; const P = o.pts; for (let i = 0; i < P.length; i++) { const [ax, ay] = P[i], [bx, by1] = P[i + 1] || P[i], vx = bx - ax, vy = by1 - ay, q = vx * vx + vy * vy, t = q ? Math.max(0, Math.min(1, ((this.x - ax) * vx + (this.y - ay) * vy) / q)) : 0; if (Math.hypot(ax + vx * t - this.x, ay + vy * t - this.y) < PIT.HIT) { by = o.id; break; } } if (by) break; }
    if (!by) return null; this.hit = now; return { k: "x", by, X: Math.round(this.x), Y: Math.round(this.y) };
  }
}

// 取正在畫的鏟光內一點，必須也在對手身上。
export function bladePoint(x,y,angle,lo,hi,r,px,py) {
  const dx=px-x, dy=py-y, d=Math.hypot(dx,dy);
  if (d > r+R || d < r*.58-R) return null;
  const a=Math.atan2(dy,dx)-angle;
  const dir=angle+Math.min(hi,Math.max(lo,Math.atan2(Math.sin(a),Math.cos(a))));
  const reach=Math.min(r,Math.max(r*.58,dx*Math.cos(dir)+dy*Math.sin(dir)));
  const X=x+reach*Math.cos(dir), Y=y+reach*Math.sin(dir);
  return Math.hypot(X-px,Y-py)<R && sees(x,y,px,py) ? [X,Y] : null;
}

// 連射沿用上一發的排程，停頓超過一格就重新起算。
export const nextShot = (now, due, cd) => (now-due <= 34 ? due : now) + cd*1000;
