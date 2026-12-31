// 端酒不灑、老闆點菜。規則和電腦玩家共用 shared/mini.js。
import { newTray, trayTick, trayScore, trayFrame, trayHeld, readTray, newOrder, pickDish, orderStep, DISH } from "../shared/mini.js";
import { teamName } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
import { fitName, drawName, TAU, clamp, lerp, rng, sprite, put, rr, ell, lg, rg, txt, label, BODY, bottleS } from "./fx.js";
import { buzz, sfx } from "./audio.js";

const INK = "#2a1610", RED = "#d5261c", GOLD = "#ffcf33", PAPER = "#fff3dc", WHITE = "#fffdf4";
const outline = { o: INK }, body = { w: 900, f: BODY }, hintStyle = { ...body, o: INK };
function stroke(x, w, c = INK) { x.lineJoin = x.lineCap = "round"; x.lineWidth = w; x.strokeStyle = c; x.stroke(); }
function fill(x, c, w, edge) { x.fillStyle = c; x.fill(); if (w) stroke(x, w, edge); }
function oval(x, X, Y, a, b, c, w, edge, r) { ell(x, X, Y, a, b, r); fill(x, c, w, edge); }
function box(x, X, Y, a, b, r, c, w, edge) { rr(x, X - a / 2, Y - b / 2, a, b, r); fill(x, c, w, edge); }
function line(x, a, b, c, d, w, col) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); stroke(x, w, col); }

const wood = () => sprite("miniWood", 360, 184, x => {
  const r = rng(47);
  for (let j = 0; j < 4; j++) {
    const y = j * 46 - 92;
    x.fillStyle = lg(x, 0, y, 0, y + 46, "#8b4126", "#692914", "#4b1a0e", INK); x.fillRect(-180, y, 360, 46);
    for (let i = 0; i < 24; i++) {
      const a = r() * 400 - 240, b = y + 3 + r() * 38;
      x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + 30, b + r() * 8 - 4, a + 40 + r() * 90, b);
      stroke(x, r() * 1.8 + .6, i % 2 ? "#300b0650" : "#ffc08025");
    }
  }
}, 2);
function counter(x, W, H) {
  const tile = wood();
  for (let y = 0; y < H; y += tile.H) for (let a = 0; a < W; a += tile.W) put(x, tile, a + 180, y + 92);
  x.fillStyle = "#260a0544"; x.fillRect(0, 0, W, H);
}
function sign(x, X, Y, w, h, color = RED) {
  box(x, X, Y + 4, w, h, 12, "#62160e", 3);
  box(x, X, Y, w, h, 12, color, 3);
  rr(x, X - w / 2 + 5, Y - h / 2 + 5, w - 10, h - 10, 8); stroke(x, 1.5, "#ffc562");
}

// iOS 必須在使用者按下按鈕的當下呼叫，不能等下一格。
let permission, request;
let enabled = false;
export const tiltOn = () => enabled;
export async function askTilt() {
  if (enabled) return enabled = false;
  if (!window.DeviceOrientationEvent) return false;
  if (!window.DeviceOrientationEvent.requestPermission) return enabled = true;
  if (!request) {
    try {
      request = window.DeviceOrientationEvent.requestPermission().then(v => (permission = v) === "granted")
        .catch(() => { permission = "denied"; return false; });
    } catch { permission = "denied"; return false; }
  }
  return enabled = await request;
}
function controls(e) {
  const keys = {}, changes=[];
  let inputX=0,inputY=0;
  // 將觸控變化記在對應的物理步，補畫時不把新手勢套回過去。
  function sample() {
    if (e.me in e.g.v) return;
    // 倒數時先推著的手勢留到第一步，開打不用再動一下才算。
    if (!e.live()) { changes.length=0; changes.push({tick:0,x:dragX,y:dragY}); return; }
    const tick=Math.floor(e.elapsed()*100+1e-7);
    if (changes.length && changes[changes.length-1].tick===tick) changes.pop();
    changes.push({tick,x:dragX,y:dragY});
  }
  let zero, angle, last = -1, id, startX, startY, dragX = 0, dragY = 0, tx = 0, ty = 0;
  const sense = v => {
    if (!Number.isFinite(v.beta) || !Number.isFinite(v.gamma)) return;
    const a = window.screen.orientation?.angle ?? window.orientation ?? 0;
    if (!e.live() || !zero || angle !== a) {
      angle = a; zero = { x: v.gamma, y: v.beta };
    }
    const rad = angle * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad);
    const dx = v.gamma - zero.x, dy = (v.beta - zero.y + 540) % 360 - 180;
    tx = (dx * c + dy * s) / 15; ty = (dy * c - dx * s) / 15;
    last = performance.now();
  };
  const key = v => { if (v.code.startsWith("Arrow")) { v.preventDefault(); keys[v.code] = +(v.type === "keydown"); } };
  const reset = () => { id = null; dragX = dragY = 0; sample(); for (const k in keys) keys[k] = 0; };
  e.on("pointerdown", v => {
    if (id != null) return;
    id = v.pointerId; startX = v.clientX; startY = v.clientY;
    e.el.setPointerCapture?.(id);
  });
  e.on("pointermove", v => {
    if (id !== v.pointerId) return;
    // 推過頭時中心跟著拇指走，一回頭盤子就動。
    const dx = v.clientX - startX, dy = v.clientY - startY, d = Math.hypot(dx, dy);
    if (d > 58) { startX = v.clientX - dx * 58 / d; startY = v.clientY - dy * 58 / d; }
    dragX = (v.clientX - startX) / 58; dragY = (v.clientY - startY) / 58; sample();
  });
  const up = v => { if (id === v.pointerId) { id = null; dragX = dragY = 0; sample(); } };
  e.on("pointerup", up); e.on("pointercancel", up); e.on("lostpointercapture", up);
  if (enabled) addEventListener("deviceorientation", sense);
  addEventListener("keydown", key); addEventListener("keyup", key); addEventListener("blur", reset);
  return {
    x: 0, y: 0,
    read(tick) {
      while (changes.length && changes[0].tick<=tick) {
        const q=changes.shift();
        inputX=q.x; inputY=q.y;
      }
      const signal = last >= 0 && performance.now() - last < 700 && permission !== "denied";
      const dx = (keys.ArrowRight || 0) - (keys.ArrowLeft || 0), dy = (keys.ArrowDown || 0) - (keys.ArrowUp || 0);
      const tilt = signal && id == null && !dx && !dy && !dragX && !dragY;
      if(e.live() && Math.hypot(tilt?tx:inputX+dx,tilt?ty:inputY+dy)>.06) e.moved=true;
      this.x = tilt ? tx : inputX + dx; this.y = tilt ? ty : inputY + dy;
      this.tilt = tilt;
      this.origin = id == null ? null : [startX,startY];
    },
    end() { removeEventListener("deviceorientation", sense); removeEventListener("keydown", key); removeEventListener("keyup", key); removeEventListener("blur", reset); },
  };
}

