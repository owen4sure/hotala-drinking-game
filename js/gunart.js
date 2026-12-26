// 瓶蓋槍戰。手持物朝右，握把落在 (0, 0)，子彈則以碰撞中心對齊。
import { TAU, rng, sprite, put, shade, rr, ell, lg, rg, txt, bottleS, capS } from "./fx.js";

const INK = "#2a1610", GOLD = "#ffcf33", MILK = "#fff3dc", RED = "#e0321f";
const TEAM = ["#2f7fd0", RED, "#2f9e5b"], cast = "rgba(26,9,3,.32)";
const out = (x, w, c = INK) => { x.lineJoin = x.lineCap = "round"; x.strokeStyle = c; x.lineWidth = w; x.stroke(); };
const paint = (x, f, w, c) => { if (f) { x.fillStyle = f; x.fill(); } if (w) out(x, w, c); };
const box = (x, X, Y, a, b, r, f, w, c) => { rr(x, X, Y, a, b, r); paint(x, f, w, c); };
const oval = (x, X, Y, a, b, f, w, c, rot) => { ell(x, X, Y, a, b, rot); paint(x, f, w, c); };
const dot = (x, X, Y, r, f, w, c) => oval(x, X, Y, r, r, f, w, c);
function path(x, p) {
  x.beginPath(); x.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length;) {
    const v = p[i++];
    if (Array.isArray(v)) { if (v.length === 4) x.quadraticCurveTo(...v); else x.bezierCurveTo(...v); }
    else x.lineTo(v, p[i++]);
  }
}
const line = (x, p, w, c) => { path(x, p); out(x, w, c); };
const poly = (x, p, f, w, c) => { path(x, p); x.closePath(); paint(x, f, w, c); };
const arc = (x, X, Y, r, a, b, w, c) => { x.beginPath(); x.arc(X, Y, r, a, b); out(x, w, c); };
const turn = (x, X, Y, a = 0, s = 1) => { x.save(); x.translate(X, Y); x.rotate(a); x.scale(s, s); };
const tube = (x, Y, h, c) => lg(x, 0, Y, 0, Y + h, shade(c, -.16), shade(c, .52), c, shade(c, -.42));
const brass = (x, Y, h) => lg(x, 0, Y, 0, Y + h, "#ea9118", "#fff5a9", GOLD, "#be6212");
const steel = (x, Y, h) => lg(x, 0, Y, 0, Y + h, "#9db1b9", "#f7ffff", "#afc2cb", "#55616b");
const star = (x, X, Y, r, c = "#fffbd2") => {
  turn(x, X, Y, 0, r);
  poly(x, [0,-1, .21,-.24, .8,0, .21,.2, 0,1, -.2,.2, -.8,0, -.21,-.24], c);
  x.restore();
};

function muzzle(x, X, Y, r, c) {
  box(x, X - 5, Y - r, 6, 2 * r, 1.6, c, 1.8);
  oval(x, X + 1, Y, r * .44, r, c, 1.7);
  oval(x, X + 1.5, Y, r * .27, r * .69, INK);
}
const guns = {
  cap(x) {
    box(x, 13, -1, 11, 17, 3, steel(x, 0, 16), 2.2);
    for (const y of [14, 10, 6]) box(x, 13, y - 2, 12, 4, 1, GOLD, 1);
    poly(x, [-9,-13, 14,-13, [21,-13,26,-8], 38,-8, 38,2, 26,2, [20,7,14,7], -9,7, [-14,7,-14,2], -14,-8, [-14,-13,-9,-13]], tube(x, -13, 20, "#199264"), 2.6);
    box(x, -6, -12, 18, 18, 1, tube(x, -12, 18, "#ffedb7"), 1.4);
    box(x, -5, -9, 16, 12, 1, RED);
    poly(x, [6,-10, -2,-2, 3,-2, 0,4, 9,-5, 4,-5], GOLD);
    line(x, [15,-9, [19,-9,22,-6]], 2.4, "#c6ffe5");
    box(x, 27, -9, 4, 12, 1, brass(x, -9, 12), 1.4);
    muzzle(x, 38, -3, 7, brass(x, -10, 14));
    dot(x, 18, 6, 9, INK); put(x, capS(), 18, 5, .55, -.12);
  },
  soda(x) {
    box(x, -10, -13, 18, 23, 5, tube(x, -13, 23, "#2875ad"), 2.5);
    for (const Y of [-10, 4]) {
      poly(x, [0,Y-7, 14,Y-7, [22,Y-4,27,Y-7], 34,Y-7, 34,Y+7, 27,Y+7, [22,Y+4,14,Y+7], 0,Y+7], tube(x, Y-7, 14, "#ffdfa3"), 2.2);
      box(x, 3, Y-6, 11, 12, 1, tube(x, Y-6, 12, RED));
      for (const i of [6, 10]) dot(x, i, Y+8-i, 1.6, MILK);
      box(x, 24, Y-5.8, 4, 11.6, 1, RED);
      muzzle(x, 35, Y, 7.6, steel(x, Y-8, 16));
    }
    box(x, -4, -17, 5, 28, 2, brass(x, -17, 28), 1.8);
  },
  stick(x) {
    poly(x, [-14,-10, 12,-9, 14,2, -4,3, -14,7], tube(x, -9, 16, "#a95126"), 2.3);
    box(x, 0, -8, 51, 10, 3, tube(x, -8, 10, "#91b538"), 2.3);
    for (const X of [6, 25, 43]) box(x, X, -9, 4, 12, 1.6, "#ead069", 1.3);
    for (const X of [13, 21]) box(x, X, -14, 4, 7, 1, INK);
    box(x, 4, -19, 27, 9, 3, tube(x, -19, 9, "#45505a"), 2);
    box(x, 15, -22, 6, 4, 1, GOLD, 1.6);
    muzzle(x, 31, -14.5, 6, brass(x, -20, 12));
    oval(x, 32.4, -15, 1.8, 4.2, "#44d9ef"); dot(x, 32.7, -17, 1, "#fff");
    muzzle(x, 52, -3, 6, tube(x, -9, 12, "#a7bc49"));
    line(x, [30,3, 34,8], 2.6, INK); dot(x, 34, 8, 3, GOLD, 1.5);
  },
  rocket(x) {
    box(x, 14, -18, 11, 8, 2, "#3c4140", 2);
    box(x, -18, -14, 59, 22, 3, tube(x, -14, 22, "#ee2815"), 2.6);
    for (const i of [-16, -10, 26, 31]) box(x, i, -13, 3, 20, 0, brass(x, -13, 20));
    poly(x, [10,-13, 21,-3, 10,7, -1,-3], "#9e1911", 1.7, GOLD);
    txt(x, "爆", 10, -2.5, 11, "#ffed89", { w: 900 });
    muzzle(x, 40, -3, 13, brass(x, -16, 26));
    oval(x, 42, -3, 2.4, 6, "#8b2211");
    box(x, -20, -16, 6, 26, 2, brass(x, -16, 26), 2);
    line(x, [-6,-10, 4,-10], 2, "#ffa980");
  },
  foam(x) {
    const hose = [-7,4, [-4,24,24,20,22,4], [20,-5,24,-6,30,-5]];
    line(x, hose, 8, INK); line(x, hose, 4.4, "#1dafbf"); line(x, hose, 1.3, "#8ffbff");
    box(x, -11, -18, 21, 30, 7, lg(x,-11,0,10,0,"#995010","#ffcf58","#cd701c","#844018"), 2.4);
    for (const y of [-14, 3]) box(x, -12, y, 23, 5, 2, steel(x, y, 5), 1.4);
    dot(x, 0, -3, 6.6, "#168470", 1.5); star(x, 0, -3, 5);
    box(x, 14, -11, 18, 12, 3, steel(x, -11, 12), 2.2);
    poly(x, [27,-11, 39,-15, 39,5, 27,1], tube(x, -15, 20, "#21bdc5"), 2.2);
    muzzle(x, 40, -5, 10.5, brass(x, -16, 21));
    for (const [X,Y,r] of [[-6,-18,4],[2,-19,5],[8,-16,3]]) dot(x, X, Y, r, "#f5ffff", 1.2);
  }
};
export const gunS = k => sprite("gun:" + k, 116, 54, x => {
  box(x, -2, 0, 15, 11, 4, null, 2.5);
  poly(x, [-4,-6, 7,-5, 2,17, -10,17], tube(x,-4,21,"#995832"), 2.4);
  line(x, [-6,13, 0,13], 2, GOLD); guns[k](x);
});
export const pickS = k => sprite("gun:pick:" + k, 64, 64, x => {
  oval(x, 0, 20, 30, 10, cast);
  oval(x, 0, 18, 29, 10, "#ffa523", 2, "#a04507");
  oval(x, 0, 16, 29, 10, "#ffda3b", 2.6, "#fff9a8");
  poly(x, [-24,0, 24,0, 20,19, -20,19], tube(x,0,19,RED), 2.5);
  for (let i = -16; i <= 16; i += 8) box(x, i-2.5, 7, 5, 8, 1.6, "#791508", 1, "#ff8053");
  box(x,-26,-4,52,9,4,"#ff4628",2.4); box(x,-22,-2,44,3,1,"#871307");
  const s = k === "stick" ? .77 : k === "rocket" ? .81 : .9;
  turn(x, 0, -7, -.54, s);
  put(x, gunS(k), -({cap:13,soda:13,stick:20,rocket:13,foam:15})[k], 2);
  x.restore(); star(x,-23,-14,6); star(x,24,9,4);
});

