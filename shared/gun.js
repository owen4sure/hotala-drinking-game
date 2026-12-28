// 瓶蓋槍戰：兩隊、三隊或各打各的。三種玩法共用同一套走位、子彈和判定。
// 走位用大亂鬥的 walk，所以手機端的預測也共用；子彈要碰到回溯位置，對方現在也還在附近才扣血
import { walk, use, inWall, sees, setInput, trace, past, GMAPS, R, W, H } from "./arena.js";
export const HP = 100, DOWN = 3.2, CD = .2, NADE_CD = 7, NADE = { T: .75, rad: 112, dmg: 48, range: 470 }, GMAP = 3;
// 走到地上的槍就換上，打完自動換回瓶蓋槍
export const GUNS = [
  { k: "cap", n: "瓶蓋槍", cd: .17, am: 14, rl: 1.05, dmg: 10, spd: 820, range: 620, rad: 9, push: 20 },
  { k: "soda", n: "汽水散彈", cd: .68, am: 9, dmg: 10, pellets: 7, fan: .075, spd: 780, range: 350, rad: 6, push: 60 },
  { k: "stick", n: "竹籤狙擊", cd: 1.6, am: 6, dmg: 34, spd: 1500, range: 1050, rad: 2.6, push: 170 },
  { k: "rocket", n: "沖天炮", cd: 1.25, am: 5, dmg: 44, spd: 520, range: 760, rad: 15, blast: 115, push: 420 },
  { k: "foam", n: "泡沫噴槍", cd: .12, am: 55, dmg: 11.5, spd: 680, range: 430, rad: 20, push: 14 },
];
export const MODES = [
  { k: "kill", n: "廝殺", d: "放倒一個得一分，先到目標的贏。", s: "最後二十秒，一個算兩分", t: 100 },
  { k: "zone", n: "佔桌", d: "站進發光的圈裡就一直加分，圈會換位置。", s: "圈裡有別隊的人就不加分", t: 120 },
  { k: "bomb", n: "放鞭炮", d: "撿起中間那串大鞭炮，拿去別人的主桌點。", s: "點著得一分，炸掉再得兩分", t: 150 },
];
export const ZONE_R = 135, BASE_R = 105, PLANT = 1.3, DEFUSE = 3, FUSE = 8, BLAST = 240, RUSH = 20;
const BASE = { 2: [[170, 750], [1330, 750]], 3: [[750, 250], [150, 1290], [1350, 1290]] };
export const bases = n => BASE[n] || [];
const SP = { 2: [[[170, 750], [130, 250], [130, 1250]], [[1330, 750], [1370, 250], [1370, 1250]]], 3: [[[750, 250], [655, 215], [845, 215]], [[150, 1290], [110, 1150], [270, 1390]], [[1350, 1290], [1390, 1150], [1230, 1390]]] };
const FREE = [[140, 140], [1360, 1360], [1360, 140], [140, 1360], [750, 120], [750, 1380], [110, 750], [1390, 750]];
const ZONES = [[750, 750], [750, 330], [750, 1170]], ZONES3 = [[750, 1170], [950, 830], [550, 830]];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, r0 = Math.round, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, ok = b => !(b.down > 0);

