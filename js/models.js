// 3D 道具。全部用程式算出來，沒有外部模型檔。單位：桌面半徑 = 5。
import * as T from "../vendor/three.js";
import { watch, later } from "./type.js";
import { drawCardFace } from "./flat.js";
export { drawCardFace, SHRIMP } from "./flat.js";

export const TAU = Math.PI * 2;
const cv = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(watch(c.getContext("2d"), c), w, h); return c; };
export const tex = (w, h, f, o = {}) => { const t = new T.CanvasTexture(cv(w, h, f)); /* 貼圖上有字的，字型到了再重畫 */ const cancel = later(t.image, () => { t.image.width = w; f(t.image.getContext("2d"), w, h); t.needsUpdate = true; }); if (cancel) t.addEventListener("dispose", cancel); if (!o.data) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (o.rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(o.rep, o.rep); } return t; };
// 固定亂數，畫面每次都一樣
export const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// 高度圖轉法線圖，讓桌巾皺褶和磨石子有真的凹凸
export function normalFrom(w, h, draw, k = 2, rep) {
  const x = cv(w, h, () => {}).getContext("2d");
  const rows = normals(w, h, draw, k, x);
  rows(0, h);
  const t = new T.CanvasTexture(x.canvas);
  t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); }
  return t;
}
function normals(w, h, draw, k, x, source = cv(w, h, () => {})) {
  const ctx = source.getContext("2d");
  if (draw) draw(ctx, w, h);
  const src = ctx.getImageData(0, 0, w, h).data;
  const im = x.createImageData(w, h);
  return (start, end) => {
    for (let j = start; j < end; j++) for (let i = 0; i < w; i++) {
      const q = (j * w + i) * 4;
      const a = (src[i ? q - 4 : q + 4 * (w - 1)] - src[i + 1 < w ? q + 4 : q - 4 * (w - 1)]) * k / 255;
      const b = (src[j ? q - w * 4 : q + 4 * w * (h - 1)] - src[j + 1 < h ? q + w * 4 : q - 4 * w * (h - 1)]) * k / 255;
      const l = 127.5 / Math.sqrt(a * a + b * b + 1);
      im.data[q] = a * l + 127.5;
      im.data[q + 1] = 127.5 - b * l;
      im.data[q + 2] = l + 127.5;
      im.data[q + 3] = 255;
    }
    if (end === h) x.putImageData(im, 0, 0);
  };
}
export const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
async function clothNormal(draw) {
  const x = cv(1024, 1024, () => {}).getContext("2d");
  const source = cv(1024, 1024, () => {});
  await draw(source.getContext("2d"), 1024, 1024);
  await nextFrame();
  const rows = normals(1024, 1024, null, 5, x, source);
  for (let j = 0; j < 1024; j += 128) {
    await nextFrame();
    rows(j, j + 128);
  }
  const t = new T.CanvasTexture(x.canvas);
  t.anisotropy = 8;
  return t;
}
const lathe = (pts, seg = 48) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg);
const std = o => new T.MeshStandardMaterial(o), phy = o => new T.MeshPhysicalMaterial(o);
export const mesh = (g, m, o = {}) => { const x = new T.Mesh(g, m); x.castShadow = o.cast !== false; x.receiveShadow = o.recv !== false; if (o.p) x.position.set(...o.p); if (o.r) x.rotation.set(...o.r); return x; };

const linked = new WeakSet();
// 等著色程式編好。不支援平行編譯的瀏覽器一等就會停住，所以一格只等一支
export async function programs(r) {
  if (r.extensions.has("KHR_parallel_shader_compile")) { while (r.info.programs.some(p => !p.isReady())) await nextFrame(); return; }
  for (const p of [...r.info.programs]) { if (linked.has(p) || !p.program) continue; linked.add(p); await nextFrame(); if (p.program) p.getUniforms(); }
}
export async function gpuDone(renderer) {
  const gl = renderer.getContext(), fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  if (fence) {
    while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) await nextFrame();
    gl.deleteSync(fence);
  }
}

// ── 燈光環境：兩支日光燈管加紅燈籠，反射在不鏽鋼和玻璃上 ──
export async function makeEnv(renderer) {
  const s = new T.Scene(), box = (w, h, d, x, y, z, c, i) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  box(40, 24, 40, 0, 0, 0, "#3a2620", .5);
  box(1.3, .3, 15, -4.5, 10, -2, "#fff1da", 15); box(1.3, .3, 15, 4.5, 10, -2, "#fff1da", 15); box(9, 3.4, .2, 0, 6, -18, "#ffd9a0", 5);
  box(2.4, 2.8, 2.4, -14, 5, -9, "#ff3a1c", 9); box(2.4, 2.8, 2.4, 14, 5, -9, "#ff3a1c", 9); box(12, 5, .2, 0, 3, 18, "#7fb8d8", 1.4); box(40, .2, 40, 0, -11, 0, "#5a1a12", .8);
  // 先沿用同一組立方體鏡頭和渲染目標，收齊各道濾鏡再實畫。
  const pass = Object.create(renderer), jobs = new Map(), g = new T.PMREMGenerator(pass);
  pass.render = (obj, camera) => {
    const key = obj.material || obj;
    if (!jobs.has(key)) jobs.set(key, renderer.compileAsync(obj, camera));
  };
  let probe;
  try {
    probe = g.fromScene(s, .025);
    await Promise.all(jobs.values());
    await programs(renderer);
    delete pass.render;
    const result = g.fromScene(s, .025);
    await gpuDone(renderer);
    return result;
  } finally {
    probe?.dispose();
    g.dispose();
    s.children.forEach(o => { o.geometry.dispose(); o.material.dispose(); });
  }
}

