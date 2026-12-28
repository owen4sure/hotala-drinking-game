// 喊菜：你手上的單，要用的東西多半在別人的檯子上，只能用喊的。伺服器出單、算時間，手機只回報按了什麼
export const LEN = 75, FIN = 3, FIRE = [20, 41, 60], FLEN = 5, PER = 13;
const B = "蒜泥白肉 蒜苗臘肉 三杯雞 三杯中卷 宮保雞丁 宮保皮蛋 麻婆豆腐 老皮嫩肉 炒水蓮 炒山蘇 炒海瓜子 蔥爆牛肉 蔥爆羊肉 客家小炒 鳳梨蝦球 鹹酥蝦 鹹蛋苦瓜 薑絲大腸 五更腸旺 炸豆腐 花枝丸 烤香腸 菜脯蛋 豆乳雞 椒麻雞 塔香茄子 糖醋排骨 糖醋魚片 沙茶牛肉 苦茶麵線 白斬雞 滷肉飯 蛤蜊湯 魚頭鍋".split(" ").map(n => ["b", n, `來一盤${n}`]);
const J = [["洗碗", "快去洗碗"], ["趕蒼蠅", "快趕蒼蠅"], ["擦桌子", "桌子擦一下"], ["餵店貓", "店貓餵一下"], ["搖鈴", "搖一下鈴"], ["倒廚餘", "廚餘倒一下"], ["磨菜刀", "菜刀磨一磨"], ["追奧客", "奧客沒付錢，追"], ["搬啤酒", "啤酒搬一箱"], ["招呼客人", "客人來了，招呼"]].map(a => ["b", ...a]);
const S = "抽油煙機 冷氣 電風扇 招牌燈 水龍頭 電視 卡拉OK 捕蚊燈 電鍋 烤箱 製冰機 熱水器 收音機 洗碗機 跑馬燈 監視器 霓虹燈 冰箱燈 鐵捲門 廚房後門".split(" ").map(n => ["s", n]);
const D = "辣度 大火爐 小火爐 炸鍋油溫 湯鍋火力 米酒 蒜頭 九層塔 音樂音量 冷氣風速 老闆脾氣 冰塊 鹽巴 白醋 薑絲 蔥花 燈光 胡椒 醬油 辣油".split(" ").map(n => ["d", n]);
const K = [["空心菜", "清炒", "蒜炒", "沙茶"], ["蛤蜊", "煮湯", "快炒", "清蒸"], ["豆腐", "酥炸", "滷的", "煎的"], ["高麗菜", "清炒", "培根", "蝦米"], ["鱸魚", "清蒸", "紅燒", "糖醋"], ["土雞", "白斬", "三杯", "椒麻"], ["花枝", "川燙", "酥炸", "三杯"], ["苦瓜", "鹹蛋", "涼拌", "燉湯"], ["牛肉", "蔥爆", "沙茶", "青椒"], ["炒飯", "蝦仁", "牛肉", "鳳梨"], ["茄子", "塔香", "魚香", "涼拌"], ["啤酒", "生啤", "冰的", "黑麥"], ["大腸", "薑絲", "麻辣", "酥炸"], ["麵線", "乾拌", "煮湯", "快炒"], ["豬肝", "麻油", "快炒", "涼拌"], ["九孔", "五味", "生吃", "火烤"]].map(a => ["c", ...a]);
export const ITEMS = [...B, ...J, ...S, ...D, ...K];
// 單子上寫的字。拆成兩行，大聲念出來就好
export const words = (i, v) => { const q = ITEMS[i]; if (!q) return ["", ""]; if (q[0] === "b") return [q[2], ""]; if (q[0] === "s") { const door = /門$/.test(q[1]); return v ? [`把${q[1]}`, "打開"] : [`把${q[1]}`, door ? "關起來" : "關掉"]; } if (q[0] === "d") return [q[1], `調到 ${v}`]; return [q[1], `要${q[1 + v]}`]; };
// 每個人的檯子：人少一人六樣，人多一人四樣。整桌不會有兩個一樣的東西
export function panels(ids, shuf) {
  const at = { b: [[...B, ...J], 0], s: [S, 0], d: [D, 0], c: [K, 0] }; for (const k in at) at[k][0] = shuf(at[k][0].map(q => ITEMS.indexOf(q)));
  return Object.fromEntries(ids.map(id => [id, shuf(ids.length < 4 ? ["b", "b", "s", "d", "d", "c"] : ["b", "s", "d", "c"]).map(k => at[k][0][at[k][1]++])]));
}
export const kinds = i => ITEMS[i]?.[0];
export function newShout(teams, pan, hard = 0) {
  const p = {}, w = { t: 0, kit: teams.map((ids, k) => { ids.forEach((id, n) => p[id] = { k, on: true, off: 0, v: pan[id].map(i => kinds(i) === "d" ? 3 : kinds(i) === "c" ? 1 : 0), i: pan[id], o: null, wait: .4 + n * .5, late: 0, ok: 0, said: 0, last: -1 }); return { ids: [...ids], sc: 0, miss: 0, heat: 0, fire: null, n: 0, boom: 0 }; }), p, hard, coop: teams.length < 2, ev: [], win: null, fin: 0, seq: 0, at: {} };
  return w;
}
const crew = (w, k) => w.kit[k].ids.filter(i => w.p[i].on), size = (w, k) => Math.max(2, crew(w, k).length);
export const limit = w => (11 - Math.min(1, w.t / LEN) * 4.5) * (w.hard ? .7 : 1);
function give(w, id, R = Math.random) {
  const p = w.p[id], L = crew(w, p.k), oth = L.filter(i => i !== id), busy = new Set(L.map(i => w.p[i].o?.i)); let pool = [];
  const from = oth.length && R() < .86 ? oth : [id], who = from[Math.floor(R() * from.length)]; w.p[who].i.forEach((i, s) => { if (!busy.has(i) && i !== p.last) pool.push([who, i, s]); });
  if (!pool.length) for (const q of L) w.p[q].i.forEach((i, s) => { if (!busy.has(i)) pool.push([q, i, s]); }); if (!pool.length) { p.wait = .5; return; }
  const [q, i, s] = pool[Math.floor(R() * pool.length)], v0 = w.p[q].v[s], t = kinds(i); let v = 1; if (t === "s") v = v0 ? 0 : 1; if (t === "d") do v = 1 + Math.floor(R() * 5); while (v === v0); if (t === "c") do v = 1 + Math.floor(R() * 3); while (v === v0);
  const l = limit(w); p.last = i; p.o = { n: ++w.seq, i, v, q, l, m: l };
}
const add = (w, k, h) => { const K = w.kit[k]; K.heat = Math.max(0, Math.min(100, K.heat + h)); };
export function press(w, id, s, v) {
  const p = Object.hasOwn(w.p, id) && w.p[id]; if (!p || w.win !== null || !Number.isInteger(s) || !(s in p.i) || w.kit[p.k].fire) return false;
  const i = p.i[s], t = kinds(i); if (t === "s" ? v !== 0 && v !== 1 : t === "d" ? ![1, 2, 3, 4, 5].includes(v) : t === "c" ? ![1, 2, 3].includes(v) : v !== 1) return false;
  if (t !== "b") p.v[s] = v; const h = crew(w, p.k).find(j => w.p[j].o?.i === i && w.p[j].o.v === v), K = w.kit[p.k];
  if (h) { const o = w.p[h].o; w.p[h].o = null; w.p[h].wait = .55; w.p[h].said++; p.ok++; K.sc++; add(w, p.k, -4 / size(w, p.k)); w.ev.push(["ok", h, id, o.n]); return true; }
  // 沒人點的菜亂出，客人會更火；調爐子、轉開關不算
  if (t === "b") { add(w, p.k, 8 / size(w, p.k)); w.ev.push(["no", id, s]); } return false;
}
export function tap(w, id, n) { const p = Object.hasOwn(w.p, id) && w.p[id], K = p && w.kit[p.k]; if (!K?.fire || !(n > 0)) return; const f = K.fire, m = f.by[id] || 0, a = Math.min(Math.floor(n), 8, Math.floor((FLEN - f.l + .5) * 12) - m); if (a > 0) { f.by[id] = m + a; f.n += a; } }
export function step(w, dt, R = Math.random) {
  w.t += dt; if (w.win !== null) { w.fin += dt; return; }
  w.kit.forEach((K, k) => {
    const L = crew(w, k), n = size(w, k);
    if (K.fire) { const f = K.fire; f.l -= dt; f.need = Math.min(f.need, PER * Math.max(1, L.length)); /* 有人斷線就少按一點 */ if (f.n >= f.need || f.l <= 0) { const ok = f.n >= f.need; add(w, k, ok ? -8 : 22); K.fire = null; w.ev.push(["out", k, ok ? 1 : 0]); } return; }
    if (K.n < FIRE.length && w.t >= FIRE[K.n]) { K.n++; K.fire = { l: FLEN, n: 0, need: PER * Math.max(1, L.length), by: {} }; w.ev.push(["fire", k]); return; }
    for (const id of L) { const p = w.p[id]; if (!p.o) { if ((p.wait -= dt) <= 0) give(w, id, R); continue; }
      if (!w.p[p.o.q].on) { p.o = null; p.wait = .3; continue; }
      if ((p.o.l -= dt) <= 0) { p.late++; if (p.o.q !== id) w.p[p.o.q].late++; /* 沒喊的和沒按的都有責任 */ K.miss++; add(w, k, 58 / n); w.ev.push(["late", id, p.o.q, p.o.n]); p.o = null; p.wait = .8; } }
    if (K.heat >= 100 && !w.coop) { K.boom++; K.heat = 45; K.sc = Math.max(0, K.sc - L.length); w.ev.push(["boom", k]); }
  });
  const gone = w.coop ? -1 : w.kit.findIndex((K, k) => !crew(w, k).length); if (gone >= 0) { w.left = 1; w.win = 1 - gone; w.ev.push(["win", w.win]); return; }
  if (w.coop && w.kit[0].heat >= 100) { w.win = -1; w.ev.push(["win", -1]); } else if (w.t >= LEN) { const a = w.kit.map(K => K.sc / Math.max(1, K.ids.length)); w.win = w.coop ? 1 : Math.abs(a[0] - a[1]) < 1e-6 ? 2 : a[0] > a[1] ? 0 : 1; w.ev.push(["win", w.win]); }
}
export const done = w => w.win !== null && w.fin >= FIN;
export const away = (w, id, gone) => { const p = w.p[id]; if (!p) return; p.on = !gone; if (gone) p.o = null; };
// 電腦的耳朵：聽到了要想一下才動手，偶爾沒聽清楚
export function bot(w, id, R = Math.random, slow = 1) {
  const p = w.p[id], K = p && w.kit[p.k]; if (!p?.on || w.win !== null) return; const A = w.at[id] ??= { f: 0, o: {} };
  if (K.fire) { if (w.t >= A.f) { A.f = w.t + .13 + R() * .1; tap(w, id, 1); } return; }
  for (const h of crew(w, p.k)) { const o = w.p[h].o; if (o?.q !== id) continue; A.o[o.n] ??= w.t + (h === id ? 1.2 : 2.6 + R() * 3.6 + (R() < .14 ? 5 : 0)) * slow; if (w.t >= A.o[o.n]) { delete A.o[o.n]; press(w, id, p.i.indexOf(o.i), o.v); return; } }
}
const r1 = v => Math.round(v * 10) / 10;
export const snap = w => { const e = w.ev; w.ev = []; return { t0: +w.t.toFixed(2), kt: w.kit.map(K => [K.sc, Math.round(K.heat), K.fire ? [r1(K.fire.l), K.fire.n, K.fire.need] : 0, K.miss]), o: Object.fromEntries(Object.entries(w.p).map(([i, p]) => [i, p.o ? [p.o.n, p.o.i, p.o.v, r1(p.o.l), r1(p.o.m), p.o.q] : 0])), p: Object.fromEntries(Object.entries(w.p).map(([i, p]) => [i, p.v])), w: w.win, e }; };
export const result = w => ({ win: w.win, left: w.left, sc: w.kit.map(K => K.sc), miss: w.kit.map(K => K.miss), boom: w.kit.map(K => K.boom), tab: Object.fromEntries(Object.entries(w.p).map(([i, p]) => [i, [p.ok, p.late]])) });
