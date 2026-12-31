// 外送飆車。s 是沿中心線跑過的距離（不歸零），d 是往右的偏移，a 是車頭的世界角度。
export const R = 28, SPEED = 267, EDGE = 184, LIMIT = 49;
const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
export const radius = () => R;
const mod = (a, n) => a - Math.floor(a / n) * n;
const active = b => !b.out && !b.time;

// 兩半互為旋轉對稱。直道的起伏和髮夾彎半徑各不同，彎內另開一條窄巷。
export const gateWidth=m=>m.edge+98-m.split;
const openings = [
  [[.09,"pad",10],[.19,"water",-55],[.27,"pad",75]],
  [[.075,"water",78],[.16,"pad",-65],[.265,"pad",-158]],
  [[.07,"pad",-25],[.155,"pad",91],[.235,"water",-92]]
];
function track(name, half, rad, wave, wide = false, layout = -1) {
  const arc = PI * rad, L = (half * 2 + arc) * 2, map = { name, wide, layout, side:layout===1?-1:1, edge:wide?306:EDGE, split:layout>=0?218:wide?274:154, L, half, rad, arc, wave, spots: [] };
  for (const base of [0, L / 2]) {
    for (const [f, k, d] of [...(base?openings[0]:openings[layout] || openings[0]), [.5, "water", wide ? 200 : 80], [.59, "pad", 45], [.7, "pad", -46], [.79, "water", 84], [.91, "pad", -55]]) {
      const s = base + f * L / 2;
      map.spots.push({ ...point(map, s, d), k, s, d });
    }
  }
  map.lanes=[];
  for(const base of [0,L/2])for(const f of [.19,.26,.33,.46,.6,.73]){
    const s=base+half+arc*f;
    map.lanes.push({...point(map,s,map.side*(map.split+gateWidth(map)/2)),s,entry:f===.19});
  }
  return map;
}
export function point(m, s, d = 0, out = {}) {
  const { L, half, arc, rad } = m, t = mod(s + half, L), sign = t < L / 2 ? 1 : -1, u = t % (L / 2);
  let x, y, a, k, scale;
  if (u <= 2 * half) {
    const wave = m.wide && sign > 0 ? (m.layout===2?32:0) : m.wave;
    const w = PI / half, z = u * w, slope = wave * w * Math.sin(z);
    x = u - half; y = -rad + wave * (1 - Math.cos(z)); a = Math.atan(slope);
    scale = Math.sqrt(1 + slope * slope); k = wave * w * w * Math.cos(z) / (scale * scale * scale);
  } else {
    a = (u - 2 * half) / rad; x = half + rad * Math.sin(a); y = -rad * Math.cos(a); k = 1 / rad; scale = 1;
  }
  y*=m.side; a*=m.side; k*=m.side;
  out.x = sign * (x - d * Math.sin(a)); out.y = sign * (y + d * Math.cos(a));
  out.road = sign < 0 ? a - PI*m.side : a; out.scale = scale * (1 - d * k);
  out.curve = k; out.bend = (u - 2 * half) / arc;
  return out;
}
export const MAPS = [track("夜市", 1170, 590, 0), track("河堤", 1420, 475, -150), track("老街", 1150, 595, 167)];
// 同桌有舊版就共同跑原路線，地圖編號仍是 0 到 2。
const circuits = [
  track("夜市",1240,600,-196,true),
  track("河堤",1390,515,-245,true),
  track("老街",1215,646,126,true)
];
const routes=circuits.map((m,i)=>track(m.name,m.half,m.rad,m.wave,true,i));
export function course(g) {
  const m=(g.circuit ? g.bends ? routes : circuits : MAPS)[g.map];
  if (!g.variant) return m;
  // 共機同一圈，只換直線上的箭頭與水窪位置。
  const spots=m.spots.map((p,i)=>{
    if (i%8>2) return p;
    const s=p.s+(g.variant-2.5)*46;
    const d=p.d;
    return {...point(m,s,d),s,k:p.k};
  });
  return {...m,spots};
}
export const nose = f => clamp(Math.min(f - .24, .76 - f) * 10, 0, 1);
export const divider = f => f > .24 && f < .76;
export const width = (f,m) => (m ? m.edge : EDGE) + clamp(Math.min(f - .025, .975 - f) * 6, 0, 1) * 98;

