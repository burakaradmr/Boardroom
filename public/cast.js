import * as T from 'three'

// Material variants for the executives: woven cloth, living skin, strand hair, wet eyes.
// Surface detail is procedural in bind space (unskinned `position`): it sticks to the body
// and fades with screen derivatives. avatarDay (daywin.js) applies the combined patch.
// Bind-space landmarks (metres, from the GLB rest poses): eye line and waist per person.
export const FACE={codex:{eye:1.740,z:.035},claude:{eye:1.674,z:.090},gemini:{eye:1.652,z:.132}}

// shared GLSL helpers, prepended once per shader by avatarDay
export const CAST_COMMON=`
float csH(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float csN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(csH(i),csH(i+vec3(1,0,0)),f.x),mix(csH(i+vec3(0,1,0)),csH(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(csH(i+vec3(0,0,1)),csH(i+vec3(1,0,1)),f.x),mix(csH(i+vec3(0,1,1)),csH(i+vec3(1,1,1)),f.x),f.y),f.z);}
float csBand(float d,float c,float w){return 1.-smoothstep(0.,w,abs(d-c));}
// tri-planar height gradient of csN(p*freq+off); fades once the pattern approaches pixel size
vec3 csTri(vec3 p,float freq,vec3 off){
 vec3 w=pow(abs(normalize(vCsN)),vec3(4.));w/=max(w.x+w.y+w.z,1e-4);
 float px=max(length(dFdx(p)),length(dFdy(p)))*freq;
 float fade=1.-smoothstep(.12,.45,px);
 if(fade<=0.)return vec3(0.);
 vec2 e=vec2(.25,0.)/freq;vec3 g=vec3(0.);float h0;
 h0=csN(p*freq+off);g.x+=w.x*(csN((p+e.xyy)*freq+off)-h0);g.y+=w.x*(csN((p+e.yxy)*freq+off)-h0);g.z+=w.x*(csN((p+e.yyx)*freq+off)-h0);
 h0=csN(p*freq+off+vec3(31.7,11.3,7.1));g.x+=w.y*(csN((p+e.xyy)*freq+off+vec3(31.7,11.3,7.1))-h0);g.y+=w.y*(csN((p+e.yxy)*freq+off+vec3(31.7,11.3,7.1))-h0);g.z+=w.y*(csN((p+e.yyx)*freq+off+vec3(31.7,11.3,7.1))-h0);
 h0=csN(p*freq+off+vec3(71.3,23.9,3.7));g.x+=w.z*(csN((p+e.xyy)*freq+off+vec3(71.3,23.9,3.7))-h0);g.y+=w.z*(csN((p+e.yxy)*freq+off+vec3(71.3,23.9,3.7))-h0);g.z+=w.z*(csN((p+e.yyx)*freq+off+vec3(71.3,23.9,3.7))-h0);
 return g*fade/max(e.x,.001);}
vec3 csGrad(vec3 p,float freq,float amp){return (viewMatrix*vec4(csTri(p,freq,vec3(0.))*amp,0.)).xyz;}
// perturb the shading normal by a bind-space height gradient (screen-stable)
void csBump(inout vec3 n,vec3 g){vec3 t=g-n*dot(n,g);float l=length(t);if(l>1e-6)n=normalize(n-t/l*min(l,.45));}
`

// attach the variant descriptor; avatarDay (daywin.js) builds the one combined patch
function prep(m,v){
  m.userData.cast={v}
  m.customProgramCacheKey=()=>'cast-'+v.id
  return m
}