// ── 桌子 ──
export async function makeTable() {
  const g = new T.Group(), rnd = seeded(7);
  const crease = async (x, w, h) => { x.fillStyle = "#808080"; x.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { if (i && i % 10 === 0) await nextFrame(); const a = rnd() * TAU, l = 160 + rnd() * 420, X = rnd() * w, Y = rnd() * h; const lg = x.createLinearGradient(X - Math.sin(a) * 26, Y + Math.cos(a) * 26, X + Math.sin(a) * 26, Y - Math.cos(a) * 26); lg.addColorStop(0, "rgba(255,255,255,0)"); lg.addColorStop(.5, `rgba(${rnd() < .5 ? "255,255,255" : "0,0,0"},${.04 + rnd() * .09})`); lg.addColorStop(1, "rgba(255,255,255,0)"); x.strokeStyle = lg; x.lineWidth = 18 + rnd() * 46; x.lineCap = "round"; x.filter = "blur(7px)"; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + Math.cos(a) * l / 2 + rnd() * 50, Y + Math.sin(a) * l / 2, X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke(); } };
  const nm = await clothNormal(crease);
  await nextFrame();
  // 桌巾：紅底，邊緣一圈金色回紋
  const cloth = tex(1024, 1024, (x, w) => {
    const c = w / 2; x.fillStyle = "#c4201a"; x.fillRect(0, 0, w, w); const rg = x.createRadialGradient(c, c, 60, c, c, c); rg.addColorStop(0, "#c2211a"); rg.addColorStop(.7, "#ad1a15"); rg.addColorStop(1, "#8a100e"); x.fillStyle = rg; x.fillRect(0, 0, w, w);
    x.strokeStyle = "#f2b63c"; x.lineWidth = 3; for (const r of [478, 440]) { x.beginPath(); x.arc(c, c, r, 0, TAU); x.stroke(); }
    const n = 72; x.lineWidth = 3.4; for (let i = 0; i < n; i++) { x.save(); x.translate(c, c); x.rotate(i / n * TAU); x.translate(0, -459); x.beginPath(); x.moveTo(-17, 11); x.lineTo(-17, -11); x.lineTo(13, -11); x.lineTo(13, 6); x.lineTo(-8, 6); x.lineTo(-8, -3); x.lineTo(4, -3); x.stroke(); x.restore(); }
  });
  const top = lathe([[0, 0], [4.86, 0], [4.96, -.03], [5.02, -.1], [5.03, -.2], [5.0, -.36], [5.03, -.52], [4.97, -.56]], 128);
  // 桌面用平面座標貼圖，桌巾花紋才不會變形
  { const p = top.attributes.position, u = top.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, .5 + p.getX(i) / 10.06, .5 - p.getZ(i) / 10.06); }
  const clothM = phy({ map: cloth, normalMap: nm, normalScale: new T.Vector2(.55, .55), roughness: .32, clearcoat: .58, clearcoatRoughness: .26, clearcoatNormalMap: nm, clearcoatNormalScale: new T.Vector2(.5, .5), envMapIntensity: .55, side: T.DoubleSide });
  g.add(mesh(top, clothM, { cast: true }));
  // 不鏽鋼轉盤
  const brush = tex(1024, 1024, (x, w) => { const c = w / 2, im = x.createRadialGradient(c, c, 0, c, c, c); im.addColorStop(0, "#dfe2e5"); im.addColorStop(1, "#cdd1d6"); x.fillStyle = im; x.fillRect(0, 0, w, w); for (let i = 0; i < 1500; i++) { x.strokeStyle = `rgba(${rnd() < .55 ? "255,255,255" : "70,76,84"},${rnd() * .075})`; x.lineWidth = .4 + rnd() * .7; const a = rnd() * TAU; x.beginPath(); x.arc(c, c, 8 + rnd() * (c - 10), a, a + .6 + rnd() * 3); x.stroke(); } });
  const rough = tex(512, 512, (x, w) => { x.fillStyle = "#6a6a6a"; x.fillRect(0, 0, w, w); for (let i = 0; i < 700; i++) { const v = 92 + rnd() * 40 | 0; x.strokeStyle = `rgba(${v},${v},${v},.5)`; x.lineWidth = 1; const a = rnd() * TAU; x.beginPath(); x.arc(w / 2, w / 2, 4 + rnd() * 252, a, a + 1 + rnd() * 3); x.stroke(); } }, { data: 1 });
  const spin = new T.Group(); spin.position.y = .02; const steel = std({ map: brush, color: "#fff", metalness: .82, roughness: .56, roughnessMap: rough, envMapIntensity: 1.7, side: T.DoubleSide });
  const disc = lathe([[0, .13], [2.62, .13], [2.68, .16], [2.76, .17], [2.81, .13], [2.81, .05], [2.72, 0]], 128); { const p = disc.attributes.position, u = disc.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, .5 + p.getX(i) / 5.8, .5 - p.getZ(i) / 5.8); }
  spin.add(mesh(disc, steel)); g.add(spin); g.add(mesh(lathe([[2.1, -5.38], [2.05, -5.25], [.9, -5.1], [.42, -4.8], [.36, -1.2], [1.6, -.5]], 32), std({ color: "#3a2a24", roughness: .6, metalness: .3 }))); g.userData = { spin, clothM }; return g;
}
export function makeFloor() {
  const map = tex(1024, 1024, x => {
    const rnd = seeded(21);
    x.fillStyle = "#594334"; x.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 1024; i += 40) {
      for (let j = 0; j < 1024; j += 40) {
        x.fillStyle = rnd() < .5 ? "#aa9277" : "#a38d73";
        x.fillRect(i, j, 39, 39);
        x.fillStyle = "#ffe4b933"; x.fillRect(i, j, 39, 1);
        x.fillStyle = "#72513a";
        x.beginPath(); x.moveTo(i-4, j); x.lineTo(i, j-4); x.lineTo(i+4, j); x.lineTo(i, j+4); x.fill();
      }
    }
    const shade = x.createRadialGradient(512, 512, 0, 512, 512, 430);
    shade.addColorStop(0, "#1f100ce8"); shade.addColorStop(.15, "#241009bd");
    shade.addColorStop(.28, "#24100922"); shade.addColorStop(.55, "#24100999");
    shade.addColorStop(1, "#241009");
    x.fillStyle = shade; x.fillRect(0, 0, 1024, 1024);
  });
  map.anisotropy = 2;
  const m = mesh(new T.PlaneGeometry(70, 70), std({ map, roughness: .58, envMapIntensity: .38 }),
    { cast: false, r: [-Math.PI / 2, 0, 0], p: [0, -5.38, 0] });
  // 霧只看前後距離，橫向時會看到地板左右的盡頭；所以離桌子越遠就越融進背景
  m.material.onBeforeCompile = q => {
    q.vertexShader = q.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vFar;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFar = position.xy;");
    q.fragmentShader = q.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vFar;").replace("#include <fog_fragment>", "#include <fog_fragment>\n#ifdef USE_FOG\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(12., 32., length(vFar)));\n#endif");
  };
  return m;
}
// 椅腳接地陰影共用一張小圖和一次繪製。
export function makeSeatShadows(stools) {
  const map = tex(64, 64, x => {
    const spot = (a, b, r, c) => {
      const g = x.createRadialGradient(a, b, 0, a, b, r);
      g.addColorStop(0, c); g.addColorStop(1, "#18090500");
      x.fillStyle = g; x.fillRect(a-r, b-r, 2*r, 2*r);
    };
    spot(32, 32, 32, "#18090599");
    for (const a of [22, 42]) for (const b of [22, 42]) spot(a, b, 7, "#180905bc");
  });
  const mat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
  const m = new T.InstancedMesh(new T.PlaneGeometry(3.8, 3.8).rotateX(-Math.PI/2), mat, stools.length);
  m.frustumCulled = false;
  const matrix = new T.Matrix4();
  m.userData.sync = () => {
    let n = 0, changed = false;
    for (const stool of stools) {
      if (!stool.visible) continue;
      const { x, z } = stool.position;
      const i = n++ * 16, a = m.instanceMatrix.array;
      if (a[i+12] === Math.fround(x) && a[i+14] === Math.fround(z)) continue;
      m.setMatrixAt(n-1, matrix.makeTranslation(x, -5.36, z));
      changed = true;
    }
    m.count = n;
    if (changed) m.instanceMatrix.needsUpdate = true;
  };
  return m;
}
// 店面共用一張圖，兩側延伸暗牆。燈光烘在圖裡，不加光源。
export function makeShopWall(low) {
  const map = tex(low ? 512 : 1024, low ? 256 : 512, (x, w) => {
    x.scale(w / 1024, w / 1024);
    const box = (a, b, u, v, c) => { x.fillStyle = c; x.fillRect(a, b, u, v); };
    const glow = (a, b, r, c) => {
      const g = x.createRadialGradient(a, b, 0, a, b, r);
      g.addColorStop(0, c); g.addColorStop(1, "#ff781000");
      box(a-r, b-r, r*2, r*2, g);
    };
    const oval = (a, b, u, v, c) => {
      x.beginPath(); x.ellipse(a, b, u, v, 0, 0, TAU); x.fillStyle = c; x.fill();
    };
    x.textAlign = "center"; x.textBaseline = "middle";
    box(0, 0, 1024, 512, "#311b16");
    for (let i = 0; i < 1024; i += 32) {
      for (let j = 142; j < 488; j += 32) {
        box(i, j, 30, 30, j < 354 ? "#996c4e" : "#375353");
        box(i, j, 30, 2, "#ffedbc35");
      }
    }
    for (let i = 0; i < 1024; i += 18) box(i, 0, 13, 149, "#533124");
    box(0, 145, 1024, 19, "#271411"); box(0, 147, 1024, 3, "#9d5226");
    box(0, 350, 1024, 9, "#201715"); box(0, 487, 1024, 25, "#281612");
    // 出菜口和爐火
    box(346, 205, 332, 243, "#51251b"); box(354, 210, 316, 192, "#271919");
    for (let i = 363; i < 659; i += 24) box(i, 248, 20, 108, "#573229");
    for (const a of [440, 575]) {
      glow(a, 375, 110, "#ff6000");
      for (let i = -4; i <= 4; i++) {
        const h = 36 + 23 * Math.sin(i*4+a), u = a+i*8;
        x.fillStyle = "#ff9222"; x.beginPath(); x.moveTo(u-9, 375);
        x.quadraticCurveTo(u-11, 351, u+6, 375-h);
        x.quadraticCurveTo(u, 354, u+10, 375); x.fill();
      }
      oval(a, 367, 31, 12, "#ffed99"); oval(a, 380, 54, 13, "#321710");
      box(a+32, 369, 41, 5, "#301913");
    }
    box(324, 388, 376, 13, "#dd9460"); box(324, 401, 376, 80, "#673322");
    for (let i = 330; i < 696; i += 21) box(i, 403, 5, 77, "#381914");
    // 冰櫃
    for (const a of [74, 822]) {
      box(a, 214, 128, 275, "#241f1c"); box(a+6, 219, 116, 28, "#bd3525");
      box(a+7, 252, 114, 212, "#75aaa1");
      for (let j = 303; j < 460; j += 51) {
        for (let i = 0; i < 6; i++) {
          const b = a+11+i*18;
          box(b+4, j-41, 7, 15, "#335744"); box(b, j-30, 14, 30, "#224438");
          box(b, j-24, 14, 15, i % 3 ? "#e5bb63" : "#b84426");
        }
        box(a+7, j, 114, 4, "#c5efdc");
      }
      box(a+14, 252, 26, 212, "#e2ffff38"); box(a+61, 252, 6, 212, "#203838");
      box(a+7, 252, 114, 5, "#d8fff2");
    }
    for (const [i, dish] of ["炒蛤蜊","三杯雞","炒水蓮","鹽酥蝦","薑絲蚵","煎菜脯"].entries()) {
      const a = 212 + i*44 + (i >= 3 ? 340 : 0);
      box(a+3, 194, 39, 161, "#33190f99"); box(a, 185, 37, 159, "#cc8543");
      box(a+2, 186, 33, 154, "#f2bc71"); oval(a+18, 197, 3, 3, "#643217");
      x.font = "bold 29px serif"; x.fillStyle = "#512112";
      [...dish].forEach((c, j) => x.fillText(c, a+18, 227+j*37));
      box(a+13, 322, 11, 11, "#ac3020");
    }
    x.save(); x.translate(0, 11);
    box(389, 176, 246, 106, "#421713"); box(393, 180, 238, 96, "#f5aa49");
    box(397, 184, 230, 88, "#a52013");
    x.font = "900 65px serif"; x.fillStyle = "#ffe29b"; x.fillText("呼乾啦", 512, 232);
    x.restore();
    x.save(); x.translate(0, -35);
    for (const a of [363, 661]) {
      glow(a, 240, 122, "#ff941cbd");
      box(a-2, 0, 4, 210, "#1a0e0a");
      box(a-12, 185, 24, 102, "#471710"); box(a-4, 283, 8, 27, "#ce4622");
      oval(a, 236, 32, 44, "#c5220c"); oval(a, 236, 25, 43, "#fa4814");
      oval(a, 236, 15, 42, "#ff9432");
      for (let j = -3; j <= 3; j++) {
        const r = Math.sqrt(1-j*j/16)*31;
        box(a-r, 236+j*11, r*2, 2, "#b8201280");
      }
      glow(a, 234, 45, "#ffde73cc");
    }
    x.restore();
    const shade = x.createLinearGradient(0, 0, 0, 512);
    for (const [k, c] of [[0,"#241009"],[.24,"#241009e6"],[.36,"#24100930"],[.55,"#24100922"],[1,"#160d09aa"]]) shade.addColorStop(k,c);
    box(0,0,1024,512,shade);
    for (const a of [0,1024]) {
      const edge = x.createLinearGradient(a,0,a ? 830 : 194,0);
      edge.addColorStop(0,"#241009"); edge.addColorStop(1,"#24100900");
      box(a ? 830 : 0,0,194,512,edge);
    }
  });
  map.anisotropy = 1;
  const geo = new T.PlaneGeometry(90, 28), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - .5) * 90 / 28 + .5, uv.getY(i) * 2);
  return mesh(geo, new T.MeshBasicMaterial({ map, fog: false, toneMapped: false }),
    { p: [0, 8.62, -11], cast: false, recv: false });
}
// 椅面、四腳和腳踏圈都用同一種塑膠。
let stoolG;
export function makeStool(c = "#d5261c") {
  if (!stoolG) {
    const parts = [lathe([[0, .1], [.95, .1], [1.12, .04], [1.2, -.08], [1.2, -.26], [1.12, -.28]], 40)];
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + .78, x = Math.cos(a), z = Math.sin(a);
      const leg = new T.CylinderGeometry(.09, .13, 3.3, 8);
      leg.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(z*.1, 0, -x*.1)));
      parts.push(leg.translate(x*.98, -1.75, z*.98));
    }
    parts.push(new T.TorusGeometry(1.02, .06, 8, 32).rotateX(Math.PI/2).translate(0, -2.1, 0));
    stoolG = T.mergeGeometries(parts);
  }
  const g = new T.Group();
  g.add(mesh(stoolG, phy({ color: c, roughness: .33, clearcoat: .35, side: T.DoubleSide })));
  return g;
}

