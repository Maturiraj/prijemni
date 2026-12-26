/**
 * Prijemni po planovima:
 *   bez plana ('no-pro')  popis, rokovi i izračun za jedan studij
 *   Standard ('standard') izračun za sve studije, gradivo i usporedba do 2 studija
 *   Pro ('allowed')       uz to priprema, usporedba do 4 studija, spremanje i AI uvid
 */
export function pristupPrijemnima({ user, isPro, isPaid, loading, planResolved = true, devBypass = false }) {
  if (loading) return 'loading'
  if (!user) return 'no-session'
  if (isPro || devBypass) return 'allowed'
  if (isPaid) return 'standard'
  // Dok se plan učitava, ne nudimo nadogradnju nekome tko je možda već ima.
  return planResolved ? 'no-pro' : 'loading'
}

export const imaPlan = (status) => status === 'allowed' || status === 'standard'
