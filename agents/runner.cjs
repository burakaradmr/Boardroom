'use strict'
// How a turn is started. Default: a direct child process. BOARDROOM_RUNNER=herdr uses Herdr terminals instead.
const fs=require('node:fs'),path=require('node:path')
const cli=require('../server/cli.cjs'),{ask}=require('./agent.cjs')
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const name=()=>process.env.BOARDROOM_RUNNER==='herdr'?'herdr':'direct'
async function herdr(...args){
 const {code,out}=await cli.run('hc',args)
 if(code!==0)throw Error('Herdr komutu tamamlanamadı.')
 return JSON.parse(out)
}
// Herdr starts its own background service on the first run, so an installed hc is enough.
const available=()=>name()==='direct'||!!cli.find('hc')
async function throughHerdr(d,{cwd,signal}){
 fs.writeFileSync(path.join(cwd,'request.json'),JSON.stringify(d))
 const reply=path.join(cwd,'reply.json')
 let addr
 try{
  addr=(await herdr('run','--bg','--no-parent','--no-notify','--cwd',cwd,'--name','br-'+d.who+'-'+path.basename(cwd).slice(0,6),'--',process.execPath,path.join(__dirname,'agent.cjs'))).address
  for(let i=0;i<240;i++){
   if(signal?.aborted)throw cli.fail('cancelled')
   await wait(800)
   if(fs.existsSync(reply)){
    const out=JSON.parse(fs.readFileSync(reply,'utf8'))
    if(out.error)throw cli.fail(out.code,out.error)
    return {...out,terminal:addr}
   }
   if(i%6===4&&(await herdr('get',addr)).state==='finished'&&!fs.existsSync(reply))throw Error('Herdr yanıt almadan kapandı.')
  }
  throw cli.fail('timeout')
 }finally{
  if(addr){await wait(200);try{if((await herdr('get',addr)).state==='live')await herdr('kill',addr);await herdr('rm',addr)}catch{}}
 }
}
module.exports={name,available,turn:(d,opts)=>name()==='herdr'?throughHerdr(d,opts):ask(d,opts)}
