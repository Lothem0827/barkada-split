import assert from "node:assert/strict"
import { bindSeat, matchesGcashLast4, profileFromClaimedSeats, seatStatus } from "../lib/claim.ts"
import { isValidGcash, sanitizeGcash } from "../lib/gcash.ts"
import { balances, canMemberLeaveTrip, distribute, explainMemberBalance, getTripDeleteStatus, lvl, memberCanRemove, parsePeso, peso, sharesOf, totalOf, transfers, wrappedStats, type DraftExpense } from "../lib/calc.ts"
import {
  applyExpenseEditToTrip,
  approveExpenseEditOnTrip,
  dismissEditRejectionOnTrip,
  rejectExpenseEditOnTrip,
  visibleEditRejection,
} from "../lib/expense-edit.ts"
import { hydrateState } from "../lib/hydrate.ts"
import { clearPendingExpenseIds, pendingExpenseIds, trackExpenseChanges } from "../lib/expense-sync.ts"
import { expenseIdFromSlug, expenseSummaryPath, parseExpenseSummaryPath, tripPath } from "../lib/expense-route.ts"
import { inviteUrl, isJoinCode, joinPath, joinTargetFromInput, makeJoinCode, normalizeJoinCode, parseJoinCodeFromInput } from "../lib/join-code.ts"
import { encode } from "uqr"
import {
  commitNames,
  hasNameSeparator,
  recentBarkadaNames,
  splitNameDraft,
  titleCaseName,
  titleCaseText,
} from "../lib/member-names.ts"
import { sulkMeta, t, takenNicknameMessage } from "../lib/i18n.ts"
import { classifyLinkGoogleError, interpretRemoteTripQuery, oauthErrorFromUrl } from "../lib/supabase.ts"
import { flushTripWith } from "../lib/flush-trip.ts"
import { isNetworkFailureReason } from "../lib/sync-failure.ts"
import { incomingExpenseNotices } from "../lib/sync-notify.ts"
import { buildTripPushEvents, normalizePushPrefs } from "../lib/push-notify.ts"
import { parseTripDeepLink } from "../lib/push-links.ts"
import { activeIndexFor, stepIndex, swipeDirection } from "../lib/swipe.ts"
import {
  applyInstallmentSent,
  applyUndoPayment,
  canCancelSent,
  canConfirmPayment,
  canConfirmTransfer,
  canCopyTransfer,
  canMarkTransferSent,
  canNudgeTransfer,
  canRevertConfirmed,
  hatianViewerRole,
  installmentAmountError,
  makeFakeNewsNudge,
  pendingAmountFor,
} from "../lib/payments.ts"
import { fakeNewsReminder, reminder, sampleReminder } from "../lib/reminders.ts"
import {
  cycleWrappedRoast,
  getExpenseReaction,
  getHeroCommentary,
  getMascotAvatar,
  getWrappedVerdict,
  pendingQueueCount,
  personaMood,
  signTaliNudge,
  TALI_NUDGE_SIGNATURE,
  wrappedRoastSeed,
} from "../lib/companion-ai.ts"
import { homeAttention, homeSeat, homeTotals, isActiveTrip, isSettledTrip, owedByTrip } from "../lib/home-dashboard.ts"
import {
  applySeatRestore,
  buildSeatRestorePlan,
  canonicalMemberAliases,
  looksLikeDuplicateSeatName,
  memberExpenseCount,
  mergeMemberAliasMaps,
  seatRestoreErrorMessage,
  suggestedRestoreSourceId,
} from "../lib/member-restore.ts"
import { seed } from "../lib/seed.ts"
import {
  activityAgo,
  activityResiboText,
  isDramaticActivity,
  mergeActivityLog,
  tripActivityLog,
  unreadActivityCount,
  wrappedShareText,
} from "../lib/activity.ts"
import { baselineOf, flushPayload, hasUnsyncedRows, mergeCrownPass, mergeTrip, shouldClearDirty } from "../lib/merge-trip.ts"
import { useBarkadaStore } from "../lib/store.tsx"
import { expenseThumbUrl, getTripCoverPhoto, getTripCoverThumbUrl, memoryPhotosOf, thumbUrlFor } from "../lib/image-utils.ts"
import { wrappedShareOfTrip, wrappedStorySlides } from "../lib/wrapped-story.ts"
import { exportTrip, importTrip, sanitizeTrip } from "../lib/snapshot.ts"
import {
  ACTIVITY_LOG_CAP,
  AVATARS,
  EXPENSE_PHOTO_CAP,
  DAY,
  NUDGE_COOLDOWN_MAX_MS,
  NUDGE_COOLDOWN_MS,
  PERSONAS,
  SULK_START_DEFAULT_DAYS,
  nudgeCooldownForTrip,
  sanitizeNudgeCooldown,
  sanitizeSulkStartDays,
  sulkLevel,
  sulkStartForTrip,
  ackEmergencyLog,
  activeMembers,
  appendEmergencyLog,
  logActivity,
  collectUniqueNicknames,
  emptyState,
  emergencyLogOf,
  unackedCrownPass,
  findTakenMember,
  findTakenName,
  canEditExpense,
  canReviewExpenseEdit,
  crownPassState,
  isCrownPassPendingFor,
  isRemovedViewer,
  resolveViewerSeat,
  viewerRemovedFromTrip,
  gcashOf,
  memberName,
  nameKey,
  hasCooldownNudge,
  nudgeCooldownRemainingMs,
  resolvePairNudges,
  sanitizeProfile,
  syncProfileToClaimedMembers,
  photoDraftFields,
  photosOf,
  thumbnailOf,
  type Expense,
  type Nudge,
  type Trip,
} from "../lib/types.ts"

function checkTrip(trip: Trip, label: string, now = Date.now()) {
  const bals = balances(trip)
  const sum = Object.values(bals).reduce((a, b) => a + b, 0)
  assert.equal(sum, 0, `${label}: balances sum to 0`)

  for (const expense of trip.expenses) {
    const shares = sharesOf(trip, expense)
    const total = Object.values(shares).reduce((a, b) => a + b, 0)
    assert.equal(total, totalOf(expense), `${label}: shares of "${expense.title}" sum to total`)
    for (const value of Object.values(shares)) {
      assert.ok(Number.isInteger(value) && value >= 0, `${label}: integer shares`)
    }
  }

  const left = { ...bals }
  for (const row of transfers(trip)) {
    assert.ok(row.amount > 0 && Number.isInteger(row.amount))
    left[row.from] += row.amount
    left[row.to] -= row.amount
  }
  for (const [id, value] of Object.entries(left)) {
    assert.equal(value, 0, `${label}: transfers clear ${id}`)
  }

  const back = importTrip(exportTrip(trip))
  assert.deepEqual(back, trip, `${label}: import(export(trip)) round-trips`)
  wrappedStats(trip, now)

  for (const member of trip.members) {
    const math = explainMemberBalance(trip, member.id)
    assert.equal(math.netBalance, bals[member.id], `${label}: math net ${member.id}`)
    assert.equal(
      math.totalPaidByMe - math.totalMyConsumption + math.confirmedSentByMe - math.confirmedReceivedByMe,
      math.netBalance,
      `${label}: math identity ${member.id}`,
    )
  }
}

const state = seed()
for (const trip of state.lakads) checkTrip(trip, trip.name)
{
  const palsMath = explainMemberBalance(state.lakads[0], "pals")
  const cake = palsMath.lineItems.find((item) => item.id === "e4")
  assert.equal(cake?.isLibreForMe, true)
  assert.equal(
    palsMath.lineItems.some((item) => item.id === "e6"),
    false,
  )
}
console.log("ok  seed trips: balances, shares, transfers, round-trip")

const empty: Trip = {
  id: "t-empty",
  joinCode: "EMPT-00",
  name: "Empty",
  treasurer: "a",
  gcash: "",
  open: false,
  roundTo: 0,
  members: [{ id: "a", name: "A", gcash: "" }],
  expenses: [],
  payments: [],
}
const stats = wrappedStats(empty, Date.now())
assert.equal(stats.total, 0)
assert.equal(stats.financier, null)
checkTrip(empty, "empty trip")
const noPay: Trip = { ...state.lakads[0], payments: [] }
checkTrip(noPay, "no payments")
console.log("ok  wrappedStats on 0 expenses / 0 payments")

{
  const emptySlides = wrappedStorySlides(empty, Date.now())
  assert.deepEqual(emptySlides, ["intro", "bigNumber", "memories", "verdict", "receipt"])
  const demoSlides = wrappedStorySlides(state.lakads[0]!, Date.now())
  assert.equal(demoSlides[0], "intro")
  assert.equal(demoSlides.at(-1), "receipt")
  assert.ok(demoSlides.includes("financier"))
  assert.ok(demoSlides.includes("tampo"))
  assert.equal(wrappedShareOfTrip(50, 200), 25)
  console.log("ok  wrapped story slides skip empty awards")
}

function rnd(n: number) {
  return Math.floor(Math.random() * n)
}

for (let k = 0; k < 400; k++) {
  const n = 1 + rnd(8)
  const members = Array.from({ length: n }, (_, i) => ({ id: "m" + i, name: "M" + i, gcash: "" }))
  const ids = members.map((member) => member.id)
  const methods = ["even", "item", "exclude", "libre"] as const
  const expenses = Array.from({ length: rnd(12) }, (_, i) => {
    const method = methods[rnd(4)]
    const items =
      method === "item"
        ? Array.from({ length: 1 + rnd(5) }, (_, j) => ({
            name: "i" + j,
            price: 1 + rnd(500000),
            eaters: ids.filter(() => Math.random() < 0.6),
          }))
        : []
    const amount = method === "item" ? items.reduce((sum, item) => sum + item.price, 0) : 1 + rnd(10_000_000)
    return {
      id: "e" + i,
      title: "E" + i,
      amount,
      sc: Math.random() < 0.4,
      payer: ids[rnd(n)],
      method,
      ex: method === "exclude" || method === "libre" ? [ids[rnd(n)]] : [],
      items,
      addedBy: ids[0],
      status: Math.random() < 0.85 ? ("approved" as const) : ("pending" as const),
      ts: Date.now() - rnd(30) * 86_400_000,
    }
  })
  const payments =
    n > 1
      ? Array.from({ length: rnd(4) }, (_, i) => {
          const from = rnd(n)
          const to = (from + 1 + rnd(n - 1)) % n
          return {
            id: "p" + i,
            from: ids[from],
            to: ids[to],
            amount: 1 + rnd(100000),
            status: Math.random() < 0.7 ? ("confirmed" as const) : ("sent" as const),
            ts: Date.now() - rnd(20) * 86_400_000,
            daysLate: rnd(15),
          }
        })
      : []
  const trip: Trip = {
    id: "t" + k,
    joinCode: "FUZZ-00",
    name: "Fuzz",
    treasurer: ids[0],
    gcash: "",
    open: false,
    roundTo: ([0, 100, 500] as const)[rnd(3)],
    members,
    expenses,
    payments,
  }
  checkTrip(trip, "fuzz " + k)
}
console.log("ok  400 randomized trips")

const split = distribute(100, { a: 1, b: 1, c: 1 })
assert.equal(split.a, 34)
assert.equal(split.b, 33)
assert.equal(split.c, 33)
assert.equal(split.a + split.b + split.c, 100)
assert.equal(parsePeso("1,250.5"), 125050)
assert.ok(Number.isNaN(parsePeso("12.345")))
assert.equal(peso(123456789), "₱1,234,567.89")
assert.equal(sanitizeGcash("abc0917-555-0142"), "0917-555-0142")
assert.equal(isValidGcash(""), true)
assert.equal(isValidGcash("09175550142"), true)
assert.equal(isValidGcash("+639175550142"), true)
assert.equal(isValidGcash("abc"), false)
{
  function owedTrip(cents: number, roundTo: 0 | 100 | 500): Trip {
    return {
      id: "t-round",
      joinCode: "RNDD-00",
      name: "Round",
      treasurer: "a",
      gcash: "",
      open: false,
      roundTo,
      members: [
        { id: "a", name: "A", gcash: "" },
        { id: "b", name: "B", gcash: "" },
      ],
      expenses: [
        {
          id: "e1",
          title: "x",
          amount: cents * 2,
          sc: false,
          payer: "a",
          method: "even",
          ex: [],
          items: [],
          addedBy: "a",
          status: "approved",
          ts: 1,
        },
      ],
      payments: [],
    }
  }
  const keep = transfers(owedTrip(200, 500))[0]
  assert.equal(keep.amount, 200)
  assert.equal(keep.pay, 200)
  assert.equal(keep.roundingDiff, 0)
  const up = transfers(owedTrip(300, 500))[0]
  assert.equal(up.amount, 300)
  assert.equal(up.pay, 500)
  assert.equal(up.exactAmount, 300)
  assert.equal(up.roundingDiff, 200)
}
console.log("ok  money helpers")

assert.throws(() => importTrip("not a code at all"))
assert.throws(() => importTrip(btoa("%7B%22id%22%3A1%7D")))
const evil = structuredClone(state.lakads[0])
evil.members[0].name = "<img src=x onerror=alert(1)>"
const imported = importTrip(exportTrip(evil))
assert.equal(imported.members[0].name, "<img src=x onerror=alert(1)>")
const badPayer = structuredClone(state.lakads[0])
badPayer.expenses[0].payer = "ghost"
assert.throws(() => importTrip(exportTrip(badPayer)))
console.log("ok  import validation")

const trip0 = state.lakads[0]
assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 13, 14, 99].map((days) => lvl(days)), [0, 0, 1, 1, 2, 2, 2, 3, 3, 4, 4])
const transfer0 = transfers(trip0)[0]
for (const persona of ["default", "conyo", "tita", "corporate", "guilttrip"] as const) {
  const msg = reminder(trip0, transfer0, persona, "tl", Date.now())
  assert.ok(msg.length > 20 && !/\{\w+\}/.test(msg), "reminder filled: " + persona)
}
console.log("ok  sulk meter + reminders")

{
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7, 13, 14, 99].map((days) => sulkLevel(days)),
    [0, 0, 1, 1, 2, 2, 2, 3, 3, 4, 4]
  )
  assert.equal(sulkLevel(4, 3), 3)
  assert.equal(sulkLevel(2, 3), 2)
  assert.equal(sulkLevel(4, 14), 1)
  assert.equal(sulkLevel(14, 14), 3)
  assert.equal(sulkLevel(28, 14), 4)
  assert.equal(sulkLevel(29, 30), 2)
  assert.equal(sulkLevel(30, 30), 3)
  assert.equal(sulkLevel(60, 30), 4)
  for (const start of [3, 7, 14, 30]) {
    for (const days of [0, 1, 2, 4, 7, 14, 30, 60]) {
      assert.equal(lvl(days, start), sulkLevel(days, start))
      assert.equal(sulkMeta("en", days, start).level, sulkLevel(days, start))
    }
  }
  assert.equal(sulkMeta("en", 4).level, 2)
  assert.equal(sulkMeta("en", 4, 3).level, 3)

  assert.equal(sanitizeSulkStartDays(undefined), SULK_START_DEFAULT_DAYS)
  assert.equal(sanitizeSulkStartDays("14"), SULK_START_DEFAULT_DAYS)
  assert.equal(sanitizeSulkStartDays(Number.NaN), SULK_START_DEFAULT_DAYS)
  assert.equal(sanitizeSulkStartDays(12), 14)
  assert.equal(sanitizeSulkStartDays(100), 30)
  assert.equal(sanitizeSulkStartDays(7), 7)
  assert.equal(sulkStartForTrip({}), SULK_START_DEFAULT_DAYS)
  assert.equal(sulkStartForTrip({ sulkStartDays: 14 }), 14)

  const now = Date.parse("2026-12-29T12:00:00Z")
  const owedBase: Trip = {
    id: "t-sulk-reminder",
    joinCode: "SULK-26",
    name: "Sulk reminder",
    treasurer: "a",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "a", name: "Ana", gcash: "" },
      { id: "b", name: "Ben", gcash: "" },
    ],
    expenses: [
      {
        id: "e1",
        title: "Food",
        amount: 100000,
        sc: false,
        payer: "a",
        method: "even",
        ex: [],
        items: [],
        addedBy: "a",
        status: "approved",
        ts: now - 4 * DAY,
      },
    ],
    payments: [],
  }
  const owedTransfer = transfers(owedBase)[0]
  const defaultMsg = reminder(owedBase, owedTransfer, "default", "en", now)
  const strictMsg = reminder({ ...owedBase, sulkStartDays: 3 }, owedTransfer, "default", "en", now)
  assert.notEqual(defaultMsg, strictMsg)
  assert.ok(strictMsg.includes("4 days now"))

  const sulkSaved = sanitizeTrip({ ...owedBase, sulkStartDays: 12 })
  assert.equal(sulkSaved.sulkStartDays, 14)
  assert.equal(sanitizeTrip({ ...owedBase, sulkStartDays: 7 }).sulkStartDays, undefined)
  assert.equal(sanitizeTrip({ ...owedBase, sulkStartDays: "nope" }).sulkStartDays, undefined)
  const sulkRound = importTrip(exportTrip({ ...owedBase, sulkStartDays: 14 }))
  assert.equal(sulkRound.sulkStartDays, 14)
  const sulkHydrated = hydrateState({
    lakads: [{ ...owedBase, sulkStartDays: 14 }],
    activeId: owedBase.id,
    as: "a",
    syncBase: { [owedBase.id]: baselineOf({ ...owedBase, sulkStartDays: 14 }) },
  })
  assert.equal(sulkHydrated.lakads[0].sulkStartDays, 14)
  assert.equal(sulkHydrated.syncBase[owedBase.id].sulkStartDays, 14)
  const baseline = baselineOf(owedBase)
  const localSulk = { ...owedBase, sulkStartDays: 14 }
  const remoteSulk = { ...owedBase, sulkStartDays: 30 }
  assert.equal(mergeTrip(localSulk, owedBase, true, baseline).sulkStartDays, 14)
  assert.equal(mergeTrip(owedBase, remoteSulk, true, baseline).sulkStartDays, 30)
  assert.equal(mergeTrip(localSulk, remoteSulk, true, baseline).sulkStartDays, 14)
  assert.equal(mergeTrip({ ...localSulk, sulkStartDays: 7 }, owedBase, true, baseline).sulkStartDays, undefined)
  assert.equal(hasUnsyncedRows(localSulk, owedBase), true)
  assert.equal(hasUnsyncedRows({ ...owedBase, sulkStartDays: 7 }, owedBase), false)
  console.log("ok  sulk start days")
}

assert.equal(emptyState().onboarded, false)
assert.equal(emptyState().lakads.length, 0)
const migrated = hydrateState(
  { lakads: state.lakads, activeId: "t-siargao", as: "carl", tab: "gastos", lang: "en" },
  true
)
assert.equal(migrated.onboarded, true)
assert.equal(migrated.showTestTools, true)
const custom = hydrateState({ lakads: [{ ...state.lakads[0], id: "t-custom" }] }, true)
assert.equal(custom.onboarded, true)
assert.equal(custom.showTestTools, false)
assert.equal(hydrateState({ lakads: [] }, true).onboarded, false)
assert.ok(sampleReminder("tita", "en", "Migs").includes("Migs") && !/\{\w+\}/.test(sampleReminder("tita", "en", "Migs")))
assert.ok(sampleReminder("tita", "en").includes("Bea"))
console.log("ok  onboarding hydrate + sample reminder")

assert.equal(state.lakads[0].joinCode, "SIAR-26")
assert.equal(normalizeJoinCode("elyu26"), "ELYU-26")
{
  const first = makeJoinCode("Beach Trip", [])
  assert.equal(first, "BEAC-" + String(new Date().getFullYear()).slice(-2))
  const second = makeJoinCode("Beach Trip", [first])
  assert.notEqual(second, first)
  assert.ok(isJoinCode(second))
}
assert.ok(isJoinCode("ELYU-26"))
assert.equal(parseJoinCodeFromInput("https://app.example/join/ELYU-26"), "ELYU-26")
assert.equal(inviteUrl("ELYU-26", "https://app.example"), "https://app.example/join/ELYU-26")
assert.equal(inviteUrl("ELYU-26", "https://app.example", "m_jigs"), "https://app.example/join/ELYU-26?seat=m_jigs")
{
  const plain = joinTargetFromInput("https://app.example/join/ELYU-26")
  assert.equal(plain?.code, "ELYU-26")
  assert.equal(plain?.seat, undefined)
  const seated = joinTargetFromInput("https://app.example/join/ELYU-26?seat=m_jigs")
  assert.equal(seated?.code, "ELYU-26")
  assert.equal(seated?.seat, "m_jigs")
  assert.equal(joinTargetFromInput("  elyu26 ")?.code, "ELYU-26")
  assert.equal(joinTargetFromInput("https://app.example/join/nope"), null)
  assert.equal(joinPath("elyu26"), "/join/ELYU-26")
  assert.equal(joinPath("ELYU-26", "m jigs"), "/join/ELYU-26?seat=m%20jigs")
}
{
  const general = encode(inviteUrl("ELYU-26", "https://app.example"), { ecc: "M", border: 2 })
  const seated = encode(inviteUrl("ELYU-26", "https://app.example", "m_jigs"), { ecc: "M", border: 2 })
  assert.ok(general.size >= 21)
  assert.equal(general.data.length, general.size)
  assert.equal(general.data[0].length, general.size)
  assert.ok(seated.size >= 21)
}
const seeded = structuredClone(state.lakads[0])
const free = bindSeat(seeded, "mel", { name: "Mel", gcash: "0918", avatar: "😎" }, "uid-mel")
assert.equal(free.ok, true)
if (free.ok) {
  assert.equal(seatStatus(free.trip.members.find((m) => m.id === "mel")!, "uid-mel"), "mine")
  const denied = bindSeat(free.trip, "mel", { name: "Mel", gcash: "", avatar: "😎" }, "uid-other")
  assert.equal(denied.ok, false)
  if (!denied.ok) assert.equal(denied.reason, "locked")
}
const closedAdd = bindSeat(seeded, "new", { name: "Jigs", gcash: "", avatar: "😎" }, "uid-jigs")
assert.equal(closedAdd.ok, false)
const openTrip = { ...seeded, open: true }
const added = bindSeat(openTrip, "new", { name: "Jigs", gcash: "0917", avatar: "😎" }, "uid-jigs")
assert.equal(added.ok, true)
if (added.ok) assert.equal(added.trip.members.at(-1)?.claimedByUid, "uid-jigs")
assert.equal(matchesGcashLast4("0917 555 0101", "0101"), true)
assert.equal(matchesGcashLast4("0917 555 0101", "9999"), false)
assert.equal(matchesGcashLast4("091", "0091"), false)
{
  const empty = { name: "", gcash: "", avatar: "😎", bankNote: "" }
  const claimed = profileFromClaimedSeats(
    [
      {
        id: "t-cloud",
        joinCode: "CLD-26",
        name: "Cloud",
        treasurer: "j",
        gcash: "",
        open: false,
        roundTo: 0,
        members: [{ id: "j", name: "Jigs", gcash: "0917 555 0101", claimedByUid: "uid-jigs" }],
        expenses: [],
        payments: [],
      },
    ],
    "uid-jigs",
    empty
  )
  assert.equal(claimed.name, "Jigs")
  assert.equal(claimed.gcash, "0917 555 0101")
  assert.equal(profileFromClaimedSeats([], "uid-jigs", { ...empty, name: "Bea" }).name, "Bea")
}
console.log("ok  join codes + seat claim locks")

{
  const base: Trip = {
    id: "t-late",
    joinCode: "LATE-26",
    name: "Late",
    treasurer: "a",
    gcash: "",
    open: true,
    roundTo: 0,
    members: [
      { id: "a", name: "A", gcash: "" },
      { id: "b", name: "B", gcash: "" },
    ],
    expenses: [
      {
        id: "e1",
        title: "taxi",
        amount: 10000,
        sc: false,
        payer: "a",
        method: "even",
        ex: [],
        items: [],
        addedBy: "a",
        status: "approved",
        ts: 1,
      },
    ],
    payments: [],
  }
  const late = { ...base, members: [...base.members, { id: "c", name: "C", gcash: "", joinedAt: 2 }] }
  const even = late.expenses[0]
  assert.equal(even.method, "even")
  assert.deepEqual(even.ex, [])
  const futureShares = sharesOf(late, even)
  assert.equal(futureShares.c, undefined)
  assert.equal((futureShares.a || 0) + (futureShares.b || 0), 10000)
  const included = { ...base, members: [...base.members, { id: "c", name: "C", gcash: "" }] }
  const pastShares = sharesOf(included, included.expenses[0])
  assert.equal(pastShares.c, 3333)
  const libre = {
    ...late,
    expenses: [{ ...even, method: "libre" as const, ex: ["b"] }],
  }
  const libreShares = sharesOf(libre, libre.expenses[0])
  assert.equal(libreShares.c, undefined)
  assert.equal(libreShares.a, 10000)
  assert.deepEqual(libre.expenses[0].ex, ["b"])
  const after = { ...late, expenses: [{ ...even, id: "e2", at: 3 }] }
  const afterShares = sharesOf(after, after.expenses[0])
  assert.ok((afterShares.c || 0) > 0)
  const seated = bindSeat(base, "new", { name: "C", gcash: "", avatar: "😎" }, "uid-c")
  assert.equal(seated.ok, true)
  if (seated.ok) {
    const newbie = seated.trip.members.find((member) => member.name === "C")
    assert.ok(newbie?.joinedAt)
    assert.equal(sharesOf(seated.trip, seated.trip.expenses[0])[newbie!.id], undefined)
  }
  const merged = mergeTrip(late, included, true)
  assert.equal(merged.members.find((member) => member.id === "c")?.joinedAt, 2)
  assert.equal(sanitizeTrip(late).members.find((member) => member.id === "c")?.joinedAt, 2)
  console.log("ok  late-comer future vs past pantay")
}

function liveExpense(id: string, addedBy: string, ts: number): Expense {
  return {
    id,
    title: id,
    amount: 10000,
    sc: false,
    payer: addedBy,
    method: "even",
    ex: [],
    items: [],
    addedBy,
    status: "approved",
    ts,
  }
}

{
  const base: Trip = {
    id: "t-live",
    joinCode: "LIVE-26",
    name: "Live",
    treasurer: "carl",
    gcash: "",
    open: true,
    roundTo: 0,
    members: [
      { id: "carl", name: "Carl", gcash: "", claimedByUid: "uid-carl" },
      { id: "mel", name: "Mel", gcash: "", claimedByUid: "uid-mel" },
    ],
    expenses: [],
    payments: [],
  }
  const remote = { ...base, expenses: [liveExpense("e-old", "carl", 1)] }
  const staleLocal = { ...base, expenses: [liveExpense("e-old", "carl", 1)] }
  const currentLocal = {
    ...base,
    expenses: [liveExpense("e-old", "carl", 1), liveExpense("e-mel", "mel", 2)],
  }
  const ignoredStale = flushPayload(staleLocal, remote)
  const payload = flushPayload(currentLocal, remote)
  assert.ok(ignoredStale)
  assert.equal(ignoredStale.expenses.length, 1)
  assert.ok(payload)
  assert.equal(payload.expenses.map((expense) => expense.id).sort().join(","), "e-mel,e-old")
  assert.equal(shouldClearDirty(currentLocal, payload), true)
  assert.equal(shouldClearDirty(currentLocal, remote), false)

  const carlAdd = { ...base, expenses: [liveExpense("e-carl", "carl", 3)] }
  const melAdd = { ...base, expenses: [liveExpense("e-mel", "mel", 4)] }
  const union = mergeTrip(melAdd, carlAdd, true)
  assert.equal(union.expenses.map((expense) => expense.id).sort().join(","), "e-carl,e-mel")

  const pending = { ...liveExpense("e-pals", "mel", 10), status: "pending" as const, title: "halo" }
  const approved = { ...pending, status: "approved" as const }
  const edited = {
    ...pending,
    title: "halo-halo",
    amount: 25000,
    status: "pending" as const,
    ts: 10,
    edits: [{ ts: 20, by: "mel", note: "more ice" }],
  }
  const afterEdit = flushPayload({ ...base, expenses: [edited] }, { ...base, expenses: [approved] })
  assert.ok(afterEdit)
  assert.equal(afterEdit.expenses.length, 1)
  assert.equal(afterEdit.expenses[0]?.title, "halo-halo")
  assert.equal(afterEdit.expenses[0]?.status, "pending")
  assert.equal(shouldClearDirty({ ...base, expenses: [edited] }, { ...base, expenses: [approved] }), false)

  const carlDeleted = { ...base, expenses: [], deletedExpenseIds: ["e-pals"] }
  const palsStillHas = { ...base, expenses: [approved] }
  const afterDelete = flushPayload(carlDeleted, palsStillHas)
  assert.ok(afterDelete)
  assert.equal(afterDelete.expenses.length, 0)
  assert.ok(afterDelete.deletedExpenseIds?.includes("e-pals"))
  assert.equal(shouldClearDirty(carlDeleted, palsStillHas), false)
  assert.equal(shouldClearDirty(carlDeleted, afterDelete), true)
  const palsIncoming = mergeTrip(palsStillHas, afterDelete, false)
  assert.equal(palsIncoming.expenses.length, 0)

  const snap = importTrip(exportTrip(afterDelete))
  assert.equal(snap.expenses.length, 0)
  assert.ok(snap.deletedExpenseIds?.includes("e-pals"))
  console.log("ok  live flush payload + two-device expense union")
}

