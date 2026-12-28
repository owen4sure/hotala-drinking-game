// 熱炒大亂鬥的對戰核心。伺服器每秒算 30 次；手機用同一個 walk 先預測自己的位置。
export const W = 1500, H = 1500, R = 34, SPEED = 172, HP = 100, AMMO = 3, RELOAD = 1.15, REGEN_WAIT = 3, DOWN = 3, MATCH = 90, CAP_MAX = 14, RUSH = 15, CD = .34;

// 四個角色血量、跑速、彈藥都一樣，只差攻擊的形狀。數值用 test/balance.mjs 對打調平。
// tough 是受到傷害的倍率。數值由 test/balance.mjs 模擬對戰調出來
// 大招靠打中人集氣，集滿 1 才能放
export const FIGHTERS = {
  shrimp: { n: "蝦兵", d: "泡泡直線打得遠", s: "大浪", sd: "一顆大泡泡穿過所有人，把人沖開", k: "彈開", kd: "往後跳開，原地留一攤水", kc: 7, dmg: 22.8, tough: .925, spd: 600, range: 610, rad: 18 },
  wok: { n: "鍋鏟師傅", d: "衝一步揮一大片，能打掉飛來的東西", s: "旋風鏟", sd: "轉一秒，邊跑邊掃", k: "鍋蓋擋", kd: "一秒多內只受三成傷", kc: 9, dmg: 33, tough: .7, arc: .95, range: 177, dash: .2 },
  bottle: { n: "酒瓶仔", d: "丟過桌子，落地炸開", s: "滿桌乾杯", sd: "一次砸五瓶，蓋住一大片", k: "潑酒", kd: "潑一攤酒，踩到的人變慢", kc: 8, dmg: 28.8, tough: .82, lob: .8, range: 445, rad: 86 },
  chop: { n: "竹筷俠", d: "一次射三根，靠近更痛", s: "筷子雨", sd: "九根筷子扇形射出去", k: "翻滾", kd: "快速滾開，順便補一發", kc: 7, dmg: 12.8, tough: .875, spd: 660, range: 480, rad: 14, n3: 3, spread: .15 },
};
export const FK = Object.keys(FIGHTERS);

