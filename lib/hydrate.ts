import { sanitizeTrip } from "@/lib/snapshot"
import {
  NUDGE_COOLDOWN_MS,
  PERSONA_IDS,
  SULK_START_DEFAULT_DAYS,
  TABS,
  emptyState,
  sanitizeNudgeCooldown,
  sanitizeSulkStartDays,
  isSeedRoster,
  sanitizeProfile,
  type AppState,
  type Lang,
  type MemberBaseline,
  type Persona,
  type RoundTo,
  type Tab,
  type Trip,
  type TripBaseline,
} from "@/lib/types"

function readLakads(raw: unknown): Trip[] {
  if (!Array.isArray(raw)) return []
  const lakads: Trip[] = []
  raw.forEach((trip) => {
    try {
      lakads.push(sanitizeTrip(trip))
    } catch {
      // Skip a trip that no longer matches the current schema.
    }
  })
  return lakads
}

function readMembersBaseline(raw: unknown): MemberBaseline[] {
  if (!Array.isArray(raw)) return []
  const rows: MemberBaseline[] = []
  raw.forEach((item) => {
    if (!item || typeof item !== "object") return
    const row = item as Record<string, unknown>
    if (typeof row.id !== "string" || !row.id) return
    rows.push({
      id: row.id,
      name: typeof row.name === "string" ? row.name : "",
      gcash: typeof row.gcash === "string" ? row.gcash : "",
      claimedByUid: typeof row.claimedByUid === "string" ? row.claimedByUid : null,
      joinedAt: typeof row.joinedAt === "number" && Number.isFinite(row.joinedAt) ? row.joinedAt : undefined,
      leftAt: typeof row.leftAt === "number" && Number.isFinite(row.leftAt) ? row.leftAt : undefined,
    })
  })
  return rows
}

function readSyncBase(raw: unknown): Record<string, TripBaseline> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {}
  const out: Record<string, TripBaseline> = {}
  Object.entries(raw as Record<string, unknown>).forEach(([tripId, value]) => {
    if (!tripId || !value || typeof value !== "object") return
    const row = value as Record<string, unknown>
    out[tripId] = {
      joinCode: typeof row.joinCode === "string" ? row.joinCode : "",
      name: typeof row.name === "string" ? row.name : "",
      treasurer: typeof row.treasurer === "string" ? row.treasurer : "",
      gcash: typeof row.gcash === "string" ? row.gcash : "",
      open: !!row.open,
      requireJoinApproval: !!row.requireJoinApproval,
      roundTo: (row.roundTo === 100 || row.roundTo === 500 ? row.roundTo : 0) as RoundTo,
      nudgeCooldownMs:
        typeof row.nudgeCooldownMs === "number" ? sanitizeNudgeCooldown(row.nudgeCooldownMs) : NUDGE_COOLDOWN_MS,
      sulkStartDays:
        typeof row.sulkStartDays === "number" ? sanitizeSulkStartDays(row.sulkStartDays) : SULK_START_DEFAULT_DAYS,
      members: readMembersBaseline(row.members),
      coverPhotoSig: typeof row.coverPhotoSig === "string" ? row.coverPhotoSig : "",
      wrappedPhotosSig: typeof row.wrappedPhotosSig === "string" ? row.wrappedPhotosSig : "",
    }
  })
  return out
}

export function hydrateState(parsed: unknown, fromV5 = false): AppState {
  if (!parsed || typeof parsed !== "object") return emptyState()
  const row = parsed as Partial<AppState>
  const lakads = readLakads(row.lakads)
  const lang: Lang = "en"
  const tab: Tab = TABS.includes(row.tab as Tab) ? (row.tab as Tab) : "home"
  const persona: Persona = PERSONA_IDS.includes(row.persona as Persona) ? (row.persona as Persona) : "default"
  const migrated = fromV5 || typeof row.onboarded !== "boolean"
  const onboarded = migrated ? lakads.length > 0 : !!row.onboarded
  const showTestTools = migrated
    ? isSeedRoster(lakads)
    : typeof row.showTestTools === "boolean"
      ? row.showTestTools
      : isSeedRoster(lakads)

  return {
    onboarded,
    showTestTools,
    profile: sanitizeProfile(row.profile),
    lakads,
    activeId: typeof row.activeId === "string" ? row.activeId : null,
    as: typeof row.as === "string" ? row.as : "",
    tab,
    offset: Number.isSafeInteger(row.offset) ? row.offset! : 0,
    persona,
    screenshotMode: false,
    lang,
    authUid: typeof row.authUid === "string" ? row.authUid : "",
    lastSyncedAt: Number.isSafeInteger(row.lastSyncedAt) ? row.lastSyncedAt! : 0,
    dirtyIds: Array.isArray(row.dirtyIds) ? row.dirtyIds.filter((id): id is string => typeof id === "string") : [],
    syncBase: readSyncBase(row.syncBase),
    pendingExpenseIds:
      row.pendingExpenseIds && typeof row.pendingExpenseIds === "object" && !Array.isArray(row.pendingExpenseIds)
        ? Object.fromEntries(
            Object.entries(row.pendingExpenseIds as Record<string, unknown>)
              .map(([tripId, ids]) => [
                tripId,
                Array.isArray(ids)
                  ? Array.from(new Set(ids.filter((id): id is string => typeof id === "string")))
                  : [],
              ])
              .filter(([, ids]) => (ids as string[]).length > 0)
          )
        : {},
    pinHashes:
      row.pinHashes && typeof row.pinHashes === "object" && !Array.isArray(row.pinHashes)
        ? Object.fromEntries(
            Object.entries(row.pinHashes as Record<string, unknown>).filter(
              (entry): entry is [string, string] => typeof entry[1] === "string"
            )
          )
        : {},
    recoveryPinHash: typeof row.recoveryPinHash === "string" ? row.recoveryPinHash : "",
    mockGoogleEmail: typeof row.mockGoogleEmail === "string" ? row.mockGoogleEmail.trim().slice(0, 80) : "",
    hiddenTripIds: Array.isArray(row.hiddenTripIds)
      ? row.hiddenTripIds.filter((id): id is string => typeof id === "string")
      : [],
  }
}