// ---- cloth ---------------------------------------------------------------------------
// kind: knit (2.4 mm rib), jersey (0.9 mm), twill (1.4 mm diagonal), wool (suit weave)
function clothVariant(o){
  const id=o.id||'cloth-'+o.kind
  let weave='',amp=0
  if(o.kind==='knit'){weave=`float rib=sin(vCsBind.y*2618.+1.4*csN(vCsBind*90.));float crs=sin(vCsBind.x*3141.+vCsBind.z*3141.);csWeave=.55*rib*rib+.2*crs*crs;`;amp=.5}
  else if(o.kind==='jersey'){weave=`float jw=sin((vCsBind.x+vCsBind.z)*6981.)*sin(vCsBind.y*5236.);csWeave=.5+.35*jw;`;amp=.3}
  else if(o.kind==='twill'){weave=`float tw=sin((vCsBind.x*2.+vCsBind.y*3.+vCsBind.z)*4488.);csWeave=.5+.4*tw;`;amp=.4}
  else {weave=`float wv=sin(vCsBind.x*5236.)*sin(vCsBind.y*5236.);csWeave=.5+.25*wv;`;amp=.2}
  const map=`
  float csWeave=0.;${weave}
  csWeave=mix(.5,csWeave,1.-smoothstep(.0004,.0011,max(length(dFdx(vCsBind)),length(dFdy(vCsBind))))); // fade before the 1-2.4 mm weave aliases
  float csFold=csN(vCsBind*vec3(7.,2.4,7.))*.65+csN(vCsBind*vec3(16.,5.,16.))*.35;
  float csWear=0.;`+(o.wear||'')+`
  float csBandA=0.;`+(o.bands||'')+`
  float csSeam=0.;`+(o.seam||'')+`
  diffuseColor.rgb*=.93+.09*csWeave;
  diffuseColor.rgb*=.70+.46*csFold;
  diffuseColor.rgb*=1.-.10*csBandA;
  diffuseColor.rgb*=1.-.12*csWear;`+(o.tone||'')
  const rough=`
  roughnessFactor=clamp(roughnessFactor+.05*(csWeave-.5)+.06*(csFold-.5)+.03*csBandA+${o.seamRough||'0.'},.05,.98);`
  const normal=`
  vec3 csG=csGrad(vCsBind,${o.freq||'1400.'},${amp}*.0016);
  csG+=(viewMatrix*vec4(csTri(vCsBind*vec3(1.,.35,1.),9.,vec3(5.1,2.7,9.3))*.15,0.)).xyz;
  csBump(normal,csG);`
  // wool and cotton scatter: no satin streaks along the folds
  const light=`reflectedLight.directSpecular*=.3;reflectedLight.indirectSpecular*=.6;`
  return {id,map,rough,normal,light}
}

const BANDS_TOP=`
  csBandA=max(csBand(vCsBind.y,1.47,.022),max(csBand(length(vCsBind.xz-vec2(.30,.02)),.075,.02),csBand(length(vCsBind.xz-vec2(-.30,.02)),.075,.02)));`
const BANDS_SWEATER=`
  csBandA=max(csBand(vCsBind.y,1.50,.025),max(csBand(vCsBind.y,.945,.03),max(csBand(length(vCsBind.xz-vec2(.55,-.04)),.09,.02),csBand(length(vCsBind.xz-vec2(-.55,-.04)),.09,.02))));`
const WEAR_LEGS=`
  csWear=max(csBand(vCsBind.y,.52,.10),csBand(vCsBind.y,.98,.07));`