// 桌椅擋路，上下左右對稱
const q = (x, y, w, h) => [[x, y, w, h], [W - x - w, y, w, h], [x, H - y - h, w, h], [W - x - w, H - y - h, w, h]];
const as = (k, L) => L.map(w => [...w, k]);
// 三張地圖。slip 是腳步抓地力，越小越滑；mud 是積水，踩到會變慢。牆最後一格是樣子
export const MAPS = [
  { n: "熱炒店", s: "老地方，桌子後面最安全", slip: 15, mud: [], w: [...as("t", q(290, 300, 190, 80)), ...as("b", q(210, 560, 80, 150)), ...as("t", [[660, 330, 180, 80], [660, 1090, 180, 80], [470, 690, 80, 120], [950, 690, 80, 120]])] },
  { n: "夜市街", s: "踩到積水會變慢", slip: 15, mud: [[750, 505, 92], [750, 995, 92], [365, 750, 78], [1135, 750, 78], [575, 170, 66], [925, 1330, 66]], w: [...as("s", q(270, 340, 250, 84)), ...as("b", q(420, 590, 80, 90)), ...as("s", [[630, 235, 240, 84], [630, 1181, 240, 84]]), ...as("t", [[170, 690, 80, 120], [1250, 690, 80, 120]])] },
  { n: "冷凍庫", s: "地板很滑，早點轉彎", slip: 7.5, mud: [], w: [...as("f", q(235, 325, 84, 190)), ...as("i", q(440, 430, 140, 76)), ...as("i", [[480, 712, 76, 76], [944, 712, 76, 76]]), ...as("f", [[655, 205, 190, 84], [655, 1211, 190, 84]])] },
];
// 瓶蓋槍戰的三張地圖，編號接在後面
export const GMAPS = [
  { n: "廟口辦桌", s: "長桌多，轉角小心有人", slip: 15, mud: [], w: [...as("r", q(330, 300, 200, 70)), ...as("g", q(250, 540, 70, 130)), ...as("l", [[690, 500, 120, 70], [690, 930, 120, 70], [470, 700, 70, 100], [960, 700, 70, 100]])] },
  { n: "夜市停車場", s: "視野開，狙擊好用", z3: 60, slip: 15, mud: [], w: [...as("m", q(290, 230, 180, 76)), ...as("m", q(180, 480, 150, 70)), ...as("k", q(540, 470, 80, 150)), ...as("v", [[370, 690, 90, 120], [1040, 690, 90, 120]])] },
  { n: "後廚房", s: "走道窄，散彈好用", z3: -95, slip: 15, mud: [], w: [...as("h", q(260, 330, 70, 210)), ...as("h", q(440, 250, 180, 70)), ...as("s", q(480, 520, 76, 76)), ...as("d", [[330, 712, 150, 76], [1020, 712, 150, 76]]), ...as("s", [[712, 520, 76, 60], [712, 920, 76, 60]])] },
];
const ALL = [...MAPS, ...GMAPS];
// 同一台伺服器會同時跑好幾桌，所以每次計算前都先換成那一桌的地圖
export let MAP = MAPS[0]; export const use = i => { MAP = ALL[i] || MAPS[0]; };
export const ITEMS = [["紅豆湯", "補血"], ["提神飲料", "跑快"], ["鍋蓋", "擋傷害"], ["辣椒", "大招集氣"]];
// 人少時站近一點，不用走半天才碰到人
const NEAR = [[250, 230], [1250, 1270], [1250, 230], [250, 1270]];
const SPAWN = [[140, 140], [1360, 1360], [1360, 140], [140, 1360], [750, 120], [750, 1380], [110, 750], [1390, 750], [430, 160], [1070, 1340], [1070, 160], [430, 1340]];

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// 一步的移動（用精確積分，每秒算 30 次和 60 次結果一樣）：起步和停下有一點重量，出手時會慢下來，被打中會被推開
export function walk(b, dt) {
  let dx, dy;
  if (b.dash > 0) { const t = Math.min(dt, b.dash); b.dash -= dt; b.vx = Math.cos(b.da) * SPEED * 3; b.vy = Math.sin(b.da) * SPEED * 3; dx = b.vx * t; dy = b.vy * t; }
  else { const sp = SPEED * (b.spin > 0 ? 1.35 : b.cd > 0 ? .7 : 1) * (b.fast > 0 ? 1.32 : 1) * (b.hold ? 1.14 : 1) * (b.stun > 0 ? .25 : 1) * (b.wet ? .55 : 1) * (MAP.mud.some(m => Math.hypot(b.x - m[0], b.y - m[1]) < m[2]) ? .6 : 1), G = MAP.slip, k = 1 - Math.exp(-dt * G), tx = b.mx * sp, ty = b.my * sp; dx = tx * dt + (b.vx - tx) * k / G; dy = ty * dt + (b.vy - ty) * k / G; b.vx += (tx - b.vx) * k; b.vy += (ty - b.vy) * k; }
  if (b.kx || b.ky) { const k = 1 - Math.exp(-dt * 9); dx += b.kx * k / 9; dy += b.ky * k / 9; b.kx *= 1 - k; b.ky *= 1 - k; if (Math.abs(b.kx) + Math.abs(b.ky) < 3) b.kx = b.ky = 0; }
  b.x = clamp(b.x + dx, R, W - R); b.y = clamp(b.y + dy, R, H - R);
  b.cd -= dt; if (b.fast > 0) b.fast -= dt; if (b.spin > 0) b.spin -= dt;
  for (const [x, y, w, h] of MAP.w) {
    const cx = clamp(b.x, x, x + w), cy = clamp(b.y, y, y + h); let dx = b.x - cx, dy = b.y - cy; const d = Math.hypot(dx, dy);
    if (d >= R) continue;
    if (d > .001) { b.x = cx + dx / d * R; b.y = cy + dy / d * R; }
    else { const o = [[b.x - x, -1, 0], [x + w - b.x, 1, 0], [b.y - y, 0, -1], [y + h - b.y, 0, 1]].sort((a, c) => a[0] - c[0])[0]; b.x += o[1] * (o[0] + R); b.y += o[2] * (o[0] + R); }
  }
}
export const inWall = (x, y, r = 0) => MAP.w.some(([a, b, w, h]) => x > a - r && x < a + w + r && y > b - r && y < b + h + r);
export const sees = (x1, y1, x2, y2) => { const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 30); for (let i = 1; i < n; i++) if (inWall(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n)) return false; return true; };

