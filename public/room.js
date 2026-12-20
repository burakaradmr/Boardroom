import {suites} from './suites.js'
import {computers} from './computers.js'
import {createBody} from './body.js'
import {walking} from './walk.js'
import {skyline} from './skyline.js'
import {createLife,measure} from './life.js'
import {ambientClock} from './daylight.js'
import {heroProps,pen,veil,lampGlow,setHero} from './hero.js'
import {execChair,laptop,screenMaterial,deskPad,backWall,onModelLoaded} from './furnish.js'
import {tagStatic,applyBake,bakeLight,exportBake} from './bake.js'
import {dayWin,avatarDay} from './daywin.js'
import {mirrorLook,snapMirror} from './mirror.js'
import {walnutTop,tableChamfer,stoneTopMaterial,glazeMaterial,lampDiffuser,brushedBrass,lampSync} from './surfaces.js'
import {FACE,clothMaterial,skinMaterial,hairMaterial,eyeMaterial,claudeCollarMaterial,claudeLapelMaterial,geminiLapelMaterial} from './cast.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
let refresh=()=>{}
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js'
import {office} from './office.js'
import {pacer,density,governor} from './pacing.js'
// Commit the loader's animated layers before creating the WebGL context.
if(!document.hidden) await new Promise(resolve=>{
  const fallback=setTimeout(resolve,100)
  requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(fallback);resolve()}))
})
RectAreaLightUniformsLib.init()

const $=id=>document.getElementById(id), V=(...p)=>new T.Vector3(...p), pi=Math.PI
const renderer=new T.WebGLRenderer({canvas:$('room'),alpha:true,antialias:true,powerPreference:'high-performance'})
renderer.setPixelRatio(density())
renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFShadowMap; renderer.shadowMap.autoUpdate=false; renderer.shadowMap.needsUpdate=true
renderer.toneMapping=T.AgXToneMapping; renderer.toneMappingExposure=1.15

const scene=new T.Scene()
const camera=new T.PerspectiveCamera(40,innerWidth/innerHeight,.025,70)
scene.background=new T.Color(0x131b2b)

const pm=new T.PMREMGenerator(renderer)
scene.environment=pm.fromScene(new RoomEnvironment(),.026).texture
scene.environmentIntensity=.44
pm.dispose()

function mat(color,roughness=.6,metalness=.02,props={}){return new T.MeshStandardMaterial({color,roughness,metalness,...props})}
function phys(color,roughness=.4,metalness=.05,props={}){return new T.MeshPhysicalMaterial({color,roughness,metalness,...props})}
const solid=color=>new T.MeshBasicMaterial({color})
function put(g,m,x,y,z,group=scene){const mesh=new T.Mesh(g,m); mesh.position.set(x,y,z); mesh.receiveShadow=true; group.add(mesh); return mesh}
function box(w,h,d,m,x,y,z,r=0,parent){return put(r?new RoundedBoxGeometry(w,h,d,3,r):new T.BoxGeometry(w,h,d),m,x,y,z,parent)}
function cyl(rt,rb,h,m,x,y,z,group){return put(new T.CylinderGeometry(rt,rb,h,40),m,x,y,z,group)}

const brass=brushedBrass()
const iron=mat(0x14171d,.38,.78)
const chrome=phys(0xd8dfe6,.12,.94,{clearcoat:.2})
const leather=phys(0x1f1a1a,.44,.04,{clearcoat:.18,clearcoatRoughness:.45})
const paper=mat(0xfbe8cc,.82,.02)
const warmEmissive=new T.MeshStandardMaterial({color:0xfff0d2,emissive:0xffbe68,emissiveIntensity:2.6,roughness:.2})
const coal=mat(0x121418,.52,.12)

const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
function texture(c){const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; t.anisotropy=8; return t}

// Procedural tailored wool pinstripe suit texture for executive realism
function makeSuitTex(baseHex,stripeHex){
  const c=canvas(256,256), g=c.getContext('2d')
  g.fillStyle=baseHex; g.fillRect(0,0,256,256)
  // Subtle wool weave
  g.fillStyle='rgba(255,255,255,0.025)'
  for(let y=0;y<256;y+=2) for(let x=(y%4);x<256;x+=4) g.fillRect(x,y,2,1)
  // Crisp tailored pinstripes
  g.fillStyle=stripeHex
  for(let x=0;x<256;x+=16) g.fillRect(x,0,1.5,256)
  const t=texture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(8,8); return t
}
const suitTexCharcoal=makeSuitTex('#383c46','rgba(210,220,235,0.22)')
const suitTexNavy=makeSuitTex('#283852','rgba(195,215,245,0.22)')
const suitTexEspresso=makeSuitTex('#463a35','rgba(225,205,185,0.18)')

const texLoad=new T.TextureLoader()
const walnut=texLoad.load('/american_walnut_veneer_Diffuse.jpg'); walnut.colorSpace=T.SRGBColorSpace; walnut.anisotropy=8
const walnutNor=texLoad.load('/american_walnut_veneer_nor_gl.jpg')
const walnutRough=texLoad.load('/american_walnut_veneer_Rough.jpg')
const wood=phys(0xa89686,.32,.06,{
  map:walnut, normalMap:walnutNor, normalScale:new T.Vector2(.15,.15),
  roughnessMap:walnutRough, clearcoat:.48, clearcoatRoughness:.22
})
const darkWalnut=phys(0x3e3029,.38,.05,{map:walnut,normalMap:walnutNor,normalScale:new T.Vector2(.12,.12),clearcoat:.25})

const animateSky=skyline(scene,texLoad)
office({scene,box,put,cyl,mat,iron,brass,wood:darkWalnut,coal,warmEmissive,loader:texLoad})
backWall(scene,{loader:texLoad})
// Sculptural Succession brushed-brass linear chandelier over conference table
const chand=new T.Group(); scene.add(chand)
for(const z of [-.55,1.25]) cyl(.008,.008,.62,brass,0,2.92,z,chand)
box(.14,.05,2.25,brass,0,2.60,.35,.018,chand)
box(.08,.018,2.15,warmEmissive,0,2.57,.35,0,chand)
scene.add(lampDiffuser(warmEmissive))
for(let i=0;i<7;i++)(scene.userData.bakeSpots??=[]).push({pos:[0,2.655,-.58+i*.31],power:1.15,up:true}) // indirect half of the pendant: a soft pool on the ceiling

