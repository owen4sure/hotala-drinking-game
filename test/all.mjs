// 跑 test/ 裡的每一支，新加的檔案會自動算進來。balance 是調平衡用的報表，不算測試
import { spawn } from "node:child_process"; import fs from "node:fs";
const dir = new URL("./", import.meta.url), SKIP = ["all.mjs", "balance.mjs"], ARG = { "gun.mjs": ["4"], "chaos.mjs": ["20"] };
const L = fs.readdirSync(dir).filter(f => f.endsWith(".mjs") && !SKIP.includes(f)).sort(), bad = []; let n = 0;
const one = f => new Promise(r => { const t = Date.now(), c = spawn(process.execPath, ["--no-warnings", new URL(f, dir).pathname, ...(ARG[f] || [])]); let o = ""; c.stdout.on("data", d => o += d); c.stderr.on("data", d => o += d); c.on("close", k => { n++; if (k) { bad.push(f); console.log(`✗ ${f}\n${o.trim().split("\n").slice(-12).join("\n")}`); } else console.log(`ok ${f} ${((Date.now() - t) / 1000).toFixed(1)}s`); r(); }); });
const go = async () => { while (L.length) await one(L.shift()); }; await Promise.all([go(), go()]);
console.log(bad.length ? `${bad.length} 支沒過：${bad.join("、")}` : `${n} 支測試全部通過`); process.exit(bad.length ? 1 : 0);
