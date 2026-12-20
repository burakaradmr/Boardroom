import * as T from 'three'
import {garden} from './garden.js'
import {library} from './library.js'
import {mirrorGlass} from './mirror.js'
import {downlights} from './hero.js'
import {woolRug,floorMaterial,plasterMaterial,slatPanel,shadowGap,ceilingSlot,mullionMaterial} from './surfaces.js'

export function office({scene,box,put,cyl,mat,iron,brass,wood,coal,warmEmissive,loader}){
 const pi=Math.PI
 const texture=(url,x=1,y=1)=>{
   const t=loader.load(url);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
   t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(x,y);return t
 }
 const oak=floorMaterial()
 const stone=mat(0xd6c7b3,.64,.03,{map:texture('/textures/travertine_tiles.jpg',1.3,1.4)})
 const linen=mat(0xb8ac9a,.9)
 const mullion=mullionMaterial()
 // Thin glazing: IOR 1.52 Fresnel (F0~0.043, rising at grazing). Subtle by day, stronger at night.
 const glass=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.05,metalness:0,ior:1.52,specularIntensity:1,transparent:true,opacity:.05,depthWrite:false,envMapIntensity:1})
 mirrorGlass(glass) // the warm room reflects in it (mirror.js)
 glass.userData.glass=true // room.js darkens/mirrors it at night
 const c=document.createElement('canvas');c.width=c.height=512
 const g=c.getContext('2d')
 const p=g.createImageData(512,512)
 for(let i=0;i<p.data.length;i+=4){
   const n=Math.random()*24+(((i/4|0)%4===0)?-6:0)+((i>>11)%3===0?4:0)
   p.data.set([113+n,101+n,91+n,255],i)
 }
 g.putImageData(p,0,0)
 const weave=new T.CanvasTexture(c);weave.colorSpace=T.SRGBColorSpace;weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(5,6)
 const rug=woolRug(mat(0xeee6dd,.97,0,{map:weave}))
 // A sealed 6.6 m by 7.8 m room. All perimeter details meet at the same inside corners.
 box(6.6,.12,7.8,oak,0,-.06,.66)
 box(6.6,.11,7.8,linen,0,3.255,.66)
 box(6.6,3.2,.14,wood,0,1.6,4.59)
 box(4.87,.012,5.67,coal,0,.007,.56)
 box(4.8,.014,5.60,rug,0,.014,.56)
 for(const s of [-1,1]){
   box(.013,.002,5.42,linen,2.30*s,.021,.56)
   box(4.61,.002,.013,linen,0,.021,.56+s*2.71)
 }
 // Bronze curtain wall, solid stone spandrel and continuous recessed window seat.
 scene.userData.pane=box(6.6,3.2,.023,glass,0,1.6,-3.215)
 for(const [y,h,material] of [[.21,.42,stone],[.431,.04,wood],[.48,.061,iron],[1.02,.025,iron],[3.02,.36,wood],[2.836,.017,warmEmissive],[2.79,.074,iron]]){
   box(6.6,h,.19,material,0,y,-3.145)
 }
 for(let i=-3;i<=3;i++)box(.043,2.41,.106,mullion,i*1.074,1.62,-3.134,.004)
 // Recessed ceiling downlights. Their light exists only in the Cycles bake (zero realtime cost).
 const spots=scene.userData.bakeSpots??=[], cans=[]
 const downlight=(x,z,power)=>{
   cyl(.062,.062,.014,iron,x,3.091,z); cans.push([x,3.0835,z])
   spots.push({pos:[x,3.06,z],power})
 }
 for(const z of [-.75,.35,1.45])for(const s of [-1,1])downlight(s*.62,z,7)
 for(const x of [-2.1,-.7,.7,2.1])downlight(x,3.98,20)
 const plants=garden(scene)
 for(const s of [-1,1]){
   box(.19,3.2,7.8,wood,s*3.31,1.6,.66)
   box(.32,3.2,.82,stone,s*3.13,1.6,-2.82)
   const p1=slatPanel(loader,1.06,3.18); p1.position.set(s*3.055,1.59,-1.88); p1.rotation.y=-s*pi/2; scene.add(p1)
   const p2=slatPanel(loader,1.7,3.18); p2.position.set(s*3.065,1.59,3.72); p2.rotation.y=-s*pi/2; scene.add(p2)
   box(.29,.34,7.78,wood,s*3.08,3.03,.66)
   box(.016,.023,7.72,warmEmissive,s*2.938,2.88,.66)
   box(.32,.12,7.78,coal,s*3.14,.06,.66)
   for(const z of [-2.42,-1.34,2.85]) box(.072,2.85,.024,brass,s*3.025,1.47,z)
   if(s<0){
    library({scene,wood,brass,loader,warmEmissive})
   }else{
    box(.11,2.8,4.17,stone,3.11,1.5,.755)
    for(let i=0;i<7;i++)box(.04,2.73,.025,wood,3.04,1.47,1.74+i*.055)
    box(.52,.65,3.83,wood,2.79,.414,.72,.012)
    box(.57,.043,3.91,coal,2.79,.758,.72)
    for(let i=-2;i<=2;i++)box(.011,.57,.008,brass,2.526,.43,.71+.73*i)
    for(const [z,h] of [[.7,.34],[.91,.22],[-.42,.31]])cyl(.055,.109,h,coal,2.78,.78+h/2,z)
   }
   // Sculpted planters and layered leaves frame the panorama.
   const x=s*2.64,z=-2.18
   plants.planter(x,z)   // matte stoneware pot, rolled rim, foot ring, lumpy soil (ceramic.js)
   for(let j=0;j<6;j++){
     const a=j*2.4, r=j===0?0:.21, h=1.04+(j%3)*.28
     const b=cyl(.009,.018,h-.55,wood,x+r*Math.cos(a)/2,.56+(h-.55)/2,z+r*Math.sin(a)/2)
     b.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(r*Math.cos(a),h-.59,r*Math.sin(a)).normalize())
     plants.cluster(x+r*Math.cos(a),h,z+r*Math.sin(a),.27,.37,.24,x,z)
   }
   const lamp=new T.PointLight(0xffcf8e,.86,3.6,2)
   lamp.position.set(s*2.45,2.61,-2.26);scene.add(lamp)
   for(let i=0;i<6;i++){
    const z=-2.4+i*1.22
    downlight(s*2.45,z,i===5?11:8)
   }
 }
 downlights(scene,cans) // all of them, the side rows included
 plants.grow()
 // Soft floor occlusion around millwork and pots, no extra shadow passes.
 const shadowCanvas=document.createElement('canvas')
 shadowCanvas.width=shadowCanvas.height=96
 const ctx=shadowCanvas.getContext('2d'), grad=ctx.createRadialGradient(48,48,10,48,48,48)
 grad.addColorStop(0,'#100900cc');grad.addColorStop(1,'#10090000')
 ctx.fillStyle=grad;ctx.fillRect(0,0,96,96)
 const contact=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false})
 for(const s of [-1,1])for(const [x,z,w,d] of [[2.64,-2.18,1.23,1.06],[1.12,.38,1.3,1.3],[1.18,-.69,1.28,1.1],[3.04,.56,1.75,7.6]]){
   put(new T.PlaneGeometry(w,d),contact,s*x,.024,z).rotation.x=-pi/2
 }
 // fine acoustic plaster only on the visible ceiling slab; walls keep plain linen
 const ceil=new T.Mesh(new T.BoxGeometry(6.02,.089,6.8),plasterMaterial()); ceil.position.set(0,3.139,.74); ceil.receiveShadow=true; scene.add(ceil)
 for(const s of [-1,1])box(.031,.018,6.81,brass,s*2.21,3.09,.74)
 scene.add(shadowGap())
 scene.add(ceilingSlot(warmEmissive))
}
