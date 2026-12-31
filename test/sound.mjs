// nice node test/sound.mjs。只讓離線音訊圖接收合成訊號。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium, bin } from "./lib/browser.mjs";
import { NOTE, TUNES } from "../shared/bang.js";
const source = readFileSync(new URL("../js/audio.js", import.meta.url),"utf8").replace(/^import .*$/m,"").replace(/export /g,"");
// 只到本人手機，換頁時取消。
const app = readFileSync(new URL("../js/app.js",import.meta.url),"utf8");
const show = app.slice(app.indexOf("const reveal ="),app.indexOf("function useHold"));
function turn(game,ph,t,opts={}) {
  const sounds=[], jobs=new Map();
  const useShow=new Function("document","useRef","useEffect","setTimeout","clearTimeout","sfx","buzz","pauseBand","stage","holds",
    show+"\nreturn useShow;")({documentElement:{classList:{contains:()=>true}}},()=>({}),
      fn=>{const stop=fn(); if(opts.cancel) stop?.();}, f=>{jobs.set(f,f);return f;}, f=>jobs.delete(f),
      n=>sounds.push(n),()=>{},()=>{},{},()=>false);
  useShow({S:{game},g:{ph,t,to:t,acting:ph==="do",pair:[t],since:0},sess:{now:()=>0,...opts},me:"a"},false);
  for(const fn of jobs.values()) fn();
  return sounds;
}
for(const [game,ph] of [["spy","talk"],["king","do"],["sheep","play"],["mine","play"],["king","king"],["liar","bid"]]){
  assert.deepEqual(turn(game,ph,"a"),["ding"],game+" "+ph);
  assert.deepEqual(turn(game,ph,"b"),[]);
  for(const key of ["fan","screen","cancel"]) assert.deepEqual(turn(game,ph,"a",{[key]:true}),[]);
}
// 深聊改成全桌自由聊，不再點名。
for(const opts of [{},{screen:true},{fan:true},{cancel:true}]) assert.deepEqual(turn("deep","talk","a",opts),[]);
assert.deepEqual(turn("stroke","draw","a"),[]);
const browser = await chromium.launch({headless:true, executablePath:bin, args:["--mute-audio","--disable-background-networking"]});
try {
  const page = await browser.newPage({serviceWorkers:"block"});
  await page.route("**/*", r => r.fulfill({contentType:"text/html",body:"<title>離線波形</title>"}));
  await page.goto("http://127.0.0.1:18943/?guest=量測");
  const rows = await page.evaluate(async ({source,NOTE,TUNES}) => {
    localStorage.setItem("ht.mute","1");
    const build = new Function("NOTE","window","localStorage","addEventListener","document","Math","globalThis","Date",source + `
      unlock();
      return {S,SONG,sfx,setMuted,unlock,music,duck,bandAt(score,k,w) {
        if (!mg) { mg=ac.createGain(); mg.connect(bus()); mg.gain.value=score.v || .34; }
        band(score,k,w,!!score.v);
      }};
    `);
    const rate=44100, rows=[];
    // 對整段訊號補零做頻譜，統計低於 200 Hz 的能量比例
    function spectrum(data) {
      const N=2**Math.ceil(Math.log2(data.length)), x=new Float64Array(N), y=new Float64Array(N);
      x.set(data);
      for(let i=1,j=0;i<N;i++){
        let b=N>>1;
        while(j&b){j^=b;b>>=1;}
        j^=b;
        if(i<j) [x[i],x[j]]=[x[j],x[i]];
      }
      for(let h=1;h<N;h*=2) for(let i=0;i<h;i++){
        const a=Math.PI*i/h,c=Math.cos(a),s=Math.sin(a);
        for(let j=i;j<N;j+=2*h){
          const k=j+h,u=x[k]*c-y[k]*s,v=x[k]*s+y[k]*c;
          x[k]=x[j]-u;y[k]=y[j]-v;x[j]+=u;y[j]+=v;
        }
      }
      let all=0,low=0,max=0,hz=0;
      for(let i=0;i<N/2;i++){
        const p=x[i]**2+y[i]**2;
        all+=p;
        if(i*rate/N<200) low+=p;
        if(p>max){max=p;hz=Math.round(i*rate/N);}
      }
      return {hz,low:Math.round(100*low/(all||1))};
    }
    async function render(name,run,muted=false,seconds=1.8){
      const ctx=new OfflineAudioContext(1,Math.ceil(rate*seconds),rate);
      const events=[], math=Object.create(Math);
      let time=0,ended=0,nodes=0,disconnected=0,seed=4321,starts=0;
      let state="running",resumes=0,opens=0,now=100;
      const listeners={},doc={hidden:false,addEventListener(k,f){listeners[k]=f;}};
      math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      const proxy=new Proxy(ctx,{get(o,k){
        if(k==="currentTime") return time;
        if(k==="state") return state;
        if(k==="resume") return ()=>{resumes++;};
        if(k==="close") return ()=>{state="running";};
        if(typeof o[k]!=="function") return o[k];
        if(!k.startsWith("create")) return o[k].bind(o);
        return (...args)=>{
          const node=o[k](...args);
          nodes++;
          if(node.start){
            node.addEventListener("ended",()=>ended++);
            for(const [key,delta] of [["start",1],["stop",-1],["disconnect",0]]){
              const fn=node[key].bind(node);
              node[key]=(...a)=>{
                if(delta===1) starts++;
                if(delta) events.push([a[0],delta]); else disconnected++;
                return fn(...a);
              };
            }
          }
          return node;
        };
      }});
      const player=build(NOTE,{webkitAudioContext:function(){opens++;return proxy;}},
        {getItem:key=>muted?localStorage.getItem(key):null,setItem(){}},doc.addEventListener,doc,math,{document:doc},{now:()=>now});
      if(name==="lifecycle"){
        const check=(ok,msg)=>{if(!ok) throw Error(msg);};
        listeners.touchend({});
        check(!opens && !nodes,"靜音時建立音訊圖");
        state="suspended";
        player.setMuted(false);
        check(opens===1 && resumes===1,"首次解鎖");
        state="running";
        ctx.dispatchEvent(new Event("statechange"));
        doc.hidden=true;listeners.visibilitychange();
        const before=nodes;
        player.sfx("dice");
        check(nodes===before,"背景音效");
        state="interrupted";
        doc.hidden=false;listeners.visibilitychange();
        check(resumes===2,"回到前景");
        now+=700;listeners.touchend({});
        check(opens===2,"來電後無回應，下一次手勢重建");
        player.setMuted(true);
        const count=nodes;
        player.sfx("dice");player.music("menu");listeners.click({});
        check(nodes===count && opens===2,"再次靜音");
        player.music(null);
      }
      run(player,t=>time=t);
      const data=(await ctx.startRendering()).getChannelData(0);
      await new Promise(resolve=>setTimeout(resolve,0));
      let peak=0,sq=0,first=-1,last=-1,live=0,max=0;
      for(const [,d] of events.sort((a,b)=>a[0]-b[0]||a[1]-b[1])) max=Math.max(max,live+=d);
      for(let i=0;i<data.length;i++){
        const a=Math.abs(data[i]);
        peak=Math.max(a,peak);sq+=a*a;
        if(a>=.0001){if(first<0)first=i;last=i;}
      }
      let edge=0;
      for(let i=0;i<12;i++) for(const j of [first+i,last-i]) edge=Math.max(edge,Math.abs(data[j]-data[j-1])||0);
      const len=Math.max(1,last-first+1);
      rows.push({name,peak,rms:10*Math.log10(sq/len),ms:Math.round(len*1000/rate),edge,
        ends:Math.max(Math.abs(data[0]),Math.abs(data[data.length-1])),nodes,max,voices:starts,ended,disconnected,
        ...(seconds<=2?spectrum(data):{})});
      return player;
    }
    const p=await render("mute",p=>p.sfx("boom"),true);
    await render("lifecycle",()=>{},true);
    for(const n of Object.keys(p.S)) await render(n,p=>n==="raceMotor"?p.sfx(n,120):p.sfx(n));
    for(const [name,score] of [...Object.entries(p.SONG),...TUNES.map(s=>[s.n,s])]){
      const step=15/score.b;
      await render("music."+name,p=>{
        for(let i=0;i<256;i++) p.bandAt(score,i,i*step);
      },false,256*step+6);
    }
    for(const mode of ["fight","burst"]) await render("mix."+mode,(p,at)=>{
      for(let i=0;i<10;i++) p.bandAt(p.SONG.fight,i,i*15/138);
      for(let i=0;i<20;i++){
        at(i*.05);
        for(let j=0;j<10;j++) for(const s of mode==="fight"?["shoot","hit","smash","boom","brush"]:["coin","combo","emote","perfect","hit","ko","glass","step"]) p.sfx(s);
      }
      at(1);p.sfx("finish");
    },false,7);
    return rows;
  },{source,NOTE,TUNES});
  console.log(JSON.stringify(rows));
  assert.equal(rows[0].nodes,0);
  assert.equal(rows[1].peak,0);
  const levels=[];
  for(const r of rows.slice(2)){
    assert.ok(r.peak>0 && r.peak<=.88,r.name);
    assert.equal(r.ended,r.voices,r.name);
    assert.equal(r.disconnected,r.voices,r.name);
    if(r.name.startsWith("mix.")) assert.ok(r.max<=40 && r.voices>=20,r.name);
    if(!r.name.startsWith("music.")&&!r.name.startsWith("mix.")){
      assert.ok(r.ends===0 && r.edge<.04,r.name);
      assert.ok(r.low<90,r.name);
      levels.push(r.rms);
    }
  }
  assert.ok(Math.max(...levels)-Math.min(...levels)<8);
  console.error("PASS",levels.length);
}finally{await browser.close();}
