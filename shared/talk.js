// 知己（拍胸脯）、心電感應（猜左右保命）、深聊到打烊（我也是、幫忙追問）
import * as C from "./content.js";
export const FOLLOW = ["你最先想到哪個畫面？", "你怎麼會先想到這個？", "這件事讓你想到哪個地方？", "剛剛講到哪裡，你自己最有感？", "這個答案裡，哪個小地方最像你？", "有哪個細節我們一定猜不到？", "你剛剛差點說出口的另一個答案是什麼？", "剛剛哪句話最難講清楚？", "剛剛那段要配個音效，你會怎麼配？", "誰聽了最可能跟你唱反調？", "在座的誰最能懂？", "誰聽完會說「我就知道你會這樣講」？", "換一桌人，你還會這樣講嗎？", "這讓你想起身邊哪個人？", "第一次見面的人可能會誤會什麼？", "認識你很久的人聽完，可能會補充哪個細節？", "你猜在座誰的答案跟你差最多，差在哪？", "這題你最想聽誰接著答？", "幾歲的你會完全不同意現在的答案？", "這跟你小時候想的有什麼不一樣？", "你記得自己從什麼時候開始這樣想嗎？", "今天的心情對你的答案有什麼影響？", "過幾年再抽到這題，你希望什麼沒變？", "要是過幾年想法變了，你猜是發生了什麼事？", "最近有哪件小事讓你特別想這樣回答？", "你這個想法受誰影響最多？", "你平常就這樣，還是這次比較特別？", "換成哪種情況，你就會改口？", "有沒有哪個例外也值得講一下？", "這裡面你最在乎的那個細節是什麼？", "你對剛才哪一點最有把握？", "要是只能留一句話，你最想讓我們記住哪句？", "講完以後，哪個地方你想換個說法？", "剛才哪一段你覺得可以再聊久一點？", "你希望我們接下來問哪個部分？", "如果要舉個生活裡的例子，你會想到什麼？", "真的碰上了，你覺得自己會照剛才說的做嗎？", "有哪一點連你自己講出來都覺得意外？", "剛剛哪一段你最想問大家「你們也會嗎」？", "如果把剛剛那段畫成一張圖，你會先畫什麼？",
  "你如果在家族群組講這件事，誰會先回？", "換作是星期一早上，你會怎麼答？",
  "有沒有人跟你一起經歷過，卻記成另一個版本？", "要幫這段下個新聞標題，你會怎麼寫？",
  "這段如果拍成八點檔，廣告要插在哪裡？", "有哪一句用台語講才夠味？",
  "要帶我們去現場看看，你會先指哪裡？", "誰會想聽你把哪一段講得更仔細？",
  "當時要是有人遞紙條給你，你想看到上面寫什麼？", "哪道菜最搭剛才那段故事？",
  "這答案有哪裡跟你家裡的習慣有關？", "如果只能用一個動作回答，你會比什麼？",
  "有沒有一首歌，一放你就想到這件事？", "誰最適合幫你把剛才那段演出來？",
  "你會拿哪張貼圖替這段收尾？", "要把這段講給小學生聽，你會怎麼講？"];
C.BANK.follow = FOLLOW;

const lead = (T, prev) => T.spotlight ? T.spotlight(prev) : prev.t ? T.next(prev.t) : T.any;

