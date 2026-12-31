// 只解析本站使用的平面選擇器，保留媒體條件與行號。
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
const root=new URL("../",import.meta.url);
const read=f=>readFileSync(new URL(f,root),"utf8");
const files=["index.html",...["js","shared"].flatMap(d=>readdirSync(new URL(d+"/",root)).filter(f=>f.endsWith(".js")).map(f=>d+"/"+f))];
const refs=new Map();
for(const f of files) for(const name of new Set(read(f).match(/[\w-]+/g))) {
  if(!refs.has(name)) refs.set(name,[]);
  refs.get(name).push(f);
}
const css=read("css/app.css").replace(/\/\*[^]*?\*\//g,s=>s.replace(/[^\n]/g," ")).replace(/"[^"\n]*"|'[^'\n]*'/g,s=>"x".repeat(s.length));
const stack=[], names=new Map(), rules=new Map(), overrides=[], scoped=new Map();
let line=1;
for(const [part,raw,brace] of css.matchAll(/([^{}]*)([{}])/g)){
  line+=raw.split("\n").length-1;
  const s=raw.trim();
  if(brace==="{"){
    stack.push({s,line});
    continue;
  }
  const rule=stack.pop();
  assert(rule,"多出右括號 "+line);
  if(rule.s.startsWith("@") || stack.some(q=>q.s.includes("keyframes"))) continue;
  const media=stack.map(q=>q.s).join(" ");
  for(const m of rule.s.matchAll(/\.([a-zA-Z_][\w-]*)/g)){
    const name=m[1];
    if(!names.has(name)) names.set(name,rule.line);
    if(!media) scoped.delete(name);
    else if(names.get(name)===rule.line) scoped.set(name,media);
  }
  for(const sel of rule.s.replace(/\([^()]*\)/g,v=>v.replaceAll(",","|")).split(",")){
    const key=media+" "+sel.trim();
    if(!rules.has(key)) rules.set(key,new Map());
    const props=rules.get(key);
    for(const q of s.split(";")){
      const i=q.indexOf(":"); if(i<1) continue;
      const prop=q.slice(0,i).trim(), value=q.slice(i+1).trim(), old=props.get(prop);
      if(old && old.line!==rule.line && old.value!==value) overrides.push([old.line,rule.line,key,prop,old.value,value]);
      props.set(prop,{line:rule.line,value});
    }
  }
}
assert.equal(stack.length,0);
const unknown=[...names.keys()].filter(n=>!refs.has(n));
if(process.argv.includes("--audit")){
  console.log("未直接引用",unknown.join(" "));
  console.log("僅有條件樣式", [...scoped.keys()].join(" "));
  for(const [n,i] of names) if(refs.get(n)?.filter(f=>f.startsWith("js/")).length>1 && rules.has(" ."+n)) console.log("共用",i,n,refs.get(n).join());
  for(const o of overrides) console.log(...o);
}
console.log(names.size,"類別",rules.size,"選擇器",overrides.length,"跨規則覆寫");
// 動態類名、舊手機相容性測試與另批維護的畫面。
const dynamic="n4 n5 f-vs f-arcade f-wit f-party f-talk k0 k1 k2 k-dodge cup1 cup2 cup3 side0 side1 side2 gate-in gate-post fib92";
const legacy="qd bwd bn bgd spb";
const separate="gosi gos gosf gosa gosb gosn ash gosw gosl sgn sgd sgm sgs sgc sgf sgu sgb sgp sgo sgx sgt sgk sgi sgw sgq sgy sge sgh sgz ltr mailStep signWinner mailTime letterPick mailReveal";
const exceptions=new Set([dynamic,legacy,separate].join(" ").split(" "));
// 舊版浮層樣式仍在，單頁結算不可再掛上去。
assert.equal(refs.has("quickBill"),false);
assert.deepEqual(css.split("\n").filter(line=>line.includes(".quickBill")),[
  "#app .quickBill{position:fixed;inset:var(--st) var(--sr) var(--sb) var(--sl);z-index:12}"
]);
assert.deepEqual(unknown.filter(n=>!exceptions.has(n)),["quickBill"],"查無類名，請確認動態組字或刪除");
for(const n of ["finishCall","joinTeam","gateDue","bottleDue","readyDock","riskLine"]) {
  assert(names.has(n) && !scoped.has(n),n+" 缺少通用樣式");
}
for(const n of ["finishCall","joinTeam","gateDue","bottleDue"]) {
  assert.equal(refs.get(n)?.length,1,n+" 被不同模組共用");
}
for(const [key,p] of rules) {
  if(/\.(gateDue|bottleDue|lastCall)\b/.test(key)) assert(!p.has("inset") && !["absolute","fixed"].includes(p.get("position")?.value),key);
}
assert(!rules.has(" .go"),"操作列不可套用到其他按鈕");
const tokens=new Map();
for(const word of css.split(/[^\w-]+/)) tokens.set(word,(tokens.get(word)||0)+1);
for(const [,name] of css.matchAll(/@keyframes\s+([\w-]+)/g)){
  assert(tokens.get(name)>1,name+" 動畫沒有引用");
}
// 新的定位或顯示方式衝突要先確認用途。
const intent=new Set([" .ipal"," #app .books[data-more]:after"," html:not(.tvon) #app>.net"]);
for(const [a,b,key,prop] of overrides) {
  if(prop==="position" || prop==="display") assert(intent.has(key),key+" "+prop+" 重複於 "+a+"、"+b);
}

assert.equal(rules.get(" #app .voteMeal .pk.players:not(.two) .playerName").get("white-space").value,"normal","投票姓名要能換行");
