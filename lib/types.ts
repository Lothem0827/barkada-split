export const STORAGE_KEY = "barkada-split-v7"
export const PREV_STORAGE_KEY = "barkada-split-v6"
export const LEGACY_STORAGE_KEY = "barkada-split-v5"
export const DAY = 86_400_000
export const AVATARS = ["😎", "🏝️", "🍻", "💅", "🏄‍♂️", "🥟", "👑", "🛵", "🌺", "🦈"] as const
export const SEED_TRIP_IDS = ["t-siargao", "t-baguio"] as const
export const LANGS = ["tl", "en", "ceb"] as const

export type Lang = (typeof LANGS)[number]
export type Tab = "home" | "gastos" | "hatian" | "barkada" | "activity"
export type SplitMethod = "even" | "item" | "exclude" | "libre" | "custom"
export type CustomKind = "amount" | "percent" | "share"
export const SPLIT_VERSION = 2
export type ExpenseStatus = "pending" | "approved" | "rejected"
export type PaymentStatus = "sent" | "confirmed"
export type NudgeStatus = "unread" | "read" | "seen_zoned"
export type Persona = "default" | "conyo" | "tita" | "corporate" | "guilttrip"
export type RoundTo = 0 | 100 | 500
export type ShotRatio = "916" | "45"
export type Avatar = (typeof AVATARS)[number]

export const METHODS: { id: "even" | "item" | "custom"; key: "even" | "item" | "custom" }[] = [
  { id: "even", key: "even" },
  { id: "item", key: "item" },
  { id: "custom", key: "custom" },
]

export type PayerPart = { id: string; amount: number }
export type TreatGift = { id: string; sponsors?: string[]; amount?: number }
export type PersonDiscount = { id: string; amount: number }

export type SplitFields = {
  splitVersion?: 2
  participants?: string[]
  customKind?: CustomKind
  custom?: Record<string, number>
  payers?: PayerPart[]
  treats?: TreatGift[]
  discounts?: PersonDiscount[]
}

export const PERSONAS: { id: Persona; key: Persona }[] = [
  { id: "default", key: "default" },
  { id: "conyo", key: "conyo" },
  { id: "tita", key: "tita" },
  { id: "corporate", key: "corporate" },
  { id: "guilttrip", key: "guilttrip" },
]

export const PERSONA_IDS: Persona[] = PERSONAS.map((p) => p.id)
export const NUDGE_STATUSES: NudgeStatus[] = ["unread", "read", "seen_zoned"]
export const NUDGE_COOLDOWN_MAX_MS = 5 * 60 * 1000
export const NUDGE_COOLDOWN_MS = NUDGE_COOLDOWN_MAX_MS
export const NUDGE_COOLDOWN_OPTIONS_MS = [60_000, 2 * 60_000, 3 * 60_000, 4 * 60_000, 5 * 60_000] as const

export function sanitizeNudgeCooldown(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return NUDGE_COOLDOWN_MS
  const minutes = Math.round(value / 60_000)
  const clamped = Math.min(NUDGE_COOLDOWN_MAX_MS / 60_000, Math.max(1, minutes))
  return clamped * 60_000
}

export function nudgeCooldownForTrip(trip: Pick<Trip, "nudgeCooldownMs">): number {
  return sanitizeNudgeCooldown(trip.nudgeCooldownMs ?? NUDGE_COOLDOWN_MS)
}
export const SULK_START_DEFAULT_DAYS = 7
export const SULK_START_OPTIONS_DAYS = [3, 7, 14, 30] as const

export function sanitizeSulkStartDays(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return SULK_START_DEFAULT_DAYS
  return SULK_START_OPTIONS_DAYS.reduce((best, option) =>
    Math.abs(option - value) < Math.abs(best - value) ? option : best
  )
}

export function sulkStartForTrip(trip: Pick<Trip, "sulkStartDays">): number {
  return sanitizeSulkStartDays(trip.sulkStartDays ?? SULK_START_DEFAULT_DAYS)
}

export function sulkLevel(days: number, startDays: number = SULK_START_DEFAULT_DAYS): number {
  const start = sanitizeSulkStartDays(startDays)
  if (days <= 1) return 0
  if (days * 2 < start) return 1
  if (days < start) return 2
  if (days < 2 * start) return 3
  return 4
}
export const NUDGE_STATUS_RANK: Record<NudgeStatus, number> = {
  unread: 0,
  read: 1,
  seen_zoned: 2,
}

