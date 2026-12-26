"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"

import {
  fixtureLang,
  fixtureNow,
  fixtureTrip,
  fixtureViewerId,
  hasSeedTrip,
} from "@/components/design-system/fixtures"
import { InteractiveRow, PreviewFrame, Section, StateRow } from "@/components/design-system/section"
import { ActivityLogCard } from "@/components/barkada/activity-log"
import { AmountBumpers } from "@/components/barkada/amount-bumpers"
import { AppShellSkeleton } from "@/components/barkada/app-shell-skeleton"
import { ArmButton } from "@/components/barkada/arm-button"
import { BarkadaMemberInput } from "@/components/barkada/barkada-member-input"
import { BarkadaView } from "@/components/barkada/barkada-view"
import { BottomNav } from "@/components/barkada/bottom-nav"
import { CopyAction } from "@/components/barkada/copy-action"
import { ExpenseSheet } from "@/components/barkada/expense-sheet"
import { GastosView } from "@/components/barkada/gastos-view"
import { HatianActionSheet } from "@/components/barkada/hatian-action-sheet"
import { HatianView } from "@/components/barkada/hatian-view"
import { HomeBalanceCard } from "@/components/barkada/home-balance-card"
import { HomeTripCard } from "@/components/barkada/home-trip-card"
import { HomeView } from "@/components/barkada/home-view"
import { IncomingNudge } from "@/components/barkada/incoming-nudge"
import { InviteBarkadaSheet } from "@/components/barkada/invite-sheet"
import { JoinView } from "@/components/barkada/join-view"
import { LakadWrappedModal } from "@/components/barkada/lakad-wrapped-modal"
import { MemberChipRow } from "@/components/barkada/member-chip-row"
import { ProfilePill, ViewAsBar } from "@/components/barkada/profile-sheet"
import {
  CopySheet,
  EstimatorSheet,
  JoinSheet,
  MemberSheet,
} from "@/components/barkada/sheets"
import { SulkMeter } from "@/components/barkada/sulk-meter"
import { MascotAvatar, TaliStrip } from "@/components/barkada/tali-strip"
import { WrappedCard } from "@/components/barkada/wrapped-card"
import { WrappedCta } from "@/components/barkada/wrapped-cta"
import { WrappedStorySlide } from "@/components/barkada/wrapped-story-slides"
import { Button } from "@/components/ui/button"
import { Tabs } from "@/components/ui/tabs"
import { useBarkada } from "@/lib/store"
import { newExpenseDraft } from "@/lib/types"

type SheetKey =
  | "member"
  | "join"
  | "copy"
  | "estimator"
  | "expense"
  | "invite"
  | "hatian"
  | "wrapped"