// ── 酒杯 ──  每種：外輪廓、內壁半徑函式、液面上下界、大小
const glassM = (tint = "#ffffff", op = .2) => phy({ color: tint, transparent: true, opacity: op, roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.9, side: T.DoubleSide, depthWrite: false, specularIntensity: 1 });
export const LIQ = {
  beer: ["#f0a51a", "#fff6dc", 1], stout: ["#3a1709", "#e2bf8c", 1], red: ["#7d0f22", null], plum: ["#d9502f", null], tea: ["#a8571a", null], milk: ["#d8b48c", "#f1dcc0", .4], sour: ["#e9417e", "#ffd1e2", .6], water: ["#cfe9f2", null],
};
const V = {
  beer: { out: [[0, 0], [.33, 0], [.36, .03], [.37, .1], [.44, .98], [.445, 1.0], [.42, 1.0], [.35, .14], [0, .13]], in: [.335, .405], y: [.14, .93], lab: 1 },
  mug: { out: [[0, 0], [.48, 0], [.52, .05], [.52, .12], [.49, .18], [.5, 1.1], [.53, 1.16], [.53, 1.22], [.47, 1.22], [.44, .16], [0, .14]], in: [.43, .455], y: [.16, 1.12], handle: [.52, .66, .33, .062], ribs: 1 },
  wine: { out: [[0, 0], [.36, .0], [.38, .02], [.1, .06], [.045, .12], [.04, .56], [.1, .62], [.3, .74], [.42, .95], [.43, 1.12], [.36, 1.42], [.34, 1.42], [.4, 1.12], [.39, .97], [.27, .78], [0, .67]], prof: [[0, .68], [.26, .79], [.375, .97], [.385, 1.05]], y: [.68, 1.06] },
  shot: { out: [[0, 0], [.25, 0], [.27, .03], [.34, .68], [.315, .68], [.25, .16], [0, .15]], in: [.245, .305], y: [.16, .61] },
  whisky: { out: [[0, 0], [.43, 0], [.47, .04], [.47, .7], [.48, .74], [.445, .74], [.43, .15], [0, .14]], in: [.422, .437], y: [.15, .52], facet: 10, ice: 1 },
  bamboo: { out: [[0, 0], [.38, 0], [.4, .04], [.39, .5], [.42, .53], [.42, .59], [.39, .62], [.41, 1.06], [.35, 1.06], [.33, .2], [0, .2]], in: [.325, .345], y: [.2, .97], solid: "bamboo" },
  tea: { out: [[0, 0], [.36, 0], [.38, .03], [.46, 1.15], [.47, 1.17], [.445, 1.17], [.36, .06], [0, .05]], in: [.355, .435], y: [.06, 1.06], lid: 1, pearls: 1 },
  yakult: { out: [[0, 0], [.27, 0], [.3, .04], [.3, .34], [.25, .44], [.25, .52], [.3, .62], [.3, .84], [.2, .96], [.2, 1.02], [.17, 1.02], [.17, .95], [.26, .8], [.26, .06], [0, .05]], in: [.255, .255], y: [.06, .8], solid: "plastic", straw: 1 },
};
const geoC = {}, shared = new WeakSet();
const gc = (k, f) => {
  if (geoC[k]) return geoC[k];
  const v = geoC[k] = f();
  for (const a of Array.isArray(v) ? v : [v]) shared.add(a);
  return v;
};
// 只釋放道具自己的資源，共用的模型和貼圖留給下一局
export function disposeProp(g) {
  const freed = new Set();
  const drop = a => { if (a && !shared.has(a) && !freed.has(a)) { freed.add(a); a.dispose(); } };
  g.traverse(o => {
    if (o.isInstancedMesh) drop(o);
    drop(o.geometry);
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || shared.has(m)) continue;
      drop(m.map); drop(m.normalMap); drop(m);
    }
  });
}
const bambooT = () => gc("bt", () => tex(256, 256, (x, w, h) => { x.fillStyle = "#b9b35a"; x.fillRect(0, 0, w, h); const r = seeded(3); for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(${r() < .5 ? "86,104,34" : "226,214,130"},${r() * .22})`; x.fillRect(r() * w, 0, 1 + r() * 5, h); } x.fillStyle = "rgba(70,70,20,.5)"; x.fillRect(0, h * .42, w, 5); }));
const labelT = () => gc("lt", () => tex(512, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = "#d5261c"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = '700 74px "WDXL Lubrifont TC","PingFang TC",sans-serif'; for (const c of [w * .25, w * .75]) { x.fillText("呼乾啦", c, h * .46); x.fillRect(c - 100, h * .86, 200, 5); } }));
// 接觸陰影：貼在桌面上的一圈柔和暗影，東西才不會像浮著
export const blob = (r, o = .55) => { const m = mesh(gc("blob", () => new T.PlaneGeometry(2, 2)), gc("blobm" + o, () => new T.MeshBasicMaterial({ map: gc("blobt", () => tex(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 14, 64, 64, 64); g.addColorStop(0, "rgba(20,2,0,1)"); g.addColorStop(.45, "rgba(20,2,0,.55)"); g.addColorStop(1, "rgba(20,2,0,0)"); x.fillStyle = g; x.fillRect(0, 0, w, w); })), transparent: true, opacity: o, depthWrite: false })), { cast: false, recv: false, r: [-Math.PI / 2, 0, 0], p: [0, .012, 0] }); m.scale.setScalar(r); m.renderOrder = 0; return m; };
export function makeVessel(kind = "beer", liq = "beer") {
  const d = V[kind], g = new T.Group(), seg = d.facet || 48, shell = new T.Group(); g.add(shell);
  const geo = gc("v" + kind, () => { const o = lathe(d.out, seg); if (d.facet) { const n = o.toNonIndexed(); n.computeVertexNormals(); return n; } return o; });
  const m = d.solid === "bamboo" ? std({ map: bambooT(), roughness: .5 }) : d.solid === "plastic" ? phy({ color: "#f3e4cc", roughness: .35, transparent: true, opacity: .82, side: T.DoubleSide }) : gc("gm" + kind, () => glassM("#ffffff", kind === "tea" ? .16 : .2));
  const body = mesh(geo, m, { recv: false }); body.renderOrder = 3; body.castShadow = !!d.solid; shell.add(body);
  const y0 = d.y[0], y1 = d.y[1], L = LIQ[liq] || LIQ.beer;
  const rAt = y => { if (d.prof) { const p = d.prof; for (let i = 1; i < p.length; i++) if (y <= p[i][1]) { const k = (y - p[i - 1][1]) / (p[i][1] - p[i - 1][1]); return p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k; } return p[p.length - 1][0]; } return d.in[0] + (d.in[1] - d.in[0]) * (y - y0) / (y1 - y0); };
  const lm = phy({ color: L[0], roughness: .08, transparent: liq !== "stout" && liq !== "milk", opacity: liq === "water" ? .38 : .9, emissive: L[0], emissiveIntensity: liq === "stout" ? .04 : .26, envMapIntensity: .8, clearcoat: .6 }), fm = std({ color: L[1] || L[0], roughness: .85 });
  const liquid = mesh(new T.BufferGeometry(), lm, { recv: false }), foam = mesh(new T.BufferGeometry(), fm, { recv: false }); liquid.renderOrder = 1; foam.renderOrder = 2; shell.add(liquid, foam);
  const fh = L[1] ? .17 * L[2] * (y1 - y0) : 0; let level = -1;
  // 0 到 1 的酒量。液面隨杯身內徑變化
  const set = v => { v = Math.max(0, Math.min(1, v)); if (Math.abs(v - level) < .004) return; level = v; liquid.visible = v > .02; foam.visible = v > .06 && fh > 0; if (v <= .02) return; const top = y0 + (y1 - y0) * v, ft = Math.min(fh, (top - y0) * .5), lt = top - ft, N = 8, pr = [[0, y0]]; for (let i = 0; i <= N; i++) { const y = y0 + (lt - y0) * i / N; pr.push([rAt(y) - .008, y]); } pr.push([0, lt + .001]); liquid.geometry.dispose(); liquid.geometry = lathe(pr, 28); if (foam.visible) { const r = rAt(top) - .006; foam.geometry.dispose(); foam.geometry = lathe([[0, lt], [rAt(lt) - .007, lt], [rAt(lt) - .006, lt + .002], [r, top - .022], [r, top - .02], [r - .03, top + .02], [r * .6, top + .045], [0, top + .05]], 28); } };
  set(1);
  if (d.lab) { const l = mesh(gc("lab", () => new T.CylinderGeometry(.418, .39, .3, 48, 1, true)), gc("labm", () => std({ map: labelT(), transparent: true, roughness: .5, side: T.FrontSide, depthWrite: false })), { p: [0, .56, 0], r: [0, -Math.PI / 2, 0], cast: false, recv: false }); l.renderOrder = 4; shell.add(l); }
  if (d.handle) { const h = mesh(gc("hd", () => new T.TorusGeometry(.33, .062, 14, 32, Math.PI)), m, { p: [.48, .66, 0], r: [0, 0, -Math.PI / 2], recv: false }); h.renderOrder = 3; shell.add(h); }
  if (d.ice && liq !== "beer") for (let i = 0; i < 2; i++) { const c = mesh(gc("ice", () => new T.RoundedBoxGeometry(.3, .3, .3, 3, .05)), gc("icem", () => glassM("#eaf6ff", .42)), { p: [i ? .12 : -.13, .45 + i * .08, i ? .1 : -.08], r: [.4 + i, .5, .3], cast: false }); c.renderOrder = 2; shell.add(c); }
  if (d.pearls) { const im = new T.InstancedMesh(gc("prl", () => new T.SphereGeometry(.058, 10, 8)), gc("prlm", () => phy({ color: "#1c0d08", roughness: .2, clearcoat: 1 })), 26), r = seeded(5), M = new T.Matrix4(); for (let i = 0; i < 26; i++) { const a = r() * TAU, q = .3 * Math.sqrt(r()) + .02; M.setPosition(Math.cos(a) * q * 1.13, .12 + (i / 26) * .24, Math.sin(a) * q * 1.13); im.setMatrixAt(i, M); } im.renderOrder = 2; shell.add(im); shell.add(mesh(gc("dome", () => lathe([[.47, 0], [.475, .05], [.44, .09], [.1, .1], [.1, .08]], 40)), gc("domem", () => glassM("#fff", .3)), { p: [0, 1.15, 0], recv: false })); const s = mesh(gc("strw", () => new T.CylinderGeometry(.07, .07, 1.7, 14, 1, true)), gc("strwm", () => phy({ color: "#d5261c", roughness: .3, side: T.DoubleSide })), { p: [.08, .95, 0], r: [0, 0, -.09] }); shell.add(s); }
  if (d.straw) { const s = mesh(gc("ys", () => new T.CylinderGeometry(.025, .025, .8, 8)), std({ color: "#3aa0d8" }), { p: [.03, 1.05, 0], r: [0, 0, -.12] }); shell.add(s); shell.add(mesh(gc("yl", () => new T.CylinderGeometry(.303, .303, .2, 40, 1, true)), std({ color: "#d5261c", roughness: .4 }), { p: [0, .19, 0] })); }
  g.userData = { set, get level() { return level; }, shell, h: y1, dispose() { disposeProp(g); } }; return g;
}

// ── 綠酒瓶 ──
export function makeBottle(cap = true) {
  const g = new T.Group(), out = [[0, .02], [.3, 0], [.36, .04], [.37, .12], [.37, 1.38], [.33, 1.62], [.2, 1.92], [.15, 2.12], [.145, 2.56], [.17, 2.58], [.17, 2.66], [.145, 2.68], [.13, 2.76], [.1, 2.76]];
  const b = mesh(gc("bt1", () => lathe(out, 56)), gc("btm", () => phy({ color: "#0f6b3f", roughness: .07, transparent: true, opacity: .8, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.7, side: T.DoubleSide }))); b.renderOrder = 3; g.add(b);
  const inr = mesh(gc("bt2", () => lathe([[0, .08], [.31, .08], [.32, 1.36], [.28, 1.6], [.16, 1.88], [.11, 2.1], [.1, 2.3], [0, 2.3]], 32)), gc("btl", () => std({ color: "#3d3a08", emissive: "#5a4a08", emissiveIntensity: .35, roughness: .3 })), { cast: false }); inr.renderOrder = 1; g.add(inr);
  const lt = gc("blt", () => tex(1024, 512, (x, w, h) => { x.fillStyle = "#f7efda"; x.fillRect(0, 0, w, h); for (const o of [0, w / 2]) { x.save(); x.translate(o, 0); x.fillStyle = "#c4201a"; x.fillRect(0, 0, w / 2, 58); x.fillRect(0, h - 58, w / 2, 58); x.strokeStyle = "#c79a3a"; x.lineWidth = 7; x.beginPath(); x.moveTo(0, 74); x.lineTo(w / 2, 74); x.moveTo(0, h - 74); x.lineTo(w / 2, h - 74); x.stroke(); x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#c4201a"; x.font = '700 172px "WDXL Lubrifont TC","PingFang TC",sans-serif'; x.fillText("呼乾啦", w / 4, h * .47); x.fillStyle = "#1d4a32"; x.font = '900 40px "Chiron GoRound TC","PingFang TC",sans-serif'; x.fillText("乾了再說", w / 4, h * .73); x.fillStyle = "#f7efda"; x.font = '900 32px "Chiron GoRound TC",sans-serif'; x.fillText("HOTALA", w / 4, 31); x.restore(); } }));
  g.add(mesh(gc("bl1", () => new T.CylinderGeometry(.376, .376, .82, 56, 1, true)), gc("bl1m", () => std({ map: lt, roughness: .55 })), { p: [0, .78, 0], r: [0, -Math.PI / 2, 0] })); g.add(mesh(gc("bl2", () => new T.CylinderGeometry(.156, .185, .3, 40, 1, true)), gc("bl2m", () => std({ color: "#c79a3a", metalness: .7, roughness: .35 })), { p: [0, 2.1, 0] }));
  g.add(blob(.72));
  if (cap) { const c = makeCap(); c.position.y = 2.72; g.add(c); g.userData.cap = c; } return g;
}
export function makeCap(col = "#e0b03a") {
  const geo = gc("cap", () => { const s = new T.Shape(), n = 21; for (let i = 0; i <= n * 4; i++) { const a = i / (n * 4) * TAU, r = .2 + Math.cos(a * n) * .012; s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } const e = new T.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelSize: .022, bevelThickness: .03, bevelSegments: 3, curveSegments: 4 }); e.rotateX(-Math.PI / 2); return e; });
  const g = new T.Group(); g.add(mesh(geo, gc("capm" + col, () => std({ color: col, metalness: .75, roughness: .32 })))); const t = mesh(gc("capt", () => new T.CircleGeometry(.155, 32)), gc("captm", () => std({ map: tex(128, 128, (x, w) => { x.fillStyle = "#c4201a"; x.beginPath(); x.arc(64, 64, 64, 0, TAU); x.fill(); x.fillStyle = "#f7e2a6"; x.font = '700 78px "WDXL Lubrifont TC","PingFang TC",sans-serif'; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("乾", 64, 68); void w; }), metalness: .35, roughness: .4, transparent: true })), { p: [0, .102, 0], r: [-Math.PI / 2, 0, 0], cast: false }); g.add(t); return g;
}

// ── 骰子 ──  面向：+x 3、-x 4、+y 1、-y 6、+z 2、-z 5
const PIP = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const dieMats = () => gc("dm", () => [3, 4, 1, 6, 2, 5].map(f => { const spot = (x, w, hm) => PIP[f].forEach(i => { const X = w * (.25 + i % 3 * .25), Y = w * (.25 + (i / 3 | 0) * .25), r = w * (f === 1 ? .16 : .095); if (hm) { const q = x.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, "#000"); q.addColorStop(.75, "#333"); q.addColorStop(1, "#fff"); x.fillStyle = q; } else { const q = x.createRadialGradient(X, Y + r * .25, r * .1, X, Y, r); const R = f === 1 || f === 4; q.addColorStop(0, R ? "#f0392b" : "#2d2a2a"); q.addColorStop(1, R ? "#a5130f" : "#0c0a0a"); x.fillStyle = q; } x.beginPath(); x.arc(X, Y, r, 0, TAU); x.fill(); }); return phy({ map: tex(256, 256, (x, w) => { x.fillStyle = "#fbf4e6"; x.fillRect(0, 0, w, w); spot(x, w); }), normalMap: normalFrom(256, 256, (x, w) => { x.fillStyle = "#fff"; x.fillRect(0, 0, w, w); spot(x, w, 1); }, 3), roughness: .2, clearcoat: .8, clearcoatRoughness: .12, envMapIntensity: .8 }); }));
export const makeDie = (s = .62) => { const m = mesh(gc("dg" + s, () => new T.RoundedBoxGeometry(s, s, s, 5, s * .15)), dieMats()); m.userData.s = s; return m; };
const UP = { 1: [0, 0, 0], 6: [Math.PI, 0, 0], 2: [-Math.PI / 2, 0, 0], 5: [Math.PI / 2, 0, 0], 3: [0, 0, Math.PI / 2], 4: [0, 0, -Math.PI / 2] };
export const dieQuat = (f, yaw) => new T.Quaternion().setFromEuler(new T.Euler(0, yaw, 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(...UP[f])));

export function makeDiceCup() {
  const g = new T.Group(), leather = gc("lth", () => tex(512, 256, (x, w, h) => { x.fillStyle = "#4a1c12"; x.fillRect(0, 0, w, h); const r = seeded(9); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${r() < .5 ? "20,6,3" : "130,62,40"},${r() * .28})`; x.beginPath(); x.arc(r() * w, r() * h, .8 + r() * 2.4, 0, TAU); x.fill(); } x.strokeStyle = "#e6b75a"; x.setLineDash([11, 8]); x.lineWidth = 3; for (const y of [28, h - 28]) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); } x.setLineDash([]); x.fillStyle = "#e6b75a"; x.font = '700 104px "WDXL Lubrifont TC","PingFang TC",sans-serif'; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("吹", w * .25, h / 2 + 6); x.fillText("牛", w * .75, h / 2 + 6); }));
  g.add(mesh(gc("cp", () => lathe([[1.24, 0], [1.3, .02], [1.3, .1], [1.23, .13], [1.05, 1.78], [1.0, 1.88], [.92, 1.92], [0, 1.94]], 64)), gc("cpm", () => std({ map: leather, roughness: .55, side: T.DoubleSide })))); g.add(mesh(gc("cpr", () => new T.TorusGeometry(1.27, .055, 12, 64)), gc("cprm", () => std({ color: "#d6a546", metalness: .85, roughness: .28 })), { p: [0, .07, 0], r: [Math.PI / 2, 0, 0] })); return g;
}
export function makeBowl() {
  // 白瓷青花碗
  const t = gc("bwt", () => tex(1024, 256, (x, w, h) => { x.fillStyle = "#f6f7f3"; x.fillRect(0, 0, w, h); x.strokeStyle = "#2a5ba8"; x.fillStyle = "#2a5ba8"; x.lineWidth = 7; for (const y of [18, 40, 214]) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); } x.lineWidth = 5; for (let i = 0; i < 16; i++) { const X = i * 64 + 32; x.beginPath(); for (let a = 0; a < 15; a += .2) { const r = 2 + a * 1.75; x[a ? "lineTo" : "moveTo"](X + Math.cos(a) * r, 128 + Math.sin(a) * r); } x.stroke(); x.beginPath(); x.ellipse(X + 32, 176, 5, 15, .4, 0, TAU); x.fill(); x.beginPath(); x.ellipse(X + 32, 82, 5, 15, -.4, 0, TAU); x.fill(); } }));
  const g = new T.Group(), m = phy({ color: "#f6f7f3", roughness: .13, clearcoat: 1, clearcoatRoughness: .06, side: T.DoubleSide, envMapIntensity: .75 }); g.add(mesh(lathe([[0, .2], [.7, .22], [1.3, .42], [1.75, .85], [1.98, 1.36]], 72), m)); g.add(mesh(lathe([[.8, 0], [.86, .1], [1.4, .34], [1.84, .8], [2.04, 1.35], [2.03, 1.4], [1.98, 1.38]], 72), phy({ map: t, roughness: .15, clearcoat: 1, side: T.DoubleSide, envMapIntensity: .75 }))); g.add(mesh(new T.TorusGeometry(2.01, .035, 10, 72), std({ color: "#2a5ba8", roughness: .3 }), { p: [0, 1.38, 0], r: [Math.PI / 2, 0, 0] })); return g;
}

