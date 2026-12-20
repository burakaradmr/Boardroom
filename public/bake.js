import * as T from 'three'

// Cycles-baked lighting for everything that never moves (work/bake/bake.py).
// Two irradiance atlases share one UV set: "lamps" (practicals) and "sky" (window daylight),
// mixed live by the Antalya clock. The realtime sun and all speculars stay dynamic.
export const bakeLight={lamps:{value:1},sky:{value:0},skyTint:{value:new T.Color(1,1,1)},skyMap:{value:null},range:{value:new T.Vector2(1,1)}}
const size=new T.Vector3(), box=new T.Box3()
const loops=g=>(g.index||g.attributes.position).count
const glow=m=>m.emissive&&m.emissiveIntensity>0&&(m.emissive.r+m.emissive.g+m.emissive.b)>.01

// Must run while the scene is still purely procedural (before any model or avatar arrives).
export function tagStatic(scene){
  const list=[]; scene.updateMatrixWorld(true)
  const walk=(o,f)=>{if(o.userData.moves)return;f(o);for(const c of o.children)walk(c,f)}
  walk(scene,o=>{
    if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||Array.isArray(o.material)) return
    const m=o.material
    if(m.isShaderMaterial||m.transparent||m.side===T.BackSide) return
    box.setFromObject(o).getSize(size)
    o.userData.bakeId=list.length
    list.push({mesh:o,loops:loops(o.geometry),recv:!o.userData.rt&&!glow(m)&&!m.isMeshBasicMaterial&&Math.max(size.x,size.y,size.z)>.1})
  })
  for(const r of list) r.key=key(r)   // fingerprint at build time, before anything animates
  return list
}

const key=r=>{const e=r.mesh.matrixWorld.elements;return [r.loops,+r.recv,...[12,13,14].map(i=>Math.round(e[i]*1000)||0)].join(',')}

