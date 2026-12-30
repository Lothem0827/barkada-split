import { explainMemberBalance } from "@/lib/calc"
import { t } from "@/lib/i18n"
import {
  activeMembers,
  nameKey,
  type ActivityLogItem,
  type CrownPass,
  type EmergencyLogEntry,
  type Expense,
  type ExpenseEditProposal,
  type ExpenseEditRejection,
  type Item,
  type Lang,
  type Member,
  type Nudge,
  type Payment,
  type PayerPart,
  type PersonDiscount,
  type SeatRequest,
  type SplitFields,
  type TreatGift,
  type Trip,
} from "@/lib/types"

export const MEMBER_ALIAS_CAP = 100

export type SeatRestoreErrorCode =
  | "not_allowed"
  | "old_missing"
  | "old_not_removed"
  | "source_missing"
  | "source_not_active"
  | "source_required"
  | "name_taken"
  | "treasurer_guard"
  | "collision"

export type SeatRestoreFailure = {
  ok: false
  code: SeatRestoreErrorCode
  detail?: string
}

export type SeatRestoreOptions = {
  /** Allow merging a duplicate into a seat that is already active (recovery path). */
  allowActiveTarget?: boolean
}

export type SeatRestorePlan = {
  oldMember: Member
  sourceMember: Member | null
  keepUid: string | null
  adoptedSourceUid: boolean
  retireSourceUid: string | null
  oldExpenseCount: number
  movedExpenseCount: number
  movedPaymentCount: number
  movedNudgeCount: number
  oldBalance: number
  sourceBalance: number
}

export type SeatRestoreResult =
  { ok: true; trip: Trip; plan: SeatRestorePlan } | SeatRestoreFailure

type IdMap = (id: string) => string

function cleanUid(member: Member | null | undefined) {
  const uid = member?.claimedByUid?.trim() || ""
  return uid || null
}

function validAliasId(id: string) {
  return /^[A-Za-z0-9_-]{1,40}$/.test(id)
}

export function canonicalMemberAliases(
  ...maps: Array<Record<string, string> | undefined>
): Record<string, string> {
  const raw: Record<string, string> = {}
  for (const map of maps) {
    for (const [from, to] of Object.entries(map || {})) {
      if (!validAliasId(from) || !validAliasId(to) || from === to) continue
      raw[from] = to
    }
  }
  const out: Record<string, string> = {}
  for (const key of Object.keys(raw).slice(0, MEMBER_ALIAS_CAP)) {
    let target = key
    const seen = new Set<string>()
    while (raw[target] && !seen.has(target)) {
      seen.add(target)
      target = raw[target]
    }
    if (target !== key) out[key] = target
  }
  return out
}

/** Later maps win when the same retired seat maps to different survivors. */
export function mergeMemberAliasMaps(
  local?: Record<string, string>,
  remote?: Record<string, string>
): Record<string, string> {
  return canonicalMemberAliases(local, remote)
}

function withMemberAlias(
  existing: Record<string, string> | undefined,
  sourceId: string,
  targetId: string
): Record<string, string> {
  const next: Record<string, string> = { ...(existing || {}) }
  delete next[targetId]
  for (const key of Object.keys(next)) {
    if (next[key] === sourceId) next[key] = targetId
  }
  next[sourceId] = targetId
  return canonicalMemberAliases(next)
}

function remapIds(ids: string[] | undefined, map: IdMap): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const id of ids || []) {
    const next = map(id)
    if (seen.has(next)) continue
    seen.add(next)
    out.push(next)
  }
  return out
}

function remapItems(items: Item[], map: IdMap): Item[] {
  return items.map((item) => ({ ...item, eaters: remapIds(item.eaters, map) }))
}

function remapPayers(rows: PayerPart[], map: IdMap): PayerPart[] {
  const order: string[] = []
  const sums = new Map<string, number>()
  for (const row of rows) {
    const id = map(row.id)
    if (!sums.has(id)) order.push(id)
    sums.set(id, (sums.get(id) || 0) + row.amount)
  }
  return order.map((id) => ({ id, amount: sums.get(id) || 0 }))
}