// 圓托盤，黃銅包邊、拼木、烙印和防滑刻紋
const platter = () => sprite("miniTray", 420, 420, x => {
  const r = rng(128);
  oval(x, 0, 17, 193, 191, "#18070088");
  oval(x, 0, 9, 190, 190, lg(x, -190, 0, 190, 0, "#58240e", "#bc5824", "#712707"), 5);
  oval(x, 0, 0, 190, 190, lg(x, -120, -160, 130, 168, "#ffe89e", "#ba6323", "#ffe086", "#be5318"), 4);
  oval(x, 0, 0, 181, 181, "#8c3614", 2, "#fff1a8");
  oval(x, 0, 0, 168, 168, "#df8d46", 5, "#5c210b");
  x.save(); x.clip(); x.rotate(-.26);
  for (let j = -4; j <= 4; j++) {
    const y = j * 42 - 21;
    x.fillStyle = j % 2 ? "#e69c51" : "#edae63"; x.fillRect(-180, y, 360, 42);
    line(x, -180, y, 180, y, 1.7, "#b76531");
    line(x, -180, y + 2, 180, y + 2, 1, "#ffda8d");
    for (let i = 0; i < 21; i++) {
      const a = r() * 390 - 245, b = y + 4 + r() * 33;
      x.beginPath(); x.moveTo(a, b);
      x.bezierCurveTo(a + 36, b - 8 * r(), a + 68, b + r() * 8, a + 114, b);
      stroke(x, r() * 1.8 + .5, i % 2 ? "#99410d44" : "#fff2a848");
    }
    if (!(j % 3)) for (let i = 1; i < 5; i++) { ell(x, j ? j * 17 : -99, y + 18, i * 6, i * 1.6); stroke(x, 1.5, "#9c43133f"); }
  }
  x.restore();
  oval(x, 0, 0, 166, 166, rg(x, 0, 1, 94, 167, "#ffdd8100", "#88370019", "#6e240655"));
  for (let i = 0; i < 60; i++) {
    x.rotate(TAU / 60);
    if (i % 5) line(x, -3, -175, 3, -175, 2, "#ffcd6f");
    else oval(x, 0, -175, 4.2, 4.2, "#ffe298", 1.6, INK);
  }
  ell(x, 0, 0, 143, 143); x.setLineDash([7, 7]); stroke(x, 2, "#8e2f16a0"); x.setLineDash([]);
  ell(x, 0, 0, 54, 54); stroke(x, 4, "#87300d86");
  ell(x, 0, 0, 47, 47); stroke(x, 1.6, "#87300d86");
  txt(x, "乾", 0, 2, 72, "#87300d86");
}, 2.5);

