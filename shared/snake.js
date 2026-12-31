// 酒蟲大戰。碰撞後原地縮短，長度就是分數。
export const SZ = 1700, SPD = 190, TURN = 36, GAP = 15, HR = 17, START = 8, LIMIT = 45;
const C0 = SZ / 2;
export const FACE = 23.5, FACE_OFFSET = 2;
export const inPit = s => s.alive;
export const radiusAt = t => Math.max(400, 800 - t * 9);
export function newPit(ids, team, rnd = Math.random) {
  const w = { t: 0, rnd, s: {}, food: [], seq: 1, teams: !!team, seats: ids.length, out: [], ev: [] };
  ids.forEach((id, i) => { const a = i / ids.length * Math.PI * 2, radius=ids.length===2?115:520, x = C0 + Math.cos(a) * radius, y = C0 + Math.sin(a) * radius, h = a + Math.PI * (ids.length===2 ? .94 : .68); /* 人多時大家順著鍋邊繞，不要一開場就在中間撞成一團 */ w.s[id] = { id, tm: team ? team(id) : i, x, y, a: h, want: h, len: START, n: 0, alive: true, d: 0, hx: x, hy: y, run: 0, t0: 0, rep: -9, b: Array.from({ length: START }, (_, k) => [x - Math.cos(h) * GAP * (k + 1), y - Math.sin(h) * GAP * (k + 1)]) }; });
  for (let i = 0; i < 46; i++) feed(w); return w;
}
function feed(w, x, y, v = 1) { if (x === undefined) { const a = w.rnd() * 6.283, r = Math.sqrt(w.rnd()) * (radiusAt(w.t) - 50); x = C0 + Math.cos(a) * r; y = C0 + Math.sin(a) * r; } if (w.food.length < 150 && (x-C0)**2+(y-C0)**2 <= (radiusAt(w.t)-WALL-1)**2) w.food.push([w.seq++, Math.round(x), Math.round(y), v]); }
export const turnTo = (a, want, max) => { let d = Math.atan2(Math.sin(want - a), Math.cos(want - a)); return a + Math.max(-max, Math.min(max, d)); };
export function steer(w, id, a) { const s = w.s[id]; if (w.t<LIMIT && s && !s.retired && Number.isFinite(a)) {
    if (Math.abs(Math.sin((s.want-a)/2))>.01) s.played=true;
    if (!s.alive) s.queued=a;
    s.want=a;
  } }
