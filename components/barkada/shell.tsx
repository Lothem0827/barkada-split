"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { ActivityLogCard } from "@/components/barkada/activity-log"
import { BarkadaView, markActivitySeen, useLastSeenActivity } from "@/components/barkada/barkada-view"
import { BottomNav } from "@/components/barkada/bottom-nav"
import { OnboardingView } from "@/components/barkada/onboarding-view"
import { ExpenseSheet } from "@/components/barkada/expense-sheet"
import { GastosView } from "@/components/barkada/gastos-view"
import { HatianView } from "@/components/barkada/hatian-view"
import { HomeView } from "@/components/barkada/home-view"
import { InviteBarkadaSheet } from "@/components/barkada/invite-sheet"
import { LakadSettingsSheet } from "@/components/barkada/lakad-settings-sheet"
import { LakadWrappedModal } from "@/components/barkada/lakad-wrapped-modal"
import { ProfilePill, ProfileSheet } from "@/components/barkada/profile-sheet"
import { TripHeader } from "@/components/barkada/trip-header"
import {
  CopySheet,
  JoinSheet,
  TripSheet,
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
import { consumeJustCreated } from "@/lib/join-code"
import { isSeedTripId } from "@/lib/merge-trip"
import { copyText } from "@/lib/snapshot"
import { useBarkada } from "@/lib/store"
import {
  editExpenseDraft,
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
  return <AppFrame />
}

export function TripPage({ tripId }: { tripId: string }) {
  const router = useRouter()
  const { state, openTrip } = useBarkada()
  useEffect(() => {
    if (!state.onboarded) {
      router.replace("/onboarding")
      return
    }
    const found = state.lakads.find((trip) => trip.id === tripId)
    if (!found) {
      router.replace("/")
      return
    }
    if (state.activeId !== tripId || state.tab === "home") openTrip(tripId)
  }, [tripId, state.onboarded, state.lakads, state.activeId, openTrip, router])
  if (!state.onboarded) return null
  return <AppFrame />
}

function AppFrame() {
  const router = useRouter()
  const store = useBarkada()
  const { state, trip } = store
  const { lang, as, tab, onboarded } = state
  const [expenseOpen, setExpenseOpen] = useState(false)
  const [draft, setDraft] = useState<ExpenseDraft | null>(null)
  const [tripOpen, setTripOpen] = useState(false)
  const [joinOpen, setJoinOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteSeat, setInviteSeat] = useState<string | null>(null)
  const [inviteSkip, setInviteSkip] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [copyOpen, setCopyOpen] = useState(false)
  const [copyValue, setCopyValue] = useState("")
  const [wrappedTripId, setWrappedTripId] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<Confirm>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [hatianFocus, setHatianFocus] = useState<string | null>(null)
  const [hiddenExpenseId, setHiddenExpenseId] = useState<string | null>(null)
  const pendingDeleteRef = useRef<{ id: string; timer: number } | null>(null)

  const liveInvite = !!(trip && !isSeedTripId(trip.id))
  const lastSeen = useLastSeenActivity(trip?.id ?? null)
  const unreadActivity = trip ? unreadActivityCount(trip, lastSeen) : 0

  useEffect(() => {
    if (tab !== "activity" || !trip) return
    markActivitySeen(trip.id, Math.max(Date.now(), latestActivityTs(trip)))
  }, [tab, trip])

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
    if (!liveInvite) return
    setInviteSeat(memberId || null)
    setInviteSkip(false)
    setInviteOpen(true)
  }

  function openAdd() {
    if (!trip) return
    setDraft(newExpenseDraft(trip, as))
    setExpenseOpen(true)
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

  const wrappedTrip = wrappedTripId
    ? (state.lakads.find((item) => item.id === wrappedTripId) ?? (trip?.id === wrappedTripId ? trip : null))
    : null

  if (!onboarded) {
    return <OnboardingView />
  }

  return (
    <div
      className="min-h-dvh min-h-[calc(100dvh+env(safe-area-inset-bottom))] overflow-x-hidden bg-surface"
    >
      <Tabs
        value={tab}
        onValueChange={(value) => store.setTab(value as Tab)}
        className={`min-h-dvh min-h-[calc(100dvh+env(safe-area-inset-bottom))] w-full gap-0 bg-surface ${tab === "home" || !trip ? "" : "pb-24"}`}
      >
        {tab === "home" || !trip ? (
          <header className="flex items-center justify-between gap-3 bg-surface px-4 pt-[max(12px,env(safe-area-inset-top))] py-5">
            <h1 className="min-w-0 font-heading text-welcome font-bold tracking-tight text-foreground wrap-break-word">
              {t(lang, "homeHello").replace(
                "{name}",
                state.profile.name.trim() ||
                  state.lakads.flatMap((item) => item.members).find((member) => member.id === as)?.name ||
                  t(lang, "homeFriend")
              )}
            </h1>
            <ProfilePill onClick={() => setProfileOpen(true)} />
          </header>
        ) : (
          <TripHeader
            lang={lang}
            tripName={trip.name}
            joinCode={trip.joinCode}
            showJoinCode={liveInvite}
            onJoinCode={() => openInvite()}
            onSettings={() => setSettingsOpen(true)}
          />
        )}

        <main
          className={`flex flex-col ${
            tab === "home" || !trip
              ? "gap-0 px-2 py-5 pb-40"
              : tab === "gastos"
                ? "gap-4 px-2 py-1 pb-28"
                : "gap-4 px-2 py-4 pb-28"
          }`}
        >
          <TabsContent value="home">
            <HomeView
              onNewTrip={() => setTripOpen(true)}
              onJoin={() => setJoinOpen(true)}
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
                onOpenWrapped={() => viewWrapped(trip.id)}
                onSettle={() => store.setTab("hatian")}
              />
            ) : null}
          </TabsContent>
          <TabsContent value="hatian">
            {trip ? (
              <HatianView
                onCopy={copy}
                focusKey={hatianFocus}
                onFocused={() => setHatianFocus(null)}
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
          <TabsContent value="activity">
            {trip ? <ActivityLogCard trip={trip} now={store.now} lang={lang} onCopy={copy} /> : null}
          </TabsContent>
        </main>

        {trip && tab !== "home" ? (
          <BottomNav
            lang={lang}
            unreadActivity={unreadActivity}
            onAdd={wrappedTripId ? undefined : openAdd}
          />
        ) : null}
      </Tabs>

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
      {tripOpen ? <TripSheet key="trip" open onOpenChange={setTripOpen} /> : null}
      {joinOpen ? <JoinSheet key="join" open onOpenChange={setJoinOpen} /> : null}
      <ProfileSheet open={profileOpen} onOpenChange={setProfileOpen} />
      {trip ? (
        <LakadSettingsSheet
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
        />
      ) : null}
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
            <Button
              size="cta"
              variant={confirm?.kind === "delete" ? "destructive" : "default"}
              onClick={runConfirm}
            >
              {confirm?.kind === "delete" ? t(lang, "del") : t(lang, "save")}
            </Button>
            <Button size="cta" variant="outline" onClick={() => setDialogOpen(false)}>
              {t(lang, "cancel")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  )
}

