// @vitest-environment happy-dom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import BesplatniKalkulator from '@/components/prijemni/BesplatniKalkulator.jsx';

afterEach(cleanup);
const prikazi = (props) => render(<BesplatniKalkulator studij={{ id: 'mef_zg__medicina', naziv: 'Medicina', fak_short: 'MEF', kalk: {} }} proStatus="no-pro" odabrani={null} paywall={<i>plan</i>} {...props}><b>izračun</b></BesplatniKalkulator>);
const otvoren = () => !!screen.queryByText('izračun');

it('traži potvrdu, može se odustati, a greška se vidi', async () => {
  const onOdaberi = vi.fn().mockRejectedValue(new Error('Pokušaj ponovno.'));
  prikazi({ onOdaberi });
  expect(otvoren()).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Izračunaj besplatno za ovaj studij' }));
  fireEvent.click(screen.getByRole('button', { name: 'Odustani' }));
  fireEvent.click(screen.getByRole('button', { name: 'Izračunaj besplatno za ovaj studij' }));
  expect(onOdaberi).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Potvrdi studij' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Pokušaj ponovno.');
  expect(onOdaberi).toHaveBeenCalledExactlyOnceWith('Medicina_Zagreb');
  expect(otvoren()).toBe(false);
});

it.each([
  ['odabrani studij', { odabrani: 'Medicina_Zagreb' }, true],
  ['drugi studij', { odabrani: 'Dizajn za kazalište, film i TV_Osijek' }, false],
  ['gost', { proStatus: 'no-session' }, false],
  ['Standard', { proStatus: 'standard' }, true],
  ['Pro', { proStatus: 'allowed' }, true],
  ['studij bez formule', { studij: { id: 'medri__medicina', kalk: null } }, true],
])('%s', (_, props, ocekivano) => {
  prikazi(props);
  expect(otvoren()).toBe(ocekivano);
  if (!ocekivano) expect(screen.getByText('plan')).toBeTruthy();
});
