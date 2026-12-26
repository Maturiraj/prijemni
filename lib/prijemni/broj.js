/** Bodovi i pragovi vrijede na jednu decimalu, kao u službenom popisu. */
export const naDesetinku = (n) => Math.round((n + Number.EPSILON) * 10) / 10

/** Hrvatski zapis: 654.3 → „654,3”. */
export const hrBroj = (n) => (Number.isFinite(n) ? String(naDesetinku(n)).replace('.', ',') : '—')

/** Razlika s predznakom: „+0,4”, „-0,2”, „0”. */
export const hrRazlika = (n) => `${naDesetinku(n) > 0 ? '+' : ''}${hrBroj(n)}`
