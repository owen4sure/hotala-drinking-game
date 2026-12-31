// 杯心座標，往右是 +x，往吧台盡頭是 +y。
export const HALF = 210, R = 16, LEN = 1000, ZONES = [450, 660, 870];
export const LIMIT = 175, MAX = 1120, DECEL = 500, AIM = 5000;
const DT = 1 / 120, D = R * 2;
export function points(y) { return y > LEN ? 0 : y >= ZONES[2] ? 3 : y >= ZONES[1] ? 2 : y >= ZONES[0] ? 1 : 0; }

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
  const body=(q,x,y,vx,vy)=>({id:q.id,x,y,vx,vy,fallen:false,by:null});
  const b=cups.map(c=>body(c,c.x,c.y,0,0)), events=[];
  if (Array.isArray(shot)) for (const q of shot) b.push(body(q,q.x,q.y,q.vx,q.vy));
  else {
    const x = startX(cups, shot.x);
    b.push(body(shot,x,shot.y || startY(cups,x),shot.vx,shot.vy));
  }
  let steps = 0, moving = true;
  const pairs=[];
  let until=0;
  const edge = (c, i) => {
    // 消掉剛好停在邊線上的浮點尾差。
    if (c.y > LEN && c.y < LEN + 1e-9) c.y = LEN;
    if (c.x > HALF && c.x < HALF + 1e-9) c.x = HALF;
    if (c.x < -HALF && c.x > -HALF - 1e-9) c.x = -HALF;
    if (c.x < -HALF || c.x > HALF || c.y > LEN || c.y < -125) {
      c.fallen = true; c.vx = c.vy = 0;
      events.push({ type: "fall", step: steps, i, by:c.by || c.id, x: c.x, y: c.y });
    }
  };
  if (Array.isArray(shot)) for (let i=cups.length;i<b.length;i++) edge(b[i],i);
  frame?.(b, 0);
  while (moving && steps < 1200) {
    // 摩擦只會減速，兩杯八步內都到不了彼此的位置就先略過。撞擊後重列。
    if (steps>=until) {
      until=steps+8; pairs.length=0;
      for (let i=0;i<b.length;i++) {
        const a=b[i];
        if (a.fallen) continue;
        for (let j=i+1;j<b.length;j++) {
          const c=b[j];
          if (c.fallen || (!a.vx && !a.vy && !c.vx && !c.vy)) continue;
          if (Math.abs(a.y-c.y)>D+(Math.abs(a.vy)+Math.abs(c.vy))*DT*8) continue;
          if (Math.abs(a.x-c.x)>D+(Math.abs(a.vx)+Math.abs(c.vx))*DT*8) continue;
          pairs.push(a,c);
        }
      }
    }
    steps++; moving = false;
    for (let i = 0; i < b.length; i++) {
      const c=b[i];
      if (!c.vx && !c.vy) continue;
      const v=Math.sqrt(c.vx*c.vx+c.vy*c.vy);
      const dt = v < DECEL * DT ? v / DECEL : DT, k = v <= DECEL * DT ? 0 : 1 - DECEL * DT / v;
      c.x += c.vx * (1 + k) * dt / 2; c.y += c.vy * (1 + k) * dt / 2;
      c.vx *= k; c.vy *= k;
      edge(c, i);
      if (c.vx || c.vy) moving=true;
    }
    let contact=steps===1;
    for (let m=0;!contact && m<pairs.length;m+=2) {
      const a=pairs[m], c=pairs[m+1];
      if (a.fallen || c.fallen) continue;
      const dx=c.x-a.x, dy=c.y-a.y;
      contact=dx*dx+dy*dy<D*D;
    }
    if (contact) until=steps;
    // 等質量，沿碰撞法線交換動量。
    for (let pass = 0; contact && pass < 2048; pass++) {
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
            // 法線上收到對方的推力才記名，擦邊不搶走先前的撞擊。
            if (impulse > 0) {
              if (a.vx*nx+a.vy*ny < 0) a.by = c.id;
              if (c.vx*nx+c.vy*ny > 0) c.by = a.id;
            }
            events.push({ type: "hit", step: steps, i, j, x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 });
          }
          edge(a, i); edge(c, j); if (a.fallen) break;
        }
      }
      if (!overlap) break;
    }
    if (contact) {
      moving=false;
      for (const c of b) if (c.vx || c.vy) { moving = true; break; }
    }
    frame?.(b, steps);
  }
  return { bodies:b, cups: b.filter(c => !c.fallen).map(({ id, x, y }) => ({ id, x, y })), steps, events };
}

