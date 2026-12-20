// =========================================================================
// SEATED HAND REST IK (Claude & Gemini): shoulder-elbow-wrist two-bone IK,
// palm roll split across forearm + hand, per-finger contact with the table.
// Rig-agnostic: every step works on world positions of Arm/ForeArm/Hand and
// finger joints, so avatarsdk (4-joint fingers) and mpfb (3-joint) both fit.
// Call restHands(o,key[,opts]) every frame AFTER the arm/forearm gestures.
// =========================================================================
import * as T from 'three'

const UP=new T.Vector3(0,1,0)
const _v=()=>new T.Vector3(), _q=()=>new T.Quaternion()

// Room layout (work/v4/base/room.js). If the office changes, call configureHands().
export const handLayout={
  tableY:.761,                                       // polished walnut top
  table:{minX:-.85,maxX:.85,minZ:-1.24,maxZ:1.96},   // box(1.70,..,3.20) at (0,.36)
  // Surfaces a hand may lie on (leather folios): centre, size, yaw, top height
  pads:[
    {x:-.14,z:1.08,w:.217,d:.29,yaw:-.11,top:.796},
    {x:-.64,z:.27,w:.217,d:.29,yaw:1.4,top:.796}
  ],
  // Never rest a hand here: cups, glass, hub (circles) and the laptop (rect)
  keepOut:[
    {x:-.59,z:.73,r:.10},{x:.63,z:.82,r:.10},{x:-.62,z:-.45,r:.10},
    {x:.32,z:1.03,r:.06},{x:0,z:-.26,r:.13},
    {x:.60,z:.32,w:.322,d:.223,yaw:1.5708},
    {x:-.60,z:.38,w:.322,d:.223,yaw:-1.5708}
  ],
  // Wrist rest spots in the actor frame: [forward from hips, lateral (+ = actor's left)]
  rest:{
    claude:{Left:[.31,.10],Right:[.29,-.17]},   // left hand on the folio, right on the walnut
    gemini:{Left:[.29,.19],Right:[.29,-.19]}   // resting cleanly on the leather desk mat, well clear of cup & laptop
  },
  handRadius:.06,   // keep-out margin for a relaxed hand
  wristLift:.010,   // wrist bone centre above the surface (heel of the palm directly on the wood/mat)
  knuckleLift:.008, // finger-root (MCP) bone centres above the surface: relaxed palm resting on table
  tip:.003          // finger pad radius: tip bone centre above the surface
}
let layoutVersion=0
export function configureHands(patch={}){
  for(const [k,v] of Object.entries(patch)){
    if(v&&typeof v==='object'&&!Array.isArray(v)&&handLayout[k]&&typeof handLayout[k]==='object'&&!Array.isArray(handLayout[k])) Object.assign(handLayout[k],v)
    else handLayout[k]=v
  }
  layoutVersion++
}

// ---------- geometry helpers ----------
function toLocal(px,pz,r){ // world xz -> rect-local xz
  const dx=px-r.x, dz=pz-r.z, c=Math.cos(r.yaw||0), s=Math.sin(r.yaw||0)
  return [dx*c-dz*s, dx*s+dz*c]
}
function inRect(px,pz,r,m=0){const [lx,lz]=toLocal(px,pz,r); return Math.abs(lx)<=r.w/2+m&&Math.abs(lz)<=r.d/2+m}
function onTable(px,pz,m=0){const t=handLayout.table; return px>=t.minX-m&&px<=t.maxX+m&&pz>=t.minZ-m&&pz<=t.maxZ+m}
export function surfaceY(px,pz){
  let y=onTable(px,pz)?handLayout.tableY:-Infinity
  for(const p of handLayout.pads) if(inRect(px,pz,p)) y=Math.max(y,p.top)
  return y
}
// Push a wrist spot out of every keep-out zone (a few relaxation passes)
function clearSpot(p){
  const R=handLayout.handRadius
  for(let pass=0;pass<4;pass++) for(const k of handLayout.keepOut){
    if(k.r!=null){
      const dx=p.x-k.x, dz=p.z-k.z, d=Math.hypot(dx,dz), need=k.r+R
      if(d<need){ if(d>1e-5){p.x=k.x+dx/d*need; p.z=k.z+dz/d*need} else p.x=k.x+need }
    }else if(inRect(p.x,p.z,k,R)){
      const [lx,lz]=toLocal(p.x,p.z,k), ex=k.w/2+R-Math.abs(lx), ez=k.d/2+R-Math.abs(lz)
      let nx=lx, nz=lz
      if(ex<ez) nx=Math.sign(lx||1)*(k.w/2+R+.002); else nz=Math.sign(lz||1)*(k.d/2+R+.002)
      const c=Math.cos(k.yaw||0), s=Math.sin(k.yaw||0) // rect-local -> world (inverse of toLocal)
      p.x=k.x+nx*c+nz*s; p.z=k.z-nx*s+nz*c
    }
  }
  return p
}

