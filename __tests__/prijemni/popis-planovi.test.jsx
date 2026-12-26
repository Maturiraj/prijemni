// @vitest-environment happy-dom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ matchAll: vi.fn() }));
const nista = vi.hoisted(() => () => ({ default: () => null }));
vi.mock('@/lib/prijemni/scores', () => ({ getUserScores: async () => ({ mat_a_pct: 90 }), deleteUserScores: async () => {} }));
vi.mock('@/lib/prijemni/matcher', () => ({ hasMinimumScores: () => true, matchAll: m.matchAll }));
vi.mock('@/lib/prijemni/useCompareDeepLink', () => ({ useCompareDeepLink: () => React.useState(false) }));
vi.mock('@/lib/prijemni/onboardingStore', () => ({ useOnboarding: () => ({ prefs: {} }) }));
vi.mock('@/components/prijemni/MatcherBanner', () => ({ default: () => <i>procjena</i> }));
vi.mock('@/components/prijemni/MaxReachedToast', () => ({ default: ({ show }) => (show ? <i>granica</i> : null) }));
vi.mock('@/components/prijemni/ListViewBottomNav', async () => import('@/components/prijemni/ListViewBottomNav.js?lang.jsx'));
vi.mock('@/components/prijemni/OnboardingWizard', nista);
vi.mock('@/components/prijemni/PersonalizationBadge', nista);
vi.mock('@/components/prijemni/PushOptInCard', nista);
vi.mock('@/components/prijemni/SearchFilterBar', nista);
vi.mock('@/components/prijemni/ScoreMatcherModal', nista);
vi.mock('@/components/prijemni/CompareDock', nista);
vi.mock('@/components/prijemni/CompareView', nista);

const { default: Popis } = await import('@/components/prijemni/PrijemniListView.jsx');
const { useCompare } = await import('@/lib/prijemni/compareStore');
const { smijeIzracun } = await import('@/lib/prijemni/besplatniStudij');
const studij = (id) => ({ id, naziv: id, predmeti: [], gradivo: [], prag_2025: 600 });
const fakulteti = [{ id: 'f', short: 'F', name: 'Fakultet', grad: 'Zagreb', color: '#fff', studiji: ['a', 'b', 'c'].map(studij) }];
let usporedba;
const Citac = () => { usporedba = useCompare(); return null; };
const prikazi = (proStatus) => render(<><Citac /><Popis fakulteti={fakulteti} proStatus={proStatus} isPro={proStatus === 'allowed'} onSelect={() => {}} /></>);

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  m.matchAll.mockReturnValue({ groups: { safe: [], borderline: [], risky: [], incomputable: [] }, results: [{ match: { studij_id: 'a', status: 'safe', razlika: 57 } }] });
  vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => [] })));
});
afterEach(() => { usporedba?.clear(); cleanup(); vi.unstubAllGlobals(); });

it.each(['no-session', 'no-pro', 'loading'])('%s: popis ne računa razliku ni uz spremljene bodove', async (status) => {
  prikazi(status);
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  await new Promise((r) => setTimeout(r, 0));
  expect(m.matchAll).not.toHaveBeenCalled();
  expect(screen.queryByText('+57 bod.')).toBeNull();
  expect(screen.queryByText('procjena')).toBeNull();
  expect(screen.queryByText('Matcher')).toBeNull();
  expect(!!screen.queryByText(/dostupna je uz/)).toBe(status !== 'loading');
});

it.each(['standard', 'allowed'])('%s: popis pokazuje razliku', async (status) => {
  prikazi(status);
  expect(await screen.findByText('+57 bod.')).toBeTruthy();
  expect(screen.getByText('procjena')).toBeTruthy();
  expect(screen.queryByText(/dostupna je uz/)).toBeNull();
});

it('„Usporedi sve” zadržava već odabrane, popuni do granice i javi je', async () => {
  prikazi('standard');
  React.act(() => { usporedba.toggle('b', false); });
  fireEvent.click(screen.getByTitle('Dodaj sva 3 studija u usporedbu'));
  expect(usporedba.ids).toEqual(['b', 'a']);
  expect(screen.getByText('granica')).toBeTruthy();
  cleanup(); usporedba.clear(); prikazi('allowed');
  fireEvent.click(screen.getByTitle('Dodaj sva 3 studija u usporedbu'));
  expect(usporedba.ids).toEqual(['a', 'b', 'c']);
  expect(screen.queryByText('granica')).toBeNull();
});

it('bez plana ne dodaje u usporedbu', () => {
  prikazi('no-pro');
  fireEvent.click(screen.getByTitle('Dodaj sva 3 studija u usporedbu'));
  expect(usporedba.ids).toEqual([]);
  expect(screen.getByText('granica')).toBeTruthy();
});

it('izračun na stranici studija: uz plan svi, bez plana samo odabrani, gost nijedan', () => {
  localStorage.setItem('maturix_besplatni_studij', '"Medicina_Zagreb"');
  expect(smijeIzracun('mef_zg__medicina', 'no-pro')).toBe(true);
  expect(smijeIzracun('sfzg__dentalna', 'no-pro')).toBe(false);
  expect(smijeIzracun('nepoznat', 'no-pro')).toBe(false);
  expect(smijeIzracun('mef_zg__medicina', 'no-session')).toBe(false);
  expect(smijeIzracun('sfzg__dentalna', 'standard')).toBe(true);
});