export function duration(steps, knocked) {
  return Math.min(690, Math.max(390, steps * 3)) + (knocked ? freeze : 0);
}

// 反投影手指到桌面，方向和距離都用桌面單位。
export function projection(cx, y0, end, w, depth) {
  const scale = y => 1 / (1 + depth * y / LEN);
  return { scale, X: (x,y) => cx + w * x / HALF * scale(y),
    Y: y => y0 - (y0 - end) * (1 + depth) * y / LEN * scale(y),
    radius: y => w * R / HALF * scale(y),
    desk(a,b) {
      const t = (y0 - b) / (y0 - end), y = LEN * t / (1 + depth - depth * t);
      return [(a - cx) * HALF / (w * scale(y)), y];
    }
  };
}
export const cupsPer = () => 3;
export const aimTime = () => AIM;
export const freeze = 400, resultTime = 1000;
export const rollTime = (g, steps, falls) => duration(steps, falls > 0) + resultTime + Math.min(1800, Math.floor(falls / 2) * 400);
export const lane = g => g.starts[g.k % g.order.length][0];
export const origin = g => g.starts[g.k % g.order.length][1];

function setup(T, g, round, cups) {
  const n = g.order.length, starts = [];
  const shift = (g.seed % n + round * Math.max(1,Math.floor(n*.4))) % n;
  const depth = ((Math.floor(g.seed / n) + round) % 3) * 170;
  // 雙人換邊也換寬度，不能每輪直推掃掉對方上一杯。
  const width=n===2 ? [220,304,388][(Math.floor(g.seed/6)+round)%3] : n===3 ? 300 : 374;
  for (let i=0;i<n;i++) {
    const x = Math.round((((i+shift)%n)/(n-1)-.5) * width);
    let y = depth;
    while (cups.some(c=>(c.x-x)**2+(c.y-y)**2<D*D)) {
      if (y-D>=0 || y>depth) y+=y>depth ? D : -D;
      else y=depth+D;
    }
    starts.push([x,y]);
  }
  const readyMs = T.local ? 0 : 1000;
  return { ph:"aim", k:round*n, cups, starts, t:g.order.find(id=>T.active(id)), v:{},
    readyMs, waitCup:T.local, due:T.local ? 0 : T.now()+readyMs+AIM };
}

// 用杯底的接觸點限制拖曳，不讓手指把杯子搬過障礙。
export function held(g,x,y,[a,b]=[lane(g),origin(g)]) {
  const dx=x-a, dy=y-b, d=dx*dx+dy*dy;
  // 越過桌沿仍算掉桌，不能把長推硬停在紅區。
  let t=Math.min(1,dy>0 ? (LEN+1-b)/dy : dy<0 ? (-126-b)/dy : 1,dx ? (HALF+1-Math.sign(dx)*a)/Math.abs(dx) : 1);
  for (const c of g.cups) {
    const u=c.x-a, v=c.y-b, dot=u*dx+v*dy, disc=D*D*d-(u*dy-v*dx)**2;
    if (dot>0 && disc>=0) t=Math.min(t,Math.max(0,(dot-Math.sqrt(disc))/d));
  }
  return [a+dx*t,b+dy*t];
}

