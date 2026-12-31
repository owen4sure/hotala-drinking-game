// 水球大戰。座標用像素，格號從左上往右排。牆 1、木箱 2、保麗龍箱 3。
import { setInput, lagOf } from "./arena.js";
export const W = 13, H = 11, S = 64, R = 20, SPEED = 208, FUSE = 2.4, LIMIT = 45;
export const MAPS = ["後巷", "冰庫", "夜市"], ITEMS = ["多一顆", "噴更遠", "跑更快"];
const N = W * H, DIR = [1, W, -1, -W], EPS = 1e-7;
export const X = i => (i % W + .5) * S, Y = i => (Math.floor(i / W) + .5) * S;
export const cell = (x, y) => Math.floor(y / S) * W + Math.floor(x / S);
const at = b => cell(b.x, b.y);
export const edge = i => Math.min(i % W, W - 1 - i % W, Math.floor(i / W), H - 1 - Math.floor(i / W));
export const next = (i, d) => i + d < 0 || i + d >= N || d === 1 && i % W === W - 1 || d === -1 && !(i % W) ? -1 : i + d;
const QUARTER = [
  ["0000023", "0101010", "0030200", "2101012", "0300200", "0000020"],
  ["0030030", "0101012", "0001000", "0120313", "0030100", "0200030"],
  ["0000020", "0101013", "2000000", "0310210", "0100023", "0000100"]
];
export function board(map) {
  return Array.from({ length: N }, (_, i) => +QUARTER[map][Math.min(10 - Math.floor(i / W), Math.floor(i / W))][Math.min(i % W, 12 - i % W)]);
}
const HOMES = [0, 130, 65, 4, 134, 68, 26, 104, 30, 108, 41];
function reset(w) {
  w.rd++; w.start = w.t; w.left = LIMIT; w.flood = 0; w.grid = board(w.map); w.items.fill(0); w.balls.length = 0;
  w.occ.fill(0); w.dirty = true; w.last = -1;
  if (w.list.length<=3) {
    for (let i=0;i<N;i++) {
      const x=Math.abs(i%W-6), y=Math.abs(Math.floor(i/W)-5);
      w.grid[i]=w.list.length===3 ?
        x>4 || y>3 || x===3 && y===1 ? 1 : x===1 && y===3 ? 2 : 0 :
        x>3 || y>2 || x===1 && y===1 ? 1 : x===1 && y===2 ? 2 : 0;
    }
  }
  // 大桌打通對稱通道，舊手機仍讀相同的格號。
  if (w.list.length >= 8) {
    for (let i=0;i<N;i++) {
      const x=Math.abs(i%W-6), y=Math.abs(Math.floor(i/W)-5);
      if (w.grid[i]>1 && (x>=4 || y>=4 || !x || !y)) w.grid[i]=0;
    }
  }
  const flip = w.flip ?? (w.rnd() < .5), vertical = w.vertical ?? (w.rnd() < .5), seats = [0, 0];

  const trio = [71+(flip ? 2 : -2),71+(vertical ? 26 : -26),71+(flip ? -2 : 2)];
  for (const b of w.list) {
    const team = w.team ? b.tm : (seats[0] > seats[1] ? 1 : 0), side = team ^ flip;
    const i = HOMES[seats[team]++], u = side ? 12 - i % W : i % W, v = Math.floor(i / W);
    // 三人到彼此都是四步，鏡射不改距離。
    const home = w.list.length===2 ? (side ? 73 : 69) : w.list.length===3 ? trio[w.list.indexOf(b)] : (vertical ^ team ? 10 - v : v) * W + u;
    // 選隊嚴重失衡時，額外補位也要有乾淨的出口。
    if (w.list.length > 12) for (const d of [0, 1, -1]) if (next(home, d) >= 0) {
      const j = home + d, mirror = j + 12 - 2*(j%W);
      w.grid[j] = w.grid[mirror] = w.grid[N-1-j] = w.grid[N-1-mirror] = 0;
    }
    Object.assign(b, { home, x: X(home), y: Y(home), vx: 0, vy: 0, mx: 0, my: 0, n: 0, nt: 0, lead: 0, a: side ? Math.PI : 0,
      cap: 1, range: 2, fast: 0, kick: 0, by: "", fell: -1,
      path: [], count: 0, down: 0, cd: 0,
      th: w.rnd() * .2, rank: w.rnd(), pts: 0 });
  }
  w.ev.push(["round", w.rd]);
}
export function newSplash(list, team = false, map = 0, rnd = Math.random, flip, vertical) {
  const w = { t: 0, rd: 0, flip, vertical, team, map, rnd, pause: 0, end: 0, draws: 0, seq: 0, sc: Array(team ? 2 : list.length).fill(0),
    b: Object.create(null), list: [], ev: [], balls: [], items: new Uint8Array(N), occ: Array(N), risk: new Float64Array(N),
    busy: new Uint8Array(N), queue: new Int16Array(N), dist: new Int16Array(N), path: new Int16Array(N), contacts: [] };
  for (const p of list) {
    const b = w.b[p.id] = { id: p.id, tm: team ? p.tm : w.list.length, f: p.f || "shrimp", away: 0, aw: 0, cpu: !!p.cpu,
      out: 0, k: 0, d: 0, boxes: 0, saves: 0, it: 0, self: 0, side: 0, escapes: 0, sprays: 0 };
    w.list.push(b);
  }
  reset(w); return w;
}
export const fromGame = (g, rnd) => newSplash([...g.order, ...Object.keys(g.cpu)].map(id => ({ id, tm: g.tms[id], f: g.fs[id], cpu: !!g.cpu[id] })), !!g.A, g.map, rnd, g.flip, g.vertical);

