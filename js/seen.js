import { html, useEffect, useState } from "../vendor/preact.js";
import { GAMES, miniTeams, miniText, battleValue, teamEdge, tieBy, runTie, runMarks } from "../shared/games.js";
import { teamName } from "../shared/engine.js";
import { OOPS } from "../shared/react.js";
import { slideScores } from "../shared/slide.js";
import { TRAY_LIMIT } from "../shared/mini.js";

const unit=k=>GAMES[k]?.unit || ({snake:"節",brawl:"瓶蓋",tag:"次",floor:"次",seat:"次",tug:"分力",shout:"道"}[k] || "分");
// 同分時靠哪一項分出高下，場上和結算寫同一句。
export const tieWord=by=>({off:"同層數，比誰疊得準",falls:"同距離，比摔倒次數",good:"同距離同摔數，比好跳次數",cm:"只差幾公分，比誰跑得遠",
  m:"同分，比連點下數",beat:"同分同下數，比誰先敲最後一拍"})[by] || "";
const rounding=n=>Number(n.toFixed(3));
const groups=g=>g.B?.length?[g.A,g.B]:g.nt || Object.values(g.tms||{}).includes(2)?
  Array.from({length:g.nt||3},(_,i)=>Object.keys(g.tms).filter(id=>g.tms[id]===i)):[];
