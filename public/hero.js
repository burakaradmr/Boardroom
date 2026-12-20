import * as T from 'three'

// Table heroes seen from every seat: the water glass and the conference speakerphone.
const TOP=.761, pi=Math.PI
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
const lathe=(p,n=64)=>new T.LatheGeometry(p.map(([r,y])=>new T.Vector2(r,y)),n)

function tumbler(scene,x,z){
  const g=new T.Group(); g.position.set(x,TOP,z); g.userData.moves=true; scene.add(g) // never in the light atlas
  const add=(geo,m,o)=>{const q=new T.Mesh(geo,m);q.renderOrder=o;g.add(q);return q}
  // alpha = Fresnel of the wall (two faces) + the darker optical edge of thick glass
  const glass=(side,k)=>{
    const m=new T.MeshPhysicalMaterial({color:0xdfe9ec,roughness:.03,metalness:0,ior:1.5,transparent:true,depthWrite:false,side,envMapIntensity:1.5})
    m.onBeforeCompile=s=>{
      s.vertexShader='varying float tgY;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntgY=position.y;')
      s.fragmentShader='varying float tgY;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
  float tgC=abs(dot(normal,normalize(vViewPosition))), tgF=pow(1.-tgC,3.);
  float tgB=1.-smoothstep(.008,.013,tgY);                       // solid base
  float tgS=dot(outgoingLight-totalEmissiveRadiance,vec3(.333));
  outgoingLight=outgoingSpec*1.6+diffuseColor.rgb*(.05+.20*tgF)*(.35+.65*min(dot(reflectedLight.indirectDiffuse,vec3(3.)),1.));
  float tgL=max(outgoingSpec.r,max(outgoingSpec.g,outgoingSpec.b));
  diffuseColor.a=clamp(${k}*(.05+.74*tgF+.10*tgB)+tgL*1.1*(1.-.85*tgB),0.,.95);
  #include <opaque_fragment>`).replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n  vec3 outgoingSpec=reflectedLight.directSpecular+reflectedLight.indirectSpecular;')
    }
    m.customProgramCacheKey=()=>'tumbler2'+k+side
    return m
  }
  const wall=lathe([[0,.0005],[.0335,.0005],[.0362,.003],[.0372,.010],[.0412,.1135],[.0409,.1150],[.0398,.1155],[.0388,.1148],[.0352,.0125],[.0325,.0100],[0,.0095]])
  add(wall,glass(T.BackSide,'.7'),2)
  // water: tinted body, bright meniscus line where it climbs the wall
  const wY=.078, wR=.0374
  add(lathe([[.0345,.0105],[wR,wY-.0012],[wR+.0004,wY]]),new T.MeshBasicMaterial({color:0x8fa6a8,transparent:true,opacity:.10,depthWrite:false}),3)
  const top=new T.MeshPhysicalMaterial({color:0xcfdcde,roughness:.02,metalness:0,ior:1.33,transparent:true,opacity:.20,depthWrite:false,envMapIntensity:2,side:T.DoubleSide})
  add(lathe([[0,wY-.0012],[.031,wY-.0012],[.0352,wY-.0007],[wR+.0002,wY+.0006]]),top,4)
  add(new T.TorusGeometry(wR+.0001,.00045,6,64).rotateX(pi/2).translate(0,wY+.0003,0),new T.MeshStandardMaterial({color:0xf3f8f8,roughness:.15,transparent:true,opacity:.55,depthWrite:false}),5)
  add(wall,glass(T.FrontSide,'1.'),6)
  // polished lip
  add(new T.TorusGeometry(.0399,.00085,8,72).rotateX(pi/2).translate(0,.1148,0),new T.MeshPhysicalMaterial({color:0xf4fafb,roughness:.05,metalness:0,clearcoat:1,transparent:true,opacity:.62,depthWrite:false,envMapIntensity:1.8}),7)
  // on the wood: dark foot ring, weak glass shadow away from the window, small focused caustic
  const c=canvas(256,256),k=c.getContext('2d'),blob=(px,py,r0,r1,col,a)=>{const q=k.createRadialGradient(px,py,r0,px,py,r1);q.addColorStop(0,`rgba(${col},${a})`);q.addColorStop(1,`rgba(${col},0)`);k.fillStyle=q;k.fillRect(0,0,256,256)}
  blob(128,96,30,62,'0,0,0',.30)
  for(let i=0;i<9;i++)blob(130+i*2.2,100+i*9,0,40-i*1.4,'0,0,0',.10)   // weak shadow, stretched away from the window
  blob(128,96,33,44,'0,0,0',.45)
  blob(138,142,0,17,'255,238,208',.20)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
  const sh=add(new T.CircleGeometry(.13,40).rotateX(-pi/2).translate(0,.0009,.0325),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}),1)
  sh.position.y=0
}

