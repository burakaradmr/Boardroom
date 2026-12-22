import {test,before,after} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {spawnSync} from 'node:child_process'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url),openRoom=require('./fake/room.cjs'),limits=require('../agents/limits.cjs')
const until=async check=>{for(const end=Date.now()+15000;Date.now()<end;await new Promise(r=>setTimeout(r,100)))if(await check())return;throw Error('Süre doldu')}
const jpeg='data:image/jpeg;base64,'+Buffer.from([255,216,255,217]).toString('base64')
let room
before(async()=>{
 room=await openRoom({env:{BOARDROOM_REMOTE_HOSTS:'oda.example'},prepare(dir){
  // Stand-ins for the parts that would move windows or load a speech model.
  fs.writeFileSync(path.join(dir,'platform/index.cjs'),'module.exports={use:name=>async()=>({reached:name})}')
  fs.writeFileSync(path.join(dir,'speech/room-asr.cjs'),'module.exports=async()=>({reached:"room-asr"})')
  fs.writeFileSync(path.join(dir,'.env'),'ORNEK=GIZLI-7391\n')
  fs.mkdirSync(path.join(dir,'node_modules/three/build'),{recursive:true});fs.writeFileSync(path.join(dir,'node_modules/three/build/ornek.js'),'1')
 }})
})
after(()=>room?.close())

test('Other sites and unknown host names get neither the page nor its key',async()=>{
 const {host,origin}=room
 for(const headers of [{host:'evil.example'},{host:'evil.example:'+room.port},{origin:'http://evil.example'},{origin:'null'},{origin:'http://127.0.0.1:1'},{host:'oda.example',origin}]){
  const r=await room.request({headers})
  assert.equal(r.status,400,JSON.stringify(headers));assert(!r.text.includes(room.key))
 }
 for(const headers of [{},{host,origin},{host:'oda.example',origin:'https://oda.example'}])assert((await room.request({headers})).text.includes(room.key),JSON.stringify(headers))
})

test('Every API call needs the key of the page and POST',async()=>{
 const call=(method,key)=>room.request({method,url:'/api/agents',headers:{'content-length':2,...(key&&{'x-room':key})},body:'{}'})
 for(const [method,key] of [['POST'],['POST','0'.repeat(room.key.length)],['GET',room.key]])assert.equal((await call(method,key)).status,400)
 assert.equal((await call('POST',room.key)).status,200)
})

test('Project files, other windows and the speech model answer only the browser on this computer',async()=>{
 const mine={origin:room.origin},reached=/"(reached|records)"/
 const away=[{},{host:'oda.example',origin:'https://oda.example'},
  // A proxy on this computer, such as "tailscale serve", connects from 127.0.0.1 and passes on any Host and Origin.
  ...['x-forwarded-for','x-forwarded-host','x-real-ip','forwarded','via','tailscale-user-login'].map(name=>({...mine,[name]:'100.64.0.7'}))]
 for(const name of ['studio','orca','brave','room-asr']){
  assert.match((await room.post(name,{op:'minutes'},{headers:mine})).text,reached)
  for(const headers of away){
   const r=await room.post(name,{op:'minutes'},{headers})
   assert.doesNotMatch(r.text,reached,name+' '+JSON.stringify(headers));assert.equal(r.status,400)
  }
 }
 assert.equal((await room.post('agents',{},{headers:away[1]})).status,200,'a named device can still take part')
})

test('Without a setting the server listens on this computer only',()=>{
 const stub=path.join(room.dir,'listen.cjs')
 fs.writeFileSync(stub,'require("node:http").Server.prototype.listen=function(port,host){console.log(host);return this}')
 const hosts=(env,...args)=>{
  const r=spawnSync(process.execPath,['-r',stub,'server/server.cjs',...args],{cwd:room.dir,encoding:'utf8',windowsHide:true,env:{...room.settings,...env}})
  return r.stdout.trim().split(/\r?\n/)
 }
 assert.deepEqual(hosts({}),['127.0.0.1'])
 assert.deepEqual(hosts({BOARDROOM_REMOTE_IP:'100.64.0.1'}),['127.0.0.1','100.64.0.1'])
 assert.deepEqual(hosts({BOARDROOM_REMOTE_IP:'100.64.0.1'},'--preview'),['127.0.0.1'])
})

test('Only the public folder and three are served',async()=>{
 const secret=path.join(room.dir,'.env').replaceAll('\\','/')
 for(const url of ['/three/'+secret,'/three/../../.env','/../.env','/%2e%2e/.env','/..%5c.env','/.env','/server/server.cjs']){
  const r=await room.request({url});assert.equal(r.status,404,url);assert(!r.text.includes('GIZLI'))
 }
 assert.equal((await room.request({url:'/three/build/ornek.js'})).status,200)
})

