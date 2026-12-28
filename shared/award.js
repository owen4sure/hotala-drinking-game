// 賽後稱號：每個人最多一個，先給最搶眼的。數字都是這一場真的發生過的事
import { GAMES } from "./games.js";
const top = (r, k, lo = 1) => { const m = Math.max(...r.map(x => x[k] || 0)); const w = r.filter(x => (x[k] || 0) === m); return m >= lo && w.length === 1 ? w[0] : null; };
const low = (r, k) => { const m = Math.min(...r.map(x => x[k] || 0)); const w = r.filter(x => (x[k] || 0) === m); return r.length > 2 && w.length === 1 ? w[0] : null; };
const only = (r, f) => { const w = r.filter(f); return w.length === 1 ? w[0] : null; };
const lead = (x, r, u) => `贏第二名 ${x.n - Math.max(...r.filter(y => y !== x).map(y => y.n || 0))} ${u}`;
const LIST = {
  brawl: [
    [r => top(r, "bst", 3), "停不下來", x => `連續放倒 ${x.bst} 次沒躺下`],
    [r => top(r, "ko", 2), "全場通緝", x => `放倒 ${x.ko} 次`],
    [r => only(r, x => !x.out), "站到最後", () => "整場一次都沒躺"],
    [r => top(r, "it", 2), "吃好吃滿", x => `搶到 ${x.it} 個道具`],
    [r => top(r, "dmg", 100), "火力最猛", x => `打掉 ${x.dmg} 點血`],
    [r => top(r, "out", 3), "地板常客", x => `躺了 ${x.out} 次`],
    [r => low(r, "dmg"), "來交朋友的", x => `只打掉 ${x.dmg || 0} 點血`],
  ],
  splash: [
    [r => top(r, "saves"), "撈人不撈蝦", x => `救回隊友 ${x.saves} 次`],
    [r => top(r, "self"), "自助洗澡", x => `噴到自己 ${x.self} 次`],
    [r => top(r, "side"), "場外補水站", x => `小水球命中 ${x.side} 次`],
    [r => top(r, "k"), "專戳別人痛處", x => `淘汰對手 ${x.k} 次`],
    [r => top(r, "escapes"), "泡不久就走", x => `自己脫困 ${x.escapes} 次`],
    [r => top(r, "boxes"), "老闆要你賠", x => `拆了 ${x.boxes} 個箱子`],
    [r => top(r, "it"), "整袋外帶", x => `撿了 ${x.it} 個道具`],
  ],
  tank: [
    [r => top(r, "self"), "自己人別開砲", x => `轟爆自己 ${x.self} 次`],
    [r => top(r, "bank"), "轉角遇到愛", x => `反彈擊破 ${x.bank} 台`],
    [r => top(r, "push"), "毛豆黑手", x => `推開別人 ${x.push} 次`],
    [r => top(r, "boxes"), "拆箱王", x => `打爛 ${x.boxes} 個木箱`],
    [r => top(r, "k"), "整桌我包了", x => `轟爆 ${x.k} 台坦克`],
    [r => top(r, "it"), "夾菜不手軟", x => `撿到 ${x.it} 個道具`],
    [r => top(r, "d"), "回廠保養", x => `爆車 ${x.d} 次`],
  ],
  gun: [
    [r => top(r, "pl", 1), "點炮手", x => `點著 ${x.pl} 次大鞭炮`],
    [r => top(r, "df", 1), "拆彈專家", x => `拆掉 ${x.df} 次`],
    [r => top(r, "bst", 4), "停不下來", x => `連續放倒 ${x.bst} 個沒躺下`],
    [r => top(r, "zt", 12), "佔桌大王", x => `在圈裡站了 ${x.zt} 秒`],
    [r => top(r, "sn", 2), "竹籤狙擊手", x => `狙到 ${x.sn} 個`],
    [r => top(r, "k", 3), "火力全開", x => `放倒 ${x.k} 個`],
    [r => top(r, "as", 3), "最佳隊友", x => `助攻 ${x.as} 次`],
    [r => only(r, x => !x.d), "毫髮無傷", () => "整場都沒躺下"],
    [r => top(r, "dmg", 200), "子彈不用錢", x => `打掉 ${x.dmg} 點血`],
    [r => top(r, "d", 4), "人肉盾牌", x => `躺了 ${x.d} 次`],
  ],
  floor: [
    [r => top(r, "push"), "借過一下啦", x => `推了別人 ${x.push} 次`],
    [r => top(r, "traps"), "樓下管委會", x => `出局後拆了 ${x.traps} 塊磚`],
    [r => top(r, "gold"), "整盤都鑲金", x => `踩到 ${x.gold} 塊金磚`],
    [r => top(r, "jumps"), "腳底裝彈簧", x => `跳了 ${x.jumps} 次`],
    [r => top(r, "breaks"), "蛋糕碎紙機", x => `踩裂 ${x.breaks} 塊蛋糕`],
    [r => top(r, "falls"), "電梯往下", x => `掉了 ${x.falls} 層`],
  ],
  dodge: [
    [r => top(r, "saves"), "撈人高手", x => `撈回隊友 ${x.saves} 次`],
    [r => top(r, "side"), "場外加菜", x => `在底線打中 ${x.side} 次`],
    [r => top(r, "catches"), "徒手接熱飯", x => `接住 ${x.catches} 球`],
    [r => top(r, "fire"), "大火快炒", x => `火球打中 ${x.fire} 次`],
    [r => top(r, "k"), "飯糰狙擊手", x => `拿下 ${x.k} 分`],
    [r => top(r, "rolls"), "滾得很熟", x => `翻滾 ${x.rolls} 次`],
    [r => top(r, "throws"), "白飯吃到飽", x => `送出 ${x.throws} 球`],
    [r => top(r, "falls"), "底線有留位", x => `出局 ${x.falls} 次`],
  ],
  race2: [
    [r => top(r, "hits"), "滷味加量", x => `害人打轉 ${x.hits} 次`],
    [r => top(r, "spins"), "旋轉餐廳", x => `打轉 ${x.spins} 次`],
    [r => top(r, "wet"), "免費洗車", x => `壓到 ${x.wet} 次水坑`],
    [r => top(r, "cuts"), "巷仔內的", x => `鑽了 ${x.cuts} 次小巷`],
    [r => top(r, "drifts"), "輪胎算店裡的", x => `甩尾加速 ${x.drifts} 次`],
    [r => top(r, "bumps"), "碰碰車常客", x => `撞車 ${x.bumps} 次`],
    [r => top(r, "pads"), "湯都灑了", x => `衝過 ${x.pads} 條加速帶`],
  ],
  tag: [
    [r => top(r, "near", 1), "千鈞一髮", x => `爆炸前一秒丟出去 ${x.near} 次`],
    [r => top(r, "pass", 2), "甩鍋大師", x => `丟出去 ${x.pass} 次`],
    [r => top(r, "scare", 1), "最兇的鬼", x => `嚇到 ${x.scare} 個人`],
    [r => only(r, x => !x.time), "沒碰過鞭炮", () => "整場都沒被丟到"],
    [r => top(r, "time", 5), "抱著不放", x => `總共拿了 ${Math.round(x.time)} 秒`],
    [r => low(r, "time"), "溜得最快", x => `只拿了 ${Math.round(x.time)} 秒`],
  ],
  seat: [
    [r => top(r, "first", 2), "屁股最快", x => `${x.first} 次第一個坐下`],
    [r => top(r, "bonk", 2), "推人專家", x => `撞開 ${x.bonk} 個人`],
    [r => top(r, "scare", 1), "最兇的鬼", x => `嚇到 ${x.scare} 個人`],
    [r => top(r, "crack", 1), "板凳殺手", x => `坐垮 ${x.crack} 張`],
    [r => only(r, x => x.rd === 99), "坐到最後", () => "每一輪都有位子"],
    [r => top(r, "hurt", 2), "人形沙包", x => `被撞開 ${x.hurt} 次`],
  ],
  snake: [
    [r => top(r, "k", 1), "鍋中惡霸", x => `讓 ${x.k} 隻撞上來`],
    [r => top(r, "n", 12), "吃最撐", x => `吞了 ${x.n} 口`],
    [r => only(r, x => x.pot), "自己撞鍋", x => `撐了 ${x.t} 秒，撞上鍋邊`],
    [r => low(r, "t"), "第一個下鍋", x => `只撐了 ${x.t} 秒`],
    [r => low(r, "n"), "正在減肥", x => `只吃了 ${x.n || 0} 口`],
  ],
  raid: [[r => top(r, "d", 5), "傷害王", x => `${x.h} 拳打掉 ${x.d} 滴血`], [r => top(r, "g", 2), "人肉盾牌", x => `替大家擋了 ${x.g} 次`], [r => top(r, "z", 2), "站著看戲", x => `${x.z} 回合沒動手`]],
  haunt: [[r => top(r, "sw", 1), "抓交替高手", x => `抓了 ${x.sw} 個人來替`], [r => top(r, "fast", 2), "手比腦快", x => `${x.fast} 題最快答對`], [r => top(r, "boo", 2), "專業嚇人", x => `按了 ${x.boo} 次血手印`], [r => only(r, x => !x.no), "百科全書", x => `${x.ok} 題全對`], [r => top(r, "got", 2), "鬼的最愛", x => `被抓 ${x.got} 次`], [r => top(r, "no", 3), "用腳在答題", x => `錯了 ${x.no} 題`]],
  shout: [[r => top(r, "n", 3), "金牌二廚", x => `出了 ${x.n} 道菜`], [r => top(r, "l", 1), "耳朵借人了", x => `${x.l} 張單沒理`]],
  tug: [[r => top(r, "n", 10), "人體馬達", x => `出了 ${x.n} 分力`], [r => low(r, "n"), "出一張嘴", x => `只出 ${x.n || 0} 分力`]],
  run: [[r => top(r, "n"), "酒後神走", (x, r) => lead(x, r, "公尺")], [r => low(r, "n"), "原地打轉", x => `走了 ${x.n || 0} 公尺就倒`]],
  rush: [[r => top(r, "n"), "千手觀音", (x, r) => lead(x, r, "分")], [r => low(r, "n"), "慢半拍", x => `只拿 ${x.n || 0} 分`]],
  roach: [[r => top(r, "n"), "蟑螂剋星", (x, r) => lead(x, r, "分")], [r => low(r, "n"), "愛護動物", x => `只拿 ${x.n || 0} 分`]],
  catch: [[r => top(r, "n"), "一盤無影手", (x, r) => lead(x, r, "分")], [r => low(r, "n"), "專接空氣", x => `只接到 ${x.n || 0} 分`]],
  stack: [[r => top(r, "n"), "疊籠師傅", (x, r) => lead(x, r, "層")], [r => low(r, "n"), "地基不穩", x => `${x.n || 0} 層就垮了`]],
  bang: [[r => top(r, "n"), "熱炒店鼓手", (x, r) => lead(x, r, "分")], [r => low(r, "n"), "拍子走路回家", x => `只敲到 ${x.n || 0} 分`]],
  react: [[r => top(r, "bad", 2), "手比腦快", x => `拍錯 ${x.bad} 次`], [r => low(r, "ms"), "神之手", x => `平均 ${Math.round(x.ms / 5)} 毫秒`], [r => top(r, "n"), "眼明手快", x => `拿了 ${x.n} 分`], [r => top(r, "ms"), "慢條斯理", x => `平均 ${Math.round(x.ms / 5)} 毫秒`]],
  tray: [[r => top(r, "n"), "鐵手神功", x => `賺了 ${GAMES.tray.fmt(x.n)}小費`], [r => low(r, "n"), "手在抖", x => `只賺 ${GAMES.tray.fmt(x.n)}`]],
  order: [[r => top(r, "n"), "人體點菜機", x => `點對 ${GAMES.order.fmt(x.n)}`], [r => low(r, "n"), "忘了點什麼", x => `只點對 ${GAMES.order.fmt(x.n)}`]],
  slide: [
    [r => top(r, "ko"), "清桌王", x => `撞掉別人 ${x.ko} 杯`],
    [r => top(r, "best", 3), "壓線高手", () => "只有你的杯子停在三分區"],
    [r => top(r, "fall"), "請店長記帳", x => `摔了 ${x.fall} 杯`],
    [r => top(r, "n"), "吧台高手", (x, r) => lead(x, r, "分")],
  ],
  sumo: [
    [r => top(r, "ko", 2), "清桌高手", x => `撞下 ${x.ko} 個人`],
    [r => top(r, "self", 2), "自己跳下去", x => `沒人推，自己掉了 ${x.self} 次`],
    [r => only(r, x => !x.out), "釘在桌上", () => "整場一次都沒掉"],
    [r => top(r, "bigs", 2), "大杯收藏家", x => `喝到 ${x.bigs} 個大杯`],
    [r => top(r, "out", 3), "地心引力", x => `掉下桌 ${x.out} 次`],
    [r => top(r, "hits", 8), "到處碰杯", x => `碰了 ${x.hits} 下`],
    [r => low(r, "hits"), "桌邊觀光客", x => `只碰了 ${x.hits || 0} 下`],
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