export const TABS: Tab[] = ["home", "gastos", "hatian", "barkada", "activity"]

export type Member = {
  id: string
  name: string
  gcash: string
  claimedByUid?: string | null
  joinedAt?: number
  leftAt?: number
}

export type SeatRequestStatus = "pending" | "approved" | "rejected"

export type SeatRequestKind = "rejoin" | "join"

export type SeatRequest = {
  id: string
  /** Older payloads omitted kind and were rejoin requests. */
  kind: SeatRequestKind
  status: SeatRequestStatus
  requesterUid: string
  removedMemberId?: string
  /** Existing unclaimed seat for a join request; omitted for a new member. */
  memberId?: string
  name: string
  gcash: string
  ts: number
  resolvedAt?: number
}

export type CrownPassStatus = "pending" | "approved" | "rejected" | "cancelled"

export type CrownPass = {
  id: string
  fromMemberId: string
  toMemberId: string
  ts: number
  status: CrownPassStatus
  decidedAt?: number
  decidedBy?: string
}

export type CrownPassState = "none" | "queued" | "sent" | CrownPassStatus

export type Item = {
  name: string
  price: number
  eaters: string[]
}

export type EditNote = {
  ts: number
  by: string
  note: string
}

export type ExpenseEditProposal = {
  title: string
  amount: number
  sc: boolean
  payer: string
  method: SplitMethod
  ex: string[]
  items: Item[]
  editedBy: string
  ts: number
} & SplitFields

export type ExpenseEditRejection = {
  editedBy: string
  rejectedBy: string
  reviewerRole: "treasurer" | "creator"
  ts: number
  dismissedAt?: number
}

export type ExpensePhotoType = "memory" | "receipt"

export type ExpensePhoto = {
  id: string
  url: string
  thumbUrl?: string
  type: ExpensePhotoType
}

export const EXPENSE_PHOTO_CAP = 6

export type Expense = {
  id: string
  title: string
  amount: number
  sc: boolean
  payer: string
  method: SplitMethod
  ex: string[]
  items: Item[]
  addedBy: string
  status: ExpenseStatus
  rejectionReason?: string
  pendingEdit?: ExpenseEditProposal | null
  rejectedEdit?: ExpenseEditRejection | null
  auditNote?: string
  ts: number
  at?: number
  edits?: EditNote[]
  photoUrl?: string | null
  photoType?: ExpensePhotoType
  photos?: ExpensePhoto[]
  photoThumbId?: string
} & SplitFields

export type Payment = {
  id: string
  from: string
  to: string
  amount: number
  status: PaymentStatus
  ts: number
  daysLate: number
}

export type Nudge = {
  id: string
  from: string
  to: string
  amount: number
  persona: Persona
  message: string
  ts: number
  read: boolean
  status: NudgeStatus
}

export type EmergencyAction = "treasurer_takeover" | "lock_reset" | "crown_passed"

export const EMERGENCY_ACTIONS: EmergencyAction[] = ["treasurer_takeover", "lock_reset", "crown_passed"]

export type EmergencyLogEntry = {
  id: string
  action: EmergencyAction
  actorMemberId: string
  actorName: string
  details: string
  ts: number
  ack?: boolean
  /** Target member for a lock_reset or a treasurer handoff/takeover. */
  memberId?: string
  treasurerId?: string
}

export const ACTIVITY_CATEGORIES = ["gastos", "bayad", "admin"] as const
export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number]
export const ACTIVITY_LOG_CAP = 100

export type ActivityLogItem = {
  id: string
  category: ActivityCategory
  icon: string
  actorId?: string
  actorName: string
  message: string
  amount?: number
  ts: number
}

