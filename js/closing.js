import { html, useEffect, useLayoutEffect, useRef, useMemo } from "../vendor/preact.js";
import { lookOf, PARTS } from "../shared/look.js";
import { rr, lg, rg, BODY, SIGN } from "./fx.js";
import { shopWall } from "./backdrop.js";
import { flat } from "./flat.js";

const drinks = [
  "杯墊可以申請加班費了", "老闆，這位先上水", "杯子說它想打卡了", "這口數，杯底都認得你",
  "先配口菜，蝦留給你", "水壺坐你旁邊好不好", "你的杯子今天有上班", "乾杯的手先借我夾菜",
  "杯子辛苦了，換茶壺來", "先別收桌，給他一碗湯", "今晚的杯墊有得聊了", "老闆，水要大杯的"
];
const victories = [
  "雞腿給你，雞皮留給我", "明天群組頭貼就用這張", "下次坐你旁邊沾手氣", "老闆，這位加顆蛋",
  "這手氣，幫我抽停車位", "下次先檢查你的筷子", "這麼會，菜單也給你點", "老闆問你有沒有開班",
  "下次可以兩人一組嗎", "別急著走，教一下啦", "這桌的掌聲你先打包", "手氣借我，明天還你"
];
const extras = ["toast","selfie","beans","thumb","peace","tea","shrimp"];
const titles = { bucket:"水桶好朋友", nap:"桌邊補眠", gold:"金瓶得主", dry:"清醒掌舵", full:"飲料大戶", bill:"帳單研究員", rival:"今晚宿敵", toast:"乾杯隊長", selfie:"掌鏡高手", beans:"毛豆達人", thumb:"最佳捧場", peace:"合照模範", tea:"茶水總管", shrimp:"剝蝦高手" };

// 只讀結帳快照。舊連結沒有玩家 ID，宿敵用完整名字配對。
export function castNight(d) {
  const notes = d.aw || [], total = (d.games || []).reduce((n,g) => n + g[1], 0);
  const people = d.players.map((p,i) => ({ ...p, i, av:lookOf(p.av), wins:p.wins || 0, amount:Math.max(0,(p.sips || 0) - (p.owe || 0)) }));
  const rank = people.slice().sort((a,b) => b.amount - a.amount);
  const high = rank[0]?.amount || 0, second = rank.find(p => p.amount < high)?.amount;
  const best = Math.max(0,...people.map(p => p.wins)), low = Math.min(...people.filter(p => p.rounds).map(p => p.wins));
  const rival = notes.find(a => a[0] === "今晚宿敵");
  let pair = [];
  if (rival) for (const a of people) for (const b of people) if (a !== b && a.name+" 和 "+b.name === rival[1]) pair = [a,b];
  if (pair.some(p => p.dry || (best > 0 && p.wins === best) || (high > 4 && p.amount && (p.amount === high || p.amount === second)))) pair = [];
  const pool = extras.slice();
  for (const p of people) {
    p.champ = best > 0 && p.wins === best;
    p.top = high > 0 && p.amount === high;
    p.side = pair.includes(p) ? (pair[0] === p ? 1 : -1) : 0;
    const seed = p.av[2] + p.av[6]*3 + p.amount + p.wins;
    if (!pool.length) pool.push(...extras);
    p.role = p.dry ? p.top ? "full" : "dry" :
      p.top && high > 4 ? "bucket" : p.champ ? "gold" :
      high > 4 && second && p.amount === second ? "nap" :
      p.side ? "rival" : p.rounds && p.wins === low && (best > low || !best) ? "bill" : pool.splice(seed % pool.length,1)[0];
    p.title = notes.find(a => a[1] === p.name && !["今晚最經典","今晚宿敵"].includes(a[0]))?.[0] || titles[p.role];
    if (p.dry) p.title = titles[p.role];
    if (p.role === "nap" || p.role === "bucket") p.av[6] = 1;
    if (p.dry) p.av[6] = 0;
    if (p.role === "rival") p.av[6] = 3;
    if (p.champ && !p.dry && p.role !== "bucket") p.av[6] = 4;
  }
  const order=people.slice().sort((a,b)=>Number(b.champ)-Number(a.champ)||b.amount-a.amount);
  if(pair.length) {
    order.splice(order.indexOf(pair[0]),1);
    order.splice(order.indexOf(pair[1]),0,pair[0]);
  }
  const drinkers = people.filter(p => p.top), winners = people.filter(p => p.champ);
  const cards = [
    ["今晚喝最兇",drinkers,high,"口",!high ? "全桌零口，筷子比較忙" : drinkers.every(p => p.dry) ? "飲料組也有專屬鏡頭" : drinks[(total+high*5)%drinks.length]],
    ["今晚贏最多",winners,best,"勝",!best ? "勝負留到下次再說" : total === 1 ? "一局就收工，見好就收" : victories[(total+best*7)%victories.length]]
  ];
  return { rank, order, cards, total, rival, high, classic:notes.find(a => a[0] === "今晚最經典") };
}


