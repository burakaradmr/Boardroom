export function recordName(m, ali = false) {
  const d = new Date(m.start)
  const pad = n => String(n).padStart(2, '0')
  const date = [d.getFullYear(), pad(d.getMonth()+1), pad(d.getDate())].join('-')
  const kind = ali ? 'alibaba' : m.tour ? 'ofis-turu' : 'toplanti'
  return date + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '-' + kind + '-' + m.id
}

const projectKey = s => s.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('tr')

export function previousDecisions(logs, subject) {
  const key = projectKey(subject)
  if (!key) return ''
  return logs.filter(m => m.end && !m.demo && !m.tour && projectKey(m.subject) === key)
    .sort((a,b) => b.end - a.end)
    .map(m => {
      const decision = m.messages.findLast(x => x.who === 'decision')
      if (!decision) return ''
      const text = decision.text
      return new Date(m.end).toLocaleDateString('tr-TR') + ' · ' +
        (text.length > 400 ? text.slice(0,399) + '…' : text)
    }).filter(Boolean).slice(0,3).join('\n')
}

export function discussion(item, meeting, names, budget) {
  if (item.opening) return ''
  const history = meeting.messages.filter(m => !m.ballot)
    .map(m => names[m.who] + ': ' + m.text).join('\n')
  return history.slice(-Math.max(1, Math.min(8000, budget)))
}

export function instructions(item, role) {
  if (item.vote) return 'Gizli oylama. Son oylama önerisini bağımsız değerlendir. Yalnızca EVET, HAYIR veya ÇEKİMSER yaz. Jest ve gerekçe ekleme.'
  if (item.opening) {
    const focus = {codex:'Teknik uygulanabilirlik', claude:'Riskler ve doğrulama', gemini:'Ürün ve kullanıcı deneyimi'}
    return (focus[item.who] || 'Uzmanlık alanın') + ' açısından bağımsız bir ilk görüş sun. Bir gerekçe ve somut öneri ver.'
  }
  if (item.question) return role
  return role + (item.round === 2
    ? ' Önceki bir iddiayı sorgula ve nasıl sınanacağını söyle.'
    : ' İtirazları değerlendir, önerini güncelle ve sonraki adımı belirt.')
}

// Partial totals live only on the queue, never in the saved meeting.
export function ballotQueue(keys, round) {
  const ballot = {counts:{EVET:0, HAYIR:0, 'ÇEKİMSER':0}, skipped:0}
  return keys.map(who => ({who, round, vote:true, ballot}))
}

export function countVote(ballot, raw) {
  if (raw === null) { ballot.skipped++; return }
  const vote = raw.replace(/[*_`#]/g,'').trim().toLocaleUpperCase('tr')
    .match(/^(EVET|HAYIR|ÇEKİMSER)(?=$|[\s.,!?:;])/u)?.[1]
  if (!vote) throw Error('Geçerli oy alınamadı.')
  ballot.counts[vote]++
}

export function resultText({counts, skipped}) {
  const lines = Object.entries(counts).map(([k,v]) => k + ' ' + v)
  if (skipped) lines.push('ATLANDI ' + skipped)
  return lines.join('   ·   ')
}
