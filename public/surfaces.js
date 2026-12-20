import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Surface realism: seeded procedural detail, all shader terms fade with pixel
// footprint (fwidth) so nothing shimmers. Bake-compatible: every material owns
// its onBeforeCompile/customProgramCacheKey; bake.js chains onto it.

const rep=t=>{t.wrapS=t.wrapT=T.RepeatWrapping;return t}
const pi=Math.PI

// shared GLSL helpers (world-position driven, derivative-faded)
const NOISE=`
float sfH(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.23);return fract(p.x*p.y);}
float sfN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sfH(i),sfH(i+vec2(1.,0.)),f.x),mix(sfH(i+vec2(0.,1.)),sfH(i+vec2(1.,1.)),f.x),f.y);}
float sfFade(vec2 p){vec2 w=fwidth(p);return 1.-smoothstep(.22,.65,max(w.x,w.y));}
`
// chain a new pass onto a material's own patch (bake.js clones and re-patches)
function chain(m,key,pass){
  const base=m.onBeforeCompile, bkey=m.customProgramCacheKey?m.customProgramCacheKey():''
  m.onBeforeCompile=s=>{base&&base(s);pass(s)}
  m.customProgramCacheKey=()=>bkey+key
}
const VARY='varying vec3 sfW;'
const VPASS=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+VARY)
  .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nsfW=(modelMatrix*vec4(transformed,1.)).xyz;')}
const FPASS=s=>{s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+VARY+NOISE)}
// rotated walnut sampler: image grain runs vertically, world grain must run along z
const walnutMap=loader=>{const t=rep(loader.load('/american_walnut_veneer_Diffuse.jpg'));t.colorSpace=T.SRGBColorSpace;t.rotation=pi/2;t.center.set(.5,.5);return t}

// ---------------------------------------------------------------- table top
// Book-matched walnut: grain along the 3.14 m length, mirrored leaves meeting
// at x=0 with a hairline joint. Roughness follows the grain (.26-.46), pores
// darken, specular stays coloured: clearcoat only survives at grazing angles.
export function walnutTop(loader){
  const diffuse=walnutMap(loader)
  const normal=rep(loader.load('/american_walnut_veneer_nor_gl.jpg'));normal.rotation=pi/2;normal.center.set(.5,.5)
  const m=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.36,metalness:.015,
    map:diffuse,normalMap:normal,normalScale:new T.Vector2(.22,.22),
    clearcoat:.3,clearcoatRoughness:.34,specularIntensity:.24,envMapIntensity:.3})
  m.userData.bakeAlbedo=[.16,.085,.042]
  chain(m,'|sf-top',s=>{
    VPASS(s);FPASS(s)
    s.fragmentShader=s.fragmentShader
    .replace('#include <map_fragment>',`
  vec2 sfP=vec2(abs(sfW.x)/.82,(sfW.z+1.21)/3.14);
  vec2 sfQ=vec2(sfP.x,sfP.y*.85);
  vec4 sfTex=texture2D(map,sfQ);
  float sfCath=sfN(vec2(sfP.x*4.8,sfP.y*1.4));
  float sfBand=abs(fract(sfP.x*(5.8+2.2*sfCath)+sfN(vec2(sfP.y*2.6,sfP.x*1.8))*.55)-.5);
  float sfGrain=smoothstep(.06,.44,sfBand);
  float sfFine=sfN(vec2(sfP.x*95.,sfP.y*4.5))*.6+sfN(vec2(sfP.x*210.,sfP.y*11.))*.4;
  float sfF=sfFade(vec2(sfP.x*180.,sfP.y*24.));
  // photo carries the natural walnut grain; subtle organic fibers add close-up richness with zero grid artifacts
  diffuseColor.rgb=pow(sfTex.rgb,vec3(1.72))*vec3(1.06,.72,.48)*mix(.92,1.06,sfGrain);
  diffuseColor.rgb*=mix(1.,.90+.16*sfFine,sfF);
  float sfJoint=1.-smoothstep(.001,.0035,abs(sfW.x));
  diffuseColor.rgb*=1.-.78*sfJoint;`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  roughnessFactor=clamp(mix(.40,.46,sfGrain)+(sfFine-.5)*.05*sfF,.36,.52);`)
    .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
  #ifdef USE_CLEARCOAT
  { float sfNV=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    float sfGraz=pow(1.-sfNV,4.);
    material.clearcoat*=mix(.06,1.,sfGraz);
    material.specularColor=mix(material.specularColor,material.specularColor*vec3(1.2,.9,.66),.5); }
  #endif`)
  })
  return m
}

