import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {aim,measure} from './life.js'
import {FACE,clothMaterial} from './cast.js'

const V=(...args)=>new T.Vector3(...args),at=b=>b.getWorldPosition(V())
const sides=[['Left',1],['Right',-1]],X=V(1,0,0)
function turn(b,axis,angle){
 const p=b.parent.getWorldQuaternion(new T.Quaternion())
 b.quaternion.premultiply(p.clone().invert().multiply(new T.Quaternion().setFromAxisAngle(axis,angle)).multiply(p))
 b.updateMatrixWorld(true)
}
function reach(a,b,c,target,pole){
 const start=at(a),delta=target.sub(start)
 const l=at(b).distanceTo(start),r=at(b).distanceTo(at(c)),d=Math.min(l+r-.0005,delta.length())
 const mid=(d*d+l*l-r*r)/(2*d)
 delta.normalize()
 const bend=pole.projectOnPlane(delta).setLength(Math.sqrt(Math.max(0,l*l-mid*mid))).addScaledVector(delta,mid)
 aim(a,b,bend);aim(b,c,delta.multiplyScalar(d).sub(bend))
}
function relax(b,n,s,down){
 const wrist=b[n+'Hand'],middle=b[n+'HandMiddle1']
 aim(wrist,middle,down?V(-s*.43,-.17,1):V(-s*.04,-1,.13))
 const axis=at(middle).sub(at(wrist)).normalize()
 const palm=axis.clone().cross(at(b[n+'HandPinky1']).sub(at(b[n+'HandIndex1']))).normalize().multiplyScalar(-s)
 const target=(down?V(0,-1,0):V(-s,0,.15)).projectOnPlane(axis).normalize()
 const angle=Math.atan2(palm.clone().cross(target).dot(axis),palm.dot(target))
 turn(wrist,axis,angle)
 for(const [i,f] of ['Index','Middle','Ring','Pinky'].entries()){
  for(let j=1;j<4;j++){
   const joint=b[n+'Hand'+f+j],next=b[n+'Hand'+f+(j+1)]
   if(j===1&&joint&&next){
    const dir=at(next).sub(at(joint)).normalize()
    aim(joint,next,dir.lerp(axis,.43))
   }
   if(joint&&next)turn(joint,at(next).sub(at(joint)).cross(target).normalize(),(down?.065:.24)+.035*i)
  }
 }
}
function rig(model){
 const b={}
 model.traverse(o=>{
  if(o.isBone)b[o.name]=o
  if(!o.isMesh)return
  o.visible=/^(AvatarBody|outfit_)/i.test(o.name)
  if(!o.visible)return
  o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true
  if(/outfit_(bottom|top)/i.test(o.name))o.material=clothMaterial(o.material,'claude',o.name.toLowerCase())
  if(/shoes/i.test(o.name))o.material.color.set(0x716458)
 })
 model.scale.multiplyScalar(1.82/new T.Box3().setFromObject(model,true).getSize(V()).y)
 model.updateMatrixWorld(true)
 const m=measure(model,b,FACE.claude)
 model.position.sub(at(b.Hips));model.updateMatrixWorld(true)
 const save=()=>m.bones.map(o=>o.quaternion.clone())
 const reset=q=>{m.bones.forEach((o,i)=>o.quaternion.copy(q[i]));model.updateMatrixWorld(true)}
 const bind=save()
 function pose(seated){
  reset(bind)
  for(const [n,s] of sides){
   const foot=b[n+'Foot']
   if(seated){
    reach(b[n+'UpLeg'],b[n+'Leg'],foot,V(s*.145,m.ankle[n]-.575,.485),V(s*.05,1,1))
    foot.quaternion.copy(foot.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(m.footQ[n]))
    reach(b[n+'Arm'],b[n+'ForeArm'],b[n+'Hand'],V(s*.168,.114,.166),V(s*.52,-1,-.58))
   }else{
    aim(b[n+'Arm'],b[n+'ForeArm'],V(s*.18,-1,-.09))
    aim(b[n+'ForeArm'],b[n+'Hand'],V(-s*.035,-1,.33))
   }
   relax(b,n,s,seated)
  }
  return save()
 }
 const sit=pose(true),stand=pose(false)
 return {b,m,sit,stand,reset}
}

export function createBody(scene){
 const root=new T.Group()
 root.name='fpBody';root.userData.moves=true;root.visible=false
 scene.add(root)
 let state,phase=0,pace=0,last,wasWalking
 new GLTFLoader().load('/avatarsdk.glb',({scene:model})=>{
  state=rig(model);root.add(model)
 },undefined,e=>console.error('Player avatar',e))
 return ({visible,walking,x,z,yaw,time,dt})=>{
  root.visible=!!state&&visible
  if(!root.visible){last=null;return}
  const {m,b,sit,stand,reset}=state
  const distance=last&&walking&&wasWalking?Math.min(.13,Math.hypot(x-last.x,z-last.z)):0
  last={x,z}
  pace+=(Math.min(1,distance/Math.max(.001,dt*1.2))-pace)*(1-Math.exp(-dt*14))
  phase+=distance*4.65
  root.position.set(x,walking?m.standH-.012*pace*Math.cos(phase*2):.575,z)
  root.rotation.y=yaw+Math.PI
  if(wasWalking!==walking||walking){
   reset(walking?stand:sit)
   wasWalking=walking
  }
  if(walking&&pace>.001){
   const axis=X.clone().applyQuaternion(root.quaternion)
   for(const [n,s] of sides){
    const p=phase+(s>0?Math.PI:0),bend=.51*Math.max(0,Math.cos(p))*pace
    const sweep=.34*Math.sin(p)*pace
    turn(b[n+'UpLeg'],axis,-sweep-bend*.46)
    turn(b[n+'Leg'],axis,bend)
    turn(b[n+'Foot'],axis,sweep-bend*.32)
    turn(b[n+'Arm'],axis,sweep*.68)
   }
  }
 }
}

