// 倒數時就看得到大家站哪：位置和開始那一刻一樣、倒數只留方向，離席不重排
import { Table, freshState } from "../shared/engine.js"; import { Live } from "../shared/live.js";

// 每款用同一指跨過倒數，不重新按下。相撲保留放開才撞的操作。
async function heldControls(browser,base) {
  const {strict:assert}=await import("node:assert");
  const failures=[];
  for(const kind of ["brawl","tank","gun","dodge","floor","tag","seat","sumo","snake","race2"]) {
    const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:"block"});
    page.setDefaultTimeout(5500);
    try {
      await page.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
      await page.addInitScript(()=>localStorage.setItem("ht.mute","1"));
      await page.goto(base+"?guest=小林");
      await page.getByText("跟電腦練",{exact:true}).first().click();
      await page.waitForSelector(".practiceSeats");
      await page.evaluate(k=>{
        const s=App.sess;
        s.act("lob",k);s.act("start");
        if(s.S.g.ph==="ready")s.act("go");
        window.packets=[];
        const send=s.live.bind(s);
        s.live=m=>{packets.push([s.S.g.ph,m]);return send(m);};
      },kind);
      await page.waitForSelector(".arc canvas");
      await page.waitForTimeout(550);
      const c=await page.context().newCDPSession(page);
      const touch=(type,touchPoints)=>c.send("Input.dispatchTouchEvent",{type,touchPoints});
      const right=["brawl","tank","gun","floor"].includes(kind)?[{id:2,x:757,y:310}]:[];
      await touch("touchStart",[{id:1,x:84,y:300},...right]);
      await touch("touchMove",[{id:1,x:158,y:276},...right]);
      await page.waitForTimeout(130);
      const before=await page.evaluate(()=>{
        const s=App.sess,b=(s.L.w.b||s.L.w.s)[s.me];
        return [s.S.g.ph,b.x,b.y];
      });
      assert.equal(before[0],"count");
      await page.waitForTimeout(150);
      await page.evaluate(()=>{
        const s=App.sess,b=(s.L.w.b||s.L.w.s)[s.me];
        window.heldStill=[b.x,b.y];
        s.T.S.g.due=Date.now()-1;s.T.pump();s.changed();
      });
      if(kind==="sumo"){await page.waitForTimeout(180);await touch("touchEnd",[]);}
      await page.waitForTimeout(450);
      const [pos,packets]=await page.evaluate(()=>[heldStill,window.packets]);
      assert.deepEqual(pos,before.slice(1));
      assert(!packets.some(([ph,m])=>ph==="count" && ["f","jump","d"].includes(m.k)));
      const sent=packets.filter(([ph])=>ph==="play").map(row=>row[1]);
      const active=kind==="sumo"?sent.some(m=>m.k==="d"):sent.some(m=>m.k==="i" && (kind==="snake"?m.u && m.a<0:m.x>.1));
      assert(active,JSON.stringify(sent.slice(0,4)));
      if(right.length)assert(sent.some(m=>m.k===(kind==="floor"?"jump":"f")),JSON.stringify(sent.slice(0,6)));
      console.log("倒數接手 PASS",kind);
    } catch(error) {
      failures.push(kind); console.error("倒數接手 FAIL",kind,error.message.slice(0,300));
    } finally { await page.close(); }
  }
  assert.deepEqual(failures,[]);
}
if(process.env.HELD && process.env.PORT){
  const {chromium,bin}=await import("./lib/browser.mjs");
  const browser=await chromium.launch({executablePath:bin,args:["--mute-audio","--disable-webgl"]});
  try { await heldControls(browser,"http://127.0.0.1:"+Number(process.env.PORT)+"/"); }
  finally { await browser.close(); }
}

