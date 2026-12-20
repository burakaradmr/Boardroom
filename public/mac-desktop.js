import {Matrix4} from 'three'

// Project local iframe pixels onto the actual lid plane, including perspective.
// The browser handles focus, text composition and hit testing inside that plane.
export function macDesktop(m,launch,request){
 const frame=document.createElement('iframe')
 frame.id='macDesktop'
 frame.workspace=async (op,data,signal)=>{
  const remote=(op==='orca'||op==='brave')&&data?.id
  if(remote&&data.op==='close')return request(op,data,signal)
  if(remote&&data.op==='frame'&&(op==='brave'||enabled&&casting===op&&m.sharing))return request(op,data,signal)
  if(!visible||m.reading!=='ceo')throw Error('Önce MacBook’u aç.')
  return request(op,data,signal)
 }
 frame.allow='display-capture'
 frame.title='MacBook masaüstü'
 frame.width=1200;frame.height=776
 frame.style.cssText='position:fixed;left:0;top:0;border:0;transform-origin:0 0;z-index:3;visibility:hidden;pointer-events:none;transform:translateX(-200%)'
 frame.tabIndex=-1
 const local=new Matrix4(),clip=new Matrix4()
 let enabled=true,visible=false,mounted=false,snapshot=null,casting='',feed=null
 frame.cast=(app,canvas)=>{
  if(canvas&&(!visible||m.reading!=='ceo'))return
  if(!canvas&&casting!==app)return
  casting=canvas?app:'';feed=canvas
  m.sharing=!!canvas
  m.project('ceo');sync();update()
 }
 frame.present=canvas=>{if(canvas===feed&&m.sharing)update()}
 frame.isCasting=app=>enabled&&casting===app&&m.sharing
 frame.isOpen=()=>visible&&m.reading==='ceo'
 function update(){
  const src=feed||snapshot
  if(!enabled||!src)return
  const cv=m.liveCanvas,c=cv.getContext('2d')
  const aspect=feed?2.776/1.494:cv.width/cv.height
  const w=Math.min(1,src.width/src.height/aspect)*cv.width
  const h=Math.min(1,aspect*src.height/src.width)*cv.height
  c.fillStyle='#080808';c.fillRect(0,0,cv.width,cv.height)
  c.drawImage(src,(cv.width-w)/2,(cv.height-h)/2,w,h)
  m.live(true)
 }
 function sync(){
  if(!m.sharing){feed=null;casting='';update()}
  frame.contentWindow?.postMessage({type:'mac-share',on:!!m.sharing,casting},location.origin)
 }
 frame.addEventListener('load',sync)
 function mount(){
  if(mounted)return
  mounted=true
  frame.addEventListener('desktop-paint',e=>{snapshot=e.detail;update()})
  frame.srcdoc='<!doctype html><html lang="tr"><head><meta charset="utf-8"><link rel="stylesheet" href="/desktop-utils.css"><link rel="stylesheet" href="/desktop.css"></head><body style="margin:0;overflow:hidden"><main id="desktop" data-macbook="true"></main><script type="module" src="/desktop.js"></script></body></html>'
  document.body.append(frame)
 }
 function hide(){
  if(visible){
   frame.contentWindow?.postMessage('capture',location.origin)
   frame.style.visibility='hidden';frame.style.pointerEvents='none'
   frame.blur();window.focus()
  }
  visible=false
 }
 function stop(){hide();enabled=false;casting='';feed=null;sync();m.live(false)}
 function show(){
  enabled=true;mount();update()
  if(m.reading!=='ceo')return
  visible=true
  frame.style.pointerEvents='auto'
  frame.style.visibility='visible'
  frame.focus();sync()
 }
 m.events.align=(camera,mesh)=>{
  if(!visible||!mesh)return
  const {width,height}=mesh.geometry.parameters
  local.set(width/frame.clientWidth,0,0,-width/2, 0,-height/frame.clientHeight,0,height/2, 0,0,1,0, 0,0,0,1)
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld).multiply(local)
  const v=clip.elements
  const column=i=>[(v[i]+v[i+3])*innerWidth/2,(v[i+3]-v[i+1])*innerHeight/2,0,v[i+3]]
  const transform='matrix3d('+[...column(0),...column(4),0,0,1,0,...column(12)].join(',')+')'
  if(frame.style.transform!==transform)frame.style.transform=transform
 }
 const blur=m.events.blur
 m.events.blur=()=>{hide();blur?.()}
 window.addEventListener('message',e=>{
  if(!visible||e.source!==frame.contentWindow||e.origin!==location.origin||e.data?.type!=='boardroom-desktop')return
  launch(e.data.action)
 })
 // Delay the browser UI until after the first 3D frame unless opened earlier.
 if(document.body.classList.contains('loaded'))mount()
 else{
  const observer=new MutationObserver(()=>{
   if(document.body.classList.contains('loaded')){observer.disconnect();mount()}
  })
  observer.observe(document.body,{attributes:true,attributeFilter:['class']})
 }
 return {show,stop,sync,get enabled(){return enabled&&!!snapshot},get casting(){return casting},get visible(){return visible}}
}
