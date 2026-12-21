const {spawn,execFile}=require('node:child_process')
const {createInterface}=require('node:readline')
const {join}=require('node:path')
const {existsSync}=require('node:fs')
const {randomUUID}=require('node:crypto')
const dir=join(process.env.LOCALAPPDATA,'Programs','orca')
const exe=join(dir,'Orca.exe')
const cli=join(dir,'resources','bin','orca.exe')
const tools=require('../../server/cli.cjs'),python=tools.find('python')?.file
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
function bridge(){
 const proc=spawn(python,['-u',join(__dirname,'orca_window.py')],{windowsHide:true,stdio:['pipe','pipe','ignore']})
 const pending=[]
 let closed=false
 function stop(){
  if(closed)return
  closed=true
  proc.stdin.end()
  setTimeout(()=>{if(proc.exitCode===null)proc.kill()},3500).unref()
  for(const finish of pending.splice(0))finish({error:'Orca bağlantısı kapandı.'})
 }
 proc.once('exit',stop);proc.once('error',stop);proc.stdin.once('error',stop)
 createInterface({input:proc.stdout}).on('line',line=>{
  const next=pending.shift()
  try{next?.(JSON.parse(line))}catch{next?.({error:'Orca görüntüsü okunamadı.'})}
 })
 function call(data){
  if(closed||pending.length>4)throw Error('Orca penceresini yeniden aç.')
  return new Promise((resolve,reject)=>{
   const timeout=setTimeout(stop,6500)
   pending.push(out=>{clearTimeout(timeout);out.error?reject(Error(out.error)):resolve(out)})
   proc.stdin.write(JSON.stringify(data)+'\n')
  })
 }
 return {call,stop,id:randomUUID()}
}
async function open(link,passive){
 if(!existsSync(exe)||!python)throw Error('Orca veya Python kurulumu bulunamadı.')
 try{return await link.call({op:'frame'})}
 catch(e){
  if(passive||!e.message.includes('bulunamadı'))throw e
 }
 const desktop=spawn(exe,[],{detached:true,stdio:'ignore',windowsHide:false})
 desktop.on('error',()=>{});desktop.unref()
 for(let i=0;i<40;i++){
  await sleep(500)
  try{
   const result=await link.call({op:'frame'})
   execFile(cli,['file','open','src/main.rs','--worktree',tools.foldDir(),'--focus','--json'],{windowsHide:true,timeout:18000},()=>{})
   return result
  }catch(e){if(passive||!e.message.includes('bulunamadı'))throw e}
 }
 throw Error('Orca açılmadı. Uygulamayı kontrol et.')
}
let current,timer
function keepAlive(link){
 clearTimeout(timer)
 timer=setTimeout(()=>link.stop(),25000)
 timer.unref()
}
module.exports=async d=>{
 if(d.op==='open'){
  current?.stop()
  const link=current=bridge()
  keepAlive(link)
  try{return {...await open(link,!!d.passive),id:link.id}}
  catch(e){link.stop();throw e}
 }
 if(!current||current.id!==d.id)throw Error('Orca bağlantısını yeniden aç.')
 if(d.op==='close'){current.stop();current=null;return {ok:true}}
 keepAlive(current)
 if(d.op==='frame')return current.call({op:'frame'})
 if(d.op!=='input'||!Array.isArray(d.events)||!d.events.length||d.events.length>64)throw Error('Geçersiz girdi')
 for(const ev of d.events){
  if(ev.type==='key'&&typeof ev.key==='string'&&ev.key.length<=12)continue
  if(!['down','up','move','wheel','double'].includes(ev.type)||![ev.x,ev.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1)||ev.type==='wheel'&&!Number.isFinite(ev.delta))throw Error('Geçersiz girdi')
 }
 return current.call({op:'input',events:d.events})
}