// 5 mm light-catching chamfer around the top plate (one merged strip, one call)
export function tableChamfer(){
  const w=1.64,d=3.14,c=.005,h=.008,pos=[],nor=[],uv=[]
  const edge=(ax,az,bx,bz,nx,nz)=>{
    const L=Math.hypot(bx-ax,bz-az),nl=Math.hypot(nx,nz),NNx=nx/nl,NNz=nz/nl,s=.7071
    const N=[NNx*s,s,NNz*s]
    const A=[ax,.761,az],B=[bx,.761,bz],C=[bx-NNx*c,.761-h,bz-NNz*c],D=[ax-NNx*c,.761-h,az-NNz*c]
    for(const [v,u,vv] of [[A,0,1],[B,L,1],[C,L,0],[A,0,1],[C,L,0],[D,0,0]]){pos.push(...v);nor.push(...N);uv.push(u,vv)}
  }
  const x=w/2,z0=-d/2+.36,z1=d/2+.36
  edge(-x,z1,x,z1,0,1); edge(x,z1,x,z0,1,0); edge(x,z0,-x,z0,0,-1); edge(-x,z0,-x,z1,-1,0)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  return new T.Mesh(g,new T.MeshPhysicalMaterial({color:0x6b4326,roughness:.28,metalness:.02,clearcoat:.5,clearcoatRoughness:.25}))
}

// ---------------------------------------------------------------- floor
// .20 x 2.0 m planks, staggered rows, per-plank tone/roughness/grain offset,
// dark bevel joints. World-position driven; survives the bake clone.
export function floorMaterial(){
  const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.4,metalness:.02})
  m.userData.bakeAlbedo=[.42,.29,.185]
  chain(m,'|sf-floor',s=>{
    VPASS(s);FPASS(s)
    s.fragmentShader=s.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
  float sfRow=floor(sfW.x/.20);
  float sfOff=sfH(vec2(sfRow,7.31))*2.;
  float sfZ=sfW.z+sfOff;
  float sfPlank=floor(sfZ/2.);
  float sfTone=sfH(vec2(sfRow,sfPlank));
  float sfRgh=sfH(vec2(sfPlank,sfRow)+3.7);
  vec2 sfG=vec2(sfW.x*34.+sfTone*40.,sfZ*1.7+sfTone*90.);
  float sfGrain=sfN(sfG)+.5*sfN(sfG*3.1);
  float sfKnot=sfN(vec2(sfRow*3.3,sfPlank*1.7));
  float sfF=sfFade(sfG);
  float sfEx=min(fract(sfW.x/.20),1.-fract(sfW.x/.20))*.20;
  float sfEz=min(fract(sfZ/2.),1.-fract(sfZ/2.))*2.;
  float sfJoint=1.-smoothstep(.0008,.003,min(sfEx,sfEz));
  vec3 sfCol=mix(vec3(.34,.225,.14),vec3(.56,.40,.26),sfTone);
  sfCol*=mix(.86,1.08,clamp(sfGrain*.72,0.,1.)*sfF+(1.-sfF)*.5);
  sfCol*=1.-.14*smoothstep(.72,.95,sfKnot)*sfF;
  sfCol*=1.-.68*sfJoint;
  diffuseColor.rgb=sfCol;`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  roughnessFactor=clamp(mix(.30,.50,sfRgh)+(sfGrain-.75)*.06*sfF,.28,.52);
  roughnessFactor=mix(roughnessFactor,.6,sfJoint);`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  { float sfBx=(fract(sfW.x/.20)<.5?1.:-1.)*(1.-smoothstep(.0008,.006,sfEx));
    float sfBz=(fract(sfZ/2.)<.5?1.:-1.)*(1.-smoothstep(.0008,.006,sfEz));
    normal=normalize(normal+(viewMatrix*vec4(sfBx,0.,sfBz,0.)).xyz*.35); }`)
  })
  return m
}

// ---------------------------------------------------------------- wool rug
// 8 mm looped yarn: relief, shaded valleys, uneven dye lots. Fades before it can alias.
export function woolRug(m){
  chain(m,'|sf-wool',s=>{
    VPASS(s);FPASS(s)
    s.fragmentShader=s.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
  vec2 wrP=sfW.xz/.008; float wrRow=floor(wrP.x);
  vec2 wrC=vec2(fract(wrP.x)-.5,fract(wrP.y*.62+.5*mod(wrRow,2.))-.5);
  float wrF=1.-smoothstep(.18,.55,max(fwidth(wrP.x),fwidth(wrP.y)));
  float wrH=clamp(1.-dot(wrC*vec2(1.9,1.7),wrC*vec2(1.9,1.7)),0.,1.);
  float wrLot=sfN(sfW.xz*1.7)*.6+sfN(sfW.xz*6.3)*.4, wrYarn=sfH(vec2(wrRow,floor(wrP.y*.62+.5*mod(wrRow,2.))));
  diffuseColor.rgb*=mix(1.,.62+.46*wrH,wrF)*(.90+.18*wrLot)*mix(1.,.90+.2*wrYarn,wrF);
  diffuseColor.rgb*=.94+.12*sfN(sfW.xz*vec2(60.,9.));`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  normal=normalize(normal+(viewMatrix*vec4(wrC.x,0.,wrC.y,0.)).xyz*1.1*wrF);`)
  })
  return m
}

// ---------------------------------------------------------------- slat walls
// One standard: 40 mm walnut battens, 15 mm gaps, 25 mm deep, black felt behind.
export function slatPanel(loader,width,height){
  const pitch=.055,n=Math.floor((width+.015)/pitch),geos=[]
  for(let i=0;i<n;i++){
    const g=new T.BoxGeometry(.04,height,.025)
    g.translate(-width/2+pitch*(i+.5),0,.0125)
    geos.push(g)
  }
  const slats=new T.Mesh(mergeGeometries(geos),slatMaterial(loader))
  const felt=new T.Mesh(new T.BoxGeometry(width,height,.006),new T.MeshStandardMaterial({color:0x0a0806,roughness:.97,metalness:0}))
  felt.position.z=-.003
  const grp=new T.Group();grp.add(felt,slats)
  return grp
}
export function slatMaterial(loader){
  const m=new T.MeshStandardMaterial({color:0x7a5233,roughness:.45,metalness:.02,map:walnutMap(loader)})
  chain(m,'|sf-slat',s=>{
    VPASS(s);FPASS(s)
    s.fragmentShader=s.fragmentShader
    .replace('#include <map_fragment>',`
  vec2 sfQ=vec2(sfW.y*.35,sfW.z*1.8);
  vec4 sfTex=texture2D(map,sfQ);
  float sfTone=sfH(floor(vec2(sfW.z/.055,sfW.y*2.)));
  float sfSF=sfFade(vec2(sfW.z*18.,sfW.y*.35));
  diffuseColor.rgb*=sfTex.rgb*2.1*mix(vec3(.97,.93,.88),mix(vec3(.82,.74,.66),vec3(1.12,1.02,.92),sfTone),sfSF);`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  roughnessFactor=clamp(.40+.12*sfH(floor(vec2(sfW.z/.055,3.))),0.,1.);`)
  })
  return m
}

