import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Executive chair as real upholstery: channelled pads swept along an ergonomic profile,
// polished aluminium side rails and loop arms, tapered five-star base, twin-wheel casters.
// Every part is merged per material (4 meshes a chair) and shared between chairs.
// Front faces local +Z, seat top .50 m, arm top .665 m, floor = rug pile at .021 m.
const pi=Math.PI, V=(x,y,z)=>new T.Vector3(x,y,z), FLOOR=.021
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const flat=g=>{const f=g.index?g.toNonIndexed():g;if(!f.attributes.aSeam)f.setAttribute('aSeam',new T.BufferAttribute(new Float32Array(f.attributes.position.count),1));return f}
const join=l=>mergeGeometries(l.map(flat))

// profile: [z,y] points; side: which way the pad puffs. aSeam = 1 + metres to the next channel seam.
function pad({w,pts,n,t,crown,side,wrap=0,taper=0}){
  const curve=new T.CatmullRomCurve3(pts.map(([z,y])=>V(0,y,z)),false,'centripetal'), L=curve.getLength()
  const C=[0,.025,.07,.15,.28,.5,.72,.85,.93,.975], vs=[]
  for(let i=0;i<n;i++)for(const c of C)vs.push((i+c)/n)
  vs.push(1)
  const us=[-1,-.985,-.95,-.88,-.76,-.55,-.28,0,.28,.55,.76,.88,.95,.985,1], pos=[],uv=[],seam=[],idx=[]
  const row=(v,back)=>{
    const p=curve.getPointAt(v),d=curve.getTangentAt(v),N=V(0,-d.z*side,d.y*side),c=(v*n)%1
    const e=Math.min(v,1-v)*L, end=Math.sqrt(1-(1-Math.min(1,e/.03))**2)
    const puff=v===0||v===1?0:Math.sqrt(Math.max(0,1-Math.abs(2*c-1)**2.6))
    for(const u of us){
      const edge=Math.sqrt(Math.max(0,1-Math.abs(u)**9)), half=w/2*(1-taper*v)
      const h=back?-.006*edge:edge*end*(t+crown*puff*(1-.35*u*u))
      pos.push(u*half,p.y+N.y*(h+wrap*u*u),p.z+N.z*(h+wrap*u*u)); uv.push(u*half,v*L)
      seam.push(1+Math.min(.2,v<.5/n||v>1-.5/n?Math.min(Math.abs(v-1/n),Math.abs(v-1+1/n))*L:Math.min(c,1-c)/n*L))
    }
  }
  const M=us.length, sheet=(rows,flip)=>{const b=pos.length/3;rows.forEach(([v,k])=>row(v,k));for(let j=0;j<rows.length-1;j++)for(let i=0;i<M-1;i++){const a=b+j*M+i,q=a+1,r=a+M,s=r+1;flip?idx.push(a,r,q,q,r,s):idx.push(a,q,r,q,s,r)}}
  sheet(vs.map(v=>[v,0]),side<0)
  sheet([0,.2,.4,.6,.8,1].map(v=>[v,1]),side>0)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('aSeam',new T.Float32BufferAttribute(seam,1))
  g.setIndex(idx);g.computeVertexNormals();return g
}
const tube=(pts,r,seg=28,rad=8)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p)),false,'centripetal'),seg,r,rad,false)
const rb=(w,h,d,x,y,z,r,rx=0)=>new RoundedBoxGeometry(w,h,d,3,r).rotateX(rx).translate(x,y,z)
const cy=(a,b,h,x,y,z,seg=20)=>new T.CylinderGeometry(a,b,h,seg).translate(x,y,z)

