// 熱炒大亂鬥的對戰核心。伺服器每秒算 30 次；手機用同一個 walk 先預測自己的位置。
export const W = 1500, H = 1500, R = 34, SPEED = 172, HP = 100, AMMO = 3, RELOAD = 1.15, REGEN_WAIT = 3, DOWN = .55, MATCH = 60, CAP_MAX = 12, RUSH = 10, CD = .34;

// 四個角色血量、跑速、彈藥都一樣，只差攻擊的形狀。數值用 test/balance.mjs 對打調平。
// tough 是受到傷害的倍率。數值由 test/balance.mjs 模擬對戰調出來
// 大招靠打中人集氣，集滿 1 才能放
export const FIGHTERS = {
  shrimp: { n: "蝦兵", d: "泡泡直線打得遠", s: "大浪", sd: "一顆大泡泡穿過所有人，把人沖開", k: "彈開", kd: "背向對手跳開", kc: 7, dmg: 26, tough: .92, spd: 600, range: 610, rad: 18 },
  wok: { n: "鍋鏟師傅", d: "近身揮鏟，擋泡泡和筷子", s: "旋風鏟", sd: "轉一秒，邊跑邊掃", k: "鍋蓋擋", kd: "一秒多內只受三成傷", kc: 9, dmg: 25, tough: .83, arc: .95, range: 177, dash: .2 },
  bottle: { n: "酒瓶仔", d: "丟過桌子，落地炸開", s: "滿桌乾杯", sd: "一次砸五瓶，蓋住一大片", k: "補瓶", kd: "立刻補一瓶", kc: 8, dmg: 40, tough: .52, lob: .8, range: 445, rad: 86 },
  chop: { n: "竹筷俠", d: "一次射三根，靠近更痛", s: "筷子雨", sd: "九根筷子扇形射出去", k: "翻滾", kd: "快速滾開，順便補一發", kc: 7, dmg: 11.8, tough: 1.01, spd: 660, range: 480, rad: 14, n3: 3, spread: .15 },
};
export const FK = Object.keys(FIGHTERS);

// 桌椅擋路，上下左右對稱
const q = (x, y, w, h) => [[x, y, w, h], [W - x - w, y, w, h], [x, H - y - h, w, h], [W - x - w, H - y - h, w, h]];
const as = (k, L) => L.map(w => [...w, k]);
// 三張地圖。slip 是腳步抓地力，越小越滑。牆最後一格是樣子
export const MAPS = [
  { n: "熱炒店", s: "老地方，桌子後面最安全", slip: 15, w: [...as("t", q(290, 300, 190, 80)), ...as("b", q(210, 560, 80, 150)), ...as("t", [[660, 330, 180, 80], [660, 1090, 180, 80], [470, 690, 80, 120], [950, 690, 80, 120]])] },
  { n: "夜市街", s: "穿過攤位搶瓶蓋", slip: 15, w: [...as("s", q(270, 340, 250, 84)), ...as("b", q(420, 590, 80, 90)), ...as("s", [[630, 235, 240, 84], [630, 1181, 240, 84]]), ...as("t", [[170, 690, 80, 120], [1250, 690, 80, 120]])] },
  { n: "冷凍庫", s: "冰櫃擋路，繞到側面打", slip: 15, w: [...as("f", q(235, 325, 84, 190)), ...as("i", q(440, 430, 140, 76)), ...as("i", [[480, 712, 76, 76], [944, 712, 76, 76]]), ...as("f", [[655, 205, 190, 84], [655, 1211, 190, 84]])] },
];
// 瓶蓋槍戰的三張地圖，編號接在後面
export const GMAPS = [
  { n: "廟口辦桌", s: "長桌多，轉角小心有人", slip: 15, w: [...as("r", q(330, 300, 200, 70)), ...as("g", q(250, 540, 70, 130)), ...as("l", [[690, 500, 120, 70], [690, 930, 120, 70], [470, 700, 70, 100], [960, 700, 70, 100]])] },
  { n: "夜市停車場", s: "視野開，狙擊好用", z3: 60, slip: 15, w: [...as("m", q(290, 230, 180, 76)), ...as("m", q(180, 480, 150, 70)), ...as("k", q(540, 470, 80, 150)), ...as("v", [[370, 690, 90, 120], [1040, 690, 90, 120]])] },
  { n: "後廚房", s: "走道窄，散彈好用", z3: -95, slip: 15, w: [...as("h", q(260, 330, 70, 210)), ...as("h", q(440, 250, 180, 70)), ...as("s", q(480, 520, 76, 76)), ...as("d", [[330, 712, 150, 76], [1020, 712, 150, 76]]), ...as("s", [[712, 520, 76, 60], [712, 920, 76, 60]])] },
];
export const TAG_MAP = MAPS.length + GMAPS.length, SEAT_MAP = TAG_MAP + 1;
const ALL = [...MAPS, ...GMAPS, {...MAPS[0], w:MAPS[0].w.slice(0,6)}, {...MAPS[0], w:[]}];
// 同一台伺服器會同時跑好幾桌，所以每次計算前都先換成那一桌的地圖
export let MAP = MAPS[0]; export const use = i => { MAP = ALL[i] || MAPS[0]; };
export const ITEMS = [["紅豆湯", "補血"]];
// 出生點避開三張圖的桌角，面向中央。
const SPAWN = [[540, 550], [960, 950], [960, 550], [540, 950], [750, 460], [750, 1040], [390, 750], [1110, 750], [372, 480], [1128, 1020], [1128, 480], [372, 1020]];
// 多人局用外圈走道，分散出生點與瓶蓋。
const OUTER = [[365,520],[1135,980],[1135,520],[365,980],[750,480],[750,1020],
  [345,750],[1155,750],[480,175],[1020,1325],[1020,175],[480,1325]];