const patched=new Map()
function bakedMaterial(src,atlas){
  if(patched.has(src)) return patched.get(src)
  const m=src.clone(); m.lightMap=atlas
  const srcPatch=src.onBeforeCompile, srcKey=src.customProgramCacheKey?src.customProgramCacheKey():''
  m.onBeforeCompile=s=>{
    srcPatch&&srcPatch(s) // the source material's own surface detail runs first
    Object.assign(s.uniforms,{bkLamps:bakeLight.lamps,bkSky:bakeLight.sky,bkTint:bakeLight.skyTint,bkSkyMap:bakeLight.skyMap,bkRange:bakeLight.range})
    const begin=T.ShaderChunk.lights_fragment_begin
      // drop the diffuse of unshadowed point lights, keep the shadowed sun, drop rect lights
      .replace('#if ( NUM_DIR_LIGHTS > 0 )','reflectedLight.directDiffuse=vec3(0.);\n#if ( NUM_DIR_LIGHTS > 0 )')
      .replace('#if ( NUM_RECT_AREA_LIGHTS > 0 )','vec3 bkSun=reflectedLight.directDiffuse,bkSpec=reflectedLight.directSpecular;\n#if ( NUM_RECT_AREA_LIGHTS > 0 )')
    s.fragmentShader='uniform float bkLamps,bkSky;uniform vec3 bkTint;uniform sampler2D bkSkyMap;uniform vec2 bkRange;\n'+s.fragmentShader
      .replace('#include <lights_fragment_begin>',begin)
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
  {
    vec3 a=texture2D(lightMap,vLightMapUv).rgb,b=texture2D(bkSkyMap,vLightMapUv).rgb;
    vec3 e=a*a*bkRange.x*bkLamps+b*b*bkRange.y*bkSky*bkTint;
    reflectedLight.directDiffuse=bkSun;
    // the unshadowed window light washed the walnut grey: keep only a hint of its sheen
    reflectedLight.directSpecular=mix(bkSpec,reflectedLight.directSpecular,.22);
    reflectedLight.indirectDiffuse=e*material.diffuseColor;
    // reflections fade where no light arrives: no plastic sheen in corners and under furniture
    float occ=mix(.3,1.,smoothstep(0.,.22,dot(e,vec3(.3,.6,.1))));
    reflectedLight.indirectSpecular*=occ; reflectedLight.directSpecular*=mix(.5,1.,occ);
  }`)
  }
  m.customProgramCacheKey=()=>'baked-v2'+srcKey
  patched.set(src,m); return m
}

export async function applyBake(scene,list){
  const r=await fetch('/bake/manifest.json',{cache:'no-store'}); if(!r.ok) return false
  const man=await r.json(), uv=new Uint16Array(await (await fetch('/bake/uv.bin?v='+man.stamp)).arrayBuffer())
  // A moved or edited piece invalidates the bake: fall back to realtime light, never show wrong shadows.
  const now=list.map(r=>r.key)
  if(now.length!==man.keys.length||now.some((k,i)=>k!==man.keys[i])){
    console.warn('Işık pişirmesi eski: work/bake/bake.sh ile yenile',now.length,man.keys.length,now.map((k,i)=>k===man.keys[i]?0:`${i}: ${k} ≠ ${man.keys[i]}`).filter(Boolean).slice(0,5).join(' | '));return false}
  const tl=new T.TextureLoader(), [lamps,sky]=await Promise.all(['lamps','sky'].map(n=>tl.loadAsync(`/bake/${n}.${man.ext}?v=${man.stamp}`)))
  for(const t of [lamps,sky]){t.channel=1;t.colorSpace=T.NoColorSpace;t.anisotropy=4}
  bakeLight.skyMap.value=sky; bakeLight.range.value.set(man.range.lamps,man.range.sky)
  let at=0
  for(const {mesh,loops:n,recv} of list){
    if(!recv) continue
    const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone()
    g.setAttribute('uv1',new T.BufferAttribute(uv.slice(at*2,(at+n)*2),2,true)); at+=n
    mesh.geometry=g; mesh.material=bakedMaterial(mesh.material,lamps)
  }
  // painted blob shadows are replaced by the real thing
  scene.traverse(o=>{if(o.isMesh&&o.geometry.type==='PlaneGeometry'&&o.material.isMeshBasicMaterial&&o.material.transparent&&!o.material.depthWrite) o.visible=false})
  return true
}

// ---- export side (only with ?bake) --------------------------------------------------
function albedo(m){
  if(m.userData.bakeAlbedo) return m.userData.bakeAlbedo
  const c=(m.color||new T.Color(1,1,1)).clone(), im=m.map?.image
  if(im){
    const k=Object.assign(document.createElement('canvas'),{width:16,height:16}),g=k.getContext('2d')
    g.drawImage(im,0,0,16,16); const d=g.getImageData(0,0,16,16).data, a=new T.Color(0,0,0),t=new T.Color()
    for(let i=0;i<d.length;i+=4) a.add(t.setRGB(d[i]/255,d[i+1]/255,d[i+2]/255,T.SRGBColorSpace))
    c.multiply(a.multiplyScalar(1/256))
  }
  return c.toArray()
}
const b64=a=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)}
export function exportBake(scene,list){
  scene.updateMatrixWorld(true)
  const own=new Set(list.map(r=>r.mesh)), meshes=[]
  const add=(o,recv,k)=>{
    const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld), m=o.material
    if(!g.attributes.normal) g.computeVertexNormals()
    const f=n=>{const a=g.attributes[n],r=new Float32Array(a.count*3);for(let i=0;i<a.count;i++){r[i*3]=a.getX(i);r[i*3+1]=a.getY(i);r[i*3+2]=a.getZ(i)}return b64(r)}
    meshes.push({key:k,recv,pos:f('position'),nor:f('normal'),color:albedo(m),metal:m.metalness||0,
      emit:glow(m)?m.emissive.clone().multiplyScalar(m.emissiveIntensity*(o.userData.bakeGain||1)).toArray():null})
  }
  for(const r of list) add(r.mesh,r.recv,r.key)
  // late CC0 models cast shadows and bounce light but keep their own realtime shading
  scene.traverse(o=>{if(o.isMesh&&!own.has(o)&&o.userData.prop) add(o,false,null)})
  const lights=[], p=new T.Vector3(), q=new T.Quaternion()
  scene.traverse(o=>{
    if(!o.isPointLight&&!o.isRectAreaLight) return
    o.getWorldPosition(p); o.getWorldQuaternion(q)
    lights.push({type:o.isPointLight?'point':'rect',pos:p.toArray(),dir:new T.Vector3(0,0,-1).applyQuaternion(q).toArray(),
      color:(o.userData.col||o.color).toArray(),power:o.userData.base??o.intensity,w:o.width,h:o.height,window:!!o.userData.window})
  })
  for(const s of scene.userData.bakeSpots||[]) lights.push({type:'spot',pos:s.pos,up:!!s.up,power:s.power,color:new T.Color(0xffd3a1).toArray(),window:false})
  return {meshes,lights}
}
