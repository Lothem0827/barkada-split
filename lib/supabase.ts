import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js"

import { normalizeJoinCode } from "@/lib/join-code"
import { PHOTO_THUMB_MAX, PHOTO_THUMB_QUALITY, WRAPPED_THUMB_MAX, shrinkDataUrl } from "@/lib/image-utils"
import { isPin } from "@/lib/pin"
import { isEmergencyAction, type EmergencyLogEntry, type Member, type SeatRequest, type Trip } from "@/lib/types"

export type TripPreview = {
  id: string
  joinCode: string
  name: string
  treasurer: string
  open: boolean
  requireJoinApproval?: boolean
  gcash: string
  members: Member[]
  viewerRemoved?: boolean
  viewerSeatRequest?: SeatRequest | null
  viewerActiveMemberId?: string | null
}

let client: SupabaseClient | null = null

function supabaseUrl() {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || ""
}

function supabasePublicKey() {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || ""
}

export function isSupabaseConfigured() {
  return !!(supabaseUrl() && supabasePublicKey())
}

export function getSupabase() {
  if (!isSupabaseConfigured()) return null
  if (!client) {
    client = createClient(supabaseUrl(), supabasePublicKey(), {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  }
  return client
}

export async function ensureAnonymousSessionResult(): Promise<{ uid: string; error: string }> {
  const supabase = getSupabase()
  if (!supabase) return { uid: "", error: "offline" }
  try {
    const existing = await supabase.auth.getSession()
    if (existing.data.session?.user?.id) return { uid: existing.data.session.user.id, error: "" }
    const { data, error } = await supabase.auth.signInAnonymously()
    if (error || !data.user) {
      const message = error?.message || "no session"
      console.warn("ensureAnonymousSession", message)
      return { uid: "", error: message }
    }
    return { uid: data.user.id, error: "" }
  } catch (err) {
    const message = err instanceof Error ? `${err.name}: ${err.message}` : String(err || "no session")
    console.warn("ensureAnonymousSession", message)
    return { uid: "", error: message }
  }
}

export async function ensureAnonymousSession() {
  return (await ensureAnonymousSessionResult()).uid
}

export async function currentAuthUid() {
  const supabase = getSupabase()
  if (!supabase) return ""
  const { data } = await supabase.auth.getSession()
  return data.session?.user.id ?? ""
}

export async function getAuthUser() {
  const supabase = getSupabase()
  if (!supabase) return { id: "", email: "", google: false }
  const { data } = await supabase.auth.getUser()
  const user = data.user
  if (!user) return { id: "", email: "", google: false }
  const google = (user.identities || []).some((identity) => identity.provider === "google")
  return { id: user.id, email: user.email || "", google }
}

export async function hasGoogleLinked() {
  const user = await getAuthUser()
  return user.google || !!user.email
}

export type LinkGoogleReason = "offline" | "opening" | "manual" | "provider" | "already" | "error"

export function classifyLinkGoogleError(message: string): Exclude<LinkGoogleReason, "offline" | "opening"> {
  const text = message.toLowerCase()
  if (text.includes("manual linking")) return "manual"
  if (text.includes("already") && (text.includes("linked") || text.includes("identity"))) return "already"
  if (
    text.includes("provider is not enabled") ||
    text.includes("unsupported provider") ||
    text.includes("validation_failed") ||
    text.includes("unsupported_provider")
  ) {
    return "provider"
  }
  return "error"
}

export function oauthErrorFromUrl(search = "", hash = "") {
  const query = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
  const fragment = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash)
  const raw = query.get("error_description") || fragment.get("error_description") || query.get("error") || fragment.get("error") || ""
  if (!raw) return ""
  try {
    return decodeURIComponent(raw.replace(/\+/g, " "))
  } catch {
    return raw.replace(/\+/g, " ")
  }
}

export async function linkGoogle() {
  const supabase = getSupabase()
  if (!supabase) return { ok: false as const, reason: "offline" as const, message: "Supabase is not configured." }
  const origin = typeof window !== "undefined" ? window.location.origin : ""
  const { error } = await supabase.auth.linkIdentity({
    provider: "google",
    options: { redirectTo: origin + "/auth/callback" },
  })
  if (error) {
    const reason = classifyLinkGoogleError(error.message)
    return { ok: false as const, reason, message: error.message }
  }
  return { ok: true as const, reason: "opening" as const, message: "Opening Google…" }
}

export async function signInWithGoogle(options?: { selectAccount?: boolean }) {
  const supabase = getSupabase()
  if (!supabase) return { ok: false as const, reason: "offline" as const, message: "Supabase is not configured." }
  const origin = typeof window !== "undefined" ? window.location.origin : ""
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: origin + "/auth/callback",
      ...(options?.selectAccount ? { queryParams: { prompt: "select_account" } } : {}),
    },
  })
  if (error) {
    const reason = classifyLinkGoogleError(error.message)
    return { ok: false as const, reason, message: error.message }
  }
  return { ok: true as const, reason: "opening" as const, message: "Opening Google…" }
}

