// 熱炒躲避球。手上是 ball，出手進 shots，地上是 floor。
import { setInput } from "./arena.js";
export const W = 1080, H = 680, LANE = 88, R = 32, RAD = 17, SPEED = 270, THROW = 535;
export const MAPS = [{ n: "熱炒店" }];
export const BALL = ["", "飯糰"];
export const FOOT = 32, PICK = 2 * R;
const clamp = (n,a,b) => Math.max(a,Math.min(b,n)), round = n => Math.round(n*100)/100;
// 人到球的距離。從身體到腳都算碰到，不是只看腳尖。
export const touch = (b,x,y) => { const v=y-clamp(y,b.y-R,b.y+FOOT), h=x-b.x; return h*h+v*v; };
const active = b => b.hp > 0 && !b.away;


export function newDodge(list, team, map = 0, rnd = Math.random) {
  const w = { team, map, rnd, t: 0, seq: 1, rd: 1, sc: [0, 0], b: {}, shots: [], floor: [], ev: [], phase: "play", left: 45, lastThrow: 0, last: -1 };
  if (team && list.some(p=>p.tm===2)) w.sc.push(0);
  const count = [0, 0, 0];
  list.forEach(({ id, tm, f }, i) => {
    const home = team ? tm : i % 2;
    w.b[id] = { id, tm: team ? tm : i, f, team, map, home, slot: count[home]++, away: 0, aw: 0, n: 0, nt: 0,
      k: 0, rolls: 0, throws: 0, side: 0, falls: 0, out: 0 };
  });
  w.list = Object.values(w.b);
  for (const b of w.list) {
    b.size=count[b.home];
    reset(b);
    const row=b.size;
    const x=list.length===2 ? 170 : 140, y=108+500*(b.slot+.5)/row;
    Object.assign(b,{ x:b.home===2 ? W/2+(b.slot%2 ? -1 : 1)*205 : b.home ? W-x : x, y, a:b.home ? Math.PI : 0, hp:1, th:.1+w.rnd()*.24, turn:0 });
  }
  w.refill=[];
  w.ballCount=Math.ceil(list.length/2);
  for (let i=0;i<w.ballCount;i++) drop(w,W/2,108+500*(i+.5)/w.ballCount+FOOT);
  return w;
}
export function fromGame(g, rnd) {
  const w=newDodge([...g.order, ...Object.keys(g.cpu)].map(id => ({ id, tm: g.tms[id], f: g.fs[id] })), !!g.A || g.nt===3, g.map, rnd);
  for (const id in g.cpu) w.b[id].fill=true;
  if (g.rows) {
    w.turn=true; w.left=20;
    const i=g.rows.length;
    for (const b of w.list) {
      if (i%2) { b.x=W-b.x; b.a=Math.PI-b.a; }
      b.y=358+(i<2 ? -72 : 72);
    }
  }
  return w;
}
function reset(b) {
  Object.assign(b,{vx:0,vy:0,mx:b.mx || 0,my:b.my || 0,safe:0,down:0,ball:0});
}
function drop(w,x,y) {
  w.floor.push({ i:w.seq++, x,y, k:1, vx:0, vy:0, wait:0, shot:0, age:0 });
}
// 畫出來的邊線就是邊界，角落也走得到。
export function bounds() {
  const edge = LANE + R;
  return [edge, W-edge, 118, H-82];
}
export function move(b,dt) {
  if (!active(b)) return;
  const [,,t,u] = bounds(b);
  b.vx = b.mx*SPEED; b.vy = b.my*SPEED;
  b.y = clamp(b.y+b.vy*dt,t,u);
  const [l,r] = bounds(b);
  b.x = clamp(b.x+b.vx*dt,l,r);
}
// 預測和實際球場都先把人分開，正面相撞時沿肩膀滑過。
export function separate(list) {
  const gap=76;
  for (let pass=0;pass<5;pass++) {
    let moved=false;
    for (let i=1;i<list.length;i++) {
      const a=list[i];
      if (!active(a)) continue;
      for (let j=0;j<i;j++) {
        const b=list[j];
        if (!active(b)) continue;
        const dx=a.x-b.x, dy=a.y-b.y, d2=dx*dx+dy*dy;
        if (d2>=gap*gap-.01) continue;
        const d=Math.sqrt(d2), nx=d ? dx/d : i%2, ny=d ? dy/d : 1-nx;
        const push=(gap-d)/2;
        const slide=!pass && (a.vx-b.vx)*nx+(a.vy-b.vy)*ny< -100 && Math.abs((a.vx-b.vx)*ny-(a.vy-b.vy)*nx)<60 ? 4 : 0;
        const x=nx*push-ny*slide, y=ny*push+nx*slide;
        const share=1+Number(!!(b.vx || b.vy))-Number(!!(a.vx || a.vy));
        a.x=clamp(a.x+x*share,LANE+R,W-LANE-R); a.y=clamp(a.y+y*share,118,H-82);
        b.x=clamp(b.x-x*(2-share),LANE+R,W-LANE-R); b.y=clamp(b.y-y*(2-share),118,H-82);
        // 靠牆時沿邊讓位，不把追球的人推回去。
        if (share!==1) {
          const still=share ? a : b, runner=share ? b : a;
          if (still.x===LANE+R || still.x===W-LANE-R) {
            const dy=still.y-runner.y;
            const side=runner.y<118+gap ? 1 : runner.y>H-82-gap ? -1 : Math.sign(dy || 1);
            still.y=clamp(still.y+side*push,118,H-82);
          } else if (still.y===118 || still.y===H-82) {
            const dx=still.x-runner.x;
            const side=runner.x<LANE+R+gap ? 1 : runner.x>W-LANE-R-gap ? -1 : Math.sign(dx || 1);
            still.x=clamp(still.x+side*push,LANE+R,W-LANE-R);
          }
        }
        moved=true;
      }
    }
    if (!moved) break;
  }
}
export function away(w, id, gone, dt) {
  const b = w.b[id]; if (!b || w.phase === "end") return;
  if (!gone) { if (b.away) { b.away = 0; b.safe = .6; b.hp=1; } b.aw = 0; return; }
  b.mx = b.my = 0;
  if (b.away || (b.aw += dt) < 4 - 1e-8) return;
  if (b.ball) drop(w,b.x,b.y+FOOT);
  reset(b); b.away = 1;
  clearShots(w);
}
// 球和人的相對運動。只取兩個圓首次相碰的時間。
function entry(dx,dy,vx,vy) {
  const c=dx*dx+dy*dy-(R+RAD)**2;
  if (c<=1e-8) return 0;
  const dot=dx*vx+dy*vy;
  if (dot<=0) return Infinity;
  const vv=vx*vx+vy*vy, disc=vv*(R+RAD)**2-(dx*vy-dy*vx)**2;
  return disc< -1e-5 ? Infinity : (dot-Math.sqrt(Math.max(0,disc)))/vv;
}
export function input(w,id,m) {
  const b=w.b[id];
  if (!b || b.away) return;
  if (m.k==="i" && (m.x || m.y)) b.played=true;
  if (w.phase!=="play") return;
  if (m.k==="i") return setInput(w,id,m.x,m.y,m.n|0);
  if (!active(b)) return;
  if (m.k==="aim" && b.ball && Number.isFinite(m.a)) { b.a=m.a; b.manual=w.t+.25; return; }
  if (m.k==="f") b.tag=m.s|0;
  if (!b.ball) return;
  if (m.k!=="f" || !Number.isFinite(m.a) || !w.list.some(o=>!o.away && o.tm!==b.tm)) return;
  b.a=m.a;
  launch(w,b);
}
function launch(w,b) {
  const id=b.id, i=w.seq++;
  b.manual=0; b.safe=0;
  w.shots.push({...volley(1,b.x,b.y,b.a)[0],i,o:id,tm:b.tm});
  w.ev.push(["s",i,id,1,b.x,b.y,b.a,b.tag,0,0]);
  w.lastThrow=w.t; b.throws++; b.ball=0;
  if (w.floor.length) collect(w);
}
export function volley(k,x,y,a) {
  const c=Math.cos(a), s=Math.sin(a);
  return [{k:1,x:x+29*c,y:y+29*s,vx:THROW*c,vy:THROW*s,d:0,range:950,rad:RAD}];
}
export function aim(b, o) {
  return Math.atan2(o.y-b.y,o.x-b.x);
}
export function fly(s, dt) {
  const v = Math.hypot(s.vx, s.vy), tx = s.vx ? ((s.vx > 0 ? W - RAD : RAD) - s.x) / s.vx : Infinity;
  const ty = s.vy ? ((s.vy > 0 ? H - RAD : RAD) - s.y) / s.vy : Infinity, limit = Math.min(tx, ty, (s.range - s.d) / v);
  const t = Math.max(0, Math.min(dt, limit));
  s.x += s.vx * t; s.y += s.vy * t; s.d = Math.min(s.range, s.d + v * t);
  return dt >= limit;
}
export function preview(k,x,y,a) {
  const [s]=volley(k,x,y,a), start=[s.x,s.y];
  fly(s,3);
  return [[start,[s.x,s.y]]];
}
// 只鎖定可命中的對手。
export function nearest(list,b) {
  let best, cost=Infinity;
  for (const p of list) {
    if (p.tm===b.tm || p.away || p.latest?.[6] || !p.hp || p.safe || p.latest?.[21] || p.latest?.[4]===0) continue;
    const d=(p.x-b.x)**2+(p.y-b.y)**2;
    if (d<cost) { best=p; cost=d; }
  }
  return best;
}
function clearShots(w) {
  w.shots=w.shots.filter(s=>{
    if (s.dead) return false;
    if (!w.b[s.o].away) return true;
    w.ev.push(["x",s.i,s.x,s.y]); return false;
  });
}
function flight(w,dt) {
  for (const s of w.shots) {
    const a=w.b[s.o];
    let b, eta=Infinity;
    for (const o of w.list) if (active(o) && !o.safe && o.tm!==s.tm) {
      const t=entry(o.x0-s.x,o.y0-s.y,s.vx-(o.x-o.x0)/dt,s.vy-(o.y-o.y0)/dt);
      if (t<eta) { eta=t; b=o; }
    }
    const d=s.d, stop=fly(s,Math.min(dt,eta));
    if (stop && s.d-d+1e-8<eta*Math.hypot(s.vx,s.vy)) {
      s.dead=true; w.ev.push(["x",s.i,s.x,s.y]); continue;
    }
    if (eta>dt) continue;
    // 倒在球與人首次接觸的位置。
    b.x=b.x0+(b.x-b.x0)*eta/dt;
    b.y=b.y0+(b.y-b.y0)*eta/dt;
    a.k++;
    b.hp=0; b.falls++; reset(b); b.down=.26;
    b.kx=s.vx/Math.hypot(s.vx,s.vy); b.ky=s.vy/Math.hypot(s.vx,s.vy);
    if (w.team) w.sc[a.tm]++;
    s.dead=true;
    w.ev.push(["hit",b.id,b.id,"",a.id,s.i,"hit",0,round(s.x),round(s.y)]);
  }
  clearShots(w);
}
// 出手與走近共用同一個歸屬判定。
function collect(w) {
  for (let i=w.floor.length-1;i>=0;i--) {
    const c=w.floor[i];
    let best,dist=(R+PICK)**2;
    for (const b of w.list) if (active(b) && !b.ball) {
      const d=touch(b,c.x,c.y);
      // 真人的位置要過網路才到，電腦得真的踩上去，畫面上先到的人才拿得到。
      if (w.t-b.auto<1 && d>(R+22)**2) continue;
      if (d<dist || d===dist && (!best || w.rnd()<.5)) { best=b; dist=d; }
    }
    if (best) {
      best.ball=1; best.picked=w.t; w.ev.push(["pick",best.id,1,c.i,c.x,c.y]);
      w.floor.splice(i,1);
    }
  }
}
function ground(w,dt) {
  for (let i=w.floor.length-1;i>=0;i--) {
    const c=w.floor[i]; c.age+=dt;
    if (c.vx || c.vy) {
      c.y=clamp(c.y+c.vy*dt,118+FOOT,H-82+FOOT);
      const edge=LANE+R;
      c.x=clamp(c.x+c.vx*dt,edge,W-edge);
    }
  }
  collect(w);
  let need=w.ballCount-w.floor.length-w.shots.length;
  for (const b of w.list) if (b.ball) need--;
  // 只補消耗掉的球，選離人群與其他球較遠的空位。
  while (need>w.refill.length) w.refill.push(w.t+Math.max(0,.14*(w.list.length-2)));
  while (w.refill.length && w.refill[0]<=w.t) {
    w.refill.shift();
    let best=-1,bx,by;
    for (let j=0;j<8;j++) {
      const x=165+w.rnd()*750,y=165+w.rnd()*440;
      let d=Infinity;
      for (const o of w.list) if (!o.away) d=Math.min(d,touch(o,x,y));
      for (const c of w.floor) d=Math.min(d,(c.x-x)**2+(c.y-y)**2);
      if (d>best) { best=d; bx=x; by=y; }
      if (best>105**2) break;
    }
    drop(w,bx,by);
  }
}
export function step(w,dt,pre=false) {
  if (w.phase==="end") { w.pause-=dt; return; }
  if (pre) return;
  dt=Math.min(dt,w.left); w.t+=dt; w.left-=dt;
  for (const b of w.list) if (!b.away) {
    if (w.shots.length) { b.x0=b.x; b.y0=b.y; }
    b.nt+=dt;
    if (b.mx || b.my) b.played=true;
    if (b.down>0) {
      const kick=Math.min(dt,Math.max(0,b.down-.17))*650;
      b.y=clamp(b.y+b.ky*kick,118,H-82);
      const [l,r]=bounds(b);
      b.x=clamp(b.x+b.kx*kick,l,r);
      b.down=Math.max(0,b.down-dt);
      if (!b.down) { b.hp=1; b.safe=1.12; move(b,dt); }
    } else {
      b.safe=b.safe>dt+1e-8 ? b.safe-dt : 0;
      move(b,dt);
    }
  }
  for (const b of w.list) if (b.ball && !(b.manual>w.t)) {
    const o=nearest(w.list,b);
    if (o) b.a=aim(b,o);
  }
  if (w.shots.length && dt>0) flight(w,dt);
  separate(w.list);
  ground(w,dt);
  // 留五秒催球，出手就解除倒數。
  w.hurry=w.t-w.lastThrow>=8 ? Math.max(0,13-w.t+w.lastThrow) : null;
  const alone=w.turn ? w.t>=13 && !w.list[0].played && !w.list[0].throws : w.list.filter(b=>!b.away && !b.fill).length<2;
  if (w.hurry!=null && w.hurry<1e-8 || w.left<1e-8 || alone) {
    w.phase="end"; w.left=0; w.pause=2; w.shots.length=0;
    w.ev.push(["round",-1,0]);
  }
}
export const done = w => w.phase === "end" && w.pause <= 1e-8;
export function result(w, cpu = []) {
  const tab = w.list.filter(b => !cpu.includes(b.id)).map(({ id, f, tm, hp, out, k, rolls, throws, side, falls }) =>
    ({ id, f, tm, hp, out, k, rolls, throws, side, falls, score:k, idle:!w.b[id].played && !throws && !k }));
  tab.sort((a, b) => w.team ? w.sc[b.tm] - w.sc[a.tm] : b.score - a.score);
  return Object.assign(tab, { sc: w.team ? w.sc.map((_,i)=>tab.reduce((n,b)=>n+(b.tm===i ? b.k : 0),0)) : w.sc.slice() });
}
// 保留舊快照索引，倒地剩餘秒數附在尾端。
export function snap(w) {
  const e = w.ev; w.ev = [];
  return { hurry:w.hurry ?? undefined, rd: w.rd, l: round(Math.max(0,w.left)), sc: w.sc.slice(), ph: w.phase, last: w.last, e,
    b: w.list.map(b => {
      const row = [b.id, round(b.x), round(b.y), round(b.a), b.hp, b.ball, b.away, 0, b.k, b.f, b.tm, b.n, b.n ? round(b.nt) : 0,
        0, 0, b.tag || 0, 0, 0, 0, 0, 0, round(b.safe), b.home];
      if (b.down) row.push(0,0,0,round(b.down));
      return row;
    }),
    air: w.shots.map(s => [s.i, s.o, s.k, round(s.x), round(s.y), round(s.vx), round(s.vy), round(s.d), round(s.range), 0]),
    floor: w.floor.map(c => [c.i, c.k, round(c.x), round(c.y), round(c.wait), c.shot, c.age>=1 ? 1 : round(c.age)]) };
}

