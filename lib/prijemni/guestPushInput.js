import { ECDH, createHash } from 'node:crypto'

export const NAJVECI_ZAHTJEV = 16 * 1024
// Klijent šalje sve studije s rokom, ne samo odabrane, pa granica mora biti iznad veličine kataloga.
export const NAJVISE_STUDIJA = 200
const NAJDUZA_ADRESA = 1024

const PUSH_SERVISI = [
  /^fcm\.googleapis\.com$/,
  /^(?:[a-z0-9-]+\.)*push\.services\.mozilla\.com$/,
  /^(?:[a-z0-9-]+\.)*push\.apple\.com$/,
  /^(?:[a-z0-9-]+\.)+notify\.windows\.com$/,
]
const PLATFORME = new Set(['desktop', 'mobile-ios', 'mobile-android'])

/** Tijelo do zadane veličine kao objekt. Vraća { status } kad nije prihvatljivo. */
export async function procitajTijelo(request) {
  if (Number(request.headers.get('content-length')) > NAJVECI_ZAHTJEV) return { status: 413 }
  const dijelovi = []
  let ukupno = 0
  const citac = request.body?.getReader()
  if (!citac) return { status: 400 }
  try {
    for (;;) {
      const { done, value } = await citac.read()
      if (done) break
      ukupno += value.byteLength
      if (ukupno > NAJVECI_ZAHTJEV) {
        await citac.cancel().catch(() => {})
        return { status: 413 }
      }
      dijelovi.push(value)
    }
    const tijelo = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(dijelovi)))
    return tijelo && typeof tijelo === 'object' && !Array.isArray(tijelo) ? { tijelo } : { status: 400 }
  } catch {
    return { status: 400 }
  }
}

export function ispravnaAdresa(adresa) {
  if (typeof adresa !== 'string' || adresa.length > NAJDUZA_ADRESA) return false
  let url
  try { url = new URL(adresa) } catch { return false }
  return url.href === adresa && url.protocol === 'https:' && !url.port && !url.username && !url.password
    && !url.hash && url.pathname.length > 1 && PUSH_SERVISI.some((s) => s.test(url.hostname))
}

const bajtovi = (v, znakova) => (typeof v === 'string' && new RegExp(`^[A-Za-z0-9_-]{${znakova}}={0,2}$`).test(v) ? Buffer.from(v, 'base64url') : null)

/** Nekomprimirani P-256 ključ (65 bajtova, točka na krivulji) i tajna od 16 bajtova, kako ih daje preglednik. */
export function ispravniKljucevi(p256dh, authKey) {
  const kljuc = bajtovi(p256dh, 87)
  if (kljuc?.length !== 65 || kljuc[0] !== 4 || bajtovi(authKey, 22)?.length !== 16) return false
  try { return !!ECDH.convertKey(kljuc, 'prime256v1') } catch { return false }
}

/** Popis bez ponavljanja, ili null kad oblik nije ispravan. */
export function popisStudija(ids) {
  if (ids === undefined || ids === null) return []
  if (!Array.isArray(ids) || ids.length > NAJVISE_STUDIJA) return null
  if (!ids.every((id) => typeof id === 'string' && /^[a-z0-9_-]{1,64}$/i.test(id))) return null
  return [...new Set(ids)]
}

export const opisUredaja = (b) => ({
  user_agent: typeof b.user_agent === 'string' ? b.user_agent.slice(0, 512) : null,
  platform: PLATFORME.has(b.platform) ? b.platform : null,
})

/** IPv6 korisnik ima cijeli /64, pa se računa samo taj dio. */
function mreza(ip) {
  if (!ip.includes(':') || ip.includes('.')) return ip
  const [lijevo, desno] = ip.toLowerCase().split('::')
  const l = lijevo ? lijevo.split(':') : []
  const d = desno ? desno.split(':') : []
  const sve = desno === undefined ? l : [...l, ...Array(Math.max(0, 8 - l.length - d.length)).fill('0'), ...d]
  return sve.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')
}

/** Ključ ograničenja u obliku UUID-a, jer ga lib/rate-limit tako prima. Adresa se ne sprema. */
export function kljucPosiljatelja(headers) {
  // Produkcija je na Vercelu, koji oba zaglavlja sam postavlja i ne prenosi ih od klijenta.
  const ip = headers.get('x-real-ip') || headers.get('x-forwarded-for')?.split(',')[0]
  const h = createHash('sha256').update(`guest-push:${ip ? mreza(ip.trim()) : 'nepoznato'}`).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`
}
