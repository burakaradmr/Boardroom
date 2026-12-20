// Keep the recent localStorage cache for startup and older builds. IndexedDB
// holds one structured snapshot per meeting, including unfinished meetings.
export function meetingArchive(notify) {
  const cacheKey = 'boardroom.history'
  let logs = []
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey))
    if (Array.isArray(cached)) logs = cached.filter(m => m?.id && Array.isArray(m.messages))
  } catch { notify('Son tutanaklar okunamadı. Arşiv açılıyor.') }

  let db, warned = false
  function warn() {
    if (!warned) notify('Kalıcı arşiv kullanılamıyor. Tutanakları dışa aktarabilirsin.')
    warned = true
  }

  function write(rows) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('meetings', 'readwrite')
      tx.oncomplete = resolve
      tx.onabort = () => reject(tx.error)
      const store = tx.objectStore('meetings')
      for (const row of rows) store.put(row)
    })
  }

  const ready = new Promise((resolve, reject) => {
    const request = indexedDB.open('boardroom.archive', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('meetings', {keyPath:'id'})
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Arşiv meşgul'))
    request.onsuccess = () => {
      db = request.result
      db.onversionchange = () => db.close()
      const read = db.transaction('meetings').objectStore('meetings').getAll()
      read.onerror = () => reject(read.error)
      read.onsuccess = () => {
        const all = new Map(read.result.map(m => [m.id, m]))
        const pending = logs.filter(m => {
          const old = all.get(m.id)
          return !old || (m.savedAt || m.end || m.start) > (old.savedAt || old.end || old.start)
        })
        for (const m of pending) all.set(m.id, m)
        const time = m => m.savedAt || m.end || m.start
        logs = [...all.values()].sort((a,b) => time(b) - time(a))
        resolve(pending.length ? write(pending) : undefined)
      }
    }
  }).catch(warn)

  function save(meeting) {
    meeting.savedAt = Date.now()
    logs = [meeting, ...logs.filter(m => m.id !== meeting.id)]
    try { localStorage.setItem(cacheKey, JSON.stringify(logs.slice(0,40))) }
    catch { notify('Son 40 tutanak için tarayıcı önbelleğinde yer kalmadı.') }
    ready.then(() => write([meeting])).catch(warn)
  }
  return {ready, save, get logs() { return logs }}
}
