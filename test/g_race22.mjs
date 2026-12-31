// 外送飆車：撞到要看得到、撞完不黏、擦牆不卡。真的裁判、真的手機同步、虛擬網路。
import assert from "node:assert/strict";
const noop = () => {};
globalThis.document = { hidden: true };
globalThis.matchMedia = () => ({ matches: false });
globalThis.addEventListener = noop;
const G = await import("../shared/race2.js");
const { RaceSync } = await import("../js/raceview.js");
const { rng } = await import("../js/fx.js");
// 可加段名分開同時跑：see2 see4 see10 stick wall。不加就全跑。
const part = process.argv[2], run = k => !part || part === k;
const dt = 1 / 30, bad = [];
const check = (ok, text) => { console.log(ok ? "過" : "不過", text); if (!ok) bad.push(text); };
const race = (n, map, rnd) => G.newRace(Array.from({ length: n }, (_, i) => ({ id: "p" + i })), { map, circuit: true, bends: true, rnd });

// 一、裁判判定撞車，兩支手機當格都要看到兩車貼著，並且收到這次碰撞。
for (const n of [2, 4, 10]) if (run("see" + n)) for (const lag of [0, 200, 400]) {
  let want = 0, shown = 0, apart = 0, hop = 0, frames = 0;
  for (let round = 0; round < (n === 10 ? 3 : 9); round++) {
    const r = rng(round * 41 + n * 5 + lag), w = race(n, round % 3, r), Q = [];
    let t = 0;
    const delay = () => lag / 2 + r() * (lag ? 25 : 0);
    const phones = w.list.map((b, i) => {
      const c = { b, up: 0, down: 0, x: 0, at: 0, last: {} };
      c.net = new RaceSync(b.id, w.map, m => { c.up = Math.max(c.up, t + delay()); Q.push([c.up, () => G.input(w, b.id, m)]); }, true);
      c.net.map = w.m; c.net.chase = true; return c;
    });
    for (let f = 0; f < 60 * 45 && !w.end; f++) {
      t = f * 1000 / 60;
      for (let i = 0; i < Q.length;) if (Q[i][0] <= t) Q.splice(i, 1)[0][1](); else i++;
      if (f % 2 === 0) {
        G.step(w, dt);
        const m = { r: 1, at: t, ...G.snap(w) };
        want += 2 * m.e.filter(v => v[0] === "bump" && !w.b[v[1]].time && !w.b[v[2]].time).length;
        for (const c of phones) { c.down = Math.max(c.down, t + delay()); Q.push([c.down, () => c.net.push(m, t)]); }
      }
      for (const c of phones) {
        const net = c.net; if (!net.P) continue;
        const me = net.P.b;
        if (t > c.at) { // 看前方路口，手指有誤差
          c.at = t + 100;
          const p = G.point(w.m, me.s + 270), to = G.angle(Math.atan2(p.y - me.y, p.x - me.x) - me.a);
          c.x = Math.max(-1, Math.min(1, to * 1.4 + (r() - .5) * .5));
        }
        const ev = net.step(t, 1 / 60, c.x, true), self = net.players[c.b.id];
        for (const v of ev) if (v[0] === "bump" && (v[1] === c.b.id || v[2] === c.b.id)) {
          const o = net.players[v[1] === c.b.id ? v[2] : v[1]];
          shown++; if (Math.hypot(o.x - self.x, o.y - self.y) > 2 * G.R + .5) apart++;
        }
        for (const o of w.list) if (o !== c.b) { const p = net.players[o.id], q = c.last[o.id]; if (q && !p.q[23]) { frames++; if (Math.hypot(p.x - q[0], p.y - q[1]) > 32) hop++; } c.last[o.id] = [p.x, p.y]; }
      }
    }
  }
  check(shown >= want * .95 && !apart, `${n} 人往返 ${lag} 毫秒：該看到 ${want} 次碰撞，看到 ${shown} 次，隔空 ${apart} 次`);
  check(hop / frames < .01, `${n} 人往返 ${lag} 毫秒：對手瞬移 ${hop}/${frames} 格`);
}
// 二、撞完兩車要分開。
for (const n of [2, 4, 10]) if (run("stick")) {
  let bumps = 0, stuck = 0, worst = 0;
  for (let j = 0; j < 20; j++) {
    const w = race(n, j % 3, rng(j + 50)), time = {};
    while (!w.end) {
      for (const b of w.list) G.bot(w, b.id, dt);
      G.step(w, dt); bumps += w.ev.filter(v => v[0] === "bump").length; w.ev.length = 0;
      for (const a of w.list) for (const b of w.list) if (a.slot < b.slot) {
        const k = a.id + b.id;
        if (!a.time && !b.time && Math.hypot(a.x - b.x, a.y - b.y) < 2 * G.R - 4) { time[k] = (time[k] || 0) + dt; worst = Math.max(worst, time[k]); if (time[k] > .5 && time[k] <= .5 + dt) stuck++; } else time[k] = 0;
      }
    }
  }
  check(stuck <= bumps * .05, `${n} 人 20 場：撞 ${bumps} 次，黏住超過半秒 ${stuck} 次，最久 ${worst.toFixed(2)} 秒`);
}
// 三、一直往護欄推，車要繼續往前，不能剩三成速度。
if (run("wall")) {
  let low = 999, sum = 0, count = 0;
  for (let map = 0; map < 3; map++) for (let k = 0; k < 40; k++) for (const side of [-1, 1]) {
    const w = race(2, map, rng(5)), b = w.list[0]; w.m = { ...w.m, spots: [] };
    Object.assign(b, { s: k / 40 * (w.m.L - 1500), d: 0, v: 196, steered: true }); G.point(w.m, b.s, 0, b); b.a = b.road; w.list[1].s = -3000;
    let run = 0;
    for (let f = 0; f < 90; f++) { b.mx = side; b.nt = 0; const s = b.s; G.step(w, dt); if (b.scrape) { run++; if (run > 6) { const v = (b.s - s) / dt; low = Math.min(low, v); sum += v; count++; } } else run = 0; }
  }
  check(low > 85, `貼著護欄推：最低 ${low.toFixed(0)}，平均 ${(sum / count).toFixed(0)}（正常 196）`);
}
assert.deepEqual(bad, []);
console.log("外送飆車 碰撞看得到、不黏人、擦牆不卡 PASS");
