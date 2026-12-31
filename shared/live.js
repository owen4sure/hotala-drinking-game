// 即時對戰的迴圈。伺服器房間和瀏覽器練習模式共用。
// out(msg) 是廣播；結束時把成績交回規則引擎。
import { GAMES, sideOf, battleValue, matchTotals, countSeconds } from "./games.js";
import * as A from "./arena.js";
import * as N from "./snake.js";
import * as U from "./sumo.js";
import * as TG from "./tag.js";
import * as ST from "./seat.js";
import * as TK from "./tank.js";
import * as SP from "./splash.js";
import * as DG from "./dodge.js";
import * as RC from "./race2.js";
import * as FL from "./floor.js";
import * as GN from "./gun.js";
import * as TU from "./tug.js";
import * as SH from "./shout.js";

const bots={brawl:A.botThink,tag:TG.bot,seat:ST.bot,tank:TK.bot,splash:SP.bot,race2:RC.bot,
  floor:FL.bot,dodge:DG.bot,gun:GN.bot,snake:N.botSnake,sumo:U.bot,tug:TU.bot,shout:SH.bot};
const inputs = { brawl:["f"], tank:["f"], gun:["f"], splash:["f"], dodge:["f"], race2:["gas"], floor:["jump"], sumo:["d"], tug:["h","n"], shout:["c","n"] };
const credits={dodge:["k"],tank:["k"],gun:["k"],splash:["k"],sumo:["ko"],seat:["sits"],
  snake:["len","n","k"],brawl:["cap","ko"],tug:["n"],race2:["s"],floor:[],tag:[]};
