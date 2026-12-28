// 每版一次存齊。開著的桌沿用原版，新開的頁面才換版。
const C = "hotala-89";
const FILES = ["./", "css/app.css", "js/app.js", "js/entry.js", "js/flat.js", "js/arcade.js", "js/seen.js", "js/law.js", "js/zap.js", "js/backdrop.js", "js/type.js", "js/mini.js", "js/art.js", "js/audio.js", "js/host.js", "js/fx.js", "js/gunart.js", "js/gunview.js", "js/tankview.js", "js/dodgeview.js", "js/splashview.js", "js/raceview.js", "js/rushview.js", "js/tugview.js", "shared/tug.js", "js/shoutview.js", "js/hauntview.js", "js/raidview.js", "js/quipview.js", "js/spyview.js", "js/reactview.js", "js/bombview.js", "js/mineview.js", "js/shrimpview.js", "js/kingview.js", "js/voteview.js", "js/talkview.js", "js/sheepview.js", "shared/react.js", "js/gossipview.js", "js/soupview.js", "js/signview.js", "js/ink.js", "shared/sign.js", "shared/bank-sign.js", "js/browview.js", "shared/brow.js", "shared/bank-brow.js", "shared/haunt.js", "shared/raid.js", "shared/quip.js", "shared/votes.js", "shared/talk.js", "shared/sheep.js", "shared/bank-vote.js", "shared/bank-quip.js", "shared/gossip.js", "shared/soup.js", "shared/bank-gossip.js", "shared/bank-soup.js", "shared/bank-quiz.js", "shared/shout.js", "js/floorview.js", "js/bangview.js", "js/icons.js", "js/models.js", "js/net.js", "js/person.js", "js/play.js", "js/podium.js", "js/keep.js", "js/word.js", "js/sip.js", "js/slideview.js", "js/stage.js", "js/sync.js", "shared/arena.js", "shared/award.js", "shared/bank-talk.js", "shared/bank-words.js", "shared/bank-fib.js", "shared/bank-word2.js", "shared/bank-paint.js", "shared/bank-num.js", "js/far.js", "js/sneakview.js", "shared/sneak.js", "shared/content.js", "shared/engine.js", "shared/games.js", "shared/mini.js", "shared/together.js", "shared/gun.js", "shared/tank.js", "shared/dodge.js", "shared/splash.js", "shared/race2.js", "shared/rush.js", "shared/floor.js", "shared/bang.js", "shared/live.js", "shared/look.js", "shared/seat.js", "shared/slide.js", "shared/snake.js", "shared/sumo.js", "shared/tag.js", "vendor/preact.js", "vendor/qrcode.js", "vendor/three.js", "manifest.webmanifest", "icons/icon-192.png"];
const base = self.registration.scope, bundle = /^hotala-\d+$/;
self.addEventListener("install", e => e.waitUntil((async () => {
  // 首頁最後才存，有首頁就是整包齊的；沒有代表上次抓到一半，重來
  if ((await caches.keys()).includes(C)) { if (await (await caches.open(C)).match("./")) return; await caches.delete(C); }
  const html = await fetch(base, { cache: "reload" });
  if (!html.ok) throw Error("首頁下載失敗");
  const cache = await caches.open(C);
  // 首頁最後才放進去，避免下載途中又發布下一版
  try {
    await cache.addAll(FILES.slice(1).map(f => new Request(new URL(f, base), { cache: "reload" })));
    const latest = await fetch(new URL("sw.js", base), { cache: "no-store" });
    if (!latest.ok || !(await latest.text()).includes('const C = "' + C + '"')) throw Error("版本已變更");
    await cache.put("./", html);
  } catch (err) { await caches.delete(C); throw err; }
})()));
// 等舊分頁都關掉才會啟用
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(keys =>
  Promise.all(keys.filter(k => bundle.test(k) && +k.slice(7) < +C.slice(7)).map(k => caches.delete(k))))));

async function page() {
  const reg = self.registration;
  try {
    // 網路慢就先開手上這版，新版在背景抓完，下次打開就換
    await Promise.race([new Promise(r => setTimeout(r, 2500)), (async () => {
      await reg.update();
      const w = reg.installing;
      if (w) await new Promise(resolve => w.addEventListener("statechange", resolve, { once: true }));
    })()]);
  } catch {}
  // 舊分頁可能還開著，新版已裝好但在等啟用
  const keys = (await caches.keys()).filter(k => bundle.test(k)).sort((a, b) => +b.slice(7) - +a.slice(7));
  for (const k of keys) {
    const cache = await caches.open(k), r = await cache.match("./");
    if (!r) continue;
    // 模組的相對路徑也跟著版本走，包含晚點才載入的遊戲
    const html = (await r.text()).replace(/(href|src)="(js|css|shared|vendor)\//g, '$1="' + k + '/$2/');
    return new Response(html, { headers: { "Content-Type": "text/html;charset=utf-8" } });
  }
  return fetch(base);
}
async function file(k, f) {
  const cached = (await caches.keys()).includes(k) && await (await caches.open(k)).match(f);
  const r = cached || await fetch(new URL(f, base));
  // 不沿用原始網址，否則相對匯入會跳出版本目錄
  return new Response(r.body, { status: r.status, headers: r.headers });
}
self.addEventListener("fetch", e => {
  const q = e.request;
  if (q.method !== "GET") return;
  const u = new URL(q.url);
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith((async () => {
      const c = await caches.open("hotala-fonts"), old = await c.match(q);
      if (old && u.hostname === "fonts.gstatic.com") return old;
      const r = await fetch(q).catch(() => old || Response.error()); if (r.ok) await c.put(q, r.clone()).catch(() => {}); return r;
    })());
    return;
  }
  if (!q.url.startsWith(base)) return;
  const path = u.pathname.slice(new URL(base).pathname.length);
  if (q.mode === "navigate" && (!path || path === "index.html")) return e.respondWith(page());
  const m = /^(hotala-\d+)\/(.+)$/.exec(path);
  if (m) e.respondWith(file(m[1], m[2]));
  else if (FILES.includes(path)) e.respondWith(file(C, path));
});
