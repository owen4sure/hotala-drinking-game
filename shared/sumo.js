// 碰杯相撲。桌心為原點，手機與伺服器共用滑行和碰杯判定。
export const R = 34, FRIC = 3.1, MATCH = 30, LAST = 15, V0 = 300, V1 = 960, DT = 1 / 60;
const speeds = w => w.n===2 ? [465,690] : [V0,V1];
const rest = (w,p) => w.n===2 ? .64 : .28+.22*p;
export const score = b => b.ko - b.misses;
export const ready = b => !!b && !b.ghost && !b.down && b.wait <= .0005 && Math.hypot(b.vx,b.vy) <= 210;
export function tableR(n, left) {
  const radius = n < 3 ? 178 : 265 + Math.min(12, n) * 17;
  return left >= LAST ? radius : radius * (.65 + .35 * Math.max(0, left) / LAST);
}
export const done = w => w.end >= 2;
export function newRing(list, seed = Math.random) {
  const w = { left: MATCH, end: 0, n: list.length, b: {}, ev: [], rnd: seed };
  const r = tableR(w.n, MATCH) * (w.n===2 ? .54 : .72);
  list.forEach(({id, tm}, i) => {
    const a = i / w.n * Math.PI * 2 + (w.n===2 ? 0 : Math.PI / 2);
    w.b[id] = { id, tm: tm ?? i, x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, down: 0, safe: 0, wait: 0, misses: 0, ko: 0, self: 0, out: 0, by: null, n: 0, th: (w.n===2 ? .33 : .5) + seed() * .55 };
  });
  return w;
}
// 小步走位和衝撞分開，衝撞慣性未退前不能煞停。
export function walk(w,id,x=0,y=0) {
  const b=w.b[id], d=Math.max(1,Math.hypot(x,y));
  if(!b || !Number.isFinite(d)) return;
  b.mx=x/d; b.my=y/d; b.inputAge=0;
  if(x || y) w.started=true;
}
export function dash(w, id, a, p, n = 0) {
  const b = w.b[id];
  if (!b || b.down || !w.left || done(w) || !Number.isFinite(a) || !Number.isFinite(p) || n && n <= b.n) return false;
  if (n) b.n = n;
  if (!ready(b)) return false;
  p = Math.max(0, Math.min(1, p));
  const [base,top]=speeds(w);
  const v = base + (top-base) * p;
  b.walking = false; b.slideAge = 0; w.started = true;
  b.wait = rest(w,p);
  b.safe = 0;
  b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.by = null;
  w.ev.push(["go", id, +a.toFixed(2), +p.toFixed(2)]);
  return true;
}
// 手機只預測移動，落桌和回場以伺服器為準。
export function step(w, dt, live = true) {
  if (!w.left) { if (live) w.end += dt; return; }
  const all = Object.values(w.b).filter(b => !b.ghost);
  for (const b of all) {
    b.wait = Math.max(0, b.wait - dt);
    b.safe = Math.max(0, b.safe - dt);
    if (w.started) b.slideAge = (b.slideAge || 0) + dt;
    if (!live || !b.down || (b.down -= dt) > 1e-6) continue;
    const radius = tableR(w.n, w.left) - R - 8;
    let best = -1;
    for (let i = 0; i < 24; i++) {
      const r = radius * (i < 12 ? .68 : .38);
      const a = i * Math.PI / 6 + w.left, x = Math.cos(a)*r, y = Math.sin(a)*r;
      let d = Infinity;
      for (const o of all) if (!o.down && o !== b) d = Math.min(d,(x-o.x)**2+(y-o.y)**2);
      const score = Math.min(d, 155*155) + w.rnd();
      if (score > best) { best = score; b.x = x; b.y = y; }
    }
    b.down = b.wait = 0; b.safe = .4; b.by = null; b.th = b.safe + w.rnd() * .26;
    w.ev.push(["up", b.id]);
  }
  // 單挑同分就繼續縮桌，直到第一杯落桌。
  if (w.extra) w.extra += dt;
  else w.left = w.left<=dt+1e-8 ? 0 : w.left-dt;
  const L = all.filter(b => !b.down), f = Math.exp(-FRIC * dt);
  for (const b of L) {
    // 久未修正方向的杯子順桌面向外滑，仍可隨時滑回來。
    if (b.mx || b.my || b.walking) {
      b.inputAge+=dt;
      if (b.inputAge>1) b.mx=b.my=0;
      if (ready(b)) {
        b.vx=b.mx*154; b.vy=b.my*154;
        b.walking=!!(b.mx || b.my);
        if (b.walking) { b.slideAge=0; b.by=null; }
      }
    }
    if (b.slideAge > 1.6 && !b.safe && !b.wait && Math.hypot(b.vx,b.vy)<210) {
      const d = Math.hypot(b.x,b.y) || 1, v = Math.min(205, (b.slideAge-1.6)*260);
      b.vx = (b.x || .001) / d * v; b.vy = b.y / d * v; b.by=null;
    }
    b.x += b.vx * (1 - f) / FRIC; b.y += b.vy * (1 - f) / FRIC;
    b.vx *= f; b.vy *= f;
  }
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (a.safe || b.safe || d >= 2 * R) continue;
    const nx = d ? dx / d : 1, ny = d ? dy / d : 0, shift = R - d / 2;
    a.x -= nx * shift; a.y -= ny * shift; b.x += nx * shift; b.y += ny * shift;
    const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (v <= 0) continue;
    const impulse = v + Math.min(130, v * .34);
    a.vx -= impulse * nx; a.vy -= impulse * ny; b.vx += impulse * nx; b.vy += impulse * ny;
    if (v > 60) {
      a.walking=b.walking=false;
      a.wait = b.wait = .23;
      if (!live) { w.touch?.(a, b, v); continue; }
      a.by = b.id; b.by = a.id;
      w.ev.push(["hit", a.id, b.id, Math.round((a.x + b.x) / 2), Math.round((a.y + b.y) / 2), Math.round(v)]);
    }
  }
  if (!live) return;
  const edge = edgeOf(w);
  if (w.extra && L.length===2) {
    const diff=Math.hypot(L[1].x,L[1].y)-Math.hypot(L[0].x,L[0].y);
    if (diff>1e-7 || Math.abs(diff)<=1e-7 && w.rnd()<.5) L.reverse();
  }
  for (const b of L) {
    if (Math.hypot(b.x, b.y) <= edge) continue;
    const k = b.by != null && Math.hypot(b.vx, b.vy) > 18 && w.b[b.by];
    b.down = .5; if (!w.cover?.has(k?.id)) b.misses++; b.out = +(MATCH - w.left).toFixed(3);
    if (k && k.tm !== b.tm) k.ko++;
    else if (!k) b.self++;
    // 出界位置取整可能被捨回桌內。
    w.ev.push(["out", b.id, k ? k.id : null, b.x, b.y, Math.round(b.vx), Math.round(b.vy)]);
    b.vx = b.vy = 0;
    if (w.extra) { w.left=0; break; }
  }
  if (!w.extra && !w.left && w.started && all.length===2 && w.n===2 && score(all[0])===score(all[1])) {
    w.extra=DT; w.left=.05;
  }
}
export const edgeOf = w => Math.max(1,tableR(w.n,w.left)-Math.max(0,(w.extra||0)-.6)*65);
const q1 = v => Math.round(v * 10) / 10;
// 第 8 格是淨分。手機還需要第 7 格的冷卻時間，才能和伺服器同時接受下一滑。
export function snap(w) {
  const e = w.ev; w.ev = [];
  return { cd: 0, tb: w.extra || 0, l: +w.left.toFixed(3), n: w.n, i: null, end: w.end,
    b: Object.values(w.b).map(b => {
      const row=[b.id, q1(b.x), q1(b.y), q1(b.vx), q1(b.vy), +!!b.down, +b.safe.toFixed(3), +b.wait.toFixed(3), score(b), b.ko, b.n, b.misses, b.tm, b.out, b.self, q1(b.slideAge || 0)];
      row.push(Math.round((b.mx||0)*1000)/1000,Math.round((b.my||0)*1000)/1000,+!!b.walking);
      return row;
    }), e };
}
export const load = m => ({ left: m.l, extra:m.tb, started:m.b.some(q=>q[15]>0), n: m.n, end: m.end, ev: [],
  b: Object.fromEntries(m.b.map(q => [q[0], { id: q[0], ghost: m.ghosts?.includes(q[0]), x: q[1], y: q[2], vx: q[3], vy: q[4], down: q[5], safe: q[6], wait: q[7], slideAge:q[15] || 0, mx:q[16]||0, my:q[17]||0, walking:q[18], inputAge:0, self: q[14] ?? (q[9] - q[8]), misses: q[11], ko: q[9], n: q[10], tm: q[12], out: q[13] || 0 }])) });
