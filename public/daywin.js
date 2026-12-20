import * as T from 'three'
import {CAST_COMMON} from './cast.js'

// Window rim/back light + cheap per-person ambient for the avatars (skin/cloth/hair only).
// The baked room already carries real window daylight (bakeLight.sky); this adds the
// directional back light on people that the unshadowed realtime lights cannot give.
// Uniforms are driven by room.js applyAmbient (day/cloud/dusk/night).
export const dayWin={
  rim:{value:0},
  rimCol:{value:new T.Color(.82,.88,1)},
  ambNear:{value:new T.Color(.10,.12,.16)},
  ambDeep:{value:new T.Color(.05,.04,.03)},
  day:{value:1},
  sun:{value:new T.Color(0,0,0)}, // low sun on people: colour * strength
  scr:{value:new T.Color(0,0,0)}, // picture light of the presentation panel
  side:{value:-1},                // -1 sunset (left of the panorama), 1 sunrise (right)
  key:{value:1},                  // soft shoulder on the direct sun: skin must not burn out
  fill:{value:1}                  // how much of the flat room fill is left
}
const WZ=-3.2
// world position from the already-skinned `transformed` (after <skinning_vertex>)
const WP_VERT='varying vec3 vDwPos;\n'
const WP_BODY=`#include <skinning_vertex>
  vDwPos=(modelMatrix*vec4(transformed,1.)).xyz;`

// variant: optional cast.js material descriptor {id,map,rough,normal,light}; one combined
// patch and one program cache key per variant.
export function avatarDay(m,variant){
  const v=variant||m.userData.cast?.v
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{dwRim:dayWin.rim,dwRimCol:dayWin.rimCol,dwAmbNear:dayWin.ambNear,dwAmbDeep:dayWin.ambDeep,dwDay:dayWin.day,dwSun:dayWin.sun,dwFill:dayWin.fill,dwSide:dayWin.side,dwKey:dayWin.key,dwScr:dayWin.scr})
    s.vertexShader=WP_VERT+s.vertexShader.replace('#include <skinning_vertex>',WP_BODY)
    let f='uniform float dwRim,dwDay,dwFill,dwSide,dwKey;uniform vec3 dwScr,dwSun,dwRimCol,dwAmbNear,dwAmbDeep;\nvarying vec3 vDwPos;\n'
    if(v){f+='varying vec3 vCsBind,vCsN,vCsWorld;varying vec2 vCsUv;\n'+CAST_COMMON
      s.vertexShader='varying vec3 vCsBind,vCsN,vCsWorld;varying vec2 vCsUv;\n'+s.vertexShader.replace('#include <skinning_vertex>',`#include <skinning_vertex>
  vCsBind=position;vCsN=normal;vCsUv=uv;
  vCsWorld=(modelMatrix*vec4(transformed,1.)).xyz;`)}
    s.fragmentShader=f+s.fragmentShader
    if(v?.map) s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+v.map)
    if(v?.rough) s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+v.rough)
    if(v?.normal) s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+v.normal)
    s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
  {
    reflectedLight.directDiffuse*=dwKey;
    // normal/geometryViewDir are view-space: bring the world window direction into view space
    vec3 dwToW=normalize((viewMatrix*vec4(0.,.3,-1.,0.)).xyz);
    float dwD=max(vDwPos.z-(${WZ}),0.);
    float dwFall=1./(1.+dwD*dwD*.10);
    float dwFace=max(dot(normal,dwToW),0.);
    float dwGraze=pow(1.-abs(dot(normal,geometryViewDir)),2.);
    float dwR=dwRim*dwFall*dwFace*(.25+.75*dwGraze);
    reflectedLight.directDiffuse+=dwR*dwRimCol*material.diffuseColor;
    // specular only at grazing (Fresnel), never a flat glow
    reflectedLight.directSpecular+=dwRim*dwFall*dwFace*dwGraze*dwRimCol*.3;
    // sunset key: wraps a little round the cheek, the far side falls into shade
    vec3 dwS=normalize((viewMatrix*vec4(.64*dwSide,.28,-.72,0.)).xyz);
    float dwK=dot(normal,dwS);
    reflectedLight.directDiffuse+=dwSun*smoothstep(-.35,.95,dwK)*material.diffuseColor*dwFall*1.6;
    reflectedLight.directSpecular+=dwSun*smoothstep(0.,.5,dwK)*dwGraze*.10*dwFall;
    // the panel as a large soft source: light comes from the nearest part of the picture
    vec3 dwP=vec3(clamp(vDwPos.x,-.3,1.8),clamp(vDwPos.y,1.1,2.1),-2.53)-vDwPos; float dwL2=dot(dwP,dwP);
    float dwPn=dot(normal,normalize((viewMatrix*vec4(dwP,0.)).xyz));
    reflectedLight.directDiffuse+=dwScr*smoothstep(-.25,1.,dwPn)*material.diffuseColor/(.35+dwL2);
    reflectedLight.directSpecular+=dwScr*smoothstep(0.,.6,dwPn)*dwGraze*.08/(.35+dwL2);
    float dwNear=1./(1.+dwD*dwD*.12);
    reflectedLight.indirectDiffuse+=mix(dwAmbDeep,dwAmbNear,dwNear)*material.diffuseColor;
${v?.light||''}
  }`)
    if(v){
      // local light adaptation: env + hemisphere fade with distance from the window by day,
      // slightly warm; near lamps at night unchanged
      s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
  {
    float dwAdapt=mix(1.,.4,smoothstep(-3.2,4.5,vDwPos.z))*dwDay;
    float dwKeep=1.-dwDay;
    float dwA=mix(dwKeep,1.,dwAdapt);
    dwA*=dwFill;
    iblIrradiance*=dwA;
    radiance*=dwA;
    irradiance=mix(irradiance,irradiance*dwA*vec3(1.05,.98,.90),dwDay);
  }`)
    }
  }
  m.customProgramCacheKey=()=>'avatar-day-'+(v?.id||'base')
  return m
}