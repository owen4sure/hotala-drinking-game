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
export const LEAD = 2, BARS = 16, PERFECT = .06, GOOD = .14, CAP = 3000, GAP = [.42, .3, .2];
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function chart(seed) {
  const r = rng(seed), T = TUNES[Math.floor(r() * TUNES.length)], S = 15 / T.b, flip = r() < .5, L = []; let last = -9, lane = 1, pitch = 72, same = 0;
  for (let i = 0; i < BARS * 16; i++) {
    const bar = i >> 4, q = i % 16, lv = bar < 4 ? 0 : bar < 10 ? 1 : 2, m = NOTE[T.ld[bar % 8][q]], sn = T.s[q] === "x", kd = T.k[q] === "x", t = i * S;
    // 前面只敲主旋律的正拍，越後面連小鼓、大鼓也要敲
    if (!(m && (lv || q % 4 === 0) || lv && sn || lv === 2 && kd) || t - last < GAP[lv] - 1e-6) continue;
    const was = lane; if (m) { lane = m > pitch ? Math.min(2, lane + 1) : m < pitch ? Math.max(0, lane - 1) : lane; if (m > pitch && was === 2) lane = 1; if (m < pitch && was === 0) lane = 1; pitch = m; } else lane = sn ? 2 : 0;
    same = lane === was ? same + 1 : 0; if (same > 2) { lane = (lane + 1 + Math.floor(r() * 2)) % 3; same = 0; }
    L.push({ t, l: lane }); if (lv && q === 0 && bar % 2 === 0) L.push({ t, l: (lane + 1 + Math.floor(r() * 2)) % 3, two: 1 }); last = t;
  }
  if (flip) for (const n of L) n.l = 2 - n.l;
  const roll = BARS * 16 * S; const bar = n => n ? Math.round(n.t / S) >> 4 : -1;
  for (let i = 0; i < L.length; i++) {
    const b = bar(L[i]);
    if (bar(L[i - 1]) !== b) L[i].first = b;
    if (bar(L[i + 1]) !== b) L[i].last = b;
  }
  return { tune: T, notes: L, step: S, roll, end: roll + 16 * S };
}
export const LIMIT = Math.ceil((LEAD + Math.max(...TUNES.map(t => (BARS + 1) * 240 / t.b)) + 9) * 1000);
export const mult = c => 1 + Math.min(3, Math.floor(c / 10));
// 全部完美能拿幾分，測試和電腦對手用
export const best = c => c.notes.reduce((s, _, i) => s + 3 * mult(i + 1), 0);

export const recoverBeat = (combo, broken, perfect) => 1 + (perfect && broken ? broken : combo);

export function bangBot(T, g) {
  const c = chart(g.seed), skill = 73 + T.rnd(22), steps = [];
  let score = 0, combo = 0, broken = 0;
  for (const note of c.notes) {
    const hit = T.rnd(100);
    if (hit >= skill) { broken = combo; combo = 0; }
    else {
      const perfect = hit < skill / 2;
      combo = recoverBeat(combo, broken, perfect);
      broken = 0;
      score += (perfect ? 3 : 1) * mult(combo);
    }
    steps.push([Math.round((note.t + LEAD) * 1000), score, combo, 0,
      combo && note.first != null ? 1 << note.first : 0, combo && note.last != null ? 1 << note.last : 0]);
  }
  const pace = 90 + T.rnd(130);
  for (let at = c.roll * 1000 + pace; at < c.end * 1000; at += pace) steps.push([Math.round(at + LEAD * 1000), ++score, combo, 0]);
  return ["score", score, Math.ceil((LEAD + c.end + .35) * 1000), steps];
}