export const free = (w, i) => i >= 0 && !w.grid[i] && !w.occ[i] && edge(i) >= w.flood;
// 每次只走一段格線，到格心才檢查下一格。球不擋所在格的出口。
export function move(w, b, dt, server = false) {
  if (b.down || b.away) return;
  const h = Math.abs(b.mx) >= Math.abs(b.my), sign = Math.sign(h ? b.mx : b.my);
  const speed = SPEED + b.fast * 24, d = h ? sign : sign * W;
  const along = h ? "x" : "y", across = h ? "y" : "x";
  let left = speed * dt;
  let forward = b.walking ? Math.sign(h ? b.vy : b.vx) : 0;
  b.walking = false;
  b.vx = b.vy = 0;
  if (b.leaving!==d) b.leaving = 0;
  if (!sign) return;
  b.a = Math.atan2(h ? 0 : sign, h ? sign : 0);
  while (left > EPS) {
    const i = at(b), j = next(i,d);
    const offset = (h ? Y(i) : X(i)) - b[across];
    // 半格內先對齊最近的出口。提早轉向撞牆時，沿原路走到下一個出口。
    let delta = offset;
    if (forward && Math.abs(offset)>=S/2-R-EPS) {
      const back = Math.sign(offset), behind = next(i,-back*(h ? W : 1));
      // 剛放下的球仍與身體重疊，讓同一次轉彎走完。
      const own = w.occ[behind]?.id===b.id;
      const leaving = !free(w,j) && (b.leaving===d && back!==forward ||
        back===forward && b.cd>0 && (own || w.occ[i]?.id===b.id));
      if ((forward*offset>=S/2-EPS || leaving) && free(w,next(behind,d)) &&
          (free(w,behind) || leaving && own)) {
        delta -= back*S;
        if (leaving) b.leaving = d;
      }
    }
    if (delta===offset) b.leaving = 0;
    if (forward && delta===offset && !free(w,j)) {
      const stride = forward * (h ? W : 1);
      let k = next(i,stride);
      while (free(w,k) && !free(w,next(k,d))) k = next(k,stride);
      if (w.occ[j] || !free(w,k)) forward = 0;
      else if (forward*offset<=0) delta += forward*S;
    }
    if (delta) {
      const step = Math.sign(delta) * Math.min(Math.abs(delta),left);
      b[across] += step;
      b[h ? "vy" : "vx"] = Math.sign(step)*speed;
      b.walking = !!forward;
      left -= Math.abs(step);
      continue;
    }
    const center = h ? X(i) : Y(i), remaining = sign*(center-b[along]);
    if (remaining <= 0) {
      const ball = w.occ[j];
      if (server && b.kick && ball && !ball.d && free(w,next(j,d))) {
        ball.d = d; roll(w,ball);
      }
      if (!free(w,j)) { b[h ? "vx" : "vy"] = sign*speed; b.walking = false; return; }
    }
    const step = Math.min(left,remaining > 0 ? remaining : remaining + S);
    b[along] += sign*step; b.walking = true; forward = 0;
    b.vx = h ? sign*speed : 0;
    b.vy = h ? 0 : sign*speed;
    left -= step;
  }
}
function roll(w, s) {
  const j = next(s.i, s.d);
  if (!free(w, j)) { s.d = 0; return; }
  w.occ[s.i] = 0; s.i = j; w.occ[j] = s; s.roll = w.t + .13; w.dirty = true;
}
function out(w, b, by) {
  b.d++; b.down = 1; b.back = w.t + (by === b ? .36 : 1); b.by = by?.id || ""; b.cd = b.vx = b.vy = 0;
  b.fell = w.t; if (!b.out) b.out = w.t;
  if (by && by.tm !== b.tm) { by.k++; w.sc[by.tm]++; w.ev.push(["point",by.tm]); }
  w.ev.push(["out", b.id, b.x, b.y, by?.id || ""]);
}
// 網路抖一下，轉彎的指令會晚到，人已經衝過路口。回到玩家按下的那個點再走，才不會被拉去別條巷子。
// 只認自己最近真的走過的路，時間也照算，所以不會變快也不能瞬間移動。
const BACK = .4;
function trace(w, b, m) {
  if (!Number.isFinite(m.px) || !Number.isFinite(m.py)) return null;
  let best = 6, hit = null, c = { t: w.t, x: b.x, y: b.y };
  for (let i = b.path.length - 1; i >= 0; i--) {
    const a = b.path[i];
    const ball = w.occ[at(a)];
    if (ball && at(a)!==at(b) && (ball.id!==b.id || a.t+EPS<ball.due-FUSE || !b.cd)) break;
    const x = Math.max(Math.min(a.x,c.x),Math.min(m.px,Math.max(a.x,c.x)));
    const y = Math.max(Math.min(a.y,c.y),Math.min(m.py,Math.max(a.y,c.y)));
    const d = Math.hypot(m.px-x,m.py-y);
    if (d < best - .01) {
      const span=Math.abs(a.x-c.x)+Math.abs(a.y-c.y);
      const k=span ? (Math.abs(x-a.x)+Math.abs(y-a.y))/span : 1;
      best=d; hit={ x, y, vx:c.x-a.x, vy:c.y-a.y, dt:w.t-(a.t+(c.t-a.t)*k) };
    }
    c = a;
  }
  return hit && hit.dt > EPS ? hit : null;
}
function turn(w, b, hit) {
  b.x0 = b.x = hit.x; b.y0 = b.y = hit.y; b.path.length = 0; b.nt = hit.dt;
  if (hit.vx || hit.vy) {
    b.vx = hit.vx; b.vy = hit.vy; b.walking = true;
  }
  for (let r = hit.dt; r > EPS; r -= 1 / 60) move(w, b, Math.min(r, 1 / 60), true);
  contacts(w);
}
export function input(w, id, m) {
  const b = w.b[id]; if (!b || b.away || b.aw || w.pause || w.end || w.left <= 0) return;
  if (m.k === "i") {
    b.goal=undefined;
    b.lead = lagOf(m.l);
    const t = !b.down && trace(w,b,m);
    setInput(w,id,m.x,m.y,m.n|0);
    if (t) turn(w,b,t);
    return;
  }
  if (b.down || m.k !== "f" || b.cd > EPS) return;
  const i = at(b); if (b.count >= b.cap || !free(w, i)) return;
  b.played=true;
  const s = { id, i, range: b.range, due: w.t + FUSE, d: 0, seq: ++w.seq };
  w.occ[i] = s; w.balls.push(s); b.cd = .2; b.count++; w.dirty = true; w.ev.push(["put", id, i]);
}
export function away(w, id, gone, dt) {
  const b = w.b[id]; if (!b || w.end) return;
  if (!gone) { b.aw = b.away = 0; return; }
  b.mx = b.my = 0;
  if ((b.aw += dt) + EPS < 4 || b.away) return;
  b.away = 1; b.out ||= Math.max(.001,w.t);
  for (let j = w.balls.length - 1; j >= 0; j--) if (w.balls[j].id === id) { w.occ[w.balls[j].i] = 0; w.balls.splice(j, 1); w.dirty = true; }
  b.count = 0;
}
// 同一刻的連鎖共用原來的箱子，水柱不能穿過另一顆剛打掉的箱子。
export function cross(w, i, range, cells) {
  cells.push(i);
  for (const d of DIR) {
    let j = i;
    for (let k = 0; k < range; k++) {
      j = next(j, d); if (j < 0 || w.grid[j] === 1) break;
      cells.push(j); if (w.grid[j] || w.occ[j]) break;
    }
  }
}
function burst(w) {
  const broken = [], chain = w.balls.filter(s => s.due <= w.t + EPS).sort((a, b) => a.seq - b.seq);
  for (const s of chain) {
    const cells = [], by = w.b[s.id]; cross(w, s.i, s.range, cells);
    w.ev.push(["jet", s.id, cells, s.due > w.t + EPS]); by.count--; by.sprays++;
    for (const i of cells) {
      if (w.grid[i] > 1 && !broken.includes(i)) { broken.push(i); by.boxes++; }
      const other = w.occ[i]; if (other && !chain.includes(other)) chain.push(other);
    }
    for (const b of w.list) {
      if (b.away || b.down || b.safe > w.t || b !== by && b.tm === by.tm || !cells.includes(at(b))) continue;
      // 沿已收到的方向補算到手機收到確認時，能走出水柱才算閃開。
      if (b.lead) {
        const p = { ...b };
        for (let t = b.lead; t > EPS; t -= 1/30) move(w, p, Math.min(t, 1/30));
        if (!cells.includes(at(p))) continue;
      }
      if (b === by) { b.self++; b.stunned=true; }
      else out(w, b, by);
    }
  }
  for (const b of w.list) if (b.stunned) {
    b.stunned=false; if (!b.down) out(w,b,b);
  }
  for (const i of broken) {
    w.grid[i]=0;
    // 雙人場初期先補球，有人拿到後才隨機出道具。
    if (w.list.length===2 && w.list.every(b=>b.cap===1)) w.items[i]=1;
    else if (w.rnd()<.72) w.items[i]=1+Math.floor(w.rnd()*ITEMS.length);
  }
  for (const s of chain) { w.occ[s.i] = 0; w.balls.splice(w.balls.indexOf(s), 1); }
  w.dirty = true;
}
function pickup(w, b, i) {
  const k = w.items[i]; if (!k) return;
  if (k === 1) b.cap = Math.min(5, b.cap + 1);
  if (k === 2) b.range = Math.min(7, b.range + 1);
  if (k === 3) b.fast = Math.min(3, b.fast + 1);
  if (k === 4) b.kick = 1;
  b.it++; w.items[i] = 0; w.ev.push(["item", b.id, i, k]);
}
function contacts(w) {
  const q = w.contacts; q.length = 0;
  for (const b of w.list) if (!b.down && !b.away) {
    const i = at(b);
    if (!w.items[i]) continue;
    q.push({ d: (b.x-X(i))**2 + (b.y-Y(i))**2, b, i, tie:(w.tie || w.rnd)() });
  }
  if (!q.length) return;
  q.sort((u, v) => u.d - v.d || u.tie - v.tie);
  for (const { b, i } of q) pickup(w, b, i);
}
function finish(w) {
  w.end=1; w.pause=2; w.left=0;
  const hi=Math.max(...w.sc);
  w.last=w.sc.indexOf(hi)===w.sc.lastIndexOf(hi) ? w.sc.indexOf(hi) : -1;
  w.balls.length=0; w.occ.fill(0);
}
export function step(w, dt) {
  if (w.end && !w.pause) return;
  if (!w.end) {
    for (let j=w.balls.length-1;j>=0;j--) {
      const ball=w.balls[j];
      if (w.b[ball.id]) continue;
      w.occ[ball.i]=0; w.balls.splice(j,1); w.dirty=true;
    }
    const here=w.list.filter(b=>!b.cpu && !b.away);
    if (!w.suspended && (here.length<2 || w.team && here.every(b=>b.tm===here[0].tm))) {
      w.forfeit=here.length && w.team ? here[0].tm : null;
      finish(w);
    }
  }
  if (w.pause) {
    w.t+=dt; w.pause=Math.max(0,w.pause-dt); return;
  }
  while (dt>EPS && !w.pause) {
    let h=Math.min(dt,1/30,w.left);
    for (const s of w.balls) h = Math.min(h, s.due - w.t, s.d ? s.roll - w.t : Infinity);
    h = Math.max(0, h);
    for (const b of w.list) {
      if (b.down && w.t+EPS>=b.back) {
        b.down=0; b.safe=w.t+1; b.path.length=0;
      }
      if (b.mx || b.my) b.played=true;
      b.x0 = b.x; b.y0 = b.y; b.nt += h; b.cd = Math.max(0, b.cd - h);
      // 電腦不送延遲座標，不保留重播路徑。
      if (b.down) continue;
      if (b.goal!==undefined) {
        move(w,b,h,true);
        continue;
      }
      b.path.push({t:w.t,x:b.x,y:b.y});
      while (w.t-b.path[0].t>BACK) b.path.shift();
      move(w, b, h, true);
      // 跨過轉角的一幀拆成兩段，追溯輸入也只能落在格線上。
      if (b.x!==b.x0 && b.y!==b.y0) {
        const x=b.vx ? b.x0 : b.x, y=b.vy ? b.y0 : b.y;
        b.path.push({t:w.t+(Math.abs(x-b.x0)+Math.abs(y-b.y0))/(SPEED+24*b.fast),x,y});
      }
    }
    w.t += h; dt -= h; w.left = Math.max(0, w.left - h);
    contacts(w);
    if (w.balls.some(s => s.due <= w.t + EPS)) burst(w);
    for (const s of w.balls) if (s.d && s.roll <= w.t + EPS) roll(w, s);
    if (w.left<=EPS) finish(w);
  }
}
export const done = w => !!w.end && !w.pause;
export function result(w) {
  const tab = w.list.filter(b => !b.cpu).map(({ id, tm, out, k, d, boxes, it, saves, self, side, escapes, sprays }) =>
    ({ id, tm, idle: !w.b[id].played && !sprays && !k, n: w.sc[tm], k, d, boxes, it, saves, self, side, escapes, sprays }));
  return Object.assign(tab.sort((a, b) => b.n - a.n || b.k - a.k || b.saves - a.saves), { sc: w.sc.slice(), forfeit:w.forfeit });
}
const r = n => Math.round(n * 1000) / 1000;
// 位置和輸入序號沿用 Walker。每包帶完整格子、道具和受擊來源，回前景時不必重播。
function tiles(row, last) {
  if (last) {
    for (let i=0;i<row.length;i++) if (row[i]!==last.charCodeAt(i)-48) return row.join("");
    return last;
  }
  return row.join("");
}
export function snap(w) {
  w.gridText=tiles(w.grid,w.gridText);
  w.itemText=tiles(w.items,w.itemText);
  risk(w); const e = w.ev; w.ev = [];
  return { rd: w.rd, l: r(w.left), sc: w.sc.slice(), pause: r(w.pause), last: w.last, flood: w.flood, end: w.end,
    grid: w.gridText, items: w.itemText, e,
    balls: w.balls.map(s => [s.i, r(w.risk[s.i] - w.t), s.range, s.id, s.d, r((s.roll || w.t) - w.t)]),
    air: [], by: w.list.map(b => b.by),
    b: w.list.map(b => [b.id, r(b.x), r(b.y), r(b.a), 0, b.cap - b.count, b.down, 0, b.range, b.f, b.tm,
      b.n, r(b.nt), r(b.cd), +(b.safe>w.t), b.kick, b.fast, 0, 0, b.away, r(b.vx), r(b.vy), b.k, b.down ? r(Math.max(0,(b.back || w.t)-w.t)) : 0]) };
}

