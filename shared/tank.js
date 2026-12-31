// 酒桶坦克。迷宮用一格一個字元，0 通道、1 磚、2 木箱。走位、彈道與預測共用。
import { setInput, trace, past } from "./arena.js";
export const N = 11, CELL = 80, W = CELL * N, R = 26, RAD = 10, SPEED = 166, BALL = 392, CD = .6, RANGE = BALL * CD * 3;
export const MAPS = ["酒窖", "灶腳", "大排檔"], ITEMS = ["", "", "", "護盾"];
const clamp = (x, l, h) => Math.max(l, Math.min(h, x));

function shuffle(L, rnd) {
  for (let i = L.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0, t = L[i]; L[i] = L[j]; L[j] = t; }
  return L;
}
// 從目的地往外標方向。產生迷宮也用它確認每條路都通。
function flood(w, to, stop = -1) {
  const { grid, queue, next, size, dirs, N } = w; next.fill(-1); next[to] = to; queue[0] = to; let n = 1;
  for (let i = 0; i < n; i++) {
    const p = queue[i];
    for (const d of dirs) {
      const q = p + d;
      if (q < 0 || q >= size || next[q] >= 0 || grid[q] || d === 1 && q % N === 0 || d === -1 && p % N === 0) continue;
      next[q] = p; queue[n++] = q; if (q === stop) return n;
    }
  }
  return n;
}
function maze(w) {
  const { N, size, grid:g, rnd } = w, list = [], c = N >> 1; g.fill(0);
  for (let i = 0; i < size / 2 - 1; i++) {
    const x = i % N, y = i / N | 0;
    if (N === 9 && y === c || !x || x === N - 1 || !y || Math.abs(x - c) + Math.abs(y - c) <= 1) continue;
    const bar = w.map === 1 ? x % 2 : w.map === 2 ? y % 2 : x % 2 && y % 2;
    list.push([i, rnd() + (bar ? .58 : 0)]);
  }
  // 中央酒桶遮住單挑砲口，造牆時一併檢查連通。
  const center = w.all.length===2 ? 1 : 0;
  if (center) g[size>>1]=1;
  // 對稱放牆只查一側。木箱打開後也要有兩個出口。
  const trapped = i => i>=0 && i<size && g[i]!==1 &&
    Number(i%N>0 && !g[i-1])+Number(i%N<N-1 && !g[i+1])+
    Number(i>=N && !g[i-N])+Number(i<size-N && !g[i+N])<2;
  const deadEnd = i => trapped(i) || trapped(i-N) || trapped(i+N) ||
    (i%N>0 && trapped(i-1)) || (i%N<N-1 && trapped(i+1));
  let count = 0;
  for (const [i] of list.sort((a, b) => b[1] - a[1])) {
    const j = size - 1 - i; g[i] = g[j] = count % 3 === 1 ? 2 : 1;
    if (deadEnd(i) || flood(w, 0) !== size - center - 2 * (count + 1)) g[i] = g[j] = 0;
    else if (++count === (N === 7 ? 3 : N === 9 ? 6 : Math.round(size * (w.all.length>=9 ? .095 : .14)))) break;
  }
  for (let k = 2; N > 9 && k < N - 1; k += 6) for (const i of [k, k*N]) {
    const j = size - 1 - i; g[i] = g[j] = 2;
    if (deadEnd(i) || flood(w, 0) !== size - center - 2 * (count + 1)) g[i] = g[j] = 0; else count++;
  }
  w.layout = g.join("");
}
export function newTank(list, { team = false, map = 0, turn = 0, rnd = Math.random } = {}) {
  const N = list.length === 3 ? 7 : list.length === 2 ? 9 : list.length <= 10 ? 11 : 13;
  const W = N * CELL, mid = W / 2, size = N * N;
  const w = { N, W, size, dirs:[1,-1,N,-N],
    col:i => (i % N + .5) * CELL, row:i => ((i / N | 0) + .5) * CELL,
    cell:(x,y) => (x / CELL | 0) + N * (y / CELL | 0),
    rnd, team, map, t: 0, left: 60, rd: 1, crates: [], nextDrop: .35, end: 0, seq: 1, b: {}, ev: [], sc: Array(team ? 2 : list.length).fill(0),
    grid: new Uint8Array(size), queue: new Int16Array(size), next: new Int16Array(size), shots: [], items: [] };
  list.forEach(({ id, tm, fill }, i) => w.b[id] = { id, fill, tm: team ? tm : i, k: 0, d: 0, bank: 0, self: 0, it: 0, push: 0, boxes: 0, claim: 0, out: 0, aw: 0 });
  w.all = Object.values(w.b);
  maze(w);
  const order = shuffle(w.all.slice(),rnd);
  for (const b of order) b.down = 1;
  for (const b of order) spawn(w,b,false);
  // 單挑從酒桶兩側出發。
  if (list.length===2) order.forEach((b,i)=>{
    b.x=mid+(i ? 2 : -2)*CELL; b.y=mid; b.dir=b.a=i ? -Math.PI/2 : Math.PI/2;
  });
  // 換手旋轉同一座迷宮，難度和出生距離不變。
  for (let j=0;j<turn;j++) {
    const old=w.grid.slice();
    for (let i=0;i<size;i++) w.grid[w.cell(W-w.row(i),w.col(i))]=old[i];
    for (const b of w.all) {
      const x=b.x; b.x=W-b.y; b.y=x; b.a=b.dir=b.dir+Math.PI/2;
    }
    w.layout=w.grid.join("");
  }
  return w;
}
function spawn(w,b,back) {
  const size=w.size, mid=w.W/2;
  let best=-1, at=0, ties=0;
  for (let i=0;i<size;i++) {
    if (w.grid[i]) continue;
    const x=w.col(i), y=w.row(i);
    let foe=Infinity, near=Infinity;
    for (const o of w.all) if (!o.down) {
      const d=(x-o.x)**2+(y-o.y)**2;
      near=Math.min(near,d);
      if (b.tm!==o.tm) foe=Math.min(foe,d);
    }
    if (near<(2*R)**2 || w.shots.some(s=>(x-s.x)**2+(y-s.y)**2<(R+RAD)**2)) continue;
    if (back && foe===Infinity) foe=near;
    const score=near===Infinity ? (x-mid)**2+(y-mid)**2 :
      back ? Math.min(foe,near*1.5,320**2)-Math.max(0,foe-320**2)*.1 : Math.min(foe,near*9);
    if (score>best) { best=score; at=i; ties=1; }
    else if (score===best && (w.tie || w.rnd)()<1/++ties) at=i;
  }
  if (best<0) return;
  const x=w.col(at), y=w.row(at), a=Math.atan2(mid-y,mid-x);
  Object.assign(b,{x,y,a,dir:a,vx:0,vy:0,kx:0,ky:0,mx:b.mx||0,my:b.my||0,n:b.n||0,nt:0,hs:[],down:0,dead:0,
    cd:0,lastFire:-10,target:null,wind:null,lt:b.lt||0,am:b.am ?? 3,power:0,safe:back ? 2 : 0,
    shield:0,th:w.rnd()*.25,think:w.t+.65+w.rnd()*1.15,sign:w.rnd()<.5?-1:1});
}
// 木箱原位復原，通道被佔用就等下一格。
function restore(w) {
  for (let j=w.crates.length-1;j>=0;j--) {
    const {i,at}=w.crates[j];
    if (at>w.t+1e-8) continue;
    const overlaps=(b,r)=>Math.abs(w.col(i)-b.x)<CELL/2+r && Math.abs(w.row(i)-b.y)<CELL/2+r;
    if (w.all.some(b=>!b.down && overlaps(b,R)) || w.shots.some(s=>overlaps(s,RAD)) || w.items.some(c=>c.p===i)) continue;
    w.grid[i]=2; w.layout=w.grid.join(""); w.crates.splice(j,1);
  }
}
export function away(w, id, gone, dt) {
  const b = w.b[id]; if (!b) return;
  if (!gone) { if (b.out && !w.end && b.dead<=w.t) spawn(w,b,true); b.out = b.aw = 0; return; }
  b.mx = b.my = 0;
  if (b.out || (b.aw += dt) < 4 - 1e-6) return;
  b.out = b.down = 1; b.vx = b.vy = b.kx = b.ky = 0;
}
// 兩台車擠進同一個路口時，各讓半個車身，貼牆的一側留在原地。
export function separate(b, x, y, grid, share = .5, side = 1) {
  const dx = b.x - x, dy = b.y - y, d2 = dx * dx + dy * dy;
  if (d2 >= 4 * R * R) return;
  const d = Math.sqrt(d2), push = (2*R-d)*share;
  const X = b.x + (d ? dx/d : side)*push, Y = b.y + (d ? dy/d : 0)*push;
  if (block(grid, X, b.y, R) === -1) b.x = X;
  if (block(grid, b.x, Y, R) === -1) b.y = Y;
}
function block(g, x, y, r, pierce = false) {
  const N = Math.sqrt(g.length), W = N * CELL;
  if (x < r || y < r || x > W - r || y > W - r) return -2;
  if (pierce) return -1;
  // 車和砲彈直徑都小於一格，最多跨四格。
  const a = (x-r)/CELL|0, b = (x+r-.001)/CELL|0;
  const top = ((y-r)/CELL|0)*N, bottom = ((y+r-.001)/CELL|0)*N;
  if (g[top+a]) return top+a;
  if (a!==b && g[top+b]) return top+b;
  if (bottom!==top) {
    if (g[bottom+a]) return bottom+a;
    if (a!==b && g[bottom+b]) return bottom+b;
  }
  return -1;
}
export function drive(b, dt, g) {
  // 履帶立刻抓地，車身轉向保留慣性。
  const drag = b.kx || b.ky ? Math.exp(-dt * 7) : 1;
  const speed = SPEED / Math.max(1, Math.sqrt(b.mx * b.mx + b.my * b.my));
  b.vx = b.mx * speed; b.vy = b.my * speed;
  const x = b.x + b.vx * dt + b.kx * (1 - drag) / 7;
  const y = b.y + b.vy * dt + b.ky * (1 - drag) / 7;
  if (b.mx || b.my) {
    const d = Math.atan2(b.my, b.mx) - b.dir;
    b.dir += (d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d) * (1 - Math.exp(-dt * 28));
    if (b.dir > Math.PI) b.dir -= 2 * Math.PI;
    if (b.dir < -Math.PI) b.dir += 2 * Math.PI;
  }
  b.kx *= drag; b.ky *= drag;
  // 主軸被巷口卡住時，用這一步對正缺口，沒有缺口才沿牆滑。
  const horizontal = Math.abs(b.mx) >= Math.abs(b.my);
  if (horizontal) {
    if (block(g,x,b.y,R) === -1) b.x=x;
    else if (b.mx && align(b,g,"y",x,dt)) return;
    if (block(g,b.x,y,R) === -1) b.y=y;
  } else {
    if (block(g,b.x,y,R) === -1) b.y=y;
    else if (b.my && align(b,g,"x",y,dt)) return;
    if (block(g,x,b.y,R) === -1) b.x=x;
  }
}
function align(b,g,axis,next,dt) {
  const center=(Math.floor(b[axis]/CELL)+.5)*CELL;
  const alongX=axis==="x";
  if (block(g,alongX?center:next,alongX?next:center,R)!==-1) return false;
  const value=b[axis]+clamp(center-b[axis],-SPEED*dt,SPEED*dt);
  if (block(g,alongX?value:b.x,alongX?b.y:value,R)!==-1) return false;
  b[axis]=value;
  return true;
}
export function marble(x, y, a, power) {
  return { x, y, vx: Math.cos(a) * BALL, vy: Math.sin(a) * BALL, rad: RAD, pierce: power === 2, hops: 0, d: 0, rem: 0, box: -1 };
}
// 固定小步長，手機、伺服器和瞄準線在牆角也走同一條路。
export function fly(s, dt, g) {
  for (s.rem += dt; s.rem >= 1 / 120 - 1e-9; s.rem -= 1 / 120) {
    const x = s.x + s.vx / 120, y = s.y + s.vy / 120;
    const wall = block(g, x, y, RAD, s.pierce);
    if (wall !== -1) {
      if (wall >= 0 && g[wall] === 2) { s.box = wall; return true; }
      if (s.hops >= 1) return true;
      const X = block(g, x, s.y, RAD, s.pierce) !== -1, Y = block(g, s.x, y, RAD, s.pierce) !== -1;
      if (X || !Y) s.vx *= -1;
      if (Y || !X) s.vy *= -1;
      s.hops++;
    } else { s.x = x; s.y = y; }
    s.d += BALL / 120;
    if (s.d + 1e-8 >= RANGE || s.d >= s.stop) return true;
  }
  return false;
}
// 沿實際飛行步長試到命中圈，第一個反彈點之後不能自動鎖定。
export function direct(grid,x,y,X,Y) {
  const dx=X-x, dy=Y-y, d=Math.hypot(dx,dy);
  if (d>RANGE) return false;
  if (d<R+RAD) return true;
  const step=BALL/120;
  for (let travel=step; travel<d; travel+=step) {
    if (block(grid,x+dx*travel/d,y+dy*travel/d,RAD)!==-1) return false;
    if (d-travel<R+RAD) return true;
  }
  return false;
}
export const spread = (a, n) => a + (n === 0 ? 0 : n === 1 ? -.21 : .21);
// 僅轉播砲口提示，不能拿來指定命中。
export function sight(w, id, a) {
  const b = w.b[id];
  if (!b || b.down || b.aw || w.end || !Number.isFinite(a) || b.sightAt > w.t) return;
  b.sightAt = w.t + .08;
  w.ev.push(["wind", id, a, .22]);
}
export function fire(w, id, a, tag = 0, lag = 0) {
  const b = w.b[id];
  if (!b || w.end || b.down || b.aw || !Number.isFinite(a)) return false;
  b.lt = tag | 0;
  if (b.cd > 0 || !b.am) return false;
  b.safe = 0; b.a = a; w.fired = w.t;
  const count = b.power === 1 ? Math.min(b.am, 3) : 1;
  b.cd = CD; b.lastFire = w.t;
  for (let n = 0; n < count; n++) {
    const s = marble(b.x, b.y, spread(a, n), b.power);
    s.o = id; s.i = w.seq++; s.lag = lag; b.am--; w.shots.push(s);
    w.ev.push(["s", s.i, id, b.x, b.y, spread(a, n), b.power, b.lt, n, b.cd]);
  }
  b.power = 0; return true;
}
function hit(w, b, by, s, why) {
  if (w.end || b.down) return;
  const guard = b.shield, k = w.b[by];
  const event = ["hit", b.id, by, s?.i || 0, guard ? "guard" : why, b.x, b.y, s?.hops || 0];
  if (s) event.push(s.x, s.y);
  w.ev.push(event);
  if (guard) { b.shield = 0; return; }
  if (b.target) { if (w.b[b.target]) w.b[b.target].claim--; b.target = null; }
  b.down = 1; b.dead = w.t + .55; b.wind = null; b.d++; b.vx = b.vy = 0;
  if (k && k !== b) { k.k++; w.sc[k.tm]++; if (s?.hops) k.bank++; }
}
function drop(w) {
  const { W, size } = w;
  w.nextDrop += 2.6;
  if (w.items.length >= 4) return;
  for (let t = 0; t < 20; t++) {
    const p = w.rnd() * (size >> 1) | 0, x = w.col(p), y = w.row(p);
    if (w.grid[p] || w.grid[size - 1 - p] || Math.min(x, y, W - x) < 70 || w.crates.some(c=>c.i===p || c.i===size-1-p) || w.items.some(i => i.p === p || i.p === size - 1 - p)) continue;
    for (const i of [p, size - 1 - p]) w.items.push({ p: i, k: 3, x: w.col(i), y: w.row(i), born: w.t });
    break;
  }
}
function gadgets(w) {
  if (w.t >= w.nextDrop) drop(w);
  for (let i = w.items.length - 1; i >= 0; i--) {
    const c = w.items[i]; if (w.t - c.born < .32) continue;
    let winner, best=45**2, ties=0;
    for (const b of w.all) if (!b.down && !b.shield) {
      const d=(c.x-b.x)**2+(c.y-b.y)**2;
      if (d<best) { best=d; winner=b; ties=1; }
      else if (winner && d===best && (w.tie || w.rnd)()<1/++ties) winner=b;
    }
    if (!winner) continue;
    w.items.splice(i,1); winner.it++; winner.shield=1;
    w.ev.push(["item",winner.id,c.k,c.x,c.y]);
  }
}
function projectiles(w, dt) {
  if (!w.shots.length) return;
  const cache = new Map(), boxes = [];
  for (let t = dt; t > 1e-6 && w.shots.length; t -= 1 / 120) {
    const h = Math.min(t, 1 / 120);
    for (const s of w.shots) {
      s.stopNow = fly(s, h, w.grid);
      if (s.box < 0) continue;
      // 同一步碰箱，按進入箱面的時間破箱，其他彈珠繼續走。
      const dx = w.col(s.box) - s.x, dy = w.row(s.box) - s.y, r = CELL / 2 + RAD;
      s.contact = Math.max(0, s.vx ? (dx - Math.sign(s.vx) * r) / s.vx : 0, s.vy ? (dy - Math.sign(s.vy) * r) / s.vy : 0) - s.rem;
      boxes.push(s);
    }
    if (boxes.length) {
      boxes.sort((a, b) => a.contact - b.contact || (a.o < b.o ? -1 : a.o > b.o ? 1 : 0));
      for (const s of boxes) {
        if (!w.grid[s.box]) { s.box = -1; s.stopNow = fly(s, 0, w.grid); }
        if (s.box >= 0) { w.grid[s.box] = 0; w.crates.push({i:s.box,at:w.t+10}); w.b[s.o].boxes++; w.ev.push(["box", s.box]); }
      }
      w.layout = w.grid.join(""); boxes.length = 0;
    }
    for (let i = w.shots.length - 1; i >= 0; i--) {
      const s = w.shots[i], owner = w.b[s.o];
      let pos = s.lag && cache.get(s.lag);
      if (s.lag && !pos) cache.set(s.lag, pos = {});
      let victim, nearest=Infinity, ties=0;
      if (!s.stopNow) for (const o of w.all) {
        if (o.down || o.safe>0 || o.tm === owner.tm) continue;
        if (!pos && Math.abs(o.x-s.x) >= R+RAD) continue;
        const p = !pos ? o : pos[o.id] ??= past(w, o, s.lag);
        if ((p.x - s.x) ** 2 + (p.y - s.y) ** 2 < (R + RAD) ** 2 &&
            (o.x - s.x) ** 2 + (o.y - s.y) ** 2 < (R + RAD) ** 2) {
          const d=(o.x-s.x)**2+(o.y-s.y)**2;
          if (d<nearest) { victim=o; nearest=d; ties=1; }
          else if (d===nearest && (w.tie || w.rnd)()<1/++ties) victim=o;
        }
      }
      if (victim) { hit(w,victim,s.o,s,"ball"); s.stopNow=true; }
      if (s.stopNow) { w.ev.push(["x", s.i, s.d]); w.shots.splice(i, 1); owner.am++; }
    }
  }
}
export function step(w, dt) {
  w.t += dt;
  if (w.end) { w.end += dt; return; }
  w.left = Math.max(0, w.left - dt);
  if (w.left < 1e-8) { w.left=0; w.shots.length=0; w.end=.001; return; }
  if (w.forfeit!=null) { w.end=.001; w.shots.length=0; return; }
  for (let i=w.shots.length-1; i>=0; i--) {
    const s=w.shots[i];
    if (w.b[s.o]) continue;
    w.shots.splice(i,1);
    w.ev.push(["x",s.i,s.d]);
  }
  restore(w);
  for (const b of w.all) {
    b.am = 3;
    if (b.down) {
      if (!b.out && b.dead && w.t+1e-8>=b.dead) { spawn(w,b,true); if (!b.down) drive(b,dt,w.grid); }
      continue;
    }
    b.safe = b.safe<=dt+1e-8 ? 0 : b.safe-dt; b.nt += dt; b.cd = b.cd <= dt + 1e-8 ? 0 : b.cd - dt;
    const x=b.x, y=b.y;
    drive(b,dt,w.grid);
    // 靠牆時只預判實際走出的距離。
    if (dt>0) { b.vx=(b.x-x)/dt; b.vy=(b.y-y)/dt; }
    if (!b.cd) b.a=b.dir;
  }
  for (let i = 0; i < w.all.length; i++) {
    const b = w.all[i]; if (b.down) continue;
    for (let j = i + 1; j < w.all.length; j++) {
      const o = w.all[j]; if (o.down || Math.abs(o.x-b.x) >= 2*R || Math.abs(o.y-b.y) >= 2*R) continue;
      const x = b.x, y = b.y;
      separate(b, o.x, o.y, w.grid, .5, -1);
      separate(o, x, y, w.grid);
      // 牆吃掉的位移由另一台補足。
      if ((o.x-b.x)**2+(o.y-b.y)**2 < 4*R*R-.001) {
        separate(b,o.x,o.y,w.grid,1,-1);
        separate(o,b.x,b.y,w.grid,1);
      }
    }
  }
  for (const s of w.shots) w.b[s.o].am--;
  trace(w);
  gadgets(w); projectiles(w,dt);
}
export const done = w => w.end >= 2.001 - 1e-9;
export const result = w => Object.assign(w.all.map(({ id, tm, k, d, bank, self, it, push, boxes }) =>
  ({ id, tm, n: k, k, d, bank, self, it, push, boxes })).sort((a, b) => b.n - a.n), {sc:w.sc.slice(),forfeit:w.forfeit});