export function bot(w,id,dt,pre=false) {
  const b=w.b[id];
  if (b) b.auto=w.t;
  if (pre || !b || !active(b) || w.phase!=="play") return;
  if ((b.th-=dt)>0) return;
  const rnd=w.rnd;
  // 單挑每場反應快慢有別，輪流模式維持同難度。
  b.pace ??= w.list.length===2 && !w.turn ? .10+rnd()*.26 :
    w.list.length<4 ? .23 : w.list.length<8 ? .26 : .28;
  b.th=b.pace+rnd()*.10;
  let foe, dist=Infinity;
  for (const p of w.list) {
    if (p.tm===b.tm || !active(p) || p.safe) continue;
    const d=(p.x-b.x)**2+(p.y-b.y)**2;
    if (!foe || p.k>foe.k || p.k===foe.k && d<dist) { foe=p; dist=d; }
  }
  let a=foe ? aim(b,foe) : b.a;
  if (b.ball && foe && w.t>=3 && w.t-b.picked>.15) {
    const lead=Math.min(.35,Math.max(0,Math.sqrt(dist)-29-R-RAD)/THROW)*(.45+rnd()*.45);
    const x=clamp(foe.x+foe.vx*lead,LANE+R,W-LANE-R);
    const y=clamp(foe.y+foe.vy*lead,118,H-82);
    input(w,id,{k:"f",a:Math.atan2(y-b.y,x-b.x),u:true});
  }
  if (!b.ball && w.floor.length) {
    let goal, best=Infinity;
    for (const c of w.floor) {
      const d=touch(b,c.x,c.y);
      if (d<best) { best=d; goal=c; }
    }
    a=Math.atan2(goal.y-FOOT-b.y,goal.x-b.x);
  } else if (dist<300*300) {
    if (w.t>=b.turn) { b.turn=w.t+.7; b.sign=rnd()<.5 ? -1 : 1; }
    a+=b.sign*Math.PI/2;
  }
  if (!b.safe) for (const s of w.shots) if (s.tm!==b.tm) {
    const x=b.x-s.x,y=b.y-s.y,along=(x*s.vx+y*s.vy)/THROW,side=(y*s.vx-x*s.vy)/THROW;
    if (along>50 && along<280 && Math.abs(side)<65 && rnd()<.80) {
      a=Math.atan2(s.vy,s.vx)+Math.sign(side || 1)*Math.PI/2;
      break;
    }
  }
  setInput(w,id,Math.cos(a),Math.sin(a));
}