function remapDiscounts(rows: PersonDiscount[], map: IdMap): PersonDiscount[] {
  const order: string[] = []
  const sums = new Map<string, number>()
  for (const row of rows) {
    const id = map(row.id)
    if (!sums.has(id)) order.push(id)
    sums.set(id, (sums.get(id) || 0) + row.amount)
  }
  return order.map((id) => ({ id, amount: sums.get(id) || 0 }))
}

function remapCustom(
  custom: Record<string, number>,
  map: IdMap
): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [id, value] of Object.entries(custom)) {
    const next = map(id)
    out[next] = (out[next] || 0) + value
  }
  return out
}

function remapTreats(treats: TreatGift[], map: IdMap): TreatGift[] {
  const out: TreatGift[] = []
  const index = new Map<string, number>()
  for (const treat of treats) {
    const id = map(treat.id)
    const sponsors = treat.sponsors
      ? remapIds(treat.sponsors, map).filter((sponsor) => sponsor !== id)
      : undefined
    const at = index.get(id)
    if (at === undefined) {
      index.set(id, out.length)
      const row: TreatGift = { id }
      if (sponsors) row.sponsors = sponsors
      if (treat.amount != null) row.amount = treat.amount
      out.push(row)
      continue
    }
    const row = out[at]
    if (sponsors)
      row.sponsors = Array.from(new Set([...(row.sponsors || []), ...sponsors]))
    if (row.amount != null && treat.amount != null) row.amount += treat.amount
    else if (treat.amount == null) delete row.amount
  }
  return out
}

function remapSplitFields<T extends SplitFields>(row: T, map: IdMap): T {
  const next = { ...row }
  if (row.participants) next.participants = remapIds(row.participants, map)
  if (row.custom) next.custom = remapCustom(row.custom, map)
  if (row.payers) next.payers = remapPayers(row.payers, map)
  if (row.treats) next.treats = remapTreats(row.treats, map)
  if (row.discounts) next.discounts = remapDiscounts(row.discounts, map)
  return next
}

function remapProposal(
  proposal: ExpenseEditProposal,
  map: IdMap
): ExpenseEditProposal {
  const next = remapSplitFields({ ...proposal }, map)
  next.payer = map(proposal.payer)
  next.ex = remapIds(proposal.ex, map)
  next.items = remapItems(proposal.items, map)
  next.editedBy = map(proposal.editedBy)
  return next
}

function remapRejection(
  rejection: ExpenseEditRejection,
  map: IdMap
): ExpenseEditRejection {
  return {
    ...rejection,
    editedBy: map(rejection.editedBy),
    rejectedBy: map(rejection.rejectedBy),
  }
}

function remapExpense(expense: Expense, map: IdMap): Expense {
  const next = remapSplitFields({ ...expense }, map)
  next.payer = map(expense.payer)
  next.ex = remapIds(expense.ex, map)
  next.items = remapItems(expense.items, map)
  next.addedBy = map(expense.addedBy)
  if (expense.pendingEdit)
    next.pendingEdit = remapProposal(expense.pendingEdit, map)
  if (expense.rejectedEdit)
    next.rejectedEdit = remapRejection(expense.rejectedEdit, map)
  if (expense.edits)
    next.edits = expense.edits.map((edit) => ({ ...edit, by: map(edit.by) }))
  return next
}

function remapPayment(payment: Payment, map: IdMap): Payment {
  return { ...payment, from: map(payment.from), to: map(payment.to) }
}

function remapNudge(nudge: Nudge, map: IdMap): Nudge {
  return { ...nudge, from: map(nudge.from), to: map(nudge.to) }
}

function remapSeatRequest(request: SeatRequest, map: IdMap): SeatRequest {
  const next: SeatRequest = { ...request }
  if (request.removedMemberId)
    next.removedMemberId = map(request.removedMemberId)
  if (request.memberId) next.memberId = map(request.memberId)
  return next
}

function remapCrownPass(
  pass: CrownPass | undefined,
  map: IdMap
): CrownPass | undefined {
  if (!pass) return undefined
  const fromMemberId = map(pass.fromMemberId)
  const toMemberId = map(pass.toMemberId)
  if (fromMemberId === toMemberId) return undefined
  const next: CrownPass = { ...pass, fromMemberId, toMemberId }
  if (pass.decidedBy) next.decidedBy = map(pass.decidedBy)
  return next
}

