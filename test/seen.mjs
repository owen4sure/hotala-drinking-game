import assert from "node:assert/strict";
import { LINK, bonus } from "../shared/together.js";

let now = 0, calm = false;
const tones = [], vibrations = [], noop = () => {};
globalThis.addEventListener = noop;
globalThis.performance = { now: () => now };
globalThis.document = { hidden: false };
globalThis.matchMedia = () => ({ matches: calm });
navigator.vibrate = v => vibrations.push(v);
const param = { setTargetAtTime: noop, setValueAtTime: noop, linearRampToValueAtTime: noop, exponentialRampToValueAtTime: noop };
const node = () => ({
  connect: to => to, start: noop, stop: noop, gain: param, Q: param,
  threshold: {}, ratio: {}, knee: {}, attack: {}, release: {},
  frequency: { ...param, setValueAtTime: f => tones.push(f) }
});
globalThis.window = { AudioContext: class {
  constructor() {
    Object.assign(this, { state: "running", currentTime: 1, sampleRate: 100,
      createGain: node, createOscillator: node, createDynamicsCompressor: node,
      createBiquadFilter: node, createBufferSource: node,
      createBuffer: () => ({ getChannelData: () => new Float32Array(200) }) });
  }
} };
const { connectTable, highlight } = await import("../js/seen.js");
const { unlock, setMuted } = await import("../js/audio.js");
unlock();

const ids = Array.from({ length: 10 }, (_, i) => "p" + i);
function phone(key, me) {
  let receive;
  const g = { ids, seed: 23, links: {}, v: {} };
  const e = { g, me, fx: { calm }, face: id => id,
    c: { P: () => ({ on: true }), raw: id => id },
    sess: { on(k, f) { assert.equal(k,"links"); receive = f; return () => { receive = null; }; } } };
  const off = connectTable(e, key);
  return { ...e.link, off, receive: m => receive?.(m) };
}
function frame(device, w, h) {
  const names = [], faces = [];
  const ctx = new Proxy({
    measureText: () => ({ width: 50 }),
    fillText(name,x,y) { assert.ok(x>0 && x<w && y>0 && y<h); names.push(name); },
    drawImage(img) { faces.push(img); }
  }, { get: (obj,k) => obj[k] ?? noop });
  device.draw(ctx,w,h);
  for (const n of names) assert.ok(faces.includes(n));
  return names;
}
const sounds = new Set(), pulses = new Set();
for (const key in LINK) {
  const g = { ids, joins: { p2: 1, p0: 3 } };
  assert.match(highlight(key,g,id=>id), /^(?=.*p9)(?=.*p0)(?=.*3)/);
  assert.equal(highlight(key,{ids},id=>id),"");
  for (calm of [false,true]) {
    setMuted(calm);
    now += 1000;
    const a = phone(key,"p9"), b = phone(key,"p0");
    const target = { current: true, x: 160, y: 220, w: 110, dx: 1, dy: 0, r: 120 };
    tones.length = vibrations.length = 0;
    a.send(1,target);
    a.send(1,target);
    assert.deepEqual(a.packet,[23,2,0]);
    if (calm) { assert.equal(tones.length,0); assert.equal(vibrations.length,0); }
    else {
      assert.ok(tones.length); assert.equal(vibrations.length,1);
      sounds.add(tones.join()); pulses.add(String(vibrations[0]));
    }
    const links = { p9: a.packet.slice(1) };
    b.receive({seed:22,links});
    if (bonus(key)) b.match(1,target);
    else assert.equal(b.use(target),false);
    assert.deepEqual(frame(b,360,640),[]);
    now += 100;
    b.receive({seed:23,links});
    if (!bonus(key)) assert.equal(b.use(target),true);
    b.receive({seed:23,links});
    b.receive({seed:23,links:{}});
    assert.equal(b.use(target),false);
    assert.deepEqual(b.packet,[23,0,2]);
    now += 330;
    for (const [w,h] of [[360,640],[375,553],[390,760],[844,390]]) {
      assert.deepEqual(frame(a,w,h),["p0"]);
      assert.deepEqual(frame(b,w,h),["p9"]);
    }
    now += 470;
    assert.deepEqual(frame(a,360,640),[]);
    assert.deepEqual(frame(b,360,640),[]);
    b.off(); b.receive({seed:23,links:{p9:[4,0]}});
    assert.equal(b.use(target),false);
    a.off();
  }
  console.log(key,"PASS 十人首尾、去重、過期、四尺寸與減少動態");
}
assert.equal(sounds.size,8);
assert.equal(pulses.size,8);

// 同一隊才互助，換款釋放頭像。
const team = { ids, A: ["p0","p2","p4"], B: ids.filter(i => !["p0","p2","p4"].includes(i)), joins: { p0: 4 } };
assert.equal(highlight("roach",team,id=>id),"p4放了 4 隻蟑螂去找p0！");

const { portraits } = await import("../js/seen.js");
let decoded = 0;
globalThis.Image = class { set src(value) { decoded++; this.onload(); } };
document.createElement = () => ({ getContext: () => ({ drawImage: noop }) });
const face = portraits({ P: () => ({ av: [] }), pic: () => "portrait" });
const cached = face("p0");
assert.equal(face("p0"),cached);
assert.equal(decoded,1);
face.clear();
assert.equal(cached.width,0);
console.log("PASS 分隊結算與換款釋放頭像");