export function clothMaterial(src,key,name){
  const bottom=/bottom|pants/.test(name)
  let m,v
  if(key==='codex'){
    m=src // keep the tailored pinstripe map; add real weave on top
    v=clothVariant({id:'cloth-codex',kind:'wool',freq:'2600.',wear:WEAR_LEGS,bands:`csBandA=csBand(vCsBind.y,1.60,.02);`})
    Object.assign(m,{roughness:.88,sheen:.55,sheenRoughness:.62,sheenColor:new T.Color(0x5a5f66),specularIntensity:.35})
  }else if(key==='claude'){
    m=new T.MeshPhysicalMaterial({color:bottom?0x181e2a:0x192438,roughness:bottom?.9:.85,metalness:0,sheen:.58,sheenRoughness:.58,specularIntensity:.28,
      sheenColor:new T.Color(bottom?0x39445a:0x445778)})
    const claudeTailor=bottom?'':`
  { // Midnight-navy wool twill jacket + seamless inner Oxford shirt inside the V-opening (3D collar & 3D lapels are skinned SDF shells in room.js)
    float cF=smoothstep(.005,.055,vCsBind.z);
    float cVW=max(0.,(vCsBind.y-1.225)*.30);
    float cIn=cF*smoothstep(1.220,1.235,vCsBind.y)*(1.-smoothstep(cVW-.004,cVW+.003,abs(vCsBind.x)));
    float cPkt=cF*csBand(vCsBind.y,1.325,.0045)*smoothstep(.065,.072,vCsBind.x)*(1.-smoothstep(.132,.140,vCsBind.x));
    float cPlk=cF*(1.-smoothstep(1.22,1.24,vCsBind.y))*csBand(vCsBind.x,0.,.005);
    float cBtn=cF*(1.-smoothstep(.007,.010,min(length(vec2(vCsBind.x,vCsBind.y-1.20)),length(vec2(vCsBind.x,vCsBind.y-1.11)))));
    float cLapelAO=cF*smoothstep(1.22,1.25,vCsBind.y)*exp(-max(0.,cVW-abs(vCsBind.x))*140.)*cIn;
    float sPlk=cIn*csBand(vCsBind.x,0.,.009);
    float sBtn=cIn*(1.-smoothstep(.0035,.0055,min(length(vec2(vCsBind.x,vCsBind.y-1.41)),min(length(vec2(vCsBind.x,vCsBind.y-1.345)),length(vec2(vCsBind.x,vCsBind.y-1.28))))));
    diffuseColor.rgb*=1.-.28*cPkt;
    diffuseColor.rgb*=1.-.24*cPlk;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.025,.035),cBtn*.9);
    vec3 oxCol=vec3(.78,.82,.87)*(.95+.07*csWeave)*(1.-.06*sPlk)*(1.-.28*cLapelAO);
    oxCol=mix(oxCol,vec3(.62,.66,.72),sBtn*.85);
    diffuseColor.rgb=mix(diffuseColor.rgb,oxCol,cIn);
  }`
    const claudeRough=bottom?'0.':`-0.22*smoothstep(.005,.055,vCsBind.z)*smoothstep(1.220,1.235,vCsBind.y)*(1.-smoothstep(max(0.,(vCsBind.y-1.225)*.30)-.004,max(0.,(vCsBind.y-1.225)*.30)+.003,abs(vCsBind.x)))`
    v=clothVariant({id:bottom?'cloth-claude-bottom':'cloth-claude-top',kind:'twill',freq:bottom?'1800.':'2400.',wear:bottom?WEAR_LEGS:'',bands:bottom?'':BANDS_SWEATER,
      seamRough:claudeRough,tone:claudeTailor})
  }else{
    m=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.84,metalness:0,sheen:.52,sheenRoughness:.58,specularIntensity:.28,
      sheenColor:new T.Color(0x6c6560)})
    const geminiTailor=`
  { // Crisp visible charcoal-taupe herringbone executive blazer + warm-ivory silk blouse V-neck + charcoal trousers
    float gTop=smoothstep(.99,1.035,vCsBind.y);
    float gF=smoothstep(.02,.09,vCsBind.z);
    float gPx=max(length(dFdx(vCsBind)),length(dFdy(vCsBind)))*85.;
    float gCol=abs(fract(vCsBind.x*88.)-.5)*2.;
    float gHb=sin(vCsBind.y*520.+(gCol-.5)*11.5)*.65+sin((vCsBind.x+vCsBind.y)*1100.)*.35;
    gHb=mix(0.,gHb,1.-smoothstep(.18,.65,gPx));
    vec3 gTrouser=vec3(.072,.072,.080)*(.93+.10*csWeave);
    vec3 gBlazer=vec3(.138,.128,.120)*(.82+.32*gHb)*(.78+.36*csFold);
    // subtle elbow fold shading on the skinned long sleeves (|x| around 0.28..0.36)
    float gElbow=csBand(abs(vCsBind.x),.325,.045)*(.5+.5*sin(vCsBind.x*220.+csN(vCsBind*40.)*3.));
    gBlazer*=1.-.10*gElbow;
    // crisp tailored cuff band near the wrist (|x| > 0.415)
    float gCuff=csBand(abs(vCsBind.x),.422,.008);
    gBlazer*=1.-.18*gCuff;
    diffuseColor.rgb=mix(gTrouser,gBlazer,gTop);
    float gVW=max(0.,(vCsBind.y-1.215)*.33);
    float gBlouse=gF*gTop*smoothstep(1.205,1.23,vCsBind.y)*(1.-smoothstep(gVW-.005,gVW+.004,abs(vCsBind.x)))*step(abs(vCsBind.x),.14);
    float gPrincess=gF*gTop*(1.-smoothstep(1.37,1.43,vCsBind.y))*csBand(abs(vCsBind.x),.084,.004);
    float gPlk=gF*gTop*(1.-smoothstep(1.205,1.225,vCsBind.y))*csBand(vCsBind.x,0.,.0045);
    float gHem=csBand(vCsBind.y,1.015,.012);
    diffuseColor.rgb*=1.-.14*gPrincess;
    diffuseColor.rgb*=1.-.22*gPlk;
    diffuseColor.rgb*=1.-.16*gHem;
    vec3 silkCol=vec3(.78,.74,.69)*(.92+.14*csFold);
    diffuseColor.rgb=mix(diffuseColor.rgb,silkCol,gBlouse);
  }`
    const geminiRough=`-.26*smoothstep(.02,.09,vCsBind.z)*smoothstep(1.205,1.23,vCsBind.y)*(1.-smoothstep(max(0.,(vCsBind.y-1.215)*.33)-.005,max(0.,(vCsBind.y-1.215)*.33)+.004,abs(vCsBind.x)))*step(abs(vCsBind.x),.14)`
    v=clothVariant({id:'cloth-gemini-suit',kind:'twill',freq:'1600.',wear:WEAR_LEGS,bands:BANDS_TOP,
      seam:`csSeam=csBand(vCsBind.y,1.015,.014);`,
      seamRough:geminiRough,
      tone:geminiTailor})
  }
  return prep(m,v)
}

