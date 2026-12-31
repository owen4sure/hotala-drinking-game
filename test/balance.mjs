// 四個角色互打，看勝率是不是接近。勝負看瓶蓋，跟真的比賽一樣。用法：node test/balance.mjs [場數]
import { newWorld, step, botThink, FK, FIGHTERS, MAPS } from "../shared/arena.js";
const N = +process.argv[2] || 1000, dt = 1 / 30;
let turn = 0; const only = process.argv[3]; // 第二個參數可以只測某一張地圖
export const play = fs => { const w = newWorld(fs.map((f, i) => ({ id: "p" + i, f })), 0, only ?? turn++ % MAPS.length); while (w.left > 0) { for (const id in w.b) botThink(w, id, dt); step(w, dt); w.ev = []; } return Object.values(w.b); };
export const duel = (a, b, n) => { let s = 0; for (let i = 0; i < n; i++) { const r = play(i % 2 ? [a, b] : [b, a]), x = r.find(p => p.f === a), y = r.find(p => p.f === b); s += x.cap > y.cap ? 1 : x.cap === y.cap ? .5 : 0; } return s / n; };
export const ffa = n => { const t = Object.fromEntries(FK.map(f => [f, { cap: 0, ko: 0, last: 0, win: 0 }])); for (let i = 0; i < n; i++) { const o = [...FK].sort(() => Math.random() - .5), r = play(o), m = Math.max(...r.map(p => p.cap)), l = Math.min(...r.map(p => p.cap)); r.forEach(p => { const f = t[p.f]; f.cap += p.cap / n; f.ko += p.ko / n; if (p.cap === m) f.win += 1 / n; if (p.cap === l) f.last += 1 / n; }); } return t; };
if (process.argv[1].endsWith("balance.mjs") && only!=="styles") {
  const p = v => (v * 100).toFixed(0) + "%", t = ffa(N); let bad = 0;
  for (const a of FK) for (const b of FK) if (a < b) { const v = duel(a, b, N / 2); if (v < .35 || v > .65) bad++; console.log("單挑", FIGHTERS[a].n, "對", FIGHTERS[b].n, p(v)); }
  for (const f of FK) { if (t[f].last < .17 || t[f].last > .36) bad++; console.log("四人混戰", FIGHTERS[f].n, "平均瓶蓋", t[f].cap.toFixed(1), "擊倒", t[f].ko.toFixed(1), "第一", p(t[f].win), "墊底", p(t[f].last)); }
  console.log(bad ? `有 ${bad} 項差太多` : "平衡"); process.exit(bad ? 1 : 0);
}

// nice node test/balance.mjs 300 styles。四種操作各跑指定局數。
if (process.argv[1].endsWith("balance.mjs") && only==="styles") {
  const { matchResult }=await import("../shared/games.js");
  const { fire, setInput }=await import("../shared/arena.js");
  const { Table, freshState }=await import("../shared/engine.js");
  const table=new Table(freshState("room")); table.S.game="brawl"; table.S.g={}; table.P=id=>({id});
  let seed=9637;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pct=x=>(100*x).toFixed(2)+"%";
  for(const n of [2,3,4,6,10]) {
    const last=[0,0,0,0];
    let tie=0,time=0,wins=0;
    for(let round=0;round<N;round++) for(let style=0;style<4;style++) {
      const list=Array.from({length:n},(_,i)=>({id:"p"+i,f:FK[Math.floor(Math.random()*4)]}));
      const w=newWorld(list,false,round%3), rows=Object.values(w.b), p=rows[round%n];
      for(let tick=0;w.left>0;tick++) {
        for(const b of rows) {
          if(b!==p) botThink(w,b.id,dt,.5);
          else if(style===0) botThink(w,b.id,dt,.86);
          else if(tick%11===0 && style!==2) {
            if(style===1) {
              const a=Math.random()*Math.PI*2;
              setInput(w,b.id,Math.cos(a),Math.sin(a));
            }
            fire(w,b.id,null);
          }
        }
        step(w,dt); w.ev.length=0;
      }
      rows.idle=style===2?[p.id]:[];
      const result=matchResult(table,{},rows,true);
      if(result.lose.includes(p.id)) last[style]++;
      if(!result.lose.length) tie++;
      if(style===0) for(const o of rows) if(p!==o && (p.cap>o.cap || p.cap===o.cap && p.ko>o.ko)) wins+=1/(n-1);
      time+=w.t;
    }
    console.log(n,4*N,last.map(v=>pct(v/N)),(time/(4*N)).toFixed(2),pct(tie/(4*N)),pct(wins/N));
  }
}
