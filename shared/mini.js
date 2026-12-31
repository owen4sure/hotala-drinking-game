// 每局只有題目共用亂數。手抖、記錯菜和畫面特效都不能消耗這串數字。
const random = s => () => ((s = Math.imul(1664525, s) + 1013904223 | 0) >>> 0) / 4294967296;
// 盤緣與豆莢都是兩端圓的線段。掉幀時求兩格間最短距離。
export const plateWidth=38, rimRadius=4, podWidth=30, podRadius=12;
// 辣椒由蒂頭到尖端，中心與半徑也供繪圖使用。
export const pepper=[[-27,-9,3],[-24,-6,3],[-21,-3,4],[-15,-1,11],[-10,0,12],[-4,1,11],[2,3,9],[7,4,8],[12,5,7],[17,5,6],[21,4,5],[24,3,4],[27,2,3]];
function touches(a,h,x,y,half,r) {
  if(y < -r || h>r) return false;
  const dx=x-a,dy=y-h;
  const near=t=>Math.max(0,Math.abs(a+t*dx)-half)**2+(h+t*dy)**2<=r*r;
  const at=t=>Math.min(1,Math.max(0,t));
  if(near(dy?at(-h/dy):0)) return true;
  const d=dx*dx+dy*dy;
  if(!d) return false;
  return near(at(((half-a)*dx-h*dy)/d)) || near(at(((-half-a)*dx-h*dy)/d));
}
export function onPlate(x,y,b) {
  const a=b.plateX ?? x, h=b.plateY ?? y;
  b.plateX=x; b.plateY=y;
  const radius=rimRadius+podRadius;
  if(y < -radius || h>radius) return false;
  if(b.kind==="chili") {
    for(const [u,v,r] of pepper) {
      if(!touches(a+u,h+v,x+u,y+v,plateWidth-rimRadius,r+rimRadius)) continue;
      b.contact=[u,v,r];
      return true;
    }
    return false;
  }
  return touches(a,h,x,y,plateWidth+podWidth-radius,radius);
}

export const TRAY_LIMIT = 20, ORDER_LIMIT = 21;

// 距離以托盤可滑半徑為單位，每步 10 毫秒。撞擊時間也是整數步。
export const CUPS = [0, 300, 640, 1020, 1450], CR = .235; // 第幾步加一杯、杯子半徑
function bump(w) {
  const a = w.rotation + (w.next ? w.r() : (w.sector + w.r()) / 3) * Math.PI * 2;
  w.next += 370 + Math.floor(w.r() * 31);
  w.dx = Math.cos(a); w.dy = Math.sin(a);
  w.push = w.next < 1200 ? 2.5 : w.next < 1500 ? 3.4 : 4.5;
}
export function newTray(seed,seat=0) {
  const w = { rotation:seat*Math.PI/2, r: random(seed), sector: seed % 3, tick: 0, next: 0, ax: 0, ay: 0, done: false, c: [], lost: 0 };
  // 每杯裝的量不一樣，滑起來快慢差一點。先抽好，之後不會動到撞擊的亂數
  w.wt = CUPS.map(() => .88 + w.r() * .24); bump(w); return w;
}
// 新的一杯放在離大家最遠、又靠近中間的空位
function serve(w) {
  let b = [0, 0], m = -9; const on = w.c.filter(c => c.on);
  for (let i = 0; i < 25; i++) { const a = w.rotation + i * 2.4, r = i ? .12 + i * .024 : 0, x = Math.cos(a) * r, y = Math.sin(a) * r, d = Math.min(CR * 2.3, ...on.map(c => Math.hypot(c.x - x, c.y - y))) - r * .3; if (d > m) { m = d; b = [x, y]; } }
  w.c.push({ i: w.c.length, x: b[0], y: b[1], vx: 0, vy: 0, on: true, at: w.tick, wt: w.wt[w.c.length] });
}
export function trayTick(w, x, y) {
  if (w.done) return;
  if (w.tick === CUPS[w.c.length]) serve(w);
  const t = ++w.tick / 100, k = 1 / Math.max(1, Math.sqrt(x*x+y*y));
  w.ax = x*k; w.ay = y*k;
  const on = w.c.filter(c => c.on);
  const angle = w.rotation + w.sector*2.094 + t*.46 + Math.max(0,t-14)*.32;
  const bias = .27 + Math.max(0,t-10)*.065;
  if (w.tick === w.next) {
    w.impact = {at:w.tick, x:w.dx, y:w.dy};
    for (const c of on) { c.vx += w.dx * w.push * c.wt; c.vy += w.dy * w.push * c.wt; }
    bump(w);
  }
  const force=.14+Math.max(0,t-14)*.053;
  const fx = (w.ax + Math.cos(angle)*bias)*force, fy = (w.ay + Math.sin(angle)*bias)*force;
  for (const c of on) {
    const drag = c.vx*w.ax + c.vy*w.ay < -.08 ? .895 : .93;
    c.vx = c.vx * drag + fx*c.wt; c.vy = c.vy * drag + fy*c.wt;
    c.x += c.vx*.01; c.y += c.vy*.01;
  }
  // 杯子互相碰，碰到就分開、交換一部分速度
  w.hit = 0;
  for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
    const a = on[i], b = on[j], dx = b.x - a.x, dy = b.y - a.y;
    if (dx*dx+dy*dy > 4*CR*CR) continue;
    const d = Math.hypot(dx, dy) || .001, o = CR * 2 - d;
    if (o <= 0) continue;
    const nx = dx / d, ny = dy / d, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; a.x -= nx * o / 2; a.y -= ny * o / 2; b.x += nx * o / 2; b.y += ny * o / 2;
    if (v < 0) { const q = v * .72; a.vx += nx * q; a.vy += ny * q; b.vx -= nx * q; b.vy -= ny * q; if (-v > w.hit) w.hit = -v; }
  }
  let n = 0;
  for (const c of on) {
    if (c.x * c.x + c.y * c.y >= 1) { c.on = false; c.end = w.tick; w.lost++; }
    else n++;
  }
  w.n = n; w.done = !n || w.tick >= TRAY_LIMIT * 100;
}
export const trayScore = w => (w.n || 0)*10000 + w.tick;

