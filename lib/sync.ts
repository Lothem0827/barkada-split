"use client"

import { useEffect } from "react"

import { toast } from "@/components/ui/toast"
import { peso, totalOf } from "@/lib/calc"
import { flushTripWith } from "@/lib/flush-trip"
import { t } from "@/lib/i18n"
import { isSeedTripId } from "@/lib/merge-trip"
import {
  ensureAnonymousSession,
  fetchMyRemoteLakadsResult,
  fetchRemoteTrip,
  isSupabaseConfigured,
  subscribeLakad,
  upsertRemoteTrip,
  type EmergencyTakeoverPayload,
} from "@/lib/supabase"
import { incomingExpenseNotices } from "@/lib/sync-notify"
import { useBarkadaStore } from "@/lib/store"
import { appendEmergencyLog, emergencyLogOf, memberName, resolveViewerSeat, type Trip } from "@/lib/types"

const POLL_MS = 8000

let flushing = false
let queued = false

function liveTrip(id: string) {
  return useBarkadaStore.getState().state.lakads.find((item) => item.id === id)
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
  applyIncoming(appendEmergencyLog({ ...prev, treasurer: payload.treasurer }, payload.entry), false)
}

let lastFailureToastAt = 0
let lastFailureReason = ""

function toastSyncFailure(reason: string) {
  const now = Date.now()
  // Automatic retries can fail repeatedly while offline; don't spam the user.
  if (reason === lastFailureReason && now - lastFailureToastAt < 20_000) return
  lastFailureToastAt = now
  lastFailureReason = reason
  toast.add({
    title: t(useBarkadaStore.getState().state.lang, "syncFailedSeat").replace("{reason}", reason),
    timeout: 4200,
  })
}

function flushIfDirty() {
  const dirty = useBarkadaStore
    .getState()
    .state.dirtyIds.filter((id) => !isSeedTripId(id))
  if (dirty.length) void flushDirtyTrips()
}

async function flushTrip(id: string) {
  await flushTripWith(id, {
    liveTrip,
    fetchRemote: fetchRemoteTrip,
    upsert: upsertRemoteTrip,
    applyWritten: (trip, clearDirty) => useBarkadaStore.getState().applyRemoteTrip(trip, clearDirty),
    takenCodes: () => useBarkadaStore.getState().state.lakads.map((item) => item.joinCode),
    onFailure: toastSyncFailure,
  })
}

async function flushOnce() {
  if (!isSupabaseConfigured() || (typeof navigator !== "undefined" && !navigator.onLine)) return
  const uid = await ensureAnonymousSession()
  const store = useBarkadaStore.getState()
  if (uid && store.state.authUid !== uid) store.setAuthUid(uid)
  if (!uid) {
    console.warn("flushDirtyTrips: no auth session")
    toast.add({
      title: t(store.state.lang, "syncFailed").replace("{reason}", "no session"),
      timeout: 4200,
    })
    return
  }
  const dirty = useBarkadaStore
    .getState()
    .state.dirtyIds.filter((id) => !isSeedTripId(id))
  for (const id of dirty) {
    await flushTrip(id)
  }
}

export async function flushDirtyTrips() {
  if (flushing) {
    queued = true
    return
  }
  flushing = true
  try {
    do {
      queued = false
      await flushOnce()
    } while (queued)
  } finally {
    flushing = false
    if (queued) void flushDirtyTrips()
  }
}

function localNonSeedIds() {
  return useBarkadaStore
    .getState()
    .state.lakads.map((trip) => trip.id)
    .filter((id) => !isSeedTripId(id))
}

async function pullKnownTrip(id: string, cancelled: () => boolean) {
  const remote = await fetchRemoteTrip(id)
  if (cancelled()) return
  if (remote.status === "ok") applyIncoming(remote.payload, false)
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
    let cancelled = false
    void (async () => {
      const uid = await ensureAnonymousSession()
      if (!cancelled && uid) useBarkadaStore.getState().setAuthUid(uid)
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
      void flushDirtyTrips()
    }
    window.addEventListener("online", onOnline)
    return () => window.removeEventListener("online", onOnline)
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

    const unsub = activeId
      ? subscribeLakad(
          activeId,
          (remote) => {
            if (cancelled) return
            sawRealtime = true
            applyIncoming(remote, false)
          },
          (payload) => {
            if (cancelled) return
            applyEmergencyBroadcast(activeId, payload)
          },
          () => {
            if (cancelled) return
            flushIfDirty()
            void pull()
          }
        )
      : () => {}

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
      flushIfDirty()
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
