// 杯心座標：起點是 (0, 0)，往右是 +x，往吧台盡頭是 +y。
export const HALF = 210, R = 22, LEN = 1000, ZONES = [450, 660, 840];
export const LIMIT = 175, MAX = 1120, DECEL = 500, AIM = 20000;
const DT = 1 / 120, D = R * 2;
export function points(y) { return y > LEN ? 0 : y >= ZONES[2] ? 3 : y >= ZONES[1] ? 2 : y >= ZONES[0] ? 1 : 0; }
export function sweep(seed, k, elapsedMs) {
  return LIMIT * Math.sin((seed % 6283) / 1000 + k * 2.4 + elapsedMs * .0019);
}

// 起點被擋住時，沿線找左右最近的空位。整條都擺滿才退到下一排。
function free(cups, x, y, dir) {
  for (let i = 0; i < cups.length; i++) {
    const prev = x;
    for (const c of cups) {
      const dx = x - c.x, dy = y - c.y;
      if (dx * dx + dy * dy < D * D) x = c.x + dir * (Math.sqrt(D * D - dy * dy) + .000001);
    }
    if (x === prev) break;
  }
  return x;
}
export function startX(cups, x) {
  for (let row = 0; row <= cups.length; row++) {
    const y = -row * D, a = free(cups, x, y, -1);
    if (a === x) return x;
    const b = free(cups, x, y, 1);
    if (a >= -LIMIT && (b > LIMIT || x - a < b - x)) return a;
    if (b <= LIMIT) return b;
  }
  return x;
}
export function startY(cups, x) {
  for (let row = 0; row <= cups.length; row++) {
    const y = row ? -row * D : 0;
    if (free(cups, x, y, -1) === x) return y;
  }
  return -(cups.length + 1) * D;
}

// 伺服器只留停好的杯子。畫面用同一份輸入重跑，frame 收到的陣列會沿用，索引不變。
export function sim(cups, shot, frame) {
  const b = cups.map(c => ({ id: c.id, x: c.x, y: c.y, vx: 0, vy: 0 })), events = [];
  const x = startX(cups, shot.x);
  b.push({ ...shot, x, y: startY(cups, x) });
  let steps = 0, moving = true;
  const edge = (c, i) => {
    // 消掉剛好停在邊線上的浮點尾差。
    if (c.y > LEN && c.y < LEN + 1e-9) c.y = LEN;
    if (c.x > HALF && c.x < HALF + 1e-9) c.x = HALF;
    if (c.x < -HALF && c.x > -HALF - 1e-9) c.x = -HALF;
    if (c.x < -HALF || c.x > HALF || c.y > LEN) {
      c.fallen = true; c.vx = c.vy = 0;
      events.push({ type: "fall", step: steps, i, x: c.x, y: c.y });
    }
  };
  frame?.(b, 0);
  while (moving && steps < 1200) {
    steps++; moving = false;
    for (let i = 0; i < b.length; i++) {
      const c = b[i], v = Math.sqrt(c.vx * c.vx + c.vy * c.vy);
      if (!v) continue;
      const dt = v < DECEL * DT ? v / DECEL : DT, k = v <= DECEL * DT ? 0 : 1 - DECEL * DT / v;
      c.x += c.vx * (1 + k) * dt / 2; c.y += c.vy * (1 + k) * dt / 2;
      c.vx *= k; c.vy *= k;
      edge(c, i);
    }
    // 等質量，只交換碰撞法線上的動量。推開一對時可能擠到隔壁，反覆解到分開。
    for (let pass = 0; pass < 2048; pass++) {
      let overlap = false;
      for (let i = 0; i < b.length; i++) {
        const a = b[i]; if (a.fallen) continue;
        for (let j = i + 1; j < b.length; j++) {
          const c = b[j]; if (c.fallen) continue;
          const dx = c.x - a.x, dy = c.y - a.y, d2 = dx * dx + dy * dy;
          if (d2 >= D * D) continue;
          const d = Math.sqrt(d2), nx = d ? dx / d : 0, ny = d ? dy / d : 1;
          const push = (D - d + .000001) / 2, closing = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
          a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push;
          overlap = true;
          if (closing > 0) {
            const impulse = (1 + .85) * closing / 2;
            a.vx -= nx * impulse; a.vy -= ny * impulse; c.vx += nx * impulse; c.vy += ny * impulse;
            events.push({ type: "hit", step: steps, i, j, x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 });
          }
          edge(a, i); edge(c, j); if (a.fallen) break;
        }
      }
      if (!overlap) break;
    }
    for (const c of b) if (c.vx || c.vy) { moving = true; break; }
    frame?.(b, steps);
  }
  return { cups: b.filter(c => !c.fallen).map(({ id, x, y }) => ({ id, x, y })), steps, events };
}

const deadline = T => T.local ? 0 : T.now() + AIM;
function launch(T, g, x, vx, vy) {
  const slip = () => (T.rnd(1001) - 500) / 100;
  const shot = { id: g.t, x: startX(g.cups, x), vx: vx + slip(), vy: vy + slip() }, r = sim(g.cups, shot);
  for (const e of r.events) if (e.type === "fall") {
    const id = g.cups[e.i]?.id ?? g.t;
    (g.fall ||= {})[id] = (g.fall[id] || 0) + 1;
    if (id !== g.t) (g.ko ||= {})[g.t] = (g.ko[g.t] || 0) + 1;
  }
  const rest = r.events.length || g.k + 1 === g.order.length * g.per ? 900 : 400;
  T.go({ ph: "roll", shot, next: r.cups, due: T.now() + Math.ceil(r.steps * 1000 / 120) + rest });
}

