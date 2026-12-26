import { createClient } from '@/lib/supabase/client'

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export function isPushSupported(): boolean {
  return typeof window !== 'undefined'
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window
}

export async function getPushPermission(): Promise<NotificationPermission> {
  if (!isPushSupported()) return 'denied'
  return Notification.permission
}

/** Prijava je u kolačićima, pa je vidi samo zajednički klijent aplikacije. */
async function prijavljen() {
  const supabase = createClient()
  const { data: { session } } = await supabase.auth.getSession()
  return { supabase, user: session?.user ?? null }
}

/** Sprema uređaj na račun. Vlasnika određuje baza prema prijavi. */
async function spremiNaRacun(supabase: ReturnType<typeof createClient>, sub: PushSubscription, studijIds: string[]): Promise<boolean> {
  const { endpoint, keys } = sub.toJSON()
  const { data, error } = await supabase.rpc('save_my_push', {
    p_endpoint: endpoint,
    p_p256dh: keys?.p256dh,
    p_auth_key: keys?.auth,
    p_studij_ids: studijIds,
    p_platform: platforma(),
    p_user_agent: navigator.userAgent,
  })
  // 'refused' i 'unknown_studij' dolaze bez greške.
  if (error || data !== 'ok') { console.error('[push] save failed', error ?? data); return false }
  return true
}

const platforma = () => (/Mobile/.test(navigator.userAgent)
  ? /iPhone|iPad/.test(navigator.userAgent) ? 'mobile-ios' : 'mobile-android'
  : 'desktop')

/**
 * Zatražiti dozvolu + subscribe. Vraća true ako je subscription kreiran.
 */
export async function subscribeToPush(studijIds: string[] = []): Promise<boolean> {
  if (!isPushSupported()) return false

  let nova: PushSubscription | null = null
  let spremljeno = false
  try {
    // 1. Register SW ako nije već
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
    await navigator.serviceWorker.ready

    // 2. Request permission
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') return false

    // 3. Get or create PushSubscription
    let sub = await registration.pushManager.getSubscription()
    if (!sub) {
      sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as unknown as ArrayBuffer,
      })
      nova = sub
    }

    // 4. Extract keys
    const subJson = sub.toJSON() as any
    const endpoint = subJson.endpoint
    const p256dh = subJson.keys?.p256dh
    const auth_key = subJson.keys?.auth

    if (!endpoint || !p256dh || !auth_key) {
      console.error('Invalid subscription')
      return false
    }

    // 5. Save to Supabase
    const { supabase, user } = await prijavljen()
    if (user) {
      if (!await spremiNaRacun(supabase, sub, studijIds)) return false
    } else {
      // Gost: server veže session_id iz httpOnly cookieja (ne anon RLS)
      const res = await fetch('/api/prijemni/guest-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint, p256dh, auth_key, user_agent: navigator.userAgent, platform: platforma(), studij_ids: studijIds }),
      })
      if (!res.ok) { console.error('[guest-push] subscribe failed', res.status); return false }
    }
    spremljeno = true
    return true
  } catch (err) {
    console.error('Push subscribe failed:', err)
    return false
  } finally {
    // Bez zapisa u bazi obavijesti neće stići, pa ni preglednik ne smije tvrditi da su uključene.
    if (nova && !spremljeno) await nova.unsubscribe().catch(() => {})
  }
}

export async function unsubscribeFromPush(): Promise<void> {
  if (!isPushSupported()) return
  const registration = await navigator.serviceWorker.ready
  const sub = await registration.pushManager.getSubscription()
  if (!sub) return
  const { supabase, user } = await prijavljen()
  if (user) {
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
  }
  // Uređaj može još imati zapis iz vremena prije prijave.
  await fetch('/api/prijemni/guest-push', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  })
  await sub.unsubscribe()
}

export async function updatePushStudiji(studijIds: string[]): Promise<void> {
  if (!isPushSupported()) return
  const registration = await navigator.serviceWorker.ready
  const sub = await registration.pushManager.getSubscription()
  if (!sub) return
  const { supabase, user } = await prijavljen()
  if (user) {
    await spremiNaRacun(supabase, sub, studijIds)
  } else {
    await fetch('/api/prijemni/guest-push', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: sub.endpoint, studij_ids: studijIds }),
    })
  }
}
