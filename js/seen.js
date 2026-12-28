import { neighbor, linkState, bonus } from "../shared/together.js";
import { clamp, ell, rr, BODY, put } from "./fx.js";
import { sfx, buzz } from "./audio.js";

const gold = "#ffcf33", paper = "#fff4d9", red = "#a92114";

// 每局只解碼一次，無 WebGL 時沿用大廳的個人肖像。
export function portraits(c) {
  const faces = new Map();
  function get(id) {
    if (!faces.has(id)) {
      const img = new Image();
      faces.set(id, null);
      img.onload = () => {
        if (!faces.has(id)) return;
        const tile = document.createElement("canvas");
        tile.width = tile.height = 176;
        tile.getContext("2d").drawImage(img, 0, 0, 176, 176);
        faces.set(id, tile);
      };
      img.src = c.pic(c.P(id)?.av);
    }
    return faces.get(id);
  }
  get.clear = () => {
    for (const tile of faces.values()) if (tile) tile.width = 0;
    faces.clear();
  };
  return get;
}

export function highlight(k, g, name) {
  let best, n = 0;
  for (const id of g.ids) if (g.joins?.[id] > n) { best = id; n = g.joins[id]; }
  if (best == null) return "";
  const a = name(neighbor(g, best, -1)), b = name(best);
  return {
    roach: `${a}放了 ${n} 隻蟑螂去找${b}！`,
    catch: `${a}漏接的 ${n} 顆毛豆滾到${b}那桌！`,
    run: `${a}扶了${b} ${n} 把，第三跳有靠山！`,
    stack: `${b}的蒸籠，${a}幫忙補了 ${n} 次！`,
    tray: `${a}替${b}擋了 ${n} 次撞擊，每次卸掉一半力道！`,
    order: `${a}偷偷指了 ${n} 道菜給${b}！`,
    rush: `${a}和${b}一起闖過 ${n} 關，${b}多拿 ${n * bonus(k)} 分！`,
    bang: `${a}起頭、${b}收尾，合拍 ${n} 次讓${b}多拿 ${n * bonus(k)} 分！`
  }[k];
}

// 只在本機保留畫面座標，配對可能比自己按下還晚到。
export function connectTable(e, key) {
  const before = neighbor(e.g, e.me, -1), after = neighbor(e.g, e.me, 1);
  const state = linkState(key, e.g, e.me), active = [], targets = [];
  let joined = state.paired();
  for (const id of [before, after, e.me]) e.face(id);
  function show(out, target) {
    const id = out ? after : before;
    active.push({ id, out, target, start: performance.now(), name: e.c.raw(id) });
    sfx("relay", key, out);
    buzz("relay" + key);
  }
  function check() {
    if (!bonus(key)) return;
    const both = state.paired();
    let fresh = both & ~joined;
    joined = both;
    while (fresh) {
      const bit = fresh & -fresh;
      show(false, targets[31 - Math.clz32(bit)]);
      fresh ^= bit;
    }
  }
  e.link = {
    packet: state.packet, from: e.c.raw(before),
    send(i, target) {
      if (!state.send(i)) return;
      const p = e.c.P(after);
      if (p?.on && !p.off && !(after in e.g.v)) show(true, target);
    },
    match(i, target) {
      targets[i] = target;
      state.match(i);
      check();
    },
    use(target) {
      if (!state.use()) return false;
      show(false, target);
      return true;
    },
    draw(x, W, H) {
      if (!active.length) return;
      const now = performance.now();
      for (let i = active.length - 1; i >= 0; i--) {
        const v = active[i], t = (now - v.start) / (v.out ? 600 : 790);
        if (t >= 1) { active.splice(i, 1); continue; }
        x.save();
        x.globalAlpha = Math.min(1, (1 - t) * 5);
        if (key !== "roach" && key !== "tray" || !active.slice(i+1).some(q => q.out === v.out))
          paint(x, W, H, e, key, v, e.fx.calm ? .48 : t);
        x.restore();
      }
    }
  };
  return e.sess.on("links", m => { state.receive(m.seed, m.links); check(); });
}

