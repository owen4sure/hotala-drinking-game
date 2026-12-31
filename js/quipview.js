import { buzz } from "./audio.js";
import { html, useState, useEffect } from "../vendor/preact.js";
import { Gap, Res, Next, Wait, Zh } from "./play.js";
import { useVote } from "./voteview.js";
import { useLeft } from "./word.js";
import { TableArt } from "./art.js";
import { text } from "../shared/content.js";
import { key } from "../shared/quip.js";
import { GAMES, fibInput } from "../shared/games.js";

function Clock({c}){return html`<b role="timer">${useLeft(c)} 秒</b>`;}
export function Panel({c,title,children,seconds}){
  const n=seconds;
  return html`<${Gap} scene=${c}/><section class="pan talk92">
    <header><span>${GAMES[c.S.game].n}</span>${n===undefined&&!c.g.endAt?null:n===undefined?html`<${Clock} c=${c}/>`:html`<b role="timer">還剩 ${n} 秒</b>`}</header>
    <h2>${c.S.game==="quip"&&typeof title==="string"?title.split(/(＿+)/).map(t=>t.startsWith("＿")?html`<span class="blank113">${t}</span>`:Zh(t)):Zh(title)}</h2>${children}</section>`;
}
export function End({c,children}){
  const {g,S}=c, pct=S.game==="letter";
  const art=["brow","soup","sheep","quip"].includes(S.game)&&!c.sess.screen&&document.documentElement.classList.contains("no3d");
  return html`${art&&html`<div class="finishArt113"><${TableArt} game=${S.game} phase="end"/></div>`}<div class="pan talk92 finish92">
    <${Res} c=${c} h=${g.lose?.length?null:"這局免喝"} p=${g.lose?.length?g.why:""}/>
    ${S.game!=="quip" && g.tab?.length>0 && html`<div class="scores92">${[...g.tab].sort((a,b)=>Number(g.lose.includes(b.id))-Number(g.lose.includes(a.id))).map(z=>html`<div class="line92" data-self=${z.id===c.me && !c.local ? "yes" : null}><img alt="" src=${c.pic(c.P(z.id)?.av)}/><span>${c.raw(z.id)}</span><b>${z.n<0?"棄權":z.n+(pct?"%":S.game==="sign"?" 票":" 分")}</b></div>`)}</div>`}
    <div class="quotes92">${children}</div>
    <${Next} c=${c}/></div>`;
}
export function Names({c,a,full=[],vote}){
  return html`<div class="choices92">${c.ids.filter(i=>i!==c.me).map(i=>html`<button key=${i} aria-pressed=${vote && vote.choice===i} disabled=${full.includes(i)||vote?.locked} onClick=${()=>vote?vote.send(i):c.act(a,i)}>${c.raw(i)}${full.includes(i)?" 已滿":""}</button>`)}</div>`;
}
function Write({c,d}){
  const [t,set]=useState(""),k=c.S.game,g=c.g;
  const [max,hint,label]={
    fib:[24,g.numeric?"填整數，不用寫單位":"寫一個像真的答案","就掰這個"],letter:[50,"寫一句給這桌朋友","送出，最後公開署名"],
    quip:[20,"填入你的神回覆","寫好了"],sign:[12,"店名，最多十二字","掛上招牌"]
  }[k];
  const invalid=k==="fib"&&g.numeric?!fibInput(t):!key(text(t,max));
  return html`<form onSubmit=${e=>{e.preventDefault();if(!invalid&&t.trim()&&(k!=="quip"||key(t))) c.act("text",d?[d.d,t]:t)}}>
    <input inputmode=${g.numeric?"numeric":"text"} aria-label=${hint} placeholder=${hint} maxlength=${max} value=${t} onInput=${e=>set(e.target.value)}/>
    <button class="b" disabled=${invalid||!t.trim()||k==="quip"&&!key(t)}>${invalid&&t?g.numeric?"請填六位以內整數":"不能只填標點或空白":label}</button></form>`;
}
function FibEnd({c}){
  const {g,sess,raw}=c, game=GAMES.fib;
  const [,refresh]=useState(0);
  const elapsed=sess.now()-g.since, until=game.reveal?.(g) || 0;
  const cards=g.box.map(([t,L],i)=>({t,L,v:Object.keys(g.votes||{}).filter(p=>g.votes[p]===i)}));
  const fake=cards.filter(b=>b.t!==g.a&&b.v.length).sort((a,b)=>b.v.length-a.v.length);
  const ms=Math.max(0,elapsed-2000), index=Math.floor(ms/game.step), part=ms%game.step;
  const b=fake[index], stage=part<180?0:part<420?1:2;
  const next=elapsed<2000?2000:!b?until:2000+index*game.step+[180,420,game.step][stage];
  useEffect(()=>{
    if(elapsed>=until) return;
    const timer=setTimeout(()=>refresh(n=>n+1),Math.max(1,next-elapsed+1));
    return ()=>clearTimeout(timer);
  },[g.r,next,elapsed>=until]);
  const faces=ids=>ids.map(id=>html`<span key=${id}><img alt="" src=${c.pic(c.P(id)?.av)}/>${raw(id)}</span>`);
  if(elapsed<until) return html`<${Gap} scene=${c}/><section class="pan talk92 fibShow" aria-live="polite">
    <header>${elapsed<2000?"收票啦":b?"這句是假的":"正解出爐"}<b>${elapsed>=2000&&b?index+1+" / "+fake.length:"唬爛大王"}</b></header>
    ${elapsed<2000?html`<h2>誰上當了？</h2><p>${g.q}</p>`:!b?html`<h2>${g.a}</h2><p>${g.q.endsWith("？＿＿")?g.q.slice(0,-2):g.q.replace("＿＿",g.a)}</p>`:
      html`<h2 key=${index} class=${b.t.length>8?"longFib":""}>${b.t}</h2>
      <div class="fibFaces">${stage>=1&&html`<b>${b.v.length?"上當了":"沒人上當"}</b>${faces(b.v)}`}</div>
      <div class="fibFaces maker">${stage===2&&html`<b>${b.L.length?"誰掰的":"店家出的"}</b>${faces(b.L)}`}</div>`}
  </section>`;
  return html`<div class="pan talk92 finish92 fibRecap">
    <${Res} c=${c} h=${g.lose?.length?null:g.botLast?"電腦最後，大家免喝":g.noPlay?"沒人完成作答，這局不算":"全桌同分，免喝"} p=${g.lose?.length?g.tab.some(z=>z.n<0)?"沒寫或沒猜算棄權":g.numeric?"最低分喝，同分比你填的數字誰更近":"最低分":""}/>
    ${g.void&&html`<p>${g.noPlay||g.void==="idle"?"沒人完成作答":"大家成績相同"}</p>`}
    <h2>正解是${g.a}</h2>
    <div class="fibScores fibLedger">${g.tab.map(z=>{
      const own=cards.find(b=>b.L.includes(z.id)), choice=g.box[g.votes?.[z.id]], hit=g.hit?.[z.id];
      const caught=z.caught||own?.v||[], lost=g.lose?.includes(z.id);
      const tied=g.tab.some(r=>r.id!==z.id&&r.total===z.total&&r.gap<z.gap);
      const why=z.n<0?"漏交":tied?"同分差 "+z.gap:"最低分";
      return html`<div data-self=${z.id===c.me?"yes":null}>
        <strong>${raw(z.id)}</strong>
        <span>${hit?"填 "+g.a+"，寫中免猜":(own?"填 "+own.t:"沒填")+"，"+(choice?"猜 "+choice[0]+(choice[0]===g.a?" 正確":choice[1].length?" 猜錯":" 店家掰的"):"沒猜")}
          <small>${caught.length?"騙到"+caught.map(raw).join("、"):"沒騙到人"}</small></span>
        <b>${z.n>=0&&(z.total??z.n)+" 分"}${lost&&html`<small>${why} · 喝</small>`}</b>
      </div>`;
    })}</div>
    <${Next} c=${c}/></div>`;
}
export function RoundWait({c,unit="票"}){
  const {g}=c, waiting=g.need.filter(i=>!(i in g.v));
  if(g.sealed) return html`<p class="sixWait">${c.ids.length} 人送出</p>`;
  if(!g.need.length) return null;
  return html`<p class="sixWait" aria-live="polite">${g.need.length-waiting.length} / ${g.need.length} ${unit}${waiting.length && !(c.S.game==="sneak"&&waiting.length>3)?(waiting.length===1?" · 只等":" · 等")+waiting.map(c.raw).join("、"):""}</p>`;
}
export function RoundNames({c,a}){
  const {g,me,sess}=c;
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    if(a!=="name") return;
    const timer=setTimeout(()=>setReady(true),850);
    return ()=>clearTimeout(timer);
  },[g.r,a]);
  if(sess.screen||!g.need.includes(me)) return null;
  if(a==="name"&&!ready) return null;
  if(me in g.v) return html`<p class="sixPick">你選了 ${c.raw(g.v[me])}</p>`;
  const candidates=c.ids.filter(i=>i!==me&&i!==g.except&&(!g.targets||g.targets.includes(i)));
  const offset=a==="name"?0:g.r%(candidates.length||1);
  return html`<div class=${"choices92 sixNames "+a}>${candidates.slice(offset).concat(candidates.slice(0,offset)).map(i=>html`<button key=${g.r+":"+i} onClick=${()=>c.act(a,i)}>${c.raw(i)}</button>`)}</div>`;
}
function Mail({c,e}){
  const who=e.authors.map(c.raw).join("、"), v=e.votes;
  const named=Object.entries(e.named||{});
  return html`<article class="sixVerdict">
    <b>${who}寫的 · ${e.total?e.hits+" / "+e.total+" 猜中":"沒人投票"}</b>
    <div>${e.caught?"過半猜中，作者喝一口":named.length?named.map(([p,x])=>c.raw(p)+"點"+c.raw(x)+"喝").join("、"):v?"沒點人":e.authors.includes(c.me)?"點誰喝一口":"等作者點人喝一口"}</div>
    ${e.mine&&html`<div>你猜${c.raw(e.mine)}</div>`}
    ${v&&!c.sess.screen&&c.me in v&&html`<div>${v[c.me]?"你猜"+c.raw(v[c.me])+(e.authors.includes(v[c.me])?"，猜對了":"，猜錯了"):"你沒猜"}</div>`}
  </article>`;
}
function Letter({c,left}){
  const {g,me,sess}=c, named=Object.entries(g.e?.named||{});
  const hit=g.ph==="show"&&!sess.screen&&named.some(([,x])=>x===me);
  useEffect(()=>{if(hit) buzz("burst")},[hit,g.r]);
  const mine=(g.log||[]).filter(e=>me in e.votes);
  if(g.ph==="end") return html`<${End} c=${c}>
    ${g.void==="same"&&html`<p>大家都寫「${g.box[0][1]}」，沒人能猜</p>`}
    ${mine.length>0&&html`<p>你猜中 ${mine.filter(e=>e.authors.includes(e.votes[me])).length} / ${mine.length} 封</p>`}

    ${(g.log||[]).map(e=>html`<div class="mailRow"><p>${e.q}</p><${Mail} c=${c} e=${e}/></div>`)}
    ${g.unread?.length>0&&html`<p>沒抽到 · ${c.names(g.unread)}</p>`}<//>`;
  if(named.length) return html`<${Panel} c=${c} title="點名啦">
    <div role="status" class=${"mailCall"+(hit?" mine":"")}>${named.map(([p,x])=>html`<div>${c.raw(p)}點${c.raw(x)}喝</div>`)}</div><//>`;
  const reading=g.ph==="read", watching=!sess.screen&&g.targets&&!g.targets.includes(me), done=g.own||me in g.v||watching;
  return html`<${Panel} c=${c} title=${g.box[g.i][1]} seconds=${left}>
    <p>第 ${g.i+1} / ${g.box.length} 封${reading&&!done?" · 誰寫的？":""}</p>
    ${reading&&g.previous&&html`<p>上一封你猜${c.raw(g.previous)}</p>`}
    ${reading?done?html`<p class="sixPick">${watching?"沒寫信，這局旁觀":g.own?"這封是你寫的，裝沒事":"已投給"+c.raw(g.v[me])+"，裝沒事"}</p>`:html`<${RoundNames} key=${g.r} c=${c} a="vote"/>`:
      html`<${Mail} c=${c} e=${g.e}/><${RoundNames} key=${g.r} c=${c} a="name"/>`}
    ${reading?html`<p class="sixWait" aria-live="polite">${Object.keys(g.v).length} / ${g.need.length} 票 · 沒投也能被點
      ${g.wait?.length>0&&html`<br/>等${g.wait.map(c.raw).join("、")}（含作者，作者不用投）`}</p>`:html`<${RoundWait} c=${c} unit="人指定"/>`}<//>`;
}
function Shop({c,left}){
  const {g,me,sess}=c, top=g.top||[];
  if(g.ph==="end") return html`<div class="pan talk92 finish92">
    <${Res} c=${c} h=${g.void?"這局不算":g.lose.length?null:"這局免喝"}/>
    ${g.choice&&html`<p>你投了「${g.choice}」</p>`}
    ${top.length>1&&html`<p>最高票有好幾位，每位都能點名</p>`}
    ${!top.length&&html`<p>${g.void==="idle"?"沒人交店名":g.void?"這局不算":"沒有有效票"}</p>`}
    <h2>${g.q}</h2>
    ${g.tab.map(({id,n})=>{
      const card=g.cards.find(z=>z.ids.includes(id));
      if(card&&card.ids[0]!==id) return null;
      return html`<div class=${"sixShop"+(top.includes(id)?" best":"")}>
        <b>${n<0?"未交":n+" 票"}</b><span>${card?.t||"沒掛招牌"}</span>
        <small>${(card?.ids||[id]).map(p=>c.raw(p)+(top.includes(p)?g.named[p]?"點"+c.raw(g.named[p])+"喝":"沒指定":"")).join("、")}</small></div>`;
    })}
    <${Next} c=${c}/></div>`;
  if(g.ph==="name") return html`<${Panel} c=${c} title=${g.winning?.[0]||"最高票"} seconds=${left}>
    ${g.winning?.length>1&&html`<div class="otherSigns">${g.winning.slice(1).map(t=>html`<b>${t}</b>`)}</div>`}
    <p>最高 ${g.tab[0].n} 票 · ${top.map(c.raw).join("、")}</p>
    ${g.choice&&html`<p>你投了「${g.choice}」</p>`}
    <strong>點誰喝一口</strong>
    <${RoundNames} c=${c} a="name"/><${RoundWait} c=${c} unit="人指定"/><//>`;
  const spectator=!sess.screen&&!g.need.includes(me);
  const fan=sess.fan, choice=fan?sess.my?.vt?.[0]===g.r?sess.my.vt[1]:null:g.v[me];
  return html`<${Panel} c=${c} seconds=${left} title=${g.q}>
    <p>${spectator?"這輪旁觀":choice!=null?"你選了「"+g.cards[choice].t+"」":"點你覺得最好笑的店名"}</p>
    ${(choice==null||fan)&&html`<div class="choices92 sign92">${g.cards.map((b,i)=>html`<button key=${i} aria-pressed=${i===choice} disabled=${spectator||sess.screen&&!fan||b.own||b.away} onClick=${()=>c.act("vote",i)}>${Zh(b.t)}${b.own?"（你）":b.away?"（離席）":""}</button>`)}</div>`}
    <${RoundWait} c=${c}/><//>`;
}

