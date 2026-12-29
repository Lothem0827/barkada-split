"use client"

import { useMemo } from "react"
import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

import {
  emergencyActivity,
  expenseAddedActivity,
  expenseApprovedActivity,
  expenseDeletedActivity,
  expenseRejectedActivity,
  logSeatClaimed,
  memberRemovedActivity,
  memberRenamedActivity,
  membersAddedActivity,
  openModeActivity,
  paymentConfirmedActivity,
  paymentSentActivity,
  roundToActivity,
  seenZonedActivity,
} from "@/lib/activity"
import { canMemberLeaveTrip, daysOwed, draftErrorMessage, draftToExpense, getTripDeleteStatus, memberCanRemove } from "@/lib/calc"
import {
  applyExpenseEditToTrip,
  applyPendingEdit,
  approveExpenseEditOnTrip,
  dismissEditRejectionOnTrip,
  rejectExpenseEditOnTrip,
  visibleEditRejection,
  withExpenseAudit,
} from "@/lib/expense-edit"
import { clearPendingExpenseIds, trackExpenseChanges } from "@/lib/expense-sync"
import { isValidGcash, sanitizeGcash } from "@/lib/gcash"
import { bindSeat, matchesGcashLast4, profileFromClaimedSeats, resetMemberLock, seatStatus } from "@/lib/claim"
import { hydrateState } from "@/lib/hydrate"
import { t, takenNicknameMessage } from "@/lib/i18n"
import { makeJoinCode } from "@/lib/join-code"
import { titleCaseName } from "@/lib/member-names"
import { baselineOf, isSeedTripId, mergeTrip, omitExpense, shouldClearDirty } from "@/lib/merge-trip"
import {
  applyUndoPayment,
  canMarkTransferSent,
  canNudgeTransfer,
  canRevertConfirmed,
  makeFakeNewsNudge,
} from "@/lib/payments"
import { hashPin, isPin, pinKey, pinsMatch } from "@/lib/pin"
import { seed } from "@/lib/seed"
import { importErrorMessage, importTrip as parseTrip } from "@/lib/snapshot"
import {
  broadcastEmergencyTakeover,
  claimSeatRemote,
  deleteRemoteTrip,
  ensureAnonymousSession,
  recoverSeatWithGcashRemote,
  resetSeatLockRemote,
  verifySeatPinRemote,
} from "@/lib/supabase"
import {
  applyNudgeResolution,
  ackEmergencyLog,
  appendEmergencyLog,
  DAY,
  hasCooldownNudge,
  LEGACY_STORAGE_KEY,
  NUDGE_COOLDOWN_MS,
  PERSONA_IDS,
  PREV_STORAGE_KEY,
  nudgeCooldownForTrip,
  sanitizeNudgeCooldown,
  resolvePairNudges,
  STORAGE_KEY,
  activeMembers,
  activeTrip,
  canReviewExpenseEdit,
  claimMember,
  collectUniqueNicknames,
  LANGS,
  emptyState,
  findTakenMember,
  isLang,
  isTreasurer,
  logActivity,
  memberName,
  memberOf,
  resolveViewerSeat,
  photoDraftFields,
  isAvatar,
  sanitizeProfile,
  syncProfileToClaimedMembers,
  uid,
  unackedCrownPass,
  viewerDisplacedFromTrip,
  viewerHasActiveClaimedSeat,
  viewerRemovedFromTrip,
  type AppState,
  type Expense,
  type ExpenseDraft,
  type Lang,
  type NudgeStatus,
  type Persona,
  type RoundTo,
  type Tab,
  type Trip,
} from "@/lib/types"

export type OnboardDraft = {
  name: string
  gcash: string
  avatar: string
  persona: Persona
  bankNote?: string
}

export type ActionResult = { ok: true; message: string; tripId?: string } | { ok: false; message: string }

function applyDraft(state: AppState, draft?: OnboardDraft): AppState {
  if (!draft) return state
  const persona: Persona = PERSONA_IDS.includes(draft.persona) ? draft.persona : state.persona
  return {
    ...state,
    profile: sanitizeProfile({
      ...state.profile,
      ...draft,
      bankNote: draft.bankNote ?? state.profile.bankNote,
    }),
    persona,
  }
}

function takenCodes(state: AppState) {
  return state.lakads.map((trip) => trip.joinCode)
}

function queueCloudFlush() {
  void import("@/lib/sync").then((mod) => {
    void mod.flushDirtyTrips()
  })
}

function newTripBase(
  name: string,
  members: Trip["members"],
  extras: Pick<Trip, "gcash" | "open" | "roundTo">,
  state: AppState
): Trip {
  return {
    id: uid("t"),
    joinCode: makeJoinCode(name, takenCodes(state)),
    name,
    treasurer: members[0].id,
    gcash: extras.gcash,
    open: extras.open,
    roundTo: extras.roundTo,
    members,
    expenses: [],
    payments: [],
    nudges: [],
  }
}

function markDirty(state: AppState, tripId: string): AppState {
  if (isSeedTripId(tripId) || state.dirtyIds.includes(tripId)) return state
  return { ...state, dirtyIds: [...state.dirtyIds, tripId] }
}

function applyPhoto<T extends Expense>(row: T, draft: ExpenseDraft): T {
  const fields = photoDraftFields(draft)
  const next = { ...row }
  delete next.photoUrl
  delete next.photoType
  delete next.photos
  delete next.photoThumbId
  if (!fields.photos?.length || !fields.photoUrl) return next
  return { ...next, ...fields }
}

function withAudit(expense: Expense, ts: number, by: string, auditNote: string, historyNote?: string) {
  return withExpenseAudit(expense, ts, by, auditNote, historyNote)
}

function editReviewMessage(trip: Trip, expense: Expense, lang: Lang) {
  const creator = memberName(trip, expense.addedBy)
  const treasurer = memberName(trip, trip.treasurer)
  if (expense.addedBy === trip.treasurer) {
    return t(lang, "editSubmitted").replace("{name}", treasurer)
  }
  return t(lang, "editSubmittedBoth").replace("{creator}", creator).replace("{treasurer}", treasurer)
}

function nowTs(state: AppState) {
  return Date.now() + state.offset * DAY
}

function withTrip(state: AppState, tripId: string, updater: (trip: Trip) => Trip | null) {
  const index = state.lakads.findIndex((trip) => trip.id === tripId)
  if (index < 0) return state
  const prevTrip = state.lakads[index]
  const nextTrip = updater(prevTrip)
  if (!nextTrip) {
    const lakads = state.lakads.filter((trip) => trip.id !== tripId)
    return withoutSyncBase(
      {
        ...state,
        lakads,
        activeId: lakads[0]?.id ?? null,
        tab: "home" as Tab,
        screenshotMode: false,
        dirtyIds: state.dirtyIds.filter((id) => id !== tripId),
        pendingExpenseIds: clearPendingExpenseIds(state.pendingExpenseIds, tripId),
      },
      tripId
    )
  }
  const lakads = state.lakads.slice()
  lakads[index] = nextTrip
  const pendingExpenseIds =
    !isSeedTripId(tripId) && nextTrip !== prevTrip
      ? trackExpenseChanges(state.pendingExpenseIds, tripId, prevTrip.expenses, nextTrip.expenses)
      : state.pendingExpenseIds
  queueCloudFlush()
  return markDirty({ ...state, lakads, pendingExpenseIds }, tripId)
}

function withoutSyncBase(state: AppState, tripId: string): AppState {
  if (!(tripId in state.syncBase)) return state
  const syncBase = { ...state.syncBase }
  delete syncBase[tripId]
  return { ...state, syncBase }
}

function dropTrip(state: AppState, tripId: string, extra?: Partial<AppState>): AppState {
  const next: AppState = {
    ...state,
    ...extra,
    lakads: state.lakads.filter((trip) => trip.id !== tripId),
    activeId: null,
    tab: "home",
    screenshotMode: false,
    dirtyIds: state.dirtyIds.filter((id) => id !== tripId),
    pendingExpenseIds: clearPendingExpenseIds(state.pendingExpenseIds, tripId),
  }
  return withoutSyncBase(next, tripId)
}

function ensureViewer(state: AppState, trip: Trip) {
  const as = resolveViewerSeat(state, trip)
  return as === state.as ? state : { ...state, as }
}

