import * as T from 'three'
import {prng,fbm,vnoise,normalCanvas,paintCanvas,tex,clamp,mix,canvas} from './grain.js'

// Lounge: wool rug with a bound edge, a real leather shader for the Poly Haven chair,
// and painted contact shadows for everything that arrives after the light bake.

// Measured from public/models/mid_century_lounge_chair (local metres, floor at y=0):
// five pads on a star base, r=.4783, 72 deg apart from 54 deg, each pad ~34 mm across.
export const FEET=[[.2812,.3868],[-.2810,.3870],[-.4549,-.1477],[-.0001,-.4783],[.4548,-.1479]]
// modern_coffee_table_01: four 90x96 mm legs. brass_vase_01 stands on a r=.088 foot.
export const LEGS=[[.2673,-.5437],[-.2663,-.5442],[.2673,.5442],[-.2663,.5447]]

// Local contact points -> world, through three's R_y (wx = c*lx + s*lz, wz = -s*lx + c*lz).
export function shadeItems(out,x,z,yaw,pts,r,a){
  const c=Math.cos(yaw), s=Math.sin(yaw)
  for(const [lx,lz] of pts) out.push({x:x+c*lx+s*lz,z:z-s*lx+c*lz,r,a})
  return out
}

// ---- wool rug -------------------------------------------------------------
const contourAt=(w,d,rad,seg,i)=>{
  const per=seg+1, c=Math.floor(i/per)%4, k=i%per
  const hw=Math.max(w/2-rad,1e-4), hd=Math.max(d/2-rad,1e-4)
  const cx=c===0||c===3?hw:-hw, cz=c<2?hd:-hd, a=(c+k/seg)*Math.PI/2
  return [cx+Math.cos(a)*rad,cz+Math.sin(a)*rad]
}

// Anthracite wool slab standing on the floor: straight backing below, a 10 mm bevelled
// bound edge on top. UVs are metres on every face, so the weave keeps a constant size.
export function rugGeometry(w,d,top,pile,inset,rad=.05,seg=5){
  const rings=[[.001,0,1],[top-pile,0,1],[top-pile*.45,inset*.45,.80],[top,inset,.74]]
  const n=(seg+1)*4, at=(ins,i)=>contourAt(w-2*ins,d-2*ins,Math.max(rad-ins,1e-4),seg,i)
  const arc=[]; let a=0
  for(let i=0;i<n;i++){const [x0,z0]=at(0,i),[x1,z1]=at(0,(i+1)%n);arc[i]=a;a+=Math.hypot(x1-x0,z1-z0)}
  const pos=[],uv=[],col=[],idx=[]
  for(let i=0;i<n;i++)for(const [y,ins,tint] of rings){
    const [x,z]=at(ins,i)
    pos.push(x,y,z); uv.push(arc[i],y); col.push(tint,tint,tint*1.03)
  }
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    for(let r=0;r<rings.length-1;r++){
      const A=i*rings.length+r, B=A+1, C=j*rings.length+r, D=C+1
      idx.push(A,B,C, B,D,C)     // outward: checked against the ring normal in the test
    }
  }
  const c0=pos.length/3
  pos.push(0,top,0); uv.push(0,top); col.push(1,1,1.03)
  for(let i=0;i<n;i++){
    const [x,z]=at(inset,i), [qx,qz]=at(inset,(i+1)%n)
    pos.push(x,top,z); uv.push(x,z); col.push(1,1,1.03)
    pos.push(qx,top,qz); uv.push(qx,qz); col.push(1,1,1.03)
    idx.push(c0,c0+2+i*2,c0+1+i*2)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  g.setIndex(idx); g.computeVertexNormals()
  return g
}

let wool=null
function woolMaps(){
  const S=256, P=20, rand=prng(5107)                 // 20 px pitch = 7.8 mm per thread
  const blot=fbm(S,S,rand,3,3), fibre=vnoise(S,S,64,64,rand)
  const h=new Float32Array(S*S), rgh=new Float32Array(S*S)
  const col=paintCanvas(S,S,(x,y,p)=>{
    const i=y*S+x, u=(x/P)|0, v=(y/P)|0
    const fx=(x%P)/P, fy=(y%P)/P
    const warp=Math.pow(Math.sin(fx*Math.PI),.75), weft=Math.pow(Math.sin(fy*Math.PI),.75)
    const up=(u+v)%2===0
    const th=(up?warp:weft)*.78+(up?weft:warp)*.22     // which thread lies on top here
    h[i]=.60*th+.26*fibre[i]+.14*blot[i]
    rgh[i]=clamp(.885+.09*(1-th),.86,.995)
    const m=blot[i], l=.90+.20*th+.06*fibre[i]
    p[0]=clamp(mix(43,51,m)*l,0,255); p[1]=clamp(mix(43,49,m)*l,0,255); p[2]=clamp(mix(45,47,m)*l,0,255)
  })
  const rep=10                                          // 0.10 m per tile
  return {diff:tex(col,{rx:rep,ry:rep,aniso:8}),nrm:tex(normalCanvas(h,S,S,2.2),{srgb:false,rx:rep,ry:rep,aniso:8}),
    rgh:tex(paintCanvas(S,S,(x,y,p)=>{const g=rgh[y*S+x]*255;p[0]=p[1]=p[2]=g}),{srgb:false,rx:rep,ry:rep})}
}