// Retractable presentation screen
const projection=new T.Group(); scene.add(projection); projection.position.y=2.8; projection.userData.moves=true
const screenCanvas=canvas(1600,850), g=screenCanvas.getContext('2d'), tex=texture(screenCanvas)
// a real panel: cabinet, black gasket, anodised aluminium bezel standing 15 mm proud of the glass, ceiling rods
const alu=phys(0x2b2d31,.34,.92,{clearcoat:.25,clearcoatRoughness:.4})
box(2.80,1.53,.07,coal,.77,1.65,-2.59,.012,projection)
box(2.1,1.0,.05,iron,.77,1.65,-2.645,.02,projection)
for(const s of [-1,1]){
  box(2.846,.034,.092,alu,.77,1.65+s*.765,-2.572,.006,projection)
  box(.034,1.564,.092,alu,.77+s*1.406,1.65,-2.572,.006,projection)
  cyl(.009,.009,.62,alu,.77+s*1.05,2.74,-2.60,projection); cyl(.022,.022,.016,alu,.77+s*1.05,2.44,-2.60,projection)
}
const standby=put(new T.CircleGeometry(.0035,12),new T.MeshBasicMaterial({color:0xffb066}),2.06,.886,-2.5255,projection)
// the picture sits behind glass: it emits, and the glass adds the room's own reflections
const panelMat=new T.MeshPhysicalMaterial({color:0x020203,roughness:.20,metalness:0,specularIntensity:1,envMapIntensity:1.5,emissive:0xffffff,emissiveMap:tex})
panelMat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directSpecular*=.008;')} // anti-glare coating: no lamp hot spots on the text
// The iframe is behind WebGL. Clear only fragments of the TV surface that pass the depth test.
const tvWindow=new T.ShaderMaterial({
 vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'void main(){gl_FragColor=vec4(0.);}',
 blending:T.NoBlending,depthWrite:true,depthTest:true
})
const tvSurface=put(new T.PlaneGeometry(2.776,1.494),panelMat,.77,1.65,-2.5405,projection)
// light the picture throws on the console top and the near end of the table (additive, follows the panel)
const spill=new T.Group(); spill.userData.moves=true; spill.visible=false; scene.add(spill)
const spillMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,color:0x9db4e0,opacity:0,polygonOffset:true,polygonOffsetFactor:-2})
{const c=canvas(128,64),b=c.getContext('2d'),im=b.createImageData(128,64)
 for(let y=0;y<64;y++)for(let x=0;x<128;x++){const u=x/127*2-1,v=y/63,k=Math.max(0,1-u*u)**1.2*(1-v)**1.6*Math.min(1,v*9),i=(y*128+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=255*k;im.data[i+3]=255}
 b.putImageData(im,0,0); spillMat.map=texture(c)
 const flat=(w,d,x,y,z)=>{const g=new T.BufferGeometry().copy(new T.PlaneGeometry(w,d));g.rotateX(-pi/2);const m=new T.Mesh(g,spillMat);m.position.set(x,y,z);m.renderOrder=2;spill.add(m)}
 flat(3.3,.40,.72,.6545,-2.32); flat(1.62,1.15,0,.7632,-.63)}
const img=new Image(); img.src='/fold.png'
let last={}
img.onload=()=>screen(last)
export function screen(data){
  refresh(1750);last=data
  const {title='Fold',detail='Windows için metin editörü',picture,tag='ÜRÜN SUNUMU   /   01',votes}=data
  const bg=g.createRadialGradient(760,380,80,800,425,1000); bg.addColorStop(0,'#1b1f2a'); bg.addColorStop(.6,'#13161d'); bg.addColorStop(1,'#0b0c11'); g.fillStyle=bg; g.fillRect(0,0,1600,850)
  if(votes){ // the board's vote: big numerals over slim bars, nothing else
    const all=Math.max(1,Object.values(votes).reduce((a,b)=>a+b,0))
    g.fillStyle='#f4a259'; g.font='bold 30px Segoe UI'; g.fillText(tag,92,150)
    g.fillStyle='#fff6eb'; g.font='600 58px Segoe UI'; g.fillText(title,89,238,1400)
    Object.entries(votes).forEach(([k,n],i)=>{const x=92+i*490,c=['#8fcf9b','#e58a76','#c9bba8'][i]
      g.fillStyle=n?'#fff6eb':'#6d6a68'; g.font='300 210px Segoe UI'; g.fillText(n,x-10,520)
      g.fillStyle=n?c:'#8a8580'; g.font='600 34px Segoe UI'; g.fillText(k,x,590)
      g.fillStyle='#2a2d35'; g.fillRect(x,622,420,10); g.fillStyle=c; g.fillRect(x,622,420*n/all,10)})
    tex.needsUpdate=true; return
  }
  const I=picture||(title==='Fold'?img:null)
  if(I?.naturalWidth){
    const k=Math.min(860/I.width,650/I.height)
    g.drawImage(I,680,425-I.height*k/2,I.width*k,I.height*k)
  }
  g.fillStyle='#f4a259'; g.font='bold 30px Segoe UI'; g.fillText(tag,92,110,1400)
  g.beginPath(); g.moveTo(94,310); g.lineTo(126,232); g.lineTo(218,199); g.lineTo(184,276); g.closePath(); g.fill()
  const lines=(text,x,y,w,h,n)=>{let l='',i=0;for(const word of text.split(/\s+/)){if(l&&g.measureText(l+' '+word).width>w){g.fillText(l,x,y+i++*h,w);l='';if(i>=n)return}l+=(l?' ':'')+word}g.fillText(l,x,y+i*h,w)}
  const w=I?555:1390
  g.fillStyle='#fff6eb'; g.font='600 '+(title.length>13?72:122)+'px Segoe UI'; lines(title,89,453,w,79,2)
  g.fillStyle='#dfd5c6'; g.font='40px Segoe UI'; lines(detail,94,638,w,54,3)
  tex.needsUpdate=true
}
screen({})

// Luxury credenza with dark marble top, brass accent, sculpture & banker's lamp
box(3.48,.52,.48,darkWalnut,.7,.35,-2.38,.025)
box(3.54,.045,.52,stoneTopMaterial(),.7,.63,-2.38,.01)
box(3.32,.012,.018,warmEmissive,.7,.665,-2.53)
for(let i=0;i<4;i++) box(.31,.041,.2,i%2?coal:leather,.17,.675+.042*i,-2.34,.006).rotation.y=i*.08
for(let i=0;i<4;i++){const ring=put(new T.TorusGeometry(.128,.0045,8,44),brass,.51,.81,-2.36); ring.rotation.set(.4*i,i*.8,.22)}
cyl(.073,.1,.025,brass,1.83,.66,-2.35); cyl(.009,.009,.34,brass,1.83,.835,-2.35)
put(new T.SphereGeometry(.147,40,16,0,pi*2,0,pi/2),brass,1.83,.987,-2.35)
cyl(.142,.142,.010,warmEmissive,1.83,.986,-2.35)

// Bookmatched Polished American Walnut Executive Conference Table with Real Planar Reflection!
// Thin walnut top floating on a shadow gap, twin walnut plinths with a bronze reveal
const table=box(1.70,.05,3.20,darkWalnut,0,.7335,.36,.012); table.castShadow=true
box(1.54,.034,3.02,coal,0,.692,.36,.006)
for(const z of [-.5,1.22]){
  box(.6,.675,.32,darkWalnut,0,.3375,z,.008).castShadow=true
  box(.61,.012,.33,brass,0,.62,z,.003)
}
box(.1,.035,1.5,coal,0,.64,.36,.005)

const polishedWalnutTop=walnutTop(texLoad)
const tableTopMesh=new T.Mesh(new T.PlaneGeometry(1.64,3.14),polishedWalnutTop)
tableTopMesh.rotation.x=-pi/2; tableTopMesh.position.set(0,.761,.36); tableTopMesh.receiveShadow=true
scene.add(tableTopMesh)
const chamfer=tableChamfer(); chamfer.receiveShadow=true; scene.add(chamfer)

// Soft contact shadows under tabletop props
function shade(x,z,w,h){
  const c=canvas(128,128), b=c.getContext('2d'), gr=b.createRadialGradient(64,64,0,64,64,64)
  gr.addColorStop(0,'rgba(6,3,4,.75)'); gr.addColorStop(1,'rgba(6,3,4,0)'); b.fillStyle=gr; b.fillRect(0,0,128,128)
  put(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture(c),transparent:true,depthWrite:false}),x,.762,z).rotation.x=-pi/2
}
for(const a of [[.6,.17,.46,.8],[-.59,.73,.32,.32],[-.62,-.45,.26,.26],[-.64,.27,.39,.5],[.63,.82,.32,.32],[0,-.26,.55,.4],[-.14,1.08,.44,.49],[.32,1.03,.24,.23]]) shade(...a)

// Executive leather chairs with brushed-brass arms
function chair(x,z,yaw){return execChair(scene,x,z,yaw)}
function oldChair(x,z,yaw){
  const group=new T.Group(); scene.add(group); group.position.set(x,0,z); group.rotation.y=yaw
  box(.62,.12,.57,leather,0,.43,0,.05,group)
  box(.61,.88,.113,leather,0,.84,-.244,.055,group).rotation.x=-.11
  box(.55,.74,.12,phys(0x2a2224,.48,.04),0,.87,-.212,.056,group).rotation.x=-.11
  cyl(.045,.045,.43,chrome,0,.215,0,group);cyl(.277,.291,.035,iron,0,.04,0,group)
  for(const s of [-1,1]){
    box(.038,.2,.038,brass,.31*s,.55,0,.012,group)
    box(.063,.055,.43,leather,.31*s,.652,0,.027,group)
  }
}
const seats={claude:chair(-1.04,.38,1.8),gemini:chair(1.04,.38,-1.8)} // they roll back when someone gets up
export const chairs=[-1,1].map(side=>({side,x:1.18*side,z:-.69,yaw:side*pi/2,g:chair(1.18*side,-.69,-side*pi/2),guest:null}))
let seated=null,openLaptop=null
export function nearSeat(){
 const {x,z}=walker.pos
 return chairs.find(c=>!c.guest&&Math.hypot(x-c.x,z-c.z)<1.13)
}
export function sitNear(){
 const seat=nearSeat()
 if(!seat||!walker.on)return false
 view('main');seated=seat;macs.moveUser(seat);seat.g.visible=false;refresh(500);return true
}
export function seatInfo(){return seated}
export function onLaptop(fn){openLaptop=fn}
export function togglePointer(){
 if(document.pointerLockElement)document.exitPointerLock()
 else can.requestPointerLock?.()?.catch?.(()=>{})
}
export async function addGuest(id,index){
 const c=chairs[index]
 if(!c||c.guest||seated===c||cast[id])throw Error('Koltuk dolu')
 c.guest=id;seats[id]=c.g
 try{
  const model=index?'gemini':'claude'
  if(c.savedActor){
   const a=c.savedActor
   a.group.position.set(c.x,.575,c.z);a.group.rotation.set(0,-c.yaw,0)
   a.m.bones.forEach((b,i)=>b.quaternion.copy(a.seatQ[i]))
   scene.add(a.group);cast[id]=a;anchors[id]=V(c.x,1.53,c.z)
  }else{
   await actor(model,index?'mpfb':'avatarsdk',c.x,c.z,-c.yaw,true,id)
   c.savedActor=cast[id]
  }
  cams[id]=[0,1.48,.82,c.x,1.22,c.z,38]
  portrait[id]=[0,-.14,0]
  life.register(id,cast[id]);macs.add(id,c);refresh(1200)
 }catch(e){c.guest=null;delete seats[id];throw e}
}
export function dropGuest(id){
 const c=chairs.find(x=>x.guest===id)
 if(!c)return
 if(focus===id)view('main')
 macs.remove(id);life.remove(id);scene.remove(cast[id].group)
 delete anchors[id];delete cast[id];delete seats[id];delete cams[id];delete portrait[id]
 c.g.rotation.y=-c.yaw;c.g.position.set(c.x,0,c.z);c.guest=null
}
function loafers(b,m){
 for(const n of ['Left','Right']){
  const ankle=b[n+'Foot'],g=new T.Group()
  const base=ankle.getWorldPosition(V());base.y-=m.ankle[n]
  g.name=n+'Loafer';g.position.copy(base)
  const leather=mat(0x32241f,.43),sole=mat(0x151312,.78)
  // Cross sections from heel to toe. A broad flat sole supports a tapered upper.
  const profile=[[-.072,.001,.08],[-.067,.028,.11],[-.051,.045,.123],[-.022,.051,.126],[.018,.051,.124],[.052,.049,.116],[.087,.049,.101],[.113,.054,.084],[.151,.057,.073],[.18,.053,.067],[.201,.041,.06],[.212,.025,.053],[.216,.001,.042]]
  for(const outsole of [true,false]){
   const points=[],idx=[],count=32
   profile.forEach(([z,w,h],i)=>{
    for(let j=0;j<count;j++){
     const theta=j*2*pi/count,c=Math.cos(theta),v=Math.sin(theta)
     const y=outsole?.014+.013*Math.sign(v)*Math.pow(Math.abs(v),.28):.023+(h-.023)*Math.max(0,v)**.72
     points.push(w*(outsole?1.045:1)*Math.sign(c)*Math.pow(Math.abs(c),.68),y,z)
     const k=i*count+j,l=i*count+(j+1)%count
     if(i)idx.push(k-count,l-count,k,l-count,l,k)
    }
   })
   const shape=new T.BufferGeometry()
   shape.setAttribute('position',new T.Float32BufferAttribute(points,3));shape.setIndex(idx);shape.computeVertexNormals()
   put(shape,outsole?sole:leather,0,0,0,g)
  }
  box(.088,.011,.024,sole,0,.095,.087,.005,g).rotation.x=.42
  box(.035,.006,.008,brass,0,.105,.087,.002,g).rotation.x=.42
  ankle.attach(g)
 }
}
// The CEO's high-back chair at the head of the table (hidden while the camera sits in it)
const bossChair=execChair(scene,0,2.45,pi,{high:true})
// Stitched leather writing pads at every place
deskPad(scene,-.58,.36,pi/2); deskPad(scene,.58,.33,pi/2); deskPad(scene,0,1.68,0)
for(const s of [-1,1]) deskPad(scene,.6*s,-.69,pi/2)

