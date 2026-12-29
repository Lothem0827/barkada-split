import { makeJoinCode } from "@/lib/join-code"
import { flushPayload, shouldClearDirty } from "@/lib/merge-trip"
import type { RemoteTripFetch } from "@/lib/supabase"
import { isSeedRoster, type Trip, type TripBaseline } from "@/lib/types"

export const FLUSH_ATTEMPTS = 8

export type FlushUpsertResult = {
  ok: boolean
  message: string
  taken: boolean
  stale: boolean
  trip?: Trip
}

export type FlushTripDeps = {
  liveTrip: (id: string) => Trip | undefined
  fetchRemote: (id: string) => Promise<RemoteTripFetch>
  upsert: (trip: Trip, cas: string | null | false) => Promise<FlushUpsertResult>
  applyWritten: (trip: Trip, clearDirty: boolean) => void
  takenCodes: () => string[]
  onFailure: (reason: string) => void
  /** Persist a server-resolved join code collision locally before retrying the write. */
  onJoinCodeRenamed?: (id: string, joinCode: string) => void
  /** True when this trip was previously synced (so a missing remote means lost access/deleted). */
  isKnown?: (id: string) => boolean
  /** Called when a previously synced trip is no longer readable (RLS revoked or deleted). */
  onMissing?: (id: string) => void
  getBase?: (id: string) => TripBaseline | undefined
  sleep?: (ms: number) => Promise<void>
  /**
   * Called once when a write collides (e.g. the seat claim never reached the
   * server). Return true if the seat was confirmed so the write can be retried.
   */
  reclaimSeat?: (trip: Trip) => Promise<boolean>
}

function pause(sleep: ((ms: number) => Promise<void>) | undefined, ms: number) {
  return sleep ? sleep(ms) : Promise.resolve()
}

export async function flushTripWith(id: string, deps: FlushTripDeps) {
  let lastReason = ""
  let triedReclaim = false
  for (let attempt = 0; attempt < FLUSH_ATTEMPTS; attempt++) {
    const trip = deps.liveTrip(id)
    if (!trip || isSeedRoster([trip])) return
    const remote = await deps.fetchRemote(id)
    if (remote.status === "missing" && deps.isKnown?.(id)) {
      deps.onMissing?.(id)
      return
    }
    if (remote.status === "error") {
      // Network/auth hiccup: stop burning attempts immediately. The dirty flag
      // stays set and the sync engine retries on a backed-off schedule.
      lastReason = remote.message || "query error"
      break
    }
    const latest = deps.liveTrip(id)
    const remotePayload = remote.status === "ok" ? remote.payload : null
    const next = flushPayload(latest, remotePayload, deps.getBase?.(id) ?? null)
    if (!next) return
    const cas =
      remote.status === "ok" ? (attempt >= FLUSH_ATTEMPTS - 1 ? false : remote.updatedAtIso || false) : null
    let result = await deps.upsert(next, cas)
    if (!result.ok && result.taken) {
      const tried = deps.takenCodes().concat(next.joinCode)
      for (let tries = 0; tries < 6 && !result.ok && result.taken; tries++) {
        const code = makeJoinCode(next.name, tried)
        tried.push(code)
        const renamed = { ...next, joinCode: code }
        deps.onJoinCodeRenamed?.(id, code)
        const retried = await deps.upsert(renamed, cas)
        result = retried.ok ? { ...retried, trip: retried.trip ?? renamed } : retried
      }
    }
    if (result.stale) {
      lastReason = result.message || "stale"
      if (deps.reclaimSeat && !triedReclaim) {
        triedReclaim = true
        if (await deps.reclaimSeat(next)) continue
        // Reclaim failed (seat locked/taken or still offline): don't hammer the
        // same conflict. The dirty flag stays set and sync retries later.
        break
      }
      if (attempt < FLUSH_ATTEMPTS - 1) await pause(deps.sleep, Math.min(600, 150 * (attempt + 1)))
      continue
    }
    if (result.ok) {
      const written = result.trip ?? next
      const local = deps.liveTrip(id)
      const clear = shouldClearDirty(local, written)
      deps.applyWritten(written, clear)
      if (!clear) {
        await pause(deps.sleep, 100)
        continue
      }
      return
    }
    deps.onFailure(result.message)
    return
  }
  deps.onFailure(lastReason || "stale")
}
