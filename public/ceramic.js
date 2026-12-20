import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {prng,fbm,normalCanvas,paintCanvas,tex,clamp} from './grain.js'

// Matte stoneware planter: lathe profile with a 1.5 cm rolled rim, a slight taper,
// a foot ring that leaves a shadow gap, and dark lumpy soil 4 cm under the rim.
export const RIM=.60, SOIL=RIM-.04, SOIL_R=.235

// Cross-section of the wall, bottom centre -> outside -> over the rim -> inside -> inner floor.
// LatheGeometry turns (dy,-dx) into the normal, so this order gives an outward-facing shell.
const PROFILE=[[0,0],[.172,0],[.177,.017],[.187,.05],[.213,.20],[.237,.40],[.250,.55],[.2555,.580],
  [.2525,.5995],[.2405,.588],[.2375,.556],[.226,.40],[.202,.20],[.177,.05],[.157,.034],[0,.034]]
  .map(([x,y])=>new T.Vector2(x,y))

let potGeo=null, clayMat=null, dirtMat=null
const potGeometry=()=>potGeo||(potGeo=new T.LatheGeometry(PROFILE,44))

// Throwing rings run around the pot (constant lathe v), clay grain and glaze pooling on top.
function clayMaps(){
  const S=256, rand=prng(4211)
  const grain=fbm(S,S,rand,4,20)
  const blot=fbm(S,S,rand,3,3)
  const h=new Float32Array(S*S), rough=new Float32Array(S*S)
  const col=paintCanvas(S,S,(x,y,p)=>{
    const i=y*S+x, v=y/S
    // rings: integer frequency keeps the wrap seamless when the map repeats along the profile
    const ring=.5+.5*Math.sin(v*Math.PI*90), fine=grain[i]
    h[i]=.55*ring*.35+.45*fine+.18*Math.pow(ring,6)
    rough[i]=clamp(.86-.16*Math.pow(ring,3)+.08*(1-fine),.55,.95)
    const b=blot[i], sp=fine>.93?.62:1                      // iron speckle in the glaze
    const l=(.62+.30*b)*sp*(1-.10*(1-ring))
    p[0]=l*132; p[1]=l*122; p[2]=l*108
  })
  return {diff:tex(col,{rx:2,ry:2}),nrm:tex(normalCanvas(h,S,S,1.6),{srgb:false,rx:2,ry:2}),
    rgh:tex(paintCanvas(S,S,(x,y,p)=>{const g=rough[y*S+x]*255;p[0]=p[1]=p[2]=g}),{srgb:false,rx:2,ry:2})}
}

function clay(){
  if(clayMat) return clayMat
  const m=clayMaps()
  return clayMat=new T.MeshPhysicalMaterial({map:m.diff,normalMap:m.nrm,normalScale:new T.Vector2(.45,.45),
    roughnessMap:m.rgh,roughness:1,metalness:0,clearcoat:.05,clearcoatRoughness:.75,envMapIntensity:.9})
}

function dirt(){
  if(dirtMat) return dirtMat
  const S=128, rand=prng(7717)
  const n=fbm(S,S,rand,4,10), g=fbm(S,S,rand,3,26)
  const h=new Float32Array(S*S)
  const col=paintCanvas(S,S,(x,y,p)=>{
    const i=y*S+x
    h[i]=.6*n[i]+.4*g[i]
    const grit=g[i]>.90?2.5:1                                // bits of perlite and bark
    const l=(.30+.42*n[i])*grit
    p[0]=clamp(l*64,0,255); p[1]=clamp(l*52,0,255); p[2]=clamp(l*40,0,255)
  })
  return dirtMat=new T.MeshStandardMaterial({map:tex(col,{rx:3,ry:3}),
    normalMap:tex(normalCanvas(h,S,S,2.4),{srgb:false,rx:5,ry:5}),normalScale:new T.Vector2(.8,.8),
    roughness:.97,metalness:0})
}

// Soil: a shallow dome with half-buried lumps, merged into one mesh so it bakes with the pot.
function soilGeometry(seed){
  const rand=prng(seed), disc=new T.CircleGeometry(SOIL_R,44).rotateX(-Math.PI/2).toNonIndexed()
  const p=disc.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), z=p.getZ(i), r=Math.hypot(x,z)/SOIL_R
    p.setY(i,.014*(1-r*r)+.004*rand())
  }
  disc.computeVertexNormals()
  const parts=[disc]
  for(let i=0;i<46;i++){
    const a=rand()*Math.PI*2, r=.94*Math.sqrt(rand()), s=.008+.016*rand()
    const lump=new T.IcosahedronGeometry(s,0)
    lump.scale(1,.62+rand()*.5,1)
    lump.rotateY(rand()*6.283).rotateZ((rand()-.5)*.7)
    lump.translate(Math.cos(a)*r*SOIL_R,s*.30+.012*(1-r),Math.sin(a)*r*SOIL_R)
    parts.push(lump)
  }
  return mergeGeometries(parts)
}

// One planter at (x,z): pot + soil, both static, both take baked light.
export function planter(scene,x,z){
  const pot=new T.Mesh(potGeometry(),clay())
  pot.position.set(x,0,z); pot.castShadow=pot.receiveShadow=true; scene.add(pot)
  const seed=Math.abs(Math.round(1000+x*137+z*911))||1
  const soil=new T.Mesh(soilGeometry(seed),dirt())
  soil.position.set(x,SOIL,z); soil.castShadow=soil.receiveShadow=true; scene.add(soil)
  return {soil:SOIL,r:SOIL_R,rim:RIM}
}
