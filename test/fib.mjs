import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { alike, GAMES, fibInput } from "../shared/games.js";
import { BANK } from "../shared/content.js";
import { FIB, variants, sources } from "../shared/bank-fib.js";

function table(row, n, mode = "room") {
  const T = new Table(freshState(mode), { onEnd() {} });
  for (let i = 0; i < n; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]);
  T.draw = () => row;
  T.act(T.S.host, "lob", "fib");
  T.act(T.S.host, "start");
  assert.equal(T.S.g.q, row[0]);
  return T;
}
const send = (T, i, x) => T.act("p" + i, T.S.g.ph === "write" ? "text" : "vote", x, T.S.g.r);
assert.equal(FIB.length, 188);
assert.equal(variants.size, 188);
// 每題原句、同義寫法與五種掰法，前三個反例為內建選項。
const checks = `1|3、03、3啦、３|1、8、4、2、7
2|30、030、30啦、３０|24、39、33、15、45
3|42、042、42啦、４２|59、46、50、55、38
4|4、04、4啦、４|8、2、3、5、6
5|6、06、6啦、６|7、1、10、11、8
6|5、05、5啦、５|2、8、6、1、10
7|2、02、2啦、２|7、1、4、5、6
8|5、05、5啦、５|6、0、7、2、9
9|10、010、10啦、１０|11、14、6、13、5
10|3、03、3啦、３|6、5、7、8、2
11|1、01、1啦、１|0、2、6、5、4
12|2、02、2啦、２|6、7、1、3、0
13|4、04、4啦、４|3、8、1、5、9
14|1、01、1啦、１|2、4、3、6、5
15|6、06、6啦、６|3、8、10、9、7
16|2、02、2啦、２|5、0、1、4、6
17|4、04、4啦、４|0、2、9、8、1
18|8、08、8啦、８|13、4、7、9、6
19|8、08、8啦、８|11、6、5、9、3
20|4、04、4啦、４|3、7、8、1、9
21|16、016、16啦、１６|12、21、18、15、13
22|2、02、2啦、２|5、6、4、3、0
23|32、032、32啦、３２|16、35、19、26、22
24|20、020、20啦、２０|22、30、24、10、16
25|16、016、16啦、１６|17、11、19、20、15
26|206、0206、206啦、２０６|165、247、268、103、227
27|3、03、3啦、３|2、7、0、1、5
28|26、026、26啦、２６|29、23、16、39、21
29|5、05、5啦、５|2、9、7、10、8
30|2、02、2啦、２|1、5、7、3、6
31|24、024、24啦、２４|26、22、36、29、17
32|16、016、16啦、１６|20、15、21、14、13
33|23、023、23啦、２３|28、25、32、34、30
34|28、028、28啦、２８|14、31、34、20、39
35|12、012、12啦、１２|13、14、11、10、15
36|4、04、4啦、４|3、1、2、0、7
37|12、012、12啦、１２|13、7、8、15、14
38|2、02、2啦、２|4、5、7、0、3
39|14、014、14啦、１４|13、10、18、17、15
40|144、0144、144啦、１４４|72、130、216、202、101
41|28、028、28啦、２８|22、25、39、42、17
42|8、08、8啦、８|6、11、5、7、10
43|17、017、17啦、１７|21、16、20、15、13
44|91、091、91啦、９１|136、82、73、127、118
45|12、012、12啦、１２|7、14、15、13、17
46|13、013、13啦、１３|10、18、9、16、12
47|42、042、42啦、４２|50、38、25、63、34
48|7、07、7啦、７|3、9、10、6、11
49|6、06、6啦、６|11、1、3、7、4
50|361、0361、361啦、３６１|289、469、433、180、217
51|32、032、32啦、３２|45、38、48、26、16
52|32、032、32啦、３２|29、19、48、22、16
53|18、018、18啦、１８|21、17、20、16、15
54|54、054、54啦、５４|43、59、27、76、65
55|8、08、8啦、８|4、12、13、3、11
56|5、05、5啦、５|10、6、0、8、3
57|28、028、28啦、２８|25、14、17、31、36
58|81、081、81啦、８１|49、65、97、40、122
59|5、05、5啦、５|9、2、10、4、1
60|10、010、10啦、１０|5、12、14、7、13
61|20、020、20啦、２０|24、10、18、30、28
62|60、060、60啦、６０|72、48、36、54、66
63|50、050、50啦、５０|70、55、65、35、75
64|9、09、9啦、９|13、5、6、14、7
65|15、015、15啦、１５|11、17、16、14、12
66|27、027、27啦、２７|14、40、38、24、19
67|4、04、4啦、４|7、0、3、6、5
68|4、04、4啦、４|9、7、6、1、3
69|3、03、3啦、３|0、4、1、6、7
70|15、015、15啦、１５|12、20、19、17、18
71|10、010、10啦、１０|11、14、7、8、12
72|48、048、48啦、４８|34、62、58、29、24
73|40、040、40啦、４０|60、56、44、28、48
74|11、011、11啦、１１|15、10、12、14、16
75|11、011、11啦、１１|10、13、15、7、14
76|12、012、12啦、１２|10、9、13、16、15
77|2、02、2啦、２|1、7、0、5、6
78|30、030、30啦、３０|36、39、15、42、21
79|11、011、11啦、１１|12、8、13、14、15
80|4、04、4啦、４|0、9、1、3、7
81|2、02、2啦、２|1、4、6、5、0
82|400、0400、400啦、４００|280、480、560、440、200
83|10、010、10啦、１０|5、6、13、7、12
84|15、015、15啦、１５|14、10、17、20、13
85|3、03、3啦、３|0、6、2、7、8
86|5、05、5啦、５|9、3、7、1、0
87|6、06、6啦、６|5、9、1、8、4
88|4、04、4啦、４|3、6、7、1、5
89|18、018、18啦、１８|14、21、22、13、15
90|3、03、3啦、３|4、2、7、1、8
91|5、05、5啦、５|0、3、4、8、1
92|4、04、4啦、４|7、0、2、1、8
93|3、03、3啦、３|5、2、4、1、7
94|40、040、40啦、４０|32、48、24、56、44
95|89、089、89啦、８９|116、98、53、107、125
96|660、0660、660啦、６６０|528、396、594、924、990
97|12、012、12啦、１２|7、10、11、15、9
98|12、012、12啦、１２|13、8、17、14、16
99|4、04、4啦、４|5、8、9、3、7
100|1067、01067、1067啦、１０６７|1280、1387、534、1600、960
101|5、05、5啦、５|8、2、10、6、7
102|3、03、3啦、３|7、0、2、5、4
103|762、0762、762啦、７６２|991、533、610、457、1067
104|3952、03952、3952啦、３９５２|4347、5928、2371、3162、5533
105|1、01、1啦、１|2、0、3、4、6
106|5、05、5啦、５|9、3、0、1、10
107|4、04、4啦、４|2、1、5、8、0
108|5、05、5啦、５|0、8、3、7、4
109|8、08、8啦、８|5、7、12、10、4
110|8、08、8啦、８|4、3、11、5、6
111|6、06、6啦、６|3、5、10、11、9
112|9、09、9啦、９|10、4、13、8、7
113|6、06、6啦、６|4、9、1、7、8
114|60、060、60啦、６０|48、54、84、72、78
115|1000、01000、1000啦、１０００|1100、500、1500、600、800
116|24、024、24啦、２４|36、34、26、22、19
117|8、08、8啦、８|12、3、9、13、4
118|81、081、81啦、８１|57、40、49、122、89
119|100、0100、100啦、１００|130、70、50、140、80
120|600、0600、600啦、６００|780、720、300、660、420
121|4、04、4啦、４|2、7、3、1、8
122|144、0144、144啦、１４４|187、216、202、130、158
123|180、0180、180啦、１８０|234、108、198、252、126
124|3、03、3啦、３|0、8、4、7、2
125|16、016、16啦、１６|21、18、14、11、17
126|4、04、4啦、４|0、7、5、9、8
127|16、016、16啦、１６|15、17、13、20、19
128|16、016、16啦、１６|20、13、14、15、17
129|128、0128、128啦、１２８|154、90、166、115、141
130|10、010、10啦、１０|14、8、5、15、7
131|5280、05280、5280啦、５２８０|7920、5808、6336、4752、3696
132|36、036、36啦、３６|29、40、47、32、54
133|254、0254、254啦、２５４|279、356、152、305、203
134|1852、01852、1852啦、１８５２|1482、2593、2222、1296、2408
135|10000、010000、10000啦、１００００|12000、8000、7000、9000、5000
136|1000、01000、1000啦、１０００|600、700、900、1200、500
137|255、0255、255啦、２５５|128、357、230、204、332
138|1200、01200、1200啦、１２００|840、1560、1800、600、960
139|10、010、10啦、１０|15、9、13、11、6
140|36、036、36啦、３６|54、50、29、22、32
141|4、04、4啦、４|7、8、3、0、6
142|4、04、4啦、４|9、7、6、0、1
143|2、02、2啦、２|3、0、6、7、5
144|12、012、12啦、１２|7、17、16、15、11
145|4、04、4啦、４|0、6、3、9、1
146|16、016、16啦、１６|14、21、19、18、15
147|37、037、37啦、３７|56、18、52、48、26
148|52、052、52啦、５２|73、78、47、36、42
149|46、046、46啦、４６|64、23、69、37、32
150|4、04、4啦、４|6、5、7、0、8
151|2、02、2啦、２|5、6、3、1、7
152|30、030、30啦、３０|18、21、27、24、36
153|97、097、97啦、９７|68、87、126、48、107
154|4、04、4啦、４|7、9、8、2、0
155|366、0366、366啦、３６６|256、403、183、293、220
156|188、0188、188啦、１８８|94、226、207、282、263
157|45、045、45啦、４５|63、54、40、58、50
158|86400、086400、86400啦、８６４００|103680、77760、112320、69120、95040
159|168、0168、168啦、１６８|218、151、202、185、134
160|11、011、11啦、１１|15、14、8、12、10
161|75、075、75啦、７５|82、52、45、90、112
162|20、020、20啦、２０|24、18、14、22、16
163|1440、01440、1440啦、１４４０|1008、2160、1584、1728、1152
164|21、021、21啦、２１|17、27、23、15、32
165|10、010、10啦、１０|14、8、6、12、15
166|15、015、15啦、１５|14、18、11、10、13
167|8、08、8啦、８|7、3、6、9、4
168|4、04、4啦、４|0、2、5、3、6
169|365、0365、365啦、３６５|182、548、402、438、328
170|8、08、8啦、８|13、12、3、11、5
171|4、04、4啦、４|2、3、7、1、0
172|4000、04000、4000啦、４０００|3200、4800、5600、3600、4400
173|1969、01969、1969啦、１９６９|1973、1965、1971、1967、1974
174|1896、01896、1896啦、１８９６|1901、1900、1898、1899、1891
175|1996、01996、1996啦、１９９６|1995、1994、1999、2001、1992
176|2007、02007、2007啦、２００７|2010、2003、2012、2004、2011
177|2007、02007、2007啦、２００７|2012、2009、2003、2006、2004
178|1992、01992、1992啦、１９９２|1995、1997、1987、1994、1996
179|2001、02001、2001啦、２００１|1999、2000、2003、2004、2005
180|1995、01995、1995啦、１９９５|1996、1994、1999、1993、1991
181|12、012、12啦、１２|7、9、13、16、8
182|12、012、12啦、１２|17、8、10、14、7
183|120、0120、120啦、１２０|108、72、60、168、180
184|180、0180、180啦、１８０|108、252、198、126、234
185|10、010、10啦、１０|11、14、15、7、12
186|40、040、40啦、４０|32、60、20、52、36
187|108、0108、108啦、１０８|65、54、119、86、140
188|13、013、13啦、１３|10、12、9、18、17`.split("\n");
assert.equal(checks.length, FIB.length);
// 忽略標點和空格，連其他款的題幹一起比。
const stem = s => s.normalize("NFKC").toLowerCase().replace(/[\s\p{P}]/gu, "");
const seen = new Set();
for (const [game, rows] of Object.entries(BANK)) {
  if (game === "fib") continue;
  for (const row of rows) {
    const q = typeof row === "string" ? row : row[game === "soup" || game === "stroke" ? 1 : 0];
    if (typeof q === "string") seen.add(stem(q));
  }
}
checks.forEach((line,i) => {
  const [id,right,wrong] = line.split("|"), [q,a] = FIB[i];
  assert.equal(Number(id), i+1);
  assert.ok(!seen.has(stem(q)), q);
  seen.add(stem(q));
  assert.ok(q.length <= 30 && a.length <= 6 && !q.includes(a), q);
  assert.deepEqual(variants.get(q), right.split("、"), q);
  assert.equal(right.split("、")[0], a);
  const guesses = wrong.split("、");
  assert.equal(new Set(guesses).size, 5);
  for (let j = 0; j < guesses.length; j++) {
    assert.ok(!guesses.slice(0, j).some(t => alike(t, guesses[j])), q);
  }
  assert.deepEqual(guesses.slice(0,3), FIB[i].slice(2));
  for (const t of [a, ...guesses]) {
    assert.ok(t.length > 0 && t.length <= 6, q + t);
    assert.ok(q.replace("＿＿", t).length <= 40, q + t);
  }
  for (const x of right.split("、")) assert.ok(alike(x,a,q), q+x);
  for (const x of guesses) assert.ok(!alike(x,a,q), q+x);
});
// 近似字和另一個物種不能算中。
for (const [n, miss] of [[22,"皇帝企鵝"],[26,"金目鱸"],[34,"非洲象"],[37,"熊貓"],[44,"眼睛"],[69,"小黃瓜汁"],[88,"月岩"],[117,"雷射印表機"],[145,"豪豬"],[167,"白鶴"],[172,"鵪鶉蛋"]]) {
  const [q,a] = FIB[n-1];
  assert.ok(!alike(miss,a,q), q + miss);
}
let total = 0, rounds = 0;
for (const row of FIB) {
  const [q, a, ...fake] = row, words = variants.get(q).slice(1);
  assert.ok(new Set(words).size >= 3, q);
  assert.equal(q.split("＿＿").length, 2);
  for (const t of words) {
    assert.ok(t !== a && t.length <= 24 && alike(t, a, q), q + t);
    total++;
  }
  for (const t of [...fake, "塑膠袋", "青苔", "麻辣鍋", "泡麵", "不是" + a, "假" + a]) assert.ok(!alike(t, a, q), q + t);
  const [category,confidence]=sources.get(q);
  assert(category && confidence>=0.9 && confidence<=1);
  for (let n = 3; n <= 12; n++) {
    const T = table(row, n), g = T.S.g;
    send(T, 0, words[(n-2) % words.length]);
    assert.equal(T.viewFor("p0").g.hit, false, q);
    assert.deepEqual(g.hit,{});
    send(T, 0, "改口");
    for (const id of ["p1","tv"]) {
      const view = T.viewFor(id).g;
      assert.equal(view.hit, false);
      assert.deepEqual(view.v, {p0:1});
      assert.ok(!("a" in view || "f" in view));
    }
    for (let i = 1; i < n; i++) send(T, i, fake[(i-1) % 3]);
    assert.equal(g.ph, "vote");
    assert.equal(g.box.filter(([s]) => alike(s,a,q)).length, 1, q);
    assert(g.box.length>=4);
    assert(!g.box.some(b=>b[1].includes("p0")));
    const view=T.viewFor("p1").g;
    assert(view.need.includes("p1") && !("p0" in view.v));
    assert(view.box.every(b=>b.length===1) && !view.hit && !view.a && !view.f);
    assert(!("shown" in view || "missing" in view || "recent" in view));
    assert(!T.viewFor("p0").g.need.includes("p0"));
    send(T,0,g.box.findIndex(b=>b[0]===a));
    assert(!("p0" in g.v));
    for(let i=1;i<n;i++){
      const own=g.box.findIndex(b=>b[1].includes("p"+i));
      send(T,i,own);assert(!("p"+i in g.v));
      send(T,i,g.box.findIndex(b=>b[0]===(i===1?fake[1]:a)));
    }
    assert.equal(g.ph,"end");
    assert.deepEqual(g.lose,["p1"]);
    assert.equal(g.tab[0].n,1);
    assert.equal(g.tab.find(z=>z.id==="p0").n,1);
    assert.equal(T.P("p0").wins,0);
    assert.equal(T.P("p2").wins,1);
    assert.equal(g.tab[0].total,2);
    assert.deepEqual(g.tab[0].caught,["p1"]);
    assert.equal(T.P("p2").b.fib,1);assert(!T.P("p0").b.fib);
    assert.equal(T.P("p1").sips,1);
    rounds++;
  }
  const T=table(row,3);
  words.slice(0,3).forEach((w,i)=>send(T,i,w));
  assert.equal(T.S.g.ph,"end");
  assert.deepEqual(T.S.g.v,{});
  assert.deepEqual(T.S.g.votes,{});
  assert(T.S.g.tab.every(z=>z.n===1));
  for(const tail of [".","、","\u2060","\u200d","！啦","\ufe0f","\u3164","\u00ad","？喔"]) assert(alike(a+tail,a,q),q+tail);
  assert(T.S.players.every(p=>!p.wins&&!p.sips&&!p.b.fib));
}
for (const [a,b] of [
  ["ㄌㄧㄤˇ公斤","2000g"],["二點五公尺","２５０公分"],["一公升","1000立方公分"],["ㄕˊㄌㄧㄡˋ","１６"],["５００ＣＣ","半公升"],["16","十六"],["一隻企鵝","企鵝"],["綠藻","藻類"],["洋芋","馬鈴薯"],["橫隔膜","橫膈膜"],
  ["腳指頭","腳趾"],["三文治","三明治"],["澳大利亞","澳洲"],["紅的","紅色"],["一個蘋果","蘋果"],
  ["１６根","拾陸"],["一小時","60分鐘"],["1500公尺","1.5公里"],["兩公斤","2000公克"],["一顆星星","星星們"]
]) assert.ok(alike(a,b) && alike(b,a), a);
for (const [a,b] of [["熊貓","貓"],["藍藻","綠藻"],["皇帝企鵝","企鵝"],["十六","六十"],["16","-16"],["0.086千伏","0.86千伏"],["紅色","粉紅色"],["海狸","水獺"]]) assert.ok(!alike(a,b), a);
for(const mode of ["local","room"]){
  const T=new Table(freshState(mode));
  for(let i=0;i<2;i++)T.addPlayer("p"+i,"人"+i,[0,0]);
  assert(!T.act("p0","lob","fib"));
  T.addPlayer("p2","三",[0,0]);
  assert.equal(T.can("fib"),mode==="room");
}
{
  const T=table(FIB[0],4), g=T.S.g;
  ["八","０８","9","10"].forEach((x,i)=>send(T,i,x));
  const ix=t=>g.box.findIndex(b=>b[0]===t);
  assert.deepEqual(g.box[ix("8")][1],["p0","p1"]);
  [g.a,g.a,"8",g.a].forEach((t,i)=>send(T,i,ix(t)));
  assert.deepEqual(g.tab.slice(0,2).map(z=>z.id),["p0","p1"]);
  assert.deepEqual(g.lose,["p2"]);
  assert(T.ids.every(p=>T.P(p).wins===+(p==="p0"||p==="p1")));
}
{
  const T=table(FIB[0],4),g=T.S.g;
  for(const x of [" ","。","🍺","十個或十一個","-3","3.1","0000001a","3+3","0x03"]){
    send(T,0,x);assert(!("p0" in g.v));assert.equal(fibInput(x),"");
  }
  ["7","8","9","10"].forEach((x,i)=>send(T,i,x));
  ["8","7",g.a,"10"].forEach((t,i)=>send(T,i,g.box.findIndex(b=>b[0]===t)));
  const now=T.now();T.now=()=>now+13000;T.pump();
  assert(g.tab.filter(z=>["p0","p1"].includes(z.id)).every(z=>z.n===0));
  assert.equal(g.idleLoss,"idle");
  assert.deepEqual(g.lose,["p3"]);
  assert.equal(T.act("p0","next",null,g.r),false);
}
for(const [n,t] of [[1,"參"],[2,"三十"],[3,"四十二"],[4,"４"],[5,"006"],[6,"五啦"],[7,"兩"],[8,"伍"],[9,"１０"],[10,"3.00"],[13,"肆"]]){
  const [q,a]=FIB[n-1];assert(alike(t,a,q),q);assert.equal(fibInput(t),a);
}
{
  const T=table(FIB[0],3),g=T.S.g;
  send(T,0,g.a);
  assert(!T.viewFor("p0").g.hit && !T.viewFor("p1").g.hit);
  T.lost("p1");assert(!g.void && !T.viewFor("p2").g.a && !T.P("p1").sips);
}
{
  const T=table(FIB[0],4),g=T.S.g;
  T.drop("p3",false,true);
  for(let i=0;i<3;i++)send(T,i,String(i+10));
  const secret=g.a;
  Object.defineProperty(g,"a",{get(){throw Error("電腦偷看正解")},configurable:true});
  for(const p of T.ids)assert.equal(GAMES.fib.bot(T,g,p)[0],"vote");
  Object.defineProperty(g,"a",{value:secret});
  for(let i=0;i<3;i++)send(T,i,g.box.findIndex(b=>b[0]===secret));
  assert(g.tab.some(z=>z.id==="p3")); assert.deepEqual(g.lose,["p3"]); assert.equal(T.P("p3").sips,1);
}
// 電腦交完、只剩一人沒寫時，倒數到期後仍然進投票。
{
  const now = Date.now;
  let clock = 1e12;
  Date.now = () => clock;
  try {
    const T = new Table(freshState("room"));
    for (let i = 0; i < 5; i++) T.addPlayer("p"+i,"玩家"+i,[0,0],i>0);
    T.S.host = "p1";
    T.act("p1","lob","fib"); T.act("p1","start");
    let late = false;
    for (let i = 0; i < 600 && T.S.g.ph === "write"; i++) {
      clock += 250; T.pump();
      if (T.S.g.ph === "write" && T.S.g.late) {
        late = true;
        assert.ok(T.dueAt() <= T.S.g.late[1] && T.viewFor("p2").g.late);
      }
    }
    assert(!late);assert.equal(T.S.g.len,12);
    assert.equal(T.S.g.ph,"vote");
  } finally { Date.now = now; }
}
// 只寫中沒另交假答案，不能把別人的空票算成騙到人。
{
  const t=table(FIB[0],3),g=t.S.g;
  send(t,0,g.a); send(t,1,"鐵板"); send(t,2,"花枝");
  send(t,0,g.box.findIndex(b=>b[0]===g.a));
  GAMES.fib.open(t,g);
  assert.equal(g.tab.find(z=>z.id==="p0").n,1);
  assert.deepEqual(g.lose.sort(),["p1","p2"]);
}
for(const n of [3,4,6,10,12]){
  const T=table(FIB[0],n);
  for(let round=0;round<20;round++){
    const g=T.S.g;
    T.ids.forEach((p,i)=>send(T,i,String(20+i)));
    assert.equal(g.box.length,n+1);
    assert.equal(g.len,Math.min(15,g.box.length+8));
    const truth=g.box.findIndex(b=>b[0]===g.a);
    const ring=T.ids.slice(0,3);
    T.ids.forEach((p,i)=>send(T,i,ring.includes(p)?g.box.findIndex(b=>b[1].includes(ring[(i+1)%3])):truth));
    assert.equal(g.ph,"end");
    assert.deepEqual(g.lose,["p"+(n-1)]);
    assert(g.tab.every(z=>z.total===1));
    assert(g.tab.every(z=>z.n===Number(!ring.includes(z.id))));
    assert(GAMES.fib.reveal(g)<=15000);
    g.since-=16000;
    T.ids.forEach(p=>T.act(p,"next",null,g.r));
  }
}
{
  const t=table(FIB[0],6),g=t.S.g;
  ["三","八","８","十六","１６","20"].forEach((x,i)=>send(t,i,x));
  const by=p=>g.box.findIndex(b=>b[1].includes("p"+p));
  assert.deepEqual(g.box[by(1)][1],["p1","p2"]);
  assert.deepEqual(g.box[by(3)][1],["p3","p4"]);
  assert.equal(by(0),-1);
  const a=g.box.findIndex(b=>b[0]===g.a);
  [by(3),a,by(5),a,by(1)].forEach((x,i)=>send(t,i+1,x));
  assert.deepEqual(g.tab.map(z=>z.n),[1,1,1,0,0,0]);
  assert.deepEqual(g.tab.map(z=>z.total),[2,2,1,1,1,1]);
  assert.deepEqual(g.lose,["p5"]);
  assert.deepEqual(g.votes,{p1:by(3),p2:a,p3:by(5),p4:a,p5:by(1)});
  g.since-=3000;
  assert(!t.act("p0","next","all",g.r));
  g.since-=13000;
  assert(!t.act("p1","next","all",g.r));
  assert(t.act("p0","next","all",g.r));
  assert.equal(t.S.g.ph,"write");
}
// 檢查提示文案及主持人台詞。
const noop = () => {};
Object.assign(globalThis, {
  addEventListener: noop, getComputedStyle:()=>({getPropertyValue:()=>""}), window: {}, location: { hostname: "localhost", search: "" },
  document: { documentElement: { classList: { contains: k => k === "no3d" } }, createElement: () => ({ style: {}, getContext: () => null }), addEventListener: noop }
});
const { VIEW } = await import("../js/play.js");
const { cue } = await import("../js/host.js");
const { readFileSync }=await import("node:fs");
const ui=readFileSync(new URL("../js/quipview.js",import.meta.url),"utf8");
assert.match(ui,/已收卷，你寫中了！先別說出來/);
const T=table(FIB[0],3),g=T.S.g;
send(T,0,g.a);
assert(!cue(T.viewFor("p1"))[1].includes(g.a));
for(let i=0;i<3;i++)send(T,i,String(i+12));
assert.match(cue(T.viewFor("p1"))[1],/真的/);
for(let i=0;i<3;i++)send(T,i,g.box.findIndex(b=>b[0]===g.a));
assert(cue(T.viewFor("p1"))[1].includes(g.a));
console.log(FIB.length,"題",total,"個換寫",rounds,"局混合命中，另逐題全桌猜中");