// 舊版畫面和本機對戰仍會查詢簾子。
export const CURTAINS = [], REVEAL = 180;
export const hidden = () => false;
export const MAGNET = R * 3, CAP_RADIUS = 18, ITEM_RADIUS = 30;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// 一步的移動（用精確積分，每秒算 30 次和 60 次結果一樣）：起步和停下有一點重量，出手時會慢下來，被打中會被推開
export function walk(b, dt) {
  const ox = b.x, oy = b.y;
  let dx, dy;
  if (b.dash > 0) { const t = Math.min(dt, b.dash); b.dash = Math.max(0,b.dash-dt); b.vx = Math.cos(b.da) * SPEED * 3; b.vy = Math.sin(b.da) * SPEED * 3; dx = b.vx * t; dy = b.vy * t; }
  else if (b.direct) {
    const speed = SPEED * (b.hold ? 1.14 : 1);
    b.vx = b.mx * speed; b.vy = b.my * speed;
    dx = b.vx * dt; dy = b.vy * dt;
  }
  else if (b.brawl) {
    const speed = SPEED * (b.spin > 0 ? 1.35 : b.cd > 0 ? .7 : 1);
    b.vx = b.mx * speed; b.vy = b.my * speed;
    dx = b.vx * dt; dy = b.vy * dt;
  }
  else { const sp = SPEED * (b.spin > 0 ? 1.35 : b.cd > 0 ? .7 : 1) * (b.fast > 0 ? 1.32 : 1) * (b.hold ? 1.14 : 1) * (b.stun > 0 ? .25 : 1), G = MAP.slip, k = 1 - Math.exp(-dt * G), tx = b.mx * sp, ty = b.my * sp; dx = tx * dt + (b.vx - tx) * k / G; dy = ty * dt + (b.vy - ty) * k / G; b.vx += (tx - b.vx) * k; b.vy += (ty - b.vy) * k; }
  if (b.kx || b.ky) { const k = 1 - Math.exp(-dt * 9); dx += b.kx * k / 9; dy += b.ky * k / 9; b.kx *= 1 - k; b.ky *= 1 - k; if (Math.abs(b.kx) + Math.abs(b.ky) < 3) b.kx = b.ky = 0; }
  b.x = clamp(b.x + dx, R, W - R); b.y = clamp(b.y + dy, R, H - R);
  b.cd -= dt; if (b.fast > 0) b.fast -= dt; if (b.spin > 0) b.spin -= dt;
  let wall, sliding;
  for (const [x, y, w, h] of MAP.w) {
    if (b.x <= x - R || b.x >= x + w + R || b.y <= y - R || b.y >= y + h + R) continue;
    const cx = clamp(b.x, x, x + w), cy = clamp(b.y, y, y + h); let dx = b.x - cx, dy = b.y - cy; const d = Math.hypot(dx, dy);
    if (d >= R) continue;
    if (d > .001) {
      b.x = cx + dx / d * R; b.y = cy + dy / d * R;
      if (b.direct && MAP===ALL[TAG_MAP]) {
        // 正推牆面就停。手指偏向哪邊就往哪邊滑，圓角一定滑得過去。
        const nx = dx / d, ny = dy / d, side = b.my * nx - b.mx * ny, push = Math.hypot(b.mx, b.my);
        if (push && b.mx * nx + b.my * ny < 0) {
          const lean = Math.abs(side) / push, speed = Math.hypot(b.vx, b.vy);
          const along = !nx || !ny ? Math.max(lean, Math.min(.72, Math.max(0, lean - .03) * 6)) : Math.max(.92, lean);
          const dir = lean < 1e-6 ? Math.sign(nx) : Math.sign(side);
          const extra = dir * along * speed * dt - ((b.y - oy) * nx - (b.x - ox) * ny);
          b.x -= ny * extra; b.y += nx * extra; sliding = true;
        }
        continue;
      }
      // 推著桌邊走不會黏住：桌角就在旁邊時，順著推的方向滑過去
      const nx = dx / d, ny = dy / d, into = -(b.mx * nx + b.my * ny);
      if (into > .35 && !(b.dash > 0) && !b.kx && !b.ky) {
        const side = b.mx * -ny + b.my * nx, flat = !nx !== !ny, along = flat && !ny ? [y, y + h, b.y, -ny + nx] : flat ? [x, x + w, b.x, -ny] : null;
        if (b.direct && GMAPS.includes(MAP) && !flat) {
          // 瓶蓋槍戰：正對圓角時也保留切向步幅。
          const dir=Math.abs(side)<1e-6 ? Math.sign(nx) : Math.sign(side);
          const alongSpeed=Math.max(.92*Math.hypot(b.vx,b.vy),Math.abs(side)*SPEED);
          const extra=dir*alongSpeed*dt-((b.y-oy)*nx-(b.x-ox)*ny);
          b.x-=ny*extra; b.y+=nx*extra; sliding=true;
          continue;
        }
        if (b.brawl) {
          // 正推桌面時朝近端滑，手指微晃仍沿同一側走。
          if (flat) {
            const key=x+y*W;
            const near=(along[2]<(along[0]+along[1])/2?-1:1)*along[3];
            const dir=Math.abs(side)>.12 ? Math.sign(side) : b.wall===key ? b.slide : near;
            const tangent=dir*Math.min(1,Math.max(.72,Math.abs(side)*2));
            const extra=(tangent-side)*Math.hypot(b.vx,b.vy)*dt;
            b.x-=ny*extra; b.y+=nx*extra;
            wall=key; b.slide=dir; sliding=true;
          } else if (!flat && Math.abs(side)<.55) {
            const dir=Math.abs(side)<.12 && b.wall===x+y*W ? b.slide : Math.sign(side) || Math.sign(nx);
            const extra=Math.max(0,.92*Math.hypot(b.vx,b.vy)-Math.abs(b.vy*nx-b.vx*ny))*dt;
            b.x-=ny*dir*extra; b.y+=nx*dir*extra;
            wall=x+y*W; b.slide=dir; sliding=true;
          }
          continue;
        }
        let go = b.direct || Math.abs(side) > .12 ? Math.sign(side) : 0;
        if (!go && along) { const lo = along[2] - along[0], hi = along[1] - along[2]; if (b.direct || Math.min(lo, hi) < 34) go = (lo < hi ? -1 : 1) * along[3]; }
        const add = Math.max(0, Math.min(1, into + Math.abs(side)) * .72 - Math.abs(side)) * SPEED * (!b.direct && b.cd > 0 ? .7 : 1) * dt;
        if (go) { b.x += -ny * go * add; b.y += nx * go * add; }
      }
    }
    else { const o = [[b.x - x, -1, 0], [x + w - b.x, 1, 0], [b.y - y, 0, -1], [y + h - b.y, 0, 1]].sort((a, c) => a[0] - c[0])[0]; b.x += o[1] * (o[0] + R); b.y += o[2] * (o[0] + R); }
  }
  if (!sliding && (b.direct || b.brawl) && !b.kx && !b.ky && !b.dash && (b.x-ox)*b.mx+(b.y-oy)*b.my < -1e-7) {
    b.x=ox; b.y=oy;
  }
  if (b.direct && dt > 0) { b.vx = (b.x - ox) / dt; b.vy = (b.y - oy) / dt; }
  if (b.brawl) b.wall = wall;
}
export function inWall(x, y, r = 0) {
  for (const wall of MAP.w) {
    if (x > wall[0] - r && x < wall[0] + wall[2] + r && y > wall[1] - r && y < wall[1] + wall[3] + r) return true;
  }
  return false;
}
export const sees = (x1, y1, x2, y2) => { const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 30); for (let i = 1; i < n; i++) if (inWall(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n)) return false; return true; };