// ---------- bone helpers ----------
const wp=(b,out=_v())=>b.getWorldPosition(out)
function setWorldQuat(b,q){
  b.quaternion.copy(b.parent.getWorldQuaternion(_q()).invert().multiply(q))
  b.updateMatrixWorld(true)
}
function rotateWorld(b,axis,angle){
  if(!angle) return
  setWorldQuat(b,b.getWorldQuaternion(_q()).premultiply(_q().setFromAxisAngle(axis,angle)))
}
function aimAt(b,childPos,dir){ // rotate b so (child - b) points along dir (world)
  const old=childPos.clone().sub(wp(b)).normalize()
  setWorldQuat(b,b.getWorldQuaternion(_q()).premultiply(_q().setFromUnitVectors(old,dir.clone().normalize())))
}
function signedAngle(a,b,axis){ // a->b around axis, both projected on the plane of axis
  const pa=a.clone().projectOnPlane(axis), pb=b.clone().projectOnPlane(axis)
  if(pa.lengthSq()<1e-8||pb.lengthSq()<1e-8) return 0
  pa.normalize(); pb.normalize()
  return Math.atan2(pa.clone().cross(pb).dot(axis),pa.dot(pb))
}

const FINGERS=['Thumb','Index','Middle','Ring','Pinky']
// Relaxed resting curl per joint (rad): ulnar fingers curl a little more
const CURL={Thumb:[.06,.10,.10],Index:[.14,.28,.16],Middle:[.17,.32,.18],Ring:[.21,.36,.2],Pinky:[.26,.4,.22]}

function init(o,key){
  const b=o.b, L=handLayout.rest[key]
  if(!b||!L) return null
  const st={key,w:{Left:1,Right:1},hold:0,last:performance.now(),ver:-1,sides:{}}
  o.group.updateMatrixWorld(true)
  for(const side of ['Left','Right']){
    const arm=b[side+'Arm'], fore=b[side+'ForeArm'], hand=b[side+'Hand']
    if(!arm||!fore||!hand||!b[side+'HandMiddle1']||!b[side+'HandIndex1']||!b[side+'HandPinky1']) return null
    const l1=wp(arm).distanceTo(wp(fore)), l2=wp(fore).distanceTo(wp(hand))
    const fingers=[]
    for(const f of FINGERS){
      const j=[1,2,3].map(i=>b[side+'Hand'+f+i]).filter(Boolean)
      if(j.length<3) continue
      fingers.push({f,j,end:b[side+'Hand'+f+'4']||null,rest:j.map(x=>x.quaternion.clone())})
    }
    st.sides[side]={arm,fore,hand,l1,l2,fingers,target:null,lift:0,phase:side==='Left'?0:1.7}
  }
  return st
}

// Actor frame: forward = group +Z, lateral = group +X (actor's left), both horizontal
function frame(o){
  const q=o.group.getWorldQuaternion(_q())
  const fwd=new T.Vector3(0,0,1).applyQuaternion(q).setY(0).normalize()
  const lat=new T.Vector3(1,0,0).applyQuaternion(q).setY(0).normalize()
  return {fwd,lat,hips:o.group.getWorldPosition(_v())}
}

function computeTargets(o,st){
  const {fwd,lat,hips}=frame(o), R=handLayout.rest[st.key]
  for(const side of ['Left','Right']){
    const [f,l]=R[side]
    const p=hips.clone().addScaledVector(fwd,f).addScaledVector(lat,l)
    clearSpot(p)
    st.sides[side].target=p
  }
  // Never stack the hands: keep wrists at least 2.6 hand radii apart
  const a=st.sides.Left.target, c=st.sides.Right.target, min=handLayout.handRadius*2.6
  const d=Math.hypot(a.x-c.x,a.z-c.z)
  if(d<min){
    const push=(min-d)/2
    a.addScaledVector(lat,push); c.addScaledVector(lat,-push)
    clearSpot(a); clearSpot(c)
  }
  st.ver=layoutVersion
}

function tipPos(fg){
  const [,j2,j3]=fg.j
  if(fg.end) return wp(fg.end)
  const p3=wp(j3); return p3.clone().add(p3.clone().sub(wp(j2)).multiplyScalar(.85))
}

