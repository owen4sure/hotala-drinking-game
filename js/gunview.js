// 瓶蓋槍戰的畫面。子彈真的碰到人才演扣血，判定交給 sync.js 的 Shots
import { clamp, lerp, put, shade, rr, ell, label, nameWidth, BODY } from "./fx.js";
import { nextShot, Playout, Walker, Shots, Crowd, between } from "./sync.js";
import { sfx, buzz } from "./audio.js";
import { runner, brake, actionLabels, padAlpha } from "./arcade.js";
import { gunGap, gunTitle } from "./seen.js";
import * as A from "../shared/arena.js";
import * as G from "../shared/gun.js";
import * as Q from "./gunart.js";

const INK = "#2a1610", COL = ["#2f7fd0", "#e0321f", "#2f9e5b"], LIT = ["#7dbdf5", "#ff8a70", "#7fdca4"];
const out = (x, w = 3, c = INK) => { x.strokeStyle = c; x.lineWidth = w; x.lineJoin = x.lineCap = "round"; x.stroke(); };
const lerpA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const BUL = { cap: Q.capB, soda: Q.sodaB, stick: Q.stickB, rocket: Q.rocketB, foam: Q.foamB };
const SND = [["shoot", .7], ["cap"], ["snipe"], ["rocket"], ["foam"]];
// 打擊回饋分三級。小（出手、撿槍、擦到）不停格不震；中（命中）和大（擊倒）只在我是當事人時停格、震動。時間都是毫秒
export const MID = { stop:45, shake:6, last:200 }, BIG = { stop:115, shake:14, last:380 };
const WHITE = 66, PUSH = 180;
export function gun(e) {
  const labels=actionLabels(e), lastKO=[];
  let source, PITCH=.65, won="", focus, lockUntil=0, ghosts=[], message="", until=0, final="", lastScore="", gap="";
  const fx = e.fx, me = e.me, map = e.g.map || 0, nt = e.g.nt || 0, floor = Q.gunFloor(map), buf = [], play = new Playout(), crowd = new Crowd(), shots = new Shots(me, G.fly, A.R), key = {}, move = {}, hitAt = {}, white = {}, shine = [], late = [], rec = {}; A.use(G.GMAP + map);
  const WL = A.MAP.w, wallS = WL.map((w, i) => Q.gunWall(w, i)), raw = id => id===me && !e.see ? "你" : e.c.raw(id);
  let P = null, my = null, joy = null, aim = null, tap = null, mouse = null, T = 0, face = 0, left = G.LIMIT, items = [], tag = 0, pend = [], down = 0, wasUp = false, lag = 0, next = 0, over = 0, prey = null, pan = 0; const hush = new Set();
  const rows = () => buf[buf.length - 1]?.b || [], body = id => rows().find(q => q[0] === id), tm = id => body(id)?.[10], my0 = () => my ? my[10] : -1, live = m => e.sess.live({ ...m, r:e.g.r }), gi = () => my ? my[14] : 0;
  const ammo = () => my ? my[5] - (gi() ? pend.length : 0) : 0, at = id => id === me && P && !down ? [P.x, P.y] : move[id] ? [move[id].x, move[id].y] : (q => q ? [q[1], q[2]] : [0, 0])(body(id));
  const col = (b, lit) => nt ? (lit ? LIT : COL)[b[10]] : b[0] === me ? "#ffcf33" : lit ? "#ff8a70" : "#e0321f", say = (t, own) => { if(own || !urgent || T>=until) { message=t; until=T+1.4; urgent=own; } };
  let urgent=false, frozen=0, began=-1e9, bigAt=-1e9, fresh=true, drawn, quake=null;
  // 停格只是不重畫，走位、送出和子彈照跑。停格中再命中不加長，只有擊倒能把這次補到大級的長度。
  const strike = (t, hurt) => {
    const now=performance.now(), big=t===BIG;
    e.feel?.impact(hurt); buzz(big ? [60,30,120] : 28);
    if(fx.calm) return;
    if(!quake || quake.shake*(1-(now-quake.at)/quake.last)<=t.shake) quake={...t,at:now};
    const end=now<frozen ? Math.max(frozen,began+t.stop) : now-(big?bigAt:began)>=(big?500:300) ? now+t.stop : frozen;
    if(end<=frozen) return;
    if(now>=frozen) began=now;
    if(big) bigAt=now;
    frozen=end; fresh=true; e.freeze=frozen-now;
  };
  const jolt = now => {
    const k=quake ? 1-(now-quake.at)/quake.last : 0;
    if(k<=0) { quake=null; return [0,0]; }
    return [(Math.random()-.5)*quake.shake*k,(Math.random()-.5)*quake.shake*k];
  };
  // 大面積的亮圈一秒最多三次，同一下爆炸算一次。
  const glare = () => {
    const now=performance.now();
    while(shine.length && now-shine[0]>1000) shine.shift();
    if(shine.length && now-shine[shine.length-1]<50) return true;
    return shine.length<3 && !!shine.push(now);
  };
  // 先散開一點，停住的那一格才看得出往哪噴。
  const spray = (X, Y, n, o) => {
    const old=fx.p[fx.p.length-1]; fx.burst(X,Y,n,o);
    for(let i=fx.p.length-1;i>=0 && fx.p[i]!==old;i--) { const p=fx.p[i]; p.x+=p.vx*.05; p.y+=p.vy*.05; }
  };
  const apply = m => {
    if (m.k !== "gun" || m.at<buf[buf.length-1]?.at) return; const now = performance.now(); play.push(m.at, now); buf.push(m); if (buf.length > 40) buf.shift(); if (m.i) items = m.i; left = m.l;
    for(const v of m.e) {
      if(v[0]==="ko" && v[2]) {
        const text=raw(v[2])+" 放倒 "+raw(v[1]);
        lastKO[tm(v[2])]=text;
        say(text,!e.see && (v[1]===me || v[2]===me));
      }
      if(v[0]==="win") { final=lastKO[tm(v[1])] || ""; won="終場"; }
      if(v[0]==="time") won="時間到";
    }
    if(m.finalKO) final=raw(m.finalKO[0])+" 放倒 "+raw(m.finalKO[1]);
    if(m.l<=0 || m.finishR!=null) {
      over=1;
      won=won || (final?"終場":"時間到");
    }
    ghosts = m.ghosts || [];
    const active = id => body(id) && !ghosts.includes(id);
    shots.L = shots.L.filter(s => active(s.o));
    const b = m.b.find(q => q[0] === me); if (b) { my = b; if (!P) P = new Walker(b,m.duel ? G.duelWalk : A.walk); down = b[6]; if (down > 0) { P.warp(b[1], b[2]); wasUp = false; pend = []; tap = null; } else { if (!wasUp || m.e.some(v => v[0] === "up" && v[1] === me)) { P.warp(b[1], b[2]); P.at = -Infinity; wasUp = true; next = 0; pend = []; face = Math.atan2(A.H / 2 - b[2], A.W / 2 - b[1]); } play.echo(P.ack(b, now)); } pend = pend.filter(p => p > b[15]); }
    let last = null; for (const v of m.e) {
      if (v[0] === "s") { if (!active(v[2])) continue; if (v[2] === me) for (let n = 0; n < 9; n++) shots.link(v[1] + n, v[7], n); else { G.volley(v[3], v[4], v[5], v[6]).forEach((s, n) => shots.add(Object.assign(s, { i: v[1] + n, o: v[2] }), m.at)); late.push([m.at, ["snd", v[2], v[3], v[6]]]); } }
      else if (v[0] === "x") shots.end(v[1], v[2], v[3]); else if (v[0] === "hit") last = shots.confirm(v, m); else if (v[0] === "ko" && last?.id === v[1]) last.ko = v; else if (v[0] === "boom") { if (!shots.find(s => s.i === v[3])) late.push([m.at, ["blow", v[1], v[2], v[4]]]); } else if (v[1] === me || v[0] === "win" || v[0] === "time") event(v); else late.push([m.at, v]);
    }
  };
  const boomFx = (X, Y, r = 110) => { const lit=glare(); fx.ring(X, Y, r * 1.08, "#fff6dc", .34, lit?15:4); if(lit) fx.ring(X, Y, r * .7, "#ff9a3c", .28, 20); spray(X, Y, 2, { k: "tri", c: ["#d5261c", "#ffcf33"], v: r * 3.2, l: .55, s: 13 }); const d = P ? Math.hypot(P.x - X, P.y - Y) : 600; if (d < 900) sfx("smash"); };
  const flash = (X, Y, a, g) => { const s = [1, 1.5, 1.7, 1.9, .5][g] || 1; if (g !== 4) fx.burst(X + Math.cos(a) * 58, Y + Math.sin(a) * 58 - 6, 3, { c: ["#fff6dc", "#ffcf33"], v: 190 * s, l: .14, s: 6 * s, a, w: .8 }); };
  const event = (v, fatal) => {
    const [k, i] = v;
    if (k === "snd") { const [X, Y] = at(i), d = P ? Math.hypot(P.x - X, P.y - Y) : 300; rec[i] = 1; flash(X, Y, v[3], v[2]); if (d < 850) sfx(...(SND[v[2]] || SND[0])); }
    if (k === "blow") boomFx(v[1], v[2], v[3]);
    if (k === "hit") {
      const now=performance.now(), [X,Y]=at(i), heavy=v[2]>=28;
      if(i===me) source={a:v[3]+Math.PI,end:T+.7};
      // 散彈同時到的幾顆只演一次；倒地那一下直接走大級。
      const first=now-(hitAt[i] ?? -1e9)>=60;
      if(first || fatal) hitAt[i]=now;
      if(fatal) return;
      if(first) {
        white[i]=now;
        spray(X,Y,heavy?10:8,{ c: ["#fff", "#ffd23f", "#ff7a4a"], v: 320, l: .28, s: 6, a: v[3], w: 1.5 });
        if(heavy) fx.ring(X,Y,60,"#fff",.16,8);
      }
      if(!e.see && (i===me || v[4]===me)) { strike(MID,i===me); sfx(i===me?"hit":"clink"); }
    }
    if (k === "ko") {
      const [X,Y]=at(i), by=v[2];
      spray(X,Y,22,{ c: ["#fff", "#ffd23f", "#ff7a4a", "#d5261c"], v: 440, l: .65, s: 10 });
      spray(X,Y,6,{ k: "smoke", c: "#fff3dc", v: 150, s: 26, l: .7 });
      fx.ring(X,Y,125,"#fff",.4,glare()?12:3); sfx("ko");
      if(!e.see && (i===me || by===me)) {
        strike(BIG,i===me);
        if(by) e.feel?.note(raw(by)+" 放倒 "+raw(i),"#ffcf33",.9);
      }
    }
    if (k === "item" && v[2]) { const [, , c, X, Y] = v; items = items.filter(q => q[2] !== X || q[3] !== Y); fx.ring(X, Y, 70, "#ffcf33", .35, 9); fx.burst(X, Y, 3, { c: ["#ffcf33", "#fff"], v: 250, l: .4, s: 7 }); if (i === me) { sfx("perfect", 5); buzz(8); next = 0; pend = [];  } }
    if (k === "out" && i === me) { next = performance.now() + G.GUNS[0].cd * 1000; pend = []; sfx("tick"); }
    if (k === "up") { const [X, Y] = at(i); fx.ring(X, Y, 90, nt ? LIT[tm(i)] : "#ffcf33", .5, 8); if (i === me) sfx("join"); }


  };
  const foes = () => rows().filter(o => o[10] !== my0() && !ghosts.includes(o[0]) && !o[6] && !o[7]).map(o => { const z = move[o[0]]; return { id:o[0], x: z?.x ?? o[1], y: z?.y ?? o[2], vx: z?.vx || 0, vy: z?.vy || 0 }; });
  const shoot = (a, now) => {
    if (my[7]) return;
    // 特殊槍最後一發還在路上時，下一發就是瓶蓋。
    const g = ammo() < 1 ? 0 : gi(), W = G.GUNS[g]; next = nextShot(now, next, W.cd);
    a = Math.round(a * 1000) / 1000; tag = tag % 9e5 + 1; live({ k: "f", a, s: tag, l: Math.round(lag) }); pend.push(tag); face = a; P.b.cd = G.CD; rec[me] = 1;
    G.volley(g, P.x, P.y, a).forEach((s, n) => shots.mine(s, tag, n)); flash(P.x, P.y, a, g); sfx(...SND[g]); if (g === 0) fx.add({ x: P.x, y: P.y - 6, vx: Math.cos(a + 1.8) * 120, vy: Math.sin(a + 1.8) * 120 - 60, g: 500, s: 4, c: "#ffcf33", l: .4 });
    return true;
  };
  const pt = v => { const b = e.el.getBoundingClientRect(); return [v.clientX - b.left, v.clientY - b.top]; };
  e.on("pointerdown", v => { v.preventDefault(); try { e.el.setPointerCapture(v.pointerId); } catch {} const [X, Y] = pt(v), o = { id: v.pointerId, x0: X, y0: Y, x: X, y: Y }; if (v.pointerType === "mouse") { mouse = [X, Y]; aim = Object.assign(o, { m: 1 }); } else if (X < e.W * .5) joy ??= o; else aim ??= o;
    if (aim === o) tap = o;
  });
  const drag = v => { const [X, Y] = pt(v); if (v.pointerType === "mouse") mouse = [X, Y]; for (const s of [joy, aim]) if (s?.id === v.pointerId) { s.x = X; s.y = Y; if (s===joy) { const d = Math.hypot(X - s.x0, Y - s.y0), r = 39.6; if (d > r) { s.x0 += (X - s.x0) * (1 - r / d); s.y0 += (Y - s.y0) * (1 - r / d); } } } };
  e.on("pointermove", drag);
  const up = v => {
    const released = v.type === "pointerup";
    if (released) drag(v);
    if (joy?.id === v.pointerId) { joy=null; if(e.live() && !down) brake(P,live); }
    if (aim?.id === v.pointerId) { if (!released && tap === aim) tap = null; aim = null; }
  }; e.on("pointerup", up); e.on("pointercancel", up); e.on("lostpointercapture", up);
  const kd = v => { if (e.see || v.type === "keydown" && v.repeat) return; key[v.code] = v.type === "keydown"; if (v.type === "keydown" && v.code === "Space") { v.preventDefault(); tap ??= {}; } }, blur = () => { for (const k in key) key[k] = false; joy = aim = tap = null; }; addEventListener("keydown", kd); addEventListener("keyup", kd); addEventListener("blur", blur);
  let view = [0, 0, 1]; const scr = () => [(P.x - view[0]) * view[2] + e.W / 2, (P.y - view[1]) * view[2] * PITCH + e.H / 2 + 28, view[2]];
  const draw1 = (x, s) => {
    return { y: s.y + 20, d: () => { ell(x, s.x, s.y + 13, s.g === 4 ? 14 : 9, 5); x.fillStyle = "rgba(20,5,0,.2)"; x.fill(); if (s.g === 2) { x.strokeStyle = "rgba(255,243,220,.4)"; x.lineWidth = 4; x.beginPath(); x.moveTo(s.x, s.y); const b = Math.min(150, Math.hypot(s.x - s.ox, s.y - s.oy)); x.lineTo(s.x - Math.cos(s.a) * b, s.y - Math.sin(s.a) * b); x.stroke(); } if (s.g === 3 && fx.emit(30)) fx.add({ x: s.x - Math.cos(s.a) * 20, y: s.y, k: "smoke", s: 13, c: Math.random() < .5 ? "#ffcf8a" : "#e9d9c0", l: .35, vx: -s.vx * .12, vy: -s.vy * .12 }); const f = s.g === 4 ? 1.34 : 1; put(x, (BUL[s.k] || Q.capB)(), s.x, s.y, f, s.g === 0 && !fx.calm ? T * 26 : s.g === 4 ? s.i || 0 : s.a, s.g === 4 ? clamp(1.5 - s.d / 260, .3, .95) : 1); } };
  };
  return {
    off: [e.sess.on("w", apply)], end() { removeEventListener("keydown", kd); removeEventListener("keyup", kd); removeEventListener("blur", blur); },
    step(x, dt, W, H) {
      const rt = e.raw || dt, now = performance.now(); T += dt; for (const k in rec) rec[k] = Math.max(0, rec[k] - rt * 9);
      let mx = 0, my1 = 0; if (joy) { mx = (joy.x - joy.x0) / 44; my1 = (joy.y - joy.y0) / 44; const d = Math.hypot(mx, my1); if (d < .16) mx = my1 = 0; else { const k = Math.min(1, (d - .1) / .44) / d; /* 推半個圈就是全速，拇指不必一直頂到底 */ mx *= k; my1 *= k; } }
      mx += (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0); my1 += (key.KeyS || key.ArrowDown ? 1 : 0) - (key.KeyW || key.ArrowUp ? 1 : 0); const ml = Math.hypot(mx, my1); if (ml > 1) { mx /= ml; my1 /= ml; }
      A.use(G.GMAP + map);
      const go = e.live() && e.g.ph !== "count" && !ghosts.includes(me); if (P && (go || e.g.ph==="count") && !over) { const o = P.step(mx, my1, now, go && !down?rt:0); if (o) live(o); }
      const tm0 = play.time(now, rt), sv = play.ahead(now), S = tm0 === null ? null : between(buf, tm0), L = rows(); lag = tm0 === null ? 0 : sv - tm0;
      while (late.length && tm0 !== null && late[0][0] <= tm0) event(late.shift()[1]);
      if (S) for (const b of S.b.b) {
        const a = S.a.b.find(q => q[0] === b[0]) || b, me1 = b[0] === me && P; const [X, Y] = me1 ? [P.x, P.y] : crowd.at(b[0], a, b, S.k, rt), an = me1 ? face : lerpA(a[3], b[3], Math.min(1, S.k)), q = move[b[0]] ||= { x: X, y: Y, m: 0, vx: 0, vy: 0, a: an, ph: Math.random() * 8, hp: b[4] };
        if (Math.hypot(X - q.x, Y - q.y) > 150) q.vx = q.vy = 0; else { const k = 1 - .00002 ** rt; q.vx = lerp(q.vx, (X - q.x) / Math.max(rt, .004), k); q.vy = lerp(q.vy, (Y - q.y) / Math.max(rt, .004), k); } q.m = lerp(q.m, clamp(Math.hypot(q.vx, q.vy) / A.SPEED, 0, 1.2), 1 - .0001 ** rt); q.ph += rt * (q.m > .12 ? 11 * Math.max(.45, q.m) : 4); q.x = X; q.y = Y; q.a = an;
        const hv = clamp((me1 ? my[4] : b[4]) + shots.hp(b[0], me1 ? Infinity : S.b.at), 0, G.HP); q.hv = hv; q.hp = hv > q.hp ? hv : lerp(q.hp, hv, 1 - .004 ** rt);
      }
      if (S) for (const [k, s, h, X, Y] of shots.step(rt, tm0, sv, S.b.b.map(b => b[0]), id => { const b = S.b.b.find(q => q[0] === id); return !b || (id === me ? down > 0 : b[6] > 0) && !shots.dying(id) ? null : at(id); }, (o, id) => { const a = body(o), b = body(id); return o !== id && a && b && !b[7] && !ghosts.includes(id) && a[10] !== b[10]; })) {
        if (k === "touch") {
          const point=s.points?.[h], q=move[h];
          if(point && q) { point.px=q.x; point.py=q.y; }
          if(s.mine || h===me) fx.glance(X,Y,s.mine);
        }
        if (k === "gone") { if (s.blast) boomFx(X, Y, s.blast); else if (!s.seen.length) fx.burst(X, Y, 4, { c: s.g === 4 ? ["#fff", "#fff3c4"] : ["#ffe9a0", "#fff"], v: 130, l: .22, s: 5 }); } if (k === "land") {
          // 這一格先算了未命中的血量，接觸確定才更新。
          const target = move[h.id];
          if(target) {
            target.hv=Math.max(0,target.hv-h.dmg);
            target.push=h.data[3];
          }
          // 延遲確認時，只重播同一幀的腳圈和彈點。
          const point=h.replay || h.area || h.point;
          if(target) target.land=now;
          if(point && target) {
            if(point.px!==undefined && Math.hypot(target.x-point.x,target.y-point.y)>point.r+A.R) {
              target.x=point.px; target.y=point.py;
            }
            if(point.r<=60 || glare()) fx.contact(point.x,point.y,point.r);
          } else if(s && !s.blast) fx.contact(s.x,s.y,s.rad);
          if (window.HL && s) { const [a, b] = at(h.id); HL.push([Math.hypot(a - s.x, b - s.y) - A.R - (s.blast || s.rad), s.g, s.k, !!s.mine, !!s.dead, h.id === me ? "me" : "o", Math.round(s.d || 0)]); } event(h.data, !!h.ko); if (h.ko) event(h.ko); }
      }
      const fell = down > 0 && !shots.dying(me);
      // 開火：按著就連發。沒拖就自動瞄，拖了就照手指的方向
      const held=!!(aim || key.Space);
      if (!held || now>=lockUntil || down || my?.[7] || over) focus=null;
      const trigger = aim || tap; // 短按留到真的射出一發
      if (!held) prey=null;
      let man = null; if (trigger && P) {
        if (trigger.m) { const m = scr(); man = Math.atan2((trigger.y - m[1])/PITCH, trigger.x - m[0]); }
        else if (trigger.id !== undefined) { const dx = trigger.x - trigger.x0, dy = trigger.y - trigger.y0; if (Math.hypot(dx, dy) > 14) man = Math.atan2(dy/PITCH, dx); }
      } else if (mouse && P && !e.see) { const m = scr(); face = lerpA(face, Math.atan2((mouse[1] - m[1])/PITCH, mouse[0] - m[0]), 1 - .00001 ** rt); }
      if (P && go && !down && !over) {
        if (trigger || key.Space) {
          const weapon=G.GUNS[gi()];
          const target=man===null && !my[7] ? G.autoAim(P,foes(),weapon,G.phoneLead(lag),weapon.range,prey) : null;
          if(held) prey=target?.[3].id ?? null;
          if(man!==null) face=man;
          else if(target) face=target[0];
          else if(ml>.15) face=Math.atan2(my1,mx);
          if(focus!==target?.[3].id) focus=null;
          if(now>=next && shoot(face,now)) {
            tap=null;
            if(target) {
              focus=target[3].id;
              lockUntil=now+Math.min(300,weapon.cd*1000+35);
            }
          }
        } else if (ml > .15 && P.b.cd <= 0 && !mouse) face = lerpA(face, Math.atan2(my1, mx), 1 - .000001 ** rt);
      }
      PITCH=clamp((H-72)/(W-112),.51,.7);
      const scale=Math.min((W-112)/A.W,(H-72)/(A.H*PITCH));
      const cam=P && !e.see ? G.gunCamera(P,W,H) :
        {cx:A.W/2,cy:A.H/2,z:scale,sy:scale*PITCH};
      if (P && !e.see) {
        const want=G.padShift(rows().filter(b=>b[0]!==me && !b[6] && b[10]!==my0() && move[b[0]]).map(b=>{
          const q=move[b[0]]; return {x:(q.x-cam.cx)*cam.z+W/2,y:(q.y-cam.cy)*cam.sy+H/2+28};
        }),W,H);
        pan+=(want-pan)*(1-Math.exp(-rt*7)); cam.cx+=pan/cam.z;
      }
      const {cx,cy,z,sy}=cam;
      if (move[me]) move[me].a=face;
      PITCH=sy/z;
      const vw=W/z/2, vh=H/sy/2, o=jolt(now), ox=W/2+o[0], oy=H/2+28+o[1];
      view=[cx,cy,z];
      // 停格：畫布留著命中那一格。畫布換過大小就得重畫，倒數聲照響。
      if(now<frozen && !fresh && drawn===e.el.width) {
        if(e.g.ph!=="count" && !over) e.feel?.clock(left);
        return;
      }
      fresh=false; drawn=e.el.width;
      x.fillStyle="#381b11"; x.fillRect(0,0,W,H); x.save(); x.translate(ox,oy);
      x.scale(z,sy); x.translate(-cx,-cy); x.drawImage(floor,-60,-60,A.W+120,A.H+120);
      const frame=buf[buf.length-1];
      if (frame?.duel) {
        const d=G.BORDER;
        x.beginPath(); x.rect(0,0,A.W,A.H); x.rect(d,d,A.W-2*d,A.H-2*d);
        x.fillStyle="#210e09bd"; x.fill("evenodd");
        x.strokeStyle="#ffce68"; x.lineWidth=7; x.strokeRect(d,d,A.W-2*d,A.H-2*d);
      }
      const used=[];
      const inV = (X, Y, m = 90) => Math.abs(X - cx) < vw + m && Math.abs(Y - cy) < vh + m, ents = WL.map((w, i) => ({ y: w[1] + w[3], d: () => inV(w[0] + w[2] / 2, w[1] + w[3] / 2, 190) && x.drawImage(wallS[i], w[0] - 14, w[1] - 44, w[2] + 28, w[3] + 72) }));
      if (!S) { ents.sort((a, b) => a.y - b.y).forEach(q => q.d()); x.restore(); return; }
      for (const c of items) {
        if (!c[1]) continue; // 忽略舊房間的湯碗
        const X = c[2], Y = c[3]; if (!inV(X, Y)) continue;
        const pulse = fx.calm ? 0 : Math.sin(T * 5 + c[0]);
        ell(x,X,Y,35,35);
        x.fillStyle = "rgba(255,207,51,.32)"; x.fill(); x.strokeStyle = "#ffdf67"; x.lineWidth = 4; x.stroke();
        x.save(); x.translate(X,Y); x.scale(1,1/PITCH);
        put(x,Q.pickS(G.GUNS[c[1]].k),0,-9+pulse*2,clamp(.62/z,.76,1.12));
        x.restore();
        used.push({x:ox+(X-cx)*z,y:oy+(Y-cy)*sy,w:z*35,h:z*35});
      }
      // 瞄準線
      if (P && !fell && !my[7] && go && !over && man !== null) {
        const r = 76;
        x.save(); x.translate(P.x, P.y); x.rotate(face);
        x.strokeStyle = "#fff3dc"; x.lineWidth = 6;
        x.beginPath(); x.moveTo(40, 0); x.lineTo(r, 0); x.stroke(); x.restore();
      }
      for (const b0 of S.b.b) {
        if (!body(b0[0])) continue;
        const mine1 = b0[0] === me && P, b = mine1 ? my : b0, q = move[b[0]], X = q.x, Y = q.y, dn = mine1 ? fell : b[6] > 0 && !shots.dying(b[0]); q.down=dn && q.land!==now;
        if (!inV(X,Y)) continue; const c = col(b);
        ents.push({ y: mine1?Infinity:Y, d: () => {
          ell(x, X, Y + 12, 33, 22); x.fillStyle = "rgba(20,5,0,.4)"; x.fill(); ell(x, X, Y, A.R, A.R); x.strokeStyle = c; x.lineWidth = 6; x.stroke(); if (mine1) { ell(x, X, Y, A.R + 6, A.R + 6); x.strokeStyle = "#ffcf33"; x.lineWidth = 3; x.stroke(); }
          if (mine1 && source && T<source.end) {
            x.save(); x.translate(X,Y); x.rotate(source.a);
            x.beginPath(); x.moveTo(82,0); x.lineTo(52,-14); x.lineTo(52,14); x.closePath();
            x.fillStyle="#d5261c"; x.fill(); out(x,3,"#fff3dc"); x.restore();
          }
          const kick=Math.min(1,1-(now-(hitAt[b[0]] ?? -1e9))/PUSH), an=q.a, walk=q.m>.12 && !fx.calm;
          const fl=Math.cos(an)<0?-1:1, rc=fx.calm?0:rec[b[0]]||0;
          x.save();
          if(dn && q.land!==now) { x.globalAlpha=.56; x.translate(X,Y); x.rotate(1.35); x.translate(-X,-Y); }
          else if(ghosts.includes(b[0])) x.globalAlpha=.35;
          else if(b[7]) {
            x.save(); x.translate(X,Y-20/PITCH); x.scale(1,1/PITCH);
            ell(x,0,0,47,47); x.fillStyle="#e5ffff55"; x.fill(); out(x,3,"#fff");
            x.beginPath(); x.arc(0,0,47,-Math.PI/2,-Math.PI/2+Math.PI*2*b[7]/1.1);
            out(x,5,"#8ff4ff");
            x.beginPath(); x.arc(0,0,39,3.65,4.28); out(x,6,"#fff");
            x.restore(); x.globalAlpha=.82;
          }
          x.translate(X-Math.cos(an)*rc*5,Y-Math.sin(an)*rc*5-(walk?Math.abs(Math.sin(q.ph))*q.m*5:0)-3);
          if(kick>0 && !fx.calm) {
            const push=11*kick*kick;
            x.translate(push*Math.cos(q.push),push*Math.sin(q.push));
          }
          // 槍管與彈道同角度，只有人物站直。
          const gun=()=>{
            x.save(); x.rotate(an); x.scale(1,fl);
            put(x,Q.gunS(G.GUNS[b[14]].k),36-rc*7,4,.96);
            x.restore();
          };
          const up=Math.sin(an)<-.25;
          // 第一格決定造型，載入中不切換成隨機角色。
          if (!("actor" in q)) q.actor=e.who(b[0],"run") || null;
          const actor=q.actor;
          if(up && !dn) gun();
          x.save(); x.scale(.86,.86/PITCH);
          if(kick>0 && !fx.calm) x.scale(1+.12*kick,1-.08*kick);
          if(actor) actor.draw(x,0,22,105,{a:an,ph:fx.calm?0:q.ph,m:walk});
          else if (e.face) {
            const img=e.face(b[0]);
            if (img) x.drawImage(img,-43,-67,86,86);
            else runner(x,b[9],an,walk,q.ph);
          } else runner(x,b[9],an,walk,q.ph);
          x.restore();
          if(!up && !dn) gun();
          if(now-(white[b[0]] ?? -1e9)<WHITE && frozen-now<=60) { x.globalAlpha=.75; ell(x,0,-14,25,32); x.fillStyle="#fff"; x.fill(); }
          x.restore();
          if(mine1) {
            x.beginPath(); x.ellipse(X,Y,A.R,A.R,0,0,Math.PI);
            out(x,8,INK); out(x,5,"#ffcf33");
          }
        } });
      }
      for (const s of shots.L) if (s.mine || s.lag !== undefined) ents.push(draw1(x, s));
      ents.sort((a, b) => a.y - b.y).forEach(q => q.d()); fx.draw(x); x.restore();
      const names=L.map((b,i)=>{
        const q=move[b[0]];
        if (!q) return {id:b[0],tm:b[10],score:b[8],down:true};
        return {id:b[0],tm:b[10],score:frame?.duel ? frame.kills[i] : b[8],x:ox+(q.x-cx)*z,y:oy+(q.y-cy)*sy,
          down:q.down,r:38*z,up:(b[0]===me && !e.see ? G.ME_UP : 60)*z,hp:q.hv,focus:focus===b[0]};
      });
      const scores=frame.verdict?.sc || frame.sc;
      const target=focus && names.find(p=>p.focus && !p.down);
      if (target) {
        const r=Math.max(17,36*z), a=target.x, y=target.y-18*z;
        ell(x,a,y,r,r); out(x,4,"#6b2d0a"); out(x,2.5,"#ffe248");
        x.beginPath();
        for(const sign of [-1,1]) {
          x.moveTo(a+sign*(r-6),y); x.lineTo(a+sign*(r+4),y);
          x.moveTo(a,y+sign*(r-6)); x.lineTo(a,y+sign*(r+4));
        }
        out(x,3,"#fffad9");
      }
      // 貼身時別人的名字會壓到我的臉、槍口或名字，就先不畫；多留八點才放回來，避免閃爍。
      const self=!e.see && P && names.find(p=>p.id===me && !p.down);
      const tipX=70*z*Math.cos(face), tipY=70*sy*Math.sin(face)-3;
      const clearMe=p=>{
        if(!self || p===self || p.down) return p;
        const pad=hush.has(p.id)?8:0, half=nameWidth(raw(p.id),14)/2, w=Math.max(23,half)+pad, h=13+pad;
        const a=clamp(p.x,half+2,W-half-2)-self.x, y=Math.max(62,p.y-p.up-16)-self.y;
        const over=(l,r,t,b)=>a+w>l && a-w<r && y+h>t && y-h<b;
        const hit=over(-28,28,-self.up-29,8) || over(Math.min(0,tipX),Math.max(0,tipX),Math.min(0,tipY)-6,Math.max(0,tipY)+6);
        hush[hit?"add":"delete"](p.id);
        return hit ? {...p,down:true} : p;
      };
      const title=frame.duel || nt ? gunTitle(L.length,e.g.goal || 3,left,scores) : "放倒最多贏";
      const display=()=>{
        const notice=final || (T<until ? message : "");
        if(e.see && notice) used.push({x:W/2,y:H-20,w:W/2,h:20});
        labels(x,W,H,names.map(clearMe),left,title,used,true,[],scores,won);
        const banner=(str,a,y,max,fill)=>{
          const width=Math.min(max,nameWidth(str,15)+16);
          rr(x,a-width/2,y-12,width,24,7); x.fillStyle=fill; x.fill();
          label(x,str,a,y,15,"#fff6d9",{f:BODY,w:900},Math.min(1,(width-8)/nameWidth(str,15)));
        };
        if(e.see) {
          if(notice) banner(notice,W/2,H-20,W-20,"#64170f");
        } else if(P) {
          const key=scores.join(",");
          if(key!==lastScore) {
            lastScore=key;
            const rank=1+scores.filter(v=>v>my[8]).length;
            gap=nt ? gunGap(scores,my0()) :
              "你 "+my[8]+" 分　"+(scores.every(v=>v===my[8]) ? "平手" :
                (scores.filter(v=>v===my[8]).length>1?"並列":"")+"第 "+rank+" 名");
          }
          e.gunStatus?.(gap,notice);
          const space=Math.min(158,W/2-66-(nt ? (W<680?34:41)*nt : 86));
          const weapon=G.GUNS[gi()].n+" "+(gi()?Math.max(0,ammo())+"發":"不限發");
          banner(weapon,55+space/2,24,space,"#461e12");
        }
      };
      if (e.see || !P || over) { display(); return; }
      // 搖桿和按鈕
      const stick = (s, X, Y, c, lab) => { x.globalAlpha *= s ? .95 : .83; ell(x, X, Y, 58, 58); x.fillStyle = "rgba(22,8,4,.4)"; x.fill(); x.strokeStyle = "rgba(255,243,220,.55)"; x.lineWidth = 3; x.stroke(); const dx = s && !s.m ? s.x - X : 0, dy = s && !s.m ? s.y - Y : 0, d = Math.hypot(dx, dy), k = d > 48 ? 48 / d : 1; ell(x, X + dx * k, Y + dy * k + 3, 29, 29); x.fillStyle = shade(c, -.4); x.fill(); ell(x, X + dx * k, Y + dy * k, 29, 29); x.fillStyle = c; x.fill(); if (lab) label(x, lab, X + dx * k, Y + dy * k + 1, 28, INK); x.globalAlpha = 1; };
      const jy=H-70;
      for (const a of [66,W-66]) used.push({x:a,y:jy,w:53,h:54,pad:true});
      x.save(); x.globalAlpha=Math.max(.34,padAlpha(names,66,jy)); x.translate(66,jy); x.scale(.8,.8);
      stick(joy?{x:mx*38,y:my1*38}:null,0,0,"#fff3dc","走"); x.restore();
      x.save(); x.globalAlpha=Math.max(.34,padAlpha(names,W-66,jy)); x.translate(W-66,jy); x.scale(.8,.8);
      stick(aim?{x:aim.x-aim.x0,y:aim.y-aim.y0}:null,0,0,"#ffcf33","射"); x.restore();
      display();
      window.App && window.probe?.({ now, me: [P.x, P.y], err: P.err, down, op: S.b.b.filter(b => b[0] !== me).map(b => [b[0], move[b[0]].x, move[b[0]].y]) });
    }
  };
}