export type Trip = {
  id: string
  joinCode: string
  name: string
  treasurer: string
  /** leftover for old saved trips; never use as the payee number */
  gcash: string
  open: boolean
  /** Require treasurer approval before a new joiner can claim a seat or add a name. */
  requireJoinApproval?: boolean
  roundTo: RoundTo
  /** Per-trip nudge cooldown in ms (1–5 minutes; missing = 5 minute default). */
  nudgeCooldownMs?: number
  /** Day an unpaid balance reaches Sulking (missing = 7 day default). */
  sulkStartDays?: number
  members: Member[]
  expenses: Expense[]
  payments: Payment[]
  nudges?: Nudge[]
  seatRequests?: SeatRequest[]
  crownPass?: CrownPass
  /** Retired member ID -> surviving member ID after a treasurer seat merge. */
  mergedMemberIds?: Record<string, string>
  deletedExpenseIds?: string[]
  deletedPaymentIds?: string[]
  emergencyLog?: EmergencyLogEntry[]
  activityLog?: ActivityLogItem[]
  coverPhotoUrl?: string | null
  wrappedPhotos?: string[]
  /** Map of full photo URL -> smaller thumbnail URL (wrapped/cover photos and shared photos). */
  photoThumbs?: Record<string, string>
}

export type MemberBaseline = {
  id: string
  name: string
  gcash: string
  claimedByUid?: string | null
  joinedAt?: number
  leftAt?: number
}

/** Last server snapshot for the small metadata/member fields, used for 3-way merges. */
export type TripBaseline = {
  joinCode: string
  name: string
  treasurer: string
  gcash: string
  open: boolean
  requireJoinApproval: boolean
  roundTo: RoundTo
  nudgeCooldownMs: number
  sulkStartDays: number
  members: MemberBaseline[]
  coverPhotoSig: string
  wrappedPhotosSig: string
}

export type Profile = {
  name: string
  gcash: string
  avatar: Avatar
  bankNote: string
}

export type AppState = {
  onboarded: boolean
  showTestTools: boolean
  profile: Profile
  lakads: Trip[]
  activeId: string | null
  as: string
  tab: Tab
  offset: number
  persona: Persona
  screenshotMode: boolean
  lang: Lang
  authUid: string
  lastSyncedAt: number
  dirtyIds: string[]
  syncBase: Record<string, TripBaseline>
  pendingExpenseIds: Record<string, string[]>
  pinHashes: Record<string, string>
  recoveryPinHash: string
  mockGoogleEmail: string
  hiddenTripIds: string[]
}

export type ItemDraft = {
  name: string
  price: string
  eaters: string[]
}

export type TreatDraft = {
  id: string
  sponsors: string[]
  amount: string
}

export type PayerDraft = {
  id: string
  amount: string
}

export type ExpenseDraft = {
  id?: string
  title: string
  amount: string
  sc: boolean
  payer: string
  method: SplitMethod
  ex: string[]
  items: ItemDraft[]
  receipt: string
  note: string
  photoUrl?: string
  photoType?: ExpensePhotoType
  photos?: ExpensePhoto[]
  photoThumbId?: string
  participants: string[]
  customKind: CustomKind
  custom: Record<string, string>
  treats: TreatDraft[]
  payers: PayerDraft[]
  discounts: Record<string, string>
  keepLegacy?: boolean
}

export type Transfer = {
  from: string
  to: string
  amount: number
  pay: number
  exactAmount: number
  roundingDiff: number
}

export type EstRow = { name: string; price: string }

export type EstDraft = {
  rows: EstRow[]
  people: string
  buffer: number
  round: number
}

export function uid(prefix = "x") {
  return prefix + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4)
}

export function isAvatar(value: string): value is Avatar {
  return (AVATARS as readonly string[]).includes(value)
}

export function isLang(value: unknown): value is Lang {
  return (LANGS as readonly string[]).includes(String(value))
}

export function isNudgeStatus(value: unknown): value is NudgeStatus {
  return (NUDGE_STATUSES as readonly string[]).includes(String(value))
}

export function isEmergencyAction(value: unknown): value is EmergencyAction {
  return (EMERGENCY_ACTIONS as readonly string[]).includes(String(value))
}

export function isActivityCategory(value: unknown): value is ActivityCategory {
  return (ACTIVITY_CATEGORIES as readonly string[]).includes(String(value))
}

export function emergencyLogOf(trip: Pick<Trip, "emergencyLog">): EmergencyLogEntry[] {
  return trip.emergencyLog ?? []
}

export function activityLogOf(trip: Pick<Trip, "activityLog">): ActivityLogItem[] {
  return trip.activityLog ?? []
}

export function logActivity(trip: Trip, item: ActivityLogItem): Trip {
  const existing = activityLogOf(trip)
  if (existing.some((row) => row.id === item.id)) {
    return existing === trip.activityLog ? trip : { ...trip, activityLog: existing }
  }
  return { ...trip, activityLog: [item, ...existing].slice(0, ACTIVITY_LOG_CAP) }
}

