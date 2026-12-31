import { flat } from "./flat.js";
import { randLook, nameInput, cleanName, uid, menu, WIRE } from "../shared/look.js";
// 首頁與遊戲共用一條連線。規則到齊前只接桌況。
export function client() {
  const rules = { okSeen(o) {
    const seen = {};
    for (const k of Object.keys(o || {})) if (/^[a-z]+[0-9]*$/.test(k) && typeof o[k] === "string" && o[k].length <= 400 && /^[A-Za-z0-9+/=]*$/.test(o[k])) seen[k] = o[k];
    return seen;
  } };
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), dev = local && new URLSearchParams(location.search).get("api");
  const API = dev && /^http:\/\/localhost:\d+$/.test(dev) ? dev : "https://hotala.splitwise-pro-sync.workers.dev";
  const store = { get(k, d = null) { try { return JSON.parse(localStorage.getItem("ht." + k)) ?? d; } catch { return d; } }, set(k, v) { try { v === null ? localStorage.removeItem("ht." + k) : localStorage.setItem("ht." + k, JSON.stringify(v)); } catch {} } };
  const tabMe = () => { try { return JSON.parse(sessionStorage.getItem("ht.me")); } catch {} };
  const me = store.get("me") || tabMe() || { id: uid(12), secret: uid(32), name: "", av: randLook() };
  // 以前只有杯子的人：杯子和酒留著，長相先隨機給一個
  if (me.av?.length !== 8) me.av = [...(me.av || [0, 0]).slice(0, 2), ...randLook().slice(2)];
  if (new URLSearchParams(location.search).has("guest") && local) Object.assign(me, { id: uid(12), secret: uid(32), name: cleanName(new URLSearchParams(location.search).get("guest")) });
  let warned = false;
  const saveMe = () => {
    if (local && new URLSearchParams(location.search).has("guest")) return;
    const data = JSON.stringify(me);
    for (const key of ["localStorage", "sessionStorage"]) try {
      const db = globalThis[key], saved = JSON.parse(db.getItem("ht.me") || "null");
      if (key === "localStorage" && saved && saved.id !== me.id) continue;
      db.setItem("ht.me", data);
      if (db.getItem("ht.me") === data) return;
    } catch {}
    if (!warned) { warned = true; globalThis.alert?.("這支手機存不了座位，重新整理就得重新入座喔"); }
  };
  saveMe();
  async function api(path, body) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 9000);
    try { const r = await fetch(API + path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: me.id, secret: me.secret, ...(me.name ? { name: me.name, av: me.av } : {}), ...body }), signal: c.signal } : { signal: c.signal }); const d = await r.json(); if (!r.ok) throw Object.assign(new Error(d.e), { code: d.e }); return d; } finally { clearTimeout(t); }
  }

  class Bus {
    inked(m) { if (m.all) this.ink = [...m.all]; else if (m.c === "clear") this.ink = []; else if (m.c === "undo") { const k = this.ink[this.ink.length - 1]?.k; this.ink = this.ink.filter(s => s.k !== k); } else this.ink.push(m); }
    constructor() { this.h = {}; } on(k, f) { (this.h[k] ||= new Set).add(f); return () => this.h[k].delete(f); } emit(k, ...a) { this.h[k]?.forEach(f => f(...a)); } }

  // 觀眾的代號只用來認回自己的分數，跟帳號無關
  const fanKey = () => { let k = store.get("fan"); if (!k) { k = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join(""); store.set("fan", k); } return k; };
  class Room extends Bus {
    constructor(code, screen, fan) { super(); this.fan = !!fan; this.fans = { n: 0, top: [] }; this.my = null; this.code = code; this.mode = "room"; this.screen = !!screen; this.tv = 0; this.me = screen ? "tv" : me.id; this.S = null; this.ink = []; this.off = 0; this.up = false; this.tries = 0; this.open(); this.pg = setInterval(() => this.ping(), 5000); this.vis = () => { if (document.hidden) this.background = true; if (document.hidden && this.up && this.S?.g?.ph === "play" && rules.GAMES?.[this.S.game]?.live) this.live({ k: "halt" }); if (document.hidden || this.dead) return; if (this.up) { this.pong = Date.now(); this.ping(); return; } clearTimeout(this.rt); if (!this.w || this.w.readyState >= 2) this.open(); }; document.addEventListener("visibilitychange", this.vis); addEventListener("online", this.vis); this.gone = () => { if (this.up) this.lost(); }; addEventListener("offline", this.gone); }
    now() { return Date.now() + this.off; }
    open() {
      if (this.dead) return; const w = this.w = new WebSocket(API.replace(/^http/, "ws") + "/ws?room=" + this.code); this.pong = Date.now();
      const retry = !!this.S; this.tab ??= uid(16);
      w.onopen = () => !this.dead && this.w === w && w.send(this.fan ? JSON.stringify({ t: "fan", wire:WIRE, party:1, talk:1, table6:1,slideSync:1, circuit: 1, bends:1, k: this.fanId ??= fanKey(), name: me.name }) : this.screen ? JSON.stringify({t:"tv",wire:WIRE,party:1,talk:1,table6:1,slideSync:1,circuit:1,bends:1}) : JSON.stringify({ t: "hi", wire:WIRE, party:1, talk:1, table6:1,slideSync:1, circuit: 1, bends:1, delta: 1, fast: 1, tab: this.tab, retry, id: me.id, secret: me.secret, name: me.name, av: me.av, seen: rules.okSeen(store.get("seen")) }));
      w.onmessage = e => { if (this.dead || this.w !== w) return; let m = JSON.parse(e.data);
        if (m.t === "w" && ["floor", "splash", "race2", "brawl", "gun", "tank", "sumo", "dodge"].includes(m.k)) {
          m = rules.expandFrame?.(m, this.frame);
          if (!m) return;
          this.frame = m;
        }
        if (m.t === "s" && m.S) { if (!this.up) this.pong = Date.now(); if (!this.sync) this.off = m.now - Date.now(); const back = !this.up; if (m.S.game==="draw" && this.S?.g?.canvas!==m.S.g?.canvas) this.ink=[]; this.olderServer = (m.wire || 0) < WIRE || (m.S.game==="slide" && !!m.S.g && m.S.g.ph!=="end" && !m.S.g.starts); this.S = m.S; this.tv = m.tv || 0; this.fans = m.fans || this.fans; if (m.my) this.my = m.my; if (!this.screen) rules.noteSeen?.(m.S); this.up = true; this.tries = 0; if (m.S.game !== "draw" || m.S.g?.ph !== "draw" && m.S.g?.ph !== "end") this.ink = []; this.redo(back); if (back) this.emit("back"); this.emit("s"); if (!this.sync) this.ping(); }
        else if (m.t === "my") { this.my = m.my; this.emit("s"); }
        else if (m.t === "pos" && m.batch) {
          if (this.S?.g?.ph !== "play" || m.seed !== this.S.g.seed || !rules.GAMES?.[this.S.game]?.score) return;
          for (const p in m.batch) if (p !== this.me) this.emit("pos", { p, d: m.batch[p] });
        }
        else if (m.t === "pong") { this.pong = Date.now(); const rtt = Date.now() - m.c; if (!this.sync || rtt <= this.rtt + 20) { this.rtt = rtt; this.off = m.now + rtt / 2 - Date.now(); this.sync = 1; } this.lag = rtt; }
        else if (["none", "auth", "full", "moved", "kicked"].includes(m.t)) { this.close(); this.emit("bye", m.t); } else { if (m.t === "ink") this.inked(m); this.emit(m.t, m); } };
      w.onclose = () => { if (this.w === w) this.lost(); }; clearTimeout(this.ot); this.ot = setTimeout(() => { if (this.w === w && !this.up) this.lost(); }, 9000);
    }
    again() { if (this.dead || this.up) return; clearTimeout(this.rt); const w = this.w; this.w = null; try { w?.close(); } catch {} this.open(); }
    // 不等瀏覽器走完關閉流程，網路半死不活時那要等很久
    lost() { if (this.dead) return; const w = this.w; this.w = null; try { w?.close(); } catch {} this.up = false; this.sync = 0; this.emit("s"); clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), Math.min(8000, 400 * 2 ** this.tries++)); }
    // 斷線瞬間按的那一下會消失。連回來時，如果還是同一回合、伺服器也沒收到，就補送一次
    redo(back) { const p = this.pend; if (!p) return; const g = this.S?.g; if (g && g.r === p.r && g.ph === "end" && p.a === "next" && (!p.x || p.x === "ready") && !g.rdy?.[this.me] && Date.now() - p.at < 120000) { if (back) this.send({ t: "a", a: "next", x: p.x, r: p.r }); return; } if (!g || g.r !== p.r || g.ph === "end" || this.me in g.v || Date.now() - p.at > 120000) { this.pend = null; return; } if (back) this.send({ t: "a", a: p.a, x: p.x, r: p.r }); }
    // 畫布內容留一份在這裡，畫面重開時才補得回來
    send(m) { if (this.screen && m.t !== "ping" && !(this.fan && ["e", "pick", "fv"].includes(m.t))) return false; if (m.t === "ink") this.inked(m); if (this.w?.readyState !== 1) return false; this.w.send(JSON.stringify(m)); return true; }
    ping() {
      // 回前景時，計時器或狀態訊息可能比前景事件早到。
      if (this.background && !document.hidden) { this.background = false; this.pong = Date.now(); }
      if (this.up && !document.hidden && Date.now() - this.pong > 14000) return this.lost();
      this.send({ t: "ping", c: Date.now(), wire: WIRE, slideSync:1 });
    }
    act(a, x) { if (this.fan && a === "vote") { this.send({ t: "fv", r: this.S?.g?.r, x }); return; } if (this.screen) return; const r = this.S?.g?.r; if (r !== undefined && !["menu", "kick", "host", "bill", "skip", "wish", "pay", "dry", "law", "tame", "slow", "lead", "same"].includes(a)) this.pend = { a, x: x ?? null, r, at: Date.now() }; this.send({ t: "a", a, x: x ?? null, r }); }
    live(m) { return this.send({ t: "l", ...m }); }
    close() { this.dead = true; clearInterval(this.pg); clearTimeout(this.rt); clearTimeout(this.ot); document.removeEventListener("visibilitychange", this.vis); removeEventListener("online", this.vis); removeEventListener("offline", this.gone); this.w?.close(); }
    leave() { this.send({ t: "bye" }); this.dead = true; setTimeout(() => this.close(), 120); }
  }


  return { rules, store, me, saveMe, API, api, Bus, Room };
}