export function woolMaterial(){
  if(wool) return wool
  const m=woolMaps()
  return wool=new T.MeshPhysicalMaterial({map:m.diff,normalMap:m.nrm,normalScale:new T.Vector2(.62,.62),
    roughnessMap:m.rgh,roughness:1,metalness:0,sheen:.35,sheenRoughness:.78,
    sheenColor:new T.Color(0x6d6862),vertexColors:true,envMapIntensity:.95})
}

// ---- leather --------------------------------------------------------------
let pore=null
function poreTex(){
  if(pore) return pore
  const S=128, rand=prng(3121), waves=[]
  for(let i=0;i<22;i++){                              // integer frequencies keep the tile seamless
    const sx=rand()<.5?-1:1, sy=rand()<.5?-1:1
    waves.push([sx*(1+(rand()*9|0)),sy*(1+(rand()*9|0)),rand()*6.283,.3+rand()*.7])
  }
  const h=new Float32Array(S*S)
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){
    let s=0,w=0
    for(const [fx,fy,p,a] of waves){s+=a*Math.cos(6.2831853*(fx*x/S+fy*y/S)+p);w+=a}
    h[y*S+x]=1-Math.abs(s/w)                          // ridged: irregular pore cells
  }
  return pore=tex(normalCanvas(h,S,S,2.4),{srgb:false})
}

// The glTF ships ONE material for leather, shell and steel base, so the split happens in the
// shader: metalness out of the ARM map keeps the base as it is, everything else becomes a
// darker aniline leather held inside .40-.62, with fine pores laid over the 1k normal map.
const LEATHER=`{
  float lfMet=smoothstep(.35,.70,metalnessFactor);
  float lfLum=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
  float lfCrease=(1.-smoothstep(.015,.075,lfLum))*(1.-lfMet);
  diffuseColor.rgb*=mix(lfTint,vec3(1.),lfMet)*(1.-.22*lfCrease);
  float lfRough=mix(.40,.62,smoothstep(.25,.72,roughnessFactor))-.06*lfCrease;
  roughnessFactor=mix(lfRough,roughnessFactor,lfMet);
}`
const PORES=`#ifdef USE_NORMALMAP_TANGENTSPACE
{
  vec3 lfP=texture2D(lfPore,vNormalMapUv*lfRep).xyz*2.-1.;
  vec3 lfN=transpose(tbn)*normal;
  lfN.xy+=lfP.xy*lfAmt*(1.-smoothstep(.35,.70,metalnessFactor));
  normal=normalize(tbn*normalize(lfN));
}
#endif`

export function leatherMaterial(src){
  const m=new T.MeshPhysicalMaterial()
  T.MeshStandardMaterial.prototype.copy.call(m,src)
  m.defines={STANDARD:'',PHYSICAL:''}                 // Standard.copy drops the PHYSICAL define
  Object.assign(m,{sheen:.30,sheenRoughness:.72,sheenColor:new T.Color(0x7a4a2c),
    envMapIntensity:.85,normalScale:new T.Vector2(.9,.9)})
  m.onBeforeCompile=s=>{
    s.uniforms.lfPore=poreTex(); s.uniforms.lfRep={value:90}; s.uniforms.lfAmt={value:.5}
    s.uniforms.lfTint={value:new T.Vector3(.50,.33,.27)}   // pulls the tan map to ~#4C2E1E
    s.fragmentShader='uniform sampler2D lfPore;uniform float lfRep,lfAmt;uniform vec3 lfTint;\n'+s.fragmentShader
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+LEATHER)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+PORES)
  }
  m.customProgramCacheKey=()=>'lounge-leather-v1'
  return m
}

// Swap the chair's single glTF material for the leather one once it lands.
export function loungeReady(group){
  group.traverse(o=>{if(o.isMesh&&o.material&&!o.material.isMeshPhysicalMaterial) {o.material=leatherMaterial(o.material); o.material.roughness*=.80; o.material.envMapIntensity=1.35}})
}

