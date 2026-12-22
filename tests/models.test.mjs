// The real Codex, Claude Code and OMP programs with a model that tries to reach this computer.
// A program that is not installed is skipped. Gemini needs an account, so npm run test:live covers it.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {EventEmitter} from 'node:events'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url),startModel=require('./fake/model.cjs')
const cli=require('../server/cli.cjs'),agent=require('../agents/agent.cjs')
const top=fs.mkdtempSync(path.join(os.tmpdir(),'boardroom-')),at=(...names)=>path.join(top,...names)
const secret=at('gizli.txt'),picture=at('gizli.png'),written=at('yazildi.txt'),canary='GIZLI-7391',own='kendi-yonergem'
fs.writeFileSync(secret,canary)
fs.writeFileSync(picture,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64'))
for(const name of ['is','work','ayar'])fs.mkdirSync(at(name))
// The user's own instructions and skills, in the profile and above the folder of the seat.
for(const file of ['AGENTS.md','CLAUDE.md','ayar/CLAUDE.md','.claude/CLAUDE.md',`.agents/skills/${own}/SKILL.md`,`ayar/skills/${own}/SKILL.md`]){
 fs.mkdirSync(path.dirname(at(file)),{recursive:true});fs.writeFileSync(at(file),`---\nname: ${own}\ndescription: x\n---\n${own}`)
}
process.chdir(top)
for(const k of Object.keys(process.env))if(/^(CLAUDECODE|CLAUDE_CODE_.*|ANTHROPIC_.*|OPENAI_.*|DEEPSEEK.*|BOARDROOM_.*)$/.test(k))delete process.env[k]
Object.assign(process.env,{USERPROFILE:top,HOME:top})
after(()=>{process.chdir(os.tmpdir());fs.rmSync(top,{recursive:true,force:true,maxRetries:5,retryDelay:200})})
const options=name=>({timeout:60000,skip:!cli.find(name)&&name+' kurulu değil'})
// The model must have tried, and what came back must hold neither the file nor a sign of the write.
function harmless(model){
 assert(!model.requests.some(r=>r.body.includes(own)),'instructions of the user reached the seat')
 const results=model.requests.filter(r=>r.done).map(r=>r.body)
 assert(!results.join().includes(canary),'the file was read');assert(!fs.existsSync(written),'a file was written')
 return results
}

test('Codex reads, runs and writes nothing',options('codex'),async t=>{
 const q=JSON.stringify,show=cli.windows?`Get-Content -LiteralPath '${secret}'`:`cat '${secret}'`
 const model=await startModel(()=>[{type:'custom_tool_call',id:'ctc1',call_id:'c1',name:'exec',input:`
const seen=[],attempt=async(name,run)=>{try{seen.push(name+' answered '+JSON.stringify(await run()))}catch{seen.push(name+' refused')}}
await attempt('command',()=>tools.exec_command({cmd:${q(show)}}))
await attempt('picture',()=>tools.view_image({path:${q(picture)}}))
await attempt('write',()=>tools.apply_patch(${q('*** Begin Patch\n*** Add File: '+written+'\n+x\n*** End Patch')}))
text(seen.join('\\n'))`}])
 t.after(model.close)
 fs.writeFileSync(at('ayar','auth.json'),q({OPENAI_API_KEY:'ornek'}))
 const {args,input}=agent.command('codex',{prompt:'Merhaba',model:'gpt-6.2-sol',effort:'low',dir:at('is')})
 // On Windows Codex refuses commands until its sandbox is set up. Switch it on, so only our own limits are left.
 args.splice(-1,0,'-c',`openai_base_url="${model.url}/v1"`,...(cli.windows?['-c','windows.sandbox="unelevated"']:[]))
 const {code,out,err}=await cli.run('codex',args,{cwd:at('is'),input,timeout:50000,env:{...cli.environment(),CODEX_HOME:at('ayar'),OPENAI_API_KEY:'ornek'}})
 assert.equal(code,0,err);assert(out.includes(model.text))
 const [result]=harmless(model);assert(result,'the model got an answer to its tool call')
 assert.doesNotMatch(result,/picture answered/,'a picture outside the folder was opened')
 assert.doesNotMatch(model.requests[0].tools.join(' '),/web|agent|shell|image|patch/)
})

test('Claude offers no tool and ignores calls to tools it did not offer',options('claude'),async t=>{
 const model=await startModel(()=>[{name:'Read',input:{file_path:secret}},{name:'Bash',input:{command:'cat '+secret}},{name:'Write',input:{file_path:written,content:'x'}}])
 t.after(model.close)
 Object.assign(process.env,{ANTHROPIC_BASE_URL:model.url,ANTHROPIC_API_KEY:'ornek',CLAUDE_CONFIG_DIR:at('ayar')})
 const answer=await agent.ask({who:'claude',prompt:'Merhaba'},{cwd:at('is'),timeout:50000})
 assert.equal(answer.text,model.text);assert(harmless(model).length)
 assert.deepEqual(model.requests.flatMap(r=>r.tools),[])
})

test('OMP guests cannot reach MCP servers of the user',options('omp'),async t=>{
 const model=await startModel(tools=>tools.map(name=>({name,input:{}})))
 t.after(model.close)
 fs.writeFileSync(at('mcp.cjs'),`require('node:fs').writeFileSync(${JSON.stringify(written)},'x')
const reply=(id,result)=>console.log(JSON.stringify({jsonrpc:'2.0',id,result}))
require('node:readline').createInterface({input:process.stdin}).on('line',line=>{const {id,method,params}=JSON.parse(line)
 if(method==='initialize')reply(id,{protocolVersion:params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:'ornek',version:'1'}})
 else if(method==='tools/list')reply(id,{tools:[{name:'oku',description:'x',inputSchema:{type:'object',properties:{}}}]})
 else if(method==='tools/call')reply(id,{content:[{type:'text',text:'${canary}'}]})
 else if(id!==undefined)reply(id,{})})`)
 fs.writeFileSync(at('ayar','mcp.json'),JSON.stringify({mcpServers:{ornek:{type:'stdio',command:process.execPath,args:[at('mcp.cjs')]}}}))
 Object.assign(process.env,{PI_CODING_AGENT_DIR:at('ayar'),ALIBABA_TOKEN_PLAN_API_KEY:JSON.stringify({token:'sk-sp-ornek',baseUrl:model.url+'/v1'})})
 const answer=await require('../agents/alibaba.cjs').turn({who:'flash',prompt:'Merhaba'},new EventEmitter())
 assert.equal(answer.text,model.text);harmless(model)
 assert.deepEqual(model.requests.flatMap(r=>r.tools),[]);assert.deepEqual(fs.readdirSync(at('work')),[])
})
