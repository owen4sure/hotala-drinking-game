// 手忙腳亂的規則：每局抽八關。
// 座標用一塊 360×430 的檯面，中心是 0,0，手機大小不影響難度。
export const SW = 360, SH = 430, N = 8, OUTRO = .48;
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// 每種任務給的時間倍率：要看清楚再動手的給多一點
const LONG = { open: .85, pour: 1.2, fly: 1, freeze: .8, price: 1.15, fan: 1.1, swipe: .85, catch: 1.15, count: 1.35, wipe: 1.15, odd: 1.25, stop: 1.1 };
export const KINDS = Object.keys(LONG).filter(k=>k!=="freeze"), EASY = ["open", "fly", "fan", "swipe"];

export function newRush(seed, legacy = false, old = legacy, prior = false) {
  const pause = legacy ? .22 : OUTRO;
  let r = rng(old?seed:seed%7915);
  const mix = L => { for (let i = L.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } return L; }, int = n => r() * n | 0;
  const pool=old?Object.keys(LONG):KINDS;
  const a = EASY[int(EASY.length)], L = [a, ...mix(pool.filter(k => k !== a))].slice(0,old?12:N);
  if(!old) r=rng(seed);
  let at = 0;
  const T = L.map((k, i) => {
    const hard = i / (L.length - 1), len = (2.14 - i * .039) * LONG[k], q = { k, i, hard, len, at, ok: null, when: 0, p: 0 }; at = q.at + len + pause;
    if (k === "pour") { q.lo = .44 + r() * .34; q.hi = q.lo + .17 - hard * .05; q.v = .62 + hard * .26 + r()*.12; }
    if (k === "fly") { q.a = r() * 6.28; q.b = r() * 6.28; q.s = 1.5 + hard * 1.7; }
    if (k === "price") { const n = hard > .45 ? 4 : 3, S = new Set; while (S.size < n) S.add((6 + int(30)) * 10); q.n = [...S]; q.low = hard > .3 && r() < .5; q.want = q.n.indexOf(q.low ? Math.min(...q.n) : Math.max(...q.n)); q.d = mix([0, 1, 2, 3, 4]).slice(0, n); }
    if (k === "fan") q.need = Math.round(8 + hard * 2);
    if (k === "swipe") { q.dir = int(4); if (hard > .4) r(); }
    if (k === "catch") { q.x0 = (r() < .5 ? -1 : 1) * 120; q.x1 = (r()<.5?-1:1) * (56+r()*76); q.go = .3 + r() * .15; q.hx = 0; }
    if (k === "count") { q.c = 4 + (hard > .35) + (hard > .75); q.xy = []; for (let t = 0; q.xy.length < q.c && t < 4000; t++) { const p = [(r() - .5) * 270, (r() - .5) * 300 + 10]; if (q.xy.every(o => Math.hypot(o[0] - p[0], o[1] - p[1]) > 92)) q.xy.push(p); } }
    if (k === "wipe") { q.need = old?460 + hard * 100:prior?340:2; q.cx=old?r()*84-42:r()*54-27; q.cy=old?r()*76-38:r()*50-25;
      if(!old) { q.vertical=r()<.5; q.low=0; q.high=0; } };
    if (k === "odd") { q.g = hard > .55 ? 4 : 3; q.want = int(q.g * q.g); q.t = int(3); }
    if (k === "stop") { q.c = (r() - .5) * 1.5; q.w = .3 - hard * .1; q.s = 2.3 + hard * 1.8; q.a = r() * 6.28; }
    return q;
  });
  return { T, legacy, old, prior, pause, i: 0, t: 0, score: 0, len: at, down: null, over: false };
}
export const cur = w => w.T[w.i];
export const live = w => { const q = cur(w); return !w.over && q.ok === null && w.t >= q.at && w.t < q.at + q.len; };
// 會動的東西都是時間的函數，慢的手機看到的位置也一樣
export const flyAt = (q, t) => [Math.sin(q.a + t * q.s * 1.25) * 118, Math.sin(q.b + t * q.s * 1.7) * 120 - 5];
export const needle = (q, t) => Math.sin(q.a + t * q.s);
export function cupAt(q, t) { const f = clamp(t / q.len, 0, 1), HAND = 150, TOP = -165; if (f < q.go) return [q.x0 + (q.x1 - q.x0) * (f / q.go) ** 1.4, TOP, 0]; const k = clamp((f - q.go) / .48, 0, 1.3); return [q.x1, TOP + (HAND - TOP) * k * k, k]; }
export const cell = (q, n) => { const s = q.g === 3 ? 108 : 86; return [(n % q.g - (q.g - 1) / 2) * s, ((n / q.g | 0) - (q.g - 1) / 2) * s + 8, s]; };
export const tagAt = (q, n) => q.n.length === 3 ? [[-88, -78], [88, -78], [0, 92]][n] : [[-88, -88], [88, -88], [-88, 88], [88, 88]][n];