export function newWorld(list, teams, map = 0) { use(map);
  // list: [{id, f}]
  const w = { t: 0, left: MATCH, seq: 1, b: {}, shots: [], caps: [], ev: [], capT: 0, capV: 1, map, items: [], itT: 7, itV: 1, teams: !!teams, pairs: teams && list.length === 4, duel: list.length === 2, many: list.length > 6 };
  list.forEach((p, i) => { const [x, y] = (w.many ? OUTER : SPAWN)[i % SPAWN.length]; w.b[p.id] = { brawl: 1, quiet: 9, id: p.id, f: FIGHTERS[p.f] ? p.f : "shrimp", tm: teams ? p.tm ?? i % 2 : i, x, y, hp: HP, am: AMMO, rl: 0, cd: 0, hurt: 9, down: 0, safe: 1.1, cap: 0, ko: 0, dmg: 0, it: 0, out: 0, bst: 0, mx: 0, my: 0, vx: 0, vy: 0, kx: 0, ky: 0, dash: 0, da: 0, spin: 0, sc: 0, kc: 0, gd: 0, st: 0, n: 0, nt: 0, a: Math.atan2(H / 2 - y, W / 2 - x), sp: i % SPAWN.length }; });
  for (let i = 0; i < (w.many ? list.length : 6); i++) {
    scatter(w);
  }
  return w;
}
function scatter(w) {
  const span=w.many ? 930 : 520, bodies=Object.values(w.b);
  const clearance=w.t<.1 ? MAGNET+SPEED*.5 : MAGNET;
  for (let i=0;i<24;i++) {
    const x=W/2+(Math.random()-.5)*span, y=H/2+(Math.random()-.5)*span;
    if (inWall(x,y,Math.max(R,CAP_RADIUS)) || bodies.some(b=>Math.hypot(x-b.x,y-b.y)<=clearance) || w.many && w.caps.some(c=>Math.hypot(x-c.x,y-c.y)<130)) continue;
    dropCap(w,x,y);
    return;
  }
}
function dropCap(w, x, y) { w.capV++; if (w.caps.length < 40 && !inWall(x,y,R)) w.caps.push({ i: w.seq++, x: clamp(x, 40, W - 40), y: clamp(y, 40, H - 40) }); }