export const goalOf = (md, n, size) => { const big = n ? size / n : 1; return md === 0 || !n ? n ? Math.round(6 + big * 3.4) : 8 : md === 1 ? n === 3 ? 28 : 35 : n === 3 ? size > 8 ? 3 : 4 : 6; };
// n 是隊數，0 就是各打各的。每一隊的人數差不多，目標分數跟著人數走
export function newGun(list, { md = 0, n = 2, map = 0, rnd = Math.random } = {}) {
  if (!n && md) md = 0; use(GMAP + map); const w = { t: 0, md, n, map: GMAP + map, left: MODES[md].t, seq: 1, b: {}, shots: [], ev: [], items: [], itT: 1.5, itV: 1, big: n ? list.length / n : 1, sc: Array(n || list.length).fill(0), end: 0, rnd, col: 0 };
  w.goal = goalOf(md, n, list.length);
  list.forEach((p, i) => { const b = w.b[p.id] = { id: p.id, f: p.f, tm: n ? p.tm : i, x: 0, y: 0, hp: HP, g: 0, am: GUNS[0].am, rl: 0, cd: 0, ft: 0, hurt: 9, down: 0, safe: 2, nd: 2, k: 0, d: 0, as: 0, dmg: 0, zt: 0, pl: 0, df: 0, bst: 0, st: 0, sn: 0, by: {}, mx: 0, my: 0, vx: 0, vy: 0, kx: 0, ky: 0, dash: 0, da: 0, spin: 0, fast: 0, n: 0, nt: 0, a: 0, hs: [], th: rnd() * .3, sd: rnd() * 9 }; spot(w, b, i); });
  if (md === 1) w.z = { i: n === 3 ? Math.floor(rnd() * 3) : 0, own: -1, mix: 0, left: 24 }; if (md === 2) w.m = fresh(w, 1.5); return w;
}
// 三個主桌圍成正三角形，中心偏下面一點
export const mid = n => n === 3 ? [750, 943] : [W / 2, H / 2];
// 從一個點走到每一格要多遠，格子 50
const paces = (x, y) => {
  const n = W / 50, d = new Float64Array(n * n).fill(1e9), at = (i, j) => j * n + i, open = Array.from({ length: n * n }, (_, k) => !inWall((k % n + .5) * 50, (Math.floor(k / n) + .5) * 50, R)), Q = [[Math.min(n - 1, x / 50 | 0), Math.min(n - 1, y / 50 | 0)]];
  d[at(...Q[0])] = 0; for (let q = 0; q < Q.length; q++) { const [i, j] = Q[q], v = d[at(i, j)]; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= n || J >= n || !open[at(I, J)] || a && b && !(open[at(I, j)] && open[at(i, J)])) continue; const c = v + (a && b ? 70.7 : 50); if (c < d[at(I, J)] - .01) { d[at(I, J)] = c; Q.push([I, J]); } } } return d;
};
// 中間那串鞭炮放哪：離中心不遠、每一隊走過去差不多遠的空地
const cores = {};
export const core = w => cores[w.map + ":" + w.n] ||= (() => {
  const [x, y] = mid(w.n); use(w.map); const D = bases(w.n).map(p => paces(...p)), n = W / 50; let best = [x, y], m = 1e9;
  for (let k = 0; k < n * n; k++) { const X = (k % n + .5) * 50, Y = (Math.floor(k / n) + .5) * 50, off = Math.hypot(X - x, Y - y); if (off > 260 || inWall(X, Y, R + 14)) continue; const v = D.map(d => d[k]), c = (Math.max(...v) - Math.min(...v)) * 2 + off * .5; if (c < m) { m = c; best = [X, Y]; } } return best;
})();
const fresh = (w, wait) => ({ st: 0, x: core(w)[0], y: core(w)[1], id: null, tm: -1, at: -1, left: 0, p: 0, wait, idle: 0 });
export const zoneAt = (w, i = w.z.i) => { if (w.n !== 3) return ZONES[i % 3]; const [x, y] = ZONES3[i % 3]; return [x, y + (GMAPS[w.map - GMAP]?.z3 || 0)]; };
function spot(w, b, i = 0) {
  let L = w.n ? SP[w.n][b.tm] : FREE; if (w.md === 2) L = L.slice(1); const F = Object.values(w.b).filter(o => o !== b && o.tm !== b.tm && ok(o) && o.x);
  let best = L[i % L.length], m = -1; if (w.t > 0 || !w.n) for (const c of L) { const d = Math.min(1200, ...F.map(o => Math.hypot(o.x - c[0], o.y - c[1]))) + w.rnd() * 160; if (d > m) { m = d; best = c; } }
  const near = Object.values(w.b).filter(o => o !== b && ok(o) && o.x); // 不跟別人站在同一個位置
  for (let k = 0; k < 30; k++) { const q = 110 + k * 9; b.x = clamp(best[0] + (w.rnd() - .5) * q, R, W - R); b.y = clamp(best[1] + (w.rnd() - .5) * q, R, H - R); if (!inWall(b.x, b.y, R) && (k > 26 || near.every(o => Math.hypot(o.x - b.x, o.y - b.y) > R * 2))) return; } [b.x, b.y] = best;
}
// 一次射出去的子彈。手機和伺服器用同一個算法，所以手機可以先畫
export function volley(g, x, y, a) {
  const G = GUNS[g], c = G.pellets || 1; return Array.from({ length: c }, (_, i) => { const q = a + (i - (c - 1) / 2) * (G.fan || 0), v = G.spd * (c > 1 ? 1 - Math.abs(i - (c - 1) / 2) * .03 : 1); return { k: G.k, g, x: x + Math.cos(q) * 34, y: y + Math.sin(q) * 34, vx: Math.cos(q) * v, vy: Math.sin(q) * v, d: 0, range: G.range, rad: G.rad, dmg: G.dmg, push: G.push, blast: G.blast || 0 }; });
}
export const lob = (x, y, a, d) => { d = clamp(+d || NADE.range, 60, NADE.range); return { k: "nade", x0: x, y0: y, x: clamp(x + Math.cos(a) * d, 20, W - 20), y: clamp(y + Math.sin(a) * d, 20, H - 20), t: 0, T: NADE.T, rad: NADE.rad, dmg: NADE.dmg, push: 300 }; };
export const fly = (s, dt) => { s.x += s.vx * dt; s.y += s.vy * dt; s.d += Math.hypot(s.vx, s.vy) * dt; return s.d > s.range || inWall(s.x, s.y) || s.x < 0 || s.y < 0 || s.x > W || s.y > H; };
// 自動瞄準：最近、看得到的先打
export function autoAim(b, foes, G) {
  let best = null, m = 1e9; for (const o of foes) { const d = Math.hypot(o.x - b.x, o.y - b.y) + (sees(b.x, b.y, o.x, o.y) ? 0 : 700); if (d < m) { m = d; best = o; } } if (!best) return null;
  const d = Math.hypot(best.x - b.x, best.y - b.y), t = d / (G.spd || 600), x = best.x + (best.vx || 0) * t * .8, y = best.y + (best.vy || 0) * t * .8; return [Math.atan2(y - b.y, x - b.x), Math.hypot(x - b.x, y - b.y), m < 700, best];
}
// 開槍。網路晃的時候兩發可能一起到，所以允許先預支一點點時間
export function fire(w, id, ang, tag, lag = 0) {
  use(w.map); const b = w.b[id]; if (b && tag) b.lt = tag | 0; if (!b || !ok(b) || w.end || !Number.isFinite(ang) || b.am < 1 || b.ft > w.t + .35) return false;
  const G = GUNS[b.g]; b.ft = Math.max(b.ft, w.t) + G.cd; b.cd = CD; b.a = ang; b.safe = 0; b.am--; b.rl = 0;
  const L = volley(b.g, b.x, b.y, ang), i0 = w.seq; for (const s of L) { s.i = w.seq++; s.o = id; s.tm = b.tm; s.lag = lag; w.shots.push(s); } w.ev.push(["s", i0, id, b.g, r0(L[0].x - Math.cos(Math.atan2(L[0].vy, L[0].vx)) * 34), r0(L[0].y - Math.sin(Math.atan2(L[0].vy, L[0].vx)) * 34), Math.round(ang * 1e3) / 1e3, tag | 0]);
  if (b.am < 1 && b.g) { b.g = 0; b.am = GUNS[0].am; b.ft = Math.max(b.ft, w.t + .3); w.ev.push(["out", id]); } return true;
}
export function toss(w, id, ang, dist, tag, lag = 0) {
  use(w.map); const b = w.b[id]; if (!b || !ok(b) || w.end || b.nd > .15 || !Number.isFinite(ang)) return false; b.nd = NADE_CD; b.cd = CD; b.a = ang; b.safe = 0;
  const s = lob(b.x, b.y, ang, dist); s.i = w.seq++; s.o = id; s.tm = b.tm; s.lag = lag; w.shots.push(s); w.ev.push(["n", s.i, id, r0(s.x0), r0(s.y0), r0(s.x), r0(s.y), tag | 0]); return true;
}
function point(w, tm, n) { if (w.end) return; w.sc[tm] += n; if (w.sc[tm] >= w.goal) { w.sc[tm] = w.goal; w.end = .001; w.ev.push(["win", tm]); } }
function hit(w, o, dmg, by, ang, push, si, g) {
  if (w.end || o.safe > 0 || !ok(o)) return; if (w.m?.id === o.id) dmg *= w.big > 3 ? .4 : .55; /* 抱著大鞭炮的人比較耐打，不然走不到 */ const k = w.b[by], real = Math.min(dmg, o.hp); o.hp -= dmg; o.hurt = 0; if (k && k !== o) { k.dmg += real; o.by[by] = w.t; } w.ev.push(["hit", o.id, r0(dmg), r2(ang), by, si]); o.kx = Math.cos(ang) * push; o.ky = Math.sin(ang) * push;
  if (o.hp <= 0) kill(w, o, k && k !== o ? k : null, g);
}
function kill(w, o, k, g) {
  o.hp = 0; o.down = w.md === 2 ? DOWN + 1 + Math.max(0, w.big - 2) * .7 : DOWN; o.d++; o.st = 0; o.kx = o.ky = o.vx = o.vy = 0; if (w.m?.id === o.id) Object.assign(w.m, { id: null, x: o.x, y: o.y, p: 0, idle: 0 });
  if (k) { o.rival = k.id; o.until = w.t + o.down + 4; k.k++; k.st++; k.bst = Math.max(k.bst, k.st); if (g === 2) k.sn++; for (const i in o.by) if (i !== k.id && w.t - o.by[i] < 5 && w.b[i]) w.b[i].as++; if (w.md === 0) point(w, k.tm, w.n && w.left < RUSH ? 2 : 1); }
  o.by = {}; w.ev.push(["ko", o.id, k?.id || "", k?.st || 0, g]);
}
// 斷線超過四秒或離席：先離場，不佔圈、不擋子彈。回來就馬上復活
export function away(w, id, gone, dt) {
  const b = w.b[id]; if (!b) return; if (!gone) { if (b.out) b.down = 1; b.out = b.aw = 0; return; }
  if (b.out || (b.aw = (b.aw || 0) + dt) < 4) return; b.out = 1; b.down = 1e6; b.mx = b.my = b.vx = b.vy = 0; if (w.m?.id === id) Object.assign(w.m, { id: null, x: b.x, y: b.y, p: 0, idle: 0 });
}
function touches(w, o, s) {
  const r = R + s.rad;
  if (Math.hypot(o.x - s.x, o.y - s.y) > r + 10) return false;
  const p = past(w, o, s.lag), dx = p.x - s.x, dy = p.y - s.y;
  if (s.k !== "stick") return Math.hypot(dx, dy) < r;
  // 竹籤沿飛行方向取離人最近的一點
  const v = Math.hypot(s.vx, s.vy), x = s.vx / v, y = s.vy / v, t = clamp(dx * x + dy * y, -19, 19);
  return Math.hypot(dx - t * x, dy - t * y) < r;
}
export function step(w, dt) {
  use(w.map); w.t += dt; const B = Object.values(w.b); if (!w.end) w.left = Math.max(0, w.left - dt); if (!w.left && !w.end) { w.end = .001; w.ev.push(["time"]); } if (w.end) w.end += dt;
  for (const b of B) {
    if (!ok(b)) { b.down -= dt; if (!w.end && b.down <= 0) { Object.assign(b, { hp: HP, g: 0, am: GUNS[0].am, rl: 0, down: 0, safe: 1.6, hurt: 9, vx: 0, vy: 0, kx: 0, ky: 0, cd: 0, hs: [], nd: Math.min(b.nd, 1) }); spot(w, b); w.ev.push(["up", b.id]); } else b.down = Math.max(.01, b.down); continue; }
    walk(b, dt); b.nt += dt; if (Math.hypot(b.mx, b.my) > .15 && b.cd <= 0) b.a = Math.atan2(b.my, b.mx); b.safe -= dt; b.nd = Math.max(0, b.nd - dt); b.hurt += dt; if (b.hurt > 3.5) b.hp = Math.min(HP, b.hp + 24 * dt);
    if (b.g === 0 && (b.am < 1 || b.am < GUNS[0].am && w.t - b.ft > 1.1)) { b.rl += dt; if (b.rl >= GUNS[0].rl) { b.rl = 0; b.am = GUNS[0].am; } } else b.rl = 0;
    w.items = w.items.filter(c => { if (Math.hypot(c.x - b.x, c.y - b.y) > R + 30) return true; if (c.k === 0) { if (b.hp >= HP) return true; b.hp = Math.min(HP, b.hp + 60); } else { b.g = c.k; b.am = GUNS[c.k].am; b.rl = 0; } w.itV++; w.itT = Math.max(w.itT, 3); w.ev.push(["item", b.id, c.k, r0(c.x), r0(c.y)]); return false; });
  }
  trace(w);
  w.shots = w.shots.filter(s => {
    const own = w.b[s.o]; if (!own) return false; const foe = o => o.tm !== own.tm && ok(o);
    if (s.T) { s.t += dt; if (s.t < s.T) return true; boom(w, s, s.x, s.y, s.rad); return false; }
    for (let i = 0, n = Math.max(3, Math.ceil(dt / .0115)); i < n; i++) { // 伺服器卡一下，快的子彈也不能跳過人
      let stop = fly(s, dt / n), who = null; if (!stop) for (const o of B) if (foe(o) && touches(w, o, s)) { who = o; break; }
      if (who && !s.blast) hit(w, who, s.dmg * (s.g === 1 && s.d > 210 ? .7 : 1), s.o, Math.atan2(s.vy, s.vx), s.push, s.i, s.g); if (who || stop) { w.ev.push(["x", s.i, r0(s.x), r0(s.y)]); if (s.blast) boom(w, s, s.x, s.y, s.blast); return false; }
    } return true;
  });
  w.itT -= dt; if (w.itT <= 0 && !w.end) { w.itT = 4.5; const N = 2 + Math.ceil(B.length / 4); if (w.items.length < N) for (let i = 0; i < 14; i++) { const x = 300 + w.rnd() * 900, y = mid(w.n)[1] - 440 + w.rnd() * 880; if (inWall(x, y, 46) || w.items.some(c => Math.hypot(c.x - x, c.y - y) < 300)) continue; w.items.push({ i: w.seq++, k: w.rnd() < .24 ? 0 : 1 + Math.floor(w.rnd() * 4), x, y }); w.itV++; break; } }
  if (w.end) return;
  if (w.z) {
    const z = w.z; z.left -= dt; if (z.left <= 0) { z.i = (z.i + 1) % (w.n === 3 ? ZONES3 : ZONES).length; z.left = 24; w.ev.push(["zone"]); }
    const [x, y] = zoneAt(w), I = B.filter(b => ok(b) && Math.hypot(b.x - x, b.y - y) < ZONE_R + 10), T = [...new Set(I.map(b => b.tm))]; z.mix = T.length > 1 ? 1 : 0; const was = z.own; z.own = T.length === 1 ? T[0] : -1;
    if (z.own >= 0) { if (was !== z.own) w.ev.push(["own", z.own]); I.forEach(b => b.zt += dt); point(w, z.own, dt * (1 + .2 * (I.length - 1))); }
  }
  if (w.m) fuse(w, B, dt);
}
function boom(w, s, x, y, rad) { w.ev.push(["boom", r0(x), r0(y), s.i, rad]); const own = w.b[s.o]; for (const o of Object.values(w.b)) { if (o.tm === own?.tm || !ok(o)) continue; const p = past(w, o, s.lag), d = Math.hypot(p.x - x, p.y - y); if (d < rad && Math.hypot(o.x - x, o.y - y) < rad) hit(w, o, s.dmg * (d < rad * .55 ? 1 : .7), s.o, Math.atan2(p.y - y, p.x - x), s.push, s.i, s.g ?? 9); } }
// 大鞭炮：撿起來、拿去別人的主桌、點著、炸掉。同隊的人可以跑去拆
function fuse(w, B, dt) {
  const m = w.m, BS = bases(w.n); if (m.wait > 0) { m.wait -= dt; return; }
  if (m.st === 0) {
    if (!m.id) {
      const b = B.filter(b => ok(b) && Math.hypot(b.x - m.x, b.y - m.y) < R + 38).sort((a, c) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(c.x - m.x, c.y - m.y))[0]; /* 同時碰到就給離得近的 */ if (b) { m.id = b.id; m.p = 0; w.ev.push(["grab", b.id]); } else if (Math.hypot(m.x - core(w)[0], m.y - core(w)[1]) > 40 && (m.idle += dt) > 9) { w.m = fresh(w, 0); w.ev.push(["back"]); } return;
    }
    const b = w.b[m.id]; m.x = b.x; m.y = b.y; const at = BS.findIndex((p, i) => i !== b.tm && Math.hypot(p[0] - b.x, p[1] - b.y) < BASE_R); if (at < 0) { m.p = Math.max(0, m.p - dt); return; }
    m.at = at; m.p += dt; if (m.p >= PLANT) { b.pl++; Object.assign(m, { st: 1, tm: b.tm, id: null, by: b.id, x: BS[at][0], y: BS[at][1], left: FUSE, p: 0 }); w.ev.push(["lit", b.id, at]); point(w, b.tm, 1); } return;
  }
  m.left -= dt; const D = B.filter(b => ok(b) && b.tm === m.at && Math.hypot(b.x - m.x, b.y - m.y) < BASE_R); if (D.length) { m.p += dt * (1 + .35 * (D.length - 1)); if (m.p >= DEFUSE + Math.max(0, w.big - 2) * .5) { D[0].df++; w.ev.push(["safe", D[0].id, m.at]); w.m = fresh(w, 3); return; } } else m.p = Math.max(0, m.p - dt * .5);
  if (m.left <= 0) { w.ev.push(["bang", m.x, m.y, m.tm, m.at]); for (const o of B) if (ok(o) && Math.hypot(o.x - m.x, o.y - m.y) < BLAST) { o.safe = 0; kill(w, o, null, 8); } const t = m.tm; w.m = fresh(w, 3.5); point(w, t, 2); }
}
// 快照。前面的欄位跟大亂鬥一樣，手機的對帳程式才能共用。13 手榴彈冷卻，14 哪把槍，17 換彈進度
export function snap(w) {
  const ev = w.ev; w.ev = []; const o = { l: r2(w.left), sc: w.sc.map(r1), b: Object.values(w.b).map(b => [b.id, r1(b.x), r1(b.y), r2(b.a), Math.max(0, r0(b.hp)), b.am, ok(b) ? 0 : r2(b.down), b.safe > 0 ? 1 : 0, b.k, b.f, b.tm, b.n, Math.round(b.nt * 1e3) / 1e3, r2(b.nd), b.g, b.lt || 0, 0, r2(b.g ? 0 : b.rl / GUNS[0].rl), 0, 0]), e: ev };
  if (w.z) { const [x, y] = zoneAt(w), n = zoneAt(w, w.z.i + 1); o.z = [x, y, w.z.own, w.z.mix, r1(w.z.left), n[0], n[1]]; } if (w.m) { const m = w.m; o.m = [m.wait > 0 ? 2 : m.st, r0(m.x), r0(m.y), m.id || "", m.tm, m.at, r1(m.left), r2(m.p / (m.st ? DEFUSE + Math.max(0, w.big - 2) * .5 : PLANT))]; }
  w.sq = (w.sq || 0) + 1; if (w.itV !== w.itS || w.sq % 30 === 0) { w.itS = w.itV; o.i = w.items.map(c => [c.i, c.k, r0(c.x), r0(c.y)]); } return o;
}
export const done = w => w.end > 2;
// 平手先比放倒，再平手就真的平手
export function result(w) {
  const B = Object.values(w.b), kt = w.sc.map((_, i) => B.filter(b => b.tm === i).reduce((s, b) => s + b.k, 0)), sc = w.sc.map(v => Math.floor(v + 1e-6));
  return { sc, kt, md: w.md, n: w.n, tab: B.map(b => ({ id: b.id, tm: b.tm, f: b.f, k: b.k, d: b.d, as: b.as, dmg: r0(b.dmg), zt: r0(b.zt), pl: b.pl, df: b.df, bst: b.bst, sn: b.sn })).sort((a, b) => b.k * 2 + b.as + b.pl * 3 + b.df * 3 + b.zt / 4 - (a.k * 2 + a.as + a.pl * 3 + a.df * 3 + a.zt / 4)) };
}

