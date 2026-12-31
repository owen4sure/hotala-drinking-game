import assert from "node:assert/strict";
import {Table} from "../../shared/engine.js";
import {Live} from "../../shared/live.js";
import {GAMES,runHint,badSpy} from "../../shared/games.js";

// 讓模擬桌的第一手走真人入口，保留原本的出手時機。
function human(T,id,fn) {
  const p=T.P(id), bot=p.bot;
  if (!bot) return fn();
  delete p.bot;
  try { return fn(); } finally { p.bot=bot; }
}
export class SimTable extends Table {
  act(id,a,x,r) {
    const send=()=>super.act(id,a,x,r);
    if (this.S.game==="brow" && ["start","pick","hit"].includes(a)) return human(this,id,send);
    if (!this.S.idleUntil || !this.P(id)?.bot || (this.bw?.[id]?.a?.[0]!==a && !["spin","task","pass","said","vote","stand","score"].includes(a))) return send();
    return human(this,id,send);
  }
}
export function move(T,id=T.ids[0],live) {
  const {game:k,g}=T.S, d=GAMES[k];
  if(g.ph==="ready") T.act(T.S.host,"go",null,g.r);
  if(g.ph==="count") d.tick(T,g);
  assert.equal(g.ph,"play",k);
  return human(T,id,()=>{
    if(d.score){
      if(k==="run") runHint(T,g,id,{course:g.seed,tap:0,d:[0]});
      else {
        (T.hint ||= {})[id]=[g.seed,1];
        T.act(id,"score",1,g.r);
        assert(id in g.v,k);
      }
    } else {
      const L=live || new Live(T,()=>{},()=>{});
      if(!live){ L.schedule=()=>{}; L.sync(); }
      try {
        const w=L.w;
        if(k==="tug") w.t=w.beats[0];
        const m=k==="sumo"?{k:"d",a:1,p:1}:k==="tug"?{k:"h",n:0,s:2}:
          k==="snake"?{k:"i",a:1,u:true}:{k:"i",x:1,y:0};
        L.msg(id,{...m,r:g.r,rd:w.rd});
        assert(L.played.has(id),k+" "+id);
      } finally { if(!live) L.stop(); }
    }
    assert(!T.S.idleUntil,k);
    return true;
  });
}

// 沒有電腦決策的階段，照目前座位可見的選項送一手。
export function firstPlay(T,advance){
  const {game:k,g,idleUntil}=T.S;
  if(!idleUntil || !g || T.S.waitBack) return;
  const send=(id,a,x)=>human(T,id,()=>T.act(id,a,x,g.r));
  if(k==="run" && g.ph==="play") return move(T);
  if(k==="king" && g.ph==="king") return send(g.t,"task",0);
  if(k==="bottle" && g.ph==="ready") return send(g.from,"spin");
  if(k==="bomb" && g.ph==="run"){ advance(1000);return send(g.t,"pass"); }
  if(k==="brow" && g.ph==="play"){ advance(1000);return send(g.refs[0],"hit"); }
  if(k==="spy" && g.ph==="talk"){
    const id=g.od[0], word=T.viewFor(id).g.word;
    const line=["下班經過市場看得到","朋友很喜歡","週末常會用","有點貴","很涼爽"].find(s=>!badSpy(word,s));
    assert(line,"缺少不破題的描述");
    return send(id,"said",line);
  }
  if(k==="stroke" && g.ph==="word") {
    for(const id of T.ids) send(id,"seen");
  }
  if(k==="stroke" && g.ph==="draw") return send(g.t,"ink",[[0,9,20,20,300,300]]);
  if(k==="chain" && g.ph==="draw") return send(T.ids[0],"ink",[[0,9,20,20,300,300]]);
  if(k==="chain" && g.ph==="write") return send(T.ids[0],"text","大象放風箏");
  if(k==="draw" && g.ph==="draw"){
    T.ink=[{w:9,p:[20,20,300,300]}];
    return send(T.next(g.t),"guess",0);
  }
}
