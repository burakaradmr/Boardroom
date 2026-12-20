import * as T from 'three'
import {restHands} from './hands.js'

// Living executives: planted-foot walking, sit/stand, eye-neck-spine gaze, weight shifts,
// conversational hands. app.js drives intent (from the models' own JSON), this file drives bodies.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), UP=V(0,1,0), clamp=T.MathUtils.clamp, pi=Math.PI
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
const damp=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt))
const rnd=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.floor(Math.random()*a.length)]
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)), deg=pi/180
const at=b=>b.getWorldPosition(V())
const SIDES=[['Left',1],['Right',-1]]

// ---- bone helpers -------------------------------------------------------------------
const q1=new T.Quaternion(),q2=new T.Quaternion()
export function aim(b,child,dir){
  if(!b||!child)return
  const o=at(b),old=at(child).sub(o).normalize()
  b.getWorldQuaternion(q1).premultiply(q2.setFromUnitVectors(old,dir.clone().normalize()))
  b.quaternion.copy(b.parent.getWorldQuaternion(q2).invert().multiply(q1)); b.updateMatrixWorld(true)
}
function spin(b,axis,angle){
  if(!b||Math.abs(angle)<1e-5)return
  const p=b.parent.getWorldQuaternion(new T.Quaternion()),i=p.clone().invert()
  b.quaternion.premultiply(i.multiply(q2.setFromAxisAngle(axis,angle)).multiply(p)); b.updateMatrixWorld(true)
}
// two-bone IK: root -> mid -> end reaches target, the mid joint bends toward pole
function reach(root,mid,end,target,pole,lens){
  const a=at(root),d=target.clone().sub(a),[l1,l2]=lens,len=clamp(d.length(),Math.abs(l1-l2)+.02,(l1+l2)*.998)
  d.normalize()
  const side=pole.clone().addScaledVector(d,-pole.dot(d)).normalize(),cos=clamp((l1*l1+len*len-l2*l2)/(2*l1*len),-1,1)
  const bend=d.clone().multiplyScalar(cos*l1).addScaledVector(side,Math.sqrt(1-cos*cos)*l1)
  aim(root,mid,bend); aim(mid,end,d.multiplyScalar(len).sub(bend))
}

// Called from actor() while the rig still stands in its bind pose, facing +Z.
export function measure(obj,b,face){
  obj.updateMatrixWorld(true)
  const sole=new T.Box3().setFromObject(obj,true).min.y,hip=at(b.Hips),bones=Object.values(b),bind=bones.map(x=>x.quaternion.clone())
  const m={bones,standH:hip.y-sole,ankle:{},footQ:{},leg:{},arm:{},foot:{}}
  // the chin, carried by the head bone (head bones sit at different heights in every rig)
  {const S=obj.scale.y,h=at(b.Head); m.chin=b.Head.worldToLocal(V(h.x,sole+(face.eye-.112)*S,obj.getWorldPosition(V()).z+(face.z-.005)*S))}
  for(const [n,s] of SIDES){
    const u=at(b[n+'UpLeg']),k=at(b[n+'Leg']),f=at(b[n+'Foot'])
    m.ankle[n]=f.y-sole; m.footQ[n]=b[n+'Foot'].getWorldQuaternion(new T.Quaternion())
    m.leg[n]=[u.distanceTo(k),k.distanceTo(f)]; m.foot[n]=V(s*Math.max(.085,Math.abs(u.x-hip.x)*.92),0,0)
    const a=at(b[n+'Arm']),e=at(b[n+'ForeArm']),w=at(b[n+'Hand']); m.arm[n]=[a.distanceTo(e),e.distanceTo(w)]
    aim(b[n+'Arm'],b[n+'ForeArm'],V(s*.13,-1,-.02)); aim(b[n+'ForeArm'],b[n+'Hand'],V(-s*.02,-1,.34))
    if(b[n+'HandMiddle1'])aim(b[n+'Hand'],b[n+'HandMiddle1'],V(-s*.04,-1,.14))
    for(const f2 of ['Index','Middle','Ring','Pinky'])for(let j=1;j<=3;j++)b[n+'Hand'+f2+j]?.rotateZ(-s*(.2+.05*j))
  }
  m.standQ=bones.map(x=>x.quaternion.clone())
  bones.forEach((x,i)=>x.quaternion.copy(bind[i])); obj.updateMatrixWorld(true)
  return m
}

// ---- floor plan ---------------------------------------------------------------------
export const PLACES={
  pencere:{ad:'Pencere önü',at:[-1.6,-2.36],look:[-1.9,1.35,-6]},
  kitaplik:{ad:'Kitaplık ve Brooklyn tablosu',at:[-1.98,1.5],look:[-3.05,1.45,.75]},
  lounge:{ad:'Deri dinlenme koltuğu',at:[1.25,2.8],look:[2.15,.55,3.85]},
  arka_duvar:{ad:'Arka duvar ve konsol',at:[-1.15,2.72],look:[.1,1.1,4.4]},
  masa:{ad:'Toplantı masasının başı',at:[1.02,2.36],look:[-.05,.74,.5]},
  dolap:{ad:'Yan dolap ve taş duvar',at:[2.02,1.5],look:[2.95,.95,.3]},
  oda:{ad:'Odanın köşesi, geniş bakış',at:[-2.15,2.75],look:[.5,1,-1]},
  ekran:{ad:'Sunum alanı',at:[-.75,-1.62],look:[0,1.1,.5]}
}
const WINDOW_SPOTS=[[-1.8,-2.36],[-1.4,-2.36],[-1.6,-2.55]]
const FIXED=[[-.85,.85,-1.24,1.96],[-.3,.3,2.15,2.76],[-1.04,2.44,-2.64,-2.12],[2.5,3.3,-1.3,2.75],[-3.3,-2.9,-3,4.5],
  [-.62,.62,3.1,3.72],[1.5,2.75,3.25,4.5],[-2.75,-1.5,3.25,4.5],[-1.25,1.25,4,4.5],[2.3,3.3,-2.6,-1.8],[-3.3,-2.3,-2.6,-1.8]]
const CELL=.1,X0=-2.7,Z0=-2.95,NX=55,NZ=66
function findPath(from,to,chairs){
  const rects=FIXED.concat(chairs.map(c=>[c.x-.27,c.x+.27,c.z-.27,c.z+.27])),R=.2
  const free=(x,z)=>x>-2.72&&x<2.75&&z>-2.95&&z<3.6&&!rects.some(([l,r,n,f])=>x>l-R&&x<r+R&&z>n-R&&z<f+R)
  const id=(i,j)=>j*NX+i,px=i=>X0+i*CELL,pz=j=>Z0+j*CELL
  const near=(x,z)=>{let best=-1,d=1e9;for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const e=(px(i)-x)**2+(pz(j)-z)**2;if(e<d&&free(px(i),pz(j))){d=e;best=id(i,j)}}return best}
  const s=near(...from),g=near(...to),cost=new Float32Array(NX*NZ).fill(1e9),prev=new Int32Array(NX*NZ).fill(-1),open=[s]
  cost[s]=0; const gi=g%NX,gj=Math.floor(g/NX),h=n=>Math.hypot(n%NX-gi,Math.floor(n/NX)-gj)
  while(open.length){
    let k=0; for(let i=1;i<open.length;i++)if(cost[open[i]]+h(open[i])<cost[open[k]]+h(open[k]))k=i
    const n=open.splice(k,1)[0]; if(n===g)break
    const i=n%NX,j=Math.floor(n/NX)
    for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){
      const u=i+a,v=j+b; if((!a&&!b)||u<0||v<0||u>=NX||v>=NZ||!free(px(u),pz(v)))continue
      const m=id(u,v),c=cost[n]+Math.hypot(a,b); if(c<cost[m]-1e-4){if(cost[m]>1e8)open.push(m);cost[m]=c;prev[m]=n}
    }
  }
  if(cost[g]>1e8)return null
  let pts=[]; for(let n=g;n>=0;n=prev[n])pts.unshift([px(n%NX),pz(Math.floor(n/NX))])
  const clear=(a,b)=>{const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.04);for(let i=0;i<=n;i++)if(!free(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n))return false;return true}
  const out=[pts[0]]; let i=0
  while(i<pts.length-1){let j=pts.length-1;while(j>i+1&&!clear(pts[i],pts[j]))j--;out.push(pts[j]);i=j}
  if(free(...to))out[out.length-1]=to
  return out
}