const mug = () => sprite("miniMug", 104, 110, x => {
  x.beginPath(); x.arc(22, -3, 18, -1.5, 1.5); stroke(x, 16); stroke(x, 10, "#ffe39b"); stroke(x, 4, WHITE);
  x.beginPath(); x.moveTo(-34, -14); x.lineTo(-30, 22); x.bezierCurveTo(-28, 49, 28, 49, 30, 22); x.lineTo(34, -14);
  fill(x, lg(x, -32, 0, 32, 0, "#c46007", "#ffdb3b", "#ffb20e", "#d56002", "#fff190"), 4);
  x.beginPath(); x.ellipse(0, 20, 28, 17, 0, 0, Math.PI); stroke(x, 5, "#fff6c7");
  for (const a of [-23, -14, 4, 20]) line(x, a, 2, a * .92, 25 - Math.abs(a) / 4, 4, "#fffde285");
  for (let i = 0; i < 8; i++) oval(x, Math.sin(i * 11) * 20, 13 + i * 2, 1.2, 1.5, WHITE);
  oval(x, 0, -14, 34.5, 26, "#fff7d4", 4);
  oval(x, 0, -14, 30, 22, "#d96c08", 2, "#b75506");
});
const suds = () => sprite("miniSuds", 76, 60, x => {
  oval(x, 0, 0, 30, 21, "#fff1cd");
  const r = rng(19);
  for (let i = 0; i < 26; i++) {
    const a = i * TAU / 26, b = 3 + r() * 4;
    oval(x, Math.cos(a) * 26, Math.sin(a) * 17, b, b, WHITE);
  }
  oval(x, 3, 1, 16, 10, rg(x, -1, -3, 2, 16, "#ffe772", "#ffad0b"));
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24, b = 1 + r() * 3.6, dx = Math.cos(a) * 16, dy = Math.sin(a) * 11;
    oval(x, dx, dy, b, b, WHITE, .8, "#edbc6c");
  }
  oval(x, -16, 16, 5, 9, WHITE);
  oval(x, -8, 0, 2.2, 2, WHITE); oval(x, -2, -3, 1.6, 1.5, WHITE);
});
// 客人沿盤面投影後的半徑靠近，手碰到盤緣才施力。
function customer(x, dx, dy, remaining, calm) {
  const d=Math.hypot(dx,dy), u=dx/d, v=dy/d;
  const walk=calm ? 0 : Math.sin(remaining*.21);
  const r=d+27+Math.max(0,remaining)*.19;
  x.save(); x.translate(-u*r,-v*r);
  const a=1-Math.max(0,remaining)/690;
  x.scale(a,a);
  for(const side of [-1,1]) {
    oval(x,side*11,19+walk*side*6,9,5,INK);
  }
  box(x,0,5,42,32,12,"#247773",2,PAPER);
  line(x,-5,-6,0,6,3,PAPER); line(x,5,-6,0,6,3,PAPER);
  line(x,0,5,u*20,v*20,12,"#ffba7a");
  oval(x,u*21,v*21,7,7,"#ffd098",1,INK);
  x.translate(0,Math.abs(walk)*-4);
  oval(x,0,-20,24,24,"#341e17",2,PAPER);
  oval(x,0,-15,21,19,"#ffc288");
  for (const s of [-1,1]) {
    oval(x,s*10,-33,11,7,"#341e17");
    oval(x,s*8+u*4,-17+v*3,2.6,4,INK);
    oval(x,s*14,-10,4,2,"#ef8959");
  }
  oval(x,u*3,-7,4,4,INK);
  x.restore();
}
function renderTray(x,w,X,Y,k,calm,after=0) {
  const hit=w.impact, age=hit ? w.tick-hit.at+after : 100;
  const kick=Math.max(0,1-age/32);
  // 撞擊的晃動疊在手指的傾斜上，反推當下盤子就有反應。
  const ax=clamp(w.ax+kick*(hit?.x||0),-1,1);
  const ay=clamp(w.ay+kick*(hit?.y||0),-1,1);
  // 繞兩軸轉動盤面，杯底、陰影與碰撞點用同一個正射投影。
  const pitch=.5-ay*.44, roll=ax*.56;
  const a=Math.cos(roll), b=Math.sin(roll)*Math.sin(pitch), h=Math.cos(pitch);
  x.save(); x.translate(X,Y); x.scale(k,k);
  oval(x,0,28,178,142,"#25090180");
  const warn=w.next-w.tick;
  if(!w.done && warn<=155 || age<10) {
    const u=age<10?hit.x:w.dx, v=age<10?hit.y:w.dy;
    customer(x,190*u*a,190*(u*b+v*h),age<10?-age:warn,calm);
  }
  x.save(); x.transform(a,b,0,h,0,0); put(x,platter(),0,0); x.restore();
  for (const c of [...w.c].sort((p,q)=>(p.x-q.x)*b+(p.y-q.y)*h)) {
    const fall=c.on ? 0 : (w.tick-c.end+after)/65;
    if(fall>=1) continue;
    const edge=c.x*c.x+c.y*c.y>.64;
    const lean=edge ? (calm ? .16 : .24*Math.sin(w.tick*.34)) : 0;
    const r=156+(calm?0:Math.min(.6,fall)*73);
    const cx=c.x*r*a, cy=(c.x*b+c.y*h)*r;
    x.save(); x.translate(cx,cy);
    if(c.on) {
      oval(x,2,4,37,24*h,"#47180860");
      oval(x,0,0,31,21*h,"#41160799");
    }
    if(c.on || fall<.52 && !calm) {
      x.rotate(roll*.68+lean+fall*2.7*(c.x<0?-1:1));
      x.scale(1,1-ay*.14);
      put(x,mug(),0,-21);
      put(x,suds(),ax*5, -35+ay*5,1,roll*.55+lean);
      if(edge && c.on) {
        for(const m of [-1,1]) line(x,40*m,-44,48*m,-53,4,PAPER);
      }
    } else {
      const t=calm ? .35 : (fall-.52)/.48;
      x.globalAlpha=1-t*t;
      for(let i=0;i<22;i++){
        const angle=i*2.4, r=(12+t*60)*(1+i%4*.23);
        const dx=Math.sin(angle)*r,dy=Math.cos(angle)*r+t*t*58-25;
        if(i%3) oval(x,dx,dy,3+i%5,6+i%7,i%2?GOLD:WHITE,0,null,angle);
        else {
          x.beginPath(); x.moveTo(dx,dy); x.lineTo(dx+13,dy-14);
          x.lineTo(dx+7,dy+10); x.closePath(); fill(x,"#bce7eb",2,WHITE);
        }
      }
    }
    x.restore();
  }
  x.restore();
}
export function tray(e) {
  const w=newTray(e.g.seed,e.c.local?e.g.ids.indexOf(e.me):0), hand=controls(e);
  const feeds={}, calm=e.fx.calm;
  // 只在收到新盤面時解包，兩次回報間補畫移動。
  function remote(id) {
    const f=feeds[id] ||= {w:newTray(e.g.seed)};
    const d=e.pos[id]?.d;
    if(f.d!==d && d?.length===6) {
      f.d=d;
      f.rest=false; f.prev=f.w.c;
      f.at=performance.now();
      f.valid=readTray(f.w,d);
      f.target=f.w.c.map(c=>({...c}));
    }
    if(!f.valid) return;
    const t=calm?1:Math.min(1,(performance.now()-f.at)/200);
    if(t<1 || !f.rest) {
      f.w.c.forEach((c,i)=>{
        const prev=f.prev.find(q=>q.i===c.i);
        if(prev) {
          c.x=lerp(prev.x,f.target[i].x,t);
          c.y=lerp(prev.y,f.target[i].y,t);
        }
      });
      f.rest=t===1;
    }
    return f.w;
  }
  let packet=-25, told=0, after=0, message="", until=0, sound=0;
  const say=(text,ticks)=>{message=text; until=w.tick+ticks;};
  function advance() {
    const target=Math.floor(e.elapsed()*100+1e-7);
    while(!w.done && w.tick<target) {
      hand.read(w.tick);
      trayTick(w,hand.x,hand.y);
      if(w.tick===w.impact?.at) { sfx("cup"); buzz(34); }
      else if(w.hit>.28 && w.tick>sound) { sound=w.tick+10; sfx("clink"); }
      if(w.next-w.tick===145) sfx("count");
      for(const c of w.c) {
        if(c.end===w.tick) {
          const side=Math.abs(c.x)>Math.abs(c.y)?c.x>0?"右":"左":c.y>0?"下":"上";
          say(side+"邊掉了一杯",90); sfx("crash"); buzz(40);
        }
        if(!c.on) continue;
        const d=c.x*c.x+c.y*c.y;
        if(d>.68) c.risk=true;
        if(c.risk && d<.39) {
          c.risk=false;
          if(!w.done && until-w.tick<55) {
            say("救回來了！",85); sfx("ding"); buzz([14,28,25]);
          }
        }
      }
      if(w.done && w.n) { sfx("finish"); buzz([30,30,60]); }
    }
    // 掉杯當下就通知全桌，名次不用多等一包。
    if(!e.c.local && (w.tick-packet>=25 || w.done || w.lost!==told)) {
      packet=w.tick; told=w.lost; e.sess.send({t:"pos",d:trayFrame(w)});
    }
    if(w.done) e.finish([trayScore(w),e.g.seed,"played",trayHeld(w)]);
  }
  return {score:()=>trayScore(w),held:()=>trayHeld(w),end:hand.end,step(x,dt,W,H) {
    const g=e.g, wide=W>H*1.4, mid=W/2, over=e.c.over;
    if(w.done) after+=dt*100;
    e.finishMotion=over && w.done && after<58 && !calm;
    if(!e.see && !w.done && e.live() && !(e.me in g.v)) advance();
    const watch=e.see || !e.c.local && (w.done && !w.n && after>54 || !w.done && e.me in g.v);
    if(watch && !e.el.hasAttribute("data-tray-watch")) e.el.setAttribute("data-tray-watch","");
    const live=watch?g.ids.filter(i=>i!==e.me && !(i in g.v) && e.c.P(i)?.on && !e.c.P(i)?.off):[];
    const score=i=>e.c.final?.v?.[i] ?? (i===e.me&&!e.see ? trayScore(w) : g.v[i]??e.pos[i]?.d[0]);
    const color=i=>g.A ? g.A.includes(i)?"#9adbff":"#ffb29c":PAPER;
    const seconds=over?0:Math.max(0,Math.ceil(20-e.elapsed()));
    counter(x,W,H);
    const strip=Math.min(W*.72,H*.94);
    x.fillStyle="#971d14"; x.fillRect(mid-strip/2,0,strip,H);
    for(const s of [-1,1]) line(x,mid+s*(strip/2-7),0,mid+s*(strip/2-7),H,2,"#ea9959");
    function name(i,X,Y,width,size,prefix) {
      drawName(x,fitName(prefix+e.c.raw(i),width,size,12),X,Y,color(i));
    }
    function totals(y) {
      [g.A,g.B].forEach((ids,j)=>{
        const values=ids.map(score);
        const cups=values.every(Number.isFinite)?(values.reduce((n,v)=>n+Math.floor(v/10000),0)/ids.length).toFixed(1)+" 杯":"等回報";
        const X=watch&&!over?mid+(j?1:-1)*(wide?188:78):wide?sx:mid+(j?69:-69);
        const Y=y+(wide&&(!watch||over)?j*32:0);
        box(x,X,Y,148,27,7,j?"#b42618":"#125888");
        txt(x,(j?"紅隊平均 ":"藍隊平均 ")+cups,X,Y,16,WHITE,body);
      });
    }
    if(watch && live.length && !over) {
      const leaders=e.tv && live.length>2;
      if(leaders) {
        live.sort((a,b)=>(score(b)||0)-(score(a)||0));
        live.length=2;
      }
      const duel=live.length===2, count=duel?2:1;
      const top=g.A&&!wide?85:52;
      if(e.see && g.A) totals(wide?25:60);
      const height=H-top-(live.length>2?(wide?112:Math.ceil(live.length/3)*48+18):0);
      const width=W/(wide?count:1), row=height/(wide?1:count);
      txt(x,(leaders?"領先兩盤":duel?"最後對決":"觀戰")+"　"+seconds+" 秒",mid,25,23,GOLD);
      for(let j=0;j<count;j++){
        const id=duel?live[j]:live.includes(e.focus)?e.focus:live[0];
        const feed=remote(id), d=e.pos[id]?.d;
        const X=wide?width*(j+.5):mid, Y=top+(wide?0:j*row);
        const ok=!!feed;
        if(live.length<=2) name(id,X,Y+15,width-26,20,ok?feed.n+" 杯　":"");
        if(ok) renderTray(x,feed,X,Y+row*.5+20,Math.min(width/497,(row-36)/482),calm);
        else txt(x,d?GAMES.tray.fmt(d[0]):"等盤面連線",X,Y+row/2,19,PAPER);
      }
      return;
    }
    const k=Math.min(W/495,(H-(wide?4:123))/474,1.95);
    const sy=wide?H*.36:39, sx=wide?(mid-202*k)/2:mid;
    const cy=H*(wide ? .52 : .53);
    const title=w.done && w.n ? "守住了！" : watch ? "觀戰" : "我的盤";
    const best=over && watch && e.c.final?.top?.[0]?.[0];
    const finalCups=best && Math.floor(score(best)/10000);
    const last=best && remote(best);
    const show=last && last.n===finalCups ? last : null;
    if(show) show.done=true;
    const owner=best||e.me;
    renderTray(x,show||w,mid,cy,k,calm,after);
    if(!watch && !w.done && !over) e.feel.clock(seconds);
    box(x,sx,sy,wide?Math.min(sx*2-10,215):Math.min(340,W-18),54,9,"#42140e");
    const team=g.A?(g.A.includes(owner)?"藍隊":"紅隊"):"";
    if(!e.see || best) name(owner,sx,sy-11,wide?sx*2-24:W-110,17,(best?"撐最久":team?team+" · 你":title)+"　");
    txt(x,best?GAMES.tray.fmt(score(best)):(w.n||0)+" 杯　"+seconds+" 秒",sx,sy+12,23,GOLD);
    const by=wide?sy+54:sy+45;
    if(e.see && g.A) totals(by);
    if(over || w.done) {
      const won=w.n && w.done;
      const empty=over && e.c.final?.top?.every(([,n])=>n<2000);
      const reason=won?"撐滿二十秒！":empty?"全桌掉光，提早收盤":!seconds?"時間到！":message || "盤子空了";
      if(won || finalCups) for(let i=0;i<38;i++) {
        const a=i*2.4,r=(158+i%5*10+(calm?0:Math.min(30,after)))*k;
        line(x,mid+r*Math.cos(a),cy+r*.86*Math.sin(a),mid+(r+12)*Math.cos(a),cy+(r+12)*.86*Math.sin(a),5,i%2?PAPER:GOLD);
      }
      const banner=wide?cy+98*k:H-48;
      box(x,mid,banner,Math.min(W-20,reason.length*31+36),48,8,"#701b11");
      txt(x,reason,mid,banner,30,GOLD);
      return;
    }
    const X=wide?W-sx:mid, Y=wide?H*.48:H-58;
    const warn=w.next-w.tick<=155;
    const hint=until>w.tick?message:warn?"要撞了！":hand.tilt?"傾斜手機穩住盤子":"酒往哪滑，手指就往反邊拖";
    if(wide && hint.length>9) {
      txt(x,"酒往哪滑",X,Y-14,21,PAPER);
      txt(x,"手指就往反邊拖",X,Y+16,21,GOLD);
    } else txt(x,hint,X,Y,until>w.tick?26:22,until>w.tick||warn?GOLD:PAPER);
    if(!e.moved && !hand.tilt) txt(x,"按住滑動，放開回平",X,Y+(wide?52:34),15,PAPER,body);
    if(hand.origin && e.live()) {
      const rect=e.el.getBoundingClientRect(), ox=hand.origin[0]-rect.left, oy=hand.origin[1]-rect.top;
      const dx=w.ax*54, dy=w.ay*54;
      oval(x,ox,oy,8,8,"#48130e",2,PAPER);
      line(x,ox,oy,ox+dx,oy+dy,4,GOLD);
      oval(x,ox+dx,oy+dy,10,10,GOLD,2,PAPER);
    }
  }};
}

