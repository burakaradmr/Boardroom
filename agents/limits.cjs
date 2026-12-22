'use strict'
// What a model may touch while it answers: nothing on this computer, except the picture or recording of its own turn.
// Shared by meeting turns and the Fold code helper.
const fs=require('node:fs'),path=require('node:path')
const {windows}=require('../server/cli.cjs')
// Without the user's config there are no MCP servers, and without their rules no pre-approved commands.
// AGENTS.md files above the folder and the list of skills have their own switches. Only the one in ~/.codex has none.
// Current models reach the built-in tools through one exec tool, so the host behind it is switched off as well.
const codex=['exec','--skip-git-repo-check','--ephemeral','-s','read-only','--ignore-user-config','--ignore-rules','--no-subagents',
 ...['apps','plugins','shell_tool','view_image','code_mode_host'].flatMap(name=>['--disable',name]),'-c','web_search="disabled"',
 '-c','project_doc_max_bytes=0','-c','skills.include_instructions=false']
const blocked=['command(*)','write_file(*)','read_url(*)','execute_url(*)','mcp(*)']
// agy has no rule for "only this folder", and the user's own settings may open the whole disk to it.
// Deny rules always win, so deny everything beside the path that leads to the folder.
function beside(dir){
 const home=fs.realpathSync.native(dir),found=[]
 // "C:\Documents and Settings" is a link to C:\Users. Denying such a link would close our own folder too.
 const leadsHome=p=>{try{const rel=path.relative(fs.realpathSync.native(p),home);return !rel.startsWith('..')&&!path.isAbsolute(rel)}catch{return false}}
 for(let at=home,up=path.dirname(at);up!==at;at=up,up=path.dirname(up))
  for(const name of fs.readdirSync(up)){const p=path.join(up,name);if(!leadsHome(p))found.push(p)}
 if(windows)for(const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')if(!home.toUpperCase().startsWith(letter+':'))found.push(letter+':\\')
 return found
}
// The seat is its own agy agent: only the tools it needs, and none of the user's global rules, skills or plugins.
function agy(dir,media=[]){
 const agents=path.join(dir,'.agents','agents'),settings=path.join(dir,'agy.json')
 const closed=media.length?[settings,...beside(dir)]:['*']
 fs.mkdirSync(agents,{recursive:true})
 fs.writeFileSync(settings,JSON.stringify({permissions:{allow:[],deny:[...blocked,...closed.map(p=>'read_file('+p+')')]}}))
 fs.writeFileSync(path.join(agents,'boardroom.md'),`---
name: boardroom
description: Boardroom toplantısında yanıt veren katılımcı
tools: ${JSON.stringify(media.length?['read_file']:[])}
subagent: false
inheritCustomizations: false
excludeDefaultComponents: true
---

# Görev

Mesajda istenen yanıtı ver, başka bir şey ekleme.${media.length?' Açabileceğin dosyalar:\n'+media.map(f=>'- '+path.join(dir,f)).join('\n'):''}
`)
 return ['--no-server','--agent','boardroom','--mode','plan','--settings',settings]
}
// Before version 19.2 --no-tools left the user's MCP servers on, so every place omp finds them is switched off too.
const sources=['native','omp-plugins','claude','agent-plugins','claude-plugins','codex','cursor','gemini','opencode','mcp-json']
function omp(dir){
 const config=path.join(dir,'omp.yml')
 fs.writeFileSync(config,JSON.stringify({disabledProviders:sources}))
 return ['-p','--no-tools','--config',config,'--no-session','--no-context-files','--no-skills','--no-rules','--no-extensions','--no-lsp','--no-title']
}
module.exports={codex,agy,omp}