{
  const base: Trip = {
    id: "t-3way",
    joinCode: "THRE-26",
    name: "Three Way",
    treasurer: "carl",
    gcash: "",
    open: true,
    roundTo: 0,
    members: [
      { id: "carl", name: "Carl", gcash: "0917", claimedByUid: "uid-carl" },
      { id: "mel", name: "Mel", gcash: "", claimedByUid: "uid-mel" },
    ],
    expenses: [],
    payments: [],
  }
  const baseline = baselineOf(base)

  // Unrelated dirty local expense edit must not clobber remote rename/open/roundTo.
  const localExpense = { ...base, expenses: [liveExpense("e-local", "carl", 5)] }
  const remoteMeta = { ...base, name: "Renamed", open: false, roundTo: 500 as const }
  const mergedMeta = mergeTrip(localExpense, remoteMeta, true, baseline)
  assert.equal(mergedMeta.name, "Renamed")
  assert.equal(mergedMeta.open, false)
  assert.equal(mergedMeta.roundTo, 500)
  assert.equal(mergedMeta.expenses.length, 1)

  // Remote gcash/member edits propagate even while the local trip is dirty.
  const localDirty = { ...base, expenses: [liveExpense("e-local", "carl", 5)] }
  const remoteMember = {
    ...base,
    members: base.members.map((member) => (member.id === "mel" ? { ...member, gcash: "0918" } : member)),
  }
  assert.equal(
    mergeTrip(localDirty, remoteMember, true, baseline).members.find((member) => member.id === "mel")?.gcash,
    "0918"
  )

  // A stale local claimedByUid must not resurrect a seat the treasurer reset remotely.
  const localStaleClaim = {
    ...base,
    expenses: [liveExpense("e-local", "carl", 5)],
  }
  const remoteReset = {
    ...base,
    members: base.members.map((member) => (member.id === "mel" ? { ...member, claimedByUid: null } : member)),
  }
  assert.equal(
    mergeTrip(localStaleClaim, remoteReset, true, baseline).members.find((member) => member.id === "mel")?.claimedByUid ??
      null,
    null
  )

  // Local claim rebind (uid changed, remote unchanged) still uploads.
  const localRebind = {
    ...base,
    expenses: [liveExpense("e-local", "carl", 5)],
    members: base.members.map((member) => (member.id === "mel" ? { ...member, claimedByUid: "uid-new" } : member)),
  }
  assert.equal(
    mergeTrip(localRebind, base, true, baseline).members.find((member) => member.id === "mel")?.claimedByUid,
    "uid-new"
  )

  // Clean trip: remote is authoritative for member fields (no stale local override).
  const cleanLocal = { ...base }
  const cleanRemote = {
    ...base,
    members: base.members.map((member) =>
      member.id === "mel" ? { ...member, gcash: "0919", claimedByUid: null } : member
    ),
  }
  const cleanMerged = mergeTrip(cleanLocal, cleanRemote, false, baseline)
  assert.equal(cleanMerged.members.find((member) => member.id === "mel")?.gcash, "0919")
  assert.equal(cleanMerged.members.find((member) => member.id === "mel")?.claimedByUid, null)

  // Dirty tracking covers metadata/member/photo fields, not just expenses.
  const memberEdited = {
    ...base,
    members: base.members.map((member) => (member.id === "carl" ? { ...member, name: "Carlos" } : member)),
  }
  assert.equal(hasUnsyncedRows(memberEdited, base), true)
  assert.equal(shouldClearDirty(memberEdited, base), false)
  const renamed = { ...base, name: "New Name" }
  assert.equal(hasUnsyncedRows(renamed, base), true)
  const toggled = { ...base, open: false }
  assert.equal(hasUnsyncedRows(toggled, base), true)
  const photoSet = { ...base, wrappedPhotos: ["https://example.com/a.jpg"] }
  assert.equal(hasUnsyncedRows(photoSet, base), true)
  const cooldownMeta = { ...localExpense, nudgeCooldownMs: 120_000 }
  assert.equal(mergeTrip(cooldownMeta, remoteMeta, true, baseline).nudgeCooldownMs, 120_000)
  const remoteCooldown = { ...remoteMeta, nudgeCooldownMs: 120_000 }
  assert.equal(mergeTrip(localExpense, remoteCooldown, true, baseline).nudgeCooldownMs, 120_000)
  console.log("ok  3-way metadata/member merge + full dirty comparison")
}

{
  const base: Trip = {
    id: "t-remove",
    joinCode: "RMVE-26",
    name: "Remove",
    treasurer: "carl",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "carl", name: "Carl", gcash: "", claimedByUid: "uid-carl" },
      { id: "bea", name: "Bea", gcash: "", claimedByUid: "uid-bea" },
      { id: "mel", name: "Mel", gcash: "", claimedByUid: "uid-mel" },
    ],
    expenses: [],
    payments: [],
  }
  const baseline = baselineOf(base)
  // Treasurer device removes Bea (leftAt).
  const treasurerLocal = {
    ...base,
    members: base.members.map((member) => (member.id === "bea" ? { ...member, leftAt: 500 } : member)),
  }
  const written = mergeTrip(treasurerLocal, base, true, baseline)
  assert.equal(written.members.find((member) => member.id === "bea")?.leftAt, 500)
  // Other member device receives the written payload.
  const melIncoming = mergeTrip(base, written, false, baseline)
  assert.equal(melIncoming.members.find((member) => member.id === "bea")?.leftAt, 500)
  // Removed member device receives the written payload and is flagged as removed.
  const beaIncoming = mergeTrip(base, written, false, baseline)
  assert.equal(beaIncoming.members.find((member) => member.id === "bea")?.leftAt, 500)
  assert.equal(viewerRemovedFromTrip(beaIncoming, "uid-bea"), true)
  assert.equal(viewerRemovedFromTrip(beaIncoming, "uid-mel"), false)
  assert.equal(viewerRemovedFromTrip(beaIncoming, "uid-carl"), false)
  // A stale removed member's offline edit must not clear leftAt on merge.
  const beaStaleLocal = { ...beaIncoming, expenses: [liveExpense("e-bea", "bea", 9)] }
  beaStaleLocal.members = beaStaleLocal.members.map((member) =>
    member.id === "bea" ? { ...member, leftAt: undefined } : member
  )
  const afterStale = mergeTrip(beaStaleLocal, written, true, baseline)
  assert.equal(afterStale.members.find((member) => member.id === "bea")?.leftAt, 500)
  console.log("ok  member removal syncs across devices and flags the removed seat")
}

{
  const base: Trip = {
    id: "t-rejoin",
    joinCode: "RJON-26",
    name: "Rejoin",
    treasurer: "carl",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "carl", name: "Carl", gcash: "", claimedByUid: "uid-carl" },
      { id: "bea-old", name: "Old Bea", gcash: "09170000001", claimedByUid: "uid-bea", leftAt: 500 },
    ],
    expenses: [],
    payments: [],
    seatRequests: [
      {
        id: "sr-1",
        status: "pending",
        requesterUid: "uid-bea",
        removedMemberId: "bea-old",
        name: "Old Bea",
        gcash: "09170000001",
        ts: 500,
      },
      {
        id: "sr-1",
        status: "pending",
        requesterUid: "uid-bea",
        removedMemberId: "bea-old",
        name: "Duplicate",
        gcash: "",
        ts: 600,
      },
      {
        id: "sr-missing",
        status: "pending",
        requesterUid: "uid-bea",
        removedMemberId: "missing",
        name: "Bad",
        gcash: "",
        ts: 700,
      },
      {
        id: "sr-status",
        status: "rejected",
        requesterUid: "uid-bea",
        removedMemberId: "bea-old",
        name: "Bad",
        gcash: "",
        ts: 800,
      },
    ],
  }
  const sanitized = sanitizeTrip(base)
  assert.equal(sanitized.seatRequests?.length, 2)
  assert.deepEqual(
    sanitized.seatRequests?.map((request) => request.id),
    ["sr-1", "sr-status"]
  )
  assert.equal(sanitized.seatRequests?.[1].status, "rejected")
  assert.deepEqual(importTrip(exportTrip(sanitized)).seatRequests, sanitized.seatRequests)
  assert.throws(() =>
    sanitizeTrip({
      ...base,
      seatRequests: Array.from({ length: 101 }, (_, index) => ({
        ...base.seatRequests![0],
        id: `sr-${index}`,
      })),
    })
  )

  assert.equal(viewerRemovedFromTrip(sanitized, "uid-bea"), true)
  const readded: Trip = {
    ...sanitized,
    members: [
      ...sanitized.members,
      { id: "bea-new", name: "New Bea", gcash: "09170000002", claimedByUid: "uid-bea" },
    ],
  }
  assert.equal(viewerRemovedFromTrip(readded, "uid-bea"), false)
  assert.equal(
    resolveViewerSeat({ as: "carl", authUid: "uid-bea", showTestTools: false }, readded),
    "bea-new"
  )
  assert.equal(
    profileFromClaimedSeats([readded], "uid-bea", { name: "", gcash: "", avatar: "😎", bankNote: "" }).name,
    "New Bea"
  )

  const pending = sanitized.seatRequests![0]
  const approved: Trip = {
    ...sanitized,
    seatRequests: [{ ...pending, status: "approved" }],
  }
  assert.equal(mergeTrip(sanitized, approved, true, null).seatRequests?.[0].status, "approved")
  assert.equal(mergeTrip(approved, sanitized, true, null).seatRequests?.[0].status, "approved")
  assert.equal(hasUnsyncedRows(approved, sanitized), true)
  const second = { ...pending, id: "sr-2", ts: 600 }
  const mergedUnion = mergeTrip(sanitized, { ...sanitized, seatRequests: [second] }, false, null)
  assert.deepEqual(
    mergedUnion.seatRequests?.map((request) => request.id),
    ["sr-1", "sr-2", "sr-status"]
  )
  const normalized = mergeTrip(
    { ...sanitized, seatRequests: [] },
    { ...sanitized, seatRequests: [] },
    false,
    null
  )
  assert.equal("seatRequests" in normalized, false)
  console.log("ok  seat requests sanitize, flag rejoin seats, merge, and normalize")
}

{
  const joinBase = {
    id: "t-join-approval",
    joinCode: "JAPP-26",
    name: "Join Approval",
    treasurer: "carl",
    gcash: "",
    open: true,
    requireJoinApproval: true,
    roundTo: 0,
    members: [
      { id: "carl", name: "Carl", gcash: "", claimedByUid: "uid-carl" },
      { id: "seat-1", name: "Bea", gcash: "09170000001" },
      { id: "old-bea", name: "Old Bea", gcash: "", claimedByUid: "uid-removed", leftAt: 50 },
    ],
    expenses: [],
    payments: [],
    seatRequests: [
      {
        id: "jr-seat",
        kind: "join",
        status: "pending",
        requesterUid: "uid-new",
        memberId: "seat-1",
        name: "Bea",
        gcash: "09170000001",
        ts: 100,
      },
      {
        id: "jr-self",
        kind: "join",
        status: "rejected",
        requesterUid: "uid-other",
        name: "Drei",
        gcash: "09170000002",
        ts: 110,
        resolvedAt: 200,
      },
      {
        id: "sr-legacy",
        status: "pending",
        requesterUid: "uid-removed",
        removedMemberId: "old-bea",
        name: "Old Bea",
        gcash: "",
        ts: 90,
      },
    ],
  }
  const sanitized = sanitizeTrip(joinBase)
  assert.equal(sanitized.requireJoinApproval, true)
  const seatRequest = sanitized.seatRequests?.find((row) => row.id === "jr-seat")
  assert.equal(seatRequest?.kind, "join")
  assert.equal(seatRequest?.memberId, "seat-1")
  assert.equal(seatRequest?.removedMemberId, undefined)
  const selfRequest = sanitized.seatRequests?.find((row) => row.id === "jr-self")
  assert.equal(selfRequest?.kind, "join")
  assert.equal(selfRequest?.memberId, undefined)
  assert.equal(selfRequest?.status, "rejected")
  assert.equal(selfRequest?.resolvedAt, 200)
  const legacyRequest = sanitized.seatRequests?.find((row) => row.id === "sr-legacy")
  assert.equal(legacyRequest?.kind, "rejoin")
  assert.deepEqual(importTrip(exportTrip(sanitized)).seatRequests, sanitized.seatRequests)

  const flagOff = sanitizeTrip({ ...joinBase, requireJoinApproval: false })
  assert.equal("requireJoinApproval" in flagOff, false)

  const baseOff = { ...joinBase, requireJoinApproval: false, seatRequests: [] }
  const turnedOn = mergeTrip(
    baseOff,
    { ...baseOff, requireJoinApproval: true },
    false,
    baselineOf(baseOff)
  )
  assert.equal(turnedOn.requireJoinApproval, true)
  const turnedOff = mergeTrip(
    joinBase,
    { ...joinBase, requireJoinApproval: false, seatRequests: [] },
    false,
    baselineOf(joinBase)
  )
  assert.equal(turnedOff.requireJoinApproval, undefined)
  const localToggleWins = mergeTrip(
    { ...baseOff, requireJoinApproval: true },
    baseOff,
    false,
    baselineOf(baseOff)
  )
  assert.equal(localToggleWins.requireJoinApproval, true)

  const approvedSeat = { ...seatRequest!, status: "approved", resolvedAt: 300 }
  const mergedApproved = mergeTrip(
    sanitized,
    {
      ...sanitized,
      seatRequests: [
        approvedSeat,
        ...(sanitized.seatRequests || []).filter((row) => row.id !== "jr-seat"),
      ],
    },
    true,
    null
  )
  assert.equal(
    mergedApproved.seatRequests?.find((row) => row.id === "jr-seat")?.status,
    "approved"
  )
  assert.equal(
    mergedApproved.seatRequests?.find((row) => row.id === "jr-self")?.status,
    "rejected"
  )
  console.log("ok  join approval flag, join requests, reject state, and sync merge")
}

{
  const makeMelTrip = (): Trip => ({
    id: "t-mel-merge",
    joinCode: "MELM-26",
    name: "Mel Merge",
    treasurer: "a",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "a", name: "Ana", gcash: "", claimedByUid: "uid-a" },
      { id: "m-old", name: "Mel", gcash: "09170000001", claimedByUid: "uid-mel", joinedAt: 100, leftAt: 500 },
      { id: "m-new", name: "Mel", gcash: "09170000001", claimedByUid: "uid-mel", joinedAt: 700 },
      { id: "b", name: "Ben", gcash: "", claimedByUid: "uid-b" },
    ],
    expenses: [
      {
        id: "e-old",
        title: "Old dinner",
        amount: 30000,
        sc: false,
        payer: "a",
        method: "even",
        ex: [],
        items: [],
        addedBy: "a",
        status: "approved",
        ts: 100,
        at: 100,
        splitVersion: 2,
        participants: ["a", "m-old", "b"],
      },
      {
        id: "e-new-even",
        title: "New lunch",
        amount: 12000,
        sc: false,
        payer: "a",
        method: "even",
        ex: [],
        items: [],
        addedBy: "m-new",
        status: "approved",
        ts: 800,
        at: 800,
        splitVersion: 2,
        participants: ["a", "m-new", "b"],
      },
      {
        id: "e-new-custom",
        title: "New snacks",
        amount: 10000,
        sc: false,
        payer: "m-new",
        method: "custom",
        ex: [],
        items: [{ name: "Snack pack", price: 10000, eaters: ["m-new", "b"] }],
        addedBy: "m-new",
        status: "approved",
        ts: 820,
        at: 820,
        splitVersion: 2,
        participants: ["a", "m-new", "b"],
        customKind: "amount",
        custom: { a: 2000, "m-new": 5000, b: 3000 },
        discounts: [{ id: "m-new", amount: 1000 }],
        treats: [{ id: "m-new", amount: 1000, sponsors: ["a", "b"] }],
      },
    ],
    payments: [
      { id: "p-old-a", from: "m-old", to: "a", amount: 10000, status: "confirmed", ts: 400, daysLate: 0 },
      { id: "p-old-b", from: "b", to: "a", amount: 10000, status: "confirmed", ts: 410, daysLate: 0 },
      { id: "p-new-a", from: "b", to: "a", amount: 5500, status: "confirmed", ts: 900, daysLate: 0 },
      { id: "p-new-mel", from: "b", to: "m-new", amount: 2000, status: "confirmed", ts: 910, daysLate: 0 },
    ],
    nudges: [
      {
        id: "n-new",
        from: "b",
        to: "m-new",
        amount: 2000,
        persona: "default",
        message: "hi",
        ts: 850,
        read: true,
        status: "read",
      },
    ],
    activityLog: [
      { id: "al-new", category: "bayad", icon: "🙋", actorId: "m-new", actorName: "Mel", message: "Mel marked paid", ts: 900 },
    ],
    seatRequests: [
      {
        id: "sr-old",
        kind: "rejoin",
        status: "approved",
        requesterUid: "uid-mel",
        removedMemberId: "m-old",
        name: "Mel",
        gcash: "",
        ts: 300,
        resolvedAt: 350,
      },
    ],
  })

  const before = makeMelTrip()
  checkTrip(before, "pre-merge mel seats")
  assert.equal(isSettledTrip(before), true)
  assert.equal(memberExpenseCount(before, "m-old"), 1)
  assert.equal(memberExpenseCount(before, "m-new"), 2)
  assert.equal(suggestedRestoreSourceId(before, "m-old"), "m-new")

  const needSource = buildSeatRestorePlan(before, "m-old", null, "a")
  assert.equal(needSource.ok, false)
  if (needSource.ok) throw new Error("expected source_required")
  assert.equal(needSource.code, "source_required")
  assert.equal(seatRestoreErrorMessage("en", needSource, "Mel"), t("en", "restoreErrSourceRequired").replace("{name}", "Mel"))

  const notTreasurer = buildSeatRestorePlan(before, "m-old", "m-new", "b")
  assert.equal(notTreasurer.ok, false)
  if (notTreasurer.ok) throw new Error("expected not_allowed")
  assert.equal(notTreasurer.code, "not_allowed")

  const applied = applySeatRestore(before, "m-old", "m-new", "a", 1000)
  assert.equal(applied.ok, true)
  if (!applied.ok) throw new Error("expected mel merge")
  const merged = applied.trip
  assert.equal(applied.plan.oldExpenseCount, 1)
  assert.equal(applied.plan.movedExpenseCount, 2)
  assert.equal(applied.plan.movedPaymentCount, 1)
  assert.equal(applied.plan.movedNudgeCount, 1)
  assert.equal(applied.plan.keepUid, "uid-mel")
  assert.equal(applied.plan.retireSourceUid, null)
  assert.deepEqual(merged.mergedMemberIds, { "m-new": "m-old" })
  assert.deepEqual(merged.members.map((member) => member.id), ["a", "m-old", "b"])
  const oldMel = merged.members.find((member) => member.id === "m-old")
  assert.ok(oldMel)
  assert.equal(oldMel?.leftAt, undefined)
  assert.equal(oldMel?.claimedByUid, "uid-mel")
  assert.equal(oldMel?.joinedAt, 100)
  assert.equal(merged.members.filter((member) => member.claimedByUid === "uid-mel" && !member.leftAt).length, 1)

  const remappedExpense = merged.expenses.find((expense) => expense.id === "e-new-custom")
  assert.ok(remappedExpense)
  assert.equal(remappedExpense?.payer, "m-old")
  assert.equal(remappedExpense?.addedBy, "m-old")
  assert.deepEqual(remappedExpense?.participants, ["a", "m-old", "b"])
  assert.deepEqual(remappedExpense?.items[0]?.eaters, ["m-old", "b"])
  assert.deepEqual(remappedExpense?.custom, { a: 2000, "m-old": 5000, b: 3000 })
  assert.deepEqual(remappedExpense?.discounts, [{ id: "m-old", amount: 1000 }])
  assert.deepEqual(remappedExpense?.treats, [{ id: "m-old", amount: 1000, sponsors: ["a", "b"] }])
  assert.equal(merged.payments.find((payment) => payment.id === "p-new-mel")?.to, "m-old")
  assert.equal(merged.nudges?.[0]?.to, "m-old")
  assert.equal(merged.activityLog?.[0]?.actorId, "m-old")
  assert.equal(JSON.stringify(merged.expenses).includes("m-new"), false)
  checkTrip(merged, "merged mel seats")
  assert.equal(isSettledTrip(merged), true)

  const oldMath = explainMemberBalance(merged, "m-old")
  assert.deepEqual(oldMath.lineItems.map((item) => item.id).sort(), ["e-new-custom", "e-new-even", "e-old"])
  assert.equal(oldMath.totalMyConsumption, 17000)
  assert.equal(oldMath.totalPaidByMe, 9000)
  assert.equal(oldMath.confirmedSentByMe, 10000)
  assert.equal(oldMath.confirmedReceivedByMe, 2000)
  assert.equal(oldMath.netBalance, 0)
  assert.equal(importTrip(exportTrip(merged)).mergedMemberIds?.["m-new"], "m-old")

  const restoredEvents = buildTripPushEvents(before, merged)
  const restoredEvent = restoredEvents.find((event) => event.id.startsWith("trip-restored:m-old:"))
  assert.ok(restoredEvent)
  assert.ok(restoredEvent?.recipients.includes("m-old"))

  const staleExpense: Expense = {
    id: "e-stale",
    title: "Stale coffee",
    amount: 3000,
    sc: false,
    payer: "m-new",
    method: "even",
    ex: [],
    items: [],
    addedBy: "m-new",
    status: "approved",
    ts: 1000,
    at: 1000,
    splitVersion: 2,
    participants: ["a", "m-new", "b"],
  }
  const stale: Trip = { ...before, expenses: [...before.expenses, staleExpense] }
  const mergedStale = importTrip(exportTrip(mergeTrip(stale, merged, true, baselineOf(before))))
  checkTrip(mergedStale, "stale device merged into old mel")
  const mergedStaleNoBase = importTrip(exportTrip(mergeTrip(stale, merged, true)))
  assert.equal(mergedStaleNoBase.members.find((member) => member.id === "m-old")?.leftAt, undefined)
  checkTrip(mergedStaleNoBase, "stale device merged without base")
  assert.equal(mergedStale.members.some((member) => member.id === "m-new"), false)
  const staleAfter = mergedStale.expenses.find((expense) => expense.id === "e-stale")
  assert.equal(staleAfter?.payer, "m-old")
  assert.equal(staleAfter?.addedBy, "m-old")
  assert.deepEqual(staleAfter?.participants, ["a", "m-old", "b"])
  assert.equal(mergedStale.expenses.filter((expense) => expense.id === "e-stale").length, 1)
  assert.equal(mergedStale.mergedMemberIds?.["m-new"], "m-old")

  // Metadata, pending edits, multi-payer rows, crown pass, emergency log, and stale join requests.
  const metadataTrip: Trip = {
    ...before,
    expenses: [
      ...before.expenses.map((expense) =>
        expense.id === "e-old"
          ? {
              ...expense,
              edits: [{ ts: 150, by: "m-new", note: "Treasurer tweak" }],
              pendingEdit: {
                title: "Old dinner fixed",
                amount: 30000,
                sc: false,
                payer: "a",
                method: "even" as const,
                ex: [],
                items: [],
                editedBy: "m-new",
                ts: 160,
                splitVersion: 2 as const,
                participants: ["a", "m-old", "b"],
              },
            }
          : expense
      ),
      {
        id: "e-new-multi",
        title: "Multi-payer snacks",
        amount: 5000,
        sc: false,
        payer: "m-new",
        method: "even",
        ex: [],
        items: [],
        addedBy: "m-new",
        status: "approved",
        ts: 830,
        at: 830,
        splitVersion: 2,
        participants: ["a", "m-new", "b"],
        payers: [
          { id: "m-new", amount: 2000 },
          { id: "a", amount: 3000 },
        ],
      },
    ],
    crownPass: { id: "cp-mel", fromMemberId: "m-new", toMemberId: "b", ts: 170, status: "pending" },
    emergencyLog: [
      {
        id: "em-mel",
        action: "lock_reset",
        actorMemberId: "a",
        actorName: "Ana",
        details: "Reset device lock for Mel",
        ts: 180,
        memberId: "m-new",
      },
    ],
    seatRequests: [
      ...(before.seatRequests || []),
      {
        id: "jr-stale-mel",
        kind: "join",
        status: "pending",
        requesterUid: "uid-stranger",
        memberId: "m-new",
        name: "Stranger",
        gcash: "",
        ts: 190,
      },
    ],
  }
  const mergedMeta = applySeatRestore(metadataTrip, "m-old", "m-new", "a", 2400)
  assert.equal(mergedMeta.ok, true)
  if (!mergedMeta.ok) throw new Error("expected metadata merge")
  const oldExpenseAfter = mergedMeta.trip.expenses.find((expense) => expense.id === "e-old")
  assert.equal(oldExpenseAfter?.pendingEdit?.editedBy, "m-old")
  assert.equal(oldExpenseAfter?.edits?.[0]?.by, "m-old")
  const multiAfter = mergedMeta.trip.expenses.find((expense) => expense.id === "e-new-multi")
  assert.deepEqual(multiAfter?.payers, [
    { id: "m-old", amount: 2000 },
    { id: "a", amount: 3000 },
  ])
  assert.equal(mergedMeta.trip.crownPass?.fromMemberId, "m-old")
  assert.equal(mergedMeta.trip.crownPass?.toMemberId, "b")
  assert.equal(mergedMeta.trip.emergencyLog?.[0]?.memberId, "m-old")
  const staleJoin = mergedMeta.trip.seatRequests?.find((request) => request.id === "jr-stale-mel")
  assert.equal(staleJoin?.memberId, "m-old")
  assert.equal(staleJoin?.status, "rejected")
  assert.equal(staleJoin?.resolvedAt, 2400)
  checkTrip(mergedMeta.trip, "metadata merge")
  assert.equal(JSON.stringify(mergedMeta.trip.expenses).includes("m-new"), false)

  const collapsedPass = applySeatRestore(
    { ...before, crownPass: { id: "cp-self", fromMemberId: "m-new", toMemberId: "m-old", ts: 175, status: "pending" } },
    "m-old",
    "m-new",
    "a",
    2410
  )
  assert.equal(collapsedPass.ok, true)
  if (!collapsedPass.ok) throw new Error("expected pass collapse merge")
  assert.equal(collapsedPass.trip.crownPass, undefined)
  checkTrip(collapsedPass.trip, "collapsed crown pass merge")

  // Restore on its own, closing a pending rejoin request from the same account.
  const removedOnly: Trip = {
    ...before,
    members: before.members.filter((member) => member.id !== "m-new"),
    expenses: before.expenses.filter((expense) => expense.id === "e-old"),
    payments: before.payments.filter((payment) => payment.id.startsWith("p-old")),
    seatRequests: [
      {
        id: "sr-rejoin",
        kind: "rejoin",
        status: "pending",
        requesterUid: "uid-mel",
        removedMemberId: "m-old",
        name: "Mel",
        gcash: "",
        ts: 600,
      },
    ],
  }
  delete removedOnly.nudges
  delete removedOnly.activityLog
  checkTrip(removedOnly, "removed mel only")
  assert.equal(suggestedRestoreSourceId(removedOnly, "m-old"), null)
  const restoredOnly = applySeatRestore(removedOnly, "m-old", null, "a", 2000)
  assert.equal(restoredOnly.ok, true)
  if (!restoredOnly.ok) throw new Error("expected plain seat restore")
  assert.equal(restoredOnly.trip.members.find((member) => member.id === "m-old")?.leftAt, undefined)
  assert.equal(restoredOnly.trip.seatRequests?.[0]?.status, "approved")
  assert.equal(restoredOnly.trip.seatRequests?.[0]?.resolvedAt, 2000)
  assert.equal(restoredOnly.trip.mergedMemberIds, undefined)
  checkTrip(restoredOnly.trip, "restored mel only")

  // Same-name member under another account blocks a plain restore, but can be merged explicitly.
  const nameCollision: Trip = {
    ...removedOnly,
    members: [...removedOnly.members, { id: "m-copy", name: "Mel", gcash: "", claimedByUid: "uid-copy" }],
  }
  const blockedName = buildSeatRestorePlan(nameCollision, "m-old", null, "a")
  assert.equal(blockedName.ok, false)
  if (blockedName.ok) throw new Error("expected name_taken")
  assert.equal(blockedName.code, "name_taken")
  assert.equal(blockedName.detail, "Mel")
  const mergedOtherAccount = applySeatRestore(nameCollision, "m-old", "m-copy", "a", 2100)
  assert.equal(mergedOtherAccount.ok, true)
  if (!mergedOtherAccount.ok) throw new Error("expected different-account merge")
  assert.equal(mergedOtherAccount.plan.retireSourceUid, "uid-copy")
  const retiredCopy = mergedOtherAccount.trip.members.find((member) => member.id === "m-copy")
  assert.equal(retiredCopy?.leftAt, 2100)
  assert.equal(retiredCopy?.claimedByUid, "uid-copy")
  assert.equal(mergedOtherAccount.trip.members.find((member) => member.id === "m-old")?.claimedByUid, "uid-mel")
  assert.equal(viewerRemovedFromTrip(mergedOtherAccount.trip, "uid-copy"), true)
  assert.equal(viewerRemovedFromTrip(mergedOtherAccount.trip, "uid-mel"), false)
  assert.equal(mergedOtherAccount.trip.mergedMemberIds?.["m-copy"], "m-old")
  checkTrip(mergedOtherAccount.trip, "merged different account mel")

  // Unclaimed old seat adopts the active seat's account.
  const unclaimedOld: Trip = {
    ...removedOnly,
    members: [
      ...removedOnly.members.map((member) =>
        member.id === "m-old" ? { ...member, claimedByUid: undefined } : member
      ),
      { id: "m-new", name: "Mel", gcash: "", claimedByUid: "uid-new" },
    ],
  }
  const adopted = applySeatRestore(unclaimedOld, "m-old", "m-new", "a", 2200)
  assert.equal(adopted.ok, true)
  if (!adopted.ok) throw new Error("expected adopted account merge")
  assert.equal(adopted.plan.adoptedSourceUid, true)
  assert.equal(adopted.trip.members.find((member) => member.id === "m-old")?.claimedByUid, "uid-new")
  assert.equal(adopted.trip.members.some((member) => member.id === "m-new"), false)
  checkTrip(adopted.trip, "unclaimed old adopted account")

  // A treasurer may merge their own seat only when the old seat keeps the same account or was unclaimed.
  const treasurerOtherAccount: Trip = {
    ...before,
    treasurer: "m-new",
    members: before.members.map((member) =>
      member.id === "m-new" ? { ...member, claimedByUid: "uid-other" } : member
    ),
  }
  const guard = buildSeatRestorePlan(treasurerOtherAccount, "m-old", "m-new", "m-new")
  assert.equal(guard.ok, false)
  if (guard.ok) throw new Error("expected treasurer_guard")
  assert.equal(guard.code, "treasurer_guard")
  const selfTreasurerTrip: Trip = {
    ...unclaimedOld,
    treasurer: "m-new",
  }
  const selfMerge = applySeatRestore(selfTreasurerTrip, "m-old", "m-new", "m-new", 2300)
  assert.equal(selfMerge.ok, true)
  if (!selfMerge.ok) throw new Error("expected self treasurer merge")
  assert.equal(selfMerge.trip.treasurer, "m-old")
  assert.equal(selfMerge.trip.members.find((member) => member.id === "m-old")?.claimedByUid, "uid-new")
  checkTrip(selfMerge.trip, "treasurer self merge")

  // Invalid states and collision guards.
  const alreadyActive = buildSeatRestorePlan(merged, "m-old", "m-new", "a")
  assert.equal(alreadyActive.ok, false)
  if (alreadyActive.ok) throw new Error("expected old_not_removed")
  assert.equal(alreadyActive.code, "old_not_removed")
  const missingOld = buildSeatRestorePlan(before, "missing", null, "a")
  assert.equal(missingOld.ok, false)
  if (missingOld.ok) throw new Error("expected old_missing")
  assert.equal(missingOld.code, "old_missing")
  const missingSource = buildSeatRestorePlan(before, "m-old", "missing", "a")
  assert.equal(missingSource.ok, false)
  if (missingSource.ok) throw new Error("expected source_missing")
  assert.equal(missingSource.code, "source_missing")
  const inactiveSource = buildSeatRestorePlan(
    { ...before, members: before.members.map((member) => (member.id === "m-new" ? { ...member, leftAt: 900 } : member)) },
    "m-old",
    "m-new",
    "a"
  )
  assert.equal(inactiveSource.ok, false)
  if (inactiveSource.ok) throw new Error("expected source_not_active")
  assert.equal(inactiveSource.code, "source_not_active")

  const collidedExpense: Trip = {
    ...before,
    expenses: [
      ...before.expenses,
      {
        id: "e-both",
        title: "Both seats",
        amount: 3000,
        sc: false,
        payer: "a",
        method: "even",
        ex: [],
        items: [],
        addedBy: "a",
        status: "approved",
        ts: 950,
        at: 950,
        splitVersion: 2,
        participants: ["a", "m-new", "m-old"],
      },
    ],
  }
  const blockedExpense = buildSeatRestorePlan(collidedExpense, "m-old", "m-new", "a")
  assert.equal(blockedExpense.ok, false)
  if (blockedExpense.ok) throw new Error("expected expense collision")
  assert.equal(blockedExpense.code, "collision")
  assert.equal(blockedExpense.detail, "Both seats")
  const blockedPayment = buildSeatRestorePlan(
    {
      ...before,
      payments: [
        ...before.payments,
        { id: "p-both", from: "m-new", to: "m-old", amount: 100, status: "sent", ts: 960, daysLate: 0 },
      ],
    },
    "m-old",
    "m-new",
    "a"
  )
  assert.equal(blockedPayment.ok, false)
  if (blockedPayment.ok) throw new Error("expected payment collision")
  assert.equal(blockedPayment.code, "collision")
  assert.equal(blockedPayment.detail, "payment")

  assert.deepEqual(canonicalMemberAliases({ a: "b" }, { b: "c" }), { a: "c", b: "c" })
  assert.deepEqual(mergeMemberAliasMaps({ x: "a" }, { x: "b" }), { x: "b" })
  assert.deepEqual(mergeMemberAliasMaps({ x: "a" }, {}), { x: "a" })
  const normalizedAlias = sanitizeTrip({ ...before, mergedMemberIds: { "m-new": "m-old" } })
  assert.equal(normalizedAlias.members.some((member) => member.id === "m-new"), false)
  assert.deepEqual(normalizedAlias.members.map((member) => member.id), ["a", "m-old", "b"])
  assert.equal(normalizedAlias.expenses.find((expense) => expense.id === "e-new-custom")?.payer, "m-old")
  assert.deepEqual(normalizedAlias.mergedMemberIds, { "m-new": "m-old" })
  console.log("ok  member seat restore: merge, guards, stale aliases, account cases")
}

