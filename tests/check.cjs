const {chromium}=require('playwright-core')
;(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
try{
const page=await b.newPage({viewport:{width:1200,height:720}})
page.on('console',m=>{if(!m.text().includes('ReadPixels'))console.log(m.text().slice(0,240))})
page.on('pageerror',e=>console.log(e.stack))
await page.goto('http://127.0.0.1:47328/',{waitUntil:'domcontentloaded'})
await page.waitForSelector('.loaded',{timeout:40000}).catch(()=>{})
await page.waitForTimeout(1100)
if(process.argv[2])await require('./'+process.argv[2])(page)
await page.screenshot({path:'work/test.jpg',quality:88,timeout:35000})
}finally{await b.close()}
})().catch(console.error)
