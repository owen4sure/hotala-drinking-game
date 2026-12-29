import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { endings } from "./endings.mjs";
import { freePort } from "./lib/port.mjs";
const PORT = await freePort();

const kit = await import("./lib/browser.mjs").catch(e => {
  if (!e.message.startsWith("缺少")) throw e;
  console.log("SKIP 選規矩畫面",e.message);
});
if (!kit) process.exit(0);
const cases = [];
endings(c=>cases.push(c));
const server = createServer(async (q,r)=>{
  try {
    const f=resolve("."+new URL(q.url,"http://localhost").pathname.replace(/^\/$/,"/index.html"));
    if (!f.startsWith(process.cwd()+"/")) throw Error();
    const mime=({".js":"text/javascript",".html":"text/html",".css":"text/css",".png":"image/png",".woff2":"font/woff2",".svg":"image/svg+xml",".webmanifest":"application/manifest+json"})[extname(f)];
    if (!mime) throw Error();
    const body=await readFile(f);
    r.writeHead(200,{"content-type":mime});
    r.write(body);
    if (f===resolve("js/app.js")) r.write("\nexport {ctx, Play, Tv, Sip, hanging};");
    r.end();
  } catch { r.writeHead(404).end(); }
});
await new Promise(ok=>server.listen(PORT,"127.0.0.1",ok));
const base=`http://127.0.0.1:${PORT}/`;
let browser, current="載入", failed=0;
function fail(msg) { console.error(current,msg); failed++; process.exitCode=1; }
try {
  browser=await kit.chromium.launch({headless:true,executablePath:kit.bin,args:["--mute-audio","--disable-webgl","--disable-background-networking"]});
  const p=await browser.newPage({viewport:{width:375,height:553},hasTouch:true,isMobile:true,serviceWorkers:"block",reducedMotion:"reduce"});
  p.on("pageerror",e=>fail(e.stack.slice(0,400)));
  p.on("console",m=>{if(m.type()==="error") fail(m.text()+" "+m.location().url);});
  await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.fulfill({status:204,body:""}));
  await p.addInitScript(()=>{localStorage["ht.mute"]="1"; delete window.WebGL2RenderingContext;});
  await p.goto(base+"?guest=小明");
  await p.getByText("一支手機輪流玩",{exact:true}).click();
  await p.waitForFunction(()=>window.App);
  await p.evaluate(async()=>{
    const {ctx,Play,Tv,Sip,hanging}=await import("/js/app.js"), {render,html}=await import("/vendor/preact.js");
    await (await import("/js/play.js")).views();
    const root=document.getElementById("app");
    render(null,root);
    root.classList.remove("frontPage");
    document.documentElement.classList.add("no3d");
    window.showSip=()=>{
      const c=ctx(App.sess), s=c.S.sip;
      const big=c.local || c.sess.screen;
      if (!big && !s.who.includes(c.me)) return;
      render(null,root);
      App.sip={...s,big,k:s.id};
      render(html`<${Sip} c=${c}/>`,root);
      const label=root.querySelector(".sip").getAttribute("aria-label");
      const n=root.querySelector(".sip .n").innerText;
      render(null,root);
      App.sip=null;
      return {label,n,big};
    };
    window.showEnd=({v,id,now})=>{
      render(null,root);
      root.dataset.dish=v.game;
      root.style.setProperty("--hanging",hanging(v.game));
      const s=App.sess={S:v,mode:v.mode,me:id,screen:id==="tv",now:()=>now+30000,on:()=>()=>{}};
      const c=ctx(s);
      render(html`<${s.screen?Tv:Play} c=${c}/>`,root);
    };
  });
  await p.clock.install();
  // 每款挑人最多的一種結局，輪到自己定規矩時，不必捲動就要按得到
  const best={};
  for (const x of cases) if (x.v.mode==="room" && x.id!=="tv" && !x.v.cup && x.v.players.some(p=>p.id===x.id&&p.on)) {
    const old=best[x.v.game]; if (!old || x.v.players.length>old.v.players.length) best[x.v.game]=x;
  }
  let n=0;
  for (const [width,height] of [[375,553],[360,640],[667,375],[844,390]]) {
    await p.setViewportSize({width,height});
    for (const [k,x] of Object.entries(best)) {
      const v=structuredClone(x.v); v.sip=null;
      while (v.players.length<10) { const q={...v.players[0],id:"zz"+v.players.length,name:"十個字的名字測試"+v.players.length}; v.players.push(q); }
      v.law={id:"L",ph:"pick",by:x.id,c:["甲","乙","丙"]};
      if (v.g.rdy) v.g.rdy={};
      current=`${k} ${width}x${height}`;
      if (k === "timer") {
        const clash = await p.evaluate(a => {
          const sip = { who:[a.id], n:1, id:"test" };
          App.sip = sip;
          window.showEnd(a);
          const open = () => !document.querySelector(".lawb") || !!document.querySelector(".lawb:not(:disabled)"), mine = open(); // 留在原位、先不能按
          App.sip = null;
          App.cheers = { ...sip, who:[a.v.players.find(p => p.id !== a.id).id] };
          window.showEnd(a);
          const other = open();
          App.cheers = null;
          return mine || other;
        }, {...x,v});
        if (clash) fail("喝酒或點名還沒收，規矩鍵要留在原位但不能按");
      }
      await p.evaluate(a=>window.showEnd(a),{...x,v}); await p.clock.runFor(120);
      let r; for(let t=0;t<10;t++) { r=await p.evaluate(()=>{const b=document.querySelector(".lawb.go"); if(!b) return "沒有選規矩的按鈕";
        const hit=(e,t)=>{const q=e.getBoundingClientRect(),h=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2); if(!(h&&(h===e||e.contains(h)))) return t+"被蓋住 "+((h?h.tagName+"."+h.className+" "+h.id:"空")+JSON.stringify(q)); if(q.height<44) return t+"太矮 "+q.height; if(q.left<0||q.right>innerWidth+1) return t+"超出畫面"; if(e.scrollWidth>e.clientWidth+2) return t+"文字超出";};
        const m=document.querySelector(".readyDock>.b:not(.pap)"); return hit(b,"選規矩")||(m?hit(m,"準備"):"沒有準備鍵")||"";}); if(!r) break; await new Promise(ok=>setTimeout(ok,100)); await p.clock.runFor(100); } // 畫布量完尺寸才定位，給一秒
      if (r) fail(r); n++;
      if (process.env.SHOT&&["stroke","cipher","draw"].includes(k)) await p.screenshot({path:`${process.env.SHOT}/law-${k}-${width}.png`});
    }
  }
  if(!failed) console.log(`選規矩按鈕 ok，${n} 個畫面`);
} finally { await browser?.close(); server.close(); }
