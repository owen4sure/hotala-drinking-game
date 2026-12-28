// 主持人：把題目唸出來、報誰喝、順便虧一句。
// 只唸全桌都看得到的東西，誰的祕密都不唸。只用裝置自己的離線語音，名字和大家寫的內容不會送出去。
import { pace } from "../shared/engine.js";
import { MEAT } from "../shared/sheep.js";
import { GAMES } from "../shared/games.js";
import { REVEAL } from "../shared/quip.js";
import { RULES } from "../shared/react.js";
import { store } from "./net.js";
import { isMuted, duck } from "./audio.js";

// 喝的理由對到專屬的虧法；{n} 是要喝的人
export const WHY = {
  被魔王灌倒: ["魔王站著，你們躺著。", "說好的分工呢？全桌一起喝。", "就差那麼一點，下次記得擋。"],
  被打倒魔王的人點名: ["{n}，英雄說你要喝。", "打倒魔王，還是逃不過朋友。", "{n}，你剛剛是不是得罪人了？"],
  藏太深: ["{n}，你藏這麼深，朋友都不認識你了。", "沒有人猜對。{n}，你要不要重新自我介紹？"],
  不夠懂他: ["原來你們沒有想像中那麼熟。", "認識這麼久，還是猜錯。", "回去多聊聊天吧。"],
  猜錯作者: ["朋友寫的字都認不出來。", "猜錯了，作者正在偷笑。"],
  最高票: ["大家手指都指著你，連商量都不用。", "民意很清楚。", "票數不會騙人。", "投你的人都在忍笑。"],
  自己認了: ["認得乾脆，喝得也乾脆。", "不掙扎，有風度。", "心裡有數的人最好相處。"],
  罪證確鑿: ["全桌都是證人，找不到人判。", "想上訴，連法官都投你。"],
  冤枉好人: ["證據不足，證人自己喝。", "亂告人是要付出代價的。", "下次先想好證據再投。"],
  上訴失敗: ["本來一口，硬要變兩口。", "越描越黑，加倍。", "大家聽完，更相信了。"],
  有自知之明: ["認識自己，還順便拉一個。", "被挑到的那個，你最無辜。"],
  換邊還站錯: ["有人偷偷換邊，害了整邊。", "聰明反被聰明誤，兩口。"],
  猜得太離譜: ["你把大家想成什麼樣子了。", "對朋友的認識，還要加強。"],
  "做過，或猜太離譜": ["有做過的，也有想太多的，一起喝。", "敢做的跟亂猜的，都有份。"],
  撞碗撞輸了: ["撞到鐵板了。", "碗沒翻，自己先翻了。"],
  碗被撞翻了: ["好好的一碗，被撞成這樣。", "人在桌邊坐，碗從旁邊飛過來。"],
  兩個碗一起破: ["兩敗俱傷，一起喝。", "碎碎平安，一人一口。"],
  壞了規矩: ["規矩是大家定的。", "忘了今晚的規矩。", "嘴巴比腦袋快。"],
  話說太滿: ["說好的零點三秒呢。", "話說太滿，酒也倒滿。"],
  有人賭中了: ["有人算得比時鐘還準，輸家加倍。", "賭中的人笑，墊底的人喝。"],
  被看穿的人點名: ["眾人皆醉他獨醒，被點名了。", "全場只有一個人看懂，他點你。"],
  配錯信: ["信送錯人了。", "認字，沒認人。"],
  起鬨失敗: ["起鬨沒成功，自己先喝。", "看熱鬧也要付門票。"],
  被抓到或抓錯: ["抓人或被抓，總有人要喝。", "演技跟眼力，差一點。"],
  挑到高粱: ["六選一也能挑到，真會挑。兩口。", "這杯不是茶。兩口，慢慢來。", "高粱找到主人了。"],
  拍胸脯還猜錯: ["胸脯白拍了，兩口。", "話說太滿，酒也倒滿。", "一個人扛下來，很有義氣。"],
  主角陪喝: ["被看得這麼透，主角陪一口。", "真的很懂你，這杯一起喝。"],
  站錯邊: ["少數不一定錯，但是要喝。", "你跟大家想的不一樣，很有個性。", "孤單的時候，至少還有酒。"],
  平手: ["一半一半，那就一起喝。", "誰都沒說服誰。"],
  真的做過: ["敢做敢當，喝吧。", "有故事的人請舉杯。", "這題晚點要細講。", "原來不是只有你。"],
  默契最差: ["你們兩個，真的認識嗎？", "一個演不出來，一個猜不出來，剛剛好。", "默契這種東西，喝一杯就有了。"], 猜得比較少: ["演技需要加強，先喝再說。", "講了那麼多，還是沒聽懂。"],
  最冷的一句: ["這句話一出來，冷氣可以關了。", "謝謝你讓大家涼快一下。", "這句留著下次不要用。"],
  被唬爛了: ["講得跟真的一樣，你也就信了。", "你平常是不是也很好騙？", "詐騙電話最喜歡你這種人。"],
  猜得太離譜: ["這個數字是怎麼想出來的？", "差得有點遠，遠到要坐車。", "你的直覺需要休息一下。"],
  炸彈爆了: ["砰！在你手上爆的，不要看別人。", "話講到一半就炸了。", "下次講快一點。"],
  開到地雷: ["那瓶有人搖過，不是我。", "噴了，衛生紙在旁邊。", "這麼多瓶，你偏偏挑這瓶。"],
  放棄挑戰: ["不想講沒關係，喝了就過。", "嘴巴閉得很緊，那就用來喝。"],
  沒猜出來: ["畫家已經盡力了。", "這幅畫，只有畫家自己看得懂。"], 沒人看得懂: ["沒有人看懂，這叫當代藝術。", "畫得很有想法，可惜只有你知道。"],
  把話傳歪了: ["原本的話，早就不知道傳去哪裡了。", "八卦就是這樣來的。"],
  吹破牛皮: ["牛皮吹破了。", "骰子不會說謊，你會。"], 抓錯人: ["抓錯人了，人家是清白的。", "冤枉好人，要喝。"],
  被鬼抓走: ["天亮了，你還留在旅社裡。", "鬼說你留下來陪他。", "退房時間到了，你走不掉。"],
  被白板猜中: ["一個字都沒有，還是被他猜到了。", "你們講得太清楚了，他聽一聽就會了。"], 被臥底騙了: ["臥底就坐在你們旁邊，沒有人發現。", "演技太好了，頒獎給他。"], 臥底被抓: ["演到一半就穿幫了。", "臥底先生小姐，請喝。"],
  被認出來了: ["偷喝還被抓到。", "嘴角的泡沫沒有擦乾淨。"], 冒牌畫家被抓: ["一看就知道不是本人畫的。"], 被冒牌畫家混過去: ["冒牌的混過去了，你們都沒看出來。"],
  搶杯分數最低: ["手比腦子還快，結果都拍錯。", "杯子都被拿光了，你還在想。", "反應慢半拍，喝也可以慢慢喝。"],
  分數最低: ["總要有人墊底，謝謝你。", "分數不高，心意有到。", "熱身結束，下一局才算真的。"],
  走得最近: ["你家就在門口嗎？", "走沒幾步就躺下了。"], 跑在最後面: ["前面的人已經回到家了。", "風景有沒有看清楚？"], 最後送到: ["菜都涼了，你才到。", "客人已經給一顆星了。"],
  最早沒位子坐: ["站著也很好，幫助消化。", "椅子就在那裡，你偏偏往外跑。"], 最早踩空出局: ["地板不見了，你也不見了。", "走路要看路。"], 最早被炸出局: ["第一個飛出去，姿勢很漂亮。"], 最早出局: ["第一個下班，辛苦了。", "來得快，去得也快。"],
  躲避球輸了: ["球是用來躲的，不是用臉接的。", "國小體育老師會很難過。"], 瓶蓋最少: ["瓶蓋都打到牆壁上了。"], 坦克分數最低: ["你的坦克是來觀光的嗎？"], 水球分數最低: ["你的衣服可以擰出一杯水。", "水球沒丟到人，自己先溼了。"],
  滑酒杯分數最低: ["杯子滑到隔壁桌去了。"], 掉進麻辣鍋: ["整隊下鍋，麻辣剛剛好。", "鍋底加料了，謝謝你們。"], 廚房炸了: ["廚房沒了，今天只能叫外送。", "全部的人一起洗碗。"], 出菜比較慢: ["客人等到都睡著了。"],
  太敷衍: ["誠意不夠，喝一口補。", "評審不滿意，下次認真一點。"],
  不敢射: ["不敢射也是一種選擇，喝吧。"], 射歪了: ["門那麼大，你射到天上去。"], 撞到門柱: ["撞到門柱，兩倍，聽聲音就痛。"], 沒押中: ["你押的那隻蝦，中途停下來休息。"], 押到最後一名: ["你押的蝦還在路上。"],
  三次都不是: ["問了三次都不是，換個方向想。", "這個方向是死路，喝一口再出發。"], 換一個提示: ["提示不是免費的，大家喝。", "腦袋打結了，用酒來解。"], 猜錯了: ["故事編得不錯，但不是這碗。", "講得很有自信，可惜是錯的。"], 湯被喝光了: ["湯底見光了，沒猜到的補一口。", "人家喝湯，你們喝酒。"], 招牌沒人要: ["這塊招牌，路過的狗都不看。", "{n}，你的店還沒開就倒了。", "招牌掛上去，客人全跑了。"], 沒人猜到: ["這碗湯，沒有人喝得完。", "真相一直都在碗底。"],
  提示太爛: ["這個提示，連你自己都猜不到。"], 差最遠: ["你們兩個不在同一個頻道。"], 差最多: ["八秒而已，你數到明天去了。", "心裡的時鐘該換電池了。"], 菜被搶光了: ["菜都被夾走了，剩下一片薑。"], 點到假酒: ["老闆說那瓶沒有賣。"], 最後的國王: ["國王到齊，全場敬你。"], 被指定: ["人家指名找你，不能不給面子。", "被點到名了，笑一個。"],
};
export const ROAST = ["不要看旁邊，就是你。", "喝慢一點，沒有人跟你搶。", "這杯記在你頭上。", "大家給一點掌聲。", "願賭服輸，喝吧。", "表情不要那麼委屈。", "酒是涼的，心也是涼的。", "下一局再討回來。", "輸了沒關係，姿勢要好看。", "拍照的朋友可以準備了。", "不用裝沒聽到。", "先喝，再檢討。", "配一口菜，再配一口水。", "老闆都替你緊張。", "今天的運氣，好像還在路上。", "好的，現場有請。", "乾脆的人，運氣會比較好。", "喝完記得笑一下。", "不要跟杯子講話，喝就好。", "可以換成無酒精的，不能換人。", "這一口，敬你的勇氣。", "全桌都在等你。", "你剛剛是不是說你很強？", "再輸一次就有感情了。"];
const SOFT = ["不要看旁邊，就是你。", "大家給一點掌聲。", "願賭服輸，喝吧。", "表情不要那麼委屈。", "下一局再討回來。", "輸了沒關係，姿勢要好看。", "拍照的朋友可以準備了。", "喝完記得笑一下。"];
const TEAM = ["整隊一起，誰都不要怪誰。", "輸也要輸得整整齊齊。", "檢討會等一下再開，先喝。", "隊友是自己選的，喝吧。", "對面那隊笑得很開心。"], ALL = ["全桌一起，沒有人可以笑別人。", "一個都跑不掉。", "難得這麼有默契。", "杯子舉高，一起來。"], AGAIN = ["{n}，又是你。", "{n}，你今天是不是跟酒約好了？", "{n}，要不要換個位子坐？"], OPEN = ["下一款，{g}。", "來玩{g}。", "再來，{g}。", "接下來是{g}。"];