export function appendEmergencyLog(trip: Trip, entry: EmergencyLogEntry): Trip {
  const existing = emergencyLogOf(trip)
  if (existing.some((row) => row.id === entry.id)) {
    return existing === trip.emergencyLog ? trip : { ...trip, emergencyLog: existing }
  }
  return { ...trip, emergencyLog: [...existing, entry] }
}

export function latestEmergencyLog(trip: Pick<Trip, "emergencyLog">): EmergencyLogEntry | null {
  let best: EmergencyLogEntry | null = null
  for (const row of emergencyLogOf(trip)) {
    if (!best || row.ts > best.ts) best = row
  }
  return best
}

export function unackedCrownPass(trip: Pick<Trip, "treasurer" | "emergencyLog">, as: string) {
  if (as !== trip.treasurer) return null
  const latest = latestEmergencyLog(trip)
  if (!latest || latest.action !== "crown_passed" || latest.ack || latest.actorMemberId === as) return null
  return latest
}

export function ackEmergencyLog(trip: Trip, entryId: string): Trip {
  const existing = emergencyLogOf(trip)
  let changed = false
  const next = existing.map((row) => {
    if (row.id !== entryId || row.ack) return row
    changed = true
    return { ...row, ack: true }
  })
  if (!changed) return existing === trip.emergencyLog ? trip : { ...trip, emergencyLog: existing }
  return { ...trip, emergencyLog: next }
}

export function higherNudgeStatus(left: NudgeStatus, right: NudgeStatus): NudgeStatus {
  return NUDGE_STATUS_RANK[left] >= NUDGE_STATUS_RANK[right] ? left : right
}

export function applyNudgeResolution(nudge: Nudge, status: Exclude<NudgeStatus, "unread">): Nudge {
  return {
    ...nudge,
    read: true,
    status: higherNudgeStatus(nudge.status, status),
  }
}

export function nudgeMatchesPair(nudge: Nudge, debtorId: string, creditorId: string, treasurerId: string) {
  return nudge.to === debtorId && (nudge.from === creditorId || nudge.from === treasurerId)
}

export function nudgeCooldownRemainingMs(
  nudges: Nudge[] | undefined,
  debtorId: string,
  creditorId: string,
  treasurerId: string,
  now: number,
  cooldownMs: number = NUDGE_COOLDOWN_MS
) {
  const cooldown = sanitizeNudgeCooldown(cooldownMs)
  let remaining = 0
  for (const nudge of nudges || []) {
    if (nudge.read || !nudgeMatchesPair(nudge, debtorId, creditorId, treasurerId)) continue
    const left = cooldown - (now - nudge.ts)
    if (left > remaining) remaining = left
  }
  return remaining > 0 ? remaining : 0
}

export function hasCooldownNudge(
  nudges: Nudge[] | undefined,
  debtorId: string,
  creditorId: string,
  treasurerId: string,
  now: number,
  cooldownMs: number = NUDGE_COOLDOWN_MS
) {
  return nudgeCooldownRemainingMs(nudges, debtorId, creditorId, treasurerId, now, cooldownMs) > 0
}

export function resolvePairNudges(
  nudges: Nudge[] | undefined,
  debtorId: string,
  creditorId: string,
  treasurerId: string
) {
  if (!nudges?.length) return nudges
  let changed = false
  const next = nudges.map((nudge) => {
    if (nudge.read || !nudgeMatchesPair(nudge, debtorId, creditorId, treasurerId)) return nudge
    changed = true
    return applyNudgeResolution(nudge, "read")
  })
  return changed ? next : nudges
}

export function newestPairNudge(
  nudges: Nudge[] | undefined,
  debtorId: string,
  creditorId: string,
  treasurerId: string
) {
  let best: Nudge | null = null
  for (const nudge of nudges || []) {
    if (!nudgeMatchesPair(nudge, debtorId, creditorId, treasurerId)) continue
    if (!best || nudge.ts > best.ts) best = nudge
  }
  return best
}

export function newestUnreadPairNudge(
  nudges: Nudge[] | undefined,
  debtorId: string,
  creditorId: string,
  treasurerId: string
) {
  let best: Nudge | null = null
  for (const nudge of nudges || []) {
    if (nudge.read || !nudgeMatchesPair(nudge, debtorId, creditorId, treasurerId)) continue
    if (!best || nudge.ts > best.ts) best = nudge
  }
  return best
}

