// 離線題庫檢查。題號從 1 起算，貼額頭的分類代號沿用遊戲。
import assert from "node:assert/strict";
import * as C from "../shared/content.js";
import { ITEMS, panels } from "../shared/shout.js";
import { pairs } from "../shared/quip.js";
import { MAXR } from "../shared/haunt.js";

const banks = { ...C.BANK, law: C.LAW, who: C.WHO, action: C.DO, shout: ITEMS.map(x => x[1]) };
const aliases = [
  [/珍珠奶茶/g, "珍奶"], [/高粱酒/g, "高粱"], [/大?熊貓|大貓熊/g, "貓熊"],
  [/鹽酥雞/g, "鹹酥雞"], [/割包/g, "刈包"], [/刨冰/g, "剉冰"], [/書局/g, "書店"],
  [/瑜珈/g, "瑜伽"], [/羽毛球/g, "羽球"], [/超商/g, "便利商店"], [/腳踏車|單車/g, "自行車"],
  [/前男友|前女友/g, "前任"], [/相親飯局/g, "相親"], [/電線杆/g, "電線桿"],
  [/坐過頭|搭過站|睡過頭坐過站/g, "坐過站"], [/封鎖|拉黑/g, "封鎖"], [/祕/g, "秘"],
  [/手機沒電|手機電量耗盡/g, "手機沒電"], [/不能講|禁止說|不可以說/g, "不能說"],
  [/幾個|多少個/g, "幾個"], [/幾年|哪一年|哪年/g, "幾年"], [/公元/g, "西元"]
];
function clean(s) {
  s = s.normalize("NFKC").toLowerCase().replace(/\{n\}|[\p{P}\s＿]/gu, "");
  for (const [from, to] of aliases) s = s.replace(from, to);
  return s;
}
// 同一件事換問法、換單位、題與答案對調也要擋。
const topics = [
  [/蝴蝶/, /味覺|味道|嚐|嘗/], [/駝峰/, /裝|存|脂肪|裡/], [/海馬/, /懷孕|生產|生小孩|生育/],
  [/北極熊/, /皮膚|毛底下/], [/長頸鹿/, /頸椎|脖子.*骨/], [/河馬/, /汗|分泌/],
  [/蚊子/, /叮人|吸血/], [/蘇格蘭/, /國獸|代表動物|獨角獸/], [/夏威夷披薩/, /源自|發明|起源/],
  [/馬拉松/, /全程|全馬|幾公里|幾公尺/], [/鋼琴/, /琴鍵|幾.*鍵/, /黑鍵|白鍵/],
  [/一天|24小時|二十四小時/, /幾秒|多少秒/], [/骰子/, /點.*加起來|點.*總和|點.*合計/],
  [/台斤/, /公克|幾克/], [/保齡球/, /最高幾分|滿分/], [/人類|人類史上/, /登月|登陸月球/, /誰/],
  [/成年/, /骨頭|骨骼/], [/水/, /沸點|沸騰|幾度會滾/], [/前任/, /偷看|搜尋|近況/],
  [/貼圖|訊息/, /打好.*刪|打完.*刪/], [/手機|電量/, /剩.*找.*充電|剩.*找.*插座/],
  [/護照/, /弄丟|遺失|掉了/], [/停車|車停/, /忘記|找不到/], [/第一次約會/, /遲到/],
  [/杯子/, /放下.*聲音|放.*沒聲/], [/左手/, /杯子/], [/故事/, /講過.*次|同一個故事/]
];
function topic(s) {
  return topics.findIndex(([a,b,except]) => a.test(s) && b.test(s) && !(except && except.test(s)));
}
const key = q => q.map(clean).sort().join("|");
assert.equal(key(["高粱酒","威士忌"]), key(["威士忌","高粱"]));
assert.equal(topic("北極熊的皮膚是什麼顏色"),topic("北極熊毛底下是黑色的"));
assert(topic("北極熊的皮膚是什麼顏色") >= 0);
const seen = new Map(), facts = new Map(), nouns = new Map(), bad = [];
const record = (map, id, label) => {
  if (map.has(id)) bad.push(map.get(id) + " / " + label);
  else map.set(id, label);
};
const pairBanks = ["minor","spy","wave"];
const questions = ["ask","letter","likely","never","gossip","know","quip","dare","bomb","fib","quiz","far","soup","law","krule","twist"];
// 比對相鄰字組，擋只改幾個字的長題。
const index = new Map();
function similar(s,label) {
  if(s.length<9) return;
  const grams=new Set(Array.from(s.slice(1),(_,i)=>s.slice(i,i+2)));
  const hits=new Map(), item={label,size:grams.size};
  for(const g of grams) {
    if(!index.has(g)) index.set(g,[]);
    for(const prev of index.get(g)) hits.set(prev,(hits.get(prev)||0)+1);
    index.get(g).push(item);
  }
  for(const [prev,n] of hits) {
    if(2*n/(grams.size+prev.size)>=0.85) bad.push(prev.label+" / "+label);
  }
}
let count = 0;
for (const [k, list] of Object.entries(banks)) {
  if (k.startsWith("deep")) continue;
  const group = k.startsWith("brow") ? "brow" : k;
  list.forEach((q,i) => {
    count++;
    const pair = pairBanks.includes(k);
    const stem = typeof q === "string" ? q : k === "soup" || k === "stroke" ? q[1] : q[0];
    const label = k + "#" + (i+1) + " " + (pair ? q.join("/") : stem);
    const id = pair ? key(q) : clean(stem);
    assert(id && !/[—–]|性經驗|一夜情|政黨|神父|財神爺|媽祖|神明|和尚|擲筊|一口乾|灌酒|拼酒|拚酒|醜照|剁手/.test(String(q)), label);
    if (pair || k === "know" || k === "quiz" || k === "fib") assert.equal(new Set(q.map(clean)).size, q.length, label);
    if (k === "dare") assert(!/起立|站起|站著|單腳|深蹲十|打給|打開相簿|傳訊息給|通訊錄|喝一口|就喝|輸的喝|喊出來|吼|繞桌|比腕力|疊出一座塔/.test(stem),label);
    if (k === "soup") {
      record(seen,"底"+clean(q[2]),label);
      record(seen,"名"+clean(q[0]),label);
    }
    // 標的相同、任務不同（猜詞、畫圖、找暗號）可共用名詞，分開統計。
    const noun = ["brow","draw","stroke","cipher","shout","who"].includes(group);
    if (noun) {
      if (!nouns.has(id)) nouns.set(id,new Set());
      nouns.get(id).add(group);
    }
    record(seen,(noun ? group + ":" : "") + id,label);
    if (!questions.includes(k)) return;
    const core = id.replace(/^(你覺得|你有沒有|我從來沒有|在座|在場|誰最有可能|你曾經|你會|你最|誰最|誰|你|請寫下|寫出|寫下|說出|請問)+/,"").replace(/(是什麼|為什麼|嗎|的時候|過)$/,"");
    if (core.length >= 5) record(seen,"意:"+core,label);
    similar(id,label);
    const t = topic(id);
    if (t >= 0) record(facts,t,label);
  });
}
assert.deepEqual(bad,[]);
const ids = Array.from({length:12},(_,i)=>i);
const maxPairs = Math.max(...ids.slice(2).map(i=>pairs(ids.slice(0,i+1)).length));
const per = {never:1,likely:1,minor:1,know:1,letter:1,ask:2,dare:3,gossip:12,quip:maxPairs,safe:maxPairs*2,
  soup:6,shop:14,idea:48,spy:1,wave:2,draw:3,fib:1,quiz:MAXR,far:1,stroke:1,cipher:20,krule:6};
