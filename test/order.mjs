import assert from "node:assert/strict";
import { newOrder, orderStep, pickDish, ORDER_LIMIT } from "../shared/mini.js";
for(let seed=0;seed<400;seed++){
  const all=[newOrder(seed),newOrder(seed),newOrder(seed),newOrder(seed)];
  let total=0, beat=1;
  for(let n=1;n<=3;n++){
    const a=all[0], answer=a.list;
    assert.equal(a.round,n); assert.equal(answer.length,n+3);
    assert(a.beat<beat); beat=a.beat;
    answer.forEach((v,i)=>assert.notEqual(v,answer[i-1]));
    for(const [idx,w] of all.entries()){
      assert.deepEqual(w.list,answer);
      assert.equal(pickDish(w,answer[0]),undefined);
      for(let i=0;i<answer.length;i++){
        assert.equal(w.ph,"call");assert.equal(w.call,i);orderStep(w,w.left);
      }
      assert.equal(w.ph,"answer");assert.equal(w.left,3);
      if(idx<2) {
        for(const id of answer) {orderStep(w,idx?.47:.28);assert.equal(pickDish(w,id),true);}
        assert.equal(w.ph,"clear");assert.equal(w.score,total+answer.length);
      } else {
        assert.equal(pickDish(w,answer[0]),true);
        if(idx===2) {assert.equal(pickDish(w,(answer[1]+1)%6),false);assert.equal(w.ph,"wrong");}
        assert.equal(w.score,n);
      }
      orderStep(w,w.left);
      assert.equal(w.ph,"reveal");assert.equal(w.results[n-1],[0,0,2,-2][idx]);
      assert(Math.abs(w.time-(7*n-1.4))<1e-6);
      orderStep(w,w.left);
    }
    total+=answer.length;
  }
  assert(all.every(w=>w.ph==="end" && Math.abs(w.time-ORDER_LIMIT)<1e-6));
}
console.log("400 組種子同步三輪，順序、點錯、超時、揭曉通過");

// 共機沿用同樣拍數和答題時間，每一手重新報菜。
{
  const {seatSeed,orderBot}=await import("../shared/mini.js");
  const g={seed:7819,ids:["a","b","c","d"]};
  const hands=g.ids.map(id=>newOrder(seatSeed(g,id,true)));
  for (let r=1;r<=3;r++) {
    assert.equal(new Set(hands.map(w=>w.list.join())).size,4);
    for(const w of hands) {
      assert.equal(w.round,r); assert.equal(w.list.length,r+3);
      orderStep(w,7);
    }
  }
  let state=18,full=0;
  const T={rnd:n=>(state=state*16807%2147483647)%n};
  for(let i=0;i<300;i++){
    const [,score,end,steps]=orderBot(T,{seed:i});
    assert.equal(end,ORDER_LIMIT*1000);
    assert(steps.every(([t,n])=>t<=end && n<=15));
    if(score===15) full++;
  }
  assert(full>0 && full<100);
}

// 同桌每人都拿不同順序，其他裝置不能取得對照表。
{
  const {Table,freshState}=await import("../shared/engine.js");
  for(const mode of ["room","local"]) {
    const T=new Table(freshState(mode)),n=mode==="local"?4:12;
    for(let i=0;i<n;i++) T.addPlayer("p"+i,"客人"+i,[0,0]);
    T.act("p0","lob","order"); T.act("p0","start");
    const views=T.ids.map(id=>T.viewFor(id).g);
    assert(views.every(v=>!v.menus && Number.isInteger(v.menu)));
    const tv=T.viewFor("tv").g;
    assert(!tv.menus && tv.menu==null);
    for(let seed=0;seed<300;seed++) {
      const hands=views.map(v=>newOrder(seed,v.menu));
      for(let r=1;r<=3;r++){
        assert.equal(new Set(hands.map(w=>w.list.join())).size,n);
        for(const w of hands){
          assert.equal(w.beat,2.6/(r+3));
          assert(w.list.every((d,i)=>d>=0 && d<6 && d!==w.list[i-1]));
          orderStep(w,7);
        }
      }
    }
  }
}
