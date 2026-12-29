"use client"

import { useMemo, type ReactNode } from "react"
import { useRouter } from "next/navigation"

import { NudgeBanner } from "@/components/barkada/nudge-banner"
import { QuickActionsCarousel } from "@/components/barkada/quick-actions-carousel"
import { SectionHeaderLabel } from "@/components/ui/section-header-label"
import { ChevronIconButton } from "@/components/ui/icon-button"
import { QuickActionBanner } from "@/components/ui/quick-action-banner"
import { PendingMembersBanner } from "@/components/ui/pending-members-banner"
import { TallyButton } from "@/components/ui/tally-button"
import { toast } from "@/components/ui/toast"
import { peso, transfers } from "@/lib/calc"
import {
  homeAttention,
  homeSeat,
  homeTotals,
  type AttentionItem,
} from "@/lib/home-dashboard"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import { useSyncStatus } from "@/lib/sync-status"
import { isRemovedViewer, memberName, type Trip } from "@/lib/types"
import { HOME_TO_EXPENSE } from "@/lib/view-transitions"

export type QuickActionCard = {
  key: string
  /** `indicator` is rendered by the shared-card variant when multiple quick actions exist. */
  render: (indicator?: ReactNode) => ReactNode
}

/**
 * Builds the Home quick-action cards (owe summary + nudges / confirmations /
 * review requests). Shared by the Home carousel and the Quick Actions page so
 * both always show the same cards and behavior.
 */
