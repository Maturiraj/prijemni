// @vitest-environment happy-dom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { POST } from '@/app/kalkulator/pragovi/route.js';
import { FORMULE } from '@/app/kalkulator/bodovanje';
import { KLJUC_U_KALKULATORU } from '@/lib/prijemni/kljucevi';
import BesplatniKalkulator from '@/components/prijemni/BesplatniKalkulator.jsx';

vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) } }) }));
vi.mock('@/lib/billing/subscriptions', () => ({ loadUserTier: async () => 'free' }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ rpc: async (_, a) => ({ data: a.p_studij_key, error: null }) }) }));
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

// Gumb i ruta kalkulatora moraju se slagati za svaki studij, da potvrda nikad ne završi greškom.
it.each(Object.entries(KLJUC_U_KALKULATORU))('%s: ponuđeni izbor prolazi, a ostali kažu zašto ga nema', async (id, kljuc) => {
  let odgovor;
  prikazi({ studij: { id, naziv: id, fak_short: 'F', kalk: {} }, onOdaberi: async (studij) => { odgovor = await POST(new Request('http://localhost/', { method: 'POST', body: JSON.stringify({ studij }) })); } });
  const gumb = screen.queryByRole('button', { name: 'Izračunaj besplatno za ovaj studij' });
  expect(!!gumb).toBe(Object.hasOwn(FORMULE, kljuc));
  if (!gumb) {
    expect(screen.getByText(/nemamo potvrđen izračun.*nije potrošen/)).toBeTruthy();
    return;
  }
  fireEvent.click(gumb);
  fireEvent.click(screen.getByRole('button', { name: 'Potvrdi studij' }));
  await vi.waitFor(() => expect(odgovor?.status).toBe(200));
  expect((await odgovor.json()).odabrani).toBe(kljuc);
});