/** Stashed before Switch OAuth so auth/callback can remap claimedByUid after uid change. */
export const REBIND_FROM_UID_KEY = "barkada-rebind-from-uid"

export function stashRebindFromUid(uid: string) {
  if (typeof sessionStorage === "undefined" || !uid) return
  sessionStorage.setItem(REBIND_FROM_UID_KEY, uid)
}

export function takeRebindFromUid() {
  if (typeof sessionStorage === "undefined") return ""
  const uid = sessionStorage.getItem(REBIND_FROM_UID_KEY) || ""
  sessionStorage.removeItem(REBIND_FROM_UID_KEY)
  return uid
}

export async function unlinkGoogleAccount() {
  const supabase = getSupabase()
  if (!supabase) return { ok: false as const, reason: "offline" as const, mode: "none" as const, previousUid: "", newUid: "" }

  const { data: userData } = await supabase.auth.getUser()
  const previousUid = userData.user?.id || ""
  const identities = userData.user?.identities || []
  const googleIdentity = identities.find((identity) => identity.provider === "google")

  if (googleIdentity && identities.length > 1) {
    const { error } = await supabase.auth.unlinkIdentity(googleIdentity)
    if (error) return { ok: false as const, reason: "error" as const, mode: "none" as const, previousUid, newUid: "", message: error.message }
    return { ok: true as const, reason: "" as const, mode: "unlinked" as const, previousUid, newUid: previousUid }
  }

  await supabase.auth.signOut()
  const { data, error } = await supabase.auth.signInAnonymously()
  if (error || !data.user) {
    return {
      ok: false as const,
      reason: "error" as const,
      mode: "none" as const,
      previousUid,
      newUid: "",
      message: error?.message || "no anonymous user",
    }
  }
  return { ok: true as const, reason: "" as const, mode: "rotated" as const, previousUid, newUid: data.user.id }
}

export async function signOutDevice() {
  const supabase = getSupabase()
  if (!supabase) return { ok: false as const, reason: "offline" as const, newUid: "" }
  await supabase.auth.signOut()
  const { data, error } = await supabase.auth.signInAnonymously()
  if (error || !data.user) {
    return { ok: false as const, reason: "error" as const, newUid: "", message: error?.message || "no anonymous user" }
  }
  return { ok: true as const, reason: "" as const, newUid: data.user.id }
}

export type RemoteLakadsFetch =
  | { ok: true; trips: Trip[] }
  | { ok: false; message: string }

export async function fetchMyRemoteLakadsResult(): Promise<RemoteLakadsFetch> {
  const supabase = getSupabase()
  if (!supabase) return { ok: false, message: "offline" }
  await ensureAnonymousSession()
  const { data, error } = await supabase.from("lakads").select("payload")
  if (error || !data) return { ok: false, message: error?.message || "query error" }
  return {
    ok: true,
    trips: data
      .map((row) => row.payload as Trip)
      .filter((trip) => trip && typeof trip.id === "string" && Array.isArray(trip.members)),
  }
}

export async function fetchMyRemoteLakads(): Promise<Trip[]> {
  const result = await fetchMyRemoteLakadsResult()
  return result.ok ? result.trips : []
}

export type TripPreviewResult =
  | { ok: true; preview: TripPreview; reason: "" }
  | { ok: false; preview: null; reason: "offline" | "missing" | "error"; message: string }