// Ceramic espresso cups, leather folios, crystal water glass, conference speakerphone, laptop
const glaze=glazeMaterial()
function cup(x,z){
  cyl(.092,.08,.009,brass,x,.767,z); cyl(.063,.048,.011,coal,x,.777,z)
  cyl(.044,.039,.081,glaze,x,.82,z); cyl(.045,.045,.003,brass,x,.861,z)
  cyl(.042,.042,.002,solid(0x160b08),x,.862,z)
  put(new T.TorusGeometry(.026,.005,8,24),glaze,x+.046,.823,z)
}
cup(-.59,.73); cup(.63,.82); cup(-.68,-.32)
// steam over the coffee: one upright card per cup, three thin wisps that curl, thin out and vanish
const steamU={time:{value:0},light:{value:new T.Color(.5,.5,.5)}}
{const geo=new T.PlaneGeometry(.11,.19).translate(0,.095,0)
 const mtl=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:steamU,
  vertexShader:`varying vec2 q;varying float seed;varying float near;
  void main(){q=uv;seed=modelMatrix[3].x*7.3+modelMatrix[3].z*3.1;vec4 mv=viewMatrix*(modelMatrix*vec4(0.,position.y,0.,1.));mv.x+=position.x;near=-mv.z;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying vec2 q;varying float seed;varying float near;uniform float time;uniform vec3 light;
  float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
  void main(){
    float y=q.y,d=0.;
    for(int i=0;i<3;i++){float k=float(i),t=time*(.30+.05*k)+seed+k*4.7;
      float c=.5+(k-1.)*.10*(1.-y*.6)+(ns(vec2(y*2.3-t,k*9.+seed))-.5)*.62*y+.035*sin(y*9.-t*3.+k*2.);
      float w=mix(.035,.13,y)*(.7+.6*ns(vec2(y*3.-t*1.2,k+20.)));
      float x=(q.x-c)/w;
      d+=exp(-x*x)*(.35+.9*ns(vec2(y*4.2-t*1.5,k*5.+seed)))*mix(1.,.55,y);}
    float a=d*smoothstep(.0,.10,y)*pow(1.-y,1.35)*smoothstep(0.,.12,q.x)*smoothstep(1.,.88,q.x)*.27*smoothstep(.15,.5,near);
    gl_FragColor=vec4(light,min(a,.34));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`})
 for(const [x,z] of [[-.59,.73],[.63,.82],[-.62,-.45]]){const m=new T.Mesh(geo,mtl);m.position.set(x,.864,z);m.renderOrder=4;m.userData.moves=true;scene.add(m)}}

function book(x,z,a){
  const group=new T.Group(); scene.add(group); group.position.set(x,.77,z); group.rotation.y=a
  box(.21,.022,.284,paper,0,.007,0,.007,group)
  for(const y of [-.005,.021]) box(.217,.008,.29,leather,0,y,0,.004,group)
  box(.009,.003,.289,brass,.085,.026,0,0,group)
  pen(group,-.140,-.0048,.01,.09)
  const l=canvas(128,128), b=l.getContext('2d'); b.fillStyle='#e5b06a'; b.font='italic 88px Georgia'; b.fillText('B',33,97)
  put(new T.PlaneGeometry(.078,.078),new T.MeshBasicMaterial({map:texture(l),transparent:true}),0,.026,-.03,group).rotation.x=-pi/2
}
book(-.14,1.08,-.11); book(-.38,1.12,1.4)

heroProps(scene)

export const macs=computers(scene,ms=>refresh(ms))
function renderCapture(cam){
 const prev=tvSurface.material
 macs.mask(true)
 if(prev===macs.board)tvSurface.material=panelMat
 try{renderer.render(scene,cam)}finally{macs.mask(false);tvSurface.material=prev}
}
// =========================================================================
// HBO SUCCESSION GOLDEN-HOUR CINEMATOGRAPHY (RectAreaLight + Sunset Rim/Key)
// =========================================================================
function addPoint(col,power,x,y,z,dist=4.5){const l=new T.PointLight(col,power,dist,1.8); scene.add(l); l.position.set(x,y,z); return l}
// Tur 3: cool NYC daylight key from the window, the banker's lamp is the only warm accent
addPoint(0xffa048,2.4,1.82,.91,-2.26,2.4) // warm banker's lamp glow (sole warm practical)
addPoint(0xfff0de,1.8,0,2.40,.35,5.2) // chandelier pool onto the walnut table
addPoint(0xf4f1ec,1.2,-.35,2.25,-1.05,4.2) // codex soft key
addPoint(0xdfe6ee,1.2,-2.15,1.82,-1.15,5.2).userData.window=true // cool window rim on Claude
addPoint(0xdfe6ee,1.2,2.15,1.82,-.35,4.8).userData.window=true // cool window rim on Gemini
const hemi=new T.HemisphereLight(0xe8ecf0,0x3a322c,.32); scene.add(hemi)

// Wide daylight RectAreaLight pouring in from the overcast Manhattan skyline
const windowGoldenLight=new T.RectAreaLight(0xfff4e8,2.5,7.6,2.5)
windowGoldenLight.userData.window=true
windowGoldenLight.position.set(0,1.65,-2.48)
windowGoldenLight.lookAt(0,1.15,.8)
scene.add(windowGoldenLight)

const sun=new T.DirectionalLight(0xffeed6,3.3)
sun.position.set(-2.9,2.8,-4.4); scene.add(sun)
sun.castShadow=true; sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-4.6,right:4.6,top:4.4,bottom:-4.4,near:.5,far:16})
sun.shadow.bias=-.00028; sun.shadow.normalBias=.005; sun.shadow.radius=2.2

