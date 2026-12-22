'use strict'
// A model that misbehaves, for the real programs: it asks for a file, a command and a write whatever it was offered.
// It speaks the three APIs those programs use, so the tests need no account, quota or internet.
const http=require('node:http'),{once}=require('node:events')
const text='Görüş hazır.'
const api={
 responses:{ // Codex
  offered:r=>[...(r.tools||[]),...(r.input||[]).filter(i=>i.type==='additional_tools').flatMap(i=>i.tools)].map(t=>t.name||t.type),
  tried:r=>r.input.some(i=>/_output$/.test(i.type)),
  send(write,{model},calls){
   const items=calls?.length?calls:[{type:'message',id:'m1',role:'assistant',status:'completed',content:[{type:'output_text',text,annotations:[]}]}]
   const usage={input_tokens:1,input_tokens_details:{cached_tokens:0},output_tokens:1,output_tokens_details:{reasoning_tokens:0},total_tokens:2}
   write({type:'response.created',response:{id:'r1',model}})
   items.forEach((item,i)=>write({type:'response.output_item.done',output_index:i,item}))
   write({type:'response.completed',response:{id:'r1',model,output:items,usage}})
  }
 },
 messages:{ // Claude Code
  offered:r=>(r.tools||[]).map(t=>t.name||t.type),
  tried:r=>/"type":"tool_result"/.test(JSON.stringify(r.messages)),
  send(write,{model},calls){
   write({type:'message_start',message:{id:'m1',type:'message',role:'assistant',model,content:[],stop_reason:null,usage:{input_tokens:1,output_tokens:1}}})
   const blocks=calls?.length?calls.map((c,i)=>[{type:'tool_use',id:'toolu_'+i,name:c.name,input:{}},{type:'input_json_delta',partial_json:JSON.stringify(c.input)}]):[[{type:'text',text:''},{type:'text_delta',text}]]
   blocks.forEach(([content_block,delta],index)=>{
    write({type:'content_block_start',index,content_block});write({type:'content_block_delta',index,delta});write({type:'content_block_stop',index})
   })
   write({type:'message_delta',delta:{stop_reason:calls?.length?'tool_use':'end_turn',stop_sequence:null},usage:{output_tokens:1}})
   write({type:'message_stop'})
  }
 },
 'chat/completions':{ // OMP
  offered:r=>(r.tools||[]).map(t=>t.function.name),
  tried:r=>r.messages.some(m=>m.role==='tool'),
  send(write,{model},calls){
   const part=(delta,finish_reason=null)=>write({id:'c1',object:'chat.completion.chunk',created:1,model,choices:[{index:0,delta,finish_reason}]})
   part(calls?.length?{role:'assistant',tool_calls:calls.map((c,index)=>({index,id:'t'+index,type:'function',function:{name:c.name,arguments:JSON.stringify(c.input)}}))}:{role:'assistant',content:text})
   part({},calls?.length?'tool_calls':'stop')
   write('[DONE]')
  }
 }
}
// attack(offered tool names) gives the calls to try. Every request that carries no tool result yet gets them.
module.exports=async function startModel(attack){
 const requests=[]
 const server=http.createServer(async(req,res)=>{
  let body='';req.setEncoding('utf8');for await(const part of req)body+=part
  const kind=Object.keys(api).find(k=>req.url.split('?')[0].endsWith('/'+k))
  if(req.method!=='POST'||!kind){res.writeHead(404,{'Content-Type':'application/json'});return res.end('{}')}
  const request=JSON.parse(body),{offered,tried,send}=api[kind],tools=offered(request),done=tried(request)
  requests.push({tools,done,body})
  res.writeHead(200,{'Content-Type':'text/event-stream'})
  send(o=>res.write((o.type?'event: '+o.type+'\n':'')+'data: '+(typeof o==='string'?o:JSON.stringify(o))+'\n\n'),request,done?null:attack(tools))
  res.end()
 }).on('upgrade',(req,socket)=>socket.end('HTTP/1.1 426 Upgrade Required\r\n\r\n')) // Codex then goes on over HTTP at once
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 return {url:'http://127.0.0.1:'+server.address().port,requests,text,close:()=>{server.closeAllConnections();server.close()}}
}
