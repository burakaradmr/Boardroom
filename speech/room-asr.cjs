// Keep the local GPU model warm between utterances, release it after inactivity.
const {spawn}=require('node:child_process'),{createInterface}=require('node:readline')
const path=require('node:path'),fs=require('node:fs'),home=require('node:os').homedir()
let worker,idle,failedUntil=0
function start(){
 const python=process.env.BOARDROOM_WHISPER_PYTHON // a Python with openai-whisper installed
 if(!python||!fs.existsSync(python)||!fs.existsSync(path.join(home,'.cache/whisper/large-v3.pt'))||Date.now()<failedUntil)return null
 if(!worker){
  const child=spawn(python,['-u',path.join(__dirname,'room-asr.py')],{windowsHide:true,stdio:['pipe','pipe','ignore']})
  const w=worker={child,pending:[]}
  const stop=()=>{
   if(worker===w){worker=null;failedUntil=Date.now()+60000}
   child.kill()
   for(const finish of w.pending.splice(0))finish(null)
  }
  w.stop=stop
  child.once('exit',stop);child.once('error',stop);child.stdin.once('error',stop)
  createInterface({input:child.stdout}).on('line',line=>{
   const done=w.pending.shift()
   try{const result=JSON.parse(line);done?.(result.error?null:{soz:result.soz||'',via:'whisper-local'})}
   catch{done?.(null)}
  })
 }
 clearTimeout(idle)
 idle=setTimeout(()=>{const w=worker;worker=null;w?.stop()},360000)
 return worker
}
module.exports=async pcm=>{
 const w=start()
 if(!w||!pcm||w.pending.length>=3)return null
 return new Promise(resolve=>{
  const timer=setTimeout(w.stop,60000)
  w.pending.push(value=>{clearTimeout(timer);resolve(value)})
  w.child.stdin.write(pcm.toString('base64')+'\n')
 })
}