// ---- Skinned SDF Shell materials (Claude collar & lapels, Gemini lapels) --------------
export function claudeCollarMaterial(){
  const m=new T.MeshPhysicalMaterial({color:0xdbe2ec,roughness:.66,metalness:0,sheen:.28,sheenRoughness:.62,specularIntensity:.22,
    sheenColor:new T.Color(0xffffff),side:T.DoubleSide,alphaToCoverage:true,alphaTest:.02})
  const tone=`
  { // Bind-space SDF Oxford shirt collar on AvatarHead neck shell (+4 mm): wraps neck cleanly down onto shirt with subpixel AA edges
    float ax=abs(vCsBind.x), y=vCsBind.y, z=vCsBind.z;
    float front=smoothstep(-.01,.045,z);
    float yTop=1.514-.008*front;
    float tipDrop=.024*exp(-pow((ax-.042)/.022,2.))*front;
    float yBot=1.428-tipDrop;
    float vOpen=max(0.,(y-1.456)*.54)*front;
    float dTop=yTop-y;
    float dBot=y-yBot;
    float dV=ax-vOpen;
    float sdf=min(min(dTop,dBot),mix(1.,dV,front));
    float fw=max(fwidth(sdf),.0005);
    float aa=smoothstep(-fw*1.2,fw*1.2,sdf);
    if(aa<.02) discard;
    diffuseColor.a*=aa;
    float edge=smoothstep(0.,max(.0035,fw*2.2),sdf);
    float fold=csBand(y,1.494,.004);
    float stitch=csBand(sdf,.0045,.0014)*smoothstep(.3,.7,sin((ax+y)*700.));
    diffuseColor.rgb*=(.74+.26*edge)*(1.-.10*fold)*(1.-.06*stitch);
  }`
  const v=clothVariant({id:'cloth-claude-collar',kind:'jersey',freq:'3200.',tone})
  return prep(m,v)
}

export function claudeLapelMaterial(){
  const m=new T.MeshPhysicalMaterial({color:0x192438,roughness:.85,metalness:0,sheen:.58,sheenRoughness:.58,specularIntensity:.28,
    sheenColor:new T.Color(0x445778),side:T.DoubleSide,alphaToCoverage:true,alphaTest:.02})
  const tone=`
  { // Bind-space SDF notched blazer lapel + continuous neck collar wrap on outfit_top shell (+6 mm): exact same midnight-navy wool twill, subpixel AA
    float ax=abs(vCsBind.x), y=vCsBind.y, z=vCsBind.z;
    float vw=max(0.,(y-1.225)*.30);
    float notch=-.012*exp(-pow((y-1.400)/.014,2.));
    float wOut=.048*smoothstep(1.215,1.315,y)+notch;
    float dIn=ax-(vw-.002);
    float dOut=(vw+wOut)-ax;
    float dFront=min(min(dIn,dOut),min(y-1.218,1.522-y));
    float dBack=min(min(y-1.458,1.522-y),.112-ax);
    float isFront=smoothstep(-.015,.025,z);
    float sdf=mix(dBack,dFront,isFront);
    // Keep collar continuous over the shoulders/back of neck ONLY outside the front V-opening (never bridge across the white shirt!)
    float bridge=min(min(y-1.455,1.522-y),min(.112-ax,mix(1.,dIn,isFront)));
    sdf=max(sdf,bridge);
    float fw=max(fwidth(sdf),.0005);
    float aa=smoothstep(-fw*1.2,fw*1.2,sdf);
    if(aa<.02) discard;
    diffuseColor.a*=aa;
    float edge=smoothstep(0.,max(.0035,fw*2.2),sdf);
    float stitch=csBand(dOut,.0045,.0016)*isFront*smoothstep(.3,.7,sin(y*820.));
    diffuseColor.rgb*=(.68+.36*edge)*(1.+.08*stitch);
  }`
  const v=clothVariant({id:'cloth-claude-lapel',kind:'twill',freq:'2400.',tone})
  return prep(m,v)
}

