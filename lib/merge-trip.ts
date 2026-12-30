import { mergeActivityLog } from "@/lib/activity"
import { applyMemberAliasesToTrip, mergeMemberAliasMaps } from "@/lib/member-restore"
import {
  activityLogOf,
  emergencyLogOf,
  higherNudgeStatus,
  NUDGE_COOLDOWN_MS,
  SULK_START_DEFAULT_DAYS,
  nudgeCooldownForTrip,
  sulkStartForTrip,
  SEED_TRIP_IDS,
  type CrownPass,
  type EmergencyLogEntry,
  type Member,
  type Nudge,
  type SeatRequest,
  type Trip,
  type TripBaseline,
} from "@/lib/types"

export function isSeedTripId(id: string) {
  return (SEED_TRIP_IDS as readonly string[]).includes(id)
}

function stamp(row: {
  ts?: number
  edits?: { ts?: number }[]
  pendingEdit?: { ts?: number } | null
  rejectedEdit?: { ts?: number; dismissedAt?: number } | null
}) {
  let value = row.ts || 0
  for (const edit of row.edits || []) {
    if ((edit.ts || 0) > value) value = edit.ts || 0
  }
  const proposed = row.pendingEdit?.ts || 0
  if (proposed > value) value = proposed
  const rejected = Math.max(row.rejectedEdit?.ts || 0, row.rejectedEdit?.dismissedAt || 0)
  if (rejected > value) value = rejected
  return value
}

function later<T extends { id: string; ts?: number; edits?: { ts?: number }[] }>(a: T, b: T) {
  return stamp(b) > stamp(a) ? b : a
}

function unionById<T extends { id: string; ts?: number; edits?: { ts?: number }[] }>(
  local: T[],
  remote: T[],
  preferLocalTie = false
) {
  const map = new Map<string, T>()
  remote.forEach((row) => map.set(row.id, row))
  local.forEach((row) => {
    const existing = map.get(row.id)
    if (!existing) {
      map.set(row.id, row)
      return
    }
    const localStamp = stamp(row)
    const remoteStamp = stamp(existing)
    map.set(row.id, localStamp > remoteStamp || (preferLocalTie && localStamp === remoteStamp) ? row : existing)
  })
  return Array.from(map.values())
}

function mergePhotoThumbs(local?: Record<string, string>, remote?: Record<string, string>) {
  if (!local && !remote) return undefined
  const merged: Record<string, string> = {}
  for (const [full, thumb] of Object.entries(remote || {})) {
    if (full.startsWith("https://") && thumb.startsWith("https://")) merged[full] = thumb
  }
  for (const [full, thumb] of Object.entries(local || {})) {
    if (full.startsWith("https://") && thumb.startsWith("https://")) merged[full] = thumb
  }
  return Object.keys(merged).length ? merged : undefined
}

function unionIds(left?: string[], right?: string[]) {
  return Array.from(new Set([...(left || []), ...(right || [])]))
}

function dropGone<T extends { id: string }>(rows: T[], gone: string[]) {
  if (!gone.length) return rows
  const hide = new Set(gone)
  return rows.filter((row) => !hide.has(row.id))
}

function mergeEmergencyLog(local: EmergencyLogEntry[], remote: EmergencyLogEntry[]) {
  const map = new Map<string, EmergencyLogEntry>()
  for (const row of [...remote, ...local]) {
    const existing = map.get(row.id)
    if (!existing) {
      map.set(row.id, row)
      continue
    }
    const newer = later(existing, row)
    const memberId = existing.memberId || row.memberId
    const treasurerId = existing.treasurerId || row.treasurerId
    map.set(row.id, {
      ...newer,
      ...(existing.ack || row.ack ? { ack: true as const } : {}),
      ...(memberId ? { memberId } : {}),
      ...(treasurerId ? { treasurerId } : {}),
    })
  }
  return Array.from(map.values())
}

