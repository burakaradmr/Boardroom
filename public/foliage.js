import * as T from 'three'
import {bakeLight} from './bake.js'
import {prng,fbm,vnoise,normalCanvas,paintCanvas,tex,clamp,smoothstep,mix} from './grain.js'

// Ficus benjamina by the window: ovate leaves cupped across the midrib, hung on branching
// twigs instead of leaf balls. One InstancedMesh carries every leaf of both planters.
const GOLDEN=Math.PI*(3-Math.sqrt(5)), W=.42
const UP=new T.Vector3(0,1,0), X0=new T.Vector3(1,0,0), DOWN=new T.Vector3(0,-1,0)
const V=(x,y,z)=>new T.Vector3(x,y,z)
const width=t=>W*Math.pow(Math.sin(Math.PI*Math.pow(t,.68)),.9)   // ovate, widest at t=.36, drip tip

// Leaf 1 m long along +Y, width along X, upper surface toward +Z. 3x3 quads = 18 tris.
export function leafGeometry(){
  const nu=3, nv=3, pos=[], uv=[], col=[], idx=[]
  for(let i=0;i<=nu;i++){
    const t=i/nu, w=width(t)
    for(let j=0;j<=nv;j++){
      const v=j/nv*2-1, aw=Math.abs(v)
      const z=-.22*Math.pow(t,2.2)-.30*w*v*v+.035*w*(1-aw)+.018*w*aw*aw*aw*Math.sin(3.2*Math.PI*t)
      pos.push(w*v,t,z)
      uv.push(.5+.5*v*(w/W),t)                       // fixed physical scale: the tip samples mid-map
      const e=(1-.16*v*v)*(1+.10*t)
      col.push(e*.97,e,e*.94)
    }
  }
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
    const a=i*(nv+1)+j, b=a+1, c=a+nv+1, d=c+1
    idx.push(a,b,c, b,d,c)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  g.setIndex(idx); g.computeVertexNormals()
  return g
}

let maps=null
function leafMaps(){
  if(maps) return maps
  const S=256, rand=prng(913)
  const blot=fbm(S,S,rand,3,6), grit=vnoise(S,S,52,52,rand)
  const h=new Float32Array(S*S), rgh=new Float32Array(S*S)
  const col=paintCanvas(S,S,(x,y,p)=>{
    const i=y*S+x, u=x/S, t=1-y/S                    // canvas row 0 = leaf tip (texture flipY)
    const half=Math.max(width(t)/W*.5,1e-3), q=clamp(Math.abs(u-.5)/half,0,1)
    const mr=Math.exp(-Math.pow((Math.abs(u-.5))/(.017*(1-.45*t)+1e-4),2))
    let vein=0
    for(let k=0;k<8;k++){
      const d=(t-(.055+.115*k+.155*q))/(.013+.004*k)
      vein=Math.max(vein,Math.exp(-d*d)*(1-smoothstep(.5,1,q)))
    }
    const n=.97+.06*blot[i]+.04*grit[i]
    h[i]=.5+.34*mr+.16*vein+.10*grit[i]-.05*blot[i]
    rgh[i]=clamp(.355+.085*q+.012*blot[i],.35,.45)
    // Neutral blade, paler midrib and veins, darker yellowish rim. The pigment comes from the
    // instance colour, so the per-leaf spread and the inner AO stay exactly as specified.
    const edge=Math.pow(q,1.6)
    let r=mix(242,204,edge), g2=mix(250,214,edge), b=mix(235,184,edge)
    r=mix(r,255,mr); g2=mix(g2,252,mr); b=mix(b,209,mr)
    r=mix(r,248,vein*.7); g2=mix(g2,252,vein*.7); b=mix(b,232,vein*.7)
    p[0]=clamp(r*n,0,255); p[1]=clamp(g2*n,0,255); p[2]=clamp(b*n,0,255)
  })
  return maps={diff:tex(col,{rx:1,ry:1,aniso:8}),
    nrm:tex(normalCanvas(h,S,S,1.9),{srgb:false,aniso:8}),
    rgh:tex(paintCanvas(S,S,(x,y,p)=>{const g=rgh[y*S+x]*255;p[0]=p[1]=p[2]=g}),{srgb:false})}
}

