// Continuous loop while the tab is visible. hz() picks the rate: Infinity = display refresh.
// A hidden tab renders nothing at all.
export function pacer(draw,hz){
 let id=0,until=0,due=0
 function schedule(){if(!id&&!document.hidden)id=requestAnimationFrame(tick)}
 function tick(ms){
  id=0
  if(document.hidden)return
  schedule()
  const rate=ms<until?60:hz()
  if(rate!==Infinity){
   if(ms<due-2)return
   // carry the remainder over, otherwise 30 Hz on a 60 Hz display drifts down to 20
   due=Math.max(due+1000/rate,ms)
  }
  draw(ms)
 }
 function wake(duration=1300){until=Math.max(until,performance.now()+duration);schedule()}
 for(const event of ['keydown','keyup','pointerdown','pointerup','wheel','resize','click','pageshow'])
  window.addEventListener(event,()=>wake(),{passive:true})
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(id);id=0}
  else wake()
 })
 schedule()
 return wake
}
// Sharpness stays full native on capable GPUs; steps down only under sustained lag and recovers.
let quality=1
export const density=()=>quality*Math.min(devicePixelRatio,2,Math.max(1,Math.sqrt(4500000/(innerWidth*innerHeight))))
export function governor(apply){
 let last=0,seen=[],start=performance.now()
 return (ms,full)=>{
  const d=ms-last;last=ms
  if(!full||d>400||ms-start<5000){seen=[];return}
  if(seen.push(d)<60)return
  const mid=seen.sort((a,b)=>a-b)[30];seen=[]
  if(mid>42&&quality>.72){quality=Math.max(.72,quality*.88);apply()}
  else if(mid<20&&quality<1){quality=Math.min(1,quality*1.12);apply()}
 }
}