// live：場上那行對自己人說話，不用拿隊名反推輸贏。
export function gunTitle(size,goal,left,scores) {
  if (size<10) return "先到"+goal+"分";
  const hi=Math.max(...scores);
  if (left>15) return hi>=goal ? "滿25秒比高分" : "25秒後搶"+goal+"分";
  if (hi+1>=goal && scores.indexOf(hi)!==scores.lastIndexOf(hi)) return "下一分決勝";
  return "達"+goal+"分且領先";
}
export function gunGap(scores,mine) {
  const gap=scores[mine]-Math.max(...scores.filter((_,i)=>i!==mine));
  return gap ? (gap>0?"你們領先 ":"你們落後 ")+Math.abs(gap)+" 分" : "平手";
}
function gapLine(c,g,score,live) {
  const k=c.S.game, mine=live?groups(g).findIndex(l=>l.includes(c.me)):-1;
  if (k==="seat" && Number.isInteger(score.winner) && !score.forfeit)
    return teamName(c.S,score.winner)+"贏了";
  let a=k==="race2" && score.sums ? score.sums.map(n=>-n) : score.avg || score.sc;
  if(!a?.length || !a.every(Number.isFinite)) return "";
  if(k==="shout" && !score.avg) a=a.map((n,i)=>n/(i?g.B:g.A).length);
  const low=Math.min(...a), high=Math.max(...a);
  if(k==="gun" && mine>=0) return gunGap(a,mine);
  const e=["stack","run","tug"].includes(k) && score.edge;
  if(e && a[e.lose]===low && a.indexOf(low)!==a.lastIndexOf(low)) return (mine===e.lose?"你們輸，":mine>=0 && a.length===2?"你們贏，":teamName(c.S,e.lose)+"輸，")+tieWord(e.by);
  if(low===high && k==="race2" && Number.isInteger(score.front)) return mine<0 ? teamName(c.S,1-score.front)+"輸，同分但沒搶到第一" :
    mine===score.front ? "你們贏，同分但先到終點" : "你們輸，同分但對方先到終點";
  if(k==="race2" && mine>=0 && c.g.ph==="play"){
    const gap=a[mine]-a[1-mine];
    return gap?(gap>0?"你們贏 ":"你們輸 ")+Math.abs(gap)+" 名":"兩隊同分";
  }
  if(low===high) return a.length===2?"兩隊平手":"三隊平手";
  if(k==="dodge" && mine>=0) {
    const gap=a[mine]-Math.max(...a.filter((_,i)=>i!==mine));
    return gap ? (gap>0?"你們贏 ":"你們輸 ")+Math.abs(gap)+" 分" : "你們並列第一";
  }
  const i=a.indexOf(low);
  if(a.lastIndexOf(low)!==i) return "並列墊底，免喝";
  const d=rounding(Math.min(...a.filter(v=>v>low))-low);
  const label=k==="tray" && score.seconds?"秒":unit(k);
  const how=k==="race2"?"名次合計多":k==="floor"?"多踩空":k==="tag"?"多被炸":score.avg || k==="shout"?"平均差":"差";
  const win=mine>=0 && mine!==i && a.length===2;
  return (win?"你們贏，":mine===i?"你們輸，":teamName(c.S,i)+"輸，")+(win?how.replace("多","少"):how)+" "+(d||"不到 0.001")+" "+(k==="race2"?"名":label);
}
// 快照已有當格成績，補位不算個人名次。
export function liveScores(k,g,m) {
  if(!m.b) return m.standing;
  const teams=groups(g);
  if(teams.length && ["gun","tank","dodge","floor","splash"].includes(k) && m.sc) return m.sc;
  const rows=[];
  for(const q of m.b){
    if(g.cpu?.[q[0]])continue;
    const value=k==="seat"?m.sits?.[q[0]]:k==="tag"?-q[8]:k==="floor"?-q[19]:k==="splash"?m.sc?.[q[10]]:q[8];
    if(!Number.isFinite(value))return m.standing;
    rows.push([q[0],value,k==="brawl"?q[23]:0]);
  }
  if(!teams.length)return rows;
  return totals(teams,rows);
}
function totals(teams,rows){
  const points=Object.fromEntries(rows);
  return teams.map(l=>l.reduce((n,id)=>n+(points[id]||0),0));
}
export function status(c,api,live) {
  const {g,me,S}=c, k=S.game, teams=groups(g);
  const a=api?.current, score=live ?? (k==="race2"?null:a?.standing);
  if (k==="tank" && score?.length) {
    const side=teams.findIndex(l=>l.includes(me));
    const points=teams.length ? score : score.map(q=>q[1]);
    const own=teams.length ? points[side] : score.find(q=>q[0]===me)?.[1];
    if (!Number.isFinite(own)) return "";
    const gap=Math.max(...points)-own;
    return (gap && own===Math.min(...points) ? "目前你要喝" : "安全")+"　"+(gap ? "離第一差 "+gap+" 分" : "目前第一");
  }
  if (k==="snake" && score?.length) {
    const side=teams.findIndex(l=>l.includes(me));
    if (side>=0) {
      const d=score[side]-score[1-side];
      return !d ? "平手，同長不喝" : (d>0?"領先 ":"落後 ")+Math.abs(d)+" 節";
    }
    const mine=score.find(q=>q[0]===me);
    if (!mine || score.length<2) return "";
    const other=score.filter(q=>q!==mine).map(q=>q[1]), d=mine[1]-Math.min(...other);
    if (!d && Math.max(...other)===mine[1]) return "全桌同長";
    // 點名正在追的人和目前會喝的人，並列多人時不點名。
    const only=n=>{ const l=score.filter(q=>q!==mine && q[1]===n); return c.raw && l.length===1 ? c.raw(l[0][0]) : ""; };
    const low=Math.min(...other), high=Math.max(...other);
    if (d<=0) {
      const need=high===low ? -d : 1-d, foe=high===low ? "" : only(low);
      return (d?"墊底":"並列最短")+"　再吃 "+need+" 節"+(foe?"贏過"+foe:"")+"就不用喝";
    }
    const ahead=other.filter(n=>n>mine[1]), next=ahead.length ? Math.min(...ahead) : high, foe=only(next), gap=Math.abs(next-mine[1]);
    const chase=!foe ? "" : !gap ? "和"+foe+"同長" : (ahead.length?"差":"領先")+foe+" "+gap+" 節";
    const tail=only(low);
    return "第 "+(1+ahead.length)+" 名"+(chase?"　"+chase:"")+(chase && other.length===1 ? "" : "　比墊底"+(tail?"的"+tail:"")+"多 "+d+" 節");
  }
  if(k==="seat" && !teams.length && score?.length){
    const own=score.find(q=>q[0]===me);
    if(own) return own[1]>0?"第一輪已坐到，這局安全":"第一輪沒坐到的人喝一口";
  }
  let rows;
  if (k==="seat" && teams.length===2) return "場上只剩自己隊就贏";
  const marks={falls:{},good:{},cm:{},off:{}};
  if(GAMES[k].score) {
    const pts={}, held={};
    for(const id of g.ids) {
      const own=id===me?a?.G?.score?.():undefined;
      const d=id===me ? a?.G?.position?.() : a?.pos?.[id]?.d;
      pts[id]=k==="run" ? (d?.[5]===0 ? 0 : d?.[0]) : g.v?.[id] ?? own ?? d?.[0];
      if (k==="run") { const q=runMarks(d?.[5]===0 ? null : d); for (const f in q) marks[f][id]=q[f]; }
      if (k==="stack") marks.off[id]=g.off?.[id] ?? a?.G?.crooked?.(id) ?? 0;
      if(!Number.isFinite(pts[id])) return k==="rush"?"一關一分":"等大家出手";
      if(k==="tray") {
        // 別人的進度晚到。還有酒的都推算到收盤，才不會每支手機都說自己撐比較久。
        const cups=Math.floor(pts[id]/10000), rest=id in (g.v||{}) || !cups ? 0 : TRAY_LIMIT*100-pts[id]%10000;
        const sum=g.held?.[id] ?? (id===me && !(id in (g.v||{})) ? a?.G?.held?.() : d?.length===6 ? Math.floor(d[1]/65536) : 0);
        held[id]=sum ? sum+cups*rest : 0;
        pts[id]+=rest;
      }
    }
    // 有人的手機沒回報合計，全桌就不比合計。
    if(k==="tray" && !g.ids.every(id=>held[id])) for(const id of g.ids) held[id]=0;
    if(teams.length && !(k==="rush" && S.cup?.mode==="duel")) {
      const sums=miniTeams(k,teams,pts), tie=teamEdge(k,teams,sums.sc || sums.avg,marks), gap=gapLine(c,g,{...sums,edge:tie?.edge},true);
      return k==="run"?sums.sc.map((n,i)=>teamName(S,i)+" "+n).join("　")+"　"+gap:gap;
    }
    rows=g.ids.map(id=>[id,pts[id],k==="tray" ? held[id] : k==="run" ? runTie(marks.falls[id],marks.good[id],marks.cm[id]) : k==="stack" ? -marks.off[id] : -(g.times?.[id]??(k==="rush"?33000:0))]);
  } else if(k==="slide") {
    const tab=slideScores(g);
    if (tab.some(r=>r.idle)) return "等大家出手";
    rows=tab.map(r=>[r.id,r.n]);
    if(teams.length) return gapLine(c,g,miniTeams(k,teams,Object.fromEntries(rows)),true);
  } else if(k==="react") {
    const live=g.ph==="wait" || g.ph==="hit";
    rows=g.ids.map(id=>[id,(g.pt[id]||0)-(live?g.fault?.[id]||0:0)*OOPS,-(g.ms?.[id]||0)]);
  } else if(teams.length) {
    if(!score) return "";
    return gapLine(c,g,k==="tug"?{avg:score,edge:score.edge}:{sc:score},true);
  } else rows=score;
  if(!rows?.length) return "";
  const mine=rows.find(q=>q[0]===me);
  if(!mine || rows.length<2) return "";
  const cmp=(a,b)=>b[1]-a[1] || (b[2]||0)-(a[2]||0);
  const rank=k==="race2"?-mine[1]:rows.filter(q=>cmp(q,mine)<0).length+1;
  const last=!rows.some(q=>cmp(q,mine)>0);
  const tied=rows.filter(q=>q!==mine && !cmp(q,mine));
  if(k==="race2")return !last?"暫時不用喝":tied.length?"並列墊底":"目前墊底";
  const title=(tied.length?"並列第 ":"第 ")+rank+" 名　";
  if(k==="floor"){
    const next=Math.min(...rows.filter(q=>q!==mine).map(q=>q[1]));
    if(!last || rows.every(q=>q[1]===mine[1])) return "目前不用喝";
    return "目前你喝，再少摔 "+(next-mine[1]+1)+" 次";
  }
  if(last && rows.every(q=>!cmp(q,mine))) return "目前同分";
  if(k==="splash") {
    if (!last) return "目前不用喝　"+title.trim();
    if (!tied.length) return "目前你喝";
    const names=tied.map(q=>c.raw ? c.raw(q[0]) : q[0]).join("、");
    return (names.length<=19 ? "你和"+names : "你們 "+(tied.length+1)+" 人")+"並列墊底，各喝一口";
  }
  if(k==="run") {
    const rest=rows.filter(q=>q!==mine).sort(cmp);
    const tail=rest[rest.length-1], diff=mine[1]-tail[1];
    if(last && tied.length) return title+"並列墊底";
    if(!diff) {
      const by=tieBy(k,marks,me,tail[0]), n=Math.abs((marks[by]?.[me] || 0)-(marks[by]?.[tail[0]] || 0));
      if (by==="good") return title+(last?"墊底，好跳少 ":"安全，好跳多 ")+n+" 次";
      if (by==="cm") return title+(last?"墊底，只差 ":"安全，只多 ")+n+" 公分";
      return title+(last?"墊底，多摔 ":"安全，少摔 ")+n+" 次";
    }
    return title+(last?"墊底，落後 "+(-diff):"比墊底多 "+diff)+" 公尺";
  }
  // 同層的人就在旁邊時，寫出現在比的是哪一項。
  if(k==="stack" && !tied.length && rows.some(q=>q!==mine && q[1]===mine[1]) &&
    (!last || Math.min(...rows.filter(q=>q!==mine).map(q=>q[1]))===mine[1])) return title+(last?"目前墊底　":"暫時不用喝　")+tieWord("off");
  if(k==="roach" && !last) {
    const low=Math.min(...rows.map(q=>q[1])), tail=rows.filter(q=>q[1]===low);
    return title+c.raw(tail[0][0])+(tail.length>1?"等 "+tail.length+" 人":"")+"墊底，差 "+(mine[1]-low)+" 分";
  }
  if(!last) return title+"暫時不用喝";
  if(tied.length && ["gun","dodge"].includes(k)) {
    const other=tied[0][0];
    return title+"和"+(c.raw ? c.raw(other) : other)+(tied.length>1 ? "等"+tied.length+"人" : "")+"同分墊底";
  }
  if(tied.length) return title+(k==="snake"?"並列最短":"並列墊底");
  const next=Math.min(...rows.filter(q=>q!==mine).map(q=>q[1]));
  let chase="再 "+(next-mine[1]+1)+" "+unit(k)+" 脫離墊底";
  if(k==="gun") chase="再放倒 "+(next-mine[1])+" 人追平";
  if(k==="tray") {
    const gap=Math.floor(next/10000)-Math.floor(mine[1]/10000);
    chase=gap?"少 "+gap+" 杯":next===mine[1]?"逐杯總時間較短":"同杯數，撐得較短";
  }
  if(["tag","seat","race2","shout"].includes(k)) chase="";
  return title+"目前墊底"+(chase?"　"+chase:"");
}