{
  // Regression: rejoin seats renamed "Mel new" on another account must still be
  // auto-suggested and merged so Friends doesn't list old and new Mel together.
  const renamedTrip: Trip = {
    id: "t-mel-renamed",
    joinCode: "MELR-26",
    name: "Mel Renamed",
    treasurer: "a",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "a", name: "Ana", gcash: "", claimedByUid: "uid-a" },
      { id: "m-old", name: "Mel", gcash: "", claimedByUid: "uid-old", leftAt: 100 },
      { id: "m-new", name: "Mel new", gcash: "", claimedByUid: "uid-new" },
    ],
    expenses: [],
    payments: [],
  }
  assert.equal(looksLikeDuplicateSeatName("Mel", "Mel new"), true)
  assert.equal(looksLikeDuplicateSeatName("Mel", "Mel 2"), true)
  assert.equal(looksLikeDuplicateSeatName("Mel", "Mel (new)"), true)
  assert.equal(looksLikeDuplicateSeatName("Mel", "Melanie"), false)
  assert.equal(suggestedRestoreSourceId(renamedTrip, "m-old"), "m-new")

  const plainRenamed = buildSeatRestorePlan(renamedTrip, "m-old", null, "a")
  assert.equal(plainRenamed.ok, false)
  if (plainRenamed.ok) throw new Error("expected similar-name guard")
  assert.equal(plainRenamed.code, "name_taken")
  assert.equal(plainRenamed.detail, "Mel new")

  const mergedRenamed = applySeatRestore(renamedTrip, "m-old", "m-new", "a", 1000)
  assert.equal(mergedRenamed.ok, true)
  if (!mergedRenamed.ok) throw new Error("expected renamed duplicate merge")
  checkTrip(mergedRenamed.trip, "renamed mel duplicate merged")
  assert.deepEqual(
    activeMembers(mergedRenamed.trip).map((member) => member.id),
    ["a", "m-old"]
  )

  // Recovery path: two seats are already active, so merge the duplicate into the original.
  const bothActive: Trip = {
    ...renamedTrip,
    members: renamedTrip.members.map((member) => {
      if (member.id !== "m-old") return member
      const copy = { ...member }
      delete copy.leftAt
      return copy
    }),
  }
  assert.equal(suggestedRestoreSourceId(bothActive, "m-old"), "m-new")
  const blockedActive = buildSeatRestorePlan(bothActive, "m-old", "m-new", "a")
  assert.equal(blockedActive.ok, false)
  if (blockedActive.ok) throw new Error("expected active target guard")
  assert.equal(blockedActive.code, "old_not_removed")
  const mergedActive = applySeatRestore(
    bothActive,
    "m-old",
    "m-new",
    "a",
    1200,
    { allowActiveTarget: true }
  )
  assert.equal(mergedActive.ok, true)
  if (!mergedActive.ok) throw new Error("expected active duplicate merge")
  checkTrip(mergedActive.trip, "active duplicate mel merged")
  assert.deepEqual(
    activeMembers(mergedActive.trip).map((member) => member.id),
    ["a", "m-old"]
  )
  assert.equal(
    mergedActive.trip.members.find((member) => member.id === "m-new")?.leftAt,
    1200
  )
  assert.equal(mergedActive.trip.mergedMemberIds?.["m-new"], "m-old")
  assert.equal(mergedRenamed.trip.members.find((member) => member.id === "m-old")?.claimedByUid, "uid-old")
  assert.equal(mergedRenamed.trip.members.find((member) => member.id === "m-new")?.leftAt, 1000)
  assert.equal(viewerRemovedFromTrip(mergedRenamed.trip, "uid-new"), true)

  const unclaimedRenamed: Trip = {
    ...renamedTrip,
    members: renamedTrip.members.map((member) =>
      member.id === "m-old"
        ? { ...member, claimedByUid: undefined }
        : member.id === "m-new"
          ? { ...member, claimedByUid: undefined }
          : member
    ),
  }
  assert.equal(suggestedRestoreSourceId(unclaimedRenamed, "m-old"), "m-new")
  const mergedUnclaimed = applySeatRestore(unclaimedRenamed, "m-old", "m-new", "a", 1100)
  assert.equal(mergedUnclaimed.ok, true)
  if (!mergedUnclaimed.ok) throw new Error("expected unclaimed renamed merge")
  checkTrip(mergedUnclaimed.trip, "unclaimed renamed mel merged")
  assert.deepEqual(
    activeMembers(mergedUnclaimed.trip).map((member) => member.id),
    ["a", "m-old"]
  )
  console.log("ok  member seat restore: renamed duplicate regression")
}

{
  const full = "https://example.com/full.jpg"
  const thumb = "https://example.com/full_thumb.jpg"
  const base: Trip = {
    id: "t-thumbs",
    joinCode: "THMB-26",
    name: "Thumbs",
    treasurer: "a",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [{ id: "a", name: "A", gcash: "" }],
    expenses: [],
    payments: [],
  }
  const mk = (url: string, thumbUrl?: string): Expense => ({
    ...liveExpense("e-img", "a", 1),
    photoUrl: url,
    photoType: "memory",
    photos: [{ id: "p1", url, ...(thumbUrl ? { thumbUrl } : {}), type: "memory" }],
    photoThumbId: "p1",
  })

  // photosOf/expenseThumbUrl prefer the thumbnail; viewer keeps the full url.
  const thumbed = sanitizeTrip({
    ...base,
    coverPhotoUrl: full,
    photoThumbs: { [full]: thumb, "data:image/jpeg;base64,x": "https://example.com/bad.jpg" },
    expenses: [mk(full, thumb)],
  })
  assert.equal(photosOf(thumbed.expenses[0]!)[0]?.url, full)
  assert.equal(photosOf(thumbed.expenses[0]!)[0]?.thumbUrl, thumb)
  assert.equal(expenseThumbUrl(thumbed.expenses[0]!), thumb)
  assert.equal(getTripCoverPhoto(thumbed), full)
  assert.equal(getTripCoverThumbUrl(thumbed), thumb)
  assert.equal(thumbUrlFor(thumbed, full), thumb)
  assert.equal(memoryPhotosOf(thumbed)[0]?.url, full)
  assert.equal(memoryPhotosOf(thumbed)[0]?.thumbUrl, thumb)
  assert.deepEqual(thumbed.photoThumbs, { [full]: thumb })

  // Export keeps https thumb references and strips data URLs.
  const roundTrip = importTrip(exportTrip(thumbed))
  assert.equal(roundTrip.expenses[0]?.photos?.[0]?.thumbUrl, thumb)
  assert.equal(roundTrip.photoThumbs?.[full], thumb)

  // Dirty local photo migration (same expense stamp) must win the tie over stale remote data URL.
  const localUploaded = { ...base, expenses: [mk(full, thumb)] }
  const remoteOld = { ...base, expenses: [mk("data:image/jpeg;base64,old")] }
  const merged = mergeTrip(localUploaded, remoteOld, true, baselineOf(remoteOld))
  assert.equal(merged.expenses[0]?.photos?.[0]?.url, full)
  assert.equal(merged.expenses[0]?.photos?.[0]?.thumbUrl, thumb)
  const cleanMerged = mergeTrip(localUploaded, remoteOld, false, baselineOf(remoteOld))
  assert.equal(cleanMerged.expenses[0]?.photos?.[0]?.url, "data:image/jpeg;base64,old")

  // photoThumbs maps from both sides are unioned.
  const remoteWithThumb = { ...base, photoThumbs: { [full]: thumb } }
  const localWithOther = { ...base, photoThumbs: { "https://example.com/other.jpg": "https://example.com/other_thumb.jpg" } }
  const mapMerged = mergeTrip(localWithOther, remoteWithThumb, true, baselineOf(base))
  assert.equal(mapMerged.photoThumbs?.[full], thumb)
  assert.equal(mapMerged.photoThumbs?.["https://example.com/other.jpg"], "https://example.com/other_thumb.jpg")
  console.log("ok  thumbnail URLs, photoThumbs map, and photo migration merge")
}

{
  const approved = {
    ...liveExpense("e-ok", "mel", 5),
    title: "Halo-halo",
    amount: 345000,
    pendingEdit: {
      title: "Halo-halo deluxe",
      amount: 360000,
      sc: false,
      payer: "mel",
      method: "even" as const,
      ex: [],
      items: [],
      editedBy: "mel",
      ts: 9,
    },
  }
  const rejected = {
    ...liveExpense("e-no", "carl", 3),
    amount: 50000,
    status: "rejected" as const,
    rejectionReason: "reasonWrong",
    auditNote: "Returned: reasonWrong",
  }
  const trip: Trip = {
    id: "t-edit",
    joinCode: "EDIT-26",
    name: "Edit",
    treasurer: "carl",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "carl", name: "Carl", gcash: "" },
      { id: "mel", name: "Mel", gcash: "" },
    ],
    expenses: [approved, rejected],
    payments: [],
  }
  const onlyApproved: Trip = { ...trip, expenses: [{ ...approved, pendingEdit: null }] }
  assert.deepEqual(balances(trip), balances(onlyApproved))
  assert.equal(wrappedStats(trip, 10).total, wrappedStats(onlyApproved, 10).total)
  assert.equal(wrappedStats(trip, 10).count, 1)
  assert.equal(totalOf(trip.expenses[0]!), 345000)

  const snap = importTrip(exportTrip(trip))
  const kept = snap.expenses.find((expense) => expense.id === "e-ok")
  const returned = snap.expenses.find((expense) => expense.id === "e-no")
  assert.equal(kept?.status, "approved")
  assert.equal(kept?.amount, 345000)
  assert.equal(kept?.pendingEdit?.amount, 360000)
  assert.equal(kept?.pendingEdit?.title, "Halo-halo deluxe")
  assert.equal(returned?.status, "rejected")
  assert.equal(returned?.rejectionReason, "reasonWrong")
  assert.equal(returned?.auditNote, "Returned: reasonWrong")
  assert.deepEqual(balances(snap), balances(trip))

  const dirty = sanitizeTrip({
    ...trip,
    expenses: [{ ...liveExpense("e-ok", "mel", 5), pendingEdit: { title: 1 } }],
  })
  assert.equal(dirty.expenses[0]?.pendingEdit ?? null, null)
  assert.equal(dirty.expenses[0]?.status, "approved")

  const remote = { ...trip, expenses: [{ ...liveExpense("e-ok", "mel", 5), amount: 345000 }] }
  const proposed = mergeTrip({ ...trip, expenses: [approved] }, remote, true)
  assert.equal(proposed.expenses[0]?.pendingEdit?.amount, 360000)
  const cleared = {
    ...approved,
    pendingEdit: null,
    edits: [{ ts: 20, by: "carl", note: "Edit rejected — kept original approved bill" }],
  }
  const keptOriginal = mergeTrip({ ...trip, expenses: [cleared] }, { ...trip, expenses: [approved] }, true)
  assert.equal(keptOriginal.expenses[0]?.pendingEdit ?? null, null)
  assert.equal(keptOriginal.expenses[0]?.amount, 345000)
  console.log("ok  pending edits stay off the balance until approved")
}

{
  const trip: Trip = {
    id: "t-rm",
    joinCode: "REMV-26",
    name: "Remove",
    treasurer: "a",
    gcash: "",
    open: true,
    roundTo: 0,
    members: [
      { id: "a", name: "A", gcash: "" },
      { id: "b", name: "B", gcash: "" },
      { id: "c", name: "C", gcash: "" },
    ],
    expenses: [],
    payments: [],
  }
  assert.equal(memberCanRemove(trip, "a"), false)
  assert.equal(memberCanRemove(trip, "b"), true)
  assert.equal(memberCanRemove({ ...trip, expenses: [liveExpense("e1", "a", 1)] }, "b"), false)
  const itemized: Trip = {
    ...trip,
    expenses: [
      {
        id: "e-item",
        title: "pizza",
        amount: 10000,
        sc: false,
        payer: "a",
        method: "item",
        ex: [],
        items: [{ name: "slice", price: 10000, eaters: ["a"] }],
        addedBy: "a",
        status: "approved",
        ts: 1,
      },
    ],
  }
  assert.equal(memberCanRemove(itemized, "b"), true)
  assert.equal(memberCanRemove(itemized, "a"), false)
  const emptyEaters: Trip = {
    ...itemized,
    expenses: [{ ...itemized.expenses[0], items: [{ name: "slice", price: 10000, eaters: [] }] }],
  }
  assert.equal(memberCanRemove(emptyEaters, "b"), false)
  const paid: Trip = {
    ...trip,
    payments: [{ id: "p1", from: "b", to: "a", amount: 100, status: "confirmed", ts: 1, daysLate: 0 }],
  }
  assert.equal(memberCanRemove(paid, "b"), false)
  assert.equal(memberCanRemove({ ...trip, members: trip.members.slice(0, 1) }, "a"), false)

  const even: Trip = {
    ...trip,
    expenses: [{ ...liveExpense("e1", "a", 1), amount: 30000, at: 1 }],
  }
  const settled: Trip = {
    ...even,
    payments: [{ id: "p1", from: "b", to: "a", amount: 10000, status: "confirmed", ts: 2, daysLate: 0 }],
  }
  assert.equal(balances(settled).b, 0)
  assert.equal(memberCanRemove(settled, "b"), true)
  assert.equal(memberCanRemove(settled, "c"), false)
  const gone: Trip = {
    ...settled,
    members: settled.members.map((member) => (member.id === "b" ? { ...member, leftAt: 3 } : member)),
  }
  assert.equal(balances(gone).a, balances(settled).a)
  assert.equal(balances(gone).c, balances(settled).c)
  assert.equal(balances(gone).b, 0)
  assert.equal(memberCanRemove(gone, "b"), false)
  const later: Trip = {
    ...gone,
    expenses: [...gone.expenses, { ...liveExpense("e2", "a", 4), amount: 20000, at: 4 }],
  }
  assert.ok((sharesOf(later, later.expenses[0]!)["b"] || 0) > 0)
  assert.equal(sharesOf(later, later.expenses[1]!)["b"], undefined)
  const latecomer: Trip = {
    ...trip,
    expenses: [{ ...liveExpense("e1", "a", 1), at: 1 }],
    members: [...trip.members, { id: "d", name: "D", gcash: "", joinedAt: 2 }],
  }
  assert.equal(memberCanRemove(latecomer, "d"), true)
  const snap = importTrip(exportTrip(gone))
  assert.equal(snap.members.find((member) => member.id === "b")?.leftAt, 3)
  const merged = mergeTrip(trip, gone, false)
  assert.equal(merged.members.find((member) => member.id === "b")?.leftAt, 3)
  console.log("ok  memberCanRemove")
}

{
  const trip: Trip = {
    id: "t-gc",
    joinCode: "GCSH-26",
    name: "GCash",
    treasurer: "a",
    gcash: "09170000000",
    open: true,
    roundTo: 0,
    members: [
      { id: "a", name: "A", gcash: "" },
      { id: "b", name: "B", gcash: "09171111111" },
    ],
    expenses: [],
    payments: [],
  }
  assert.equal(gcashOf(trip, "a"), "")
  assert.equal(gcashOf(trip, "b"), "09171111111")
  console.log("ok  gcashOf uses member number only")
}

{
  assert.equal(nameKey(" Carl "), "carl")
  assert.equal(findTakenName(["Carl", "Bea"], "carl"), "Carl")
  assert.equal(findTakenName(["Carl", "Bea"], "Carlo"), null)
  assert.equal(findTakenName(["Carl", "Bea"], "carl", "Carl"), null)
  const members = [
    { id: "a", name: "Carl" },
    { id: "b", name: "Bea" },
  ]
  assert.equal(findTakenMember(members, "CARL")?.id, "a")
  assert.equal(findTakenMember(members, "carl", "a"), null)
  assert.equal(findTakenMember(members, "Bea", "a")?.id, "b")
  const vsYou = collectUniqueNicknames("Carl", ["carl", "Bea"])
  assert.equal(vsYou.ok, false)
  if (!vsYou.ok) {
    assert.equal(vsYou.existing, "Carl")
    assert.equal(vsYou.vsYou, true)
  }
  const vsFriend = collectUniqueNicknames("Carl", ["Bea", "bea"])
  assert.equal(vsFriend.ok, false)
  if (!vsFriend.ok) {
    assert.equal(vsFriend.existing, "Bea")
    assert.equal(vsFriend.vsYou, false)
  }
  const unique = collectUniqueNicknames("Carl", ["Bea", "Carlo", "Carl B."])
  assert.equal(unique.ok, true)
  if (unique.ok) assert.deepEqual(unique.extra, ["Bea", "Carlo", "Carl B."])
  assert.equal(
    takenNicknameMessage("en", "Carl", true),
    "Carl is already you. Give them another nickname — not the same as Carl."
  )
  assert.equal(
    takenNicknameMessage("en", "Bea", false),
    "Bea is already on the roster. Use a different nickname so we can tell you apart."
  )
  console.log("ok  unique nicknames")
}

{
  assert.equal(titleCaseName("carl"), "Carl")
  assert.equal(titleCaseName("  DJ   "), "DJ")
  assert.equal(titleCaseName("Jigs 🏄‍♂️"), "Jigs 🏄‍♂️")
  assert.equal(titleCaseName("<script>Bea"), "Scriptbea")
  assert.equal(titleCaseName(""), "")
  assert.equal(titleCaseText("taxi"), "Taxi")
  assert.equal(titleCaseText("  halo-halo deluxe  "), "Halo-halo Deluxe")
  assert.equal(titleCaseText("KBBQ"), "KBBQ")
  assert.equal(titleCaseText("KBBQ night"), "KBBQ Night")
  assert.equal(titleCaseText("HALO-HALO DELUXE"), "HALO-HALO DELUXE")
  assert.equal(hasNameSeparator("Carl,"), true)
  assert.equal(hasNameSeparator("Carl"), false)
  assert.equal(hasNameSeparator("Carl & Mel"), true)
  assert.equal(hasNameSeparator("Carl&Mel"), false)
  assert.deepEqual(splitNameDraft("Carl, Mel, Pals", false), { complete: ["Carl", "Mel"], rest: "Pals" })
  assert.deepEqual(splitNameDraft("Carl, Mel, Pals", true), { complete: ["Carl", "Mel", "Pals"], rest: "" })
  assert.deepEqual(splitNameDraft("Carl & Mel", false), { complete: ["Carl"], rest: "Mel" })
  assert.deepEqual(splitNameDraft("Carl&Mel", false), { complete: [], rest: "Carl&Mel" })
  assert.deepEqual(splitNameDraft("Carl,\nMel", true), { complete: ["Carl", "Mel"], rest: "" })
  const qa = splitNameDraft("Bea, Bea, bea, <script>x, 🍕🔥, ZZZZZZZZZZZZZZZZZZZZZZZZZZ, , Jomar", true)
  assert.ok(qa.complete.includes("Jomar"))
  assert.ok(qa.complete.includes("🍕🔥"))
  const qaCommit = commitNames("Host", [], qa.complete)
  assert.ok(qaCommit.names.includes("Jomar"))
  assert.ok(qaCommit.skipped.length > 0)
  const vsYou = commitNames("Carl", [], ["carl", "Mel"])
  assert.deepEqual(vsYou.names, ["Mel"])
  assert.equal(vsYou.flash, "Carl")
  assert.equal(vsYou.vsYou, true)
  const vsFriend = commitNames("Carl", ["Mel"], ["mel", "Pals"])
  assert.deepEqual(vsFriend.names, ["Mel", "Pals"])
  assert.equal(vsFriend.flash, "Mel")
  assert.equal(vsFriend.vsYou, false)
  const trips = [
    {
      id: "t-real",
      members: [{ name: "Mel" }, { name: "Carl" }, { name: "Pals" }],
    },
    {
      id: "t-siargao",
      members: [{ name: "Tita" }],
    },
  ] as Trip[]
  assert.deepEqual(recentBarkadaNames(trips, "Carl", []), ["Mel", "Pals"])
  assert.deepEqual(recentBarkadaNames(trips, "Carl", ["Mel"]), ["Pals"])
  console.log("ok  member name chips")
}

{
  assert.equal(AVATARS.length, 10)
  assert.ok(AVATARS.includes("🌺") && AVATARS.includes("🦈"))
  assert.equal(sanitizeProfile({ name: "Bea", gcash: "0917", bankNote: "Maya preferred" }).bankNote, "Maya preferred")
  assert.equal(emptyState().lang, "en")
  assert.equal(hydrateState({ lang: "ceb", lakads: [] }).lang, "en")
  assert.equal(t("ceb", "gastos"), "Mga gasto")
  assert.equal(t("ceb", "needTripName"), t("tl", "needTripName"))

  const trip: Trip = {
    id: "t-sync",
    joinCode: "SYNC-26",
    name: "Sync",
    treasurer: "a",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "a", name: "Old", gcash: "111", claimedByUid: "uid1" },
      { id: "b", name: "Bea", gcash: "", claimedByUid: null },
    ],
    expenses: [],
    payments: [],
  }
  const claimed = syncProfileToClaimedMembers(
    [trip],
    { name: "New", gcash: "0917", avatar: "😎", bankNote: "" },
    { authUid: "uid1", as: "" }
  )
  assert.equal(claimed.lakads[0].members[0].name, "New")
  assert.equal(claimed.lakads[0].members[0].gcash, "0917")
  assert.equal(claimed.lakads[0].members[1].name, "Bea")
  assert.deepEqual(claimed.changedIds, ["t-sync"])

  const collide = syncProfileToClaimedMembers(
    [trip],
    { name: "Bea", gcash: "0918", avatar: "😎", bankNote: "" },
    { authUid: "uid1", as: "" }
  )
  assert.equal(collide.lakads[0].members[0].name, "Old")
  assert.equal(collide.lakads[0].members[0].gcash, "0918")
  console.log("ok  profile sync + i18n ceb")
}

