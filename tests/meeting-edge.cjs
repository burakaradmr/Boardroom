const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
async function main(){
 const server=spawn(process.execPath,['server/server.cjs','--preview'],{windowsHide:true,env:{...process.env,BOARDROOM_PREVIEW_PORT:'47340'}})
 let browser
 try{
  await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Preview server unavailable')})])
  browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage()
  await require('./fake/no-draw.cjs')(page)
  await page.route('**/archive-test',route=>route.fulfill({contentType:'text/html',body:'<title>Archive</title>'}))
  await page.goto('http://127.0.0.1:47340/archive-test')
  const size=await page.evaluate(async()=>{
   const {meetingArchive}=await import('/archive.js')
   const archive=meetingArchive(console.error)
   await archive.ready
   for(let i=0;i<45;i++)archive.save({id:'sample'+i,start:i+1,subject:'Sample',brief:'x',messages:[]})
   await new Promise(resolve=>setTimeout(resolve,0))
   const restored=meetingArchive(console.error)
   await restored.ready
   return [restored.logs.length,JSON.parse(localStorage.getItem('boardroom.history')).length]
  })
  assert.deepEqual(size,[45,40])
  const prompts=[],records=[],errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
  await page.addInitScript(()=>{
   localStorage.setItem('br.sound','off')
   localStorage.setItem('boardroom.history',JSON.stringify([{id:'old',subject:'Atlas',end:100,start:10,messages:[{who:'decision',text:'Pilot seçildi'}]}]))
  })
  await page.route('**/api/**',async route=>{
   const request=route.request(), path=request.url().split('/').pop()
   let json={offline:true}
   if(path==='status')json={version:'mock'}
   if(path==='agents')json={
    codex:{model:'gpt-6.2-sol',effort:'low',models:{'gpt-6.2-sol':['low']}},
    claude:{model:'deepseek-flash[1m]',effort:'low',models:{'deepseek-flash[1m]':['low','medium','high']}},
    gemini:{model:'gemini-4-neon',effort:'low',models:{'gemini-4-neon':['low']}}
   }
   if(path==='record')records.push(request.postDataJSON())
   if(path==='turn'){
    const {prompt,who}=request.postDataJSON()
    prompts.push(prompt)
    json={text:prompt.includes('Gizli oylama.')?(who==='claude'?'ÇEKİMSER':'EVET'):'Görüş-'+who,model:'mock'}
   }
   await route.fulfill({json})
  })
  await page.goto('http://127.0.0.1:47340/?olcum',{waitUntil:'domcontentloaded'})
  const click=id=>page.locator('#'+id).evaluate(b=>b.click())
  await page.waitForFunction(()=>document.body.classList.contains('loaded'),null,{timeout:80000})
  for(const id of ['gallery','studio','classic']){
   await click('camera')
   await page.selectOption('#officeStyle',id)
   assert.equal(await page.evaluate(()=>localStorage.getItem('br.office')),id)
   const shown=await page.evaluate(()=>window.__perf.scene.children.filter(o=>o.visible&&o.name.startsWith('suite-')).map(o=>o.name))
   assert.deepEqual(shown,id==='classic'?[]:['suite-'+id])
  }
  await click('start')
  await page.waitForFunction(()=>document.querySelector('#info').textContent.includes('deepseek-flash[1m]'))
  const info=await page.textContent('#info')
  assert.match(info,/Claude koltuğu · deepseek-flash\[1m\] \(DeepSeek\)/)
  assert(!info.includes('Opus'))
  await page.fill('#subject','Atlas')
  assert.equal(await page.isChecked('#useMemory'),false)
  await page.check('#useMemory')
  await page.fill('#brief','Deneme')
  await page.selectOption('#rounds','2')
  await click('go')
  await page.waitForFunction(()=>document.querySelector('#subtitle').textContent.includes('Tur tamamlandı'),null,{timeout:60000})
  assert.equal(prompts.length,6)
  assert(prompts.slice(0,3).every(p=>p.includes('Pilot seçildi')&&!p.includes('Görüş-')))
  assert(prompts.slice(3).every(p=>p.includes('Görüş-')&&p.includes('sorgula')))
  await click('decision')
  await page.fill('#outcome','Yayınlayalım mı?')
  await page.evaluate(async()=>{(await import('/room.js')).macs.sharing=true})
  await click('vote')
  await page.waitForFunction(()=>document.querySelector('#subtitle').textContent.includes('EVET 2'))
  assert.equal(await page.evaluate(async()=>(await import('/room.js')).macs.sharing),false,'MacBook mirror hides the vote result')
  assert.equal(prompts.length,9)
  assert(prompts.slice(6).every(p=>p.includes('Görüş-gemini')&&p.includes('Yayınlayalım mı?')&&!p.includes('Codex: EVET')))
  await click('decision')
  await click('finish')
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('boardroom.history'))[0].end)
  const m=await page.evaluate(()=>JSON.parse(localStorage.getItem('boardroom.history'))[0])
  assert.deepEqual(m.counts,{EVET:2,HAYIR:0,'ÇEKİMSER':1})
  assert.equal(m.messages.filter(x=>x.ballot).length,1)
  assert(!m.messages.some(x=>['EVET','ÇEKİMSER'].includes(x.text)))
  assert(records.every(r=>r.name.endsWith(m.id)&&!r.md.includes('\nEVET\n')))
  assert(records.length>0)
  const poses=await page.evaluate(()=>Object.values(window.__perf.life.people).map(p=>({
   blink:p.o.blink,valid:[p.jx,p.jy,p.accent,p.o.smoothTalk,...p.o.faces.flatMap(f=>f.morphTargetInfluences),
     ...['Head','LeftHand','RightHand'].flatMap(k=>p.b[k].matrixWorld.elements)].every(Number.isFinite)
  })))
  assert(poses.length>=3&&poses.every(p=>p.valid&&p.blink>=0&&p.blink<=1))
  assert.deepEqual(errors,[])
  console.log('Edge OK',prompts.length,'mock turns',records.length,'records')
 }finally{server.kill();await browser?.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
