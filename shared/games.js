import { guesses } from "./bank-num.js";
// 每款遊戲的規則。
// f 分類、min 最少人數、phones 一定要各拿手機、o 玩法選項、how 規則、live 即時對戰種類
// start 開局、need 還在等誰、open 到齊後結算、act 玩家動作、tick 計時到、hide 先遮住的資訊、bot 電腦玩家
import { sneak } from "./sneak.js";
import { haunt } from "./haunt.js"; import { raid } from "./raid.js";
import { quip, common, clock as fixedClock, result, key } from "./quip.js";
import { likely, never, minor } from "./votes.js";
import { know, wave, deep } from "./talk.js";
import { gossip } from "./gossip.js";
import { soup } from "./soup.js";
import { sheep } from "./sheep.js";
import { sign, sketch, INK_MAX } from "./sign.js";
import { brow } from "./brow.js";
import { LIMIT as BANG_LIMIT, CAP as BANG_CAP, bangBot, best, chart } from "./bang.js";
import { cast, catalogue } from "./look.js";
import { slide } from "./slide.js";
import * as C from "./content.js";
import * as fibBank from "./bank-fib.js";
import { FK, MAPS } from "./arena.js";
import { course } from "./race2.js";
import { goalOf } from "./gun.js";
import * as SH from "./shout.js";
import { rushBot, replayRush } from "./rush.js";
import * as RX from "./react.js";
import { bugs, CATCH_SECONDS, food, seatSeed, tower, dropBasket, stackBot, lean, roachBot, catchBot, trayBot, CUPS, orderBot, TRAY_LIMIT, ORDER_LIMIT } from "./mini.js";

export const CATS = [
  { id: "vs", n: "大亂鬥", d: "全桌在同一個場子裡對打" },
  { id: "arcade", n: "比手腳", d: "拚手速，看誰分數高" },
  { id: "wit", n: "拚輸贏", d: "吹牛、猜心、比膽量" },
  { id: "party", n: "炒氣氛", d: "不用動腦，直接開喝" },
  { id: "talk", n: "聊真心", d: "話匣子打開，酒慢慢喝" },
];

export const sibala = d => { const c = {}; d.forEach(x => c[x] = (c[x] || 0) + 1); const k = Object.keys(c).map(Number), v = Object.values(c); if (k.length === 1) return [100 + k[0], "四顆一樣"]; if (k.length === 2 && v[0] === 2) { const m = Math.max(...k) * 2; return [m, m === 12 ? "十八啦" : m + " 點"]; } if (k.length === 4 || v.includes(3)) return null; const s = k.filter(x => c[x] === 1).reduce((a, b) => a + b, 0); return [s, s === 3 ? "BG" : s + " 點"]; };
export const rank = f => f;
export const minBid = (g,f) => g.bid ? g.bid[0]+Number(f<=g.bid[1]) : g.base||1;
export const bidOk = (g,n,f) => Number.isInteger(n) && Number.isInteger(f) && f>=2 && f<=6 && n>=minBid(g,f) && n<=g.ids.length*5;
// 射龍門不射賠的底注；舊版只送射或不射，射當作押一分。
export const ANTE = 1;
const stake = x => x==="y" ? 1 : Number(x) || 0;
const hand = t => ({ph:"handoff",t,due:0,endAt:0});
const turnClock = (T,ms) => {
  const at=T.local ? 0 : T.now()+ms;
  return {due:at,endAt:at,raw:true};
};
const waiting = (g,local) => {
  const ids=g.ids.filter(i=>!(i in g.v));
  return local ? ids.slice(0,1) : ids;
};
function serve(T,g,p,a,ms) {
  if (!T.local) return false;
  if (p!==(g.t || waiting(g,true)[0])) return true;
  if (g.due) return false;
  if (a==="serve") T.go({due:T.now()+ms,endAt:T.now()+ms,raw:true});
  return true;
}
function passAlong(T,g) {
  if (T.local && waiting(g,true).length) T.go({due:0,endAt:0});
}
function finishScores(T,ids,scores,idle,reason,extra) {
  T.judge(scores,idle.length?"整局沒選":reason,{...extra,n:1,idle},{idle});
}
const tally = v => { const c = {}; Object.values(v).forEach(x => c[x] = (c[x] || 0) + 1); const m = Math.max(...Object.values(c)); return { c, m, top: Object.keys(c).filter(k => c[k] === m) }; };
const roll = (T, n) => Array.from({ length: n }, () => 1 + T.rnd(6));
const text = C.text;
const everyone = T => T.ids;
export const CLUES = 5; // 一個暗號最多指五個詞
const nude = s => String(s).normalize("NFKC").toLowerCase().replace(/[\s\p{P}]/gu, "");
// 只比完整詞，避免「貓」誤收「熊貓」。
const fibDigits = "零一二三四五六七八九";
function fibNumber(s) {
  const digits = s.replace(/[零一二三四五六七八九]/g, c => fibDigits.indexOf(c));
  if (/^\d+$/.test(digits)) return digits.replace(/^0+(?=\d)/, "");
  let sum = 0, part = 0, n = "";
  for (const c of digits) {
    if (/\d/.test(c)) n += c;
    else {
      if (c === "萬") { sum += (part + Number(n)) * 10000; part = 0; }
      else part += Number(n || 1) * ({ 十: 10, 百: 100, 千: 1000 })[c];
      n = "";
    }
  }
  return String(sum + part + Number(n));
}
const fibUnits = {
  伏:["v",1], 伏特:["v",1], v:["v",1], kv:["v",1000], mv:["v",.001], 毫伏:["v",.001], 毫伏特:["v",.001],
  吋:["m",.0254], in:["m",.0254], 公里:["m",1000], km:["m",1000], 公尺:["m",1], 米:["m",1], m:["m",1], 公分:["m",.01], 厘米:["m",.01], cm:["m",.01], 毫米:["m",.001], mm:["m",.001],
  毫克:["g",.001], mg:["g",.001], 公斤:["g",1000], kg:["g",1000], 公克:["g",1], 克:["g",1], g:["g",1], 公噸:["g",1000000],
  hr:["s",3600], h:["s",3600], min:["s",60], s:["s",1], sec:["s",1], 日:["s",86400], 天:["s",86400], 小時:["s",3600], 鐘頭:["s",3600], 分鐘:["s",60], 秒:["s",1], 秒鐘:["s",1],
  公升:["ml",1000], 升:["ml",1000], l:["ml",1000], 毫升:["ml",1], ml:["ml",1], cc:["ml",1]
};
function fibForm(value) {
  const s = String(value).normalize("NFKC").toLowerCase().trim()
    .replace(/^(?:an?|one|the)\s+(?=[a-z])/, "")
    .replace(/[\s\p{C}\p{M}\p{Z}\u115f\u1160\u2800\u3164]/gu, "")
    .replace(/[\p{P}\p{S}]/gu,(c,i,t)=>c==="." && /\d/.test(t[i-1]) && /\d/.test(t[i+1]) ? "." :
      !i && /[-−]/.test(c) && /\d/.test(t[1]) ? "-" : "")
    .replace(/[ˊˇˋ˙]/g,"")
    .replace(/[吧啦啊呀喔哦喲唷囉呢耶欸嘛嗎吶嘿哩噢齁捏餒哈了勒哇呦唄ㄚㄛ]+$/, "")
    .replace(/ㄌㄧㄥ|ㄌㄧㄤ|ㄧ|ㄦ|ㄙㄢ|ㄙ|ㄨㄢ|ㄨ|ㄌㄧㄡ|ㄑㄧㄢ|ㄑㄧ|ㄅㄚ|ㄐㄧㄡ|ㄕ|ㄅㄞ/g,
      c=>({ㄌㄧㄥ:"零",ㄌㄧㄤ:"二",ㄧ:"一",ㄦ:"二",ㄙㄢ:"三",ㄙ:"四",ㄨ:"五",ㄌㄧㄡ:"六",ㄑㄧ:"七",ㄅㄚ:"八",ㄐㄧㄡ:"九",ㄕ:"十",ㄅㄞ:"百",ㄑㄧㄢ:"千",ㄨㄢ:"萬"})[c])
    .replace(/公釐|公厘/g,"毫米").replace(/毫公升|毫升|西西/g,"ml")
    .replace(/公裏/g,"公里").replace(/公斤重/g,"公斤").replace(/立方公分/g,"cc")
    .replace(/英吋/g,"吋").replace(/^半(?=公|小時|鐘頭|天|米|升)/,"0.5")
    .replace(/千伏特?|仟伏特?/g, "kv").replace(/千米/g, "km").replace(/千克/g, "kg")
    .replace(/[〇○壹貳參肆伍陸柒捌玖拾佰仟两兩万]/g, c => "零零一二三四五六七八九十百千二二萬"["〇○壹貳參肆伍陸柒捌玖拾佰仟两兩万".indexOf(c)])
    .replace(/[零一二三四五六七八九十百千萬\d]+(?:[.點][零一二三四五六七八九\d]+)?/g, token => {
      const [whole, tail] = token.split(/[.點]/);
      return fibNumber(whole) + (tail ? "." + tail.replace(/[零一二三四五六七八九]/g, c => fibDigits.indexOf(c)) : "");
    })
    .replace(/(\.\d*?[1-9])0+(?=\D|$)/, "$1")
    .replace(/(\d)\.0+(?=\D|$)/, "$1")
    .replace(/^([^0-9]+)1[隻只個个根顆颗條条頭張件匹尾杯把塊位枚朵輛支棵粒艘]$/, "$1")
    .replace(/^(\d+)個(小時|鐘頭)$/, "$1$2")
    .replace(/^1[隻只個个根顆颗條条頭張件台臺座匹尾杯把塊種位枚朵輛支棵本間雙粒艘群口封瓶](?=.)/, "")
    .replace(/^(\d+)(?:隻|只|個|个|根|顆|颗|條|条|頭|張|件|匹|尾|把|枚|位|支|棵|粒|艘|次|歲|岁)$/, "$1")
    .replace(/(.+?)(?:的|們|们|類|类)+$/, "$1").replace(/^([紅红黃黄綠绿藍蓝紫橙白灰黑粉金銀棕褐青桃]+)色$/, "$1");
  const m = s.match(/^([-+]?\d+(?:\.\d+)?)([a-z\u4e00-\u9fff]+)$/);
  if (m && Object.prototype.hasOwnProperty.call(fibUnits, m[2])) {
    const [unit, factor] = fibUnits[m[2]];
    return Number((Number(m[1]) * factor).toPrecision(12)) + unit;
  }
  return s;
}
const fibWords = new Map();
for (const line of [
  "便利商店 超商 便利店","鹽酥雞 鹹酥雞","起司 起士 乾酪 乳酪 芝士 奶酪 cheese","優格 酸奶 yogurt","奶油 黃油 butter",
  "河狸 海狸 beaver","鯨 鯨魚 whale","石頭 石块 石头 石塊 石子 rock stone","獨角獸 獨角馬 独角兽 unicorn","紅鶴 火烈鳥 火鶴 flamingo",
  "海豹 seal","蝙蝠 bat","北極熊 白熊 北极熊 polarbear","蜜蜂 bee","松鼠 squirrel","鴕鳥 鸵鸟 ostrich","浣熊 raccoon",
  "法國 法国 法蘭西 france","德國 德国 德意志 germany","義大利 意大利 italy","加拿大 canada","巴西 brazil","印度 india","荷蘭 荷兰 netherlands",
  "眼鏡 眼镜 glasses","番茄醬 蕃茄醬 番茄酱 ketchup","美乃滋 美奶滋 蛋黃醬 蛋黄酱 mayonnaise","水獺 水獭 otter","蘋果 苹果 apple",
  "烏賊 墨魚 墨斗魚","花枝 墨魚仔","透抽 中卷 中捲","花椰菜 菜花","高麗菜 包心菜 捲心菜 卷心菜 甘藍","香菜 芫荽","玉米 粟米",
  "蘭花 蘭科植物 orchid","獅子 獅 狮子 lion","老虎 虎 tiger","綿羊 绵羊 sheep","山羊 goat","海馬 海马 seahorse","河馬 河马 hippo","螞蟻 蚂蚁 蟻 ant",
  "水豚 capybara","牛奶 鮮奶 milk","餅乾 餅干 饼干 biscuit","麵包 面包 bread","蜜糖 蜂蜜 honey","傳真機 傳真機器 传真机 fax","呼叫器 傳呼機 bbcall pager",
  "高爾夫 高爾夫球 高球 golf","小提琴 violin fiddle","鋼琴 钢琴 piano","法國號 圓號 法国号 frenchhorn","青蛙 蛙 frog","腳趾頭 腳趾 腳指頭 腳指 足趾 脚趾 脚指头 脚趾头 toe",
  "企鵝 企鵞 企鹅 penguin 企鵝鳥","藻 綠藻 绿藻 藻類 algae","馬鈴薯 洋芋 土豆 马铃薯 potato","橫隔膜 橫膈膜 膈肌 横膈膜 横隔膜 diaphragm",
  "三明治 三文治 三明治麵包 sandwich","澳大利亞 澳大利亚 澳洲 australia",
  "紅 红 red","綠 绿 green","藍 蓝 blue","黃 黄 yellow","黑 black","白 white","貓 貓咪 小貓 猫 猫咪 cat","狗 狗狗 小狗 犬 dog",
  "兔 兔子 兔兔 rabbit","猴 猴子 monkey","烏龜 乌龟 龜 turtle","豬 猪 豬隻 pig","大象 象 elephant","熊貓 貓熊 大熊貓 大貓熊 panda",
  "雞 雞隻 鸡 chicken","鴨 鴨子 duck","海豚 dolphin","老鼠 耗子 鼠 mouse","鳥 鸟 鳥兒 bird","牛 牛隻 cow",
  "鳳梨 菠蘿 菠萝 pineapple","番茄 蕃茄 西紅柿 西红柿 tomato","花生 土豆仁 落花生 peanut","地瓜 番薯 蕃薯 甘薯","柳橙 橙子 orange",
  "泡麵 速食麵 方便麵 即食麵","冰淇淋 冰激凌 雪糕","珍奶 珍珠奶茶","啤酒 beer","咖啡 coffee","巧克力 朱古力 chocolate",
  "手機 手机 行動電話 手提電話 mobilephone","腳踏車 自行車 單車 自行车 bicycle","汽車 汽车 car","計程車 出租車 的士 taxi","飛機 飞机 airplane",
  "美國 美国 usa 美國合眾國 美利堅合眾國","台灣 臺灣 台湾 taiwan","紐西蘭 新西蘭 新西兰","日本 japan","英國 英国 uk",
  "廁所 洗手間 化妝室 茅廁","馬桶 坐便器 抽水馬桶","垃圾桶 垃圾筒","頭髮 頭毛 毛髮","屁股 屁屁 臀部","便便 大便 糞便 屎","眼睛 眼 眼珠子"
]) {
  const words = line.split(" ").map(fibForm);
  for (const word of words) fibWords.set(word, words[0]);
}
const fibKey = value => { const s = fibForm(value); return fibWords.get(s) || s; };
const fibKeys = new WeakMap();
// 整數題只收一個數值，量詞留在題目裡。
export function fibInput(value) {
  const raw=String(value).normalize("NFKC").trim();
  if(!/^([0-9零〇一二三四五六七八九十百千萬兩壹貳參肆伍陸柒捌玖拾佰仟万两]+)(?:[.點]0+)?(?:啦|喔|吧|啊)?$/.test(raw)) return "";
  const n=fibForm(raw);
  return /^\d{1,6}$/.test(n)?n:"";
}
export function alike(a, b, q) {
  if(/^\d+$/.test(b)) return fibForm(a)===b;
  const s=fibForm(a), key=fibWords.get(s) || s;
  if (key===fibKey(b)) return true;
  if (!fibBank.variants?.has(q)) q=fibBank.FIB.find(r=>r[1]===b)?.[0];
  const row=fibBank.variants?.get(q);
  if (!row || row[0]!==b) return false;
  if (!fibKeys.has(row)) {
    const forms=new Set(row.map(fibForm));
    const keys=new Set([...forms].map(x=>fibWords.get(x) || x));
    for (const [word,root] of fibWords) if (keys.has(root)) forms.add(word);
    const parts=[], words=new Set();
    for (const x of [...forms,...row]) {
      if (x.length<2) continue;
      if (/^[a-z ]+$/i.test(x)) words.add(x.toLowerCase());
      else parts.push(x);
    }
    fibKeys.set(row,{keys,parts:[...new Set(parts)],words:[...words]});
  }
  const {keys,parts,words}=fibKeys.get(row);
  if (keys.has(key)) return true;
  // 單字只收明列的寫法，避免把牛奶當牛。拉丁字母要是完整單詞。
  if (/^(不是|並非|假的?|仿冒|非真)/.test(s) || fibBank.excludes?.get(q)?.test(s)) return false;
  if (parts.some(x=>s.includes(x) || String(a).includes(x))) return true;
  const phrase=" "+String(a).normalize("NFKC").toLowerCase().replace(/[^a-z]+/g," ")+" ";
  return words.some(x=>phrase.includes(" "+x+" "));
}
// 暗號不能用桌上還沒點掉的詞，也不能只改一點點
// 暗號要是個詞。一串英文字母、注音、天干或數字可以拿來報第幾格，隊長一次報七格就直接贏了
export const badClue = w => { const z = [...nude(w)]; return /\p{Nd}/u.test(z.join("")) ? "不能寫數字" : z.filter(c => !/\p{Script=Han}/u.test(c)).length > 3 ? "英文最多三個字母，請改用中文" : z.length > 1 && z.every(c => "一二三四五六七八九十零〇兩百甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥".includes(c)) ? "不能拿順序當暗號" : ""; };
export const hitWord = (g, w) => { const z = nude(w); return g.words.find((x, i) => !(i in g.op) && (z.includes(nude(x)) || nude(x).includes(z))); };
// 只用公開詞和暗號配對，隊色留給隊長挑提示。
let associations;
function category(word) {
  if (!associations) {
    associations = new Map();
    for (const row of [
      "天文 月亮 太陽 星星 地球 火星 黑洞", "雨後 彩虹", "雷雨 閃電", "天災 颱風 地震 海嘯 火山", "登高 雪山 爬山", "乾旱 沙漠 駱駝 仙人掌", "水景 瀑布 溫泉", "野外 森林 草原 帳篷", "靠岸 港口 渡輪", "工程 橋 隧道", "軌道 高鐵 捷運 月台 剪票口", "升空 飛機 火箭", "深海 潛水艇", "鳴笛 救護車", "回收 垃圾車", "騎乘 腳踏車 機車 馬", "駕駛 輪胎 方向盤 煞車 紅綠燈 加油站 停車場 司機",
      "服刑 監獄", "看診 醫院 醫生 護理師", "校園 學校 老師 考卷 畢業", "借閱 圖書館", "如廁 廁所 馬桶 衛生紙", "烹調 廚房 廚師 平底鍋", "曬衣 陽台", "上下樓 電梯 樓梯", "建築 屋頂 地下室 柱子 圍牆 門 窗戶 騎樓 鐵窗 紅磚", "試膽 鬼屋", "古蹟 城堡 金字塔 長城", "地標 鐵塔 鐘樓", "品茗 茶館", "祭拜 墳墓 廟口", "逛街 夜市 菜市場 市集", "便利 超商", "存款 銀行", "下注 賭場", "調酒 酒吧", "演出 舞台 舞者 演員 魔術師 小丑", "放映 電影院 影片", "圈養 動物園", "遊園 遊樂園 雲霄飛車 摩天輪 旋轉木馬", "戲水 游泳池", "重訓 健身房", "上班 辦公室 老闆 加班 輪班 夜班", "生產 工廠", "訴訟 法院 律師", "住宿 飯店",
      "寢具 床 枕頭 棉被", "客廳 沙發 電視 遙控器", "反射 鏡子", "計時 鬧鐘 手錶 時間", "日期 日曆", "導航 地圖 指南針", "鏡片 望遠鏡 放大鏡 眼鏡", "拍照 相機", "通話 話筒 手機", "桌機 電腦 滑鼠 鍵盤 螢幕", "音響 耳機 麥克風 喇叭 收音機", "供電 電池 插座", "照明 燈泡 蠟燭", "點燃 火柴 打火機", "爆炸 煙火 鞭炮 炸彈 地雷", "射擊 手槍 子彈 弓箭", "防禦 盾牌", "利刃 刀 斧頭 剪刀", "五金 錘子 釘子 螺絲", "黏貼 膠帶 膠水", "文具 橡皮擦 鉛筆 毛筆", "教室 粉筆 黑板 書包 白板", "查字 字典", "新聞 報紙", "郵寄 信封 郵票", "防盜 鑰匙 鎖 保險箱 密碼", "現金 錢包", "貴重 金條 黃金", "珠寶 鑽石 戒指 項鍊 皇冠",
      "彩妝 口紅 香水 指甲油", "髮廊 梳子 吹風機 假髮", "刮臉 鬍子", "遮臉 面具 口罩", "保暖 帽子 圍巾 手套 襪子", "鞋櫃 拖鞋 高跟鞋 雨鞋", "貼身 內褲", "正式 西裝 旗袍 制服 領帶", "婚禮 婚紗 新娘 結婚", "下廚 圍裙", "腰間 皮帶", "裁縫 口袋 拉鍊 鈕扣 針 線", "防雨 雨傘 雨衣", "打掃 水桶 掃把 拖把 抹布 吸塵器", "盥洗 肥皂 牙刷 毛巾 浴缸 水龍頭", "家電 冰箱 烤箱 微波爐 電風扇 冷氣 暖爐 洗衣機", "餐具 筷子 湯匙 叉子 盤子 碗 杯子", "啜飲 吸管", "剔牙 牙籤", "開喝 開瓶器 酒瓶", "冷敷 冰袋", "微醺 啤酒 紅酒 高粱", "早餐 蛋 咖啡 牛奶 豆漿 吐司 饅頭 稀飯", "飲料 珍奶 可樂 汽水",
      "調味 醬油 辣椒 大蒜 鹽 糖", "甜食 蜂蜜 巧克力 棒棒糖 冰淇淋 蛋糕 餅乾 鳳梨酥 蛋塔 芒果冰", "咀嚼 口香糖", "烘焙 麵包", "速食 漢堡 薯條 披薩 炸雞", "肉品 香腸 火腿 牛排 豬腳 雞腿", "蛋白質 豆腐", "小吃 臭豆腐 肉圓 蚵仔煎 刈包", "涮肉 火鍋", "包餡 水餃 包子 湯圓 春捲", "節慶 粽子 月餅 春節 中秋 端午 對聯", "日式 壽司 拉麵", "宵夜 泡麵 米粉 滷肉飯", "外帶 便當 便當盒", "水果 蘋果 香蕉 西瓜 鳳梨 芒果 葡萄 草莓 檸檬 榴槤 椰子", "菜園 番茄 馬鈴薯 玉米 高麗菜 洋蔥 香菇 花生 竹筍",
      "寵物 貓 狗 兔子", "偷糧 老鼠", "牧場 牛 羊 豬", "家禽 雞 鴨 鵝", "攀爬 猴子", "猛獸 老虎 獅子 熊 狼", "非洲 大象 長頸鹿", "黑白 熊貓 企鵝", "狡猾 狐狸", "長角 鹿", "澳洲 袋鼠", "海洋 鯨魚 鯊魚 海豚 章魚", "甲殼 螃蟹 蝦子 龍蝦", "爬蟲 烏龜 蛇 鱷魚", "兩棲 青蛙", "化石 恐龍", "神獸 龍 鳳凰", "昆蟲 蝴蝶 蜜蜂 蚊子 蒼蠅 蟑螂 螞蟻 毛毛蟲", "結網 蜘蛛", "慢吞吞 蝸牛", "夜行 蝙蝠 貓頭鷹", "鳥類 老鷹 孔雀 鸚鵡 鴿子 羽毛 翅膀", "搖擺 尾巴", "骨架 骨頭", "口腔 牙齒 舌頭 口水", "哭泣 眼淚", "五官 鼻孔 耳朵 眉毛", "腹部 肚臍", "坐下 屁股", "器官 心臟 大腦", "紅液 血", "背光 影子",
      "靈異 鬼 殭屍 吸血鬼", "科幻 外星人 機器人", "魔法 巫婆 詛咒", "善惡 天使 惡魔", "創造 發明家", "送禮 聖誕老人", "王室 國王 公主", "隱身 忍者", "劫船 海盜", "追捕 警察 小偷", "元首 總統", "判決 裁判", "耕作 農夫 斗笠", "撒網 漁夫", "帶團 導遊", "走秀 模特兒", "製作家具 木匠", "出生 嬰兒 雙胞胎", "分手 前任 離婚", "住處 鄰居 房東",
      "球類 籃球 足球 棒球 高爾夫 保齡球 羽球", "擂台 拳擊", "極限 滑雪 衝浪", "魚竿 釣魚", "長跑 馬拉松", "冠軍 金牌 獎盃", "吹響 哨子", "桌遊 麻將 撲克牌 象棋 骰子", "中獎 樂透 發票 運氣", "壓歲 紅包 紅包袋", "投資 股票", "樂器 鋼琴 吉他 小提琴 鼓 笛子", "飄浮 風箏 氣球 泡泡", "玩具 積木 娃娃 陀螺 溜溜球", "防疫 病毒 疫苗", "治療 藥丸 針筒 石膏 繃帶", "發燒 體溫計", "行動輔具 輪椅", "辨識 指紋 簽名", "證件 護照 身分證", "商務 名片 合約 影印機",
      "慶生 生日", "告別 葬禮", "浪漫 情人節 告白 初戀", "休息 放假 賴床 連假 停班", "睡眠 失眠 打呼 夢", "私下 秘密 謊話 八卦", "爭執 吵架", "溫暖 擁抱 祝福", "材料 鐵 玻璃 塑膠 木頭 石頭 沙子 泥巴", "低溫 冰 雪", "燃燒 火 煙", "液體 水", "天氣 風 雲 霧", "機械 按鈕 彈簧 磁鐵 輪子 齒輪", "綑綁 繩子 鐵鍊", "捕捉 籠子 陷阱", "飄揚 旗子", "收納 箱子 袋子", "植物 根 葉子 花 玫瑰 竹子 種子 稻草 樹",
      "元宵 燈會", "應援 追星", "度數 溫度計", "搭乘 車票 回數票", "租金 月租 戶口名簿", "河邊 竹筏 河堤", "晨讀 早自習 書籤", "同學 班長 學號 班會 畢業照 運動會", "自行車 踏板", "漁船 漁港 碼頭 貨櫃", "叫賣 攤販 拍賣 銅板", "播音 廣播站", "閱讀 雜誌", "賀詞 賀卡 請帖", "園藝 盆栽 花市 水瓢", "美髮 染髮 瀏海", "爬坡 山路", "旅行 環島", "過街 天橋", "蓄水 水庫", "五月雪 油桐花", "台灣水果 芭樂", "老樹 鳳凰木 榕樹", "地方人物 里長", "開會 白板筆 分機 迴紋針", "出勤 全勤獎", "桌面 桌曆", "露營 營火 天幕", "防蟲 紗窗 蚊香", "唱歌 包廂 卡帶", "年終 尾牙", "茶飲 紅茶", "洗衣 晾衣架", "寄放 寄物櫃", "關店 鐵門", "現烤點心 雞蛋糕 綠豆椪", "矯正 牙套", "粉刷 油漆", "乘涼 露台", "鎮守 石獅子", "包烤肉 鋁箔紙", "服務生 小費", "手臂 袖套", "熱炒 鐵板 滷味 麵攤", "零嘴 麥芽糖 棉花糖", "童玩 玻璃珠 彈珠台", "街頭廣告 傳單", "星光 紅毯", "包裝 氣泡紙", "門口 地墊", "老鞋 木屐", "禦寒 暖暖包",
    ]) {
      const [hint, ...words] = row.split(" ");
      for (const word of words) associations.set(word, hint);
    }
  }
  return associations.get(word);
}