export function Words(c){
  const {g,me,S,sess}=c,k=S.game, tv=sess.screen, left=useLeft(c), vote=useVote(c);
  if(k==="quip") return html`<${Quip} c=${c} key=${g.r} left=${left}/>`;
  if(k==="letter"&&g.ph!=="write") return html`<${Letter} c=${c} left=${left}/>`;
  if(k==="sign"&&g.ph!=="make") return html`<${Shop} c=${c} left=${left}/>`;
  if(g.ph==="end") return html`<${FibEnd} c=${c}/>`;
  if(k==="fib" && (g.hit || g.missed)) return html`<${Panel} c=${c} title=${g.q} seconds=${left}>
    <p role="status">${g.hit?"已收卷，你寫中了！先別說出來":"沒交答案，這題棄權"}</p><${Wait} c=${c}/><//>`;
  if(g.ph==="write"||g.ph==="make"){
    const d=g.mine?.find?.(z=>!z.a),sent=me in g.v;
    const title=k==="sign"?"替「"+g.q+"」取個好笑的店名":g.q;
    return html`<${Panel} c=${c} title=${title} seconds=${left}>
      ${k==="fib"&&!sent&&html`<p class="fibRule">答對得一分，每騙一人再加一分</p>`}
      ${k==="quip" && !tv && g.mine?.length>1 && html`<p>已寫 ${g.mine.filter(z=>z.a).length} / ${g.mine.length} 題</p>`}
      ${tv||sent?html`<p>${sent?["letter","sign"].includes(k)?"已交「"+g.v[me]+"」":"已送出，先別說破":"請在手機上作答"}</p>${["sign","letter"].includes(k)?html`<${RoundWait} c=${c} unit="人交卷"/>`:html`<${Wait} c=${c}/>`}`:html`<${Write} c=${c} d=${d} key=${String(g.r)+":"+d?.d+":"+g.hit}/>`}
    <//>`;
  }
  const choices=g.box.map((b,i)=>({t:k==="fib"?b[0]:b,own:g.mine===i}));
  return html`<${Panel} c=${c} seconds=${left} title=${g.q}>
    <p role="status">${vote.note(choices[vote.choice]?.t) || "哪個是真的？"}${g.house>0&&(g.house===1?"有一個是店家掰的":"有 "+g.house+" 個是店家掰的")}</p>
    <div class=${"choices92 "+k+"92"+(choices.length===4?" fourFib":"")}>${choices.map((b,i)=>html`<button key=${g.r+":"+i} aria-pressed=${vote.choice===i} disabled=${tv || b.own || g.own>=0 || vote.locked} onClick=${()=>vote.send(i)}>${Zh(b.t)}${b.own&&html`<small>你填的</small>`}</button>`)}</div>
    ${(tv||vote.locked)&&html`<${Wait} c=${c}/>`}
  <//>`;
}

