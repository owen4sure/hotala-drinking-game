// 搶板凳：音樂放著的時候大家亂走，音樂一停板凳從天上掉下來，永遠少幾張。沒坐到的人少一條命。
// 走位和大亂鬥共用同一個 walk，所以手機端的預測也共用
import { walk, use, inWall, setInput, R, W, H } from "./arena.js";
import { footDistance, TOUCH } from "./tag.js";
export const SIT = 52, FALL = .7, DASH = .17, DASH_CD = 2.2, GHOST_CD = 6, GRAB = 9, REST = 1.7, MAXT = 170;
const r0 = Math.round, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, up = b => !(b.down > 0);
export const alive = w => Object.values(w.b).filter(up);
const sides = w => new Set(alive(w).map(b => b.tm)).size;
export const done = w => w.end > 1.6 || w.left <= 0;
// 一次少幾張：人多就多拿掉幾張，不然要玩很久
export const cut = n => n >= 10 ? 3 : n >= 6 ? 2 : 1;
export function newSeat(list, teams, map = 0, rnd = Math.random) {
  const n = list.length, w = { t: 0, left: MAXT, map, teams: !!teams, b: {}, st: [], ph: "go", pt: 0, round: 0, seq: 1, ev: [], out: [], lives: n <= 3 ? 2 : 1, end: 0, rnd }; use(map);
  list.forEach((p, i) => { const a = i / n * Math.PI * 2 + .4, q = n <= 6 ? 300 : 520; let x = W / 2 + Math.cos(a) * q, y = H / 2 + Math.sin(a) * q; for (let k = 0; k < 30 && inWall(x, y, R + 6); k++) { x += (W / 2 - x) * .06; y += (H / 2 - y) * .06; } w.b[p.id] = { id: p.id, f: p.f, tm: teams ? p.tm : i, x, y, a: a + Math.PI, down: 0, hp: w.lives, sit: 0, stun: 0, dc: 0, cd: 0, mx: 0, my: 0, vx: 0, vy: 0, kx: 0, ky: 0, dash: 0, da: 0, spin: 0, fast: 0, n: 0, nt: 0, bonk: 0, hurt: 0, first: 0, crack: 0, scare: 0, sits: 0, rd: 0, boo: 0, hit: 0, th: rnd() * .3, sd: rnd() * 9 }; });
  play(w); return w;
}
function play(w) { w.ph = "go"; w.round++; w.pt = 2.6 + w.rnd() * 3.6; w.fake = w.round > 1 && w.rnd() < .4 ? 1 + w.rnd() * (w.pt - 1.6) : 0; w.st = []; for (const b of Object.values(w.b)) if (b.sit) { b.sit = 0; b.stun = 0; } w.ev.push(["go", w.round]); }
function drop(w) {
  const L = alive(w), n = Math.max(1, L.length - cut(L.length)), bad = w.round < 2 ? 0 : L.length >= 7 ? 2 : 1, far = n > 5 ? 560 : 420; w.ph = "sit"; w.pt = GRAB; w.first = 0;
  for (let i = 0; i < n + bad; i++) { let best = null, bs = -1; for (let k = 0; k < 40; k++) { const a = w.rnd() * 6.283, q = Math.sqrt(w.rnd()) * far, x = W / 2 + Math.cos(a) * q, y = H / 2 + Math.sin(a) * q; if (inWall(x, y, R + 22) || x < 90 || y < 90 || x > W - 90 || y > H - 90) continue; const s = Math.min(170, ...w.st.map(t => Math.hypot(t.x - x, t.y - y))) + Math.min(130, ...L.map(b => Math.hypot(b.x - x, b.y - y))); if (s > bs) { bs = s; best = [x, y]; } if (s >= 300) break; } best ||= [W / 2, H / 2]; w.st.push({ i: w.seq++, x: best[0], y: best[1], bad: i >= n ? 1 : 0, by: null, z: FALL + i * .04 }); }
  for (const b of Object.values(w.b)) if (!up(b)) b.dc = 0;
  w.ev.push(["stop", n]);
}
export function dash(w, id, a) { const b = w.b[id]; if (!b || b.dc > 0 || b.stun > 0 || b.sit || !Number.isFinite(a) || w.end) return false; b.dash = DASH; b.da = a; b.dc = up(b) ? DASH_CD : GHOST_CD; b.hit = up(b) ? .24 : 0; b.boo = up(b) ? 0 : .4; w.ev.push(["dash", id, r2(a)]); return true; }
function judge(w) {
  const L = alive(w), lost = L.filter(b => !b.sit); w.ph = "rest"; w.pt = REST; if (lost.length === L.length) return w.ev.push(["none"]); // 一個都沒坐：重來
  for (const b of lost) { b.hp--; const dead = b.hp <= 0; b.rd = w.round; if (dead) { b.down = 1; b.vx = b.vy = b.kx = b.ky = b.stun = 0; w.out.unshift(b.id); } w.ev.push(["lose", b.id, r0(b.x), r0(b.y), dead ? 1 : 0]); }
}
export function step(w, dt) {
  use(w.map); w.t += dt; w.left -= dt; const over = w.end || sides(w) < 2; if (over) { w.end += dt; for (const b of Object.values(w.b)) if (!b.sit) walk(b, dt); return; }
  const L = alive(w), order = [...L].sort(() => w.rnd() - .5);
  for (const b of Object.values(w.b)) { b.nt += dt; b.dc = Math.max(0, b.dc - dt); if (b.sit) continue; if (b.stun > 0) b.stun = Math.max(0, b.stun - dt); walk(b, dt); if (Math.hypot(b.vx, b.vy) > 30) b.a = Math.atan2(b.vy, b.vx); }
  // 衝刺撞到人會把他推開；坐著的人推不動
  for (const b of L) { if (!(b.hit > 0)) continue; b.hit -= dt; const o = L.find(o => o !== b && o.tm !== b.tm && !o.sit && !(o.stun > 0) && footDistance(o, b) < TOUCH); if (o) { const d = Math.atan2(o.y - b.y, o.x - b.x); b.hit = 0; b.dash = 0; b.bonk++; o.hurt++; o.rival = b.id; o.stun = .5; o.dash = 0; o.kx = Math.cos(d) * 640; o.ky = Math.sin(d) * 640; w.ev.push(["bonk", b.id, o.id, b.x, b.y, o.x, o.y]); } }
  for (const b of Object.values(w.b)) { if (up(b) || !(b.boo > 0)) continue; b.boo -= dt; const o = L.find(o => o.tm !== b.tm && !o.sit && !(o.stun > 0) && footDistance(o, b) < TOUCH); if (o) { o.stun = .55; b.boo = 0; b.scare++; w.ev.push(["boo", b.id, o.id]); } }
  w.pt -= dt;
  if (w.ph === "go") { if (w.fake && w.pt < w.fake) { w.fake = 0; w.ev.push(["fake"]); } if (w.pt <= 0) drop(w); }
  else if (w.ph === "sit") {
    for (const s of w.st) {
      if (s.z > 0) { s.z = Math.max(0, s.z - dt); continue; } if (s.by || s.gone) continue;
      let t = null, d = SIT; for (const b of order) { if (b.sit || b.stun > 0) continue; const q = Math.hypot(b.x - s.x, (b.y - s.y) * SIT / 43); if (q < d) { d = q; t = b; } } if (!t) continue;
      if (s.bad) { s.gone = 1; t.stun = .9; t.dash = 0; t.crack++; w.ev.push(["crack", t.id, r0(s.x), r0(s.y)]); continue; }
      s.by = t.id; Object.assign(t, { sit: s.i, x: s.x, y: s.y, vx: 0, vy: 0, kx: 0, ky: 0, dash: 0, hit: 0, stun: 0 }); t.sits++; if (!w.first) { w.first = 1; t.first++; } w.ev.push(["sit", t.id, r0(s.x), r0(s.y)]);
    }
    w.st = w.st.filter(s => !s.gone); if (!w.st.some(s => !s.bad && !s.by) || w.pt <= 0) judge(w);
  } else if (w.pt <= 0) play(w);
}
// 一列和大亂鬥同樣的位置，Walker 才能直接用。4 剩幾條命，13 衝刺冷卻，14 坐著，19 暈
export function snap(w) {
  const e = w.ev; w.ev = []; return { l: r2(w.left), p: w.ph, r: w.round, s: w.st.map(s => [s.i, r0(s.x), r0(s.y), s.bad, s.by ? 1 : 0, r2(s.z)]), b: Object.values(w.b).map(b => [b.id, r1(b.x), r1(b.y), r2(b.a), b.hp, 0, b.down, 0, 0, b.f, b.tm, b.n, +b.nt.toFixed(3), r2(b.dc), b.sit ? 1 : 0, 0, 0, 0, 0, r2(b.stun)]), e };
}
export function result(w) { const L = alive(w).sort((a, b) => b.hp - a.hp || b.sits - a.sits).map(b => b.id); return [...L, ...w.out].map(id => { const b = w.b[id]; return { id, f: b.f, tm: b.tm, hp: Math.max(0, b.hp), rd: up(b) ? 99 : b.rd, bonk: b.bonk, hurt: b.hurt, first: b.first, crack: b.crack, scare: b.scare, sits: b.sits }; }); }
// 電腦：音樂放著就繞圈，停了愣一下再跑向最近的空板凳，偶爾會看走眼坐到壞的
export function bot(w, id, dt, skill = .55) {
  use(w.map); const b = w.b[id]; if (!b || b.sit || (b.th -= dt) > 0) return; b.th = .13 + w.rnd() * .2; let tx, ty, v = .75; const foes = alive(w).filter(o => o.tm !== b.tm && !o.sit);
  if (w.ph !== "sit") { const s = w.t * .7 + b.sd; tx = W / 2 + Math.cos(s) * 300 - b.x; ty = H / 2 + Math.sin(s * 1.2) * 300 - b.y; b.go = 0; }
  else if (up(b)) {
    if (b.go !== w.round) { b.go = w.round; b.th = .25 + w.rnd() * .55; b.blind = w.rnd() < .22; return; }
    let t = null, d = 1e9; for (const s of w.st) { if (s.by || s.bad && !b.blind) continue; const q = Math.hypot(s.x - b.x, s.y - b.y); if (q < d) { d = q; t = s; } } if (!t) { const o = foes[0]; tx = o ? o.x - b.x : 0; ty = o ? o.y - b.y : 0; } else { tx = t.x - b.x; ty = t.y - b.y; v = Math.min(.95, d / 60 + .2); if (d > 120 && d < 330 && b.dc <= 0 && w.rnd() < skill * .35) dash(w, id, Math.atan2(ty, tx) + (w.rnd() - .5) * .25); }
  }
  if (tx === undefined || !up(b) || w.ph === "go") { const o = foes.find(o => o.id === b.rival) || foes[Math.floor(b.sd * 7) % (foes.length || 1)], d = o ? Math.hypot(o.x - b.x, o.y - b.y) : 1e9; if (!up(b) && o && b.dc <= 1) { tx = o.x - b.x; ty = o.y - b.y; } tx ??= W / 2 - b.x; ty ??= H / 2 - b.y; if (d < 160 && b.dc <= 0 && w.rnd() < (up(b) ? .1 : .25)) dash(w, id, Math.atan2(o.y - b.y, o.x - b.x)); }
  const A0 = Math.atan2(ty, tx) + (w.rnd() - .5) * .25; let a = A0; for (const o of [0, .55, -.55, 1.1, -1.1, 1.7, -1.7, 2.4, -2.4]) { const x = b.x + Math.cos(A0 + o) * 90, y = b.y + Math.sin(A0 + o) * 90; if (!inWall(x, y, R * .8) && x > R && y > R && x < W - R && y < H - R) { a = A0 + o; break; } }
  setInput(w, id, Math.cos(a) * v, Math.sin(a) * v);
}