function solveSide(o,st,side,w,t){
  const S=st.sides[side], {arm,fore,hand,l1,l2,fingers}=S, b=o.b
  const s=side==='Left'?1:-1
  const {fwd,lat}=frame(o)
  const medial=lat.clone().multiplyScalar(-s)

  // FK snapshot (whatever the gesture loop produced this frame)
  const fk=[arm,fore,hand].map(x=>x.quaternion.clone())
  const fkFingers=fingers.map(fg=>fg.j.map(x=>x.quaternion.clone()))
  if(w<.002){
    for(const fg of fingers) fg.j.forEach((x,i)=>x.quaternion.slerp(fg.rest[i],.25))
    hand.updateMatrixWorld(true); return
  }

  // --- wrist target: resting spot on the surface + a millimetre-scale idle drift
  const P=S.target.clone()
  P.addScaledVector(fwd,.003*Math.sin(t*.37+S.phase)).addScaledVector(lat,.002*Math.sin(t*.29+S.phase*2))
  const sh=wp(arm)
  let E

  // --- two-bone IK with the elbow hanging out, back and down (pole); if the elbow
  //     would sink into the table, slide the wrist back towards the body and retry
  for(let tries=0;tries<4;tries++){
    P.y=surfaceY(P.x,P.z)+handLayout.wristLift+S.lift
    if(!isFinite(P.y)) P.y=handLayout.tableY+handLayout.wristLift
    const toP=P.clone().sub(sh), dist=toP.length()
    const d=T.MathUtils.clamp(dist,Math.abs(l1-l2)+.01,(l1+l2)*.995)
    const dir=toP.normalize()
    const a=(l1*l1-l2*l2+d*d)/(2*d), h=Math.sqrt(Math.max(0,l1*l1-a*a))
    const pole=_v().addScaledVector(lat,s*.55).addScaledVector(fwd,-.35).addScaledVector(UP,-.75)
    const u=pole.projectOnPlane(dir).normalize()
    E=sh.clone().addScaledVector(dir,a).addScaledVector(u,h)
    if(dist>d) P.copy(sh).addScaledVector(dir,d) // out of reach: hand stops at full extension
    const overTable=onTable(E.x,E.z,.02)
    if(!overTable||E.y>handLayout.tableY+.06) break
    P.addScaledVector(fwd,-.035)
  }

  aimAt(arm,wp(fore),E.clone().sub(sh))
  const eNow=wp(fore)
  aimAt(fore,wp(hand),P.clone().sub(eNow))

  // --- palm: fingers forward, toed-in ~17°, pitched slightly down; palm faces the
  //     wood with a touch of roll onto the pinky edge (relaxed, not a flat slap)
  const foreDir=P.clone().sub(eNow).normalize()
  const flat=foreDir.clone().setY(0).normalize()
  const toe=fwd.clone().multiplyScalar(Math.cos(.30)).addScaledVector(medial,Math.sin(.30))
  const hf=flat.lerp(toe,.55).normalize()
  const hLen=wp(b[side+'HandMiddle1']).distanceTo(wp(hand))
  const drop=T.MathUtils.clamp((handLayout.wristLift-handLayout.knuckleLift)/hLen,-.35,.35)
  hf.multiplyScalar(Math.sqrt(1-drop*drop)); hf.y=-drop
  const palmWant=new T.Vector3(0,-1,0).addScaledVector(medial,.12).normalize()
  const palm=()=>{ // palm normal from bone geometry (handedness-aware)
    const f=wp(b[side+'HandMiddle1']).sub(wp(hand))
    const across=wp(b[side+'HandPinky1']).sub(wp(b[side+'HandIndex1']))
    return f.cross(across).normalize().multiplyScalar(-s)
  }
  // 60% of the roll in the forearm (no candy-wrapper wrist), the rest in the hand
  rotateWorld(fore,foreDir,.6*signedAngle(palm(),palmWant,foreDir))
  aimAt(hand,wp(b[side+'HandMiddle1']),hf)
  const hfNow=wp(b[side+'HandMiddle1']).sub(wp(hand)).normalize()
  rotateWorld(hand,hfNow,signedAngle(palm(),palmWant,hfNow))

  // --- fingers: relaxed curl, then each pad is placed on the surface under it
  const n=palm()
  let deficit=0
  for(const fg of fingers){
    fg.j.forEach((x,i)=>x.quaternion.copy(fg.rest[i]))
    fg.j[0].updateMatrixWorld(true)
    // a resting hand closes its fan: bring each finger two thirds of the way to the middle one
    if(fg.f!=='Middle'){
      const d=wp(fg.j[1]).sub(wp(fg.j[0])).projectOnPlane(n).normalize()
      rotateWorld(fg.j[0],n,signedAngle(d,hfNow.clone().projectOnPlane(n).normalize(),n)*(fg.f==='Thumb'?.38:.66))
    }
    const curl=CURL[fg.f]
    fg.j.forEach((x,i)=>{
      const dir=wp(fg.j[i+1]||fg.end||x).sub(wp(x))
      if(i===2&&!fg.end) dir.copy(wp(x).sub(wp(fg.j[1])))
      const axis=dir.normalize().cross(n).normalize()
      if(axis.lengthSq()>.5) rotateWorld(x,axis,curl[i])
    })
    const base=fg.j.map(x=>x.quaternion.clone())
    const d0=wp(fg.j[1]).sub(wp(fg.j[0])).normalize(), ax0=d0.clone().cross(n).normalize()
    const d1=wp(fg.j[2]).sub(wp(fg.j[1])).normalize(), ax1=d1.clone().cross(n).normalize()
    const apply=c=>{
      fg.j[0].quaternion.copy(base[0]); fg.j[1].quaternion.copy(base[1]); fg.j[0].updateMatrixWorld(true)
      rotateWorld(fg.j[0],ax0,c); rotateWorld(fg.j[1],ax1,.5*c)
      const tp=tipPos(fg); return tp.y-(surfaceY(tp.x,tp.z)+handLayout.tip)
    }
    // Scan from open to curled, bisect the first contact. Fingers: rest the pad on the
    // surface (curl until it touches). Thumb: only opens up out of the wood, never presses.
    const thumb=fg.f==='Thumb'
    if(thumb){
      if(apply(0)>=0){apply(0); continue}
      let lo=-.8, hi=0
      if(apply(lo)<0){continue}
      for(let i=0;i<8;i++){const m=(lo+hi)/2; if(apply(m)>=0) lo=m; else hi=m}
      apply(lo); continue
    }
    const step=.12, C0=-.6, C1=1.0
    let prev=C0, ePrev=apply(C0)
    if(ePrev<=0){ deficit=Math.max(deficit,-ePrev); continue } // touches even fully open: lies flat, hand lifts
    let hit=null
    for(let c=C0+step;c<=C1+1e-6;c+=step){ const e=apply(c); if(e<=0){hit=c; break} prev=c; ePrev=e }
    if(hit===null){ apply(prev); continue }  // out of reach: keep the most-curl hover
    let lo=prev, hi=hit
    for(let i=0;i<7;i++){const m=(lo+hi)/2; if(apply(m)>0) lo=m; else hi=m}
    apply(hi)
  }

  // Long-palmed rigs: if a finger still digs in when fully open, raise the wrist a
  // little over the next frames (converges in ~10 frames, slowly settles back)
  S.lift=T.MathUtils.clamp(S.lift+deficit*.5-.0004,0,.005)

  // --- blend IK over FK (weight eases in/out when the actor starts/stops gesturing)
  if(w<.999){
    const ik=[arm,fore,hand].map(x=>x.quaternion.clone())
    ;[arm,fore,hand].forEach((x,i)=>x.quaternion.copy(fk[i]).slerp(ik[i],w))
    fingers.forEach((fg,k)=>fg.j.forEach((x,i)=>{const q=x.quaternion.clone(); x.quaternion.copy(fkFingers[k][i]).slerp(q,w)}))
  }
  arm.updateMatrixWorld(true)
}

/**
 * Rest Claude's / Gemini's hands on the table. Call each frame after the gesture code.
 * opts.talking  true while this actor speaks: the left (gesturing) hand is released,
 *               the right hand stays on the table. Omitted: inferred from o.smoothTalk.
 * opts.weight   {Left,Right} explicit 0..1 IK weights (overrides talking).
 */
export function restHands(o,key,opts={}){
  if(!o||!o.b||!o.group) return
  if(o._hands===undefined) o._hands=init(o,key)
  const st=o._hands; if(!st) return
  const now=performance.now(), dt=Math.min(.1,Math.max(0,(now-st.last)/1000)); st.last=now
  let talking=opts.talking
  if(talking===undefined){
    if((o.smoothTalk||0)>.03) st.hold=.8; else st.hold=Math.max(0,st.hold-dt)
    talking=st.hold>0
  }
  o.group.updateMatrixWorld(true)
  if(st.ver!==layoutVersion) computeTargets(o,st)
  const k=Math.min(1,dt*5), t=now*.001
  for(const side of ['Left','Right']){
    const want=opts.weight?.[side]??(talking?(side==='Left'?0:.92):1)
    st.w[side]+=(want-st.w[side])*k
    solveSide(o,st,side,st.w[side],t)
  }
}
