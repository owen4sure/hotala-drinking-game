// 離線瀏覽器驗收，NODE_PATH 可指定既有的 Playwright
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { chromium, bin } from "./lib/browser.mjs";
import { freePort } from "./lib/port.mjs";
const PORT = await freePort();
const server = createServer(async (req, res) => {
  try {
    const path = resolve("." + new URL(req.url, "http://localhost").pathname.replace(/^\/$/, "/index.html"));
    if (!path.startsWith(process.cwd() + "/")) throw Error();
    const data = await readFile(path);
    res.setHeader("Content-Type", ({ ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".svg":"image/svg+xml", ".woff2":"font/woff2" })[extname(path)] || "application/octet-stream");
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(PORT, "127.0.0.1", done));
const base = "http://127.0.0.1:" + server.address().port, dir = process.env.SHOTS;
let browser;
try {
  browser = await chromium.launch({ executablePath:bin, args:["--mute-audio","--disable-webgl"] });
  const p = await browser.newPage({ hasTouch:true, reducedMotion:"reduce", serviceWorkers:"block", viewport:{width:375,height:553} });
  p.setDefaultTimeout(3500);
  const failures = [], ratios = new Set();
  const ax = await p.context().newCDPSession(p);
  let names = 0;
  await p.route("**/*", r => r.request().url().startsWith(base + "/") ? r.continue() : r.abort());
  p.on("console",m=>{if(m.type()==="error"&&m.text().includes("畫面出錯")) console.log(m.text().slice(0,380))});
  await p.addInitScript(() => {
    localStorage["ht.mute"] = "1";
    localStorage["ht.names"] = JSON.stringify(Array.from("甲乙丙丁戊己庚辛壬癸", s => "玩家" + s));
  });
  p.on("pageerror", e => failures.push(e.message));
  const fontRequests = [];
  p.on("request", r => { if (r.url().includes("fonts.googleapis.com")) fontRequests.push(r.url()); });
  // 首屏先畫，再放行外部樣式。
  let release;
  const styles = new Promise(done => { release = done; });
  await p.route("**/css/app.css", async r => { await styles; await r.continue(); }, {times:1});
  await p.goto(base + "/?guest=阿明", {waitUntil:"commit"});
  await p.locator("#open").waitFor();
  const boxes = () => p.evaluate(()=>Array.from(document.querySelectorAll(".logo h1,.logo p,#open,#number")).map(e=>{
    const r=e.getBoundingClientRect();
    return [r.x,r.y,r.width,r.height].map(Math.round);
  }));
  const initial = await boxes();
  release();
  await p.waitForFunction(()=>document.querySelector('link[href="css/app.css"]').media==="all");
  if(JSON.stringify(initial)!==JSON.stringify(await boxes())) failures.push("首頁跳動");
  const act = (a,x) => p.evaluate(([a,x]) => App.sess.act(a,x),[a,x]);

  function audit() {
    const root = document.querySelector(".sheet,.sip") || document.querySelector("#app");
    const rgb = s => s.match(/[\d.]+/g).map(Number);
    const over = (a,b,t=a[3] ?? 1) => b.slice(0,3).map((v,i)=>a[i]*t+v*(1-t));
    const lum = a => a.reduce((sum,x,i) => sum+[.2126,.7152,.0722][i]*(x<=10.314 ? x/3294.6 : ((x/255+.055)/1.055)**2.4),0);
    const errors = new Set(), pairs = new Set(), buttons = [];
    let ranks = 0;
    for(const e of root.querySelectorAll("*")) {
      if(e.id==="roundNotice" || !(e instanceof HTMLElement) || !e.offsetWidth || !e.offsetHeight) continue;
      if(e.closest("details:not([open])") && !e.matches("summary")) continue;
      const s = getComputedStyle(e), r = e.getBoundingClientRect(), id = e.tagName+"."+e.className+"@"+e.parentElement.className.split(" ")[0];
      if(s.visibility!=="visible") continue;
      if(e.matches("button,summary,input")) {
        if(r.width<43.99 || r.height<43.99) errors.add("size "+id+" "+r.width+"x"+r.height);
        if(e.matches("button") && !(e.innerText.trim() || e.getAttribute("aria-label") || e.querySelector("[aria-label],img[alt]:not([alt=''])"))) errors.add("name "+id);
        for(const [a,b] of buttons) {
          if(e.closest(".scr,.nameFields,.cupBody") !== b[1]) continue;
          if(e.closest(".findBar") !== b[2] || !!e.closest(".stk,.foot,.readyDock,.resultDock") !== b[3]) continue;
          if(Math.max(r.left-a.right,a.left-r.right,r.top-a.bottom,a.top-r.bottom)<7.99) errors.add("gap "+id+" "+b[0]+" "+e.parentElement.className+" "+getComputedStyle(e.parentElement).gap+" "+(r.top-a.bottom));
        }
        buttons.push([r,[id,e.closest(".scr,.nameFields,.cupBody"),e.closest(".findBar"),!!e.closest(".stk,.foot,.readyDock,.resultDock")]]);
      }
      if(e.matches(".b.stk,.home>.b,.foot.go>.b,.readyDock>.b,.resultDock>.b,.sheetAction,.home>.row>.b,.readStop") && (r.bottom>innerHeight+.5 || r.top<0 || !e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))) errors.add("covered "+id);
      if(e.matches(".li li,.billList>div") && r.bottom<=(e.closest(".standings,.billList") ? innerHeight : Math.min(innerHeight,document.querySelector(".readyDock")?.getBoundingClientRect().top || Infinity)) && r.top>=0) ranks++;
      if(![...e.childNodes].some(n=>n.nodeType===3 && n.data.trim())) continue;
      // 招牌字格固定，離線黑體外框略寬，筆畫仍在格內。
      if(!e.matches(".logo h1 span") && e.scrollWidth>e.clientWidth+2 && e.clientWidth && s.overflowX!=="auto") errors.add("overflow "+id+" "+e.innerText.slice(0,10));
      let bg=[36,16,9], stack=[];
      for(let a=e;a;a=a.parentElement) stack.unshift(getComputedStyle(a));
      for(const a of stack) bg=over(rgb(a.backgroundColor),bg);
      const fg=over(rgb(s.color),bg,(rgb(s.color)[3]??1)*Number(s.opacity));
      const ratio=(lum(fg)+.05)/(lum(bg)+.05), n=Math.max(ratio,1/ratio);
      const min=parseFloat(s.fontSize)>=(+s.fontWeight>=700?18.67:24)?3:4.5;
      pairs.add([fg.map(Math.round),bg.map(Math.round),n.toFixed(2),min].join("/"));
      if(n<min) errors.add("contrast "+id+" "+n.toFixed(2)+" "+e.innerText.slice(0,7));
    }
    if(!document.documentElement.classList.contains("no3d")) errors.add("no3d");
    if(document.getAnimations().some(a=>a.effect.getTiming().iterations===Infinity && a.playState==="running")) errors.add("motion");
    return {errors:[...errors],pairs:[...pairs],ranks};
  }
  async function shot(name) {
    for(const scale of [100,130,160]) {
      await p.evaluate(x => document.documentElement.style.fontSize=x+"%",scale);
      await p.waitForTimeout(scale===100?130:45);
      const key = name+"-"+scale, info = await p.evaluate(audit);
      info.pairs.forEach(x=>ratios.add(x));
      if(scale===100) {
        const {nodes} = await ax.send("Accessibility.getFullAXTree");
        for(const node of nodes) if(!node.ignored && node.role.value==="button") {
          names++;
          if(!node.name?.value.trim()) info.errors.push("無障礙名稱");
        }
      }
      if(name==="result844" || name==="result667") {
        if(info.ranks < (scale===100?9:5)) info.errors.push("ranks");
      }
      if(info.errors.length) failures.push([key,info.errors]);
      console.log(key,info.ranks,info.errors.join("|"));
      if(dir) await p.screenshot({path:dir+"/"+key+".png"});
    }
    await p.evaluate(()=>document.documentElement.style.fontSize="100%");
  }
  async function matrix(name) {
    for(const [width,height] of [[375,553],[360,640],[390,760],[844,390],[667,375]]) {
      await p.setViewportSize({width,height});
      await shot(name+width);
    }
    await p.setViewportSize({width:375,height:553});
  }
  async function reach(selector) {
    for(const [width,height] of [[360,640],[375,553]]) {
      await p.setViewportSize({width,height});
      const players=p.locator(selector);
      if(await players.count()!==10) failures.push("人數");
      for(const b of await players.all()) {
        await b.evaluate(e=>e.scrollIntoView({block:"center"}));
        if(!await b.evaluate(e=>{
          const r=e.getBoundingClientRect();
          return [r.top+1,r.bottom-1].every(y=>e.contains(document.elementFromPoint(r.left+r.width/2,y)));
        })) failures.push(selector+" "+width);
      }
    }
  }
  await p.waitForFunction(()=>document.getElementById("dishCount").innerText.trim()==="53 款");
  await p.evaluate(async()=>{
    const {menu}=await import("/shared/look.js"),{GAMES}=await import("/shared/games.js");
    if(new Set(menu).size!==53 || Object.keys(GAMES).length!==53 || menu.some(k=>!GAMES[k]?.d || GAMES[k].how.length!==3)) throw Error("菜單或三句說明不符");
  });
  await matrix("home");
  if(fontRequests.length>1 || fontRequests.some(u=>!u.includes("&text="))) failures.push("首頁只准載入招牌三個字");
  await p.getByText("一支手機輪流玩",{exact:true}).click();
  await p.locator(".sheetAction").waitFor();
  await p.keyboard.press("Tab");
  await shot("names");
  await p.keyboard.press("Shift+Tab");
  await p.keyboard.press("Shift+Tab");
  if(!await p.evaluate(()=>document.activeElement.matches(".sheetAction:focus-visible"))) failures.push("反向 Tab");
  await p.keyboard.press("Tab");
  if(!await p.evaluate(()=>document.activeElement.matches(".sheet .hd button"))) failures.push("正向 Tab");
  await reach(".sheet .join button");
  await p.locator(".sheetAction").click();
  await matrix("menu");
  await p.getByLabel("桌邊選單").click();
  await matrix("settings");
  await p.keyboard.press("Escape");
  if(!await p.evaluate(()=>!App.sheet && document.activeElement.getAttribute("aria-label")==="桌邊選單")) failures.push("Esc");
  await p.locator(".sets summary").click();
  await p.locator(".tog button").first().click();
  await p.locator(".tog").evaluate(e=>e.scrollIntoView({block:"center"}));
  await shot("choice");
  await act("cup",["new"]);
  await shot("teams");
  await reach(".tms button:not(.tn)");
  await act("cup",["quit"]);
  // 共機改成一起指，連線投票排除自己，十一人桌才有十個選項。
  await p.evaluate(()=>{
    const s=App.sess;
    s.mode=s.T.S.mode="room"; s.fans={n:0,top:[]};
    s.T.addPlayer("guest11","玩家子",[0,0]);
    s.changed();
  });
  await act("lob","likely");
  await act("start");
  await p.locator(".players button").first().waitFor();
  await matrix("vote");
  await reach(".players button");
  await act("menu");
  await p.evaluate(()=>{App.sess.T.drop("guest11",false,true);App.sess.changed();});
  await act("lob","deep");
  await act("start");
  await p.getByLabel("桌邊選單").click();
  await p.waitForTimeout(250);
  for(const [width,height] of [[375,553],[360,640],[844,390]]) {
    await p.setViewportSize({width,height});
    await p.getByText("聊完了，看回顧",{exact:true}).evaluate(e=>e.scrollIntoView({block:"end"}));
    if(!await p.getByText("聊完了，看回顧",{exact:true}).evaluate(e=>{
      const r=e.getBoundingClientRect();
      return e.contains(document.elementFromPoint(r.x+r.width/2,r.bottom-2));
    })) failures.push("深聊結束被蓋 "+width);
  }
  await p.keyboard.press("Escape");
  await act("menu");
  await act("lob","timer");
  await matrix("wait");
  await act("start");
  await matrix("question");
  await p.waitForFunction(()=>App.sess.S.g.ph==="play",null,{timeout:5000});
  await p.evaluate(()=>{
    const s=App.sess,t=s.T,g=t.S.g;
    if(t.ids.length!==10) throw Error("十人讀秒");
    for(const [i,id] of t.ids.entries()) {
      const score=g.goal-(id===s.me?120:i*10);
      g.at=t.now()-score*10;
      t.act(id,"score",score,g.r);
    }
    s.changed();
  });
  const ready=p.locator(".resultDock>.b:not(.pap)");
  for(const delay of [0,1000,850]){
    if(delay) await p.waitForTimeout(delay);
    if(await ready.isVisible() && !await ready.isDisabled()) failures.push("結算兩秒");
  }
  await p.locator(".roundDue").waitFor({timeout:7000});
  await shot("sip");
  await p.locator(".roundDue").click();
  await shot("result");
  if(!await p.evaluate(()=>document.querySelector("#roundNotice")?.textContent.includes("你喝一口"))) failures.push("結果播報");
  for(const [width,height] of [[360,640],[390,760],[844,390],[667,375]]) {
    await p.setViewportSize({width,height});
    await shot("result"+width);
  }
  // 沿用同一局結算時鐘，驗準備名單與房主先開。
  await ready.waitFor({timeout:6500}).catch(async e=>{console.log(await p.evaluate(()=>[document.querySelector(".resultDock")?.outerHTML,document.body.innerText.slice(-130),App.sess.S.g?.ph]));throw e;});
  const pending=async n=>{
    const list=await p.evaluate(async()=>{
      const {unready}=await import("/js/play.js"),s=App.sess.S;
      return unready(s,s.g).map(p=>p.name);
    });
    if(list.length!==n) failures.push("待準備 "+n);
    const box=n===10?p.locator(".billList"):n===9?p.locator(".stillWaiting"):p.locator(".sheet p").first();
    await box.waitFor();
    const text=await box.innerText();
    if((n===2 && !text.includes("還在等"+list.join("、")+"。")) || list.some(name=>!text.includes(name))) failures.push("未列齊 "+n);
  };
  await pending(10);
  for(const [width,height] of [[360,640],[375,553],[844,390],[1280,720]]) {
    await p.setViewportSize({width,height});
    await p.waitForTimeout(160);
    const grid=await p.locator(".billList").evaluate(e=>{
      const rows=[...e.children];
      return [rows.length,rows[0].offsetTop===rows[1].offsetTop,rows.every(x=>x.scrollWidth<=x.clientWidth+1)];
    });
    if(grid[0]!==10 || grid[1]!== (width>=600 && width>height) || !grid[2]) failures.push("結算換向或名單截斷 "+width+" "+grid);
    for(const el of await p.locator(".roundBill button:visible,.resultDock button:visible").all()){
      await el.evaluate(e=>e.scrollIntoView({block:"center"}));
      if(!await el.evaluate(e=>{
        const r=e.getBoundingClientRect();
        return [r.top+2,r.bottom-2].every(y=>e.contains(document.elementFromPoint(r.left+r.width/2,y)));
      })) failures.push("結算遮擋 "+width+" "+await el.innerText());
    }
  }
  await ready.click();
  await pending(9);
  if((await p.locator(".stillWaiting").innerText()).includes(await p.evaluate(()=>App.sess.S.players.find(p=>p.id===App.sess.me).name))) failures.push("已按仍列名");
  await p.evaluate(()=>{
    const s=App.sess,t=s.T;
    for(const id of t.ids.filter(i=>i!==s.me).slice(0,7)) t.act(id,"next",null,t.S.g.r);
    t.S.g.since=s.now()-15001;
    s.changed();
  });
  await ready.waitFor();
  if(!(await ready.innerText()).includes("先開")) failures.push("房主先開");
  await ready.click();
  await pending(2);
  await p.keyboard.press("Escape");
  await p.evaluate(()=>{ App.sess.mode=App.sess.T.S.mode="local"; });
  await act("bill");
  await p.setViewportSize({width:375,height:553});
  await matrix("receipt");
  // 長名字、放大字級、等人定規矩，不能遮住存圖和換款。
  // 房主猜題的位置在結算後不能變成換款
  for (const [width,height] of [[375,553],[360,640]]) {
    await p.setViewportSize({width,height});
    await p.evaluate(()=>{
      const s=App.sess,t=s.T;
      s.mode=t.S.mode="room"; t.S.rcp=null; t.S.law=null; t.S.lawN=0;
      const shuffle=t.shuf;
      t.shuf=ids=>ids.includes(s.me)?[s.me,...ids.filter(i=>i!==s.me)]:shuffle.call(t,ids);
      t.begin("draw");
      t.shuf=shuffle;
      window.drawToEnd=stop=>{
        const g=t.S.g;
        for(let j=0;j<=t.ids.length && g.ph!=="end";j++){
          t.ink=[{group:0,h:0,w:19,p:[100,100,900,900,120,700,100,100]}];
          if(stop && g.i===g.ids.length-1) { s.ink=[...t.ink]; break; }
          for(const i of t.ids) if(i!==g.t) t.act(i,"guess",t.viewFor(i).g.options.indexOf(g.rooms[0].word),g.r);
          if(g.ph!=="recap")throw Error("畫家揭曉 "+g.ph);
          g.due=t.now(); t.pump();
        }
        s.changed();
      };
      drawToEnd(true);
    });
    const guesses=p.locator(".tray .pk.two button:enabled");
    await guesses.first().waitFor();
    const boxes=await guesses.evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().toJSON()));
    if(boxes.length!==4) failures.push("畫家四選一");
    await p.evaluate(()=>drawToEnd(false));
    const swap=p.getByText("換別款",{exact:true}).first();
    await swap.waitFor();
    if(!await swap.isDisabled()) failures.push("結算未停兩秒");
    await p.waitForTimeout(2300);
    const b=await swap.boundingBox();
    for(const guess of boxes){
    const x=guess.x+guess.width/2, y=guess.y+guess.height/2;
    if(x>=b.x && x<=b.x+b.width && y>=b.y && y<=b.y+b.height) failures.push("猜題誤觸換款 "+width);
    }
  }
  await p.evaluate(()=>{
    const s=App.sess,t=s.T;
    s.mode=t.S.mode="room";
    t.S.rcp=null;
    t.S.players.forEach((q,i)=>q.name="熱炒店老闆娘"+i);
    t.S.law=null; t.S.lawN=2;
    t.begin("draw");
    const g=t.S.g;
    drawToEnd(false);
    t.S.law.by=t.ids.find(i=>i!==s.me);
    g.since-=3000;
    s.changed();
  });
  await p.locator(".resultDock .ruleLink").waitFor();
  for(const [width,height] of [[375,553],[360,640],[390,760],[844,390]]) {
    await p.setViewportSize({width,height});
    await p.waitForTimeout(180);
    await p.evaluate(()=>{
      const els=[...document.querySelectorAll(".pan,.pan *,.resultDock,.resultDock *")];
      els.forEach(e=>e.style.fontSize="");
      const sizes=els.map(e=>parseFloat(getComputedStyle(e).fontSize));
      els.forEach((e,i)=>e.style.fontSize=sizes[i]*1.6+"px");
    });
    if(!await p.locator(".ruleLink").evaluate(e=>e.scrollWidth<=e.clientWidth+1)) failures.push("定規矩溢出 "+width);
    for(const el of await p.locator(".pan button:visible,.resultDock button:visible,.backBill").all()){
      if(!await el.evaluate(e=>{
        e.scrollIntoView({block:"center",behavior:"instant"});
        const r=e.getBoundingClientRect();
        return [r.top+2,r.bottom-2].every(y=>e.contains(document.elementFromPoint(r.left+r.width/2,y)));
      })) failures.push("畫家結算遮擋 "+width+" "+await el.innerText());
    }
  }
  // 用題庫最長的湯底，從第一行捲到最後一行。
  await p.evaluate(async()=>{
    const s=App.sess,t=s.T,{SOUP}=await import("/shared/content.js");
    const draw=t.draw;
    t.draw=()=>SOUP.reduce((a,b)=>a[2].length>b[2].length?a:b);
    t.begin("soup");
    t.draw=draw;
    const g=t.S.g;
    t.act(g.t,"start",null,g.r);
    t.act(g.t,"ans",0,g.r);
    t.act(g.t,"solved",null,g.r);
    t.act(g.t,"winner",t.next(g.t),g.r);
    t.act(t.S.law.by,"law",["set",0]);
    s.changed();
  });
  await p.setViewportSize({width:360,height:640});
  await p.locator(".ruleLink").evaluate(e=>{
    e.style.fontSize=parseFloat(getComputedStyle(e).fontSize)*1.6+"px";
    if(e.getBoundingClientRect().width>e.parentElement.clientWidth+1) throw Error("今晚規矩超出抓人鈕");
  });
  await p.locator(".finish92 .quotes92").evaluate(e=>{
    const p=e.lastElementChild;
    p.style.fontSize=parseFloat(getComputedStyle(p).fontSize)*1.6+"px";
    const r=e.getBoundingClientRect();
    e.scrollTop=0;
    if(e.firstElementChild.getBoundingClientRect().top<r.top-1) throw Error("湯底開頭被裁掉");
    e.scrollTop=e.scrollHeight;
    if(p.getBoundingClientRect().bottom>r.bottom+1) throw Error("湯底結尾被裁掉");
  });
  // 練習桌走實際射龍門流程，兩邊都有人選
  await p.goto(base + "/?guest=小林");
  await p.getByText("跟電腦練",{exact:true}).click();
  await p.waitForFunction(() => window.App?.sess?.mode === "solo");
  await act("lob","gate");
  await act("start");
  for(let rd=1;rd<=3;rd++){
    await p.waitForFunction(n=>App.sess.S.g.rd===n&&App.sess.S.g.ph==="bet",rd);
    const expected=await p.evaluate(()=>{
      const s=App.sess,t=s.T,g=t.S.g;
      t.ids.forEach((id,i)=>t.act(id,"stand",i%2?"n":"y",g.r));
      s.changed();
      return g.ids.map(id=>g.side[id]==="n"?"不射":g.outs[id]==="in"?"射進":g.outs[id]==="post"?"撞柱":"射偏");
    });
    await p.waitForTimeout(1100);
    const sides=await p.locator(".gateGame .tableList b").allInnerTexts();
    if(sides.length!==4 || expected.some((v,i)=>!sides[i].startsWith(v))) failures.push("射龍門結果 "+rd+" "+sides);
    await shot("sides"+rd);
  }
  await p.locator(".roundBill").waitFor({timeout:6000});
  await p.goto(base + "/?guest=小林");
  await p.getByText("跟電腦練",{exact:true}).click();
  await p.setViewportSize({width:844,height:390});
  await p.locator(".drinkChoice").click();
  await p.locator('.drinkChoice[aria-pressed="true"]').waitFor();
  await p.setViewportSize({width:768,height:1024});
  await act("lob","gun");
  await act("start");
  await p.locator(".advance").waitFor();
  if(await p.locator("#app").evaluate(e=>getComputedStyle(e).transform!=="none")) failures.push("選隊轉向");
  await act("go");
  await p.locator(".arc").waitFor();
  if(await p.locator(".arc.rot").count()) failures.push("平板轉向");
  await p.setViewportSize({width:375,height:667});
  // 手機直拿時橫向遊戲會轉畫布，橫拿後必須回正。
  await p.locator(".arc.rot").waitFor();
  // 畫布和排名列共同鋪滿整個螢幕，不能互蓋或留白。
  const fits = () => p.locator(".arc>canvas").evaluate(e=>{
    const arc=e.parentElement, line=arc.querySelector(".riskLine");
    if(!line) return false;
    const r=e.getBoundingClientRect(), s=line.getBoundingClientRect();
    const same=(x,y)=>Math.abs(x-y)<=1;
    return same(r.top,0) && same(r.right,innerWidth) && s.width>0 && s.height>0 &&
      (arc.classList.contains("rot")
        ? same(s.left,0) && same(s.top,0) && same(s.bottom,innerHeight) && same(r.left,s.right) && same(r.bottom,innerHeight)
        : same(s.left,0) && same(s.right,innerWidth) && same(s.bottom,innerHeight) && same(r.bottom,s.top) && same(r.left,0));
  });
  if(!await fits()) failures.push("手機直拿畫布裁切");
  await p.setViewportSize({width:844,height:390});
  await p.locator(".arc:not(.rot)").waitFor();
  if(!await fits()) failures.push("手機橫拿畫布裁切");
  await p.waitForFunction(()=>App.sess.S.g.ph==="play",null,{timeout:6500});
  await p.locator(".arc:not(.teaching)").waitFor();
  if(!await fits()) failures.push("開打後畫布未填滿");
  await p.evaluate(()=>localStorage.removeItem("ht.table"));
  await p.reload();
  await p.getByText("繼續剛剛的練習",{exact:true}).click();
  await p.locator(".toast").filter({hasText:"前幾局成績保留"}).waitFor();
  await p.goto(base + "/?guest=小林");
  await p.setViewportSize({width:375,height:553});
  // 全程用鍵盤，檢查焦點也確實落在能按到的位置。
  async function tabTo(selector) {
    await p.locator(selector).first().waitFor({timeout:6000});
    for(let i=0;i<55;i++) {
      if(await p.evaluate(q=>document.activeElement.matches(q),selector)) {
        const visible=await p.evaluate(()=>{
          const e=document.activeElement,r=e.getBoundingClientRect();
          return getComputedStyle(e).outlineStyle!=="none" &&
            e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
        });
        if(!visible) failures.push("焦點被遮住 "+selector);
        return;
      }
      await p.keyboard.press("Tab");
    }
    throw Error("Tab 找不到 "+selector);
  }
  const enter=async selector=>{ await tabTo(selector); await p.keyboard.press("Enter"); };
  await p.evaluate(()=>localStorage.setItem("ht.names",JSON.stringify(["玩家甲","玩家乙","玩家丙","玩家丁"])));
  await enter("#names");
  await enter(".sheetAction");
  await tabTo(".findLine input");
  await p.keyboard.insertText("心裡讀秒");
  await enter(".dish");
  await enter(".foot.go .b");
  for(let i=0;i<4;i++) {
    await enter(".pan .b");
    await tabTo(".readStop");
    if(dir) await p.screenshot({path:dir+"/key-timer"+i+".png"});
    await p.waitForTimeout(490+i*12);
    await p.keyboard.press(i%2?"Space":"Enter");
    await p.locator(".readStop").waitFor({state:"hidden"});
  }
  await enter(".roundDue");
  await p.locator(".resultDock").waitFor();
  await enter('[aria-label="桌邊選單"]');
  await enter(".tableTools .col>.b:not(.pap)");
  await enter(".sheet .b.red");
  await enter(".saveBill");
  await p.locator(".kp").waitFor();
  await p.keyboard.press("Tab");
  if(!await p.evaluate(()=>document.activeElement.matches(".kp .pap"))) failures.push("看圖 Tab");
  await p.keyboard.press("Escape");
  if(!await p.evaluate(()=>document.activeElement.matches(".saveBill"))) failures.push("看圖返回");
  console.log("鍵盤完成",failures);
  // 用滿桌十人餵入多人模式的長句，驗證翻本及存圖。
  await act("fresh");
  await p.evaluate(()=>{
    const s=App.sess,t=s.T;
    s.mode=t.S.mode="room";
    while(t.ids.length<10) t.addPlayer("chain"+t.ids.length,"同學"+t.ids.length,[0,0]);
    t.S.host=s.me;
    t.act(s.me,"lob","chain");
    t.act(s.me,"start");
    const g=t.S.g;
    for(let i=0;i<g.n;i++){
      for(const id of g.ids){
        const draw=t.viewFor(id).g.ph==="draw";
        t.act(id,draw?"ink":"text",draw?[[1,9,100,100,500,500]]:"大家圍著桌子吃飯突然有一隻貓衝進來搶走了魚",g.r);
      }
    }
    for(let i=0;i<g.ids.length+3 && g.ph!=="end";i++){
      if(g.ph==="poll") for(const id of g.ids) t.act(id,"funny",[g.books.findIndex(b=>b[0][0]!==id),0],g.r);
      if(g.ph!=="end"){g.due=t.now(); t.pump();}
    }
    if(g.ph!=="end") throw Error(g.ph);
    g.since-=3000;
    s.changed();
  });
  if(await p.locator(".roundBill").count()) await p.getByText("本局回顧",{exact:true}).click();
  for(const [width,height] of [[375,553],[360,640],[844,390]]) {
    await p.setViewportSize({width,height});
    await p.locator(".books .sv").click();
    await p.locator(".kp img").evaluate(e=>e.decode());
    for(const b of await p.locator(".kp button").all()) {
      if(!await b.evaluate(e=>{
        const r=e.getBoundingClientRect();
        return [r.top+2,r.bottom-2].every(y=>e.contains(document.elementFromPoint(r.x+r.width/2,y)));
      })) failures.push("存圖按鈕被蓋 "+width);
    }
    if(dir) await p.screenshot({path:dir+"/save"+width+".png"});
    await p.keyboard.press("Escape");
  }
  // 手機連線版還有加入隊伍按鈕，橫拿也要看得到兩位隊員。
  await p.evaluate(()=>{
    const s=App.sess, t=s.T;
    s.mode="solo";
    t.act(s.me,"menu");
    t.S.players.forEach((q,i)=>q.name="熱炒海瓜子加辣"+"甲乙丙丁戊己庚辛壬癸"[i]);
    t.act(s.me,"cup",["new"]);
    t.act(s.me,"cup",["teams",3]);
    s.changed();
  });
  await p.locator(".cupSet .trioTeams").waitFor();
  const visible = await p.evaluate(()=>{
    const bottom=document.querySelector(".cupBody").getBoundingClientRect().bottom;
    return Array.from(document.querySelectorAll(".trioTeams>div"),d=>
      [...d.children].filter(e=>e.querySelector("img") && e.getBoundingClientRect().bottom<=bottom).length);
  });
  if(visible.length!==3 || Math.min(...visible)<2) failures.push("橫拿分隊 "+visible);
  console.log("色組",ratios.size,"按鈕名稱檢查次數",names,"異常",failures.length);
  for(const threshold of [3,4.5]) {
    const values = [...ratios].map(x=>x.split("/")).filter(x=>+x[3]===threshold).map(x=>+x[2]);
    console.log("門檻",threshold,"最低",Math.min(...values));
  }
  if(failures.length) { console.log(failures.filter(x=>typeof x==="string")); process.exitCode=1; }
} catch(error) {
  const page=browser?.contexts()[0]?.pages()[0];
  if(page && !page.isClosed()) {
    console.log(await page.evaluate(()=>[App.sess?.S?.game,App.sess?.S?.g?.ph,document.body.innerText.slice(-300)]));
    if(dir) await page.screenshot({path:dir+"/failed.png"});
  }
  throw error;
} finally { if(browser) await browser.close(); server.close(); }
