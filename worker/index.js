// 呼乾啦的伺服器：每個房間一個 Durable Object 當裁判，D1 存戰績、收據和自訂題庫。
import { Crowd } from "../shared/crowd.js";
import { DurableObject } from "cloudflare:workers";
import { Table, freshState, clean, uid } from "../shared/engine.js";
import { okLook } from "../shared/look.js";
import { GAMES, joinFinale, racePot } from "../shared/games.js";
import { recordLink } from "../shared/together.js";
import { okSeen } from "../shared/content.js";
import { Live, compactFrame } from "../shared/live.js";

// 每連線保留每秒 20 次操作的三倍餘裕，斷線可補兩秒。停手和心跳另計，維持舊上限。
const MOVE_HZ = 60, CATCHUP_MS = 2000, HALT_HZ = 10, PING_HZ = 5, OTHER_HZ = 60;
const INK_POINTS = 200, INK_CHUNKS = 1501;
const WS_CHARS = 16000, POST_CHARS = 20000;

// 舊版題庫與畫筆都用淺層資料，保留八層容器。
function validValue(v, depth) {
  if (typeof v === "number") return Number.isFinite(v);
  if (!v || typeof v !== "object") return true;
  if (depth >= 8) return false;
  for (const key in v) {
    if (key === "__proto__" || key === "constructor" || key === "prototype" ||
        key === "toString" || key === "valueOf" || !validValue(v[key], depth + 1)) return false;
  }
  return true;
}
function readMessage(raw) {
  let m;
  try { m = JSON.parse(raw); } catch { return null; }
  return m && typeof m === "object" && !Array.isArray(m) && validValue(m, 0) ? m : null;
}

const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const code = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => ABC[x % ABC.length]).join("");
const ID = /^[0-9a-f]{12}$/, SEC = /^[0-9a-f]{32}$/, ROOM = /^[A-Z]{4}$/, PACK = /^[A-Z]{6}$/;
const KINDS = ["never", "likely", "ask", "dare", "quip", "letter", "bomb", "draw"];
const hash = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hotala:" + s)))].map(b => b.toString(16).padStart(2, "0")).join("");
const okAv = okLook;
const okOrigin = o => o === "https://owen4sure.github.io" || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o || "");