export async function fetchTripPreview(code: string): Promise<TripPreviewResult> {
  const supabase = getSupabase()
  if (!supabase) return { ok: false, preview: null, reason: "offline", message: "offline" }
  await ensureAnonymousSession()
  const { data, error } = await supabase.rpc("get_lakad_by_join_code", {
    p_code: normalizeJoinCode(code),
  })
  if (error) {
    console.warn("fetchTripPreview", error.message)
    return { ok: false, preview: null, reason: "error", message: error.message }
  }
  if (!data) return { ok: false, preview: null, reason: "missing", message: "" }
  return { ok: true, preview: data as TripPreview, reason: "" }
}

export type RemoteTripFetch =
  | { status: "ok"; payload: Trip; updatedAt: number; updatedAtIso: string }
  | { status: "missing" }
  | { status: "error"; message: string }

export function interpretRemoteTripQuery(
  data: { payload?: unknown; updated_at?: unknown } | null,
  error: { message?: string } | null
): RemoteTripFetch {
  if (error) return { status: "error", message: error.message || "query error" }
  if (!data?.payload) return { status: "missing" }
  return {
    status: "ok",
    payload: data.payload as Trip,
    updatedAt: Date.parse(String(data.updated_at || "")) || 0,
    updatedAtIso: String(data.updated_at || ""),
  }
}

export async function fetchRemoteTrip(id: string): Promise<RemoteTripFetch> {
  const supabase = getSupabase()
  if (!supabase) return { status: "error", message: "offline" }
  await ensureAnonymousSession()
  const { data, error } = await supabase.from("lakads").select("payload, updated_at").eq("id", id).maybeSingle()
  return interpretRemoteTripQuery(data, error)
}

function conflictKind(message: string, code?: string) {
  const duplicate = code === "23505" || /duplicate key/i.test(message)
  if (!duplicate) return { taken: false, stale: false }
  if (/join_code/i.test(message)) return { taken: true, stale: false }
  return { taken: false, stale: true }
}

/** null = insert a new lakad. string = update with updated_at CAS. false = update by id only. */
export async function upsertRemoteTrip(trip: Trip, expectedUpdatedAt?: string | null | false) {
  const supabase = getSupabase()
  if (!supabase) return { ok: false as const, message: "offline", taken: false, stale: false }
  const session = await ensureAnonymousSessionResult()
  const uid = session.uid
  if (!uid) return { ok: false as const, message: session.error || "no session", taken: false, stale: false }
  const payload = trip
  const updatedAt = new Date().toISOString()
  if (expectedUpdatedAt !== undefined && expectedUpdatedAt !== null) {
    let query = supabase
      .from("lakads")
      .update({
        join_code: payload.joinCode,
        payload,
        updated_at: updatedAt,
      })
      .eq("id", payload.id)
    if (expectedUpdatedAt !== false) query = query.eq("updated_at", expectedUpdatedAt)
    const { data, error } = await query.select("id")
    if (error) {
      console.warn("upsertRemoteTrip", error.message)
      const kind = conflictKind(error.message, error.code)
      return { ok: false as const, message: error.message, taken: kind.taken, stale: kind.stale }
    }
    if (!data?.length) return { ok: false as const, message: "stale", taken: false, stale: true }
    return { ok: true as const, message: "", taken: false, stale: false, trip: payload, uid }
  }
  const { error } = await supabase.from("lakads").insert({
    id: payload.id,
    join_code: payload.joinCode,
    payload,
    updated_at: updatedAt,
    created_by: uid,
  })
  if (error) {
    console.warn("upsertRemoteTrip", error.message)
    const kind = conflictKind(error.message, error.code)
    return { ok: false as const, message: error.message, taken: kind.taken, stale: kind.stale }
  }
  return { ok: true as const, message: "", taken: false, stale: false, trip: payload, uid }
}

export async function deleteRemoteTrip(tripId: string) {
  const supabase = getSupabase()
  if (!supabase) return { ok: false as const, message: "offline" }
  const uid = await ensureAnonymousSession()
  if (!uid) return { ok: false as const, message: "no session" }
  const { error } = await supabase.from("lakads").delete().eq("id", tripId)
  if (error) {
    console.warn("deleteRemoteTrip", error.message)
    return { ok: false as const, message: error.message }
  }
  return { ok: true as const, message: "" }
}

