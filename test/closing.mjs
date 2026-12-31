import assert from "node:assert/strict";
import { castNight } from "../js/closing.js";
import { cast } from "../shared/look.js";

const guest = (name, sips, wins, extra = {}) => ({ name, sips, wins, rounds:12, av:cast(0), ...extra });
const names = list => list.map(p => p.name).sort();
const roles = night => Object.fromEntries(night.order.map(p => [p.name,p.role]));

// 欠口不計入排名。並列第一、第二與雙冠都保留。
const receipt = {
  players:[
    guest("小王",9,0,{ owe:8 }), guest("小陳",7,5), guest("小美",5,1),
    guest("阿泰",8,3,{ owe:1 }), guest("小莉",5,2), guest("阿國",3,5)
  ],
  games:[["我從來沒有",7],["少數決",5]]
};
const original = JSON.stringify(receipt);
const night = castNight(receipt);
assert.equal(JSON.stringify(receipt),original);
assert.equal(night.total,12);
assert.deepEqual(night.rank.map(p => p.amount),[7,7,5,5,3,1]);
assert.deepEqual(night.cards.map(([,list,n]) => [names(list),n]),[
  [["小陳","阿泰"].sort(),7], [["小陳","阿國"].sort(),5]
]);
assert.deepEqual(roles(night),{
  小王:"bill", 小陳:"bucket", 阿泰:"bucket", 小美:"nap", 小莉:"nap", 阿國:"gold"
});
assert.ok(night.order.find(p => p.name === "小陳").champ);

const soft = castNight({ players:[
  guest("茶",8,4,{ dry:true }), guest("果汁",6,1,{ dry:true }),
  guest("啤酒",8,3), guest("可樂",1,2,{ dry:true })
] });
assert.deepEqual(roles(soft),{ 茶:"full", 果汁:"dry", 啤酒:"bucket", 可樂:"dry" });
assert.deepEqual(names(soft.cards[0][1]),["茶","啤酒"].sort());

// 舊收據可能只有兩格造型，沒有 ID、欠口、獎項或局數清單。
const old = castNight({ players:[{ name:"阿榮", av:[1,0], sips:4 }, { name:"阿春", av:[0,0], sips:3 }] });
assert.equal(old.high,4);
assert.ok(old.order.every(p => !["bucket","nap"].includes(p.role) && !p.champ));
assert.deepEqual(old.cards[1][1],[]);
const dryTable = castNight({ players:[guest("甲",1,1,{ owe:1 }),guest("乙",0,1)], games:[["少數決",1]] });
assert.equal(dryTable.high,0);
assert.deepEqual(dryTable.cards[0][1],[]);
assert.deepEqual(names(dryTable.cards[1][1]),["甲","乙"].sort());
assert.ok(dryTable.order.every(p => p.champ && p.role === "gold"));

const enemies = castNight({
  players:[guest("小 和 大",1,2),guest("婷婷",0,4),guest("小",3,0),guest("大雄",1,2)],
  aw:[["今晚宿敵","小 和 大 和 大雄","互有勝負，2 比 2"]]
});
const duo = enemies.order.filter(p => p.role === "rival");
assert.deepEqual(names(duo),["小 和 大","大雄"].sort());
assert.equal(Math.abs(enemies.order.indexOf(duo[0])-enemies.order.indexOf(duo[1])),1);
assert.ok(duo[0].side * duo[1].side < 0);

for (let n = 2; n <= 12; n++) {
  const players = Array.from({ length:n }, (_,i) => guest(
    ["熱炒店最後一根蔥","WWWWWWWW"][i] || "同桌"+i, i%6, i%3, { av:cast(i) }
  ));
  const view = castNight({ players });
  assert.deepEqual(names(view.rank),names(players));
  assert.deepEqual(names(view.order),names(players));
  assert.ok(view.rank.every(p => p.title));
}
console.log("PASS 收據實喝排名、並列雙冠、飲料、清醒、宿敵、舊資料與全桌名單");

const emptyWins = castNight({ players:[guest("老王",3,0),guest("阿美",4,0)] });
assert.ok(emptyWins.order.every(p => p.role==="bill" && !p.champ));
const quips = [new Set(), new Set()];
for (let games=3;games<15;games++) {
  const { cards } = castNight({ players:[guest("甲",2,1),guest("乙",0,2)], games:[["少數決",games]] });
  cards.forEach((card,i)=>quips[i].add(card[4]));
}
assert.deepEqual(quips.map(q=>q.size),[12,12]);
console.log("PASS 零勝與兩組各十二句打烊文案");
