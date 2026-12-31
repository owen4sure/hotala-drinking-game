// 踩空：掉下去或被人擋住，都一直看得到自己
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const s=readFileSync(new URL("../js/floorview.js",import.meta.url),"utf8");
assert.match(s,/fall\*\(mine\?\.4:\.9\)/); assert.match(s,/fall\*\*2\*\(mine\?\.4:1\)/);
assert.match(s,/\(a\.id===me\)-\(b\.id===me\)/);
console.log("PASS 踩空一直看得到自己");
