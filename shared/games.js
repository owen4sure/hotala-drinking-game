// 每款遊戲的規則。
// f 分類、min 最少人數、phones 一定要各拿手機、o 玩法選項、how 規則、live 即時對戰種類
// start 開局、need 還在等誰、open 到齊後結算、act 玩家動作、tick 計時到、hide 先遮住的資訊、bot 電腦玩家
import { LINK, bonus, recordLink, settleLinks } from "./together.js";
import { sneak } from "./sneak.js";
import { haunt } from "./haunt.js"; import { raid } from "./raid.js";
import { quip } from "./quip.js";
import { likely, never, minor } from "./votes.js";
import { know, wave, deep } from "./talk.js";
import { gossip } from "./gossip.js";
import { soup } from "./soup.js";
import { sheep } from "./sheep.js";
import { sign, sketch, INK_MAX, subjects } from "./sign.js";
import { brow } from "./brow.js";
import { LIMIT as BANG_LIMIT, CAP as BANG_CAP, bangBot } from "./bang.js";
import { cast } from "./look.js";
import { slide } from "./slide.js";
import * as C from "./content.js";
import { FK, MAPS } from "./arena.js";
import { MAPS as TRACKS } from "./race2.js";
import { TABLES } from "./sumo.js";
import { MAPS as COURTS } from "./dodge.js";
import { goalOf } from "./gun.js";
import * as SH from "./shout.js";
import { rushBot } from "./rush.js";
import * as RX from "./react.js";
import { trayBot, orderBot, CUPS, TRAY_LIMIT, ORDER_LIMIT } from "./mini.js";

export const CATS = [
  { id: "vs", n: "大亂鬥", d: "全桌在同一個場子裡對打" },
  { id: "arcade", n: "比手腳", d: "比手腳，也能互相幫忙" },
  { id: "wit", n: "拚輸贏", d: "吹牛、猜心、比膽量" },
  { id: "party", n: "炒氣氛", d: "不用動腦，直接開喝" },
  { id: "talk", n: "聊真心", d: "話匣子打開，酒慢慢喝" },
];

export const sibala = d => { const c = {}; d.forEach(x => c[x] = (c[x] || 0) + 1); const k = Object.keys(c).map(Number), v = Object.values(c); if (k.length === 1) return [100 + k[0], "一色"]; if (k.length === 2 && v[0] === 2) { const m = Math.max(...k) * 2; return [m, m === 12 ? "十八啦" : m + " 點"]; } if (k.length === 4 || v.includes(3)) return null; const s = k.filter(x => c[x] === 1).reduce((a, b) => a + b, 0); return [s, s === 3 ? "BG" : s + " 點"]; };
export const rank = f => f === 1 ? 7 : f;
export const bidOk = (g, n, f) => { const b = g.bid; return Number.isInteger(n) && Number.isInteger(f) && f >= 1 && f <= 6 && n >= 1 && n <= g.ids.length * 5 && (!b || n > b[0] || n === b[0] && rank(f) > rank(b[1])); };
const tally = v => { const c = {}; Object.values(v).forEach(x => c[x] = (c[x] || 0) + 1); const m = Math.max(...Object.values(c)); return { c, m, top: Object.keys(c).filter(k => c[k] === m) }; };
const roll = (T, n) => Array.from({ length: n }, () => 1 + T.rnd(6));
const text = C.text;
const everyone = T => T.ids;
export const CLUES = 5; // 一個暗號最多指五個詞
const nude = s => String(s).normalize("NFKC").toLowerCase().replace(/[\s\p{P}]/gu, "");
// 寫的跟真的答案一樣，或只差一點點
export const alike = (a, b) => { a = nude(a); b = nude(b); return a === b || a.length > 1 && b.length > 1 && (b.includes(a) && a.length / b.length >= .6 || a.includes(b)); };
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
// 描述的時候不能用到詞裡的字
export const leak = (w, s) => w !== "你是白板" && [...nude(w)].some(c => nude(s).includes(c));
// 手機在 endAt 自動交卷，伺服器多等兩秒半
const clock = (T, s) => ({ endAt: T.now() + s * 1000, due: T.now() + s * 1000 + 2500 });

