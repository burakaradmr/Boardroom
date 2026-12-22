'use strict'
// First visit, seats that are switched off, and a whole meeting through the real server without Herdr.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{once}=require('node:events')
const clis=require('./fake/install.cjs')(['codex','claude','agy'])
async function main(){
 const env={...process.env,PATH:clis.dir,BOARDROOM_PREVIEW_PORT:'47352',FAKE_AGY:'logout'}
 for(const k of Object.keys(env))if(k==='Path'||/^BOARDROOM_(RUNNER|CLAUDE)$/.test(k))delete env[k]
 const server=spawn(process.execPath,['server/server.cjs','--preview'],{windowsHide:true,env})
 let browser
 try{
  await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Preview server unavailable')})])
  browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1280,height:760}}),errors=[],asked=[]
  await require('./fake/no-draw.cjs')(page)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.url().endsWith('/api/turn'))asked.push(r.postDataJSON().who)})
  await page.addInitScript(()=>localStorage.setItem('br.sound','off'))
  await page.route('**/api/record',r=>r.fulfill({json:{}}))
  await page.goto('http://127.0.0.1:47352/',{waitUntil:'domcontentloaded'})
  const click=id=>page.locator('#'+id).evaluate(b=>b.click()),says=(text,timeout=60000)=>page.waitForFunction(t=>document.querySelector('#subtitle').textContent.includes(t),text,{timeout})
  await page.waitForSelector('#seats .seat',{timeout:80000})
  assert.deepEqual(await page.locator('#seats .seat').evaluateAll(a=>a.map(e=>e.className)),['seat ready','seat ready','seat login'])
  assert.match(await page.textContent('#seats .login'),/Giriş yapılmamış.*agy login/)
  await page.screenshot({path:'work/connections.jpg',timeout:60000})
  assert.equal(await page.textContent('#signal'),'2 AJAN HAZIR')
  assert.deepEqual(await page.locator('#names .off').allTextContents(),['Gemini'])
  await click('toMeeting')
  await page.waitForFunction(()=>/Katılmayacak: Gemini/.test(document.querySelector('#info').textContent))
  await page.fill('#subject','Atlas');await page.fill('#brief','Deneme');await page.selectOption('#rounds','2')
  assert.match(await page.textContent('#rounds option:checked'),/4 yanıt/)
  await click('go');await says('Tur tamamlandı')
  assert.deepEqual([...asked].sort(),['claude','claude','codex','codex'])
  await click('decision');assert.match(await page.textContent('#vote'),/2 oy/)
  await page.fill('#outcome','Yayınlayalım mı?');await click('vote');await says('EVET 2')
  await click('decision');await click('finish')
  await page.reload({waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.body.classList.contains('loaded')&&document.querySelector('#signal').textContent.includes('HAZIR'),null,{timeout:80000})
  await page.waitForTimeout(800)
  assert.equal(await page.locator('dialog[open]').count(),0,'the first-visit window opens once')
  assert.deepEqual(errors,[])
  console.log('Connections OK',asked.length,'turns without Herdr')
 }finally{server.kill();await browser?.close();clis.remove()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
