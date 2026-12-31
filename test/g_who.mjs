// 判錯誰喝：五十三款隨機打法，獨立計算、裁判口數、成績頁三邊比對。
// node test/g_who.mjs [款,款|all] [每組局數] [種子]
import assert from "node:assert/strict";
const noop = () => {};
Object.assign(globalThis, { window: globalThis, addEventListener: noop, removeEventListener: noop, matchMedia: () => ({ matches: false, addEventListener: noop }),
  getComputedStyle: () => ({ getPropertyValue: () => "" }), innerWidth: 390, innerHeight: 760, location: { search: "", hostname: "localhost", href: "http://localhost/" },
  localStorage: { getItem: () => null, setItem: noop }, document: { addEventListener: noop, documentElement: { classList: { contains: () => false }, style: {} }, fonts: { ready: Promise.resolve(), addEventListener: noop }, createElement: () => ({ style: {}, getContext: () => null }) } });
const { play, expected, clock, reseed, rnd } = await import("./lib/who-rig.mjs");
const { Table, freshState } = await import("../shared/engine.js");
const { GAMES } = await import("../shared/games.js");
const { RoundSummary } = await import("../js/play.js");
const { castNight } = await import("../js/closing.js");

const same = (a, b) => [...a].sort().join() === [...b].sort().join();
// 真的結算元件，讀出畫面標「喝」的人
export function shown(T, me) {
  const S = JSON.parse(JSON.stringify(T.viewFor(me))), P = i => S.players.find(p => p.id === i), raw = i => P(i)?.name || i;
  const c = { S, g: S.g, me, P, raw, nm: raw, names: l => l.map(raw).join("、"), ids: S.players.filter(p => p.on).map(p => p.id), pic: noop, pose: noop, local: false, sess: { screen: me === "tv", now: () => clock.t } };
  let due = null; const walk = v => { if (!v || typeof v !== "object") return; if (Array.isArray(v)) return v.forEach(walk); if (v.props?.due) due = [...v.props.due].filter(i => v.props.rows.some(r => r[0] === i)); walk(v.props?.children); };
  walk(RoundSummary({ c })); return due || [];
}
// 回傳這一局的問題
export function audit(r) {
  const { T, g, log } = r, out = [], st = T.S.st;
  // 投票款全桌都不作答時會一直換題等人，不算卡住
  if (log.stuck && GAMES[r.k].ballot && st.every(i => log.lazy.has(i))) return [];
  if (log.stuck) return ["卡住 " + log.stuck];
  if (!g || g.ph !== "end") return ["沒有結束"];
  const paid = st.filter(i => log.paid[i]), lose = [...new Set([...(g.lose || []), ...(g.nap || [])])];
  if (!["bottle", "nine"].includes(r.k) && st.some(i => log.paid[i] > 1)) out.push("多喝 " + JSON.stringify(log.paid));
  // 九疊牌一局喝很多次：每個人的帳要等於桌上寫的，全桌加起來要等於收掉那幾疊翻牌前的張數
  if (r.k === "nine") {
    const sum = g.sum || g.ns || {}; // 提早收桌只留口數，不留牌桌
    for (const i of st) if (!T.P(i)?.bot && (log.paid[i] || 0) !== (sum[i] || 0)) out.push("帳上 " + log.paid[i] + " 口 ≠ 桌上 " + sum[i]);
    const all = Object.values(sum).reduce((a, b) => a + b, 0), due = g.piles?.reduce((s, z) => s + (z.out ? z.c.length - 1 : 0), 0);
    const left = all - due; // 中途離席每人多一口；全桌都沒碰手機的時候不記帳
    if (g.piles && (left > (g.forfeit ? log.quit.size : 0) || left < 0 && !log.lazy.size)) out.push("全桌 " + all + " 口，收掉的疊 " + due + " 張");
  }
  if (T.S.players.some(p => p.bot && p.sips)) out.push("電腦被記口數");
  if (r.k !== "bottle" && !same(paid, g.void ? [] : lose)) out.push("口數 " + paid + " ≠ 結果 " + lose);
  for (const me of ["p0", "tv"]) { const d = shown(T, me); if (!same(d, g.void ? [] : lose)) out.push("成績頁 " + d + " ≠ 結果 " + lose); }
  const e = expected(r); if (e) { const want = e.filter(i => !T.P(i)?.bot); if (!same(want, paid)) out.push("該喝 " + want + " 裁判罰 " + paid + (g.lose ? "" : "（無名單）")); }
  // 交過的票一張都不能少
  if (!log.quit.size && !g.void) {
    const cast = Object.keys(log.final || {}).length;
    if (r.k === "chain" && g.cells) { const n = Object.values(g.cells).reduce((a, b) => a + b, 0); if (n !== cast) out.push("交了 " + cast + " 票只算 " + n); }
    if (r.k === "sign" && g.picks) { const n = Object.keys(g.picks).length; if (n !== cast) out.push("交了 " + cast + " 票只算 " + n); }
  }
  const bill = castNight({ aw: [], cups: [], players: T.S.players, at: clock.t, id: "x" });
  for (const row of bill.rank) if (row.amount !== T.P(row.id).sips) out.push("帳單口數不同");
  return out;
}