export async function claimSeatRemote(input: {
  tripId: string
  memberId: string | "new"
  name?: string
  gcash?: string
  pin?: string
}) {
  const supabase = getSupabase()
  if (!supabase) return { ok: false as const, reason: "offline" as const, trip: null }
  const uid = await ensureAnonymousSession()
  if (!uid) return { ok: false as const, reason: "auth" as const, trip: null }
  const { data, error } = await supabase.rpc("claim_seat", {
    p_trip_id: input.tripId,
    p_member_id: input.memberId,
    p_name: input.name ?? "",
    p_gcash: input.gcash ?? "",
    p_pin: input.pin ?? "",
  })
  if (error || !data) return { ok: false as const, reason: "rpc" as const, trip: null }
  const row = data as { ok?: boolean; reason?: string; trip?: Trip }
  if (!row.ok || !row.trip) return { ok: false as const, reason: (row.reason || "rpc") as string, trip: null }
  return { ok: true as const, reason: "", trip: row.trip }
}

export async function requestNewSeatRemote(tripId: string) {
  const supabase = getSupabase()
  if (!supabase) return { ok: false as const, reason: "offline" as const, request: null }
  const uid = await ensureAnonymousSession()
  if (!uid) return { ok: false as const, reason: "auth" as const, request: null }
  const { data, error } = await supabase.rpc("request_new_seat", { p_trip_id: tripId })
  if (error || !data) return { ok: false as const, reason: "rpc" as const, request: null }
  const row = data as { ok?: boolean; reason?: string; request?: SeatRequest }
  if (!row.ok || !row.request) {
    return { ok: false as const, reason: (row.reason || "rpc") as string, request: null }
  }
  return { ok: true as const, reason: "", request: row.request }
}

export async function requestJoinSeatRemote(input: {
  tripId: string
  memberId?: string
  name?: string
  gcash?: string
}) {
  const supabase = getSupabase()
  if (!supabase) return { ok: false as const, reason: "offline" as const, request: null }
  const uid = await ensureAnonymousSession()
  if (!uid) return { ok: false as const, reason: "auth" as const, request: null }
  const { data, error } = await supabase.rpc("request_join_seat", {
    p_trip_id: input.tripId,
    p_member_id: input.memberId ?? "",
    p_name: input.name ?? "",
    p_gcash: input.gcash ?? "",
  })
  if (error || !data) return { ok: false as const, reason: "rpc" as const, request: null }
  const row = data as { ok?: boolean; reason?: string; request?: SeatRequest }
  if (!row.ok || !row.request) {
    return { ok: false as const, reason: (row.reason || "rpc") as string, request: null }
  }
  return { ok: true as const, reason: "", request: row.request }
}

export async function resolveJoinRequestRemote(input: {
  tripId: string
  requestId: string
  action: "approve" | "reject"
}) {
  const supabase = getSupabase()
  if (!supabase) return { ok: false as const, reason: "offline" as const, trip: null }
  const uid = await ensureAnonymousSession()
  if (!uid) return { ok: false as const, reason: "auth" as const, trip: null }
  const { data, error } = await supabase.rpc("resolve_join_request", {
    p_trip_id: input.tripId,
    p_request_id: input.requestId,
    p_action: input.action,
  })
  if (error || !data) return { ok: false as const, reason: "rpc" as const, trip: null }
  const row = data as { ok?: boolean; reason?: string; trip?: Trip }
  if (!row.ok || !row.trip) return { ok: false as const, reason: (row.reason || "rpc") as string, trip: null }
  return { ok: true as const, reason: "", trip: row.trip }
}

export async function recoverSeatWithGcashRemote(input: {
  tripId: string
  memberId: string
  pin: string
}) {
  const supabase = getSupabase()
  if (!supabase) return { ok: false as const, reason: "offline" as const, trip: null }
  let { data: sessionData } = await supabase.auth.getSession()
  if (!sessionData.session?.access_token) {
    await ensureAnonymousSession()
    const refreshed = await supabase.auth.getSession()
    sessionData = refreshed.data
  }
  const token = sessionData.session?.access_token || ""
  if (!token) return { ok: false as const, reason: "auth" as const, trip: null }
  try {
    const response = await fetch("/api/seat/recover-gcash", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(input),
    })
    const data = (await response.json().catch(() => null)) as
      | { ok?: boolean; reason?: string; trip?: Trip }
      | null
    if (!response.ok || !data?.ok || !data.trip) {
      return { ok: false as const, reason: data?.reason || "rpc", trip: null }
    }
    return { ok: true as const, reason: "", trip: data.trip }
  } catch {
    return { ok: false as const, reason: "offline", trip: null }
  }
}