// ---- one person ---------------------------------------------------------------------
const STYLE={ // temperament: lean, gesture size, curiosity, blink, seat-back preference
  codex:{energy:1,breath:4.2,nod:.8,home:'ekran'},claude:{energy:.72,breath:4.9,nod:.7},gemini:{energy:.85,breath:4.5,nod:1.1}}

const ROAM=false // idle wandering off for now; true brings it back
export function createLife({cast,chairs,camera,scene}){
  const people={},V0=V()
  let speaker='',stage='',lens=null,level=0,busy=false,roam=performance.now()/1000+rnd(14,22),userOn=false,now=0
  // soft contact shadow that follows each person (the room itself has baked light)
  const cv=Object.assign(document.createElement('canvas'),{width:64,height:64}),cx=cv.getContext('2d'),gr=cx.createRadialGradient(32,32,2,32,32,32)
  gr.addColorStop(0,'rgba(0,0,0,.62)');gr.addColorStop(.5,'rgba(0,0,0,.25)');gr.addColorStop(1,'rgba(0,0,0,0)');cx.fillStyle=gr;cx.fillRect(0,0,64,64)
  const blob=new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false,toneMapped:false})

  function register(key,o){
    const m=o.m,b=o.b,seated=!!chairs[key],g=o.group
    g.updateMatrixWorld(true)
    const p=people[key]={key,o,m,b,style:STYLE[key]||STYLE.claude,seated,st:seated?0:1,x:g.position.x,z:g.position.z,yaw:g.rotation.y,hipY:seated?.575:m.standH,
      home:{x:g.position.x,z:g.position.z,yaw:g.rotation.y},push:0,speed:0,vx:0,vz:0,feet:{},task:null,place:seated?'koltuk':'ekran',dest:null,goalX:undefined,goalZ:undefined,bodyYaw:null,
      gx:0,gy:0,ex:0,ey:0,gaze:null,gazeUntil:0,override:null,blink:0,blinkAt:rnd(1,4),lean:0,leanTo:0,roll:0,rollTo:0,sway:0,swayTo:0,poseAt:rnd(3,8),
      tilt:0,tiltTo:0,nodT:9,nodAt:rnd(3,8),hand:{Left:{w:0,to:0,p:V(),d:V(0,0,1)},Right:{w:0,to:0,p:V(),d:V(0,0,1)}},rest:{Left:seated?1:0,Right:seated?1:0},
      mode:'rahat',modeUntil:0,beat:null,seed:rnd(0,50),twist:0,tail:0,tailV:0,lastLookedUp:0,stepBack:null,_lastStepBack:0}
    if(seated){p.seatFoot=.5*(at(b.LeftFoot).sub(g.position).dot(fwd(p.yaw))+at(b.RightFoot).sub(g.position).dot(fwd(p.yaw))); p.chair={g:chairs[key],x:chairs[key].position.x,z:chairs[key].position.z}}
    for(const [n] of SIDES){const h=homeFoot(p,n);p.feet[n]={pos:h,yaw:p.yaw,t:1,from:h.clone(),fy:p.yaw,lift:0,pitch:0,
      shade:Object.assign(new T.Mesh(new T.PlaneGeometry(.2,.4),blob),{renderOrder:1})}; p.feet[n].shade.rotation.order='YXZ'; scene.add(p.feet[n].shade)}
  }
  for(const [key,o] of Object.entries(cast))register(key,o)
  function pickWindowSpot(p){
    const taken=new Set(Object.values(people).filter(q=>q!==p&&(q.dest==='pencere'||q.goalX!==undefined)).map(q=>`${q.goalX??WINDOW_SPOTS[0][0]},${q.goalZ??WINDOW_SPOTS[0][1]}`))
    for(const [wx,wz] of WINDOW_SPOTS)if(!taken.has(`${wx},${wz}`))return[wx,wz]
    return WINDOW_SPOTS[0]
  }
  function fwd(y){return V(Math.sin(y),0,Math.cos(y))}
  function left(y){return V(Math.cos(y),0,-Math.sin(y))}
  function homeFoot(p,n,lead=0){
    const f=p.st<.999&&p.seated?p.seatFoot*(1-ease(p.st)):0
    return V(p.x,0,p.z).addScaledVector(left(p.yaw),p.m.foot[n].x*(p.st<.5?1.25:1)).addScaledVector(fwd(p.yaw),f+(n==='Left'?.02:-.015)).add(V(p.vx*lead,0,p.vz*lead))
  }
  const headOf=p=>at(p.b.Head).add(V(0,.07,0))
  const screenCenter=V(.77,1.65,-2.54)
  let display=false,listening=false,viewer=null,typing=false,pass=null
  const boss=()=>userOn?camera.position.clone():viewer?viewer.clone():V(0,1.36,2.6)
  function attention(p){
    const distance=Math.hypot(camera.position.x-p.x,camera.position.z-p.z)
    p.nearViewer=userOn&&distance<(p.nearViewer?1.8:1.42)
    const target=listening||p.nearViewer?'burak':display?'tv':null
    if(p.attention!==target){
      p.attention=target;p.blinkAt=Math.min(p.blinkAt,now+.08)
      if(!p.task&&p.st>.99)p.bodyYaw=target?null:p.home.yaw
    }
    return target==='burak'?boss():target==='tv'?screenCenter:null
  }
  const THINGS={laptop:V(.56,.86,.32),defter:V(-.62,.78,.3),masa:V(0,.77,.3),pencere:V(-.4,1.5,-6),tablo:V(-3,1.5,.75),kitaplik:V(-3,1.4,2.4),tavan:V(0,3,.4),koltuk:V(2.1,.6,3.85),duvar:V(0,1.5,4.4),zemin:V(.4,0,2.6),dolap:V(2.9,.9,.3),bitki:V(2.64,1.2,-2.18)}
  function resolve(name){
    if(name==='burak')return boss
    if(people[name])return ()=>headOf(people[name])
    if(PLACES[name])return ()=>V(...PLACES[name].look)
    if(THINGS[name])return ()=>THINGS[name]
    return null
  }

  // ---- intent -----------------------------------------------------------------------
  function* wait(s){let t=0;while(t<s)t+=yield}
  function* glide(s,f){let t=0;while(t<s){t+=yield;f(ease(t/s))}f(1)}
  function* turnTo(p,yaw){p.bodyYaw=yaw;let t=0;while(Math.abs(wrap(p.yaw-yaw))>.12&&t<3)t+=yield}
  function* standUp(p){
    if(!p.seated||p.st>.99)return
    p.critical=true;p.rest.Left=p.rest.Right=0; p.mode='rahat'; p.leanTo=4*deg
    const s=Math.sign(p.home.x)
    yield* wait(.35)
    yield* glide(.95,k=>{p.push=k*.5;p.x=p.home.x+s*p.push})
    const x0=p.x,z0=p.z,f=fwd(p.yaw)
    for(const [n] of SIDES)p.feet[n].lock=p.feet[n].pos.clone()
    yield* glide(1.25,k=>{p.st=k;p.x=x0+f.x*p.seatFoot*k;p.z=z0+f.z*p.seatFoot*k})
    for(const [n] of SIDES)p.feet[n].lock=null
    p.st=1;p.leanTo=0;p.critical=false
  }
  function* sitDown(p){
    const s=Math.sign(p.home.x),f=fwd(p.home.yaw),x1=p.home.x+s*.5,z1=p.home.z
    yield* turnTo(p,p.home.yaw); p.yaw=p.home.yaw; p.bodyYaw=null; p.critical=true
    const x0=p.x,z0=p.z
    for(const [n] of SIDES)p.feet[n].lock=V(x1,0,z1).addScaledVector(left(p.yaw),p.m.foot[n].x*1.25).addScaledVector(f,p.seatFoot)
    yield* glide(1.35,k=>{p.st=1-k;p.x=x0+(x1-x0)*k;p.z=z0+(z1-z0)*k})
    p.st=0; for(const [n] of SIDES)p.feet[n].lock=null
    yield* wait(.25)
    yield* glide(.9,k=>{p.push=.5*(1-k);p.x=p.home.x+s*p.push})
    p.x=p.home.x;p.z=p.home.z;p.rest.Left=p.rest.Right=1;p.place='koltuk';p.critical=false
  }
  function* walk(p,to,exit){
    function buildChairs(){
      const c=Object.values(people).filter(q=>q.chair).map(q=>({x:q.chair.g.position.x,z:q.chair.g.position.z}))
        .concat([{x:1.18,z:-.69},{x:-1.18,z:-.69}],Object.values(people).filter(q=>q!==p&&q.st>.5).map(q=>({x:q.x,z:q.z})))
      if(userOn)c.push({x:camera.position.x,z:camera.position.z})
      return c
    }
    let chairsNow=buildChairs(),start=[p.x,p.z],path=[]
    if(exit){path.push(exit);start=exit}
    const route=findPath(start,to,chairsNow)
    if(route)path.push(...route.slice(route.length===1?0:1))
    // if no route, path stays empty — loop below waits and re-plans
    p.mode='rahat'
    let i=0,stuck=0,lastReplan=0,totalT=0
    while(totalT<20){
      const dt=yield;totalT+=dt
      if(totalT>20)break
      // no path or reached end: wait for a route
      if(path.length===0||i>=path.length){
        p.speed=damp(p.speed,0,3.2,dt)
        if(totalT-lastReplan>1){
          chairsNow=buildChairs()
          const fresh=findPath([p.x,p.z],to,chairsNow)
          if(fresh&&fresh.length>1){path=fresh;i=0;lastReplan=totalT}
          else{lastReplan=totalT}
        }
        continue
      }
      const [a,b]=path[i],dx=a-p.x,dz=b-p.z,d=Math.hypot(dx,dz),last=i===path.length-1
      if(d<(last?.04:.2)){i++;if(last)break;stuck=0;lastReplan=totalT;continue}
      const want=Math.atan2(dx,dz),off=Math.abs(wrap(want-p.yaw)); p.bodyYaw=want
      const block=Object.values(people).some(q=>q!==p&&q.st>.5&&Math.hypot(q.x-p.x,q.z-p.z)<.62&&(q.x-p.x)*dx+(q.z-p.z)*dz>0)
        ||(userOn&&Math.hypot(camera.position.x-p.x,camera.position.z-p.z)<.7&&(camera.position.x-p.x)*dx+(camera.position.z-p.z)*dz>0)
      stuck=block?stuck+dt:0
      if(stuck>1.2&&totalT-lastReplan>1.5){
        chairsNow=buildChairs()
        const fresh=findPath([p.x,p.z],to,chairsNow)
        if(fresh&&fresh.length>1){path=fresh;i=0;stuck=0;lastReplan=totalT;continue}
        lastReplan=totalT
      }
      const top=block?0:(.92+.16*p.style.energy)*clamp(1.25-off*1.1,0,1)*(last?clamp(d/.45,.22,1):1)
      p.speed=damp(p.speed,top,top<p.speed?7:3.2,dt)
      const s=Math.min(d,p.speed*dt)/d; p.vx=dx/d*p.speed;p.vz=dz/d*p.speed
      p.x+=dx*s;p.z+=dz*s
    }
    p._arrived=(path.length>0&&i>=path.length)
    p.speed=p.vx=p.vz=0
  }
  const dock=p=>[p.home.x+Math.sign(p.home.x)*.5+Math.sin(p.home.yaw)*p.seatFoot,p.home.z+Math.cos(p.home.yaw)*p.seatFoot]
  const lane=p=>[dock(p)[0]-Math.sign(p.home.x)*.06,1.18]
  function* approach(p,spot){
    p.dest='yardim';p.override=null
    const exit=p.seated&&p.st<.5?lane(p):null
    yield* standUp(p)
    if(Math.hypot(p.x-spot[0],p.z-spot[1])>.12)yield* walk(p,spot,exit)
    p.dest=null
    if(Math.hypot(p.x-spot[0],p.z-spot[1])>.32){p.place='yolda';return}
    p.place='yardim'
    yield* turnTo(p,Math.atan2(-p.x,1.6-p.z))
    p.help=true
  }
  function* visit(p,name){
    p.help=false
    const place=PLACES[name]; p.dest=name; p.goalX=undefined;p.goalZ=undefined
    if(name==='pencere'){const spot=pickWindowSpot(p);p.goalX=spot[0];p.goalZ=spot[1]}
    p.override=null
    const to=name==='pencere'&&p.goalX!==undefined?[p.goalX,p.goalZ]:place.at
    // if someone is near the target, offset 0.6-0.8m beside it
    let goal=to
    const nearby=Object.values(people).filter(q=>q!==p&&q.st>.3&&Math.hypot(q.x-to[0],q.z-to[1])<.75)
    if(nearby.length>0){
      const offs=[[.7,0],[-.7,0],[0,.7],[0,-.7],[.5,.5],[-.5,.5]]
      for(const[dx,dz]of offs){
        const tx=to[0]+dx,tz=to[1]+dz
        const blocked=FIXED.some(([l,r,n,f])=>tx>l+.15&&tx<r-.15&&tz>n+.15&&tz<f-.15)
        const tooClose=Object.values(people).some(q=>q!==p&&Math.hypot(q.x-tx,q.z-tz)<.45)
        if(!blocked&&!tooClose&&Math.abs(tx)<2.7&&tz>-2.88&&tz<4.15){goal=[tx,tz];break}
      }
    }
    const exit=p.seated&&p.st<.5?lane(p):null
    yield* standUp(p)
    yield* walk(p,goal,exit)
    if(!p._arrived){p.place='yolda';p.dest=null;return}
    p.place=name; p.override={f:()=>V(...place.look),until:Infinity}
    yield* turnTo(p,Math.atan2(place.look[0]-p.x,place.look[2]-p.z))
  }
  function* goHome(p){
    p.help=false
    p.override=null; p.dest=null; p.goalX=undefined;p.goalZ=undefined
    if(!p.seated){
      const h=p.home
      while(true){
        yield* walk(p,[h.x,h.z],null)
        if(p._arrived){yield* turnTo(p,h.yaw);p.place='ekran';return}
        yield* wait(2)
      }
    }
    if(p.st<.5)return
    const l=lane(p)
    while(true){
      yield* walk(p,l,null)
      if(p._arrived)break
      yield* wait(2)
    }
    const d=dock(p); let t=0
    while(Math.hypot(d[0]-p.x,d[1]-p.z)>.03&&t<4){const dt=yield;t+=dt;const dx=d[0]-p.x,dz=d[1]-p.z,n=Math.hypot(dx,dz),v=Math.min(.6,n/dt);p.bodyYaw=n>.35?Math.atan2(dx,dz):p.home.yaw;p.vx=dx/n*v;p.vz=dz/n*v;p.x+=p.vx*dt;p.z+=p.vz*dt}
    p.vx=p.vz=0
    yield* sitDown(p)
  }
  function run(p,gen){
    // never cut someone off halfway out of a chair: finish that movement, then follow the new intent
    const old=p.task; p.done?.(); p.stepBack=null;p.speed=p.vx=p.vz=0
    const all=(function*(){let dt=yield;while(old&&p.critical){if(old.next(dt).done)break;dt=yield}yield* gen})()
    all.next(); return new Promise(ok=>{p.task=all;p.done=ok})
  }

  // Keep feet planted while the seat rolls back. The shared clock also
  // keeps the handoff in sync when rendering expensive frames.
  function* receive(p,device){
    const clear=Math.max(.32,p.seatFoot-.05),sign=Math.sign(p.home.x)
    const start=wrap(p.yaw-p.home.yaw),turn=p.chair.g.rotation.y-start
    const forward=fwd(p.home.yaw)
    p.bodyYaw=null;p.critical=true;p.mode='rahat'
    for(;;){
      const t=pass===device?device.t:1
      p.yaw=wrap(p.home.yaw+start*(1-ease(t/.22)))
      p.chair.g.rotation.y=turn+wrap(p.yaw-p.home.yaw)
      p.push=clear*ease((t-.04)/.20)*(1-ease((t-.82)/.18))
      p.st=ease((t-.18)/.25)*(1-ease((t-.62)/.24))
      p.x=p.home.x+sign*p.push+forward.x*p.seatFoot*p.st
      p.z=p.home.z+forward.z*p.seatFoot*p.st
      for(const [n] of SIDES){
        const F=p.feet[n]
        if(p.st>.01)F.lock??=F.pos.clone()
        else F.lock=null
      }
      if(t>=1)break
      yield
    }
    p.critical=false
  }
  function deskPose(p){
    const receiving=pass?.to===p.key, giving=pass?.from===p.key
    const typingHere=typing&&(typing.who||'gemini')===p.key&&!pass
    p.keys=null;p.grab=null;p.deskLean=0
    if(p.help&&!pass){
      const close=Math.abs(p.x)<.94
      p.deskLean=close?.78:.34
      if(close&&typingHere)p.keys=typing
      return V(0,.93,1.56)
    }
    if(!(receiving||giving||typingHere))return null
    const desk=typingHere?typing:pass
    const spot=V(desk.x??.56,desk.y??.762,desk.z??.32)
    const distance=Math.hypot(spot.x-p.x,spot.z-p.z)
    if(typingHere){
      if(distance<.83&&(!p.seated||p.st<.12)){
        p.keys=typing
        p.deskLean=p.seated?clamp(.1+(distance-.43)*.8,.10,.31):.86
      }
      return spot.addScaledVector(UP,.105)
    }
    const grip=giving?1-ease((pass.t-.32)/.18):ease((pass.t-.33)/.18)*(1-ease((pass.t-.86)/.14))
    if(grip>0&&distance<1.72){
      p.grab={spot,weight:grip}
      p.deskLean=grip*(p.st>.5?.7:clamp((distance-.28)*.58,.08,.4))
    }
    return spot.clone().addScaledVector(UP,.07)
  }
  // ---- per frame --------------------------------------------------------------------
  function mind(p,t){
    const talking=speaker===p.key
    if(p.override&&t>p.override.until)p.override=null
    if(t>p.gazeUntil){
      const others=Object.keys(people).filter(k=>k!==p.key),r=Math.random()
      let name
      if(talking)name=r<.62?'burak':r<.86?pick(others):'masa'
      else if(speaker)name=r<.74?speaker:r<.86?'burak':r<.93?pick(others):p.key==='gemini'?'laptop':'defter'
      else if(p.st>.5)name=r<.45?pick(['pencere','tavan','tablo','bitki','dolap']):r<.8?pick(others):'burak'
      else name=r<.3?pick(others):r<.5?(p.key==='gemini'?'laptop':'defter'):r<.72?'pencere':r<.88?'burak':'tablo'
      p.gaze=resolve(name)
      p.gazeUntil=t+(talking?rnd(1.6,3.6):speaker?rnd(2.6,6.5):rnd(2.4,7))
      if(Math.random()<.55)p.blinkAt=Math.min(p.blinkAt,t+.05) // people blink as the eyes jump
    }
    if(t>p.poseAt){
      p.poseAt=t+rnd(6,15)
      if(p.st<.5)p.leanTo=pick([-5,-2.5,1.5,4.5,7])*deg*(p.rest.Left?1:.4)
      else p.leanTo=rnd(-1,1.5)*deg
      p.rollTo=rnd(-2.2,2.2)*deg; p.swayTo=p.st>.5?pick([-1,1])*rnd(.6,1):rnd(-.3,.3); p.tiltTo=rnd(-4.5,4.5)*deg
      if(!talking&&t>p.modeUntil){
        // resting hands differ: seated keep the table, think, or drop one hand; standing clasp or hang
        p.mode=p.st<.5?pick(['rahat','rahat','rahat','dusun','tek']):pick(['rahat','kavus','kavus','bel'])
        p.modeUntil=t+rnd(6,13)
      }
    }
    if(!talking&&speaker&&t>p.nodAt){p.nodAt=t+rnd(3.5,9)/p.style.nod;p.nodT=0}
    if(talking&&(!p.beat||t>p.beat.until)){
      const r=Math.random(); p.beat={start:t,until:t+rnd(1.3,3.1),hands:r<.4?['Right']:r<.68?['Left']:r<.9?['Left','Right']:[],x:rnd(-.06,.13),y:rnd(-.05,.12),z:rnd(-.05,.1)}
      if(p.point&&Math.random()<.6)p.beat.hands=[]
    }
    if(!talking)p.beat=null
  }
  // palm normal from the bones (works for every rig); curl closes the fingers towards it
  const palmOf=(b,n,s)=>at(b[n+'HandMiddle1']).sub(at(b[n+'Hand'])).cross(at(b[n+'HandPinky1']).sub(at(b[n+'HandIndex1']))).normalize().multiplyScalar(-s)
  function rollPalm(b,n,s,want){
    const ax=at(b[n+'HandMiddle1']).sub(at(b[n+'Hand'])).normalize(),a=palmOf(b,n,s).projectOnPlane(ax).normalize(),w=want.clone().projectOnPlane(ax)
    if(w.lengthSq()<.02)return
    w.normalize(); const ang=clamp(Math.atan2(a.clone().cross(w).dot(ax),a.dot(w)),-1.7,1.7)
    spin(b[n+'ForeArm'],at(b[n+'Hand']).sub(at(b[n+'ForeArm'])).normalize(),ang*.6)
    const ax2=at(b[n+'HandMiddle1']).sub(at(b[n+'Hand'])).normalize(),a2=palmOf(b,n,s).projectOnPlane(ax2).normalize(),w2=want.clone().projectOnPlane(ax2).normalize()
    spin(b[n+'Hand'],ax2,clamp(Math.atan2(a2.clone().cross(w2).dot(ax2),a2.dot(w2)),-1,1))
  }
  function curlFingers(b,n,s,c){
    if(c<.01)return
    const pn=palmOf(b,n,s),mid=at(b[n+'HandMiddle2']).sub(at(b[n+'HandMiddle1'])).projectOnPlane(pn).normalize()
    for(const x of ['Index','Ring','Pinky']){ // close the fan first
      const A=b[n+'Hand'+x+'1'],d=at(b[n+'Hand'+x+'2']).sub(at(A)).projectOnPlane(pn).normalize()
      spin(A,pn,Math.atan2(d.clone().cross(mid).dot(pn),d.dot(mid))*Math.min(.7,c*2.2))
    }
    if(c>.5&&b[n+'HandThumb2']){ // the thumb folds in along the fist
      const A=b[n+'HandThumb1'],d=at(b[n+'HandThumb2']).sub(at(A)).projectOnPlane(pn).normalize()
      spin(A,pn,Math.atan2(d.clone().cross(mid).dot(pn),d.dot(mid))*.55*c)
    }
    for(const [i,x] of ['Index','Middle','Ring','Pinky'].entries())for(let j=1;j<=3;j++){
      const B=b[n+'Hand'+x+j],N=b[n+'Hand'+x+(j+1)],P=b[n+'Hand'+x+(j-1)]; if(!B)continue
      const d=(N?at(N).sub(at(B)):P?at(B).sub(at(P)):null); if(!d)continue
      const ax=d.normalize().cross(pn); if(ax.lengthSq()>.04)spin(B,ax.normalize(),c*(.85+.07*i)*[1,1.15,.7][j-1])
    }
  }
  function arms(p,t,dt,walkAmt){
    const {b,m,o}=p,f=fwd(p.yaw),l=left(p.yaw),talking=speaker===p.key,scale=p.style.energy
    const coding=p.keys,grab=p.grab
    const lap=p.seated&&p.st<.1&&(Math.abs(wrap(p.yaw-p.home.yaw))>.38||!['gemini','claude'].includes(p.key))
    for(const [n,s] of SIDES){
      const h=p.hand[n],A=m.arm[n][0]+m.arm[n][1],sh=at(b[n+'Arm']),aimAt=V(),dir=V(),palm=V(); let want=0,curl=0
      const put=(x,y,z)=>aimAt.copy(sh).addScaledVector(l,s*x).addScaledVector(UP,y).addScaledVector(f,z)
      const target=talking&&p.point&&t<p.point.until?p.point.f():null
      if(walkAmt>.25)want=0
      else if(grab){
        // Pick opposite edges, even as the computer turns through 180 degrees.
        const yaw=pass.yaw??p.yaw
        const u=left(yaw),v=fwd(yaw)
        const edge=Math.abs(u.dot(l))*.156+Math.abs(v.dot(l))*.11
        aimAt.copy(grab.spot).addScaledVector(l,s*(edge+.036)).addScaledVector(f,-.103).addScaledVector(UP,.048)
        dir.copy(f).addScaledVector(l,-s*.35).addScaledVector(UP,-.12)
        palm.copy(l).multiplyScalar(-s).addScaledVector(UP,-.36)
        want=grab.weight;curl=.51
      }else if(coding){
        const key=coding[n]
        aimAt.set(key.x,(coding.y??.762)+.05-.014*key.press,key.z).addScaledVector(f,-.14)
        dir.copy(f).addScaledVector(UP,-.14-key.press*.045);palm.set(0,-1,0);want=1;curl=.2+.12*key.press
      }else if(p.help&&Math.abs(p.x)<.94){
        // Support both wrists along the table edge, leaving the keyboard clear.
        aimAt.set(Math.sign(p.x)*.455-s*.19,.792,1.79-s*.07*Math.sign(p.x))
        dir.set(-p.x*.52,-.10,-1).normalize();palm.set(0,-1,0)
        want=1;curl=.17
      }else if(lap&&(!talking||!p.beat)){
        aimAt.copy(at(b.Hips)).addScaledVector(f,.24).addScaledVector(l,s*.148);aimAt.y=.665
        dir.copy(f).addScaledVector(l,-s*.24).addScaledVector(UP,-.095)
        palm.set(0,-1,0);want=1;curl=.2
      }
      else if(target&&s===(target.clone().sub(sh).dot(l)>=0?1:-1)){
        dir.copy(target).sub(sh).normalize(); if(dir.y>.5)dir.y=.5
        aimAt.copy(sh).addScaledVector(dir.normalize(),A*.86); want=1
      }else if(p.beat?.hands.includes(n)){
        // A brief lift, a speech accent, then a softer return. Offset the second hand.
        const elapsed=t-p.beat.start-(s>0&&p.beat.hands.length===2?.11:0)
        const phase=clamp(elapsed/(p.beat.until-p.beat.start),0,1)
        const lift=ease(phase/.24)*ease((1-phase)/.42)
        const accent=p.accent*lift
        put(-.02+p.beat.x+.025*lift,-.32+p.beat.y+.085*lift+.052*accent,A*.57+p.beat.z+.06*lift+.032*accent)
        dir.copy(f).addScaledVector(l,-s*.35).addScaledVector(UP,.14+.18*lift+.21*accent)
        want=clamp(scale*(.45+.55*lift),0,1)
        palm.copy(l).multiplyScalar(-s*.7).addScaledVector(UP,.26+.36*lift)
        curl=.36-.15*lift-.08*accent
      }else if(p.mode==='dusun'&&s===(p.key==='claude'?1:-1)&&!talking){
        // chin on a loose fist: knuckles nestled right under the chin tip, elbow out & forward
        aimAt.copy(b.Head.localToWorld(m.chin.clone())).addScaledVector(fwd(p.yaw+p.gx+p.twist),.038).addScaledVector(l,s*.036).addScaledVector(UP,-.042); dir.copy(UP).addScaledVector(l,-s*.36).addScaledVector(f,-.14); want=1; palm.copy(f).multiplyScalar(-1).addScaledVector(l,-s*.25); curl=.95
      }else if(p.st>.5&&p.mode==='kavus'){
        aimAt.copy(at(b.Hips)).addScaledVector(f,.25+(s>0?.022:0)).addScaledVector(l,s*.075).addScaledVector(UP,.11+(s>0?.02:0)); dir.copy(l).multiplyScalar(-s).addScaledVector(UP,-.42).addScaledVector(f,.28); want=1; palm.copy(f).multiplyScalar(-1); curl=.34
      }else if(p.st>.5&&p.mode==='bel'&&s>0){
        aimAt.copy(at(b.Hips)).addScaledVector(l,.215).addScaledVector(UP,.11).addScaledVector(f,.06); dir.copy(f).multiplyScalar(.5).addScaledVector(l,-.55).addScaledVector(UP,-.35); want=1; palm.copy(l).multiplyScalar(-1); curl=.30
      }else if(p.st<.5&&(p.push>.02||(p.mode==='tek'&&s<0&&!talking))){
        // hand on the thigh
        put(.03,-.38,.34); dir.copy(f).addScaledVector(UP,-.25).addScaledVector(l,-s*.25); want=1; palm.copy(UP).multiplyScalar(-1); curl=.24
      }
      if(want>0){h.n??=V(); if(h.w<.02){h.p.copy(aimAt);h.d.copy(dir);h.n.copy(palm)} const k=1-Math.exp(-dt*(coding?21:grab?19:talking?7:4)); h.p.lerp(aimAt,k); h.d.lerp(dir,k); h.n.lerp(palm,k)}
      h.c=damp(h.c||0,curl,5,dt)
      h.to=want; h.w=damp(h.w,want,coding||grab?10:want>h.w?4.2:3.4,dt)
      if(!p.help&&!coding&&!grab&&!lap&&p.st<.5&&p.push<.05&&p.mode!=='tek')h.p.y=Math.max(h.p.y,.85)
      if(h.w>.01){
        const chain=[b[n+'Arm'],b[n+'ForeArm'],b[n+'Hand']],pre=chain.map(x=>x.quaternion.clone()),e=ease(h.w)
        // Torso-clearance guard: never let the wrist sink into the chest/abdomen
        const chest=at(b.Spine1||b.Spine||b.Hips), rel=h.p.clone().sub(chest)
        const latD=rel.dot(l), fwdD=rel.dot(f), upD=rel.dot(UP)
        if(upD>-.28&&upD<.36&&Math.abs(latD)<.185&&fwdD<.185){
          h.p.addScaledVector(f,.185-fwdD)
        }
        // Elbow pole: always outward, and forward whenever the hand is in front of the torso (prevents forearm clipping chest)
        const poleFwd=lap?-.27:p.mode==='dusun'?.62:p.mode==='kavus'?.35:p.mode==='bel'?-.12:(h.p.clone().sub(sh).dot(f)>.05?.22:-.12)
        const poleLat=lap?.48:p.mode==='bel'?1.6:p.mode==='kavus'?1.2:p.mode==='dusun'?.88:.85
        const pole=V().copy(UP).multiplyScalar(p.mode==='dusun'?-.72:-.85).addScaledVector(l,s*poleLat).addScaledVector(f,poleFwd)
        reach(chain[0],chain[1],chain[2],h.p,pole,m.arm[n]); if(b[n+'HandMiddle1']){if(!lap&&!coding&&p.mode==='dusun'&&h.c>.5)h.d.normalize().lerp(at(b[n+'Hand']).sub(at(b[n+'ForeArm'])).normalize(),.42) // the wrist stays nearly straight
          aim(chain[2],b[n+'HandMiddle1'],h.d); if(h.n.lengthSq()>.05)rollPalm(b,n,s,h.n)}
        chain.forEach((x,i)=>x.quaternion.slerpQuaternions(pre[i],x.quaternion.clone(),e)); chain[0].updateMatrixWorld(true)
        if(b[n+'HandMiddle1'])curlFingers(b,n,s,h.c*e)
        if(coding){
          const key=coding[n],finger=b[n+'HandIndex1']
          if(finger&&b[n+'HandIndex2'])aim(finger,b[n+'HandIndex2'],V(key.x,(coding.y??.762)+.023-.009*key.press,key.z).sub(at(finger)))
        }
      }
      // subtle finger life
      for(const [i,x] of ['Index','Middle','Ring','Pinky'].entries())b[n+'Hand'+x+'1']?.rotateZ(s*.07*Math.sin(t*(.5+.13*i)+p.seed+i*1.7)*(1-.6*p.st*0))
    }
    if(p.seated&&p.st<.01&&p.push<.03){
      const w=n=>p.rest[n]*(1-ease(clamp(p.hand[n].w*1.6,0,1)))
      p.tableW=damp(p.tableW??1,Math.abs(wrap(p.yaw-p.home.yaw))>.55?0:1,6,dt)
      if(['claude','gemini'].includes(p.key))restHands(o,p.key,{weight:{Left:w('Left')*p.tableW,Right:w('Right')*p.tableW}})
    }else p.tableW=0
  }
  function body(p,t,dt){
    const {b,m,o}=p,g=o.group
    if(p.task){const r=p.task.next(dt);if(r.done){p.task=null;const d=p.done;p.done=null;d?.()}}
    const ks=ease(p.st)
    if(p.chair)p.chair.g.position.x=p.chair.x+Math.sign(p.home.x)*p.push
    const talking=speaker===p.key
    const desk=deskPose(p),focusPoint=desk||attention(p)
    // Swivel with the seat when the viewer stands behind a seated colleague.
    if(p.chair&&p.st<.01&&!p.task){
      const delta=focusPoint?wrap(Math.atan2(focusPoint.x-p.x,focusPoint.z-p.z)-p.home.yaw):0
      const turn=Math.sign(delta)*Math.max(0,Math.abs(delta)-.95)
      const desired=p.home.yaw+turn
      p.yaw=wrap(p.yaw+clamp(wrap(desired-p.yaw)*(1-Math.exp(-dt*4)),-dt*2.7,dt*2.7))
      p.chair.baseYaw??=p.chair.g.rotation.y
      p.chair.g.rotation.y=p.chair.baseYaw+wrap(p.yaw-p.home.yaw)
    }
    // a standing speaker turns to the listeners instead of talking to the wall
    if(!p.task&&p.st>.99){
      if(!focusPoint&&talking&&p.place==='ekran'){ // presenter's stance: shoulders open to the table and the screen, face to the listener
        const c=stage===p.key&&lens?lens:boss(),y=Math.atan2(c.x-p.x,c.z-p.z)+.36
        if(Math.abs(wrap(y-p.yaw))>.14)p.bodyYaw=y
      }
      const goal=focusPoint||(talking&&p.place==='ekran'?null:talking?boss():p.override?p.override.f():speaker?headOf(people[speaker]):null)
      if(goal){const y=Math.atan2(goal.x-p.x,goal.z-p.z);if(Math.abs(wrap(y-p.yaw))>(talking?.55:.75))p.bodyYaw=y-.25*Math.sign(wrap(y-p.yaw))}
    }
    if(p.bodyYaw!==null){const d=wrap(p.bodyYaw-p.yaw);p.yaw=wrap(p.yaw+clamp(d*(1-Math.exp(-dt*5)),-dt*2.9,dt*2.9));if(Math.abs(d)<.02&&!p.task)p.bodyYaw=null}
    mind(p,t)
    // ---- manners: react to the user walking nearby
    if(userOn&&!p.task&&!talking&&!desk){
      const dx=camera.position.x-p.x,dz=camera.position.z-p.z,dist=Math.hypot(dx,dz)
      if(p.st>.5){ // standing, not speaking
        if(dist<1.3){
          // half step back when user is very close
          if(dist<.55&&dist>.01&&!p.stepBack&&now>p._lastStepBack+4){
            const nx=dx/dist,nz=dz/dist
            const tx=p.x-nx*.25,tz=p.z-nz*.25
            const onFurniture=FIXED.some(([l,r,n,f])=>tx>l+.15&&tx<r-.15&&tz>n+.15&&tz<f-.15)
            const nearOther=Object.values(people).some(q=>q!==p&&q.st>.3&&Math.hypot(q.x-tx,q.z-tz)<.5)
            if(!onFurniture&&!nearOther&&Math.abs(tx)<2.7&&tz>-2.88&&tz<4.15){
              p.stepBack={target:{x:tx,z:tz}};p._lastStepBack=now
            }
          }
        }

      }
    }
    // cancel step-back if person started talking, got a task, or user left
    if(p.stepBack&&(!userOn||p.task||desk||talking||p.st<.5)){p.stepBack=null;p.speed=p.vx=p.vz=0}
    // execute step-back independently so it finishes even if conditions change mid-step
    if(p.stepBack){
      const dx2=p.stepBack.target.x-p.x,dz2=p.stepBack.target.z-p.z,d2=Math.hypot(dx2,dz2)
      if(d2<.02){p.stepBack=null;p.speed=p.vx=p.vz=0}
      else{const speed=.5;p.speed=speed;p.vx=dx2/d2*speed;p.vz=dz2/d2*speed;p.x+=p.vx*dt;p.z+=p.vz*dt}
    }
    for(const k of ['lean','roll','sway','tilt'])p[k]=damp(p[k],p[k+'To'],1.5,dt)
    // ---- feet: planted in the world, they only move by stepping
    const walkAmt=clamp(p.speed/.8,0,1),T0=.5-.06*walkAmt
    for(const [n] of SIDES){
      const F=p.feet[n],other=p.feet[n==='Left'?'Right':'Left']
      if(F.lock){F.pos.lerp(F.lock,1-Math.exp(-dt*9));F.yaw=p.yaw;F.t=1;F.lift=damp(F.lift,0,12,dt);continue}
      if(p.st<.5){F.pos.copy(homeFoot(p,n));F.yaw=p.yaw;F.t=1;F.lift=F.pitch=0;continue}
      if(F.t>=1){
        const h=homeFoot(p,n,p.speed>.05?T0*.5:0),far=Math.hypot(h.x-F.pos.x,h.z-F.pos.z),tw=Math.abs(wrap(p.yaw-F.yaw))
        if(other.t>=.97&&(far>(p.speed>.05?.1:.05)||tw>.4)&&far+tw*.2>=Math.hypot(...['x','z'].map(a=>homeFoot(p,n==='Left'?'Right':'Left',0)[a]-other.pos[a]))*.8){F.t=0;F.from.copy(F.pos);F.fy=F.yaw}
      }
      if(F.t<1){
        F.t=Math.min(1,F.t+dt/T0); const k=F.t,e=ease(k),to=homeFoot(p,n,(1-k)*T0+(p.speed>.05?T0*.5:0))
        F.pos.lerpVectors(F.from,to,e); F.yaw=F.fy+wrap(p.yaw-F.fy)*e
        const big=clamp(F.from.distanceTo(to)/.5,.25,1); F.lift=Math.sin(pi*k)*.075*big; F.pitch=(k<.4?Math.sin(k/.4*pi/2)*.5*(1-k):-.22*Math.sin((k-.4)/.6*pi))*big
      }else{F.lift=0; const back=V(p.x,0,p.z).sub(F.pos).dot(fwd(p.yaw)); F.pitch=damp(F.pitch,clamp((back-.1)*1.9,0,.5)*walkAmt,18,dt)}
    }
    // ---- pelvis
    const f=fwd(p.yaw),l=left(p.yaw),R=l, step=p.feet.Left.pos.clone().sub(p.feet.Right.pos).dot(f)*walkAmt
    const stanceSide=p.feet.Left.t<1?-1:p.feet.Right.t<1?1:0
    p.walkSway=damp(p.walkSway||0,stanceSide*.022*walkAmt,7,dt)
    const breath=Math.sin(t*2*pi/p.style.breath+p.seed), breathe=breath*(1+.3*Math.sin(t*.17+p.seed))
    const sx=p.sway*.036*ks*(1-walkAmt)+p.walkSway
    let hip=T.MathUtils.lerp(.575,m.standH-.012-Math.abs(p.sway)*.006,ks)
    for(const [n] of SIDES){const F=p.feet[n],d=Math.hypot(F.pos.x-p.x-l.x*(sx+m.foot[n].x),F.pos.z-p.z-l.z*(sx+m.foot[n].x)),L=(m.leg[n][0]+m.leg[n][1])*.994;if(p.st>.6)hip=Math.min(hip,m.ankle[n]+F.lift+Math.sin(Math.max(0,F.pitch))*.12+Math.sqrt(Math.max(.2,L*L-d*d))+(m.standH-m.ankle[n]-m.leg[n][0]-m.leg[n][1]))}
    p.hipY=p.st>.02&&p.st<.98?hip:damp(p.hipY,hip,14,dt)
    g.position.set(p.x+l.x*sx,p.hipY,p.z+l.z*sx); g.rotation.y=p.yaw
    m.bones.forEach((x,i)=>x.quaternion.slerpQuaternions(p.seated?o.seatQ[i]:m.standQ[i],m.standQ[i],ks)); g.updateMatrixWorld(true)
    spin(b.Hips,UP,-step*.16); spin(b.Hips,f,(p.sway*3.8*deg*ks+p.walkSway*1.6)*(1-.3*walkAmt))
    if(p.st>.02&&p.st<.98)spin(b.Hips,R,.5*Math.sin(pi*p.st)) // trunk tips forward to rise
    // ---- gaze: eyes first, then head, then shoulders
    const eye=headOf(p),goal=focusPoint||(talking&&p.point&&t<p.point.until&&(t%2.4)<.9?p.point.f:p.override&&!talking?p.override.f:p.gaze||boss)()
    const d=goal.clone().sub(eye),on=stage===p.key; let yaw=wrap(Math.atan2(d.x,d.z)-p.yaw),elev=Math.atan2(d.y,Math.hypot(d.x,d.z))
    if(!focusPoint&&(talking||on)&&p.speed<.2){ // colleagues and papers get a glance inside this cone; the face stays with the listener
      const c=(on&&lens&&!userOn?lens:boss()).clone().sub(eye),to=wrap(Math.atan2(c.x,c.z)-p.yaw),lim=talking?.52:.8
      if(talking&&p.gaze&&goal.distanceTo(boss())<.05)yaw=to
      yaw=to+clamp(wrap(yaw-to),-lim,lim); elev=clamp(elev,-.2,.2)
    }
    const walking=p.speed>.2, wantY=clamp(walking?yaw*.35:yaw,-1.75,1.75), wantP=walking?elev*.3-.04:elev
    p.twist=damp(p.twist,clamp(wantY*.28,-.42,.42)*(p.st<.5?1:.8),2.6,dt)
    const was=p.gx; const chin=!focusPoint&&p.mode==='dusun'&&p.st<.5&&!talking&&!on // a propped head turns little: the eyes and the torso do the rest
    p.gx=damp(p.gx,clamp((wantY-p.twist)*(chin?.5:.82),chin?-.42:-1.1,chin?.42:1.1),5.2,dt); p.gy=damp(p.gy,clamp(wantP*.72,-.5,.42),5,dt)
    p.ex=damp(p.ex,clamp(wantY-p.twist-p.gx,-.5,.5),24,dt); p.ey=damp(p.ey,clamp(wantP-p.gy,-.4,.35),24,dt)
    p.deskTilt=damp(p.deskTilt||0,p.deskLean,p.grab?11:7,dt)
    if(p.deskTilt>.001)spin(b.Hips,R,p.deskTilt*.63)
    if(t>=(p.fixUntil||0)){
      p.fixUntil=t+rnd(.42,1.65)
      p.fixX=rnd(-.019,.019);p.fixY=rnd(-.009,.009)
    }
    p.jx=damp(p.jx||0,p.fixX,32,dt);p.jy=damp(p.jy||0,p.fixY,32,dt)
    const lean=p.lean+p.deskTilt*.37+(talking?.035+.03*Math.sin(t*1.1+p.seed)*p.style.energy:0)+.022*walkAmt
    for(const [n,k] of [['Spine',.3],['Spine1',.35],['Spine2',.35]]){spin(b[n],R,lean*k+breathe*.006);spin(b[n],UP,p.twist*k+step*.09*k*3);spin(b[n],f,-(p.sway*3.3*deg*ks+p.walkSway*1.5)*k+p.roll*k)}
    for(const [n,s] of SIDES)spin(b[n+'Shoulder'],f,s*breathe*.011)
    p.nodT+=dt; const nod=p.nodT<1.15?Math.sin(p.nodT/1.15*2*pi*1.5-.2)*.06*(1-p.nodT/1.15)*p.style.nod+.02:0
    const speak=talking?.028*Math.sin(t*4.1+p.seed)*(.4+level)+.02*Math.sin(t*2.3):0
    spin(b.Neck,UP,p.gx*.38);spin(b.Neck,R,-p.gy*.35-lean*.5+nod*.4)
    spin(b.Head,UP,p.gx*.62);spin(b.Head,R,-p.gy*.65-lean*.5+nod+speak);spin(b.Head,fwd(p.yaw+p.gx),p.tilt+p.gx*.06)
    if(b.PonytailRoot){p.tailV+=(-(p.gx-was)/Math.max(dt,.004)*.5-p.tail*46-p.tailV*5)*dt;p.tail=clamp(p.tail+p.tailV*dt,-.3,.3);spin(b.PonytailRoot,f,p.tail*.5)}
    // ---- legs
    for(const [n,s] of SIDES){
      const F=p.feet[n],heel=Math.max(0,Math.sin(F.pitch))*.12
      const ank=F.pos.clone();ank.y=m.ankle[n]+F.lift+heel; ank.addScaledVector(fwd(F.yaw),heel*.35)
      reach(b[n+'UpLeg'],b[n+'Leg'],b[n+'Foot'],ank,f.clone().addScaledVector(l,s*(p.st<.5?.18:.14)).addScaledVector(UP,p.st<.5?.58:0),m.leg[n])
      const want=new T.Quaternion().setFromAxisAngle(UP,F.yaw+s*.09).multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),F.pitch)).multiply(m.footQ[n])
      const foot=b[n+'Foot']; foot.quaternion.copy(foot.parent.getWorldQuaternion(q2).invert().multiply(want)); foot.updateMatrixWorld(true)
      F.shade.position.set(F.pos.x,.026,F.pos.z).addScaledVector(fwd(F.yaw),.06);F.shade.rotation.set(-pi/2,F.yaw,0);F.shade.scale.setScalar(1.15-F.lift*3)
      // arm swings against the same-side leg
      if(walkAmt>.02){const a=F.pos.clone().sub(V(p.x,0,p.z)).dot(f);spin(b[n+'Arm'],R,a*.95*walkAmt);spin(b[n+'ForeArm'],R,-(.16+Math.max(0,-a)*.7)*walkAmt)}
    }
    p.accent=damp(p.accent||0,talking?level:0,level>(p.accent||0)?17:6,dt)
    arms(p,t,dt,walkAmt)
    // ---- eyes
    p.blinkAt<t&&(p.blinkT=-dt*.5,p.lidTime=rnd(.155,.215),p.blinkAt=t+(Math.random()<.13?.28:rnd(2.6,5.8)))
    p.blinkT=(p.blinkT??9)+dt; const bt=p.blinkT/(p.lidTime||.18); o.blink=bt<.36?ease(bt/.36):ease((1-bt)/.59)
    const X=clamp((p.ex+p.jx)/.5,-1,1),Y=clamp((p.ey+p.jy)/.42,-1,1),M={eyeLookOutLeft:X,eyeLookInRight:X,eyeLookInLeft:-X,eyeLookOutRight:-X,eyeLookUpLeft:Y,eyeLookUpRight:Y,eyeLookDownLeft:-Y,eyeLookDownRight:-Y}
    for(const face of o.faces)for(const n in M){const i=face.morphTargetDictionary[n];if(i!==undefined)face.morphTargetInfluences[i]=Math.max(0,M[n])}
  }

  const life={
    places:PLACES,people,register,
    remove(key){
      const p=people[key];if(!p)return
      for(const foot of Object.values(p.feet)){scene.remove(foot.shade);foot.shade.geometry.dispose()}
      p.done?.();delete people[key]
      for(const q of Object.values(people)){q.gaze=null;q.gazeUntil=0}
    },
    update(dt,t,s){
      const next=s.pass
      if(next&&(!pass||next.to!==pass.to||next.from!==pass.from)){
        const p=people[next.to]
        if(p?.seated&&p.st<.01&&!p.task&&next.from!==next.to){
          run(p,receive(p,next))
        }
      }
      pass=next;typing=s.typing;display=s.display;listening=s.listening;viewer=s.viewer
      now=t;speaker=s.active;stage=s.stage||'';lens=s.lens||null;level=s.talk;userOn=s.user;dt=Math.min(dt,.05)
      // left alone, they live: every now and then someone gets up to look around
      if(ROAM&&!busy&&!speaker&&!typing&&!pass&&t>roam){
        roam=t+rnd(22,42); const free=Object.values(people).filter(p=>!p.task)
        if(free.length===3){
          const p=pick(free),used=Object.values(people).map(q=>q.place),to=pick(Object.keys(PLACES).filter(k=>!used.includes(k)&&k!=='ekran'))
          run(p,(function*(){yield* visit(p,to);yield* wait(rnd(6,11));yield* goHome(p)})())
        }
      }
      for(const p of Object.values(people))body(p,t,dt)
    },
    assist(ids){
      const spots=[[-.56,2.22],[.56,2.22],[-1.26,2.64],[1.26,2.64],[-.59,3.04]]
      const available=spots.slice(),tasks=[]
      const order=ids.slice().sort((a,b)=>Number(b==='claude')-Number(a==='claude')||Number(b==='gemini')-Number(a==='gemini'))
      for(const p of Object.values(people))if((p.help||p.dest==='yardim')&&!ids.includes(p.key))life.home(p.key)
      for(const id of order){
        const p=people[id];if(!p)continue
        const index=available.findIndex(([x,z])=>Math.sign(x)===Math.sign(p.home.x)&&(!userOn||Math.hypot(x-camera.position.x,z-camera.position.z)>.75))
        const spot=available.splice(index<0?0:index,1)[0]
        if(!spot)continue
        p.help=false
        tasks.push(run(p,approach(p,spot)))
      }
      return Promise.all(tasks)
    },
    helping(key){const p=people[key];return !!(p?.help||p?.dest==='yardim'||p?.place==='yardim')},
    go(key,name){const p=people[key];if(!PLACES[name])return Promise.resolve();return run(p,visit(p,name))},
    home(key){const p=people[key];p.help=false;p.dest=null;if(p.place==='yardim')p.place='yolda';return run(p,goHome(p))},
    busy(v){busy=v;roam=now+rnd(15,25)},
    getDynamicObstacles(){
      const obs=[]
      for(const p of Object.values(people)){
        if(p.st>.3)obs.push({x:p.x,z:p.z,r:.34,kind:'person'})
        if(p.chair)obs.push({x:p.chair.g.position.x,z:p.chair.g.position.z,r:.27,kind:'chair'})
      }
      obs.push({x:1.18,z:-.69,r:.27,kind:'chair'},{x:-1.18,z:-.69,r:.27,kind:'chair'})
      return obs
    },
    taken(){return Object.values(people).map(p=>p.dest||p.place)},
    place:key=>people[key].place,
    away:key=>people[key].place!=='koltuk'&&people[key].place!=='ekran'||!!people[key].dest||people[key].st>.5&&people[key].seated,
    express(key,{jest,bak,nesne}={}){
      const p=people[key],look=resolve(bak)||null
      if(look)p.override={f:look,until:now+3}
      p.point=jest==='isaret'?{f:resolve(nesne)||(PLACES[p.place]?()=>V(...PLACES[p.place].look):()=>V(0,.8,.4)),until:now+rnd(3.5,5)}:null
      p.mode=({dusun:'dusun',kollar:'kavus',bel:'bel'})[jest]||'rahat'; p.modeUntil=now+10
    },
    hush(key){const p=people[key];if(p){p.point=null;if(PLACES[p.place])p.override={f:()=>V(...PLACES[p.place].look),until:now+4}}},
    head:key=>headOf(people[key]),
    eye(key){const p=people[key],h=headOf(p),pl=PLACES[p.place],to=pl?V(...pl.look):V(0,1,0);return {pos:h.addScaledVector(to.clone().sub(h).setY(0).normalize(),.16),to,group:p.o.group}},
    // a flattering, unobstructed camera for someone who is up and about
    frame(key){
      const p=people[key],h=headOf(p),c=boss(),facing=p.speed>.2?p.yaw:Math.atan2(c.x-h.x,c.z-h.z),others=Object.values(people).filter(q=>q!==p)
      const spot=(a,r)=>V(clamp(h.x+Math.sin(facing+a)*r,-2.5,2.4),1.55,clamp(h.z+Math.cos(facing+a)*r,-2.8,3.4))
      const cost=(a,r)=>{ // nobody else's shoulder in the shot, speaker's face toward us, not too close
        const c=spot(a,r),sx=h.x-c.x,sz=h.z-c.z,L=sx*sx+sz*sz; let v=Math.abs(Math.abs(a)-.35)*.8+Math.max(0,1.35-Math.sqrt(L))*4
        for(const q of others){const k=clamp(((q.x-c.x)*sx+(q.z-c.z)*sz)/L,0,1),d=Math.hypot(c.x+sx*k-q.x,c.z+sz*k-q.z);v+=Math.max(0,.62-d)*9}
        return v
      }
      let best=p.shot,v=best?cost(...best)-.5:1e9
      for(const a of [.35,-.35,.7,-.7,1.05,-1.05,1.4,-1.4])for(const r of [1.85,1.5,2.4]){const w=cost(a,r);if(w<v){v=w;best=[a,r]}}
      p.shot=best; const pos=spot(...best)
      return {pos,look:h.add(V(0,-.17,0))}
    },
    debug:people
  }
  return life
}
