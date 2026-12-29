// 一桌的狀態與流程。伺服器（連線房間）和瀏覽器（單機、練習）跑的是同一份。
// 狀態 S 是純 JSON；g 是目前這一局。g.r 是回合代號，舊回合送來的動作一律不算。
import { GAMES, has } from "./games.js";
import { VESSELS, DRINKS, uid, clean } from "./look.js";
export { VESSELS, DRINKS, uid, clean };
import * as C from "./content.js";

export const MAX = 12;
const GRACE = 25000, HOSTG = 12500, SEATS = 24; // 斷線多久算離桌、多久先換人當房主、連離線的人最多記幾位

const rnd32 = () => crypto.getRandomValues(new Uint32Array(1))[0];

export const LAWMAX = 2, LEAD = 90000, WAIT = 15000;
const HURRY = ["liar", "mine", "king", "bomb", "wave", "bottle"]; // 輪到誰就等誰、又沒有倒數的遊戲
const setMenu = list => list.split(" ").map(k => [k, 1]);
export const PLANS = [
  { n: "熱身小菜", d: "兩個人就能開，從轉瓶子玩到滑杯。", min: 2, p: setMenu("bottle stack far bang never tray mine order slide") },
  { n: "招牌合菜", d: "先猜心，再開戰。中場喝水，最後留一封信。", min: 3, p: setMenu("likely rush mine react haunt gun raid splash liar race2 draw floor fib sumo water sheep shout quip dodge stroke tug shrimp sneak sign wave brow letter") },
  { n: "打烊不走", d: "吃口菜，猜猜心，最後聊一題再散會。", min: 3, p: [...setMenu("never wave know water soup letter far"), ["deep", 1, 1]] },
];

// 只記已結算的公開結果，不留題目和選票
const nightIndex = S => Math.floor(S.at / 86400000) + Math.floor(S.at / 60000) % 1440;
const minutes = (S, now) => (now - S.at) / 60000;
export function pace(S, now = Date.now()) {
  const m = minutes(S, now);
  return m >= 160 ? 4 : m >= 110 || S.slow ? 3 : m >= 55 ? 2 : m >= 20 ? 1 : 0;
}
export const course = ["先來盤開胃菜", "人熟了，換個口味", "全桌一起上", "歇歇手，聊兩句", "最後一道，慢慢聊"];
const type = k => GAMES[k]?.live || k === "slide" ? "vs" : GAMES[k]?.f;
const quietDish = k => ["deep","letter","likely","minor","never","know","wave","soup","far"].includes(k);
export function dishes(S, keys, now) {
  const last = S.lastDish || Object.keys(S.last || {}).sort((a,b) => S.last[b] - S.last[a])[0];
  const stage = pace(S, now);
  let pool = keys.filter(k => k !== S.lob);
  const prefer = f => { const a = pool.filter(f); if (a.length) pool = a; };
  if (stage >= 3) prefer(quietDish);
  prefer(k => k !== last);
  prefer(k => type(k) !== type(last));
  if (type(last) === "wit") prefer(k => ["minor","likely","never","bottle","stack","tray","bomb","timer","react","run","catch","roach"].includes(k));
  if (available(S).length <= 3) prefer(k => GAMES[k].min <= 2 && !GAMES[k].phones);
  if (stage >= 3) {
    if (stage === 4) prefer(k => ["deep","letter","wave","soup"].includes(k));
  } else if (stage === 2) prefer(k => ["vs","arcade","party"].includes(type(k)));
  else if (!stage) prefer(k => GAMES[k].mins <= 3);
  else prefer(k => k !== "deep");
  return pool;
}
// 小回合拿分不算整局連勝
function record(S, g, now, participants) {
  const h = S.historyBook ||= { run:{}, best:{}, pairs:{}, saves:{}, prev:[], said:0, rest:0 };
  const count = Object.values(S.cnt).reduce((a,b) => a+b, 0), name = i => S.players.find(p => p.id === i)?.name;
  const wins = g.void || ["mine","gossip","quip","brow"].includes(S.game) ? [] : S.roundWins || [], losses = g.void ? [] : g.lose || [];
  // 只計在場局，單純被罰不算出風頭
  const cast = new Set(wins);
  if (["know","wave","gate","draw","soup"].includes(S.game)) cast.add(S.g.t);
  const cold = {}, chain = {};
  if (!g.void) for (const i of participants) {
    if (wins.includes(i)) {
      const first = (h.debut ||= {})[i] ||= [count, S.game];
      first[2] = count;
    }
    if (!cast.has(i)) cold[i] = (h.cold?.[i] || 0) + 1;
  }
  if (!g.void) {
    for (const i of S.hit || []) chain[i] = (h.chain?.[i] || 0) + 1;
    h.cold = cold; h.chain = chain;
  }
  const run = {};
  let score = 0, line = "";
  const offer = (n, t) => { if (n > score) { score = n; line = t; } };
  for (const i of wins) {
    if (!name(i)) continue;
    const n = run[i] = (h.run[i] || 0) + 1;
    h.best[i] = Math.max(n, h.best[i] || 0);
    if (h.prev.includes(i)) offer(5, name(i) + " 上局落敗，這局贏回來了");
    if (n >= 2) offer(3 + Math.min(n, 4), name(i) + " 連贏 " + n + " 局" + ["，筷子都沒放下","，誰來攔一下？","，這桌有高手"][n % 3]);
    offer(1, name(i) + (wins.length > 1 ? " 和其他人一起贏了" : " 拿下這局"));
  }
  if (wins.length === 1 && losses.length === 1) {
    const i = wins[0], j = losses[0];
    if (i !== j && name(i) && name(j)) {
      const [a,b] = [i,j].sort(), pair = h.pairs[JSON.stringify([a,b])] ||= { a,b,x:0,y:0 };
      if (i === a) pair.x++; else pair.y++;
      if (pair.x && pair.y) {
        if (!h.rival || pair.x + pair.y >= h.rival.x + h.rival.y) h.rival = {...pair};
        offer(4, name(i) + " 和 " + name(j) + " 又對上了，" + (i === a ? pair.x : pair.y) + " 比 " + (i === a ? pair.y : pair.x));
      }
    }
  }
  if (S.game === "bomb" && losses.length === 1 && name(losses[0])) {
    offer(2, "傳了 " + S.g.n + " 次，炸彈在 " + name(losses[0]) + " 手上開花");
  }
  const [a,b] = S.rescue || [];
  if (a && b && a !== b && name(a) && name(b) && !g.void) {
    h.saves[a] = (h.saves[a] || 0) + 1;
    offer(8, name(a) + " 救回 " + name(b) + "，雞腿留給救命恩人");
  }
  h.run = run; h.prev = [...losses];
  if (score && (!h.star || score > h.star.score)) h.star = {score, line, label:"第 " + count + " 局 · " + GAMES[S.game].n};
  if (count - h.said < 3) return;
  const m = minutes(S, now);
  if (m - h.rest >= 35) {
    h.rest = m; h.said = count;
    if (m >= 160) return "喝口水，想收桌就從選單結帳，留張合照。";
    if (m >= 110) return "先喝水。想收桌了？選單結帳，留張合照。";
    const breaks = ["先喝水，熱炒趁熱吃。", "喝水歇一下，換道菜？", "喝水時間，幫隔壁添一杯。"];
    h.breaks = (h.breaks || 0) + 1;
    return breaks[(h.breaks - 1) % breaks.length];
  }
  // 快到休息時間就留一格給喝水提醒
  if (m - h.rest >= 25) return;
  if (score < 3) {
    const most = Math.max(...S.players.map(p => p.hits)), top = S.players.filter(p => p.hits === most);
    const clear = S.players.find(p => p.rounds >= 3 && !p.sips);
    line = "";
    if (most >= 3 && top.length === 1 && !h.top) {
      h.top = true; line = top[0].name + " 最常被點名，這回先喝水";
    } else if (clear && most && !h.clear) {
      h.clear = true; line = clear.name + " 玩了 " + clear.rounds + " 局，帳上還是零口";
    }
  }
  if (line && h.line !== line) { h.line = line; h.said = count; return line; }
}
function nightAwards(S) {
  const h = S.historyBook || {}, out = [], used = new Set(), players = S.players.filter(p => p.rounds);
  const high = Math.max(...players.map(p => p.hits)), special = awards(S);
  const turn = nightIndex(S);
  const pick = list => list[turn % list.length];
  for (const p of players) {
    const n = h.best?.[p.id], saved = h.saves?.[p.id];
    const give = (t, d) => { if (used.has(t)) return false; used.add(t); out.push([t,p.name,d]); return true; };
    if (saved && give("雞腿優先挑", "救回隊友 " + saved + " 局")) continue;
    if (n >= 2 && give(pick(["贏到菜都涼了","連莊免洗筷","整盤端走","筷子沒停過","連勝加大"]), "最長連勝 " + n + " 局")) continue;
    if (p.hits >= 3 && p.hits === high && give(pick(["老闆記得你","全桌都認識","點名常客","本桌紅人","老闆又是我"]), "被點名 " + p.hits + " 次，雞腿歸你")) continue;
    const feat = special.find(([t,name]) => name === p.name && !used.has(t) && !["最常被點名","最有默契","今晚贏最多"].includes(t));
    if (feat && give(feat[0],feat[2])) continue;
    const cups = p.sips;
    const titles = !cups ? ["杯底還很乾","閃得比店貓快","專心夾菜","湯匙比杯子忙","杯墊沒放假","沾醬不沾杯","閃杯達人","全身滑溜溜","杯子顧得好","零口掌櫃","筷子沒停過","杯中靜悄悄"] : p.wins ? ["偷練沒揪","扮豬吃三杯雞","笑著收下","低調加菜","贏得很順手","筷子藏一手","笑裡藏招","夾走勝利","手氣有加蒜","專撿好菜","勝利加辣","贏完裝忙","配飯剛剛好","隱藏版主廚","好手氣外帶","一出手就香","暗藏九層塔","免排隊上菜","贏了再添飯","筷子有開光","隔壁桌派來的","深夜加菜王","這味我拿手","先贏再說"] : ["氣氛股東","讓得很自然","友誼擺第一","深藏不露","勝負隨緣","留招到下次","和平大使","笑聲贊助商","暖桌高手","實力先打包","陪玩有情義","晚點再發威"];
    const first = h.debut?.[p.id];
    let detail = !cups ? p.rounds + " 局，帳上零口" : p.rounds + " 局，贏 " + p.wins + " 次";
    if (first && GAMES[first[1]]) {
      const [at, k, last] = first;
      const debut = "第 " + at + " 局靠「" + GAMES[k].n + "」開胡";
      const again = last > at && "第 " + at + " 局開胡，第 " + last + " 局又贏";
      detail = [debut, again].find(line => line && !out.some(a => a[2] === line)) || detail;
    }
    const start = (turn * 5 + p.rounds + p.wins * 3 + out.length) % titles.length;
    titles.push(...titles.splice(0, start));
    if (!titles.some(t => give(t,detail))) give("第 " + (players.indexOf(p)+1) + " 號筷子手",detail);
  }
  if (h.star) out.push(["今晚最經典",h.star.label,h.star.line]);
  const r = h.rival, name = i => S.players.find(p => p.id === i)?.name;
  if (r && name(r.a) && name(r.b)) out.push(["今晚宿敵",name(r.a)+" 和 "+name(r.b),"互有勝負，"+r.x+" 比 "+r.y]);
  return out;
}