function upsertTrip(state: AppState, trip: Trip, as: string, extras?: Partial<AppState>): AppState {
  const index = state.lakads.findIndex((item) => item.id === trip.id)
  const lakads = state.lakads.slice()
  if (index >= 0) lakads[index] = trip
  else lakads.unshift(trip)
  const next = markDirty(
    ensureViewer(
      {
        ...state,
        ...extras,
        lakads,
        activeId: trip.id,
        as,
        tab: "gastos",
        screenshotMode: false,
        onboarded: true,
        showTestTools: false,
        hiddenTripIds: state.hiddenTripIds.filter((id) => id !== trip.id),
      },
      trip
    ),
    trip.id
  )
  queueCloudFlush()
  return next
}

function migrateStorage(): string | null {
  const current = localStorage.getItem(STORAGE_KEY)
  if (current) return current
  try {
    const v6 = localStorage.getItem(PREV_STORAGE_KEY)
    if (v6) return JSON.stringify({ state: { state: hydrateState(JSON.parse(v6), false) }, version: 0 })
    const v5 = localStorage.getItem(LEGACY_STORAGE_KEY)
    if (v5) return JSON.stringify({ state: { state: hydrateState(JSON.parse(v5), true) }, version: 0 })
  } catch {
    return null
  }
  return null
}

type BarkadaStore = {
  hydrated: boolean
  state: AppState
  setHydrated: (value: boolean) => void
  setAuthUid: (uidValue: string) => void
  applyRemoteTrip: (trip: Trip, clearDirty: boolean) => void
  applyPreparedTrip: (trip: Trip) => void
  setTab: (tab: Tab) => void
  goHome: () => void
  openTrip: (id: string, tab?: Tab) => void
  toggleLang: () => void
  setLang: (lang: Lang) => void
  setAs: (id: string) => ActionResult
  timeTravel: (days: number) => ActionResult
  createTrip: (name: string, you: string, others: string[], gcash: string) => ActionResult
  startLakad: (name: string, friends: string[], open: boolean, roundTo: RoundTo, draft: OnboardDraft) => ActionResult
  joinLakad: (code: string, memberId: string | "new", draft: OnboardDraft) => ActionResult
  saveProfile: (draft: OnboardDraft) => ActionResult
  restoreFromCloud: (trips: Trip[]) => ActionResult
  finishOnboarding: () => ActionResult
  setRecoveryPin: (pin: string) => Promise<ActionResult>
  setMockGoogleEmail: (email: string) => void
  rebindClaimedUids: (fromUid: string, toUid: string) => ActionResult
  signOutLocal: () => ActionResult
  claimSeat: (
    trip: Trip,
    memberId: string | "new",
    draft: { name?: string; gcash: string; pin?: string; avatar?: string }
  ) => Promise<ActionResult>
  resetSeatLock: (memberId: string) => Promise<ActionResult>
  loadDemo: (draft?: OnboardDraft) => ActionResult
  replayOnboarding: () => ActionResult
  deleteTrip: (tripId: string) => ActionResult
  hideTripFromHome: (tripId: string) => ActionResult
  forgetInaccessibleTrip: (tripId: string) => void
  setJoinCode: (tripId: string, joinCode: string) => void
  resetDemo: () => ActionResult
  addExpense: (draft: ExpenseDraft) => ActionResult
  editExpense: (id: string, draft: ExpenseDraft) => ActionResult
  approveExpense: (id: string) => ActionResult
  approveAllPending: () => ActionResult
  rejectExpense: (id: string, reason: string) => ActionResult
  approveEdit: (id: string) => ActionResult
  rejectEdit: (id: string) => ActionResult
  dismissEditRejection: (id: string) => ActionResult
  deleteExpense: (id: string) => ActionResult
  markPaid: (from: string, to: string, amount: number) => ActionResult
  confirmPayment: (id: string) => ActionResult
  undoPayment: (id: string) => ActionResult
  sendNudge: (debtorId: string, creditorId: string, amount: number, persona: Persona, message: string) => ActionResult
  resolveNudge: (id: string, status: Exclude<NudgeStatus, "unread">, tripId?: string) => ActionResult
  addMember: (name: string, gcash: string, lateComer?: boolean) => ActionResult
  approveSeatRequest: (requestId: string) => ActionResult
  editMember: (id: string, name: string, gcash: string) => ActionResult
  removeMember: (id: string) => ActionResult
  setGcash: (gcash: string) => ActionResult
  renameTrip: (name: string) => ActionResult
  setTripPhotos: (
    patch: { coverPhotoUrl?: string | null; wrappedPhotos?: string[]; photoThumbs?: Record<string, string> },
    tripId?: string
  ) => ActionResult
  setOpen: (open: boolean) => ActionResult
  setRoundTo: (roundTo: RoundTo) => ActionResult
  setNudgeCooldown: (ms: number) => ActionResult
  handoff: (id: string) => ActionResult
  ackCrownPass: () => ActionResult
  emergencyTakeover: (newMemberId: string, reason: string) => ActionResult
  setPersona: (persona: Persona) => void
  setScreenshotMode: (on: boolean) => void
  importCode: (code: string) => ActionResult
}