export function Risk({c,api}) {
  const [line,set]=useState("");
  useEffect(()=>{
    if(!api) return;
    const k=c.S.game;
    if(k==="seat") {
      let phase="";
      return c.sess.on("w",m=>{
        if (m.k!=="seat" || m.pre) return;
        const key=m.r+"/"+m.p+"/"+!!m.pause+"/"+m.sits?.[c.me];
        if (phase===key) return;
        phase=key;
        const now=api.current.c;
        if (m.pause) {
          const lost=m.e.filter(v=>v[0]==="lose").map(v=>v[1]);
          if (!lost.length) return set("");
          const drink=m.r===1 && !now.g.A && m.s.some(s=>s[4]);
          const people=lost.filter(i=>!now.P(i)?.bot);
          const dry=people.every(i=>now.P(i)?.dry);
          const who=people.length===lost.length?"":people.map(now.nm).join("、");
          const penalty=!people.length?"電腦代喝":who+(people.length>1?"各":"")+"喝一口"+(dry?"飲料":"");
          return set(lost.map(now.nm).join("、")+" 沒坐到"+(drink?"，"+penalty:""));
        }
        const mine=m.b.find(b=>b[0]===now.me);
        set(!mine || mine[6]?"觀戰中":m.p==="go"?"先卡位，音樂停才搶":mine[14]?"這輪晉級了":"先坐下才算");
      });
    }
    if(k==="race2")return c.sess.on("raceRank",rows=>{
      const teams=groups(api.current.c.g);
      set(status(api.current.c,api,teams.length?totals(teams,rows):rows));
    });
    if(k==="brawl" || k==="snake" || k==="dodge" || k==="tug") {
      let last;
      const a=api.current;
      a.risk=score=>{
        if(a.c.g.ph!=="play") return;
        const key=k==="dodge" ? score.join(",") : score;
        if(key===last || k==="tug" && last && last[0]===score[0] && last[1]===score[1] &&
          last.edge?.by===score.edge?.by && last.edge?.win===score.edge?.win) return;
        last=key; set(status(a.c,api,score));
      };
      return ()=>{ delete a.risk; };
    }
    if(k==="gun") return;
    if(["tank","floor","tag","splash"].includes(k)){
      let last;
      return c.sess.on("w",m=>{
        if(m.k!==k || m.pre)return;
        if(m.finishR!=null){ if(k==="tag" && m.verdict?.cancelled) set(""); return; }
        const now=api.current.c, score=liveScores(k,now.g,m);
        if(!score)return;
        const line=status(now,api,score);
        if(line!==last){last=line;set(line);}
      });
    }
    const refresh=()=>set(status(api.current.c,api));
    const timer=setInterval(refresh,k==="rush"?1150:200);
    refresh();
    return ()=>clearInterval(timer);
  },[api]);
  const sides=groups(c.g),team=sides.findIndex(l=>l.includes(c.me));
  if(c.S.game==="snake" && team<0 && !line) return null;
  if(c.g.ph==="count" && c.S.game!=="snake" && c.duo?.length) {
    const ids=c.duo, cols=Math.ceil(ids.length/(ids.length>5?2:1));
    return html`<div class="riskLine starters" style=${"--cols:"+cols}>
      ${team>=0 && html`<b class=${"side"+team}>${teamName(c.S,team)}</b>`}
      <div>${ids.map(id=>{
        const t=sides.findIndex(l=>l.includes(id));
        return html`<span key=${id} class=${t<0?"":("side"+t)} data-self=${id===c.me}>${c.P(id).name}</span>`;
      })}</div>
    </div>`;
  }
  if(c.S.game==="race2" && team>=0 && c.g.ph==="play")return html`<div class="riskLine"><span>${line}</span></div>`;
  if(c.S.game==="gun") return html`<div class="riskLine gunStatus">
    ${team>=0 && html`<b class=${"side"+team}>${teamName(c.S,team)}</b>`}
    <span ref=${el=>{api.current.gap=el;}}/><strong ref=${el=>{api.current.notice=el;}}/></div>`;
  if(c.S.game==="rush" && c.me in c.g.v) return html`<div class="riskLine">
    ${team>=0 && html`<b class=${"side"+team}>你是${teamName(c.S,team)}</b>`}
    ${team>=0 && !c.S.only?"比隊平均，同分免喝":"同分先完成的贏"}</div>`;
  if(c.S.game==="run" && team>=0) return html`<div class="riskLine runTeams">
    <div><b class=${"side"+team}>你是${teamName(c.S,team)}</b> ${line}</div>
    <div>隊友　${sides[team].filter(i=>i!==c.me).map(c.raw).join("、")}</div></div>`;
  if(c.S.game==="splash" && team>=0) return html`<div class="riskLine"><b class=${"side"+team}>你是${teamName(c.S,team)}</b><span>${line}　${line==="兩隊平手"?"同分免喝":GAMES.splash.teamRule}</span></div>`;
  if(c.S.game==="seat") return html`<div class="riskLine seatLine">${team>=0 && html`<b class=${"side"+team}>${teamName(c.S,team)}</b>`}<span>${line}</span></div>`;
  return html`<div class="riskLine">${team>=0 && html`<b class=${"side"+team}>你是${teamName(c.S,team)}</b>`}<span>${api?line:status(c)}</span></div>`;
}
export function places(k,g,ids) {
  const first=new Map();
  return ids.map((id,i)=>{
    const key=rankKey(k,g,id);
    if(!first.has(key)) first.set(key,i+1);
    return first.get(key);
  });
}
export function teamScores(k,g) {
  const values=g.display || g.sums || g.avg || g.sc || g.pt;
  if(!Array.isArray(values)) return [];
  if(k==="tray" && g.display && g.avg && !g.forfeit && new Set(values).size<new Set(g.avg).size)
    return g.avg.map(n=>rounding(n)+(g.seconds?" 秒":" 杯"));
  return values.map(v=>typeof v!=="number"?v:["floor","tag"].includes(k)?-v+" 次":
    rounding(v)+(g.sums?"":k==="brow"?" 題":" "+unit(k)));
}
export function rankKey(k,g,id) {
  if(k==="shout") return g.tab?.[id]?.[1] ?? id;
  const r=Array.isArray(g.tab)?g.tab.find(q=>q.id===id):null;
  if(r?.idle || g.idle?.[id] || g.noJump?.[id] || g.inactive?.includes(id) || GAMES[k]?.score && g.v && !(id in g.v)) return "idle";
  const n=g.top?.find(q=>q[0]===id)?.[1] ?? g.taps?.[id] ?? (k==="splash" ? r?.k : r?battleValue(k,r):undefined);
  const held=k==="tray" && g.ids?.every(i=>g.held?.[i] || g.idle?.[i] || !(i in (g.v||{})));
  const extra=k==="react"?g.ms?.[id]:k==="rush"?(g.times?.[id]??33000):k==="run"?!g.scoreTie && runTie(g.falls?.[id],g.good?.[id],g.cm?.[id]):k==="stack"?g.off?.[id]:k==="tug"&&g.rows?g.rows.find(q=>q[0]===id)?.slice(2).join("/"):held?g.held?.[id]:k==="brawl"?r?.ko:0;
  return n==null?id:n+"/"+(extra||0);
}
// 只用這一局已公開的結果解釋原因。
export function reason(c,g,why="") {
  const k=c.S.game;
  if (g.cancelled) return k==="tag"?"全桌停下六秒":"全桌零瓶蓋、零擊倒";
  if (k==="snake" && g.A && !g.void && !g.forfeit && !g.idleLoss && g.sc?.length===2) {
    const i=groups(g).findIndex(l=>l.includes(c.me));
    if (i>=0) return (g.sc[0]===g.sc[1] ? "" : teamName(c.S,i))+status(c,null,g.sc);
  }
  if (k==="slide" && g.A && !c.S.only && !g.void && !g.forfeit && !g.idleLoss && !g.teamTie) return GAMES.slide.teamRule+(g.botLast ? "，電腦代喝" : "");
  if (k==="splash" && g.A && !g.void && !g.forfeit && !g.idleLoss && !g.teamTie) return GAMES.splash.teamRule+(g.botLast ? "，電腦代喝" : "");
  if (k==="nine" && !g.void && g.lose?.length) return g.forfeit?"中途離席加喝一口，其他人照張數喝":"猜錯那疊有幾張，就喝幾口";
  if (k==="roach" && g.botLast && !g.void && g.avg?.length && gapLine(c,g,g)) return gapLine(c,g,g)+"，你安全";
  if (g.botLast && !g.void) return "電腦代喝，你安全";
  if (k==="timer" && g.idleLoss==="idle" && !g.void) return "沒按停就墊底，其他人免喝";
  if(g.idleLoss && !g.void) return g.idleLoss==="left"?"離席或沒出手，排最後":"沒出手就墊底，其他人免喝";
  if (GAMES[k]?.f==="arcade" && k!=="timer" && !g.early && (!g.void || g.scoreTie)) {
    const detail=arcadeReason(c,g);
    if (detail) return detail;
  }
  const n=g.lose?.length || 0;
  if (g.forfeit) return "中途離席，這局判輸";
  if (g.ex?.length && !n) return "中途加入或斷線，這局不罰";
  if (g.void==="few") return "留下來的人不夠開局";
  if (g.void==="idle") return "整桌都沒出手";
  if (g.same && k==="far") return "大家猜了同一個數字";
  if (g.void===true) {
    if (k==="timer") return g.tab?.some(r=>r[1])?"大家離目標一樣遠":"沒人及時按停";
    if (k==="far") return Object.keys(g.no || {}).length?"大家的誤差一樣大":"沒人答題";
    if (g.noPlay) return "沒人留下有效成績";
    return "大家成績一樣，沒分出輸贏";
  }
  if (g.teamTie) return "兩隊成績相同";
  if (k==="liar" && g.timeout) return "輪到喊的人沒在時間內出手";
  if (k==="know") return g.allWrong?"大家都猜錯，換主角喝":!n?"大家都猜中了":g.miss?.length?"猜錯和沒猜的人都算輸":"沒猜中主角的答案";
  if (k==="likely" && !g.totals) return "大家一起指的結果，以現場為準";
  if (k==="likely") {
    const tie=g.first || g.chosen?.length>1;
    const vote=tie ? g.first?"同票，"+c.nm(g.first)+"抽中免喝":"同票，沒人抽籤" : "得到最多票";
    return vote+(g.miss?.length?"，沒投也喝":"");
  }
  if (k==="minor" && g.miss?.length===n && n) return "大家選同一邊，沒選的人喝";
  if (k==="minor") return (g.tie?"兩邊同票，抽籤決定":"這邊人比較少")+(g.miss?.length?"，沒選也喝":"");
  if (k==="never") {
    const miss=g.miss?.length || 0;
    const reason=!n?"大家都猜對了":miss===n?"沒答的人喝":miss?"沒答和猜得最遠的都喝":n>1?"這幾位猜得一樣遠":"猜的人數差最多";
    return g.cn+" 人做過，"+reason;
  }
  if (k==="mine") return (g.log?.some(e=>e[4])?"沒選由系統抽瓶，":"")+(n?"踩雷出局，每人一口":"全桌都避開了");
  if (k==="shrimp") return Object.values(g.bets||{}).includes(null)?"沒押或押到最後一名":n?"押到最後一名":"大家都避開最後一名";
  if (k==="raid") return !g.hp?"合力打倒魔王":g.idle?.length?"這局沒出手":(g.hearts?"五回合沒打倒":"愛心用完了")+"，出力最少";
  if (k==="haunt") return !n?"大家離鬼一樣遠":g.ev?.got?.length?"被鬼追上了":"十題後離鬼最近";
  if (k==="brow" && g.coop) return "合力猜對 "+g.pt[0]+" 題，"+(n?"還沒到六題":"挑戰成功");
  if (k==="brow" && n && g.A && g.pt && why!=="未開始或離席" && [g.A,g.B].some(t=>t.length===n && t.every(i=>g.lose.includes(i)))) {
    const gap=Math.abs(g.pt[0]-g.pt[1]);
    if (gap) return "只猜對 "+Math.min(...g.pt)+" 題，比對手少 "+gap+" 題";
    if (g.errors) return "同樣猜對 "+g.pt[0]+" 題，跳過加犯規多 "+Math.abs(g.errors[0]-g.errors[1])+" 次";
  }
  if (k==="tug" && g.quit) return "有一隊中途離席";
  if ((g.A && !(k==="tug" && g.rows)) || (k==="gun" && g.nt)) return why;
  if (g.idleLoss || g.inactive?.length || (Array.isArray(g.tab) && g.tab.some(r=>r.idle))) {
    const idle={timer:"沒按停或晚了三秒以上",far:"沒填答案",slide:"沒推酒杯",race2:"沒操駕",gate:"整局沒選",bowl:"沒選留著或再擲",react:"整局沒拍"}[k] || "沒出手";
    return idle+"，這局排最後";
  }
  if (k==="race2" && g.tab?.some(r=>!r.time)) return "時間到還沒送達，比誰跑得遠";
  if (k==="tray" && g.top?.length>1) {
    const a=g.top[g.top.length-1][1], b=g.top[g.top.length-2][1];
    if (a===b && n===1 && g.held) return "杯數和時間相同，比每杯撐的時間總和";
    if (Math.floor(a/10000)===Math.floor(b/10000) && a!==b) return "剩一樣多杯，撐得比較短";
    why="剩下的杯子最少";
  }
  if (n>1 && (GAMES[k].battle || GAMES[k].score || ["bowl","gate","far","react","timer","slide","draw","tug"].includes(k))) return "幾個人成績相同，並列最後";
  return why;
}

