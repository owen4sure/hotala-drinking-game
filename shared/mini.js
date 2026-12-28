// 每局只有題目共用亂數。手抖、記錯菜和畫面特效都不能消耗這串數字。
const random = s => () => ((s = Math.imul(1664525, s) + 1013904223 | 0) >>> 0) / 4294967296;
// 轉回盤子的座標，食物中心到達盤緣才算接住。
export function onPlate(dx, dy, hw, tilt) {
  const c = Math.cos(tilt), s = Math.sin(tilt), y = (dy * c - dx * s) * 68 / hw;
  return Math.abs(dx * c + dy * s) <= hw * .95 && y >= -4 && y <= 12;
}

// 每局只能存一張，觸發後用掉。
export function savePlay() {
  let state = 0;
  return {
    ready: () => state === 1,
    earn(ok) { if (!ok || state) return false; state = 1; return true; },
    spend() { if (state !== 1) return false; state = 2; return true; },
  };
}
export const TRAY_LIMIT = 60, ORDER_LIMIT = 180;

// 距離以托盤可滑半徑為單位，每步 10 毫秒。撞擊時間也是整數步。
export const CUPS = [0, 800, 1700, 2700, 3800], CR = .235; // 第幾步加一杯、杯子半徑
// 有人丟抹布過來，托盤馬上被撞一下。不動到原本排好的撞擊
export function knock(w, a = Math.random() * 6.28) { const p = (1.05 + w.tick * .00027) * .8; for (const c of w.c) if (c.on) { c.vx += Math.cos(a) * p * c.wt; c.vy += Math.sin(a) * p * c.wt; } }
function bump(w) {
  const a = (w.next ? w.r() : (w.sector + w.r()) / 3) * Math.PI * 2;
  w.next += 300 + Math.floor(w.r() * 201);
  w.dx = Math.cos(a); w.dy = Math.sin(a);
  w.push = (1.05 + w.next * .00027) * (.85 + .3 * w.r());
  w.msg = w.r() < .5 ? "有人經過" : "小心被撞";
}
export function newTray(seed) {
  const w = { r: random(seed), sector: seed % 3, tick: 0, next: 0, ax: 0, ay: 0, done: false, sum: 0, c: [], lost: 0 };
  // 每杯裝的量不一樣，滑起來快慢差一點。先抽好，之後不會動到撞擊的亂數
  w.wt = CUPS.map(() => .88 + w.r() * .24); bump(w); return w;
}
// 新的一杯放在離大家最遠、又靠近中間的空位
function serve(w) {
  let b = [0, 0], m = -9; const on = w.c.filter(c => c.on);
  for (let i = 0; i < 25; i++) { const a = i * 2.4, r = i ? .12 + i * .024 : 0, x = Math.cos(a) * r, y = Math.sin(a) * r, d = Math.min(CR * 2.3, ...on.map(c => Math.hypot(c.x - x, c.y - y))) - r * .3; if (d > m) { m = d; b = [x, y]; } }
  w.c.push({ i: w.c.length, x: b[0], y: b[1], vx: 0, vy: 0, on: true, at: w.tick, wt: w.wt[w.c.length] });
}
export function trayTick(w, x, y) {
  if (w.done) return;
  if (w.tick === CUPS[w.c.length]) serve(w);
  const t = ++w.tick / 100, k = .2 / Math.max(1, Math.sqrt(x * x + y * y));
  // 約 45 毫秒的低通濾波，拖曳和方向鍵也走同一條路。
  w.ax = w.ax * .8 + x * k; w.ay = w.ay * .8 + y * k;
  const on = w.c.filter(c => c.on);
  if (w.tick === w.next) {
    for (const c of on) { c.vx += w.dx * w.push * c.wt; c.vy += w.dy * w.push * c.wt; } bump(w);
  }
  const drag = 1 - .024 / (1 + .03 * t), force = .06 + t * .0004;
  for (const c of on) { c.vx = c.vx * drag + w.ax * force * c.wt; c.vy = c.vy * drag + w.ay * force * c.wt; c.x += c.vx * .01; c.y += c.vy * .01; }
  // 杯子互相碰，碰到就分開、交換一部分速度
  w.hit = 0;
  for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
    const a = on[i], b = on[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .001, o = CR * 2 - d; if (o <= 0) continue;
    const nx = dx / d, ny = dy / d, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; a.x -= nx * o / 2; a.y -= ny * o / 2; b.x += nx * o / 2; b.y += ny * o / 2;
    if (v < 0) { const q = v * .72; a.vx += nx * q; a.vy += ny * q; b.vx -= nx * q; b.vy -= ny * q; if (-v > w.hit) w.hit = -v; }
  }
  let n = 0, inside = false;
  for (const c of on) {
    const dist = c.x * c.x + c.y * c.y;
    if (dist >= 1) { c.on = false; c.end = w.tick; w.lost++; }
    else { n++; if (dist <= .09) inside = true; }
  }
  if (w.race) w.inRing = inside;
  // 掉杯後把獨杯拉回盤心，補回一杯的小費。
  w.center = n === 1 && w.lost > 0 && inside;
  if (w.finale && w.tick > (TRAY_LIMIT - 10) * 100) {
    w.gold = inside;
    if (w.gold) w.sum += 4;
  }
  w.sum += n + (w.center ? 1 : 0); w.n = n; w.done = !n || w.tick >= TRAY_LIMIT * 100;
}
export const trayScore = w => Math.floor(w.sum / 100);