function lockResetMemberId(entry: EmergencyLogEntry, members: Trip["members"]) {
  if (entry.memberId) return entry.memberId
  const match = /^Reset device lock for (.+)$/i.exec(entry.details.trim())
  if (!match) return ""
  const name = match[1].trim().toLowerCase()
  return members.find((member) => member.name.trim().toLowerCase() === name)?.id || ""
}

/** Resolve the treasurer from the newest crown pass / takeover, even when local edits are dirty. */
function mergeTreasurer(
  local: Trip,
  remote: Trip,
  members: Trip["members"],
  mergedLog: EmergencyLogEntry[],
  dirty: boolean,
  crownPass?: CrownPass
) {
  const localIds = new Set(emergencyLogOf(local).map((row) => row.id))
  const remoteIds = new Set(emergencyLogOf(remote).map((row) => row.id))
  let latest: EmergencyLogEntry | null = null
  for (const entry of mergedLog) {
    if (entry.action !== "crown_passed" && entry.action !== "treasurer_takeover") continue
    if (!latest || entry.ts > latest.ts) latest = entry
  }
  const approvedTarget =
    crownPass?.status === "approved" && members.some((member) => member.id === crownPass.toMemberId)
      ? crownPass.toMemberId
      : ""
  const approvedTs = crownPass ? (crownPass.decidedAt ?? crownPass.ts) : 0
  if (!latest) return approvedTarget || (dirty ? local : remote).treasurer
  if (approvedTarget && approvedTs >= latest.ts) return approvedTarget
  if (latest.treasurerId && members.some((member) => member.id === latest.treasurerId)) {
    return latest.treasurerId
  }
  if (latest.action === "treasurer_takeover" && members.some((member) => member.id === latest.actorMemberId)) {
    return latest.actorMemberId
  }
  if (latest.action === "crown_passed") {
    const incoming = latest.details.replace(/^Passed crown to\s+/i, "").trim().toLowerCase()
    const match = members.find((member) => member.name.trim().toLowerCase() === incoming)
    if (match) return match.id
    if (remoteIds.has(latest.id) && !localIds.has(latest.id)) return remote.treasurer
    if (localIds.has(latest.id) && !remoteIds.has(latest.id)) return local.treasurer
  }
  return (dirty ? local : remote).treasurer
}

export function mergeNudges(local?: Nudge[], remote?: Nudge[]) {
  const map = new Map<string, Nudge>()
  for (const row of [...(remote || []), ...(local || [])]) {
    const existing = map.get(row.id)
    if (!existing) {
      map.set(row.id, row)
      continue
    }
    const newer = later(existing, row)
    map.set(row.id, {
      ...newer,
      read: existing.read || row.read,
      status: higherNudgeStatus(existing.status, row.status),
    })
  }
  return Array.from(map.values())
}

const SEAT_REQUEST_RANK: Record<SeatRequest["status"], number> = {
  pending: 0,
  rejected: 1,
  approved: 2,
}

export function mergeSeatRequests(local?: SeatRequest[], remote?: SeatRequest[]) {
  const map = new Map<string, SeatRequest>()
  for (const row of [...(remote || []), ...(local || [])]) {
    const existing = map.get(row.id)
    if (!existing) {
      map.set(row.id, row)
      continue
    }
    const existingRank = SEAT_REQUEST_RANK[existing.status]
    const rowRank = SEAT_REQUEST_RANK[row.status]
    const chosen =
      existingRank !== rowRank ? (existingRank > rowRank ? existing : row) : later(existing, row)
    map.set(row.id, chosen)
  }
  return Array.from(map.values()).sort((a, b) => a.ts - b.ts)
}

