// 敲碗的譜。整桌用同一個種子，拿到同一首歌、同一份譜。曲子是自己寫的，配樂由 audio.js 即時合成
export const NOTE = { E: 64, G: 67, a: 69, c: 72, d: 74, e: 76, g: 79, A: 81, C: 84 };
export const TUNES = [
  { n: "夜市小步", b: 120, k: "x.....x.x.......", s: "....x.......x..x", h: "x.xxx.x.x.xxx.x.", ch: [[48, 1], [45, 0], [41, 1], [43, 1], [48, 1], [45, 0], [41, 1], [48, 1]], bs: "x...x.x.x...x.x.", ty: "triangle",
    ld: ["c...e...g...e...", "a...c...a..G....", "a.a.c...d...c...", "d...e...d.......", "g...g...e.g.A...", "e...d...c...a...", "c.d.e...d.c.a...", "G...a...c......."] },
  { n: "快炒進行曲", b: 130, k: "x...x...x...x.x.", s: "....x.......x..x", h: "..x...x...x...xx", ch: [[45, 0], [41, 1], [48, 1], [43, 1], [45, 0], [41, 1], [43, 1], [45, 0]], bs: "x..x..x.x..x.xx.", ty: "square",
    ld: ["a...a...c...d...", "e...d...c...a...", "g...e...g...A...", "g...e...d.......", "a.a.c...a.a.d...", "e.e.g...e.d.c...", "c.d.e...g.e.d...", "d...d.e.a......."] },
  { n: "末班車", b: 138, k: "x...x...x..xx...", s: "....x.......x.x.", h: "x.x.x.x.x.x.x.xx", ch: [[45, 0], [48, 1], [41, 1], [45, 0], [45, 0], [48, 1], [41, 1], [45, 0]], bs: "x.xx..x.x.xx..x.", ty: "square",
    ld: ["A...g...e...g...", "e...d...e.......", "c...d...e...g...", "d...c...a.......", "A.g.e...g.e.d...", "e.d.c...d.c.a...", "a...c...d...e...", "g...e...a......."] },
];
export const LEAD = 2, BARS = 10, PERFECT = .06, GOOD = .14, CAP = 160, GAP = [.42, .3, .2];
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function chart(seed,song=seed) {
  const r = rng(seed), T = TUNES[Math.floor((song===seed?r():rng(song)()) * TUNES.length)], S = 15 / T.b, flip = r() < .5, L = []; let last = -9, lane = 1, pitch = 72, same = 0;
  for (let i = 0; i < BARS * 16; i++) {
    const bar = i >> 4, q = i % 16, lv = bar < 3 ? 0 : bar < 7 ? 1 : 2, m = NOTE[T.ld[bar % 8][q]], sn = T.s[q] === "x", kd = T.k[q] === "x", t = i * S;
    // 前面只敲主旋律的正拍，越後面連小鼓、大鼓也要敲
    if (!(m && (lv || q % 4 === 0) || lv && sn || lv === 2 && kd) || t - last < GAP[lv] - 1e-6) continue;
    const was = lane; if (m) { lane = m > pitch ? Math.min(2, lane + 1) : m < pitch ? Math.max(0, lane - 1) : lane; if (m > pitch && was === 2) lane = 1; if (m < pitch && was === 0) lane = 1; pitch = m; } else lane = sn ? 2 : 0;
    if (r() < .55) lane = Math.floor(r()*3);
    if (lane === was && (same || t-last < .36)) lane = (lane + 1 + Math.floor(r()*2)) % 3;
    same = lane === was ? same + 1 : 0;
    L.push({ t, l: lane }); last = t;
  }
  // 每段都有三色，避免某一軌整局閒置。
  for (let i=0; i+5<L.length; i+=6) {
    for (let l=0;l<3;l++) {
      const group=L.slice(i,i+6);
      if (!group.some(n=>n.l===l)) group.find(n=>group.filter(m=>m.l===n.l).length>1 && n!==group[0] && n!==group[5]).l=l;
    }
  }
  if (flip) for (const n of L) n.l = 2 - n.l;
  const roll = BARS * 16 * S;
  return { tune: T, notes: L, step: S, roll, end: roll };
}
export const LIMIT = 25000;
export const best = c => 2*c.notes.length;
export function bangBot(T,g) {
  const c=chart(g.seed), steps=[], error=62+T.rnd(86);
  let score=0;
  for(const note of c.notes) {
    const dt=(T.rnd(201)-100)*error/100000;
    if(T.rnd(100)<7) continue;
    if(Math.abs(dt)>GOOD || T.rnd(100)<5) score--;
    else { score++; if(Math.abs(dt)<=PERFECT) score++; }
    steps.push([Math.round((note.t+LEAD+dt)*1000),score,0,0]);
  }
  return ["score",score,Math.ceil((LEAD+c.end+.35)*1000),steps];
}