export function pairSeenZonedCount(
  nudges: Nudge[] | undefined,
  debtorId: string,
  creditorId: string,
  treasurerId: string
) {
  return (nudges || []).filter(
    (nudge) => nudge.status === "seen_zoned" && nudgeMatchesPair(nudge, debtorId, creditorId, treasurerId)
  ).length
}

export function newestUnreadNudge(nudges: Nudge[] | undefined, memberId: string) {
  let best: Nudge | null = null
  for (const nudge of nudges || []) {
    if (nudge.to !== memberId || nudge.read) continue
    if (!best || nudge.ts > best.ts) best = nudge
  }
  return best
}

export function hatianKeyForNudge(trip: Trip, nudge: Nudge, rows?: Transfer[]) {
  const list = rows || []
  const exact = list.find((row) => row.from === nudge.to && row.to === nudge.from)
  if (exact) return exact.from + ">" + exact.to
  const first = list.find((row) => row.from === nudge.to)
  if (first) return first.from + ">" + first.to
  return nudge.to + ">" + nudge.from
}

export function uiLang(lang: Lang): "en" | "tl" {
  return lang === "en" ? "en" : "tl"
}

export function emptyProfile(): Profile {
  return { name: "", gcash: "", avatar: "😎", bankNote: "" }
}

export function sanitizeProfile(raw: unknown): Profile {
  if (!raw || typeof raw !== "object") return emptyProfile()
  const row = raw as Record<string, unknown>
  return {
    name: typeof row.name === "string" ? row.name.trim().slice(0, 40) : "",
    gcash: typeof row.gcash === "string" ? row.gcash.trim().slice(0, 30) : "",
    avatar: typeof row.avatar === "string" && isAvatar(row.avatar) ? row.avatar : "😎",
    bankNote: typeof row.bankNote === "string" ? row.bankNote.trim().slice(0, 80) : "",
  }
}

export function emptyState(lang: Lang = "en"): AppState {
  return {
    onboarded: false,
    showTestTools: false,
    profile: emptyProfile(),
    lakads: [],
    activeId: null,
    as: "",
    tab: "home",
    offset: 0,
    persona: "default",
    screenshotMode: false,
    lang,
    authUid: "",
    lastSyncedAt: 0,
    dirtyIds: [],
    syncBase: {},
    pendingExpenseIds: {},
    pinHashes: {},
    recoveryPinHash: "",
    mockGoogleEmail: "",
    hiddenTripIds: [],
  }
}

export function isSeedRoster(lakads: Trip[]) {
  return lakads.length > 0 && lakads.every((trip) => (SEED_TRIP_IDS as readonly string[]).includes(trip.id))
}

export function nameKey(value: string) {
  return value.trim().toLowerCase()
}

export function findTakenName(names: string[], candidate: string, except?: string) {
  const key = nameKey(candidate)
  if (!key) return null
  const skip = except ? nameKey(except) : ""
  for (const name of names) {
    const current = nameKey(name)
    if (!current || current === skip) continue
    if (current === key) return name.trim()
  }
  return null
}

export function findTakenMember<T extends { id: string; name: string }>(
  members: T[],
  candidate: string,
  exceptId?: string
) {
  const key = nameKey(candidate)
  if (!key) return null
  return members.find((member) => member.id !== exceptId && nameKey(member.name) === key) ?? null
}

export function collectUniqueNicknames(you: string, others: string[]) {
  const extra: string[] = []
  const youName = you.trim()
  for (const part of others) {
    const trimmed = part.trim().slice(0, 24)
    if (!trimmed) continue
    const taken = findTakenName([youName, ...extra], trimmed)
    if (taken) {
      return { ok: false as const, existing: taken, vsYou: nameKey(taken) === nameKey(youName) }
    }
    extra.push(trimmed)
  }
  return { ok: true as const, extra }
}

export function isOwnerName(profile: Profile, name: string) {
  const nick = nameKey(profile.name)
  return !!nick && nick === nameKey(name)
}

export function claimedSeatMatch(member: Member, authUid: string, as: string) {
  if (authUid && member.claimedByUid === authUid) return true
  return !!as && member.id === as
}

