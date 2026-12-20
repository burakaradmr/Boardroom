module.exports=async p=>{
 p.setDefaultTimeout(80000)
 const click=s=>p.locator('#'+s).evaluate(b=>b.click())
 await click('start')
 await p.selectOption('#mode','demo');await click('go')
 await p.waitForFunction(()=>document.getElementById('subtitle').textContent.includes('Burak Bey'))
 await click('decision');await p.fill('#outcome','Notları dosya olarak paylaşalım mı?');await click('vote')
 await p.waitForFunction(()=>document.getElementById('subtitle').textContent.includes('EVET 2'),null,{timeout:80000})
 console.log('Oylama',await p.locator('#subtitle').textContent())
 await p.waitForTimeout(1700)
}
