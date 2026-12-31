import { html } from "../vendor/preact.js";
import { Panel, End } from "./quipview.js";
import { MEAT, PITCH } from "../shared/sheep.js";

function Dishes({c,rows}){
  const {raw}=c;
  return html`<div class="dishLog">${rows.map(z=>{
    const right=z.flip===!!z.card;
    return html`<div><span>${raw(z.p)}${z.missed?"沒出菜":"端"+MEAT[z.card]+"，"+raw(z.x)+(z.late?"沒猜":z.flip?"掀了":"吃了")}</span>
      <b>${z.missed||z.late?"不計盤":raw(right?z.x:z.p)+"贏"}</b></div>`;
  })}</div>`;
}
function Scores({c,rows}){
  const {g,me}=c,ids=Object.keys(g.points),low=Math.min(...Object.values(g.points));
  const tie=ids.every(id=>g.points[id]===low);
  return html`<div class=${"dishScores"+(rows?"":" totals")+(ids.length>5?" many":"")}>
    ${ids.map(id=>{
      const out=rows?.find(z=>z.p===id), into=rows?.find(z=>z.x===id);
      const result=(z,serve)=>!z||z.missed||z.late?"缺":(z.flip===!!z.card)!==serve?"贏":"輸";
      return html`<div data-self=${!c.local&&id===me?"yes":null}>
        <strong>${c.raw(id)}</strong>${rows&&html`<span>端${result(out,true)} 猜${result(into,false)}</span>`}
        <b>${g.points[id]} 盤</b><small>${tie?"同分":g.points[id]===low?"墊底":""}</small>
      </div>`;
    })}
  </div>`;
}
export function sheep(c){
  const {g,me,sess,raw}=c,my=g.t===me&&!sess.screen;
  const round="第 "+g.round+" / 3 輪";
  const waiting=g.waiting?.length?"只等"+g.waiting.map(raw).join("、"):"揭曉中";
  if(g.ph==="end") return html`<${End} c=${c}>
    ${g.leaders?.length?html`<h3>${c.names(g.leaders)}贏了${g.points?" "+g.points[g.leaders[0]]+" 盤":""}</h3>`:
      g.leaders&&g.miss&&html`<h3>${g.miss.length?"沒人完成三輪":"全桌平手"}</h3>`}
    ${g.points&&html`<${Scores} c=${c}/>`}
    <div class="dishRounds">${[1,2,3].map(n=>html`<details onToggle=${e=>{
      const el=e.currentTarget;
      if(el.open) el.scrollIntoView({block:"nearest"});
    }}><summary>第 ${n} 輪</summary><${Dishes} c=${c} rows=${g.log.filter(z=>z.round===n)}/></details>`)}</div>
  <//>`;
  if(g.ph==="ready") return html`<${Panel} c=${c} title=${"手機交給"+raw(g.t)}>
    <p>${round}　${g.step==="play"?"看真假，選一句話":raw(g.from)+"端菜給你"}</p>
    ${my&&html`<button class="b" onClick=${()=>c.act("start")}>開始</button>`}<//>`;
  if(g.ph==="show"){
    const rows=g.log.filter(z=>z.round===g.round);
    return html`<${Panel} c=${c} title=${round+"　揭曉"}>
      ${g.points&&html`<${Scores} c=${c} rows=${rows}/>`}
      <${Dishes} c=${c} rows=${rows.filter(z=>c.local||sess.screen||z.p===me||z.x===me)}/>
    <//>`;
  }
  const play=g.ph==="play",done=me in (g.v||{});
  if(sess.screen||!g.ids.includes(me)) return html`<${Panel} c=${c} title=${play?"大家一起喊話":"吃還是掀？"}>
    <p>${round}　${waiting}</p><//>`;
  if(play) return html`<${Panel} c=${c} title=${g.meat===undefined?"選一盤上菜":MEAT[g.meat]+"，端給"+raw(g.to)}>
    <p class=${done?"servedDish":""}>${round}　${done?"已端菜，"+waiting:"怎麼喊才能騙過下家？"}</p>
    ${!done&&html`<div class="choices92">${g.mine?.map(i=>html`<button onClick=${()=>c.act("serve",i)}>${g.meat===undefined?MEAT[i]:PITCH[i]}</button>`)}</div>`}
  <//>`;
  const skipped=g.round&&g.pitch===undefined;
  const past=g.log.filter(z=>z.p===g.from&&z.pitch===g.pitch&&!z.missed);
  return html`<${Panel} c=${c} title=${raw(g.from)+(skipped?"沒出菜":"說「"+(PITCH[g.pitch]||"這盤是羊肉！")+"」")}>
    ${!done&&past.length>0&&html`<p>之前這樣喊，端的是${past.map(z=>MEAT[z.card]).join("、")}</p>`}
    <p>${g.round&&round}　${skipped?"這盤免猜，"+waiting:done?"已選好，"+waiting:g.round?"真羊肉就吃，假羊肉就掀":"你要吃下去，還是掀開看？"}</p>
    ${my&&!done&&html`<div class="choices92"><button onClick=${()=>c.act("eat")}>吃</button><button onClick=${()=>c.act("flip")}>掀</button></div>`}
  <//>`;
}