const bag = {}; const pick = (k, L) => { let b = bag[k]; if (!b?.length) b = bag[k] = L.map((_, i) => i).sort(() => Math.random() - .5); return L[b.pop()]; };
const NUM = "零一兩三四五六七八九十".split(""), num = n => NUM[n] || n;
// 名字裡的表情符號唸出來會變成一長串，先拿掉；題目的空格唸成「什麼什麼」
const say = s => String(s ?? "").replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, "").replace(/【全場】/g, "每個人都要回答。").replace(/[＿_]+/g, "什麼什麼").replace(/[「」『』【】〈〉《》]/g, " ").replace(/([。？！，])[。，]+/g, "$1").trim();
const names = L => L.length < 3 ? L.join("和") : L.slice(0, -1).join("、") + "，還有" + L.at(-1);
export const nameOf = (S, i) => say(S.players.find(p => p.id === i)?.name).slice(0, 12) || "這位";
const crowd = (S, who) => { const on = S.players.filter(p => p.on).map(p => p.id), rest = on.filter(i => !who.includes(i)); return who.length > 2 && !rest.length ? "全桌" : who.length > 4 && rest.length < 3 ? `除了${names(rest.map(i => nameOf(S, i)))}，全桌` : who.length > 4 ? `這${num(who.length)}位` : names(who.map(i => nameOf(S, i))); };