// 同類的詞撞在一起時，改說特徵。
const detailHint = new Map([
  ["蘋果", "白雪公主"], ["香蕉", "猴子愛吃"], ["西瓜", "綠皮紅肉"], ["鳳梨", "旺來"], ["芒果", "愛文"],
  ["葡萄", "成串"], ["草莓", "大湖"], ["檸檬", "酸味"], ["榴槤", "帶刺臭味"], ["椰子", "南洋"],
  ["蜂蜜", "採花"], ["巧克力", "可可"], ["棒棒糖", "含著吃"], ["冰淇淋", "甜筒"], ["蛋糕", "慶生"], ["餅乾", "酥脆"],
  ["瀑布", "飛流直下"], ["溫泉", "泡湯"], ["眼鏡", "近視"], ["望遠鏡", "觀星"], ["放大鏡", "偵探"],
]);
function captainHint(T, g, open) {
  const own = open.filter(i => g.key[i] === g.tm), options = [];
  if (!own.length) return null;
  for (const hint of new Set(own.map(i => category(g.words[i])))) {
    if (!hint || hitWord(g, hint)) continue;
    const group = open.filter(i => category(g.words[i]) === hint);
    if (group.every(i => g.key[i] === g.tm)) options.push([hint, Math.min(CLUES, group.length)]);
  }
  if (options.length) {
    const best = Math.max(...options.map(x => x[1]));
    return T.pick(options.filter(x => x[1] === best));
  }
  for (const i of own) {
    const hint = detailHint.get(g.words[i]);
    if (hint && !hitWord(g, hint) && !open.some(j => category(g.words[j]) === hint)) return [hint, 1];
  }
  const word = g.words[T.pick(own)], size = [...word].length;
  const count = size < 10 ? "零一二三四五六七八九"[size] + "個字" : "長詞";
  const hint = [category(word), count, size <= 2 ? "短詞" : "長詞"].find(w => w && !hitWord(g, w));
  return hint ? [hint, 1] : null;
}
export { INK_MAX };
// 猜得多近：2 猜中（前後多一兩個字也算）、1 很接近、0 差很多、-1 什麼都沒寫
export function near(s, w) {
  const f = z => [...nude(z)], a = f(s), b = f(w); if (!a.length) return -1; const A = a.join(""), B = b.join(""); if (A === B || A.includes(B) && b.length > 1 && a.length <= b.length + 2) return 2;
  const d = Array(b.length + 1).fill(0); for (const c of a) { let p = 0; for (let j = 1; j <= b.length; j++) { const o = d[j]; d[j] = c === b[j - 1] ? p + 1 : Math.max(d[j], d[j - 1]); p = o; } } return a.length <= b.length + 3 && d[b.length] / b.length >= .5 ? 1 : 0;
}
export function badSpy(w,s) {
  const t=nude(s);
  if (!t || /[\p{N}零〇一二兩三四五六七八九十百千萬億壹貳參肆伍陸柒捌玖拾佰仟]|首字|第.個字|注音|開頭是|同音/u.test(t)) return true;
  if (w==="你是白板") return false;
  const chars=[...t];
  return [...nude(w)].some(c=>t.includes(c) || chars.some(x=>C.spySounds(c).includes(x)));
}
export const leak = (w, s) => w !== "你是白板" && nude(s).includes(nude(w));
// 手機在 endAt 自動交卷，伺服器多等兩秒半
const clock = (T, s) => ({ endAt: T.now() + s * 1000, due: T.now() + s * 1000 + 2500 });

// 顯示用：一位小數看起來一樣但其實有輸贏，就多給一位
export const show2 = m => { const f = k => m.map(x => Math.round(x * k) / k), a = f(10); return a[0] === a[1] && m[0] !== m[1] ? f(100) : a; };
// 比分數的動作遊戲共用同一套流程：倒數、開打、收分數、最低分喝
// 走得再快也有極限：分數不能超過這段時間做得到的
const fair = (T, g, d, cap, x) => Math.max(0, Math.min(cap, d.top && !T.local ? Math.floor(d.top(Math.max(0, T.now() - g.since) / 1000)) : cap, Math.floor(+x) || 0));
export function miniText(kind,g,r) {
  const game=GAMES[kind];
  const same=g.top?.some(([id,n])=>id!==r.id && n===r.n && !g.idle?.[id]);
  const time=kind==="react" && same && g.ms?.[r.id]!=null?" · "+g.ms[r.id]+" 毫秒":
    kind==="tray" && same && g.held?.[r.id]?" · 合計 "+(g.held[r.id]/100).toFixed(2)+" 秒":
    kind==="stack" && same && g.off?.[r.id]!=null && !g.idle?.[r.id]?" · 歪 "+g.off[r.id]+"%":
    kind==="rush" && g.times?.[r.id]!=null?" · "+(g.times[r.id]/1000).toFixed(3)+" 秒":"";
  return (g.idle?.[r.id]?"未出手 · ":"")+(game.fmt?.(r.n)??r.n+" "+(game.unit||"分"))+time;
}
export function finalRows(kind,g) {
  if((GAMES[kind]?.score || kind==="react") && g.top) return g.top.map(([id,n])=>({id,n}));
  return g.tab;
}
// 每次爬起重設速度，按路程反推接觸時間，掉幀也不漏判。
const paceRun = 480;
export const runDistance = s => paceRun*s;
const flight = 740/1120;
export const jumpHeight = t => Math.max(0, t * (740 - 1120 * t));
const hazards = [["cone",34,46,7,34],["bag",46,36,14,27],["cat",46,34,14,19],["moto",114,78,44,68],["sign",44,78,14,74]];
export function runCourse(seed,seat=0) {
  let state = seed;
  const rand = () => (state = (Math.imul(state,1664525) + 1013904223) >>> 0)/4294967296;
  const road = [];
  let x = 778 + seed%97;
  const add = kind => {
    const [t,w,h,half,inside] = hazards[kind];
    road.push({x,t,w,h,half,inside,at:x/paceRun,n:Math.floor(x/50)});
  };
  add(seed%3);
  // 每組四個，交換雙障礙的位置與高低順序。
  while (x < 15000) {
    const pair=Math.floor(rand()*3);
    const kinds=rand()<.5 ? [3,4] : [4,3];
    kinds.splice(pair,0,Math.floor(rand()*3),Math.floor(rand()*3));
    const gaps=kinds.map((_,i)=>i===pair+1 ? 196+rand()*4 : 600+rand()*148);
    // 共機只換順序，四個路障的種類與總長相同。
    if (seat) {
      const start=(pair+seat)%3;
      const duo=kinds.splice(pair,2);
      kinds.splice(start,0,...(seat%2 ? duo.reverse() : duo));
      const close=gaps.splice(pair+1,1)[0];
      gaps.splice(start+1,0,close);
    }
    for (let i=0;i<4;i++) {
      x += gaps[i];
      add(kinds[i]);
      if (gaps[i]<220) {
        road[road.length-2].pair=gaps[i];
        road[road.length-1].tail=true;
      }
    }
  }
  return road;
}
export function runnerState(seed,seat=0) {
  return {road:runCourse(seed,seat), good:0, fine:0, i:0, base:0, start:0, jump:-1, previous:-1, falls:0, moved:false,
    d:0, n:0, y:0, down:0, streak:0, boost:0, land:-1};
}
// 最短間距也夠落地衝完，下一障礙的到達時間可直接反推。
const runAt = (r,x) => r.start+(x-r.base-r.boost)/paceRun;
export const crossing = r => runAt(r,r.road[r.i].x);
export function advanceRun(r,t) {
  while (r.i < r.road.length) {
    const o = r.road[r.i], h = o.inside;
    const a = runAt(r,o.x-o.half);
    if (t < a) break;
    const b = runAt(r,o.x+o.half);
    const jump = r.jump>a ? r.previous : r.jump;
    const land = jump + (740 + Math.sqrt(740*740-4480*h))/2240;
    // 吊牌下方留走道，頭頂升到牌底才碰撞。
    const high = o.t==="sign";
    const lift = r.jump<=b ? r.jump : r.previous;
    const ceiling = lift + flight - (land-jump);
    const hit = high ? (lift+land-jump<a ? Infinity : Math.max(a,ceiling)) :
      jumpHeight(a-jump) < h ? a : land;
    if (hit <= b) {
      if (t < hit) break;
      r.base = r.base+runDistance(hit-r.start)+r.boost;
      r.start = hit + .24;
      r.falls++;
      r.jump = r.previous = r.land = -1;
      r.boost = r.streak = 0;
    } else {
      if (t < b) break;
      r.base += r.boost;
      // 跨過整組才算落地，以跳躍最高點對準障礙中心。
      const mid = o.tail ? (o.x-r.road[r.i-1].x)/960 : 0;
      const margin = Math.abs((a+b)/2-mid-jump-flight/2);
      if (!o.pair) r.streak = !high && margin<.095 ? r.streak+1 : 0;
      r.land = high ? b : jump+flight;
      // 衝刺距離取整數，零頭留給同距離時比公分。
      if (!o.pair && r.streak) { const f=20*(1-margin/.095); r.good++; r.fine+=f-Math.round(f); }
      r.boost = !o.pair && r.streak ? 28+Math.min(6,r.streak)*6+Math.round(20*(1-margin/.095)) : 0;
    }
    r.i++;
  }
  r.d = r.base + runDistance(Math.max(0,t-r.start)) + r.boost*Math.max(0,Math.min(1,(t-r.land)/.25));
  r.n = Math.floor((r.d+1e-7)/50);
  r.y = jumpHeight(t-(r.jump>t ? r.previous : r.jump));
  r.down = Math.max(0,r.start-t);
  return r;
}
export function tapRun(r,t) {
  advanceRun(r,t);
  const at = Math.max(r.start,r.jump+flight);
  if (at-t > .120000001 || r.jump > t) return false;
  r.previous = r.jump;
  r.jump = Math.max(at,t);
  r.moved = true;
  return true;
}
export const runPos = r => [r.n,Math.round(r.y),+!!r.down,Math.round(r.d),r.falls,r.moved?1+r.good:0];
// 同距離先比摔倒，再比好跳，最後比多跑幾公分。
export const runTie = (falls,good,cm) => -(falls||0)*1e6+(good||0)*1000+(cm||0);
export const runMarks = d => ({falls:d?.[4] || 0,good:Math.max(0,(d?.[5] || 0)-1),
  cm:Math.max(0,Math.min(99,(d?.[3] || 0)*2-(d?.[0] || 0)*100)) || 0});
// 兩個同成績的人，差別出在哪一項。
export function tieBy(key,g,a,b) {
  return (key==="run" ? ["falls","good","cm"] : key==="stack" ? ["off"] : []).find(k=>(g[k]?.[a] || 0)!==(g[k]?.[b] || 0));
}
// 同距離的人只多寫分出高下的那一項。
export function runScore(g,id,n) {
  const same=g.scoreTie ? [] : (g.top || []).filter(([i,v])=>i!==id && v===n && !g.noJump?.[i]).map(([i])=>i);
  const by=["falls","good","cm"].filter(k=>same.some(i=>tieBy("run",g,id,i)===k)).pop();
  return n+" 公尺"+(by ? " · "+({falls:"摔 ",good:"好跳 ",cm:"多 "})[by]+(g[by]?.[id] || 0)+(by==="cm"?" 公分":" 次") : "");
}
export function runBot(T,g) {
  const r = runnerState(g.seed), taps = [];
  while (crossing(r) < 25.34) {
    const at = crossing(r);
    const o = r.road[r.i];
    if (o.tail) { advanceRun(r,at+.1); continue; }
    const tap = at-flight/2+(o.pair || 0)/960 + (T.rnd(2001)/1000-1)*(o.pair ? .078 : .158);
    if (tap >= 25) break;
    if ((o.t!=="sign" || T.rnd(12)===0) && tapRun(r,tap)) taps.push(tap);
    advanceRun(r,Math.min(25,at+.15));
    if (at+.15 >= 25) break;
  }
  advanceRun(r,25);
  return ["score",r.n,25000,{seed:g.seed,taps,falls:r.falls}];
}
export function runResult(g,id,local,taps,until=25) {
  const r = runnerState(g.seed,local ? g.ids.indexOf(id) : 0);
  const limit = local ? 15 : Math.min(25,until);
  let last = -1;
  for (const t of taps) {
    if (!Number.isFinite(t) || t < 0 || t < last || t >= limit || !tapRun(r,t)) return null;
    last = t;
  }
  return advanceRun(r,limit);
}
export const runText = (g,r) => r.n+" 公尺" + (g.falls?.[r.id] == null ? "" : " · 摔 "+g.falls[r.id]+" 次");
// 起跳紀錄留在裁判，轉到背景仍照原時限跑完。
export function runHint(T,g,id,m) {
  if (m.course !== g.seed || T.S?.bench?.includes(id)) return;
  const hints = T.hint ||= {};
  const taps = hints[id]?.[0] === g.seed && hints[id][2] || [];
  const gap = T.runPause?.[id]?.ms || 0;
  // 換網路時漏掉的起跳跟著下一包補上，暫停前的舊時間不能混進來。
  const list = m.gap !== undefined && m.gap !== gap ? [] : Array.isArray(m.taps) ? m.taps.slice(0,42) : [m.tap];
  for (const t of list) {
    if (Number.isFinite(t) && t >= 0 && t < 25 && t*1000 <= T.now()-g.since-gap+250 &&
        (!taps.length || t > taps[taps.length-1]) && taps.length < 42) {
      taps.push(t);
      if (g.ph==="play" && T.active(id) && !T.P(id)?.bot) T.moved();
    }
  }
  hints[id] = [g.seed,m.d[0],taps,m.end];
}
function recordRun(g,id,r) {
  g.v[id] = r.moved ? r.n : 0;
  (g.falls ||= {})[id] = r.falls;
  (g.good ||= {})[id] = r.good;
  (g.cm ||= {})[id] = Math.round((r.d+r.fine)*20)/10-r.n*100;
  if (!r.moved) (g.noJump ||= {})[id] = 1;
}
export function progress(plan,ms) {
  const steps=plan[3];
  let lo=0,hi=steps.length;
  while(lo<hi) {
    const mid=(lo+hi)>>1;
    if(steps[mid][0]<=ms) lo=mid+1;
    else hi=mid;
  }
  const d=lo?steps[lo-1].slice(1):[0,0,0];
  if(ms>=plan[2]) { d[0]=plan[1]; d[2]=1; }
  return d;
}
export function miniTeams(key,groups,points) {
  const total=f=>groups.map(l=>l.reduce((n,i)=>n+f(points[i]??0),0));
  const mean=f=>total(f).map((n,i)=>n/groups[i].length);
  if(key==="run") return {sc:total(n=>n)};
  if(key!=="tray") return {avg:mean(n=>n)};
  const cups=mean(n=>Math.floor(n/10000)),ticks=mean(n=>n%10000);
  const seconds=new Set(cups).size===1;
  return {avg:seconds?ticks.map(n=>n/100):cups,seconds,
    display:cups.map((v,i)=>v.toFixed(1)+" 杯 · "+(ticks[i]/100).toFixed(2)+" 秒")};
}
// 隊伍同分時比第二項，用在疊蒸籠和醉步。真的全同才算平手。
export function teamEdge(key,groups,team,g) {
  const keys=key==="run" ? ["falls","good","cm"] : key==="stack" && g.off ? ["off"] : [];
  if (!keys.length || new Set(team).size===team.length) return null;
  const mean=(l,k)=>l.reduce((n,i)=>n+(g[k]?.[i] || 0),0)/l.length*(k==="good" || k==="cm" ? 1 : -1);
  const rows=groups.map((l,i)=>[team[i],...keys.map(k=>mean(l,k))]);
  const split=(a,b)=>rows[a].findIndex((n,j)=>n!==rows[b][j]);
  const cmp=(a,b)=>{ const j=split(a,b); return j<0 ? 0 : rows[b][j]-rows[a][j]; };
  const order=rows.map((_,i)=>i).sort(cmp), last=order.length-1;
  const rank=rows.map((_,i)=>order.filter(j=>cmp(i,j)<0).length);
  const low=split(order[last],order[last-1]);
  return {rank,edge:low>0 ? {by:keys[low-1],win:cmp(order[0],order[1]) ? order[0] : null,lose:order[last]} : undefined};
}
// 電腦疊到當下為止歪多少。
const botLean=(plan,ms)=>lean([0,...plan[3].filter(s=>s[0]<=ms).map(s=>s[4])]);
// 同一張出蟲表供進度、斷線與最後交分驗證。
export function bugCap(T,g,p) {
  const seed=seatSeed(g,p,T.local);
  if(T.wave?.seed!==seed) T.wave={seed,times:bugs(seed,g.seed).filter(b=>b.kind==="bug").map(b=>b.at*1000)};
  const times=T.wave.times;
  if(T.local) return times.length;
  const ms=Math.min(15000,T.now()-g.since);
  let i=0;
  while(i<times.length && times[i]<ms) i++;
  return i;
}
// 最寬畫面盤緣最多提前 1.8 倍半徑碰到豆莢。
export function beanCap(T,g) {
  if(T.beans?.seed!==g.seed) {
    const times=food(g.seed).filter(b=>b.kind==="bean").map(b=>1000*(b.at+(520*.81+51-16*1.8)/(520*b.v)));
    T.beans={seed:g.seed,times};
  }
  const elapsed=Math.min(T.now()-g.since,CATCH_SECONDS*1000);
  let n=0;
  for (const t of T.beans.times) { if(t>elapsed) break; n++; }
  return n;
}
function recordMini(T,g,p,key,x,cap) {
  const seed=seatSeed(g,p,T.local), elapsed=T.now()-g.since, bot=T.P(p)?.bot && T.bw?.[p]?.a;
  // 收包寬限內才到的電腦也停在截止那一格。
  if(bot && bot[2]>g.stop-g.since && Array.isArray(bot[3])) {
    g.v[p]=progress(bot,g.stop-g.since)[0];
    if(key==="stack") (g.off ||= {})[p]=botLean(bot,g.stop-g.since);
    return;
  }
  const packet=Array.isArray(x);
  if(packet && (x.length!==4 || x[1]!==g.seed || !Number.isFinite(x[0]))) return;
  let n=packet?x[0]:x;
  if(!Number.isFinite(n)) return;
  // 舊手機只傳總分，以已收到的進度為上限。
  if(!packet && !bot && (key==="rush" || key==="stack")) {
    const h=T.hint?.[p];
    if(h?.[2]!==undefined) return;
    g.v[p]=h?.[0]===g.seed?Math.max(0,Math.min(cap,Math.floor(h[1])||0,Math.floor(n))):0;
    return;
  }
  const idle=packet && x[2]==="idle";
  if(!T.local && !bot && packet) {
    const played=Math.min(elapsed,g.stop-g.since);
    if(key==="stack" && idle && played+100<Math.min(15000,g.stop-g.since)) return;
    if(key==="tray" && !idle && (n%10000>Math.floor(played/10)+3 || n%10000>TRAY_LIMIT*100)) return;
  }
  if(idle) { (g.idle ||= {})[p]=1; n=key==="tray"?Math.min(n%10000,TRAY_LIMIT*100):0; }
  if(key==="rush" && !idle) {
    const ms=bot?bot[2]:x[3];
    const w=replayRush(seed,bot?bot[4]:x[2],ms);
    if(!w || !T.local && ms>elapsed+250 || !w.over && ms<(g.stop-g.since)-1) return;
    // 空白觸碰和自動通過的停手題都不算出手。
    if (!bot && !w.T.some(q=>q.p || q.pick!=null || q.hx || q.ok && q.k!=="freeze" && q.k!=="catch")) {
      (g.idle ||= {})[p]=1;
      g.v[p]=0;
      return;
    }
    n=w.old?Math.round(w.score*8/12):w.score;
    (g.times ||= {})[p]=Math.round(w.t*1000);
  }
  if(key==="stack" && !bot && !idle) {
    if(!packet || !Array.isArray(x[2]) || x[2].length>110) return;
    const w=tower(seed);
    for(const t of x[2]) {
      if(!Number.isFinite(t) || t>=20 || !T.local && t*1000>Math.min(elapsed+200,g.stop-g.since) || !dropBasket(w,t)) return;
    }
    if(!T.local && !w.dead && elapsed<g.stop-g.since-100) return;
    if (!x[2].length) (g.idle ||= {})[p]=1;
    n=w.levels.length-1;
    (g.off ||= {})[p]=lean(w.levels.map(b=>b.x));
  }
  if(key==="stack" && bot && Array.isArray(bot[3])) (g.off ||= {})[p]=botLean(bot,Infinity);
  if(key==="bang") cap=best(chart(seed,g.seed));
  if(key==="roach") {
    cap=bugCap(T,g,p);
    if(!Number.isInteger(n) || n<0 || n>cap) {
      const h=T.hint?.[p];
      n=h?.[0]===g.seed && h[1]>=0 && h[1]<=cap ? h[1] : 0;
    }
  }
  if(key==="catch") cap=beanCap(T,g);
  if(key==="tray" && !idle) {
    const held=bot?bot[4]:packet?x[3]:0, ticks=n%10000;
    const max=CUPS.reduce((sum,t)=>sum+Math.max(0,ticks-t),0);
    if(Number.isInteger(held) && held>0 && held>=ticks && held<=max) (g.held ||= {})[p]=held;
  }
  if(key==="tray" && n<=60 && !packet && !bot) n*=100;
  g.v[p]=Math.max(key==="bang"?-9999:0,Math.min(cap,Math.floor(n)));
  if(!T.local && ["stack","rush"].includes(key)) {
    // 第一籠故意落空也不能把全桌時間砍半。
    const stop=key==="rush"?T.now()+5500:Math.max(T.now()+9500,g.since+15000);
    if(stop<g.stop) { g.stop=stop; g.due=stop+500+stackWait(T,key); }
  }
}
// 停表才交分的小遊戲，單程慢的手機多等一下。全桌交齊會提早結束。
const stackWait=(T,key)=>["stack","catch","bang","rush"].includes(key) && T.S.mode==="room" ? 700 : 0;
const arcade = (key, d, cap) => ({
  f: "arcade", min: 2, passMax:4, openV:key!=="run", score: key, tm: [0, "rand", "pick"], o: ["個人賽", "隨機分隊", "自己選隊"], ...d,
  start(T, prev = {}) {
    // 保留整數種子，連玩時輪換開場。
    const r = T.rnd(999999996), part = prev.seed === undefined ? r % 3 : (prev.seed + 1) % 3;
    // 點菜只把自己的排列送到手機，舊版照原種子出題。
    const privateData={};
    if (key==="order") {
      // 私人菜單獨立抽籤，不牽動公開種子和分隊順序。
      const draw=crypto.getRandomValues(new Uint32Array(12));
      privateData.menus=Array.from(draw.keys()).sort((a,b)=>draw[a]-draw[b]);
    }
    return { ...privateData, ph: T.local ? "play" : "count", ids: T.ids, seed: r - r % 3 + part + 3, due: T.local ? 0 : T.now() + 3400, ...T.split() }; },
  need(T, g) { return g.ph === "play" ? g.ids : null; },
  freeze(T, g, i) {
    const h = T.hint?.[i];
    if (key === "run" && !(i in g.v) && g.ph === "play" && !T.local) {
      const plan = T.bw?.[i]?.a?.[3];
      const taps = plan?.seed === g.seed ? plan.taps : h?.[0] === g.seed ? h[2] : [];
      if (Array.isArray(taps)) {
        const gap=T.runPause?.[i], since=g.since || 0;
        const elapsed=Math.min(25000,Math.max(0,(gap?.at ?? T.now())-since-(gap?.ms || 0)));
        const end=gap || T.S.bench?.includes(i) ? elapsed/1000 : 25;
        const seq=(taps || []).filter(t=>t<end);
        // 有一跳對不上只略過那一跳，不能整局作廢。
        const r=runnerState(g.seed);
        for (const t of seq) tapRun(r,t);
        advanceRun(r,end);
        if (!seq.length && (T.S.bench?.includes(i) || !h && !plan)) { (g.noJump ||= {})[i]=1; g.v[i]=0; return; }
        return recordRun(g,i,r);
      }
    }
    if(key!=="run" && !(i in g.v)) {
      const plan=T.bw?.[i]?.a;
      if(plan && plan[0]==="score" && Array.isArray(plan[3])) {
        g.v[i]=progress(plan,Math.min(T.now(),g.stop||T.now())-g.since)[0];
        if(key==="stack") (g.off ||= {})[i]=botLean(plan,Math.min(T.now(),g.stop||T.now())-g.since);
      } else {
        // 進度只供顯示，不能代替交卷或重播。
        (g.idle ||= {})[i]=1;
        g.v[i]=0;
      }
      return;
    }
    if (!(i in g.v)) { (g.noJump ||= {})[i]=1; g.v[i]=0; }
  },
  tick(T, g) {
    if (key==="run" && g.ph==="count") {
      T.runPause={};
      for (const id of g.ids) if (T.P(id)?.off) T.runPause[id]={ms:0,at:T.now()};
    }
    // 時間內按的最後一跳可能還在路上，等半秒再結算。
    if (key==="run" && g.ph==="play" && T.S.mode==="room" && T.now()-g.since<25500 &&
        g.ids.some(i=>T.active(i) && !(i in g.v) && T.hint?.[i]?.[0]===g.seed && T.hint[i][3]===0)) {
      g.due=g.since+25500;
      return;
    }
    if (g.ph === "count") T.go({ ph: "play", due: T.now() + d.limit + stackWait(T,key), ...(key==="run"?{}:{stop:T.now()+d.limit-500}) });
    else g.ids.forEach(i => this.freeze(T,g,i));
  },
  act(T, g, p, a, x) {
    if (a !== "score" || g.ph !== "play" || !g.ids.includes(p) || p in g.v) return;
    if(key!=="run") return recordMini(T,g,p,key,x,cap);
    if (Array.isArray(x) && Array.isArray(x[2])) {
      if (x.length !== 4 || x[1] !== g.seed || x[2].length > 42 || !T.local && T.now()-g.since < 25000) return;
      const r = runResult(g,p,T.local,x[2]);
      if (r) recordRun(g,p,r);
      return;
    }
  },
  open(T,g) {
    if (key==="run" && !T.local && g.due && T.now()-g.since<25000 && !T.forfeits().length) return;
    const ids=g.ids || T.roster, points={}, secondary={}, idle=[];
    if (key==="order") delete g.menus;
    // 舊手機沒有逐杯時間，整桌就不比總和
    const held=key==="tray" && ids.every(i=>g.held?.[i] || g.idle?.[i] || !(i in g.v)) && g.held;
    // 舊手機沒交每籠的落點，整桌就不比歪多少
    if (key==="stack" && !ids.every(i=>g.off?.[i]!=null || g.idle?.[i] || !(i in g.v))) delete g.off;
    for (const id of ids) {
      if (!(id in g.v) || g.idle?.[id] || g.noJump?.[id]) idle.push(id);
      points[id]=key==="run" && g.noJump?.[id] ? 0 : g.v[id] ?? 0;
      secondary[id]=key==="run" ? runTie(g.falls?.[id],g.good?.[id],g.cm?.[id]) : key==="stack" ? -(g.off?.[id] || 0) : key==="rush" ? -(g.times?.[id] ?? 33000) : held ? held[id] || 0 : 0;
      if (id in g.v) T.best(id,key,points[id]);
    }
    const top=Object.entries(points).sort(([a,x],[b,y])=>idle.includes(a)-idle.includes(b) || y-x || secondary[b]-secondary[a]);
    const groups=T.groups(g), patch={top};
    let team;
    if (groups.length) {
      Object.assign(patch,miniTeams(key,groups,points));
      team=patch.sc || patch.avg;
      if (key==="rush" && T.S.cup?.mode==="duel" && groups.length===2 && team[0]===team[1]) {
        team=groups.map(l=>secondary[l[0]]);
      }
      const tie=teamEdge(key,groups,team,g);
      if (tie) { team=tie.rank; patch.edge=tie.edge; }
    }
    const why=key==="tray" && top[0]?.[1]>=10000?"剩杯最少":d.why;
    T.judge(points,team?.length===3?"三隊墊底":team?"整隊"+why:idle.length?"沒有操作":why,patch,{idle,secondary,team});
  },
  gone() {}, bot: (T, g, id) => { if (g.ph !== "play" || !g.ids.includes(id) || id in g.v) return null; return d.bot(T,g,id); },
});
// 端酒撐滿的人都在同一刻交分。盤面照樣準時停，只多等慢的線路，交齊就立刻結算。
const withGrace = (ms, ...a) => {
  const game=arcade(...a), tick=game.tick;
  game.tick=function(T,g) { const opening=g.ph==="count"; tick.call(this,T,g); if(opening && T.S.g.due) T.S.g.due+=ms; };
  return game;
};
// 伺服器即時運算的對戰：分數由 live.js 算完後用 over 送進來
// 人少的時候請電腦來湊到四個。電腦不用喝，也不算名次
const CPU = ["店長", "隔壁桌", "外送員", "大廚", "保全", "代駕"], cpuOf = i => ({ name: CPU[i % CPU.length] + (i < CPU.length ? "" : "二號"), av: cast(i + 1) });
// 分隊的時候這個人（或電腦）在哪一隊
export const sideOf = (g, id) => g.B?.includes(id) || g.tms?.[id] === 1 ? 1 : 0;
const human = (g, r) => r.filter(x => !g.cpu?.[x.id]);
// 槍戰、坦克和躲避球沿用開局隊籍
const squad = (T, g) => {
  const ids = T.roster, cpu = {}, tms = {}, n = i => ids.filter(p => tms[p] === i).length;
  if (g.nt) {
    for (const id of ids) {
      const side=g.fix ? T.S.side[id] : g.tms[id];
      if (side!==undefined) tms[id]=side;
    }
    for (const id of ids) if (tms[id]===undefined) {
      const counts=Array.from({length:g.nt},(_,i)=>n(i));
      tms[id]=counts.indexOf(Math.min(...counts));
    }
  }
  const L = [...ids, ...Object.keys(cpu)], o = T.rnd(FK.length), of = i => ids.filter(p => tms[p] === i);
  return { tms, cpu, fs: Object.fromEntries(L.map((id, i) => [id, FK[(i + o) % FK.length]])), order: T.shuf(ids), goal: goalOf(g.md, g.nt, L.length), ...(g.nt === 2 ? { A: of(0), B: of(1) } : {}) };
};
// 打散重分，每隊人數最多差一個
const deal = (T, g) => { const o = T.rnd(g.nt); T.shuf(T.roster).forEach((i, k) => g.tms[i] = (k + o) % g.nt); };
// 練習桌人數已經選好。
const fill = (T, g) => {
  if (GAMES[T.S.game]?.fill && !T.S.cup && !g.A && T.opt === 3 && T.S.mode !== "solo") {
    const n = Math.max(0, 4 - T.roster.length);
    g.cpu = Object.fromEntries(Array.from({ length:n }, (_,i) => ["cpu"+i, cpuOf(i)]));
  }
  return g;
};
const SOLO4 = ["各打各的", "隨機分隊", "自己選隊", "電腦補位"];
function raceSeats(T) {
  const t = T.split(), g = fill(T, { A: null, B: null, ...t, order: T.shuf(T.ids), cpu: {}, tms: {} });
  const size = [g.A?.length || 0, g.B?.length || 0];
  for (const id of g.order) g.tms[id] = +!!g.B?.includes(id);
  for (const id in g.cpu) { const i = +(size[0] > size[1]); g.tms[id] = i; size[i]++; }
  return g;
}
function tankSeats(T) {
  const t = T.split();
  if (!t) return fill(T, { order: T.shuf(T.ids), cpu: {} });
  const { A, B, cpu, order, tms } = squad(T, { nt: 2, tms: Object.fromEntries(T.ids.map(i => [i, +t.B.includes(i)])) });
  return { A, B, cpu, order, tms };
}
function dodgeTeams(T) {
  const t = T.split();
  if (t?.tms) return {nt:3,...squad(T,{nt:3,tms:t.tms})};
  if (!t) { const g = fill(T, { cpu: {}, tms: {}, order: T.shuf(T.ids) }), o = T.rnd(FK.length); g.fs = Object.fromEntries([...T.ids, ...Object.keys(g.cpu)].map((id, i) => [id, FK[(i + o) % FK.length]])); return g; }
  const { cpu, fs, order, A, B, tms } = squad(T, { nt: 2, tms: Object.fromEntries(T.ids.map(i => [i, +t.B.includes(i)])) });
  return { cpu, fs, order, A, B, tms };
}