// =========================================================================
// REAL CLOCK + LIVE ANTALYA WEATHER: day light through the glass by day,
// warm practicals, dark glass and a lit city by night (daylight.js)
// =========================================================================
const C=h=>new T.Color(h)
let ambientLights=null, glassMats=[], night=0, shown=false
// the window mirrors the room (mirror.js); people are left out because they move
const mirror=force=>snapMirror(renderer,scene,night,[scene.userData.pane,projection,bossChair,...Object.values(cast).map(o=>o.group)],force,()=>refresh(300))
function applyAmbient(a){
  if(!ambientLights){
    ambientLights=[]; scene.traverse(o=>{
      if(o.isPointLight){o.userData.base=o.intensity;o.userData.col=o.color.clone();ambientLights.push(o)}
      if(o.material?.userData?.glass&&!glassMats.includes(o.material)){o.material.userData.opacity=o.material.opacity;glassMats.push(o.material)}
    })
  }
  const day=1-a.night, over=T.MathUtils.smoothstep(a.cloud,.35,.92), sky=(1-.97*over)*(1-.5*a.fog) // a closed deck has no sun disc, so no hard shadows
  const warm=a.dusk*day*(1-.8*over)*(a.dawn?.72:1)
  sun.intensity=3.3*day*sky*(1+1.15*warm)
  sun.position.set(-2.9,2.8,-4.4).lerp(V(a.dawn?3.7:-3.7,1.62,-4.4),a.dusk) // the last sun comes in low, across the table onto the travertine
  sun.color.copy(C(0xffeed6)).lerp(C(a.dawn?0xffb070:0xff8a3c),a.dusk*.92)
  // (sun keeps its original aim through the glazing at the origin; only the frustum widened)
  const shadows=sun.intensity>.05
  if(sun.castShadow!==shadows) sun.castShadow=shadows
  // the window is the main light by day: cool-neutral, brighter than the practicals
  windowGoldenLight.intensity=4.6*day*(1-.30*over)*(1-.3*a.rain)*(1-.35*warm)+.45*a.night
  windowGoldenLight.color.copy(C(0xeef3fa)).lerp(C(0xffb27a),a.dusk*.6).lerp(C(0x5f78ad),a.night)
  hemi.intensity=.42*day+.07*a.night
  // lamps come up as daylight goes: grey noon a little, sunset half way, night full
  const practical=(1+.55*a.night)*(.45+.55*Math.max(a.night,.50*a.dusk,.42*over+.22*a.rain))
  for(const l of ambientLights){
    if(l.userData.window){l.intensity=l.userData.base*(day+.2*a.night); l.color.copy(l.userData.col).lerp(C(0xff9a52),warm*.8).lerp(C(0x8ea4d6),a.night)}
    else l.intensity=l.userData.base*practical*(1-.45*warm) // practicals dimmer against daylight
  }
  bakeLight.lamps.value=practical
  // the baked sky atlas IS the window (real falloff/shadows): let it be the main light by day
  bakeLight.sky.value=2.3*day*(1-.26*over)*(1-.34*a.rain)*(1+.16*a.snow)*(1-.42*warm)+.10*a.night
  bakeLight.skyTint.value.setRGB(1,1,1).lerp(new T.Color(.93,.98,1.06),over).lerp(new T.Color(.88,.97,1.10),a.snow*.8).lerp(a.dawn?new T.Color(.86,.90,1.04):C(0xffa468),a.dusk*.62*(1-.6*over)).lerp(C(0x5f78ad),a.night)
  // avatar window rim/ambient (daywin.js); the baked room already carries the daylight
  dayWin.rim.value=.55*day*(1-.25*a.cloud)+.05*a.night
  dayWin.rimCol.value.setRGB(.82,.88,1).lerp(C(0xffb27a),a.dusk*.6).lerp(C(0x5f78ad),a.night)
  dayWin.ambNear.value.setRGB(.11,.13,.17).multiplyScalar(day).add(new T.Color(.062,.044,.032).multiplyScalar(a.night))
  dayWin.ambDeep.value.setRGB(.05,.04,.03).multiplyScalar(day).add(new T.Color(.085,.056,.034).multiplyScalar(a.night)) // lamp light bounced off the walnut
  warmEmissive.emissiveIntensity=2.6*(.42+.98*a.night) // dimmed in daylight
  scene.traverse(o=>{const b=o.material?.userData?.lamp;if(b)o.material.emissiveIntensity=b*(.4+.6*Math.max(a.night,.6*a.dusk))})
  for(const m of lampSync) m.emissiveIntensity=warmEmissive.emissiveIntensity
  scene.environmentIntensity=.44*(.55+.45*day)
  renderer.toneMappingExposure=1.15+.12*a.night
  for(const m of glassMats) m.opacity=m.userData.opacity+.1*a.night // night glass mirrors the room
  animateSky.setAmbient(a)
  night=a.night; if(shown) mirror()
  const chip=$('weather')
  veil.value.setRGB(.86,.93,1).lerp(a.dawn?new T.Color(.42,.34,.30):new T.Color(1.15,.62,.30),warm).multiplyScalar(.075*day*(1-.6*over)*(1-.8*a.rain)*(1-.25*warm))
  lampGlow.value=.25+.75*Math.max(a.night,.5*a.dusk); setHero(a.night,a.dusk)
  dayWin.sun.value.setRGB(1,a.dawn?.62:.50,a.dawn?.38:.20).multiplyScalar(.42*warm); dayWin.side.value=a.dawn?1:-1; dayWin.key.value=1-.46*warm; mirrorLook(a.night,Math.max(a.rain,.55*a.snow),a.fog); dayWin.fill.value=1-.55*warm
  dayWin.day.value=day; steamU.light.value.setRGB(.95,.97,1).multiplyScalar(.30+.75*day).lerp(new T.Color(.62,.50,.40),a.night)
  if(chip) chip.textContent='Antalya '+a.clock+(a.live||new URLSearchParams(location.search).get('hava')?' · '+a.label+(a.temp!=null?' '+Math.round(a.temp)+'°':''):'')
}

// =========================================================================
// EXECUTIVES (Tailored Suits + Realistic Skin/Eyes + Multi-Viseme Lip-Sync)
// =========================================================================
const cast={}, loader=new GLTFLoader(), anchors={}
function world(b){return b.getWorldPosition(V())}
function point(b,child,dir){
  if(!b||!child) return
  const origin=world(b), old=world(child).sub(origin).normalize(), q=b.getWorldQuaternion(new T.Quaternion())
  q.premultiply(new T.Quaternion().setFromUnitVectors(old,dir.normalize()))
  b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q))
  b.updateMatrixWorld(true)
}

// Standard -> Physical with all standard maps/skinning kept, so skin & wool can take sheen/specular
function toPhys(src,props){
  const p=new T.MeshPhysicalMaterial()
  T.MeshStandardMaterial.prototype.copy.call(p,src)
  p.defines={STANDARD:'',PHYSICAL:''} // Standard.copy resets defines; restore the PHYSICAL path for sheen/specular
  p.name=src.name; Object.assign(p,props); p.needsUpdate=true
  return p
}

// Clone a subset of triangles from a SkinnedMesh, inflate along vertex normals, and bind to the exact same skeleton
function inflateSkinnedSubmesh(srcMesh,keepTri,inflateFn,mat,name){
  if(!srcMesh?.geometry) return null
  const sg=srcMesh.geometry, pos=sg.attributes.position, nrm=sg.attributes.normal, uv=sg.attributes.uv
  const sIdx=sg.attributes.skinIndex, sWt=sg.attributes.skinWeight, idx=sg.index
  if(!pos||!nrm||!sIdx||!sWt||!idx) return null
  const map=new Map(), newPos=[], newNrm=[], newUv=[], newSi=[], newSw=[], newIdx=[]
  const addV=i=>{
    let ni=map.get(i)
    if(ni!==undefined) return ni
    ni=newPos.length/3; map.set(i,ni)
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i)
    const nx=nrm.getX(i), ny=nrm.getY(i), nz=nrm.getZ(i)
    const d=inflateFn(x,y,z)
    newPos.push(x+nx*d, y+ny*d, z+nz*d)
    newNrm.push(nx,ny,nz)
    if(uv) newUv.push(uv.getX(i),uv.getY(i)); else newUv.push(0,0)
    newSi.push(sIdx.getX(i),sIdx.getY(i),sIdx.getZ(i),sIdx.getW(i))
    newSw.push(sWt.getX(i),sWt.getY(i),sWt.getZ(i),sWt.getW(i))
    return ni
  }
  for(let t=0;t<idx.count;t+=3){
    const a=idx.getX(t), c=idx.getX(t+1), d=idx.getX(t+2)
    if(keepTri(a,c,d,pos)) newIdx.push(addV(a),addV(c),addV(d))
  }
  if(!newIdx.length) return null
  const ng=new T.BufferGeometry()
  ng.setAttribute('position',new T.Float32BufferAttribute(newPos,3))
  ng.setAttribute('normal',new T.Float32BufferAttribute(newNrm,3))
  ng.setAttribute('uv',new T.Float32BufferAttribute(newUv,2))
  ng.setAttribute('skinIndex',new T.Uint16BufferAttribute(newSi,4))
  ng.setAttribute('skinWeight',new T.Float32BufferAttribute(newSw,4))
  ng.setIndex(newIdx); ng.computeVertexNormals()
  const mesh=new T.SkinnedMesh(ng,mat)
  mesh.name=name; mesh.castShadow=true; mesh.receiveShadow=true; mesh.frustumCulled=false
  mesh.bind(srcMesh.skeleton,srcMesh.bindMatrix)
  srcMesh.parent.add(mesh)
  return mesh
}

