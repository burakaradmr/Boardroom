'use strict'
// Features tied to one operating system. The meeting does not need any of them.
const supported={orca:['win32','./windows/orca-window.cjs','Orca'],brave:['win32','./windows/brave-window.cjs','Brave'],foldApp:['win32',null,'Fold penceresi']}
function use(name){
 const [os,file,label]=supported[name]
 if(process.platform!==os)throw Error(label+' bağlantısı yalnızca Windows’ta çalışır.')
 return file&&require(file)
}
module.exports={use}
