const {spawn} = require('node:child_process')
const {createInterface} = require('node:readline')
const path = require('node:path')
const {python} = require('../server/cli.cjs')
let current

function start(){
  const child = spawn(python(path.join(__dirname,'..','.venv')),
    ['-X','utf8','-u',path.join(__dirname,'speak.py'),'--worker'],
    {windowsHide:true,stdio:['pipe','pipe','ignore']})
  const worker = {child}
  worker.stop = () => {
    if(current === worker) current = null
    clearTimeout(worker.idle)
    worker.finish?.(new Error('Ses motoru durdu.'))
    if(child.exitCode === null && !child.killed) child.kill()
  }
  child.once('error',worker.stop)
  child.once('exit',worker.stop)
  child.stdin.on('error',worker.stop)
  createInterface({input:child.stdout}).on('line',line=>{
    if(line==='BR_AUDIO_OK') worker.finish?.()
    if(line==='BR_AUDIO_FAILED') worker.stop()
  })
  return worker
}

// The server serializes synthesis. No audio or meeting text cache.
function synthesize(voice,file,text){
  const worker = current ??= start()
  if(worker.finish) throw Error('Ses motoru meşgul.')
  clearTimeout(worker.idle)
  return new Promise((resolve,reject)=>{
    const timeout = setTimeout(worker.stop,55000)
    worker.finish = error => {
      worker.finish = null
      clearTimeout(timeout)
      if(error) return reject(error)
      worker.idle = setTimeout(worker.stop,180000)
      resolve()
    }
    worker.child.stdin.write(JSON.stringify([voice,file,text])+'\n')
  })
}
module.exports = {synthesize,close:()=>current?.stop()}
