import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GAMES, ANTE } from "../shared/games.js";
import { Table, freshState, teamMin } from "../shared/engine.js";
import * as arena from "../shared/arena.js";
import * as raid from "../shared/raid.js";

// 解析繁中數字，保留小數和單位。
const number = s => {
  if (!isNaN(+s)) return +s;
  const digit = c => "零一二三四五六七八九".indexOf(c === "兩" ? "二" : c);
  if (!s.includes("十")) return digit(s);
  const [a, b] = s.split("十");
  return (a ? digit(a) : 1) * 10 + (b ? digit(b) : 0);
};
const units = s => Array.from(s.matchAll(/(\d+(?:\.\d+)?|[零一二兩三四五六七八九]?十[一二三四五六七八九]?|[零一二兩三四五六七八九])\s*(秒半|秒|口|分鐘|分|人|回合|題|格|杯|命|元|倍|票|層|拍|公尺|次|關|張|顆|勝)/g), m => number(m[1]) + m[2]);
const copy = d => [d.d, ...d.how, ...d.localHow || [], ...d.coopHow || [], d.lc, ...d.oh || [], ...d.o || []].join("。");
const files = new Map();
function source(path) {
  if (!files.has(path)) files.set(path, readFileSync(new URL("../" + path, import.meta.url), "utf8"));
  return files.get(path);
}