const FAST = k => !GAMES[k].live;
export function matrix(keys, reps, base, only) {
  const rows = [], bad = {};
  for (const k of keys) {
    const d = GAMES[k], t = { games: 0, team: 0, wrong: 0, stuck: 0, checked: 0, tie: 0 };
    for (const n of [2, 3, 4, 6, 10]) {
      if (n < d.min || n > (d.max || 99)) continue;
      for (let opt = 0; opt < (d.o?.length || 1); opt++) for (let j = 0; j < (FAST(k) ? reps : Math.max(1, reps >> 4)); j++) {
        const mode = only ?? j % 9, bots = mode === 5 && d.bot && !["spy", "sneak"].includes(k) || mode === 5 && d.live && n > 2 ? Math.max(1, n >> 1) : 0;
        const conf = { opt, bots, idle: [0, 0, .25, 0, 0, 0, .1, 0, j % 2 ? .15 : 0][mode], tie: mode === 1 || mode === 4, chaos: [null, null, null, "off", "off", null, "host", "quit", "flick"][mode] };
        const s = base + n * 1e6 + opt * 1e5 + j; reseed(s);
        let r, issue; try { r = play(k, n, conf); if (!r) continue; issue = audit(r); } catch (e) { issue = ["爆掉 " + e.stack.split("\n").slice(0, 3).join(" ")]; }
        t.games++; if (r?.g?.A || r?.g?.nt) t.team++; if (r && !r.log.stuck && !issue.length && expected(r)) t.checked++;
        if (issue.length) { t[issue[0].startsWith("卡住") ? "stuck" : "wrong"]++; (bad[k] ||= []).push([n, opt, j, s, conf.chaos || "", JSON.stringify(r?.log.events || []), ...issue].join(" ")); }
      }
    }
    rows.push([k, d.n, t.games, t.team, t.checked, t.wrong, t.stuck]);
    console.log([k, d.n, "局 " + t.games, "分隊 " + t.team, "有核對 " + t.checked, "判錯 " + t.wrong, "卡住 " + t.stuck].join("｜"));
    for (const x of (bad[k] || []).slice(0, 4)) console.log("   ", x);
  }
  return { rows, bad };
}
// 定點重現：已經交了、或場上已經公布，那一刻手機切出去。款、每局設定、誰在什麼時候斷線
const voted = (T, g) => T.S.st.find(i => i in g.v), later = (T, g) => Object.keys(g.v).length >= 2;
export const CUTS = [
  ["掛羊頭 最後一輪已揭曉，贏最少的人斷線", "sheep", [4, 6], {}, (T, g) => g.ph === "show" && g.round === 3 && !g.miss.length && T.S.st.slice().sort((a, b) => g.points[a] - g.points[b])[0]],
  ["說誰壞話 已公布某人喝，他斷線", "gossip", [6], {}, (T, g) => g.ph === "show" && g.t],
  ["以訛傳訛 交白卷的人在投票時斷線", "chain", [6], { idle: .2 }, (T, g) => g.ph === "poll" && g.blank[0]],
  ["以訛傳訛 投完票斷線", "chain", [6], {}, (T, g) => g.ph === "poll" && later(T, g) && voted(T, g)],
  ["掛招牌 交完店名斷線", "sign", [4, 6], {}, (T, g) => g.ph === "make" && later(T, g) && voted(T, g)],
  ["掛招牌 投完票斷線", "sign", [4, 6], {}, (T, g) => g.ph === "vote" && later(T, g) && voted(T, g)],
  ["誰偷喝 被投票的客人斷線", "sneak", [6], {}, (T, g) => g.ph === "vote" && later(T, g) && Object.values(g.v).find(i => g.card0[i] !== "thief" && i in g.v)],
  ["誰偷喝 投完票斷線", "sneak", [6], {}, (T, g) => g.ph === "vote" && later(T, g) && T.S.st.find(i => i in g.v && g.card0[i] !== "thief")],
  ["貼額頭合作 最後一題，隊友斷線", "brow", [3], { sour: 1 }, (T, g) => g.k === g.L.length - 1 && g.ph === "play" && g.log.length === g.L.length - 1 && g.by[0]],
  ["唬爛大王 投完票斷線", "fib", [6], {}, (T, g) => g.ph === "vote" && later(T, g) && voted(T, g)],
  ["匿名信 交完信斷線", "letter", [6], {}, (T, g) => g.ph === "write" && later(T, g) && voted(T, g)],
  ["匿名信 投完票斷線", "letter", [6], {}, (T, g) => g.ph === "read" && later(T, g) && voted(T, g)],
  ["神回覆 交完斷線", "quip", [6], {}, (T, g) => g.ph === "vote" && later(T, g) && voted(T, g)],
  ["一人一筆 投完票斷線", "stroke", [6], {}, (T, g) => g.ph === "vote" && later(T, g) && voted(T, g)],
  ["誰是臥底 投完票斷線", "spy", [6], {}, (T, g) => g.ph === "vote" && later(T, g) && voted(T, g)],
  ["誰最有可能 投完票斷線", "likely", [6], {}, (T, g) => g.ph === "pick" && later(T, g) && voted(T, g)],
  ["我從來沒有 投完票斷線", "never", [6], {}, (T, g) => g.ph === "pick" && later(T, g) && voted(T, g)],
  ["站對邊 投完票斷線", "minor", [6], {}, (T, g) => g.ph === "pick" && later(T, g) && voted(T, g)],
  ["知己 猜的人答完斷線", "know", [6], {}, (T, g) => g.ph === "pick" && later(T, g) && T.S.st.find(i => i in g.v && i !== g.t)],
];
export function cuts(reps = 40) {
  let total = 0;
  for (const [name, k, sizes, conf, cut] of CUTS) {
    let hit = 0, wrong = 0, first = "";
    for (const n of sizes) for (let j = 0; j < reps; j++) {
      reseed(9e6 + n * 1000 + j); const r = play(k, n, { ...conf, cut }); if (!r.log.events.length) continue;
      hit++; const bad = audit(r); if (bad.length) { wrong++; first ||= n + " 人 " + JSON.stringify(r.log.events[0]) + " " + bad.join("；"); }
    }
    total += wrong; console.log(name + "｜" + hit + " 局｜判錯 " + wrong + (first ? "\n    " + first : ""));
  }
  return total;
}
if (process.argv[2] === "cut") {
  assert.equal(cuts(+process.argv[3] || 40), 0, "斷線後判錯"); console.log("PASS g_who cut");
} else if (process.argv[1].endsWith("g_who.mjs")) {
  const [, , which = "all", reps = "8", base = "1", mode] = process.argv;
  const all = Object.keys(GAMES), keys = which === "all" ? all : which === "fast" ? all.filter(FAST) : which === "live" ? all.filter(k => !FAST(k)) : which.split(",");
  if (which === "all") assert.equal(cuts(20), 0, "斷線後判錯");
  const { rows, bad } = matrix(keys, +reps, +base, mode && +mode);
  console.log("總計", rows.reduce((s, r) => s + r[2], 0), "局，判錯", rows.reduce((s, r) => s + r[5], 0), "，卡住", rows.reduce((s, r) => s + r[6], 0));
  assert.equal(Object.keys(bad).length, 0, "有問題的款：" + Object.keys(bad));
  console.log("PASS g_who");
}
