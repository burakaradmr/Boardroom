'use strict'
// Puts fake programs into an empty folder, in the same form npm uses on each system.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
module.exports=(names=['codex','claude','agy'])=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'boardroom cli ')),target=path.join(__dirname,'cli.cjs')
 for(const name of names){
  const entry=path.join(dir,name+'-entry.cjs')
  fs.writeFileSync(entry,`process.argv.splice(2,0,${JSON.stringify(name)});require(${JSON.stringify(target)})\n`)
  if(process.platform==='win32')fs.writeFileSync(path.join(dir,name+'.cmd'),'@ECHO off\r\nSET dp0=%~dp0\r\n"%_prog%"  "%dp0%\\'+name+'-entry.cjs" %*\r\n')
  else fs.writeFileSync(path.join(dir,name),'#!/bin/sh\nexec "'+process.execPath+'" "'+entry+'" "$@"\n',{mode:0o755})
 }
 return {dir,remove:()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:5})}
}
