import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getGuestSid } from '@/lib/prijemni/guestSessionServer'
import { ispravnaAdresa, ispravniKljucevi, kljucPosiljatelja, opisUredaja, popisStudija, procitajTijelo } from '@/lib/prijemni/guestPushInput'
import { checkRateLimitByKey } from '@/lib/rate-limit'

// Kratak razmak umjesto male kvote: cijela škola može dijeliti jednu adresu.
const RAZMAK_MS = 3_000

function serverError(error) {
  console.error('[guest-push]', error.message)
  return NextResponse.json({ error: 'Spremanje trenutačno nije uspjelo.' }, { status: 500 })
}

const odbijeno = (status = 400) => NextResponse.json({ ok: false, error: 'Neispravan zahtjev.' }, { status })

async function previseZahtjeva(request) {
  const { limited, retryAfterSec } = await checkRateLimitByKey(kljucPosiljatelja(request.headers), 'guest-push', RAZMAK_MS)
  if (!limited) return null
  return NextResponse.json(
    { ok: false, error: 'Previše zahtjeva. Pokušaj ponovno za nekoliko sekundi.' },
    { status: 429, headers: { 'Retry-After': String(Math.max(1, retryAfterSec)) } })
}

/** null kad svi studiji postoje, inače odgovor s greškom. */
async function provjeriStudije(db, ids) {
  if (!ids.length) return null
  const { data, error } = await db.from('studiji').select('id').in('id', ids)
  if (error) return serverError(error)
  return new Set((data ?? []).map((s) => s.id)).size === ids.length ? null : odbijeno()
}

// Guest (nelogirani) push pretplate. session_id se veže iz httpOnly cookieja.
// Autentificirani korisnici NE koriste ovu rutu (idu preko RLS-a s user_id).

export async function POST(request) {
  const { tijelo: b, status } = await procitajTijelo(request)
  if (!b) return odbijeno(status)
  const studiji = popisStudija(b.studij_ids)
  if (!studiji || !ispravnaAdresa(b.endpoint) || !ispravniKljucevi(b.p256dh, b.auth_key)) return odbijeno()
  const limit = await previseZahtjeva(request)
  if (limit) return limit

  const db = createAdminClient()
  const sid = await getGuestSid({ create: true })
  const uredaj = opisUredaja(b)
  // Provjera postojećeg zapisa, studija i upis jedna su radnja u bazi.
  const { data: ishod, error } = await db.rpc('save_guest_push', {
    p_session_id: sid,
    p_endpoint: b.endpoint,
    p_p256dh: b.p256dh,
    p_auth_key: b.auth_key,
    p_studij_ids: studiji,
    p_platform: uredaj.platform,
    p_user_agent: uredaj.user_agent,
  })
  if (error) return serverError(error)
  if (ishod === 'ok') return NextResponse.json({ ok: true })
  if (ishod === 'refused' || ishod === 'unknown_studij') return odbijeno()
  return serverError(new Error('save_guest_push: neočekivan odgovor'))
}

export async function PATCH(request) {
  const sid = await getGuestSid()
  const { tijelo: b, status } = await procitajTijelo(request)
  if (!b) return odbijeno(status)
  const studiji = popisStudija(b.studij_ids)
  if (!sid || !studiji || !ispravnaAdresa(b.endpoint)) return odbijeno()
  const limit = await previseZahtjeva(request)
  if (limit) return limit

  const db = createAdminClient()
  const greska = await provjeriStudije(db, studiji)
  if (greska) return greska
  const { error } = await db.from('push_subscriptions')
    .update({ studij_ids: studiji, updated_at: new Date().toISOString() })
    .eq('endpoint', b.endpoint)
    .eq('session_id', sid)
  if (error) return serverError(error)
  return NextResponse.json({ ok: true })
}

// Odjava nije ograničena i prima i ranije spremljene adrese, da uvijek uspije.
export async function DELETE(request) {
  const sid = await getGuestSid()
  const { tijelo: b, status } = await procitajTijelo(request)
  if (!b) return odbijeno(status)
  if (!sid || typeof b.endpoint !== 'string' || !b.endpoint) return odbijeno()
  const db = createAdminClient()
  const { error } = await db.from('push_subscriptions')
    .delete()
    .eq('endpoint', b.endpoint)
    .eq('session_id', sid)
  if (error) return serverError(error)
  return NextResponse.json({ ok: true })
}
