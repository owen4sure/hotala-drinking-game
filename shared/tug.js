// 拍點按同一個時鐘判斷，換局只調換間隔順序。
export function beats(seed=0) {
  const gap=[1.35,1.17,.72,.66,.62,.82,1.18], list=[1.25];
  for (let i=0;i<gap.length;i++) list.push(+(list[i]+gap[(i+seed)%gap.length]).toFixed(3));
  return list;
}
export const BEATS=beats(), MASH=BEATS[7]+.7, END=MASH+5, FIN=2, LIMIT=45;
const LATEST=END+.45; // 收手前按的，單程慢 400 毫秒也要等到
export const force=q=>[1,3,5][q];
export const EARLY=.09, LATE=.20;
export const mashPoints=n=>n>35?20+Math.floor((Math.min(n,70)-35)/4):n<=5?n:5+Math.floor((n-5)/2);
export function judge(t,list=BEATS) {
  let i=0;
  while (i+1<list.length && Math.abs(list[i+1]-t)<Math.abs(list[i]-t)) i++;
  const d=t-list[i], a=Math.abs(d);
  return {i,q:d>=-EARLY-1e-8 && d<=LATE+1e-8?2:d>=-.18 && d<=.24?1:0,d,near:a<=.26000001};
}
export const newTug=(A,B,seed,local=false)=>({
  local,
  t:0,pos:0,A:[...A],B:[...B],beats:beats(seed),
  p:Object.fromEntries([...A,...B].map(i=>[i,{b:{},n:0,m:0,on:true}])),
  ev:[],win:null,fin:0,at:{},sum:[0,0]
});
// 同分先比連點下數，人數不同就比平均；再一樣，看哪隊先敲到最後一拍。
export function edge(w) {
  if (w.pos || w.quit || !w.sum[0] && !w.sum[1]) return null;
  const [a,b]=[w.A,w.B].map(l=>l.reduce((n,i)=>n+w.p[i].m,0));
  const m=Math.sign(b*w.A.length-a*w.B.length), side=m || (w.first==null ? 0 : w.first ? 1 : -1);
  return side ? {by:m?"m":"beat",win:+(side>0),lose:+(side<0)} : null;
}
const leader=w=>{ const e=edge(w); return e ? e.win ? 1 : -1 : Math.sign(w.pos); };
function finish(w,win) {
  w.win=win; w.ev.push(["win",win]);
}
function push(w,id,n) {
  if (w.cover?.has(id)) return;
  w.p[id].n+=n;
  w.sum[+w.B.includes(id)]+=n;
  // 先算整數分差，避免人數不同時浮點誤差判輸。
  const a=w.A.length,b=w.B.length;
  w.pos=(w.sum[1]*a-w.sum[0]*b)/(a*b);
  if (!w.local && Math.abs(w.pos)>=LIMIT) finish(w,Math.sign(w.pos));
}
export function hit(w,id,i,q) {
  const p=Object.prototype.hasOwnProperty.call(w.p,id) && w.p[id];
  if (!p || !p.on || w.win!==null || !Number.isInteger(i) || i<0 || i>=w.beats.length ||
      ![0,1,2].includes(q) || i in p.b || w.t<w.beats[i]-[.31,.23,.14][q] || w.t>w.beats[i]+.75) return false;
  if (i===w.beats.length-1) { w.first ??= +w.B.includes(id); p.last=+(w.t-w.beats[i]).toFixed(3); }
  p.b[i]=q; w.ev.push(["h",id,q]); push(w,id,force(q));
  return true;
}
export function mash(w,id,n) {
  const p=Object.prototype.hasOwnProperty.call(w.p,id) && w.p[id];
  if (!p || !p.on || w.win!==null || !Number.isInteger(n) || n<=0 || w.t<MASH-.05 || w.t>LATEST) return;
  n=Math.min(n,8,Math.min(70,Math.floor((w.t-MASH+.2)*14))-p.m);
  if (n<=0) return;
  const gain=mashPoints(p.m+n)-mashPoints(p.m);
  p.m+=n;
  if (gain) { w.ev.push(["m",id,gain]); push(w,id,gain); }
}
export function step(w,dt) {
  w.t+=dt;
  if (w.win!==null) { w.fin+=dt; return; }
  const a=w.A.some(i=>w.p[i].on),b=w.B.some(i=>w.p[i].on);
  if (!a || !b) { w.quit=true; return finish(w,Number(b)-Number(a)); }
  if (w.t>=LATEST) finish(w,leader(w));
}
export const done=w=>w.win!==null && w.fin>=FIN;
const offset=()=>-.15+Math.random()*.37;
export function bot(w,id) {
  if (w.win!==null) return;
  const k=w.at[id] ??= {i:0,m:0,d:w.beats[0]+offset(),rate:.045+Math.random()*.13};
  if (w.t<MASH) {
    if (k.i<w.beats.length && w.t>=k.d) {
      const beat=judge(w.t,w.beats);
      if (beat.near && beat.i===k.i) hit(w,id,k.i,beat.q);
      k.i++; k.d=w.beats[k.i]+offset();
    }
  } else if (w.t<END && w.t>=k.m) {
    k.m=w.t+k.rate+Math.random()*.07; mash(w,id,1);
  }
}
export const averages=w=>w.sum.map((n,i)=>+(n/(i?w.B:w.A).length).toFixed(2));
const scores=w=>Object.fromEntries(Object.entries(w.p).map(([i,p])=>[i,p.n]));
export const snap=w=>{
  const e=w.ev; w.ev=[];
  // 連點只回傳依隊序排列的有效次數，舊版可忽略。
  const counts=w.t>=MASH ? [...w.A,...w.B].map(id=>w.p[id].m) : undefined;
  return {counts,t0:+w.t.toFixed(3),pos:Math.max(-100,Math.min(100,100*w.pos/LIMIT)),n:scores(w),avg:averages(w),edge:edge(w) || undefined,last:w.local ? w.p[w.A[0]].last : undefined,w:w.win,e};
};
export const result=w=>({pos:w.quit?w.win:w.pos,taps:scores(w),avg:averages(w),quit:!!w.quit,edge:edge(w),
  marks:Object.fromEntries(Object.entries(w.p).map(([i,p])=>[i,[p.m,p.last ?? 9]]))});