export const capB = () => sprite("gun:capB", 22, 22, x => {
  dot(x, 0, .6, 9, INK, 1.6, "#fff4a0"); put(x, capS(), 0, -.3, .56);
});
export const sodaB = () => sprite("gun:sodaB", 16, 16, x => {
  dot(x,0,0,6,rg(x,-2,-3,0,9,"#fffac3","#ffad27","#e03813"),1.8);
  dot(x,-2,-2,2,"#fff");
});
export const stickB = () => sprite("gun:stickB", 50, 12, x => {
  poly(x, [-22,-2.6, 14,-2.6, 23,0, 14,2.6, -22,2.6], brass(x,-3,6), 2);
  box(x,-22,-3.5,11,7,1,RED,1.4); line(x,[-17,-2,-17,2],2,MILK);
});
export const rocketB = () => sprite("gun:rocketB", 46, 24, x => {
  poly(x, [-10,-4, -20,-6, -17,0, -21,5, -10,4], GOLD, 1.6, "#b5300c");
  box(x,-11,-6,21,12,2,tube(x,-6,12,RED),2);
  for (const i of [-8, 0]) box(x,i,-5,3,10,0,GOLD);
  poly(x, [7,-9, 20,0, 7,9], brass(x,-9,18), 2);
});
export const foamB = () => sprite("gun:foamB", 38, 38, x => {
  for (const [a,b,r] of [[0,0,15],[-10,-8,6],[-11,8,5],[9,8,7],[6,-10,6]]) {
    dot(x,a,b,r,rg(x,a-r*.36,b-r*.48,0,r*1.2,"#fffef1","#bafaff","#3bb2df"),1.7,"#165570");
    oval(x,a-.34*r,b-.45*r,.31*r,.18*r,"white",0,null,-.7);
  }
  star(x,3,0,6);
});

