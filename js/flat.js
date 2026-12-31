import { PARTS, lookOf } from "../shared/look.js";

// 舞台還沒就緒時，照常顯示頭像和手牌。
const noop = () => {};
export function flatStage(cv, lb) {
  return {
    cv, lb, ok: false, seat: new Map(), calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
    setFrame: noop, clearSeats: noop, say: noop, clink: noop, cheer: noop, result: noop, cancelDrink: noop, drink: noop
  };
}

export function flatPortraits() {
  return Object.assign(av => flat(av), {
    body: flat, pose: (av, k) => flat(av, k === "act"), tub: flat, dish: flatDish, cup: () => "", group: () => "",
    ready: () => false, actor: () => null, clearActors: noop, show: noop
  });
}

// 不能跑 3D 的瀏覽器用的平面頭像
export const flat = (av, raised = false) => {
  const [, , h, hc, sk, w, face, gear] = lookOf(av), key = [h,hc,sk,w,face,gear,raised].join();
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
    ${raised ? path("M30 83Q5 83 5 43H16Q16 70 35 72Z",W) + path("M5 46Q0 41 1 32L3 21Q6 18 7 22V28L10 16Q14 14 14 19L13 30Q18 25 20 30L16 45Z",S) : ""}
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
export function flatDish(k) {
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

export const SHRIMP = [["#e8472b", "阿紅"], ["#2f7fd0", "小藍"], ["#f0a81f", "金寶"], ["#3f9b52", "青仔"], ["#a04fc0", "紫姐"]];

const TAU = Math.PI * 2;
const RK = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"], suit = (x, s, X, Y, r, flip) => { x.save(); x.translate(X, Y); if (flip) x.rotate(Math.PI); x.scale(r, r); x.beginPath(); if (s === 1) { x.moveTo(0, .95); x.bezierCurveTo(-1.5, -.1, -.85, -1.05, 0, -.4); x.bezierCurveTo(.85, -1.05, 1.5, -.1, 0, .95); } else if (s === 2) { x.moveTo(0, -1); x.quadraticCurveTo(.3, -.4, .75, 0); x.quadraticCurveTo(.3, .4, 0, 1); x.quadraticCurveTo(-.3, .4, -.75, 0); x.quadraticCurveTo(-.3, -.4, 0, -1); } else if (s === 0) { x.moveTo(0, -1); x.bezierCurveTo(1.5, .1, .8, .95, .12, .38); x.quadraticCurveTo(.14, .8, .4, 1); x.lineTo(-.4, 1); x.quadraticCurveTo(-.14, .8, -.12, .38); x.bezierCurveTo(-.8, .95, -1.5, .1, 0, -1); } else { x.arc(0, -.5, .43, 0, TAU); x.moveTo(-.02, .2); x.arc(-.45, .2, .43, 0, TAU); x.moveTo(.88, .2); x.arc(.45, .2, .43, 0, TAU); x.moveTo(.1, .1); x.quadraticCurveTo(.12, .8, .36, 1); x.lineTo(-.36, 1); x.quadraticCurveTo(-.12, .8, -.1, .1); } x.fill(); x.restore(); };
const PL = { 2: [[0, -1], [0, 1]], 3: [[0, -1], [0, 0], [0, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]], 7: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, -.5]], 8: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, -.5], [0, .5]], 9: [[-1, -1], [1, -1], [-1, -.33], [1, -.33], [-1, .33], [1, .33], [-1, 1], [1, 1], [0, 0]], 10: [[-1, -1], [1, -1], [-1, -.33], [1, -.33], [-1, .33], [1, .33], [-1, 1], [1, 1], [0, -.66], [0, .66]] };
export function drawCardFace(x, c) {
  const w = 512, h = 716;
  const r = c % 13, s = c / 13 | 0, red = s === 1 || s === 2, col = red ? "#c4201a" : "#1b1512"; x.fillStyle = "#fdf9ee"; x.fillRect(0, 0, w, h); x.fillStyle = col; x.textAlign = "center"; x.textBaseline = "middle"; x.font = '900 86px "Chiron GoRound TC",sans-serif';
  for (const f of [0, 1]) { x.save(); if (f) { x.translate(w, h); x.rotate(Math.PI); } x.fillText(RK[r], 58, 72); suit(x, s, 58, 152, 28); x.restore(); }
  if (r === 0) suit(x, s, w / 2, h / 2, 128); else if (r < 10) PL[r + 1].forEach(([a, b]) => suit(x, s, w / 2 + a * 98, h / 2 + b * 212, 44, b > .01));
  else { // 人頭牌：壓一個酒桌人物紋章
    x.strokeStyle = "#c79a3a"; x.lineWidth = 6; x.strokeRect(108, 104, w - 216, h - 208); x.fillStyle = red ? "#f7d9cf" : "#dfe3d6"; x.fillRect(111, 107, w - 222, h - 214); for (const f of [0, 1]) { x.save(); x.beginPath(); x.rect(111, f ? h / 2 : 107, w - 222, h / 2 - 107); x.clip(); if (f) { x.translate(w, h); x.rotate(Math.PI); } const cx = w / 2; x.fillStyle = col; x.beginPath(); x.moveTo(cx - 146, h / 2); x.quadraticCurveTo(cx - 118, 286, cx, 276); x.quadraticCurveTo(cx + 118, 286, cx + 146, h / 2); x.fill(); x.fillStyle = "#e8b23c"; x.beginPath(); x.moveTo(cx - 32, h / 2); x.lineTo(cx, 290); x.lineTo(cx + 32, h / 2); x.fill(); x.fillStyle = "#f3cda5"; x.beginPath(); x.ellipse(cx, 232, 52, 60, 0, 0, TAU); x.fill(); x.fillStyle = "#1b1512"; if (r === 11) { x.beginPath(); x.ellipse(cx, 206, 66, 58, 0, Math.PI, 0); x.lineTo(cx + 66, 290); x.lineTo(cx + 46, 290); x.quadraticCurveTo(cx + 54, 214, cx, 206); x.quadraticCurveTo(cx - 54, 214, cx - 46, 290); x.lineTo(cx - 66, 290); x.fill(); } else { x.beginPath(); x.ellipse(cx, 204, 56, 42, 0, Math.PI, 0); x.fill(); } if (r === 12) { x.beginPath(); x.ellipse(cx, 276, 42, 30, 0, 0, Math.PI); x.fill(); } x.beginPath(); x.arc(cx - 19, 232, 5, 0, TAU); x.arc(cx + 19, 232, 5, 0, TAU); x.fill(); x.strokeStyle = "#a5402a"; x.lineWidth = 4; x.beginPath(); x.arc(cx, 246, 14, .3, 2.84); x.stroke(); x.fillStyle = "#e8b23c"; x.strokeStyle = "#a87820"; x.lineWidth = 3; x.beginPath(); if (r === 10) { x.ellipse(cx, 176, 70, 20, 0, 0, TAU); } else { x.moveTo(cx - 60, 186); x.lineTo(cx - 70, 126); x.lineTo(cx - 32, 158); x.lineTo(cx, 116); x.lineTo(cx + 32, 158); x.lineTo(cx + 70, 126); x.lineTo(cx + 60, 186); x.closePath(); } x.fill(); x.stroke(); x.restore(); } x.fillStyle = col; suit(x, s, 146, 146, 24); suit(x, s, w - 146, h - 146, 24, 1); }
}

// 轉播沒有立體人物時，沿用玩家的平面頭像。
export function flatActor(av, ratio = .6) {
  const face = new Image();
  face.src = flat(av);
  return { warm: noop, draw(x, X, Y, h) {
    if (!face.naturalWidth) return;
    const size = h * ratio;
    x.drawImage(face, X - size / 2, Y - size, size, size);
  } };
}