export const trayHeld = w => w.c.reduce((t,c)=>t+(c.end || w.tick)-c.at,0);

// 沿用六個數字的進度包。每杯用兩個位元組，零代表已掉落。
const pair = (x,y) => (128+Math.round(x*125))*256 + 128+Math.round(y*125);
export function trayFrame(w) {
  const p = w.c.map(c=>c.on ? pair(c.x,c.y) : 0);
  // 第二格的高位放各杯合計，舊版只讀低十六位。
  return [trayScore(w),trayHeld(w)*65536+pair(w.ax,w.ay),+w.done,(p[0]||0)*65536+(p[1]||0),
    (p[2]||0)*65536+(p[3]||0),p[4]||0];
}
export function readTray(w,d) {
  if (d?.length!==6 || !d.every(Number.isSafeInteger) || d[0]<0 || d[0]%10000>TRAY_LIMIT*100) return false;
  const X = v=>((v>>>8&255)-128)/125, Y = v=>((v&255)-128)/125;
  w.tick=d[0]%10000;
  while (w.next<=w.tick) {
    w.impact={at:w.next,x:w.dx,y:w.dy};
    bump(w);
  }
  w.ax=X(d[1]); w.ay=Y(d[1]); w.done=!!d[2];
  w.c=[]; w.n=0;
  for (const [i,v] of [d[3]>>>16,d[3]&65535,d[4]>>>16,d[4]&65535,d[5]].entries()) {
    if (v) { w.c.push({i,on:true,x:X(v),y:Y(v)}); w.n++; }
  }
  return w.n===Math.floor(d[0]/10000);
}

// 看見杯子的位置、速度後才反應，先顧最靠邊的那杯。每 60 毫秒修正一次手勢。
export function balance(seed, hand, delay = 180, noise = .18, gain = 1, times) {
  const w = newTray(seed), r = random(hand), lag = Math.round(delay / 10);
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
    if (times && (w.tick%25===0 || w.done)) times.push([w.tick*10,...trayFrame(w)]);
  }
  return { n: trayScore(w), t: w.tick / 100, lost: w.lost, held:trayHeld(w) };
}
export function trayBot(T, g) {
  const times = [], r = random(T.rnd(1e9)), b = balance(g.seed, T.rnd(1e9), 161 + r() * 74, .16 + r() * .08, .86 + r() * .28, times);
  return ["score", b.n, b.t * 1000, times, b.held];
}