// 各場地只轉換分數與欄位，輸贏交給同一個裁判。
export function battleValue(k,b,sc) {
  if(k==="gun") return b.d==null ? sc?.[b.tm] ?? b.k : b.k;
  return k==="seat" ? b.sits ?? b.rd : k==="tag" ? -b.misses : b.cap ?? b.pt ?? b.n ?? b.score ?? -b.misses;
}
export function matchTotals(T,g,rows,values) {
  const k=T.S.game,groups=T.groups(g),teams=groups.length,value=b=>battleValue(k,b,rows.sc);
  const points=values || Object.fromEntries(human(g,rows).map(b=>[b.id,value(b)]));
  const sc=rows.sc?.length===(teams || rows.length) ? [...rows.sc] :
    teams ? groups.map(l=>l.reduce((n,id)=>n+(points[id]||0),0)) : rows.map(value);
  return sc;
}
export function matchResult(T,g,rows,preview=false) {
  if (T.local && T.S.game==="dodge" && g.rows) {
    rows=[...g.rows,...rows.filter(b=>b.id===g.t)];
    if (rows.length<T.roster.length) return T.go(GAMES.dodge.turn(T,rows));
    g.order=T.roster; g.cpu={}; g.rows=rows;
  }
  const k=T.S.game, groups=T.groups(g), teams=groups.length;
  const idle=rows.idle || rows.filter(b=>b.idle && !T.P(b.id)?.bot).map(b=>b.id);
  const value=b=>battleValue(k,b,rows.sc);
  const tab=human(g,rows), points={}, ko={};
  for (const b of tab) {
    points[b.id]=value(b);
    ko[b.id]=b.ko || b.k || 0;
  }
  tab.sort((a,b)=>idle.includes(a.id)-idle.includes(b.id) || points[b.id]-points[a.id] || (b.ko||0)-(a.ko||0));
  const sc=matchTotals(T,g,rows,points);
  // 開打中整隊離席算棄賽，時間到全桌零分才算作廢。
  const stopped=k==="tag" && rows.cancelled || k==="brawl" && rows.length &&
    rows.every(b=>b.cap===0 && !b.ko) && !(rows.running && T.forfeits(g).length);
  const result={tab,sc,...(stopped && {void:true,cancelled:true}),kt:rows.kt,...(idle.length && {inactive:idle})};
  const empty=tab.every(b=>k==="snake" ? !b.eaten && !b.k && !(b.n<8) :
    k==="race2" ? !b.time && !(b.s>0 || b.s==null && b.n>0) : !value(b) && !ko[b.id]);
  if (!T.local && (empty || T.S.mode==="room" && rows.nudge)) {
    result.void=true; result.noPlay=true;
  }
  if (k==="race2") {
    result.lap=course(g).L;
    if (teams) result.sums=groups.map(l=>l.reduce((n,id)=>n+rows.length-Math.max(1,points[id])+1,0));
  }
  const reasons={
    dodge:["躲避球最低分","躲避球最低分"],brawl:["瓶蓋最少","整隊瓶蓋最少"],splash:["水球最低分","水球輸隊"],tank:["坦克分數最低","整隊坦克分數最低"],
    gun:["槍戰最低分","整隊槍戰最低分"],sumo:["相撲最低分","整隊相撲最低分"],floor:["踩空最多次","整隊踩空最多次"],
    race2:[rows.some(b=>b.time)?"最後送到":"跑得最少","整隊送太慢"],tag:["被炸最多次","整隊被炸最多次"],
    seat:["最先淘汰","整隊坐到最少次"],snake:["酒蟲最短","酒蟲輸隊"]
  };
  if (k==="sumo" && rows.every(b=>b.pt==null)) reasons.sumo=["掉下桌最多次","整隊掉下桌最多次"];
  if (k==="seat" && rows.every(b=>b.sits==null)) reasons.seat=["沒坐到最多次","整隊沒坐到最多次"];
  // 首輪出局才喝，後面只爭冠軍。
  if (k==="seat" && !teams && tab.some(b=>b.sits>0) && tab.some(b=>b.rd===1 && !b.sits)) {
    const hitLosers=tab.filter(b=>b.rd===1 && !b.sits).map(b=>b.id);
    const hitWinners=tab.filter(b=>b.rd===99).map(b=>b.id);
    return T.judge(points,"第一輪沒坐到",result,{g,hitLosers,hitWinners,preview});
  }
  // 板凳保留實際次數，只剩一隊就由該隊獲勝。
  const champion=k==="seat" && teams===2 && tab.find(b=>b.rd===99 && b.sits>0);
  // 賽車名次合計相同，看哪隊先到。
  const front=k==="race2" && teams===2 && sc[0]===sc[1] && tab.length>1 && points[tab[0].id]>points[tab[1].id] && !idle.includes(tab[0].id) && tab[0];
  if(front) result.front=groups.findIndex(l=>l.includes(front.id));
  const decider=champion || front;
  const team=decider ? groups.map(l=>+l.includes(decider.id)) : teams ? sc : null;
  const why=front?"名次合計相同，沒搶到第一":champion?"場上只剩對方隊員":!teams && idle.length?"沒有操作":reasons[k][+!!teams];
  return T.judge(points,why,result,{g,team,idle,ko,secondary:k==="brawl"?ko:{},preview});
}

// 即時遊戲的開場倒數，手機與伺服器共用。
export const countMillis = k => ({ brawl: 3500, tank: 3400, dodge: 3000, tug: 4200 })[k] || 3400;
export function countSeconds(k,g,now) {
  const lead=k==="dodge" || k==="sumo"?0:k==="brawl"?500:350;
  return Math.max(0,Math.min(3,Math.ceil(((g.countEnd || g.due || g.since+countMillis(k))-lead-now)/1000)));
}
const versus = d => ({
  battle: d.over===matchResult,
  f: "arcade", min: 2, phones: 1, wide: 1,
  need() { return null; }, gone() {}, act() {}, bot: () => null, ...d,
  tick(T, g) {
    if (g.ph !== "count") return;
    g.order ||= [...g.A, ...g.B];
    T.go({ ph: "play" });
  },
});

const limit = (T,s) => ({due:T.now()+s*1000,endAt:T.now()+s*1000});
const zeros = ids => Object.fromEntries(ids.map(p=>[p,0]));
function ranked(T,g,why,lowWins=false) {
  const rows=g.ids.map(p=>[p,g.sc[p]]).sort((a,b)=>lowWins?a[1]-b[1]:b[1]-a[1]);
  T.judge(Object.fromEntries(rows.map(([id,n])=>[id,lowWins?-n:n])),why,{rows});
}