function addClaudeTailoring(obj,b){
  let headMesh=null, topMesh=null
  obj.traverse(m=>{
    if(m.isSkinnedMesh&&/avatarhead/i.test(m.name)) headMesh=m
    if(m.isSkinnedMesh&&/outfit_top/i.test(m.name)) topMesh=m
  })
  // 1) Oxford shirt collar shell cloned from AvatarHead neck region (+4 mm along vertex normals), SDF-cut with spread collar tips
  if(headMesh){
    const collarMat=avatarDay(claudeCollarMaterial())
    const inNeck=(x,y)=>y>1.400 && y<1.545 && Math.abs(x)<.13
    inflateSkinnedSubmesh(headMesh,(a,c,d,pos)=>{
      return inNeck(pos.getX(a),pos.getY(a))||inNeck(pos.getX(c),pos.getY(c))||inNeck(pos.getX(d),pos.getY(d))
    },()=>.0042,collarMat,'claude_collar_shell')
  }
  // 2) Notched blazer lapel + continuous neck collar shell cloned from outfit_top (+6 mm), same navy wool twill, SDF-cut cleanly
  if(topMesh){
    const lapelMat=avatarDay(claudeLapelMaterial())
    const inLapel=(x,y)=>y>1.15 && y<1.57 && Math.abs(x)<.24
    inflateSkinnedSubmesh(topMesh,(a,c,d,pos)=>{
      return inLapel(pos.getX(a),pos.getY(a))||inLapel(pos.getX(c),pos.getY(c))||inLapel(pos.getX(d),pos.getY(d))
    },()=>.0062,lapelMat,'claude_lapel_shell')
  }
}

function addGeminiSleevesAndTailoring(obj,b,blazerMat){
  let humanMesh=null, suitMesh=null
  obj.traverse(m=>{
    if(m.isSkinnedMesh&&/^(human|base)$/i.test(m.name)) humanMesh=m
    if(m.isSkinnedMesh&&/casualsuit/i.test(m.name)) suitMesh=m
  })
  // 1) True Skinned Long Sleeves cloned from mpfb Human/base arms down to wrist (|x|<0.416)
  if(humanMesh){
    const isArmV=(x,y)=>{const ax=Math.abs(x); return ax>.192 && ax<.416 && y>1.00 && y<1.48}
    inflateSkinnedSubmesh(humanMesh,(a,c,d,pos)=>{
      return isArmV(pos.getX(a),pos.getY(a))&&isArmV(pos.getX(c),pos.getY(c))&&isArmV(pos.getX(d),pos.getY(d))
    },(x)=>{
      const ax=Math.abs(x), wristT=T.MathUtils.clamp((ax-.21)/.20,0,1)
      const cuffFlare=ax>.392?.0022:0
      return .0076+.0018*wristT+cuffFlare
    },blazerMat,'gemini_long_sleeves')
  }
  // 2) Skinned SDF Notched Blazer Lapel + continuous neck collar shell cloned from female_casualsuit01 (+5.5 mm), same herringbone fabric
  if(suitMesh){
    const lapelMat=avatarDay(geminiLapelMaterial())
    const inLapel=(x,y)=>y>1.13 && y<1.54 && Math.abs(x)<.21
    inflateSkinnedSubmesh(suitMesh,(a,c,d,pos)=>{
      return inLapel(pos.getX(a),pos.getY(a))||inLapel(pos.getX(c),pos.getY(c))||inLapel(pos.getX(d),pos.getY(d))
    },()=>.0055,lapelMat,'gemini_lapel_shell')
  }
}

function addGlasses(obj,head){
  // Precision-fitted thin-frame executive glasses for Gemini (mpfb.glb bind-space landmarks -> head bone local space)
  const toH=(x,y,z)=>head.worldToLocal(obj.localToWorld(V(x,y,z)))
  const sc=obj.scale.y/Math.max(head.getWorldScale(V()).y,1e-4)
  const g=new T.Group(); g.name='gemini_glasses'
  const rimMat=new T.MeshPhysicalMaterial({color:0x241914,roughness:.26,metalness:.55,clearcoat:.5,clearcoatRoughness:.2})
  const metalMat=new T.MeshStandardMaterial({color:0x9c835c,roughness:.28,metalness:.85})
  const lensMat=new T.MeshPhysicalMaterial({color:0xe8f2ff,transparent:true,opacity:.11,roughness:.04,metalness:.05,envMapIntensity:1.5,depthWrite:false,side:T.DoubleSide})
  const padMat=new T.MeshStandardMaterial({color:0xd8cfc4,roughness:.4,metalness:0,transparent:true,opacity:.55})
  const addTube=(pts,r,mat,closed=false,segs=24)=>{
    const m=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts,closed),segs,r*sc,8,closed),mat)
    m.castShadow=false; m.receiveShadow=false; g.add(m)
  }
  const rx=.0225, ry=.0145, cy=1.6505, cz=.1645
  for(const s of [-1,1]){
    const cx=s*.0325, pts=[]
    for(let i=0;i<16;i++){
      const a=i/16*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a)
      // soft super-ellipse (n=2.6) with a subtle executive lift at the outer upper corner
      const sx=Math.sign(ca)*Math.pow(Math.abs(ca),.76)*rx
      const sy=Math.sign(sa)*Math.pow(Math.abs(sa),.78)*ry + (sx*s>0&&sa>0?sx*s*.09:0)
      const dz=-.0032*(sx/rx)*(sx/rx) - (sx*s>0?.0022*(sx*s/rx):0)
      pts.push(toH(cx+sx,cy+sy,cz+dz))
    }
    addTube(pts,.00135,rimMat,true,32)
    // subtle optical lens inside rim
    const shapePts=pts.map(p=>p.clone()), center=toH(cx,cy,cz-.001)
    const verts=[center.x,center.y,center.z]
    for(const p of shapePts) verts.push(p.x,p.y,p.z)
    const idx=[]; for(let i=1;i<=shapePts.length;i++) idx.push(0,i,i%shapePts.length+1)
    const lg=new T.BufferGeometry(); lg.setAttribute('position',new T.Float32BufferAttribute(verts,3)); lg.setIndex(idx); lg.computeVertexNormals()
    const lens=new T.Mesh(lg,lensMat); lens.castShadow=false; lens.receiveShadow=false; g.add(lens)
    // slim temple arm clearing the front temple (0.0708) and curving behind the ear top (0.042 -> 0.024)
    addTube([
      toH(s*.0552,1.6535,.1605),
      toH(s*.0645,1.6540,.1545),
      toH(s*.0748,1.6542,.118),
      toH(s*.0782,1.6535,.072),
      toH(s*.0775,1.6505,.043),
      toH(s*.0755,1.6320,.024)
    ],.00115,rimMat,false,20)
    // tiny nose pad resting cleanly on nose bridge (z=0.1608)
    const pad=new T.Mesh(new T.SphereGeometry(.0024*sc,8,6),padMat)
    pad.position.copy(toH(s*.0088,1.6465,.1606)); pad.scale.set(.55,1.2,.45); pad.castShadow=false; g.add(pad)
  }
  // delicate metallic nose bridge arch
  addTube([toH(-.0102,1.6525,.1642),toH(0,1.6552,.1652),toH(.0102,1.6525,.1642)],.0011,metalMat,false,10)
  head.add(g)
}