export function BarkadaGallery() {
  const { state, trip, loadDemo, openTrip } = useBarkada()
  const [demoBanner, setDemoBanner] = useState(false)
  const [amount, setAmount] = useState("500")
  const [names, setNames] = useState(["Mel", "Jam"])
  const [selected, setSelected] = useState<string[]>(["carl", "mel"])
  const [chipMembers] = useState(fixtureTrip.members.map((m) => ({ id: m.id, name: m.name })))
  const [sheet, setSheet] = useState<SheetKey | null>(null)
  const [expenseDraft, setExpenseDraft] = useState(() =>
    newExpenseDraft(fixtureTrip, fixtureViewerId)
  )

  useEffect(() => {
    if (hasSeedTrip(state.lakads)) {
      const active = state.lakads.find((item) => item.id === state.activeId)
      if (!active || !hasSeedTrip([active])) {
        const seedId = state.lakads.find((item) => hasSeedTrip([item]))?.id
        if (seedId) openTrip(seedId)
      }
      return
    }
    loadDemo()
    setDemoBanner(true)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- one-shot seed for gallery

  const liveTrip = trip ?? fixtureTrip
  const payment = useMemo(
    () => liveTrip.payments[0] ?? null,
    [liveTrip.payments]
  )

  function openSheet(key: SheetKey) {
    if (key === "expense") {
      setExpenseDraft(newExpenseDraft(liveTrip, state.as || fixtureViewerId))
    }
    setSheet(key)
  }

  return (
    <>
      {demoBanner ? (
        <p className="rounded-xl border border-brand/30 bg-brand/10 px-3 py-2 text-sm text-brand-muted">
          Loaded Explore Demo data for store-backed previews.
        </p>
      ) : null}

      <Section id="barkada-atoms" title="Barkada atoms" description="Prop-driven controls">
        <StateRow label="ArmButton">
          <ArmButton
            label="Delete"
            armedLabel="Tap again"
            cancelLabel="Cancel"
            onConfirm={() => undefined}
            variant="destructive"
          />
          <ArmButton
            label="Ghost arm"
            armedLabel="Confirm"
            cancelLabel="Cancel"
            onConfirm={() => undefined}
            variant="ghost"
          />
          <ArmButton
            label="Outline arm"
            armedLabel="Confirm"
            cancelLabel="Cancel"
            onConfirm={() => undefined}
            variant="outline"
          />
        </StateRow>

        <StateRow label="AmountBumpers" className="flex-col items-stretch">
          <p className="text-sm">Value: {amount || "—"}</p>
          <AmountBumpers value={amount} onChange={setAmount} lang={fixtureLang} />
        </StateRow>

        <StateRow label="CopyAction">
          <CopyAction
            size="sm"
            variant="outline"
            copiedLabel="Copied"
            onCopy={() => {
              void navigator.clipboard?.writeText("0917 555 0101")
            }}
          >
            Copy #
          </CopyAction>
        </StateRow>

        <StateRow label="MemberChipRow" className="w-full">
          <MemberChipRow
            members={chipMembers}
            selected={selected}
            onToggle={(id) =>
              setSelected((prev) =>
                prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
              )
            }
            className="mx-0 px-0"
          />
        </StateRow>

        <StateRow label="BarkadaMemberInput" className="w-full flex-col items-stretch">
          <BarkadaMemberInput
            names={names}
            onChange={setNames}
            self={{ name: "Carl", label: "You" }}
            suggestions={["Pals", "Nina"]}
            inputId="ds-members"
            lang={fixtureLang}
          />
        </StateRow>

        <StateRow label="SulkMeter" className="flex-col items-stretch gap-3">
          {[0, 3, 7, 14].map((days) => (
            <SulkMeter key={days} days={days} lang={fixtureLang} />
          ))}
        </StateRow>

        <StateRow label="TaliStrip / MascotAvatar" className="w-full flex-col items-stretch">
          <MascotAvatar />
          <TaliStrip
            trip={fixtureTrip}
            viewerId={fixtureViewerId}
            activeTab="gastos"
            now={fixtureNow}
            lang={fixtureLang}
          />
        </StateRow>

        <StateRow label="HomeBalanceCard" className="w-full">
          <HomeBalanceCard
            lang={fixtureLang}
            totalIOwe={45000}
            totalOwedToMe={120000}
            overallNet={75000}
            tripCount={6}
            settledCount={2}
            onSettle={() => undefined}
          />
        </StateRow>

        <StateRow label="HomeTripCard" className="w-full">
          <HomeTripCard
            trip={fixtureTrip}
            lang={fixtureLang}
            badgeLabel="You are owed"
            badgeVariant="owed"
            totalCents={543500}
            onOpen={() => undefined}
          />
        </StateRow>

        <InteractiveRow className="w-full">
          <Button size="sm" onClick={() => openSheet("wrapped")}>
            Open Lakad Wrapped story
          </Button>
        </InteractiveRow>
        <StateRow label="WrappedStorySlide" className="w-full">
          <div className="h-96 w-56 overflow-hidden rounded-3xl">
            <WrappedStorySlide
              id="intro"
              trip={fixtureTrip}
              now={fixtureNow}
              lang={fixtureLang}
              seed={0}
              interactive={false}
              chrome={false}
              onAddPhotos={() => undefined}
              onNewRoast={() => undefined}
            />
          </div>
          <div className="h-96 w-56 overflow-hidden rounded-3xl">
            <WrappedStorySlide
              id="bigNumber"
              trip={fixtureTrip}
              now={fixtureNow}
              lang={fixtureLang}
              seed={0}
              interactive={false}
              chrome={false}
              onAddPhotos={() => undefined}
              onNewRoast={() => undefined}
            />
          </div>
          <div className="h-96 w-56 overflow-hidden rounded-3xl">
            <WrappedStorySlide
              id="verdict"
              trip={fixtureTrip}
              now={fixtureNow}
              lang={fixtureLang}
              seed={0}
              interactive={false}
              chrome={false}
              onAddPhotos={() => undefined}
              onNewRoast={() => undefined}
            />
          </div>
        </StateRow>
        <StateRow label="WrappedCard" className="w-full">
          <WrappedCard trip={fixtureTrip} now={fixtureNow} lang={fixtureLang} interactive={false} />
        </StateRow>

        <StateRow label="WrappedCta">
          <WrappedCta trip={fixtureTrip} variant="hero" lang={fixtureLang} onOpen={() => undefined} />
          <WrappedCta trip={fixtureTrip} variant="activity" lang={fixtureLang} onOpen={() => undefined} />
          <WrappedCta trip={fixtureTrip} variant="celebrate" lang={fixtureLang} onOpen={() => undefined} />
          <WrappedCta trip={fixtureTrip} variant="home" lang={fixtureLang} onOpen={() => undefined} />
        </StateRow>

        <InteractiveRow className="w-full">
          <ActivityLogCard
            trip={fixtureTrip}
            now={fixtureNow}
            lang={fixtureLang}
            onCopy={() => true}
            onOpenWrapped={() => openSheet("wrapped")}
          />
        </InteractiveRow>

        <StateRow label="AppShellSkeleton" className="w-full">
          <div className="relative h-40 overflow-hidden rounded-xl border">
            <AppShellSkeleton />
          </div>
        </StateRow>

        <StateRow label="BottomNav" className="w-full">
          <Tabs defaultValue="gastos" className="relative h-24 w-full overflow-hidden rounded-xl border">
            <div className="absolute inset-x-0 bottom-0 [&_[data-slot=tabs-list]]:static! [&_[data-slot=tabs-list]]:inset-x-auto! [&_[data-slot=tabs-list]]:bottom-auto!">
              <BottomNav lang={fixtureLang} />
            </div>
          </Tabs>
        </StateRow>

        <StateRow label="ProfilePill / ViewAsBar">
          <ProfilePill onClick={() => undefined} />
          <Link className="text-sm text-brand-muted underline" href="/profile">
            /profile
          </Link>
        </StateRow>
        <ViewAsBar />
      </Section>

      <Section
        id="barkada-views"
        title="Barkada views"
        description="Store-backed. Onboarding redirects when onboarded — open /onboarding instead."
      >
        <p className="text-sm text-muted-foreground">
          Onboarding:{" "}
          <Link className="text-brand-muted underline" href="/onboarding">
            /onboarding
          </Link>
        </p>

        <PreviewFrame title="HomeView" className="max-h-96 overflow-y-auto">
          <HomeView onNewTrip={() => undefined} onJoin={() => openSheet("join")} />
        </PreviewFrame>

        <PreviewFrame title="GastosView" className="max-h-96 overflow-y-auto">
          <GastosView
            onEdit={() => undefined}
            onApprove={() => undefined}
            onApproveAll={() => undefined}
            onReject={() => undefined}
            onApproveEdit={() => undefined}
            onRejectEdit={() => undefined}
            onDelete={() => undefined}
            onInvite={() => openSheet("invite")}
            onOpenExpense={() => undefined}
            onSettle={() => undefined}
          />
        </PreviewFrame>

        <PreviewFrame title="HatianView" className="max-h-96 overflow-y-auto">
          <HatianView onCopy={() => true} onOpenWrapped={() => openSheet("wrapped")} />
        </PreviewFrame>

        <PreviewFrame title="BarkadaView" className="max-h-96 overflow-y-auto">
          <BarkadaView
            onResetLock={() => undefined}
            onInvite={() => openSheet("invite")}
          />
        </PreviewFrame>

        <PreviewFrame title="IncomingNudge (needs unread nudge on active trip)">
          <IncomingNudge onPay={() => undefined} onDismiss={() => undefined} />
          {!trip?.nudges?.some((n) => n.to === state.as && !n.read) ? (
            <p className="text-xs text-muted-foreground">No unread nudge for current viewer.</p>
          ) : null}
        </PreviewFrame>

        <PreviewFrame title="JoinView embedded (SIAR-26)" className="max-h-96 overflow-y-auto">
          <JoinView code="SIAR-26" embedded />
        </PreviewFrame>
      </Section>

      <Section id="barkada-sheets" title="Barkada sheets / modals">
        <StateRow label="Open">
          {(
            [
              ["member", "MemberSheet"],
              ["join", "JoinSheet"],
              ["copy", "CopySheet"],
              ["estimator", "EstimatorSheet"],
              ["expense", "ExpenseSheet"],
              ["invite", "InviteBarkadaSheet"],
              ["hatian", "HatianActionSheet"],
              ["wrapped", "LakadWrappedModal"],
            ] as const
          ).map(([key, label]) => (
            <Button key={key} size="sm" variant="outline" onClick={() => openSheet(key)}>
              {label}
            </Button>
          ))}
        </StateRow>
        <p className="text-sm text-muted-foreground">
          Full pages:{" "}
          <Link className="text-brand-muted underline" href="/profile">
            /profile
          </Link>
          {" · "}
          <Link className="text-brand-muted underline" href="/create">
            /create
          </Link>
          {trip ? (
            <>
              {" · "}
              <Link
                className="text-brand-muted underline"
                href={"/lakad/" + trip.id + "/settings"}
              >
                /lakad/[id]/settings
              </Link>
            </>
          ) : null}
        </p>

        <MemberSheet
          open={sheet === "member"}
          memberId={null}
          onOpenChange={(open) => !open && setSheet(null)}
        />
        <JoinSheet open={sheet === "join"} onOpenChange={(open) => !open && setSheet(null)} />
        <CopySheet
          open={sheet === "copy"}
          text="0917 555 0101"
          onOpenChange={(open) => !open && setSheet(null)}
        />
        <EstimatorSheet
          open={sheet === "estimator"}
          onOpenChange={(open) => !open && setSheet(null)}
          onCopy={() => true}
        />
        <ExpenseSheet
          open={sheet === "expense"}
          draft={expenseDraft}
          onDraftChange={setExpenseDraft}
          onOpenChange={(open) => !open && setSheet(null)}
        />
        <InviteBarkadaSheet
          open={sheet === "invite"}
          onOpenChange={(open) => !open && setSheet(null)}
        />
        <HatianActionSheet
          payment={payment}
          open={sheet === "hatian"}
          onOpenChange={(open) => !open && setSheet(null)}
        />
        <LakadWrappedModal
          trip={liveTrip}
          open={sheet === "wrapped"}
          onClose={() => setSheet(null)}
          onCopy={() => true}
        />
      </Section>
    </>
  )
}
