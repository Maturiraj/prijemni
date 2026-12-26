/** @import { Fakultet, PragHistoryRow } from '@/lib/types/prijemni' */

async function zatrazi(url, init) {
  const res = await fetch(url, { cache: 'no-store', ...init })
  const tijelo = await res.json().catch(() => null)
  if (!res.ok || !tijelo) throw new Error(tijelo?.error || 'Podaci se trenutačno ne mogu učitati.')
  return tijelo
}

/**
 * Popis za trenutačnog korisnika. Pristup i podatke određuje poslužitelj.
 * @returns {Promise<{ pristup: string, odabrani: string|null, fakulteti: Fakultet[], azurirano: string|null }>}
 */
export const getPrijemni = () => zatrazi('/api/prijemni/studiji')

/**
 * Povijest potvrđenih pragova za jedan studij (za trend chart).
 * @returns {Promise<PragHistoryRow[]>}
 */
export const getPragoviHistory = async (studijId) =>
  (await zatrazi(`/api/prijemni/pragovi?studij=${encodeURIComponent(studijId)}`)).povijest

/** Trajno odabire besplatni studij uz račun, zajednički s kalkulatorom. */
export const odaberiBesplatniStudij = (kljuc) => zatrazi('/kalkulator/pragovi', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ studij: kljuc, racun: true }),
})