export function geminiLapelMaterial(){
  const m=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.84,metalness:0,sheen:.52,sheenRoughness:.58,specularIntensity:.28,
    sheenColor:new T.Color(0x6c6560),side:T.DoubleSide,alphaToCoverage:true,alphaTest:.02})
  const tone=`
  { // Bind-space SDF notched blazer lapel + continuous neck collar wrap on female_casualsuit01 shell (+5.5 mm): exact same herringbone fabric, subpixel AA
    float ax=abs(vCsBind.x), y=vCsBind.y, z=vCsBind.z;
    float vw=max(0.,(y-1.215)*.33);
    float notch=-.011*exp(-pow((y-1.375)/.013,2.));
    float wOut=.044*smoothstep(1.195,1.295,y)+notch;
    float dIn=ax-(vw-.002);
    float dOut=(vw+wOut)-ax;
    float dFront=min(min(dIn,dOut),min(y-1.195,1.498-y));
    float dBack=min(min(y-1.435,1.498-y),.106-ax);
    float isFront=smoothstep(.005,.045,z);
    float sdf=mix(dBack,dFront,isFront);
    float bridge=min(min(y-1.432,1.498-y),min(.106-ax,mix(1.,dIn,isFront)));
    sdf=max(sdf,bridge);
    float fw=max(fwidth(sdf),.0005);
    float aa=smoothstep(-fw*1.2,fw*1.2,sdf);
    if(aa<.02) discard;
    diffuseColor.a*=aa;
    float gPx=max(length(dFdx(vCsBind)),length(dFdy(vCsBind)))*85.;
    float gCol=abs(fract(vCsBind.x*88.)-.5)*2.;
    float gHb=sin(vCsBind.y*520.+(gCol-.5)*11.5)*.65+sin((vCsBind.x+vCsBind.y)*1100.)*.35;
    gHb=mix(0.,gHb,1.-smoothstep(.18,.65,gPx));
    diffuseColor.rgb=vec3(.145,.134,.126)*(.82+.32*gHb)*(.80+.34*csFold);
    float edge=smoothstep(0.,max(.0035,fw*2.2),sdf);
    float stitch=csBand(dOut,.0042,.0015)*isFront*smoothstep(.3,.7,sin(y*840.));
    diffuseColor.rgb*=(.68+.36*edge)*(1.+.08*stitch);
  }`
  const v=clothVariant({id:'cloth-gemini-lapel',kind:'twill',freq:'1600.',tone})
  return prep(m,v)
}