export function newRace(list, { map = 0, circuit = false, bends = false, team = false, rnd = Math.random } = {}) {
  const m = course({map,circuit,bends}), w = { m, map, team, rnd, t: 0, left: LIMIT, end: 0, b: Object.create(null), list: [], ev: [], events: [] };
  list.forEach(({ id, tm, cpu = false }, i) => {
    const row = Math.floor(i/3), s = startS(i), d = (i%3 - (Math.min(3,list.length-row*3)-1)/2)*94 + (row%2 ? 21 : -21);
    const b = w.b[id] = { ...point(m, s, d), id, cpu, tm: team ? tm : i, slot: i, s, d, rank: i + 1, v: 0, vx: 0, vy: 0,
      gas: 0, nitro: 0, fired: 0, cans: 0, stuck: 0, n: 0, nt: 0, mx: 0, my: 0, charge: 0, boost: 0, slip: 0, pull: 0, push: 0, kick: 0, slow: 0, draft: false,
      out: 0, aw: 0, time: 0, th: 0, wall: 0, bump: 0, last: -1,
      drifts: 0, pads: 0, cuts: 0, wet: 0, bumps: 0 };
    b.a = b.road; w.list.push(b);
  });
  w.fill = w.list.filter(b=>b.cpu).length; w.order = w.list.slice(); rank(w); return w;
}
export function fromGame(g, rnd) {
  const ids = [...g.order, ...Object.keys(g.cpu)];
  const w=newRace(ids.map(id => ({ id, tm: g.tms[id], cpu: !!g.cpu[id] })), { map: g.map, circuit: g.circuit, bends:g.bends, team: !!g.A, rnd });
  if (g.variant) { w.m=course(g); w.solo=true; }
  return w;
}
export function away(w, id, gone, dt) {
  const b = w.b[id]; if (!b || w.end) return;
  if (!gone) { b.aw = b.out = 0; return; }
  b.mx = b.my = b.charge = 0;
  if ((b.aw += dt) < 4 - 1e-8 || b.out) return;
  b.out = 1; b.v = b.push = b.kick = b.slip = b.boost = b.slow = 0;
}
export function launch(b, perfect) {
  b.steered = true;
  b.thrust=1;
  b.boost = perfect ? 1.62 : 1.22;
}
export function fire(b) {
  b.steered = true;
  b.thrust=3;
  b.boost += 1.55;
  b.slow = 0;
  b.v = Math.max(263, b.v + Math.max(4, (320-b.v)*.45));
}
export function input(w, id, m) {
  const b = w.b[id]; if (!b || w.end || w.left <= 0 || !active(b) || b.aw) return;
  if (m.k === "gas" && Number.isSafeInteger(m.s) && m.s > b.fired && b.nitro) {
    b.fired = m.s; b.nitro--; b.cans++; fire(b);
    w.ev.push(["gas", b.id]); return;
  }
  if (m.k === "i" && m.n > b.n) {
    b.chase = w.m.wide || !!m.u;
    b.mx = clamp(m.x || 0, -1, 1);
    if (Math.abs(b.mx)>.01) b.steered=true;
    b.my = +(m.y > 0); b.n = m.n; b.nt = 0;
  }
}

