/**
 * Prijemni su dio plana Pro. Standard ovdje ima isto što i besplatni račun,
 * samo što mu poziv kaže da njegov plan prijemne ne uključuje.
 */
export function pristupPrijemnima({ user, isPro, loading, planResolved = true, devBypass = false }) {
  if (loading) return 'loading'
  if (!user) return 'no-session'
  if (isPro || devBypass) return 'allowed'
  // Dok se plan učitava, ne nudimo nadogradnju nekome tko možda već ima Pro.
  return planResolved ? 'no-pro' : 'loading'
}