// 點菜台的六道招牌。盤緣、碗底跟食材一起快取。
function leaf(x, X, Y, a, s) {
  x.save(); x.translate(X, Y); x.rotate(a); x.scale(s, s);
  x.beginPath(); x.moveTo(-14, 0); x.quadraticCurveTo(-5, -15, 14, 0); x.quadraticCurveTo(-5, 14, -14, 0);
  fill(x, lg(x, 0, -7, 0, 7, "#99cf39", "#238239", "#075332"), 1.7, "#14361a");
  line(x, -13, 0, 7, 0, 1.3, "#c6dc57"); x.restore();
}
function chili(x, X, Y, a) {
  oval(x, X, Y, 7, 3.8, "#f03c16", 1.6, "#851705", a);
  oval(x, X, Y, 3, 1.8, "#ffce65", 0, null, a);
}
function chicken(x) {
  for (const s of [-1, 1]) box(x, s * 54, 0, 21, 11, 5, "#883814", 3);
  oval(x, 0, 11, 53, 29, lg(x, 0, 4, 0, 40, "#d36b2c", "#67240d"), 3);
  oval(x, 0, 1, 56, 30, "#b04c1b", 3); oval(x, 0, 1, 49, 26, "#581a08", 2, "#ff9955");
  for (const [a, b, r] of [[-30, -6, .2], [-8, -15, .6], [20, -15, -.4], [34, 3, .2], [-24, 10, -.4], [5, 10, .3], [0, -4, -.2]]) {
    x.save(); x.translate(a, b); x.rotate(r);
    box(x, 0, 0, 26, 19, 8, lg(x, -4, -10, 4, 9, "#ffad4f", "#cf551a", "#832207"), 2.2, "#591905");
    line(x, -8, -5, -2, -6, 3, "#ffdb8d"); oval(x, 6, 0, 3, 2, "#873512"); x.restore();
  }
  leaf(x, -17, -18, .6, 1.1); leaf(x, 14, -12, -.6, 1.2); leaf(x, -19, 6, -.4, .9); leaf(x, 18, 17, .2, .8);
  chili(x, 27, 0, -.6); chili(x, -2, 13, .8); chili(x, -34, -9, .2);
}
function clams(x) {
  oval(x, 0, 6, 49, 20, "#dcab56"); leaf(x, 28, -16, .5, 1); leaf(x, -24, -8, -.5, 1);
  for (const [X, Y, a] of [[-33, -3, -.42], [-4, -11, .18], [28, -6, .48], [-19, 14, .3], [16, 12, -.32]]) {
    x.save(); x.translate(X, Y); x.rotate(a);
    oval(x, 0, -9, 16, 12, lg(x, -9, -16, 4, 0, "#a38460", "#483634"), 2);
    oval(x, 0, -8, 13, 9, "#fff2da", 1.5, "#d8b582");
    for (let i = -2; i <= 2; i++) line(x, 0, 0, i * 5, -14 + i * i, 1.3, "#ae8e70");
    oval(x, 0, 3, 17, 10, "#544543", 2); oval(x, 0, 0, 15, 7, WHITE);
    oval(x, 0, 0, 10, 5, "#ffbc53", 1.6, "#a66a36"); oval(x, -3, -1, 5, 2.5, "#ffecaf");
    x.restore();
  }
  chili(x, -8, 1, -.2); chili(x, 37, 8, -.4); leaf(x, 4, 17, -.6, .7);
}
function greens(x) {
  const r = rng(94);
  for (let i = 0; i < 25; i++) {
    const X = r() * 34 - 20, Y = r() * 28 - 13, a = r() - .5;
    x.save(); x.translate(X, Y); x.rotate(a);
    line(x, -30, 0, 26, 0, 6, "#14551a"); line(x, -30, 0, 26, 0, 3.6, i % 3 ? "#73b72a" : "#b5d93e");
    oval(x, 26, 0, 2.6, 2.2, "#43862c", 1, "#cfdc46");
    if (i % 2) leaf(x, -21, -4, .3, 1.2);
    x.restore();
  }
  leaf(x, 17, -18, -.46, 1.2); leaf(x, -4, 5, -.3, 1.3); leaf(x, 21, 12, .47, .9);
  for (let i = 0; i < 8; i++) oval(x, r() * 66 - 36, r() * 26 - 15, 3, 2, "#fff0b5", 1, "#ab6d19", i);
  chili(x, 14, -6, -.6); chili(x, -28, 4, .6); chili(x, -9, -15, -.4);
}
function prawns(x) {
  for (let i = 0; i < 9; i++) {
    x.save(); x.rotate(i * TAU / 9); x.translate(0, -23); x.scale(1, .75);
    box(x, 0, 0, 20, 18, 4, "#ffda23", 2, "#ca7210"); line(x, -5, -5, 5, -5, 2, "#fff7a3"); x.restore();
  }
  for (const [X, Y, a] of [[-29, -7, .6], [0, -13, -.65], [28, -5, -.3], [-15, 12, 1.7], [17, 12, 2.9]]) {
    x.save(); x.translate(X, Y); x.rotate(a);
    for (const d of [-.6, .6]) oval(x, 13 + d * 3, -13, 4, 9, "#ff623d", 1.5, "#b02f12", d);
    x.beginPath(); x.arc(0, 0, 10, -.74, 4.1); stroke(x, 13, "#953811"); stroke(x, 10, "#ff8845");
    for (let j = 0; j < 5; j++) {
      const a = j * .9; oval(x, Math.cos(a) * 10, Math.sin(a) * 10, 4, 6, "#ffbf6c", 1, "#ed6121", a);
    }
    x.beginPath(); x.moveTo(-11, -6); x.lineTo(8, -2); x.lineTo(-7, 5); x.lineTo(9, 10); stroke(x, 4, WHITE); x.restore();
  }
  leaf(x, 3, 4, -.7, .67);
}
function rice(x) {
  const r = rng(9);
  box(x, 0, 34, 55, 12, 5, "#d1d5c5", 3);
  x.beginPath(); x.moveTo(-51, -3); x.bezierCurveTo(-45, 54, 45, 54, 51, -3);
  fill(x, lg(x, -50, 0, 50, 0, "#92a5af", WHITE, "#b6c2bd"), 3);
  oval(x, 0, 2, 51, 25, "#275685", 2); oval(x, 0, -4, 51, 25, WHITE, 3);
  oval(x, 0, -6, 46, 21, "#f5dfb8");
  for (let i = 0; i < 65; i++) oval(x, Math.cos(i) * 41, Math.sin(i) * 17 - 6, 5, 2.6, WHITE, .6, "#e4cbac", r() * 3);
  oval(x, -6, -8, 33, 18, "#713117");
  for (let i = 0; i < 44; i++) {
    const a = r() * TAU, d = Math.sqrt(r()), X = d * Math.cos(a) * 31 - 5, Y = d * Math.sin(a) * 15 - 8;
    box(x, X, Y, 10, 7, 2, i % 4 ? "#9e4220" : "#da8643", 1.5, "#6c210a"); line(x, X - 3, Y - 1, X, Y - 1, 1.3, "#ffcb79");
  }
  oval(x, 23, -12, 15, 19, "#fff1c8", 2, "#934223", .62); oval(x, 22, -11, 9, 10, "#ffad0a", 1.5, "#df7214");
  for (let i = 0; i < 8; i++) oval(x, -23 + r() * 30, -15 + r() * 22, 3, 2, "#37751b", 1.6, "#8bc741", i);
}
const dish = i => sprite("miniDish" + i, 144, 104, x => {
  oval(x, 1, 30, i === 5 ? 39 : 57, 14, "#641f0b42");
  if (i >= 1 && i <= 3) {
    oval(x, 0, 9, 61, 29, "#abaeaa", 3);
    oval(x, 0, 4, 63, 30, WHITE, 3);
    ell(x, 0, 4, 57, 26); stroke(x, 2, "#226499");
    oval(x, 0, 5, 50, 22, "#e4dbc9");
  }
  if (i === 5) { put(x, bottleS(), -22, -3, 1.52, -.12); put(x, mug(), 14, 4, .86); put(x, suds(), 14, -8, .86); }
  else [chicken, clams, greens, prawns, rice][i](x);
});