export const drifting = (turn,curve) => Math.abs(turn)>.5 && turn*curve>0 && Math.abs(curve)>.00018;
export const READY = .15;
export const smoking=q=>q[18]>=READY;
// 門平面與前輪的有向距離。正值在門前，橫向以門心為零。
export function gateDistance(p,x,y,a) {
  return (p.x-x)*Math.cos(p.road)+(p.y-y)*Math.sin(p.road)-AXLE*Math.cos(a-p.road);
}
function cross(m,b,prev,h) {
  const p=m.lanes[b.s<m.L/2?0:6];
  const dist=p.s-b.s;
  if(dist>160 || dist< -30 || b.route) return;
  const gap=gateDistance(p,b.x,b.y,b.road+h);
  if(gap>0) return;
  const side=(b.y-p.y)*Math.cos(p.road)-(b.x-p.x)*Math.sin(p.road)+AXLE*Math.sin(b.road+h-p.road);
  const f=prev.gap>0 ? prev.gap/(prev.gap-gap) : 1;
  b.route=Math.abs(prev.side+(side-prev.side)*f)<=gateWidth(m)/2 ? 1 : -1;
  b.entered=b.route===1;
}
// 綠牌只在前輪還能沿目前斜角滑進門時亮起，灰牌代表已錯過。
export function gateState(m,p,s,d,x,y,a) {
  const gap=gateDistance(p,x,y,a);
  if(gap<=0 || s>=p.s)return 0;
  const left=p.s-s, inside=d*m.side;
  const heading=angle(a-point(m,s).road)*m.side;
  if(left<285 && (heading>.32 && inside+Math.min(52,left*.28)>=m.split+5 || inside>=m.split+8 && heading>.18))return 2;
  // 外圈往內修正還能恢復抓地，避免提早判死。
  const recover=Math.max(0,-inside-45)*.7;
  return inside+recover+left*.9+12<m.split ? -1 : 1;
}
export function drive(m, b, dt, ahead) {
  const r = radius(b), a = angle(b.a - b.road), turn = b.mx;
  const bend = b.curve || 0, drift = drifting(turn,bend);
  if (Math.abs(turn)>.01) b.steered=true;
  b.released = 0;
  if (drift) {
    b.coast=0;
    const before=b.charge;
    b.charge += dt;
    if(b.charge<READY && b.charge+1e-8>=READY)b.charge=READY;
    if (b.charge+1e-8>=READY && b.nitro<2) {
      b.gas += Math.max(0,b.charge-Math.max(before,READY)) * (1.16+Math.min(.3,Math.max(b.pull*.003,b.catchGas || 0)));
      if (b.gas >= 1) { b.nitro++; b.gas = b.nitro === 2 ? 0 : b.gas - 1; }
    }
  } else if (b.charge) {
    if (b.charge+1e-8>=READY && Math.abs(turn)<.05) {
      if(!b.boost || b.thrust!==3)b.thrust=2;
      b.boost = Math.max(b.boost,1.05+.52*b.charge/(1+b.charge));
      b.released = 1;
    }
    if(b.charge<READY || Math.abs(turn)<.05 || turn*bend<0)b.charge=0;
    else if(Math.abs(bend)<=.00018 && (b.coast=(b.coast||0)+dt)>.35)b.charge=0;
  }
  // 車頭跟手，後輪保留一點側滑。回正以當下路面為準。
  const slip=drift && b.charge+1e-8>=READY ? turn*(m.wide ? .17 : .31) : 0;
  const gain=m.wide ? .26+.29*Math.min(1,Math.abs(turn)*1.8) : .72;
  // 放手後保留入彎方向，反打仍即時跟手。
  const glide=m.wide && Math.abs(turn)<.05 && Math.abs(a)>.01;
  const carry=glide && !b.route && b.bend>=0 && b.bend<.19 && a*m.side>.16 && b.boost;
  const rate=carry && b.d*m.side<m.split+8 ? .65 : glide ? Math.abs(bend)>.00018 ? 3.6 : 5.4 : 15;
  let h = a + (turn*gain+slip-a)*(1-Math.exp(-dt*rate));
  b.slip += (slip-b.slip)*(1-Math.exp(-dt*11));
  const wide=m.wide, old=b.bend, prev=b.d, path=clamp((h-b.slip)*(wide?1.34:1),-.74,.74);
  const gate=m.lanes[b.s<m.L/2?0:6];
  if(old<0 || old>.76)b.route=0;
  if(!b.route && old>.19 && old<=.76)b.route=prev*m.side>m.split?1:-1;
  let front;
  if(!b.route && Math.abs(gate.s-b.s)<165)front={
    gap:gateDistance(gate,b.x,b.y,b.a),
    side:(b.y-gate.y)*Math.cos(gate.road)-(b.x-gate.x)*Math.sin(gate.road)+AXLE*Math.sin(b.a-gate.road)
  };
  const cutLine=b.route===1;
  const thrust=b.thrust===3?288:b.thrust===2?255:b.thrust===1?244:258;
  const speed = b.slow ? 119 : b.boost ? Math.max(b.v, (wide?thrust:282)+b.pull*.35) : 196+b.pull;
  b.v += (speed-b.v)*(1-Math.exp(-dt*(b.v>speed&&!b.slow?3.4:8)));
  // 外圈路程長，往彎內修正時恢復抓地。
  const approach=wide && !b.route && old>=0 && old<.19;
  const grip=carry || approach && glide && b.boost && b.d*m.side>=m.split ? 1 : approach ? clamp(h*m.side*3,0,1) : 0;
  const outward=clamp(bend*(wide?243:125),-.4,.4)*(1-grip);
  const outside=wide?clamp((-prev*Math.sign(bend)-110)/160,0,1)*Math.min(1,Math.abs(bend)*800):0;
  const recover=wide ? clamp((-prev*Math.sign(bend)-45)/100,0,1)*clamp((Math.sign(bend)*turn-.24)*6,0,1) : 0;
  const inside=prev*m.side, steer=turn*m.side;
  const rubbing=wide && (inside<=r-m.edge+3 && steer<0 || inside>=width(old,m)-r-3 && steer>0);
  const scale=(cutLine ? (wide ? .85 : .74) : (wide?1:clamp(b.scale,.95,1.05))+outside*.21)+(rubbing?.2:0);
  const advance=Math.max(b.v*(b.kick< -100?.14:.71),Math.cos(path-(wide?outward*.45:0))*b.v+b.kick)*dt/scale;
  // 兩秒回穩期間只收油，不倒退、不改名次。
  if(ahead && active(ahead) && !ahead.waiting && ahead.start>=b.s && b.s+advance>ahead.start-1){
    b.s=Math.max(b.s,ahead.start-1);
    b.v=Math.min(b.v,ahead.v);
  }else b.s+=advance;
  if (!b.steered) b.s = Math.min(b.s, m.L - 1);
  const room=approach && (glide || m.layout>=0 && drift && b.charge>=READY) && h*m.side>0 ? clamp((width(old,m)-r-inside)/56,0,1) : 1;
  b.d += ((Math.sin(path)*room-outward+recover*Math.sign(bend)*1.2)*b.v+b.push)*dt;
  b.push *= Math.exp(-dt * 6); b.kick *= Math.exp(-dt * (b.kick< -100?2:6));
  point(m, b.s, b.d, b);
  b.entered=false;
  if(front)cross(m,b,front,h);
  // 叉路口順著通過的那側收窄，分流線不當成牆。
  const cut=b.route===1 && b.bend<.76;
  const barrier=(16+r)*nose(b.bend);
  const lo=cut?m.split+Math.max(1,barrier):r-m.edge;
  const hi=b.route===-1 && b.bend<.76?m.split-barrier:width(b.bend,m)-r;
  const lateral=b.d*m.side;
  b.scrape=!cut && (lateral<lo || lateral>hi && hi>m.split);
  if (lateral<lo || lateral>hi) {
    b.d=m.side*clamp(lateral,lo,hi);
    if (b.scrape) {
      b.v = Math.max(Math.min(b.v,139),b.v*(b.wall ? .83 : .74));
      b.boost=0;
      if(!b.wall)b.push=(lateral<lo?m.side:-m.side)*(wide?158:28);
      h=b.slip=0;
    } else if(cut && !wide) h=b.slip;
    point(m,b.s,b.d,b);
  }
  b.a = angle(b.road + h);
  for (const k of timers) b[k] = Math.max(0, b[k] - dt);
}
const timers = ["boost", "slow", "wall", "bump"];
const byPlace = (a, b) => (a.time ? 0 : a.out) - (b.time ? 0 : b.out) || +!!b.steered - +!!a.steered || (a.time || Infinity) - (b.time || Infinity) || b.s - a.s;
function rank(w) {
  w.order.length=0;
  w.order.push(...w.list);
  if (!w.order.length) return;
  w.order.sort(w.end || w.t>3 ? byPlace : (a,b) => a.out-b.out || b.s-a.s);
  const lead = w.order[0].s;
  let seats = 0;
  for (let i = 0; i < w.order.length; i++) {
    const b = w.order[i];
    b.rank = i + 1;
    let place = b.cpu ? b.rank : ++seats;
    if (!b.cpu && !b.steered && (w.t>3 || w.end)) place=w.list.length-w.fill;
    if (w.t > 1 && active(b) && !b.cpu && place === 1 && b.place > 1) w.ev.push(["lead", b.id]);
    b.place = place;
    const was = b.draft;
    b.draft = false;
    if (active(b) && b.v > 100) for (let j = i - 1; j >= 0; j--) {
      const p = w.order[j], gap = p.s - b.s;
      if (gap > 315) continue;
      if (gap > 48 && Math.abs(p.d - b.d) < 47 && active(p) && p.v > 100) {
        b.draft = true; break;
      }
    }
    if (b.draft && !was) w.ev.push(["draft", b.id]);
    b.catchGas = Math.max(0,lead-b.s)*.00052;
    b.pull = b.draft ? (w.m.wide?21:42) + Math.min(24,(lead-b.s)*.06) : 0;
  }
}
const startS = i => -60 - Math.floor(i/3) * 70;
// 兩個圓心在這一格做相對運動，求第一次相交比例。
function touch(x, y, dx, dy, r) {
  const c = x * x + y * y - r * r; if (c <= 0) return 0;
  const a = dx * dx + dy * dy, b = x * dx + y * dy, h = b * b - a * c;
  if (b >= 0 || h < 0) return 2;
  return c / (-b + Math.sqrt(h));
}
function collide(w, a, b) {
  if (w.team && a.tm===b.tm) return;
  const x = b.x - a.x, y = b.y - a.y, d = Math.hypot(x, y) || 1, nx = x / d, ny = y / d;
  const speed = Math.max(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny);
  const force = Math.min(240, Math.max(0, 2 * R - d) * 21 + speed);
  const mass = p => 1 + p.v / 600, frac = mass(a) / (mass(a) + mass(b));
  function push(p, f) {
    p.push += f * (ny * Math.cos(p.road) - nx * Math.sin(p.road));
    p.kick += f * (nx * Math.cos(p.road) + ny * Math.sin(p.road));
    p.push = clamp(p.push, -155, 155); p.kick = clamp(p.kick, -100, 100);
  }
  if(w.m.wide && (a.bump && a.behind===b.id || b.bump && b.behind===a.id)){
    // 回穩期間不重複判撞，仍要往旁邊讓開。靠牆那側塞不下就走另一側。
    const p=a.bump && a.behind===b.id?a:b, o=p===a?b:a, m=w.m;
    // 分岔後分隔島就是那一側的邊。
    const fork=p.bend<.76, lo=fork && p.route===1?m.split:-m.edge, hi=fork && p.route===-1?m.split:width(p.bend,m);
    const at=o.d*m.side;
    let side=p.d>=o.d?m.side:-m.side;
    if(side>0?at+3*R>hi:at-3*R<lo)side=-side;
    side*=m.side;
    p.push=side*Math.max(240,p.push*side);
    o.push=-side*Math.max(90,-o.push*side);
    return;
  }
  push(a, -force * (1 - frac)); push(b, force * frac);
  // 剛被別台撞過就不再判撞，兩車各往一邊分開，不能前後疊著走。
  if(w.m.wide && (a.bump || b.bump)){
    const side=a.d>=b.d?1:-1;
    a.push=side*Math.max(150,a.push*side); b.push=-side*Math.max(150,-b.push*side);
  }
  if (!a.bump && !b.bump && force > 65) {
    a.bump = b.bump = .38; a.bumps++; b.bumps++;
    const loser=a.v===b.v ? (a.s<b.s?a:b) : a.v<b.v?a:b;
    loser.v*=.76; loser.boost=0;
    if(w.m.wide){
      const winner=loser===a?b:a;
      // 側向彈開，追撞也不能把輸家往前送。
      loser.push=(loser.d>winner.d?1:-1)*395;
      loser.kick=-250; loser.v*=.64;
      loser.bump=2.05; loser.behind=winner.id;
      winner.behind=null; winner.kick=Math.max(winner.kick,65);
    }
    w.ev.push(["bump",a.id,b.id,loser.id]);
  }
}
export const AXLE = 28, MARK = 35;
// 前後輪接地點。水面是圓，箭頭是沿路面旋轉的方磚。
export function onMark(b,p) {
  const dx=b.x-p.x, dy=b.y-p.y, c=Math.cos(p.road), s=Math.sin(p.road);
  for(let i=-1;i<=1;i+=2){
    const x=dx+i*AXLE*Math.cos(b.a), y=dy+i*AXLE*Math.sin(b.a);
    if(p.k==="water" ? x*x+y*y<=MARK*MARK : Math.max(Math.abs(x*c+y*s),Math.abs(y*c-x*s))<=MARK) return true;
  }
  return false;
}
function encounters(w, b) {
  for (const p of w.m.spots) {
    if (Math.abs(p.x-b.x)>74 || Math.abs(p.y-b.y)>74 || b.last===p.s) continue;
    if (onMark(b,p)) w.events.push({ u:1,b,k:p.k,p });
  }
}
function resolve(w, e, dt) {
  const { b, p, k, u } = e; if (!active(b)) return;
  const t = w.t - (1 - u) * dt;
  if (k === "finish") {
    b.time = t; b.s = w.m.L + (b.coverDistance || 0); b.boost = b.charge = 0; point(w.m, b.s, b.d, b);
    if (!b.cpu && !w.first) { w.first = t; w.left = 10 - (w.t - t); }
  } else if (k === "bump") { if (active(p)) collide(w, b, p); return; }
  else if (k === "wall") { if (b.wall) return; b.wall = .85; }
  else if (p) {
    if (b.last === p.s) return; b.last = p.s;
    if (k === "pad") { if(!b.boost)b.thrust=0; b.boost = Math.max(b.boost, .88); b.v = Math.max(243,b.v+6); b.pads++; }
    if (k === "water") { b.wet++; b.boost=0; b.slow = .5; b.push = b.d < 0 ? 48 : -48; }
  } else if (k === "cut") { b.cuts++; if(!b.boost)b.thrust=0; b.boost = Math.max(b.boost,.9); }
  else if (k === "drift") b.drifts++;
  w.ev.push((k === "water" || k === "pad") ? [k,b.id,0,p.x,p.y] : [k,b.id]);
}
export function step(w, dt) {
  if (w.end || !(dt > 0)) return;
  if (dt > .034) { for (let t = dt; t > 1e-8 && !w.end; t -= 1 / 30) step(w, Math.min(t, 1 / 30)); return; }
  dt = Math.min(w.left, dt); if (dt <= 0) { w.end = 1; return; }
  const E = w.events, L = w.list; E.length = 0;
  if (L.length!==w.order.length || L.some(b=>!w.order.includes(b))) rank(w);
  for(const b of L)b.start=b.s;
  for (const b of L) {
    if (!active(b)) continue;
    const curve=b.curve, s = b.s, nitro = b.nitro, charge=b.charge; b.x0 = b.x; b.y0 = b.y; b.nt += dt;
    if (b.n && b.nt > .9) b.mx = b.my = 0;
    if (!b.waiting) drive(w.m,b,dt,b.bump && b.behind && w.b[b.behind]);
    b.dx = b.x - b.x0; b.dy = b.y - b.y0; b.vx = b.dx / dt; b.vy = b.dy / dt;
    if (Math.abs(curve)<=.00018 && Math.abs(b.curve)>.00018) w.ev.push(["bend",b.id,Math.sign(b.curve)]);
    if (b.charge>=READY && charge<READY) w.ev.push(["smoke",b.id]);
    if (b.nitro > nitro) w.ev.push(["full", b.id]);
    if (b.released) E.push({ u: 0, b, k: "drift" });
    if (b.scrape && !b.wall) E.push({ u: 1, b, k: "wall" });
    if (b.entered) E.push({ u: 1, b, k: "cut" });
    const line = w.m.L + (b.coverDistance || 0);
    if (b.s >= line && s < line && b.steered && !w.cover?.has(b.id)) E.push({ u: (line - s) / (b.s - s), b, k: "finish" });
  }
  w.t += dt; w.left = Math.max(0, w.left - dt);
  for (let i = 0; i < L.length; i++) {
    const b = L[i]; if (!active(b)) continue;
    encounters(w, b);
    for (let j = 0; j < i; j++) {
      const p = L[j]; if (!active(p) || Math.abs(b.x - p.x) > 130 || Math.abs(b.y - p.y) > 130) continue;
      const u = touch(b.x0 - p.x0, b.y0 - p.y0, b.dx - p.dx, b.dy - p.dy, radius(b) + radius(p));
      if (u <= 1) E.push({ u, b, k: "bump", p });
    }
  }
  E.sort((a, b) => a.u - b.u || a.b.id.localeCompare(b.b.id));
  for (const e of E) resolve(w, e, dt);
  rank(w);
  let count = 0, sides = 0;
  for (const b of L) if (!b.out && !b.cpu) { count++; sides |= 1 << b.tm; }
  if (w.solo && w.t>=15-1e-8 && !L[0]?.steered) w.left=0;
  if (w.left < 1e-8 || !w.suspended && (!L.some(b => !b.cpu && active(b)) || count < (w.solo?1:2) || w.team && sides !== 3)) { w.end = 1; rank(w); }
}
export const done = w => !!w.end;
export function result(w) {
  const tab = w.list.filter(b => !b.cpu);
  for (let i=0;i<tab.length;i++) {
    const b=tab[i];
    if (b.coverDistance) tab[i]={...b,s:b.s-b.coverDistance};
  }
  tab.sort(byPlace);
  return tab.map(({ id, tm, time, s, drifts, pads, cuts, wet, bumps, cans }) =>
    ({ id, tm, time, s, drifts, pads, cuts, wet, bumps, cans, idle: !w.b[id].steered, n: w.b[id].out && !time ? -1 : !w.b[id].steered ? 1 : tab.length - tab.findIndex(p => p.steered && (time ? p.time === time : p.s === s)) }));
}
const round = n => Math.round(n * 100) / 100;
export function snap(w) {
  const e = w.ev; w.ev = [];
  // 沿用 28 格。15 為分流側，17 為推力種類，24 表示尾流。
  return { t0: round(w.t), l: round(w.left), end: +!!w.end, first: +!!w.first, e,
    b: w.list.map(b => [b.id, round(b.x), round(b.y), b.a, round(b.v), b.place, b.out, 0, 0, b.slot, b.tm, b.n, b.n ? b.nt : 0,
      round(b.s), round(b.d), b.route || 0, round(b.boost), b.boost ? b.thrust || 0 : 0, round(b.charge), round(b.slow), round(b.pull), round(b.push), round(b.kick), b.time, +b.draft, round(b.slip), b.nitro * 100 + Math.floor(b.gas * 100), b.fired]),
    air: [] };
}

