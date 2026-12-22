import {test} from 'node:test'
import assert from 'node:assert/strict'
import {recordName,previousDecisions,discussion,instructions,ballotQueue,countVote,resultText} from '../public/meeting.js'

test('Distinct and server-compatible names even within one second',()=>{
 const a={start:Date.now(),id:crypto.randomUUID()}
 const b={...a,id:crypto.randomUUID()}
 assert.notEqual(recordName(a),recordName(b))
 for(const name of [recordName(a),recordName(a,true),recordName({...a,tour:true})])
  assert.match(name,/^[a-z0-9][a-z0-9-]{4,70}$/)
})

test('Memory only includes the latest three closed live decisions for the project',()=>{
 const m={subject:'İş Planı',end:10,messages:[{who:'decision',text:'private'}]}
 const logs=[{...m,demo:true},{...m,tour:true},{...m,end:null},{...m,subject:'Başka'}]
 assert.equal(previousDecisions(logs,'iş planı'),'')
 for(let i=1;i<=4;i++)logs.push({...m,end:i,messages:[{who:'decision',text:'note'+i}]})
 assert.deepEqual(previousDecisions(logs,'  iş  planı ').match(/note\d/g),['note4','note3','note2'])
})

test('Opening, debate and revision have separate contexts',()=>{
 const m={messages:[{who:'a',text:'first'},{who:'poll',text:'secret',ballot:true}]}
 const names={a:'A'}
 assert.equal(discussion({opening:true},m,names,100),'')
 assert.equal(discussion({vote:true},m,names,100),'A: first')
 assert.equal(discussion({round:2},m,names,4),'irst')
 assert.match(instructions({round:2},'role'),/sorgula/)
 assert.match(instructions({round:3},'role'),/güncelle/)
})

test('Invalid ballots do not change counts, skips are distinct, new poll resets totals',()=>{
 const keys=['a','b','c','d']
 const q=ballotQueue(keys,2)
 const b=q[0].ballot
 assert.throws(()=>countVote(b,'evetmiş'))
 ;['**evet**','hayır.','çekimser',null].forEach((v,i)=>countVote(q[i].ballot,v))
 assert.deepEqual(b.counts,{EVET:1,HAYIR:1,'ÇEKİMSER':1})
 assert.match(resultText(b),/ATLANDI 1/)
 assert.equal(ballotQueue(keys,3)[0].ballot.counts.EVET,0)
})

import {transcript} from '../public/transcript.js'
test('Transcript keeps meeting-specific images and aggregate votes',()=>{
 const m={subject:'Atlas',brief:'a|b',start:1,messages:[
  {at:'00:01',who:'unknown',shot:'01',text:'Görüş'},
  {at:'00:02',who:'poll',text:'EVET 2',ballot:true}
 ]}
 const md=transcript(m,{poll:'Gizli oylama'},'atlas-1')
 assert.match(md,/atlas-1\/01.jpg/)
 assert.match(md,/Gizli oylama/)
 assert.match(md,/EVET 2/)
 assert(!md.includes('undefined'))
})

import {deskRequest} from '../public/desk-voice.js'
test('Desk help distinguishes named, team, return and hypothetical requests',()=>{
 const ids=['codex','claude','gemini']
 const parse=text=>deskRequest(text,ids)
 assert.deepEqual(parse('Bilgisayarıma gelip bunu çözer misiniz?').targets,ids)
 assert.deepEqual(parse('Claude bunu çözer misin?').targets,['claude'])
 assert.equal(parse('Claude gelip Fold main.rs hatasını düzeltir misin?').draft,true)
 assert.equal(parse('Yerinize dönün').back,true)
 assert.equal(parse('Claude bilgisayarıma gelip bunu düzeltme'),null)
 assert.equal(parse('Claude bunu çözer misin dersem ne olur?'),null)
})

test('Local YouTube launch rejects arbitrary URLs and never attaches to the profile',async t=>{
 const {createRequire}=await import('node:module')
 const require=createRequire(import.meta.url),fs=require('node:fs'),path=require('node:path')
 const {EventEmitter}=require('node:events')
 const bridge=require('../platform/windows/brave-window.cjs')
 const calls=[]
 // A stand-in for the installed browser, so the test also runs where there is none.
 const programs=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'boardroom-')),before=process.env.ProgramFiles
 const brave=path.join(programs,'BraveSoftware/Brave-Browser/Application/brave.exe')
 fs.mkdirSync(path.dirname(brave),{recursive:true});fs.writeFileSync(brave,'')
 process.env.ProgramFiles=programs
 t.after(()=>{if(before===undefined)delete process.env.ProgramFiles;else process.env.ProgramFiles=before;fs.rmSync(programs,{recursive:true,force:true})})
 t.mock.method(require('node:child_process'),'spawn',(exe,args)=>{
  calls.push([exe,...args])
  const child=new EventEmitter()
  child.unref=()=>{}
  queueMicrotask(()=>child.emit('spawn'))
  return child
 })
 const open=url=>bridge({op:'youtube',url})
 for(const url of ['https://youtube.com.example.org/','https://youtube.com:8080/','http://youtu.be/id','https://user@youtube.com/'])await assert.rejects(open(url))
 const url='https://www.youtube.com/watch?v=sample'
 await open(url)
 assert.deepEqual(calls,[[brave,'--new-window',url]])
})

test('Claude seat defaults to Opus and DeepSeek needs an explicit switch',async t=>{
 const {createRequire}=await import('node:module')
 const options=createRequire(import.meta.url)('../agents/agent-options.cjs')
 const before=process.env.BOARDROOM_CLAUDE
 t.after(()=>{if(before===undefined)delete process.env.BOARDROOM_CLAUDE;else process.env.BOARDROOM_CLAUDE=before})
 delete process.env.BOARDROOM_CLAUDE
 assert.deepEqual(options.select('claude'),{model:'claude-opus-5-5',effort:'low'})
 process.env.BOARDROOM_CLAUDE='deepseek'
 assert.equal(options.select('claude').model,'deepseek-flash[1m]')
})