export function mergeCrownPass(local?: CrownPass, remote?: CrownPass): CrownPass | undefined {
  if (!local) return remote
  if (!remote) return local
  const localDecided = local.status !== "pending"
  const remoteDecided = remote.status !== "pending"
  if (localDecided && remoteDecided) {
    const localAt = local.decidedAt ?? local.ts
    const remoteAt = remote.decidedAt ?? remote.ts
    if (localAt !== remoteAt) return localAt < remoteAt ? local : remote
    if (local.status !== remote.status) {
      if (local.status === "approved") return local
      if (remote.status === "approved") return remote
      if (local.status === "rejected") return local
      if (remote.status === "rejected") return remote
    }
    return local
  }
  if (localDecided && !remoteDecided) {
    const decidedAt = local.decidedAt ?? local.ts
    if (local.id === remote.id || remote.ts <= decidedAt) return local
    return remote
  }
  if (remoteDecided && !localDecided) {
    const decidedAt = remote.decidedAt ?? remote.ts
    if (remote.id === local.id || local.ts <= decidedAt) return remote
    return local
  }
  if (local.id === remote.id) return remote.ts > local.ts ? remote : local
  return remote.ts > local.ts ? remote : local
}

export function omitExpense(trip: Trip, id: string): Trip {
  return {
    ...trip,
    expenses: trip.expenses.filter((item) => item.id !== id),
    deletedExpenseIds: unionIds(trip.deletedExpenseIds, [id]),
  }
}

export function omitPayment(trip: Trip, id: string): Trip {
  return {
    ...trip,
    payments: trip.payments.filter((item) => item.id !== id),
    deletedPaymentIds: unionIds(trip.deletedPaymentIds, [id]),
  }
}

/** Compact fingerprint for photo fields so baselines don't duplicate base64 blobs in localStorage. */
export function photoSig(value?: string | null) {
  if (!value) return ""
  let hash = 5381
  for (let index = 0; index < value.length; index++) {
    hash = ((hash << 5) + hash + value.charCodeAt(index)) | 0
  }
  return value.length + ":" + (hash >>> 0).toString(36)
}

function photosSig(values?: string[]) {
  return (values || []).map((value) => photoSig(value)).join("|")
}

export function baselineOf(trip: Trip): TripBaseline {
  return {
    joinCode: trip.joinCode,
    name: trip.name,
    treasurer: trip.treasurer,
    gcash: trip.gcash,
    open: trip.open,
    requireJoinApproval: !!trip.requireJoinApproval,
    roundTo: trip.roundTo,
    nudgeCooldownMs: nudgeCooldownForTrip(trip),
    sulkStartDays: sulkStartForTrip(trip),
    members: trip.members.map((member) => ({
      id: member.id,
      name: member.name,
      gcash: member.gcash,
      claimedByUid: member.claimedByUid ?? null,
      joinedAt: member.joinedAt,
      leftAt: member.leftAt,
    })),
    coverPhotoSig: photoSig(trip.coverPhotoUrl),
    wrappedPhotosSig: photosSig(trip.wrappedPhotos),
  }
}

function threeWay<T>(base: T, local: T, remote: T, bothChanged: "local" | "remote"): T {
  if (Object.is(local, remote)) return local
  const localChanged = !Object.is(local, base)
  const remoteChanged = !Object.is(remote, base)
  if (remoteChanged && !localChanged) return remote
  if (localChanged && !remoteChanged) return local
  if (localChanged && remoteChanged) return bothChanged === "local" ? local : remote
  return remote
}

function threeWayPhoto(baseSig: string, local: string | null | undefined, remote: string | null | undefined) {
  if (local === remote) return local
  const localChanged = photoSig(local) !== baseSig
  const remoteChanged = photoSig(remote) !== baseSig
  if (remoteChanged && !localChanged) return remote
  if (localChanged && !remoteChanged) return local
  if (localChanged && remoteChanged) return local
  return remote
}

function threeWayPhotoList(baseSig: string, local?: string[], remote?: string[]) {
  const localSig = photosSig(local)
  const remoteSig = photosSig(remote)
  if (localSig === remoteSig) return local !== undefined ? local : remote
  const localChanged = localSig !== baseSig
  const remoteChanged = remoteSig !== baseSig
  if (remoteChanged && !localChanged) return remote
  if (localChanged && !remoteChanged) return local
  if (localChanged && remoteChanged) return local
  return remote
}

