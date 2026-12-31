// 2D 遊戲共用的畫筆：預先畫好的圖、粒子、跳字、震動
import { watch, stale } from "./type.js";
export const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, SIGN = '"WDXL Lubrifont TC","PingFang TC",sans-serif', BODY = '"Chiron GoRound TC","PingFang TC",sans-serif';
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const HUES = ["#e8472b", "#2f7fd0", "#f0a81f", "#2f9e5b", "#a04fc0", "#ef6fa0", "#1fa9a5", "#8a5a3a", "#6b7bd6", "#b7c53a", "#d98a5a", "#5b6470"];
const cache = new Map();
// 以原點為中心的圖，畫一次之後重複貼
export function sprite(key, w, h, draw, q = (globalThis.devicePixelRatio || 1) > 1 ? 3 : 2) { let c = cache.get(key); if (!c || stale(c)) { c = document.createElement("canvas"); c.width = Math.ceil(w * q); c.height = Math.ceil(h * q); const x = watch(c.getContext("2d"), c); x.scale(q, q); x.translate(w / 2, h / 2); draw(x, w, h); c.W = w; c.H = h; cache.set(key, c); } return c; }
export const put = (x, s, X, Y, k = 1, r = 0, a = 1) => { if (a <= 0) return; const o = a === 1 ? 1 : x.globalAlpha; if (a !== 1) x.globalAlpha = o * a; if (r) { x.save(); x.translate(X, Y); x.rotate(r); x.drawImage(s, -s.W * k / 2, -s.H * k / 2, s.W * k, s.H * k); x.restore(); } else x.drawImage(s, X - s.W * k / 2, Y - s.H * k / 2, s.W * k, s.H * k); if (a !== 1) x.globalAlpha = o; };
export const shade = (c, k) => { const n = parseInt(c.slice(1), 16), f = v => clamp(Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)), 0, 255); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
export const rr = (x, X, Y, w, h, r) => { x.beginPath(); if (x.roundRect) return x.roundRect(X, Y, w, h, r); const q = Math.min(r, w / 2, h / 2); x.moveTo(X + q, Y); x.arcTo(X + w, Y, X + w, Y + h, q); x.arcTo(X + w, Y + h, X, Y + h, q); x.arcTo(X, Y + h, X, Y, q); x.arcTo(X, Y, X + w, Y, q); x.closePath(); };
export const ell = (x, X, Y, a, b, r = 0) => { x.beginPath(); x.ellipse(X, Y, a, b, r, 0, TAU); };
export const lg = (x, x0, y0, x1, y1, ...s) => { const g = x.createLinearGradient(x0, y0, x1, y1); s.forEach((c, i) => g.addColorStop(i / (s.length - 1), c)); return g; };
export const rg = (x, X, Y, r0, r1, ...s) => { const g = x.createRadialGradient(X, Y, r0, X, Y, r1); s.forEach((c, i) => g.addColorStop(i / (s.length - 1), c)); return g; };
export const txt = (x, t, X, Y, s, c, o = {}) => { x.font = `${o.w || 400} ${s}px ${o.f || SIGN}`; x.textAlign = o.a || "center"; x.textBaseline = "middle"; if (o.o) { x.lineJoin = "round"; x.lineWidth = o.lw || s * .2; x.strokeStyle = o.o; x.strokeText(t, X, Y); } x.fillStyle = c; x.fillText(t, X, Y); };
// 有外框的字很吃力，每格重描會讓手機掉格。畫一次存起來，之後只貼圖
// 用同一個字型量字，字型載入及換款時清空。
const widths = new Map(), layouts = new Map();
let ruler;
function resetNames() { widths.clear(); layouts.clear(); }
export function nameWidth(name, size) {
  if (!ruler) {
    ruler = document.createElement("canvas").getContext("2d");
    document.fonts?.addEventListener?.("loadingdone", resetNames);
  }
  const px = Math.ceil(size), key = px + ":" + name;
  if (!widths.has(key)) {
    if (widths.size >= 256) widths.clear();
    ruler.font = "900 " + px + "px " + BODY;
    widths.set(key, Math.ceil(ruler.measureText(name).width));
  }
  return widths.get(key);
}
export function fitName(name, room, size, min = 11) {
  const key = Math.floor(room) + ":" + size + ":" + min + ":" + name;
  if (layouts.has(key)) return layouts.get(key);
  let lines = [name];
  if (nameWidth(name, min) > room) {
    const chars = [...name], mid = Math.ceil(chars.length / 2);
    lines = [chars.slice(0, mid).join(""), chars.slice(mid).join("")];
  }
  while (size > min && lines.some(t => nameWidth(t, size) > room)) size = Math.max(min, size - 1);
  const width = Math.max(...lines.map(t => nameWidth(t, size)));
  const layout = { lines, size, width, height: lines.length * (size + 1) };
  if (layouts.size >= 256) layouts.clear();
  layouts.set(key, layout);
  return layout;
}
export function drawName(x, layout, X, Y, color, outline) {
  const { lines, size, height } = layout;
  for (let i = 0; i < lines.length; i++)
    label(x, lines[i], X, Y - height / 2 + (i + .5) * (size + 1), size, color, { w:900, f:BODY, o:outline, lw:4 });
}
const tc = new Map();
export function clearSprites() {
  resetNames();
  for (const m of [cache, tc]) { for (const c of m.values()) c.width = 0; m.clear(); }
}
export const label = (x, t, X, Y, s, c, o = {}, z = 1) => {
  const k = t + "|" + s + c + (o.o || "") + (o.lw || 0) + (o.f || "") + (o.w || ""); let q = tc.get(k);
  if (!q || stale(q)) { if (tc.size > 260) for (const z of [...tc.keys()].slice(0, 130)) tc.delete(z); const D = 2, lw = o.lw || s * .2; q = document.createElement("canvas"); const m = watch(q.getContext("2d"), q); m.font = `${o.w || 400} ${s}px ${o.f || SIGN}`; q.W = Math.ceil(m.measureText(t).width + lw * 2 + 6); q.H = Math.ceil(s * 1.5 + lw * 2); q.width = q.W * D; q.height = q.H * D; m.scale(D, D); m.translate(q.W / 2, q.H / 2); txt(m, t, 0, 0, s, c, { ...o, a: "center" }); q.p = lw + 3; tc.set(k, q); }
  const w = q.W * z, h = q.H * z; x.drawImage(q, o.a === "left" ? X - q.p * z : o.a === "right" ? X - w + q.p * z : X - w / 2, Y - h / 2, w, h);
};
// 只讀畫面事件，不送出操作。
export class Feedback {
  constructor(buzz, calm, onSecond) {
    this.onSecond = onSecond;
    this.buzz = buzz;
    this.calm = calm;
    this.chain = this.ttl = this.flash = this.hint = 0;
  }
  clock(seconds) {
    const s = Math.ceil(seconds);
    if (s === this.seconds) return;
    this.seconds = s; this.onSecond?.(s);
    if (s === 10 || s === 3 || s === 2 || s === 1) this.buzz(s === 10 ? [12, 70, 12] : 10);
  }
  get hintAlpha() {
    return this.used ? Math.max(0, this.hint * 4) : 1;
  }
  impact(hurt) {
    this.color = hurt ? "#f45339" : "#fff3dc";
    this.flash = hurt ? .3 : .14;
  }
  score(show = true) {
    this.chain = this.combo > 0 ? this.chain + 1 : 1;
    this.combo = 2.4;
    this.color = "#ffcf33";
    this.flash = .22;
    if (show && this.chain >= 2) this.note("連拿 " + this.chain + " 次", this.color);
    this.buzz(this.chain > 1 ? [18, 24, 32] : 16);
  }
  note(text, color, duration = 1) {
    this.text = text; this.paper = color; this.ttl = duration;
  }
  down(seconds, why) {
    if (seconds > 0) {
      this.combo = 0;
      this.fell = true;
      this.note(why + "　" + Math.ceil(seconds) + " 秒回場", "#fff3dc");
    } else if (this.fell) {
      this.fell = false;
      this.note("回來了！", "#ffcf33");
      this.buzz([12, 38, 12, 38, 24]);
    }
  }
  step(dt) {
    if (this.combo > 0) this.combo -= dt;
    if (this.ttl > 0) this.ttl -= dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.hint > 0) this.hint -= dt;
  }
  draw(x, W, H) {
    const s = this.seconds;
    if (s > 0 && s <= 10) {
      x.fillStyle = "#931d16"; x.fillRect(0,0,W,5);
      x.fillStyle = s <= 3 ? "#ff7145" : "#ffcf33";
      x.fillRect(W*(10-s)/20,0,W*s/10,5);
    }
    if (this.flash > 0) {
      x.fillStyle = this.color;
      x.fillRect(0,H*.27,4,H*.46); x.fillRect(W-4,H*.27,4,H*.46);
    }
    if (this.ttl > 0) {
      const w = Math.min(W-24, 30 + [...this.text].length*16), y = H-28;
      x.save(); x.globalAlpha = this.calm ? 1 : Math.min(1,this.ttl*5);
      rr(x,(W-w)/2,y-17,w,34,10); x.fillStyle="#43150e"; x.fill();
      txt(x,this.text,W/2,y,16,this.paper,{w:900,f:BODY});
      x.restore();
    }
  }
}
export class FX {
  constructor(onBrush) { this.onBrush = onBrush; this.p = []; this.t = []; this.sh = 0; this.stop = 0; this.calm = matchMedia("(prefers-reduced-motion: reduce)").matches; }
  add(o) { if (this.p.length > 420) this.p.shift(); this.p.push({ vx: 0, vy: 0, g: 0, r: 0, vr: 0, s: 5, c: "#fff", k: "o", d: 1, l: .5, ...o, L: o.l || .5 }); }
  burst(X, Y, n, o = {}) { if (this.calm) n = Math.min(3,n); for (let i = 0; i < n; i++) { const a = o.a !== undefined ? o.a + (Math.random() - .5) * (o.w || 1) : Math.random() * TAU, v = (o.v || 160) * (.3 + Math.random() * .9), c = Array.isArray(o.c) ? o.c[Math.random() * o.c.length | 0] : o.c || "#fff"; this.add({ x: X, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), g: o.g || 0, s: (o.s || 5) * (.5 + Math.random()), c, k: o.k || "o", l: (o.l || .5) * (.6 + Math.random() * .7), r: Math.random() * TAU, vr: (Math.random() - .5) * 14, d: o.d ?? .94 }); } }
  // 白圈只表示彈道接觸，黃色命中和扣血等裁判。
  glance(X, Y, mine = false) {
    if (mine) this.onBrush?.();
    if (!mine) {
      if (!this.calm) this.ring(X, Y, 27, "#fff6dc", .36, 4);
      return;
    }
    // 第一格就有大小。減少動態時只留一點白光。
    this.add({ x:X, y:Y, s:8, c:"#fff6dc", l:.13 });
    if (!this.calm) for (const v of [-1,1])
      this.add({ x:X+v*9, y:Y-6, vx:v*86, vy:-95, s:4, l:.14 });
  }
  // 命中當格就畫完整範圍，之後只淡出。
  contact(X, Y, r) { this.p.push({ x: X, y: Y, k: "ring", s: r, full: true, c: "#ffcf33", l: .14, L: .14, w: 4, vx: 0, vy: 0, g: 0, d: 1 }); }
  ring(X, Y, r, c = "#fff", l = .35, w = 6) { this.p.push({ x: X, y: Y, k: "ring", s: r, c, l, L: l, w, vx: 0, vy: 0, g: 0, d: 1 }); }
  pop(t, X, Y, c = "#fff", s = 26, o = "#2a1610") { this.t.push({ t, x: X, y: Y, c, s, o, l: .85, L: .85 }); if (this.t.length > 26) this.t.shift(); }
  shake(v) { if (!this.calm) this.sh = Math.max(this.sh, v); }
  emit(rate) { return !this.calm && Math.random() < rate * this.dt; }
  step(dt) { this.dt = dt; this.sh *= .0008 ** dt; for (const p of this.p) { p.l -= dt; const f = p.d ** (dt * 60), travel = p.d === 1 ? dt : (1-f)*p.d/(60*(1-p.d));
      const terminal = p.d === 1 ? 0 : p.g*p.d/(60*(1-p.d));
      p.x += p.vx * travel;
      p.y += p.vy * travel + (p.d === 1 ? .5*p.g*dt*dt : terminal*(dt-travel));
      p.vx *= f; p.vy = p.vy*f + (p.d === 1 ? p.g*dt : terminal*(1-f)); p.r += p.vr * dt; } this.p = this.p.filter(p => p.l > 0); for (const t of this.t) { t.l -= dt; if (!this.calm) t.y -= 52 * dt * (t.l + dt/2) * 1.6; } this.t = this.t.filter(t => t.l > 0); }
  off() { return this.sh > .3 ? [(Math.random() - .5) * this.sh, (Math.random() - .5) * this.sh] : [0, 0]; }
  draw(x, text = true) { for (const p of this.p) { const k = p.l / p.L; if (p.k === "ring") { x.globalAlpha = k; x.strokeStyle = p.c; x.lineWidth = p.w * k; x.beginPath(); x.arc(p.x, p.y, p.s * (p.full ? 1 : 1 - k * k), 0, TAU); if (p.full) { x.fillStyle = "rgba(255,207,51,.32)"; x.fill(); } x.stroke(); continue; } x.globalAlpha = Math.min(1, k * 2.2); x.fillStyle = p.c; if (p.k === "o") { x.beginPath(); x.arc(p.x, p.y, p.s * (.35 + k * .65), 0, TAU); x.fill(); } else if (p.k === "smoke") { x.globalAlpha = k * .42; x.beginPath(); x.arc(p.x, p.y, p.s * (1.7 - k * .9), 0, TAU); x.fill(); } else { x.save(); x.translate(p.x, p.y); x.rotate(p.r); if (p.k === "bit") x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); else { x.beginPath(); x.moveTo(-p.s * .7, p.s * .5); x.lineTo(0, -p.s); x.lineTo(p.s * .6, p.s * .6); x.fill(); } x.restore(); } } x.globalAlpha = 1; if (!text) return; for (const t of this.t) { const k = 1 - t.l / t.L, z = this.calm ? 1 : k < .16 ? .4 + k / .16 * .85 : k < .28 ? 1.25 - (k - .16) / .12 * .25 : 1; x.globalAlpha = Math.min(1, t.l / t.L * 3); label(x, t.t, t.x, t.y, t.s, t.c, { o: t.o }, z); } x.globalAlpha = 1; }
}
export const bottleS = (c = "#1c7a48") => sprite("btl" + c, 26, 62, x => { x.lineJoin = "round"; x.beginPath(); x.moveTo(-4, -28); x.lineTo(4, -28); x.lineTo(4.4, -15); x.quadraticCurveTo(10, -9, 10, -1); x.lineTo(10, 25); x.quadraticCurveTo(10, 28.500, 7, 28.500); x.lineTo(-7, 28.500); x.quadraticCurveTo(-10, 28.500, -10, 25); x.lineTo(-10, -1); x.quadraticCurveTo(-10, -9, -4.4, -15); x.closePath(); x.fillStyle = lg(x, -10, 0, 10, 0, shade(c, -.42), shade(c, .12), c, shade(c, -.5)); x.fill(); x.strokeStyle = shade(c, -.68); x.lineWidth = 2; x.stroke(); x.fillStyle = "#fbf0d6"; x.fillRect(-9.2, 3, 18.4, 14); x.fillStyle = "#d5261c"; x.fillRect(-9.2, 3, 18.4, 3); x.fillRect(-9.2, 14, 18.4, 3); txt(x, "乾", 0, 10.4, 8, "#d5261c"); x.fillStyle = "#e0b03a"; rr(x, -5.4, -31, 10.8, 5, 1.6); x.fill(); x.stroke(); x.fillStyle = "rgba(255,255,255,.5)"; rr(x, -7.4, -4, 2.4, 6, 1); x.fill(); rr(x, -7.4, 18.500, 2.4, 6, 1); x.fill(); });
export const capS = () => sprite("cap", 34, 34, x => { x.beginPath(); for (let i = 0; i <= 84; i++) { const a = i / 84 * TAU, r = 14 + Math.cos(a * 21) * .9; x[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } x.fillStyle = lg(x, -10, -12, 10, 12, "#ffe9a0", "#e0a92c", "#a86d0e"); x.fill(); x.strokeStyle = "#6e4306"; x.lineWidth = 1.5; x.stroke(); ell(x, 0, 0, 10.4, 10.4); x.fillStyle = rg(x, -3, -4, 1, 13, "#f0503f", "#c4201a"); x.fill(); txt(x, "乾", 0, .8, 12.500, "#ffe7ae"); x.beginPath(); x.arc(0, 0, 8.8, 3.6, 4.7); x.strokeStyle = "rgba(255,255,255,.6)"; x.lineWidth = 1.6; x.stroke(); });

// 距離從玩家算，方向從鏡頭中心投到邊框。同方向的箭頭沿邊排開。
export function edgeMarks(list, player, cx, cy, z, W, H, blocked = [], limit = 3) {
  const a = W/2 - 19, b = H/2 - 19, used = [];
  for (const p of list) p.dist = (p.x-player.x)**2 + (p.y-player.y)**2;
  for (const p of list.sort((u,v) => (v.priority||0)-(u.priority||0)||u.dist-v.dist)) {
    const dx = (p.x-cx)*z, dy = (p.y-cy)*z;
    if (Math.abs(dx)<W/2 && Math.abs(dy)<H/2) continue;
    const side = Math.abs(dx)*b > Math.abs(dy)*a, k = side ? a/Math.abs(dx) : b/Math.abs(dy);
    for (const d of [0,34,-34,68,-68,102,-102]) {
      const x = W/2 + clamp(dx*k + (side ? 0 : d),-a,a);
      let y = H/2 + clamp(dy*k + (side ? d : 0),-b,b);
      if (!side && dy<0 && blocked[0]?.w>=W/2 && blocked[0].y===0) y=Math.max(y,blocked[0].h+16);
      if (used.some(q => Math.hypot(q.x-x,q.y-y)<33) ||
          blocked.some(q => Math.abs(q.x-x)<q.w+15 && Math.abs(q.y-y)<q.h+15)) continue;
      used.push({ x, y, angle:Math.atan2(dy,dx), color:p.color, side:p.side });
      break;
    }
    if (used.length === limit) break;
  }
  return used;
}

export function arrows(x, marks) {
  for (const p of marks) {
    x.save(); x.translate(p.x,p.y); x.rotate(p.angle); x.globalAlpha = .88;
    x.beginPath(); x.moveTo(13,0); x.lineTo(-8,-10); x.lineTo(-3,0); x.lineTo(-8,10); x.closePath();
    x.fillStyle = p.color; x.fill(); x.strokeStyle = "#29150d"; x.lineWidth = 2.6; x.stroke(); x.restore();
    if (p.side>=0) teamMark(x,p.x,p.y,p.side,4);
  }
}

// 找不到空位就省略名牌，別蓋住角色或飛行物。
export function freeTag(used, W, H, a, b, w, h, offsets) {
  const x = clamp(a,w,W-w);
  for (const dy of offsets) {
    const y = b+dy;
    if (y<h || y>H-h || used.some(q => Math.abs(x-q.x)<w+q.w && Math.abs(y-q.y)<h+q.h)) continue;
    const tag = { x, y, w, h };
    used.push(tag);
    return tag;
  }
}

// 名牌與人物共用當格投影。只向上讓一行，邊緣才內縮。
export function headTag(placed,W,x,top,w,h,ceiling=39) {
  const a=clamp(x,w+2,W-w-2), y=Math.max(ceiling+h,top-h-2);
  let best, cost=Infinity;
  for (const dy of [0,-2*h-1,-h,4]) {
    const p={x:a,y:Math.max(ceiling+h,y+dy),w,h};
    let overlap=0;
    for (const q of placed) {
      const dx=w+q.w-Math.abs(q.x-a);
      if (dx>0) overlap+=dx*Math.max(0,h+q.h-Math.abs(q.y-p.y));
    }
    if (overlap<cost) { best=p; cost=overlap; }
    if (!overlap) break;
  }
  placed.push(best);
  return best;
}
// 對戰名字照一般手遊：小字描邊、底色透明，固定在頭上；靠近搖桿和按鈕就變淡，不擋操作。
export const TEAM_TEXT=["#9bd7ff","#ff9c85","#8fe6aa"];
export const dimName=(pads,X,Y,w,h)=>pads?.some(q=>Math.abs(q.x-X)<q.w+w && Math.abs(q.y-Y)<q.h+h) ? .35 : 1;
export function headName(x,text,X,Y,size,color,alpha=1,z=1) {
  const old=x.globalAlpha;
  x.globalAlpha=old*alpha;
  label(x,text,X,Y,size,color,{w:900,f:BODY,o:"#2a1610",lw:3},z);
  x.globalAlpha=old;
}
// 每局一份。沿用相對位置，重新展開時多留空隙，避免擦邊反覆切換。
export function tagLayout() {
  const ids = new Map(), objects = new WeakMap();
  return (id, used, W, H, a, b, w, h, offsets, priority = false) => {
    const slots = id && typeof id==="object" ? objects : ids;
    const old = slots.get(id), pad = old === -1 && !priority ? h * .35 : 0;
    if (W < w*2 || H < h*2) return;
    const x = clamp(a,w,W-w), rows = offsets.length;
    const count = rows + (priority ? 6 : 0);
    for (let i = old >= 0 && old < count ? -1 : 0; i < count; i++) {
      if (i === old) continue;
      const k = i < 0 ? old : i;
      const side = k-rows;
      const y = k < rows ? b+offsets[k] : clamp(b+(Math.floor(side/2)-1)*(2*h+2),h,H-h);
      const u = k < rows ? x : clamp(x+(k%2 ? 1 : -1)*(w+2*h),w,W-w);
      if (y < h || y > H-h) continue;
      let clear = true;
      for (const q of used) if (Math.abs(q.x-u) < w+q.w+pad && Math.abs(q.y-y) < h+q.h+pad) { clear=false; break; }
      if (!clear) continue;
      const spot = {x:u,y,w,h};
      used.push(spot); slots.set(id,k);
      return spot;
    }
    // 起跑擠成一團時，重要名牌再往上下找空位。
    if (priority) {
      for (let step = 2*h+3; step < H; step += 2*h+3) {
        for (const y of [b-step,b+step]) {
          if (y < h || y > H-h) continue;
          if (used.some(q => Math.abs(q.x-x)<w+q.w && Math.abs(q.y-y)<h+q.h)) continue;
          const spot = {x,y,w,h};
          used.push(spot); slots.set(id,-1);
          return spot;
        }
      }
    }
    slots.set(id,-1);
  };
}

// 隊形固定，和隊色、玩家視角無關。
export function teamMark(x, a, b, side, r = 5, color) {
  x.beginPath();
  if (side === 1) {
    x.moveTo(a,b-r*1.2); x.lineTo(a+r*1.1,b+r*.88); x.lineTo(a-r*1.1,b+r*.88); x.closePath();
  } else if (side === 2) x.rect(a-r,b-r,2*r,2*r);
  else x.arc(a,b,r,0,TAU);
  x.fillStyle = color || (side === 0 ? "#95d9ff" : side === 1 ? "#ff8664" : side === 2 ? "#87edaf" : "#fff3dc");
  x.fill(); x.strokeStyle = "#30170e"; x.lineWidth = r*.34; x.stroke();
}

export const tableHidden = () => document.hidden || document.getElementById("app")?.hasAttribute("data-covered");

// 桌面被遮住時取消排程。回來的第一幀不把離開時間算進動作。
export function canvasLoop(cv, draw, foreground = false) {
  let frame, timer, outside = false, stopped = false, first = true;
  const blocked = () => stopped || (foreground ? document.hidden : outside || tableHidden());
  function queue() {
    if (!frame && !blocked()) frame = requestAnimationFrame(run);
  }
  function run(t) {
    frame = 0;
    if (blocked()) return;
    let delay;
    // 某一格出錯只少那一格，動畫照走
    try { delay = draw(t, first); } catch (e) { queue(); throw e; } finally { first = false; }
    if (delay === false || stopped) return;
    if (delay) timer = setTimeout(queue, delay);
    else queue();
  }
  function refresh() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    frame = 0;
    first = true;
    queue();
  }
  const observer = foreground ? null : window.IntersectionObserver && new IntersectionObserver(([entry]) => {
    if (outside === entry.isIntersecting) { outside = !entry.isIntersecting; refresh(); }
  });
  observer?.observe(cv);
  document.addEventListener?.("visibilitychange", refresh);
  if (!foreground) addEventListener("tablevisibility", refresh);
  queue();
  return { refresh, stop() {
    stopped = true;
    refresh();
    observer?.disconnect();
    document.removeEventListener?.("visibilitychange", refresh);
    if (!foreground) removeEventListener("tablevisibility", refresh);
  } };
}