// 驗證身分；第一次出現的就建立
async function auth(env, b, create) {
  if (typeof b?.id !== "string" || typeof b.secret !== "string" || !ID.test(b.id) || !SEC.test(b.secret)) return null;
  const h = await hash(b.secret), row = await env.DB.prepare("SELECT * FROM players WHERE id=?").bind(b.id).first(), now = Date.now();
  if (row) {
    if (row.secret !== h) return null;
    // 改過名字就跟著改，不然「最常同桌」會一直是舊名字或無名
    const n = create && clean(b.name, 8); if (n && n !== row.name) { row.name = n; await env.DB.prepare("UPDATE players SET name=?,seen=? WHERE id=?").bind(n, now, row.id).run(); }
    return row;
  }
  if (!create) return null;
  const name = clean(b.name, 8) || "無名", av = JSON.stringify(okAv(b.av));
  await env.DB.prepare("INSERT INTO players (id,secret,name,av,created,seen) VALUES (?,?,?,?,?,?)").bind(b.id, h, name, av, now, now).run();
  return { id: b.id, name, av, rounds: 0, wins: 0, sips: 0, nights: 0, best: "{}" };
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), o = req.headers.get("Origin");
    const cors = okOrigin(o) ? { "Access-Control-Allow-Origin": o, "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "GET,POST", "Access-Control-Max-Age": "86400", Vary: "Origin" } : {};
    const send = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors } });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    try {
      if (u.pathname === "/ws") {
        if (req.headers.get("Upgrade") !== "websocket" || !okOrigin(o)) return send({ e: "bad" }, 400);
        const c = u.searchParams.get("room"); if (!ROOM.test(c)) return send({ e: "room" }, 400);
        if (!(await env.LIMIT_WS.limit({ key: req.headers.get("CF-Connecting-IP") || "x" })).success) return send({ e: "slow" }, 429); // 擋掉亂猜桌號的程式
        return env.ROOMS.get(env.ROOMS.idFromName(c)).fetch(req);
      }
      const night = u.pathname.match(/^\/night\/([0-9a-f]{16})$/);
      if (night) { const r = await env.DB.prepare("SELECT data FROM nights WHERE id=?").bind(night[1]).first(); return r ? send(JSON.parse(r.data)) : send({ e: "none" }, 404); }
      const pk = u.pathname.match(/^\/pack\/([A-Z]{6})$/);
      if (pk && req.method === "GET") { const r = await env.DB.prepare("SELECT code,title,kind,items FROM packs WHERE code=?").bind(pk[1]).first(); return r ? send({ ...r, items: JSON.parse(r.items) }) : send({ e: "none" }, 404); }
      if (u.pathname === "/") return send({ ok: 1, name: "hotala" });
      if (req.method !== "POST" || !okOrigin(o)) return send({ e: "none" }, 404);
      if (!(await env.LIMIT.limit({ key: (req.headers.get("CF-Connecting-IP") || "x") + u.pathname })).success) return send({ e: "slow" }, 429);
      const raw = await req.text(); if (raw.length > POST_CHARS) return send({ e: "big" }, 413);
      const b = readMessage(raw); if (!b) return send({ e: "bad" }, 400);
      const me = await auth(env, b, u.pathname === "/me" || u.pathname === "/room");
      if (!me) return send({ e: "auth" }, 403);
      if (u.pathname === "/room") {
        for (let i = 0; i < 8; i++) { const c = code(4); if (await env.ROOMS.get(env.ROOMS.idFromName(c)).open(c)) return send({ code: c }); }
        return send({ e: "full" }, 503);
      }
      if (u.pathname === "/me") {
        const name = clean(b.name, 8) || me.name, av = JSON.stringify(okAv(b.av ?? JSON.parse(me.av)));
        await env.DB.prepare("UPDATE players SET name=?,av=?,seen=? WHERE id=?").bind(name, av, Date.now(), me.id).run();
        const [n, f, p] = await env.DB.batch([
          env.DB.prepare("SELECT n.id,n.ended,n.data,p.sips,p.wins,p.rounds FROM night_players p JOIN nights n ON n.id=p.night WHERE p.player=? ORDER BY p.ended DESC LIMIT 20").bind(me.id),
          env.DB.prepare("SELECT q.player AS id,pl.name,pl.av,COUNT(*) AS n FROM night_players p JOIN night_players q ON q.night=p.night AND q.player<>p.player JOIN players pl ON pl.id=q.player WHERE p.player=? GROUP BY q.player ORDER BY n DESC,MAX(p.ended) DESC LIMIT 6").bind(me.id),
          env.DB.prepare("SELECT code,title,kind,json_array_length(items) AS n,plays FROM packs WHERE owner=? ORDER BY created DESC LIMIT 20").bind(me.id),
        ]);
        return send({ name, av: JSON.parse(av), rounds: me.rounds, wins: me.wins, sips: me.sips, nights: me.nights, best: JSON.parse(me.best), log: n.results.map(r => { const d = JSON.parse(r.data); return { id: r.id, at: r.ended, who: d.players.map(x => x.name), rounds: r.rounds, wins: r.wins, sips: r.sips }; }), mates: f.results.map(m => ({ name: m.name, av: JSON.parse(m.av), n: m.n })), packs: p.results });
      }
      if (u.pathname === "/pack") {
        const title = clean(b.title, 16), items = [...new Set((Array.isArray(b.items) ? b.items : []).slice(0, 100).map(x => clean(x, b.kind === "draw" ? 12 : 60)).filter(Boolean))];
        if (!title || !KINDS.includes(b.kind) || items.length < 3) return send({ e: "input" }, 400);
        const c = code(6), r = await env.DB.prepare("INSERT INTO packs (code,owner,title,kind,items,created) SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM packs WHERE owner=?)<20").bind(c, me.id, title, b.kind, JSON.stringify(items), Date.now(), me.id).run();
        return r.meta.changes ? send({ code: c }) : send({ e: "limit" }, 409);
      }
      if (u.pathname === "/pack/delete" && typeof b.code === "string" && PACK.test(b.code)) { await env.DB.prepare("DELETE FROM packs WHERE code=? AND owner=?").bind(b.code, me.id).run(); return send({ ok: 1 }); }
      return send({ e: "none" }, 404);
    } catch (e) { console.error(e.stack); return send({ e: "server" }, 500); }
  },
};