function arcadeReason(c,g) {
  const k=c.S.game, id=g.bottom?.[0]??g.lose?.[0];
  if(g.forfeit) return "中途離席，判負";
  if(g.sums && !g.teamTie) return gapLine(c,g,g);
  if(g.scoreTie) return "全桌同分";
  if(g.teamTie) return g.avg?"兩隊平均相同":"兩隊合計相同";
  if(groups(g).length && k!=="react") return gapLine(c,g,g,k==="dodge" && !c.sess?.screen);
  if(!id) return "";
  if(k==="slide" && g.bottom?.length>1 && !g.idleLoss) {
    const low=g.tab?.find(r=>r.id===id)?.n, who=g.bottom.map(p=>p===c.me && !c.local ? "你" : c.raw(p));
    if(Number.isFinite(low)) return low+" 分並列墊底："+who.join("、")+(g.lose?.length && g.bottom.some(p=>c.P(p)?.bot)?"，電腦代喝自己的份":"");
  }
  if(k==="seat" && g.tab?.some(r=>r.id===id && r.rd===1 && r.sits===0)) return "第一輪沒坐到";
  if(g.inactive?.includes(id) || g.noJump?.[id] || g.idle?.[id]) return k==="run"?"沒起跳":"未出手";
  const n=g.top?.find(q=>q[0]===id)?.[1];
  if(Number.isFinite(n)) {
    const tied=g.top.filter(q=>q[1]===n).length>1;
    const next=tied && g.top.filter(q=>q[1]===n && q[0]!==id).pop();
    const tie=tied && (["run","stack"].includes(k) ? tieWord(tieBy(k,g,id,next[0])) : ({react:"總反應較慢",rush:"完成較慢",tray:"逐杯總時間較短"})[k]);
    return miniText(k,g,{id,n})+(tie && (g.bottom||g.lose)?.length===1?"，"+tie:"墊底");
  }
  const r=Array.isArray(g.tab)?g.tab.find(q=>q.id===id):null;
  if(k==="shout" && g.tab?.[id]) return "漏單 "+g.tab[id][1]+" 次";
  if(!r) return "";
  if(r.idle) return k==="race2"?"沒操駕":"未出手";
  if(k==="brawl" && g.tab.some(q=>q.cap===r.cap && q.ko>r.ko)) return "瓶蓋一樣多，擊倒次數較少";
  if(k==="race2") return r.time?"最後到站":"跑得最少";
  if(k==="seat") return r.rd===99?(g.A?"守住勝局":"搶到最後一張"):"第 "+r.rd+" 輪淘汰";
  if(k==="tag" || k==="floor") return (k==="tag"?"被炸":"踩空")+r.misses+" 次";
  const value=battleValue(k,r);
  return Number.isFinite(value)?value+" "+unit(k)+"墊底":"";
}
export function noLoss(c,g,fallback) {
  if(g.cancelled || g.void==="idle") return "這局不算，沒人喝";
  if(g.teamTie || g.scoreTie || g.win==="tie") return "平手，沒人喝";
  if(g.void) return "這局不算，沒人喝";
  return botVerdict(c,g) || (g.winner!=null && g.winner>=0 ? teamName(c.S,g.winner)+"贏了，沒人喝" : fallback || "這局沒人喝");
}
export function verdictTitle(c,g) {
  if(g.cancelled) return noLoss(c,g);
  const ids=g.lose||[];
  const team=groups(g).findIndex(l=>l.length===ids.length && ids.every(id=>l.includes(id)));
  const who=team>=0 && ids.length>1 ?teamName(c.S,team):ids.map(c.raw).join("、");
  const dry=ids.length && ids.every(i=>c.P(i)?.dry);
  if (c.S.game==="snake" && !c.sess?.screen && ids.length===1 && ids[0]===c.me)
    return "你喝一口"+(dry?"飲料":"");
  if(ids.length) return who+(ids.length>1?"各":"")+"喝一口"+(dry?"飲料":"");
  if(g.botLast) return botVerdict(c,g);
  return noLoss(c,g);
}
function FinishFace({c,id}) {
  // 牌子停留期間固定同一張肖像。
  const [src]=useState(()=>c.pic((c.P(id) || c.g?.cpu?.[id])?.av));
  return src ? html`<img alt=${c.raw(id)} src=${src}/>` : null;
}
export function Finish({c}) {
  if(c.S.game==="race2" && !c.final.cancelled)return null;
  const g=c.final, losers=g.cancelled?[]:g.lose?.length?g.lose:g.bottom||[];
  const personal=!c.local && !c.sess?.screen && !c.sess?.fan && !c.S.bench?.includes(c.me) && (!c.S.only || c.S.only.includes(c.me));
  const lost=personal && !g.cancelled && g.lose?.includes(c.me);
  const won=personal && !g.void && !g.cancelled && (g.best || g.podiumWins)?.includes(c.me);
  const bots=g.botLast && !g.void;
  const why=c.S.game==="slide" && g.A && !c.S.only && !g.idleLoss && !g.forfeit && !g.teamTie ? GAMES.slide.teamRule : bots ? arcadeReason(c,g) : reason(c,g);
  let title=bots && why && losers.length===1 ? c.raw(losers[0])+"墊底" : verdictTitle(c,g);
  if (c.S.game==="seat" && lost && !g.A && !g.idleLoss && !g.forfeit && g.lose.length===1) {
    const winner=g.tab?.find(r=>r.rd===99);
    if (winner) title=c.raw(winner.id)+"坐到最後一張";
  }
  const headline=lost ? c.P(c.me)?.dry ? "你喝一口飲料" : "你喝一口" : won ? "你贏了" : "你安全";
  return html`<div class="finishCall" role="status">
    <span class=${lost || !personal && g.lose?.length ? "lastSign" : "lastSign safe"}>
      ${personal && html`<strong>${headline}</strong>`}
      ${losers.length>0 && html`<span class="lastFaces">${losers.map(id=>html`<${FinishFace} key=${id} c=${c} id=${id}/>`)}</span>`}
      <b class=${title.length>24?"many":""}>${title}${bots ? "，電腦代喝":""}</b>
      ${why && why!==title && html`<small>${why}</small>`}
      <i aria-hidden="true"></i>
    </span>
  </div>`;
}

