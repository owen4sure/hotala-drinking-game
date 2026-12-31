// 亂數聚會：隨機有人加入、斷線、回來、離席、換房主、強制翻開，檢查每款遊戲不會爆掉也不會卡死。
const R = "../shared/";
const {Table,freshState}=await import(R+"engine.js"); const {GAMES}=await import(R+"games.js"); const {Live}=await import(R+"live.js");
const seed = +process.env.SEED || Math.floor(Math.random()*2147483647) || 1;
console.log("種子",seed);
let state=seed;
const rand=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return state>>>0;};
Math.random=()=>rand()/4294967296;
crypto.getRandomValues=a=>{for(let i=0;i<a.length;i++)a[i]=rand();return a;};
let clock=1e12; Date.now=()=>clock; let loop=null; globalThis.setInterval=f=>{loop=f;return 1}; globalThis.clearInterval=()=>{loop=null};
const rnd=n=>Math.floor(Math.random()*n), pick=a=>a[rnd(a.length)];
const issues={}; const note=(k,m)=>{
  if(!issues[k]) console.log("首次異常",k,m);
  (issues[k]??={n:0,ex:m}).n++;
};
const hint={ready:["go"],set:["light"],talk:["tovote"],out:["more"],show:["more"]};
function bad(o){
  if(typeof o==="number"&&!Number.isFinite(o))return "!";
  if(o&&typeof o==="object")for(const k in o){
    const z=bad(o[k]);
    if(z)return "."+k+z;
  }
  return null;
}
const counts={frames:0,join:0,drop:0,bye:0,lost:0,return:0,open:0,invalid:0};
const ITER=+process.argv[2]||60;
for(const k in GAMES)for(let it=0;it<ITER;it++){
  if(!it) console.log(k, ITER);
  const T=new Table(freshState("room"),{onEnd(){}}); const L=new Live(T,m=>{counts.frames++;const path=bad(m);if(path)note("nan frame "+k,path);JSON.stringify(m);},()=>changed()); let nx=0, trace=[]; loop=null;
  function changed(){T.S.v++;L.sync();T.S=JSON.parse(JSON.stringify(T.S));}
  const cup=it%3===0; const n0=GAMES[k].min+rnd(pick([1,3,12-GAMES[k].min+1])); for(let i=0;i<n0;i++)T.addPlayer("p"+nx++,"n",[0,0]);
  let previous;
  const boss=()=>T.S.host; const inv=w=>{const S=T.S,g=S.g;const on=T.ids; if(on.length&&!T.on(S.host))note("host offline while others on|"+w,k); for(const p of S.players)if(p.sips<0||p.wins<0||!Number.isInteger(p.sips))note("neg|"+w,k); const z=bad(S);if(z)note("nan "+z.replace(/p\d+/g,"P")+"|"+k,w);
    // 即時遊戲的座位資料只在桌況改變時重送，世界畫面另逐幀檢查。
    const frame=JSON.stringify(S);
    if(previous!==frame) {
      for(const p of on){try{JSON.stringify(T.viewFor(p));}catch(e){note("view throw "+k+" "+e.message,w);}}
      previous=frame;
    }
    if(g&&g.ph!=="end"&&g.t&&!T.on(g.lone||g.t)&&on.length) {
      // 暫停等人及限時回合都有下一個伺服器事件，不得無限等離線者。
      const deadline=S.waitBack?.until || g.due;
      if(!Number.isFinite(deadline)||!deadline||T.dueAt()>deadline) note("turn offline "+k+" ph="+g.ph,w);
    }
    if(g&&g.ph!=="end"&&g.t&&g.ids&&!g.ids.includes(g.t))note("turn not in ids "+k,w)};
  const Tr=(w,f)=>{const op=w.split(" ")[0];if(op in counts)counts[op]++;
    trace.push(w);if(trace.length>12)trace.shift();try{f();}catch(e){note("THROW "+k+" ["+w.split(" ")[0]+"] "+e.message+" @"+(e.stack.split("\n")[1]||"").trim().slice(-60),trace.join(" > "));}inv(w);};
  Tr("lob",()=>{T.act(boss(),"lob",k);if(GAMES[k].o)T.act(boss(),"opt",rnd(GAMES[k].o.length));if(rnd(2))T.act(boss(),"side",[pick(T.ids),rnd(2)]);T.act(boss(),"start");if(cup){T.act(boss(),"cup",["new"]);T.act(boss(),"cup",["ready"]);T.act(boss(),"cup",["mode",pick(["duel","team"])]);T.act(boss(),"cup",["game",k]);T.act(boss(),"cup",["go"]);}changed();});
  if(T.S.g) Tr("invalid",()=>{
    const g=T.S.g;
    if(T.act(boss(),"next",null,g.r-1)) note("接受過期局號",k);
  });
  const coop=()=>{const g=T.S.g;if(!g)return; 
    if(g.ph==="end"||GAMES[T.S.game].free){if(g.ph==="end")clock=Math.max(clock,g.since+2000);Tr("next",()=>{T.here.forEach(i=>T.act(i,"next",null,g.r));changed();});return;}
    if(loop&&!L.pre){
      // 同時涵蓋正常幀率和慢手機。每一幀仍查廣播，桌況變動再查每席。
      const normal=it%10===0;
      for(let i=0;i<(normal?40:1)&&loop;i++){
        clock+=normal?33:100;
        Tr("loop",loop);
      }
      return;
    }
    const id=pick(T.ids); let a=null;try{a=GAMES[T.S.game].bot?.(T,g,id);}catch(e){note("bot throw "+k+" "+e.message,"");}
    if(T.S.game==="react"&&g.ph==="wait"&&rnd(6)===0)a=["slap",-1];
    if(T.S.game==="spy"&&g.ph==="word"&&g.ids.includes(id))a=["seen"];
    let who=id;if(hint[g.ph]&&rnd(3)===0){a=[hint[g.ph][0],null];if(rnd(2))who=boss();} // 單挑時房主可能在旁邊看，開始鍵還是他按
    if(a)Tr("act:"+a[0]+" "+who,()=>{if(T.act(who,a[0],a[1]??null,g.r))changed();});
    clock+=rnd(1500); if(T.dueAt()<=clock)Tr("pump",()=>{if(T.pump())changed();}); };
  for(let s=0;s<120;s++){ const x=rnd(100);
    if(x<4)Tr("join",()=>{if(T.addPlayer("p"+nx,"n",[0,0]))nx++;changed();});
    else if(x<9){const p=pick(T.S.players);if(p)Tr("drop "+p.id,()=>{T.drop(p.id);changed();});}
    else if(x<11){const p=pick(T.S.players);if(p&&T.S.players.length>1)Tr("bye "+p.id,()=>{T.drop(p.id,true);changed();});}
    else if(x<16){const p=pick(T.S.players.filter(p=>!p.on));if(p)Tr("return "+p.id,()=>{T.addPlayer(p.id,"n",[0,0]);changed();});}
    else if(x<18){const p=pick(T.S.players);if(p)Tr("lost "+p.id,()=>{T.lost(p.id);clock+=rnd(40000);if(T.pump())changed();});}
    else if(x<20&&T.S.g){const g=T.S.g;if(!GAMES[T.S.game].phones)Tr("open",()=>{const n=GAMES[T.S.game].need?.(T,g)||[];const d=n.filter(i=>i in g.v).length;if(d>0&&d<n.length)T.act(boss(),"open",null,g.r);changed();});}
    else coop();
    if(!T.S.g){ if(T.S.cup){Tr("cup",()=>{if(T.S.cup.ph==="over")T.act(boss(),"cup",["again"]);else if(T.S.cup.ph==="set")T.act(boss(),"cup",["ready"]);T.act(boss(),"cup",["go"]);changed();});}else if(T.ids.length>=GAMES[k].min&&T.on(boss()))Tr("restart",()=>{T.act(boss(),"lob",k);T.act(boss(),"start");changed();}); }
  }
  // 收尾：現在大家都不再進出，能不能自然玩到下一局
  if(T.S.g&&T.S.game===k&&T.ids.length>=2){ const r0=T.S.cnt[k]||0, start=T.S.g.r; const ended=()=>T.S.g?.ph==="end" && T.S.g.r!==start && T.S.g.void && !T.S.g.lose.length; let s=0; for(;s<6000&&!ended()&&T.S.g&&(T.S.cnt[k]||0)===r0;s++){coop(); if((!loop||L.pre)&&s%20===19){const d=T.dueAt();if(d<Infinity)clock=Math.max(clock,d);Tr("pump",()=>{if(T.pump())changed();});}} if(!ended()&&T.S.g&&T.ids.length&&(T.S.cnt[k]||0)===r0)/* 收尾時斷線的人可能全部逾時離席，沒人就不算卡住 */note(`STUCK ${k} ph=${T.S.g.ph}`,JSON.stringify({on:T.ids,g:T.S.g}).slice(0,500)); }
  L.stop();
}
console.log(counts);
for(const k of Object.keys(issues).sort())console.log(issues[k].n,k,"\n     ",issues[k].ex);
console.log(Object.keys(issues).length?"亂數聚會有問題":"亂數聚會全部通過"); process.exit(Object.keys(issues).length?1:0);