// 自己的蟲以自己手機上的位置為準：手機回報頭走到哪，伺服器照著鋪身體。
// 只擋不合理的：走得比時間還快、或離伺服器算的太遠，就不收，手機會被拉回來
export const HOLD = .5, HIT = 30, WALL = 14, MOUTH = 20, SHIELD = 1.05;
// 透明時也留在鍋內，避免恢復後立刻再撞。
export function contain(s, radius) {
  const d=Math.hypot(s.x-C0,s.y-C0), edge=radius-WALL-1;
  if (d<=edge) return;
  s.x=C0+(s.x-C0)*edge/d;
  s.y=C0+(s.y-C0)*edge/d;
}
export function report(w, id, a, X, Y, h) {
  const s = w.s[id];
  if (!s || s.retired || w.t>=LIMIT) return false;
  if (!s.alive && w.t<s.safe && [X,Y,h,a].every(Number.isFinite)) returnToPot(w,s);
  if (!s.alive || s.say) return false;
  steer(w,id,a);
  if (![X,Y,h].every(Number.isFinite)) return false;
  const d = Math.hypot(X - s.hx, Y - s.hy); if (d > 200 || Math.hypot(X - s.x, Y - s.y) > 200 || s.run + d > SPD * (w.t - s.t0) + 90) return false;
  s.run += d; let left = GAP - s.d; for (let k = left; k <= d; k += GAP) { lay(s, s.hx + (X - s.hx) * k / d, s.hy + (Y - s.hy) * k / d); }
  s.d = (s.d + d) % GAP; s.x = s.hx = X; s.y = s.hy = Y; s.a = s.shownAngle = h; s.rep = w.t; s.bad = s.bad || 0; return true;
}
const lay = (s, x, y) => { s.b.unshift([x, y]); if (s.b.length > s.len) s.b.length = Math.floor(s.len); };
// 手機畫面比裁判晚。剛離開的身體、剛撞完的對手，在那支手機上都還是實的，所以往回看 0.6 秒。
const LATE = .6, NEAR = 48;
function remember(w) {
  if (w.t<(w.pastAt || 0)) return;
  w.pastAt=w.t+.1;
  for (const id in w.s) {
    const s=w.s[id];
    (s.past ||= []).unshift([[s.x,s.y],...s.b]);
    if (s.past.length>7) s.past.pop();
  }
}
// 手機說「我撞到了」。離那個東西夠近才算數
export function crash(w, id, by, X, Y) {
  const s = w.s[id]; if (w.t>=LIMIT || !s?.alive || ![X, Y].every(Number.isFinite) || Math.hypot(X - s.x, Y - s.y) > 200) return false;
  if (w.t<s.safe) return false;
  if (by === "pot") { if (Math.hypot(X - C0, Y - C0) < radiusAt(w.t) - WALL - 1) return false; }
  else { const o = Object.prototype.hasOwnProperty.call(w.s, by) && w.s[by]; if (!o) return false;
    if (s.tm===o.tm || (!o.alive || w.t<o.safe) && w.t-o.t>=LATE) return false;
    const close = p => Math.hypot(p[0] - X, p[1] - Y) < NEAR;
    if (!(o !== s && Math.hypot(o.x - X, o.y - Y) < HR * 2) && !o.b.some(close) && !o.past?.some(b => b.some(close))) return false;
  }
  s.x = X; s.y = Y; s.say = by;
  // 頭碰頭：兩個一起縮短，不看誰的網路快
  const o = by !== "pot" && w.s[by]; if (o?.alive && !(w.t<o.safe) && o !== s && Math.hypot(o.x - X, o.y - Y) < HR * 2) o.say ||= id; return true;
}
function returnToPot(w,s) {
  w.out=w.out.filter(id=>id!==s.id);
  const {x,y,a}=s;
  Object.assign(s,{a,hx:x,hy:y,want:s.queued ?? s.want ?? a,queued:null,alive:true,d:0,run:0,t0:w.t,rep:-9,bad:0,th:0});
  while (s.b.length<s.len) s.b.push(s.b[s.b.length-1] || [x,y]);
}
// 只補單顆，雙方都可以搶。
function chase(w,L) {
  const sums=[0,0];
  for (const s of Object.values(w.s)) sums[s.tm]+=s.len;
  if (Math.abs(sums[0]-sums[1])<20) return;
  const side=+(sums[0]>sums[1]);
  const pack=L.filter(s=>s.tm===side && s.played && !s.waiting);
  if (!pack.length) return;
  const s=pack[w.rnd()*pack.length|0];
  for (let i=0;i<2;i++) {
    const a=s.a+(w.rnd()-.5)*2.6, d=90+w.rnd()*70;
    feed(w,s.x+Math.cos(a)*d,s.y+Math.sin(a)*d);
  }
}
// 先用整條蟲的範圍排除遠處的頭，再逐節核對。
function hitsBody(o,x,y) {
  if (x<o.left || x>o.right || y<o.top || y>o.bottom) return false;
  const body=o.b;
  for (let i=0;i<body.length;i++) {
    const dx=body[i][0]-x;
    if (Math.abs(dx)<HIT && dx*dx+(body[i][1]-y)**2<HIT**2) return true;
  }
  return false;
}
export function stepPit(w, dt) {
  if (w.t>=LIMIT) return true;
  dt=Math.min(dt,LIMIT-w.t);
  w.t += dt;
  const L=[], R=radiusAt(w.t);
  remember(w);
  for (const id in w.s) {
    const s=w.s[id];
    if (!s.alive && !s.retired && w.t-s.t>=.28-1e-8) returnToPot(w,s);
    if (s.alive) L.push(s);
  }
  for (const s of L) {
    // 手機還沒開始回報的真人先等一下；回報斷了半秒才由伺服器接手往前走
    if (s.say || s.waiting || s.man && !s.t0 && s.rep < 0 && w.t < .8) continue;
    s.a = turnTo(s.a, s.want, TURN * dt); s.x += Math.cos(s.a) * SPD * dt; s.y += Math.sin(s.a) * SPD * dt;
    if (w.t<s.safe) contain(s,R);
    if (w.t - s.rep > HOLD) { s.d += SPD * dt; s.run += SPD * dt; s.hx = s.x; s.hy = s.y; if (s.d >= GAP) { s.d -= GAP; lay(s, s.x, s.y); } }
  }
  // 用最近回報的臉，酒滴中心進入外緣就吃到。
  for (const s of L) {
    const shown=w.t-s.rep<=HOLD, a=shown ? s.shownAngle ?? s.a : s.a;
    s.faceX=(shown?s.hx:s.x)+Math.cos(a)*FACE_OFFSET;
    s.faceY=(shown?s.hy:s.y)+Math.sin(a)*FACE_OFFSET;
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for (const p of s.b) {
      left=Math.min(left,p[0]); right=Math.max(right,p[0]);
      top=Math.min(top,p[1]); bottom=Math.max(bottom,p[1]);
    }
    s.left=left-HIT; s.right=right+HIT; s.top=top-HIT; s.bottom=bottom+HIT;
  }
  w.food = w.food.filter(f => {
    if ((f[1]-C0)**2+(f[2]-C0)**2 > (R-WALL)**2) return false;
    let eater, best=FACE**2, ties=0;
    for (const s of L) {
      const dx=f[1]-s.faceX;
      if (Math.abs(dx)>FACE) continue;
      const d=dx*dx+(f[2]-s.faceY)**2;
      if (d>best) continue;
      if (d<best || !eater) { best=d; ties=1; eater=s; }
      else if ((w.tie || w.rnd)()<1/++ties) eater=s;
    }
    if (!eater) return true;
    eater.len+=f[3]; eater.n+=f[3]; w.ev.push(f[3]>1 ? ["eat",eater.id,f[0],f[3]] : ["eat",eater.id,f[0]]);
    return false;
  });
  const dead = [];
  for (const s of L) {
    if (w.t<s.safe) continue;
    const mine = w.t - s.rep <= HOLD;
    let k = Math.hypot(s.x - C0, s.y - C0) > R - WALL ? "pot" : null;
    if (!k) for (const o of L) {
      if (s.tm===o.tm || w.t<o.safe) continue;
      // 真人回報頭碰頭時一起判，避免電腦先單方面縮短。
      const head=(o.x-s.x)**2+(o.y-s.y)**2 < HIT**2;
      if (!mine && w.t-o.rep<=HOLD && head) continue;
      if (head || hitsBody(o,s.x,s.y)) { k=o.id; break; }
    }
    // 有在回報的手機，以它看到的為準；伺服器覺得早就撞穿了才自己判
    if (s.say) k = s.say; else if (k && mine) { s.bad = (s.bad || 0) + dt; if (s.bad < .6) k = null; } else if (!k) s.bad = 0;
    s.say = null; if (k) dead.push([s, k]);
  }
  // 斷尾前記住接觸點，舊版仍讀原來的事件前八欄。
  for (const hit of dead) {
    const [s,k]=hit, o=w.s[k];
    if (k==="pot") {
      const scale=R/Math.hypot(s.x-C0,s.y-C0);
      hit.push(false,C0+(s.x-C0)*scale,C0+(s.y-C0)*scale);
      continue;
    }
    let x=o.x,y=o.y,d=(x-s.x)**2+(y-s.y)**2;
    const head=d<(HR*2)**2 && dead.some(([a,b])=>a===o && b===s.id);
    if (!head) for (const [u,v] of o.b) {
      const q=(u-s.x)**2+(v-s.y)**2;
      if (q<d) { d=q; x=u; y=v; }
    }
    // 對方已經走開時，撞點仍畫在自己臉邊。
    if (d>HIT**2) { const u=HIT/Math.sqrt(d); x=s.x+(x-s.x)*u; y=s.y+(y-s.y)*u; }
    hit.push(head,(x+s.x)/2,(y+s.y)/2);
  }
  for (const [s,k,head,cx,cy] of dead) {
    const lost=w.cover?.has(s.id)?0:s.len-Math.round(s.len/2);
    s.safe=w.t+SHIELD; w.out.push(s.id); s.alive=false; if (!s.played) s.want=null; s.t=w.t; s.len-=lost; s.pot=+(k==="pot");
    if (w.s[k]) w.s[k].k=(w.s[k].k || 0)+1;
    // 掉落沿著斷尾分散，多節合成一滴。
    let first, left=lost;
    for (let i=s.len;left>0;i+=3) {
      const p=s.b[i] || s.b[s.b.length-1] || [s.x,s.y], v=Math.min(3,left);
      const d=Math.hypot(p[0]-C0,p[1]-C0), scale=Math.min(1,(R-WALL-3)/(d||1));
      const seq=w.seq;
      feed(w,C0+(p[0]-C0)*scale,C0+(p[1]-C0)*scale,v);
      if (seq!==w.seq && !first) first=w.food[w.food.length-1];
      left-=v;
    }
    s.b.length=Math.min(s.b.length,s.len);
    w.ev.push(["die",s.id,k,Math.round(s.x),Math.round(s.y),0,lost,first?.[0],head,Math.round(cx),Math.round(cy)]);
  }
  if (w.food.length < 44) feed(w);
  if (w.teams && w.t>=LIMIT-15 && w.t<LIMIT && w.t>=(w.nextDrop || 0)) {
    w.nextDrop=w.t+1;
    chase(w,L);
  }
  if (w.t>=LIMIT-1e-8) w.t=LIMIT;
  return w.t===LIMIT;
}
export function resultPit(w) {
  return Object.values(w.s).map(s=>({id:s.id,tm:s.tm,n:s.len,eaten:s.n,k:s.k||0,pot:s.pot||0,
    t:Math.round(w.t),z:s.t||-1,idle:!s.played})).sort((a,b)=>b.n-a.n);
}
const r = Math.round;
export function snapPit(w) {
  const e=w.ev;
  w.ev=[];
  const rows=Object.values(w.s).map(s=>{
    const pts=[];
    for (let i=0;i<s.b.length;i+=2) pts.push(r(s.b[i][0]),r(s.b[i][1]));
    return [s.id,r(s.x),r(s.y),+s.a.toFixed(2),+s.alive,s.len,pts,+(w.t<s.safe),0,Number.isInteger(s.len)?s.len:+s.len.toFixed(1)];
  });
  return {tm:+w.t.toFixed(2),s:rows,f:w.food,h:[],e};
}
export function botSnake(w, id, dt) {
  const s = w.s[id];
  if (s && !s.alive && !s.retired && w.t<s.safe) returnToPot(w,s);
  if (!s?.alive || s.say) return;
  s.th = (s.th || 0) - dt;
  if (s.th > 0) return;
  // 人多時看路多花一點時間，移速、吃法和扣分都相同。
  s.th=.24+w.seats*.012+w.rnd()*.12;
  const R=radiusAt(w.t);
  // 只把這一趟看得到的近身障礙放進試走清單。
  const near=[];
  for (const other in w.s) {
    const o=w.s[other];
    if (!o.alive || o.tm===s.tm) continue;
    if ((o.x-s.x)**2+(o.y-s.y)**2<218**2) near.push(o.x+Math.cos(o.a)*28,o.y+Math.sin(o.a)*28,48**2);
    for (const p of o.b) if ((p[0]-s.x)**2+(p[1]-s.y)**2<208**2) near.push(p[0],p[1],38**2);
  }
  const danger=(a,steps)=>{
    const dx=Math.cos(a)*34,dy=Math.sin(a)*34;
    for (let i=1;i<=steps;i++) {
      const x=s.x+dx*i,y=s.y+dy*i;
      if ((x-C0)**2+(y-C0)**2>(R-42)**2) return i/6;
      for (let j=0;j<near.length;j+=3)
        if ((near[j]-x)**2+(near[j+1]-y)**2<near[j+2]) return i/6;
    }
    return 1;
  };
  let best=Math.atan2(C0-s.y,C0-s.x), value=-Infinity;
  const ux=Math.cos(s.a),uy=Math.sin(s.a);
  for (const q of w.food) {
    const dx=q[1]-s.x,dy=q[2]-s.y,d=Math.sqrt(dx*dx+dy*dy);
    if (d<15) continue;
    const v=q[3]*50-d+24*(ux*dx+uy*dy)/d;
    if (v<=value) continue;
    const a=Math.atan2(dy,dx);
    if (danger(a,w.seats===2 ? 3 : 2)<1) continue;
    best=a; value=v;
  }
  if (!Number.isFinite(value)) {
    let open=0;
    for (let i=-4;i<=4;i++) {
      const a=s.a+i*.65,v=danger(a,5)-Math.abs(i)*.04;
      if (v>open) { open=v; best=a; }
    }
  }
  steer(w,id,w.rnd()<.12 ? s.a : best+(w.rnd()-.5)*.32);
}
