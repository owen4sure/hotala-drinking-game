// 搶杯、憋八秒用的插圖。全部是 SVG，動作用 CSS 做
import { html, useLayoutEffect, useRef } from "../vendor/preact.js";
const INK = "#2a1610", SKIN = ["#f2c193", "#e0a878", "#f7d3ae", "#c98d5f"], SLV = ["#d5261c", "#2f7fd0", "#2f9e5b", "#a04fc0", "#f0a81f", "#1fa9a5", "#ef6fa0", "#6b7bd6", "#8a5a3a", "#5b6470", "#b7c53a", "#d98a5a"];
// 從上往下看的手，手指朝上
const Reach = ({ i = 0 }) => html`<g stroke="#6d3517" stroke-width="4" stroke-linejoin="round"><rect x="-30" y="84" width="60" height="420" rx="12" fill=${SLV[i % 12]} stroke=${INK}/><path d="M-30 106h60" stroke="rgba(255,255,255,.4)" stroke-width="5"/><path d="M-21 92V60q-18-14-16-34l-20-18q-7-9 1-15t15 1l16 14V-32q0-9 8-9t8 9v-14q0-9 8-9t8 9v14-8q0-9 8-9t8 9v15q0-8 7.500-8t7.500 8v52q0 24-18 36v29z" fill=${SKIN[i % 4]}/><path d="M-13-28V-2M3-32V-3M19-28V-2" fill="none" stroke-width="3" stroke-linecap="round"/></g>`;
const Rays = ({ c, n = 18 }) => html`<g fill=${c}>${Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832, w = 3.1416 / n * .92; return html`<path d=${`M0 0L${900 * Math.cos(a - w / 2)} ${900 * Math.sin(a - w / 2)}L${900 * Math.cos(a + w / 2)} ${900 * Math.sin(a + w / 2)}Z`}/>`; })}</g>`;
export function Snatch({ go, mine, others, n }) {
  return html`<svg class=${"snt" + (go ? " go" : "")} viewBox="-195 -330 390 660" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g class="rays"><${Rays} c=${go ? "#ffe171" : "#8d150e"}/></g>
    <ellipse cx="0" cy="82" rx="186" ry="180" fill="rgba(30,4,0,.4)"/><circle cx="0" cy="66" r="180" fill="#5e3014"/><circle cx="0" cy="58" r="178" fill="#a8622c"/><circle cx="0" cy="58" r="164" fill="#c47a3a"/>
    <g fill="none" stroke="#a8622c" stroke-width="5" opacity=".75"><path d="M-150 10q150 26 300 0M-160 60q160 24 320 0M-150 112q150 22 300 0M-112 160q110 18 224 0M-116-44q116 20 232 0"/></g>
    ${others.map((o, i) => { const L = others.length, a = L < 2 ? 180 : 68 + i / (L - 1) * 224; return html`<g key=${o.id} transform=${`translate(0 58) rotate(${a})`}><g class=${"hnd" + (o.hit ? " hit" : "")} style=${`--d:${(i * .13) % .5}s`}><${Reach} i=${i + 1}/></g></g>`; })}
    <g transform="translate(0 58)"><g class="mug"><ellipse cx="6" cy="14" rx="70" ry="68" fill="rgba(50,15,0,.4)"/><path d="M56-24h26q16 0 16 24T82 24H56" fill="none" stroke=${INK} stroke-width="22"/><path d="M56-24h26q16 0 16 24T82 24H56" fill="none" stroke="#dff1f6" stroke-width="13"/><circle r="64" fill="#cfe6ec" stroke=${INK} stroke-width="5"/><circle r="54" fill="#f5b22a" stroke=${INK} stroke-width="4"/><path d="M-50-6q-2-34 28-42 18-8 36 2 32 6 34 34 6 20-10 36-14 22-40 20-26 4-38-16-14-14-10-34z" fill="#fffaf0"/><g fill="#efe2c4"><circle cx="-20" cy="-18" r="9"/><circle cx="16" cy="-24" r="6"/><circle cx="24" cy="10" r="10"/><circle cx="-12" cy="20" r="7"/><circle cx="2" cy="-2" r="5"/></g></g></g>
    ${mine !== null && html`<g transform="translate(0 58)"><g class=${"hnd me" + (mine ? " hit" : "")}><${Reach} i=${0}/></g></g>`}
    ${mine && html`<g class="spl" transform="translate(0 58)" fill="#fffaf0" stroke=${INK} stroke-width="3">${Array.from({ length: 11 }, (_, i) => html`<circle r=${7 + i % 3 * 4} style=${`--x:${Math.round(Math.cos(i * .571) * (130 + i % 4 * 18))}px;--y:${Math.round(Math.sin(i * .571) * (130 + i % 3 * 22))}px`}/>`)}</g>`}
  </svg>`;
}
// 憋氣的啤酒杯。抖動速度固定，不會洩漏過了幾秒
export function Breath({ s }) {
  const hold = s === "hold", out = s === "out";
  return html`<svg class=${"brt " + s} viewBox="-150 -150 300 290" aria-hidden="true"><ellipse cx="0" cy="124" rx="92" ry="13" fill="rgba(40,8,0,.3)"/><g class="bod">
    <path d="M70-26h22q30 0 30 42T92 58H72" fill="none" stroke=${INK} stroke-width="30"/><path d="M70-26h22q30 0 30 42T92 58H72" fill="none" stroke="#fff0c9" stroke-width="17"/>
    <path d="M-78-54H78L70 104q-2 18-20 18H-50q-18 0-20-18z" fill=${hold ? "#f0632e" : "#ffc12e"} stroke=${INK} stroke-width="7" stroke-linejoin="round"/><path d="M-62-40l7 132" stroke="rgba(255,255,255,.55)" stroke-width="11" stroke-linecap="round"/>
    <path d="M-90-52q-16-34 18-42 8-34 46-24 24-24 52-2 34-10 42 22 32 8 18 46-14 18-32 4-16 18-34 2-16 20-36 2-14 16-32 0-26 14-42-8z" fill="#fffaf0" stroke=${INK} stroke-width="7" stroke-linejoin="round"/>
    ${hold ? html`<g class="chk"><circle cx="-50" cy="44" r="27" fill="#ff8b5e" stroke=${INK} stroke-width="6"/><circle cx="50" cy="44" r="27" fill="#ff8b5e" stroke=${INK} stroke-width="6"/></g><path d="M-48-2l24 10-24 10M48-2L24 8l24 10" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M-9 48q9-9 18 0" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round"/>`
      : out ? html`<path d="M-50 10q12-14 24 0M26 10q12-14 24 0" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round"/><ellipse cx="0" cy="48" rx="15" ry="19" fill="#7a1a10" stroke=${INK} stroke-width="6"/><g class="puf" fill="#fffaf0" stroke=${INK} stroke-width="4"><circle cx="0" cy="48" r="15"/><circle cx="0" cy="48" r="11"/><circle cx="0" cy="48" r="8"/></g>`
      : html`<g fill="#fff" stroke=${INK} stroke-width="6"><ellipse cx="-34" cy="8" rx="18" ry="21"/><ellipse cx="34" cy="8" rx="18" ry="21"/></g><g fill=${INK} class="eye"><circle cx="-31" cy="10" r="9"/><circle cx="37" cy="10" r="9"/></g><path d="M-18 46q18 17 36 0" fill="none" stroke=${INK} stroke-width="8" stroke-linecap="round"/>`}</g></svg>`;
}

// 桌邊小戲台。只看款式與公開階段，開場先畫好兩種表情。
import { sprite, put, rng, rr, ell, lg, rg, bottleS, capS } from "./fx.js";

const gold = "#ffc043", rice = "#fff3cf", tea = "#471c12", red = "#c52c1c";
function brush(x) {
  x.lineCap = x.lineJoin = "round";
  const ink = (c, edge, w = 2) => {
    if (c) { x.fillStyle = c; x.fill(); }
    if (edge) { x.lineWidth = w; x.strokeStyle = edge; x.stroke(); }
  };
  const path = (d, c, edge, w) => {
    const p = new Path2D(d);
    if (c) { x.fillStyle = c; x.fill(p); }
    if (edge) { x.lineWidth = w || 2; x.strokeStyle = edge; x.stroke(p); }
  };
  const oval = (a,b,u,v,...colors) => { ell(x,a,b,u,v); ink(...colors); };
  const box = (a,b,u,v,r,...colors) => { rr(x,a,b,u,v,r); ink(...colors); };
  const down = (a,b,...colors) => lg(x,0,a,0,b,...colors);
  const across = (a,b,...colors) => lg(x,a,0,b,0,...colors);
  const pair = f => { for (const i of [-1,1]) { x.save(); x.scale(i,1); f(i); x.restore(); } };
  return { path, oval, box, down, across, pair };
}

function stall(x, game) {
  const night = game==="sneak" || game==="spy";
  const fabric = night ? "#1c4346" : game==="letter" || game==="far" ? "#295346" : "#8d2116";
  const { path, oval, box, down, across, pair } = brush(x), r = rng(28);
  box(-195,-150,390,300,0,down(-150,80,"#210c0a",night ? "#10313b" : "#733018","#37130b"));
  for (let j=-195;j<195;j+=15) box(j,-125,12,170,1,"#260c0a58","#ffc07512",1);
  oval(0,0,190,148,rg(x,-25,-20,10,162,night ? "#92c7c273" : "#ffa42aa6","#ffb43600"));
  for(let j=-3;j<=3;j++) {
    const a=j*26-12, b=-103-j*j;
    box(a,-149,24,150+b,5,down(-149,b,"#35120b",fabric),"#e9a55785",1);
    box(a+1,b-6,22,2,0,"#f7c4738c");
  }
  pair(i=>{
    box(85,-26,120,6,1,"#301009","#ae6630");
    for(let j=0;j<5;j++) put(x,bottleS(j%2 ? "#81301b" : "#36553d"),101+j*21,-51,.74,0,.65);
    path("M67 -150H198V-93Q142 -62 93 -83Z",down(-146,-79,"#751510","#d63217","#84160b"),"#ffb54e");
    path("M78 -135L99 -89Q142 -70 196 -100",null,"#ffbd55",1);
    for(let j=0;j<8;j++) box(99+j*14,-114,4,22,2,"#600d0d44");
    x.translate(149,-60);
    oval(0,0,67,67,rg(x,0,0,6,65,"#ffae2799","#ff9f1600"));
    path("M0 -69V53M-4 42V57M4 42V57",null,gold,2);
    box(-12,-39,24,78,4,"#521807",gold,1.4);
    box(-25,-32,50,64,19,across(-25,25,"#821406","#ff4520","#ff9b34","#f34316","#8f1708"),"#ffbe54",1.5);
    for(let j=-22;j<=22;j+=7) path("M-22 "+j+"q22 6 44 0",null,"#70160c63",1);
    path("M-14 -24Q-22 -3 -15 15",null,"#ffdc76a1",3);
    x.scale(i,1);
    x.fillStyle=rice; x.font='bold 26px sans-serif'; x.textAlign="center"; x.fillText(i<0?"熱":"炒",0,9);
  });
  box(-195,37,390,113,0,down(37,150,"#843516","#c46c34","#743017","#2b0d08"));
  for(let j=0;j<130;j++){
    const a=r()*390-210,b=39+r()*96;
    box(a,b,7+r()*57,.5+r(),.5,j%2?"#ffcd7736":"#51120742");
  }
  for(const b of [54,81,119]) box(-195,b,390,2,0,"#41100480");
  put(x,bottleS(),-163,17,1.65);
  put(x,bottleS("#713924"),-132,32,1.2);
  for(let j=0;j<10;j++){
    x.save(); x.translate(160,58); x.rotate((r()-.5)*.55);
    box(-2,-72-r()*24,4,91,2,j%2?"#e8a24f":"#9b421b",tea,1); x.restore();
  }
  box(129,14,48,61,8,across(129,177,"#83200c","#f14a21","#801c09"),tea);
  for(let j=0;j<3;j++) box(130,20+j*20,46,3,1,gold);
  oval(-150,67,39,6,"#37100880");
  oval(157,76,34,6,"#37100899");
  oval(4,88,148,26,"#29080080");
  oval(0,79,138,27,down(76,106,"#a54b21","#6f180c","#3d1205"),tea);
  oval(0,74,138,25,across(-138,138,"#d79c58",rice,"#ffda85"),"#f49a37");
  oval(0,74,128,21,"#a11f10","#285359",3);
  oval(0,73,117,17,down(58,88,"#671008","#d53a1c"),gold,1);
  for(let j=0;j<24;j++){
    const t=j*Math.PI/12;
    oval(Math.cos(t)*122,74+Math.sin(t)*19,2.4,1.1,gold);
  }
  oval(4,74,78,10,rg(x,5,74,2,81,"#290705c9","#32040122"));
  put(x,capS(),-143,98,.87,.29);
  path("M85 124L183 86M98 127L187 95",null,tea,5);
  path("M85 123L183 85M98 126L187 94",null,"#e5ac61",2);
  x.globalCompositeOperation="destination-in";
  box(-195,-150,390,300,0,across(-195,195,"#0000","#000","#000","#000","#000","#000","#000","#000","#000","#000","#0000"));
  box(-195,-150,390,300,0,down(-150,150,"#0000","#000","#000","#000","#000","#000","#0000"));
}

function star(x,a,b,s) {
  x.save(); x.translate(a,b); x.scale(s,s);
  brush(x).path("M0 -13Q1 -1 10 0Q1 1 0 13Q-1 1 -10 0Q-1 -1 0 -13",rice,gold,1);
  x.restore();
}

function cat(x,k,end) {
  const { path, oval, box, down, across, pair } = brush(x);
  const lucky=k==="never", spy=k==="spy", fur=lucky?down(-50,70,"#fffbee","#ffe9bc","#c18350"):down(-58,52,"#504541","#292227","#130f14");
  oval(0,32,50,44,fur,tea);
  pair(i=>{
    path("M14 -39Q52 -78 54 -60L56 -8Z",fur,tea);
    path("M30 -36L48 -54L49 -24Z","#e78466");
  });
  oval(0,-8,61,48,fur,tea);
  if(lucky) path("M-32 -49Q-19 -15 8 -34L14 -55Q-7 -60 -32 -49","#e79735");
  if(k==="sneak") path("M-59 -21Q0 -32 59 -21L60 3Q0 -9 -60 3Z","#0d1017");
  pair(i=>{
    oval(25,8,8,4,"#f377627a");
    if(end) path("M13 -8Q21 -21 30 -8",null,lucky?tea:rice,4);
    else {
      oval(22,-10,11,12,lucky?tea:"#ffce54");
      oval(22-(spy?3:0),-10,5,10,"#17151b"); oval(24,-15,2.8,3,"white");
    }
    path("M41 4L72 -1M40 11L68 17",null,lucky?"#96562e":"#ffddaa",1.6);
  });
  path("M-5 2Q0 -1 5 2L0 7Z","#e37257");
  path("M-10 9Q-6 15 0 7Q6 15 10 9",null,lucky?tea:rice,2);
  path("M-42 29Q0 47 42 29L41 42Q0 59 -41 42Z",red,tea);
  if(spy){
    path("M-46 -45L-36 -76Q-32 -85 -6 -79Q9 -75 29 -81Q40 -84 45 -43Z",across(-40,44,"#8d5528","#e2a04e","#754022"),tea);
    box(-45,-56,91,13,3,red,tea);
    oval(0,-42,70,8,down(-50,-35,gold,"#ad5e25"),tea);
    path("M-59 74L-66 30L-33 44L-15 74M55 74L65 30L28 46L15 74","#c18139",tea);
    path("M41 14L78 60",null,tea,16);path("M41 14L78 60",null,"#cf7533",10);
    oval(23,-9,32,32,"#8aecff23",tea,9);oval(23,-9,32,32,null,gold,5);
    path("M-1 -15Q2 -27 16 -31",null,rice,4);
  }else if(lucky){
    oval(0,53,16,16,down(37,69,rice,gold,"#ba6115"),tea);
    path("M-10 53H10M0 54V64",null,tea,3);
    x.translate(62,end?-20:0);
    box(-13,-9,34,74,17,fur,tea);
    oval(4,-10,24,24,rice,tea); oval(4,-8,12,11,"#e77d62");
    for(let j=-1;j<=1;j++) oval(4+j*10,-23+Math.abs(j)*3,4,5,"#eb9371");
  }else{
    path("M2 11L24 21L32 60",null,rice,5);
    path("M3 11L24 21L32 60",null,red,2);
    box(51,30,26,34,9,null,"#f9d697",7);
    box(10,23,52,53,8,across(10,62,"#ba6011",gold,"#ec870b"),rice,3);
    for(let j=0;j<3;j++) box(18+j*13,36,4,31,2,"#fff6b881");
    path("M9 30Q2 17 18 18Q24 9 35 16Q48 8 53 19Q72 18 63 31L48 31Q45 51 39 32Z",rice,"#e8ba76");
  }
}

function prop(x,k,end) {
  const { path, oval, box, down, across, pair } = brush(x);
  const brass=across(-65,68,"#a65113","#ffe598","#ffb026","#924015");
  if(k==="spy"||k==="sneak"||k==="never") cat(x,k,end);
  if(k==="minor"){
    oval(0,65,47,12,brass,tea);
    box(-8,-52,16,117,6,across(-8,8,"#af5213",rice,gold,"#993609"),tea);
    oval(0,-57,12,12,gold,tea);
    const tilt=end?0:11;
    path("M-76 "+(-36+tilt)+"L76 "+(-36-tilt),null,tea,12);
    path("M-76 "+(-37+tilt)+"L76 "+(-37-tilt),null,brass,7);
    oval(0,-36,9,9,red,gold,3);
    pair(i=>{
      x.translate(65,-i*tilt);
      path("M-28 28L0 -36L28 28",null,gold,2);
      path("M-35 27Q-31 51 0 54Q31 51 35 27Z",i<0?red:"#167354",tea);
      oval(0,26,35,7,rice,gold,2);
      oval(0,26,29,4,"#ab6631");
      path("M-23 38Q-15 45 3 46",null,"#fff7d0a8",3);
      oval(0,-36,5,5,gold,tea);
    });
  }
  if(k==="letter"){
    x.translate(0,8); x.rotate(end ? .04 : -.09);
    path("M-83 -27L-5 -83Q0 -88 5 -83L83 -27V63H-83Z","#bf5128",tea);
    x.save(); x.translate(0,end?-23:0);
    box(-68,-47,136,102,5,down(-47,55,rice,"#e9bb79"),tea);
    for(let j=0;j<5;j++) box(-53,-30+11*j,76-j*6,2,1,"#be864e");
    box(29,-37,28,30,2,red,rice,3);
    path("M34 -17L41 -27L45 -21L49 -25L54 -17Z",rice);
    x.restore();
    path("M-84 -29L0 17L84 -29V62H-84Z",down(-29,62,"#fff4ca","#e29950"),tea);
    path("M-84 62L-8 6Q0 0 8 6L84 62Z",rice,"#b66b30");
    for(let j=-75;j<80;j+=15) path("M"+j+" 56l4 -5",null,j%2?red:"#1f5960",4);
    put(x,capS(),0,19,1.41);
  }
  if(k==="likely"){
    oval(0,71,39,7,brass,tea);
    box(-6,39,12,31,2,brass,tea);
    x.translate(0,3); x.rotate(end ? -.32 : .29);
    box(-21,-17,42,83,8,across(-21,21,"#50100e","#fe4e27","#a0110d","#490e09"),tea);
    box(-19,54,38,11,3,gold,tea);
    box(-7,8,14,27,6,tea);
    box(-4,end?11:22,8,10,3,gold);
    oval(0,-37,46,45,rg(x,-18,-55,0,67,rice,"#d6b587","#613821"),tea,3);
    x.save(); x.clip();
    for(let j=-90;j<=90;j+=9){
      for(const s of [-1,1]) path("M"+j+" -90l"+s*100+" 111",null,"#472721ac",2);
    }
    x.restore();
    box(-48,-42,96,10,4,brass,tea);
    box(-32,-8,64,11,4,gold,tea);
    pair(()=>path("M62 -52L80 -67M66 -34L91 -34M62 -16L79 -5",null,gold,5));
  }
  if(k==="far"){
    box(-76,-57,125,120,26,down(-57,63,"#ffa151","#e33718","#751706"),tea,3);
    box(-61,-62,110,105,26,down(-62,43,"#ffc351","#f54920","#ac1e0b"),tea);
    oval(-6,-10,40,40,"#3b2722",gold,4);
    oval(-6,-10,32,32,null,"#fcdeb8",1);
    path("M-27 -6H15M-20 -14L-28 -6L-20 2M8 -14L16 -6L8 2",null,gold,4);
    box(-45,-61,64,7,3,"#ebce87",tea);
    box(-24,-71,24,10,3,"#532b1e",tea);
    path("M-49 -16Q-46 -45 -19 -50",null,"#fff1b999",3);
    x.translate(end?9:0,4);
    box(-30,39,117,28,3,down(39,67,rice,gold),tea);
    for(let j=0;j<21;j++) box(-24+j*5,39,2,j%5?8:17,1,tea);
    box(78,28,11,43,2,down(28,70,rice,"#917457"),tea);
  }
  if(k==="fib"){
    x.translate(0,6); x.rotate(end ? -.15 : .09);
    path("M-45 -7Q-80 -40 -94 -29L-85 0L-95 29Q-65 28 -45 9Z",red,gold);
    for(let j=0;j<18;j++){
      x.rotate(Math.PI/9);
      path("M-7 -51L0 -70L7 -51",gold,tea);
    }
    oval(0,0,59,59,down(-59,59,"#ffcf45","#ff6a17","#b32c0f"),tea);
    path("M-54 17Q2 0 54 18Q41 61 0 59Q-39 59 -54 17",rice);
    path("M-10 5Q-44 -29 -43 -7Q-45 28 -10 5",red,tea);
    for(let j=0;j<5;j++) oval(-39+j*7,-22-j%2*10,3,3,"#b53513");
    oval(24,-14,19,21,rice,tea);
    oval(end?17:31,-14,9,12,tea);oval(27,-20,4,4,"white");
    path("M42 2L87 -4V15L42 19","#ffb221",tea);
    oval(87,5,7,13,red,tea);
    oval(87,5,3,7,tea);
  }
  if(end) for(const [a,b,s] of [[-83,-56,1],[74,-68,.76],[-91,45,.61],[90,34,.7]]) star(x,a,b,s);
}

export const dishesWithArt = new Set(["far","fib","letter","likely","minor","never","sneak","spy"]);
export const propFrames = game => [false,true].map(done => sprite("prop:"+game+done,220,200,x=>prop(x,game,done),2));

export function TableArt({ game, phase }) {
  const room = useRef(), item = useRef(), end = phase==="end";
  useLayoutEffect(()=>{
    if(!item.current) return;
    const frames = propFrames(game);
    const copy = (el,s) => {
      el.width = s.width; el.height = s.height;
      const ctx = el.getContext("2d");
      ctx.drawImage(s,0,0);
    };
    if(room.current && room.current.dataset.painted!==game) { copy(room.current,sprite("stall:"+game,390,300,x=>stall(x,game),2)); room.current.dataset.painted=game; }
    copy(item.current,frames[+end]);
  },[game,end]);
  return html`<span class="tableArt" aria-hidden="true">
    <canvas ref=${room}/>
    <canvas ref=${item} class="tableProp" data-step=${phase}/>
  </span>`;
}
