'use strict'
// Runs the real server from a temporary copy with fake programs, so a test never touches the user's records, work folder or .env.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),net=require('node:net')
const {spawn}=require('node:child_process'),{once}=require('node:events')
const install=require('./install.cjs'),root=path.join(__dirname,'..','..')
async function freePort(){
 const probe=net.createServer().listen(0,'127.0.0.1');await once(probe,'listening')
 const {port}=probe.address();probe.close();await once(probe,'close');return port
}
module.exports=async function openRoom({env={},prepare=()=>{}}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'boardroom-')),clis=install(),log=path.join(clis.dir,'calls.log'),port=await freePort()
 for(const name of ['server','agents','platform','speech'])fs.cpSync(path.join(root,name),path.join(dir,name),{recursive:true})
 for(const name of ['work','kayitlar','public'])fs.mkdirSync(path.join(dir,name))
 fs.copyFileSync(path.join(root,'public/index.html'),path.join(dir,'public/index.html'))
 prepare(dir)
 const clean=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^(PATH|FAKE_.*|BOARDROOM_.*|DEEPSEEK.*)$/i.test(k)))
 const settings={...clean,PATH:clis.dir,FAKE_LOG:log,...env}
 const server=spawn(process.execPath,['server/server.cjs','--preview'],{cwd:dir,windowsHide:true,env:{...settings,BOARDROOM_PREVIEW_PORT:String(port)}})
 let errors='';server.stderr.on('data',b=>errors+=b)
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Sunucu açılmadı. '+errors)})])
 const host='127.0.0.1:'+port
 const request=({method='GET',url='/',headers={},body,signal}={})=>new Promise((ok,no)=>{
  const req=http.request({host:'127.0.0.1',port,method,path:url,headers:{host,...headers},agent:false,signal},res=>{
   let text='';res.setEncoding('utf8').on('data',s=>text+=s).on('end',()=>ok({status:res.statusCode,text})).on('error',no)
  })
  req.on('error',no).end(body)
 })
 const key=/name="room" content="([^"]+)/.exec((await request()).text)[1]
 const post=(name,data,{headers,signal}={})=>request({method:'POST',url:'/api/'+name,headers:{'x-room':key,...headers},body:JSON.stringify(data),signal})
 const calls=()=>fs.existsSync(log)?fs.readFileSync(log,'utf8').trim().split('\n').map(s=>JSON.parse(s)):[]
 async function close(){
  if(server.exitCode===null&&server.signalCode===null){server.kill();await once(server,'exit')}
  clis.remove();fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100})
 }
 return {dir,settings,port,host,origin:'http://'+host,key,request,post,calls,close}
}
