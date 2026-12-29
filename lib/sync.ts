"use client"

import { useEffect } from "react"

import { toast } from "@/components/ui/toast"
import { peso, totalOf } from "@/lib/calc"
import { flushTripWith } from "@/lib/flush-trip"
import { t } from "@/lib/i18n"
import { isSeedTripId } from "@/lib/merge-trip"
import {
  claimSeatRemote,
  ensureAnonymousSession,
  ensureAnonymousSessionResult,
  fetchMyRemoteLakadsResult,
  fetchRemoteTrip,
  isSupabaseConfigured,
  subscribeLakad,
  subscribeLakadsForUser,
  uploadTripPhotos,
  upsertRemoteTrip,
  type EmergencyTakeoverPayload,
} from "@/lib/supabase"
import { isNetworkFailureReason } from "@/lib/sync-failure"
import { incomingExpenseNotices } from "@/lib/sync-notify"
import { setSyncStatus, useSyncStatus } from "@/lib/sync-status"
import { useBarkadaStore } from "@/lib/store"
import { appendEmergencyLog, emergencyLogOf, memberName, resolveViewerSeat, type Trip } from "@/lib/types"

const POLL_MS = 5000
const RETRY_MAX_MS = 30000
const RETRY_BASE_MS = 1000

let flushing = false
let queued = false
let queuedForce = false
let retryTimer: ReturnType<typeof setTimeout> | null = null
let retryAttempt = 0
let lastError = ""
let lastFailureToastAt = 0
let lastFailureReason = ""
let offlineNoticeShown = false
let networkBackoffStep = 0
let networkRetryAt = 0

function liveTrip(id: string) {
  return useBarkadaStore.getState().state.lakads.find((item) => item.id === id)
}

function dirtyIds() {
  return useBarkadaStore.getState().state.dirtyIds.filter((id) => !isSeedTripId(id))
}

function isOffline() {
  return typeof navigator !== "undefined" && navigator.onLine === false
}

function notifyRemoteExpenses(prev: Trip | undefined, remote: Trip) {
  const state = useBarkadaStore.getState().state
  const as = resolveViewerSeat(state, remote)
  const { lang } = state
  for (const notice of incomingExpenseNotices(prev, remote, as)) {
    if (notice.kind === "pendingEdit") {
      const edit = notice.expense.pendingEdit
      if (!edit) continue
      toast.add({
        title: t(lang, "pendingEditToast")
          .replace("{name}", memberName(remote, edit.editedBy))
          .replace("{title}", notice.expense.title),
        timeout: 3200,
      })
      continue
    }
    const expense = notice.expense
    const key = expense.status === "pending" ? "pendingToast" : "approvedToast"
    toast.add({
      title: t(lang, key)
        .replace("{name}", memberName(remote, expense.addedBy))
        .replace("{title}", expense.title)
        .replace("{amount}", peso(totalOf(expense))),
      timeout: 3200,
    })
  }
}

function applyIncoming(remote: Trip, clearDirty: boolean) {
  const prev = liveTrip(remote.id)
  useBarkadaStore.getState().applyRemoteTrip(remote, clearDirty)
  notifyRemoteExpenses(prev, remote)
}

function applyEmergencyBroadcast(tripId: string, payload: EmergencyTakeoverPayload) {
  const prev = liveTrip(tripId)
  if (!prev) return
  if (prev.treasurer === payload.treasurer && emergencyLogOf(prev).some((row) => row.id === payload.entry.id)) return
  const cancelledPass =
    prev.crownPass?.status === "pending"
      ? {
          ...prev.crownPass,
          status: "cancelled" as const,
          decidedAt: payload.entry.ts,
          decidedBy: payload.treasurer,
        }
      : prev.crownPass
  applyIncoming(
    appendEmergencyLog(
      {
        ...prev,
        treasurer: payload.treasurer,
        ...(cancelledPass ? { crownPass: cancelledPass } : {}),
      },
      payload.entry
    ),
    false
  )
}

function resetSyncHealth() {
  lastFailureToastAt = 0
  lastFailureReason = ""
  offlineNoticeShown = false
  networkBackoffStep = 0
  networkRetryAt = 0
  lastError = ""
}

