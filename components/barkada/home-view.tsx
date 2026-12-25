"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { DesignIcon } from "@/components/design-system/icons"
import { HomeHero } from "@/components/ui/home-hero"
import { ActionsDock } from "@/components/ui/actions-dock"
import { BalanceReminderBanner } from "@/components/ui/balance-reminder-banner"
import { QuickActionBanner } from "@/components/ui/quick-action-banner"
import { SectionHeaderLabel } from "@/components/ui/section-header-label"
import { SeeAllButton } from "@/components/ui/see-all-button"
import { TallyButton } from "@/components/ui/tally-button"
import { TripCard } from "@/components/ui/trip-card"
import { getHomeMoodLine } from "@/lib/companion-ai"
import { balances, peso } from "@/lib/calc"
import {
  homeAttention,
  homeSeat,
  latestTrips,
  tripCardModel,
  type AttentionItem,
} from "@/lib/home-dashboard"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import { memberName, type Trip } from "@/lib/types"

const HOME_TRIPS = 3

export function HomeView({
  onNewTrip,
  onJoin,
}: {
  onNewTrip: () => void
  onJoin: () => void
}) {
  const router = useRouter()
  const { state, now, openTrip } = useBarkada()
  const { lang, lakads, profile, authUid, as } = state
  const ids = { authUid, profileName: profile.name, as }
  const [selectedId, setSelectedId] = useState("")

  const ordered = useMemo(() => latestTrips(lakads), [lakads])
  const selected = ordered.find((trip) => trip.id === selectedId) ?? ordered[0]
  const attention = useMemo(() => homeAttention(lakads, ids), [lakads, authUid, profile.name, as])
  const tripIndex = useMemo(
    () => new Map(lakads.map((trip) => [trip.id, trip])),
    [lakads]
  )

  function open(id: string, tab?: "gastos" | "hatian") {
    openTrip(id, tab)
    router.push("/lakad/" + id)
  }

  function goTrips() {
    router.push("/trips")
  }

  function goNotifications() {
    router.push("/notifications")
  }

  const arcTrips = ordered.slice(0, 5).map((trip) => {
    const seat = homeSeat(trip, ids)
    return {
      id: trip.id,
      name: trip.name,
      netCents: seat ? balances(trip)[seat.id] || 0 : 0,
    }
  })

  const seat = selected ? homeSeat(selected, ids) : null
  const net = selected && seat ? balances(selected)[seat.id] || 0 : 0
  const status = !selected
    ? "empty"
    : net > 0
      ? "owed"
      : net < 0
        ? "owe"
        : "settled"

  const members = selected?.members.filter((member) => !member.leftAt) ?? []
  const nets = selected ? balances(selected) : {}
  const settledCount = members.filter(
    (member) => (nets[member.id] || 0) === 0
  ).length
  const settledPercent = members.length
    ? Math.round((settledCount / members.length) * 100)
    : 0

  const heroLabel =
    status === "owed"
      ? t(lang, "homeOwedIn")
      : status === "owe"
        ? t(lang, "homeOweIn")
        : status === "settled"
          ? t(lang, "homeSettledIn")
          : t(lang, "homeEmptyTitle")

  const quickCards: AttentionItem[] = attention.filter((item) =>
    tripIndex.has(item.tripId)
  )

  function attentionCard(item: AttentionItem, trip: Trip, index: number) {
    if (item.kind === "confirm") {
      return (
        <QuickActionBanner
          key={`${item.tripId}-confirm-${item.fromId ?? index}`}
          className="w-home-card shrink-0"
          kindLabel={t(lang, "homeConfirmCta")}
          icon="review"
          iconClassName="text-button-primary"
          remainingCount={1}
          totalCount={1}
          title={t(lang, "homePayRow")
            .replace("{name}", memberName(trip, item.fromId || ""))
            .replace("{amt}", peso(item.amount || 0))
            .replace("{trip}", trip.name)}
          subtitle={trip.name}
          onAction={() => open(item.tripId, item.tab)}
        />
      )
    }
    if (item.kind === "review") {
      const count = item.count || 0
      return (
        <QuickActionBanner
          key={`${item.tripId}-review`}
          className="w-home-card shrink-0"
          kindLabel={t(lang, "homeReviewCta")}
          icon="review"
          iconClassName="text-button-primary"
          remainingCount={count}
          totalCount={Math.max(count, 1)}
          title={t(lang, "homeReviewRow")
            .replace("{n}", String(count))
            .replace("{trip}", trip.name)}
          subtitle={trip.name}
          onAction={() => open(item.tripId, item.tab)}
        />
      )
    }
    return (
      <QuickActionBanner
        key={`${item.tripId}-nudge-${item.fromId ?? index}`}
        className="w-home-card shrink-0"
        kindLabel={t(lang, "filterNudge")}
        icon="nudge"
        iconClassName="text-icon-nudge"
        remainingCount={1}
        totalCount={1}
        title={t(lang, "homeNudgeRow")
          .replace("{name}", memberName(trip, item.fromId || ""))
          .replace("{amt}", peso(item.amount || 0))
          .replace("{trip}", trip.name)}
        subtitle={trip.name}
        onAction={() => open(item.tripId, item.tab)}
      />
    )
  }

  const banners = quickCards.flatMap((item, index) => {
    const trip = tripIndex.get(item.tripId)
    return trip ? [attentionCard(item, trip, index)] : []
  })

  const recent = ordered.slice(0, HOME_TRIPS)

  return (
    <div className="flex flex-col gap-8 pb-8">
      <HomeHero
        status={status}
        label={heroLabel}
        totalLabel={t(lang, "homeTotalOf")}
        amountCents={net}
        settledPercent={settledPercent}
        settledLabel={t(lang, "homeSettledShare").replace(
          "{n}",
          String(settledPercent)
        )}
        emptyTitle={t(lang, "homeEmptyTitle")}
        emptyBody={t(lang, "homeEmptyBody")}
        pickerLabel={t(lang, "homePickTrip")}
        trips={arcTrips}
        activeId={selected?.id}
        onSelectTrip={setSelectedId}
      />

      {status === "owe" && selected ? (
        <div className="px-4">
          <BalanceReminderBanner
            text={`${profile.name.split(" ")[0] || t(lang, "homeFriend")}, ${getHomeMoodLine("tampo")}`}
            onAction={() => open(selected.id, "hatian")}
          />
        </div>
      ) : null}

      {status === "empty" ? null : (
        <>
          {banners.length ? (
            <div className="flex flex-col gap-3 px-4">
              <SectionHeaderLabel
                label={t(lang, "homeQuickActions")}
                action={<SeeAllButton onClick={goNotifications} />}
              />
              <div className="no-scrollbar -mr-4 flex snap-x snap-mandatory gap-2 overflow-x-auto">
                {banners}
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-3 px-4">
            <SectionHeaderLabel
              label={t(lang, "homeLatestTrips")}
              action={<SeeAllButton onClick={goTrips} />}
            />
            <div className="flex flex-col gap-2">
              {recent.map((trip) => (
                <TripCard
                  key={trip.id}
                  role="button"
                  tabIndex={0}
                  className="cursor-pointer"
                  {...tripCardModel(trip, ids, now)}
                  onClick={() => open(trip.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault()
                      open(trip.id)
                    }
                  }}
                />
              ))}
            </div>
          </div>
        </>
      )}

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20">
        <ActionsDock className="pointer-events-auto bg-linear-to-b from-transparent to-background pb-[max(16px,env(safe-area-inset-bottom))]">
          <TallyButton
            type="button"
            variant="secondary"
            size="lg"
            icon={<DesignIcon name="qr" />}
            onClick={onJoin}
          >
            {t(lang, "homeJoin")}
          </TallyButton>
          <TallyButton
            type="button"
            variant="primary"
            size="lg"
            icon={<DesignIcon name="plus" />}
            onClick={onNewTrip}
          >
            {t(lang, "homeAddTrip")}
          </TallyButton>
        </ActionsDock>
      </div>
    </div>
  )
}