{
  assert.equal(classifyLinkGoogleError("Manual linking is disabled"), "manual")
  assert.equal(classifyLinkGoogleError("Identity is already linked to another user"), "already")
  assert.equal(classifyLinkGoogleError("Provider is not enabled"), "provider")
  assert.equal(classifyLinkGoogleError("network exploded"), "error")
  assert.equal(oauthErrorFromUrl("?error=access_denied&error_description=User+denied+access", ""), "User denied access")
  assert.equal(oauthErrorFromUrl("", "#error=server_error"), "server_error")
  assert.equal(oauthErrorFromUrl("", ""), "")
  console.log("ok  google link errors")
}

{
  const unread: Nudge = {
    id: "n1",
    from: "a",
    to: "b",
    amount: 120000,
    persona: "conyo",
    message: "Hoy B, ₱1,200 please",
    ts: 10,
    read: false,
    status: "unread",
  }
  const seen: Nudge = { ...unread, id: "n2", ts: 11, read: true, status: "seen_zoned" }
  const base: Trip = {
    id: "t-nudge",
    joinCode: "NUDG-26",
    name: "Nudge",
    treasurer: "a",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "a", name: "A", gcash: "" },
      { id: "b", name: "B", gcash: "" },
    ],
    expenses: [
      {
        id: "e1",
        title: "food",
        amount: 20000,
        sc: false,
        payer: "a",
        method: "even",
        ex: [],
        items: [],
        addedBy: "a",
        status: "approved",
        ts: Date.now() - 5 * DAY,
      },
    ],
    payments: [],
    nudges: [unread, seen],
  }

  const roundTrip = importTrip(exportTrip(base))
  assert.equal(roundTrip.nudges?.length, 2)
  assert.equal(roundTrip.nudges?.[0]?.status, "unread")
  assert.equal(roundTrip.nudges?.[0]?.read, false)
  assert.equal(roundTrip.nudges?.[1]?.status, "seen_zoned")
  assert.equal(roundTrip.nudges?.[1]?.read, true)

  const localRead: Trip = {
    ...base,
    nudges: [{ ...unread, read: true, status: "read" }, seen],
  }
  const remoteUnread: Trip = { ...base, nudges: [unread] }
  const merged = mergeTrip(localRead, remoteUnread, true)
  const mergedOne = merged.nudges?.find((row) => row.id === "n1")
  const mergedSeen = merged.nudges?.find((row) => row.id === "n2")
  assert.equal(merged.nudges?.length, 2)
  assert.equal(mergedOne?.read, true)
  assert.equal(mergedOne?.status, "read")
  assert.equal(mergedSeen?.status, "seen_zoned")

  const keepSeen = mergeTrip(
    { ...base, nudges: [{ ...unread, read: true, status: "seen_zoned" }] },
    { ...base, nudges: [{ ...unread, read: true, status: "read" }] },
    true
  )
  assert.equal(keepSeen.nudges?.[0]?.status, "seen_zoned")

  assert.equal(hasUnsyncedRows(localRead, remoteUnread), true)
  assert.equal(hasUnsyncedRows(localRead, localRead), false)

  const cleared = resolvePairNudges(base.nudges, "b", "a", "a")
  assert.equal(cleared?.find((row) => row.id === "n1")?.status, "read")
  assert.equal(cleared?.find((row) => row.id === "n1")?.read, true)
  assert.equal(cleared?.find((row) => row.id === "n2")?.status, "seen_zoned")

  const now = Date.now()
  const stats = wrappedStats(base, now)
  assert.equal(stats.tampo?.id, "b")
  assert.equal(stats.seenZoner?.id, "b")
  assert.equal(stats.seenZoner?.value, 1)
  assert.ok(stats.tampo && stats.seenZoner && stats.seenZoner.id === stats.tampo.id)

  const otherSeen: Trip = {
    ...base,
    nudges: [
      unread,
      { ...seen, to: "a", from: "b" },
      { ...seen, id: "n3", to: "a", from: "b", ts: 12 },
    ],
  }
  const otherStats = wrappedStats(otherSeen, now)
  assert.equal(otherStats.tampo?.id, "b")
  assert.equal(otherStats.seenZoner?.id, "a")
  assert.equal(otherStats.seenZoner?.value, 2)
  console.log("ok  nudges sanitize/merge/wrapped")
}

{
  const sentAt = 1_700_000_000_000
  const unread: Nudge = {
    id: "n-cd",
    from: "a",
    to: "b",
    amount: 5000,
    persona: "default",
    message: "Please settle",
    ts: sentAt,
    read: false,
    status: "unread",
  }
  const pair = (nudges: Nudge[] | undefined, now: number) =>
    nudgeCooldownRemainingMs(nudges, "b", "a", "a", now)
  const locked = (nudges: Nudge[] | undefined, now: number) =>
    hasCooldownNudge(nudges, "b", "a", "a", now)

  assert.equal(pair(undefined, sentAt), 0)
  assert.equal(locked(undefined, sentAt), false)
  assert.equal(pair([], sentAt), 0)

  assert.equal(pair([unread], sentAt), NUDGE_COOLDOWN_MS)
  assert.equal(locked([unread], sentAt), true)

  const mid = sentAt + 3 * 60 * 1000
  assert.equal(pair([unread], mid), NUDGE_COOLDOWN_MS - 3 * 60 * 1000)
  assert.equal(locked([unread], mid), true)

  // Per-trip cooldown override + sanitize bounds (1–5 minutes).
  assert.equal(nudgeCooldownRemainingMs([unread], "b", "a", "a", sentAt + 60_000, 2 * 60_000), 60_000)
  assert.equal(hasCooldownNudge([unread], "b", "a", "a", sentAt + 60_000, 2 * 60_000), true)
  assert.equal(hasCooldownNudge([unread], "b", "a", "a", sentAt + 120_000, 2 * 60_000), false)
  assert.equal(sanitizeNudgeCooldown(99 * 60_000), NUDGE_COOLDOWN_MAX_MS)
  assert.equal(sanitizeNudgeCooldown(10_000), 60_000)
  assert.equal(sanitizeNudgeCooldown(undefined), NUDGE_COOLDOWN_MS)
  assert.equal(nudgeCooldownForTrip({ nudgeCooldownMs: 120_000 }), 120_000)
  assert.equal(nudgeCooldownForTrip({}), NUDGE_COOLDOWN_MS)

  const almost = sentAt + NUDGE_COOLDOWN_MS - 1
  assert.equal(pair([unread], almost), 1)
  assert.equal(locked([unread], almost), true)

  const expired = sentAt + NUDGE_COOLDOWN_MS
  assert.equal(pair([unread], expired), 0)
  assert.equal(locked([unread], expired), false)
  assert.equal(pair([unread], expired + 5_000), 0)
  assert.equal(locked([unread], expired + 5_000), false)

  const readNudge: Nudge = { ...unread, read: true, status: "read" }
  assert.equal(pair([readNudge], sentAt + 1_000), 0)
  assert.equal(locked([readNudge], sentAt + 1_000), false)

  const otherPair: Nudge = { ...unread, id: "n-other", from: "c", to: "d" }
  assert.equal(pair([otherPair], sentAt), 0)
  assert.equal(locked([otherPair], sentAt), false)

  const treasurerNudge: Nudge = { ...unread, id: "n-t", from: "t" }
  assert.equal(
    nudgeCooldownRemainingMs([treasurerNudge], "b", "a", "t", sentAt + 1_000),
    NUDGE_COOLDOWN_MS - 1_000
  )
  assert.equal(hasCooldownNudge([treasurerNudge], "b", "a", "t", sentAt + 1_000), true)

  const older: Nudge = { ...unread, id: "n-old", ts: sentAt - 60_000 }
  const newer: Nudge = { ...unread, id: "n-new", ts: sentAt }
  assert.equal(pair([older, newer], sentAt + 1_000), NUDGE_COOLDOWN_MS - 1_000)

  const future: Nudge = { ...unread, ts: sentAt + 5_000 }
  assert.equal(pair([future], sentAt), NUDGE_COOLDOWN_MS + 5_000)
  assert.equal(locked([future], sentAt), true)

  for (const now of [sentAt, mid, almost, expired, expired + 1]) {
    assert.equal(locked([unread], now), pair([unread], now) > 0)
  }
  console.log("ok  nudge cooldown remaining agrees with hasCooldownNudge")
}

{
  const base: Trip = {
    id: "t-em",
    joinCode: "EMRG-26",
    name: "Emergency",
    treasurer: "carl",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "carl", name: "Carl", gcash: "" },
      { id: "mel", name: "Mel", gcash: "" },
    ],
    expenses: [],
    payments: [],
  }
  const entry = {
    id: "em1",
    action: "treasurer_takeover" as const,
    actorMemberId: "mel",
    actorName: "Mel",
    details: "Emergency takeover due to unresponsive treasurer — phone in sea",
    ts: 100,
  }
  const localTakeover = appendEmergencyLog({ ...base, treasurer: "mel" }, entry)
  assert.equal(localTakeover.treasurer, "mel")
  assert.equal(emergencyLogOf(localTakeover).length, 1)
  assert.equal(appendEmergencyLog(localTakeover, entry).emergencyLog?.length, 1)

  const round = importTrip(exportTrip(localTakeover))
  assert.equal(round.treasurer, "mel")
  assert.equal(round.emergencyLog?.[0]?.id, "em1")
  assert.deepEqual(round, localTakeover)

  const emptyRound = importTrip(exportTrip(base))
  assert.equal(emptyRound.emergencyLog, undefined)
  assert.deepEqual(emptyRound, base)

  const garbage = sanitizeTrip({
    ...base,
    emergencyLog: [
      entry,
      { id: "bad", action: "nope", actorMemberId: "mel", actorName: "Mel", details: "x", ts: 1 },
      { id: "em1", action: "lock_reset", actorMemberId: "mel", actorName: "Mel", details: "dup", ts: 2 },
      { id: "em3", action: "crown_passed", actorMemberId: "carl", actorName: "Carl", details: "Passed crown to Mel", ts: 300 },
    ],
  })
  assert.equal(garbage.emergencyLog?.map((row) => row.id).join(","), "em1,em3")
  assert.equal(garbage.emergencyLog?.[0]?.action, "treasurer_takeover")

  assert.equal(hasUnsyncedRows(localTakeover, base), true)
  assert.equal(hasUnsyncedRows(localTakeover, localTakeover), false)
  assert.equal(shouldClearDirty(localTakeover, base), false)
  assert.equal(shouldClearDirty(localTakeover, localTakeover), true)

  const remoteLog = {
    id: "em2",
    action: "lock_reset" as const,
    actorMemberId: "carl",
    actorName: "Carl",
    details: "Reset device lock for Mel",
    ts: 200,
  }
  const merged = mergeTrip(localTakeover, { ...base, emergencyLog: [remoteLog] }, true)
  assert.equal(merged.treasurer, "mel")
  assert.equal(
    merged.emergencyLog
      ?.map((row) => row.id)
      .sort()
      .join(","),
    "em1,em2"
  )
  console.log("ok  emergency log sanitize/merge/unsynced")
}

{
  const base: Trip = {
    id: "t-crown",
    joinCode: "CRWN-26",
    name: "Crown",
    treasurer: "mel",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "carl", name: "Carl", gcash: "" },
      { id: "mel", name: "Mel", gcash: "" },
    ],
    expenses: [],
    payments: [],
    emergencyLog: [
      {
        id: "em-crown",
        action: "crown_passed",
        actorMemberId: "carl",
        actorName: "Carl",
        details: "Passed crown to Mel",
        ts: 100,
      },
    ],
  }
  const shown = unackedCrownPass(base, "mel")
  assert.equal(shown?.id, "em-crown")
  assert.equal(unackedCrownPass(base, "carl"), null)

  const acked = ackEmergencyLog(base, "em-crown")
  assert.equal(unackedCrownPass(acked, "mel"), null)
  assert.equal(acked.emergencyLog?.[0]?.ack, true)

  const round = importTrip(exportTrip(acked))
  assert.equal(round.emergencyLog?.[0]?.ack, true)
  assert.equal(hasUnsyncedRows(acked, base), true)

  const merged = mergeTrip(acked, base, true)
  assert.equal(merged.emergencyLog?.[0]?.ack, true)
  assert.equal(shouldClearDirty(acked, merged), true)
  console.log("ok  crown pass ack/banner helpers")
}

{
  const siargao = seed().lakads[0]
  const sentPay = siargao.payments.find((payment) => payment.status === "sent")
  const confirmedPay = siargao.payments.find((payment) => payment.id === "p2")
  const otherConfirmed = siargao.payments.find((payment) => payment.id === "p1")
  assert.ok(sentPay && confirmedPay && otherConfirmed)

  assert.equal(canCancelSent("pals", siargao, sentPay), true)
  assert.equal(canCancelSent("carl", siargao, sentPay), true)
  assert.equal(canCancelSent("mel", siargao, sentPay), false)
  assert.equal(canConfirmPayment("carl", siargao, sentPay), true)
  assert.equal(canConfirmPayment("pals", siargao, sentPay), false)
  assert.equal(canConfirmPayment("mel", siargao, sentPay), false)
  assert.equal(canRevertConfirmed("carl", siargao, confirmedPay), true)
  assert.equal(canRevertConfirmed("jam", siargao, confirmedPay), false)
  assert.equal(canRevertConfirmed("jam", siargao, otherConfirmed), true)
  assert.equal(canRevertConfirmed("pals", siargao, otherConfirmed), false)
  assert.equal(canRevertConfirmed("mel", siargao, otherConfirmed), false)
  assert.equal(applyUndoPayment(siargao, sentPay, "mel", Date.now()).ok, false)
  assert.equal(applyUndoPayment(siargao, confirmedPay, "jam", Date.now()).ok, false)

  const sentToJam = {
    id: "p-sent-jam",
    from: "mel",
    to: "jam",
    amount: 15000,
    status: "sent" as const,
    ts: Date.now(),
    daysLate: 2,
  }
  const tripWithJamSent = { ...siargao, payments: [...siargao.payments, sentToJam] }
  assert.equal(canCancelSent("mel", tripWithJamSent, sentToJam), true)
  assert.equal(canCancelSent("jam", tripWithJamSent, sentToJam), true)
  assert.equal(canCancelSent("carl", tripWithJamSent, sentToJam), true)
  assert.equal(canCancelSent("pals", tripWithJamSent, sentToJam), false)
  assert.equal(canConfirmPayment("jam", tripWithJamSent, sentToJam), true)
  assert.equal(canConfirmPayment("carl", tripWithJamSent, sentToJam), true)
  assert.equal(canConfirmPayment("mel", tripWithJamSent, sentToJam), false)
  assert.equal(canConfirmPayment("pals", tripWithJamSent, sentToJam), false)
  assert.equal(applyUndoPayment(tripWithJamSent, sentToJam, "pals", Date.now()).ok, false)

  const balsBeforeSent = balances(siargao)
  const cancelled = applyUndoPayment(siargao, sentPay, "pals", Date.now())
  assert.equal(cancelled.ok, true)
  if (!cancelled.ok) throw new Error("expected cancel")
  assert.equal(cancelled.kind, "cancel")
  assert.equal(cancelled.trip.payments.some((payment) => payment.id === sentPay.id), false)
  assert.deepEqual(balances(cancelled.trip), balsBeforeSent)
  assert.equal((cancelled.trip.nudges || []).length, (siargao.nudges || []).length)
  checkTrip(cancelled.trip, "cancel sent")

  const balsBeforeJamSent = balances(tripWithJamSent)
  for (const actor of ["mel", "jam", "carl"] as const) {
    const undone = applyUndoPayment(tripWithJamSent, sentToJam, actor, Date.now())
    assert.equal(undone.ok, true)
    if (!undone.ok) throw new Error("expected cancel by " + actor)
    assert.equal(undone.kind, "cancel")
    assert.equal(undone.trip.payments.some((payment) => payment.id === sentToJam.id), false)
    assert.deepEqual(balances(undone.trip), balsBeforeJamSent)
    checkTrip(undone.trip, "cancel sent by " + actor)
  }

  const balsBeforeConfirm = balances(siargao)
  const stamp = Date.now()
  const fakeNews = makeFakeNewsNudge(siargao, confirmedPay, "carl", "default", "tl", stamp)
  const reverted = applyUndoPayment(siargao, confirmedPay, "carl", stamp, fakeNews)
  assert.equal(reverted.ok, true)
  if (!reverted.ok) throw new Error("expected revert")
  assert.equal(reverted.kind, "revert")
  const nextPay = reverted.trip.payments.find((payment) => payment.id === confirmedPay.id)
  assert.equal(nextPay?.status, "sent")
  assert.equal(nextPay?.ts, stamp)
  assert.equal(balances(reverted.trip)[confirmedPay.from], balsBeforeConfirm[confirmedPay.from] - confirmedPay.amount)
  assert.equal(balances(reverted.trip)[confirmedPay.to], balsBeforeConfirm[confirmedPay.to] + confirmedPay.amount)
  const news = (reverted.trip.nudges || []).find((nudge) => nudge.id === fakeNews.id)
  assert.ok(news)
  assert.equal(news?.to, confirmedPay.from)
  assert.equal(news?.from, "carl")
  assert.equal(news?.read, false)
  assert.equal(news?.status, "unread")
  assert.ok(news && news.message.length > 10 && !/\{\w+\}/.test(news.message))
  checkTrip(reverted.trip, "revert confirmed")

  for (const persona of PERSONAS) {
    for (const lang of ["en", "tl"] as const) {
      const msg = fakeNewsReminder(persona.id, lang, {
        from: "Tin",
        to: "Migs",
        amt: "₱200.00",
        trip: "Siargao",
      })
      assert.ok(msg.length > 10 && !/\{\w+\}/.test(msg), "fake news filled: " + persona.id + " " + lang)
    }
  }
  console.log("ok  undo/revert payment + fake news")
}

{
  const base: Trip = {
    id: "t-installment",
    joinCode: "INST-00",
    name: "Installment Trip",
    treasurer: "a",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "a", name: "Ana", gcash: "" },
      { id: "b", name: "Ben", gcash: "" },
      { id: "c", name: "Cara", gcash: "" },
    ],
    expenses: [
      {
        id: "e-inst",
        title: "Dinner",
        amount: 30000,
        sc: false,
        payer: "a",
        method: "even",
        ex: [],
        items: [],
        addedBy: "a",
        status: "approved",
        ts: 1,
      },
    ],
    payments: [],
  }
  const confirm = (trip: Trip, id: string, ts: number): Trip => ({
    ...trip,
    payments: trip.payments.map((payment) =>
      payment.id === id ? { ...payment, status: "confirmed" as const, ts } : payment
    ),
  })

  assert.equal(installmentAmountError(0, 10000), "invalid_amount")
  assert.equal(installmentAmountError(-5, 10000), "invalid_amount")
  assert.equal(installmentAmountError(1.5, 10000), "invalid_amount")
  assert.equal(installmentAmountError(Number.NaN, 10000), "invalid_amount")
  assert.equal(installmentAmountError(10001, 10000), "over_limit")
  assert.equal(installmentAmountError(10000, 10000), null)

  const initialBalances = balances(base)
  const first = applyInstallmentSent(base, "b", "a", 4000, "b", 100)
  assert.equal(first.ok, true)
  if (!first.ok) throw new Error("expected first installment")
  assert.equal(first.payment.amount, 4000)
  assert.equal(first.payment.status, "sent")
  assert.equal(pendingAmountFor(first.trip, "b", "a"), 4000)
  assert.deepEqual(balances(first.trip), initialBalances)
  assert.equal(transfers(first.trip).find((row) => row.from === "b" && row.to === "a")?.amount, 10000)
  checkTrip(first.trip, "first installment sent")

  const duplicate = applyInstallmentSent(first.trip, "b", "a", 1000, "b", 110)
  assert.equal(duplicate.ok, false)
  if (duplicate.ok) throw new Error("expected pending guard")
  assert.equal(duplicate.code, "pending")

  const invalid = applyInstallmentSent(base, "b", "a", 0, "b", 100)
  assert.equal(invalid.ok, false)
  if (invalid.ok) throw new Error("expected invalid guard")
  assert.equal(invalid.code, "invalid_amount")

  const over = applyInstallmentSent(base, "b", "a", 10001, "b", 100)
  assert.equal(over.ok, false)
  if (over.ok) throw new Error("expected over-limit guard")
  assert.equal(over.code, "over_limit")

  const stranger = applyInstallmentSent(base, "b", "a", 1000, "c", 100)
  assert.equal(stranger.ok, false)
  if (stranger.ok) throw new Error("expected permission guard")
  assert.equal(stranger.code, "not_allowed")

  const noLeg = applyInstallmentSent(base, "a", "b", 1000, "a", 100)
  assert.equal(noLeg.ok, false)
  if (noLeg.ok) throw new Error("expected no-transfer guard")
  assert.equal(noLeg.code, "no_transfer")

  const firstConfirmed = confirm(first.trip, first.payment.id, 200)
  assert.equal(balances(firstConfirmed).a, 16000)
  assert.equal(balances(firstConfirmed).b, -6000)
  assert.equal(transfers(firstConfirmed).find((row) => row.from === "b" && row.to === "a")?.amount, 6000)
  checkTrip(firstConfirmed, "first installment confirmed")
  assert.equal(canRevertConfirmed("a", firstConfirmed, firstConfirmed.payments[0]!), true)

  const second = applyInstallmentSent(firstConfirmed, "b", "a", 2500, "a", 300)
  assert.equal(second.ok, true)
  if (!second.ok) throw new Error("expected second installment")
  checkTrip(second.trip, "second installment sent")
  assert.equal(canRevertConfirmed("a", second.trip, second.trip.payments[0]!), false)
  assert.equal(
    applyUndoPayment(second.trip, second.trip.payments[0]!, "a", 310).ok,
    false,
    "cannot revert an older confirmed installment while another is pending"
  )
  const cancelledSecond = applyUndoPayment(second.trip, second.payment, "b", 320)
  assert.equal(cancelledSecond.ok, true)
  if (!cancelledSecond.ok) throw new Error("expected second installment cancel")
  assert.equal(canRevertConfirmed("a", cancelledSecond.trip, cancelledSecond.trip.payments[0]!), true)
  checkTrip(cancelledSecond.trip, "second installment cancelled")

  const secondConfirmed = confirm(second.trip, second.payment.id, 400)
  assert.equal(transfers(secondConfirmed).find((row) => row.from === "b" && row.to === "a")?.amount, 3500)

  const finalB = applyInstallmentSent(secondConfirmed, "b", "a", 3500, "b", 500)
  assert.equal(finalB.ok, true)
  if (!finalB.ok) throw new Error("expected final b installment")
  const allSettled = confirm(finalB.trip, finalB.payment.id, 600)
  const noMoreB = applyInstallmentSent(allSettled, "b", "a", 100, "b", 650)
  assert.equal(noMoreB.ok, false)
  if (noMoreB.ok) throw new Error("expected no remaining b leg")
  assert.equal(noMoreB.code, "no_transfer")
  const finalC = applyInstallmentSent(allSettled, "c", "a", 10000, "c", 700)
  assert.equal(finalC.ok, true)
  if (!finalC.ok) throw new Error("expected final c installment")
  const settledTrip = confirm(finalC.trip, finalC.payment.id, 800)
  assert.equal(transfers(settledTrip).length, 0)
  assert.equal(isSettledTrip(settledTrip), true)
  checkTrip(settledTrip, "all installments settled")

  const benMath = explainMemberBalance(settledTrip, "b")
  assert.equal(benMath.totalMyConsumption, 10000)
  assert.equal(benMath.totalPaidByMe, 0)
  assert.equal(benMath.confirmedSentByMe, 10000)
  assert.equal(benMath.netBalance, 0)
  assert.equal(benMath.lineItems.length, 1)
  assert.equal(benMath.lineItems[0]?.title, "Dinner")
  const anaMath = explainMemberBalance(settledTrip, "a")
  assert.equal(anaMath.totalPaidByMe, 30000)
  assert.equal(anaMath.totalMyConsumption, 10000)
  assert.equal(anaMath.confirmedReceivedByMe, 20000)
  assert.equal(anaMath.netBalance, 0)
  assert.equal(anaMath.lineItems.length, 1)
  assert.equal(settledTrip.payments.filter((payment) => payment.from === "b").length, 3)
  assert.deepEqual(importTrip(exportTrip(settledTrip)), settledTrip)

  const rounded: Trip = {
    ...base,
    id: "t-installment-round",
    roundTo: 100,
    members: base.members.slice(0, 2),
    expenses: [{ ...base.expenses[0]!, id: "e-round", amount: 840 }],
  }
  const roundedLeg = transfers(rounded)[0]
  assert.ok(roundedLeg)
  assert.equal(roundedLeg.amount, 420)
  assert.equal(roundedLeg.pay, 400)
  const roundedOver = applyInstallmentSent(rounded, "b", "a", 421, "b", 900)
  assert.equal(roundedOver.ok, false)
  if (roundedOver.ok) throw new Error("expected exact-cap guard")
  assert.equal(roundedOver.code, "over_limit")
  const roundedExact = applyInstallmentSent(rounded, "b", "a", 420, "b", 910)
  assert.equal(roundedExact.ok, true)
  if (!roundedExact.ok) throw new Error("expected exact rounded-trip installment")
  checkTrip(confirm(roundedExact.trip, roundedExact.payment.id, 920), "rounded installment settled")
  console.log("ok  installment payments: partial, guards, settle, breakdown")
}

{
  const memory = new Map<string, string>()
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    writable: true,
    value: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => void memory.set(key, value),
      removeItem: (key: string) => void memory.delete(key),
      clear: () => memory.clear(),
      key: (index: number) => Array.from(memory.keys())[index] ?? null,
      get length() {
        return memory.size
      },
    },
  })
  const { useBarkadaStore } = await import("../lib/store.tsx")
  const store = useBarkadaStore
  const initial = seed()
  const trip = initial.lakads[1]!
  const leg = transfers(trip)[0]!
  assert.ok(leg)
  store.setState({
    state: {
      ...initial,
      lakads: [trip],
      activeId: trip.id,
      as: leg.from,
      lang: "en",
    },
  })

  const tooMuch = store.getState().markPaid(leg.from, leg.to, leg.amount + 1)
  assert.equal(tooMuch.ok, false)
  assert.ok(tooMuch.message.includes(peso(leg.amount)))
  const zero = store.getState().markPaid(leg.from, leg.to, 0)
  assert.equal(zero.ok, false)

  const balancesBeforeStore = balances(trip)
  const partial = store.getState().markPaid(leg.from, leg.to, 5000)
  assert.equal(partial.ok, true)
  const sentTrip = store.getState().state.lakads[0]!
  assert.deepEqual(balances(sentTrip), balancesBeforeStore)
  assert.equal(sentTrip.payments.at(-1)?.amount, 5000)
  assert.equal(sentTrip.payments.at(-1)?.status, "sent")
  assert.equal(store.getState().markPaid(leg.from, leg.to, 1000).ok, false)
  assert.equal(store.getState().undoPayment(sentTrip.payments.at(-1)!.id).ok, true)
  assert.equal(store.getState().state.lakads[0]!.payments.length, trip.payments.length)

  assert.equal(store.getState().markPaid(leg.from, leg.to, 5000).ok, true)
  const pending = store.getState().state.lakads[0]!.payments.at(-1)!
  store.setState({ state: { ...store.getState().state, as: trip.treasurer } })
  const confirmed = store.getState().confirmPayment(pending.id)
  assert.equal(confirmed.ok, true)
  const afterConfirm = store.getState().state.lakads[0]!
  assert.equal(
    transfers(afterConfirm).find((row) => row.from === leg.from && row.to === leg.to)?.amount,
    leg.amount - 5000
  )
  console.log("ok  installment store flow: markPaid, guards, cancel, confirm")
}

