const fs=require('fs'),base="http://127.0.0.1:47328/"
;(async()=>{
const token=(await (await fetch(base)).text()).match(/name="room" content="([^"]+)/)[1]
const post=(path,data)=>fetch(base+'api/'+path,{method:'POST',headers:{'x-room':token},body:Buffer.isBuffer(data)?data:JSON.stringify(data)})
console.log(await (await post('status',{})).text())
for(const voice of ['F2','M3','F4']){
const res=await post('voice',{voice,text:'Merhaba Burak Bey. Toplantıya hoş geldiniz. Yeni projemiz için hazırız.'})
const file=Buffer.from(await res.arrayBuffer())
if(!res.ok)throw Error(file.toString())
console.log(voice,file.length);fs.writeFileSync('work/'+voice+'.wav',file)}
require('child_process').execFileSync('ffmpeg',['-y','-loglevel','error','-i','work/F2.wav','-ar','16000','-ac','1','-f','s16le','work/demo.pcm'])
console.log(await(await post('listen',fs.readFileSync('work/demo.pcm'))).text())
})()