// 只用當格畫到的敵人，不預測走位或反射。
export function screenTarget(rows, team, teamIndex, point, x, y, cx, cy, hw, hh, hit) {
  let best = Infinity, target = null;
  for (const row of rows) {
    const id = row[0], p = point(id);
    if (!p || row[6] || row[teamIndex] === team) continue;
    const X = p.x ?? p[0], Y = p.y ?? p[1];
    if (Math.abs(X-cx)>hw || Math.abs(Y-cy)>hh) continue;
    const d = id === hit ? -1 : (X-x)**2 + (Y-y)**2;
    if (d < best) { best = d; target = {id, x:X, y:Y, a:Math.atan2(Y-y,X-x), d:Math.hypot(X-x,Y-y)}; }
  }
  return target;
}
export function reticle(x,X,Y,r) {
  x.save(); x.translate(X,Y);
  for (const c of ["#472114","#fffdf3"]) {
    x.strokeStyle=c; x.lineWidth=c==="#472114"?7:3;
    x.beginPath(); x.arc(0,0,r,0,TAU);
    for(let i=0;i<4;i++){x.moveTo(r-7,0); x.lineTo(r+7,0); x.rotate(TAU/4);}
    x.stroke();
  }
  x.restore();
}
export function underTag(tags,x,y,w,h,H) {
  const base=Math.min(y,H-h-2);
  for(const shift of [0,2*h+2,-h]) {
    const Y=base+shift;
    if(Y>H-h || tags.some(q=>q.tag && Math.abs(q.x-x)<q.w+w && Math.abs(q.y-Y)<q.h+h)) continue;
    const t={x,y:Y,w,h,tag:true}; tags.push(t); return t;
  }
  const t={x,y:base,w,h,tag:true}; tags.push(t); return t;
}

// 合併連續小轉彎時，球也跟著最後一筆實際送出的方向。
export function stickOffset(joy, input, dead) {
  if (!joy) return [0,0];
  const x=joy.x-joy.x0, y=joy.y-joy.y0, d=Math.hypot(x,y);
  if (d<dead) return [0,0];
  if (!input) return [x,y];
  const k=d/(Math.hypot(input.mx,input.my)||1);
  return [input.mx*k,input.my*k];
}