export const know = {
  n: "知己", f: "talk", min: 2, mins: 3, d: "主角選真心話，其他人猜。很有把握就拍胸脯。",
  lead: 3,
  how: ["主角照實選，其他人猜他的答案。", "猜錯各喝一口，兩人玩也一樣。", "有人拍胸脯猜錯，只罰拍錯的人各喝兩口。",
    "至少兩人猜卻全錯，只罰主角一口。", "有把握就先拍胸脯再選。", "拍胸脯猜對，主角也喝一口。"],
  start(T, prev) { return { ph: "pick", q: T.draw("know", C.KNOW), t: lead(T, prev), bd: {} }; }, need: T => T.ids,
  act(T, g, p, a, x) { if (a !== "vote") return; const [i, b] = Array.isArray(x) ? x : [+x, 0]; if (![0, 1, 2, 3].includes(i)) return; g.v[p] = i; (g.bd ||= {})[p] = b && p !== g.t ? 1 : 0; },
  // 等不到主角選，就換下一個人當主角
  fillIn(T, g) { if (!(g.t in g.v)) T.begin("know", g); },
  open(T, g) {
    if (!(g.t in g.v)) return; const o = Object.keys(g.v).filter(i => i !== g.t), bad = o.filter(i => g.v[i] !== g.v[g.t]), good = o.filter(i => !bad.includes(i)), bd = g.bd || {}, fall = bad.filter(i => bd[i]), sure = good.filter(i => bd[i]); o.forEach(i => T.knew(i, g.t, good.includes(i)));
    const deep = o.length > 1 && !good.length, lose = fall.length ? fall : deep ? [g.t] : sure.length ? [...bad, g.t] : bad, n = fall.length ? 2 : 1;
    if (lose.length) T.drink(lose, n, fall.length ? "拍胸脯還猜錯" : deep ? "藏太深" : sure.length ? "主角陪喝" : "不夠懂他"); T.win(good); T.end({ lose, n, fall, sure, bad });
  },
  gone(T, g, id) { delete g.v[id]; if (g.bd) delete g.bd[id]; if (id === g.t) T.begin("know", g); }, bot: (T, g, id) => id in g.v ? null : ["vote", [T.rnd(4), T.rnd(6) ? 0 : 1]],
};

