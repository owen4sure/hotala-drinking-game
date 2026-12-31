import { teamName } from "../shared/engine.js";
// 滑酒杯。桌面以杯心投影，手機和電視都從出手者這一端看。
import { sim, points, HALF, LEN, R, ZONES, origin, lane, projection, flick, steer, duration, AIM } from "../shared/slide.js";
import { headName, nameWidth, BODY, clamp, rng, sprite, put, rr, ell, lg, rg, txt, bottleS } from "./fx.js";
import { sfx, buzz } from "./audio.js";

const INK = "#2a1610", GOLD = "#ffce38", PAPER = "#fff3dc", RED = "#cb2419";
const colors = ["#ed3f28", "#247aba", "#159463", "#ed9713", "#ba4054", "#118e95", "#9c562a", "#49589d", "#8a9925", "#d35b24", "#208657", "#565b60"];
const bold = { f: BODY, w: 900 };
function ink(x, w = 2, c = INK) { x.lineJoin = x.lineCap = "round"; x.strokeStyle = c; x.lineWidth = w; x.stroke(); }
function fill(x, c, w = 0) { x.fillStyle = c; x.fill(); if (w) ink(x, w); }
function box(x, a, b, w, h, r, c, stroke) { rr(x, a, b, w, h, r); fill(x, c, stroke); }
function oval(x, a, b, w, h, c, stroke) { ell(x, a, b, w, h); fill(x, c, stroke); }
function line(x, a, b, c, d, w, color) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); ink(x, w, color); }

export function layout(W, H, n, tv) {
  const wide = W > H, small = H < 480, left = wide ? clamp(W * .26, 160, 300) : 0;
  const rows = wide ? n : Math.ceil(n / 2), foot = tv ? Math.max(78, H * .15) : 40;
  const row = wide ? Math.min(small ? 39 : 54, (H - 70 - foot) / rows) : clamp(H * .04, 23, 32);
  const board = wide ? 64 : H - foot - rows * row - 8;
  const y0 = wide ? H - 47 : board - 38;
  const end = small ? Math.max(73,H-287) : clamp(H * .16, 120, 148), w = Math.min((W - left) * .37, (y0 - end) * 1.16), cx = left + (W - left) / 2;
  const depth = 0;
  return { W, H, tv: tv && W >= 900, wide, small, left, row, board, y0, end, w, cx,
    ...projection(cx,y0,end,w,depth) };
}

const lantern = () => sprite("slideLamp", 108, 146, x => {
  line(x, 0, -72, 0, 62, 3, INK);
  for (let i = -3; i <= 3; i++) line(x, i, 40, i * 2, 65, 2, i % 2 ? "#e5331d" : "#ffac25");
  box(x, -17, -51, 34, 94, 4, INK);
  box(x, -14, -48, 28, 88, 3, GOLD);
  oval(x, 0, -4, 40, 43, rg(x, -7, -12, 3, 49, "#ffbf4a", "#fa4c1c", "#a30e0a"), 3);
  for (let j = -3; j <= 3; j++) {
    const y = j * 10 - 4, w = Math.sqrt(1 - (j / 4.3) ** 2) * 39;
    x.beginPath(); x.moveTo(-w, y); x.quadraticCurveTo(0, y + 8, w, y); ink(x, 1.8, "#80150d88");
  }
  txt(x, "酒", 0, -2, 41, PAPER, { o: "#8f1b0f", lw: 3 });
});