function end(w, ok) {
  const q = cur(w); if (q.ok !== null) return; q.ok = ok; q.when = w.t;
  if (ok) w.score++;
}
// 把時間推到 t。手機卡住再醒來也會跳到正確的那一關
export function tick(w, t) {
  while (!w.over) {
    const q = cur(w), stop = q.at + q.len, to = Math.min(t, stop), dt = Math.max(0, to - Math.max(w.t, q.at));
    if (q.ok === null && dt > 0) {
      if (q.k === "pour" && w.down) { q.p += dt * q.v; if (q.p > 1.02) { w.t = to - (q.p - 1.02) / q.v; q.p=1.02; end(w, false); } }
      if (q.k === "catch") { const c = cupAt(q, to - q.at); if (c[2] >= 1) { w.t = q.at+q.len*(q.go+.48); end(w, w.legacy ? !!w.down && Math.abs(c[0] - q.hx) < 48 : Math.abs(c[0] - q.hx) <= (w.old?54:22)); } }
    }
    if (q.ok === null) {
      w.t = Math.max(w.t, to);
      if (t < stop) return;
      end(w, q.k === "freeze");
    }
    const next = q.when + w.pause;
    if (t + 1e-9 < next) { w.t = t; return; }
    w.t = next;
    w.down = null;
    if (w.i + 1 === w.T.length) { w.over = true; return; }
    const n = w.T[++w.i];
    w.len -= q.at + q.len - q.when;
    n.at = next;

  }
}
export function press(w, x, y) {
  const q = cur(w), t = w.t - q.at; if (!live(w)) return; w.down = { x, y, lx: x, ly: y };
  if (q.k === "freeze") end(w, false);
  if (q.k === "fly") { const f = flyAt(q, t); if (Math.hypot(f[0] - x, f[1] - y) < 56) end(w, true); }
  if (q.k === "price") { const n = q.n.findIndex((_, i) => { const p = tagAt(q, i); return Math.abs(p[0] - x) < 82 && Math.abs(p[1] - y) < 80; }); if (n >= 0) { q.pick = n; end(w, n === q.want); } }
  if (q.k === "fan" && ++q.p >= q.need) end(w, true);
  if (q.k === "catch" && w.legacy) q.hx = clamp(x, -140, 140);
  if (q.k === "count") { let n = -1, d = 48; q.xy.forEach((p, i) => { const k = Math.hypot(p[0] - x, p[1] - y); if (i >= q.p && k < d) { d = k; n = i; } }); if (n === q.p) { if (++q.p >= q.c) end(w, true); } else if (n > q.p) { q.pick = n; end(w, false); } }
  if (q.k === "odd") for (let n = 0; n < q.g * q.g; n++) { const [X, Y, s] = cell(q, n); if (Math.abs(X - x) <= s / 2 && Math.abs(Y - y) <= s / 2) { q.pick = n; end(w, n === q.want); break; } }
  if (q.k === "stop") { q.pick = needle(q, t); q.early = (q.c - q.pick) * Math.cos(q.a + t * q.s) > 0; end(w, Math.abs(q.pick - q.c) <= q.w); }
}
export function drag(w, x, y) {
  const q = cur(w), d = w.down; if (!d || !live(w)) return; const dx = x - d.x, dy = y - d.y;
  if (q.k === "open") { q.p = clamp((d.y - y) / 50, 0, 1); if (q.p >= 1) end(w, true); }
  if (q.k === "swipe" && Math.hypot(dx, dy) > 62) { const g = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 1 : 3 : dy > 0 ? 2 : 0; q.pick = g; end(w, g === q.dir); }
  if (q.k === "catch") q.hx = w.legacy ? clamp(x, -140, 140) : clamp(q.hx + x - d.lx, -140, 140);
  if (q.k==="wipe" && !w.old && !w.prior && (dx || dy)) {
    for (const [X,Y] of [[d.lx,d.ly],[x,y]]) {
      const along=q.vertical?Y-q.cy:X-q.cx, across=q.vertical?X-q.cx:Y-q.cy;
      if (Math.abs(across)>55 || Math.abs(along)>140) continue;
      if (along<=-55) q.low=1;
      if (along>=55) q.high=1;
    }
    q.p=q.low+q.high;
    if (q.p===q.need) end(w,true);
  }
  if (q.k==="wipe" && w.prior && !w.old) {
    const along=q.vertical?y-q.cy:x-q.cx, across=q.vertical?x-q.cx:y-q.cy;
    if (Math.abs(across)<55 && Math.abs(along)<=116) {
      q.low=Math.min(q.low,along); q.high=Math.max(q.high,along);
      q.travel=(q.travel||0)+Math.min(72,Math.abs(q.vertical?y-d.ly:x-d.lx));
      q.p=Math.min(q.travel,q.need*Math.min(-q.low,q.high)/60);
      if (q.p>=q.need) end(w,true);
    }
  }
  if (w.old && q.k === "wipe" && Math.hypot((x-q.cx)/99,(y-q.cy)/62)<1 && Math.hypot((d.lx-q.cx)/99,(d.ly-q.cy)/62)<1) { q.p += Math.min(70, Math.hypot(x - d.lx, y - d.ly)); if (q.p >= q.need) end(w, true); }
  d.lx = x; d.ly = y;
}
// 兩條線相接時就算進帶，容差約三個畫布單位。
export function inBand(q, exact=false) {
  const margin=exact?0:.012;
  return q.p>=q.lo-margin && q.p<=q.hi+margin;
}
export function lift(w) {
  const q = cur(w), was = w.down; w.down = null; if (!was || !live(w)) return;
  if (q.k === "open") q.p = 0;
  if (q.k === "pour") end(w, inBand(q,w.old || w.prior));
}
// 時間和操作都以玩家看見的那一格為準。
export function moveRush(w,op,x,y) {
  if(op===0) press(w,x,y);
  if(op===1) drag(w,x,y);
  if(op===2) lift(w);
}
export function replayRush(seed,events,ms) {
  if(!Array.isArray(events) || events.length>640 || !Number.isFinite(ms) || ms<0 || ms>33000) return;
  // 新版以零時放手標記，舊紀錄沿用原判定與換題時間。
  const first=events[0], legacy=first?.[0]!==0 || first?.[1]!==2;
  const w=newRush(seed,legacy,legacy || first[2]!==N,first?.[3]!==1);
  let last=0;
  for(const row of events) {
    if(!Array.isArray(row) || row.length!==4 || !row.every(Number.isFinite)) return;
    const [t,op,x,y]=row;
    if(t<last || t>ms || ![0,1,2].includes(op) || Math.abs(x)>3000 || Math.abs(y)>3000) return;
    tick(w,t/1000); moveRush(w,op,x,y); last=t;
  }
  tick(w,ms/1000);
  return w;
}
export function rushBot(T,g) {
  const w=newRush(g.seed), steps=[], events=[[0,2,N,1]];
  const skill=70+T.rnd(24);
  function doAt(t,op,x=0,y=0) {
    const ms=Math.round(t*1000);
    tick(w,ms/1000); moveRush(w,op,x,y); events.push([ms,op,x,y]);
    if(cur(w).ok===null) steps.push([ms,...rushFrame(w)]);
  }
  while(!w.over) {
    // 大多在半秒左右反應，很快或很慢的次數較少。
    const q=cur(w), t=q.at+.35+(T.rnd(201)+T.rnd(201))/1000, stop=q.at+q.len;
    const tryIt=T.rnd(100)<skill;
    steps.push([Math.ceil(q.at*1000),w.score,q.at,0,q.i,0,0]);
    if(tryIt) switch(q.k) {
      case "open": case "swipe": {
        const d=q.dir||0; doAt(t,0); doAt(t+.18,1,[0,90,0,-90][d],[-90,0,90,0][d]); break;
      }
      case "pour": doAt(t,0); doAt(t+(q.lo+q.hi)/2/q.v,2); break;
      case "fly": doAt(t+.21,0,...flyAt(q,t+.21-q.at)); break;
      case "price": doAt(t+.46,0,...tagAt(q,q.want)); break;
      case "fan": for(let j=0;j<q.need;j++) doAt(t+j*.115,0); break;
      case "catch": doAt(t,0); doAt(q.at+q.len*.67,1,q.x1,150); break;
      case "count": q.xy.forEach(([x,y],i)=>doAt(t+i*.28,0,x,y)); break;
      case "wipe": doAt(t,0,q.cx,q.cy); for(let i=1;i<=2;i++) doAt(t+i*.19,1,q.cx+(q.vertical?0:i%2?75:-75),q.cy+(q.vertical?i%2?75:-75:0)); break;
      case "odd": doAt(t+.55,0,...cell(q,q.want)); break;
      case "stop": for(let j=t;j<stop;j+=.04) if(Math.abs(needle(q,j-q.at)-q.c)<q.w*.7) {doAt(j,0);break;}
    }
    if(q.ok===null) tick(w,stop);
    steps.push([Math.round(q.when*1000),...rushFrame(w)]);
    tick(w,q.when+OUTRO+.001);
  }
  return ["score",w.score,Math.ceil(w.t*1000),steps,events];
}

// 沿用六欄進度，只送當前公開的畫面。
export function rushFrame(w) {
  const q=cur(w);
  const value=q.k==="catch"?q.hx:q.pick===undefined?q.p:q.pick;
  return [w.score,q.at,+w.over,q.i,q.ok===null?0:q.ok?1:-1,value];
}
