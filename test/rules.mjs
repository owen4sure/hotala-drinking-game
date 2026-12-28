import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GAMES } from "../shared/games.js";
import { Table, freshState, teamMin } from "../shared/engine.js";
import * as arena from "../shared/arena.js";
import * as sumo from "../shared/sumo.js";
import * as snake from "../shared/snake.js";
import * as raid from "../shared/raid.js";
import * as react from "../shared/react.js";
import * as rush from "../shared/rush.js";
import * as mini from "../shared/mini.js";
import * as tug from "../shared/tug.js";
import { bonus } from "../shared/together.js";

// 解析繁中數字，保留小數和單位。
const number = s => {
  if (!isNaN(+s)) return +s;
  const digit = c => "零一二三四五六七八九".indexOf(c === "兩" ? "二" : c);
  if (!s.includes("十")) return digit(s);
  const [a, b] = s.split("十");
  return (a ? digit(a) : 1) * 10 + (b ? digit(b) : 0);
};
const units = s => Array.from(s.matchAll(/(\d+(?:\.\d+)?|[零一二兩三四五六七八九]?十[一二三四五六七八九]?|[零一二兩三四五六七八九])\s*(秒半|秒|口|分鐘|分|人|回合|題|格|杯|命|元|倍|票|層|拍|公尺|次|關|張|顆|勝)/g), m => number(m[1]) + m[2]);
const copy = d => [d.d, ...d.how, ...d.localHow || [], d.lc, ...d.oh || [], ...d.o || []].join("。");
const files = new Map();
function source(path) {
  if (!files.has(path)) files.set(path, readFileSync(new URL("../" + path, import.meta.url), "utf8"));
  return files.get(path);
}