export function newWorld(list, teams, map = 0) { use(map);
  // list: [{id, f}]
  const w = { t: 0, left: MATCH, seq: 1, b: {}, shots: [], caps: [], ev: [], capT: 0, capV: 1, map, items: [], pud: [], itT: 7, itV: 1, teams: !!teams, pairs: teams && list.length === 4, duel: list.length === 2, many: list.length > 6 };
  list.forEach((p, i) => { const [x, y] = (list.length <= 4 ? NEAR : SPAWN)[i % (list.length <= 4 ? 4 : SPAWN.length)]; w.b[p.id] = { id: p.id, f: FIGHTERS[p.f] ? p.f : "shrimp", tm: teams ? p.tm ?? i % 2 : i, x, y, hp: HP, am: AMMO, rl: 0, cd: 0, hurt: 9, down: 0, safe: 2, cap: 0, ko: 0, dmg: 0, it: 0, out: 0, bst: 0, mx: 0, my: 0, vx: 0, vy: 0, kx: 0, ky: 0, dash: 0, da: 0, spin: 0, fast: 0, sh: 0, sc: 0, kc: 0, gd: 0, wet: 0, st: 0, n: 0, nt: 0, a: 0, sp: i % SPAWN.length }; });
  for (let i = 0; i < 6; i++) dropCap(w, W / 2 + (Math.random() - .5) * 300, H / 2 + (Math.random() - .5) * 300);
  return w;
}
function dropCap(w, x, y) { w.capV++; if (w.caps.length < 40) w.caps.push({ i: w.seq++, x: clamp(x, 40, W - 40), y: clamp(y, 40, H - 40) }); }