// 每局只解碼一次，無 WebGL 時沿用大廳的個人肖像。
export function portraits(c) {
  const faces = new Map();
  function get(id) {
    if (!faces.has(id)) {
      const img = new Image();
      faces.set(id, null);
      img.onload = () => {
        if (!faces.has(id)) return;
        const tile = document.createElement("canvas");
        tile.width = tile.height = 176;
        tile.getContext("2d").drawImage(img, 0, 0, 176, 176);
        faces.set(id, tile);
      };
      img.src = c.pic(c.outfit?.(id) || c.P(id)?.av);
    }
    return faces.get(id);
  }
  get.clear = () => {
    for (const tile of faces.values()) if (tile) tile.width = 0;
    faces.clear();
  };
  return get;
}

// 只留本機這一局看過的事件，換手機或漏收時不補猜。
const moments = new WeakMap();
export function remember(c, text) {
  const { sess, g, me, S } = c;
  let r = moments.get(sess);
  if (!r || r.seed !== g.seed || r.kind !== S.game) {
    r = { seed:g.seed, kind:S.game, by:new Map() };
    moments.set(sess, r);
  }
  r.by.set(me, text);
}

export function ownMoment(c) {
  const r = moments.get(c.sess);
  return r?.kind === c.S.game && r.seed === c.g.seed ? r.by.get(c.me) : "";
}