const cache={}
function parts(high){
  if(cache[high]) return cache[high]
  const W=.53, top=high?1.36:1.16
  const seatP=[[-.215,.470],[-.10,.448],[.06,.452],[.18,.452],[.245,.430],[.268,.388]]
  const backP=high?[[-.212,.512],[-.188,.62],[-.205,.78],[-.250,.96],[-.298,1.14],[-.335,top]]
                  :[[-.212,.512],[-.190,.61],[-.206,.75],[-.246,.92],[-.283,1.05],[-.308,top]]
  const leather=[pad({w:W-.03,pts:seatP,n:6,t:.028,crown:.020,side:-1,wrap:.010}),
    pad({w:W-.03,pts:backP,n:high?8:7,t:.026,crown:.020,side:1,wrap:.022,taper:.07})]
  if(high) leather.push(pad({w:.40,pts:[[-.268,1.17],[-.278,1.26],[-.300,1.345]],n:1,t:.045,crown:.022,side:1,wrap:.018}))
  const shell=[], alu=[], rubber=[]
  // thin bent shell behind the pads
  const slab=(P,w,off)=>{const c=new T.CatmullRomCurve3(P.map(([z,y])=>V(0,y,z)),false,'centripetal'),s=24,g=new T.BoxGeometry(w,1,.016,6,s,1),p=g.attributes.position
    for(let i=0;i<p.count;i++){const v=Math.min(1,Math.max(0,p.getY(i)+.5)),q=c.getPointAt(v),d=c.getTangentAt(v),k=p.getZ(i)+off[0],u=p.getX(i)/(w/2);p.setXYZ(i,p.getX(i),q.y-d.z*off[1]*(k+off[2]*u*u),q.z+d.y*off[1]*(k+off[2]*u*u))}
    g.computeVertexNormals();return g}
  shell.push(slab(backP,W-.02,[-.014,1,.022]),slab(seatP,W-.02,[-.014,-1,.010]))
  shell.push(rb(.20,.05,.27,0,.395,-.01,.012),rb(.08,.035,.05,0,.43,-.205,.01),cy(.036,.040,.13,0,.205,0))
  for(const s of [-1,1]){
    const x=s*(W/2+.004)
    // one continuous side rail: front of the seat, under the sitter, up the back
    alu.push(tube([...seatP.slice().reverse().map(([z,y])=>[x,y-.004,z]),[x,.500,-.232],...backP.map(([z,y])=>[x*(1-.07*(y-.5)/(top-.5)),y+.02,z+.012])].filter((p,i,a)=>!i||V(...p).distanceTo(V(...a[i-1]))>.03),.0105,64,8))
    // loop arm
    const ax=s*.300
    alu.push(tube([[x,.440,.135],[ax,.470,.150],[ax,.560,.172],[ax,.622,.150],[ax,.638,.07],[ax,.640,-.08],[ax,.636,-.17],[x,.628,-.196]],.0095,40,8))
    leather.push(rb(.056,.028,.27,ax,.652,-.015,.0135))
  }
  alu.push(cy(.026,.026,.14,0,.31,0),cy(.052,.058,.045,0,.118,0,28))
  for(let i=0;i<5;i++){
    const a=i*2*pi/5+pi/10, leg=new T.BoxGeometry(1,1,1,4,2,8), p=leg.attributes.position
    for(let k=0;k<p.count;k++){const u=p.getZ(k)+.5,x=p.getX(k)*2,y=p.getY(k)*2,w=.026-.010*u,h=.019-.009*u
      p.setXYZ(k,x*w*(1-.25*Math.max(0,y)),.118-.030*u*u+y*h*(1-.35*x*x),.03+u*.275)}
    leg.computeVertexNormals(); alu.push(leg.rotateY(a))
    const at=g=>g.translate(0,0,.302).rotateY(a)
    alu.push(at(cy(.0065,.0065,.035,0,.078,0,10)))
    for(const s of [-1,1]){const w=new T.CylinderGeometry(.0265,.0265,.014,20).rotateZ(pi/2).translate(s*.0125,FLOOR+.0262,.012);rubber.push(at(w))}
    shell.push(at(new T.CylinderGeometry(.029,.029,.044,18,1,false,0,pi).rotateZ(pi/2).rotateX(0).translate(0,FLOOR+.030,.012)))
  }
  return cache[high]={leather:join(leather),shell:join(shell),alu:join(alu),rubber:join(rubber)}
}