// n 是手機送出的編號。快照會回報「第 n 筆已經走了 nt 秒」，手機才能精準對帳
export function setInput(w, id, mx, my, n) { const b = w.b[id]; if (!b) return; if (n) { b.n = n; b.nt = 0; } mx = +mx || 0; my = +my || 0; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; } b.mx = mx; b.my = my; }
// 自動瞄準：挑最近、看得到的敵人，抓一點提前量。手機和電腦玩家都用這個
export function autoAim(b, foes, sup, selected) {
  const F = FIGHTERS[b.f]; let best = null, bd = 1e9;
  for (const o of foes) { const d = Math.hypot(o.x - b.x, o.y - b.y) + (F.lob || sees(b.x, b.y, o.x, o.y) ? 0 : 500); if (d < bd) { bd = d; best = o; } }
  if (!best) return null;
  if (selected) selected(best);
  const raw = Math.hypot(best.x - b.x, best.y - b.y), t = F.lob ? F.lob : F.spd ? raw / (sup && b.f === "shrimp" ? 430 : F.spd) : 0, tx = best.x + (best.vx || 0) * t * .5, ty = best.y + (best.vy || 0) * t * .5;
  return [Math.atan2(ty - b.y, tx - b.x), Math.hypot(tx - b.x, ty - b.y)];
}
// 這一招會射出哪些東西。伺服器和手機算法相同，所以手機可以先畫出來
export function volley(f, x, y, ang, dist, sup) {
  const F = FIGHTERS[f], line = (a, k, spd, range, rad, dmg, push, thru) => ({ k, x: x + Math.cos(a) * 30, y: y + Math.sin(a) * 30, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, d: 0, range, rad, dmg, push, thru }), lob = (X, Y, T, dmg) => ({ k: "l", x0: x, y0: y, x: X, y: Y, t: 0, T, rad: F.rad, dmg, push: 190 });
  if (F.lob) { const d = clamp(+dist || F.range, 60, F.range), X = x + Math.cos(ang) * d, Y = y + Math.sin(ang) * d; return sup ? [[0, 0], [105, .4], [105, 1.97], [105, 3.54], [105, 5.11]].map(([r, a], i) => lob(clamp(X + Math.cos(a) * r, 20, W - 20), clamp(Y + Math.sin(a) * r, 20, H - 20), F.lob + i * .11, 25)) : [lob(X, Y, F.lob, F.dmg)]; }
  if (f === "shrimp") return sup ? [line(ang, "w", 430, 720, 62, 32, 620, 1)] : [line(ang, "b", F.spd, F.range, F.rad, F.dmg, 150)];
  if (f === "chop") return Array.from({ length: sup ? 9 : 3 }, (_, i) => line(ang + (i - (sup ? 4 : 1)) * F.spread, "c", F.spd, sup ? 520 : F.range, F.rad, sup ? 13 : F.dmg, 25));
  return [];
}
// 直線飛行的一小步。true 表示撞到東西或飛完了
export function flyShot(s, dt) { s.x += s.vx * dt; s.y += s.vy * dt; s.d += Math.hypot(s.vx, s.vy) * dt; return s.d > s.range || !s.thru && inWall(s.x, s.y) || s.x < 0 || s.y < 0 || s.x > W || s.y > H; }
// tag 是手機那一下的編號，用來把先畫的子彈和伺服器的對起來
// 射擊的人看到的對手，是稍早的位置。伺服器記住每個人剛才在哪，照射擊者當時看到的畫面判定；最多往回算 0.2 秒，免得躲過的人還被打中
export const REWIND = .2;
export function trace(w) { for (const b of Object.values(w.b)) { const h = b.hs ??= []; h.push([w.t, b.x, b.y]); if (h.length > 9) h.shift(); } }
export function past(w, b, lag) { const h = b.hs; if (!(lag > 0) || !h?.length) return b; const q = back(w, h, lag); if (!q) return b; /* 最多差半個身體多一點：衝出去閃掉了就是閃掉了 */ const x = q.x - b.x, y = q.y - b.y, d = Math.hypot(x, y); return d > SLACK ? { x: b.x + x / d * SLACK, y: b.y + y / d * SLACK } : q; }
export const NEARBY = 10; const SLACK = 42, back = (w, h, lag) => { const t = w.t - lag; let i = h.length - 1; while (i > 0 && h[i][0] > t) i--; const a = h[i], c = h[i + 1]; if (!c || a[0] > t) return c ? { x: a[1], y: a[2] } : null; const k = (t - a[0]) / (c[0] - a[0] || 1); return { x: a[1] + (c[1] - a[1]) * k, y: a[2] + (c[2] - a[2]) * k }; };
export const lagOf = ms => Number.isFinite(ms) ? clamp(ms / 1000, 0, REWIND) : 0;
export function fire(w, id, ang, dist, tag, sup, lag = 0) {
  use(w.map);
  const b = w.b[id]; if (b && tag) b.lt = tag | 0; if (!b || b.down > 0 || b.cd > .14 || w.left <= 0 || (sup ? b.sc < 1 : b.am < 1)) return false;
  const F = FIGHTERS[b.f];
  if (!Number.isFinite(ang)) { const t = autoAim(b, Object.values(w.b).filter(o => o.tm !== b.tm && o.down <= 0), sup); ang = t ? t[0] : b.a; dist = t ? t[1] : F.range; }
  if (sup) b.sc = 0; else b.am -= 1; b.cd = CD; b.a = ang; b.safe = 0; if (sup) w.ev.push(["sup", id]);
  if (F.arc) { if (sup) { b.spin = 1; b.sw = 0; } else { b.dash = F.dash; b.da = ang; (w.sw ??= []).push([id, ang, .12, lag]); b.par = .34; w.ev.push(["swing", id, ang]); } return true; }
  volley(b.f, b.x, b.y, ang, dist, sup).forEach((s, i) => { s.i = w.seq++; s.o = id; s.lag = lag; w.shots.push(s); w.ev.push(s.k === "l" ? ["s", s.i, id, "l", r0(s.x0), r0(s.y0), r0(s.x), r0(s.y), r2(s.T), tag | 0, i] : ["s", s.i, id, s.k, r0(s.x), r0(s.y), Math.round(Math.atan2(s.vy, s.vx) * 1000) / 1000, 0, 0, tag | 0, i]); });
  return true;
}
// 技能：每個人一招，有冷卻，不用集氣。a 是要往哪裡動或往哪裡潑
export const inPud = (L, x, y, tm) => L.some(p => p.tm !== tm && Math.hypot(p.x - x, p.y - y) < p.r) ? 1 : 0;
export const PUD = { shrimp: [95, 3.2], bottle: [110, 3.6] };
export function skillAim(b, foes, mx = 0, my = 0) {
  const go = Math.hypot(mx, my) > .15 ? Math.atan2(my, mx) : null; let o = null, d = 1e9; for (const f of foes) { const q = Math.hypot(f.x - b.x, f.y - b.y); if (q < d) { d = q; o = f; } }
  const at = o && d < 620 ? Math.atan2(o.y - b.y, o.x - b.x) : null; if (b.f === "shrimp") return [at === null ? go ?? b.a : at + Math.PI, 0]; if (b.f === "bottle") return [at ?? go ?? b.a, Math.min(300, at === null ? 220 : d)]; return [go ?? b.a, 0];
}
const cast = (...a) => skill(...a); // 電腦玩家的參數也叫 skill
export const SKDASH = { shrimp: .24, chop: .2 };
export function skill(w, id, a, d) {
  use(w.map); const b = w.b[id]; if (!b || b.down > 0 || b.kc > 0 || w.left <= 0) return false; if (!Number.isFinite(a)) a = b.a; const F = FIGHTERS[b.f], P = PUD[b.f]; b.kc = F.kc; b.safe = 0;
  if (P) { const k = b.f === "bottle" ? clamp(+d || 200, 60, 300) : 0; w.pud.push({ i: w.seq++, x: clamp(b.x + Math.cos(a) * k, 20, W - 20), y: clamp(b.y + Math.sin(a) * k, 20, H - 20), r: P[0], t: P[1], tm: b.tm, f: b.f }); }
  if (SKDASH[b.f]) { b.dash = SKDASH[b.f]; b.da = a; } if (b.f === "chop") b.am = Math.min(AMMO, b.am + 1); if (b.f === "wok") b.gd = 1.2; w.ev.push(["sk", id, r2(a)]); return true;
}
// 鍋鏟可以把飛過來的東西打掉（大浪除外）
function parry(w, b, ang, arc, range) {
  for (const q of w.shots) { if (q.k === "l" || q.thru || w.b[q.o]?.tm === b.tm) continue; const dx = q.x - b.x, dy = q.y - b.y, da = Math.atan2(dy, dx) - ang; if (Math.hypot(dx, dy) < range && Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) < arc) q.d = 1e9; }
}
export function swing(w, id, ang, arc, range, dmg, push, lag = 0) {
  const b = w.b[id]; if (b.down > 0) return;
  parry(w, b, ang, arc, range); let n = 0; // 一鏟掃到第二個人，力道就弱了
  for (const o of Object.values(w.b)) {
    if (o.tm === b.tm || o.down > 0 || o.safe > 0) continue; const p = past(w, o, lag), dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy); if (d > range + R * .3 || Math.hypot(o.x - b.x, o.y - b.y) > range + R * .4) continue; /* 畫面上那一片真的蓋到身體才算 */
    let da = Math.atan2(dy, dx) - ang; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < arc && sees(b.x, b.y, o.x, o.y)) hit(w, o, n++ ? dmg * .35 : dmg, id, Math.atan2(dy, dx), push);
  }
}
// 七個人以上會擠在一起，掃一大片的鍋鏟太佔便宜、直線打的蝦兵太吃虧，所以調一下挨打的份量
// 單挑少了混戰的掩護，近身角色要撐得到貼身。
const DUEL = { wok: .49, chop: .80, bottle: .86 };
// 小隊戰少了混戰掩護，近戰要能撐到貼身。
const PAIR = { wok: .52, bottle: .9 };
const MANY = { wok: 1.2, shrimp: .88 };
function hit(w, o, dmg, by, ang, push = 0, si = 0) {
  if (o.safe > 0 || o.down > 0) return; const raw = dmg; if (o.gd > 0) { dmg *= .3; push *= .3; } dmg *= ((w.duel && DUEL[o.f]) || (w.pairs && PAIR[o.f]) || FIGHTERS[o.f].tough || 1) * (w.many ? MANY[o.f] || 1 : 1); if (o.sh > 0) { const s = Math.min(o.sh, dmg); o.sh -= s; dmg -= s; if (o.sh <= 0) w.ev.push(["brk", o.id]); } o.hp -= dmg; o.hurt = 0; o.rival = by; o.until = w.t + 6; const k = w.b[by]; if (k && k !== o) k.dmg += Math.min(dmg, dmg + o.hp); w.ev.push(["hit", o.id, Math.round(dmg), r2(ang), by, si]);
  o.kx = Math.cos(ang) * push; o.ky = Math.sin(ang) * push; if (k && k !== o) k.sc = Math.min(1, k.sc + raw / 150);
  if (o.hp <= 0) {
    o.hp = 0; o.down = DOWN; o.st = 0; o.kx = o.ky = o.vx = o.vy = o.dash = o.spin = o.fast = o.sh = o.gd = o.wet = 0; o.out++; if (k) { k.ko++; k.st++; k.bst = Math.max(k.bst, k.st); }
    const lose = Math.ceil(o.cap / 2); o.cap -= lose; w.ev.push(["ko", o.id, by, k?.st || 0]);
    for (let i = 0; i < lose + 1; i++) { const a = Math.random() * 6.28; dropCap(w, o.x + Math.cos(a) * 60, o.y + Math.sin(a) * 60); }
  }
}
export function step(w, dt) {
  if (w.left <= 0) return; use(w.map); w.t += dt; w.left = Math.max(0, w.left - dt);
  const B = Object.values(w.b); w.pud = w.pud.filter(p => (p.t -= dt) > 0);
  for (const b of B) {
    b.kc = Math.max(0, b.kc - dt); b.gd = Math.max(0, b.gd - dt); b.wet = b.down <= 0 && inPud(w.pud, b.x, b.y, b.tm);
    if (b.down > 0) {
      b.down -= dt; if (b.down <= 0) {
        // 復活在離敵人最遠的點
        let s = SPAWN[b.sp], m = -1; for (const c of SPAWN) { const d = Math.min(9999, ...B.filter(o => o.tm !== b.tm && o.down <= 0).map(o => Math.hypot(o.x - c[0], o.y - c[1]))); if (d > m) { m = d; s = c; } }
        Object.assign(b, { x: s[0], y: s[1], hp: HP, am: AMMO, down: 0, safe: 2, hurt: 9, hs: [], vx: 0, vy: 0, kx: 0, ky: 0, cd: 0 }); w.ev.push(["up", b.id]);
      } continue;
    }
    walk(b, dt); b.nt += dt;
    if (Math.hypot(b.mx, b.my) > .15 && b.cd <= 0) b.a = Math.atan2(b.my, b.mx);
    if (b.par > 0) { b.par -= dt; const F = FIGHTERS[b.f]; parry(w, b, b.da, F.arc * 1.15, F.range); }
    if (b.spin > 0 || b.sw > 0) { b.sw = (b.sw || 0) - dt; if (b.spin > 0 && b.sw <= 0) { b.sw = .24; swing(w, b.id, 0, 7, 170, 16, 210); } }
    b.safe -= dt; b.hurt += dt; b.sc = Math.min(1, b.sc + dt / 50); if (b.hurt > REGEN_WAIT) b.hp = Math.min(HP, b.hp + 22 * dt);
    if (b.am < AMMO) { b.rl += dt; if (b.rl >= RELOAD) { b.rl = 0; b.am++; } }
    w.caps = w.caps.filter(c => { if (Math.hypot(c.x - b.x, c.y - b.y) > R + 34) return true; b.cap++; w.capV++; w.ev.push(["cap", b.id, r0(c.x), r0(c.y)]); return false; });
    w.items = w.items.filter(c => { if (Math.hypot(c.x - b.x, c.y - b.y) > R + 30) return true; if (c.k === 0) b.hp = Math.min(HP, b.hp + 55); if (c.k === 1) b.fast = 6; if (c.k === 2) b.sh = 45; if (c.k === 3) b.sc = Math.min(1, b.sc + .6); b.it++; w.itV++; w.itT = Math.max(w.itT, 6); w.ev.push(["item", b.id, c.k, r0(c.x), r0(c.y)]); return false; });
  }
  trace(w);
  if (w.sw) w.sw = w.sw.filter(s => { s[2] -= dt; if (s[2] > 0) return true; const F = FIGHTERS[w.b[s[0]].f]; swing(w, s[0], s[1], F.arc, F.range, F.dmg, 230, s[3]); return false; });
  w.shots = w.shots.filter(s => {
    const own = w.b[s.o]; if (!own) return false;
    if (s.k === "l") {
      s.t += dt; if (s.t < s.T) return true; w.ev.push(["boom", r0(s.x), r0(s.y), s.i]);
      for (const o of B) { const p = past(w, o, s.lag); if (o.tm !== own.tm && Math.hypot(p.x - s.x, p.y - s.y) < s.rad + R * .6 && Math.hypot(o.x - s.x, o.y - s.y) < s.rad + R * .6) hit(w, o, s.dmg, s.o, Math.atan2(p.y - s.y, p.x - s.x), s.push, s.i); } return false;
    }
    for (let i = 0, n = Math.max(2, Math.ceil(dt / .0175)); i < n; i++) {
      if (flyShot(s, dt / n)) { w.ev.push(["x", s.i, r0(s.x), r0(s.y)]); return false; }
      for (const o of B) if (o.tm !== own.tm && o.down <= 0 && !s.got?.includes(o.id) && (p => Math.hypot(p.x - s.x, p.y - s.y) < R + s.rad)(past(w, o, s.lag)) && Math.hypot(o.x - s.x, o.y - s.y) < R + s.rad + NEARBY) { /* 射的人看到打中，而且被打的人現在也真的在旁邊；已經閃開的不算 */ hit(w, o, s.dmg, s.o, Math.atan2(s.vy, s.vx), s.push, s.i); if (s.thru) { (s.got ??= []).push(o.id); continue; } w.ev.push(["x", s.i, r0(s.x), r0(s.y)]); return false; }
    } return true;
  });
  // 道具：場上最多兩個，出在大家都走得到的空地
  w.itT -= dt; if (w.itT <= 0) { w.itT = 9; if (w.items.length < 2 && w.left > 6) for (let i = 0; i < 12; i++) { const x = 330 + Math.random() * 840, y = 330 + Math.random() * 840; if (inWall(x, y, 44) || w.items.some(c => Math.hypot(c.x - x, c.y - y) < 350)) continue; w.items.push({ i: w.seq++, k: Math.floor(Math.random() * 4), x, y }); w.itV++; break; } }
  w.capT -= dt; if (w.capT <= 0) { const rush = w.left < RUSH; w.capT = rush ? .7 : 1.6; if (w.caps.length < CAP_MAX + (rush ? 8 : 0)) { const a = Math.random() * 6.28, r = Math.random() * 260; dropCap(w, W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r); } }
}
// 傳給手機的快照。子彈只在射出和結束時各說一次，瓶蓋有變才傳，其他時間手機自己算
const r0 = Math.round, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
export function snap(w) {
  const ev = w.ev; w.ev = []; const m = { l: r2(w.left), b: Object.values(w.b).map(b => [b.id, r1(b.x), r1(b.y), r2(b.a), r0(b.hp), b.am, b.down > 0 ? r2(b.down) : 0, b.safe > 0 ? 1 : 0, b.cap, b.f, b.tm, b.n, Math.round(b.nt * 1000) / 1000, r2(b.sc), b.spin > 0 ? 1 : 0, b.lt || 0, b.fast > 0 ? r1(b.fast) : 0, r0(b.sh || 0), 0, Math.ceil(b.kc * 20) / 20, b.wet, b.gd > 0 ? 1 : 0]), p: w.pud.map(p => [p.i, r0(p.x), r0(p.y), p.r, p.tm, r1(p.t), p.f]), e: ev };
  w.sn = (w.sn || 0) + 1; if (w.capV !== w.capS || w.sn % 30 === 0) { w.capS = w.capV; m.c = w.caps.map(c => [c.i, r0(c.x), r0(c.y)]); } if (w.itV !== w.itS || w.sn % 30 === 0) { w.itS = w.itV; m.i = w.items.map(c => [c.i, c.k, r0(c.x), r0(c.y)]); } return m;
}
// 電腦玩家：撿瓶蓋、保持自己武器的距離、有角度就打
export function botThink(w, id, dt, skill = .6) {
  use(w.map); const b = w.b[id]; if (!b || b.down > 0) return; const F = FIGHTERS[b.f]; b.th = (b.th || 0) - dt; if (b.th > 0) return; b.th = .16 + Math.random() * .14;
  const rival = w.t < b.until ? b.rival : null;
  let foe = null, fd = 1e9; for (const o of Object.values(w.b)) { if (o.tm === b.tm || o.down > 0 || o.safe > 0) continue; const d = Math.hypot(o.x - b.x, o.y - b.y); if (d < fd + (o.id === rival ? 85 : 0) - (foe?.id === rival ? 85 : 0)) { fd = d; foe = o; } }
  let cap = null, cd = 1e9; for (const c of w.caps) { const d = Math.hypot(c.x - b.x, c.y - b.y); if (d < cd) { cd = d; cap = c; } }
  const want = F.range * (F.arc ? .7 : .72); let tx = W / 2, ty = H / 2;
  if (b.hp < 38 && foe && fd < 520) { tx = b.x * 2 - foe.x; ty = b.y * 2 - foe.y; }
  else if (w.items.length && Math.min(...w.items.map(c => Math.hypot(c.x - b.x, c.y - b.y))) < 330) { const c = w.items.reduce((a, c) => Math.hypot(c.x - b.x, c.y - b.y) < Math.hypot(a.x - b.x, a.y - b.y) ? c : a); tx = c.x; ty = c.y; }
  else if (cap && (cd < (w.pairs && F.arc ? 460 : 260) || !foe || fd > 700)) { tx = cap.x; ty = cap.y; }
  else if (foe) { const k = fd > want ? 1 : -1, s = Math.sin(w.t * 1.3 + b.sp) * (w.pairs && F.arc ? .5 : 1.1), a = Math.atan2(foe.y - b.y, foe.x - b.x) + s; tx = b.x + Math.cos(a) * 200 * k; ty = b.y + Math.sin(a) * 200 * k; }
  if (b.f === "wok" && b.spin > 0 && foe) { tx = foe.x; ty = foe.y; }
  const lob = w.shots.find(s => s.k === "l" && w.b[s.o]?.tm !== b.tm && Math.hypot(s.x - b.x, s.y - b.y) < 130); if (lob && Math.random() < .7) { tx = b.x * 2 - lob.x + 1; ty = b.y * 2 - lob.y; }
  let a = Math.atan2(ty - b.y, tx - b.x);
  for (const o of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9]) { const x = b.x + Math.cos(a + o) * 95, y = b.y + Math.sin(a + o) * 95; if (!inWall(x, y, R * .8) && x > R && y > R && x < W - R && y < H - R) { a += o; break; } }
  setInput(w, id, Math.cos(a), Math.sin(a));
  if (b.kc <= 0 && foe && Math.random() < skill * .5) { const far = b.f === "bottle" ? 300 : b.f === "wok" ? 330 : 210; if (fd < far && (b.f !== "chop" || b.hp < 60 || b.am < 1)) { const [a, d] = skillAim(b, [foe], b.mx, b.my); cast(w, id, a, d); } }
  const sup = b.sc >= 1 && foe && fd < (F.arc ? 170 : F.range * .8);
  if (foe && (sup || fd < F.range * (F.arc ? 1.02 : .95)) && (F.lob || sees(b.x, b.y, foe.x, foe.y)) && Math.random() < skill) {
    const [a, d] = autoAim(b, [foe], sup); fire(w, id, a + (Math.random() - .5) * .3, d, 0, sup);
  }
}
