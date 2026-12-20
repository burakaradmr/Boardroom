// Real clock + live Antalya weather -> one ambient state for the sky and the room.
// Test overrides: ?saat=14:30  ?hava=acik|bulut|kapali|sis|yagmur|saganak|firtina|kar
const LAT=36.8969, LON=30.7133, TZ='Europe/Istanbul'
const rad=Math.PI/180
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}

// Solar elevation in degrees (low-precision almanac, < 0.5 deg error)
export function sunElevation(date,lat=LAT,lon=LON){
  const d=date.getTime()/86400000-10957.5
  const g=(357.529+.98560028*d)*rad, q=280.459+.98564736*d
  const L=(q+1.915*Math.sin(g)+.020*Math.sin(2*g))*rad, e=(23.439-.00000036*d)*rad
  const ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)), dec=Math.asin(Math.sin(e)*Math.sin(L))
  const gmst=((18.697374558+24.06570982441908*d)%24+24)%24
  const H=(gmst*15+lon)*rad-ra
  return Math.asin(Math.sin(lat*rad)*Math.sin(dec)+Math.cos(lat*rad)*Math.cos(dec)*Math.cos(H))/rad
}

// WMO weather code -> look
function look(code){
  if(code===0) return {cloud:0,fog:0,rain:0,label:'Açık'}
  if(code===1) return {cloud:.25,fog:0,rain:0,label:'Az bulutlu'}
  if(code===2) return {cloud:.55,fog:0,rain:0,label:'Parçalı bulutlu'}
  if(code===3) return {cloud:.9,fog:.05,rain:0,label:'Kapalı'}
  if(code===45||code===48) return {cloud:.75,fog:.8,rain:0,label:'Sisli'}
  if(code>=51&&code<=57) return {cloud:.85,fog:.2,rain:.3,label:'Çisenti'}
  if(code>=61&&code<=67) return {cloud:.95,fog:.25,rain:.65,label:'Yağmurlu'}
  if(code>=71&&code<=77||code===85||code===86){const s=({71:.5,77:.45,75:1,86:1})[code]??.75; return {cloud:.95,fog:.10+.10*s,rain:0,snow:s,label:s<.6?'Hafif karlı':s<1?'Karlı':'Yoğun karlı'}}
  if(code>=80&&code<=82) return {cloud:.9,fog:.25,rain:.85,label:'Sağanak'}
  if(code>=95) return {cloud:1,fog:.3,rain:1,label:'Fırtına'}
  return {cloud:.4,fog:0,rain:0,label:'Bulutlu'}
}
const OVERRIDE={acik:0,bulut:2,kapali:3,sis:45,yagmur:63,saganak:81,firtina:95,kar:73}

function clockDate(q){
  const s=q.get('saat'); const now=new Date()
  if(!s||!/^\d{1,2}:\d{2}$/.test(s)) return now
  const [hh,mm]=s.split(':').map(Number), tr=new Date(now.getTime()+3*3600e3) // Türkiye: sabit UTC+3
  return new Date(Date.UTC(tr.getUTCFullYear(),tr.getUTCMonth(),tr.getUTCDate(),hh-3,mm))
}

export function ambientClock(onChange){
  const q=new URLSearchParams(location.search)
  const state={night:1,dusk:0,dawn:0,elevation:-30,cloud:.3,fog:0,rain:0,snow:0,temp:null,label:'',clock:'',live:false}
  let wx=null, again=0, wait=30e3
  const fmt=new Intl.DateTimeFormat('tr-TR',{timeZone:TZ,hour:'2-digit',minute:'2-digit'})
  function compute(){
    const now=clockDate(q), el=sunElevation(now)
    const day=smooth(-7,3,el)                     // civil twilight -> full day
    state.elevation=el; state.night=1-day
    state.dawn=sunElevation(new Date(now.getTime()+6e5))>el?1:0   // rising sun: other side of the window, cooler air
    state.dusk=smooth(-8,-1,el)*(1-smooth(5,15,el)) // golden/blue hour band
    const w=look(q.get('hava') in OVERRIDE?OVERRIDE[q.get('hava')]:(wx?.code??1))
    state.cloud=Math.max(w.cloud,wx&&!q.get('hava')?(wx.cloud??0)/100*.95:0)
    state.fog=w.fog; state.rain=w.rain; state.snow=w.snow||0; state.label=w.label
    state.temp=wx?.temp??null; state.clock=fmt.format(now)
    onChange(state)
  }
  async function pull(){
    if(q.get('hava')) return
    try{
      const res=await fetch('/api/weather',{method:'POST',headers:{'X-Room':document.querySelector('meta[name=room]').content},body:'{}'})
      const j=await res.json(); if(!res.ok||j.error||j.offline) throw Error(j.error||'offline')
      wx=j; state.live=true; wait=30e3
    }catch{ // keep the last known sky, try again quietly: 30 s, 1 min, 2 min ... 10 min
      state.live=!!wx; clearTimeout(again); again=setTimeout(()=>pull().then(compute),wait); wait=Math.min(wait*2,600e3)
    }
  }
  compute(); pull().then(compute)
  setInterval(compute,60000)
  setInterval(()=>pull().then(compute),10*60000)
  return state
}