export const DISH = ["三杯雞", "炒海瓜子", "空心菜", "鳳梨蝦球", "肉燥飯", "啤酒"];
export function newOrder(seed,menu) {
  const w = { r: random(seed), menu, round: 0, score: 0, time: 0, results: [] };
  nextRound(w); return w;
}
function phase(w, ph, seconds) {
  w.ph = ph; w.left = w.duration = seconds;
}
function nextRound(w) {
  w.at = w.call = 0;
  w.list = [];
  const n = ++w.round + 3;
  for (let j=0;j<n;j++) {
    let id = Math.floor(w.r()*(j ? 5 : 6));
    if (j && id>=w.list[j-1]) id++;
    w.list.push(id);
  }
  // 同一段記憶節奏，每人換一組菜名。
  if(w.menu!=null) {
    // 前兩道不能正好相對，否則鏡像後會出現相同考題。
    const a=w.list[0], b=w.list[1], c=(b+1)%6;
    if(Math.abs(a-b)===3) w.list=w.list.map(id=>id===b?c:id===c?b:id);
    w.list=w.list.map(id=>(6+w.menu+(w.menu<6?id:-id))%6);
  }
  w.beat = 2.6/n;
  phase(w,"call",w.beat);
}
export function pickDish(w,id) {
  if(w.ph!=="answer") return;
  const ok=id===w.list[w.at];
  if(ok) { w.score++; w.at++; }
  if(!ok || w.at===w.list.length) {
    w.results[w.round-1]=ok ? 0 : w.at+1;
    phase(w,ok ? "clear":"wrong",w.left);
  }
  return ok;
}
export function orderStep(w,dt) {
  while(dt>0 && w.ph!=="end") {
    const d=Math.min(w.left,dt);
    w.time+=d; dt-=d; w.left-=d;
    if(w.left>1e-9) break;
    if(w.ph==="call") {
      if(++w.call<w.list.length) phase(w,"call",w.beat);
      else phase(w,"answer",3);
    } else if(w.ph==="reveal") {
      if(w.round===3) phase(w,"end",0);
      else nextRound(w);
    } else {
      if(w.ph==="answer") w.results[w.round-1]=-w.at-1;
      phase(w,"reveal",1.4);
    }
  }
}
export function orderBot(T,g,id) {
  const r=random(T.rnd(1e9)), rnd=n=>Math.floor(r()*n);
  const w=newOrder(g.seed,g.menus?.[g.ids.indexOf(id)]), steps=[], risk=.145+rnd(94)/1000;
  while(w.ph!=="end") {
    if(w.ph==="answer") {
      orderStep(w,.29+rnd(200)/1000);
      if(w.ph==="answer") {
        const miss=risk*(w.at<2 ? .55 : 1)+.022*(w.round-1);
        pickDish(w,(w.list[w.at]+(rnd(1000)<1000*miss?1:0))%6);
      }
    } else orderStep(w,w.left);
    steps.push([Math.round(w.time*1000),w.score,w.results[w.round-1]??99,0,w.round]);
  }
  return ["score",w.score,ORDER_LIMIT*1000,steps];
}

// 輪流玩只改配置，保留原來的節奏與數量。
export const seatSeed=(g,id,local)=>g.seed+(local?g.ids.indexOf(id)*7915:0);
export function bugs(seed,base=seed) {
  const r=random(seed), L=[], common=base===seed?null:bugs(base);
  for(let at=.2;at<14.45;at+=at<10?.5:.215) {
    const cat=r()<.17, kind=common?common[L.length].kind:cat?"cat":"bug";
    // 保留斜走，也有沿桌邊爬的，避免守在正中就能連拍。
    const side=r()*4|0, u=.12+r()*.76, end=.15+r()*.7;
    const v=Math.abs(end-u)>.52?end:u*.76+end*.24;
    L.push({at,kind,side,u,v,sp:(kind==="cat"?.3:.42)*(1+at/15*.55),w:3+r()*5,am:.02+r()*.05,ph:r()*6});
  }
  return L;
}
export function roachBot(T,g) {
  const steps=[], accuracy=45+T.rnd(42);
  let n=0;
  for(const b of bugs(g.seed)) {
    if(b.kind==="cat" ? T.rnd(100)<6 : T.rnd(100)<accuracy) {
      n=Math.max(0,n+(b.kind==="cat"?-2:1));
      steps.push([Math.round(b.at*1000)+460,n,0,0]);
    }
  }
  return ["score",n,15000,steps];
}
// 同桌每人辣椒數與節奏相同，共機只換落點。
export const CATCH_SECONDS=14;
export function food(seed) {
  const r=random(seed), spice=random(seed%7915), L=[];
  const bag=Array.from({length:39},(_,i)=>i<8?"chili":"bean");
  for(let i=bag.length-1;i>0;i--) {
    const j=Math.floor(spice()*(i+1));
    [bag[i],bag[j]]=[bag[j],bag[i]];
  }
  bag.push("bean");
  for(let i=0;i<bag.length;i++) {
    const at=.1+i*.318;
    const x=.11+r()*.78;
    L.push({at,x:Math.abs(x-.5)<.115?x+(x<.5?-.12:.12):x,kind:bag[i],v:.5+at*.018});
  }
  return L;
}