function toastSyncFailure(reason: string, seatHint = true) {
  lastError = reason
  if (isNetworkFailureReason(reason)) {
    networkRetryAt = Date.now() + Math.min(30_000, 2_000 * 2 ** networkBackoffStep)
    networkBackoffStep = Math.min(4, networkBackoffStep + 1)
    setSyncStatus({ phase: "offline", pending: dirtyIds().length, error: reason })
    // Show one calm offline notice per episode; changes stay local and retry.
    if (offlineNoticeShown) return
    offlineNoticeShown = true
    toast.add({
      title: t(useBarkadaStore.getState().state.lang, "syncOffline"),
      timeout: 5000,
    })
    return
  }
  setSyncStatus({ phase: "error", pending: dirtyIds().length, error: reason })
  const now = Date.now()
  // Automatic retries can fail repeatedly while offline; don't spam the user.
  if (reason === lastFailureReason && now - lastFailureToastAt < 20_000) return
  lastFailureToastAt = now
  lastFailureReason = reason
  console.warn("sync failed", reason)
  toast.add({
    title: t(useBarkadaStore.getState().state.lang, seatHint ? "syncFailedSeat" : "syncFailed"),
    timeout: 4200,
  })
}

function clearRetryTimer() {
  if (retryTimer === null) return
  clearTimeout(retryTimer)
  retryTimer = null
}

function scheduleRetry() {
  if (retryTimer !== null) return
  const base = Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** Math.min(retryAttempt, 5))
  const delay = Math.round(base * (0.8 + Math.random() * 0.4))
  retryAttempt += 1
  retryTimer = setTimeout(() => {
    retryTimer = null
    void flushDirtyTrips()
  }, delay)
}

function pause(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}

function flushIfDirty(force = false) {
  if (!force && networkRetryAt && Date.now() < networkRetryAt) return
  if (force) networkRetryAt = 0
  if (dirtyIds().length) void flushDirtyTrips(force)
}

async function reclaimSeat(id: string) {
  const state = useBarkadaStore.getState().state
  const uid = state.authUid || (await ensureAnonymousSession())
  if (!uid) return false
  const trip = liveTrip(id)
  if (!trip) return false
  const viewer = trip.members.find((member) => member.id === state.as)
  const member =
    viewer && viewer.claimedByUid === uid && !viewer.leftAt
      ? viewer
      : trip.members.find((item) => item.claimedByUid === uid && !item.leftAt)
  if (!member) return false
  const result = await claimSeatRemote({
    tripId: id,
    memberId: member.id,
    name: member.name,
    gcash: member.gcash,
  })
  if (!result.ok || !result.trip) return false
  applyIncoming(result.trip, false)
  return true
}

async function flushTrip(id: string) {
  const before = liveTrip(id)
  if (before) {
    try {
      const prepared = await uploadTripPhotos(before)
      if (prepared.changed) useBarkadaStore.getState().applyPreparedTrip(prepared.trip)
    } catch (error) {
      console.warn("uploadTripPhotos", error)
    }
  }
  await flushTripWith(id, {
    liveTrip,
    fetchRemote: fetchRemoteTrip,
    upsert: upsertRemoteTrip,
    applyWritten: (trip, clearDirty) => {
      const store = useBarkadaStore.getState()
      const before = store.state.lakads.find((item) => item.id === id)
      const wasQueued =
        !!before?.crownPass &&
        before.crownPass.status === "pending" &&
        store.state.dirtyIds.includes(id)
      store.applyRemoteTrip(trip, clearDirty)
      const after = useBarkadaStore.getState().state
      const sent = after.lakads.find((item) => item.id === id)
      if (
        wasQueued &&
        sent?.crownPass?.status === "pending" &&
        !after.dirtyIds.includes(id)
      ) {
        toast.add({
          title: t(after.lang, "crownRequestSentToast").replace(
            "{name}",
            memberName(sent, sent.crownPass.toMemberId)
          ),
          timeout: 3200,
        })
      }
      resetSyncHealth()
    },
    takenCodes: () => useBarkadaStore.getState().state.lakads.map((item) => item.joinCode),
    onJoinCodeRenamed: (id, joinCode) => useBarkadaStore.getState().setJoinCode(id, joinCode),
    onFailure: toastSyncFailure,
    isKnown: (id) => !!useBarkadaStore.getState().state.syncBase[id],
    onMissing: (id) => useBarkadaStore.getState().forgetInaccessibleTrip(id),
    getBase: (tripId) => useBarkadaStore.getState().state.syncBase[tripId],
    sleep: pause,
    reclaimSeat: (trip) => reclaimSeat(trip.id),
  })
}