function disk(x, a, b, r, color) {
  ell(x, a, b, r, r); x.fillStyle = color; x.fill();
}
function stroke(x, color, width) {
  x.lineCap = x.lineJoin = "round"; x.strokeStyle = color; x.lineWidth = width; x.stroke();
}
function face(x, img, a, b, r) {
  disk(x, a, b, r + 3, gold);
  disk(x, a, b, r, paper);
  x.save(); x.clip();
  if (img) x.drawImage(img, a - r, b - r, 2*r, 2*r);
  x.restore();
}
function palm(x, a, b, dir, angle, point = false) {
  x.save(); x.translate(a, b); x.scale(dir, 1); x.rotate(angle);
  const skin = "#ffcb92";
  rr(x,-30,-9,25,19,5); x.fillStyle = red; x.fill();
  x.fillStyle = gold; x.fillRect(-14,-9,5,19);
  x.beginPath(); x.moveTo(-8,7); x.lineTo(-8,-7); x.lineTo(1,-16);
  x.quadraticCurveTo(8,-18,5,-10); x.lineTo(1,-6);
  for (let i=0; i<4; i++) {
    const y = -7+i*5, tip = point ? i ? 10 : 29 : [19,23,21,16][i];
    x.lineTo(tip,y); x.quadraticCurveTo(tip+5,y+2.5,tip,y+5); x.lineTo(9,y+5);
  }
  x.quadraticCurveTo(0,14,-8,7); x.fillStyle=skin; x.fill(); stroke(x,"#9d451b",1.6);
  x.restore();
}
function glint(x, a, b) {
  for (const d of [-1,0,1]) {
    x.beginPath(); x.moveTo(a+d*9,b-13); x.lineTo(a+d*16,b-23+Math.abs(d)*5); stroke(x,gold,4);
  }
}
function paint(x, W, H, e, key, v, t) {
  const img = e.face(v.id), p = Math.min(1,t*3), reach = 1-(1-p)**3;
  const tag = (a,b,r=23) => {
    x.font = "900 17px " + BODY; x.textAlign = "center"; x.textBaseline = "middle";
    const w = Math.min(120,Math.max(50,x.measureText(v.name).width+16));
    a = clamp(a,w/2+4,W-w/2-4); b = clamp(b,r+5,H-r-30);
    face(x,img,a,b,r);
    rr(x,a-w/2,b+r-3,w,24,8); x.fillStyle=key==="roach"?red:"#642213"; x.fill();
    x.fillStyle=paper; x.fillText(v.name,a,b+r+10,w-10);
  };
  const q = typeof v.target === "function" ? v.target() : v.target;
  if (key === "tray") {
    const wide = W >= H*1.35, k = Math.min(W/(wide?760:420),H/(wide?404:690),1.85);
    const side = (W/2-202*k)/2;
    const a = wide ? v.out ? W-side : side : W*(v.out ? .74 : .26), b = wide ? H*.86 : H-64;
    const width = Math.min(154,wide ? side*2-8 : W*.46);
    rr(x,a-width/2,b-15,width,30,10); x.fillStyle="#582514"; x.fill();
    face(x,img,a-width/2+16,b,11);
    x.font = "900 15px " + BODY; x.textAlign="center"; x.textBaseline="middle"; x.fillStyle=paper;
    x.fillText(v.name,a+6,b,width-56);
    const dir = v.out ? 1 : -1, tip = a+width/2-14;
    x.beginPath(); x.moveTo(tip-5*dir,b-6); x.lineTo(tip+2*dir,b); x.lineTo(tip-5*dir,b+6); stroke(x,gold,3);
    if (v.out) return;
  }
  if (v.out) {
    const dir = q?.side === 0 ? -1 : 1;
    const y = key === "roach" || key === "catch" || key === "order" ? H-53 : key === "bang" ? H*.52 :
      key === "rush" ? H*.69 : key === "run" ? H-59 : H*.27;
    const edge = dir === 1 ? W : 0, a = edge-dir*58;
    tag(a,y,19);
    x.save();
    x.translate(edge-dir*(153-54*t),y);
    x.scale(dir,1);
    for (const d of [-38,-26]) {
      x.beginPath(); x.moveTo(d,-7); x.lineTo(d+7,0); x.lineTo(d,7); stroke(x,red,7); stroke(x,gold,4);
    }
    if (q?.sprite) put(x,q.sprite,0,0,q.sprite.W > 100 ? .36 : .69,key==="catch"?t*6:0);
    else if (key === "stack") {
      rr(x,-18,-11,36,22,5); x.fillStyle="#edb356"; x.fill();
      for (const y of [-7,5]) { x.fillStyle="#9c5221"; x.fillRect(-17,y,34,3); }
    }
    else palm(x,-5,0,1,-.25,key==="order");
    x.restore();
    return;
  }
  if (key === "roach" || key === "catch") {
    if (!q) return;
    const a = clamp(q.x,36,W-36), b = clamp(q.y,10,H-20);
    const by = key === "catch" ? Math.max(128,b+64) : b-83;
    x.beginPath(); x.moveTo(a,b); x.lineTo(a,by); stroke(x,gold,3);
    tag(a,by); return;
  }
  if (key === "rush") {
    const a = W/2, b = W>H ? H*.2 : H*.36, gap = 78-21*reach;
    tag(a-gap,b); face(x,e.face(e.me),a+gap,b,23);
    for (const d of [-1,1]) palm(x,a+d*(12+26*(1-reach)),b+2,-d,-1.24);
    if (reach>.9) glint(x,a,b-15);
    return;
  }
  if (key === "bang") {
    const a = W/2, b = H*.52, u = q || {x:a,y:H*.8};
    const left = u.x < a ? W-50 : 50;
    x.beginPath(); x.moveTo(left,b+37); x.quadraticCurveTo(a,b-12,u.x,u.y);
    stroke(x,"#ffad2880",9); stroke(x,paper,2);
    const f = 1-t;
    disk(x,f*f*left+2*f*t*a+t*t*u.x,f*f*(b+37)+2*f*t*(b-12)+t*t*u.y,6,gold);
    tag(left,b-30);
    if (q?.bowl) put(x,q.bowl,left,b+40,.48);
    return;
  }
  if (key === "run") {
    const a = W*.28-56-20*(1-reach), b = clamp((q?.y ?? H*.74)-42,85,H-60);
    tag(W-65, H-62,20); palm(x,a+30,b+7,1,-.6); glint(x,a+44,b-5);
    return;
  }
  if (key === "tray") {
    const a = W/2-q.dx*q.r, b = H*(W >= H*1.35 ? .5 : .49)-q.dy*q.r*.91;
    x.save(); x.translate(a,b); x.rotate(Math.atan2(q.dy,q.dx));
    x.beginPath(); x.arc(45,0,45+16*(1-reach),2.26,4.02); stroke(x,gold,7);
    palm(x,-12-18*(1-reach),6,1,-1.46); x.restore();
    return;
  }
  if (key === "order") {
    if (!q.current) return;
    const dir = q.x > W/2 ? 1 : -1;
    const a = q.x + dir * (q.w*.34 + 16*(1-reach));
    palm(x,a,q.y,-dir,-.2,true);
    tag(a,q.y-62,21);
    return;
  }
  const dir = q.x > W/2 ? 1 : -1;
  const b = q.y, a = q.x + dir * (q.w/2-8);
  const hand = clamp(a+dir*(25+28*(1-reach)),32,W-32);
  rr(x,hand-dir*23-9,b-13,18,26,4); x.fillStyle=gold; x.fill();
  stroke(x,"#ae5720",2); glint(x,a,b-5);
  palm(x,hand,b,-dir,-.14);
  tag(hand,b+46);
}