async function actor(key,file,x,z,yaw,seat,id=key){
  const obj=(await loader.loadAsync('/'+file+'.glb')).scene
  const bones={}, faces=[]
  const suitTex=key==='claude'?suitTexNavy:key==='gemini'?suitTexEspresso:suitTexCharcoal

  let topMat=null
  obj.traverse(m=>{
    if(m.isBone) bones[m.name]=m
    if(m.isMesh){
      m.castShadow=true; m.receiveShadow=true; m.frustumCulled=false
      if(m.morphTargetDictionary) faces.push(m)
      const nm=(m.name+' '+(m.material?.name||'')).toLowerCase()
      // Woven cloth, living skin, strand hair, wet eyes (cast.js); window light via avatarDay
      if(/outfit_top|look_0|casualsuit|shirt|sweater|jacket|top|suit|blazer|pants|bottom/i.test(nm)){
        if(key==='codex') m.material=toPhys(m.material,{map:suitTexCharcoal,color:new T.Color(0xffffff)})
        m.material=avatarDay(clothMaterial(m.material,key,nm))
        if(/outfit_top|casualsuit/i.test(nm)) topMat=m.material
      }else if(/eyeao/i.test(nm)){
        // leave the baked eye-AO overlay untouched
      }else if(/teeth/i.test(nm)){
        // natural ivory teeth (avoid blinding solid white when speaking)
        Object.assign(m.material,{roughness:.48,metalness:0,envMapIntensity:.35})
        if(key==='gemini') m.material.color.set(0xc2b7a6)
      }else if(/tongue/i.test(nm)){
        // dark inner mouth / tongue
        Object.assign(m.material,{roughness:.9,metalness:0,envMapIntensity:.12})
        m.material.color.set(0x3a1616)
      }else if(/lash|brow/i.test(nm)){
        // opaque lash/brow cards rendered as solid sheets (broken eyes): cut them out, no sorting
        Object.assign(m.material,{transparent:false,depthWrite:true,alphaTest:key==='gemini'?.28:.5,alphaToCoverage:true,roughness:.92,metalness:0}); m.castShadow=false
        if(!m.material.map) m.material.color.set(/brow/i.test(nm)?0x2b1c14:0x140e0b) // rich dark espresso strands, not flat ink
        else if(key==='gemini') m.material.color.set(/brow/i.test(nm)?0x2a1b14:0x160f0c)
      }else if(/shoe/i.test(nm)){
        Object.assign(m.material,{roughness:.78,metalness:0,envMapIntensity:.6}); m.material.color.multiplyScalar(.55) // off-white worn leather, not paper white
      }else if(/hair|ponytail/i.test(nm)){
        // alpha-to-coverage on the 4x MSAA target: soft strands without blend-sorting fringe
        m.material=avatarDay(hairMaterial(m.material,key))
      }else if(/high-poly|eyeball|eye|cornea/i.test(nm)){
        m.material=avatarDay(eyeMaterial(m.material,key))
      }else if(/head|face|skin|body/i.test(nm)){
        m.material=avatarDay(skinMaterial(m.material,key,/head|face/i.test(nm)||key==='gemini'))
      }
    }
  })

  const b=bones, head=b.Head
  const h=world(head).y-world(b.Hips).y
  obj.scale.multiplyScalar((seat?.674:.69)/h)
  // true standing height in metres (heels and hair included), now that everybody gets up
  const tall=new T.Box3().setFromObject(obj,true).getSize(V()).y
  obj.scale.multiplyScalar(({codex:1.77,claude:1.81,gemini:1.71})[key]/tall); obj.updateMatrixWorld(true)
  if(key==='gemini'&&head) addGlasses(obj,head)
  if(key==='gemini'&&topMat) addGeminiSleevesAndTailoring(obj,b,topMat)
  if(key==='claude'&&topMat) addClaudeTailoring(obj,b,topMat)
  const m=measure(obj,b,FACE[key])
  if(key==='gemini')loafers(b,m)
  if(id!==key){
    obj.traverse(o=>{if(o.isMesh&&/top|suit|shirt|blazer/i.test(o.name)){o.material.color?.set(key==='claude'?0x355848:0x6c3743)}})
    head.scale.multiplyScalar(.98)
  }

  for(const side of ['Left','Right']){
    const s=side==='Left'?1:-1
    const aim=(n,k,a)=>point(b[side+n],b[side+k],V(...a))
    if(seat){ aim('UpLeg','Leg',[s*.15,-.1,1]); aim('Leg','Foot',[0,-1,.1]) }
    aim('Arm','ForeArm',[s*.12,-1,seat?.36:.16])
    aim('ForeArm','Hand',seat?[-s*.32,.16,1]:s===1?[.42,.26,.87]:[.52,-.1,.9])
    if(b[side+'HandMiddle1']) aim('Hand','HandMiddle1',seat?[-s*.35,-.07,1]:s===1?[.58,.08,.8]:[.53,.02,1])
    for(const f of ['Index','Middle','Ring','Pinky']) for(let j=1;j<=3;j++) b[side+'Hand'+f+j]?.rotateZ(-s*.21)
  }

  const foreL=b.LeftForeArm, restL=foreL.quaternion.clone()
  if(seat) point(foreL,b.LeftHand,V(-.45,.93,.65).normalize())
  const upL=foreL.quaternion.clone(); foreL.quaternion.copy(restL)

  const foreR=b.RightForeArm, restR=foreR.quaternion.clone()
  if(seat) point(foreR,b.RightHand,V(.42,.82,.68).normalize())
  const upR=foreR.quaternion.clone(); foreR.quaternion.copy(restR)

  const group=new T.Group(); scene.add(group); group.add(obj)
  obj.position.sub(world(b.Hips))
  group.position.set(x,seat?.575:1,z); group.rotation.y=yaw

  cast[id]={obj,group,head,b,faces,m,seatQ:m.bones.map(x=>x.quaternion.clone()),smoothTalk:0,blink:0}
  anchors[id]=V(x,seat?1.53:1.975,z)
}

// Everything built so far is static: candidates for the Cycles light bake
const interiors=suites({scene,box,mat,leather,darkWalnut,brass,warmEmissive,iron})
export const officeOptions=interiors.options
export function chooseOffice(id){
  if(!life)return
  const selected=interiors.apply(id)
  localStorage.setItem('br.office',selected)
  refresh(1000)
  mirror(true)
}
const statics=tagStatic(scene), noBake=new URLSearchParams(location.search).has('bake')
if(noBake) window.__bake=()=>exportBake(scene,statics)

export const ready=Promise.all([
  actor('codex','avaturn',-.75,-1.59,.27,false),
  actor('claude','avatarsdk',-1.05,.32,1.66,true),
  actor('gemini','mpfb',1.05,.32,-1.66,true)
])

if(new URLSearchParams(location.search).has('olcum')) window.__perf={renderer,scene,camera,frame:ms=>render(ms)}
export let life=null
let locked=false, released=-1e9
let focus='main', active='', talk=0, rounding=0, dx=0, dy=0, zoom=0
const cams={
  help:[.08,1.35,-.57,0,1.22,2.16,46],
  main:[0,1.46,2.86,0,1.15,-1.4,44],
  office:[1.14,1.52,3.38,-.99,1.31,-.45,57],
  codex:[.04,1.53,.50,-.27,1.48,-1.57,34],
  claude:[.17,1.4,1.57,-1,1.13,.35,30],
  gemini:[-.17,1.4,1.57,1,1.13,.35,30],
  screen:[.77,1.67,-.22,.77,1.66,-2.53,51]
}
const portrait={codex:[.34,-.17,0],claude:[.10,-.13,-.11],gemini:[-.10,-.13,-.11]} // where the lens aims, from the head
const hold=V(); let framed='', push=0
const look=V(), vel=V(), lookVel=V()
// critically damped move: starts and lands softly, and a slow frame cannot make it jump
function glide(cur,to,v,time,dt){
  const w=2/time,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x)
  for(const a of ['x','y','z']){const c=cur[a]-to[a],q=(v[a]+w*c)*dt;v[a]=(v[a]-w*q)*e;cur[a]=to[a]+(c+q)*e}
}
let audible=true
export function soundEnabled(state){audible=state}
export const walker=walking(camera,ms=>refresh(ms))
export function stand(ctx){
 let spawn
 if(seated){spawn={x:seated.side*1.98,z:seated.z,yaw:seated.yaw};seated.g.visible=true;seated=null;macs.moveUser(null)}
 focus='main';dx=dy=zoom=0;walker.enter(ctx,spawn);grab()
}
export function view(key){if(walker.on){walker.stop();if(locked)document.exitPointerLock(); /* seated again: the toolbar needs a free mouse */ look.set(0,1.15,-1.4);camera.position.set(0,1.46,2.86);camera.fov=44}refresh(2000);focus=key; dx=dy=zoom=0}
export function speak(key,level=0,round=0){if(active!==key||level)refresh(900);active=key; talk=level;rounding=round}