export function viewerHasActiveClaimedSeat(trip: Pick<Trip, "members">, authUid: string) {
  return !!authUid && trip.members.some((member) => member.claimedByUid === authUid && !member.leftAt)
}

/** True when the signed-in user's claimed seat was removed and they have no active seat. */
export function viewerRemovedFromTrip(trip: Pick<Trip, "members">, authUid: string) {
  if (!authUid || viewerHasActiveClaimedSeat(trip, authUid)) return false
  return trip.members.some((member) => !!member.claimedByUid && member.claimedByUid === authUid && !!member.leftAt)
}

/** Removed viewers keep a frozen read-only copy of the trip (demo trips never lock). */
export function isRemovedViewer(
  state: Pick<AppState, "showTestTools" | "authUid">,
  trip: Pick<Trip, "members">
) {
  return !state.showTestTools && viewerRemovedFromTrip(trip, state.authUid)
}

export function crownPassState(
  trip: Pick<Trip, "id" | "crownPass">,
  dirtyIds: string[],
  _online = true
): CrownPassState {
  const pass = trip.crownPass
  if (!pass) return "none"
  if (pass.status !== "pending") return pass.status
  return dirtyIds.includes(trip.id) ? "queued" : "sent"
}

export function isCrownPassPendingFor(trip: Pick<Trip, "crownPass" | "treasurer">, memberId: string) {
  return !!trip.crownPass && trip.crownPass.status === "pending" && trip.crownPass.toMemberId === memberId
}

/**
 * True when this user used to own a seat on the trip and that same seat is now
 * actively claimed by someone else (e.g. the treasurer reset the lock and the
 * seat was reclaimed on another phone). The displaced device must drop the
 * trip instead of silently viewing/editing as the new owner's seat.
 */
export function viewerDisplacedFromTrip(
  previous: Pick<Trip, "members">,
  incoming: Pick<Trip, "members">,
  authUid: string
) {
  if (!authUid) return false
  const stillOwnsSeat = incoming.members.some(
    (member) => member.claimedByUid === authUid && !member.leftAt
  )
  if (stillOwnsSeat) return false
  return previous.members.some((before) => {
    if (before.claimedByUid !== authUid || before.leftAt) return false
    const after = incoming.members.find((member) => member.id === before.id)
    return !!after && !after.leftAt && !!after.claimedByUid && after.claimedByUid !== authUid
  })
}

export function resolveViewerSeat(
  state: Pick<AppState, "as" | "authUid" | "showTestTools">,
  trip: Trip
) {
  const claimed = state.authUid
    ? trip.members.find((member) => member.claimedByUid === state.authUid && !member.leftAt) ||
      trip.members.find((member) => member.claimedByUid === state.authUid)
    : undefined
  const asIsMember = trip.members.some((member) => member.id === state.as)
  if (state.showTestTools) {
    if (asIsMember) return state.as
    return claimed?.id || trip.treasurer
  }
  if (claimed) return claimed.id
  if (asIsMember) return state.as
  return trip.treasurer
}

export function syncProfileToClaimedMembers(
  lakads: Trip[],
  profile: Profile,
  ids: { authUid: string; as: string }
): { lakads: Trip[]; changedIds: string[] } {
  const name = profile.name.trim().slice(0, 40)
  const gcash = profile.gcash.trim().slice(0, 30)
  const changedIds: string[] = []
  const next = lakads.map((trip) => {
    let touched = false
    const members = trip.members.map((member) => {
      if (member.leftAt || !claimedSeatMatch(member, ids.authUid, ids.as)) return member
      const colliding = name && nameKey(name) !== nameKey(member.name) ? findTakenMember(trip.members, name, member.id) : null
      const nextName = name && !colliding ? name : member.name
      const nextGcash = gcash || member.gcash
      if (nextName === member.name && nextGcash === member.gcash) return member
      touched = true
      return { ...member, name: nextName, gcash: nextGcash }
    })
    if (!touched) return trip
    changedIds.push(trip.id)
    return { ...trip, members }
  })
  return { lakads: next, changedIds }
}

export function activeMembers(trip: Pick<Trip, "members">) {
  return trip.members.filter((member) => !member.leftAt)
}