export async function verifySeatPinRemote(tripId: string, memberId: string, pin: string) {
  const supabase = getSupabase()
  if (!supabase) return false
  if (!isPin(pin)) return false
  const { data, error } = await supabase.rpc("verify_seat_pin", {
    p_trip_id: tripId,
    p_member_id: memberId,
    p_pin: pin,
  })
  return !error && !!data
}

export async function resetSeatLockRemote(tripId: string, memberId: string) {
  const supabase = getSupabase()
  if (!supabase) return false
  const uid = await ensureAnonymousSession()
  if (!uid) return false
  const { data, error } = await supabase.rpc("reset_seat_lock", {
    p_trip_id: tripId,
    p_member_id: memberId,
  })
  // The RPC returns false (without an error) when the caller isn't the
  // treasurer/creator or the trip/member is missing — don't treat that as success.
  return !error && data === true
}

export type EmergencyTakeoverPayload = {
  treasurer: string
  entry: EmergencyLogEntry
}

const lakadChannels = new Map<string, RealtimeChannel>()
const lakadStops = new Map<string, () => void>()

function retryDelay(attempt: number) {
  return Math.min(8000, 1000 * 2 ** attempt)
}

function isEmergencyTakeoverPayload(value: unknown): value is EmergencyTakeoverPayload {
  if (!value || typeof value !== "object") return false
  const row = value as Record<string, unknown>
  if (typeof row.treasurer !== "string" || !row.treasurer) return false
  const entry = row.entry
  if (!entry || typeof entry !== "object") return false
  const log = entry as Record<string, unknown>
  return (
    typeof log.id === "string" &&
    isEmergencyAction(log.action) &&
    typeof log.actorMemberId === "string" &&
    typeof log.actorName === "string" &&
    typeof log.details === "string" &&
    Number.isSafeInteger(log.ts)
  )
}

export function subscribeLakad(
  tripId: string,
  onChange: (trip: Trip) => void,
  onEmergency?: (payload: EmergencyTakeoverPayload) => void,
  onSubscribed?: () => void
) {
  const supabase = getSupabase()
  if (!supabase) return () => {}
  lakadStops.get(tripId)?.()

  let stopped = false
  let epoch = 0
  let attempt = 0
  let channel: RealtimeChannel | null = null
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let joinedToken = ""
  let inflightToken = ""

  const scheduleRetry = (token: string) => {
    if (stopped || retryTimer) return
    const delay = retryDelay(attempt)
    attempt += 1
    retryTimer = setTimeout(() => {
      retryTimer = null
      void join(token)
    }, delay)
  }

  const join = async (token: string) => {
    if (stopped || !token) return
    if ((token === joinedToken && channel) || token === inflightToken) return
    inflightToken = token
    if (retryTimer) {
      clearTimeout(retryTimer)
      retryTimer = null
    }
    try {
      await supabase.realtime.setAuth(token)
    } catch {
      if (inflightToken === token) inflightToken = ""
      scheduleRetry(token)
      return
    }
    if (stopped || inflightToken !== token) return

    const ticket = ++epoch
    const previous = channel
    channel = null
    joinedToken = ""
    if (previous && lakadChannels.get(tripId) === previous) lakadChannels.delete(tripId)
    if (previous) await supabase.removeChannel(previous).catch(() => {})
    if (stopped || ticket !== epoch) {
      if (inflightToken === token) inflightToken = ""
      return
    }

    const next = supabase
      .channel("lakad-" + tripId, { config: { broadcast: { self: false } } })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "lakads", filter: "id=eq." + tripId },
        (payload) => {
          const row = payload.new as { payload?: Trip } | null
          if (row?.payload) onChange(row.payload)
        }
      )
      .on("broadcast", { event: "emergency_takeover" }, (msg) => {
        if (isEmergencyTakeoverPayload(msg.payload)) onEmergency?.(msg.payload)
      })
    channel = next
    lakadChannels.set(tripId, next)
    next.subscribe((status) => {
      if (stopped || ticket !== epoch) return
      if (status === "SUBSCRIBED") {
        attempt = 0
        joinedToken = token
        if (inflightToken === token) inflightToken = ""
        onSubscribed?.()
        return
      }
      if (status !== "CHANNEL_ERROR" && status !== "TIMED_OUT" && status !== "CLOSED") return
      if (retryTimer) return
      joinedToken = ""
      if (inflightToken === token) inflightToken = ""
      if (channel === next) channel = null
      if (lakadChannels.get(tripId) === next) lakadChannels.delete(tripId)
      scheduleRetry(token)
      void supabase.removeChannel(next)
    })
  }

  const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
    if (stopped) return
    if (event !== "INITIAL_SESSION" && event !== "SIGNED_IN" && event !== "TOKEN_REFRESHED") return
    const token = session?.access_token
    if (!token) return
    setTimeout(() => {
      if (!stopped) void join(token)
    }, 0)
  })

  void (async () => {
    const { data } = await supabase.auth.getSession()
    if (stopped) return
    const token = data.session?.access_token
    if (token) void join(token)
  })()

  const stop = () => {
    if (stopped) return
    stopped = true
    epoch += 1
    inflightToken = ""
    joinedToken = ""
    if (retryTimer) clearTimeout(retryTimer)
    authListener.subscription.unsubscribe()
    const current = channel
    channel = null
    if (lakadStops.get(tripId) === stop) lakadStops.delete(tripId)
    if (current && lakadChannels.get(tripId) === current) {
      lakadChannels.delete(tripId)
      void supabase.removeChannel(current)
    }
  }
  lakadStops.set(tripId, stop)
  return stop
}

