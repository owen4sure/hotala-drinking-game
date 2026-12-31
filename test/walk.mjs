import assert from "node:assert/strict";
// 走路順不順：拇指會歪、反應慢 0.2 秒、網路會晃。
// 只驗「按了有動」抓不到卡卡的，所以量畫面上自己每一格的速度。伺服器 30 Hz＋手機 60 Hz＋真的同步程式，量「畫面上自己」每一格走多少
globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.document ??= { createElement: () => ({ getContext: () => null }), addEventListener() {}, documentElement: { classList: { contains: () => false } } };
const S = await import("../shared/splash.js"), { SplashSync } = await import("../js/splashview.js");
const D = [1, S.W, -1, -S.W];
// 單挑是小地圖，轉角比較密，速度本來就常變，另訂門檻。
for (const people of [3, 2]) for (const [name, one, jit, loss] of [["理想", 1, 0, 0], ["家用網路", 25, 6, 0], ["酒吧網路", 60, 25, .02], ["很差", 110, 60, .04]]) for (const wob of [0, 22]) {
  let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());
  let N = 0, slow = 0, stop = 0, jerk = 0, back = 0, warps = 0, errs = [];
  for (let map = 0; map < 3; map++) for (let run = 0; run < 4; run++) {
    const w = S.newSplash([{ id: "a", tm: 0 }, { id: "b", tm: 1 }, { id: "c", tm: 2 }].slice(0, people), false, map, rnd), b = w.b.a; for (let i = 0; i < w.grid.length; i++) if (w.grid[i] > 1) w.grid[i] = rnd() < .7 ? 0 : w.grid[i]; w.left = 1e3; w.b.b.safe = 1e3; if (w.b.c) w.b.c.safe = 1e3;
    const q = []; let up = 0, dn = 0; const del = () => one - Math.log(1 - rnd()) * jit + (rnd() < loss ? 220 : 0);
    const net = new SplashSync("a", map, m => { up = Math.max(up, now + del()); q.push([up, () => S.input(w, "a", { ...m })]); return true; });
    let now = 0, ts = 0, tc = 0, goal = -1, to, dr = 0, late = [], prev, pv = 0;
    for (; now < 20000; now++) {
      for (let i = 0; i < q.length;) if (q[i][0] <= now) q.splice(i, 1)[0][1](); else i++;
      if (now >= ts) { const dt = 1000 / 30 + (rnd() - .5) * 6; ts += dt; b.safe = 9; S.step(w, dt / 1000); w.left = 900; const m = JSON.parse(JSON.stringify({ at: now, r: 1, ...S.snap(w) })); dn = Math.max(dn, now + del()); q.push([dn, () => { const P = net.P, o = P && P.warp; if (P && !P.w0) { P.w0 = 1; P.warp = function (...a) { warps++; return o.apply(this, a); }; } net.push(m, now); if (net.P?.err !== undefined) errs.push(net.P.err); }]); }
      if (now >= tc) {
        tc += 1000 / 60; if (!net.latest) continue; const p = net.players.a, i = S.cell(p.x, p.y);
        if (goal < 0 || i === goal) { const reach = [i], seen = new Set(reach); for (const c of reach) for (const d of D) { const j = S.next(c, d); if (j >= 0 && !w.grid[j] && !seen.has(j)) { seen.add(j); reach.push(j); } } goal = reach[Math.floor(rnd() * reach.length)]; to = Array(S.W * S.H).fill(-1); to[goal] = 0; const Q = [goal]; for (const c of Q) for (const d of D) { const j = S.next(c, d); if (j >= 0 && to[j] < 0 && !w.grid[j]) { to[j] = to[c] + 1; Q.push(j); } } }
        const nx = c => { for (const d of D) { const j = S.next(c, d); if (j >= 0 && to[j] >= 0 && to[j] === to[c] - 1) return j; } return c; }, n = nx(i), m = nx(n), px = S.X(n) * .65 + S.X(m) * .35, py = S.Y(n) * .65 + S.Y(m) * .35;
        dr = dr * .99 + g() * .06; late.push([now + 200, Math.atan2(py - p.y, px - p.x) + dr * wob / 57.3]); while (late.length > 1 && late[1][0] <= now) late.shift(); const a = late[0][0] <= now ? late[0][1] : null;
        net.step(now, 1 / 60, a === null ? 0 : Math.cos(a), a === null ? 0 : Math.sin(a));
        if (prev && a !== null && now > 1500) { const v = Math.hypot(p.x - prev[0], p.y - prev[1]) * 60; N++; if (v < S.SPEED * .8) slow++; if (v < S.SPEED * .2) stop++; if (Math.abs(v - pv) > S.SPEED * .35) jerk++; if (((p.x - prev[0]) * Math.cos(p.a) + (p.y - prev[1]) * Math.sin(p.a)) * 60 < -S.SPEED * .1) back++; pv = v; } prev = [p.x, p.y];
      }
    }
  }
  assert(jerk / N * 60 < (one > 100 ? 2.6 : people === 2 ? 2.2 : 1.9), name + "水球大戰走路忽快忽慢"); assert(back / N < (one > 100 ? .025 : .006) && slow / N < (one > 100 ? .15 : .09), name + "水球大戰走路倒退或拖慢");
  errs.sort((a, b) => a - b); const c = x => (x / N * 100).toFixed(1) + "%";
  console.log(people + " 人", name, `飄${wob}度`, "太慢", c(slow), "停住", c(stop), "速度突變", c(jerk), "每秒", (jerk / N * 60).toFixed(1), "次，倒退", c(back), "強制拉回", warps, "誤差中位", errs[errs.length >> 1]?.toFixed(1), "九成", errs[errs.length * .9 | 0]?.toFixed(1));
}
{
// 空地走路（亂鬥、槍戰、鬼抓人、搶板凳、躲抹布共用同一段）：不準的拇指＋真的同步
let ms = 11; Math.random = () => (ms = ms * 16807 % 2147483647) / 2147483647; // 固定亂數，不然偶爾會自己沒過
const A = await import("../shared/arena.js"), { Walker, Playout } = await import("../js/sync.js");
for (const [name, one, jit, loss] of [["理想", 1, 0, 0], ["家用網路", 25, 6, 0], ["酒吧網路", 60, 25, .02], ["很差", 110, 60, .04]]) {
  let N = 0, jerk = 0, slow = 0, back = 0, stop = 0, seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());
  for (let map = 0; map < 3; map++) { const w = A.newWorld([{ id: "me", f: "shrimp" }, { id: "op", f: "chop" }], 0, map), me = w.b.me; w.left = 1e4; let P, prev, pv = 0, pd = 0, goal = null, dr = 0, late = [], q = [], up = 0, dn = 0, ts = 0, tc = 0; const play = new Playout(), del = () => one - Math.log(1 - rnd()) * jit + (rnd() < loss ? 220 : 0);
    for (let t = 0; t < 40000; t++) { for (let i = 0; i < q.length;) if (q[i][0] <= t) q.splice(i, 1)[0][1](t); else i++;
      if (t >= ts) { const dt = 1000 / 30 + (rnd() - .5) * 6; ts += dt; me.hp = 100; w.b.op.hp = 100; w.b.op.x = 60; w.b.op.y = 60; A.step(w, dt / 1000); const s = JSON.parse(JSON.stringify({ at: t, ...A.snap(w) })); dn = Math.max(dn, t + del()); q.push([dn, now => { const b = s.b.find(r => r[0] === "me"); play.push(s.at, now); if (!P) P = new Walker(b); play.echo(P.ack(b, now)); }]); }
      if (t >= tc) { tc += 1000 / 60; if (!P) continue; if (!goal || Math.hypot(goal[0] - P.x, goal[1] - P.y) < 80 || t > goal[2]) { do goal = [100 + rnd() * (A.W - 200), 100 + rnd() * (A.H - 200), t + 4000]; while (A.inWall(goal[0], goal[1], A.R + 5)); }
        dr = dr * .99 + g() * .06; late.push([t + 200, Math.atan2(goal[1] - P.y, goal[0] - P.x) + dr * .4]); while (late.length > 1 && late[1][0] <= t) late.shift(); if (late[0][0] > t) continue; const a = late[0][1], o = P.step(Math.cos(a), Math.sin(a), t, 1 / 60); if (o) { up = Math.max(up, t + del()); q.push([up, () => A.setInput(w, "me", o.x, o.y, o.n)]); }
        if (prev && t > 1500) { const dx = P.x - prev[0], dy = P.y - prev[1], v = Math.hypot(dx, dy) * 60, d = Math.atan2(dy, dx); N++; if (Math.abs(v - pv) > A.SPEED * .25) jerk++; if (v < A.SPEED * .75) slow++; if (v < A.SPEED * .2) stop++; if (Math.cos(d - pd) < 0 && v > 20) back++; pv = v; pd = d; } prev = [P.x, P.y]; } } }
  assert(jerk / N * 60 < 3.6 && back / N * 60 < .4 && stop / N < .06, name + "空地走路卡卡的");
  console.log(name, "速度突變每秒", (jerk / N * 60).toFixed(1), "次，太慢", (slow / N * 100).toFixed(1) + "%", "停住", (stop / N * 100).toFixed(1) + "%", "突然反向每秒", (back / N * 60).toFixed(2));
}
}
console.log("走路順暢 PASS");
