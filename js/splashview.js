import { tagLayout, teamMark, TAU, clamp, lerp, sprite, put, shade, rr, ell, lg, rg, label, BODY } from "./fx.js";
import { Playout, between, Walker, Crowd } from "./sync.js";
import { poseS } from "./arcade.js";
import { sfx, buzz } from "./audio.js";
import { teamName } from "../shared/engine.js";
import * as G from "../shared/splash.js";
const { X, Y, W, H, S, R } = G, BW = W * S, BH = H * S;

// 水柱一口氣噴滿整格。下一包已經困住也不能提早變水泡。
// 自己先看預測噴水，水泡和救援等伺服器確認。
export class SplashSync {
  constructor(me, map, send) {
    this.me = me; this.send = send; this.buf = []; this.players = {};
    this.field = { map, grid: [], occ: Array(W * H) };
    this.walk = (b, dt) => G.move(this.field, b, dt);
  }
  reset(m, now) {
    this.rejoin = false; this.stepped = now; this.buf.length = 0; this.play = new Playout(); this.crowd = new Crowd();
    this.frame = m; this.players = {}; this.P = null; this.queue = []; this.jets = []; this.nextPut = 0;
    for (const q of m.b) {
      this.players[q[0]] = { id: q[0], x: q[1], y: q[2], a: q[3], row: q, ph: 0, m: 0, hit: 0 };
      if (q[0] === this.me) {
        this.P = new Walker(q, this.walk, 1/120); this.P.n = q[11];
        Object.assign(this.P.b, { vx: q[20], vy: q[21], a: q[3] });
      }
    }
  }
  push(m, now) {
    const old = this.latest; if (old && m.at <= old.at) return;
    if (!old || old.rd !== m.rd || old.r !== m.r || this.rejoin || m.at - old.at > 500 || now - this.play.last > 1500) this.reset(m, now);
    else if (m.e.length) {
      // 同一包內剛被噴到就被戳破，至少留一格讓大家看清楚。
      const instant = m.e.filter(v => v[0] === "hit" && !m.b.find(q => q[0] === v[1])[4]);
      if (instant.length) {
        const cut = m.e.findIndex(v => (v[0] === "out" || v[0] === "save") && instant.some(h => h[1] === v[1]));
        const rows = m.b.map(q => {
          const hit = instant.find(h => h[1] === q[0]);
          if (!hit) return q;
          const p = q.slice(); p[1] = hit[2]; p[2] = hit[3]; p[4] = 5; p[6] = 0; return p;
        });
        this.queue.push({ ...m, b: rows, pause: 0, sc: old.sc, e: m.e.slice(0,cut) }, { ...m, e: m.e.slice(cut) });
      } else this.queue.push(m);
    }
    this.latest = m; this.buf.push(m); if (this.buf.length > 45) this.buf.shift(); this.play.push(m.at, now);
    const q = this.self = m.b.find(b => b[0] === this.me);
    if (!q) return;
    const f = this.field;
    if (f.tiles !== m.grid) { f.tiles = m.grid; f.grid = Array.from(m.grid, Number); }
    f.occ.fill(0); f.flood = m.flood;
    for (const s of m.balls) f.occ[s[0]] = 1;
    const p = this.P;
    if (q[6] || q[19] || m.pause) p.warp(q[1], q[2]);
    else {
      this.play.echo(p.ack(q, now));
      // 對帳位移不能把人移進隔壁的箱子或水球。
      const i = G.cell(p.b.x, p.b.y);
      if (i !== G.cell(q[1], q[2]) && (f.grid[i] || f.occ[i])) {
        p.warp(q[1], q[2]); p.b.vx = q[20]; p.b.vy = q[21];
      }
    }
    Object.assign(p.b, { bubble: q[4], down: q[6], kick: q[15], fast: q[16], slow: q[17], away: q[19] });
  }
  sendInput(m) { return this.send({ ...m, rd: this.latest.rd, r: this.latest.r }); }
  canPress() {
    const q = this.self, m = this.latest;
    if (!q || this.rejoin || m.pause || m.end || !m.l || q[19] || q[13] > 0) return false;
    if (q[6]) return m.b.some(o => !o[6] && !o[19] && !o[4] && o[10] !== q[10]);
    if (q[4]) return true;
    return this.stepped >= this.nextPut && q[5] > 0 && G.free(this.field, G.cell(this.P.x, this.P.y));
  }
  press() {
    if (!this.canPress() || this.sendInput({ k: "f", l: this.lag || 0 }) === false) return false;
    if (!this.self[6] && !this.self[4]) this.nextPut = this.stepped + 200;
    return true;
  }
  step(now, dt, mx, my) {
    if (!this.latest) return [];
    if (now - this.stepped > 1500) { const m = this.latest; this.latest = null; this.push(m, now); dt = 0; }
    this.stepped = now;
    const time = this.play.time(now, dt), batch = this.queue[0], due = batch && batch.at <= time;
    const tm = due ? batch.at : time, { a, b, k } = between(this.buf, tm);
    this.lag = this.play.ahead(now) - tm;
    if (this.P && !this.latest.pause && !this.rejoin) {
      const m = this.P.step(mx, my, now, dt); if (m) this.sendInput({ ...m, l: Math.round(this.play.rtt) });
    }
    let ready = true;
    for (let i = 0; i < b.b.length; i++) {
      const q = b.b[i], id = q[0], p = this.players[id], mine = id === this.me;
      const pos = mine ? [this.P.x, this.P.y] : this.crowd.at(id, a.b[i], q, k, dt);
      const impact = batch?.e.find(e => e[1] === id && ["hit", "out", "slow", "save"].includes(e[0]));
      const contact = batch?.e.find(e => e.length === 7 && e[4] === id);
      if ((impact || contact) && batch.at - tm < 75) {
        const f = clamp(1 - (batch.at - tm) / 75, 0, 1);
        pos[0] = lerp(pos[0], impact ? impact[2] : contact[5], f); pos[1] = lerp(pos[1], impact ? impact[3] : contact[6], f);
      }
      const dx = pos[0] - p.x, dy = pos[1] - p.y, d = Math.hypot(dx, dy);
      const f = d ? Math.min(1, 540 * dt / d) : 1;
      if (due && (impact || contact) && f < 1) ready = false;
      p.x = f === 1 ? pos[0] : p.x + dx * f; p.y = f === 1 ? pos[1] : p.y + dy * f;
      p.a = mine ? this.P.b.a : q[3]; p.m = lerp(p.m, Math.min(1, d * f / Math.max(1, G.SPEED * dt)), 1 - Math.exp(-dt * 14));
      p.fall = Math.max(0,(p.fall || 0) - dt); p.ph += dt * (3 + p.m * 11); p.hit = Math.max(0, p.hit - dt);
    }
    const ev = due && ready ? this.queue.shift().e : [];
    if (ready) {
      this.frame = due ? batch : k < 1 ? a : b;
      for (const q of this.frame.b) {
        const p = this.players[q[0]];
        if (!p.row[6] && q[6]) p.fall = .38;
        p.row = q;
      }
    }
    for (let j = this.jets.length - 1; j >= 0; j--) if ((this.jets[j].life -= dt) <= 0) this.jets.splice(j, 1);
    for (const e of ev) {
      if (e[0] === "jet") this.jets.push({ cells: e[2], life: .34 });
      if (e[0] === "hit" || e[0] === "save") this.players[e[1]].hit = .26;
    }
    this.elapsed = clamp((tm - this.frame.at) / 1000, 0, .1);
    this.fuseAge = this.P ? Math.max(0, (this.play.ahead(now) - this.frame.at) / 1000) : this.elapsed;
    return ev;
  }
}