// 手指繞過杯子時，杯子照走過的路跟，不能改從起點拉直線穿進人堆。
const near=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<.001;
export function steer(g,way,x,y) {
  const c=[Math.max(-HALF-1,Math.min(HALF+1,x)),Math.max(-126,Math.min(LEN+1,y))];
  const start=[lane(g),origin(g)], via=way?.via || [], at=way?.at || start;
  for (let i=0;i<=via.length;i++) {
    if (near(held(g,...c,i ? via[i-1] : start),c)) return {via:via.slice(0,i),at:c,goal:c};
  }
  const next=held(g,...c,at), last=via[via.length-1] || start;
  const turn=via.length<20 && !near(next,at) && !near(at,last);
  const list=turn ? [...via,at] : via, from=turn ? at : last, end=held(g,...c,from);
  // 被擋住時留在原位，送出的終點也留在推得到這裡的那一點。
  if (turn || near(end,next)) return {via:list,at:end,goal:c};
  return {via,at,goal:way?.goal || c};
}
// 裁判照同一條路重走，每一段都會被杯子擋下。
function route(g,v) {
  const path=[[lane(g),origin(g)]], via=v[7] || [];
  for (let i=0;i<via.length;i+=2) {
    const q=[via[i],via[i+1]], p=held(g,...q,path[path.length-1]);
    path.push(near(p,q) ? q : p);
  }
  path.push(held(g,v[5],v[6],path[path.length-1]));
  return path;
}
function back(path,t) {
  const size=path.slice(1).map((p,i)=>Math.hypot(p[0]-path[i][0],p[1]-path[i][1]));
  let left=t*size.reduce((a,b)=>a+b,0);
  for (let i=0;i<size.length;i++) {
    if (left<size[i]) {
      const k=left/size[i], p=path[i], q=path[i+1];
      return [...path.slice(0,i+1),[p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k]];
    }
    left-=size[i];
  }
  return path;
}

export function flick(g,x,y,vx,vy) {
  if (y<=origin(g)) return null;
  const k=Math.min(1,MAX/(Math.hypot(vx,vy)||1));
  return [lane(g),vx*k,vy*k,"flick",g.k,x,y];
}

function hand(g,id) {
  return {...g,t:id,k:g.k-g.k%g.order.length+g.order.indexOf(id)};
}

// 同時放手的位置若相交，先將雙方退到接觸處，與封包順序無關。
function launches(g) {
  const shots=[], paths=[];
  for (const id of g.order) {
    const v=g.v[id];
    if (!v) continue;
    const path=route(hand(g,id),v), [x,y]=path[path.length-1];
    paths.push(path); shots.push({ id,x,y,vx:v[1],vy:v[2] });
  }
  for (let pass=0;pass<shots.length;pass++) {
    let changed=false;
    for (let i=0;i<shots.length;i++) for (let j=i+1;j<shots.length;j++) {
      const a=shots[i], b=shots[j];
      if ((a.x-b.x)**2+(a.y-b.y)**2>=D*D-1e-7) continue;
      let lo=0, hi=1;
      for (let m=0;m<26;m++) {
        const t=(lo+hi)/2;
        const p=back(paths[i],t).pop(), q=back(paths[j],t).pop();
        if ((p[0]-q[0])**2+(p[1]-q[1])**2<D*D) hi=t;
        else lo=t;
      }
      paths[i]=back(paths[i],lo); paths[j]=back(paths[j],lo);
      [a.x,a.y]=paths[i][paths[i].length-1]; [b.x,b.y]=paths[j][paths[j].length-1];
      changed=true;
    }
    if (!changed) break;
  }
  return shots;
}

