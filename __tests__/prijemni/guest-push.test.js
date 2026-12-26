import { createECDH } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DELETE, PATCH, POST } from '@/app/api/prijemni/guest-push/route.js';
import { NAJVECI_ZAHTJEV, NAJVISE_STUDIJA, ispravnaAdresa, kljucPosiljatelja } from '@/lib/prijemni/guestPushInput';

const m = vi.hoisted(() => ({ sid: 'gost', cookie: vi.fn(), limit: vi.fn(), upsert: vi.fn(), update: vi.fn(), del: vi.fn(), studiji: ['mef_zg__medicina', 'afz__arhitektura'], postojeca: null, greske: {} }));
vi.mock('@/lib/prijemni/guestSessionServer', () => ({ getGuestSid: async (o) => { m.cookie(o); return m.sid; } }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: m.limit }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from: (tablica) => {
  if (tablica === 'studiji') return { select: () => ({ in: async (_, ids) => ({ data: m.studiji.filter((s) => ids.includes(s)).map((id) => ({ id })), error: m.greske.studiji ?? null }) }) };
  const uvjeti = {};
  const lanac = { eq: (k, v) => { uvjeti[k] = v; return lanac; }, then: (r) => r({ error: m.greske.izmjena ?? null }), maybeSingle: async () => ({ data: m.postojeca, error: m.greske.citanje ?? null }) };
  return { select: () => lanac, upsert: async (r, o) => { m.upsert(r, o); return { error: m.greske.upsert ?? null }; }, update: (r) => { m.update(r, uvjeti); return lanac; }, delete: () => { m.del(uvjeti); return lanac; } };
} }) }));

const endpoint = 'https://fcm.googleapis.com/fcm/send/abc:APA91-x_y';
const p256dh = createECDH('prime256v1').generateKeys('base64url');
const auth_key = Buffer.alloc(16, 9).toString('base64url');
const valjano = { endpoint, p256dh, auth_key, platform: 'desktop', user_agent: 'UA', studij_ids: ['mef_zg__medicina'] };
const zahtjev = (tijelo, method = 'POST', headers = {}) => new Request('http://localhost/api/prijemni/guest-push', { method, headers, body: typeof tijelo === 'string' ? tijelo : JSON.stringify(tijelo) });

beforeEach(() => { vi.clearAllMocks(); m.sid = 'gost'; m.postojeca = null; m.greske = {}; m.limit.mockResolvedValue({ limited: false, retryAfterSec: 0 }); vi.spyOn(console, 'error').mockImplementation(() => {}); });

describe('adresa', () => {
  it.each([
    endpoint,
    'https://updates.push.services.mozilla.com/wpush/v2/gAAAA',
    'https://web.push.apple.com/QHx',
    'https://wns2-par02p.notify.windows.com/w/?token=BQY%2ba',
  ])('prihvaća %s', (a) => expect(ispravnaAdresa(a)).toBe(true));

  it.each([
    'http://fcm.googleapis.com/fcm/send/a', 'https://example.com/a', 'https://127.0.0.1/a', 'https://localhost/a',
    'https://fcm.googleapis.com.example.com/a', 'https://web.push.apple.com.example.com/a', 'https://updates.push.services.mozilla.com.example.com/a', 'https://a.notify.windows.com.example.com/a', 'https://xfcm.googleapis.com/a', 'https://evilpush.apple.com/a',
    'https://notify.windows.com/a', 'https://fcm.googleapis.com:8443/a', 'https://u:p@fcm.googleapis.com/a',
    'https://fcm.googleapis.com/', 'https://FCM.googleapis.com/a', ' https://fcm.googleapis.com/a', 'https://fcm.googleapis.com/a#b',
    'https://fcm.googleapis.com\\@example.com/a', `https://fcm.googleapis.com/${'a'.repeat(1100)}`, '', null, 5, ['x'], {},
  ])('odbija %s', (a) => expect(ispravnaAdresa(a)).toBe(false));
});