export function freshState(mode) {
  return { v: 0, mode, code: null, host: null, players: [], opt: {}, lob: null, game: null, g: null, plan: null, rcp: null, wish: {}, cnt: {}, decks: {}, pack: null, sip: null, at: Date.now(), lv: 0, last: {} };
}

export const canMerge = S => !S.rcp && (!S.g || S.g.ph === "end");

// 分隊：A 是藍隊、B 是紅隊。還沒選的人自動補到人少的那隊
export const TEAMS = ["藍隊", "紅隊"];
export const teamName = (S, i) => S.cup?.name[i] || TEAMS[i] || (i === 2 ? "綠隊" : undefined);
export const playing = (S, p) => p.on && !S.bench?.includes(p.id);
export const available = S => S.players.filter(p => p.on && !p.off).map(p => p.id);
export const threeCup = S => S.cup?.pt?.length === 3;
function uniqueLast(points) {
  const low = Math.min(...points);
  return points.indexOf(low) === points.lastIndexOf(low) ? points.indexOf(low) : -1;
}
export function sides(S) {
  const L = threeCup(S) ? [[], [], []] : [[], []], at = S.side || {};
  const on = S.g ? S.players.filter(p => playing(S, p)).map(p => p.id) : available(S);
  const assigned = i => Number.isInteger(at[i]) && L[at[i]];
  for (const i of on) if (assigned(i)) L[at[i]].push(i);
  for (const i of on) if (!assigned(i)) L.reduce((a, b) => a.length <= b.length ? a : b).push(i);
  return L;
}
// 這些階段不作答就不會輸，放著手機反而最安全。倒數到了還沒選的，結算時跟著喝一口
export const NAP = { letter: ["read", "pair"], know: ["pick"], fib: ["vote"], minor: ["pick"], never: ["pick"], far: ["guess"], wave: ["guess"] };
export const teamMode = (S, k) => (has(k) && GAMES[k].tm?.[S.opt[k] || 0]) || 0;
export const NOBOT = ["spy", "deep", "chain", "cipher", "stroke", "sneak", "brow", "soup"]; // 一定要跟真人玩
export const sideMin = k => ["cipher", "shout", "brow"].includes(k) ? 2 : 1; // 一隊至少要幾個人才玩得起來
export const teamMin = k => k === "cipher" || k === "shout" || k === "brow" ? 4 : ["tank", "dodge", "splash", "race2", "floor"].includes(k) || GAMES[k].live === "tug" ? 2 : 3;

// 團隊對抗賽。單挑一分、團體戰兩分，先到目標分數的隊伍贏
export const CUP = { duel: ["liar", "gun", "tank", "dodge", "splash", "race2", "floor", "brawl", "sumo", "tag", "seat", "react", "rush", "run", "roach", "catch", "stack", "bang", "tray", "order", "snake", "tug", "timer", "bowl", "mine", "bomb", "slide"], team: ["gun", "shout", "brow", "haunt", "tank", "dodge", "splash", "race2", "floor", "tug", "brawl", "sumo", "tag", "seat", "snake", "rush", "run", "roach", "catch", "stack", "bang", "tray", "order"], to: [5, 10, 15] };
export function cupPool(S, mode = S.cup?.mode) {
  if (threeCup(S)) {
    if (mode !== "team") return [];
    // 槍戰會把各隊補到最大隊人數，含電腦至多十二人。
    return CUP.team.filter(k => GAMES[k].score || k === "gun" && S.mode !== "local" && sides(S).every(l => l.length <= MAX / 3));
  }
  return (CUP[mode] || []).filter(k => !(S.mode === "local" && GAMES[k].phones) && !(S.mode === "solo" && NOBOT.includes(k)) && !((k === "shout" || k === "brow") && sides(S).some(l => l.length < 2)));
}

// 每個笑點只收一次。只讓本人看自己的選擇，結算才公布最高票。
const cheers = {
  bottle: g => g.ph === "spin" && [0, "我猜會選大冒險", g.t],
  mine(g, p) {
    const b = g.ph === "dare" ? g.b : g.ph === "play" && g.last?.[0] === "ear" ? g.last[2] : null;
    if (b == null || p === g.t || p === g.by || g.ear?.[p]?.includes(b)) return;
    return [0, `我猜 ${b + 1} 號會爆`, b];
  },
  brow: (g, p) => g.ph === "play" && p !== g.t && !g.by.includes(p) &&
    [g.hit.length, "這段重演", g.by[0], g.q[g.hit.length]],
  chain: (g, p) => g.ph === "show" && g.books[g.b][g.k][0] !== p &&
    [0, "這頁太歪", g.books[g.b][g.k][0], g.b, g.k],
  gossip: (g, p) => g.ph === "show" && g.t !== p &&
    [0, g.L[g.i].r === "safe" ? "好想知道" : "根本就是他", g.L[g.i].x, g.L[g.i].r],
  soup: (g, p) => g.ph === "ask" && !g.lastCall && g.w && p !== g.t && p !== g.w &&
    [0, "這題有料", g.w],
  sheep: (g, p) => g.ph === "cup" && p !== g.t && g.tr.filter(v => !v).length > 1 &&
    [0, "我押這杯是高粱", g.t],
  king: (g, p) => g.ph === "play" && p !== g.t && g.v5 && [0, "我押下一張是 K", g.t],
  draw(g, p) {
    if (g.ph !== "draw" || !(p in g.v)) return;
    if (g.miss && g.miss[3] === g.op.length)
      return [g.miss[0], (g.hs.length ? "催提示 · " : "") + "笑翻「" + g.miss[2] + "」", g.miss[1], g.miss[2]];
    return ["art" + g.op.length, g.hs.length ? "幫大家提早露字" : g.op.length ? "畫家加油，快猜到了" : "這畫我給讚"];
  }
};
function offer(S, g, p) {
  if (S.mode === "local" || !cheers[S.game] || !(g.ids || S.st || []).includes(p)) return;
  const item = cheers[S.game](g, p);
  if (item) return { key: g.r + "." + item[0], label: item[1], item };
}

export class Table {
  constructor(S, { onEnd } = {}) {
    // 遊戲下架了，舊的桌子還停在那一款：回菜單
    if (S.game && !has(S.game) || S.lob && S.lob !== "water" && !has(S.lob)) { S.game = S.g = S.lob = null; } if (S.plan?.p.some(([k]) => k !== "water" && !has(k))) S.plan = null; if (S.cup && S.cup.ph !== "over" && S.cup.mode && !has(S.cup.k)) { S.cup.k = cupPool(S)[0]; if (S.cup.ph === "play") { S.cup.ph = "pick"; S.game = S.g = null; } } for (const p in S.wish) if (!has(S.wish[p])) delete S.wish[p];
    if (!S.g || S.g.ph === "end") delete S.bench;
    this.S = S; this.onEnd = onEnd; this.ink = []; }

