import * as T from 'three'

const keys=new Set(), clamp=T.MathUtils.clamp
const codes=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight']
const $=id=>document.getElementById(id)
const clampPitch=p=>clamp(p,-1.56,1.07)
const turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k
// Fixed furniture obstacles (permanent). People, chairs, and standing spots are dynamic.
const blocked=[
 [-1.06,1.06,-1.42,2.16],        // meeting table body
 [-1.19,2.67,-2.87,-1.95],       // credenza / presentation area
 [2.30,3,-1.47,2.91],            // right wall furniture
 [-3,-2.06,-2.76,-1.62],         // left wall furniture
 [2.06,3,-2.76,-1.62],           // right wall furniture
 // back-wall lounge: armchairs + side tables, credenza
 [1.06,2.75,3.4,4.19],[-2.75,-1.06,3.4,4.19],[-1.3,1.3,3.85,4.19],
 [-.82,.82,3.0,3.85],            // back wall credenza
 [-.4,.4,2.1,2.86]               // CEO chair behind head of table
]
function legal(x,z,obs){
 return Math.abs(x)<2.75&&z>-2.91&&z<4.19&&!blocked.some(([l,r,n,f])=>x>l&&x<r&&z>n&&z<f)
  &&!(obs||[]).some(o=>{const dx=x-o.x,dz=z-o.z;return dx*dx+dz*dz<(o.r+.25)**2})
}
function clear(ax,az,bx,bz,obs){
 const n=Math.ceil(Math.hypot(ax-bx,az-bz)/.045)
 for(let i=1;i<=n;i++)if(!legal(ax+(bx-ax)*i/n,az+(bz-az)*i/n,obs))return false
 return true
}
// Find a short path round the meeting table even if the player starts on the other side.
// obs: dynamic obstacle circles [{x,z,r}]; any navigation node inside one is filtered.
function toWindow(x,z,obs){
 const nodes=[[x,z],[-1.61,-2.88],[-1.86,2.43],[1.90,2.43],[-1.86,-1.46],[-1.56,-1.36],[1.79,-1.56],[2.08,3.34],[-2.17,1.30],[-1.28,2.38],[1.32,2.38],[-1.6,-2.10],[0,3.13]]
 // if the primary window spot is occupied, try alternate free spots nearby
 const WIN_ALTS=[[-1.8,-2.88],[-1.4,-2.88],[-1.61,-2.65]]
 let end=nodes[1]
 if(obs&&obs.some(o=>{const dx=end[0]-o.x,dz=end[1]-o.z;return dx*dx+dz*dz<(o.r+.28)**2})){
  for(const alt of WIN_ALTS){
   if(!obs.some(o=>{const dx=alt[0]-o.x,dz=alt[1]-o.z;return dx*dx+dz*dz<(o.r+.28)**2})){end=alt;break}
  }
 }
 nodes[1]=end
 // filter nodes inside dynamic obstacles (keep start and end)
 const safe=nodes.map(([nx,nz],i)=>{
  if(i===0||i===1)return true
  if((obs||[]).some(o=>{const dx=nx-o.x,dz=nz-o.z;return dx*dx+dz*dz<(o.r+.22)**2}))return false
  return true
 })
 const costs=nodes.map(()=>Infinity), prev=[],seen=new Set()
 costs[0]=0
 for(let n=0;n<nodes.length;n++){
  let a=-1
  for(let i=0;i<nodes.length;i++)if(!seen.has(i)&&(a===-1||costs[i]<costs[a]))a=i
  if(a<0||!Number.isFinite(costs[a])||a===1)break
  seen.add(a)
  nodes.forEach(([u,v],i)=>{
   if(!safe[i])return
   const [xx,zz]=nodes[a], c=costs[a]+Math.hypot(xx-u,zz-v)
   if(c<costs[i]&&clear(xx,zz,u,v,obs)){prev[i]=a;costs[i]=c}
  })
 }
 const points=[]
 if(Number.isFinite(costs[1]))for(let i=1;i;i=prev[i])points.unshift(nodes[i])
 return points
}
export function walking(camera,wake){
 let on=false,x=-1.96,z=2.52,lean=0,yaw=0,pitch=-.1,rise=0,steps=0,bob=0,route=[],aim=null,near=false, audio,volume, getObstacles=null, routeStuck=0
 const eye=new T.Vector3(),dir=new T.Vector3()
 const enabled=()=>!document.querySelector('dialog[open]')
 function noise(speed){
  if(!audio||!volume)return
  const src=audio.createBufferSource(),g=audio.createGain(),filter=audio.createBiquadFilter()
  src.buffer=volume;filter.type='lowpass';filter.frequency.value=190+Math.random()*65
  const t=audio.currentTime
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.18*speed,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.18)
  src.connect(filter).connect(g).connect(audio.destination);src.start(t);src.stop(t+.20)
 }
 function enter(ctx,spawn){
  if(on)return
  x=spawn?.x??-1.96;z=spawn?.z??2.52;routeStuck=0;yaw=spawn?.yaw??0;pitch=-.1;steps=rise=bob=lean=0;if(spawn)rise=1;near=false
  audio=ctx
  if(ctx&&!volume){volume=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.22),ctx.sampleRate);const v=volume.getChannelData(0);for(let i=0;i<v.length;i++)v[i]=Math.random()*2-1}
  on=true;document.body.classList.add('walking');$('walk').textContent='Masaya dön · E'
  updateHint();wake(1700)
 }
 function stop(){
  on=false;keys.clear();route=[];aim=null
  document.body.classList.remove('walking');$('walk').textContent='Ayağa kalk · E'
 }
 function updateHint(){
  $('window').textContent=near?(pitch<-.55?'Ufka bak · F':'Aşağı bak · F'):route.length?'Yürüyüşü durdur':'Pencereye git · F'
 }
 function windowView(){
  if(route.length){route=[];aim=null}
  else if(near)aim=pitch<-.55?-.025:-.913
  else{const obs=getObstacles?getObstacles():null;route=toWindow(x,z,obs)}
  updateHint();wake(1600)
 }
 function drag(dx,dy){
  if(!on)return
  route=[];aim=null
  yaw-=dx*.004;pitch=clampPitch(pitch-dy*.004)
  updateHint();wake(300)
 }
 function input(k,down){
  if(!down){keys.delete(k);return}
  if(!on||!enabled()||!codes.includes(k))return
  keys.add(k);route=[];aim=null;updateHint();wake()
 }
 window.addEventListener('keydown',e=>{if(on&&enabled()&&codes.includes(e.code)){e.preventDefault();input(e.code,true)}})
 window.addEventListener('keyup',e=>input(e.code,false))
 for(const b of document.querySelectorAll('[data-walk]')){
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);input(b.dataset.walk,true)}
  b.onlostpointercapture=()=>input(b.dataset.walk,false)
 }
 const clearInput=()=>{keys.clear();route=[];aim=null;if(on)updateHint()}
 window.addEventListener('blur',clearInput)
 document.addEventListener('visibilitychange',clearInput)
 function tick(dt,sound,zoom=0){
  if(!enabled())clearInput()
  const k=1-Math.exp(-dt*9),held=id=>+keys.has(id)
  rise=Math.min(1,rise+dt*1.42)
  const blend=rise*rise*(3-2*rise)
  let mx=0,mz=0
  if(aim!==null){
   yaw=turn(yaw,0,k);pitch+=(aim-pitch)*k
   if(Math.abs(pitch-aim)<.003&&Math.abs(Math.sin(yaw/2))<.003){pitch=aim;yaw=0;aim=null;wake(300)}
  }else if(route.length){
   const [a,b]=route[0],d=Math.hypot(a-x,b-z)
   yaw=turn(yaw,Math.atan2(x-a,z-b),k*.65);pitch+=(-.12-pitch)*k
   const move=Math.min(d,1.52*dt*blend)/Math.max(.00001,d)
   mx=(a-x)*move;mz=(b-z)*move
   if(d<=1.52*dt*blend){route.shift();if(!route.length)aim=-.913}
  }else{
   yaw+=(held('ArrowLeft')-held('ArrowRight'))*dt*1.65
   pitch=clampPitch(pitch+(held('ArrowUp')-held('ArrowDown'))*dt*1.35)
   const f=held('KeyW')-held('KeyS'),r=held('KeyD')-held('KeyA')
   const v=dt*blend*(held('ShiftLeft')||held('ShiftRight')?2.45:1.47)/Math.max(1,Math.hypot(f,r))
   mx=(r*Math.cos(yaw)-f*Math.sin(yaw))*v
   mz=(-f*Math.cos(yaw)-r*Math.sin(yaw))*v
  }

  const oldX=x,oldZ=z
  const obs=getObstacles?getObstacles():null
  // can the user escape from inside an obstacle by moving away from its centre?
  const escaping=(nx,nz)=>obs?obs.some(o=>{const dn=(x-o.x)**2+(z-o.z)**2,dd=(nx-o.x)**2+(nz-o.z)**2,ls=(o.r+.25)**2;return dn<ls&&dd>=dn*.998}):false
  if(legal(x+mx,z+mz,obs)||escaping(x+mx,z+mz)){x+=mx;z+=mz;routeStuck=0}
  else{
   let moved=false
   if(mx&&(legal(x+mx,z,obs)||escaping(x+mx,z))){x+=mx;moved=true}
   if(mz&&(legal(x,z+mz,obs)||escaping(x,z+mz))){z+=mz;moved=true}
   // tangent slide along nearest blocking circle
   if(!moved&&obs){
    const newX=x+mx,newZ=z+mz,R=.25
    for(const o of obs){
     const dx=newX-o.x,dz=newZ-o.z,d=Math.hypot(dx,dz),lim=o.r+R
     if(d<lim&&d>.001){
      const nx=dx/d,nz=dz/d,tx=-nz,tz=nx, t=clamp(mx*tx+mz*tz,-lim*.45,lim*.45)
      const sx=o.x+nx*lim+tx*t,sz=o.z+nz*lim+tz*t
      if(legal(sx,sz,obs)||escaping(sx,sz)){x=sx;z=sz;moved=true;break}
      else if(legal(o.x+nx*lim,o.z+nz*lim,obs)||escaping(o.x+nx*lim,o.z+nz*lim)){x=o.x+nx*lim;z=o.z+nz*lim;moved=true;break}
     }
    }
   }
   if(route.length&&Math.hypot(x-oldX,z-oldZ)<.003)routeStuck+=dt
   else routeStuck=0
  }
  // replan window route if stuck on a blocked waypoint
  if(route.length&&routeStuck>1.2&&getObstacles){
   const fresh=toWindow(x,z,getObstacles())
   if(fresh.length>1&&fresh[0]!==undefined){route=fresh;routeStuck=0}
  }
  const moved=Math.hypot(x-oldX,z-oldZ),prev=steps
  steps+=moved*1.65
  if(sound&&Math.floor(steps)>Math.floor(prev))noise(1)
  bob+=((moved>.001?.018:0)-bob)*k
  const before=near
  near=z<-2.41&&x< -1.18
  if(before!==near||aim!==null||keys.size)updateHint()
  lean+=((near&&pitch<-.5?1:0)-lean)*k*.5                 // lean in: forehead to the glass
  eye.set(x*blend,1.39+blend*.31-lean*.06+bob*Math.sin(steps*2*Math.PI),2.86+(z-2.86)*blend-lean*.26)
  dir.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
  const forward=.25*clamp((-pitch-.44)/.8,0,1)
  eye.x-=Math.sin(yaw)*forward;eye.z-=Math.cos(yaw)*forward
  camera.position.copy(eye)
  camera.lookAt(eye.add(dir))
  camera.fov+=(42+blend*(50-42)+zoom-camera.fov)*k;camera.updateProjectionMatrix()
 }
 const api={enter,stop,drag,tick,windowView,setObstacles:fn=>{getObstacles=fn},get auto(){return route.length>0||aim!==null},get on(){return on},get moving(){return on&&(keys.size>0||route.length>0||aim!==null||rise<1||bob>.001||Math.abs(lean-(near&&pitch<-.5?1:0))>.002)},get pos(){return{x,z,yaw}}}
 if(new URLSearchParams(location.search).has('olcum'))api._key=(k,down)=>{if(down)keys.add(k);else keys.delete(k)}
 return api
}