// ---- skin ----------------------------------------------------------------------------
// face: regional roughness (T-zone .40, cheeks .56), pores, lid shadow; body: arms .56
function skinVariant(key,face){
  const f=FACE[key],id=face?'skin-face-'+key:'skin-body-'+key
  const map=`
  diffuseColor.rgb*=.81;`+(face?`
  float csLid=csBand(vCsBind.y,${(f.eye+.014).toFixed(3)},.011)*smoothstep(${(f.z-.02).toFixed(3)},${(f.z+.01).toFixed(3)},vCsBind.z);
  diffuseColor.rgb*=1.-.14*csLid;
  diffuseColor.rgb*=mix(vec3(1.),vec3(.80,.72,.70),csBand(vCsBind.y,${(f.eye+.002).toFixed(3)},.020)*csBand(abs(vCsBind.x),.013,.012)*.55); // inner eye corner`:'')+`
  // soft occlusion under the jaw and down the throat
  float csJaw=smoothstep(${(f.eye-.250).toFixed(3)},${(f.eye-.150).toFixed(3)},vCsBind.y)*(1.-smoothstep(${(f.eye-.112).toFixed(3)},${(f.eye-.088).toFixed(3)},vCsBind.y))*(1.-smoothstep(.07,.12,abs(vCsBind.x)));
  csJaw*=smoothstep(.25,-.45,vCsN.y)*.75+.25;
  diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.55,.51),csJaw*${key==='codex'?'.30':'.62'});`+(face&&key==='gemini'?`
  { // Gemini: warm unified peach-olive skin across face/neck/hands, subtle cheek blush, nose/forehead sheen, natural lips, feathered baby-hair hairline
    float gHead=smoothstep(1.46,1.51,vCsBind.y);
    float gx=vCsBind.x, gy=vCsBind.y-${f.eye.toFixed(3)}, gf=smoothstep(.07,.105,vCsBind.z)*gHead;
    // Unify face, neck, and hands to a warm natural complexion (not chalky white)
    diffuseColor.rgb*=vec3(.92,.82,.75);
    float skinVar=csN(vCsBind*42.)*.6+csN(vCsBind*115.)*.4;
    diffuseColor.rgb*=mix(vec3(.95,.92,.90),vec3(1.04,1.01,.98),skinVar);
    float orb=1.-smoothstep(.016,.032,length(vec2((abs(gx)-.032)/.022,(gy+.003)/.015)));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.85,.76,.73),orb*.28*gf); // soft orbital socket depth
    float blush=1.-smoothstep(.016,.046,length(vec2(abs(gx)-.043,gy+.027)));
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.07,.89,.86),blush*.48*gf); // warm living cheeks
    float noseWarm=1.-smoothstep(.008,.024,length(vec2(gx,gy+.030)));
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.04,.94,.92),noseWarm*.30*gf);
    float lipRed=smoothstep(.05,.15,(diffuseColor.r-diffuseColor.g)/max(diffuseColor.r,1e-4)-.20);
    float lipA=1.-smoothstep(.72,1.12,length(vec2(gx/.026,(gy+.071)/.012)));
    float lipPart=csBand(gy,-.071,.0022)*(1.-smoothstep(.018,.026,abs(gx)));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.86,.52,.52),lipA*(.54+.46*lipRed)*gf);
    diffuseColor.rgb*=1.-.24*lipPart*gf;
    float bx=abs(gx), arch=.0185+.0045*smoothstep(.012,.038,bx)-.006*smoothstep(.040,.056,bx);
    float browA=(1.-smoothstep(.0016,.0056,abs(gy-arch)))*smoothstep(.009,.017,bx)*(1.-smoothstep(.045,.057,bx));
    browA*=.65+.35*csN(vCsBind*vec3(1200.,400.,260.));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.24,.17,.13),browA*.86*gf);
    // Soft 12-15 mm low-contrast organic noisy hairline transition matching dark-brown hair (no vertical orange comb lines)
    float hx=bx/.070, hl=.083-.041*hx*hx*hx*hx;
    float n1=csN(vCsBind*vec3(110.,65.,90.))*.6+csN(vCsBind*vec3(260.,140.,200.))*.4;
    float edgeOff=(n1-.5)*.014;
    float root=smoothstep(hl-.015+edgeOff,hl+.003+edgeOff,gy)*step(bx,.082)*gHead;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.34,.25,.20),root*.72*smoothstep(.015,.065,vCsBind.z));
  }`:'')
  const rough=face?`
  float csTz=csBand(vCsBind.x,0.,.028)*smoothstep(${(f.eye-.055).toFixed(3)},${(f.eye-.015).toFixed(3)},vCsBind.y)+csBand(vCsBind.y,${(f.eye+.06).toFixed(3)},.035);
  roughnessFactor=mix(.56,.34,clamp(csTz,0.,1.));`+(key==='gemini'?`
  float gLipR=(1.-smoothstep(.72,1.08,length(vec2(vCsBind.x/.026,(vCsBind.y-${(f.eye-.071).toFixed(3)})/.012))))*smoothstep(.08,.11,vCsBind.z);
  roughnessFactor=mix(roughnessFactor,.28,gLipR*.82);
  roughnessFactor=mix(.52,roughnessFactor,smoothstep(1.46,1.51,vCsBind.y));`:''):`
  roughnessFactor=.56;`
  const normal=`
  vec3 csG=csGrad(vCsBind,${face?'2400.':'1600.'},.0005);
  csBump(normal,csG);`
  const light=`
  {
    // cheap wrap/subsurface warmth at the terminator: red wraps further than blue
    vec3 csLW=normalize((viewMatrix*vec4(normalize(vec3(-.35,.5,-1.)),0.)).xyz);
    float csNdl=dot(normal,csLW);
    vec3 csWrap=vec3(smoothstep(-.55,.35,csNdl),smoothstep(-.28,.35,csNdl),smoothstep(-.10,.35,csNdl));
    float csTerm=smoothstep(-.6,.1,csNdl)*(1.-smoothstep(.1,.6,csNdl));
    reflectedLight.directDiffuse+=material.diffuseColor*csWrap*vec3(.10,.045,.03)*dwDay;
    reflectedLight.directDiffuse+=material.diffuseColor*csTerm*vec3(.055,.018,.010)*dwDay;
    // light leaking through thin edges (ears, nostrils, fingers): follows the light that is really there
    float csEdge=pow(1.-max(dot(normal,geometryViewDir),0.),2.6);
    float csGot=min(dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(.4,.45,.15)),.6);
    reflectedLight.directDiffuse+=csEdge*csGot*vec3(.42,.13,.06);${key==='codex'?`
    // light bounced up from the table and the pale rug opens the shadow under the chin
    float csUp=smoothstep(.35,-.85,inverseTransformDirection(normal,viewMatrix).y);
    reflectedLight.indirectDiffuse+=material.diffuseColor*csUp*vec3(.30,.23,.17)*(1.-.35*dwDay);`:''}
  }`
  return {id,map,rough,normal,light}
}
export function skinMaterial(src,key,face){
  const m=new T.MeshPhysicalMaterial()
  T.MeshStandardMaterial.prototype.copy.call(m,src)
  m.defines={STANDARD:'',PHYSICAL:''}
  m.name=src.name
  Object.assign(m,{roughness:.52,metalness:0,specularIntensity:.45,sheen:.2,sheenRoughness:.6,sheenColor:new T.Color(0xff9a7a)})
  return prep(m,skinVariant(key,face))
}