// 現在該唸什麼。回傳 [這一刻的代號, 要唸的話]；代號沒變就不再唸。「｜」後面的提醒每款只講第一次
export function cue(S) {
  const g = S.g, k = S.game, N = i => nameOf(S, i);
  if (S.rcp) return ["rcp" + S.rcp.id, `打烊了，今晚的收據印好了。${S.rcp.aw?.length ? `${say(S.rcp.aw[0][0])}，${say(S.rcp.aw[0][1])}。` : ""}喝酒不開車，回家路上小心。`];
  if (!g && S.lob && S.lob !== "water" && S.at) {
    const stage = pace(S), last = Math.max(0,...Object.values(S.last || {}));
    const intro = ["先來一道", "熱起來了，換道菜，", "全桌一起來，", "先喝水，慢慢來，", "收桌前再聊一下，"][stage];
    if (!last || pace(S,last) !== stage) return ["lob"+S.lob, intro+GAMES[S.lob].n+"。"+say(GAMES[S.lob].d)];
  }
  if (!g) return S.lob === "water" ? ["water", "中場休息。先喝一杯水，吃點東西，人齊了再繼續。"] : S.lob ? ["lob" + S.lob, () => pick("open", OPEN).replace("{g}", GAMES[S.lob].n) + say(GAMES[S.lob].d)] : null;
  const at = (k === "soup" ? [k, g.ph, g.ti, g.n, g.by, g.lastCall] : [k, g.r, g.ph, g.i, g.n]).join(), T = {
    seat: () => g.ph === "count" && "音樂停了搶凳，出局還能嚇人！",
    snake: () => g.ph === "count" && "拖著吃酒滴，別撞蟲身和鍋邊！",
    rush: () => g.ph === "count" && "照口令做，失手後下一關多五分！",
    bang: () => g.ph === "count" && "到圈就敲，斷拍後敲準能接回！",
    run: () => g.ph === "count" && "單跳過關，存一次第三跳！",
    stack: () => g.ph === "count" && "疊出完美，落空能重放一次！",
    roach: () => g.ph === "count" && "打中金的，點空一次不斷連擊！",
    catch: () => g.ph === "count" && "搶第一隻蝦，擋一次辣椒！",
    tray: () => g.ph === "count" && "掉到剩一杯，守住金圈賺雙倍！",
    order: () => g.ph === "count" && "剩一命，整輪全對能補命！",
    tug: () => g.ph === "count" && g.boost !== undefined && "注意鼓面，雙倍拍要拉準！",
    never: () => g.ph === "pick" && `我從來沒有，${g.q}。｜做過的，老實承認。`,
    likely: () => g.ph === "pick" ? `誰最有可能，${g.q}？` : g.ph === "plea" || g.ph === "pal" ? "開票了，看看最高票是誰。" : g.ph === "jury" && `${N(g.t)}不服。證人請舉證，其他人來判。`,
    minor: () => g.ph === "pick" ? `二選一。${g.q[0]}，還是，${g.q[1]}？` : g.ph === "swap" && `${num(g.cnt[0]).replace("兩", "二")}比${num(g.cnt[1]).replace("兩", "二")}。要不要偷偷換邊？`,
    know: () => g.ph === "pick" && `${g.q[0].replace("{n}", N(g.t))}${g.q.slice(1).map((x, i) => `${num(i + 1).replace("兩", "二")}，${x}。`).join("")}`,
    letter: () => g.ph === "write" ? g.q : g.ph === "read" ? `第${num(g.i + 1).replace("兩", "二")}封信。上面寫著，${g.box[g.i]?.[1]}。是誰寫的？` : g.ph === "pair" ? `最後兩封一起拆。第一封，${g.box[g.i]?.[1]}。第二封，${g.box[g.i + 1]?.[1]}。哪封是誰的？` : g.ph === "show" && `答案是，${N(g.box[g.i]?.[0])}。`,
    gossip: () => { const e = g.L?.[g.i]; return g.ph === "pick" ? "每個人都有一題秘密題目，偷偷點一個人。" : g.ph === "name" ? `${N(e.p)}點了${N(e.x)}。${N(e.x)}，想知道題目嗎？` : g.ph === "show" && (e.r === "safe" ? "沒掀開，永遠是秘密。" : e.q); },
    sheep: () => g.ph === "flip" ? `${N(g.by)}要掀${N(g.last.p)}的蓋子！` : g.ph === "cup" ? `${g.lie ? "掛羊頭，被抓到了" : "貨真價實，冤枉人了"}。${N(g.t)}，挑一杯。` : g.ph === "play" && !g.last && `今天的招牌，${MEAT[g.d]}。從${N(g.t)}開始上菜。｜裡面是什麼都沒關係，嘴巴說是${MEAT[g.d]}就對了。`,
    soup: () => g.ph === "ask" ? g.lastCall ? `時間到，最後一猜。${g.H[g.n - 1] || g.f}` : (g.n ? `第${num(g.n).replace("兩", "二")}個提示。${g.H[g.n - 1]}` : g.f + "｜一個一個問，湯主只能回答是，或不是。") : g.ph === "guess" ? `${N(g.by)}說知道了，請講。` : g.ph === "end" && !g.left && `湯底是，${g.bt}`,
    deep: () => g.ph === "talk" && (/【全場】/.test(g.q) ? "" : `${N(g.t)}，`) + g.q,
    gate: () => g.ph === "flip" ? `${N(g.t)}押${num(g.bet)}口，開牌！` : g.ph === "give" && (g.lone ? `只有${N(g.lone)}押對！換${N(g.lone)}點名。` : `進了！${N(g.t)}，選一個人喝。`),
    brow: () => g.ph === "ready" ? `${N(g.t)}猜，${g.by?.length > 2 ? "全隊" : names((g.by || []).map(N))}演。${N(g.t)}先選一類。｜選完把手機貼在額頭上。` : g.ph === "recap" && `時間到，${N(g.t)}猜對${num(g.n)}個。`,
    quip: () => g.ph === "write" ? "兩個人答同一題，把空格填完，越好笑越好。" : g.ph === "vote" ? `${g.q}。${g.box.join("。還是，")}。｜投給最好笑的。` : g.ph === "show" && (g.cur.win < 0 ? "平手！" : g.cur.tb ? `平手！${N(g.cur.p[g.cur.win])}的先被投，加二十分。` : g.cur.full ? `全部的票，都給${N(g.cur.p[g.cur.win])}。神回覆！` : `${N(g.cur.p[g.cur.win])}拿下這題。`),
    fib: () => g.ph === "write" ? g.q + "。｜編一個假的騙大家。" : g.ph === "vote" && `哪一個是真的？${g.box.map(b => b[0]).join("。")}。`,
    far: () => g.ph === "guess" ? g.q : g.ph === "bet" && "押最準的數字，押對也能救押你的人。",
    haunt: () => g.ph === "ask" && (!g.hx || g.hx === "swap") && g.q,
    bottle: () => g.ph === "ready" ? `${N(g.from)}轉，沒被點過的優先。` : g.ph === "choose" ? `${N(g.t)}，就是你。真心話，還是大冒險？` : g.ph === "card" ? g.q : g.ph === "judge" && `大家評評看，${N(g.t)}過關嗎？`,
    timer: () => g.ph === "play" && g.rs > 1 && `${["先按再停，停了可以喊假秒數", "第二回合，小心假時鐘", "最後一回合，按住不放，誤差兩倍"][g.rd]}。`,
    king: () => g.ph === "slap" ? "搶拍！" : g.ph === "do" ? `國王命令${N(g.to)}，${g.q}` : g.ph === "mate" ? `${N(g.t)}，選一個酒伴。` : g.ph === "rule" ? `${N(g.t)}要立規矩了。` : g.ph === "play" && g.rule && g.c % 13 === 10 && `新規矩，${g.rule}。`,
    bowl: () => g.ph === "boot" ? `${N(g.t)}最小！要認，還是去撞別人的碗？` : g.ph === "boom" && `${N(g.bt[0])}撞${N(g.bt[1])}的碗！`,
    shrimp: () => { const Z = ["阿紅", "小藍", "金寶", "青仔", "紫姐"]; if (g.ph === "hand" && g.now) return `${Z[g.now.indexOf(Math.max(...g.now))]}領先！要不要動手腳？`; if (g.ph === "call") return `${Z[g.rk[0]]}第一名！先別開獎，抓一個人，猜他押哪一隻。`; if (g.ph !== "race") return false; const h = g.hands?.[0]; return h ? `抓到了，${N(h[0])}${h[1] > 0 ? "幫" : "潑"}了${Z[Math.abs(h[1]) - 1]}！` : g.leg === 1 ? "開跑！" : "這次沒有人動手腳。"; },
    mine: () => g.ph === "dare" ? `${N(g.by)}請${N(g.t)}開${num(g.b + 1)}號。敢不敢？` : g.ph === "give" ? `連開三瓶都沒事！${N(g.t)}，選一個人喝。` : g.ph === "play" && g.op?.length === 0 && !g.last && `十二瓶裡面，有三瓶被搖過。${N(g.t)}先開。`,
    bomb: () => g.ph === "set" ? `主題是，${g.q}。從${N(g.t)}開始。` : g.ph === "run" && (g.back ? `不算！退回去給${N(g.t)}。` : g.tw && g.tn === g.n && (g.tw.k === "swap" ? `換主題！${g.q}。` : g.tw.k === "rev" ? "反方向！" : `現在開始，${g.tw.t}。`)),
    wave: () => g.ph === "side" ? "指針都出來了。紅心在平均的左邊，還是右邊？" : g.ph === "guess" && g.clue && `${N(g.t)}的提示是，${g.clue}。`,
    react: () => g.ph === "rule" && (g.i ? "" : "五回合，盯緊快你一名的人。") + (g.i === 4 ? "最後一回合，分數加倍。" : "") + RULES[g.k].t + "。",
    spy: () => g.ph === "talk" ? g.t ? (g.i ? `換${N(g.t)}。` : `從${N(g.t)}開始，一個人說一句。`) : "都講完了，吵一吵，誰怪怪的？" : g.ph === "vote" ? "投票，誰是臥底？" : g.ph === "guess" ? `${N(g.t)}是白板！給你最後一次機會，大家的詞是什麼？` : g.ph === "out" && (g.last ? `${N(g.last)}出局。${g.lastSpy ? "抓到一個，還有一個。" : "不是臥底，冤枉了。"}` : "平手，沒有人出局。"),
    sneak: () => g.ph === "night" ? "天黑請閉眼。" : g.ph === "talk" && "天亮了，有人偷喝。",
    draw: () => g.ph === "draw" && `${N(g.t)}開始畫，大家快猜。`,
    stroke: () => g.ph === "vote" && "畫完了，誰是冒牌畫家？",
    sign: () => g.ph === "draw" ? "每個人畫一個圖案，等一下會變成招牌。" : g.ph === "write" ? "幫怪店取名字，越怪越好。" : g.ph === "make" ? "別人的圖，配別人的字，拼一塊招牌。" : g.ph === "vote" ? `${g.two[0].t}。對上，${g.two[1].t}。｜想走進哪一家？` : g.ph === "show" && `${g.two[g.w].t}，留下來。`,
    chain: () => g.ph === "show" && "來看看，話是怎麼傳歪的。",
  }[k]; const t = T?.(); return t ? [at, say(t), g.ph === "show" && (k === "quip" || k === "sign") ? REVEAL(Object.keys(k === "quip" ? g.cur.v : g.sv).length) : 0] : null;
}
let last = "", row = 0;
export function drinks(S, o) {
  if (o.who.some(i => S.players.find(p => p.id === i)?.sips >= 8)) return "這回看手機，換水或飲料就好。";
  const one = o.who.length === 1, id = o.who.join(); row = id === last ? row + 1 : 0; last = id; const all = S.players.filter(p => p.on).every(p => o.who.includes(p.id)) && o.who.length > 2, W = WHY[o.why] || (/^整隊/.test(o.why) ? TEAM : []);
  const dry = o.who.filter(i => S.players.find(p => p.id === i)?.dry).length, j = dry ? pick("soft", SOFT) : one && row > 0 ? pick("again", AGAIN) : all ? pick("all", ALL) : W.length && Math.random() < .75 ? pick("w" + o.why, W) : pick("r", ROAST), who = crowd(S, o.who);
  if (o.ns) return `${o.who.slice(0, 3).map(i => nameOf(S, i) + num(o.ns[i]) + "口").join("，")}${o.who.length > 3 ? "，其他人看手機" : ""}。${j.startsWith("{n}，") ? j.replace("{n}，", "") : ""}`;
  return `${who}，喝${num(o.n)}口${dry === o.who.length ? "飲料" : ""}。${j.startsWith("{n}，") && who === crowd(S, o.who) ? j.replace("{n}，", "") : j.replace("{n}", who)}`;
}

