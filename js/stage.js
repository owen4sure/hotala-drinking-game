// 3D 舞台：一張桌子、坐在椅子上的每個人、目前這款遊戲的道具。
// 畫面只在有東西動的時候重畫，手機比較不會燙。
import * as T from "../vendor/three.js";
import * as M from "./models.js";
import { makePerson, SEAT, SIT, TALL } from "./person.js";
import { VESSELS, DRINKS } from "../shared/engine.js";
import { PARTS, lookOf, cast } from "../shared/look.js";
import { sfx, buzz } from "./audio.js";

const { TAU } = M, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
export const ease = { out: t => 1 - (1 - t) ** 3, io: t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, lin: t => t, in: t => t * t * t, bounce: t => { const n = 7.5625, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + .75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + .9375 : n * (t -= 2.625 / d) * t + .984375; } };
const TABLE_PROPS = new Set(["bowl", "cup", "cards", "bottle", "bomb", "shop"]);
const CAM = { // 仰角、看向的高度、要裝進畫面的半徑（橫、直）
  home: [.36, 1.15, 5.6, 3.7], table: [.78, .9, 8.3, 7.3], bowl: [.93, .7, 2.9, 2.5], cup: [.62, .75, 2.5, 1.9], cards: [1.06, .3, 3.1, 2.3], king: [1.0, .3, 2.7, 2.2], bottle: [.8, .85, 8.2, 7.2], bomb: [.76, .95, 8.2, 7.1], crate: [1.05, 1.7, 2.5, 2.0], race: [.82, .2, 4.1, 2.9], drink: [.3, 1.1, 2.5, 2.35], shop: [.42, 1.12, 2.75, 2.1],
};