function speakerphone(scene,x,z){
  const add=(geo,m,rt)=>{const q=new T.Mesh(geo.translate(x,TOP,z),m);q.castShadow=q.receiveShadow=true;if(rt)q.userData.rt=true;scene.add(q);return q}
  const metal=new T.MeshPhysicalMaterial({color:0x55565a,roughness:.36,metalness:.9,envMapIntensity:1})
  metal.onBeforeCompile=s=>{ // turned aluminium: concentric micro grooves
    s.vertexShader='varying vec3 hbP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhbP=position;')
    s.fragmentShader='varying vec3 hbP;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  { float hbQ=length(hbP.xz-vec2(${x.toFixed(3)},${z.toFixed(3)}))*1.4+hbP.y*3., hbW=fwidth(hbQ);
    float hbN=fract(sin(floor(hbQ*2600.)*12.9898)*43758.5453)-.5; hbN*=1.-smoothstep(.0002,.0008,hbW);
    roughnessFactor=clamp(roughnessFactor+.22*hbN,.12,.7); diffuseColor.rgb*=1.+.22*hbN; }`)
  }
  metal.customProgramCacheKey=()=>'hub-metal'
  const dark=new T.MeshStandardMaterial({color:0x141416,roughness:.7})
  add(lathe([[0,.0005],[.098,.0005],[.101,.0045],[.101,.006]]),dark,true)                                  // recessed rubber foot
  add(lathe([[.099,.0055],[.110,.0065],[.1145,.0105],[.1150,.0235],[.1128,.0268],[.1060,.0285],[.1048,.0275]],96),metal)
  // perforated grille: hexagonal 1.5 mm holes on a 2.9 mm pitch, fading to solid at rim and centre
  const S=1024,c=canvas(S,S),k=c.getContext('2d'),R=.105,px=S/2/R; k.fillStyle='#2b2c2f';k.fillRect(0,0,S,S)
  for(let j=-42;j<=42;j++)for(let i=-42;i<=42;i++){
    const u=(i+(j&1)*.5)*.0029,v=j*.00251,r=Math.hypot(u,v); if(r>.0985||r<.0215)continue
    k.fillStyle='#54565a';k.beginPath();k.arc(S/2+u*px,S/2+v*px+1.2,.00086*px,0,7);k.fill()
    k.fillStyle='#050506';k.beginPath();k.arc(S/2+u*px,S/2+v*px,.00078*px,0,7);k.fill()
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  const grille=lathe([[.1049,.0274],[.1035,.0284],[.06,.0300],[0,.0306]],80),p=grille.attributes.position,uv=grille.attributes.uv
  for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/R/2,.5+p.getZ(i)/R/2)
  add(grille,new T.MeshStandardMaterial({map:t,roughness:.52,metalness:.55}))
  // centre button with a chamfer, status LED on the rim side that faces the head of the table
  add(lathe([[.0190,.0300],[.0190,.0318],[.0180,.0326],[0,.0328]],48),metal.clone(),true).material.onBeforeCompile=metal.onBeforeCompile
  const led=new T.MeshStandardMaterial({color:0xfff1dc,emissive:0xffd9a6,emissiveIntensity:3.2})
  add(new T.CapsuleGeometry(.0011,.008,4,10).rotateZ(pi/2).translate(0,.0300,.0590),led,true)
  const q=canvas(64,64),h=q.getContext('2d'),gr=h.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,200,130,.55)');gr.addColorStop(1,'rgba(255,180,100,0)');h.fillStyle=gr;h.fillRect(0,0,64,64)
  const halo=add(new T.CircleGeometry(.5,24).scale(.034,.022,1).rotateX(-pi/2).translate(0,.0312,.0590),new T.MeshBasicMaterial({map:new T.CanvasTexture(q),transparent:true,depthWrite:false,blending:T.AdditiveBlending}),true);halo.castShadow=false
}

// Daylight veils the frames it passes: a real lens blooms around every mullion and along the sill.
export const veil={value:new T.Color(0,0,0)}, lampGlow={value:0}
function windowVeil(scene){
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:true,uniforms:{veil,lampGlow},
    vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader:`varying vec3 w;uniform vec3 veil;uniform float lampGlow;