// 座標以臉的中心為準，y 往上，z 往鏡頭。
function arrange(n) {
  const count=n.order.length, rest=n.order.slice(), seats=[];
  function take(test) {
    const i=rest.findIndex(test);
    if(i>=0) return rest.splice(i,1)[0];
  }
  function seat(p,x,y,z,pose) {
    if(p) seats.push({p,x,y,z,pose});
  }
  const width=[12,12,12,13,14,15,16,17,18,19.5,21,22,23][count] || 23;
  const edge=width/2-2.35, small=count<=4;
  const hero=n.cards[1][1].length<count && (take(p=>p.role==="gold") || take(p=>p.champ&&!p.dry) || take(p=>p.champ));
  const sick=hero?.role!=="bucket" && n.cards[0][1].length<count && take(p=>p.role==="bucket");
  const nap=take(p=>p.role==="nap");
  const high=small?7:9.4;
  const dual=hero && hero.role==="bucket";
  seat(hero,dual?-.48:count===2?.87:0,high,dual?0:-2,"chair");
  seat(sick,count===2?-2.8:-edge,small?3.7:5.1,0,"sick");
  seat(nap,small?2.59:1.02,.47,4,"sleep");
  const helper=sick && (take(p=>extras.includes(p.role)) || take(p=>!p.side&&!p.dry));
  seat(helper,count===2?.56:-edge+3.18,small?3.1:6.28,-1,"pat");
  if(dual && small) {
    seat(take(p=>!p.side),-3.92,3.65,1,"sit");
    if(rest.length===1) seat(take(p=>!p.side),3.28,4.25,1,"sit");
  }
  const dry=take(p=>p.dry);
  seat(dry,edge+.26,small?3.6:5.94,0,"keys");

  // 前排留一個缺口給趴桌的人，兩側往裡靠。
  const duo=rest.filter(p=>p.side);
  if(duo.length===2 && (hero||sick||nap)) {
    const a=dry?Math.max(1.39,edge-6.48):edge-3.24;
    duo.forEach((p,i)=>seat(take(q=>p===q),a+i*3,3.32+i*.05,1,"link"));
  }
  const top=hero?high+3.65:small?8.2:10.5, bottom=-3.7;
  if(!hero&&!sick&&!nap) {
    if(duo.length) rest.push(...rest.splice(rest.indexOf(duo[0]),2));
    const row=Math.ceil(rest.length/2);
    rest.forEach((p,i)=>{
      const back=i<row && rest.length>3, size=back?row:rest.length>3?rest.length-row:rest.length;
      const step=Math.min(3.5,(width-(dry?3.65:0))/size);
      seat(p,((back||rest.length<=3?i:i-row)-(size-1)/2)*step-(dry?1.68:0),back?(small?5.87:6.89):small?2.67:3.13,back?-2:1,back?"stand":"sit");
    });
  } else {
    const candidates=[
      [-2,3.12,1],[2.72,3.41,1],[-5.32,2.45,1],[5.97,3.1,1],
      [-3.09,6.24,-2.7],[3.14,6.8,-2.7],[6.32,7.25,-2.6],[-6.32,6.38,-2.5],
      [0,6.74,-2.8],[0,3.55,1],[9.51,3.4,1],[-9.51,3.35,1],
      [9.51,6.71,-2],[-9.51,6.6,-2],[-3.24,3,1],[3.24,3,1]
    ];
    for(const p of rest) {
      let best,score=-Infinity;
      for(const [x,y,z] of candidates) {
        if(Math.abs(x)>width/2-1.58 || hero && y>high-3.07 && Math.abs(x)<2.94) continue;
        const space=Math.min(...seats.map(a=>Math.hypot(a.x-x,(a.y-y)*.9)));
        const fit=Math.min(3.18,space)-Math.abs(x)*.016+(p.role==="bill"&&z>0?.12:0);
        if(fit>score) {best=[x,y,z]; score=fit;}
      }
      // 特殊排名佔了預留位置時，在兩排之間找空隙。
      if(score<2.8) {
        let room=0;
        for(let y=1.92;y<top-2.23;y+=.36) for(let x=1.87-width/2;x<=width/2-1.8;x+=.33) {
          let gap=Infinity;
          for(const a of seats) {
            gap=Math.min(gap,(a.x-x)**2+((a.y-y)*.88)**2);
            if(gap<=room) break;
          }
          if(gap>room) { room=gap; best=[x,y,y>4.68?-2.6:1]; }
        }
      }
      seat(p,...best,best[2]>0?"sit":"stand");
    }
  }
  return {seats:seats.sort((a,b)=>a.z-b.z),width,height:top-bottom,top,bottom,
    sips:n.rank.reduce((sum,p)=>sum+p.amount,0)};
}
// 共用人像相機與材質，只回讀一次整桌。
function groupPhoto({seats,width,height,top,bottom,sips},T,M,makePerson,g,release) {
  const mid=(top+bottom)/2, tilt=.245, cos=Math.cos(tilt), sin=Math.sin(tilt);
  const Y=(y,z)=>(y+sin*z)/cos;
  const camera=new T.PerspectiveCamera(3,width/height,1,500);
  const distance=height/2/Math.tan(Math.PI/120);
  camera.position.set(0,Y(mid,0)+sin*distance,cos*distance);
  camera.lookAt(0,Y(mid,0),0);
  const materials=new Map(), geo=new Map();
  function place(parent,obj,x,y,z) {
    obj.position.set(x,y,z); parent.add(obj); return obj;
  }
  function shape(parent,geometry,color,x,y,z) {
    if(!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({
      color,roughness:color===metal?.22:.56,metalness:color===metal?.56:0
    }));
    return place(parent,new T.Mesh(geometry,materials.get(color)),x,y,z);
  }
  function unit(key,build) {
    if(!geo.has(key)) geo.set(key,build());
    return geo.get(key);
  }
  release.push(()=>{ geo.forEach(o=>o.dispose()); materials.forEach(o=>o.dispose()); });
  const metal="#ffbf08", mint="#00a896", ivory="#fff4db";
  function block(parent,x,y,z,w,h,d,color) {
    const o=shape(parent,unit("box",()=>new T.BoxGeometry()),color,x,y,z);
    o.scale.set(w,h,d); return o;
  }
  function ball(parent,x,y,z,w,h,d,color) {
    const o=shape(parent,unit("ball",()=>new T.SphereGeometry(1,14,10)),color,x,y,z);
    o.scale.set(w,h,d); return o;
  }
  function drum(parent,x,y,z,r,h,color,k=1) {
    const o=shape(parent,unit(k,()=>new T.CylinderGeometry(1,k,1,24)),color,x,y,z);
    o.scale.set(r,h,r); return o;
  }
  function tube(parent,pts,r,color) {
    const curve=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)));
    return shape(parent,unit(pts,()=>new T.TubeGeometry(curve,12,r,8)),color,0,0,0);
  }
  const wall=M.makeShopWall(false);
  release.push(()=>{wall.geometry.dispose();wall.material.map.dispose();wall.material.dispose();});
  place(g,wall,0,Y(mid-2,-14),-14);
  wall.scale.set(width/23,height/16,1);
  const uv=wall.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++) uv.setY(i,uv.getY(i)*.5-.19);
  wall.material.color.set("#ba9b82");
  g.add(new T.AmbientLight("#ffe6d3",.51));
  place(g,new T.DirectionalLight("#fffcf1",2.36),-2,3,9);
  place(g,new T.DirectionalLight("#ffcb72",2.7),0,Y(top,-2),-2);
  function beer(parent,x,y,z,prize=false) {
    const b=place(parent,new T.Group(),x,y,z), color=prize?metal:"#155038";
    drum(b,0,.84,0,.4,1.68,color);
    drum(b,0,1.84,0,.18,.36,color,2.22);
    drum(b,0,2.34,0,.18,.66,color);
    drum(b,0,2.68,0,.215,.14,prize?red:color);
    drum(b,0,.86,0,.407,.84,prize?red:ivory);
    drum(b,0,.86,0,.414,.28,prize?metal:"#c52815");
    return b;
  }
  function cup(parent,x,y,z) {
    drum(parent,x,y+.5,z,.39,1,"#eaf4ef",.76);
    drum(parent,x,y+1,z,.32,.02,"#928882");
    drum(parent,x,y+.64,z,.37,.15,"#1174ab",.96);
  }
  const radius=width*.51, tableZ=radius+1.5;
  drum(g,0,-.34,tableZ,radius,.65,"#be2117");
  drum(g,0,-.09,tableZ,radius+.06,.14,"#ec4331");
  const rng=M.seeded(91+sips);
  const bottles=seats.some(o=>!o.p.dry && o.p.amount);
  for(let i=0;i<3;i++) {
    const x=(i-1)*width*.26,z=i===1?10:9;
    place(g,M.blob(2.3),x,.02,z);
    drum(g,x,.12,z,1.63,.24,ivory,.76);
    drum(g,x,.245,z,1.39,.02,"#e4b68b");
    for(let j=0;j<7;j++) ball(g,x+rng()*1.5-.75,.29,z+rng()-.5,.23,.08,.11,j%2?"#448529":"#9e3d15").rotation.y=j;
    for(const d of [0,.23]) block(g,x+d,.4,z,.075,.075,3.9,"#733616").rotation.y=.93;
  }
  for(let i=0;i<Math.min(8,1+Math.ceil(sips/6));i++) {
    const sign=i%2?1:-1, x=sign*(width*.39-Math.floor(i/2)*1.04);
    const z=7.23+(i%3)*.53;
    place(g,M.blob(.83),x,.02,z);
    if((i===1||i===0&&width>17) && bottles) beer(g,x,0,z);
    else cup(g,x,0,z);
  }
  for(let i=0;i<Math.min(55,14+sips);i++) {
    const x=(rng()-.5)*width*.83,z=10+rng()*3;
    if(i%5===0 && sips) drum(g,x,.09,z,.22,.17,metal);
    else ball(g,x,.09,z,.23,.1,.115,"#efb668").rotation.y=rng()*5;
  }

  for(const {p,x,y,z,pose} of seats) {
    const sick=pose==="sick" || pose==="chair"&&p.role==="bucket", nap=pose==="sleep", chair=pose==="chair";
    const model=makePerson(p.av,{cup:0,stand:pose==="sit"?0:1,mini:2}), u=model.userData;
    release.push(()=>u.dispose());
    u.look=p.side*.72+(sick?-.42:nap?0:pose==="stand"?-Math.sign(x)*.46:-x*.027);
    u.bl=nap||sick||p.role==="beans"?1:0;
    u.drunk=nap?1:p.dry?0:Math.min(.7,p.amount/12);
    u.sad=p.role==="bill"||p.dry?1:0;
    u.called=sick?1:0; u.up=chair?1:0;
    u.pitch=sick?.62:nap?-.22:pose==="stand"?-.53:u.sad?-.58:-.18;
    u.tick(0,1);
    const head=u.head, neck=head.parent;
    neck.rotation.z=nap?-1.12:sick?.36:p.side*-.15+Math.sin(p.i*4)*.11;
    if(nap||sick) {
      const face=head.children[0], mat=face.material.clone();
      face.material=mat; release.push(()=>mat.dispose());
      mat.color.set(sick?"#51ffc7":"#ff9978");
      mat.emissive.set(sick?"#085136":"#7e150a");
    }
    if(chair) {
      model.children[0].scale.y=.88;
      u.legs.scale.y=.34;
    }
    if(sick) neck.parent.rotation.z=.24;
    if(nap) {
      neck.rotation.z=-.35;
      neck.parent.rotation.set(.14,0,-1.04);
      neck.rotation.x=-.24;
    }
    const center=head.getWorldPosition(new T.Vector3()).sub(model.position);
    place(g,model,x-center.x,Y(y,z)-center.y,z-center.z);
    if(chair) {
      const stool=M.makeStool();
      release.push(()=>stool.children[0].material.dispose());
      place(model,stool,0,-u.tall*.56-.1,0);
    }
    if(chair) {
      const crown=place(head,new T.Group(),0,.99,.05);
      drum(crown,0,0,0,.68,.33,metal,.91);
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4;
        const tip=shape(crown,unit("tip",()=>new T.ConeGeometry(.27,.46,4)),metal,.54*Math.sin(a),.32,.54*Math.cos(a));
        tip.rotation.y=a;
      }
      ball(crown,0,.02,.69,.1,.12,.05,red);
    }
    function hand(side,a,b,c) {
      const i=side>0?1:0;
      u.poseArm(i,a,b,c,-side,0,.5);
      const forearm=model.children[3+i*2];
      const wrist=new T.Vector3(0,1.64,0).applyQuaternion(forearm.quaternion).add(forearm.position);
      return place(model,new T.Group(),wrist.x,wrist.y,wrist.z);
    }
    function peace(h) {
      for(const d of [-1,1]) ball(h,.16*d,.46,.1,.105,.44,.12,skin(p)).rotation.z=-d*.33;
    }
    if(sick) {
      const bucket=place(g,new T.Group(),x-.45,Y(y-3.35,z+2),z+2);
      const base=M.makeStool("#b02d1c");
      place(bucket,base,0,-1.86,0);
      release.push(()=>base.children[0].material.dispose());
      drum(bucket,0,-.88,0,1.34,1.75,mint,.74);
      drum(bucket,0,0,0,1.41,.18,"#75efda");
      drum(bucket,0,.1,0,1.24,.04,"#06403e");
      tube(bucket,[[-1.33,0,0],[-1,-.8,.91],[0,-1.36,1.09],[1,-.8,.91],[1.33,0,0]],.065,ivory);
      const mouth=head.localToWorld(new T.Vector3(0,-.46,.76)).sub(bucket.position);
      tube(bucket,[mouth.toArray(),[-.68,1.82,.42],[-.87,1.28,.43],[-.62,.14,.25]],.21,"#b5e63a");
      for(let j=0;j<5;j++) ball(bucket,j*.24-.55,.4+(j%3)*.29,.5,.1,.19,.11,"#deff68").rotation.z=-.5;
      hand(-1,-2.05,1.85,1.75); hand(1,.62,2.05,2.25);
    } else if(nap) {
      // 前臂貼桌托住臉頰。
      for(const arm of model.children.slice(2)) arm.visible=false;
      for(const side of [-1,1]) {
        const a=neck.parent.localToWorld(new T.Vector3(side*.8,2.58,.36));
        tube(g,[a.toArray(),[x-1.65+side*.82,.46,4.48],[x-1.45+side*.55,.42,5.13],[x-.89+side*.52,.47,5.38]],.23,skin(p));
        ball(g,x-.89+side*.52,.47,5.38,.42,.23,.32,skin(p));
      }
      ball(head,-.92,.16,0,.11,.24,.12,"#cb7327");
    } else if(pose==="pat"&&p.role!=="bill") {
      hand(-1,-2.67,1.15,.68); peace(hand(1,1.32,3.63,2.07));
    } else if(p.side) {
      hand(p.side,3.76*p.side,3.03,-.27);
      hand(-p.side,-1.44*p.side,2.83,2.29);
    } else if(p.role==="bill") {
      if(pose==="pat") hand(-1,-2.67,1.15,.68);
      const side=pose==="sit" && x<0?-1:1;
      const h=hand(side,side*1.13,3.27,1.74);
      h.rotation.z=side*.15;
      block(h,0,-1.49,.25,1.27,3.35,.05,ivory);
      for(let j=0;j<10;j++) block(h,0,-.21-j*.3,.29,j%3?.8:1,.075,.035,j%3?ink:red);
    } else if(p.dry) {
      const h=hand(1,1.29,3.84,1.52);
      shape(h,unit("ring",()=>new T.TorusGeometry(.32,.06,8,20)),"#cfcfcf",0,-.21,.2);
      block(h,.23,-.88,.23,.51,.83,.32,"#202932");
      block(h,.23,-.81,.41,.23,.19,.04,metal);
      block(h,-.32,-1,.22,.17,1.16,.15,ivory).rotation.z=-.22;
      block(h,-.29,-1.42,.22,.35,.14,.15,ivory);
    } else if(p.role==="selfie") {
      const h=hand(-1,-1.21,3.11,2.46);
      block(h,0,.39,.21,.94,1.68,.21,"#23333c");
      ball(h,-.22,.97,.34,.12,.12,.05,"#6eaccf");
    } else if(p.role==="thumb") {
      const h=hand(1,1.2,2.84,2.38);
      ball(h,0,.41,.14,.17,.44,.15,skin(p)).rotation.z=-.17;
    } else if(p.role==="toast"||p.role==="tea") cup(hand(-1,-1.29,2.75,2.25),0,-.45,.22);
    else peace(hand(1,1.26,3.04,2.24));
    if(pose==="sit" && x<0 && x>-3 && seats.some(a=>a.pose==="sleep") && !p.side && !p.dry) {
      peace(hand(1,2.49,2.27,1.9));
    }
    if(chair&&!p.dry) {
      const h=sick?hand(1,1.96,5.12,.55):hand(-1,-2.16,5.25,1.06);
      beer(h,sick?.13:-.15,-.38,.26,true).rotation.z=sick?-.26:.27;
    }
  }
  return camera;
}
const red = "#b82918", ink = "#452018", cream = "#fff4d6", gold = "#ffd344";
function box(c,x,y,w,h,color,r=0) {
  rr(c,x,y,w,h,r); c.fillStyle=color; c.fill();
}
function oval(c,x,y,a,b,color,angle=0) {
  c.beginPath(); c.ellipse(x,y,a,b,angle,0,Math.PI*2); c.fillStyle=color; c.fill();
}
function path(c,d,color,width=0) {
  const shape = new Path2D(d);
  if (width) { c.lineCap=c.lineJoin="round"; c.lineWidth=width; c.strokeStyle=color; c.stroke(shape); }
  else { c.fillStyle=color; c.fill(shape); }
}
function text(c,t,x,y,size,color,max,align="center",sign=false) {
  c.textAlign=align; c.textBaseline="middle"; c.fillStyle=color;
  c.font=sign ? size+"px "+SIGN : "900 "+size+"px "+BODY;
  c.fillText(t,x,y,max);
}
const skin = p => PARTS[2].c[p.av[4]];
function bottle(c,x,y) {
  c.save(); c.translate(x,y); c.rotate(.19);
  c.fillStyle=lg(c,-20,0,20,0,"#bb6200","#ffdc22","#ffffbf","#ffbb00","#ae5800");
  path(c,"M-10 -79H10V-50Q10 -41 21 -33V24Q21 30 16 30H-16Q-21 30 -21 24V-33Q-10 -41 -10 -50Z",c.fillStyle);
  box(c,-13,-83,26,10,"#ffed70",3); box(c,-21,-26,42,36,red,3);
  text(c,"贏",0,-7,30,"#fff68c",39,"center",true);
  path(c,"M18 -70L22 -57L33 -54L22 -50L18 -35L14 -50L3 -54L14 -57Z","#fff");
  c.restore();
}
function mug(c,x,y,empty=false) {
  box(c,x+9,y-16,23,31,"#eaf4e6",8); box(c,x+10,y-10,16,18,"#974324",5);
  box(c,x-19,y-26,40,57,"#e9f8ef",6);
  box(c,x-15,y-19,31,44,empty?"#aab9b4":"#f7ad15",3);
  box(c,x-10,y-14,5,32,"#fff9",2);
  if (!empty) for (const a of [-12,0,12]) oval(c,x+a,y-24,12,9,"#fff");
}
function flatPhoto(c,{width,height,seats,top,sips},heads) {
  const scale=1044/width, W=width*40, H=height*40;
  c.save();
  c.beginPath(); c.rect(0,0,1044,Math.round(height*scale)); c.clip();
  shopWall(c,1044,Math.round(height*scale));
  c.scale(scale/40,scale/40); c.translate(W/2,top*40);
  box(c,-W/2,-top*40,W,H,rg(c,0,100-top*40,32,350,"#ffc865b0","#48140033","#2d10095e"));
  const shirts=["#f9ecdb","#dc301c","#246496","#f9b124","#222c41","#16506b","#1d854c","#a53622","#eb96aa","#241b19"];
  function guest({p,x,y,pose},i) {
    const nap=pose==="sleep", sick=pose==="sick"||pose==="chair"&&p.role==="bucket", hero=pose==="chair";
    const shirt=shirts[p.av[5]], face=skin(p);
    c.save(); c.translate(x*40,-y*40);
    function arm(side,a,b,bend) {
      path(c,"M"+side*32+" 78Q"+side*68+" "+bend+" "+a+" "+b,shirt,29);
      oval(c,a,b,15,16,face);
    }
    if(hero) {
      for(const s of [-1,1]) {
        path(c,"M"+s*34+" 231l"+s*11+" 102",red,14);
        box(c,s*22-18,142,36,88,"#283644",14);
        box(c,s*26-23,210,46,21,"#fff4dc",9);
      }
      box(c,-54,229,108,16,"#e93521",7);
    }
    if(nap) {
      oval(c,0,49,86,18,"#73191590");
      box(c,-81,12,162,41,shirt,21);
      oval(c,-63,34,21,15,face);
    } else {
      if(!hero) for(const s of [-1,1]) box(c,s*21-19,143,38,150,"#29354a",16);
      box(c,-49,49,98,137,shirt,38);
      box(c,-20,34,40,37,face,12);
      if(p.side) arm(p.side,89*p.side,71,60);
      if(pose==="pat") arm(-1,-85,85,99);
      if(sick) { arm(-1,-66,140,113); arm(1,32,140,107); }
      if(hero && !p.dry) {
        const b=hero?-35:36;
        arm(-1,-80,b,43);
        c.save(); c.translate(-86,b); c.rotate(-.43); bottle(c,0,-8); c.restore();
      }
      if(pose==="pat"&&p.role!=="bill") {
        arm(1,65,54,110); path(c,"M54 28L65 54L75 26",face,10);
      } else if(p.dry) {
        arm(-1,-55,74,109);
        oval(c,-57,94,15,15,"#dee6ec"); oval(c,-57,94,9,9,shirt);
        path(c,"M-64 104L-75 144H-84M-71 130L-80 128","#fff",7);
        box(c,-57,105,24,41,"#1b2836",6); box(c,-51,112,12,9,gold,3);
      } else if(p.role==="bill") {
        arm(1,52,62,115);
        c.save(); c.translate(51,66); c.rotate(-.14);
        path(c,"M-24 0H24V108Q24 122 35 122H-10Q-24 120 -24 106Z",cream);
        for(let j=0;j<9;j++) box(c,-17,9+j*11,j%3?24:34,4,j%3?ink:red);
        c.restore();
      } else if(p.role==="selfie") {
        arm(-1,-72,17,87); box(c,-89,-19,37,62,"#273445",7); oval(c,-79,-8,5,5,cream);
      } else if(p.role==="thumb") {
        arm(1,54,64,90); oval(c,53,47,7,17,face);
      } else if(p.role==="toast"||p.role==="tea") {
        arm(-1,-59,72,123); mug(c,-60,56);
      } else if(!p.side&&!sick) {
        arm(1,65,44,110);
        path(c,"M54 18L65 44L75 16",face,10);
      }
    }
    c.save(); c.rotate(nap?1.16:sick?-.44:p.side*.16+.09*Math.sin(p.i*4));
    c.beginPath(); c.rect(-118,-112,236,172); c.clip();
    if(heads[i]) c.drawImage(heads[i],-116,-104,232,232);
    if(nap||sick) oval(c,0,13,50,40,sick?"#44d7ae88":"#ff302577");
    if(p.role==="bill"||p.dry) {
      oval(c,0,30,24,13,face);
      path(c,"M-16 34Q0 17 16 34","#882a1c",6);
    }
    if(hero) {
      path(c,"M-39 -45L-48 -89L-21 -70L0 -103L20 -71L48 -90L39 -45Z",gold);
      box(c,-42,-52,84,11,"#ee9709",4); oval(c,0,-59,8,10,red);
    }
    c.restore();
    if(sick) {
      for(const d of [-1,1]) path(c,"M"+(-19+d*30)+" 197l"+d*8+" 113",red,12);
      box(c,-65,195,92,12,red,5);
      path(c,"M-72 132H35L22 201H-59Z",lg(c,-72,0,35,0,"#08776d","#25bda5","#0c6f69"));
      oval(c,-18,132,55,14,"#94fae6"); oval(c,-18,132,48,9,"#114841");
      path(c,"M-70 139Q-19 211 34 139",cream,4);
      oval(c,12,28,18,12,ink,-.45);
      path(c,"M10 30Q-78 43 -42 129","#c7ef48",17);
      for(const a of [-65,-24,-11]) oval(c,a,88+a%23,5,10,"#dbfb67",-.45);
      oval(c,-66,140,14,12,face); oval(c,32,140,14,12,face);
    }
    if(nap) {
      oval(c,0,-54,15,7,"#ffc466",-.2);
      text(c,"Z",68,-41,32,cream,28); text(c,"z",47,-26,22,cream,22);
    }
    c.restore();
  }
  seats.forEach((a,i)=>{ if(a.pose!=="sleep") guest(a,i); });
  oval(c,0,150,W*.59,147,lg(c,0,0,0,150,"#ff7249","#d62f1b","#951712"));
  for(const s of [-1,0,1]) {
    const x=s*W*.27;
    oval(c,x,103,71,25,"#8b1d16"); oval(c,x,96,71,25,cream); oval(c,x,96,60,19,"#e5b685");
    for(let j=0;j<6;j++) oval(c,x+38*Math.sin(j),96+7*Math.cos(j),10,5,j%2?"#52782f":"#a24d14",j);
    for(const d of [0,9]) path(c,"M"+(x-54+d)+" 122l102 -58","#713821",4);
  }
  for(let j=0;j<Math.min(36,12+sips);j++)
    oval(c,W*.44*Math.sin(j*5),115+19*Math.cos(j*7),9,5,j%4?"#efb367":gold,j);
  for(let j=0;j<Math.min(7,2+Math.floor(sips/6));j++) {
    const x=(j%2?1:-1)*(W*.41-48*Math.floor(j/2)), y=54+j%3*15;
    oval(c,x,y+22,26,10,"#60150866");
    if(seats.some(o=>!o.p.dry && o.p.amount) && j%3===1) {
      box(c,x-8,y-75,16,37,"#265b3b",3); box(c,x-17,y-48,34,73,"#174937",10);
      box(c,x-17,y-27,34,36,cream); box(c,x-17,y-17,34,11,red);
    } else mug(c,x,y,true);
  }
  seats.forEach((a,i)=>{ if(a.pose==="sleep") guest(a,i); });
  c.restore();
}