// 鞭炮以同一捲紅紙畫大小兩種，鬧鐘的火花留在引信末端。
const cracker = () => sprite("gun:cracker", 18, 36, x => {
  box(x,-7,-14,14,29,3,lg(x,-7,0,7,0,"#a5100b","#ff6241",RED,"#9d130c"),2.3);
  for (const y of [-11,8]) box(x,-6,y,12,3,0,GOLD);
  oval(x,0,-14,7,2.6,"#ffb434",1.8); oval(x,0,-14,4,1.4,INK);
  poly(x,[0,-6,4,0,0,6,-4,0],GOLD);
});
export const nadeS = () => sprite("gun:nade", 40, 40, x => {
  oval(x,0,13,15,5,cast);
  line(x,[0,1, [-6,-18,7,-10,7,-16]],3.5,INK);
  dot(x,7,-16,2.2,GOLD,1.4);
  for (const s of [-1,1]) put(x,cracker(),s*8,3,.73,s*.34);
  put(x,cracker(),0,3,.85);
  box(x,-13,2,26,5,2,brass(x,2,5),1.6);
});
export const bombS = lit => sprite(lit ? "gun:bomb:on" : "gun:bomb:off", 84, 84, x => {
  oval(x,0,27,36,12,cast);
  for (const s of [-1,1]) for (let i = 0; i < 3; i++) put(x,cracker(),s*(17+i*2),-12+i*16,1.13,-s*(1.03-i*.27));
  put(x,cracker(),0,19,1.1);
  const fuse = [0,-8, [-6,-37,10,-19,16,-31]];
  line(x,fuse,6,INK); line(x,fuse,2.5,"#f6bd50");
  for (const s of [-1,1]) {
    turn(x, s*16, -12, s*.67);
    box(x,-4,-10,8,17,3,INK); box(x,-11,-9,22,10,5,brass(x,-10,12),2.5);
    x.restore();
  }
  dot(x,0,5,22,"#803413",2.6); dot(x,0,2,22,brass(x,-20,44),2.8);
  dot(x,0,2,17.5,lit ? rg(x,0,0,1,19,"#ff8663","#fa2416","#b20f07") : MILK,2);
  const c = lit ? "#fffad1" : INK;
  turn(x,0,2);
  for (let i=0;i<12;i++) { x.rotate(TAU/12); line(x,[0,-15,0,i%3?-14:-12],i%3?1.5:2.5,c); }
  line(x,[-7,-5,0,0,6,-10],3,c); dot(x,0,0,3,lit?GOLD:RED,1.4);
  x.restore();
  if (lit) {
    dot(x,16,-29,12,rg(x,16,-29,1,12,"#fff9a0","#ffac18aa","#ff450000"));
    poly(x,[18,-40, [17,-33,28,-31,20,-24], [14,-19,9,-26,11,-33], 14,-30],GOLD,1.8,"#e5410f");
    star(x,16,-29,6,"white"); star(x,29,-32,4,GOLD); star(x,6,-34,3,GOLD);
  }
});
// 飄帶只在左邊，右邊留透明空間，讓旋轉軸對準角色。
export const capeS = tm => sprite("gun:cape:" + tm, 100, 60, x => {
  const c = TEAM[tm];
  for (const s of [-1,1]) {
    turn(x,-19,-s*3,s*.45);
    poly(x,[0,-5, [-14,-12,-19,-1,-28,-6], -24,1,-28,7, [-17,10,-11,1,0,6]],tube(x,-7,14,c),2.3);
    line(x,[-20,-3,-18,5],2,GOLD); x.restore();
  }
  poly(x,[-5,-23, 6,-20, [-8,-2,-2,15,6,21], -5,23, [-17,16,-20,9,-23,0], [-20,-13,-12,-17,-5,-23]],lg(x,0,-22,0,22,shade(c,.46),c,shade(c,-.24)),2.5);
  line(x,[-4,-19, [-15,-2,-11,13,-3,19]],2,MILK);
  turn(x,-19,0,.62); box(x,-7,-6,14,12,4,tube(x,-6,12,c),2.3); x.restore();
});

// 轉盤上的熱炒。瓷盤外沿留一圈青花。
function dish(k) {
  return sprite("gun:dish:" + k, 56, 50, x => {
    oval(x,1,5,25,20,cast);
    oval(x,0,2,24,20,"#b8bec5",2);
    oval(x,0,0,24,20,"#fffdf4",1.8);
    oval(x,0,0,20.6,16.7,null,1.6,"#387bab");
    oval(x,0,0,17,13,k===0?"#ae4a19":"#dfb269");
    if (k === 0) {
      turn(x,0,0,-.26);
      poly(x,[-9,0, -19,-6, -17,1,-19,7],"#dc7640",1.4);
      oval(x,3,0,14,7,tube(x,-7,14,"#e7b364"),1.5);
      dot(x,12,-1,2,INK);
      for (const a of [-6,0,6]) line(x,[a,-4,a-2,3],1.6,"#9b4d23");
      for (const i of [-1,1]) line(x,[-7,i*7,2,i*9,7,i*6],2.5,"#469637");
      x.restore();
    } else if (k === 1) {
      for (let i=0;i<5;i++) {
        turn(x,0,0,i*TAU/5);
        arc(x,0,-9,4,.1,4.8,6,"#a13915"); arc(x,0,-9,4,.1,4.8,4,"#ff713c");
        line(x,[-4,-10,-2,-9],1.7,MILK); x.restore();
      }
      dot(x,0,0,4,"#6ca539");
    } else {
      for (let i=0;i<17;i++) {
        const a = i*2.4, d = 13*Math.sqrt(i/17), X = Math.cos(a)*d, Y = Math.sin(a)*d*.76;
        oval(x,X,Y,6,3.5,["#8db533","#448043","#eda72f","#d84219"][i%4],1,"#674021",a);
        oval(x,X-1,Y-1,2,1,"#fff7ab88");
      }
    }
  });
}
function candle(x, X, Y) {
  turn(x,X,Y);
  oval(x,0,1,9,5,"#bf6816",1.8); oval(x,0,0,7,3,GOLD);
  box(x,-4,-16,8,17,2,lg(x,-4,0,4,0,"#de341b","#ff9561","#c71f10"),1.5);
  dot(x,0,-22,14,rg(x,0,-22,1,14,"#ffdd5bba","#ffbf1800"));
  poly(x,[1,-30, [0,-26,9,-20,1,-16], [-9,-16,-2,-26,1,-30]],GOLD,1.2,"#984513");
  oval(x,0,-20,2,4,"#fffbe6"); x.restore();
}
function table(tm, broken) {
  return sprite("gun:table:" + tm + broken, 170, 170, x => {
    const c = TEAM[tm], hem = broken ? "#967449" : GOLD;
    oval(x,2,20,82,64,cast);
    const skirt = shade(c,broken ? -.48 : -.41);
    oval(x,0,14,79,63,skirt,3.5);
    box(x,-79,-12,158,26,0,skirt);
    for (const X of [-79,79]) line(x,[X,-12,X,14],3.5);
    for (let i=-4;i<=4;i++) {
      const a = i*.33, X = Math.sin(a)*78, Y = Math.cos(a)*61;
      line(x,[X,Y-10,X,Y+10],3,"#240c0740");
      line(x,[X+4,Y-10,X+4,Y+8],2,"#fffef338");
    }
    oval(x,0,8,78,62,null,3,hem);
    oval(x,0,-12,79,66,rg(x,-18,-42,6,107,shade(c,.26),c,shade(c,-.28)),3.6);
    oval(x,0,-12,73,60,null,2.6,hem); oval(x,0,-12,65,53,null,1.2,hem);
    for (let i=0;i<24;i++) {
      const a=i*TAU/24; turn(x,69*Math.cos(a),-12+56*Math.sin(a),a);
      poly(x,[0,-6,2.4,0,0,6,-2.4,0],hem); x.restore();
    }
    if (broken) {
      const r = rng(116);
      oval(x,0,-12,78,65,rg(x,0,-12,24,75,"#140e0b","#362219","#281712cc","#28171211"));
      for (let i=0;i<52;i++) {
        const a = r()*TAU, d = r()*57;
        oval(x,d*Math.cos(a),-12+d*.82*Math.sin(a),6+r()*14,2+r()*5,"#1d100daa",0,null,a);
      }
      for (const [a,b,s] of [[-34,-17,.3],[27,-34,-.4],[21,19,.5]]) {
        turn(x,a,b,s); oval(x,0,4,22,13,cast);
        oval(x,0,0,22,13,steel(x,-14,28),2.3);
        oval(x,0,-3,11,6,"#aeb5b2",1.6,"#5a5148"); oval(x,0,-4,8,4,"#d2cfbf");
        line(x,[5,12,0,6,6,4,4,1],1.6); x.restore();
      }
      for (let i=0;i<24;i++) {
        const a=r()*TAU, d=r()*56;
        turn(x,d*Math.cos(a),-12+d*.78*Math.sin(a),a);
        poly(x,[0,0,6,-2,4,3],i%4?"#716358":"#ff7629"); x.restore();
      }
    } else {
      oval(x,0,-11,52,44,"#340d0940",2,"#ffdb7966");
      put(x,dish(2),0,-45,.77); put(x,dish(0),-29,-15,1.15,-.21);
      put(x,dish(1),26,-14,1); put(x,dish(2),1,18,.9);
      for (const s of [-1,1]) {
        candle(x,s*52,8);
        turn(x,s*35,19,s*.66);
        for (const a of [-2,2]) line(x,[a,-11,a,11],2.6,MILK);
        x.restore();
      }
    }
  },2);
}
export const baseS = tm => table(tm,false);
export const baseBrokenS = tm => table(tm,true);