// 依 WAVE 題序，由左到右各備五個生活例子。
const HINT = `催繳單 洗碗精 雙人傘 手寫卡片 海邊求婚
加薪 午餐 吵架 刷爆卡 偷開爸媽的車
塑膠袋 茶葉蛋 便當 龍蝦 私人飛機
吹泡泡 溜滑梯 夾娃娃 泡湯 發年終
打呵欠 剝香蕉 騎車 拉小提琴 書法
橡皮筋 保溫瓶 電鍋 限量球鞋 金箔冰淇淋
拍背 摸頭 握手 拍桌 砸椅子
辦離婚 逛家具店 看電影 逛夜市 海邊看夕陽
排隊 讀報 散步 鬼屋 高空彈跳
發票號碼 昨天的午餐 畢旅 初吻 婚禮
白飯 吐司 溏心蛋 香菜 榴槤
羽毛 翻書 聊天 果汁機 鞭炮
排隊買空氣 滑短片 打電動 學做菜 陪家人
呼叫器 錄音帶 牛仔褲 無線耳機 智慧眼鏡
鞋帶鬆了 忘帶傘 鑰匙不見 手機泡水 廚房失火
舔鞋底 啃鉛筆 偷挖冰淇淋 偷瞄訊息 偷看鏡子
冰棒 冰豆漿 白開水 烤地瓜 滾燙的火鍋
寫日記 看書 逛街 烤肉 打麻將
白開水 麥茶 豆漿 濃湯 濃縮果汁
揮手 問路 叫錯名字 跌進水溝 婚禮喊錯名
筷子顏色 點什麼菜 遲到 欠錢不還 偷刷信用卡
棉花 豆腐 橡皮擦 木頭 鑽石
床不放人 鬧鐘沒響 塞車 火車停駛 颱風假
出口標誌 菜單 發票 保單 量子力學
指甲變色 找到遙控器 聽懂貓叫 飛行 時間倒轉
炸豬油渣 炸雞 泡麵 烤魚 水煮青菜
倒垃圾日 洗車日 繳費日 報到日 結婚紀念日
走音的鬧鈴 廣告歌 店歌 畢業歌 全桌會唱的歌
喝水 拆包裹 搬椅子 搬冰箱 湊麻將桌
眨眼 紅綠燈 暑假 房貸 鑽石
布偶 氣球 雷聲 停電 床底的腳步聲
影印文件 顧店 開咖啡店 試吃甜點 領薪水環遊世界
插隊 搶話 點頭 幫忙開門 鞠躬道謝
破掉的杯子 難喝的咖啡 宵夜 奶茶 睡前滑手機
冰屋 駱駝 捷運 機車瀑布 藍白拖
空盒子 贈品筆 馬克杯 演唱會門票 機票
吃早餐 晨跑 洗衣服 吃鹽酥雞 看流星雨
記帳 比價 抽籤 搶限量鞋 半夜訂機票
垃圾桶 停車場 巷口 海邊 櫻花雨
打招呼 交換名片 合照 借錢 借牙刷
床底怪獸 打針 考試 帳單 房貸
臭襪子 汗衫 白飯 烤麵包 桂花
羽毛 硬幣 水壺 冰箱 貨櫃車
蝸牛 散步 單車 高鐵 閃電
灰塵 芝麻 拳頭 大象 月球
化石 古董 二手書 新鞋 剛出廠的車
白紙 棉布 牛仔褲 亮片裙 水晶吊燈
棉花糖 蛋糕 鮮奶 無糖茶 黑咖啡
沙漠 餅乾 毛巾 雨衣 游泳池
乒乓球 雞蛋 飯糰 鉛筆 縫衣針
臨時演員 廣告配角 偶像劇男二 年度影后 國際巨星
忘了開鏡頭 社團作業 賀歲片 影展首獎 讓人看完鼓掌的片
例會紀錄 冷笑話 諧音梗 模仿班導 主持人自己破功
水溝蓋 仙人掌 刺蝟 小貓 打噴嚏的幼犬
繳費通知 口頭道謝 畢業合照 手寫家書 走失的狗回家
漏水的雨傘 香蕉盒 便利貼 洗衣機 電燈
抄電話簿 摺紙 地理 家政 急救
泡麵 煎蛋 炒飯 小籠包 佛跳牆
路人 替身 最好的朋友 第一男配角 英雄本人
詐騙犯 插隊的人 路人 讓座的人 救命恩人
徒手挖隧道 手抄名單 查字典 用試算表 自動澆花
螞蟻 兔子 狗 牛 大象
綿羊 兔子 家貓 野狗 鱷魚
鯊魚 老虎 蜥蜴 倉鼠 幼犬
沙漠 森林 沙灘 珊瑚礁 深海魚
稻田 菜園 老街 百貨公司 摩天大樓
石磨 算盤 電鍋 掃地機器人 自駕車
臥室 走廊 陽台 露台 操場
刨冰 電風扇 雨傘 熱可可 暖暖包
曬棉被 野餐 逛街 泡湯 雨鞋
打卡 開會 洗衣服 睡到中午 全家露營
相親 滑交友軟體 買電影票 穿情侶裝 拍婚紗
杯麵 飯糰 披薩 火鍋 辦桌
蛋餅 燒餅 牛肉麵 鹽酥雞 深夜豆漿
肉鬆 滷肉 煎蛋 炒蛤蜊 烏魚子
牙膏 甜湯 白飯 花生 鹽酥雞
糖果 餅乾 車輪餅 三明治 排骨便當
烤香腸 蚵仔煎 牛肉麵 牛排 松露套餐
寫情書 逛公園 看電影 玩密室 戴頭盔玩虛擬實境
畢業紀念冊 滑板 帆布鞋 保溫杯 老花眼鏡
哭鼻子 堆積木 煮飯 抱孫 辦大壽
呼吸 公園散步 叫外送 換車 買房
整張床 電鍋 雨傘 充電線 護照
垃圾場 工地旁 夜市樓上 公園旁 海景別墅
戰區 轉機地 鄰國 美食之旅的目的地 蜜月首選
壞掉的售票機 冷門攤位 早餐店 名店 限量球鞋首賣
太陽從西邊出來 中頭獎 撿到錢 塞車 手機跳通知
徒手摘星 海底撈針 擲硬幣 烤吐司 按下電燈開關
道具鈔 假髮 舞台劇 現場轉播 本人到場
抽籤 看手相 天氣預報 目擊證人 監視器畫面
換電池 補扣子 通馬桶 修冷氣 修電梯
拾金不昧 排隊 留座位 插隊 偷拿捐款箱
打噴嚏 忘記回訊息 遲到 放鴿子 出賣朋友
說快到了 謊報身高 假裝生病 偽造學歷 冒名頂替
喜歡的菜 童年糗事 考試分數 薪水 朋友託付的秘密
鉛筆 雨傘 外套 手機 牙刷
自己走音 髮型 身高 前任 親人過世
枕邊話 圖書館 餐桌 教室 操場集合
衛生紙花色 杯子顏色 午餐 約定時間 救命藥
整理相簿 洗車 回訊息 趕末班車 關瓦斯
躺平 刷牙 散步 爬樓梯 跑馬拉松
摸棉花 蚊子咬 撞桌角 踩積木 牙痛
紙杯 積木 火鍋 打翻油漆 灑滿地的亮粉
領獎 揮手 自我介紹 清唱 即席演講
白吐司 吃剩的飯 洗碗槽 發霉的便當 蟑螂爬到嘴邊
透明杯 玻璃門 上鎖的抽屜 地下密室 幽浮
躺沙發 切豆腐 騎車 走鋼索 徒手攀岩
襪子破洞 便當袋 墨鏡 重機 開戰鬥機
念錯客戶名字 忘帶名片 照稿念 主動備份 現場修好故障
買到空箱 過期票 原價便當 買一送一 免費升等
沒底的杯子 紀念幣 擺鐘 雨傘 衛生紙
用完就丟的餐具 塑膠袋 紙袋 環保杯 走路上班
睡衣 拖鞋 牛仔褲 襯衫 燕尾服
泳衣 睡褲 短褲 牛仔褲 襯衫
廚餘 半杯奶茶 明信片 茶葉 鳳梨酥
喜帖 情書 公仔 生日卡 歸還他的書
前任名字 便利商店條碼 卡通頭像 紀念日期 自己畫的圖
帳號密碼 菜單 品牌名 閃電 無敵快炒隊
火警警報 鬧鐘 廣告曲 鋼琴曲 雨聲
離職計畫 薪水 興趣 午餐 專案進度
床上祕密 前任 流行語 旅遊 養生
不想起床 追劇 聚餐 搬家 發燒
排隊繳稅 同事午餐 看電影 牽手散步 燭光晚餐
倒垃圾 買早餐 撿到錢 雨中重逢 追著飛機告白
賴床 吃糖 點餐 自己報稅 繳房貸
撿零錢 等公車 叫車 包場 搭私人飛機
擊掌 拍肩 擁抱 牽手 求婚
怎麼稱呼 住哪裡 幾歲 薪水 存款
耳語 悄悄話 點菜 叫賣 求救
徒手飛行 辭職 開店 修水管 洗碗
急用金 瓦斯 洗髮精 防曬乳 免費試用品
手 餐具 床單 抱枕 遙控器
襪子 牙刷 鞋子 書桌 鑄鐵鍋
蛀牙 垃圾 作業 朋友 假期
過期鮮奶 輪胎 牛仔褲 木家具 陳年醋
看說明書 照食譜 徒手抓分量 閉眼認香料 自創菜色
刮刮樂 擲骰子 麻將 籃球 體操
血型 酒窩 節奏感 口音 打字
恐龍化石 古畫 老錢幣 舊唱片 二手衣
絨毛熊 積木 水槍 球棒 武士刀
扳手 剪刀 檯燈 花瓶 壁畫
洋芋片 軟糖 喉糖 維他命 處方箋上的藥
游泳 騎車 散步 洗碗 躺著
貢丸湯 玉米濃湯 粥 紅豆水 白飯
高麗菜 小黃瓜 番茄 酪梨 西瓜
壞掉的插座 傳真機 紙本地圖 筷子 輪子
跌進水溝 穿反衣服 唱歌 變魔術 徒手救人
搖籃曲 暖被窩 看電影 冰水 濃咖啡
按摩 洗澡 聚餐 面試 等放榜
插隊 搶麥克風 陌生人 請客的人 幫忙搬家的人
熬夜 滑短片 放空 閱讀 解數學題
錯過末班車 衝動購物 剪瀏海 早點睡 救人
咬指甲 賴床 喝咖啡 散步 刷牙
碗摔破 烏鴉叫 下雨 彩虹 喜鵲報喜
菜市場編號 諧音梗 小名 花名 家人取的名字
臨時工 外送員 家教 攝影師 夢想的工作
紙飛機 三明治 木椅 冰箱 晶片
送別時唱的歌 失戀情歌 校歌 生日歌 奪冠隊歌
注音鍵盤 藍白拖 珍珠奶茶 泡麵 白開水
毛筆 腳踏車 手機 飛天汽車 星際列車
稻田 山頂 飛機 太空站 黑洞
爆米花 洋芋片 披薩 熱湯 帶殼螃蟹
鬧鐘 地圖 相機 牙刷 擁抱
瓶裝水 門票 花時間陪伴 信任 回憶`.split("\n");
function waveHint(T, g) {
  const i = C.WAVE.findIndex(q => q[0] === g.q[0] && q[1] === g.q[1]);
  const slot = Math.floor((g.tg - 9 + T.rnd(19)) / 20);
  return (HINT[i] || "").split(" ")[Math.max(0, Math.min(4, slot))] || "巷口的早餐店";
}
export const wave = {
  n: "心電感應", f: "wit", min: 2, mins: 3, d: "出題人看目標給提示，其他人照提示轉指針。",
  lead: 3,
  how: ["出題人看紅點給提示，別說數字。", "轉指針猜位置，差十格內免喝。", "剩下比距離，差最遠各喝一口。",
    "像偏熱就說烤地瓜，可換題一次。", "連線有兩人以上猜，平均取整數。", "再猜紅點在平均的左邊還是右邊。", "剛好在平均兩邊都算。", "猜對邊就免喝，剩下的人比距離。", "並列最遠一起喝。", "全都差超過二十五格，只罰出題人。"], lc: "一支手機猜完位置就直接比，沒有猜左右。",
  start(T, prev) { return { ph: "clue", q: T.draw("wave", C.WAVE), tg: 8 + T.rnd(85), t: lead(T, prev), clue: "" }; },
  hide(g, id) { if (id !== g.t) delete g.tg; }, need: (T, g) => g.ph === "guess" ? T.ids.filter(i => i !== g.t) : g.ph === "side" ? T.ids.filter(i => i in g.no) : null,
  act(T, g, p, a, x) {
    if (g.ph === "clue" && p === g.t) { if (a === "clue" && !C.hasNum(x)) T.go({ ph: "guess", clue: C.text(x, 24) }); if (a === "swap" && !g.sw) T.go({ q: T.draw("wave", C.WAVE), tg: 8 + T.rnd(85), sw: 1 }); }
    if (a === "guess" && g.ph === "guess" && p !== g.t) g.v[p] = Math.max(0, Math.min(100, Math.round(+x) || 0));
    if (a === "lr" && g.ph === "side" && p in g.no && (x === 0 || x === 1)) g.v[p] = x;
  },
  open(T, g) {
    if (g.ph === "side") return this.fin(T, g, g.no, g.v);
    const L = Object.values(g.v); if (T.local || L.length < 2) return this.fin(T, g, g.v, null);
    T.go({ ph: "side", no: g.v, av: Math.round(L.reduce((a, b) => a + b, 0) / L.length), v: {}, endAt: T.now() + 25000, len: 25, due: T.now() + 25700 });
  },
  // 猜對邊就保命。每個人都差超過二十五格是出題的人的問題，跟猜哪邊無關
  fin(T, g, no, sd) {
    const e = Object.entries(no).map(([i, x]) => [i, Math.abs(x - g.tg)]), mi = Math.min(...e.map(x => x[1])), safe = sd ? e.map(x => x[0]).filter(i => g.tg === g.av ? i in sd : sd[i] === (g.tg > g.av ? 1 : 0)) : [], r = e.filter(x => !safe.includes(x[0]) && x[1] > 10), m = Math.max(0, ...r.map(x => x[1])), all = mi > 25, lose = all ? [g.t] : r.filter(x => x[1] === m).map(x => x[0]);
    e.forEach(x => T.knew(x[0], g.t, x[1] <= 10)); if (lose.length) T.drink(lose, 1, all ? "提示太爛" : "差最遠"); T.win(e.filter(x => x[1] === mi && !all).map(x => x[0])); T.end({ lose, v: no, sd, safe: all ? [] : safe });
  },
  tick(T, g) { this.open(T, g); },
  gone(T, g, id) { delete g.v[id]; if (id === g.t) return T.begin("wave", g); if (g.no) { delete g.no[id]; const L = Object.values(g.no); if (!L.length) return T.begin("wave", g); /* 平均變了，左右重猜 */ const av = Math.round(L.reduce((a, b) => a + b, 0) / L.length); if (av !== g.av) T.go({ ph: "side", av, v: {}, endAt: T.now() + 25000, due: T.now() + 25700 }); } },
  bot: (T, g, id) => g.ph === "clue" && id === g.t ? ["clue", waveHint(T, g), 2600] : g.ph === "guess" && id !== g.t && !(id in g.v) ? ["guess", Math.max(0, Math.min(100, g.tg - 24 + T.rnd(25) + T.rnd(25)))] : g.ph === "side" && id in g.no && !(id in g.v) ? ["lr", T.rnd(2), 2000 + T.rnd(4000)] : null,
};

