// @vitest-environment happy-dom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import BesplatniKalkulator from '@/components/prijemni/BesplatniKalkulator.jsx';

beforeEach(() => localStorage.clear());
afterEach(cleanup);
const prikazi = (props) => render(<BesplatniKalkulator studij={{ id: 'mef_zg__medicina', kalk: {} }} proStatus="no-pro" paywall={<i>plan</i>} {...props}><b>izračun</b></BesplatniKalkulator>);

it('jedan studij otključava izričit klik, a izbor ostaje zapamćen', () => {
  prikazi();
  expect(screen.queryByText('izračun')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Izračunaj besplatno za ovaj studij' }));
  expect(screen.getByText('izračun')).toBeTruthy();
  expect(localStorage.getItem('maturix_besplatni_studij')).toBe('"Medicina_Zagreb"');
  cleanup();
  prikazi();
  expect(screen.getByText('izračun')).toBeTruthy();
});

it('izbor s kalkulatora vrijedi i ovdje, pa je drugi studij uz plan', () => {
  localStorage.setItem('maturix_besplatni_studij', '"Ekonomija_Zagreb"');
  prikazi();
  expect(screen.getByText('plan')).toBeTruthy();
  expect(screen.getByText(/iskorišten za studij Ekonomija, Zagreb/)).toBeTruthy();
});

it('gost se prijavljuje, plan vidi sve, a nepotvrđenu formulu ne prodajemo', () => {
  prikazi({ proStatus: 'no-session' });
  expect(screen.getByText('plan')).toBeTruthy();
  cleanup(); prikazi({ proStatus: 'allowed' });
  expect(screen.getByText('izračun')).toBeTruthy();
  cleanup(); prikazi({ proStatus: 'standard' });
  expect(screen.getByText('izračun')).toBeTruthy();
  cleanup(); prikazi({ studij: { id: 'medri__medicina', kalk: null } });
  expect(screen.getByText('izračun')).toBeTruthy();
  expect(localStorage.getItem('maturix_besplatni_studij')).toBeNull();
});
