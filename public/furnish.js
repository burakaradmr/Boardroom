import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {rugBinding,rugGeometry,woolMaterial,loungeReady,contactShade,shadeItems,FEET,LEGS} from './lounge.js'

import {buildChair,hideMaterial} from './chair.js'
import {buildLaptop,workScreen} from './laptop.js'

// Photogrammetry-grade CC0 models from Poly Haven (public/models/*, real-world metres).
const gltf=new GLTFLoader()
export function model(parent,name,{x=0,y=0,z=0,yaw=0,scale=1,ready=null}={}){
  const g=new T.Group(); g.position.set(x,y,z); g.rotation.y=yaw; g.scale.setScalar(scale); parent.add(g)
  gltf.load(`/models/${name}/${name}.gltf`,({scene})=>{
    scene.traverse(o=>{if(o.isMesh){o.userData.prop=true;o.castShadow=o.receiveShadow=true; if(o.material.map)o.material.map.anisotropy=8}})
    const b=new T.Box3().setFromObject(scene); scene.position.y-=b.min.y   // sit on the floor/top
    g.add(scene); g.userData.size=b.getSize(new T.Vector3()); ready?.(g,scene); onModel?.()
  })
  return g
}
let onModel=null
export const onModelLoaded=f=>{onModel=f}

// Real-world furniture for the boardroom (metres). Reference: Gemini 4 Neon review +
// Nano Banana concept (work/v7/gen/concept-room.jpg): channel-tufted leather executive
// chairs, aluminium laptop, walnut table on plinths, lit walnut back wall with lounge.
const pi=Math.PI
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})

function noiseTex(size,rep,amp=60,base=128){
  const c=canvas(size,size), g=c.getContext('2d'), img=g.createImageData(size,size)
  for(let i=0;i<img.data.length;i+=4){const n=base+(Math.random()-.5)*amp;img.data.set([n,n,n,255],i)}
  g.putImageData(img,0,0)
  const t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(rep,rep); return t
}
export const leatherMat=hideMaterial
const M={
  espresso:leatherMat(0x33221a),
  frame:new T.MeshPhysicalMaterial({color:0xb9b4ab,roughness:.24,metalness:.95}),
  cognac:leatherMat(0x6a3a22,.44),
  shell:new T.MeshStandardMaterial({color:0x141210,roughness:.55,metalness:.1}),
  steel:new T.MeshPhysicalMaterial({color:0x2a2b2e,roughness:.32,metalness:.85,clearcoat:.2}),
  bronze:new T.MeshPhysicalMaterial({color:0x8a6a45,roughness:.3,metalness:.9,clearcoat:.2}),
  alu:new T.MeshPhysicalMaterial({color:0xc6c9cd,roughness:.3,metalness:.92,clearcoat:.15,clearcoatRoughness:.4}),
  key:new T.MeshStandardMaterial({color:0x0d0d0f,roughness:.62,metalness:.05}),
  glassBlack:new T.MeshPhysicalMaterial({color:0x050608,roughness:.05,metalness:0,clearcoat:1,clearcoatRoughness:.02}),
  rubber:new T.MeshStandardMaterial({color:0x0b0b0b,roughness:.8})
}
function rbox(w,h,d,m,x,y,z,r,parent){
  const g=r?new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/2-1e-4,h/2-1e-4,d/2-1e-4)):new T.BoxGeometry(w,h,d)
  const mesh=new T.Mesh(g,m); mesh.position.set(x,y,z); mesh.castShadow=mesh.receiveShadow=true; parent.add(mesh); return mesh
}
function cyl(rt,rb,h,m,x,y,z,parent,seg=24){
  const mesh=new T.Mesh(new T.CylinderGeometry(rt,rb,h,seg),m); mesh.position.set(x,y,z); mesh.castShadow=mesh.receiveShadow=true; parent.add(mesh); return mesh
}

// Executive chair: front faces local +Z. Seat top ~0.49 m (fits the seated avatars).
export const execChair=(scene,x,z,yaw,{high=false,leather=M.espresso}={})=>buildChair(scene,x,z,yaw,{high,leather,M})

// Aluminium unibody 14" laptop: keyboard toward local +Z, hinge at -Z
export const laptop=(group,{screen=null}={})=>buildLaptop(group,{screen,M})

