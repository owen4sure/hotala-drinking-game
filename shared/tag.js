// 鞭炮鬼抓人：身上有鞭炮的人碰到別人就能丟過去，爆炸時還拿著的人少一條命。
// 走位和大亂鬥共用同一個 walk，所以手機端的預測也共用
import { walk, use, inWall, setInput, R, W, H } from "./arena.js";
export const TOUCH = 74, BLAST = 210, DASH = .17, DASH_CD = 2.6, CALM = 1.3, GHOST_CD = 4.5, MAXT = 150;
// 腳圈半徑為 37、30，兩人腳圈的垂直偏移相同。
export const footDistance = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * TOUCH / 60);
const r0 = Math.round, r2 = v => Math.round(v * 100) / 100, up = b => !(b.down > 0);
export function newTag(list, teams, map = 0, rnd = Math.random) {
  const n = list.length, w = { t: 0, left: MAXT, map, teams: !!teams, b: {}, bombs: [], calm: 1.2, round: 0, ev: [], out: [], lives: n <= 4 ? 2 : 1, end: 0, rnd };
  list.forEach((p, i) => { const a = i / n * Math.PI * 2 + .4, q = n <= 6 ? 330 : 560; let x = W / 2 + Math.cos(a) * q, y = H / 2 + Math.sin(a) * q; use(map); for (let k = 0; k < 30 && inWall(x, y, R + 6); k++) { x += (W / 2 - x) * .06; y += (H / 2 - y) * .06; } w.b[p.id] = { id: p.id, f: p.f, tm: teams ? p.tm : i, x, y, a: a + Math.PI, down: 0, safe: 0, hp: w.lives, hold: 0, stun: 0, dc: 0, cd: 0, mx: 0, my: 0, vx: 0, vy: 0, kx: 0, ky: 0, dash: 0, da: 0, spin: 0, fast: 0, n: 0, nt: 0, pass: 0, time: 0, near: 0, scare: 0, boo: 0, th: rnd() * .3, sd: rnd() * 9 }; });
  return w;
}
export const alive = w => Object.values(w.b).filter(up);
const sides = w => new Set(alive(w).map(b => b.tm)).size;
export const done = w => w.end > 1.4 || w.left <= 0;
export function dash(w, id, a) { const b = w.b[id]; if (!b || b.dc > 0 || b.stun > 0 || !Number.isFinite(a) || w.end) return false; b.dash = DASH; b.da = a; b.dc = up(b) ? DASH_CD : GHOST_CD; b.boo = up(b) ? 0 : .4; w.ev.push(["dash", id, r2(a)]); return true; }
function give(w, b, m) { b.hold = 1; m.id = b.id; }
export function step(w, dt) {
  use(w.map); w.t += dt; w.left -= dt; if (w.end || sides(w) < 2) { w.end += dt; for (const b of alive(w)) walk(b, dt); return; }
  for (const b of alive(w)) { b.nt += dt; b.dc = Math.max(0, b.dc - dt); b.safe = Math.max(0, b.safe - dt); walk(b, dt); if (b.stun > 0) b.stun -= dt; if (Math.hypot(b.vx, b.vy) > 30) b.a = Math.atan2(b.vy, b.vx); if (b.hold) b.time += dt; }
  const L = alive(w);
  // 出局的人變成鬼：繼續飄，衝到誰誰就嚇一跳慢下來
  for (const b of Object.values(w.b)) { if (up(b)) continue; b.nt += dt; b.dc = Math.max(0, b.dc - dt); walk(b, dt); if (!(b.boo > 0)) continue; b.boo -= dt; const o = L.find(o => o.safe <= 0 && o.stun <= 0 && footDistance(o, b) < TOUCH); if (o) { o.stun = .6; b.boo = 0; b.scare++; w.ev.push(["boo", b.id, o.id]); } }
  if (!w.bombs.length) {
    if ((w.calm -= dt) <= 0) { const n = L.length >= 10 ? 3 : L.length >= 7 ? 2 : 1; w.round++; const c = [...L].sort((a, b) => (a.last || 0) - (b.last || 0) + (w.rnd() - .5) * 1.4); for (let i = 0; i < n; i++) { const T = Math.max(5, 8 - w.round * .4) + w.rnd() * 3.5, m = { T, left: T }; w.bombs.push(m); give(w, c[i], m); c[i].stun = .5; c[i].last = w.round; w.ev.push(["lit", c[i].id]); } }
    return;
  }
  for (const m of w.bombs) {
    const b = w.b[m.id]; m.left -= dt;
    if (m.left <= 0) {
      b.hold = 0; b.hp--; m.gone = 1; b.last = w.round + 1; const dead = b.hp <= 0; w.ev.push(["boom", b.id, r0(b.x), r0(b.y), dead ? 1 : 0]);
      for (const o of L) { if (o === b) continue; const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy) || 1; if (d < BLAST) { const k = 620 * (1 - d / BLAST * .6); o.kx += dx / d * k; o.ky += dy / d * k; } }
      if (dead) { b.down = 1; b.vx = b.vy = b.kx = b.ky = 0; w.out.unshift(b.id); } else { b.stun = .7; b.safe = 1; }
      continue;
    }
    if (b.stun > 0) continue;
    let t = null, td = TOUCH; for (const o of L) { if (o === b || o.tm === b.tm || o.hold || o.safe > 0 || !up(o)) continue; const d = footDistance(o, b); if (d < td) { td = d; t = o; } }
    if (t) { b.hold = 0; b.safe = .9; b.pass++; give(w, t, m); t.stun = .55; t.dash = 0; if (m.left < 1.1) { m.left = 1.1; b.near++; } w.ev.push(["pass", b.id, t.id, b.x, b.y, t.x, t.y]); }
  }
  if (w.bombs.some(m => m.gone)) { w.bombs = w.bombs.filter(m => !m.gone); if (!w.bombs.length) w.calm = CALM; }
}
// 一列和大亂鬥同樣的位置，Walker 才能直接用。4 剩幾條命，5 拿著鞭炮時引信剩幾成，13 衝刺冷卻，18 拿著，19 暈
export function snap(w) {
  const e = w.ev; w.ev = []; return { l: r2(w.left), c: r2(w.bombs.length ? 0 : Math.max(0, w.calm)), b: Object.values(w.b).map(b => { const m = b.hold && w.bombs.find(m => m.id === b.id); return [b.id, r0(b.x * 10) / 10, r0(b.y * 10) / 10, r2(b.a), b.hp, m ? r2(m.left / m.T) : 0, b.down, b.safe > 0 ? 1 : 0, 0, b.f, b.tm, b.n, +b.nt.toFixed(3), r2(b.dc), 0, 0, 0, 0, b.hold, r2(Math.max(0, b.stun))]; }), e };
}
export function result(w) { const L = alive(w).sort((a, b) => b.hp - a.hp).map(b => b.id); return [...L, ...w.out].map(id => { const b = w.b[id]; return { id, f: b.f, tm: b.tm, hp: Math.max(0, b.hp), pass: b.pass, time: r0(b.time * 10) / 10, near: b.near, scare: b.scare }; }); }
// 電腦：拿著就追最近的人，沒拿就躲遠一點，不會直直往牆角跑
export function bot(w, id, dt, skill = .55) {
  use(w.map); const b = w.b[id]; if (!b || (b.th -= dt) > 0) return; b.th = .13 + w.rnd() * .2; const foes = alive(w).filter(o => o.tm !== b.tm); let tx, ty, run = 0;
  if (!up(b)) { const s = w.t * .6 + b.sd, o = foes[Math.floor(b.sd * 7) % (foes.length || 1)]; tx = W / 2 + Math.cos(s) * 420 - b.x; ty = H / 2 + Math.sin(s * 1.4) * 420 - b.y; if (o && b.dc <= 0) { const d = Math.hypot(o.x - b.x, o.y - b.y); tx = o.x - b.x; ty = o.y - b.y; if (d < 150 && w.rnd() < .25) dash(w, id, Math.atan2(ty, tx)); } } else
  if (b.hold) { let t = null, d = 1e9; for (const o of foes) { if (o.hold || o.safe > .4) continue; const q = Math.hypot(o.x - b.x, o.y - b.y); if (q < d) { d = q; t = o; } } if (!t) return setInput(w, id, 0, 0); const k = Math.min(.5, d / 500); tx = t.x + t.vx * k - b.x; ty = t.y + t.vy * k - b.y; if (d < 210 && d > 95 && b.dc <= 0 && w.rnd() < skill * .5) dash(w, id, Math.atan2(ty, tx) + (w.rnd() - .5) * .3); }
  else { let hx = 0, hy = 0, near = 1e9; for (const o of foes) if (o.hold) { const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy) || 1; near = Math.min(near, d); hx += dx / d / d; hy += dy / d / d; } run = near < 470; if (run) { tx = hx * 4e4 + (W / 2 - b.x) * .16; ty = hy * 4e4 + (H / 2 - b.y) * .16; if (near < 130 && b.dc <= 0 && w.rnd() < skill * .4) dash(w, id, Math.atan2(ty, tx) + (w.rnd() - .5) * .8); } else { const s = w.t * .5 + b.sd; tx = W / 2 + Math.cos(s) * 380 - b.x; ty = H / 2 + Math.sin(s * 1.3) * 380 - b.y; } }
  const A0 = Math.atan2(ty, tx) + (w.rnd() - .5) * .3; let a = A0; for (const o of [0, .55, -.55, 1.1, -1.1, 1.7, -1.7, 2.4, -2.4]) { const x = b.x + Math.cos(A0 + o) * 100, y = b.y + Math.sin(A0 + o) * 100; if (!inWall(x, y, R * .8) && x > R && y > R && x < W - R && y < H - R) { a = A0 + o; break; } }
  const v = run || b.hold ? .92 : .6; setInput(w, id, Math.cos(a) * v, Math.sin(a) * v);
}
