/**
 * Prijemni su dio plana Pro. Standard ovdje ima isto što i besplatni račun,
 * samo što mu poziv kaže da njegov plan prijemne ne uključuje.
 */
export function pristupPrijemnima({ user, isPro, loading, devBypass = false }) {
  if (loading) return 'loading'
  if (!user) return 'no-session'
  return isPro || devBypass ? 'allowed' : 'no-pro'
}
