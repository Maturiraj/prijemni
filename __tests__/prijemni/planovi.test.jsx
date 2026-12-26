// @vitest-environment happy-dom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ auth: {}, tier: 'free', odabrani: null, user: { id: 'u1' }, insert: vi.fn(), toggle: vi.fn(), ai: vi.fn() }));
const nista = vi.hoisted(() => () => ({ default: () => null }));

// Stranica: pravi modul za pristup, zamijenjeni samo prikazi i mreža.
vi.mock('@/lib/hooks/useAuth', () => ({ useAuth: () => m.auth }));
vi.mock('@/lib/hooks/usePageTracking', () => ({ usePageTracking: () => {} }));
vi.mock('@/lib/prijemni/useCompareDeepLink', () => ({ useCompareDeepLink: () => React.useState(false) }));
vi.mock('@/lib/prijemni/compareStore', () => ({ MAX_FREE: 2, MAX_PRO: 4, useCompare: () => ({ ids: ['mef_zg__medicina', 'b', 'c'], count: 3, has: () => false, toggle: m.toggle }) }));
// Popis kakav za taj plan šalje poslužitelj (pravila provjerava podaci-posluzitelj.test.js).
const studij = (id, ima) => ({ id, fakultet_id: id === 'b' || id === 'c' ? 'g' : 'f', naziv: id, fak_short: 'MEF', opis: ima ? 'Opis upisa' : null, predmeti: [], gradivo: ima ? ['Genetika'] : [], prag_2025: ima ? 654.3 : null, prag_zakljucan: !ima, kalk: { ocjene_max: 1, polja: [] } });
vi.mock('@/lib/prijemni/api', () => ({
  getPrijemni: vi.fn(async () => {
    const pristup = !m.auth.user ? 'no-session' : m.auth.isPro ? 'allowed' : m.auth.isPaid ? 'standard' : 'no-pro';
    const ima = pristup === 'allowed' || pristup === 'standard';
    const prvi = studij('mef_zg__medicina', ima);
    if (m.odabrani === 'Medicina_Zagreb') Object.assign(prvi, { prag_2025: 654.3, prag_zakljucan: false });
    return { pristup, odabrani: ima ? null : m.odabrani, azurirano: null, fakulteti: [{ id: 'f', color: '#fff', studiji: [prvi] }, { id: 'g', color: '#fff', studiji: [studij('b', ima), studij('c', ima)] }] };
  }),
  odaberiBesplatniStudij: vi.fn(async (kljuc) => { m.odabrani ??= kljuc; return { svi: false, odabrani: m.odabrani, pragovi: { [m.odabrani]: 654.3 } }; }),
  getPragoviHistory: async () => [],
}));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }) }, from: () => ({ insert: async () => ({}) }) }) }));
vi.mock('@/lib/content/useCopy', () => ({ useCopy: () => ({ c: (kljuc) => kljuc }) }));
vi.mock('@/components/prijemni/PrijemniListView', () => ({ default: ({ onSelect, fakulteti, isPro }) => <button onClick={() => onSelect(fakulteti[0])}>{`popis pro=${isPro}`}</button> }));
vi.mock('@/lib/prijemni/scores', () => ({ getUserScores: async () => null }));
vi.mock('@/lib/prijemni/medicinarMode', () => ({ getUserTargets: async () => [], addTarget: async () => true, removeTarget: async () => true }));
vi.mock('@/components/prijemni/SuggestedComparisons', nista);
vi.mock('@/components/prijemni/MobileBottomNav', nista);
vi.mock('@/components/prijemni/TrendChart', nista);
vi.mock('@/components/prijemni/Kalkulator', () => ({ default: () => <b>izračun</b> }));
vi.mock('@/components/prijemni/PrijemniStudijiView', nista);
vi.mock('@/components/prijemni/CompareDock', () => ({ default: ({ onOpenCompare }) => <button onClick={onOpenCompare}>otvori usporedbu</button> }));
vi.mock('@/components/prijemni/CompareToggle', async () => import('@/components/prijemni/CompareToggle.js?lang.jsx'));
vi.mock('@/components/prijemni/CompareView', async () => import('@/components/prijemni/CompareView.js?lang.jsx'));
vi.mock('@/components/prijemni/CompareSetsDrawer', nista);
vi.mock('@/components/prijemni/CompareInsight', () => ({ default: ({ isPro }) => <i>{`ai=${isPro}`}</i> }));
vi.mock('@/components/ui/Skeleton', () => ({ Sk: () => null }));
vi.mock('@/components/prijemni/MaxReachedToast', async () => import('@/components/prijemni/MaxReachedToast.js?lang.jsx'));
vi.mock('@/components/prijemni/UrgencyBanner', nista);
vi.mock('@/components/prijemni/ExitIntentModal', nista);
vi.mock('@/components/prijemni/skeletons/PrijemniListSkeleton', nista);
vi.mock('@/components/prijemni/skeletons/PrijemniStudijiSkeleton', nista);
vi.mock('@/components/prijemni/skeletons/PrijemniDetailSkeleton', nista);
vi.mock('@/components/ui/SkeletonNav', nista);