const HZ = 30, BEAT = new Set(["tug", "shout"]); // 看時間的遊戲：伺服器卡一下也不能少算
const SNAP = { sumo: U.snap, race2: RC.snap, brawl: A.snap, tag: TG.snap, seat: ST.snap, tank: TK.snap, splash: SP.snap, floor: FL.snap, dodge: DG.snap, gun: GN.snap, snake: N.snapPit }, PRE = new Set(Object.keys(SNAP));
const LIM = { X: 3000, Y: 3000, h: 4, x: 1, y: 1, a: 0, d: 3000, n: 2e9, s: 2e9, l: 5000, px: 3000, py: 3000, p: 10, tile: 4096, rd: 1e6, r: 1e9 };
export class Live {
  constructor(table, out, onChange) { this.T = table; this.out = out; this.onChange = onChange; this.kind = null; this.tm = null; this.pos = {}; }
  // 每次狀態改變後呼叫：該開就開、該停就停
  sync() {
    const S = this.T.S, g = S.g, d = S.game && GAMES[S.game], pre = g?.ph === "count" && PRE.has(d?.live), want = (g?.ph === "play" || pre) && d?.live ? d.live + g.r : null;
    // 倒數時就把場地排好、先送位置，讓每個人看到自己站哪；開始後接著用同一個場地。中途進出不重排
    const roster = want && (g.order || this.T.roster);
    const on = roster;
    const sig = want && PRE.has(d.live) ? JSON.stringify([on, g.cpu, g.A, g.B, g.tms, g.fs, g.map, g.tb]) : null;
    // 倒數和開始的局號不一樣，所以接手時看的是名單，不是局號
    if (this.pre && want && !pre && this.kind === d.live && sig === this.sig) { this.T.liveRound=g.r; this.countR = this.round; this.pre = false; this.key = want; this.at = this.last = Date.now(); this.n = 0;
      this.boost();
      for (const [id,m] of this.held) this.msg(id,{...m,r:g.r});
      this.held.clear();
      return;
    }
    if (want === this.key && (!this.pre || sig === this.sig)) return;
    this.stop(); if (!want) return;
    this.T.cover={game:g,ids:new Set(),active:new Map()};
    this.pauseFrame=null; this.firstMove=null; this.played=new Set(); this.held=new Map(); this.auto=new Set();
    this.round=g.r; this.countR=null; this.key=want; this.sig=sig; this.pre=pre;
    this.hold=this.elapsed=0; this.decision=null; this.sentVerdict=false; this.scoreKey=null; this.nextScore=0; this.fullScore=0; this.kind=d.live; this.at=Date.now();
    if (this.kind === "tug") g.order ??= [...g.A, ...g.B];
    const ids = pre ? on : (g.order || this.T.roster), cpu = Object.keys(g.cpu || {}); this.cpu = cpu;
    if (this.kind === "brawl") {
      const seats=[...ids,...cpu];
      this.w=A.newWorld(seats.map(id=>({id,f:g.fs[id],tm:sideOf(g,id)})),g.team,g.map || 0);
    }
    if (this.kind === "snake") { this.w = N.newPit([...ids, ...cpu],g.A ? id=>sideOf(g,id) : null); for (const p of this.T.S.players) if (this.w.s[p.id] && !p.bot && !p.off) this.w.s[p.id].man = 1; }
    if (this.kind === "sumo") { this.w = U.newRing([...ids, ...cpu].map((id, i) => ({ id, tm: g.A ? sideOf(g, id) : i }))); this.due = 0; }
    if (this.kind === "tag") this.w = TG.newTag([...ids, ...cpu].map(id => ({ id, f: g.fs[id], tm: sideOf(g, id) })), !!g.A, g.map || 0);
    if (this.kind === "seat") this.w = ST.newSeat([...ids, ...cpu].map(id => ({ id, f: g.fs[id], tm: sideOf(g, id) })), !!g.A, g.map || 0);
    if (this.kind === "tank") {
      this.w=TK.newTank([...ids,...cpu].map(id=>({id,tm:g.tms?.[id],fill:!!g.cpu?.[id]})),{team:!!g.A,map:g.map});
    }
    if (this.kind === "splash") this.w = SP.fromGame(g);
    if (this.kind === "race2") {
      this.w = RC.fromGame(g);
      if (!pre) this.boost();
    }
    if (this.kind === "floor") this.w = FL.fromGame(g);
    if (this.kind === "dodge") this.w = DG.fromGame(g);
    if (this.kind === "gun") this.w = GN.newGun([...ids, ...cpu].map(id => ({ id, f: g.fs[id], tm: g.tms[id] ?? 0 })), { md: g.md, n: g.nt, map: g.map || 0 });
    if (this.kind === "tug") { this.w = TU.newTug(g.A, g.B, g.seed, this.T.local); this.w.t = Math.max(0, Date.now() - g.since) / 1000; }
    if (this.kind === "shout") this.w = SH.newShout(g.A ? [g.A, g.B] : [g.order], g.pan, g.hard);
    // 補位參與場上互動，勝負和終場只看真人。
    for (const id of cpu) if (this.w.b?.[id]) this.w.b[id].fill = true;
    let seed=g.seed || 1;
    this.w.tie=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    this.w.cover=this.T.cover.active;
    this.T.liveRound=g.r;
    this.T.liveFinish=()=>this.finish();
    this.last = Date.now(); this.n = 0; this.schedule();
  }
  // 只暫停單機模擬，節拍遊戲沿用真實時間。
  schedule(hidden = this.hidden) {
    this.hidden = hidden;
    if (hidden && !BEAT.has(this.kind)) { clearInterval(this.tm); this.tm = null; }
    else if (this.kind && !this.tm) {
      this.last = Date.now();
      this.tm = setInterval(() => this.loop(), 1000 / HZ);
    }
  }
  stop(settling=false) {
    delete this.T.liveRound; delete this.T.liveFinish;
    if (!settling) delete this.T.cover;
    clearInterval(this.tm); this.tm=null; this.key=this.sig=this.kind=this.w=null; this.pre=false;
  }
  done(r) {
    const T=this.T,g=T.S.g,k=this.kind || T.S.game;
    this.stop(true);
    if (g && g.ph!=="end") {
      if (Array.isArray(r) && !r.length) T.closeRound();
      else if (this.decision) T.applyDecision(this.decision);
      else GAMES[k].over(T,g,r);
    }
    if (T.cover?.game===g) delete T.cover;
    this.onChange();
  }
  boost() {
    const g=this.T.S.g;
      if (this.launch?.game === g) {
        for (const b of this.w.list) if (this.launch.ok.get(b.id)) {
          const perfect = this.launch.ok.get(b.id) === 2;
          RC.launch(b,perfect);
          if (!this.T.P(b.id)?.bot) { this.played.add(b.id); this.T.moved(); }
          this.w.ev.push(["start", b.id, +perfect]);
        }
      }
      this.launch = null;
  }
  // 快照和排名共用同一份分數。接手期間每步只保留失分。
  reconcile() {
    const w=this.w, k=this.kind;
    if (!w.cover?.size) return;
    const bodies=w.b || w.s || w.p;
    for (const [id,limit] of w.cover) {
      const b=bodies[id];
      for (const key of credits[k]) {
        const gain=(b[key]||0)-limit[key];
        if (key==="s") {
          b.coverDistance=(b.coverDistance || 0)+Math.max(0,gain);
          limit.s=b.s;
        } else if (gain>0) {
          if (key==="k" && w.sc && (k!=="dodge" || w.team)) w.sc[b.tm]-=gain;
          if (k==="tug") w.sum[+w.B.includes(id)]-=gain;
          b[key]=limit[key];
        } else limit[key]=b[key]||0;
      }
    }
  }
  // 只換操作者。碰撞、快照、結算始終用原來的角色。
  presence(dt) {
    const T=this.T, w=this.w, bodies=w.b || w.s || w.p, now=T.now();
    const bot=bots[this.kind];
    this.reconcile();
    for (const id in bodies) {
      const b=bodies[id], p=T.P(id);
      const away=!p?.on || p.off || T.S.bench?.includes(id);
      const auto=!!p?.bot || !p || away && (!p.on || T.S.bench?.includes(id) || now-p.off>8000);
      if (away && !auto || !auto && this.auto.has(id)) {
        b.mx=b.my=0;
        if (this.kind==="race2") { b.bot=false; b.n=0; }
        if (this.kind==="gun") b.trigger=b.firing=0;
        b.delay=0;
        if (this.kind==="race2" || this.kind==="snake") b.waiting=!!away;
        this.held.delete(id);
        this.auto.delete(id); w.cover.delete(id);
      }
      if (auto && !this.pre) {
        if (b.waiting) b.waiting=false;
        if (!this.auto.has(id) && w.b && "nt" in b) b.n=b.nt=0;
        this.auto.add(id);
        // 真人離線只凍結輸入，場上仍可失分。
        if (p && !p.bot) {
          if (!w.cover.has(id)) {
            T.cover.ids.add(id);
            const limit={};
            for (const key of credits[this.kind]) limit[key]=b[key]||0;
            w.cover.set(id,limit);
            b.mx=b.my=0;
            if (this.kind==="gun") b.trigger=b.firing=0;
            this.held.delete(id);
          }
          if(this.kind==="race2") b.waiting=true;
          continue;
        }
        if (this.kind==="shout") bot(w,id,Math.random,1);
        else if (this.kind==="brawl") bot(w,id,dt,.5); else bot(w,id,dt);
      }
    }
  }
  inactive() {
    return this.T.S.g.order.filter(id=>!this.T.P(id)?.bot && !this.played.has(id));
  }
  frame() {
    this.reconcile();
    const w=this.w,k=this.kind,m=SNAP[k](w);
    const end=k==="snake" ? w.t>=N.LIMIT : k==="brawl" ? w.left<=0 : w.phase==="end" || w.end;
    return end && !this.pre ? this.announce(m) : this.standings(m);
  }
  standings(m) {
    if(this.pre || this.T.local || this.n<this.nextScore) return m;
    this.nextScore=this.n+8;
    const g=this.T.S.g,k=this.kind;
    if(k==="tug") { m.inactive=this.inactive(); return m; }
    const rows=this.rows(this.w);
    let score;
    if(k==="shout") {
      score=g.A ? GAMES.shout.over(this.T,g,rows,true).sc : g.order.map(id=>[id,-rows.tab[id][1]]);
    } else if(g.A || g.nt) score=matchTotals(this.T,g,rows);
    else score=rows.filter(b=>!g.cpu?.[b.id]).map(b=>[b.id,battleValue(k,b,rows.sc),k==="brawl"?b.ko:0]);
    const inactive=this.inactive();
    const key=JSON.stringify([score,inactive]);
    if(key!==this.scoreKey || this.n>=this.fullScore) {
      this.fullScore=this.n+60; this.scoreKey=key; m.standing=score; m.inactive=inactive;
    }
    return m;
  }
  announce(m) {
    const T=this.T,g=T.S.g;
    if (T.local) return m;
    if (!this.decision) {
      const r=this.rows(this.w);
      this.decision=GAMES[this.kind].over(T,g,r,true).decision;
      T.lockedRound=g.r;
    }
    if (this.kind==="floor" && this.w.holdVerdict && !FL.done(this.w)) return m;
    const verdict=this.decision.result, cancelled=!!verdict.cancelled;
    const publish=cancelled || !verdict.void;
    if(!this.sentVerdict && publish) {
      this.sentVerdict=true;
      const {tab,sc,avg,taps,bottom,forfeit,scoreTie,botLast,inactive,winner,sums,front,lap,idleLoss}=this.decision.result;
      m.verdict={best:this.decision.best,tab,sc,avg,taps,bottom,forfeit,scoreTie,botLast,inactive,winner,sums,front,lap,idleLoss};
    }
    if (cancelled && m.verdict) Object.assign(m.verdict,{void:true,cancelled:true,bottom:[],botLast:false,winner:null});
    if (publish) m.finishR=g.r;
    m.lose=verdict.lose;
    if (this.decision.result.teamTie) m.teamTie=true;
    const departed=T.departed();
    if (departed.length) m.departed=departed;
    if (this.kind==="dodge" && this.w.team && this.decision.result.sc) m.sc=this.decision.result.sc;
    if (this.kind==="tank" || this.kind==="dodge") m.inactive=this.decision.result.inactive || [];
    return m;
  }
  rows(w) {
    this.reconcile();
    const k=this.kind;
    if (k==="tug") return {...TU.result(w),idle:this.inactive()};
    if (k==="shout") return {...SH.result(w),idle:this.inactive()};
    let rows;
    if (k==="gun") {
      const r=GN.result(w);
      rows=Object.assign(r.tab,{sc:r.sc,kt:r.kt});
    } else if (k==="brawl") rows=Object.values(w.b).map(b=>({id:b.id,cap:b.cap,ko:b.ko,tm:b.tm,f:b.f,dmg:Math.round(b.dmg),it:b.it,out:b.out,bst:b.bst}));
    else if (k==="dodge") rows=DG.result(w,this.cpu);
    else if (k==="snake") rows=N.resultPit(w);
    else rows=({tag:TG,seat:ST,sumo:U,tank:TK,floor:FL,splash:SP,race2:RC})[k].result(w);
    if (this.firstMove && this.played.size===1) rows.nudge=true;
    if (k==="brawl" && w.left>0) rows.running=true;
    rows.idle=this.inactive();
    return rows;
  }
  finish() {
    if (this.kind==="floor" && this.w.phase==="end" && !FL.done(this.w)) return;
    // 提前收場也先鎖住末格，沿用踩空的兩秒停場。
    if (this.kind==="floor" && !this.pre && !this.decision && this.w.phase==="play") {
      this.w.holdVerdict=this.T.roster.filter(id=>this.T.active(id)).length===1;
      FL.finish(this.w,-1);
      this.out({t:"w",k:"floor",at:Date.now(),r:this.T.S.g.r,...this.frame()});
      return;
    }
    this.done(this.decision ? null : this.rows(this.w));
  }
  loop() {
    const now = Date.now(), dt = Math.min(BEAT.has(this.kind) ? 5 : .1, (now - this.last) / 1000), T = this.T, w = this.w; this.last = now; if (!w || dt <= 0) return; this.n++;
    if (T.S.g?.ph === "end") return this.stop();
    if (!this.decision) {
      if (T.S.waitBack || T.S.resumeAt) {
        if (T.now()>=(T.S.waitBack?.until || T.S.resumeAt)) {
          if (T.pump()) this.onChange();
        } else if (this.pauseFrame!==T.S.waitBack || this.n%HZ===0 || this.n<12 && this.n%4===0) {
          this.pauseFrame=T.S.waitBack;
          const snap=SNAP[this.kind] || TU.snap;
          this.out({t:"w",k:this.kind,at:now,r:T.S.g.r,...snap(w),e:[]});
        }
        return;
      }
      this.pauseFrame=null;
      this.presence(dt);
      if (!this.pre && PRE.has(this.kind) && T.S.mode==="room" && !this.played.size && (this.elapsed+=dt)>=15-1e-7) return this.finish();
    }
    if (this.pre && this.kind === "dodge") {
      if (this.n % 4 !== 1) return;
      this.out({ t:"w", k:this.kind, at:now, r:T.S.g.r, count:Math.max(1,countSeconds(this.kind,T.S.g,T.now())), ...DG.snap(w) });
      return;
    }
    if (w.b && this.kind !== "sumo" && this.kind !== "race2") for (const id in w.b) { const b = w.b[id]; if (b.n > 0 && b.nt > 1 && (b.mx || b.my)) b.mx = b.my = 0; }
    if (this.pre) {
      const kind=this.kind;
      if (this.n % 8 === 1) {
        const ev = w.ev, m = this.frame(); w.ev = ev;
        const packet = { t:"w", k:kind, at:now, r:T.S.g.r, ...m, e:[], pre:1 };
        this.out(packet);
      }
      return;
    }
    if (this.kind === "brawl") {
      if (w.left>0) {
        A.step(w,dt);
        this.out({t:"w",k:"brawl",at:now,...this.frame()});
        return;
      }
      if ((this.hold+=dt)<2-1e-8) return;
      this.finish();
    } else if (this.kind === "tag") {
      TG.step(w, dt); this.out({ t: "w", k: "tag", at: now, ...this.frame() }); if (TG.done(w)) this.finish();
    } else if (this.kind === "seat") {
      ST.step(w, dt); this.out({ t: "w", k: "seat", at: now, ...this.frame() }); if (ST.done(w)) this.finish();
    } else if (this.kind === "tank") {
      TK.step(w, dt); this.out({ t: "w", k: "tank", at: now, ...this.frame() });
      if (TK.done(w)) this.finish();
    } else if (this.kind === "splash") {
      SP.step(w, dt);
      this.out({ t: "w", k: "splash", at: now, r: T.S.g.r, ...this.frame() });
      if (SP.done(w)) this.finish();
    } else if (this.kind === "race2") {
      RC.step(w, dt); this.out({ t: "w", k: "race2", at: now, r: T.S.g.r, ...this.frame() });
      // 留足第一個彎，整桌仍沒轉向就收場。
      if (w.t >= 8 && !this.played.size && !w.list.some(b => !b.cpu && (b.steered || b.out || b.waiting))) {
        T.S.g.early = 1;
        this.finish();
      } else if (RC.done(w) && (this.hold+=dt)>=2) this.finish();
    } else if (this.kind === "floor") {
      FL.step(w, dt); this.out({ t: "w", k: "floor", at: now, r: T.S.g.r, ...this.frame() });
      if (FL.done(w)) this.finish();
    } else if (this.kind === "dodge") {
      DG.step(w,dt);
      this.out({t:"w",k:"dodge",at:now,r:T.S.g.r,...this.frame()});
      if (DG.done(w)) this.finish();
    } else if (this.kind === "gun") {
      GN.step(w, dt); this.out({ t: "w", k: "gun", at: now, ...this.frame() }); if (GN.done(w)) this.finish();
    } else if (this.kind === "snake") {
      const end = N.stepPit(w,dt);
      if (this.n%2===0 || end) this.out({ t:"w", k:"snake", at:now, ...this.frame() });
      if (end) {
        if ((this.hold+=dt)>=2) this.finish();
      }
    } else if (this.kind === "sumo") {
      for (this.due += dt; this.due >= U.DT; this.due -= U.DT) U.step(w, U.DT);
      if (w.ev.length || this.n % 3 === 0 || U.done(w)) this.out({ t: "w", k: "sumo", at: now - Math.round(this.due * 1000), ...this.frame() });
      if (U.done(w)) this.finish();
    } else if (this.kind === "tug") {
      TU.step(w, dt);
      if (w.ev.length || this.n % 3 === 0 || TU.done(w)) {
        const m=w.win!==null ? this.announce(TU.snap(w)) : this.standings(TU.snap(w));
        if (m.verdict) m.verdict.edge=this.decision.result.edge;
        this.out({ t: "w", k: "tug", at: now, ...m });
      }
      if (TU.done(w)) this.finish();
    } else if (this.kind === "shout") {
      SH.step(w, dt); if (w.ev.length || this.n % 5 === 0) this.out({ t: "w", k: "shout", at: now, ...(w.win!==null ? this.announce(SH.snap(w)) : this.standings(SH.snap(w))) }); if (SH.done(w)) this.finish();
    }
  }
  // 玩家送來的即時訊息
  msg(id, raw) {
    if (this.T.S.waitBack || this.T.S.resumeAt && this.T.S.resumeAt>this.T.now() || this.decision || this.kind==="floor" && this.w?.phase==="end" || this.T.active && !this.T.active(id) || this.T.S.g?.ph === "end") return;
    if (raw?.k === "skip" && this.kind === "race2" && this.T.S.mode === "solo") {
      const w = this.w;
      if (raw.r !== this.T.S.g.r || !w?.b[id]?.time || w.list.some(b => !b.time && !b.out && !b.cpu && !this.T.P(b.id)?.bot)) return;
      // 練習只剩電腦，照原步長跑完剩下的比賽。
      while (!RC.done(w)) {
        for (const b of w.list) if (!b.time) RC.bot(w, b.id, 1/HZ);
        RC.step(w, 1/HZ);
      }
      this.finish();
      return;
    }
    if (raw?.k === "start") {
      const { g, game } = this.T.S;
      if (game !== "race2" || g?.ph !== "count" || raw.r !== g.r || !g.order.includes(id) || !this.T.on(id)) return;
      if (this.launch?.round !== g.r) this.launch = { round:g.r, game:g, ok:new Map() };
      const left = g.due - this.T.now();
      if (!this.launch.ok.has(id)) this.launch.ok.set(id, left > 0 && left <= 720 ? (Math.abs(left - 260) <= 65 ? 2 : 1) : 0);
      return;
    }
    if (BEAT.has(this.kind) && Date.now() - this.last > 60) this.loop(); const w = this.w; if (!w || !raw || typeof raw !== "object") return;
    // 即時操作只接受本局在場者。錯誤欄位不能變成自動瞄準或滿力出手。
    const roster = w.b || w.s || w.p;
    if (roster && (!Object.prototype.hasOwnProperty.call(roster, id) || roster[id].cpu || this.cpu?.includes(id))) return;
    if (typeof raw.k !== "string" || Array.isArray(raw)) return;
    if (raw.u != null && typeof raw.u !== "boolean" && raw.u !== 0 && raw.u !== 1) return;
    const m = { k: raw.k, u: !!raw.u };
    for (const k in LIM) {
      const v = raw[k];
      if (v === undefined) continue;
      // 延遲和流水號算不出來，不能害玩家按了沒反應；方向力道錯了才整則不收
      const aux = k === "l" || k === "s" || k === "px" || k === "py";
      if (!Number.isFinite(v)) { if (aux) continue; return; }
      if (!aux && k !== "a" && Math.abs(v) > Math.max(1e4, LIM[k])) return;
      m[k] = k === "a" ? Math.atan2(Math.sin(v), Math.cos(v)) : Math.max(-LIM[k], Math.min(LIM[k], v));
    }
    if (m.r!=null && m.r!==this.T.S.g?.r) {
      if (m.k!=="i" || m.r!==this.countR || Date.now()-this.at>=1000) return;
      m.r=this.T.S.g.r;
    }
    if (this.pre) {
      if (m.k==="i") {
        this.held.set(id,m);
        if (this.kind==="dodge" && m.rd===w.rd && m.r===this.T.S.g.r) DG.input(w,id,m);
      }
      if (m.k==="halt") this.held.delete(id);
      return;
    }
    if (this.auto?.delete(id)) {
      this.reconcile(); w.cover.delete(id);
      roster[id].mx=roster[id].my=0;
      if(this.kind==="race2") roster[id].bot=false;
    }
    if (roster[id].waiting) roster[id].waiting=false;
    if (m.k === "halt") { const b = w.b && Object.hasOwn(w.b, id) && w.b[id]; if (b && "mx" in b) b.mx = b.my = 0; return; }
    if (["tank","splash","dodge","floor"].includes(this.kind) && m.rd!==w.rd ||
        ["splash","dodge","floor","race2"].includes(this.kind) && m.r!==this.T.S.g.r) return;
    const body=roster[id], events=w.ev?.length;
    let action=m.k==="i" && (this.kind==="snake" ? m.a!=null && body.alive &&
      (raw.u===undefined ? Math.abs(Math.sin((body.want-m.a)/2))>.01 : m.u) :
      this.kind==="race2" ? Math.abs(m.x)>.01 :
      this.kind!=="shout" && this.kind!=="tug" && Math.hypot(m.x||0,m.y||0)>.08);
    const prior=this.kind==="tug" ? body.n : null;
    if (this.kind === "brawl") {
      const b = w.b[id];
      if (m.k === "i") A.setInput(w, id, m.x, m.y, m.n | 0);
      if (m.k === "warn" && !b.down && Number.isFinite(m.a) && !(b.warnAt > w.t)) {
        b.warnAt = w.t + .12;
        b.quiet = 0;
        w.ev.push(["warn", id, m.a, m.d || 0, m.u]);
      }
      if (m.k === "f") action=A.fire(w, id, typeof m.a === "number" ? m.a : null, m.d, m.s, !!m.u, A.lagOf(m.l));
    }
    if (this.kind === "tag" && m.k === "i") A.setInput(w, id, m.x, m.y, m.n | 0);
    if (this.kind === "tag" && m.k === "x" && typeof raw.by === "string") TG.claim(w, id, raw.by, m.X, m.Y, m.px, m.py, m.d, m.l);
    if (this.kind === "seat" && m.k === "i") ST.input(w, id, m.x, m.y, m.n | 0, m.l);
    if (this.kind === "tank" && m.rd === w.rd && Object.hasOwn(w.b, id)) {
      if (m.k === "i") A.setInput(w, id, m.x, m.y, m.n | 0);
      if (m.k === "aim") TK.sight(w, id, m.a);
      if (m.k === "f") action=TK.fire(w, id, m.a, m.s, A.lagOf(m.l));
    }
    if (this.kind === "splash" && m.rd === w.rd && m.r === this.T.S.g?.r && !w.b[id]?.cpu) SP.input(w, id, m);
    if (this.kind === "race2" && m.r === this.T.S.g.r && !w.b[id]?.cpu) RC.input(w, id, m);
    if (this.kind === "floor" && m.rd === w.rd && m.r === this.T.S?.g?.r) FL.input(w, id, m);
    if (this.kind === "dodge" && m.rd === w.rd && m.r === this.T.S?.g?.r) DG.input(w, id, m);
    if (this.kind === "gun") {
      if (m.k === "trigger") w.b[id].trigger = w.b[id].firing = m.u ? w.t + 2 : 0;
      if (m.k === "i") A.setInput(w, id, m.x, m.y, m.n | 0); const a = typeof m.a === "number" ? m.a : NaN; if (m.k === "f") action=GN.fire(w, id, a, m.s, A.lagOf(m.l)); }
    if (this.kind === "snake" && m.k === "i" && m.a !== undefined) { if (Object.hasOwn(w.s, id)) w.s[id].man = 1; N.report(w, id, m.a, m.X, m.Y, m.h); }
    if (this.kind === "snake" && m.k === "x" && typeof raw.by === "string") N.crash(w, id, raw.by, m.X, m.Y);
    if (this.kind === "sumo" && m.k === "i") U.walk(w,id,m.x,m.y);
    if (this.kind === "sumo" && m.k === "d") action=U.dash(w, id, typeof m.a === "number" ? m.a : NaN, m.p, m.n);
    if (this.kind === "tug") { if (m.k === "h") TU.hit(w, id, m.n, m.s); if (m.k === "n") TU.mash(w, id, m.n);
      if (roster[id].n>prior && !this.T.P(id)?.bot) { this.played.add(id); this.T.moved(); }
    }
    if (this.kind==="shout") {
      const fire=w.kit[body.k]?.fire, n=fire?.n, old=body.v[m.n];
      if(m.k==="c") action=SH.press(w,id,m.n,m.s) || body.v[m.n]!==old;
      if(m.k==="n") { SH.tap(w,id,m.n); action=fire?.n!==n; }
    }
    if (inputs[this.kind]?.includes(m.k) && w.ev?.length>events) action=true;
    if (this.kind!=="tug" && this.played && !w.end && w.left!==0 && !this.T.P(id)?.bot && (m.rd==null || m.rd===w.rd) && action) {
      if (!this.played.size && m.k==="i") this.firstMove={at:this.T.now()};
      if (m.k!=="i" || this.firstMove && this.T.now()-this.firstMove.at>=250) this.firstMove=null;
      this.played.add(id); this.T.moved();
    }
  }
}

