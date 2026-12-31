// 賽後稱號：每個人最多一個，先給最搶眼的。數字都是這一場真的發生過的事
import { GAMES } from "./games.js";
const top = (r, k, lo = 1) => { const m = Math.max(...r.map(x => x[k] || 0)); const w = r.filter(x => (x[k] || 0) === m); return m >= lo && w.length === 1 ? w[0] : null; };
const low = (r, k) => { const m = Math.min(...r.map(x => x[k] || 0)); const w = r.filter(x => (x[k] || 0) === m); return r.length > 2 && w.length === 1 ? w[0] : null; };
const only = (r, f) => { const w = r.filter(f); return w.length === 1 ? w[0] : null; };
const lead = (x, r, u) => `領先 ${x.n - Math.max(...r.filter(y => y !== x).map(y => y.n || 0))} ${u}`;
const LIST = {
  brawl: [
    [r => top(r, "bst", 3), "停不下來", x => `連續放倒 ${x.bst} 次沒躺下`],
    [r => top(r, "ko", 2), "全場通緝", x => `放倒 ${x.ko} 次`],
    [r => only(r, x => !x.out), "站到最後", () => "整場一次都沒躺"],
    [r => top(r, "it", 2), "吃好吃滿", x => `撿到 ${x.it} 碗紅豆湯`],
    [r => top(r, "dmg", 100), "火力最猛", x => `打掉 ${x.dmg} 點血`],
    [r => top(r, "out", 3), "地板常客", x => `躺了 ${x.out} 次`],
    [r => low(r, "dmg"), "場上紀錄", x => `最後 ${x.cap} 蓋，打掉 ${x.dmg || 0} 點血`],
  ],
  splash: [
    [r => top(r, "self"), "自助洗澡", x => `噴到自己 ${x.self} 次`],
    [r => top(r, "k"), "潑水王", x => `泡到對手 ${x.k} 次`],
    [r => top(r, "boxes"), "拆箱王", x => `拆了 ${x.boxes} 個箱子`],
    [r => top(r, "it"), "整袋外帶", x => `撿了 ${x.it} 個道具`],
  ],
  tank: [
    [r => top(r, "bank"), "轉角遇到愛", x => `反彈擊破 ${x.bank} 台`],
    [r => top(r, "boxes"), "拆箱王", x => `打爛 ${x.boxes} 個木箱`],
    [r => top(r, "k"), "整桌我包了", x => `轟爆 ${x.k} 台坦克`],
    [r => top(r, "it"), "夾菜不手軟", x => `撿到 ${x.it} 個道具`],
    [r => top(r, "d"), "回廠保養", x => `爆車 ${x.d} 次`],
  ],
  gun: [
    [r => top(r, "bst", 4), "停不下來", x => `連續放倒 ${x.bst} 個沒躺下`],
    [r => top(r, "sn", 2), "竹籤狙擊手", x => `狙到 ${x.sn} 個`],
    [r => top(r, "k", 3), "火力全開", x => `放倒 ${x.k} 個`],
    [r => top(r, "as", 3), "最佳隊友", x => `助攻 ${x.as} 次`],
    [r => only(r, x => !x.d), "屹立不搖", () => "整場都沒躺下"],
    [r => top(r, "dmg", 200), "子彈不用錢", x => `打掉 ${x.dmg} 點血`],
    [r => top(r, "d", 4), "人肉盾牌", x => `躺了 ${x.d} 次`],
  ],
  floor: [
    [r => top(r, "push"), "借過一下啦", x => `推了別人 ${x.push} 次`],
    [r => top(r, "jumps"), "腳底裝彈簧", x => `跳了 ${x.jumps} 次`],
    [r => top(r, "breaks"), "拆地板高手", x => `踩裂 ${x.breaks} 塊地磚`],
    [r => top(r, "falls"), "再接再厲", x => `踩空 ${x.falls} 次`],
  ],
  dodge: [
    [r => top(r, "k"), "快炒神射手", x => `打中 ${x.k} 球`],
  ],
  race2: [
    [r => top(r, "cans"), "氮氣快遞", x => `用了 ${x.cans} 瓶氮氣`],
    [r => top(r, "wet"), "免費洗車", x => `壓到 ${x.wet} 次水坑`],
    [r => top(r, "cuts"), "巷仔內的", x => `鑽了 ${x.cuts} 次小巷`],
    [r => top(r, "drifts"), "輪胎算店裡的", x => `甩尾加速 ${x.drifts} 次`],
    [r => top(r, "bumps"), "碰碰車常客", x => `撞車 ${x.bumps} 次`],
    [r => top(r, "pads"), "湯都灑了", x => `衝過 ${x.pads} 條加速帶`],
  ],
  tag: [
    [r => top(r, "pass", 2), "甩鍋大師", x => `丟出去 ${x.pass} 次`],
  ],
  seat: [],
  snake: [
    [r => top(r, "k", 1), "鍋中惡霸", x => `讓 ${x.k} 隻撞上來`],
    [r => top(r, "eaten"), "吃最撐", x => `吃了 ${x.eaten} 滴`],
  ],
  raid: [[r => top(r, "d", 5), "傷害王", x => `${x.h} 拳打掉 ${x.d} 滴血`], [r => top(r, "g", 2), "人肉盾牌", x => `替大家擋了 ${x.g} 次`], [r => top(r, "z", 2), "站著看戲", x => `${x.z} 回合沒動手`]],
  haunt: [[r => only(r, x => !x.no), "百科全書", x => `${x.ok} 題全對`], [r => top(r, "no", 3), "用腳在答題", x => `錯了 ${x.no} 題`]],
  shout: [[r => top(r, "n", 3), "金牌二廚", x => `出了 ${x.n} 道菜`], [r => top(r, "l", 1), "耳朵借人了", x => `${x.l} 張單沒理`]],
  tug: [[r => top(r, "n", 10), "人體馬達", x => `出了 ${x.n} 分力`], [r => low(r, "n"), "出一張嘴", x => `只出 ${x.n || 0} 分力`]],
  run: [[r => top(r, "n"), "酒後神走", (x, r) => lead(x, r, "公尺")]],
  rush: [[r => top(r, "n"), "千手觀音", (x, r) => lead(x, r, "分")], [r => low(r, "n"), "慢半拍", x => `只拿 ${x.n || 0} 分`]],
  roach: [[r => top(r, "n"), "蟑螂剋星", (x, r) => lead(x, r, "分")], [r => low(r, "n"), "收攤", x => `只拿 ${x.n || 0} 分`]],
  catch: [[r => top(r, "n"), "一盤無影手", (x, r) => lead(x, r, "分")], [r => low(r, "n"), "盤中小菜", x => `淨得 ${x.n || 0} 分`]],
  stack: [[r => top(r, "n"), "疊籠師傅", (x, r) => lead(x, r, "層")], [r => low(r, "n"), "收籠", x => `${x.n || 0} 層收工`]],
  bang: [[r => top(r, "n"), "熱炒店鼓手", (x, r) => lead(x, r, "分")], [r => low(r, "n"), "拍子走路回家", x => `只敲到 ${x.n || 0} 分`]],
  react: [[r => top(r, "bad", 2), "手比腦快", x => `拍錯 ${x.bad} 次`], [r => low(r, "ms"), "神之手", x => `平均 ${Math.round(x.ms / 5)} 毫秒`], [r => top(r, "n"), "眼明手快", x => `拿了 ${x.n} 分`], [r => top(r, "ms"), "慢條斯理", x => `平均 ${Math.round(x.ms / 5)} 毫秒`]],
  tray: [[r => top(r, "n"), "鐵手神功", x => `${GAMES.tray.fmt(x.n)}`], [r => low(r, "n"), "收杯", x => `${GAMES.tray.fmt(x.n)}`]],
  order: [[r => top(r, "n"), "人體點菜機", x => `點對 ${GAMES.order.fmt(x.n)}`], [r => low(r, "n"), "忘了點什麼", x => `只點對 ${GAMES.order.fmt(x.n)}`]],
  slide: [
    [r => top(r, "best", 3), "壓線高手", () => "只有你的杯子停在三分區"],
    [r => top(r, "fall"), "摔杯紀錄", x => `摔了 ${x.fall} 杯`],
    [r => top(r, "n"), "吧台高手", x => `全桌最高 ${x.n} 分`],
  ],
  sumo: [
    [r => top(r, "ko", 2), "碰杯高手", x => `撞下對手 ${x.ko} 次`],
    [r => only(r, x => !x.out), "釘在桌上", () => "整場一次都沒掉"],
  ],
};
export function titles(kind, rows) { const o = {}; if (rows.length < 2) return o; for (const [f, t, d] of LIST[kind] || []) { const x = f(rows); if (x && !o[x.id]) o[x.id] = [t, d(x, rows)]; } return o; }

// 只比較按分數排名的個人賽，名單已由高到低排好。
export function finishLine(kind, rows, me, names) {
  const d = GAMES[kind];
  if (rows.length < 2 || !d?.score && !["slide", "tank", "splash"].includes(kind)) return null;
  const best = rows[0].n, leaders = rows.filter(r => r.n === best).map(r => r.id);
  if (leaders.length === rows.length) return null;
  const mine = rows.find(r => r.id === me), tie = rows.some((r, i) => i > 0 && i <= 3 && r.n === rows[i - 1].n);
  const first = (leaders.length > 3 ? leaders.length + " 人" : names(leaders)) + (leaders.length > 1 ? "並列第一" : "第一名");
  const gap = mine && mine.n < best ? "，你差 " + (best - mine.n) + " " + (d.unit || "分") + "就追平" : "";
  return { tie, text: first + gap };
}