// 同一組題號有相近的外形或動作，沿用原題庫順序。
const pictureFamilies = [
  [183,551,765,766], // 刺蝟 豪豬 穿山甲 食蟻獸
  [552,553,767,768], // 毛栗 仙人球 松果 蒼耳
  [359,75,554,555], // 巫婆 魔術師 魔法師 仙女
  [5,556,557,558], // 夜市 菜市場 廟會 早餐街
  [126,559,560,561], // 生日蛋糕 結婚蛋糕 杯子蛋糕 草莓蛋糕
  [1,562,563,564], // 珍珠奶茶 椰果奶茶 檸檬紅茶 冰咖啡
  [3,67,565,566], // 台北一零一 艾菲爾鐵塔 東京鐵塔 比薩斜塔
  [65,213,567,568], // 自由女神 石獅子 人面獅身像 復活節石像
  [66,260,769,770], // 金字塔 沙漠 沙丘 綠洲
  [231,367,350,771], // 沙堡 城堡 監獄 碉堡
  [2,105,119,569], // 臭豆腐 鹽酥雞 薯條 炸雞排
  [4,40,296,570], // 機車 腳踏車 三輪車 重機
  [6,98,571,572], // 撈金魚 釣魚 捕蝦 撈蝌蚪
  [7,114,110,116], // 鳳梨酥 月餅 車輪餅 蛋塔
  [8,573,574,575], // 小籠包 肉包 水餃 燒賣
  [9,576,577,578], // 香腸攤 雞排攤 熱狗攤 烤玉米攤
  [10,579,580,532], // 卡拉OK 演唱會 合唱團 上台報告
  [11,581,582,583], // 酒瓶 汽水瓶 醬油瓶 奶瓶
  [12,13,197,584], // 蝦子 螃蟹 龍蝦 寄居蟹
  [14,156,155,585], // 火鍋 電鍋 平底鍋 砂鍋
  [15,586,587,470], // 烤肉 野炊 烤地瓜 營火
  [16,270,266,265], // 仙人掌 盆栽 玫瑰 向日葵
  [17,207,177,180], // 長頸鹿 梅花鹿 斑馬 駱駝
  [18,208,206,178], // 無尾熊 北極熊 黑熊 大貓熊
  [19,187,186,588], // 企鵝 鴨子 天鵝 鵝
  [20,198,589,194], // 章魚 烏賊 魷魚 水母
  [671,195,199,672], // 珊瑚 海星 海馬 海膽
  [21,210,202,175], // 恐龍 噴火龍 蜥蜴 鱷魚
  [22,64,279,590], // 外星人 機器人 太空人 宇航犬
  [23,370,364,591], // 忍者 騎士 海盜 武士
  [24,361,362,363], // 美人魚 精靈 天使 惡魔
  [25,215,214,772], // 雪人 不倒翁 招財貓 達摩娃娃
  [216,773,774,775], // 稻草人 木偶 胡桃鉗士兵 晴天娃娃
  [26,137,592,593], // 聖誕樹 椰子 松樹 蘋果樹
  [27,594,351,595], // 鞭炮 煙火 炸彈 仙女棒
  [28,596,467,465], // 紅包 信封 護照 皮夾
  [29,543,597,776], // 舞龍舞獅 踩高蹺 花車遊行 陣頭
  [548,777,778,779], // 划龍舟 划獨木舟 划水上腳踏船 划橡皮艇
  [30,38,219,314], // 天燈 熱氣球 氣球 燈籠
  [31,257,780,781], // 颱風 龍捲風 沙塵暴 暴風雪
  [258,32,782,783], // 海嘯 地震 山崩 水災
  [33,276,784,785], // 彩虹 銀河 極光 彩霞
  [254,598,786,787], // 流星 彗星 流星雨 隕石
  [34,261,599,788], // 火山 冰山 雪山 富士山
  [259,789,790,791], // 瀑布 山泉 河流 噴泉
  [35,600,601,602], // 沙灘 海島 海港 海岸公路
  [36,380,379,299], // 衝浪 滑雪 溜冰 滑板
  [37,287,285,365], // 潛水艇 郵輪 帆船 海盜船
  [286,792,793,794], // 獨木舟 木筏 橡皮艇 竹筏
  [39,282,228,284], // 飛機 直升機 紙飛機 滑翔翼
  [41,289,288,603], // 垃圾車 消防車 救護車 卡車
  [42,315,604,313], // 紅綠燈 路燈 路牌 招牌
  [43,292,293,605], // 捷運 火車 高鐵 電車
  [44,606,795,796], // 便利商店 郵局 藥局 超市
  [310,309,797,798], // 停車場 加油站 洗車場 修車廠
  [45,249,607,608], // 提款機 夾娃娃機 自動販賣機 售票機
  [46,431,609,610], // 馬桶 浴缸 洗手台 小便斗
  [47,436,611,612], // 牙刷 梳子 刮鬍刀 刷子
  [48,51,799,800], // 電風扇 吹風機 抽風機 吊扇
  [613,424,801,802], // 電鑽 吸塵器 電鋸 噴漆槍
  [49,157,158,50], // 冷氣 冰箱 微波爐 洗衣機
  [52,463,455,733], // 眼鏡 墨鏡 泳鏡 面罩
  [53,439,615,616], // 口紅 指甲油 香水 睫毛膏
  [54,456,457,694], // 高跟鞋 雨鞋 夾腳拖 溜冰鞋
  [55,618,283,803], // 雨傘 遮陽傘 降落傘 海灘傘
  [619,804,805,806], // 雨衣 風衣 羽絨衣 斗篷
  [56,402,620,621], // 吉他 小提琴 烏克麗麗 琵琶
  [57,317,807,808], // 麥克風 手電筒 螢光棒 擴音器
  [421,809,810,811], // 電燈泡 燈管 檯燈 探照燈
  [124,107,149,125], // 冰淇淋 棉花糖 棒棒糖 冰棒
  [58,60,59,812], // 骰子 麻將 撲克牌 骰盅
  [622,813,814,815], // 西洋棋 象棋 圍棋 跳棋
  [61,337,623,624], // 相機 攝影機 拍立得 監視器
  [62,338,339,625], // 望遠鏡 放大鏡 顯微鏡 潛望鏡
  [63,281,626,280], // 時光機 飛碟 太空船 火箭
  [68,355,816,817], // 武士刀 寶劍 彎刀 匕首
  [353,708,818,819], // 弓箭 彈弓 十字弓 投石器
  [354,736,820,821], // 盾牌 拳擊護具 護膝 防彈背心
  [69,461,462,822], // 皇冠 草帽 棒球帽 巫師帽
  [70,627,628,629], // 寶藏 金條 金幣 鑽石
  [71,72,73,74], // 鬼 殭屍 木乃伊 吸血鬼
  [76,77,78,346], // 廚師 警察 醫生 牙醫
  [79,369,630,368], // 新娘 公主 皇后 國王
  [80,218,631,823], // 嬰兒 布偶 洋娃娃 泰迪熊
  [632,824,825,826], // 奶嘴 奶粉罐 圍兜 奶瓶刷
  [81,491,492,494], // 告白 求婚 結婚 分手
  [82,523,521,522], // 失眠 打呼 做惡夢 夢遊
  [83,511,508,515], // 宿醉 嘔吐 暈倒 頭痛
  [84,376,94,226], // 跳健康操 瑜伽 跳舞 跳繩
  [85,526,477,475], // 迷路 遲到 趕火車 等公車
  [86,478,479,480], // 塞車 開車 倒車入庫 開罰單
  [87,487,531,633], // 發票中獎 簽樂透 領薪水 中頭獎
  [88,513,512,634], // 搶廁所 拉肚子 放屁 憋尿
  [89,635,636,637], // 自拍 拍照 錄影 直播
  [90,524,525,638], // 打瞌睡 賴床 伸懶腰 打哈欠
  [91,517,516,509], // 打噴嚏 感冒 發燒 流鼻血
  [92,498,497,500], // 划拳 握手 牽手 鼓掌
  [93,639,640,641], // 乾杯 敬茶 喝湯 喝珍奶
  [95,96,232,235], // 溜滑梯 盪鞦韆 蹺蹺板 旋轉木馬
  [97,642,643,644], // 拔河 拔蘿蔔 拉繩子 放風箏
  [99,473,645,646], // 露營 登山 野餐 爬山看日出
  [100,647,648,377], // 泡溫泉 洗澡 泡腳 游泳
  [101,102,112,115], // 滷肉飯 牛肉麵 豆花 湯圓
  [103,120,127,649], // 蚵仔煎 披薩 荷包蛋 蔥油餅
  [104,118,122,650], // 刈包 漢堡 熱狗 三明治
  [106,109,827,828], // 章魚燒 雞蛋糕 炸花枝丸 地瓜球
  [108,829,830,831], // 糖葫蘆 烤肉串 串燒麻糬 關東煮
  [654,113,121,653], // 三角飯糰 肉粽 壽司 飯糰
  [117,832,833,834], // 甜甜圈 貝果 洋蔥圈 鳳梨片
  [111,651,652,835], // 刨冰 水果冰 豆花冰 紅豆冰
  [123,836,837,838], // 爆米花 洋芋片 玉米片 蝦餅
  [128,839,840,841], // 茶葉蛋 溏心蛋 皮蛋 鹹鴨蛋
  [129,140,132,138], // 玉米 紅蘿蔔 香蕉 辣椒
  [130,141,143,655], // 西瓜 南瓜 高麗菜 哈密瓜
  [131,134,656,657], // 鳳梨 榴槤 釋迦 火龍果
  [133,135,136,658], // 草莓 葡萄 芒果 櫻桃
  [139,144,842,843], // 洋蔥 大蒜 白蘿蔔 甜菜根
  [145,844,845,846], // 花生 蠶豆 核桃 開心果
  [142,847,848,849], // 香菇 杏鮑菇 金針菇 木耳
  [146,147,148,150], // 吐司 餅乾 巧克力 口香糖
  [151,152,153,154], // 吸管 筷子 湯匙 叉子
  [159,322,324,700], // 開瓶器 螺絲起子 剪刀 鉗子
  [321,701,850,851], // 鐵鎚 斧頭 木槌 十字鎬
  [160,659,660,661], // 茶壺 水壺 咖啡壺 澆花壺
  [161,179,662,852], // 獅子 狐狸 老虎 豹
  [205,853,854,855], // 山豬 野狼 狐獴 野狗
  [162,176,663,664], // 大象 河馬 犀牛 水牛
  [163,182,164,181], // 猴子 松鼠 兔子 袋鼠
  [165,200,856,857], // 烏龜 海龜 鱉 陸龜
  [166,173,858,859], // 蝸牛 青蛙 蟾蜍 蛞蝓
  [167,168,170,665], // 蝴蝶 蜜蜂 蚊子 蒼蠅
  [169,171,172,666], // 蜘蛛 蟑螂 螞蟻 甲蟲
  [174,667,668,669], // 蛇 蚯蚓 毛毛蟲 鰻魚
  [184,185,188,190], // 貓頭鷹 孔雀 公雞 鸚鵡
  [189,201,211,670], // 老鷹 蝙蝠 鳳凰 白鴿
  [191,192,193,196], // 鯊魚 鯨魚 海豚 河豚
  [203,204,673,674], // 乳牛 綿羊 山羊 牧羊犬
  [209,212,217,675], // 獨角獸 麒麟 木馬 斑馬玩偶
  [220,860,861,862], // 風箏 紙風車 竹蜻蜓 飛行傘
  [221,222,229,863], // 陀螺 溜溜球 毽子 扯鈴
  [223,224,676,677], // 積木 拼圖 魔術方塊 七巧板
  [227,230,678,864], // 彈珠 泡泡 皮球 水球
  [225,865,866,867], // 呼拉圈 救生圈 游泳圈 飛盤
  [233,234,236,868], // 摩天輪 雲霄飛車 碰碰車 旋轉咖啡杯
  [248,237,238,239], // 遊樂園 鬼屋 迷宮 馬戲團
  [240,869,870,871], // 電影院 劇場 音樂廳 歌劇院
  [241,242,243,244], // 圖書館 醫院 學校 警察局
  [245,762,763,764], // 消防局 派出所 消防車庫 救護站
  [246,247,679,680], // 動物園 水族館 博物館 植物園
  [250,311,312,681], // 流動廁所 電話亭 郵筒 警衛亭
  [251,252,273,275], // 太陽 月亮 日出 日食
  [253,255,872,873], // 星星 閃電 星光 月光
  [256,274,874,875], // 下雨 下雪 下冰雹 下太陽雨
  [262,263,264,682], // 森林 竹林 櫻花 花海
  [267,268,269,683], // 荷花 蒲公英 花圈 花束
  [271,272,684,685], // 落葉 楓葉 四葉草 銀杏葉
  [277,278,686,687], // 黑洞 土星 地球 月球表面
  [290,291,688,689], // 怪手 坦克 推土機 吊車
  [294,295,690,691], // 公車 計程車 校車 小巴
  [297,298,301,692], // 嬰兒車 購物車 輪椅 手推車
  [300,693,617,876], // 直排輪 冰刀鞋 球鞋 滑雪靴
  [695,877,878,879], // 滑雪板 衝浪板 滑水板 長板
  [302,303,696,697], // 拐杖 柺杖糖 雨傘柄 登山杖
  [304,345,471,334], // 方向盤 體重計 指南針 手錶
  [306,307,308,698], // 斑馬線 隧道 平交道 天橋
  [316,318,699,880], // 蠟燭 打火機 火柴 火把
  [319,881,882,883], // 滅火器 消防栓 消防水帶 消防斧
  [320,884,885,886], // 梯子 樓梯 電扶梯 繩梯
  [323,887,888,889], // 鋸子 剪枝剪 美工刀 鋸齒刀
  [325,326,702,890], // 膠帶 迴紋針 訂書機 長尾夾
  [328,891,892,893], // 橡皮擦 修正帶 粉筆 板擦
  [327,329,894,895], // 鉛筆 尺 原子筆 蠟筆
  [405,896,897,898], // 長笛 直笛 竹笛 豎笛
  [340,341,899,900], // 溫度計 針筒 滴管 試管
  [330,357,901,902], // 地球儀 水晶球 玻璃雪球 星空儀
  [331,332,703,903], // 黑板 書包 課桌椅 講桌
  [333,335,336,704], // 鬧鐘 沙漏 日曆 時鐘
  [342,904,905,906], // 藥丸 藥水 藥膏 藥包
  [343,344,907,908], // 繃帶 口罩 紗布 OK繃
  [347,909,910,911], // 心電圖 心跳監視器 腦波圖 X光片
  [705,706,707,912], // 聽診器 血壓計 點滴 氧氣罩
  [348,913,914,915], // 骷髏 骨頭 肋骨 骨架
  [349,916,917,918], // 手銬 腳鐐 鐵鍊 鎖頭
  [352,919,920,921], // 大砲 迫擊砲 火箭筒 機關槍
  [371,388,922,923], // 忍者飛鏢 飛鏢 迴力鏢 飛刀
  [356,358,360,924], // 魔杖 掃把 魔法陣 魔法書
  [366,472,709,710], // 藏寶圖 地圖 海圖 星座圖
  [372,373,374,711], // 相撲 拳擊 跆拳道 柔道
  [375,712,713,714], // 舉重 伏地挺身 深蹲 拉單槓
  [378,395,396,394], // 跳水 跳傘 高空彈跳 潛水
  [381,382,383,384], // 籃球 棒球 足球 保齡球
  [385,387,389,925], // 高爾夫球 撞球 桌球 網球
  [386,926,927,928], // 羽毛球 羽球拍 網球拍 桌球拍
  [390,715,716,717], // 射箭 射擊 擲標槍 丟鉛球
  [391,392,718,719], // 馬拉松 接力賽 跨欄 百米賽跑
  [393,720,929,930], // 攀岩 攀樹 爬繩 爬牆
  [397,398,931,932], // 騎馬 鬥牛 賽馬 騎駱駝
  [399,400,514,721], // 拔牙 打針 牙齒痛 看醫生
  [401,406,722,723], // 鋼琴 手風琴 電子琴 木琴
  [403,407,724,933], // 鼓 三角鐵 鈴鼓 銅鈸
  [404,934,935,936], // 喇叭 薩克斯風 長號 法國號
  [408,409,937,938], // 耳機 收音機 音響 隨身聽
  [410,939,940,412], // 電視 桌上型電腦 電腦螢幕 筆記型電腦
  [725,941,942,943], // 平板電腦 智慧型手機 電子書閱讀器 掌上遊戲機
  [414,413,944,945], // 鍵盤 滑鼠 觸控板 繪圖板
  [415,946,947,948], // 印表機 掃描器 傳真機 碎紙機
  [416,417,422,949], // 隨身碟 充電線 插頭 充電器
  [418,726,727,728], // 無線網路 藍牙 手機訊號 衛星天線
  [419,729,950,951], // 自拍棒 麥克風架 腳架 釣竿
  [420,411,952,953], // 遊戲搖桿 遙控器 遊戲手把 手機鍵盤
  [730,954,955,956], // 電動牙刷 刮鬍機 電動理髮器 沖牙機
  [423,957,958,959], // 掃地機器人 拖地機器人 自動拖把 擦窗機器人
  [425,426,960,961], // 熨斗 縫紉機 蒸氣掛燙機 毛球修剪器
  [731,962,963,964], // 烤麵包機 烤箱 鬆餅機 氣炸鍋
  [427,965,966,967], // 晾衣服 摺衣服 曬棉被 洗衣服
  [428,968,969,970], // 洗碗 洗菜 洗米 洗水果
  [429,971,972,973], // 拖地 掃地 擦窗戶 刷地板
  [430,974,975,976], // 倒垃圾 垃圾分類 撿垃圾 換垃圾袋
  [432,977,978,979], // 蓮蓬頭 水龍頭 噴水槍 噴霧瓶
  [433,980,981,982], // 衛生紙 擦手紙 濕紙巾 捲筒紙
  [434,732,983,984], // 牙膏 洗髮精 沐浴乳 洗面乳
  [435,734,985,986], // 鏡子 窗戶 相框 穿衣鏡
  [442,614,987,988], // 安全帽鏡片 蛙鏡 護目鏡 滑雪鏡
  [437,438,441,735], // 刮鬍子 化妝 燙頭髮 洗臉
  [440,445,989,990], // 假睫毛 黑眼圈 眼袋 雙眼皮
  [443,991,992,993], // 鬍子 眉毛 鬢角 鼻毛
  [447,994,995,996], // 肚臍 胸口 腹肌 腰圍
  [444,451,459,464], // 蝴蝶結 領帶 圍巾 皮帶
  [305,997,998,999], // 安全帽 工地帽 消防帽 橄欖球頭盔
  [446,460,458,1000], // 拳擊手套 手套 襪子 棒球手套
  [449,448,450,737], // 戒指 項鍊 耳環 手環
  [452,453,454,738], // 西裝 旗袍 比基尼 洋裝
  [466,1001,1002,1003], // 行李箱 旅行袋 後背包 公事包
  [468,469,474,1004], // 帳篷 睡袋 野餐墊 天幕
  [476,739,540,740], // 追垃圾車 追公車 追小偷 趕飛機
  [481,482,483,484], // 排隊 結帳 殺價 刷卡
  [485,486,488,741], // 數鈔票 存錢筒 搶銀行 領錢
  [489,490,742,743], // 小偷 偵探 強盜 保鑣
  [493,495,496,744], // 吵架 親吻 擁抱 打架
  [499,501,745,746], // 揮手 比讚 敬禮 比愛心
  [502,507,506,505], // 翻白眼 害羞 生氣 尖叫
  [503,504,510,747], // 大笑 大哭 流口水 傻笑
  [518,748,749,750], // 抓癢 擦汗 抓頭 伸懶筋
  [519,520,751,752], // 踩到狗大便 踩到香蕉皮 踩到積水 踩到圖釘
  [527,528,529,530], // 加班 開會 面試 被老闆罵
  [533,534,535,1005], // 考試 作弊 畢業 上課
  [536,1006,1007,1008], // 當兵 站哨 行軍 軍訓
  [537,1009,1010,1011], // 包粽子 包水餃 包餛飩 包春捲
  [538,539,550,1012], // 貼春聯 剪窗花 守歲 發紅包
  [541,753,754,755], // 吹蠟燭 吹泡泡 吹氣球 吹風
  [542,544,545,546], // 舞獅採球 布袋戲 歌仔戲 打太鼓
  [547,756,757,758], // 滾鐵圈 滾雪球 推輪胎 推巨石
  [549,759,760,761], // 猜燈謎 猜拳 猜數字 猜歌
];
function pictureOptions(T,word,custom) {
  const i=C.DRAW.indexOf(word)+1, family=pictureFamilies.find(l=>l.includes(i));
  const list=custom || family.map(n=>C.DRAW[n-1]);
  return T.shuf([word,...T.shuf(list.filter(w=>w!==word)).slice(0,3)]);
}

