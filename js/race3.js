// 世界座標 (x,y) 對應到場景 (y,高度,-x)，車頭朝負 Z。
import * as G from "../shared/race2.js";
import { clamp, SIGN, txt, TAU } from "./fx.js";

// 百分秒相同才展開衝線差。
export function raceTime(t,rows) {
  const short=t.toFixed(2);
  return rows?.some(r=>{
    const other=r.time || r.q?.[23];
    return other && other!==t && other.toFixed(2)===short;
  }) ? t.toFixed(4) : short;
}

export function raceScore(g,r,tv) {
  if (r.time) return "送達 " + raceTime(r.time,g.tab) + " 秒" + (!tv && r.cans ? "，氮氣 " + r.cans + " 瓶" : "");
  if (r.idle) return "未操駕";
  if (!g.lap) return "未到站";
  const lap = Math.max(0, r.s / g.lap);
  return `未到站，${Math.floor(lap * 1000) % 1000 / 10}%`;
}

export function chaseView(e, m, color) {
  const stage = e.c.stage, T = stage?.three;
  if (!T || !stage.drawn || stage.lost || document.documentElement.classList.contains("no3d")) return;
  let renderer;
  try { renderer = new T.WebGLRenderer({ antialias:false, alpha:false }); } catch { return; }
  const canvas = renderer.domElement, scene = new T.Scene(), cam = new T.PerspectiveCamera(53,2,3,1700);
  canvas.className = "raceRoad"; e.el.before(canvas);
  stage.racing = true;stage.hidden = true;
  const map = e.g.map, calm = e.fx.calm, sky = ["#29364d","#84d5df","#ffb27d"][map];
  const cream = "#fff0bb", red = "#ef3623", gold = "#ffbd21", ink = "#241d29";
  scene.background = new T.Color(sky); scene.fog = new T.Fog(sky, 430, 1480);
  const resources = new Set(), keep = v => { resources.add(v); return v; };
  const sun=new T.DirectionalLight("#ffebce",2.1);
  sun.position.set(2,5,3);
  scene.add(sun,new T.HemisphereLight("#fff6e3","#ffc1a2",1.85));
  const paint = keep(new T.MeshStandardMaterial({roughness:.84})), obj = new T.Object3D(), tint = new T.Color();
  function pool(shape, n, material = paint) {
    const mesh = keep(new T.InstancedMesh(keep(shape),material,n));
    mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh); return mesh;
  }
  const cube = pool(new T.BoxGeometry(),1200), ball = pool(new T.SphereGeometry(.5,10,7),240);
  const wheel = pool(new T.CylinderGeometry(.5,.5,1,14),60), disc = pool(new T.CircleGeometry(.5,128),100);
  const flame = pool(new T.CylinderGeometry(0,.5,1,8),48,keep(new T.MeshBasicMaterial()));
  const frame = new T.Matrix4(), base = new T.Object3D();
  let white = false;
  function anchor(p,h,a,lean=0,pitch=0,scale=1) {
    base.position.set(p.y,h,-p.x); base.rotation.set(pitch,-a,lean,"YXZ"); base.scale.setScalar(scale); base.updateMatrix();
  }
  function part(mesh,c,x,y,z,w,h,d,rx=0,rz=0,ry=0) {
    obj.position.set(x,y,z); obj.scale.set(w,h,d); obj.rotation.set(rx,ry,rz); obj.updateMatrix();
    frame.multiplyMatrices(base.matrix,obj.matrix);
    mesh.setMatrixAt(mesh.count,frame); mesh.setColorAt(mesh.count++,tint.set(white?"#ffffff":c));
  }
  const box = (...args) => part(cube,...args), orb = (...args) => part(ball,...args);
  // 招牌共用圖集，每塊只佔兩個三角形。
  const atlas = document.createElement("canvas"); atlas.width=1024; atlas.height=512;
  const ctx=atlas.getContext("2d");
  const signs=[...([["熱炒一百","鹹酥雞","海產粥","深夜食堂"],["河岸渡船","鮮魚湯","冰果室","碼頭海產"],["老街茶行","古早味","花生糖","百年餅舖"]][map]),"呼乾啦","外送"];
  signs.forEach((s,i)=>{
    const a=i%4*256,b=(i>>2)*256;
    ctx.fillStyle=[red,"#096b6c","#ffbe31","#943522",red,red][i];
    ctx.fillRect(a,b,256,256); ctx.strokeStyle=cream;ctx.lineWidth=6;ctx.strokeRect(a+9,b+10,238,236);
    ctx.save();ctx.translate(a+128,b+130);ctx.scale(1,1.8);
    txt(ctx,s,0,0,Math.min(93,220/s.length),i===2?ink:cream,{f:SIGN,w:900});ctx.restore();
  });
  const tex=keep(new T.CanvasTexture(atlas)); tex.colorSpace=T.SRGBColorSpace;
  const lettering=keep(new T.MeshBasicMaterial({map:tex}));
  const boards=signs.map((s,i)=>{
    const g=new T.PlaneGeometry(), uv=g.attributes.uv;
    for(let j=0;j<4;j++)uv.setXY(j,(i%4+.01+.98*uv.getX(j))/4,(1-(i>>2)+.01+.98*uv.getY(j))/2);
    return pool(g,50,lettering);
  });
  const board=(i,x,y,z,w,h)=>part(boards[i],0xffffff,x,y,z,w,h,1);
  // 路面與分隔島直接取物理邊界，分段合併以便視錐裁切。
  const N=360, road=keep(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetUnits:5}));
  // 讓棕色鋪面起訖落在門檻與出口，避免半格色差。
  const seams=Array.from({length:N+1},(_,j)=>j*m.L/N);
  for(const gate of m.lanes)if(gate.entry)for(const s of [gate.s,gate.s+.57*m.arc])seams[Math.round(s*N/m.L)]=s;
  for(let chunk=0;chunk<N;chunk+=30){
    const v=[],rgb=[];
    for(let j=chunk;j<chunk+30;j++){
      const s=seams[j],t=seams[j+1];
      const edge=(u,d,h)=>{const p=G.point(m,u,d*m.side);return [p.y,h,-p.x];};
      const a=G.point(m,s).bend,b=G.point(m,t).bend,A=G.width(a,m),B=G.width(b,m);
      function strip(l,r,c,h=0,L=l,R=r,H=h) {
        const u=edge(s,l,h),w=edge(s,r,H),y=edge(t,L,h),z=edge(t,R,H);
        v.push(...u,...w,...y,...w,...y,...z);tint.set(c);
        for(let i=0;i<6;i++)rgb.push(tint.r,tint.g,tint.b);
      }
      strip(A,m.rad,["#423035","#35776a","#996747"][map],-1,B,m.rad,-1);
      strip(-m.edge,A,["#464354","#506070","#6a5151"][map],0,-m.edge,B);
      for(const side of [-1,1]){
        const d=side<0?-m.edge:A,D=side<0?-m.edge:B;
        strip(d,d,j%4<2?red:cream,0,D,D,15);
        strip(d,d+side*17,j%4<2?red:cream,15,D,D+side*17);
        strip(d-side*11,d-side*8,gold,.5,D-side*11,D-side*8);
        if(j%5<2 && !m.spots.some(p=>Math.abs(p.s-s)<105))strip(side*61-2,side*61+2,"#e7d6b4",.5);
      }
      if((a+b)/2>=.19 && (a+b)/2<.76)strip(m.split,A,"#925135",.2,m.split,B);
      const n=G.nose(a)*16,o=G.nose(b)*16;
      if(n||o){
        for(const side of [-1,1])strip(m.split+side*n,m.split+side*n,ink,0,m.split+side*o,m.split+side*o,14);
        strip(m.split-n,m.split+n,j%4<2?cream:red,14,m.split-o,m.split+o);

      }
      if(j===0||j===N-1)for(let i=m.wide?-14:-8;i<(m.wide?14:8);i++)strip(i*22,(i+1)*22,(i+j)%2?cream:ink,1);
    }
    const g=keep(new T.BufferGeometry());g.setAttribute("position",new T.Float32BufferAttribute(v,3));g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
    scene.add(new T.Mesh(g,road));
  }
  const lamp=(x,h,z)=>{
    box(ink,x,h+21,z,12,22,12);orb(red,x,h,z,30,37,30);orb("#ff6530",x,h,z,21,38,31);
    box(gold,x,h-22,z,5,14,5);
  };
  const shops=[];
  for(let j=0;j<52;j++)for(const side of [-1,1]){
    const s=j*m.L/52,p=G.point(m,s),d=side<0?-m.edge:G.width(p.bend,m);
    if(side>0 && p.bend>-.04 && p.bend<1.04)continue;
    shops.push({s,j,side:side*m.side,p:G.point(m,s,(d+side*101)*m.side)});
  }
  function shop({p,s,j,side},low){
    const a=-side,h=190+60*Math.sin(j*23),i=(j+(side>0?1:0))%4;
    anchor(p,0,p.road);
    if(map===1 && side*m.side<0){
      box("#197e91",side*250,-65,0,700,25,235);
      box("#176068",a*25,62,0,12,125,12);box(cream,a*25,121,0,16,10,16);
      if(j%4===0){box(cream,side*120,65,0,6,200,6);box(red,side*160,103,0,80,40,4);}
      return;
    }
    box(["#593642","#347581","#8c4636"][map],0,h/2-70,0,144,h+140,154);
    box(map===2?"#295052":ink,0,h,0,166,13,172);
    if(map===2)box("#39716c",0,h+13,0,123,18,150);
    box(i%2?gold:cream,a*73,51,0,4,58,128);
    box(i%2?"#0b7174":red,a*78,87,0,41,11,153);
    if(!low){
      for(let k=-2;k<=2;k++)box(cream,a*79,87,k*30,42,12,12);
      box(ink,a*76,41,0,5,7,133);
      for(let k=-1;k<=1;k++)box(ink,a*76,40,k*54,6,80,5);
    }
    board(i,a*63,121,70,87,41);
    lamp(a*88,62,49);
  }
  function scooter(p,focus,h,time){
    p.drawn=true;
    const q=p.q, c=color(q), power=q[16] && !calm ? q[17] || 1 : 0;
    // 挨撞時只有車的圖閃白、彈開，鏡頭和名牌仍照原位置。
    const hop=p.hop>0 ? p.hop*p.hop : 0, at=hop ? {x:p.x+p.hopX*hop,y:p.y+p.hopY*hop} : p;
    white=p.flash>0;
    anchor(at,h,p.a);
    part(disc,focus?gold:c,0,.9,0,G.R*2,G.R*2,1,-Math.PI/2);
    part(disc,ink,0,1,0,46,46,1,-Math.PI/2);
    for(const z of [-G.AXLE,G.AXLE])part(wheel,ink,0,10,z,20,9,20,0,Math.PI/2);
    box(ink,0,14,0,9,7,57);
    anchor(at,h,p.a,calm?0:-q[25]*.68-(p.lean||0)*.24+(p.pop||0)*.12*Math.sin(time*60));
    if(power){base.scale.z=1+.046*power; base.updateMatrix();}
    orb(c,0,18,5,35,21,45);box(ink,0,26,3,30,6,34);
    box(c,0,26,-18,26,24,9);box(ink,0,38,-18,46,3,4);
    for(const i of [-1,1]){
      box(ink,i*19,44,-18,2,14,2);orb(cream,i*20,51,-18,9,7,5);
      box(c,i*15,40,-10,9,10,24,.22);box(ink,i*12,25,-5,9,18,10);
      box(gold,i*16,16,21,6,5,5);
    }
    orb(c,0,40,-4,32,36,24);orb(ink,0,59,-7,33,29,32);orb(c,0,63,-7,34,27,33);
    orb(focus?gold:cream,0,64,-7,8,26,34);box(cream,0,57,9,21,3,2);
    box(ink,0,38,15,42,29,23);box(c,0,39,15,40,26,24);
    box(cream,0,51,15,43,4,25);board(5,0,39,27.3,29,15);
    box(red,0,20,26,23,6,4);box(p.brake?"#ff3617":"#fff4ab",0,21,28,p.brake?32:15,p.brake?8:2,1);
    if(p.brake && !calm)for(const side of [-1,1]){
      box(gold,side*28,12,24,3,5,21);
      box(cream,side*33,9,31,4,3,12);
    }
    box(cream,0,13,25,13,6,2);
    if(q[16]&&!calm)for(const i of [-1,1]){
      const length=23+power*21+Math.sin(time*43+i)*6;
      part(flame,power===3?"#1ecfe7":power===2?"#ff4716":"#ffac13",i*13,11,26+length/2,17,length,16,Math.PI/2);
      part(flame,power===3?"#f6ffff":"#fff58a",i*13,14,25+length*.34,11,length*.68,12,Math.PI/2);
    }
    white=false;
  }
  let yaw,focus,zoom=0,low=stage.low,bad=0,size="",lost=false;
  const loss=()=>{lost=true;};canvas.addEventListener("webglcontextlost",loss);
  const pools=[cube,ball,disc,wheel,flame,...boards],point=new T.Vector3();
  const clampGrid=s=>clamp((320-s)/360,0,1);
  const delta=(s,o)=>s-o-Math.round((s-o)/m.L)*m.L;
  return {
    get lost(){return lost;},
    draw(x,W,H,p,L,time,dt,gate){
      if(!low && dt>0){bad=Math.max(0,bad+(dt>.023?1:-.5));if(bad>18)low=true;}
      const key=W+"x"+H+low;
      if(size!==key){
        size=key;const ratio=Math.min(low?.83:1.5,devicePixelRatio, (low?860:1540)/W);
        renderer.setSize(W*ratio,H*ratio,false);
      }
      for(const mesh of pools)mesh.count=0;
      for(const car of L){
        car.head=null;
        car.along=car.q[13];
      }
      const q=p.q, s=p.along, h=0, slip=q[25], speed=calm ? 0 : q[16] ? .45+.24*(q[17]||1) : 0;
      if(speed)zoom=Math.max(speed*.72,zoom);
      zoom+=(speed-zoom)*(1-Math.exp(-dt*6));
      const surface=G.point(m,s), road=surface.road;
      const edge=clamp((Math.abs(q[14])-m.edge+132)/125,0,1);
      const aim=road+G.angle(p.a-road)*(.32-.24*edge)+clamp(surface.curve*66,-.14,.14);
      if(focus!==p.id){yaw=aim;focus=p.id;}
      yaw+=G.angle(aim-yaw)*(calm?1:1-Math.exp(-dt*(slip?6:16)));
      const grid=clampGrid(q[13]);
      const dist=254+18*zoom+grid*155, rise=162+63*edge+7*zoom+grid*284;
      const center=grid && L.length>1 ? L.reduce((sum,b)=>sum+b.along-s,0)/L.length*grid : 0;
      cam.aspect=W/H;cam.fov=54+zoom*11+Math.max(0,2-W/H)*14;cam.updateProjectionMatrix();
      const [ox,oy]=calm?[0,0]:e.fx.off(), sx=ox*Math.cos(yaw), sz=ox*Math.sin(yaw);
      cam.position.set(p.y-Math.sin(yaw)*dist+sx,h+rise+oy,-p.x+Math.cos(yaw)*dist-center+sz);
      cam.lookAt(p.y+Math.sin(yaw)*(194-grid*144)+sx,h+13+oy,-p.x-Math.cos(yaw)*(194-grid*144)-center+sz);
      cam.updateMatrixWorld();
      const visible=u=>delta(u,s)>-160-grid*120 && delta(u,s)<(low?850:1450);
      for(const a of shops)if(visible(a.s) && delta(a.s,s)>55 &&
        (a.p.x-p.x)*Math.cos(yaw)+(a.p.y-p.y)*Math.sin(yaw)>124 &&
        ((a.p.y-p.y)*Math.cos(a.p.road)-(a.p.x-p.x)*Math.sin(a.p.road))*a.side>72)shop(a,low);
      if(visible(0) && delta(0,s)>100){
        const z=G.point(m,0);anchor(z,0,z.road);
        for(const side of [-1,1]){box(red,side*(m.edge+18),105,0,18,214,18);lamp(side*151,155,0);}
        box(red,0,204,0,m.edge*2+75,23,23);box(gold,0,220,0,m.edge*2+92,9,30);
        board(4,0,198,14,172,54);
      }
      for(const u of m.lanes)if(visible(u.s)){
        anchor(u,.4,u.road);
        if(u.entry && delta(u.s,s)>-10 && G.gateDistance(u,p.x,p.y,p.a)>0){
          const half=G.gateWidth(m)/2;
          for(const i of [-1,1])box(red,i*half,68,0,5,136,5);
          box(gold,0,136,0,half*2,4,5);
          box(gold,0,1,0,half*2,.6,5);
        }
        if(!u.entry)for(const i of [-1,1])box(cream,i*13,0,0,37,.2,9,0,0,-i*.66);
      }
      for(const u of m.spots)if(visible(u.s) && delta(u.s,s)>-120){
        anchor(u,0,u.road);
        if(u.k==="water"){
          part(disc,"#142532",0,0,0,70,70,1,-Math.PI/2);
          part(disc,"#2584ad",-3,.36,0,57,65,1,-Math.PI/2);
          part(disc,"#41b4ce",6,.55,5,43,47,1,-Math.PI/2);
          for(const [dx,dz,w] of [[-6,-18,31],[10,-11,19],[-14,13,24],[4,19,14]]){
            box("#dcfbff",dx,1,dz,w,.3,3);
          }
          for(const i of [-1,1]){
            orb("#42c6e9",i*25,2,-15,15,4,10);
            orb("#c4f8ff",i*30,10,-12,5,10,5);
          }
        } else {
          box(gold,0,.35,0,70,.01,70);
          for(const i of [-1,1])for(const j of [-1,1]){
            box(cream,i*11,1,j*12,30,.5,9,0,0,-i*.57);
          }
        }
      }
      for(const car of L)if(car!==p&&!car.q[23]&&visible(car.along)){
        const dx=car.x-p.x,dy=car.y-p.y;
        const front=dx*Math.cos(yaw)+dy*Math.sin(yaw);
        // 同隊可並行，重疊時仍投影隊友名牌，避免遮住跟拍車。
        if(e.g.A && car.q[10]===q[10] && dx*dx+dy*dy<42*42){car.drawn=true;continue;}
        if(!grid && front< -32 && Math.abs(dx*Math.sin(yaw)-dy*Math.cos(yaw))<55)continue;
        scooter(car,false,0,time);
      }
      scooter(p,p.id===e.me,h,time);
      for(const mesh of pools)if(mesh.count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
      renderer.render(scene,cam);
      x.clearRect(0,0,W,H);
      for(const car of L){
        if(!car.drawn)continue;
        car.drawn=false;
        const y=0;
        point.set(car.y,y,-car.x).project(cam);
        car.sx=(point.x+1)*W/2;car.sy=(1-point.y)*H/2;
        const tilt=calm?0:car.q[25]*.68+(car.lean||0)*.24;
        point.set(car.y+Math.cos(car.a)*tilt*62+Math.sin(car.a)*7,y+79,-car.x+Math.sin(car.a)*tilt*62-Math.cos(car.a)*7).project(cam);
        car.hx=(point.x+1)*W/2;
        car.head=(1-point.y)*H/2;
      }
      if(!calm&&zoom>.12){
        x.strokeStyle=q[17]===3?"#96faff":q[17]===2?"#ffcd79":"#fff5d1";x.globalAlpha=zoom*.73;x.lineWidth=2;x.beginPath();
        for(let j=0;j<zoom*(low?16:30);j++){
          const a=j*2.4,k=.62+(time*2+j*.378)% .6,dx=Math.cos(a)*W*.55,dy=Math.sin(a)*H*.65;
          x.moveTo(W/2+dx*k,H*.42+dy*k);x.lineTo(W/2+dx*(k+.24*zoom),H*.42+dy*(k+.24*zoom));
        }
        x.stroke();x.globalAlpha=1;
      }
      if(!calm && G.smoking(q)){
        point.set(p.y,h+6,-p.x).project(cam);
        for(let i=0;i<14;i++){
          const f=(time*3+i*.12)%1;
          const side=i%2?1:-1, X=(point.x+1)*W/2+(side*27-slip*110)*(1+f),Y=(1-point.y)*H/2+f*49;
          x.strokeStyle=i%3?gold:cream;x.lineWidth=3;
          x.beginPath();x.moveTo(X,Y);x.lineTo(X+side*6-slip*32,Y+7);x.stroke();
        }
      }
      if(gate){
        point.set(gate.y,135,-gate.x).project(cam);
        if(point.z<1)return {sx:(point.x+1)*W/2,sy:(1-point.y)*H/2};
      }
    },
    end(){
      canvas.removeEventListener("webglcontextlost",loss);
      for(const v of resources)v.dispose();
      stage.racing=false;stage.schedule();
      renderer.dispose();renderer.forceContextLoss();canvas.remove();canvas.width=atlas.width=0;
    }
  };
}