function mergeMembers(
  local: Trip["members"],
  remote: Trip["members"],
  base: TripBaseline | null | undefined,
  dirty: boolean,
  remoteResetTargets: Set<string>,
  aliasTargets: Set<string>
): Member[] {
  const localById = new Map(local.map((member) => [member.id, member]))
  const baseById = new Map((base?.members || []).map((member) => [member.id, member]))
  const merged = remote.map((remoteMember) => {
    const localMember = localById.get(remoteMember.id)
    if (!localMember) return remoteMember
    const baseMember = base ? baseById.get(remoteMember.id) : undefined
    if (!base || !baseMember) {
      // Legacy/unknown baseline: preserve the old heuristics for non-claim fields,
      // but never let a stale local claimedByUid resurrect a server-side reset.
      const remoteClaim = remoteMember.claimedByUid || null
      const claimedByUid = dirty
        ? remoteResetTargets.has(localMember.id)
          ? remoteClaim
          : localMember.claimedByUid || remoteMember.claimedByUid || null
        : remoteClaim
      // A surviving alias target that is active on the server was restored;
      // a stale local tombstone must not hide it again.
      const restoredTarget = aliasTargets.has(remoteMember.id) && !remoteMember.leftAt
      return {
        ...remoteMember,
        name: dirty ? localMember.name || remoteMember.name : remoteMember.name,
        gcash: dirty ? localMember.gcash || remoteMember.gcash : remoteMember.gcash,
        claimedByUid,
        joinedAt: localMember.joinedAt ?? remoteMember.joinedAt,
        leftAt: restoredTarget
          ? remoteMember.leftAt
          : base
            ? (remoteMember.leftAt ?? localMember.leftAt)
            : (localMember.leftAt ?? remoteMember.leftAt),
      }
    }
    const threeWayClaim = threeWay(
      baseMember.claimedByUid ?? null,
      localMember.claimedByUid ?? null,
      remoteMember.claimedByUid ?? null,
      "remote"
    )
    const restoredTarget = aliasTargets.has(remoteMember.id) && !remoteMember.leftAt
    return {
      ...remoteMember,
      name: threeWay(baseMember.name, localMember.name, remoteMember.name, "local"),
      gcash: threeWay(baseMember.gcash, localMember.gcash, remoteMember.gcash, "local"),
      claimedByUid: remoteResetTargets.has(localMember.id)
        ? remoteMember.claimedByUid || null
        : threeWayClaim,
      joinedAt: threeWay(baseMember.joinedAt, localMember.joinedAt, remoteMember.joinedAt, "local"),
      leftAt: restoredTarget
        ? remoteMember.leftAt
        : threeWay(baseMember.leftAt, localMember.leftAt, remoteMember.leftAt, "local"),
    }
  })
  local.forEach((localMember) => {
    if (!merged.some((member) => member.id === localMember.id)) {
      if (!remoteResetTargets.has(localMember.id) || !localMember.claimedByUid) {
        merged.push(localMember)
      } else {
        merged.push({ ...localMember, claimedByUid: null })
      }
    }
  })
  return merged
}