// 木板、磨損的漆、包邊和店景只在尺寸變動時重畫，避免每次轉向都留下整張圖。
function bar(l) {
  const { W, H, X, Y, w, cx, end, y0, small, wide } = l, rand = rng(711);
  const cv = document.createElement("canvas"), d = Math.min(2, devicePixelRatio || 1, 1600 / W);
  cv.width = Math.ceil(W * d); cv.height = Math.ceil(H * d);
  const x = cv.getContext("2d"); x.scale(d, d);
  x.fillStyle = lg(x, 0, 0, 0, H, "#210e0b", "#612617", "#210e09", "#130907"); x.fillRect(0, 0, W, H);
  for (let i = 0; i < W; i += 27) line(x, i, 0, i, H, 6, "#1d0b08aa");
  for (let j = 0; j < 3; j++) {
    const y = end - 4 + j * (small ? 64 : 94);
    for (let i = 0; i < W; i += 21 + rand() * 12) put(x, bottleS(rand() > .46 ? "#395236" : "#983920"), i, y - 24, .6 + rand() * .32, 0, .6);
    box(x, 0, y, W, 14, 2, "#431d12", 3); line(x, 0, y, W, y, 2, "#ac6034");
  }
  for (const s of [-1, 1]) {
    const a = cx + s * w * 1.06, b = end * .46, k = Math.min(end / 158, w / 290);
    oval(x, a, b, 112 * k, 112 * k, rg(x, a, b, 1, 112 * k, "#ff962eb0", "#f2521e00"));
    put(x, lantern(), a, b, k, .06 * s);
  }
  const near = -380;
  function plank(a, b, lo, hi, color) {
    x.beginPath(); x.moveTo(X(a, lo), Y(lo)); x.lineTo(X(a, hi), Y(hi)); x.lineTo(X(b, hi), Y(hi)); x.lineTo(X(b, lo), Y(lo)); x.closePath(); fill(x, color);
  }
  plank(-HALF - 22, HALF + 22, near, LEN, INK);
  for (let i = 0; i < 7; i++) {
    const a = i * 60 - HALF;
    plank(a, a + 60, near, LEN, lg(x, 0, end, 0, y0 + 80, "#783517", i % 2 ? "#b05a28" : "#c16d34", i % 2 ? "#dc914b" : "#e9a257", "#8d431d"));
    line(x, X(a, near), Y(near), X(a, LEN), end, 2, "#642508a0");
    line(x, X(a + 2, near), Y(near), X(a + 2, LEN), end, 1, "#ffd78199");
    for (let j = 0; j < 78; j++) {
      const b = a + 3 + rand() * 54, u = near + rand() * 1160, v = Math.min(LEN, u + 24 + rand() * 370);
      x.beginPath(); x.moveTo(X(b, u), Y(u));
      x.bezierCurveTo(X(b + 4, u), Y(u + (v - u) * .35), X(b - 6, v), Y(v - (v - u) * .36), X(b, v), Y(v));
      ink(x, .4 + rand() * 1.4, j % 4 ? "#5c210f30" : "#ffefa744");
    }
    const v = 50 + rand() * 440;
    for (let j = 1; j <= 3; j++) { ell(x, X(a + 30, v), Y(v), j * w * .009, j * 5, .07 * (i - 3)); ink(x, 1, "#5f230d55"); }
  }
  // 壓在木板上的烙印
  x.save(); x.translate(cx, Y(252)); x.scale(small ? .68 : 1, small ? .52 : .83);
  x.globalAlpha = .28;
  for (const r of [42, 37]) { ell(x, 0, 0, r, r); ink(x, 2.6, "#622210"); }
  txt(x, "乾", 0, 2, 47, "#622210", bold);
  for (const s of [-1, 1]) {
    for (let j = -1; j <= 1; j++) line(x, s * 48, j * 8, s * (j ? 70 : 86), j * 9, 3, "#622210");
  }
  x.restore();
  for (let i = 0; i < 3; i++) {
    const lo = ZONES[i], hi = ZONES[i + 1] || LEN, a = Y(hi), b = Y(lo), mid = (a + b) / 2;
    plank(-HALF, HALF, lo, hi, ["#125844cb", "#ffbe22ce", "#cb2113e8"][i]);
    for (let j = 0; j < 82; j++) {
      const t = lo + rand() * (hi - lo), u = (rand() - .5) * 400;
      line(x, X(u, t), Y(t), X(u, t + 4), Y(t + 4), rand() * 2 + .3, "#f7ba673d");
    }
    for (const y of [lo, hi]) line(x, X(-HALF, y), Y(y), X(HALF, y), Y(y), 2, PAPER);
    const size = Math.min(b - a - 2, wide ? 26 : 25, (W - l.left) / 2 - w * l.scale(lo) - 13);
    for (const s of [-1, 1]) {
      const px = X(s * HALF, (lo + hi) / 2) + s * (wide ? Math.min(47,(W-l.left)/2-w-12) : 22);
      txt(x, i + 1, px, mid + 1, size, i === 1 ? GOLD : PAPER, { ...bold, o: "#44170a", lw: size * .14 });
    }
  }
  for (const s of [-1, 1]) {
    const side = s * HALF;
    for (const [u, thick, c] of [[11, 15, INK], [10, 11, "#915326"], [8, 7, "#ffc757"], [7, 2, "#fff9d9"], [1, 3, INK]]) {
      line(x, X(side + s * u, near), Y(near), X(side + s * u, LEN), end, thick, c);
    }
    for (let y = 0; y <= 1000; y += 125) oval(x, X(side + s * 9, y), Y(y), 2.5, 2, "#fff2b2", 1.3);
  }
  line(x, X(-HALF - 14, LEN), end - 3, X(HALF + 14, LEN), end - 3, 4, INK);
  line(x, X(-HALF, LEN), end, X(HALF, LEN), end, 2, GOLD);
  return cv;
}