describe('POST', () => {
  it('sprema samo poznata polja', async () => {
    const r = await POST(zahtjev({ ...valjano, user_id: 'netko', studij_ids: ['mef_zg__medicina', 'mef_zg__medicina'], platform: 'x', user_agent: 'a'.repeat(900) }));
    expect(r.status).toBe(200);
    expect(m.upsert).toHaveBeenCalledWith({ session_id: 'gost', endpoint, p256dh, auth_key, platform: null, user_agent: 'a'.repeat(512), studij_ids: ['mef_zg__medicina'], active: true }, { onConflict: 'endpoint' });
    expect(m.limit).toHaveBeenCalledWith(expect.stringMatching(/^[0-9a-f-]{36}$/), 'guest-push', 3000);
  });

  it.each([
    ['nije JSON', '{'], ['null', 'null'], ['niz', '[]'], ['prazno', {}],
    ['adresa', { ...valjano, endpoint: 'https://example.com/a' }],
    ['ključ', { ...valjano, p256dh: 'abc' }], ['ključ izvan krivulje', { ...valjano, p256dh: Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 7)]).toString('base64url') }],
    ['ključ drugog oblika', { ...valjano, p256dh: Buffer.concat([Buffer.from([6 + (Buffer.from(p256dh, 'base64url').at(-1) & 1)]), Buffer.from(p256dh, 'base64url').subarray(1)]).toString('base64url') }], ['tajna', { ...valjano, auth_key: 'abc' }],
    ['studiji nisu popis', { ...valjano, studij_ids: 'mef' }], ['studij nije tekst', { ...valjano, studij_ids: [{}] }],
    ['previše studija', { ...valjano, studij_ids: Array.from({ length: NAJVISE_STUDIJA + 1 }, () => 'mef_zg__medicina') }],
    ['nepostojeći studij', { ...valjano, studij_ids: ['mef_zg__medicina', 'nema'] }],
  ])('odbija: %s', async (_, tijelo) => {
    expect((await POST(zahtjev(tijelo))).status).toBe(400);
    expect(m.upsert).not.toHaveBeenCalled();
    expect(m.cookie).not.toHaveBeenCalled();
  });

  it('odbija prevelik zahtjev i kad veličina nije najavljena', async () => {
    const veliko = JSON.stringify({ ...valjano, visak: 'a'.repeat(NAJVECI_ZAHTJEV) });
    expect((await POST(zahtjev(veliko, 'POST', { 'content-length': String(veliko.length) }))).status).toBe(413);
    const tok = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(veliko)); c.close(); } });
    expect((await POST(new Request('http://localhost/', { method: 'POST', body: tok, duplex: 'half' }))).status).toBe(413);
    expect(m.limit).not.toHaveBeenCalled();
  });

  it('postojeći zapis mijenja samo tko ima iste ključeve', async () => {
    m.postojeca = { p256dh, auth_key };
    expect((await POST(zahtjev(valjano))).status).toBe(200);
    m.upsert.mockClear();
    for (const drugi of [{ p256dh, auth_key: 'drugi' }, { p256dh: 'drugi', auth_key }]) {
      m.postojeca = drugi;
      expect((await POST(zahtjev(valjano))).status).toBe(400);
    }
    expect(m.upsert).not.toHaveBeenCalled();
  });

  it.each(['studiji', 'citanje', 'upsert'])('greška baze (%s) nije uspjeh', async (korak) => {
    m.greske = { [korak]: { message: 'x' } };
    expect((await POST(zahtjev(valjano))).status).toBe(500);
  });

  it('poštuje ograničenje broja zahtjeva', async () => {
    m.limit.mockResolvedValue({ limited: true, retryAfterSec: 42 });
    const r = await POST(zahtjev(valjano));
    expect([r.status, r.headers.get('retry-after')]).toEqual([429, '42']);
    expect(m.upsert).not.toHaveBeenCalled();
  });
});

it('PATCH mijenja samo vlastitu pretplatu i provjerava studije', async () => {
  expect((await PATCH(zahtjev({ endpoint, studij_ids: ['afz__arhitektura'] }, 'PATCH'))).status).toBe(200);
  expect(m.update).toHaveBeenCalledWith(expect.objectContaining({ studij_ids: ['afz__arhitektura'] }), { endpoint, session_id: 'gost' });
  m.greske = { izmjena: { message: 'x' } };
  expect((await PATCH(zahtjev({ endpoint, studij_ids: [] }, 'PATCH'))).status).toBe(500);
  m.greske = {};
  m.update.mockClear();
  m.limit.mockResolvedValueOnce({ limited: true, retryAfterSec: 2 });
  expect((await PATCH(zahtjev({ endpoint, studij_ids: [] }, 'PATCH'))).status).toBe(429);
  expect((await PATCH(zahtjev({ endpoint, studij_ids: ['nema'] }, 'PATCH'))).status).toBe(400);
  expect((await PATCH(zahtjev({ endpoint: 'https://example.com/a', studij_ids: [] }, 'PATCH'))).status).toBe(400);
  m.sid = null;
  expect((await PATCH(zahtjev({ endpoint, studij_ids: [] }, 'PATCH'))).status).toBe(400);
  expect(m.update).not.toHaveBeenCalled();
});

it('odjava radi i uz potrošeno ograničenje', async () => {
  m.limit.mockResolvedValue({ limited: true, retryAfterSec: 42 });
  expect((await DELETE(zahtjev({ endpoint: 'https://stara.example/a' }, 'DELETE'))).status).toBe(200);
  expect(m.del).toHaveBeenCalledWith({ endpoint: 'https://stara.example/a', session_id: 'gost' });
  expect((await DELETE(zahtjev({ endpoint: {} }, 'DELETE'))).status).toBe(400);
  m.greske = { izmjena: { message: 'x' } };
  expect((await DELETE(zahtjev({ endpoint }, 'DELETE'))).status).toBe(500);
  m.sid = null;
  expect((await DELETE(zahtjev({ endpoint }, 'DELETE'))).status).toBe(400);
});

it('ključ ograničenja je UUID i ovisi o pošiljatelju, a ne o kolačiću', () => {
  const k = (ip) => kljucPosiljatelja(new Headers({ 'x-real-ip': ip, cookie: Math.random().toString() }));
  expect(k('1.2.3.4')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(k('1.2.3.4')).toBe(k('1.2.3.4'));
  expect(k('1.2.3.4')).not.toBe(k('1.2.3.5'));
  expect(k('2001:db8:1:2::1')).toBe(k('2001:0db8:1:2:aaaa:bbbb:cccc:dddd'));
  expect(k('2001:db8:1:2::1')).not.toBe(k('2001:db8:1:3::1'));
  const v = (h) => kljucPosiljatelja(new Headers(h));
  expect(v({ 'x-real-ip': '1.2.3.4', 'x-nf-client-connection-ip': '9.9.9.9' })).toBe(k('1.2.3.4'));
  expect(v({ 'x-forwarded-for': '1.2.3.4, 10.0.0.1' })).toBe(k('1.2.3.4'));
});
