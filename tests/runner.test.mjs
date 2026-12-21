import {test,after,beforeEach} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url),root=path.resolve(import.meta.dirname,'..')
const install=require('./fake/install.cjs'),cli=require('../server/cli.cjs'),agent=require('../agents/agent.cjs')
const all=install(),some=install(['codex','claude']),log=path.join(all.dir,'calls.log')
const before={...process.env}
const calls=()=>fs.existsSync(log)?fs.readFileSync(log,'utf8').trim().split('\n').map(s=>JSON.parse(s)):[]
const alive=pid=>{try{process.kill(pid,0);return true}catch{return false}}
const until=async(check,ms=15000)=>{const end=Date.now()+ms;while(Date.now()<end){const v=await check();if(v)return v;await new Promise(r=>setTimeout(r,100))}throw Error('Süre doldu')}
function reset(dir=all.dir){
 for(const k of Object.keys(process.env))if(/^(FAKE_|BOARDROOM_|DEEPSEEK)/.test(k))delete process.env[k]
 process.env.PATH=dir;process.env.FAKE_LOG=log;fs.rmSync(log,{force:true})
}
beforeEach(()=>reset())
after(()=>{cli.stopAll();process.env.PATH=before.PATH??before.Path;all.remove();some.remove()})
const options={cwd:all.dir,timeout:20000}

test('CLIs are found on PATH only, and npm wrappers run without a shell',()=>{
 for(const name of ['codex','claude','agy'])assert(cli.find(name),name)
 assert.equal(cli.find('hc'),null,'the test PATH has no Herdr')
 if(cli.windows)assert.deepEqual(cli.find('codex'),{file:process.execPath,args:[path.join(all.dir,'codex-entry.cjs')]})
 assert.equal(cli.find('codex',{...process.env,PATH:['.','',some.dir+'-yok'].join(path.delimiter)}),null)
})

test('Every seat answers and stays read-only',async()=>{
 process.env.DEEPSEEK_API_KEY='sample'
 const odd='Soru "tırnak" & %PATH% $(whoami) `x` | \\ son\nikinci satır'
 for(const who of ['codex','claude','gemini'])assert.match((await agent.ask({who,prompt:odd},options)).text,/Görüş/)
 const [codex,claude,agy]=calls()
 assert.equal((await agent.ask({who:'claude',prompt:'x'},options)).model,'claude-opus-5-5','side models are not named')
 for(const c of [codex,claude,agy]){assert.equal(c.prompt,odd);assert.equal(c.deepseek,false)}
 const next=(c,flag)=>c.args[c.args.indexOf(flag)+1]
 assert.equal(next(codex,'-s'),'read-only')
 assert.equal(next(claude,'--tools'),'');assert(claude.args.includes('--safe-mode')&&claude.args.includes('--strict-mcp-config'))
 assert.equal(next(agy,'--mode'),'plan')
 assert(!agy.args.includes('--disable-slash-commands'),'that flag turns plan mode off')
 const {deny}=JSON.parse(next(agy,'--settings')).permissions
 for(const rule of ['command(*)','write_file(*)'])assert(deny.includes(rule))
 await agent.ask({who:'gemini',prompt:'/model x'},options)
 assert.equal(calls().at(-1).prompt,'Metin: /model x')
})

test('Missing program, sign-in, quota and other failures are told apart',async()=>{
 const code=async(who,mode)=>{process.env['FAKE_'+({gemini:'AGY'}[who]||who.toUpperCase())]=mode;try{await agent.ask({who,prompt:'x'},options)}catch(e){return e}}
 for(const who of ['codex','claude','gemini']){
  const quota=await code(who,'quota')
  assert.equal(quota.code,'quota');assert.match(quota.message,/kullanım sınırına.*2h16m8s/)
  assert.equal((await code(who,'logout')).code,'login')
  assert.equal((await code(who,'broken')).code,'failed')
 }
 reset(some.dir)
 await assert.rejects(agent.ask({who:'gemini',prompt:'x'},options),{code:'missing'})
})

