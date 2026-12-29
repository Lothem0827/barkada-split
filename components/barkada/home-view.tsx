"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { useQuickActions } from "@/components/barkada/quick-actions"
import { QuickActionsCarousel } from "@/components/barkada/quick-actions-carousel"
import { DesignIcon } from "@/components/design-system/icons"
import { FilteredEmpty } from "@/components/ui/active-filter"
import { BalanceReminderBanner } from "@/components/ui/balance-reminder-banner"
import { BalanceSummaryPanel } from "@/components/ui/balance-summary-panel"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"
import { SectionHeaderLabel } from "@/components/ui/section-header-label"
import { TallyButton } from "@/components/ui/tally-button"
import { TripCard } from "@/components/ui/trip-card"
import { getHomeMoodLine } from "@/lib/companion-ai"
import { balances, peso, wrappedStats } from "@/lib/calc"
import {
  homeMood,
  homeSeat,
  homeTotals,
  isActiveTrip,
  isSettledTrip,
} from "@/lib/home-dashboard"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import { activeMembers, isRemovedViewer } from "@/lib/types"
import { HOME_TO_EXPENSE, SLIDE_FROM_RIGHT } from "@/lib/view-transitions"

export function HomeView({
  onNewTrip,
  onJoin,
  onNudgeFocus,
}: {
  onNewTrip: () => void
  onJoin: () => void
  onNudgeFocus?: (tripId: string, focusKey: string) => void
}) {
  const router = useRouter()
  const { state, now, openTrip } = useBarkada()
  const { lang, lakads, profile, authUid, as } = state
  const [bucket, setBucket] = useState<"active" | "settled">("active")
  const ids = { authUid, profileName: profile.name, as }
  const totals = useMemo(
    () => homeTotals(lakads, ids),
    [lakads, authUid, profile.name, as]
  )
  const active = lakads.filter(isActiveTrip)
  const settled = lakads.filter(isSettledTrip)
  const shown = bucket === "active" ? active : settled
  const mood = homeMood(totals)
  const settledPercent = lakads.length
    ? Math.round((settled.length / lakads.length) * 100)
    : 0

  function open(id: string, tab?: "gastos" | "hatian") {
    openTrip(id, tab)
    router.push("/lakad/" + id, { transitionTypes: [HOME_TO_EXPENSE] })
  }

  function settleFirstOwe() {
    for (const trip of lakads) {
      const seat = homeSeat(trip, ids)
      if (!seat) continue
      const net = balances(trip)[seat.id] || 0
      if (net < 0) {
        open(trip.id, "hatian")
        return
      }
    }
  }

  const quickCards = useQuickActions({
    onOpenTrip: open,
    onNudgeFocus,
    onNudgeSummary: () =>
      router.push("/nudges", { transitionTypes: [SLIDE_FROM_RIGHT] }),
    clampNudgeMessage: true,
    bare: true,
  })

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div className="flex flex-col gap-2">
        <BalanceReminderBanner text={getHomeMoodLine(mood)} />
        <BalanceSummaryPanel
          cents={totals.overallNet}
          settledPercent={settledPercent}
          unpaidLabel={t(lang, "homeSettledCount")
            .replace("{settled}", String(settled.length))
            .replace("{total}", String(lakads.length))}
          label={t(lang, "homeOverall")}
          scopeLabel={t(lang, "homeAcrossTrips")}
          onSettle={settleFirstOwe}
        />
      </div>

      {quickCards.length ? (
        <div className="flex flex-col gap-2">
          <SectionHeaderLabel
            label={t(lang, "homeQuickActions")}
            action={
              <button
                type="button"
                onClick={() =>
                  router.push("/quick-actions", { transitionTypes: [SLIDE_FROM_RIGHT] })
                }
                className="inline-flex items-center gap-1.5 rounded-full font-sans text-sm leading-5 font-semibold text-text-heading outline-none transition-colors hover:text-brand-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <DesignIcon name="filter" size={14} className="size-3.5" />
                {t(lang, "homeSeeAll")}
              </button>
            }
          />
          <QuickActionsCarousel
            items={quickCards}
            lang={lang}
            label={t(lang, "homeQuickActions")}
          />
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <SectionHeaderLabel
          label={t(lang, "homeYourTrips")}
          action={
            <Select
              value={bucket}
              onValueChange={(value) => {
                if (value === "active" || value === "settled") setBucket(value)
              }}
            >
              <SelectTrigger
                size="sm"
                className="h-auto w-auto gap-1.5 border-0 bg-transparent px-0 py-0 font-sans text-sm font-semibold text-text-heading shadow-none focus-visible:ring-0 data-[size=sm]:h-auto [&_svg:last-child]:hidden"
              >
                <DesignIcon name="filter" size={14} className="size-3.5" />
                <span>
                  {t(lang, bucket === "active" ? "homeActive" : "homeSettled").replace(
                    "{n}",
                    String(bucket === "active" ? active.length : settled.length)
                  )}
                </span>
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="active">
                  {t(lang, "homeActive").replace("{n}", String(active.length))}
                </SelectItem>
                <SelectItem value="settled">
                  {t(lang, "homeSettled").replace(
                    "{n}",
                    String(settled.length)
                  )}
                </SelectItem>
              </SelectContent>
            </Select>
          }
        />

        {shown.length ? (
          <div className="flex flex-col gap-2">
            {shown.map((trip) => {
              const seat = homeSeat(trip, ids)
              const myNet = seat ? balances(trip)[seat.id] || 0 : 0
              const stats = wrappedStats(trip, now)
              const settledTrip = isSettledTrip(trip)
              const members = activeMembers(trip)
              const badgeVariant = settledTrip
                ? "success"
                : myNet < 0
                  ? "error"
                  : myNet > 0
                    ? "warning"
                    : "success"
              const badgeLabel = settledTrip
                ? t(lang, "homeSettledPill")
                : myNet > 0
                  ? t(lang, "homeOwedPill").replace("{amt}", peso(myNet))
                  : myNet < 0
                    ? t(lang, "homeOwePill").replace("{amt}", peso(-myNet))
                    : t(lang, "homeSettledPill")
              const removedTrip = isRemovedViewer(state, trip)
              return (
                <div key={trip.id} className="flex flex-col gap-1">
                  <TripCard
                    role="button"
                    tabIndex={0}
                    className="cursor-pointer"
                    title={trip.name}
                    joinCode={trip.joinCode}
                    members={members
                      .slice(0, 4)
                      .map((member) => ({ name: member.name }))}
                    memberCountLabel={t(lang, "homeFriendsCount").replace(
                      "{n}",
                      String(members.length)
                    )}
                    badgeLabel={badgeLabel}
                    badgeVariant={badgeVariant}
                    totalLabel={t(lang, "homeTotalExp")}
                    totalCents={stats.total}
                    onClick={() => open(trip.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault()
                        open(trip.id)
                      }
                    }}
                  />
                  {removedTrip ? (
                    <p className="px-4 text-xs font-medium text-muted-foreground">
                      {t(lang, "removedViewOnly")}
                    </p>
                  ) : null}
                </div>
              )
            })}
          </div>
        ) : lakads.length ? (
          <FilteredEmpty
            message={t(lang, bucket === "active" ? "homeEmptyActive" : "homeEmptySettled")}
            showAllLabel={t(lang, bucket === "active" ? "homeShowSettled" : "homeShowActive")}
            onShowAll={() => setBucket(bucket === "active" ? "settled" : "active")}
          />
        ) : (
          <div className="rounded-4xl bg-card px-6 py-8 text-center text-muted-foreground">
            {t(lang, "emptyHome")}
          </div>
        )}
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20">
        <div className="pointer-events-auto flex gap-2 px-4 pt-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          <TallyButton
            type="button"
            variant="secondary"
            size="lg"
            className="min-w-0 flex-1"
            onClick={onJoin}
          >
            <DesignIcon name="qr" data-icon="inline-start" />
            {t(lang, "homeJoin")}
          </TallyButton>
          <TallyButton
            type="button"
            variant="primary"
            size="lg"
            className="min-w-0 flex-1"
            onClick={onNewTrip}
          >
            <DesignIcon name="plus" data-icon="inline-start" />
            {t(lang, "homeAddTrip")}
          </TallyButton>
        </div>
      </div>
    </div>
  )
}
