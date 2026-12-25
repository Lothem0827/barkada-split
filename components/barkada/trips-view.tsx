"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { DesignIcon } from "@/components/design-system/icons"
import { ActionsDock } from "@/components/ui/actions-dock"
import { Header } from "@/components/ui/header"
import { IconButton } from "@/components/ui/icon-button"
import { Input } from "@/components/ui/input"
import { SelectChip } from "@/components/ui/select-chip"
import { TallyButton } from "@/components/ui/tally-button"
import { TripCard } from "@/components/ui/trip-card"
import {
  isSettledTrip,
  latestTrips,
  tripCardModel,
} from "@/lib/home-dashboard"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"

type Bucket = "all" | "settled" | "active"

export function TripsView({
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
  const [bucket, setBucket] = useState<Bucket>("all")
  const [query, setQuery] = useState("")
  const [searching, setSearching] = useState(false)

  const ordered = useMemo(() => latestTrips(lakads), [lakads])
  const needle = query.trim().toLowerCase()
  const shown = ordered
    .filter((trip) => {
      if (bucket === "settled") return isSettledTrip(trip)
      if (bucket === "active") return !isSettledTrip(trip)
      return true
    })
    .filter((trip) => !needle || trip.name.toLowerCase().includes(needle))

  function open(id: string) {
    openTrip(id)
    router.push("/lakad/" + id)
  }

  return (
    <div className="flex min-h-dvh flex-col bg-surface pb-40">
      <Header
        title={t(lang, "tripsTitle")}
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
            text={t(lang, "filterAll")}
            size="md"
            tone="neutral"
            selected={bucket === "all"}
            className="px-4 py-2"
            onClick={() => setBucket("all")}
          />
          <SelectChip
            text={t(lang, "filterSettled")}
            size="md"
            tone="neutral"
            selected={bucket === "settled"}
            className="px-4 py-2"
            onClick={() => setBucket("settled")}
          />
        </div>
        <TallyButton
          variant="outline"
          size="sm"
          className="font-medium"
          icon={<DesignIcon name="filter" aria-hidden className="size-4.5" />}
          onClick={() =>
            setBucket((value) => (value === "active" ? "all" : "active"))
          }
          aria-pressed={bucket === "active"}
        >
          {t(lang, "filterMore")}
        </TallyButton>
      </div>
      <div className="flex flex-col gap-2 px-4 pt-2">
        {shown.length ? (
          shown.map((trip) => (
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
          ))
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
