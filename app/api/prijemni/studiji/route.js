import { NextResponse } from 'next/server'
import { pristupKorisnika, ucitajFakultete } from '@/lib/prijemni/api.server'

export const dynamic = 'force-dynamic'

// GET /api/prijemni/studiji → { pristup, odabrani, fakulteti, azurirano }
// Bez plana: bez opisa, gradiva i pragova, osim praga odabranog besplatnog studija.
export async function GET() {
  try {
    const korisnik = await pristupKorisnika()
    return NextResponse.json({ ...korisnik, ...await ucitajFakultete(korisnik) }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('[prijemni/studiji]', error?.message)
    return NextResponse.json({ error: 'Studiji se trenutačno ne mogu učitati.' }, { status: 503 })
  }
}