// 牆頂的局部座標從左上角開始，正面接著畫在 h 到 h + 32。
function slab(x,w,h,top,front,r=6) {
  box(x,0,h-13,w,45,r,front,3.4);
  box(x,0,0,w,h,r,top,3.4);
  line(x,[r,3,w-r,3],2.6,"#ffffff59");
  line(x,[r,h-3,w-r,h-3],2.6,"#280d0626");
}
function feast(x,w,h) {
  slab(x,w,h,tube(x,0,h,"#dc2012"),lg(x,0,h,0,h+32,"#7f100b","#ba2015","#890f08"));
  for(let X=10; X<w; X+=20) {
    line(x,[X,h+3,X-3,h+28],4,"#6b100990");
    line(x,[X+4,h+3,X+7,h+27],3,"#ff816a50");
    poly(x,[X,h+11,X+4,h+17,X,h+22,X-4,h+17],"#efac3f");
  }
  line(x,[3,h+25,w-3,h+25],2,GOLD);
  box(x,7,7,w-14,h-14,4,null,2.3,"#ffd669");
  put(x,dish(1),34,36,.92); put(x,dish(0),100,35,1.24);
  put(x,dish(2),166,35,.95);
  for(const X of [66,134]) {
    oval(x,X+2,54,11,5,cast);
    put(x,bottleS(),X,30,.74,X < 100 ? .14 : -.14);
  }
}
function gas(x,w,h) {
  slab(x,w,h,"#43494a",steel(x,h,32));
  for(const X of [w*.25,w*.75]) {
    box(x,X-13,h+5,26,20,5,"#485458",1.8);
    for(const Y of [h+11,h+17]) line(x,[X-8,Y,X+8,Y],2.5,"#232a2b");
  }
  for(const Y of [h*.25,h*.75]) {
    turn(x,w/2,Y);
    oval(x,0,6,30,27,tube(x,-20,52,"#83949a"),2.5);
    oval(x,0,-3,30,26,rg(x,-9,-14,3,36,"#eff9f4","#a2b8be","#5e6a78"),2.5);
    oval(x,0,-2,21,18,null,2,"#637786");
    oval(x,0,-2,14,12,"#354145",3.5,"#cededf");
    box(x,-5,-10,10,15,3,brass(x,-10,15),1.6);
    line(x,[-9,-6,9,-6],7,INK); line(x,[-9,-6,9,-6],4,RED);
    dot(x,0,-6,3,GOLD,1);
    box(x,-11,13,22,10,2,MILK,1.2);
    line(x,[-8,18,8,18],3,RED);
    x.restore();
  }
}
function stone(x,w,h) {
  slab(x,w,h,steel(x,0,h),tube(x,h,32,"#81847d"));
  box(x,5,5,w-10,h-10,4,"#84877e",2,"#56524a");
  box(x,6,h+6,w-12,19,3,"#635f54",2);
  for(let X=w/2-18;X<w/2+20;X+=18) {
    turn(x,X,h+15); poly(x,[0,-7,7,0,0,7,-7,0],"#aaa28c",1.2);
    line(x,[-3,0,0,-3,3,0],1.5,"#ece0be"); x.restore();
  }
  turn(x,w/2,h/2);
  const shell = rg(x,-11,-25,1,52,"#f6e6bd","#c2b59d","#78796f");
  for(const s of [-1,1]) {
    if (w>h) {
      oval(x,s*34,5,16,21,shell,2.2,INK,s*-.55);
      arc(x,s*37,-1,8,-2,2.6,2,"#787369");
    }
    oval(x,s*(w/2-16),h/2-17,12,11,shell,2.3);
    for(const a of [-3,3]) line(x,[s*(w/2-16)+a,h/2-12,s*(w/2-16)+a,h/2-7],1.6,INK);
  }
  if(h>w) {
    oval(x,0,-20,23,23,shell,2.5);
    arc(x,0,-25,12,-3,2,4,"#716d5f"); x.translate(0,10);
  }
  oval(x,0,4,25,25,"#615f54",2);
  for(let i=0;i<10;i++) {
    const a = i*TAU/10, X = Math.cos(a)*24, Y = Math.sin(a)*21-4;
    dot(x,X,Y,8.7,tube(x,Y-9,18,"#979688"),1.9);
    arc(x,X,Y,4,a,a+4.5,2,"#555446");
  }
  oval(x,0,0,22,21,shell,2.2);
  for(const s of [-1,1]) {
    dot(x,s*11,-5,8,"#fff1cf",2);
    dot(x,s*9,-4,4.2,INK); dot(x,s*8,-6,1.6,"#fff");
    const brow = [s*3,-11,[s*11,-20,s*21,-13]];
    line(x,brow,7); line(x,brow,4,"#acaa98");
  }
  oval(x,0,12,15,9,"#541e13",2);
  for(const s of [-1,1]) poly(x,[s*11,7,s*8,15,s*5,7],MILK,1);
  dot(x,0,16,6,"#db3a20",1.6); star(x,0,16,4,GOLD);
  oval(x,0,3,10,5,"#6f716a",2);
  for(const s of [-1,1]) oval(x,s*4,4,2.6,1.8,INK);
  x.restore();
}
function scooters(x,w,h,i) {
  slab(x,w,h,"#465056","#3f4749");
  const n = Math.round(w/45), a = w/n;
  for(let j=0;j<n;j++) {
    const c = ["#e14029","#f1ede1","#1e9a99","#e8a733"][(i+j)%4];
    turn(x,(j+.5)*a,0); x.scale(a/45,h/76);
    box(x,-7,68,14,39,6,"#302728",2.8);
    for(let y=93;y<105;y+=5) line(x,[-4,y,0,y+2,4,y],1.5,"#726762");
    box(x,-16,57,32,37,9,tube(x,57,37,c),2.4);
    box(x,-11,82,22,10,2,MILK,1.5);
    line(x,[-6,87,6,87],2,"#807366");
    box(x,-13,74,26,7,3,"#fa301a",2); line(x,[-9,76,7,76],2,"#ffb065");
    box(x,-11,1,22,59,11,"#211a17",2);
    box(x,-17,5,34,28,9,tube(x,5,28,c),2.5);
    for(const s of [-1,1]) {
      line(x,[s*9,17,s*17,6],3); oval(x,s*17,5,4.5,4,"#c0e2e6",1.6);
      line(x,[s*10,20,s*20,23],5);
      oval(x,s*12,29,3.5,2.4,"#ffa718",1.3);
    }
    oval(x,0,15,9,6,"#fff9c6",2); oval(x,-2,13,5,2,"white");
    box(x,-16,39,32,35,12,tube(x,39,35,c),2.4);
    box(x,-12,34,24,35,10,tube(x,34,35,"#44352e"),2.6);
    for(let y=46;y<62;y+=5) line(x,[-8,y,8,y],1.5,"#26191294");
    x.restore();
  }
}
function truck(x,w,h) {
  slab(x,w,h,"#1c5baa",tube(x,h,32,"#16528c"));
  box(x,4,4,w-8,52,10,tube(x,4,52,"#267ed7"),2.5);
  box(x,9,9,w-18,26,7,lg(x,0,10,0,34,"#264558","#538a9b"),2.5);
  for(const X of [20,32]) poly(x,[X,30,X+15,11,X+22,11,X+7,30],"#a9eef94f");
  box(x,8,28,w-16,25,6,tube(x,28,25,"#2384df"),2.3);
  line(x,[13,33,w-14,33],2,"#a6e4ff");
  box(x,5,57,w-10,58,4,"#19344b",2);
  for(let j=0;j<4;j++) {
    turn(x,27+(j%2)*36,73+(j>>1)*26,(j%3-1)*.08);
    if(j===2 || j===1) {
      box(x,-16,-12,32,24,2,"#dd9c51",2);
      box(x,-4,-11,8,22,0,"#ffe0a4"); line(x,[-14,0,14,0],1.3,"#925b22");
    } else {
      box(x,-16,-12,32,24,2,"#bd2916",2);
      for(let a=-10;a<=10;a+=10) for(const b of [-5,5]) {
        dot(x,a,b,5,"#1a733e",1.2); dot(x,a-1,b-1,2.4,GOLD);
      }
    }
    x.restore();
  }
  for(const s of [-1,1]) line(x,[w/2+s*38,59,w/2-s*38,114],2.6,"#ffdb89");
  box(x,3,h+20,w-6,10,3,steel(x,h+20,10),2.5);
  for(const X of [7,w-24]) {
    box(x,X,h+5,17,10,2,RED,2); box(x,X+2,h+6,5,7,1,GOLD);
  }
  box(x,31,h+6,28,12,2,MILK,1.7); line(x,[38,h+12,52,h+12],2,"#887666");
}
function barrier(x,w,h) {
  slab(x,w,h,lg(x,0,0,w,0,"#948f82","#dbd4c4","#a59f94"),tube(x,h,32,"#8b857b"));
  box(x,12,3,w-24,h-6,4,"#8b8981",2.1);
  box(x,20,4,w-40,h-10,3,lg(x,20,0,w-20,0,"#f1ebda","#c6c1b6"),2);
  for (const X of [9,w-9]) for(const Y of [14,h/2,h-14]) dot(x,X,Y,3,"#645d53");
  for (const Y of [22,h-52]) {
    box(x,8,Y,w-16,30,2,"#39302a",2);
    for(let X=10;X<w-22;X+=18) poly(x,[X,Y+2,X+10,Y+2,X+18,Y+28,X+8,Y+28],GOLD);
    box(x,10,Y+4,w-20,4,0,"#ffffff66");
  }
  box(x,14,h+7,w-28,14,3,MILK,2);
  box(x,18,h+10,w-36,8,1,RED);
}
function counter(x,w,h) {
  slab(x,w,h,lg(x,0,0,w,h,"#dce8e9","#9fb2bc","#f3f8f8","#a5b9bf"),steel(x,h,32));
  const n = w>h?3:1;
  for(let i=0;i<n;i++) {
    const X = w/n*(i+.5);
    box(x,X-w/n/2+4,h+4,w/n-8,23,3,"#8b9ba4",1.8);
    box(x,X-12,h+8,24,6,2,"#374248",1.5);
    line(x,[X-9,h+9,X+9,h+9],1.6,"#f9ffff");
  }
  turn(x,w/2,h/2,w>h?0:Math.PI/2);
  const a = Math.max(w,h);
  box(x,-a/2+7,-26,51,52,8,"#768990",2.2);
  box(x,-a/2+10,-23,45,46,8,steel(x,-23,46),1.5,"#61747b");
  dot(x,31-a/2,5,8,"#455960",2,"#fff"); dot(x,31-a/2,5,4,"#223239");
  const tap = [31-a/2,-23,[45-a/2,-25,40-a/2,-8],32-a/2,-8];
  line(x,tap,8); line(x,tap,4.5,"#c4e6e8");
  turn(x,0,0,-.08);
  box(x,-25,-23,50,50,4,"#844722",2);
  box(x,-25,-26,50,49,4,tube(x,-26,49,"#e0a24e"),2);
  for(let a=-18;a<=18;a+=6) line(x,[-21,a,20,a-1],1,"#8d482347");
  for(let j=0;j<3;j++) oval(x,12+j*3,-13+j*7,5,4,"#9abd4d",1.3,"#245f38");
  turn(x,-4,0,.45); box(x,-4,1,7,20,2,"#913817",1.8);
  box(x,-4,-20,15,24,2,steel(x,-20,24),1.8); dot(x,6,-15,1.6,INK);
  x.restore(); x.restore();
  turn(x,a/2-32,0);
  dot(x,1,3,24,cast);
  for (const s of [-1,1]) box(x,-9,s*24-5,18,10,4,"#48372a",2);
  dot(x,0,0,23,"#384651",2.5); dot(x,0,-2,20,rg(x,-8,-13,1,30,"#ffffff","#a9bdc2","#70848e"),1.8);
  dot(x,0,-2,14,null,1.5,"#6b7f89"); arc(x,0,-2,16,3.5,4.8,3,"white");
  dot(x,0,-3,6,INK); dot(x,-1,-5,2,"#acb0ac");
  x.restore(); x.restore();
}
function steamers(x,w,h) {
  slab(x,w,h,"#82401c","#5a2b18");
  for (const X of [w*.25,w*.75]) {
    turn(x,X,h/2);
    for(const Y of [32,16,0]) {
      oval(x,0,Y,36,35,lg(x,-36,0,36,0,"#a94814","#f0ac42","#c5772a","#9c4314"),2.5);
      arc(x,0,Y,30,.55,2.6,1.6,"#8a461b");
      for(const s of [-1,1]) line(x,[s*11,Y+24,s*11,Y+32],2,"#f5c979");
    }
    dot(x,0,0,34,"#ffcb72",2); dot(x,0,0,28,"#b37026",2);
    if(X<w/2) {
      x.save(); dot(x,0,0,27,"#d99232"); x.clip(); x.rotate(.7);
      for(let j=-3;j<=3;j++) for(let i=-3;i<=3;i++) {
        const v=(j+i)%2;
        box(x,i*9-(v?4:8),j*9-(v?8:4),v?8:16,v?16:8,1,v?"#ffda83":"#edaf51",1,"#97632b");
      }
      x.restore(); box(x,-12,-5,24,10,4,"#a9561c",2); box(x,-11,-7,22,7,3,"#ffce76",1.5);
    } else {
      for(const [a,b] of [[-11,-11],[11,-11],[-11,11],[11,11],[0,0]]) {
        dot(x,a,b,10,rg(x,a-3,b-4,1,12,"#fffef5","#ffedbf","#ce9463"),1.5,"#80471c");
        for(let i=0;i<5;i++) {
          turn(x,a,b-2,i*TAU/5); line(x,[0,0,1,4],1.4,"#ce9463"); x.restore();
        }
        dot(x,a,b-2,1.4,RED);
      }
    }
    x.restore();
  }
}
function rice(x,w,h) {
  slab(x,w,h,"#98703e",tube(x,h,32,"#be8d51"));
  for(const Y of [h+22,h+7]) {
    box(x,1,Y-10,w-2,19,8,tube(x,Y-10,19,"#ebc885"),2.2);
    for(const X of [13,w-16]) line(x,[X,Y-8,X+2,Y+8],4,"#bd3d23");
    line(x,[23,Y+3,w-22,Y+3],1.4,"#be905b");
  }
  for(const X of [w*.26,w*.74]) {
    turn(x,X,h/2,X < w/2 ? .04 : -.05);
    const a = h/2-3;
    poly(x,[-16,-a,0,-a+3,16,-a,13,-a+8,[19,0,13,a-8],16,a,[0,a-4,-16,a],-13,a-8,[-19,0,-13,-a+8]],lg(x,-16,0,16,0,"#b5844b","#fff4cf","#efd69d","#ae7641"),2.2);
    for(const s of [-1,1]) {
      line(x,[-12,s*(a-8),0,s*(a-7),12,s*(a-8)],3,"#c64423");
      line(x,[-9,s*(a-10),-6,s*(a-13)],1.4,"#9c7850");
    }
    dot(x,0,0,11,"#fff5d9",1.6,"#bd3d23"); txt(x,"米",0,1,16,"#ac2610",{w:900});
    x.restore();
  }
}
const walls = { r:feast, g:gas, l:stone, m:scooters, v:truck, k:barrier, h:counter, d:steamers, s:rice };
export function gunWall([, , w, h, k], i = 0) {
  const variant = k === "m" ? i % 4 : 0;
  return sprite("gun:wall:" + k + w + "x" + h + ":" + variant, w+28, h+72, x => {
    x.translate(-w/2, -h/2+8);
    box(x,-4,14,w+16,h+11,13,"#16080032");
    box(x,-2,7,w+9,h+7,9,cast);
    x.translate(0,-32);
    walls[k](x,w,h,variant);
  },2);
}