let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("✗", m); } }, wait = ms => new Promise(r => setTimeout(r, ms));
const POS = { snake: m => m.s.map(s => [s[0], s[1], s[2]]), def: m => (m.b || m.p).map(b => [b[0], b[1], b[2]]) };
const got = async o => { for (let i = 0; i < 200 && !o.length; i++) await wait(25); };
await Promise.all(["brawl", "tag", "seat", "tank", "splash", "dodge", "gun", "floor", "snake"].map(async k => {
  const T = new Table(freshState("room")), out = []; for (let i = 0; i < 5; i++) T.addPlayer("p" + i, "玩家" + i, [0, 0]); T.S.host = "p0"; T.act("p0", "lob", k); T.act("p0", "start"); if (T.S.g.ph === "ready") T.act("p0", "go", null, T.S.g.r); ok(T.S.g.ph === "count", k + " 沒有倒數 " + T.S.g.ph);
  const L = new Live(T, m => out.push(m), () => {}); L.sync(); await got(out); const a = out.at(-1), pos = POS[k] || POS.def; ok(out.length >= 1 && a.k === k && (k === "seat" || a.r === T.S.g.r) && !a.e.length, k + " 倒數時沒送位置"); ok(pos(a).filter(v => v[0].startsWith?.("p")).length >= 5, k + " 有人沒出現 " + JSON.stringify(pos(a)).slice(0, 120));
  const input = { r:T.S.g.r, rd:a.rd, a:1, n:1, x:1, y:0 };
  L.msg("p0", { ...input, k:"i" }); L.msg("p0", { ...input, k:"f", s:1 });
  out.length=0; await got(out);
  ok(!out[0].e.length && !L.w.t && !L.w.balls?.some(v=>v.id==="p0"), k+" 倒數攻擊或計時");
  ok(JSON.stringify(pos(out[0]))===JSON.stringify(pos(a)), k+" 提前走動");
  ok((k==="dodge" ? L.w.b.p0 : L.held.get("p0"))?.n===1,k+" 沒收到方向");
  const w = L.w;  out.length = 0; await got(out); const c = out.at(-1), w2 = L.w; ok(w2 === w, k + " 沒人走卻重排"); T.S.g.due = 1; T.pump(); ok(T.S.g.ph === "play", k + " 沒開始"); L.sync(); ok(L.w === w2 && !L.pre, k + " 開始後換了場地"); L.sync(); ok(L.w === w2, k + " 重複同步換了場地"); out.length = 0; await got(out);
  const d = out[0], far = Math.max(...pos(d).map((v, i) => Math.hypot(v[1] - pos(c)[i][1], v[2] - pos(c)[i][2]))); ok(far < 30, k + " 開始時跳了 " + far); L.stop(); { const Q = new Table(freshState("room")); for (let i = 0; i < 5; i++) Q.addPlayer("p" + i, "玩家" + i, [0, 0]); Q.S.host = "p0"; Q.act("p0", "lob", k); Q.act("p0", "start"); if (Q.S.g.ph === "ready") Q.act("p0", "go", null, Q.S.g.r); const M = new Live(Q, () => {}, () => {}); M.sync(); const a = M.w; Q.drop("p4", false, true); M.sync(); ok(M.w && M.w === a, k + " 有人走了不應重排"); Q.S.g.due = 1; Q.pump(); M.sync(); M.last-=34; M.loop(); // 離席後保留角色，原玩家不能再控制。
    const body=M.w?.b?.p4 || M.w?.s?.p4;
    ok(Q.S.g.ph==="play" && !M.pre && body && !Q.active("p4") && M.auto.has("p4") && Q.cover.ids.has("p4"),k+" 離席補位");
    const before=JSON.stringify(body);
    M.msg("p4",{...input,k:"i",r:Q.S.g.r,n:2});
    ok(before===JSON.stringify(body),k+" 離席後仍能操作"); M.stop(); } T.S.g.ph = "end"; L.sync(); ok(!L.w && !L.tm, k + " 結束沒停");
}));
// 固定送三秒搖桿，保留最後 1 ms 給第一個正式畫格。
const kinds = ["brawl","gun","splash","tag","seat","tank","floor","dodge"];
for (const delay of [16,145]) {
  let worst=0;
  for (const kind of kinds) {
    const T=new Table(freshState("room"));
    for(let i=0;i<4;i++) T.addPlayer("p"+i,"朋友"+i,[0,0]);
    T.act("p0","lob",kind); T.act("p0","start");
    if(T.S.g.ph==="ready") T.act("p0","go",null,T.S.g.r);
    const L=new Live(T,()=>{},()=>{});
    L.sync(); clearInterval(L.tm);
    const b=L.w.b.p0, start=[b.x,b.y], clock=Date.now, epoch=L.last;
    let t=0, distance=0;
    try {
      Date.now=()=>epoch+t;
      const queue=[];
      for(t=0;t<=3000;t+=10) {
        if(!(t%200)) {
          const a=(t/200|0)%4;
          queue.push([t+delay+(delay>100 && a===1?80:0),{ k:"i", n:t+1, rd:L.w.rd, r:T.S.g.r, x:[1,0,-1,0][a], y:[0,1,0,-1][a] }]);
        }
        while(queue.length && queue[0][0]<=t)L.msg("p0",queue.shift()[1]);
        if(t%30===0)L.loop();
        distance=Math.max(distance,Math.hypot(b.x-start[0],b.y-start[1]));
      }
      ok(distance===0 && !L.w.t,kind+" 倒數位移或計時錯誤");
      const x=b.x,y=b.y;
      t=3000; T.S.g.due=1; T.pump(); L.sync();
      t++; L.loop();
      const p=L.w.b.p0;
      const delta=Math.hypot(p.x-x,p.y-y);
      ok(delta<2 && p.mx===-1 && p.my===0,kind+" 開場跳動 "+delta);
      worst=Math.max(worst,delta);
    } finally { Date.now=clock; L.stop(); }
  }
  console.log(delay,"ms 八款伺服器交接最大位移",worst.toFixed(3));
}
console.log(bad ? `倒數：${bad} 個問題` : `倒數 ${n} 項 ok`); if (bad) process.exit(1);

