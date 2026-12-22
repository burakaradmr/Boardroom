const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
async function main(){
 const server=spawn(process.execPath,['server/server.cjs','--preview'],{windowsHide:true,env:{...process.env,BOARDROOM_PREVIEW_PORT:'47345'}})
 let browser
 try{
  await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Preview server unavailable')})])
  browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage()
  await require('./fake/no-draw.cjs')(page)
  const operations=[],prompts=[],records=[],errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
  await page.addInitScript(()=>{
   localStorage.setItem('br.sound','off')
  })
  await page.route('**/api/**',async route=>{
   const request=route.request(), path=request.url().split('/').pop()
   let json={offline:true}
   if(path==='status')json={version:'mock'}
   if(path==='record')records.push(request.postDataJSON())
   if(path==='studio'){
    const d=request.postDataJSON()
    operations.push(d)
    if(d.op==='list')json={files:{'src/main.rs':'fn main() {}'}}
    if(d.op==='code')json={text:'fn main() { println!("ok"); }'}
   }
   if(path==='turn'){
    const {prompt,who}=request.postDataJSON()
    prompts.push(prompt)
    json={text:prompt.includes('Gizli oylama.')?(who==='claude'?'ÇEKİMSER':'EVET'):'Görüş-'+who,model:'mock'}
   }
   await route.fulfill({json})
  })
  await page.goto('http://127.0.0.1:47345/?olcum',{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.body.classList.contains('loaded'),null,{timeout:80000})
  const say=async text=>{
    await page.keyboard.press('y')
    await page.fill('#note',text)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(500)
  }
  async function advance(){
   const people=await page.evaluate(()=>{
    const life=window.__perf.life
    for(let i=0;i<350;i++)life.update(.045,performance.now()/1000+i*.045,{active:'',talk:0,user:false})
    return Object.values(life.people).map(p=>[p.key,p.help,p.place,p.x,p.z,p.deskTilt])
   })
   console.log(people)
   return people
  }
  await say('Hepiniz bilgisayarıma gelin')
  const group=await advance()
  await page.evaluate(()=>window.dispatchEvent(new Event('resize')))
  await page.waitForTimeout(2500)
  await page.screenshot({path:'work/desk-help.jpg'})
  assert(group.every(p=>p[1]))
  await say('Yerinize dönün')
  assert((await advance()).every(p=>!p[1]))
  await say('Claude gelip bunu çözer misin?')
  assert.deepEqual((await advance()).filter(p=>p[1]).map(p=>p[0]),['claude'])
  await page.waitForFunction(()=>document.querySelector('#subtitle').textContent.includes('Tur tamamlandı'))
  assert.equal(prompts.length,1)
  assert(prompts[0].includes('Claude gelip bunu'))
  await say('Claude, bilgisayarıma gelip Fold main.rs hatasını düzeltir misin?')
  await advance()
  await page.waitForTimeout(2200)
  assert.equal(operations.find(o=>o.op==='code')?.model,'claude')
  assert(!operations.some(o=>o.op==='save'))
  assert.deepEqual(errors,[])
  console.log('Desk help OK')
 }finally{server.kill();await browser?.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