export async function broadcastEmergencyTakeover(tripId: string, payload: EmergencyTakeoverPayload) {
  if (typeof navigator !== "undefined" && !navigator.onLine) return
  const supabase = getSupabase()
  if (!supabase) return
  const live = lakadChannels.get(tripId)
  if (live) {
    await live.send({ type: "broadcast", event: "emergency_takeover", payload })
    return
  }
  const channel = supabase.channel("lakad-" + tripId)
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 2500)
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        clearTimeout(timer)
        resolve()
      }
    })
  })
  await channel.send({ type: "broadcast", event: "emergency_takeover", payload })
  void supabase.removeChannel(channel)
}

const userChannels = new Map<string, () => void>()

/** Live updates for every trip the signed-in user can read (RLS scopes the rows). */
export function subscribeLakadsForUser(
  onChange: (trip: Trip) => void,
  onSubscribed?: () => void,
  onStatus?: (live: boolean) => void
) {
  const supabase = getSupabase()
  if (!supabase) return () => {}
  userChannels.get("all")?.()

  let stopped = false
  let epoch = 0
  let attempt = 0
  let channel: RealtimeChannel | null = null
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let joinedToken = ""
  let inflightToken = ""

  const scheduleRetry = (token: string) => {
    if (stopped || retryTimer) return
    const delay = Math.min(8000, 1000 * 2 ** attempt)
    attempt += 1
    retryTimer = setTimeout(() => {
      retryTimer = null
      void join(token)
    }, delay)
  }

  const join = async (token: string) => {
    if (stopped || !token) return
    if ((token === joinedToken && channel) || token === inflightToken) return
    inflightToken = token
    if (retryTimer) {
      clearTimeout(retryTimer)
      retryTimer = null
    }
    try {
      await supabase.realtime.setAuth(token)
    } catch {
      if (inflightToken === token) inflightToken = ""
      onStatus?.(false)
      scheduleRetry(token)
      return
    }
    if (stopped || inflightToken !== token) return
    const ticket = ++epoch
    const previous = channel
    channel = null
    joinedToken = ""
    if (previous) await supabase.removeChannel(previous).catch(() => {})
    if (stopped || ticket !== epoch) {
      if (inflightToken === token) inflightToken = ""
      return
    }
    const next = supabase
      .channel("lakads-user-" + ticket)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "lakads" },
        (payload) => {
          const row = payload.new as { payload?: Trip } | null
          if (row?.payload) onChange(row.payload)
        }
      )
    channel = next
    next.subscribe((status) => {
      if (stopped || ticket !== epoch) return
      if (status === "SUBSCRIBED") {
        attempt = 0
        joinedToken = token
        if (inflightToken === token) inflightToken = ""
        onStatus?.(true)
        onSubscribed?.()
        return
      }
      if (status !== "CHANNEL_ERROR" && status !== "TIMED_OUT" && status !== "CLOSED") return
      if (retryTimer) return
      joinedToken = ""
      if (inflightToken === token) inflightToken = ""
      if (channel === next) channel = null
      onStatus?.(false)
      scheduleRetry(token)
      void supabase.removeChannel(next)
    })
  }

  const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
    if (stopped) return
    if (event !== "INITIAL_SESSION" && event !== "SIGNED_IN" && event !== "TOKEN_REFRESHED") return
    const token = session?.access_token
    if (!token) return
    setTimeout(() => {
      if (!stopped) void join(token)
    }, 0)
  })

  void (async () => {
    const { data } = await supabase.auth.getSession()
    if (stopped) return
    const token = data.session?.access_token
    if (token) void join(token)
  })()

  const stop = () => {
    if (stopped) return
    stopped = true
    epoch += 1
    inflightToken = ""
    joinedToken = ""
    if (retryTimer) clearTimeout(retryTimer)
    authListener.subscription.unsubscribe()
    const current = channel
    channel = null
    if (userChannels.get("all") === stop) userChannels.delete("all")
    onStatus?.(false)
    if (current) void supabase.removeChannel(current)
  }
  userChannels.set("all", stop)
  return stop
}