const INK = "#2a1610", GOLD = "#ffcf33", CREAM = "#fff3dc", RED = "#d5261c", SKY = "#6ddfff";
const stroke = (x, w, c = INK) => { x.lineWidth = w; x.strokeStyle = c; x.lineJoin = x.lineCap = "round"; x.stroke(); };
const fill = (x, c, w, ink) => { x.fillStyle = c; x.fill(); if (w) stroke(x, w, ink); };
const box = (x, a, b, w, h, r, c, s, ink) => { rr(x, a, b, w, h, r); fill(x, c, s, ink); };
const oval = (x, a, b, w, h, c, s, ink) => { ell(x, a, b, w, h); fill(x, c, s, ink); };
const line = (x, a, b, c, d, w, col) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); stroke(x, w, col); };
const FONT = BODY.replace("sans-serif", '"Heiti TC",sans-serif');
const word = (x, t, a, b, size, c = CREAM, lw = 0, scale = 1) => label(x, t, a, b, size, c, { f: FONT, w: 900, o: lw ? INK : "", lw }, scale);
const COLORS = ["#52b8ff", "#ff6344"];
const lamp = () => sprite("spLamp", 84, 152, x => {
  for (let i = -2; i <= 2; i++) line(x, i * 2, 38, i * 4, 62 - Math.abs(i) * 4, 4, "#ed9224");
  for (const y of [-49, 35]) box(x, -17, y, 34, 13, 4, GOLD, 4);
  oval(x, 0, 0, 35, 42, lg(x, -36, 0, 36, 0, "#881706", "#fa3d1d", "#ff712a", "#a1170c"), 4);
  for (let i = -2; i <= 2; i++) {
    x.beginPath(); x.moveTo(i*5, -40); x.bezierCurveTo(i*22, -23, i*22, 23, i*5, 40); stroke(x, 2, "#76190066");
  }
  oval(x, -16, -21, 5, 8, "#fff4a177"); word(x, "炒", 0, 0, 32, CREAM, 4);
}, 2);
const fabric = () => sprite("spCloth", 96, 48, x => {
  x.fillStyle = "#531c11"; x.fillRect(-48, -24, 96, 48);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = 1; k < 5; k++) {
    x.beginPath(); x.arc(i*96 + (j%2)*48, j*24 + 24, k*6, Math.PI, TAU); stroke(x, 1.5, "#722b17");
  }
}, 1);
function floor(map) {
  return sprite("spFloor" + map, BW + 56, BH + 56, x => {
    x.translate(-BW/2, -BH/2);
    box(x, -20, -16, BW+40, BH+40, 18, "#611e0a", 7);
    box(x, -20, -22, BW+40, BH+40, 18, "#e25424", 6);
    box(x, -13, -15, BW+26, BH+26, 10, "#ffcd59", 3);
    box(x, -5, -5, BW+10, BH+10, 6, ["#693920", "#274952", "#482b1c"][map], 4);
    for (let i = 0; i <= W; i++) for (const y of [-10, BH+9]) oval(x, i*S, y, 3, 3, "#a93916");
    const tile = [["#edbc7c","#dca768"],["#bfe6e7","#a6d1dd"],["#dc9865","#cf8755"]][map];
    for (let i = 0; i < W*H; i++) {
      const c = tile[i%2]; x.save(); x.translate(X(i), Y(i));
      box(x, -31, -31, 62, 62, 5, shade(c,-.18));
      box(x, -31, -31, 62, 59, 5, c);
      line(x, -26,-29,26,-29, 3,"#fffadc5c");
      if (map === 1) for (const a of [-10, 12]) line(x, a-12, 17, a+10, -16, a < 0 ? 8 : 3, "#ffffff40");
      else for (let j=0;j<3;j++) oval(x,(i*17+j*23)%51-25,(i*13+j*4)%48-24,2+j,1.6,"#68240d25");
      if (i%23 === 2 && map !== 1) {
        oval(x, 0,0,20,20,"#58362842",2,"#64331b66");
        for (let j=-1;j<=1;j++) line(x,j*9,-12,j*9,12,4,"#49241466");
      }
      if (map === 2 && G.belt(i)) {
        box(x,-32,-29,64,58,2,"#623729",3);
        for (let j=-1;j<=1;j++) box(x,j*21-9,-24,18,48,3,"#99603c");
      }
      x.restore();
    }
  }, 1.4);
}
function crate(k, map) {
  return sprite("spCrate"+k+map, 76, 84, x => {
    box(x,-30,-20,64,55,8,"#32130860");
    if (k === 1) {
      const c = ["#6f4337","#467189","#814033"][map];
      box(x,-30,-29,60,57,8,shade(c,-.33),4);
      box(x,-30,-36,60,52,8,lg(x,0,-36,0,16,shade(c,.42),c),4);
      line(x,-23,-31,23,-31,3,"#fff6da85");
      box(x,-20,-24,40,30,5,"#321d1b",2);
      for (let j=-1;j<=1;j++) box(x,-17,-12+j*8,34,4,2,shade(c,.26));
      for (const a of [-23,23]) oval(x,a,10,2.5,2.5,GOLD);
      for (const a of [-17,0,17]) line(x,a,21,a,24,5,c);
    } else if (k === 2) {
      box(x,-29,-30,58,58,5,"#924425",4);
      box(x,-29,-35,58,52,5,"#e08a38",4);
      for (let j=-1;j<=1;j++) box(x,-23,j*13-15,46,13,2,j?"#be6022":"#dc7828",2,"#793719");
      for (const a of [-1,1]) {
        line(x,-21,-9+a*19,21,-9-a*19,13,"#7a361a"); line(x,-21,-9+a*19,21,-9-a*19,8,"#ffc36a");
        for (const j of [-1,1]) oval(x,21*j,-9-a*j*19,2.6,2.6,INK);
      }
      line(x,-21,22,21,22,2,"#f2a557");
    } else {
      box(x,-28,-23,56,50,5,"#b5c9bd",4);
      box(x,-30,-33,60,48,6,"#fff8de",4);
      for (const j of [-1,1]) { box(x,j*18-4,-31,8,56,1,"#2b8e98"); line(x,j*18,-30,j*18,12,2,"#98e2d8"); }
      x.rotate(-.15); box(x,-11,-20,22,22,2,RED); word(x,"鮮",0,-9,16);
    }
  }, 1.8);
}
const balloon = (bubble = false) => sprite("spBall"+bubble, 84, 90, x => {
  if (!bubble) {
    oval(x,0,21,27,10,"#3b1a1266");
    box(x,-7,-34,14,13,4,RED,3); line(x,-6,-25,6,-25,5,GOLD);
  }
  const r = bubble ? 36 : 25;
  oval(x,0,0,r,r, bubble ? rg(x,-9,-11,1,49,"#eaffff0f","#85ffff42","#00addbe6") : rg(x,-9,-12,2,36,"#bcfffa","#18cada","#0966a7"),4,bubble?"#006785":INK);
  x.beginPath(); x.arc(0,0,r-4,.35,2.04); stroke(x,3,"#abffff");
  ell(x,-r*.45,-r*.52,r*.26,r*.13,-.7); fill(x,"#fff"); oval(x,-r*.68,-r*.2,2,2,"white");
  if (!bubble) { oval(x,5,6,5,4,"#73edff"); oval(x,12,-2,2,2,"white"); }
}, 2);
const item = k => sprite("spItem"+k, 68, 72, x => {
  oval(x,0,20,24,9,"#38170955"); box(x,-23,-24,46,48,12,"#963411",4);
  box(x,-23,-28,46,46,12,k===5?"#b5ffb2":"#ffd753",4); line(x,-14,-23,14,-23,3,CREAM);
  word(x, ["","球","遠","速","踢","針"][k],0,-4,29,INK);
}, 2);
const water = wet => sprite("spWater"+wet,64,64,x=>{
  box(x,-32,-32,64,64,wet?0:8,wet?"#147894eb":"#19d7ff",3,wet?"#247f96":"#0186b6");
  for (let j=-1;j<=1;j++) {
    x.beginPath(); x.moveTo(-29,j*16); x.quadraticCurveTo(-18,j*16+11,-7,j*16);
    x.quadraticCurveTo(7,j*16+11,16,j*16); x.quadraticCurveTo(25,j*16+9,34,j*16);
    stroke(x,wet?3:5,wet?"#9beef6a0":"#e8ffff");
  }
}, 1.5);

