import { imaPlan } from './pristup'
import { kljucKalkulatora } from './sluzbeno'

// Isti izbor kao na /kalkulator: jedan studij bez plana vrijedi za oba mjesta.
// Pragovi su javni i u klijentskom kodu, pa je ovo pravilo prikaza, a ne zaštita podataka.
export const LS_BESPLATNI = 'maturix_besplatni_studij'

export function besplatniStudij() {
  try {
    const v = JSON.parse(localStorage.getItem(LS_BESPLATNI) || 'null')
    return typeof v === 'string' && v ? v : null
  } catch { return null }
}

/** Smije li se za studij prikazati izračun: uz plan za svaki, bez plana samo za odabrani. */
export function smijeIzracun(studijId, status) {
  if (imaPlan(status)) return true
  const kljuc = kljucKalkulatora(studijId)
  return status === 'no-pro' && !!kljuc && besplatniStudij() === kljuc
}
