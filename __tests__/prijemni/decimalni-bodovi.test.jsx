// @vitest-environment happy-dom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Kalkulator from '@/components/prijemni/Kalkulator.jsx';
import { hrBroj, hrRazlika } from '@/lib/prijemni/broj';

vi.mock('@/lib/effects/usePragConfetti', () => ({ usePragConfetti: () => ({ tryFire: vi.fn() }) }));
vi.mock('@/lib/content/useCopy', () => ({ useCopy: () => ({ c: (kljuc, v) => `${kljuc} ${JSON.stringify(v ?? {})}` }) }));
afterEach(cleanup);
const studij = { id: 'x', naziv: 'Studij', prag_2025: 654.3, kalk: { ocjene_max: 1000, polja: [] } };
const uz = (prosjek) => {
  const { container } = render(<Kalkulator studij={studij} fakColor="#4b7bff" />);
  for (const r of [1, 2, 3, 4]) fireEvent.change(screen.getByLabelText(`${r}. razred`), { target: { value: prosjek } });
  return container.querySelector('.pr-krez');
};

it('učenik točno na decimalnom pragu nije ispod njega', () => {
  const rezultat = uz('3.2715');
  expect(rezultat.textContent).toContain('654,3');
  expect(rezultat.querySelector('.pr-krez-big').style.color).toBe('#3ecf6e');
});

it('desetinka ispod praga ostaje desetinka ispod', () => {
  const rezultat = uz('3.271');
  expect(rezultat.querySelector('.pr-krez-big').style.color).toBe('#f87171');
  expect(rezultat.querySelector('.pr-krez-diff').textContent).toContain('0,1');
});

it('zapis je hrvatski, bez ostataka računanja', () => {
  expect([hrBroj(654.3), hrBroj(654), hrBroj(654.3 - 640), hrBroj(null)]).toEqual(['654,3', '654', '14,3', '—']);
  expect([hrRazlika(0.4), hrRazlika(-0.2), hrRazlika(-0.01), hrRazlika(0)]).toEqual(['+0,4', '-0,2', '0', '0']);
});