  // ---- 小工具 ----
  now() { return Date.now(); }
  rnd(n) { return rnd32() % n; }
  pick(a) { return a[this.rnd(a.length)]; }
  shuf(a) { a = [...a]; for (let i = a.length; i > 1;) { const j = this.rnd(i--); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  P(id) { return this.S.players.find(p => p.id === id); }
  // 在場的人；單挑的時候只算上場的兩個，其他人觀戰
  get here() { return this.S.players.filter(p => p.on).map(p => p.id); }
  get ids() { const S = this.S; return S.players.filter(p => playing(S, p) && (!S.only || S.only.includes(p.id))).map(p => p.id); }
  on(id) { return !!this.P(id)?.on; }
  get any() { return this.pick(this.ids); }
  // 連玩照座次，換款才優先抽久沒輪到的人
  spotlight(prev) {
    const seats = this.ids, online = seats.filter(i => !this.P(i).off);
    const ids = online.length ? online : seats;
    if (prev.t) return this.next(prev.t, ids);
    const cold = this.S.historyBook?.cold;
    const longest = Math.max(...ids.map(i => cold?.[i] || 0));
    return this.pick(longest >= 3 ? ids.filter(i => cold[i] === longest) : ids);
  }
  get opt() { return this.S.opt[this.S.game || this.S.lob] || 0; }
  get local() { return this.S.mode === "local"; }
  next(id, among, dir = 1) {
    const a = this.S.players, i = Math.max(0, a.findIndex(p => p.id === id));
    for (let k = 1; k <= a.length; k++) { const p = a[(i + dir * k + a.length * 2) % a.length]; if (playing(this.S, p) && (!this.S.only || this.S.only.includes(p.id)) && (!among || among.includes(p.id))) return p.id; }
    return id;
  }
  // 抽題：自訂題庫先抽。內建題先挑這桌沒出過、在座的人也都沒玩過的；真的全部出完，才從最久以前的開始重複
  draw(kind, list) {
    const S = this.S, pk = S.pack, use = pk?.kind === kind ? pk.items : null;
    if (use) { const k = "x" + kind; S.decks[k] ??= this.shuf(use.map((_, i) => i)); if (S.decks[k].length) return use[S.decks[k].pop()]; }
    const used = (S.used ||= {})[kind] ||= [];
    const masks = S.players.filter(p => p.on && S.qz?.[p.id]?.[kind]).map(p => S.qz[p.id][kind]);
    // 連發多題時只解碼一次，換題庫或有人換座就重算。
    let cache = this.drawCache;
    if (cache?.list !== list || masks.length !== cache.masks.length || masks.some((m,i) => m !== cache.masks[i])) {
      const cost = new Uint8Array(list.length);
      for (const mask of masks) {
        const bits = C.bits(mask);
        for (let i = 0; i < cost.length; i++) cost[i] += C.saw(bits, i);
      }
      this.drawCache = cache = { list, masks, cost };
    }
    const past = new Set(used), no = S.tame && C.BANK[kind] === list ? C.awk(kind) : null;
    let best = Infinity, L = [];
    for (let i = 0; i < list.length; i++) {
      if (past.has(i) || no?.has(i)) continue;
      const cost = cache.cost[i];
      if (cost < best) { best = cost; L = []; }
      if (cost === best) L.push(i);
    }
    if (!L.length) L.push(used.find(i => i < list.length && !no?.has(i)));
    const i = this.pick(L), o = used.indexOf(i); if (o >= 0) used.splice(o, 1); used.push(i); (S.lq ||= []).push([kind, i]); return list[i];
  }
  // 開局時分隊。rand 每局重新打散，pick 照大家選的
  split() {
    const C = this.S.cup; if (C?.ph === "play") { if (threeCup(this.S)) return { tms: Object.fromEntries(this.ids.map(i => [i, this.S.side[i]])) }; if (C.mode === "duel") return { A: [C.pair[0]], B: [C.pair[1]] }; const [A, B] = sides(this.S); return { A, B }; }
    const k = this.S.game, m = teamMode(this.S, k); if (!m || this.ids.length < teamMin(k)) return null;
    if (m === "pick") { const [A, B] = sides(this.S); if (A.length && B.length) return { A, B }; }
    const o = this.shuf(this.ids), h = this.rnd(2) ? Math.ceil(o.length / 2) : Math.floor(o.length / 2); return { A: o.slice(0, h), B: o.slice(h) };
  }
  // 這局不用罰的人：玩到一半才坐下還沒出過手的、已經離席的、比反應的遊戲打到一半斷線的
  spare(i) { const S = this.S, g = S.g, p = this.P(i); return !p || S.mode === "room" && !!g && g.ph !== "end" && (!playing(S, p) || !!S.nu?.[i] || !!g.cut?.[i] && GAMES[S.game]?.f === "arcade"); }
  // 滿八口或連局被點名，多口改成一口
  amount(id, n) {
    const S = this.S;
    return n > 1 && (this.P(id)?.sips >= 8 || !S.cup && S.g && S.g.ph !== "end" && S.historyBook?.chain?.[id]) ? 1 : n;
  }
  drink(who, n = 1, why = "") {
    if (n > 1 && who.some(i => this.amount(i,n) < n)) return this.pour(Object.fromEntries(who.map(i => [i,n])), why);
    who = who.filter(i => this.P(i) && (why === "壞了規矩" || !this.spare(i))); if (!who.length) return;
    who.forEach(i => { const p = this.P(i); p.sips += n; p.hits++; });
    this.sipAt = this.S.g?.r; this.S.sip = { id: uid(8), who, n, why }; who.forEach(i => this.due1(i, n)); if (why !== "壞了規矩") this.S.hit = [...new Set([...(this.S.hit || []), ...who])];
  }
  // 發呆的人跟這次結算一起喝，不另外跳一次
  dozed(L) {
    if (!L.length) return; const s = this.S.sip; if (!s || this.sipAt !== this.S.g.r) return this.drink(L, 1, "發呆太久");
    const ns = { ...Object.fromEntries(s.who.map(i => [i, s.n])), ...s.ns }; L = L.filter(i => !(i in ns)); if (!L.length) return; L.forEach(i => { const p = this.P(i); p.sips++; p.hits++; ns[i] = 1; });
    Object.assign(s, { who: [...s.who, ...L], ...(new Set(Object.values(ns)).size > 1 || s.ns ? { ns, n: Math.max(...Object.values(ns)) } : {}) }); L.forEach(i => this.due1(i, 1)); this.S.hit = [...new Set([...(this.S.hit || []), ...L])];
  }
  // 最近幾口都能欠，不會被下一口蓋掉
  due1(i, n) { const q = this.P(i), L = Array.isArray(q.du?.[0]) ? q.du : []; q.du = [...L, [this.S.sip.id, n]].slice(-6); }
  // 同一次結算，每個人喝的不一樣多
  pour(ns, why = "") {
    const soft = [];
    for (const i of Object.keys(ns)) if (this.amount(i,ns[i]) < ns[i]) {
      ns[i] = 1; if (this.P(i)?.sips >= 8) soft.push(i);
      if (this.S.g && this.S.g.ph !== "end") (this.S.light ||= {})[i] = 1;
    }
    const who = Object.keys(ns).filter(i => ns[i] > 0 && !this.spare(i)); if (!who.length) return; const n = Math.max(...who.map(i => ns[i])); if (who.every(i => ns[i] === n)) { this.drink(who, n, why); if (soft.length && this.S.sip) this.S.sip.soft = soft; return; } who.sort((a, b) => ns[b] - ns[a]).forEach(i => { const p = this.P(i); p.sips += ns[i]; p.hits++; }); this.sipAt = this.S.g?.r; this.S.sip = { id: uid(8), who, n, ns: Object.fromEntries(who.map(i => [i, ns[i]])), why, ...(soft.length ? { soft } : {}) }; who.forEach(i => this.due1(i, ns[i])); this.S.hit = [...new Set([...(this.S.hit || []), ...who])]; }
  win(who) {
    for (const i of who) {
      const p = this.P(i);
      if (!p) continue;
      p.wins++;
      if (this.S.game && !this.S.roundWins?.includes(i)) (this.S.roundWins ||= []).push(i);
    }
  }
  knew(p, t, ok) { const q = this.P(p); if (!q) return; const k = q.k[t] ||= [0, 0]; k[1]++; if (ok) k[0]++; }
  best(id, key, v, low) { const p = this.P(id); if (!p) return; const o = p.b[key]; if (o === undefined || (low ? v < o : v > o)) p.b[key] = v; }
  // 慢慢來：作答的時間多一半。比快、比分數、即時對戰的不變
  slowly(o) {
    if (o.raw) { const { raw, ...p } = o; return p; } // 接著剩下的時間走，已經加過了
    const d = GAMES[this.S.game], now = this.now(); if (!this.S.slow || !d || d.live || d.score || ["brow", "react", "timer", "bomb"].includes(this.S.game) || !(o.endAt > now + 4000)) return o;
    const x = Math.round((o.endAt - now) / 2); return { ...o, endAt: o.endAt + x, ...(o.due >= o.endAt && { due: o.due + x }), ...(o.len && { len: o.len * 1.5 }) };
  }
  go(patch) { const g = this.S.g; Object.assign(g, this.slowly(patch)); g.r = rnd32() % 1e9; g.since = this.now(); if (g.ph === "end") delete this.S.bench; }
  tally() {
    const S = this.S, k = S.game; S.cnt[k] = (S.cnt[k] || 0) + 1; S.last[k] = this.now(); S.lastDish = k;
    // 沒有固定名單的遊戲，算開局的人和中途出過手的人
    const ids = GAMES[k].live ? S.g.order : Array.isArray(S.g.ids) ? S.g.ids.filter(i => this.on(i)) : new Set([...(S.st || []), ...this.ids.filter(i => !S.nu?.[i])]);
    for (const id of ids) { const p = this.P(id); if (p) p.rounds++; }
    return ids;
  }
  // 今晚規矩：每三局換輸的人定一條。跟電腦練習和對抗賽不定
  lawn(g) {
    const S = this.S;
    if (S.mode === "solo" || S.cup || g.void || this.ids.length < 3) return;
    S.lawN = (S.lawN || 0) + 1;
    if (S.lawN < 3 || S.law?.ph === "pick") return;
    S.lawN = 0;
    const here = this.ids.filter(i => !this.P(i).off);
    if (!here.length) return;
    const lost = here.filter(i => g.lose?.includes(i)), hit = here.filter(i => S.hit?.includes(i));
    const pool = lost.length ? lost : hit.length ? hit : here;
    const h = S.historyBook;
    const repeat = pool.filter(i => h.chain[i] >= 2);
    const candidates = repeat.length ? repeat : pool;
    const longest = Math.max(...candidates.map(i => h.cold[i] || 0));
    const by = this.pick(candidates.filter(i => (h.cold[i] || 0) === longest));
    S.law = { id: uid(6), ph: "pick", by, c: [0, 1, 2].map(() => this.draw("law", C.LAW)) };
  }
  // 抓人只能在沒開局、結算、或不用搶快的遊戲裡，免得打到一半跳出來
  get idle() { const g = this.S.g, d = GAMES[this.S.game]; return !this.S.game || !g || g.ph === "end" || d.f === "talk"; }
  law(p, x, boss) {
    const L = this.S.law, [k, v] = Array.isArray(x) ? x : []; if (!L || this.S.rcp || !this.on(p)) return false;
    if (k === "set" && L.ph === "pick" && L.c[v] && Number.isInteger(v) && (this.local || p === L.by || !this.on(L.by))) {
      const by = this.on(L.by) ? L.by : p;
      if (this.S.historyBook?.cold) delete this.S.historyBook.cold[by];
      this.S.law = { id: L.id, ph: "on", by, q: L.c[v], n: 0, got: {} };
      return true;
    }
    if (k === "off" && boss) { this.S.law = null; return true; }
    if (k === "got" && L.ph === "on" && this.on(v) && (this.local || v !== p) && this.idle && (L.hit?.[v] || 0) < LAWMAX && this.now() - (L.got?.[v] || 0) > 6000) { (L.got ||= {})[v] = this.now(); (L.hit ||= {})[v] = (L.hit[v] || 0) + 1; L.n++; /* 同一條規矩一個人最多罰兩口，不能盯著同一個人一直抓 */ this.drink([v], 1, "壞了規矩"); return true; }
    return false;
  }
  end(patch = {}) {
    // 畫面上寫誰喝，也要跟真的罰的人一樣
    if (patch.lose?.length) { const ex = patch.lose.filter(i => this.spare(i)); if (ex.length) { patch = { ...patch, ex: ex.filter(i => this.on(i)), lose: patch.lose.filter(i => !ex.includes(i)) }; if (patch.ns) patch.ns = Object.fromEntries(Object.entries(patch.ns).filter(([i]) => !ex.includes(i))); } }
    if (patch.ns && patch.ex?.length && patch.n) patch.n = Math.max(1, ...Object.values(patch.ns));
    if (this.S.g.nap) { const L = this.S.g.nap.filter(i => !patch.lose?.includes(i) && !this.spare(i) && !this.P(i).off); this.S.g.nap = L; this.dozed(L); }
    if (this.S.light && patch.lose?.some(i => this.S.light[i]) && this.S.game !== "mine") {
      // 同隊有人減量時，其餘人沿用這次實扣口數。
      const charged = this.sipAt === this.S.g.r ? this.S.sip?.ns : null;
      const ns = Object.fromEntries(patch.lose.map(i => [i, this.S.light[i] || patch.ns?.[i] || patch.n || charged?.[i] || 1]));
      patch = { ...patch, ns, n: Math.max(...Object.values(ns)), eased: true };
    }
    const participants = this.tally();
    const story = record(this.S, patch, this.now(), participants);
    if (GAMES[this.S.game].f === "arcade" && !patch.void) patch = {...patch, podiumWins:this.S.roundWins || []};
    if (story) patch = {...patch, story};
    this.lawn({ ...this.S.g, ...patch }); this.go({ ph: "end", due: 0, ...patch }); if (this.S.cup?.ph === "play") this.score(); }

  // ---- 團隊對抗賽 ----
  // 三隊全員同場。有人整隊缺席就不計分，並列第一也不加分。
  trioResult(points, patch) {
    const L = sides(this.S).map(l => l.filter(i => !this.spare(i) && !this.P(i).off));
    const best = Math.max(...points), missing = L.some(l => !l.length);
    const winner = missing || points.indexOf(best) !== points.lastIndexOf(best) ? null : points.indexOf(best);
    if (winner !== null) this.win(L[winner]);
    const lose = missing ? [] : L[uniqueLast(points)] || [];
    if (lose.length) this.drink(lose, 1, "三隊墊底");
    this.end({ ...patch, winner, lose, ...(missing && { void: "few" }) });
  }
  score() {
    const S = this.S, C = S.cup, g = S.g, duel = C.mode === "duel", L = g.lose || []; let w = null;
    if ("winner" in g) w = g.winner;
    else if (duel) { const l = C.pair.filter(i => L.includes(i)); if (l.length === 1) w = l[0] === C.pair[0] ? 1 : 0; } else if (g.A && L.length) w = g.A.includes(L[0]) ? 1 : 0;
    const p = w === null ? 0 : duel ? 1 : 2; if (p) { C.pt[w] += p; if (duel) C.mvp[C.pair[w]] = (C.mvp[C.pair[w]] || 0) + 1; }
    C.log.push({ k: S.game, m: C.mode, w, p, who: duel ? C.pair.map(i => this.P(i)?.name || "") : null }); g.cup = { w, p };
  }
  // 下一戰：團體戰和單挑輪流，盡量抽沒玩過的，每個人輪流上場
  match(mode) {
    const S = this.S, C = S.cup; C.ph = "pick";
    if (threeCup(S)) { C.mode = "team"; this.lot(); return; }
    C.mode = available(S).length > 2 && (mode ? mode === "team" : C.log.length % 2 === 0) ? "team" : "duel"; this.lot(); this.reps();
  }
  lot() { const C = this.S.cup, n = k => C.log.filter(x => x.k === k).length + (k === C.k ? .5 : 0), P = cupPool(this.S), m = Math.min(...P.map(n)); C.k = this.pick(P.filter(k => n(k) === m)); }
  reps() {
    const S = this.S, C = S.cup;
    // 次數相同時，先讓剛單挑過的人休息。沿用舊桌的出賽名單。
    let last = [];
    for (let i = C.log.length - 1; i >= 0; i--) {
      if (C.log[i].who) { last = C.log[i].who; break; }
    }
    C.pair = sides(S).map(L => {
      if (S.mode === "solo" && L.includes(S.host)) return S.host;
      const rank = id => 2 * (C.ap[id] || 0) + Number(last.includes(this.P(id).name));
      return this.shuf(L).sort((a, b) => rank(a) - rank(b))[0] || null;
    });
  }
  cupShuffle() {
    const S = this.S;
    S.side = {};
    this.shuf(available(S)).forEach((i, n) => S.side[i] = n % S.cup.pt.length);
  }
  cup(p, x, boss) {
    const S = this.S, [o, v] = Array.isArray(x) ? x : [], C = S.cup;
    if (!Array.isArray(x) || x.length > 2 || !this.on(p) || this.P(p).off) return false;
    if (v != null && !["teams","to","name","rep","mode","game"].includes(o)) return false;
    const trio = threeCup(S), enough = !trio || available(S).length >= 6;
    if (o === "new") {
      if (!boss || available(S).length < 2) return false;
      this.clear(); S.plan = S.rcp = null;
      const name = C ? C.name.slice(0, trio && enough ? 3 : 2) : [...TEAMS];
      S.cup = { ph: "set", name, pt: name.map(() => 0), to: C?.to || 5, log: [], ap: {}, mvp: {}, mode: null, k: null, pair: [null, null] };
      this.cupShuffle(); return true;
    }
    if (C && o === "quit" && boss) { this.clear(); if (trio) S.side = {}; S.cup = null; return true; } if (!C || S.game) return false; const mine = S.side?.[p], full = sides(S).every(l => l.length);
    if (o === "name") { if (C.ph === "over" || !Array.isArray(v) || v.length !== 2 || !Number.isInteger(v[0]) || v[0] < 0 || v[0] >= C.pt.length || !boss && mine !== v[0]) return false; const n = clean(v[1], 8); if (!n || C.name.some((t, i) => i !== v[0] && t === n)) return false; C.name[v[0]] = n; return true; }
    if (o === "rep" && C.ph === "pick" && C.mode === "duel") { const L = sides(S), s = L.findIndex(l => l.includes(v)); if (s < 0 || !boss && v !== p) return false; C.pair[s] = v; return true; }
    if (!boss) return false;
    if (o === "set") { if (C.ph === "over") return false; C.ph = "set"; return true; }
    if (C.ph === "set") {
      if (o === "teams" && !C.log.length && (v === 2 || v === 3 && available(S).length >= 6) && v !== C.pt.length) {
        C.name = C.name.slice(0, 2);
        if (v === 3) C.name.push(["綠隊", "青菜隊", "九層塔"].find(t => !C.name.includes(t)));
        C.pt = C.name.map(() => 0); C.mode = C.k = null; C.pair = [null, null];
        this.cupShuffle(); return true;
      }
      if (o === "to" && CUP.to.includes(v) && (!trio || C.pt.every(n => n < v))) { C.to = v; return true; }
      if (o === "shuf") { this.cupShuffle(); return true; }
      if (o === "ready" && full && enough) { this.match(); return true; } return false;
    }
    if (C.ph === "over") { if (o !== "again" || trio && (!full || !enough)) return false; delete C.win; Object.assign(C, { pt: C.pt.map(() => 0), log: [], ap: {}, mvp: {} }); this.match(); return true; }
    if (!trio && o === "mode" && (v === "duel" || v === "team" && available(S).length > 2)) { this.match(v); return true; }
    if (o === "lot") { this.lot(); return true; }
    if (o === "game" && cupPool(S).includes(v)) { C.k = v; return true; }
    if (o === "go" && C.ph === "pick" && full && enough) {
      if (C.mode === "team" && available(S).length < 3) { this.match("duel"); return true; }
      const L = sides(S); if (C.mode === "duel" && C.pair.some((i, s) => !L[s].includes(i))) { this.reps(); return true; }
      if (!cupPool(S).includes(C.k)) { this.lot(); return true; } /* 挑好之後有人走了，這款可能不能打 */ const k = C.k; this.clear(); C.ph = "play"; if (C.mode === "duel") { S.only = [...C.pair]; C.pair.forEach(i => C.ap[i] = (C.ap[i] || 0) + 1); } this.begin(k); return true;
    }
    return false;
  }
  // 一戰打完：有人到目標分數就頒獎，不然排下一戰
  onward() {
    const S = this.S, C = S.cup; this.clear(); const w = C.pt.findIndex(n => n >= C.to); if (w < 0) return this.match();
    C.ph = "over"; C.win = w; (S.cups ||= []).push({ name: [...C.name], pt: [...C.pt] }); const L = sides(S); this.win(L[w]);
    if (!threeCup(S)) this.drink(L[1 - w], 2, "輸了對抗賽");
    else {
      const third = uniqueLast(C.pt);
      if (third >= 0) this.drink(L[third], 1, "對抗賽季軍");
    }
  }

  // ---- 玩家 ----
  // 同一桌不能有兩個人叫一樣的名字，不然不知道是誰要喝
  uniq(id, name) { const has = n => this.S.players.some(q => q.id !== id && q.name === n); if (!has(name)) return name; for (let k = 2; ; k++) if (!has(name + k)) return name + k; }
  // 玩到一半才進來的，這局先不罰
  newly(id) { const g = this.S.g; if (this.S.mode === "room" && g && g.ph !== "end" && !this.S.st?.includes(id)) (this.S.nu ||= {})[id] = 1; } // st 是開局時在場的人，離席再回來不能逃酒
  // 換了手機的人：把舊座位的紀錄接到新的來
  same(o, n) {
    const S = this.S, a = this.P(o), b = this.P(n); if (!a || !b || a === b || a.bot || b.bot || a.on && !a.off || !b.on || b.off || !canMerge(S)) return false;
    for (const k of ["sips", "hits", "wins", "rounds"]) b[k] += a[k]; b.owe = (b.owe || 0) + (a.owe || 0); if (a.dry) b.dry = a.dry;
    const mix = (x = {}, y = {}) => { const m = { ...x }; for (const i in y) m[i] = m[i] ? [m[i][0] + y[i][0], m[i][1] + y[i][1]] : y[i]; return m; };
    b.k = mix(b.k, a.k); for (const q of S.players) if (q.k?.[o]) { q.k = mix(q.k, { [n]: q.k[o] }); delete q.k[o]; }
    for (const k in a.b) b.b[k] = b.b[k] === undefined ? a.b[k] : k === "react" ? Math.min(a.b[k], b.b[k]) : Math.max(a.b[k], b.b[k]);
    if (S.side && o in S.side) { S.side[n] = S.side[o]; delete S.side[o]; } if (S.law?.by === o) S.law.by = n; if (S.dt?.[o]) { S.dt[n] = Math.max(S.dt[n] || 0, S.dt[o]); delete S.dt[o]; }
    const h = S.historyBook;
    if (h) {
      if (h.debut?.[o]) {
        const earlier = h.debut[o], current = h.debut[n];
        const first = !current || earlier[0] < current[0] ? earlier : current;
        h.debut[n] = [first[0], first[1], Math.max(current?.[2] || 0, earlier[2] || 0)];
        delete h.debut[o];
      }
      for (const dict of [h.best,h.run,h.saves,h.cold,h.chain]) if (dict?.[o]) {
        dict[n] = Math.max(dict[n] || 0,dict[o]); delete dict[o];
      }
      h.prev = h.prev.map(i => i === o ? n : i);
      const old = Object.values(h.pairs);
      h.pairs = {}; h.rival = null;
      for (const row of old) {
        const i = row.a === o ? n : row.a, j = row.b === o ? n : row.b;
        if (i === j) continue;
        const [a,b] = [i,j].sort(), pair = h.pairs[JSON.stringify([a,b])] ||= { a,b,x:0,y:0 };
        pair.x += i === a ? row.x : row.y; pair.y += i === a ? row.y : row.x;
        if (pair.x && pair.y && (!h.rival || pair.x+pair.y > h.rival.x+h.rival.y)) h.rival = pair;
      }
    }
    if (S.owner === o) S.owner = S.host = n; S.players = S.players.filter(q => q !== a); b.name = this.uniq(n, b.nm || b.name); return true;
  }
  addPlayer(id, name, av, bot) {
    let p = this.P(id);
    if (this.here.filter(i => i !== id).length >= MAX) return null;
    if (p) { if (!p.on) this.newly(id); else if (p.off && this.now() - p.off > 8000 && this.S.g && this.S.g.ph !== "end") (this.S.g.cut ||= {})[id] = 1; p.on = true; p.off = 0; if (name && name !== p.nm) { p.nm = name; p.name = this.uniq(id, name); } if (av) p.av = av; this.seat(id); return p; }
    // 離線的空位不佔名額：沒玩過的先讓，還是太多才請走玩最少的
    const gone = this.S.players.filter(q => !q.on).sort((a, b) => a.rounds - b.rounds);
    while (gone.length && (this.S.players.length >= SEATS || this.S.players.length >= MAX && !gone[0].rounds)) { const z = gone.shift().id; this.S.players = this.S.players.filter(q => q.id !== z); if (this.S.qz) delete this.S.qz[z]; }
    name ||= "無名"; this.newly(id); p = { id, nm: name, name: this.S.mode === "room" ? this.uniq(id, name) : name, av: av || [0, 0], on: true, off: 0, sips: 0, hits: 0, wins: 0, rounds: 0, k: {}, b: {} };
    if (bot) p.bot = 1;
    this.S.players.push(p); if (!bot && !this.S.owner) this.S.owner = this.on(this.S.host) ? this.S.host : id;
    this.seat(id); return p;
  }
  // 有人坐下（或回來）：房主不能是空的，開桌的人回來就還給他；輪到的人不在，就接下去
  seat(id) {
    const S = this.S; if (S.owner === id || !this.on(S.host)) { S.host = id; S.hostAt = this.now(); } if (S.cup && S.side?.[id] === undefined) {
      const L = sides({ ...S, g: null }); S.side ||= {}; S.side[id] = L.findIndex(l => l.includes(id));
    }
    if (threeCup(S) && S.g && S.g.ph !== "end" && !S.st.includes(id) && !S.bench?.includes(id)) (S.bench ||= []).push(id);
    const g = S.g, d = S.game && GAMES[S.game]; if (!g || g.ph === "end" || this.ids.length < this.floor()) return;
    for (const k of ["t", "from", "by"]) if (g[k] && !this.on(g[k])) { const z = g[k], nx = this.next(z, g.ids); if (d.gone) d.gone(this, g, z, nx); else g[k] = nx; break; }
    this.settle();
  }
  // 斷線多久才算離桌。只剩兩個人時多等一下，不然整局直接沒了
  grace() { const g = this.S.g; return g && g.ph !== "end" && this.ids.length - 1 < this.floor() ? 90000 : GRACE; }
  floor() { const d = GAMES[this.S.game]; return d.keep || Math.min(2, d.min); } // 少於這個人數就玩不下去
  heir() { return this.S.players.find(q => q.on && !q.off && !q.bot && q.id !== this.S.host); }
  // 斷線先記時間，寬限內回來就當沒事
  lost(id) { const p = this.P(id); if (p?.on && !p.off) p.off = this.now(); }
  // left 是自己離席或被請走，不是斷線
  drop(id, remove, left) {
    const p = this.P(id); if (!p) return;
    const was = playing(this.S, p), nx = this.next(id, this.S.g?.ids);
    p.on = false; p.off = 0;
    // 有人走了，電腦先想好的步數可能已經不成立。動作遊戲的成績照舊
    for (const i in this.bw || {}) if (this.bw[i].a?.[0] !== "score") delete this.bw[i];
    delete this.S.wish[id];
    if (this.S.host === id) { const h = this.heir() || this.S.players.find(q => q.on && !q.bot); if (h) this.S.host = h.id; }
    if (left && this.S.owner === id) this.S.owner = this.S.host === id ? null : this.S.host;
    if (was && this.S.g && this.S.g.ph !== "end" && (this.ids.length || available(this.S).length)) {
      const d = GAMES[this.S.game];
      if (threeCup(this.S) && sides(this.S).some(l => !l.length)) this.pause();
      else if (!this.ids.length && d.free) this.begin(this.S.game, this.S.g);
      else if (this.ids.length < this.floor()) this.pause();
      else if (d.gone) d.gone(this, this.S.g, id, nx, left);
      else if (this.S.g.t === id) this.S.g.t = nx;
      const h = this.S.g; if (h && h.ph !== "end" && h.ids && this.ids.length && !h.ids.some(i => this.on(i))) this.begin(this.S.game); // 原本在玩的人全走了
      this.settle();
    }
    if (remove) { this.S.players = this.S.players.filter(q => q.id !== id); if (this.S.qz) delete this.S.qz[id]; if (this.S.host === id) this.S.host = this.S.players.find(q => q.on)?.id || null; }
  }

  // ---- 流程 ----
  clear() { delete this.S.bench; this.S.hostAt = this.now(); this.S.lq = []; this.S.g = this.S.game = this.S.lob = this.S.sip = this.S.only = null; this.ink = []; }
  // 人不夠了：合菜停在這道菜的說明頁等人回來，單點就回菜單
  pause() {
    const { game, cup, only } = this.S;
    if (cup && only) for (const id of only) {
      if (cup.ap[id] > 1) cup.ap[id]--;
      else delete cup.ap[id];
    }
    this.clear();
    if (cup) return this.match(cup.mode);
    if (this.S.plan) this.S.lob = game;
  }
  can(k) { const d = has(k) && GAMES[k]; return !!d && available(this.S).length >= d.min && !(this.local && d.phones) && !(this.S.mode === "solo" && NOBOT.includes(k)); }
  begin(k, prev) {
    // 斷線者保留座位，這局回來只旁觀
    if (this.S.mode === "room" && (!this.S.g || this.S.g.ph === "end" || GAMES[this.S.game]?.free))
      this.S.bench = this.S.players.filter(p => !p.on || p.off).map(p => p.id);
    this.S.roundWins = []; this.S.rescue = this.S.light = null;
    this.S.game = k; this.S.lob = null; this.S.wish = {}; this.ink = [];
    this.S.g = { ph: "", v: {}, due: 0 }; this.S.lq = []; this.S.hit = []; this.S.nu = {}; this.S.st = this.ids;
    const o = GAMES[k].start(this, prev || {});
    this.S.g = { v: {}, due: 0, ...this.slowly(o) };
    this.go({});
    if (k === "draw") this.S.g.canvas = this.S.g.r;
  }
  menuFor(x) {
    const S = this.S, stage = pace(S,this.now()), list = [];
    let last = type(S.lastDish);
    for (const entry of PLANS[x].p) {
      const k = entry[0];
      if (k !== "water" && (!this.can(k) || this.local && k === "order" && this.ids.length > 5)) continue;
      if (stage >= 3 && k !== "water" && !quietDish(k)) continue;
      if (k !== "water" && type(k) === last) continue;
      if (k === "water" && !list.length) continue;
      list.push(entry); last = type(k);
    }
    if (!list.length) {
      const fallback = ["deep","far","never"].find(k => this.can(k) && type(k) !== last);
      if (fallback) return [[fallback,1]];
    }
    if (stage === 4) {
      const tail = list.filter(([k]) => k !== "water").slice(-2);
      if (tail.length === 2 && type(tail[0][0]) === type(tail[1][0])) tail.shift();
      return tail;
    }
    return list;
  }
  step() {
    const N = this.S.plan;
    while (++N.i < N.p.length) {
      const [k, , lv] = N.p[N.i];
      if (N.paced && k !== "water") {
        const stage = pace(this.S,this.now());
        if (stage >= 3 && !quietDish(k)) continue;
        if (stage === 4 && N.p.slice(N.i + 1).filter(([key]) => quietDish(key) && this.can(key)).length >= 2) continue;
        if (N.i && N.p[N.i-1][0] !== "water" && type(k) === type(this.S.lastDish)) continue;
      }
      if (k === "water" || this.can(k) && !(k === "order" && this.local && this.ids.length > 5)) { /* 一支手機輪流玩老闆點菜，六個人要等太久 */ this.clear(); this.S.lob = k; N.done = 0; if (lv !== undefined) this.S.lv = lv; return; }
    }
    this.finish();
  }
  finish() {
    this.clear(); this.S.plan = null; const C = this.S.cup; if (C && C.ph !== "over" && C.log.length) (this.S.cups ||= []).push({ name: [...C.name], pt: [...C.pt] }); if (threeCup(this.S)) this.S.side = {}; this.S.cup = null;
    this.S.nid ??= uid(16);
    this.S.rcp = { id: this.S.nid, at: this.now(), aw: nightAwards(this.S), cups: this.S.cups || [], q: this.closing() };
    this.onEnd?.(this.S);
  }
  closing() {
    this.S.lq = [];
    const k = this.S.lastDish, dish = GAMES[k]?.n;
    if (!dish) return "下次開桌，第一道想點什麼？";
    const questions = [
      "最後一道「" + dish + "」，誰的表情最值得重播？",
      "今晚收在「" + dish + "」。下次還想找誰再比一次？",
      "「" + dish + "」收尾，誰最像演八點檔？",
      "「" + dish + "」散場，哪個畫面明天還會被拿出來講？",
      "用「" + dish + "」開間熱炒店，招牌要寫什麼？",
      "收在「" + dish + "」。下次哪一局要原班人馬重來？"
    ];
    return questions[nightIndex(this.S) % questions.length];
  }
  settle() {
    for (let i = 0; i < 4; i++) {
      const g = this.S.g; if (!g || g.ph === "end") return;
      const d = GAMES[this.S.game], n = d.need?.(this, g);
      if (!n || !n.length || !n.every(k => k in g.v)) return;
      const r = g.r; d.open(this, g); if (this.S.g?.r === r) return;
    }
  }
  // 玩家動作。回傳 true 代表狀態有變。
  act(p, a, x, r) {
    const S = this.S, boss = this.local || p === S.host || S.mode === "solo";
    if (!this.P(p)) return false; if (p === S.host) S.hostAt = this.now();
    switch (a) {
      case "wish": if (!S.lob && (!S.game || S.g?.ph === "end" || GAMES[S.game]?.free) && (x === null || has(x))) { if (x && S.wish[p] !== x) S.wish[p] = x; else delete S.wish[p]; return true; } return false;
      case "lob": if (boss && this.can(x)) { this.clear(); S.plan = null; S.rcp = null; S.cup = null; S.lob = x; if (GAMES[x].fill && S.opt[x] === undefined && S.mode === "room" && available(S).length < 4) S.opt[x] = 3; return true; } return false;
      case "opt": if (boss && S.lob && Number.isInteger(x) && GAMES[S.lob]?.o?.[x]) { S.opt[S.lob] = x; return true; } return false;
      case "side": { if (S.cup ? S.cup.ph !== "set" : !S.lob || teamMode(S, S.lob) !== "pick") return false; const [i, s] = Array.isArray(x) ? x : [p, x]; if (threeCup(S) && (!this.on(p) || this.P(p).off || this.P(i)?.off) || Array.isArray(x) && x.length !== 2 || typeof i !== "string" || s !== 0 && s !== 1 && !(s === 2 && threeCup(S)) || !this.on(i) || i !== p && !boss) return false; const L = sides(S); if (!S.cup) S.side = {}; L.forEach((l, n) => l.forEach(q => S.side[q] = n)); S.side[i] = s; return true; }
      case "start": if (!boss || !S.lob) return false; if (S.lob === "water") { if (S.historyBook) S.historyBook.rest = minutes(S,this.now()); this.step(); } else if (teamMode(S, S.lob) === "pick" && available(S).length >= teamMin(S.lob) && sides(S).some(l => l.length < sideMin(S.lob))) return false; else if (this.can(S.lob)) this.begin(S.lob); else return false; return true;
      case "cup": return this.cup(p, x, boss);
      case "menu": if (!boss) return false; if (S.cup) { if (!S.game || S.g?.ph === "end") return false; this.pause(); return true; } this.clear(); S.plan = null; S.rcp = null; return true;
      case "plan": if (!boss || !Number.isInteger(x) || !PLANS[x] || available(S).length < PLANS[x].min) return false; S.rcp = null; S.cup = null; S.plan = { x, i: -1, done: 0, p: this.menuFor(x), paced: 1 }; this.step(); return true;
      case "skip": if (!boss || !S.plan || Number.isInteger(x) && x !== S.plan.i) return false; /* 晚到的跳過，不能跳掉下一道 */ this.step(); return true;
      case "bill": if (!boss || S.rcp) return false; /* 分數到了就先頒獎，再結帳 */ if (S.cup && S.cup.ph !== "over" && S.cup.pt.some(n => n >= S.cup.to)) this.onward(); this.finish(); return true;
      case "fresh": if (!boss) return false; this.clear(); S.rcp = null; S.plan = null; if (threeCup(S)) S.side = {}; S.cup = null; S.cups = []; S.law = null; S.lawN = 0; S.dt = {}; S.cnt = {}; S.nid = null; S.at = this.now(); S.last = {}; delete S.lastDish; delete S.historyBook; delete S.roundWins; delete S.rescue; delete S.light; Object.values(S.fan || {}).forEach(f => { f.pt = 0; delete f.pick; delete f.at; delete f.last; delete f.vt; }); if (S.fan) S.fsip = S.sip?.id ?? null; S.players.forEach(q => Object.assign(q, { owe: 0, du: null, sips: 0, hits: 0, wins: 0, rounds: 0, k: {}, b: {}, sv: null })); return true;
      // 這口先欠著，之後想到再還。同一口只能欠一次
      case "owe": { if (S.rcp) return false; const q = this.P(p), L = Array.isArray(q.du?.[0]) ? q.du : q.du ? [q.du] : [], z = L.find(d => d[0] === x); if (!z) return false; q.owe = (q.owe || 0) + z[1]; q.du = L.filter(d => d !== z); return true; }
      // 今晚不喝酒：照玩，輪到就喝飲料，全桌都看得到
      case "dry": { const q = this.P(p); q.dry = x === 0 || x === 1 ? !!x : !q.dry; return true; }
      case "tame": case "slow": if (!boss) return false; S[a] = x ? 1 : 0; return true;
      case "law": return this.law(p, x, boss);
      case "pay": { if (S.rcp) return false; const q = this.P(p); if (!(q.owe > 0) || Number.isInteger(x) && x !== q.owe) return false; /* 連點兩下只算一次 */ q.owe--; return true; }
      // 請離席跟自己離席一樣，玩過的紀錄留著
      case "kick": { const q = this.P(x); if (!boss || x === p || !q) return false; this.drop(x, S.mode !== "room" || !q.rounds && !q.sips && !q.wins, true); return true; }
      // 房主人不在、手機卻還開著：一分半沒動靜，別人可以先接手。開桌的人隨時能拿回來
      case "lead": if (S.mode !== "room" || p === S.host || !this.on(p) || S.owner !== p && !this.away()) return false; S.owner ??= S.host; S.host = p; S.hostAt = this.now(); return true;
      case "same": return !!boss && S.mode === "room" && Array.isArray(x) && this.same(x[0], x[1]);
      case "host": if (!boss || S.mode !== "room" || !this.on(x) || this.P(x).off || this.P(x).bot) return false; S.host = S.owner = x; return true;
      case "pack": if (!boss || x && !(typeof x.kind === "string" && Array.isArray(x.items) && x.items.length && x.items.every(i => typeof i === "string"))) return false; S.pack = x || null; delete S.decks["x" + x?.kind]; return true;
    }
    const g = S.g; if (!S.game || !g || r !== g.r) return false;
    const d = GAMES[S.game];
    if (S.only && !S.only.includes(p) && !this.local && !["next", "go", "light", "open"].includes(a) && !(a === "md" && boss)) return false; // 觀戰的人不能動手
    // 下一局：誰都能按，全部的人都按了才開始。有人一直沒按，房主等十五秒後可以先開
    if (a === "next" && g.ph === "end") {
      if (S.cup && !this.P(p).bot && this.now() - g.since < 2000) return false;
      if (S.mode === "room") {
        if (x === "all") { if (!boss || this.now() - g.since < WAIT) return false; }
        else { if (g.rdy?.[p]) return false; (g.rdy ??= {})[p] = 1; if (!this.ready()) return true; }
      }
      this.onto(); return true;
    }
    if (S.bench?.includes(p) && !(boss && (a === "next" && d.free || ["go", "open", "md", "mix", "more", "lv", "tovote", "said", "hurry", "closeTalk"].includes(a)))) return false;
    if (a === "next" && d.free) {
      if (S.game === "deep" && S.plan && S.plan.done + 1 >= S.plan.p[S.plan.i][1]) {
        if (!boss) return false;
        d.act(this, g, p, "closeTalk");
      } else this.onto();
      return true;
    }
    if (g.ph === "end") return false;
    // 時間已經到了，計時還沒跑：先結算，晚到的不算
    if (g.due && this.now() >= g.due || g.late && g.late[0] === r && this.now() >= g.late[1]) { this.pump(); return true; }
    if (a === "cheer") {
      if (!this.ids.includes(p) || this.local || g.endAt && this.now() >= g.endAt) return false;
      if (S.game === "sneak" && g.ph === "talk") {
        if (!g.ids.includes(p) || !g.ids.includes(x) || p === x || g.doubts?.[p]?.includes(x)) return false;
        const votes = (g.doubts ||= {})[p] ||= [];
        votes.push(x);
        return true;
      }
      const o = offer(S, g, p);
      if (!o || x !== o.key) return false;
      if (g.applause?.key !== x) g.applause = { key: x, r, voters: [] };
      const voters = g.applause.voters;
      if (voters.includes(p)) return false;
      voters.push(p);
      if (S.game === "draw" && g.hs?.length && g.hs[0] > this.now() + 1000)
        g.due = g.hs[0] = Math.max(this.now() + 1000, g.hs[0] - 2000);
      if (o.item.length === 2) g.praise = (g.praise || 0) + 1;
      else if (S.game !== "king" && S.game !== "sheep" && voters.length > (g.bestShow?.n || 0)) g.bestShow = { n: voters.length, item: o.item.slice(2) };
      return true;
    }
    if (a === "open") { if (!boss) return false; const n = d.need?.(this, g); if (n && Object.keys(g.v).length && !d.phones) d.open(this, g); }
    else { const mine = g.t === p; d.act?.(this, g, p, a, x); if (S.nu?.[p] && (mine || p in g.v && d.f !== "arcade")) delete S.nu[p]; }
    this.settle();
    return true;
  }
  // 還在線上的真人都按了嗎
  ready() { const g = this.S.g; if (!g?.rdy) return false; const on = this.S.players.filter(p => p.on), here = on.filter(p => !p.off), L = here.filter(p => !p.bot);
    // 有人剛斷線、剩下的人不夠開，就等他回來或等他逾時離桌
    return here.length > 0 && L.every(p => g.rdy[p.id]) && (here.length === on.length || here.length >= Math.max(2, GAMES[this.S.game].min)); }
  onto() {
    const S = this.S, g = S.g, k = S.game, d = GAMES[k]; if (S.cup) return this.onward(); if (d.free && g.ph !== "end") {
      d.remember?.(g);
      this.tally();
      if (S.historyBook) { S.historyBook.run = {}; S.historyBook.prev = []; S.historyBook.chain = {}; }
    }
    delete S.bench;
    if (S.plan && ++S.plan.done >= S.plan.p[S.plan.i][1]) this.step();
    else if (!this.can(k)) { if (S.plan && this.ids.length > 1) this.step(); else this.pause(); }
    else this.begin(k, g);
  }
  leadAt() { const S = this.S, g = S.g; return (!g || g.ph === "end" || !g.due && (g.ph === "ready" || !GAMES[S.game]?.live)) ? Math.max(S.hostAt ??= this.now(), g?.since || 0) + LEAD : null; }
  away() { const at = this.leadAt(); return at !== null && this.now() > at; }
  // 時間推進：到期的計時、離線太久的人、電腦玩家
  // 有人放著手機不動，不能讓整桌一直等：
  // 大家要一起交的，只差一兩個人就倒數，時間到直接開；輪到一個人的，太久沒動就幫他出手
  get turn() { const g = this.S.g; return g.t || (g.ph === "ready" ? g.from : null); }
  tardy() {
    const g = this.S.g, d = GAMES[this.S.game]; if (!g || !d || this.S.mode !== "room" || g.ph === "end" || (g.due && this.S.game !== "letter") || d.live) return null;
    const n = d.need?.(this, g), slow = this.S.slow ? 1.5 : 1;
    if (n) {
      if (d.phones || n.length < 3) return null; const miss = n.filter(i => !(i in g.v)).length, pen = g.ph === "write";
      return !miss ? null : miss <= Math.max(1, Math.floor(n.length * .2)) ? [1, (pen ? 45 : 20) * slow] : n.length - miss >= n.length / 2 ? [2, (pen ? 100 : 60) * slow] : null;
    }
    return HURRY.includes(this.S.game) && this.on(this.turn) && !this.P(this.turn).bot && this.ids.length > 2 ? [3, (["king", "wave"].includes(this.S.game) ? 100 : 60) * slow] : null;
  }
  // 倒數記在 g.late：[局號, 時間, 種類]
  watch() {
    const g = this.S.g, w = this.tardy(), l = g?.late; if (!w) { if (l) { delete g.late; return true; } return false; }
    const at = this.now() + w[1] * 1e3; if (l && l[0] === g.r && (l[2] === w[0] || l[1] <= at)) return false; g.late = [g.r, at, w[0]]; return true;
  }
  hurry() {
    const g = this.S.g, d = GAMES[this.S.game], k = g.late[2], t = this.turn; delete g.late;
    if (k < 3) { d.fillIn?.(this, g); const n = d.need?.(this, g); if (this.S.g !== g || g.ph === "end") return; const nap = NAP[this.S.game]?.includes(g.ph) ? (n || []).filter(i => !(i in g.v) && !this.P(i).bot && !this.P(i).off && !g.cut?.[i] && this.S.st?.includes(i) && !this.S.nu?.[i]) : []; if (nap.length) g.nap = [...new Set([...(g.nap || []), ...nap])];
      if (n?.every(i => i in g.v)) this.settle(); else if (Object.keys(g.v).length) d.open(this, g); return; }
    const m = g.ph === "set" ? ["light"] : g.ph === "ready" ? ["spin"] : d.bot?.(this, g, t); if (m) this.act(t, m[0], m[1], g.r);
  }
  dueAt() {
    let t = Infinity; const g = this.S.g;
    this.watch(); if (g?.due) t = g.due; if (g?.ph === "end" && this.ready()) return this.now(); if (g?.late) t = Math.min(t, g.late[1]);
    if (g && g.ph !== "end") this.S.players.forEach(p => { if (p.bot && p.on) { const at = this.botAt(p.id); if (at) t = Math.min(t, at); } });
    const gr = this.grace(); this.S.players.forEach(p => { if (p.on && p.off) t = Math.min(t, p.off + (p.id === this.S.host && this.heir() ? HOSTG : gr)); });
    return t;
  }
  botAt(id) {
    const g = this.S.g, d = GAMES[this.S.game]; if (!d?.bot) return 0;
    this.bw ??= {}; const key = g.r + ":" + g.ph + ":" + (g.t || "") + ":" + Object.keys(g.v).includes(id) + ":" + (g.step || 0) + ":" + (d.bk?.(g, id) ?? "");
    const w = this.bw[id];
    if (w?.key === key) return w.at;
    const a = d.bot(this, g, id);
    this.bw[id] = { key, a, n: w?.key === null ? w.n : 0, at: a ? this.now() + (a[2] ?? 900 + this.rnd(1600)) : 0 };
    return this.bw[id].at;
  }
  pump() {
    let ch = false; const now = this.now();
    for (let guard = 0; guard < 20; guard++) {
      const g = this.S.g; if (g?.ph === "end" && this.ready()) { this.onto(); ch = true; continue; } // 最後一個沒按的人離開了
      if (g?.due && now >= g.due) { g.due = 0; GAMES[this.S.game].tick(this, g); this.settle(); ch = true; continue; }
      if (this.watch()) ch = true; if (g?.late && now >= g.late[1]) { this.hurry(); ch = true; continue; }
      if (g && g.ph !== "end") {
        const b = this.S.players.find(p => { if (!p.bot || !p.on) return false; const at = this.botAt(p.id); return at && now >= at; });
        if (b) {
          const w = this.bw[b.id], [a, x] = w.a, was = JSON.stringify(g); w.at = 0; this.act(b.id, a, x, g.r); ch = true;
          // 想好之後局面變了，這一手被退回：重新想，不然整桌停在他身上。最多三次
          if (this.S.g === g && this.bw[b.id] === w && w.n < 3 && JSON.stringify(g) === was) this.bw[b.id] = { key: null, n: w.n + 1 };
          continue;
        }
      }
      const h = this.P(this.S.host), hr = this.heir(); if (h?.on && h.off && hr && now >= h.off + HOSTG) { this.S.host = hr.id; this.S.hostAt = now; ch = true; continue; }
      const gr = this.grace(), z = this.S.players.find(p => p.on && p.off && now >= p.off + gr);
      if (z) { this.drop(z.id); ch = true; continue; }
      break;
    }
    return ch;
  }

  // 給某位玩家看的狀態：別人的牌、答案、身分都先拿掉
  viewFor(id) {
    this.watch(); // 送出去之前先更新倒數，不然手機拿到的是舊的
    const S = this.S, d = S.game && GAMES[S.game]; let g = S.g;
    if (g) {
      g = { ...g };
      if (g.ph !== "end") {
        if (!d.openV) g.v = Object.fromEntries(Object.entries(g.v).map(([k, x]) => [k, k === id ? x : 1]));
        d.hide?.(g, id, this);
      }
      if (g.ph !== "end") {
        const o = offer(S, S.g, id);
        if (o) {
          const voters = g.applause?.key === o.key ? g.applause.voters : [];
          g.cheer = { key: o.key, label: o.label, n: voters.length, mine: voters.includes(id) };
        }
        delete g.bestShow;
      }
      if (S.game === "sneak" && g.ph === "talk" && g.ids.includes(id)) g.suspects = g.doubts?.[id] || [];
      if (g.doubts && g.ph === "end") {
        const counts = g.ids.map(i => [i, Object.values(g.doubts).filter(v => v.includes(i)).length]);
        g.suspect = counts.sort((a, b) => b[1] - a[1])[0];
      }
      delete g.doubts; delete g.applause;
      // 畫家的猜錯紀錄不外送；喊菜也叫 miss，那是漏單數，要留著
      if (S.game === "draw") delete g.miss;
      if (S.game === "chain") delete g.books;
      if (S.game === "letter" && g.late?.[0] === g.r && g.endAt) g.endAt = Math.min(g.endAt, g.late[1]);
      delete g.due; g.need = d.need && S.g.ph !== "end" ? (d.need(this, S.g) || []) : [];
      // 匿名對決：誰在投票也不能說，不然扣掉就知道作者是誰
      if (d.veil?.(S.g)) { const N = g.need, me = N.includes(id), o = N.filter(i => i !== id), k = Object.keys(S.g.v).filter(i => i !== id).length, all = Math.max(o.length, k, (S.g.vn || 0) - (me ? 1 : 0)); g.need = [...(me ? [id] : []), ...Array.from({ length: all }, (_, i) => "#" + i)]; g.v = { ...(id in S.g.v ? { [id]: S.g.v[id] } : {}), ...Object.fromEntries(Array.from({ length: k }, (_, i) => ["#" + i, 9])) }; }
    }
    const hush = g && g.ph !== "end" && ["draw", "spy", "cipher", "stroke", "far", "fib", "haunt", "raid", "quip", "brow", "gossip", "soup", "sign"].includes(S.game);
    return { ...S, g, historyBook: undefined, roundWins: undefined, rescue: undefined, light: undefined, tabs: undefined, leadAt: this.leadAt(), decks: undefined, used: undefined, fan: undefined, fsip: undefined, qz: undefined, lq: hush ? [] : S.lq, pack: S.pack && { title: S.pack.title, kind: S.pack.kind, n: S.pack.items.length } };
  }
}

export function awards(S) {
  const a = S.players, o = [];
  const say = (t, ps, d) => { if (ps.length && ps.length <= 2) o.push([t, ps.map(p => p.name).join("、"), d]); };
  const top = (f, min, low) => { const v = a.map(f).filter(x => x !== undefined); if (!v.length) return []; const m = low ? Math.min(...v) : Math.max(...v); return low || m >= min ? a.filter(p => f(p) === m) : []; };
  say("今晚贏最多", top(p => p.wins, 2), "桌上最難纏的對手");
  const fast = top(p => p.b.react, 0, true); if (fast.length) say("手最快", fast, `${fast[0].b.react} 毫秒搶到杯子`);
  const st = top(p => p.b.stack, 3); if (st.length) say("蒸籠疊最高", st, `疊了 ${st[0].b.stack} 層`);
  const rn = top(p => p.b.run, 100); if (rn.length) say("最會走回家", rn, `走了 ${rn[0].b.run} 公尺`);
  const rate = p => { const v = Object.values(p.k), n = v.reduce((s, x) => s + x[1], 0); return n >= 3 ? v.reduce((s, x) => s + x[0], 0) / n : 0; };
  say("最懂大家", top(rate, .01), "猜人心最準");
  let bp = null;
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const n = (a[i].k[a[j].id]?.[0] || 0) + (a[j].k[a[i].id]?.[0] || 0); if (n >= 2 && (!bp || n > bp[0])) bp = [n, a[i].name + " 和 " + a[j].name]; }
  if (bp && a.length > 2) o.push(["最有默契", bp[1], `互相猜中 ${bp[0]} 次`]);
  say("吹牛大王", top(p => p.b.bluff ?? 0, 1), "骰盅底下贏最多");
  say("唬爛大王", top(p => p.b.fib ?? 0, 2), "掰的比真的還像真的");
  say("最佳臥底", top(p => p.b.spy ?? 0, 1), "撐到最後沒被抓");
  say("最常被點名", top(p => p.hits, 3), "回家前記得喝水");
  return o.slice(0, 6);
}