const glass = () => sprite("slideGlass", 48, 64, x => {
  box(x, -18, -23, 36, 51, 7, lg(x, -17, 0, 17, 0, "#be5d12", GOLD, "#ffac15", "#bc4a09"), 3);
  box(x, -13, -16, 5, 37, 2, "#ffffe6bb"); box(x, 7, -16, 3, 33, 1, "#ffdc73");
  oval(x, 0, -21, 19, 8, PAPER, 3);
  oval(x, -3, -24, 10, 5, "#fffef1");
});
function type(x, s, a, b, h, max, color = PAPER, align = "center") {
  x.font = `900 ${h}px ${BODY}`; x.textBaseline = "middle"; x.textAlign = align;
  x.fillStyle = color; x.fillText(s, a, b, max);
}
function scores(x,l,roster,me,g,S) {
  const {W,left,wide,row,board}=l, w=wide ? left-14 : (W-21)/2;
  const h=row-3, f=Math.min(h*.65,w*.095);
  if (g.A) {
    const a=wide ? 52 : W/2-102, u=wide ? (left-55)/2 : 102;
    for (let i=0;i<2;i++) {
      const team=i?g.B:g.A;
      const avg=team.reduce((s,id)=>s+roster[g.order.indexOf(id)].n,0)/team.length;
      box(x,a+i*u,12,u-3,37,5,i?"#b82017":"#165588");
      type(x,teamName(S,i),a+(i+.5)*u-1,22,13,u-7);
      type(x,+avg.toFixed(2),a+(i+.5)*u-1,40,17,u-7,GOLD);
    }
  } else if (wide) type(x,"總分",left*.62,32,18,left-58,GOLD);
  for (let i=0;i<roster.length;i++) {
    const p=roster[i], active=p.id===me, a=7+(wide?0:i%2*(w+7)), b=board+(wide?i:i>>1)*row, y=b+h/2;
    box(x,a,b,w,h,6,active?GOLD:"#36190f");
    const r=Math.min(h*.4,w*.067);
    oval(x,a+r+5,y,r,r,p.color);
    type(x,p.seat,a+r+5,y+1,r*1.48,r*1.8);
    const X=a+2*r+10;
    type(x,p.name,X,y+1,f,w-(X-a)-32,active?INK:PAPER,"left");
    type(x,String(p.n).replace("-","−"),a+w-17,y+1,f*1.1,30,active?RED:GOLD);
  }
}

