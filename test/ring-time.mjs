import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { Ring, Walker, Worm, Shots } from "../js/sync.js";
import * as U from "../shared/sumo.js";

const ids = ["a", "b", "c", "d"], at = 1_800_000_000_000;
const snap = { ...U.snap(U.newRing(ids.map((id, tm) => ({ id, tm })))), at };
for (const call of ["r.step(1e18, 100)", "r.run(r.t + 1e15)", "r.step(NaN, 100)", "r.step(.25, 1e14)", "r.push({ ...snap, at: NaN }, 110)"]) {
  const r = new Ring("a");
  r.push(snap, 100);
  const t = r.t;
  // 即使補算沒有進展，測試也能自行退出。
  runInNewContext(call, { r, snap }, { timeout: 500 });
  assert.ok(r.t >= t && r.t <= t + 1200 && Number.isFinite(r.at("a")[0]), call);
  r.push({ ...snap, at: at + 2000 }, 2100);
  r.step(.02, 2120);
  assert.ok(r.t > at + 2000 && Number.isFinite(r.at("a")[0]), call);
}

const walker = new Walker(["a", 0, 0]), worm = new Worm();
worm.sync(["a", 0, 0, 0, true], 100);
let ticks = 0;
const shots = new Shots("a", () => { ticks++; return false; }, 5);
shots.L.push({ mine: true, age: 0 });
runInNewContext(`
  walker.step(1, 0, 200, 1e18);
  worm.step(0, 1e18, 200);
  shots.step(1e18, 200, 200, [], () => null);
`, { walker, worm, shots }, { timeout: 500 });
assert.equal(walker.x, 0);
assert.equal(worm.x, 0);
assert.ok(ticks > 0 && ticks <= 251);
assert.equal(shots.L.length, 0);