// 看見杯子的位置、速度後才反應，先顧最靠邊的那杯。每 60 毫秒修正一次手勢。
export function balance(seed, hand, delay = 180, noise = .18, gain = 1, finale = false) {
  const w = newTray(seed), r = random(hand), lag = Math.round(delay / 10);
  w.finale = finale;
  const input = new Float64Array((lag + 1) * 2);
  let x = 0, y = 0;
  while (!w.done) {
    if (w.tick % 6 === 0) {
      let X = 0, Y = 0, S = 0; for (const c of w.c) if (c.on) { const px = c.x + c.vx * .35, py = c.y + c.vy * .35, q = .05 + (px * px + py * py) ** 2; X += px * q; Y += py * q; S += q; }
      x = -(X / (S || 1) * 1.65) * gain + (r() * 2 - 1) * noise;
      y = -(Y / (S || 1) * 1.65) * gain + (r() * 2 - 1) * noise;
    }
    const i = w.tick * 2 % input.length, j = (i + 2) % input.length;
    input[i] = x; input[i + 1] = y;
    trayTick(w, input[j], input[j + 1]);
  }
  return { n: trayScore(w), t: w.tick / 100, lost: w.lost };
}
export function trayBot(T, g) {
  const r = random(T.rnd(1e9)), b = balance(g.seed, T.rnd(1e9), 130 + r() * 110, .1 + r() * .2, .74 + r() * .48, g.finale);
  return ["score", b.n, b.t * 1000];
}

// 菜色編號固定，slot[菜色] 是它現在的位置。取消只刪那一次報菜。
export const DISH = ["三杯雞", "炒海瓜子", "空心菜", "鳳梨蝦球", "肉燥飯", "啤酒"];
export function newOrder(seed) {
  const w = { r: random(seed), first: seed % 3, round: 0, slot: [0, 1, 2, 3, 4, 5], lives: 2, score: 0, time: 0 };
  nextRound(w); return w;
}
function phase(w, ph, seconds) {
  w.ph = ph; w.left = w.duration = seconds;
}
function nextRound(w) {
  const n = ++w.round, r = w.r;
  w.clean = true; w.saved = false; w.old = w.slot; w.at = w.call = 0;
  if (n > 1 && n % 3 === 1) {
    w.slot = w.old.slice();
    // 每個盤子都要換位置
    for (let i = 5; i > 0; i--) {
      const j = Math.floor(r() * i);
      [w.slot[i], w.slot[j]] = [w.slot[j], w.slot[i]];
    }
  }
  w.list = Array.from({ length: n + 1 }, () => Math.floor(r() * 6));
  if (n === 1) w.list[0] = w.first * 2 + w.list[0] % 2;
  w.cancel = n === 5 || n > 5 && r() < .35 ? Math.floor(r() * w.list.length) : -1;
  w.back = n === 8 || n > 8 && r() < .35;
  w.answer = w.list.filter((_, i) => i !== w.cancel);
  if (w.back) w.answer.reverse();
  w.beat = Math.max(.32, .88 - n * .046);
  w.notice = n === 4 ? "菜要換位子囉" : n === 5 ? "劃掉的別點" : n === 8 ? "從最後一道點回來" : "";
  phase(w, "intro", w.notice ? 1.65 : w.back ? 1.1 : .8);
}
function miss(w) {
  w.clean = false;
  if (!--w.lives) phase(w, "end", 0);
  else phase(w, "retry", .75);
}
export function pickDish(w, id) {
  if (w.ph !== "answer") return;
  if (id !== w.answer[w.at]) { miss(w); return false; }
  w.score++;
  if (++w.at === w.answer.length) {
    if (w.lives === 1 && w.clean && !w.used) { w.saved = w.used = true; w.lives++; }
    phase(w, "clear", .64);
  }
  return true;
}
export function orderStep(w, dt) {
  while (dt > 0 && w.ph !== "end") {
    const d = Math.min(w.left, dt, ORDER_LIMIT - w.time);
    dt -= d; w.time += d; w.left -= d;
    if (w.time >= ORDER_LIMIT) return phase(w, "end", 0);
    if (w.left > 0) break;
    switch (w.ph) {
      case "clear": nextRound(w); break;
      case "intro": phase(w, w.old === w.slot ? "call" : "move", w.old === w.slot ? w.beat : .95); break;
      case "move": phase(w, "call", w.beat); break;
      case "call":
        if (++w.call < w.list.length) phase(w, "call", w.beat);
        else phase(w, "answer", 2 + w.answer.length * 1.6);
        break;
      case "answer": miss(w); break;
      case "retry": phase(w, "answer", 2 + (w.answer.length - w.at) * 1.6); break;
    }
  }
}
export function orderBot(T, g) {
  const w = newOrder(g.seed), r = random(T.rnd(1e9)), memory = 3 + r() * 4, times = [];
  while (w.ph !== "end") {
    if (w.ph !== "answer") { orderStep(w, w.left); continue; }
    orderStep(w, .31 + r() * .46);
    if (w.ph !== "answer") continue;
    const wrong = r() < .018 + Math.max(0, w.round - memory) * .085 + (w.back ? .1 : 0) + (w.cancel >= 0 ? .045 : 0);
    if (pickDish(w, (w.answer[w.at] + (wrong ? 1 : 0)) % 6)) times.push(Math.round(w.time * 1000));
  }
  return ["score", w.score, Math.round(w.time * 1000), times];
}