export function catchBot(T,g) {
  const steps=[], lag=.15+T.rnd(180)/1000;
  let n=0, px=.5, now=0;
  for(const b of food(g.seed)) {
    const t=b.at+(.81*520+51-rimRadius-podRadius)/(520*b.v);
    const target=b.kind==="bean"?b.x: b.x>.5?.22:.78;
    const dt=Math.max(0,t-now-lag);
    px+=(target-px)*(1-Math.exp(-12*dt))+(T.rnd(201)-100)*.0011;
    px=Math.min(1-plateWidth/360,Math.max(plateWidth/360,px)); now=t;
    if(onPlate((b.x-px)*360,0,b)) n=Math.max(0,n+(b.kind==="bean"?1:-3));
    steps.push([Math.round(t*1000),n,0,0,Math.round(px*360)]);
  }
  return ["score",n,CATCH_SECONDS*1000,steps];
}

// 每籠放歪多少加起來，一整籠寬算一百。xs 是由下往上每籠的中心。
export const lean=xs=>Math.round(xs.reduce((sum,x,i)=>sum+Math.abs(x-(i?xs[i-1]:0)),0)*200/194);
export function tower(seed) {
  return {r:random(seed),at:0,levels:[{x:0,w:194}],dead:false};
}
export function basket(w,t) {
  const n=w.levels.length-1, b=w.levels[n];
  if(!w.speed) {
    w.speed=(230+Math.min(n,18)*7)*(.48+w.r()*1.04);
    w.side=w.r()<.5?-1:1;
  }
  const u=(t-w.at)*w.speed%880;
  return {x:w.side*(Math.abs(440-u)-220),w:b.w,v:w.side*w.speed*(u<440?-1:1)};
}
export function dropBasket(w,t) {
  if(w.dead || t<w.at) return;
  const b=w.levels[w.levels.length-1],cur=basket(w,t),dx=cur.x-b.x,ad=Math.abs(dx);
  if(ad>=cur.w) { w.dead=true; w.gap=ad-cur.w; }
  else {
    const perfect=ad<11;
    w.levels.push({x:perfect?b.x:Math.max(-90,Math.min(90,b.x+dx/2)),w:perfect?b.w:Math.max(64,b.w-ad*.72),p:perfect});
    w.at=t; w.speed=0;
  }
  return cur;
}
export function stackBot(T,g) {
  const r=random(T.rnd(1e9)), rnd=n=>Math.floor(r()*n);
  const w=tower(g.seed),steps=[], noise=.047+rnd(60)/1000, patience=rnd(11);
  let end=20;
  while(!w.dead) {
    const cur=basket(w,w.at), b=w.levels[w.levels.length-1];
    // 偶爾錯過第一趟，等回程再放。
    const pass=(b.x-cur.x)/cur.v;
    const aim=rnd(100)<patience ? 880/w.speed-pass : pass;
    const t=w.at+Math.max(.21,aim-.060+(rnd(101)+rnd(101)-100)*noise/50);
    if(t>=20) break;
    const p=dropBasket(w,t), top=w.levels[w.levels.length-1];
    if(w.dead) end=t;
    const moving=w.dead?p:basket(w,t);
    steps.push([Math.ceil(t*1000),w.levels.length-1,moving.x,+w.dead,top.x,top.w,moving.v]);
  }
  return ["score",w.levels.length-1,Math.ceil(end*1000),steps];
}
