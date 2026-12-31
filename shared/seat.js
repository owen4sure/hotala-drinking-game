// 搶板凳。音樂停才決定椅子位置，坐滿後保留現場。
import { setInput, walk, use, SEAT_MAP, SPEED, R, W, H } from "./arena.js";
import { runners, run, row, alive, done } from "./tag.js";
export { alive, done };
export const SIT = 52, MAXT = 64;
const r = Math.round, r2 = v => r(v * 100) / 100;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function newSeat(list, teams, map = 0, rnd = Math.random) {
  map = SEAT_MAP;
  const b = runners(list, teams, map, rnd);
  for (const p of Object.values(b)) Object.assign(p, { sit: 0, sits: 0, rd: 99 });
  const w = { t: 0, left: MAXT, map, b, teams, st: [], pause: 0, round: 0, seq: 1, ev: [], end: 0, rnd };
  play(w, alive(w)); return w;
}
function play(w, L) {
  // 首輪保留原本的喝酒人數，之後約六成晉級。
  w.cut = w.round ? L.length-Math.round(L.length*.6) : L.length>=10 ? 2 : 1;
  w.last = null;
  w.ph = "go"; w.round++; w.st = [];
  w.pt = 4.3+w.rnd()*1.8;
  // 決賽兩人本來就夠近，沿用站位，避免換輪瞬移。
  if (w.round>1 && (L.length!==2 || dist(L[0],L[1])>540)) {
    const start=w.rnd()*6.283;
    L.forEach((b,i)=>{
      const a=start+i*2*Math.PI/L.length, radius=L.length>5 ? 490 : 330;
      Object.assign(b,{x:W/2+radius*Math.cos(a),y:H/2+radius*Math.sin(a),mx:0,my:0,vx:0,vy:0});
    });
  }
  for (const b of L) { b.mx=b.my=b.sit=b.lead=0; b.hit=null; }
  w.ev.push(["go", w.round]);
}
function chair(w, p) {
  w.st.push({ i: w.seq++, x: p.x, y: p.y, by: null, z: 0 });
}
function place(w, L, count) {
  // 最近的兩人共搶垂直平分線上的一張椅子。其餘人盡量維持相同的最近距離。
  const pairs = [];
  let closest = Infinity;
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const d = dist(L[i], L[j]);
    closest = Math.min(closest,d);
    pairs.push([L[i],L[j],d]);
  }
  // 一幀腳程內算等距，不看出生順序。
  const ties = pairs.filter(p => p[2] <= closest + SPEED / 30);
  let [a,b,gap] = ties[Math.floor((w.tie || w.rnd)() * ties.length)];
  const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  const radius = Math.max(158, gap / 2), angle = gap ? Math.atan2(a.y - b.y, a.x - b.x) + Math.PI / 2 : w.rnd() * 6.283;
  const offset = L.length === 2 ? 160 + w.rnd() * 96 : Math.sqrt(radius ** 2 - (gap / 2) ** 2);
  const inside = p => p.x >= R && p.x <= W - R && p.y >= R && p.y <= H - R;
  let best = { x, y }, score = gap / 2;
  const sign = w.rnd() < .5 ? -1 : 1;
  for (const k of [sign, -sign]) {
    const p = { x: x + Math.cos(angle) * offset * k, y: y + Math.sin(angle) * offset * k };
    const d = Math.min(...L.map(o => dist(o, p)));
    if (inside(p) && d > score) { best = p; score = d; if (L.length===2) break; }
  }
  // 兩人在角落重疊時，垂直平分線的兩端可能都在場外。
  if (score<SIT+R) {
    for (let i=0;i<24;i++) {
      const t=angle+i*Math.PI/12;
      const p={x:x+radius*Math.cos(t),y:y+radius*Math.sin(t)};
      if (!inside(p)) continue;
      const d=Math.min(...L.map(o=>dist(o,p)));
      if (d>score) { best=p; score=d; }
    }
  }
  chair(w, best);
  while (w.st.length < count) {
    let far = -1;
    for (const o of L) {
      const d = Math.min(...w.st.map(s => dist(s, o)));
      if (d > far) { far = d; a = o; }
    }
    let cost = Infinity;
    const start = w.rnd() * 6.283;
    for (let i = 0; i < 90; i++) {
      const t = start + i * 2.4, q = i < 40 ? radius : radius * (.65 + (i - 40) / 40);
      const p = { x: a.x + Math.cos(t) * q, y: a.y + Math.sin(t) * q };
      if (!inside(p)) continue;
      const spacing = Math.min(...w.st.map(s => dist(p, s))), near = Math.min(...L.map(o => dist(p, o)));
      const penalty = Math.abs(q - radius) + Math.max(0, radius - near) * 3 + Math.max(0, 120 - spacing) * 5;
      if (penalty < cost) { best = p; cost = penalty; }
      if (cost < 1e-6) break;
    }
    chair(w, best);
  }
}
function judge(w, L) {
  for (const b of L) if (!b.sit) {
    b.rd = w.round; b.misses++; b.hp = 0; b.down = Infinity;
    w.ev.push(["lose", b.id, r(b.x), r(b.y), 1]);
  }
  const next = alive(w);
  const same = w.teams && next.length && next.every(b=>b.tm===next[0].tm);
  if (!w.left || !w.suspended && (next.length <= 1 || same)) { w.left = 0; w.end = .001; return; }
  w.pause = 1.4;
}
// 音樂停的消息晚到，起跑也晚到。照那支手機的延遲從轉向那一刻補走，跟他畫面上同一個位置。
// 不會早於音樂停，最多補 0.4 秒。
export const LEAD = .4;
// 先碰到的先記時間。補走的人要等他的轉向都到齊才算坐下，沒真的走到就作廢。
function touch(w, b, t) {
  if (b.hit) return;
  let d = 1;
  for (const s of w.st) if (!s.by) {
    const q = Math.hypot((b.x - s.x) / SIT, (b.y - s.y) / 43);
    if (q < d) { d = q; b.hit = { i: s.i, t }; }
  }
  if (b.hit) b.hit.tie = (w.tie || w.rnd)();
}
export function input(w, id, mx, my, n, ms) {
  const b = w.b[id]; if (!b) return;
  const lag = w.ph === "sit" && b.hs?.length && !b.sit && !b.down && !w.pause && !w.end && ms > 0 ? Math.min(LEAD, ms / 1000, w.t - w.halt) : 0;
  b.lead = Math.max(0, lag);
  if (lag <= 0) return setInput(w, id, mx, my, n);
  const t = w.t - lag, h = b.hs; let i = h.length - 1; while (i && h[i][0] > t) i--;
  const p = h[i], q = h[i + 1] || p, k = q[0] > p[0] ? Math.min(1, Math.max(0, (t - p[0]) / (q[0] - p[0]))) : 0;
  b.x = p[1] + (q[1] - p[1]) * k; b.y = p[2] + (q[2] - p[2]) * k;
  h.length = i + 1; h.push([t, b.x, b.y]);
  setInput(w, id, mx, my, n); use(w.map);
  if (b.hit?.t > t) b.hit = null;
  for (let r = lag; r > 1e-6;) { const dt = Math.min(r, 1 / 30); walk(b, dt); r -= dt; h.push([w.t - r, b.x, b.y]); touch(w, b, w.t - r); }
  b.nt = lag;
}
export function step(w, dt) {
  if (w.pause>0 && !w.end) {
    w.pause=Math.max(0,w.pause-dt);
    if (!w.pause) play(w,alive(w));
    return;
  }
  const L = run(w, dt); if (!L) return;
  if (L.length < 2 && w.suspended) return;
  if (L.length < 2) { w.left = 0; w.end = .001; return; }
  w.pt -= dt;
  const count = Math.max(1, L.length - w.cut);
  if (w.ph === "go") {
    for (const b of L) b.sit = 0;
    if (w.pt > 0) return;
    w.ph = "sit"; w.halt = w.t;
    for (const b of L) b.hs = [[w.t, b.x, b.y]];
    w.pt = 6.6;
    place(w, L, count);
    w.ev.push(["stop", count]);
    return;
  }
  for (const b of L) if (b.hs) { b.hs.push([w.t, b.x, b.y]); if (b.hs.length > 40) b.hs.shift(); }
  // 斷線的座位取消。回來時留住別人已坐好的位置。
  for (const b of L) if (b.sit && !w.st.some(s => s.by === b.id)) b.sit = 0;
  w.st = w.st.filter(s => !s.by || w.b[s.by]);
  if (w.st.length > count) {
    const taken = w.st.filter(s => s.by);
    w.st = taken.concat(w.st.filter(s => !s.by).slice(0, Math.max(0, count - taken.length)));
  }
  if (w.st.length < count) place(w, L, count);
  const wait = new Set(), last = w.pt <= 0 || !w.left;
  for (const b of L) if (!b.sit) {
    if (b.hit && !w.st.some(s => s.i === b.hit.i && !s.by)) b.hit = null;
    touch(w, b, w.t);
  }
  // 先碰到的先坐，同幀踏入即抽籤，避免浮點距離偏袒固定座位。
  for (const b of L.filter(b => b.hit && !b.sit).sort((a, b) => a.hit.t - b.hit.t || a.hit.tie - b.hit.tie)) {
    const s = w.st.find(s => s.i === b.hit.i);
    if (s.by || wait.has(s)) continue;
    if (!last && w.t - b.hit.t < b.lead - 1e-6) { wait.add(s); continue; }
    w.last = s; s.by = b.id; Object.assign(b, { sit: s.i, x: s.x, y: s.y, vx: 0, vy: 0 });
    b.sits++; w.ev.push(["sit", b.id, r(s.x), r(s.y)]);
  }
  if (w.st.every(s => s.by) || w.pt <= 0 || !w.left) judge(w, L);
}
export function snap(w) {
  const e = w.ev; w.ev = [];
  return { l: r2(w.left), until:r2(Math.max(0,w.pt)), sec:w.ph==="sit" ? Math.ceil(Math.max(0,w.pt)) : 0, cut:w.cut,
    ...(w.pause || w.end ? { pause:1, last:w.last?.by } : {}), p: w.ph, r: w.round, sits:Object.fromEntries(Object.values(w.b).map(b=>[b.id,b.sits])), s: w.st.map(s => [s.i, r(s.x), r(s.y), 0, s.by ? 1 : 0, r2(s.z)]), b: Object.values(w.b).map(b => row(b)), e };
}
export function result(w) {
  return Object.values(w.b).map(({ id, f, tm, hp, misses, rd, sits }) => ({ id, f, tm, hp, misses, rd, sits })).sort((a, b) => b.rd - a.rd);
}
export function bot(w, id, dt) {
  const b = w.b[id]; if (!b || b.down || b.sit || w.pause || w.end) return;
  if (w.ph === "sit" && b.go !== w.round) {
    // 空椅多時多留一點選位時間。
    b.go = w.round;
    const choice = w.st.length>1 ? Math.min(.64,.42+w.st.length*.04) : .26;
    b.th = choice + Math.max(0,w.round-3)*.02 + w.rnd()*.35;
    return setInput(w, id, 0, 0);
  }
  if ((b.th -= dt) > 0) return;
  b.th = .12 + w.rnd() * .14;
  if (w.ph === "go") {
    if (Math.hypot(b.x-W/2,b.y-H/2)>480) return setInput(w,id,W/2-b.x,H/2-b.y);
    const a = w.t * .7 + b.sd;
    return setInput(w, id, Math.cos(a) * .7, Math.sin(a) * .7);
  }
  let t, d = Infinity;
  for (const s of w.st) {
    if (s.by) continue;
    const q = dist(s, b);
    if (q < d) { d = q; t = s; }
  }
  if (t) setInput(w, id, t.x - b.x, t.y - b.y);
}
