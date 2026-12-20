// Match the Fold editor on the laptop textures and on the presentation board.
const logo=new Image()
logo.src='/fold-icon.png'
export function foldScreen(m){
 const c=m.cv.getContext('2d'),width=m.cv.width
 const ink='#f5ede3',muted='#aea49c',accent='#ff882f',green='#a4d475'
 const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 function text(s,x,y,col=ink,size=24,font='Segoe UI'){
  c.font=size+'px '+font
  c.fillStyle=col;c.fillText(s,x,y)
 }
 const spans=/(\/\/.*$|#!.*$|"(?:\\.|[^"\\])*"|\b(?:as|let|impl|fn|struct|mut|return|pub|const|use|enum|if|else|match|for|in|while|loop|true|false|self|move|async|await|ref|trait|where)\b|\b\d+\b)/g
 let last
 function paint(data){
  last=data
  const {files,name,source,top,left,info,changed,busy,draft,sharing,owner}=data
  box(0,0,width,930,'#191514');box(0,0,width,60,'#201d1c')
  if(logo.naturalWidth)c.drawImage(logo,16,12,36,36)
  text('Fold',65,40,ink,30)
  text('Dosya     Düzen     Görünüm     Ara',158,39,ink,22)
  text(owner,600,39,muted,22)
  if(owner==='Burak')text('Masaüstü  F9',790,39,muted,22)
  text(sharing?'●  Tahtada':'Tahtaya yansıt',1030,39,sharing?green:accent,22)
  text('Çık  L',1320,39,ink,22)
  box(0,60,width,61,'#131110')
  files.forEach((file,i)=>{
   const x=i*232+9,active=file===name
   box(x,70,226,51,active?'#382d24':'#211e1d')
   if(active)box(x,70,226,4,accent)
   text(active?'⠿':'▤',x+13,104,active?accent:muted,21)
   text(file.split('/').pop()+(active&&draft?' •':''),x+47,104,active?ink:muted,21)
  })
  box(0,121,width,1,'#403c38')
  const lines=source.split('\n')
  for(let i=0;i<20&&i+top<lines.length;i++){
   const n=top+i,y=156+i*37
   if(n===changed){box(82,y-28,width-82,37,'#393123');box(82,y-28,4,37,accent)}
   text(String(n+1).padStart(4),18,y,n===changed?green:muted,20,'Consolas')
   let x=98
   lines[n].replaceAll('\t','    ').slice(left,left+105).split(spans).forEach((tok,j)=>{
    const color=j%2===0?ink:/^(\/\/|#!|")/.test(tok)?green:/^\d/.test(tok)?'#a3d2dc':accent
    text(tok,x,y,color,24,'Consolas');x+=c.measureText(tok).width
   })
  }
  box(1432,124+701*top/Math.max(lines.length-20,1),5,44,muted)
  box(0,873,width,57,'#201d1c');box(0,873,width,1,'#403c38')
  text('●',20,908,busy||draft?accent:green,19)
  c.save();c.beginPath();c.rect(45,874,900,55);c.clip();text(info,47,909,ink,21);c.restore()
  text('Sat '+(top+1)+', Süt '+(left+1)+'     '+name.split('.').pop().toUpperCase()+'     UTF-8     '+(source.includes('\r\n')?'CRLF':'LF')+'     100%',965,909,muted,20)
  m.paint()
 }
 if(!logo.complete)logo.addEventListener('load',()=>{if(last)paint(last)},{once:true})
 return paint
}