// 未匯出的判定以相鄰運算式鎖定，避免相同數字在別款出現就過關。
const rules = {
  brawl: [
    ["三秒後復活", "shared/arena.js", "DOWN = 3"],
    ["九十秒", "shared/arena.js", "MATCH = 90"],
    ["十五秒", "shared/arena.js", "RUSH = 15"],
  ],
  slide: [
    ["第二輪倒著滑", "shared/slide.js", "k === n ? [...g.order].reverse()"],
    ["二十秒", "shared/slide.js", "AIM = 20000"],
    ["四人以下每人三杯", "shared/slide.js", "order.length <= 4 ? 3 : 2"],
    ["留四杯", "shared/slide.js", "const KEEP = 4"],
    ["一到三分", "shared/slide.js", "y >= ZONES[2] ? 3"],
  ],
  splash: [
    ["兩秒多", "shared/splash.js", "FUSE = 2.4"],
    ["三十秒", "shared/splash.js", "30 + 3 * w.flood"],
    ["困滿五秒", "shared/splash.js", "b.bubble = 5"],
    ["每五秒", "shared/splash.js", "b.cd = 5"],
    ["慢半秒", "shared/splash.js", "b.slow = .5"],
    ["兩分", "shared/splash.js", "w.sc[tm] === 2"],
    ["平手五盤", "shared/splash.js", "w.draws >= 5"],
  ],
  tank: [
    ["150 秒", "shared/tank.js", "left: 150"],
    ["最多三發", "shared/tank.js", "am: 3"],
    ["三秒", "shared/tank.js", "b.bean = 3"],
    ["四分", "shared/tank.js", "goal = team ? 4 : 3"],
    ["搶三分", "shared/live.js", "goal: S.cup ? 3 : undefined"],
  ],
  gun: [
    ["最後二十秒", "shared/gun.js", "RUSH = 20"],
    ["改得兩分", "shared/gun.js", "w.n && w.left < RUSH ? 2 : 1"],
    ["點著一分", "shared/gun.js", "point(w, b.tm, 1)"],
    ["炸掉兩分", "shared/gun.js", "point(w, t, 2)"],
    ["八秒", "shared/gun.js", "FUSE = 8"],
  ],
  sumo: [
    ["得兩分", "shared/sumo.js", "k.pt += 2"],
    ["六十秒", "shared/sumo.js", "MATCH = 60"],
    ["二十秒", "shared/sumo.js", "LAST = 20"],
    ["十三秒", "shared/sumo.js", "OVER = 13"],
  ],
  floor: [
    ["第三層", "shared/floor.js", "b.z === 3"],
    ["三次", "shared/floor.js", "type === 3 ? 3 : 1"],
    ["六秒", "shared/floor.js", "b.trap = now + 6"],
    ["兩分", "shared/floor.js", "w.sc[tm] === 2"],
    ["五人", "shared/floor.js", "w.list.length > 4 && w.sc.length > 2"],
    ["平手累計三盤", "shared/floor.js", "w.tie > 2"],
  ],
  dodge: [
    ["三十六秒", "shared/dodge.js", "w.left = w.team ? 36 : 100"],
    ["兩勝", "shared/dodge.js", "w.sc[w.last] === 2"],
    ["三下", "shared/dodge.js", "hp: w.team ? 1 : 3"],
  ],
  race2: [
    ["兩圈", "shared/race2.js", "b.s = 2 * w.m.L"],
    ["十二秒", "shared/race2.js", "w.left = 12 - (w.t - t)"],
  ],
  tag: [
    ["四人以下兩命", "shared/tag.js", "lives: n <= 4 ? 2 : 1"],
  ],
  seat: [
    ["三人以下兩命", "shared/seat.js", "lives: n <= 3 ? 2 : 1"],
  ],
  snake: [
    ["三隻", "shared/snake.js", "CROWD = 3"],
    ["十五秒", "shared/snake.js", "EARLY = 15"],
    ["七十五秒", "shared/snake.js", "LIMIT = 75"],
  ],
  run: [
    ["第三跳", "js/arcade.js", "jumps === 2 && (helped || pass.spend())"],
    ["九十公尺", "js/arcade.js", "d >= 4500"],
    ["兩公尺", "js/arcade.js", "shortcut += 2"],
    ["六公尺", "shared/games.js", "run: 6, tray: 8"],
    ["最多八次", "shared/together.js", "[8, \"扶一把\""],
  ],
  rush: [
    ["十五關", "shared/rush.js", "N = 15"],
    ["過關十分", "shared/rush.js", "(10 + Math.ceil(left * 10))"],
    ["五分", "shared/rush.js", "(retry ? 5 : 0)"],
    ["最後三關", "shared/rush.js", "DOUBLE = 12"],
    ["多拿三分", "shared/together.js", "key === \"rush\" ? 3"],
  ],
  roach: [
    ["最後八秒", "js/arcade.js", "let mark = 12"],
    ["二十秒", "js/arcade.js", "LEN = 20, L = [], pass"],
    ["金色三分", "js/arcade.js", "o.kind === \"gold\" ? 3 : 1"],
    ["五隻加兩分", "js/arcade.js", "row % 5 === 0) { n += 2"],
    ["扣兩分", "js/arcade.js", "Math.max(0, n - 2)"],
    ["一隻六分", "js/arcade.js", "o.fast && e.g.finale ? 6"],
    ["每兩秒", "shared/games.js", "game === \"roach\" ? 2000 : 4000"],
    ["最多八隻", "shared/together.js", "[8, \"蟑螂串門\""],
  ],
  catch: [
    ["三十秒", "js/arcade.js", "LEN = 30, L = [], pass"],
    ["鹹酥蝦五分", "js/arcade.js", "b.kind === \"prawn\" ? 5 : 1"],
    ["最多五倍", "js/arcade.js", "1 + Math.min(4, Math.floor(combo / 5))"],
    ["扣三分", "js/arcade.js", "Math.max(0, n - 3)"],
    ["十個", "js/arcade.js", "combo % 10 === 0"],
    ["最後八秒", "js/arcade.js", "e.g.finale && t >= 22"],
    ["多五分", "js/arcade.js", "(extra ? 5 : 0)"],
    ["每三秒", "js/arcade.js", "Math.floor(t / 3)"],
    ["最多八顆", "shared/together.js", "[8, \"救豆\""],
  ],
  stack: [
    ["三次起", "js/arcade.js", "perf > 2 ? 9 : 0"],
    ["八層", "js/arcade.js", "n >= 8 && gift < 3"],
    ["最多送三層", "js/arcade.js", "n >= 8 && gift < 3"],
    ["每疊兩層", "js/arcade.js", "if (!(n % 2)) e.link?.send(n / 2 - 1)"],
    ["最多十次", "shared/together.js", "[10, \"補籠\""],
  ],
  bang: [
    ["敲準三分", "shared/bang.js", "(perfect ? 3 : 1) * mult(combo)"],
    ["最多四倍", "shared/bang.js", "1 + Math.min(3, Math.floor(c / 10))"],
    ["十六下", "js/bangview.js", "times.length >= 16"],
    ["多五分", "shared/together.js", "key === \"bang\" ? 5"],
  ],
  tray: [
    ["60 秒", "shared/mini.js", "TRAY_LIMIT = 60"],
    ["最多五杯", "shared/mini.js", "CUPS = [0, 800, 1700, 2700, 3800]"],
    ["每秒兩元", "shared/mini.js", "w.sum += n + (w.center ? 1 : 0)"],
    ["最後十秒", "shared/mini.js", "(TRAY_LIMIT - 10) * 100"],
    ["多四元", "shared/mini.js", "w.sum += 4"],
    ["多八元", "shared/games.js", "tray: 8, roach: 6"],
  ],
  order: [
    ["3 分鐘", "shared/mini.js", "ORDER_LIMIT = 180"],
    ["每三輪", "shared/mini.js", "n % 3 === 1"],
    ["兩命", "shared/mini.js", "lives: 2, score: 0"],
    ["補一次", "shared/mini.js", "w.lives === 1 && w.clean && !w.used"],
    ["最多十二次", "shared/together.js", "[12, \"報菜相助\""],
  ],
  react: [
    ["五回合", "shared/react.js", "ROUNDS = 5"],
    ["三分、兩分、一分", "shared/react.js", "PTS = [3, 2, 1]"],
    ["扣兩分", "shared/react.js", "OOPS = 2"],
    ["三秒", "shared/react.js", "HITW = 3000"],
  ],
  shout: [
    ["七十五秒", "shared/shout.js", "LEN = 75"],
    ["五秒", "shared/shout.js", "FLEN = 5"],
    ["四人", "shared/engine.js", "k === \"shout\" || k === \"brow\" ? 4"],
    ["每隊至少兩人", "shared/games.js", "[s.A, s.B].some(l => l.length < 2)"],
  ],
  tug: [
    ["十八拍", "shared/tug.js", "i < 18; i++"],
    ["五秒", "shared/tug.js", "END = MASH + 5"],
    ["每拍只能點一次", "shared/tug.js", "i in p.b"],
  ],
  timer: [
    ["四十五秒", "shared/games.js", "T.local ? 0 : T.now() + 45000"],
    ["第三回合", "shared/games.js", "g.rd === 2 ? 2 : 1"],
    ["0.30 秒", "shared/games.js", "/ k < 30"],
    ["各兩口", "shared/games.js", "hit.length ? 2 : 1"],
    ["另加一口", "shared/games.js", "(ns[i] || 0) + 1"],
  ],
  liar: [
    ["五顆", "shared/games.js", "roll(T, 5)"],
    ["一口", "shared/games.js", "T.drink([loser], 1"],
    ["夠數", "shared/games.js", "c >= n ? p : by"],
  ],
  bowl: [
    ["四顆", "shared/games.js", "roll(T, 4)"],
    ["重擲兩次", "shared/games.js", "g.k[p] >= 2"],
    ["平手各一口", "shared/games.js", "tie ? 1 : 2"],
    ["三點", "shared/games.js", "m === 3 ? 1 : 0"],
  ],
  gate: [
    ["一到三口", "shared/games.js", "[1, 2, 3].includes(+x)"],
    ["最多四口", "shared/games.js", "Math.min(4, g.bet * 2)"],
    ["至少三人", "shared/games.js", "y.length + n.length > 2"],
    ["兩口", "shared/games.js", "T.drink([x], 2"],
  ],
  spy: [
    ["七人起兩名", "shared/games.js", "ids.length >= 7 ? 2 : 1"],
    ["三人", "shared/games.js", ") - (c[a] || 0)).slice(0, 3)"],
    ["一口", "shared/games.js", "T.drink(lose, 1, win === \"civ\""],
  ],
  sneak: [
    ["三張", "shared/sneak.js", "n + 3"],
    ["至少兩票", "shared/sneak.js", "max >= 2"],
    ["兩口", "shared/sneak.js", "lose: thief, win: not(thief).filter(i => card[i] !== \"goat\"), n: 2"],
    ["各一口", "shared/sneak.js", "lose: not(goat), win: goat, n: 1"],
  ],
  haunt: [
    ["快答八秒", "shared/haunt.js", "LIMIT = [13, 8]"],
    ["加三秒", "shared/haunt.js", "hx ? 3 : 0"],
    ["十三格", "shared/haunt.js", "GOAL = 13"],
    ["十二題", "shared/haunt.js", "MAXR = 12"],
    ["兩格", "shared/haunt.js", "2 + (i === ev.fast)"],
    ["一口", "shared/haunt.js", "T.drink(lose, 1"],
  ],
  raid: [
    ["三顆心", "shared/raid.js", "HEARTS = 3"],
    ["八回合", "shared/raid.js", "MAXR = 8"],
    ["二十秒", "shared/raid.js", "T.now() + 20000"],
    ["一口", "shared/raid.js", "T.drink(lose, 1"],
  ],
  far: [
    ["兩人", "shared/games.js", "g.ids.filter(i => T.on(i)).length < 3"],
    ["各喝一口", "shared/games.js", "T.drink(lose, 1, \"猜得太離譜\")"],
  ],
  stroke: [
    ["七人起畫一輪", "shared/games.js", "ids.length < 5 ? 3 : ids.length < 7 ? 2 : 1"],
    ["十五秒", "shared/games.js", "g.ids.length > 6 ? 15 : 20"],
    ["兩口", "shared/games.js", "how === \"caught\" ? 2 : 1"],
  ],
  fib: [
    ["十六字", "shared/games.js", "text(x, 16)"],
    ["一口", "shared/games.js", "T.drink(lose, 1, \"被唬爛了\")"],
  ],
  cipher: [
    ["每隊至少兩人", "shared/games.js", "t.A.length < 2 || t.B.length < 2"],
    ["二十張", "shared/games.js", "length: 20"],
    ["先手七張", "shared/games.js", "Array(7).fill(fst)"],
    ["後手六張", "shared/games.js", "Array(6).fill(1 - fst)"],
    ["五張", "shared/games.js", "CLUES = 5"],
    ["兩口", "shared/games.js", "boom ? 2 : 1"],
    ["四次", "shared/games.js", "g.idle > 3"],
  ],
  bottle: [
    ["放棄喝兩口", "shared/games.js", "T.drink([p], 2, \"放棄挑戰\")"],
    ["挑戰的人喝一口", "shared/games.js", "T.drink([g.t], 1, \"太敷衍\")"],
  ],
  bomb: [
    ["十八到五十秒", "shared/games.js", "18000 + T.rnd(32000)"],
    ["九到二十三秒", "shared/games.js", "9000 + T.rnd(14000)"],
    ["超過六人", "shared/games.js", "T.ids.length - 6"],
    ["兩秒半", "shared/games.js", "T.opt === 1 ? 2500 : 4000"],
    ["三人以上連線", "shared/games.js", "!T.local && T.ids.length > 2 && g.last"],
    ["誰喝一口", "shared/games.js", "T.drink([g.t], 1, \"炸彈爆了\")"],
  ],
  mine: [
    ["十二瓶藏三顆雷", "shared/games.js", "T.shuf([...Array(12).keys()]).slice(0, 3)"],
    ["五人以上各一次", "shared/games.js", "const q = T.ids.length > 4 ? 1 : 2"],
    ["開到雷喝兩口", "shared/games.js", "this.sip(T, g, id, 2, why)"],
    ["點人喝一口", "shared/games.js", "this.sip(T, g, x, 1, \"被指定\")"],
  ],
  king: [
    ["最多三次，隔二十秒", "shared/games.js", "q[0] >= 3 || T.now() - q[1] < 20000"],
    ["不做喝兩口", "shared/games.js", "this.sip(T, g, [g.to], 2, \"違抗國王\")"],
    ["第四張國王", "shared/games.js", "r === 13 && g.kn >= 4"],
    ["國王喝兩口", "shared/games.js", "this.sip(T, g, [p], 2, \"最後的國王\")"],
  ],
  shrimp: [
    ["連線跑三段", "shared/games.js", "legs: T.local ? 2 : 3"],
    ["押最後喝兩口", "shared/games.js", "two.forEach(i => ns[i] = 2)"],
    ["其餘喝一口", "shared/games.js", "one.forEach(i => ns[i] = 1)"],
    ["只加一口", "shared/games.js", "if (!y || !up.has(w)) ns[w] = (ns[w] || 0) + 1"],
  ],
  draw: [
    ["十二秒沒選", "shared/games.js", "word: null, log: [], due: T.now() + 12000"],
    ["畫家喝兩口", "shared/games.js", "T.drink(none ? [g.t] : bad, none ? 2 : 1"],
  ],
  chain: [
    ["最高票各喝一口", "shared/games.js", "T.drink(lose, 1, \"把話傳歪了\")"],
  ],
  sheep: [
    ["一到三盤", "shared/sheep.js", "x.length < 1 || x.length > 3"],
    ["六杯", "shared/sheep.js", "CUPS = 6"],
    ["高粱喝兩口", "shared/sheep.js", "T.drink([g.t], 2, \"挑到高粱\")"],
  ],
  quip: [
    ["至少兩票", "shared/quip.js", "full = !d.one && all > 1 && hi === all"],
    ["加五十分", "shared/quip.js", "full && i === win ? 50 : 0"],
    ["加二十分", "shared/quip.js", "top.length > 1 && i === win ? 20 : 0"],
    ["五人以下", "shared/quip.js", "o.length <= 5"],
    ["六人起", "shared/quip.js", "g.ids.length > 5"],
    ["各喝一口", "shared/quip.js", "T.drink(lose, 1, \"最冷的一句\")"],
  ],
  sign: [
    ["一到三個店名", "shared/sign.js", "NAMES = 3"],
    ["掛牌人喝一口", "shared/sign.js", "T.drink(lose, 1, \"招牌沒人要\")"],
  ],
  brow: [
    ["兩人玩", "shared/brow.js", "g.A || g.ids.length < 3 ? [] : g.by"],
    ["八人起連線", "shared/brow.js", "fast = !T.local && ids.length >= 8"],
    ["十五秒", "shared/brow.js", "const len = fast ? 15"],
    ["三人以上同墊底免喝", "shared/brow.js", "g.quick && lose.length > 2"],
    ["各喝一口", "shared/brow.js", "T.drink(lose, 1, \"默契最差\")"],
  ],
  soup: [
    ["三次「不是」", "shared/soup.js", "NO3 = 3"],
    ["各喝一口", "shared/soup.js", "1, \"換一個提示\""],
    ["猜錯喝一口", "shared/soup.js", "1, \"猜錯了\""],
  ],
  gossip: [
    ["十五秒", "shared/gossip.js", "THINK = 15"],
    ["最多三口", "shared/gossip.js", "3, \"x\""],
    ["另算兩口", "shared/gossip.js", "2, \"b\""],
    ["喝兩口", "shared/gossip.js", "2, \"被掀開了\""],
  ],
  letter: [
    ["不足兩封", "shared/games.js", "Object.keys(g.v).length < 2) return T.pause()"],
    ["最多三口", "shared/games.js", "(g.sp?.[i] || 0) < 3"],
    ["最後兩封", "shared/games.js", "box.length - i === 2"],
    ["另喝一口", "shared/games.js", "1, bad.length ? \"配錯信\""],
  ],
  likely: [
    ["二十秒", "shared/votes.js", "clock(T, 20, OPEN)"],
    ["你喝兩口", "shared/votes.js", "vd === \"lost\" ? 2 : 1"],
    ["各喝一口", "shared/votes.js", "T.drink(t, 1, \"最高票\")"],
  ],
  never: [
    ["兩三人", "shared/votes.js", "P.length < 4 && cn ? 0 : 1"],
    ["差兩人以上", "shared/votes.js", "m > (P.length < 4 && cn ? 0 : 1)"],
    ["最多一口", "shared/votes.js", "T.drink(lose, 1, !did.length"],
  ],
  minor: [
    ["四十秒", "shared/votes.js", "clock(T, 40)"],
    ["改喝兩口", "shared/votes.js", "!tie && lose.some(i => mv[i]) ? 2 : 1"],
  ],
  know: [
    ["各喝兩口", "shared/talk.js", "n = fall.length ? 2 : 1"],
    ["至少兩人猜", "shared/talk.js", "o.length > 1 && !good.length"],
  ],
  wave: [
    ["有兩人以上猜", "shared/talk.js", "T.local || L.length < 2"],
    ["十格內", "shared/talk.js", "!safe.includes(x[0]) && x[1] > 10"],
    ["二十五格", "shared/talk.js", "all = mi > 25"],
    ["各喝一口", "shared/talk.js", "1, all ? \"提示太爛\""],
  ],
  deep: [
    ["四種深度", "shared/talk.js", "a === \"lv\" && [0, 1, 2, 3].includes(x)"],
  ],
};
const limits = {
  brawl: [2, "一口 三秒 九十秒 十五秒"],
  slide: [2, "一口 二十秒 三分 四人 三杯 五人 兩杯 四杯"],
  splash: [2, "一口 兩秒 三十秒 五秒 五秒 一分 兩分"],
  tank: [2, "一口 三秒 一次 一分 四分 三分 150秒"],
  gun: [2, "一口 一人 一分 二十秒 兩分 一分 兩分 八秒"],
  sumo: [2, "一口 兩分 一分 六十秒 二十秒 十三秒"],
  floor: [2, "一口 一口 三層 三次 六秒 一分 兩分 五人"],
  dodge: [2, "一口 一口 兩勝 三十六秒"],
  race2: [2, "一口 一口 四人 十二秒"],
  tag: [2, "一口 一命 四人 兩命 一命"],
  seat: [2, "一口 一命 三人 兩命 一命"],
  snake: [2, "一口 十五秒 七十五秒"],
  run: [2, "一次 一口 一次 一次 九十公尺 兩公尺 四秒 一次 六公尺 一次 八次 一次 一次 一口 一次 一次 九十公尺 兩公尺"],
  rush: [2, "三分 一口 十五關 十分 十分 一關 五分 三關 五分 三分 一次 一口 十五關 十分 十分 一關 五分 三關 五分"],
  roach: [2, "二十秒 兩分 一口 一分 三分 兩分 一次 八秒 六分 兩秒 一次 六分 兩秒 二十秒 兩分 一口 一分 三分 兩分 一次 八秒 六分"],
  catch: [2, "三十秒 一口 一分 五分 一倍 五倍 一次 三分 八秒 五分 三秒 一顆 八顆 三十秒 一口 一分 五分 一倍 五倍 一次 三分 八秒 五分"],
  stack: [2, "兩層 一口 三次 一次 八層 一次 一層 三層 兩層 一次 十次 一口 三次 一次 八層 一次 一層 三層"],
  bang: [2, "一口 三分 一分 一倍 四倍 一拍 一分 五分 一次 一口 三分 一分 一倍 四倍 一拍 一分"],
  tray: [2, "一口 一杯 五杯 一元 一杯 兩元 60秒 十秒 四元 四秒 一次 八元 二秒 四秒 一口 一杯 五杯 一元 一杯 兩元 60秒 十秒 四元"],
  order: [2, "一口 一命 兩命 一命 一命 一次 3分鐘 十二次 一次 一口 一命 兩命 一命 一命 一次 3分鐘"],
  react: [2, "兩分 一口 三分 兩分 一分 三秒 五回合 三秒"],
  shout: [2, "一口 五秒 七十五秒 四人 兩人"],
  tug: [2, "一口 一次 兩倍 十八拍 五秒"],
  timer: [2, "一口 四十五秒 零秒 一回合 兩秒 二回合 三回合 0.30秒 兩口 一口 一回合 一口 一口 0.30秒 兩口 一回合"],
  liar: [2, "五顆 一口"],
  bowl: [2, "四顆 兩顆 四顆 兩顆 一口 一口 一口 三顆 四顆 兩次 一次 兩口 一口"],
  gate: [2, "兩張 三張 三口 四口 兩張 一口 三張 兩勝 三人 兩口 三口 四口 兩張 一口 三張"],
  spy: [3, "一口 七人 三人 一口 一次"],
  sneak: [3, "兩口 一口 三張 兩票 一口 四人 一次 四人"],
  haunt: [2, "一口 一口 兩格 一格 十三格 十二題 一口 兩倍 十三格 八秒 三秒 八秒"],
  raid: [2, "一口 一口 一次 三倍 兩次 五倍 一回合 兩人 三回合 三顆 一口 八回合 一口 一人 一口 二十秒 十秒 十五秒"],
  far: [2, "一口 兩人 兩人 一口"],
  stroke: [3, "一張 一次 兩口 一口 四人 六人 七人 十五秒 一口 一次 兩勝 一口 兩口 兩勝"],
  fib: [2, "一口"],
  cipher: [4, "一口 兩口 兩人 二十張 七張 六張 五張 一張 四次"],
  bottle: [2, "一次 兩口 一口"],
  bomb: [2, "一口 三人 五十秒 六人 一人 四秒 二十三秒 六人 一人 兩秒半"],
  mine: [2, "三顆 三顆 兩口 兩次 五人 一次 一口 一口 一口"],
  king: [2, "一口 兩口 四張 兩口 一口 一口 一人 三次 二十秒 兩口"],
  shrimp: [2, "兩口 一口 一口 一口"],
  draw: [3, "一口 兩口 十二秒"],
  chain: [3, "一口 二十秒 三十秒 六秒 一張 二十秒"],
  sheep: [2, "兩口 六杯 一杯 一杯 兩口"],
  quip: [3, "兩人 一題 一口 兩票 五十分 二十分 五人 兩題 六人 一題 六人"],
  sign: [3, "一口 一票"],
  brow: [2, "一口 兩人 八人 十五秒 三人 兩人"],
  soup: [3, "三次 一口 一口 一口 一口 一口 一口"],
  gossip: [3, "一口 兩口 十五秒 一口 三口 兩口"],
  letter: [3, "一口 三口 一口"],
  likely: [3, "一口 一口 兩口 一口 一口 兩口 一口 二十秒"],
  never: [2, "一口 兩人 一口 三人 一人 一口"],
  minor: [3, "一口 兩口 四十秒 一次 一口 一口 一口"],
  know: [2, "一口 兩人 兩口 兩人 一口 一口"],
  wave: [2, "十格 一口 一次 兩人 二十五格"],
  deep: [1, "一題 四杯"],
};
assert.deepEqual(Object.keys(rules).sort(), Object.keys(GAMES).sort());
let count = 0;
for (const [k, d] of Object.entries(GAMES)) {
  for (const steps of [d.how, d.localHow].filter(Boolean)) {
    assert.ok(Number.isInteger(d.lead) && d.lead >= 3 && d.lead <= 4 && d.lead <= steps.length, d.n + " 重點步數");
    const lead = steps.slice(0, d.lead);
    assert.ok(lead.every(h => typeof h === "string" && h.trim()), d.n + " 重點空白");
    const brief = lead.join("");
    assert.ok([...brief].length <= 50, d.n + " 重點超過五十字");
    if (k !== "deep") {
      assert.match(brief, /喝|輸|贏/, d.n + " 缺少喝或輸贏");
      assert.ok(units(brief).some(u => u.endsWith("口")), d.n + " 缺少口數");
    }
  }
  const text = copy(d), [min, labels] = limits[k];
  assert.equal(d.min, min, d.n + " 最低人數");
  assert.deepEqual(units(text), units(labels), d.n + " 說明數量或單位有變");
  for (const [phrase, path, code] of rules[k]) {
    assert.ok(text.includes(phrase), d.n + " 說明找不到 " + phrase);
    let actual = source(path);
    if (path === "shared/games.js" && !d.score && !code.startsWith("CLUES")) {
      const start = actual.indexOf("\n  " + k + ": ");
      assert.ok(start >= 0, k);
      actual = actual.slice(start).split("\n  },")[0].split("\n  }),")[0];
    }
    assert.ok(actual.includes(code), d.n + " 請核對「" + phrase + "」與 " + path + " 的 " + code);
    count++;
  }
}

