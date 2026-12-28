// 海龜湯：一個人拿著湯底，其他人輪流問是非題，把離奇的故事問到水落石出
import { SOUP } from "./content.js";
export const READ = 120, TIME = 600, GUESS = 90, ANS = ["是", "不是", "無關", "問到重點"], NO3 = 3;
export const soup = {
  n: "海龜湯", f: "wit", min: 3, mins: 8, clip: 1, d: "輪流問是非題，找出離奇故事的真相。",
  lead: 3,
  how: ["輪流問是非題，猜出湯底。", "每問到三次「不是」喝一口。", "結算猜題沒中又沒星的各喝一口。",
    "湯主知道真相，也就是湯底。", "問到重點拿星，只免結算那一口。", "湯主給提示，其他人各喝一口。", "猜到就說故事，連線按「我知道了」。", "連線猜錯喝一口，差一點就繼續問。", "最後一猜不加罰，沒猜中就揭曉。", "結算時湯主、猜對和有星的免喝。", "其他人各喝一口。"],
  human: T => T.ids.filter(i => !T.P(i).bot),
  start(T, prev) {
    const H = this.human(T), t = prev?.t && H.length ? T.next(prev.t, H) : T.pick(H.length ? H : T.ids);
    return { ph: "read", t, ...this.serve(T), n: 0, sw: 0, k: {}, st: [], L: [], w: null, ...this.clock(T, READ) };
  },
  serve(T) { const [n, f, b, ...h] = T.draw("soup", SOUP); return { ti: n, f, bt: b, H: h }; },
  clock: (T, s) => T.local ? { endAt: 0, due: 0 } : { endAt: T.now() + s * 1000, len: s, due: T.now() + s * 1000 + 400 },
  need: () => null,
  // 湯底只有湯主看得到；還沒給的提示也是
  hide(g, id) { if (id !== g.t) { delete g.bt; g.H = g.H.slice(0, g.n); if (g.ph === "read") { delete g.f; delete g.ti; } } },
  turn: (T, g, from) => { const L = T.ids.filter(i => i !== g.t); return L.length ? T.next(from, L) : null; },
  act(T, g, p, a, x) {
    const me = T.local || p === g.t;
    if (g.ph === "read") {
      if (!me) return;
      if (a === "swap" && g.sw < 5) return T.go({ ...this.serve(T), sw: g.sw + 1, ...this.clock(T, READ) });
      if (a === "serve") return this.open(T, g);
      return;
    }
    if (g.ph === "ask") {
      if (g.lastCall && a !== "know" && a !== "give") return;
      if (a === "ans" && me && Number.isInteger(x) && ANS[x]) return this.answer(T, g, x);
      if (a === "pass" && me && g.w) return T.go({ w: this.turn(T, g, g.w) });
      if (a === "hint" && me && g.n < 3) { T.drink(T.ids.filter(i => i !== g.t), 1, "換一個提示"); return T.go({ n: g.n + 1 }); }
      if (a === "solve" && T.local && x !== g.t && T.on(x)) return this.fin(T, g, x);
      if (a === "give" && me) return this.fin(T, g, null);
      if (a === "know" && !T.local && p !== g.t) { if (T.S.nu) delete T.S.nu[p]; /* 中途來的人敢搶答，就跟大家一起算 */ return T.go({ ph: "guess", by: p, rem: Math.max(8, Math.ceil((g.endAt - T.now()) / 1000)), ...this.clock(T, GUESS) }); }
      return;
    }
    if (g.ph === "guess" && me) {
      if (a === "right") return this.fin(T, g, g.by);
      if (g.lastCall && (a === "near" || a === "wrong")) return this.fin(T, g, null);
      if (a === "near") return this.back(T, g, "near");
      if (a === "wrong") { T.drink([g.by], 1, "猜錯了"); return this.back(T, g, "wrong"); }
    }
    if (g.ph === "guess" && a === "undo" && p === g.by) return this.back(T, g, null);
  },
  open(T, g) { T.go({ ph: "ask", w: this.turn(T, g, g.t), ...this.clock(T, TIME) }); },
  answer(T, g, x) {
    const w = g.w; g.L.push({ p: w, a: x }); if (g.L.length > 200) g.L.shift();
    if (w && x === 1) { g.k[w] = (g.k[w] || 0) + 1; if (g.k[w] >= NO3) { g.k[w] = 0; T.drink([w], 1, "三次都不是"); } }
    if (w && x === 3 && !g.st.includes(w)) g.st.push(w);
    T.go({ w: w && this.turn(T, g, w) });
  },
  // 猜完回去問，時間從停下來的地方接著走
  back(T, g, res) { if (g.lastCall) return this.fin(T, g, null); if (res) g.L.push({ p: g.by, a: res }); T.go({ ph: "ask", by: null, ...this.clock(T, g.rem), raw: 1 }); },
  fin(T, g, ok) {
    const lose = T.ids.filter(i => i !== g.t && i !== ok && !g.st.includes(i)); if (ok) T.win([ok]); else T.win([g.t]);
    if (lose.length) T.drink(lose, 1, ok ? "湯被喝光了" : "沒人猜到"); T.end({ lose, ok, by: null, w: null });
  },
  tick(T, g) { if (g.ph === "read") this.open(T, g); else if (g.ph === "guess") this.back(T, g, null); else if (!g.lastCall) {
      T.go({ lastCall: true, n: Math.min(g.n + 1, g.H.length), ...this.clock(T, 20) });
    } else this.fin(T, g, null); },
  gone(T, g, id) {
    if (id === g.t) return T.end({ lose: [], ok: null, by: null, w: null, left: 1 });
    // 星星和答錯次數留著，斷線回來才不會多罰，也不能靠重連洗掉
    if (g.ph === "guess" && g.by === id) this.back(T, g, null);
    if (g.w === id) g.w = this.turn(T, g, id);
  },
};