export const result = w => Object.values(w.b).map(b => ({ id: b.id, pt: score(b), self: b.self, misses: b.misses, ko: b.ko, out: b.out, tm: b.tm }))
  .sort((a, b) => b.pt - a.pt);
// 遠處靠近，近處用力撞。靠桌沿先回身，避免一滑出界。
export function bot(w, id, dt, skill = .5) {
  const b = w.b[id];
  if (!b || b.down || !w.left || (b.th -= dt) > 0 || !ready(b)) return;
  const T = tableR(w.n, w.left), me = Math.hypot(b.x, b.y);
  let target, best = Infinity;
  for (const o of Object.values(w.b)) {
    if (o.down || o.safe || o.tm === b.tm) continue;
    const d = Math.hypot(o.x - b.x, o.y - b.y);
    if (d < best) { best = d; target = o; }
  }
  if (!target && me < T * .75) return;
  b.th = w.n === 2 ? .49 + w.rnd() * .21 : .60 + w.rnd() * .26;
  const back = !target || me > T * .84 && best > 160;
  const x = (back ? 0 : target.x + target.vx * .12) - b.x;
  const y = (back ? 0 : target.y + target.vy * .12) - b.y;
  const a = Math.atan2(y,x) + (w.rnd() - .5) * ((w.n===2 ? 1.54 : 1.5) * (1-skill) + .08);
  const reach = back ? me * .8 : best > 340 ? 240 : 240 + 65*skill;
  const along = b.x * Math.cos(a) + b.y * Math.sin(a);
  const edge = Math.sqrt(Math.max(0, along*along + T*T - me*me)) - along;
  const distance = Math.min(reach, edge * .88 + (best < 210 ? 160*skill : 0));
  const [base,top]=speeds(w);
  dash(w, id, a, (distance * FRIC - base) / (top - base));
}
