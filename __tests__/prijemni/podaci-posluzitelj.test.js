import { readFileSync, readdirSync } from 'node:fs';
import { beforeEach, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ user: null, prijava: null, tier: 'free', izbor: null, greska: {} }));
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }) }));
vi.mock('@supabase/ssr', () => ({ createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: m.user } }) } }) }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: m.user }, error: m.prijava }) } }) }));
vi.mock('@/lib/billing/subscriptions', () => ({ loadUserTier: async () => { if (m.tier instanceof Error) throw m.tier; return m.tier; } }));
vi.mock('@/lib/analytics/paywallEvents', () => ({ trackPaywallEventServer: async () => {}, PAYWALL_EVENTS: {} }));
const studij = (id, visak) => ({ id, fakultet_id: id.split('__')[0], fak_short: 'F', naziv: id, predmeti: ['Biologija'], gradivo: ['Genetika'], opis: 'Opis upisa', prag_2025: 111, prag_2024: 222, prag_2023: 333, kalk: null, prijava_od: null, prijava_do: null, ispit: null, prijava_do_iso: null, ispit_iso: null, ...visak });
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from: (tablica) => {
  const odgovor = () => ({
    data: { studiji_view: [studij('mef_zg__medicina'), studij('sfzg__dentalna'), studij('mef_zg__sanitarno')], pragovi: [{ godina: 2025, prag: 654, last_verified_at: '2026-01-01' }], free_study_choice: m.izbor && { studij_key: m.izbor } }[tablica],
    error: m.greska[tablica] ?? null,
  });
  const lanac = new Proxy({}, { get: (_, k) => (k === 'then' ? (ok) => ok(odgovor()) : k === 'maybeSingle' ? async () => odgovor() : () => lanac) });
  return lanac;
} }) }));

const { TierUnavailableError } = await import('@/lib/billing/tierUnavailable');
const { GET } = await import('@/app/api/prijemni/studiji/route.js');
const { GET: povijest } = await import('@/app/api/prijemni/pragovi/route.js');
const ucitaj = async () => { const r = await GET(); return { status: r.status, tekst: await r.clone().text(), ...await r.json() }; };
const trazi = (studij) => povijest(new Request(`http://localhost/api/prijemni/pragovi?studij=${studij}`));

beforeEach(() => {
  Object.assign(m, { user: { id: 'u1' }, prijava: null, tier: 'free', izbor: null, greska: {} });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

it.each([['starter', 'standard'], ['pro', 'allowed']])('%s dobiva opis, gradivo i službene pragove', async (tier, pristup) => {
  m.tier = tier;
  const r = await ucitaj();
  expect(r).toMatchObject({ status: 200, pristup, odabrani: null, azurirano: '2026-01-01' });
  const svi = r.fakulteti.flatMap((f) => f.studiji);
  expect(svi.map((s) => s.prag_2025)).toEqual([654.3, null, 714]);
  expect(svi.every((s) => s.gradivo.length === 1 && s.opis)).toBe(true);
  expect((await trazi('mef_zg__medicina')).status).toBe(200);
});

it.each([['gost', null, 'no-session'], ['bez plana', { id: 'u1' }, 'no-pro']])('%s ne dobiva pragove, opis ni gradivo', async (_, user, pristup) => {
  m.user = user;
  const r = await ucitaj();
  expect(r).toMatchObject({ status: 200, pristup, odabrani: null });
  expect(r.tekst).not.toMatch(/654|714|111|222|333|Genetika|Opis upisa/);
  expect(r.fakulteti.flatMap((f) => f.studiji).map((s) => s.prag_zakljucan)).toEqual([true, false, true]);
  expect((await trazi('mef_zg__medicina')).status).toBe(user ? 403 : 401);
});

it('bez plana dobiva prag samo za studij zapisan uz račun', async () => {
  m.izbor = 'Medicina_Zagreb';
  const r = await ucitaj();
  expect(r.odabrani).toBe('Medicina_Zagreb');
  expect(r.fakulteti.flatMap((f) => f.studiji).map((s) => s.prag_2025)).toEqual([654.3, null, null]);
  expect(r.tekst).not.toMatch(/714|Genetika|Opis upisa/);
});

it('kvar baze ili prijave nije prazan popis ni gost', async () => {
  for (const g of [{ greska: { studiji_view: { message: 'x' } } }, { greska: { free_study_choice: { message: 'x' } } }, { prijava: { name: 'AuthRetryableFetchError', status: 0 } }, { prijava: { name: 'AuthApiError', status: 429 } }]) {
    Object.assign(m, { greska: {}, prijava: null }, g);
    expect((await ucitaj()).status).toBe(503);
  }
});

it('nepoznat plan nije besplatan, a potvrđeni Standard vrijedi', async () => {
  m.tier = new TierUnavailableError('test', 'free');
  expect((await ucitaj()).status).toBe(503);
  m.tier = new TierUnavailableError('test', 'starter');
  expect(await ucitaj()).toMatchObject({ status: 200, pristup: 'standard' });
});

it('povijest odbija neispravan studij', async () => {
  m.tier = 'pro';
  expect((await trazi('a%20b')).status).toBe(400);
});

it('službeni podaci ostaju na poslužitelju', () => {
  for (const f of ['lib/prijemni/sluzbeno.js', 'lib/prijemni/api.server.js']) expect(readFileSync(f, 'utf8')).toMatch(/^import 'server-only'/);
  expect(readFileSync('lib/prijemni/api.js', 'utf8')).not.toMatch(/supabase|sluzbeno/i);
  expect(readFileSync('lib/data/fakulteti.js', 'utf8')).not.toMatch(/opis:|gradivo:|prag:/);
  for (const mapa of ['components/prijemni', 'app/prijemni', 'lib/prijemni']) {
    for (const f of readdirSync(mapa, { recursive: true }).filter((x) => /\.[jt]sx?$/.test(x) && !/^(sluzbeno|api\.server)\./.test(x))) {
      expect(readFileSync(`${mapa}/${f}`, 'utf8'), f).not.toMatch(/kalkulatorData|pragovi2025|prijemni\/sluzbeno|studiji_view|rest\/v1/);
    }
  }
});