for (const [n,hit,miss] of [
  [2,"三十","三十一"],[13,"４","10"],[7,"兩","二十"],[14,"壹","11"],[22,"二","十二"],
  [44,"九十一","十九"],[103,"七百六十二","7621"],[139,"十","百"],[150,"肆","四十"],[188,"拾參","參拾"]
]) {
  const row=FIB[n-1], [q,a]=row;
  assert(alike(hit,a,q),hit); assert(!alike(miss,a,q),miss);
  const T=table(row,4);
  [hit,miss,"71","82"].forEach((x,i)=>send(T,i,x));
  assert(T.viewFor("p0").g.hit && !T.viewFor("p1").g.hit);
  assert(!T.S.g.box.some(b=>b[0]===hit));
  assert.equal(T.S.g.box.filter(b=>b[0]===a).length,1);
}
assert(!alike("牛奶","牛"));
{
  const T=table(FIB[93],4),g=T.S.g;
  ["40","90","50","50"].forEach((x,i)=>send(T,i,x));
  assert.match(g.q,/鐵人三項奧運標準距離/);
  const v=id=>T.viewFor(id).g;
  assert.equal(v("tv").house,1);
  assert.deepEqual(v("p0").waiting,["p1","p2","p3"]);
  const ix=t=>g.box.findIndex(b=>b[0]===t);
  send(T,1,ix("50"));
  assert.deepEqual(v("p0").waiting,["p2","p3"]);
  assert(!("p1" in v("p0").v));
  send(T,2,ix("90"));send(T,3,ix("90"));
  assert.deepEqual(g.tab[0],{id:"p1",n:0,total:2,caught:["p2","p3"],gap:50});
  assert.equal(T.P("p1").wins,1);
  assert.deepEqual(g.lose,["p2","p3"]);
}
