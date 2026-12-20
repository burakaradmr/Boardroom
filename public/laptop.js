import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// 14" aluminium unibody: rounded plan corners, chamfered rims, sunk keyboard well with a real
// key layout, hinge barrel, ports, feet. Keyboard toward local +Z, hinge at -Z.
const W=.3125,D=.221,H=.0125,pi=Math.PI
const join=l=>mergeGeometries(l.map(g=>g.index?g.toNonIndexed():g))
function slab(w,d,h,r,b,hole){
  const s=new T.Shape(),x=w/2-b,y=d/2-b,q=r-b
  s.moveTo(-x+q,-y);s.lineTo(x-q,-y);s.absarc(x-q,-y+q,q,-pi/2,0);s.lineTo(x,y-q);s.absarc(x-q,y-q,q,0,pi/2);s.lineTo(-x+q,y);s.absarc(-x+q,y-q,q,pi/2,pi);s.lineTo(-x,-y+q);s.absarc(-x+q,-y+q,q,pi,1.5*pi)
  if(hole){const [hx0,hy0,hx1,hy1]=hole,p=new T.Path();p.moveTo(hx0,hy0);p.lineTo(hx0,hy1);p.lineTo(hx1,hy1);p.lineTo(hx1,hy0);p.closePath();s.holes.push(p)}
  return new T.ExtrudeGeometry(s,{depth:h-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:3,curveSegments:8}).translate(0,0,b)
}
export function buildLaptop(group,{screen,M}){
  const add=(g,m,cast=true)=>{const o=new T.Mesh(g,m);o.castShadow=cast;o.receiveShadow=true;group.add(o);return o}
  const FY=.0016, KZ0=-.092,KZ1=.016, KX=.1385                         // feet height, keyboard well
  const Y=FY+H
  const alu=M.alu.clone(); alu.color.set(0x9fa3a8); alu.roughness=.36; alu.metalness=.85; alu.envMapIntensity=.9
  // body lies in XZ: shape y -> -z
  const lay=g=>g.rotateX(-pi/2).translate(0,FY,0)
  add(join([lay(slab(W,D,H-.0022,.011,.0014)),slab(W,D,.0036,.011,.0010,[-KX,-KZ1,KX,-KZ0]).rotateX(-pi/2).translate(0,Y-.0036,0)]),alu)
  add(new T.BoxGeometry(KX*2,.0008,KZ1-KZ0).translate(0,Y-.0022,(KZ0+KZ1)/2),M.key,false)
  // rows from the hinge to the user; widths in key units, always 14.5 units wide
  const rows=[Array(14).fill(14.5/14),[...Array(13).fill(1),1.5],[1.5,...Array(13).fill(1)],[1.75,...Array(11).fill(1),1.75],[2.25,...Array(10).fill(1),2.25],[1,1,1,1.25,5,1.25,1,1,1,1]]
  const U=(KX*2-.006)/14.5, P=(KZ1-KZ0-.006)/5.6, keys=[]
  rows.forEach((r,j)=>{const d=j?P:P*.6,z=KZ0+.003+(j?P*(.6+j-.5):P*.3),sum=r.reduce((a,b)=>a+b);let x=-KX+.003
    for(const w of r){const k=w*14.5/sum*U;keys.push(new RoundedBoxGeometry(k-.0022,.0017,d-.0022,1,.0005).translate(x+k/2,Y-.0009,z));x+=k}})
  const geo=join(keys),pos=geo.attributes.position,rest=pos.array.slice()
  const keymesh=add(geo,new T.MeshStandardMaterial({color:0x17181a,roughness:.58,metalness:0}),false)
  keymesh.userData.rt=true
  let prior=-1
  group.userData.press=(x,z,depth)=>{
    const chosen=depth>0?keys.findIndex(k=>{if(!k.boundingBox)k.computeBoundingBox();const b=k.boundingBox;return x>b.min.x-.0012&&x<b.max.x+.0012&&z>b.min.z-.0012&&z<b.max.z+.0012}):-1
    if(chosen<0&&prior<0)return
    pos.array.set(rest)
    if(chosen>=0){
     const stride=pos.count/keys.length
     for(let i=chosen*stride;i<(chosen+1)*stride;i++)pos.array[i*3+1]-=.0014*depth
    }
    pos.needsUpdate=true;prior=chosen
  }
  // trackpad in a hairline seam, rubber feet, ports, hinge barrel
  const dark=[new T.BoxGeometry(.1290,.0003,.0790).translate(0,Y+.00005,.0640)]
  for(const s of [-1,1]){for(const z of [-.085,.085])dark.push(new T.CylinderGeometry(.006,.007,.0018,14).translate(s*.135,.0009,z))
    for(const [z,w] of s<0?[[-.085,.016],[-.060,.009],[-.044,.009]]:[[-.085,.015],[-.060,.009]])dark.push(new T.BoxGeometry(.0008,.0034,w).translate(s*(W/2-.0001),FY+H*.5,z))}
  dark.push(new T.CylinderGeometry(.0046,.0046,.236,14).rotateZ(pi/2).translate(0,Y-.0012,-D/2+.0052))
  add(join(dark),M.shell,false)
  const tp=alu.clone(); tp.roughness=.24; add(new T.BoxGeometry(.1278,.0004,.0778).translate(0,Y+.0001,.0640),tp,false)
  // lid, ~108 degrees
  const lid=new T.Group(); lid.position.set(0,Y-.0010,-D/2+.0048); lid.rotation.x=-.31; group.add(lid);group.userData.lid=lid
  const put=(g,m)=>{const o=new T.Mesh(g,m);o.castShadow=true;lid.add(o);return o}
  put(slab(W,D-.004,.0052,.011,.0011).translate(0,D/2,-.0052),alu)
  put(slab(W-.005,D-.009,.0007,.009,.0002).translate(0,D/2,-.0001),M.glassBlack)
  const disp=put(new T.PlaneGeometry(W-.017,D-.030),screen||new T.MeshBasicMaterial({color:0x1b2433})); disp.position.set(0,D/2+.0010,.0009); disp.castShadow=false;group.userData.panelMesh=disp
  put(new T.CylinderGeometry(.0016,.0016,.0003,12).rotateX(pi/2).translate(0,D-.0085,.0008),M.key)
  // the screen spills a little light on the table in front of it (seen at night only: additive)
  const c=Object.assign(document.createElement('canvas'),{width:64,height:64}),g=c.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32)
  q.addColorStop(0,'rgba(120,160,215,.34)');q.addColorStop(.5,'rgba(95,130,185,.12)');q.addColorStop(1,'rgba(60,90,140,0)');g.fillStyle=q;g.fillRect(0,0,64,64)
  const spill=new T.Mesh(new T.CircleGeometry(.5,28),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.5}))
  spill.scale.set(.56,.40,1); spill.rotation.x=-pi/2; spill.position.set(0,.0011,.16); group.add(spill)
  return group
}
// a dim, believable working screen: file tree, notes, small chart
export function workScreen(lines){
  const c=Object.assign(document.createElement('canvas'),{width:1280,height:828}),g=c.getContext('2d'),F='Segoe UI, sans-serif'
  const R=(x,y,w,h,f,r=0)=>{g.fillStyle=f;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}, txt=(s,x,y,f,z,w=400)=>{g.fillStyle=f;g.font=`${w} ${z}px ${F}`;g.fillText(s,x,y)}
  R(0,0,1280,828,'#12161d'); R(0,0,1280,40,'#0b0e13')
  ;['#c9534c','#c79a3b','#3f9c4e'].forEach((f,i)=>{g.fillStyle=f;g.beginPath();g.arc(24+i*22,20,7,0,7);g.fill()})
  R(110,7,230,33,'#12161d',6); txt('yol-haritasi.txt',128,30,'#c9cfd8',17); txt('notlar.md',372,30,'#6d7683',17)
  R(0,40,232,788,'#0e1218'); ['Belgeler','  yol-haritasi.txt','  notlar.md','  kararlar.md','Toplantılar','  15 Aralık','  16 Aralık'].forEach((s,i)=>{if(i===1)R(8,62+i*36,216,32,'#1d2531',5);txt(s,20,84+i*36,s[0]===' '?'#98a2b0':'#d5dae1',17,s[0]===' '?400:600)})
  txt(lines[0],280,112,'#f1ece4',40,600); R(280,132,90,4,'#e08a45')
  lines.slice(1).forEach((l,i)=>txt(l,280,190+i*46,'#bcc4cf',25))
  R(280,400,560,330,'#171d26',10); txt('Haftalık ilerleme',304,438,'#98a2b0',18,600)
  ;[.35,.5,.42,.66,.6,.78,.9].forEach((h,i)=>R(312+i*74,700-h*230,42,h*230,i===6?'#e08a45':'#37506e',4))
  R(870,400,370,330,'#171d26',10); [.8,.55,.7,.4,.62,.5].forEach((w,i)=>R(896,440+i*44,w*310,12,'#2c3644',6))
  R(0,800,1280,28,'#1b3a57'); txt('UTF-8   Satır 12   Kaydedildi',280,820,'#b8cadb',15)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  return new T.MeshBasicMaterial({map:t,color:0xb4b4b4})
}