// Cheap backlit glow: the window is behind the planters, and it dies with the day value
// bake.js already publishes (sky.value floors at .10 for the night lamps).
export function leafMaterial(){
  const m=leafMaps()
  const mat=new T.MeshStandardMaterial({map:m.diff,normalMap:m.nrm,normalScale:new T.Vector2(.75,.75),
    roughnessMap:m.rgh,roughness:1,metalness:0,side:T.DoubleSide,vertexColors:true,envMapIntensity:.85})
  mat.onBeforeCompile=s=>{
    s.uniforms.bkSky=bakeLight.sky
    s.fragmentShader='uniform float bkSky;\n'+s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
  // the unshadowed window light bleached the leaves: keep a waxy hint only
  reflectedLight.directSpecular*=.22; reflectedLight.directDiffuse*=.62; reflectedLight.indirectSpecular*=.5;`).replace('#include <opaque_fragment>',`{
  float lfDay=smoothstep(.12,.34,bkSky);
  if(lfDay>0.){
    vec3 lfN=normalize(normal*mat3(viewMatrix));
    vec3 lfV=normalize(vViewPosition*mat3(viewMatrix));
    float lfThin=smoothstep(.28,.62,abs(vMapUv.x-.5)*2.);
    float lfGlow=pow(max(0.,dot(lfV,normalize(vec3(-.16,-.42,1.)+lfN*.45))),3.);
    outgoingLight+=lfDay*lfGlow*(.16+.40*lfThin)*vec3(.30,.42,.10);
  }
}
#include <opaque_fragment>`)
  }
  mat.customProgramCacheKey=()=>'ficus-leaf-v1'
  return mat
}

export function barkMaterial(){
  return new T.MeshStandardMaterial({color:0x4a3d31,roughness:.86,metalness:0})
}

// Tapered four-sided tube segments appended straight into one non-indexed buffer:
// every twig of both planters ends up in a single baked mesh.
export function twigBuilder(){
  const pos=[], nor=[]
  const u=new T.Vector3(), v=new T.Vector3(), d=new T.Vector3()
  const pa=new T.Vector3(), pb=new T.Vector3(), pc=new T.Vector3(), pd=new T.Vector3()
  const n0=new T.Vector3(), n1=new T.Vector3()
  const at=(o,c,s,r)=>[o.x+u.x*c*r+v.x*s*r,o.y+u.y*c*r+v.y*s*r,o.z+u.z*c*r+v.z*s*r]
  function seg(a,b,ra,rb){
    d.subVectors(b,a)
    if(d.lengthSq()<1e-10) return
    d.normalize()
    u.crossVectors(Math.abs(d.y)<.9?UP:X0,d).normalize()
    v.crossVectors(d,u)
    for(let i=0;i<4;i++){
      const a0=.4+i*Math.PI/2, a1=a0+Math.PI/2
      const c0=Math.cos(a0), s0=Math.sin(a0), c1=Math.cos(a1), s1=Math.sin(a1)
      pa.fromArray(at(a,c0,s0,ra)); pb.fromArray(at(a,c1,s1,ra))
      pc.fromArray(at(b,c1,s1,rb)); pd.fromArray(at(b,c0,s0,rb))
      n0.copy(u).multiplyScalar(c0).addScaledVector(v,s0)
      n1.copy(u).multiplyScalar(c1).addScaledVector(v,s1)
      for(const [p,n] of [[pa,n0],[pb,n1],[pc,n1],[pa,n0],[pc,n1],[pd,n0]]){pos.push(p.x,p.y,p.z);nor.push(n.x,n.y,n.z)}
    }
  }
  function geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
    g.computeBoundingSphere()
    return g
  }
  return {seg,geometry,count:()=>pos.length/3}
}