// ---- contact shadows ------------------------------------------------------
// One quad, one canvas, one draw call for every lounge prop. It is a raw BufferGeometry,
// NOT a PlaneGeometry: applyBake() hides all transparent depthWrite:false PlaneGeometry
// blobs (the painted shadows the bake replaces), and the chairs/table/vase are late glTF
// props that never receive baked light, so these must survive that sweep.
export function contactShade(parent,{x=0,z=0,y,w,d,items}){
  const cw=1024, ch=Math.max(16,Math.round(cw*d/w))
  const c=canvas(cw,ch), g=c.getContext('2d')
  for(const it of items){
    const px=(it.x-(x-w/2))/w*cw, py=(z+d/2-it.z)/d*ch
    g.save(); g.translate(px,py); g.scale(it.r/w*cw,it.r/d*ch)
    const gr=g.createRadialGradient(0,0,0,0,0,1)
    gr.addColorStop(0,`rgba(0,0,0,${it.a})`)
    gr.addColorStop(.42,`rgba(0,0,0,${it.a*.58})`)
    gr.addColorStop(1,'rgba(0,0,0,0)')
    g.fillStyle=gr; g.beginPath(); g.arc(0,0,1,0,6.2832); g.fill(); g.restore()
  }
  const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; t.anisotropy=4
  const hw=w/2, hd=d/2
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([x-hw,y,z-hd, x+hw,y,z-hd, x+hw,y,z+hd, x-hw,y,z+hd],3))
  geo.setAttribute('uv',new T.Float32BufferAttribute([0,0, 1,0, 1,1, 0,1],2))
  geo.setIndex([0,2,1, 0,3,2])                          // front face up
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}))
  m.position.set(0,0,0); parent.add(m)
  return m
}

// Serged edge of a woven rug: a rounded 8 mm cord with diagonal stitches, plus the thin line of
// shade where the rug meets the floor.
let cordMat=null
export function rugBinding(parent,{w,d,x=0,z=0,top,ground}){
  if(!cordMat){
    cordMat=new T.MeshStandardMaterial({color:0x75624e,roughness:.96,metalness:0})
    cordMat.onBeforeCompile=s=>{
      s.vertexShader='varying vec2 rbU;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrbU=uv;')
      s.fragmentShader='varying vec2 rbU;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  { float rbS=rbU.x/.0042+rbU.y*1.3, rbF=1.-smoothstep(.25,.7,fwidth(rbS));
    diffuseColor.rgb*=mix(.86,.55+.62*pow(abs(sin(rbS*3.14159)),.6),rbF)*mix(.5,1.,smoothstep(0.,.35,min(rbU.y,1.-rbU.y))); }`)
    }
    cordMat.customProgramCacheKey=()=>'rug-cord'
  }
  const R=.045, pts=[], seg=6
  for(const [sx,sz,a0] of [[1,1,0],[-1,1,.5],[-1,-1,1],[1,-1,1.5]])for(let i=0;i<=seg;i++){const a=(a0+.5*i/seg)*Math.PI;pts.push([sx*(w/2-R),sz*(d/2-R),Math.cos(a),Math.sin(a)])}
  pts.push(pts[0])
  const at=(p,o)=>[x+p[0]+p[2]*(R+o),z+p[1]+p[3]*(R+o)]
  // cord
  const K=8, h=.0075, pos=[],uv=[],idx=[]; let run=0
  pts.forEach((p,i)=>{
    if(i){const a=at(p,0),b=at(pts[i-1],0);run+=Math.hypot(a[0]-b[0],a[1]-b[1])}
    for(let k=0;k<=K;k++){const t=k/K*Math.PI*1.15-.15*Math.PI,[X,Z]=at(p,Math.cos(t)*.0065);pos.push(X,top-.0045+Math.sin(t)*h,Z);uv.push(run,k/K)}
  })
  const n=K+1
  for(let i=0;i<pts.length-1;i++)for(let k=0;k<K;k++){const a=i*n+k,b=a+1,c=a+n,e=c+1;idx.push(a,c,b,b,c,e)}
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); g.setIndex(idx); g.computeVertexNormals()
  const cord=new T.Mesh(g,cordMat); cord.receiveShadow=true; cord.userData.rt=true; // thinner than a light-atlas texel
  parent.add(cord)
  // contact shade outside the edge
  const sp=[],sc=[],si=[],off=[[0,.62],[.012,.40],[.035,.15],[.075,0]]
  pts.forEach(p=>off.forEach(([o,a])=>{const [X,Z]=at(p,o);sp.push(X,ground,Z);sc.push(0,0,0,a)}))
  for(let i=0;i<pts.length-1;i++)for(let k=0;k<3;k++){const a=i*4+k;si.push(a,a+4,a+1,a+1,a+4,a+5)}
  const q=new T.BufferGeometry(); q.setAttribute('position',new T.Float32BufferAttribute(sp,3)); q.setAttribute('color',new T.Float32BufferAttribute(sc,4)); q.setIndex(si)
  parent.add(new T.Mesh(q,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide})))
}
