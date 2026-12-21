'use strict'
// Finds command line tools on PATH and runs them without a shell, with one place for timeout, cancel and cleanup.
const {spawn,spawnSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path')
const windows=process.platform==='win32'
const messages={
 missing:'CLI bulunamadı. Bağlantılar penceresinden kurulumu kontrol et.',
 login:'CLI oturumunu kontrol et.',
 quota:'Model kullanım sınırına ulaştı.',
 timeout:'Yanıt süresi doldu.',
 cancelled:'İstek iptal edildi.',
 failed:'Model yanıtı alınamadı. CLI bağlantısını kontrol et.'
}
const fail=(code,message=messages[code])=>Object.assign(Error(message),{code})
// Settings that belong to one computer live in a git-ignored .env file. Real environment variables win.
function loadEnv(){try{process.loadEnvFile(path.join(__dirname,'..','.env'))}catch{}}
function file(p){
 try{if(!fs.statSync(p).isFile())return false;if(!windows)fs.accessSync(p,fs.constants.X_OK);return true}catch{return false}
}
// npm and similar tools install .cmd wrappers on Windows. Node cannot run those without a shell,
// and a shell would interpret prompt text, so read the wrapper and run its target directly.
function unwrap(shim,env){
 const dir=path.dirname(shim)+path.sep
 const targets=[...fs.readFileSync(shim,'utf8').matchAll(/"([^"\r\n]+)"[ \t]+%\*[ \t]*$/gm)].map(m=>
  path.normalize(m[1].replace(/%~dp0|%dp0%/gi,()=>dir).replace(/%([^%]+)%/g,(all,k)=>env[k]??all)))
 const target=targets.findLast(t=>path.isAbsolute(t)&&/\.(exe|[cm]?js)$/i.test(t)&&file(t))
 if(!target)return null
 return /js$/i.test(target)?{file:process.execPath,args:[target]}:{file:target,args:[]}
}
function find(name,env=process.env){
 const suffixes=windows?['.exe','.cmd','.bat']:['']
 for(const raw of (env.PATH??env.Path??'').split(path.delimiter)){
  const dir=raw.replace(/^"|"$/g,'')
  if(!path.isAbsolute(dir))continue // never run a tool from the current folder
  for(const suffix of suffixes){
   const full=path.join(dir,name+suffix)
   if(!file(full))continue
   const found=/\.(cmd|bat)$/i.test(suffix)?unwrap(full,env):{file:full,args:[]}
   if(found)return found
  }
 }
 return null
}
// A DeepSeek key meant for one seat is not handed to the other programs.
function environment(){const {DEEPSEEK_API_KEY,...env}=process.env;return env}
const active=new Set()
// CLIs start helpers of their own, so stop the whole tree and not only the first process.
function kill(child,force=windows){
 if(!child.pid)return
 if(windows)spawnSync(path.join(process.env.SystemRoot||'C:\\Windows','System32','taskkill.exe'),['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore',timeout:5000})
 else try{process.kill(-child.pid,force?'SIGKILL':'SIGTERM')}catch{}
}
function stopAll(){for(const child of active)kill(child,true);active.clear()}
function run(name,args,{cwd,input='',signal,timeout=10000,env=environment(),limit=8e6}={}){
 return new Promise((resolve,reject)=>{
  const command=typeof name==='string'?find(name):name
  if(!command)return reject(fail('missing'))
  if(signal?.aborted)return reject(fail('cancelled'))
  const child=spawn(command.file,[...command.args,...args],{cwd,env,windowsHide:true,stdio:'pipe',detached:!windows})
  active.add(child)
  let out='',err='',reason,force,grace,done=false
  const stop=code=>{
   if(reason||done)return
   reason=code;kill(child)
   if(!windows)force=setTimeout(()=>kill(child,true),2000)
   grace=setTimeout(()=>finish(null),5000)
  }
  const abort=()=>stop('cancelled'),timer=setTimeout(()=>stop('timeout'),timeout)
  function finish(code,error){
   if(done)return
   done=true;active.delete(child)
   clearTimeout(timer);clearTimeout(force);clearTimeout(grace);signal?.removeEventListener('abort',abort)
   if(reason)reject(fail(reason));else if(error)reject(fail(error.code==='ENOENT'?'missing':'failed'));else resolve({code,out,err})
  }
  signal?.addEventListener('abort',abort,{once:true})
  child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8')
  child.stdout.on('data',s=>{out+=s;if(out.length>limit)stop('failed')})
  child.stderr.on('data',s=>{err=(err+s).slice(-200000)})
  child.once('error',e=>finish(null,e))
  child.once('close',code=>finish(code))
  // A helper that keeps the pipe open must not hold the answer back.
  child.once('exit',code=>{if(!reason)grace=setTimeout(()=>finish(code),1500)})
  child.stdin.on('error',()=>{});child.stdin.end(input)
 })
}
// The optional Fold example project next to the user's other folders.
const foldDir=()=>process.env.BOARDROOM_FOLD_DIR||path.join(require('node:os').homedir(),'Fold')
const python=root=>path.join(root,...(windows?['Scripts','python.exe']:['bin','python']))
module.exports={find,run,environment,stopAll,fail,loadEnv,python,foldDir,windows}