// ---------------------------------------------------------------- ceiling
export function plasterMaterial(){
  const m=new T.MeshStandardMaterial({color:0xcfc8bc,roughness:.9,metalness:0})
  chain(m,'|sf-plaster',s=>{
    VPASS(s);FPASS(s)
    s.fragmentShader=s.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
  vec2 sfP=sfW.xz*9.;
  float sfF=sfFade(sfP);
  float sfN1=sfN(sfP*2.3)+.5*sfN(sfP*7.1);
  diffuseColor.rgb*=1.+(sfN1-.75)*.055*sfF;`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  { float sfE=.02;
    vec2 sfQ=sfW.xz*9.;
    float sfF=sfFade(sfQ);
    float sfHx=sfN((sfQ+vec2(sfE,0.))*2.3)-sfN((sfQ-vec2(sfE,0.))*2.3);
    float sfHz=sfN((sfQ+vec2(0.,sfE))*2.3)-sfN((sfQ-vec2(0.,sfE))*2.3);
    normal=normalize(normal+(viewMatrix*vec4(-sfHx,0.,-sfHz,0.)).xyz*.9*sfF); }`)
  })
  return m
}
// shadow-gap reveal where the ceiling meets the walls
export function shadowGap(){
  const m=new T.MeshStandardMaterial({color:0x0b0a09,roughness:.95})
  const gs=[[6.6,.022,0,-3.19],[6.6,.022,0,4.49],[.022,7.7,-3.29,.65],[.022,7.7,3.29,.65]]
    .map(([w,d,x,z])=>new T.BoxGeometry(w,.02,d).translate(x,3.19,z))
  return new T.Mesh(mergeGeometries(gs),m)
}
// linear diffuser slot at the window side of the ceiling (own emissive clone:
// the shared warmEmissive must keep its uniform intensity for the other props)
export function ceilingSlot(warmEmissive){
  const grp=new T.Group()
  const alu=new T.MeshStandardMaterial({color:0x9ba1a6,roughness:.35,metalness:.85})
  const slot=new T.Mesh(new T.BoxGeometry(5.4,.03,.12),new T.MeshStandardMaterial({color:0x0d0e10,roughness:.8}))
  slot.position.set(0,3.185,-2.72)
  const lips=new T.Mesh(mergeGeometries([new T.BoxGeometry(5.44,.014,.012).translate(0,3.172,-2.786),
    new T.BoxGeometry(5.44,.014,.012).translate(0,3.172,-2.654)]),alu)
  const diff=new T.Mesh(new T.BoxGeometry(5.3,.012,.07),warmEmissive.clone())
  diff.position.set(0,3.178,-2.72)
  lampSync.push(diff.material)
  chain(diff.material,'|sf-slotfall',s=>{
    VPASS(s);FPASS(s)
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  totalEmissiveRadiance*=.25+.75*pow(cos(clamp(sfW.x/2.7,-1.,1.)*1.5708),.7);`)
  })
  grp.add(slot,lips,diff)
  return grp
}
// clones follow the shared practical's day/night intensity (room.js applyAmbient)
export const lampSync=[]
// recessed diffuser for the long lamp: soft falloff to the ends, aluminium lip
export function lampDiffuser(warmEmissive){
  const grp=new T.Group()
  const alu=new T.MeshStandardMaterial({color:0x9ba1a6,roughness:.35,metalness:.85})
  const housing=new T.Mesh(new T.BoxGeometry(.12,.02,2.21),alu)
  housing.position.set(0,2.585,.35)
  const diff=new T.Mesh(new T.BoxGeometry(.08,.018,2.15),warmEmissive.clone())
  diff.position.set(0,2.57,.35)
  lampSync.push(diff.material)
  chain(diff.material,'|sf-lampfall',s=>{
    VPASS(s);FPASS(s)
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  totalEmissiveRadiance*=.30+.70*pow(cos(clamp((sfW.z-.35)/1.1,-1.,1.)*1.5708),.65);`)
  })
  grp.add(housing,diff)
  return grp
}