async function flushOnce(force = false) {
  if (!isSupabaseConfigured()) {
    setSyncStatus({ phase: "idle", pending: 0, error: "" })
    return
  }
  if (isOffline()) {
    setSyncStatus({ phase: "offline", pending: dirtyIds().length })
    return
  }
  if (!force && networkRetryAt && Date.now() < networkRetryAt) return
  if (force) networkRetryAt = 0
  const session = await ensureAnonymousSessionResult()
  const uid = session.uid
  const store = useBarkadaStore.getState()
  if (uid && store.state.authUid !== uid) store.setAuthUid(uid)
  if (!uid) {
    console.warn("flushDirtyTrips: no auth session", session.error)
    lastError = session.error || "no session"
    setSyncStatus({ phase: "error", pending: dirtyIds().length, error: lastError })
    toastSyncFailure(session.error || "no session", false)
    return
  }
  const dirty = dirtyIds()
  if (!dirty.length) {
    lastError = ""
    setSyncStatus({ phase: "synced", pending: 0, error: "" })
    return
  }
  setSyncStatus({ phase: "syncing", pending: dirty.length })
  for (const id of dirty) {
    await flushTrip(id)
    setSyncStatus({ phase: "syncing", pending: dirtyIds().length, error: lastError })
  }
  const remaining = dirtyIds()
  if (remaining.length) {
    setSyncStatus({
      phase: isNetworkFailureReason(lastError) ? "offline" : "error",
      pending: remaining.length,
      error: lastError || "sync failed",
    })
  } else {
    lastError = ""
    setSyncStatus({ phase: "synced", pending: 0, error: "" })
  }
}

export async function flushDirtyTrips(force = false) {
  clearRetryTimer()
  if (flushing) {
    queued = true
    queuedForce = queuedForce || force
    return
  }
  flushing = true
  try {
    do {
      queued = false
      const runForce = force || queuedForce
      queuedForce = false
      try {
        await flushOnce(runForce)
      } catch (error) {
        console.warn("flushDirtyTrips", error)
        lastError = error instanceof Error ? error.message : "sync error"
        setSyncStatus({ phase: "error", pending: dirtyIds().length, error: lastError })
      }
    } while (queued)
  } finally {
    flushing = false
    if (dirtyIds().length) scheduleRetry()
    else retryAttempt = 0
    if (queued) void flushDirtyTrips(queuedForce)
  }
}

function localNonSeedIds() {
  return useBarkadaStore
    .getState()
    .state.lakads.map((trip) => trip.id)
    .filter((id) => !isSeedTripId(id))
}

async function pullKnownTrip(id: string, cancelled: () => boolean) {
  // Only trips that were already synced before this pull started can be
  // treated as deleted/reclaimed when the read comes back missing. A brand-new
  // trip can finish its first insert while this read is in flight; otherwise
  // the race below would forget the trip that just became known.
  const knownBefore = !!useBarkadaStore.getState().state.syncBase[id]
  const remote = await fetchRemoteTrip(id)
  if (cancelled()) return
  if (remote.status === "ok") {
    applyIncoming(remote.payload, false)
    return
  }
  // A previously synced trip that can no longer be read was deleted or the
  // viewer lost access (e.g. their seat was reclaimed on another phone), and
  // RLS also blocks Realtime updates for them — drop the stale local copy.
  if (remote.status === "missing" && knownBefore) {
    useBarkadaStore.getState().forgetInaccessibleTrip(id)
  }
}

async function pullHomeTrips(cancelled: () => boolean) {
  const listed = await fetchMyRemoteLakadsResult()
  if (cancelled()) return
  const seen = new Set<string>()
  if (listed.ok) {
    for (const trip of listed.trips) {
      if (isSeedTripId(trip.id)) continue
      seen.add(trip.id)
      applyIncoming(trip, false)
    }
  }
  for (const id of localNonSeedIds()) {
    if (seen.has(id)) continue
    await pullKnownTrip(id, cancelled)
    if (cancelled()) return
  }
}