export function useQuickActions({
  onOpenTrip,
  onNudgeFocus,
  onReview,
  onNudgeSummary,
  tripId,
  seatId,
  clampNudgeMessage = true,
  bare = false,
  inviteCount = 0,
  onInvite,
}: {
  onOpenTrip: (tripId: string, tab?: "gastos" | "hatian") => void
  /** When provided, paying a nudge lands on the focused settle card. */
  onNudgeFocus?: (tripId: string, focusKey: string) => void
  onReview?: () => void
  onNudgeSummary?: () => void
  tripId?: string
  seatId?: string
  clampNudgeMessage?: boolean
  /** Render card content without its own background/radius (for the shared carousel card). */
  bare?: boolean
  /** Unclaimed seats in the trip; adds the Invite slide when > 0. */
  inviteCount?: number
  onInvite?: () => void
}): QuickActionCard[] {
  const {
    state,
    now,
    resolveNudge,
    approveSeatRequest,
    rejectSeatRequest,
    approveJoinRequest,
    rejectJoinRequest,
    respondCrownPass,
  } = useBarkada()
  const { lang, lakads, profile, authUid, as } = state
  const syncPhase = useSyncStatus((status) => status.phase)
  const online =
    syncPhase !== "offline" &&
    (typeof navigator === "undefined" || navigator.onLine !== false)
  const scoped = !!(tripId && seatId)
  const scopedTrips = useMemo(
    () => (tripId ? lakads.filter((trip) => trip.id === tripId) : lakads),
    [lakads, tripId]
  )
  const ids = scoped
    ? { authUid: "", profileName: "", as: seatId }
    : { authUid, profileName: profile.name, as }

  const attention = useMemo(
    () => homeAttention(scopedTrips, ids),
    [scopedTrips, authUid, profile.name, as]
  )
  const tripIndex = useMemo(
    () => new Map(scopedTrips.map((trip) => [trip.id, trip])),
    [scopedTrips]
  )

  const oweSummary = useMemo(() => {
    const names: string[] = []
    let tripCount = 0
    let openId = ""
    for (const trip of scopedTrips) {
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
      totalOwedToMe: homeTotals(scopedTrips, ids).totalOwedToMe,
      members: names.slice(0, 4).map((name) => ({ name })),
    }
  }, [scopedTrips, authUid, profile.name, as])

  function attentionCard(
    item: AttentionItem,
    trip: Trip,
    index: number
  ): QuickActionCard | null {
    const openItem = () => {
      if (item.kind === "review" && onReview) {
        onReview()
        return
      }
      if ((item.kind === "nudge" || item.kind === "confirm") && item.focusKey && onNudgeFocus) {
        onNudgeFocus(item.tripId, item.focusKey)
        return
      }
      onOpenTrip(item.tripId, item.tab)
    }

    if (item.kind === "nudge") {
      return {
        key: "nudge:" + (item.nudgeId || `${item.tripId}:${item.fromId ?? index}`),
        render: (indicator) => (
          <NudgeBanner
            trip={trip}
            lang={lang}
            fromId={item.fromId || ""}
            toId={item.toId || ""}
            amount={item.amount || 0}
            message={item.message || ""}
            ts={item.ts ?? now}
            now={now}
            clampMessage={clampNudgeMessage}
            bare={bare}
            indicator={indicator}
            className="w-full"
            onPay={openItem}
            onClose={() => {
              if (!item.nudgeId) return
              const result = resolveNudge(item.nudgeId, "read", item.tripId)
              toast.add({ title: result.message, timeout: 1800 })
            }}
          />
        ),
      }
    }

    if (item.kind === "seat") {
      const request = trip.seatRequests?.find((row) => row.id === item.requestId)
      const requester = item.requestName || request?.name || ""
      const isJoin = request?.kind === "join"
      return {
        key: "seat:" + (item.requestId || item.tripId),
        render: (indicator) => (
          <QuickActionBanner
            bare={bare}
            indicator={indicator}
            className="w-full"
            label={t(lang, "seatRequestsTitle")}
            icon="friends"
            iconClassName="text-brand"
            title={t(lang, "homeSeatRequestRow")
              .replace("{name}", requester)
              .replace("{trip}", trip.name)}
            subtitle={trip.name}
            action={
              <div className="flex flex-col items-stretch gap-2">
                {isJoin && !online ? (
                  <p className="text-xs font-medium text-muted-foreground">
                    {t(lang, "crownRequestOffline")}
                  </p>
                ) : null}
                <TallyButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={isJoin && !online}
                  onClick={() => {
                    if (isJoin) {
                      void approveJoinRequest(item.requestId || "", item.tripId).then((result) => {
                        toast.add({ title: result.message, timeout: result.ok ? 1800 : 3200 })
                      })
                      return
                    }
                    const result = approveSeatRequest(item.requestId || "", item.tripId)
                    toast.add({ title: result.message, timeout: 1800 })
                  }}
                >
                  {t(lang, isJoin ? "approveJoinRequest" : "createNewSeat")}
                </TallyButton>
                <TallyButton
                  type="button"
                  variant="neutral"
                  size="sm"
                  disabled={isJoin && !online}
                  onClick={() => {
                    if (isJoin) {
                      void rejectJoinRequest(item.requestId || "", item.tripId).then((result) => {
                        toast.add({ title: result.message, timeout: result.ok ? 1800 : 3200 })
                      })
                      return
                    }
                    const result = rejectSeatRequest(item.requestId || "", item.tripId)
                    toast.add({ title: result.message, timeout: 1800 })
                  }}
                >
                  {t(lang, "rejectSeatRequest")}
                </TallyButton>
              </div>
            }
          />
        ),
      }
    }

    if (item.kind === "crown") {
      const sender = memberName(trip, item.fromId || trip.treasurer)
      return {
        key: "crown:" + (item.requestId || item.tripId),
        render: (indicator) => (
          <QuickActionBanner
            bare={bare}
            indicator={indicator}
            className="w-full"
            label={t(lang, "treasurer")}
            icon="approvalUnlocked"
            iconClassName="text-brand"
            title={t(lang, "crownRequestTitle").replace("{name}", sender)}
            subtitle={trip.name}
            action={
              <div className="flex flex-col items-stretch gap-2">
                {!online ? (
                  <p className="text-xs font-medium text-muted-foreground">
                    {t(lang, "crownRequestOffline")}
                  </p>
                ) : null}
                <TallyButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!online}
                  onClick={() => {
                    if (!online) return
                    const result = respondCrownPass(true, item.tripId)
                    toast.add({ title: result.message, timeout: 1800 })
                  }}
                >
                  {t(lang, "crownRequestAccept")}
                </TallyButton>
                <TallyButton
                  type="button"
                  variant="neutral"
                  size="sm"
                  disabled={!online}
                  onClick={() => {
                    if (!online) return
                    const result = respondCrownPass(false, item.tripId)
                    toast.add({ title: result.message, timeout: 1800 })
                  }}
                >
                  {t(lang, "crownRequestReject")}
                </TallyButton>
              </div>
            }
          />
        ),
      }
    }

    if (item.kind === "confirm") {
      return {
        key: "confirm:" + item.tripId + ":" + (item.fromId ?? index),
        render: (indicator) => (
          <QuickActionBanner
            bare={bare}
            indicator={indicator}
            className="w-full"
            label={t(lang, "homeConfirmCta")}
            icon="expenses"
            iconClassName="text-brand"
            title={t(lang, "homePayRow")
              .replace("{name}", memberName(trip, item.fromId || ""))
              .replace("{amt}", peso(item.amount || 0))
              .replace("{trip}", trip.name)}
            subtitle={trip.name}
            action={
              <ChevronIconButton
                size="lg"
                aria-label={t(lang, "homeConfirmCta")}
                aria-expanded={undefined}
                className="-rotate-90"
                onClick={openItem}
              />
            }
          />
        ),
      }
    }

    if (item.kind === "review") {
      return {
        key: "review:" + item.tripId,
        render: (indicator) => (
          <QuickActionBanner
            bare={bare}
            indicator={indicator}
            className="w-full"
            label={t(lang, "approvalKind")}
            icon="review"
            iconClassName="text-brand"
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
              <ChevronIconButton
                size="lg"
                aria-label={t(lang, "homeReviewCta")}
                aria-expanded={undefined}
                className="-rotate-90"
                onClick={openItem}
              />
            }
          />
        ),
      }
    }

    return null
  }

  const cards: QuickActionCard[] = []

  if (oweSummary.count > 0) {
    cards.push({
      key: "owe-summary",
      render: (indicator) => (
        <QuickActionBanner
          bare={bare}
          indicator={indicator}
          className="w-full"
          label={t(lang, "remind")}
          icon="nudge"
          title={t(lang, scoped ? "tripOweSummary" : "homeOweSummary")
            .replace("{n}", String(oweSummary.count))
            .replace("{amt}", peso(oweSummary.totalOwedToMe))
            .replace("{trips}", String(oweSummary.tripCount))}
          members={oweSummary.members}
          memberCountLabel={t(lang, "homeFriendsCount").replace(
            "{n}",
            String(oweSummary.count)
          )}
          action={
            <ChevronIconButton
              size="lg"
              aria-label={t(lang, "remind")}
              aria-expanded={undefined}
              className="-rotate-90"
              onClick={() => {
                if (onNudgeSummary) {
                  onNudgeSummary()
                  return
                }
                if (oweSummary.openId) onOpenTrip(oweSummary.openId, "hatian")
              }}
            />
          }
        />
      ),
    })
  }

  attention.forEach((item, index) => {
    const trip = tripIndex.get(item.tripId)
    if (!trip) return
    const card = attentionCard(item, trip, index)
    if (card) cards.push(card)
  })

  if (inviteCount > 0 && onInvite) {
    cards.push({
      key: "invite-pending",
      render: (indicator) => (
        <PendingMembersBanner
          bare={bare}
          indicator={indicator}
          className="w-full"
          text={t(lang, "inviteLeft").replace("{n}", String(inviteCount))}
          onInvite={onInvite}
        />
      ),
    })
  }

  return cards
}

export function TripQuickActions({
  tripId,
  onSettle,
  onReview,
  inviteCount = 0,
  onInvite,
}: {
  tripId: string
  onSettle: (focusKey: string) => void
  onReview: () => void
  inviteCount?: number
  onInvite?: () => void
}) {
  const router = useRouter()
  const { state, openTrip } = useBarkada()
  const { lang, as } = state
  const trip = state.lakads.find((item) => item.id === tripId)
  const readOnly = !!trip && isRemovedViewer(state, trip)
  const cards = useQuickActions({
    tripId,
    seatId: as,
    bare: true,
    onOpenTrip: (id, tab) => {
      openTrip(id, tab)
      router.push("/lakad/" + id, { transitionTypes: [HOME_TO_EXPENSE] })
    },
    onNudgeFocus: (_id, focusKey) => onSettle(focusKey),
    onReview,
    clampNudgeMessage: false,
    inviteCount,
    onInvite,
  })
  if (readOnly || !cards.length) return null
  return (
    <div className="flex flex-col gap-2">
      <SectionHeaderLabel label={t(lang, "homeQuickActions")} />
      <QuickActionsCarousel
        items={cards}
        lang={lang}
        label={t(lang, "homeQuickActions")}
      />
    </div>
  )
}
