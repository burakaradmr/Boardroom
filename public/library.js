import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// The left wall as real millwork: two open shelf columns, lower cabinets, a shallow
// centre recess holding the framed Brooklyn print, and ~100 books merged into one mesh.
// Nothing here moves, so tagStatic() bakes light into uv1 (books included).

const PI=Math.PI
const rng=seed=>{let a=seed>>>0;return()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

const TITLES=['Architecture','World Atlas','Garden Design','Bridges','Typography','Astronomy','Furniture','Maps of New York','Botany','Music','Ceramics','Rivers','London','Paris','Japan','Coastal Light','Modern Houses','Paper','Drawing','Old Masters','Colour','The Italian Garden','Trees','Flight','Glass','Steel','Concrete','Water','Mountains','Birds','Ocean','New York','Sketchbooks','Walls','Portraits','Interiors','Light','The Hudson','Brooklyn','Letterpress','Printmaking','Stone','Wood','Field Notes','The City','Chess','Opera','Cookery','Wine','Sailing']
const FONTS=['Georgia','Times New Roman','Palatino Linotype','Book Antiqua','Segoe UI','Trebuchet MS','Verdana','Century Gothic','Cambria','Constantia','Arial']
// Cloth and leather only; the last cell is the cream page block.
const CLOTH=['#2c2a27','#3a2320','#5a2b26','#23382c','#243546','#3b3a32','#a98a63','#b7a68b','#d6c9b2','#78716a','#1f2730','#4a3a2c','#6d2b2b','#2b3a3a','#c9bda6','#e8e0cc']
const PAGE=15
const pale=i=>i>=6&&i<=8||i===14||i===15

// Metre-scaled UVs keep one walnut grain scale on every veneered panel.
function uvMetres(g){
 const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv
 for(let i=0;i<p.count;i++){
  const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i))
  if(ax>=ay&&ax>=az)uv.setXY(i,p.getZ(i),p.getY(i))
  else if(ay>=az)uv.setXY(i,p.getX(i),p.getZ(i))
  else uv.setXY(i,p.getX(i),p.getY(i))
 }
 uv.needsUpdate=true;return g
}
const nor=(a,b,c)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(n[0],n[1],n[2])||1;return[n[0]/l,n[1]/l,n[2]/l]}

