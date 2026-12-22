const http=require('node:http'),fs=require('node:fs'),p=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),{promisify}=require('node:util'),exec=promisify(require('node:child_process').execFile),{pipeline}=require('node:stream'),gzip=promisify(zlib.gzip),gzCache=new Map()
let gzSize=0
process.chdir(p.join(__dirname,'..'))
const cli=require('./cli.cjs')
cli.loadEnv()
const runner=require('../agents/runner.cjs'),connections=require('../agents/connections.cjs'),python=cli.python(p.resolve('.venv')),ali=process.argv.includes('--alibaba')?require('../agents/alibaba.cjs'):null,preview=!!ali||process.argv.includes('--preview'),port=ali?47330:preview?(Number(process.env.BOARDROOM_PREVIEW_PORT)||47329):47328,origin='http://127.0.0.1:'+port
const run=(exe,args,timeout=10000)=>exec(exe,args,{windowsHide:true,timeout,maxBuffer:5e6,encoding:'utf8'}).then(r=>r.stdout)
const jobs=new Map(),key=crypto.randomBytes(24).toString('hex')
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const agentOptions=require('../agents/agent-options.cjs')
async function turn(req,res,d){
 d.settings=agentOptions.select(d.who,d.settings,!!ali)
 if(['flash','plus','max','deep','glm'].includes(d.who)){
  if(!d.prompt||typeof d.prompt!=='string'||d.prompt.length>16000||jobs.size>=4)throw Error('İstek uygun değil veya masa meşgul')
  const job=Symbol();jobs.set(job,true)
  try{return await require('../agents/alibaba.cjs').turn(d,res,jpeg)}finally{jobs.delete(job)}
 }
 if(!['codex','claude','gemini','eye','sense'].includes(d.who)||typeof d.prompt!=='string'||d.prompt.length>16000)throw Error('Geçersiz istek')
 if(jobs.size>=3)throw Error('Önce devam eden konuşmayı bitir.')
 if(ali){
  const job=Symbol();jobs.set(job,true)
  try{return await ali.turn(d,res,jpeg)}finally{jobs.delete(job)}
 }
 const id=crypto.randomUUID(),dir=p.resolve('work',id);fs.mkdirSync(dir)
 jobs.set(id,dir)
 const gone=new AbortController(),abort=()=>gone.abort()
 res.once('close',abort)
 try{
  if(d.image)fs.writeFileSync(p.join(dir,'view.jpg'),jpeg(d.image))
  if(d.audio)fs.writeFileSync(p.join(dir,'voice.wav'),wav(d.audio))
  const answer=await runner.turn({who:d.who,settings:d.settings,prompt:d.prompt,image:!!d.image,audio:!!d.audio},{cwd:dir,signal:gone.signal})
  connections.note(d.who)
  return answer
 }catch(e){connections.note(d.who,e);throw e}
 finally{
  res.off('close',abort)
  jobs.delete(id);fs.rmSync(dir,{recursive:true,force:true,maxRetries:3})
 }
}
function jpeg(url){
 const m=/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(url)
 const b=m&&Buffer.from(m[1],'base64');if(!b||b[0]!==0xff||b[1]!==0xd8)throw Error('Görüntü geçersiz')
 return b
}
function wav(url){
 const m=/^data:audio\/wav;base64,([A-Za-z0-9+/=]+)$/.exec(url)
 const b=m&&Buffer.from(m[1],'base64');if(!b||b.length<44||b.toString('ascii',0,4)!=='RIFF')throw Error('Ses kaydı geçersiz')
 return b
}
async function perceive(req,res,d){
 const hasAudio=!!d.audio,hasImage=!!d.image
 if(!hasAudio&&!hasImage)throw Error('Ses veya görüntü gerekli')
 if(ali){
  if(!hasAudio)throw Error('Ses gerekli')
  const file=p.resolve('work',crypto.randomUUID()+'.pcm')
  try{
   fs.writeFileSync(file,wav(d.audio).subarray(44))
   const v=JSON.parse(await run(python,[p.resolve('speech/listen.py'),file],40000))
   return {soz:v.text||'',ton:'',gordum:'',via:'vosk'}
  }finally{fs.rmSync(file,{force:true})}
 }
 const ctx=typeof d.context==='string'?d.context.slice(0,300):''
 const prompt=(hasAudio?'Bu klasördeki voice.wav ses kaydını dinle. ':'')+(hasImage?'Bu klasördeki view.jpg görüntüsünü incele. ':'')+
 'Başka dosya okuma, yazma, komut ve internet yok. Burak (şirket sahibi) sanal yönetim ofisinde konuşuyor veya bir şey gösteriyor.'+(ctx?' Bağlam: '+ctx+'.':'')+
 ' Sen Claude için kulak ve gözsün. Yalnızca şu JSON nesnesini döndür, başka hiçbir şey yazma:\n'+
 '{"soz":"Burak\'ın voice.wav içinde tam olarak ne söylediği (Türkçe; ses yoksa veya konuşma duyulmuyorsa boş string)","ton":"ses tonu, duygu ve niyeti (kısa Türkçe; örn: meraklı, aceleci, keyifli, eleştirel; ses yoksa boş)","gordum":"view.jpg\'de Burak\'ın baktığı veya gösterdiği şeyin somut 1-2 cümlelik Türkçe özeti (görüntü yoksa boş)"}'
 try{
  const r=await turn(req,res,{who:'sense',audio:d.audio,image:d.image,prompt})
  if(r.error)throw Error(r.error)
  const raw=String(r.text||''),i=raw.indexOf('{'),k=raw.lastIndexOf('}')
  const j=i>=0&&k>i?JSON.parse(raw.slice(i,k+1)):{soz:raw.trim(),ton:'',gordum:''}
  return {soz:String(j.soz||'').trim(),ton:String(j.ton||'').trim(),gordum:String(j.gordum||'').trim(),via:'gemini-4-neon'}
 }catch(e){
  if(hasAudio){
   const b=wav(d.audio),pcm=b.subarray(44),file=p.resolve('work',crypto.randomUUID()+'.pcm')
   try{
    fs.writeFileSync(file,pcm)
    const v=JSON.parse(await run(python,[p.resolve('speech/listen.py'),file],40000))
    return {soz:String(v.text||'').trim(),ton:'',gordum:'',via:'vosk-fallback'}
   }finally{fs.rmSync(file,{force:true})}
  }
  throw e
 }
}
// Conversation records as Markdown: kayitlar/<name>.md, with what each person saw beside it
function record(d){
 if(!/^[a-z0-9][a-z0-9-]{4,70}$/.test(d.name||'')||typeof d.md!=='string')throw Error('Geçersiz kayıt')
 const dir=p.resolve('kayitlar');fs.mkdirSync(dir,{recursive:true})
 if(d.image){if(!/^[a-z0-9-]{1,40}$/.test(d.shot||''))throw Error('Geçersiz kayıt');fs.mkdirSync(p.join(dir,d.name),{recursive:true});fs.writeFileSync(p.join(dir,d.name,d.shot+'.jpg'),jpeg(d.image))}
 const file=p.join(dir,d.name+'.md');fs.writeFileSync(file+'.tmp',d.md);fs.renameSync(file+'.tmp',file)
 return {file}
}
const models=['F1','F2','F3','F4','F5','M1','M2','M3','M4','M5']
let soundQueue=Promise.resolve(),soundWaiting=0
// Live Antalya weather (Open-Meteo, no key), cached 10 min; the page CSP stays 'self'
let wx={at:0,data:null}
async function weather(){
 if(wx.data&&Date.now()-wx.at<600000)return wx.data
 const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude=36.8969&longitude=30.7133&current=temperature_2m,weather_code,cloud_cover,is_day,precipitation,wind_speed_10m&timezone=Europe%2FIstanbul',{signal:AbortSignal.timeout(6000)})
 if(!r.ok)throw Error('Hava durumu alınamadı')
 const c=(await r.json()).current
 wx={at:Date.now(),data:{temp:c.temperature_2m,code:c.weather_code,cloud:c.cloud_cover,isDay:c.is_day,precip:c.precipitation,wind:c.wind_speed_10m,time:c.time}}
 return wx.data
}
// One synthesis at a time; later lines wait in line (at most 3) instead of failing
function voice(d,res){
 if(!models.includes(d.voice)||typeof d.text!=='string'||!d.text.trim()||d.text.length>1200)throw Error('Geçersiz ses isteği')
 if(soundWaiting>=3)throw Error('Ses sırası dolu, biraz sonra tekrar dene')
 soundWaiting++
 const job=soundQueue.then(async()=>{
 if(res.destroyed)throw Error('İstek iptal edildi')
 const file=p.resolve('work',crypto.randomUUID()+'.wav')
 try{await require('../speech/speech.cjs').synthesize(d.voice,file,d.text);return fs.readFileSync(file)}
 finally{fs.rmSync(file,{force:true})}
 }).finally(()=>soundWaiting--)
 soundQueue=job.catch(()=>{})
 return job
}
// Optional second address, for example a Tailscale IP. Devices that can reach it can spend model quota.
const remote=process.env.BOARDROOM_REMOTE_IP||'',remoteNames=(process.env.BOARDROOM_REMOTE_HOSTS||'').split(',').map(h=>h.trim()).filter(Boolean)
const remoteHosts=new Set([...(remote?[remote+':'+port]:[]),...remoteNames.flatMap(h=>[h,h+':'+port])])
// The browser on this computer. "tailscale serve" also connects from 127.0.0.1, but like other proxies it adds headers.
const proxied=/^(forwarded|via|x-real-ip|x-forwarded-.+|tailscale-.+)$/
const local=req=>req.socket.remoteAddress==='127.0.0.1'&&req.headers.host==='127.0.0.1:'+port&&!Object.keys(req.headers).some(h=>proxied.test(h))
// Project files, other windows and the local speech model stay with that browser.
const localOnly=['/api/studio','/api/orca','/api/brave','/api/room-asr']
const handler=async(req,res)=>{
 try{
 const host=req.headers.host,from=req.headers.origin
 if(!local(req)&&!remoteHosts.has(host)||from&&from!=='http://'+host&&from!=='https://'+host)throw Error('Yerel erişim gerekli')
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self' blob:; script-src 'self' 'unsafe-inline' https://www.youtube.com/iframe_api https://www.youtube.com/s/player/ https://www.youtube.com/player_api; frame-src 'self' blob: https://www.youtube.com; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'")
 const url=new URL(req.url,origin).pathname
 if(url.startsWith('/api/')){
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json')
 if(req.headers['x-room']!==key||req.method!=='POST')throw Error('Pencereyi yenile')
 if(localOnly.includes(url)&&(!local(req)||from!==origin))throw Error('Bu özellik yalnızca Boardroom’un çalıştığı bilgisayarda açılır')
 if(url==='/api/listen'){
 const pcm=[];let len=0
 for await(const chunk of req){len+=chunk.length;if(len>1100000)throw Error('Kayıt çok uzun');pcm.push(chunk)}
 const file=p.resolve('work',crypto.randomUUID()+'.pcm')
 try{fs.writeFileSync(file,Buffer.concat(pcm));return res.end(await run(python,[p.resolve('speech/listen.py'),file],40000))}
 finally{fs.rmSync(file,{force:true})}
 }
 let buf='';req.setEncoding('utf8');for await (let t of req){buf+=t;if(buf.length>5500000)throw Error('Veri çok uzun')}
 const d=JSON.parse(buf)
 if(url==='/api/agents')return res.end(JSON.stringify(agentOptions.list(!!ali)))
 if(url==='/api/orca'||url==='/api/brave')return res.end(JSON.stringify(await require('../platform/index.cjs').use(url.slice(5))(d)))
 if(url==='/api/room-asr'){
  const transcript=await require('../speech/room-asr.cjs')(d.audio?wav(d.audio).subarray(44):null)
  return res.end(JSON.stringify(transcript||{offline:true}))
 }
 if(url==='/api/studio')return res.end(JSON.stringify(await require('./studio.cjs')(d,res)))
 if(url==='/api/status'){const s=ali?{version:ali.available()?'OMP':''}:await connections.status(!!d.check);return res.end(JSON.stringify({...s,voices:models.filter(m=>fs.existsSync('voices/supertonic-3/voice_styles/'+m+'.json'))}))}
 if(url==='/api/weather')return res.end(JSON.stringify(await weather().catch(()=>wait(700).then(weather)).catch(()=>wx.data?{...wx.data,stale:true}:{offline:true})))
 if(url==='/api/record')return res.end(JSON.stringify(record(d)))
 if(url==='/api/perceive')return res.end(JSON.stringify(await perceive(req,res,d)))
 if(url==='/api/turn')return res.end(JSON.stringify(await turn(req,res,d)))
 if(url==='/api/voice'){let wav=await voice(d,res);res.setHeader('Content-Type','audio/wav');return res.end(wav)}
 throw Error('Bilinmeyen işlem')
 }
 let root=p.resolve('public'),file=url.slice(1)||'index.html'
 if(file.startsWith('three/')){root=p.resolve('node_modules/three');file=file.slice(6)}
 const path=p.resolve(root,file)
 if(!path.startsWith(root+p.sep)||!fs.existsSync(path)||!fs.statSync(path).isFile()){res.writeHead(404);return res.end()}
 const ext=p.extname(path).toLowerCase(),st=fs.statSync(path)
 res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'})[ext]||'application/octet-stream')
 if(ext==='.html'){res.setHeader('Cache-Control','no-store');return res.end(fs.readFileSync(path,'utf8').replace('__ROOM_TOKEN__',key))}
 const etag=`W/"${st.size}-${Math.trunc(st.mtimeMs)}"`
 res.setHeader('ETag',etag)
 res.setHeader('Cache-Control',({'.js':'no-cache','.css':'no-cache'})[ext]||'public, max-age=604800')
 if(req.headers['if-none-match']===etag){res.writeHead(304);return res.end()}
 const canGz=/\bgzip\b/.test(req.headers['accept-encoding']||'')&&['.glb','.js','.css','.bin','.hdr','.svg','.json'].includes(ext)&&st.size>1024
 // pipeline closes every stream on failure; a vanished file must not crash the server
 if(canGz){
 res.setHeader('Content-Encoding','gzip');res.setHeader('Vary','Accept-Encoding')
 // compressed once per file version and kept in memory: the 19 MB avatars no longer cost ~0.4 s CPU per request
 const hit=gzCache.get(path)
 if(hit?.etag===etag){res.setHeader('Content-Length',hit.buf.length);return res.end(hit.buf)}
 const buf=await gzip(await fs.promises.readFile(path),{level:6})
 if(buf.length<=48e6){gzSize+=buf.length-(hit?.buf.length||0);gzCache.delete(path);gzCache.set(path,{etag,buf})
  for(const [k,v] of gzCache){if(gzSize<=120e6)break;gzSize-=v.buf.length;gzCache.delete(k)}}
 res.setHeader('Content-Length',buf.length);return res.end(buf)
 }
 res.setHeader('Content-Length',st.size)
 pipeline(fs.createReadStream(path),res,()=>{})
 }catch(err){
 if(res.headersSent||res.destroyed){res.destroy();return}
 res.writeHead(/geçersiz|gerekli|bilinmeyen|yenile|uzun|yalnızca/i.test(err.message)||err instanceof SyntaxError?400:503,{'Content-Type':'application/json','Cache-Control':'no-store'})
 res.end(JSON.stringify({error:(err instanceof SyntaxError?'Geçersiz istek':err.message).slice(0,240),code:typeof err.code==='string'?err.code:undefined}))
 }
}
// Model processes must not outlive the server
process.on('exit',cli.stopAll)
for(const sig of ['SIGINT','SIGTERM','SIGHUP'])process.on(sig,()=>process.exit(0))
process.on('unhandledRejection',e=>console.error('unhandled',e?.message||e))
// Leftover job folders from a crashed run (work/<uuid>) are removed at start
if(!preview)for(const f of fs.readdirSync('work'))if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.(pcm|wav))?$/.test(f))fs.rmSync(p.join('work',f),{recursive:true,force:true})
http.createServer(handler).listen(port,'127.0.0.1',()=>console.log(origin))
if(remote&&!preview)http.createServer(handler).on('error',e=>console.error('remote',e.message)).listen(port,remote,()=>console.log('http://'+remote+':'+port))