function header(x, l, name, seconds, color) {
  const { W, wide, small, cx, left } = l;
  const h = small ? 35 : 43, w = Math.min(W - left - (wide ? 144 : 122), h * 7), a = cx - w / 2, y = small ? 6 : 12;
  box(x, a, y + 4, w, h, 11, "#70140c", 3);
  box(x, a, y, w, h, 11, RED, 3);
  rr(x, a + 4, y + 4, w - 8, h - 8, 7); ink(x, 1.5, "#ffc158");

  const extra = seconds >= 0 ? h : 0;
  type(x, name, cx - extra * .45, y + h / 2 + 1, seconds === -2 ? h * .81 : h * .55, w - extra - 24, color);
  if (extra) {
    oval(x, a + w - h * .58, y + h / 2, h * .42, h * .42, "#36150b", 2);
    type(x, seconds, a + w - h * .58, y + h / 2 + 1, h * .46, h * .72, seconds <= 5 ? "#ff8b68" : GOLD);
  }
}

function smash(x,l,ev,t,calm) {
  const side = ev.y>LEN || ev.y<0 ? 0 : Math.sign(ev.x);
  const u = l.X(ev.x,ev.y), v = l.Y(ev.y);
  if (!calm) {
    const a=u+side*27*t, b=v-(side ? 0 : Math.sign(ev.y)*24*t)-14*Math.sin(t*Math.PI);
    if (t<.48) put(x,glass(),a,b-10,.55,5*t);
    else for (let j=0;j<12;j++) {
      const h=j*2.4, d=(t-.48)*(26+j*3);
      line(x,a+d*Math.cos(h),b+d*Math.sin(h),a+(d+6)*Math.cos(h),b+(d+6)*Math.sin(h),3,j%2?GOLD:PAPER);
    }
  }
}
export function slideTip(l,g,dx,dy) {
  const a=lane(g), b=origin(g);
  return l.desk(l.X(a,b)+dx,l.Y(b)+dy);
}

// 最近一小段用事件時間估速，停住再放手就不滑。
export function slideThrow(l,g,samples,way) {
  const end=samples[samples.length-1], first=samples[0];
  if (first.y-end.y<6) return null;
  const tip=way?.goal || slideTip(l,g,end.a-first.a,end.y-first.y);
  const shot=(...v)=>{ const q=flick(g,...tip,...v); return q && way?.via.length ? [...q,way.via.flat()] : q; };
  let last=end, i=samples.length-2;
  while (i>=0 && samples[i].a===last.a && samples[i].y===last.y) last=samples[i--];
  if (end.t-last.t>=70 || i<0) return shot(0,0);
  while (i>0 && last.t-samples[i].t<48 && samples[i].t-samples[i-1].t<85) i--;
  const q=samples[i], dt=Math.max(1,last.t-q.t);
  const k=550/dt;
  return shot((last.a-q.a)*HALF*(l.y0-l.end)/(l.w*LEN)*k,(q.y-last.y)*k);
}

// 手指離開玻璃的那一下會往旁邊滾，只留順著剛剛推的方向的部分。
export function slideLift(samples,up) {
  let n=samples.length;
  while (n>2 && up.t-samples[n-1].t<20) n--;
  const q=samples[n-1];
  let i=n-1;
  while (i>0 && q.t-samples[i].t<40) i--;
  const p=samples[i], dx=q.a-p.a, dy=q.y-p.y, d=Math.hypot(dx,dy);
  if (n<2 || d<6) return [...samples,up];
  const fix=s=>{
    const a=s.a-q.a, b=s.y-q.y, side=(a*dy-b*dx)/d;
    if (Math.abs(side)>10) return s;
    const k=Math.max(0,(a*dx+b*dy)/d);
    return {a:q.a+dx/d*k,y:q.y+dy/d*k,t:s.t};
  };
  return [...samples.slice(0,n),...samples.slice(n).map(fix),fix(up)];
}

