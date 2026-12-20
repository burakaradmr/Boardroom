export const normalize=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i').replace(/['’]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
const aliases={gemini:/\b(?:gemini|cemini|ceminay|jemini|geminay|jimmy)/,claude:/\b(?:claude|klod|klot|klaud|klaude|clod)/,codex:/\b(?:codex|kodeks|kodex)/,ceo:/\b(?:benim|bana|ben|burak)/,deep:/deepseek|dip sik|dipsik/,flash:/flas/,glm:/\bglm/,plus:/\bplus/,max:/\b(?:maks|max)/}
// Spoken and typed requests use the same Turkish names and plural forms.
export function deskRequest(raw, ids, ali=false, recipient='auto'){
 const t=normalize(raw)
 const named=ids.filter(id=>aliases[ali?({codex:'flash',claude:'plus',gemini:'max'}[id]||id):id]?.test(t))
 const team=/\b(hepiniz|herkes|tum ajanlar|butun ajanlar|ekip|arkadaslar|gencler|kurul|birlikte)\b/.test(t)
 const plural=/\b(gelin|gelinize|gelir misiniz|misiniz|cozun|bakin|gelirseniz|cozermisiniz|cozebilirmisiniz)\b/.test(t)
 const targets=named.length?named:ids.includes(recipient)?[recipient]:team||plural||recipient==='all'?ids:[ali?'codex':'claude']
 if(/\b(diyelim|duzeltme|duzeltmeyin|duzeltmesin|cozmesin|bakma|bakmayin|yazma|yazmayin|dersem|dedigimde|mesela|ornegin|gelme|gelmeyin|gelmesin|gelmeden|cozme|cozmeyin|yapma|yapmayin|donme|donmeyin)\b/.test(t))return null
 if(/\b(yerinize|yerine|yerlerinize|koltuguna|koltuklariniza|masaniza|masana) (geri )?(don|gec|otur)\w*\b/.test(t))return {targets:named.length?named:ids,back:true}
 const come=/\b(gel|gelip|gelin|gelsin|gelsinler|gelir|gelebilir|gelirmisin|gelirmisiniz|gelebilirmisin|gelebilirmisiniz)\b/.test(t)
 const device=/bilgisayar|laptop|mac ?book|ekranim|yanima|masama|buraya|benim makine/.test(t)
 const solve=/\b(coz|duzelt|incele|yardim|bak|halle(t|d)|kontrol et)\w*/.test(t)
 if(!(come&&(device||solve)||device&&solve||solve&&named.length&&/\b(bunu|sunu|sorunu|hatayi)\b/.test(t)))return null
 const draft=/\bfold\w*\b|main rs|files rs|inbox rs/.test(t)&&/\b(duzelt|coz|uygula|kodla|yaz|degistir)\w*/.test(t)
 return {targets,solve:solve||draft,draft}
}
export function intent(raw,ids,ali=false){
 const t=normalize(raw),mentions=[]
 for(const key of ids){
  const i=t.search(ali&&['codex','claude','gemini'].includes(key)?aliases[{codex:'flash',claude:'plus',gemini:'max'}[key]]:aliases[key])
  if(i>=0)mentions.push({i,key})
 }
 mentions.sort((a,b)=>a.i-b.i)
 const list=mentions.map(a=>a.key),who=list[0],device=/mac ?boo?k|mek ?bu?k|l[ae]p ?to[pb]|bilgisayar|dizustu|notebook/.test(t)
 const write=/\b(?:yaz|yazin|yazsin|kodla|kodlayin|kodlasin|uygula|uygulayin|uygulasin|kodu duzenle|koda gecir)\b/.test(t)
 if(t==='taslagi iptal et')return {op:'undo'}
 if(/\b(?:yazma|kodlama|yazmayin|hayir yazma|durdur|iptal et|vazgectim)\b/.test(t))return {op:'cancel'}
 if(/\b(?:kaldirma|cekme|kaydetme|acma|kapatma|verme|yazmasin|yapma|yazmadan|yazmam|degil)\b|\b(?:mi|mu|ne dersin|sence|mesela|ornegin|eger|diyelim|deyince|dersem)\b/.test(t)||raw.includes('?'))return null
 const share=/tahta|sunum|buyuk ekran|televizyon/.test(t)
 if(share&&!device&&/yansit|goster|paylas|kapat|kaldir|indir/.test(t)&&!write)return {op:'share',on:!/(kapat|kaldir|birak|durdur)/.test(t)}
 let transfer=null
 if(device&&list.length>=2&&/\b(?:al|alip|alsin|ver|versin|uzat|uzatsin|devret|getir|getirsin|gecir|dondur)\b/.test(t)){
  const reversed=/\b(?:al|alip|alsin)\b/.test(t)
  const firstOwner=/\b\w+(?:nin|nun|in|un|den|dan)\b/.test(t.slice(0,mentions[1].i))
  const reverse=reversed&&!firstOwner||/\w+(?:ya|ye)\b/.test(t.slice(0,mentions[1].i))
  transfer=reverse?[list[1],list[0]]:[list[0],list[1]]
  if(!write)return {op:'give',transfer}
 }
 if(device&&!write){
  const off=/\b(?:kaldir|cek|topla|gizle|kapat|kenara|koymayin)/.test(t),on=/\b(?:ac|geri|koy|cikar|getir|goster)/.test(t)
  if(off||on){
   const except=/haric|disinda|disindakiler|kalsin|disindaki/.test(t),only=/sadece|yalniz|bir tek/.test(t)
   const team=ids.filter(k=>k!=='ceo'||/benim|ben de|ben dahil/.test(t))
   return {op:'devices',on:!off,ids:except?team.filter(k=>!list.includes(k)):list.length?list:team,keep:except?list:[],hide:only&&on?team.filter(k=>!list.includes(k)):[]}
  }
 }
 const file=/files rs|fayls|dosyalar rs/.test(t)?'src/files.rs':/main rs|meyn|ana dosya/.test(t)?'src/main.rs':/cargo toml|kargo toml/.test(t)?'Cargo.toml':/readme|ridmi/.test(t)?'README.md':/build rs/.test(t)?'build.rs':null
 if(write)return {op:'write',who:transfer?.[1]||who,transfer,file}
 if(file&&/ac|git|goster/.test(t))return {op:'file',file}
 if(/^(?:(?:evet|tamam|hadi|peki) )?(?:kaydet|dosyaya kaydet|degisiklikleri kaydet|taslagi kaydet|kodu kaydet|diske kaydet|fold a kaydet)$/.test(t))return {op:'save'}
 if(/^(?:geri al|taslagi sil|taslagi at)$/.test(t))return {op:'undo'}
 if(/^(?:fold u |foldu |kodu |projeyi )?(?:kontrol et|cargo check|kargo cek|derlemeyi kontrol et)$/.test(t))return {op:'check'}
 if(/^(?:kaynaklari yenile|dosyalari yenile)$/.test(t))return {op:'reload'}
 if(/^(?:evet|olur|tamam|yapabilirsin|aynen|evet yap)$/.test(t))return {op:'approve'}
 return null
}
