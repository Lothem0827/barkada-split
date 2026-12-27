"use client"

import {
  DEFAULT_PUSH_PREFS,
  normalizePushPrefs,
  type PushPrefs,
} from "@/lib/push-notify"
import {
  currentAuthUid,
  ensureAnonymousSession,
  getSupabase,
  isSupabaseConfigured,
} from "@/lib/supabase"
import type { Lang } from "@/lib/types"

export type PushSupport = "ok" | "unsupported" | "needs-install" | "not-configured"

export type PushClientState = {
  support: PushSupport
  permission: NotificationPermission | "unsupported"
  subscribed: boolean
  endpoint: string
  prefs: PushPrefs
}

export type EnablePushResult =
  | { ok: true; endpoint: string }
  | {
      ok: false
      permission?: NotificationPermission
      reason?: "support" | "session" | "save" | "error"
    }

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ""

function isIosDevice() {
  if (typeof navigator === "undefined") return false
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  )
}

function isStandalone() {
  if (typeof window === "undefined") return false
  const nav = navigator as Navigator & { standalone?: boolean }
  return (
    !!window.matchMedia?.("(display-mode: standalone)").matches || nav.standalone === true
  )
}

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported"
  if (!isSupabaseConfigured() || !VAPID_PUBLIC_KEY) return "not-configured"
  if (isIosDevice() && !isStandalone()) return "needs-install"
  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return "unsupported"
  }
  return "ok"
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")
  const raw = atob(base64)
  const output = new Uint8Array(raw.length)
  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index)
  }
  return output
}

async function swRegistration() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null
  try {
    return await navigator.serviceWorker.ready
  } catch {
    return null
  }
}

function subscriptionKeys(sub: PushSubscription) {
  const json = sub.toJSON()
  return {
    p256dh: json.keys?.p256dh || "",
    auth: json.keys?.auth || "",
  }
}

async function saveSubscriptionRow(sub: PushSubscription, lang: Lang, prefs: PushPrefs) {
  const supabase = getSupabase()
  if (!supabase) return false
  const { p256dh, auth } = subscriptionKeys(sub)
  if (!p256dh || !auth) return false
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: sub.endpoint,
    p_p256dh: p256dh,
    p_auth: auth,
    p_lang: lang,
    p_prefs: prefs,
    p_user_agent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 400) : null,
  })
  if (error) {
    console.warn("save_push_subscription", error.message)
    return false
  }
  return true
}

export async function loadPushState(lang: Lang): Promise<PushClientState> {
  const support = pushSupport()
  const permission: NotificationPermission | "unsupported" =
    typeof Notification !== "undefined" ? Notification.permission : "unsupported"
  const empty: PushClientState = {
    support,
    permission,
    subscribed: false,
    endpoint: "",
    prefs: { ...DEFAULT_PUSH_PREFS },
  }
  if (support !== "ok") return empty
  try {
    const reg = await swRegistration()
    if (!reg) return empty
    const sub = await reg.pushManager.getSubscription()
    if (!sub || permission !== "granted") return empty
    const uid = (await currentAuthUid()) || (await ensureAnonymousSession())
    const supabase = getSupabase()
    if (!supabase || !uid) return { ...empty, endpoint: sub.endpoint }
    const { data } = await supabase
      .from("push_subscriptions")
      .select("prefs")
      .eq("user_id", uid)
      .eq("endpoint", sub.endpoint)
      .maybeSingle()
    if (data) {
      return {
        ...empty,
        subscribed: true,
        endpoint: sub.endpoint,
        prefs: normalizePushPrefs(data.prefs),
      }
    }
    const saved = await saveSubscriptionRow(sub, lang, DEFAULT_PUSH_PREFS)
    return {
      ...empty,
      subscribed: saved,
      endpoint: sub.endpoint,
      prefs: { ...DEFAULT_PUSH_PREFS },
    }
  } catch {
    return empty
  }
}

export async function enablePush(lang: Lang, prefs: PushPrefs): Promise<EnablePushResult> {
  if (pushSupport() !== "ok") return { ok: false, reason: "support" }
  try {
    // Call requestPermission before any other await so the user tap still counts.
    const permission = await Notification.requestPermission()
    if (permission !== "granted") return { ok: false, permission }
    const uid = await ensureAnonymousSession()
    if (!uid) return { ok: false, reason: "session" }
    const reg = await swRegistration()
    if (!reg) return { ok: false, reason: "support" }
    let sub = await reg.pushManager.getSubscription()
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as unknown as BufferSource,
      })
    }
    const saved = await saveSubscriptionRow(sub, lang, prefs)
    if (!saved) return { ok: false, reason: "save" }
    return { ok: true, endpoint: sub.endpoint }
  } catch (err) {
    console.warn("enablePush", err)
    return { ok: false, reason: "error" }
  }
}

export async function disablePush() {
  try {
    const reg = await swRegistration()
    if (!reg) return
    const sub = await reg.pushManager.getSubscription()
    if (!sub) return
    const endpoint = sub.endpoint
    await sub.unsubscribe().catch(() => false)
    const supabase = getSupabase()
    const uid = (await currentAuthUid()) || (await ensureAnonymousSession())
    if (supabase && uid) {
      await supabase
        .from("push_subscriptions")
        .delete()
        .eq("user_id", uid)
        .eq("endpoint", endpoint)
    }
  } catch {
    // Nothing to clean up.
  }
}

export async function updatePushPrefs(endpoint: string, prefs: PushPrefs) {
  const supabase = getSupabase()
  if (!supabase || !endpoint) return false
  const { error } = await supabase
    .from("push_subscriptions")
    .update({ prefs, updated_at: new Date().toISOString() })
    .eq("endpoint", endpoint)
  return !error
}

/** Keep the saved subscription in sync on app open and after account changes. */
export async function syncPushSubscription(lang: Lang) {
  if (pushSupport() !== "ok") return
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return
  try {
    const reg = await swRegistration()
    if (!reg) return
    const sub = await reg.pushManager.getSubscription()
    if (!sub) return
    const uid = (await currentAuthUid()) || (await ensureAnonymousSession())
    if (!uid) return
    const supabase = getSupabase()
    if (!supabase) return
    const { data } = await supabase
      .from("push_subscriptions")
      .select("prefs, lang")
      .eq("user_id", uid)
      .eq("endpoint", sub.endpoint)
      .maybeSingle()
    const prefs = data ? normalizePushPrefs(data.prefs) : { ...DEFAULT_PUSH_PREFS }
    const rowLang = data?.lang
    const finalLang: Lang =
      rowLang === "en" || rowLang === "tl" || rowLang === "ceb" ? rowLang : lang
    await saveSubscriptionRow(sub, finalLang, prefs)
  } catch {
    // Best-effort sync; the toggle in Preferences will retry.
  }
}
