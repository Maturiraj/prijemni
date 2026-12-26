import { NextResponse } from 'next/server'
import { requirePro } from '@/lib/billing/requirePro'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

// POST /api/prijemni/compare-sets  { name, studij_ids }  → { set }
// Spremanje usporedbe je Pro. Vlastite zapise korisnik čita i briše izravno.

const ispravniStudiji = (ids) => Array.isArray(ids) && ids.length >= 2 && ids.length <= 4
  && ids.every((id) => typeof id === 'string' && /^[a-z0-9_-]{1,64}$/i.test(id))
  && new Set(ids).size === ids.length

export async function POST(request) {
  const deny = await requirePro(request, { source: 'compare-sets' })
  if (deny) return deny

  const body = await request.json().catch(() => null)
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  if (!name || name.length > 80 || !ispravniStudiji(body.studij_ids)) {
    return NextResponse.json({ error: 'Upiši naziv do 80 znakova i odaberi 2–4 studija.' }, { status: 400 })
  }

  const { data: { user } } = await (await createClient()).auth.getUser()
  if (!user) return NextResponse.json({ error: 'Nisi prijavljen.' }, { status: 401 })

  const { data, error } = await createAdminClient()
    .from('user_compare_sets')
    .insert({ user_id: user.id, name, studij_ids: body.studij_ids })
    .select('id, name, studij_ids, created_at')
    .single()
  if (error) {
    console.error('[compare-sets]', error.message)
    return NextResponse.json({ error: 'Spremanje trenutačno nije uspjelo.' }, { status: 500 })
  }
  return NextResponse.json({ set: data })
}