export function mergeTrip(local: Trip, remote: Trip, dirty: boolean, base?: TripBaseline | null): Trip {
  const mergedMemberIds = mergeMemberAliasMaps(local.mergedMemberIds, remote.mergedMemberIds)
  if (Object.keys(mergedMemberIds).length) {
    local = applyMemberAliasesToTrip(local, mergedMemberIds)
    remote = applyMemberAliasesToTrip(remote, mergedMemberIds)
  }
  const hasBase = !!base
  const baseValue = base
  const pick = <T>(baseVal: T | undefined, localVal: T, remoteVal: T): T => {
    if (!hasBase) return dirty ? localVal : remoteVal
    return threeWay(baseVal as T, localVal, remoteVal, "local")
  }
  const localLog = emergencyLogOf(local)
  const remoteLog = emergencyLogOf(remote)
  const localLogIds = new Set(localLog.map((row) => row.id))
  const memberPool = [
    ...remote.members,
    ...local.members.filter((member) => !remote.members.some((item) => item.id === member.id)),
  ]
  const remoteResetTargets = new Set<string>()
  for (const entry of remoteLog) {
    if (entry.action !== "lock_reset" || localLogIds.has(entry.id)) continue
    const target = lockResetMemberId(entry, memberPool)
    if (target) remoteResetTargets.add(target)
  }

  const joinCode = hasBase
    ? threeWay(baseValue!.joinCode, local.joinCode, remote.joinCode, "local")
    : (dirty ? local.joinCode : remote.joinCode) || local.joinCode || remote.joinCode
  const name = pick(baseValue?.name, local.name, remote.name)
  const gcash = pick(baseValue?.gcash, local.gcash, remote.gcash)
  const open = pick(baseValue?.open, local.open, remote.open)
  const requireJoinApproval = pick(
    baseValue?.requireJoinApproval ?? false,
    !!local.requireJoinApproval,
    !!remote.requireJoinApproval
  )
  const roundTo = pick(baseValue?.roundTo, local.roundTo, remote.roundTo)
  const nudgeCooldownMs = hasBase
    ? threeWay(baseValue!.nudgeCooldownMs, nudgeCooldownForTrip(local), nudgeCooldownForTrip(remote), "local")
    : nudgeCooldownForTrip(dirty ? local : remote)
  const sulkStartDays = hasBase
    ? threeWay(
        baseValue!.sulkStartDays ?? SULK_START_DEFAULT_DAYS,
        sulkStartForTrip(local),
        sulkStartForTrip(remote),
        "local"
      )
    : sulkStartForTrip(dirty ? local : remote)

  const aliasTargets = new Set(Object.values(mergedMemberIds))
  const members = mergeMembers(local.members, remote.members, base, dirty, remoteResetTargets, aliasTargets)

  let coverPhotoUrl: string | null | undefined
  let wrappedPhotos: string[] | undefined
  if (hasBase) {
    coverPhotoUrl = threeWayPhoto(baseValue!.coverPhotoSig, local.coverPhotoUrl, remote.coverPhotoUrl)
    wrappedPhotos = threeWayPhotoList(baseValue!.wrappedPhotosSig, local.wrappedPhotos, remote.wrappedPhotos)
  } else if (dirty) {
    coverPhotoUrl = local.coverPhotoUrl
    wrappedPhotos = local.wrappedPhotos
  } else {
    coverPhotoUrl = remote.coverPhotoUrl
    wrappedPhotos = remote.wrappedPhotos
  }

  const deletedExpenseIds = unionIds(local.deletedExpenseIds, remote.deletedExpenseIds)
  const deletedPaymentIds = unionIds(local.deletedPaymentIds, remote.deletedPaymentIds)
  const emergencyLog = mergeEmergencyLog(localLog, remoteLog)
  const activityLog = mergeActivityLog(activityLogOf(local), activityLogOf(remote))
  const seatRequests = mergeSeatRequests(local.seatRequests, remote.seatRequests)
  const crownPass = mergeCrownPass(local.crownPass, remote.crownPass)
  const next: Trip = {
    ...(dirty ? local : remote),
    joinCode,
    name,
    treasurer: mergeTreasurer(local, remote, members, emergencyLog, dirty, crownPass),
    gcash,
    open,
    roundTo,
    ...(requireJoinApproval ? { requireJoinApproval: true } : {}),
    members,
    expenses: dropGone(unionById(local.expenses, remote.expenses, dirty), deletedExpenseIds),
    payments: dropGone(unionById(local.payments, remote.payments, dirty), deletedPaymentIds),
    nudges: mergeNudges(local.nudges, remote.nudges),
    ...(Object.keys(mergedMemberIds).length ? { mergedMemberIds } : {}),
    deletedExpenseIds,
    deletedPaymentIds,
  }
  if (!requireJoinApproval) delete next.requireJoinApproval
  if (coverPhotoUrl !== undefined) next.coverPhotoUrl = coverPhotoUrl
  else delete next.coverPhotoUrl
  if (wrappedPhotos !== undefined) next.wrappedPhotos = wrappedPhotos
  else delete next.wrappedPhotos
  const photoThumbs = mergePhotoThumbs(local.photoThumbs, remote.photoThumbs)
  if (photoThumbs) next.photoThumbs = photoThumbs
  else delete next.photoThumbs
  if (nudgeCooldownMs !== NUDGE_COOLDOWN_MS) next.nudgeCooldownMs = nudgeCooldownMs
  else delete next.nudgeCooldownMs
  if (sulkStartDays !== SULK_START_DEFAULT_DAYS) next.sulkStartDays = sulkStartDays
  else delete next.sulkStartDays
  if (emergencyLog.length) next.emergencyLog = emergencyLog
  else delete next.emergencyLog
  if (activityLog.length) next.activityLog = activityLog
  else delete next.activityLog
  if (seatRequests.length) next.seatRequests = seatRequests
  else delete next.seatRequests
  if (crownPass) next.crownPass = crownPass
  else delete next.crownPass
  return next
}