// Poslužitelj: pravi requirePro, zamijenjeni samo sesija, plan u bazi i AI.
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }) }));
vi.mock('@supabase/ssr', () => ({ createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: m.user } }) } }) }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: m.user } }) } }) }));
vi.mock('@/lib/billing/subscriptions', () => ({ getUserTier: async () => m.tier, loadUserTier: async () => m.tier }));
vi.mock('@/lib/analytics/paywallEvents', () => ({ trackPaywallEventServer: async () => {}, PAYWALL_EVENTS: {} }));
vi.mock('@/lib/config/featureFlags', () => ({ isAiEndpointsEnabled: () => true }));
vi.mock('@/lib/ai-usage/ledger', () => ({ reserveUsage: async () => ({ requestId: 'r' }), completeUsage: async () => {}, markUsageUncertain: async () => {}, releaseUsage: async () => {} }));
vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { create: m.ai }; } }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from: () => ({ insert: (r) => { m.insert(r); return { select: () => ({ single: async () => ({ data: { id: 'x', ...r }, error: null }) }) }; } }) }) }));

const { getPrijemni, odaberiBesplatniStudij } = await import('@/lib/prijemni/api');
const { default: Prijemni } = await import('@/app/prijemni/page.js?lang.jsx');
const { POST: spremi } = await import('@/app/api/prijemni/compare-sets/route.js');
const { POST: uvid } = await import('@/app/api/prijemni/compare-insight/route.js');