// 先收下桌號或開桌，遊戲載好時直接交接，不重送。
let shell = globalThis.document?.getElementById?.("quick");
export const early = shell && !window.htOut ? client() : null;
if (early) start();

function start() {
  const { me, saveMe, Room, store, api } = early;
  const get = id => document.getElementById(id);
  const home = get("front"), status = get("joining"), msg = get("message"), name = get("nickname"), code = get("number");
  const count = get("dishCount");
  if (count) count.textContent = menu.length + " 款";
  const old = store.get("table"), prac = store.get("solo");
  if (old || (prac?.players?.some(p => !p.bot) && Date.now() - prac.seen < 12 * 3600e3)) {
    early.resume = old ? "table" : "solo";
    get("resume").hidden = false;
    get("resume").textContent = old ? "繼續上次的輪流玩" : "繼續剛剛的練習";
  }
  name.addEventListener("input", e => { if (!e.isComposing) name.value = nameInput(name.value); });
  get("who").textContent = me.name ? "紀錄" : "取名選造型";
  if (me.name) {
    const face = get("headshot");
    face.hidden = false;
    face.src = flat(me.av);
  }
  let action, busy = false;
  const show = text => {
    home.hidden = true;
    status.hidden = false;
    msg.textContent = text;
  };
  function go(k) {
    if (busy) return;
    games();
    action = k;
    if (["solo", "names", "prof", "resume", "tv"].includes(k)) {
      show("正在準備" + (get(k).querySelector("b") || get(k)).textContent);
      early.action = k;
      return;
    }
    show(k === "open" ? "開桌中" : "正在入座 " + k);
    if (!me.name) {
      show(k === "open" ? "取個暱稱，開一桌" : "取個暱稱，加入 " + k + " 桌");
      get("identify").querySelector("button").textContent = k === "open" ? "開桌" : "入座";
      get("cancelName").hidden = get("identify").hidden = false;
      if (!location.hash) name.focus();
      return;
    }
    busy = true;
    get("cancelName").hidden = get("identify").hidden = true;
    early.pending = enter(k);
  }
  async function enter(k) {
    try {
      const code = k === "open" ? (await api("/room", {})).code : k;
      const room = early.room = new Room(code);
      room.welcome = k === "open";
      history.replaceState(null, "", "#" + code);
      show("正在入座 " + code);
      early.off = [
        room.on("s", () => show((room.up ? "已入座 " : "正在連線 ") + code)),
        room.on("bye", reason => { early.reason = reason; show("無法入座 " + code); })
      ];
    } catch {
      early.failed = true;
      show("開桌失敗，請檢查網路");
    }
  }
  get("cancelName").onclick = () => {
    history.replaceState(null, "", location.pathname + location.search);
    get("cancelName").hidden = get("identify").hidden = status.hidden = true;
    get("prof").hidden = home.hidden = false;
    shell.intent = "";
    early.finish?.();
  };
  get("identify").onsubmit = e => {
    e.preventDefault();
    const n = cleanName(name.value);
    if (!n) return name.focus();
    me.name = n;
    saveMe();
    go(action);
    early.finish?.();
  };
  early.take = async () => {
    if (!get("identify").hidden) await new Promise(done => { early.finish = done; });
    await early.pending;
    early.off?.forEach(off => off());
    shell = null;
    early.code = code.value;
    early.focus = document.activeElement === code;
    if (early.room?.S) early.rules.noteSeen(early.room.S);
  };
  let loading = false;
  function games() {
    if (loading) return;
    loading = true;
    window.htLoaded = false;
    window.htGuard();
    document.head.appendChild(get("gameFiles").content.cloneNode(true));
    const script = document.createElement("script");
    script.type = "module";
    script.src = get("gameScript").content.firstElementChild.src;
    document.body.appendChild(script);
  }
  window.htLoaded = true;
  window.htReady = go;
  window.signFont?.();
  if (shell.intent) go(shell.intent);
  if (location.hash) games();
  addEventListener("hashchange", games, { once: true });
  const scene = new Promise(resolve => requestAnimationFrame(resolve)).then(async () => {
    // 已在入座就先讓出頻寬給整桌畫面。
    if (loading && !mounted) await new Promise(done => { early.startStage = done; });
    const mod = await loadStage();
    if (!mod) return;
    const next = new mod.Stage(get("stage"), get("tags"));
    if (!next.ok) return;
    await next.ready;
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.stage = next;
    next.resize();
    return { next, mod };
  }).catch(() => null);
  let mounted = false;
  const frame = () => {
    const b = document.querySelector("[data-stage]")?.getBoundingClientRect();
    if (!b) return;
    scene.then(o => {
      if (mounted || !o) return;
      o.next.setFrame(stageFrame(b), true);
    });
  };
  scene.then(o => {
    if (!o || mounted) return;
    frame();
    o.next.set("home");
    o.next.seats(o.mod.HOME(me.name ? me.av : null), "h0");
    addEventListener("resize", frame);
  });
  early.attach = f => {
    mounted = true;
    removeEventListener("resize", frame);
    early.startStage?.();
    scene.then(o => { if (o) f(o); });
  };
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    scene.then(() => navigator.serviceWorker.register("sw.js")).catch(() => {});
  }
}