function playRound(T,g) {
  const shots=launches(g);
  if (!shots.length) return advance(T,g);
  const r=sim(g.cups,shots), round=Math.floor(g.k/g.order.length);
  const records=shots.map((q,i)=>{
    (g.played ||= {})[q.id]=1;
    const c=r.bodies[g.cups.length+i];
    return { k:round*g.order.length+g.order.indexOf(q.id),id:q.id,round,score:c.fallen?0:points(c.y),out:!!c.fallen,drops:[] };
  });
  const drops=[];
  for (const e of r.events) if (e.type==="fall") {
    const id=r.bodies[e.i].id, by=e.by, lost=g.cups[e.i]?points(g.cups[e.i].y):0;
    (g.fall ||= {})[id]=(g.fall[id]||0)+1;
    const drop={by,id,lost,minus:+(id!==by),old:e.i<g.cups.length,step:e.step};
    drops.push(drop);
    const record=records.find(q=>q.id===by);
    if (record) record.drops.push(drop);
    if (id===by) continue;
    (g.ko ||= {})[by]=(g.ko[by]||0)+1;
    (g.hits ||= []).push({ k:g.k,round,step:e.step,by,id,minus: 1, plus: 0,lost });
  }
  const ms=rollTime(g,r.steps,drops.length);
  g.book=[...(g.book||[]),...records];
  g.log=[...(g.log||[]),...drops.map(q=>({...q,round}))];
  T.go({ph:"roll",shots,shot:shots[0],v:{},next:r.cups,duration:ms,due:T.now()+ms});
}
export function slideScores(g, cups=g.cups) {
  const tab = g.order.map(id => {
    let [n, best] = g.bank?.[id] || [0, 0];
    for (const c of cups) if (c.id === id) { const v = points(c.y); n += v; if (v > best) best = v; }
    return { id, n, idle: !g.played?.[id], best, bonus: (g.hits || []).reduce((v, h) => v + (h.by === id ? h.plus : 0), 0), ko: g.ko?.[id] || 0, fall: g.fall?.[id] || 0 };
  });
  return tab.sort((a, b) => a.idle - b.idle || b.n - a.n);
}

function advance(T,g) {
  const cups=(g.next||g.cups).filter(c=>T.P(c.id)), n=g.order.length;
  if (g.ph==="roll") for (const h of g.hits||[]) if (h.k===g.k) {
    const [score,best]=g.bank?.[h.id]||[0,0];
    g.bank={...g.bank,[h.id]:[score-h.minus,best]};
  }
  delete g.next; delete g.shot; delete g.shots; delete g.duration; delete g.roar;
  const round=Math.floor(g.k/n)+1;
  if (round<g.per && g.order.some(id=>T.active(id))) return T.go(setup(T,g,round,cups));
  g.v={};
  slide.finishScore(T,g,cups);
}
function pass(T,g) {
  for (let k=g.k+1;k%g.order.length;k++) {
    const t=g.order[k%g.order.length];
    if (T.active(t)) return T.go({k,t,waitCup:true,due:0});
  }
  playRound(T,g);
}