// 只留本機這一局看過的事件，換手機或漏收時不補猜。
const moments = new WeakMap();
export function remember(c, text) {
  const { sess, g, me, S } = c;
  let r = moments.get(sess);
  if (!r || r.seed !== g.seed || r.kind !== S.game) {
    r = { seed:g.seed, kind:S.game, by:new Map() };
    moments.set(sess, r);
  }
  r.by.set(me, text);
}

export function ownMoment(c) {
  const r = moments.get(c.sess);
  return r?.kind === c.S.game && r.seed === c.g.seed ? r.by.get(c.me) : "";
}

export function replayLine(c) {
  const { sess, g, S, me } = c;
  if (g.void || !Array.isArray(g.lose) || !g.lose.length) return "";
  if (!["timer","seat","tag","floor"].includes(S.game) && moments.get(sess)?.kind !== S.game) return "";
  const r = moments.get(sess), ids = c.local ? g.lose : g.lose.includes(me) ? [me] : [];
  const lines = [];
  for (const id of ids) {
    const row = g.tab?.find(q => q?.id === id);
    let text = r && r.seed === g.seed && r.kind === S.game && r.by.get(id);
    if (S.game === "timer") {
      const entry = g.tab?.find(q => q[0] === id);
      if (entry && Number.isFinite(entry[1])) {
        const d = entry[1] - g.goal;
        text = "第 " + ((g.rd || 0)+1) + " 回合" + (!entry[1] ? "記為 0 秒" : !d ? "正好命中" :
          (d < 0 ? "早了 " : "晚了 ") + (Math.abs(d)/100).toFixed(2) + " 秒");
      }
    }
    if (S.game === "seat" && row?.rd && row.rd !== 99) text = "第 " + row.rd + " 輪沒搶到板凳";
    if (!text && S.game === "tag" && row?.hp === 0 && row.time) text = "累計拿了 " + row.time + " 秒，最後鞭炮在手上炸開";
    if (!text && S.game === "floor" && row?.out) text = "在 " + row.out.toFixed(1) + " 秒踩空出局";
    if (text) lines.push((c.local ? c.raw(id) + " " : "你") + text + "。");
  }
  return lines.join(" ");
}