{
  const treas = "mg"
  assert.equal(hatianViewerRole("mg", treas, "mg", "bea"), "debtor")
  assert.equal(canCopyTransfer("mg", treas, "mg", "bea"), true)
  assert.equal(canNudgeTransfer("mg", treas, "mg", "bea"), false)
  assert.equal(canMarkTransferSent("mg", treas, "mg", "bea"), true)
  assert.equal(canConfirmTransfer("mg", treas, "mg", "bea"), false)

  assert.equal(hatianViewerRole("bea", treas, "jp", "bea"), "creditor")
  assert.equal(canCopyTransfer("bea", treas, "jp", "bea"), false)
  assert.equal(canNudgeTransfer("bea", treas, "jp", "bea"), true)
  assert.equal(canMarkTransferSent("bea", treas, "jp", "bea"), true)
  assert.equal(canConfirmTransfer("bea", treas, "jp", "bea"), true)

  assert.equal(hatianViewerRole("mg", treas, "jp", "bea"), "treasurer_overseeing")
  assert.equal(canCopyTransfer("mg", treas, "jp", "bea"), false)
  assert.equal(canNudgeTransfer("mg", treas, "jp", "bea"), true)
  assert.equal(canMarkTransferSent("mg", treas, "jp", "bea"), true)
  assert.equal(canConfirmTransfer("mg", treas, "jp", "bea"), true)

  assert.equal(hatianViewerRole("tin", treas, "jp", "bea"), "uninvolved")
  assert.equal(canCopyTransfer("tin", treas, "jp", "bea"), false)
  assert.equal(canNudgeTransfer("tin", treas, "jp", "bea"), false)
  assert.equal(canMarkTransferSent("tin", treas, "jp", "bea"), false)
  assert.equal(canConfirmTransfer("tin", treas, "jp", "bea"), false)

  const siargao = seed().lakads[0]
  const otherPair = transfers(siargao).find((row) => row.from !== siargao.treasurer && row.to !== siargao.treasurer)
  assert.ok(otherPair)
  const assist = reminder(siargao, otherPair, "default", "en", Date.now(), { fromTreasurer: true })
  const plainNudge = reminder(siargao, otherPair, "default", "en", Date.now())
  assert.ok(assist.includes("Treasurer assist"))
  assert.ok(assist.includes("Carl"))
  assert.ok(assist.includes(memberName(siargao, otherPair.to)))
  assert.ok(assist.includes(memberName(siargao, otherPair.from)))
  assert.ok(!/\{\w+\}/.test(assist))
  assert.equal(plainNudge.includes("Treasurer assist"), false)
  console.log("ok  hatian viewer roles + treasurer assist reminder")
}

{
  const siargao = seed().lakads[0]
  const timeline = tripActivityLog(siargao)
  assert.ok(timeline.length >= siargao.expenses.length + siargao.payments.length)
  assert.equal(timeline[0].ts >= timeline[timeline.length - 1].ts, true)
  assert.ok(timeline.some((row) => row.id === "al-e-e6" && row.message.includes("Pending approval")))
  assert.ok(timeline.some((row) => row.id === "al-pok-p1" && row.category === "bayad"))
  assert.ok(timeline.some((row) => row.id === "al-p-p3" && row.message.includes("marked")))

  const first = {
    id: "al-1",
    category: "gastos" as const,
    icon: "🧾",
    actorName: "Migs",
    message: "Migs added 'Halo'",
    ts: 200,
  }
  const logged = logActivity(siargao, first)
  assert.equal(logged.activityLog?.[0]?.id, "al-1")
  assert.equal(logActivity(logged, first).activityLog?.length, 1)

  let capped = logged
  for (let i = 0; i < ACTIVITY_LOG_CAP + 5; i++) {
    capped = logActivity(capped, {
      id: "al-cap-" + i,
      category: "admin",
      icon: "👑",
      actorName: "Migs",
      message: "cap " + i,
      ts: 300 + i,
    })
  }
  assert.equal(capped.activityLog?.length, ACTIVITY_LOG_CAP)
  assert.equal(capped.activityLog?.[0]?.id, "al-cap-" + (ACTIVITY_LOG_CAP + 4))

  const round = importTrip(exportTrip(logged))
  assert.equal(round.activityLog?.[0]?.id, "al-1")
  assert.deepEqual(round.activityLog, logged.activityLog)

  const remote = {
    id: "al-2",
    category: "bayad" as const,
    icon: "✅",
    actorName: "Bea",
    message: "Bea confirmed ₱1.00",
    amount: 100,
    ts: 400,
  }
  const merged = mergeActivityLog(logged.activityLog || [], [remote])
  assert.equal(merged.map((row) => row.id).join(","), "al-2,al-1")

  const tripMerged = mergeTrip(logged, { ...siargao, activityLog: [remote] }, true)
  assert.equal(hasUnsyncedRows(logged, siargao), true)
  assert.ok(tripMerged.activityLog?.some((row) => row.id === "al-1"))
  assert.ok(tripMerged.activityLog?.some((row) => row.id === "al-2"))

  const garbage = sanitizeTrip({
    ...siargao,
    activityLog: [
      first,
      { id: "bad", category: "nope", icon: "x", actorName: "A", message: "x", ts: 1 },
      { id: "al-1", category: "admin", icon: "👑", actorName: "Dup", message: "dup", ts: 2 },
    ],
  })
  assert.equal(garbage.activityLog?.map((row) => row.id).join(","), "al-1")

  assert.equal(activityAgo(1000, 1000), "Just now")
  assert.equal(activityAgo(1000, 1000 + 15 * 60_000), "15m ago")
  assert.equal(activityAgo(1000, 1000 + 2 * DAY), "2d ago")

  assert.equal(unreadActivityCount(siargao, 0), 0)
  assert.ok(unreadActivityCount(siargao, 1) > 0)
  assert.equal(isSettledTrip(siargao), false)
  assert.equal(isSettledTrip({ ...siargao, expenses: [], payments: [] }), false)

  const settled = {
    ...siargao,
    members: [
      { id: "a", name: "A", gcash: "", claimedByUid: "1" },
      { id: "b", name: "B", gcash: "", claimedByUid: "2" },
    ],
    treasurer: "a",
    expenses: [
      {
        id: "e-hub",
        title: "Halo",
        amount: 10000,
        sc: false,
        payer: "a",
        method: "even" as const,
        ex: [],
        items: [],
        addedBy: "a",
        status: "approved" as const,
        ts: 1,
      },
    ],
    payments: [
      {
        id: "p-hub",
        from: "b",
        to: "a",
        amount: 5000,
        status: "confirmed" as const,
        ts: 2,
        daysLate: 0,
      },
    ],
    activityLog: [],
    nudges: [],
  }
  assert.equal(isSettledTrip(settled), true)
  assert.equal(isDramaticActivity(remote), true)
  assert.equal(isDramaticActivity(first), false)
  const resibo = activityResiboText(
    {
      id: "al-sz-1",
      category: "bayad",
      icon: "👀",
      actorName: "Jigs",
      message: "Jigs seen-zoned Bea's reminder for ₱850.00",
      amount: 85000,
      ts: Date.parse("2026-10-23T14:14:00"),
    },
    { ...siargao, joinCode: "HIKE-26" },
    Date.parse("2026-10-23T14:20:00"),
    "https://barkada-split-bywn.vercel.app"
  )
  assert.ok(resibo.startsWith("📜 RECEIPT ALERT (Tally): 👀 Jigs SEEN ZONED"))
  assert.ok(resibo.includes("Today at"))
  assert.ok(resibo.includes("/join/HIKE-26"))
  assert.ok(wrappedShareText(siargao, Date.now()).includes("TRIP WRAPPED"))
  console.log("ok  activity log backfill/sanitize/merge")
}

{
  function taliTrip(over: Partial<Trip> = {}): Trip {
    return {
      id: "t-tali",
      joinCode: "TALI-00",
      name: "Elyu",
      treasurer: "a",
      gcash: "",
      open: false,
      roundTo: 0,
      members: [
        { id: "a", name: "Bea", gcash: "" },
        { id: "b", name: "Jigs", gcash: "" },
      ],
      expenses: [],
      payments: [],
      ...over,
    }
  }
  function bill(over: Partial<Expense> = {}): Expense {
    return {
      id: "e1",
      title: "Unli",
      amount: 100000,
      sc: false,
      payer: "a",
      method: "even",
      ex: [],
      items: [],
      addedBy: "a",
      status: "approved",
      ts: 0,
      ...over,
    }
  }

  assert.equal(getMascotAvatar("chill"), "🦦🕶️")
  assert.equal(getMascotAvatar("detective"), "🦦🔍")
  assert.equal(personaMood("conyo"), "conyo")
  assert.equal(personaMood("tita"), "tita")
  assert.equal(personaMood("guilttrip"), "tampo")
  assert.equal(personaMood("corporate"), "detective")
  assert.ok(signTaliNudge("Hoy bayad na").endsWith(TALI_NUDGE_SIGNATURE))

  const pending = taliTrip({
    expenses: [
      bill({ id: "p1", status: "pending" }),
      bill({
        id: "p2",
        status: "approved",
        pendingEdit: {
          title: "Unli",
          amount: 120000,
          sc: false,
          payer: "a",
          method: "even",
          ex: [],
          items: [],
          editedBy: "b",
          ts: 1,
        },
      }),
    ],
  })
  const treas = getHeroCommentary(pending, "a", "gastos", 0)
  assert.equal(treas.mood, "detective")
  assert.match(treas.lines[0], /may 2 pending gastos/)

  const seen = taliTrip({
    expenses: [bill()],
    nudges: [
      {
        id: "n1",
        from: "a",
        to: "b",
        amount: 50000,
        persona: "conyo",
        message: "bayad",
        ts: 4,
        read: true,
        status: "seen_zoned",
      },
    ],
  })
  const zoned = getHeroCommentary(seen, "a", "hatian", 0)
  assert.equal(zoned.mood, "tampo")
  assert.match(zoned.lines[0], /Na-SEEN ZONE ni Jigs/)

  const owing = taliTrip({ expenses: [bill({ ts: 0 })] })
  const tita = getHeroCommentary(owing, "b", "hatian", 3 * DAY)
  assert.equal(tita.mood, "tita")
  assert.match(tita.lines[0], /Huy Jigs, 3 days na/)
  assert.ok(tita.lines[0].includes(peso(50000)))
  assert.ok(tita.lines[0].includes("Bea"))

  const strictSulk = getHeroCommentary(
    taliTrip({ sulkStartDays: 3, expenses: [bill({ ts: 0 })] }),
    "b",
    "hatian",
    2 * DAY
  )
  assert.equal(strictSulk.mood, "tita")
  const patientSulk = taliTrip({ sulkStartDays: 14, expenses: [bill({ ts: 0 })] })
  assert.notEqual(getHeroCommentary(patientSulk, "b", "hatian", 6 * DAY).mood, "tita")
  assert.equal(getHeroCommentary(patientSulk, "b", "hatian", 7 * DAY).mood, "tita")

  const chill = getHeroCommentary(taliTrip({ expenses: [bill()] }), "a", "gastos", 0)
  assert.equal(chill.mood, "chill")
  assert.match(chill.lines[0], /Grabe si Bea/)
  assert.ok(chill.lines[0].includes(peso(100000)))

  const settled = taliTrip({
    expenses: [bill({ amount: 10000 })],
    payments: [{ id: "pay1", from: "b", to: "a", amount: 5000, status: "confirmed", ts: 2, daysLate: 0 }],
  })
  const fiesta = getHeroCommentary(settled, "a", "gastos", 2)
  assert.equal(fiesta.mood, "fiesta")
  assert.match(fiesta.lines[0], /Quits na lahat/)

  const empty = getHeroCommentary(taliTrip(), "a", "gastos", 0)
  assert.equal(empty.mood, "chill")
  assert.ok(!empty.lines[0].includes("Quits na lahat"))

  const rich = getExpenseReaction({
    amount: 500000,
    method: "even",
    excludedNames: [],
    head: 250000,
    payingCount: 2,
  })
  assert.ok(rich)
  assert.match(rich.message, /pang-rich kid/)
  const libre = getExpenseReaction({
    amount: 20000,
    method: "libre",
    excludedNames: ["Bea"],
    head: 20000,
    payingCount: 1,
  })
  assert.ok(libre)
  assert.match(libre.message, /Libre si Bea/)
  const pwera = getExpenseReaction({
    amount: 30000,
    method: "exclude",
    excludedNames: ["Jigs"],
    head: 15000,
    payingCount: 2,
  })
  assert.ok(pwera)
  assert.match(pwera.message, /Pwera si Jigs/)
  assert.equal(
    getExpenseReaction({ amount: 0, method: "libre", excludedNames: ["Bea"], head: 0, payingCount: 0 }),
    null
  )

  const roast = getWrappedVerdict(taliTrip({ expenses: [bill()] }), 0, 0)
  assert.equal(roast.includes("{"), false)
  assert.ok(roast.split(". ").length >= 2)
  const nextSeed = cycleWrappedRoast("t-tali")
  assert.equal(nextSeed, 1)
  assert.equal(wrappedRoastSeed("t-tali"), 1)
  assert.ok(wrappedShareText(taliTrip({ expenses: [bill()] }), 0).includes("🐾 TALLY:"))
  console.log("ok  tali companion commentary")
}

{
  const lakads = seed().lakads
  const ids = { authUid: "", profileName: "Carl" }
  const seat = homeSeat(lakads[0], ids)
  assert.equal(seat?.id, "carl")
  let owed = 0
  let owe = 0
  for (const trip of lakads) {
    const mine = homeSeat(trip, ids)
    if (!mine) continue
    const net = balances(trip)[mine.id] || 0
    if (net > 0) owed += net
    else if (net < 0) owe += -net
  }
  const totals = homeTotals(lakads, ids)
  assert.equal(totals.totalOwedToMe, owed)
  assert.equal(totals.totalIOwe, owe)
  assert.equal(totals.overallNet, owed - owe)
  assert.ok(lakads.every((trip) => isActiveTrip(trip) !== isSettledTrip(trip)))
  assert.deepEqual(homeTotals(lakads, { authUid: "", profileName: "" }), {
    totalOwedToMe: 0,
    totalIOwe: 0,
    overallNet: 0,
  })
  console.log("ok  home dashboard totals")
}

{
  const trip = seed().lakads[0]!
  const nudge = {
    id: "n-home",
    from: "carl",
    to: "mel",
    amount: 25000,
    persona: "default" as const,
    message: "Mel, bayaran mo na si Carl",
    ts: 1_700_000_500_000,
    read: false,
    status: "unread" as const,
  }
  const withNudge = {
    ...trip,
    nudges: [...(trip.nudges || []), nudge],
    payments: trip.payments.filter((payment) => payment.status === "confirmed"),
    expenses: trip.expenses.filter((expense) => expense.status === "approved"),
  }
  const mel = homeAttention([withNudge], { authUid: "", profileName: "Mel" })
  const nudgeItem = mel.find((item) => item.kind === "nudge")
  assert.ok(nudgeItem)
  assert.equal(nudgeItem.nudgeId, "n-home")
  assert.equal(nudgeItem.fromId, "carl")
  assert.equal(nudgeItem.toId, "mel")
  assert.equal(nudgeItem.amount, 25000)
  assert.equal(nudgeItem.message, "Mel, bayaran mo na si Carl")
  assert.equal(nudgeItem.ts, 1_700_000_500_000)
  assert.equal(nudgeItem.tab, "hatian")
  assert.ok(nudgeItem.focusKey)
  const [from, to] = (nudgeItem.focusKey || "").split(">")
  assert.equal(from, "mel")
  assert.ok(transfers(withNudge).some((row) => row.from === from && row.to === to))
  assert.equal(mel[0].kind, "nudge")
  const carl = homeAttention([withNudge], { authUid: "", profileName: "Carl" })
  assert.equal(carl.some((item) => item.kind === "nudge"), false)
  console.log("ok  home nudges lead attention with a settle focus key")
}

{
  const makeTrip = (id: string, name: string): Trip => ({
    id,
    joinCode: id.toUpperCase(),
    name,
    treasurer: "carl",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "carl", name: "Carl", gcash: "" },
      { id: "mel", name: "Mel", gcash: "" },
      { id: "jam", name: "Jam", gcash: "" },
    ],
    expenses: [
      { ...liveExpense("e-" + id, "carl", 1), title: "Van", amount: 300000, payer: "carl", splitVersion: 2, participants: ["carl", "mel"], status: "approved" },
    ],
    payments: [{ id: "p-" + id, from: "jam", to: "carl", amount: 1000, status: "sent", ts: 2 }],
  })
  const trips = [makeTrip("trip-a", "Trip A"), makeTrip("trip-b", "Trip B")]
  const ids = { authUid: "", profileName: "Carl", as: "carl" }
  const groups = owedByTrip(trips, ids)
  assert.equal(groups.length, 2)
  assert.deepEqual(groups.map((group) => group.tripName), ["Trip A", "Trip B"])
  for (const group of groups) {
    assert.ok(group.totalOwedToMe > 0)
    assert.equal(group.debtors.length, 1)
    assert.equal(group.debtors[0]?.toId, "carl")
    assert.equal(group.debtors[0]?.fromId, "mel")
    assert.equal(group.debtors[0]?.focusKey, "mel>carl")
  }
  const oneTrip = owedByTrip([trips[0]!], ids)
  assert.equal(oneTrip.length, 1)
  const confirm = homeAttention(trips, ids).find((item) => item.kind === "confirm")
  assert.equal(confirm?.focusKey, "jam>carl")
  assert.equal(confirm?.tripId, "trip-a")
  const scopedConfirm = homeAttention([trips[1]!], ids).find((item) => item.kind === "confirm")
  assert.equal(scopedConfirm?.tripId, "trip-b")
  console.log("ok  owedByTrip groups owed rows per trip with settle focus keys")
}

{
  const photoTrip: Trip = {
    ...empty,
    coverPhotoUrl: "https://example.com/c.jpg",
    wrappedPhotos: ["https://example.com/w.jpg"],
    expenses: [
      {
        id: "e1",
        title: "KBBQ",
        amount: 420000,
        sc: false,
        payer: "a",
        method: "even",
        ex: [],
        items: [],
        addedBy: "a",
        status: "approved",
        ts: 1,
        photoUrl: "data:image/jpeg;base64,abc",
        photoType: "memory",
      },
      {
        id: "e2",
        title: "Resibo",
        amount: 100,
        sc: false,
        payer: "a",
        method: "even",
        ex: [],
        items: [],
        addedBy: "a",
        status: "approved",
        ts: 2,
        photoUrl: "data:image/jpeg;base64,def",
        photoType: "receipt",
      },
    ],
  }
  const clean = sanitizeTrip(photoTrip)
  assert.equal(clean.coverPhotoUrl, "https://example.com/c.jpg")
  assert.equal(clean.expenses[0]?.photoUrl, "data:image/jpeg;base64,abc")
  assert.equal(clean.expenses[0]?.photos?.[0]?.id, "legacy")
  assert.equal(clean.expenses[0]?.photoThumbId, "legacy")
  assert.equal(memoryPhotosOf(clean).length, 3)
  assert.equal(getTripCoverPhoto(clean), "https://example.com/c.jpg")
  assert.equal(
    getTripCoverPhoto({ ...clean, coverPhotoUrl: undefined }),
    "data:image/jpeg;base64,abc"
  )
  assert.equal(getTripCoverPhoto({ ...empty, expenses: [] }), null)
  const back = importTrip(exportTrip(clean))
  assert.equal(back.coverPhotoUrl, "https://example.com/c.jpg")
  assert.equal(back.expenses[0]?.photoUrl, undefined)
  assert.equal(back.expenses[1]?.photoUrl, undefined)
  assert.equal(back.expenses[0]?.photos, undefined)
  assert.equal(sanitizeTrip({ ...empty, coverPhotoUrl: "javascript:alert(1)" }).coverPhotoUrl, undefined)
  console.log("ok  memory photos persist and export strips data URLs")
}

{
  const mixed: Trip = {
    ...empty,
    expenses: [
      {
        id: "e-mix",
        title: "Dinner",
        amount: 20000,
        sc: false,
        payer: "a",
        method: "even",
        ex: [],
        items: [],
        addedBy: "a",
        status: "approved",
        ts: 3,
        photos: [
          { id: "p1", url: "data:image/jpeg;base64,receipt", type: "receipt" },
          { id: "p2", url: "data:image/jpeg;base64,memory", type: "memory" },
          { id: "p3", url: "https://example.com/extra.jpg", type: "memory" },
          { id: "bad", url: "javascript:alert(1)", type: "memory" },
        ],
        photoThumbId: "p2",
      },
    ],
  }
  const clean = sanitizeTrip(mixed)
  const expense = clean.expenses[0]
  assert.equal(expense?.photos?.length, 3)
  assert.equal(expense?.photoThumbId, "p2")
  assert.equal(expense?.photoUrl, "data:image/jpeg;base64,memory")
  assert.equal(expense?.photoType, "memory")
  assert.equal(expenseThumbUrl(expense!), "data:image/jpeg;base64,memory")
  assert.equal(memoryPhotosOf({ ...clean, coverPhotoUrl: undefined }).length, 2)
  assert.equal(getTripCoverPhoto({ ...clean, coverPhotoUrl: undefined }), "data:image/jpeg;base64,memory")

  const receiptThumb = sanitizeTrip({
    ...mixed,
    expenses: [{ ...mixed.expenses[0], photoThumbId: "p1" }],
  })
  assert.equal(receiptThumb.expenses[0]?.photoUrl, "data:image/jpeg;base64,receipt")
  assert.equal(receiptThumb.expenses[0]?.photoType, "receipt")
  assert.equal(
    getTripCoverPhoto({ ...receiptThumb, coverPhotoUrl: undefined }),
    "data:image/jpeg;base64,memory"
  )

  const missingThumb = sanitizeTrip({
    ...mixed,
    expenses: [{ ...mixed.expenses[0], photoThumbId: "gone" }],
  })
  assert.equal(missingThumb.expenses[0]?.photoThumbId, "p1")
  assert.equal(thumbnailOf(missingThumb.expenses[0]!)?.id, "p1")

  const tooMany = sanitizeTrip({
    ...mixed,
    expenses: [
      {
        ...mixed.expenses[0],
        photos: Array.from({ length: EXPENSE_PHOTO_CAP + 2 }, (_, index) => ({
          id: "p" + index,
          url: "https://example.com/" + index + ".jpg",
          type: "memory" as const,
        })),
      },
    ],
  })
  assert.equal(tooMany.expenses[0]?.photos?.length, EXPENSE_PHOTO_CAP)

  const exported = importTrip(
    exportTrip({
      ...clean,
      expenses: [
        {
          ...expense!,
          photos: [
            { id: "keep", url: "https://example.com/keep.jpg", type: "receipt" },
            { id: "drop", url: "data:image/jpeg;base64,drop", type: "memory" },
          ],
          photoThumbId: "drop",
          photoUrl: "data:image/jpeg;base64,drop",
          photoType: "memory",
        },
      ],
    })
  )
  assert.equal(exported.expenses[0]?.photos?.length, 1)
  assert.equal(exported.expenses[0]?.photoUrl, "https://example.com/keep.jpg")
  assert.equal(exported.expenses[0]?.photoThumbId, "keep")

  const legacyDraft = photoDraftFields({
    photoUrl: "data:image/jpeg;base64,abc",
    photoType: "receipt",
  })
  assert.equal(photosOf(legacyDraft).length, 1)
  assert.equal(legacyDraft.photoThumbId, "legacy")
  console.log("ok  multi photos keep receipts, memories, thumbnails, and legacy fields")
}

{
  assert.equal(t("en", "takePhoto"), "Take photo")
  assert.equal(t("en", "uploadPhoto"), "Upload from gallery")
  assert.equal(t("tl", "takePhoto"), "Kumuha ng photo")
  assert.equal(t("tl", "uploadPhoto"), "Mula sa gallery")
  assert.equal(t("ceb", "takePhoto"), "Kumuha ng photo")
  assert.equal(t("ceb", "uploadPhoto"), "Mula sa gallery")
  console.log("ok  photo source copy covers camera and gallery")
}

{
  const emptyStatus = getTripDeleteStatus(empty)
  assert.equal(emptyStatus.canDelete, true)
  assert.equal(emptyStatus.isEmptyTrip, true)
  assert.equal(emptyStatus.unsettledTransferCount, 0)
  assert.equal(canMemberLeaveTrip(empty, "a").canLeave, true)
  assert.equal(canMemberLeaveTrip(empty, "ghost").canLeave, false)

  const pair = {
    ...empty,
    id: "t-del",
    name: "Delete Me",
    members: [
      { id: "a", name: "A", gcash: "" },
      { id: "b", name: "B", gcash: "" },
    ],
    expenses: [
      {
        id: "e-del",
        title: "Halo",
        amount: 10000,
        sc: false,
        payer: "a",
        method: "even" as const,
        ex: [],
        items: [],
        addedBy: "a",
        status: "approved" as const,
        ts: 1,
      },
    ],
  }
  const openStatus = getTripDeleteStatus(pair)
  assert.equal(openStatus.canDelete, false)
  assert.ok(openStatus.unsettledTransferCount > 0)
  assert.equal(canMemberLeaveTrip(pair, "b").canLeave, false)

  const pending = {
    ...pair,
    expenses: [{ ...pair.expenses[0], status: "pending" as const }],
  }
  assert.equal(getTripDeleteStatus(pending).canDelete, false)
  assert.equal(getTripDeleteStatus(pending).pendingExpenseCount, 1)
  assert.equal(canMemberLeaveTrip(pending, "a").canLeave, false)

  const sent = {
    ...pair,
    payments: [
      { id: "p-sent", from: "b", to: "a", amount: 5000, status: "sent" as const, ts: 2, daysLate: 0 },
    ],
  }
  assert.equal(getTripDeleteStatus(sent).canDelete, false)
  assert.equal(getTripDeleteStatus(sent).unconfirmedPaymentCount, 1)
  assert.equal(canMemberLeaveTrip(sent, "b").canLeave, false)

  const settled = {
    ...pair,
    payments: [
      { id: "p-ok", from: "b", to: "a", amount: 5000, status: "confirmed" as const, ts: 2, daysLate: 0 },
    ],
  }
  assert.equal(getTripDeleteStatus(settled).canDelete, true)
  assert.equal(getTripDeleteStatus(settled).unsettledTransferCount, 0)
  assert.equal(canMemberLeaveTrip(settled, "b").canLeave, true)

  const extraSent = {
    ...settled,
    payments: [
      ...settled.payments,
      { id: "p-extra", from: "b", to: "a", amount: 100, status: "sent" as const, ts: 3, daysLate: 0 },
    ],
  }
  assert.equal(getTripDeleteStatus(extraSent).canDelete, false)
  assert.equal(getTripDeleteStatus(extraSent).unconfirmedPaymentCount, 1)

  assert.deepEqual(hydrateState({ lakads: [] }).hiddenTripIds, [])
  assert.deepEqual(hydrateState({ lakads: [], hiddenTripIds: ["t-1", 2] }).hiddenTripIds, ["t-1"])
  console.log("ok  trip delete / leave eligibility")
}

{
  const members = [
    { id: "carl", name: "Carl", gcash: "" },
    { id: "jam", name: "Jam", gcash: "" },
    { id: "bea", name: "Bea", gcash: "" },
    { id: "mel", name: "Mel", gcash: "" },
  ]
  const ids = members.map((member) => member.id)
  const base = (expense: Partial<Expense> & Pick<Expense, "id" | "amount" | "payer" | "method">): Trip => ({
    id: "t-split",
    joinCode: "SPLT-26",
    name: "Split",
    treasurer: "carl",
    gcash: "",
    open: true,
    roundTo: 0,
    members,
    expenses: [
      {
        title: "Bill",
        sc: false,
        ex: [],
        items: [],
        addedBy: "carl",
        status: "approved",
        ts: 1,
        at: 1,
        ...expense,
      },
    ],
    payments: [],
  })
  const four = base({
    id: "e-even",
    amount: 120000,
    payer: "carl",
    method: "even",
    splitVersion: 2,
    participants: ids,
  })
  const evenShares = sharesOf(four, four.expenses[0]!)
  assert.equal(evenShares.carl, 30000)
  assert.equal(evenShares.jam, 30000)
  assert.equal(evenShares.bea, 30000)
  assert.equal(evenShares.mel, 30000)
  const out = base({
    id: "e-out",
    amount: 120000,
    payer: "carl",
    method: "even",
    splitVersion: 2,
    participants: ["carl", "jam", "mel"],
  })
  assert.equal(sharesOf(out, out.expenses[0]!).bea || 0, 0)
  assert.equal(sharesOf(out, out.expenses[0]!).carl, 40000)
  const treat = base({
    id: "e-treat",
    amount: 120000,
    payer: "carl",
    method: "even",
    splitVersion: 2,
    participants: ids,
    treats: [{ id: "bea" }],
  })
  assert.equal(sharesOf(treat, treat.expenses[0]!).bea, 0)
  assert.equal(sharesOf(treat, treat.expenses[0]!).carl, 40000)
  assert.equal(wrappedStats(treat, 2).libreMagnet?.id, "bea")
  const joined = { ...four, members: [...members, { id: "new", name: "New", gcash: "", joinedAt: 9 }] }
  assert.equal(sharesOf(joined, joined.expenses[0]!).new, undefined)
  assert.equal(sharesOf(joined, joined.expenses[0]!).carl, 30000)
  const custom = base({
    id: "e-custom",
    amount: 120000,
    payer: "carl",
    method: "custom",
    splitVersion: 2,
    participants: ["carl", "jam", "bea"],
    customKind: "share",
    custom: { carl: 2, jam: 1, bea: 1 },
  })
  assert.equal(sharesOf(custom, custom.expenses[0]!).carl, 60000)
  assert.equal(sharesOf(custom, custom.expenses[0]!).jam, 30000)
  const partial = base({
    id: "e-part",
    amount: 120000,
    payer: "carl",
    method: "even",
    splitVersion: 2,
    participants: ids,
    treats: [{ id: "bea", sponsors: ["carl"], amount: 10000 }],
  })
  assert.equal(sharesOf(partial, partial.expenses[0]!).carl, 40000)
  assert.equal(sharesOf(partial, partial.expenses[0]!).bea, 20000)
  assert.equal(sharesOf(partial, partial.expenses[0]!).jam, 30000)
  const multi = base({
    id: "e-multi",
    amount: 200000,
    payer: "carl",
    method: "even",
    splitVersion: 2,
    participants: ids,
    payers: [
      { id: "carl", amount: 150000 },
      { id: "jam", amount: 50000 },
    ],
  })
  const multiBal = balances(multi)
  assert.equal(multiBal.carl, 100000)
  assert.equal(multiBal.jam, 0)
  assert.equal(multiBal.bea, -50000)
  const legacy = seed().lakads[0]!
  assert.equal(legacy.expenses.find((expense) => expense.id === "e3")?.method, "exclude")
  assert.equal(legacy.expenses.find((expense) => expense.id === "e4")?.splitVersion, undefined)
  const round = importTrip(exportTrip(treat))
  assert.equal(round.expenses[0]?.splitVersion, 2)
  assert.deepEqual(round.expenses[0]?.participants, ids)
  checkTrip(treat, "group treat")
  checkTrip(multi, "multi payer")
  checkTrip(custom, "custom shares")
  console.log("ok  fixed participants, treats, custom, multi-payer")
}