export function claimMember(
  trip: Trip,
  profile: Profile,
  memberId: string | "new"
): { trip: Trip; as: string; profile: Profile } {
  const nick = profile.name.trim().slice(0, 40)
  const living = activeMembers(trip)
  const match = living.find((member) => nameKey(member.name) === nameKey(nick))
  const targetId = memberId === "new" && match ? match.id : memberId

  if (targetId === "new") {
    const id = uid("m")
    return {
      trip: {
        ...trip,
        members: [
          ...trip.members,
          { id, name: nick || "?", gcash: profile.gcash.trim().slice(0, 30), claimedByUid: null, joinedAt: Date.now() },
        ],
      },
      as: id,
      profile,
    }
  }

  const member = living.find((item) => item.id === targetId)
  if (!member) return { trip, as: trip.treasurer, profile }

  let nextTrip = trip
  let nextProfile = profile
  if (!member.gcash && profile.gcash) {
    nextTrip = {
      ...trip,
      members: trip.members.map((item) =>
        item.id === targetId ? { ...item, gcash: profile.gcash.trim().slice(0, 30) } : item
      ),
    }
  } else if (member.gcash && !profile.gcash) {
    nextProfile = { ...profile, gcash: member.gcash }
  }
  return { trip: nextTrip, as: targetId, profile: nextProfile }
}

export function memberOf(trip: Trip, id: string): Member {
  return trip.members.find((member) => member.id === id) ?? { id, name: "?", gcash: "" }
}

export function memberName(trip: Trip, id: string) {
  return memberOf(trip, id).name
}

export function gcashOf(trip: Trip, id: string) {
  return memberOf(trip, id).gcash || ""
}

export function isTreasurer(state: Pick<AppState, "as">, trip: Trip) {
  return state.as === trip.treasurer
}

export function isActiveMember(trip: Trip, memberId: string) {
  return activeMembers(trip).some((member) => member.id === memberId)
}

export function canEditExpense(state: Pick<AppState, "as">, trip: Trip, expense: Expense) {
  if (!isActiveMember(trip, state.as) && !isTreasurer(state, trip)) return false
  if (expense.status === "approved" && expense.pendingEdit) return false
  if (isTreasurer(state, trip)) return true
  if (expense.status === "approved") return isActiveMember(trip, state.as)
  return expense.addedBy === state.as
}

export function canDeleteExpense(state: Pick<AppState, "as">, trip: Trip, expense: Expense) {
  if (!isActiveMember(trip, state.as) && !isTreasurer(state, trip)) return false
  if (expense.status === "approved" && expense.pendingEdit) return false
  return isTreasurer(state, trip) || expense.addedBy === state.as
}

export function canReviewExpenseEdit(state: Pick<AppState, "as">, trip: Trip, expense: Expense) {
  if (expense.status !== "approved" || !expense.pendingEdit) return false
  return isTreasurer(state, trip) || expense.addedBy === state.as
}

export function activeTrip(state: AppState) {
  return state.lakads.find((trip) => trip.id === state.activeId) ?? null
}

export function initial(name: string) {
  return (Array.from(String(name || "?").trim())[0] || "?").toUpperCase()
}

export function digits(value: string) {
  return String(value || "").replace(/[^\d+]/g, "")
}

export function newItemDraft(trip: Trip, eaters?: string[]): ItemDraft {
  return { name: "", price: "", eaters: eaters ?? activeMembers(trip).map((member) => member.id) }
}

export function newExpenseDraft(trip: Trip, payer: string): ExpenseDraft {
  const participants = activeMembers(trip).map((member) => member.id)
  return {
    title: "",
    amount: "",
    sc: false,
    payer,
    method: "even",
    ex: [],
    items: [newItemDraft(trip, participants)],
    receipt: "",
    note: "",
    participants,
    customKind: "share",
    custom: {},
    treats: [],
    payers: [{ id: payer, amount: "" }],
    discounts: {},
  }
}

function presentAt(trip: Trip, at?: number) {
  const created = at ?? 0
  const ids = trip.members
    .filter((member) => {
      if (member.joinedAt && member.joinedAt > created) return false
      if (member.leftAt && member.leftAt <= created) return false
      return true
    })
    .map((member) => member.id)
  return ids.length ? ids : trip.members.map((member) => member.id)
}

