// 主持人：把題目唸出來、報誰喝、順便虧一句。
// 只唸全桌都看得到的東西，誰的祕密都不唸。只用裝置自己的離線語音，名字和大家寫的內容不會送出去。
import { pace } from "../shared/engine.js";
import { GAMES } from "../shared/games.js";
import { RULES } from "../shared/react.js";
import { store } from "./net.js";
import { isMuted, duck } from "./audio.js";

// 喝的理由對到專屬的虧法；{n} 是要喝的人
export const WHY = {
  點數最小: ["碗敲得很響，點數倒是很小。"], 偷喝被抓: ["杯子還沒放下就被抓到了。"],
  全桌漏投: ["沒人投票，台上兩人各喝一口。"],
  表演平手: ["兩人一樣好笑，一起喝一口。"],
  國王沒叫完號: ["叫號時間到。"],
  對決落敗: ["勝負揭曉，下一位國王準備！"],
  "沒交、猜錯或被認出": ["原來是你寫的！"],
  拖最多單: ["這桌等到快打烊啦。"], "同分，跳過加犯規較多":["題數打平，少失誤的贏。"], 猜中總題數較少: ["下次換個提示試試吧。"], 未開始或離席:["有人沒跟上。"], 默契挑戰差一點: ["就差一點默契。"],
  撐最短: ["這杯端得有點斜。"], 點對最少: ["老闆，菜單再拿來一下。"], 疊最矮: ["這疊蒸籠剛好一人份。"],
  槍戰最低分: ["瓶蓋都打到哪去了？"], 跑得最少: ["再催一下油門吧。"], 掉下桌最多次: ["桌底的杯子都交給你了。"],
  整隊坦克分數最低: ["下次一起包抄。"], 整隊瓶蓋最少: ["瓶蓋都被對面撿走了。"], 整隊槍戰最低分: ["下次記得一起瞄準。"],
  整隊送太慢: ["外送到了，熱炒都涼了。"], 整隊踩空最多次: ["這隊腳下沒地板啦。"], 整隊掉下桌最多次: ["這邊整排杯子都下桌了。"],
  整隊被炸最多次: ["這隊一起飛出去了。"], 整隊沒坐到最多次: ["這隊只好站著吃了。"],
  酒蟲輸隊: ["下鍋前先比比長短。"], 酒蟲最短: ["這鍋的酒滴下次多撈幾滴。"], 離席或沒出手: ["這局只罰本人。"], 沒有操作: ["這局沒出手，下一局記得動起來。"],
  沒偷喝夠: ["桶裡還剩太多啦。"], 十題後離鬼最近: ["鬼就在你背後。"],
  發呆太久: ["菜都上完了，還在想啊？"], 三隊墊底: ["這一戰先讓另外兩隊得意。"],
  輸了對抗賽: ["這場輸了，下場討回來。"], 對抗賽季軍: ["第三名也有謝幕時間。"],
  五回合沒打倒魔王: ["五回合打完，魔王還站著。"],
  愛心用完: ["沒擋住，愛心用完了。"],
  不夠懂他: ["原來你們沒有想像中那麼熟。", "認識這麼久，還是猜錯。", "回去多聊聊天吧。"],
  "沒寫、被認出或被指定": ["署名揭曉！"],
  最高票: ["大家手指都指著你，連商量都不用。", "民意很清楚。", "票數不會騙人。", "投你的人都在忍笑。"],
  壞了規矩: ["規矩是大家定的。", "忘了今晚的規矩。", "嘴巴比腦袋快。"],
  三輪合計贏最少盤: ["下次別太相信上家啦。"], 沒出菜或沒猜: ["這盤羊肉有點可疑。"],
  站錯邊: ["少數不一定錯，但是要喝。", "你跟大家想的不一樣，很有個性。", "孤單的時候，至少還有酒。"],
  同題票少或沒寫: ["這句話一出來，冷氣可以關了。", "謝謝你讓大家涼快一下。", "這句留著下次不要用。"],
  分數最低或棄權: ["講得跟真的一樣，你也就信了。", "你平常是不是也很好騙？", "詐騙電話最喜歡你這種人。"],
  猜得最遠: ["這個數字是怎麼想出來的？", "差得有點遠，遠到要坐車。", "你的直覺需要休息一下。"],
  炸彈爆了: ["砰！在你手上爆的，不要看別人。", "話講到一半就炸了。", "下次講快一點。"],
  踩到地雷: ["那瓶有人搖過，不是我。", "噴了，衛生紙在旁邊。", "這麼多瓶，你偏偏挑這瓶。"],
  猜錯: ["牌不聽你的，喝吧。", "那疊是你養大的，自己收。"],
  放棄挑戰: ["不想講沒關係，喝了就過。", "嘴巴閉得很緊，那就用來喝。"],
  總分最低: ["畫家已經盡力了。", "這幅畫，只有畫家自己看得懂。"], 沒人猜中: ["沒有人看懂，這叫當代藝術。", "畫得很有想法，可惜只有你知道。"],
  交白卷: ["這一頁留給大家想像了。"], 原作者指定: ["這一口，原作者請的。"],
  吹破牛皮: ["牛皮吹破了。", "骰子不會說謊，你會。"], 抓錯人: ["抓錯人了，人家是清白的。", "冤枉好人，要喝。"],
  被鬼追上: ["天亮了，你還留在旅社裡。", "鬼說你留下來陪他。", "退房時間到了，你走不掉。"],
  被臥底騙了: ["臥底就坐在你們旁邊，沒有人發現。", "演技太好了，頒獎給他。"], 臥底被抓: ["演到一半就穿幫了。", "臥底先生小姐，請喝。"],
  冒牌畫家被抓: ["一看就知道不是本人畫的。"], 抓錯冒牌畫家: ["冒牌的混過去了，你們都沒看出來。"],
  搶杯分數最低: ["這回墊底，下回再搶。", "喝慢點，下一局再拚。"],
  分數最低: ["總要有人墊底，謝謝你。", "分數不高，心意有到。", "熱身結束，下一局才算真的。"],
  跑得最短: ["大家在路口等你！", "下次一起搭車吧！"], 最後送到: ["菜都涼了，你才到。", "客人已經給一顆星了。"],
  沒坐到最多次: ["站著也很好，幫助消化。", "椅子就在那裡，你偏偏往外跑。"], 踩空最多次: ["地板不見了，你也不見了。", "走路要看路。"], 被炸最多次: ["鞭炮響了，姿勢很漂亮。"],
  躲避球最低分: ["下一球看準再丟。"], 瓶蓋最少: ["瓶蓋都打到牆壁上了。"], 坦克分數最低: ["你的坦克是來觀光的嗎？"], 水球最低分: ["再來一場，換你堵路。"], 水球輸隊: ["下回分頭堵住路口。"],
  滑酒杯分數最低: ["杯子滑到隔壁桌去了。"], 掉進麻辣鍋: ["整隊下鍋，麻辣剛剛好。", "鍋底加料了，謝謝你們。"], 出菜比較慢: ["客人等到都睡著了。"],
  總分最低: ["三張都開了，總分見真章。"], 喊價逾時: ["十五秒到了，這手算被抓。"],
  沒按停: ["時間到，下一局記得按停。"], 整局沒選: ["整局沒選，這次算最後。"],
  力氣最小: ["下回看準鼓邊再點。"],
  押到最後一名: ["這隻蝦還在散步啦。"],
  沒交招牌或被指定: ["招牌掛好，點名啦！"], 猜中湯主喝:["破案了！"], 時間到沒破案: ["真相一直都在碗底。"],
  提示太爛: ["這個提示，連你自己都猜不到。"], 差最遠: ["你們兩個不在同一個頻道。"], 誤差最多: ["心裡的時鐘該換電池了。"], 菜被搶光了: ["菜都被夾走了，剩下一片薑。"], 點到假酒: ["老闆說那瓶沒有賣。"],
};
for (const game of Object.values(GAMES)) {
  if (game.score) WHY["整隊" + game.why] = WHY[game.why];
}
export const ROAST = ["不要看旁邊，就是你。", "喝慢一點，沒有人跟你搶。", "這杯記在你頭上。", "大家給一點掌聲。", "願賭服輸，喝吧。", "表情不要那麼委屈。", "酒是涼的，心也是涼的。", "下一局再討回來。", "輸了沒關係，姿勢要好看。", "拍照的朋友可以準備了。", "不用裝沒聽到。", "先喝，再檢討。", "配一口菜，再配一口水。", "老闆都替你緊張。", "今天的運氣，好像還在路上。", "好的，現場有請。", "乾脆的人，運氣會比較好。", "喝完記得笑一下。", "不要跟杯子講話，喝就好。", "可以換成無酒精的，不能換人。", "這一口，敬你的勇氣。", "全桌都在等你。", "你剛剛是不是說你很強？", "再輸一次就有感情了。"];
const SOFT = ["不要看旁邊，就是你。", "大家給一點掌聲。", "願賭服輸，喝吧。", "表情不要那麼委屈。", "下一局再討回來。", "輸了沒關係，姿勢要好看。", "拍照的朋友可以準備了。", "喝完記得笑一下。"];
const TEAM = ["整隊一起，誰都不要怪誰。", "輸也要輸得整整齊齊。", "檢討會等一下再開，先喝。", "隊友是自己選的，喝吧。", "對面那隊笑得很開心。"], ALL = ["全桌一起，沒有人可以笑別人。", "一個都跑不掉。", "難得這麼有默契。", "杯子舉高，一起來。"], AGAIN = ["{n}，又是你。", "{n}，你今天是不是跟酒約好了？", "{n}，要不要換個位子坐？"], OPEN = ["下一款，{g}。", "來玩{g}。", "再來，{g}。", "接下來是{g}。"];