assert.equal(expenseSummaryPath("t-siargao", "e1"), "/lakad/t-siargao/expense/e1")
assert.equal(tripPath("t-siargao"), "/lakad/t-siargao")
assert.deepEqual(parseExpenseSummaryPath("/lakad/t-siargao/expense/e1"), {
  tripId: "t-siargao",
  expenseId: "e1",
})
assert.equal(parseExpenseSummaryPath("/lakad/t-siargao"), null)
assert.equal(parseExpenseSummaryPath("/lakad/t-siargao/settings"), null)
assert.equal(expenseIdFromSlug(undefined), null)
assert.equal(expenseIdFromSlug(["expense", "e2"]), "e2")
assert.equal(expenseIdFromSlug(["settings"]), null)
console.log("ok  expense summary routes")

{
  function evenDraft(title: string, amount: number, payer: string): DraftExpense {
    return { title, amount, sc: false, payer, method: "even", ex: [], items: [] }
  }
  const trip: Trip = {
    id: "t-group-edit",
    joinCode: "EDIT-26",
    name: "Group Edit",
    treasurer: "jam",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "carl", name: "Carl", gcash: "" },
      { id: "mel", name: "Mel", gcash: "" },
      { id: "jam", name: "Jam", gcash: "" },
      { id: "pals", name: "Pals", gcash: "" },
    ],
    expenses: [
      {
        ...liveExpense("e-carl", "carl", 1),
        title: "Van",
        amount: 350000,
        payer: "carl",
      },
      {
        ...liveExpense("e-pend", "carl", 2),
        title: "Snacks",
        amount: 80000,
        status: "pending",
      },
    ],
    payments: [],
  }

  assert.equal(canEditExpense({ as: "mel" }, trip, trip.expenses[0]!), true)
  assert.equal(canEditExpense({ as: "pals" }, trip, trip.expenses[0]!), true)
  assert.equal(canEditExpense({ as: "mel" }, trip, trip.expenses[1]!), false)
  assert.equal(canEditExpense({ as: "carl" }, trip, trip.expenses[1]!), true)
  assert.equal(canEditExpense({ as: "jam" }, trip, trip.expenses[1]!), true)

  const proposed = applyExpenseEditToTrip(trip, "mel", "e-carl", evenDraft("Van XL", 360000, "carl"), 10)
  assert.equal(proposed.ok, true)
  if (!proposed.ok) throw new Error("mel edit should propose")
  assert.equal(proposed.kind, "proposal")
  assert.equal(proposed.expense.amount, 350000)
  assert.equal(proposed.expense.pendingEdit?.amount, 360000)
  assert.equal(proposed.expense.pendingEdit?.editedBy, "mel")
  assert.equal(proposed.expense.pendingEdit?.title, "Van XL")
  assert.match(proposed.trip.activityLog?.[0]?.message || "", /Mel proposed an edit/)
  assert.equal(canEditExpense({ as: "pals" }, proposed.trip, proposed.expense), false)
  const conflict = applyExpenseEditToTrip(proposed.trip, "pals", "e-carl", evenDraft("Nope", 1, "carl"), 11)
  assert.equal(conflict.ok, false)
  if (conflict.ok) throw new Error("conflict expected")
  assert.equal(conflict.reason, "conflict")

  assert.equal(canReviewExpenseEdit({ as: "carl" }, proposed.trip, proposed.expense), true)
  assert.equal(canReviewExpenseEdit({ as: "jam" }, proposed.trip, proposed.expense), true)
  assert.equal(canReviewExpenseEdit({ as: "mel" }, proposed.trip, proposed.expense), false)
  assert.equal(canReviewExpenseEdit({ as: "pals" }, proposed.trip, proposed.expense), false)

  const palsApprove = approveExpenseEditOnTrip(proposed.trip, "pals", "e-carl", 12)
  assert.equal(palsApprove.ok, false)
  const melReject = rejectExpenseEditOnTrip(proposed.trip, "mel", "e-carl", 12)
  assert.equal(melReject.ok, false)

  const carlApprove = approveExpenseEditOnTrip(proposed.trip, "carl", "e-carl", 13)
  assert.equal(carlApprove.ok, true)
  if (!carlApprove.ok) throw new Error("carl should approve")
  assert.equal(carlApprove.expense.amount, 360000)
  assert.equal(carlApprove.expense.title, "Van XL")
  assert.equal(carlApprove.expense.pendingEdit ?? null, null)
  assert.match(carlApprove.trip.activityLog?.[0]?.message || "", /Carl approved Mel's edit/)

  const carlReject = rejectExpenseEditOnTrip(proposed.trip, "carl", "e-carl", 14)
  assert.equal(carlReject.ok, true)
  if (!carlReject.ok) throw new Error("carl should reject")
  assert.equal(carlReject.expense.amount, 350000)
  assert.equal(carlReject.expense.title, "Van")
  assert.equal(carlReject.expense.pendingEdit ?? null, null)
  assert.match(carlReject.trip.activityLog?.[0]?.message || "", /Carl rejected Mel's edit/)

  const jamApprove = approveExpenseEditOnTrip(proposed.trip, "jam", "e-carl", 15)
  assert.equal(jamApprove.ok, true)
  if (!jamApprove.ok) throw new Error("treasurer should approve")
  assert.equal(jamApprove.expense.amount, 360000)
  assert.match(jamApprove.trip.activityLog?.[0]?.message || "", /Jam \(treasurer\) approved Mel's edit/)

  const jamReject = rejectExpenseEditOnTrip(proposed.trip, "jam", "e-carl", 16)
  assert.equal(jamReject.ok, true)
  if (!jamReject.ok) throw new Error("treasurer should reject")
  assert.equal(jamReject.expense.amount, 350000)
  assert.match(jamReject.trip.activityLog?.[0]?.message || "", /Jam \(treasurer\) rejected Mel's edit/)

  const jamDirect = applyExpenseEditToTrip(trip, "jam", "e-carl", evenDraft("Van Direct", 370000, "carl"), 17)
  assert.equal(jamDirect.ok, true)
  if (!jamDirect.ok) throw new Error("treasurer edit should apply")
  assert.equal(jamDirect.kind, "direct")
  assert.equal(jamDirect.expense.amount, 370000)
  assert.equal(jamDirect.expense.pendingEdit ?? null, null)
  assert.match(jamDirect.trip.activityLog?.[0]?.message || "", /Jam edited/)

  const carlOwn = applyExpenseEditToTrip(trip, "carl", "e-carl", evenDraft("Van Carl", 355000, "carl"), 18)
  assert.equal(carlOwn.ok, true)
  if (!carlOwn.ok) throw new Error("creator edit should propose")
  assert.equal(carlOwn.kind, "proposal")
  assert.equal(carlOwn.expense.pendingEdit?.editedBy, "carl")

  const pendingMel = applyExpenseEditToTrip(trip, "mel", "e-pend", evenDraft("Snacks", 90000, "carl"), 19)
  assert.equal(pendingMel.ok, false)

  assert.equal(pendingQueueCount(proposed.trip, "carl"), 2)
  assert.equal(pendingQueueCount(proposed.trip, "jam"), 2)
  assert.equal(pendingQueueCount(proposed.trip, "mel"), 1)
  const carlHome = homeAttention([proposed.trip], { authUid: "", profileName: "Carl", as: "carl" })
  assert.equal(carlHome.some((item) => item.kind === "review" && item.count === 1), true)
  const palsHome = homeAttention([proposed.trip], { authUid: "", profileName: "Pals", as: "pals" })
  assert.equal(palsHome.some((item) => item.kind === "review"), false)
  const jamHome = homeAttention([proposed.trip], { authUid: "", profileName: "Jam", as: "jam" })
  assert.equal(jamHome.some((item) => item.kind === "review" && item.count === 2), true)

  assert.equal(
    t("en", "editWaitingBoth").replace("{creator}", "Carl").replace("{treasurer}", "Jam"),
    "Edit waiting on Carl or Jam"
  )
  console.log("ok  group expense edits need creator or treasurer approval")
}

{
  function evenDraft(title: string, amount: number, payer: string): DraftExpense {
    return { title, amount, sc: false, payer, method: "even", ex: [], items: [] }
  }
  const trip: Trip = {
    id: "t-reject-notice",
    joinCode: "REJ-26",
    name: "Reject Notice",
    treasurer: "jam",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "carl", name: "Carl", gcash: "" },
      { id: "mel", name: "Mel", gcash: "" },
      { id: "jam", name: "Jam", gcash: "" },
    ],
    expenses: [{ ...liveExpense("e-carl", "carl", 1), title: "Van", amount: 350000, payer: "carl" }],
    payments: [],
  }
  const proposed = applyExpenseEditToTrip(trip, "mel", "e-carl", evenDraft("Van XL", 360000, "carl"), 10)
  if (!proposed.ok) throw new Error("proposal expected")
  const rejected = rejectExpenseEditOnTrip(proposed.trip, "jam", "e-carl", 12)
  if (!rejected.ok) throw new Error("rejection expected")
  assert.equal(rejected.expense.pendingEdit ?? null, null)
  assert.equal(rejected.expense.rejectedEdit?.editedBy, "mel")
  assert.equal(rejected.expense.rejectedEdit?.rejectedBy, "jam")
  assert.equal(rejected.expense.rejectedEdit?.reviewerRole, "treasurer")
  assert.equal(rejected.expense.rejectedEdit?.ts, 12)
  assert.ok(visibleEditRejection(rejected.expense, "mel"))
  assert.equal(visibleEditRejection(rejected.expense, "carl"), null)
  assert.equal(visibleEditRejection(rejected.expense, "jam"), null)

  const otherDismiss = dismissEditRejectionOnTrip(rejected.trip, "carl", "e-carl", 13)
  assert.equal(otherDismiss.ok, false)
  if (!otherDismiss.ok) assert.equal(otherDismiss.reason, "forbidden")
  const dismissed = dismissEditRejectionOnTrip(rejected.trip, "mel", "e-carl", 14)
  assert.equal(dismissed.ok, true)
  if (!dismissed.ok) throw new Error("proposer dismiss expected")
  assert.equal(dismissed.expense.rejectedEdit?.dismissedAt, 14)
  assert.equal(visibleEditRejection(dismissed.expense, "mel"), null)

  const again = applyExpenseEditToTrip(dismissed.trip, "mel", "e-carl", evenDraft("Van XXL", 370000, "carl"), 15)
  assert.equal(again.ok, true)
  if (!again.ok) throw new Error("new proposal expected")
  assert.equal(again.expense.rejectedEdit ?? null, null)

  const snap = importTrip(exportTrip(rejected.trip))
  assert.equal(snap.expenses[0]?.rejectedEdit?.reviewerRole, "treasurer")
  assert.equal(snap.expenses[0]?.rejectedEdit?.ts, 12)
  const snapDismissed = importTrip(exportTrip(dismissed.trip))
  assert.equal(snapDismissed.expenses[0]?.rejectedEdit?.dismissedAt, 14)
  const bad = sanitizeTrip({
    ...rejected.trip,
    expenses: [
      {
        ...rejected.trip.expenses[0],
        rejectedEdit: { editedBy: "mel", rejectedBy: "jam", reviewerRole: "nope", ts: 12 },
      },
    ],
  })
  assert.equal(bad.expenses[0]?.rejectedEdit ?? null, null)

  const merged = mergeTrip(dismissed.trip, rejected.trip, true)
  assert.equal(merged.expenses[0]?.rejectedEdit?.dismissedAt, 14)
  const mergedReverse = mergeTrip(rejected.trip, dismissed.trip, true)
  assert.equal(mergedReverse.expenses[0]?.rejectedEdit?.dismissedAt, 14)
  console.log("ok  rejected edits leave a dismissible proposer-only notice")
}

{
  function evenDraft(title: string, amount: number, payer: string): DraftExpense {
    return { title, amount, sc: false, payer, method: "even", ex: [], items: [] }
  }
  const trip: Trip = {
    id: "t-open-edit",
    joinCode: "OPEN-26",
    name: "Open Edit",
    treasurer: "jam",
    gcash: "",
    open: true,
    roundTo: 0,
    members: [
      { id: "carl", name: "Carl", gcash: "" },
      { id: "mel", name: "Mel", gcash: "" },
      { id: "jam", name: "Jam", gcash: "" },
      { id: "pals", name: "Pals", gcash: "" },
    ],
    expenses: [
      {
        ...liveExpense("e-carl", "carl", 1),
        title: "Van",
        amount: 350000,
        payer: "carl",
      },
    ],
    payments: [],
  }

  const proposed = applyExpenseEditToTrip(trip, "mel", "e-carl", evenDraft("Van XL", 360000, "carl"), 10)
  assert.equal(proposed.ok, true)
  if (!proposed.ok) throw new Error("mel edit on open trip should propose")
  assert.equal(proposed.kind, "proposal")
  assert.equal(proposed.expense.amount, 350000)
  assert.equal(proposed.expense.title, "Van")
  assert.equal(proposed.expense.pendingEdit?.amount, 360000)
  assert.equal(proposed.expense.pendingEdit?.editedBy, "mel")
  assert.equal(proposed.expense.pendingEdit?.title, "Van XL")
  assert.match(proposed.trip.activityLog?.[0]?.message || "", /Mel proposed an edit/)

  assert.equal(canReviewExpenseEdit({ as: "carl" }, proposed.trip, proposed.expense), true)
  assert.equal(canReviewExpenseEdit({ as: "jam" }, proposed.trip, proposed.expense), true)
  assert.equal(canReviewExpenseEdit({ as: "mel" }, proposed.trip, proposed.expense), false)
  assert.equal(canReviewExpenseEdit({ as: "pals" }, proposed.trip, proposed.expense), false)

  const palsApprove = approveExpenseEditOnTrip(proposed.trip, "pals", "e-carl", 12)
  assert.equal(palsApprove.ok, false)
  const palsReject = rejectExpenseEditOnTrip(proposed.trip, "pals", "e-carl", 12)
  assert.equal(palsReject.ok, false)
  const melReject = rejectExpenseEditOnTrip(proposed.trip, "mel", "e-carl", 12)
  assert.equal(melReject.ok, false)

  const carlApprove = approveExpenseEditOnTrip(proposed.trip, "carl", "e-carl", 13)
  assert.equal(carlApprove.ok, true)
  if (!carlApprove.ok) throw new Error("carl should approve open-trip edit")
  assert.equal(carlApprove.expense.amount, 360000)
  assert.equal(carlApprove.expense.title, "Van XL")
  assert.equal(carlApprove.expense.pendingEdit ?? null, null)

  const carlReject = rejectExpenseEditOnTrip(proposed.trip, "carl", "e-carl", 14)
  assert.equal(carlReject.ok, true)
  if (!carlReject.ok) throw new Error("carl should reject open-trip edit")
  assert.equal(carlReject.expense.amount, 350000)
  assert.equal(carlReject.expense.title, "Van")
  assert.equal(carlReject.expense.pendingEdit ?? null, null)

  const jamApprove = approveExpenseEditOnTrip(proposed.trip, "jam", "e-carl", 15)
  assert.equal(jamApprove.ok, true)
  if (!jamApprove.ok) throw new Error("treasurer should approve open-trip edit")
  assert.equal(jamApprove.expense.amount, 360000)

  const jamReject = rejectExpenseEditOnTrip(proposed.trip, "jam", "e-carl", 16)
  assert.equal(jamReject.ok, true)
  if (!jamReject.ok) throw new Error("treasurer should reject open-trip edit")
  assert.equal(jamReject.expense.amount, 350000)

  const jamDirect = applyExpenseEditToTrip(trip, "jam", "e-carl", evenDraft("Van Direct", 370000, "carl"), 17)
  assert.equal(jamDirect.ok, true)
  if (!jamDirect.ok) throw new Error("treasurer edit on open trip should apply")
  assert.equal(jamDirect.kind, "direct")
  assert.equal(jamDirect.expense.amount, 370000)
  assert.equal(jamDirect.expense.pendingEdit ?? null, null)

  const carlOwn = applyExpenseEditToTrip(trip, "carl", "e-carl", evenDraft("Van Carl", 355000, "carl"), 18)
  assert.equal(carlOwn.ok, true)
  if (!carlOwn.ok) throw new Error("creator edit on open trip should apply")
  assert.equal(carlOwn.kind, "direct")
  assert.equal(carlOwn.expense.amount, 355000)
  assert.equal(carlOwn.expense.title, "Van Carl")
  assert.equal(carlOwn.expense.pendingEdit ?? null, null)

  const palsEdit = applyExpenseEditToTrip(trip, "pals", "e-carl", evenDraft("Van Pals", 380000, "carl"), 19)
  assert.equal(palsEdit.ok, true)
  if (!palsEdit.ok) throw new Error("third-party edit on open trip should propose")
  assert.equal(palsEdit.kind, "proposal")
  assert.equal(palsEdit.expense.amount, 350000)
  assert.equal(palsEdit.expense.pendingEdit?.editedBy, "pals")

  const carlHome = homeAttention([proposed.trip], { authUid: "", profileName: "Carl", as: "carl" })
  assert.equal(
    carlHome.some(
      (item) => item.kind === "review" && item.count === 1 && item.fromId === "mel" && item.expenseTitle === "Van"
    ),
    true
  )
  const palsHome = homeAttention([proposed.trip], { authUid: "", profileName: "Pals", as: "pals" })
  assert.equal(palsHome.some((item) => item.kind === "review"), false)
  const jamHome = homeAttention([proposed.trip], { authUid: "", profileName: "Jam", as: "jam" })
  assert.equal(
    jamHome.some((item) => item.kind === "review" && item.count === 1 && item.fromId === "mel"),
    true
  )
  console.log("ok  open-trip edits of someone else's bill stay pending until creator or treasurer approves")
}

{
  const trip: Trip = {
    id: "t-sync",
    joinCode: "SYNC-26",
    name: "Sync",
    treasurer: "carl",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "carl", name: "Carl", gcash: "", claimedByUid: "uid-carl" },
      { id: "mel", name: "Mel", gcash: "", claimedByUid: "uid-mel" },
    ],
    expenses: [
      {
        ...liveExpense("e-van", "carl", 1),
        title: "Van",
        amount: 350000,
      },
    ],
    payments: [],
  }

  assert.deepEqual(interpretRemoteTripQuery(null, { message: "JWT expired" }), {
    status: "error",
    message: "JWT expired",
  })
  assert.deepEqual(interpretRemoteTripQuery(null, null), { status: "missing" })
  const okFetch = interpretRemoteTripQuery({ payload: trip, updated_at: "2026-01-01T00:00:00.000Z" }, null)
  assert.equal(okFetch.status, "ok")

  const failures: string[] = []
  let upserts = 0
  let fetches = 0
  await flushTripWith(trip.id, {
    liveTrip: () => trip,
    fetchRemote: async () => {
      fetches += 1
      return { status: "error", message: "JWT expired" }
    },
    upsert: async () => {
      upserts += 1
      return { ok: true, message: "", taken: false, stale: false, trip }
    },
    applyWritten: () => {},
    takenCodes: () => [],
    onFailure: (reason) => failures.push(reason),
  })
  assert.equal(fetches, 1, "query errors stop retrying immediately and leave the trip dirty")
  assert.equal(upserts, 0, "query error must not INSERT")
  assert.deepEqual(failures, ["JWT expired"])

  const staleFailures: string[] = []
  let staleUpserts = 0
  await flushTripWith(trip.id, {
    liveTrip: () => trip,
    fetchRemote: async () => ({ status: "missing" }),
    upsert: async (_next, cas) => {
      staleUpserts += 1
      assert.equal(cas, null)
      return { ok: false, message: "duplicate key value violates unique constraint", taken: false, stale: true }
    },
    applyWritten: () => {},
    takenCodes: () => [],
    onFailure: (reason) => staleFailures.push(reason),
  })
  assert.equal(staleUpserts, 8)
  assert.equal(staleFailures.length, 1)
  assert.match(staleFailures[0] || "", /duplicate key/)
  console.log("ok  flushTrip surfaces fetch errors and exhausted retries instead of failing silently")
}

{
  const members = [
    { id: "carl", name: "Carl", gcash: "" },
    { id: "mel", name: "Mel", gcash: "" },
    { id: "jam", name: "Jam", gcash: "" },
    { id: "pals", name: "Pals", gcash: "" },
  ]
  const baseExpense = {
    ...liveExpense("e-van", "carl", 1),
    title: "Van",
    amount: 350000,
    payer: "carl",
  }
  const prev: Trip = {
    id: "t-edit-toast",
    joinCode: "TOST-26",
    name: "Toast",
    treasurer: "jam",
    gcash: "",
    open: false,
    roundTo: 0,
    members,
    expenses: [baseExpense],
    payments: [],
  }
  const proposed: Trip = {
    ...prev,
    expenses: [
      {
        ...baseExpense,
        pendingEdit: {
          title: "Van XL",
          amount: 360000,
          sc: false,
          payer: "carl",
          method: "even",
          ex: [],
          items: [],
          editedBy: "mel",
          ts: 50,
        },
      },
    ],
  }

  assert.deepEqual(incomingExpenseNotices(undefined, proposed, "carl"), [])
  const carlNotices = incomingExpenseNotices(prev, proposed, "carl")
  assert.equal(carlNotices.length, 1)
  assert.equal(carlNotices[0]?.kind, "pendingEdit")
  const jamNotices = incomingExpenseNotices(prev, proposed, "jam")
  assert.equal(jamNotices.length, 1)
  assert.equal(jamNotices[0]?.kind, "pendingEdit")
  assert.deepEqual(incomingExpenseNotices(prev, proposed, "mel"), [])
  assert.deepEqual(incomingExpenseNotices(prev, proposed, "pals"), [])
  assert.deepEqual(incomingExpenseNotices(proposed, proposed, "carl"), [])
  const updated: Trip = {
    ...proposed,
    expenses: [
      {
        ...proposed.expenses[0]!,
        pendingEdit: { ...proposed.expenses[0]!.pendingEdit!, ts: 51, title: "Van XXL" },
      },
    ],
  }
  const carlAgain = incomingExpenseNotices(proposed, updated, "carl")
  assert.equal(carlAgain.length, 1)
  assert.equal(carlAgain[0]?.kind, "pendingEdit")
  console.log("ok  incoming pendingEdit notifies creator and treasurer once per proposal ts")
}

{
  const tripA: Trip = {
    id: "t-a",
    joinCode: "AAAA-26",
    name: "Trip A",
    treasurer: "m1",
    gcash: "",
    open: true,
    roundTo: 0,
    members: [
      { id: "m1", name: "Carl", gcash: "", claimedByUid: "uid-carl" },
      { id: "m2", name: "Mel", gcash: "", claimedByUid: "uid-mel" },
    ],
    expenses: [],
    payments: [],
  }
  const tripB: Trip = {
    id: "t-b",
    joinCode: "BBBB-26",
    name: "Trip B",
    treasurer: "m1",
    gcash: "",
    open: true,
    roundTo: 0,
    members: [
      { id: "m1", name: "Pat", gcash: "", claimedByUid: "uid-pat" },
      { id: "m2", name: "Carl", gcash: "", claimedByUid: "uid-carl" },
    ],
    expenses: [],
    payments: [],
  }
  assert.equal(resolveViewerSeat({ as: "m1", authUid: "uid-carl", showTestTools: false }, tripA), "m1")
  assert.equal(resolveViewerSeat({ as: "m1", authUid: "uid-carl", showTestTools: false }, tripB), "m2")
  assert.equal(resolveViewerSeat({ as: "m1", authUid: "uid-carl", showTestTools: true }, tripB), "m1")
  assert.equal(resolveViewerSeat({ as: "ghost", authUid: "", showTestTools: false }, tripB), "m1")
  console.log("ok  viewer seat follows claimedByUid per trip unless test-tools view-as is on")
}

