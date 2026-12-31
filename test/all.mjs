// 跑 test/ 裡的每一支，新加的檔案會自動算進來。balance 是調平衡用的報表，不算測試
import { spawn } from "node:child_process"; import fs from "node:fs";
const dir = new URL("./", import.meta.url), SKIP = ["all.mjs", "balance.mjs"], ARG = { "gun.mjs": ["4"], "chaos.mjs": ["20"], "second.mjs": ["sheep", "tug", "fib", "mine", "sumo", "never"] };
// css.mjs 等新測試自動納入。混合測試預設只跑 Node 部分。
if(process.env.HT_NODE_ONLY) SKIP.push(..."access again audit2ui bigscreen endingsui firstpaint idle lawdock names profile read roles safeui second sound study watch".split(" ").map(k=>k+".mjs"));
const L = fs.readdirSync(dir).filter(f => f.endsWith(".mjs") && !SKIP.includes(f)).sort(), bad = []; let n = 0;
// 開頭常有亂數種子，沒有它就重現不了，所以頭尾和每一行失敗都留
const brief = o => { const L = o.trim().split("\n"); return L.filter((t, i) => i < 3 || i >= L.length - 12 || /失敗|SEED|種子|Error/.test(t)).slice(0, 50).join("\n"); };
const one = f => new Promise(r => { const t = Date.now(), c = spawn(process.execPath, ["--no-warnings", ...(f === "duel2.mjs" ? ["--expose-gc"] : []), new URL(f, dir).pathname, ...(ARG[f] || [])]); let o = ""; c.stdout.on("data", d => o += d); c.stderr.on("data", d => o += d); c.on("error", e => o += e.message); c.on("close", (k, signal) => { n++; if (k !== 0) { if (signal) o += "\n中止 " + signal; bad.push(f); console.log(`✗ ${f}\n${brief(o)}`); } else console.log(`ok ${f} ${((Date.now() - t) / 1000).toFixed(1)}s`); r(); }); });
const go = async () => { while (L.length) await one(L.shift()); }; if (process.env.HT_SERIAL || process.env.HT_NODE_ONLY) await go(); else await Promise.all([go(), go()]);
console.log(bad.length ? `${bad.length} 支沒過：${bad.join("、")}` : `${n} 支測試全部通過`); process.exit(bad.length ? 1 : 0);
