// 有網路就拿最新的，沒網路才用上次存的。一支手機輪流玩在沒訊號的地方也能開。
const C = "hotala-36";
// 第一次來就把整套遊戲存好，之後沒訊號也能玩
const FILES = ["./", "css/app.css", "js/app.js", "js/arcade.js", "js/backdrop.js", "js/mini.js", "js/art.js", "js/audio.js", "js/host.js", "js/fx.js", "js/gunart.js", "js/gunview.js", "js/tankview.js", "js/dodgeview.js", "js/splashview.js", "js/raceview.js", "js/rushview.js", "js/tugview.js", "shared/tug.js", "js/shoutview.js", "js/hauntview.js", "js/quipview.js", "shared/haunt.js", "shared/quip.js", "shared/bank-quip.js", "shared/bank-quiz.js", "shared/shout.js", "js/floorview.js", "js/bangview.js", "js/icons.js", "js/models.js", "js/net.js", "js/person.js", "js/play.js", "js/podium.js", "js/keep.js", "js/word.js", "js/sip.js", "js/slideview.js", "js/stage.js", "js/sync.js", "shared/arena.js", "shared/award.js", "shared/bank-talk.js", "shared/bank-words.js", "shared/bank-fib.js", "shared/bank-word2.js", "shared/bank-paint.js", "shared/bank-num.js", "js/far.js", "js/sneakview.js", "shared/sneak.js", "shared/content.js", "shared/engine.js", "shared/games.js", "shared/mini.js", "shared/gun.js", "shared/tank.js", "shared/dodge.js", "shared/splash.js", "shared/race2.js", "shared/rush.js", "shared/floor.js", "shared/bang.js", "shared/live.js", "shared/look.js", "shared/seat.js", "shared/slide.js", "shared/snake.js", "shared/sumo.js", "shared/tag.js", "vendor/preact.js", "vendor/qrcode.js", "vendor/three.js", "manifest.webmanifest", "icons/icon-192.png"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => Promise.all(FILES.map(f => fetch(f, { cache: "no-cache" }).then(r => r.ok && c.put(f, r)).catch(() => {}))))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("hotala-") && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url), font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== "GET" || (u.origin !== location.origin && !font)) return;
  // 每次都跟伺服器確認是不是最新，避免更新後新舊檔案混在一起
  const net = () => fetch(e.request, font || e.request.mode === "navigate" ? {} : { cache: "no-cache" }).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); } return r; });
  e.respondWith(font && u.hostname === "fonts.gstatic.com" ? caches.match(e.request).then(r => r || net()) : net().catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
