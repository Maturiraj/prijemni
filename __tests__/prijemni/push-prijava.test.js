// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ upsert: vi.fn(), user: { id: 'u1' } }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({
  auth: { getSession: async () => ({ data: { session: m.user ? { user: m.user } : null } }) },
  from: () => ({ upsert: m.upsert }),
}) }));

const { subscribeToPush } = await import('@/lib/prijemni/push');
const endpoint = 'https://fcm.googleapis.com/fcm/send/a';
const fetchMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  m.user = { id: 'u1' };
  fetchMock.mockResolvedValue({ ok: true });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('PushManager', class {});
  vi.stubGlobal('Notification', { requestPermission: async () => 'granted' });
  const sub = { endpoint, toJSON: () => ({ endpoint, keys: { p256dh: 'k', auth: 't' } }) };
  const registracija = { pushManager: { getSubscription: async () => sub } };
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { register: async () => registracija, ready: Promise.resolve(registracija) } });
});
afterEach(() => { vi.unstubAllGlobals(); delete navigator.serviceWorker; });

it('prijavljeni korisnik sprema izravno, bez brisanja', async () => {
  m.upsert.mockResolvedValue({ error: null });
  expect(await subscribeToPush(['a'])).toBe(true);
  expect(fetchMock).not.toHaveBeenCalled();
});

it('zapis nastao dok je bio gost zamjenjuje zapisom na računu', async () => {
  m.upsert.mockResolvedValueOnce({ error: { code: '42501' } }).mockResolvedValueOnce({ error: null });
  expect(await subscribeToPush(['a'])).toBe(true);
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/prijemni/guest-push', expect.objectContaining({ method: 'DELETE', body: JSON.stringify({ endpoint }) }));
  expect(m.upsert).toHaveBeenLastCalledWith(expect.objectContaining({ user_id: 'u1', endpoint }), { onConflict: 'endpoint' });
});

it('druga greška ne briše zapis gosta, a trajna odbijenica nije uspjeh', async () => {
  m.upsert.mockResolvedValue({ error: { code: '08006' } });
  expect(await subscribeToPush()).toBe(false);
  expect(fetchMock).not.toHaveBeenCalled();
  m.upsert.mockResolvedValue({ error: { code: '42501' } });
  expect(await subscribeToPush()).toBe(false);
});

it('gost sprema preko poslužitelja', async () => {
  m.user = null;
  expect(await subscribeToPush()).toBe(true);
  expect(fetchMock).toHaveBeenCalledWith('/api/prijemni/guest-push', expect.objectContaining({ method: 'POST' }));
  expect(m.upsert).not.toHaveBeenCalled();
});