// 分隊時比平均，人數不一樣才公平。回傳 [藍隊平均, 紅隊平均]；有一隊沒人就不算
const avg = (g, f) => { const m = [g.A, g.B].map(L => { const v = L.map(f).filter(x => x !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }); return m.includes(null) ? null : m; };
// 顯示用：一位小數看起來一樣但其實有輸贏，就多給一位
const show2 = m => { const f = k => m.map(x => Math.round(x * k) / k), a = f(10); return a[0] === a[1] && m[0] !== m[1] ? f(100) : a; };
const winner = m => !m || m[0] === m[1] ? null : +(m[0] < m[1]);
const beat = (T, g, m, why, rest) => { const w = winner(m), lose = w === null ? [] : (w ? g.A : g.B).filter(i => T.P(i)); if (w !== null) { T.drink(lose, 1, why); T.win(w ? g.B : g.A); } T.end({ lose, winner: w, ...(rest.by ? { sc: m } : { avg: m && show2(m) }), ...rest }); };

// 鬧場：先出局的人不用乾等，可以往還在玩的人畫面上丟抹布。丟的人五秒一次，被丟的人四秒內不會再中
export const ZAP = ["run", "stack", "tray", "order"], ZAP_CD = 5000, ZAP_SAFE = 4000;
export const prey = (g, p) => g.ph !== "play" || !(p in g.v) ? [] : g.ids.filter(i => i !== p && !(i in g.v) && !(g.A && g.A.includes(i) === g.A.includes(p)) && !(g.tms && g.tms[i] === g.tms[p]));
function zap(T, g, p, x) {
  const t = T.now(); if (T.local || !ZAP.includes(T.S.game) || !prey(g, p).includes(x) || !T.on(x) || T.P(x).off || t - (g.zc?.[p] || 0) < ZAP_CD - 300 || t - (g.zv?.[x]?.[1] || 0) < ZAP_SAFE) return;
  (g.zc ||= {})[p] = t; (g.zv ||= {})[x] = [p, t]; g.zl = [(g.zl?.[0] || 0) + 1, p, x];
  // 電腦被丟到，三次有一次會手滑，成績就停在這裡
  const w = T.P(x).bot && T.bw?.[x]; if (w?.a?.[0] === "score" && T.rnd(3) === 0) { const s = t - g.since, a = w.a; a[1] = a[3] ? a[3].filter(q => q <= s).length : Math.floor(a[1] * Math.min(1, s / (a[2] || 1))); a[2] = s; w.at = t + 700; }
}
// 接毛豆：連接十個，一把辣椒自動送給別人裡面分數最高的。剛收過的兩秒內換下一個
function hot(T, g, p) {
  const t = T.now(); if (T.local || T.S.game !== "catch" || g.ph !== "play" || !g.ids.includes(p) || p in g.v || t - (g.hc?.[p] || 0) < 2500) return;
  const sc = i => { const w = T.P(i).bot && T.bw?.[i]?.a, h = T.hint?.[i]; return w?.[0] === "score" ? w[1] * Math.min(1, (t - g.since) / (w[2] || 1)) : h && h[0] === g.seed ? h[1] : 0; };
  const L = T.shuf(g.ids.filter(i => i !== p && T.on(i) && !T.P(i).off && !(i in g.v) && !(g.A && g.A.includes(i) === g.A.includes(p)) && !(g.tms && g.tms[i] === g.tms[p]) && t - (g.hv?.[i] || 0) > 2000)).sort((a, b) => sc(b) - sc(a)), x = L[0]; if (!x) return;
  (g.hc ||= {})[p] = t; (g.hv ||= {})[x] = t; g.hl = [(g.hl?.[0] || 0) + 1, p, x]; (g.peppers ||= {})[x] = g.hl; (g.delivered ||= {})[p] = g.hl; const w = T.P(x).bot && T.bw?.[x]?.a; if (w?.[0] === "score" && T.rnd(5) < 3) w[1] = Math.max(0, w[1] - 3);
}
// 比分數的動作遊戲共用同一套流程：倒數、開打、收分數、最低分喝
// 走得再快也有極限：分數不能超過這段時間做得到的
const fair = (T, g, d, cap, x) => Math.max(0, Math.min(cap, d.top && !T.local ? Math.floor(d.top(Math.max(0, T.now() - g.since) / 1000)) : cap, Math.floor(+x) || 0));
// 電腦沿用成績模擬，依表現取得一次補救，失手才消耗。
function recoverScore(T, key, score) {
  const chance = { run: 80, stack: 4, roach: 6, catch: 10 }[key];
  if (!chance) return score;
  if (T.rnd(score + chance) >= score) return score;
  if (key === "run") return score + 4 + T.rnd(14);
  if (key === "stack") return score + 1 + T.rnd(3);
  return score + (key === "roach" ? 2 : 3);
}
// 倒數時只收版本回覆，少一支就全桌沿用原分數。
const finale = {
  roach: ["最後八秒，紅圈快蟑螂一隻六分。"],
  catch: ["最後八秒，盤心紅線接豆多五分。"],
  stack: ["疊滿八層後，完美一次多送一層。", "最多送三層。"],
  run: ["九十公尺後，在單跳最高點過關。", "這樣落地多兩公尺。"],
  tray: ["最後十秒，有杯心在金圈就加錢。", "每秒多四元，不限剩幾杯。"]
};
const medals = {
  roach: ["個人賽有金牌時，每兩秒比一次。", "這段加分最多的搶走金牌。", "結算拿著金牌多六分。"],
  run: ["個人賽有金牌時，每四秒比一次。", "單跳越接近頂點，越有機會搶到。", "結算拿著金牌多六公尺。"],
  tray: ["個人賽有金牌時，每四秒比一次。", "這段守最久的搶走金牌。", "結算拿著金牌多八元。"]
};
const prize = { run: 6, tray: 8, roach: 6 };
// 金牌只一面，易手時連加分一起轉走。用同一批位置快照比這段的增量。
export function racePot(T, batch, state) {
  const { g, game } = T.S;
  if (!g.race || g.ph !== "play") return;
  const lap = Math.floor((T.now() - g.since) / (game === "roach" ? 2000 : 4000));
  if (!lap || lap <= (state.lap || 0)) return;
  state.lap = lap;
  const last = state.mark || {}, mark = state.mark = {};
  let best = 0, winner = null;
  for (const id of g.ids) {
    const d = batch[id];
    if (!d || id in g.v || d[2] || !T.on(id) || T.P(id).off) continue;
    const value = game === "roach" ? d[0] : d[game === "run" ? 5 : 3];
    if (!Number.isInteger(value) || value < 0 || value > lap * (game === "tray" ? 450 : game === "run" ? 1000 : 100)) continue;
    mark[id] = value;
    if (lap > 1 && !(id in last)) continue;
    const gain = value - (last[id] || 0);
    if (gain === best) winner = null;
    if (gain > best) { best = gain; winner = id; }
  }
  if (winner) g.pot = [winner, prize[game]];
}
export function joinFinale(T, id, round, race) {
  const g = T.S.g;
  if (g?.ph !== "count" || g.r !== round || g.finale !== false || !g.ids.includes(id)) return;
  if (T.finale?.round !== round) T.finale = { round, seats: new Set(), racers: new Set() };
  T.finale.seats.add(id);
  if (race === 1) T.finale.racers.add(id);
}
const arcade = (key, d, cap, bot) => ({
  f: "arcade", min: 2, score: key, tm: [0, "rand", "pick"], o: ["個人賽", "隨機分隊", "自己選隊"], ...d,
  basic: d.how.length,
  linked: d.how.length + (finale[key]?.length || 0) + (medals[key] ? medals[key].length + 1 : 0),
  localHow: [...d.how, ...(finale[key] || [])],
  how: [...d.how, ...(finale[key] || []), ...(medals[key] || []),
    ...(medals[key] ? ["金牌能救自己，不會害別人喝。"] : []),
    ...(d.online || []), LINK[key][2] + "。", "分隊只傳給隊友。", ...({
      run: ["最多八次，身上只能留一次。"], rush: ["每關一次，結算加分。"],
      bang: ["敲「傳」交棒，敲「接」接棒。", "每小節一次，結算加分。"],
      catch: ["金圈是朋友漏接的。", "每三秒至多一顆，最多八顆。"], roach: ["每兩秒至多一隻，最多八隻。"],
      stack: ["最多十次，整籠落空不能補。"], tray: ["第二秒起每四秒看杯心有沒有入圈。"],
      order: ["最多十二次，每輪提示一次。"]
    })[key]],
  start(T, prev = {}) {
    // 保留整數種子，連玩時輪換開場。
    const r = T.rnd(999999996), part = prev.seed === undefined ? r % 3 : (prev.seed + 1) % 3;
    return { ph: T.local ? "play" : "count", ...(finale[key] && { finale: T.S.mode !== "room" }), ids: T.ids, ...(!T.local && { links: {} }), seed: r - r % 3 + part + 3, due: T.local ? 0 : T.now() + 3400, ...T.split() }; },
  need(T, g) { return g.ph === "play" ? g.ids.filter(i => T.on(i)) : null; },
  tick(T, g) { if (g.ph === "count") {
    if (g.tms && new Set(g.ids.filter(i => T.on(i) && !T.P(i).off).map(i => g.tms[i])).size < 3) return T.pause();
    if (g.finale === false && T.finale?.round === g.r)
      g.finale = g.ids.every(id => T.P(id)?.bot || T.finale.seats.has(id));
    if (prize[key] && g.finale && !g.tms && !g.A && T.finale?.round === g.r && g.ids.every(id => T.finale.racers.has(id))) g.race = true;
    T.go({ ph: "play", due: T.now() + d.limit });
  } else { /* 手機睡著沒交分的，用最後看到的分數 */ g.ids.filter(i => T.on(i)).forEach(i => { const h = T.hint?.[i]; if (T.P(i).off && !(i in g.v)) (g.cut ||= {})[i] = 1; g.v[i] ??= h && h[0] === g.seed ? fair(T, g, d, cap, h[1]) : 0; }); } },
  act(T, g, p, a, x) { if (a === "zap") return zap(T, g, p, x); if (a === "hot") return hot(T, g, p); if (a === "score" && g.ph === "play" && g.ids.includes(p) && !(p in g.v)) { if (Array.isArray(x)) {
      if (x[1] !== g.seed || x.length !== 4 || !Number.isFinite(x[0])) return;
      recordLink(T, p, x.slice(1)); x = x[0];
    }
    g.v[p] = fair(T, g, d, cap, x); const z = g.zv?.[p]; if (z && T.now() - z[1] < 4500) (g.zk ||= []).push([z[0], p]); } },
  open(T, g) {
    settleLinks(key, g);
    if (g.pot && g.pot[0] in g.v) g.v[g.pot[0]] += g.pot[1];
    const all = Object.entries(g.v), e = all.filter(([i]) => !T.spare(i)); /* 斷線的不排名。剩不到兩個人能比，這局就不算 */ if (e.length < 2 && g.ids.some(i => T.spare(i))) return T.end({ void: "few", lose: [], ex: all.map(x => x[0]).filter(i => T.on(i) && T.spare(i)), top: all.sort((a, b) => b[1] - a[1]) }); const lo = Math.min(...e.map(x => x[1])), hi = Math.max(...e.map(x => x[1])); e.forEach(([i, s]) => T.best(i, key, s - (g.joins?.[i] || 0) * bonus(key) - (g.pot?.[0] === i ? g.pot[1] : 0))); if (g.tms) {
      const avg = [0, 1, 2].map(s => {
        const rows = e.filter(([i]) => g.tms[i] === s && !T.P(i).off);
        return rows.length ? rows.reduce((sum, row) => sum + row[1], 0) / rows.length : 0;
      });
      return T.trioResult(avg, { avg, top: e.sort((a, b) => b[1] - a[1]) });
    }
    if (g.A) return beat(T, g, avg(g, i => T.spare(i) ? undefined : g.v[i]), "整隊" + d.why, { top: e.sort((a, b) => b[1] - a[1]) });
    // 金牌能救自己，不把原本免喝的人拖下水。
    const base = g.pot ? Math.min(...e.map(([id, v]) => v - (g.pot[0] === id ? g.pot[1] : 0))) : lo;
    const lose = lo === hi || lo !== base ? [] : e.filter(x => x[1] === lo).map(x => x[0]);
    if (lose.length) T.drink(lose, 1, d.why);
    if (lo !== hi) T.win(e.filter(x => x[1] === hi).map(x => x[0]));
    T.end({ lose, top: e.sort((a, b) => b[1] - a[1]) }); },
  gone() {}, bk: (g, id) => (g.zc?.[id] || 0) + ":" + (id in g.v ? prey(g, id).length : ""), bot: (T, g, id) => { if (g.ph !== "play") return null; if (id in g.v) { const L = ZAP.includes(key) ? prey(g, id) : []; return L.length ? ["zap", T.pick(L), 5200 + T.rnd(5000)] : null; } if (d.bot) return id && (!g.ids.includes(id) || id in g.v) ? null : d.bot(T, g); const s = recoverScore(T, key, bot(T)); return ["score", s, key === "run" ? Math.log(1 + s * 50 * .021 / 300) / .021 * 1000 : key === "stack" ? 1500 + s * 1100 : d.limit - 11500]; },
});
// 兩隊各自的平均，補位的電腦也算
const side2 = (g, r, k) => { const m = [0, 1].map(t => { const v = r.filter(x => sideOf(g, x.id) === t).map(x => x[k]); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }); return m.includes(null) ? null : m; };
// 伺服器即時運算的對戰：分數由 live.js 算完後用 over 送進來
// 人少的時候請電腦來湊到四個。電腦不用喝，也不算名次
const CPU = ["店長", "隔壁桌", "外送員", "大廚", "保全", "代駕"], cpuOf = i => ({ name: CPU[i % CPU.length] + (i < CPU.length ? "" : "二號"), av: cast(i + 1) });
// 分隊的時候這個人（或電腦）在哪一隊
export const sideOf = (g, id) => g.B?.includes(id) || g.tms?.[id] === 1 ? 1 : 0;
const human = (g, r) => r.filter(x => !g.cpu?.[x.id]);
// 槍戰排人：每隊人數補成一樣，至少兩個人；單挑就一對一
const squad = (T, g) => {
  const ids = T.ids, cpu = {}, tms = {}, n = i => ids.filter(p => tms[p] === i).length, add = tm => { const i = Object.keys(cpu).length, id = "cpu" + i; cpu[id] = cpuOf(i); tms[id] = tm; };
  if (g.nt) { ids.forEach(i => { if (g.fix) tms[i] = T.S.side[i]; else if (g.tms[i] !== undefined) tms[i] = g.tms[i]; }); ids.forEach(i => { if (tms[i] === undefined) { const c = Array.from({ length: g.nt }, (_, k) => n(k)); tms[i] = c.indexOf(Math.min(...c)); } }); const big = Math.max(T.S.only ? 1 : 2, ...Array.from({ length: g.nt }, (_, i) => n(i))); for (let i = 0; i < g.nt; i++) for (let k = n(i); k < big; k++) add(i); } else for (let k = ids.length; k < 4; k++) add(k);
  const L = [...ids, ...Object.keys(cpu)], o = T.rnd(FK.length), of = i => ids.filter(p => tms[p] === i);
  return { tms, cpu, fs: Object.fromEntries(L.map((id, i) => [id, FK[(i + o) % FK.length]])), order: T.shuf(ids), goal: goalOf(g.md, g.nt, L.length), ...(g.nt === 2 ? { A: of(0), B: of(1) } : {}) };
};
// 打散重分，每隊人數最多差一個
const deal = (T, g) => { const o = T.rnd(g.nt); T.shuf(T.ids).forEach((i, k) => g.tms[i] = (k + o) % g.nt); };
// 各打各的：選了電腦補位才補到四個。分隊：人少的那隊請電腦來補，一個人打三個人贏不了
const fill = (T, g, auto = false) => {
  if (g.A && !auto && !T.S.only) { const n = [g.A.length, g.B.length], cpu = {}, tms = {}; for (let i = 0; n[0] !== n[1] && n[0] + n[1] < 16; i++) { const k = +(n[1] < n[0]); cpu["cpu" + i] = cpuOf(i); tms["cpu" + i] = k; n[k]++; } return Object.assign(g, { cpu, tms }); }
  const n = !T.S.only && (auto || T.S.opt[T.S.game] === 3 && !T.S.cup) ? Math.max(0, 4 - T.ids.length) : 0; if (n) g.cpu = Object.fromEntries(Array.from({ length: n }, (_, i) => ["cpu" + i, cpuOf(i)])); return g;
};
const SOLO4 = ["各打各的", "隨機分隊", "自己選隊", "電腦補位"];
function raceSeats(T) {
  const t = T.split(), g = fill(T, { A: null, B: null, ...t, order: T.shuf(T.ids), cpu: {}, tms: {} }, true);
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
  if (!t) { const g = fill(T, { cpu: {}, tms: {}, order: T.shuf(T.ids) }), o = T.rnd(FK.length); g.fs = Object.fromEntries([...T.ids, ...Object.keys(g.cpu)].map((id, i) => [id, FK[(i + o) % FK.length]])); return g; }
  const { cpu, fs, order, A, B, tms } = squad(T, { nt: 2, tms: Object.fromEntries(T.ids.map(i => [i, +t.B.includes(i)])) });
  return { cpu, fs, order, A, B, tms };
}
const versus = d => ({
  f: "arcade", min: 2, phones: 1,
  need() { return null; }, gone() {}, act() {}, bot: () => null, ...d,
  tick(T, g) {
    if (g.ph !== "count") return;
    const ids = T.ids, C = T.S.cup;
    // 只有原本會重排的遊戲接納倒數新客，拔河沿用兩隊名單。
    if (d.seats && (ids.length !== g.order.length || ids.some(i => !g.order.includes(i)))) {
      if (ids.length < this.min) return T.pause();
      Object.assign(g, d.seats(T, g));
    }
    g.order = (g.order || [...g.A, ...g.B]).filter(i => T.on(i));
    if (g.A && !d.seats) { g.A = g.A.filter(i => T.on(i)); g.B = g.B.filter(i => T.on(i)); }
    if (!C && g.A && !d.seats && !(g.A.length && g.B.length) && T.ids.length >= this.min) return T.begin(T.S.game); // 有一隊走光了，重新分
    const here = g.order.filter(i => !T.P(i).off);
    if (here.length < this.min) return T.pause();
    if (C && g.nt === 3 && (here.length < 6 || new Set(here.map(i => g.tms[i])).size !== 3)) return T.pause();
    if (C && g.nt !== 3 && [g.A, g.B].some((L, s) => !L.some(i => here.includes(i) && T.S.side[i] === s && (C.mode !== "duel" || C.pair[s] === i)))) return T.pause();
    if (g.A && d.seats && [...g.order, ...Object.keys(g.cpu)].some(i => g.tms[i] !== 0 && g.tms[i] !== 1)) return T.pause();
    T.go({ ph: "play" });
  },
});

// 每局輪用角色和動作，提示只留在原本的私有選項裡。
function chainOptions(T, ids) {
  const who = T.shuf(C.WHO), action = T.shuf(C.DO);
  return Object.fromEntries(ids.map(id => [id, [0,1,2].map(() => who.pop() + action.pop())]));
}
export const GAMES = {
  // ───── 比手腳 ─────
  brawl: versus({
    n: "熱炒大亂鬥", wide: 1, d: "左手走位、右手開打，搶場上的瓶蓋。", mins: 2, live: "brawl",
    lead: 3,
    how: ["左手走，右手打，碰瓶蓋就撿。", "被打倒掉一半瓶蓋。", "瓶蓋最少的喝一口。",
      "點一下自動瞄，按住拖著自己瞄。", "點技能出招，打中人集滿氣放大招。", "三秒後復活，快去搶回來。", "打九十秒，最後十五秒掉更多瓶蓋。", "瓶蓋最少的喝，一樣多比打倒幾人。", "分隊比平均瓶蓋，少的整隊喝。", "並列墊底一起喝，全桌平手免喝。"],
    tm: [0, "rand", "pick"], o: SOLO4, fill: 1,
    start(T, prev) { const f = {}; T.ids.forEach(i => f[i] = prev.fs?.[i] || T.pick(FK)); return { ph: "ready", fs: f, map: prev.map === undefined ? T.rnd(MAPS.length) : (prev.map + 1) % MAPS.length }; },
    act(T, g, p, a, x) { if (a === "pick" && g.ph === "ready" && FK.includes(x)) g.fs[p] = x; if (a === "go" && g.ph === "ready" && (T.local || p === T.S.host || T.S.mode === "solo")) { T.ids.forEach(i => g.fs[i] ??= T.pick(FK)); const t = T.split(); Object.assign(g, { cpu: null, tms: null }, t); fill(T, g); for (const i in g.cpu) g.fs[i] = T.pick(FK); T.go({ ph: "count", order: T.shuf(T.ids), seed: T.rnd(1e9), due: T.now() + 3400, team: t ? 1 : 0, ...t }); } },
    over(T, g, r) {
      if (g.A) { const R = human(g, r); R.forEach(x => T.best(x.id, "brawl", x.ko)); return beat(T, g, side2(g, r, "cap"), "整隊瓶蓋最少", { tab: R.sort((a, b) => b.cap - a.cap) }); }
      const tm = {}; r.forEach(x => tm[x.tm] = (tm[x.tm] || 0) + x.cap * 1e3 + x.ko); const v = Object.values(tm), lo = Math.min(...v), hi = Math.max(...v);
      const lose = lo === hi ? [] : r.filter(x => tm[x.tm] === lo).map(x => x.id); r.forEach(x => T.best(x.id, "brawl", x.ko)); if (lose.length) { T.drink(lose, 1, "瓶蓋最少"); T.win(r.filter(x => tm[x.tm] === hi).map(x => x.id)); }
      T.end({ lose, tab: [...r].sort((a, b) => b.cap - a.cap || b.ko - a.ko) });
    },
  }),
  slide,
  splash: versus({
    n: "水球大戰", d: "左手走、右手放水球，碰隊友的泡泡救人，碰對手的淘汰他。", mins: 2, live: "splash", keep: 1,
    lead: 3,
    how: ["左手走，右手放水球。", "躲開水花，撐到最後得分。", "最低分或輸隊各喝一口。",
      "水球兩秒多就噴，炸箱子拿道具。", "三十秒後開始淹水，往中間跑。", "困滿五秒出局，單打能連點掙脫。", "碰水泡能救隊友，也能淘汰對手。", "落後隊每人送一根針，受困按用針。", "出局每五秒可丟小球，讓人慢半秒。", "撐到最後得一分，先拿兩分贏。", "最低分一起喝，分隊輸的整隊喝。", "累計平手五盤就收，全同分免喝。"],
    tm: [0, "rand", "pick"], o: SOLO4, fill: 1, seats: dodgeTeams,
    start(T, prev) { return { ph: "count", map: prev.map === undefined ? T.rnd(3) : (prev.map + 1) % 3, seed: T.rnd(1e9), due: T.now() + 3400, ...dodgeTeams(T) }; },
    over(T, g, r) {
      const sc = r.sc, hi = Math.max(...sc), lo = Math.min(...sc);
      const ids = n => r.filter(b => sc[b.tm] === n && T.on(b.id)).map(b => b.id);
      const lose = hi === lo ? [] : ids(lo);
      if (lose.length) T.drink(lose, 1, g.A ? "整隊泡水了" : "水球分數最低");
      if (hi !== lo) T.win(ids(hi));
      T.end({ lose, tab: [...r], sc, ...(g.A && { winner: winner(sc) }) });
    },
  }),
  tank: versus({
    n: "酒桶坦克", d: "左手開車，右手拖著瞄、放開射，小心彈回來打到自己。", mins: 2, live: "tank",
    lead: 3,
    how: ["左手開車，右手瞄準放開射。", "躲開反彈的砲彈，活到最後得分。", "最低分或輸隊各喝一口。",
      "點一下自動瞄，自己最多三發在場。", "能打破木箱，開過道具就撿起來。", "起火往內躲。", "爆車三秒後點場地，能丟一次毛豆。", "撐到最後得一分，分隊先拿四分贏。", "個人和對抗賽搶三分。", "打滿 150 秒就比得分。", "最低分一起喝，分隊輸的整隊喝。", "大家同分就免喝。"],
    tm: [0, "rand", "pick"], o: SOLO4, fill: 1,
    start(T, prev = {}) { return { ph: "count", map: prev.map === undefined ? T.rnd(3) : (prev.map + 1) % 3, seed: T.rnd(1e9), due: T.now() + 3400, ...tankSeats(T) }; },
    seats: tankSeats,
    over(T, g, tab) {
      const hi = tab[0].n, lo = tab[tab.length - 1].n, ids = n => tab.filter(b => b.n === n && T.P(b.id)).map(b => b.id);
      const lose = hi === lo ? [] : ids(lo);
      if (lose.length) T.drink(lose, 1, g.A ? "整隊爆車" : "坦克分數最低");
      if (hi !== lo) T.win(ids(hi));
      const sc = g.A && (tab.sc || [0, 1].map(i => tab.find(b => b.tm === i)?.n));
      T.end({ tab: [...tab], lose, ...(sc && { sc, winner: winner(sc) }) });
    },
  }),
  gun: versus({
    n: "瓶蓋槍戰", wide: 1, d: "左手走、右手按住連射，照這局目標搶分。", mins: 2, live: "gun",
    lead: 3,
    how: ["左手走，右手按住連射。", "單打比放倒幾人，分隊比得分。", "墊底的人或隊伍各喝一口。",
      "拖著自己瞄，紅鈕丟手榴彈。", "踩到槍就換，被放倒等倒數復活。", "各打各的比放倒幾人，最少的喝。", "分隊廝殺放倒一人得一分。", "最後二十秒，分隊廝殺改得兩分。", "佔桌要獨佔光圈，隊友越多加越快。", "鞭炮拿到敵桌點著一分，炸掉兩分。", "被點火快回桌拆，八秒就爆。", "分隊最低分整隊喝，同分比放倒數。", "並列墊底一起喝，全桌平手免喝。"],
    o: ["兩隊對打", "三隊混戰", "各打各的"],
    start(T, prev) {
      const nt = T.S.cup ? T.S.cup.pt.length : [2, 3, 0][T.opt] ?? 2, g = { ph: "ready", nt, md: nt ? prev.md === undefined || prev.nt === 0 ? 0 : (prev.md + 1) % 3 : 0, map: prev.map === undefined ? T.rnd(3) : (prev.map + 1) % 3, tms: {} };
      const cup = T.S.cup && T.split(); if (cup && nt === 3) { g.tms = cup.tms; g.fix = 1; } else if (cup) { cup.A.forEach(i => g.tms[i] = 0); cup.B.forEach(i => g.tms[i] = 1); g.fix = 1; } else if (nt) { const keep = prev.nt === nt && prev.tms; T.shuf(T.ids).forEach((i, k) => g.tms[i] = keep && keep[i] !== undefined ? keep[i] : k % nt); if (!keep || new Set(Object.values(g.tms)).size < Math.min(nt, T.ids.length)) deal(T, g); } return g;
    },
    act(T, g, p, a, x) {
      const boss = T.local || p === T.S.host || T.S.mode === "solo"; if (g.ph !== "ready") return;
      if (a === "md" && boss && g.nt && [0, 1, 2].includes(x)) g.md = x; if (a === "team" && g.nt && !g.fix && Number.isInteger(x) && x >= 0 && x < g.nt && T.ids.includes(p)) g.tms[p] = x; if (a === "mix" && boss && g.nt && !g.fix) deal(T, g);
      if (a === "go" && boss) T.go({ ph: "count", nt: g.nt, md: g.md, map: g.map, seed: T.rnd(1e9), due: T.now() + 3400, ...squad(T, g) });
    },
    // 倒數中有人走了或進來：重新補人，目標分數跟著算
    seats: squad,
    over(T, g, r) {
      r.forEach(x => T.best(x.id, "gun", x.k)); const v = i => (r.sc?.[i] || 0) * 1e3 + (r.kt?.[i] || 0), S = [...new Set(r.map(x => x.tm))], lo = Math.min(...S.map(v)), hi = Math.max(...S.map(v));
      if (T.S.cup && g.nt === 3) return T.trioResult([0, 1, 2].map(v), { tab: [...r], sc: r.sc || [], kt: r.kt || [] });
      const lose = S.length < 2 || lo === hi ? [] : r.filter(x => v(x.tm) === lo).map(x => x.id).filter(i => T.P(i)); if (lo !== hi) { T.drink(lose, 1, g.nt ? "整隊分數最低" : "放倒最少"); T.win(r.filter(x => v(x.tm) === hi).map(x => x.id)); } T.end({ lose, tab: [...r], sc: r.sc || [], kt: r.kt || [], ...(g.nt === 2 && { winner: winner([v(0), v(1)]) }) });
    },
  }),
  sumo: versus({
    n: "碰杯相撲", d: "拉一下就衝出去，把別人的杯子撞下桌。", mins: 1, live: "sumo",
    lead: 3,
    how: ["朝對手拖，放手衝出去。", "撞人下桌得分，自己掉下去扣分。", "墊底各喝一口，分隊比平均。",
      "等黃圈補滿再衝，小心洞和轉盤。", "撞人下桌得兩分，掉下桌扣一分。", "打一場六十秒，最後二十秒縮桌。", "最低同分才加時，最多十三秒。", "最低分喝，同分比撞下幾人。", "分隊平均低的整隊喝。", "並列墊底一起喝，全桌平手免喝。"],
    tm: [0, "rand", "pick"], o: SOLO4, fill: 1,
    start(T, prev) { const t = T.split(); return fill(T, { ph: "count", tb: prev.tb === undefined ? T.rnd(TABLES.length) : (prev.tb + 1) % TABLES.length, order: T.shuf(T.ids), seed: T.rnd(1e9), due: T.now() + 3400, ...t }); },
    over(T, g, r) {
      human(g, r).forEach(x => T.best(x.id, "sumo", x.ko)); if (g.A) return beat(T, g, side2(g, r, "pt"), "整隊分數最低", { tab: human(g, r) });
      const f = x => x.pt * 1e3 + x.ko, v = r.map(f), lo = Math.min(...v), hi = Math.max(...v), lose = lo === hi ? [] : r.filter(x => f(x) === lo).map(x => x.id); if (lose.length) { T.drink(lose, 1, "分數最低"); T.win(r.filter(x => f(x) === hi).map(x => x.id)); } T.end({ lose, tab: [...r].sort((a, b) => f(b) - f(a)) });
    },
  }),
  floor: versus({
    n: "踩空", d: "蒸蛋糕踩了就掉，跳過洞，推人下樓！", mins: 3, live: "floor", keep: 1,
    lead: 3,
    how: ["左手走，右手跳，靠近就推。", "單打最早掉出場的喝一口。", "分隊比得分，輸隊各喝一口。",
      "避開紅磚，掉出第三層就出局。", "金磚能再跳，彈簧磚跳更遠。", "硬磚撐三次，出局每六秒可點磚拆。", "撐到最後得一分，先拿兩分贏。", "五人起單打最多三盤，平手另算。", "平手累計三盤就收。", "單打最早出局的一起喝。", "分隊低分的整隊喝，平手免喝。"],
    tm: [0, "rand", "pick"], o: SOLO4, fill: 1, seats: dodgeTeams,
    start(T, prev) { return { ph: "count", map: prev.map === undefined ? T.rnd(3) : (prev.map + 1) % 3, seed: T.rnd(1e9), due: T.now() + 3400, ...dodgeTeams(T) }; },
    over(T, g, r) {
      const sc = r.sc, win = g.A ? winner(sc) : sc.includes(2) ? sc.indexOf(2) : Math.max(...sc) > 0 ? r[0]?.tm ?? -1 : -1, here = r.filter(b => T.on(b.id) && !T.P(b.id).off);
      const first = Math.min(...here.filter(b => b.out).map(b => b.out));
      const lose = here.filter(b => g.A ? win !== null && b.tm !== win : b.out === first).map(b => b.id);
      if (lose.length) T.drink(lose, 1, g.A ? "整隊踩空" : "最早踩空出局");
      T.win(here.filter(b => b.tm === win).map(b => b.id));
      T.end({ tab: [...r], lose, sc, ...(g.A && { winner: win }) });
    },
  }),
  dodge: versus({
    n: "熱炒躲避球", d: "撿飯糰丟對面，接住就換他出局！", mins: 2, live: "dodge", keep: 1,
    lead: 3,
    how: ["左手走，右手有球丟，沒球接。", "單打最早出局的喝一口。", "分隊輸了整隊各喝一口。",
      "按住瞄，蓄滿丟火球，沒球點接。", "分隊挨一下出局，冰塊只讓人滑。", "接住球能反打，還能救回一名隊友。", "出局去底線撿球，照樣能丟。", "分隊搶兩勝，輸的整隊喝。", "每局三十六秒，比剩幾人再比擊中數。", "再平比球離對手多近，還平就抽籤。", "單打挨三下出局，最早出局的喝。", "單打都沒出局就免喝。"],
    tm: [0, "rand", "pick"], o: SOLO4, fill: 1,
    start(T, prev) { return { ph: "count", map: prev.map === undefined ? T.rnd(COURTS.length) : (prev.map + 1) % COURTS.length, seed: T.rnd(1e9), due: T.now() + 3400, ...dodgeTeams(T) }; },
    seats: dodgeTeams,
    over(T, g, r) {
      const sc = r.sc, top = r[0], last = r[r.length - 1];
      const lose = (g.A ? r.filter(b => sc[b.tm] < 2) : last?.out ? [last] : []).filter(b => T.P(b.id)).map(b => b.id);
      if (lose.length) T.drink(lose, 1, g.A ? "躲避球輸了" : "最早出局");
      T.win(g.A ? r.filter(b => sc[b.tm] === 2).map(b => b.id) : top && top.hp ? [top.id] : []);
      T.end({ lose, tab: [...r], sc, ...(g.A && { winner: winner(sc) }) });
    },
  }),
  race2: versus({
    n: "外送飆車", wide: 1, d: "車會自己加速，按左右轉彎，甩尾放開就衝，跑完兩圈。", mins: 1, live: "race2", keep: 1,
    lead: 3,
    how: ["按左右轉向，車子自動加油。", "單打最後一名喝一口。", "分隊比平均名次積分，輸隊各喝一口。",
      "按住甩尾蓄氣，放開衝出去。", "吃箱拿道具，踩金箭頭加速。", "抄近路小心推車，跑完兩圈就到站。", "不滿四人就補電腦到四車。", "第一名到站後剩十二秒。", "最後到的喝，沒到的比誰跑最少。", "並列最後一起喝，大家並列免喝。", "分隊看平均名次積分，低的整隊喝。", "兩隊平手免喝。"],
    tm: [0, "rand", "pick"], o: SOLO4, fill: 1, seats: raceSeats,
    start(T, prev) { return { ph: "count", map: prev.map === undefined ? T.rnd(3) : (prev.map + 1) % 3, seed: T.rnd(1e9), due: T.now() + 3400, ...raceSeats(T) }; },
    over(T, g, tab) {
      const sc = g.A && [0, 1].map(i => { const a = tab.filter(b => b.tm === i); return a.reduce((s, b) => s + b.n, 0) / (a.length || 1); });
      const win = sc ? winner(sc) : null, tie = tab[0].n === tab.at(-1).n;
      const lose = tab.filter(b => (sc ? win !== null && b.tm !== win : !tie && b.n === tab.at(-1).n) && T.P(b.id)).map(b => b.id);
      T.win(tab.filter(b => sc ? b.tm === win : !tie && b.n === tab[0].n).map(b => b.id));
      T.drink(lose, 1, sc ? "整隊送太慢" : tab.at(-1).time ? "最後送到" : "跑得最少");
      T.end({ tab, lose, lap: TRACKS[g.map].L, ...(sc && { winner: win, avg: sc.map(v => +v.toFixed(2)) }) });
    },
  }),
  tag: versus({
    n: "鞭炮鬼抓人", wide: 1, d: "鞭炮點著了，碰到誰就丟給誰，別留在身上。", mins: 1, live: "tag",
    lead: 3,
    how: ["左手走，右手衝，碰對手傳鞭炮。", "引信燒完會扣命。", "單打最早出局、分隊先全滅的各喝一口。",
      "引信燒完還拿著就少一命。", "場上四人以下兩命，更多人只一命。", "出局變鬼，衝去嚇人讓他變慢。", "個人最早出局喝，分隊先全滅的喝。", "超時比剩幾命，同命看排名。", "單打最後喝，分隊沒拿第一的喝。"],
    tm: [0, "rand", "pick"], o: SOLO4, fill: 1,
    start(T, prev) { const t = T.split(), g = fill(T, { ph: "count", map: prev.map === undefined ? T.rnd(MAPS.length) : (prev.map + 1) % MAPS.length, order: T.shuf(T.ids), seed: T.rnd(1e9), due: T.now() + 3400, ...t }), L = [...g.order, ...Object.keys(g.cpu || {})], o = T.rnd(FK.length); g.fs = Object.fromEntries(L.map((id, i) => [id, FK[(i + o) % FK.length]])); g.lv = L.length <= 4 ? 2 : 1; return g; },
    over(T, g, r) { if (g.A) { const w = 1 - sideOf(g, r[0].id); return beat(T, g, [w, 1 - w], "整隊先被炸光", { tab: human(g, r), by: r.some(x => x.hp && sideOf(g, x.id) === w) ? "timeout" : "blast" }); } const lose = r.length > 1 ? [r[r.length - 1].id] : []; T.drink(lose, 1, "最早被炸出局"); T.win([r[0].id]); T.end({ lose, tab: r }); },
  }),
  seat: versus({
    n: "搶板凳", wide: 1, d: "左手走，音樂停就搶空凳，出局還能衝去嚇對手。", mins: 1, live: "seat",
    lead: 3,
    how: ["左手走，右手衝去撞人。", "音樂停就搶凳，避開歪凳。", "單打最早出局、分隊先全滅的各喝一口。",
      "貼膠帶的歪凳會摔，沒坐到扣一命。", "連電腦算，三人以下兩命，否則一命。", "出局變鬼，音樂停補衝刺去嚇人。", "最早出局的一起喝，全桌平手免喝。", "分隊先全滅的喝，超時比剩幾人。", "再比剩幾命、坐幾次，少的整隊喝。", "兩隊都一樣就免喝。"],
    tm: [0, "rand", "pick"], o: SOLO4, fill: 1,
    start(T, prev) { const t = T.split(), g = fill(T, { ph: "count", map: prev.map === undefined ? T.rnd(MAPS.length) : (prev.map + 1) % MAPS.length, order: T.shuf(T.ids), seed: T.rnd(1e9), due: T.now() + 3400, ...t }), L = [...g.order, ...Object.keys(g.cpu || {})], o = T.rnd(FK.length); g.fs = Object.fromEntries(L.map((id, i) => [id, FK[(i + o) % FK.length]])); g.lv = L.length <= 3 ? 2 : 1; return g; },
    over(T, g, r) { if (g.A) { const w = 1 - sideOf(g, r[0].id), S = [0, 1].map(k => { const q = r.filter(x => sideOf(g, x.id) === k && x.rd === 99); return [q.length, q.reduce((n, x) => n + x.hp, 0), q.reduce((n, x) => n + (x.sits || 0), 0)]; }), k = S[0][0] && S[1][0] ? [0, 1, 2].find(i => S[0][i] !== S[1][i]) ?? 0 : -1; const by = k < 0 ? "last" : S[0][k] === S[1][k] ? "tie" : ["alive", "hp", "sits"][k];
      return beat(T, g, k < 0 ? [w, 1 - w] : [S[0][k], S[1][k]], k < 0 ? "整隊先沒位子" : ["剩的人比較少", "剩的命比較少", "坐下的次數比較少"][k], { tab: human(g, r), by }); } const lo = Math.min(...r.map(x => x.rd)), hi = Math.max(...r.map(x => x.rd)), lose = lo === hi ? [] : r.filter(x => x.rd === lo).map(x => x.id); if (lose.length) { T.drink(lose, 1, "最早搶不到位子出局"); T.win([r[0].id]); } T.end({ lose, tab: r }); },
  }),
  snake: versus({
    n: "酒蟲大戰", wide: 1, d: "拖著吃酒滴，別撞鍋邊和別人的身體。", mins: 1, live: "snake",
    lead: 3,
    how: ["拖著酒蟲吃酒滴變長。", "頭撞別蟲的身體或鍋邊就出局。", "單打最早出局、分隊先全滅的各喝一口。",
      "鍋會縮，原地繞太久會冒滾泡。", "連電腦滿三隻，前十五秒能復活。", "最早出局喝，同時出局看誰分數低。", "並列墊底一起喝，全桌平手免喝。", "分隊先全滅的喝，同時全滅免喝。", "七十五秒到還活著就比分數。"],
    tm: [0, "rand", "pick"], o: SOLO4, fill: 1,
    start(T) { return fill(T, { ph: "count", order: T.shuf(T.ids), seed: T.rnd(1e9), due: T.now() + 3400, ...T.split() }); },
    over(T, g, r) { if (g.A) { const w = 1 - sideOf(g, r[0].id); const z = [0, 1].map(k => Math.max(-1, ...r.filter(x => sideOf(g, x.id) === k).map(x => x.z))); return beat(T, g, r.every(x => x.z >= 0) && z[0] === z[1] ? [0, 0] : [w, 1 - w], "整隊先被清光", { tab: human(g, r) }); } /* 同一刻出局、分數又一樣，就一起算 */ const same = q => r.filter(x => x.z === q.z && x.n === q.n).map(x => x.id), last = same(r[r.length - 1]), lose = last.length === r.length ? [] : last; T.drink(lose, 1, "最早出局"); if (lose.length) T.win(same(r[0])); T.end({ lose, tab: r }); },
  }),
  run: arcade("run", {
    n: "醉步回家", wide: 1, d: "點一下跳過路障，連線還能幫朋友。", mins: 1, limit: 95000, unit: "公尺", top: s => 30 + s * 12.6, why: "跑得最短",
    online: ["連線出局後，點對手頭像丟抹布。"],
    lead: 3,
    how: ["點畫面跳過路障，空中能再跳一次。", "跑得越遠越好，分隊比平均。", "墊底各喝一口。",
      "單跳過關落地，能存一次第三跳。", "自己存的這局只能用一次。", "跑得最短的喝，並列一起喝。", "大家一樣就免喝。", "分隊平均低的喝，平手免喝。"],
  }, 5000, T => 60 + T.rnd(260)),
  rush: arcade("rush", {
    n: "手忙腳亂", tv: 1, d: "照口令動手，連線跟上家一起過關多三分。", mins: 2, limit: 78000, bot: rushBot, unit: "分", why: "分數最低",
    lead: 3,
    how: ["看口令開瓶、打蚊子或倒酒。", "喊別碰就別按，過關越快分越高。", "墊底各喝一口，分隊比平均。",
      "共十五關，過關十分。", "越快再加越多，最多加十分。", "失手後下一關過了，多拿五分。", "最後三關雙倍，補的五分不加倍。", "最低分喝，並列一起喝。", "大家一樣就免喝。", "分隊平均低的喝，平手免喝。"],
  }, 360),
  roach: arcade("roach", {
    n: "打蟑螂", d: "快拍，連線漏打會跑去找朋友。", mins: 1, limit: 32000, unit: "分", why: "分數最低",
    online: ["金圈是朋友漏打的蟑螂。"],
    lead: 3,
    how: ["看到蟑螂就點，二十秒拚高分。", "打到貓扣兩分，連擊歸零。", "墊底各喝一口，分隊比平均。",
      "一隻一分，金色三分。", "每連打五隻加兩分，點空就斷。", "打中金色，能保一次點空不斷。", "最低分喝，並列一起喝。", "大家一樣就免喝。", "分隊平均低的喝，平手免喝。"],
  }, 200, T => 10 + T.rnd(22)),
  catch: arcade("catch", {
    n: "接毛豆", d: "拖盤接毛豆，連線漏接換朋友救。", mins: 1, limit: 42000, unit: "分", why: "分數最低",
    online: ["每連續接住十個，就自動送辣椒。", "優先送高分對手，剛中招的先跳過。"],
    lead: 3,
    how: ["左右拖盤接毛豆和蝦，玩三十秒。", "避開辣椒，會扣分又斷連擊。", "墊底各喝一口，分隊比平均。",
      "毛豆一分，鹹酥蝦五分。", "每連接五個多一倍，最多五倍。", "漏接豆或蝦，連擊歸零。", "第一隻蝦能擋一次辣椒。", "沒擋住扣三分，連擊歸零。", "最低分喝，並列一起喝。", "大家一樣就免喝。", "分隊平均低的喝，平手免喝。"], lc: "一支手機輪流接，不會送辣椒。",
  }, 600, T => 20 + T.rnd(50)),
  stack: arcade("stack", {
    n: "疊蒸籠", d: "對齊點一下，連線每兩層幫朋友補籠。", mins: 1, limit: 95000, unit: "層", why: "疊最矮",
    online: ["連線出局後，點對手頭像丟抹布。"],
    lead: 3,
    how: ["對齊就點，放下蒸籠。", "超出去的會掉，下一籠變小。", "疊最矮的各喝一口，分隊比平均。",
      "連續完美三次起，籠子會變寬。", "完美對齊，這局能救一次落空。", "沒救到就結束，救到能重放。", "疊最矮的喝，並列一起喝。", "大家一樣就免喝。", "分隊平均低的喝，平手免喝。"],
  }, 200, T => 5 + T.rnd(14)),
  bang: arcade("bang", {
    n: "敲碗", d: "食物碰圈就敲，連線跟朋友接首尾拍。", mins: 1, limit: BANG_LIMIT, unit: "分", why: "分數最低", bot: bangBot,
    online: ["連線時由房主的手機放歌。"],
    lead: 3,
    how: ["食物碰圈時，敲那格的碗。", "越準分越高，連敲還能加倍。", "墊底各喝一口，分隊比平均。",
      "敲準三分，差一點一分。", "每連敲十下多一倍，最多四倍。", "斷拍後下一拍敲出完美，接回連擊。", "最後一小節狂敲，每下加一分。", "每秒最多算十六下。", "最低分喝，並列一起喝。", "大家一樣就免喝。", "分隊平均低的喝，平手免喝。"],
  }, BANG_CAP),
  tray: arcade("tray", {
    n: "端酒不灑", d: "傾斜手機守住盤心，連線幫朋友擋撞。", mins: 1, limit: TRAY_LIMIT * 1000 + 2000, unit: "元", top: s => 10 + s * CUPS.length, why: "小費最少", fmt: n => n + " 元",
    online: ["連線出局後，點對手頭像丟抹布。"],
    lead: 3,
    how: ["輕斜手機或用手拖，讓杯子回中間。", "杯子留越久，小費越多。", "小費最少的各喝一口，分隊比平均。",
      "電腦按方向鍵。", "杯子順箭頭滑，滑出去就少一杯。", "最多五杯，每杯每秒一元。", "掉到剩一杯，守金圈每秒兩元。", `撐滿 ${TRAY_LIMIT} 秒或全掉光就結算。`, "小費最少的喝，並列一起喝。", "大家一樣就免喝。", "分隊平均低的喝，平手免喝。"], bot: trayBot,
  }, TRAY_LIMIT * CUPS.length),
  order: arcade("order", {
    n: "老闆點菜", d: "照順序點菜，連線幫朋友亮下一道。", mins: 2, limit: ORDER_LIMIT * 1000 + 2000, unit: "道", why: "點對最少",
    fmt: n => n + " 道", bot: orderBot,
    online: ["連線出局後，點對手頭像丟抹布。"],
    lead: 3,
    how: ["等老闆報完菜，照順序點。", "點錯或超時扣命，比誰點對最多。", "墊底各喝一口，分隊比平均。",
      "兩道起，每輪多報一道。", "每三輪換位置，劃掉的別點。", "喊倒著點，就從最後一道點回來。", "點錯或超時扣一命，兩命用完出局。", "剩一命時，下輪起全對能補一命。", `每局只能補一次，最多玩 ${ORDER_LIMIT / 60} 分鐘。`, "點對最少的喝，並列一起喝。", "大家一樣就免喝。", "分隊平均低的喝，平手免喝。"],
  }, 600),
  react: {
    n: "搶杯", f: "arcade", min: 2, phones: 1, mins: 2, clip: 1, d: "翻到符合口令的牌就拍，拍錯會扣分。",
    lead: 3,
    how: ["看到符合口令的牌就拍，越快越好。", "拍錯扣兩分，這回合不能再拍。", "末輪加扣都加倍，墊底各喝一口。",
      "前三名依序拿三分、兩分、一分。", "同時拍的同名次，後面照人數排。", "三秒內沒拍就沒分。", "共五回合，末回合加分扣分都加倍。", "總分最低喝，同分比總反應時間。", "拍錯或沒拍，這回合算三秒。", "慢的喝，並列墊底一起喝。", "全桌分數和時間都一樣就免喝。"],
    start(T) { const R = RX.plan(T); return { ph: "rule", ids: [...T.ids], R, i: 0, k: R[0], pt: {}, ms: {}, bad: {}, due: T.now() + RX.SHOWR }; },
    hide(g) { delete g.R; delete g.seq; delete g.yes; },
    tick(T, g) {
      if (!g.R) return T.begin("react"); // 更新前開到一半的局，重開
      if (g.ph === "rule") { const [seq, yes] = RX.deal(T, g.k); T.go({ ph: "wait", seq, yes, step: 0, card: null, v: {}, due: T.now() + 900 + T.rnd(1100) }); }
      else if (g.ph === "wait") { if (g.step < g.seq.length) { g.card = g.seq[g.step++]; g.due = T.now() + (g.k === "gan" ? 1000 : 1150) + T.rnd(1000); } else T.go({ ph: "hit", card: g.yes, v: g.v, due: T.now() + RX.HITW + 500 }); }
      else if (g.ph === "hit") { this.need(T, g).forEach(i => g.v[i] ??= RX.HITW); }
      else if (g.ph === "res") { if (g.i + 1 < RX.ROUNDS) T.go({ ph: "rule", i: g.i + 1, k: g.R[g.i + 1], card: null, v: {}, due: T.now() + RX.SHOWR }); else this.fin(T, g); }
    },
    need: (T, g) => g.R && (g.ph === "hit" || g.ph === "wait") ? g.ids.filter(i => T.on(i)) : null,
    act(T, g, p, a, x) { if (a !== "slap" || !g.R || p in g.v || !g.ids.includes(p) || g.ph !== "hit" && g.ph !== "wait") return; g.v[p] = g.ph === "wait" || x < 0 ? -1 : Math.max(100, Math.min(RX.HITW, Math.round(+x) || RX.HITW)); },
    open(T, g) {
      const v = {}; g.ids.forEach(i => { if (T.on(i) || i in g.v) v[i] = g.v[i] ?? RX.HITW; }); /* 拍過才走的照算，回來不能洗掉 */ const add = RX.score(v), x = g.i === RX.ROUNDS - 1 ? 2 : 1;
      for (const i in v) { add[i] *= x; g.pt[i] = (g.pt[i] || 0) + add[i]; g.ms[i] = (g.ms[i] || 0) + (v[i] < 0 ? RX.HITW : v[i]); if (v[i] < 0) g.bad[i] = (g.bad[i] || 0) + 1; if (g.k === "gan" && v[i] > 0 && v[i] < RX.HITW) T.best(i, "react", v[i], true); }
      T.go({ ph: "res", card: g.yes, previous: g.rv, rv: v, add, v: {}, due: T.now() + RX.RESW });
    },
    // 同分比總秒數，再一樣就一起喝
    fin(T, g) { const L = g.ids.filter(i => T.on(i) && i in g.pt && !g.cut?.[i]), key = i => g.pt[i] * 1e6 - g.ms[i], m = L.map(key), lo = Math.min(...m), hi = Math.max(...m), lose = lo === hi ? [] : L.filter(i => key(i) === lo); if (lose.length) { T.drink(lose, 1, "搶杯分數最低"); T.win(L.filter(i => key(i) === hi)); } T.end({ lose, top: L.sort((a, b) => key(b) - key(a)).map(i => [i, g.pt[i]]) }); },
    gone() {},
    bot(T, g, id) {
      const chase = g.rv && RX.chase(g.rv, id);
      if (g.ph === "wait" && g.step > 0 && T.rnd(100) < (chase ? 7 : 5)) return ["slap", -1, 350];
      if (g.ph !== "hit") return null;
      const n = (g.k === "gan" ? 270 : 440) + T.rnd(480) - (chase ? 40 : 0);
      return ["slap", n, n];
    },
  },
  shout: versus({
    n: "喊菜", d: "喊出單上的指令，聽到有人喊你檯上的開關就按。", mins: 2, live: "shout",
    lead: 3,
    how: ["喊單，聽到自己的開關就按。", "合力漏最多的喝，火氣滿全桌喝。", "分隊平均出菜少的喝，每人一口。",
      "單子逾時，拿單和顧檯的都算漏單。", "起火就一起狂點，五秒內滅火。", "撐滿七十五秒，漏最多單的一起喝。", "沒漏單就免喝。", "四人起能分隊，每隊至少兩人。", "分隊火氣滿，按在場人數扣菜數。", "平均出菜少的整隊喝，平手免喝。"],
    tm: [0, 0, "rand", "pick"], o: ["一般", "尖峰時段", "隨機分隊", "自己選隊"], oh: ["", "客人比較沒耐心，每張單的時間少三成。"],
    start(T) { let s = T.split(); if (s && !T.S.cup && [s.A, s.B].some(l => l.length < 2)) { const o = T.shuf(T.ids), h = o.length >> 1; s = { A: o.slice(0, h), B: o.slice(h) }; } const order = s ? [...s.A, ...s.B] : [...T.ids]; return { ph: "count", seed: T.rnd(1e9), ...s, order, hard: T.opt === 1 ? 1 : 0, pan: SH.panels(order, a => T.shuf(a)), due: T.now() + 3400 }; },
    over(T, g, r) {
      const has = i => T.P(i), late = i => r.tab[i]?.[1] || 0; let lose = [], bad = [], winner = null, hi = 0;
      if (g.A) { winner = r.win === 2 ? null : r.win; lose = winner === null ? [] : (winner ? g.A : g.B).filter(has); T.drink(lose, 1, "出菜比較慢"); if (winner !== null) T.win(winner ? g.B : g.A); }
      else { const m = Math.max(0, ...g.order.map(late)); bad = m ? g.order.filter(i => has(i) && late(i) === m) : []; if (r.win < 0) { lose = g.order.filter(has); T.drink(lose, 1, "廚房炸了"); } else { lose = bad; T.drink(lose, 1, "拖最多單"); T.win(g.order.filter(i => !bad.includes(i))); } const H = T.S.hi ??= {}, k = "shout" + (g.hard ? 1 : 0) + "_" + g.order.length; hi = H[k] || 0; if (r.win > 0 && r.sc[0] > hi) H[k] = r.sc[0]; }
      T.end({ lose, bad, winner, win: r.win, quit: r.left, sc: r.sc, miss: r.miss, hi, tab: r.tab, pan: undefined });
    },
  }),
  tug: versus({
    n: "拔河", wide: 1, d: "跟著鼓聲一起拉，輸的整隊掉進麻辣鍋。", mins: 1, live: "tug",
    lead: 3,
    how: ["圈縮到鼓邊就點，點歪會退。", "拉到底穩住就贏。", "輸隊各喝一口，平手免喝。",
      "每拍只能點一次，點歪反而退。", "鼓上寫雙倍，拉中就有兩倍力。", "隨機或自己選隊，力道按人數平均。", "兩隊人數一樣，全隊同拍中有加成。", "還沒分勝負，十八拍後狂點五秒。"],
    tm: ["rand", "pick"], o: ["隨機分隊", "自己選隊"],
    start(T, prev = {}) { return { ph: "count", boost: prev.boost === undefined ? T.rnd(3) : (prev.boost + 1) % 3, seed: T.rnd(1e9), ...T.split(), due: T.now() + 4200 }; },
    over(T, g, r) { const w = r.pos === 0 ? null : +(r.pos > 0), lose = w === null ? [] : (w ? g.A : g.B).filter(i => T.P(i)); T.drink(lose, 1, "掉進麻辣鍋"); if (w !== null) T.win(w ? g.B : g.A); T.end({ lose, winner: w, pos: r.pos, taps: r.taps }); },
  }),
  timer: {
    n: "憋八秒", f: "arcade", min: 2, mins: 2, d: "點一下開始默數，到指定秒數再點停，連線先停能喊假秒數。",
    localHow: ["點一下默數，到目標秒數再點停。", "只比一回合，差最多的各喝一口。", "可賭準度，賭輸另加一口。",
      "開始前可賭差不到 0.30 秒。", "平手也算賭注。", "賭中免喝，剩下最差的各兩口。", "沒人賭中又全平，就不罰墊底。"],
    lead: 3,
    how: ["點一下默數，到目標秒數再點停。", "末輪按住再放，誤差加倍。", "累計差最多的各喝一口。",
      "每輪四十五秒，沒按停算零秒。", "第一回合兩秒後藏起計時。", "連線先停能喊假秒數鬧人。", "第二回合別信假時鐘。", "第三回合按住再放，誤差加倍。", "末輪可賭差不到 0.30 秒。", "賭中免喝，剩下最差的各兩口。", "沒人賭中又全平，就不罰墊底。", "賭輸另加一口，平手也算。"], lc: "一支手機只比一回合，可以先賭，不能喊假秒數。",
    // rd＝第幾回合、sum＝每個人累計的誤差（百分之一秒）
    start(T) { return { ph: "play", rd: 0, rs: T.local ? 1 : 3, sum: {}, ids: T.ids, goal: 500 + T.rnd(700), due: T.local ? 0 : T.now() + 45000 }; }, need: (T, g) => g.ph === "play" ? g.ids.filter(i => T.on(i)) : null,
    tick(T, g) { if (g.ph === "show") return T.go({ ph: "play", rd: g.rd + 1, v: {}, calls: {}, goal: (g.rd ? 400 : 500) + T.rnd(g.rd ? 500 : 700), due: T.now() + 45000 }); g.ids.filter(i => T.on(i)).forEach(i => g.v[i] ??= 0); this.open(T, g); },
    act(T, g, p, a, x) {
      if (a === "heckle" && !T.local && g.ph === "play" && g.ids.includes(p) && p in g.v && !g.calls?.[p]) {
        (g.calls ||= {})[p] = 1 + T.rnd(9);
        return;
      }
      if (a === "dare" && g.ph === "play" && (g.rd || 0) + 1 >= (g.rs || 1) && g.ids.includes(p) && !(p in g.v)) g.dr = { ...g.dr, [p]: x === 1 ? 1 : 0 }; if (a === "score" && g.ph === "play" && g.ids.includes(p) && !(p in g.v)) g.v[p] = Math.max(0, Math.min(6000, Math.round(+x) || 0)); },
    open(T, g) {
      if (g.ph !== "play") return; g.rs ??= 1; g.rd ??= 0; g.sum ??= {}; const k = g.rd === 2 ? 2 : 1, e = Object.entries(g.v).map(([i, x]) => [i, x, Math.abs(x - g.goal) * k]).sort((a, b) => a[2] - b[2]); if (!e.length) return;
      // 中途沒按到的人，那回合算差最多，不會因為躲掉就贏
      const top = e[e.length - 1][2], sum = {}; /* 離席的也照算，回來才不會洗掉前面的誤差 */ for (const i of g.ids) sum[i] = (g.sum[i] || 0) + (e.find(r => r[0] === i)?.[2] ?? top);
      if (g.rd + 1 < g.rs) return T.go({ ph: "show", v: {}, sum, tab: e, due: T.now() + 4000 });
      const R = Object.entries(sum).filter(r => T.on(r[0]) || r[0] in g.v && T.P(r[0])).sort((a, b) => a[1] - b[1]), lo = R[0]?.[1] ?? 0, dr = Object.keys(g.dr || {}).filter(i => g.dr[i] && T.P(i)), hit = dr.filter(i => (e.find(r => r[0] === i)?.[2] ?? 9999) / k < 30), flop = dr.filter(i => !hit.includes(i));
      // 賭中的人免喝，所以墊底要從剩下的人裡面找
      const Z = R.filter(r => !hit.includes(r[0])), m = Z.length ? Z[Z.length - 1][1] : lo, worst = m === lo && !hit.length ? [] : Z.filter(r => r[1] === m).map(r => r[0]), ns = {}; worst.forEach(i => ns[i] = hit.length ? 2 : 1); flop.forEach(i => ns[i] = (ns[i] || 0) + 1); const lose = Object.keys(ns); if (lose.length) T.pour(ns, flop.length && !worst.length ? "話說太滿" : hit.length ? "有人賭中了" : "誤差最多"); T.win([...new Set([...R.filter(r => r[1] === lo).map(r => r[0]), ...hit])].filter(i => !(i in ns))); T.end({ lose, ns, n: Math.max(1, ...Object.values(ns)), hit, flop, sum, tab: e, fin: R, ...(T.S.cup?.ph === "play" && T.S.cup.mode === "duel" ? { winner: (([a, b]) => sum[a] === sum[b] ? null : sum[a] < sum[b] ? 0 : 1)(T.S.cup.pair) } : {}) });
    },
    gone(T, g, id) { if (g.dr && !(id in g.v)) delete g.dr[id]; },
    bk: (g, id) => g.calls?.[id] ? 2 : g.dr && id in g.dr ? 1 : 0,
    bot(T, g, id) {
      if (g.ph !== "play" || !g.ids.includes(id)) return null;
      if (id in g.v) return !g.calls?.[id] && T.rnd(3) === 0 ? ["heckle", null, 350 + T.rnd(600)] : null;
      if ((g.rd || 0) + 1 >= (g.rs || 1) && !(id in (g.dr || {}))) return ["dare", T.rnd(100) < 28 ? 1 : 0, 700 + T.rnd(1500)];
      const time = g.goal - 130 + T.rnd(260);
      return ["score", time, time * 10 + T.rnd(900)];
    },
  },

  // ───── 拚輸贏 ─────
  liar: {
    n: "吹牛骰", f: "wit", min: 2, mins: 4, d: "看自己的骰子，輪流猜全桌有幾顆同點數的骰子。不信就抓。",
    lead: 3,
    how: ["看五顆骰子，輪流喊全桌有幾顆同點。", "不信就按抓，夠數抓的人輸。", "不夠喊的人輸，輸家喝一口。",
      "猜全桌有幾顆同點，例如八個六。", "加顆數，或同顆數喊更大的點。", "一點最大，萬用局可當任意點。", "喊過幾個一，這局一點就不萬用。", "下局由輸家先喊。"],
    o: ["一點萬用", "一點不萬用"], oh: ["一點可以當任何點數。只要有人喊過「幾個一」，這局的一點就只算一點。", "一點就只是一點，喊的時候要保守一點。"],
    start(T, prev) { const ids = T.ids; return { ph: "bid", ids, d: Object.fromEntries(ids.map(i => [i, roll(T, 5)])), t: ids.includes(prev.loser) ? prev.loser : T.any, bid: null, log: [], wild: T.opt === 0, k: T.rnd(1e9) }; },
    hide(g, id) { g.d = g.d[id] ? { [id]: g.d[id] } : {}; },
    act(T, g, p, a, x) {
      if (a === "bid" && p === g.t && Array.isArray(x)) { const [n, f] = x.map(Number); if (bidOk(g, n, f)) { if (f === 1) g.wild = false; T.go({ bid: [n, f, p], log: [...g.log, [p, n, f]].slice(-6), t: T.next(p, g.ids) }); } }
      if (a === "catch" && g.bid && p !== g.bid[2] && g.ids.includes(p)) {
        const [n, f, by] = g.bid, c = Object.values(g.d).flat().filter(z => z === f || g.wild && z === 1).length, loser = c >= n ? p : by, w = loser === p ? by : p;
        T.drink([loser], 1, loser === p ? "抓錯人" : "吹破牛皮"); T.win([w]); const q = T.P(w); if (q) q.b.bluff = (q.b.bluff || 0) + 1; T.end({ by: p, n: c, lose: [loser], loser });
      }
    },
    gone(T, g, id, nx) { if (g.t === id) g.t = nx; /* 場上的骰子變少，喊過的數字就不準了，重新喊 */ g.bid = null; g.wild = T.opt === 0; g.ids = g.ids.filter(i => i !== id); delete g.d[id]; if (g.ids.length < 2) T.begin("liar"); },
    bot(T, g, id) {
      const mine = g.d[id]; if (!mine || g.t !== id) return null; const tot = g.ids.length * 5, est = f => mine.filter(z => z === f || g.wild && z === 1).length + (tot - 5) * (g.wild && f !== 1 ? 1 / 3 : 1 / 6);
      if (g.bid && g.bid[0] > est(g.bid[1]) + .8 + T.rnd(10) / 10) return ["catch", null, 1800 + T.rnd(1800)];
      const o = []; const b = g.bid?.[0] || Math.max(1, g.ids.length - 1); for (let n = b; n <= b + 1; n++) for (let f = 1; f <= 6; f++) if (bidOk(g, n, f)) o.push([est(f) - n + T.rnd(8) / 10, n, f]); o.sort((a, b) => b[0] - a[0]);
      return o.length ? ["bid", [o[0][1], o[0][2]], 1800 + T.rnd(2200)] : ["catch", null, 2000];
    },
  },
  bowl: {
    n: "十八啦", f: "wit", min: 2, mins: 2, d: "擲四顆骰子湊一對，比另外兩顆的總點數。", openV: 1,
    lead: 3,
    how: ["擲四顆湊一對，比另兩顆的和。", "最低各喝一口，每次不服加一口。", "墊底又是三點叫 BG，再加一口。",
      "沒對或三顆同點，會自動重擲。", "兩對取大對，十二點叫十八啦。", "四顆全同叫一色，比點數還大。", "不服可重擲兩次，算最後一次。", "全桌平手免喝。", "獨自墊底可改挑人撞碗重擲。", "只算這把，小的兩口，平手各一口。"],
    // c＝每個人現在碗裡的骰子、k＝不服了幾次、v＝已經認了
    start(T) { return { ph: "roll", ids: T.ids, last: null, c: {}, k: {} }; }, need: (T, g) => g.ph === "roll" ? g.ids.filter(i => T.on(i)) : null,
    act(T, g, p, a, x) {
      if (a === "boot" && g.ph === "boot" && p === g.t) { if (x === 0) return this.fin(T, g); if (x === p || !g.ids.includes(x) || !T.on(x) || !g.c[x]) return; const one = () => { let d; do d = roll(T, 4); while (!sibala(d)); return d; }; /* 自己先擲，再換對方 */ return T.go({ ph: "boom", t: null, c: { ...g.c, [p]: one() }, last: p, step: (g.step || 0) + 1, bt: [p, x], nx: one(), endAt: 0, due: T.now() + 3000 }); }
      if (g.ph !== "roll" || !g.ids.includes(p) || p in g.v) return; g.c ??= {}; g.k ??= {}; const had = g.c[p];
      if (a === "keep" && had) { g.v[p] = had; return; }
      if (a !== "roll" || had && (g.k[p] || 0) >= 2) return; if (had) g.k = { ...g.k, [p]: (g.k[p] || 0) + 1 };
      let d; do d = roll(T, 4); while (!sibala(d)); g.c = { ...g.c, [p]: d }; g.last = p; g.step = (g.step || 0) + 1; if (g.k[p] >= 2) g.v[p] = d;
    },
    // 等不到人擲，就幫他擲一次；擲過沒收的，就算他收
    fillIn(T, g) { for (const i of this.need(T, g)) if (!(i in g.v)) { if (!g.c?.[i]) this.act(T, g, i, "roll"); if (g.c?.[i]) g.v[i] = g.c[i]; } },
    // 只有一個人最小：給他一次踢碗的機會
    open(T, g) { if (g.ph !== "roll") return; const c = { ...g.c, ...g.v }, k = Object.keys(c), s = i => sibala(c[i])[0], m = Math.min(...k.map(s)), L = k.filter(i => s(i) === m); if (L.length === 1 && k.length > 1 && T.on(L[0]) && k.some(i => i !== L[0] && T.on(i))) return T.go({ ph: "boot", c, t: L[0], v: {}, endAt: T.local ? 0 : T.now() + 15000, due: T.local ? 0 : T.now() + 15700 }); g.c = c; this.fin(T, g); },
    hide(g) { delete g.nx; },
    fin(T, g) {
      const c = g.c, k = Object.keys(c).filter(i => T.P(i)), s = i => sibala(c[i])[0], x = Math.max(...k.map(s)), bt = g.bt; let lose, ns, why;
      /* 撞到一半有人走了，還是只看這兩個碗，別人不用幫他喝 */ if (bt) { const [a, b] = bt, tie = s(a) === s(b); lose = tie ? bt : [s(a) < s(b) ? a : b]; ns = Object.fromEntries(lose.map(i => [i, tie ? 1 : 2])); lose = lose.filter(i => T.P(i)); why = tie ? "兩個碗一起破" : lose[0] === a ? "撞碗撞輸了" : "碗被撞翻了"; }
      else { const m = Math.min(...k.map(s)); lose = m === x ? [] : k.filter(i => s(i) === m); ns = Object.fromEntries(lose.map(i => [i, 1 + (m === 3 ? 1 : 0) + (g.k?.[i] || 0)])); why = m === 3 ? "擲出 BG" : lose.some(i => g.k?.[i]) ? "不服還是最小" : "點數最小"; }
      const n = Math.max(0, ...Object.values(ns)); if (lose.length) { T.pour(ns, why); T.win(k.filter(i => s(i) === x && !lose.includes(i))); } T.end({ lose, n, ns, v: c, nx: null });
    },
    tick(T, g) { if (g.ph === "boom" && g.nx) return T.go({ ph: "boom", c: { ...g.c, [g.bt[1]]: g.nx }, last: g.bt[1], step: g.step + 1, nx: null, due: T.now() + 3000 }); if (g.ph !== "roll") this.fin(T, g); },
    gone(T, g, id) { if (g.ph === "boot" && id === g.t) this.fin(T, g); },
    bot: (T, g, id) => g.ph === "boot" ? id !== g.t ? null : ["boot", T.rnd(10) < 7 ? T.pick(g.ids.filter(i => i !== id && T.on(i) && g.c[i])) || 0 : 0, 2600] : g.ph !== "roll" || id in g.v ? null : !g.c?.[id] ? ["roll", null, 900 + T.rnd(1800)] : sibala(g.c[id])[0] <= 6 - 2 * (g.k[id] || 0) ? ["roll", null, 2200 + T.rnd(1500)] : ["keep", null, 1500 + T.rnd(1200)],
  },
  gate: {
    n: "射龍門", f: "wit", min: 2, mins: 3, d: "翻兩張牌當門柱，大家押第三張會不會落在中間。",
    localHow: ["押一到三口，牌在兩柱間就進。", "進了點人喝。", "沒進自己喝。", "照押的量，撞柱加倍，最多四口。",
      "兩張牌當門柱，不射喝一口。", "翻第三張，輸家照押的量喝。"],
    lead: 4,
    how: ["押一到三口，牌在兩柱間就進。", "進了點不信的人喝。", "沒進射手和挺他的人照押的喝。", "撞柱加倍，最多四口。",
      "兩張牌當門柱，不射喝一口。", "翻第三張，輸家照押的量喝。", "連線選挺他或不信，沒選算不信。", "全挺又射進，大家免喝。", "主動選邊，少數押對拿兩勝。", "至少三人選邊，只有你押對。", "換你點一個押錯的喝兩口。", "其他押錯免喝，射手失手照算。"], lc: "一支手機不用選邊，射進了隨便挑一個人喝。",
    start(T, prev) { let a, b; do { a = T.rnd(52); b = T.rnd(52); } while (Math.abs(a % 13 - b % 13) < 2); if (a % 13 > b % 13) [a, b] = [b, a]; return { ph: "bet", a, b, c: null, t: T.spotlight(prev), bet: 0 }; },
    // v 記誰選好了：射的人是 1，其他人 y 是挺他、n 是不信。開牌前別人看不到你選哪邊
    need: (T, g) => T.local || g.ph !== "bet" ? null : T.ids,
    act(T, g, p, a, x) {
      if (a === "stand" && g.ph === "bet" && !T.local && p !== g.t && (x === "y" || x === "n")) { g.v[p] = x; return; }
      if (a === "give" && g.ph === "give" && g.lone && p === g.lone && g.ok.includes(x)) { T.drink([x], 2, "被看穿的人點名"); return T.end({ lose: g.out === "in" ? [x] : [g.t, x], hot: x, ns: g.out === "in" ? { [x]: 2 } : { [g.t]: g.n, [x]: 2 }, n: Math.max(g.n || 0, 2) }); }
      if (p !== g.t || g.lone) return; if (g.ph === "give" && !this.who(T, g).length) return T.end({ lose: [] });
      if (a === "fold" && g.ph === "bet" && !g.bet) { T.drink([p], 1, "不敢射"); T.end({ out: "fold", lose: [p] }); }
      if (a === "shoot" && g.ph === "bet" && !g.bet && [1, 2, 3].includes(+x)) { g.bet = +x; g.v[p] = 1; if (T.local) return this.open(T, g); g.endAt = T.now() + 10000; g.due = g.endAt + 400; }
      if (a === "give" && g.ph === "give" && this.who(T, g).includes(x)) { T.drink([x], g.bet, "被指定"); T.end({ lose: [x] }); }
    },
    // 等太久：還沒決定射不射的，當作不敢射
    fillIn(T, g) { if (!g.bet) this.act(T, g, g.t, "fold"); },
    // 射進之後可以指定誰：有人不信就只能挑不信的，大家都挺他就隨便挑
    who(T, g) { const no = T.ids.filter(i => i !== g.t && g.side?.[i] === "n"); return no.length || !T.local && g.side ? no : T.ids.filter(i => i !== g.t); },
    open(T, g) {
      if (!g.bet) return; g.chose = Object.keys(g.v); /* 沒選邊的人算不信，不能靠裝睡躲掉 */ if (!T.local) T.ids.forEach(i => { if (i !== g.t) g.v[i] ??= "n"; }); let c; do c = T.rnd(52); while (c === g.a || c === g.b); const v = c % 13, lo = g.a % 13, hi = g.b % 13;
      T.go({ ph: "flip", c, side: Object.fromEntries(Object.entries(g.v).filter(([i, x]) => i !== g.t && (x === "y" || x === "n"))), v: {}, endAt: 0, out: v > lo && v < hi ? "in" : v === lo || v === hi ? "post" : "miss", due: T.now() + 2500 });
    },
    tick(T, g) {
      if (g.ph === "bet") return this.open(T, g); if (!T.on(g.t)) return T.begin("gate", { t: g.t });
      const y = Object.keys(g.side).filter(i => g.side[i] === "y" && T.on(i)), n = Object.keys(g.side).filter(i => g.side[i] === "n" && T.on(i));
      const solo = y.length + n.length > 2 && (g.out === "in" ? y : n).length === 1 ? (g.out === "in" ? y : n)[0] : null;
      const right = g.out === "in" ? y : n;
      if (right.length && right.length * 2 < y.length + n.length) {
        g.double = right.filter(i => g.chose?.includes(i));
        T.win(g.double);
      }
      delete g.chose;
      if (g.out === "in") { T.win([g.t, ...y]); if (solo) return T.go({ ph: "give", lone: solo, ok: n }); const ok = this.who(T, g); if (!ok.length) return T.end({ lose: [] }); return T.go({ ph: "give", ok }); }
      const k = g.out === "post" ? Math.min(4, g.bet * 2) : g.bet; T.win(n); if (solo) { T.drink([g.t], k, g.out === "post" ? "撞到門柱" : "射歪了"); return T.go({ ph: "give", lone: solo, ok: y, n: T.S.light?.[g.t] || k }); } T.drink([g.t, ...y], k, g.out === "post" ? "撞到門柱" : "射歪了"); T.end({ lose: [g.t, ...y], n: k });
    },
    gone(T, g, id, nx) { delete g.v[id]; if (g.lone) { if (id === g.lone) return T.end({ lose: g.out === "in" ? [] : [g.t] }); g.ok = g.ok.filter(i => i !== id); if (!g.ok.length) T.end({ lose: g.out === "in" ? [] : [g.t] }); return; } if (id === g.t) return T.begin("gate", { t: id }); if (g.ph === "give") { g.ok = this.who(T, g); if (!g.ok.length) T.end({ lose: [] }); } },
    bot(T, g, id) { if (g.lone) return id === g.lone ? ["give", T.pick(g.ok), 2600] : null; if (id !== g.t) return g.ph === "bet" && !(id in g.v) ? ["stand", T.rnd(13) < g.b % 13 - g.a % 13 - 1 ? "y" : "n", 900 + T.rnd(2600)] : null; if (g.ph === "give") return ["give", T.pick(this.who(T, g)), 2600]; if (g.ph !== "bet" || g.bet) return null; const gap = g.b % 13 - g.a % 13 - 1; return gap < 3 ? ["fold", null, 3600] : ["shoot", gap > 8 ? 3 : gap > 5 ? 2 : 1, 3200]; },
  },
  spy: {
    n: "誰是臥底", f: "wit", min: 3, keep: 3, mins: 8, d: "輪流描述自己的詞，別說破，再投票找出臥底。",
    lead: 3,
    how: ["看詞輪流說提示，投票抓臥底。", "抓光就贏，臥底追平好人就贏。", "輸的那邊每人喝一口。",
      "也能打字，別用詞裡的字。", "七人起兩名臥底，其他桌一名。", "投票抓臥底，不能投自己。", "最高票出局，平票沒人出局。", "下輪場上票最高的三人再說。", "在場的人都能投，抓光臥底就贏。", "白板被抓能猜詞，猜中立刻贏。", "輸的那邊每人喝一口。"],
    o: ["詞很像", "臥底是白板"], oh: ["臥底拿到的詞跟大家很像，連他自己都不知道自己是臥底。", "臥底拿到白板，要假裝有詞。被抓到還能猜一次大家的詞，猜中就翻盤。"],
    start(T) { const ids = T.shuf(T.ids), w = T.shuf(T.draw("spy", C.PAIRS)), spy = T.shuf(ids).slice(0, ids.length >= 7 ? 2 : 1), md = T.opt === 1 ? 1 : 0; if (md && spy.includes(ids[0]) && T.rnd(4)) ids.push(ids.shift()); /* 白板第一個講最難裝，少排第一 */ return { ph: "word", md, w: [w[0], md ? "你是白板" : w[1]], ids, od: ids, i: 0, n: 1, out: [], spy, say: [], t: null, last: null }; },
    hide(g, id) { if (g.ids.includes(id)) g.word = g.spy.includes(id) ? g.w[1] : g.w[0]; delete g.w; g.lastSpy = g.last ? g.spy.includes(g.last) : null; g.ns = g.spy.length; delete g.spy; g.od ||= g.ids; g.say ||= []; }, // 更新前開到一半的局沒有這兩樣
    alive: (T, g) => g.ids.filter(i => !g.out.includes(i) && T.P(i)),
    need(T, g) { return g.ph === "vote" ? this.alive(T, g).filter(i => T.on(i)) : g.ph === "word" ? g.ids.filter(i => T.on(i)) : null; },
    // 輪流說。i 到底就是自由吵架，t 沒有人
    turn(T, g, i) { g.od ||= g.ids; g.say ||= []; g.n ||= 1; while (i < g.od.length && (!T.on(g.od[i]) || g.out.includes(g.od[i]))) i++; const on = i < g.od.length; T.go({ ph: "talk", i, t: on ? g.od[i] : null, v: {}, endAt: 0, due: 0, ...on && !T.local && clock(T, g.n > 1 ? 30 : 60) }); },
    kick(T, g, i, vt, left) { g.out.push(i); if (g.md && !left && g.spy.includes(i)) return T.go({ ph: "guess", t: i, last: i, vt, v: {}, ...clock(T, 40) }); this.settle(T, g, i, vt); },
    settle(T, g, i, vt) { let a = this.alive(T, g); const h = a.filter(x => T.on(x)); if (h.length && h.length < 3) a = h; /* 只剩兩個人在場會永遠平手，就用在場的人分勝負 */ const s = a.filter(x => g.spy.includes(x)).length, end = !s ? "civ" : s >= a.length - s ? "spy" : null; if (end) this.fin(T, g, end, { last: i, vt }); else T.go({ ph: "out", last: i, vt, t: null, v: {}, endAt: 0, due: 0 }); },
    fin(T, g, win, more) { const lose = g.ids.filter(x => g.spy.includes(x) === (win === "civ")); T.drink(lose, 1, win === "civ" ? "臥底被抓" : more.gs ? "被白板猜中" : "被臥底騙了"); T.win(g.ids.filter(x => !lose.includes(x))); if (win === "spy") g.spy.forEach(x => { const p = T.P(x); if (p) p.b.spy = (p.b.spy || 0) + 1; }); T.end({ win, lose, t: null, endAt: 0, ...more }); },
    tick(T, g) { if (g.ph === "talk" && g.t) this.turn(T, g, g.i + 1); else if (g.ph === "guess") this.settle(T, g, g.last, g.vt); else g.due = 0; },
    open(T, g) { if (g.ph === "word") return this.turn(T, g, 0); const t = tally(g.v), vt = { ...g.v }; if (t.top.length > 1) T.go({ ph: "out", last: null, vt, v: {} }); else this.kick(T, g, t.top[0], vt); },
    gone(T, g, id, nx, left) { if (left && g.ph === "guess" && id !== g.t) { /* 白板正在猜，等他猜完再算 */ if (g.ids.includes(id) && !g.out.includes(id)) g.out.push(id); return; } if (left && g.ids.includes(id) && !g.out.includes(id)) this.kick(T, g, id, null, 1); else if (left && g.ph === "guess" && g.t === id) this.settle(T, g, id, g.vt); else if (g.ph === "talk" && g.t === id) this.turn(T, g, g.i + 1); const h = T.S.g; if (h.ph !== "end" && this.alive(T, h).filter(i => T.on(i)).length < 3 && this.alive(T, h).some(i => !T.on(i))) T.begin("spy"); }, // 只是斷線不算出局，回來可以接著玩
    act(T, g, p, a, x) {
      const boss = p === T.S.host || T.local;
      if (a === "seen" && g.ph === "word" && g.ids.includes(p)) g.v[p] = 1;
      if (a === "said" && g.ph === "talk" && g.t && (p === g.t || boss)) { const s = p === g.t && typeof x === "string" ? [...x.trim()].slice(0, 12).join("") : "", w = g.w[g.spy.includes(p) ? 1 : 0]; if (s && !leak(w, s)) g.say = [...g.say, [p, s, g.n]]; this.turn(T, g, g.i + 1); }
      if (a === "tovote" && g.ph === "talk" && (!g.t || boss)) T.go({ ph: "vote", t: null, v: {}, endAt: 0, due: 0 });
      if (a === "vote" && g.ph === "vote") { const al = this.alive(T, g); if (al.includes(p) && al.includes(x) && x !== p) g.v[p] = x; }
      if (a === "word" && g.ph === "guess" && (p === g.t || T.local) && typeof x === "string" && x.trim()) { const gs = [...x.trim()].slice(0, 12).join(""); g.gs = gs; if (nude(gs) === nude(g.w[0])) this.fin(T, g, "spy", { gs, hit: 1, last: g.last, vt: g.vt }); else this.settle(T, g, g.last, g.vt); }
      if (a === "more" && g.ph === "out") {
        const c = tally(g.vt || {}).c, al = T.shuf(this.alive(T, g));
        g.gs = undefined;
        const suspects = [...al].sort((a, b) => (c[b] || 0) - (c[a] || 0)).slice(0, 3);
        g.od = al.filter(i => suspects.includes(i));
        g.n++;
        this.turn(T, g, 0);
      }
    },
    bot(T, g, id) { if (g.ph === "word" && !(id in g.v)) return ["seen"]; if (g.ph === "talk" && g.t === id) return ["said", "", 1500]; if (g.ph === "vote" && !(id in g.v)) { const a = this.alive(T, g).filter(i => i !== id); return this.alive(T, g).includes(id) ? ["vote", T.pick(a)] : null; } return null; },
  },
  sneak,
  haunt,
  raid,
  far: {
    n: "差很多", f: "wit", min: 2, mins: 2, d: "先猜數字再押最準的，押對還能救押你的人。",
    lead: 3,
    how: ["偷猜整數，再押最準的數字。", "押中免喝，還能救押你數字的人。", "沒押中的人裡，猜最遠各喝一口。",
      "可以押自己，並列最近都算中。", "被救免喝，兩人玩直接比遠近。", "兩人一樣準就都免喝。", "催答倒數結束，沒猜可能喝一口。"],
    start(T) { const [q, a, u, nt] = T.draw("far", C.NUMS); return { ph: "guess", ids: T.ids, q, a, u, nt, no: {} }; },
    need: (T, g) => g.ids.filter(i => T.on(i) && (g.ph === "guess" || i in g.no)),
    hide(g) { delete g.a; delete g.nt; },
    act(T, g, p, a, x) { if (!g.ids.includes(p)) return; if (a === "num" && g.ph === "guess" && Number.isSafeInteger(x) && x >= 0 && x < 1e12) g.v[p] = x; if (a === "bet" && g.ph === "bet" && p in g.no && Object.values(g.no).includes(x)) g.v[p] = x; },
    open(T, g) {
      if (g.ph === "guess" && g.ids.filter(i => T.on(i)).length < 3) { /* 只有兩個人玩，押對方就等於穩贏，所以直接比誰近 */ g.no = { ...g.v }; g.duo = 1; }
      else if (g.ph === "guess") { T.go({ ph: "bet", no: { ...g.v }, v: {} }); if (this.need(T, T.S.g).length) return; g = T.S.g; } /* 猜過的人都走了，沒人能押：直接開答案 */
      const d = i => i in g.no ? Math.abs(g.no[i] - g.a) : Infinity, best = Math.min(...Object.values(g.no).map(n => Math.abs(n - g.a))), hit = g.ids.filter(i => i in g.v && Math.abs(g.v[i] - g.a) === best), rest = g.ids.filter(i => T.on(i) && i in g.no && !hit.includes(i)), far = Math.max(...rest.map(d)), risk = rest.filter(i => d(i) === far);
      const saved = {}, lose = [];
      for (const i of risk) {
        const by = !g.duo && hit.find(j => g.no[j] === g.v[i]);
        if (by) saved[i] = by;
        else lose.push(i);
      }
      T.drink(lose, 1, "猜得太離譜"); T.win(hit); T.end({ lose, hit, saved, best, bets: g.duo ? {} : { ...g.v } });
    },
    gone(T, g) { if (g.ph === "bet" && !this.need(T, g).length) this.open(T, g); },
    bot(T, g, id) {
      if (id in g.v || !g.ids.includes(id)) return null;
      if (g.ph === "guess") return ["num", Math.max(0, Math.round(g.a * (.35 + T.rnd(150) / 100)) + T.rnd(5) - 2), 2500 + T.rnd(5000)];
      if (!(id in g.no)) return null;
      const friends = Object.keys(g.no).filter(i => i !== id);
      const pick = friends.length && T.rnd(4) ? T.pick(friends) : id;
      return ["bet", g.no[pick], 2000 + T.rnd(3000)];
    },
  },
  stroke: {
    n: "一人一筆", f: "wit", min: 3, keep: 3, phones: 1, mins: 4, d: "全桌合畫一張圖，每人一次只能畫一筆，但有個人根本不知道題目。",
    lead: 3,
    how: ["輪流畫一筆，投票抓只知類別的冒牌。", "冒牌被抓又猜錯題，喝兩口。", "否則真畫家各喝一口。",
      "看題目輪流畫一筆，別畫太明白。", "三四人畫三輪，五六人兩輪。", "七人起畫一輪，每筆十五秒。", "畫完投票抓冒牌，不能投自己。", "平票或抓錯，真畫家各喝一口。", "抓對了，冒牌有一次猜題機會。", "猜中冒牌拿兩勝，真畫家各一口。", "猜錯冒牌喝兩口，投對的拿兩勝。"],
    start(T) { const ids = T.shuf(T.ids), [cat, word] = T.draw("stroke", C.PAINTS), fake = T.pick(ids); if (fake === ids[0] && T.rnd(4)) ids.push(ids.shift()); /* 第一筆最難裝，少讓冒牌的先畫 */ return { ph: "word", ids, n: ids.length < 5 ? 3 : ids.length < 7 ? 2 : 1, i: 0, cat, word, fake, ink: [], ...clock(T, 30) }; },
    need: (T, g) => g.ph === "word" || g.ph === "vote" ? g.ids.filter(i => T.on(i)) : null,
    hide(g, id) { g.me = g.ids.includes(id) ? +(id === g.fake) : null; if (g.me !== 0) delete g.word; if (g.ph !== "guess") delete g.fake; },
    turn(T, g, i) { T.ink = []; while (i < g.n * g.ids.length && !T.on(g.ids[i % g.ids.length])) i++; if (i >= g.n * g.ids.length) return T.go({ ph: "vote", i, t: null, v: {}, ...clock(T, 45) }); T.go({ ph: "draw", i, t: g.ids[i % g.ids.length], v: {}, ...clock(T, g.ids.length > 6 ? 15 : 20) }); },
    fin(T, g, how) {
      if (how !== "miss") {
        g.double = how === "guess" ? [g.fake] : g.ids.filter(i => g.votes[i] === g.fake);
        T.win(g.double);
      }
      const lose = (how === "caught" ? [g.fake] : g.ids.filter(i => i !== g.fake)).filter(i => T.P(i)); T.drink(lose, how === "caught" ? 2 : 1, how === "caught" ? "冒牌畫家被抓" : how === "guess" ? "冒牌畫家猜中題目" : "被冒牌畫家混過去"); T.win(how === "caught" ? g.ids.filter(i => i !== g.fake) : [g.fake]); T.end({ how, lose, t: null }); },
    act(T, g, p, a, x) {
      if (!g.ids.includes(p)) return;
      if (a === "seen" && g.ph === "word") g.v[p] = 1;
      if (a === "ink" && g.ph === "draw" && p === g.t) { const d = Array.isArray(x) && x.length === 1 && sketch(x); if (d && d[0].length <= 262) { d[0][0] = g.ids.indexOf(p); d[0][1] = 11; g.ink = [...g.ink, d[0]]; this.turn(T, g, g.i + 1); } }
      if (a === "vote" && g.ph === "vote" && g.ids.includes(x) && x !== p) g.v[p] = x;
      if (a === "word" && g.ph === "guess" && p === g.fake && g.opt[+x]) { g.said = g.opt[+x]; this.fin(T, g, g.said === g.word ? "guess" : "caught"); }
    },
    open(T, g) {
      if (g.ph === "word") return this.turn(T, g, 0);
      const c = Object.keys(g.v).length ? tally(g.v) : { c: {}, top: [] }; g.c = c.c; g.votes = { ...g.v };
      if (c.top.length !== 1 || c.top[0] !== g.fake) { g.top = c.top; return this.fin(T, g, "miss"); }
      if (!T.on(g.fake)) return this.fin(T, g, "caught");
      const L = C.PAINT.find(q => q[0] === g.cat)[1].filter(w => w !== g.word); T.go({ ph: "guess", t: g.fake, v: {}, opt: T.shuf([g.word, ...T.shuf(L).slice(0, 5)]), ...clock(T, 25) });
    },
    // 時間到還沒送出，就用大家剛剛看到的那一筆
    late(T, g) { const p = (T.ink || []).flatMap(m => m.p || []), n = p.length >> 1, k = Math.ceil(n / 120), s = [0, 11]; for (let i = 0; i < n; i += k) s.push(p[i * 2], p[i * 2 + 1]); const i = g.i; if (n > 1) this.act(T, g, g.t, "ink", [s]); if (T.S.g.ph === "draw" && T.S.g.i === i) this.turn(T, T.S.g, i + 1); },
    tick(T, g) { if (g.ph === "draw") this.late(T, g); else if (g.ph === "guess") this.fin(T, g, "caught"); else this.open(T, g); },
    gone(T, g, id, nx, left) {
      if (!g.ids.includes(id)) return; if (left && id === g.fake || g.ids.filter(i => T.on(i)).length < 3) return T.begin("stroke");
      if (g.ph === "vote") for (const k in g.v) if (left && g.v[k] === id) delete g.v[k];
      if (id === g.t) { if (g.ph === "draw") this.turn(T, g, g.i + 1); else if (g.ph === "guess") this.fin(T, g, "caught"); }
    },
    bot: (T, g, id) => !g.ids.includes(id) ? null : g.ph === "word" ? id in g.v ? null : ["seen"] : g.ph === "draw" ? id === g.t ? ["ink", [[0, 9, T.rnd(1000), T.rnd(1000), T.rnd(1000), T.rnd(1000), T.rnd(1000), T.rnd(1000)]], 2500] : null : g.ph === "vote" ? id in g.v ? null : ["vote", T.pick(g.ids.filter(i => i !== id)), 3000] : g.ph === "guess" && id === g.fake ? ["word", T.rnd(6), 4000] : null,
  },
  fib: {
    n: "唬爛大王", f: "wit", min: 2, mins: 3, d: "真事挖掉一小段，每人掰個答案，看誰能騙最多人。",
    lead: 3,
    how: ["填個像真的答案，最多十六字。", "選真答案，不能選自己的。", "騙最多人的贏，選錯喝一口，沒投也可能喝。",
      "太像正解要重寫，撞答案就合併。", "騙最多人的贏，並列都算。", "沒人騙到票就猜對的人贏。"],
    start(T) { const [q, a, ...f] = T.draw("fib", C.FIB); return { ph: "write", q, a, f: T.shuf(f), hit: {}, box: [] }; },
    need: T => T.ids,
    hide(g, id) { delete g.a; delete g.f; g.hit = !!g.hit[id]; g.mine = g.box.findIndex(b => b[1].includes(id)); g.box = g.box.map(b => [b[0]]); },
    act(T, g, p, a, x) {
      if (a === "text" && g.ph === "write") { const t = text(x, 16).replace(/[。.！!]+$/, ""); if (!nude(t)) return; if (alike(t, g.a)) { g.hit[p] = (g.hit[p] || 0) + 1; delete g.v[p]; } else { delete g.hit[p]; g.v[p] = t; } }
      if (a === "vote" && g.ph === "vote" && g.box[+x] && !g.box[+x][1].includes(p)) g.v[p] = +x;
    },
    open(T, g) {
      if (g.ph === "write") {
        const box = []; for (const [i, t] of Object.entries(g.v)) { const o = box.find(b => nude(b[0]) === nude(t)); if (o) o[1].push(i); else box.push([t, [i]]); }
        for (const t of g.f) if (box.length < Math.max(3, Math.min(5, T.ids.length)) && !box.some(b => alike(b[0], t))) box.push([t, []]);
        return T.go({ ph: "vote", box: T.shuf([...box, [g.a, []]]), v: {} });
      }
      const ok = g.box.findIndex(b => b[0] === g.a), E = Object.entries(g.v), lose = E.filter(e => e[1] !== ok).map(e => e[0]), n = {};
      g.box.forEach((b, i) => { if (i !== ok) b[1].forEach(w => n[w] = (n[w] || 0) + E.filter(e => e[1] === i).length); });
      const hi = Math.max(0, ...Object.values(n)), top = hi ? Object.keys(n).filter(i => n[i] === hi) : E.filter(e => e[1] === ok).map(e => e[0]);
      for (const i in n) { const p = T.P(i); if (p && n[i]) p.b.fib = (p.b.fib || 0) + n[i]; } T.drink(lose, 1, "被唬爛了"); T.win(top); T.end({ lose, ok, top, hi, votes: g.v });
    },
    gone() {}, bot: (T, g, id) => id in g.v ? null : g.ph === "write" ? ["text", g.f[Math.max(0, T.ids.indexOf(id)) % g.f.length]] : ["vote", (() => { const ok = g.box.findIndex(b => b[0] === g.a), o = g.box.map((_, i) => i).filter(i => !g.box[i][1].includes(id)); return T.rnd(5) < 2 ? ok : T.pick(o); })()],
  },
  cipher: {
    n: "暗號點菜", f: "wit", min: 4, keep: 4, phones: 1, mins: 10, tm: ["rand", "pick"], o: ["隨機分隊", "自己選隊"], d: "兩隊搶點菜。隊長只能出一個詞當暗號，點到假酒整隊完蛋。",
    lead: 3,
    how: ["隊長看底牌，隊友聽暗號點菜。", "先點完贏，輸隊各喝一口。", "點到假酒直接輸，整隊各兩口。",
      "先分兩隊，每隊至少兩人。", "二十張牌，先手七張、後手六張。", "隊長給一個詞，另選一到五張。", "暗號別寫數字或照抄桌上的詞。", "隊友先標記再確認，能多猜一張。", "點錯換隊，翻到對方的算幫他點。", "連四次逾時沒翻牌，收桌免喝。"],
    start(T, prev) {
      let t = T.split(); if (!t || t.A.length < 2 || t.B.length < 2) { const o = T.shuf(T.ids), h = Math.ceil(o.length / 2); t = { A: o.slice(0, h), B: o.slice(h) }; }
      let was = prev.was || []; const cap = [t.A, t.B].map(L => { let l = L.filter(i => !was.includes(i)); if (!l.length) { was = was.filter(i => !L.includes(i)); l = L; } return T.pick(l); }), fst = T.rnd(2);
      return { ph: "clue", ids: T.ids, ...t, cap, was: [...was, ...cap], tm: fst, fst, words: Array.from({ length: 20 }, () => T.draw("cipher", C.CODE)), key: T.shuf([...Array(7).fill(fst), ...Array(6).fill(1 - fst), ...Array(6).fill(2), 3]), op: {}, log: [], mark: {}, endAt: T.now() + 120000, due: T.now() + 120000 };
    },
    need: () => null,
    hide(g, id) { if (!g.cap.includes(id)) g.key = g.key.map((k, i) => i in g.op ? k : null); },
    left: (g, s) => g.key.filter((k, i) => k === s && !(i in g.op)).length,
    turn(T, g) { const s = 1 - g.tm; T.go({ ph: "clue", tm: s, clue: null, mark: {}, endAt: T.now() + 100000, due: T.now() + 100000 }); },
    fin(T, g, w, boom) { const L = [g.A, g.B], lose = L[1 - w].filter(i => T.P(i)); T.drink(lose, boom ? 2 : 1, boom ? "點到假酒" : "菜被搶光了"); T.win(L[w]); T.end({ lose, winner: w, boom: !!boom }); },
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
    gone(T, g, id) { const s = g.cap.indexOf(id); /* 看過整張答案的人回來只能旁觀 */ if (s >= 0) g.seen = [...(g.seen || []), id]; const L = [g.A, g.B].map(l => l.filter(i => T.on(i) && i !== id && !g.seen?.includes(i))); if (L.some(l => l.length < 2)) return T.begin("cipher", { was: g.was }); if (s >= 0) { g.cap[s] = T.pick(L[s]); if (g.ph === "clue" && g.tm === s) g.due = g.endAt = Math.max(g.endAt, T.now() + 60000); } },
    bk: g => g.ph === "guess" ? g.left : 0,
    bot(T, g, id) {
      const team = [g.A, g.B][g.tm], cap = g.cap[g.tm];
      if (g.ph === "clue") {
        if (id !== cap) return null;
      } else if (g.ph !== "guess" || team.find(i => i !== cap && T.on(i) && !g.seen?.includes(i)) !== id) return null;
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
    n: "命運酒瓶", f: "party", min: 2, mins: 2, d: "點一下轉瓶，沒被點過的人優先，轉到就選真心話或大冒險。",
    lead: 3,
    how: ["轉酒瓶，被點到選真心話或大冒險。", "題目能換一次，放棄喝兩口。", "「太敷衍」過半，挑戰的人喝一口。",
      "優先挑沒被點過的，不會轉到自己。", "做完讓其他人投票，平票也過關。", "下局換被點到的人轉。"],
    start(T, prev) { return { ph: "ready", from: T.ids.includes(prev.t) ? prev.t : T.any, played: prev.played || [], t: null, kind: null, q: null }; },
    need: (T, g) => g.ph === "judge" && !T.local ? T.ids.filter(i => i !== g.t) : null,
    act(T, g, p, a, x) {
      if (a === "spin" && g.ph === "ready" && p === g.from) {
        const pool = T.ids.filter(i => i !== p), fresh = pool.filter(i => !g.played?.includes(i));
        const t = T.pick(fresh.length ? fresh : pool);
        return T.go({ ph: "spin", t, played: [...(fresh.length ? g.played || [] : []), t], turns: 4 + T.rnd(3), due: T.now() + 4300 }); }
      // 評分：y 過關、n 太敷衍。一支手機就大家一起喊，按一次算數
      if (a === "rate" && g.ph === "judge" && (x === "y" || x === "n") && (T.local || p !== g.t)) { if (T.local) return this.judge(T, g, x === "y"); g.v[p] = x; return; }
      if (p !== g.t) return;
      if (a === "kind" && g.ph === "choose" && (x === "ask" || x === "dare")) T.go({ ph: "card", kind: x, sw: 0, q: this.deal(T, x) });
      if (a === "swap" && g.ph === "card" && !g.sw) T.go({ sw: 1, q: this.deal(T, g.kind) });
      if (a === "done" && g.ph === "card") T.go({ ph: "judge", v: {}, endAt: T.local ? 0 : T.now() + 15000, due: T.local ? 0 : T.now() + 15500 });
      if (a === "drink" && g.ph === "card") { T.drink([p], 2, "放棄挑戰"); T.end({ ok: 0, n: 2, lose: [p] }); }
    },
    deal: (T, k) => k === "ask" ? T.draw("ask", C.ASK) : T.draw("dare", C.DARE),
    open(T, g) { if (g.ph !== "judge") return; const L = Object.values(g.v); this.judge(T, g, L.filter(x => x === "n").length * 2 <= L.length, { ...g.v }); },
    judge(T, g, ok, side = null) { if (ok) T.win([g.t]); else T.drink([g.t], 1, "太敷衍"); T.end({ ok: ok ? 1 : 0, n: 1, side, lose: ok ? [] : [g.t] }); },
    tick(T, g) { if (g.ph === "spin") T.go({ ph: "choose" }); else if (g.ph === "judge") this.open(T, g); },
    gone(T, g, id, nx) { delete g.v[id]; if (g.t === id) return T.begin("bottle", { t: nx }); if (g.from === id) g.from = nx; },
    bot: (T, g, id) => g.ph === "judge" ? id === g.t || id in g.v ? null : ["rate", T.rnd(4) ? "y" : "n", 1200 + T.rnd(2600)] : g.ph === "ready" && id === g.from ? ["spin"] : id !== g.t ? null : g.ph === "choose" ? ["kind", T.pick(["ask", "dare"]), 1800] : g.ph === "card" ? [T.pick(["done", "done", "drink"]), null, 5200] : null,
  },
  bomb: {
    lc: "一支手機沒有「不算」的按鈕。大家覺得他亂講，就叫他重說一個再傳。", n: "定時炸彈", f: "party", min: 2, mins: 2, clip: 1, d: "照主題說一個詞就傳出去，在誰手上爆誰喝。",
    lead: 3,
    how: ["點火後，拿到炸彈就照主題說詞。", "別重複，說完快傳，留意新規矩。", "在誰手上爆誰喝一口。",
      "有時要唱出來、換題或反向傳。", "三人以上連線，上手亂講可按不算。", "除上手外，過半按不算就退回去。"],
    o: ["正常引信", "短引信", "自己挑人丟"], oh: ["約十八到五十秒。超過六人，每多一人再加四秒。", "約九到二十三秒。超過六人，每多一人再加兩秒半。", "點誰就丟給誰，時間跟正常引信一樣。"],
    start(T, prev) { return { ph: "set", q: T.draw("bomb", C.BOMB), t: T.ids.includes(prev.t) ? prev.t : T.any, n: 0, dir: 1, tw: null, tn: 0, last: null, lt: 0, nv: [] }; },
    quorum: T => Math.floor((T.ids.length - 1) / 2) + 1,
    act(T, g, p, a, x) {
      if (a === "light" && g.ph === "set") T.go({ ph: "run", at: T.now(), nx: 2 + T.rnd(2), due: T.now() + (T.opt === 1 ? 9000 + T.rnd(14000) : 18000 + T.rnd(32000)) + Math.max(0, T.ids.length - 6) * (T.opt === 1 ? 2500 : 4000) });
      if (a === "pass" && g.ph === "run" && (p === g.t || T.local)) {
        const from = g.t, n = g.n + 1, o = { n, last: from, lt: T.now(), nv: [], back: 0 }; let dir = g.dir || 1;
        // 規矩撐三個人就換掉；隔兩到四個人亂入一次
        if (g.tw && g.tw.k !== "say" || g.tw && n - g.tn >= 3) o.tw = null;
        if (n >= (g.nx || 3)) { const k = T.rnd(10), two = T.ids.length > 2 && T.opt !== 2; o.nx = n + 3 + T.rnd(3); o.tn = n; if (k < 2 && two && n >= T.ids.length - 1) { dir = -dir; o.tw = { k: "rev", t: "反方向！" }; } else if (k < 4) { o.q = T.draw("bomb", C.BOMB); o.tw = { k: "swap", t: "換主題！" }; } else o.tw = { k: "say", t: T.draw("twist", C.TWIST) }; }
        T.go({ ...o, dir, t: T.opt === 2 && x !== from && T.ids.includes(x) ? x : T.next(from, undefined, dir) });
      }
      // 大家喊不算：退回給剛剛傳的人
      if (a === "no" && g.ph === "run" && !T.local && T.ids.length > 2 && g.last && T.on(g.last) && p !== g.last && !g.nv.includes(p) && T.now() - g.lt < 6500) { g.nv = [...g.nv, p]; if (g.nv.length >= this.quorum(T)) T.go({ t: g.last, back: 1, last: null, nv: [] }); }
    },
    hide(g, id, T) { delete g.nx; g.nv ||= []; g.nq = this.quorum(T); },
    tick(T, g) { T.drink([g.t], 1, "炸彈爆了"); T.end({ lose: [g.t] }); },
    // 照現在的方向傳給下一個。走掉的人喊的不算要拿掉，再看剩下的人夠不夠
    gone(T, g, id) {
      g.nv = (g.nv || []).filter(i => i !== id); if (g.last === id) { g.last = null; g.nv = []; }
      if (g.t === id) { g.t = T.next(id, undefined, g.dir || 1); g.nv = []; if (g.last === g.t) g.last = null; }
      else if (g.ph === "run" && g.last && g.nv.length >= this.quorum(T)) T.go({ t: g.last, back: 1, last: null, nv: [] });
    },
    // 有人先喊不算，電腦有一半會跟著喊
    bk: (g, id) => id === g.t ? "" : (g.nv || []).length,
    bot: (T, g, id) => g.ph !== "run" ? null : id === g.t ? ["pass", T.pick(T.ids.filter(i => i !== id)), 1500 + T.rnd(2600)] : g.nv?.length && !g.nv.includes(id) && id !== g.last && T.rnd(3) ? ["no", null, 350 + T.rnd(700)] : null,
  },
  mine: {
    n: "地雷啤酒", f: "party", min: 2, mins: 4, d: "十二瓶藏三顆地雷。偷聽哪瓶有鬼，再唬爛朋友去開。", openV: 1, clip: 1,
    lead: 3,
    how: ["輪流開瓶，也能先偷聽探雷。", "十二瓶藏三顆雷，開到雷喝兩口。", "雷或好酒全開就比誰喝最多。",
      "偷聽和請客每人各兩次。", "五人以上各一次，首圈不連開。", "開了沒事就能收手，或繼續開。", "連開三瓶沒事又沒收攤，點人喝一口。", "請客就選瓶給別人開，安全你喝一口。", "他拒絕或沒回就換他喝一口。"],
    // e＝還能偷聽幾次、t2＝還能請客幾次、ear＝誰聽過哪幾瓶（全桌都看得到）、hit＝已經爆的、sc＝這箱各喝幾口
    start(T, prev) { const q = T.ids.length > 4 ? 1 : 2; return { ph: "play", bad: T.shuf([...Array(12).keys()]).slice(0, 3), op: [], hit: [], q, e: {}, t2: {}, ear: {}, sc: {}, log: [], t: T.ids.includes(prev.t) ? prev.ph === "end" && T.ids.length > 4 ? T.next(prev.t) : prev.t : T.any, run: 0, by: null, b: null, last: null, lap: T.ids.length > 4 ? [] : null }; },
    hide(g, id) { const bad = [].concat(g.bad ?? []); delete g.bad; g.hit ||= []; g.log ||= []; g.ear ||= {}; g.e ||= {}; g.t2 ||= {}; g.sc ||= {}; g.q ||= 1; g.mine = Object.fromEntries((g.ear[id] || []).map(i => [i, bad.includes(i) ? 1 : 0])); },
    sip(T, g, id, n, why) { if (T.spare(id)) return; g.sc = { ...g.sc, [id]: (g.sc[id] || 0) + T.amount(id,n) }; T.drink([id], n, why); },
    // 開一瓶。回傳 true 表示整局結束了
    pop(T, g, id, b, why) {
      const bad = g.bad.includes(b); g.op = [...g.op, b]; if (bad) { g.hit = [...g.hit, b]; this.sip(T, g, id, 2, why); }
      if (g.hit.length < g.bad.length && g.op.length - g.hit.length < 12 - g.bad.length) return false;
      const top = Math.max(0, ...Object.values(g.sc)), L = Object.keys(g.sc).filter(i => g.sc[i] === top && T.P(i)); T.end({ lose: L, b: null, by: null }); return true;
    },
    act(T, g, p, a, x) {
      if (p !== g.t) return;
      if (!g.hit) return T.go(this.start(T, { t: g.t })); // 改版前就開著的桌子，換一箱新的
      const free = i => Number.isInteger(i) && i >= 0 && i < 12 && !g.op.includes(i), left = (o, i) => (o[i] ?? g.q);
      if (g.ph === "play") {
        if (a === "ear" && g.run === 0 && free(+x) && left(g.e, p) > 0 && !(g.ear[p] || []).includes(+x)) { x = +x; return T.go({ e: { ...g.e, [p]: left(g.e, p) - 1 }, ear: { ...g.ear, [p]: [...g.ear[p] || [], x] }, log: [...g.log, ["ear", p, x]], last: ["ear", p, x] }); }
        if (a === "cap" && free(+x)) { x = +x; const boom = g.bad.includes(x); g.log = [...g.log, ["cap", p, x]]; g.last = ["cap", p, x, boom ? 1 : 0]; if (this.pop(T, g, p, x, "開到地雷")) return; const run = g.run + 1; if (g.lap) { const lap = [...g.lap, p], wait = T.ids.some(i => !lap.includes(i)); g.lap = wait ? lap : null; if (wait || !boom) return T.go({ t: T.next(p), run: 0 }); } return boom ? T.go({ t: T.next(p), run: 0 }) : run >= 3 ? T.go({ run, ph: "give" }) : T.go({ run }); }
        if (a === "treat" && Array.isArray(x) && free(x[0]) && x[1] !== p && T.ids.includes(x[1]) && left(g.t2, p) > 0) return T.go({ ph: "dare", by: p, t: x[1], b: x[0], t2: { ...g.t2, [p]: left(g.t2, p) - 1 }, last: ["treat", p, x[0], x[1]], endAt: T.local ? 0 : T.now() + 20000, due: T.local ? 0 : T.now() + 20000 });
        if (a === "pass" && g.run > 0) return T.go({ t: T.next(p), run: 0, last: ["pass", p] });
      }
      if (g.ph === "dare" && (a === "yes" || a === "no")) return this.reply(T, g, a === "yes");
      if (a === "give" && g.ph === "give" && x !== p && T.ids.includes(x)) { this.sip(T, g, x, 1, "被指定"); T.win([p]); T.go({ ph: "play", t: T.next(p), run: 0, last: ["give", p, x] }); }
    },
    reply(T, g, yes) {
      const { by, t: to, b } = g, boom = g.bad.includes(b); g.log = [...g.log, ["treat", by, b, to, yes ? 1 : 0]]; g.last = ["reply", by, b, to, yes ? boom ? 2 : 1 : 0]; g.due = 0; g.endAt = 0;
      if (!yes) this.sip(T, g, to, 1, "不敢開"); else { if (!boom) this.sip(T, g, by, 1, "請客請到好酒"); if (this.pop(T, g, to, b, "開到地雷")) return; }
      T.go({ ph: "play", t: T.next(by), run: 0, by: null, b: null });
    },
    tick(T, g) { if (g.ph === "dare") this.reply(T, g, false); },
    gone(T, g, id, nx) { if (g.t === id || g.by === id) T.go({ ph: "play", t: g.by && g.by !== id && T.on(g.by) ? T.next(g.by) : nx, run: 0, by: null, b: null, due: 0, endAt: 0 }); },
    // 電腦只看自己偷聽過的那幾瓶，不偷看答案
    bot(T, g, id) {
      if (id !== g.t || !g.hit) return null; const own = g.ear[id] || [], shut = [...Array(12).keys()].filter(i => !g.op.includes(i)), un = shut.filter(i => !own.includes(i)), kb = shut.filter(i => own.includes(i) && g.bad.includes(i)), kg = shut.filter(i => own.includes(i) && !g.bad.includes(i)), risk = un.length ? (g.bad.length - g.hit.length - kb.length) / un.length : 1, w = 1700 + T.rnd(1500), O = T.ids.filter(i => i !== id);
      if (g.ph === "give") return ["give", T.pick(O), w];
      if (g.ph === "dare") { const his = (g.ear[g.by] || []).includes(g.b); return [own.includes(g.b) ? kb.includes(g.b) ? "no" : "yes" : T.rnd(100) < (his ? 38 : 100 * (1 - risk)) ? "yes" : "no", null, w + 900]; }
      if (!g.run && (g.e[id] ?? g.q) > 0 && un.length && T.rnd(10) < 6) return ["ear", T.pick(un), w];
      if ((g.t2[id] ?? g.q) > 0 && O.length) { if (kb.length && T.rnd(10) < 8) return ["treat", [kb[0], T.pick(O)], w]; if (T.rnd(100) < (risk > .4 ? 60 : 12) && shut.length) return ["treat", [T.pick(shut), T.pick(O)], w]; }
      if (g.run && !kg.length && T.rnd(100) < 25 + risk * 140) return ["pass", null, w];
      return ["cap", kg.length ? kg[0] : T.pick(un.length ? un : shut), w];
    },
  },
  king: {
    n: "國王牌", f: "party", min: 2, mins: 6, d: "輪流翻牌，照牌面指示做。搶拍、綁酒伴、立規矩，國王還能下令。", openV: 1, clip: 1,
    lead: 3,
    how: ["輪流翻牌，照牌面做。", "被抓犯規喝一口，不做挑戰喝兩口。", "抽到第四張國王喝兩口，這局結束。",
      "共用手機就拍桌，最慢的喝。", "連線搶拍就拍手機，沒拍的各喝一口。", "都拍了就罰最慢的，並列一起喝。", "酒伴一起喝，規矩和女王也一直有效。", "翻到同樣的牌才換人。", "持牌人抓犯規或抓回答，抓到喝一口。", "同張牌抓同一人最多三次，隔二十秒。", "國王點人做挑戰，不做喝兩口。"],
    // 四張國王全留，其他點數各兩張。on＝規矩和女王是誰的、mate＝酒伴兩個人、rule＝規矩內容
    start(T, prev) { const d = []; for (let r = 0; r < 13; r++) d.push(...T.shuf([0, 1, 2, 3]).slice(0, r === 12 ? 4 : 2).map(k => k * 13 + r)); return { ph: "play", deck: T.shuf(d), full: d.length, c: null, by: null, t: T.ids.includes(prev.t) ? prev.t : T.any, on: {}, kn: 0, mate: null, rule: "", v5: 1 }; },
    need: (T, g) => g.ph === "slap" ? T.ids : null,
    hide(g) { g.left = g.deck.length; delete g.deck; },
    // 酒伴一起喝
    sip(T, g, ids, n, why) { const m = (g.mate || []).filter(i => T.on(i)), both = m.length === 2 && ids.some(i => m.includes(i)) && !m.every(i => ids.includes(i)); T.drink(both ? [...new Set([...ids, ...m])] : ids, n, both ? why + "，酒伴陪喝" : why); },
    pass(T, g, o = {}) { T.go({ ph: "play", t: T.next(g.by), v: {}, due: 0, endAt: 0, ...o }); },
    act(T, g, p, a, x) {
      if (!g.v5) return a === "draw" ? T.go(this.start(T, { t: g.t })) : undefined; // 改版前就開著的桌子，換一副新牌
      if (a === "slap" && g.ph === "slap" && !(p in g.v)) { g.v[p] = Math.max(80, Math.min(7000, Math.round(+x) || 7000)); return; }
      // 抓犯規、抓回答女王的人，隨時都可以
      if (a === "catch" && Array.isArray(x) && ["play", "give"].includes(g.ph)) { const [r, w] = x, me = T.local ? g.on[r] : p; if ([11, 12].includes(r) && g.on[r] === me && w !== me && T.ids.includes(w) && T.now() - (g.ct || 0) > 3000) { /* 同一張牌對同一個人最多罰三次，中間隔二十秒 */ const k = r + w, q = g.cg?.[k] || [0, 0]; if (q[0] >= 3 || T.now() - q[1] < 20000) return; g.cg = { ...g.cg, [k]: [q[0] + 1, T.now()] }; g.ct = T.now(); this.sip(T, g, [w], 1, r === 11 ? "違反規矩" : "回答了女王"); } return; }
      if (p !== g.t) return; const who = x !== p && T.ids.includes(x);
      if (g.ph === "give" && a === "give" && who) { this.sip(T, g, [x], 1, "被指定"); return this.pass(T, g); }
      if (g.ph === "mate" && a === "give" && who) return this.pass(T, g, { mate: [p, x] });
      if (g.ph === "lose" && a === "give" && T.ids.includes(x)) { this.sip(T, g, [x], 1, { 4: "拍最慢", 7: "拍最慢", 9: "接不出來", 10: "接不出來" }[g.c % 13 + 1]); return this.pass(T, g); }
      if (g.ph === "rule" && a === "rule" && g.L?.[+x]) return this.pass(T, g, { rule: g.L[+x], L: null });
      if (g.ph === "king" && a === "give" && who) return T.go({ ph: "do", to: x });
      if (g.ph === "do" && (a === "yes" || a === "no")) { if (a === "no" && T.on(g.to)) this.sip(T, g, [g.to], 2, "違抗國王"); return this.pass(T, g, { to: null, q: null }); }
      if (a !== "draw" || g.ph !== "play") return;
      const calls = g.applause?.r === g.r ? g.applause.voters.length : 0;
      const c = g.deck.pop(), r = c % 13 + 1;
      g.lastBetsK = calls;
      if (calls) { g.betsK = (g.betsK || 0) + calls; if (r === 13) g.hitsK = (g.hitsK || 0) + calls; }
      const o = { c, by: p, v: {}, step: g.full - g.deck.length }; if ([8, 11, 12].includes(r)) { g.on = { ...g.on, [r]: p }; g.cg = Object.fromEntries(Object.entries(g.cg || {}).filter(([k]) => !k.startsWith(String(r)))); } if (r === 13) g.kn++;
      if (r === 13 && g.kn >= 4) { const m = (g.mate || []).filter(i => T.on(i)), lose = m.length === 2 && m.includes(p) ? [p, ...m.filter(i => i !== p)] : [p]; this.sip(T, g, [p], 2, "最後的國王"); return T.end({ c, by: p, lose, n: 2, t: T.next(p) }); }
      const all = r === 1 ? T.ids : r === 3 ? [p] : r === 5 ? [T.next(p, null, -1)] : r === 6 ? [T.next(p)] : null; if (all) this.sip(T, g, all, 1, C.KING[r][0]);
      if (r === 4 || r === 7) return T.go(T.local ? { ...o, ph: "lose" } : { ...o, ph: "slap", due: T.now() + 7000 });
      if (r === 11) return T.go({ ...o, ph: "rule", rule: "", L: [T.draw("krule", C.KRULE), T.draw("krule", C.KRULE), T.draw("krule", C.KRULE)] });
      if (r === 13) return T.go({ ...o, ph: "king", q: T.draw("dare", C.DARE) });
      if (r === 2 || r === 8 || r === 9 || r === 10) return T.go({ ...o, ph: { 2: "give", 8: "mate", 9: "lose", 10: "lose" }[r], ...r === 8 ? { mate: null } : {} });
      T.go({ ...o, t: T.next(p) });
    },
    open(T, g) { if (g.ph === "slap") this.slow(T, g); }, tick(T, g) { if (g.ph === "slap") this.slow(T, g); },
    slow(T, g) { const ms = i => g.v[i] ?? 9999, m = Math.max(...T.ids.map(ms)), L = T.ids.filter(i => ms(i) === m); this.sip(T, g, L, 1, m > 9000 ? "沒有拍" : "拍最慢"); this.pass(T, g, { sl: T.ids.map(i => [i, ms(i)]).sort((a, b) => a[1] - b[1]) }); },
    gone(T, g, id, nx) { for (const r of [11, 12]) if (g.on[r] === id) { g.on = { ...g.on }; delete g.on[r]; if (r === 11) g.rule = ""; } if (g.mate?.includes(id)) g.mate = null; if (g.t === id || g.ph === "do" && g.to === id) T.go({ ph: "play", t: g.t === id ? nx : T.next(g.t), v: {}, due: 0 }); },
    bot(T, g, id) {
      if (!g.v5) return id === g.t ? ["draw", null, 900] : null; if (g.ph === "slap") return id in g.v ? null : ["slap", 420 + T.rnd(900), 900 + T.rnd(900)]; if (id !== g.t) return null; const O = T.pick(T.ids.filter(i => i !== id));
      return g.ph === "play" ? ["draw", null, 2600] : g.ph === "rule" ? ["rule", T.rnd(3), 2600] : g.ph === "do" ? [T.rnd(3) ? "yes" : "no", null, 6000] : g.ph === "lose" ? ["give", T.pick(T.ids), 5000] : ["give", O, 2200];
    },
  },
  shrimp: {
    n: "賽蝦", f: "party", min: 2, mins: 2, d: "偷偷押一隻蝦，中途還能動手腳，看誰最會演。", clip: 1,
    lead: 3,
    how: ["偷押一隻蝦，休息時加油或潑冷水。", "押冠軍免喝，押最後喝兩口。", "其餘喝一口，連線跑完還能抓人。",
      "連線跑三段，共用手機跑兩段。", "下一段開跑就揭曉誰幫了誰。", "猜中他押哪隻，他加一口，猜錯你加。", "可不抓，被多人抓到只加一口。"], lc: "一支手機只比兩段，也沒有最後抓人。",
    // ps＝現在跑到哪、tr＝這一段每隻的路線、hands＝上一輪誰動了誰（正數加油、負數潑水）
    start(T) { return { ph: "bet", leg: 0, legs: T.local ? 2 : 3, ps: [0, 0, 0, 0, 0], hands: null, all: [] }; },
    need: (T, g) => g.ph === "bet" ? T.ids : g.ph === "hand" || g.ph === "call" ? Object.keys(g.bets).filter(i => T.on(i)) : null,
    act(T, g, p, a, x) { if (a === "call" && g.ph === "call" && p in g.bets && !(p in g.v)) { if (x === 0) g.v[p] = 0; else if (Array.isArray(x) && x[0] !== p && x[0] in g.bets && [0, 1, 2, 3, 4].includes(x[1])) g.v[p] = [x[0], x[1]]; return; } x = +x; if (a === "bet" && g.ph === "bet" && [0, 1, 2, 3, 4].includes(x)) g.v[p] = x; if (a === "hand" && g.ph === "hand" && p in g.bets && Number.isInteger(x) && Math.abs(x) <= 5) g.v[p] = x; },
    leg(T, g, hands) {
      g.ps ??= [0, 0, 0, 0, 0]; g.leg ??= 0; g.legs ??= 3; g.all ??= [];
      const N = 10, last = g.leg + 1 >= g.legs, n = Object.keys(g.bets).length, net = [0, 0, 0, 0, 0]; for (const x of Object.values(hands || {})) if (x) net[Math.abs(x) - 1] += Math.sign(x);
      // 人越多，一個人的力氣越小，不然蝦子會被整桌人推著跑
      const add = net.map(q => Math.max(.12, .27 + (T.rnd(1000) - 500) / 4300 + Math.sign(q) * .042 * Math.min(1.7, Math.abs(q) / Math.max(1, n / 5)))), room = Math.min(...add.map((a, i) => (1 - g.ps[i]) / a)), k = last ? room : Math.min(room * .8, 1), to = add.map((a, i) => g.ps[i] + a * k);
      const tr = add.map((a, i) => { const s = Array.from({ length: N }, () => .35 + T.rnd(100) / 60 + (T.rnd(8) === 0 ? 1.4 : 0)), z = s.reduce((p, q) => p + q, 0); let c = 0; return s.map(q => +(g.ps[i] + (c += q) / z * a * k).toFixed(4)); });
      const rk = [0, 1, 2, 3, 4].sort((a, b) => to[b] - to[a]), h = Object.entries(hands || {}).filter(e => e[1]); T.go({ ph: "race", v: {}, from: g.ps, tr, ps: to, rk, leg: g.leg + 1, hands: hands ? h : null, all: [...g.all, ...h.map(([p, x]) => [g.leg, p, x])], endAt: 0, due: T.now() + 4300 });
    },
    open(T, g) { if (g.ph === "bet") { g.bets = { ...g.v }; this.leg(T, g, null); } else if (g.ph === "hand") this.leg(T, g, { ...g.v }); else if (g.ph === "call") this.pay(T, g); },
    tick(T, g) {
      if (g.ph === "call") return this.pay(T, g);
      if (g.ph === "hand") return this.leg(T, g, { ...g.v });
      if (g.ph === "race" && g.legs && g.leg < g.legs) return T.go({ ph: "hand", v: {}, endAt: T.local ? 0 : T.now() + 20000, due: T.local ? 0 : T.now() + 20000 });
      if (!T.local && Object.keys(g.bets).filter(i => T.on(i)).length > 1) return T.go({ ph: "call", v: {}, endAt: T.now() + 25000, due: T.now() + 25700 }); this.pay(T, g);
    },
    pay(T, g) {
      const b = g.bets, cl = g.ph === "call" ? Object.entries(g.v).filter(([p, x]) => x && T.on(p) && x[0] in b).map(([p, [i, k]]) => [p, i, k, b[i] === k ? 1 : 0]) : [], at = r => Object.keys(b).filter(i => b[i] === g.rk[r]), two = at(4), one = Object.keys(b).filter(i => b[i] !== g.rk[0] && b[i] !== g.rk[4]); const ns = {}, up = new Set; two.forEach(i => ns[i] = 2); one.forEach(i => ns[i] = 1); for (const [p, i, , y] of cl) { const w = y ? i : p; if (!y || !up.has(w)) ns[w] = (ns[w] || 0) + 1; if (y) up.add(w); } /* 被好幾個人抓到也只多一口 */
      T.pour(ns, two.length ? "押到最後一名" : one.length ? "沒押中" : "被抓到或抓錯"); T.win(at(0)); T.end({ lose: Object.keys(ns), ns, cl, two, ok: at(0) });
    },
    hide(g, id) { if (g.bets) { g.n = Object.keys(g.bets).length; g.in = Object.keys(g.bets); g.bets = id in g.bets ? { [id]: g.bets[id] } : {}; } if (g.ph !== "call") delete g.rk; delete g.ps; if (g.ph !== "call") g.all = []; if (g.ph === "hand") g.now = g.tr.map(t => t[t.length - 1]); },
    gone() {},
    bot(T, g, id) {
      if (g.ph === "call") { if (id in g.v || !(id in g.bets)) return null; const o = {}; for (const [, p, x] of g.all) if (p !== id && x > 0 && p in g.bets) (o[p] ||= []).push(x - 1); const k = Object.keys(o); if (!k.length || T.rnd(10) < 5) return ["call", 0, 2500 + T.rnd(5000)]; const p = T.pick(k); return ["call", [p, T.pick(o[p])], 3500 + T.rnd(6000)]; }
      if (g.ph === "bet" && !(id in g.v)) return ["bet", T.rnd(5)]; if (g.ph !== "hand" || id in g.v || !(id in g.bets)) return null; const my = g.bets[id], ld = g.rk[0] === my ? g.rk[1] : g.rk[0], z = T.rnd(10); /* 三成機會幫別隻加油，不然看它幫誰就知道押誰 */ const say = T.rnd(10) < 3 ? T.pick([0, 1, 2, 3, 4].filter(i => i !== my)) : my; return ["hand", z < 5 ? say + 1 : z < 9 ? -(ld + 1) : 0, 2200 + T.rnd(4500)]; },
  },
  draw: {
    n: "酒後畫家", f: "party", min: 3, phones: 1, mins: 3, clip: 1, o: ["一般", "畫家矇眼", "一筆畫完"], oh: ["", "畫家放開手指，線就從自己手機上不見，別人都看得到。不能偷看大螢幕。", "手指放開就不能再畫。不滿意可以清空重來，時間照走。"], d: "畫家選詞用手指畫，其他人打字搶答。", openV: 1,
    lead: 3,
    how: ["畫家選詞畫圖，大家打字搶答。", "沒猜中喝一口，提早收卷猜很近免喝。", "全猜不到只罰畫家喝兩口。",
      "三個詞選一個，別寫字，猜錯能再猜。", "十二秒沒選就畫第一個。", "猜中會提早收卷，也能催提示。", "畫家和最快猜中的人贏，並列都算。"],
    start(T, prev) {
      const t = T.spotlight(prev);
      const pool = T.opt === 2 ? ["仙人掌","聖誕樹","皇冠","叉子","帳篷","金字塔","雨傘","冰棒"] : subjects;
      const w2 = T.P(t)?.bot ? T.shuf(pool.filter(w => w !== prev.word)).slice(0, 3) : [0, 0, 0].map(() => T.draw("draw", C.DRAW));
      return { ph: "choose", md: T.opt, t, w2, word: null, log: [], due: T.now() + 12000 };
    },
    // 只有自己看得到「很接近」；露出來的字放在 tip，沒露的是空的
    hide(g, id) { if (id !== g.t) { if (g.word) { const w = [...g.word]; g.len = w.length; g.tip = w.map((c, i) => g.ph === "end" || g.op?.includes(i) ? c : ""); } delete g.word; delete g.w2; } delete g.op; delete g.closeGuess; g.log = g.log.map(([p, s, k]) => k && p === id ? [p, s, 1] : [p, s]); },
    need: (T, g) => g.ph === "draw" ? T.ids.filter(i => i !== g.t) : null,
    go(T, g, w) { T.ink = []; const n = [...w].length, now = T.now(), end = now + 80000, h = n < 2 ? [] : n < 4 ? [42000] : [42000, 62000]; T.go({ ph: "draw", word: w, at: now, endAt: end, op: [], hs: h.map(x => now + x), due: h.length ? now + h[0] : end }); },
    act(T, g, p, a, x) {
      if (a === "word" && g.ph === "choose" && p === g.t && g.w2[+x]) return this.go(T, g, g.w2[+x]);
      if (a === "say" && g.ph === "draw" && p !== g.t && !(p in g.v)) { const s = text(x, 24), k = near(s, text(g.word, 24)); if (k < 0) return; if (T.S.nu) delete T.S.nu[p]; /* 中途來的人猜了就算下場 */ if (k === 2) { g.v[p] = Math.round((T.now() - g.at) / 1000); g.log = [...g.log, [p, null]].slice(-7);
          const now = T.now(), n = Object.keys(g.v).length, unit = T.S.slow ? 1500 : 1000;
          const left = Math.max(12 * unit, Math.min(45 * unit, g.endAt - now - unit * (2 + n * 2)));
          g.endAt = Math.min(g.endAt, now + left);
          g.hs = g.hs.map((at, i) => Math.min(at, now + Math.floor(left * (i + 1) / (g.hs.length + 1))));
          g.due = g.hs[0] || g.endAt; } else {
          if (k) (g.closeGuess ||= {})[p] = true;
          g.miss = [(g.miss?.[0] || 0) + 1, p, s, g.op.length];
          g.log = [...g.log, k ? [p, s, 1] : [p, s]].slice(-7);
        } }
    },
    open(T, g) { const o = T.ids.filter(i => i !== g.t), none = !Object.keys(g.v).length;
      const short = g.endAt - g.at < (T.S.slow ? 120000 : 80000);
      const bad = o.filter(i => !(i in g.v) && !(short && g.closeGuess?.[i]));
      if (short && o.some(i => !(i in g.v) && g.closeGuess?.[i])) g.savedClose = true;
      delete g.closeGuess; T.drink(none ? [g.t] : bad, none ? 2 : 1, none ? "沒人看得懂" : "沒猜出來"); if (!none) { const m = Math.min(...o.filter(i => i in g.v).map(i => g.v[i])); T.win([g.t, ...o.filter(i => g.v[i] === m)]); o.forEach(i => T.knew(i, g.t, i in g.v)); } T.end({ lose: none ? [g.t] : bad }); },
    tick(T, g) {
      if (g.ph === "choose") return this.go(T, g, g.w2[0]); if (!g.hs?.length || T.now() >= g.endAt) return this.open(T, g);
      const w = [...g.word], left = w.map((_, i) => i).filter(i => !g.op.includes(i)); g.op.push(T.pick(left)); g.hs.shift(); g.due = g.hs[0] || g.endAt;
    },
    gone(T, g, id) { if (id === g.t) T.begin("draw", g); },
    bot: (T, g, id) => g.ph === "choose" && id === g.t ? ["word", 0, 1500] : g.ph === "draw" && id !== g.t && !(id in g.v) ? ["say", T.rnd(3) ? T.pick(C.DRAW) : g.word, 9000 + T.rnd(16000)] : null,
  },
  chain: {
    n: "以訛傳訛", f: "party", min: 3, keep: 3, phones: 1, mins: 8, o: ["一般", "矇眼", "二十秒", "仿畫"], oh: ["", "畫的時候，放開手指線就不見了，翻本子才看得到自己畫了什麼。", "寫、畫、猜各二十秒，開「慢慢來」各三十秒。", "第一個人看字畫，後面的人看六秒就要憑印象再畫一張，最後一個人猜原本那句話。要四個人以上，不然就照一般的玩。"], d: "寫一句，傳給下一個人畫，再傳給下一個人猜，看最後歪成什麼。",
    lead: 3,
    how: ["接到字就畫，接到圖就猜。", "翻完本子投給帶歪的人，不能投自己。", "最高票各喝一口，全桌同票免喝。",
      "先挑一句怪話，也可以自己寫。", "仿畫模式一路畫，最後一位才猜。"],
    // md：1 矇眼、2 快手、3 仿畫（中間每個人都是看圖再畫，最後一個人才猜）
    secs: (g, ph) => g.md === 2 ? 20 : ph !== "draw" ? 45 : g.md === 3 && g.i > 0 ? 66 : 80,
    start(T) { const ids = T.shuf(T.ids), md = T.opt === 3 && ids.length < 4 ? 0 : T.opt, n = md === 3 ? Math.min(ids.length, 6) : ids.length < 5 ? 3 : 5; return { ph: "write", ids, n, md, i: 0, books: ids.map(() => []), opt: chainOptions(T, ids), ...clock(T, md === 2 ? 20 : 45) }; },
    need: (T, g) => g.ph === "show" ? null : g.ids.filter(i => T.on(i)),
    at: (g, p) => { const k = g.ids.indexOf(p); return k < 0 ? null : (k - g.i + g.n * g.ids.length) % g.ids.length; },
    book(g, r, i) {
      if (g?.ph === "end" && r === g.r && Number.isInteger(i) && g.books?.[i]?.length === g.n)
        return { t: "book", r, i, pages: g.books[i] };
    },
    sum: g => g.books.map(b => [b[0]?.[1], b.at(-1)?.[1], b.map(x => x[0])]),
    hide(g, id) {
      const k = this.at(g, id); g.opt = g.ph === "write" ? g.opt[id] : null;
      if (k !== null && (g.ph === "draw" || g.ph === "guess")) { const b = g.books[k]; g.see = b.at(-1); /* 仿畫：前面的人沒畫，就給他看原本那句話 */ if (g.md === 3 && g.ph === "draw" && !g.see[1].length) g.see = b[0]; }
      if (g.ph === "show") g.cur = g.books[g.b].slice(0, g.k + 1); if (g.ph === "vote") g.sum = this.sum(g); delete g.books;
    },
    act(T, g, p, a, x) {
      if (a === "more" && g.ph === "show" && (p === T.S.host || T.S.mode === "solo")) return this.tick(T, g);
      if (!g.ids.includes(p) || p in g.v) return;
      if (a === "text" && (g.ph === "write" || g.ph === "guess") && text(x, 24)) g.v[p] = text(x, 24);
      if (a === "ink" && g.ph === "draw") { const d = sketch(x); if (d) g.v[p] = d; }
      if (a === "vote" && g.ph === "vote" && g.ids.includes(x) && x !== p) g.v[p] = x;
    },
    open(T, g) {
      if (g.ph === "vote") { const c = tally(g.v), lose = c.top.length >= g.ids.filter(i => T.on(i)).length ? [] : c.top.filter(i => T.P(i)); T.drink(lose, 1, "把話傳歪了"); return T.end({ lose, c: c.c, sum: this.sum(g), printable: true, opt: null }); }
      g.ids.forEach(p => { const b = g.books[this.at(g, p)]; b.push([p, g.v[p] ?? (g.ph === "write" ? g.opt[p][0] : g.ph !== "draw" ? "（完全看不懂）" : Array.isArray(b.at(-1)[1]) ? b.at(-1)[1] : [])]); });
      if (g.i + 1 < g.n) { const ph = g.md === 3 ? g.i + 2 < g.n ? "draw" : "guess" : g.ph === "draw" ? "guess" : "draw"; return T.go({ ph, i: g.i + 1, v: {}, ...clock(T, this.secs(g, ph)) }); }
      T.go({ ph: "show", b: 0, k: 0, v: {}, endAt: 0, due: T.now() + 4000 });
    },
    tick(T, g) {
      if (g.ph !== "show") { if (g.ph === "vote" && !Object.keys(g.v).length) return T.end({ lose: [], c: {}, sum: this.sum(g), printable: true, opt: null }); return this.open(T, g); }
      if (g.k + 1 < g.n) {
        const many = g.ids.length > 7, last = g.k + 2 === g.n;
        const ms = last ? (many ? 5500 : 7000) : (many ? 2100 : 3500);
        return T.go({ k: g.k + 1, due: T.now() + ms });
      }
      if (g.b + 1 < g.books.length) return T.go({ b: g.b + 1, k: 0, due: T.now() + (g.ids.length > 7 ? 2400 : 3000) });
      T.go({ ph: "vote", v: {}, ...clock(T, 40) });
    },
    gone() {},
    bot: (T, g, id) => id in g.v || !g.ids.includes(id) ? null : g.ph === "write" ? ["text", g.opt[id][0]] : g.ph === "draw" ? ["ink", [[0, 9, 200, 200, 800, 800], [1, 9, 800, 200, 200, 800]], 3000] : g.ph === "guess" ? ["text", T.pick(C.WHO) + T.pick(C.DO), 3000] : g.ph === "vote" ? ["vote", T.pick(g.ids.filter(i => i !== id))] : null,
  },
  sheep, quip, sign, brow, soup, gossip,

  // ───── 聊真心 ─────
  letter: {
    n: "匿名信", f: "talk", min: 3, mins: 8, d: "每人寫一封不具名的信，一封一封猜是誰寫的。",
    lead: 3,
    how: ["照題目寫一句話，別署名。", "逐封猜作者，作者也投票掩護。", "猜錯各喝一口，全猜對換作者喝。",
      "連線時間到不足兩封就收回保密。", "逐封猜每人合計最多三口。", "最後兩封一起拆，作者以外的人配對。", "配錯另喝一口，全對換兩位作者喝。"],
    time(T, s) {
      const endAt = T.now() + s * 1000;
      return T.S.mode === "room" ? { endAt, due: endAt + 400 } : {};
    },
    tick(T, g) {
      if (g.ph === "show") return this.unseal(T, g, g.box, g.i + 1);
      if (g.ph === "write" && Object.keys(g.v).length < 2) return T.pause();
      this.open(T, g);
    },
    start(T) { return { ph: "write", ...this.time(T, 100), q: T.draw("letter", C.LETTER), box: [], i: 0 }; }, need: (T, g) => g.ph === "write" || g.ph === "read" ? T.ids : g.ph === "pair" ? T.ids.filter(i => !g.duo.includes(i)) : null,
    hide(g, id) { const sh = g.ph === "show", pr = g.ph === "pair"; g.who = g.box.slice(g.i).map(b => b[0]).sort(); g.mine = g.box[g.i]?.[0] === id; g.box = g.box.map((b, j) => [sh && j === g.i ? b[0] : "", j <= g.i || pr ? b[1] : ""]); if (sh) g.v = g.sv; },
    act(T, g, p, a, x) { if (a === "text" && g.ph === "write" && text(x, 60)) g.v[p] = text(x, 60); if (a === "vote" && g.ph === "read" && g.box.some(b => b[0] === x)) g.v[p] = x; if (a === "vote" && g.ph === "pair" && !g.duo.includes(p) && (x === 0 || x === 1)) g.v[p] = x; if (a === "more" && g.ph === "show") this.unseal(T, g, g.box, g.i + 1); },
    // 剩最後兩封，又有別人能猜，就一起拆。不然最後一封用刪的就知道
    unseal(T, g, box, i) { const duo = box.slice(i).map(b => b[0]).sort(); if (box.length - i === 2 && T.ids.some(p => !duo.includes(p))) return T.go({ ph: "pair", ...this.time(T, 40), box, i, duo, v: {}, lose: [] }); T.go({ ph: "read", ...this.time(T, 35), box, i, v: {} }); },
    open(T, g) { if (g.ph === "write") { if (Object.keys(g.v).length < 2) return; return this.unseal(T, g, T.shuf(Object.entries(g.v)), 0); }
      if (g.ph === "pair") { const y = g.box[g.i][0] === g.duo[0] ? 0 : 1, o = Object.keys(g.v), bad = o.filter(i => g.v[i] !== y), lose = !o.length ? [] : bad.length ? bad : g.duo.filter(i => T.P(i)); o.forEach(i => g.duo.forEach(d => T.knew(i, d, g.v[i] === y))); if (lose.length) T.drink(lose, 1, bad.length ? "配錯信" : "被認出來了"); T.win(o.filter(i => g.v[i] === y)); return T.end({ lose, pr: 1, bad }); } const w = g.box[g.i][0], o = Object.keys(g.v).filter(i => i !== w), bad = o.filter(i => g.v[i] !== w); o.forEach(i => T.knew(i, w, g.v[i] === w)); const hot = o.length && !bad.length, cap = i => (g.sp?.[i] || 0) < 3, lose = (hot ? [w] : bad).filter(cap), full = bad.filter(i => !cap(i));
      if (bad.length > (g.trick?.miss || 0)) g.trick = { i: g.i, miss: bad.length, votes: o.length };
       T.drink(lose, 1, hot ? "被認出來了" : "猜錯作者"); g.sp = { ...g.sp }; lose.forEach(i => g.sp[i] = (g.sp[i] || 0) + 1); T.win(o.filter(i => g.v[i] === w)); const last = g.i >= g.box.length - 1; if (last) T.end({ lose, full }); else T.go({ ph: "show", ...this.time(T, hot || bad.length === o.length ? 8 : 6), lose, full, sv: g.v }); },
    gone(T, g, id) { if (g.ph !== "write") delete g.v[id]; if (g.ph === "pair" && !this.need(T, g).length) T.end({ lose: [], pr: 1, bad: [] }); }, bot: (T, g, id) => g.ph === "pair" ? g.duo.includes(id) || id in g.v ? null : ["vote", T.rnd(2), 2500 + T.rnd(3000)] : id in g.v ? null : g.ph === "write" ? ["text", T.pick(["我其實很怕打雷", "偷偷把鬧鐘關掉又睡著", "希望你們少遲到一點", "上次的帳其實我忘了付", "我有寫日記的習慣"])] : g.ph === "read" ? ["vote", (T.pick(g.box.slice(g.i).filter(b => b[0] !== id)) || g.box[g.i])[0]] : null,
  },
  likely, never, minor, know, wave, deep,
};
export const has = k => typeof k === "string" && Object.hasOwn(GAMES, k);
