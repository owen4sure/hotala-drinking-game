// 找這台電腦上的測試用瀏覽器。沒有就略過，不算失敗。
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { existsSync } from "node:fs";
const home = homedir(), need = createRequire(import.meta.url);
let kit; for (const at of ["playwright", home + "/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"]) { try { kit = need(at); break; } catch {} }
export const bin = [process.env.CHROME_BIN, home + "/Library/Caches/ms-playwright/chromium_headless_shell-1223/chrome-headless-shell-mac-arm64/chrome-headless-shell"].find(f => f && existsSync(f));
if (!kit || !bin) { console.log("略過：這台沒有測試用瀏覽器"); process.exit(0); }
export const { chromium } = kit;