// ---- hair ----------------------------------------------------------------------------
// Kajiya-Kay two-lobe anisotropic highlight; strand direction from uv or bind space
function hairVariant(key){
  const pony=key==='gemini',cards=key==='codex'
  const id='hair-'+key
  const map=`
  float csStrand=csN(vCsBind*vec3(280.,${pony?'48.':'90.'},280.))*.65+csN(vCsBind*vec3(760.,${pony?'110.':'220.'},760.))*.35;
  float csRoot=1.-smoothstep(${pony?'1.55,1.76':'1.60,1.80'},vCsBind.y);
  diffuseColor.rgb*=.78+.38*csStrand;
  diffuseColor.rgb*=1.-.28*csRoot;`+(pony?`
  { // Smooth organic hairline feathering (no high-frequency sawtooth notches from the side)
    float hlS=csN(vCsBind*vec3(280.,160.,140.)), hlA=diffuseColor.a;
    diffuseColor.a=clamp(hlA+(hlS-.5)*.22*(1.-abs(2.*hlA-1.)),0.,1.);
    diffuseColor.rgb*=vec3(.86,.78,.74)*mix(.62,1.,smoothstep(.15,.8,hlA));
    float hlK=length((vCsBind-vec3(0.,1.69,-.085))*vec3(1.,.8,1.));
    diffuseColor.rgb*=mix(.42,1.,smoothstep(.012,.05,hlK)); }`:cards?`
  { // Dilate/blend low-alpha fringe pixels toward Codex's dark chestnut hair color so ZERO white dots appear against the bright window
    float fr=smoothstep(.56,.92,diffuseColor.a);
    diffuseColor.rgb=mix(vec3(.13,.08,.06),diffuseColor.rgb,fr); }`:'')
  const rough=`
  roughnessFactor=clamp(.42+.22*csStrand+.12*csRoot,.2,.9);`
  // strand tangent: uv iso-lines on cards, horizontal rings on the ponytail cone,
  // meridians (down the scalp) on the solid cap
  const tangent=cards?`normalize((viewMatrix*vec4(normalize(vec3(dFdx(vCsUv.y),0.,-dFdy(vCsUv.y))),0.)).xyz)`
    :pony?`normalize((viewMatrix*vec4(normalize(cross(vec3(0.,1.,0.),vCsN)),0.)).xyz)`
    :`normalize((viewMatrix*vec4(normalize(cross(vCsN,normalize(vec3(vCsBind.x,0.,vCsBind.z+.04)))),0.)).xyz)`
  const light=`
  {
    vec3 csLW=normalize((viewMatrix*vec4(normalize(vec3(-.35,.5,-1.)),0.)).xyz);
    vec3 csT=${tangent};
    vec3 csH1=normalize(geometryViewDir+csLW);
    float csTH1=dot(csT,csH1);float csS1=sqrt(max(0.,1.-csTH1*csTH1));
    float csTH2=dot(csT,normalize(csH1+csT*.35));float csS2=sqrt(max(0.,1.-csTH2*csTH2));
    float csSpec=pow(csS1,60.)*.55+pow(csS2,18.)*.22;
    csSpec*=smoothstep(0.,.35,dot(normal,csLW))*(.6+.4*csStrand);
    // highlight takes the hair colour; the raw window light only frosted it
    reflectedLight.directSpecular*=.3; reflectedLight.indirectSpecular*=${pony?'(.22+.34*csStrand*csStrand)':'.5'};
    reflectedLight.directSpecular+=csSpec*mix(dwRimCol,diffuseColor.rgb*2.2,.7)*(.12+.30*dwDay)*${pony?'(.55+1.1*csStrand)':'1.'};
  }`
  return {id,map,rough,light}
}
export function hairMaterial(m,key){
  Object.assign(m,{roughness:.48,metalness:0,specularIntensity:.45,transparent:false,depthWrite:true,alphaTest:key==='codex'?.48:.42,alphaToCoverage:true})
  return prep(m,hairVariant(key))
}