export function editExpenseDraft(trip: Trip, expense: Expense, viewerId?: string): ExpenseDraft {
  const proposal = expense.pendingEdit
  const source =
    expense.status === "approved" && proposal && viewerId && proposal.editedBy === viewerId ? proposal : expense
  const legacy = source.splitVersion !== 2
  const roster = source.participants?.length ? source.participants.slice() : presentAt(trip, expense.at)
  let method = source.method
  let participants = roster
  let treats: TreatDraft[] = (source.treats || []).map((treat) => ({
    id: treat.id,
    sponsors: treat.sponsors?.slice() || [],
    amount: treat.amount != null ? plainFromCents(treat.amount) : "",
  }))
  if (legacy && source.method === "exclude") {
    method = "even"
    participants = roster.filter((id) => !source.ex.includes(id))
  } else if (legacy && source.method === "libre") {
    method = "even"
    treats = source.ex.map((id) => ({ id, sponsors: [], amount: "" }))
  } else if (legacy && source.method !== "item") {
    method = "even"
  }
  const custom: Record<string, string> = {}
  if (source.custom) {
    Object.keys(source.custom).forEach((id) => {
      const value = source.custom![id]
      custom[id] = source.customKind === "amount" ? plainFromCents(value) : String(value / (source.customKind === "percent" ? 100 : 1))
    })
  }
  const discounts: Record<string, string> = {}
  ;(source.discounts || []).forEach((row) => {
    discounts[row.id] = plainFromCents(row.amount)
  })
  return {
    id: expense.id,
    title: source.title,
    amount: source.method === "item" ? "" : plainFromCents(source.amount),
    sc: source.sc,
    payer: source.payer,
    method,
    ex: source.ex.slice(),
    items:
      source.method === "item"
        ? source.items.map((item) => ({
            name: item.name,
            price: plainFromCents(item.price),
            eaters: item.eaters.slice(),
          }))
        : [newItemDraft(trip, participants)],
    receipt: "",
    note: "",
    participants,
    customKind: source.customKind || "share",
    custom,
    treats,
    payers: source.payers?.length
      ? source.payers.map((row) => ({ id: row.id, amount: plainFromCents(row.amount) }))
      : [{ id: source.payer, amount: "" }],
    discounts,
    keepLegacy: legacy,
    ...photoDraftFields(expense),
  }
}

export function photosOf(
  expense: Pick<Expense, "photos" | "photoUrl" | "photoType"> | Pick<ExpenseDraft, "photos" | "photoUrl" | "photoType">
): ExpensePhoto[] {
  if (Array.isArray(expense.photos) && expense.photos.length) {
    return expense.photos
      .filter((photo) => photo && typeof photo.url === "string" && photo.url)
      .slice(0, EXPENSE_PHOTO_CAP)
      .map((photo) => ({
        id: photo.id || "legacy",
        url: photo.url,
        ...(typeof photo.thumbUrl === "string" && photo.thumbUrl ? { thumbUrl: photo.thumbUrl } : {}),
        type: photo.type === "receipt" ? "receipt" : "memory",
      }))
  }
  if (expense.photoUrl) {
    return [
      {
        id: "legacy",
        url: expense.photoUrl,
        type: expense.photoType === "receipt" ? "receipt" : "memory",
      },
    ]
  }
  return []
}

export function thumbnailOf(
  expense: Pick<Expense, "photos" | "photoUrl" | "photoType" | "photoThumbId"> | Pick<ExpenseDraft, "photos" | "photoUrl" | "photoType" | "photoThumbId">
): ExpensePhoto | null {
  const photos = photosOf(expense)
  if (!photos.length) return null
  return photos.find((photo) => photo.id === expense.photoThumbId) ?? photos[0]
}

export function photoDraftFields(
  expense:
    | Pick<Expense, "photos" | "photoUrl" | "photoType" | "photoThumbId">
    | Pick<ExpenseDraft, "photos" | "photoUrl" | "photoType" | "photoThumbId">
): Pick<ExpenseDraft, "photos" | "photoThumbId" | "photoUrl" | "photoType"> {
  const photos = photosOf(expense)
  const thumb = thumbnailOf({ ...expense, photos })
  if (!thumb) return {}
  return {
    photos,
    photoThumbId: thumb.id,
    photoUrl: thumb.url,
    photoType: thumb.type,
  }
}

function plainFromCents(cents: number) {
  const value = Math.abs(Math.round(cents || 0))
  const leftover = value % 100
  return String(Math.floor(value / 100)) + (leftover ? "." + String(leftover).padStart(2, "0") : "")
}