export function stageFrame(b, wide = innerWidth >= 900 || innerHeight <= 480 && innerWidth > innerHeight, round = false) {
  if (round && b.left > 0) {
    const pad = Math.min(14, b.left * .025);
    return { x: pad, y: innerHeight * .08, w: b.left - 2 * pad, h: innerHeight * .93, round };
  }
  return wide ? { x: innerWidth * .02, y: innerHeight * .06, w: Math.max(200, b.left - innerWidth * .04), h: innerHeight * .88 } :
    { x: b.left, y: b.top, w: b.width, h: Math.max(190, b.height) };
}

// 先補齊相依檔，避免 Safari 記住失敗的模組。
async function loadStage() {
  if (!window.WebGL2RenderingContext) return;
  for (let n = 0; n <= 3; n++) {
    try {
      await Promise.all(["../vendor/three.js", "./models.js", "./person.js", "./stage.js"].map(async path => {
        const r = await fetch(new URL(path, import.meta.url), { cache: "force-cache" });
        if (!r.ok) throw Error(path);
        await r.arrayBuffer();
      }));
      const mod = await import(n ? "./stage.js?retry=" + n : "./stage.js");
      return mod;
    } catch {
      if (n < 3) await new Promise(done => setTimeout(done, 500 * (n + 1)));
    }
  }
}