// ───── 電腦玩家 ─────
// 先用格子算出繞過桌子的路，再決定要搶點、護送、拆鞭炮還是打人
const N = 30, S = W / N, field = {}; let fieldN = 0;
function flow(map, tx, ty) {
  const c = clamp(Math.floor(tx / S), 0, N - 1), r = clamp(Math.floor(ty / S), 0, N - 1), k = map + ":" + c + ":" + r; if (field[k]) return field[k]; if (++fieldN > 400) { for (const q in field) delete field[q]; fieldN = 1; }
  const D = new Int16Array(N * N).fill(-1), Q = [r * N + c]; D[Q[0]] = 0; for (let i = 0; i < Q.length; i++) { const p = Q[i], x = p % N, y = (p - x) / N; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, q = Y * N + X; if (X < 0 || Y < 0 || X >= N || Y >= N || D[q] >= 0 || inWall((X + .5) * S, (Y + .5) * S, 20)) continue; D[q] = D[p] + 1; Q.push(q); } } return field[k] = D;
}
function toward(w, b, tx, ty) {
  if (Math.hypot(tx - b.x, ty - b.y) < 90 || clear(b.x, b.y, tx, ty)) return Math.atan2(ty - b.y, tx - b.x);
  const D = flow(w.map, tx, ty), cx = Math.floor(b.x / S), cy = Math.floor(b.y / S); let best = null, m = 1e9; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const X = cx + x, Y = cy + y, v = X < 0 || Y < 0 || X >= N || Y >= N ? -1 : D[Y * N + X]; if (v < 0) continue; const px = (X + .5) * S, py = (Y + .5) * S, s = v + Math.hypot(px - b.x, py - b.y) / S * .6; if (s < m && clear(b.x, b.y, px, py)) { m = s; best = [px, py]; } }
  return best ? Math.atan2(best[1] - b.y, best[0] - b.x) : Math.atan2(ty - b.y, tx - b.x);
}
function clear(x1, y1, x2, y2) { const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 28); for (let i = 1; i <= n; i++) if (inWall(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n, 26)) return false; return true; }
export function bot(w, id, dt, skill = .5) {
  use(w.map); const b = w.b[id]; if (!b || !ok(b) || (b.th -= dt) > 0) return; b.th = .12 + w.rnd() * .1; const G = GUNS[b.g], B = Object.values(w.b), foes = B.filter(o => o.tm !== b.tm && ok(o) && o.safe <= 0); let see = null, sd = 1e9, near = null, nd = 1e9;
  const rival = w.t < b.until && b.hp > HP / 2 ? b.rival : null;
  let priority = Infinity;
  for (const o of foes) { const d = Math.hypot(o.x - b.x, o.y - b.y); if (d < nd) { nd = d; near = o; }
    const cost = d - (o.id === rival && d < G.range * .95 ? 65 : 0);
    if (cost < priority && d < 760 && sees(b.x, b.y, o.x, o.y)) { priority = cost; sd = d; see = o; }
  }
  const mates = B.filter(o => o.tm === b.tm).map(o => o.id).sort(), role = mates.indexOf(id), m = w.m; let tx = near?.x ?? W / 2, ty = near?.y ?? H / 2, go = 0; // go 為 1 時要一路走到目標
  if (w.z) { const [x, y] = zoneAt(w); if (Math.hypot(b.x - x, b.y - y) > ZONE_R - 45 && (role < 2 || w.z.own !== b.tm)) { tx = x + Math.cos(b.sd * 7) * 60; ty = y + Math.sin(b.sd * 7) * 60; go = 1; } }
  if (m && !(m.wait > 0)) {
    const BS = bases(w.n), hp = BS[b.tm]; if (m.st === 1) { if (m.at === b.tm || m.tm === b.tm && role < 2) { tx = m.x + Math.cos(b.sd * 7) * 55; ty = m.y + Math.sin(b.sd * 7) * 55; go = 1; } }
    else if (m.id === id) { let q = null, qd = 1e9; BS.forEach((p, i) => { const d = Math.hypot(p[0] - b.x, p[1] - b.y) + (w.sc[i] < Math.max(...w.sc) ? 200 : 0) + Math.sin((b.sd + b.pl) * 9 + i * 2.1) * 160; /* 不要每次都挑最近的那隊 */ if (i !== b.tm && d < qd) { qd = d; q = p; } }); tx = q[0]; ty = q[1]; go = 1; }
    else if (!m.id) { if (role % 3 !== 2) { tx = m.x; ty = m.y; go = 1; } else { tx = (hp[0] + W / 2) / 2; ty = (hp[1] + H / 2) / 2; go = nd > 500 ? 1 : 0; } } else if (w.b[m.id].tm !== b.tm || role % 2) { tx = m.x; ty = m.y; go = Math.hypot(m.x - b.x, m.y - b.y) > 260 ? 1 : 0; }
  }
  const it = w.items.filter(c => c.k ? b.g === 0 : b.hp < 62).map(c => [c, Math.hypot(c.x - b.x, c.y - b.y)]).sort((a, c) => a[1] - c[1])[0]; if (it && it[1] < (go ? 230 : 480) && m?.id !== id) { tx = it[0].x; ty = it[0].y; go = 1; }
  let a = toward(w, b, tx, ty);
  if (see && !go) { const want = G.range * (b.g === 0 ? .62 : b.g === 2 ? .7 : .6), q = Math.atan2(see.y - b.y, see.x - b.x), s = Math.sin(w.t * 1.7 + b.sd) > 0 ? 1 : -1; a = b.hp < 34 ? q + Math.PI + s * .5 : q + (sd > want ? .75 : 1.75) * s; } else if (see && go) a += Math.sin(w.t * 3.1 + b.sd) * .5;
  const nade = w.shots.find(s => s.T && s.tm !== b.tm && Math.hypot(s.x - b.x, s.y - b.y) < 140); if (nade && w.rnd() < .8) a = Math.atan2(b.y - nade.y, b.x - nade.x + 1);
  for (const o of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9, 2.7]) { const x = b.x + Math.cos(a + o) * 70, y = b.y + Math.sin(a + o) * 70; if (!inWall(x, y, R * .8) && x > R && y > R && x < W - R && y < H - R) { a += o; break; } }
  const still = w.z && go === 0 && !see && Math.hypot(b.x - zoneAt(w)[0], b.y - zoneAt(w)[1]) < ZONE_R; setInput(w, id, still ? Math.cos(w.t + b.sd) * .4 : Math.cos(a), still ? Math.sin(w.t * 1.3 + b.sd) * .4 : Math.sin(a));
  b.nx = (b.nx || 0) - .17; if (see && sd < G.range * .95 && b.am > 0 && b.ft <= w.t) { const [q] = autoAim(b, [see], G); if (w.rnd() < .45 + skill * .5) fire(w, id, q + (w.rnd() - .5) * (.42 - skill * .4) * (b.g === 1 ? .6 : 1), 0); }
  if (b.nd <= 0 && near && nd < NADE.range && nd > 150 && w.rnd() < (sees(b.x, b.y, near.x, near.y) ? .03 : .09)) toss(w, id, Math.atan2(near.y + near.vy * .5 - b.y, near.x + near.vx * .5 - b.x), Math.hypot(near.x - b.x, near.y - b.y));
}
