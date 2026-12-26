// @vitest-environment happy-dom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Kalkulator from '@/components/prijemni/Kalkulator.jsx';
import { datumiZaCiklus, godinaUpisa, primijeniSluzbene } from '@/lib/prijemni/sluzbeno';
import { matchStudij } from '@/lib/prijemni/matcher';
import { STUDIJI_2025 } from '@/lib/kalkulatorData';

vi.mock('@/lib/effects/usePragConfetti', () => ({ usePragConfetti: () => ({ tryFire: vi.fn() }) }));
vi.mock('@/lib/content/useCopy', () => ({ useCopy: () => ({ c: (kljuc, v) => `${kljuc} ${JSON.stringify(v ?? {})}` }) }));
afterEach(cleanup);

const prosinac = new Date('2026-12-26T12:00:00');
const polje = (id, label) => ({ id, label, razina: 'A', max: 80 });
const mef = {
  id: 'mef_zg__medicina', fakultet_id: 'mef_zg', naziv: 'Medicina', tip_upisa: 'klasicni', prag_2025: 1, prag_2024: 661,
  prijava_od: 'travanj 2026', prijava_do: '~6. lipnja 2026', prijava_do_iso: '2026-06-06', ispit: '~3. srpnja 2026', ispit_iso: '2026-07-03',
  kalk: { ocjene_max: 160, polja: [polje('hrv', 'Hrvatski (A)'), polje('mat', 'Matematika (A)'), polje('eng', 'Strani jezik (A)')], posebno: { label: 'Prijemni', max: 600 } },
};
const prag = STUDIJI_2025.find((s) => s.studij === 'Medicina' && s.grad === 'Zagreb').prag;

describe('službeni podaci', () => {
  it('prag uzima iz kalkulatora, a nepotvrđene godine ne prikazuje', () => {
    expect(primijeniSluzbene(mef, prosinac)).toMatchObject({ prag_2025: prag, prag_2024: null, formula_nepotvrdena: false });
    expect(primijeniSluzbene({ ...mef, id: 'mef_zg__sanitarno' }, prosinac)).toMatchObject({ prag_2025: null, kalk: null, formula_nepotvrdena: true });
  });

  it('veterini daje prag iz kalkulatora, bez izračuna po formuli iz baze', () => {
    const vet = STUDIJI_2025.find((s) => s.studij === 'Veterinarska medicina' && s.grad === 'Zagreb').prag;
    expect(vet).toBeGreaterThan(0);
    expect(primijeniSluzbene({ ...mef, id: 'vef__vet' }, prosinac)).toMatchObject({ prag_2025: vet, prag_2024: null, kalk: null });
  });

  it('ne računa po formuli iz baze koja se ne slaže s natječajem', () => {
    expect(primijeniSluzbene({ ...mef, kalk: { ...mef.kalk, ocjene_max: 400 } }, prosinac).kalk).toBeNull();
    const af = primijeniSluzbene({ ...mef, id: 'afz__arhitektura' }, prosinac);
    expect(matchStudij(af, { mat_a_pct: 90 })).toMatchObject({ status: 'incomputable', reason: expect.stringContaining('nije potvrđena') });
  });

  it('studiju bez formule ne pripisuje audiciju ni psihomotoriku', () => {
    const vet = { ...mef, id: 'vef__vet', naziv: 'Veterinarska medicina', tip_upisa: 'matura', kalk: null };
    for (const studij of [vet, primijeniSluzbene(vet, prosinac)]) {
      const { status, reason } = matchStudij(studij, { mat_a_pct: 90 - Number('formula_nepotvrdena' in studij) });
      expect(status).toBe('incomputable');
      expect(reason).not.toMatch(/audicij|psihomotor/i);
    }
  });

  it('rokovi prošlog ciklusa nisu rokovi za ovaj, a novi se prikazuju', () => {
    expect(godinaUpisa(new Date('2026-09-15'))).toBe(2026);
    expect(godinaUpisa(prosinac)).toBe(2027);
    expect(datumiZaCiklus(mef, prosinac)).toMatchObject({ ispit_iso: null, prijava_do_iso: null, ispit: 'Rok za 2027. još nije potvrđen (prošli: ~3. srpnja 2026)' });
    const novi = { ispit: '2. srpnja 2027', ispit_iso: '2027-07-02', prijava_od: null, prijava_do: 'lipanj', prijava_do_iso: null };
    expect(datumiZaCiklus(novi, prosinac)).toEqual(novi);
  });
});

describe('usporedba s pragom', () => {
  const studij = primijeniSluzbene(mef, prosinac);
  const potpuno = { prosjek_r1: 4.5, prosjek_r2: 4.5, prosjek_r3: 4.5, prosjek_r4: 4.5, hrv_a_pct: 80, mat_a_pct: 70, eng_a_pct: 90, posebne_provjere: { zvs_mef_zg: 70 } };

  it('daje šansu samo uz potpun unos i položen prijemni', () => {
    expect(matchStudij(studij, potpuno)).toMatchObject({ status: 'safe', bodovi: 756 });
    expect(matchStudij(studij, { ...potpuno, mat_a_pct: null })).toMatchObject({ status: 'no_data', razlika: null });
    expect(matchStudij(studij, { ...potpuno, prosjek_r1: 5, prosjek_r2: 5, prosjek_r3: 5, prosjek_r4: 5, hrv_a_pct: 100, mat_a_pct: 100, eng_a_pct: 100, posebne_provjere: { zvs_mef_zg: 50 } })).toMatchObject({ status: 'risky', bodovi: 700 });
  });

  it('kalkulator ne prikazuje razliku dok nešto nedostaje', () => {
    const view = render(<Kalkulator studij={studij} fakColor="#f00" />);
    const polja = [...view.container.querySelectorAll('input')];
    expect(polja).toHaveLength(8);
    polja.slice(0, 7).forEach((p, i) => fireEvent.change(p, { target: { value: i < 4 ? '5' : '100' } }));
    expect(screen.getByText(/Unesi sva polja/)).toBeTruthy();
    fireEvent.change(polja[7], { target: { value: '50' } });
    expect(screen.getByRole('alert').textContent).toContain('305 od 600');
    expect(view.container.querySelector('.pr-krez-diff')).toBeNull();
    fireEvent.change(polja[7], { target: { value: '60' } });
    expect(view.container.querySelector('.pr-krez-diff')).not.toBeNull();
  });
});
