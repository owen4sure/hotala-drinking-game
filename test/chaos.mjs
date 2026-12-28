// 亂數聚會：隨機有人加入、斷線、回來、離席、換房主、強制翻開，檢查每款遊戲不會爆掉也不會卡死。
const R = "../shared/";
const {Table,freshState,PLANS}=await import(R+"engine.js"); const {GAMES}=await import(R+"games.js"); const A=await import(R+"arena.js"),N=await import(R+"snake.js");const {Live}=await import(R+"live.js");
let clock=1e12; Date.now=()=>clock; let loop=null; globalThis.setInterval=f=>{loop=f;return 1}; globalThis.clearInterval=()=>{loop=null};
const rnd=n=>Math.floor(Math.random()*n), pick=a=>a[rnd(a.length)];
const issues={}; const note=(k,m)=>{(issues[k]??={n:0,ex:m}).n++;};
const hint={ready:["go"],set:["light"],talk:["tovote"],out:["more"],show:["more"]};
function bad(o,p=""){ if(typeof o==="number"&&!Number.isFinite(o))return p; if(o&&typeof o==="object")for(const k in o){const z=bad(o[k],p+"."+k);if(z)return z;} return null;}
const ITER=+process.argv[2]||60;
for(const k in GAMES)for(let it=0;it<ITER;it++){
  const T=new Table(freshState("room"),{onEnd(){}}); const L=new Live(T,()=>{},()=>changed()); let nx=0, trace=[]; loop=null;
  function changed(){T.S.v++;L.sync();T.S=JSON.parse(JSON.stringify(T.S));}
  const cup=it%3===0; const n0=GAMES[k].min+rnd(pick([1,3,12-GAMES[k].min+1])); for(let i=0;i<n0;i++)T.addPlayer("p"+nx++,"n",[0,0]);
  const boss=()=>T.S.host; const inv=w=>{const S=T.S,g=S.g;const on=T.ids; if(on.length&&!T.on(S.host))note("host offline while others on|"+w,k); for(const p of S.players)if(p.sips<0||p.wins<0||!Number.isInteger(p.sips))note("neg|"+w,k); const z=bad(S);if(z)note("nan "+z.replace(/p\d+/g,"P")+"|"+k,w);
    for(const p of on){try{JSON.stringify(T.viewFor(p));}catch(e){note("view throw "+k+" "+e.message,w);}}
    if(g&&g.ph!=="end"&&g.t&&!T.on(g.lone||g.t)&&on.length&&!((T.S.game==="brow"||T.S.game==="spy"&&g.ph==="guess")&&g.due))note("turn offline "+k+" ph="+g.ph,w); if(g&&g.ph!=="end"&&g.t&&g.ids&&!g.ids.includes(g.t))note("turn not in ids "+k,w)};
  const Tr=(w,f)=>{trace.push(w);if(trace.length>12)trace.shift();try{f();}catch(e){note("THROW "+k+" ["+w.split(" ")[0]+"] "+e.message+" @"+(e.stack.split("\n")[1]||"").trim().slice(-60),trace.join(" > "));}inv(w);};
  Tr("lob",()=>{T.act(boss(),"lob",k);if(GAMES[k].o)T.act(boss(),"opt",rnd(GAMES[k].o.length));if(rnd(2))T.act(boss(),"side",[pick(T.ids),rnd(2)]);T.act(boss(),"start");if(cup){T.act(boss(),"cup",["new"]);T.act(boss(),"cup",["ready"]);T.act(boss(),"cup",["mode",pick(["duel","team"])]);T.act(boss(),"cup",["game",k]);T.act(boss(),"cup",["go"]);}changed();});
  const coop=()=>{const g=T.S.g;if(!g)return; 
    if(g.ph==="end"||GAMES[T.S.game].free){Tr("next",()=>{T.here.forEach(i=>T.act(i,"next",null,g.r));changed();});return;}
    if(loop&&!L.pre){for(let i=0;i<40&&loop;i++){clock+=33;Tr("loop",()=>loop());}return;}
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
  if(T.S.g&&T.S.game===k&&T.ids.length>=2){ const r0=T.S.cnt[k]||0; let s=0; for(;s<6000&&T.S.g&&(T.S.cnt[k]||0)===r0;s++){coop(); if(T.S.g?.ph==="end")clock+=100; /* 結算要停滿兩秒才能續戰 */ if((!loop||L.pre)&&s%20===19){const d=T.dueAt();if(d<Infinity)clock=Math.max(clock,d);Tr("pump",()=>{if(T.pump())changed();});}} if(T.S.g&&T.ids.length&&(T.S.cnt[k]||0)===r0)/* 收尾時斷線的人可能全部逾時離席，沒人就不算卡住 */note(`STUCK ${k} ph=${T.S.g.ph}`,JSON.stringify({on:T.ids,g:T.S.g}).slice(0,500)); }
  L.stop();
}
for(const k of Object.keys(issues).sort())console.log(issues[k].n,k,"\n     ",issues[k].ex);
console.log(Object.keys(issues).length?"亂數聚會有問題":"亂數聚會全部通過"); process.exit(Object.keys(issues).length?1:0);