const IDLE = 6 * 3600e3;
const restartNotice = { t: "say", m: "這局的對戰進度沒存到，重新開始。前幾局成績保留。" };
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      const S = await ctx.storage.get("S"); if (S) {
        this.boot(S); this.T.ink = await this.inks();
        // 舊房間沒有倒數，從接手時開始計時並存回，避免重啟後再延長。
        const seconds = S.game === "letter" && !S.g?.due && ({ write: 100, read: 35, show: 10, pair: 40 })[S.g?.ph];
        if (seconds) Object.assign(S.g, this.T.slowly(GAMES.letter.time(this.T, seconds)));
        if (GAMES[S.game]?.score && S.g && S.g.ph !== "end") S.g.links ||= {};
        const here = new Set(ctx.getWebSockets().filter(w => w.readyState === 1).map(w => w.deserializeAttachment()?.id));
        let lost = false;
        for (const p of S.players) if (p.on && !p.off && !p.bot && !here.has(p.id)) { this.T.lost(p.id); lost = true; }
        if (S.game === "draw" && S.g) S.g.canvas ??= S.g.r;
        // 場地只在記憶體裡，重開要讓全桌一起回到新局
        const restart = S.g?.ph === "play" && GAMES[S.game]?.live;
        if (restart) this.T.begin(S.game, S.g);
        if (this.T.pump() || lost || restart || seconds) this.changed();
        else { this.L.sync(); this.plan(); }
        if (restart) {
          this.cast(restartNotice);
          // 當時不在線的人，回到同一局才補通知。
          this.rejoinNotice = { game: S.g, ids: new Set(S.players.filter(p => p.on && !here.has(p.id)).map(p => p.id)) };
        }
      }
      if ((await ctx.storage.list({ prefix: "bill:" })).size) this.flush();
    });
  }
  boot(S) { this.T = new Table(S, { onEnd: s => this.record(s) }); this.L = new Live(this.T, m => this.cast(m), () => this.changed()); this.C = new Crowd(this.T); this.C.here = () => [...new Set(this.ctx.getWebSockets().filter(w => w.readyState === 1).map(w => w.deserializeAttachment()?.fan).filter(Boolean))]; }
  // 開新房間。還有人在用的代碼不會被搶走。
  async open(c) {
    if (this.T && this.ctx.getWebSockets().length) return false;
    if (this.T && Date.now() - (this.T.S.seen || 0) < IDLE) return false;
    const S = freshState("room"); S.code = c; S.seen = Date.now(); this.boot(S); this.saved = false;
    await this.ctx.storage.put("S", S); await this.ctx.storage.setAlarm(Date.now() + IDLE); return true;
  }
  async fetch() {
    const [a, b] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(b); b.serializeAttachment({ born: Date.now() });
    if (!this.T) { b.send('{"t":"none"}'); b.close(4004, "none"); }
    return new Response(null, { status: 101, webSocket: a });
  }
  socks(id) { return this.ctx.getWebSockets().filter(w => w.deserializeAttachment()?.id === id); }
  cast(m, except) {
    const compress = m.t === "w" && ["floor", "splash", "race2"].includes(m.k);
    const prev = this.frame;
    const packet = compress && prev && m.at - this.fullAt < 1000 ? compactFrame(m, prev) : m;
    if (compress) {
      if (packet === m) this.fullAt = m.at;
      this.frame = m;
      this.sent ??= new WeakMap();
    }
    let full, small;
    for (const w of this.ctx.getWebSockets()) {
      const t = w.deserializeAttachment();
      if (!t?.tv && !t?.fan && !(t?.id && t.id !== except)) continue;
      try {
        const delta = packet !== m && t.delta && this.sent.get(w) === prev.at;
        w.send(delta ? (small ??= JSON.stringify(packet)) : (full ??= JSON.stringify(m)));
        if (compress && t.delta) this.sent.set(w, m.at);
      } catch { this.sent?.delete(w); }
    }
  }
  changed(batch = false) {
    const S = this.T.S; S.v++; S.seen = Date.now(); this.C.settle(); this.L.sync();
    if (this.rejoinNotice && (this.rejoinNotice.game !== S.g || S.g?.ph === "end")) this.rejoinNotice = null;
    if (this.positions?.round !== S.g?.r) this.positions = null;
    if (this.inkT && S.game === "draw" && S.g.ph === "end") this.saveInk();
    // 逐筆存分與鬧場，局中合併通知。最後一人交分或換局立即送出。
    if (batch === "cheer" || batch && GAMES[S.game]?.score && S.g?.ph === "play") {
      if (!this.arcTimer) this.arcTimer = setTimeout(() => this.pushState(), 250);
    } else this.pushState();
    this.ctx.storage.put("S", S); this.plan();
  }
  pushState() {
    if (this.arcTimer) { clearTimeout(this.arcTimer); this.arcTimer = null; }
    const W = this.ctx.getWebSockets().map(w => [w, w.deserializeAttachment()]), tv = W.filter(([, t]) => t?.tv).length;
    const fans = this.C.sum(); let see = "";
    for (const [w, t] of W) if (t?.id || t?.tv || t?.fan) try { w.send(t.id ? this.state(t.id, tv, fans, !t.delta) : (see ||= this.state("tv", tv, fans), t.fan ? this.mine(see, t.fan) : see)); } catch {}
  }
  state(id, tv, fans, legacy = false) {
    const S = this.T.viewFor(id), g = S.g;
    // 第八十八版沿用題目區和共用準備列，只替換送出的文字。
    if (legacy && S.game === "deep" && g?.ph === "end" && g.recap)
      g.q = "今晚聊了 " + g.recap.total + " 題，按準備好再聊一輪。";
    if (legacy && S.game === "soup" && g?.ph === "ask" && g.lastCall) {
      g.ti = "最後搶答，知道答案就按我知道了";
      g.w = null;
    }
    return JSON.stringify({ t: "s", now: Date.now(), tv, fans, S });
  }
  mine(see, k) { return see.slice(0, -1) + `,"my":${JSON.stringify(this.C.view(k) || null)}}`; }
  // 畫到一半的畫布，每兩秒存一次。一段存不下，切開來存
  keepInk() { this.inkT ??= setTimeout(() => this.saveInk(), 2000); }
  saveInk() {
    clearTimeout(this.inkT); this.inkT = null;
    if (!this.T) return;
    const g = this.T.S.g, s = JSON.stringify(this.T.ink), o = { ink: [g?.canvas ?? g?.r, Math.ceil(s.length / 90000)] };
    for (let i = 0; i < o.ink[1]; i++) o["ink" + i] = s.slice(i * 90000, (i + 1) * 90000);
    this.ctx.storage.put(o);
  }
  async inks() { const h = await this.ctx.storage.get("ink"), S = this.T.S; if (!h || h[0] !== (S.g?.canvas ?? S.g?.r) || !["draw", "stroke"].includes(S.game)) return []; const p = await this.ctx.storage.get(Array.from({ length: h[1] }, (_, i) => "ink" + i)); try { return JSON.parse(Array.from({ length: h[1] }, (_, i) => p.get("ink" + i)).join("")); } catch { return []; } }
  plan() { const d = Math.min(this.T.dueAt(), this.again || Infinity); this.ctx.storage.setAlarm(d < Infinity ? Math.max(Date.now() + 1, d) : Date.now() + IDLE); }
  async alarm() {
    if (this.again && Date.now() >= this.again) { this.again = 0; await this.flush(); }
    if (!this.T) return;
    if (this.T.pump()) return this.changed();
    if (!this.ctx.getWebSockets().length && Date.now() - (this.T.S.seen || 0) >= IDLE - 1000) { if (!await this.flush()) return this.plan(); this.L.stop(); this.T = null; await this.ctx.storage.deleteAll(); return; }
    this.plan();
  }
  async webSocketMessage(w, raw) {
    if (typeof raw !== "string" || raw.length > WS_CHARS || !this.T) return;
    let m = readMessage(raw);
    if (typeof m?.t !== "string" || (m.t === "a" && typeof m.a !== "string")) return;
    if (m.t === "ping" && m.c != null && !Number.isFinite(m.c)) return;
    const at = w.deserializeAttachment() || {};
    if ((m.t === "l" || m.t === "pos") && this.T.S.bench?.includes(at.id)) return;
    // 搖桿能補送兩秒，停手和心跳各留額度
    const now = Date.now(), sec = Math.floor(now / 1000), live = at.id && m.t === "l";
    this.rate ??= new Map(); let q = this.rate.get(w);
    if (!q) this.rate.set(w, q = { move: 0 });
    if (q.sec !== sec) Object.assign(q, { sec, halt: 0, ping: 0, other: 0 });
    if (live && m.k === "i") {
      if (q.move >= now + CATCHUP_MS) {
        // 超量只留最後的方向，停手或換局就作廢
        const r = this.T.S.g?.r; if (r === undefined) return;
        if (!q.timer) q.timer = setTimeout(() => {
          q.timer = null;
          if (q.last && this.rate.get(w) === q && w.deserializeAttachment()?.id === at.id && r === this.T?.S.g?.r) {
            q.move += 1000 / MOVE_HZ; this.L.msg(at.id, q.last); q.last = null;
          }
        }, 33);
        q.last = m; return;
      }
      q.last = null; q.move = Math.max(q.move, now) + 1000 / MOVE_HZ;
    } else if (live && m.k === "halt") { q.last = null; if (++q.halt > HALT_HZ) return; }
    else if (m.t === "ping") { if (++q.ping > PING_HZ) return; }
    else if (++q.other > OTHER_HZ) return;
    (this.heard ??= new Map).set(w, Date.now());
    // 大螢幕：只看不玩，不佔座位、不進資料庫。看到的和沒上場的人一樣
    if (m.t === "tv") {
      if (at.id || at.tv) return; if (this.ctx.getWebSockets().filter(o => o.deserializeAttachment()?.tv).length >= 4) { w.send('{"t":"full"}'); return w.close(4009, "full"); }
      w.serializeAttachment({ tv: 1 }); this.changed(); if (this.T.ink.length) w.send(JSON.stringify({ t: "ink", all: this.T.ink })); return;
    }
    if (at.tv) { if (m.t === "ping") { this.quiet(); w.send(`{"t":"pong","c":${+m.c || 0},"now":${Date.now()}}`); } return; }
    // 觀眾：不佔座位、不進資料庫，看到的跟大螢幕一樣
    if (m.t === "fan") {
      if (at.id || at.fan) return; const n = clean(m.name, 8); if (!n) return;
      if (!this.C.join(m.k, n)) { w.send('{"t":"full"}'); return w.close(4009, "full"); }
      w.serializeAttachment({ fan: m.k }); this.changed(); if (this.T.ink.length) w.send(JSON.stringify({ t: "ink", all: this.T.ink })); return;
    }
    if (at.fan) {
      const k = at.fan, now = Date.now(); if (m.t === "ping") { this.quiet(); return w.send(`{"t":"pong","c":${+m.c || 0},"now":${now}}`); }
      if (m.t === "pick" ? this.C.pick(k, m.p) : m.t === "fv" && this.C.vote(k, m.r, m.x)) { this.ctx.storage.put("S", this.T.S); return w.send(JSON.stringify({ t: "my", my: this.C.view(k) })); }
      // 一個人兩秒一句，整個觀眾席每秒最多兩句，免得洗版
      if (m.t === "e" && Number.isInteger(m.e) && m.e >= 0 && m.e < 12) { this.said ??= new Map; if (now - (this.said.get(k) || 0) < 2000 || now - (this.said.get("") || 0) < 500) return; this.said.set(k, now); this.said.set("", now); this.cast({ t: "e", p: null, n: this.T.S.fan[k]?.n || "觀眾", e: m.e }); }
      return;
    }
    if (m.t === "hi") {
      if (at.id) return; const me = await auth(this.env, m, true);
      // 查身分的時候，這條線可能斷了，或同一個人已經用更新的分頁坐下
      if (w.readyState !== 1 || !this.T || w.deserializeAttachment()?.id) return; if (me && this.socks(me.id).some(o => o.readyState === 1 && (o.deserializeAttachment().born || 0) > (at.born || 0))) { w.send('{"t":"moved"}'); return w.close(4001, "moved"); }
      if (!me) { w.send('{"t":"auth"}'); return w.close(4003, "auth"); }
      // 每次主動入座換代號，斷線只准接回自己的座位
      const tab = typeof m.tab === "string" && /^[0-9a-f]{16}$/.test(m.tab) ? m.tab : null, tabs = this.T.S.tabs ||= {};
      if (m.retry && tabs[me.id] && tabs[me.id] !== tab) { w.send('{"t":"moved"}'); return w.close(4001, "moved"); }
      const p = this.T.addPlayer(me.id, clean(m.name, 8) || me.name, okAv(m.av)); if (!p) { w.send('{"t":"full"}'); return w.close(4009, "full"); }
      tabs[me.id] = tab || uid(16);
      for (const i in tabs) if (!this.T.P(i)) delete tabs[i];
      (this.T.S.qz ||= {})[me.id] = okSeen(m.seen);
      for (const o of this.socks(me.id)) { try { o.serializeAttachment({}); o.send('{"t":"moved"}'); o.close(4001, "moved"); } catch {} }
      w.serializeAttachment({ id: me.id, born: at.born, delta: m.delta === 1 }); this.changed();
      if (this.rejoinNotice?.ids.delete(me.id)) w.send(JSON.stringify(restartNotice));
      if (this.T.ink.length) w.send(JSON.stringify({ t: "ink", all: this.T.ink })); return;
    }
    const id = at.id, who = id && this.T.P(id); if (!who) return;
    // 手機只是睡著又醒來：連線還在，直接當他回來了
    if (m.t !== "bye" && (who.off || !who.on)) { if (!this.T.addPlayer(id)) { w.serializeAttachment({}); w.send('{"t":"full"}'); return w.close(4009, "full"); } this.changed(); }
    const S = this.T.S, g = S.g;
    if (m.t === "book" && S.game === "chain") {
      const book = GAMES.chain.book(g, m.r, m.i);
      if (book) w.send(JSON.stringify(book));
      return;
    }
    if (m.t === "ping") this.quiet();
    if (m.t === "ping") return w.send(`{"t":"pong","c":${+m.c || 0},"now":${Date.now()}}`);
    if (m.t === "bye") { w.serializeAttachment({}); { const q = this.T.P(id); this.T.drop(id, !S.rcp && !q.rounds && !q.sips && !q.wins && !q.dry, true); }; return this.changed(); }
    if (m.t === "a") {
      // 重連補送已入帳的分數，不必再存一次或通知整桌。
      if (m.a === "score" && GAMES[S.game]?.score && g?.ph === "play" && id in g.v) return;
      if (m.a === "pack") { let x = null; if (m.x) { if (typeof m.x !== "string" || !PACK.test(m.x) || id !== S.host) return; const r = await this.env.DB.prepare("UPDATE packs SET plays=plays+1 WHERE code=? RETURNING title,kind,items").bind(m.x).first(); if (!r) return w.send('{"t":"say","m":"找不到這個題庫代碼"}'); x = { title: r.title, kind: r.kind, items: JSON.parse(r.items) }; } if (this.T.act(id, "pack", x)) this.changed(); return; }
      if (S.game === "likely" && S.g?.ph === "pick" && m.r === S.g.r && m.a === "vote" && S.bench?.includes(m.x))
        return w.send('{"t":"say","m":"他這局在旁觀，這票沒算，換個人投吧"}');
      const kicked = m.a === "kick" ? this.socks(m.x) : [], ok = this.T.act(id, m.a, m.x ?? null, m.r);
      if (ok) { if (m.a === "kick" && !this.T.on(m.x)) kicked.forEach(o => { o.serializeAttachment({}); o.send('{"t":"kicked"}'); o.close(4002, "kicked"); }); this.changed(m.a === "cheer" && g === S.g && g.ph !== "end" && m.r === g.r ? "cheer" : ["score", "hot", "zap"].includes(m.a)); }
      if (m.a === "same") w.send(JSON.stringify({ t: "say", m: ok ? "接好了，紀錄都在" : "沒接成功，請再確認座位和遊戲進度" }));
      return;
    }
    if (m.t === "finale") return joinFinale(this.T, id, m.r, m.race);
    if (m.t === "l") return this.L.msg(id, m);
    if (m.t === "e" && Number.isInteger(m.e) && m.e >= 0 && m.e < 12) return this.cast({ t: "e", p: id, e: m.e, to: this.T.P(m.to) ? m.to : null });
    if (m.t === "drank") return this.cast({ t: "drank", p: id }, id);
    if (m.t === "pos" && S.game === "slide" && g?.ph === "aim" && g.t === id && Array.isArray(m.d) && m.d.length === 4 && m.d[0] === g.r && m.d.every(Number.isFinite)) return this.cast({ t: "pos", p: id, d: m.d }, id);
    if (m.t === "pos" && Array.isArray(m.d) && m.d.length <= 6 && g?.ph === "play") {
      const d = m.d.map(x => typeof x === "number" && Number.isFinite(x) ? x : 0);
      if (!GAMES[S.game]?.score) {
        if (g.seed && g.ids) (this.T.hint ||= {})[id] = [g.seed, d[0]];
        return this.cast({ t: "pos", p: id, d }, id);
      }
      if (!g.ids.includes(id) || m.link !== undefined && m.link?.[0] !== g.seed) return;
      (this.T.hint ||= {})[id] = [g.seed, d[0]];
      if (m.link !== undefined) recordLink(this.T, id, m.link);
      // 每秒最多四包，重送全桌最新值。舊版只讀外層，輪流帶一位玩家。
      if (this.positions?.round !== g.r) this.positions = { round: g.r, batch: {}, next: 0, turn: 0 };
      const a = this.positions;
      a.batch[id] = d;
      if (now < a.next) return;
      a.next = now + 250;
      if (g.race) racePot(this.T, a.batch, a);
      const ids = Object.keys(a.batch), p = ids[a.turn++ % ids.length];
      return this.cast({ t: "pos", p, d: a.batch[p], batch: a.batch, pot: g.pot, seed: g.seed, links: g.links });
    }
    if (m.t === "ink" && (S.game === "draw" || S.game === "stroke") && g?.ph === "draw" && g.t === id) {
      if (m.c === "clear") this.T.ink = []; else if (m.c === "undo") { const k = this.T.ink.at(-1)?.k; this.T.ink = this.T.ink.filter(s => s.k !== k); }
      else {
        if (!Array.isArray(m.p) || !m.p.length || m.p.length % 2 || m.p.length > INK_POINTS * 2 ||
            this.T.ink.length >= INK_CHUNKS || !m.p.every(Number.isFinite)) return;
        m = { t: "ink", k: m.k | 0, h: Math.max(0, Math.min(12, m.h | 0)),
          w: m.w === 0 && m.p.length === 2 ? 0 : Math.max(1, Math.min(44, m.w | 0)), p: m.p.map(Math.round) };
        this.T.ink.push(m);
      }
      this.cast(m.c ? { t: "ink", c: m.c } : m, id); this.keepInk();
    }
  }
  // 沒電、進電梯、手機睡著時連線不會馬上斷。超過 20 秒沒聲音就當斷線，別讓整桌等他
  quiet() {
    const now = Date.now(); let ch = false; this.heard ??= new Map;
    for (const w of this.ctx.getWebSockets()) { const id = w.deserializeAttachment()?.id, p = id && this.T.P(id); if (!p?.on || p.off) continue; const at = this.heard.get(w); if (!at) this.heard.set(w, now); else if (now - at > 20000) { this.T.lost(id); ch = true; } }
    for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment()?.fan) { const at = this.heard.get(w); if (!at) this.heard.set(w, now); else if (now - at > 30000) try { w.close(4000, "quiet"); } catch {} }
    if (ch) this.changed();
  }
  webSocketClose(w) {
    // 回覆關閉握手，手機才能立即收到 close 並重連。
    if (w.readyState === 2) w.close();
    this.left(w);
  }
  webSocketError(w) { this.left(w); }
  left(w) { const t = w.deserializeAttachment(), id = t?.id; this.rate?.delete(w); this.heard?.delete(w); if ((t?.tv || t?.fan) && this.T) { try { w.serializeAttachment({}); } catch {} this.changed(); return; } if (!id || !this.T || this.socks(id).some(o => o !== w && o.readyState === 1)) return; this.T.lost(id); this.changed(); }
  // 散場：存收據、累計每個人的戰績
  record(S) {
    const ps = S.players.filter(p => !p.bot && p.rounds > 0); if (!ps.length || !S.rcp) return;
    const id = S.rcp.id, now = Date.now(), data = JSON.stringify({ id, at: now, started: S.at, players: S.players.map(p => ({ name: p.name, av: p.av, dry: !!p.dry, sips: p.sips, owe: p.owe || 0, wins: p.wins, rounds: p.rounds })), cnt: S.cnt, aw: S.rcp.aw, cups: S.rcp.cups, q: S.rcp.q }), DB = this.env.DB;
    // 先把這一刻的數字抄下來存好，再慢慢寫進資料庫。沒寫成功會留著，之後再補
    const bill = JSON.parse(JSON.stringify({ id, started: S.at, now, data, ps: ps.map(p => ({ id: p.id, rounds: p.rounds, wins: p.wins, sips: Math.max(0, p.sips - (p.owe || 0)), b: p.b })) }));
    this.ctx.storage.put("bill:" + id, bill); this.ctx.waitUntil(this.flush());
  }
  // 一次只跑一個。同一晚結好幾次帳也只補多出來的部分，寫兩次結果一樣
  flush() { return this.busy = (this.busy || Promise.resolve()).then(() => this.write()); }
  async write() {
    const DB = this.env.DB, L = await this.ctx.storage.list({ prefix: "bill:" });
    for (const [key, B] of L) {
      let ok = false;
      for (let n = 0; n < 4 && !ok; n++) try {
        const rows = await DB.batch(B.ps.map(p => DB.prepare("SELECT best FROM players WHERE id=?").bind(p.id)));
        await DB.batch([DB.prepare("INSERT OR REPLACE INTO nights (id,started,ended,data) VALUES (?,?,?,?)").bind(B.id, B.started, B.now, B.data), ...B.ps.flatMap((p, i) => {
          const b = JSON.parse(rows[i].results[0]?.best || "{}"); for (const k in p.b) b[k] = b[k] === undefined ? p.b[k] : k === "react" ? Math.min(b[k], p.b[k]) : Math.max(b[k], p.b[k]);
          const more = c => `${c}=${c}+MAX(0,?-COALESCE((SELECT ${c} FROM night_players WHERE night=? AND player=?),0))`;
          return [DB.prepare(`UPDATE players SET ${more("rounds")},${more("wins")},${more("sips")},nights=nights+(NOT EXISTS(SELECT 1 FROM night_players WHERE night=? AND player=?)),best=?,seen=? WHERE id=?`).bind(p.rounds, B.id, p.id, p.wins, B.id, p.id, p.sips, B.id, p.id, B.id, p.id, JSON.stringify(b), B.now, p.id),
            DB.prepare("INSERT OR REPLACE INTO night_players (night,player,ended,rounds,wins,sips) VALUES (?,?,?,?,?,?)").bind(B.id, p.id, B.now, p.rounds, p.wins, p.sips)];
        })]); ok = true;
      } catch (e) { console.error("record", n, e.stack); await new Promise(r => setTimeout(r, 700 * 2 ** n)); }
      if (!ok) { this.again = Date.now() + 60000; if (this.T) this.plan(); return false; }
      // 寫的時候又結了一次帳：那份比較新，留著下一輪寫
      const cur = await this.ctx.storage.get(key); if (cur?.now === B.now) await this.ctx.storage.delete(key);
    }
    return true;
  }
}