// 電腦先找安全出口，再追人、撿道具、拆箱。沿用同一塊搜尋空間。
const distance = (i, j) => Math.abs(i%W - j%W) + Math.abs(Math.floor(i/W) - Math.floor(j/W));
const LINKS = Array.from({ length: N }, (_, i) => DIR.map(d => next(i,d)));
function risk(w) {
  if (!w.dirty) return;
  w.dirty = false; w.risk.fill(Infinity);
  // 依引爆先後傳播，短射程的球不會反向提早引爆。
  const cells = [];
  for (const s of w.balls.slice().sort((a,b)=>a.due-b.due)) {
    if (w.risk[s.i] <= s.due) continue;
    const chain=[s];
    for (const ball of chain) {
      cells.length=0; cross(w,ball.i,ball.range,cells);
      for (const i of cells) if (w.risk[i]>s.due) {
        w.risk[i]=s.due;
        if (w.occ[i] && w.occ[i]!==ball) chain.push(w.occ[i]);
      }
    }
  }
}
export function bot(w, id, dt, skill = .5) {
  const b = w.b[id]; if (!b || w.pause || b.away || (b.th -= dt) > 0) return;
  b.th = .11 + w.rnd() * .09 + (1-skill)*(w.list.length===2 ? .5 : .23);
  if (b.down) return;
  const start = at(b), duel = w.list.length===2;
  let foe = null;
  let target = 71, best = Infinity, close = false;
  for (const o of w.list) {
    if (o === b || !duel && (o.down || o.safe>w.t) || o.away || o.tm === b.tm) continue;
    const i = at(o), d = distance(start, i);
    if (d<=4) close=true;
    const cost = d + (o.claimed > w.t && o.hunter !== id ? 4 : 0);
    if (cost < best) { best = cost; target = i; foe = o; }
  }
  if (foe) { foe.hunter=id; foe.claimed=w.t+.45; }
  risk(w);
  // 對手守著腳下的球，先找同一條巷子再放。
  const camping=duel && foe && w.occ[target] && !foe.mx && !foe.my;
  const ahead = duel && w.sc[b.tm]>w.sc[1-b.tm];
  // 準備連放時留一秒找出口。
  const canChain=!b.count || w.risk[start]===Infinity || (!duel || best<=2) && w.risk[start]>w.t+1;
  if (!b.cd && b.count < b.cap && free(w, start) && canChain) {
    let box = false;
    for (const d of DIR) if (w.grid[next(start, d)] > 1) box = true;
    const lined=(!duel || camping) && foe && distance(start,target)<=b.range && (start%W===target%W || Math.floor(start/W)===Math.floor(target/W));
    const chance=camping && !lined ? 0 : box || best<=2 || lined ? (duel ? .95 : .05 + .92*skill) : close ? (duel ? .28 : .34*skill) : .035;
    if (w.rnd() < chance) { input(w,id,{k:"f"}); risk(w); }
  }
  w.busy.fill(0);
  for (const o of w.list) if (o!==b && !o.away) {
    w.busy[at(o)]=1;
    if (o.goal>=0) w.busy[o.goal]=1;
  }
  const Q = w.queue, D = w.dist, P = w.path;
  Q[0] = P[start] = start; D.fill(-1); D[start] = 0;
  let end = 1, goal = start, score = Infinity;
  const scared = (duel || w.risk[start] < Infinity) && (ahead || w.rnd() > (duel ? .38*(1-skill) : .62-.57*skill));
  const offset = Math.floor(w.rnd() * 4);
  for (let j = 0; j < end; j++) {
    const i = Q[j], n = D[i], gap = distance(i, target);
    let cost = n * (duel ? .25 : .54) + (ahead ? Math.abs(gap-4) : gap) + w.rnd() * .46 - (w.items[i] ? (duel ? 3 : 9*skill) : 0);

    if (w.risk[i] < Infinity) {
      const soon=w.risk[i]-w.t;
      cost += soon<(duel ? .38 : .55) || scared && soon<(duel ? 1.45 : .6+skill) ? 12 : duel && ahead ? 5 : 1.6;
    }
    if (!ahead && gap<=b.range && (i%W===target%W || Math.floor(i/W)===Math.floor(target/W))) cost-=camping ? 2.5 : duel ? .8 : skill*.6;
    if (!gap) cost+=2;
    if (w.busy[i]) cost+=3;
    if (cost < score) { goal = P[i]; score = cost; }
    if (n >= (duel ? 10 : 6) || n > 1 && n * (duel ? .25 : .54) > score + 3) continue;
    for (let k = 0; k < 4; k++) {
      const z = LINKS[i][(k + offset) % 4];
      if (z<0 || w.grid[z] || w.occ[z] || D[z] >= 0) continue;
      if ((duel || scared) && w.risk[z]-w.t<.8 && w.risk[i]-w.t>.8) continue;
      Q[end++] = z; D[z] = n + 1; P[z] = n ? P[i] : z;
    }
  }
  b.goal=goal;
  if ((duel || scared) && goal===start) { setInput(w,id,0,0); return; }
  const dx=X(goal)-b.x, dy=Y(goal)-b.y, horizontal=Math.abs(dx)>Math.abs(dy);
  setInput(w,id,horizontal ? Math.sign(dx) : 0,horizontal ? 0 : Math.sign(dy));
}
