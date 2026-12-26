// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ rpc: vi.fn(), brisanje: vi.fn(), odjava: vi.fn(), postoji: true, user: { id: 'u1' } }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({
  auth: { getSession: async () => ({ data: { session: m.user ? { user: m.user } : null } }) },
  rpc: m.rpc,
  from: () => ({ delete: () => ({ eq: m.brisanje }) }),
}) }));

vi.stubEnv('NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'AAAA');
const { subscribeToPush, unsubscribeFromPush, updatePushStudiji } = await import('@/lib/prijemni/push');
const endpoint = 'https://fcm.googleapis.com/fcm/send/a';
const fetchMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  m.user = { id: 'u1' };
  m.postoji = true;
  m.odjava.mockResolvedValue(true);
  fetchMock.mockResolvedValue({ ok: true });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('PushManager', class {});
  vi.stubGlobal('Notification', { requestPermission: async () => 'granted' });
  const sub = { endpoint, unsubscribe: m.odjava, toJSON: () => ({ endpoint, keys: { p256dh: 'k', auth: 't' } }) };
  const registracija = { pushManager: { getSubscription: async () => (m.postoji ? sub : null), subscribe: async () => sub } };
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { register: async () => registracija, ready: Promise.resolve(registracija) } });
});
afterEach(() => { vi.unstubAllGlobals(); delete navigator.serviceWorker; });

it('prijavljeni korisnik sprema preko baze, bez vlastitog ID-a u pozivu', async () => {
  m.rpc.mockResolvedValue({ data: 'ok', error: null });
  expect(await subscribeToPush(['a'])).toBe(true);
  expect(m.rpc).toHaveBeenCalledExactlyOnceWith('save_my_push', {
    p_endpoint: endpoint, p_p256dh: 'k', p_auth_key: 't', p_studij_ids: ['a'], p_platform: 'desktop', p_user_agent: navigator.userAgent,
  });
  expect(fetchMock).not.toHaveBeenCalled();
});

it.each([
  { data: 'refused', error: null }, { data: 'unknown_studij', error: null }, { data: null, error: null }, { data: null, error: { code: '23514' } },
])('odgovor %j nije uspjeh', async (odgovor) => {
  m.rpc.mockResolvedValue(odgovor);
  expect(await subscribeToPush()).toBe(false);
});

it('gost sprema preko poslužitelja', async () => {
  m.user = null;
  expect(await subscribeToPush()).toBe(true);
  expect(fetchMock).toHaveBeenCalledWith('/api/prijemni/guest-push', expect.objectContaining({ method: 'POST' }));
  expect(m.rpc).not.toHaveBeenCalled();
});

it('izmjena studija prebacuje uređaj na račun', async () => {
  m.rpc.mockResolvedValue({ data: 'ok', error: null });
  await updatePushStudiji(['b']);
  expect(m.rpc).toHaveBeenCalledExactlyOnceWith('save_my_push', expect.objectContaining({ p_endpoint: endpoint, p_studij_ids: ['b'] }));
  expect(fetchMock).not.toHaveBeenCalled();
});

it('odjava briše i zapis računa i zapis iz vremena prije prijave', async () => {
  await unsubscribeFromPush();
  expect(m.brisanje).toHaveBeenCalledWith('endpoint', endpoint);
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/prijemni/guest-push', expect.objectContaining({ method: 'DELETE' }));
});

it('nova pretplata koja se nije spremila gasi se i u pregledniku, a postojeća ostaje', async () => {
  m.rpc.mockResolvedValue({ data: 'refused', error: null });
  expect(await subscribeToPush()).toBe(false);
  expect(m.odjava).not.toHaveBeenCalled();
  m.postoji = false;
  expect(await subscribeToPush()).toBe(false);
  expect(m.odjava).toHaveBeenCalledOnce();
  m.odjava.mockClear();
  m.rpc.mockResolvedValue({ data: 'ok', error: null });
  expect(await subscribeToPush()).toBe(true);
  expect(m.odjava).not.toHaveBeenCalled();
});

it('gost se odjavljuje preko poslužitelja', async () => {
  m.user = null;
  await unsubscribeFromPush();
  expect(m.brisanje).not.toHaveBeenCalled();
  expect(fetchMock).toHaveBeenCalledOnce();
  expect(m.odjava).toHaveBeenCalledOnce();
});
