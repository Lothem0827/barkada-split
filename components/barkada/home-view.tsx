"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { BellRingIcon, BanknoteIcon, XIcon } from "lucide-react"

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
import { toast } from "@/components/ui/toast"
import { NudgeButton } from "@/components/ui/tally-button-compose"
import { TallyButton } from "@/components/ui/tally-button"
import { QuickActionBanner } from "@/components/ui/quick-action-banner"
import { TripCard } from "@/components/ui/trip-card"
import { TallyAvatar } from "@/components/ui/tally-avatar"
import { MemberCountBadge } from "@/components/ui/member-count-badge"
import { getHomeMoodLine } from "@/lib/companion-ai"
import { balances, peso, transfers, wrappedStats } from "@/lib/calc"
import {
  homeAttention,
  homeMood,
  homeSeat,
  homeTotals,
  isActiveTrip,
  isSettledTrip,
  type AttentionItem,
} from "@/lib/home-dashboard"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import { activeMembers, memberName, type Trip } from "@/lib/types"
import { cn } from "cn"

const CARD_WIDTH = "w-[21.5rem] shrink-0"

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
  const { state, now, openTrip, resolveNudge } = useBarkada()
  const { lang, lakads, profile, authUid, as } = state
  const [bucket, setBucket] = useState<"active" | "settled">("active")
  const ids = { authUid, profileName: profile.name, as }
  const attention = useMemo(
    () => homeAttention(lakads, ids),
    [lakads, authUid, profile.name, as]
  )
  const tripIndex = useMemo(
    () => new Map(lakads.map((trip) => [trip.id, trip])),
    [lakads]
  )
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

  const oweSummary = useMemo(() => {
    const names: string[] = []
    let tripCount = 0
    let openId = ""
    for (const trip of lakads) {
      const seat = homeSeat(trip, ids)
      if (!seat) continue
      const rows = transfers(trip).filter(
        (row) => row.to === seat.id && row.amount > 0
      )
      if (!rows.length) continue
      tripCount += 1
      if (!openId) openId = trip.id
      for (const row of rows) names.push(memberName(trip, row.from))
    }
    return {
      count: names.length,
      tripCount,
      openId,
      members: names.slice(0, 4).map((name) => ({ name })),
    }
  }, [lakads, authUid, profile.name, as])

  function open(id: string, tab?: "gastos" | "hatian") {
    openTrip(id, tab)
    router.push("/lakad/" + id)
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

  const quickCount =
    (oweSummary.count > 0 ? 1 : 0) +
    attention.filter((item) => tripIndex.has(item.tripId)).length
  const cardClass = quickCount === 1 ? "w-full" : CARD_WIDTH

  function attentionCard(item: AttentionItem, trip: Trip, index: number) {
    const openItem = () => {
      if (item.kind === "nudge" && item.focusKey && onNudgeFocus) {
        onNudgeFocus(item.tripId, item.focusKey)
        return
      }
      open(item.tripId, item.tab)
    }
    if (item.kind === "nudge") {
      const fromName = memberName(trip, item.fromId || "")
      const toneIndex = Math.max(
        0,
        activeMembers(trip).findIndex((member) => member.id === item.fromId)
      )
      return (
        <div
          key={`${item.tripId}-nudge-${item.fromId ?? index}`}
          className={cn(
            "flex w-full flex-col gap-4 rounded-4xl border-2 border-brand bg-brand/10 p-6",
            cardClass
          )}
        >
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-icon-light-fill">
              <BellRingIcon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-sans text-sm leading-5 font-semibold whitespace-pre-wrap text-text-heading">
                {t(lang, "homeNudgeRow")
                  .replace("{name}", fromName)
                  .replace("{amt}", peso(item.amount || 0))
                  .replace("{trip}", trip.name)}
              </p>
              <div className="mt-2 flex items-center gap-2.5">
                <TallyAvatar name={fromName} toneIndex={toneIndex} size="xs" stroke />
                <MemberCountBadge
                  label={t(lang, "homeFriendsCount").replace("{n}", "1")}
                />
              </div>
            </div>
            <TallyButton
              type="button"
              variant="ghost"
              size="sm"
              aria-label={t(lang, "nudgeClose")}
              className="shrink-0 px-2"
              onClick={() => {
                if (!item.nudgeId) return
                const result = resolveNudge(item.nudgeId, "read", item.tripId)
                toast.add({ title: result.message, timeout: 1800 })
              }}
            >
              <XIcon className="size-4" aria-hidden />
            </TallyButton>
          </div>
          <div className="flex items-center justify-end gap-2">
            <TallyButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                if (item.nudgeId) resolveNudge(item.nudgeId, "read", item.tripId)
                openItem()
              }}
            >
              <BanknoteIcon data-icon="inline-start" />
              {t(lang, "homeNudgePayCta")}
            </TallyButton>
          </div>
        </div>
      )
    }
    if (item.kind === "confirm") {
      return (
        <QuickActionBanner
          key={`${item.tripId}-confirm-${item.fromId ?? index}`}
          className={cardClass}
          title={t(lang, "homePayRow")
            .replace("{name}", memberName(trip, item.fromId || ""))
            .replace("{amt}", peso(item.amount || 0))
            .replace("{trip}", trip.name)}
          subtitle={trip.name}
          action={
            <TallyButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={openItem}
            >
              <DesignIcon name="expenses" data-icon="inline-start" />
              {t(lang, "homeConfirmCta")}
            </TallyButton>
          }
        />
      )
    }
    if (item.kind === "review") {
      return (
        <QuickActionBanner
          key={`${item.tripId}-review`}
          className={cardClass}
          title={
            item.fromId && item.expenseTitle
              ? t(lang, "homeEditReviewRow")
                  .replace("{name}", memberName(trip, item.fromId))
                  .replace("{title}", item.expenseTitle)
                  .replace("{trip}", trip.name)
              : item.editOnly
                ? t(lang, "homeEditReviewMany")
                    .replace("{n}", String(item.count || 0))
                    .replace("{trip}", trip.name)
                : t(lang, "homeReviewRow")
                    .replace("{n}", String(item.count || 0))
                    .replace("{trip}", trip.name)
          }
          subtitle={trip.name}
          action={
            <TallyButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={openItem}
            >
              <DesignIcon name="review" data-icon="inline-start" />
              {t(lang, "homeReviewCta")}
            </TallyButton>
          }
        />
      )
    }
    return null
  }

  const quickCards = [
    ...(oweSummary.count > 0
      ? [
          <QuickActionBanner
            key="owe-summary"
            className={cardClass}
            title={t(lang, "homeOweSummary")
              .replace("{n}", String(oweSummary.count))
              .replace("{amt}", peso(totals.totalOwedToMe))
              .replace("{trips}", String(oweSummary.tripCount))}
            members={oweSummary.members}
            memberCountLabel={t(lang, "homeFriendsCount").replace(
              "{n}",
              String(oweSummary.count)
            )}
            action={
              <NudgeButton
                type="button"
                onClick={() => {
                  if (oweSummary.openId) open(oweSummary.openId, "hatian")
                }}
              />
            }
          />,
        ]
      : []),
    ...attention.flatMap((item, index) => {
      const trip = tripIndex.get(item.tripId)
      if (!trip) return []
      return [attentionCard(item, trip, index)]
    }),
  ]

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
              <span className="inline-flex items-center gap-1.5 font-sans text-sm leading-5 font-semibold text-text-heading">
                <DesignIcon name="filter" size={14} className="size-3.5" />
                {t(lang, "homeSeeAll")}
              </span>
            }
          />
          {quickCards.length === 1 ? (
            quickCards
          ) : (
            <div className="-mx-2 no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto px-2 pb-1">
              {quickCards}
            </div>
          )}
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
              return (
                <TripCard
                  key={trip.id}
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