const r = n => Math.round(n * 100) / 100;
// 舊手機仍讀取第十四欄與 mines，固定回傳已用完與空陣列。
export function snap(w) {
  const e = w.ev; w.ev = [];
  let safe;
  return { e, rd: w.rd, map:w.map, grid:w.layout, sc:w.sc.slice(), end:!!w.end, l:r(w.left), time:r(w.t),
    // 舊版畫面仍會讀取這些欄位。
    limit:60, pause:0, fire:0, win:-1,
    b: w.all.map(b => {
      if (b.safe>0) (safe ||= {})[b.id]=r(b.safe);
      return [b.id, r(b.x), r(b.y), r(b.a), r(b.dir), b.am, b.down, b.safe>0 ? 2 : b.shield, b.k, b.power, b.tm, b.n, r(b.nt), -1, b.out, b.lt];
    }), safe,
    items: w.items.map(c => [c.x, c.y, c.k, r(c.born)]), mines: [],
    shots: w.shots.map(s => [s.i, s.o, r(s.x), r(s.y), r(s.vx), r(s.vy), s.hops, +s.pierce, r(s.d)]) };
}

// 電腦沿通道找人，遇到來彈試著橫移。轉向和開火都留反應時間。
function clear(w, b, x, y, radius) {
  const dx = x - b.x, dy = y - b.y, n = Math.ceil(Math.hypot(dx, dy) / 18);
  for (let j = 1; j <= n; j++) if (block(w.grid, b.x + dx * j / n, b.y + dy * j / n, radius) !== -1) return false;
  return true;
}
function steer(w, b, x, y) {
  const from = w.cell(b.x, b.y), to = w.cell(x, y);
  if (from !== to && !clear(w, b, x, y, R)) {
    flood(w, to, from);
    const p = w.next[from];
    if (p >= 0 && clear(w, b, w.col(p), w.row(p), R)) { x = w.col(p); y = w.row(p); }
    else { x = w.col(from); y = w.row(from); }
  }
  return Math.atan2(y - b.y, x - b.x);
}
export function bot(w, id, dt, skill = w.N===9 ? .4 : .5) {
  const b = w.b[id], rnd = w.rnd;
  if (!b || b.down || b.out || w.end) return;
  if (b.wind && w.t >= b.wind.at) {
    const o=w.b[b.target];
    const visible=o && !o.down && !o.safe && direct(w.grid,b.x,b.y,o.x,o.y);
    const tap=visible && b.wind.tap && Math.abs(o.vx)+Math.abs(o.vy)<20;
    if (!b.wind.tap || visible) fire(w, id, tap ? Math.atan2(o.y-b.y,o.x-b.x) : visible ? b.wind.a : b.dir);
    b.wind = null;
  }
  if ((b.th -= dt) > 0 || b.wind?.tap) return;
  b.th = .14 + rnd() * .15 + (w.N===9 ? Math.max(0,.65-skill)*.52 : 0);
  let foe, d = Infinity, best = Infinity;
  if (b.target) { if (w.b[b.target]) w.b[b.target].claim--; b.target = null; }
  for (const o of w.all) if (!o.down && b.tm !== o.tm) {
    const dist = Math.sqrt((o.x-b.x)**2 + (o.y-b.y)**2);
    const guarding=w.t-o.lastFire<1.5 && Math.abs(o.vx)+Math.abs(o.vy)<20;
    const cost = dist + o.claim * 100 + (o.safe>0 ? 120 : 0) + (guarding && dist>210 ? 340 : 0);
    if (cost < best) { best = cost; d = dist; foe = o; }
  }
  if (!foe) { setInput(w,id,0,0); return; }
  b.target = foe.id; foe.claim++;
  const see = !foe.safe && direct(w.grid,b.x,b.y,foe.x,foe.y);
  let a = Math.atan2(foe.y - b.y, foe.x - b.x);
  const still=Math.abs(foe.vx)+Math.abs(foe.vy)<20;
  // 持續守在原地才當成守巷，擦牆減速不算。
  const guard=still && w.t-foe.lastFire<1.5 && b.stationary===foe.id;
  b.stationary=still ? foe.id : null;
  if (guard && see) b.th=.17;
  const quiet = w.t - (w.fired || 0) > 3.55;
  if (!b.wind && !b.cd && b.am && (!b.safe || d<180 || see && guard) && (quiet || guard && see || b.think <= w.t && (see || rnd() < .28 || w.t > b.think + .65))) {
    const lead = (d / BALL + .18) * (.3 + rnd() * .78), aim = Math.atan2(foe.y + foe.vy * lead - b.y, foe.x + foe.vx * lead - b.x);
    const q = see ? aim + (rnd() - .5) * (still ? .1 : .64 - skill * .52) : b.dir;
    const front = block(w.grid, b.x + Math.cos(q) * 48, b.y + Math.sin(q) * 48, RAD);
    if (quiet || (!guard || see) && front === -1 || w.grid[front] === 2 || b.power === 2) {
      b.wind = { a: q, at: w.t + .18, tap:guard };
      w.ev.push(["wind", id, q, .18]);
      b.think = w.t + (still ? .55 : w.N>=13 ? 1.15 : .75) + rnd() * .5;
    }
  }
  let item, near = guard ? 220 : Math.min(170, d*.55);
  for (const c of w.items) {
    const l = Math.sqrt((c.x-b.x)**2 + (c.y-b.y)**2);
    if (l < near && !(c.k === 3 && b.shield)) { item = c; near = l; }
  }
  if (guard && item && (!see || clear(w,b,item.x,item.y,R))) {
    a=steer(w,b,item.x,item.y);
  } else if (guard && !see) {
    // 先找能隔兩格開砲的巷口，避免反覆衝到對手砲口前。
    let x=foe.x, y=foe.y, best=Infinity;
    for (const dir of w.dirs) {
      const cell=w.cell(foe.x,foe.y)+dir*2;
      if (cell<0 || cell>=w.size || w.grid[cell]) continue;
      const X=w.col(cell), Y=w.row(cell), dist=(X-b.x)**2+(Y-b.y)**2;
      if (dist<best && Math.abs(X-foe.x)+Math.abs(Y-foe.y)<3*CELL && clear(w,foe,X,Y,RAD)) {
        x=X; y=Y; best=dist;
      }
    }
    a=steer(w,b,x,y);
  } else if (see && still && d<400) {
    // 對手守著直巷時，先側移到掩體再接近。
    const offset=b.sign*(guard ? (d<200 ? 2.25 : 1.45) : d<165 ? 1.94 : 1.05);
    if (clear(w,b,b.x+Math.cos(a+offset)*45,b.y+Math.sin(a+offset)*45,R)) a+=offset;
    else a-=offset;
  } else if (item) a = steer(w, b, item.x, item.y);
  else if (see && d < 110 && (!b.am || b.cd > .5)) a += Math.PI;
  else if (!see || d > 135) a = steer(w, b, foe.x, foe.y);
  else { if (rnd() < .18) b.sign *= -1; a += b.sign * (d < 90 ? 2.1 : 1.27); }
  if (guard && see && !b.safe || !guard && rnd() < .15 + skill * .68) for (const s of w.shots) {
    if (!w.b[s.o] || w.b[s.o].tm === b.tm) continue;
    const dx = b.x - s.x, dy = b.y - s.y, f = (dx * s.vx + dy * s.vy) / BALL, l = (dy * s.vx - dx * s.vy) / BALL;
    if (f < 0 || f > (guard ? 210 : 150) || Math.abs(l) > 65) continue;
    const side = (l < 0 ? -1 : 1) * Math.PI / 2;
    a = Math.atan2(s.vy, s.vx) + side;
    if (guard && !clear(w,b,b.x+Math.cos(a)*42,b.y+Math.sin(a)*42,R)) {
      if (clear(w,b,b.x-Math.cos(a)*42,b.y-Math.sin(a)*42,R)) a-=2*side;
      else a=Math.atan2(dy,dx);
    }
    break;
  }
  setInput(w, id, Math.cos(a), Math.sin(a));
}