function track(g,players,me,showAll) {
  const aim=g.ph==="aim", shots=aim ? g.order.flatMap((id,i)=>{
    if (id!==me && !showAll) return [];
    const [x,y]=g.starts[i];
    return [{x,y,id}];
  }) : g.shots;
  const bodies=[...g.cups,...shots].map((c,i)=>({
    p:players.get(c.id),x:c.x,y:c.y,old:i<g.cups.length?points(c.y):0,
    fresh:i>=g.cups.length,fall:Infinity,mine:c.id===me
  }));
  const cue=bodies.find(b=>b.fresh && b.p.id===me);
  if (aim) return {bodies,cue};
  const r=sim(g.cups,shots,(cups,step)=>{
    for (let i=0;i<cups.length;i++) {
      const c=cups[i], b=bodies[i];
      if (!b.path && c.x===b.x && c.y===b.y && !c.fallen) continue;
      if (!b.path) { b.first=step; b.path=[]; }
      if (b.fall!==Infinity) continue;
      b.path.push(c.x,c.y);
      if (c.fallen) b.fall=step;
    }
  });
  return {bodies,cue,steps:r.steps,events:r.events,event:0,falls:r.events.filter(q=>q.type==="fall")};
}

// 名牌從杯口往外找空位，固定杯底的白點與座號。
export function labels(l,list,cue,aim) {
  const used=[], size=l.tv?17:12, h=size+4, low=l.wide?l.H-44:l.board-14;
  const top=l.small?69:92;
  for (const b of list) {
    b.u=l.X(b.x,b.y); b.v=l.Y(b.y);
    const big=b===cue && aim;
    b.size=Math.max(4,Math.min(big?17:l.tv?16:10,(b.v-top)/2));
    used.push({a:b.u,y:b.v-b.size,w:Math.max(b.size*.85,l.radius(b.y)),h:b.size+4});
  }
  for (let i=0;i<list.length;i++) {
    const b=list[i];
    // 自己的杯子不縮，「你」才一直看得到。
    for (let j=i+1;j<list.length;j++) {
      const c=list[j];
      if (c.v-b.v>40) break;
      if (!c.mine && !(aim && c===cue) && Math.abs(c.u-b.u)<b.size+c.size && c.v-b.v<2*c.size+4) c.size=Math.max(3.5,(c.v-b.v-2)/2);
    }
  }
  for (const b of [...list.filter(q=>q.mine),...list.filter(q=>!q.mine)]) {
    const w=Math.min(list.length>22?(l.W-l.left)/12-2:Infinity,size*4.3,Math.max(16,b.p.len*size*.51+4));
    const a=clamp(b.u,l.left+w+4,l.W-w-4);
    let best=Infinity;
    for (let row=0;row<20;row++) {
      const y=b.v+(row%2 ? 17 : -2*b.size-h/2-3)+(row%2?1:-1)*(row>>1)*(h+1);
      if (y<top+h/2 || y>low || Math.abs(y-b.v)>=best) continue;
      for (let side=0;side<13;side++) {
        const u=clamp(a+Math.ceil(side/2)*(side%2?1:-1)*Math.max(20,w),l.left+w+4,l.W-w-4);
        const cost=Math.abs(u-b.u)+Math.abs(y-b.v)+(row%2?21:0);
        if (cost>=best || used.some(q=>Math.abs(q.a-u)<q.w+w+1 && Math.abs(q.y-y)<q.h+h/2)) continue;
        b.tag={a:u,y,w,h:h/2}; best=cost;
      }
    }
    if (best===Infinity) {
      for (let y=low;y>=top+h/2 && best===Infinity;y-=4) {
        for (let u=l.left+w+2;u<=l.W-w;u+=5) {
          if (used.some(q=>Math.abs(q.a-u)<q.w+w && Math.abs(q.y-y)<q.h+h/2)) continue;
          b.tag={a:u,y,w,h:h/2}; best=0; break;
        }
      }
    }
    if (best===Infinity) b.tag={a,y:clamp(b.v-28,top+h/2,low),w,h:h/2};
    used.push(b.tag);
    // 不拉線之後，排到別人杯子旁的名字會認錯人，寧可只留座號。
    const gap=q=>Math.hypot(q.u-b.tag.a,q.v-q.size-b.tag.y);
    b.tag.lost=!b.mine && list.some(q=>q!==b && gap(q)<gap(b));
  }
}