// ── 撲克牌 ──
export const cardFace = c => tex(512, 716, x => drawCardFace(x, c));
const cardBack = () => gc("cb", () => tex(512, 716, (x, w, h) => { x.fillStyle = "#fdf9ee"; x.fillRect(0, 0, w, h); x.fillStyle = "#b51a16"; x.fillRect(26, 26, w - 52, h - 52); x.strokeStyle = "#e9b548"; x.lineWidth = 4; x.strokeRect(44, 44, w - 88, h - 88); x.save(); x.beginPath(); x.rect(48, 48, w - 96, h - 96); x.clip(); x.lineWidth = 2.6; for (let j = 0; j < 19; j++) for (let i = 0; i < 9; i++) { const X = 56 + i * 56 + (j % 2) * 28, Y = 66 + j * 34; for (const r of [28, 19, 10]) { x.beginPath(); x.arc(X, Y + 14, r, Math.PI, 0); x.stroke(); } } x.restore(); x.fillStyle = "#b51a16"; x.beginPath(); x.arc(w / 2, h / 2, 108, 0, TAU); x.fill(); x.lineWidth = 6; x.stroke(); x.fillStyle = "#f3c65c"; x.font = '700 128px "WDXL Lubrifont TC","PingFang TC",sans-serif'; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("乾", w / 2, h / 2 + 8); }));
export function makeCard() {
  const w = 1.72, h = 2.4, r = .13, sh = gc("csh", () => { const s = new T.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; });
  const geo = gc("cg", () => { const e = new T.ExtrudeGeometry(sh, { depth: .018, bevelEnabled: false, curveSegments: 8 }); e.translate(0, 0, -.009); const p = e.attributes.position, u = e.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getZ(i) > 0 ? p.getX(i) / w + .5 : .5 - p.getX(i) / w, p.getY(i) / h + .5); const n = e.attributes.normal, idx = [[], [], []]; for (let i = 0; i < p.count; i += 3) { const z = n.getZ(i), k = z > .5 ? 0 : z < -.5 ? 1 : 2; idx[k].push(i, i + 1, i + 2); } e.setIndex([...idx[0], ...idx[1], ...idx[2]]); e.clearGroups(); let o = 0; idx.forEach((a, k) => { e.addGroup(o, a.length, k); o += a.length; }); return e; });
  const f = phy({ color: "#fff", roughness: .38, clearcoat: .35, clearcoatRoughness: .3, envMapIntensity: .5 }), m = mesh(geo, [f, gc("cbm", () => phy({ map: cardBack(), roughness: .38, clearcoat: .35, envMapIntensity: .5 })), gc("cem", () => std({ color: "#efe7d3" }))]); m.userData.face = c => { f.map?.dispose(); f.map = cardFace(c); f.needsUpdate = true; }; return m;
}

