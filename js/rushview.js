// 手忙腳亂的畫面。每關一個場景，規則在 shared/rush.js
import { TAU, clamp, rng, sprite, put, rr, ell, lg, rg, txt, label, BODY } from "./fx.js";
import { sfx, buzz } from "./audio.js";
import { over } from "./arcade.js";
import { teamName } from "../shared/engine.js";
import { inBand, rushFrame, newRush, replayRush, tick, moveRush, cur, flyAt, needle, cupAt, cell, tagAt, N } from "../shared/rush.js";

const INK = "#2a1610", GOLD = "#ffcf33", CREAM = "#fff3dc";
const out = (x, w = 3, c = INK) => { x.strokeStyle = c; x.lineWidth = w; x.lineJoin = x.lineCap = "round"; x.stroke(); };
const fil = (x, c) => { x.fillStyle = c; x.fill(); };
const path = (x, ...p) => { x.beginPath(); p.forEach((q, i) => q.length === 2 ? x[i ? "lineTo" : "moveTo"](...q) : q.length === 4 ? x.quadraticCurveTo(...q) : x.bezierCurveTo(...q)); };
// 底色、口令、小字說明
const LOOK = {
  open: ["#1f8a5b", "#26a06b"], pour: ["#d98a12", "#eda023"], fly: ["#a42017", "#c73420"], price: ["#c23a22", "#d94a2c"], fan: ["#8d1f16", "#a92a1c"],
  swipe: ["#0f8f8c", "#17a6a1"], catch: ["#c9591c", "#e06c28"], count: ["#2f7a3a", "#3b9147"], wipe: ["#9a5a2c", "#b06b36"], odd: ["#c2447a", "#d6568c"], stop: ["#b8860e", "#d19c1c"],
};
const WAY = ["往上", "往右", "往下", "往左"];
const say = q => ({ open: ["開瓶！", "從瓶身往上撥"], pour: inBand(q)?["放手！","酒量剛好"]:["倒酒！", "按住，酒面進綠帶就放"], fly: ["打蚊子！", "點牠"], price: q.low ? ["點最便宜！", "看價錢"] : ["點最貴！", "看價錢"], fan: ["搧火！", "連點烤熟肉串"], swipe: [`${WAY[q.dir]}滑！`, "把酒推過去"], catch: ["接住！", "左右滑到杯下，等它落下"], count: ["照順序點！", `從 1 點到 ${q.c}`], wipe: ["擦桌子！", q.vertical?"上下擦過兩端":"左右擦過兩端"], odd: ["找不一樣！", "點不一樣的那顆"], stop: ["停在綠色！", "指針到綠色就點"] })[q.k];
function result(q) {
  if(q.ok) return ({open:"開了",pour:"剛剛好",fly:"拍扁了",price:"選對了",fan:"烤熟了",swipe:"推對了",catch:"接穩了",count:"順序對了",wipe:"擦乾淨了",odd:"找到了",stop:"火候剛好"})[q.k]+" +1";
  if(q.k==="pour") return inBand(q)?"沒放手":q.p>q.hi?"倒太滿":"酒還不夠";
  if(q.k==="stop" && q.pick!==undefined) return q.early?"太早點":"太晚點";
  if(q.k==="price") return (q.low?"最便宜 ":"最貴 ")+q.n[q.want]+" 元";
  return ({open:"沒滑到底",swipe:q.pick===undefined?"滑太短":"方向錯了",
    catch:q.hx<q.x1?"托盤太左":"托盤太右",count:"該點 "+(q.p+1),fan:"還差 "+(q.need-q.p)+" 下",
    fly:"沒打中",wipe:"沒擦乾淨",odd:"綠圈這顆",stop:"時間到"})[q.k];
}

