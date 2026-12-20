// A local summary of the first change. Never execute or send file contents.
const lines=s=>s.replace(/\r\n/g,'\n').split('\n')
const blockSize=12
const encode=new TextEncoder()
async function digest(text){
 const hash=await crypto.subtle.digest('SHA-256',encode.encode(text))
 return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
}
export async function fingerprint(text){
 const rows=lines(text),chunks=[]
 for(let i=0;i<rows.length;i+=blockSize)chunks.push(digest(rows.slice(i,i+blockSize).join('\n')))
 return {hash:await digest(text),blocks:await Promise.all(chunks),count:rows.length}
}
export function review(file,old,now,before,after){
 const rows=lines(now),prior=old==null?null:lines(old)
 const a=prior||before?.blocks,b=prior?rows:after.blocks
 const label=file.split('/').pop()
 if(!a)return {file,line:1,note:label+' içeriği değişti.'}
 let i=0
 while(i<a.length&&i<b.length&&a[i]===b[i])i++
 if(i===a.length&&i===b.length)return {file,line:1,note:label+' satır sonları değişti.'}
 const from=prior?i:i*blockSize,line=Math.min(from+1,rows.length)
 const delta=rows.length-(prior?.length??before.count)
 const count=delta>0?delta+' satır arttı':delta<0?-delta+' satır azaldı':'satır sayısı aynı'
 if(!prior)return {file,line,note:label+' değişti, '+count+'. İlk fark '+line+'. satır civarında.'}
 let last=rows.length,prevEnd=prior.length
 while(last>i&&prevEnd>i&&rows[last-1]===prior[prevEnd-1]){last--;prevEnd--}
 const markers=[
  [/^(?:<<<<<<< |>>>>>>> |=======$)/,'Birleştirme işareti kalmış.'],
  [/\.(?:unwrap|expect)\s*\(/,'Hata durumunda uygulama durabilir. Bu satırı kontrol edelim.'],
  [/\b(?:todo|unimplemented)!\s*\(/,'Bu bölüm henüz uygulanmamış.']
 ]
 if(file.endsWith('.rs'))for(const [pattern,message] of markers){
  for(let n=i;n<last;n++){
   const row=rows[n].trim()
   if(!row.startsWith('//')&&pattern.test(row)&&!prior.includes(rows[n]))
    return {file,line:n+1,note:label+', satır '+(n+1)+'. '+message}
  }
 }
 const location=last===i?'Silinen bölümün yakınındayız.':'İlk fark '+line+'. satırda.'
 return {file,line,note:label+' değişti, '+count+'. '+location}
}