// 地面只在第一次進圖時鋪。先做大塊明暗，最後才灑細屑，讓彈道比地紋亮。
function tiles(x,r,kitchen) {
  const h = kitchen ? 50 : 75, w = kitchen ? 50 : 150;
  box(x,0,0,1500,1500,0,kitchen?"#77958d":"#99836a");
  for(let j=0;j<1500/h;j++) for(let i=0;i<1500/w+1;i++) {
    const X = i*w-(kitchen?0:j%2*w/2), Y = j*h, tint = (i+j)%2;
    const c = kitchen ? (tint?"#a1c2ae":"#c3d0b9") : "#c3ad92";
    box(x,X+1,Y+1,w-2,h-2,3,shade(c,(r()-.5)*(kitchen ? .06 : .13)));
    box(x,X+2,Y+2,w-4,3,1,"#fff9e830");
    box(x,X+3,Y+h-5,w-6,3,1,"#573b2112");
    if(r()<.14) line(x,[X+4,Y+5,X+w*.32,Y+6,X+w*.39,Y+13],1.8,"#3e282215");
  }
}
// 龍戲珠。回紋與龍身共用石材色，中央不鋪實色徽章。
function dragon(x) {
  turn(x,750,750);
  const c = "#987658", b = "#d4bc99";
  dot(x,0,0,240,"#ad8b68",6,c);
  dot(x,0,0,230,b,3,b); dot(x,0,0,196,"#c2a483",5,c);
  dot(x,0,0,186,b,2,c);
  for(let i=0;i<40;i++) {
    x.rotate(TAU/40);
    line(x,[-13,-204,-13,-223,10,-223,10,-211,-4,-211,-4,-216],4,c);
  }
  // 外側盤尾、腹甲、背鰭
  const body = [-70,-64, [-163,-3,-77,142,54,121], [146,104,179,10,128,-73]];
  line(x,body,59,c); line(x,body,48,b); line(x,body,33,c);
  for(let i=0;i<14;i++) {
    turn(x,18,2, -.5+i*.19);
    poly(x,[-13,135, [-3,157,16,163], 9,135],c);
    x.restore();
  }
  // 順著兩段貝茲曲線的切線刻鱗片。
  for (let j=0;j<2;j++) {
    const [a,d] = j ? body[2].slice(4) : body;
    const [e,f,g,h,u,v] = body[j+2];
    for(let i=1;i<=10;i++) {
      const t=i/10,s=1-t;
      const X=s*s*a+2*s*t*e+t*t*g, Y=s*s*d+2*s*t*f+t*t*h;
      const dx=s*s*e+2*s*t*g+t*t*u-X, dy=s*s*f+2*s*t*h+t*t*v-Y;
      turn(x,X+t*dx,Y+t*dy,Math.atan2(dy,dx));
      line(x,[-4,-15,[6,0,-4,15]],3.6,b);
      x.restore();
    }
  }
  poly(x,[104,-65, [116,-111,55,-116,62,-164], [76,-141,104,-145,124,-116], 122,-142, [155,-117,160,-79,145,-48]],c);
  line(x,[134,-59,[139,-102,101,-128]],5,b);
  // 鬃毛、鹿角、龍吻
  poly(x,[-49,-113, [-91,-106,-113,-128,-131,-107], -106,-95, [-145,-88,-157,-68,-159,-53], -119,-66, [-150,-41,-157,-16,-153,3], -115,-19,-132,16, [-85,2,-85,-30,-33,-35]],c);
  line(x,[-111,-75,[-78,-89,-55,-67]],5,b);
  line(x,[-135,-33,[-98,-65,-74,-58]],5,b);
  for(const p of [[-46,-87,[-38,-135,-99,-125,-84,-153]],[-48,-121,-41,-145],[-26,-98,[-1,-125,-29,-147,6,-163]],[ -10,-133,13,-144]]) line(x,p,10,c);
  poly(x,[-76,-74,[-51,-120,-7,-106], 12,-83, [60,-98,58,-71], 48,-50, 10,-48, -4,-34, 29,-25, 41,-33, [42,-6,13,-11], -21,-16,-48,-32, -62,-7,-61,-37,-91,-27],c);
  poly(x,[-12,-54, 4,-65, 46,-60, 29,-42, 26,-55, 13,-54, 5,-40, 4,-51],b);
  oval(x,39,-77,7,4,b,0,null,-.42);
  oval(x,-22,-78,16,12,b); dot(x,-16,-78,7,"#7e5b42"); dot(x,-14,-81,2.7,b);
  line(x,[-56,-101,[-33,-99,-7,-87]],5,b);
  line(x,[-47,-87,[-41,-75,-34,-68]],4,b);
  line(x,[-56,-60,[-40,-65,-25,-52]],5,b);
  line(x,[39,-66,[106,-67,53,-142,98,-105]],5,c);
  line(x,[3,-18,[-17,45,-64,-11,-72,46]],6,c);
  dot(x,52,38,30,null,6,c); arc(x,52,38,19,3,5.3,6,c);
  line(x,[26,54,[0,53,3,90,-29,61]],5,c);
  line(x,[74,17,[98,1,77,-16,108,-22]],5,c);
  line(x,[63,9,[76,-4,61,-17,81,-27]],4,c);
  x.restore();
}
function temple(x,r) {
  tiles(x,r,false);
  for(const Y of [0,1000]) {
    box(x,625,Y,250,500,0,"#65211644");
    box(x,628,Y,244,500,0,lg(x,628,0,872,0,"#a04933","#bc6045","#ac4e39"));
    for(const X of [642,858]) {
      line(x,[X-7,Y,X-7,Y+500],2,"#e5b176"); line(x,[X+7,Y,X+7,Y+500],2,"#e5b176");
      for(let j=12;j<500;j+=24) poly(x,[X,Y+j-9,X+5,Y+j,X,Y+j+9,X-5,Y+j],"#dda566");
    }
    for(let j=0;j<85;j++) line(x,[654,Y+j*6,845,Y+j*6],1,"#5e130b12");
  }
  dragon(x);
  for(const Y of [0,1500]) {
    turn(x,750,Y,Y?Math.PI:0);
    for(const s of [-1,1]) {
      x.save(); x.scale(s,1);
      line(x,[145,0,[395,132,756,33]],5,"#46221135");
      for(let i=0;i<5;i++) {
        const X=230+i*119, t=(X-145)/611;
        turn(x,X,8+264*(1-t)*t+33*t*t,.2);
        const c="#34150528";
        box(x,-13,-5,26,11,3,c); oval(x,0,32,34,30,c);
        box(x,-13,61,26,9,2,c); box(x,-4,70,8,25,2,c);
        x.restore();
      }
      x.restore();
    }
    x.restore();
  }
  for(let j=0;j<32;j++) {
    const X = r()*1500, Y = r()*1500;
    oval(x,X,Y,52,26,"#76553c10",0,null,r()*3);
    for(let i=0;i<16;i++) {
      turn(x,X+(r()-.5)*151,Y+(r()-.5)*110,r()*TAU);
      box(x,0,0,2+r()*6,2.8,1,["#bf221491","#65453472","#ffdc8380","#6c462a55"][i%4]);
      x.restore();
    }
  }
}
function spill(x,X,Y,w,h,c,reflection=false) {
  turn(x,X,Y); x.beginPath();
  for(let i=0;i<=64;i++) {
    const a=i*TAU/64, d=1+.11*Math.sin(3*a+X)+.1*Math.cos(5*a+Y)+.04*Math.cos(9*a+X);
    x.lineTo(Math.cos(a)*w*d,Math.sin(a)*h*d);
  }
  x.closePath(); paint(x,c,2.3,reflection?"#9ac9d449":"#38231315");
  x.clip();
  if(reflection) {
    const r=rng(X), palette = [["#fe6142","#ffb43d","#f6985c"],["#32c9cc","#adeadd","#ffa634"],["#fabe54","#ef603a","#ffdf90"]][X%3];
    for(let i=0;i<5;i++) {
      const a=(i-2)*w*.38, col=palette[i%3];
      box(x,a-w*.3,-h,w*.6,h*2,0,lg(x,a-w*.3,0,a+w*.3,0,col+"00",col+"36",col+"00"));
      for(let j=0;j<23;j++) {
        const y=(r()-.5)*h*2;
        box(x,a+(r()-.5)*22-w*.07,y,w*(.04+r()*.22),1+r()*3,1,col+"58");
      }
    }
  }
  for(let i=0;i<4;i++) box(x,w*(i*.23-.72),h*(i%2*.9-.4)+i*3,w*.3,2,1,"#e3ffff49");
  x.restore();
}
function street(x,r) {
  box(x,0,0,1500,1500,0,rg(x,750,655,90,1100,"#515960","#383e42"));
  for(let i=0;i<18;i++) spill(x,r()*1500,r()*1500,26+r()*60,17+r()*30,"#16181832");
  for(const Y of [0,1500]) {
    turn(x,750,Y,Y?Math.PI:0);
    for(const s of [-1,1]) {
      x.save(); x.scale(s,1);
      for(const X of [158,346,534,722]) line(x,[X,42,X,355,X-41,355],8,"#fdf9e24a");
      for(const X of [252,440,628]) {
        box(x,X-52,76,104,19,5,"#14171a57");
        box(x,X-52,73,104,13,4,"#84867573");
        for(const a of [-38,20]) box(x,X+a,74,18,11,1,"#ddbc6575");
      }
      line(x,[158,42,722,42],8,"#fdf9e24a");
      x.setLineDash([42,34]); line(x,[132,0,132,404,740,404],6,"#f3bb435c"); x.setLineDash([]);
      line(x,[0,491,420,491,420,648,0,648],8,"#fdf9e240");
      for(let i=0;i<4;i++) line(x,[20+82*i,604,65+82*i,539],12,"#ffdb702e");
      x.restore();
    }
    poly(x,[-14,139,14,139,14,263,51,263,0,336,-51,263,-14,263],"#ffffe945");
    x.restore();
  }
  for(const [a,b] of [[136,343],[1364,1157],[548,814],[952,686]]) {
    turn(x,a,b,.25);
    dot(x,0,0,48,"#303638",4,"#74797a"); dot(x,0,0,41,"#464c4d",3,"#252d2e");
    for(let j=-3;j<=3;j++) for(let i=-3;i<=3;i++) if(i*i+j*j<12) {
      turn(x,i*10,j*10,(i+j)%2?0:1.57); box(x,-1,-3,4,8,2,"#303434"); x.restore();
    }
    x.restore();
  }
  for(const [a,b,w,h] of [[508,134,128,72],[1193,406,164,74],[171,987,134,91],[933,1300,152,88],[729,802,107,53],[1355,84,144,75],[339,1390,152,81]]) {
    spill(x,a,b,w,h,"#224455a0",true); spill(x,a-w*.74,b+h,24,9,"#29465377");
  }
  for(const [X,Y,c] of [[0,410,"#ff8d3d"],[1490,1140,"#ffa634"],[1300,0,"#39c9c1"],[170,1460,"#40baba"]])
    dot(x,X,Y,380,rg(x,X,Y,0,380,c+"35",c+"00"));
}
function kitchen(x,r) {
  tiles(x,r,true);
  for(const Y of [155,1345]) {
    box(x,0,Y-24,1500,48,0,"#81918d",3,"#657a71");
    for(let i=0;i<15;i++) {
      const X=i*100;
      box(x,X+1,Y-21,98,42,3,steel(x,Y-21,42),2,"#6c8680");
      for(let j=0;j<8;j++) box(x,X+6+j*12,Y-16,5,32,2,"#566761");
    }
    box(x,0,Y-24,1500,48,0,"#8da89966");
  }
  for(const [X,Y,a] of [[370,446,1.57],[1130,446,1.57],[370,1054,1.57],[1130,1054,1.57],[750,362,0],[750,1138,0]]) {
    turn(x,X,Y,a); box(x,-118,-50,236,100,9,"#668b7d",3,"#507267");
    box(x,-112,-44,224,88,5,null,2,"#a3b8a2");
    for(let i=-6;i<=6;i++) for(let j=-2;j<=2;j++) {
      box(x,i*16-5,j*16-5,10,10,4,"#88a398"); box(x,i*16-5,j*16-4,10,9,4,"#547568");
    }
    x.restore();
  }
  for(let i=0;i<36;i++) {
    const a=r()*1500,b=r()*1500,c=i%3?"#3e958e35":"#b7852936";
    spill(x,a,b,40+r()*66,18+r()*43,c);
    oval(x,a+48,b+39,9,5,c); oval(x,a+71,b+45,5,4,c);
  }
  for(let i=0;i<45;i++) {
    const a=r()*1500,b=r()*1500;
    line(x,[a,b,a+90,b-70],3+r()*12,"#fffffa19");
  }
}
export function gunFloor(map = 0) {
  return sprite("gun:floor:" + map,1620,1620,x => {
    const r = rng(859+map), rim = ["#702e1c","#252422","#33574d"][map];
    x.translate(-750,-750);
    box(x,-60,-60,1620,1620,0,rim);
    x.save(); rr(x,0,0,1500,1500,0); x.clip();
    [temple,street,kitchen][map](x,r);
    for(let i=0;i<(map===1?13000:3900);i++) {
      x.fillStyle=r()<.5?"#fffbe028":"#190d0621";
      x.fillRect(r()*1500,r()*1500,1+r()*3,1+r()*2);
    }
    box(x,0,0,1500,1500,0,rg(x,750,750,495,1100,"#18090600","#18090618","#18090677"));
    x.restore();
    box(x,-6,-6,1512,1512,0,null,12,"#16090575");
    box(x,-20,-20,1540,1540,0,null,7,["#e0983d","#f1b93c","#cadbcc"][map]);
    box(x,-42,-42,1584,1584,0,null,30,"#150b0745");
  },.8);
}
