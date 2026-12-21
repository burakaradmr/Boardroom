const levels=['low','medium','high','xhigh']
const omp={flash:'qwen3.8-flash',plus:'qwen3.7-plus',max:'qwen3.8-max',deep:'deepseek-v4.1-flash-1214',glm:'glm-5.4'}
const options=(ids,efforts)=>Object.fromEntries(ids.map(id=>[id,efforts]))
const catalog={
 codex:{...options(['gpt-6.2-sol','gpt-6.2-astra'],[...levels,'max','ultra']),'gpt-6.3-astra':[...levels,'max','ultra','persistent']},
 claude:{'deepseek-flash[1m]':['low','medium','high'],'claude-sonnet-5-5':['low','medium','high'],'claude-opus-5-5':[...levels,'max']},
 gemini:{...options(['gemini-4-neon','gemini-4-hydrogen','gemini-helium'],levels),'gemini-4-carbon':levels.slice(0,3)}
}
function list(ali=false){
 const result={}
 for(const [who,model] of Object.entries({...omp,...(ali?{codex:omp.flash,claude:omp.plus,gemini:omp.max}:{})})){
  result[who]={model,effort:model.endsWith('max')?'low':'off',models:options([model,...Object.values(omp).filter(x=>x!==model)],['off',...levels])}
 }
 if(!ali)for(const [who,models] of Object.entries(catalog)){
  const model=who==='claude'&&process.env.BOARDROOM_CLAUDE!=='deepseek'?'claude-opus-5-5':Object.keys(models)[0]
  result[who]={model,effort:'low',models}
 }
 return result
}
function select(who,input,ali=false){
 const all=list(ali)
 if(!Object.hasOwn(all,who))return
 const defaults=all[who],model=input?.model??defaults.model,effort=input?.effort??defaults.effort
 if(typeof model!=='string'||!Object.hasOwn(defaults.models,model)||!defaults.models[model].includes(effort))throw Error('Bu model ve efor birlikte kullanılamıyor.')
 return {model,effort}
}
module.exports={list,select}
