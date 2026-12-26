import { STUDIJI_2025 } from '@/lib/kalkulatorData'

/** @import { Studij } from '@/lib/types/prijemni' */

// Pragovi u bazi nisu potvrđeni i ne slažu se s AZVO tablicom. Za studije koje
// kalkulator poznaje prag dolazi iz njegova popisa, a za ostale se ne prikazuje.
// Izvor tih pragova je AZVO tablica „Potrebno bodova” od 22. 9. 2025.:
// https://www.srednja.hr/app/uploads/2025/09/bodovni-prag-za-upis-fakulteta-2025.pdf
const KLJUC_U_KALKULATORU = {
  mef_zg__medicina: 'Medicina_Zagreb',
  sfzg__dentalna: 'Dentalna medicina_Zagreb',
  vef__vet: 'Veterinarska medicina_Zagreb',
  kif__kineziologija: 'Kineziologija_Zagreb',
  afz__arhitektura: 'Arhitektura i urbanizam_Zagreb',
  adu__gluma: 'Gluma_Zagreb',
  adu__reziija: 'Kazališna režija_Zagreb',
  adu__dramaturgija: 'Dramaturgija_Zagreb',
  medri__medicina: 'Medicina_Rijeka',
  medri__dentalna: 'Dentalna medicina_Rijeka',
}

// Formule iz baze koje se slažu sa službenim natječajem. Izvor za MEF Zagreb:
// natječaj Sveučilišta u Zagrebu 2025./2026. i 2026./2027. (ocjene 160, tri predmeta po 80, prijemni 600).
// Razredbeni prag prijemnog je 305 od 600 bodova i 40 % po predmetu.
const POTVRDENE_FORMULE = {
  mef_zg__medicina: {
    ocjene: 160,
    predmeti: { hrv: 80, mat: 80, eng: 80 },
    provjera: 600,
    prag_provjere: 305,
    napomena: 'Upiši ukupan % riješenosti prijemnog. Za rang-listu treba najmanje 305 od 600 bodova (50,83 %) i 40 % iz svakog predmeta.',
  },
}

export const kljucKalkulatora = (studijId) => KLJUC_U_KALKULATORU[studijId] ?? null

const slaziSe = (kalk, f) => !!kalk && kalk.ocjene_max === f.ocjene && kalk.posebno?.max === f.provjera
  && kalk.polja?.length === Object.keys(f.predmeti).length
  && kalk.polja.every((p) => p.razina === 'A' && f.predmeti[p.id] === p.max)

/** Godina upisa za koju se učenik sada priprema. Novi ciklus počinje u listopadu. */
export function godinaUpisa(sada = new Date()) {
  return sada.getMonth() >= 9 ? sada.getFullYear() + 1 : sada.getFullYear()
}

const godinaIz = (tekst) => Number(String(tekst ?? '').match(/\b20\d\d\b/)?.[0]) || null

/** Datum iz prošlog ciklusa ne smije izgledati kao rok za ovaj. */
export function datumiZaCiklus(studij, sada = new Date()) {
  const ciklus = godinaUpisa(sada)
  const datumi = {}
  for (const polje of ['prijava_od', 'prijava_do', 'ispit']) {
    const godina = godinaIz(studij[polje])
    datumi[polje] = godina && godina < ciklus ? `Rok za ${ciklus}. još nije potvrđen (prošli: ${studij[polje]})` : studij[polje]
  }
  for (const polje of ['prijava_do_iso', 'ispit_iso']) {
    const godina = godinaIz(studij[polje])
    datumi[polje] = godina && godina < ciklus ? null : studij[polje]
  }
  return datumi
}

/**
 * @param {Studij} studij
 * @returns {Studij}
 */
export function primijeniSluzbene(studij, sada = new Date()) {
  const poznat = STUDIJI_2025.find((s) => `${s.studij}_${s.grad}` === KLJUC_U_KALKULATORU[studij.id])
  const formula = POTVRDENE_FORMULE[studij.id]
  const potvrdena = !!formula && slaziSe(studij.kalk, formula)
  return {
    ...studij,
    ...datumiZaCiklus(studij, sada),
    prag_2025: poznat?.prag ?? null,
    prag_2024: null,
    prag_2023: null,
    kalk: potvrdena
      ? { ...studij.kalk, posebno: { ...studij.kalk.posebno, prag: formula.prag_provjere, napomena: formula.napomena } }
      : null,
    formula_nepotvrdena: !potvrdena,
  }
}
