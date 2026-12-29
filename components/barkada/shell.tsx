"use client"

import { ViewTransition, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { ActivityLogCard } from "@/components/barkada/activity-log"
import { ExpenseDetailView } from "@/components/barkada/expense-detail-view"
import { BarkadaView, markActivitySeen, useLastSeenActivity } from "@/components/barkada/barkada-view"
import { BottomNav } from "@/components/barkada/bottom-nav"
import { IncomingNudge } from "@/components/barkada/incoming-nudge"
import { OnboardingView } from "@/components/barkada/onboarding-view"
import { ExpenseSheet } from "@/components/barkada/expense-sheet"
import { GastosView } from "@/components/barkada/gastos-view"
import { HatianView } from "@/components/barkada/hatian-view"
import { HomeView } from "@/components/barkada/home-view"
import { InviteBarkadaSheet } from "@/components/barkada/invite-sheet"
import { LakadWrappedModal } from "@/components/barkada/lakad-wrapped-modal"
import { DashboardHeader } from "@/components/barkada/dashboard-header"
import { SyncStatusPill } from "@/components/barkada/sync-status"
import { TripSkeleton } from "@/components/barkada/trip-skeleton"
import { TallyHeader } from "@/components/ui/tally-header"
import {
  CopySheet,
  JoinSheet,
} from "@/components/barkada/sheets"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Tabs, TabsContent } from "@/components/ui/tabs"
import { toast } from "@/components/ui/toast"
import { t } from "@/lib/i18n"
import { latestActivityTs, unreadActivityCount } from "@/lib/activity"
import {
  expenseSummaryPath,
  parseExpenseSummaryPath,
  tripPath,
} from "@/lib/expense-route"
import { consumeJustCreated } from "@/lib/join-code"
import { isSeedTripId } from "@/lib/merge-trip"
import { parseTripDeepLink } from "@/lib/push-links"
import { copyText } from "@/lib/snapshot"
import { ensureAnonymousSession, fetchRemoteTrip, isSupabaseConfigured } from "@/lib/supabase"
import { useBarkada, useBarkadaStore } from "@/lib/store"
import { useSyncStatus } from "@/lib/sync-status"
import {
  EXPENSE_TO_HOME,
  HOME_TO_EXPENSE,
  SLIDE_FROM_RIGHT,
  SLIDE_TO_RIGHT,
} from "@/lib/view-transitions"
import {
  editExpenseDraft,
  initial,
  isRemovedViewer,
  memberName,
  newExpenseDraft,
  type ExpenseDraft,
  type Tab,
} from "@/lib/types"

type Confirm = { kind: "delete"; id: string } | { kind: "reset-lock"; id: string; name: string } | null

export function Shell() {
  return <AppFrame />
}

export function HomePage() {
  const router = useRouter()
  const { state, goHome } = useBarkada()
  useEffect(() => {
    if (!state.onboarded) router.replace("/onboarding")
    else goHome()
  }, [state.onboarded, router, goHome])
  return (
    <ViewTransition
      enter={{
        [EXPENSE_TO_HOME]: "page-hold",
        [SLIDE_TO_RIGHT]: "page-hold",
        default: "none",
      }}
      exit={{
        [HOME_TO_EXPENSE]: "page-hold",
        [SLIDE_FROM_RIGHT]: "page-hold",
        default: "none",
      }}
      default="none"
    >
      <AppFrame forceHome />
    </ViewTransition>
  )
}