// n 是手機送出的編號。快照會回報「第 n 筆已經走了 nt 秒」，手機才能精準對帳
export function setInput(w, id, mx, my, n) { const b = w.b[id]; if (!b) return; if (n) { b.n = n; b.nt = 0; } mx = +mx || 0; my = +my || 0; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; } b.mx = mx; b.my = my; }
// 沿中心線算到第一道桌邊，瞄線、飛行與揮鏟共用。
export function ray(x, y, angle, limit, thru = false) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const ix = Math.abs(dx) < 1e-10 ? 1e12 : 1 / dx, iy = Math.abs(dy) < 1e-10 ? 1e12 : 1 / dy;
  let end = Math.min(limit, (ix > 0 ? W - x : -x) * ix, (iy > 0 ? H - y : -y) * iy);
  if (!thru) for (const w of MAP.w) {
    const x0 = (w[0] - x) * ix, x1 = (w[0] + w[2] - x) * ix;
    const y0 = (w[1] - y) * iy, y1 = (w[1] + w[3] - y) * iy;
    const enter = Math.max(0, Math.min(x0, x1), Math.min(y0, y1));
    if (enter < end && enter <= Math.min(Math.max(x0, x1), Math.max(y0, y1))) end = enter;
  }
  return Math.max(0, end);
}
export const WINDUP = 1 / 15;
// 畫面預測和裁判用同一個可達範圍。
export function lunge(b, foes, angle) {
  const F=FIGHTERS.wok, speed=SPEED*3;
  let distance=Infinity, da=angle;
  for (const o of foes) {
    if (o.down>0 || o.safe>0 || o.ghost || (b.tm!=null && o.tm===b.tm)) continue;
    const dx=o.x-b.x, dy=o.y-b.y, d=Math.hypot(dx,dy);
    if (d>=distance || d>F.range+speed*F.dash) continue;
    const a=Math.atan2(dy,dx);
    if (Math.cos(a-angle)<Math.cos(F.arc) || ray(b.x,b.y,a,d)<d) continue;
    distance=d; da=a;
  }
  return {dash:distance===Infinity ? 0 : Math.max(0,distance-F.range+.000001)/speed, da};
}
// 兩端共用可交戰的視野，手機依這個範圍取景。
export const VIEW_X=650, VIEW_Y=360;
export const inSight=(a,b)=>Math.abs(a.x-b.x)<=VIEW_X && Math.abs(a.y-b.y)<=VIEW_Y;
export function reach(f,sup) {
  const F=FIGHTERS[f];
  return F.arc ? sup ? 170 : F.range+F.dash*SPEED*3 : sup && !F.lob ? f==="shrimp"?720:520 : F.range;
}
// 拋物線算到落地，直射反覆估算交會點。延遲只補在瞄準，命中仍看實際碰撞。
export function autoAim(b, foes, sup, selected, strict = false, bearing, lag=0) {
  const F=FIGHTERS[b.f], wave=sup && b.f==="shrimp", range=reach(b.f,sup);
  let best, cost=Infinity, angle, distance;
  for (const o of foes) {
    if (o.down>0 || o.safe>0 || o.ghost || b.tm!=null && b.tm===o.tm) continue;
    const dx=o.x-b.x, dy=o.y-b.y, d=Math.hypot(dx,dy);
    if (strict && (d>range || !inSight(b,o))) continue;
    const a=Math.atan2(dy,dx), manual=Number.isFinite(bearing);
    const deviation=manual ? 1-Math.cos(a-bearing) : 0;
    if (manual && deviation>.33) continue;
    const blocked=!F.lob && !wave && ray(b.x,b.y,a,d)<d;
    if (strict && blocked) continue;
    const score=d+(blocked?500:0)+deviation*9000;
    if (score>=cost) continue;
    let x=dx,y=dy,r=d;
    if (!F.arc) {
      const vx=o.vx||0, vy=o.vy||0, speed=wave?430:F.spd;
      for(let i=0;i<(F.lob?1:3);i++) {
        const t=lag+(sup ? .2 : 0)+(F.lob || Math.max(0,r-30)/speed);
        x=clamp(o.x+vx*t,R,W-R)-b.x;
        y=clamp(o.y+vy*t,R,H-R)-b.y;
        r=Math.hypot(x,y);
      }
      const margin=F.lob ? F.rad+R*.6 : 30+R+(wave?62:F.rad);
      if(strict && (r>=range+margin || Math.abs(x)>VIEW_X || Math.abs(y)>VIEW_Y)) continue;
    }
    const lead=Math.atan2(y,x);
    if (strict && !F.arc && !F.lob && !wave && ray(b.x,b.y,lead,r)<r) continue;
    best=o; cost=score; angle=lead; distance=F.lob?clamp(r,60,range):r;
  }
  if (!best) return null;
  if (selected) selected(best);
  return [angle,distance];
}
// 亮圈只預報現在出手，保留對手轉向閃避的空間。
export function signal(b,o,sup,lag=0,aim=autoAim(b,[o],sup,null,true,null,lag)) {
  if (!aim || b.f!=="wok") return aim;
  const dx=o.x-b.x, dy=o.y-b.y, limit=reach(b.f,sup);
  const atPress=Math.hypot(dx+(o.vx||0)*lag,dy+(o.vy||0)*lag);
  const t=lag+(sup ? .2 : Math.max(WINDUP,(atPress-FIGHTERS.wok.range)/(SPEED*3)));
  const x=dx+(o.vx||0)*t, y=dy+(o.vy||0)*t, d=Math.hypot(x,y);
  if (d>limit || !sup && d>Math.max(FIGHTERS.wok.range,atPress)+.01 || ray(b.x,b.y,Math.atan2(y,x),d)<d) return null;
  return aim;
}
// 這一招會射出哪些東西。伺服器和手機算法相同，所以手機可以先畫出來
export function volley(f, x, y, ang, dist, sup) {
  const F = FIGHTERS[f], line = (a, k, spd, range, rad, dmg, push, thru) => ({ k, x: x + Math.cos(a) * 30, y: y + Math.sin(a) * 30, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, d: 0, range, rad, dmg, push, thru }), lob = (X, Y, T, dmg) => ({ k: "l", x0: x, y0: y, x: X, y: Y, t: 0, T, rad: F.rad, dmg, push: 190 });
  if (F.lob) { const d = clamp(+dist || F.range, 60, F.range), X = x + Math.cos(ang) * d, Y = y + Math.sin(ang) * d; return sup ? [[0, 0], [105, .4], [105, 1.97], [105, 3.54], [105, 5.11]].map(([r, a], i) => lob(clamp(X + Math.cos(a) * r, 20, W - 20), clamp(Y + Math.sin(a) * r, 20, H - 20), F.lob + i * .11, 25)) : [lob(X, Y, F.lob, F.dmg)]; }
  if (f === "shrimp") return sup ? [line(ang, "w", 430, 720, 62, 32, 620, 1)] : [line(ang, "b", F.spd, F.range, F.rad, F.dmg, 150)];
  if (f === "chop") return Array.from({ length: sup ? 9 : 3 }, (_, i) => line(ang + (i - (sup ? 4 : 1)) * F.spread, "c", F.spd, sup ? 520 : F.range, F.rad, sup ? 13 : F.dmg, 25));
  return [];
}
// 直線飛行的一小步。true 表示撞到東西或飛完了
export function flyShot(s, dt) {
  if (s.limit == null) {
    s.speed = Math.hypot(s.vx, s.vy);
    s.limit = ray(s.x, s.y, Math.atan2(s.vy, s.vx), s.range, s.thru);
  }
  if (s.d >= s.limit) return true;
  const run = Math.min(s.limit - s.d, s.speed * dt);
  s.x += s.vx * run / s.speed; s.y += s.vy * run / s.speed; s.d += run;
  return false;
}
// tag 是手機那一下的編號，用來把先畫的子彈和伺服器的對起來
// 射擊的人看到的對手，是稍早的位置。伺服器記住每個人剛才在哪，照射擊者當時看到的畫面判定；最多往回算 0.2 秒，免得躲過的人還被打中
export const REWIND = .2;
export function trace(w) {
  for (const id in w.b) {
    const b = w.b[id], h = b.hs ??= [], row = h.length === 9 ? h.shift() : [];
    row[0] = w.t; row[1] = b.x; row[2] = b.y;
    h.push(row);
  }
}
export function past(w, b, lag) { const h = b.hs; if (!(lag > 0) || !h?.length) return b; const q = back(w, h, lag); if (!q) return b; /* 最多差半個身體多一點：衝出去閃掉了就是閃掉了 */ const x = q.x - b.x, y = q.y - b.y, d = Math.hypot(x, y); return d > SLACK ? { x: b.x + x / d * SLACK, y: b.y + y / d * SLACK } : q; }
export const NEARBY = 10; const SLACK = 42, back = (w, h, lag) => { const t = w.t - lag; let i = h.length - 1; while (i > 0 && h[i][0] > t) i--; const a = h[i], c = h[i + 1]; if (!c || a[0] > t) return c ? { x: a[1], y: a[2] } : null; const k = (t - a[0]) / (c[0] - a[0] || 1); return { x: a[1] + (c[1] - a[1]) * k, y: a[2] + (c[2] - a[2]) * k }; };
export const lagOf = ms => Number.isFinite(ms) ? clamp(ms / 1000, 0, REWIND) : 0;
export function fire(w, id, ang, dist, tag, sup, lag = 0) {
  use(w.map);
  const b = w.b[id]; if (b && tag) b.lt = tag | 0; if (!b || b.down > 0 || !sup && b.cd > .14 || w.left <= 0 || (sup ? b.sc < 1 : b.am < 1)) return false;
  const F = FIGHTERS[b.f];
  if (!Number.isFinite(ang)) { const t = autoAim(b, Object.values(w.b).filter(o => o.tm !== b.tm && o.down <= 0), sup, null, true); if (sup && !t) return false; ang = t ? t[0] : b.a; dist = t ? t[1] : F.range; }
  if (sup) b.sc = 0; else b.am -= 1; b.cd = CD; b.a = ang; b.safe = b.quiet = 0; if (sup) {
    w.ev.push(["sup", id],["warn",id,ang,dist,true]);
    b.ult={hit:false};
    b.cast={ang,dist,tag,x:b.x,y:b.y,at:w.t+.2};
    return true;
  }
  return launch(w,b,ang,dist,tag,false,lag);
}
function launch(w,b,ang,dist,tag,sup,lag,origin=b) {
  const F=FIGHTERS[b.f], id=b.id;
  if (F.arc) { if (sup) { b.spin = 1; b.sw = 0; } else { Object.assign(b,lunge(b,Object.values(w.b),ang)); (w.sw ??= []).push([id, ang, Math.max(WINDUP,b.dash), lag]); w.sw.sort((a,b)=>a[2]-b[2]); b.par = .34; w.ev.push(["swing", id, ang]); } return true; }
  volley(b.f, origin.x, origin.y, ang, dist, sup).forEach((s, i) => { if (sup) { s.ult=b.ult; } s.i = w.seq++; s.o = id; w.shots.push(s); w.ev.push(s.k === "l" ? ["s", s.i, id, "l", r0(s.x0), r0(s.y0), r0(s.x), r0(s.y), r2(s.T), tag | 0, i] : ["s", s.i, id, s.k, r0(s.x), r0(s.y), Math.round(Math.atan2(s.vy, s.vx) * 1000) / 1000, 0, 0, tag | 0, i, s.range]); });
  return true;
}
// 技能：每個人一招，有冷卻，不用集氣。a 是要往哪裡動或往哪裡潑
export function skillAim(b, foes, mx = 0, my = 0) {
  const go = Math.hypot(mx, my) > .15 ? Math.atan2(my, mx) : null; let o = null, d = 1e9; for (const f of foes) { const q = Math.hypot(f.x - b.x, f.y - b.y); if (q < d) { d = q; o = f; } }
  const at = o && d < 620 ? Math.atan2(o.y - b.y, o.x - b.x) : null; if (b.f === "shrimp") return [at === null ? go ?? b.a : at + Math.PI, 0]; if (b.f === "bottle") return [at ?? go ?? b.a, Math.min(300, at === null ? 220 : d)]; return [go ?? b.a, 0];
}
export const SKDASH = { shrimp: .24, chop: .2 };
export function skill(w, id, a, d) {
  use(w.map); const b = w.b[id]; if (!b || b.down > 0 || b.kc > 0 || w.left <= 0) return false; if (!Number.isFinite(a)) a = b.a; const F = FIGHTERS[b.f]; b.kc = F.kc; b.safe = b.quiet = 0;
  if (SKDASH[b.f]) { b.dash = SKDASH[b.f]; b.da = a; } if (b.f === "chop" || b.f === "bottle") b.am = Math.min(AMMO, b.am + 1); if (b.f === "wok") b.gd = 1.2; w.ev.push(["sk", id, r2(a)]); return true;
}
// 鍋鏟可以把飛過來的東西打掉（大浪除外）
function parry(w, b, ang, arc, range) {
  for (const q of w.shots) { if (q.k === "l" || q.thru || w.b[q.o]?.tm === b.tm) continue; const dx = q.x - b.x, dy = q.y - b.y, da = Math.atan2(dy, dx) - ang; if (Math.hypot(dx, dy) < range && Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) < arc && ray(b.x, b.y, Math.atan2(dy, dx), range) >= Math.hypot(dx, dy)) q.d = 1e9; }
}
export function swing(w, id, ang, arc, range, dmg, push, lag = 0, cast = false) {
  const b = w.b[id]; if (!cast && b.down > 0 && b.fellAt!==w.t) return;
  if (!cast) parry(w, b, ang, arc, range);
  let n = 0; // 一鏟掃到第二個人，力道就弱了
  for (const o of Object.values(w.b)) {
    if (o.tm === b.tm || o.down > 0 || o.safe > 0) continue;
    const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (d > range+1e-7 || (d && Math.abs(Math.atan2(Math.sin(a - ang), Math.cos(a - ang))) > arc)) continue;
    if (ray(b.x, b.y, a, d) >= d) hit(w, o, n++ ? dmg * .35 : dmg, id, a, push, 0, arc===7 && b.ult);
  }
}
// 七個人以上會擠在一起，掃一大片的鍋鏟太佔便宜、直線打的蝦兵太吃虧，所以調一下挨打的份量
// 單挑少了混戰的掩護，近身角色要撐得到貼身。
const DUEL = { wok: .80, chop: .84, bottle: .385, shrimp: .655 };
// 小隊戰少了混戰掩護，近戰要能撐到貼身。
const PAIR = { wok: .52, bottle: .9 };
const MANY = { wok: .89, shrimp: 1.09 };
function hit(w, o, dmg, by, ang, push = 0, si = 0, ult) {
  if (o.safe > 0 || o.down > 0 || !inSight(w.b[by],o)) return; const raw = dmg; if (o.gd > 0) { dmg *= .3; push *= .3; } dmg *= ((w.duel && DUEL[o.f]) || (w.pairs && PAIR[o.f]) || FIGHTERS[o.f].tough || 1) * (w.many ? MANY[o.f] || 1 : 1); o.hp -= dmg; o.hurt = 0; o.rival = by; o.until = w.t + 6; const k = w.b[by]; if (k && k !== o) k.dmg += Math.min(dmg, dmg + o.hp); const event=["hit",o.id,Math.round(dmg),r2(ang),by,si];
  if (ult && !ult.hit) { ult.hit=true; event.push(1); }
  w.ev.push(event);
  o.kx = Math.cos(ang) * push; o.ky = Math.sin(ang) * push; if (k && k !== o) k.sc = Math.min(1, k.sc + raw / 150);
  if (o.hp <= 0) {
    o.hp = 0; o.fellAt=w.t; o.plan = null; o.down = DOWN; o.st = 0; o.kx = o.ky = o.vx = o.vy = o.dash = o.spin = o.gd = 0; o.out++; if (k) { k.ko++; k.st++; k.bst = Math.max(k.bst, k.st); }
    if (w.cover?.has(by)) {
      w.ev.push(["ko", o.id, by, k?.st || 0, 0]);
      return;
    }
    // 同一拍剛搶來的蓋不再被搶走。
    const lose = Math.ceil((o.gainAt===w.t ? o.cap-o.gain : o.cap) / 2); o.cap -= lose;
    if (k) {
      k.gain=(k.gainAt===w.t ? k.gain : 0)+lose;
      k.gainAt=w.t; k.cap+=lose;
    }
    w.ev.push(["ko", o.id, by, k?.st || 0, lose]);
    if (ult) (w.finishers ??= {})[o.id]=FIGHTERS[k.f].s;
  }
}
export function step(w, dt) {
  if (w.left <= 0) return;
  // 掉格時也在同一段衝刺距離揮鏟。
  if (w.sw?.length && w.sw[0][2] < dt - 1e-8) {
    const first = w.sw[0][2];
    step(w, first); step(w, dt - first); return;
  }
  use(w.map); w.t += dt; w.left = w.left<=dt+1e-8 ? 0 : w.left-dt;
  const B = Object.values(w.b);
  function revive(b, here=false) {
    // 復活在離敵人最遠的點
    let s = SPAWN[b.sp], m = -1; for (const c of w.many ? OUTER : SPAWN) { const d = Math.min(9999, ...B.filter(o => o !== b && o.down <= 0).map(o => Math.hypot(o.x - c[0], o.y - c[1]))); if (d > m) { m = d; s = c; } }
    if (here) s=[b.x,b.y];
    Object.assign(b, { x: s[0], y: s[1], hp: HP, am: AMMO, down: 0, safe: 2, quiet: 9, hurt: 9, hs: [], a: Math.atan2(H / 2 - s[1], W / 2 - s[0]), vx: 0, vy: 0, kx: 0, ky: 0, cd: 0 }); w.ev.push(["up", b.id]);
  }
  for (const b of B) {
    if (b.cast && w.t+1e-8>=b.cast.at) {
      const c=b.cast; b.cast=null;
      if (b.down && FIGHTERS[b.f].arc) {
        // 已出手才倒下，原地保留第一掃。
        swing(w,b.id,0,7,170,16,210,0,true);
      } else launch(w,b,c.ang,c.dist,c.tag,true,0,c);
    }
    b.kc = Math.max(0, b.kc - dt); b.gd = Math.max(0, b.gd - dt);
    if (b.down > 0) {
      b.down -= dt;
      if (b.down < 1e-8) { revive(b); walk(b,dt); }
      continue;
    }
    walk(b, dt); b.nt += dt;
    if (Math.hypot(b.mx, b.my) > .15) b.a = Math.atan2(b.my, b.mx);
    if (b.par > 0) { b.par -= dt; const F = FIGHTERS[b.f]; parry(w, b, b.da, F.arc * 1.15, F.range); }
    if (b.spin > 0 || b.sw > 0) { b.sw = (b.sw || 0) - dt; if (b.spin > 0 && b.sw <= 0) { b.sw = .24; swing(w, b.id, 0, 7, 170, 16, 210); } }
    b.safe -= dt; b.quiet += dt; b.hurt += dt; b.sc = Math.min(1, b.sc + dt / 50); if (b.hurt >= REGEN_WAIT && b.quiet >= REGEN_WAIT) b.hp = Math.min(HP, b.hp + 16 * dt);
    // 移動時換彈快，守在原地容易被繞過。
    b.still=Math.abs(b.vx)+Math.abs(b.vy)<12 ? (b.still||0)+dt : 0;
    if (b.am < AMMO) { b.rl += dt*(b.still>1.5 ? .32 : 1); if (b.rl >= RELOAD) { b.rl = 0; b.am++; } }
  }
  // 所有人移動完才判定拾取，同距離抽籤。
  const picker=(c,r)=>{
    let best=r*r, winner, ties=0;
    for (const b of B) {
      if (b.down>0) continue;
      const d=(c.x-b.x)**2+(c.y-b.y)**2;
      if (d>best) continue;
      if (d<best) ties=0;
      if (++ties===1 || (w.tie || Math.random)()<1/ties) { best=d; winner=b; }
    }
    return winner;
  };
  w.caps=w.caps.filter(c=>{
    const b=picker(c,MAGNET); if (!b) return true;
    b.cap++; w.capV++; w.ev.push(["cap",b.id,r0(c.x),r0(c.y)]); return false;
  });
  w.items=w.items.filter(c=>{
    const b=picker(c,R+ITEM_RADIUS); if (!b) return true;
    b.hp=Math.min(HP,b.hp+55); b.it++; w.itV++; w.itT=Math.max(w.itT,6);
    w.ev.push(["item",b.id,c.k,r0(c.x),r0(c.y)]); return false;
  });
  if (w.sw) w.sw = w.sw.filter(s => { s[2] -= dt; if (s[2] > 1e-8) return true; const F = FIGHTERS[w.b[s[0]].f]; swing(w, s[0], s[1], F.arc, F.range, F.dmg, 230, s[3]); return false; });
  w.shots = w.shots.filter(s => {
    const own = w.b[s.o]; if (!own) return false;
    if (s.k === "l") {
      s.t += dt; if (s.t < s.T) return true; w.ev.push(["boom", r0(s.x), r0(s.y), s.i]);
      for (const o of B) if (o.tm !== own.tm && (o.x - s.x) ** 2 + (o.y - s.y) ** 2 < (s.rad + R * .6) ** 2)
        hit(w, o, s.dmg, s.o, Math.atan2(o.y - s.y, o.x - s.x), s.push, s.i, s.ult);
      return false;
    }
    for (let i = 0, n = Math.max(2, Math.ceil(dt / .0175)); i < n; i++) {
      if (flyShot(s, dt / n)) { w.ev.push(["x", s.i, r0(s.x), r0(s.y)]); return false; }
      for (const o of B) {
        if (o.tm === own.tm || o.down > 0 || o.safe > 0 || s.got?.includes(o.id)) continue;
        const dx = o.x - s.x, dy = o.y - s.y;
        if (dx * dx + dy * dy >= (R + s.rad) ** 2) continue;
        if (!s.thru && ray(s.x, s.y, Math.atan2(dy, dx), R + s.rad) < Math.hypot(dx, dy)) continue;
        hit(w, o, s.dmg, s.o, Math.atan2(s.vy, s.vx), s.push, s.i, s.ult);
        if (s.thru) { (s.got ??= []).push(o.id); continue; }
        w.ev.push(["x", s.i, r0(s.x), r0(s.y), s.rad]); return false;
      }
    }
    return true;
  });
  for (const b of B) if (b.ult && (!w.left || (!b.cast && b.spin<=0 && !w.shots.some(s=>s.ult===b.ult)))) {
    if (!b.ult.hit) w.ev.push(["miss",b.id]);
    b.ult=null;
  }
  if (w.left>0 && w.left<=3+1e-8) for (const b of B) {
    if (b.down>0 && !b.returned) { b.returned=true; revive(b,true); }
  }
  // 道具：場上最多兩個，出在大家都走得到的空地
  w.itT -= dt; if (w.itT <= 0) { w.itT = 9; if (w.items.length < 2 && w.left > 6) for (let i = 0; i < 12; i++) { const x = 330 + Math.random() * 840, y = 330 + Math.random() * 840; if (inWall(x, y, 44) || w.items.some(c => Math.hypot(c.x - x, c.y - y) < 350)) continue; w.items.push({ i: w.seq++, k: 0, x, y }); w.itV++; break; } }
  w.capT -= dt; if (w.capT <= 0) { const rush = w.left < RUSH; w.capT = rush ? .6 : 1.3; if (w.caps.length < CAP_MAX + (rush ? 6 : 0)) { scatter(w); } }
}
// 傳給手機的快照。子彈只在射出和結束時各說一次，瓶蓋有變才傳，其他時間手機自己算
const r0 = Math.round, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
export function snap(w) {
  const ev = w.ev; w.ev = []; const m = { l: r2(w.left), b: Object.values(w.b).map(b => [b.id, r1(b.x), r1(b.y), r2(b.a), r0(b.hp), b.am, b.down > 0 ? r2(b.down) : 0, b.safe > 0 ? 1 : 0, b.cap, b.f, b.tm, b.n, Math.round(b.nt * 1000) / 1000, b.sc >= 1 ? 1 : Math.min(.99,r2(b.sc)), b.spin > 0 ? 1 : 0, b.lt || 0, 0, 0, 0, Math.ceil(b.kc * 20) / 20, 0, b.gd > 0 ? 1 : 0, "b", b.ko]), p: [], e: ev };
  if (w.finishers) { m.finishers=w.finishers; w.finishers=null; }
  for (const id in w.b) if (!w.b[id].am) {
    const b=w.b[id], left=RELOAD-b.rl;
    const fast=Math.abs(b.vx)+Math.abs(b.vy)<12 ? clamp(1.5-b.still,0,left) : left;
    (m.reload ??= {})[id]=Math.floor(20*b.rl/RELOAD);
    (m.wait ??= {})[id]=Math.ceil(10*(fast+(left-fast)/.32));
  }
  w.sn = (w.sn || 0) + 1; if (w.capV !== w.capS || w.sn % 30 === 0) { w.capS = w.capV; m.c = w.caps.map(c => [c.i, r0(c.x), r0(c.y)]); } if (w.itV !== w.itS || w.sn % 30 === 0) { w.itS = w.itV; m.i = w.items.map(c => [c.i, c.k, r0(c.x), r0(c.y)]); } return m;
}
// 電腦玩家：撿瓶蓋、保持自己武器的距離、有角度就打
export function botThink(w, id, dt, skill = .6) {
  const b = w.b[id];
  if (!b || b.down > 0) return;
  use(w.map);
  const F = FIGHTERS[b.f], plan = b.plan;
  if (plan && w.t >= plan.at) {
    b.plan = null;
    fire(w, id, plan.a, plan.d, 0, plan.sup);
  }
  b.th = (b.th || 0) - dt;
  if (b.th > 0) return;
  b.th = .16 + Math.random() * .14;
  const rival = w.t < b.until ? b.rival : null;
  let foe = null, fd = Infinity, best = Infinity, guard, danger=Infinity;
  for (const o of Object.values(w.b)) {
    if (o.tm === b.tm || o.down > 0 || o.safe > 0 || !inSight(b,o)) continue;
    const d = Math.hypot(o.x - b.x, o.y - b.y);
    if (!o.vx && !o.vy && o.quiet<1.5 && b.cap>0 && d<danger && d<FIGHTERS[o.f].range+120) {
      guard=o; danger=d;
    }
    if (o.claimTo > w.t && o.claim !== id) continue;
    const score = d - (o.id === rival ? 85 : 0);
    if (score < best) { fd = d; foe = o; best = score; }
  }
  b.rest = b.hp < (b.rest ? 64 : 35) && w.left > 6;
  let cap = null, cd = 1e9; for (const c of w.caps) { const d = Math.hypot(c.x - b.x, c.y - b.y); if (d < cd) { cd = d; cap = c; } }
  const want = F.range * (F.arc ? .7 : .72); let tx = W / 2, ty = H / 2;
  // 對手守在原地連射，有分在身就拉開，繞去別處撿。
  if (guard) {
    const angle=Math.atan2(b.y-guard.y,b.x-guard.x)+(b.sp%2?1:-1)*(w.duel ? .95 : .68);
    tx=b.x+Math.cos(angle)*200; ty=b.y+Math.sin(angle)*200;
  }
  else if (b.rest && foe && fd < 520) { tx = b.x * 2 - foe.x; ty = b.y * 2 - foe.y; }
  else if (b.hp < 80 && w.items.length && Math.min(...w.items.map(c => Math.hypot(c.x - b.x, c.y - b.y))) < 330) { const c = w.items.reduce((a, c) => Math.hypot(c.x - b.x, c.y - b.y) < Math.hypot(a.x - b.x, a.y - b.y) ? c : a); tx = c.x; ty = c.y; }
  else if (cap && (cd < (w.left <= RUSH ? 540 : w.duel && F.arc && foe?.f === "bottle" ? 385 : F.arc ? 270 : 330) || !foe || fd > 700)) { tx = cap.x; ty = cap.y; }
  else if (foe) { const k = fd > want ? 1 : -1, s = Math.sin(w.t * 1.3 + b.sp) * (w.pairs && F.arc ? .5 : 1.1), a = Math.atan2(foe.y - b.y, foe.x - b.x) + s; tx = b.x + Math.cos(a) * 200 * k; ty = b.y + Math.sin(a) * 200 * k; }
  if (b.f === "wok" && b.spin > 0 && foe) { tx = foe.x; ty = foe.y; }
  const lob = w.shots.find(s => s.k === "l" && w.b[s.o]?.tm !== b.tm && Math.hypot(s.x - b.x, s.y - b.y) < 130); if (lob && Math.random() < (w.duel && F.arc ? .89 : .7)) { tx = b.x * 2 - lob.x + 1; ty = b.y * 2 - lob.y; }
  let a = Math.atan2(ty - b.y, tx - b.x);
  for (const o of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9]) { const x = b.x + Math.cos(a + o) * 95, y = b.y + Math.sin(a + o) * 95; if (!inWall(x, y, R * .8) && x > R && y > R && x < W - R && y < H - R) { a += o; break; } }
  setInput(w, id, Math.cos(a), Math.sin(a));
  if (!foe || b.rest || b.plan || b.cd > .07 || Math.random() >= skill) return;
  const sup = b.sc >= 1 && fd < (F.arc ? 160 : F.range * .8);
  if (!sup && (b.am < 1 || fd > (F.arc ? F.range + SPEED*3*F.dash : F.range))) return;
  const target = autoAim(b, [foe], sup, null, true);
  if (!target) return;
  // 出手前先定方向，對手移動就能閃開。同一時間只讓一台電腦鎖定他。
  const aim = target[0] + (Math.random() - .5) * .23;
  b.quiet = 0;
  b.plan = { at: w.t + .24, a: aim, d: target[1], sup };
  foe.claim = id;
  foe.claimTo = w.t + .56;
  w.ev.push(["warn", id, aim, target[1], sup]);
}

// 分隊人數不等才比每人平均。只在顯示時四捨五入。
export function teamPoints(sc, blue, red) {
  if (sc.length !== 2 || !blue || !red || blue === red) return sc;
  return [sc[0] / blue, sc[1] / red];
}