export function longStroke(s) {
  for (let i=4;i<s.length;i+=2) if (Math.hypot(s[i]-s[2],s[i+1]-s[3])>=40) return true;
  return false;
}
export const GAMES = {
  // ───── 比手腳 ─────
  brawl: versus({
    teamGoal: "尾刀搶一半進位，比全隊總蓋數",
    n: "熱炒大亂鬥", wide: 1, d: "追著蓋最多的人打，最後一擊搶一半", mins: 1, live: "brawl",
    lead: 3,
    how: ["左手走去撿蓋，右手朝對手拖住連打", "尾刀搶一半進位，同蓋比擊倒", "墊底的人各喝一口"],
    tm: [0, "rand", "pick"], o: SOLO4.slice(0,3),
    start(T, prev) { const f = {}; T.ids.forEach(i => f[i] = prev.fs?.[i] || T.pick(FK)); return { ph: "ready", fs: f, map: prev.map === undefined ? T.rnd(MAPS.length) : (prev.map + 1) % MAPS.length }; },
    act(T, g, p, a, x) { if (a === "pick" && g.ph === "ready" && FK.includes(x)) g.fs[p] = x; if (a === "go" && g.ph === "ready" && (T.local || p === T.S.host || T.S.mode === "solo")) { T.roster.forEach(i => g.fs[i] ??= T.pick(FK)); const t = T.split(); Object.assign(g, { cpu: null, tms: null }, t); fill(T, g); for (const i in g.cpu) g.fs[i] = T.pick(FK); T.go({ ph: "count", order: T.shuf(T.roster), seed: T.rnd(1e9), due: T.now() + countMillis("brawl"), team: t ? 1 : 0, ...t }); } },
    over: matchResult,
  }),
  slide,
  splash: versus({
    teamRule: "輸的整隊各喝一口", teamGoal: "每噴到一名對手加一分，隊友不暈",
    n: "水球大戰", d: "路口放球堵對手，轉彎躲十字水花", mins: 1, live: "splash", keep: 1,
    lead: 3,
    how: ["水球會擋路，放完就轉彎躲水花", "每噴到一名對手加一分，最高分贏", "最低分的人各喝一口"],
    tm: [0, "rand", "pick"], o: SOLO4.slice(0,3),
    start(T,prev) {
      const teams=dodgeTeams(T), order=prev.order;
      if (order && order.length===teams.order.length && order.every(id=>teams.order.includes(id)))
        teams.order=order.slice(1).concat(order[0]);
      return {ph:"count",map:prev.map===undefined ? T.rnd(3) : (prev.map+1)%3,seed:T.rnd(1e9),
        due:T.now()+3400,...teams,vertical:prev.vertical ?? T.rnd(2),flip:prev.flip===undefined ? T.rnd(2) : teams.A ? 1-prev.flip : prev.flip};
    },
    over: matchResult,
  }),
  tank: versus({
    teamGoal: "打爆坦克得分，全隊總分高就贏",
    n: "酒桶坦克", wide: 1, d: "白圈亮就點射，砲彈能反彈一次", mins: 1, live: "tank",
    lead: 3,
    how: ["左手開車，右手點射白圈或拖曳瞄準", "打爆一台加一分，最高分贏", "最低分的人各喝一口"],
    tm: [0, "rand", "pick"], o: SOLO4.slice(0,3),
    start(T, prev = {}) { return { ph: "count", map: prev.map === undefined ? T.rnd(3) : (prev.map + 1) % 3, seed: T.rnd(1e9), due: T.now() + countMillis("tank"), ...tankSeats(T) }; },
    over: matchResult,
  }),
  gun: versus({
    teamGoal: "放倒加一分，全隊合計",
    n: "瓶蓋槍戰", d: "邊走邊射，搶槍放倒對手", mins: 1, live: "gun",
    lead: 3,
    how: ["左手走位，右手按住追射或拖曳瞄準", "踩槍換武器，放倒一人加一分", "分數最低的人喝一口"],
    o: ["兩隊對打", "三隊混戰", "各打各的"],
    start(T, prev) {
      const requested=[2,3,0][T.opt] || 0, nt=T.S.cup ? T.S.cup.pt.length : T.ids.length%requested===0 ? requested : 0, g = { ph: "ready", nt, md: 0, map: prev.map === undefined ? T.rnd(3) : (prev.map + 1) % 3, tms: {} };
      if (!nt) return { ...g, ph: "count", seed: T.rnd(1e9), due: T.now() + 3400, ...squad(T, g) };
      const cup = T.S.cup && T.split(); if (cup && nt === 3) { g.tms = cup.tms; g.fix = 1; } else if (cup) { cup.A.forEach(i => g.tms[i] = 0); cup.B.forEach(i => g.tms[i] = 1); g.fix = 1; } else if (nt) { const keep = prev.nt === nt && prev.tms; T.shuf(T.roster).forEach((i, k) => g.tms[i] = keep && keep[i] !== undefined ? keep[i] : k % nt); if (!keep || new Set(Object.values(g.tms)).size < Math.min(nt, T.ids.length)) deal(T, g); } return g;
    },
    act(T, g, p, a, x) {
      const boss = T.local || p === T.S.host || T.S.mode === "solo"; if (g.ph !== "ready") return;
      if (a === "team" && g.nt && !g.fix && Number.isInteger(x) && x >= 0 && x < g.nt && T.ids.includes(p) && g.tms[p]!==x) {
        const swap=T.roster.find(id=>g.tms[id]===x && T.P(id)?.bot) || T.roster.find(id=>g.tms[id]===x);
        if (swap) { g.tms[swap]=g.tms[p]; g.tms[p]=x; }
      }
      if (a === "mix" && boss && g.nt && !g.fix) deal(T, g);
      if (a === "go" && boss) { if (!g.fix && T.roster.length%g.nt) { g.nt=0; g.tms={}; } else if (!g.fix && Object.values(g.tms).some(i=>T.roster.filter(id=>g.tms[id]===i).length!==T.roster.length/g.nt)) deal(T,g); T.go({ ph: "count", nt: g.nt, md: 0, map: g.map, seed: T.rnd(1e9), due: T.now() + 3400, ...squad(T, g) }); }
    },
    // 倒數沿用開局名單
    seats: squad,
    over: matchResult,
  }),
  sumo: versus({
    teamGoal: "撞人下桌加一，落桌扣一",
    n: "碰杯相撲", d: "推杯走位，按衝把對手撞下桌", mins: 1, live: "sumo",
    lead: 3,
    how: ["滑動走位，朝對手按衝", "撞人下桌加一，落桌扣一", "分數最低的人喝一口"],
    tm: [0, "rand", "pick"], o: SOLO4.slice(0,3),
    start(T) { const t = T.split(); return fill(T, { ph: "count", tb: 0, order: T.shuf(T.ids), seed: T.rnd(1e9), due: T.now() + 3400, ...t }); },
    over: matchResult,
  }),
  floor: versus({
    teamGoal: "全隊合計摔得少就贏",
    n: "踩空", d: "踩過的磚會裂，跳過洞、撞開對手", mins: 1, live: "floor", min: 3, keep: 1,
    lead: 3,
    how: ["滑著走，看到洞就按跳", "跳過破洞，撞開對手，摔最少就贏", "摔最多次的人各喝一口"],
    tm: [0, "rand", "pick"], o: SOLO4.slice(0,3), seats: dodgeTeams,
    start(T, prev) { return { ph: "count", map: prev.map === undefined ? T.rnd(3) : (prev.map + 1) % 3, seed: T.rnd(1e9), due: T.now() + 3400, ...dodgeTeams(T) }; },
    battle: true,
    over(T,g,rows,preview) {
      if (rows.idle && rows.brief?.length) {
        for (const id of rows.brief) if (!T.P(id)?.bot && !rows.idle.includes(id)) rows.idle.push(id);
      }
      return matchResult(T,g,rows,preview);
    },
  }),
  dodge: versus({
    teamGoal: "打中對手得一分，全隊總分高就贏",
    n: "熱炒躲避球", d: "搶中線飯糰，看到對手舉球就閃", mins: 1, live: "dodge", keep: 1, localMax:4,
    lead: 3,
    how: ["左手搶飯糰，右手點丟或拖準放手丟", "打中對手得一分，最高分贏", "分數最低的人喝一口"],
    tm: [0, "rand", "pick"], o: SOLO4, fill: 1,
    start(T,prev) {
      if (T.local) return this.turn(T,prev?.ph==="play" ? prev.rows || [] : []);
      return { ph:"count",map:0,seed:T.rnd(1e9),due:T.now()+countMillis("dodge"),...dodgeTeams(T) };
    },
    turn(T,rows) {
      const t=T.roster[rows.length];
      return {ph:"handoff",t,rows,map:0,due:0,seed:T.rnd(1e9),order:[t],tms:{},
        fs:{[t]:FK[0],cpu0:FK[1]},cpu:{cpu0:cpuOf(rows.length)}};
    },
    act(T,g,p,a) {
      if (T.local && g.ph==="handoff" && p===g.t && a==="serve") T.go({ph:"count",due:T.now()+countMillis("dodge")});
    },
    over: matchResult,
  }),
  race2: versus({
    teamGoal: "全隊名次加總小的贏，同分看誰先到",
    n: "外送飆車", wide: 1, d: "甩尾抄近路，搶先送到！", mins: 1, live: "race2", keep: 1, localMax:4, battle:true,
    lead: 3,
    how: ["左右滑轉向，順彎滑到冒煙就放手", "氮氣亮就按，最先送到的人贏", "最後一名喝一口"],
    localHow: ["左右滑轉向，順彎冒煙就放手", "輪流按開始，跑完一圈最快的贏", "最後一名喝一口"],
    teamRule: "名次加總大的隊各喝一口，同分看誰先到",
    tm: [0, "rand", "pick"], o: SOLO4.slice(0,3),
    start(T,prev) {
      const map=prev.map===undefined?T.rnd(3):prev.map;
      if(T.local)return this.turn(T,map,prev.ph==="end"?[]:prev.rows || []);
      return {ph:"count",circuit:T.S.mode!=="room" || !!T.circuit?.(),bends:T.S.mode!=="room" || !!T.circuit?.("bends"),map,seed:T.rnd(1e9),due:T.now()+3400,...raceSeats(T)};
    },
    turn(T,map,rows) {
      const t=T.roster[rows.length];
      return {ph:"handoff",t,rows,map,circuit:true,bends:true,variant:rows.length+1,due:0,seed:T.rnd(1e9),order:[t],tms:{},cpu:{}};
    },
    act(T,g,p,a) {
      if(T.local && g.ph==="handoff" && p===g.t && a==="serve")T.go({ph:"count",due:T.now()+3400});
    },
    over(T,g,rows,preview) {
      if(T.local && g.variant){
        delete g.early;
        rows=[...g.rows,...rows];
        if(rows.length<T.roster.length)return T.go(this.turn(T,g.map,rows));
        delete g.rows;
        g.order=T.roster;
        rows.sort((a,b)=>a.idle-b.idle || (a.time||Infinity)-(b.time||Infinity) || b.s-a.s);
        for(const b of rows)b.n=b.idle?1:rows.length-rows.findIndex(p=>p.time===b.time && p.s===b.s);
      }
      return matchResult(T,g,rows,preview);
    },
  }),
  tag: versus({
    teamGoal: "全隊被炸的次數越少越好",
    n: "鞭炮鬼抓人", d: "帶炮追人，碰到對手就傳炮", mins: 1, live: "tag",
    min: 3, max: 6, lead: 3,
    how: ["滑動走，按傳直跑，碰到對手才傳炮", "被炸最少次的人贏", "被炸最多次的人喝一口"],
    tm: [0, "rand", "pick"], o: SOLO4.slice(0,3),
    start(T, prev) { const t = T.split(), g = fill(T, { ph: "count", map: prev.map === undefined ? T.rnd(MAPS.length) : (prev.map + 1) % MAPS.length, order: T.shuf(T.ids), seed: T.rnd(1e9), due: T.now() + 3400, ...t }), L = [...g.order, ...Object.keys(g.cpu || {})], o = T.rnd(FK.length); g.fs = Object.fromEntries(L.map((id, i) => [id, FK[(i + o) % FK.length]])); g.lv = 1; return g; },
    over: matchResult,
  }),
  seat: versus({
    teamGoal: "場上只剩自己隊就贏",
    n: "搶板凳", d: "點地板卡位，音樂停就點空椅", mins: 1, live: "seat",
    lead: 3,
    how: ["點地板卡位，音樂停就點空椅", "搶到最後一張就贏", "第一輪沒坐到的人喝一口"],

    start(T, prev) { const t = T.split(), g = fill(T, { ph: "count", map: prev.map === undefined ? T.rnd(MAPS.length) : (prev.map + 1) % MAPS.length, order: T.shuf(T.ids), seed: T.rnd(1e9), due: T.now() + 3400, ...t }), L = [...g.order, ...Object.keys(g.cpu || {})], o = T.rnd(FK.length); g.fs = Object.fromEntries(L.map((id, i) => [id, FK[(i + o) % FK.length]])); g.lv = 1; return g; },
    over: matchResult,
  }),
  snake: versus({
    teamGoal: "同色可穿，撞異色或鍋邊少一半",
    n: "酒蟲大戰", d: "搶大滴長得快，收鍋比誰長", mins: 1, live: "snake", keep: 1,
    lead: 3,
    how: ["推圓盤用臉吃酒滴，大滴長更多", "撞敵蟲或鍋邊少一半，對撞都扣", "收鍋時最短的人各喝一口"],
    tm: [0, "rand", "pick"], o: SOLO4.slice(0,3),
    start(T) { return fill(T, { ph: "count", order: T.shuf(T.ids), seed: T.rnd(1e9), due: T.now() + 3400, ...T.split() }); },
    over: matchResult,
  }),
  run: arcade("run", { phones: 1,
    teamGoal: "全隊比總距離，沒跳不計距離",
    n: "醉步回家", wide: 1, tv: 1, d: "點一下跳過路障，吊牌下別跳", mins: 1, bot:runBot, limit: 25000, unit: "公尺", top: s => 12 + runDistance(Math.min(s,25))/50, why: "跑得最短",
    lead: 3,
    how: ["點一下跳過路障，兩個靠近一起跳", "吊牌下別跳，落地越準跑越遠", "最短的人喝一口，同距離比誰摔得少"],
  }, 5000),
  rush: arcade("rush", {
    teamGoal: "比全隊平均分，同分不比快",
    n: "手忙腳亂", tv: 1, d: "看大字點或滑，八關搶快！", wide:1, mins: 1, limit: 23500, bot: rushBot, unit: "分", why: "分數最低",
    lead: 3,
    how: ["看大字點或滑，八關各一分", "分高的贏，同分先完成的贏", "墊底的人各喝一口"],
  }, 8),
  roach: arcade("roach", {
    n: "打蟑螂", d: "十五秒拍小強，別打到店貓！", mins: 1, limit: 16000, bot:roachBot, unit: "分", why: "分數最低",
    lead: 3,
    how: ["看到蟑螂就點，別點到貓", "小強加一，貓扣二，最高分贏", "分數最低的人喝一口"],
  }, 41),
  catch: arcade("catch", {
    n: "接毛豆", d: "滑盤搶毛豆，小心辣椒倒扣三分！", mins: 1, limit: CATCH_SECONDS*1000+500, bot:catchBot, unit: "分", why: "分數最低",
    lead: 3,
    how: ["左右滑盤子接毛豆", "毛豆加一分，辣椒扣三分", "分數最低的人喝一口"],
  }, 32),
  stack: arcade("stack", {
    teamGoal: "看全隊平均疊得多高",
    n: "疊蒸籠", d: "對準再放，一籠落空就收攤！", mins: 1, limit: 20500, bot:stackBot, unit: "層", why: "疊最矮",
    lead: 3,
    how: ["上下對齊就點一下放蒸籠", "放歪會變窄，疊得最高贏", "疊得最矮的人喝一口"],
  }, 110),
  bang: arcade("bang", {
    n: "敲碗", d: "看準圓牌進圈，跟著節奏敲碗！", mins: 1, limit: BANG_LIMIT, unit: "分", why: "分數最低", bot: bangBot,
    lead: 3, how: ["圓牌進圈就點同顏色的碗", "敲中加一，正中加二，敲錯扣一", "分數最低的人喝一口"],
  }, BANG_CAP),
  tray: withGrace(1000, "tray", {
    teamGoal: "看全隊平均能留下幾杯",
    n: "端酒不灑", tv:1, d: "反向拖穩酒杯，當心客人撞桌！", mins: 1, limit: TRAY_LIMIT * 1000 + 500, unit: "杯", why: "撐最短", fmt: n => Math.floor(n/10000)+" 杯 · "+((n%10000)/100).toFixed(2)+" 秒",
    lead: 3,
    how: ["杯子往哪滑，就往反方向拖托盤", "先比剩杯，再比撐多久及各杯總秒數", "剩下杯子最少的人喝一口"], bot: trayBot,
  }, 50000 + TRAY_LIMIT*100),
  order: arcade("order", {
    teamGoal: "看全隊平均點對幾道菜",
    n: "老闆點菜", d: "照順序點菜，三輪共十五道！", mins: 1, limit: ORDER_LIMIT * 1000 + 500, unit: "道", why: "點對最少",
    fmt: n => n + " 道", bot: orderBot,
    hide(g,id) {
      const code=g.menus?.[g.ids.indexOf(id)];
      if(code!=null) g.menu=code;
      delete g.menus;
    },
    lead: 3, how: ["紅牌先記，黃牌亮再照順序點菜", "點錯停這輪，累計點對最多贏", "點對最少道菜的人喝一口"],
  }, 15),
  react: {
    judged:true,
    n: "搶杯", f:"arcade", min:2, passMax:4, mins:1, clip:1, d:"兩杯一樣就拍，比五回合手速！",
    lead:3, how:["看到一樣的飲料就拍螢幕", "最快加二，最慢或漏拍扣一，錯扣二", "分數最低的人喝一口"],
    start(T) {
      const R=RX.plan(T);
      return { ph:T.local?"handoff":"rule",ids:[...T.ids],R,i:0,k:R[0],pt:{},ms:{},bad:{},acted:{},
        ...(T.local?{t:T.ids[0],hands:[],counts:T.shuf(RX.FAKES)}:{}),due:T.local?0:T.now()+RX.SHOWR };
    },
    hide(g) { delete g.R; delete g.seq; delete g.yes; delete g.counts; delete g.hands; delete g.wrong; },
    tick(T, g) {
      if (!g.R) return T.begin("react"); // 更新前開到一半的局，重開
      if (g.ph==="rule") {
        const [seq,yes]=RX.deal(T,g.k,g.counts?.[g.i],g.yes?.cups?.[0]);
        T.go({ph:"wait",seq,yes,step:0,card:null,v:{},fault:{},lock:{},wrong:{},due:T.now()+60});
      } else if (g.ph==="wait") {
        const r=g.r;
        if (g.step<g.seq.length) T.go({card:g.seq[g.step++],due:T.now()+RX.HITW});
        else T.go({ph:"hit",card:g.yes,due:T.now()+RX.HITW+(T.S.mode==="room"?RX.GRACE:0)});
        g.r=r; // 同一回合翻牌不換編號，路上的那一拍才認得
      } else if (g.ph==="hit") {
        this.need(T,g).forEach(i=>g.v[i]??=RX.HITW);
      } else if (g.ph==="res") this.advance(T,g);
    },
    advance(T,g) {
      if (g.i+1<RX.ROUNDS) T.go({ph:"rule",i:g.i+1,k:g.R[g.i+1],card:null,v:{},due:T.now()+RX.SHOWR});
      else if (T.local && g.ids.indexOf(g.t)<g.ids.length-1)
        T.go({ph:"handoff",i:0,card:null,v:{},t:g.ids[g.ids.indexOf(g.t)+1],counts:T.shuf(g.counts),due:0});
      else this.fin(T,g);
    },
    need: (T,g) => g.R && g.ph==="hit" ? T.local?[g.t]:g.ids.filter(i=>T.active(i)) : null,
    act(T,g,p,a,x) {
      if (T.local && g.t!==p) return;
      if (T.local && a==="serve" && g.ph==="handoff") return T.go({ph:"rule",due:T.now()+RX.SHOWR});
      if (a!=="slap" || !g.R || !g.card || p in g.v || !g.ids.includes(p) || !T.active(p) ||
          g.ph!=="hit" && g.ph!=="wait" || T.now()<g.lock?.[p]) return;
      (g.acted ||= {})[p]=1;
      if (g.ph==="wait" || x<0) {
        if (x<-1 && g.wrong?.[p]===x) return; // 重連補送的同一下
        (g.wrong ||= {})[p]=x;
        (g.lock ||= {})[p]=T.now()+RX.LOCK;
        (g.fault ||= {})[p]=(g.fault[p]||0)+1;
        g.bad[p]=(g.bad[p]||0)+1;
        return;
      }
      g.v[p]=Math.max(100,Math.min(RX.HITW,Math.round(+x)||RX.HITW));
    },
    open(T,g) {
      const v=T.local?(g.hands[g.i] ||= {}):{};
      for (const i of T.local?[g.t]:g.ids) v[i]=g.v[i]??RX.HITW;
      if (!T.local && Object.values(v).every(t=>t===RX.HITW) && !Object.keys(g.fault||{}).length) return this.advance(T,g);
      const add=RX.score(v);
      const last=!T.local || g.t===g.ids[g.ids.length-1];
      for (const i in v) {
        if (last) g.pt[i]=(g.pt[i]||0)+add[i];
        if (T.local && i!==g.t) continue;
        const cost=(g.fault?.[i]||0)*RX.OOPS;
        g.pt[i]=(g.pt[i]||0)-cost;
        add[i]-=cost;
        g.ms[i]=(g.ms[i]||0)+(v[i]<0?RX.HITW:v[i]);
        if (v[i]>0 && v[i]<RX.HITW) T.best(i,"react",v[i],true);
      }
      T.go({ph:"res",card:g.yes,rv:{...v},add,v:{},due:T.now()+RX.RESW});
    },
    fin(T,g) {
      const L=g.ids.filter(i=>!T.spare(i)), points=i=>g.pt[i]||0;
      const absent=L.filter(i=>g.acted && !(i in g.acted) && (g.i===RX.ROUNDS-1 || Object.keys(g.acted).length));
      const rank=i=>absent.includes(i)?-100:points(i);
      const secondary=Object.fromEntries(L.map(i=>[i,-(g.ms?.[i]||0)]));
      L.sort((a,b)=>rank(b)-rank(a) || secondary[b]-secondary[a]);
      T.judge(Object.fromEntries(L.map(i=>[i,points(i)])),absent.length?"沒有操作":"搶杯分數最低",
        {top:L.map(i=>[i,points(i)]),idle:Object.fromEntries(absent.map(i=>[i,1])),hands:undefined,seq:undefined,yes:undefined},{idle:absent,secondary});
    },
    gone() {},
    bot(T, g, id) {
      if (!g.ids.includes(id) || id in g.v) return null;
      if (g.ph === "wait" && g.step > 0 && T.rnd(100) < 5) return ["slap", -1, 350];
      if (g.ph !== "hit") return null;
      const n = Math.max(365 + T.rnd(180),(g.lock?.[id]||0)-T.now());
      return ["slap", n, n];
    },
  },
  shout: versus({
    n: "喊菜", d: "喊出單上的指令，聽到有人喊你檯上的開關就按。", mins: 2, live: "shout",
    lead: 3,
    how: ["喊單，聽到自己的開關就按", "漏單最多的喝，全平免喝", "分隊平均出菜少的喝，每人一口",
      "單子逾時，拿單和顧檯的都算漏單", "起火就一起狂點，五秒內滅火", "撐滿七十五秒，漏最多單的一起喝", "沒漏單就免喝", "四人起能分隊，每隊至少兩人", "分隊火氣滿，按在場人數扣菜數", "平均出菜少的整隊喝，平手免喝"],
    tm: [0, 0, "rand", "pick"], o: ["一般", "尖峰時段", "隨機分隊", "自己選隊"], oh: ["", "客人比較沒耐心，每張單的時間少三成。"],
    start(T) { let s = T.split(); if (s && !T.S.cup && [s.A, s.B].some(l => l.length < 2)) { const o = T.shuf(T.ids), h = o.length >> 1; s = { A: o.slice(0, h), B: o.slice(h) }; } const order = s ? [...s.A, ...s.B] : [...T.ids]; return { ph: "count", seed: T.rnd(1e9), ...s, order, hard: T.opt === 1 ? 1 : 0, pan: SH.panels(order, a => T.shuf(a)), due: T.now() + 3400 }; },
    over(T,g,r,preview=false) {
      const points=Object.fromEntries(g.order.map(i=>[i,-(r.tab[i]?.[1] || 0)]));
      const team=g.A ? [r.sc[0]/g.A.length,r.sc[1]/g.B.length] : null;
      const H=T.S.hi ||= {}, key="shout"+(g.hard?1:0)+"_"+g.order.length, hi=H[key]||0;
      if (!preview && !team && r.win>0 && r.sc[0]>hi) H[key]=r.sc[0];
      return T.judge(points,team?"出菜比較慢":"拖最多單",{win:r.win,quit:r.left,sc:r.sc,miss:r.miss,hi,tab:r.tab,pan:undefined},{team,preview,idle:r.idle});

    },
  }),
  tug: versus({
    n: "拔河", d: "跟鼓點拉八拍，最後連點搶分", mins: 1, live: "tug", localMax: 4,
    lead: 3, how: ["黃圈貼鼓點一下，八拍後連點五秒", "敲準加五分，隊平均高的贏", "輸的那隊每人喝一口"],
    localHow: ["黃圈貼鼓點一下，八拍後連點五秒", "輪流比力氣，力氣最大的人贏", "力氣最小的人喝一口"],
    tm: ["rand", "pick"], o: ["隨機分隊", "自己選隊"],
    start(T) {
      return T.local ? this.turn(T, []) : { ph:"count", seed:T.rnd(1e9), ...T.split(), due:T.now()+countMillis("tug") };
    },
    turn(T, rows) {
      const t = T.roster[rows.length];
      const seed=rows.length ? T.S.g.seed+1 : T.rnd(1e9);
      return { rows, t, ph:"handoff", seed, due:0, order:[t], A:[t], B:["cpu0"], cpu:{cpu0:cpuOf(rows.length)} };
    },
    act(T,g,p,a) {
      if (T.local && g.ph==="handoff" && p===g.t && a==="serve") T.go({ph:"count",due:T.now()+countMillis("tug")});
    },
    over(T,g,r,preview=false) {
      if (g.rows) {
        const rows = [...g.rows,[g.t,r.taps[g.t],...(r.marks?.[g.t] || [])]];
        if (rows.length<T.roster.length) return T.go(this.turn(T,rows));
        const taps = Object.fromEntries(rows);
        // 同分力比連點下數，再比最後一拍誰敲得早。
        const secondary = Object.fromEntries(rows.map(([id,,m,last])=>[id,(m||0)*100-(last||0)]));
        g.A = T.roster; g.B = []; g.cpu = {}; g.order = T.roster;
        return T.judge(taps,"力氣最小",{rows,taps,n:1,idle:[]},{secondary});
      }
      const lead=r.pos || (r.edge ? r.edge.win ? 1 : -1 : 0);
      return T.judge(r.taps || {},"掉進麻辣鍋",{pos:r.pos,taps:r.taps,avg:r.avg,quit:r.quit,idle:[],...(r.edge && {edge:r.edge})},
        {team:[-lead,lead],preview,inactive:r.idle});
    },
  }),
  timer: {
    judged:true,
    n: "心裡讀秒", f: "arcade", min: 2, mins: 1, d: "不看鐘，誰能準時喊停？",
    lead: 3, how: ["看到開就默數，數到指定秒數按停", "最接近目標的人贏", "離目標最遠的都喝一口"],
    phones:1, localMax:4,
    start(T,prev={}) {
      const ids=T.ids, goals=T.local ? T.shuf([5,6,7,8,9,10,11,12]) : null;
      let goal=goals ? goals[0] : 5+T.rnd(8);
      if (goals) {
        // 換手機時不重複上一局自己的目標。
        ids.forEach((id,i)=>{
          if (goals[i]===prev.goals?.[prev.ids.indexOf(id)]) {
            const j=ids.length+T.rnd(goals.length-ids.length);
            [goals[i],goals[j]]=[goals[j],goals[i]];
          }
        });
        goal=goals[0];
      } else if (goal*100===prev.goal) goal=5+(goal-4+T.rnd(7))%8;
      return { ids, rs:1, rd:0, goals, goal:100*goal, ...this.clock(T,ids[0]) };
    },
    clock(T,t) {
      if (T.local) return hand(t);
      return this.count(T);
    },
    count(T) { const at=T.now()+3000; return {ph:"count",due:at,endAt:at,at}; },
    need: (T,g) => g.ph==="play" ? g.ids : null,
    tick(T,g) {
      if (g.ph==="count") return T.go({ph:"play",due:g.at+g.goal*10+3000,endAt:0});
      if (T.local) return this.stop(T,g,g.t,0);
      for (const i of g.ids) g.v[i] ??= 0;
      this.open(T,g);
    },
    act(T,g,p,a,x) {
      if (T.local && g.ph==="handoff" && p===g.t && a==="serve") return T.go(this.count(T));
      if (a!=="score" || g.ph!=="play" || !g.ids.includes(p) || p in g.v || T.local && p!==g.t) return;
      const elapsed=Math.round((T.now()-g.at)/10);
      // 封包晚到或斷線補送，照手指按下的時間算。
      const value=Number.isFinite(x) && x-elapsed<=60 && elapsed-x<=300 ? x : elapsed;
      this.stop(T,g,p,value>=g.goal+300 ? 0 : Math.max(1,Math.round(value)));
    },
    stop(T,g,p,value) {
      g.v[p]=value;
      if (T.local) {
        const i=g.ids.findIndex(id=>!(id in g.v));
        if (i>=0) T.go({...hand(g.ids[i]),goal:g.goals[i]*100});
      }
    },
    hide(g) { delete g.goals; },
    open(T,g) {
      if (g.ph!=="play") return;
      const tab=g.ids.filter(i=>!T.spare(i)).map(i=>{
        const x=g.v[i]||0, goal=g.goals ? 100*g.goals[g.ids.indexOf(i)] : g.goal;
        return [i,x,x ? Math.abs(x-goal) : 9999,goal];
      }).sort((a,b)=>a[2]-b[2]);
      const fin=tab.map(([i,,d])=>[i,d]), sum=Object.fromEntries(fin);
      const idle=tab.filter(r=>!r[1]).map(r=>r[0]);
      T.judge(Object.fromEntries(fin.map(([id,n])=>[id,10000-n])),idle.length?"沒按停":"誤差最多",{n:1,sum,tab,fin},{idle});
    },
    gone() {},
    bot(T,g,id) {
      if (g.ph!=="play" || !g.ids.includes(id) || id in g.v) return null;
      const time=g.goal-105+T.rnd(211);
      return ["score",time,Math.max(0,g.at+time*10-T.now())];
    },
  },
  liar: {
    n:"吹牛骰", f:"wit", min:2, mins:1, d:"猜全桌有幾顆，不信就抓！",
    lead:3, how:["按住看骰，喊全桌幾顆，一點萬用", "別人喊太多，按抓就贏", "抓錯或吹牛被抓的人喝一口"],
    phones:1, localMax:4,
    start(T,prev) {
      const ids=T.ids, cup=T.S.cup;
      const first=prev.first || prev.log?.[0]?.[0] || cup?.liarFirst;
      const t=first ? T.next(first,ids) : T.any;
      if (cup) cup.liarFirst=t;
      return {ph:"bid",ids,first:t,d:Object.fromEntries(ids.map(i=>[i,roll(T, 5)])),t,bid:null,log:[],wild:true,k:T.rnd(1e9),base:Math.ceil(ids.length*5/4),...turnClock(T,15000)};
    },
    hide(g,id) { g.d=g.d[id] ? {[id]:g.d[id]} : {}; },
    act(T,g,p,a,x) {
      if (!g.ids.includes(p) || serve(T,g,p,a,15000)) return;
      if (p===g.t && a==="bid" && Array.isArray(x)) {
        const [n,f]=x;
        if (bidOk(g,n,f)) T.go({bid:[n,f,p],log:[...g.log,[p,n,f]],t:T.next(p,g.ids),...turnClock(T,15000)});
      }
      if (a==="catch" && g.bid && p!==g.bid[2]) {
        const [n,f,by]=g.bid, c=Object.values(g.d).flat().filter(z=>z===f || z===1).length, loser=c>=n?p:by, w=loser===p?by:p;
        T.drink([loser],1,loser===p?"抓錯人":"吹破牛皮"); T.win([w]);
        const q=T.P(w); if (q) q.b.bluff=(q.b.bluff||0)+1;
        T.end({by:p,n:c,lose:[loser],loser});
      }
    },
    tick(T,g) {
      const loser=g.t;
      T.drink([loser],1,"喊價逾時");
      if (g.bid) T.win([g.bid[2]]);
      else if (g.ids.length===2) T.win([T.next(loser,g.ids)]);
      T.end({by:loser,timeout:true,lose:[loser],loser,n:0,early:!g.bid});
    },
    gone(T,g,id,nx) { if (g.t===id) T.go({t:nx,...turnClock(T,15000)}); },
    bot(T,g,id) {
      if (g.t!==id || !g.d[id]) return null;
      const est=f=>g.d[id].filter(z=>z===f || z===1).length+(g.ids.length-1)*5/3;
      // 練習桌留給真人第一次出手的機會。
      const warming=T.S?.mode==="solo" && g.ids.includes(T.S.host) && !g.log.some(b=>b[0]===T.S.host);
      const wait=warming ? 850+T.rnd(400) : 1300+T.rnd(800);
      const o=[2,3,4,5,6].map(f=>[minBid(g,f),f]).filter(b=>bidOk(g,...b)).map(([n,f])=>[est(f)-n+T.rnd(60)/10,n,f]).sort((a,b)=>b[0]-a[0]);
      if (!o.length || !warming && g.bid && g.bid[0]>est(g.bid[1])+(T.rnd(44)-6)/10) return ["catch",null,wait];
      const [,n,f]=o[0];
      const bold=est(f)>=n+1 && T.rnd(3)===0;
      return ["bid",[bold && bidOk(g,n+1,f)?n+1:n,f],wait];
    },
  },
  bowl: {
    judged:true,
    n:"十八啦", f:"wit", min:2, mins:1, d:"點數比大小，留著還是再擲？",
    lead:3, how:["點留著收手，或點再擲換整碗", "消一對加剩下兩顆，四顆同點最大", "點數最小的都喝一口"],
    phones:1, localMax:4,
    dice(T) { let d; do d=roll(T, 4); while (!sibala(d)); return d; },
    start(T) {
      const ids=T.ids;
      // 起手整桌同點就重開，雙方做完決定後照實比點。
      let c;
      do c=Object.fromEntries(ids.map(i=>[i,this.dice(T)]));
      while (ids.length>1 && (new Set(Object.values(c).map(d=>sibala(d)[0])).size===1 ||
        T.local && new Set(Object.values(c).map(d=>d.slice().sort().join(""))).size<ids.length));
      return {ph:"roll",ids,c,idle:[],tries:{},until:{},previous:{},...turnClock(T,10000)};
    },
    need:(T,g)=>g.ph==="roll"?g.ids:null,
    schedule(T,g) {
      const ids=waiting(g,T.local);
      if (!ids.length) return;
      if (T.local && !g.until[ids[0]]) return passAlong(T,g);
      g.due=Math.min(...ids.map(i=>g.until[i]));
    },
    act(T,g,p,a,x) {
      if (g.ph!=="roll" || !g.ids.includes(p) || p in g.v || serve(T,g,p,a,10000)) return;
      if (!["roll","keep","again"].includes(a)) return;
      g.tries ||= {}; g.until ||= {}; g.previous ||= {};
      const count=g.tries[p]||0;
      if ((x ?? 0)!==count) return;
      if (a==="again") {
        g.previous[p]=sibala(g.c[p])[0];
        g.c[p]=this.dice(T);
        g.tries[p]=count+1;
        if (count) g.landAt=T.now()+1300;
        // 舊版只送一次無序號的重擲。
        if (!count && x===0) {
          if (!T.local) for (const i of waiting(g,false)) g.until[i] ||= g.endAt;
          g.until[p]=Math.min(T.now()+10000,g.endAt+5000);
          return this.schedule(T,g);
        }
      }
      g.v[p]=g.c[p];
      if (T.local) delete g.until[p];
      if (Object.keys(g.until).length || T.local) this.schedule(T,g);
    },
    tick(T,g) {
      for (const i of waiting(g,T.local)) {
        if (g.until?.[i]>T.now()) continue;
        if (!g.tries?.[i]) g.idle.push(i);
        g.v[i]=g.c[i];
      }
      if (T.local) passAlong(T,g);
      else if (g.until) this.schedule(T,g);
    },
    open(T,g) {
      if (g.landAt>T.now()) { g.due=g.landAt; return; }
      const ids=Object.keys(g.c).filter(i=>T.P(i)), points=Object.fromEntries(ids.map(i=>[i,sibala(g.c[i])[0]]));
      finishScores(T,ids,points,g.idle||[],"點數最小",{v:g.c,points});
    },
    hide(g,id) {
      g.stopped=Object.fromEntries(Object.keys(g.v).map(i=>[i,g.idle.includes(i)?null:sibala(g.c[i])[0]]));
      g.c=g.c[id]?{[id]:g.c[id]}:{};
      g.endAt=g.until?.[id] || g.endAt;
      for (const key of ["previous","tries"]) g[key]=g[key]?.[id]!=null?{[id]:g[key][id]}:{};
      delete g.until; delete g.idle;
    },
    bk:(g,id)=>g.tries?.[id]||0,
    bot(T,g,id) {
      if (g.ph!=="roll" || id in g.v || !g.c[id]) return null;
      const count=g.tries?.[id]||0, score=sibala(g.c[id])[0];
      const low=Math.min(...Object.values(g.v).map(d=>sibala(d)[0]));
      return [score<=Math.min(low,count?3+T.rnd(4):3+T.rnd(5))?"again":"keep",count,1500+T.rnd(1700)];
    },
  },
  gate: {
    judged:true,
    n:"射龍門", f:"wit", min:2, mins:1, d:"看自己兩張牌押分，三輪比總分",
    lead:3, how:["第三張落在中間，押幾分加幾分", "射偏扣，同點扣兩倍，不射扣一分", "三輪總分最低的喝一口"],
    phones:1, localMax:4,
    start(T) {
      const ids=T.ids;
      // 每席各拿窄、中、寬一組，分散同輪門柱。
      const plan={}, order=T.shuf([0,1,2]);
      T.shuf(ids).forEach((id,i)=>{ plan[id]=order.map(v=>(i+v)%3); });
      return {ids,plan,pt:Object.fromEntries(ids.map(i=>[i,0])),played:{},...this.deal(T,ids,1,plan)};
    },
    deal(T,ids,rd,plan) {
      const piles=[[],[],[]],gates={};
      for (let a=0;a<9;a++) for (let b=a+4;b<=Math.min(12,a+10);b++) {
        const gap=b-a-1;
        piles[gap<=4?0:gap<=7?1:2].push([a,b]);
      }
      const decks=piles.map(l=>T.shuf(l));
      for (const id of ids) {
        const [a,b]=decks[plan[id][rd-1]].pop();
        gates[id]=[a+13*T.rnd(4),b+13*T.rnd(4)];
      }
      const [a,b]=gates[ids[0]];
      return {ph:"bet",rd,gates,a,b,t:null,v:{},side:{},bet:{},delta:{},c:null,out:null,...turnClock(T,8000)};
    },
    hide(g,id) {
      delete g.plan;
      if (!g.gates) return;
      [g.a,g.b]=g.gates[id] || [null,null];
      if (g.ph==="bet") { delete g.gates; delete g.played; delete g.outs; }
      else g.out=g.outs[id] || "miss";
    },
    need:(T,g)=>g.ph==="bet"?g.ids:null,
    act(T,g,p,a,x) {
      if (g.ph!=="bet" || p in g.v || !g.ids.includes(p) || serve(T,g,p,a,8000)) return;
      if (a==="fold") x=0;
      else if (a==="shoot" ? ![1,2,3].includes(x) : a!=="stand" || !["y","n",0,1,2,3].includes(x)) return;
      else x=stake(x);
      g.v[p]=x; g.played[p]=g.rd; passAlong(T,g);
      // 首輪等八秒，之後若只剩整局未選的人，這輪最多等三秒半。
      if (!T.local && g.rd>1 && g.ids.every(i=>i in g.v || !g.played[i]))
        g.due=g.endAt=Math.min(g.due,Math.max(T.now(),g.since+3500));
    },
    open(T,g) {
      const side={},bet={},outs={},delta={},pt={...g.pt};
      const posts=new Set(Object.values(g.gates).flat());
      let c; do c=T.rnd(52); while (posts.has(c));
      for (const id of g.ids) {
        const [a,b]=g.gates[id], v=c%13, lo=a%13, hi=b%13;
        outs[id]=v>lo && v<hi?"in":v===lo || v===hi?"post":"miss";
        // 沒選當作不射，一樣賠底注，拖時間不會比較划算。
        bet[id]=stake(g.v[id]); side[id]=bet[id]?"y":"n";
        delta[id]=!bet[id]?-ANTE:outs[id]==="in"?bet[id]:outs[id]==="post"?-2*bet[id]:-bet[id];
        pt[id]+=delta[id];
      }
      T.go({ph:"flip",side,bet,c,outs,delta,pt,out:outs[g.ids[0]],v:{},endAt:0,due:T.now()+2000});
    },
    tick(T,g) {
      if (g.ph==="bet") {
        for (const i of waiting(g,T.local)) g.v[i]=0;
        return passAlong(T,g);
      }
      if (g.rd<3) {
        const next=this.deal(T,g.ids,g.rd+1,g.plan);
        if (!T.local && !Object.keys(g.played).length) next.due=next.endAt=T.now()+3500;
        return T.go(next);
      }
      finishScores(T,g.ids,g.pt,g.ids.filter(i=>!g.played[i]),"總分最低",{});
    },
    gone() {},
    bot(T,g,id) {
      if (g.ph!=="bet" || id in g.v || !g.gates[id]) return null;
      const [a,b]=g.gates[id], gap=b%13-a%13-1;
      // 門寬多押、門窄不射，偶爾手癢多押或手軟少押一分。
      const base=gap>=8?3:gap===7?2:gap>=5?1:0, mood=T.rnd(10);
      return ["stand",Math.max(0,Math.min(3,base+(mood<2?1:mood<4?-1:0))),800+T.rnd(1100)];
    },
  },
  nine: {
    judged:true,
    n:"九疊牌", f:"wit", min:2, max:10, mins:3, d:"九疊牌猜大小，猜錯照張數喝！",
    lead:3, how:["點一疊或好幾疊，各猜大或小", "猜對就疊上去，同點也算猜錯", "猜錯那疊收掉，疊幾張就喝幾口"],
    start(T,prev={}) {
      const ids=T.ids, deck=T.shuf([...Array(52).keys()]);
      // out 是收攤時該喝的口數，0 代表這疊還能猜。
      const piles=Array.from({length:9},()=>({c:[deck.pop()],out:0}));
      return {ids,deck,piles,sum:Object.fromEntries(ids.map(i=>[i,0])),last:null,...this.turn(T,T.spotlight(prev))};
    },
    turn(T,t) { return {ph:"pick",t,sel:[],q:[],...turnClock(T,12000)}; },
    need:(T,g)=>g.ph==="pick"?[g.t]:null,
    hide(g) { g.left=g.deck.length; delete g.deck; },
    alive:g=>g.piles.map((z,i)=>i).filter(i=>!g.piles[i].out),
    // 選牌格式是 [[第幾疊, "up"／"down"／null], ...]，不合格就整手不收。
    picks(g,x) {
      if (!Array.isArray(x) || x.length>9 || !x.every(z=>Array.isArray(z) && z.length===2)) return null;
      const alive=this.alive(g);
      if (new Set(x.map(z=>z[0])).size<x.length) return null;
      return x.every(([i,v])=>alive.includes(i) && ["up","down",null].includes(v)) ? x.map(([i,v])=>[i,v]) : null;
    },
    act(T,g,p,a,x) {
      if (g.ph!=="pick" || p!==g.t) return;
      const list=this.picks(g,x);
      if (!list) return;
      if (a==="sel") g.sel=list;
      else if (a==="flip" && list.length && list.every(z=>z[1])) this.flip(T,g,list);
    },
    flip(T,g,[[i,dir],...q],auto=false) {
      const pile=g.piles[i], p=g.t, n=pile.c.length, was=pile.c[n-1], card=g.deck.pop();
      const diff=card%13-was%13, ok=dir==="up"?diff>0:diff<0;
      pile.c.push(card);
      if (!ok) pile.out=n;
      const last={p,i,dir,was,card,n,ok,auto,sip:0};
      T.go({ph:"flip",sel:[],q,last,due:T.now()+(ok?900:2000),endAt:0});
      if (!ok) last.sip=this.pay(T,g,p,n,"猜錯");
    },
    // 當場記帳，不用再按我喝了。回傳實際記下的口數。
    pay(T,g,p,n,why) {
      const player=T.P(p), old=T.S.sip?.id;
      if (!player?.bot || T.local) {
        T.drink([p],n,why);
        const sip=T.S.sip;
        if (!sip || sip.id===old) return 0;
        player.du=(player.du||[]).filter(z=>z[0]!==sip.id);
        sip.paid=true;
      }
      g.sum[p]=(g.sum[p]||0)+n;
      return n;
    },
    tick(T,g) {
      const here=T.active(g.t);
      if (g.ph==="pick") {
        if (!here) return this.seat(T,g);
        // 已經猜好大小的照翻，都沒猜才替他選張數最少的。
        const ready=g.sel.filter(z=>z[1]);
        if (ready.length) return this.flip(T,g,ready);
        const alive=this.alive(g), low=Math.min(...alive.map(i=>g.piles[i].c.length));
        return this.flip(T,g,[[T.pick(alive.filter(i=>g.piles[i].c.length===low)),T.pick(["up","down"])]],true);
      }
      if (!g.deck.length || !this.alive(g).length) return this.finish(T,g);
      if (here && g.q.length) return this.flip(T,g,g.q);
      this.seat(T,g);
    },
    // 換下一位，不在場的人跳過。
    seat(T,g) {
      const here=g.ids.filter(i=>T.active(i));
      T.go(this.turn(T,T.next(g.t,here.length?here:g.ids)));
    },
    gone(T,g,id) { if (g.t===id && g.ph==="pick") this.seat(T,g); },
    // 只剩一個人就提早收桌，離席的人照現有牌桌款多喝一口。
    finishScore(T,g) {
      const out=T.forfeits();
      for (const i of out) this.pay(T,g,i,1,"中途離席");
      this.finish(T,g,{...(out.length && {forfeit:true}),departed:T.departed()});
    },
    finish(T,g,patch={}) {
      const ids=g.ids.filter(i=>T.P(i)), here=ids.filter(i=>T.active(i));
      const lose=ids.filter(i=>g.sum[i]>0).sort((a,b)=>g.sum[b]-g.sum[a]);
      const low=Math.min(...here.map(i=>g.sum[i])), high=Math.max(0,...ids.map(i=>g.sum[i]));
      if (low<high) T.win(here.filter(i=>g.sum[i]===low));
      const left=g.deck.length;
      delete g.deck;
      T.end({...patch,sel:[],q:[],left,endAt:0,lose,...(lose.length && {n:high,ns:Object.fromEntries(lose.map(i=>[i,g.sum[i]]))})});
    },
    bot(T,g,id) {
      if (g.ph!=="pick" || g.t!==id) return null;
      const top=i=>g.piles[i].c.at(-1)%13+1, alive=this.alive(g);
      // 平常挑離七最遠的，偶爾貪心挑張數少的。
      const score=T.rnd(4) ? i=>-Math.abs(top(i)-7) : i=>g.piles[i].c.length;
      const low=Math.min(...alive.map(score)), i=T.pick(alive.filter(z=>score(z)===low));
      return ["flip",[[i,top(i)===7?T.pick(["up","down"]):top(i)<7?"up":"down"]],1000+T.rnd(1000)];
    },
  },
  spy: {
    n:"誰是臥底", f:"wit", min:4, max:8, keep:4, passMax:4, mins:2,
    d:"讀線索，選人再按投他",
    lead:3, how:["各寫一句，出局也能投票", "臥底跟好人一樣多就贏", "抓光臥底就贏，輸方各喝一口"],
    start(T) {
      const ids=T.shuf(T.ids), w=T.shuf(T.draw("spy",C.PAIRS)), spy=T.shuf(ids).slice(0,ids.length>=7?2:1);
      return {ph:"word",md:0,w,ids,od:ids,i:0,n:1,out:[],spy,say:[],t:null,last:null,absent:[],...this.time(T,10)};
    },
    time(T,s) { return T.local?{hand:s*1000,due:0,endAt:0}:{raw:true,...limit(T,s)}; },
    word(g,id) { return g.spy.includes(id)?g.md?"你是白板":g.w[1]:g.w[0]; },
    hide(g,id) {
      if (g.ids.includes(id)) g.word=this.word(g,id);
      delete g.w; g.lastSpy=g.last?g.spy.includes(g.last):null; g.ns=g.spy.length; delete g.spy;
      g.od ||= g.ids; g.say ||= [];
      if (g.ph==="vote") {
        if (g.firstVote) g.counts=tally(g.firstVote).c;
        delete g.firstVote;
      }
      delete g.quiet; delete g.normalEnd; delete g.awake;
      if (g.ph==="talk") g.t=g.od.includes(id) && !(id in g.v)?id:null;
    },
    alive:(T,g)=>g.ids.filter(i=>!g.out.includes(i) && T.P(i)),
    need(T,g) { return ["word","talk","vote"].includes(g.ph)?(g.ph==="vote"?g.ids:this.alive(T,g)).filter(i=>T.on(i) && !T.S.bench?.includes(i) && !g.skipped?.includes(i)):null; },
    kick(T,g,i,vt) { g.out.push(i); this.settle(T,g,i,vt); },
    settle(T,g,i,vt) {
      const a=this.alive(T,g), s=a.filter(x=>g.spy.includes(x)).length;
      const end=!s?"civ":s >= a.length - s?"spy":null;
      if (end) return this.fin(T,g,end,{last:i,vt});
      T.go({ph:"out",last:i,vt,t:null,v:{},endAt:0,due:T.now()+3200});
    },
    fin(T,g,win,more) {
      const idle=[...new Set([...(g.absent||[]),...(g.nap||[])])];
      delete g.nap;
      const lose=win==="tie"?[]:g.ids.filter(x=>T.on(x) && g.spy.includes(x)===(win==="civ"));
      if (lose.length) T.drink(lose,1,win==="civ"?"臥底被抓":"被臥底騙了");
      if (win!=="tie") T.win(g.ids.filter(x=>T.active(x) && !idle.includes(x) && !lose.includes(x)));
      if (win==="spy") for (const x of g.spy) if (T.active(x) && !idle.includes(x)) T.P(x).b.spy=(T.P(x).b.spy||0)+1;
      T.end({win,lose,bottom:[...new Set([...lose,...idle])],t:null,endAt:0,v:{},...more});
    },
    tick(T,g) {
      if (g.ph==="out") return this.more(T,g);
      if (g.ph==="guess") return this.settle(T,g,g.last,g.vt);
      if (T.local) {
        const p=this.need(T,g).find(i=>!(i in g.v));
        if (p) (g.skipped ||= []).push(p);
        if (this.need(T,g).some(i=>!(i in g.v))) return T.go(this.time(T,g.ph==="word"?10:g.ph==="vote"?30:15));
      }
      this.open(T,g);
    },
    // 漏交者從這一步開始算三秒，其他人仍可用完整時間。
    pace(T,g) {
      if (T.local || !g.due) return;
      const left=this.need(T,g).filter(i=>!(i in g.v));
      if (!left.length) return;
      if (!g.normalEnd) g.normalEnd=g.endAt;
      const quiet=left.every(i=>g.quiet?.includes(i));
      let until=g.normalEnd;
      if (quiet) until=g.since+3000;
      else if (g.ph==="vote" && left.length===1 && !g.awake?.includes(left[0]))
        until=Math.min(g.due,T.now()+15000);
      g.due=g.endAt=Math.min(g.normalEnd,until);
      if (T.deadline(g)<=T.now()) this.open(T,g);
    },
    step(T,g,patch,seconds) {
      T.go({...patch,normalEnd:0,awake:[],...this.time(T,seconds)});
      this.pace(T,g);
    },
    open(T,g) {
      if (!T.local) g.quiet=[...new Set([...(g.quiet||[]),...this.need(T,g).filter(i=>!(i in g.v))])];
      g.skipped=[];
      if (g.ids.filter(i=>T.active(i)).length<4) {
        if (g.due>T.now() && g.ids.some(i=>T.P(i)?.off)) return;
        return T.closeRound();
      }
      if (g.ph==="word") return this.more(T,g,true);
      const al=this.alive(T,g);
      if (g.ph==="talk") {
        const lines=al.filter(i=>g.v[i]).map(i=>[i,g.v[i],g.n]);
        g.say=[...(g.say||[]),...lines];
        g.absent=[...new Set([...(g.absent||[]),...al.filter(i=>!g.v[i] && T.active(i))])];
        if (!lines.length) return this.fin(T,g,"tie",{last:null,vt:{},short:true});
        return this.step(T,g,{ph:"vote",t:null,v:{},runoff:null},30);
      }
      const vt=Object.fromEntries(Object.entries(g.v).filter(([p,x])=>g.ids.includes(p) && al.includes(x) && T.on(p)));
      if (Object.keys(vt).length<=g.ids.filter(i=>T.on(i)).length/2) { delete g.nap; return this.fin(T,g,"tie",{last:null,vt,short:true}); }
      const {top}=tally(vt);
      if (top.length===1) return this.kick(T,g,top[0],vt);
      if (!g.runoff) return this.step(T,g,{runoff:top,firstVote:vt,v:{}},30);
      delete g.nap;
      this.fin(T,g,"spy",{last:null,vt,tied:top});
    },
    gone(T,g,id,nx,left) {
      if (!left) return T.closeRound();
      if (T.ids.length<4) return T.closeRound();
      if (g.ids.includes(id) && !g.out.includes(id)) this.kick(T,g,id,null);
    },
    more(T,g,first=false) {
      g.od=this.alive(T,g); g.n=first?1:(g.n||1)+1;
      this.step(T,g,{ph:"talk",t:null,v:{},runoff:null,firstVote:null},15);
    },
    act(T,g,p,a,x) {
      if (a==="more" && g.ph==="out") return this.more(T,g);
      if (!this.need(T,g)?.includes(p) || p in g.v) return;
      if (a==="seen" && g.ph==="word") g.v[p]=1;
      if (a==="said" && g.ph==="talk" && typeof x==="string") {
        const s=text(x,12);
        if (s && !badSpy(this.word(g,p),s)) g.v[p]=s;
      }
      if (a==="vote" && g.ph==="vote" && (g.runoff||this.alive(T,g)).includes(x) && x!==p) g.v[p]=x;
      if (!T.local && (a==="awake" || p in g.v)) {
        if (g.quiet) g.quiet=g.quiet.filter(i=>i!==p);
        if (a==="awake" && !g.awake?.includes(p)) (g.awake ||= []).push(p);
        this.pace(T,g);
      }
      if (T.local && p in g.v && this.need(T,g).some(i=>!(i in g.v))) T.go(this.time(T,g.ph==="word"?10:g.ph==="vote"?30:15));
    },
    bot:()=>null,
  },
  sneak,
  haunt,
  raid,
  far: {
    judged:true,
    n: "差很多", f: "wit", min: 2, mins: 1, passMax: 4, d: "猜一個數字，看誰差得最遠。",
    lead: 3, how: ["看題目，輸入你猜的整數", "猜得最接近答案的人贏", "差最多的人喝一口"],
    localHow: ["輪流看題目，輸入你猜的整數", "各猜各的，誤差百分比最小的贏", "誤差百分比最大的人喝一口"],
    start(T) {
      const ids = T.ids, [q,a,u,nt] = T.draw("far",C.NUMS,i => ids.length>2 || C.NUMS[i][1]>=20);
      let cards;
      if (T.local) {
        cards = { [ids[0]]:[q,a,u,nt] };
        const band = n => Math.min(3,Math.floor(Math.log10(n)));
        for (const id of ids.slice(1)) cards[id] = T.draw("far",C.NUMS,j => band(C.NUMS[j][1]) === band(a));
      }
      return { ph:"guess", ids, q,a,u,nt,cards,no:{}, ...turnClock(T,15000) };
    },
    need: (T,g) => g.ids.filter(i => T.active(i)),
    hide(g,id) {
      if (g.cards?.[id]) { g.q=g.cards[id][0]; g.u=g.cards[id][2]; }
      delete g.cards; delete g.a; delete g.nt;
    },
    act(T,g,p,a,x) {
      if (g.ph==="bet") return this.open(T,g);
      if (!g.ids.includes(p) || p in g.v || serve(T,g,p,a,15000)) return;
      if (a==="num" && Number.isSafeInteger(x) && x>=0 && x<1e12 && T.now()<T.deadline(g)) {
        g.v[p]=x; passAlong(T,g);
      }
    },
    tick(T,g) {
      if (!T.local) return this.open(T,g);
      const i=waiting(g,true)[0];
      if (i) g.v[i]=null;
      passAlong(T,g);
    },
    open(T,g) {
      const no = Object.fromEntries(Object.entries(g.ph==="bet" ? g.no : g.v).filter(([,x]) => Number.isSafeInteger(x)));
      const ids = g.ids.filter(i => i in no), idle = g.ids.filter(i => !(i in no));
      const d = i => g.cards ? Math.abs(no[i]-g.cards[i][1])/g.cards[i][1] : Math.abs(no[i]-g.a);
      const best = ids.length ? Math.min(...ids.map(d)) : null, worst = Math.max(...ids.map(d));
      const same = !idle.length && !g.cards && new Set(Object.values(no)).size===1;
      const hit = best===worst ? [] : ids.filter(i => d(i)===best);
      const points=Object.fromEntries(g.ids.map(i=>[i,i in no?1/(1+d(i)):0]));
      T.judge(points,idle.length?"發呆太久":"猜得最遠",{no,hit,best,same,idle,duo:true,saved:{},bets:{},endAt:0},{idle});
    },
    bot(T,g,id) {
      if (id in g.v || !g.ids.includes(id)) return null;
      const [lo,hi] = guesses.get(g.q) || [1,100];
      return ["num",lo+T.rnd(hi-lo+1),2400+T.rnd(5000)];
    },
  },
  stroke: {
    n:"一人一筆", f:"wit", min:4, max:6, keep:4, phones:1, mins:1, lead:3, d:"合畫揪出只知道類別的冒牌畫家",
    how:["輪流畫一筆，六秒後自動交棒", "票數相同再選，再平都不用喝", "抓到他喝，猜錯真人各喝一口"],
    start(T,prev={}) {
      const ids=T.shuf(T.ids), [cat,word]=T.draw("stroke",C.PAINTS);
      if (ids[0]===prev.ids?.[0]) {
        const j=1+T.rnd(ids.length-1);
        [ids[0],ids[j]]=[ids[j],ids[0]];
      }
      return {ph:"word",ids,cat,word,fake:T.pick(ids.filter(p=>p!==prev.fake)),i:0,n:1,ink:[],...limit(T,12)};
    },
    need: (T, g) => g.ph === "word" || g.ph === "vote" ? g.ids.filter(i => T.active(i)) : null,
    hide(g,id) {
      if (g.ph==="draw" && id===g.t) g.hint=id===g.fake?g.cat:g.word;
      if (g.ids.includes(id)) g.me=+(id===g.fake);
      else delete g.cat;
      if (g.ph!=="word" || id in g.v) { delete g.word; delete g.cat; delete g.me; }
      else if (g.me!==0) delete g.word;
      delete g.fake;
    },
    turn(T,g,i) {
      T.ink=[];
      while (i<g.n*g.ids.length && !T.active(g.ids[i%g.ids.length])) i++;
      if (i>=g.n*g.ids.length && !g.ink.length) {
        T.closeRound(); g.strokeReason="大家都沒畫"; return;
      }
      if (i>=g.n*g.ids.length) return T.go({ph:"vote",i,t:null,v:{},...limit(T,15)});
      T.go({ph:"draw",i,t:g.ids[i%g.ids.length],v:{},...limit(T,6)});
    },
    fin(T,g,how) {
      delete g.nap;
      const lose=how==="tie"?[]:g.ids.filter(i=>T.active(i) && (how==="caught"?i === g.fake:i!==g.fake));
      if (lose.length) T.drink(lose,1,how==="caught"?"冒牌畫家被抓":"抓錯冒牌畫家");
      if (how!=="tie") T.win(g.ids.filter(i=>!lose.includes(i) && T.active(i) && i in g.v && g.ink.filter(s=>s[0]===g.ids.indexOf(i)).length===g.n));
      const missed=g.ids.filter((id,i)=>T.active(id) && !g.ink.some(line=>line[0]===i));
      T.end({how,lose,missed,bottom:how==="tie"?[]:[...new Set([...lose,...missed])],t:null});
    },
    act(T, g, p, a, x) {
      if (!g.ids.includes(p)) return;
      if (a === "seen" && g.ph === "word") g.v[p] = 1;
      if (a==="ink" && g.ph==="draw" && p===g.t) {
        const d=Array.isArray(x) && x.length===1 && sketch(x);
        if (!d || d[0].length>262) return;
        const line=d[0];
        if (longStroke(line)) {
          line[0]=g.ids.indexOf(p); line[1]=11;
          g.ink=[...g.ink,line];
        }
        this.turn(T,g,g.i+1);
      }
      if (a === "vote" && g.ph === "vote" && (g.runoff||g.ids).includes(x) && x !== p) g.v[p] = x;
    },
    open(T, g) {
      const need=this.need(T,g), count=need.filter(i=>i in g.v).length;
      if (g.ph==="word" ? count<need.length : count*2<need.length || !count) {
        const reason=g.ph==="word"?"有人還沒看題":"有效票不到一半";
        T.closeRound(); g.strokeReason=reason; return;
      }
      if (g.ph === "word") return this.turn(T, g, 0);
      const c=tally(g.v);
      if (c.top.length>1 && !g.runoff) return T.go({runoff:c.top,c:c.c,v:{},...limit(T,15)});
      g.c=c.c; g.votes={...g.v};
      g.top = c.top;
      this.fin(T,g,g.top.length!==1?"tie":g.top[0]===g.fake?"caught":"miss");
    },
    // 時間到還沒送出，就用大家剛剛看到的那一筆
    late(T, g) { const p = (T.ink || []).flatMap(m => m.p || []), n = p.length >> 1, k = Math.ceil(n / 120), s = [0, 11]; for (let i = 0; i < n; i += k) s.push(p[i * 2], p[i * 2 + 1]); const i = g.i; if (n > 1) this.act(T, g, g.t, "ink", [s]); if (T.S.g.ph === "draw" && T.S.g.i === i) this.turn(T, T.S.g, i + 1); },
    tick(T, g) { if (g.ph === "draw") this.late(T, g); else this.open(T,g); },
    gone(T,g,id) {
      if (id===g.fake || T.ids.length<4) return T.closeRound();
      if (g.t===id) this.turn(T,g,g.i+1);
    },
  },
  fib: {
    judged:true,
    ...common, n:"唬爛大王", f:"wit", passMax:4, min:3, mins:1, cv:1,
    step:950,
    reveal(g) {
      if(!g.votes || !g.box) return 0;
      const cards=new Set(Object.values(g.votes).filter(i=>g.box[i]?.[0]!==g.a));
      return 2000+cards.size*this.step+1200;
    },
    d:"掰個數字，騙到越多人分越高",
    how:["填整數再猜，答對得一分","騙一人加一分，同分比誰填得近","漏交先喝，否則最低喝一口"],
    start(T) {
      const [q,a,...f]=T.draw("fib",C.FIB);
      return {ph:"write",q,a,f:T.shuf(f),hit:{},box:[],numeric:/^\d+$/.test(a),...fixedClock(T,15)};
    },
    need:(T,g)=>T.ids.filter(i=>g.ph==="write" || !g.hit[i] && !g.missing?.includes(i)),
    veil:g=>g.ph==="vote",
    hide(g,id,T) {
      if(g.ph==="vote"){
        g.waiting=this.need(T,T.S.g).filter(i=>!(i in g.v));
        g.house=g.box.filter(([t,ids])=>!ids.length&&t!==g.a).length;
      }
      delete g.a; delete g.f; delete g.shown; delete g.recent;
      g.missed=!!g.missing?.includes(id);
      delete g.missing;
      g.hit=g.ph!=="write" && !!g.hit[id];
      g.mine=g.box.findIndex(b=>b[1].includes(id));
      g.box=g.box.map(b=>[b[0]]);
    },
    act(T,g,p,a,x) {
      if(g.hit[p] || g.missing?.includes(p)) return;
      if(a==="text" && g.ph==="write" && typeof x==="string"){
        const t=g.numeric?fibInput(x):text(x,24);
        if(fibKey(t)) g.v[p]=t;
      }
      if(a==="vote" && g.ph==="vote" && Number.isInteger(x) && g.box[x] && !g.box[x][1].includes(p)) g.v[p]=x;
    },
    open(T,g) {
      if(g.ph==="write"){
        const submitted=new Map(), missing=[];
        for(const i of T.roster){
          const t=g.v[i];
          if(!t) { missing.push(i); continue; }
          if(alike(t,g.a,g.q)) { g.hit[i]=true; continue; }
          const k=fibKey(t);
          if(!submitted.has(k)) submitted.set(k,[t,[]]);
          submitted.get(k)[1].push(i);
        }
        if(!submitted.size&&!Object.keys(g.hit).length){
          T.S.idleUntil=T.now()+1;
          return T.closeRound();
        }
        const box=[...submitted.values()];
        for(const t of g.f) if(box.length<3 && !submitted.has(fibKey(t)) && !alike(t,g.a,g.q)) box.push([t,[]]);
        box.push([g.a,[]]);
        T.go({ph:"vote",v:{},missing,box:T.shuf(box),...fixedClock(T,Math.min(15,8+box.length))});
        if(this.need(T,g).length) return;
      }
      const {box}=g, votes={...g.v}, points={}, gaps={}, fooled={};
      for(const [id,i] of Object.entries(votes)){
        for(const author of box[i][1]) (fooled[author] ||= []).push(id);
      }
      for(const p of T.roster){
        const card=box[votes[p]], own=box.find(b=>b[1].includes(p));
        if(g.numeric && own && card) gaps[p]=-Math.abs(Number(own[0])-Number(g.a));
        if(g.hit[p] || card?.[0]===g.a) points[p]=1;
        else if(!card || g.missing?.includes(p)) points[p]=-1;
        else points[p]=0;
      }
      const tab=T.roster.map(id=>{
        const n=points[id], caught=fooled[id]||[];
        if(n>=0) points[id]+=caught.length;
        return {id,n,caught,total:points[id],gap:-gaps[id]||0};
      }).sort((a,b)=>b.total-a.total||a.gap-b.gap);
      const missed=tab.filter(z=>z.n<0).map(z=>z.id);
      const best=tab.filter(z=>z.total===tab[0].total&&z.gap===tab[0].gap&&z.n>=0).map(z=>z.id);
      if(best.length<tab.length) for(const id of best) if(T.active(id)) T.P(id).b.fib=(T.P(id).b.fib||0)+1;
      T.judge(points,"分數最低或棄權",{v:{},votes,tab,f:[],endAt:0,...(missed.length&&{idleLoss:"idle"})},
        missed.length?{hitLosers:missed,hitWinners:best}:{secondary:gaps});
    },
    bot(T,g,id) {
      if(id in g.v || g.hit[id] || g.missing?.includes(id)) return;
      if(g.ph==="write"){
        // 三人桌一位保守、一位隨機，人多時較敢喊極端值。
        const f=g.f.slice().sort((a,b)=>Number(a)-Number(b)), n=T.ids.length;
        const guess=n===3&&id===T.ids[1]?f[1]:n>5&&T.rnd(5)?T.pick([f[0],f[f.length-1]]):T.pick(f);
        return ["text",guess,2200+T.rnd(5000)];
      }
      const options=g.box.map((b,i)=>i).filter(i=>!g.box[i][1].includes(id));
      const own=g.box.find(b=>b[1].includes(id));
      if(g.numeric&&own&&T.rnd(3)){
        const gap=i=>Math.abs(Number(g.box[i][0])-Number(own[0]));
        options.sort((a,b)=>gap(a)-gap(b));
        return ["vote",options[0],1600+T.rnd(3400)];
      }
      return ["vote",T.pick(options),1600+T.rnd(3400)];
    },
  },
  cipher: {
    n: "暗號點菜", f: "wit", min: 4, keep: 4, phones: 1, mins: 10, tm: ["rand", "pick"], o: ["隨機分隊", "自己選隊"], d: "兩隊搶點菜。隊長只能出一個詞當暗號，點到假酒整隊完蛋。",
    lead: 3,
    how: ["隊長看底牌，隊友聽暗號點菜", "先點完贏，輸隊各喝一口", "點到假酒直接輸，整隊各喝一口",
      "先分兩隊，每隊至少兩人", "二十張牌，先手七張、後手六張", "隊長給一個詞，另選一到五張", "暗號別寫數字或照抄桌上的詞", "隊友先標記再確認，能多猜一張", "點錯換隊，翻到對方的算幫他點", "連四次逾時沒翻牌，收桌免喝"],
    start(T, prev) {
      let t = T.split(); if (!t || t.A.length < 2 || t.B.length < 2) { const o = T.shuf(T.ids), h = Math.ceil(o.length / 2); t = { A: o.slice(0, h), B: o.slice(h) }; }
      let was = prev.was || []; const cap = [t.A, t.B].map(L => { let l = L.filter(i => !was.includes(i)); if (!l.length) { was = was.filter(i => !L.includes(i)); l = L; } return T.pick(l); }), fst = T.rnd(2);
      return { ph: "clue", ids: T.ids, ...t, cap, was: [...was, ...cap], tm: fst, fst, words: Array.from({ length: 20 }, () => T.draw("cipher", C.CODE)), key: T.shuf([...Array(7).fill(fst), ...Array(6).fill(1 - fst), ...Array(6).fill(2), 3]), op: {}, log: [], mark: {}, endAt: T.now() + 120000, due: T.now() + 120000 };
    },
    need: () => null,
    hide(g, id) { if (!g.cap.includes(id)) g.key = g.key.map((k, i) => i in g.op ? k : null); },
    left: (g, s) => g.key.filter((k, i) => k === s && !(i in g.op)).length,
    turn(T, g) { const s = 1 - g.tm; T.go({ ph: "clue", tm: s, clue: null, mark: {}, endAt: T.now() + 100000, due: T.now() + 100000 }); },
    fin(T, g, w, boom) { const L = [g.A, g.B], lose = L[1 - w].filter(i => T.P(i)); T.drink(lose, 1, boom ? "點到假酒" : "菜被搶光了"); T.win(L[w]); T.end({ lose, winner: w, boom: !!boom }); },
    act(T, g, p, a, x) {
      const L = [g.A, g.B][g.tm], cap = g.cap[g.tm] === p;
      if (a === "clue" && g.ph === "clue" && cap && Array.isArray(x)) { const w = text(x[0], 8), n = Math.floor(+x[1]); if (!nude(w) || !(n >= 1 && n <= CLUES) || badClue(w) || hitWord(g, w)) return; g.log = [...g.log, [g.tm, w, n, []]]; T.go({ ph: "guess", clue: [w, n], left: n + 1, mark: {}, endAt: T.now() + 100000, due: T.now() + 100000 }); }
      if (g.ph !== "guess" || cap || !L.includes(p) || g.seen?.includes(p)) return;
      if (a === "mark" && (x === null || Number.isInteger(x) && x >= 0 && x < 20 && !(x in g.op))) { if (x === null || g.mark[p] === x) delete g.mark[p]; else g.mark[p] = x; }
      if (a === "stop" && g.log.at(-1)[3].length) this.turn(T, g);
      if (a === "tap" && Number.isInteger(x) && x >= 0 && x < 20 && !(x in g.op)) {
        g.op[x] = p; g.idle = 0; g.log.at(-1)[3].push(x); g.mark = {}; g.last = x; const k = g.key[x]; if (k === 3) return this.fin(T, g, 1 - g.tm, true);
        for (const s of [g.tm, 1 - g.tm]) if (!this.left(g, s)) return this.fin(T, g, s);
        if (k !== g.tm || !--g.left) return this.turn(T, g); g.due = g.endAt = Math.max(g.endAt, T.now() + 45000);
      }
    },
    tick(T, g) { g.idle = (g.idle || 0) + 1; if (g.idle > 3) return T.end({ lose: [], winner: null, idle: 4 }); this.turn(T, g); }, // 連四次沒人動就收桌
    gone(T, g, id) { const s = g.cap.indexOf(id); /* 看過整張答案的人回來只能旁觀 */ if (s >= 0) g.seen = [...(g.seen || []), id]; const L = [g.A, g.B].map(l => l.filter(i => T.active(i) && i !== id && !g.seen?.includes(i))); if (L.some(l => l.length < 2)) return T.begin("cipher", { was: g.was }); if (s >= 0) { g.cap[s] = T.pick(L[s]); if (g.ph === "clue" && g.tm === s) g.due = g.endAt = Math.max(g.endAt, T.now() + 60000); } },
    bk: g => g.ph === "guess" ? g.left : 0,
    bot(T, g, id) {
      const team = [g.A, g.B][g.tm], cap = g.cap[g.tm];
      if (g.ph === "clue") {
        if (id !== cap) return null;
      } else if (g.ph !== "guess" || team.find(i => i !== cap && T.active(i) && !g.seen?.includes(i)) !== id) return null;
      const open = g.words.map((_, i) => i).filter(i => !(i in g.op));
      if (g.ph === "clue") {
        const clue = captainHint(T, g, open);
        return clue ? ["clue", clue, 2500] : null;
      }
      const [hint, n] = g.clue, used = g.log[g.log.length - 1][3].length;
      let match = open.filter(i => category(g.words[i]) === hint);
      if (!match.length) match = open.filter(i => detailHint.get(g.words[i]) === hint);
      if (used && (used >= n || !match.length)) return ["stop", null, 1500];
      return ["tap", T.pick(match.length ? match : open), 2500];
    },
  },

  // ───── 炒氣氛 ─────
  bottle: {
    n:"命運酒瓶", f:"party", min:3, localMax:4, mins:3, lead:3,
    d:"點瓶子轉，指到誰就換誰挑戰",
    how:["點瓶子轉，指到你就十秒內選題", "說真心話或演大冒險，按做完了", "放棄或超時喝一口，換你點瓶子"],
    start(T,prev={}) {
      return {ph:"ready",from:T.any,count:0,sale:!!prev.sale,total:Math.max(6,T.ids.length),log:[],skipped:[],...limit(T,3)};
    },
    spin(T,g,p) {
      const pool=T.ids.filter(i=>i!==p && T.active(i) && !g.skipped.includes(i));
      if(!pool.length) return this.stop(T,g);
      const seen=g.seen ||= g.log.map(z=>z[0]);
      if(T.ids.every(i=>!T.active(i)||seen.includes(i))) seen.length=0;
      const fresh=pool.filter(i=>!seen.includes(i)), t=T.pick(fresh.length?fresh:pool);
      if(!seen.includes(t)) seen.push(t);
      T.go({ph:"spin",from:p,t,count:g.log.length+1,turns:3,q:null,skipAt:0,due:T.now()+2400,endAt:0});
    },
    stop(T,g) {
      if(!g.log.length) return T.end({void:"skipped",lose:[],count:0});
      T.end({lose:g.log[g.log.length-1][1]==="drink"?[g.log[g.log.length-1][0]]:[],n:1,ok:+g.log.every(z=>z[1]==="done"),count:g.log.length});
    },
    finish(T,g,action) {
      const p=g.t;
      if(action==="skip"){
        g.seen=(g.seen||[]).filter(i=>i!==p);
        if(!g.skipped.includes(p)) g.skipped.push(p);
        const next=T.ids.find(i=>T.active(i)&&!g.skipped.includes(i));
        if(!next) return this.stop(T,g);
        return this.spin(T,g,p);
      }
      if(action==="drink"){
        T.drink([p], 1, "放棄挑戰");
        // 酒瓶在當輪記帳，不用再按我喝了。
        const player=T.P(p), sip=T.S.sip;
        if(sip?.who.includes(p)){
          if(g.timeouts?.includes(g.count)) sip.why="逾時放棄";
          player.du=(player.du||[]).filter(z=>z[0]!==sip.id);
          sip.paid=true;
        }
      }
      g.log.push([p,action]);
      g.skipped=[];
      if(g.count>=(g.total||6)) return this.stop(T,g);
      T.go({ph:"ready",from:p,t:null,q:null,spinAt:T.now(),...limit(T,3)});
    },
    act(T,g,p,a,x) {
      if(g.ph==="ready" && p===g.from && a==="spin" && !(T.now()<g.spinAt)) return this.spin(T,g,p);
      if(g.t!==p) return;
      if(g.ph==="choose" && a==="kind" && ["ask","dare"].includes(x)) {
        const bank=x==="ask"?C.ASK:C.DARE;
        const sale=q=>/推銷|賣給|廣告|拍賣|討價|促銷/.test(q);
        let q=T.draw(x,bank,g.sale?i=>!sale(bank[i]):null);
        if(g.sale&&sale(q)) q=x==="ask"?"今晚誰最有可能把帳單當成中獎發票？":"用播報員的聲音宣布最後一塊肉的下落。";
        const text=q.replace(/([左右])手?邊(?:的人|這位)?/g,(_,side)=>T.P(T.next(p,T.ids,side==="左"?-1:1)).name);
        T.go({ph:"card",kind:x,q:text,sale:sale(q),...limit(T,15)});
      }
      else if(g.ph==="card" && ["done","drink"].includes(a)) this.finish(T,g,a);
    },
    tick(T,g) {
      if(g.ph==="ready") return this.spin(T,g,g.from);
      if(g.ph==="spin" && T.active(g.t)) return T.go({ph:"choose",...limit(T,10)});
      if(!T.active(g.t)) return this.finish(T,g,"skip");
      if(T.S.idleUntil) return T.closeRound();
      (g.timeouts ||= []).push(g.count);
      this.finish(T,g,"drink");
    },
    gone(T,g,id) {
      if(id===g.t) this.finish(T,g,"skip");
      else if(g.from===id) g.from=T.S.host;
    },
  },
  bomb: {
    n:"定時炸彈", f:"party", min:2, max:6, localMax:4, mins:1, clip:1, lead:3, d:"喊完快傳，亂喊就退回去！",
    how:["照題目喊個詞，喊完就傳", "重複或離題，其他人過半按退回", "炸在誰手上，誰就喝一口"],
    localHow:["按開始，喊完按傳再交手機", "重複或離題，全桌喊退就按退回", "炸在誰手上，誰就喝一口"],
    start(T) { return {ph:"set",q:T.draw("bomb",C.BOMB),t:T.any,n:0,passed:{},lap:[],due:T.now()+(T.local?15000:1500)}; },
    light(T,g) {
      const at=T.now();
      T.go({ph:"run",at,lt:at,due:at+15000+T.rnd(6001)});
    },
    act(T,g,p,a) {
      if (a==="light" && g.ph==="set" && (T.local?p===g.t:T.ids.includes(p))) return this.light(T,g);
      if (g.ph!=="run") return;
      if (a==="pass" && p===g.t) return this.relay(T,g,false);
      if (a!=="reject" || !g.last || p===g.last || !T.ids.includes(p) || g.votes.includes(p)) return;
      g.votes.push(p);
      if (g.votes.length<g.quorum) return;
      const t=g.last;
      if (!g.prior) delete g.passed[t];
      const due=g.fuse || g.due;
      T.go({t,lt:T.now(),last:null,redo:true,lap:g.beforeLap,votes:[],n:g.n-1,due,fuse:0,
        ...(T.local?{hand:due-T.now(),due:T.now()+15000}:{})});
      if (due<=T.now()) this.tick(T,g);
    },
    relay(T,g,lost) {
      const pool=T.ids.filter(i=>i!==g.t && T.active(i));
      const prior=!!g.passed[g.t], beforeLap=g.lap||[];
      if (!lost) g.passed[g.t]=1;
      let lap=[...(g.lap||[]),g.t], fresh=pool.filter(i=>!lap.includes(i));
      if (!fresh.length) { lap=[]; fresh=pool; }
      if (fresh.length) {
        const last=lost ? null : g.t;
        const hand=T.local && !lost ? g.due-T.now() : 0;
        // 重答時留給全桌退回的時間，退回仍照原引信判定。
        const fuse=g.redo && !lost && !T.local ? g.due : 0;
        T.go({t:T.pick(fresh),lap,lt:T.now(),n:g.n+Number(!lost),last,prior,beforeLap,
          fuse,due:fuse?Math.max(fuse,T.now()+900):g.due,
          votes:[],quorum:T.local?1:Math.floor(pool.length/2)+1,redo:false,
          ...(hand?{hand,due:T.now()+15000}:{})});
      }
    },
    gone(T,g,id) { if (id===g.t) this.relay(T,g,true); if (id===g.last) g.last=null; },
    hide(g) { g.nv=[]; g.nq=0; delete g.lap; delete g.beforeLap; delete g.fuse; if (g.hand) g.hand=1; },
    tick(T,g) {
      if (g.ph==="set" && !T.local) return this.light(T,g);
      T.drink([g.t], 1, "炸彈爆了");
      T.win(T.ids.filter(i=>i!==g.t && T.active(i) && g.passed?.[i]));
      T.end({lose:[g.t]});
    },
  },
  mine: {
    judged:true,
    n:"地雷啤酒", f:"party", min:3, localMax:4, mins:1, lead:3, clip:1, d:"看瓶蓋猜雷，活到最後就贏！",
    how:["各點一瓶，撞瓶抽籤換瓶", "瓶蓋數字是上下左右的雷數", "踩雷就出局，喝一口"],
    localHow:["按開始再選瓶，每輪反過來選", "瓶蓋數字是上下左右的雷數", "踩雷就出局，喝一口"],
    start(T) {
      const ids=T.ids, rounds=ids.length>=7?2:3, cols=ids.length===4?4:ids.length<=5?5:6;
      const size=ids.length===3?10:cols*Math.ceil((ids.length*rounds+2)/cols);
      return {ph:"play",ids,simul:true,order:T.local?T.shuf(ids):ids,shared:T.local,rounds,cols,size,rd:1,op:[],hit:[],log:[],sc:zeros(ids),hints:{},bad:T.shuf([...Array(size).keys()]).slice(0,Math.min(ids.length-1,Math.round(size/3))),...limit(T,10)};
    },
    // 舊箱沿用原雷位與已開瓶號，補足剩下的格子。
    restore(g) {
      g.cols=4; g.rounds=Math.max(g.rd,g.ids.length>=7?2:3);
      const left=g.rounds-g.rd+Number(g.ph==="play");
      g.size=Math.max(12,4*Math.ceil((g.op.length+g.ids.length*left+2)/4));
      for (const i of g.op) g.hints[i]=this.near(g,i).filter(j=>g.bad.includes(j)).length;
      if (g.ph==="play") {
        const used=new Set(g.op);
        for (const p of g.ids) {
          if (used.has(g.v[p])) delete g.v[p];
          else if (g.v[p]!=null) used.add(g.v[p]);
        }
      }
    },
    hide(g,id,T) {
      g.taken=g.simul ? [] : Object.values(T.S.g.v).filter(Number.isInteger);
      g.count=g.bad.length; delete g.bad; g.t=id; g.ear={}; g.e={}; g.t2={}; g.mine={};
    },
    near(g,i) {
      const w=g.cols||4, list=[i-w,i+w];
      if (i%w) list.push(i-1);
      if (i%w<w-1) list.push(i+1);
      return list.filter(j=>j>=0 && j<(g.size||12));
    },
    freeBottles(g) {
      const used=new Set(g.simul ? g.op : [...g.op,...Object.values(g.v)]);
      return [...Array(g.size||12).keys()].filter(i=>!used.has(i));
    },
    need(T,g) {
      if (g.ph!=="play") return null;
      if (!g.simul) return T.ids;
      return g.order.filter(i=>!g.sc[i] && T.ids.includes(i));
    },
    act(T,g,p,a,x) {
      const need=this.need(T,g);
      if (!need?.includes(p) || T.local && need.find(i=>!(i in g.v))!==p) return;
      if (a==="cap" && !(p in g.v) && Number.isInteger(x) && this.freeBottles(g).includes(x)) g.v[p]=x;
    },
    open(T,g) {
      const ids=this.need(T,g), miss=[], auto=g.skipped||[], swapped=[];
      // 先保留所有獨選瓶，撞瓶再抽籤，補瓶不搶別人的選擇。
      const taken=new Set();
      for (const p of T.shuf(ids)) {
        if (g.v[p]==null) continue;
        if (taken.has(g.v[p])) { swapped.push(p); delete g.v[p]; }
        else taken.add(g.v[p]);
      }
      const free=T.shuf(this.freeBottles(g).filter(i=>!taken.has(i)));
      for (const p of swapped) g.v[p]=free.pop();
      for (const p of ids) {
        if (g.v[p]==null) { g.v[p]=free.pop(); auto.push(p); }
        const i=g.v[p], bad=g.bad.includes(i);
        if (bad) { g.sc[p]++; miss.push(p); g.hit.push(i); }
        g.op.push(i);
        g.hints[i]=this.near(g,i).filter(j=>g.bad.includes(j)).length;
        g.log.push(["cap",p,i,bad,auto.includes(p)?1:0]);
      }
      T.go({ph:"reveal",miss,auto,swapped,skipped:[],picks:g.v,...limit(T,2)});
    },
    tick(T,g) {
      if (g.ph==="play") return this.open(T,g);
      if (g.rd>=(g.rounds||3) || g.simul && g.ids.filter(i=>!g.sc[i]).length<=1) {
        const hitLosers=g.ids.filter(i=>g.sc[i]>0);
        return T.judge({},"踩到地雷",{rows:g.ids.map(i=>[i,g.sc[i]])},{hitLosers});
      }
      T.go({ph:"play",rd:g.rd+1,v:{},order:g.shared?[...g.order].reverse():g.order,...limit(T,10)});
    },
    bot(T,g,p) {
      if (!this.need(T,g)?.includes(p) || p in g.v) return;
      const free=this.freeBottles(g), safe=[], danger=[];
      for (const i of free) {
        for (const j of this.near(g,i)) {
          if (g.hints[j]==null || g.hit.includes(j)) continue;
          const near=this.near(g,j), left=g.hints[j]-near.filter(q=>g.hit.includes(q)).length;
          if (!left) safe.push(i);
          else if (left===near.filter(q=>!g.op.includes(q)).length) danger.push(i);
        }
      }
      const best=safe.length?safe:free.filter(i=>!danger.includes(i));
      const i=T.pick(best.length && T.rnd(5)?best:free);
      return ["cap",i,1100+T.rnd(1750)];
    },
  },
  king: {
    n:"國王牌",f:"party",min:3,phones:true,mins:1,lead:3,clip:1,d:"國王叫兩人上台，台下票選誰好笑",
    how:["國王點兩號，十秒內按我演完了", "棄演直接輸，演完台下投好笑的", "票少喝一口，零票或同分兩人都喝"],
    start(T,prev) {
      const ids=T.ids, queue=(prev.queue||[]).filter(i=>ids.includes(i));
      if (!queue.length) queue.push(...T.shuf(ids));
      const t=queue.shift();
      return {ph:"king", ids,t,by:t,queue,deck:T.shuf(ids.filter(i=>i!==t)),tasks:[0,1,2].map(()=>T.draw("king",C.KING_TASKS)),pair:[],c:12,...limit(T,15)};
    },
    hide(g,id,T) {
      g.number=g.deck.indexOf(id)+1;
      g.nums=g.deck.map((p,i)=>T.active(p)?i+1:0).filter(Boolean);
      g.left=g.deck.length;
      if (id!==g.t) { delete g.tasks; if (g.ph==="king") delete g.q; }
      if (g.ph==="king") delete g.pair;
      delete g.deck; delete g.queue;
    },
    need:(T,g)=>g.ph==="do"&&!g.acting?T.ids.filter(i=>!g.pair.includes(i)&&T.active(i)):null,
    act(T,g,p,a,x) {
      if (g.ph==="king" && p===g.t && Number.isInteger(x)) {
        if (!g.q && a==="task" && g.tasks[x]) return T.go({q:g.tasks[x],...limit(T,15)});
        const id=g.deck[x-1];
        if (a!=="give" || !g.q || !T.active(id) || g.pair.includes(id)) return;
        if(g.pair.some(i=>!T.active(i))) return this.recall(T,g);
        g.pair.push(id);
        if(g.pair.length===1){g.first=x;return;}
        T.go({ph:"do",acting:true,actor:0,to:id,c:x-1,...limit(T,10)});
      } else if(g.ph==="do" && g.acting) {
        if(p!==g.pair[g.actor]) return;
        if(a==="perform") this.poll(T,g);
        else if(a==="pass") this.quit(T,g);
      } else if(g.ph==="do" && a==="vote" && this.need(T,g).includes(p) && g.pair.includes(x)) g.v[p]=x;
    },
    quit(T,g) {
      const quit=g.pair[g.actor];
      T.judge({},"棄演",{n:1,quit,acting:false,counts:[0,0]},{hitLosers:[quit],hitWinners:g.actor?[g.pair[0]]:[]});
    },
    poll(T,g) {
      if(g.actor===0) return T.go({actor:1,...limit(T,10)});
      T.go({acting:false,v:{},...limit(T,10)});
    },
    recall(T,g) {
      if(!T.active(g.t)||g.deck.filter(i=>T.active(i)).length<2) return T.closeRound();
      T.go({ph:"king",acting:false,pair:[],first:0,to:null,c:12,v:{},again:true,counts:null,...limit(T,10)});
    },
    open(T,g) {
      if(g.pair.some(i=>!T.active(i))) return this.recall(T,g);
      const counts=g.pair.map(id=>Object.values(g.v).filter(i=>i===id).length);
      const empty=!counts[0]&&!counts[1], tie=!empty&&counts[0]===counts[1];
      const champion=empty||tie?null:g.pair[Number(counts[1]>counts[0])];
      const missed=this.need(T,g).filter(i=>!g.v[i]);
      const lose=g.pair.filter(i=>i!==champion);
      T.judge({},empty?"全桌漏投":tie?"表演平手":"對決落敗",{n:1,counts,champion,tie,missed,empty},{hitLosers:lose,hitWinners:champion?[champion]:[]});
    },
    tick(T,g) {
      if(g.acting) return this.quit(T,g);
      if(g.ph==="do") return this.open(T,g);
      if(T.S.idleUntil) return T.closeRound();
      T.judge({},"國王沒叫完號",{n:1,timeoutKing:true},{hitLosers:T.active(g.t)?[g.t]:[],hitWinners:[]});
    },
    gone(T,g,id) {
      if(g.pair.includes(id)) return this.recall(T,g);
      if(g.ph==="king" && id===g.t || T.ids.length<3) T.closeRound();
    },
  },
  shrimp: {
    n:"賽蝦", f:"party", min:2, localMax:4, mins:1, lead:3, d:"今晚全桌替一隻蝦喊到燒聲！",
    how:["點一隻你看好的蝦下注", "押中第一名才算贏", "押到最後一名的人喝一口"],
    start(T) { return {ph:"bet",legs:1,leg:0,all:[],track:0,style:[0,1,2],...limit(T,8)}; },
    need:(T,g)=>g.ph==="bet"?T.ids:null,
    act(T,g,p,a,x) {
      if (g.ph==="bet" && a==="bet" && !(p in g.v) && Number.isInteger(x) && x>=0 && x<3) g.v[p]=x;
    },
    open(T,g) {
      const bets={...g.v};
      for (const p of T.roster) if (bets[p]==null) bets[p]=null;
      const rk=T.shuf([0,1,2]);
      T.go({ph:"race",bets,rk,at:T.now(),leg:1,...limit(T,8)});
    },
    hide(g) {
      if (g.ph==="race") g.finish=g.style.map((_,i)=>8000-135*(2-g.rk.indexOf(i)));
      delete g.rk;
    },
    tick(T,g) {
      if (g.ph==="bet") return this.open(T,g);
      const lose=Object.keys(g.bets).filter(p=>g.bets[p]==null || g.bets[p]===g.rk[g.rk.length-1]);
      if (lose.some(p=>g.bets[p]==null)) T.drink(lose,1,"沒押或押到最後一名");
      else if (lose.length) T.drink(lose,1,"押到最後一名");
      T.win(Object.keys(g.v).filter(p=>g.v[p]!=null && g.bets[p]===g.rk[0]));
      T.end({lose,n:1});
    },
    bot(T,g,p) { if (g.ph==="bet" && !(p in g.v)) return ["bet",T.rnd(3),1800+T.rnd(2800)]; },
  },
  draw: {
    judged:true,
    n:"你畫我猜",f:"party",min:3,passMax:4,phones:1,mins:2,lead:3,clip:1,d:"看圖搶答，猜錯等三秒再猜",
    how:["首猜依序5、4、3，補中1分", "最多猜三次，猜錯等三秒", "輪流畫，總分最低各喝一口"],
    start(T) {
      const ids=T.shuf(T.ids);
      return {ids,groups:[[...ids]],sc:zeros(ids),...this.round(T,ids,0)};
    },
    round(T,ids,i) {
      T.ink=[];
      const pack=T.S.pack?.kind==="draw"?[...new Set(T.S.pack.items)]:null;
      const custom=pack && pack.length>=4 && T.S.decks.xdraw?.length!==0 ? pack : null;
      const word=T.draw("draw",C.DRAW), set=pictureOptions(T,word,custom), t=ids[i];
      const opts=Object.fromEntries(ids.map(p=>[p,T.shuf(set)]));
      return {ph:"draw",i,t,rooms:[{t,word,ids,opts,set}],locks:{},wrong:{},v:{},hits:[],gain:zeros(ids),canvas:T.rnd(1e9),...limit(T,15)};
    },
    need(T,g) { return g.ph==="draw"?g.ids.filter(p=>p!==g.t && T.active(p)):null; },
    hide(g,id) {
      const room=g.rooms.find(r=>r.ids.includes(id)) || g.rooms[0];
      g.t=room.t; g.total=g.groups[0].length; g.artists=g.rooms.map(r=>r.t);
      if (id===room.t) g.word=room.word;
      else if (room.ids.includes(id)) {
        g.options=room.opts[id]||room.set;
        if (g.hits?.includes(id)) g.choice=g.options.indexOf(room.word);
      }
      g.lock=g.locks[id]; g.tried=g.wrong[id]||[];
      g.v=id in g.v?{[id]:1}:{};
      delete g.rooms; delete g.locks; delete g.wrong; delete g.groups; delete g.scores;
    },
    act(T,g,p,a,x) {
      if (g.ph!=="draw" || p===g.t || p in g.v || T.now()<g.locks[p]) return;
      const room=g.rooms.find(r=>r.ids.includes(p));
      if (!room || !T.ink.some(m=>m.w>=0 && m.h!==6 && m.p?.length>=2)) return;
      const opts=room.opts[p]||room.set;
      if (a==="say") x=opts.indexOf(x);
      const tried=g.wrong[p] ||= [];
      if (!["say","guess"].includes(a) || !Number.isInteger(x) || !opts[x] || tried.includes(x) || tried.length>=3) return;
      if (opts[x]!==room.word) {
        tried.push(x); g.locks[p]=T.now()+3000;
        if (tried.length===3) g.v[p]=0;
        return;
      }
      g.hits ||= [];
      g.gain ||= zeros(g.ids);
      g.v[p]=1;
      g.gain[p]=tried.length?1:Math.max(3,5-g.hits.length);
      g.hits.push(p);
      const n=g.hits.length, players=room.ids.length;
      if (n>=2 || players===3) g.gain[room.t]=n;
    },
    open(T,g) {
      g.gain ||= zeros(g.ids);
      // 後續輪值可能比開局名單短，只累加本輪有的分數。
      for (const p of g.ids) g.sc[p]+=g.gain[p] ?? 0;
      if (!T.active(g.t) && !T.ink.some(m=>m.w>=0 && m.h!==6 && m.p?.length>=2)) return T.closeRound();
      const recap=g.rooms.map(r=>[r.t,r.word,g.gain[r.t],false]);
      T.ink=[];
      const scores=[...(g.scores||[]),{word:recap[0][1],t:g.t,gain:g.gain}];
      T.go({ph:"recap",recap,scores,word:recap[0][1],...limit(T,3)});
    },
    gone(T,g,id) {
      if (id===g.t && g.ph==="draw" || T.ids.length<3) return T.closeRound();
      const order=g.groups[0], j=order.indexOf(id);
      if (j>g.i) order.splice(j,1);
    },
    tick(T,g) {
      if (g.ph==="draw") return this.open(T,g);
      const order=g.groups[0];
      let i=g.i+1;
      if (i<order.length && !T.active(order[i])) return T.closeRound();
      if (i<order.length) return T.go({word:null,...this.round(T,order,i)});
      g.ids=g.ids.filter(p=>!T.S.bench?.includes(p));
      if (g.ids.length<3) return T.closeRound();
      delete g.rooms; delete g.wrong; delete g.locks;
      ranked(T,g,"總分最低");
    },
  },
  chain: {
    judged:true,
    n:"以訛傳訛",f:"party",min:4,max:10,keep:4,passMax:4,phones:1,mins:2,lead:3,
    d:"看圖猜話，哪一格傳得最歪？",
    how:["畫猜接力，投別人最歪的一格", "最高票贏，票數相同就抽一格", "白卷喝一口，否則題主點輸家喝"],
    start(T) {
      const ids=T.shuf(T.ids), n=ids.length>8?6:ids.length;
      return {ph:"write",ids,n,album:T.now(),md:0,i:0,books:ids.map(()=>[]),blank:[],...this.clock(T,n)};
    },
    clock(T,n) {
      const ms=Math.min(15000,Math.floor((96000/n-4700)/100)*100);
      return {due:T.now()+ms,endAt:T.now()+ms-500};
    },
    need(T,g) {
      if (g.ph==="show") return null;
      if (g.ph==="pick") return [g.by];
      return T.roster.filter(p=>g.ids.includes(p) && T.active(p) && !g.blank?.includes(p));
    },
    at(g,p) { return (g.ids.indexOf(p)-g.i+g.ids.length)%g.ids.length; },
    task(g,p) {
      const b=g.books[this.at(g,p)], last=b[b.length-1];
      return !last?"write":Array.isArray(last[1])?"guess":"draw";
    },
    book(g,r,i) {
      const pages=g?.books?.[i];
      if ((g?.ph==="poll" || g?.ph==="pick" && i===g.winning) && r===g.r && Number.isInteger(i) && pages?.length)
        return {t:"book",r,i,pages:pages.map(([,v])=>["",v])};
      if (g?.ph==="end" && r===g.r && Number.isInteger(i) && pages?.length)
        return {t:"book",r,i,pages};
    },
    hide(g,id,T) {
      const mine=g.ids.includes(id);
      g.opt=null;
      if(g.picks){
        g.choice=g.picks[id];
        if(g.choice) g.pickedTopic=g.books[g.choice[0]][0][1];
        delete g.picks;
      }
      if (g.ph==="show") {
        g.bookCount=g.order?.length || g.books.length;
        g.pages=g.books[g.b].map(([,v])=>v);
        const [a,b,c,d,e]=g.pages;
        g.cur=[a,b||[],c||"",d||[],e||""].map(v=>["",v]);
      } else if (g.ph==="poll" || g.ph==="pick") {
        // 舊手機仍用文字欄送出本號和棒次。
        g.stage=g.ph;
        if (g.ph==="poll") {
          const offset=mine?T.roster.indexOf(id):0;
          const list=g.order.slice(offset).concat(g.order.slice(0,offset));
          g.ballot=list.map(i=>{
            const pages=g.books[i].map(([p,v],j)=>[typeof v==="string"?v:null,p!==id]);
            return [i,pages];
          });
          g.opt=["投票請輸入本號和棒次，例如 23。"+g.ballot.map(([i,b])=>(i+1)+" "+b[0][0]).join("、")];
        } else {
          g.opt=["請原作者輸入要點名的玩家名稱"];
          if (id!==g.by) g.v={[id]:1};
        }
        if (mine) g.ph="write";
      } else if (mine && g.blank?.includes(id)) {
        g.rest=true; g.ph="write"; g.v[id]=1;
      } else if (mine) {
        const b=g.books[this.at(g,id)];
        g.ph=this.task(g,id);
        const previous=g.ids[(g.ids.indexOf(id)+g.ids.length-1)%g.ids.length];
        if(g.i && b[b.length-1]?.[0]!==previous) g.fill=previous;
        if (b.length) g.see=["",b[b.length-1][1]];
      }
      g.ids=T.roster.filter(p=>g.ids.includes(p));
      delete g.books; delete g.order; delete g.blank;
    },
    act(T,g,p,a,x) {
      if (!g.ids.includes(p) || p in g.v || g.blank?.includes(p)) return;
      if (g.ph==="show") return;
      if (g.ph==="pick") {
        if (a==="text") { a="pick"; x=g.ids.find(i=>T.P(i)?.name===x); }
        if (p===g.by && a==="pick" && x!==p && x!==g.hero && g.ids.includes(x) && T.active(x)) this.finish(T,g,[x]);
        return;
      }
      if (g.ph==="poll") {
        if (a==="text" && typeof x==="string" && /^(10|[1-9])[1-8]$/.test(x)) {
          a="funny"; x=[Number(x.slice(0,-1))-1,Number(x.slice(-1))-1];
        }
        if (a!=="funny" || !Array.isArray(x) || x.length!==2 || !x.every(Number.isInteger)) return;
        const [i,j]=x, book=g.books[i], actor=book?.[j]?.[0];
        if (!g.order.includes(i) || j<0 || !actor || actor===p) return;
        g.v[p]=x;
        return;
      }
      const kind=this.task(g,p);
      if (kind!=="draw" && a==="text" && typeof x==="string" && nude(text(x,24))) g.v[p]=text(x,24);
      if (kind==="draw" && a==="ink") {
        const d=sketch(x);
        if (d?.some(s=>s[0]!==6)) g.v[p]=d;
      }
    },
    open(T,g) {
      if (g.ph==="poll") return this.count(T,g);
      if (g.ph==="pick") return this.finish(T,g,[]);
      g.blank ||= [];
      for (const p of g.ids) {
        if (g.v[p]) g.books[this.at(g,p)].push([p,g.v[p]]);
        else if (!g.blank.includes(p)) g.blank.push(p);
      }
      if (!g.books.some(b=>b.length)) {
        if (T.S.idleUntil) return T.closeRound();
        return T.end({empty:true,void:true,lose:[],v:{},best:[],rows:[],sum:[],opt:null});
      }
      if (g.i+1===g.n || !this.need(T,g).length) {
        g.order=T.shuf(g.books.map((b,i)=>i).filter(i=>g.books[i].length));
        return this.show(T,g,0);
      }
      T.go({ph:g.i%2?"guess":"draw",i:g.i+1,v:{},...this.clock(T,g.n)});
    },
    show(T,g,index) { T.go({ph:"show",index,b:g.order[index],v:{},...limit(T,4.7)}); },
    tick(T,g) {
      if (g.ph!=="show") return this.open(T,g);
      if (!g.order) { g.order=g.books.map((_,i)=>i); g.index=g.b; g.blank=[]; }
      if (g.index+1<g.order.length) return this.show(T,g,g.index+1);
      T.go({ph:"poll",v:{},...limit(T,15)});
      if(!this.need(T,g).some(p=>g.books.some(b=>b.some(([actor])=>p!==actor)))) this.count(T,g);
    },
    count(T,g) {
      if (T.ids.length<4) return T.closeRound();
      delete g.nap;
      g.picks={...g.v};
      const votes=Object.entries(g.v).filter(([p])=>!T.S.bench?.includes(p)).map(([,x])=>x.join("/"));
      const lose=g.blank.filter(p=>!T.S.bench?.includes(p));
      if(!votes.length) return this.finish(T,g,lose,true);
      const totals=tally(votes), [i,j]=T.pick(totals.top).split("/").map(Number);
      const book=g.books[i];
      g.topic=book[0][1]; g.by=book[0][0]; g.hero=book[j][0]; g.page=j+1; g.winning=i; g.ties=totals.top.length;
      g.cells=totals.c;
      if (lose.length || !T.active(g.by)) return this.finish(T,g,lose);
      T.go({ph:"pick",v:{},...limit(T,8)});
    },
    finish(T,g,lose,short=false) {
      const books=g.books.filter(b=>b.length);
      const rows=[], scores=[], bookNos=[];
      for(const [i,b] of g.books.entries()){
        if(!b.length) continue;
        const counts=b.map(([p],j)=>{
          const n=g.cells?.[i+"/"+j]||0;
          rows.push([p,n]); return n;
        });
        scores.push(counts); bookNos.push(i+1);
      }
      rows.sort((a,b)=>b[1]-a[1]);
      if(g.picks) for(const [p,[i,j]] of Object.entries(g.picks)) g.picks[p]=[books.indexOf(g.books[i]),j];
      if(g.winning!=null) g.winning=books.indexOf(g.books[g.winning]);
      const sum=books.map(b=>[b[0][1],b.filter(x=>typeof x[1]==="string").pop()[1],b.map(x=>x[0])]);
      T.judge({},g.blank.length?"交白卷":"原作者指定",
        {sum,rows,scores,bookNos,books,short,v:{},best:g.by?[g.by]:[],printable:true,opt:null},
        {hitLosers:lose,hitWinners:g.hero&&!lose.includes(g.hero)?[g.hero]:[]});
    },
    gone(T,g,id) {
      if (T.ids.length<4) return T.closeRound();
      if (g.ph==="pick" && id===g.by) this.finish(T,g,[]);
    },
  },
  sheep, quip, sign, brow, soup, gossip,

  // ───── 聊真心 ─────
  letter: {
    ...common,judged:true,n:"匿名信",f:"talk",min:4,mins:2,cv:1,
    d:"先猜完再拆信，藏好你的口氣。",
    how:["最多四封，過半猜中作者喝", "否則作者點猜錯或漏投的喝", "空白也算，每人最多喝一口"],
    start(T) {
      return {ph:"write",q:T.draw("letter",C.LETTER),box:[],counts:{},i:0,log:[],...fixedClock(T,15)};
    },
    needReaders(T,g) { return T.ids.filter(i=>T.active(i)&&!g.missing?.includes(i)&&!g.box[g.i][2].includes(i)); },
    need(T,g) {
      if(g.ph==="name") return g.e.authors.filter(i=>T.active(i));
      if(g.ph==="read") return this.needReaders(T,g);
      return g.ph==="write"?T.ids.filter(i=>T.active(i)):null;
    },
    hide(g,id,T) {
      const previous=g.pending?.[g.pending.length-1];
      delete g.pending;
      if(g.ph==="read"){
        if(previous?.votes[id]) g.previous=previous.votes[id];
        g.own=g.box[g.i][2].includes(id);
        g.targets=T.ids.filter(p=>!g.missing?.includes(p)&&T.active(p));
        // 未投者連同作者一起列，避免從名單看出署名。
        g.wait=g.targets.filter(p=>!(p in g.v));
      }
      g.box=g.box.map((b,i)=>[null,i===g.i?b[1]:""]);
      delete g.counts; delete g.missing; delete g.unread; delete g.log;
      if(g.e){
        if(g.ph==="name" && g.e.authors.includes(id)) g.targets=this.targets(g).filter(x=>T.active(x));
        g.e={...g.e,votes:undefined,mine:g.e.votes?.[id]};
      }
    },
    veil:g=>g.ph==="read",
    targets(g){
      return Object.keys(g.e.votes).filter(p=>!g.e.authors.includes(p)&&!g.e.authors.includes(g.e.votes[p]));
    },
    act(T,g,p,a,x) {
      if(p in g.v) return;
      if(g.ph==="write" && a==="text" && typeof x==="string" && key(text(x,50))){
        g.v[p]=text(x,50);
      }
      if(g.ph==="read" && a==="vote" && this.need(T,g).includes(p) && T.active(x) && !g.missing?.includes(x) && x!==p) g.v[p]=x;
      if(g.ph==="name" && a==="name" && g.e.authors.includes(p) && this.targets(g).includes(x) && T.ids.includes(x) && T.active(x)) g.v[p]=x;
    },
    open(T,g) {
      if(g.ph==="write"){
        const writers=T.ids.filter(i=>g.v[i]&&T.active(i));
        g.missing=T.ids.filter(i=>!g.v[i]);
        g.pending=[]; g.sent=writers.length;
        const draw=T.shuf(writers);
        g.unread=draw.slice(4);
        for(const i of draw.slice(0,4)){
          const b=g.box.find(z=>key(z[1])===key(g.v[i]));
          if(b) b[2].push(i); else g.box.push([i,g.v[i],[i]]);
        }
        if(!g.box.length){T.closeRound(); g.void="idle"; return;}
        if(g.box.length===1 && g.box[0][2].length===T.ids.length){
          delete g.counts;
          return T.end({v:{},tab:[],lose:[],void:"same",why:"全桌同文，沒有其他人能猜"});
        }
      } else if(g.ph==="read"){
        const [,q,ids]=g.box[g.i], authors=ids.filter(i=>T.active(i));
        if(authors.length){
          const eligible=T.roster.filter(i=>!ids.includes(i)), voters=eligible.filter(i=>g.v[i]);
          const votes=Object.fromEntries(eligible.map(i=>[i,g.v[i]||null]));
          const hits=voters.filter(i=>authors.includes(votes[i])).length;
          const caught=hits>voters.length/2;
          const e={q,authors,votes,hits,total:voters.length,caught,named:{}};
          (g.pending ||= []).push({...e,index:g.i});
        }
        g.i++;
      } else {
        if(g.ph==="name"){
          g.e.named={...g.v};
          if(Object.keys(g.v).length) return T.go({ph:"show",v:{},...fixedClock(T,2.5)});
        }
        g.log.push(g.e);
        delete g.e;
        g.i=g.box.length;
      }
      while(g.i<g.box.length){
        if(g.box[g.i][2].some(i=>T.active(i)) && this.needReaders(T,g).length)
          return T.go({ph:"read",v:{},...fixedClock(T,10)});
        g.i++;
      }
      // 全部猜完才依序拆信。
      if(g.pending?.length){
        const e=g.pending.shift();
        const ph=e.caught||!e.authors.some(p=>T.active(p))?"show":"name";
        return T.go({ph,e,i:e.index,v:{},...fixedClock(T,ph==="show"?2:8)});
      }
      delete g.pending;
      const hits=g.log.flatMap(e=>e.caught?e.authors:Object.values(e.named));
      const lose=[...new Set([...g.missing,...hits])];
      const wins=T.ids.filter(p=>!lose.includes(p)&&g.log.some(e=>e.authors.includes(e.votes[p])||e.named[p]));
      const why="沒寫、被認出或被指定";
      delete g.counts;
      T.judge({},why,{why,v:{},box:g.log.map(e=>[e.authors[0],e.q,e.authors]),tab:[]},{hitLosers:lose,hitWinners:wins});
    },
    gone(T,g,id) {
      if(g.ph==="read" && !g.box[g.i][2].some(i=>T.active(i))) this.open(T,g);
      else if(g.ph==="name" && !this.need(T,g).length) this.open(T,g);
    },
  },
  likely, never, minor, know, wave, deep,
};
// 列舉只看到在架款，舊收據、排行仍能用原代號取名。
for (const k of Object.keys(GAMES)) if (catalogue[k]?.retired) {
  GAMES[k].retired = true;
  Object.defineProperty(GAMES, k, { enumerable: false });
}
export const has = k => typeof k === "string" && Object.hasOwn(GAMES, k) && !GAMES[k].retired;