for (const [k,n] of Object.entries(per)) {
  const list=banks[k], size=list.length, tame=size-C.awk(k).size;
  assert(tame >= n*10,k+" 溫和模式不足十局");
  const old=C.mark("",k,0), now=C.mark(old,k,size-1);
  assert(C.okSeen({[k]:now})[k]===now && C.saw(C.bits(now),0) && C.saw(C.bits(now),size-1),k);
  console.log(k,size,n,Math.floor(size/n),Math.floor(tame/n));
}
assert(C.BROW.every(([,a])=>a.length>=150));
assert.equal(new Set(C.WHO.flatMap(w=>C.DO.map(a=>clean(w+a)))).size,C.WHO.length*C.DO.length);
assert.equal(Object.values(panels(ids,a=>a)).flat().length,48);
assert(C.PAINTS.length>=25*12);
assert.equal(C.LAW.length%3,0);
console.log("檢查",count,"筆，跨玩法共用名詞",[...nouns.values()].filter(g=>g.size>1).length,"個");

// 題號固定，從規則重算數字。
function choose(n,r) {
  let v=1;
  for(let i=1;i<=r;i++) v=v*(n-i+1)/i;
  return v;
}
let distinct=1, people=0;
while(distinct>=0.5) distinct*=1-people++/365;
const answers={
  1:24*3600,2:365*24,3:7*1440,4:100*101/2,5:4*13*14/2,6:6*7/2,7:19*19,8:Math.ceil(361/2),
  9:34*4+8,10:6*9,14:9*9,17:Math.round(94*30.48),23:Math.round(60.5*30.48),24:9*6,
  25:10*30,26:3*3*20,29:15*8+27,36:14*24,37:Math.ceil(50/8),38:(24-16)*7,42:24/3,43:choose(10,2),44:100*2,
  46:Math.round(12*2.54),47:100000/50,48:90*0.8,49:500/10,53:6*180,58:1000-85*3,
  59:3600*1000,61:4*3*2,62:14*60,67:Math.round(149597870.7/299792.458),73:100*9/5+32,
  78:3.5*60,80:3*5*60,100:7*12,125:100+1,126:12*11,156:907-618,158:2000/250,159:3300/6,
  170:7*4,173:5*8,176:6*6,177:64/2,178:3*(6+4),180:24*7200,182:54*3,183:4*7*4,
  184:11*4-4,185:choose(7,2)+7,186:61+6*10,187:choose(49,6),188:3**3,189:5*4*2,
  190:choose(52,5),191:2**10,192:people,193:12/2,194:20-1,195:80*365+20,196:70*1440,
  197:Math.round(1e9/86400/365.25),198:2*(12-1),199:12*13,
  200:Array.from({length:100},(_,i)=>i+1).join("").split("9").length-1,
  203:23*3,204:6*4/2,205:8*2+2*2,206:10*8,207:Math.ceil(42195/800),208:200/8,
  209:50*15*2,210:29*3,211:(200+100)*2,212:16-1,213:300000/60,214:3*3600/60,
  215:12+20,216:Math.sqrt(2*10+0.25)-0.5,217:18*2,218:18*3,219:2**10
};
for(const [n,a] of Object.entries(answers)) assert.equal(C.NUMS[n-1][1],a,"差很多 #"+n);
console.log("重算",Object.keys(answers).length,"題");