export function watchHits(c, m) {
  const { me, S, raw } = c;
  if (m.k !== S.game || !m.e?.length || c.over || m.r != null && m.r !== c.g.r) return;
  for (const v of m.e) {
    const [event, id, by] = v, mine = id === me;
    let text;
    switch (m.k) {
      case "gun": case "brawl":
        if (mine && event === "ko") text = by ? "最後被" + raw(by) + "放倒" : v[4] === 8 ? "被大鞭炮炸飛" : "";
        break;
      case "tag":
        if (mine && event === "boom" && Number.isFinite(m.l)) text = "在倒數 " + Math.ceil(m.l) + " 秒時被鞭炮炸到";
        break;
      case "tank":
        if (mine && event === "hit" && v[4] !== "guard") text = "第 " + m.rd + " 回合" +
          (v[4] === "fire" ? "被火燒到" : by === me ? "炸到自己" : "被" + raw(by) + "擊破");
        break;
      case "floor":
        if (event === "hit" && v[4] === me) text = "第 " + m.rd + " 局被" + raw(id) + "推了一把";
        if (mine && event === "out") {
          const prior = ownMoment(c);
          const round = "第 " + m.rd + " 局";
          text = (prior && prior.startsWith(round) ? prior + "，" : round) + "掉出底層";
        }
        break;
      case "splash":
        if (mine && event === "out") text = "第 " + m.rd + " 局" + (v[4] && v[4] !== me ? "被" + raw(v[4]) + "淘汰" : "出局");
        break;
      case "dodge":
        if (event === "hit" && by === me) text = v[6] === "catch" ? "的球被" + raw(id) + "接住" : "被" + raw(v[4]) + "的球打中";
        break;
      case "snake":
        if (mine && event === "die" && Number.isFinite(m.tm)) text = "在 " + m.tm.toFixed(1) + " 秒" + (v[5] ? "被煮熟" : by === "pot" ? "撞到鍋邊" : "撞上" + raw(by));
        break;
    }
    if (text) remember(c, text);
  }
}