const PHOTO_BUCKET = "trip-photos"

function dataUrlParts(value: string) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/.exec(value)
  if (!match) return null
  return { contentType: match[1], base64: match[2] }
}

function randomId() {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)
}

async function uploadDataUrlBytes(dataUrl: string, tripId: string, unique: string): Promise<string | null> {
  if (typeof atob === "undefined" || typeof Blob === "undefined") return null
  const parts = dataUrlParts(dataUrl)
  if (!parts) return null
  const supabase = getSupabase()
  if (!supabase) return null
  try {
    const binary = atob(parts.base64)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index)
    const ext = parts.contentType.includes("png") ? "png" : parts.contentType.includes("webp") ? "webp" : "jpg"
    const safeTrip = tripId.replace(/[^a-zA-Z0-9_-]/g, "") || "trip"
    const path = safeTrip + "/" + unique + "." + ext
    const { error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(path, new Blob([bytes], { type: parts.contentType }), {
        contentType: parts.contentType,
        cacheControl: "31536000",
        upsert: false,
      })
    if (error) {
      console.warn("uploadDataUrlPhoto", error.message)
      return null
    }
    return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl
  } catch (error) {
    console.warn("uploadDataUrlPhoto", error)
    return null
  }
}

type UploadedAsset = { url: string; thumbUrl?: string }

async function uploadDataUrlAsset(dataUrl: string, tripId: string, thumbMax: number): Promise<UploadedAsset | null> {
  const unique = randomId()
  const url = await uploadDataUrlBytes(dataUrl, tripId, unique)
  if (!url) return null
  const thumbData = await shrinkDataUrl(dataUrl, thumbMax, PHOTO_THUMB_QUALITY)
  const thumbUrl = thumbData ? await uploadDataUrlBytes(thumbData, tripId, unique + "_thumb") : null
  return { url, ...(thumbUrl ? { thumbUrl } : {}) }
}