{
  const baseTrip = (over: Partial<Trip> = {}): Trip => ({
    id: "t-push",
    joinCode: "PUSH-26",
    name: "Elyu",
    treasurer: "treas",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "treas", name: "Tess", gcash: "", claimedByUid: "u-treas" },
      { id: "ana", name: "Ana", gcash: "", claimedByUid: "u-ana" },
      { id: "ben", name: "Ben", gcash: "", claimedByUid: "u-ben" },
      { id: "cal", name: "Cal", gcash: "" },
    ],
    expenses: [
      {
        id: "e1",
        title: "KBBQ",
        amount: 120000,
        sc: false,
        payer: "ana",
        method: "even",
        ex: [],
        items: [],
        addedBy: "ana",
        status: "approved",
        ts: 1,
      },
    ],
    payments: [],
    ...over,
  })

  assert.deepEqual(normalizePushPrefs(undefined), {
    nudge: true,
    payment: true,
    approval: true,
    trip: true,
    milestone: true,
  })
  assert.deepEqual(normalizePushPrefs({ nudge: false, bogus: 1 }), {
    nudge: false,
    payment: true,
    approval: true,
    trip: true,
    milestone: true,
  })

  const base = baseTrip()
  assert.equal(buildTripPushEvents(null, base).length, 0)
  assert.equal(buildTripPushEvents(base, base).length, 0)

  // Nudge -> recipient only, actor excluded, settle focus link.
  const nudge = {
    id: "n1",
    from: "ana",
    to: "ben",
    amount: 25000,
    persona: "default" as const,
    message: "uy",
    ts: 5,
    read: false,
    status: "unread" as const,
  }
  const withNudge = baseTrip({ nudges: [nudge] })
  const nudgeEvents = buildTripPushEvents(base, withNudge)
  assert.equal(nudgeEvents.length, 1)
  assert.equal(nudgeEvents[0].category, "nudge")
  assert.deepEqual(nudgeEvents[0].recipients, ["ben"])
  assert.equal(nudgeEvents[0].actorId, "ana")
  assert.ok(nudgeEvents[0].url.startsWith("/lakad/t-push?focus="))
  assert.equal(buildTripPushEvents(withNudge, withNudge).length, 0)

  // Payment marked sent -> creditor + treasurer.
  const sentPayment = {
    id: "p1",
    from: "ben",
    to: "ana",
    amount: 40000,
    status: "sent" as const,
    ts: 10,
    daysLate: 0,
  }
  const withSent = baseTrip({ payments: [sentPayment] })
  const sentEvents = buildTripPushEvents(base, withSent)
  assert.equal(sentEvents.length, 1)
  assert.equal(sentEvents[0].category, "payment")
  assert.deepEqual(sentEvents[0].recipients, ["ana", "treas"])
  assert.ok(sentEvents[0].url.includes("focus=ben%3Eana"))

  // Payment confirmed -> debtor.
  const confirmedPayment = { ...sentPayment, status: "confirmed" as const, ts: 11 }
  const withConfirmed = baseTrip({ payments: [confirmedPayment] })
  const confirmedEvents = buildTripPushEvents(withSent, withConfirmed)
  assert.equal(confirmedEvents.length, 1)
  assert.deepEqual(confirmedEvents[0].recipients, ["ben"])
  assert.match(confirmedEvents[0].body, /confirmed/)

  // Confirmation reverted -> debtor + treasurer.
  const reverted = baseTrip({ payments: [{ ...confirmedPayment, status: "sent" as const, ts: 12 }] })
  const revertedEvents = buildTripPushEvents(withConfirmed, reverted)
  assert.equal(revertedEvents.length, 1)
  assert.deepEqual(revertedEvents[0].recipients, ["ben", "treas"])
  assert.match(revertedEvents[0].id, /payment-reverted/)

  // Sent payment cancelled (removed) -> creditor + treasurer.
  const cancelEvents = buildTripPushEvents(withSent, base)
  assert.equal(cancelEvents.length, 1)
  assert.deepEqual(cancelEvents[0].recipients, ["ana", "treas"])
  assert.match(cancelEvents[0].id, /payment-cancelled/)

  // Pending expense -> treasurer; approval/rejection -> submitter.
  const pendingExpense = {
    id: "e2",
    title: "Grab",
    amount: 30000,
    sc: false,
    payer: "ben",
    method: "even",
    ex: [],
    items: [],
    addedBy: "ben",
    status: "pending" as const,
    ts: 20,
  }
  const withPending = baseTrip({ expenses: [...base.expenses, pendingExpense] })
  const pendingEvents = buildTripPushEvents(base, withPending)
  assert.equal(pendingEvents.length, 1)
  assert.equal(pendingEvents[0].category, "approval")
  assert.deepEqual(pendingEvents[0].recipients, ["treas"])
  assert.equal(pendingEvents[0].actorId, "ben")

  const approvedExpense = { ...pendingExpense, status: "approved" as const, ts: 21 }
  const withApproved = baseTrip({ expenses: [...base.expenses, approvedExpense] })
  const approvedEvents = buildTripPushEvents(withPending, withApproved)
  assert.equal(approvedEvents.length, 1)
  assert.deepEqual(approvedEvents[0].recipients, ["ben"])
  assert.match(approvedEvents[0].body, /approved/)

  const rejectedExpense = {
    ...pendingExpense,
    status: "rejected" as const,
    ts: 22,
    rejectionReason: "Overpriced",
  }
  const withRejected = baseTrip({ expenses: [...base.expenses, rejectedExpense] })
  const rejectedEvents = buildTripPushEvents(withPending, withRejected)
  assert.equal(rejectedEvents.length, 1)
  assert.deepEqual(rejectedEvents[0].recipients, ["ben"])
  assert.match(rejectedEvents[0].body, /Overpriced/)

  // Edit proposal -> creator + treasurer (proposer excluded); outcome -> proposer.
  const proposal = {
    title: "KBBQ 2",
    amount: 150000,
    sc: false,
    payer: "ana",
    method: "even" as const,
    ex: [],
    items: [],
    editedBy: "ben",
    ts: 30,
  }
  const withProposal = baseTrip({
    expenses: [{ ...base.expenses[0], pendingEdit: proposal }],
  })
  const proposalEvents = buildTripPushEvents(base, withProposal)
  assert.equal(proposalEvents.length, 1)
  assert.deepEqual(proposalEvents[0].recipients, ["ana", "treas"])
  assert.equal(proposalEvents[0].actorId, "ben")

  const appliedEdit = baseTrip({
    expenses: [
      {
        ...base.expenses[0],
        ...proposal,
        pendingEdit: null,
      },
    ],
  })
  const editDoneEvents = buildTripPushEvents(withProposal, appliedEdit)
  assert.equal(editDoneEvents.length, 1)
  assert.deepEqual(editDoneEvents[0].recipients, ["ben"])
  assert.match(editDoneEvents[0].body, /approved/)

  const rejectedEdit = baseTrip({
    expenses: [{ ...base.expenses[0], pendingEdit: null }],
  })
  const editRejectedEvents = buildTripPushEvents(withProposal, rejectedEdit)
  assert.equal(editRejectedEvents.length, 1)
  assert.match(editRejectedEvents[0].body, /rejected/)

  // Member claimed a seat -> treasurer.
  const withJoin = baseTrip({
    members: base.members.map((m) => (m.id === "cal" ? { ...m, claimedByUid: "u-cal" } : m)),
  })
  const joinEvents = buildTripPushEvents(base, withJoin)
  assert.equal(joinEvents.length, 1)
  assert.equal(joinEvents[0].category, "trip")
  assert.deepEqual(joinEvents[0].recipients, ["treas"])
  assert.equal(joinEvents[0].actorId, "cal")

  // Treasurer handoff -> new treasurer.
  const handedOff = baseTrip({ treasurer: "ana" })
  const handoffEvents = buildTripPushEvents(base, handedOff)
  assert.equal(handoffEvents.length, 1)
  assert.deepEqual(handoffEvents[0].recipients, ["ana"])
  assert.match(handoffEvents[0].body, /treasurer/)

  // Last transfer cleared -> all settled milestone.
  const cleared = baseTrip({
    payments: [
      { ...confirmedPayment, id: "p1", from: "ben", to: "ana", amount: 30000, status: "confirmed" as const },
      { ...confirmedPayment, id: "p2", from: "treas", to: "ana", amount: 30000, status: "confirmed" as const },
      { ...confirmedPayment, id: "p3", from: "cal", to: "ana", amount: 30000, status: "confirmed" as const },
    ],
  })
  assert.equal(transfers(cleared).length, 0)
  assert.ok(transfers(base).length > 0)
  const settledEvents = buildTripPushEvents(base, cleared)
  const settled = settledEvents.find((event) => event.category === "milestone")
  assert.ok(settled)
  assert.ok(settled.recipients.includes("ana") && settled.recipients.includes("ben"))
  assert.ok(settled.recipients.includes("treas"))

  // Deep links.
  assert.deepEqual(parseTripDeepLink("?focus=ben%3Eana"), { tab: "hatian", focus: "ben>ana" })
  assert.deepEqual(parseTripDeepLink("?tab=barkada"), { tab: "barkada", focus: undefined })
  assert.deepEqual(parseTripDeepLink("?tab=gastos&focus=ben%3Eana"), {
    tab: "hatian",
    focus: "ben>ana",
  })
  assert.equal(parseTripDeepLink("?tab=bogus"), null)
  assert.equal(parseTripDeepLink(""), null)
  console.log("ok  push notification events + deep links")
}

{
  assert.equal(swipeDirection({ dx: -80, dy: 6, width: 360, elapsedMs: 300 }), 1)
  assert.equal(swipeDirection({ dx: 80, dy: 6, width: 360, elapsedMs: 300 }), -1)
  assert.equal(swipeDirection({ dx: -30, dy: 5, width: 360, elapsedMs: 400 }), 0)
  assert.equal(swipeDirection({ dx: -40, dy: 4, width: 360, elapsedMs: 60 }), 1)
  assert.equal(swipeDirection({ dx: -80, dy: 120, width: 360, elapsedMs: 200 }), 0)
  assert.equal(stepIndex(0, 1, 3), 1)
  assert.equal(stepIndex(0, -1, 3), 0)
  assert.equal(stepIndex(2, 1, 3), 2)
  assert.equal(stepIndex(2, 1, 3, true), 0)
  assert.equal(stepIndex(0, 1, 1), 0)
  assert.equal(activeIndexFor(["a", "b", "c"], "b", 0), 1)
  assert.equal(activeIndexFor(["a", "c"], "b", 2), 1)
  assert.equal(activeIndexFor([], null, 0), 0)
  console.log("ok  quick action carousel swipe helpers")
}

{
  const baseSyncTrip: Trip = {
    id: "t-sync-dirty",
    joinCode: "SYNC-26",
    name: "Sync Trip",
    treasurer: "a",
    gcash: "0917",
    open: true,
    roundTo: 0,
    members: [{ id: "a", name: "Ana", gcash: "0917", claimedByUid: "u-a" }],
    expenses: [],
    payments: [],
  }
  assert.equal(hasUnsyncedRows({ ...baseSyncTrip, name: "Renamed" }, baseSyncTrip), true)
  assert.equal(hasUnsyncedRows({ ...baseSyncTrip, open: false }, baseSyncTrip), true)
  assert.equal(hasUnsyncedRows({ ...baseSyncTrip, roundTo: 100 }, baseSyncTrip), true)
  assert.equal(hasUnsyncedRows({ ...baseSyncTrip, gcash: "0918" }, baseSyncTrip), true)
  assert.equal(hasUnsyncedRows({ ...baseSyncTrip, coverPhotoUrl: "https://x/cover.jpg" }, baseSyncTrip), true)
  assert.equal(
    hasUnsyncedRows({ ...baseSyncTrip, wrappedPhotos: ["https://x/1.jpg"] }, baseSyncTrip),
    true
  )
  assert.equal(
    hasUnsyncedRows(
      {
        ...baseSyncTrip,
        members: [...baseSyncTrip.members, { id: "b", name: "Ben", gcash: "", claimedByUid: null }],
      },
      baseSyncTrip
    ),
    true
  )
  assert.equal(
    hasUnsyncedRows(
      { ...baseSyncTrip, members: [{ ...baseSyncTrip.members[0], name: "Ana 2" }] },
      baseSyncTrip
    ),
    true
  )
  assert.equal(
    hasUnsyncedRows(
      { ...baseSyncTrip, members: [{ ...baseSyncTrip.members[0], claimedByUid: "u-other" }] },
      baseSyncTrip
    ),
    true
  )
  assert.equal(hasUnsyncedRows(baseSyncTrip, baseSyncTrip), false)
  console.log("ok  sync marks trip fields, members, and photos as unsynced")
}

{
  const member = { id: "mel", name: "Mel", gcash: "0918", claimedByUid: "u-old" }
  const local: Trip = {
    id: "t-claim-reset",
    joinCode: "CLMP-26",
    name: "Claim",
    treasurer: "mel",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [member],
    expenses: [],
    payments: [],
  }
  const remoteReset: Trip = { ...local, members: [{ ...member, claimedByUid: null }] }
  const clean = mergeTrip(local, remoteReset, false)
  assert.equal(clean.members[0]?.claimedByUid || null, null)
  assert.equal(mergeTrip(local, remoteReset, true).members[0]?.claimedByUid, "u-old")
  const remoteClaimed: Trip = { ...local, members: [{ ...member, claimedByUid: "u-new" }] }
  assert.equal(mergeTrip(remoteReset, remoteClaimed, false).members[0]?.claimedByUid, "u-new")
  console.log("ok  remote seat-lock resets clear claimedByUid on clean copies")
}

{
  assert.equal(isNetworkFailureReason("TypeError: Failed to fetch"), true)
  assert.equal(isNetworkFailureReason("TypeError: Load failed"), true)
  assert.equal(isNetworkFailureReason("NetworkError when attempting to fetch resource."), true)
  assert.equal(isNetworkFailureReason("offline"), true)
  assert.equal(isNetworkFailureReason("stale"), false)
  assert.equal(isNetworkFailureReason("JWT expired"), false)
  assert.equal(isNetworkFailureReason(""), false)
  assert.ok(t("en", "syncOffline").length > 20)
  assert.ok(t("tl", "syncOffline").length > 20)
  assert.equal(t("en", "syncOffline").includes("{reason}"), false)
  console.log("ok  transport failures are classified as offline, not seat errors")
}

{
  const member = { id: "mel", name: "Mel", gcash: "0918", claimedByUid: "u-mel" }
  const claimedTrip: Trip = {
    id: "t-reclaim",
    joinCode: "RCLM-26",
    name: "Reclaim",
    treasurer: "mel",
    gcash: "0918",
    open: false,
    roundTo: 0,
    members: [member],
    expenses: [],
    payments: [],
  }
  const failures: string[] = []
  let reclaimed = false
  let upserts = 0
  let applied = 0
  await flushTripWith(claimedTrip.id, {
    liveTrip: () => claimedTrip,
    fetchRemote: async () =>
      reclaimed
        ? {
            status: "ok",
            payload: claimedTrip,
            updatedAt: 1,
            updatedAtIso: "2026-01-01T00:00:00.000Z",
          }
        : { status: "missing" },
    upsert: async (_next, cas) => {
      upserts += 1
      if (cas === null) {
        return { ok: false, message: "duplicate key value violates unique constraint", taken: false, stale: true }
      }
      return { ok: true, message: "", taken: false, stale: false, trip: claimedTrip }
    },
    applyWritten: () => {
      applied += 1
    },
    takenCodes: () => [],
    reclaimSeat: async () => {
      reclaimed = true
      return true
    },
    onFailure: (reason) => failures.push(reason),
  })
  assert.equal(reclaimed, true)
  assert.equal(upserts, 2)
  assert.equal(applied, 1)
  assert.deepEqual(failures, [])
  console.log("ok  flushTrip retries after confirming a seat whose claim never reached the server")
}

{
  const first = liveExpense("e-first", "mel", 1)
  const second = liveExpense("e-second", "mel", 2)
  let map = trackExpenseChanges({}, "t-sync", [], [first])
  assert.deepEqual(pendingExpenseIds(map, "t-sync"), ["e-first"])
  assert.equal(pendingExpenseIds(map, "t-other").length, 0)
  // Adding another row keeps the first marked without duplicating ids.
  map = trackExpenseChanges(map, "t-sync", [first], [first, second])
  assert.deepEqual(pendingExpenseIds(map, "t-sync"), ["e-first", "e-second"])
  // Editing one row replaces its object; untouched rows stay unmarked.
  const edited = { ...first, title: "Edited" }
  map = trackExpenseChanges(map, "t-sync", [first, second], [edited, second])
  assert.deepEqual(pendingExpenseIds(map, "t-sync"), ["e-first", "e-second"])
  // Deleting a pending row drops it from the badge list.
  map = trackExpenseChanges(map, "t-sync", [edited, second], [edited])
  assert.deepEqual(pendingExpenseIds(map, "t-sync"), ["e-first"])
  // A successful cloud write clears the whole trip's pending list.
  map = clearPendingExpenseIds(map, "t-sync")
  assert.equal("t-sync" in map, false)
  assert.deepEqual(
    hydrateState({ lakads: [], pendingExpenseIds: { "t-1": ["e-1", 2, "e-1"], "t-2": [] } }).pendingExpenseIds,
    { "t-1": ["e-1"] }
  )
  assert.ok(t("en", "notSyncedLocal").includes("phone"))
  assert.ok(t("tl", "notSyncedLocal").includes("phone"))
  console.log("ok  pending expense badges track local edits and clear after sync")
}

{
  const base: Trip = {
    id: "t-sync-admin",
    joinCode: "ADMN-26",
    name: "Admin Sync",
    treasurer: "carl",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "carl", name: "Carl", gcash: "", claimedByUid: "u-carl" },
      { id: "mel", name: "Mel", gcash: "", claimedByUid: "u-mel" },
    ],
    expenses: [],
    payments: [],
  }
  const remoteHandoff: Trip = {
    ...base,
    treasurer: "mel",
    emergencyLog: [
      {
        id: "em-ho",
        action: "crown_passed",
        actorMemberId: "carl",
        actorName: "Carl",
        details: "Passed crown to Mel",
        ts: 200,
        treasurerId: "mel",
      },
    ],
  }
  const dirtyExpense = liveExpense("e-dirty", "carl", 5)
  const dirtyLocal: Trip = {
    ...base,
    expenses: [dirtyExpense],
    members: [{ ...base.members[0], claimedByUid: "u-carl" }, base.members[1]],
  }
  // A dirty phone with local expenses still accepts a newer remote crown pass.
  assert.equal(mergeTrip(dirtyLocal, remoteHandoff, true).treasurer, "mel")
  const localHandoff: Trip = {
    ...base,
    treasurer: "mel",
    emergencyLog: [
      {
        id: "em-ho-local",
        action: "crown_passed",
        actorMemberId: "carl",
        actorName: "Carl",
        details: "Passed crown to Mel",
        ts: 300,
        treasurerId: "mel",
      },
    ],
  }
  // The phone that initiated an unsynced crown pass keeps it when merging.
  assert.equal(mergeTrip(localHandoff, base, true).treasurer, "mel")
  // Old crown pass entries without treasurerId still resolve by member name.
  const oldHandoff = {
    ...remoteHandoff,
    emergencyLog: [{ ...remoteHandoff.emergencyLog![0], treasurerId: undefined }],
  }
  assert.equal(mergeTrip(dirtyLocal, oldHandoff, true).treasurer, "mel")

  const remoteReset: Trip = {
    ...base,
    emergencyLog: [
      {
        id: "em-reset",
        action: "lock_reset",
        actorMemberId: "carl",
        actorName: "Carl",
        details: "Reset device lock for Mel",
        ts: 400,
        memberId: "mel",
      },
    ],
    members: [{ ...base.members[0] }, { ...base.members[1], claimedByUid: null }],
  }
  const dirtyClaim: Trip = {
    ...base,
    expenses: [dirtyExpense],
    members: [{ ...base.members[0] }, { ...base.members[1], claimedByUid: "u-mel" }],
  }
  // A newer remote lock reset clears an old claim even if the phone has pending edits.
  assert.equal(mergeTrip(dirtyClaim, remoteReset, true).members[1]?.claimedByUid || null, null)
  // An old reset entry (no memberId) still resolves by the logged member name.
  const oldReset = {
    ...remoteReset,
    emergencyLog: [{ ...remoteReset.emergencyLog![0], memberId: undefined }],
  }
  assert.equal(mergeTrip(dirtyClaim, oldReset, true).members[1]?.claimedByUid || null, null)
  // If the local copy already recorded that reset, keep its newer claim.
  const localReclaimed: Trip = {
    ...dirtyClaim,
    emergencyLog: remoteReset.emergencyLog,
    members: [{ ...base.members[0] }, { ...base.members[1], claimedByUid: "u-new" }],
  }
  assert.equal(mergeTrip(localReclaimed, remoteReset, true).members[1]?.claimedByUid, "u-new")
  const sanitized = sanitizeTrip({
    ...base,
    emergencyLog: [...remoteHandoff.emergencyLog!, ...remoteReset.emergencyLog!],
  })
  assert.equal(sanitized.emergencyLog?.find((row) => row.id === "em-ho")?.treasurerId, "mel")
  assert.equal(sanitized.emergencyLog?.find((row) => row.id === "em-reset")?.memberId, "mel")
  console.log("ok  crown pass and lock reset sync correctly across dirty phones")
}

{
  const base: Trip = {
    id: "t-crown-merge",
    joinCode: "CRWN-26",
    name: "Crown Merge",
    treasurer: "a",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "a", name: "Ana", gcash: "", claimedByUid: "u-a" },
      { id: "b", name: "Ben", gcash: "", claimedByUid: "u-b" },
    ],
    expenses: [],
    payments: [],
  }
  const pending = {
    id: "cp-1",
    fromMemberId: "a",
    toMemberId: "b",
    ts: 100,
    status: "pending" as const,
  }
  const approved = { ...pending, status: "approved" as const, decidedAt: 150, decidedBy: "b" }
  const rejected = { ...pending, status: "rejected" as const, decidedAt: 170, decidedBy: "b" }
  const cancelled = { ...pending, status: "cancelled" as const, decidedAt: 180, decidedBy: "a" }
  assert.equal(mergeCrownPass(pending, approved)?.status, "approved")
  assert.equal(mergeCrownPass(approved, pending)?.status, "approved")
  assert.equal(mergeCrownPass(rejected, pending)?.status, "rejected")
  assert.equal(mergeCrownPass(cancelled, pending)?.status, "cancelled")
  // First decision wins.
  assert.equal(mergeCrownPass(approved, rejected)?.status, "approved")
  assert.equal(mergeCrownPass(rejected, approved)?.status, "approved")
  // Decided pass beats a stale pending payload in full trip merge.
  const remoteApproved: Trip = { ...base, treasurer: "b", crownPass: approved }
  assert.equal(mergeTrip({ ...base, crownPass: pending }, remoteApproved, true, null).crownPass?.status, "approved")
  assert.equal(mergeTrip({ ...base, crownPass: pending }, remoteApproved, true, null).treasurer, "b")
  // Decided approved pass keeps treasurer from reverting to an old local treasurer.
  assert.equal(mergeTrip({ ...base, treasurer: "a" }, remoteApproved, true, null).treasurer, "b")
  // Sanitize accepts all crown pass statuses and drops invalid ids.
  const sanitizedApproved = sanitizeTrip(remoteApproved)
  assert.equal(sanitizedApproved.crownPass?.status, "approved")
  assert.equal(sanitizedApproved.crownPass?.decidedBy, "b")
  const sanitizedOld = sanitizeTrip(base)
  assert.equal("crownPass" in sanitizedOld, false)
  const sanitizedBad = sanitizeTrip({
    ...base,
    crownPass: { ...pending, status: "bogus" },
  })
  assert.equal("crownPass" in sanitizedBad, false)
  // Old payloads without crownPass still load.
  assert.equal(hydrateState({ ...base, crownPass: undefined }).lakads[0]?.crownPass, undefined)
  console.log("ok  crown pass merge precedence, sanitize, and old payloads")
}

{
  const trip: Trip = {
    id: "t-crown-push",
    joinCode: "CPUS-26",
    name: "Crown Push",
    treasurer: "a",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "a", name: "Ana", gcash: "" },
      { id: "b", name: "Ben", gcash: "" },
    ],
    expenses: [],
    payments: [],
  }
  const pending = {
    id: "cp-push",
    fromMemberId: "a",
    toMemberId: "b",
    ts: 100,
    status: "pending" as const,
  }
  const requested = buildTripPushEvents(trip, { ...trip, crownPass: pending })
  assert.equal(requested.length, 1)
  assert.equal(requested[0].id, "trip-crown-requested:cp-push")
  assert.deepEqual(requested[0].recipients, ["b"])
  assert.equal(requested[0].actorId, "a")
  const approvedEvents = buildTripPushEvents(
    { ...trip, crownPass: pending },
    { ...trip, treasurer: "b", crownPass: { ...pending, status: "approved", decidedAt: 200, decidedBy: "b" } }
  )
  assert.ok(approvedEvents.some((event) => event.id === "trip-crown-approved:cp-push"))
  const rejectedEvents = buildTripPushEvents(
    { ...trip, crownPass: pending },
    { ...trip, crownPass: { ...pending, status: "rejected", decidedAt: 200, decidedBy: "b" } }
  )
  assert.ok(rejectedEvents.some((event) => event.id === "trip-crown-rejected:cp-push"))
  const cancelledEvents = buildTripPushEvents(
    { ...trip, crownPass: pending },
    { ...trip, crownPass: { ...pending, status: "cancelled", decidedAt: 200, decidedBy: "a" } }
  )
  assert.ok(cancelledEvents.some((event) => event.id === "trip-crown-cancelled:cp-push"))
  console.log("ok  crown pass push events")
}