void main(){
  float d=abs(fract(w.x/1.074+.5)-.5)*1.074, y0=w.y-.52, y1=2.76-w.y;
  float e=exp(-max(d-.02,0.)/.09)*.16+exp(-max(d-.02,0.)/.26)*.24+exp(-max(y0,0.)/.22)*.38+exp(-max(y1,0.)/.30)*.34+exp(-abs(w.y-1.02)/.09)*.10;
  e*=smoothstep(-.12,.05,y0)*smoothstep(-.12,.05,y1)*smoothstep(3.1,2.7,abs(w.x));
  // the banker's lamp warms the dark frame next to it
  float bar=max(smoothstep(.024,.020,d),max(smoothstep(.016,.012,abs(w.y-1.02)),smoothstep(.034,.030,abs(w.y-.48))));
  vec2 q=w.xy-vec2(1.82,.92); float g=exp(-dot(q,q)/.11)+.35*exp(-dot(q,q)/.5);
  gl_FragColor=vec4(e*veil+bar*g*lampGlow*vec3(.085,.040,.013),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`})
  const q=new T.Mesh(new T.PlaneGeometry(6.2,2.6),m); q.position.set(0,1.64,-3.04); q.renderOrder=9; q.userData.moves=true; scene.add(q)
}
// Recessed downlights: the can is ray-traced inside a flat disc, so it needs no hole in the ceiling.
const can={night:{value:0},halo:{value:0}}
export const setHero=(night,dusk)=>{const k=Math.max(night,.6*dusk);can.night.value=.42+.58*k;can.halo.value=k}
export function downlights(scene,list){
  const R=.054, pos=[],uv=[],idx=[],hp=[],hu=[],hi=[]
  const quad=(P,U,I,[x,y,z],r,dy)=>{const b=P.length/3;for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(x+i*r,y+dy,z+j*r);U.push(i,j)}I.push(b,b+1,b+2,b,b+2,b+3)}
  for(const c of list){quad(pos,uv,idx,c,R,0);quad(hp,hu,hi,c,.20,-.001)}
  const geo=(P,U,I)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);return g}
  const tail='\n  #include <tonemapping_fragment>\n  #include <colorspace_fragment>\n}'
  const vs='varying vec2 u;varying vec3 w;void main(){u=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}'
  const a=new T.Mesh(geo(pos,uv,idx),new T.ShaderMaterial({side:T.DoubleSide,uniforms:{night:can.night},vertexShader:vs,fragmentShader:`varying vec2 u;varying vec3 w;uniform float night;
void main(){
  float r=length(u); if(r>1.)discard;
  vec3 v=normalize(w-cameraPosition); vec2 s=v.xz/max(v.y,.02)/${R};
  // cone baffle: radius 1 at the trim, .60 at the lamp, .050 m deep
  const float H=.050; float t=H, hit=1.;
  for(int i=0;i<14;i++){float h=H*float(i+1)/14.; if(length(u+s*h)>1.-.40*h/H){t=h;hit=0.;break;}}
  vec2 p=u+s*t; float k=t/H;
  float rings=.75+.25*cos(k*44.);
  vec3 wall=vec3(.010,.009,.008)+vec3(1.,.66,.36)*night*(.05+.55*k*k)*rings*.55;
  float l=length(p); vec3 lamp=mix(vec3(1.,.84,.62)*3.4,vec3(1.,.62,.30)*1.1,smoothstep(.18,.58,l))*night;
  vec3 c=mix(wall,lamp,hit);
  c=mix(c,vec3(.060,.050,.040),smoothstep(.90,.95,r));               // machined lip
  gl_FragColor=vec4(c,1.);`+tail}))
  const b=new T.Mesh(geo(hp,hu,hi),new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{halo:can.halo},vertexShader:vs,fragmentShader:`varying vec2 u;uniform float halo;
void main(){float r=length(u);float a=smoothstep(1.,.28,r)*smoothstep(.27,.33,r);gl_FragColor=vec4(vec3(1.,.64,.32)*a*a*.075*halo,1.);`+tail}))
  a.userData.moves=b.userData.moves=true; b.renderOrder=3; scene.add(a,b)
}

// slim brass ballpoint: tapered nib, barrel ring, clip and push button. Lies along local z.
export function pen(parent,x,y,z,yaw){
  const g=new T.Group(); g.position.set(x,y,z); g.rotation.y=yaw; g.userData.moves=true; parent.add(g)
  const brass=new T.MeshStandardMaterial({color:0xc2934f,roughness:.24,metalness:.95}), black=new T.MeshStandardMaterial({color:0x121214,roughness:.35,metalness:.2})
  const add=(p,m)=>{const o=new T.Mesh(lathe(p,20).rotateX(pi/2),m);o.castShadow=o.receiveShadow=true;g.add(o)}
  add([[0,.071],[.0007,.070],[.0011,.067],[.0030,.056],[.0034,.050]].reverse(),brass)
  add([[.0040,-.004],[.0042,.000],[.0040,.030],[.0034,.050]],black)
  add([[0,-.072],[.0021,-.0715],[.0021,-.066],[.0036,-.0655],[.0041,-.060],[.0043,-.010],[.0046,-.009],[.0046,-.005],[.0040,-.004]],brass)
  const c=new T.Mesh(new T.BoxGeometry(.0019,.0009,.036).translate(0,.0058,-.044),brass); c.castShadow=true; g.add(c)
}
export function heroProps(scene){ tumbler(scene,.32,1.03); speakerphone(scene,0,-.26); windowVeil(scene) }
