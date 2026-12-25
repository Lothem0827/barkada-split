"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { DesignIcon } from "@/components/design-system/icons"
import { ActionsDock } from "@/components/ui/actions-dock"
import { Header } from "@/components/ui/header"
import { IconButton } from "@/components/ui/icon-button"
import { Input } from "@/components/ui/input"
import { NotificationRow } from "@/components/ui/notification-row"
import { SelectChip } from "@/components/ui/select-chip"
import { TallyButton } from "@/components/ui/tally-button"
import { peso } from "@/lib/calc"
import { homeAttention } from "@/lib/home-dashboard"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import { memberName } from "@/lib/types"

type Filter = "nudge" | "review"

export function NotificationsView({
  onNewTrip,
  onJoin,
}: {
  onNewTrip: () => void
  onJoin: () => void
}) {
  const router = useRouter()
  const { state, openTrip } = useBarkada()
  const { lang, lakads, profile, authUid, as } = state
  const ids = { authUid, profileName: profile.name, as }
  const [filter, setFilter] = useState<Filter>("nudge")
  const [query, setQuery] = useState("")
  const [searching, setSearching] = useState(false)
  const needle = query.trim().toLowerCase()

  const items = useMemo(
    () => homeAttention(lakads, ids),
    [lakads, authUid, profile.name, as]
  )
  const tripIndex = useMemo(
    () => new Map(lakads.map((trip) => [trip.id, trip])),
    [lakads]
  )

  const rows = items.flatMap((item) => {
    const trip = tripIndex.get(item.tripId)
    if (!trip) return []
    if (needle && !trip.name.toLowerCase().includes(needle)) return []
    const open = () => {
      openTrip(item.tripId, item.tab)
      router.push("/lakad/" + item.tripId)
    }
    if (item.kind === "nudge") {
      if (filter !== "nudge") return []
      return [
        <NotificationRow
          key={`${item.tripId}-nudge-${item.fromId}`}
          title={t(lang, "homeNudgeRow")
            .replace("{name}", memberName(trip, item.fromId || ""))
            .replace("{amt}", peso(item.amount || 0))
            .replace("{trip}", trip.name)}
          detail={trip.name}
          actionLabel={t(lang, "filterNudge")}
          onAction={open}
        />,
      ]
    }
    if (item.kind === "confirm") {
      if (filter !== "review") return []
      return [
        <NotificationRow
          key={`${item.tripId}-confirm-${item.fromId}`}
          title={t(lang, "homePayRow")
            .replace("{name}", memberName(trip, item.fromId || ""))
            .replace("{amt}", peso(item.amount || 0))
            .replace("{trip}", trip.name)}
          detail={trip.name}
          actionLabel={t(lang, "homeConfirmCta")}
          onAction={open}
        />,
      ]
    }
    if (filter !== "review") return []
    return [
      <NotificationRow
        key={`${item.tripId}-review`}
        title={t(lang, "homeReviewRow")
          .replace("{n}", String(item.count || 0))
          .replace("{trip}", trip.name)}
        detail={trip.name}
        actionLabel={t(lang, "homeReviewCta")}
        onAction={open}
      />,
    ]
  })

  return (
    <div className="flex min-h-dvh flex-col bg-surface pb-40">
      <Header
        title={t(lang, "notificationsTitle")}
        left={<IconButton icon="back" onClick={() => router.push("/")} />}
        right={
          <IconButton
            icon="search"
            onClick={() => setSearching((value) => !value)}
          />
        }
      />
      {searching ? (
        <div className="px-4 pb-2">
          <Input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t(lang, "homeSearchTrips")}
            aria-label={t(lang, "homeSearchTrips")}
          />
        </div>
      ) : null}
      <div className="flex items-center justify-between gap-2 px-4 py-2">
        <div className="flex items-center gap-2">
          <SelectChip
            text={t(lang, "filterNudge")}
            size="md"
            tone="neutral"
            selected={filter === "nudge"}
            className="px-4 py-2"
            onClick={() => setFilter("nudge")}
          />
          <SelectChip
            text={t(lang, "filterReview")}
            size="md"
            tone="neutral"
            selected={filter === "review"}
            className="px-4 py-2"
            onClick={() => setFilter("review")}
          />
        </div>
        <TallyButton
          variant="outline"
          size="sm"
          className="font-medium"
          icon={<DesignIcon name="filter" aria-hidden className="size-4.5" />}
          onClick={() =>
            setFilter((value) => (value === "nudge" ? "review" : "nudge"))
          }
        >
          {t(lang, "filterMore")}
        </TallyButton>
      </div>
      <div className="flex flex-col gap-2 px-4 pt-2">
        {rows.length ? (
          rows
        ) : (
          <p className="rounded-4xl bg-card px-6 py-8 text-center text-muted-foreground">
            {t(lang, "filterEmpty")}
          </p>
        )}
      </div>
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20">
        <ActionsDock className="pointer-events-auto pb-[max(16px,env(safe-area-inset-bottom))]">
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
