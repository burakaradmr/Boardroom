const cell=t=>String(t||'').replace(/[|\n\r]+/g,' ').trim()
export function transcript(m,names,filename){
 const out=['# '+m.subject,'','- **Tarih:** '+new Date(m.start).toLocaleString('tr-TR'),'- **Tür:** '+(m.tour?'Ofis turu (ajanlar gezip inceledi)':m.demo?'Prova (hazır metin)':'Canlı toplantı'),'- **Gündem:** '+cell(m.brief),'']
 if(m.memory)out.push('## Önceki kararlar','',m.memory,'')
 const found=m.messages.filter(x=>x.issue?.kusur)
 if(found.length)out.push('## Yapılacaklar','','| Önem | Parça | Kusur | Öneri | Söyleyen |','|---|---|---|---|---|',...found.sort((a,b)=>(b.issue.onem||0)-(a.issue.onem||0)).map(x=>'| '+(+x.issue.onem||'-')+'/5 | '+[x.issue.parca,x.issue.kusur,x.issue.oneri].map(cell).join(' | ')+' | '+(names[x.who]||x.who)+' |'),'')
 out.push('## Konuşma','')
 for(const x of m.messages){
  out.push('### '+x.at+' · '+(names[x.who]||x.who)+(x.place?' · '+x.place:''),'')
  if(x.shot)out.push('!['+(names[x.who]||x.who)+' ne gördü]('+filename+'/'+x.shot+'.jpg)','')
  out.push(x.text,'')
  if(x.saw)out.push('> **Gözlem'+(x.eye?' ('+x.eye+')':'')+':** '+cell(x.saw),'')
  if(x.model)out.push('*'+x.model+'*','')
 }
 return out.join('\n')
}
