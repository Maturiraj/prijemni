/**
 * Prijemni po planovima; vrijednost šalje poslužitelj (lib/prijemni/api.server.js):
 *   gost ('no-session')   popis i rokovi
 *   bez plana ('no-pro')  uz to izračun za jedan studij
 *   Standard ('standard') izračun za sve studije, gradivo i usporedba do 2 studija
 *   Pro ('allowed')       uz to priprema, usporedba do 4 studija, spremanje i AI uvid
 * Dok se učitava, vrijednost je 'loading'.
 */
export const imaPlan = (status) => status === 'allowed' || status === 'standard'

/** Zašto nema praga: nije u planu ili nije potvrđen. */
export const bezPraga = (studij, nepotvrdeno) => (studij?.prag_zakljucan ? '🔒 uz Standard ili Pro' : nepotvrdeno)
