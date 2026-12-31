// 瓶蓋槍戰。現位和回溯位置都碰到才命中。
import { walk, use, inWall, ray, setInput, trace, past, R, W, H } from "./arena.js";
export const HP = 100, LIMIT = 40, CD = .2, GMAP = 3;
// 走到地上的槍就換上，打完自動換回瓶蓋槍
export const GUNS = [
  { k: "cap", n: "瓶蓋槍", cd: .17, am: 14, dmg: 10, spd: 820, range: 360, rad: 9, push: 20 },
  { k: "soda", n: "汽水散彈", cd: .68, am: 9, dmg: 10, pellets: 7, fan: .075, spd: 780, range: 270, rad: 6, push: 60 },
  { k: "stick", n: "竹籤狙擊", cd: 1.6, am: 6, dmg: 34, spd: 1500, range: 410, rad: 2.6, push: 170 },
  { k: "rocket", n: "沖天炮", cd: 1.25, am: 5, dmg: 44, spd: 520, range: 340, rad: 7, blast: 115, push: 420 },
  { k: "foam", n: "泡沫噴槍", cd: .12, am: 55, dmg: 11.5, spd: 680, range: 320, rad: 20, push: 14 },
];
const SP = { 2: [[[170, 750], [130, 250], [130, 1250]], [[1330, 750], [1370, 250], [1370, 1250]]], 3: [[[750, 250], [655, 215], [845, 215]], [[150, 1290], [110, 1150], [270, 1390]], [[1350, 1290], [1390, 1150], [1230, 1390]]] };
const FREE = [[140, 140], [1360, 1360], [1360, 140], [140, 1360], [750, 120], [750, 1380], [110, 750], [1390, 750]];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, r0 = Math.round, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, ok = b => !(b.down > 0);
export const goalOf = (md, n, size) => size === 2 ? 3 : n ? Math.max(4,Math.ceil(size*.8)) : 6;
export function newGun(list, { n = list.length % 2 ? 0 : 2, map = 0, rnd = Math.random } = {}) {
  use(GMAP + map); const w = { t: 0, md: 0, n, map: GMAP + map, left: LIMIT, seq: 1, b: {}, shots: [], ev: [], items: [], itT: 1.5, itV: 1, sc: Array(n || list.length).fill(0), end: 0, rnd };
  w.duel = list.length === 2;
  w.minTime = list.length>=10 ? 25 : 0;
  w.pairs = n===2 && list.length===4;
  w.goal = goalOf(0, n, list.length);
  list.forEach((p, i) => { const b = w.b[p.id] = { direct: true, id: p.id, f: p.f, tm: n ? (p.tm ?? i % n) : i, x: 0, y: 0, hp: HP, g: 0, am: GUNS[0].am, cd: 0, ft: 0, down: 0, safe: 0, k: 0, d: 0, as: 0, dmg: 0, bst: 0, st: 0, sn: 0, by: {}, mx: 0, my: 0, vx: 0, vy: 0, kx: 0, ky: 0, dash: 0, da: 0, spin: 0, fast: 0, n: 0, nt: 0, a: 0, hs: [], th: rnd() * .3, sd: rnd() * 9 }; spot(w, b, i); });
  return w;
}
// 三隊的出生點分布偏下。
export const mid = n => n === 3 ? [750, 943] : [W / 2, H / 2];
function spot(w, b, i = 0) {
  if (w.t>0) {
    const live=Object.values(w.b).filter(o=>o!==b && ok(o));
    const foes=live.filter(o=>o.tm!==b.tm);
    const edge=(w.duel ? BORDER : 0)+R, start=w.rnd()*Math.PI*2;
    let best=0;
    for (const o of foes) for (let j=0;j<12;j++) {
      const a=start+j*Math.PI/6, x=o.x+Math.cos(a)*325, y=o.y+Math.sin(a)*325;
      if (Math.min(x,y,W-x,H-y)<edge || inWall(x,y,R)) continue;
      const gap=Math.min(...live.map(p=>Math.hypot(x-p.x,y-p.y)));
      if (gap<=Math.max(best,R*2)) continue;
      best=gap; b.x=x; b.y=y;
      if (gap>230 && clear(x,y,o.x,o.y)) return;
    }
    if (best) return;
  }
  if (w.duel) {
    const foe = Object.values(w.b).find(o => o !== b);
    b.x = (foe ? foe.x < 750 : b.tm) ? 900 : 600;
    b.y = 750 + (w.rnd() - .5) * 72;
    return;
  }
  const x = b.tm ? 1100 : 400;
  const L = w.pairs ? [[x,440],[x,1060]] : w.n ? SP[w.n][b.tm] : FREE, F = Object.values(w.b).filter(o => o !== b && o.tm !== b.tm && ok(o) && o.x);
  let best = L[i % L.length], m = -1; if (w.t > 0 || !w.n || w.pairs) for (const c of L) { const d = Math.min(1200, ...F.map(o => Math.hypot(o.x - c[0], o.y - c[1]))) + w.rnd() * 160; if (d > m) { m = d; best = c; } }
  const near = Object.values(w.b).filter(o => o !== b && ok(o) && o.x); // 不跟別人站在同一個位置
  for (let k = 0; k < 30; k++) { const q = 110 + k * 9; b.x = clamp(best[0] + (w.rnd() - .5) * q, R, W - R); b.y = clamp(best[1] + (w.rnd() - .5) * q, R, H - R); if (!inWall(b.x, b.y, R) && (k > 26 || near.every(o => Math.hypot(o.x - b.x, o.y - b.y) > R * 2))) return; } [b.x, b.y] = best;
}
// 一次射出去的子彈。手機和伺服器用同一個算法，所以手機可以先畫
export function volley(g, x, y, a) {
  const G = GUNS[g], c = G.pellets || 1; return Array.from({ length: c }, (_, i) => { const q = a + (i - (c - 1) / 2) * (G.fan || 0), v = G.spd * (c > 1 ? 1 - Math.abs(i - (c - 1) / 2) * .03 : 1); return { k: G.k, g, x: x + Math.cos(q) * 34, y: y + Math.sin(q) * 34, vx: Math.cos(q) * v, vy: Math.sin(q) * v, d: 0, range: G.range, rad: G.rad, dmg: G.dmg, push: G.push, blast: G.blast || 0 }; });
}
export const fly = (s, dt) => { s.x += s.vx * dt; s.y += s.vy * dt; s.d += Math.hypot(s.vx, s.vy) * dt; return s.d > s.range || inWall(s.x, s.y) || s.x < 0 || s.y < 0 || s.x > W || s.y > H; };
// 自動瞄準：最近、看得到的先打
// 按畫面延遲微調移動目標的提前量。
export const phoneLead = ms => .08 + clamp(ms,0,100)*.0042;
// 畫面上下壓扁，太短會變成人就在旁邊卻瞄不到；拉到滿射程則站著按住就能贏。
export const STAND=245;
// keep 是按住期間鎖住的人，還打得到就不換。
export function autoAim(b, foes, G, lead = .08, reach = G.range, keep = null) {
  // 站著不動只追近身對手，推桿走位或手瞄可打滿射程。
  const mover=b.b || b;
  if (mover.mx===0 && mover.my===0) reach=Math.min(reach,STAND);
  let best = null, nearest = Infinity;
  for (const o of foes) {
    if (!ok(o) || o.safe > 0 || o.out || b.tm != null && b.tm === o.tm) continue;
    const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy);
    const held = keep !== null && o.id === keep;
    if (d > (held ? G.range : Math.min(G.range,reach)) || !held && d >= nearest) continue;
    const a = Math.atan2(dy, dx);
    if (ray(b.x, b.y, a, d) < d) continue;
    nearest = held ? -1 : d;
    const t = Math.max(0, d - 34) / G.spd * lead;
    const x = dx + (o.vx || 0) * t, y = dy + (o.vy || 0) * t;
    const angle = Math.atan2(y, x), dist = Math.hypot(x, y);
    best = ray(b.x, b.y, angle, G.range) >= dist ? [angle, dist, true, o] : [a, d, true, o];
  }
  return best;
}
// 開槍。網路晃的時候兩發可能一起到，所以允許先預支一點點時間
export function fire(w, id, ang, tag, lag = 0) {
  use(w.map); const b = w.b[id]; if (b && tag) b.lt = tag | 0; if (!b || !ok(b) || b.safe>0 || w.end || !Number.isFinite(ang) || b.am < 1 || b.ft > w.t + .35) return false;
  const G = GUNS[b.g]; b.ft = Math.max(b.ft, w.t) + G.cd; b.cd = CD; b.a = ang; if (b.g) b.am--;
  const L = volley(b.g, b.x, b.y, ang), i0 = w.seq; for (const s of L) { s.i = w.seq++; s.o = id; s.tm = b.tm; s.lag = lag; w.shots.push(s); } w.ev.push(["s", i0, id, b.g, r0(L[0].x - Math.cos(Math.atan2(L[0].vy, L[0].vx)) * 34), r0(L[0].y - Math.sin(Math.atan2(L[0].vy, L[0].vx)) * 34), Math.round(ang * 1e3) / 1e3, tag | 0]);
  // 同幀的兩輪決勝彈隨機排先後，不讓固定座次先得分。
  if (w.duel) {
    if (w.volleyAt===w.t && w.volleyOwner!==id && w.rnd()<.5) {
      w.shots.splice(w.volleyStart,L.length+w.volleyCount,...L,...w.shots.slice(w.volleyStart,-L.length));
    }
    w.volleyAt=w.t; w.volleyOwner=id; w.volleyCount=L.length; w.volleyStart=w.shots.length-L.length;
  }
  if (b.am < 1) reload(w,b);
  return true;
}
function reload(w,b) {
  b.g = 0; b.am = GUNS[0].am; b.ft = w.t + GUNS[0].cd; w.ev.push(["out", b.id]);
}
// 各手機至少保留這個半徑，爆風、退射和反向跑動也驗現位。
export const VISIBLE=425;
// 上牆邊要留出自己名字的高度，名字才不會被擠到臉上。
export const ME_UP=66;
export function gunCamera(p,width,height) {
  const z=(width-72)/(2*(VISIBLE+48)), sy=Math.min(z*.83,(height-116)/(2*VISIBLE+90));
  const u=Math.min(750,width/(2*z)-42), v=Math.min(750,(height-116)/(2*sy));
  const cy=Math.min(clamp(p.y,v,H-v),p.y+(height/2+28-79-ME_UP*z)/sy);
  return {cx:clamp(p.x,u,W-u),cy,z,sy};
}
// 射擊鍵在右下角。對手站到鍵底下，鏡頭往右讓，左邊的人不能被擠出去或擠到搖桿下。
export function padShift(foes,width,height) {
  let need=0, room=90;
  for (const {x,y} of foes) {
    if (x<0 || x>width || y<0 || y>height) continue;
    const under=clamp((y-height+130)/14,0,1);
    if (x>width-140) need=Math.max(need,under*(x-width+140));
    else room=Math.min(room,Math.max(0,x-(y>height-130 && x>140 ? 140 : 36)));
  }
  return Math.min(need,room);
}
function hit(w, o, dmg, by, ang, push, si, g) {
  if (w.end || o.safe > 0 || !ok(o)) return; const k = w.b[by];
  if (!k || k.safe>0 || Math.hypot(k.x-o.x,k.y-o.y)>VISIBLE) return;
  const real = Math.min(dmg, o.hp); o.hp -= real; if (k && k !== o) { k.dmg += real; o.by[by] = w.t; } w.ev.push(["hit", o.id, r0(real), r2(ang), by, si]); o.kx = Math.cos(ang) * push; o.ky = Math.sin(ang) * push;
  if (o.hp <= 0) kill(w, o, k && k !== o ? k : null, g);
}
function kill(w, o, k, g) {
  o.hp = 0; o.down = .58; o.st = 0; o.kx = o.ky = o.vx = o.vy = 0;
  const credit=!w.cover?.has(k?.id);
  if (credit) { o.d++; }
  if (k && credit) { k.k++; k.st++; k.bst = Math.max(k.bst, k.st); if (g === 2) k.sn++; for (const i in o.by) if (i !== k.id && w.t - o.by[i] < 5 && w.b[i]) w.b[i].as++; w.sc[k.tm]++; }
  o.by = {}; w.ev.push(["ko", o.id, k?.id || "", k?.st || 0, g]);
  if (!credit) return;
  if (k) (w.lastKO ||= [])[k.tm]=[k.id,o.id];
  if (w.duel && k?.k >= w.goal || !w.duel && w.n && k && w.t>=w.minTime && w.sc[k.tm] >= w.goal && w.sc.every((v,i)=>i===k.tm || v<w.sc[k.tm])) { w.left = 0; w.end = .001; w.finalKO=w.lastKO[k.tm]; w.ev.push(["win", k.id]); }
}
// 供直接使用模擬器的呼叫端暫停角色，保留回來時的血量與倒地時間。
export function away(w, id, gone) {
  const b = w.b[id];
  if (!b || !!b.out === !!gone) return;
  b.out = !!gone;
  if (gone) { b.savedDown = b.down; b.down = 1e6; }
  else b.down = b.savedDown;
}
function closest(w, choices, point, limit, eligible) {
  let best = null, ties = 0;
  for (const b of choices) {
    if (!eligible(b)) continue;
    const d = (b.x - point.x) ** 2 + (b.y - point.y) ** 2;
    if (d > limit) continue;
    if (d < limit) ties = 0;
    if (++ties === 1 || (w.tie || w.rnd)() < 1 / ties) best = b;
    limit = d;
  }
  return best;
}
function touches(w, o, s) {
  const r = R + s.rad, dx = o.x - s.x, dy = o.y - s.y;
  if (s.k !== "stick") {
    if (dx * dx + dy * dy >= r * r) return false;
    const p = past(w, o, s.lag);
    return p === o || (p.x - s.x) ** 2 + (p.y - s.y) ** 2 < r * r;
  }
  // 竹籤兩端也能碰到人，兩個時間點都沿籤身量。
  if (dx * dx + dy * dy >= (r + 19) ** 2) return false;
  const v = Math.hypot(s.vx, s.vy), x = s.vx / v, y = s.vy / v;
  const near = (a, b, r1 = r) => {
    const t = clamp(a * x + b * y, -19, 19);
    return (a - t * x) ** 2 + (b - t * y) ** 2 < r1 * r1;
  };
  const p = past(w, o, s.lag);
  return near(dx, dy) && (p === o || near(p.x - s.x, p.y - s.y));
}
export const BORDER = 270;
export function duelWalk(b, dt) {
  const lo = BORDER + R, hi = W - lo;
  const x=b.x, y=b.y;
  // 舊局在界外的角色可走回來，不瞬移。
  const inside = x >= lo && y >= lo && x <= hi && y <= hi;
  walk(b, dt);
  if (inside) {
    b.x = clamp(b.x, lo, hi);
    b.y = clamp(b.y, lo, hi);
    if ((b.x===lo || b.x===hi || b.y===lo || b.y===hi) && inWall(b.x,b.y,R)) {
      b.x=x; b.y=y;
    }
  }
}
// 撞在一起各退半步，靠牆時由另一人讓路。
function separate(B, edge) {
  const gap=R*2;
  function shift(b,dx,dy) {
    const x=b.x+dx,y=b.y+dy;
    if (Math.min(x,y,W-x,H-y)<edge || inWall(x,y,R)) return false;
    b.x=x; b.y=y; return true;
  }
  for (let i=0;i<B.length;i++) {
    const a=B[i]; if(!ok(a)) continue;
    for (let j=i+1;j<B.length;j++) {
      const b=B[j], x=b.x-a.x, y=b.y-a.y, d2=x*x+y*y;
      if (d2>=gap*gap || !ok(b)) continue;
      const d=Math.sqrt(d2), k=(gap-d)/2;
      const dx=d ? x*k/d : k, dy=d ? y*k/d : 0;
      const moved=shift(a,-dx,-dy);
      if(!shift(b,dx,dy) && moved) shift(a,-dx,-dy);
      else if(!moved) shift(b,dx,dy);
    }
  }
}
export function step(w, dt) {
  use(w.map); w.t += dt; if (w.end) { w.end += dt; return; }
  w.left = Math.max(0, w.left - dt); if (!w.left) { w.end = .001; w.ev.push(["time"]); return; }
  const B = Object.values(w.b).filter(b => !b.out);
  if (w.n && w.minTime && w.t>=w.minTime && w.t-dt<w.minTime) {
    const leader=w.sc.indexOf(Math.max(...w.sc));
    if (w.sc[leader]>=w.goal && w.sc.lastIndexOf(w.sc[leader])===leader) {
      w.left=0; w.end=.001; w.finalKO=w.lastKO?.[leader];
      w.ev.push(["win",w.finalKO?.[0] || Object.values(w.b).find(b=>b.tm===leader).id]); return;
    }
  }
  for (const b of B) {
    if (!ok(b)) {
      b.down -= dt;
      if (b.down <= 1e-6) {
        Object.assign(b, { hp: HP, g: 0, am: GUNS[0].am, down: 0, safe: 1.1, vx: 0, vy: 0, kx: 0, ky: 0, cd: 0, ft: w.t, hs: [] });
        spot(w, b); (w.duel ? duelWalk : walk)(b,dt); w.ev.push(["up", b.id]);
      }
      continue;
    }
    if (b.am < 1) reload(w,b);
    (w.duel ? duelWalk : walk)(b, dt); b.nt += dt; if (Math.hypot(b.mx, b.my) > .15 && b.cd <= 0) b.a = Math.atan2(b.my, b.mx); b.safe -= dt;
  }
  if (w.items.length) w.items = w.items.filter(c => {
    const b = closest(w, B, c, R ** 2, ok);
    if (!b) return true;
    b.g = c.k; b.am = GUNS[c.k].am; b.ft = w.t;
    w.itV++; w.itT = Math.max(w.itT, 3); w.ev.push(["item", b.id, c.k, r0(c.x), r0(c.y)]); return false;
  });
  trace(w);
  w.shots = w.shots.filter(s => {
    const own = w.b[s.o]; if (!own || own.out || w.end) return false;
    const foe = o => o.tm !== own.tm && ok(o) && !(o.safe > 0) && touches(w, o, s);
    for (let i = 0, n = Math.max(3, Math.ceil(dt / .0115)); i < n; i++) { // 伺服器卡一下，快的子彈也不能跳過人
      const stop = fly(s, dt / n), who = stop ? null : closest(w, B, s, Infinity, foe);
      if (who && !s.blast) hit(w, who, s.dmg * (s.g === 1 && s.d > 210 ? .7 : 1), s.o, Math.atan2(s.vy, s.vx), s.push, s.i, s.g);
      if (who || stop) {
        const end = ["x", s.i, r0(s.x), r0(s.y)];
        if (who && !s.blast) end.push(s.rad);
        w.ev.push(end);
        if (s.blast) boom(w, s, s.x, s.y, s.blast);
        return false;
      }
    } return true;
  });
  if (!w.end) separate(B,R+(w.duel ? BORDER : 0));
  w.itT -= dt; if (w.itT <= 0 && !w.end) { w.itT = 4.5; const N = 2 + Math.ceil(B.length / 4); if (w.items.length < N) for (let i = 0; i < 14; i++) { const x = 300 + w.rnd() * 900, y = mid(w.n)[1] - 440 + w.rnd() * 880; if (w.duel && Math.min(x,y,W-x,H-y)<BORDER+46 || inWall(x, y, 46) || w.items.some(c => Math.hypot(c.x - x, c.y - y) < 300)) continue; w.items.push({ i: w.seq++, k: 1 + Math.floor(w.rnd() * 4), x, y }); w.itV++; break; } }
}
function boom(w, s, x, y, rad) { w.ev.push(["boom", r0(x), r0(y), s.i, rad]); const own = w.b[s.o]; for (const o of Object.values(w.b)) { if (o.tm === own?.tm || !ok(o)) continue; const p = past(w, o, s.lag), d = Math.hypot(p.x - x, p.y - y); if (d < rad && Math.hypot(o.x - x, o.y - y) < rad) hit(w, o, s.dmg * (d < rad * .55 ? 1 : .7), s.o, Math.atan2(p.y - y, p.x - x), s.push, s.i, s.g); } }
// 舊版快照的第 13、17 格保留為零。
export function snap(w) {
  const ev = w.ev; w.ev = []; const players=Object.values(w.b); const o = { kills: players.map(b=>b.k), duel:w.duel, l: r2(w.left), sc: w.sc.map(r1), b: players.map(b => [b.id, r1(b.x), r1(b.y), r2(b.a), Math.max(0, r0(b.hp)), b.am, ok(b) ? 0 : r2(b.down), b.safe > 0 ? Math.max(.01,r2(b.safe)) : 0, b.k, b.f, b.tm, b.n, Math.round(b.nt * 1e3) / 1e3, 0, b.g, b.lt || 0, 0, 0, 0, 1]), e: ev };
  if (w.finalKO) o.finalKO=w.finalKO;
  w.sq = (w.sq || 0) + 1; if (w.itV !== w.itS || w.sq % 30 === 0) { w.itS = w.itV; o.i = w.items.map(c => [c.i, c.k, r0(c.x), r0(c.y)]); } return o;
}
export const done = w => w.end >= 2;
export function result(w) {
  const sc = w.sc.slice();
  return { sc, kt: sc.map((_,i) => Object.values(w.b).reduce((n,b) => n + (b.tm === i ? b.k : 0), 0)), md: 0, n: w.n, tab: Object.values(w.b).map(b => ({ id: b.id, tm: b.tm, f: b.f, k: b.k, d: b.d, as: b.as, dmg: r0(b.dmg), bst: b.bst, sn: b.sn, ...(w.finalKO?.[0]===b.id ? {lastVictim:w.finalKO[1]} : {}) })).sort((a, b) => b.k - a.k) };
}
// 電腦先算繞過桌子的路，再靠近對手。
const N = 30, S = W / N, field = {}; let fieldN = 0;
const lanes = {}, queue = new Int16Array(N*N), directions = [1,-1,N,-N];
function flow(map, tx, ty) {
  const c = clamp(Math.floor(tx / S), 0, N - 1), r = clamp(Math.floor(ty / S), 0, N - 1), k = map + ":" + c + ":" + r; if (field[k]) return field[k]; if (++fieldN > 400) { for (const q in field) delete field[q]; fieldN = 1; }
  // 同張地圖只查一次可走的格子，佇列只在同步尋路時用。
  let open = lanes[map];
  if (!open) {
    open = lanes[map] = new Uint8Array(N*N);
    for (let i=0; i<open.length; i++) open[i] = !inWall((i%N+.5)*S, (Math.floor(i/N)+.5)*S, 20);
  }
  const D = new Int16Array(N*N).fill(-1);
  queue[0] = r*N+c;
  D[queue[0]] = 0;
  for (let i=0, end=1; i<end; i++) {
    const p = queue[i], x = p%N;
    for (const step of directions) {
      if (step===1 && x===N-1 || step===-1 && !x) continue;
      const q = p+step;
      if (!open[q] || D[q]>=0) continue;
      D[q] = D[p]+1;
      queue[end++] = q;
    }
  }
  return field[k] = D;
}
export function toward(w, b, tx, ty) {
  if (Math.hypot(tx - b.x, ty - b.y) < 90 || clear(b.x, b.y, tx, ty)) return Math.atan2(ty - b.y, tx - b.x);
  const D = flow(w.map, tx, ty), cx = Math.floor(b.x / S), cy = Math.floor(b.y / S); let best = null, m = 1e9; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const X = cx + x, Y = cy + y, v = X < 0 || Y < 0 || X >= N || Y >= N ? -1 : D[Y * N + X]; if (v < 0) continue; const px = (X + .5) * S, py = (Y + .5) * S, s = v + Math.hypot(px - b.x, py - b.y) / S * .6; if (s < m && clear(b.x, b.y, px, py)) { m = s; best = [px, py]; } }
  return best ? Math.atan2(best[1] - b.y, best[0] - b.x) : Math.atan2(ty - b.y, tx - b.x);
}
function clear(x1, y1, x2, y2) { const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 28); for (let i = 1; i <= n; i++) if (inWall(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n, 26)) return false; return true; }
export function bot(w, id, dt, skill = .5) {
  use(w.map);
  const b = w.b[id];
  if (w.end || !b || !ok(b) || (b.th -= dt) > 0) return;
  b.th = .11 + w.rnd() * .05;
  const G = GUNS[b.g], foes = Object.values(w.b).filter(o => o.tm !== b.tm && ok(o));
  const target = autoAim(b, foes, G, w.duel ? .6 : .44, G.range);
  const near = target?.[3] || closest(w, foes, b, Infinity, ok);
  let a;
  if (target) {
    const side = Math.sin(w.t * 3.1 + b.sd) > 0 ? 1 : -1;
    const d = Math.hypot(near.x - b.x, near.y - b.y);
    // 守點就繞側面，追上來就邊退邊繞。
    const hold=Math.abs(near.vx)+Math.abs(near.vy)<15;
    const range=hold ? G.range*.88 : G.range*.84;
    a = Math.atan2(near.y - b.y, near.x - b.x) +
      (hold ? (b.sd<4.5 ? 1 : -1) * (d<range-28 ? 2.1 : d>range+18 ? 1.29 : 1.57) :
        side * (d > range+50 ? .62 : d < range-50 ? 2.32 : 1.7));
    const chance=hold ? .8 : w.duel ? .73 : .51-Math.min(.16,Math.max(0,foes.length-3)*.028);
    if (b.ft <= w.t + (w.duel ? .065 : .024) && w.rnd() < chance + skill * .4) fire(w, id, target[0], 0);
  } else {
    // 追人路上有槍才順手撿。
    const item=!b.g && closest(w,w.items,b,220**2,o=>clear(b.x,b.y,o.x,o.y));
    a = toward(w, b, item?.x ?? near?.x ?? W / 2, item?.y ?? near?.y ?? H / 2);
  }
  for (const o of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9, 2.7]) { const x = b.x + Math.cos(a + o) * 70, y = b.y + Math.sin(a + o) * 70; if ((!w.duel || Math.min(x,y,W-x,H-y)>BORDER+R) && !inWall(x, y, R * .8) && x > R && y > R && x < W - R && y < H - R) { a += o; break; } }
  setInput(w, id, Math.cos(a), Math.sin(a));
}
