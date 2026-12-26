/**
 * Bodovi i razlika na jednu decimalu, uvijek naniže: 654,26 nije dosegnulo prag 654,3.
 * Dodatak poništava ostatke računanja, pa 654,2999999999 ostaje 654,3.
 */
export const naDesetinku = (n) => Math.floor(n * 10 + 1e-6) / 10

/** Hrvatski zapis: 654.3 → „654,3”. */
export const hrBroj = (n) => (Number.isFinite(n) ? String(Math.round(n * 100) / 100).replace('.', ',') : '—')

/** Razlika s predznakom: „+0,4”, „-0,2”, „0”. */
export const hrRazlika = (n) => `${n > 0 ? '+' : ''}${hrBroj(n)}`
