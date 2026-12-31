import { chromium, bin } from "./lib/browser.mjs";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname, resolve } from "node:path";
import assert from "node:assert/strict";
import { Table, freshState } from "../shared/engine.js";
import { cast } from "../shared/look.js";
import { freePort } from "./lib/port.mjs";
const PORT = await freePort();

function snapshot(player, state) {
  const table = new Table(freshState("room"));
  table.S.code = "ABCD";
  table.addPlayer("host", "小明", cast(0));
  table.addPlayer(player || "guest", "阿文", cast(1));
  table.addPlayer("third", "阿美", cast(2));
  if (state >= 1) assert(table.act("host", "lob", "never"));
  if (state >= 2) assert(table.act("host", "start"));
  if (state >= 3) {
    for (const id of table.ids) {
      assert(table.act(id, "vote", [+(id === "third"),id === "third" ? 3 : 1], table.S.g.r));
    }
    assert.equal(table.S.g.ph, "end");
    assert.deepEqual(table.S.g.lose, ["third"]);
    assert.equal(table.P("third").sips,1);
  }
  if (state === 4) assert(table.act("host", "bill"));
  return table.viewFor(player || "tv");
}

const server = createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  const file = resolve("." + (path === "/" ? "/index.html" : path));
  const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webmanifest": "application/manifest+json" }[extname(file)];
  if (!type || !file.startsWith(resolve(".") + "/")) return res.writeHead(404).end();
  try { res.setHeader("content-type", type); res.end(readFileSync(file)); }
  catch { res.writeHead(404).end(); }
});
const browser = await chromium.launch({ executablePath: bin, args: ["--mute-audio", "--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost"] });
try {
  await new Promise(ok => server.listen(PORT, "localhost", ok));
  const origin = `http://localhost:${PORT}`;
  for (const [role, hash, width, height] of [["tv", "tv/", 844, 390], ["fan", "fan/", 375, 553], ["hi", "", 390, 760]]) {
    for (let state = 0; state < 5; state++) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
      const errors = [], roles = [];
      page.on("pageerror", e => errors.push(e.stack));
      await page.addInitScript(() => localStorage.setItem("ht.mute", "1"));
      await page.route("https://**", route => route.abort());
      await page.routeWebSocket(`ws://localhost:${PORT}/ws**`, socket => {
        socket.onMessage(data => {
          const m = JSON.parse(data);
          if (!["hi", "tv", "fan"].includes(m.t)) return;
          roles.push(m.t);
          socket.send(JSON.stringify({ t: "s", now: Date.now(), S: snapshot(m.id, state) }));
        });
      });
      await page.goto(origin + "/?api=" + origin + "&guest=阿文#" + hash + "ABCD");
      try {
        await page.waitForFunction(expected => {
          const s = window.App?.sess?.S, body = document.querySelector("#app")?.innerText.trim();
          return s?.code === "ABCD" && (s.rcp ? 4 : s.g?.ph === "end" ? 3 : s.g ? 2 : s.lob ? 1 : 0) === expected &&
            body && !body.includes("找位子中");
        }, state, { timeout: 6000 });
        await page.waitForTimeout(350);
        assert.deepEqual(roles, [role]);
        assert.doesNotMatch(await page.locator("#app").innerText(), /找位子中|^\s*$/);
        assert.deepEqual(errors, []);
        console.log("PASS", role, ["未選", "說明", "進行", "結算", "散桌"][state]);
      } catch (e) { console.error(role, state, errors, (await page.locator("body").innerText()).slice(0, 150)); throw e; }
      finally { await page.close(); }
    }
  }
} finally { await browser.close(); server.close(); }