test('Timeout and cancel stop the whole process tree',async()=>{
 for(const who of ['codex','claude','gemini'])process.env['FAKE_'+(who==='gemini'?'AGY':who.toUpperCase())]='hang'
 const pids=()=>calls().findLast(c=>c.pids)?.pids
 await assert.rejects(agent.ask({who:'codex',prompt:'x'},{...options,timeout:2500}),{code:'timeout'})
 await until(()=>pids()&&!pids().some(alive))
 fs.rmSync(log)
 const stop=new AbortController(),turn=agent.ask({who:'claude',prompt:'x'},{...options,signal:stop.signal})
 const result=assert.rejects(turn,{code:'cancelled'})
 const started=await until(pids);assert(started.every(alive))
 stop.abort();await result
 await until(()=>!started.some(alive))
})

test('Connection check reports each seat without account details',async()=>{
 const connections=require('../agents/connections.cjs')
 const states=async()=>Object.fromEntries(Object.entries((await connections.status(true)).agents).map(([k,v])=>[k,v.state]))
 assert.deepEqual(await states(),{codex:'ready',claude:'ready',gemini:'ready'})
 process.env.FAKE_CODEX='logout';process.env.FAKE_AGY='quota'
 const s=await connections.status(true)
 assert.deepEqual([s.agents.codex.state,s.agents.claude.state,s.agents.gemini.state],['login','ready','quota'])
 assert.equal(s.agents.gemini.until,'2030-01-01T10:00:00Z');assert.match(s.version,/^1 /)
 assert(!JSON.stringify(s).includes('example.com'))
 connections.note('claude',cli.fail('quota'))
 assert.equal((await connections.status()).agents.claude.state,'quota')
 reset(some.dir)
 assert.equal((await connections.status(true)).agents.gemini.state,'missing')
 process.env.BOARDROOM_RUNNER='herdr'
 const h=await connections.status(true)
 assert.equal(h.runnerReady,false);assert.equal(h.version,'')
})

test('The server runs turns without Herdr, cleans up and stops abandoned models',async t=>{
 const base='http://127.0.0.1:47351',work=path.join(root,'work')
 const jobs=()=>fs.readdirSync(work).filter(f=>/^[0-9a-f]{8}-/.test(f)&&!f.includes('.')),old=new Set(jobs())
 const server=spawn(process.execPath,['server/server.cjs','--preview'],{cwd:root,windowsHide:true,env:{...process.env,BOARDROOM_PREVIEW_PORT:'47351',FAKE_AGY:'hang'}})
 t.after(()=>server.kill())
 await once(server.stdout,'data')
 const key=/name="room" content="([^"]+)/.exec(await (await fetch(base)).text())[1]
 const post=(url,data,signal)=>fetch(base+'/api/'+url,{method:'POST',headers:{'x-room':key},body:JSON.stringify(data),signal}).then(r=>r.json())
 const s=await post('status',{});assert.equal(s.runner,'direct');assert.match(s.version,/^3 /)
 const image='data:image/jpeg;base64,'+Buffer.from([255,216,255,217]).toString('base64')
 const answers=await Promise.all([post('turn',{who:'codex',prompt:'x',image}),post('turn',{who:'claude',prompt:'x'})])
 assert(answers.every(a=>/Görüş/.test(a.text)),JSON.stringify(answers))
 const call=calls().find(c=>c.who==='codex');assert.deepEqual(call.files,['view.jpg']);assert(call.args.includes('view.jpg'))
 const leave=new AbortController(),turn=post('turn',{who:'gemini',prompt:'x'},leave.signal).catch(e=>e.name)
 const pids=(await until(()=>calls().find(c=>c.pids))).pids
 leave.abort();assert.equal(await turn,'AbortError')
 await until(()=>!pids.some(alive))
 await until(()=>jobs().every(f=>old.has(f)))
})