export const deep = {
  n: "深聊到打烊", f: "talk", min: 1, mins: 10, free: 1, d: "輪流聊一題，有同感就接著說。",
  localHow: ["輪到你就先說，全場題輪流聊。", "不想答就換題或換人。", "隨時能換杯，這款不罰喝。",
    "按「幫我追問」就有話題。"],
  lead: 3,
  how: ["輪到你就先說，全場題輪流聊。", "不想聊可換題或換人，不用解釋。", "沒有輸贏，誰都不用喝。",
    "按「我也是」，再按「換我答」。", "想接話就按「幫我追問」。", "四杯是四種深度，連線由房主換杯。"],
  // 講過最少次的人先講，合菜分三段也不會一直輪到同一批
  who(T, prev) { const n = T.S.dt ??= {}, c = i => n[i] || 0, m = Math.min(...T.ids.map(c)), L = T.ids.filter(i => c(i) === m), x = prev.t && L.includes(T.next(prev.t)) ? T.next(prev.t) : T.pick(L); n[x] = c(x) + 1; return x; },
  remember(g) {
    const recap = g.recap ||= { total: 0, counts: {}, last: [] };
    recap.total++;
    const first = g.startedBy || g.t;
    recap.counts[first] = (recap.counts[first] || 0) + 1;
    const item = { q: g.q.replace("【全場】", ""), n: Object.keys(g.m2 || {}).length };
    if (item.n > (recap.best?.n || 0)) recap.best = item;
    recap.last = [...recap.last.slice(-2), item];
  },
  start(T, prev) { const lv = T.S.lv; return { ph: "talk", recap: prev.ph === "talk" ? prev.recap : null, lv, t: this.who(T, prev), q: T.draw("deep" + lv, C.DEEP[lv]), m2: {}, fu: null }; },
  act(T, g, p, a, x) {
    if (a === "closeTalk" && (T.local || p === T.S.host)) {
      this.remember(g);
      return T.end({ lose: [], m2: {}, fu: null });
    }
    const fresh = { m2: {}, fu: null, startedBy: null };
    if (a === "swap") T.go({ q: T.draw("deep" + g.lv, C.DEEP[g.lv]), ...fresh });
    if (a === "joinTalk" && p !== g.t && g.m2?.[p] && T.on(p)) T.go({ t: p, startedBy: g.startedBy || g.t, fu: null });
    if (a === "pass") {
      const others = T.ids.filter(i => i !== g.t);
      if (others.length) {
        const t = T.pick(others);
        T.go({ t, fu: null, m2: Object.fromEntries(Object.entries(g.m2 || {}).filter(([i]) => i !== t)) });
      }
    }
    if (a === "lv" && [0, 1, 2, 3].includes(x) && (T.S.mode !== "room" || p === T.S.host)) { T.S.lv = x; T.go({ lv: x, q: T.draw("deep" + x, C.DEEP[x]), ...fresh }); }
    if (a === "me2" && p !== g.t) { g.m2 ||= {}; if (x === 0) delete g.m2[p]; else g.m2[p] = 1; }
    if (a === "ask") g.fu = [p, T.draw("follow", FOLLOW)];
  },
  gone(T, g, id) { if (g.m2) delete g.m2[id]; if (id === g.t) T.begin("deep", g); },
};