// ── 炸彈 ──
export function makeBomb() {
  const g = new T.Group(); g.add(mesh(new T.SphereGeometry(1.25, 64, 48), phy({ color: "#17191d", roughness: .24, metalness: .35, clearcoat: 1, clearcoatRoughness: .14, envMapIntensity: 1.1 }), { p: [0, 1.25, 0] }));
  const n = new T.Group(); n.position.set(.42, 2.4, 0); n.rotation.z = -.36; n.add(mesh(new T.CylinderGeometry(.36, .4, .42, 40), std({ color: "#5d6369", metalness: .9, roughness: .35 }))); n.add(mesh(new T.TorusGeometry(.36, .05, 10, 40), std({ color: "#a8aeb4", metalness: .95, roughness: .25 }), { p: [0, .2, 0], r: [Math.PI / 2, 0, 0] })); g.add(n);
  const pts = [[.5, 2.55, 0], [.68, 3.0, .08], [1.05, 3.25, .05], [1.42, 3.05, -.1], [1.75, 3.2, 0]].map(p => new T.Vector3(...p)), curve = new T.CatmullRomCurve3(pts), rope = tex(64, 64, (x, w) => { x.fillStyle = "#d9c08c"; x.fillRect(0, 0, w, w); x.strokeStyle = "#8d6f3c"; x.lineWidth = 9; for (let i = -64; i < 128; i += 22) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 40, 64); x.stroke(); } }); rope.wrapS = rope.wrapT = T.RepeatWrapping; rope.repeat.set(14, 1); const fuse = mesh(new T.TubeGeometry(curve, 60, .075, 10), std({ map: rope, roughness: .9 })); g.add(fuse);
  const dec = mesh(new T.CircleGeometry(.62, 48), std({ map: tex(256, 256, (x, w) => { x.fillStyle = "#f2b63c"; x.beginPath(); x.arc(128, 128, 126, 0, TAU); x.fill(); x.fillStyle = "#17191d"; x.beginPath(); x.arc(128, 128, 110, 0, TAU); x.fill(); x.fillStyle = "#f2b63c"; x.font = '700 150px "WDXL Lubrifont TC","PingFang TC",sans-serif'; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("爆", w / 2, w / 2 + 8); }), transparent: true, roughness: .4 }), { cast: false }); const q = new T.Vector3(0, .42, .92).normalize().multiplyScalar(1.262); dec.position.set(q.x, q.y + 1.25, q.z); dec.lookAt(q.x * 3, 1.25 + q.y * 3, q.z * 3); g.add(dec);
  g.add(blob(1.7, .75)); g.userData = { curve, fuse }; return g;
}
// ── 啤酒箱 ──  四排三列
export function makeCrate() {
  const g = new T.Group(), m = phy({ color: "#e2a51d", roughness: .42, clearcoat: .25 }), W = 3.72, D = 2.84, w = (a, b, c, x, y, z) => g.add(mesh(new T.RoundedBoxGeometry(a, b, c, 3, .05), m, { p: [x, y, z] })); w(W, .12, D, 0, .06, 0); for (const s of [-1, 1]) { w(W, .55, .13, 0, .42, s * (D / 2 - .06)); w(.13, .55, D, s * (W / 2 - .06), .42, 0); w(W, .24, .13, 0, 1.5, s * (D / 2 - .06)); w(.13, .24, D, s * (W / 2 - .06), 1.5, 0); for (const k of [-1, 1]) w(.2, 1.6, .2, k * (W / 2 - .09), .82, s * (D / 2 - .09)); w(.13, 1.1, .4, s * (W / 2 - .06), 1.0, 0); w(.5, 1.1, .13, 0, 1.0, s * (D / 2 - .06)); } for (let i = 1; i < 4; i++) w(.05, 1.1, D - .2, -W / 2 + i * W / 4, .66, 0); for (let i = 1; i < 3; i++) w(W - .2, 1.1, .05, 0, .66, -D / 2 + i * D / 3);
  const sign = mesh(new T.PlaneGeometry(1.7, .46), std({ map: tex(512, 140, (x, w, h) => { x.fillStyle = "#c4201a"; x.font = '700 124px "WDXL Lubrifont TC","PingFang TC",sans-serif'; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("呼乾啦", w / 2, h / 2 + 6); }), transparent: true, roughness: .5 }), { p: [0, .42, D / 2 + .008], cast: false }); g.add(sign);
  const bs = []; for (let i = 0; i < 12; i++) { const b = makeBottle(); b.scale.setScalar(.86); b.position.set(-W / 2 + W / 8 + i % 4 * W / 4, .1, -D / 2 + D / 6 + (i / 4 | 0) * D / 3); b.userData.i = i; g.add(b); bs.push(b); } g.userData.bottles = bs; return g;
}
// ── 泰國蝦 ──
export function makeShrimp(col) {
  const g = new T.Group(), b = new T.Group(); g.add(b); const m = phy({ color: col, roughness: .28, clearcoat: .9, clearcoatRoughness: .15 }), dk = phy({ color: new T.Color(col).multiplyScalar(.55), roughness: .35, clearcoat: .6 }), segs = [];
  const sg = gc("ssg", () => { const s = new T.SphereGeometry(.3, 24, 18); s.scale(.62, .82, .78); return s; }); for (let i = 0; i < 7; i++) { const s = mesh(sg, i % 2 ? dk : m), k = 1 - i * .085; s.scale.setScalar(k); segs.push(s); b.add(s); }
  const head = mesh(gc("shd", () => { const s = lathe([[0, -.42], [.27, -.3], [.31, -.05], [.25, .22], [.1, .5], [0, .66]], 24); s.rotateZ(-Math.PI / 2); s.scale(1, .92, .85); return s; }), m); b.add(head);
  for (const s of [-1, 1]) { b.add(mesh(gc("sst", () => new T.CylinderGeometry(.018, .024, .16, 8)), dk, { p: [.24, .28, s * .13], r: [s * .5, 0, 0] })); b.add(mesh(gc("sey", () => new T.SphereGeometry(.066, 16, 12)), gc("seym", () => phy({ color: "#120c0a", roughness: .05, clearcoat: 1 })), { p: [.24, .36, s * .17] })); const c = new T.CatmullRomCurve3([[.5, .05, s * .08], [.95, .42, s * .24], [.6, .75, s * .5], [-.4, .72, s * .72]].map(p => new T.Vector3(...p))); b.add(mesh(new T.TubeGeometry(c, 24, .013, 6), dk, { recv: false })); }
  const legs = []; for (let i = 0; i < 8; i++) { const l = mesh(gc("slg", () => { const c = new T.CylinderGeometry(.018, .01, .34, 6); c.translate(0, -.17, 0); return c; }), dk, { p: [.18 - (i >> 1) * .17, -.14, (i % 2 ? 1 : -1) * .13] }); l.rotation.x = (i % 2 ? -1 : 1) * .5; legs.push(l); b.add(l); }
  const tail = new T.Group(); for (const a of [-.6, -.2, .2, .6]) { const f = mesh(gc("stl", () => { const s = new T.SphereGeometry(.2, 14, 10); s.scale(1.1, .16, .5); s.translate(-.17, 0, 0); return s; }), m); f.rotation.y = a; tail.add(f); } b.add(tail);
  // 身體跟著波動，跑起來會一縮一縮
  const pose = (t, sp) => { let x = -.34, y = 0, a = 0; segs.forEach((s, i) => { const w = Math.sin(t * 13 - i * .7) * .13 * sp; a += .13 + w * .35; s.position.set(x, y, 0); s.rotation.z = a; x -= Math.cos(a) * .23; y -= Math.sin(a) * .23 - .02; }); tail.position.set(x, y, 0); tail.rotation.z = a; legs.forEach((l, i) => l.rotation.z = Math.sin(t * 22 + i * 1.7) * .7 * sp); b.position.y = .42 + Math.abs(Math.sin(t * 13)) * .1 * sp; b.rotation.z = Math.sin(t * 13) * .05 * sp; }; pose(0, 0); g.userData = { pose }; return g;
}
export function makePeanuts() { const g = new T.Group(); g.add(blob(1.02)); g.add(mesh(lathe([[0, .05], [.5, .05], [.66, .16], [.76, .2], [.77, .22], [.66, .2], [.5, .1], [0, .1]], 48), phy({ color: "#f4f1e8", roughness: .15, clearcoat: 1, envMapIntensity: .6 }))); const im = new T.InstancedMesh(new T.CapsuleGeometry(.062, .075, 6, 10), std({ color: "#b5713a", roughness: .6 }), 46), r = seeded(4), o = new T.Object3D(); im.castShadow = true; for (let i = 0; i < 46; i++) { const a = r() * TAU, q = .52 * Math.sqrt(r()), c = new T.Color("#b5713a").offsetHSL(0, 0, (r() - .5) * .12); o.position.set(Math.cos(a) * q, .13 + (1 - q / .52) * .16 * r(), Math.sin(a) * q); o.rotation.set(r() * 6, r() * 6, r() * 6); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c); } g.add(im); return g; }
export function makeSticks() { const g = new T.Group(), m = std({ color: "#c98f4e", roughness: .6 }), red = std({ color: "#b51a16", roughness: .4 }); for (const s of [-1, 1]) { const c = new T.Group(); c.add(mesh(gc("st1", () => new T.CylinderGeometry(.045, .03, 2.3, 10)), m)); c.add(mesh(gc("st2", () => new T.CylinderGeometry(.047, .045, .5, 10)), red, { p: [0, .92, 0] })); c.rotation.set(Math.PI / 2, 0, s * .025); c.position.set(s * .08, .05, 0); g.add(c); } return g; }

