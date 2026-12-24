// 熱炒大亂鬥的對戰核心。伺服器每秒算 30 次；手機用同一個 moveBody 先預測自己的位置。
export const W = 1500, H = 1500, R = 34, SPEED = 285, HP = 100, AMMO = 3, RELOAD = 1.15, REGEN_WAIT = 3, DOWN = 3, MATCH = 75, CAP_MAX = 14;

// 四個角色血量、跑速、彈藥都一樣，只差攻擊的形狀。數值用 test/balance.mjs 對打調平。
// tough 是受到傷害的倍率。數值由 test/balance.mjs 模擬對戰調出來
export const FIGHTERS = {
  shrimp: { n: "蝦兵", d: "泡泡直線打得遠", dmg: 23.3, tough: 1, spd: 820, range: 673, rad: 17 },
  wok: { n: "鍋鏟師傅", d: "衝一步，揮一大片", dmg: 34.5, tough: .78, arc: 1.05, range: 247, dash: .2 },
  bottle: { n: "酒瓶仔", d: "丟過桌子，落地炸開", dmg: 40, tough: .86, lob: .62, range: 475, rad: 90 },
  chop: { n: "竹筷俠", d: "一次射三根，靠近更痛", dmg: 10.7, tough: .98, spd: 900, range: 525, rad: 13, n3: 3, spread: .15 },
};
export const FK = Object.keys(FIGHTERS);

// 桌椅擋路，上下左右對稱
const q = (x, y, w, h) => [[x, y, w, h], [W - x - w, y, w, h], [x, H - y - h, w, h], [W - x - w, H - y - h, w, h]];
export const WALLS = [...q(290, 300, 190, 80), ...q(210, 560, 80, 150), [660, 330, 180, 80], [660, 1090, 180, 80], [470, 690, 80, 120], [950, 690, 80, 120]];
const SPAWN = [[140, 140], [1360, 1360], [1360, 140], [140, 1360], [750, 120], [750, 1380], [110, 750], [1390, 750], [430, 160], [1070, 1340], [1070, 160], [430, 1340]];

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export function moveBody(b, mx, my, dt) {
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  b.x = clamp(b.x + mx * SPEED * dt, R, W - R); b.y = clamp(b.y + my * SPEED * dt, R, H - R);
  for (const [x, y, w, h] of WALLS) {
    const cx = clamp(b.x, x, x + w), cy = clamp(b.y, y, y + h); let dx = b.x - cx, dy = b.y - cy; const d = Math.hypot(dx, dy);
    if (d >= R) continue;
    if (d > .001) { b.x = cx + dx / d * R; b.y = cy + dy / d * R; }
    else { const o = [[b.x - x, -1, 0], [x + w - b.x, 1, 0], [b.y - y, 0, -1], [y + h - b.y, 0, 1]].sort((a, c) => a[0] - c[0])[0]; b.x += o[1] * (o[0] + R); b.y += o[2] * (o[0] + R); }
  }
}
const inWall = (x, y, r = 0) => WALLS.some(([a, b, w, h]) => x > a - r && x < a + w + r && y > b - r && y < b + h + r);
export const sees = (x1, y1, x2, y2) => { const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 30); for (let i = 1; i < n; i++) if (inWall(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n)) return false; return true; };

export function newWorld(list, teams) {
  // list: [{id, f}]
  const w = { t: 0, left: MATCH, seq: 1, b: {}, shots: [], caps: [], ev: [], capT: 0, teams: !!teams };
  list.forEach((p, i) => { const [x, y] = SPAWN[i % SPAWN.length]; w.b[p.id] = { id: p.id, f: FIGHTERS[p.f] ? p.f : "shrimp", tm: teams ? p.tm ?? i % 2 : i, x, y, hp: HP, am: AMMO, rl: 0, cd: 0, hurt: 9, down: 0, safe: 2, cap: 0, ko: 0, mx: 0, my: 0, a: 0, sp: i % SPAWN.length }; });
  for (let i = 0; i < 6; i++) dropCap(w, W / 2 + (Math.random() - .5) * 300, H / 2 + (Math.random() - .5) * 300);
  return w;
}
function dropCap(w, x, y) { if (w.caps.length < 40) w.caps.push({ i: w.seq++, x: clamp(x, 40, W - 40), y: clamp(y, 40, H - 40) }); }