let cinema=false,wide=false,listenerUntil=0
const recordingSources=new Set()
export function userSpeaking(source,on){
 if(on)recordingSources.add(source)
 else if(recordingSources.delete(source)||source==='chat')listenerUntil=performance.now()+1800
 refresh(2100)
}
const tvMatrix=new T.Matrix4(),tvPixels=new T.Matrix4()
function projectTV(frame,width,height,w,h){
 // Map the iframe's four corners onto the 3D panel, including perspective.
 camera.updateMatrixWorld()
 tvPixels.set(2.776/width,0,0,.77-1.388, 0,-1.494/height,0,1.65+.747, 0,0,1,-2.5405, 0,0,0,1)
 tvMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(tvPixels)
 const m=tvMatrix.elements
 const col=i=>[(m[i]+m[i+3])*w/2,(m[i+3]-m[i+1])*h/2,0,m[i+3]]
 const transform='matrix3d('+[...col(0),...col(4),0,0,1,0,...col(12)].join(',')+')'
 if(frame.style.transform!==transform)frame.style.transform=transform
}
export function centerTV(){
 dx=dy=zoom=0
 if(document.pointerLockElement===$('room'))document.exitPointerLock()
 refresh(600)
}
function turnTV(x,y){
 dx=T.MathUtils.clamp(dx+x*.0035,-1.25,1.25)
 dy=T.MathUtils.clamp(dy-y*.003,-.78,.78)
 refresh(450)
}
window.addEventListener('keydown',e=>{
 if(!cinema||walker.on||!wide||$('panel').open||e.ctrlKey||e.metaKey||e.altKey)return
 const move={ArrowLeft:[-26,0],ArrowRight:[26,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[e.code]
 if(move){e.preventDefault();turnTV(...move)}
 if(e.code==='KeyR')centerTV()
})
export function television(on,fromTable=false){
 centerTV();cinema=on;wide=on&&fromTable;tvSurface.material=on?tvWindow:panelMat
 if(on){macs.focus('');view('screen');projection.position.y=0}
 refresh(1600)
}
export function sitAtTV(){television(true,true)}
function place(k,dt=0){
 if(seated&&!walker.on&&(cinema?wide:focus==='main')){
  camera.position.set(seated.x-seated.side*.19,1.405,seated.z)
  if(cinema)camera.rotation.set(dy,Math.atan2(seated.x-seated.side*.19-.77,seated.z+2.5405)-dx,0,'YXZ')
  else camera.rotation.set(T.MathUtils.clamp(dy*.69-.12,-1.48,1.1),seated.yaw-dx*.42,0,'YXZ')
  camera.fov=61+zoom;camera.updateProjectionMatrix();return
 }
 if(walker.on)return
 if(cinema){
  const frame=$('tvFrame'),w=innerWidth,h=innerHeight
  const width=Math.min(w*.94,Math.max(356,(h-(w<700?245:208))*1.858),wide?Math.max(356,w*.46):w*.84)
  const height=width*1.494/2.776,dist=wide?5.38:2.36
  const y=Math.max(0,(h-height)/2-(w<700?18:24))
  camera.position.set(.77,1.65-(h/2-y-height/2)*2.776/width,dist-2.5405)
  camera.rotation.set(wide?dy:0,wide?-dx:0,0,"YXZ")
  camera.fov=T.MathUtils.clamp(2*Math.atan(h*2.776/(2*width*dist))*180/Math.PI+(wide?zoom:0),10,145)
  camera.updateProjectionMatrix()
  const fw=Math.round(width),fh=Math.round(height)
  if(frame.style.width!==fw+'px'||frame.style.height!==fh+'px')Object.assign(frame.style,{width:fw+'px',height:fh+'px'})
  projectTV(frame,fw,fh,w,h)
  return
 }
  if(walker.on){vel.set(0,0,0);lookVel.set(0,0,0);return}
  if(life&&cast[focus]&&life.away(focus)){ // follow someone who has left their place
    const fr=life.frame(focus),q=1-(1-k)**.7
    vel.set(0,0,0); lookVel.set(0,0,0); camera.position.lerp(fr.pos,q); look.lerp(fr.look.add(V(dx*.4,dy*.4,0)),locked?1-(1-k)**5:q); camera.lookAt(look)
    camera.fov+=(44+zoom-camera.fov)*k; camera.updateProjectionMatrix(); return
  }
  const [x,y,z,a,b,d,f]=cams[focus], ratio=innerWidth/innerHeight
  const pf=life&&portrait[focus]; let tx=a,ty=b,tz=d
  if(pf){ // portrait: hold the face on its third whatever the pose, drift in very slowly while they speak
    const h=life.head(focus); if(framed!==focus||k===1)hold.copy(h); else hold.lerp(h,1-Math.exp(-dt*.9))
    tx=hold.x+pf[0]; ty=hold.y+pf[1]; tz=hold.z+pf[2]
  }
  framed=focus; push+=((pf&&active===focus?-2.6:0)-push)*(1-Math.exp(-dt*(pf&&active===focus?.22:1.6)))
  // narrow windows: step back only as far as the room allows, the lens does the rest
  const tall=T.MathUtils.clamp((1.5-ratio)/1.05,0,1), eye=V(x,y,z), aim=V(tx+dx,ty+dy,tz)
  if(focus==='main'){eye.z=Math.min(3.95,z+Math.max(0,1.62/ratio-1)*1.6);eye.y+=.22*tall;aim.y-=.10*tall}
  const down=focus==='main'?T.MathUtils.smoothstep(-dy,.30,1.38):0
  if(down){
   eye.lerp(V(0,1.41,2.23),T.MathUtils.smoothstep(-dy,.30,.98))
   const dir=V(0,0,-1).applyEuler(new T.Euler(Math.max(-1.5,dy*.79),-dx*.32,0,'YXZ'))
   aim.lerp(eye.clone().addScaledVector(dir,4),down)
  }
  if(focus==='screen'){eye.x-=.50*tall;eye.y+=.10*tall;eye.z+=.62*tall;aim.y+=.02*tall}
  if(focus==='codex'){eye.x+=.18*tall;eye.z+=.78*tall;aim.x+=.16*tall}
  // The seated eye must lean with the pitch. A separate lagging spring can put it inside the collar.
  if(k===1||down>0){camera.position.copy(eye);look.copy(aim);vel.set(0,0,0);lookVel.set(0,0,0)}
  else{
    glide(camera.position,eye,vel,.62,dt)
    if(locked){look.lerp(aim,1-(1-k)**5);lookVel.set(0,0,0)} // mouse look must feel immediate
    else glide(look,aim,lookVel,.52,dt)
  }
  camera.lookAt(look)
  camera.fov+=((f+14*down+push+zoom+Math.max(0,1.65-ratio)*(focus==='main'?23:focus==='screen'?40:focus==='codex'?26:20))-camera.fov)*k
  camera.updateProjectionMatrix()
}
function resize(){
  renderer.setPixelRatio(density())
  renderer.setSize(innerWidth,innerHeight,false)
  camera.aspect=innerWidth/innerHeight; place(1)
}
resize(); window.addEventListener('resize',resize)

const can=renderer.domElement
// Game-style mouse look: one click (or standing up) captures the mouse, ESC releases it.

export function grab(){
  if(locked||!can.requestPointerLock||matchMedia('(pointer:coarse)').matches) return
  if(!cinema&&!document.fullscreenElement&&document.documentElement.requestFullscreen){
    try{document.documentElement.requestFullscreen()?.catch?.(()=>{})}catch{}
  }
  try{can.requestPointerLock()?.catch?.(()=>{})}catch{} // refused right after ESC: the next click works
}
document.addEventListener('pointerlockchange',()=>{
  locked=document.pointerLockElement===can
  document.body.classList.toggle('locked',locked)
  if(!locked) released=performance.now()
})

// the ESC that frees the mouse must not also send you back to the chair
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&(locked||performance.now()-released<350)){e.stopImmediatePropagation();document.exitPointerLock()}},true)
document.addEventListener('mousemove',e=>{
  if(!locked) return
  if($('panel').open) return document.exitPointerLock()
  const lim=v=>T.MathUtils.clamp(v,-160,160), mx=lim(e.movementX), my=lim(e.movementY) // driver spikes
  if(cinema&&!walker.on){if(wide)turnTV(mx,my);return}
  if(walker.on){if(!walker.auto) walker.drag(mx*.55,my*.55)}
  else{dx=T.MathUtils.clamp(dx+mx*.008,-6,6); dy=T.MathUtils.clamp(dy-my*.007,-2.2,1.7)}
  refresh(500)
})
const ray=new T.Raycaster()
export function laptopHit(e){
 const rect=can.getBoundingClientRect()
 camera.updateMatrixWorld()
 ray.setFromCamera(locked?new T.Vector2():new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),camera)
 return macs.hit(ray)
}
can.onpointerdown=e=>{
 if(!cinema&&openLaptop){
  const hit=laptopHit(e)
  if(hit||macs.reading){openLaptop(hit);return}
 }
 if(cinema&&!wide&&!walker.on)return
 if(e.pointerType==='mouse')grab()
 else can.setPointerCapture(e.pointerId)
}
can.onpointermove=e=>{
  if(can.hasPointerCapture(e.pointerId)&&e.buttons){
    if(cinema&&!walker.on)return turnTV(-e.movementX,-e.movementY)
    if(walker.on)return walker.drag(e.movementX,e.movementY)
    dx=T.MathUtils.clamp(dx-e.movementX*.004,-2.7,2.7)
    dy=T.MathUtils.clamp(dy+e.movementY*.003,-.8,.85)
  }
}
// Pointer events pass through the canvas to the interactive player. The rest of the room remains draggable.
const outsidePlayer=e=>cinema&&(e.target===document.body||e.target===document.documentElement)
document.addEventListener('pointerdown',e=>{if(outsidePlayer(e))can.onpointerdown(e)})
document.addEventListener('wheel',e=>{if(outsidePlayer(e))can.onwheel(e)},{passive:false})
can.onwheel=e=>{
 e.preventDefault()
 const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1)
 zoom=T.MathUtils.clamp(zoom+delta*.025,-14,16)
 refresh(750)
}

const updateBody=createBody(scene)
let lastDebug=0,then=0,lastShadow=-999

// What a person sees from where they stand: one hidden frame on the same canvas, then back to yours.
export function capture(key){
  const {pos,to,group}=life.eye(key), cam=new T.PerspectiveCamera(58,16/9,.05,70), c=canvas(960,540)
  cam.position.copy(pos); cam.lookAt(to); group.visible=false
  const w=renderer.domElement.width,h=renderer.domElement.height
  cam.aspect=w/h; cam.fov=w/h>1.3?58:80; cam.updateProjectionMatrix(); bossChair.visible=true
  renderCapture(cam)
  const k=Math.max(960/w,540/h); c.getContext('2d').drawImage(renderer.domElement,(960-w*k)/2,(540-h*k)/2,w*k,h*k)
  group.visible=true; render(performance.now())
  return c.toDataURL('image/jpeg',.8)
}
export function captureView(){
  const c=canvas(960,540),w=renderer.domElement.width,h=renderer.domElement.height
  renderCapture(camera)
  const k=Math.max(960/w,540/h); c.getContext('2d').drawImage(renderer.domElement,(960-w*k)/2,(540-h*k)/2,w*k,h*k)
  return c.toDataURL('image/jpeg',.78)
}
function setMorph(face,names,val){
  const dict=face.morphTargetDictionary, arr=face.morphTargetInfluences
  for(const n of names) if(n in dict) arr[dict[n]]=val
}

