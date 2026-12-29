// 每格只記一次，重送與亂序都不會多給。
export const LINK = {
  run:   [8, "扶一把", "單跳過障礙，送下家一次第三跳", "扶你一把，可三跳"],
  rush:  [15, "雙過關", "跟上家同關成功，多拿三分", "一起過關"],
  roach: [8, "蟑螂串門", "漏打的蟑螂會逃到下家", "漏了一隻，快拍"],
  catch: [8, "救豆", "漏接的毛豆會滾到下家", "漏了一顆，接住"],
  stack: [10, "補籠", "每疊兩層，幫下家補一次缺口", "幫你補寬了"],
  bang:  [16, "合奏", "上家敲首拍，你接尾拍多五分", "首尾合拍"],
  tray:  [15, "護盤", "守住盤心，幫下家擋一半撞力", "幫你擋了一半"],
  order: [12, "報菜相助", "點完一輪，幫下家亮一道菜", "提示你下一道"],
};
export const bonus = key => key === "rush" ? 3 : key === "bang" ? 5 : 0;

export function neighbor(g, id, delta) {
  const team = g.A && (g.A.includes(id) ? g.A : g.B);
  const seats = g.tms ? g.ids.filter(i => g.tms[i] === g.tms[id]) : team ? g.ids.filter(i => team.includes(i)) : g.ids;
  const at = seats.indexOf(id);
  if (at >= 0 && seats.length > 1) return seats[(at + seats.length + delta) % seats.length];
}
export function countLinks(mask) {
  let n = 0;
  while (mask) { n++; mask &= mask - 1; }
  return n;
}
// 手機保留整局的送出與接手紀錄。只有上家同一局的事件能被使用。
export function linkState(key, g, id) {
  const before = neighbor(g, id, -1), limit = LINK[key][0];
  const packet = [g.seed, ...(g.links?.[id] || [0, 0])];
  let inbox = g.links?.[before]?.[0] || 0;
  return {
    packet,
    receive(seed, links) {
      if (seed === g.seed) inbox |= links?.[before]?.[0] || 0;
    },
    send(i) {
      if (i < 0 || i >= limit || packet[1] & (1 << i)) return false;
      packet[1] |= 1 << i;
      return true;
    },
    match(i) {
      if (i >= 0 && i < limit) packet[2] |= 1 << i;
      return !!(inbox & (1 << i));
    },
    paired: () => inbox & packet[2],
    use() {
      const mask = inbox & ~packet[2];
      if (!mask) return false;
      packet[2] |= mask & -mask;
      return true;
    },
  };
}
export function recordLink(T, id, data) {
  const { game, g } = T.S, rule = LINK[game];
  if (!rule || !g?.links || g.ph !== "play" || !g.ids.includes(id) || id in g.v || !T.on(id) ||
      !Array.isArray(data) || data.length !== 3 || data[0] !== g.seed) return;
  const max = 1 << rule[0];
  if (!data.slice(1).every(n => Number.isInteger(n) && n >= 0 && n < max)) return;
  const pair = g.links[id] ||= [0, 0];
  pair[0] |= data[1]; pair[1] |= data[2];
}
export function settleLinks(key, g) {
  if (!g.links || g.joins) return;
  g.joins = {};
  for (const id of g.ids) {
    const prev = neighbor(g, id, -1);
    const n = countLinks(g.links[prev]?.[0] & g.links[id]?.[1]);
    if (!n || !(id in g.v)) continue;
    g.joins[id] = n;
    g.v[id] += bonus(key) * n;
  }
}

// 練習桌沿用電腦實際答題、敲擊紀錄，其餘依原有成績與時間模擬。
export function botLink(key, g, id, a, s) {
  const [, score, ms, steps] = a, t = Math.min(ms, s * 1000);
  const n = Math.floor(score * t / Math.max(1, ms)), low = k => (1 << Math.min(LINK[key][0], Math.floor(k))) - 1;
  let send = 0, take = 0;
  if (key === "rush" || key === "bang") {
    for (const step of steps || []) {
      if (step[0] > t) break;
      if (key === "rush" && step[5] === 1) send = take = send | (1 << step[4]);
      if (key === "bang") { send |= step[4] || 0; take |= step[5] || 0; }
    }
  } else {
    if (key === "run") send = low(n / 17);
    if (key === "stack") send = low(n / 2);
    if (key === "order") send = low((Math.sqrt(9 + 8 * (steps || []).filter(v => v <= t).length) - 3) / 2);
    if (key === "tray") send = low(t / 4000);
    if (key === "roach" || key === "catch") send = low(t / (key === "roach" ? 2000 : 3000)) & (score % 2 ? 85 : 170);
    take = g.links?.[neighbor(g, id, -1)]?.[0] || 0;
  }
  return [g.seed, send, take];
}