export function splash(e) {
  const placeTag = tagLayout();
  const { me, fx, see } = e, map = e.g.map, team = !!e.g.A, net = new SplashSync(me, map, m => e.sess.live(m));
  const keys = {}, ids = [...e.g.order, ...Object.keys(e.g.cpu || {})], backdrop = floor(map), chest = [null, crate(1,map), crate(2,map), crate(3,map)];
  for (const id of ids) e.who?.(id, "kid");
  const before = G.snap(G.fromGame(e.g, () => .36));
  let t = 0, joy, press = 0, hint = "", hintT = 0, pattern, lastRound = 0, follow;
  const name = id => id === me ? "你" : [...(e.g.cpu?.[id]?.name || e.c.raw(id))].slice(0,3).join("");
  function fire() { if (e.live()) net.press(); }
  function tap() { press = .16; buzz(10); sfx("tap"); }
  function pointer(v) {
    const rect = e.el.getBoundingClientRect(), a = v.clientX - rect.left, b = v.clientY - rect.top;
    v.preventDefault();
    if (v.type === "pointerdown") {
      if (a < 60 && b < 60) return;
      e.el.setPointerCapture?.(v.pointerId);
      if (a > e.W/2) fire();
      else joy = { id: v.pointerId, x: a, y: b, dx: 0, dy: 0 };
    } else if (joy?.id === v.pointerId) {
      if (v.type === "pointermove") {
        const dx = a - joy.x, dy = b - joy.y, len = Math.hypot(dx,dy), k = len > 7 ? 7/len : 1;
        joy.active = len >= 7;
        joy.dx = dx*k; joy.dy = dy*k; joy.x = a - joy.dx; joy.y = b - joy.dy;
      }
      else joy = null;
    }
  }
  function key(v) {
    if (!["KeyW","KeyA","KeyS","KeyD","Space"].includes(v.code)) return;
    v.preventDefault(); keys[v.code] = +(v.type === "keydown");
    if (v.code === "Space" && keys.Space && !v.repeat) fire();
  }
  const blur = () => { joy = null; for (const k in keys) keys[k] = 0; };
  const listeners = { keydown: key, keyup: key, blur };
  if (!see) {
    for (const k in listeners) addEventListener(k, listeners[k]);
    for (const k of ["pointerdown","pointermove","pointerup","pointercancel","lostpointercapture"]) e.on(k, pointer);
  }
  const apply = m => {
    if (m.k !== "splash" || m.r !== e.g.r) return;
    const old = net.self;
    net.push(m, performance.now());
    const q = net.self;
    if (q && old && (q[18] > old[18] || q[6] && q[13] > old[13])) tap();
  };
  function effects(ev) {
    let sprayed = false;
    for (const [k,id,a,b,by] of ev) {
      if (id === me && (k === "put" || k === "help")) tap();
      if (k === "jet") {
        if (!sprayed) { sfx("spray"); fx.shake(4); sprayed = true; }
        for (const i of a) fx.burst(X(i),Y(i),5,{ c:["#fff",SKY,"#54efea"], v:150, l:.38, s:6, up:75, g:390 });
      }
      if (k === "help") fx.pop("救我！",clamp(a,72,BW-72),Math.max(75,b-60),GOLD,34);
      if (k === "land") { fx.ring(a,b,S,SKY,.3,9); fx.burst(a,b,12,{ c:SKY, v:154 }); sfx("squish"); }
      if (k === "save" || k === "out" || k === "hit") {
        fx.ring(a,b,62,k==="save"?"#a8ff96":CREAM,.26,6);
        if (k !== "hit") {
          const x = clamp(a,72,BW-72);
          let y = Math.max(65,b-32);
          for (const pop of fx.t) if (Math.abs(pop.x-x)<115 && Math.abs(pop.y-y)<42) y=pop.y<110 ? pop.y+48 : pop.y-48;
          fx.pop(k === "save" ? "得救！" : "出局！",x,y,GOLD,32);
        }
        if (by === me && id !== me && k === "hit") { e.feel?.impact(false); buzz(12); }
        if (id === me) { if (k !== "save") e.feel?.impact(true); fx.stop = .065; fx.shake(10); buzz(k === "save" ? [12,38,12] : k === "out" ? [48,25,75] : 38); sfx(k === "out" ? "ko" : k === "hit" ? "squish" : "ding"); }
      }
      if (k === "item") {
        fx.burst(X(a),Y(a),9,{c:GOLD, k:"bit", v:115});
        if (id === me) { hint = G.ITEMS[b-1]; hintT = 1.2; sfx("coin"); buzz(12); }
      }
      if (k === "flood") { sfx("pour"); fx.shake(6); }
      if (k === "point") { if (id === net.players[me]?.row[10]) e.feel?.score(); sfx("win"); fx.stop = .08; }
    }
  }
  const names = [], alive = p => p && !p.row[6] && !p.row[19];
  function player(x,p,crowded) {
    const q = p.row, id = p.id, mine = id === me, c = team ? COLORS[q[10]] : mine ? GOLD : "#ff5036";
    if (q[19]) return;
    const side = q[6], f = side ? 1 - (p.fall || 0)/.38 : 0;
    const portrait = e.H > e.W, left = p.x < BW/2;
    const edgeX = portrait ? left ? 62 : BW-62 : left ? -S/2 : BW+S/2;
    const a = lerp(p.x,edgeX,f), b = lerp(p.y,portrait ? BH+125 : p.y,f) - Math.sin(f*Math.PI)*48;
    const pulse = Math.sin(p.ph), jump = Math.abs(pulse)*p.m*6, hit = Math.sin(p.hit/.26*Math.PI);
    oval(x,a,b+6,25,12,"#30150b77");
    oval(x,a,b,R,R,mine?"#ffc2248c":c+"77",mine?14:8,INK);
    oval(x,a,b,R,R,"transparent",mine?10:4,mine?GOLD:c);
    const actor = e.who?.(id, "kid"), moving = p.m > .12 && !q[4] && !side;
    x.save(); x.translate(a,b-jump-(q[4]?9+4*pulse:0));
    const h = 1+hit*.17+pulse*.028;
    x.scale(h,1/h); if (q[7]) x.globalAlpha = .73 + .23*Math.sin(t*21);
    if (crowded) x.scale(1.09,1.09);
    if (actor) actor.draw(x,0,11,128,{ a:p.a, ph:p.ph, m:moving });
    else { x.translate(0,-15); x.rotate(p.a); x.scale(.77,Math.cos(p.a)<0?-.77:.77); put(x,poseS(q[9],+moving,Math.floor(p.ph*8/TAU)&7),0,0); }
    x.restore();
    if (mine) { x.beginPath(); x.arc(a,b,R,.15,Math.PI-.15); stroke(x,6,GOLD); }
    if (q[4]) {
      put(x,balloon(true),a,b-25,1.04+.045*pulse);
      x.beginPath(); x.arc(a,b-25,39,-Math.PI/2,TAU*q[4]/5-Math.PI/2); stroke(x,5,GOLD);
    }
    if (q[17]) put(x,water(false),a,b,.36,0,.78);
    p.px = a; p.py = b; p.high = actor ? 104 : q[4] ? 85 : 61;
  }
  // 名牌最後貼，先留自己的位置。撞到別人的名牌或頭就換邊。
  function badge(x,p,z,people) {
    const q = p.row, id = p.id, mine = id === me, a = p.px, b = p.py, c = COLORS[q[10]];
    if (q[19] || q[6]) return;
    const crowded = people.length >= 8;
    const tag = (mine ? "你" : crowded ? [...name(id)].slice(0,2).join("") : name(id)) + (q[4] ? " "+Math.ceil(q[4]) : "");
    const s = Math.max(mine?25:21,(e.tv?24:mine?16:p===follow?13:crowded?12:13)/z), width = s * [...tag].length + 12;
    const h = mine ? s*.8+8 : s*.65+4, above = Math.max(p.high,68+h), below = 26+h;
    const spot = placeTag(id,names,BW,BH,a,b,width/2+5,h,[-above,below,-above-42,below+42],mine||p===follow);
    if (team || !spot) teamMark(x,a,b,team?q[10]:-1,5/z,c);
    if (!spot) {
      // 角落擠滿人時，自己的標記留在腳下。
      if (mine) {
        const r = 8/z, y = Math.min(BH-r,b+12);
        oval(x,a,y,r,r,GOLD,3,INK);
        word(x,"你",a,y,12/z,INK);
      }
      return;
    }
    const {x:cx,y} = spot;
    x.globalAlpha = crowded && !mine && p!==follow ? .94 : 1;
    box(x,cx-width/2,y-s*.65,width,s*1.3,9,mine?GOLD:team?c:INK,4);
    word(x,tag,cx,y,s,mine||team?INK:CREAM);
    x.globalAlpha = 1;
    if (mine) {
      x.beginPath(); const d = y < b ? 1 : -1;
      x.moveTo(cx-9,y+d*s*.58); x.lineTo(cx+9,y+d*s*.58); x.lineTo(cx,y+d*(s*.8+6)); fill(x,GOLD);

    }
  }
  function arena(x,m,z) {
    names.length = 0;
    put(x,backdrop,BW/2,BH/2);
    const wet = m.flood, warn = wet < 5 && m.l <= G.LIMIT - 28 + wet * -3;
    for (let i=0;i<W*H;i++) {
      if (map === 2 && G.belt(i)) {
        const k = G.belt(i), a = X(i) + k * (t*36%16-8);
        for (const j of [-1,1]) line(x,a-9*k,Y(i)+j*12,a+6*k,Y(i),6,GOLD);
      }
      if (+m.grid[i]) put(x,chest[m.grid[i]],X(i),Y(i));
      else if (+m.items[i]) put(x,item(+m.items[i]),X(i),Y(i)+Math.sin(t*5+i)*4);
      if (G.edge(i)<wet) put(x,water(true),X(i),Y(i));
      else if (warn && G.edge(i)===wet) put(x,water(true),X(i),Y(i),1,0,.32+.2*Math.sin(t*11));
    }
    for (const [i,left,range,id,d,rem] of m.balls) {
      const time = Math.max(0,left-(net.fuseAge||0)), k = Math.max(0,(rem-(net.elapsed||0))/.13);
      const a = X(i) - (d%W)*S*k, b = Y(i) - Math.trunc(d/W)*S*k;
      names.push({ x:a, y:b, w:32, h:32 });
      const pulse = Math.sin(t*(time<.65?27:11))*.08;
      if (time<.8) {
        const warnCell = j => {
          if (time) box(x,X(j)-S/2,Y(j)-S/2,S,S,0,"#ff311358",7,"#af1d0eee");
          else put(x,water(false),X(j),Y(j));
        };
        warnCell(i);
        for (const dir of [1,-1,W,-W]) {
          let j = i;
          for (let u=0;u<range;u++) {
            j = G.next(j,dir); if (j<0 || m.grid[j]==="1") break;
            warnCell(j);
            if (+m.grid[j] || m.balls.some(v=>v[0]===j)) break;
          }
        }
      }
      if (!time) continue;
      x.save(); x.translate(a,b); x.scale(1+pulse,1-pulse); ell(x,0,0,36,36); x.strokeStyle="#fffdf6"; x.lineWidth=5; x.stroke(); put(x,balloon(),0,0); x.restore();
      x.beginPath(); x.arc(a,b,28,-Math.PI/2,TAU*time/G.FUSE-Math.PI/2); stroke(x,5,time<.8?RED:id===me?GOLD:CREAM);
    }
    for (const v of net.jets || []) for (const i of v.cells) put(x,water(false),X(i),Y(i),1,0,Math.min(1,v.life*6));
    const people = Object.values(net.players);
    for (const p of people) if (p.id!==me) player(x,p,people.length>=8);
    if (net.players[me]) player(x,net.players[me],people.length>=8);
    for (const [,x0,y0,a,b,l] of m.air) {
      const f = clamp(1-(l-net.elapsed)/G.FLIGHT,0,1);
      oval(x,a,b,S,S,"#8afcff33",4,"#dcfeff");
      const portrait = e.H > e.W;
      const ax = lerp(portrait ? x0 < 0 ? 62 : BW-62 : x0,a,f), ay = lerp(portrait ? BH+125 : y0,b,f)-Math.sin(Math.PI*f)*96;
      names.push({ x:ax, y:ay, w:22, h:22 });
      put(x,balloon(),ax,ay,.64);
    }
    fx.draw(x);
    for (const p of people) if (!p.row[19] && !p.row[6]) names.push({ x:p.px, y:p.py-21, w:30, h:46 });
    // 自己退到場邊後，白色框跟著仍在場上的人。
    const self = net.players[me];
    if (alive(self)) follow = null;
    else if (!alive(follow) || net.players[follow.id] !== follow) follow = people.find(alive);
    const focus = follow || self;
    if (alive(focus)) {
      const r = S*.52, c = follow ? CREAM : GOLD;
      x.save(); x.translate(focus.px, focus.py);
      for (let i=0;i<4;i++) {
        x.beginPath(); x.moveTo(r*.42,r); x.lineTo(r,r); x.lineTo(r,r*.42);
        stroke(x,10,INK); stroke(x,6,c); x.rotate(Math.PI/2);
      }
      x.restore();
      if (focus===self) e.locate?.(self.px,self.py,27);
      badge(x,focus,z,people);
    }
    if (self?.row[6] && !self.row[19] && !self.fall) {
      const r = 10/z;
      oval(x,self.px,self.py+r,r,r,GOLD,4,INK);
      word(x,"你",self.px,self.py+r,14/z,INK);
    }
    for (const p of people) if (p!==focus && p.row[4]) badge(x,p,z,people);
    for (const p of people) if (p!==focus && !p.row[4]) badge(x,p,z,people);
  }
  function controls(x, left, right, y, r, row) {
    const dx = joy?.dx || 0, dy = joy?.dy || 0, k = r*.58/7;
    const cx = left + dx*k, cy = y + dy*k;
    oval(x,left,y+4,r,r,"#240b07",4);
    oval(x,left,y,r,r,"#80341a",4,"#e39a55");
    for (let j=0;j<4;j++) {
      x.save(); x.translate(left,y); x.rotate(j*TAU/4);
      for (const a of [-1,1]) line(x,a*7,-r*.69,0,-r*.83,3,CREAM);
      x.restore();
    }
    oval(x,cx,cy+4,r*.53,r*.53,"#c38959",3);
    oval(x,cx,cy,r*.53,r*.53,CREAM,3);
    word(x,"走",cx,cy,Math.round(r*.45),INK);
    const side = row?.[6], trapped = row?.[4], cd = side ? row[13] : 0, off = !net.canPress();
    const b = y + press*32, text = side ? cd ? Math.ceil(cd)+" 秒" : "丟球" : trapped ? row[14] ? "用針" : team ? "求救" : "連點" : "放球";
    oval(x,right,y+6,r,r,"#852509",4);
    oval(x,right,b,r,r,off?"#a38e71":GOLD,4);
    oval(x,right,b,r-6,r-6,off?"#74543e":RED,2);
    x.beginPath(); x.arc(right,b,r-11,3.65,5.43); stroke(x,3,"#ffae71");
    word(x,text,right,b+1,Math.round(r*.46),CREAM,3);
    if (cd) { x.beginPath(); x.arc(right,b,r-3,-Math.PI/2,(1-cd/5)*TAU-Math.PI/2); stroke(x,5,SKY); }
  }
  function hud(x,w,h,m,z,top) {
    const tall = h>w, small = tall && h<640, tv = see && w>=980, scale = tv ? 1.45 : 1, mid = w/2, margin = (w-BW*z)/2;
    const p = net.players[me]?.row, mine = p?.[10], side = p?.[6], trapped = p?.[4], active = m.b.filter(b=>!b[6]&&!b[19]);
    const seconds = Math.ceil(m.l), title = G.MAPS[map]+"  第 "+m.rd+" 局";
    const nameOf = i => team ? teamName(e.c.S,i) : name(m.b.find(q=>q[10]===i)[0]);
    e.feel?.clock(seconds);
    const first = m.sc.indexOf(Math.max(...m.sc));
    const hot = m.flood || seconds <= G.LIMIT-27;
    const clue = side ? "丟小球讓對手變慢" : trapped ? p[14] ? "按一下戳破水泡" : team ? "靠向隊友求救" : "快連點掙脫" :
      team && p?.[14] && m.sc[mine]<m.sc[1-mine] && m.l>G.LIMIT-3 ? "落後隊每人送一根針" :
      hintT>0 ? hint : (m.rd===2 || !team && m.rd===3) && m.l>G.LIMIT-2.5 ? "加一球，多噴一格" : hot ? "要淹了，往中間跑" : active.some(q=>q[4] && q[10]===mine) ? "快碰隊友救人" : active.some(q=>q[4]) ? "快碰對手的水泡" : "炸箱子，轉彎躲水";
    const info = p && !side ? "水球 "+p[5]+"  射程 "+p[8]+(p[14]?"  針":"")+(p[15]?"  踢":"") : "場上 "+active.length+" 人"+(follow?"  看 "+name(follow.id):"");
    const topY = small ? 70 : tall ? top-63 : 20*scale;
    function sign(a,b,width,text,size,c=RED) {
      box(x,a-width/2,b-size, width,size*2+4,9,"#300f09",3);
      box(x,a-width/2,b-size-2,width,size*2,9,c,2,"#f5b546");
      word(x,text,a,b-1,size,CREAM,3);
    }
    if (small) word(x,title+"  先拿兩分",mid+14,34,18,GOLD,4);
    else if (tall) {
      for (const a of [39,w-39]) { line(x,a,62,a,86,3,GOLD); put(x,lamp(),a,88,.61); }
      sign(mid,topY-46,220,"水球大戰　"+title,17);
    } else {
      const a = margin/2, b = w-a;
      sign(a,alt(94),Math.min(184*scale,margin-40),"水球大戰",Math.round(20*scale));
      word(x,title,a,alt(139),Math.round(15*scale),GOLD,4);
      word(x,"先拿兩分",a,alt(168),Math.round(16*scale),CREAM,4);
      if (margin>200) put(x,lamp(),b,alt(67),.64*scale);
      word(x,info,b,alt(132),Math.min(Math.floor((margin-12)/[...info].length),Math.round((margin<164 ? 12 : 15)*scale)),CREAM,4);
      word(x,clue,b,alt(171),Math.round((margin<164?15:18)*scale),GOLD,4);
      if (tv) {
        for (let j=0;j<active.length;j++) {
          const q = active[j], a = j%2 ? b : margin/2;
          word(x,name(q[0])+"  "+m.sc[q[10]]+" 分",a,alt(205+20*(j>>1)),21,team?COLORS[q[10]]:CREAM,5);
        }
      }
    }
    function alt(v) { return v*h/390; }
    const chips = team ? [0,1] : [mine ?? first, mine===first || mine===undefined ? m.sc.reduce((a,v,i)=>i!==first && (a===first || v>m.sc[a])?i:a, first) : first];
    const chipW = Math.min((tall?112:122)*scale,mid-48*scale);
    chips.forEach((i,j)=>{
      const a = mid+(j?1:-1)*(chipW/2+40*scale), c = team ? (i?"#bd2919":"#1667a2") : mine===i ? "#89410d" : INK;
      box(x,a-chipW/2,topY-15*scale,chipW,31*scale,10,c,2,mine===i?GOLD:CREAM);
      const text = nameOf(i);
      word(x,text,a-14*scale,topY,Math.min(16,Math.floor(72/[...text].length)),CREAM,2,scale);
      word(x,String(m.sc[i]),a+chipW*.31,topY,22,GOLD,3,scale);
    });
    word(x,String(seconds),mid,topY,31,seconds<10?"#ff8d65":CREAM,6,scale);
    if (small) {
      word(x,clue,mid,top+BH*z+22,18,GOLD,4);
      word(x,info,mid,top+BH*z+43,14,CREAM,4);
    } else if (tall) {
      word(x,"先拿兩分",mid,topY+32,15,CREAM,4);
      word(x,clue,mid,top+BH*z+27,20,GOLD,4);
      word(x,info,mid,top+BH*z+51,15,CREAM,4);
    }
    if (!see) {
      const r = small ? 46 : tall ? 54 : Math.min(55,margin*.32), a = tall ? 76 : margin/2;
      controls(x,a,w-a,h-(small?73:tall?91:83),r,p);
      if (e.feel?.hintAlpha && !trapped && !side) {
        x.globalAlpha = e.feel.hintAlpha;
        word(x,"拖著走",a,h-16,14,CREAM,3);
        word(x,"點一下",w-a,h-16,14,CREAM,3);
        x.globalAlpha = 1;
      }
    }
    if (m.pause && m.pause<(m.end?1.28:.83)) {
      const text = m.last<0 ? "平手" : nameOf(m.last)+(m.end?"贏了！":"拿一分！");
      const width = Math.min(w-28,360*scale);
      sign(mid,top+BH*z*.5,width,text,Math.min(32*scale,Math.floor((width-22)/[...text].length)));
    }
  }
  return {
    off:[e.sess.on("w",apply),e.sess.on("back",()=>{ blur(); net.rejoin = true; })],
    end() { if (!see) for (const k in listeners) removeEventListener(k,listeners[k]); },
    step(x,dt,w,h) {
      t+=dt; press=Math.max(0,press-dt); hintT-=dt;
      const dx = joy ? joy.dx : (keys.KeyD||0)-(keys.KeyA||0), dy = joy ? joy.dy : (keys.KeyS||0)-(keys.KeyW||0);
      const len = Math.hypot(dx,dy), strength = len && (!joy || joy.active) ? 1/len : 0;
      const ev = net.step(performance.now(),e.raw??dt,dx*strength,dy*strength);
      const m = net.frame || before, tall = h>w, z = tall ? Math.min((w-16)/BW,(h-(h<640?272:320))/BH) : Math.min((h-(see&&w>980?105:56))/BH,(w-264)/BW);
      const top = tall ? h<640 ? 97 : (h-BH*z)/2-19 : (h-BH*z)/2+(see&&w>980?23:17);
      if (lastRound!==m.rd) { lastRound=m.rd; hintT=0; fx.p.length=fx.t.length=0; }
      effects(ev);
      pattern ||= x.createPattern(fabric(),"repeat");
      x.fillStyle = pattern; x.fillRect(0,0,w,h);
      const [sx,sy] = fx.off();
      x.save(); x.translate((w-BW*z)/2+sx,top+sy); x.scale(z,z);
      arena(x,m,z); x.restore(); hud(x,w,h,m,z,top);
    }
  };
}