test('A record cannot leave the records folder',async()=>{
 const files=()=>fs.readdirSync(room.dir,{recursive:true}).sort(),old=files()
 for(const name of ['../kacak-kayit','..\\kacak-kayit','a/kacak-kayit',path.join(room.dir,'kacak-kayit'),'KACAK','abc','a'.repeat(72),undefined])
  assert.equal((await room.post('record',{name,md:'x'})).status,400,name)
 assert.equal((await room.post('record',{name:'gecerli-ad',md:'x',image:jpeg,shot:'../../kacak'})).status,400)
 assert.equal((await room.post('record',{name:'gecerli-ad',md:7})).status,400)
 assert.deepEqual(files(),old)
 assert.equal((await room.post('record',{name:'2026-01-02-0900-toplanti',md:'# Karar',image:jpeg,shot:'1-codex'})).status,200)
 assert.equal(fs.readFileSync(path.join(room.dir,'kayitlar/2026-01-02-0900-toplanti.md'),'utf8'),'# Karar')
})

test('Invalid input never starts a model',async()=>{
 const png='iVBORw0KGgoAAAANSUhEUg=='
 for(const d of [{who:'shell'},{who:'constructor'},{prompt:5},{prompt:'x'.repeat(16001)},{settings:{model:'x & whoami',effort:'low'}},
  {image:'data:image/png;base64,'+png},{image:'data:image/jpeg;base64,'+png},{image:'C:/Windows/win.ini'},{audio:'data:audio/wav;base64,'+png}])
  assert.notEqual((await room.post('turn',{who:'codex',prompt:'x',...d})).status,200,JSON.stringify(d).slice(0,80))
 assert.deepEqual(room.calls(),[]);assert.deepEqual(fs.readdirSync(path.join(room.dir,'work')),[])
})

test('At most three model turns run at once',async()=>{
 const busy=await openRoom({env:{FAKE_CODEX:'hang',FAKE_CLAUDE:'hang',FAKE_AGY:'hang'}}),leave=new AbortController()
 const ask=who=>busy.post('turn',{who,prompt:'x'},{signal:leave.signal}),started=()=>busy.calls().flatMap(c=>c.pids||[])
 const alive=pid=>{try{process.kill(pid,0);return true}catch{return false}}
 try{
  const turns=['codex','claude','gemini'].map(who=>ask(who).catch(e=>e.name))
  await until(()=>started().length===6)
  const fourth=await Promise.race([ask('claude').catch(()=>{}),new Promise(r=>setTimeout(r,4000))])
  assert.match(fourth?.text||'dördüncü tur başladı',/Önce devam eden konuşmayı bitir/)
  leave.abort();assert.deepEqual(await Promise.all(turns),Array(3).fill('AbortError'))
 }finally{leave.abort();await until(()=>!started().some(alive));await busy.close()}
})

test('A media turn opens its own files to Gemini and nothing beside them',t=>{
 const top=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'boardroom-'))),job=path.join(top,'oda','work','is')
 t.after(()=>fs.rmSync(top,{recursive:true,force:true}))
 for(const d of [job,path.join(top,'oda','kayitlar'),path.join(top,'baska')])fs.mkdirSync(d,{recursive:true})
 fs.writeFileSync(path.join(top,'oda','.env'),'x')
 fs.symlinkSync(top,path.join(top,'baglanti'),'junction') // like C:\Documents and Settings, which leads back to our own folder
 const rules=()=>JSON.parse(fs.readFileSync(path.join(job,'agy.json'),'utf8')).permissions
 const closed=file=>rules().deny.map(r=>/^read_file\((.*)\)$/.exec(r)?.[1]).filter(Boolean).some(p=>p==='*'||file===p||file.startsWith(p.replace(/[\\/]$/,'')+path.sep))
 const agent=()=>fs.readFileSync(path.join(job,'.agents/agents/boardroom.md'),'utf8')
 const picture=path.join(job,'view.jpg')
 limits.agy(job,['view.jpg'])
 assert(!closed(picture));assert(agent().includes(picture));assert.match(agent(),/^tools: \["read_file"\]$/m)
 const outside=[path.join(job,'agy.json'),path.join(top,'oda','.env'),path.join(top,'oda','kayitlar','x.md'),path.join(top,'baska','x'),import.meta.filename]
 if(process.platform==='win32')outside.push('C:\\Windows\\win.ini','Z:\\x')
 for(const file of outside)assert(closed(file),file)
 assert(!closed(path.join(top,'baglanti','oda','work','is','view.jpg')))
 limits.agy(job)
 assert(closed(picture),'a turn without media opens no file');assert.match(agent(),/^tools: \[\]$/m)
 for(const rule of ['command(*)','write_file(*)','read_url(*)','mcp(*)'])assert(rules().deny.includes(rule))
 assert.deepEqual(rules().allow,[])
})
