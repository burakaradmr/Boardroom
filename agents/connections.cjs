'use strict'
// Which seats can be used on this computer. Each CLI reports its own sign-in; no credential is read or stored here.
const cli=require('../server/cli.cjs'),runner=require('./runner.cjs'),agentOptions=require('./agent-options.cjs')
const npm=pkg=>'npm install -g '+pkg
const guide={
 codex:{program:'codex',install:npm('@openai/codex'),login:'codex login'},
 claude:{program:'claude',install:npm('@anthropic-ai/claude-code'),login:'claude auth login'},
 gemini:{program:'agy',install:cli.windows?'irm https://antigravity.google/cli/install.ps1 | iex':'curl -fsSL https://antigravity.google/cli/install.sh | bash',login:'agy login'}
}
const limited=new Map()
const call=(program,args)=>cli.run(program,args,{timeout:12000})
const probe={
 async codex(){const {code,err,out}=await call('codex',['login','status']);return code===0?'ready':/not logged in/i.test(err+out)?'login':'unknown'},
 async claude(){
  if(agentOptions.list().claude.model.startsWith('deepseek'))return process.env.DEEPSEEK_API_KEY?'ready':'login'
  // The output also names the account. Only the yes or no answer is used.
  try{return JSON.parse((await call('claude',['auth','status'])).out).loggedIn?'ready':'login'}catch{return 'unknown'}
 },
 async gemini(){
  const {code,out,err}=await call('agy',['login','--status'])
  if(code!==0)return /flag provided|unknown/i.test(out+err)?'unknown':'login'
  try{
   const groups=JSON.parse((await call('agy',['usage','--json'])).out).command.data.groups
   const spent=groups.find(g=>/gemini/i.test(g.name)).buckets.find(b=>!b.disabled&&b.remaining_fraction===0)
   return spent?{state:'quota',until:spent.reset_time}:'ready'
  }catch{return 'ready'} // quota is not reported for API key sign-in
 }
}
async function check(who){
 const {program,install,login}=guide[who]
 let result
 if(!cli.find(program))result={state:'missing'}
 else{
  const r=await probe[who]().catch(()=>'unknown')
  result=typeof r==='string'?{state:r}:r
  if(result.state==='ready'&&limited.has(who))result={state:'quota',detail:limited.get(who)}
 }
 return {...result,install,login}
}
let last,pending
async function refresh(){
 const up=runner.available(),who=Object.keys(guide)
 const agents=Object.fromEntries(await Promise.all(who.map(async k=>[k,await check(k)])))
 const ready=up?who.filter(k=>['ready','unknown'].includes(agents[k].state)).length:0
 last={at:Date.now(),value:{version:ready?ready+' ajan hazır':'',runner:runner.name(),runnerReady:up,agents,guests:!!cli.find('omp')}}
 return last.value
}
// The first call waits. Later calls answer at once and renew an old result in the background.
function status(force){
 if(force)limited.clear()
 if(force||!last||Date.now()-last.at>60000)pending??=refresh().finally(()=>{pending=null})
 return force||!last?pending:Promise.resolve(last.value)
}
function note(who,error){
 if(!guide[who])return
 if(!error){if(limited.delete(who))last=null;return}
 if(error.code==='quota')limited.set(who,error.message)
 if(['quota','login','missing'].includes(error.code))last=null
}
module.exports={status,note}
