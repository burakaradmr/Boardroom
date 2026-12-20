import {macDesktop} from './mac-desktop.js'
import {foldMemory,lastFoldDecision} from './fold-memory.js'
﻿import {foldScreen} from './fold-screen.js'
import {intent,normalize} from './desk-voice.js'
export function studio({history,idle,inMeeting,api,room,notify,show,names,ali,caption,pause,record,off=()=>false}){
 const m=room.macs,memory=foldMemory(),painters=new WeakMap(),$=id=>document.getElementById(id)
 let files={},name='src/main.rs',draft=null,top=0,left=0,info='Fold açılıyor…',busy=null,offer=null,checkLog='',ready

 const os=macDesktop(m,launch,async(op,data={},signal)=>{
  if(op==='orca'||op==='brave')return api(op,data,signal)
  if(op==='agents'){
   const options=await api('agents',{},signal)
   const saved=JSON.parse(localStorage.getItem('br.agents')||'{}')
   return [...m.slots.keys()].filter(id=>options[id]&&!off(id)).map(id=>({id,name:names[id],model:options[id].model,effort:options[id].effort,...saved[id]}))
  }
  if(op==='chat'){
   if(!m.slots.has(data.who)||data.who==='ceo')throw Error('Ajan masada değil.')
   return api('turn',{who:data.who,prompt:'Boardroom’da Burak ile doğrudan sohbet ediyorsun. Türkçe cevap ver. Araç kullanma. Yapmadığın bir işlemi yaptığını söyleme.\n'+data.prompt},signal)
  }
  if(op==='status')return api('status',{},signal)
  if(op==='project'){
   if(draft||busy)throw Error('Önce açık kodlama işlemini tamamla.')
   await load()
   if(!files[data.name])throw Error('Dosya bulunamadı.')
   launch('fold');select(data.name);share(true);return {ok:true}
  }
  if(!['minutes','list','native','check','save'].includes(op))throw Error('Geçersiz işlem.')
  if(op==='save'&&(busy||draft))throw Error('Önce masadaki kodlama işlemini tamamla.')
  const result=await api('studio',{...data,op},signal)
  if(op==='save'&&result.ok){
   files[data.name]=data.text
   for(const slot of m.slots.values())slot.g.userData.display.last=null
   draw()
  }
  return result
 })
 function launch(action){
  if(m.reading!=='ceo')return
  if(action==='share'){share(!m.sharing);return}
  if(action==='settings'){m.focus('');$('voices').click();return}
  if(action==='write'){m.focus('');$('writeRoom').click();return}
  if(action==='exit'){m.focus('');return}
  if(action==='home'){os.show();return}
  if(action==='fold'){
   os.stop();activate('ceo')
  }
 }
 const source=()=>draft?.name===name?draft.text:files[name]||''
 let active='ceo',initialized=false,refreshing=false,pending=null,marked=null
 function draw(){
  if(initialized)memory.views[active]={name,top,left}
  m.project(os.casting?'ceo':active)
  for(const [id,slot] of m.slots){
   const device=slot.g.userData.display
   const pos=id===active?{name,top,left}:memory.views[id]||{name:'src/main.rs',top:0,left:0}
   const editing=draft?.name===pos.name
   const note=id===active?info:names[id]+'   ·   '+pos.name+'   ·   Satır '+(pos.top+1)
   const key=[id,pos.name,pos.top,pos.left,note,editing,busy!=null,active,m.sharing,files[pos.name]?.length].join('|')
   if(device.last===key&&id!==active)continue
   device.last=key
   if(!painters.has(device))painters.set(device,foldScreen(device))
   painters.get(device)({files:Object.keys(files),...pos,source:editing?draft.text:files[pos.name]||'',info:note,busy,changed:editing?draft.line-1:marked?.file===pos.name?marked.line-1:-1,draft:editing,owner:names[id],sharing:m.sharing&&id===active})
  }
 }
 function activate(id){
  active=id
  const pos=memory.views[id]||memory.view(id,files)
  name=pos.name;top=pos.top;left=pos.left
  draw()
 }
 m.events.add=id=>{if(initialized)memory.view(id,files);draw()}
 m.events.remove=id=>{if(active===id)activate('ceo')}
 m.events.swap=(a,b)=>{
  const v=memory.views
  ;[v[a],v[b]]=[v[b],v[a]]
  activate(active===a?b:active===b?a:active)
 }
 window.addEventListener('pagehide',memory.remember)
 const decision=()=>lastFoldDecision(history())
 function report(s){info=s;draw();caption(s)}
 const notice=$('reviewNotice')
 function dismiss(){pending=null;notice.hidden=true}
 function present(r){
  if(!r||draft||busy)return
  dismiss();offer=null
  os.stop();marked=r;select(r.file)
  top=Math.min(Math.max(0,r.line-6),Math.max(0,source().split('\n').length-20))
  memory.views.claude={name,top,left:0}
  share(true);memory.remember()
  room.life?.express('claude',{bak:'tv',jest:'isaret',nesne:'tv'})
  report(r.note)
 }
 $('reviewShow').onclick=()=>present(pending)
 $('reviewSkip').onclick=dismiss
 function readyToReview(){
  return document.body.classList.contains('loaded')&&!document.hidden&&!m.reading&&!m.pass&&!busy&&!draft&&!offer&&!$('panel').open&&idle()
 }
 function announce(){
  if(!pending||!readyToReview()){notice.hidden=true;return}
  if(!notice.hidden)return
  notice.querySelector('span').textContent=names.claude+' · Yerel kontrol · '+pending.note+' Göstereyim mi?'
  notice.hidden=false
  room.life?.express('claude',{bak:'burak',jest:'dusun'})
 }
 async function load(background=false){
  if(refreshing)return
  refreshing=true
  const snapshot=files
  try{
   const r=await api('studio',{op:'list'})
   if(!r.files['src/main.rs'])throw Error('Fold servisi güncel değil')
   if(background&&(!readyToReview()||snapshot!==files||Object.keys(r.files).every(f=>files[f]===r.files[f])))return
   await memory.scan(r.files,false,snapshot)
   files=r.files
   for(const [id,d] of m.slots){memory.view(id,files);d.g.userData.display.last=null}
   initialized=true;marked=null;dismiss()
   pending=memory.reviews[0]||null
   info=memory.changes.length?'Değişti · '+memory.changes.join(', '):decision()?'Son karar · '+decision():'Fold   /   Rust     ·     B  Cihazlar'
   activate(active);announce()
  }catch(e){if(!background){info=e.message;draw()}}
  finally{refreshing=false}
 }
 m.sharing=false;draw();ready=load()
 if(location.hostname==='127.0.0.1'){
  setInterval(announce,1200)
  const poll=()=>{if(readyToReview()&&!refreshing)ready=load(true)}
  setInterval(poll,20000)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()})
 }
 function select(n){
  if(!files[n])return
  name=n;left=0;top=draft?.name===n?Math.max(0,draft.line-6):0;draw();memory.remember()
 }
 function scroll(y,x=0){
  const rows=source().split('\n')
  top=Math.max(0,Math.min(rows.length-20,top+y))
  left=Math.max(0,Math.min(Math.max(...rows.slice(top,top+20).map(s=>s.length))-100,left+x))
  draw()
 }
 function share(on){m.sharing=on;os.sync();draw()}
 function open(id='ceo',native=id==='ceo'){
  if(m.reading){m.focus('');return}
  if(m.pass)return notify('Bilgisayar el değiştiriyor.')
  m.show(id,true);m.focus(id)
  if(initialized)activate(id)
  if(native)launch('home')
  else{if(id==='ceo'){os.stop()}share(true)}
 }
 room.onLaptop(hit=>{
  if(!m.reading){if(hit)open(hit.id);return}
  if(os.visible||!hit?.uv)return m.focus('')
  const x=hit.uv.x*1440,y=(1-hit.uv.y)*930
  if(y<60&&x>1290)return m.focus('')
  if(y<60&&x>1010)return share(!m.sharing)
  if(y<60&&x>770&&x<976&&m.reading==='ceo')launch('home')
  else if(y>=60&&y<121)select(Object.keys(files)[Math.floor(x/232)])
 })
 window.addEventListener('wheel',e=>{
  if(!m.reading||os.visible||$('panel').open)return
  e.preventDefault();e.stopImmediatePropagation()
  scroll(e.shiftKey?0:Math.sign(e.deltaY)*3,Math.sign(e.deltaX||e.shiftKey&&e.deltaY||0)*6)
 },{capture:true,passive:false})
 window.addEventListener('keydown',e=>{
  if($('panel').open||document.body.classList.contains('cinema'))return
  if(os.visible){
   if(e.key==='Escape'||e.code==='KeyL'){e.preventDefault();e.stopImmediatePropagation();m.focus('')}
   return
  }
  if(e.code==='KeyB'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.repeat){devices();return}
  if(!m.reading)return
  if(e.key==='F9'&&m.reading==='ceo'){e.preventDefault();launch('home');return}
  const all=Object.keys(files),idx=all.indexOf(name)
  const move={ArrowUp:[-1],ArrowDown:[1],ArrowLeft:[0,-6],ArrowRight:[0,6],PageUp:[-18],PageDown:[18],Home:[-1e6,-1e6],End:[1e6]}[e.key]
  if(e.key==='Escape')m.focus('')
  else if(e.key==='Tab')select(all[(idx+(e.shiftKey?-1:1)+all.length)%all.length])
  else if(move)scroll(...move)
  else if(/^[1-5]$/.test(e.key))select(all[+e.key-1])
  else if(e.ctrlKey&&e.code==='KeyS')command('kaydet')
  else if(e.code==='KeyE'||e.code==='KeyF'||e.code==='KeyT'){m.focus('');return}
  else if(!['KeyW','KeyA','KeyS','KeyD','KeyC','Space'].includes(e.code))return
  e.preventDefault();e.stopImmediatePropagation()
 },true)
 function devices(){
  show('Masadaki MacBook’lar','<button id="desktopOpen">MacBook masaüstünü aç</button><div id="foldBrief"></div><div id="devicesList"></div><p class="minor">L ile MacBook’u aç. F9 ile masaüstüne dön. Esc ile masaya dön. Fold’da Tab ile dosya değiştir. V ile konuş. Kodlama isteğinde seçilen dosya ilgili modele iletilir. Taslak için “kaydet” dediğinde Fold güncellenir.</p><div class="row" id="fileActions"></div><pre id="buildLog"></pre>')
  $('desktopOpen').onclick=()=>{$('panel').close();m.focus('');open()}
  const list=$('devicesList'),brief=$('foldBrief')
  if(decision()){
   const p=document.createElement('p');p.textContent='Son Fold kararı · '+decision();brief.append(p)
  }
  for(const r of memory.reviews){
   const b=document.createElement('button');b.textContent=r.file+' · '+r.line+' ↗';b.title=r.note;b.disabled=!!draft||!!busy
   b.onclick=()=>{$('panel').close();m.focus('');open('ceo',false);present(r)}
   brief.append(b)
  }
  function row(label,checked,change,id){
   const el=document.createElement('label'),box=document.createElement('input')
   box.type='checkbox';box.checked=checked;box.disabled=!!busy
   box.onchange=()=>change(box.checked);el.append(box,label)
   if(id){
    const pos=memory.views[id]
    if(pos){
     const small=document.createElement('small')
     small.textContent=pos.name.split('/').pop()+' · '+(pos.top+1)
     el.append(small)
    }
    const b=document.createElement('button');b.textContent='Ekrana bak'
    b.onclick=e=>{e.preventDefault();$('panel').close();m.focus('');open(id)}
    el.append(b)
   }
   list.append(el)
  }
  for(const [id,d] of m.slots)row(id==='ceo'?'Benimki':names[id],d.enabled,on=>m.show(id,on),id)
  row('Sunum tahtasına yansıt',m.sharing,share)
  for(const [label,cmd] of (busy?[['Durdur','durdur']]:draft?[['Kaydet','kaydet'],['Geri al','geri al'],['Cargo check','cargo check']]:[['Yenile','dosyaları yenile'],['Cargo check','cargo check']])){
   const b=document.createElement('button');b.textContent=label;b.onclick=()=>{$('panel').close();command(cmd)};$('fileActions').append(b)
  }
  $('buildLog').textContent=checkLog
 }
 function suggestion(who,text){
  if(m.sharing&&!busy&&!draft&&/\b(?:yazayim|kodlayayim|uygulayayim) mi\b/.test(normalize(text)))offer={who,text,name,until:Date.now()+90000}
  else offer=null
  return !!offer
 }
 async function run(action,raw,proposal){
  const ctrl=busy=new AbortController(),signal=ctrl.signal
  const call=data=>api('studio',data,signal)
  try{
   await ready
   if(action.op==='reload'){if(draft)throw Error('Önce taslağı kaydet veya geri al.');await load();return report(info)}
   if(!files[name])throw Error(info)
   if(action.op==='save'){
    if(!draft)throw Error('Kaydedilecek taslak yok.')
    await call({op:'save',name:draft.name,text:draft.text,base:files[draft.name]})
    name=draft.name;files[draft.name]=draft.text;draft=null;marked=null;dismiss();await memory.scan(files,true);return report(name+' kaydedildi · Fold')
   }
   if(action.op==='check'){
    report('Fold · cargo check çalışıyor…')
    const r=await call({op:'check',...(draft&&{name:draft.name,text:draft.text,base:files[draft.name]})})
    checkLog=r.output;return report(r.ok?'Fold · Derleme kontrolü geçti.':'Kontrol başarısız · B ile çıktıyı incele.')
   }
   if(action.transfer){
    const [from,to]=action.transfer
    report(names[from]+' → '+names[to]+' · MacBook el değiştiriyor')
    for(const id of [from,to])if(id!=='ceo'&&room.life.away(id))room.life.home(id)
    await m.give(from,to)
    if(action.op==='give')return report('MacBook artık '+names[to]+' önünde.')
   }
   if(signal.aborted)return
   if(draft)throw Error('Önce açık taslağı kaydet veya geri al.')
   const who=action.who||proposal?.who||(/qwen|kuven|kuen/i.test(raw)?'gemini':'claude')
   const task=proposal?'Öneriyi uygula: '+proposal.text+'\nBurak: '+raw:raw
   if(!action.who&&!proposal&&!/qwen|kuven|kuen/i.test(raw)&&!/^((hadi|bunu|simdi|lutfen|fold|kod|bu|bir|bana|su|dosya|rust|koda|ekran|ana|yeni|ilk|son|renk)\w* )/.test(normalize(raw)))throw Error('Kimin yazmasını istersin? Ajanın adıyla tekrar et.')
   if(!proposal&&normalize(raw).replace(/\b(?:gemini|claude|codex|klod|yaz|kodla|uygula|hadi|tamam|sen|kodu|evet|bunu|sunu|bir|de)\b/g,'').trim().length<4)throw Error('Fold’da hangi değişikliği yazayım?')
   if(!m.slots.has(who)||who==='ceo')throw Error('Kodlayacak ajanı belirt.')
   const model=ali||/qwen|kuven|kuen/i.test(raw)||!['gemini','codex','claude'].includes(who)?'qwen':who
   select(action.file||proposal?.name||name)
   const file=name
   if(action.atDesk){
    await action.arrival
    if(signal.aborted)return
    if(!room.life.people[who]?.help)throw Error('MacBook’a ulaşamadım. Yolu açıp tekrar dene.')
    activate('ceo');select(file)
   }else if(room.life.away(who))room.life.home(who)
   if(!action.atDesk&&!m.slots.get(who).enabled){
    const donor=[...m.slots.values()].find(d=>d.enabled&&d.id!=='ceo')
    if(donor){
     report(names[who]+' bilgisayarı devralıyor…')
     await m.give(donor.id,who)
     if(signal.aborted)return
    }
   }
   os.stop();share(true);m.show(action.atDesk?'ceo':who,true)
   report(names[who]+' · '+(model==='qwen'?'Qwen4 Max · ':'')+file+' üzerinde çalışıyor…')
   m.type(who,action.atDesk?'ceo':who)
   const r=await call({op:'code',model,name:file,task,base:files[file]})
   if(signal.aborted)return
   if(!r.text||r.text===files[file])return report('Model bir değişiklik önermedi.')
   draft={name:file,text:r.text,line:r.line||1}
   if(m.slots.has(who))memory.views[who]={name:file,top:Math.max(0,draft.line-6),left:0}
   select(file)
   report(r.model+' · Taslak, satır '+draft.line+' · “Kaydet” veya “geri al”')
  }catch(e){report(signal.aborted?'Durduruldu.':e.message)}
  finally{m.type('');busy=null;draw()}
 }
 function command(raw,to,arrival){
  const t=normalize(raw)
  const askForReview=/^(?:claude |klod |fold da |foldda )?(?:ne degisti|degisiklikleri goster|farki goster|degisen satiri goster)$/.test(t)
  if(askForReview&&!memory.reviews.length&&(!inMeeting()||t.includes('fold'))){
   caption(initialized?'Son kontrolde yeni bir Fold değişikliği yok.':info);return true
  }
  if(!busy&&!draft&&memory.reviews.length&&((askForReview&&(!inMeeting()||t.includes('fold')||m.sharing))||pending&&!offer&&/^(?:evet |tamam )?(?:goster|gosterebilirsin|evet)$/.test(t))){
   pause();present(pending||memory.reviews[0]);return true
  }
  if(pending&&/^(?:sonra|simdi degil|hayir)$/.test(t)){dismiss();return true}
  if(/^(?:fold da |foldda )?(?:nerede kaldik|son karar neydi|son kararimiz neydi)$/.test(t)){
   caption([decision()||'Tamamlanmış canlı Fold kararı yok.',memory.changes.length?'Değişen dosyalar · '+memory.changes.join(', '):''].join(' '));return true
  }
  const action=arrival?{op:'write',atDesk:true,arrival,who:to,file:intent('yaz '+t.replace(/misiniz|misin|\bmi\b/g,''),[...m.slots.keys()],ali)?.file}:intent(raw,[...m.slots.keys()],ali)
  const proposed=offer&&offer.until>Date.now()&&offer.name===name?offer:null
  offer=null
  if(!action||action.op==='approve'&&!proposed||action.op==='cancel'&&!busy&&!proposed)return false
  if(proposed&&action.op==='write'&&action.who&&action.who!==proposed.who&&normalize(raw).split(' ').length<4){
   report('Öneriyi '+names[proposed.who]+' yaptı. Kimin ne yazmasını istediğini söyle.');return true
  }
  dismiss();pause();record(raw)
  if(action.op==='cancel'){
   if(busy)busy.abort()

   else report('Öneri beklemeye alındı.')
  }else if(busy)notify('Bir işlem devam ediyor. Durdur diyebilirsin.')
  else if(action.op==='devices'){
   for(const id of action.ids)m.show(id,action.on)
   for(const id of action.keep)m.show(id,true)
   for(const id of action.hide)m.show(id,false)
   report('Açık MacBook’lar · '+([...m.slots].filter(([,d])=>d.enabled).map(([k])=>names[k]).join(', ')||'Yok'))
  }else if(action.op==='share'){share(action.on);report(action.on?'Fold tahtada.':'Paylaşım kapandı.')}
  else if(action.op==='file'){os.stop();select(action.file);share(true);report(name)}
  else if(action.op==='undo'){const previous=draft;draft=null;if(previous)select(previous.name);report('Diskteki sürüm gösteriliyor.')}
  else{
   if(to&&to!=='all'&&!action.who)action.who=to
   run(action,raw,proposed&&(!action.who||action.who===proposed.who)?proposed:null)
  }
  return true
 }
 window.addEventListener('beforeunload',e=>{if(draft||busy){e.preventDefault();e.returnValue=''}})
 function context(){return name+' · '+(draft?.name===name?'taslak':'disk')+'\n'+source().split('\n').slice(top,top+20).join('\n').slice(0,2300)}
 $('devices').onclick=devices
 if(new URLSearchParams(location.search).get('macbook')==='1'){
  const observer=new MutationObserver(()=>{
   if(document.body.classList.contains('loaded')){observer.disconnect();open()}
  })
  if(document.body.classList.contains('loaded'))open()
  else observer.observe(document.body,{attributes:true,attributeFilter:['class']})
 }
 function snapshot(){
  const d=m.slots.get('ceo')
  if(!d?.enabled)return
  return (os.enabled?m.liveCanvas:d.g.userData.display.cv).toDataURL('image/jpeg',.84)
 }
 return {open,command,suggestion,context,share,snapshot,reset(){offer=null;dismiss()},get busy(){return !!busy}}
}