export function bot(w, id, dt) {
  const b = w.b[id]; if (!b || !active(b) || w.end || (b.th -= dt) > 0) return;
  b.bot = true;
  const m = w.m, r = w.rnd; b.th = .27 + r() * .24;
  // 出發先跑自己的線，車多時別一窩蜂切往同一邊。
  if (b.s < 0 && !m.wide && b.plan == null) return;
  if(m.wide){
    if (b.skill==null) {
      // 小桌較常遇到熟手，大桌讓新手多一點。開局抽一次，車速和碰撞照舊。
      const n=w.list.length;
      const power=m.layout>=0 ? .72*(n-1) : Math.min(1,(n-1)/4)**1.2+Math.max(0,n-6)/8;
      b.skill=r()**power;
      if (w.t===0 && b.skill>.62) {
        launch(b,false);
        w.ev.push(["start",b.id,0]);
      }
    }
    if(b.s<0)return;
    // 普通車手也會看路，不靠隨機擺動湊人數。
    const basic=m.layout>=0 ? .38+.07/Math.max(1,w.list.length-1)+.04*b.skill : b.skill**2.3;
    const skill=b.skill>.72 ? .99 : basic, s=mod(b.s,m.L/2), f=(s-m.half)/m.arc;
    b.th=.17+(1-skill)*.24+r()*.18;
    if(!b.plan || b.s>=b.plan){
      b.plan=b.s-s+m.L/2;
      b.risk=r()<skill*skill;
      b.lane=(r()-.5)*160;
    }
    const aim=s<m.half-880?10:s<m.half-300?70*m.side:m.side*(f<.24 && b.risk?338:
      f<.76 && b.d*m.side>m.split?338:f<.76?85:-50);
    const dir=Math.abs(b.curve)>.00018?Math.sign(b.curve):0;
    let x=clamp((aim+b.lane*(1-skill)-b.d)/160+dir*.51+(r()-.5)*(2.28-2.07*skill),-1,1);
    if(dir*x>.26 && skill>.64)x=dir*Math.max(.72,Math.abs(x));
    if (b.charge>.97 && r()<skill || Math.abs(x)<.14) x=0;
    input(w,id,{k:"i",x,n:b.n+1,u:true});
    if(b.nitro && b.boost<.26 && r()<skill**3)input(w,id,{k:"gas",s:b.fired+1});
    return;
  }
  if (b.plan == null || b.s >= b.plan) {
    b.plan = b.s + 310 + r() * 390; b.lane = (r() - .46) * 230;
  }
  if (!b.choice || b.s > b.choice) {
    b.choice = Math.floor((b.s + m.half) / (m.L / 2)) * m.L / 2 + m.L / 2 - m.half;
    b.risk = r() < .13;
  }
  // 舊桌保留窄路選線。
  const f = b.bend, straight = mod(b.s, m.L / 2) * 2 / m.L;
  const pad = straight > .74 && straight < .91;
  const aim = straight < .095 ? 10 : straight>.2 && straight<.28 ? 75 : pad ? -55 : b.risk && f > -.13 && f < .8 ? m.split+58 : f > .05 && f < .82 ? Math.min(91, b.lane + 48) : b.lane;
  b.chase = true;
  b.mx = clamp((aim - b.d) / 230 + b.curve * 146 + (r() - .5) * .86, -1, 1);
  if (b.nitro && !b.boost && f < 0 && r() < .11) input(w,id,{ k:"gas", s:b.fired+1 });
}
