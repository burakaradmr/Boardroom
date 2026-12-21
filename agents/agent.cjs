'use strict'
// One model turn. The server calls ask() directly. With the optional Herdr runner this file is the worker process.
const fs=require('node:fs'),path=require('node:path')
const cli=require('../server/cli.cjs'),options=require('./agent-options.cjs')
const program={codex:'codex',claude:'claude',gemini:'agy',eye:'agy',sense:'agy'} // Gemini is also Claude's eyes and ears
// Read-only for this session even if the user's own agy settings allow more. Never saved.
const agyLimits=JSON.stringify({permissions:{allow:[],deny:['command(*)','write_file(*)','read_url(*)','execute_url(*)','mcp(*)']}})
function environment(deepseek,model){
 const key=process.env.DEEPSEEK_API_KEY,env=cli.environment()
 if(!deepseek)return env
 if(!key)throw cli.fail('login','DeepSeek için DEEPSEEK_API_KEY tanımlı değil.')
 return {...env,ANTHROPIC_BASE_URL:'https://api.deepseek.com/anthropic',ANTHROPIC_AUTH_TOKEN:key,ANTHROPIC_MODEL:model,ANTHROPIC_DEFAULT_OPUS_MODEL:'deepseek-flash[1m]',ANTHROPIC_DEFAULT_SONNET_MODEL:'deepseek-flash[1m]',ANTHROPIC_DEFAULT_HAIKU_MODEL:'deepseek-flash',CLAUDE_CODE_SUBAGENT_MODEL:'deepseek-flash'}
}
function command(who,{prompt,image,model,effort}){
 if(who==='codex')return {args:['exec','--skip-git-repo-check','-s','read-only','--ephemeral','--disable','apps','--disable','plugins','-c','service_tier="fast"','-c','model_reasoning_effort="'+effort+'"','--json',...(image?['-i','view.jpg']:[]),'-m',model,'-'],input:prompt}
 if(who==='claude')return {args:['-p','--safe-mode','--effort',effort,'--strict-mcp-config','--tools','','--model',model,'--output-format','json','--no-session-persistence'],input:prompt}
 // agy ignores --mode plan when --disable-slash-commands is present, so a leading slash is escaped here instead.
 return {args:['--no-server','--model',model,'--mode','plan','--settings',agyLimits,'--print-timeout','160s','--output-format','json','--print',prompt.replace(/^(?=\s*\/)/,'Metin: ')],input:''}
}
function classify(text){
 const error=text.toLowerCase()
 if(/quota|limit|429/.test(error)){
  const reset=/resets?\s+(?:in|at)?\s*([\w: ,()/+-]{2,40})/i.exec(text)?.[1].trim()
  return cli.fail('quota','Model kullanım sınırına ulaştı.'+(reset?' Yenilenme: '+reset+'.':''))
 }
 return cli.fail(/auth|login|logged|sign.in|401|api key/.test(error)?'login':'failed')
}
function read(who,out,model){
 if(who==='codex'){
  const events=out.trim().split(/\r?\n/).map(line=>JSON.parse(line))
  if(!events.some(e=>e.type==='turn.completed'))throw Error(events.find(e=>e.type==='error')?.message||'Tur tamamlanmadı')
  return {text:events.filter(e=>e.type==='item.completed'&&e.item.type==='agent_message').map(e=>e.item.text).join('\n'),model}
 }
 const j=JSON.parse(out)
 if(who==='claude'){
  const used=Object.keys(j.modelUsage||{})
  if(j.is_error||!used.length)throw Error(j.is_error?String(j.result):'Claude koltuğu modeli doğrulanamadı')
  // Claude Code may use a small model for side work. Name the one that wrote the answer.
  const main=used.includes(model)?model:used.sort((a,b)=>(j.modelUsage[b].outputTokens||0)-(j.modelUsage[a].outputTokens||0))[0]
  return {text:j.result,model:main}
 }
 if(j.status!=='SUCCESS')throw Error(j.error||'Gemini yanıt vermedi')
 return {text:j.response,model}
}
async function ask({who,prompt,image,settings},{cwd,signal,timeout=190000}={}){
 if(!Object.hasOwn(program,who))throw cli.fail('failed')
 const config=options.select(who,settings),effort=config?.effort||'low'
 const model=program[who]==='agy'?(config?config.model+'-'+effort:'gemini-4-neon-low'):config.model
 const env=environment(who==='claude'&&model.startsWith('deepseek'),model)
 const {args,input}=command(who,{prompt,image,model,effort})
 const {code,out,err}=await cli.run(program[who],args,{cwd,input,signal,timeout,env})
 try{
  const answer=read(who,out,model)
  if(code!==0||!answer.text?.trim())throw Error('Boş yanıt')
  return {text:answer.text.trim().slice(0,2200),model:answer.model,effort}
 }catch(e){throw classify(err+' '+(e instanceof SyntaxError?out.slice(-2000):e.message))}
}
module.exports={ask,classify,command,program}
if(require.main===module){
 const finish=value=>{fs.writeFileSync('result.tmp',JSON.stringify(value));fs.renameSync('result.tmp','reply.json')}
 cli.loadEnv()
 ask(JSON.parse(fs.readFileSync('request.json','utf8')),{cwd:path.resolve('.')}).then(finish,e=>finish({error:e.message,code:e.code||'failed'}))
}