// 指定本機 Playwright 和靜態站才做實機畫布量測。
if (process.env.PW && process.env.PORT) {
  const { chromium } = await import(process.env.PW);
  const { strict: assert } = await import("node:assert");
  const browser = await chromium.launch({executablePath:process.env.CHROME,headless:true, args:["--mute-audio","--disable-background-networking","--disable-webgl"]});
  const base = "http://127.0.0.1:"+Number(process.env.PORT)+"/";
  try {
    for (const [width,height,count] of [[375,553,10],[360,640,10],[390,760,4],[844,390,4]]) {
      const p = await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,serviceWorkers:"block",reducedMotion:"reduce"});
      await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
      const errors=[];
      p.on("pageerror",e=>errors.push(e.message));
      await p.addInitScript(()=>{
        localStorage.setItem("ht.mute","1");
        window.framesSeen=[];
        const proto=CanvasRenderingContext2D.prototype;
        let pad;
        for(const method of ["lineTo","ellipse"]){
          const original=proto[method];
          proto[method]=function(x,y,...rest){
            if(this.canvas.matches(".wideGame>canvas")){
              const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
              if(method==="lineTo" && x>0 && x<w*.22 && Math.abs(y-h+16)<.01)pad=[x,y];
              if(method==="ellipse" && x>w*.7 && y>h*.5 && rest[0]>30 && rest[0]===rest[1] && this.fillStyle==="#852509")
                window.framesSeen.push([w,h,...pad,x,y,rest[0]]);
            }
            return original.call(this,x,y,...rest);
          };
        }
      });
      await p.goto(base+"?guest=阿良");
      await p.getByText(/跟電腦/).first().click();
      await p.waitForSelector(".lob .dish");
      await p.evaluate(()=>document.fonts.ready);
      if(process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+"/"+width+"menu.png"});
      assert.deepEqual(await p.locator(".dish b").evaluateAll(bs=>bs.filter(b=>b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1).map(b=>b.innerText)),[]);
      await p.evaluate(n=>{
        const s=App.sess;
        for(let i=s.T.ids.length;i<n;i++)s.T.addPlayer("guest"+i,"朋友"+i,[0,0],true);
        s.act("lob","splash");
      },count);
      await p.waitForTimeout(450);
      await p.evaluate(()=>App.sess.act("start"));
      await p.waitForTimeout(1100);
      const snap=async key=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"/"+width+key+".png"});};
      await snap("count");
      const first=await p.evaluate(()=>framesSeen.length);
      // 同一根手指滑過四個箭頭，逐點比對亮色像素與伺服器方向。
      const c=await p.context().newCDPSession(p);
      const [w,h,,,right,y,r]=await p.evaluate(()=>framesSeen[0]);
      let held=false;
      for(const [dx,dy] of [[0,1],[-1,0],[0,-1],[1,0]]) for(const v of [-.24,0,.24]) {
        const a=w-right+r*(dx*.84-dy*v), b=y+r*(dy*.84+dx*v);
        const rect=await p.locator(".wideGame canvas").boundingBox();
        const point=width<height?{x:rect.x+rect.width-b,y:rect.y+a}:{x:rect.x+a,y:rect.y+b};
        await c.send("Input.dispatchTouchEvent",{type:held?"touchMove":"touchStart",touchPoints:[point]});
        held=true;
        await p.waitForFunction(([x,y,r,u,v])=>{
          const session=App.sess, body=session.L.w.b[session.me];
          const ctx=document.querySelector(".wideGame canvas").getContext("2d");
          const [red,green,blue]=ctx.getImageData(x+u*r*.55,y+v*r*.55,1,1).data;
          window.measured=[x,y,r,u,v,red,green,blue,body.mx,body.my,session.S.g.ph,ctx.canvas.width,ctx.canvas.clientWidth];
          const held=session.L.held.get(session.me);
          const correct=session.L.pre ? held?.x===u && held.y===v && !body.mx && !body.my : body.mx===u && body.my===v;
          return red>145 && green>112 && green>blue*2 && correct;
        },[w-right,y,r,dx,dy],{timeout:1000}).catch(async e=>{console.log(await p.evaluate(()=>window.measured));await snap("failed");throw e;});
      }
      await p.waitForFunction(()=>{
        const s=App.sess,b=s.L.w.b[s.me];
        return !s.L.pre && b.mx===1 && b.my===0;
      },null,{timeout:5000});
      await c.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await p.waitForSelector(".wideGame:not(.teaching)",{timeout:5000});
      await p.waitForTimeout(450);
      await snap("play");
      const frames=await p.evaluate(()=>framesSeen);
      console.log(width,height,count,frames.length,frames[0],errors);
      assert.deepEqual(errors,[]);
      assert(first>0 && frames.length>first);
      assert.equal(await p.locator(".wideGame.teaching").count(),0);
      for(const frame of frames)assert.deepEqual(frame,frames[0]);
      await p.close();
    }
  } finally { await browser.close(); }
}