// ── 掛羊頭：盤子、鋼蓋、四種菜、茶杯 ──
const crust = (k, a, b, dots, n = 900) => gc("sheep:cr" + k, () => tex(256, 256, (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); const r = seeded(n); for (let i = 0; i < n; i++) { x.fillStyle = dots[i % dots.length]; x.globalAlpha = .12 + r() * .4; x.beginPath(); x.ellipse(r() * w, r() * h, 1 + r() * 6, 1 + r() * 3, r() * 3, 0, TAU); x.fill(); } x.globalAlpha = 1; x.strokeStyle = b; x.lineWidth = 7; if (k === "beef") for (let i = -4; i < 9; i++) { x.beginPath(); x.moveTo(i * 44, 0); x.lineTo(i * 44 + 120, h); x.stroke(); } }));
const leaf = (g, n, R, s = 3) => { const r = seeded(s), m = gc("sheep:lfm", () => std({ color: "#5fa03c", roughness: .55, side: T.DoubleSide })), q = gc("sheep:lf", () => { const p = new T.SphereGeometry(.13, 10, 6); p.scale(1.5, .16, .8); return p; }); for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * .5, l = mesh(q, m); l.position.set(Math.cos(a) * R, .15 + r() * .04, Math.sin(a) * R * .9); l.rotation.set((r() - .5) * .7, -a + r(), (r() - .5) * .6); g.add(l); } };
const MEATS = [
  g => { // 羊小排：三支，骨頭翹起來
    const m = gc("sheep:lmb", () => phy({ map: crust("lamb", "#8a4526", "rgba(0,0,0,0)", ["#3d1a0c", "#c98146", "#5d2a14"]), roughness: .5, clearcoat: .45, clearcoatRoughness: .4 })), fat = gc("sheep:lmf", () => phy({ color: "#e9c38f", roughness: .45, clearcoat: .4 })), bone = gc("sheep:lbn", () => std({ color: "#f4e7cc", roughness: .5 }));
    leaf(g, 6, .5); for (let i = 0; i < 3; i++) { const c = new T.Group(); c.add(mesh(gc("sheep:lmg", () => { const s = new T.SphereGeometry(.27, 28, 18); s.scale(1.12, .56, .92); return s; }), m)); c.add(mesh(gc("sheep:lmr", () => { const s = new T.TorusGeometry(.245, .05, 10, 30, 3.5); s.rotateX(Math.PI / 2); s.scale(1.12, .9, .92); return s; }), fat, { r: [0, .5, 0] })); c.add(mesh(gc("sheep:lbg", () => { const s = new T.TubeGeometry(new T.CatmullRomCurve3([[.18, .02, 0], [.42, .12, 0], [.62, .3, .01], [.74, .52, .01]].map(p => new T.Vector3(...p))), 18, .042, 10); return s; }), bone)); c.add(mesh(gc("sheep:lbk", () => new T.SphereGeometry(.062, 12, 10)), bone, { p: [.745, .53, .01] })); c.position.set(-.16, .27 + i * .035, -.3 + i * .29); c.rotation.set(-.12, -.25 + i * .2, .05); g.add(c); }
  },
  g => { // 牛排：厚切、烤痕、一塊奶油
    const s = new T.Shape(); s.moveTo(-.5, -.1); s.bezierCurveTo(-.55, .3, -.2, .42, .12, .38); s.bezierCurveTo(.5, .36, .62, .1, .5, -.14); s.bezierCurveTo(.36, -.4, .08, -.24, -.1, -.34); s.bezierCurveTo(-.32, -.42, -.48, -.32, -.5, -.1);
    const geo = gc("sheep:bfg", () => { const q = new T.ExtrudeGeometry(s, { depth: .17, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 4, curveSegments: 24 }); q.rotateX(-Math.PI / 2); const p = q.attributes.position, u = q.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * .8 + .5, p.getZ(i) * .8 + .5); return q; });
    leaf(g, 4, .62, 8); const m = gc("sheep:bfm", () => phy({ map: crust("beef", "#6b2f1b", "#241008", ["#2a1008", "#a35a34", "#7e3b22"]), roughness: .42, clearcoat: .55, clearcoatRoughness: .35 })); g.add(mesh(geo, m, { p: [0, .16, 0], r: [0, .25, 0] })); g.add(mesh(gc("sheep:btg", () => new T.RoundedBoxGeometry(.2, .1, .17, 3, .03)), gc("sheep:btm", () => phy({ color: "#ffdf73", roughness: .25, clearcoat: .8 })), { p: [.06, .44, -.02], r: [0, .6, .06] }));
  },
  g => { // 東坡肉：皮、肥、瘦一層一層，綁草繩
    const L = [["#8f3a1c", .13, 0], ["#f0cfa4", .1, .115], ["#a54f2c", .1, .215], ["#efc89a", .09, .31], ["#6e2411", .09, .4]]; leaf(g, 6, .54, 5); const b = new T.Group(); for (const [c, h, y] of L) b.add(mesh(new T.RoundedBoxGeometry(.72 - y * .06, h + .025, .66 - y * .06, 3, .035), gc("sheep:pk" + c, () => phy({ color: c, roughness: .28, clearcoat: .9, clearcoatRoughness: .2 })), { p: [0, y, 0] })); const rope = gc("sheep:rpm", () => std({ color: "#c7a65c", roughness: .8 })); b.add(mesh(gc("sheep:rp1", () => new T.BoxGeometry(.05, .57, .7)), rope, { p: [0, .2, 0] })); b.add(mesh(gc("sheep:rp2", () => new T.BoxGeometry(.75, .57, .05)), rope, { p: [0, .2, 0] })); b.position.y = .17; b.rotation.y = .55; g.add(b);
  },
  g => { // 老闆招待：一個金元寶形的炸物，插一支小旗
    const m = gc("sheep:gdm", () => phy({ color: "#f0b429", metalness: .35, roughness: .28, clearcoat: .8 })); leaf(g, 7, .52, 6); for (const [x, z, s] of [[-.22, .1, 1], [.22, .12, .95], [0, -.2, 1.05]]) { const d = new T.Group(); d.add(mesh(gc("sheep:gdg", () => { const q = new T.SphereGeometry(.22, 24, 14); q.scale(1.25, .72, .85); return q; }), m)); for (const k of [-1, 1]) d.add(mesh(gc("sheep:gdh", () => { const q = new T.SphereGeometry(.09, 14, 10); q.scale(1, 1.3, .9); return q; }), m, { p: [k * .23, .1, 0], r: [0, 0, -k * .5] })); d.position.set(x, .28, z); d.scale.setScalar(s); d.rotation.y = x * 1.6; g.add(d); }
    g.add(mesh(gc("sheep:fps", () => new T.CylinderGeometry(.016, .016, .95, 8)), gc("sheep:fpm", () => std({ color: "#c98f4e", roughness: .6 })), { p: [0, .75, -.05] })); const f = mesh(gc("sheep:ffg", () => new T.PlaneGeometry(.62, .34)), gc("sheep:ffm", () => std({ map: tex(256, 140, (x, w, h) => { x.fillStyle = "#c4201a"; x.fillRect(0, 0, w, h); x.fillStyle = "#ffe9b0"; x.font = '700 104px "WDXL Lubrifont TC","PingFang TC",sans-serif'; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("招待", w / 2, h / 2 + 6); }), roughness: .6, side: T.DoubleSide })), { p: [.32, 1.04, -.05] }); g.add(f);
  },
];
export function makeDish(kind = -1, lid = true) {
  const g = new T.Group(); g.add(blob(1.05)); g.add(mesh(gc("sheep:dpg", () => lathe([[0, .05], [.55, .05], [.7, .09], [.9, .15], [.93, .17], [.92, .19], [.88, .185], [.68, .125], [.54, .09], [0, .09]], 56)), gc("sheep:dpm", () => phy({ color: "#f6f4ec", roughness: .14, clearcoat: 1, envMapIntensity: .7 })))); g.add(mesh(gc("sheep:dpr", () => new T.TorusGeometry(.905, .016, 8, 64)), gc("sheep:dpb", () => std({ color: "#2a5ba8", roughness: .3 })), { p: [0, .186, 0], r: [Math.PI / 2, 0, 0], cast: false }));
  const food = new T.Group(), top = new T.Group(); g.add(food, top); const fill = k => { food.clear(); MEATS[k]?.(food); }; fill(kind);
  if (lid) { const s = gc("sheep:clm", () => phy({ color: "#dfe3e6", metalness: 1, roughness: .16, clearcoat: .6, envMapIntensity: 1.5, side: T.DoubleSide })), au = gc("sheep:clg", () => std({ color: "#d9a03a", metalness: .9, roughness: .25 })); top.add(mesh(gc("sheep:cld", () => lathe([[.82, 0], [.84, .02], [.83, .07], [.8, .28], [.7, .52], [.52, .72], [.28, .83], [.08, .865], [0, .87]], 64)), s)); top.add(mesh(gc("sheep:clr", () => new T.TorusGeometry(.83, .026, 10, 64)), au, { p: [0, .03, 0], r: [Math.PI / 2, 0, 0] })); top.add(mesh(gc("sheep:clk", () => lathe([[.05, 0], [.045, .07], [.1, .12], [.115, .18], [.08, .24], [0, .26]], 24)), au, { p: [0, .855, 0] })); top.position.y = .16; }
  g.userData = { top, fill }; return g;
}
// 招牌立在盤子後面，換菜名就重畫
export function makeShop(name) {
  const g = new T.Group(), wood = gc("sheep:spw", () => std({ color: "#5a2a15", roughness: .6 })), t = tex(640, 288, (x, w, h) => { const q = x.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "#cf2a1f"); q.addColorStop(1, "#a51a12"); x.fillStyle = q; x.fillRect(0, 0, w, h); x.strokeStyle = "#f0bf55"; x.lineWidth = 9; x.strokeRect(17, 17, w - 34, h - 34); x.fillStyle = "#ffe7ab"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = '700 210px "WDXL Lubrifont TC","PingFang TC",sans-serif'; x.fillText(name, w / 2, h / 2 + 12); });
  const b = new T.Group(); b.add(mesh(new T.RoundedBoxGeometry(2.5, 1.18, .14, 3, .05), wood)); b.add(mesh(new T.PlaneGeometry(2.34, 1.04), std({ map: t, roughness: .45 }), { p: [0, 0, .076], cast: false })); b.position.y = 1.02; g.add(b); for (const s of [-1, 1]) { g.add(mesh(new T.BoxGeometry(.13, 1.75, .13), wood, { p: [s * 1.36, .87, 0] })); g.add(mesh(new T.BoxGeometry(.16, .1, .7), wood, { p: [s * 1.36, .05, 0] })); } g.add(mesh(new T.BoxGeometry(3.1, .14, .16), wood, { p: [0, 1.76, 0] })); g.userData = { b }; return g;
}
export function makeTeacup() {
  const g = new T.Group(); g.add(blob(.42)); g.add(mesh(gc("sheep:tcg", () => lathe([[0, .03], [.2, .03], [.22, 0], [.24, .02], [.29, .2], [.33, .5], [.345, .56], [.33, .565], [.3, .5], [.26, .2], [.2, .08], [0, .07]], 40)), gc("sheep:tcm", () => phy({ color: "#f5f2e8", roughness: .16, clearcoat: 1, side: T.DoubleSide, envMapIntensity: .7 })))); g.add(mesh(gc("sheep:tcr", () => new T.TorusGeometry(.312, .02, 8, 44)), gc("sheep:tcb", () => std({ color: "#b3231a", roughness: .35 })), { p: [0, .38, 0], r: [Math.PI / 2, 0, 0], cast: false }));
  const liq = mesh(gc("sheep:tcl", () => new T.CircleGeometry(.3, 36)), phy({ color: "#8d4a16", roughness: .08, clearcoat: 1 }), { p: [0, .46, 0], r: [-Math.PI / 2, 0, 0], cast: false }); g.add(liq); const lid = new T.Group(); lid.add(mesh(gc("sheep:tcd", () => lathe([[.35, 0], [.355, .03], [.26, .1], [.09, .13], [.06, .16], [.09, .2], [.06, .24], [0, .25]], 40)), gc("sheep:tcm2", () => phy({ color: "#f5f2e8", roughness: .16, clearcoat: 1, envMapIntensity: .7 })))); lid.position.y = .55; g.add(lid); g.userData = { liq, lid }; return g;
}