// 從畫面讀回數值，直接跟模組匯出值和實際計分比。
function check(k, unit, ...values) {
  const labels = units(copy(GAMES[k]));
  for (const value of values) {
    const label = value + unit, i = labels.indexOf(label);
    assert.ok(i >= 0, GAMES[k].n + " 缺少 " + label);
    labels.splice(i, 1);
  }
}
check("brawl", "秒", arena.DOWN, arena.MATCH, arena.RUSH);
check("sumo", "秒", sumo.MATCH, sumo.LAST, sumo.OVER);
check("snake", "秒", snake.EARLY, snake.LIMIT);
check("raid", "倍", raid.power(1), raid.power(2));
check("raid", "回合", raid.MAXR);
check("react", "回合", react.ROUNDS);
check("react", "分", ...react.PTS, react.OOPS);
check("react", "秒", react.HITW / 1000);
check("rush", "關", rush.N, rush.N - rush.DOUBLE);
check("rush", "分", rush.rushPoints(0, 0, false), rush.rushPoints(0, 0, true) - rush.rushPoints(0, 0, false), bonus("rush"));
check("bang", "分", bonus("bang"));
check("tug", "拍", tug.BEATS.length);
check("tug", "秒", Math.round(tug.END - tug.MASH));
check("tray", "秒", mini.TRAY_LIMIT);
check("order", "分鐘", mini.ORDER_LIMIT / 60);
check("shout", "人", teamMin("shout"));