// Grow one foliage mass: four primaries fan out of the inner face, sub-branch twice,
// leaves sit on the terminals in golden-angle phyllotaxy. put(pos,quat,width,len,colour).
export function canopy(c,tw,rand,put){
  const inw=V(c.ax-c.x,0,c.az-c.z)
  if(inw.lengthSq()<1e-6) inw.set(0,0,-1)
  inw.normalize()
  const base=V(c.x+inw.x*c.rx*.72,c.y-c.ry*.92,c.z+inw.z*c.rz*.72), terms=[]
  const ortho=d=>new T.Vector3().crossVectors(Math.abs(d.y)<.9?UP:X0,d).normalize()
  function branch(p,d,len,rad,depth){
    const ax=ortho(d), step=len/3
    for(let i=0;i<3;i++){
      const q=p.clone().addScaledVector(d,step)
      tw.seg(p,q,rad,rad*.7)
      if(depth===0) terms.push({a:p.clone(),b:q.clone(),d:d.clone()})
      p=q
      if(i<2){ d=d.clone().applyAxisAngle(ax,(rand()-.5)*.55); d.y-=.055; d.normalize() }
    }
    if(depth>0){
      const n=2+(rand()<.4?1:0)
      for(let k=0;k<n;k++){
        const nd=d.clone().applyAxisAngle(ax,(k-(n-1)/2)*.68+(rand()-.5)*.4)
        nd.applyAxisAngle(ortho(nd),(rand()-.5)*.8); nd.y+=.18
        branch(p.clone(),nd.normalize(),len*.58,rad*.6,depth-1)
      }
    }
  }
  for(let i=0;i<4;i++){
    const a=i*1.72+rand()*.8
    const d=V(Math.cos(a),0,Math.sin(a)).addScaledVector(inw,-1.15)
    d.y=.45+rand()*.6
    branch(base.clone(),d.normalize(),c.ry*.72,.0115,2)
  }
  const old=new T.Color(0x2c4424), young=new T.Color(0x3f5d30), col=new T.Color()
  const mtx=new T.Matrix4(), q=new T.Quaternion()
  const e1=new T.Vector3(), e2=new T.Vector3(), radial=new T.Vector3(), dir=new T.Vector3()
  const up=new T.Vector3(), X=new T.Vector3(), p=new T.Vector3()
  const step=c.count/Math.max(1,terms.length)
  for(let i=0;i<terms.length;i++){
    const t=terms[i], k0=Math.floor(i*step), k1=Math.floor((i+1)*step), n=Math.max(1,k1-k0), ph=rand()*6.283
    e1.copy(ortho(t.d)); e2.crossVectors(t.d,e1)
    for(let k=k0;k<k1;k++){
      const f=(k-k0+.5)/n
      p.copy(t.a).lerp(t.b,f)
      const ang=k*GOLDEN+ph
      radial.copy(e1).multiplyScalar(Math.cos(ang)).addScaledVector(e2,Math.sin(ang))
      dir.copy(radial).multiplyScalar(.9).addScaledVector(t.d,.4).addScaledVector(DOWN,.42+.20*rand()).normalize()
      up.copy(UP).addScaledVector(radial,.4*Math.sin(ang*1.7))
      up.addScaledVector(dir,-up.dot(dir))
      if(up.lengthSq()<1e-8) up.copy(UP).addScaledVector(dir,-dir.y)
      up.normalize(); X.crossVectors(dir,up)
      mtx.makeBasis(X,dir,up); q.setFromRotationMatrix(mtx)
      p.addScaledVector(radial,.006)
      const rr=Math.hypot((p.x-c.x)/c.rx,(p.y-c.y)/c.ry,(p.z-c.z)/c.rz)
      const young1=smoothstep(.38,1.05,rr), shade=mix(.40,1,smoothstep(.15,1.05,rr))   // inner AO .40
      col.copy(old).lerp(young,young1).multiplyScalar(shade*(.88+.24*rand()))          // +-12 % per leaf
      const s=.052+.030*rand()
      put(p,q,s*(.86+.24*rand()),s,col)
    }
  }
}