export function library({scene,wood,brass,loader,warmEmissive}){
 const R=rng(0x1b00c5)
 const XB=-3.210,XF=-2.945,Z0=-1.320,Z1=2.830,TOP=2.870,BOT=.150
 const CYA=.935,CYB=2.811,BRD=[1.347,1.800,2.301],BT=.025
 const COLA=[1.971,2.771],COLB=[-1.263,-.472]
 const REC=[-.385,1.893,.956,2.757]
 const CFX=-3.0775,CD=XF-XB

 const BAYS=[]
 for(const [c0,c1] of [COLA,COLB])for(let i=0;i<4;i++)BAYS.push({
  z0:c0+.019,z1:c1-.019,
  y0:i?BRD[i-1]+BT/2:CYA+BT,
  y1:i<3?BRD[i]-BT/2:CYB-BT,
  col:c0===COLA[0]?0:1,n:BAYS.length})

 const woodParts=[],brassParts=[],ledParts=[]
 const panel=(w,h,d,x,y,z,r)=>{const g=r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d);uvMetres(g);g.translate(x,y,z);woodParts.push(g)}
 const bar=(w,h,d,x,y,z)=>{const g=new T.BoxGeometry(w,h,d);g.translate(x,y,z);brassParts.push(g)}
 const light=(w,h,d,x,y,z)=>{const g=new T.BoxGeometry(w,h,d);g.translate(x,y,z);ledParts.push(g)}
 const merge=list=>mergeGeometries(list.map(g=>g.index?g.toNonIndexed():g))
 const mesh=(g,m,name)=>{const o=new T.Mesh(g,m);o.name=name;o.receiveShadow=true;scene.add(o);return o}
 const out=[]
 // Warm red-brown walnut for the millwork: the shared table walnut is too dark and grey here.
 const mill=wood.clone()
 mill.color.set(0x8a6038);mill.metalness=0;mill.roughness=.42;mill.clearcoat=.15;mill.envMapIntensity=.6
 // deeper grain contrast than the flat veneer photo, plus a slow tone drift from door to door
 mill.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 mlW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmlW=(modelMatrix*vec4(position,1.)).xyz;')
  s.fragmentShader='varying vec3 mlW;\n'+s.fragmentShader.replace('#include <map_fragment>',`vec3 mlT=texture2D(map,vMapUv).rgb;
  float mlG=dot(mlT,vec3(.3,.6,.1));
  diffuseColor.rgb*=pow(mlT,vec3(1.5))*mix(1.75,3.1,smoothstep(.05,.45,mlG));
  diffuseColor.rgb*=.93+.07*sin(mlW.z*5.1+sin(mlW.z*2.3)*2.);`)
 }
 mill.customProgramCacheKey=()=>'mill-grain'

 // ---- carcass ------------------------------------------------------------
 panel(.020,TOP-BOT,Z1-Z0,XB+.010,(BOT+TOP)/2,.755)                 // back panel
 panel(CD,TOP-BOT,.059,CFX,(BOT+TOP)/2,2.8005)                      // end stiles
 panel(CD,TOP-BOT,.057,CFX,(BOT+TOP)/2,-1.2915)
 for(const [c0,c1] of [COLA,COLB])for(const z of [c0+.0095,c1-.0095])
  panel(CD,CYB-CYA,.019,CFX,(CYA+CYB)/2,z)                          // column side panels
 panel(.246,.785,Z1-Z0,-3.087,.5425,.755)                           // lower cabinet body
 panel(.225,.15,Z1-Z0-.08,-3.0975,.075,.755)                        // plinth, recessed 4 cm
 panel(CD,TOP-BOT,.087,CFX,(BOT+TOP)/2,-.4285)                      // centre stiles
 panel(CD,TOP-BOT,.078,CFX,(BOT+TOP)/2,1.932)
 panel(CD,.113,2.278,CFX,2.8135,.754)                               // header over the recess
 panel(CD,.070,2.278,CFX,.921,.754)                                 // rail under the recess
 panel(.280,.054,Z1-Z0,-3.070,2.8425,.755)                          // cornice with a reveal above
 for(const [c0,c1] of [COLA,COLB])for(const [yc,r] of [[CYA+BT/2,0],[BRD[0],1],[BRD[1],1],[BRD[2],1],[CYB-BT/2,0]])
  panel(.245,BT,c1-c0,-3.0675,yc,(c0+c1)/2,r?.0012:0)             // shelf boards, 1 mm bevel
 const SPLIT=[2.808,2.354,1.941,1.317,.744,.158,-.436,-.850,-1.296]
 for(let i=0;i<SPLIT.length-1;i++){
  const z0=SPLIT[i]-.005,z1=SPLIT[i+1]+.005,w=z0-z1
  panel(.019,.717,w,-2.9545,.5275,(z0+z1)/2,.003)                  // doors, 1 cm reveals
  bar(.004,.004,w-.06,-2.943,.866,(z0+z1)/2)                        // brass edge clip
 }
 for(const [c0,c1] of [COLA,COLB])for(const y of BRD)
  bar(.002,.004,c1-c0-.06,-2.944,y,(c0+c1)/2)                       // brass shelf nose

 // ---- centre recess ------------------------------------------------------
 const SN=512,sc=document.createElement('canvas');sc.width=sc.height=SN
 const sg=sc.getContext('2d'),si=sg.createImageData(SN,SN)
 const grid=(n)=>Array.from({length:n*n},()=>R()-.5)
 const g8=grid(8),g24=grid(24),noise=(g,x,y)=>{
  const n=g.length**.5,fx=x/SN*n,fy=y/SN*n,x0=Math.floor(fx),y0=Math.floor(fy)
  const tx=fx-x0,ty=fy-y0,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty)
  const at=(i,j)=>g[(j%n)*n+i%n]
  const a=at(x0,y0)+(at(x0+1,y0)-at(x0,y0))*sx,b=at(x0,y0+1)+(at(x0+1,y0+1)-at(x0,y0+1))*sx
  return a+(b-a)*sy
 }
 for(let y=0;y<SN;y++)for(let x=0;x<SN;x++){
  const m=14*noise(g8,x,y)+7*noise(g24,x,y),n=92+m*.8+(R()-.5)*8
  si.data.set([n,n*.63,n*.35,255],(y*SN+x)*4)
 }
 sg.putImageData(si,0,0)
 const suedeTex=new T.CanvasTexture(sc)
 suedeTex.colorSpace=T.SRGBColorSpace;suedeTex.wrapS=suedeTex.wrapT=T.RepeatWrapping;suedeTex.repeat.set(2,2);suedeTex.anisotropy=4
 const suede=new T.MeshStandardMaterial({map:suedeTex,color:0xffffff,roughness:.96,metalness:0})
 const back=new T.BoxGeometry(.030,REC[3]-REC[2],REC[1]-REC[0])
 uvMetres(back);back.translate(-3.060,(REC[2]+REC[3])/2,(REC[0]+REC[1])/2)
 out.push(mesh(back,suede,'shelf-back'))

 // ---- Brooklyn print: library.png cropped to the photo only --------------
 const ph=loader.load('/library.png')
 ph.colorSpace=T.SRGBColorSpace;ph.anisotropy=8
 const photo=new T.MeshPhysicalMaterial({map:ph,roughness:.56,metalness:0,clearcoat:.8,clearcoatRoughness:.34})
 photo.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  { vec2 phA=(vMapUv-vec2(.27734,.43262))/vec2(.44792,.40625), phM=vec2(1.859,1.121);
    float phT=(1.-phA.y)*phM.y, phS=min(phA.x,1.-phA.x)*phM.x, phB=phA.y*phM.y;
    diffuseColor.rgb*=(1.-.55*exp(-phT/.016))*(1.-.34*exp(-phS/.010))*(1.-.18*exp(-phB/.006));
    diffuseColor.rgb=pow(diffuseColor.rgb,vec3(1.28))*1.13; }`)} // fuller blacks
 photo.customProgramCacheKey=()=>'framed-print'
 const PZ=[-.180,1.679],PY=[1.304,2.425],PX=-3.0235
 const pv=[[PY[0],PZ[1]],[PY[1],PZ[1]],[PY[1],PZ[0]],[PY[0],PZ[0]]]
 const puv=[[426/1536,1-581/1024],[426/1536,1-165/1024],[1114/1536,1-165/1024],[1114/1536,1-581/1024]]
 const pos=[],norA=[],uvA=[]
 for(const i of [0,2,1,0,3,2]){pos.push(PX,pv[i][0],pv[i][1]);norA.push(1,0,0);uvA.push(puv[i][0],puv[i][1])}
 const pgr=new T.BufferGeometry()
 pgr.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 pgr.setAttribute('normal',new T.Float32BufferAttribute(norA,3))
 pgr.setAttribute('uv',new T.Float32BufferAttribute(uvA,2))
 out.push(mesh(pgr,photo,'print'))

 // mat: flat face with a 2.5 mm bevelled opening onto the photo
 const MO=[-.252,1.756,1.230,2.500],xM=-3.0205,xB=-3.0235,bv=.0025
 const mg=[]
 const flat=(a,b,c,d)=>{
  const P=[a,b,c,d].map(v=>[xM,v[0],v[1]])
  let q=P;if(nor(q[0],q[1],q[3])[0]<0)q=[P[0],P[3],P[2],P[1]]
  const n=nor(q[0],q[1],q[3])
  for(const i of [0,1,2,0,2,3])mg.push(...q[i],...n)
 }
 const bevel=(a,b,c,d)=>{
  let q=[a,b,c,d];if(nor(q[0],q[1],q[3])[0]<0)q=[a,d,c,b]
  const n=nor(q[0],q[1],q[3])
  for(const i of [0,1,2,0,2,3])mg.push(...q[i],...n)
 }
 flat([PY[1],MO[0]],[MO[3],MO[0]],[MO[3],MO[1]],[PY[1],MO[1]])
 flat([MO[2],MO[0]],[PY[0],MO[0]],[PY[0],MO[1]],[MO[2],MO[1]])
 flat([PY[0],PZ[1]],[PY[1],PZ[1]],[PY[1],MO[1]],[PY[0],MO[1]])
 flat([PY[0],MO[0]],[PY[1],MO[0]],[PY[1],PZ[0]],[PY[0],PZ[0]])
 bevel([xM,PY[1],PZ[0]],[xM,PY[1],PZ[1]],[xB,PY[1]+bv,PZ[1]+bv],[xB,PY[1]+bv,PZ[0]-bv])
 bevel([xM,PY[0],PZ[1]],[xM,PY[0],PZ[0]],[xB,PY[0]-bv,PZ[0]-bv],[xB,PY[0]-bv,PZ[1]+bv])
 bevel([xM,PY[0],PZ[0]],[xM,PY[1],PZ[0]],[xB,PY[1]+bv,PZ[0]-bv],[xB,PY[0]-bv,PZ[0]-bv])
 bevel([xM,PY[1],PZ[1]],[xM,PY[0],PZ[1]],[xB,PY[0]-bv,PZ[1]+bv],[xB,PY[1]+bv,PZ[1]+bv])
 const matG=new T.BufferGeometry()
 matG.setAttribute('position',new T.Float32BufferAttribute(mg.filter((_,i)=>i%6<3),3))
 matG.setAttribute('normal',new T.Float32BufferAttribute(mg.filter((_,i)=>i%6>=3),3))
 const matM=new T.MeshStandardMaterial({color:0xf0e9db,roughness:.88,metalness:0})
 matM.onBeforeCompile=s=>{ // the deep frame shades the edge of the mat
  s.vertexShader='varying vec2 pmP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npmP=position.zy;')
  s.fragmentShader='varying vec2 pmP;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  diffuseColor.rgb*=(1.-.62*exp(-max(${MO[3].toFixed(3)}-pmP.y,0.)/.020))*(1.-.40*exp(-max(min(pmP.x-(${MO[0].toFixed(3)}),${MO[1].toFixed(3)}-pmP.x),0.)/.012))*(1.-.22*exp(-max(pmP.y-${MO[2].toFixed(3)},0.)/.008));`)}
 matM.customProgramCacheKey=()=>'print-mat'
 out.push(mesh(matG,matM,'print-mat'))

 // brass frame, standing 2 cm off the suede back panel
 const FZ=[-.272,1.776],FY=[1.210,2.520],fw=.027,fc=-3.0115
 bar(fw,fw,FZ[1]-FZ[0],fc,FY[1]-fw/2,(FZ[0]+FZ[1])/2)
 bar(fw,fw,FZ[1]-FZ[0],fc,FY[0]+fw/2,(FZ[0]+FZ[1])/2)
 bar(fw,FY[1]-FY[0]-2*fw,fw,fc,(FY[0]+FY[1])/2,FZ[0]+fw/2)
 bar(fw,FY[1]-FY[0]-2*fw,fw,fc,(FY[0]+FY[1])/2,FZ[1]-fw/2)
 // picture light: brass half shade with an emissive slot inside
 const shade=new T.CylinderGeometry(.021,.021,.92,14,1,true,PI/2,PI)
 shade.rotateX(PI/2);shade.translate(-2.966,2.598,.752)
 brassParts.push(shade)
 for(const z of [.34,1.16]){
  bar(.072,.005,.006,-3.006,2.632,z)
  bar(.006,.030,.006,-2.968,2.617,z)
 }
 // winding sanity: every triangle that faces the room must have geometric normal +X
 const faceX=g=>{const a=g.attributes.position.array;let bad=0,n=0
  for(let i=0;i<a.length;i+=9){
   const ux=a[i+3]-a[i],uy=a[i+4]-a[i+1],uz=a[i+5]-a[i+2],vx=a[i+6]-a[i],vy=a[i+7]-a[i+1],vz=a[i+8]-a[i+2]
   if(uy*vz-uz*vy<=0)bad++
   n++
  }
  return [bad,n]
 }
 const shadeRadial=()=>{const p=shade.attributes.position.array,ix=shade.index.array;let bad=0,n=0,room=0
  for(let i=0;i<ix.length;i+=3){
   const A=ix[i]*3,B=ix[i+1]*3,C=ix[i+2]*3
   const ux=p[B]-p[A],uy=p[B+1]-p[A+1],uz=p[B+2]-p[A+2],vx=p[C]-p[A],vy=p[C+1]-p[A+1],vz=p[C+2]-p[A+2]
   const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz
   const cx=(p[A]+p[B]+p[C])/3,cy=(p[A+1]+p[B+1]+p[C+1])/3
   if(nx*(cx+2.966)+ny*(cy-2.598)<=0)bad++
   if(cx>-2.966&&nx>0)room++
   n++
  }
  return [bad,n,room]
 }
 const [printBad,printFaces]=faceX(pgr),[matBad,matFaces]=faceX(matG),[shadeBad,shadeFaces,shadeRoom]=shadeRadial()
 if(printBad)throw new Error('library: '+printBad+' print triangles face away from the room')
 if(matBad)throw new Error('library: '+matBad+' mat triangles face away from the room')
 if(shadeBad)throw new Error('library: '+shadeBad+' shade triangles wind inwards')
 light(.012,.003,.88,-2.967,2.594,.752)
 // the picture light really falls on the print (Cycles only, no realtime cost)
 for(const z of [.30,.60,.90,1.20])(scene.userData.bakeSpots??=[]).push({pos:[-2.955,2.572,z],power:1.1})
 for(const b of BAYS)light(.018,.005,b.z1-b.z0-.03,-3.181,b.y1-.0065,(b.z0+b.z1)/2)

 // ---- books --------------------------------------------------------------
 const ATL=2048,CH=480,cursor=[0,0,0,0]
 const books=[],cells=[]
 const alloc=(t,h)=>{
  const w=Math.max(12,Math.round(CH*t/h))
  for(let r=0;r<4;r++)if(cursor[r]+w<=ATL){const c={x:cursor[r],y:r*CH,w};cursor[r]+=w;cells.push(c);return c}
  return cells[cells.length-1]||{x:0,y:0,w:CH}
 }
 const plans=n=>[{stack:2,cap:12},{cap:16},{obj:.21,kind:'sculpt',cap:9},{obj:.17,kind:'vase',cap:12},
  {stack:3,cap:12},{obj:.17,kind:'bowl',cap:11},{obj:.185,kind:'stone',cap:9},{obj:.15,kind:'bookend',cap:12}][n]

 const bp=[],bn=[],bu=[]
 let M=null
 const quad=(a,b,c,d,uva,uvb,uvc,uvd)=>{
  const p=[a,b,c,d].map(v=>[M[0]*v[0]+M[4]*v[1]+M[8]*v[2]+M[12],M[1]*v[0]+M[5]*v[1]+M[9]*v[2]+M[13],M[2]*v[0]+M[6]*v[1]+M[10]*v[2]+M[14]])
  const n=nor(p[0],p[1],p[3]),uv=[uva,uvb,uvc,uvd]
  for(const i of [0,1,2,0,2,3]){bp.push(...p[i]);bn.push(...n);bu.push(...uv[i])}
 }
 const faces=(x0,x1,y0,y1,z0,z1,r)=>{
  const u0=r[0],v0=r[1],u1=r[2],v1=r[3]
  const A=[u0,v0],B=[u1,v0],C=[u1,v1],D=[u0,v1]
  quad([x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1],A,B,C,D)
  quad([x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[x0,y0,z0],A,B,C,D)
  quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],A,B,C,D)
  quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],A,B,C,D)
  quad([x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[x0,y1,z1],A,B,C,D)
  quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],A,B,C,D)
 }
 const corners=(h,t,d)=>[[-d/2,0,-t/2],[d/2,0,-t/2],[-d/2,h,-t/2],[d/2,h,-t/2],[-d/2,0,t/2],[d/2,0,t/2],[-d/2,h,t/2],[d/2,h,t/2]]
 const extent=(m,h,t,d)=>{
  const o=[1e9,-1e9,1e9,-1e9,1e9,-1e9]
  for(const v of corners(h,t,d)){
   const x=m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12],y=m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13],z=m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]
   o[0]=Math.min(o[0],x);o[1]=Math.max(o[1],x);o[2]=Math.min(o[2],y);o[3]=Math.max(o[3],y);o[4]=Math.min(o[4],z);o[5]=Math.max(o[5],z)
  }
  return o
 }
 const OBJ=[]
 for(const bay of BAYS){
  const plan=plans(bay.n),r=rng(0x51ed+bay.n*7919),outerHigh=bay.col===0
  let lo=bay.z0+.006,hi=bay.z1-.006
  if(plan.obj){
   if(outerHigh){hi-=plan.obj;OBJ[bay.n]={kind:plan.kind,z:hi+plan.obj/2,y:bay.y0}}
   else{lo+=plan.obj;OBJ[bay.n]={kind:plan.kind,z:lo-plan.obj/2,y:bay.y0}}
  }
  if(plan.stack){if(outerHigh)lo+=.28;else hi-=.28}
  let count=0,z=lo
  while(count<plan.cap&&z<hi-.02){
   const t=.018+r()*.032,h=Math.min(.19+r()*.12,bay.y1-bay.y0-.02),d=.13+r()*.08
   if(z+t>hi-.008)break
   const sx=-2.952-r()*.018,dep=Math.min(d,3.185+sx)
   const at=new T.Matrix4().makeTranslation(sx-dep/2,bay.y0,z+t/2)
   const lean=r()<.07?.09+r()*.05:0
   let m=at,e=extent(at.elements,h,t,dep)
   if(lean){
    const lm=new T.Matrix4().makeTranslation(sx-dep/2,bay.y0,z+t/2).multiply(new T.Matrix4().makeRotationX(lean)).multiply(new T.Matrix4().makeTranslation(0,0,-t/2))
    const le=extent(lm.elements,h,t,dep)
    if(le[5]<=hi&&le[2]>=bay.y0-.0005&&le[3]<=bay.y1&&le[4]>=lo-.0005){m=lm;e=le}
   }
   if(e[5]>hi+.001||e[2]<bay.y0-.001||e[3]>bay.y1+.001||e[4]<lo-.001||e[1]>-2.905)break
   books.push({m,h,t,d:dep,bay})
   z=e[5]+(z>lo+.02?.002+r()*.004:0)
   count++
  }
  let y=bay.y0
  for(let k=0;k<(plan.stack||0);k++){
   const t=.024+r()*.022,h=.20+r()*.055,d=.14+r()*.06
   const zz=(outerHigh?lo-.28:hi)+.006+r()*.012
   const m=new T.Matrix4().makeTranslation(-2.958-d/2+r()*.012,y+t/2,zz).multiply(new T.Matrix4().makeRotationX(PI/2))
   const e=extent(m.elements,h,t,d)
   if(e[5]>bay.z1-.003||e[4]<bay.z0+.002||y+t>bay.y1-.008)break
   books.push({m,h,t,d,bay});y+=t
  }
 }
 for(const bk of books){
  const b=bk.bay,e=extent(bk.m.elements,bk.h,bk.t,bk.d)
  if(e[4]<b.z0-1e-4||e[5]>b.z1+1e-4||e[2]<b.y0-1e-4||e[3]>b.y1+1e-4)throw new Error('library: book outside its bay')
 }
 // atlas: four rows of proportional spine cells, cloth swatches in the last 128 px
 books.forEach((bk,i)=>{bk.cell=alloc(bk.t,bk.h);bk.cloth=Math.min(14,Math.floor(R()*15));bk.title=TITLES[(i*7+3)%TITLES.length];bk.family=FONTS[i%FONTS.length];bk.foil=R();bk.wt=i%3?'400':'700'})
 const cv=document.createElement('canvas');cv.width=cv.height=ATL
 const g=cv.getContext('2d')
 g.fillStyle='#191512';g.fillRect(0,0,ATL,ATL)
 for(let i=0;i<16;i++){
  const x=i*128,y=1920
  g.fillStyle=CLOTH[i];g.fillRect(x,y,128,128)
  g.globalAlpha=.1;g.fillStyle=i===PAGE?'#8d7a58':'#ffffff'
  for(let k=0;k<320;k++)g.fillRect(x+R()*128,y+R()*128,1.6,1)
  if(i===PAGE){g.globalAlpha=.45;g.fillStyle='#9a8a6a'
   for(let k=4;k<128;k+=6)g.fillRect(x,y+k,128,.7)}
  g.globalAlpha=1
 }
 for(const bk of books){
  const x0=bk.cell.x,y0=bk.cell.y,w=bk.cell.w,h=CH
  g.save();g.beginPath();g.rect(x0,y0,w,h);g.clip()
  g.fillStyle=CLOTH[bk.cloth];g.fillRect(x0,y0,w,h)
  const lg=g.createLinearGradient(x0,0,x0+w,0)
  lg.addColorStop(0,'rgba(0,0,0,.45)');lg.addColorStop(.26,'rgba(255,255,255,.05)')
  lg.addColorStop(.5,'rgba(255,255,255,.11)');lg.addColorStop(.74,'rgba(255,255,255,.05)');lg.addColorStop(1,'rgba(0,0,0,.45)')
  g.fillStyle=lg;g.fillRect(x0,y0,w,h)
  g.globalAlpha=.085;g.fillStyle='#000'
  for(let k=0;k<h;k+=3)g.fillRect(x0,y0+k,w,.7)
  g.globalAlpha=1
  const foil=pale(bk.cloth)?(bk.foil<.5?'#191512':'#3a2a1c'):(bk.foil<.7?'#d8b271':bk.foil<.9?'#e9dfc6':'#f0e8d8')
  if(bk.foil<.32){g.globalAlpha=.72;g.fillStyle=foil
   g.fillRect(x0,y0+h*.055,w,2);g.fillRect(x0,y0+h*.074,w,1);g.fillRect(x0,y0+h*.93,w,2)}
  g.globalAlpha=1
  if(w>=14){
   const k=CH/bk.h
   let fs=Math.min(.0125*k,w*.74)
   const font=()=>`${bk.wt} ${fs.toFixed(1)}px "${bk.family}", serif`
   g.font=font()
   const mw=g.measureText(bk.title).width,room=h*.66
   if(mw>room){fs*=room/mw;g.font=font()}
   bk.cap=fs*.72/(CH/bk.h)*1000
   g.translate(x0+w*.5,y0+h*.5);g.rotate(PI/2)
   g.textAlign='center';g.textBaseline='middle'
   g.font=font()
   g.fillStyle='rgba(0,0,0,.5)';g.fillText(bk.title,.8,.8)
   const fg=g.createLinearGradient(0,-fs,0,fs)
   fg.addColorStop(0,foil);fg.addColorStop(.5,pale(bk.cloth)?foil:'#f3e4bb');fg.addColorStop(1,foil)
   g.fillStyle=fg;g.fillText(bk.title,0,0)
  }
  g.restore()
 }
 const atlas=new T.CanvasTexture(cv)
 atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=8
 const EA=1/ATL
 const rect=c=>[c.x/ATL+EA,1-(c.y+CH)/ATL+EA,(c.x+c.w)/ATL-EA,1-c.y/ATL-EA]
 const swatch=i=>[i*128/ATL+EA,EA,(i+1)*128/ATL-EA,1-1920/ATL-EA]
 for(const bk of books){
  const {h,t,d}=bk,rc=Math.min(.0045,t*.24),tc=Math.min(.0026,Math.max(.0018,t*.09))
  const pe=Math.min(.005,d*.05),ins=.003,xf=-d/2,xs=d/2,zt=t/2-rc
  const rS=rect(bk.cell),rC=swatch(bk.cloth),rP=swatch(PAGE)
  M=bk.m.elements
  faces(xf,xs-rc,0,h,t/2-tc,t/2,rC)
  faces(xf,xs-rc,0,h,-t/2,-t/2+tc,rC)
  faces(xf+pe,xs-rc-.002,ins,h-ins,-(t/2-tc),t/2-tc,rP)
  quad([xs,0,-zt],[xs,h,-zt],[xs,h,zt],[xs,0,zt],[rS[2],rS[1]],[rS[2],rS[3]],[rS[0],rS[3]],[rS[0],rS[1]])
  for(const s of [-1,1]){
   let pz=s*zt
   for(const a of [PI/4,PI/2]){
    const cz=s*(zt+rc*Math.sin(a)),cx=xs-rc+rc*Math.cos(a)
    const q=[[xs,h,pz],[cx,h,cz],[cx,0,cz],[xs,0,pz]]
    const n=nor(q[0],q[1],q[3]),hint=[Math.cos(a),0,s*Math.sin(a)]
    const ue=s<0?rS[0]:rS[2],ui=s<0?rS[0]+.06:rS[2]-.06
    const uvT=[[ue,rS[3]],[ui,rS[3]],[ui,rS[1]],[ue,rS[1]]]
    if(n[0]*hint[0]+n[2]*hint[2]<0)quad(q[0],q[3],q[2],q[1],uvT[0],uvT[3],uvT[2],uvT[1])
    else quad(q[0],q[1],q[2],q[3],...uvT)
    pz=cz
   }
  }
 }
 const bg=new T.BufferGeometry()
 bg.setAttribute('position',new T.Float32BufferAttribute(bp,3))
 bg.setAttribute('normal',new T.Float32BufferAttribute(bn,3))
 bg.setAttribute('uv',new T.Float32BufferAttribute(bu,2))
 out.push(mesh(bg,new T.MeshStandardMaterial({map:atlas,roughness:.74,metalness:.02}),'books'))

 // ---- merged millwork, brass and light ----------------------------------
 out.push(mesh(merge(woodParts),mill,'shelf-wood'))
 out.push(mesh(merge(brassParts),brass,'shelf-brass'))
 const led=mesh(merge(ledParts),warmEmissive,'shelf-led');led.userData.bakeGain=7;out.push(led) // thin strips: the bake needs their real lumen output

 // ---- objects ------------------------------------------------------------
 const bronze=new T.MeshStandardMaterial({color:0x6a4a30,roughness:.36,metalness:.8})
 const ceramic=new T.MeshStandardMaterial({color:0x1b1512,roughness:.44,metalness:.08})
 const stoneMap=loader.load('/textures/travertine_tiles.jpg')
 stoneMap.colorSpace=T.SRGBColorSpace;stoneMap.anisotropy=8
 const stoneMat=new T.MeshStandardMaterial({color:0xbcae96,map:stoneMap,roughness:.94,metalness:0})
 const ring=(y,z,rad,tube,tilt)=>new T.TubeGeometry(new T.CatmullRomCurve3(
  Array.from({length:41},(_,i)=>{const a=-PI*.72+i/40*PI*1.44
   return new T.Vector3(-3.05+Math.cos(tilt)*Math.sin(a)*rad,y-Math.cos(a)*rad,z+Math.sin(tilt)*Math.sin(a)*rad)})),40,tube,6,false)
 const rock=(rad,seed)=>{
  const g=new T.IcosahedronGeometry(rad,2),p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   const k=Math.sin(Math.round(x*1e4)*.0131+seed)*Math.sin(Math.round(y*1e4)*.0173+seed*2)*Math.sin(Math.round(z*1e4)*.0119+seed*3)
   const s=1+.26*k
   p.setXYZ(i,x*s*1.16,y*s*.82,z*s)
  }
  g.computeVertexNormals();return g
 }
 for(const o of OBJ){
  if(!o)continue
  const {y,z,kind}=o
  if(kind==='sculpt'){
   const b=new T.BoxGeometry(.11,.012,.11);b.translate(-3.05,y+.006,z)
   out.push(mesh(merge([b,ring(y+.135,z,.088,.0055,PI*.06),ring(y+.148,z,.062,.0045,PI*.5)]),bronze,'sculpture'))
  }else if(kind==='vase'){
   // matt stoneware bottle vase with a slim neck
   const prof=[[0,0],[.034,0],[.040,.004],[.054,.040],[.058,.078],[.050,.116],[.030,.144],[.017,.160],[.0145,.184],[.018,.203],[.0165,.2045],[.012,.186],[.012,.160]].map(([r,yy])=>new T.Vector2(r,yy))
   const sp=new T.SplineCurve(prof.slice(1,10)).getPoints(40)
   const lg=new T.LatheGeometry([prof[0],...sp,...prof.slice(10)],40);lg.translate(-3.03,y,z)
   out.push(mesh(lg,new T.MeshStandardMaterial({color:0xb9ab95,roughness:.92,metalness:0}),'vase'))
  }else if(kind==='bookend'){
   // solid brass quarter-round bookend holding the row, and a small art book lying flat
   const e=z+.075-.0075,s=new T.Shape();s.moveTo(0,0);s.lineTo(.12,0);s.absarc(0,0,.12,0,PI/2);s.lineTo(0,0)
   const q=new T.ExtrudeGeometry(s,{depth:.011,bevelEnabled:true,bevelThickness:.0015,bevelSize:.0015,bevelSegments:2,curveSegments:24});q.translate(-3.10,y+.0015,e-.0055)
   out.push(mesh(q,new T.MeshStandardMaterial({color:0xb98a4e,roughness:.3,metalness:.92}),'bookend'))
  }else if(kind==='bowl'){
   const prof=[[0,.004],[.026,.004],[.03,0],[.078,.026],[.086,.05],[.083,.056],[.074,.052],[.076,.036],[.028,.014],[0,.014]].map(([r,yy])=>new T.Vector2(r,yy))
   const lg=new T.LatheGeometry(prof,44);lg.translate(-3.05,y,z)
   out.push(mesh(lg,ceramic,'bowl'))
  }else{
   const parts=[],rod=a=>{
    const c=new T.CylinderGeometry(.0035,.0035,.072,8);c.translate(0,.036,0)
    c.rotateZ(.2*Math.cos(a));c.rotateX(.2*Math.sin(a));c.translate(-3.06+.022*Math.cos(a),y,z+.022*Math.sin(a))
    parts.push(c)
   }
   const t=new T.TorusGeometry(.052,.0035,6,24);t.rotateX(PI/2);t.translate(-3.06,y+.004,z)
   parts.push(t);rod(0);rod(2.1);rod(4.2)
   out.push(mesh(merge(parts),bronze,'stone-stand'))
   const frag=rock(.058,11);frag.scale(1,.72,1);frag.translate(-3.06,y+.10,z)
   out.push(mesh(frag,stoneMat,'travertine'))
  }
 }

 // ---- verification -------------------------------------------------------
 const bbox=new T.Box3()
 for(const o of out)bbox.expandByObject(o)
 const gap=Math.hypot(Math.max(0,-2.64-bbox.max.x,bbox.min.x+2.64),Math.max(0,-2.18-bbox.max.z,bbox.min.z+2.18))
 let tris=0;for(const o of out)tris+=o.geometry.index?o.geometry.index.count/3:o.geometry.attributes.position.count/3
 const titled=books.filter(b=>b.cap)
 window.__library={books:books.length,meshes:out.length,tris,cells:cells.length,titled:titled.length,printFaces,printBad,matFaces,matBad,shadeFaces,shadeBad,shadeRoom,minCapMM:+Math.min(...titled.map(b=>b.cap)).toFixed(2),atlas:cursor.slice(),
  bbox:[bbox.min.toArray(),bbox.max.toArray()],planterGap:+gap.toFixed(3)}
 if(bbox.max.x>-2.905)throw new Error('library: front face '+bbox.max.x.toFixed(4)+' passes x=-2.905')
 if(bbox.min.x<-3.2105)throw new Error('library: back '+bbox.min.x.toFixed(4)+' behind the wall')
 if(gap<.26)throw new Error('library: planter clash '+gap.toFixed(3))
}