// ---- eyes ----------------------------------------------------------------------------
// sharp catchlight + lid contact shadow, no glow
export function eyeMaterial(m,key){
  const f=FACE[key]
  Object.assign(m,{roughness:.08,metalness:.1,envMapIntensity:1.6})
  const id='eye-'+key
  const map=`
  float csLid=csBand(vCsBind.y,${(f.eye+.014).toFixed(3)},.012)*smoothstep(${(f.z-.02).toFixed(3)},${(f.z+.01).toFixed(3)},vCsBind.z);
  diffuseColor.rgb*=1.-.22*csLid;`+(key==='gemini'?`
  { // the stock iris is pure red: remap it to warm deep hazel-amber with a subtle dark limbal ring, leave sclera natural
    float irM=smoothstep(.50,.82,(diffuseColor.r-diffuseColor.g)/max(diffuseColor.r,1e-4));
    float irRing=smoothstep(.45,.75,irM)*(1.-smoothstep(.75,.95,irM));
    vec3 hazel=diffuseColor.r*vec3(.72,.44,.22)+vec3(.008,.006,.004);
    diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.96,.95,.93),hazel*(1.-.45*irRing),irM); }`:key==='claude'?`
  { vec2 irD=vec2(vCsUv.x-.503,min(abs(vCsUv.y-.604),abs(vCsUv.y-.396)));
    float irM=1.-smoothstep(.088,.100,length(irD));
    diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.333))*vec3(.80,1.10,1.40),irM*.9); }`:'')
  const light=`
  {
    vec3 csR=reflect(-geometryViewDir,normal);
    vec3 csK=normalize((viewMatrix*vec4(normalize(vec3(-.3,.55,-.8)),0.)).xyz);
    float csC=pow(max(dot(csR,csK),0.),900.)*2.4;
    reflectedLight.directSpecular+=csC*vec3(1.,.98,.95)*(.3+.7*dwDay);
    // wet cornea: the real window (with its mullions) and the ceiling light bar mirrored by the eyeball
    vec3 eyR=inverseTransformDirection(csR,viewMatrix);
    float eyF=.10+.90*pow(1.-max(dot(normal,geometryViewDir),0.),4.);
    vec3 eyW=vDwPos+eyR*((-3.2-vDwPos.z)/min(eyR.z,-1e-3));
    float eyIn=step(eyR.z,-.02)*smoothstep(3.2,2.9,abs(eyW.x))*smoothstep(.45,.6,eyW.y)*smoothstep(2.9,2.7,eyW.y);
    eyIn*=smoothstep(.03,.07,abs(fract(eyW.x/1.074+.5)-.5)*1.074);
    vec3 eyL=vDwPos+eyR*((2.85-vDwPos.y)/max(eyR.y,1e-3));
    float eyBar=step(.02,eyR.y)*smoothstep(.22,.12,abs(eyL.x))*smoothstep(1.9,1.6,abs(eyL.z-.36));
    reflectedLight.directSpecular+=eyF*(eyIn*dwRimCol*(.25+2.2*dwDay)+eyBar*vec3(1.,.86,.68)*(2.4-1.4*dwDay));
    // film eye light: a small soft box above the lens, so a gaze is never dead
    float eyK=max(dot(csR,normalize(vec3(-.36,.50,1.))),0.);
    reflectedLight.directSpecular+=smoothstep(.9915,.9965,eyK)*vec3(1.,.96,.90)*.85;
  }`
  return prep(m,{id,map,light})
}