export class Stage {
  constructor(canvas, labels) {
    this.cv = canvas; this.lb = labels; this.an = []; this.seat = new Map(); this.prop = new T.Group(); this.mode = ""; this.t = 0; this.shake = 0; this.dirty = 3; this.frame = null; this.ok = false; this.cam = [...CAM.home]; this.yaw = 0; this.parts = []; this.pickers = [];
    this.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    try { this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); } catch { document.documentElement.classList.add("no3d"); return; }
    this.ok = true; const r = this.r; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = .98; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const s = this.s = new T.Scene(); s.background = new T.Color("#241009"); s.fog = new T.Fog("#241009", 17, 40); s.environment = M.makeEnv(r); s.environmentIntensity = .5;
    this.c = new T.PerspectiveCamera(32, 1, .1, 90);
    const k = this.key = new T.SpotLight("#ffdfae", 560, 40, .4, .85, 1.8); k.position.set(-3.2, 13, 3.4); k.target.position.set(0, 0, 0); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.camera.near = 5; k.shadow.camera.far = 24; k.shadow.bias = -.0004; k.shadow.normalBias = .02; k.shadow.radius = 4; k.shadow.intensity = 1; s.add(k, k.target);
    const f = new T.DirectionalLight("#ff6b3d", .5); f.position.set(8, 5, -7); const face = new T.DirectionalLight("#ffe9cf", .85); face.position.set(1.5, 4.5, 11); this.face = face; s.add(face); s.add(f, new T.HemisphereLight("#ffe3c0", "#4a140c", .3));
    this.table = M.makeTable(); s.add(this.table, M.makeFloor(), this.prop); this.spin = this.table.userData.spin; this.prop.position.y = .16;
    this.stools = [...Array(12)].map((_, i) => { const o = M.makeStool(i % 2 ? "#d5261c" : "#1d6aa8"); o.position.y = SEAT - .08; o.visible = false; s.add(o); return o; });
    this.mark = M.mesh(new T.ConeGeometry(.34, .5, 4), new T.MeshStandardMaterial({ color: "#ffcf33", emissive: "#ff9d00", emissiveIntensity: .55, roughness: .35 }), { r: [Math.PI, 0, 0], recv: false }); this.mark.visible = false; s.add(this.mark);
    this.ring = M.mesh(new T.RingGeometry(.62, .74, 64), new T.MeshBasicMaterial({ color: "#ffd23f", transparent: true, opacity: .95, depthWrite: false }), { r: [-Math.PI / 2, 0, 0], p: [0, .03, 0], cast: false, recv: false }); this.ring.visible = false; s.add(this.ring);
    this.initDots(); this.ray = new T.Raycaster(); this.last = performance.now(); this.resize(); addEventListener("resize", () => this.resize()); if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(canvas); // Safari 會先跑程式才套版面，所以要一直盯著畫布大小
    canvas.addEventListener("pointerup", e => this.tap(e));
    const lost = v => { this.lost = v; document.documentElement.classList.toggle("no3d", v); this.onChange?.(); };
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost(true); });
    canvas.addEventListener("webglcontextrestored", () => {
      // 等 Three 重建好，試畫成功才收起平面骰子
      try {
        if (this.r.getContext().isContextLost()) return;
        this.s.environment?.dispose(); this.s.environment = M.makeEnv(this.r);
        this.r.render(this.s, this.c); this.dirty = 2;
      } catch { return; }
      lost(false);
    });
    requestAnimationFrame(t => this.loop(t));
  }
  // 天黑天亮
  dusk(on) { if (!this.ok || !!on === !!this.dk) return; this.dk = !!on; const a = this.dv || 0, b = on ? 1 : 0, C = new T.Color("#ffdfae"), D = new T.Color("#7f9dff"); this.go(on ? 1.4 : .9, k => { const v = this.dv = lerp(a, b, k); this.key.intensity = lerp(560, 150, v); this.key.color.copy(C).lerp(D, v); this.face.intensity = lerp(.85, .2, v); this.s.environmentIntensity = lerp(.5, .13, v); }, ease.io); }
  // 補間動畫。d 秒數、f 收到 0 到 1、w 延遲
  go(d, f, e = ease.out, w = 0, wall = false) { return new Promise(ok => { if (!this.ok) { f(1); return ok(); } this.an.push({ t: -w, at: wall ? performance.now() + w * 1000 : null, d: this.calm ? Math.min(d, .25) : d, f, e, ok }); }); }
  // 道具揭曉跟真實時間，掉幀時仍和面板同步。
  cue(d, f, e, w) { return this.go(d, f, e, w, true); }
  wait(s) { return this.go(s, () => {}, ease.lin); }
  resize() { if (!this.ok) return; const w = this.cv.clientWidth || innerWidth, h = this.cv.clientHeight || innerHeight; if (w === this.W && h === this.H) return; this.W = w; this.H = h; this.r.setSize(w, h, false); this.dirty = 3; }
  // 桌子要出現在畫面的哪一塊
  setFrame(b) { const f = this.frame; if (f && Math.abs(f.x - b.x) + Math.abs(f.y - b.y) + Math.abs(f.w - b.w) + Math.abs(f.h - b.h) < 2) return; if (!f || this.calm) { this.frame = { ...b }; this.dirty = 3; return; } const o = { ...f }; const id = this.fid = (this.fid || 0) + 1; this.go(.6, k => { if (this.fid !== id) return; for (const q of ["x", "y", "w", "h"]) this.frame[q] = lerp(o[q], b[q], k); }, ease.io); }
  camTo(name, d = .9, yaw = 0, at = null) { const to = [...CAM[name]], o = [...this.cam], y0 = this.yaw, a0 = this.at || [0, 0], a1 = at || [0, 0], id = this.cid = (this.cid || 0) + 1; this.cn = name; let dy = Math.atan2(Math.sin(yaw - y0), Math.cos(yaw - y0)); return this.go(d, k => { if (this.cid !== id) return; this.cam = o.map((v, i) => lerp(v, to[i], k)); this.yaw = y0 + dy * k; this.at = [lerp(a0[0], a1[0], k), lerp(a0[1], a1[1], k)]; }, ease.io, 0, TABLE_PROPS.has(name)); }
  place() {
    const [el, ty, rx, ry] = this.cam, F = this.frame || { x: 0, y: 0, w: this.W, h: this.H }, c = this.c, tan = Math.tan(c.fov * Math.PI / 360);
    c.aspect = this.W / this.H; const d = Math.max(rx / (tan * F.w / this.H), ry / (tan * F.h / this.H)), sw = this.cn === "home" && !this.calm ? Math.sin(this.t * .22) * .22 : 0, y = this.yaw + sw, [ax, az] = this.at || [0, 0];
    c.position.set(ax + Math.sin(y) * Math.cos(el) * d, ty + Math.sin(el) * d, az + Math.cos(y) * Math.cos(el) * d); if (!this.calm && this.shake > .002) c.position.add(new T.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(this.shake * d * .05)); c.lookAt(ax, ty, az);
    c.near = Math.max(.3, d - 16); c.far = d + 40; this.s.fog.near = d + 4; this.s.fog.far = d + 26; c.setViewOffset(this.W, this.H, this.W / 2 - F.x - F.w / 2, this.H / 2 - F.y - F.h / 2, this.W, this.H); c.updateProjectionMatrix();
  }
  loop(now) {
    requestAnimationFrame(t => this.loop(t)); const dt = clamp((now - this.last) / 1000, 0, .05); this.last = now; if (this.hidden || document.hidden) return; this.t += dt;
    const L = this.an; if (L.length) { this.an = []; for (const a of L) { a.t = a.at == null ? a.t + dt : (now - a.at) / 1000; if (a.t < 0) { this.an.push(a); continue; } const k = a.d ? Math.min(1, a.t / a.d) : 1; a.f(a.e(k), k); if (k < 1) this.an.push(a); else a.ok(); } this.dirty = 2; }
    if (this.shake > .002) { this.shake *= .001 ** dt; this.dirty = 2; } if (this.tickProp && this.tickProp(dt) !== false) this.dirty = 2; if (this.cn === "home" && !this.calm) this.dirty = 2; if (this.stepDots(dt)) this.dirty = 2; this.live(dt);
    if (this.ring.visible && !this.calm) { this.ring.scale.setScalar(1 + Math.sin(this.t * 4) * .04); this.mark.rotation.y = this.t * 2.4; this.mark.position.y = 5.1 + Math.sin(this.t * 4) * .14; }
    if (!this.lost && this.dirty > 0) { this.dirty--; this.place(); this.r.render(this.s, this.c); this.tags(); }
  }
  // 桌邊的人會呼吸、眨眼、看來看去。沒別的事的時候一秒只畫 24 張，手機不會燙
  live(dt) {
    this.idle = (this.idle || 0) + dt; let hot = this.dirty > 0; for (const s of this.seat.values()) if (s.g.userData.busy()) hot = true; if (hot) this.dirty = Math.max(this.dirty, 1); if (this.calm ? !hot : !hot && this.idle < .041) return; const d = Math.min(.1, this.idle); this.idle = 0; if (!this.seat.size) return;
    for (const [id, s] of this.seat) {
      const u = s.u;
      if (!this.calm && s.restAt && this.t >= s.restAt && !u.sleep && !u.busy()) {
        s.restAt = this.t + 14 + Math.random() * 9;
        void this.act(id, "bored", .45, .72);
      }
      u.tick(d, this.calm);
    } this.dirty = Math.max(this.dirty, 1);
    if (this.cn === "home" && !this.calm && (this.toast = (this.toast ?? 2.2) - d) < 0) { this.toast = 6 + Math.random() * 4; void this.clink(1); }
  }
  // ── 座位 ──
  pos(i, n, r = 3.94) { const a = Math.PI / 2 - i / Math.max(1, n) * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; }
  // 大家圍著桌子坐，自己永遠在靠近畫面的位子。p.a 有給就坐在指定的角度（首頁用）
  seats(list, me) {
    if (!this.ok) return; const i0 = Math.max(0, list.findIndex(p => p.id === me)), n = list.length, keep = new Set, big = n > 9 ? .93 : 1, m = n < 3 ? 6 : n < 5 ? n * 2 : n;
    this.stools.forEach((o, i) => { const f = list[i]?.a, [x, z] = f === undefined ? this.pos(i, m, SIT) : [Math.cos(f) * SIT, Math.sin(f) * SIT], on = i < (list[0]?.a === undefined ? n ? m : 0 : n), was = o.visible; o.visible = on; if (!on) return; const ox = was ? o.position.x : x, oz = was ? o.position.z : z; if (Math.hypot(ox - x, oz - z) > .01) this.go(.6, q => { o.position.x = lerp(ox, x, q); o.position.z = lerp(oz, z, q); }, ease.io); else o.position.set(x, SEAT - .08, z); });
    list.forEach((p, i) => {
      keep.add(p.id); const k = (i - i0 + n) % n, a = p.a ?? Math.PI / 2 - k / Math.max(1, n) * TAU, x = Math.cos(a) * 3.94, z = Math.sin(a) * 3.94, px = Math.cos(a) * SIT, pz = Math.sin(a) * SIT, sig = p.av.join(); let s = this.seat.get(p.id);
      if (!s || s.sig !== sig) {
        const had = s; if (s) { this.s.remove(s.g); s.g.userData.dispose(); s.el?.remove(); } const g = makePerson(p.av, { seed: p.id.length + i * 1.7 }), u = g.userData; g.scale.setScalar(big); g.position.x = px; g.position.z = pz; g.rotation.y = Math.atan2(-px, -pz); this.s.add(g);
        const el = document.createElement("div"); el.className = "tag"; this.lb.append(el); s = { g, u, sig, el, x, z, a, sips: p.sips || 0, lv: 1 - (p.sips || 0) % 5 / 5 }; u.set(s.lv); this.seat.set(p.id, s);
        if (!had && !p.a) { u.y0 = 3.2; g.visible = false; this.go(.55, q => { g.visible = true; u.y0 = lerp(3.2, SEAT, q); }, ease.bounce, i * .06).then(() => { sfx("set"); void this.act(p.id, "wave", 1.1); }); } else if (had) void this.act(p.id, "wave", 1);
      }
      if (Math.abs(s.a - a) > .001) { const o = s.a, d = Math.atan2(Math.sin(a - o), Math.cos(a - o)); s.a = a; s.x = x; s.z = z; this.go(.6, q => { const w = o + d * q; s.g.position.x = Math.cos(w) * SIT; s.g.position.z = Math.sin(w) * SIT; s.g.rotation.y = Math.atan2(-s.g.position.x, -s.g.position.z); }, ease.io); }
      s.g.scale.setScalar(big); s.el.textContent = p.name; s.el.classList.toggle("me", p.id === me); s.el.classList.toggle("off", !p.on || !!p.off); s.g.visible = p.on !== false; s.u.drunk = clamp((p.sips || 0) / 14, 0, 1); const z0 = s.u.sleep, z1 = p.off ? 1 : 0; if (z0 !== z1) this.go(.5, q => { s.u.sleep = lerp(z0, z1, q); }, ease.io); // 斷線的人趴著睡
    });
    for (const [id, s] of this.seat) if (!keep.has(id)) { this.seat.delete(id); s.el.remove(); const k = s.g.scale.x; this.go(.35, q => s.g.scale.setScalar(k * (1 - q) + .001), ease.in).then(() => { this.s.remove(s.g); s.u.dispose(); }); }
    this.gaze(); this.dirty = 3;
  }
  // 一個動作：做上去、停一下、放下來
  async act(id, k, hold = .8, d = .3) {
    const u = this.seat.get(id)?.u; if (!u) return;
    const n = u["n" + k] = (u["n" + k] || 0) + 1, from = u[k];
    if (this.calm) d = 0;
    const span = 2 * d + hold, end = performance.now() + span * 1000;
    await this.go(span, (_, q) => {
      if (u["n" + k] !== n) return;
      const t = q * span;
      u[k] = q === 1 || performance.now() >= end ? 0 : t < d ? lerp(from, 1, ease.io(t / d)) : t > d + hold ? ease.io((span - t) / d) : 1;
    }, ease.lin);
  }
  result(g) {
    if (!this.ok || this.hidden || g.void) return;
    for (const [id, s] of this.seat) {
      if (s.u.sleep) continue;
      const d = Math.random() * .12;
      if (g.lose?.includes(id)) void this.act(id, "sad", 1.05, .38 + d);
      else if (g.podiumWins?.includes(id)) void this.act(id, "up", 1.15, .26 + d);
    }
  }
  say(id, t = 1.5) { const u = this.seat.get(id)?.u; if (u) { u.talk = t; this.dirty = 2; } }
  // 大家看向正在輪的人
  gaze() { const T0 = this.seat.get(this.tid); for (const [id, s] of this.seat) { if (!T0 || id === this.tid) { s.u.look = T0 ? 0 : null; continue; } const dx = T0.g.position.x - s.g.position.x, dz = T0.g.position.z - s.g.position.z; s.u.look = clamp(Math.atan2(Math.sin(Math.atan2(dx, dz) - s.g.rotation.y), Math.cos(Math.atan2(dx, dz) - s.g.rotation.y)), -1.3, 1.3); } }
  spot(s) { const v = new T.Vector3(-.66, 0, 2.72).applyAxisAngle(new T.Vector3(0, 1, 0), s.g.rotation.y); return [s.g.position.x + v.x, s.g.position.z + v.z]; }
  clearSeats() { for (const [, s] of this.seat) { s.el.remove(); this.s?.remove(s.g); s.u.dispose(); } this.seat.clear(); this.stools?.forEach(o => o.visible = false); this.turn(null); }
  tags() {
    const F = this.frame, R = F && F.x + F.w < this.W * .9 ? F.x + F.w + 8 : this.W, v = new T.Vector3(), hide = this.noTags || this.cn === "home" || this.cn === "drink"; this.lb.classList.toggle("hide", !!hide); if (hide) return;
    for (const [, s] of this.seat) { const { x, z } = s.g.position, near = z > 2.2, k = near ? 1.13 : 1; v.set(x * k, near ? .5 : 4.55, z * k).project(this.c); const X = (v.x * .5 + .5) * this.W, half = (s.el.offsetWidth || 60) / 2 + 4; s.el.style.transform = `translate(-50%,-50%) translate(${clamp(X, half, R - half).toFixed(1)}px,${((-v.y * .5 + .5) * this.H).toFixed(1)}px)`; }
  }
  marks(done, turn) {
    for (const [id, s] of this.seat) {
      const sent = done.includes(id);
      s.el.classList.toggle("done", sent); s.el.classList.toggle("turn", id === turn);
      const waiting = turn ? id !== turn && this.seat.has(turn) : sent;
      if (!waiting) s.restAt = 0;
      else if (!s.restAt || this.tid !== turn) s.restAt = this.t + 12 + Math.random() * 8;
    }
    this.turn(turn);
  }
  turn(id) { if (!this.ok) return; const s = this.seat.get(id), nu = id && this.tid !== id; this.tid = s ? id : null; this.ring.visible = !!s; this.mark.visible = !!s && s.g.position.z < 2.2; if (s) { // 坐在鏡頭前面的那個人不放箭頭，會擋到桌上的東西
    const [x, z] = this.spot(s); this.ring.position.x = x; this.ring.position.z = z; this.mark.position.set(s.g.position.x, 5.1, s.g.position.z); if (nu) void this.act(id, "called", .42, .24); } this.gaze(); this.dirty = 2; }
  // ── 喝！ 鏡頭轉到那個人正面，舉杯、仰頭、酒面往下掉 ──
  async drink(ids, sips) {
    const L = ids.map(i => this.seat.get(i)).filter(Boolean); if (!L.length || !this.ok) return; const back = this.cn, at = this.at, yw = this.yaw, one = L.length === 1 && ["idle", "bottle", "bomb"].includes(this.mode), md = this.mode; this.busy = 1;
    if (one) this.camTo("drink", .7, Math.atan2(-L[0].x, -L[0].z), [L[0].g.position.x, L[0].g.position.z]); else this.camTo("table", .5);
    await this.wait(.4); await Promise.all(L.map(async (s, i) => {
      const u = s.u, was = s.lv, to = Math.max(0, was - .2 * sips); await this.go(.4, q => { u.drink = q; }, ease.io, i * .07); sfx("gulp");
      await this.go(.75, (q, k) => { u.tip = Math.sin(Math.min(1, k * 1.25) * Math.PI / 2) * (k > .85 ? (1 - k) / .15 : 1); u.set(lerp(was, to, clamp(k * 1.5 - .3, 0, 1))); }, ease.lin); u.tip = 0;
      await this.go(.34, q => { u.drink = 1 - q; }, ease.io); u.drink = 0; sfx("set"); this.shake = Math.max(this.shake, .12); const [x, z] = this.spot(s); this.foam(x, .1, z, 9); s.lv = to; if (to < .05) { await this.wait(.2); sfx("pour"); await this.go(.7, q => u.set(q)); s.lv = 1; }
    }));
    await this.wait(.35); if (this.mode === md && (this.cn === "drink" || this.cn === "table")) { this.camTo(back === "drink" ? "table" : back, .7, yw, at); } this.busy = 0;
  }
  async clink(quiet) { if (!this.ok || !this.seat.size) return; if (!quiet) sfx("clink"); const L = [...this.seat.values()].filter(s => !s.u.sleep); await Promise.all(L.map(s => this.go(.3, q => { s.u.cheers = q; }))); for (const s of L) if (!quiet) { const [x, z] = this.spot(s); this.foam(x * .8, 1.6, z * .8, 4, .6); } await this.wait(.35); await Promise.all(L.map(s => this.go(.4, q => { s.u.cheers = 1 - q; }, ease.io))); }
  // ── 粒子：泡沫、瓶蓋、火花 ──
  initDots() { const n = 260, g = new T.BufferGeometry(); this.dn = n; this.dp = new Float32Array(n * 3).fill(-99); this.dc = new Float32Array(n * 3); this.ds = new Float32Array(n); g.setAttribute("position", new T.BufferAttribute(this.dp, 3)); g.setAttribute("color", new T.BufferAttribute(this.dc, 3)); g.setAttribute("size", new T.BufferAttribute(this.ds, 1)); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 1 } }, vertexShader: "attribute float size;attribute vec3 color;varying vec3 c;uniform float k;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=size*k/-p.z;gl_Position=projectionMatrix*p;}", fragmentShader: "varying vec3 c;void main(){vec2 q=gl_PointCoord-.5;float d=length(q);if(d>.5)discard;float l=.78+.42*smoothstep(.35,.0,length(q+vec2(.13,.13)));gl_FragColor=vec4(c*l,smoothstep(.5,.4,d));\n#include <colorspace_fragment>\n}" }); this.dots = new T.Points(g, m); this.dots.frustumCulled = false; this.dots.renderOrder = 9; this.s.add(this.dots); }
  dot(x, y, z, vx, vy, vz, s, c, life = 1, grav = 9) { if (!this.ok) return; if (this.parts.length >= this.dn) this.parts.shift(); this.parts.push({ x, y, z, vx, vy, vz, s, c: new T.Color(c), l: life, L: life, g: grav }); }
  foam(x, y, z, n = 40, p = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = Math.random(); this.dot(x, y, z, Math.cos(a) * r * 1.6 * p, (1.6 + Math.random() * 3) * p, Math.sin(a) * r * 1.6 * p, .1 + Math.random() * .17, Math.random() < .75 ? "#fff3d2" : "#f5b63a", .6 + Math.random() * .6); } }
  spark(x, y, z, n = 3) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU; this.dot(x, y, z, Math.cos(a) * 1.5, .6 + Math.random() * 2.2, Math.sin(a) * 1.5, .05 + Math.random() * .08, ["#fff6c8", "#ffc23a", "#ff7a1f"][Math.random() * 3 | 0], .18 + Math.random() * .3, 5); } }
  cheer() { for (const [id, s] of this.seat) if (!s.u.sleep) void this.act(id, "up", 1.2 + Math.random() * .5, .22); for (let i = 0; i < 90; i++) this.dot((Math.random() - .5) * 8, 4 + Math.random() * 4, (Math.random() - .5) * 8, (Math.random() - .5) * 2, -Math.random(), (Math.random() - .5) * 2, .12 + Math.random() * .1, ["#ffd23f", "#e0321f", "#fff1d0", "#1f8a5b", "#2f7fd0"][i % 5], 1.6 + Math.random(), 2.4); }
  stepDots(dt) { const P = this.parts; if (!P.length && !this.dl) return false; this.dots.material.uniforms.k.value = this.H * this.r.getPixelRatio() / Math.tan(this.c.fov * Math.PI / 360) / 2; this.parts = P.filter(p => (p.l -= dt) > 0); for (let i = 0; i < Math.max(this.dl || 0, this.parts.length); i++) { const p = this.parts[i]; if (!p) { this.dp[i * 3 + 1] = -99; this.ds[i] = 0; continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .04 && Math.hypot(p.x, p.z) < 5) { p.y = .04; p.vy *= -.35; p.vx *= .6; p.vz *= .6; } this.dp.set([p.x, p.y, p.z], i * 3); this.dc.set([p.c.r, p.c.g, p.c.b], i * 3); this.ds[i] = p.s * Math.min(1, p.l / p.L * 2.4); } this.dl = this.parts.length; for (const k of ["position", "color", "size"]) this.dots.geometry.attributes[k].needsUpdate = true; return true; }
  // ── 點 3D 物件 ──
  tap(e) { if (!this.onPick || !this.pickers.length) return; const b = this.cv.getBoundingClientRect(); this.pick(e.clientX - b.left, e.clientY - b.top); }
  pick(x, y) { this.ray.setFromCamera(new T.Vector2(x / this.W * 2 - 1, 1 - y / this.H * 2), this.c); let best = null, bd = 48; const v = new T.Vector3(); for (const o of this.pickers) { o.getWorldPosition(v); v.y += o.userData.pickY || 0; v.project(this.c); const d = Math.hypot((v.x * .5 + .5) * this.W - x, (.5 - v.y * .5) * this.H - y); if (d < bd) { bd = d; best = o; } } if (best) this.onPick(best.userData.i); }

  // ── 道具切換 ──
  drop(o) { if (o.parent === this.prop) { this.prop.remove(o); M.disposeProp(o); } }
  set(mode) { if (!this.ok) return; if (this.mode === mode) return; clearTimeout(this.P?.deal); clearTimeout(this.P?.reveal); this.an = this.an.filter(a => a.at == null); this.fl = null; this.mode = mode; this.tickProp = null; this.pickers = []; this.onPick = null; this.noTags = false; if (mode !== "shop") this.front(0); const old = [...this.prop.children]; old.forEach(o => { o.userData.dead = 1; this.go(.22, q => { o.scale.setScalar(Math.max(.001, (o.userData.sc || 1) * (1 - q))); }).then(() => this.drop(o)); }); this.P = {}; const add = (o, x = 0, y = 0, z = 0, sc = 1) => { o.position.set(x, y, z); o.userData.sc = sc; this.prop.add(o); this.go(.42, q => { if (!o.userData.dead) o.scale.setScalar(Math.max(.001, sc * q)); }, ease.back, .1, TABLE_PROPS.has(mode)); return o; }; this.add = add; (this["_" + mode] || this._idle).call(this, add); this.dirty = 3; }
  _home(add) { this.camTo("home", .01); add(M.makeBottle(), -.95, 0, -.5, 1); add(M.makeBottle(), 1.6, 0, -1.2, 1); add(M.makePeanuts(), 1.65, 0, .75, 1.05); const k = add(M.makeSticks(), -1.75, 0, .95); k.rotation.y = .7; }
  _idle(add) { this.camTo("table"); add(M.makeBottle(), -.75, 0, -.75, .95); add(M.makeBottle(false), -1.35, 0, .1, .95); add(M.makePeanuts(), 1.1, 0, .35, 1.1); const k = add(M.makeSticks(), .3, 0, 1.55); k.rotation.y = 1.25; }
  _bowl(add) { this.camTo("bowl"); this.P.bowl = add(M.makeBowl(), 0, 0, 0, 1.12); this.P.d = [0, 1, 2, 3].map(() => { const d = M.makeDie(.56); d.visible = false; this.prop.add(d); return d; }); this.noTags = true; }
  // 骰子丟進碗：拋物線、彈跳、翻滾，最後一定停在伺服器給的點數
  async roll(v) { const D = this.P?.d; if (!D || this.mode !== "bowl") return; const id = this.rid = (this.rid || 0) + 1, R = M.seeded(v.join("") * 7 + id); sfx("dice"); const P = [[-.55, -.32], [.42, -.55], [-.2, .52], [.62, .3]]; await Promise.all(D.map((d, i) => { d.visible = true; const yaw = R() * TAU, q1 = M.dieQuat(v[i], yaw), ax = new T.Vector3(R() - .5, R() - .5, R() - .5).normalize(), turns = (3 + R() * 2.5) * TAU, x1 = P[i][0] + (R() - .5) * .16, z1 = P[i][1] + (R() - .5) * .16, x0 = 1.6 + R(), z0 = 3.2 + R(), rest = .28 + .26 + Math.hypot(x1, z1) * .18; return this.cue(1.25, (q, k) => { if (this.rid !== id) return; if (this.calm) k = 1; const m = 1 - (1 - k) ** 2.4, sw = (1 - k) * 1.9 * k; d.position.set(lerp(x0, x1, m) + Math.sin(k * 11 + i) * sw * .55, rest + (k < .38 ? lerp(3.4, 0, (k / .38) ** 2) : Math.abs(Math.sin((k - .38) / .62 * Math.PI * 2.6)) * .8 * (1 - k) ** 1.4), lerp(z0, z1, m) + Math.cos(k * 11 + i) * sw * .55); d.quaternion.copy(q1).premultiply(new T.Quaternion().setFromAxisAngle(ax, turns * (1 - k) ** 1.8)); }, ease.lin, i * .05); })); if (this.rid === id && this.P?.d === D) { if (!this.calm) this.shake = .16; sfx("settle"); } }
  _cup(add) { this.camTo("cup"); this.noTags = true; this.P.cup = add(M.makeDiceCup(), 0, .02, 0, 1); this.P.d = [0, 1, 2, 3, 4].map(() => { const d = M.makeDie(.56); d.visible = false; this.prop.add(d); return d; }); this.P.open = 0; }
  dealCup(my, first) {
    const P = this.P;
    clearTimeout(P.deal); clearTimeout(P.reveal);
    P.open = 1; this.cupOpen(0);
    P.d.forEach(d => d.visible = false);
    if (!my) return;
    P.deal = setTimeout(() => { this.cupDice(my); if (!first && !this.calm) this.cupShake(); }, 60);
    P.reveal = setTimeout(() => this.cupOpen(1), first ? 300 : 1250);
  }
  cupDice(v) { const D = this.P?.d; if (!D || this.mode !== "cup") return; const R = M.seeded(v.join("") * 3 + 5), P = [[-.62, -.1], [0, -.45], [.62, -.12], [-.33, .5], [.36, .48]]; v.forEach((f, i) => { const d = D[i]; d.visible = true; d.position.set(P[i][0], .28, P[i][1]); d.quaternion.copy(M.dieQuat(f, (R() - .5) * 1.4)); let b = this.P.bl?.[i]; if (!b) { b = M.blob(.56, .8); (this.P.bl ??= [])[i] = b; this.prop.add(b); } b.position.set(P[i][0] + .05, .016, P[i][1] + .05); }); this.dirty = 2; }
  async cupShake() { const c = this.P?.cup; if (!c) return; sfx("shake"); await this.cue(.85, (q, k) => { c.position.x = Math.sin(k * 34) * .3 * (1 - k); c.position.y = .02 + Math.abs(Math.sin(k * 17)) * .2 * (1 - k); c.rotation.z = Math.sin(k * 34) * .07 * (1 - k); }, ease.lin); }
  cupOpen(o) { const P = this.P; if (!P?.cup || P.open === o) return; P.open = o; const c = P.cup, y0 = c.position.y, z0 = c.position.z, r0 = c.rotation.x; sfx("cup"); this.cue(.42, q => { c.position.y = lerp(y0, o ? .95 : .02, q); c.position.z = lerp(z0, o ? -1.5 : 0, q); c.rotation.x = lerp(r0, o ? -.95 : 0, q); }, ease.out); }
  _cards(add) { this.camTo("cards"); this.noTags = true; this.P.c = [-1.98, 0, 1.98].map((x, i) => { const c = add(M.makeCard(), x, .06, 0, i === 1 ? 1 : 1); c.rotation.set(Math.PI / 2, 0, 0); return c; }); this.P.f = [null, null, null]; }
  flipCard(i, c) { const P = this.P; if (!P?.c || P.f[i] === c) return; P.f[i] = c; const m = P.c[i], back = c === null; if (!back) m.userData.face(c); const r0 = m.rotation.x, z0 = m.rotation.z; sfx("card"); this.cue(.52, (q, k) => { if (this.calm) { q = 1; k = 1; } m.rotation.z = z0 * (1 - q); m.rotation.x = lerp(r0, back ? Math.PI / 2 : -Math.PI / 2, q); m.position.y = .06 + Math.sin(k * Math.PI) * 1.1; }, ease.io, i * .12); }
  // 射龍門開牌：牌慢慢抬起來、越抖越快，一口氣翻開。進了噴泡沫，撞到門柱兩邊的牌會被撞歪
  shootCard(c, out) {
    const P = this.P; if (!P?.c || P.f[1] === c) return; P.f[1] = c; const m = P.c[1]; m.userData.face(c); let n = 0;
    if (this.calm) { m.rotation.set(-Math.PI / 2,0,0); this.dirty = 2; return; }
    this.cue(1.45, (q, k) => { m.position.y = .06 + q * 1.5; m.rotation.z = Math.sin(k * k * 46) * .11 * k; m.rotation.y = Math.sin(k * k * 38) * .1 * k; const b = Math.floor(k * k * 12); if (b > n) { n = b; sfx("tick"); } }, ease.io).then(() => { if (this.P !== P) return; sfx("card"); return this.cue(.34, q => { m.rotation.set(lerp(Math.PI / 2, -Math.PI / 2, q), 0, 0); m.position.y = lerp(1.56, .06, q * q); }, t => t); }).then(() => {
      if (this.P !== P) return;
      this.cue(.3, (q, k) => m.scale.setScalar(1 + .15 * Math.sin(k * Math.PI)));
      sfx(out === "in" ? "win" : "slam"); if (out === "in") { this.foam(0, .4, 0, 26); return; }
      const L = out === "post" ? [0, 2] : [1]; L.forEach(i => { const o = P.c[i], z = i === 0 ? .3 : i === 2 ? -.3 : .16; this.cue(.45, q => { o.rotation.z = z * q; o.position.y = .06 + Math.sin(q * Math.PI) * .5; }); });
    });
  }
  _king(add) { this.camTo("king"); this.noTags = true; this.P.deck = []; for (let i = 0; i < 14; i++) { const c = add(M.makeCard(), -1.2 + Math.sin(i * 3) * .014, .03 + i * .028, Math.cos(i * 5) * .014); c.rotation.set(Math.PI / 2, 0, Math.sin(i * 7) * .025); this.P.deck.push(c); } }
  deckLeft(n) { this.P?.deck?.forEach((c, i) => c.visible = i < Math.ceil(n / 52 * 14)); }
  drawCard(c, now) { const P = this.P; if (!P?.deck || P.c === c) return; P.c = c; const m = M.makeCard(); m.userData.face(c); this.prop.add(m); const old = P.cur, z = Math.random() * .3 - .15; P.pile = [...(P.pile || []), m]; if (P.pile.length > 4) this.drop(P.pile.shift()); const n = P.pile.length; void old; sfx("card"); const y = .05 + n * .024; P.pile.forEach((p, i) => { if (p !== m) p.position.y = .05 + i * .024; }); this.go(now ? .01 : .7, (q, k) => { m.position.set(lerp(-1.2, 1.2, q), lerp(.45, y, q) + Math.sin(k * Math.PI) * 1.5, 0); m.rotation.set(lerp(Math.PI / 2, -Math.PI / 2, q), Math.sin(k * Math.PI) * .3, z * q); }, ease.io); }
  _bottle(add) { this.camTo("bottle"); const g = new T.Group(), b = M.makeBottle(); b.rotation.z = -Math.PI / 2; b.position.set(-1.3, .37, 0); b.scale.setScalar(.98); g.add(b); this.P.b = add(g, 0, 0, 0, 1.15); this.P.ang = 0; }
  spinTo(id, turns) { const s = this.seat.get(id), b = this.P?.b; if (!s || !b) return; if (this.calm) return this.pointAt(id); const a = Math.atan2(-s.z, s.x), from = b.rotation.y; let to = a; while (to < from + turns * TAU) to += TAU; let last = 0; this.cue(3.9, q => { b.rotation.y = lerp(from, to, q); const n = Math.floor((b.rotation.y - from) / (TAU / 12)); if (n !== last) { last = n; sfx("tick"); } }, t => 1 - (1 - t) ** 3.4).then(() => { if (this.P?.b !== b) return; this.marks([], id); const [x, z] = this.spot(s); this.foam(x, .4, z, 14); sfx("ding"); }); }
  pointAt(id) { const s = this.seat.get(id), b = this.P?.b; if (s && b) { b.rotation.y = Math.atan2(-s.z, s.x); this.dirty = 2; } }
  _bomb(add) { this.camTo("bomb"); const b = this.P.b = add(M.makeBomb(), 0, 0, 0, .74); this.P.lit = 0; this.P.k = 0; this.fl = new T.PointLight("#ff9a3a", 0, 7, 1.6); this.prop.add(this.fl); const v = new T.Vector3(); this.tickProp = dt => { if (!this.P.lit || this.calm) return false; this.P.k = Math.min(.8, this.P.k + dt * .018); const u = b.userData, n = u.fuse.geometry.index.count; u.fuse.geometry.setDrawRange(0, Math.floor(n * (1 - this.P.k) / 60) * 60); u.curve.getPointAt(1 - this.P.k, v); b.localToWorld(v); this.spark(v.x, v.y, v.z, 3); this.fl.position.set(v.x, v.y - .1, v.z); this.fl.intensity = 7 + Math.random() * 7; b.rotation.z = Math.sin(this.t * 31) * .018; const p = 1 + Math.sin(this.t * 9) * .012; b.scale.setScalar(.74 * p); }; }
  bombLit(v) { if (this.P) { this.P.lit = v; if (!v && this.fl) this.fl.intensity = 0; } }
  bombTo(id) { const s = this.seat.get(id), b = this.P?.b; if (!s || !b || this.P.at === id) return; this.P.at = id; const x0 = b.position.x, z0 = b.position.z, x1 = s.x * .58, z1 = s.z * .58; sfx("whoosh"); this.cue(.38, (q, k) => { if (this.calm) { q = 1; k = 1; } b.position.set(lerp(x0, x1, q), Math.sin(k * Math.PI) * 1.25, lerp(z0, z1, q)); }, ease.out); }
  boom() { const b = this.P?.b; if (!b) return; this.bombLit(0); this.shake = 1; sfx("boom"); buzz([180, 60, 320]); const { x, z } = b.position; b.visible = false; if (this.calm) return; for (let i = 0; i < 130; i++) { const a = Math.random() * TAU, r = 2 + Math.random() * 6; this.dot(x, .9, z, Math.cos(a) * r, 1 + Math.random() * 7, Math.sin(a) * r, .14 + Math.random() * .4, ["#fff3c4", "#ffb52e", "#ff6a1c", "#c4201a", "#3a2a24", "#5a4a42"][Math.random() * 6 | 0], .5 + Math.random() * .8, 7); } const l = this.fl; l.position.set(x, 1.4, z); this.go(.6, q => { l.intensity = 160 * (1 - q); }); for (const [id, s] of this.seat) { const y = Math.random() * .7 + .4; this.go(.5, (q, k) => { s.u.jump = k < 1 ? Math.sin(k * Math.PI) * y : 0; }, ease.lin); void this.act(id, "up", .25, .14); } }
  _crate(add) { this.camTo("crate"); this.noTags = true; const c = this.P.c = add(M.makeCrate(), 0, 0, 0, 1); this.pickers = c.userData.bottles; this.pickers.forEach(b => { b.userData.pickY = 2.4; b.userData.y0 = b.position.y; b.userData.w = 0; }); this.P.op = new Set; this.P.up = null;
    // 被請客的那瓶浮起來，被偷聽的那瓶晃一晃
    this.tickProp = dt => {
      let moving = false;
      for (const b of this.pickers) {
        const u = b.userData, up = this.P.up === u.i, y = u.y0 + (up ? .95 + Math.sin(this.t * 4) * .06 : 0), d = y - b.position.y;
        if (!up && !u.w && !b.rotation.z && Math.abs(d) <= .002) continue;
        moving = true;
        if (Math.abs(d) > .002) b.position.y += d * Math.min(1, dt * 9);
        if (u.w > 0) { u.w = Math.max(0, u.w - dt); b.rotation.z = Math.sin(u.w * 34) * .13 * Math.min(1, u.w * 2); b.position.y = Math.max(b.position.y, u.y0 + .3 * Math.min(1, u.w * 2)); }
        else if (up) b.rotation.z = Math.sin(this.t * 7) * .05; else b.rotation.z = 0;
      }
      return moving;
    };
  }
  lift(i) { if (this.P?.c && this.P.up !== i) { this.P.up = i; if (i !== null) sfx("whoosh"); } }
  // 掛羊頭：招牌、蓋著的菜、六個茶杯
  front(off) { for (const s of this.seat.values()) s.g.visible = !(off && s.z > 2.1); if (off && this.seat.get(this.tid)?.z > 2.1) this.ring.visible = this.mark.visible = false; this.dirty = 2; }
  _shop(add) { this.camTo("shop"); this.front(1); this.noTags = true; Object.assign(this.P, { d: [], g: [], k: "", s: "" }); }
  shopSign(n, now) { const P = this.P; if (P.s === n) return; P.s = n; const old = P.sg, g = P.sg = this.add(M.makeShop(n), 0, 0, -1.05); if (old) { old.userData.dead = 1; this.drop(old); } if (!now) { sfx("card"); this.go(.9, (q, k) => { g.userData.b.rotation.x = Math.sin(k * 15) * .3 * (1 - k); }, ease.lin); } }
  shopAway() { const P = this.P; for (const d of [...P.d, ...P.g]) { const x = d.position.x; d.userData.dead = 1; this.go(.3, q => { d.position.x = x + q * 6; d.position.y = q * .4; }, ease.in).then(() => this.drop(d)); } P.d = []; P.g = []; this.pickers = []; }
  shopServe(id, n, now) {
    const P = this.P; this.shopAway(); const s = this.seat.get(id), a = s ? [s.x * .75, s.z * .75] : [0, 3]; P.o = 0; if (!now) sfx("whoosh");
    P.d = Array.from({ length: n }, (_, i) => { const g = M.makeDish(-1), x = (i - (n - 1) / 2) * 1.86, z = .72 + Math.abs(i - (n - 1) / 2) * -.1; this.prop.add(g); g.position.set(x, 0, z); if (now) return g; g.visible = false; this.cue(.5, (q, k) => { g.visible = true; g.position.set(lerp(a[0], x, q), Math.sin(k * Math.PI) * .7, lerp(a[1], z, q)); g.rotation.y = (1 - q) * 2.4; if (k === 1) { sfx("cap"); this.dirty = 2; } }, ease.out, i * .13); return g; }); this.dirty = 2;
  }
  shopOpen(c, d, now) {
    const P = this.P; if (P.o || !P.d.length) return; P.o = 1; P.d.forEach((g, i) => { const { top, fill } = g.userData; fill(c[i]); if (now || this.calm) { top.visible = false; return; } const ok = c[i] === d || c[i] === 3, sd = i % 2 ? 1 : -1;
      this.cue(.62, (q, k) => { top.position.y = .16 + q * 2.1; top.rotation.z = sd * q * .5; top.position.x = sd * q * .5; if (k === 1) top.visible = false; }, ease.io, .55 + i * .62).then(() => { if (this.P !== P) return; sfx(ok ? "ding" : "slam"); if (!ok) { this.shake = .55; buzz(70); } for (let j = 0; j < 14; j++) this.dot(g.position.x + (Math.random() - .5) * .9, .5, g.position.z + (Math.random() - .5) * .6, (Math.random() - .5) * .5, .9 + Math.random(), 0, .1 + Math.random() * .16, "#fff4e2", .9, .3); }); }); this.dirty = 2;
  }
  shopCups(tr, now) {
    const P = this.P; if (P.g.length) return; this.shopAway(); P.g = Array.from({ length: 6 }, (_, i) => { const g = M.makeTeacup(), x = (i - 2.5) * .86, z = .95 - Math.abs(i - 2.5) * .1; g.scale.setScalar(1.2); g.position.set(x, 0, z); g.userData.i = i; g.userData.pickY = .4; this.prop.add(g); if (tr[i]) { g.userData.lid.visible = false; g.userData.liq.visible = false; g.userData.off = 1; } if (!now) this.cue(.4, (q, k) => { g.position.y = (1 - q) * 3; if (k === 1) sfx("step"); }, ease.bounce, i * .07); return g; }); this.pickers = P.g.filter(g => !g.userData.off); this.dirty = 2;
  }
  shopSip(x, bad, now) {
    const g = this.P.g[x]; if (!g || g.userData.op) return; g.userData.op = 1; this.pickers = []; const { lid, liq } = g.userData, z0 = g.position.z; if (bad) liq.material.color.set("#f3f6f4"); if (now || this.calm) { lid.visible = false; return; }
    this.cue(.35, q => { g.position.z = z0 + q * .45; }).then(() => this.cue(.55, (q, k) => { lid.position.set(q * .3, .55 + q * 1.7, 0); lid.rotation.z = -q * .9; if (k === 1) lid.visible = false; }, ease.io)).then(() => { const p = g.position; if (bad) { this.shake = .9; sfx("boom"); buzz([120, 50, 260]); this.foam(p.x, .8, p.z, 60, 1.1); } else { sfx("ok"); for (let j = 0; j < 16; j++) this.dot(p.x + (Math.random() - .5) * .3, .8, p.z, (Math.random() - .5) * .3, .8 + Math.random() * .9, 0, .08 + Math.random() * .14, "#fff4e2", 1, .2); } });
  }
  listen(i) { const b = this.P?.c?.userData.bottles[i]; if (b) { b.userData.w = 1.1; sfx("shake"); } }
  openCap(i, bad, now) { const P = this.P; if (!P?.c || P.op.has(i)) return; P.op.add(i); const b = P.c.userData.bottles[i], cap = b.userData.cap; if (now) { cap.visible = false; this.dirty = 2; return; } const v = new T.Vector3(); cap.getWorldPosition(v); sfx("cap"); const a = Math.random() * TAU; this.go(.8, (q, k) => { cap.position.set(Math.cos(a) * 2.6 * k, 2.72 + 5 * k - 8 * k * k, Math.sin(a) * 2.6 * k); cap.rotation.set(k * 14, 0, k * 9); }, ease.lin).then(() => cap.visible = false); if (bad) { this.shake = .8; sfx("spray"); buzz([80, 30, 200]); let n = 0; const go = () => { if (n++ > 34 || !this.prop.children.includes(P.c)) return; for (let k = 0; k < 7; k++) this.dot(v.x, v.y, v.z, (Math.random() - .5) * 2.6, 6 + Math.random() * 5, (Math.random() - .5) * 2.6, .1 + Math.random() * .25, Math.random() < .8 ? "#fff6de" : "#f2b02e", .9 + Math.random() * .6, 10); setTimeout(go, 32); }; go(); } else this.foam(v.x, v.y, v.z, 7, .6); }
  _race(add) { this.camTo("race"); this.noTags = true; const lanes = M.mesh(new T.PlaneGeometry(6.4, 4.5), new T.MeshStandardMaterial({ map: M.tex(1024, 720, (x, w, h) => { x.fillStyle = "#1f6f8f"; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#2a86a8"); g.addColorStop(1, "#175a78"); x.fillStyle = g; x.fillRect(0, 0, w, h); const r = M.seeded(8); x.strokeStyle = "rgba(255,255,255,.12)"; x.lineWidth = 3; for (let i = 0; i < 90; i++) { const X = r() * w, Y = r() * h; x.beginPath(); x.arc(X, Y, 14 + r() * 26, .3, 1.6); x.stroke(); } x.strokeStyle = "#f7efda"; x.setLineDash([26, 18]); x.lineWidth = 5; for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(0, h / 5 * i); x.lineTo(w, h / 5 * i); x.stroke(); } x.setLineDash([]); for (let i = 0; i < 20; i++) for (let k = 0; k < 2; k++) { x.fillStyle = (i + k) % 2 ? "#17110e" : "#fff"; x.fillRect(w - 88 + k * 18, i * h / 20, 18, h / 20); } }), roughness: .22, envMapIntensity: .9 }), { cast: false }); lanes.rotation.x = -Math.PI / 2; add(lanes, 0, .02, 0); this.P.s = M.SHRIMP.map(([c], i) => { const s = add(M.makeShrimp(c), -2.75, .03, -1.8 + i * .9, .82); s.userData.i = i; s.userData.pickY = .3; return s; }); this.pickers = this.P.s; this.P.run = 0; this.tickProp = () => { this.P.s.forEach((s, i) => s.userData.pose(this.t + i * .4, this.P.run ? 1 : .12)); }; }
  race(tr, done, from = [0, 0, 0, 0, 0], end = true) {
    const P = this.P; if (!P?.s) return; const N = tr[0].length, id = P.run = (P.run || 0) + 1, at = (t, i, k) => { const f = k * N, n = Math.floor(f), a = n ? t[n - 1] : from[i], b = t[Math.min(N - 1, n)]; return lerp(a, b, f - n); }; sfx("race"); let c = 0;
    this.go(3.7, (q, k) => { if (P.run !== id) return; tr.forEach((t, i) => { P.s[i].position.x = -2.75 + at(t, i, k) * 5.25; if (Math.random() < .2) this.dot(P.s[i].position.x - .7, .3, P.s[i].position.z, -1.5, 1.2, (Math.random() - .5), .07, "#dff4ff", .4); }); if (Math.floor(k * 19) !== c) { c = Math.floor(k * 19); sfx("step"); } }, ease.lin).then(() => { if (P.run !== id) return; P.run = 0; P.n = (P.n || 0) + 1; if (end) { const w = tr.reduce((b, t, i) => t[N - 1] > tr[b][N - 1] ? i : b, 0), p = P.s[w].position; this.foam(p.x, .5, p.z, 26, 1.2); sfx("win"); } done?.(); });
  }
  raceEnd(tr) { if (this.P?.run) return; this.P?.s?.forEach((s, i) => { s.position.x = -2.75 + tr[i][tr[i].length - 1] * 5.25; }); this.dirty = 2; }
}

// 把人拍成大頭照，名單、頒獎台、挑外觀都用同一個模型。kind：head 大頭照、cup 杯子、tub 人坐在杯子裡、body 全身
// 不能跑 3D 的瀏覽器用的平面頭像
const flat = av => {
  const [, , h, hc, sk, w, face, gear] = lookOf(av), key = [h,hc,sk,w,face,gear].join();
  const cache = flat.cache || (flat.cache = new Map());
  if (cache.has(key)) return cache.get(key);
  const H = PARTS[1].c[hc], S = PARTS[2].c[sk], W = ["#f4ead8", "#d5261c", "#2a5aa0", "#eab42c", "#23283c", "#1d4a66", "#1f7a4d", "#8e2420", "#e79aa6", "#241b19"][w];
  const path = (d, fill) => d ? `<path d="${d}" fill="${fill}"/>` : "";
  // 依 PARTS 順序，後髮在肩膀後面，瀏海在臉前面。
  const back = [
    "", "M20 61Q14 10 50 10T80 61Q50 72 20 61", "M18 88L21 37Q22 10 50 10T79 37L82 88Z",
    "M60 20Q94 5 89 42Q86 60 96 72Q65 69 67 37Z", "M36 16a14 14 0 1 0 28 0a14 14 0 1 0-28 0",
    "M23 60Q4 58 10 40Q1 25 19 21Q20 4 37 9Q49-5 63 9Q80 4 81 21Q99 25 90 40Q96 58 77 60Z",
    "", "", "M33 27Q4 8 8 46L4 68Q24 63 25 41L75 41Q76 63 96 68L92 46Q96 8 67 27Z",
    "", "", "M20 33Q21 9 50 9T80 33Q95 44 84 55Q101 74 74 84H26Q-1 74 16 55Q5 44 20 33"
  ][h];
  const front = h === 6 ? "" : h === 7 ? "M25 39V19Q25 11 33 11H67Q75 11 75 19V39L69 28H31Z" :
    h === 9 ? "M24 43Q15 13 47 10Q68 10 75 4Q85 22 69 29Q32 26 24 43" :
    h === 10 ? "M19 37Q20 9 50 9T81 37Z" :
    "M23 45Q20 10 50 10T77 45" + (h === 1 ? "L67 33H33Z" : h === 2 || h === 11 ? "Q59 39 50 23Q41 39 23 45" : "Q66 25 55 26L40 34L43 27Q31 30 23 45");
  const eyes = ["M40 45h.1M60 45h.1", "M35 46q5-8 10 0M55 46q5-8 10 0", "M40 45h.1M55 45l9-3", "M35 42l10 3M55 45l10-3", "M36 42l8 3-8 3M64 42l-8 3 8 3", "M35 44q5 5 10 0M55 44q5 5 10 0"][face];
  const extra = [
    "", '<path d="M32 45a8 8 0 1 0 16 0a8 8 0 1 0-16 0M48 45h4a8 8 0 1 0 16 0a8 8 0 1 0-16 0" fill="none" stroke="#39261d" stroke-width="3"/>',
    path("M28 39H72L69 50Q55 56 52 44H48Q45 56 31 50Z","#191919"),
    path("M21 30Q24 5 50 5T79 30Z","#d5261c") + path("M22 27H79L92 34H47Z","#8e2420"),
    path("M12 37L23 26L30 6H70L77 26L88 37Z","#edb12a"),
    '<path d="M18 49Q14 9 50 9T82 49" fill="none" stroke="#243760" stroke-width="6"/>' + path("M14 36h14v22H14ZM72 36h14v22H72Z","#2a5aa0"),
    path("M22 22Q50 17 78 22L94 13L87 30L98 40L77 32Q50 27 22 32Z","#d5261c"),
    path("M50 53Q43 48 36 57Q44 59 50 55Q56 59 64 57Q57 48 50 53","#39261d"),
    path("M23 28L19 3L42 16ZM77 28L81 3L58 16Z","#39261d"),
    path("M64 17Q65 0 76 12Q91 7 86 21Q96 33 79 32Q68 44 65 29Q48 24 64 17","#d5261c") + '<circle cx="73" cy="23" r="5" fill="#ffcf33"/>'
  ][gear];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    ${path(back,H)}${path("M14 100Q14 70 50 70T86 100Z",W)}${path("M41 60h18v16q-9 8-18 0Z",S)}
    ${path("M27 40Q27 18 50 18T73 40Q73 69 50 69T27 40",S)}${path(front,H)}
    ${face === 5 ? path("M30 49h12v5H30ZM58 49h12v5H58Z","#ed8468") : ""}
    <g stroke-linecap="round" fill="none"><path d="${eyes}" stroke="#231310" stroke-width="${face === 0 ? 6 : 3.5}"/>
    <path d="${face === 3 ? "M44 57l12-2" : face === 4 ? "M41 55q9 14 18 0Z" : "M42 57q8 6 16 0"}" stroke="#7a2c22" stroke-width="2.6"/></g>${extra}</svg>`;
  const src = "data:image/svg+xml," + encodeURIComponent(svg);
  if (cache.size >= 64) cache.delete(cache.keys().next().value);
  cache.set(key, src);
  return src;
};
// 手上的菜不依賴 WebGL，四種盤色和肉紋各自固定。
const plates = [];
function flatDish(k) {
  if (plates[k]) return plates[k];
  const color = ["#b95b32", "#ab3026", "#e88b72", "#db951c"][k];
  const meat = k === 3 ? '<circle cx="50" cy="44" r="26" fill="#c5291a" stroke="#ffc639" stroke-width="4"/><path fill="#ffdd71" d="M50 23l6 13 15 2-11 11 3 14-13-7-13 7 3-14-11-11 15-2z"/>' :
    [0,1,2].map(i => `<g transform="translate(${12+i*19} ${32-Math.sin(i*1.6)*6}) rotate(-23 18 15)">
    <path d="M0 12Q1 0 18 1Q37 2 36 15L33 28Q27 39 11 32Q-1 28 0 12" fill="${color}" stroke="#76341e" stroke-width="2.5"/>
    <path d="${["M4 15Q18 22 30 9M14 17L13 28","M5 20Q16 19 25 6M19 14L32 22","M3 11Q15 20 33 10M4 20Q17 30 32 20"][k]}" stroke="#ffe7c5" fill="none" stroke-width="4"/></g>`).join("");
  return plates[k] = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <ellipse cx="50" cy="63" rx="46" ry="23" fill="#ae9674"/><ellipse cx="50" cy="56" rx="47" ry="23" fill="#fff9e6" stroke="#32567d" stroke-width="3"/>
    <ellipse cx="50" cy="56" rx="40" ry="17" fill="none" stroke="#598bc0" stroke-width="2"/>
    <path d="M15 53Q4 25 28 35Q26 14 45 27Q64 11 64 33Q89 17 85 52Z" fill="#46883b"/>${meat}</svg>`);
}

export function portraits(stage) {
  const out = new Map(); let r, s, c, sz = 0, failed = !stage.ok, lost = false;
  const ready = () => {
    if (failed || lost) return false;
    if (!r) try {
      init();
      r.domElement.addEventListener("webglcontextlost", e => {
        e.preventDefault(); lost = true; out.clear(); f.clearActors(); stage.onChange?.();
      });
      r.domElement.addEventListener("webglcontextrestored", () => {
        try { s.environment?.dispose(); s.environment = M.makeEnv(r); lost = false; } catch { failed = true; }
        stage.onChange?.();
      });
    } catch { failed = true; return false; }
    return true;
  };
  const init = () => { r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; s = new T.Scene(); s.environment = M.makeEnv(r); s.environmentIntensity = .85; const k = new T.DirectionalLight("#fff1d8", 2.5); k.position.set(-3, 5, 6); const b = new T.DirectionalLight("#ffb27a", 1.6); b.position.set(4, 4, -5); s.add(k, b); c = new T.PerspectiveCamera(18, 1, .1, 60); };
  const size = n => { if (n !== sz) { sz = n; r.setPixelRatio(1); r.setSize(n, n, false); } }, aim = (y, h, z = 1, x = 0) => { const d = h / 2 / Math.tan(c.fov * Math.PI / 360); c.position.set(x, y + d * .1, d * z); c.lookAt(0, y, 0); };
  const cupAt = (v, d) => { const g = M.makeVessel(VESSELS[v], DRINKS[d]); g.rotation.y = VESSELS[v] === "mug" ? -.25 : 0; return g; };
  const pose = (av, set, h = 8.8, y = TALL + 3.1) => { const p = makePerson(av, { cup: 0, stand: 1 }), u = p.userData; p.position.y = u.y0 = TALL; p.rotation.y = -.12; set(u); u.tick(0, 1); aim(y, h); return p; };
  const build = { // 每種照片：擺好東西、對好鏡頭，回傳要丟掉的東西
    head: av => { const p = makePerson(av, { cup: 0, stand: 1 }); p.rotation.y = -.16; aim(4.3, 3.7); return p; },
    body: av => { const p = makePerson(av, { cup: 0, stand: 1 }); p.position.y = p.userData.y0 = TALL; p.rotation.y = -.12; aim(TALL + 2.7, 7.4); return p; },
    // 開票時站在菜牌旁邊的本人：贏的舉手歡呼、輸的垂頭；想題目的歪著頭
    cheer: av => pose(av, u => { u.up = 1; u.talk = 1; u.pitch = -.12; }), sad: av => pose(av, u => { u.sad = 1; u.pitch = .2; }), think: av => pose(av, u => { u.wave = .55; u.yaw = .3; }),
    // 貼額頭：猜的人雙手把紙舉在額頭上（紙和字由畫面疊上去），演的人比手畫腳
    hold: av => pose(av, u => { u.up = 1; u.talk = 1; }, 6.4, TALL + 4), act: av => pose(av, u => { u.wave = 1; u.talk = 1; u.yaw = -.35; u.pitch = -.05; }, 6.4, TALL + 4), win: av => pose(av, u => { u.up = 1; u.talk = 1; u.pitch = -.12; u.yaw = .25; }, 6.4, TALL + 4), blue: av => pose(av, u => { u.sad = 1; u.pitch = .2; }, 6.4, TALL + 4),
    cup: ([v, d]) => { const g = cupAt(v, d), t = VESSELS[v] === "tea" || VESSELS[v] === "wine", h = t ? .8 : g.userData.h * .55; aim(h, t ? 1.95 : 1.5); c.position.y += 1; c.lookAt(0, h, 0); return g; },
    tub: av => { const g = new T.Group(), v = [0, 1, 4, 5].includes(av[0]) ? av[0] : 0, cu = cupAt(v, av[1]), p = makePerson(av, { cup: 0, stand: 1 }); cu.scale.setScalar(2.5 / (v === 1 ? 1 : .86)); p.userData.legs.visible = false; p.scale.setScalar(.8); p.position.y = p.userData.y0 = cu.userData.h * cu.scale.x - 1.15; p.userData.up = .62; p.userData.tick(0, 1); g.add(cu, p); g.userData.dispose = () => { cu.userData.dispose(); p.userData.dispose(); }; aim(3.1, 7); return g; },
  };
  build.dish = ([k]) => { const g = M.makeDish(k, false); g.userData.dispose = () => M.disposeProp(g); const d = 2.15 / 2 / Math.tan(c.fov * Math.PI / 360); c.position.set(0, .2 + d * .62, d * .79); c.lookAt(0, .24, 0); return g; };
  const save = key => {
    const u = r.domElement.toDataURL("image/png");
    if (out.size >= 96) out.delete(out.keys().next().value);
    out.set(key, u); return u;
  };
  const shot = (kind, av, n) => { if (!ready()) return kind === "dish" ? flatDish(av[0]) : kind === "cup" ? "" : flat(av); if (kind !== "dish") av = lookOf(av); const key = kind + n + (kind === "cup" ? av.slice(0, 2) : kind === "tub" || kind === "dish" ? av : av.slice(2)); if (out.has(key)) return out.get(key); size(n); const g = build[kind](av); s.add(g); r.render(s, c); s.remove(g); g.userData.dispose(); return save(key); };
  const f = (av, n = 160) => shot("head", av, n); f.dish = (k, n = 220) => shot("dish", [k], n); f.cup = av => shot("cup", av, 160); f.tub = (av, n = 200) => shot("tub", av, n); f.body = (av, n = 240) => shot("body", av, n); f.pose = (av, k, n = 360) => shot(k, av, n);
  // 全桌合照：六個人以內站一排，再多就分兩排，後排站高一點
  f.group = avs => {
    const L = avs.slice(0, 12).map(lookOf), n = L.length, key = "group" + L.join("|"); if (!n) return ""; if (out.has(key)) return out.get(key); if (!ready()) return ""; const w = 840, h = 460, back = n > 6 ? n >> 1 : 0, g = new T.Group(), P = []; sz = 0; r.setPixelRatio(1); r.setSize(w, h, false);
    L.forEach((av, i) => { const b = i < back, k = b ? i : i - back, m = b ? back : n - back, p = makePerson(av, { stand: 1 }), u = p.userData; u.y0 = TALL + (b ? 2.7 : 0); u[["up", "wave", "up", "run"][i % 4]] = i % 4 === 3 ? 0 : 1; if (!u.up && u.cup) u.cup.visible = false; u.talk = i % 3 ? 1 : 0; u.t = i; p.position.set((k - (m - 1) / 2) * 2.9 + (b && m === n - back ? 1.45 : 0), 0, b ? -2.6 : 0); p.rotation.y = -(k - (m - 1) / 2) * .07; u.tick(0, 1); u.tick(0, 1); g.add(p); P.push(p); });
    const wide = Math.max(3, n - back, back) * 2.9 + 2.2, tall = Math.max(back ? 9.6 : 7.2, wide * h / w), d = tall / 2 / Math.tan(c.fov * Math.PI / 360), y = TALL + 6.7 + (back ? 2.7 : 0) - tall / 2; c.aspect = w / h; c.updateProjectionMatrix(); c.position.set(0, y + d * .06, d); c.lookAt(0, y, 0); s.add(g); r.render(s, c); s.remove(g); P.forEach(p => p.userData.dispose()); c.aspect = 1; c.updateProjectionMatrix(); return save(key);
  };
  // 動作遊戲裡跑來跑去的本人：五個方向乘三個動作，左邊用右邊翻過去（衣服或杯子上有字的不能翻，要拍滿八個方向）。一格最多補一張，倒數的時候就先備好。kind：run 跑步、side 從旁邊看的跑步、tub 坐在杯子裡
  const acts = new Map(), DEG = Math.PI / 180; let drawn = -1;
  f.clearActors = () => { for (const a of acts.values()) a.dispose(); acts.clear(); };
  f.actor = (av, kind = "run") => {
    if (!ready()) return null;
    av = lookOf(av); const key = kind + av.join(); if (acts.has(key)) { const a = acts.get(key); acts.delete(key); acts.set(key, a); return a; } const N = kind === "flee" ? 248 : 176, tub = kind === "tub", flee = kind === "flee", side = kind === "side" || flee, el = (tub ? 34 : side ? 7 : 44) * DEG, bust = kind === "bust", kid = kind === "kid", span = tub ? 8.3 : bust ? 8.4 : kid ? 11.3 : 11.6, mid = tub ? 3.5 : bust ? 3.25 : kid ? 5 : 5.05, F = tub || bust ? 0 : side ? 8 : 2, D = side ? 1 : tub || [5, 6, 9].includes(av[5]) ? 8 : 5, set = [], foot = .5 + mid * Math.cos(el) / span; let g = null, p = null;
    const make = i => { drawn = performance.now(); size(N); if (!g) { g = new T.Group(); p = makePerson(av, { cup: 0, stand: 1, mini: kid || bust ? 2 : 1 }); g.add(p); if (tub) { const v = [0, 1, 4, 5].includes(av[0]) ? av[0] : 0, cu = cupAt(v, av[1]); cu.scale.setScalar(2.5 / (v === 1 ? 1 : .86)); p.userData.legs.visible = false; p.scale.setScalar(.8); p.userData.y0 = cu.userData.h * cu.scale.x - 1.15; p.userData.up = .6; g.add(cu); } else if (bust) { p.userData.legs.visible = false; p.userData.y0 = -.9; } else p.userData.y0 = p.userData.tall; } const u = p.userData, d = i % D, m = i / D | 0; p.rotation.y = flee ? 0 : Math.PI / 2 - (side ? 0 : d - 2) * Math.PI / 4; if (!tub && !bust) { u.run = m ? 1 : 0; u.ph = side ? (m - 1) / 8 * TAU : m === 1 ? Math.PI / 2 : -Math.PI / 2; } u.pitch = side ? -.08 : -.3; if (flee) u.up = .45; u.tick(0, 1); const dist = span / 2 / Math.tan(c.fov * DEG / 2); c.position.set(0, mid + Math.sin(el) * dist, Math.cos(el) * dist); c.lookAt(0, mid, 0); s.add(g); r.render(s, c); s.remove(g); const q = document.createElement("canvas"); q.width = q.height = N; q.getContext("2d").drawImage(r.domElement, 0, 0); set[i] = q; };
    const A = { // 腳踩在 (X, Y)，h 是整張圖的高度。a 朝哪、ph 跑到第幾步、m 有沒有在動
      draw(x, X, Y, h, { a = Math.PI / 2, ph = 0, m = 0 } = {}) { if (!ready()) return; const fl = D === 5 && Math.cos(a) < -.02, b = fl ? Math.PI - a : a, w = Math.round(Math.atan2(Math.sin(b), Math.cos(b)) / (Math.PI / 4)), d = D === 1 ? 0 : D === 5 ? clamp(w, -2, 2) + 2 : w + 10 & 7, n = Math.floor(ph / TAU * 4) & 3, i = tub || bust || !m ? d : side ? 1 + (Math.floor(ph / TAU * 8) & 7) : n % 2 ? d : n ? d + 2 * D : d + D; let q = set[i]; if (!q) { if (performance.now() - drawn > 9 || !set.some(Boolean)) { make(i); q = set[i]; } else q = set[d] || set.find(Boolean); } if (fl) { x.save(); x.translate(X, 0); x.scale(-1, 1); x.drawImage(q, -h / 2, Y - h * foot, h, h); x.restore(); } else x.drawImage(q, X - h / 2, Y - h * foot, h, h); },
      warm() { if (!ready() || performance.now() - drawn < 9) return false; for (let i = 0; i < D * (F + 1); i++) if (!set[i]) { make(i); return true; } A.dispose(); return false; },
      dispose() { if (g) { p.userData.dispose(); if (tub) g.children[1].userData.dispose(); g = p = null; } },
    }; acts.set(key, A); if (acts.size > 28) { const [k, a] = acts.entries().next().value; a.dispose(); acts.delete(k); } return A;
  };
  // 挑外觀時會動的那一個：畫到指定的 2D 畫布上，拖曳可以轉
  f.ready = ready;
  f.show = (cv, get) => {
    if (!ready()) return;
    let raf, last = 0, p = null, sig = "", yaw = -.25, spin = 0, down = null, x = cv.getContext("2d"), box = new T.Group(), wav = 0; const calm = stage.calm, n = Math.min(640, Math.round((cv.parentElement.clientHeight || 220) * Math.min(2, devicePixelRatio || 1))); cv.width = cv.height = n;
    const seat = M.makeStool("#1d6aa8"); seat.position.y = SEAT - .08; box.add(seat);
    const f = t => { raf = requestAnimationFrame(f); if (!ready()) return; const dt = Math.min(.05, (t - (last || t)) / 1000); if (last && t - last < 30) return; last = t; const av = lookOf(get()), k = av.join(); if (k !== sig) { if (p) { box.remove(p); p.userData.dispose(); } const u0 = p?.userData; p = makePerson(av, { seed: 2 }); if (u0) { p.userData.t = u0.t; wav = 1.2; } sig = k; box.add(p); } wav = Math.max(0, wav - dt); p.userData.wave += ((wav > .25 ? 1 : 0) - p.userData.wave) * Math.min(1, dt * 12); if (p.userData.wave < .004) p.userData.wave = 0; if (!down) { yaw += spin * dt; spin *= .05 ** dt; } box.rotation.y = yaw; p.userData.tick(dt, calm); size(n); s.add(box); aim(1.3, 5.9); r.render(s, c); s.remove(box); x.clearRect(0, 0, n, n); x.drawImage(r.domElement, 0, 0); };
    const dn = e => { down = [e.clientX, yaw]; spin = 0; cv.setPointerCapture?.(e.pointerId); }, mv = e => { if (!down) return; const y = down[1] + (e.clientX - down[0]) * .012; spin = clamp((y - yaw) * 30, -9, 9); yaw = y; }, up = () => { down = null; }; cv.addEventListener("pointerdown", dn); cv.addEventListener("pointermove", mv); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); raf = requestAnimationFrame(f);
    return () => { cancelAnimationFrame(raf); p?.userData.dispose(); seat.children[0].material.dispose();
      cv.removeEventListener("pointerdown", dn); cv.removeEventListener("pointermove", mv); cv.removeEventListener("pointerup", up); cv.removeEventListener("pointercancel", up); };
  }; return f;
}
export const HOME = me => [[0, 0], [1, 4], [2, 1], [3, 9], [4, 2]].map(([i, k]) => ({ id: "h" + i, name: "", on: true, sips: i * 2, av: i === 0 && me ? me : cast(k), a: -Math.PI / 2 + [0, -.62, .62, -1.2, 1.2][i] }));
