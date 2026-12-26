// 每局只有題目共用亂數。手抖、記錯菜和畫面特效都不能消耗這串數字。
const random = s => () => ((s = Math.imul(1664525, s) + 1013904223 | 0) >>> 0) / 4294967296;
export const TRAY_LIMIT = 93, ORDER_LIMIT = 180;

// 距離以托盤可滑半徑為單位，每步 10 毫秒。撞擊時間也是整數步。
function bump(w) {
  const a = w.r() * Math.PI * 2;
  w.next += 300 + Math.floor(w.r() * 201);
  w.dx = Math.cos(a); w.dy = Math.sin(a);
  w.push = (1.45 + w.next * .00039) * (.85 + .3 * w.r());
  w.msg = w.r() < .5 ? "有人經過" : "小心被撞";
}
export function newTray(seed) {
  const w = { r: random(seed), tick: 0, next: 0, x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, done: false };
  bump(w); return w;
}
export function trayTick(w, x, y) {
  if (w.done) return;
  const t = ++w.tick / 100, k = .2 / Math.max(1, Math.sqrt(x * x + y * y));
  // 約 45 毫秒的低通濾波，拖曳和方向鍵也走同一條路。
  w.ax = w.ax * .8 + x * k; w.ay = w.ay * .8 + y * k;
  if (w.tick === w.next) {
    w.vx += w.dx * w.push; w.vy += w.dy * w.push; bump(w);
  }
  const drag = 1 - .022 / (1 + .06 * t), force = .062 + t * .0006;
  w.vx = w.vx * drag + w.ax * force; w.vy = w.vy * drag + w.ay * force;
  w.x += w.vx * .01; w.y += w.vy * .01;
  w.done = w.x * w.x + w.y * w.y >= 1 || w.tick >= TRAY_LIMIT * 100;
}

// 看見杯子的位置、速度後才反應。每 60 毫秒修正一次手勢。
export function balance(seed, hand, delay = 180, noise = .18, gain = 1) {
  const w = newTray(seed), r = random(hand), lag = Math.round(delay / 10);
  const input = new Float64Array((lag + 1) * 2);
  let x = 0, y = 0;
  while (!w.done) {
    if (w.tick % 6 === 0) {
      x = -(w.x * 1.65 + w.vx * .57) * gain + (r() * 2 - 1) * noise;
      y = -(w.y * 1.65 + w.vy * .57) * gain + (r() * 2 - 1) * noise;
    }
    const i = w.tick * 2 % input.length, j = (i + 2) % input.length;
    input[i] = x; input[i + 1] = y;
    trayTick(w, input[j], input[j + 1]);
  }
  return Math.floor(w.tick / 10);
}
export function trayBot(T, g) {
  const r = random(T.rnd(1e9)), n = balance(g.seed, T.rnd(1e9), 130 + r() * 110, .1 + r() * .2, .74 + r() * .48);
  return ["score", n, n * 100];
}

// 菜色編號固定，slot[菜色] 是它現在的位置。取消只刪那一次報菜。
export const DISH = ["三杯雞", "炒海瓜子", "空心菜", "鳳梨蝦球", "肉燥飯", "啤酒"];
export function newOrder(seed) {
  const w = { r: random(seed), round: 0, slot: [0, 1, 2, 3, 4, 5], lives: 2, score: 0, time: 0 };
  nextRound(w); return w;
}
function phase(w, ph, seconds) {
  w.ph = ph; w.left = w.duration = seconds;
}
function nextRound(w) {
  const n = ++w.round, r = w.r;
  w.old = w.slot; w.at = w.call = 0;
  if (n > 1 && n % 3 === 1) {
    w.slot = w.old.slice();
    // 每個盤子都要換位置
    for (let i = 5; i > 0; i--) {
      const j = Math.floor(r() * i);
      [w.slot[i], w.slot[j]] = [w.slot[j], w.slot[i]];
    }
  }
  w.list = Array.from({ length: n + 1 }, () => Math.floor(r() * 6));
  w.cancel = n === 5 || n > 5 && r() < .35 ? Math.floor(r() * w.list.length) : -1;
  w.back = n === 8 || n > 8 && r() < .35;
  w.answer = w.list.filter((_, i) => i !== w.cancel);
  if (w.back) w.answer.reverse();
  w.beat = Math.max(.32, .88 - n * .046);
  w.notice = n === 4 ? "菜要換位子囉" : n === 5 ? "劃掉的別點" : n === 8 ? "從最後一道點回來" : "";
  phase(w, "intro", w.notice ? 1.65 : w.back ? 1.1 : .8);
}
function miss(w) {
  if (!--w.lives) phase(w, "end", 0);
  else phase(w, "retry", .75);
}
export function pickDish(w, id) {
  if (w.ph !== "answer") return;
  if (id !== w.answer[w.at]) { miss(w); return false; }
  w.score++;
  if (++w.at === w.answer.length) phase(w, "clear", .64);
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
