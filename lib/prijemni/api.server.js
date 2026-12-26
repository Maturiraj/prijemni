import 'server-only'
import { isDevBypass } from '@/lib/auth/devBypass'
import { tierAtLeast } from '@/lib/billing/getEffectiveTier'
import { loadUserTier } from '@/lib/billing/subscriptions'
import { TierUnavailableError } from '@/lib/billing/tierUnavailable'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { primijeniSluzbene, zaPristup } from '@/lib/prijemni/sluzbeno'
import { imaPlan } from '@/lib/prijemni/pristup'

/** @import { Studij, Fakultet, PragHistoryRow } from '@/lib/types/prijemni' */

/**
 * Pristup trenutačnog korisnika. Plan čita iz istog izvora kao requirePro.
 * @returns {Promise<{ pristup: 'no-session'|'no-pro'|'standard'|'allowed', odabrani: string|null }>}
 */
export async function pristupKorisnika() {
  const { data, error } = await (await createClient()).auth.getUser()
  // Bez prijave Supabase vraća 4xx. Kvar provjere nije isto što i gost.
  if (error && error.name !== 'AuthSessionMissingError' && !(error.status >= 400 && error.status < 500 && error.status !== 429)) throw error
  const user = data?.user
  if (!user) return { pristup: 'no-session', odabrani: null }

  const tier = isDevBypass(user.email) ? 'pro' : await loadUserTier(user.id).catch((e) => {
    // Potvrđeni plan je dovoljan. Nepoznat plan nije besplatan, jer bi ponudio trajni izbor.
    if (e instanceof TierUnavailableError && tierAtLeast(e.knownTier, 'starter')) return e.knownTier
    throw e
  })
  if (tier === 'pro') return { pristup: 'allowed', odabrani: null }
  if (tier === 'starter') return { pristup: 'standard', odabrani: null }

  const izbor = await createAdminClient()
    .from('free_study_choice').select('studij_key').eq('user_id', user.id).maybeSingle()
  if (izbor.error) throw izbor.error
  return { pristup: 'no-pro', odabrani: izbor.data?.studij_key ?? null }
}

/**
 * Fakulteti sa studijima, s podacima na koje korisnik ima pravo.
 * @returns {Promise<{ fakulteti: Fakultet[], azurirano: string|null }>}
 */
export async function ucitajFakultete({ pristup, odabrani }) {
  const db = createAdminClient()
  const [studiji, provjera] = await Promise.all([
    db.from('studiji_view').select('*').order('fakultet_id').order('popularnost', { ascending: false }),
    db.from('pragovi').select('last_verified_at').not('last_verified_at', 'is', null)
      .order('last_verified_at', { ascending: false }).limit(1),
  ])
  if (studiji.error) throw studiji.error

  /** @type {Map<string, Fakultet>} */
  const map = new Map()
  for (const s of /** @type {Studij[]} */ (studiji.data ?? [])) {
    if (!map.has(s.fakultet_id)) {
      map.set(s.fakultet_id, {
        id: s.fakultet_id,
        short: s.fak_short,
        name: s.fak_name,
        grad: s.grad,
        sveuciliste: null,
        sym: s.sym,
        color: s.color,
        glyph_bg: s.glyph_bg,
        web_url: s.web_url,
        opis: null,
        sort_order: 100,
        studiji: [],
      })
    }
    map.get(s.fakultet_id).studiji.push(zaPristup(primijeniSluzbene(s), { plan: imaPlan(pristup), odabrani }))
  }
  return { fakulteti: Array.from(map.values()), azurirano: provjera.data?.[0]?.last_verified_at ?? null }
}

/**
 * Povijest pragova za jedan studij (za trend chart).
 * Samo potvrđeni redci s poveznicom na izvor; ostali su procjene.
 *
 * @param {string} studijId
 * @returns {Promise<PragHistoryRow[]>}
 */
export async function getPragoviHistory(studijId) {
  const { data, error } = await createAdminClient()
    .from('pragovi')
    .select('godina, prag, prijavljenih, upisanih')
    .eq('studij_id', studijId)
    .eq('verified', true)
    .not('source_url', 'is', null)
    .order('godina', { ascending: true })

  if (error) throw error
  return data ?? []
}