function draw(x,l,list,cue,aim,dirty) {
  if (dirty) labels(l,list,cue,aim);
  for (const b of [...list.filter(q=>!q.mine),...list.filter(q=>q.mine)]) {
    const {u,v,p,size}=b, mine=b.mine;
    oval(x,u,v,l.radius(b.y),R*(l.y0-l.end)/LEN,p.color);
    ink(x,mine?2.5:1,mine?GOLD:PAPER);
    put(x,glass(),u,v-size,size/31);
    oval(x,u,v-size,size*.76,size*.76,p.color);
    if (mine || size>=8) type(x,mine?"你":p.seat,u,v-size+1,Math.max(9,size*1.1),Math.max(11,size*1.4));
  }
  for (const b of list) oval(x,b.u,b.v,2.8,2.8,PAPER,1);
  for (const b of list) {
    const {a,y,w,h,lost}=b.tag, mine=b.mine;
    if (lost) continue;
    headName(x,b.p.name,a,y+1,h*2-4,mine?GOLD:PAPER,1,Math.min(1,w*2/nameWidth(b.p.name,h*2-4)));
  }
}

export function slide(e) {
  const calm=e.fx.calm, local=e.c.local, screen=e.sess.screen;
  const roster=e.g.order.map((id,i)=>{
    const color=e.g.A ? e.g.B.includes(id)?"#bc2318":"#195886" : colors[i];
    const name=e.c.raw(id);
    return {id,seat:i+1,name,len:[...name].length,color,n:0};
  });
  const players=new Map(roster.map(p=>[p.id,p]));
  const me=screen ? null : local ? e.g.t : e.me;
  let r,o,l,backdrop,drag,early,pending,list,dirty=true,frame=0;
  const pos=v=>{
    const rect=e.el.getBoundingClientRect();
    return {a:v.clientX-rect.left,y:v.clientY-rect.top,t:v.timeStamp};
  };
  const paused=()=>!!e.c.S.waitBack || !!e.c.S.resumeAt;
  const ready=()=>e.live() && e.sess.now()>=e.g.since+e.g.readyMs && !paused();
  const begin=(id,p)=>{
    drag={id,samples:[p],width:innerWidth,height:innerHeight};
    buzz(12); sfx("tap");
  };
  e.on("pointerdown",v=>{
    if (paused() || !o || !players.has(me) || v.button!==0 || drag || early || e.c.over) return;
    const p=pos(v);
    if (p.a<l.left-10 || p.y<l.end-12) return;
    v.preventDefault();
    try { e.el.setPointerCapture(v.pointerId); } catch {}
    if (e.g.r!==r || pending || !ready()) early={id:v.pointerId,p};
    else begin(v.pointerId,p);
  });
  const move=v=>{
    const p=pos(v);
    if (early?.id===v.pointerId) {
      if (ready() && !pending && e.g.r===r) { begin(early.id,early.p); early=null; }
      else early.p=p;
    }
    if (drag?.id!==v.pointerId || e.g.r!==r) return;
    const q=drag.samples[0];
    drag.samples.push(p);
    if (drag.samples.length>32) drag.samples.splice(1,1);
    drag.way=steer(e.g,drag.way,...slideTip(l,e.g,p.a-q.a,p.y-q.y));
    drag.tip=drag.way.at;
    dirty=true;
  };
  const cancel=v=>{
    if (early?.id===v.pointerId) early=null;
    if (drag?.id===v.pointerId) { drag=null; dirty=true; }
  };
  e.on("pointermove",move);
  e.on("pointercancel",cancel); e.on("lostpointercapture",cancel);
  e.on("pointerup",v=>{
    if (drag?.id===v.pointerId && drag.samples.length>1 && e.g.r===r) {
      // 抬手那幾像素只算時間，杯子留在最後看到的位置。
      const p=pos(v), q=drag.samples[drag.samples.length-1], samples=slideLift(drag.samples,p);
      if (Math.hypot(p.a-q.a,p.y-q.y)>10) move(v);
      drag.samples=samples;
    } else move(v);
    if (drag?.id!==v.pointerId || drag.width!==innerWidth || drag.height!==innerHeight ||
        !ready() || e.g.r!==r) return cancel(v);
    const vector=slideThrow(l,e.g,drag.samples,drag.way);
    if (!vector) return cancel(v);
    pending={tip:drag.tip,vector,retry:e.sess.now()+900}; drag=null; dirty=true;
    buzz(18); sfx("throw"); e.c.act("throw",vector);
  });
  return {step(x,dt,W,H) {
    if (!W || !H) return;
    if (l?.W!==W || l.H!==H) {
      drag=early=null; dirty=true;
      if (backdrop) backdrop.width=0;
      l=layout(W,H,roster.length,screen); backdrop=bar(l);
    }
    const g=e.g, aim=g.ph==="aim", now=e.sess.now(), ms=Math.max(0,now-g.since);
    const round=Math.floor(g.k/roster.length), mine=players.has(me);
    if (paused()) { drag=early=pending=null; dirty=true; }
    if (r!==g.r) {
      r=g.r; drag=pending=null; frame=0;
      o=track(g,players,me,screen || !mine);
      // 共用一支手機時，一起滑的畫面大家都在看，不能把最後一位叫成你。
      if (local && !aim) for (const b of o.bodies) b.mine=false;
      list=o.bodies.filter(b=>b.fall>0); dirty=true;
      if (!aim && ms<200) sfx("throw");
    }
    const {cue}=o;
    const sent=!!(g.sent || pending);
    const span=aim ? 0 : duration(o.steps,!!o.falls.length);
    const settled=!aim && ms>=span;
    const seconds=(g.readyMs+AIM-ms)/1000, prep=aim && ms<g.readyMs;
    const pace=aim ? 0 : duration(o.steps,false)/o.steps;
    let drops=[];
    if (aim) {
      if (early && ready() && !sent) { begin(early.id,early.p); early=null; }
      // 時差可能讓第一推早到，等一趟往返後只補送本輪未確認的原操作。
      if (pending && !local && !g.sent && now>=pending.retry && seconds>0 && ready()) {
        pending.retry=now+900;
        e.c.act("throw",pending.vector);
      }
      if (cue) [cue.x,cue.y]=drag?.tip || pending?.tip || g.mine || g.starts[g.order.indexOf(me)];
      if (!o.go && ready()) { o.go=true; sfx("ding"); buzz(20); }
    } else {
      // 先畫到接觸的那一步，掉桌另留碎杯時間。
      let f=settled ? o.steps : Math.min(o.steps,Math.floor(ms/pace));
      while (o.event<o.events.length && o.events[o.event].step<=f) {
        const ev=o.events[o.event++];
        if (!settled && ms<ev.step*pace+250) {
          if (ev.type==="hit" && !calm) o.flash={x:ev.x,y:ev.y,at:ms};
          sfx(ev.type==="fall"?"smash":"clink"); buzz(16);
          f=ev.step;
        }
      }
      if (f!==frame) {
        frame=f; dirty=true;
        for (const b of o.bodies) if (frame>=b.first && frame<b.fall) {
          const i=(frame-b.first)*2;
          b.x=b.path[i]; b.y=b.path[i+1];
        }
        list=o.bodies.filter(b=>frame<b.fall);
      }
      drops=(g.log||[]).filter(q=>q.round===round && q.step<=frame);
    }
    // 桌面靜止時只在秒數、報分或畫布解析度變動時重畫。
    const pageCount=Math.ceil(drops.length/(l.wide?2:1));
    const pageNo=settled ? Math.min(pageCount-1,Math.floor(Math.max(0,ms-300)*pageCount/(g.duration-300))) : 0;
    const glow=o.flash && ms-o.flash.at<165;
    const stamp=aim ? Math.ceil(seconds) : settled && !glow ? pageNo : null;
    if (!dirty && stamp!==null && o.stamp===stamp && o.sent===sent && o.over===e.c.over && o.px===e.el.width) return;
    o.stamp=stamp; o.sent=sent; o.over=e.c.over; o.px=e.el.width;
    x.drawImage(backdrop,0,0,W,H);
    if (!aim) for (const ev of o.falls) if (ev.step<=frame && ms-ev.step*pace<400)
      smash(x,l,ev,(ms-ev.step*pace)/400,calm);
    for (const p of roster) p.n=g.bank?.[p.id]?.[0]||0;
    for (const b of list) b.p.n+=settled ? points(b.y) : b.old;
    for (const q of drops) players.get(q.id).n-=q.minus;
    if (dirty) list.sort((a,b)=>b.y-a.y);
    draw(x,l,list,cue,aim,dirty); dirty=false;
    if (glow) {
      const u=l.X(o.flash.x,o.flash.y), v=l.Y(o.flash.y), t=(ms-o.flash.at)/165;
      for (let i=0;i<6;i++) {
        const dx=Math.cos(i*Math.PI/3+.3), dy=Math.sin(i*Math.PI/3+.3);
        line(x,u+dx*(3+14*t),v+dy*(3+14*t),u+dx*(11+8*t),v+dy*(11+8*t),2,i%2?GOLD:PAPER);
      }
    }
    scores(x,l,roster,me,g,e.c.S);
    e.feel?.clock(aim && !sent && !prep && mine ? seconds : 0);
    const count=aim && !sent && !paused();
    let title=aim ? sent?"已推好":prep?"準備":mine?"推你的杯子":"一起推杯" : "一起滑";
    if (settled) title=!mine?"本輪結束":!cue?"這輪沒推":frame>=cue.fall?"這杯掉桌":"這杯 "+points(cue.y)+" 分";
    if (!e.c.over) header(x,l,paused()?"等朋友回來":"第"+(round+1)+"輪　"+title,count?Math.max(0,Math.ceil(prep?(g.readyMs-ms)/1000:seconds)):-1,GOLD);
    const sub=mine?"剩 "+(3-round-+(sent||!aim))+" 杯":"共三輪";
    const info=sub+(g.A&&!e.c.S.only?"　比隊平均，輸的整隊喝":"　杯底白點計分");
    const y=l.small?57:76, w=Math.min(W-l.left-45,info.length*(l.tv?22:14)+28);
    box(x,l.cx-w/2,y-11,w,21,5,"#2d1109");
    type(x,info,l.cx,y,l.tv?20:14,w-12,PAPER);
    if (drops.length) {
      const limit=l.wide?2:1, index=pageNo*limit;
      const page=drops.slice(index,index+limit);
      const width=W/page.length;
      box(x,0,H-35,W,35,0,"#2d1109");
      for (let i=0;i<page.length;i++) {
        const q=page[i], by=players.get(q.by).name, who=players.get(q.id).name;
        const loss=q.lost+q.minus;
        const msg=(q.minus?by+" 撞掉 "+who:who+(q.old?" 撞掉自己的杯":" 自己滑出桌"))+(loss?"　總分 −"+loss+" 分":"　這杯 0 分");
        type(x,msg,width*(i+.5),H-17,l.tv?22:17,width-12,GOLD);
      }
    }
  },end(){ if (backdrop) backdrop.width=0; o=list=drag=early=pending=null; }};
}