// 只壓公開快照。每秒重送完整資料，座位、場次變更也從頭送。
export function compactFrame(m, prev) {
  if (!m.b || !prev?.b || m.k !== prev.k || m.r !== prev.r || m.rd !== prev.rd ||
      m.b.length !== prev.b.length || m.b.some((row,i) => row[0] !== prev.b[i][0] || row.length !== prev.b[i].length)) return m;
  const out = { ...m, base: prev.at };
  if (m.k === "tank" && m.grid === prev.grid) delete out.grid;
  if (m.k === "splash") {
    if (m.grid === prev.grid) delete out.grid;
    if (m.items === prev.items) delete out.items;
  }
  out.b = m.b.map((row,i) => {
    const a = prev.b[i], values = [0];
    for (let j = 1; j < row.length; j++) if (row[j] !== a[j]) {
      values[0] |= 1 << j;
      values.push(row[j]);
    }
    return values;
  });
  return out;
}

export function expandFrame(m, prev) {
  if (m.base === undefined) return m;
  if (!prev || prev.at !== m.base || prev.k !== m.k) return null;
  const out = { ...m };
  delete out.base;
  if (m.k === "tank") out.grid = m.grid ?? prev.grid;
  if (m.k === "splash") {
    out.grid = m.grid ?? prev.grid;
    out.items = m.items ?? prev.items;
  }
  out.b = m.b.map((values,i) => {
    const row = prev.b[i].slice();
    for (let j = 1, n = 1; j < row.length; j++) if (values[0] & (1 << j)) row[j] = values[n++];
    return row;
  });
  return out;
}
