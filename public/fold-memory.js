import {fingerprint,review} from './fold-review.js'
﻿// Only content hashes and cursors survive a reload. Source and drafts stay out of storage.
export function foldMemory(){
 const storageKey='br.fold.workspace.v1'
 let previous={}
 try{previous=JSON.parse(localStorage.getItem(storageKey))||{}}catch{}
 const views=Object.create(null)
 let hashes=previous.hashes||{},changes=[],reviews=[]
 function remember(){
  try{localStorage.setItem(storageKey,JSON.stringify({hashes,views}))}catch{}
 }
 function view(id,files){
  const preset={claude:'src/files.rs',gemini:'src/main.rs',codex:'Cargo.toml',ceo:'src/main.rs'}
  const saved=views[id]||previous.views?.[id],name=Object.hasOwn(files,saved?.name)?saved.name:preset[id]||'README.md'
  const data=files[name]||''
  const start=id==='gemini'?Math.max(0,data.split('\n').findIndex(l=>l.includes('fn layout('))):0
  const top=Number.isInteger(saved?.top)?saved.top:start
  return views[id]={name,top:Math.max(0,Math.min(top,data.split('\n').length-20)),left:Number.isInteger(saved?.left)?Math.max(0,saved.left):0}
 }
 async function scan(files,ownSave=false,oldFiles={}){
  if(!globalThis.crypto?.subtle)return
  const next={},updated=[]
  for(const [file,text] of Object.entries(files)){
   const prior=hashes[file]
   const mark=next[file]=prior?.blocks&&oldFiles[file]===text?prior:await fingerprint(text)
   if(!ownSave&&prior&&(prior.hash||prior)!==mark.hash)
    updated.push(review(file,oldFiles[file],text,prior,mark))
  }
  reviews=updated;changes=updated.map(r=>r.file)
  hashes=next;remember()
 }
 return {view,views,remember,scan,get changes(){return changes},get reviews(){return reviews}}
}

export function lastFoldDecision(logs){
 const finished=logs.filter(m=>m.end&&!m.demo&&!m.tour&&/^fold\b/i.test(m.subject.trim())&&m.messages?.some(x=>x.who==='decision'))
 const latest=finished.sort((a,b)=>b.end-a.end)[0]
 if(!latest)return ''
 return new Date(latest.end).toLocaleDateString('tr-TR')+' · '+latest.messages.findLast(x=>x.who==='decision').text
}