export const useBarkadaStore = create<BarkadaStore>()(
  persist(
    (set, get) => {
      const langOf = () => get().state.lang

      return {
        hydrated: false,
        state: emptyState(),
        setHydrated: (value) => set({ hydrated: value }),
        setAuthUid: (uidValue) =>
          set((store) => {
            if (store.state.authUid === uidValue) return store
            let state = { ...store.state, authUid: uidValue }
            const active = state.lakads.find((item) => item.id === state.activeId)
            if (active) state = ensureViewer(state, active)
            return { state }
          }),
        applyRemoteTrip: (trip, clearDirty) =>
          set((store) => {
            const localTrip = store.state.lakads.find((item) => item.id === trip.id)
            const lostAccess =
              !store.state.showTestTools &&
              (viewerRemovedFromTrip(trip, store.state.authUid) ||
                (!!localTrip && viewerDisplacedFromTrip(localTrip, trip, store.state.authUid)))
            if (lostAccess && localTrip) {
              const hiddenTripIds = store.state.hiddenTripIds.includes(trip.id)
                ? store.state.hiddenTripIds
                : [...store.state.hiddenTripIds, trip.id]
              const nextState = withoutSyncBase(
                {
                  ...store.state,
                  lakads: store.state.lakads.filter((item) => item.id !== trip.id),
                  hiddenTripIds,
                  dirtyIds: store.state.dirtyIds.filter((id) => id !== trip.id),
                  pendingExpenseIds: clearPendingExpenseIds(store.state.pendingExpenseIds, trip.id),
                  lastSyncedAt: Date.now(),
                  ...(store.state.activeId === trip.id
                    ? { activeId: null, tab: "home" as Tab, screenshotMode: false }
                    : {}),
                },
                trip.id
              )
              return { state: nextState }
            }
            const hidden = store.state.hiddenTripIds.includes(trip.id)
            const regainedSeat =
              hidden &&
              !store.state.showTestTools &&
              viewerHasActiveClaimedSeat(trip, store.state.authUid)
            if (hidden && !localTrip && !regainedSeat) {
              return store
            }
            if (lostAccess) {
              if (hidden) return store
              return { state: { ...store.state, hiddenTripIds: [...store.state.hiddenTripIds, trip.id] } }
            }
            const current = store.state.lakads.find((item) => item.id === trip.id)
            const dirty = store.state.dirtyIds.includes(trip.id)
            const base = store.state.syncBase[trip.id]
            const next = current ? mergeTrip(current, trip, dirty && !clearDirty, base ?? null) : trip
            const lakads = current
              ? store.state.lakads.map((item) => (item.id === trip.id ? next : item))
              : [next, ...store.state.lakads]
            const keepDirty = dirty && (!clearDirty || !shouldClearDirty(current, trip))
            let state: AppState = {
              ...store.state,
              lakads,
              ...(regainedSeat
                ? { hiddenTripIds: store.state.hiddenTripIds.filter((id) => id !== trip.id) }
                : {}),
              lastSyncedAt: Date.now(),
              syncBase: { ...store.state.syncBase, [trip.id]: baselineOf(trip) },
              dirtyIds: keepDirty
                ? store.state.dirtyIds
                : store.state.dirtyIds.filter((id) => id !== trip.id),
              pendingExpenseIds: clearDirty
                ? clearPendingExpenseIds(store.state.pendingExpenseIds, trip.id)
                : store.state.pendingExpenseIds,
            }
            if (state.activeId === trip.id) state = ensureViewer(state, next)
            return { state }
          }),
        applyPreparedTrip: (trip) =>
          set((store) => {
            const index = store.state.lakads.findIndex((item) => item.id === trip.id)
            if (index < 0) return store
            const lakads = store.state.lakads.slice()
            const previous = lakads[index]
            if (shouldClearDirty(previous, trip)) return store
            lakads[index] = trip
            let state: AppState = { ...store.state, lakads }
            if (state.activeId === trip.id) state = ensureViewer(state, trip)
            return { state }
          }),
        setTab: (tab) => {
          set((store) => ({ state: { ...store.state, tab, screenshotMode: false } }))
          if (typeof window !== "undefined") window.scrollTo(0, 0)
        },
        goHome: () =>
          set((store) => ({
            state: { ...store.state, tab: "home", activeId: null, screenshotMode: false },
          })),
        openTrip: (id, tab) =>
          set((store) => {
            const found = store.state.lakads.find((item) => item.id === id)
            if (!found) return store
            return {
              state: ensureViewer(
                {
                  ...store.state,
                  activeId: id,
                  tab: tab && tab !== "home" ? tab : "gastos",
                  screenshotMode: false,
                },
                found
              ),
            }
          }),
        toggleLang: () =>
          set((store) => {
            const index = LANGS.indexOf(store.state.lang)
            const lang = LANGS[(index < 0 ? 0 : index + 1) % LANGS.length]
            return { state: { ...store.state, lang } }
          }),
        setLang: (lang) =>
          set((store) => ({ state: { ...store.state, lang: isLang(lang) ? lang : store.state.lang } })),
        setAs: (id) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active || !active.members.some((member) => member.id === id)) {
            return { ok: false, message: t(state.lang, "onlyT") }
          }
          set({ state: { ...state, as: id } })
          return { ok: true, message: t(state.lang, "viewing") + " " + memberName(active, id) }
        },
        timeTravel: (days) => {
          const { state } = get()
          const offset = days ? state.offset + days : 0
          set({ state: { ...state, offset } })
          return { ok: true, message: days ? t(state.lang, "dayPlus") + offset : t(state.lang, "timeReset") }
        },
        createTrip: (name, you, others, gcash) => {
          const { state } = get()
          const tripName = name.trim().slice(0, 60)
          const youName = titleCaseName(you)
          if (!tripName) return { ok: false, message: t(state.lang, "needTripName") }
          if (!youName) return { ok: false, message: t(state.lang, "needYourName") }
          const number = sanitizeGcash(gcash)
          if (!isValidGcash(number)) return { ok: false, message: t(state.lang, "badGcash") }
          const parsed = collectUniqueNicknames(youName, others)
          if (!parsed.ok) {
            return { ok: false, message: takenNicknameMessage(state.lang, parsed.existing, parsed.vsYou) }
          }
          const names = [youName, ...parsed.extra].slice(0, 60)
          const members = names.map((memberName, index) => ({
            id: uid("m"),
            name: memberName,
            gcash: index === 0 ? number : "",
            claimedByUid: index === 0 ? state.authUid || null : null,
          }))
          const created = newTripBase(tripName, members, { gcash: number, open: true, roundTo: 0 }, state)
          set({
            state: upsertTrip(state, created, created.treasurer),
          })
          return { ok: true, message: t(state.lang, "game") + " " + tripName + " " + t(state.lang, "created"), tripId: created.id }
        },
        startLakad: (name, friends, open, roundTo, draft) => {
          const { state } = get()
          const tripName = name.trim().slice(0, 60)
          if (!tripName) return { ok: false, message: t(state.lang, "needTripName") }
          const you = titleCaseName(draft.name)
          if (!you) return { ok: false, message: t(state.lang, "needYourName") }
          if (!isValidGcash(draft.gcash)) return { ok: false, message: t(state.lang, "badGcash") }
          const parsed = collectUniqueNicknames(you, friends)
          if (!parsed.ok) {
            return { ok: false, message: takenNicknameMessage(state.lang, parsed.existing, parsed.vsYou) }
          }
          const extra = parsed.extra.slice(0, 59)
          const profile = sanitizeProfile(draft)
          const members = [
            { id: uid("m"), name: you, gcash: profile.gcash, claimedByUid: state.authUid || null },
            ...extra.map((memberName) => ({ id: uid("m"), name: memberName, gcash: "", claimedByUid: null })),
          ]
          const created = newTripBase(tripName, members, { gcash: profile.gcash, open, roundTo }, state)
          set({
            state: upsertTrip(applyDraft(state, draft), created, created.treasurer),
          })
          return { ok: true, message: t(state.lang, "game") + " " + tripName + " " + t(state.lang, "created"), tripId: created.id }
        },
        joinLakad: (code, memberId, draft) => {
          const { state } = get()
          try {
            const incoming = parseTrip(code)
            const profile = sanitizeProfile(draft)
            if (memberId === "new" && !profile.name) return { ok: false, message: t(state.lang, "needYourName") }
            if (memberId === "new" && activeMembers(incoming).length >= 60) return { ok: false, message: t(state.lang, "maxMembers") }
            const bound = bindSeat(incoming, memberId, profile, state.authUid, { name: profile.name, gcash: profile.gcash })
            const ts = nowTs(state)
            if (!bound.ok) {
              const fallback = claimMember(incoming, profile, memberId)
              set({
                state: upsertTrip(
                  applyDraft(state, { ...draft, gcash: fallback.profile.gcash }),
                  logSeatClaimed(fallback.trip, fallback.as, ts),
                  fallback.as
                ),
              })
              return { ok: true, message: t(state.lang, "imported") + ": " + fallback.trip.name, tripId: fallback.trip.id }
            }
            set({
              state: upsertTrip(
                applyDraft(state, {
                  ...draft,
                  gcash: bound.profile.gcash,
                  name: bound.profile.name,
                  avatar: draft.avatar,
                  persona: draft.persona,
                }),
                logSeatClaimed(bound.trip, bound.as, ts),
                bound.as
              ),
            })
            return { ok: true, message: t(state.lang, "imported") + ": " + bound.trip.name, tripId: bound.trip.id }
          } catch (error) {
            return { ok: false, message: importErrorMessage(error, state.lang) }
          }
        },
        saveProfile: (draft) => {
          const { state } = get()
          if (!isValidGcash(draft.gcash)) return { ok: false, message: t(state.lang, "badGcash") }
          const next = applyDraft(state, { ...draft, gcash: sanitizeGcash(draft.gcash) })
          const synced = syncProfileToClaimedMembers(next.lakads, next.profile, {
            authUid: next.authUid,
            as: next.as,
          })
          let merged = { ...next, lakads: synced.lakads }
          for (const id of synced.changedIds) merged = markDirty(merged, id)
          if (synced.changedIds.length) queueCloudFlush()
          set({ state: merged })
          return { ok: true, message: t(merged.lang, "profileSaved") }
        },
        restoreFromCloud: (trips) => {
          const { state } = get()
          let lakads = state.lakads.slice()
          const syncBase = { ...state.syncBase }
          let hiddenTripIds = state.hiddenTripIds.slice()
          for (const trip of trips) {
            if (!trip?.id || isSeedTripId(trip.id)) continue
            if (hiddenTripIds.includes(trip.id)) {
              if (state.showTestTools || !viewerHasActiveClaimedSeat(trip, state.authUid)) continue
              hiddenTripIds = hiddenTripIds.filter((id) => id !== trip.id)
            }
            if (!state.showTestTools && viewerRemovedFromTrip(trip, state.authUid)) {
              if (!hiddenTripIds.includes(trip.id)) hiddenTripIds.push(trip.id)
              continue
            }
            const index = lakads.findIndex((item) => item.id === trip.id)
            if (index >= 0) {
              const dirty = state.dirtyIds.includes(trip.id)
              lakads[index] = mergeTrip(lakads[index], trip, dirty, syncBase[trip.id] ?? null)
            } else {
              lakads.unshift(trip)
            }
            syncBase[trip.id] = baselineOf(trip)
          }
          const profile = profileFromClaimedSeats(lakads, state.authUid, state.profile)
          const hasName = !!profile.name.trim()
          let next: AppState = {
            ...state,
            lakads,
            syncBase,
            hiddenTripIds,
            profile,
            onboarded: hasName ? true : state.onboarded,
            showTestTools: trips.some((trip) => trip?.id && !isSeedTripId(trip.id))
              ? false
              : state.showTestTools,
            lastSyncedAt: Date.now(),
          }
          const active = next.lakads.find((item) => item.id === next.activeId)
          if (active) next = ensureViewer(next, active)
          set({ state: next })
          return { ok: true, message: t(state.lang, "imported") }
        },
        finishOnboarding: () => {
          const { state } = get()
          set({ state: { ...state, onboarded: true } })
          return { ok: true, message: t(state.lang, "saved") }
        },
        setRecoveryPin: async (pin) => {
          const { state } = get()
          const trimmed = pin.trim()
          if (!trimmed) {
            set({ state: { ...state, recoveryPinHash: "" } })
            return { ok: true, message: t(state.lang, "recoveryPinCleared") }
          }
          if (!isPin(trimmed)) return { ok: false, message: t(state.lang, "pinBad") }
          const hash = await hashPin(trimmed, "recovery:" + (state.authUid || "device"))
          set({ state: { ...get().state, recoveryPinHash: hash } })
          return { ok: true, message: t(get().state.lang, "recoveryPinSaved") }
        },
        setMockGoogleEmail: (email) =>
          set((store) => ({
            state: { ...store.state, mockGoogleEmail: email.trim().slice(0, 80) },
          })),
        rebindClaimedUids: (fromUid, toUid) => {
          const { state } = get()
          if (!fromUid || !toUid || fromUid === toUid) {
            if (toUid && state.authUid !== toUid) set({ state: { ...state, authUid: toUid } })
            return { ok: true, message: "" }
          }
          let next = { ...state, authUid: toUid }
          const dirty: string[] = []
          next = {
            ...next,
            lakads: next.lakads.map((trip) => {
              let changed = false
              const members = trip.members.map((member) => {
                if (member.claimedByUid !== fromUid) return member
                changed = true
                return { ...member, claimedByUid: toUid }
              })
              if (!changed) return trip
              dirty.push(trip.id)
              return { ...trip, members }
            }),
          }
          for (const id of dirty) next = markDirty(next, id)
          set({ state: next })
          if (dirty.length) queueCloudFlush()
          return { ok: true, message: "" }
        },
        signOutLocal: () => {
          const lang = langOf()
          set({ state: emptyState(lang) })
          return { ok: true, message: t(lang, "signOutDone") }
        },
        claimSeat: async (trip, memberId, draft) => {
          const { state } = get()
          const lang = state.lang
          // Make sure there is a Supabase session before touching the seat,
          // otherwise the RPC fails (or the claim looks locked to an empty uid)
          // and this device ends up local-only with a dirty trip that can never sync.
          const authUid = state.authUid || (await ensureAnonymousSession())
          const base = authUid && authUid !== state.authUid ? { ...state, authUid } : state
          const profile = {
            ...state.profile,
            name: draft.name?.trim() || state.profile.name,
            gcash: draft.gcash.trim() || state.profile.gcash,
            avatar: draft.avatar && isAvatar(draft.avatar) ? draft.avatar : state.profile.avatar,
          }
          const pin = draft.pin?.trim() || ""
          if (pin && !isPin(pin)) return { ok: false, message: t(lang, "pinBad") }

          let recoveredTrip: Trip | null = null
          if (memberId !== "new") {
            const member = trip.members.find((item) => item.id === memberId)
            if (!member) return { ok: false, message: t(lang, "obNeedClaim") }
            const status = seatStatus(member, authUid)
            if (status === "locked") {
              const localHash = base.pinHashes[pinKey(trip.id, memberId)]
              const localOk = pin && localHash ? await pinsMatch(pin, trip.id + ":" + memberId, localHash) : false
              const remoteOk = pin ? await verifySeatPinRemote(trip.id, memberId, pin) : false
              const last4Ok = pin ? matchesGcashLast4(member.gcash, pin) : false
              if (!localOk && !remoteOk && !last4Ok) {
                return { ok: false, message: t(lang, pin ? "pinWrong" : "seatLocked") }
              }
              if (!localOk && !remoteOk && last4Ok) {
                const recovered = await recoverSeatWithGcashRemote({
                  tripId: trip.id,
                  memberId,
                  pin,
                })
                if (!recovered.ok) {
                  return {
                    ok: false,
                    message: t(
                      lang,
                      recovered.reason === "offline"
                        ? "joinOffline"
                        : recovered.reason === "auth"
                          ? "joinLookupFail"
                          : "pinWrong"
                    ),
                  }
                }
                recoveredTrip = recovered.trip
              } else {
                trip = {
                  ...trip,
                  members: trip.members.map((item) =>
                    item.id === memberId ? { ...item, claimedByUid: null } : item
                  ),
                }
              }
            }
          }

          const priorIds = new Set(trip.members.map((member) => member.id))
          const remote = recoveredTrip
            ? { ok: true as const, reason: "", trip: recoveredTrip }
            : await claimSeatRemote({
                tripId: trip.id,
                memberId,
                name: profile.name,
                gcash: profile.gcash,
                pin,
              })
          if (!remote.ok) {
            if (remote.reason === "locked") return { ok: false, message: t(lang, "seatLocked") }
            if (remote.reason === "closed") return { ok: false, message: t(lang, "addSelfClosed") }
            if (remote.reason === "max") return { ok: false, message: t(lang, "maxMembers") }
            if (remote.reason === "missing") return { ok: false, message: t(lang, "joinMissing") }
            if (remote.reason === "missing-seat") return { ok: false, message: t(lang, "obNeedClaim") }
          }
          if (remote.ok && remote.trip) {
            trip = remote.trip
          }

          const bound = bindSeat(trip, memberId, profile, authUid, {
            name: profile.name,
            gcash: profile.gcash,
          })
          if (!bound.ok) {
            if (bound.reason === "missing-name") return { ok: false, message: t(lang, "needYourName") }
            if (bound.reason === "max") return { ok: false, message: t(lang, "maxMembers") }
            if (bound.reason === "locked") return { ok: false, message: t(lang, trip.open ? "seatLocked" : "addSelfClosed") }
            return { ok: false, message: t(lang, "obNeedClaim") }
          }
          const nextTrip = priorIds.has(bound.as)
            ? bound.trip
            : {
                ...bound.trip,
                members: bound.trip.members.map((member) =>
                  member.id === bound.as && !member.joinedAt ? { ...member, joinedAt: Date.now() } : member
                ),
              }

          let pinHashes = base.pinHashes
          if (pin) {
            const key = pinKey(bound.trip.id, bound.as)
            const hashed = await hashPin(pin, bound.trip.id + ":" + bound.as)
            pinHashes = { ...pinHashes, [key]: hashed }
          }

          set({
            state: {
              ...upsertTrip(base, logSeatClaimed(nextTrip, bound.as, nowTs(base)), bound.as, {
                profile: bound.profile,
                pinHashes,
                authUid,
              }),
            },
          })
          return { ok: true, message: t(lang, "seatClaimed") + " " + memberName(bound.trip, bound.as), tripId: bound.trip.id }
        },
        resetSeatLock: async (memberId) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active || !isTreasurer(state, active)) return { ok: false, message: t(state.lang, "onlyT") }
          if (!active.members.some((member) => member.id === memberId)) {
            return { ok: false, message: t(state.lang, "onlyT") }
          }
          const reset = await resetSeatLockRemote(active.id, memberId)
          if (!reset) return { ok: false, message: t(state.lang, "lockResetFailed") }
          const key = pinKey(active.id, memberId)
          const { [key]: _, ...pinHashes } = state.pinHashes
          const actor = memberOf(active, state.as)
          const targetName = memberName(active, memberId)
          const entry = {
            id: uid("em"),
            action: "lock_reset" as const,
            actorMemberId: actor.id,
            actorName: actor.name,
            details: "Reset device lock for " + targetName,
            ts: nowTs(state),
            memberId,
          }
          set({
            state: {
              ...withTrip(state, active.id, (trip) =>
                logActivity(appendEmergencyLog(resetMemberLock(trip, memberId), entry), emergencyActivity(entry))
              ),
              pinHashes,
            },
          })
          return { ok: true, message: t(state.lang, "lockReset") + " " + targetName }
        },
        loadDemo: (draft) => {
          const { state } = get()
          const demo = seed(Date.now())
          set({
            state: {
              ...applyDraft(
                {
                  ...demo,
                  lang: state.lang,
                  profile: state.profile.name ? state.profile : demo.profile,
                  persona: state.persona,
                  authUid: state.authUid,
                },
                draft
              ),
              onboarded: true,
              showTestTools: true,
              dirtyIds: [],
              syncBase: {},
              pendingExpenseIds: {},
            },
          })
          return { ok: true, message: t(state.lang, "obExplore") }
        },
        replayOnboarding: () => {
          const lang = langOf()
          set({ state: emptyState(lang) })
          return { ok: true, message: t(lang, "replayDone") }
        },
        deleteTrip: (tripId) => {
          const { state } = get()
          const trip = state.lakads.find((item) => item.id === tripId)
          if (!trip || !isTreasurer(state, trip)) return { ok: false, message: t(state.lang, "onlyT") }
          if (!getTripDeleteStatus(trip).canDelete) return { ok: false, message: t(state.lang, "delTripLockedToast") }
          set({ state: dropTrip(state, trip.id) })
          if (!isSeedTripId(trip.id)) void deleteRemoteTrip(trip.id)
          return { ok: true, message: t(state.lang, "deletedTrip").replace("{name}", trip.name) }
        },
        hideTripFromHome: (tripId) => {
          const { state } = get()
          const trip = state.lakads.find((item) => item.id === tripId)
          if (!trip || isTreasurer(state, trip)) return { ok: false, message: t(state.lang, "hideTripOnlyMember") }
          if (!canMemberLeaveTrip(trip, state.as).canLeave) return { ok: false, message: t(state.lang, "hideTripBlocked") }
          const hiddenTripIds = state.hiddenTripIds.includes(trip.id)
            ? state.hiddenTripIds
            : [...state.hiddenTripIds, trip.id]
          set({ state: dropTrip(state, trip.id, { hiddenTripIds }) })
          return { ok: true, message: t(state.lang, "hidTrip").replace("{name}", trip.name) }
        },
        forgetInaccessibleTrip: (tripId) => {
          const { state } = get()
          if (isSeedTripId(tripId) || !state.lakads.some((item) => item.id === tripId)) return
          const hiddenTripIds = state.hiddenTripIds.includes(tripId)
            ? state.hiddenTripIds
            : [...state.hiddenTripIds, tripId]
          set({ state: dropTrip(state, tripId, { hiddenTripIds }) })
        },
        setJoinCode: (tripId, joinCode) =>
          set((store) => {
            const trip = store.state.lakads.find((item) => item.id === tripId)
            if (!trip || trip.joinCode === joinCode) return store
            return {
              state: {
                ...store.state,
                lakads: store.state.lakads.map((item) =>
                  item.id === tripId ? { ...item, joinCode } : item
                ),
              },
            }
          }),
        resetDemo: () => {
          const { state } = get()
          const demo = seed(Date.now())
          set({
            state: {
              ...demo,
              lang: state.lang,
              profile: state.profile.name ? state.profile : demo.profile,
              persona: state.persona,
              authUid: state.authUid,
              onboarded: true,
              showTestTools: true,
              dirtyIds: [],
              syncBase: {},
              pendingExpenseIds: {},
            },
          })
          return { ok: true, message: t(state.lang, "reset") }
        },
        addExpense: (draft) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active || !active.members.length) return { ok: false, message: t(state.lang, "needPeople") }
          const parsed = draftToExpense(active, draft)
          if (parsed.errs.length) return { ok: false, message: draftErrorMessage(parsed.errs, state.lang) }
          if (!active.members.some((member) => member.id === parsed.e.payer)) {
            return { ok: false, message: t(state.lang, "whoPaid") }
          }
          const auto = active.open || isTreasurer(state, active)
          const ts = nowTs(state)
          const expense = applyPhoto(
            {
              ...parsed.e,
              id: uid("e"),
              addedBy: state.as,
              status: (active.open || state.as === active.treasurer ? "approved" : "pending") as "approved" | "pending",
              ts,
              at: ts,
            },
            draft
          )
          set({
            state: withTrip(state, active.id, (item) =>
              logActivity(
                {
                  ...item,
                  expenses: [...item.expenses, expense],
                },
                expenseAddedActivity(expense, memberName(item, state.as), state.as)
              )
            ),
          })
          return auto
            ? { ok: true, message: t(state.lang, "addedOk") }
            : { ok: true, message: t(state.lang, "addedPend") + " " + memberName(active, active.treasurer) }
        },
        editExpense: (id, draft) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active) return { ok: false, message: t(state.lang, "onlyT") }
          const existing = active.expenses.find((expense) => expense.id === id)
          if (!existing) return { ok: false, message: t(state.lang, "cannotEdit") }
          if (existing.status === "approved" && existing.pendingEdit) {
            return { ok: false, message: t(state.lang, "editBusy") }
          }
          const parsed = draftToExpense(active, draft, existing)
          if (parsed.errs.length) return { ok: false, message: draftErrorMessage(parsed.errs, state.lang) }
          const ts = nowTs(state)
          const typed = (draft.note || "").trim()
          const preview = applyExpenseEditToTrip(active, state.as, id, parsed.e, ts, typed)
          if (!preview.ok) {
            return {
              ok: false,
              message: t(state.lang, preview.reason === "conflict" ? "editBusy" : "cannotEdit"),
            }
          }
          set({
            state: withTrip(state, active.id, (item) => {
              const applied = applyExpenseEditToTrip(item, state.as, id, parsed.e, ts, typed)
              if (!applied.ok) return item
              if (applied.kind === "proposal") return applied.trip
              return {
                ...applied.trip,
                expenses: applied.trip.expenses.map((expense) =>
                  expense.id === id ? applyPhoto(expense, draft) : expense
                ),
              }
            }),
          })
          if (preview.kind === "direct") return { ok: true, message: t(state.lang, "updatedOk") }
          if (preview.kind === "proposal") {
            return { ok: true, message: editReviewMessage(active, existing, state.lang) }
          }
          return { ok: true, message: t(state.lang, "resubmitted") }
        },
        approveExpense: (id) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active || !isTreasurer(state, active)) return { ok: false, message: t(state.lang, "onlyT") }
          const existing = active.expenses.find((expense) => expense.id === id)
          if (!existing || existing.status !== "pending") return { ok: false, message: t(state.lang, "onlyT") }
          const ts = nowTs(state)
          set({
            state: withTrip(state, active.id, (trip) =>
              logActivity(
                {
                  ...trip,
                  expenses: trip.expenses.map((expense) =>
                    expense.id === id && expense.status === "pending"
                      ? {
                          ...expense,
                          status: "approved" as const,
                          rejectionReason: undefined,
                          pendingEdit: null,
                          ts,
                        }
                      : expense
                  ),
                },
                expenseApprovedActivity(existing, memberName(trip, state.as), state.as, ts)
              )
            ),
          })
          return { ok: true, message: t(state.lang, "approved") }
        },
        approveAllPending: () => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active || !isTreasurer(state, active)) return { ok: false, message: t(state.lang, "onlyT") }
          const count = active.expenses.filter((expense) => expense.status === "pending").length
          if (!count) return { ok: false, message: t(state.lang, "onlyT") }
          const ts = nowTs(state)
          set({
            state: withTrip(state, active.id, (trip) => {
              const actor = memberName(trip, state.as)
              let next = {
                ...trip,
                expenses: trip.expenses.map((expense) =>
                  expense.status === "pending"
                    ? {
                        ...expense,
                        status: "approved" as const,
                        rejectionReason: undefined,
                        pendingEdit: null,
                        ts,
                      }
                    : expense
                ),
              }
              for (const expense of trip.expenses) {
                if (expense.status === "pending") {
                  next = logActivity(next, expenseApprovedActivity(expense, actor, state.as, ts))
                }
              }
              return next
            }),
          })
          return { ok: true, message: t(state.lang, "approved") }
        },
        rejectExpense: (id, reason) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active || !isTreasurer(state, active)) return { ok: false, message: t(state.lang, "onlyT") }
          const reasonText = reason.trim().slice(0, 80)
          const existing = active.expenses.find((expense) => expense.id === id)
          if (!reasonText || !existing || existing.status !== "pending") {
            return { ok: false, message: t(state.lang, "onlyT") }
          }
          const ts = nowTs(state)
          set({
            state: withTrip(state, active.id, (trip) =>
              logActivity(
                {
                  ...trip,
                  expenses: trip.expenses.map((expense) => {
                    if (expense.id !== id || expense.status !== "pending") return expense
                    return {
                      ...expense,
                      status: "rejected" as const,
                      rejectionReason: reasonText,
                      pendingEdit: null,
                      ...withAudit(expense, ts, state.as, `Returned: ${reasonText}`),
                    }
                  }),
                },
                expenseRejectedActivity(existing, memberName(trip, state.as), state.as, reasonText, ts)
              )
            ),
          })
          return { ok: true, message: t(state.lang, "returnedToast") }
        },
        approveEdit: (id) => {
          const { state } = get()
          const active = activeTrip(state)
          const existing = active?.expenses.find((expense) => expense.id === id)
          if (!active || !existing?.pendingEdit) return { ok: false, message: t(state.lang, "onlyReviewEdit") }
          if (!canReviewExpenseEdit(state, active, existing)) {
            return { ok: false, message: t(state.lang, "onlyReviewEdit") }
          }
          const ts = nowTs(state)
          set({
            state: withTrip(state, active.id, (trip) => {
              const applied = approveExpenseEditOnTrip(trip, state.as, id, ts)
              return applied.ok ? applied.trip : trip
            }),
          })
          return { ok: true, message: t(state.lang, "editApprovedToast") }
        },
        rejectEdit: (id) => {
          const { state } = get()
          const active = activeTrip(state)
          const existing = active?.expenses.find((expense) => expense.id === id)
          if (!active || !existing?.pendingEdit) return { ok: false, message: t(state.lang, "onlyReviewEdit") }
          if (!canReviewExpenseEdit(state, active, existing)) {
            return { ok: false, message: t(state.lang, "onlyReviewEdit") }
          }
          const ts = nowTs(state)
          set({
            state: withTrip(state, active.id, (trip) => {
              const applied = rejectExpenseEditOnTrip(trip, state.as, id, ts)
              return applied.ok ? applied.trip : trip
            }),
          })
          return { ok: true, message: t(state.lang, "editKeptToast") }
        },
        dismissEditRejection: (id) => {
          const { state } = get()
          const active = activeTrip(state)
          const existing = active?.expenses.find((expense) => expense.id === id)
          if (!active || !existing || !visibleEditRejection(existing, state.as)) {
            return { ok: false, message: t(state.lang, "onlyT") }
          }
          set({
            state: withTrip(state, active.id, (trip) => {
              const applied = dismissEditRejectionOnTrip(trip, state.as, id, nowTs(state))
              return applied.ok ? applied.trip : trip
            }),
          })
          return { ok: true, message: t(state.lang, "ok") }
        },
        deleteExpense: (id) => {
          const { state } = get()
          const active = activeTrip(state)
          const expense = active?.expenses.find((item) => item.id === id)
          const ownPending = !!(expense && expense.addedBy === state.as && expense.status === "pending")
          const ownRejected = !!(expense && expense.addedBy === state.as && expense.status === "rejected")
          if (!active || (!isTreasurer(state, active) && !ownPending && !ownRejected)) {
            return { ok: false, message: t(state.lang, "onlyT") }
          }
          const ts = nowTs(state)
          set({
            state: withTrip(state, active.id, (trip) => {
              const gone = trip.expenses.find((item) => item.id === id)
              const next = gone
                ? logActivity(trip, expenseDeletedActivity(gone, memberName(trip, state.as), state.as, ts))
                : trip
              return omitExpense(next, id)
            }),
          })
          return { ok: true, message: t(state.lang, ownPending ? "withdrawn" : "deleted") }
        },
        markPaid: (from, to, amount) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active) return { ok: false, message: t(state.lang, "onlyT") }
          if (!canMarkTransferSent(state.as, active.treasurer, from, to)) {
            return { ok: false, message: t(state.lang, "onlyT") }
          }
          if (active.payments.some((payment) => payment.status === "sent" && payment.from === from && payment.to === to)) {
            return { ok: false, message: t(state.lang, "onlyT") }
          }
          const stamp = nowTs(state)
          const payment = {
            id: uid("p"),
            from,
            to,
            amount,
            status: "sent" as const,
            ts: stamp,
            daysLate: daysOwed(active, from, stamp),
          }
          set({
            state: withTrip(state, active.id, (trip) =>
              logActivity(
                {
                  ...trip,
                  payments: [
                    ...trip.payments,
                    { ...payment, daysLate: daysOwed(trip, from, stamp) },
                  ],
                  nudges: resolvePairNudges(trip.nudges, from, to, trip.treasurer),
                },
                paymentSentActivity(trip, payment)
              )
            ),
          })
          return { ok: true, message: t(state.lang, "markedSent") + " " + memberName(active, to) }
        },
        confirmPayment: (id) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active) return { ok: false, message: t(state.lang, "onlyT") }
          const payment = active.payments.find((item) => item.id === id)
          if (!payment || payment.status !== "sent") return { ok: false, message: t(state.lang, "onlyT") }
          if (state.as !== payment.to && !isTreasurer(state, active)) return { ok: false, message: t(state.lang, "onlyT") }
          const ts = nowTs(state)
          const confirmed = { ...payment, status: "confirmed" as const, ts }
          set({
            state: withTrip(state, active.id, (trip) =>
              logActivity(
                {
                  ...trip,
                  payments: trip.payments.map((item) => (item.id === id ? confirmed : item)),
                  nudges: resolvePairNudges(trip.nudges, payment.from, payment.to, trip.treasurer),
                },
                paymentConfirmedActivity(trip, confirmed, state.as)
              )
            ),
          })
          return { ok: true, message: t(state.lang, "confirmedToast") + " " + memberName(active, payment.from) }
        },
        sendNudge: (debtorId, creditorId, amount, persona, message) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active) return { ok: false, message: t(state.lang, "onlyT") }
          if (!canNudgeTransfer(state.as, active.treasurer, debtorId, creditorId)) {
            return { ok: false, message: t(state.lang, "onlyT") }
          }
          if (
            !active.members.some((member) => member.id === debtorId) ||
            !active.members.some((member) => member.id === creditorId) ||
            debtorId === creditorId
          ) {
            return { ok: false, message: t(state.lang, "onlyT") }
          }
          const now = Date.now() + state.offset * DAY
          if (
            hasCooldownNudge(
              active.nudges,
              debtorId,
              creditorId,
              active.treasurer,
              now,
              nudgeCooldownForTrip(active)
            )
          ) {
            return { ok: false, message: t(state.lang, "nudgedPending") }
          }
          if (active.payments.some((payment) => payment.status === "sent" && payment.from === debtorId && payment.to === creditorId)) {
            return { ok: false, message: t(state.lang, "nudgedPending") }
          }
          const tone: Persona = PERSONA_IDS.includes(persona) ? persona : state.persona
          set({
            state: withTrip(state, active.id, (trip) => ({
              ...trip,
              nudges: [
                ...(trip.nudges || []),
                {
                  id: uid("n"),
                  from: state.as,
                  to: debtorId,
                  amount,
                  persona: tone,
                  message: message.trim().slice(0, 800),
                  ts: now,
                  read: false,
                  status: "unread" as const,
                },
              ],
            })),
          })
          return { ok: true, message: t(state.lang, "nudgeSent").replace("{name}", memberName(active, debtorId)) }
        },
        resolveNudge: (id, status, tripId) => {
          const { state } = get()
          const active = tripId
            ? (state.lakads.find((item) => item.id === tripId) ?? null)
            : activeTrip(state)
          const nudge = active?.nudges?.find((item) => item.id === id)
          if (!active || !nudge) return { ok: false, message: t(state.lang, "onlyT") }
          const viewer = tripId ? resolveViewerSeat(state, active) : state.as
          if (viewer !== nudge.to && !isTreasurer({ as: viewer }, active)) {
            return { ok: false, message: t(state.lang, "onlyT") }
          }
          set({
            state: withTrip(state, active.id, (trip) => {
              const next = {
                ...trip,
                nudges: (trip.nudges || []).map((item) => (item.id === id ? applyNudgeResolution(item, status) : item)),
              }
              return status === "seen_zoned"
                ? logActivity(next, seenZonedActivity(trip, { ...nudge, ts: nowTs(state) }))
                : next
            }),
          })
          return { ok: true, message: t(state.lang, status === "seen_zoned" ? "seenZoneToast" : "nudgeReadToast") }
        },
        undoPayment: (id) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active) return { ok: false, message: t(state.lang, "cannotUndoPay") }
          const payment = active.payments.find((item) => item.id === id)
          if (!payment) return { ok: false, message: t(state.lang, "cannotUndoPay") }
          const now = Date.now() + state.offset * DAY
          const fakeNews = canRevertConfirmed(state.as, active, payment)
            ? makeFakeNewsNudge(active, payment, state.as, state.persona, "tl", now)
            : undefined
          const result = applyUndoPayment(active, payment, state.as, now, fakeNews)
          if (!result.ok) return { ok: false, message: t(state.lang, "cannotUndoPay") }
          set({
            state: withTrip(state, active.id, () => result.trip),
          })
          return {
            ok: true,
            message:
              result.kind === "revert"
                ? t(state.lang, "revertToast").replace("{name}", memberName(active, payment.from))
                : t(state.lang, "undoToast"),
          }
        },
        addMember: (name, gcash, lateComer = false) => {
          const { state } = get()
          const trimmed = titleCaseName(name)
          if (!trimmed) return { ok: false, message: t(state.lang, "needMemberName") }
          const number = sanitizeGcash(gcash)
          if (!isValidGcash(number)) return { ok: false, message: t(state.lang, "badGcash") }
          const active = activeTrip(state)
          if (!active || !isTreasurer(state, active)) return { ok: false, message: t(state.lang, "onlyT") }
          if (activeMembers(active).length >= 60) return { ok: false, message: t(state.lang, "maxMembers") }
          const taken = findTakenMember(activeMembers(active), trimmed)
          if (taken) {
            return {
              ok: false,
              message: takenNicknameMessage(state.lang, taken.name, taken.id === active.treasurer),
            }
          }
          const memberId = uid("m")
          const ts = nowTs(state)
          set({
            state: withTrip(state, active.id, (trip) => {
              const rostered = {
                ...trip,
                members: [
                  ...trip.members,
                  {
                    id: memberId,
                    name: trimmed,
                    gcash: number,
                    claimedByUid: null,
                    ...(lateComer && trip.expenses.length > 0 ? { joinedAt: ts } : {}),
                  },
                ],
              }
              return logActivity(
                rostered,
                membersAddedActivity(memberName(trip, state.as), state.as, [trimmed], memberId, ts)
              )
            }),
          })
          return { ok: true, message: t(state.lang, "addedToBarkada").replace("{name}", trimmed) }
        },
        approveSeatRequest: (requestId) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active || !isTreasurer(state, active)) return { ok: false, message: t(state.lang, "onlyT") }
          const request = (active.seatRequests || []).find(
            (row) => row.id === requestId && row.status === "pending"
          )
          if (!request) return { ok: false, message: t(state.lang, "seatRequestMissing") }
          if (activeMembers(active).length >= 60) return { ok: false, message: t(state.lang, "maxMembers") }
          if (activeMembers(active).some((member) => member.claimedByUid === request.requesterUid)) {
            return { ok: false, message: t(state.lang, "seatRequestAlreadyMember") }
          }
          const trimmed = titleCaseName(request.name)
          if (!trimmed) return { ok: false, message: t(state.lang, "needMemberName") }
          const taken = findTakenMember(activeMembers(active), trimmed)
          if (taken) {
            return {
              ok: false,
              message: takenNicknameMessage(state.lang, taken.name, taken.id === active.treasurer),
            }
          }
          const number = sanitizeGcash(request.gcash)
          const memberId = uid("m")
          const ts = nowTs(state)
          set({
            state: withTrip(state, active.id, (trip) => {
              const rostered = {
                ...trip,
                members: [
                  ...trip.members,
                  {
                    id: memberId,
                    name: trimmed,
                    gcash: number,
                    claimedByUid: request.requesterUid,
                    ...(trip.expenses.length > 0 ? { joinedAt: ts } : {}),
                  },
                ],
                seatRequests: (trip.seatRequests || []).map((row) =>
                  row.id === request.id ||
                  (row.status === "pending" && row.requesterUid === request.requesterUid)
                    ? { ...row, status: "approved" as const }
                    : row
                ),
              }
              return logActivity(
                rostered,
                membersAddedActivity(memberName(trip, state.as), state.as, [trimmed], memberId, ts)
              )
            }),
          })
          return { ok: true, message: t(state.lang, "seatCreated").replace("{name}", trimmed) }
        },
        editMember: (id, name, gcash) => {
          const { state } = get()
          const trimmed = titleCaseName(name)
          if (!trimmed) return { ok: false, message: t(state.lang, "needMemberName") }
          const number = sanitizeGcash(gcash)
          if (!isValidGcash(number)) return { ok: false, message: t(state.lang, "badGcash") }
          const active = activeTrip(state)
          if (!active) return { ok: false, message: t(state.lang, "onlyT") }
          if (!isTreasurer(state, active) && state.as !== id) return { ok: false, message: t(state.lang, "onlyT") }
          if (!activeMembers(active).some((member) => member.id === id)) return { ok: false, message: t(state.lang, "onlyT") }
          const taken = findTakenMember(activeMembers(active), trimmed, id)
          if (taken) {
            return {
              ok: false,
              message: takenNicknameMessage(state.lang, taken.name, taken.id === active.treasurer),
            }
          }
          const previous = memberOf(active, id)
          const ts = nowTs(state)
          set({
            state: withTrip(state, active.id, (trip) => {
              const next = {
                ...trip,
                members: trip.members.map((member) =>
                  member.id === id ? { ...member, name: trimmed, gcash: number } : member
                ),
              }
              if (previous.name === trimmed) return next
              return logActivity(
                next,
                memberRenamedActivity(memberName(trip, state.as), state.as, previous.name, trimmed, id, ts)
              )
            }),
          })
          return { ok: true, message: t(state.lang, "saved") }
        },
        removeMember: (id) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active || !isTreasurer(state, active)) return { ok: false, message: t(state.lang, "onlyT") }
          if (!memberCanRemove(active, id)) return { ok: false, message: t(state.lang, "cannotRemove") }
          const name = memberOf(active, id).name
          const key = pinKey(active.id, id)
          const { [key]: _, ...pinHashes } = state.pinHashes
          const ts = nowTs(state)
          set({
            state: {
              ...withTrip(state, active.id, (trip) =>
                logActivity(
                  {
                    ...trip,
                    members: trip.members.map((member) =>
                      member.id === id ? { ...member, leftAt: ts } : member
                    ),
                  },
                  memberRemovedActivity(memberName(trip, state.as), state.as, name, id, ts)
                )
              ),
              pinHashes,
              as: state.as === id ? active.treasurer : state.as,
            },
          })
          return { ok: true, message: t(state.lang, "removedMember").replace("{name}", name) }
        },
        setGcash: (gcash) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active || !isTreasurer(state, active)) return { ok: false, message: t(state.lang, "onlyT") }
          const number = sanitizeGcash(gcash)
          if (!isValidGcash(number)) return { ok: false, message: t(state.lang, "badGcash") }
          set({ state: withTrip(state, active.id, (trip) => ({ ...trip, gcash: number })) })
          return { ok: true, message: t(state.lang, "tripGcashSaved") }
        },
        renameTrip: (name) => {
          const { state } = get()
          const trimmed = name.trim().slice(0, 80)
          if (!trimmed) return { ok: false, message: t(state.lang, "needTripName") }
          const active = activeTrip(state)
          if (!active) return { ok: false, message: t(state.lang, "needTripName") }
          set({ state: withTrip(state, active.id, (trip) => ({ ...trip, name: trimmed })) })
          return { ok: true, message: t(state.lang, "saved") }
        },
        setTripPhotos: (patch, tripId) => {
          const { state } = get()
          const id = tripId ?? activeTrip(state)?.id
          if (!id || !state.lakads.some((item) => item.id === id)) {
            return { ok: false, message: t(state.lang, "needPeople") }
          }
          set({
            state: withTrip(state, id, (trip) => {
              const wrapped = (patch.wrappedPhotos ?? trip.wrappedPhotos ?? []).filter(Boolean).slice(0, 4)
              const cover =
                patch.coverPhotoUrl !== undefined ? patch.coverPhotoUrl : trip.coverPhotoUrl || wrapped[0] || null
              const photoThumbs = { ...(trip.photoThumbs || {}), ...(patch.photoThumbs || {}) }
              return {
                ...trip,
                ...(cover ? { coverPhotoUrl: cover } : { coverPhotoUrl: undefined }),
                ...(wrapped.length ? { wrappedPhotos: wrapped } : { wrappedPhotos: undefined }),
                ...(Object.keys(photoThumbs).length ? { photoThumbs } : {}),
              }
            }),
          })
          return { ok: true, message: t(state.lang, "saved") }
        },
        setOpen: (open) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active || !isTreasurer(state, active)) return { ok: false, message: t(state.lang, "onlyT") }
          const ts = nowTs(state)
          set({
            state: withTrip(state, active.id, (trip) =>
              logActivity(
                {
                  ...trip,
                  open,
                  expenses: open
                    ? trip.expenses.map((expense) => {
                        if (expense.status === "rejected") return expense
                        if (expense.pendingEdit) {
                          return {
                            ...applyPendingEdit(expense),
                            status: "approved" as const,
                            ...withAudit(expense, ts, state.as, "Edit applied when trip opened"),
                          }
                        }
                        if (expense.status === "pending") {
                          return {
                            ...expense,
                            status: "approved" as const,
                            rejectionReason: undefined,
                            pendingEdit: null,
                            ts,
                          }
                        }
                        return expense
                      })
                    : trip.expenses,
                },
                openModeActivity(memberName(trip, state.as), state.as, open, ts)
              )
            ),
          })
          return { ok: true, message: open ? t(state.lang, "openOnToast") : t(state.lang, "openOffToast") }
        },
        setRoundTo: (roundTo) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active || !isTreasurer(state, active)) return { ok: false, message: t(state.lang, "onlyT") }
          const ts = nowTs(state)
          set({
            state: withTrip(state, active.id, (trip) =>
              logActivity( { ...trip, roundTo }, roundToActivity(memberName(trip, state.as), state.as, roundTo, ts))
            ),
          })
          return { ok: true, message: t(state.lang, "saved") }
        },
        setNudgeCooldown: (ms) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active || !isTreasurer(state, active)) return { ok: false, message: t(state.lang, "onlyT") }
          const cooldown = sanitizeNudgeCooldown(ms)
          set({
            state: withTrip(state, active.id, (trip) => {
              const next = { ...trip }
              if (cooldown === NUDGE_COOLDOWN_MS) delete next.nudgeCooldownMs
              else next.nudgeCooldownMs = cooldown
              return next
            }),
          })
          return { ok: true, message: t(state.lang, "saved") }
        },
        handoff: (id) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active || !isTreasurer(state, active)) return { ok: false, message: t(state.lang, "onlyT") }
          if (!active.members.some((member) => member.id === id)) return { ok: false, message: t(state.lang, "onlyT") }
          const outgoing = memberOf(active, active.treasurer)
          const incoming = memberOf(active, id)
          const entry = {
            id: uid("em"),
            action: "crown_passed" as const,
            actorMemberId: outgoing.id,
            actorName: outgoing.name,
            details: "Passed crown to " + incoming.name,
            ts: nowTs(state),
            treasurerId: id,
          }
          set({
            state: withTrip(state, active.id, (trip) =>
              logActivity(appendEmergencyLog({ ...trip, treasurer: id }, entry), emergencyActivity(entry))
            ),
          })
          return { ok: true, message: t(state.lang, "crownPassToast").replace("{name}", incoming.name) }
        },
        ackCrownPass: () => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active) return { ok: false, message: t(state.lang, "onlyT") }
          const entry = unackedCrownPass(active, state.as)
          if (!entry) return { ok: true, message: "" }
          set({ state: withTrip(state, active.id, (trip) => ackEmergencyLog(trip, entry.id)) })
          return { ok: true, message: "" }
        },
        emergencyTakeover: (newMemberId, reason) => {
          const { state } = get()
          const active = activeTrip(state)
          if (!active) return { ok: false, message: t(state.lang, "onlyT") }
          if (!active.members.some((member) => member.id === state.as)) {
            return { ok: false, message: t(state.lang, "emergencyTakeoverNeedMember") }
          }
          if (state.as === active.treasurer) return { ok: false, message: t(state.lang, "emergencyTakeoverSelf") }
          if (!newMemberId || !active.members.some((member) => member.id === newMemberId)) {
            return { ok: false, message: t(state.lang, "emergencyTakeoverNeedMember") }
          }
          if (newMemberId === active.treasurer) return { ok: false, message: t(state.lang, "emergencyTakeoverSelf") }
          const trimmed = reason.trim()
          if (!trimmed) return { ok: false, message: t(state.lang, "emergencyTakeoverNeedReason") }
          const incoming = memberOf(active, newMemberId)
          const entry = {
            id: uid("em"),
            action: "treasurer_takeover" as const,
            actorMemberId: incoming.id,
            actorName: incoming.name,
            details: "Emergency takeover due to unresponsive treasurer — " + trimmed.slice(0, 180),
            ts: nowTs(state),
            treasurerId: newMemberId,
          }
          set({
            state: withTrip(state, active.id, (trip) =>
              logActivity(appendEmergencyLog({ ...trip, treasurer: newMemberId }, entry), emergencyActivity(entry))
            ),
          })
          if (!isSeedTripId(active.id)) {
            void broadcastEmergencyTakeover(active.id, { treasurer: newMemberId, entry })
          }
          return {
            ok: true,
            message: t(state.lang, "emergencyTakeoverOk").replace("{name}", incoming.name),
          }
        },
        setPersona: (persona) => set((store) => ({ state: { ...store.state, persona } })),
        setScreenshotMode: (on) => {
          set((store) => ({ state: { ...store.state, screenshotMode: on } }))
          if (on && typeof window !== "undefined") window.scrollTo(0, 0)
        },
        importCode: (code) => {
          const { state } = get()
          try {
            const incoming = parseTrip(code)
            const known = state.profile.name.trim()
              ? incoming.members.find(
                  (member) => member.name.trim().toLowerCase() === state.profile.name.trim().toLowerCase()
                )
              : null
            const bound = known
              ? bindSeat(incoming, known.id, state.profile, state.authUid, { gcash: state.profile.gcash })
              : null
            const trip = bound && bound.ok ? bound.trip : incoming
            const as = bound && bound.ok ? bound.as : state.as
            set({
              state: upsertTrip(state, trip, as, {
                profile: bound && bound.ok ? bound.profile : state.profile,
              }),
            })
            const existed = state.lakads.some((item) => item.id === incoming.id)
            return {
              ok: true,
              message: t(state.lang, existed ? "updated" : "imported") + ": " + incoming.name,
              tripId: trip.id,
            }
          } catch (error) {
            return { ok: false, message: importErrorMessage(error, state.lang) }
          }
        },
      }
    },
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => ({
        getItem: (name) => {
          if (typeof window === "undefined") return null
          return migrateStorage() ?? localStorage.getItem(name)
        },
        setItem: (name, value) => localStorage.setItem(name, value),
        removeItem: (name) => localStorage.removeItem(name),
      })),
      partialize: (store) => ({ state: { ...store.state, screenshotMode: false } }),
      merge: (persisted, current) => {
        const raw = persisted as { state?: unknown } | undefined
        let state = hydrateState(raw?.state ?? persisted, false)
        const active = state.lakads.find((item) => item.id === state.activeId)
        if (active) state = ensureViewer(state, active)
        return {
          ...current,
          state,
        }
      },
      onRehydrateStorage: () => (store) => {
        store?.setHydrated(true)
      },
    }
  )
)

export { BarkadaProvider } from "@/components/barkada/providers"

export function useBarkada() {
  const store = useBarkadaStore()
  const trip = useMemo(() => activeTrip(store.state), [store.state])
  const now = Date.now() + (store.state.offset || 0) * DAY
  const treasurer = !!(trip && isTreasurer(store.state, trip))
  return { ...store, trip, now, treasurer }
}