function remapEmergencyLog(
  entry: EmergencyLogEntry,
  map: IdMap
): EmergencyLogEntry {
  const next: EmergencyLogEntry = {
    ...entry,
    actorMemberId: map(entry.actorMemberId),
  }
  if (entry.memberId) next.memberId = map(entry.memberId)
  if (entry.treasurerId) next.treasurerId = map(entry.treasurerId)
  return next
}

function remapActivity(item: ActivityLogItem, map: IdMap): ActivityLogItem {
  if (!item.actorId) return item
  return { ...item, actorId: map(item.actorId) }
}

/**
 * Rewrite member references through a persisted merge alias map. Active source
 * members are dropped so stale devices can't resurrect a merged seat; removed
 * source tombstones stay so their account is still recognized as removed.
 */
export function applyMemberAliasesToTrip(
  trip: Trip,
  rawAliases: Record<string, string> | undefined
): Trip {
  const aliases = canonicalMemberAliases(rawAliases)
  if (!Object.keys(aliases).length) return trip
  const map: IdMap = (id) => aliases[id] || id

  const members = trip.members.filter((member) => {
    const target = map(member.id)
    return target === member.id || !!member.leftAt
  })

  const payments = trip.payments
    .map((payment) => remapPayment(payment, map))
    .filter((payment) => payment.from !== payment.to)
  const nudges = (trip.nudges || [])
    .map((nudge) => remapNudge(nudge, map))
    .filter((nudge) => nudge.from !== nudge.to)
  const seatRequests = trip.seatRequests?.map((request) =>
    remapSeatRequest(request, map)
  )
  const emergencyLog = trip.emergencyLog?.map((entry) =>
    remapEmergencyLog(entry, map)
  )
  const activityLog = trip.activityLog?.map((item) => remapActivity(item, map))
  const crownPass = remapCrownPass(trip.crownPass, map)

  const next: Trip = {
    ...trip,
    treasurer: map(trip.treasurer),
    members,
    expenses: trip.expenses.map((expense) => remapExpense(expense, map)),
    payments,
    mergedMemberIds: aliases,
  }
  if (nudges.length || trip.nudges) next.nudges = nudges
  if (seatRequests) next.seatRequests = seatRequests
  if (emergencyLog) next.emergencyLog = emergencyLog
  if (activityLog) next.activityLog = activityLog
  if (crownPass) next.crownPass = crownPass
  else delete next.crownPass
  return next
}

function expenseFinancialIds(expense: Expense | ExpenseEditProposal) {
  const ids = new Set<string>()
  const split = expense as Partial<SplitFields>
  if ("payer" in expense && expense.payer) ids.add(expense.payer)
  for (const id of expense.ex || []) ids.add(id)
  for (const id of expense.items?.flatMap((item) => item.eaters) || [])
    ids.add(id)
  for (const id of split.participants || []) ids.add(id)
  for (const row of split.payers || []) ids.add(row.id)
  for (const id of Object.keys(split.custom || {})) ids.add(id)
  for (const treat of split.treats || []) {
    ids.add(treat.id)
    for (const sponsor of treat.sponsors || []) ids.add(sponsor)
  }
  for (const row of split.discounts || []) ids.add(row.id)
  return ids
}

function expenseMentions(expense: Expense, id: string) {
  if (expense.addedBy === id) return true
  if (expenseFinancialIds(expense).has(id)) return true
  if (expense.pendingEdit && expenseFinancialIds(expense.pendingEdit).has(id))
    return true
  return false
}

export function memberExpenseCount(
  trip: Pick<Trip, "expenses">,
  memberId: string
) {
  return trip.expenses.filter((expense) => expenseMentions(expense, memberId))
    .length
}

