// Studiji koje poznaje i kalkulator. Bez pragova, pa smije u klijentski kod.
export const KLJUC_U_KALKULATORU = {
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

export const kljucKalkulatora = (studijId) => KLJUC_U_KALKULATORU[studijId] ?? null