export function replayLine(c) {
  const { sess, g, S, me } = c;
  if (g.void || !Array.isArray(g.lose) || !g.lose.length) return "";
  if (["dodge","splash","gun","sumo","floor","tag","seat","snake","brawl","tank"].includes(S.game)) {
    if (g.A || g.nt || g.forfeit) return "";
    const ids=c.local ? g.lose : g.lose.includes(me) ? [me] : [];
    return ids.map(id=>{
      const row=g.tab?.find(q=>q.id===id);
      if (!row) return "";
      const who=c.local ? c.raw(id) : "你";
      if (row.idle || g.inactive?.includes(id)) return who+"沒操作，墊底。";
      if (S.game==="seat") {
        if (row.rd==null) return who+"沒搶到板凳 "+row.misses+" 次，墊底。";
        return who+(row.rd===99?"搶到最後一張。":"第 "+row.rd+" 輪淘汰。");
      }
      const unit={floor:"踩空",tag:"被炸"}[S.game];
      const value=unit ? row.misses : S.game==="brawl" ? row.cap : S.game==="gun" ? row.k : row.pt ?? row.score ?? row.n ?? row.k;
      if (!Number.isFinite(value)) return "";
      const score=unit ? unit+" "+value+" 次" : " "+value+(S.game==="snake" ? " 節" : S.game==="brawl" ? " 瓶蓋" : " 分");
      return who+score+"，"+(g.lose.length>1 ? "並列" : "")+"墊底。";
    }).join(" ");
  }
  if (S.game!=="timer" && moments.get(sess)?.kind !== S.game) return "";
  const r = moments.get(sess), ids = c.local ? g.lose : g.lose.includes(me) ? [me] : [];
  const lines = [];
  for (const id of ids) {
    const row = g.tab?.find(q => q?.id === id);
    let text = r && r.seed === g.seed && r.kind === S.game && r.by.get(id);
    if (S.game === "timer") {
      const entry = g.tab?.find(q => q[0] === id);
      if (entry && Number.isFinite(entry[1])) {
        const d = entry[1] - (entry[3] || g.goal);
        text = (g.rs > 1 ? "第 " + ((g.rd || 0)+1) + " 回合" : "") + (!entry[1] ? "沒按停" : !d ? "正好命中" :
          (d < 0 ? "早了 " : "晚了 ") + (Math.abs(d)/100).toFixed(2) + " 秒");
      }
    }
    if (text) lines.push((c.local ? c.raw(id) + " " : "你") + text + "。");
  }
  return lines.join(" ");
}

