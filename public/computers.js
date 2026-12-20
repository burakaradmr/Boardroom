import * as T from 'three'
import {laptop} from './furnish.js'

export function computers(scene,wake){
 const board=new T.MeshBasicMaterial({toneMapped:false})
 function display(g){
  const cv=Object.assign(document.createElement('canvas'),{width:1440,height:930})
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  const screen=new T.MeshBasicMaterial({map,toneMapped:false})
  laptop(g,{screen});g.userData.moves=true
  g.userData.display={cv,map,screen,paint(){map.needsUpdate=true;wake(450)}}
 }
 let liveOn=false,projected='ceo'
 function project(id){
  projected=id
  const map=liveOn&&id==='ceo'?liveMap:slots.get(id)?.g.userData.display.map
  if(map&&board.map!==map){board.map=map;board.needsUpdate=true;wake(500)}
 }
 const liveCanvas=Object.assign(document.createElement('canvas'),{width:1680,height:1086})
 const liveMap=new T.CanvasTexture(liveCanvas);liveMap.colorSpace=T.SRGBColorSpace;liveMap.generateMipmaps=false;liveMap.minFilter=T.LinearFilter
 function live(on){
  const d=slots.get('ceo').g.userData.display
  liveOn=on;d.screen.map=on?liveMap:d.map;project(projected)
  liveMap.needsUpdate=true;wake(300)
 }
 function mask(hidden){
  for(const d of slots.values())d.g.userData.display.screen.visible=!hidden
 }
 const slots=new Map(),pool=[]
 let zoomed='',pass=null,writer='',taps=0,attached=false
 const home={ceo:[0,1.68,0],gemini:[.6,.32,Math.PI/2],claude:[-.60,.38,-Math.PI/2],codex:[-.49,-1.08,Math.PI]}
 const height=.764
 function add(id,seat){
  const g=pool.pop()||new T.Group()
  if(!g.children.length)display(g)
  scene.add(g)
  const pos=home[id]||[.60*seat.side,seat.z,seat.yaw]
  const d={id,g,pos,enabled:true}
  slots.set(id,d);place(d,pos)
  g.visible=true;g.userData.lid.rotation.x=-.31;wake(500)
  if(seat)events.add?.(id)
 }
 function place(d,[x,z,yaw]){
  d.g.position.set(x,height,z);d.g.rotation.y=yaw
 }
 function focus(id){
  if(zoomed&&zoomed!==id)events.blur?.()
  zoomed=id&&slots.get(id)?.enabled?id:''
  if(zoomed&&document.pointerLockElement)document.exitPointerLock()
  document.body.classList.toggle('reading',!!zoomed)
  wake(1200)
 }
 function remove(id){
  const d=slots.get(id)
  if(!d)return
  if(pass&&(pass.from===id||pass.to===id))finish()
  if(writer===id)type('')
  if(zoomed===id)focus('')
  d.g.userData.press(0,0,0);scene.remove(d.g);pool.push(d.g);slots.delete(id);events.remove?.(id)
 }
 function show(id,on){
  const d=slots.get(id)
  if(!d)return
  if(!on&&zoomed===id)focus('')
  if(on===d.enabled)return
  d.enabled=on;d.g.visible=true;d.fold={start:performance.now(),angle:d.g.userData.lid.rotation.x}
  wake(880)
 }
 function moveUser(seat){
  const d=slots.get('ceo')
  d.pos=seat?[seat.side*.60,seat.z,seat.yaw]:home.ceo
  place(d,d.pos)
 }
 function hit(ray){
  for(const [id,d] of slots){
   if(!d.enabled||zoomed&&zoomed!==id)continue
   const h=ray.intersectObject(d.g,true).find(a=>!a.object.material.transparent)
   if(h)return {id,uv:h.object.material===d.g.userData.display.screen?h.uv:null}
  }
 }
 function look(camera){
  const d=slots.get(zoomed)
  if(!d)return false
  const [x,z,yaw]=d.pos,dx=Math.sin(yaw),dz=Math.cos(yaw)
  camera.position.set(x+dx*.246,1.055,z+dz*.246)
  camera.lookAt(x-dx*.127,.871,z-dz*.127)
  camera.fov=Math.max(35,2*Math.atan(.17/(.401*camera.aspect))*180/Math.PI)
  camera.updateProjectionMatrix()
  return true
 }
 let keyboard=''
 function type(id,device=id){
  slots.get(keyboard)?.g.userData.press(0,0,0)
  writer=id;keyboard=device;taps=0;wake(500)
 }
 function finish(){
  if(!pass)return
  const {from,to,resolve}=pass,a=slots.get(from),b=slots.get(to)
  ;[a.g,b.g]=[b.g,a.g]
  for(const d of [a,b]){const display=d.g.userData.display;display.screen.map=liveOn&&d.id==='ceo'?liveMap:display.map}
  a.enabled=pass.swap;b.enabled=true
  for(const d of [a,b]){place(d,d.pos);d.g.visible=d.enabled}
  pass=null;events.swap?.(from,to);resolve();wake(800)
 }
 function give(from,to){
  if(pass||writer)throw Error('Önce devam eden işlemi bitirelim.')
  if(!slots.has(from)||!slots.has(to)||from===to)return
  const swap=slots.get(to).enabled
  show(from,true)
  if(!swap){const b=slots.get(to);b.fold=null;b.g.visible=false;b.g.userData.lid.rotation.x=-.31}
  focus('')
  wake(5500)
  return new Promise(resolve=>{pass={from,to,resolve,swap,start:performance.now(),t:0}})
 }
 function tick(time){
  for(const d of slots.values())if(d.fold){
   const k=T.MathUtils.smoothstep(performance.now()-d.fold.start,0,620)
   d.g.userData.lid.rotation.x=T.MathUtils.lerp(d.fold.angle,d.enabled?-.31:1.54,k)
   if(k===1){d.g.visible=d.enabled;d.fold=null}
  }
  if(pass){
   const {from,to,start}=pass,a=slots.get(from),b=slots.get(to)
   const t=pass.t=Math.min(1,(performance.now()-start)/4500)
   const k=T.MathUtils.smoothstep(t,.15,.84)
   for(const [d,target,h] of [[a,b,.19],[b,a,.003]]){
    const [x,z,yaw]=d.pos,[u,v,r]=target.pos,s=Math.sin(k*Math.PI)
    d.g.position.set(x+(u-x)*k,height+h*s,z+(v-z)*k+(d===a?-.14:.26)*s)
    d.g.rotation.y=yaw+Math.atan2(Math.sin(r-yaw),Math.cos(r-yaw))*k
   }
   Object.assign(pass,a.g.position);pass.yaw=a.g.rotation.y
   if(t===1)finish()
  }
  const d=slots.get(keyboard)
  if(!d?.enabled)return null
  const [x,z,yaw]=d.pos,beat=time*6.3,i=Math.floor(beat),depth=Math.sin(Math.PI*(beat-i))**3
  const out={who:writer,x,y:height,z,yaw}
  for(const [n,k] of [['Left',0],['Right',1]]){
   const j=i-((i+k)%2),a=(k?1:-1)*(.031+.018*((j+5)%4)),b=-.062+.018*((j+3)%3),press=i%2===k?depth:0
   out[n]={x:x+a*Math.cos(yaw)+b*Math.sin(yaw),z:z-a*Math.sin(yaw)+b*Math.cos(yaw),press}
   if(i%2===k){d.g.userData.press(a,b,press);taps=i}
  }
  return out
 }
 const events={}
 for(const id of Object.keys(home))add(id)
 project('ceo')
 return {liveCanvas,live,project,mask,events,board,slots,hit,focus,look,add,remove,moveUser,show,give,tick,type,
 get projectingDesktop(){return liveOn&&projected==='ceo'&&attached},get reading(){return zoomed},get writer(){return writer},get taps(){return taps},get pass(){return pass},
 get sharing(){return attached},set sharing(v){attached=v;wake(2200)}}
}