function layout(g, W, H) {
  const wide = W > H, u = Math.min(wide ? W / 667 : W / 390, H / (wide ? 375 : 720), 1.75);
  const cols = wide ? 3 : 2, h = (wide ? 82 : 166) * u, foot = g.teams ? 80 : 50;
  g.cols = cols; g.u = u; g.top = h; g.w = Math.min((W - 16 * u) / cols, 225 * u);
  g.h = Math.min((H - h - foot) / (6 / cols), 211 * u);
  g.left = (W - cols * g.w) / 2;
  g.top += (H - h - foot - g.h * (6 / cols)) / 2;
}
const colX = (g, i) => g.left + (i % g.cols + .5) * g.w;
const rowY = (g, i) => g.top + (Math.floor(i / g.cols) + .5) * g.h;
function menuTile(x, g, id, X, Y, pulse, lit, covered) {
  const u = g.u, a = g.w - 13 * u, b = g.h - 17 * u, fs = Math.min(26 * u, b * .22);
  x.save(); x.translate(X, Y - 3 * u - pulse * 4 * u);
  x.scale(1 - pulse * .048, 1 + pulse * .048);
  if (covered) {
    const k=Math.min(a/150,b/114);
    x.save(); x.translate(0,-fs*.6); x.scale(k,k);
    if (lit) put(x,dish(id),0,0,1);
    else {
      oval(x,0,13,61,20,"#d8ab69");
      oval(x,0,9,58,18,"#754020");
      x.beginPath(); x.arc(0,10,52,Math.PI,TAU); x.quadraticCurveTo(0,35,-52,10);
      fill(x,"#b87b42",2,"#ebbe7c");
      for(let j=-1;j<=1;j++) line(x,-32,-9+j*7,32,-9+j*7,2,"#995624");
      oval(x,0,-41,11,6,"#ffe2a0");
    }
    x.restore();
    label(x,DISH[id],0,b/2-fs*.65,Math.round(fs),lit?GOLD:PAPER,outline);
    x.restore(); return;
  }
  box(x, 0, 7 * u, a, b, 14 * u, lit ? "#be5110" : "#9c4c28", 3 * u);
  box(x, 0, 0, a, b, 14 * u, lit ? GOLD : PAPER, 3 * u);
  rr(x, -a / 2 + 6 * u, -b / 2 + 6 * u, a - 12 * u, b - 12 * u, 9 * u); stroke(x, (lit ? 3 : 1.6) * u, lit ? WHITE : "#d79957");
  const size = Math.min((b - fs - 15 * u) / 104, (a - 16 * u) / 144);
  put(x, dish(id), 0, -fs * .64, size * (1 + pulse * .06), pulse * .095);
  const y = b / 2 - fs * .71 - 7 * u;
  label(x, DISH[id], 0, y, Math.round(fs), lit ? "#82130a" : INK);
  if (lit) {
    for (const s of [-1, 1]) {
      line(x, s * a * .34, -b * .13, s * a * .41, -b * .23, 4 * u, RED);
      line(x, s * a * .33, -b * .21, s * a * .36, -b * .33, 4 * u, RED);
    }
  }
  x.restore();
}
const pitch = [0, 2, 4, 7, 9, 12];
export function order(e) {
  const w = newOrder(e.g.menu==null?e.seed:e.g.seed,e.g.menu), fx = e.fx;
  const ids=e.c.local?[e.me]:e.g.ids;
  const teams=e.g.A?[e.g.A,e.g.B]:e.g.tms?[0,1,2].map(i=>e.g.ids.filter(id=>e.g.tms[id]===i)):[];
  const side=id=>teams.findIndex(l=>l.includes(id)), mine=side(e.me);
  const mates=teams[mine]?.filter(id=>id!==e.me) || [];
  const g={teams:teams.length}, colors=["#194876","#972719","#16633a"];
  const name=id=>e.c.nm(id);
  const points=id=>e.c.final?.v?.[id] ?? (id===e.me?w.score:e.g.v?.[id] ?? e.pos[id]?.d[0] ?? 0);
  let early=0, sendAt=0, lastResult, sent=false;
  let tap = -1, pop = 0, answeredAt=0;
  const fail = text => {
    e.moment("第 " + w.round + " 輪第 " + (w.at+1) + " 道" + (text === "時間到" ? "沒趕上" : "點成" + DISH[tap]) + "，要點的是" + DISH[w.list[w.at]]);
    fx.shake(11); fx.stop = .065; sfx("bad"); buzz([50, 35, 70]); };
  e.on("pointerdown", v => {
    if (e.see || e.c.over || e.c.local && !e.live()) return;
    if (e.g.ph==="count" || w.ph==="call" || w.ph==="reveal" && w.round<3) { early=performance.now()+550; return; }
    if (!e.live() || w.ph!=="answer" || e.elapsed()>=w.time+w.left) return;
    v.preventDefault();
    const b = e.el.getBoundingClientRect(), X = v.clientX - b.left, Y = v.clientY - b.top;
    for (let i = 0; i < 6; i++) {
      const cx = colX(g, i), cy = rowY(g, i);
      if (Math.abs(cx - X) > g.w / 2 - 2 || Math.abs(cy - Y) > g.h / 2 - 2) continue;
      tap = i; pop = .29;
      const ok = pickDish(w, i); e.moved=true;
      fx.burst(cx, cy, ok ? 10 : 16, { c: ok ? [GOLD, WHITE] : [RED, PAPER], k: "bit", s: 10, v: g.h * 1.4, g: 280, l: .39 });
      if (w.ph!=="answer") answeredAt=w.time;
      if (!ok) fail("點錯啦");
      else {
        sfx("combo", pitch[i]); e.feel?.score(false); fx.ring(cx, cy, g.h * .52, WHITE, .27, 5);
        if (w.ph === "clear") {
          sfx(w.score===15?"win":"coin");
          if (w.score===15 && !fx.calm) fx.burst(e.W/2,e.H*.45,48,{c:[GOLD,PAPER,RED],k:"bit",s:14,v:420,g:360,l:1});
        }
      }
      break;
    }
  });
  return { score:()=>w.score, step(x, dt, W, H) {
    layout(g, W, H);
    if (e.c.local && !e.live() && !e.c.over && !w.time) { counter(x,W,H); return; }
    const u = g.u, wide = g.cols === 3, before = w.ph, call = w.call;
    if (e.live() && w.ph !== "end") {
      orderStep(w,e.elapsed()-w.time);
      if (w.ph === "call" && (before !== "call" || w.call !== call)) {
        sfx("combo", pitch[w.list[w.call]]);
      }
      if (w.ph !== before) {
        if (w.ph === "answer") { sfx("ding"); buzz(16); }
        if (before === "answer" && w.ph === "reveal") fail("時間到");
      }
    }
    pop = Math.max(0, pop - dt);
    const ph=e.g.ph==="count"?"count":w.ph, calling=ph==="call", answer=ph==="answer";
    const waiting=(ph==="wrong" || ph==="clear") && w.time-answeredAt>1.25;
    const reveal=waiting || ph==="reveal" || ph==="end" || e.c.over;
    const result=w.results[w.round-1] ?? 99;
    if (e.live() && !sent && (w.time>=sendAt || result!==lastResult || ph==="end")) {
      sendAt=w.time+.25; lastResult=result;
      if (!e.c.local && !e.see) e.sess.send({t:"pos",d:[w.score,result,+(ph==="end"),w.round]});
      if (ph==="end" && !e.see) { sent=true; e.finish(w.score); }
    }
    const mid=W/2, y=(wide?34:94)*u, count=w.list.length;
    const exact=w.at===count, perfect=w.score===15;
    const correction=exact?"":"第 "+(w.at+1)+" 道是"+DISH[w.list[w.at]]+"，保住 "+w.at+" 道";
    const ready=n=>"準備記 "+n+" 道";
    const soon=performance.now()<early?"等黃牌再點":"先記";
    const msg=calling?soon+"　"+DISH[w.list[w.call]]:
      ph==="count"?(performance.now()<early?"還沒！":ready(count))+"　"+Math.min(3,Math.max(1,Math.ceil(((e.g.since ?? e.sess.now())+3050-e.sess.now())/1000))):
      answer?e.see?"全桌點菜中":"換你點　"+w.at+" / "+count:
      perfect?"十五連中！全桌上菜！":exact?count+" 道全對！":correction;
    counter(x,W,H);
    if (!reveal) {
      const lit=calling?w.list[w.call]:ph==="wrong"?w.list[w.at]:pop>0?tap:-1;
      for(let i=0;i<6;i++){
        x.globalAlpha=calling && i!==lit ? .65 : ph==="wrong" && i!==lit ? .48 : 1;
        menuTile(x,g,i,colX(g,i),rowY(g,i),fx.calm || calling || ph==="wrong" || i!==lit?0:Math.sin(pop/.29*Math.PI),i===lit,calling || ph==="count");
      }
      x.globalAlpha=1;
      fx.draw(x);
      const sw=Math.min(W-12,(wide?344:365)*u), sh=(wide?52:62)*u;
      sign(x,mid,y,sw,sh,answer || perfect?GOLD:RED);
      label(x,msg,mid,y,Math.floor(Math.min(30*u,(sw-20)/msg.length)),answer || perfect?INK:PAPER);
      const ry=wide?y:32*u, dx=wide?(W-sw)/4:W*.26;
      label(x,"第 "+w.round+" 輪",wide?dx+18:W*.31,ry,Math.round(21*u),PAPER,outline);
      label(x,e.see?"全桌":(e.c.local?"":"你 ")+w.score+" 道",W-dx,ry,Math.round(23*u),GOLD,outline);
      const py=y+sh/2+(wide?12:18)*u;
      for(let i=0;i<count;i++) oval(x,mid+(i-(count-1)/2)*24*u,py,5*u,5*u,i<(calling?w.call+1:w.at)?GOLD:INK,1,PAPER);
      if(answer) label(x,Math.ceil(w.left)+" 秒",mid+119*u,py,Math.round(17*u),PAPER,hintStyle);
    } else {
      const next=w.round<3 && !waiting && !e.c.over;
      const title=waiting && !perfect?"第 "+w.round+" 輪　全桌戰況":next?(performance.now()<early?"還沒！":ready(count+1))+"　剩 "+Math.ceil(w.left)+" 秒":perfect?"十五連中！全桌上菜！":"三輪結束";
      if(next && w.left<=.85 && !g.cue) { g.cue=true; sfx("count"); buzz(15); }
      const bottom=H-(teams.length?80:12), cols=wide?4:2, cw=Math.min(254,(W-14)/cols);
      const h=Math.min(90,(bottom-98)/Math.ceil(ids.length/cols));
      label(x,title,mid,34,wide?30:26,GOLD,outline);
      label(x,e.see?"第 "+w.round+" 輪":exact?"這輪全對，累計 "+w.score+" 道":correction,mid,70,19,PAPER,hintStyle);
      ids.forEach((id,i)=>{
        const d=e.pos[id]?.d, r=id===e.me?result:d?.[3]===w.round?d[1]:99;
        const slots=Math.min(cols,ids.length-Math.floor(i/cols)*cols);
        const X=mid+(i%cols-(slots-1)/2)*cw,Y=92+(Math.floor(i/cols)+.5)*h;
        box(x,X,Y,cw-6,h-4,8,colors[side(id)] || "#642314");
        drawName(x,fitName(name(id),cw-12,16),X,Y-11,PAPER);
        const total=e.c.over || ph==="end" || r===99 && (waiting || e.g.v?.[id]!=null);
        label(x,total?points(id)+" 道":r===99?"等回報":!r?"全對":"第 "+Math.abs(r)+" 道"+(r<0?"超時":"點錯"),X,Y+10,15,GOLD,body);
      });
    }
    if(!reveal) g.cue=false;
    if(teams.length) {
      const width=W/teams.length;
      teams.forEach((l,i)=>{
        const X=width*(.5+i),avg=e.c.final?.avg?.[i] ?? Math.round(l.reduce((v,id)=>v+points(id),0)/Math.max(1,l.length)*100)/100;
        box(x,X,H-60,width-8,30,7,colors[i]);
        const text=(mine===i && !e.c.local?"你在":"")+teamName(e.c.S,i)+" 平均 "+avg;
        drawName(x,fitName(text,width-14,16,10),X,H-60,PAPER);
      });
      if(ph!=="count") mates.forEach((id,i)=>{
        const cols=wide?mates.length:Math.max(2,Math.ceil(mates.length/2)),cw=W/cols;
        drawName(x,fitName((cw>=170?"隊友 ":"")+name(id)+" "+points(id),cw-8,14,10),(i%cols+.5)*cw,H-(wide?24:33)+Math.floor(i/cols)*20,PAPER);
      });
    } else if(!reveal) {
      const leader=ids.reduce((best,id)=>id!==e.me && e.pos[id] && (!best || points(id)>points(best))?id:best,null);
      const text=leader?(e.see?"領先　":"對手最高　")+name(leader)+" "+points(leader)+" 道":e.c.local?"累計 "+w.score+" 道":"三輪合計十五道";
      drawName(x,fitName(text,W-24,17),mid,H-24,PAPER);
    }
  }};
}