// ---------------------------------------------------------------- small things
export function glazeMaterial(){
  const m=new T.MeshPhysicalMaterial({color:0x14161a,roughness:.32,metalness:.05,clearcoat:.4,clearcoatRoughness:.3})
  chain(m,'|sf-glaze',s=>{
    VPASS(s);FPASS(s)
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  { float sfRim=smoothstep(.004,.0012,abs(sfW.y-.8605));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.36,.33),sfRim*.8); }`)
  })
  return m
}
export function stoneTopMaterial(){
  const m=new T.MeshPhysicalMaterial({color:0x16171b,roughness:.16,metalness:.1,clearcoat:.7,clearcoatRoughness:.25})
  chain(m,'|sf-stone',s=>{
    VPASS(s);FPASS(s)
    s.fragmentShader=s.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
  vec2 sfP=vec2(sfW.x*.9,sfW.z*2.2);
  float sfF=sfFade(sfP*6.);
  float sfV=sfN(sfP*3.)+.5*sfN(sfP*7.+3.1);
  float sfVein=smoothstep(.60,.72,sfV)*sfF;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.205,.22),sfVein*.5);`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  roughnessFactor=clamp(roughnessFactor+sfVein*.08,0.,1.);`)
  })
  return m
}
export function mullionMaterial(){
  const m=new T.MeshStandardMaterial({color:0x181a1d,roughness:.38,metalness:.7})
  chain(m,'|sf-anod',s=>{
    VPASS(s);FPASS(s)
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  roughnessFactor=clamp(roughnessFactor+(sfN(vec2(sfW.y*40.,sfW.z*40.))-.5)*.06,0.,1.);`)
  })
  return m
}
export function brushedBrass(){
  const m=new T.MeshPhysicalMaterial({color:0xd29754,roughness:.3,metalness:.9,clearcoat:.12,clearcoatRoughness:.3})
  chain(m,'|sf-brass',s=>{
    VPASS(s);FPASS(s)
    s.fragmentShader=s.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
  float sfS=sfN(vec2(sfW.y*220.,sfW.z*6.))*.6+sfN(vec2(sfW.x*220.,sfW.z*6.))*.4;
  float sfSF=sfFade(vec2(sfW.y*55.,sfW.z*1.5));
  diffuseColor.rgb*=mix(1.,.94+.10*sfS,sfSF);`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  roughnessFactor=clamp(mix(.3,.24+.14*sfS,sfSF),.2,.4);`)
  })
  return m
}