export const slide = {
  judged:true, cupsPer,
  finishScore(T,g,cups=g.next || g.cups) {
    const tab=slideScores(g,cups), points=Object.fromEntries(tab.map(b=>[b.id,b.n]));
    const idle=tab.filter(p=>p.idle).map(p=>p.id);
    const team=g.A && [g.A,g.B].map(l=>l.reduce((n,id)=>n+points[id],0)/l.length);
    T.judge(points,"滑酒杯分數最低",{tab,cups,...(team && {avg:team,display:team.map(n=>+n.toFixed(2))})},{team,idle});
  },
  n: "滑酒杯", passMax: 4, f: "arcade", cv: 1, min: 2, mins: 1, unit:"分",
  d:"每人三杯，杯底停紅區拿三分", wide:true,
  tm:[0,"rand","pick"], o:["個人賽","隨機分隊","自己選隊"],
  teamGoal:"杯底紅區三分，被撞掉再扣一分",
  teamRule:"比隊平均，輸的整隊各喝一口",
  lead:3,
  how:["按住杯子往前推，放手越快滑越遠","杯底紅區三分，被撞掉再扣一分","三輪總分最低各喝一口"],
  start(T,prev={}) {
    const order=T.shuf(T.ids), first=order.indexOf(prev.order?.[1]);
    if (first>0) [order[0],order[first]]=[order[first],order[0]];
    if (T.S?.idleUntil) T.S.idleUntil=Math.min(T.S.idleUntil,T.now()+15000);
    const g={order,batch:true,per:cupsPer(),seed:T.rnd(1e9),...T.split()};
    return {...g,...setup(T,g,0,[])};
  },
  hide(g,id,T) {
    if (g.ph==="aim" && !T.local && g.order.includes(id)) {
      g.k=hand(g,id).k; g.t=id; g.sent=!!g.v[id];
      if (g.sent && Array.isArray(g.v[id])) g.mine=route(g,g.v[id]).pop();
    }
    g.v={};
  },
  act(T,g,p,a,v) {
    if (g.waitCup) {
      if (a==="cupReady" && p===g.t) T.go({waitCup:false,due:T.now()+AIM});
      return;
    }
    if (g.ph!=="aim" || a!=="throw" || !T.on(p) || T.now()<g.since+g.readyMs || T.now()>=g.due) return;
    if (!Array.isArray(v) || !g.order.includes(p) || g.v[p] || T.local && p!==g.t) return;
    const h=hand(g,p), [x,vx,vy,kind,k,u,w,via]=v;
    if (![x,vx,vy].every(Number.isFinite) || vx*vx+vy*vy>MAX*MAX+1e-8) return;
    if (v.length===3) {
      if (Math.abs(x)>LIMIT || vy<200 || Math.abs(vx)>vy*.5+1e-8) return;
      v=[lane(h),vx,vy,"flick",h.k,lane(h),origin(h)];
    } else if (v.length!==7 && !(v.length===8 && Array.isArray(via) && via.length<=40 && via.length%2===0 &&
      via.every(q=>Number.isFinite(q) && Math.abs(q)<=2000)) || kind!=="flick" || k!==h.k || x!==lane(h) ||
      !Number.isFinite(u) || !Number.isFinite(w) || Math.abs(u)>2000 || w>4000 || w<=origin(h)) return;
    g.v[p]=v;
    if (T.local) return pass(T,g);
    if (g.order.every(id=>g.v[id] || !T.active(id))) playRound(T,g);
  },
  tick(T,g) {
    if (g.ph==="aim") return T.local ? pass(T,g) : playRound(T,g);
    if (g.ph==="roll") advance(T,g);
  },
  gone(T,g,id) {
    if (g.ph==="roll") { if (g.t===id) g.t=null; return; }
    if (g.t===id && T.local) return pass(T,g);
    if (g.t===id) g.t=g.order.find(p=>p!==id && T.active(p));
    if (!T.P(id)) g.cups=g.cups.filter(c=>c.id!==id);
  },
  bot(T,g,id) {
    if (g.ph!=="aim" || g.waitCup || !g.order.includes(id) || g.v[id] || T.local && id!==g.t) return null;
    const h=hand(g,id), x=lane(h), y=origin(h);
    const open=g.cups.filter(c=>c.id!==id && c.y>=660 && (!g.A || g.A.includes(id)!==g.A.includes(c.id)));
    const target=open.length && !T.rnd(5) && T.pick(open);
    const dx=target ? target.x-x+T.rnd(33)-16 : T.rnd(241)-120-x*.68;
    const error=g.order.length===2 ? 300 : 280;
    const dy=(target ? target.y : 900+T.rnd(2*error+1)-error)-y;
    const d=Math.hypot(dx,dy), reach=target ? d+350 : d;
    const k=Math.sqrt(2*DECEL*(reach-200))/d;
    return ["throw",flick(h,x+dx*200/d,y+dy*200/d,dx*k,dy*k),g.readyMs+530+T.rnd(450)];
  },
};
