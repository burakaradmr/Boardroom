const cli=require('../server/cli.cjs')
const fs=require('node:fs'),path=require('node:path')
const provider='alibaba-token-plan'
const models={flash:'qwen3.8-flash',plus:'qwen3.7-plus',max:'qwen3.8-max',deep:'deepseek-v4.1-flash-1214',glm:'glm-5.4',codex:'qwen3.8-flash',claude:'qwen3.7-plus',gemini:'qwen3.8-max',eye:'qwen3.8-flash'}
async function turn(d,res,jpeg){
 const model=d.settings?.model||models[d.who],effort=d.settings?.effort||(model?.endsWith('max')?'low':'off')
 if(!model)throw Error('Bu koltuk için model seçilmedi.')
 const dir=fs.mkdtempSync(path.resolve('work','qwen-'))
 const config=path.join(dir,'.omp')
 const settings=path.join(config,'mcp.json')
 try{
  // Disable unrelated MCP catalogs only for this isolated meeting turn.
  fs.mkdirSync(config)
  fs.writeFileSync(settings,JSON.stringify({mcpServers:{rea:{disabled:true},tuval:{disabled:true}}}))
  const alias={flash:'Qwen Flash',plus:'Qwen Plus',max:'Qwen Max',deep:'DeepSeek',glm:'GLM',codex:'Qwen Flash',claude:'Qwen Plus',gemini:'Qwen Max',eye:'Qwen Flash'}[d.who]
  const args=['--system-prompt','You are '+alias+', a friendly Turkish-speaking guest in a boardroom. Reply briefly in Turkish. Never perform actions or call tools.','--no-rules','--no-prewalk','--no-title','-p','--mode','json','--model',provider+'/'+model,'--thinking',effort,'--no-tools','--no-session','--no-context-files','--no-skills','--no-extensions','--no-lsp']
  if(d.image){
   fs.writeFileSync(path.join(dir,'view.jpg'),jpeg(d.image))
   args.push('@view.jpg')
  }
  const gone=new AbortController(),close=()=>gone.abort()
  if(res.destroyed)close()
  res.once('close',close)
  let out
  try{({out}=await cli.run('omp',args,{cwd:dir,input:d.prompt,signal:gone.signal,timeout:75000}))}
  catch(e){throw e.code==='timeout'?Error('Alibaba yanıt süresi doldu.'):e.code==='missing'?Error('OMP bulunamadı.'):e}
  finally{res.off('close',close)}
  const m=out.split('\n').map(line=>{try{return JSON.parse(line)}catch{}}).filter(e=>e?.type==='message_end'&&e.message?.role==='assistant').at(-1)?.message
  if(m?.provider!==provider||m.model!==model)throw Error('OMP model doğrulaması başarısız.')
  if(m.stopReason==='error')throw Error(/429|quota|limit/i.test(m.errorMessage)?'Alibaba kullanım sınırına ulaştı.':'Alibaba isteği başarısız.')
  const text=m.content.filter(c=>c.type==='text').map(c=>c.text).join(' ').trim()
  if(!text)throw Error('Boş model yanıtı.')
  return {text:text.slice(0,2200),model,effort}
 }finally{
  fs.rmSync(path.join(dir,'view.jpg'),{force:true})
  fs.rmSync(settings,{force:true})
  try{fs.rmdirSync(config);fs.rmdirSync(dir)}catch{}
 }
}
module.exports={turn,available:()=>!!cli.find('omp')}