export function watchHits(c, m) {
  const { me, S, raw } = c;
  if (m.k !== S.game || !m.e?.length || c.over || m.r != null && m.r !== c.g.r) return;
  for (const v of m.e) {
    const [event, id, by] = v, mine = id === me;
    let text;
    switch (m.k) {
      case "gun": case "brawl":
        if (mine && event === "ko") text = by ? "最後被" + raw(by) + "放倒" : "";
        break;
      case "tag":
        if (mine && event === "boom") text = "被鞭炮炸到";
        break;
      case "tank":
        if (mine && event === "hit" && v[4] !== "guard") text = "最後被" + raw(by) + "擊破";
        break;
      case "floor":
        if (event === "hit" && (id === me || v[4] === me)) {
          const other=raw(mine ? v[4] : id);
          text=v[9]==null?"和"+other+"互撞":v[9]===me?other+" 被你撞開":"你被"+other+"撞開";
        }
        if (mine && event === "fall") text = "踩空了";
        break;
      case "splash":
        if (mine && event === "out") text = v[4]===me ? "被自己的水球暈到" : "被"+raw(v[4])+"泡到";
        break;
      case "snake":
        if (mine && event === "die" && Number.isFinite(m.tm)) text = "在 " + m.tm.toFixed(1) + " 秒" + (by === "pot" ? "撞到鍋邊" : v[8] ? "和"+raw(by)+"對撞" : "撞上"+raw(by)+(v[8]===false?"的身體":""));
        break;
    }
    if (text) remember(c, text);
  }
}

// 場上速報和結算共用同一份名單。
export function botVerdict(c,g) {
  if (!g || g.void || c.local) return "";
  if (g.botLast) {
    const ids=g.bottom || [];
    const team=groups(g).findIndex(l=>l.length===ids.length && ids.every(i=>l.includes(i)));
    if (team>=0 && ids.length>1) return teamName(c.S,team)+"墊底";
    if (ids.length>2) return ids.length+" 位電腦墊底";
    const who=ids.length ? ids.map(i=>c.raw ? c.raw(i) : c.P(i)?.name).join("、") : "電腦";
    return who+(c.S?.game==="snake"?"最短":"墊底");
  }
  const bots=g.bottom?.filter(i=>c.P(i)?.bot);
  return bots?.length ? c.names(bots)+(g.lose?.length?"也":"")+"墊底，電腦代喝" : "";
}