export function TripPage({
  tripId,
  expenseId,
}: {
  tripId: string
  expenseId?: string
}) {
  const router = useRouter()
  const { state, openTrip, setTab } = useBarkada()
  const [deepLink] = useState(() =>
    typeof window === "undefined" ? null : parseTripDeepLink(window.location.search)
  )
  const [localExpenseId, setLocalExpenseId] = useState<string | null | undefined>(undefined)
  const [loadState, setLoadState] = useState<"loading" | "error">("loading")
  const [loadAttempt, setLoadAttempt] = useState(0)
  const openedFromListRef = useRef(false)
  const overlayExpenseId = localExpenseId === undefined ? (expenseId ?? null) : localExpenseId
  const localTrip = state.lakads.find((trip) => trip.id === tripId)

  useEffect(() => {
    if (!state.onboarded) {
      router.replace("/onboarding")
      return
    }
    if (localTrip) {
      const targetTab = deepLink?.focus ? "hatian" : deepLink?.tab
      if (state.activeId !== tripId || state.tab === "home") openTrip(tripId, targetTab)
      else if (targetTab && state.tab !== targetTab) setTab(targetTab)
      return
    }
    if (!isSupabaseConfigured()) {
      router.replace("/")
      return
    }
    let cancelled = false
    void (async () => {
      const uid = await ensureAnonymousSession()
      if (cancelled) return
      if (!uid) {
        setLoadState("error")
        return
      }
      const remote = await fetchRemoteTrip(tripId)
      if (cancelled) return
      if (remote.status === "ok") {
        useBarkadaStore.getState().applyRemoteTrip(remote.payload, false)
        if (!useBarkadaStore.getState().state.lakads.some((item) => item.id === tripId)) {
          router.replace("/")
        }
        return
      }
      if (remote.status === "missing") {
        router.replace("/")
        return
      }
      setLoadState("error")
    })()
    return () => {
      cancelled = true
    }
  }, [
    tripId,
    state.onboarded,
    state.lakads,
    state.activeId,
    state.tab,
    openTrip,
    setTab,
    router,
    localTrip,
    deepLink,
    loadAttempt,
  ])

  useEffect(() => {
    if (!deepLink || typeof window === "undefined") return
    if (window.location.search) {
      window.history.replaceState(window.history.state, "", tripPath(tripId))
    }
  }, [deepLink, tripId])

  useEffect(() => {
    const syncFromLocation = () => {
      const parsed = parseExpenseSummaryPath(window.location.pathname)
      const nextId = parsed && parsed.tripId === tripId ? parsed.expenseId : null
      setLocalExpenseId(nextId)
      if (!nextId) openedFromListRef.current = false
    }
    window.addEventListener("popstate", syncFromLocation)
    return () => window.removeEventListener("popstate", syncFromLocation)
  }, [tripId])

  function openExpense(id: string) {
    openedFromListRef.current = true
    setLocalExpenseId(id)
    window.history.pushState({}, "", expenseSummaryPath(tripId, id))
  }

  function closeExpense() {
    setLocalExpenseId(null)
    if (openedFromListRef.current) {
      openedFromListRef.current = false
      window.history.back()
      return
    }
    if (window.location.pathname !== tripPath(tripId)) {
      window.history.replaceState({}, "", tripPath(tripId))
    }
  }

  if (!state.onboarded) return null
  if (!localTrip) {
    if (loadState !== "error") return <TripSkeleton />
    return (
      <div className="flex min-h-dvh w-full flex-col items-center justify-center gap-3 px-4">
        <p className="text-sm text-muted-foreground">{t(state.lang, "joinLookupFail")}</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setLoadState("loading")
            setLoadAttempt((value) => value + 1)
          }}
        >
          {t(state.lang, "tryAgain")}
        </Button>
      </div>
    )
  }
  return (
    <>
      <ViewTransition
        enter={{
          [HOME_TO_EXPENSE]: "expense-page-enter",
          [SLIDE_TO_RIGHT]: "page-hold",
          default: "none",
        }}
        exit={{
          [EXPENSE_TO_HOME]: "expense-page-exit",
          [SLIDE_FROM_RIGHT]: "page-hold",
          default: "none",
        }}
        default="none"
      >
        <AppFrame
          inert={!!overlayExpenseId}
          onOpenExpense={openExpense}
          initialFocus={deepLink?.focus ?? null}
        />
      </ViewTransition>
      {overlayExpenseId ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-surface">
          <ExpenseDetailView
            tripId={tripId}
            expenseId={overlayExpenseId}
            onBack={closeExpense}
          />
        </div>
      ) : null}
    </>
  )
}

