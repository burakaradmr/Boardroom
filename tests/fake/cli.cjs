'use strict'
// Stand-in for the codex, claude and agy programs. FAKE_CODEX, FAKE_CLAUDE and FAKE_AGY choose the behaviour.
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process')
const [who,...args]=process.argv.slice(2),mode=process.env['FAKE_'+who.toUpperCase()]||'ok',has=x=>args.includes(x)
const say=o=>process.stdout.write(typeof o==='string'?o:JSON.stringify(o)+'\n')
const log=o=>process.env.FAKE_LOG&&fs.appendFileSync(process.env.FAKE_LOG,JSON.stringify({who,...o})+'\n')
const end=code=>{process.exitCode=code}
if(args[0]==='login'&&args[1]==='status'){process.stderr.write(mode==='logout'?'Not logged in\n':'Logged in using ChatGPT\n');end(mode==='logout'?1:0)}
else if(args[0]==='auth'){say({loggedIn:mode!=='logout',email:'person@example.com'});end(mode==='logout'?1:0)}
else if(args[0]==='login'){say(mode==='logout'?'Not signed in\n':'Signed in as person@example.com\n');end(mode==='logout'?1:0)}
else if(args[0]==='usage')say({command:{data:{groups:[{name:'Gemini Models',buckets:[{remaining_fraction:mode==='quota'?0:.5,reset_time:'2030-01-01T10:00:00Z'}]}]}}})
else{
 let input=''
 process.stdin.on('data',b=>input+=b).on('end',()=>{
  const prompt=who==='agy'?args[args.indexOf('--print')+1]:input
  log({args,prompt,cwd:process.cwd(),deepseek:'DEEPSEEK_API_KEY' in process.env,files:fs.readdirSync('.')})
  if(mode==='hang'){
   const child=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'inherit'})
   log({pids:[process.pid,child.pid]});setInterval(()=>{},1000);return
  }
  const failed={quota:'Individual quota reached. Resets in 2h16m8s.',logout:'Please run login',broken:'Boom'}[mode]
  const text=/Gizli oylama\./.test(prompt)?'EVET':'Görüş '+who
  if(who==='codex'){
   if(failed)say({type:'error',message:failed})
   else{say({type:'item.completed',item:{type:'agent_message',text}});say({type:'turn.completed'})}
  }else if(who==='claude')say(failed?{is_error:true,result:failed}:{result:text,modelUsage:{'side-model':{outputTokens:2},'claude-opus-5-5':{outputTokens:40}}})
  else say(failed?{status:'ERROR',error:failed}:{status:'SUCCESS',response:text})
  end(failed?1:0)
 })
}