// P: live FPS counter with the GPU the browser really uses
const gl=renderer.getContext(), gpuExt=gl.getExtension('WEBGL_debug_renderer_info')
const gpu=gpuExt?String(gl.getParameter(gpuExt.UNMASKED_RENDERER_WEBGL)):'?'
const slowGpu=/swiftshader|basic render|llvmpipe|software/i.test(gpu)
let frames=0, since=0
const govern=governor(()=>resize())
window.addEventListener('keydown',e=>{if(e.code==='KeyP'&&!e.repeat&&!$('panel').open&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) $('fps').hidden=!$('fps').hidden})
if(slowGpu){$('fps').hidden=false}
function count(ms){
  frames++
  if(ms-since<500) return
  if(!$('fps').hidden) $('fps').textContent=Math.round(frames*1000/(ms-since))+' FPS · '+renderer.domElement.width+'×'+renderer.domElement.height+' · '+(slowGpu?'Donanım hızlandırma KAPALI: tarayıcı ayarlarından aç':gpu.replace(/^ANGLE \([^,]*, /,'').replace(/ \(0x.*/,''))
  frames=0; since=ms
}

function render(ms){
  count(ms); govern(ms,walker.on||locked)

  // A frame can be stamped before `then` after a slow load; a negative step would make every damped pose explode
  const dt=Math.max(0,Math.min(.08,(ms-then)*.001)); then=ms
  const t=ms*.001, k=1-Math.exp(-dt*4.5)
  if(!macs.look(camera)){
   if(walker.on)walker.tick(dt,audible,zoom);else place(k,Math.min(dt,.034))
  }
  if(!cinema)tvSurface.material=macs.sharing?macs.board:panelMat
  if(cinema&&(walker.on||(seated&&wide))){
   const el=$('tvFrame')
   projectTV(el,parseFloat(el.style.width)||800,parseFloat(el.style.height)||430,innerWidth,innerHeight)
  }
  animateSky(dt,t); steamU.time.value=t%3600
  projection.position.y+=((cinema||macs.sharing||last.title||focus==='screen'?0:2.8)-projection.position.y)*k
  const lit=Math.max(0,1-projection.position.y/1.2)**2
  spill.visible=lit>.01; spillMat.opacity=lit*(.075+.085*night); dayWin.scr.value.setRGB(.55,.68,1).multiplyScalar(lit*(.11+.20*night))

  const bodySeat=seated||{x:0,z:2.47,yaw:0}
  const pose=walker.on?walker.pos:bodySeat
  updateBody({visible:!macs.reading&&(walker.on||(!cinema&&focus==='main')),walking:walker.on,...pose,time:t,dt})
  const near=walker.on&&nearSeat()
  $('nearby').hidden=!near
  if(near)$('nearby').textContent='E · '+(near.side<0?'Sol':'Sağ')+' koltuğa otur'
  if(!$('debug').hidden&&ms-lastDebug>200){
   lastDebug=ms
   $('debug').textContent=['F3  /  '+Math.round(1/dt)+' fps  ·  '+focus,walker.on?'Ayakta':seated?'Yan koltuk':'Başkan', 'x '+pose.x.toFixed(2)+'  z '+pose.z.toFixed(2),...chairs.map(c=>(c.side<0?'Sol':'Sağ')+' '+Math.hypot(c.x-pose.x,c.z-pose.z).toFixed(2)+' m · '+(c===seated?'Sen':c.guest||'boş')),locked?'Fare kilitli':'İmleç açık',Object.keys(cast).length+' ajan · '+(macs.writer?macs.writer+' yazıyor '+macs.taps:'Bekliyor')].join('\n')
  }
  life?.update(dt,t,{active,talk,user:walker.on,typing:macs.tick(t),pass:macs.pass,
    display:cinema||((macs.sharing||last.title||focus==='screen')&&projection.position.y<.15),
    listening:recordingSources.size>0||ms<listenerUntil,
    viewer:seated?V(seated.x,1.405,seated.z):cinema&&wide&&!walker.on?camera.position:null,stage:!walker.on&&cast[focus]?focus:'',lens:camera.position})
  for(const [key,o] of Object.entries(cast)){
    const {faces}=o, u=t+(key==='gemini'?2.3:key==='codex'?1.1:0), talking=active===key
    o.smoothTalk+=((talking?talk:0)-o.smoothTalk)*(1-Math.exp(-dt*(talking&&talk>o.smoothTalk?24:16)))
    const st=o.smoothTalk, blink=o.blink
    const jawScale=key==='gemini'?.72:key==='claude'?1.45:1
    o.rounded=(o.rounded||0)+(rounding-(o.rounded||0))*(1-Math.exp(-dt*13))
    const jawVal=Math.min(.48,st*.39*jawScale)
    const funnelVal=st*o.rounded*.39*jawScale
    const smileVal=.055+.025*Math.sin(u*.6)+st*(1-o.rounded)*.15
    const browVal=.04+.04*Math.max(0,Math.sin(u*.9))+st*.29

    for(const face of faces){
      setMorph(face,['eyeBlinkLeft','eyeBlinkRight'],blink)
      setMorph(face,['jawOpen','mouthOpen','viseme_aa'],jawVal)
      setMorph(face,['mouthFunnel','viseme_O'],funnelVal)
      setMorph(face,['mouthPucker','viseme_U'],funnelVal*.55)
      setMorph(face,['mouthSmileLeft','mouthSmileRight'],smileVal)
      setMorph(face,['browInnerUp','browOuterUpLeft','browOuterUpRight'],browVal)
      setMorph(face,['eyeSquintLeft','eyeSquintRight'],smileVal*.5)
    }

    const v=(life?life.head(key).add(V(0,.25,0)):anchors[key].clone()).project(camera), el=$(key)
    if(el){
      el.style.left='clamp(50px,'+(50+50*v.x)+'%,calc(100% - 50px))'
      el.style.top='calc('+(50-50*v.y)+'% - '+(seats[key]&&!['gemini','claude'].includes(key)?38:0)+'px)'
      el.hidden=walker.on||focus!=='main'||v.z>1||v.z< -1||Math.abs(v.y)>.96||Math.abs(v.x)>.96||dy< -1.1
      el.classList.toggle('dim',innerWidth<700&&!!last.title&&projection.position.y<1.4&&active!==key) // the board is up: names step back on a phone
      el.style.marginTop=key==='codex'&&innerWidth<700?'-34px':'' // narrow screens: keep the three names apart
    }
  }
  bossChair.visible=walker.on||!!seated
  if(ms-lastShadow>100){lastShadow=ms; renderer.shadowMap.needsUpdate=true}
  renderer.render(scene,camera)
  if(macs.reading)macs.events.align?.(camera,macs.slots.get(macs.reading).g.userData.panelMesh)
}

const loadEl=$('loading')
function setLoad(text){
 if(shown||loadEl?.dataset.failed)return
 const status=loadEl?.querySelector('.agent-wave-loader')
 if(!status)return
 status.querySelector('.agent-wave-label').textContent=text
 status.setAttribute('aria-label',text)
}
T.DefaultLoadingManager.onProgress=(_,a,b)=>{if(b>0)setLoad('Toplantı salonu hazırlanıyor… %'+Math.min(95,Math.round(a/b*90)))}

ready.then(async()=>{
 setLoad('Işıklar hazırlanıyor…')
 // ?bake = realtime-only scene, used by the exporter and for A/B comparison
 if(!noBake) await applyBake(scene,statics).catch(e=>console.warn('bake',e))
 interiors.apply(localStorage.getItem('br.office'))
 life=createLife({cast,chairs:seats,camera,scene})
 if(life.getDynamicObstacles)walker.setObstacles(life.getDynamicObstacles)
 if(window.__perf) window.__perf.life=life
 let late=0
 onModelLoaded(()=>{refresh(300);clearTimeout(late);late=setTimeout(()=>shown&&mirror(true),900)})
 ambientClock(a=>{applyAmbient(a);refresh(600)})
 T.DefaultLoadingManager.onLoad=()=>refresh(400)
 setLoad('Grafikler derleniyor…')
 // Limit simultaneous shader links so WebGL leaves time for compositing.
 // The batch only borrows references, preserving parent transforms and lights.
 const batch=new T.Group(), meshes=[]
 scene.traverse(o=>{if(o.isMesh||o.isLine||o.isPoints||o.isSprite)meshes.push(o)})
 const pending=[], batchSize=12
 for(let start=0;start<meshes.length;start+=batchSize){
   batch.children=meshes.slice(start,start+batchSize)
   const first=renderer.info.programs.length
   renderer.compile(batch,camera,scene)
   if(renderer.info.programs.length>first){
     pending.push(...renderer.info.programs.slice(first))
     gl.flush()
   }
   const limit=start+batchSize>=meshes.length ? 0 : 6
   while(pending.length>limit && !gl.isContextLost()){
     if(pending[0].isReady()) pending.shift()
     else await new Promise(resolve=>setTimeout(resolve,12))
   }
 }
 batch.children=[]
 setLoad('Salon hazırlanıyor…')
 await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
 // lower the presentation screen once behind the loading cover: its first draw (texture upload,
 // shader link) used to freeze the opening move of every meeting for a fifth of a second
 projection.position.y=0; projection.updateMatrixWorld(true); renderer.render(scene,camera)
 {const c=cams.codex,cam=camera.clone(); cam.position.set(c[0],c[1],c[2]); cam.lookAt(c[3],c[4],c[5]); cam.updateMatrixWorld(); renderer.render(scene,cam)}
 projection.position.y=2.8; projection.updateMatrixWorld(true)
 render(performance.now())
 refresh=pacer(render,()=>walker.moving||active?60:30)
 document.body.classList.add('loaded')
 refresh(1000); shown=true; setTimeout(()=>mirror(true),600)
}).catch(e=>{console.error(e); window.boardroomFail(e.message)})