function AppFrame({
  onOpenExpense,
  forceHome = false,
  inert = false,
  initialFocus = null,
}: {
  onOpenExpense?: (id: string) => void
  forceHome?: boolean
  inert?: boolean
  initialFocus?: string | null
}) {
  const router = useRouter()
  const store = useBarkada()
  const { state, trip } = store
  const { lang, as, tab, onboarded } = state
  const [expenseOpen, setExpenseOpen] = useState(false)
  const [draft, setDraft] = useState<ExpenseDraft | null>(null)
  const [joinOpen, setJoinOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteSeat, setInviteSeat] = useState<string | null>(null)
  const [inviteSkip, setInviteSkip] = useState(false)
  const [copyOpen, setCopyOpen] = useState(false)
  const [copyValue, setCopyValue] = useState("")
  const [wrappedTripId, setWrappedTripId] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<Confirm>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [hatianFocus, setHatianFocus] = useState<string | null>(initialFocus)
  const [hiddenExpenseId, setHiddenExpenseId] = useState<string | null>(null)
  const [activityOpen, setActivityOpen] = useState(false)
  const pendingDeleteRef = useRef<{ id: string; timer: number } | null>(null)
  const syncPhase = useSyncStatus((status) => status.phase)
  const online =
    syncPhase !== "offline" && (typeof navigator === "undefined" || navigator.onLine !== false)

  const removedView = !!trip && isRemovedViewer(state, trip)
  const ownSeatRequest =
    removedView && !!trip
      ? (trip.seatRequests || [])
          .filter((request) => request.requesterUid === state.authUid)
          .sort((a, b) => b.ts - a.ts)[0] ?? null
      : null
  const pendingSeatRequest = ownSeatRequest?.status === "pending" ? ownSeatRequest : null
  const declinedSeatRequest = ownSeatRequest?.status === "rejected" ? ownSeatRequest : null
  const crownForMe =
    !!trip &&
    !removedView &&
    trip.crownPass?.status === "pending" &&
    trip.crownPass.toMemberId === as
  const liveInvite = !!(trip && !isSeedTripId(trip.id) && !removedView)
  const lastSeen = useLastSeenActivity(trip?.id ?? null)
  const unreadActivity = trip ? unreadActivityCount(trip, lastSeen) : 0
  const viewTab = forceHome ? "home" : tab === "activity" ? "gastos" : tab

  useEffect(() => {
    if (tab !== "activity") return
    store.setTab("gastos")
  }, [tab, store.setTab])

  useEffect(() => {
    if (!activityOpen || !trip) return
    markActivitySeen(trip.id, Math.max(Date.now(), latestActivityTs(trip)))
  }, [activityOpen, trip])

  useEffect(() => {
    if (!trip || isSeedTripId(trip.id)) return
    if (typeof window === "undefined" || !window.location.pathname.startsWith("/lakad/")) return
    if (!consumeJustCreated(trip.id)) return
    setInviteSeat(null)
    setInviteSkip(true)
    setInviteOpen(true)
  }, [trip?.id])

  function notify(message: string) {
    toast.add({ title: message, timeout: 1800 })
  }

  function run(result: { ok: boolean; message: string }) {
    notify(result.message)
  }

  async function copy(text: string, label: string) {
    const ok = await copyText(text)
    if (ok) {
      notify(label)
      return true
    }
    setCopyValue(text)
    setCopyOpen(true)
    notify(t(lang, "copyManual"))
    return false
  }

  function openConfirm(next: Exclude<Confirm, null>) {
    setConfirm(next)
    setDialogOpen(true)
  }

  function runConfirm() {
    if (!confirm) return
    if (confirm.kind === "delete") run(store.deleteExpense(confirm.id))
    else if (confirm.kind === "reset-lock") void store.resetSeatLock(confirm.id).then(run)
    setDialogOpen(false)
  }

  function openInvite(memberId?: string) {
    if (!liveInvite || removedView) return
    setInviteSeat(memberId || null)
    setInviteSkip(false)
    setInviteOpen(true)
  }

  function openAdd() {
    if (!trip || removedView) return
    setDraft(newExpenseDraft(trip, as))
    setExpenseOpen(true)
  }

  function requestSeatAgain() {
    if (!trip) return
    void store.requestSeatAgain(trip.id).then(run)
  }

  function openEdit(id: string) {
    if (!trip) return
    const expense = trip.expenses.find((item) => item.id === id)
    if (!expense) return
    setDraft(editExpenseDraft(trip, expense, as))
    setExpenseOpen(true)
  }

  function viewWrapped(id: string) {
    setWrappedTripId(id)
  }

  function payNudge(focusKey: string) {
    setHatianFocus(focusKey)
    store.setTab("hatian")
  }

  function goHomeWithTransition() {
    if (typeof window !== "undefined") {
      // The exit snapshot starts at the element's current (scrolled) position,
      // so travel a full viewport past it to make sure it clears the screen.
      document.documentElement.style.setProperty(
        "--expense-exit-distance",
        `${window.innerHeight + window.scrollY}px`
      )
    }
    router.push("/", { transitionTypes: [EXPENSE_TO_HOME] })
  }

  const wrappedTrip = wrappedTripId
    ? (state.lakads.find((item) => item.id === wrappedTripId) ?? (trip?.id === wrappedTripId ? trip : null))
    : null

  const greetingName =
    state.profile.name.trim() ||
    state.lakads.flatMap((item) => item.members).find((member) => member.id === as)?.name ||
    t(lang, "homeFriend")

  if (!onboarded) {
    return <OnboardingView />
  }

  return (
    <div
      className="min-h-dvh min-h-[calc(100dvh+env(safe-area-inset-bottom))] overflow-x-hidden bg-surface"
      inert={inert ? true : undefined}
    >
      <Tabs
        value={viewTab}
        onValueChange={(value) => store.setTab(value as Tab)}
        className={`min-h-dvh min-h-[calc(100dvh+env(safe-area-inset-bottom))] w-full gap-0 bg-surface ${viewTab === "home" || !trip ? "" : "pb-24"}`}
      >
        {viewTab === "home" || !trip ? (
          <DashboardHeader
            title={t(lang, "homeHello").replace("{name}", greetingName)}
            initial={initial(greetingName)}
            onProfile={() =>
              router.push("/profile", { transitionTypes: [SLIDE_FROM_RIGHT] })
            }
          />
        ) : (
          <TallyHeader
            title={trip.name}
            code={liveInvite ? trip.joinCode : undefined}
            onCodeClick={liveInvite ? () => openInvite() : undefined}
            onHome={goHomeWithTransition}
            onSettings={() =>
              router.push("/lakad/" + trip.id + "/settings", {
                transitionTypes: [SLIDE_FROM_RIGHT],
              })
            }
            homeLabel={t(lang, "home")}
            settingsLabel={t(lang, "settingsBtn")}
          />
        )}
        {viewTab !== "home" && trip ? (
          <div className="flex justify-center px-4">
            <SyncStatusPill />
          </div>
        ) : null}

        <main
          className={`-mt-[env(safe-area-inset-top)] flex flex-col ${
            viewTab === "home" || !trip
              ? "gap-0 px-2 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-40"
              : viewTab === "gastos"
                ? "gap-4 px-2 pt-[calc(0.25rem+env(safe-area-inset-top))] pb-28"
                : "gap-4 px-2 pt-[calc(1rem+env(safe-area-inset-top))] pb-28"
          }`}
        >
          {removedView && trip ? (
            <div className="mx-2 mb-2 flex flex-col gap-2 rounded-3xl border border-alert-warning/40 bg-alert-warning p-4 text-alert-warning-foreground">
              <p className="font-semibold">{t(lang, "removedFromTripTitle")}</p>
              <p className="text-sm">{t(lang, "removedFromTripBody").replace("{trip}", trip.name)}</p>
              {pendingSeatRequest ? (
                <p className="text-sm font-medium">{t(lang, "seatRequestPending")}</p>
              ) : (
                <>
                  {declinedSeatRequest ? (
                    <p className="text-sm font-medium">
                      {t(lang, "seatRequestRejected").replace(
                        "{name}",
                        state.profile.name || t(lang, "you")
                      )}
                    </p>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    className="self-start"
                    onClick={requestSeatAgain}
                  >
                    {t(lang, "requestNewSeat")}
                  </Button>
                </>
              )}
            </div>
          ) : null}
          {crownForMe && trip?.crownPass ? (
            <div className="mx-2 mb-2 flex flex-col gap-3 rounded-3xl border border-brand/30 bg-card p-4">
              <p className="font-semibold text-foreground">
                {t(lang, "crownRequestTitle").replace(
                  "{name}",
                  memberName(trip, trip.crownPass.fromMemberId)
                )}
              </p>
              {!online ? (
                <p className="text-sm text-muted-foreground">{t(lang, "crownRequestOffline")}</p>
              ) : null}
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={!online}
                  onClick={() => run(store.respondCrownPass(true))}
                >
                  {t(lang, "crownRequestAccept")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!online}
                  onClick={() => run(store.respondCrownPass(false))}
                >
                  {t(lang, "crownRequestReject")}
                </Button>
              </div>
            </div>
          ) : null}
          {trip && (viewTab === "hatian" || viewTab === "barkada") ? (
            <IncomingNudge onPay={payNudge} />
          ) : null}
          <TabsContent value="home">
            <HomeView
              onNewTrip={() => router.push("/create")}
              onJoin={() => setJoinOpen(true)}
              onNudgeFocus={(id, focusKey) => {
                store.openTrip(id, "hatian")
                router.push("/lakad/" + id, { transitionTypes: [HOME_TO_EXPENSE] })
                setHatianFocus(focusKey)
              }}
            />
          </TabsContent>
          <TabsContent value="gastos">
            {trip ? (
              <GastosView
                onEdit={openEdit}
                onApprove={(id) => run(store.approveExpense(id))}
                onApproveAll={() => run(store.approveAllPending())}
                onReject={(id, reason) => run(store.rejectExpense(id, reason))}
                onApproveEdit={(id) => run(store.approveEdit(id))}
                onRejectEdit={(id) => run(store.rejectEdit(id))}
                onDismissEditRejection={(id) => run(store.dismissEditRejection(id))}
                hiddenExpenseId={hiddenExpenseId}
                onDelete={(id) => {
                  const prev = pendingDeleteRef.current
                  if (prev) {
                    window.clearTimeout(prev.timer)
                    store.deleteExpense(prev.id)
                  }
                  setHiddenExpenseId(id)
                  const timer = window.setTimeout(() => {
                    store.deleteExpense(id)
                    pendingDeleteRef.current = null
                    setHiddenExpenseId(null)
                  }, 5000)
                  pendingDeleteRef.current = { id, timer }
                  toast.add({
                    title: t(lang, "deleted"),
                    timeout: 5000,
                    actionProps: {
                      children: t(lang, "undoDelete"),
                      onClick: () => {
                        if (pendingDeleteRef.current?.timer) window.clearTimeout(pendingDeleteRef.current.timer)
                        pendingDeleteRef.current = null
                        setHiddenExpenseId(null)
                      },
                    },
                  })
                }}
                onInvite={() => openInvite()}
                onOpenExpense={(id) => onOpenExpense?.(id)}
                onSettle={(focusKey) => {
                  if (focusKey) payNudge(focusKey)
                  else store.setTab("hatian")
                }}
                onActivity={() => setActivityOpen(true)}
                unreadActivity={unreadActivity}
              />
            ) : null}
          </TabsContent>
          <TabsContent value="hatian">
            {trip ? (
              <HatianView
                onCopy={copy}
                focusKey={hatianFocus}
                onFocused={() => {
                  // Keep the ring long enough to see which card Pay landed on.
                  window.setTimeout(() => setHatianFocus(null), 2600)
                }}
                onOpenWrapped={() => viewWrapped(trip.id)}
              />
            ) : null}
          </TabsContent>
          <TabsContent value="barkada">
            {trip ? (
              <BarkadaView
                onResetLock={(id, name) => openConfirm({ kind: "reset-lock", id, name })}
                onInvite={openInvite}
              />
            ) : null}
          </TabsContent>
        </main>

        {trip && viewTab !== "home" ? (
          <BottomNav
            lang={lang}
            onAdd={wrappedTripId || removedView ? undefined : openAdd}
          />
        ) : null}
      </Tabs>

      {trip ? (
        <Drawer open={activityOpen} onOpenChange={setActivityOpen} swipeDirection="down">
          <DrawerContent>
            <DrawerTitle className="sr-only">{t(lang, "activityLog")}</DrawerTitle>
            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-[max(16px,env(safe-area-inset-bottom))]">
              <ActivityLogCard
                trip={trip}
                now={store.now}
                lang={lang}
                onCopy={copy}
                onOpenWrapped={() => {
                  setActivityOpen(false)
                  viewWrapped(trip.id)
                }}
              />
            </div>
          </DrawerContent>
        </Drawer>
      ) : null}

      <ExpenseSheet
        key={draft?.id ?? (expenseOpen ? "new" : "closed")}
        open={expenseOpen}
        draft={draft}
        onDraftChange={setDraft}
        onOpenChange={(open) => {
          setExpenseOpen(open)
          if (!open) setDraft(null)
        }}
      />
      {joinOpen ? <JoinSheet key="join" open onOpenChange={setJoinOpen} /> : null}
      {liveInvite ? (
        <InviteBarkadaSheet
          open={inviteOpen}
          seatId={inviteSeat}
          showSkip={inviteSkip}
          onSkip={() => store.setTab("gastos")}
          onOpenChange={(open) => {
            setInviteOpen(open)
            if (!open) {
              setInviteSeat(null)
              setInviteSkip(false)
            }
          }}
        />
      ) : null}
      {copyOpen ? <CopySheet key="copy" open text={copyValue} onOpenChange={setCopyOpen} /> : null}
      <LakadWrappedModal
        trip={wrappedTrip}
        open={!!wrappedTripId}
        onClose={() => setWrappedTripId(null)}
        onCopy={copy}
      />

      <Drawer
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) setDialogOpen(false)
        }}
        swipeDirection="down"
        showSwipeHandle
      >
        <DrawerContent className="mx-auto">
          <DrawerHeader>
            <DrawerTitle>
              {confirm?.kind === "delete" ? t(lang, "deleteAsk") : t(lang, "resetLockAsk")}
            </DrawerTitle>
            <DrawerDescription>
              {confirm?.kind === "delete"
                ? t(lang, "deleteBody")
                : t(lang, "resetLockBody").replace("{name}", confirm?.name ?? "")}
            </DrawerDescription>
          </DrawerHeader>
          <DrawerFooter>
            <Button className="w-full"
              size="lg"
              variant={confirm?.kind === "delete" ? "destructive" : "default"}
              onClick={runConfirm}
            >
              {confirm?.kind === "delete" ? t(lang, "del") : t(lang, "save")}
            </Button>
            <Button className="w-full" size="lg" variant="outline" onClick={() => setDialogOpen(false)}>
              {t(lang, "cancel")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  )
}