function scores(T, g, cups) {
  const tab = g.order.filter(id => T.on(id)).map(id => {
    let [n, best] = g.bank?.[id] || [0, 0]; // 前幾輪已經記下的分數
    for (const c of cups) if (c.id === id) { const v = points(c.y); n += v; if (v > best) best = v; }
    return { id, n, best, ko: g.ko?.[id] || 0, fall: g.fall?.[id] || 0 };
  });
  return tab.sort((a, b) => b.n - a.n);
}

const KEEP = 4;
// 每輪開始時排一次順序，離席者跳過，不能讓後面的人少一杯。
function advance(T, g) {
  let cups = (g.next || g.cups).filter(c => T.P(c.id)), n = g.order.length;
  delete g.next; delete g.shot;
  for (let k = g.k + 1; k < n * g.per; k++) {
    // 四人以下：一輪滑完就記分、清空桌面。五人以上：桌上最多留四杯，最舊的收走記分，每一杯被撞的機會才差不多
    const bank = L => { for (const c of L) { const v = points(c.y), [m, q] = g.bank?.[c.id] || [0, 0]; g.bank = { ...g.bank, [c.id]: [m + v, Math.max(q, v)] }; } };
    if (n > 4) { if (cups.length > KEEP) { bank(cups.slice(0, -KEEP)); cups = cups.slice(-KEEP); } } else if (k % n === 0) { bank(cups); cups = []; }
    // 後滑比較不會被撞：第二輪反過來，第三輪讓分數低的後滑
    if (k % n === 0) { const now = Object.fromEntries(scores(T, g, cups).map(p => [p.id, p.n])); g.seq = k === n ? [...g.order].reverse() : T.shuf(g.order).sort((a, b) => (now[b] || 0) - (now[a] || 0)); }
    const t = (g.seq || g.order)[k % n];
    if (T.on(t)) return T.go({ ph: "aim", k, t, cups, due: deadline(T) });
  }
  const tab = scores(T, g, cups), high = tab[0]?.n, low = tab.at(-1)?.n;
  const lose = low === high ? [] : tab.filter(p => p.n === low).map(p => p.id);
  if (lose.length) { T.drink(lose, 1, "滑酒杯分數最低"); T.win(tab.filter(p => p.n === high).map(p => p.id)); }
  T.end({ lose, tab, cups });
}

export const slide = {
  n: "滑酒杯", f: "arcade", cv: 1, min: 2, mins: 2, d: "往後拉，放手滑。越靠近桌邊越高分，小心摔杯！",
  lead: 3,
  how: ["按住酒杯往後拉，瞄好放手。", "杯心停在色塊才得分。", "總分最低的各喝一口。",
    "拉越遠越有力，拉回原位就取消。", "連線每杯二十秒，超時自動滑。", "可以撞別人的杯子，掉下桌沒分。", "杯心停在色塊得一到三分。", "四人以下每人三杯，每輪算分清桌。", "五人以上每人兩杯，桌上留四杯。", "超過就先收最舊的杯子算分。", "第二輪倒著滑，第三輪低分的後滑。", "總分最低的一起喝，全平免喝。"],
  start(T) {
    const order = T.shuf(T.ids), per = order.length <= 4 ? 3 : 2;
    return { ph: "aim", order, k: 0, per, cups: [], t: order[0], seed: T.rnd(1e9), due: deadline(T) };
  },
  act(T, g, p, a, v) {
    if (g.ph !== "aim" || p !== g.t || a !== "throw" || !T.on(p) || g.due && T.now() >= g.due) return;
    if (!Array.isArray(v) || v.length !== 3) return;
    const [x, vx, vy] = v;
    if (!Number.isFinite(x) || !Number.isFinite(vx) || !Number.isFinite(vy)) return;
    if (Math.abs(x) > LIMIT || vy < 200 || Math.abs(vx) > vy * .5 + 1e-8 || vx * vx + vy * vy > MAX * MAX + 1e-8) return;
    launch(T, g, x, vx, vy);
  },
  tick(T, g) {
    if (g.ph === "roll") advance(T, g);
    else if (g.ph === "aim" && !T.local) launch(T, g, sweep(g.seed, g.k, AIM), 0, 410);
  },
  gone(T, g, id) {
    if (g.ph === "roll") { if (g.t === id) g.t = null; return; }
    if (g.t === id) advance(T, g);
    else if (!T.P(id)) g.cups = g.cups.filter(c => c.id !== id);
  },
  bot(T, g, id) {
    if (g.ph !== "aim" || id !== g.t) return null;
    const delay = 1200 + T.rnd(1600), x = startX(g.cups, sweep(g.seed, g.k, T.now() - g.since + delay));
    const tab = scores(T, g, g.cups), first = T.pick(tab.filter(p => p.n === tab[0].n));
    const target = first.n && first.id !== id && !T.rnd(6) && g.cups.filter(c => c.id === first.id).sort((a, b) => b.y - a.y)[0];
    // 從預計停點反推初速。瞄第一名時多推一段，讓他的杯子衝過頭。
    const y = startY(g.cups, x), dx = target ? target.x - x + T.rnd(27) - 13 : T.rnd(321) - 160 - x;
    const dy = target ? target.y - y : (T.rnd(2) ? 910 : 750) + T.rnd(281) - 140 - y;
    const slope = Math.max(-.49, Math.min(.49, dx / dy)), scale = Math.sqrt(1 + slope * slope);
    const speed = target ? 1060 + T.rnd(57) : Math.min(MAX - 1, Math.sqrt(2 * DECEL * dy * scale));
    return ["throw", [x, speed * slope / scale, speed / scale], delay];
  },
};