// 還沒揭曉就不能把題號送到手機，題號等於答案
{
  const { Table, freshState } = await import("../shared/engine.js");
  const T = new Table(freshState("room"));
  for (const n of ["a", "b", "c"]) T.addPlayer(n, n, [0, 0]);
  for (const k of ["fib", "far", "soup", "draw", "spy"]) {
    T.S.lq = []; T.act(T.S.host || "a", "lob", k); T.act(T.S.host || "a", "start");
    if (T.S.game !== k || !T.S.g || T.S.g.ph === "end") continue;
    for (const id of ["a", "b", "c"]) if (T.viewFor(id).lq.length) throw Error(k + " 揭曉前送出題號");
    console.log("題號保密", k); T.act(T.S.host || "a", "menu");
  }
}

// 問年份一律寫「西元幾年」，畫面才知道不要加逗號（不然會變成 1,982 年）
{
  const { NUM } = await import("../shared/bank-num.js").then(m => ({ NUM: Object.values(m).find(v => v?.length > 50) }));
  const L = (Array.isArray(NUM) ? NUM : String(NUM).split("\n")).map(r => Array.isArray(r) ? r : String(r).split("|"));
  let n = 0; for (const [q, a, u] of L) if (u === "年" && +a > 1000) { n++; if (!q.includes("西元幾年")) throw Error("年份題要寫西元幾年：" + q); }
  if (n < 40) throw Error("沒有讀到年份題 " + n); console.log("年份題寫法 ok", n);
}
