// @vitest-environment happy-dom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ auth: {}, tier: 'free', user: { id: 'u1' }, insert: vi.fn(), ai: vi.fn() }));
const nista = vi.hoisted(() => () => ({ default: () => null }));

// Stranica: pravi modul za pristup, zamijenjeni samo prikazi i mreža.
vi.mock('@/lib/hooks/useAuth', () => ({ useAuth: () => m.auth }));
vi.mock('@/lib/hooks/usePageTracking', () => ({ usePageTracking: () => {} }));
vi.mock('@/lib/prijemni/useCompareDeepLink', () => ({ useCompareDeepLink: () => [false, () => {}] }));
vi.mock('@/lib/prijemni/compareStore', () => ({ useCompare: () => ({ ids: [], count: 0, has: () => false }) }));
vi.mock('@/lib/prijemni/api', () => ({ getAllFakulteti: async () => [{ id: 'f', color: '#fff', studiji: [{ id: 's', fakultet_id: 'f', naziv: 'Studij', opis: 'Opis upisa', predmeti: [], gradivo: [] }] }] }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }) }, from: () => ({ insert: async () => ({}) }) }) }));
vi.mock('@/lib/content/useCopy', () => ({ useCopy: () => ({ c: (kljuc) => kljuc }) }));
vi.mock('@/components/prijemni/PrijemniListView', () => ({ default: ({ onSelect, fakulteti, isPro }) => <button onClick={() => onSelect(fakulteti[0])}>{`popis pro=${isPro}`}</button> }));
vi.mock('@/lib/prijemni/scores', () => ({ getUserScores: async () => null }));
vi.mock('@/lib/prijemni/medicinarMode', () => ({ getUserTargets: async () => [], addTarget: async () => true, removeTarget: async () => true }));
vi.mock('@/components/prijemni/CompareToggle', nista);
vi.mock('@/components/prijemni/SuggestedComparisons', nista);
vi.mock('@/components/prijemni/MobileBottomNav', nista);
vi.mock('@/components/prijemni/TrendChart', nista);
vi.mock('@/components/prijemni/PrijemniStudijiView', nista);
vi.mock('@/components/prijemni/CompareDock', nista);
vi.mock('@/components/prijemni/CompareView', nista);
vi.mock('@/components/prijemni/MaxReachedToast', nista);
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
vi.mock('@/lib/billing/subscriptions', () => ({ getUserTier: async () => m.tier }));
vi.mock('@/lib/analytics/paywallEvents', () => ({ trackPaywallEventServer: async () => {}, PAYWALL_EVENTS: {} }));
vi.mock('@/lib/config/featureFlags', () => ({ isAiEndpointsEnabled: () => true }));
vi.mock('@/lib/ai-usage/ledger', () => ({ reserveUsage: async () => ({ requestId: 'r' }), completeUsage: async () => {}, markUsageUncertain: async () => {}, releaseUsage: async () => {} }));
vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { create: m.ai }; } }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from: () => ({ insert: (r) => { m.insert(r); return { select: () => ({ single: async () => ({ data: { id: 'x', ...r }, error: null }) }) }; } }) }) }));

const { default: Prijemni } = await import('@/app/prijemni/page.js?lang.jsx');
const { POST: spremi } = await import('@/app/api/prijemni/compare-sets/route.js');
const { POST: uvid } = await import('@/app/api/prijemni/compare-insight/route.js');

beforeEach(() => {
  vi.clearAllMocks();
  m.user = { id: 'u1' };
  m.ai.mockResolvedValue({ content: [{ text: 'uvid' }], usage: {} });
  vi.stubGlobal('scrollTo', () => {});
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const PLANOVI = [
  ['besplatni', { isPro: false, isPaid: false }, 'free', false],
  ['Standard', { isPro: false, isPaid: true }, 'starter', false],
  ['Pro', { isPro: true, isPaid: true }, 'pro', true],
];

describe.each(PLANOVI)('%s', (naziv, prava, tier, smije) => {
  it('stranica', async () => {
    m.auth = { user: { id: 'u1' }, loading: false, ...prava };
    render(<Prijemni />);
    fireEvent.click(await screen.findByText(`popis pro=${smije}`));
    fireEvent.click(await screen.findByText('Gradivo & info'));
    if (smije) return void await screen.findByText('Opis upisa');
    await screen.findByText(naziv === 'Standard' ? /Tvoj plan Standard ne uključuje/ : 'paywall.no_pro_sub');
    expect(screen.queryByText('Opis upisa')).toBeNull();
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

it('dok se plan učitava ne nudi nadogradnju, a zatim otvara sadržaj', async () => {
  m.auth = { user: { id: 'u1' }, isPro: false, isPaid: false, loading: false, planResolved: false };
  const view = render(<Prijemni />);
  fireEvent.click(await screen.findByText('popis pro=false'));
  fireEvent.click(await screen.findByText('Gradivo & info'));
  expect(screen.getByRole('status').textContent).toContain('Učitavam');
  expect(screen.queryByText('paywall.no_pro_sub')).toBeNull();
  m.auth = { ...m.auth, isPro: true, isPaid: true, planResolved: true };
  view.rerender(<Prijemni />);
  expect(await screen.findByText('Opis upisa')).toBeTruthy();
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