function findRestoreCollision(
  trip: Trip,
  oldId: string,
  sourceId: string
): string | null {
  for (const expense of trip.expenses) {
    if (expense.pendingEdit) {
      const pending = expenseFinancialIds(expense.pendingEdit)
      if (pending.has(oldId) && pending.has(sourceId))
        return `${expense.title} (pending edit)`
    }
    const ids = expenseFinancialIds(expense)
    if (ids.has(oldId) && ids.has(sourceId)) return expense.title
  }
  for (const payment of trip.payments) {
    if (
      (payment.from === oldId && payment.to === sourceId) ||
      (payment.from === sourceId && payment.to === oldId)
    ) {
      return "payment"
    }
  }
  for (const nudge of trip.nudges || []) {
    if (
      (nudge.from === oldId && nudge.to === sourceId) ||
      (nudge.from === sourceId && nudge.to === oldId)
    ) {
      return "nudge"
    }
  }
  return null
}

/** True for exact duplicate names and obvious rejoin labels like "Mel new", "Mel 2", or "Mel (old)". */
export function looksLikeDuplicateSeatName(oldName: string, otherName: string) {
  const a = nameKey(oldName)
  const b = nameKey(otherName)
  if (!a || !b) return false
  if (a === b) return true
  const extendsName = (short: string, long: string) =>
    long.startsWith(short) && /^[\s\d._\-()#]+/.test(long.slice(short.length))
  return extendsName(a, b) || extendsName(b, a)
}

export function suggestedRestoreSourceId(
  trip: Trip,
  oldMemberId: string
): string | null {
  const old = trip.members.find((member) => member.id === oldMemberId)
  if (!old) return null
  const active = activeMembers(trip).filter((member) => member.id !== old.id)
  const uid = cleanUid(old)
  if (uid) {
    const sameAccount = active.find((member) => cleanUid(member) === uid)
    if (sameAccount) return sameAccount.id
  }
  const exact = active.filter(
    (member) => nameKey(member.name) === nameKey(old.name)
  )
  if (exact.length === 1) return exact[0]!.id
  if (exact.length > 1) return null
  const similar = active.filter((member) =>
    looksLikeDuplicateSeatName(old.name, member.name)
  )
  return similar.length === 1 ? similar[0]!.id : null
}

export function buildSeatRestorePlan(
  trip: Trip,
  oldMemberId: string,
  sourceMemberId: string | null | undefined,
  actorId: string,
  options?: SeatRestoreOptions
): { ok: true; plan: SeatRestorePlan } | SeatRestoreFailure {
  if (actorId !== trip.treasurer) return { ok: false, code: "not_allowed" }
  const oldMember = trip.members.find((member) => member.id === oldMemberId)
  if (!oldMember) return { ok: false, code: "old_missing" }
  const oldRemoved = !!oldMember.leftAt
  if (!oldRemoved && !options?.allowActiveTarget) {
    return { ok: false, code: "old_not_removed" }
  }

  let sourceMember: Member | null = null
  if (sourceMemberId) {
    sourceMember =
      trip.members.find((member) => member.id === sourceMemberId) ?? null
    if (!sourceMember || sourceMember.id === oldMember.id)
      return { ok: false, code: "source_missing" }
    if (sourceMember.leftAt) return { ok: false, code: "source_not_active" }
  }
  if (!oldRemoved && !sourceMember) return { ok: false, code: "source_missing" }

  const oldUid = cleanUid(oldMember)
  const sourceUid = cleanUid(sourceMember)
  const keepUid = oldUid || sourceUid || null
  const adoptedSourceUid = !oldUid && !!sourceUid
  const retireSourceUid =
    sourceMember && sourceUid && sourceUid !== keepUid ? sourceUid : null

  const activeOthers = activeMembers(trip).filter(
    (member) => member.id !== sourceMember?.id && member.id !== oldMember.id
  )
  if (keepUid && activeOthers.some((member) => cleanUid(member) === keepUid)) {
    return { ok: false, code: "source_required" }
  }
  const sameName = activeOthers.find((member) =>
    looksLikeDuplicateSeatName(oldMember.name, member.name)
  )
  if (sameName) return { ok: false, code: "name_taken", detail: sameName.name }

  if (
    sourceMember &&
    trip.treasurer === sourceMember.id &&
    oldUid &&
    oldUid !== sourceUid
  ) {
    return { ok: false, code: "treasurer_guard" }
  }

  if (sourceMember) {
    const detail = findRestoreCollision(trip, oldMember.id, sourceMember.id)
    if (detail) return { ok: false, code: "collision", detail }
  }

  return {
    ok: true,
    plan: {
      oldMember,
      sourceMember,
      keepUid,
      adoptedSourceUid,
      retireSourceUid,
      oldExpenseCount: memberExpenseCount(trip, oldMember.id),
      movedExpenseCount: sourceMember
        ? memberExpenseCount(trip, sourceMember.id)
        : 0,
      movedPaymentCount: sourceMember
        ? trip.payments.filter(
            (payment) =>
              payment.from === sourceMember.id || payment.to === sourceMember.id
          ).length
        : 0,
      movedNudgeCount: sourceMember
        ? (trip.nudges || []).filter(
            (nudge) =>
              nudge.from === sourceMember.id || nudge.to === sourceMember.id
          ).length
        : 0,
      oldBalance: explainMemberBalance(trip, oldMember.id).netBalance,
      sourceBalance: sourceMember
        ? explainMemberBalance(trip, sourceMember.id).netBalance
        : 0,
    },
  }
}

export function applySeatRestore(
  trip: Trip,
  oldMemberId: string,
  sourceMemberId: string | null | undefined,
  actorId: string,
  now: number,
  options?: SeatRestoreOptions
): SeatRestoreResult {
  const checked = buildSeatRestorePlan(
    trip,
    oldMemberId,
    sourceMemberId,
    actorId,
    options
  )
  if (!checked.ok) return checked
  const { plan } = checked
  const old = plan.oldMember
  const source = plan.sourceMember
  const aliases = source
    ? withMemberAlias(trip.mergedMemberIds, source.id, old.id)
    : canonicalMemberAliases(trip.mergedMemberIds)

  const restoredOld: Member = { ...old }
  delete restoredOld.leftAt
  if (plan.keepUid) restoredOld.claimedByUid = plan.keepUid
  else delete restoredOld.claimedByUid
  if (!restoredOld.gcash && source?.gcash) restoredOld.gcash = source.gcash

  const members = trip.members.map((member) => {
    if (member.id === old.id) return restoredOld
    if (source && member.id === source.id && plan.retireSourceUid) {
      return { ...member, leftAt: now, claimedByUid: plan.retireSourceUid }
    }
    return member
  })

  const interim: Trip = { ...trip, members }
  if (Object.keys(aliases).length) interim.mergedMemberIds = aliases
  const remapped = applyMemberAliasesToTrip(interim, aliases)

  if (remapped.seatRequests?.length) {
    remapped.seatRequests = remapped.seatRequests.map((request) => {
      if (request.status !== "pending") return request
      if (plan.keepUid && request.requesterUid === plan.keepUid) {
        return { ...request, status: "approved" as const, resolvedAt: now }
      }
      if (
        request.kind === "join" &&
        request.memberId === old.id &&
        restoredOld.claimedByUid
      ) {
        return { ...request, status: "rejected" as const, resolvedAt: now }
      }
      return request
    })
  }

  return { ok: true, trip: remapped, plan }
}

export function seatRestoreErrorMessage(
  lang: Lang,
  failure: SeatRestoreFailure,
  oldName = ""
) {
  if (failure.code === "old_missing") return t(lang, "restoreErrOldMissing")
  if (failure.code === "old_not_removed")
    return t(lang, "restoreErrAlreadyActive")
  if (failure.code === "source_missing")
    return t(lang, "restoreErrSourceMissing")
  if (failure.code === "source_not_active")
    return t(lang, "restoreErrSourceInactive")
  if (failure.code === "source_required") {
    return t(lang, "restoreErrSourceRequired").replace(
      "{name}",
      oldName || t(lang, "memberGeneric")
    )
  }
  if (failure.code === "name_taken") {
    return t(lang, "restoreErrNameTaken").replace(
      "{name}",
      failure.detail || oldName || t(lang, "memberGeneric")
    )
  }
  if (failure.code === "treasurer_guard") return t(lang, "restoreErrTreasurer")
  if (failure.code === "collision") {
    const detail =
      failure.detail === "payment"
        ? t(lang, "restoreDetailPayment")
        : failure.detail === "nudge"
          ? t(lang, "restoreDetailNudge")
          : failure.detail || ""
    return t(lang, "restoreErrCollision").replace("{detail}", detail)
  }
  return t(lang, "restoreErrNotAllowed")
}