const bag = {}; const pick = (k, L) => { let b = bag[k]; if (!b?.length) b = bag[k] = L.map((_, i) => i).sort(() => Math.random() - .5); return L[b.pop()]; };
const NUM = "零一兩三四五六七八九十".split(""), num = n => NUM[n] || n;
// 名字裡的表情符號唸出來會變成一長串，先拿掉；題目的空格唸成「什麼什麼」
const say = s => String(s ?? "").replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, "").replace(/【全場】/g, "每個人都要回答。").replace(/[＿_]+/g, "什麼什麼").replace(/[「」『』【】〈〉《》]/g, " ").replace(/([。？！，])[。，]+/g, "$1").trim();
const names = L => L.length < 3 ? L.join("和") : L.slice(0, -1).join("、") + "，還有" + L.at(-1);
export const nameOf = (S, i) => say(S.players.find(p => p.id === i)?.name) || "這位";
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
  const at = (k==="sneak"?[k,g.r,g.ph,g.peek]:k === "deep" ? [k,g.ph,g.q] : k === "soup" ? [k, g.ph, g.ti, g.n, g.by, g.lastCall] : [k, g.r, g.ph, g.i, g.n]).join(), T = {
    timer: () => g.ph==="count" && "準備，心裡數"+num(g.goal/100)+"秒。",
    never: () => g.ph === "pick" && `${g.q}。｜猜猜全桌幾人做過。`,
    likely: () => g.ph === "point" ? `誰最有可能，${g.q}？數三秒一起指。` : g.ph === "pick" && `誰最有可能，${g.q}？`,
    minor: () => g.ph === "pick" && `二選一。${g.q[0]}，還是，${g.q[1]}？`,
    know: () => g.ph === "pick" && g.q[0].replace("{n}", N(g.t)),
    letter: () => g.ph==="write"?g.q:g.ph==="read"?g.box[g.i][1]+"，誰寫的？":g.e&&Object.keys(g.e.named||{}).length?Object.entries(g.e.named).map(([p,x])=>N(p)+"點"+N(x)+"喝").join("、"):g.e&&g.e.authors.map(N).join("、")+"寫的，"+(g.e.caught?"過半猜中，作者喝一口。":"換作者點人。"),
    gossip: () => g.ph==="pick"?!g.sealed&&"挑一句，改成你的口氣。":g.ph==="guess"?"大家猜，誰寫給你的？":g.ph==="show"&&g.q+"，"+N(g.t)+(g.log?.slice(0,-1).some(e=>e.lost===g.t)?"已經要喝了。":"喝一口。"),
    sheep: () => g.ph==="check"?"大家吃還是掀？":g.ph==="play"?"看真假，選一句話，騙過下家贏一盤。":g.ph==="show"&&"第"+g.round+"輪揭曉！",
    soup: () => g.ph==="ask"?g.last?N(g.asked?.[g.asked.length-1])+"，"+g.last:"開口問湯主。"+g.f:g.ph==="who"?"誰猜中了？":g.ph==="end"&&g.bt,
    deep: () => g.ph === "talk" && g.q.replace("【全場】",""),
    gate: () => g.ph === "flip" && "第"+num(g.rd||1).replace("兩","二")+"輪，大家一起開牌！",
    nine: () => g.ph === "pick" && `換${N(g.t)}猜。`,
    brow: () => g.ph==="ready"&&N(g.t)+"猜，"+(g.coop?"大家給線索，意思對就算。":"隊友按猜對，對手抓犯規。"),
    quip: () => g.ph==="write"?"填一句最好笑的。":g.ph==="vote"&&g.q+g.box.join("，還是，"),
    fib: () => g.ph==="write"?g.q+"，每騙一人加一分。":g.ph==="vote"?"哪個是真的？"+(g.house?"店家也掰了"+g.house+"個。":""):g.ph==="end"&&"答案是"+g.a,
    far: () => g.ph === "guess" && g.q,
    raid: () => g.ph === "ask" && `這拳需要${num(g.k)}面盾。`,
    haunt: () => g.ph === "ask" && g.q,
    bottle: () => g.ph === "ready" ?g.count?`換${N(g.from)}點酒瓶。`:`${N(g.from)}點一下酒瓶。` : g.ph === "choose" ? `${N(g.t)}，就是你。真心話，還是大冒險？` : g.ph === "card" && g.q,
    king: () => g.ph === "do" && (g.acting?`${N(g.pair?.[g.actor||0])}演十秒，${g.q}`:"台下投給比較好笑的那位。"),
    mine: () => g.ph === "play" && g.op?.length === 0 && !g.last && `看瓶蓋避雷，踩雷就出局。`,
    bomb: () => g.ph === "set" && `${N(g.t)}先喊，${g.q}。`,
    wave: () => g.ph === "side" ? "指針都出來了。紅心在平均的左邊，還是右邊？" : g.ph === "guess" && g.clue && `${N(g.t)}的提示是，${g.clue}。`,
    react: () => g.ph === "rule" && RULES[g.k].t + "。",
    spy: () => g.ph === "talk" ? "一起寫一句，別讓人猜到你的詞。" : g.ph === "vote" ? (g.runoff ? "同票再選，再平臥底贏。" : "投票，誰是臥底？") : g.ph === "out" && g.last && `${N(g.last)}出局。${g.lastSpy ? "抓到一個，還有一個。" : "不是臥底，冤枉了。"}`,
    sneak: () => g.ph === "night" ? g.peek?"看自己的身分。":"開始了，抬頭看大家的手。" : g.ph === "vote" && "一人投一票，漏投也喝一口。",
    draw: () => g.ph === "draw" && `${g.artists?.map(N).join("和") || N(g.t)}開始畫，大家快猜。`,
    stroke: () => g.ph === "vote" && (g.runoff?"同票再選，再平免喝。":"畫完了，誰是冒牌畫家？"),
    sign: () => g.ph==="make"?"幫"+g.q+"取名字。":g.ph==="vote"?"哪塊招牌最好笑？":g.ph==="name"&&"最高票的，點誰喝一口？",
    chain: () => g.ph === "show" && !g.index && "來看看，話是怎麼傳歪的。",
  }[k]; const t = T?.(); return t ? [at, say(t), k==="fib" && g.ph==="end" ? Math.max(0,(GAMES.fib.reveal?.(g) || 0)-1600) : 0] : null;
}
let last = "", row = 0;
export function drinks(S, o) {
  if (o.who.some(i => S.players.find(p => p.id === i)?.sips >= 8)) return "這回看手機，換水或飲料就好。";
  if (["sneak","king","bottle","nine"].includes(S.game) && !o.ns)
    return o.who.map(i=>nameOf(S,i)+"，"+(S.g?.nap?.includes(i)||S.game==="sneak"&&S.g?.votes&&!S.g.short&&!S.g.votes[i]?"沒投":o.why)+"，喝"+num(o.n)+"口"+(S.players.find(p=>p.id===i)?.dry?"飲料":"")).join("。");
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
// 局中或唬爛揭曉時，等上一句講完再報。
export function tell(s, o) { if (!ready(s)) return; const t = drinks(s.S, o); if (s.S.g?.ph === "end" ? s.S.game === "fib" && tm : live) after = t; else speak(t); }
export function hello(s) { if (hostOn(s)) speak("好，今晚的題目由我來唸。"); }
export function reset() { hush(); now = undefined; hint.clear(); last = ""; row = 0; }
