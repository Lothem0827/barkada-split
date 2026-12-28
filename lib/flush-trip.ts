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
  getBase?: (id: string) => TripBaseline | undefined
  sleep?: (ms: number) => Promise<void>
}

function pause(sleep: ((ms: number) => Promise<void>) | undefined, ms: number) {
  return sleep ? sleep(ms) : Promise.resolve()
}

export async function flushTripWith(id: string, deps: FlushTripDeps) {
  let lastReason = ""
  for (let attempt = 0; attempt < FLUSH_ATTEMPTS; attempt++) {
    const trip = deps.liveTrip(id)
    if (!trip || isSeedRoster([trip])) return
    const remote = await deps.fetchRemote(id)
    if (remote.status === "error") {
      // Leave the trip dirty and let the sync engine schedule a backed-off retry.
      deps.onFailure(remote.message || "query error")
      return
    }
    const latest = deps.liveTrip(id)
    const remotePayload = remote.status === "ok" ? remote.payload : null
    const next = flushPayload(latest, remotePayload, deps.getBase?.(id) ?? null)
    if (!next) return
    const cas =
      remote.status === "ok" ? (attempt >= FLUSH_ATTEMPTS - 1 ? false : remote.updatedAtIso || false) : null
    let result = await deps.upsert(next, cas)
    if (!result.ok && result.taken) {
      const taken = deps.takenCodes().concat(next.joinCode)
      const renamed = { ...next, joinCode: makeJoinCode(next.name, taken) }
      result = await deps.upsert(renamed, cas)
    }
    if (result.stale) {
      lastReason = result.message || "stale"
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
