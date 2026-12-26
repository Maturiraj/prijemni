import { NextResponse } from 'next/server'
import { requireStandardOrPro } from '@/lib/billing/requirePro'
import { getPragoviHistory } from '@/lib/prijemni/api.server'

// GET /api/prijemni/pragovi?studij=ID → { povijest }. Standard i Pro.
export async function GET(request) {
  const deny = await requireStandardOrPro(request, { source: 'prijemni-pragovi' })
  if (deny) return deny
  const studij = new URL(request.url).searchParams.get('studij') ?? ''
  if (!/^[a-z0-9_-]{1,64}$/i.test(studij)) return NextResponse.json({ error: 'Neispravan studij.' }, { status: 400 })
  try {
    return NextResponse.json({ povijest: await getPragoviHistory(studij) }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('[prijemni/pragovi]', error?.message)
    return NextResponse.json({ error: 'Povijest pragova trenutačno nije dostupna.' }, { status: 503 })
  }
}