export function screenMaterial(lines=['Fold 0.2 · Yol haritası','• Sekmeyi sohbete sürükle → .txt','• Ctrl+Shift+D dosya kopyası','• Yerel taslaklar','Karar: öncelik?']){
  return workScreen(lines)
}

// Stitched leather desk pad (writing mat), centre x,z; long side along local X
export function deskPad(scene,x,z,yaw,y=.7615){
  const p=rbox(.6,.005,.36,M.espresso,x,y+.0025,z,.0024,scene); p.rotation.y=yaw; p.castShadow=false; return p
}

function marbleTex(){
  const c=canvas(1024,512), g=c.getContext('2d')
  g.fillStyle='#17181b'; g.fillRect(0,0,1024,512)
  for(let i=0;i<26;i++){
    g.strokeStyle=`rgba(225,225,228,${.05+Math.random()*.18})`; g.lineWidth=.6+Math.random()*2.2
    g.beginPath(); let x=Math.random()*1024,y=Math.random()*512; g.moveTo(x,y)
    for(let k=0;k<9;k++){x+=40+Math.random()*90;y+=(Math.random()-.5)*90;g.lineTo(x,y)}
    g.stroke()
  }
  const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; return t
}

// Back wall (+Z): fluted walnut cladding with grazing light, marble-topped credenza,
// brass sconces, cognac lounge chairs with side tables and a wool rug.
export function backWall(scene,{loader,zWall=4.52}){
  const g=new T.Group(); scene.add(g)
  const walnutTex=loader.load('/american_walnut_veneer_Diffuse.jpg'); walnutTex.colorSpace=T.SRGBColorSpace; walnutTex.wrapS=walnutTex.wrapT=T.RepeatWrapping
  const ribs=new T.MeshStandardMaterial({color:0x1c130e,roughness:.9,metalness:0})      // black acoustic felt behind the slats
  const walnut=new T.MeshStandardMaterial({color:0x9a6d4c,roughness:.5,metalness:.02,map:walnutTex})
  rbox(6.4,2.98,.04,ribs,0,1.6,zWall-.02,0,g)
  // vertical slats for real relief
  // one merged mesh, so the slats can carry baked light
  const slats=new T.Mesh(mergeGeometries(Array.from({length:64},(_,i)=>new T.BoxGeometry(.03,2.92,.025).translate(-3.15+i*.1,1.6,zWall-.052))),walnut)
  slats.receiveShadow=true; g.add(slats)
  // grazing LED at the top + RectAreaLight washing down the slats
  rbox(6.3,.012,.02,new T.MeshStandardMaterial({color:0xfff0d2,emissive:0xffc070,emissiveIntensity:2.4,userData:{lamp:2.4}}),0,3.06,zWall-.12,0,g)
  const wash=new T.RectAreaLight(0xffc68a,2,6.2,.25); wash.position.set(0,3.0,zWall-.25); wash.lookAt(0,1.2,zWall-.05); g.add(wash)
  // credenza
  const cz=zWall-.27
  rbox(2.4,.06,.44,M.shell,0,.03,cz+.02,0,g)
  rbox(2.4,.64,.48,walnut,0,.38,cz,.006,g)
  // four veneered doors with 4 mm shadow gaps, a recessed dark carcass edge and slim brass pulls
  const front=cz-.24
  rbox(2.385,.625,.006,M.shell,0,.38,front-.002,0,g)
  const pull=new T.MeshStandardMaterial({color:0xc2934f,roughness:.26,metalness:.95})
  for(let i=0;i<4;i++){
    const x=-.8955+i*.597, side=i%2?-1:1
    rbox(.593,.612,.018,walnut,x,.38,front-.0125,.0022,g)
    const hx=x+side*.262
    rbox(.012,.250,.011,pull,hx,.46,front-.0455,.004,g)
    for(const v of [-.100,.100]) rbox(.007,.007,.024,pull,hx,.46+v,front-.033,.002,g)
  }
  const marble=new T.MeshPhysicalMaterial({map:marbleTex(),roughness:.62,metalness:0,clearcoat:.06,clearcoatRoughness:.5})
  rbox(2.46,.035,.5,marble,0,.7175,cz,.006,g)
  // credenza dressing: decanter + glasses on a tray, books, bowl
  const glass=new T.MeshPhysicalMaterial({color:0xe6eef4,roughness:.04,transmission:.9,thickness:.01,ior:1.5,transparent:true,opacity:.55})
  rbox(.42,.012,.26,M.bronze,-.65,.741,cz,.004,g)
  cyl(.05,.055,.16,glass,-.75,.83,cz,g); cyl(.012,.02,.07,glass,-.75,.945,cz,g)
  cyl(.045,.04,.07,new T.MeshPhysicalMaterial({color:0x7a3a10,roughness:.1,transparent:true,opacity:.75}),-.75,.787,cz,g)
  for(const dx of [-.58,-.5]) cyl(.032,.028,.08,glass,dx,.787,cz+.03,g)
  const bookCols=[0x2c2a27,0xd8cfc2,0x5b4636]
  bookCols.forEach((c,i)=>rbox(.32,.035,.24,new T.MeshStandardMaterial({color:c,roughness:.7}),.55,.753+i*.036,cz,.004,g).rotation.y=.08*i)
  model(g,'brass_vase_01',{x:1.48,y:.0225,z:cz-.09})       // 0.69 m floor vase on the rug, sunk 3.5 mm
  model(g,'ceramic_vase_03',{x:-1.02,y:.735,z:cz+.05})
  // brass sconces: closed body, light only leaves through the top and bottom slots and grazes the slats
  const bulb=(k)=>new T.MeshStandardMaterial({color:0xfff2d8,emissive:0xffb468,emissiveIntensity:k,userData:{lamp:k}})
  const slot=bulb(4.2), line=bulb(1.5), linen=bulb(1.0), spots=scene.userData.bakeSpots??=[]
  linen.color.set(0xd9c7a6); linen.emissive.set(0xffa860); linen.roughness=.95; linen.side=T.DoubleSide
  { // the bulb glows through the weave: bright belt, darker hems
    const c=canvas(256,128),k=c.getContext('2d'),q=k.createLinearGradient(0,0,0,128)
    ;[[0,'#5a3a1c'],[.05,'#8d602f'],[.35,'#e0a766'],[.60,'#ffd79c'],[.85,'#c98f50'],[.95,'#8d602f'],[1,'#5a3a1c']].forEach(([a,b])=>q.addColorStop(a,b))
    k.fillStyle=q;k.fillRect(0,0,256,128)
    for(let i=0;i<128;i++){k.fillStyle=`rgba(40,20,5,${.04+.07*((i*7)%5)/5})`;k.fillRect(i*2,0,1,128);k.fillRect(0,i,256,.5)}
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.repeat.x=3;linen.emissiveMap=t;linen.emissive.set(0xffc48a);linen.color.set(0x6b5f4c)
  }
  for(const s of [-1,1]){
    const x=s*1.55, z=zWall-.112
    rbox(.060,.40,.012,M.bronze,x,1.72,zWall-.070,.004,g)            // wall plate
    rbox(.088,.30,.072,M.bronze,x,1.72,z,.018,g)                     // body
    for(const v of [-1,1]){
      rbox(.062,.004,.046,slot,x,1.72+v*.1505,z,0,g).castShadow=false
      for(const q of [-.028,.028])spots.push({pos:[x+q,1.72+v*.165,z-.030],power:v>0?17:14,up:v>0}) // clear of the slats, so the pool opens up
    }
    rbox(.005,.21,.002,line,x,1.72,z-.0365,0,g).castShadow=false     // hairline slit in the front
    const l=new T.PointLight(0xffb870,1.0,3.0,2); l.position.set(x,1.72,zWall-.35); g.add(l)
  }
  // reading lamp behind the armchair: slim bronze stem, linen drum shade
  {
    const x=2.74,z=zWall-.62,lathe=p=>new T.LatheGeometry(p.map(([r,y])=>new T.Vector2(r,y)),40)
    const put=(geo,m)=>{const o=new T.Mesh(geo,m);o.position.set(x,0,z);o.castShadow=o.receiveShadow=true;g.add(o);return o}
    put(lathe([[0,.002],[.135,.002],[.138,.008],[.134,.018],[.030,.026],[.0095,.040],[.0085,1.50],[.0,1.505]]),M.bronze)
    put(lathe([[.152,1.300],[.146,1.364],[.140,1.428],[.134,1.492],[.128,1.556]]),linen).castShadow=false
    spots.push({pos:[x,1.40,z],power:20},{pos:[x,1.47,z],power:14,up:true})
  }
  // lounge: cognac armchairs angled to the room, coffee table, floor vase, anthracite wool rug
  const RW=5.4, RD=1.5, RT=.026, rz=zWall-.95, sit=RT-.0035     // pile top, legs sunk 3.5 mm into it
  const rug=new T.Mesh(rugGeometry(RW,RD,RT,.010,.010),woolMaterial())
  rugBinding(scene,{w:4.87,d:5.67,z:.56,top:.0215,ground:.0012}); rugBinding(g,{w:RW,d:RD,z:rz,top:RT,ground:.0243})
  rug.position.set(0,0,rz); rug.receiveShadow=true; g.add(rug)   // flat on the floor: it must not cast
  const items=[{x:1.48,z:cz-.09,r:.15,a:.55}]                    // the floor vase, measured foot r=.088
  for(const s of [-1,1]){
    const cx=s*2.12, cyaw=pi+s*.55
    model(g,'mid_century_lounge_chair',{x:cx,y:sit,z:zWall-.65,yaw:cyaw,ready:loungeReady})
    shadeItems(items,cx,zWall-.65,cyaw,FEET,.085,.60)            // one blob per star-base pad
    items.push({x:cx,z:zWall-.65,r:.44,a:.28})                   // wide occlusion under the seat
  }
  const tz=zWall-1.12
  model(g,'modern_coffee_table_01',{x:0,y:sit,z:tz,yaw:pi/2})
  shadeItems(items,0,tz,pi/2,LEGS,.075,.55)
  items.push({x:0,z:tz,r:.40,a:.26})
  model(g,'potted_plant_04',{x:.25,y:.39+sit,z:tz})
  // two art books and a turned brass dish on the coffee table
  const by=.39+sit
  for(const [w,h,d,c,x,y,r] of [[.30,.030,.235,0x8a4a2c,-.24,.015,.16],[.255,.022,.20,0xd6cab4,-.235,.041,-.10]]){
    const cover=new T.MeshStandardMaterial({color:c,roughness:.62}), b=new T.Group(); b.position.set(x,by+y,tz); b.rotation.y=r; b.userData.moves=true; g.add(b)
    rbox(w,.003,d,cover,0,h/2-.0015,0,.001,b); rbox(w,.003,d,cover,0,-h/2+.0015,0,.001,b); rbox(.004,h,d,cover,-w/2+.002,0,0,.001,b)
    rbox(w-.010,h-.006,d-.010,new T.MeshStandardMaterial({color:0xe9e0cd,roughness:.95}),.001,0,0,0,b)
  }
  const dish=new T.Mesh(new T.LatheGeometry([[0,.004],[.022,.004],[.026,0],[.058,.018],[.062,.026],[.059,.0265],[.054,.020],[.024,.008],[0,.008]].map(([r,y])=>new T.Vector2(r,y)),40),new T.MeshStandardMaterial({color:0xb98a4e,roughness:.3,metalness:.9}))
  dish.position.set(.02,by,tz+.03); dish.userData.moves=true; dish.castShadow=dish.receiveShadow=true; g.add(dish)
  contactShade(g,{x:0,z:rz,y:RT+.0005,w:RW-.02,d:RD-.02,items})
  // table plinths and planters pressed into the room rug / floor
  const base=[]
  for(const z of [-.5,1.22])for(let i=-3;i<=3;i++)for(const s of [-1,1])base.push({x:i*.1,z:z+s*.15,r:.10,a:.5})
  for(const z of [-.5,1.22])for(const s of [-1,1])for(const q of [-.1,0,.1])base.push({x:s*.30,z:z+q,r:.09,a:.5})
  contactShade(g,{x:0,z:.36,y:.0236,w:1.2,d:2.6,items:base})
  return g
}

function loungeChair(parent,x,z,yaw){
  const g=new T.Group(); g.position.set(x,0,z); g.rotation.y=yaw; parent.add(g)
  for(const [lx,lz] of [[-.32,-.3],[.32,-.3],[-.32,.3],[.32,.3]]) {const l=cyl(.016,.012,.2,M.bronze,lx,.1,lz,g); l.rotation.x=lz>0?.12:-.12}
  rbox(.78,.16,.78,M.cognac,0,.27,0,.05,g)          // seat base
  rbox(.66,.1,.62,M.cognac,0,.39,.05,.045,g)        // seat cushion
  rbox(.78,.42,.16,M.cognac,0,.52,-.31,.06,g).rotation.x=-.18  // back
  for(const s of [-1,1]) rbox(.12,.25,.72,M.cognac,s*.33,.44,0,.05,g) // arms
  return g
}