// ── 說話 ──
const syn = () => { try { return window.speechSynthesis; } catch { return null; } };
let voice, live = null, tm, told, after = null;
const NICE = /美佳|mei-?jia|yating|雅婷|hanhan|zhiwei|premium|enhanced|增強|優質/i, BAD = /eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|奶奶|爺爺/i;
export function choose(L) { const z = L.filter(v => v.localService !== false && /^(zh|cmn)/i.test(v.lang) && !/hk|yue|canton/i.test(v.lang + v.name)), p = v => (/tw|hant/i.test(v.lang) ? 4 : 0) + (NICE.test(v.name) ? 2 : 0) - (BAD.test(v.name) ? 1 : 0); return z.sort((a, b) => p(b) - p(a))[0] || null; }
const load = () => { const v = choose(syn()?.getVoices?.() || []); if (v) voice = v; }; load(); try { syn()?.addEventListener?.("voiceschanged", load); } catch {}
// iPhone 要先在手指碰到畫面時講過一次，之後才肯自己開口
const wake = () => { const s = syn(); if (!s) return; load(); try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; s.speak(u); } catch {} }; ["touchend", "click", "keydown"].forEach(e => addEventListener(e, wake, { once: true, passive: true }));

export const canTalk = () => !!syn() && !!voice;
// 有電視就由電視講，沒有就房主的手機講；自己跟電腦練的時候預設安靜
export const mine = c => c.mode === "room" ? (c.fan ? false : c.tv ? !!c.screen : !!c.S && c.S.host === c.me && !c.screen) : true;
export const hostOn = c => { const v = store.get("host"); return v === null || v === undefined ? c.mode !== "solo" : !!v; };
export function setHost(v) { store.set("host", v ? 1 : 0); if (!v) hush(); }
export function hush() { clearTimeout(tm); after = null; if (live) { live = null; duck(false); try { syn()?.cancel(); } catch {} } }
function speak(t, ms = 0) {
  hush(); if (!t || !canTalk() || isMuted() || document.hidden) return;
  // 剛喊停就馬上講，有些瀏覽器會吞掉，隔一下再開口
  tm = setTimeout(() => { try { const u = new SpeechSynthesisUtterance(t); u.voice = voice; u.lang = voice.lang; u.rate = 1.08; u.pitch = 1.04; live = u; duck(true); u.onend = u.onerror = () => { if (live !== u) return; live = null; duck(false); const n = after; after = null; if (n) speak(n); }; syn().speak(u); } catch { live = null; duck(false); } }, 90 + ms);
}
addEventListener("visibilitychange", () => { if (document.hidden) hush(); });
const hint = new Set(); let now; const ready = s => mine(s) && hostOn(s) && canTalk() && !isMuted();
// 坐下來的那一刻不補唸，之後每換一個階段唸一次
export function follow(s, toast) { const q = s.S && cue(s.S), k = q ? q[0] : ""; if (now === undefined || k === now) { now = k; return; } now = k; if (!q) { if (live && s.S?.g?.ph !== "end") hush(); return; } if (!ready(s)) return; { const [a, b] = (typeof q[1] === "function" ? q[1]() : q[1]).split("｜"), z = s.S.game + s.S.g?.ph; speak(b && !hint.has(z) ? a + b : a, q[2]); if (b) hint.add(z); } if (!told && !store.get("hostTip")) { told = 1; store.set("hostTip", 1); toast?.("主持人會幫忙唸題目，不想聽可以從選單關掉"); } }
// 一局還沒完（像剛公布是誰寫的），等上一句講完再報；已經結束就直接打斷
export function tell(s, o) { if (!ready(s)) return; const t = drinks(s.S, o); if (live && s.S.g?.ph !== "end") after = t; else speak(t); }
export function hello(s) { if (hostOn(s)) speak("好，今晚的題目由我來唸。"); }
export function reset() { hush(); now = undefined; hint.clear(); last = ""; row = 0; }
