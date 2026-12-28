"use client"

import { useMemo, type ReactNode } from "react"

import { NudgeBanner } from "@/components/barkada/nudge-banner"
import { DesignIcon } from "@/components/design-system/icons"
import { QuickActionBanner } from "@/components/ui/quick-action-banner"
import { NudgeButton } from "@/components/ui/tally-button-compose"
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
import { memberName, type Trip } from "@/lib/types"

export type QuickActionCard = {
  key: string
  /** `indicator` is rendered above the action button on the shared-card variant. */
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
  clampNudgeMessage = true,
  bare = false,
}: {
  onOpenTrip: (tripId: string, tab?: "gastos" | "hatian") => void
  /** When provided, paying a nudge lands on the focused settle card. */
  onNudgeFocus?: (tripId: string, focusKey: string) => void
  clampNudgeMessage?: boolean
  /** Render card content without its own background/radius (for the shared carousel card). */
  bare?: boolean
}): QuickActionCard[] {
  const { state, now, resolveNudge } = useBarkada()
  const { lang, lakads, profile, authUid, as } = state
  const ids = { authUid, profileName: profile.name, as }

  const attention = useMemo(
    () => homeAttention(lakads, ids),
    [lakads, authUid, profile.name, as]
  )
  const tripIndex = useMemo(
    () => new Map(lakads.map((trip) => [trip.id, trip])),
    [lakads]
  )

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
      totalOwedToMe: homeTotals(lakads, ids).totalOwedToMe,
      members: names.slice(0, 4).map((name) => ({ name })),
    }
  }, [lakads, authUid, profile.name, as])

  function attentionCard(
    item: AttentionItem,
    trip: Trip,
    index: number
  ): QuickActionCard | null {
    const openItem = () => {
      if (item.kind === "nudge" && item.focusKey && onNudgeFocus) {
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

    if (item.kind === "confirm") {
      return {
        key: "confirm:" + item.tripId + ":" + (item.fromId ?? index),
        render: (indicator) => (
          <QuickActionBanner
            bare={bare}
            indicator={indicator}
            className="w-full"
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
          title={t(lang, "homeOweSummary")
            .replace("{n}", String(oweSummary.count))
            .replace("{amt}", peso(oweSummary.totalOwedToMe))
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

  return cards
}