export function setInput(w, id, mx, my) { const b = w.b[id]; if (!b) return; mx = +mx || 0; my = +my || 0; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; } b.mx = mx; b.my = my; }
// ang 是 null 時自動瞄準；dist 只有拋物線用得到
export function fire(w, id, ang, dist) {
  const b = w.b[id]; if (!b || b.down > 0 || b.am < 1 || b.cd > 0 || w.left <= 0) return false;
  const F = FIGHTERS[b.f];
  if (!Number.isFinite(ang)) {
    let best = null, bd = 1e9;
    for (const o of Object.values(w.b)) { if (o.tm === b.tm || o.down > 0) continue; const d = Math.hypot(o.x - b.x, o.y - b.y) + (F.lob || sees(b.x, b.y, o.x, o.y) ? 0 : 500); if (d < bd) { bd = d; best = o; } }
    if (best) {
      const raw = Math.hypot(best.x - b.x, best.y - b.y), t = F.lob ? F.lob : F.spd ? raw / F.spd : 0;
      const tx = best.x + best.mx * SPEED * t * .5, ty = best.y + best.my * SPEED * t * .5;
      ang = Math.atan2(ty - b.y, tx - b.x); dist = Math.hypot(tx - b.x, ty - b.y);
    } else { ang = b.a; dist = F.range; }
  }
  b.am -= 1; b.cd = .28; b.a = ang; b.safe = 0;
  if (F.arc) {
    b.dash = F.dash;
    w.sw ??= []; w.sw.push([id, ang, .12]);
    w.ev.push(["swing", id, ang]);
  } else if (F.lob) {
    dist = clamp(+dist || F.range, 60, F.range);
    w.shots.push({ i: w.seq++, o: id, k: "l", x0: b.x, y0: b.y, x: b.x + Math.cos(ang) * dist, y: b.y + Math.sin(ang) * dist, t: 0, T: F.lob });
  } else for (let n = 0; n < (F.n3 || 1); n++) {
    const a = ang + (F.n3 ? (n - 1) * F.spread : 0);
    w.shots.push({ i: w.seq++, o: id, k: b.f === "chop" ? "c" : "b", x: b.x + Math.cos(a) * 30, y: b.y + Math.sin(a) * 30, vx: Math.cos(a) * F.spd, vy: Math.sin(a) * F.spd, d: 0 });
  }
  return true;
}
function swing(w, id, ang) {
  const b = w.b[id], F = FIGHTERS[b.f]; if (b.down > 0) return;
  for (const o of Object.values(w.b)) {
    if (o.tm === b.tm || o.down > 0) continue; const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy); if (d > F.range + R * .5) continue;
    let da = Math.atan2(dy, dx) - ang; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < F.arc && sees(b.x, b.y, o.x, o.y)) hit(w, o, F.dmg, id);
  }
}
function hit(w, o, dmg, by) {
  if (o.safe > 0 || o.down > 0) return; dmg *= FIGHTERS[o.f].tough || 1; o.hp -= dmg; o.hurt = 0; w.ev.push(["hit", o.id, dmg]);
  if (o.hp <= 0) {
    o.hp = 0; o.down = DOWN; const k = w.b[by]; if (k) { k.ko++; }
    const lose = Math.ceil(o.cap / 2); o.cap -= lose; w.ev.push(["ko", o.id, by]);
    for (let i = 0; i < lose + 1; i++) { const a = Math.random() * 6.28; dropCap(w, o.x + Math.cos(a) * 60, o.y + Math.sin(a) * 60); }
  }
}
export function step(w, dt) {
  if (w.left <= 0) return; w.t += dt; w.left = Math.max(0, w.left - dt);
  const B = Object.values(w.b);
  for (const b of B) {
    if (b.down > 0) {
      b.down -= dt; if (b.down <= 0) {
        // 復活在離敵人最遠的點
        let s = SPAWN[b.sp], m = -1; for (const c of SPAWN) { const d = Math.min(9999, ...B.filter(o => o.tm !== b.tm && o.down <= 0).map(o => Math.hypot(o.x - c[0], o.y - c[1]))); if (d > m) { m = d; s = c; } }
        Object.assign(b, { x: s[0], y: s[1], hp: HP, am: AMMO, down: 0, safe: 2, hurt: 9 }); w.ev.push(["up", b.id]);
      } continue;
    }
    if (b.dash > 0) { b.dash -= dt; moveBody(b, Math.cos(b.a), Math.sin(b.a), dt * 2.1); } else moveBody(b, b.mx, b.my, dt);
    if (Math.hypot(b.mx, b.my) > .15 && b.cd <= 0) b.a = Math.atan2(b.my, b.mx);
    b.cd -= dt; b.safe -= dt; b.hurt += dt; if (b.hurt > REGEN_WAIT) b.hp = Math.min(HP, b.hp + 22 * dt);
    if (b.am < AMMO) { b.rl += dt; if (b.rl >= RELOAD) { b.rl = 0; b.am++; } }
    w.caps = w.caps.filter(c => { if (Math.hypot(c.x - b.x, c.y - b.y) > R + 26) return true; b.cap++; w.ev.push(["cap", b.id]); return false; });
  }
  if (w.sw) w.sw = w.sw.filter(s => { s[2] -= dt; if (s[2] > 0) return true; swing(w, s[0], s[1]); return false; });
  w.shots = w.shots.filter(s => {
    const own = w.b[s.o]; if (!own) return false; const F = FIGHTERS[own.f];
    if (s.k === "l") {
      s.t += dt; if (s.t < s.T) return true; w.ev.push(["boom", Math.round(s.x), Math.round(s.y)]);
      for (const o of B) if (o.tm !== own.tm && Math.hypot(o.x - s.x, o.y - s.y) < F.rad + R * .6) hit(w, o, F.dmg, s.o); return false;
    }
    const n = 2; for (let i = 0; i < n; i++) {
      s.x += s.vx * dt / n; s.y += s.vy * dt / n; s.d += Math.hypot(s.vx, s.vy) * dt / n;
      if (s.d > F.range || inWall(s.x, s.y) || s.x < 0 || s.y < 0 || s.x > W || s.y > H) { w.ev.push(["puff", Math.round(s.x), Math.round(s.y)]); return false; }
      for (const o of B) if (o.tm !== own.tm && o.down <= 0 && Math.hypot(o.x - s.x, o.y - s.y) < R + F.rad) { hit(w, o, F.dmg, s.o); return false; }
    } return true;
  });
  w.capT -= dt; if (w.capT <= 0) { w.capT = 1.6; if (w.caps.length < CAP_MAX) { const a = Math.random() * 6.28, r = Math.random() * 260; dropCap(w, W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r); } }
}
// 傳給手機的精簡快照
const r0 = Math.round, r2 = v => Math.round(v * 100) / 100;
export function snap(w) {
  const ev = w.ev; w.ev = [];
  return { l: r2(w.left), b: Object.values(w.b).map(b => [b.id, r0(b.x), r0(b.y), r2(b.a), r0(b.hp), b.am, b.down > 0 ? r2(b.down) : 0, b.safe > 0 ? 1 : 0, b.cap, b.f, b.tm]), s: w.shots.map(s => s.k === "l" ? [s.i, "l", r0(s.x), r0(s.y), r2(s.t / s.T), r0(s.x0), r0(s.y0)] : [s.i, s.k, r0(s.x), r0(s.y), r2(Math.atan2(s.vy, s.vx))]), c: w.caps.map(c => [c.i, r0(c.x), r0(c.y)]), e: ev };
}
// 電腦玩家：撿瓶蓋、保持自己武器的距離、有角度就打
export function botThink(w, id, dt, skill = .6) {
  const b = w.b[id]; if (!b || b.down > 0) return; const F = FIGHTERS[b.f]; b.th = (b.th || 0) - dt; if (b.th > 0) return; b.th = .16 + Math.random() * .14;
  let foe = null, fd = 1e9; for (const o of Object.values(w.b)) { if (o.tm === b.tm || o.down > 0 || o.safe > 0) continue; const d = Math.hypot(o.x - b.x, o.y - b.y); if (d < fd) { fd = d; foe = o; } }
  let cap = null, cd = 1e9; for (const c of w.caps) { const d = Math.hypot(c.x - b.x, c.y - b.y); if (d < cd) { cd = d; cap = c; } }
  const want = F.range * (F.arc ? .7 : .72); let tx = W / 2, ty = H / 2;
  if (b.hp < 38 && foe && fd < 520) { tx = b.x * 2 - foe.x; ty = b.y * 2 - foe.y; }
  else if (cap && (cd < 260 || !foe || fd > 700)) { tx = cap.x; ty = cap.y; }
  else if (foe) { const k = fd > want ? 1 : -1, s = Math.sin(w.t * 1.3 + b.sp) * 1.1, a = Math.atan2(foe.y - b.y, foe.x - b.x) + s; tx = b.x + Math.cos(a) * 200 * k; ty = b.y + Math.sin(a) * 200 * k; }
  const lob = w.shots.find(s => s.k === "l" && w.b[s.o]?.tm !== b.tm && Math.hypot(s.x - b.x, s.y - b.y) < 130); if (lob && Math.random() < .7) { tx = b.x * 2 - lob.x + 1; ty = b.y * 2 - lob.y; }
  let a = Math.atan2(ty - b.y, tx - b.x);
  for (const o of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9]) { const x = b.x + Math.cos(a + o) * 95, y = b.y + Math.sin(a + o) * 95; if (!inWall(x, y, R * .8) && x > R && y > R && x < W - R && y < H - R) { a += o; break; } }
  setInput(w, id, Math.cos(a), Math.sin(a));
  if (foe && fd < F.range * (F.arc ? 1.02 : .95) && (F.lob || sees(b.x, b.y, foe.x, foe.y)) && Math.random() < skill) {
    const t = F.lob || (F.spd ? fd / F.spd : 0), px = foe.x + foe.mx * SPEED * t * .6, py = foe.y + foe.my * SPEED * t * .6, e = (Math.random() - .5) * .3;
    fire(w, id, Math.atan2(py - b.y, px - b.x) + e, Math.hypot(px - b.x, py - b.y));
  }
}