// 未匯出的判定以相鄰運算式鎖定，避免相同數字在別款出現就過關。
const rules = {
  brawl: [["60 秒","shared/arena.js","MATCH = 60"],["一口", "shared/games.js", "T.judge(points,why,result"]],
  slide: [["勝負","shared/slide.js","y >= ZONES[2] ? 3"],
    ["每人三杯", "shared/slide.js", "cupsPer = () => 3"],
    ["每輪五秒", "shared/slide.js", "AIM = 5000"],
    ["滑出桌零分", "shared/slide.js", "y > LEN ? 0"],
    ["被撞落再扣一分", "shared/slide.js", "minus: 1, plus: 0"],
    ["最低喝一口", "shared/slide.js", "T.judge(points,"],
  ],
  splash: [
    ["醒來保護一秒","shared/splash.js","b.safe=w.t+1"],
    ["分隊喝法","shared/games.js",'teamRule: "輸的整隊各喝一口"'],
    ["45 秒","shared/splash.js","LIMIT = 45"],
    ["得一分","shared/splash.js","w.sc[by.tm]++"],
    ["被泡一秒","shared/splash.js","by === b ? .36 : 1"],
  ],
  tank: [
    ["60 秒", "shared/tank.js", "left: 60"],
    ["打爆一台", "shared/tank.js", "b.dead = w.t + .55"],
    ["並列最低一起喝一口","shared/games.js","over: matchResult"],
    ["得一分", "shared/tank.js", "w.sc[k.tm]++"],
  ],
  gun: [["放倒加一分", "shared/gun.js", "w.sc[k.tm]++"],["倒下只記次數", "shared/gun.js", "if (credit) { o.d++; }"],["倒下中斷連擊", "shared/gun.js", "o.down = .58; o.st = 0"]],
  sumo: [["勝負","shared/sumo.js","b.ko - b.misses"]],
  floor: [["勝負","shared/floor.js","n: -b.falls"]],
  dodge: [
    ["一口", "shared/games.js", "over: matchResult"],
    ["得一分", "shared/dodge.js", "score:k"],
    ["45 秒", "shared/dodge.js", "left: 45"],
    ["輪流每人 20 秒", "shared/dodge.js", "w.left=20"],
  ],
  race2: [["勝負","shared/race2.js","time ? p.time === time : p.s === s"]],
  tag: [["勝負","shared/tag.js","a.misses - b.misses"]],
  seat: [["勝負","shared/seat.js","b.rd - a.rd"]],
  snake: [["勝負","shared/snake.js","eater.len+=f[3]"],["45 秒","shared/snake.js","LIMIT = 45"],["少一半","shared/snake.js","Math.round(s.len/2)"]],
  run: [
    ["點一下就跳", "shared/games.js", "Math.max(r.start,r.jump+flight)"],
    ["撞到會摔一下", "shared/games.js", "r.start = hit + .24"],
    ["吊牌別跳","shared/games.js",'const high = o.t==="sign"'],
    ["連續對準中心落地衝更快", "shared/games.js", "Math.min(6,r.streak)*6"],
    ["全同分免喝", "shared/engine.js", "const split=points[first]!==points[last]"],
    ["跑最短的喝一口", "shared/games.js", "T.judge(points,team?"],
    ["點一下就跳", "shared/games.js", "bot:runBot, limit: 25000"],
  ],
  rush: [
    ["過一關得一分", "shared/rush.js", "if (ok) w.score++"],
  ],
  roach: [
    ["打到貓扣分", "js/arcade.js", "Math.min(n, 2)"],
  ],
  catch: [
    ["接到辣椒扣分", "js/arcade.js", "Math.min(n, 3)"],
  ],
  stack: [
    ["落空結束", "shared/mini.js", "ad>=cur.w"],
  ],
  bang: [
    ["敲中得分", "shared/bang.js", "score++"],
  ],
  tray: [
    ["全掉光就結束", "shared/mini.js", "w.done = !n"],
  ],
  order: [
    ["點對最少", "shared/mini.js", "w.score++"],
  ],
  react: [["勝負","shared/react.js",'Array(ROUNDS).fill("pair")'],
    ["拍錯扣分", "shared/games.js", "RX.score(v)"],
  ],
  shout: [
    ["七十五秒", "shared/shout.js", "LEN = 75"],
    ["五秒", "shared/shout.js", "FLEN = 5"],
    ["四人", "shared/engine.js", "k === \"shout\" || k === \"brow\" ? 4"],
    ["每隊至少兩人", "shared/games.js", "[s.A, s.B].some(l => l.length < 2)"],
  ],
  tug: [["勝負","shared/tug.js","(w.sum[1]*a-w.sum[0]*b)/(a*b)"],["八拍","shared/tug.js","BEATS[7]"],["五秒","shared/tug.js","END=MASH+5"]],
  timer: [["勝負","shared/games.js","Math.abs(x-goal)"],
    ["五到十二秒", "shared/games.js", "5+T.rnd(8)"], ["晚三秒","shared/games.js","g.goal*10+3000"],
  ],
  liar: [["勝負","shared/games.js","z===f || z===1"],["五顆", "shared/games.js", 'roll(T, 5)']],
  bowl: [["勝負","shared/games.js","sibala(g.c[i])[0]"],
    ["擲四顆", "shared/games.js", "roll(T, 4)"],
  ],
  gate: [["押幾分加幾分","shared/games.js",'outs[id]==="in"?bet[id]'],["同點扣兩倍","shared/games.js",'outs[id]==="post"?-2*bet[id]:-bet[id]'],["不射扣一分","shared/games.js","!bet[id]?-ANTE"],["最低喝一口","shared/games.js",'"總分最低"']],
  nine: [["大小","shared/games.js",'dir==="up"?diff>0:diff<0'],["幾張喝幾口","shared/games.js","n=pile.c.length"],["收掉","shared/games.js","if (!ok) pile.out=n"],["記帳","shared/games.js",'this.pay(T,g,p,n,"猜錯")']],
  spy: [["臥底跟好人一樣多", "shared/games.js", 's >= a.length - s']],
  sneak: [["勝負","shared/sneak.js","!caught&&g.v[i]!==thief"],["十五秒", "shared/sneak.js", "clock(T,15)"],["五次","shared/sneak.js","GOAL = 5"],["鬆手按回","shared/sneak.js","if(g.held && g.release && g.wine>0)"]],
  haunt: [["勝負","shared/haunt.js","g.pos[i] === back"],["十題", "shared/haunt.js", "MAXR = 10"],["六秒","shared/haunt.js","T.now() + 6000"]],
  raid: [["勝負","shared/raid.js","guard.length < g.k"],["五回合", "shared/raid.js", "MAXR = 5"],["四秒","shared/raid.js","T.now()+4000"]],
  far: [["勝負","shared/games.js","Math.abs(no[i]-g.cards[i][1])/g.cards[i][1]"],["最遠", "shared/games.js", '1/(1+d(i))']],
  stroke: [["抓到","shared/games.js","g.top[0]===g.fake"],["沒抓到","shared/games.js","g.top.length!==1"],["輪流畫一筆","shared/games.js","i:0,n:1,ink:[]"],["六秒","shared/games.js","limit(T,6)"],["投票","shared/games.js","count*2<need.length"],["冒牌", "shared/games.js", 'i === g.fake']],
  fib: [
    ["不抽樣","shared/games.js","const box=[...submitted.values()]"],
    ["答對","shared/games.js","points[p]=1"],
    ["騙人","shared/games.js","points[id]+=caught.length"],
    ["漏交優先","shared/games.js","hitLosers:missed"],
    ["填答差距","shared/games.js","Math.abs(Number(own[0])-Number(g.a))"],
    ["投票上限","shared/games.js","Math.min(15,8+box.length)"],
  ],
  cipher: [
    ["每隊至少兩人", "shared/games.js", "t.A.length < 2 || t.B.length < 2"],
    ["二十張", "shared/games.js", "length: 20"],
    ["先手七張", "shared/games.js", "Array(7).fill(fst)"],
    ["後手六張", "shared/games.js", "Array(6).fill(1 - fst)"],
    ["五張", "shared/games.js", "CLUES = 5"],
    ["各喝一口", "shared/games.js", 'T.drink(lose, 1, boom ?'],
    ["四次", "shared/games.js", "g.idle > 3"],
  ],
  bottle: [
    ["一口", "shared/games.js", "1, \"放棄挑戰\""],
  ],
  bomb: [
    ["傳過又沒被炸","shared/games.js","i!==g.t && T.active(i) && g.passed?.[i]"],
    ["立即傳","shared/games.js",'if (a==="pass" && p===g.t) return this.relay(T,g,false)'],["過半","shared/games.js","Math.floor(pool.length/2)+1"],
    ["一口", "shared/games.js", "1, \"炸彈爆了\""],
  ],
  mine: [["十秒","shared/games.js","limit(T,10)"],["同時選瓶","shared/games.js",'ids.length>=7?2:3'],["踩到雷","shared/games.js","hitLosers=g.ids.filter(i=>g.sc[i]>0)"],["一口","shared/games.js",'T.judge({},"踩到地雷",{rows:g.ids.map(i=>[i,g.sc[i]])},{hitLosers})']],
  king: [["國王","shared/games.js",'T.draw("king",C.KING_TASKS)'],["十秒","shared/games.js","acting:false,v:{},...limit(T,10)"],["同票","shared/games.js","const lose=g.pair.filter(i=>i!==champion)"],["棄演","shared/games.js","hitLosers:[quit]"],["先演","shared/games.js","acting:true,actor:0,to:id,c:x-1,...limit(T,10)"]],
  shrimp: [["勝負","shared/games.js","g.bets[p]===g.rk[0]"],["八秒","shared/games.js","limit(T,8)"],["最後一名喝一口","shared/games.js",'T.drink(lose,1,"押到最後一名")']],
  draw: [["勝負","shared/games.js","g.gain[room.t]=n"],["十五秒","shared/games.js","limit(T,15)"],["首猜先中五分","shared/games.js","Math.max(3,5-g.hits.length)"],["鎖三秒","shared/games.js","g.locks[p]=T.now()+3000"]],
  chain: [["最高票","shared/games.js","T.pick(totals.top)"],["逐格","shared/games.js",'map(([,x])=>x.join("/"))'],["白卷","shared/games.js","g.blank.filter"],["英雄免喝","shared/games.js","x!==g.hero"]],
  sheep: [
    ["系統發牌","shared/sheep.js","[id,T.rnd(2)]"],
    ["猜錯或被抓","shared/sheep.js","late||!right?x:card?p:null"],
    ["合計最低","shared/sheep.js","high===low?[]:played.filter(id=>g.points[id]===low)"],
    ["五秒","shared/sheep.js","step===\"play\"?5:6"],
    ["三輪","shared/sheep.js","g.round<3"],
    ["一口","shared/sheep.js","T.drink(lose,1,"],
  ],
  quip: [
    ["平票","shared/quip.js","low===high?[]"],
    ["最低","shared/quip.js","n[i]===low"],
    ["缺答","shared/quip.js","miss.length?miss"],
    ["五秒","shared/quip.js","clock(T,5)"],
    ["一口","shared/quip.js","T.drink(lose,1,"],
  ],
  sign: [["結算","shared/sign.js","g.picks=Object.fromEntries"],
    ["不能自投","shared/sign.js","!c.ids.includes(p)"],["一票","shared/sign.js","voters.filter(p=>choice(p)===own).length"],
    ["最高票都能指定","shared/sign.js","z.n>0&&z.n===g.tab[0].n"],["空白不投","shared/sign.js","g.cards.some(c=>c.ids.includes(i))"],
    ["一口","shared/sign.js","T.judge({},why,{why,named:g.v,v:{}},{hitLosers:lose,hitWinners:g.top})"],
  ],
  brow: [
    ["六十秒","shared/brow.js","60000*(i+1)/team.length"],
    ["同隊","shared/brow.js","refs:by"],
    ["僅隊友","shared/brow.js","g.refs.includes(p)"],
    ["比總數","shared/brow.js","team:g.pt"],
    ["六題","shared/brow.js","goal:6"],
    ["猜中直接得分","shared/brow.js","if(hit){g.n++;g.pt[g.side]++;}"],
    ["對手撤分","shared/brow.js","g.pt[g.side]--"],
    ["自動開始","shared/brow.js","auto:true"],
    ["一口","shared/brow.js","T.drink(lose,1,"],
  ],
  soup: [
    ["返回問答","shared/soup.js","a===\"back\""],
    ["沒人問","shared/soup.js","if(!g.n)"],
    ["九十秒","shared/soup.js","TIME=90"],
    ["破案","shared/soup.js","T.drink([g.t],1,"],
    ["沒破案","shared/soup.js","T.drink(lose,1,"],
  ],
  gossip: [["勝負","shared/gossip.js","e.guess&&(e.fill||e.p===e.guess)?e.p:e.x"],
    ["配一人","shared/gossip.js","deck[(i+1)%deck.length]"],["三選一","shared/gossip.js","[0,1,2].map"],
    ["最多一口", "shared/gossip.js", 'T.judge({},"沒交、猜錯或被認出",{v:{},L:[],why:"猜對作者喝，猜錯自己喝"},{hitLosers:lose,hitWinners:safe})'],
  ],
  letter: [
    ["實投票數","shared/games.js","voters=eligible.filter(i=>g.v[i])"],
    ["猜對不能點","shared/games.js","!g.e.authors.includes(g.e.votes[p])"],
    ["不抵免","shared/games.js","const lose=[...new Set([...g.missing,...hits])]"],
    ["最多抽四封", "shared/games.js", "draw.slice(0,4)"],
    ["過半猜中作者喝","shared/games.js","hits>voters.length/2"],
    ["一口","shared/games.js","T.judge({},why,{why,v:{},box:g.log.map(e=>[e.authors[0],e.q,e.authors]),tab:[]},{hitLosers:lose,hitWinners:wins})"],
  ],
  likely: [["勝負","shared/votes.js","totals[i] === high"],
    ["一口", "shared/votes.js", "1, \"最高票\""],
  ],
  never: [["勝負","shared/votes.js","far > 0 && diff(i) === far"],
    ["一口", "shared/votes.js", "1, \"猜得最遠\""],
  ],
  minor: [["勝負","shared/votes.js","a < b ? 0 : 1"],
    ["一口", "shared/votes.js", "1, \"站錯邊\""],
  ],
  know: [["勝負","shared/talk.js","allWrong ? [g.t]"],
    ["一口", "shared/talk.js", '1, allWrong ? "沒人猜中" : "不夠懂他"'],
  ],
  wave: [
    ["有兩人以上猜", "shared/talk.js", "T.local || L.length < 2"],
    ["十格內", "shared/talk.js", "!safe.includes(x[0]) && x[1] > 10"],
    ["二十五格", "shared/talk.js", "all = mi > 25"],
    ["各喝一口", "shared/talk.js", "1, all ? \"提示太爛\""],
  ],
  deep: [
    ["不用喝", "shared/talk.js", "\"closeTalk\""],
  ],
};
const limits = {
  brawl: [2],
  slide: [2],
  splash: [2],
  tank: [2],
  gun: [2],
  sumo: [2],
  floor: [3],
  dodge: [2],
  race2: [2],
  tag: [3],
  seat: [2],
  snake: [2],
  run: [2],
  rush: [2],
  roach: [2],
  catch: [2],
  stack: [2],
  bang: [2],
  tray: [2],
  order: [2],
  react: [2],
  shout: [2, "一口 五秒 七十五秒 四人 兩人"],
  tug: [2],
  timer: [2],
  liar: [2],
  bowl: [2],
  gate: [2],
  nine: [2],
  spy: [4],
  sneak: [3],
  haunt: [2],
  raid: [2],
  far: [2],
  stroke: [4],
  fib: [3],
  cipher: [4, "一口 一口 兩人 二十張 七張 六張 五張 一張 四次"],
  bottle: [3],
  bomb: [2],
  mine: [3],
  king: [3],
  shrimp: [2],
  draw: [3],
  chain: [4],
  sheep: [3],
  quip: [4],
  sign: [3],
  brow: [2],
  soup: [3],
  gossip: [4],
  letter: [4],
  likely: [3],
  never: [3],
  minor: [3],
  know: [2],
  wave: [2, "十格 一口 一次 兩人 二十五格"],
  deep: [1],
};
// 每款經核對的介紹、動作、勝負與喝法。改字時同步核對下方判定。
const reviewed = {
  brawl: ["追著蓋最多的人打，最後一擊搶一半", "左手走去撿蓋，右手朝對手拖住連打", "尾刀搶一半進位，同蓋比擊倒", "墊底的人各喝一口", "尾刀搶一半進位，比全隊總蓋數"],
  slide: ["每人三杯，杯底停紅區拿三分", "按住杯子往前推，放手越快滑越遠", "杯底紅區三分，被撞掉再扣一分", "三輪總分最低各喝一口", "杯底紅區三分，被撞掉再扣一分"],
  splash: ["路口放球堵對手，轉彎躲十字水花", "水球會擋路，放完就轉彎躲水花", "每噴到一名對手加一分，最高分贏", "最低分的人各喝一口", "每噴到一名對手加一分，隊友不暈"],
  tank: ["白圈亮就點射，砲彈能反彈一次", "左手開車，右手點射白圈或拖曳瞄準", "打爆一台加一分，最高分贏", "最低分的人各喝一口", "打爆坦克得分，全隊總分高就贏"],
  gun: ["邊走邊射，搶槍放倒對手", "左手走位，右手按住追射或拖曳瞄準", "踩槍換武器，放倒一人加一分", "分數最低的人喝一口", "放倒加一分，全隊合計"],
  sumo: ["推杯走位，按衝把對手撞下桌", "滑動走位，朝對手按衝", "撞人下桌加一，落桌扣一", "分數最低的人喝一口", "撞人下桌加一，落桌扣一"],
  floor: ["踩過的磚會裂，跳過洞、撞開對手", "滑著走，看到洞就按跳", "跳過破洞，撞開對手，摔最少就贏", "摔最多次的人各喝一口", "全隊合計摔得少就贏"],
  dodge: ["搶中線飯糰，看到對手舉球就閃", "左手搶飯糰，右手點丟或拖準放手丟", "打中對手得一分，最高分贏", "分數最低的人喝一口", "打中對手得一分，全隊總分高就贏"],
  race2: ["甩尾抄近路，搶先送到！", "左右滑轉向，順彎滑到冒煙就放手", "氮氣亮就按，最先送到的人贏", "最後一名喝一口", "左右滑轉向，順彎冒煙就放手", "輪流按開始，跑完一圈最快的贏", "最後一名喝一口", "全隊名次加總小的贏，同分看誰先到"],
  tag: ["帶炮追人，碰到對手就傳炮", "滑動走，按傳直跑，碰到對手才傳炮", "被炸最少次的人贏", "被炸最多次的人喝一口", "全隊被炸的次數越少越好"],
  seat: ["點地板卡位，音樂停就點空椅", "點地板卡位，音樂停就點空椅", "搶到最後一張就贏", "第一輪沒坐到的人喝一口", "場上只剩自己隊就贏"],
  snake: ["搶大滴長得快，收鍋比誰長", "推圓盤用臉吃酒滴，大滴長更多", "撞敵蟲或鍋邊少一半，對撞都扣", "收鍋時最短的人各喝一口", "同色可穿，撞異色或鍋邊少一半"],
  run: ["點一下跳過路障，吊牌下別跳", "點一下跳過路障，兩個靠近一起跳", "吊牌下別跳，落地越準跑越遠", "最短的人喝一口，同距離比誰摔得少", "全隊比總距離，沒跳不計距離"],
  rush: ["看大字點或滑，八關搶快！", "看大字點或滑，八關各一分", "分高的贏，同分先完成的贏", "墊底的人各喝一口", "比全隊平均分，同分不比快"],
  roach: ["十五秒拍小強，別打到店貓！", "看到蟑螂就點，別點到貓", "小強加一，貓扣二，最高分贏", "分數最低的人喝一口"],
  catch: ["滑盤搶毛豆，小心辣椒倒扣三分！", "左右滑盤子接毛豆", "毛豆加一分，辣椒扣三分", "分數最低的人喝一口"],
  stack: ["對準再放，一籠落空就收攤！", "上下對齊就點一下放蒸籠", "放歪會變窄，疊得最高贏", "疊得最矮的人喝一口", "看全隊平均疊得多高"],
  bang: ["看準圓牌進圈，跟著節奏敲碗！", "圓牌進圈就點同顏色的碗", "敲中加一，正中加二，敲錯扣一", "分數最低的人喝一口"],
  tray: ["反向拖穩酒杯，當心客人撞桌！", "杯子往哪滑，就往反方向拖托盤", "先比剩杯，再比撐多久及各杯總秒數", "剩下杯子最少的人喝一口", "看全隊平均能留下幾杯"],
  order: ["照順序點菜，三輪共十五道！", "紅牌先記，黃牌亮再照順序點菜", "點錯停這輪，累計點對最多贏", "點對最少道菜的人喝一口", "看全隊平均點對幾道菜"],
  react: ["兩杯一樣就拍，比五回合手速！", "看到一樣的飲料就拍螢幕", "最快加二，最慢或漏拍扣一，錯扣二", "分數最低的人喝一口"],
  tug: ["跟鼓點拉八拍，最後連點搶分", "黃圈貼鼓點一下，八拍後連點五秒", "敲準加五分，隊平均高的贏", "輸的那隊每人喝一口", "黃圈貼鼓點一下，八拍後連點五秒", "輪流比力氣，力氣最大的人贏", "力氣最小的人喝一口"],
  timer: ["不看鐘，誰能準時喊停？", "看到開就默數，數到指定秒數按停", "最接近目標的人贏", "離目標最遠的都喝一口"],
  liar: ["猜全桌有幾顆，不信就抓！", "按住看骰，喊全桌幾顆，一點萬用", "別人喊太多，按抓就贏", "抓錯或吹牛被抓的人喝一口"],
  bowl: ["點數比大小，留著還是再擲？", "點留著收手，或點再擲換整碗", "消一對加剩下兩顆，四顆同點最大", "點數最小的都喝一口"],
  gate: ["看自己兩張牌押分，三輪比總分", "第三張落在中間，押幾分加幾分", "射偏扣，同點扣兩倍，不射扣一分", "三輪總分最低的喝一口"],
  nine: ["九疊牌猜大小，猜錯照張數喝！", "點一疊或好幾疊，各猜大或小", "猜對就疊上去，同點也算猜錯", "猜錯那疊收掉，疊幾張就喝幾口"],
  spy: ["讀線索，選人再按投他", "各寫一句，出局也能投票", "臥底跟好人一樣多就贏", "抓光臥底就贏，輸方各喝一口"],
  sneak: ["抬頭看大家的手，抓偷喝的賊", "都按住，賊隔兩秒鬆手按回共五次", "偷不完或獨得最高票，賊喝", "賊逃走才罰猜錯，漏投也喝一口"],
  haunt: ["答對往前跑，別讓鬼追上。", "看題目，趕快點正確答案", "答對走兩格，最快多走一格", "被抓或最後離鬼最近的喝一口"],
  raid: ["喊好幾個人擋，剩下的人打魔王。", "商量好誰按打、誰按擋", "盾夠才打得中，五回合內打倒魔王", "輸了就由出力最少的人喝一口"],
  far: ["猜一個數字，看誰差得最遠。", "看題目，輸入你猜的整數", "猜得最接近答案的人贏", "差最多的人喝一口", "輪流看題目，輸入你猜的整數", "各猜各的，誤差百分比最小的贏", "誤差百分比最大的人喝一口"],
  stroke: ["合畫揪出只知道類別的冒牌畫家", "輪流畫一筆，六秒後自動交棒", "票數相同再選，再平都不用喝", "抓到他喝，猜錯真人各喝一口"],
  fib: ["掰個數字，騙到越多人分越高","填整數再猜，答對得一分","騙一人加一分，同分比誰填得近","漏交先喝，否則最低喝一口"],
  bottle: ["點瓶子轉，指到誰就換誰挑戰", "點瓶子轉，指到你就十秒內選題", "說真心話或演大冒險，按做完了", "放棄或超時喝一口，換你點瓶子"],
  bomb: ["喊完快傳，亂喊就退回去！", "照題目喊個詞，喊完就傳", "重複或離題，其他人過半按退回", "炸在誰手上，誰就喝一口", "按開始，喊完按傳再交手機", "重複或離題，全桌喊退就按退回", "炸在誰手上，誰就喝一口"],
  mine: ["看瓶蓋猜雷，活到最後就贏！", "各點一瓶，撞瓶抽籤換瓶", "瓶蓋數字是上下左右的雷數", "踩雷就出局，喝一口", "按開始再選瓶，每輪反過來選", "瓶蓋數字是上下左右的雷數", "踩雷就出局，喝一口"],
  king: ["國王叫兩人上台，台下票選誰好笑", "國王點兩號，十秒內按我演完了", "棄演直接輸，演完台下投好笑的", "票少喝一口，零票或同分兩人都喝"],
  shrimp: ["今晚全桌替一隻蝦喊到燒聲！", "點一隻你看好的蝦下注", "押中第一名才算贏", "押到最後一名的人喝一口"],
  draw: ["看圖搶答，猜錯等三秒再猜", "首猜依序5、4、3，補中1分", "最多猜三次，猜錯等三秒", "輪流畫，總分最低各喝一口"],
  chain: ["看圖猜話，哪一格傳得最歪？", "畫猜接力，投別人最歪的一格", "最高票贏，票數相同就抽一格", "白卷喝一口，否則題主點輸家喝"],
  sheep: ["端菜騙下家，三輪比誰贏得多","看真假，選句話騙下家","吃真掀假，猜對或騙到都贏一盤","三輪合計贏最少盤的各喝一口"],
  quip: ["每人寫一句，投給別人最好笑的。","填空後投別人，互捧不算","同組最高票贏，撞句合併","缺答或同組票最少喝一口"],
  sign: ["誰的店名最好笑？一人一票。", "掛店名，投別人一票", "票票都算，最高票都能點人", "被點或沒交都只喝一口"],
  brow: ["舉著猜，隊友按猜對，對手抓犯規","貼額頭猜，意思對就算一題","同分時，跳過和犯規合計少的贏","六十秒猜對較少，整隊各喝一口","貼額頭聽提示，隊友按猜對","六十秒猜六題，意思對就算","不到六題，全桌各喝一口"],
  soup: ["故事只講一半，真相藏在哪一句？","輪流問是非題，湯主回答","湯主認定破案就輸，否則猜方輸","輸的一方每人喝一口"],
  gossip: ["加句口頭禪，看誰認得出你。", "各寫一句，猜一次誰虧你", "猜對作者喝，猜錯自己喝", "沒交也算，每人最多喝一口"],
  letter: ["先猜完再拆信，藏好你的口氣。", "最多四封，過半猜中作者喝", "否則作者點猜錯或漏投的喝", "空白也算，每人最多喝一口"],
  likely: ["最像誰？投完看誰拿最多票。", "讀完題目，點最像的朋友", "別成為全桌的首選就安全", "拿到最多票的人喝一口", "數三秒，一起指最像題目的朋友", "別被最多人指到就安全", "最多人指的人喝一口"],
  never: ["匿名答有沒有，再猜幾人做過。", "點有沒有做過，再猜全桌做過的人數", "連自己也算，猜得最準的人贏", "人數猜得差最多的人喝一口"],
  minor: ["猜朋友會選哪邊，跟多數就贏。", "兩個選項，點人會比較多的那邊", "跟多數人選同一邊就贏", "人少那邊每人喝一口"],
  know: ["猜主角的選擇，全猜錯就換他喝。", "主角先選，大家點他可能選的答案", "猜中主角的選擇就贏", "猜錯喝一口，全錯換主角喝一口"],
  deep: ["一桌一題，聊完再換，不計輸贏。", "聊完按下一題，想繼續就按等等", "想接話就說，這桌不比輸贏", "全桌都不用喝"],
};
assert.deepEqual(Object.keys(reviewed).sort(),Object.keys(GAMES).sort());
assert.deepEqual(Object.keys(rules).sort(), Object.getOwnPropertyNames(GAMES).sort());
assert(source("shared/engine.js").includes("if (result.lose.length) this.drink(result.lose,1,why)"));
let count = 0;
for (const k of Object.keys(rules)) {
  const d = GAMES[k];
  const text = copy(d), [min, labels] = limits[k];
  assert.equal(d.min, min, d.n + " 最低人數");
  if (d.retired) {
    assert.deepEqual(units(text),units(labels),d.n);
  } else {
    assert.equal(d.lead,3,d.n);
    assert.deepEqual([d.d,...d.how,...d.localHow || [],...d.coopHow || [],...(d.teamGoal ? [d.teamGoal] : [])],reviewed[k],d.n+" 請核對動作、判定和喝的人");
    for (const steps of [d.how,d.localHow,d.coopHow].filter(Boolean)) {
      assert.equal(steps.length,3,d.n);
      for (const line of steps) {
        assert.ok([...line].length>=6 && [...line].length<=(["fib","brow","sheep","soup","quip"].includes(k)?15:18),d.n+" "+line);
        assert.doesNotMatch(line,/[。！？；]|平手|並列|同票|平票|逾時|斷線|棄權|互投|免喝|沒動|沒投|沒答|沒寫/);
      }
      assert.doesNotMatch(steps.slice(0,2).join(""),/喝一口/);
      // 九疊牌照張數喝，老闆指定可以超過一口。
      assert.match(steps[2],k==="deep"?/全桌都不用喝/:k==="nine"?/.+幾張就喝幾口/:/.+喝一口/,d.n);
      for(const u of units(steps.join("。")).filter(u=>u.endsWith("口"))) assert.equal(u,"1口",d.n);
    }
  }
  // 短句可省略例外，但仍鎖住原來的計分、時限及例外判定。
  for (const [phrase, path, code] of rules[k]) {
    if (d.retired) assert.ok(text.includes(phrase),d.n+" 缺少 "+phrase);
    let actual = source(path);
    if (path === "shared/games.js" && !d.score && !code.startsWith("CLUES")) {
      const start = k==="brawl" ? actual.indexOf("export function matchResult(") : actual.indexOf("\n  " + k + ": ");
      assert.ok(start >= 0, k);
      if(k==="brawl") {
        assert.equal(d.over instanceof Function,true);
        assert.match(actual,/brawl: versus\(\{[^]*?over: matchResult,/);
        actual=actual.slice(start,actual.indexOf("\n}",start));
      } else actual = actual.slice(start).split("\n  },")[0].split("\n  }),")[0];
    }
    assert.ok(actual.includes(code), d.n + " 請核對「" + phrase + "」與 " + path + " 的 " + code);
    count++;
  }
}

for (const f of ["shrimp","chop","bottle","wok"]) for (const caps of [[10,10],[5,8],[0,1]]) for (const reverse of [false,true]) {
  const w=arena.newWorld([{id:"a",f},{id:"b",f}],false);
  w.caps=[]; w.capT=10;
  const [a,b]=Object.values(w.b);
  Object.assign(a,{x:120,y:160,hp:1,safe:0,cap:caps[0]});
  Object.assign(b,{x:240,y:160,hp:1,safe:0,cap:caps[1]});
  for (const p of reverse?[b,a]:[a,b]) assert(arena.fire(w,p.id,p===a?0:Math.PI,120));
  for(let i=0;i<26;i++) arena.step(w,1/30);
  assert.equal(a.out+b.out,2);
  assert.equal(a.cap,Math.floor(caps[0]/2)+Math.ceil(caps[1]/2));
  assert.equal(a.cap+b.cap,caps[0]+caps[1]);
}
assert(source("shared/gun.js").includes("LIMIT = 40") && source("shared/gun.js").includes("size === 2 ? 3") && source("shared/gun.js").includes("w.duel && k?.k >= w.goal"));
assert.match(source("shared/engine.js"),/this.drink\(result.lose,1,why\)/);
assert.doesNotMatch(source("shared/gun.js"),/w.sc\[o.tm\]--/);
assert.equal(GAMES.dodge.over,GAMES.brawl.over);
assert.equal(GAMES.dodge.how.length, 3);
assert.doesNotMatch(copy(GAMES.dodge), /三下|底線|冰塊|救回|抽籤|擊中數|三十六秒|出局|接殺|兩勝/);

// 從畫面讀回數值，直接跟模組匯出值和實際計分比。
function check(k, unit, ...values) {
  const labels = units(copy(GAMES[k]));
  for (const value of values) {
    const label = value + unit, i = labels.indexOf(label);
    assert.ok(i >= 0, GAMES[k].n + " 缺少 " + label);
    labels.splice(i, 1);
  }
}
// 老闆定案：全螢幕對戰直拿一律自動轉橫，不准加例外。
{
  const src=source("js/arcade.js"), list=src.match(/SIDE = new Set\(\[([^\]]+)/)[1];
  assert.ok(src.includes("rot = port && SIDE.has(kind) && !see && !c.sess.screen"),"直拿自動轉橫被改掉");
  for (const k of ["brawl","gun","tank","dodge","splash","floor","tag","seat","snake","sumo","tug","race2","rush"]) assert.ok(list.includes('"'+k+'"'),k+" 沒有轉橫");
}
assert.deepEqual([arena.DOWN, arena.MATCH, arena.RUSH], [.55, 60, 10]);
assert.equal(raid.MAXR,5);
check("sneak","次",5);
check("tug","秒",5,5);
check("tug","分",5);
assert.equal(ANTE,1);
check("brow","秒",60,60);
check("brow","題",6,6);
check("rush","關",8,8);
check("catch","分",1,3);
assert.equal(GAMES.bomb.max,6);
check("bowl","顆",4);
assert.equal(teamMin("shout"),4);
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
for (let n=2;n<=12;n++) assert.equal(room("slide",n).S.g.per,3);
for (const n of [2, 3, 4, 5, 6, 7, 10]) {
  assert.equal(room("seat", n, 0).S.g.order.length,n);
  assert.equal(new Set(room("seat", n).S.g.order).size,n);
  assert.equal(Object.keys(room("seat", n).S.g.cpu || {}).length, 0);
  assert.equal(Object.keys(room("seat", n, 3).S.g.cpu || {}).length, 0);
  assert.equal(room("timer", n).S.g.rs, 1);
  if (n >= 4 && n <= 8) assert.equal(room("spy", n).S.g.spy.length, n >= 7 ? 2 : 1);
}
for (const [n, option, low, high] of [[2,0,15,21.001],[6,0,15,21.001]]) {
  const t = room("bomb", n, option);
  t.now = () => 1000;
  t.act(t.S.host, "light", null, t.S.g.r);
  const sec = (t.S.g.due - 1000) / 1000;
  assert.ok(sec >= low && sec < high);
}
const intro = source("js/app.js");
assert.ok(intro.includes("團體戰贏兩分，單挑贏一分") && intro.includes("輸隊另喝一口"));
assert.ok(source("shared/engine.js").includes("w === null ? 0 : duel ? 1 : 2"));
assert.ok(source("shared/engine.js").includes('this.drink(L[1 - w], 1, "輸了對抗賽")'));

// 減量看本次記帳前的口數。對抗賽只適用累計減量。
assert.ok(source("js/app.js").includes("滿八口"));
for (const [sips, chain, cup, expected] of [[7,0,false,3],[8,0,false,1],[0,1,false,1],[0,1,true,3],[8,1,true,1]]) {
  const t = new Table(freshState("room"));
  t.addPlayer("a", "阿宏", [0,0]); t.S.game = "mine";
  t.P("a").sips = sips;
  Object.assign(t.S, { g: { ph: "play" }, historyBook: { chain: { a: chain } }, cup: cup ? { ph: "play" } : null });
  t.drink(["a"], 3);
  assert.equal(t.P("a").sips - sips, expected);
}
console.log("PASS", Object.keys(rules).filter(k => !GAMES[k].retired).length, "款，含舊規則共", count, "組文案與判定，另驗計分、時限和減量");

// 酒瓶一場六轉，跳過與直接續轉都不進準備列。
{
  const t = new Table(freshState("room"));
  let now = Date.now();
  t.now = () => now;
  for (const id of ["a", "b", "c"]) t.addPlayer(id,id);
  t.act("a","lob","bottle");
  t.act("a","start");
  const g=t.S.g, act=(id,a,x)=>t.act(id,a,x,g.r);
  act(g.from,"spin");
  for (let i=1;i<=6;i++) {
    if(g.ph==="ready"){act(g.from,"spin");assert.equal(g.due-now,2400);}
    assert.equal(g.count,i);
    assert.equal(g.ph,"spin");
    assert.notEqual(g.t,g.from);
    now=g.due; t.pump();
    assert.equal(g.ph,"choose");
    if (i===1) {
      now+=9999;act("a","skipTurn");act("b","skipTurn");
      assert.equal(g.ph,"choose");
    }
    {
      const p=g.t;
      act(p,"kind",i%2?"ask":"dare");
      assert.ok(g.q);
      act(p,i===6?"drink":"done");
      if (i<6) assert.equal(g.from,p);
    }
  }
  assert.equal(g.ph,"end");
  assert.equal(g.log.length,6);
  assert.equal(t.P(g.t).sips,1);assert(!t.P(g.t).du.length && t.S.sip.paid);
  assert.ok(t.ids.every(id=>!t.P(id).wins));
}
console.log("PASS 酒瓶六轉、十秒未選算放棄、本人續轉、不記勝場");
for(const mode of ["room","local"]){
  const t=new Table(freshState(mode));
  let now=Date.now(); t.now=()=>now;
  for(const p of ["a","b","c","d"]) t.addPlayer(p,p);
  t.begin("bottle");
  const g=t.S.g,tick=()=>{now=g.due;t.pump();};
  t.S.law={ph:"pick",by:"a"};
  assert.equal(t.viewFor("a").law,null);
  if(mode==="room")assert(!t.act("a","touch",null,g.r) && t.S.idleUntil);
  if(mode==="local"){assert(g.hand&&!g.due);now+=18000;t.pump();t.act(g.from,"serve",null,g.r);}
  assert.equal(g.due-now,3000);if(mode==="room")assert(t.act(g.from,"spin",null,g.r));else tick();assert.equal(g.ph,"spin");
  assert.equal(g.due-now,2400);tick();assert.equal(g.ph,"choose");
  const last=g.t;
  if(mode==="local"){
    assert(g.hand&&!g.due); now+=16000;t.pump();t.act(last,"serve",null,g.r);
    assert(!g.hand);
  }
  assert.equal(g.due-now,10000);tick();assert.equal(g.ph,"ready");assert.equal(g.count,1);
  assert.equal(t.P(last).sips,1);assert.deepEqual(g.log,[[last,"drink"]]);
  assert.equal(g.from,last);assert.equal(g.spinAt-now,0);assert.equal(g.due-now,3000);tick();assert.notEqual(g.t,last);tick();
  if(mode==="local") t.act(g.t,"serve",null,g.r);
  const other=g.t;
  t.act(other,"kind","ask",g.r);assert.equal(g.due-now,15000);
  tick();assert.equal(g.count,2);assert.equal(g.log.length,2);
  assert.equal(t.P(other).sips,1);assert.deepEqual(g.timeouts,[1,2]);
  assert(t.ids.every(p=>t.P(p).sips===Number([last,other].includes(p))));
}
{
  const t=new Table(freshState("room"));
  let now=Date.now();t.now=()=>now;
  for(const p of ["a","b","c"]) t.addPlayer(p,p);
  t.begin("bottle");
  for(let i=0;i<3;i++){
    const g=t.S.g;
    assert.equal(g.ph,"ready");
    t.act(g.from,"spin",null,g.r);
    for(let j=0;j<18&&g.ph!=="end";j++){now=g.due;t.pump();}
    assert.equal(g.ph,"end");assert.equal(g.count,6);
    assert(t.S.sip.paid);
    for(const p of t.ids) assert.equal(t.P(p).sips,2*(i+1));
    for(const j of [0,3]) assert.equal(new Set(g.log.slice(j,j+3).map(z=>z[0])).size,3);
    assert(g.log.every(([p,a],j)=>a==="drink"&&(!j||p!==g.log[j-1][0])));
    now+=2000;
    for(const p of t.ids)t.act(p,"next",null,g.r);
  }
}

// 抽到方位題時所有視角都看同一個名字，連續推銷要換題。
{
  const t=new Table(freshState("room"));
  for(const p of ["a","b","c","d"]) t.addPlayer(p,"朋友"+p);
  t.begin("bottle");
  const g=t.S.g;
  for(const q of ["幫左邊取個名字","你第一次見到右手邊的人時在想什麼？","推銷紙巾","假裝拍廣告"]){
    Object.assign(g,{ph:"choose",t:"b"});
    t.draw=()=>q;
    t.act("b","kind","dare",g.r);
    if(q.includes("左")) assert.equal(g.q,"幫朋友a取個名字");
    if(q.includes("右")) assert.equal(g.q,"你第一次見到朋友c時在想什麼？");
    if(q.includes("廣告")) assert(!/推銷|廣告/.test(g.q));
    for(const id of [...t.ids,"tv"])assert.equal(t.viewFor(id).g.q,g.q);
  }
}
