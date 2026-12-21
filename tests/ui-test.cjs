module.exports=async p=>{
p.setDefaultTimeout(65000)
const click=async s=>p.locator('#'+s).evaluate(b=>b.click())
const shot=async name=>{await p.waitForTimeout(2200);await p.screenshot({path:'work/'+name+'.jpg',quality:85})}
await click('start')
await p.selectOption('#mode','demo');await click('go')
await p.waitForFunction(()=>document.getElementById('subtitle').textContent.includes('Burak Bey'))
await shot('speaker')
await click('ask')
await p.fill('#note','Öncelik ne olmalı?');await p.selectOption('#recipient','claude');await click('submit')
await p.waitForFunction(()=>document.getElementById('subtitle').textContent.includes('Claude ·'))
await shot('critic')
await click('decision');await p.fill('#outcome','Deneme');await click('finish')
await click('history')
console.log(await p.locator('#entries').textContent())
if(!(await p.locator('#entries').textContent()).includes('Deneme'))throw Error('Test failed')
await p.locator('.close').evaluate(b=>b.click())
await p.keyboard.press('4');await shot('designer');await p.keyboard.press('1')
}