export function useSyncEngine() {
  const dirtyKey = useBarkadaStore((store) => store.state.dirtyIds.join(","))
  const activeId = useBarkadaStore((store) => store.state.activeId)
  const authUid = useBarkadaStore((store) => store.state.authUid)
  const showTestTools = useBarkadaStore((store) => store.state.showTestTools)

  useEffect(() => {
    setSyncStatus({
      phase: isOffline() ? "offline" : "idle",
      pending: dirtyIds().length,
      realtime: useSyncStatus.getState().realtime,
    })
    let cancelled = false
    void (async () => {
      const uid = await ensureAnonymousSession()
      if (!cancelled && uid) useBarkadaStore.getState().setAuthUid(uid)
      if (!cancelled && !uid && isSupabaseConfigured()) scheduleRetry()
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    void flushDirtyTrips()
  }, [dirtyKey, authUid])

  useEffect(() => {
    const onOnline = () => {
      setSyncStatus({ phase: "syncing", pending: dirtyIds().length })
      void flushDirtyTrips(true)
    }
    const onOffline = () => {
      setSyncStatus({ phase: "offline", pending: dirtyIds().length })
    }
    const onWake = () => {
      flushIfDirty(true)
    }
    const onVisibility = () => {
      if (document.visibilityState === "visible") flushIfDirty(true)
    }
    window.addEventListener("online", onOnline)
    window.addEventListener("offline", onOffline)
    window.addEventListener("focus", onWake)
    window.addEventListener("pageshow", onWake)
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      window.removeEventListener("online", onOnline)
      window.removeEventListener("offline", onOffline)
      window.removeEventListener("focus", onWake)
      window.removeEventListener("pageshow", onWake)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured() || showTestTools) return
    if (activeId && isSeedTripId(activeId)) return
    let cancelled = false
    let sawRealtime = false
    let pulling = false
    let pullAgain = false
    const isCancelled = () => cancelled

    const pull = async () => {
      if (cancelled) return
      if (pulling) {
        pullAgain = true
        return
      }
      pulling = true
      try {
        do {
          pullAgain = false
          if (activeId) await pullKnownTrip(activeId, isCancelled)
          else await pullHomeTrips(isCancelled)
        } while (pullAgain && !cancelled)
      } finally {
        pulling = false
      }
    }

    const onRealtime = (remote: Trip) => {
      if (cancelled || isSeedTripId(remote.id)) return
      sawRealtime = true
      applyIncoming(remote, false)
    }

    const unsub = activeId
      ? subscribeLakad(
          activeId,
          onRealtime,
          (payload) => {
            if (cancelled) return
            applyEmergencyBroadcast(activeId, payload)
          },
          () => {
            if (cancelled) return
            setSyncStatus({ realtime: true })
            flushIfDirty(true)
            void pull()
          }
        )
      : subscribeLakadsForUser(
          onRealtime,
          () => {
            if (!cancelled) {
              flushIfDirty(true)
              void pull()
            }
          },
          (live) => {
            if (!cancelled) setSyncStatus({ realtime: live })
          }
        )

    void (async () => {
      if (activeId) {
        const remote = await fetchRemoteTrip(activeId)
        if (cancelled || sawRealtime || remote.status !== "ok") return
        applyIncoming(remote.payload, false)
        return
      }
      await pull()
    })()

    let pollTimer: ReturnType<typeof setInterval> | null = null
    const stopPoll = () => {
      if (pollTimer === null) return
      clearInterval(pollTimer)
      pollTimer = null
    }
    const startPoll = () => {
      if (pollTimer !== null || document.visibilityState !== "visible") return
      pollTimer = setInterval(() => {
        // A failed/deferred flush must not wait for the next local edit:
        // retry dirty trips on every tick while the app is visible.
        flushIfDirty()
        if (pulling) return
        void pull()
      }, POLL_MS)
    }
    let wakeTimer: ReturnType<typeof setTimeout> | null = null
    const onWake = () => {
      if (wakeTimer !== null) return
      wakeTimer = setTimeout(() => {
        wakeTimer = null
      }, 1000)
      flushIfDirty(true)
      void pull()
      startPoll()
    }
    const onVisibility = () => {
      if (document.visibilityState !== "visible") {
        stopPoll()
        return
      }
      onWake()
    }
    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("focus", onWake)
    window.addEventListener("pageshow", onWake)
    window.addEventListener("online", onWake)
    startPoll()

    return () => {
      cancelled = true
      setSyncStatus({ realtime: false })
      unsub()
      stopPoll()
      if (wakeTimer !== null) clearTimeout(wakeTimer)
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("focus", onWake)
      window.removeEventListener("pageshow", onWake)
      window.removeEventListener("online", onWake)
    }
  }, [activeId, showTestTools])
}
