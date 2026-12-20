import * as T from 'three'
import {planter as ceramicPlanter} from './ceramic.js'
import {leafGeometry,leafMaterial,canopy,twigBuilder,barkMaterial} from './foliage.js'
import {prng} from './grain.js'

// Window planters: a Ficus on branching twigs. Every leaf of both plants shares one InstancedMesh.
export function garden(scene){
  const rand=prng(8761), clusters=[], fallen=[]
  // ax,az is the planter axis: twigs fan away from it, the crown interior stays dark.
  function cluster(x,y,z,rx,ry,rz,ax=x,az=z){
    clusters.push({x,y,z,rx,ry,rz,ax,az,count:Math.ceil(2600*(rx*ry+ry*rz+rx*rz)/3)})
  }
  // Matte stoneware pot with lumpy soil, and a few fallen leaves around it.
  function planter(x,z){
    const p=ceramicPlanter(scene,x,z)
    for(let i=0;i<4;i++){
      const a=rand()*6.283, on=i<2, r=on?.10+rand()*.10:.29+rand()*.16
      fallen.push({x:x+Math.cos(a)*r,y:on?p.soil+.005:.003,z:z+Math.sin(a)*r,
        yaw:rand()*6.283,s:.048+rand()*.022,dry:.55+rand()*.45})
    }
    return p
  }
  function grow(){
    const tw=twigBuilder(), o=new T.Object3D(), q=new T.Quaternion(), m=new T.Matrix4()
    const total=clusters.reduce((a,c)=>a+c.count,0)+fallen.length
    const leaves=new T.InstancedMesh(leafGeometry(),leafMaterial(),total)
    let j=0
    const put=(p,qq,sw,sl,c)=>{
      o.position.copy(p); o.quaternion.copy(qq); o.scale.set(sw,sl,sw); o.updateMatrix()
      leaves.setMatrixAt(j,o.matrix); leaves.setColorAt(j,c); j++
    }
    for(const c of clusters) canopy(c,tw,rand,put)
    const dry=new T.Color(0x8a6b2c), col=new T.Color(), dir=new T.Vector3(), up=new T.Vector3(), X=new T.Vector3()
    for(const f of fallen){
      dir.set(Math.cos(f.yaw),.06,Math.sin(f.yaw)).normalize()
      up.set(0,1,0).addScaledVector(dir,-dir.y).normalize()
      X.crossVectors(dir,up)
      q.setFromRotationMatrix(m.makeBasis(X,dir,up))
      put(new T.Vector3(f.x,f.y,f.z),q,f.s,f.s,col.copy(dry).multiplyScalar(.6+.5*f.dry))
    }
    leaves.count=j
    leaves.castShadow=leaves.receiveShadow=true
    scene.add(leaves)
    const bark=new T.Mesh(tw.geometry(),barkMaterial())
    bark.castShadow=bark.receiveShadow=true
    scene.add(bark)
    return leaves
  }
  return {cluster,planter,grow}
}