beforeEach(() => {
  vi.clearAllMocks();
  m.odabrani = null;
  m.toggle.mockReturnValue({ ok: true });
  m.user = { id: 'u1' };
  m.ai.mockResolvedValue({ content: [{ text: 'uvid' }], usage: {} });
  vi.stubGlobal('scrollTo', () => {});
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

// [naziv, useAuth, plan u bazi, ima plan, je Pro, studija u usporedbi]
const PLANOVI = [
  ['bez plana', { isPro: false, isPaid: false }, 'free', false, false, 0],
  ['Standard', { isPro: false, isPaid: true }, 'starter', true, false, 2],
  ['Pro', { isPro: true, isPaid: true }, 'pro', true, true, 3],
];

describe.each(PLANOVI)('%s', (_, prava, tier, plan, smije, uUsporedbi) => {
  const otvoriStudij = async () => {
    m.auth = { user: { id: 'u1' }, loading: false, planResolved: true, ...prava };
    const view = render(<Prijemni />);
    fireEvent.click(await screen.findByText(`popis pro=${smije}`));
    await screen.findByText('Gradivo & info');
    return view;
  };

  it('gradivo', async () => {
    await otvoriStudij();
    expect(screen.queryAllByText('Genetika')).toHaveLength(plan ? 1 : 0);
    fireEvent.click(screen.getByText('Gradivo & info'));
    expect(screen.queryAllByText('Genetika')).toHaveLength(plan ? 2 : 0);
    expect(!!screen.queryByText('Opis upisa')).toBe(plan);
    expect(!!screen.queryByText(/dostupni su uz Standard ili Pro/)).toBe(!plan);
  });

  it('izračun za svaki studij, bez plana samo za odabrani', async () => {
    m.odabrani = 'Ekonomija_Zagreb';
    await otvoriStudij();
    fireEvent.click(screen.getByText('Kalkulator bodova'));
    expect(!!screen.queryByText('izračun')).toBe(plan);
  });

  it('usporedba, spremanje i AI uvid', async () => {
    const { container } = await otvoriStudij();
    fireEvent.click(screen.getByRole('button', { name: 'Dodaj u usporedbu' }));
    if (plan) expect(m.toggle).toHaveBeenCalledExactlyOnceWith('mef_zg__medicina', smije);
    else {
      expect(m.toggle).not.toHaveBeenCalled();
      expect(screen.getByText('Usporedba je dio plana')).toBeTruthy();
    }
    fireEvent.click(screen.getByText('otvori usporedbu'));
    expect(container.querySelectorAll('.cv-col-head')).toHaveLength(uUsporedbi);
    expect(!!screen.queryByText(/Spremi/)).toBe(smije);
    expect(!!screen.queryByText('ai=true')).toBe(smije);
  });

  it('poslužitelj', async () => {
    m.tier = tier;
    const zahtjev = (tijelo) => new Request('http://localhost/', { method: 'POST', body: JSON.stringify(tijelo) });
    const r1 = await spremi(zahtjev({ name: ' Moja ', studij_ids: ['a', 'b'], user_id: 'netko' }));
    const r2 = await uvid(zahtjev({ studiji: [{ ime: 'A' }, { ime: 'B' }] }));
    expect([r1.status, r2.status]).toEqual(smije ? [200, 200] : [403, 403]);
    if (smije) expect(m.insert).toHaveBeenCalledExactlyOnceWith({ user_id: 'u1', name: 'Moja', studij_ids: ['a', 'b'] });
    else {
      expect(m.insert).not.toHaveBeenCalled();
      expect(m.ai).not.toHaveBeenCalled();
    }
  });
});

it('besplatni studij traži potvrdu, a zatim otvara izračun i prag', async () => {
  m.auth = { user: { id: 'u1' }, isPro: false, isPaid: false, loading: false, planResolved: true };
  render(<Prijemni />);
  fireEvent.click(await screen.findByText('popis pro=false'));
  expect((await screen.findAllByText('🔒 uz Standard ili Pro')).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByText('Kalkulator bodova'));
  fireEvent.click(screen.getByRole('button', { name: 'Izračunaj besplatno za ovaj studij' }));
  expect(odaberiBesplatniStudij).not.toHaveBeenCalled();
  expect(screen.getByText(/poslije ne može promijeniti/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Potvrdi studij' }));
  expect(await screen.findByText('izračun')).toBeTruthy();
  expect(odaberiBesplatniStudij).toHaveBeenCalledExactlyOnceWith('Medicina_Zagreb');
  expect(screen.getByText('654,3')).toBeTruthy();
});

const potvrdiBesplatni = async () => {
  m.auth = { user: { id: 'u1' }, isPro: false, isPaid: false, loading: false, planResolved: true };
  render(<Prijemni />);
  fireEvent.click(await screen.findByText('popis pro=false'));
  fireEvent.click(await screen.findByText('Kalkulator bodova'));
  fireEvent.click(screen.getByRole('button', { name: 'Izračunaj besplatno za ovaj studij' }));
  fireEvent.click(screen.getByRole('button', { name: 'Potvrdi studij' }));
};

it('raniji izbor uz račun ima prednost pred novim', async () => {
  odaberiBesplatniStudij.mockResolvedValueOnce({ svi: false, odabrani: 'Ekonomija_Zagreb', pragovi: { Ekonomija_Zagreb: 500 } });
  await potvrdiBesplatni();
  expect(await screen.findByText(/iskorišten za studij Ekonomija, Zagreb/)).toBeTruthy();
  expect(screen.queryByText('izračun')).toBeNull();
});

it('plan aktiviran u drugoj kartici otvara sve bez trošenja izbora', async () => {
  odaberiBesplatniStudij.mockImplementationOnce(async () => {
    getPrijemni.mockImplementationOnce(async () => ({ pristup: 'standard', odabrani: null, azurirano: null, fakulteti: [{ id: 'f', color: '#fff', studiji: [studij('mef_zg__medicina', true)] }] }));
    return { svi: true, odabrani: null, pragovi: {} };
  });
  await potvrdiBesplatni();
  expect(await screen.findByText('izračun')).toBeTruthy();
});

it('kad se plan ne može provjeriti, trajni izbor se ne nudi', async () => {
  m.auth = { user: { id: 'u1' }, isPro: false, isPaid: false, loading: false, planResolved: true, planError: true };
  render(<Prijemni />);
  expect((await screen.findByRole('alert')).textContent).toContain('ne možemo potvrditi');
});

it('kad poslužitelj ne potvrdi plan, trajni izbor se ne nudi', async () => {
  m.auth = { user: { id: 'u1' }, isPro: false, isPaid: true, loading: false, planResolved: true };
  getPrijemni.mockImplementationOnce(async () => {
    m.auth.isPaid = false;
    try { return await getPrijemni(); } finally { m.auth.isPaid = true; }
  });
  render(<Prijemni />);
  expect((await screen.findByRole('alert')).textContent).toContain('ne možemo potvrditi');
  fireEvent.click(screen.getByText('popis pro=false'));
  fireEvent.click(await screen.findByText('Kalkulator bodova'));
  expect(screen.queryByRole('button', { name: /Izračunaj besplatno/ })).toBeNull();
});

it('ne traži podatke dok se plan učitava, a odjavom skriva podatke prethodnog računa', async () => {
  m.auth = { user: { id: 'u1' }, isPro: false, isPaid: false, loading: false, planResolved: false };
  const view = render(<Prijemni />);
  await new Promise((ok) => setTimeout(ok, 350));
  expect(getPrijemni).not.toHaveBeenCalled();
  m.auth = { ...m.auth, isPro: true, isPaid: true, planResolved: true };
  view.rerender(<Prijemni />);
  fireEvent.click(await screen.findByText('popis pro=true'));
  expect(await screen.findByText('654,3')).toBeTruthy();
  m.auth = { user: null, isPro: false, isPaid: false, loading: false };
  view.rerender(<Prijemni />);
  expect(screen.queryByText('654,3')).toBeNull();
  await screen.findByText('Gradivo & info');
  expect(screen.queryByText('654,3')).toBeNull();
  expect(screen.queryByText('Genetika')).toBeNull();
});

it('gost na stranici dobiva poziv na prijavu', async () => {
  m.auth = { user: null, isPro: false, isPaid: false, loading: false };
  render(<Prijemni />);
  fireEvent.click(await screen.findByText('popis pro=false'));
  fireEvent.click(await screen.findByText('Gradivo & info'));
  expect(await screen.findByText('paywall.login_cta')).toBeTruthy();
});

it('gost dobiva 401, a neispravna usporedba 400', async () => {
  const zahtjev = (tijelo) => new Request('http://localhost/', { method: 'POST', body: JSON.stringify(tijelo) });
  m.tier = 'pro';
  for (const los of [null, {}, { name: 'a', studij_ids: ['a'] }, { name: 'a', studij_ids: ['a', 'a'] }, { name: 'a'.repeat(81), studij_ids: ['a', 'b'] }, { name: 'a', studij_ids: ['a', {}] }]) {
    expect((await spremi(zahtjev(los))).status).toBe(400);
  }
  m.user = null;
  expect((await spremi(zahtjev({ name: 'a', studij_ids: ['a', 'b'] }))).status).toBe(401);
  expect((await uvid(zahtjev({ studiji: [{}, {}] }))).status).toBe(401);
  expect(m.ai).not.toHaveBeenCalled();
  expect(m.insert).not.toHaveBeenCalled();
});
