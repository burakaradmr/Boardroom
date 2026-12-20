import * as T from 'three'

// Share the walkable floor plan and the baked light atlas across suites.
export function suites({scene,box,mat,leather,darkWalnut,brass,warmEmissive,iron}) {
  const options = {
    classic:['Yönetim',0x3e3029,0x1f1a1a],
    gallery:['Galeri',0x97795d,0x60402a],
    studio:['Stüdyo',0x26383a,0x155049]
  }
  const finishes = []
  scene.traverse(o=>{
    if(o.material===darkWalnut || o.material===leather)
      finishes.push([o,o.material===leather?2:1])
  })
  const groups = new Map()
  function build(id){
    const group = new T.Group()
    group.name = 'suite-'+id
    group.userData.moves = true
    const beam=(w,h,d,m,x,y,z)=>box(w,h,d,m,x,y,z,0,group)
    if(id==='gallery'){
      const sand=mat(0xd5b995,.89)
      // Oak fins return around both corners of the picture window.
      for(const side of [-1,1]){
        for(let i=0;i<9;i++){
          const fin=beam(.032,2.28,.19,sand,side*(2.02+i*.108),1.65,-2.994)
          fin.rotation.y=side*.57
        }
        for(const z of [-.56,1.16]){
          beam(.014,.39,.014,brass,side*.48,2.9,z)
        }
        beam(.055,.055,2.46,brass,side*.48,2.70,.30)
        beam(.044,.014,2.42,warmEmissive,side*.48,2.666,.30)
      }
    }else{
      const felt=mat(0x194342,.96)
      // Suspended acoustic baffles with a central strip of task lights.
      for(let i=-6;i<=6;i++){
        const z=.32+i*.255
        beam(2.32,.16,.062,felt,0,2.985,z)
        if(i%3===0)beam(1.66,.012,.042,warmEmissive,0,2.9,z)
      }
      for(const side of [-1,1]){
        beam(.58,2.30,.065,felt,side*2.635,1.65,-3.002)
        for(let i=-2;i<=2;i++)beam(.009,2.30,.027,iron,side*2.635+i*.095,1.65,-2.96)
      }
    }
    scene.add(group)
    groups.set(id,group)
  }
  function apply(id){
    if(!Object.hasOwn(options,id))id='classic'
    if(id!=='classic'&&!groups.has(id))build(id)
    for(const [key,group] of groups)group.visible=key===id
    for(const [mesh,index] of finishes)mesh.material.color.setHex(options[id][index])
    leather.color.setHex(options[id][2])
    return id
  }
  return {apply, options}
}
