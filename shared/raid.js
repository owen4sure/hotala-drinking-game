// 每回合亮出攻擊方向，擋住才算傷害。
export const HEARTS = 2, MAXR = 5, SHOW = 2600;
export const MV = { smash: "往右揮", charge: "往左揮", ult: "雙拳齊下" };
const active = (T,g) => g.ids.filter(i => T.active(i));
// 練習時先喊分工，不讀已出的拳盾。
export const cover = (ids,g,id) => (ids.indexOf(id)+g.n+(g.seed || 0))%ids.length < g.k;
const shields = (size,m) => Math.max(1, Math.min(size-1, Math.round(size * (m === "ult" ? .65 : m === "charge" ? .5 : .35))));
function scale(g,size) {
  if (!size || g.over) return;
  if (g.size !== size) {
    const hits = g.plan.map(m => size - shields(size,m));
    const max = Math.max(1,hits.reduce((a,b) => a+b,0) - Math.min(...hits));
    g.hp = g.max ? Math.max(1,Math.ceil(max*g.hp/g.max)) : max;
    g.max = max; g.size = size;
  }
  g.k = shields(size,g.mv);
}
export const raid = {
  n: "酒桶魔王", f: "wit", min: 2, phones: 1, mins: 1, clip: 1, cv: 1,
  d: "喊好幾個人擋，剩下的人打魔王。",
  lead: 3, how: ["商量好誰按打、誰按擋", "盾夠才打得中，五回合內打倒魔王", "輸了就由出力最少的人喝一口"],
  start(T,prev) {
    const ids = T.ids, plan = T.shuf(["smash","charge","ult"]);
    const tail = T.shuf(["smash", ids.length===3 ? "ult" : "charge"]);
    if (tail[0] === plan[2]) tail.reverse();
    plan.push(...tail);
    if (prev?.plan?.join() === plan.join()) [plan[0],plan[1]] = [plan[1],plan[0]];
    const g = { ids, seed:T.rnd(1e9), hearts:HEARTS, cnt:{}, plan, ...this.move(T,1,plan) };
    scale(g,ids.length); return g;
  },
  hide(g) { delete g.plan; },
  move(T,n,plan) {
    const due = T.now()+4000;
    return { ph:"ask", mv:plan[n-1], n, power:1, len:4, v:{}, ev:null, due, endAt:due };
  },
  need(T,g) {
    if (g.ph !== "ask") return null;
    const ids = active(T,g);
    if (g.plan) scale(g,ids.length);
    return ids;
  },
  act(T,g,p,a,x) {
    if (a === "do" && ["guard","hit","charge"].includes(x) && g.ph === "ask" && g.ids.includes(p) && !(p in g.v) && T.now()<T.deadline(g))
      g.v[p] = x === "hit" ? "hit" : "guard";
  },
  open(T,g) {
    const ids = this.need(T,g), guard = ids.filter(i => g.v[i] === "guard"), hit = ids.filter(i => g.v[i] === "hit");
    const bad = guard.length < g.k, hearts = Math.max(0,g.hearts - Number(bad)), sum = bad ? 0 : hit.length;
    const hp = Math.max(0,g.hp - sum), dm = Object.fromEntries(hit.map(i => [i,Number(!bad)]));
    for (const i of g.ids) {
      const r = g.cnt[i] ||= { d:0,h:0,g:0,z:0,n:0 };
      if (hit.includes(i)) { r.h++; r.d += dm[i]; r.n += dm[i]; }
      else if (guard.includes(i)) { r.g++; r.n += Number(guard.length <= g.k); }
      else r.z++;
    }
    T.go({ ph:"show", was:{hp:g.hp,hearts:g.hearts}, hp, hearts, ev:{guard,hit,bad,sum,dm}, pk:g.v, v:{}, endAt:0,
      over: !hp ? 1 : !hearts || g.n >= MAXR ? 2 : 0, due:T.now()+SHOW });
  },
  tick(T,g) {
    if (g.ph === "ask") return this.open(T,g);
    if (!g.over) return T.go(this.move(T,g.n+1,g.plan));
    const tab = g.ids.map(id => ({ id,n:0,h:0,g:0,d:0,z:0,...g.cnt[id] })).sort((a,b) => b.n-a.n);
    const idle = tab.filter(r => !r.h && !r.g).map(r => r.id), win = g.over === 1;
    const lose = win ? [] : idle.length ? idle : tab.filter(r => r.n === tab[tab.length-1].n).map(r => r.id);
    if (lose.length) T.drink(lose, 1, g.hearts ? "五回合沒打倒魔王" : "愛心用完");
    if (win) T.win(g.ids.filter(id => !idle.includes(id)));
    T.end({ how:win ? "win" : g.hearts ? "time" : "dead", lose, tab, idle });
  },
  bot(T,g,id) {
    if (g.ph !== "ask" || id in g.v || !g.ids.includes(id)) return null;
    const ids = active(T,g);
    return ["do", cover(ids,g,id) !== (T.rnd(100)<Math.round(23/(ids.length-1))) ? "guard" : "hit", 1050+T.rnd(1900)];
  },
};