// ---- leather ---------------------------------------------------------------------
let maps=null
function hide(){
  if(maps) return maps
  const S=512; let a=91733; const R=()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
  // pebble grain = distance to the two nearest of jittered cells, on a torus; plus long soft creases
  const N=46, P=Array.from({length:N*N},()=>[R(),R()]), h=new Float32Array(S*S)
  const cr=Array.from({length:26},()=>({x:R(),y:R(),a:(R()-.5)*.9,l:.05+R()*.13,w:.0016+R()*.002,d:.25+R()*.4}))
  for(const c of cr){c.cos=Math.cos(c.a);c.sin=Math.sin(c.a)}
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){
    const u=x/S*N,v=y/S*N,i=u|0,j=v|0;let d1=9,d2=9
    for(let q=-1;q<2;q++)for(let p=-1;p<2;p++){const c=P[((j+q+N)%N)*N+(i+p+N)%N],d=Math.hypot(i+p+c[0]-u,j+q+c[1]-v);if(d<d1){d2=d1;d1=d}else if(d<d2)d2=d}
    let k=.62+.38*smooth(.02,.34,d2-d1)
    for(const c of cr){let dx=x/S-c.x,dy=y/S-c.y;dx-=Math.round(dx);dy-=Math.round(dy);const s=dx*c.cos+dy*c.sin;if(Math.abs(s)>=c.l)continue;const t=-dx*c.sin+dy*c.cos+.006*Math.sin(s*70+c.x*9);k-=c.d*.45*Math.exp(-t*t/(c.w*c.w*4))*(1-(s/c.l)**2)}
    h[y*S+x]=k
  }
  const c=Object.assign(document.createElement('canvas'),{width:S,height:S}),g=c.getContext('2d'),im=g.createImageData(S,S)
  for(let i=0;i<S*S;i++){const b=Math.max(0,Math.min(255,h[i]*255));im.data.set([b,b,b,255],i*4)}
  g.putImageData(im,0,0); const t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(8,8); t.anisotropy=8
  return maps=t
}
export function hideMaterial(color,rough=.5){
  const t=hide(), m=new T.MeshPhysicalMaterial({color,roughness:rough,metalness:0,bumpMap:t,bumpScale:1.6,
    clearcoat:.10,clearcoatRoughness:.5,sheen:.22,sheenRoughness:.6,sheenColor:new T.Color(0x6a4a38),specularIntensity:.75})
  m.onBeforeCompile=s=>{
    s.vertexShader='attribute float aSeam;varying float chS;varying vec2 chU;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nchS=aSeam;chU=uv;')
    s.fragmentShader='varying float chS;varying vec2 chU;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
  float chOn=step(.5,chS), chD=chS-1.;
  float chG=texture2D(bumpMap,vBumpMapUv).r;
  float chFine=1.-smoothstep(.0006,.0022,max(fwidth(chU.x),fwidth(chU.y)));
  // the valley collects dirt and loses light; crowns are worn slightly lighter
  diffuseColor.rgb*=mix(1.,mix(.42,1.06,smoothstep(0.,.016,chD)),chOn)*(.80+.26*chG);
  float chT=(1.-smoothstep(.0005,.0011,abs(chD-.0075)))*smoothstep(.10,.22,abs(fract(chU.x/.0065)-.5))*chOn*chFine;
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*2.3+vec3(.012,.009,.006),chT);`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+.16*(1.-chG)+.12*chOn*(1.-smoothstep(0.,.014,chD)),.3,.95);')
  }
  m.customProgramCacheKey=()=>'hide-leather'
  return m
}

// tight contact shade: one dark spot per caster plus a soft pool under the seat
let spot=null
function contact(){
  if(!spot){
    const c=Object.assign(document.createElement('canvas'),{width:512,height:512}),g=c.getContext('2d'),dot=(x,y,r,a)=>{const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,`rgba(0,0,0,${a})`);q.addColorStop(.45,`rgba(0,0,0,${a*.55})`);q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,512,512)}
    dot(256,256,236,.34)
    for(let i=0;i<5;i++){const a=i*2*pi/5+pi/10;const x=256+Math.sin(a)*.308/.8*512,y=256+Math.cos(a)*.308/.8*512;dot(x,y,38,.8);dot(x,y,20,.95);dot(x,y,12,.95)}
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
    spot=new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false})
  }
  const m=new T.Mesh(new T.CircleGeometry(.4,32),spot); m.rotation.x=-pi/2; m.position.y=FLOOR+.0022; m.renderOrder=1; return m
}
export function buildChair(scene,x,z,yaw,{high=false,leather,M}){
  const g=new T.Group(); g.position.set(x,0,z); g.rotation.y=yaw; scene.add(g)
  const p=parts(high), add=(geo,m)=>{const o=new T.Mesh(geo,m);o.castShadow=o.receiveShadow=true;g.add(o)}
  add(p.leather,leather); add(p.shell,M.shell); add(p.alu,M.frame); add(p.rubber,M.rubber)
  g.add(contact()); return g
}