// 真正開局，驗證人數分界、倒數與各模式。
function room(k, n, option) {
  const t = new Table(freshState("room"));
  for (let i = 0; i < n; i++) t.addPlayer("p" + i, "同桌" + i, [0,0]);
  const h = t.S.host;
  t.act(h, "lob", k);
  if (option !== undefined) t.act(h, "opt", option);
  t.act(h, "start");
  assert.equal(t.S.game, k);
  return t;
}
for (const n of [2, 3, 4, 5, 6, 7, 10]) {
  assert.equal(room("slide", n).S.g.per, n <= 4 ? 3 : 2);
  assert.equal(room("seat", n, 0).S.g.lv, n <= 3 ? 2 : 1);
  assert.equal(room("seat", n).S.g.lv, 1);
  assert.equal(Object.keys(room("seat", n).S.g.cpu || {}).length, Math.max(0, 4 - n));
  assert.equal(room("timer", n).S.g.rs, 3);
  if (n >= 3) assert.equal(room("spy", n).S.g.spy.length, n >= 7 ? 2 : 1);
}
for (const [n, option, low, high] of [[2,0,18,50],[2,1,9,23],[10,0,34,66],[10,1,19,33]]) {
  const t = room("bomb", n, option);
  t.now = () => 1000;
  t.act(t.S.host, "light", null, t.S.g.r);
  const sec = (t.S.g.due - 1000) / 1000;
  assert.ok(sec >= low && sec < high);
}
check("chain", "秒", GAMES.chain.secs({ md: 2 }, "draw"));
check("raid", "秒", raid.LIMIT[1]);
const intro = source("js/app.js");
assert.ok(intro.includes("團體戰贏兩分，單挑贏一分") && intro.includes("輸隊另喝兩口"));
assert.ok(source("shared/engine.js").includes("w === null ? 0 : duel ? 1 : 2"));
assert.ok(source("shared/engine.js").includes('this.drink(L[1 - w], 2, "輸了對抗賽")'));

// 減量看本次記帳前的口數。對抗賽只適用累計減量。
const note = source("js/app.js");
assert.ok(note.includes("已滿八口") && note.includes("連兩局被點名"));
for (const [sips, chain, cup, expected] of [[7,0,false,3],[8,0,false,1],[0,1,false,1],[0,1,true,3],[8,1,true,1]]) {
  const t = new Table(freshState("room"));
  t.addPlayer("a", "阿宏", [0,0]);
  t.P("a").sips = sips;
  Object.assign(t.S, { g: { ph: "play" }, historyBook: { chain: { a: chain } }, cup: cup ? { ph: "play" } : null });
  t.drink(["a"], 3);
  assert.equal(t.P("a").sips - sips, expected);
}
console.log("PASS", Object.keys(rules).length, "款", count, "組文案與判定，另驗計分、時限和減量");