const load = src => new Promise(resolve => {
  if (!src) return resolve(null);
  const im = new Image();
  im.onload = () => resolve(im); im.onerror = () => resolve(null); im.src = src;
});
function stamp(c,x,y) {
  c.save(); c.translate(x,y); c.rotate(-.16);
  rr(c,-72,-38,144,76,10); c.strokeStyle=red; c.lineWidth=6; c.stroke();
  rr(c,-64,-30,128,60,6); c.lineWidth=2; c.stroke();
  text(c,"結清",0,2,53,red,115,"center",true); c.restore();
}
const legendRows = plan => plan.seats.some(({p})=>Array.from(p.name).length>4)?Math.ceil(plan.seats.length/4):0;
const paperHeight = plan => printHeight(plan)+86+legendRows(plan)*48;
const printHeight = plan => Math.round(1044*plan.height/plan.width);
function photograph(canvas,plan,film,heads,at) {
  const c=canvas.getContext("2d"), h=printHeight(plan), scale=1044/plan.width;
  box(c,0,0,1080,paperHeight(plan),"#fffef9");
  c.save(); c.translate(18,18);
  c.beginPath(); c.rect(0,0,1044,h); c.clip();
  if(film) c.drawImage(film.canvas,0,0,1044,h);
  else flatPhoto(c,plan,heads);
  box(c,0,0,1044,h,rg(c,522,h*.44,270,750,"#52190000","#320b004a"));
  const legend=legendRows(plan);
  for(const [i,{p,x,y,pose}] of plan.seats.entries()) {
    const label=legend?String(i+1):p.name;
    const X=522+(x+(pose==="sick"?.65:0))*scale, Y=(plan.top-y+(pose==="sick"?2.25:1.83))*scale;
    c.font="900 32px "+BODY;
    const w=Math.min(scale*2.83,c.measureText(label).width+24);
    box(c,X-w/2,Y-20,w,41,pose==="chair"?gold:"#341812d6",10);
    text(c,label,X,Y+1,32,pose==="chair"?ink:cream,w-12);
  }
  c.restore();
  if(legend) plan.seats.forEach(({p},i)=>{
    const x=24+(i%4)*263,y=h+51+Math.floor(i/4)*48;
    text(c,i+1,x,y,32,red,40,"left");
    text(c,p.name,x+43,y,32,ink,205,"left");
  });
  if(at) {
    c.save(); c.translate(1047,h+47+legend*48); c.rotate(-.028);
    c.textAlign="right"; c.fillStyle=ink;
    c.font="700 37px "+(getComputedStyle(document.documentElement).getPropertyValue("--hand").trim()||BODY);
    c.fillText(new Date(at).toLocaleDateString("zh-TW"),0,8); c.restore();
  }
}
const meta = d => (d.at ? new Date(d.at).toLocaleDateString("zh-TW") : "") + (d.code ? "  桌號 "+d.code : "");
const count = (d,n) => d.players.length+" 人"+(n.total?" · "+n.total+" 局":"");
const games = d => (d.games || []).map(([k,v]) => k+" × "+v);
const names = list => list.map(p => p.name+(p.dry?"（飲料）":"")).join("、") || "全桌";
const score = p => (p.dry?"飲料 ":"")+p.amount+" 口";
const summary = d => (d.cups || []).map(o => o.name.map((name,i) => [name,o.pt[i]+" 分"]));
const fonts = d => Promise.all([
  document.fonts?.load("60px "+SIGN,"打烊前的這一桌清醒得很熱炒呼乾啦結贏帳單茶火今晚喝最兇多"),
  document.fonts?.load("900 36px "+BODY,d.players.map(p => p.name).join("")+summary(d).flat(2).join("")+games(d).join(""))
]).catch(()=>{});
export function Closing({ d, shot, pic, screen, sfx }) {
  const canvas = useRef(null), root = useRef(null), finish = useRef(null), pending = useRef(null);
  const n = useMemo(()=>castNight(d),[d.at,JSON.stringify(d.aw),JSON.stringify(d.games),JSON.stringify(d.players.map(p=>[p.name,p.dry,p.wins,p.sips,p.owe,p.av,p.rounds]))]);
  const flatOnly=document.documentElement.classList.contains("no3d");
  const plan=useMemo(()=>arrange(n),[n]);
  const film=!flatOnly && n.order.length && n.order.length<=12 ? shot.group(plan,groupPhoto) || null : null;
  const portraits = n.rank.map(p => flatOnly ? flat(p.av) : pic(p.av));
  useLayoutEffect(()=>{
    canvas.current?.classList.remove("exposed");
    root.current.classList.remove("printed");
    root.current.scrollTop=0;
  },[plan]);
  const skip = () => { root.current?.classList.add("printed"); finish.current?.(); };
  useLayoutEffect(()=>{
    document.documentElement.classList.add("closingPage");
    return ()=>document.documentElement.classList.remove("closingPage");
  },[]);
  useEffect(()=>()=>shot.clearGroup?.(),[shot]);
  useLayoutEffect(()=>{
    if (!screen) return;
    const body=root.current.querySelector(".closeBody");
    const fit=()=>{
      const h=root.current.clientHeight-44;
      body.style.zoom="";
      if (h>0 && body.scrollHeight>h) body.style.zoom=String(h/body.scrollHeight);
    };
    fit();
    const resize=new ResizeObserver(fit);
    resize.observe(root.current);
    return ()=>resize.disconnect();
  },[screen,n]);
  useLayoutEffect(()=>{
    const target=canvas.current;
    if(!target) return;
    let stopped=false,timer;
    delete target.dataset.mode;
    delete target.dataset.complete;
    // 等一個短曝光時間，正常的 3D 快照不必先畫平面版。
    let wake;
    const delay=film || flatOnly || matchMedia("(prefers-reduced-motion: reduce)").matches ? Promise.resolve() : new Promise(resolve=>{wake=resolve;timer=setTimeout(resolve,440);});
    pending.current=Promise.all([fonts(d),delay]).then(async ()=>{
      if(stopped) return;
      const images=film?[]:await Promise.all(plan.seats.map(({p})=>load(flat(p.av))));
      if(stopped) return;
      const start=performance.now();
      photograph(target,plan,film,images,d.at);
      target.dataset.mode=film?"3d":"flat";
      target.dataset.ms=Math.round((film?.ms||0)+performance.now()-start);
      const done=()=>{ clearTimeout(timer); target.dataset.complete="1"; };
      finish.current=done;
      if(root.current.classList.contains("printed") || matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
      if(!target.classList.contains("exposed")) {
        target.classList.add("exposed"); sfx?.("shutter");
        timer=setTimeout(done,2250);
      } else done();
    });
    return ()=>{ stopped=true; clearTimeout(timer); wake?.(); finish.current=null; };
  },[film,plan,flatOnly]);
  const save = async e => {
    const el=e.currentTarget; skip();
    const {keep}=await import("./keep.js");
    let drawing;
    do { drawing=pending.current; await drawing; } while(drawing!==pending.current);
    finish.current?.();
    if(el.isConnected) keep({ t:"今晚這桌",bill:d,night:n,photo:canvas.current,portraits },el);
  };
  return html`<article ref=${root} class="rc closing" tabindex="0" aria-label="今晚的收據" onClick=${skip}>
    <div class="closeShot">
      <header class="billHead"><h2>呼乾啦</h2><b>${count(d,n)}</b>${!screen && n.order.length>0 && html`<button class="saveBill" onClick=${save}>存合照與收據</button>`}</header>
      ${n.order.length>0 && html`<figure class="souvenir"><canvas class="gp" ref=${canvas} width="1080" height=${paperHeight(plan)} role="img" aria-label=${n.order.map(p=>p.name+" "+titles[p.role]+(p.champ?" 奪冠":"")).join("，")}/></figure>`}
      <div class="closeDate">${meta(d)}<strong>結清</strong></div>
    </div>
    <div class="closeBody">
      <div class="closeStars">${n.cards.filter(a=>a[2]).map(([t,list,value,unit,line])=>html`<section>
        <h3>${t}</h3><div>${list.length===1 && html`<img src=${portraits[n.rank.indexOf(list[0])]} alt=""/>`}<b>${value}<small>${unit}</small></b></div>
        <strong>${names(list)}</strong><p>${line}</p>
      </section>`)}</div>
      ${n.rank.map((p,i)=>html`<div class="closeRow"><img src=${portraits[i]} alt=""/><div><b>${p.name}</b><small>${p.title}</small></div>
        <span>${p.wins} 勝</span><strong>${score(p)}${p.owe>0 && html`<small>欠 ${p.owe} 口</small>`}</strong>
        <i style=${"width:"+100*p.amount/(n.high||1)+"%"}/></div>`)}
      <div class="closeGames">${games(d).map(t=>html`<span>${t}</span>`)}</div>
      ${summary(d).map(rows=>html`<div class="closeCup">${rows.map(([name,points])=>html`<b>${name}<strong>${points}</strong></b>`)}</div>`)}
      ${[n.rival,n.classic].filter(Boolean).map(([t,a,b])=>html`<p><b>${t}</b>　${a}，${b}</p>`)}
      <footer>回家前多喝水。喝酒不開車。</footer>
    </div>
  </article>`;
}

export async function billPoster({bill:d,night:n,photo,portraits}) {
  const images=await Promise.all(portraits.map(load));
  await fonts(d);
  const c=document.createElement("canvas"), x=c.getContext("2d");
  function lines(t,width,size) {
    const rows=[];
    x.font="900 "+size+"px "+BODY;
    let row="";
    for(const ch of t) {
      if(row && !"，。、？！」』）…：；".includes(ch) && x.measureText(row+ch).width>width) { rows.push(row); row=""; }
      row+=ch;
    }
    if(row) rows.push(row);
    return rows;
  }
  const cards=n.cards.filter(a=>a[2]).map(([title,list,value,unit,line])=>({ title,list,value,unit,line,who:lines(names(list),440,43) }));
  const body=[];
  x.font="900 46px "+BODY;
  for (const game of games(d)) {
    const prev=body[body.length-1];
    if (prev && x.measureText(prev+"　"+game).width<=960) body[body.length-1]+="　"+game;
    else body.push(game);
  }
  const cups=summary(d);
  const notes=[n.rival,n.classic].filter(Boolean).flatMap(([t,a,b])=>lines(t+"　"+a+"，"+b,960,45));
  const cardH=cards.length?252+Math.max(...cards.map(o=>o.who.length))*54:0;
  c.width=1080; c.height=150+photo.height+cardH+140+n.rank.length*121+(body.length+notes.length)*62+cups.reduce((h,rows)=>h+rows.length*68+36,0)+146;
  box(x,0,0,1080,c.height,"#fff9e9");
  text(x,"呼乾啦",42,79,99,red,415,"left",true);
  text(x,count(d,n),1038,56,44,ink,550,"right");
  text(x,meta(d),1038,111,32,red,550,"right");
  x.drawImage(photo,0,150);
  let y=150+photo.height+32;
  cards.forEach(({title,list,value,unit,line,who},i)=>{
    const mid=cards.length===1?540:i?792:288, color=i?ink:red;
    box(x,mid-242,y,484,cardH,i?"#ffe293":"#ffe5cb",20);
    text(x,title,mid,y+49,54,color,440,"center",true);
    const im=list.length===1 && images[n.rank.indexOf(list[0])];
    if(im) x.drawImage(im,mid-155,y+80,120,120);
    text(x,value+unit,mid+(im?58:0),y+144,90,color,256);
    who.forEach((row,j)=>text(x,row,mid,y+219+j*54,43,ink,455));
    text(x,line,mid,y+cardH-41,33,ink,458);
  });
  y+=cardH+39;
  n.rank.forEach((p,i)=>{
    if(images[i]) x.drawImage(images[i],38,y,98,98);
    text(x,p.name,152,y+49,43,ink,349,"left");
    text(x,p.title,517,y+49,40,red,223,"left");
    text(x,p.wins+" 勝",806,y+49,42,ink,112);
    text(x,score(p),1030,y+(p.owe?30:49),44,ink,165,"right");
    if(p.owe) text(x,"欠 "+p.owe+" 口",1030,y+75,28,red,150,"right");
    box(x,53,y+104,974,8,"#f3deb9",4);
    if(p.amount) box(x,53,y+104,974*p.amount/n.high,8,p.dry?"#118071":"#ea5926",4);
    y+=121;
  });
  y+=40;
  for(const row of body) { text(x,row,540,y,46,ink,970); y+=62; }
  for(const rows of cups) {
    box(x,65,y-22,950,rows.length*68+16,"#f8e7c7",18);
    rows.forEach(([name,points])=>{
      text(x,name,120,y+20,50,ink,650,"left");
      text(x,points,950,y+20,52,red,180,"right");
      y+=68;
    });
    y+=36;
  }
  for(const row of notes) { text(x,row,540,y,45,ink,970); y+=62; }
  stamp(x,923,c.height-91);
  text(x,"回家前多喝水。喝酒不開車。",62,c.height-86,41,red,737,"left");
  return c;
}