function Quip({c,left}){
  const {g,me,sess}=c;
  if(g.ph==="end") return html`<${End} c=${c}>
    ${g.mutual&&html`<p>互捧的票已扣除</p>`}
    ${(g.D||[]).map(d=>html`<article class="duel113">${!d.lose?.length&&html`<p>${new Set(d.a.map(key)).size===1?"寫到同一句，這組免喝":"票數一樣，這組免喝"}</p>`}<h2>${d.q.split(/(＿+)/).map(t=>t.startsWith("＿")?html`<span class="blank113">${t}</span>`:t)}</h2>${d.p.map((p,i)=>html`<div class="line92"><b>${c.raw(p)}</b><span>${d.a[i]||"沒寫"}</span><strong>${d.top?.includes(p)?"最高 · ":""}${d.n[i]} 票</strong></div>`)}</article>`)}
  <//>`;
  if(g.ph==="write"){
    const d=g.mine?.find(z=>!z.a)||g.mine?.[0], wait=g.need.filter(i=>!(i in g.v));
    return html`<${Panel} c=${c} title=${d?.q||"每人寫一句"} seconds=${left}>
      ${d&&!d.a&&!sess.screen?html`<${Write} c=${c} d=${d}/>`:html`
        ${d?.a&&html`<p class="key92">你寫了「${d.a}」</p>`}<p>${wait.length===1?"只等":"等"}${c.names(wait)}寫完</p>`}
    <//>`;
  }
  const r=g.reveal,fan=sess.fan, pick=r?g.pick:fan?sess.my?.vt?.[0]===g.r?sess.my.vt[1]:null:g.v[me];
  const can=!r&&(fan||!sess.screen&&g.own<0&&pick==null);
  return html`<${Panel} c=${c} title=${g.q} seconds=${left}>
    <p>第 ${g.i+1} / ${g.nd} 組　${r?r.lose.length?(g.box.includes("")?"沒寫，":"")+c.names(r.lose)+"喝一口":new Set(g.box.map(key)).size===1?"撞句，免喝":"平票，免喝":g.own>=0?"你的回覆上台了":pick!=null?"已投票":"哪句最好笑？"}</p>
    <div class="choices92 quip92">${g.box.map((t,i)=>html`<button disabled=${!can} aria-pressed=${pick===i} onClick=${()=>c.act("vote",i)}>
      ${pick===i?"你投了 · ":""}${t||"沒寫"}${r?html`<small>${c.raw(r.p[i])}　${r.n[i]} 票</small>`:null}
    </button>`)}</div>
    ${g.wait?.length>0&&html`<p role="status">${g.wait.length===1?"只等":"等"}${g.wait.length>2?g.wait.length+" 人":c.names(g.wait)}投票</p>`}
  <//>`;
}