{
  // Node stores need a localStorage shim before exercising persisted actions.
  const memory = new Map<string, string>()
  const localStorageShim = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value)
    },
    removeItem: (key: string) => {
      memory.delete(key)
    },
    clear: () => memory.clear(),
    key: (index: number) => Array.from(memory.keys())[index] ?? null,
    get length() {
      return memory.size
    },
  }
  const globals = globalThis as unknown as {
    localStorage?: typeof localStorageShim
    navigator?: { onLine?: boolean }
  }
  globals.localStorage = localStorageShim
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator")
  Object.defineProperty(globalThis, "navigator", {
    value: { onLine: true },
    configurable: true,
    writable: true,
  })

  const makeTrip = (id: string, extras?: Partial<Trip>): Trip => ({
    id,
    joinCode: "BASE-26",
    name: "Base " + id,
    treasurer: "m-a",
    gcash: "",
    open: false,
    roundTo: 0,
    members: [
      { id: "m-a", name: "Ana", gcash: "", claimedByUid: "uid-a" },
      { id: "m-b", name: "Ben", gcash: "", claimedByUid: "uid-b" },
    ],
    expenses: [],
    payments: [],
    ...extras,
  })
  const baseState = (extras?: Record<string, unknown>) => ({
    ...emptyState("en"),
    onboarded: true,
    profile: { name: "Ana", gcash: "", avatar: "😎", bankNote: "" },
    ...extras,
  })
  const setStore = (extras?: Record<string, unknown>) => {
    useBarkadaStore.setState({ state: baseState(extras) as never })
  }
  const removedMsg = t("en", "removedViewOnly")

  try {
    // Seat attention: treasurer only, pending only, requester not already seated.
    const attentionTrip = makeTrip("t-attn", {
      seatRequests: [
        {
          id: "sr-attn",
          status: "pending",
          requesterUid: "uid-bea",
          removedMemberId: "m-bea-old",
          name: "Bea",
          gcash: "",
          ts: 10,
        },
        {
          id: "sr-member",
          status: "pending",
          requesterUid: "uid-b",
          removedMemberId: "m-b-old",
          name: "Ben",
          gcash: "",
          ts: 11,
        },
        {
          id: "sr-done",
          status: "rejected",
          requesterUid: "uid-bea",
          removedMemberId: "m-bea-old",
          name: "Bea",
          gcash: "",
          ts: 12,
        },
      ],
    })
    const treasAttn = homeAttention([attentionTrip], {
      authUid: "uid-a",
      profileName: "Ana",
      as: "m-a",
    })
    const seatItems = treasAttn.filter((item) => item.kind === "seat")
    assert.equal(seatItems.length, 1)
    assert.equal(seatItems[0].requestId, "sr-attn")
    assert.equal(seatItems[0].tripId, "t-attn")
    const memberAttn = homeAttention([attentionTrip], {
      authUid: "uid-b",
      profileName: "Ben",
      as: "m-b",
    })
    assert.equal(memberAttn.some((item) => item.kind === "seat"), false)

    // Attention ordering: nudge < crown < seat < confirm.
    const rankedTrip = makeTrip("t-rank", {
      treasurer: "m-b",
      seatRequests: [
        {
          id: "sr-rank",
          status: "pending",
          requesterUid: "uid-bea",
          removedMemberId: "m-bea-old",
          name: "Bea",
          gcash: "",
          ts: 10,
        },
      ],
      crownPass: {
        id: "cp-rank",
        fromMemberId: "m-a",
        toMemberId: "m-b",
        ts: 20,
        status: "pending",
      },
      nudges: [
        {
          id: "n-rank",
          from: "m-a",
          to: "m-b",
          amount: 100,
          persona: "default",
          message: "bayad na",
          ts: 30,
          read: false,
          status: "unread",
        },
      ],
      payments: [
        { id: "p-rank", from: "m-a", to: "m-b", amount: 100, status: "sent", ts: 40 },
      ],
    })
    const ranked = homeAttention([rankedTrip], {
      authUid: "uid-b",
      profileName: "Ben",
      as: "m-b",
    })
    assert.deepEqual(
      ranked.map((item) => item.kind),
      ["nudge", "crown", "seat", "confirm"]
    )
    const crownItem = ranked.find((item) => item.kind === "crown")
    assert.equal(crownItem?.requestId, "cp-rank")
    assert.equal(crownItem?.fromId, "m-a")

    // Cross-trip seat approve/reject via explicit tripId.
    const otherTrip = makeTrip("t-other", {
      treasurer: "m-b",
      members: [
        { id: "m-a", name: "Ana", gcash: "", claimedByUid: "uid-a" },
        { id: "m-b", name: "Ben", gcash: "", claimedByUid: "uid-b" },
      ],
    })
    const targetTrip = makeTrip("t-target", {
      members: [
        { id: "m-a", name: "Ana", gcash: "", claimedByUid: "uid-a" },
        { id: "m-bea-old", name: "Bea", gcash: "09170000001", claimedByUid: "uid-bea", leftAt: 100 },
      ],
      seatRequests: [
        {
          id: "sr-cross",
          status: "pending",
          requesterUid: "uid-bea",
          removedMemberId: "m-bea-old",
          name: "Bea",
          gcash: "09170000001",
          ts: 200,
        },
      ],
    })
    const rejectTrip = makeTrip("t-reject", {
      members: targetTrip.members,
      seatRequests: [
        {
          id: "sr-reject",
          status: "pending",
          requesterUid: "uid-bea",
          removedMemberId: "m-bea-old",
          name: "Bea",
          gcash: "",
          ts: 210,
        },
      ],
    })
    setStore({
      as: "m-a",
      authUid: "uid-a",
      lakads: [otherTrip, targetTrip, rejectTrip],
      activeId: "t-other",
    })
    const approvedResult = useBarkadaStore.getState().approveSeatRequest("sr-cross", "t-target")
    assert.equal(approvedResult.ok, true)
    const approvedStore = useBarkadaStore.getState().state
    const approvedTrip = approvedStore.lakads.find((trip) => trip.id === "t-target")!
    const newBea = approvedTrip.members.find(
      (member) => member.claimedByUid === "uid-bea" && !member.leftAt
    )
    assert.ok(newBea, "approved seat request created new seat")
    assert.equal(approvedTrip.seatRequests?.find((row) => row.id === "sr-cross")?.status, "approved")
    assert.equal(approvedStore.dirtyIds.includes("t-target"), true)
    assert.equal(approvedTrip.treasurer, "m-a")

    const rejectedResult = useBarkadaStore.getState().rejectSeatRequest("sr-reject", "t-reject")
    assert.equal(rejectedResult.ok, true)
    const rejectedTrip = useBarkadaStore
      .getState()
      .state.lakads.find((trip) => trip.id === "t-reject")!
    assert.equal(rejectedTrip.seatRequests?.find((row) => row.id === "sr-reject")?.status, "rejected")
    assert.equal(
      rejectedTrip.members.some(
        (member) => member.claimedByUid === "uid-bea" && !member.leftAt
      ),
      false
    )

    // A removed viewer keeps a frozen read-only snapshot.
    const removedTrip = makeTrip("t-removed", {
      members: [
        { id: "m-a", name: "Ana", gcash: "", claimedByUid: "uid-a" },
        { id: "m-b", name: "Ben", gcash: "", claimedByUid: "uid-b", leftAt: 500 },
      ],
      seatRequests: [
        {
          id: "sr-removed",
          status: "pending",
          requesterUid: "uid-b",
          removedMemberId: "m-b",
          name: "Ben",
          gcash: "",
          ts: 600,
        },
      ],
      crownPass: {
        id: "cp-old",
        fromMemberId: "m-a",
        toMemberId: "m-b",
        ts: 550,
        status: "pending",
      },
    })
    setStore({
      as: "m-b",
      authUid: "uid-b",
      lakads: [removedTrip],
      activeId: "t-removed",
      hiddenTripIds: ["t-removed"],
      dirtyIds: ["t-removed"],
      pendingExpenseIds: { "t-removed": ["e1"] },
    })
    const localState = useBarkadaStore.getState().state
    assert.equal(isRemovedViewer(localState, localState.lakads[0]), true)
    useBarkadaStore.getState().applyRemoteTrip(
      {
        ...removedTrip,
        name: "Changed by treasurer",
        expenses: [liveExpense("e-remote", "m-a", 4)],
      },
      true
    )
    const frozenState = useBarkadaStore.getState().state
    const frozenTrip = frozenState.lakads.find((trip) => trip.id === "t-removed")!
    assert.ok(frozenTrip, "removed viewer keeps trip visible")
    assert.equal(frozenTrip.name, removedTrip.name)
    assert.equal(frozenTrip.expenses.length, 0)
    assert.equal(frozenState.hiddenTripIds.includes("t-removed"), false)
    assert.equal(frozenState.dirtyIds.includes("t-removed"), false)
    assert.equal((frozenState.pendingExpenseIds["t-removed"] || []).length, 0)

    const store = useBarkadaStore.getState()
    const blocked = [
      store.renameTrip("Nope"),
      store.setOpen(true),
      store.setRequireJoinApproval(true),
      store.setGcash("09171234567"),
      store.addMember("Nope", ""),
      store.editMember("m-a", "Nope", "09171234567"),
      store.removeMember("m-a"),
      store.addExpense({ title: "Nope", amount: "", payer: "m-a", method: "even", sc: false, ex: [], items: [] } as never),
      store.deleteExpense("e1"),
      store.markPaid("m-a", "m-b", 100),
      store.confirmPayment("p1"),
      store.sendNudge("m-a", "m-b", 100, "default", "hi"),
      store.requestCrownPass("m-a"),
      store.cancelCrownPass(),
      store.respondCrownPass(true),
      store.respondCrownPass(false),
      store.emergencyTakeover("m-a", "test"),
      store.deleteTrip("t-removed"),
      store.setTripPhotos({ coverPhotoUrl: null }, "t-removed"),
    ]
    for (const result of blocked) {
      assert.equal(result.ok, false)
      assert.equal(result.message, removedMsg)
    }
    const seatAgain = await store.requestSeatAgain("t-removed")
    assert.equal(seatAgain.ok, true)
    assert.equal(seatAgain.message, t("en", "seatRequestPending"))
    assert.notEqual(seatAgain.message, removedMsg)

    // Rejection reaches the frozen snapshot for the viewer's own request only.
    const pendingFrozen = useBarkadaStore
      .getState()
      .state.lakads.find((trip) => trip.id === "t-removed")!
    useBarkadaStore.getState().applyRemoteTrip(
      {
        ...pendingFrozen,
        name: "Renamed after removal",
        seatRequests: (pendingFrozen.seatRequests || []).map((row) =>
          row.id === "sr-removed" ? { ...row, status: "rejected" as const } : row
        ),
      },
      false
    )
    const rejectedFrozenState = useBarkadaStore.getState().state
    const rejectedFrozenTrip = rejectedFrozenState.lakads.find(
      (trip) => trip.id === "t-removed"
    )!
    assert.equal(rejectedFrozenTrip.name, removedTrip.name)
    assert.equal(
      rejectedFrozenTrip.seatRequests?.find((row) => row.id === "sr-removed")?.status,
      "rejected"
    )

    // Approving a re-seat restores sync/editing for the removed viewer.
    setStore({
      as: "m-a",
      authUid: "uid-a",
      lakads: [removedTrip],
      activeId: "t-removed",
    })
    const approvedReseat = useBarkadaStore
      .getState()
      .approveSeatRequest("sr-removed", "t-removed")
    assert.equal(approvedReseat.ok, true)
    const approvedReseatTrip = useBarkadaStore
      .getState()
      .state.lakads.find((trip) => trip.id === "t-removed")!
    setStore({
      as: "m-b",
      authUid: "uid-b",
      lakads: [rejectedFrozenTrip],
      activeId: "t-removed",
    })
    useBarkadaStore.getState().applyRemoteTrip(approvedReseatTrip, true)
    const regained = useBarkadaStore.getState().state
    const regainedTrip = regained.lakads.find((trip) => trip.id === "t-removed")!
    assert.equal(viewerRemovedFromTrip(regainedTrip, "uid-b"), false)
    assert.equal(isRemovedViewer(regained, regainedTrip), false)
    const editResult = useBarkadaStore
      .getState()
      .setTripPhotos({ coverPhotoUrl: "https://example.com/cover.jpg" }, "t-removed")
    assert.equal(editResult.ok, true)

    // Displaced device (seat reclaimed by someone else) still drops/hides the trip.
    const displacedLocal = makeTrip("t-displaced", {
      members: [{ id: "m-a", name: "Ana", gcash: "", claimedByUid: "uid-a" }],
    })
    const displacedRemote = {
      ...displacedLocal,
      members: [{ ...displacedLocal.members[0], claimedByUid: "uid-new" }],
    }
    setStore({
      as: "m-a",
      authUid: "uid-a",
      lakads: [displacedLocal],
      activeId: "t-displaced",
    })
    useBarkadaStore.getState().applyRemoteTrip(displacedRemote, true)
    const displacedState = useBarkadaStore.getState().state
    assert.equal(displacedState.lakads.some((trip) => trip.id === "t-displaced"), false)
    assert.equal(displacedState.hiddenTripIds.includes("t-displaced"), true)

    // Offline crown request queues locally without changing treasurer.
    Object.defineProperty(globalThis, "navigator", {
      value: { onLine: false },
      configurable: true,
      writable: true,
    })
    const crownTrip = makeTrip("t-crown")
    const crownOther = makeTrip("t-crown-other", {
      treasurer: "m-b",
      members: [
        { id: "m-a", name: "Ana", gcash: "", claimedByUid: "uid-a" },
        { id: "m-b", name: "Ben", gcash: "", claimedByUid: "uid-b" },
      ],
    })
    setStore({
      as: "m-a",
      authUid: "uid-a",
      lakads: [crownTrip, crownOther],
      activeId: "t-crown-other",
    })
    const offlineRequest = useBarkadaStore
      .getState()
      .requestCrownPass("m-b", "t-crown")
    assert.equal(offlineRequest.ok, true)
    assert.match(offlineRequest.message, /Pending sync/)
    const queuedState = useBarkadaStore.getState().state
    const queuedTrip = queuedState.lakads.find((trip) => trip.id === "t-crown")!
    assert.equal(queuedTrip.treasurer, "m-a")
    assert.equal(queuedTrip.crownPass?.status, "pending")
    assert.equal(queuedTrip.crownPass?.toMemberId, "m-b")
    assert.equal(queuedState.dirtyIds.includes("t-crown"), true)
    assert.equal(crownPassState(queuedTrip, queuedState.dirtyIds, false), "queued")
    assert.equal(isCrownPassPendingFor(queuedTrip, "m-b"), true)
    assert.equal(isCrownPassPendingFor(queuedTrip, "m-a"), false)

    // Non-treasurer cannot request; target cannot accept offline.
    setStore({
      as: "m-b",
      authUid: "uid-b",
      lakads: [queuedTrip, crownOther],
      activeId: "t-crown-other",
    })
    const nonTreasurer = useBarkadaStore
      .getState()
      .requestCrownPass("m-a", "t-crown")
    assert.equal(nonTreasurer.ok, false)
    const offlineAccept = useBarkadaStore
      .getState()
      .respondCrownPass(true, "t-crown")
    assert.equal(offlineAccept.ok, false)
    assert.match(offlineAccept.message, /Connect/)
    const stillPending = useBarkadaStore
      .getState()
      .state.lakads.find((trip) => trip.id === "t-crown")!
    assert.equal(stillPending.treasurer, "m-a")
    assert.equal(stillPending.crownPass?.status, "pending")

    // Back online: non-target cannot respond; target accept swaps and logs crown_passed.
    Object.defineProperty(globalThis, "navigator", {
      value: { onLine: true },
      configurable: true,
      writable: true,
    })
    setStore({
      as: "m-a",
      authUid: "uid-a",
      lakads: [queuedTrip, crownOther],
      activeId: "t-crown-other",
    })
    const senderRespond = useBarkadaStore
      .getState()
      .respondCrownPass(true, "t-crown")
    assert.equal(senderRespond.ok, false)
    setStore({
      as: "m-b",
      authUid: "uid-b",
      lakads: [queuedTrip, crownOther],
      activeId: "t-crown-other",
    })
    const accepted = useBarkadaStore.getState().respondCrownPass(true, "t-crown")
    assert.equal(accepted.ok, true)
    const acceptedTrip = useBarkadaStore
      .getState()
      .state.lakads.find((trip) => trip.id === "t-crown")!
    assert.equal(acceptedTrip.treasurer, "m-b")
    assert.equal(acceptedTrip.crownPass?.status, "approved")
    assert.ok(
      acceptedTrip.emergencyLog?.some(
        (entry) => entry.action === "crown_passed" && entry.treasurerId === "m-b"
      ),
      "crown_passed logged on accept"
    )

    // Reject and cancel leave treasurer unchanged.
    const pendingTrip = makeTrip("t-crown-reject", {
      crownPass: {
        id: "cp-rej",
        fromMemberId: "m-a",
        toMemberId: "m-b",
        ts: 10,
        status: "pending",
      },
    })
    setStore({
      as: "m-b",
      authUid: "uid-b",
      lakads: [pendingTrip, crownOther],
      activeId: "t-crown-other",
    })
    const rejectedPass = useBarkadaStore
      .getState()
      .respondCrownPass(false, "t-crown-reject")
    assert.equal(rejectedPass.ok, true)
    const rejectedPassTrip = useBarkadaStore
      .getState()
      .state.lakads.find((trip) => trip.id === "t-crown-reject")!
    assert.equal(rejectedPassTrip.treasurer, "m-a")
    assert.equal(rejectedPassTrip.crownPass?.status, "rejected")

    const pendingCancelTrip = makeTrip("t-crown-cancel", {
      crownPass: {
        id: "cp-cancel",
        fromMemberId: "m-a",
        toMemberId: "m-b",
        ts: 10,
        status: "pending",
      },
    })
    setStore({
      as: "m-a",
      authUid: "uid-a",
      lakads: [pendingCancelTrip, crownOther],
      activeId: "t-crown-other",
    })
    const cancelled = useBarkadaStore.getState().cancelCrownPass("t-crown-cancel")
    assert.equal(cancelled.ok, true)
    const cancelledTrip = useBarkadaStore
      .getState()
      .state.lakads.find((trip) => trip.id === "t-crown-cancel")!
    assert.equal(cancelledTrip.treasurer, "m-a")
    assert.equal(cancelledTrip.crownPass?.status, "cancelled")

    // Removing the target clears a pending pass.
    const removeTargetTrip = makeTrip("t-crown-remove", {
      crownPass: {
        id: "cp-remove",
        fromMemberId: "m-a",
        toMemberId: "m-b",
        ts: 10,
        status: "pending",
      },
    })
    setStore({
      as: "m-a",
      authUid: "uid-a",
      lakads: [removeTargetTrip],
      activeId: "t-crown-remove",
    })
    const removedTarget = useBarkadaStore.getState().removeMember("m-b")
    assert.equal(removedTarget.ok, true)
    const removedTargetTrip = useBarkadaStore.getState().state.lakads[0]
    assert.equal(removedTargetTrip.crownPass?.status, "cancelled")

    // Emergency takeover supersedes a pending pass.
    const takeoverTrip = makeTrip("t-crown-takeover", {
      crownPass: {
        id: "cp-takeover",
        fromMemberId: "m-a",
        toMemberId: "m-b",
        ts: 10,
        status: "pending",
      },
    })
    setStore({
      as: "m-b",
      authUid: "uid-b",
      lakads: [takeoverTrip],
      activeId: "t-crown-takeover",
    })
    const takeover = useBarkadaStore
      .getState()
      .emergencyTakeover("m-b", "Treasurer unreachable")
    assert.equal(takeover.ok, true)
    const takeoverAfter = useBarkadaStore.getState().state.lakads[0]
    assert.equal(takeoverAfter.treasurer, "m-b")
    assert.equal(takeoverAfter.crownPass?.status, "cancelled")

    // Join approval toggle, server-first join guards, and request validation.
    const joinModeTrip = makeTrip("t-join-mode", { open: true })
    setStore({
      as: "m-a",
      authUid: "uid-a",
      lakads: [joinModeTrip],
      activeId: "t-join-mode",
    })
    const joinOn = useBarkadaStore.getState().setRequireJoinApproval(true)
    assert.equal(joinOn.ok, true)
    const joinOnTrip = useBarkadaStore.getState().state.lakads[0]
    assert.equal(joinOnTrip.requireJoinApproval, true)
    assert.ok(
      joinOnTrip.activityLog?.some((entry) =>
        entry.message.includes("turned on treasurer approval to join")
      ),
      "join approval toggle logs activity"
    )
    assert.equal(useBarkadaStore.getState().state.dirtyIds.includes("t-join-mode"), true)

    setStore({
      as: "m-b",
      authUid: "uid-b",
      lakads: [joinOnTrip],
      activeId: "t-join-mode",
    })
    const nonTreasurerJoinToggle = useBarkadaStore.getState().setRequireJoinApproval(false)
    assert.equal(nonTreasurerJoinToggle.ok, false)
    assert.equal(useBarkadaStore.getState().state.lakads[0].requireJoinApproval, true)

    setStore({
      as: "m-a",
      authUid: "uid-a",
      lakads: [{ ...joinModeTrip, requireJoinApproval: true }],
      activeId: "t-join-mode",
    })
    const joinOff = useBarkadaStore.getState().setRequireJoinApproval(false)
    assert.equal(joinOff.ok, true)
    const joinOffTrip = useBarkadaStore.getState().state.lakads[0]
    assert.equal(joinOffTrip.requireJoinApproval, undefined)
    assert.ok(
      joinOffTrip.activityLog?.some((entry) =>
        entry.message.includes("turned off treasurer approval to join")
      ),
      "join approval off logs activity"
    )

    const sulkTrip = makeTrip("t-sulk-days")
    setStore({
      as: "m-a",
      authUid: "uid-a",
      lakads: [sulkTrip],
      activeId: "t-sulk-days",
    })
    const sulkSet = useBarkadaStore.getState().setSulkStartDays(14)
    assert.equal(sulkSet.ok, true)
    assert.equal(useBarkadaStore.getState().state.lakads[0].sulkStartDays, 14)
    setStore({
      as: "m-b",
      authUid: "uid-b",
      lakads: useBarkadaStore.getState().state.lakads,
      activeId: "t-sulk-days",
    })
    const sulkBlocked = useBarkadaStore.getState().setSulkStartDays(3)
    assert.equal(sulkBlocked.ok, false)
    assert.equal(useBarkadaStore.getState().state.lakads[0].sulkStartDays, 14)
    setStore({
      as: "m-a",
      authUid: "uid-a",
      lakads: useBarkadaStore.getState().state.lakads,
      activeId: "t-sulk-days",
    })
    const sulkReset = useBarkadaStore.getState().setSulkStartDays(7)
    assert.equal(sulkReset.ok, true)
    assert.equal(useBarkadaStore.getState().state.lakads[0].sulkStartDays, undefined)

    const joinGuardTrip = makeTrip("t-join-guard", {
      open: true,
      requireJoinApproval: true,
      members: [
        { id: "m-a", name: "Ana", gcash: "", claimedByUid: "uid-a" },
        { id: "m-b", name: "Ben", gcash: "", claimedByUid: "uid-b" },
      ],
      seatRequests: [
        {
          id: "jr-join",
          kind: "join",
          status: "pending",
          requesterUid: "uid-new",
          name: "Drea",
          gcash: "09171234567",
          ts: 30,
        },
        {
          id: "sr-rejoin",
          status: "pending",
          requesterUid: "uid-removed",
          removedMemberId: "m-b",
          name: "Ben",
          gcash: "",
          ts: 20,
        },
      ],
    })
    setStore({
      as: "m-a",
      authUid: "uid-a",
      lakads: [joinGuardTrip],
      activeId: "t-join-guard",
    })
    const joinGuardStore = useBarkadaStore.getState()
    const rejoinViaJoinApprove = await joinGuardStore.approveJoinRequest("sr-rejoin", "t-join-guard")
    assert.equal(rejoinViaJoinApprove.ok, false)
    assert.equal(rejoinViaJoinApprove.message, t("en", "joinRequestMissing"))
    const localSeatApprove = joinGuardStore.approveSeatRequest("jr-join", "t-join-guard")
    assert.equal(localSeatApprove.ok, false)
    assert.equal(localSeatApprove.message, t("en", "joinRequestFailed"))
    const localSeatReject = joinGuardStore.rejectSeatRequest("jr-join", "t-join-guard")
    assert.equal(localSeatReject.ok, false)
    assert.equal(localSeatReject.message, t("en", "joinRequestFailed"))
    const guardAfterLocal = useBarkadaStore.getState().state.lakads[0]
    assert.equal(guardAfterLocal.seatRequests?.find((row) => row.id === "jr-join")?.status, "pending")
    assert.equal(
      guardAfterLocal.members.some((member) => member.claimedByUid === "uid-new"),
      false
    )
    const missingSeatRequest = await joinGuardStore.requestJoinSeat(joinGuardTrip, {
      memberId: "missing",
      gcash: "09171234567",
    })
    assert.equal(missingSeatRequest.ok, false)
    assert.equal(missingSeatRequest.message, t("en", "joinRequestSeatUnavailable"))
    const badGcashRequest = await joinGuardStore.requestJoinSeat(joinGuardTrip, {
      name: "Drea",
      gcash: "123",
    })
    assert.equal(badGcashRequest.ok, false)
    assert.equal(badGcashRequest.message, t("en", "badGcash"))
    const missingNameRequest = await joinGuardStore.requestJoinSeat(joinGuardTrip, {
      name: "  ",
      gcash: "09171234567",
    })
    assert.equal(missingNameRequest.ok, false)
    assert.equal(missingNameRequest.message, t("en", "needYourName"))

    setStore({
      as: "m-b",
      authUid: "uid-b",
      lakads: [joinGuardTrip],
      activeId: "t-join-guard",
    })
    const nonTreasurerJoinApprove = await useBarkadaStore
      .getState()
      .approveJoinRequest("jr-join", "t-join-guard")
    assert.equal(nonTreasurerJoinApprove.ok, false)
    assert.equal(nonTreasurerJoinApprove.message, t("en", "onlyT"))
    const guardAfterNonTreasurer = useBarkadaStore.getState().state.lakads[0]
    assert.equal(guardAfterNonTreasurer.seatRequests?.find((row) => row.id === "jr-join")?.status, "pending")

    // Treasurer restores a removed seat and merges the active duplicate into it.
    const restoreStoreTrip = makeTrip("t-restore-store", {
      members: [
        { id: "m-a", name: "Ana", gcash: "", claimedByUid: "uid-a" },
        { id: "m-old", name: "Mel", gcash: "", claimedByUid: "uid-mel", leftAt: 100 },
        { id: "m-new", name: "Mel", gcash: "", claimedByUid: "uid-mel" },
        { id: "m-b", name: "Ben", gcash: "", claimedByUid: "uid-b" },
      ],
      expenses: [
        {
          id: "e-old-store",
          title: "Old bill",
          amount: 3000,
          sc: false,
          payer: "m-a",
          method: "even",
          ex: [],
          items: [],
          addedBy: "m-a",
          status: "approved",
          ts: 10,
          at: 10,
          splitVersion: 2,
          participants: ["m-a", "m-old", "m-b"],
        },
        {
          id: "e-new-store",
          title: "New bill",
          amount: 1500,
          sc: false,
          payer: "m-a",
          method: "even",
          ex: [],
          items: [],
          addedBy: "m-new",
          status: "approved",
          ts: 200,
          at: 200,
          splitVersion: 2,
          participants: ["m-a", "m-new", "m-b"],
        },
      ],
      payments: [
        { id: "p-old-store", from: "m-old", to: "m-a", amount: 1000, status: "confirmed", ts: 50, daysLate: 0 },
        { id: "p-new-store", from: "m-new", to: "m-a", amount: 500, status: "confirmed", ts: 300, daysLate: 0 },
      ],
      seatRequests: [
        {
          id: "sr-old-store",
          kind: "rejoin",
          status: "pending",
          requesterUid: "uid-mel",
          removedMemberId: "m-old",
          name: "Mel",
          gcash: "",
          ts: 250,
        },
      ],
    })
    const pinOldKey = "t-restore-store:m-old"
    const pinNewKey = "t-restore-store:m-new"

    setStore({
      as: "m-b",
      authUid: "uid-b",
      lakads: [restoreStoreTrip],
      activeId: restoreStoreTrip.id,
      pinHashes: { [pinNewKey]: "hash-new" },
    })
    const nonTreasurerRestore = useBarkadaStore.getState().restoreMemberSeat("m-old", "m-new")
    assert.equal(nonTreasurerRestore.ok, false)
    assert.equal(nonTreasurerRestore.message, t("en", "onlyT"))
    assert.equal(useBarkadaStore.getState().state.lakads[0].members.some((m) => m.id === "m-new"), true)

    setStore({
      as: "m-a",
      authUid: "uid-a",
      lakads: [restoreStoreTrip],
      activeId: restoreStoreTrip.id,
      pinHashes: { [pinNewKey]: "hash-new" },
    })
    const restoreResult = useBarkadaStore.getState().restoreMemberSeat("m-old", "m-new")
    assert.equal(restoreResult.ok, true)
    assert.equal(restoreResult.message, t("en", "seatRestoredMerged").replace("{name}", "Mel"))
    const restoredState = useBarkadaStore.getState().state
    const restoredStoreTrip = restoredState.lakads[0]
    assert.equal(restoredStoreTrip.members.some((member) => member.id === "m-new"), false)
    assert.equal(restoredStoreTrip.members.find((member) => member.id === "m-old")?.leftAt, undefined)
    assert.equal(restoredStoreTrip.mergedMemberIds?.["m-new"], "m-old")
    assert.equal(restoredStoreTrip.seatRequests?.[0]?.status, "approved")
    assert.ok(restoredStoreTrip.activityLog?.[0]?.id.startsWith("al-mrestore-m-old-"))
    assert.ok(restoredStoreTrip.activityLog?.[0]?.message.includes("merged the new seat"))
    assert.equal(restoredState.pinHashes[pinOldKey], "hash-new")
    assert.equal(restoredState.pinHashes[pinNewKey], undefined)
    assert.ok(restoredState.dirtyIds.includes("t-restore-store"))
    checkTrip(restoredStoreTrip, "store restore merge")

    // Treasurer merging their own current seat into an unclaimed old seat switches viewer + treasurer.
    const selfRestoreTrip = makeTrip("t-restore-self", {
      treasurer: "m-new",
      members: [
        { id: "m-a", name: "Ana", gcash: "", claimedByUid: "uid-a" },
        { id: "m-old", name: "Mel", gcash: "", leftAt: 100 },
        { id: "m-new", name: "Mel", gcash: "", claimedByUid: "uid-t" },
        { id: "m-b", name: "Ben", gcash: "", claimedByUid: "uid-b" },
      ],
    })
    const selfOldPin = "t-restore-self:m-old"
    const selfNewPin = "t-restore-self:m-new"
    setStore({
      as: "m-new",
      authUid: "uid-t",
      lakads: [selfRestoreTrip],
      activeId: selfRestoreTrip.id,
      pinHashes: { [selfOldPin]: "old-pin", [selfNewPin]: "new-pin" },
    })
    const selfRestore = useBarkadaStore.getState().restoreMemberSeat("m-old", "m-new")
    assert.equal(selfRestore.ok, true)
    assert.equal(selfRestore.message, t("en", "seatRestoredMerged").replace("{name}", "Mel"))
    const afterSelf = useBarkadaStore.getState().state
    const afterSelfTrip = afterSelf.lakads[0]
    assert.equal(afterSelf.as, "m-old")
    assert.equal(afterSelfTrip.treasurer, "m-old")
    assert.equal(afterSelfTrip.members.find((member) => member.id === "m-old")?.claimedByUid, "uid-t")
    assert.equal(afterSelf.pinHashes[selfOldPin], "old-pin")
    assert.equal(afterSelf.pinHashes[selfNewPin], undefined)
    checkTrip(afterSelfTrip, "store self restore merge")

    // Recovery: both Mel seats are already active, so merge the duplicate via the active-seat action.
    const bothActiveStoreTrip = makeTrip("t-merge-active-store", {
      members: [
        { id: "m-a", name: "Ana", gcash: "", claimedByUid: "uid-a" },
        { id: "m-old", name: "Mel", gcash: "", claimedByUid: "uid-old" },
        { id: "m-new", name: "Mel new", gcash: "", claimedByUid: "uid-new" },
        { id: "m-b", name: "Ben", gcash: "", claimedByUid: "uid-b" },
      ],
    })
    setStore({
      as: "m-a",
      authUid: "uid-a",
      lakads: [bothActiveStoreTrip],
      activeId: bothActiveStoreTrip.id,
    })
    const blockedActiveStore = useBarkadaStore
      .getState()
      .restoreMemberSeat("m-old", "m-new")
    assert.equal(blockedActiveStore.ok, false)
    assert.equal(blockedActiveStore.message, t("en", "restoreErrAlreadyActive"))
    const mergedActiveStore = useBarkadaStore
      .getState()
      .restoreMemberSeat("m-old", "m-new", undefined, true)
    assert.equal(mergedActiveStore.ok, true)
    assert.equal(mergedActiveStore.message, t("en", "seatMerged").replace("{name}", "Mel"))
    const activeMergedTrip = useBarkadaStore.getState().state.lakads[0]
    assert.deepEqual(
      activeMembers(activeMergedTrip).map((member) => member.id),
      ["m-a", "m-old", "m-b"]
    )
    assert.equal(activeMergedTrip.mergedMemberIds?.["m-new"], "m-old")
    assert.ok(activeMergedTrip.activityLog?.[0]?.id.startsWith("al-mmerge-m-old-"))
    assert.ok(activeMergedTrip.activityLog?.[0]?.message.includes("Mel new"))
    assert.ok(activeMergedTrip.activityLog?.[0]?.message.includes("into Mel's seat"))
    checkTrip(activeMergedTrip, "store active duplicate merge")

    console.log("ok  removed read-only, seat request actions, crown pass actions, and attention")
  } finally {
    useBarkadaStore.setState({
      state: baseState({ dirtyIds: [], pendingExpenseIds: {}, syncBase: {} }) as never,
    })
    const sync = await import("../lib/sync.ts")
    await sync.flushDirtyTrips()
    if (originalNavigator) {
      Object.defineProperty(globalThis, "navigator", originalNavigator)
    }
  }
}

console.log("\nAll checks passed.")