/** Latest blob to write: always the current local trip, merged with remote. Never a stale snapshot. */
export function flushPayload(local: Trip | undefined, remote: Trip | null, base?: TripBaseline | null): Trip | null {
  if (!local) return null
  return remote ? mergeTrip(local, remote, true, base) : local
}

export function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== typeof b) return false
  if (typeof a !== "object" || a === null || b === null) return false
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false
    if (a.length !== b.length) return false
    for (let index = 0; index < a.length; index++) {
      if (!deepEqual(a[index], b[index])) return false
    }
    return true
  }
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  const keys = new Set([...Object.keys(left), ...Object.keys(right)])
  for (const key of keys) {
    if (!deepEqual(left[key], right[key])) return false
  }
  return true
}

function normalizeForSync(trip: Trip): Record<string, unknown> {
  const next: Record<string, unknown> = { ...trip }
  const optionalLists = ["nudges", "seatRequests", "deletedExpenseIds", "deletedPaymentIds", "emergencyLog", "activityLog", "wrappedPhotos"]
  for (const key of optionalLists) {
    const value = next[key]
    if (Array.isArray(value) && value.length === 0) delete next[key]
  }
  if (next.requireJoinApproval === false) delete next.requireJoinApproval
  if (next.mergedMemberIds && Object.keys(next.mergedMemberIds as Record<string, string>).length === 0) {
    delete next.mergedMemberIds
  }
  if (next.coverPhotoUrl === null || next.coverPhotoUrl === "") delete next.coverPhotoUrl
  if (next.photoThumbs && Object.keys(next.photoThumbs as Record<string, string>).length === 0) delete next.photoThumbs
  if (next.nudgeCooldownMs !== undefined && nudgeCooldownForTrip(trip) === NUDGE_COOLDOWN_MS) {
    delete next.nudgeCooldownMs
  }
  if (next.sulkStartDays !== undefined && sulkStartForTrip(trip) === SULK_START_DEFAULT_DAYS) {
    delete next.sulkStartDays
  }
  next.members = trip.members.map((member) => {
    const row: Record<string, unknown> = { ...member }
    if (!row.claimedByUid) delete row.claimedByUid
    if (row.joinedAt === undefined) delete row.joinedAt
    if (row.leftAt === undefined) delete row.leftAt
    return row
  })
  return next
}

export function hasUnsyncedRows(local: Trip, written: Trip) {
  return !deepEqual(normalizeForSync(local), normalizeForSync(written))
}

export function shouldClearDirty(local: Trip | undefined, written: Trip) {
  return !local || !hasUnsyncedRows(local, written)
}
