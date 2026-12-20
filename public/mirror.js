import * as T from 'three'

// The room seen in its own window. One 512 px cube snapshot of the static room (taken once, and
// again only when the light changes), sampled in the glass with a box-projected mirror ray and
// real thin-glass Fresnel. No per-frame cost beyond one texture read.
const AT=new T.Vector3(0,1.5,.7)
const mir={map:{value:null},gain:{value:0},soft:{value:0},keep:{value:1}}
// by day the bright city drowns the mirror image; water on the pane scatters what is left of it
export const mirrorLook=(night,rain,fog)=>{mir.soft.value=Math.max(1.2*(1-night),3.6*rain,2.4*fog);mir.keep.value=(1-.45*(1-night))*(1-.62*Math.max(rain,fog)*(1-.45*night))}
export function mirrorGlass(m){
  m.onBeforeCompile=s=>{
    s.uniforms.mgMap=mir.map; s.uniforms.mgGain=mir.gain; s.uniforms.mgSoft=mir.soft; s.uniforms.mgKeep=mir.keep
    s.vertexShader='varying vec3 mgW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmgW=(modelMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader='varying vec3 mgW;uniform samplerCube mgMap;uniform float mgGain,mgSoft,mgKeep;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
  vec3 mgV=normalize(mgW-cameraPosition);
  float mgC=abs(mgV.z), mgF=.043+.957*pow(1.-mgC,5.);
  float mgA=2.*mgF/(1.+mgF);                       // both faces of the pane
  vec3 mgR=vec3(mgV.x,mgV.y,abs(mgV.z));
  // every lite sits a fraction of a degree off its neighbour and bows slightly (insulated glass)
  vec2 mgP=vec2(floor(mgW.x/1.074),step(1.02,mgW.y)), mgQ=vec2(fract(mgW.x/1.074)-.5,mgP.y>.5?(mgW.y-1.95)/1.7:(mgW.y-.75)/.5);
  vec2 mgE=(fract(sin(vec2(dot(mgP,vec2(12.99,78.23)),dot(mgP,vec2(39.35,11.14))))*43758.5)-.5)*.034+mgQ*vec2(.016,.012);
  mgR=normalize(mgR+vec3(mgE*abs(mgV.z),0.));
  vec3 mgT=(mix(vec3(-3.05,.02,-3.2),vec3(3.05,3.18,4.42),step(0.,mgR))-mgW)/(mgR+step(abs(mgR),vec3(1e-5))*1e-5);
  vec3 mgL=mgW+mgR*min(mgT.x,min(mgT.y,mgT.z))-vec3(${AT.toArray().map(n=>n.toFixed(3)).join(',')});
  outgoingLight=mix(outgoingLight,textureCube(mgMap,mgL,mgSoft).rgb,step(.001,mgGain))*max(mgGain,1.);
  diffuseColor.a=clamp(mgA*mgKeep,0.,.9);
  #include <opaque_fragment>`)
  }
  m.customProgramCacheKey=()=>'glass-mirror'
  return m
}
let rt=null,cam=null,seen=-9,busy=false,again=null
// hide: people and the glass itself; they move or would mirror themselves
export async function snapMirror(renderer,scene,night,hide,force,done){
  if(busy){again=[renderer,scene,night,hide,true,done];return}
  if(!force&&Math.abs(night-seen)<.06) return
  seen=night; busy=true
  if(!rt){rt=new T.WebGLCubeRenderTarget(512,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});cam=new T.CubeCamera(.05,40,rt);cam.position.copy(AT)}
  // an off-screen target needs its own shader variants: compile them in parallel, never block a frame
  cam.updateMatrixWorld(true)
  renderer.setRenderTarget(rt); const built=renderer.compileAsync(scene,cam.children[0]); renderer.setRenderTarget(null)
  await built
  const was=hide.map(o=>o.visible); hide.forEach(o=>o.visible=false)
  mir.gain.value=0; mir.map.value=null
  cam.update(renderer,scene)
  hide.forEach((o,i)=>o.visible=was[i])
  mir.map.value=rt.texture; mir.gain.value=1+.9*night   // dark city: the eye is adapted to the room
  busy=false; done?.(); if(again){const a=again;again=null;snapMirror(...a)}
}