/** Move any inline base64 photos in a trip payload into Storage (plus thumbnails) before syncing the trip row. */
export async function uploadTripPhotos(trip: Trip): Promise<{ trip: Trip; changed: boolean }> {
  if (!isSupabaseConfigured()) return { trip, changed: false }
  if (typeof navigator !== "undefined" && !navigator.onLine) return { trip, changed: false }
  await ensureAnonymousSession()
  const cache = new Map<string, UploadedAsset | null>()
  const newThumbs: Record<string, string> = {}
  let changed = false

  const convert = async (value: string, thumbMax: number): Promise<UploadedAsset | null> => {
    const key = value + "#" + thumbMax
    if (!cache.has(key)) cache.set(key, await uploadDataUrlAsset(value, trip.id, thumbMax))
    const result = cache.get(key)
    if (!result) return null
    if (result.url !== value) changed = true
    if (result.thumbUrl) newThumbs[result.url] = result.thumbUrl
    return result
  }

  const expenses = await Promise.all(
    trip.expenses.map(async (expense) => {
      let photos = expense.photos
      if (expense.photos?.length) {
        photos = await Promise.all(
          expense.photos.map(async (photo) => {
            if (!photo.url.startsWith("data:image/")) {
              if (photo.thumbUrl?.startsWith("https://")) newThumbs[photo.url] = photo.thumbUrl
              return photo
            }
            const uploaded = await convert(photo.url, PHOTO_THUMB_MAX)
            if (!uploaded) return photo
            return {
              ...photo,
              url: uploaded.url,
              ...(uploaded.thumbUrl ? { thumbUrl: uploaded.thumbUrl } : photo.thumbUrl ? { thumbUrl: photo.thumbUrl } : {}),
            }
          })
        )
      }
      let photoUrl = expense.photoUrl
      if (typeof photoUrl === "string" && photoUrl.startsWith("data:image/")) {
        const uploaded = await convert(photoUrl, PHOTO_THUMB_MAX)
        if (uploaded) {
          photoUrl = uploaded.url
          if (!photos?.length) {
            const type = expense.photoType === "receipt" ? ("receipt" as const) : ("memory" as const)
            photos = [
              {
                id: "legacy",
                url: uploaded.url,
                ...(uploaded.thumbUrl ? { thumbUrl: uploaded.thumbUrl } : {}),
                type,
              },
            ]
          }
        }
      }
      const selected = photos?.length
        ? photos.find((photo) => photo.id === expense.photoThumbId) || photos[0]
        : undefined
      const nextPhotoUrl = selected ? selected.url : photoUrl
      const nextPhotoType = selected ? selected.type : expense.photoType
      const photosChanged = photos
        ? photos.some((photo, index) => photo !== expense.photos?.[index])
        : photos !== expense.photos
      if (!photosChanged && nextPhotoUrl === expense.photoUrl && nextPhotoType === expense.photoType) return expense
      return {
        ...expense,
        ...(nextPhotoUrl !== undefined ? { photoUrl: nextPhotoUrl } : {}),
        ...(nextPhotoType !== undefined ? { photoType: nextPhotoType } : {}),
        ...(photos !== undefined ? { photos } : {}),
        ...(photos?.length ? { photoThumbId: selected?.id || photos[0]?.id } : {}),
      }
    })
  )
  let next = trip
  if (expenses.some((expense, index) => expense !== trip.expenses[index])) {
    next = { ...next, expenses }
  }
  if (typeof trip.coverPhotoUrl === "string" && trip.coverPhotoUrl.startsWith("data:image/")) {
    const uploaded = await convert(trip.coverPhotoUrl, WRAPPED_THUMB_MAX)
    if (uploaded) next = { ...next, coverPhotoUrl: uploaded.url }
  }
  if (trip.wrappedPhotos?.length) {
    const wrapped = await Promise.all(
      trip.wrappedPhotos.map(async (url) => {
        if (!url.startsWith("data:image/")) {
          if (trip.photoThumbs?.[url]) newThumbs[url] = trip.photoThumbs[url]
          return url
        }
        const uploaded = await convert(url, WRAPPED_THUMB_MAX)
        return uploaded?.url || url
      })
    )
    if (wrapped.some((url, index) => url !== trip.wrappedPhotos?.[index])) {
      next = { ...next, wrappedPhotos: wrapped }
    }
  }
  const photoThumbs: Record<string, string> = {}
  let thumbsChanged = false
  for (const [url, thumb] of Object.entries(trip.photoThumbs || {})) {
    if (url.startsWith("https://") && thumb.startsWith("https://")) photoThumbs[url] = thumb
    else thumbsChanged = true
  }
  for (const [url, thumb] of Object.entries(newThumbs)) {
    if (photoThumbs[url] === thumb) continue
    photoThumbs[url] = thumb
    thumbsChanged = true
  }
  if (thumbsChanged) {
    next = { ...next, photoThumbs }
    changed = true
  }
  return { trip: next, changed }
}