// ── 道具 ──
const beer = lite => sprite("rbeer" + lite, 150, 380, x => { // 大酒瓶，瓶口在 0,-150
  ell(x, 0, 172, 62, 12); fil(x, "rgba(20,5,0,.32)");
  const body = () => path(x, [-17, -146], [17, -146], [18, -92], [20, -60, 48, -44, 52, -8], [54, 150], [54, 170, 36, 170], [-36, 170], [-54, 170, -54, 150], [-52, -8], [-48, -44, -20, -60, -18, -92]);
  body(); x.closePath(); fil(x, lg(x, -54, 0, 54, 0, "#0d4a2b", "#2f9e5b", "#1c7a48", "#0a3b22")); x.save(); x.clip();
  x.fillStyle = "rgba(255,255,255,.2)"; x.beginPath(); x.moveTo(-40, 160); x.lineTo(-40, 0); x.quadraticCurveTo(-36, -34, -11, -54); x.lineTo(-11, -140); x.lineTo(-5, -140); x.lineTo(-5, -50); x.quadraticCurveTo(-28, -30, -29, 4); x.lineTo(-29, 160); x.fill();
  x.fillStyle = "rgba(0,0,0,.2)"; x.fillRect(30, -20, 30, 200);
  rr(x, -60, 8, 120, 108, 0); fil(x, "#fff3dc"); x.fillStyle = "#d5261c"; x.fillRect(-60, 8, 120, 14); x.fillRect(-60, 102, 120, 14); x.fillStyle = "#e9b93a"; x.fillRect(-60, 25, 120, 3); x.fillRect(-60, 96, 120, 3); x.restore();
  ell(x, 0, 62, 32, 32); fil(x, "#d5261c"); out(x, 3, "#8d120c"); txt(x, "乾", 0, 64, 42, "#fff3dc"); rr(x, -20, -112, 40, 13, 3); fil(x, "#d5261c"); body(); x.closePath(); out(x, 5);
  rr(x, -20, -150, 40, 12, 5); fil(x, "#1c7a48"); out(x, 4);
}, 2);
const bigCap = () => sprite("rcap", 60, 36, x => { x.beginPath(); x.moveTo(-24, 12); for (let i = 0; i <= 8; i++) x.lineTo(-24 + i * 6, i % 2 ? 15 : 9); x.lineTo(21, -8); x.quadraticCurveTo(18, -14, 0, -14); x.quadraticCurveTo(-18, -14, -21, -8); x.closePath(); fil(x, lg(x, -24, 0, 24, 0, "#a81710", "#f0584a", "#d5261c", "#8d120c")); out(x, 4); });
const opener = () => sprite("ropen", 190, 70, x => { rr(x, -20, -11, 108, 22, 11); fil(x, lg(x, 0, -11, 0, 11, "#d08a44", "#8a4a1c")); out(x, 4); ell(x, 74, 0, 5, 5); fil(x, INK); x.beginPath(); x.ellipse(-46, 0, 36, 26, 0, 0, TAU); x.ellipse(-50, 0, 20, 13, 0, 0, TAU, true); fil(x, lg(x, 0, -26, 0, 26, "#ffffff", "#c2cbd6", "#8b97a6")); out(x, 4); }, 2);
const mug = full => sprite("rmug" + full, 170, 170, x => { x.beginPath(); x.arc(56, 6, 28, -1.35, 1.4); out(x, 19); x.beginPath(); x.arc(56, 6, 28, -1.35, 1.4); out(x, 11, "#dcebf2"); rr(x, -58, -56, 112, 124, 14); fil(x, full ? lg(x, 0, -50, 0, 66, "#ffd860", "#f2a81c", "#d98306") : "rgba(225,240,248,.5)"); x.save(); x.clip(); for (let i = -1; i < 2; i++) { rr(x, i * 34 - 11, -34, 22, 92, 10); fil(x, "rgba(255,255,255,.22)"); } x.restore(); rr(x, -58, -56, 112, 124, 14); out(x, 5); if (full) { x.beginPath(); for (const [a, b, r] of [[-42, -58, 20], [-14, -66, 24], [18, -64, 23], [42, -56, 18]]) { x.moveTo(a + r, b); x.arc(a, b, r, 0, TAU); } out(x, 9); fil(x, "#fffdf4"); } });
const fly = f => sprite("rfly" + f, 130, 110, x => { for (const s of [-1, 1]) { x.save(); x.scale(s, 1); x.rotate(f ? -.5 : .15); ell(x, 34, -18, 32, 13, -.35); fil(x, "rgba(225,240,255,.8)"); out(x, 2.5, "#4a5568"); x.restore(); } for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(s * 8, 4 + i * 7); x.quadraticCurveTo(s * (30 + i * 3), -4 + i * 10, s * (32 + i * 6), 26 + i * 7); out(x, 3); } ell(x, 0, 16, 12, 25); fil(x, "#4a4152"); x.save(); x.clip(); x.fillStyle = "#cfc6dc"; for (let i = 0; i < 4; i++) x.fillRect(-14, 4 + i * 10, 28, 4); x.restore(); ell(x, 0, 16, 12, 25); out(x, 3.5); ell(x, 0, -16, 16, 14); fil(x, "#5b5066"); out(x, 3.5); for (const s of [-1, 1]) { ell(x, s * 7, -19, 6.5, 7.5); fil(x, "#fff"); out(x, 2); ell(x, s * 6, -18, 2.6, 3.4); fil(x, "#111"); } x.beginPath(); x.moveTo(0, -8); x.lineTo(0, 12); out(x, 3); });
const DISH = [ // 菜單上的五道菜
  x => { ell(x, 0, 12, 40, 13); fil(x, "#fff"); out(x, 3); for (let i = 0; i < 6; i++) { x.save(); x.translate(-22 + i * 9, 4 - (i % 2) * 8); x.rotate(i - 2); ell(x, 0, 0, 13, 6); fil(x, i % 2 ? "#7cc04a" : "#5fa836"); out(x, 2, "#28540f"); x.restore(); } },
  x => { ell(x, 0, 12, 40, 13); fil(x, "#fff"); out(x, 3); for (const s of [-1, 1]) { x.save(); x.translate(s * 13, 0); x.scale(s, 1); x.beginPath(); x.moveTo(13, 1); x.lineTo(24, 10); x.lineTo(20, -4); x.closePath(); fil(x, "#e8472b"); out(x, 2); x.beginPath(); x.arc(0, 0, 15, 2.6, 6.2); out(x, 15); x.beginPath(); x.arc(0, 0, 15, 2.6, 6.2); out(x, 11, "#ff8a4a"); for (let i = 0; i < 4; i++) { const a = 3.3 + i * .72; x.beginPath(); x.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); x.lineTo(Math.cos(a) * 20, Math.sin(a) * 20); out(x, 1.6, "#c4501c"); } ell(x, -14, 5, 2, 2); fil(x, INK); x.restore(); } },
  x => { path(x, [-38, -4], [-30, 26], [30, 26], [38, -4]); x.closePath(); fil(x, "#d5261c"); out(x, 3.5); ell(x, 0, -4, 38, 12); fil(x, "#ffcf6a"); out(x, 3); for (let i = 0; i < 4; i++) { ell(x, -20 + i * 13, -6 + (i % 2) * 4, 7, 4); fil(x, i % 2 ? "#c94a2c" : "#5fa836"); } },
  x => { for (let i = -1; i < 2; i++) { x.save(); x.translate(i * 21, 0); x.beginPath(); x.moveTo(0, -30); x.lineTo(0, 32); out(x, 4, "#b98a4a"); for (let k = 0; k < 3; k++) { rr(x, -9, -24 + k * 15, 18, 12, 5); fil(x, k % 2 ? "#8a3a1a" : "#a84a20"); out(x, 2.5); } x.restore(); } },
  x => { ell(x, 0, 14, 40, 12); fil(x, "#fff"); out(x, 3); path(x, [-34, 6], [-20, -20, 8, -12], [22, -10, 26, 0], [40, -14], [38, 14], [26, 6], [4, 20, -34, 6]); x.closePath(); fil(x, "#7fb7d6"); out(x, 3); ell(x, -20, 0, 2.5, 2.5); fil(x, INK); },
];
const board = i => sprite("rtag" + i, 170, 170, x => { for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 40, -84); x.lineTo(s * 40, -60); out(x, 4, "#e0c090"); } rr(x, -74, -64, 148, 136, 12); fil(x, "rgba(20,5,0,.3)"); rr(x, -76, -70, 152, 136, 12); fil(x, lg(x, 0, -70, 0, 66, "#fff6e2", "#f3dcb0")); out(x, 5); rr(x, -69, -63, 138, 122, 8); out(x, 2, "#d5261c"); x.save(); x.translate(0, -22); x.scale(1.05, 1.05); DISH[i](x); x.restore(); });
const bun = (t, odd) => sprite("rbun" + t + odd, 100, 92, x => { ell(x, 0, 33, 36, 8); fil(x, "rgba(40,5,10,.3)"); path(x, [-38, 22], [-42, -8, -14, -24], [-4, -34, 0, -34], [4, -34, 14, -24], [42, -8, 38, 22], [22, 36, 0, 36], [-22, 36, -38, 22]); x.closePath(); fil(x, rg(x, -8, -6, 4, 52, "#ffffff", "#fff3dc", "#e6cfa6")); out(x, 4); for (let i = -2; i <= 2; i++) { x.beginPath(); x.moveTo(i * 4, -26); x.quadraticCurveTo(i * 10, -20, i * 13, -9); out(x, 2, "#c9ac7c"); } const wink = odd && t === 0; for (const s of [-1, 1]) if (wink && s > 0) { x.beginPath(); x.moveTo(5, 8); x.lineTo(19, 3); x.lineTo(21, 10); out(x, 5); } else { ell(x, s * 13, 6, 4.2, 5.4); fil(x, INK); } x.beginPath(); if (odd && t === 1) { x.arc(0, 26, 8, 3.5, 5.9); } else x.arc(0, 12, 8, .4, 2.75); out(x, 3.4); if (!(odd && t === 2)) for (const s of [-1, 1]) { ell(x, s * 24, 15, 6, 4); fil(x, "#ff9d9d"); } });
const wood = () => sprite("rwood", 330, 300, x => { const r = rng(9); rr(x, -162, -138, 324, 284, 20); fil(x, "#3a160a"); rr(x, -162, -146, 324, 284, 20); x.save(); x.clip(); for (let j = 0; j < 5; j++) { x.fillStyle = lg(x, 0, -146 + j * 57, 0, -89 + j * 57, "#c98548", "#b06c34", "#97561f"); x.fillRect(-162, -146 + j * 57, 324, 57); for (let i = 0; i < 9; i++) { const y = -140 + j * 57 + r() * 48, a = -170 + r() * 260; x.beginPath(); x.moveTo(a, y); x.quadraticCurveTo(a + 40, y + r() * 8 - 4, a + 60 + r() * 80, y); out(x, 1 + r(), "rgba(90,40,10,.35)"); } x.fillStyle = "rgba(50,18,4,.5)"; x.fillRect(-162, -146 + j * 57, 324, 2.5); } x.restore(); rr(x, -162, -146, 324, 284, 20); out(x, 5); });
const goo = () => sprite("rgoo", 280, 250, x => { const r = rng(4); x.beginPath(); for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU, k = i % 26 ? .78 + r() * .32 : .9; x[i ? "lineTo" : "moveTo"](Math.cos(a) * 112 * k, Math.sin(a) * 92 * k); } x.closePath(); fil(x, rg(x, -20, -20, 10, 130, "#c4471e", "#8f260e", "#6d1808")); out(x, 5, "#4a0f04"); for (let i = 0; i < 9; i++) { const a = r() * TAU, d = r() * 66; ell(x, Math.cos(a) * d, Math.sin(a) * d * .8, 8 + r() * 6, 5 + r() * 3, r() * 3); fil(x, i % 3 ? "#5fa836" : "#ffcf6a"); out(x, 2, "#4a0f04"); } ell(x, -46, -40, 24, 9, -.5); fil(x, "rgba(255,255,255,.35)"); });
const rag = () => sprite("rrag", 150, 120, x => { path(x, [-58, -34], [-30, -48, 0, -40], [34, -50, 60, -30], [66, 0, 56, 36], [20, 50, -10, 42], [-44, 50, -60, 28], [-68, 0, -58, -34]); x.closePath(); fil(x, lg(x, -50, -40, 50, 40, "#ffffff", "#cfe4f2")); x.save(); x.clip(); x.strokeStyle = "rgba(29,106,168,.6)"; x.lineWidth = 6; for (const v of [-34, 30]) { x.beginPath(); x.moveTo(-80, v); x.quadraticCurveTo(0, v - 10, 80, v); x.stroke(); } x.restore(); path(x, [-58, -34], [-30, -48, 0, -40], [34, -50, 60, -30], [66, 0, 56, 36], [20, 50, -10, 42], [-44, 50, -60, 28], [-68, 0, -58, -34]); x.closePath(); out(x, 5); for (const [a, b, c, d] of [[-30, -10, -4, 6], [10, -14, 34, 4]]) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + 14, b + 14, c, d); out(x, 3, "#8fb3c9"); } });
const grill = () => sprite("rgrill", 330, 190, x => { ell(x, 0, 82, 140, 12); fil(x, "rgba(20,0,0,.35)"); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 104, 30); x.lineTo(s * 122, 82); out(x, 15); x.beginPath(); x.moveTo(s * 104, 30); x.lineTo(s * 122, 82); out(x, 8, "#6b6f78"); } path(x, [-150, -26], [-134, 48], [134, 48], [150, -26]); x.closePath(); fil(x, lg(x, 0, -26, 0, 48, "#5a5f69", "#33363d")); out(x, 5); for (let i = -4; i <= 4; i++) { ell(x, i * 28, 20, 6, 6); fil(x, "#1a1a1d"); } const r = rng(3); for (let i = 0; i < 17; i++) { ell(x, -128 + i * 16, -28 - r() * 9, 14, 10, r()); fil(x, i % 3 ? "#3a2a26" : "#54362a"); out(x, 2.5, "#160b08"); } });
const skewer = done => sprite("rskew" + done, 60, 190, x => { x.beginPath(); x.moveTo(0, -88); x.lineTo(0, 88); out(x, 8); x.beginPath(); x.moveTo(0, -88); x.lineTo(0, 88); out(x, 4, "#d9ac68"); for (let i = 0; i < 4; i++) { rr(x, -21, -76 + i * 32, 42, 27, 9); fil(x, i % 2 ? done ? "#4e8a34" : "#8ccf5c" : lg(x, -20, 0, 20, 0, ...(done ? ["#a34a1c", "#7a2f0e"] : ["#f2a3a0", "#dd7a78"]))); out(x, 4); if (done) { x.beginPath(); x.moveTo(-10, -68 + i * 32); x.lineTo(4, -56 + i * 32); out(x, 4, "rgba(40,10,0,.55)"); } } });
const fan = () => sprite("rfan", 170, 210, x => { rr(x, -8, 20, 16, 78, 7); fil(x, "#c98b45"); out(x, 4); x.beginPath(); x.ellipse(0, -28, 72, 64, 0, 0, TAU); fil(x, rg(x, -10, -40, 10, 90, "#fff3d0", "#e6bd72")); out(x, 5); for (let i = -4; i <= 4; i++) { x.beginPath(); x.moveTo(0, 28); x.quadraticCurveTo(i * 12, -20, i * 15, -84 + Math.abs(i) * 7); out(x, 2, "rgba(130,80,20,.5)"); } ell(x, 0, -34, 30, 30); fil(x, "#d5261c"); txt(x, "旺", 0, -32, 38, "#fff3dc"); });
const cushion = () => sprite("rcush", 82, 38, x => {
  rr(x,-36,-12,72,26,11); fil(x,"#a72016");
  rr(x,-36,-12,72,9,4); fil(x,GOLD);
  rr(x,-24,3,48,3,1); fil(x,CREAM);
});
const coin = (n, on) => sprite("rnum" + n + on, 100, 100, x => { ell(x, 3, 7, 40, 40); fil(x, "rgba(10,30,5,.35)"); x.beginPath(); for (let i = 0; i <= 126; i++) { const a = i / 126 * TAU, r = 40 + Math.cos(a * 21) * 2.6; x[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } fil(x, on ? "#7c8a72" : lg(x, -30, -36, 30, 36, "#ffe48a", "#f0b429", "#b87408")); out(x, 4.5); ell(x, 0, 0, 30, 30); out(x, 2.5, on ? "#5a6652" : "#b87408"); txt(x, String(n), 0, 3, 46, on ? "#aab5a0" : INK); });

// 橫拿時把點選目標排到拇指區，回放仍用原題座標。
function targets(q) {
  if(q.k==="count") {
    const order=q.xy.slice().sort((a,b)=>a[0]-b[0]);
    return q.xy.map(p=>{const i=order.indexOf(p);return [(Math.floor(i/2)-(Math.ceil(q.c/2)-1)/2)*142,i%2?57:-57];});
  }
}
function canonical(q,x,y) {
  const i=q.slots.findIndex(([a,b])=>Math.hypot(x-a,y-b)<=45);
  return i<0?[500,500]:q.xy[i];
}
// ── 每一關 ── t 是這關過了幾秒（出題時是負的），d 是有結果之後過了幾秒
const SCENE = {
  open(x, q, t, d) { const up = q.ok ? 1 : q.p; put(x, beer(0), 0, 41, .86); if (!q.ok) { put(x, bigCap(), 0, -91 - up * 9, 1.05, -up * .35); put(x, opener(), 44, -93 - up * 16 + Math.sin(t * 6) * 3, .88, -.12 - up * .55);  } else { const k = Math.min(1, d * 1.7); put(x, bigCap(), -90 * k, -100 - 196 * k + 174 * k * k, 1.05, k * 9); put(x, opener(), 99, -108, .86, -.65); x.beginPath(); for (let i = 0; i < 6; i++) { const a = -22 + i * 9, r = 11 + (i % 3) * 5 + Math.sin(d * 9 + i) * 2; x.moveTo(a + r, -99 - (i % 2) * 12); x.arc(a, -99 - (i % 2) * 12, r, 0, TAU); } out(x, 7); fil(x, "#fffdf4"); } },
  pour(x, q, t, d, w) {
    const ready=inBand(q) && q.ok!==false;
    const X = -82, Y = -96, B = 172, h = B - Y, p = clamp(q.p, 0, 1), top = B - 10 - (h - 24) * p; ell(x, 0, B + 8, 104, 14); fil(x, "rgba(60,20,0,.35)");
    if (w.down && q.ok === null) { rr(x, -9, -215, 18, Math.max(0, top + 215), 6); fil(x, lg(x, -9, 0, 9, 0, "#f2a81c", "#ffe07a", "#e8960c")); }
    const g = () => path(x, [X - 6, Y], [X + 12, B], [-X - 12, B], [-X + 6, Y]); g(); x.closePath(); fil(x, "rgba(255,255,255,.3)"); x.save(); x.clip(); x.fillStyle = ready ? "#13834b" : lg(x, 0, top, 0, B, "#ffdb63", "#f0a51a", "#d07c04"); x.fillRect(X - 10, top, 200, B - top); for (let i = 0; i < 16; i++) { const by = B - ((t * 70 + i * 41) % Math.max(20, B - top)); if (p > .04) { ell(x, X + 22 + (i * 47) % 128, by, 2 + i % 3, 2 + i % 3); fil(x, "rgba(255,255,255,.55)"); } } x.restore();
    for (const [v, c] of [[q.lo, 1], [q.hi, 0]]) { const y = B - 10 - (h - 24) * v; if (c) { const y2 = B - 10 - (h - 24) * q.hi; x.fillStyle = ready ? "#44df86" : "rgba(19,135,63,.48)"; x.fillRect(X - 4, y2, -X * 2 + 8, y - y2); } x.setLineDash(ready?[]:[9, 6]); x.beginPath(); x.moveTo(X - 14, y); x.lineTo(-X + 14, y); out(x, ready?6:4, ready?CREAM:"#12572b"); x.setLineDash([]); }
    if(p>0){ x.fillStyle=ready?CREAM:INK; x.fillRect(-80,top-2,160,4); } g(); out(x, ready?9:5, ready?"#005733":INK); x.beginPath(); x.moveTo(X + 12, Y + 26); x.lineTo(X + 25, B - 26); out(x, 7, "rgba(255,255,255,.6)"); if (p > .98) for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 88, Y + 2); x.quadraticCurveTo(s * 100, Y + 60, s * 86, B - 40); out(x, 12, "#ffe9a0"); }
  },
  fly(x, q, t, d) { const T = q.ok === null ? Math.max(0, t) : q.when-q.at, [X, fy] = flyAt(q, T), Y=fy; x.save(); ell(x, 0, 60, 158, 118); fil(x, "rgba(20,0,40,.3)"); ell(x, 0, 48, 156, 116); fil(x, "#f7f4ff"); out(x, 5); ell(x, 0, 48, 116, 84); out(x, 3, "#c9bfe0"); x.save(); x.translate(0, 54); x.scale(2.2, 2.2); DISH[1](x); x.restore(); x.restore(); if (q.ok) { x.save(); x.translate(X, Y); for (let i = 0; i < 9; i++) { x.rotate(TAU / 9); path(x, [22, -5], [58, 0], [22, 5]); fil(x, GOLD); } x.restore(); x.save(); x.translate(X,Y); x.scale(1,.22); put(x,fly(1),0,0); x.restore(); } else { ell(x, X, Y + 46, 20, 6); fil(x, "rgba(20,0,40,.25)"); put(x, fly(+(t * 30 % 2 > 1)), X, Y, .95, Math.sin(T * 9) * .25); } },
  price(x, q, t) { q.n.forEach((v, i) => { const [X, Y] = tagAt(q, i), pk = q.pick === i, show = q.ok !== null && i === q.want; x.save(); x.translate(X, Y); x.rotate(Math.sin(t * 2.4 + i * 2) * .025); if (show) { rr(x, -84, -78, 168, 152, 18); fil(x, "#3bbf5f"); } else if (pk) { rr(x, -84, -78, 168, 152, 18); fil(x, INK); } if (q.n.length > 3) x.scale(.98, .98); put(x, board(q.d[i]), 0, 0); txt(x, "$" + v, 0, 38, 44, "#d5261c", { w: 400 }); x.restore(); }); },
  fan(x, q, t, d) { const k = q.ok ? 1 : clamp(q.p / q.need, 0, 1), F = .18 + k * .95; for (let i = 0; i < 9; i++) { const X = -112 + i * 28, h = (46 + (i % 3) * 20) * F * (1 + Math.sin(t * 13 + i * 2) * .16); for (const [s, c] of [[1, "#f2541b"], [.66, "#ffa21f"], [.34, "#ffe98a"]]) { path(x, [X - 21 * s, 64], [X - 25 * s, 64 - h * .7 * s, X + Math.sin(t * 9 + i) * 7, 64 - h * 1.7 * s], [X + 25 * s, 64 - h * .7 * s, X + 21 * s, 64]); x.closePath(); fil(x, c); } } for (let i = 0; i < 4; i++) {
      put(x,skewer(0),-90+i*60,-4,.78);
      if(k) put(x,skewer(1),-90+i*60,-4,.78,0,clamp(k*4-i,0,1));
    } put(x, grill(), 0, 96); const a = q.hit ? Math.max(0, 1 - (performance.now() - q.hit) / 130) : 0; put(x, fan(), 118 - a * 26, 112, .78, -.4 - a * .5); txt(x,q.ok?"上菜":"還差 "+(q.need-q.p)+" 下",0,-127,48,CREAM,{o:"#68200c",lw:4});
  },
  swipe(x, q, t, d) { const g = [[0, -1], [1, 0], [0, 1], [-1, 0]], v = g[q.ok !== null && q.pick !== undefined ? q.pick : q.dir], k = q.ok !== null && q.pick !== undefined ? Math.min(1, d * 3) ** 2 * 430 : 0; ell(x, 0, 10, 162, 150); fil(x, "rgba(0,30,30,.3)"); ell(x, 0, 0, 160, 148); fil(x, lg(x, 0, -148, 0, 148, "#c98548", "#9a5a26")); out(x, 6); ell(x, 0, 0, 138, 126); out(x, 3, "rgba(80,34,8,.5)"); const s = 1 + Math.sin(t * 9) * .05; x.save(); x.rotate(Math.atan2(g[q.dir][1], g[q.dir][0])); x.scale(s, s); path(x, [-112, -36], [34, -36], [34, -74], [128, 0], [34, 74], [34, 36], [-112, 36]); x.closePath(); fil(x, GOLD); out(x, 7); x.restore(); put(x, mug(1), (q.dx || 0) + v[0] * k - g[q.dir][0] * 62, (q.dy || 0) + v[1] * k - g[q.dir][1] * 62, .62, v[0] * k * .002); },
  catch(x,q,t,d) {
    const [X,,fall]=cupAt(q,t);
    rr(x,-176,-103,352,16,6); fil(x,"#854020");
    x.save(); x.translate(q.hx,170); x.scale(22/36,1); put(x,cushion(),0,0); x.restore(); // 裁判左右各接 22，畫的就是接得到的寬度
    const y=q.ok===false?120+(q.calm?63:Math.min(80,d*300)):Math.min(120,-141+261*fall*fall);
    put(x,mug(1),X,y,.54);
    if(!fall && q.ok===null) txt(x,"←　→",q.hx,115,32,CREAM);
  },
  count(x, q, t, d) { (q.wide?q.slots:q.xy).forEach(([X, Y], i) => { const on = i < q.p, bad = q.ok === false && q.pick === i, z = on ? .84 : 1 + Math.sin(t * 5 + i) * .025; if (bad) { ell(x, X, Y, 50, 50); fil(x, "#ff4b38"); } else if (q.ok === false && i === q.p) { ell(x, X, Y, 50, 50); fil(x, "#fff"); } put(x, coin(i + 1, on ? 1 : 0), X, Y, z); if (on) { path(x, [X - 16, Y + 1], [X - 4, Y + 14], [X + 20, Y - 15]); out(x, 13); path(x, [X - 16, Y + 1], [X - 4, Y + 14], [X + 20, Y - 15]); out(x, 7, "#8df0a0"); } }); if (q.p && !q.wide) { x.save(); x.globalCompositeOperation = "destination-over"; x.beginPath(); q.xy.slice(0, q.p).forEach((p, i) => x[i ? "lineTo" : "moveTo"](...p)); out(x, 8, "rgba(255,255,255,.5)"); x.restore(); } },
  wipe(x,q,t,d,w) {
    put(x,wood(),0,4);
    for(const side of [-1,1]) {
      if(side<0?q.low:q.high) continue;
      put(x,goo(),q.cx+(q.vertical?0:side*60),q.cy+(q.vertical?side*60:0),.56);
    }
    if(q.ok) for(const [X,Y] of [[-93,-67],[76,-40],[-34,62],[98,86]]) {
      const s=q.calm?19:18+6*Math.sin(d*12+X);
      path(x,[X,Y-s],[X+s*.24,Y-s*.24],[X+s,Y],[X+s*.24,Y+s*.24],[X,Y+s],[X-s*.24,Y+s*.24],[X-s,Y],[X-s*.24,Y-s*.24]);
      x.closePath(); fil(x,CREAM);
    }
    put(x,rag(),q.rx??q.cx,q.ry??q.cy,.85,w.down?0:-.1);
  },
  odd(x, q, t, d) { const n=q.g*q.g, s=cell(q,0)[2], R=q.g*s/2+9, h=R;
    rr(x,-R,-h,R*2,h*2,20); fil(x,"#c4904a");
    rr(x,-R+5,-h+5,R*2-10,h*2-10,16); out(x,3,"#885125");
    for (let i = 0; i < n; i++) { const [X, Y] = cell(q, i), me = i === q.want, hit = q.pick === i, z = s / 94 * (1 + (q.ok === null ? Math.sin(t * 6 + i * 1.7) * .018 : me ? .1 + Math.sin(d * 14) * .04 : 0)); if (q.ok !== null && (me || hit)) { ell(x, X, Y + 2, s * .47, s * .47); fil(x, me ? "#4fd07a" : "#ff4b38"); } put(x, bun(q.t, me ? 1 : 0), X, Y, z, 0, q.ok !== null && !me && !hit ? .45 : 1); } },
  stop(x, q, t, d) { const v = q.pick ?? needle(q, Math.max(0, t)), A = n => -Math.PI / 2 + n * 1.35, R = 150, Y = 96; ell(x, 0, Y + 30, 170, 20); fil(x, "rgba(60,30,0,.35)"); x.beginPath(); x.arc(0, Y, R + 16, Math.PI * .97, Math.PI * 2.03); x.quadraticCurveTo(120, Y + 46, 0, Y + 46); x.quadraticCurveTo(-120, Y + 46, -(R + 15), Y + 14); x.closePath(); fil(x, lg(x, 0, -80, 0, 140, "#d5261c", "#8d120c")); out(x, 6); x.beginPath(); x.arc(0, Y, R, Math.PI, 0); x.closePath(); fil(x, "#fff6e2"); out(x, 4); for (const [a, b, c] of [[-1, 1, "#f0c9a0"], [q.c - q.w, q.c + q.w, "#3bbf5f"]]) { x.beginPath(); x.arc(0, Y, 122, A(clamp(a, -1.1, 1.1)), A(clamp(b, -1.1, 1.1))); x.strokeStyle = c; x.lineCap = "butt"; x.lineWidth = 42; x.stroke(); } for (let i = -5; i <= 5; i++) { const a = A(i / 5); x.beginPath(); x.moveTo(Math.cos(a) * 143, Y + Math.sin(a) * 143); x.lineTo(Math.cos(a) * (i % 5 ? 134 : 126), Y + Math.sin(a) * (i % 5 ? 134 : 126)); out(x, 3.5); } x.save(); x.translate(0, Y); x.rotate(A(v)); path(x, [-22, -9], [132, 0], [-22, 9]); x.closePath(); fil(x, INK); x.restore(); ell(x, 0, Y, 23, 23); fil(x, GOLD); out(x, 5); txt(x, "火候", 0, Y - 48, 30, "#8d120c"); },
};
export function rush(e) {
  const fx = e.fx, w = newRush(e.seed); let K = 1, CX = 0, CY = 0, side = false, base = 0, fin = 0, sent = 0, seen = -1, done = -1, T = 0, row = 0, flash = 0, last = 9;
  const at = v => { const b = e.el.getBoundingClientRect(); return [(v.clientX - b.left - CX) / K, (v.clientY - b.top - CY) / K]; }; let id = null;
  const act = f => { const q = cur(w), p = q.p, was = q.ok; f(); if (was === null && q.ok === null && q.p !== p) { if (q.k === "fan") { q.hit = fx.calm?0:performance.now(); sfx("whoosh"); buzz(8); const s = S(-60 + Math.random() * 120, 40); fx.burst(...s, 3, { c: ["#ffcf33", "#ff8a1f"], v: 200, up: 160, l: .4, s: 5 }); } if (q.k === "count") { sfx("combo", q.p); buzz(10); } } };
  const events=[[0,2,N,1]];
  let finger, late=null;
  const DRAG=["open","catch","swipe","wipe"];

  const input=(op,v,point)=>{
    if(!e.live() || fin || w.over) return;
    const q=cur(w);
    if(op===1 && !DRAG.includes(q.k)) return;
    const ms=Math.round(base*1000);
    let [x,y]=point||at(v);
    if(q.ok!==null || w.t<q.at || op!==0 && !w.down) return;
    // 一格取樣一次，還沒收的最後位置留到下一格補，手指停住也不會漏。重播與畫面共用同一批座標。
    if(op===1 && (point || v.type==="pointermove") && ms-(q.moveAt??-100)<15) { late=[x,y]; return; }
    late=null;
    if(op===1) q.moveAt=ms;
    if(op===2 && !DRAG.includes(q.k) && q.k!=="pour") return;
    // 整局最多送 640 筆，先替後面幾關留位子。
    const spare=w.T.slice(q.i+1).reduce((n,o)=>n+(DRAG.includes(o.k)?79:40),0);
    if(events.length>=638-spare+(op===2?1:0)) return;
    if(q.wide && op===0) [x,y]=canonical(q,x,y);
    if(q.k==="wipe" && op!==2) {
      const next=[x,y];
      if (!op && Math.abs(x-q.cx)<=100 && Math.abs(y-q.cy)<=100) {
        q.rx=x; q.ry=y;
      }
      x=clamp((q.rx ?? q.cx)+(op && finger?x-finger[0]:0),-110,110);
      y=clamp((q.ry ?? q.cy)+(op && finger?y-finger[1]:0),-96,100);
      finger=next; q.rx=x; q.ry=y;
    }
    if(q.k==="swipe" && op===0) q.dx=q.dy=0;
    if(q.k==="swipe" && op===1 && w.down){q.dx=x-w.down.x; q.dy=y-w.down.y;}
    x=Math.round(x); y=Math.round(y);
    events.push([ms,op,x,y]); act(()=>moveRush(w,op,x,y));
  };
  e.on("pointerdown",v=>{v.preventDefault(); if(fin || id!==null && w.down && (DRAG.includes(cur(w).k) || cur(w).k==="pour")) return; /* 點的關卡兩指都收，拖的和倒酒認第一指 */ late=null; id=v.pointerId; e.el.setPointerCapture?.(id); input(0,v);});
  e.on("pointermove",v=>{if(id===v.pointerId) input(1,v);});
  const up=v=>{if(id!==v.pointerId) return; id=null; if(v.type==="pointerup" && ["open","swipe","catch","wipe"].includes(cur(w).k)) input(1,v); input(2,v);};
  e.on("pointerup",up); e.on("pointercancel",up); e.on("lostpointercapture",up);
  // 頁面中途重載，把存下的操作重播一次接著玩，跟裁判的回放同一套。
  const key=()=>[e.sess.code,e.me,e.seed,e.g.since].join();
  const save=()=>{ if(!e.c.local && events.length>1) try { sessionStorage.setItem("ht.rush",JSON.stringify([key(),events])); } catch {} };
  if(!e.c.local && !e.see && e.g.ph==="play") try {
    const [k,rows]=JSON.parse(sessionStorage.getItem("ht.rush"))||[];
    if(k===key() && replayRush(e.seed,rows,rows[rows.length-1][0])) {
      for(const row of rows.slice(1)) { const [ms,op,X,Y]=row; tick(w,ms/1000); moveRush(w,op,X,Y); base=ms/1000; events.push(row); }
      e.moved=true;
    }
  } catch {}
  let warm = 0;
  const S = (a, b) => [CX + a * K, CY + b * K];
  // 出結果的那一刻
  const hit=q=>{
    if(e.see) return;
    if(q.ok) {
      row++;
      sfx(q.k==="open"?"cap":q.k==="fly"?"squish":q.k==="catch"?"clink":"ok");
      sfx("combo",row); buzz(25);
    } else {
      row=0; flash=1;
      sfx(q.k==="catch"?"glass":"bad"); buzz([60,30,60]);
    }
  };
  let chase="", changed=-Infinity, boardAt=-Infinity, boardW=0, boardH=0;
  function watch(x,W,H) {
    if(e.c.over || e.c.local) { over(x,e,W,H,1); return; }
    if(W===boardW && H===boardH && T-boardAt<.09) return;
    boardAt=T; boardW=W; boardH=H;
    if(e.sess.mode==="solo" && performance.now()-sent>150) { sent=performance.now(); e.sess.ghosts(); }
    const g=e.g, ids=g.ids, team=g.A && !e.c.S.only;
    const points=id=>g.v[id]??(id===e.me?w.score:e.pos[id]?.d[0]);
    const done=id=>id===e.me || id in g.v || e.pos[id]?.d[2];
    const playing=ids.filter(id=>!done(id));
    const cols=team?[g.A,g.B]:ids.length>5?[ids.slice(0,Math.ceil(ids.length/2)),ids.slice(Math.ceil(ids.length/2))]:[ids];
    const width=Math.min(W-32,cols.length*505), col=width/cols.length;
    const rows=Math.max(...cols.map(l=>l.length)), top=team?119:89;
    const h=Math.min(94,(H-top-10)/rows), fs=Math.min(24,h*.54,col/15);
    const start=top+Math.max(0,H-top-rows*h-10)/2;
    const line=(v,X,Y,size,c,max,a="center")=>{
      x.font="800 "+size+"px "+BODY; x.fillStyle=c; x.textAlign=a; x.textBaseline="middle"; x.fillText(v,X,Y,max);
    };
    x.fillStyle="#641a10"; x.fillRect(0,0,W,H);
    if(T-changed>=1.1) {
      const rivals=playing.filter(id=>points(id)!=null).sort((a,b)=>points(b)-points(a));
      const close=!team && rivals.find(id=>{
        const data=e.pos[id].d, gap=w.score-points(id);
        return gap>0 && gap<=2 && gap<=N-data[3]-(data[4]?1:0);
      });
      const rival=close || rivals[0], n=points(rival);
      chase=!rival?"":e.c.raw(rival)+(close?" 差 "+(w.score-n)+" 分追平你":
        !n?" 正在闖關":!team && n===w.score?" 追平你的分數":" 拿下第 "+n+" 分");
      changed=T;
    }
    line("你做完了　正在觀戰",W/2,29,Math.min(31,W/18),GOLD,W-120);
    const left=Math.ceil(Math.max(0,Math.min(5.5-fin,e.limit()-e.elapsed())));
    line(playing.length && left?chase+"　剩 "+left+" 秒":"全桌結算中",W/2,65,19,CREAM,W-70);
    cols.forEach((list,i)=>{
      const X=(W-width)/2+i*col+5, cw=col-10;
      if(team) {
        const avg=list.every(id=>points(id)!=null)?+(list.reduce((s,id)=>s+points(id),0)/list.length).toFixed(2):null;
        x.fillStyle=i?"#b42917":"#155983"; x.fillRect(X,start-31,cw,31);
        line(teamName(e.c.S,i)+(avg==null?"":"　平均 "+avg+" 分"),X+cw/2,start-15,18,CREAM,cw-12);
      }
      list.forEach((id,j)=>{
        const y=start+j*h, me=id===e.me, n=points(id), data=e.pos[id]?.d;
        x.fillStyle=me?"#ffdc68":j%2?"#ffedcf":"#fff7e6"; x.fillRect(X,y,cw,h-1);
        if(h>=61 && n!=null) {
          const dx=(cw-20)/N;
          for(let k=0;k<N;k++) {
            x.fillStyle=k<n?(team && !i?"#155983":"#b42917"):"#d9bb94";
            x.fillRect(X+10+k*dx,y+h-15,dx-4,6);
          }
        }
        const mid=y+h*(h>=61 ? .4 : .48);
        line((me?"你 · ":"")+e.c.raw(id),X+10,mid,fs,INK,cw*.51,"left");
        line(n==null?"":n+" 分",X+cw*.66,mid,fs+2,"#a32212",cw*.2);
        line(done(id)?"完成":Number.isInteger(data?.[3])?"第 "+(data[3]+1)+" 關":"進行中",X+cw-9,mid,fs*.84,done(id)?"#633822":"#006439",cw*.21,"right");
      });
    });
  }
  const points=()=>e.moved?w.score:0;
  return { score: points, step(x, dt, W, H) {
    T += dt; flash = Math.max(0, flash - dt * 3);
    side = W > H * 1.1;
    const play = e.g.ph === "play" && (e.see || e.live());
    if (play && !fin && !e.see) { if(late) input(1,null,late); const old = w.i; base=Math.max(base,Math.round(e.elapsed()*1000)/1000); tick(w, base);  if (old !== w.i && w.T[old].ok === null) hit(w.T[old]);
      const q = cur(w); if (q.i !== seen) { seen = q.i; done = -1; last = 9; sfx("whoosh", 3); }
      if (q.ok !== null && done !== q.i) { done = q.i; hit(q); sent = 0; }
      const left = q.at + q.len - w.t; if (q.ok === null && left < 1.2 && Math.ceil(left / .3) < last) { last = Math.ceil(left / .3); if (left > 0) sfx("tick"); }
      if (w.over || base>=e.limit()) { fin = .001; e.lab = `${points()} 分`; if (!e.see) { sfx("finish"); e.finish([points(),e.g.seed,events,Math.round(base*1000)]); } }
      if (!e.see && (fin || performance.now() - sent > 300)) { sent = performance.now(); if(!fin) save(); e.sess.send({ t: "pos", d: [points(),...rushFrame(w).slice(1)] }); }
    } else if (fin) fin += dt;
    const q = cur(w), t = w.t - q.at, L = LOOK[q.k], [big, small] = say(q), d = q.ok === null ? 0 : (w.over ? 1 : Math.max(0, w.t - q.when)), o = fx.off(), wait = e.g.ph === "count" || !play && !fin;
    if ((fin || e.see) && !wait) { watch(x,W,H); return; }
    const room=side?Math.max(174,W*.34):W;
    const span=q.k==="count"?410:q.k==="odd"?372:q.k==="price"?355:388;
    K=side?Math.min((W-room-18)/span,H/(q.k==="count"?260:span+16)):Math.min((W-8)/375,(H-158)/410,1.45);
    CX=side?(W+room)/2:W/2; CY=side?H/2:(H+150)/2;
    q.calm=fx.calm; q.wide=side && q.k==="count";
    if(q.wide && !q.slots) q.slots=targets(q);
    // 倒數的時候先把每一關的口令和東西畫過一次（下面的背景會蓋掉），開打後第一次出現才不會卡
    if (e.g.ph === "count" && warm < w.T.length * 5 && warm++ % 5 === 0) { const n = w.T[(warm - 1) / 5], b = say(n)[0]; x.save(); label(x, b, W / 2, H / 2, Math.round(Math.min(92, W / ([...b].length + .6))), "#fff", { o: INK }); x.translate(CX, CY); x.scale(K, K); SCENE[n.k](x, n, 0, 0, w); x.restore(); }
    // 背景：放射條紋，每關換顏色
    x.fillStyle = L[0]; x.fillRect(0, 0, W, H); x.save(); x.translate(o[0], o[1]); x.save(); x.translate(CX, CY); if (!fx.calm) x.rotate(T * .12); x.fillStyle = L[1]; const RR = Math.hypot(W, H); x.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; x.moveTo(0, 0); x.lineTo(Math.cos(a) * RR, Math.sin(a) * RR); x.lineTo(Math.cos(a + TAU / 24) * RR, Math.sin(a + TAU / 24) * RR); } x.fill(); x.restore(); x.fillStyle = rg(x, CX, CY, 120 * K, Math.max(W, H) * .75, "rgba(255,255,255,.12)", "rgba(0,0,0,0)", "rgba(0,0,0,.38)"); x.fillRect(-20, -20, W + 40, H + 40);

    if (!wait) {
      x.save(); x.translate(CX, CY); x.scale(K, K); SCENE[q.k](x, q, fx.calm && !["fly","catch","stop"].includes(q.k)?0:q.ok===null?t:q.when-q.at, fx.calm?0:d, w); x.restore();
      const tx=side?room/2:W/2, ty=side?H*.42:71;
      const word=q.ok===null?big:result(q), space=side?room-18:W-24;
      const size=Math.min(46,space/([...word].length+.2));
      label(x,word,tx,ty,size,q.ok===null?CREAM:q.ok?GOLD:"#fff",{o:"#632014",lw:4});
      if(q.ok===null) {
        txt(x,small,tx,ty+37,Math.min(17,space/[...small].length),CREAM,{w:900,f:BODY,o:"#632014",lw:3});
        const B=Math.min(294,space), by=ty+57;
        rr(x,tx-B/2,by,B,7,3); fil(x,"#5e200f");
        rr(x,tx-B/2,by,Math.max(6,B*(1-t/q.len)),7,3); fil(x,GOLD);
      } else if(!q.ok) txt(x,"沒得分",tx,ty+37,19,CREAM,{w:900,f:BODY,o:"#632014",lw:3});
      const gw=Math.min(16,((side?room:W)-116)/N+ (side?6:0)), gy=side?H*.82:24;
      for(let i=0;i<N;i++){
        rr(x,tx+(i-N/2)*gw,gy-5,gw-3,10,3);
        fil(x,w.T[i].ok===null?i===w.i?"#fff":"#582312":w.T[i].ok?"#90ef9b":"#ff654e");
      }
      txt(x,"你 "+points()+" 分",side?tx:W-6,side?H*.2:24,side?28:19,GOLD,{a:side?"center":"right",o:"#602013",lw:4});
      if (!e.c.local && e.g.stop && e.g.stop-e.g.since<23000 && e.limit()-base<=5.5)
        txt(x,"收尾 "+Math.ceil(e.limit()-base)+" 秒",tx,side?H*.92:140,17,CREAM,{w:800,f:BODY,o:"#632014",lw:3});
    } else if (!e.c.local) {
      txt(x,"手忙腳亂",W/2,H*.41,Math.min(62,W/5),GOLD,{o:"#632014",lw:5});
      if(e.g.ph==="count") txt(x,e.g.A && !e.c.S.only?"八關比隊平均":"八關搶分，同分比快",W/2,H*.41+58,22,CREAM,{f:BODY,w:800,o:"#632014",lw:3});
    }
    fx.draw(x); if (!fx.calm && flash > 0) { x.fillStyle = `rgba(255,40,20,${flash * .28})`; x.fillRect(-20, -20, W + 40, H + 40); } x.restore();
  } };
}
